import { PupperParkSfx } from "../audioEngine";
import { BASE_TREASURE_CHANCE, BREED_BY_KEY, BreedTier, getMatchingPackWeatherAura } from "../breeds";
import { getShinyGroomingCost } from "../economy";
import { getGoalIconDataUrl } from "../goalIcons";
import { canRecruitNewDog } from "../prestige";
import { sanitizeDisplayName } from "../saveSanitizer";
import { getDogPortraitDataUrl } from "../shopArt";
import { DogEntity } from "../sim/dogEntity";
import { ParkNavigation } from "../sim/parkNavigation";
import {
  BASE_MAX_DOGS,
  BREED_CONFIG,
  BREED_LABELS,
  DOG_BOX_MAX,
  EXPANDED_MAX_DOGS,
  GameState,
  MAX_DOG_LEVEL,
  REROLL_MAX_COST,
  REROLL_STEP_COST,
  RETIRE_REFUND_RATE,
  RosterEntry,
  SHINY_MAGIC_BONE_BONUS,
  SHINY_PALETTES,
  WeatherConfig,
  getBreedTrait,
  normalizeBreedKey
} from "../state/gameState";
import {
  DEFAULT_PACK_PRESET_TEMPLATES,
  PACK_PRESET_NAME_MAX_LEN,
  PACK_PRESET_THEMES,
  PACK_PRESET_THEME_BY_ID,
  PackPresetSlot,
  PackPresetThemeId,
  applyPackPresetSwap,
  buildAutoFillPresetLineup,
  doesDogMatchPresetGoal,
  doesPresetThemeMatchWeather,
  getPresetValidDogIds,
  isPresetMatchingActivePack,
  pruneDogIdFromPresets,
  resolveAutoFillModeForTheme,
  sanitizePackPresets
} from "../packPresets";
import { boneInlineHtml, magicInlineHtml, setHtmlIfChanged, uiIconHtml } from "../uiIcons";
import { FULL_MOON_SHINY_MULT, WeatherId, isFullMoonDay } from "../weather";

export interface RosterManagerUIDeps {
  getState: () => GameState;
  getDogs: () => DogEntity[];
  getNav: () => ParkNavigation;
  createDog: (
    gx: number,
    gy: number,
    rosterId: string,
    breed: string,
    isShiny: boolean,
    shinyColor: string | null
  ) => DogEntity;
  sfx: PupperParkSfx;
  initAudio: () => void;
  bindReliableCloseButton: (btn: HTMLElement | null, onClose: () => void) => void;
  getGridSize: () => number;
  getMaxDogs: () => number;
  getTotalDogs: () => number;
  getCurrentWeather: () => WeatherConfig;
  hasGrandDoghousePlaced: () => boolean;
  getDogLevelBonusMult: (entry: RosterEntry | null | undefined) => number;
  getXpNeededForLevel: (level: number) => number;
  getDogRerollCount: (entry: RosterEntry | null | undefined) => number;
  getRerollCost: (entry: RosterEntry | null | undefined) => number;
  getEffectiveRerollShinyOdds: () => number;
  formatRerollShinyOddsLabel: (odds: number) => string;
  getRollRating: (entryOrRoll: { bonusPayout?: number; bonusScaling?: number; bonusXp?: number } | null) => number;
  rollDogBonusStats: () => { bonusPayout: number; bonusScaling: number; bonusXp: number; rollGrade: string };
  isMaxRollGrade: (grade: string | undefined | null) => boolean;
  formatRollGradeText: (grade: string | undefined | null) => string;
  formatRollGradeHtml: (grade: string | undefined | null) => string;
  formatBreedTraitHtml: (breedKey: string, compact?: boolean) => string;
  formatOwnedPupOutputHtml: (entry: RosterEntry) => string;
  getEffectiveBreedStats: (
    entry: RosterEntry | null | undefined,
    fallbackBreed?: string
  ) => {
    rank: number;
    cost: number;
    costMult: number;
    priceCap: number;
    walkMult: number;
    digSec: number;
    payoutMult: number;
    scalingMult: number;
    xpMult: number;
    magicBonus: number;
    treasureChance: number;
    breedKey: string;
    boneYield: number;
    packGrowth: number;
    quickLearner: number;
    bonusPayout: number;
    bonusScaling: number;
    bonusXp: number;
    rollGrade: string;
  };
  awardRetirementBones: (amount: number) => number;
  syncBreedCountsFromRoster: () => void;
  rebuildCanvasDogsFromRoster: () => void;
  resetPhantomScroll: () => void;
  resize: (force?: boolean) => void;
  scheduleResize: () => void;
  saveGame: () => void;
  requestSave: () => void;
  updateUI: () => void;
  onOnboardingEvent?: (event: 'open_dog_manage' | 'move_dog_storage') => void;
}

export function createRosterManagerUI(deps: RosterManagerUIDeps) {
  const {
    sfx,
    initAudio,
    bindReliableCloseButton,
    getGridSize,
    getMaxDogs,
    getTotalDogs,
    getCurrentWeather,
    hasGrandDoghousePlaced,
    getDogLevelBonusMult,
    getXpNeededForLevel,
    getDogRerollCount,
    getRerollCost,
    getEffectiveRerollShinyOdds,
    formatRerollShinyOddsLabel,
    getRollRating,
    rollDogBonusStats,
    isMaxRollGrade,
    formatRollGradeText,
    formatRollGradeHtml,
    formatBreedTraitHtml,
    formatOwnedPupOutputHtml,
    getEffectiveBreedStats,
    awardRetirementBones,
    syncBreedCountsFromRoster,
    rebuildCanvasDogsFromRoster,
    resetPhantomScroll,
    resize,
    scheduleResize,
    saveGame,
    requestSave,
    updateUI
  } = deps;

  let pendingRetireDogId: string | null = null;
  let pendingToBoxDogId: string | null = null;
  let pendingRerollDogId: string | null = null;

  function findDogAnywhere(dogId: string): {
    entry: RosterEntry;
    location: 'roster' | 'box';
    index: number;
  } | null {
    const rosterIdx = deps.getState().roster.findIndex(d => d.id === dogId);
    if (rosterIdx !== -1) {
      return { entry: deps.getState().roster[rosterIdx], location: 'roster', index: rosterIdx };
    }
    const boxIdx = deps.getState().dogBox.findIndex(d => d.id === dogId);
    if (boxIdx !== -1) {
      return { entry: deps.getState().dogBox[boxIdx], location: 'box', index: boxIdx };
    }
    return null;
  }

  function getAllOwnedDogs(): RosterEntry[] {
    const st = deps.getState();
    return [...st.roster, ...st.dogBox];
  }

  function getAllOwnedDogIdSet(): Set<string> {
    const ids = new Set<string>();
    const st = deps.getState();
    for (const d of st.roster) ids.add(d.id);
    for (const d of st.dogBox) ids.add(d.id);
    return ids;
  }

  function ensurePackPresets(): PackPresetSlot[] {
    const st = deps.getState();
    if (!Array.isArray(st.packPresets) || st.packPresets.length !== DEFAULT_PACK_PRESET_TEMPLATES.length) {
      st.packPresets = sanitizePackPresets(st.packPresets, getAllOwnedDogIdSet());
    }
    return st.packPresets;
  }

  function getDogEntryPortraitUrl(entry: RosterEntry): string {
    const normBreed = normalizeBreedKey(entry.breed);
    const tier = BREED_BY_KEY[normBreed]?.tier || 'small';
    return getDogPortraitDataUrl(normBreed, tier, Boolean(entry.isShiny), entry.shinyColor || null);
  }

  function syncRosterSubtabCounts(): void {
    const packCountEl = document.getElementById('rosterPackTabCount');
    if (packCountEl) {
      packCountEl.textContent = `${deps.getState().roster.length}/${getMaxDogs()}`;
    }
    const boxCountEl = document.getElementById('rosterBoxTabCount');
    if (boxCountEl) {
      boxCountEl.textContent = `${deps.getState().dogBox.length}/${DOG_BOX_MAX}`;
    }
    const boxBadgeEl = document.getElementById('dogBoxCountBadge');
    if (boxBadgeEl) {
      boxBadgeEl.textContent = `${deps.getState().dogBox.length} / ${DOG_BOX_MAX} Stored`;
    }
  }

  function toggleFavoriteDog(dogId: string): void {
    initAudio();
    const found = findDogAnywhere(dogId);
    if (!found) return;
    found.entry.isFavorite = !found.entry.isFavorite;
    if (found.entry.isFavorite) {
      sfx.gather();
    } else {
      sfx.collect();
    }
    renderRosterTab();
    renderDogBoxTab();
    if (activeDogManageState) {
      renderDogManageModal();
    }
    saveGame();
  }

  const rerollModal = document.getElementById('rerollModal');
  const rerollDogSummary = document.getElementById('rerollDogSummary');
  const rerollCurrentStats = document.getElementById('rerollCurrentStats');
  const rerollRulesText = document.getElementById('rerollRulesText');
  const rerollResultBanner = document.getElementById('rerollResultBanner');
  const rerollCostLabel = document.getElementById('rerollCostLabel');
  const btnConfirmReroll = document.getElementById('btnConfirmReroll') as HTMLButtonElement | null;
  const btnCloseRerollModal = document.getElementById('btnCloseRerollModal');
  const shinyGroomSection = document.getElementById('shinyGroomSection');
  const shinyGroomDesc = document.getElementById('shinyGroomDesc');
  const btnShinyGroom = document.getElementById('btnShinyGroom') as HTMLButtonElement | null;
  const costShinyGroom = document.getElementById('costShinyGroom');

  interface RerollResultInfo {
    keptPrevious: boolean;
    becameShiny: boolean;
    groomedShiny?: boolean;
    rolledShinyOdds: number;
    rolledGrade: string;
    rolledPayout: number;
    rolledScaling: number;
    rolledXp: number;
  }

  function formatRerollRulesText(entry: RosterEntry): string {
    const dogRerolls = getDogRerollCount(entry);
    const manorActive = hasGrandDoghousePlaced();
    const auroraActive = getCurrentWeather().shinyMult > 1;
    const fullMoonActive = isFullMoonDay();
    const shinyOddsLabel = formatRerollShinyOddsLabel(getEffectiveRerollShinyOdds());
    const bonusParts: string[] = [];
    if (manorActive) bonusParts.push('Manor');
    if (auroraActive) bonusParts.push(`Aurora ${getCurrentWeather().shinyMult}×`);
    if (fullMoonActive) bonusParts.push(`Full Moon ${FULL_MOON_SHINY_MULT}×`);
    const bonusNote = bonusParts.length > 0 ? ` (${bonusParts.join(' + ')} bonus)` : '';
    return `Rerolls for ${entry.name} cost 25 → 50 → 75 → … up to ${REROLL_MAX_COST} Magic max (+${REROLL_STEP_COST} per reroll on this dog; currently reroll #${dogRerolls + 1}). Higher-rated previous stats are kept if not beaten, and non-shiny pups have a ${shinyOddsLabel} chance${bonusNote} to become Shiny (+${SHINY_MAGIC_BONE_BONUS} bonus Magic Bone per Magic drop).`;
  }

  function renderRerollModalContent(dogId: string, resultInfo: RerollResultInfo | null = null): void {
    const found = findDogAnywhere(dogId);
    if (!found) return;
    const entry = found.entry;

    const stats = getEffectiveBreedStats(entry);
    const breedName = BREED_LABELS[entry.breed] || entry.breed;
    const cost = getRerollCost(entry);
    const canAfford = (deps.getState().magicBones || 0) >= cost;

    if (rerollDogSummary) {
      const nameEl = document.createElement('strong');
      nameEl.textContent = entry.name;

      const breedMetaEl = document.createElement('span');
      breedMetaEl.className = 'reroll-meta-text';
      breedMetaEl.textContent = `${breedName} | Lv. ${entry.level}`;

      const coatMetaEl = document.createElement('span');
      coatMetaEl.className = entry.isShiny ? 'reroll-meta-text is-shiny' : 'reroll-meta-text';
      if (entry.isShiny) {
        coatMetaEl.innerHTML = `${uiIconHtml('spark')} <span>Shiny (+${SHINY_MAGIC_BONE_BONUS}</span> ${uiIconHtml('magicBone')}<span>/drop)</span>`;
      } else {
        coatMetaEl.textContent = 'Standard Coat';
      }

      rerollDogSummary.replaceChildren(nameEl, breedMetaEl, coatMetaEl);
    }

    if (rerollCurrentStats) {
      const statRows: Array<{ label: string; text?: string; html?: string }> = [
        { label: 'Roll Grade', html: formatRollGradeHtml(stats.rollGrade) },
        { label: 'Bone Yield', text: `+${stats.bonusPayout.toFixed(2)} (${stats.boneYield.toFixed(2)}x)` },
        { label: 'Pack Growth', text: `+${stats.bonusScaling.toFixed(2)} (${stats.packGrowth.toFixed(2)}x)` },
        { label: 'XP Rate', text: `+${stats.bonusXp.toFixed(2)} (${stats.quickLearner.toFixed(2)}x)` }
      ];
      const statNodes = statRows.map(row => {
        const line = document.createElement('div');
        line.className = 'reroll-stat-line';
        const labelEl = document.createElement('span');
        labelEl.textContent = row.label;
        const valueEl = document.createElement('strong');
        if (row.html !== undefined) {
          valueEl.innerHTML = row.html;
        } else {
          valueEl.textContent = row.text || '';
        }
        line.append(labelEl, valueEl);
        return line;
      });
      rerollCurrentStats.replaceChildren(...statNodes);
    }

    if (rerollRulesText) {
      rerollRulesText.textContent = formatRerollRulesText(entry);
    }

    if (rerollResultBanner) {
      if (!resultInfo) {
        rerollResultBanner.style.display = 'none';
        rerollResultBanner.className = 'reroll-result-banner';
        rerollResultBanner.replaceChildren();
      } else {
        rerollResultBanner.style.display = 'block';
        rerollResultBanner.className = `reroll-result-banner ${resultInfo.keptPrevious ? 'kept' : 'upgraded'}${resultInfo.becameShiny ? ' shiny-hit' : ''}`;

        const bannerNodes: HTMLElement[] = [];
        if (resultInfo.groomedShiny) {
          const shinyCallout = document.createElement('div');
          shinyCallout.className = 'reroll-shiny-callout';
          shinyCallout.insertAdjacentHTML('beforeend', uiIconHtml('spark'));
          const shinyText = document.createElement('span');
          shinyText.textContent = `Shiny Grooming Charm applied! ${entry.name} is now a Radiant Shiny (+${SHINY_MAGIC_BONE_BONUS} bonus Magic Bone per Magic drop)!`;
          shinyCallout.append(document.createTextNode(' '), shinyText);
          bannerNodes.push(shinyCallout);
        } else {
          const rolledGradeLabel = formatRollGradeText(resultInfo.rolledGrade);
          const currentGradeLabel = formatRollGradeText(stats.rollGrade);
          const statMsg = resultInfo.keptPrevious
            ? `Rolled ${rolledGradeLabel} (+${resultInfo.rolledPayout.toFixed(2)} Yield / +${resultInfo.rolledScaling.toFixed(2)} Growth / +${resultInfo.rolledXp.toFixed(2)} XP) — previous higher-rated stats (${currentGradeLabel}) were kept!`
            : `New roll applied! Now ${currentGradeLabel} (+${stats.bonusPayout.toFixed(2)} Yield / +${stats.bonusScaling.toFixed(2)} Growth / +${stats.bonusXp.toFixed(2)} XP).`;

          const statLine = document.createElement('div');
          statLine.textContent = statMsg;
          bannerNodes.push(statLine);

          if (resultInfo.becameShiny) {
            const shinyCallout = document.createElement('div');
            shinyCallout.className = 'reroll-shiny-callout';
            const rollOddsLabel = formatRerollShinyOddsLabel(resultInfo.rolledShinyOdds);
            shinyCallout.insertAdjacentHTML('beforeend', uiIconHtml('spark'));
            const shinyText = document.createElement('span');
            shinyText.textContent = `JACKPOT! ${rollOddsLabel} Shiny roll hit — ${entry.name} is now Shiny!`;
            shinyCallout.append(document.createTextNode(' '), shinyText);
            bannerNodes.push(shinyCallout);
          }
        }

        rerollResultBanner.replaceChildren(...bannerNodes);
      }
    }

    if (rerollCostLabel) {
      setHtmlIfChanged(rerollCostLabel, magicInlineHtml(cost.toLocaleString()));
    }

    if (btnConfirmReroll) {
      btnConfirmReroll.disabled = !canAfford;
      btnConfirmReroll.style.touchAction = 'manipulation';
    }

    if (shinyGroomSection) {
      if (entry.isShiny) {
        shinyGroomSection.style.display = 'none';
      } else {
        shinyGroomSection.style.display = 'flex';
        const breedDef = BREED_BY_KEY[normalizeBreedKey(entry.breed)];
        const groomTier: BreedTier = breedDef?.tier || 'small';
        const groomCost = getShinyGroomingCost(groomTier);
        if (shinyGroomDesc) {
          shinyGroomDesc.textContent = `Bypass RNG and permanently groom ${entry.name} into a Radiant Shiny (+${SHINY_MAGIC_BONE_BONUS} bonus Magic Bone per Magic drop).`;
        }
        if (costShinyGroom) {
          setHtmlIfChanged(costShinyGroom, magicInlineHtml(groomCost.toLocaleString()));
        }
        if (btnShinyGroom) {
          btnShinyGroom.disabled = (deps.getState().magicBones || 0) < groomCost;
          btnShinyGroom.style.touchAction = 'manipulation';
        }
      }
    }
  }

  function openRerollModal(dogId: string): void {
    initAudio();
    const found = findDogAnywhere(dogId);
    if (!found) return;
    pendingRerollDogId = dogId;
    renderRerollModalContent(dogId, null);
    if (rerollModal) {
      rerollModal.style.display = 'flex';
    }
  }

  function closeRerollModal(): void {
    pendingRerollDogId = null;
    if (rerollModal) {
      rerollModal.style.display = 'none';
    }
  }

  let lastRerollActionAt = 0;
  function executeDogReroll(dogId: string): void {
    const now = performance.now();
    if (now - lastRerollActionAt < 140) return;
    lastRerollActionAt = now;

    initAudio();
    const found = findDogAnywhere(dogId);
    if (!found) return;
    const entry = found.entry;

    const cost = getRerollCost(entry);
    if ((deps.getState().magicBones || 0) < cost) return;

    deps.getState().magicBones -= cost;
    entry.rerollCount = getDogRerollCount(entry) + 1;
    deps.getState().totalRerollsCount = (Number(deps.getState().totalRerollsCount) || 0) + 1;

    if (
      typeof entry.bonusPayout !== 'number' ||
      typeof entry.bonusScaling !== 'number' ||
      typeof entry.bonusXp !== 'number' ||
      !entry.rollGrade
    ) {
      const initialRoll = rollDogBonusStats();
      entry.bonusPayout = initialRoll.bonusPayout;
      entry.bonusScaling = initialRoll.bonusScaling;
      entry.bonusXp = initialRoll.bonusXp;
      entry.rollGrade = initialRoll.rollGrade;
    }

    const oldRating = getRollRating(entry);
    const candidate = rollDogBonusStats();
    const newRating = getRollRating(candidate);

    let keptPrevious = true;
    if (newRating > oldRating) {
      entry.bonusPayout = candidate.bonusPayout;
      entry.bonusScaling = candidate.bonusScaling;
      entry.bonusXp = candidate.bonusXp;
      entry.rollGrade = candidate.rollGrade;
      keptPrevious = false;
    }

    let becameShiny = false;
    const effectiveShinyOdds = getEffectiveRerollShinyOdds();
    if (!entry.isShiny && Math.random() < effectiveShinyOdds) {
      entry.isShiny = true;
      if (!entry.shinyColor) {
        entry.shinyColor = SHINY_PALETTES[Math.floor(Math.random() * SHINY_PALETTES.length)];
      }
      becameShiny = true;
      deps.getState().totalShiniesFound = (Number(deps.getState().totalShiniesFound) || 0) + 1;
      if (getCurrentWeather().id === 'aurora') {
        deps.getState().auroraShiniesFound = (Number(deps.getState().auroraShiniesFound) || 0) + 1;
      }

      const canvasDog = deps.getDogs().find(d => d.rosterId === entry.id);
      if (canvasDog) {
        canvasDog.isShiny = true;
        canvasDog.shinyColor = entry.shinyColor;
      }

      syncBreedCountsFromRoster();
      sfx.shiny();
    } else {
      sfx.upgrade();
    }

    updateUI();
    renderRosterTab();
    renderDogBoxTab();
    if (activeDogManageState) {
      renderDogManageModal();
    }
    saveGame();
    renderRerollModalContent(dogId, {
      keptPrevious,
      becameShiny,
      rolledShinyOdds: effectiveShinyOdds,
      rolledGrade: candidate.rollGrade,
      rolledPayout: candidate.bonusPayout,
      rolledScaling: candidate.bonusScaling,
      rolledXp: candidate.bonusXp
    });
  }

  function executeShinyGrooming(dogId: string): void {
    const now = performance.now();
    if (now - lastRerollActionAt < 140) return;
    lastRerollActionAt = now;

    initAudio();
    const found = findDogAnywhere(dogId);
    if (!found) return;
    const entry = found.entry;
    if (entry.isShiny) return;

    const breedDef = BREED_BY_KEY[normalizeBreedKey(entry.breed)];
    const groomTier: BreedTier = breedDef?.tier || 'small';
    const groomCost = getShinyGroomingCost(groomTier);
    if ((deps.getState().magicBones || 0) < groomCost) {
      sfx.thud();
      return;
    }

    deps.getState().magicBones = Math.max(0, (deps.getState().magicBones || 0) - groomCost);
    entry.isShiny = true;
    if (!entry.shinyColor) {
      entry.shinyColor = SHINY_PALETTES[Math.floor(Math.random() * SHINY_PALETTES.length)];
    }
    deps.getState().totalShiniesFound = (Number(deps.getState().totalShiniesFound) || 0) + 1;
    if (getCurrentWeather().id === 'aurora') {
      deps.getState().auroraShiniesFound = (Number(deps.getState().auroraShiniesFound) || 0) + 1;
    }

    const canvasDog = deps.getDogs().find(d => d.rosterId === entry.id);
    if (canvasDog) {
      canvasDog.isShiny = true;
      canvasDog.shinyColor = entry.shinyColor;
    }

    syncBreedCountsFromRoster();
    sfx.shiny();
    updateUI();
    renderRosterTab();
    renderDogBoxTab();
    if (activeDogManageState) {
      renderDogManageModal();
    }
    saveGame();

    const stats = getEffectiveBreedStats(entry);
    renderRerollModalContent(dogId, {
      keptPrevious: false,
      becameShiny: true,
      groomedShiny: true,
      rolledShinyOdds: 1,
      rolledGrade: stats.rollGrade,
      rolledPayout: stats.bonusPayout,
      rolledScaling: stats.bonusScaling,
      rolledXp: stats.bonusXp
    });
  }

  if (btnConfirmReroll) {
    btnConfirmReroll.style.touchAction = 'manipulation';
    btnConfirmReroll.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pendingRerollDogId) {
        executeDogReroll(pendingRerollDogId);
      }
    });
  }

  if (btnShinyGroom) {
    btnShinyGroom.style.touchAction = 'manipulation';
    btnShinyGroom.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pendingRerollDogId) {
        executeShinyGrooming(pendingRerollDogId);
      }
    });
  }

  if (btnCloseRerollModal) {
    btnCloseRerollModal.style.touchAction = 'manipulation';
    bindReliableCloseButton(btnCloseRerollModal, () => {
      initAudio();
      closeRerollModal();
    });
  }

  rerollModal?.addEventListener('click', (e) => {
    if (e.target === rerollModal) {
      closeRerollModal();
    }
  });

  const retireConfirmModal = document.getElementById('retireConfirmModal');
  const retireConfirmText = document.getElementById('retireConfirmText');

  function getDogRetirementRefund(entry: RosterEntry): {
    refund: number;
    basis: 'earned' | 'cost' | 'cap';
    baseCost: number;
    bonesEarned: number;
  } {
    const bonesEarned = Math.max(0, Math.floor(entry.bonesEarned || 0));
    const earnedRefund = Math.floor(bonesEarned * RETIRE_REFUND_RATE);
    const cfg = BREED_CONFIG[normalizeBreedKey(entry.breed)];
    const baseCost = Math.max(0, Math.floor(cfg?.cost || 0));
    const costRefund = Math.floor(baseCost * RETIRE_REFUND_RATE);
    const maxRefundCap = baseCost > 0 ? Math.floor(baseCost * 2) : earnedRefund;
    if (costRefund >= earnedRefund) {
      return { refund: costRefund, basis: 'cost', baseCost, bonesEarned };
    }
    if (baseCost > 0 && earnedRefund > maxRefundCap) {
      return { refund: maxRefundCap, basis: 'cap', baseCost, bonesEarned };
    }
    return { refund: earnedRefund, basis: 'earned', baseCost, bonesEarned };
  }

  function openRetireConfirm(dogId: string): void {
    initAudio();
    const found = findDogAnywhere(dogId);
    if (!found) return;
    if (found.location === 'roster' && deps.getState().roster.length <= 1) return;
    const target = found.entry;
    if (target.isFavorite) return;

    pendingRetireDogId = dogId;
    const refundPct = Math.round(RETIRE_REFUND_RATE * 100);
    const info = getDogRetirementRefund(target);
    if (retireConfirmText) {
      const reason = info.basis === 'cost'
        ? `${refundPct}% of their ${info.baseCost.toLocaleString()} base breed cost`
        : info.basis === 'cap'
          ? `capped at 2× their ${info.baseCost.toLocaleString()} base breed cost`
          : `${refundPct}% of their ${info.bonesEarned.toLocaleString()} lifetime bones dug`;
      retireConfirmText.textContent = `Retire ${target.name} and receive +${info.refund.toLocaleString()} Bones (${reason})?`;
    }
    if (retireConfirmModal) {
      retireConfirmModal.style.display = 'flex';
    }
  }

  document.getElementById('btnCancelRetire')?.addEventListener('click', () => {
    initAudio();
    pendingRetireDogId = null;
    if (retireConfirmModal) retireConfirmModal.style.display = 'none';
  });

  document.getElementById('btnConfirmRetire')?.addEventListener('click', () => {
    const idToRetire = pendingRetireDogId;
    pendingRetireDogId = null;
    if (retireConfirmModal) retireConfirmModal.style.display = 'none';
    if (idToRetire) {
      retireDog(idToRetire);
    }
  });

  const toBoxConfirmModal = document.getElementById('toBoxConfirmModal');
  const toBoxConfirmText = document.getElementById('toBoxConfirmText');

  function openToBoxConfirm(dogId: string): void {
    initAudio();
    const state = deps.getState();
    const target = state.roster.find(d => d.id === dogId);
    if (!target) return;
    if (state.roster.length <= 1) {
      showRetireNotice('Keep at least 1 pup active in the park.');
      return;
    }
    if (state.dogBox.length >= DOG_BOX_MAX) {
      showRetireNotice(`Dog Box is full (${DOG_BOX_MAX}/${DOG_BOX_MAX}). Swap or retire a boxed pup first.`);
      return;
    }

    pendingToBoxDogId = dogId;
    const breedDef = BREED_BY_KEY[normalizeBreedKey(target.breed)] || BREED_BY_KEY.aussie;
    const level = Math.max(1, Math.floor(target.level || 1));
    if (toBoxConfirmText) {
      toBoxConfirmText.textContent = `Send ${target.name} (${breedDef.name}, Lv. ${level}) to your Dog Box? You can swap them back into your pack anytime.`;
    }
    if (toBoxConfirmModal) {
      toBoxConfirmModal.style.display = 'flex';
    }
  }

  document.getElementById('btnCancelToBox')?.addEventListener('click', () => {
    initAudio();
    pendingToBoxDogId = null;
    if (toBoxConfirmModal) toBoxConfirmModal.style.display = 'none';
  });

  document.getElementById('btnConfirmToBox')?.addEventListener('click', () => {
    const idToBox = pendingToBoxDogId;
    pendingToBoxDogId = null;
    if (toBoxConfirmModal) toBoxConfirmModal.style.display = 'none';
    if (idToBox) {
      storeDogToBox(idToBox);
    }
  });

  toBoxConfirmModal?.addEventListener('click', (e) => {
    if (e.target === toBoxConfirmModal) {
      initAudio();
      pendingToBoxDogId = null;
      toBoxConfirmModal.style.display = 'none';
    }
  });

  const RETIRE_NOTICE_DURATION_MS = 4000;
  const RETIRE_NOTICE_FADE_MS = 250;
  let retireNoticeFadeTimer: number | null = null;
  let retireNoticeHideTimer: number | null = null;
  let dogBoxNoticeFadeTimer: number | null = null;
  let dogBoxNoticeHideTimer: number | null = null;

  function clearRetireNoticeTimers(): void {
    if (retireNoticeFadeTimer !== null) {
      window.clearTimeout(retireNoticeFadeTimer);
      retireNoticeFadeTimer = null;
    }
    if (retireNoticeHideTimer !== null) {
      window.clearTimeout(retireNoticeHideTimer);
      retireNoticeHideTimer = null;
    }
  }

  function hideRetireNotice(): void {
    clearRetireNoticeTimers();
    const noticeEl = document.getElementById('retireNotice');
    if (noticeEl) {
      noticeEl.classList.remove('is-fading-out');
      noticeEl.style.display = 'none';
      noticeEl.textContent = '';
    }
  }

  function showRetireNotice(message: string): void {
    clearRetireNoticeTimers();
    const noticeEl = document.getElementById('retireNotice');
    if (!noticeEl) return;

    noticeEl.classList.remove('is-fading-out');
    noticeEl.textContent = message;
    noticeEl.style.display = 'block';

    retireNoticeFadeTimer = window.setTimeout(() => {
      retireNoticeFadeTimer = null;
      noticeEl.classList.add('is-fading-out');
      retireNoticeHideTimer = window.setTimeout(() => {
        retireNoticeHideTimer = null;
        noticeEl.classList.remove('is-fading-out');
        noticeEl.style.display = 'none';
        noticeEl.textContent = '';
      }, RETIRE_NOTICE_FADE_MS);
    }, RETIRE_NOTICE_DURATION_MS);
  }

  function clearDogBoxNoticeTimers(): void {
    if (dogBoxNoticeFadeTimer !== null) {
      window.clearTimeout(dogBoxNoticeFadeTimer);
      dogBoxNoticeFadeTimer = null;
    }
    if (dogBoxNoticeHideTimer !== null) {
      window.clearTimeout(dogBoxNoticeHideTimer);
      dogBoxNoticeHideTimer = null;
    }
  }

  function hideDogBoxNotice(): void {
    clearDogBoxNoticeTimers();
    const noticeEl = document.getElementById('dogBoxNotice');
    if (noticeEl) {
      noticeEl.classList.remove('is-fading-out');
      noticeEl.style.display = 'none';
      noticeEl.textContent = '';
    }
  }

  function showDogBoxNotice(message: string): void {
    clearDogBoxNoticeTimers();
    const noticeEl = document.getElementById('dogBoxNotice');
    if (!noticeEl) return;

    noticeEl.classList.remove('is-fading-out');
    noticeEl.textContent = message;
    noticeEl.style.display = 'block';

    dogBoxNoticeFadeTimer = window.setTimeout(() => {
      dogBoxNoticeFadeTimer = null;
      noticeEl.classList.add('is-fading-out');
      dogBoxNoticeHideTimer = window.setTimeout(() => {
        dogBoxNoticeHideTimer = null;
        noticeEl.classList.remove('is-fading-out');
        noticeEl.style.display = 'none';
        noticeEl.textContent = '';
      }, RETIRE_NOTICE_FADE_MS);
    }, RETIRE_NOTICE_DURATION_MS);
  }

  function findClearParkSpawnSpot(): { gx: number; gy: number } {
    const gridSize = getGridSize();
    const baseRaw = hasGrandDoghousePlaced() ? { gx: 2.22, gy: 2.22 } : { gx: 2.18, gy: 1.92 };
    const base = deps.getNav().pushOutsideAllObstacles(baseRaw.gx, baseRaw.gy, 0.08);
    const minClearance = 0.48;

    const minDistToDogs = (gx: number, gy: number): number => {
      let best = Infinity;
      for (let i = 0; i < deps.getDogs().length; i++) {
        const other = deps.getDogs()[i];
        if (other.state === 'SLIDE_CLIMB' || other.state === 'SLIDE_DOWN') continue;
        const d = Math.hypot(other.gx - gx, other.gy - gy);
        if (d < best) best = d;
      }
      return best;
    };

    if (!deps.getNav().isPointBlockedByObstacle(base.gx, base.gy, 0.06) && minDistToDogs(base.gx, base.gy) >= minClearance) {
      return base;
    }

    const radii = [0.52, 0.80, 1.10, 1.42, 1.76, 2.12];
    const angleSteps = 16;
    let bestClearSpot: { gx: number; gy: number } | null = null;
    let bestClearScore = Infinity;
    let bestFallbackSpot: { gx: number; gy: number } = base;
    let bestFallbackClearance = minDistToDogs(base.gx, base.gy);

    for (let rIdx = 0; rIdx < radii.length; rIdx++) {
      const radius = radii[rIdx];
      for (let aIdx = 0; aIdx < angleSteps; aIdx++) {
        const ang = (aIdx / angleSteps) * Math.PI * 2 + rIdx * 0.21;
        const cx = base.gx + Math.cos(ang) * radius;
        const cy = base.gy + Math.sin(ang) * radius;
        if (cx < 0.44 || cx > gridSize - 0.44 || cy < 0.44 || cy > gridSize - 0.44) continue;
        if (deps.getNav().isPointBlockedByObstacle(cx, cy, 0.08) || deps.getNav().isNearSlideZone(cx, cy)) continue;

        const dogClearance = minDistToDogs(cx, cy);
        if (dogClearance > bestFallbackClearance) {
          bestFallbackClearance = dogClearance;
          bestFallbackSpot = { gx: cx, gy: cy };
        }
        if (dogClearance >= minClearance) {
          const frontPenalty = (cx < base.gx - 0.30 || cy < base.gy - 0.30) ? 0.26 : 0;
          const score = radius + frontPenalty;
          if (score < bestClearScore) {
            bestClearScore = score;
            bestClearSpot = { gx: cx, gy: cy };
          }
        }
      }
      if (bestClearSpot) break;
    }

    return bestClearSpot || bestFallbackSpot;
  }

  function spawnEntryOnCanvas(entry: RosterEntry): void {
    const spawnPos = findClearParkSpawnSpot();
    const spawnedDog = deps.createDog(
      spawnPos.gx,
      spawnPos.gy,
      entry.id,
      normalizeBreedKey(entry.breed),
      Boolean(entry.isShiny),
      entry.shinyColor || null
    );
    if (!spawnedDog.isNightSleep) {
      spawnedDog.petBounce = 0.24;
      spawnedDog.timer = 0.45 + Math.random() * 0.85;
    }
    deps.getDogs().push(spawnedDog);
  }

  function storeDogToBox(rosterDogId: string): boolean {
    initAudio();
    if (deps.getState().roster.length <= 1) {
      showRetireNotice('Keep at least 1 pup active in the park!');
      return false;
    }
    if (deps.getState().dogBox.length >= DOG_BOX_MAX) {
      showRetireNotice(`Dog Box is full (${DOG_BOX_MAX}/${DOG_BOX_MAX}). Swap or retire a boxed pup first.`);
      return false;
    }
    const idx = deps.getState().roster.findIndex(d => d.id === rosterDogId);
    if (idx === -1) return false;

    const [movedDog] = deps.getState().roster.splice(idx, 1);
    deps.getState().dogBox.push(movedDog);

    const canvasIdx = deps.getDogs().findIndex(d => d.rosterId === movedDog.id);
    if (canvasIdx !== -1) {
      deps.getDogs().splice(canvasIdx, 1);
    }

    syncBreedCountsFromRoster();
    sfx.collect();
    showRetireNotice(`${movedDog.name} moved to Dog Box (${deps.getState().dogBox.length}/${DOG_BOX_MAX}).`);
    updateUI();
    renderRosterTab();
    renderDogBoxTab();
    saveGame();
    deps.onOnboardingEvent?.('move_dog_storage');
    return true;
  }

  function addBoxDogToPack(boxDogId: string): boolean {
    initAudio();
    if (!canRecruitNewDog(deps.getState().parkExpanded, getTotalDogs(), BASE_MAX_DOGS, EXPANDED_MAX_DOGS)) {
      return false;
    }
    const boxIdx = deps.getState().dogBox.findIndex(d => d.id === boxDogId);
    if (boxIdx === -1) return false;

    const [movedDog] = deps.getState().dogBox.splice(boxIdx, 1);
    deps.getState().roster.push(movedDog);
    syncBreedCountsFromRoster();
    spawnEntryOnCanvas(movedDog);

    if (deps.getState().roster.length >= BASE_MAX_DOGS) {
      deps.getState().everFullPack = true;
    }
    if (deps.getState().roster.length >= EXPANDED_MAX_DOGS) {
      deps.getState().everExpandedPack = true;
    }

    sfx.upgrade();
    closeDogManageModal();
    showDogBoxNotice(`${movedDog.name} joined your active park pack!`);
    showRetireNotice(`${movedDog.name} joined your active park pack!`);
    updateUI();
    renderRosterTab();
    renderDogBoxTab();
    saveGame();
    deps.onOnboardingEvent?.('move_dog_storage');
    return true;
  }

  function swapPackAndBoxDogs(rosterDogId: string, boxDogId: string): boolean {
    initAudio();
    const rosterIdx = deps.getState().roster.findIndex(d => d.id === rosterDogId);
    const boxIdx = deps.getState().dogBox.findIndex(d => d.id === boxDogId);
    if (rosterIdx === -1 || boxIdx === -1) return false;

    const outgoingDog = deps.getState().roster[rosterIdx];
    const incomingDog = deps.getState().dogBox[boxIdx];

    deps.getState().roster[rosterIdx] = incomingDog;
    deps.getState().dogBox[boxIdx] = outgoingDog;

    const canvasIdx = deps.getDogs().findIndex(d => d.rosterId === outgoingDog.id);
    if (canvasIdx !== -1) {
      deps.getDogs().splice(canvasIdx, 1);
    }
    syncBreedCountsFromRoster();
    spawnEntryOnCanvas(incomingDog);

    sfx.gather();
    closeDogManageModal();
    const swapMsg = `Swapped ${incomingDog.name} into the park and stored ${outgoingDog.name} in the Dog Box!`;
    showRetireNotice(swapMsg);
    showDogBoxNotice(swapMsg);
    deps.onOnboardingEvent?.('move_dog_storage');
    updateUI();
    renderRosterTab();
    renderDogBoxTab();
    saveGame();
    return true;
  }

  const PRESET_EDIT_PENCIL_SVG =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 20h9"/>' +
    '<path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>' +
    '</svg>';

  let presetNoticeFadeTimer: number | null = null;
  let presetNoticeHideTimer: number | null = null;

  function clearPresetNoticeTimers(): void {
    if (presetNoticeFadeTimer !== null) {
      window.clearTimeout(presetNoticeFadeTimer);
      presetNoticeFadeTimer = null;
    }
    if (presetNoticeHideTimer !== null) {
      window.clearTimeout(presetNoticeHideTimer);
      presetNoticeHideTimer = null;
    }
  }

  function hidePresetNotice(): void {
    clearPresetNoticeTimers();
    const noticeEl = document.getElementById('packPresetsNotice');
    if (noticeEl) {
      noticeEl.classList.remove('is-fading-out');
      noticeEl.style.display = 'none';
      noticeEl.textContent = '';
    }
  }

  function showPresetNotice(message: string): void {
    clearPresetNoticeTimers();
    const noticeEl = document.getElementById('packPresetsNotice');
    if (!noticeEl) {
      showRetireNotice(message);
      return;
    }

    noticeEl.classList.remove('is-fading-out');
    noticeEl.textContent = message;
    noticeEl.style.display = 'block';

    presetNoticeFadeTimer = window.setTimeout(() => {
      presetNoticeFadeTimer = null;
      noticeEl.classList.add('is-fading-out');
      presetNoticeHideTimer = window.setTimeout(() => {
        presetNoticeHideTimer = null;
        noticeEl.classList.remove('is-fading-out');
        noticeEl.style.display = 'none';
        noticeEl.textContent = '';
      }, RETIRE_NOTICE_FADE_MS);
    }, 3600);
  }

  function applyPresetSlot(slotIndex: number): boolean {
    initAudio();
    const presets = ensurePackPresets();
    const preset = presets[slotIndex];
    if (!preset) return false;

    const st = deps.getState();
    const result = applyPackPresetSwap({
      preset,
      roster: st.roster,
      dogBox: st.dogBox,
      maxActiveDogs: getMaxDogs(),
      dogBoxMax: DOG_BOX_MAX
    });

    if (!result.ok) {
      if (result.reason === 'empty') {
        openPresetEditModal(slotIndex, true);
        return false;
      }
      if (result.reason === 'box_full') {
        sfx.thud();
        showPresetNotice(
          `Dog Box is full (${st.dogBox.length}/${DOG_BOX_MAX}) — free ${result.neededBoxSlots} ${result.neededBoxSlots === 1 ? 'slot' : 'slots'} to swap to ${preset.name}.`
        );
        return false;
      }
      return false;
    }

    if (result.reason === 'already_active' || !result.changed) {
      sfx.collect();
      showPresetNotice(`${preset.name} is already active in the park.`);
      return true;
    }

    st.roster = result.nextRoster;
    st.dogBox = result.nextDogBox;

    // Keep staying dogs right where they are on the island; remove only outgoing and spawn only incoming
    const leavingIdSet = new Set(result.leavingDogs.map(d => d.id));
    const canvasDogs = deps.getDogs();
    for (let i = canvasDogs.length - 1; i >= 0; i--) {
      if (leavingIdSet.has(canvasDogs[i].rosterId)) {
        canvasDogs.splice(i, 1);
      }
    }
    for (const incomingDog of result.enteringDogs) {
      if (!canvasDogs.some(d => d.rosterId === incomingDog.id)) {
        spawnEntryOnCanvas(incomingDog);
      }
    }

    if (st.roster.length >= BASE_MAX_DOGS) {
      st.everFullPack = true;
    }
    if (st.roster.length >= EXPANDED_MAX_DOGS) {
      st.everExpandedPack = true;
    }

    syncBreedCountsFromRoster();
    sfx.gather();

    const movedInCount = result.enteringDogs.length;
    const movedOutCount = result.leavingDogs.length;
    let swapSummary = `Swapped to ${preset.name}`;
    if (movedInCount > 0 && movedOutCount > 0) {
      swapSummary += ` — ${movedInCount} ${movedInCount === 1 ? 'pup' : 'pups'} rotated in.`;
    } else if (movedInCount > 0) {
      swapSummary += ` — ${movedInCount} ${movedInCount === 1 ? 'pup' : 'pups'} joined the park.`;
    } else if (movedOutCount > 0) {
      swapSummary += ` — stored ${movedOutCount} ${movedOutCount === 1 ? 'pup' : 'pups'} in Dog Box.`;
    }
    if (result.keptExtraForBoxCap > 0) {
      swapSummary += ` Kept ${result.keptExtraForBoxCap} extra active ${result.keptExtraForBoxCap === 1 ? 'pup' : 'pups'} (Dog Box full).`;
    }

    showPresetNotice(swapSummary);
    updateUI();
    renderRosterTab();
    renderDogBoxTab();
    saveGame();
    deps.onOnboardingEvent?.('move_dog_storage');
    return true;
  }

  // Preset Editor Modal
  const presetEditModal = document.getElementById('presetEditModal');
  const presetEditTitle = document.getElementById('presetEditTitle');
  const presetNameInput = document.getElementById('presetNameInput') as HTMLInputElement | null;
  const presetNameCount = document.getElementById('presetNameCount');
  const presetThemeRow = document.getElementById('presetThemeRow');
  const btnPresetUseCurrent = document.getElementById('btnPresetUseCurrent') as HTMLButtonElement | null;
  const btnPresetAutoFill = document.getElementById('btnPresetAutoFill') as HTMLButtonElement | null;
  const btnPresetClear = document.getElementById('btnPresetClear') as HTMLButtonElement | null;
  const presetAutoFillStatus = document.getElementById('presetAutoFillStatus');
  const presetSelectionSummary = document.getElementById('presetSelectionSummary');
  const presetLineupSlotsGrid = document.getElementById('presetLineupSlotsGrid');
  const presetAvailablePoolWrap = document.getElementById('presetAvailablePoolWrap');
  const presetPoolTitle = document.getElementById('presetPoolTitle');
  const presetPoolCount = document.getElementById('presetPoolCount');
  const btnPresetClearSlot = document.getElementById('btnPresetClearSlot') as HTMLButtonElement | null;
  const btnPresetClosePool = document.getElementById('btnPresetClosePool') as HTMLButtonElement | null;
  const presetDogPickerGrid = document.getElementById('presetDogPickerGrid');
  const btnPresetSaveOnly = document.getElementById('btnPresetSaveOnly') as HTMLButtonElement | null;
  const btnPresetSaveAndSwap = document.getElementById('btnPresetSaveAndSwap') as HTMLButtonElement | null;
  const btnClosePresetEdit = document.getElementById('btnClosePresetEdit');

  interface PresetEditorDraft {
    slotIndex: number;
    name: string;
    theme: PackPresetThemeId;
    slotDogIds: Array<string | null>;
    activeSlotIndex: number | null;
    statusMessage: string | null;
  }

  let activePresetDraft: PresetEditorDraft | null = null;

  function buildFixedSlotArray(ids: readonly string[], maxDogs: number): Array<string | null> {
    const out: Array<string | null> = Array.from({ length: maxDogs }, () => null);
    const seen = new Set<string>();
    let writeIdx = 0;
    for (const id of ids) {
      if (!id || seen.has(id) || writeIdx >= maxDogs) continue;
      seen.add(id);
      out[writeIdx++] = id;
    }
    return out;
  }

  function findNextEmptySlotIndex(slots: ReadonlyArray<string | null>, afterIndex: number): number | null {
    for (let i = afterIndex + 1; i < slots.length; i++) {
      if (!slots[i]) return i;
    }
    for (let i = 0; i < afterIndex; i++) {
      if (!slots[i]) return i;
    }
    return null;
  }

  function setPresetEditorStatus(msg: string | null): void {
    if (activePresetDraft) {
      activePresetDraft.statusMessage = msg;
    }
    if (!presetAutoFillStatus) return;
    if (!msg) {
      presetAutoFillStatus.style.display = 'none';
      presetAutoFillStatus.textContent = '';
    } else {
      presetAutoFillStatus.style.display = 'block';
      presetAutoFillStatus.textContent = msg;
    }
  }

  function syncPresetNameCount(val: string): void {
    if (!presetNameCount) return;
    const len = val.length;
    presetNameCount.textContent = `${len}/${PACK_PRESET_NAME_MAX_LEN}`;
    presetNameCount.classList.toggle('is-at-limit', len >= PACK_PRESET_NAME_MAX_LEN);
  }

  function renderPresetEditorContent(): void {
    if (!activePresetDraft) return;
    const draft = activePresetDraft;
    const maxDogs = getMaxDogs();
    const activeWeather = getCurrentWeather();
    const themeMeta = PACK_PRESET_THEME_BY_ID[draft.theme] || PACK_PRESET_THEME_BY_ID.custom;
    const allDogs = getAllOwnedDogs();
    const dogById = new Map<string, RosterEntry>();
    for (const d of allDogs) dogById.set(d.id, d);

    // Normalize fixed-length slots (6 or 8), pruning retired/duplicate IDs cleanly
    const normalizedSlots: Array<string | null> = Array.from({ length: maxDogs }, () => null);
    const seenInLineup = new Set<string>();
    for (let i = 0; i < maxDogs; i++) {
      const id = draft.slotDogIds[i] ?? null;
      if (id && dogById.has(id) && !seenInLineup.has(id)) {
        normalizedSlots[i] = id;
        seenInLineup.add(id);
      }
    }
    draft.slotDogIds = normalizedSlots;
    if (draft.activeSlotIndex !== null && (draft.activeSlotIndex < 0 || draft.activeSlotIndex >= maxDogs)) {
      draft.activeSlotIndex = null;
    }

    const filledIds = draft.slotDogIds.filter((id): id is string => Boolean(id));
    const activeRosterIds = new Set(deps.getState().roster.map(d => d.id));

    if (presetEditTitle) {
      presetEditTitle.textContent = `Preset ${draft.slotIndex + 1} Setup`;
    }
    if (presetNameInput && document.activeElement !== presetNameInput) {
      presetNameInput.maxLength = PACK_PRESET_NAME_MAX_LEN;
      presetNameInput.value = draft.name;
    }
    syncPresetNameCount(presetNameInput ? presetNameInput.value : draft.name);

    if (btnPresetAutoFill) {
      const autoLabel =
        draft.theme === 'custom' ? activeWeather.name : themeMeta.shortLabel;
      btnPresetAutoFill.textContent = `Auto-Fill · ${autoLabel}`;
    }

    if (presetThemeRow) {
      presetThemeRow.innerHTML = '';
      PACK_PRESET_THEMES.forEach(theme => {
        const isSelected = theme.id === draft.theme;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `preset-theme-btn${isSelected ? ' active' : ''}`;
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', String(isSelected));
        btn.innerHTML = `<span class="preset-theme-icon">${uiIconHtml(theme.icon)}</span><span>${theme.shortLabel}</span>`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          initAudio();
          if (!activePresetDraft) return;
          activePresetDraft.theme = theme.id;
          sfx.collect();
          renderPresetEditorContent();
        });
        presetThemeRow.appendChild(btn);
      });
    }

    const matchedSelectedCount = filledIds.reduce((count, id) => {
      const dog = dogById.get(id);
      if (!dog) return count;
      return count + (doesDogMatchPresetGoal(dog.breed, draft.theme, activeWeather.id) ? 1 : 0);
    }, 0);

    if (presetSelectionSummary) {
      const matchLabel = draft.theme === 'custom' ? activeWeather.name : themeMeta.shortLabel;
      presetSelectionSummary.textContent =
        matchedSelectedCount > 0
          ? `${filledIds.length} / ${maxDogs} filled · ${matchedSelectedCount} ${matchLabel} ${matchedSelectedCount === 1 ? 'match' : 'matches'}`
          : `${filledIds.length} / ${maxDogs} filled`;
    }

    if (btnPresetSaveAndSwap) {
      btnPresetSaveAndSwap.disabled = filledIds.length === 0;
    }
    if (btnPresetClear) {
      btnPresetClear.disabled = filledIds.length === 0;
    }

    setPresetEditorStatus(draft.statusMessage);

    const weatherGlowClass =
      draft.theme === 'sunny' ||
      draft.theme === 'rain' ||
      draft.theme === 'windy' ||
      draft.theme === 'twilight' ||
      draft.theme === 'snow'
        ? `weather-${draft.theme}`
        : `weather-${activeWeather.id}`;

    // 1. Render all Pack Slots (6 or 8) cleanly at top of Lineup Picker
    if (presetLineupSlotsGrid) {
      presetLineupSlotsGrid.innerHTML = '';
      presetLineupSlotsGrid.classList.toggle('is-expanded', maxDogs > 6);

      for (let i = 0; i < maxDogs; i++) {
        const assignedId = draft.slotDogIds[i];
        const dog = assignedId ? dogById.get(assignedId) ?? null : null;
        const isActiveSlot = draft.activeSlotIndex === i;
        const isGoalMatch = dog ? doesDogMatchPresetGoal(dog.breed, draft.theme, activeWeather.id) : false;

        const slotWrap = document.createElement('div');
        slotWrap.className =
          `preset-lineup-slot` +
          `${dog ? ' is-filled' : ' is-empty'}` +
          `${isActiveSlot ? ' is-active-slot' : ''}` +
          `${dog?.isShiny ? ' is-shiny' : ''}` +
          `${isGoalMatch ? ` is-weather-match ${weatherGlowClass}` : ''}`;
        slotWrap.setAttribute('role', 'listitem');

        const slotBtn = document.createElement('button');
        slotBtn.type = 'button';
        slotBtn.className = 'preset-lineup-slot-btn';
        slotBtn.setAttribute('aria-pressed', String(isActiveSlot));

        const numBadge = document.createElement('span');
        numBadge.className = 'preset-lineup-slot-num';
        numBadge.textContent = String(i + 1);
        slotBtn.appendChild(numBadge);

        if (dog) {
          const breedLabel = BREED_LABELS[dog.breed] || dog.breed;
          slotBtn.setAttribute(
            'aria-label',
            `Slot ${i + 1}: ${dog.name} (${breedLabel}, Lv. ${dog.level}). Tap to choose a different pup.`
          );
          slotBtn.title = `Slot ${i + 1}: ${dog.name} (${breedLabel}, Lv. ${dog.level}) — tap to replace`;

          const img = document.createElement('img');
          img.className = 'preset-lineup-portrait';
          img.src = getDogEntryPortraitUrl(dog);
          img.alt = dog.name;
          slotBtn.appendChild(img);

          const lvlEl = document.createElement('span');
          lvlEl.className = 'preset-lineup-lvl';
          lvlEl.textContent = `Lv.${dog.level}`;
          slotBtn.appendChild(lvlEl);

          const nameEl = document.createElement('span');
          nameEl.className = 'preset-lineup-name';
          nameEl.textContent = dog.name;
          slotBtn.appendChild(nameEl);
        } else {
          slotBtn.setAttribute('aria-label', `Slot ${i + 1}: Empty. Tap to pick a pup.`);
          slotBtn.title = `Tap to pick a pup for Slot ${i + 1}`;

          const plusEl = document.createElement('span');
          plusEl.className = 'preset-lineup-plus';
          plusEl.setAttribute('aria-hidden', 'true');
          plusEl.textContent = '+';

          const emptyLabel = document.createElement('span');
          emptyLabel.className = 'preset-lineup-empty-label';
          emptyLabel.textContent = isActiveSlot ? 'Picking…' : 'Pick Pup';

          slotBtn.append(plusEl, emptyLabel);
        }

        slotBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          initAudio();
          if (!activePresetDraft) return;
          activePresetDraft.activeSlotIndex = activePresetDraft.activeSlotIndex === i ? null : i;
          activePresetDraft.statusMessage = null;
          sfx.collect();
          renderPresetEditorContent();
          if (activePresetDraft.activeSlotIndex !== null && presetAvailablePoolWrap) {
            window.requestAnimationFrame(() => {
              presetAvailablePoolWrap.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            });
          }
        });

        slotWrap.appendChild(slotBtn);

        if (dog) {
          const removeBtn = document.createElement('button');
          removeBtn.type = 'button';
          removeBtn.className = 'preset-lineup-remove-btn';
          removeBtn.setAttribute('aria-label', `Remove ${dog.name} from Slot ${i + 1}`);
          removeBtn.title = `Remove ${dog.name}`;
          removeBtn.textContent = '×';
          removeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            initAudio();
            if (!activePresetDraft) return;
            activePresetDraft.slotDogIds[i] = null;
            activePresetDraft.statusMessage = null;
            sfx.collect();
            renderPresetEditorContent();
          });
          slotWrap.appendChild(removeBtn);
        }

        presetLineupSlotsGrid.appendChild(slotWrap);
      }
    }

    // 2. Render Available Pups Pool (ONLY dogs NOT currently in the preset lineup) when a slot is selected
    if (presetAvailablePoolWrap && presetDogPickerGrid) {
      if (draft.activeSlotIndex === null) {
        presetAvailablePoolWrap.style.display = 'none';
        presetDogPickerGrid.innerHTML = '';
      } else {
        const targetSlotIdx = draft.activeSlotIndex;
        const currentSlotDogId = draft.slotDogIds[targetSlotIdx];
        const currentSlotDog = currentSlotDogId ? dogById.get(currentSlotDogId) ?? null : null;

        const availableDogs = allDogs
          .filter(d => !seenInLineup.has(d.id))
          .sort((a, b) => {
            const matchA = doesDogMatchPresetGoal(a.breed, draft.theme, activeWeather.id) ? 1 : 0;
            const matchB = doesDogMatchPresetGoal(b.breed, draft.theme, activeWeather.id) ? 1 : 0;
            if (matchA !== matchB) return matchB - matchA;
            const specA = BREED_BY_KEY[normalizeBreedKey(a.breed)];
            const specB = BREED_BY_KEY[normalizeBreedKey(b.breed)];
            const tierA = DOG_BOX_TIER_ORDER[specA?.tier || 'small'];
            const tierB = DOG_BOX_TIER_ORDER[specB?.tier || 'small'];
            if (tierA !== tierB) return tierB - tierA;
            const rankA = specA?.rank ?? 0;
            const rankB = specB?.rank ?? 0;
            if (rankA !== rankB) return rankB - rankA;
            if (a.level !== b.level) return b.level - a.level;
            return a.name.localeCompare(b.name);
          });

        presetAvailablePoolWrap.style.display = 'flex';
        if (presetPoolTitle) {
          presetPoolTitle.textContent = currentSlotDog
            ? `Replace ${currentSlotDog.name} (Slot ${targetSlotIdx + 1})`
            : `Pick for Slot ${targetSlotIdx + 1}`;
        }
        if (presetPoolCount) {
          presetPoolCount.textContent = `${availableDogs.length} available`;
        }
        if (btnPresetClearSlot) {
          btnPresetClearSlot.style.display = currentSlotDog ? 'inline-flex' : 'none';
        }

        presetDogPickerGrid.innerHTML = '';
        if (availableDogs.length === 0) {
          const emptyMsg = document.createElement('div');
          emptyMsg.className = 'preset-pool-empty';
          emptyMsg.textContent = 'All of your owned pups are already in this preset lineup.';
          presetDogPickerGrid.appendChild(emptyMsg);
        } else {
          availableDogs.forEach(dog => {
            const isGoalMatch = doesDogMatchPresetGoal(dog.breed, draft.theme, activeWeather.id);
            const isInPark = activeRosterIds.has(dog.id);
            const breedLabel = BREED_LABELS[dog.breed] || dog.breed;

            const slot = document.createElement('button');
            slot.type = 'button';
            slot.className =
              `dog-box-slot is-occupied preset-picker-slot` +
              `${dog.isShiny ? ' is-shiny' : ''}` +
              `${dog.isFavorite ? ' is-favorite' : ''}` +
              `${isGoalMatch ? ` is-weather-match ${weatherGlowClass}` : ''}`;
            slot.setAttribute(
              'aria-label',
              `Assign ${dog.name} (${breedLabel}, Lv. ${dog.level}${isInPark ? ', Active in Park' : ', In Dog Box'}) to Slot ${targetSlotIdx + 1}`
            );
            slot.title = `${dog.name} (${breedLabel}, Lv. ${dog.level}${isInPark ? ' · In Park' : ' · In Box'})`;

            if (dog.isFavorite) {
              const favBadge = document.createElement('span');
              favBadge.className = 'dog-box-slot-fav';
              favBadge.innerHTML = uiIconHtml('starFilled');
              slot.appendChild(favBadge);
            }

            if (dog.isShiny) {
              const shinyBadge = document.createElement('span');
              shinyBadge.className = 'dog-box-slot-shiny';
              shinyBadge.innerHTML = uiIconHtml('spark');
              slot.appendChild(shinyBadge);
            }

            const img = document.createElement('img');
            img.className = 'dog-box-portrait';
            img.src = getDogEntryPortraitUrl(dog);
            img.alt = dog.name;
            slot.appendChild(img);

            const lvlBadge = document.createElement('span');
            lvlBadge.className = 'dog-box-slot-lvl';
            lvlBadge.textContent = isInPark ? `Park · Lv.${dog.level}` : `Lv.${dog.level}`;
            slot.appendChild(lvlBadge);

            const nameEl = document.createElement('span');
            nameEl.className = 'dog-box-slot-name';
            nameEl.textContent = dog.name;
            slot.appendChild(nameEl);

            slot.addEventListener('click', (e) => {
              e.stopPropagation();
              initAudio();
              if (!activePresetDraft || activePresetDraft.activeSlotIndex === null) return;
              const idx = activePresetDraft.activeSlotIndex;
              const wasReplacing = Boolean(activePresetDraft.slotDogIds[idx]);
              activePresetDraft.slotDogIds[idx] = dog.id;
              activePresetDraft.statusMessage = null;
              if (wasReplacing) {
                activePresetDraft.activeSlotIndex = null;
              } else {
                activePresetDraft.activeSlotIndex = findNextEmptySlotIndex(activePresetDraft.slotDogIds, idx);
              }
              sfx.collect();
              renderPresetEditorContent();
            });

            presetDogPickerGrid.appendChild(slot);
          });
        }
      }
    }
  }

  function openPresetEditModal(slotIndex: number, prefillCurrentIfEmpty = false): void {
    initAudio();
    const presets = ensurePackPresets();
    const slot = presets[slotIndex];
    if (!slot) return;

    const maxDogs = getMaxDogs();
    const validIds = getPresetValidDogIds(slot, getAllOwnedDogIdSet(), maxDogs);
    const usePrefill = prefillCurrentIfEmpty && validIds.length === 0;
    const initialIds = usePrefill
      ? deps.getState().roster.map(d => d.id).slice(0, maxDogs)
      : validIds.slice();
    const initialSlots = buildFixedSlotArray(initialIds, maxDogs);

    activePresetDraft = {
      slotIndex,
      name: slot.name,
      theme: slot.theme,
      slotDogIds: initialSlots,
      activeSlotIndex: null,
      statusMessage: usePrefill
        ? 'Pre-loaded with your current pack — tap any slot to swap pups, or hit Auto-Fill.'
        : null
    };

    renderPresetEditorContent();
    if (presetNameInput) {
      presetNameInput.maxLength = PACK_PRESET_NAME_MAX_LEN;
      presetNameInput.value = activePresetDraft.name;
      syncPresetNameCount(presetNameInput.value);
    }
    if (presetEditModal) {
      presetEditModal.style.display = 'flex';
    }
  }

  function closePresetEditModal(): void {
    if (
      presetEditModal &&
      document.activeElement instanceof HTMLElement &&
      presetEditModal.contains(document.activeElement)
    ) {
      document.activeElement.blur();
      resetPhantomScroll();
      scheduleResize();
    }
    activePresetDraft = null;
    if (presetEditModal) {
      presetEditModal.style.display = 'none';
    }
  }

  function commitPresetDraft(swapImmediately: boolean): void {
    initAudio();
    if (!activePresetDraft) return;
    const presets = ensurePackPresets();
    const slotIndex = activePresetDraft.slotIndex;
    const fallbackName = DEFAULT_PACK_PRESET_TEMPLATES[slotIndex]?.name || `Preset ${slotIndex + 1}`;
    const rawName = presetNameInput ? presetNameInput.value : activePresetDraft.name;
    const cleanName = sanitizeDisplayName(rawName, fallbackName, PACK_PRESET_NAME_MAX_LEN);
    const validIdSet = getAllOwnedDogIdSet();
    const cleanIds = activePresetDraft.slotDogIds
      .filter((id): id is string => typeof id === 'string' && validIdSet.has(id))
      .slice(0, getMaxDogs());

    presets[slotIndex] = {
      id: presets[slotIndex].id,
      name: cleanName,
      theme: activePresetDraft.theme,
      dogIds: cleanIds
    };

    closePresetEditModal();

    if (swapImmediately && cleanIds.length > 0) {
      applyPresetSlot(slotIndex);
      return;
    }

    sfx.collect();
    showPresetNotice(
      cleanIds.length > 0
        ? `Saved ${cleanName} (${cleanIds.length}/${getMaxDogs()} pups).`
        : `Cleared ${cleanName} lineup.`
    );
    renderPackPresetsStrip();
    saveGame();
  }

  if (presetNameInput) {
    presetNameInput.maxLength = PACK_PRESET_NAME_MAX_LEN;
    presetNameInput.addEventListener('input', () => {
      if (presetNameInput.value.length > PACK_PRESET_NAME_MAX_LEN) {
        presetNameInput.value = presetNameInput.value.slice(0, PACK_PRESET_NAME_MAX_LEN);
      }
      if (activePresetDraft) {
        activePresetDraft.name = presetNameInput.value;
      }
      syncPresetNameCount(presetNameInput.value);
    });
    presetNameInput.addEventListener('keydown', (ev: KeyboardEvent) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        presetNameInput.blur();
      }
    });
    presetNameInput.addEventListener('blur', () => {
      resetPhantomScroll();
      scheduleResize();
      window.setTimeout(() => {
        resetPhantomScroll();
        resize(true);
      }, 80);
      window.setTimeout(() => {
        resetPhantomScroll();
        resize(true);
      }, 260);
    });
  }

  if (btnPresetUseCurrent) {
    btnPresetUseCurrent.addEventListener('click', (e) => {
      e.stopPropagation();
      initAudio();
      if (!activePresetDraft) return;
      const maxDogs = getMaxDogs();
      const curIds = deps.getState().roster.map(d => d.id).slice(0, maxDogs);
      activePresetDraft.slotDogIds = buildFixedSlotArray(curIds, maxDogs);
      activePresetDraft.activeSlotIndex = null;
      activePresetDraft.statusMessage = `Loaded current Active Pack (${curIds.length} ${curIds.length === 1 ? 'pup' : 'pups'}).`;
      sfx.collect();
      renderPresetEditorContent();
    });
  }

  if (btnPresetAutoFill) {
    btnPresetAutoFill.addEventListener('click', (e) => {
      e.stopPropagation();
      initAudio();
      if (!activePresetDraft) return;
      const allDogs = getAllOwnedDogs();
      const maxDogs = getMaxDogs();
      const mode = resolveAutoFillModeForTheme(activePresetDraft.theme);
      const res = buildAutoFillPresetLineup({
        allDogs,
        mode,
        activeWeatherId: getCurrentWeather().id,
        maxActiveDogs: maxDogs
      });
      activePresetDraft.slotDogIds = buildFixedSlotArray(res.dogIds, maxDogs);
      activePresetDraft.activeSlotIndex = null;
      activePresetDraft.statusMessage = res.summary;
      sfx.upgrade();
      renderPresetEditorContent();
    });
  }

  if (btnPresetClear) {
    btnPresetClear.addEventListener('click', (e) => {
      e.stopPropagation();
      initAudio();
      if (!activePresetDraft) return;
      activePresetDraft.slotDogIds = Array.from({ length: getMaxDogs() }, () => null);
      activePresetDraft.activeSlotIndex = 0;
      activePresetDraft.statusMessage = 'Lineup cleared — tap a pup below to fill Slot 1, or save to leave empty.';
      sfx.collect();
      renderPresetEditorContent();
    });
  }

  if (btnPresetClearSlot) {
    btnPresetClearSlot.addEventListener('click', (e) => {
      e.stopPropagation();
      initAudio();
      if (!activePresetDraft || activePresetDraft.activeSlotIndex === null) return;
      activePresetDraft.slotDogIds[activePresetDraft.activeSlotIndex] = null;
      activePresetDraft.statusMessage = null;
      sfx.collect();
      renderPresetEditorContent();
    });
  }

  if (btnPresetClosePool) {
    btnPresetClosePool.addEventListener('click', (e) => {
      e.stopPropagation();
      initAudio();
      if (!activePresetDraft) return;
      activePresetDraft.activeSlotIndex = null;
      sfx.collect();
      renderPresetEditorContent();
    });
  }

  if (btnPresetSaveOnly) {
    btnPresetSaveOnly.addEventListener('click', (e) => {
      e.stopPropagation();
      commitPresetDraft(false);
    });
  }

  if (btnPresetSaveAndSwap) {
    btnPresetSaveAndSwap.addEventListener('click', (e) => {
      e.stopPropagation();
      commitPresetDraft(true);
    });
  }

  if (btnClosePresetEdit) {
    btnClosePresetEdit.style.touchAction = 'manipulation';
    bindReliableCloseButton(btnClosePresetEdit, () => {
      initAudio();
      closePresetEditModal();
    });
  }

  presetEditModal?.addEventListener('click', (e) => {
    if (e.target === presetEditModal) {
      closePresetEditModal();
    }
  });

  function renderPackPresetsStrip(): void {
    const strip = document.getElementById('packPresetsStrip');
    if (!strip) return;

    const st = deps.getState();
    const presets = ensurePackPresets();
    const validIds = getAllOwnedDogIdSet();
    const maxDogs = getMaxDogs();
    const activeWeather = getCurrentWeather();

    const hintEl = document.getElementById('packPresetsHint');
    if (hintEl) {
      hintEl.innerHTML = `${uiIconHtml(activeWeather.icon)} <span>${activeWeather.name} · Tap to swap</span>`;
    }

    strip.innerHTML = '';
    presets.forEach((preset, idx) => {
      const savedIds = getPresetValidDogIds(preset, validIds, maxDogs);
      const isEmpty = savedIds.length === 0;
      const isActive = !isEmpty && isPresetMatchingActivePack(preset, st.roster, validIds, maxDogs);
      const isWeatherMatch = !isEmpty && doesPresetThemeMatchWeather(preset.theme, activeWeather.id);
      const themeMeta = PACK_PRESET_THEME_BY_ID[preset.theme] || PACK_PRESET_THEME_BY_ID.custom;

      const card = document.createElement('div');
      card.className =
        `pack-preset-card` +
        `${isEmpty ? ' is-empty' : ''}` +
        `${isActive ? ' is-active' : ''}` +
        `${isWeatherMatch ? ` is-weather-match weather-${activeWeather.id}` : ''}`;
      card.setAttribute('role', 'listitem');

      const mainBtn = document.createElement('button');
      mainBtn.type = 'button';
      mainBtn.className = 'pack-preset-main';
      mainBtn.setAttribute(
        'aria-label',
        isEmpty
          ? `Set up ${preset.name} preset`
          : isActive
            ? `${preset.name} (${savedIds.length}/${maxDogs} pups, currently active)`
            : `Swap active pack to ${preset.name} (${savedIds.length}/${maxDogs} pups${isWeatherMatch ? `, matches ${activeWeather.name} weather` : ''})`
      );
      mainBtn.title = isEmpty
        ? `Tap to set up ${preset.name}`
        : isActive
          ? `${preset.name} is currently active`
          : `Tap to swap to ${preset.name}`;

      const topLine = document.createElement('div');
      topLine.className = 'pack-preset-top';
      const iconSpan = document.createElement('span');
      iconSpan.className = 'pack-preset-icon';
      iconSpan.innerHTML = uiIconHtml(themeMeta.icon);
      const nameSpan = document.createElement('span');
      nameSpan.className = 'pack-preset-name';
      nameSpan.textContent = preset.name;
      topLine.append(iconSpan, nameSpan);

      const metaLine = document.createElement('div');
      metaLine.className = 'pack-preset-meta';
      if (isEmpty) {
        metaLine.textContent = 'Empty · Tap to set';
      } else {
        const countSpan = document.createElement('span');
        countSpan.className = 'pack-preset-count';
        countSpan.textContent = `${savedIds.length}/${maxDogs}`;
        const sepSpan = document.createElement('span');
        sepSpan.setAttribute('aria-hidden', 'true');
        sepSpan.textContent = '·';
        const stateSpan = document.createElement('span');
        stateSpan.className = isActive
          ? 'pack-preset-state is-active'
          : isWeatherMatch
            ? 'pack-preset-state is-weather'
            : 'pack-preset-state';
        stateSpan.textContent = isActive ? 'Active' : isWeatherMatch ? 'Live' : 'Swap';
        metaLine.append(countSpan, sepSpan, stateSpan);
      }

      mainBtn.append(topLine, metaLine);
      mainBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isEmpty) {
          openPresetEditModal(idx, true);
        } else {
          applyPresetSlot(idx);
        }
      });

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'pack-preset-edit-btn';
      editBtn.setAttribute('aria-label', `Edit ${preset.name} preset`);
      editBtn.title = `Edit ${preset.name}`;
      editBtn.innerHTML = PRESET_EDIT_PENCIL_SVG;
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openPresetEditModal(idx, isEmpty);
      });

      card.append(mainBtn, editBtn);
      strip.appendChild(card);
    });
  }

  const dogManageModal = document.getElementById('dogManageModal');
  const dogManageWindow = document.getElementById('dogManageWindow');
  const dogManageTitle = document.getElementById('dogManageTitle');
  const dogManageBody = document.getElementById('dogManageBody');
  const btnDogManageBack = document.getElementById('btnDogManageBack') as HTMLButtonElement | null;
  const btnCloseDogManage = document.getElementById('btnCloseDogManage');

  type DogBoxSortMode = 'default' | 'weather' | 'level' | 'breed' | 'tier';
  let dogBoxSortMode: DogBoxSortMode = 'default';
  let dogBoxSortAsc = true;

  const DOG_BOX_TIER_ORDER: Record<BreedTier, number> = {
    small: 0,
    working: 1,
    athletic: 2,
    giant: 3
  };

  function hasActiveWeatherPackAura(breedKey: string, weatherId: WeatherId = getCurrentWeather().id): boolean {
    return Boolean(getMatchingPackWeatherAura(getBreedTrait(breedKey), weatherId));
  }

  function getSortedDogBoxEntries(prioritizeWeatherInDefault = false): RosterEntry[] {
    const activeWeatherId = getCurrentWeather().id;
    const effectiveMode: DogBoxSortMode =
      prioritizeWeatherInDefault && dogBoxSortMode === 'default' ? 'weather' : dogBoxSortMode;
    const effectiveAsc =
      prioritizeWeatherInDefault && dogBoxSortMode === 'default' ? false : dogBoxSortAsc;

    if (effectiveMode === 'default') {
      return deps.getState().dogBox.slice();
    }
    const dir = effectiveAsc ? 1 : -1;
    return deps.getState().dogBox.slice().sort((a, b) => {
      if (effectiveMode === 'weather') {
        const matchA = hasActiveWeatherPackAura(a.breed, activeWeatherId) ? 1 : 0;
        const matchB = hasActiveWeatherPackAura(b.breed, activeWeatherId) ? 1 : 0;
        if (matchA !== matchB) return (matchA - matchB) * dir;
        const specA = BREED_BY_KEY[normalizeBreedKey(a.breed)];
        const specB = BREED_BY_KEY[normalizeBreedKey(b.breed)];
        const tierA = DOG_BOX_TIER_ORDER[specA?.tier || 'small'];
        const tierB = DOG_BOX_TIER_ORDER[specB?.tier || 'small'];
        if (tierA !== tierB) return tierB - tierA;
        const rankA = specA?.rank ?? 0;
        const rankB = specB?.rank ?? 0;
        if (rankA !== rankB) return rankB - rankA;
        if (a.level !== b.level) return b.level - a.level;
        return a.name.localeCompare(b.name);
      }
      if (effectiveMode === 'level') {
        if (a.level !== b.level) return (a.level - b.level) * dir;
        if (a.xp !== b.xp) return (a.xp - b.xp) * dir;
        const breedCmp = (BREED_LABELS[a.breed] || a.breed).localeCompare(BREED_LABELS[b.breed] || b.breed);
        if (breedCmp !== 0) return breedCmp;
        return a.name.localeCompare(b.name);
      }
      if (effectiveMode === 'breed') {
        const labelA = BREED_LABELS[a.breed] || a.breed;
        const labelB = BREED_LABELS[b.breed] || b.breed;
        const breedCmp = labelA.localeCompare(labelB) * dir;
        if (breedCmp !== 0) return breedCmp;
        if (a.level !== b.level) return b.level - a.level;
        return a.name.localeCompare(b.name);
      }
      // 'tier': Companion (small) -> Field (working) -> Noble (athletic) -> Legend (giant)
      const specA = BREED_BY_KEY[normalizeBreedKey(a.breed)];
      const specB = BREED_BY_KEY[normalizeBreedKey(b.breed)];
      const tierA = DOG_BOX_TIER_ORDER[specA?.tier || 'small'];
      const tierB = DOG_BOX_TIER_ORDER[specB?.tier || 'small'];
      if (tierA !== tierB) return (tierA - tierB) * dir;
      const rankA = specA?.rank ?? 0;
      const rankB = specB?.rank ?? 0;
      if (rankA !== rankB) return (rankA - rankB) * dir;
      if (a.level !== b.level) return b.level - a.level;
      return a.name.localeCompare(b.name);
    });
  }

  function updateDogBoxSortButtonsUI(): void {
    const sortButtons = document.querySelectorAll<HTMLButtonElement>('#dogBoxSortBar .dog-box-sort-btn');
    sortButtons.forEach(btn => {
      const mode = (btn.dataset.boxSort || 'default') as DogBoxSortMode;
      const isActive = mode === dogBoxSortMode;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
      const baseLabel =
        mode === 'default'
          ? 'Default'
          : mode === 'weather'
            ? 'Weather'
            : mode === 'level'
              ? 'Level'
              : mode === 'breed'
                ? 'Breed'
                : 'Tier';
      if (isActive && mode !== 'default') {
        btn.textContent = `${baseLabel} ${dogBoxSortAsc ? '↑' : '↓'}`;
      } else {
        btn.textContent = baseLabel;
      }
    });
  }

  document.querySelectorAll<HTMLButtonElement>('#dogBoxSortBar .dog-box-sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const clicked = (btn.dataset.boxSort || 'default') as DogBoxSortMode;
      if (clicked === dogBoxSortMode) {
        if (clicked !== 'default') {
          dogBoxSortAsc = !dogBoxSortAsc;
        }
      } else {
        dogBoxSortMode = clicked;
        // Intuitive defaults: Weather active-first (desc), Level highest-first (desc), Breed A-Z (asc), Tier Companion->Legend (asc)
        dogBoxSortAsc = clicked !== 'level' && clicked !== 'weather';
      }
      updateDogBoxSortButtonsUI();
      renderDogBoxTab();
    });
  });
  updateDogBoxSortButtonsUI();

  type DogManageView = 'menu' | 'stats' | 'swap-to-pack' | 'swap-from-roster';
  interface DogManageState {
    dogId: string;
    view: DogManageView;
    directStats?: boolean;
  }
  let activeDogManageState: DogManageState | null = null;

  function openDogManageModal(dogId: string, view: DogManageView = 'menu', directStats = false): void {
    initAudio();
    const found = findDogAnywhere(dogId);
    if (!found) return;
    activeDogManageState = { dogId, view, directStats };
    renderDogManageModal();
    if (dogManageModal) {
      dogManageModal.style.display = 'flex';
    }
    deps.onOnboardingEvent?.('open_dog_manage');
  }

  function openRosterSwapPicker(rosterDogId: string): void {
    initAudio();
    if (deps.getState().dogBox.length === 0) return;
    const exists = deps.getState().roster.some(d => d.id === rosterDogId);
    if (!exists) return;
    activeDogManageState = { dogId: rosterDogId, view: 'swap-from-roster' };
    renderDogManageModal();
    if (dogManageModal) {
      dogManageModal.style.display = 'flex';
    }
  }

  function closeDogManageModal(): void {
    if (dogManageModal && document.activeElement instanceof HTMLElement && dogManageModal.contains(document.activeElement)) {
      document.activeElement.blur();
      resetPhantomScroll();
      scheduleResize();
    }
    activeDogManageState = null;
    if (dogManageModal) {
      dogManageModal.style.display = 'none';
    }
  }

  if (btnDogManageBack) {
    btnDogManageBack.addEventListener('click', (e) => {
      e.stopPropagation();
      initAudio();
      if (!activeDogManageState) return;
      if ((activeDogManageState.view === 'stats' && !activeDogManageState.directStats) || activeDogManageState.view === 'swap-to-pack') {
        activeDogManageState.view = 'menu';
        renderDogManageModal();
      } else {
        closeDogManageModal();
      }
    });
  }

  if (btnCloseDogManage) {
    btnCloseDogManage.style.touchAction = 'manipulation';
    bindReliableCloseButton(btnCloseDogManage, () => {
      initAudio();
      closeDogManageModal();
    });
  }

  dogManageModal?.addEventListener('click', (e) => {
    if (e.target === dogManageModal) {
      closeDogManageModal();
    }
  });

  function buildDogManageHero(entry: RosterEntry, editableName: boolean): HTMLElement {
    const breedName = BREED_LABELS[entry.breed] || entry.breed;
    const stats = getEffectiveBreedStats(entry);
    const gradeClass = isMaxRollGrade(stats.rollGrade)
      ? 'grade-max'
      : stats.rollGrade === 'Prime'
        ? 'grade-prime'
        : stats.rollGrade === 'Sharp'
          ? 'grade-sharp'
          : 'grade-standard';

    const hero = document.createElement('div');
    hero.className = `dog-manage-hero${entry.isShiny ? ' is-shiny' : ''}`;

    const avatar = document.createElement('div');
    avatar.className = 'dog-manage-avatar';
    const img = document.createElement('img');
    img.src = getDogEntryPortraitUrl(entry);
    img.alt = entry.name;
    avatar.appendChild(img);

    const info = document.createElement('div');
    info.className = 'dog-manage-hero-info';

    if (editableName) {
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'dog-manage-name-input';
      nameInput.value = entry.name;
      nameInput.maxLength = 24;
      nameInput.enterKeyHint = 'done';
      nameInput.autocomplete = 'off';
      nameInput.setAttribute('aria-label', `Name for ${breedName}`);
      const commitName = () => {
        entry.name = sanitizeDisplayName(nameInput.value, breedName, 24);
        nameInput.value = entry.name;
        renderRosterTab();
        renderDogBoxTab();
        requestSave();
      };
      const recoverViewportAfterInput = () => {
        resetPhantomScroll();
        scheduleResize();
        window.setTimeout(() => {
          resetPhantomScroll();
          resize(true);
        }, 80);
        window.setTimeout(() => {
          resetPhantomScroll();
          resize(true);
        }, 260);
        window.setTimeout(() => {
          resetPhantomScroll();
          resize(true);
        }, 480);
      };
      nameInput.addEventListener('change', commitName);
      nameInput.addEventListener('keydown', (ev: KeyboardEvent) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          nameInput.blur();
        }
      });
      nameInput.addEventListener('blur', () => {
        commitName();
        recoverViewportAfterInput();
      });
      info.appendChild(nameInput);
    } else {
      const nameHeading = document.createElement('div');
      nameHeading.style.fontWeight = '800';
      nameHeading.style.fontSize = '0.94rem';
      nameHeading.style.color = '#fff';
      nameHeading.textContent = entry.name;
      info.appendChild(nameHeading);
    }

    const meta = document.createElement('div');
    meta.className = 'dog-manage-meta';
    meta.innerHTML = `
      <span>${breedName}${entry.isShiny ? ` ${uiIconHtml('spark')}` : ''}</span>
      <span>•</span>
      <span>Lv. <strong>${entry.level}</strong>${entry.level >= MAX_DOG_LEVEL ? ' (MAX)' : ''}</span>
      <span>•</span>
      <strong class="${gradeClass}">${formatRollGradeHtml(stats.rollGrade)}</strong>
      ${entry.isFavorite ? `<span>•</span><span style="color: var(--gold);">${uiIconHtml('starFilled')}</span>` : ''}
    `;
    info.appendChild(meta);

    hero.append(avatar, info);
    return hero;
  }

  function renderDogManageModal(): void {
    if (!activeDogManageState || !dogManageBody) return;
    const found = findDogAnywhere(activeDogManageState.dogId);
    if (!found) {
      closeDogManageModal();
      return;
    }

    const { entry, location } = found;
    const view = activeDogManageState.view;
    const breedName = BREED_LABELS[entry.breed] || entry.breed;
    const breedSpec = BREED_BY_KEY[normalizeBreedKey(entry.breed)];
    const stats = getEffectiveBreedStats(entry);
    const hasOpenPackSlot = canRecruitNewDog(deps.getState().parkExpanded, getTotalDogs(), BASE_MAX_DOGS, EXPANDED_MAX_DOGS);

    dogManageWindow?.classList.toggle('is-menu-view', view === 'menu');

    if (btnDogManageBack) {
      const showBack = (view === 'stats' && !activeDogManageState.directStats) || view === 'swap-to-pack';
      btnDogManageBack.style.display = showBack ? 'inline-flex' : 'none';
    }

    dogManageBody.innerHTML = '';

    if (view === 'swap-from-roster') {
      const activeWeather = getCurrentWeather();
      if (dogManageTitle) dogManageTitle.textContent = `Swap ${entry.name}`;
      dogManageBody.appendChild(buildDogManageHero(entry, false));

      const hint = document.createElement('p');
      hint.className = 'dog-swap-hint';
      hint.textContent = `Pick a boxed pup to swap into the park for ${entry.name} (${activeWeather.name} matches glow first):`;
      dogManageBody.appendChild(hint);

      const boxGrid = document.createElement('div');
      boxGrid.className = 'dog-box-grid';
      getSortedDogBoxEntries(true).forEach(boxDog => {
        const isWeatherMatch = hasActiveWeatherPackAura(boxDog.breed, activeWeather.id);
        const slot = document.createElement('button');
        slot.type = 'button';
        slot.className = `dog-box-slot is-occupied${boxDog.isShiny ? ' is-shiny' : ''}${boxDog.isFavorite ? ' is-favorite' : ''}${isWeatherMatch ? ` is-weather-match weather-${activeWeather.id}` : ''}`;
        slot.setAttribute('aria-label', `Swap ${entry.name} with ${boxDog.name}${isWeatherMatch ? `, Active ${activeWeather.name} Pack Aura` : ''}`);
        slot.title = `Swap with ${boxDog.name} (${BREED_LABELS[boxDog.breed] || boxDog.breed}, Lv. ${boxDog.level}${isWeatherMatch ? ` • Active ${activeWeather.name} Pack Aura` : ''})`;

        if (boxDog.isFavorite) {
          const favBadge = document.createElement('span');
          favBadge.className = 'dog-box-slot-fav';
          favBadge.innerHTML = uiIconHtml('starFilled');
          slot.appendChild(favBadge);
        }
        if (boxDog.isShiny) {
          const shinyBadge = document.createElement('span');
          shinyBadge.className = 'dog-box-slot-shiny';
          shinyBadge.innerHTML = uiIconHtml('spark');
          slot.appendChild(shinyBadge);
        }

        const img = document.createElement('img');
        img.className = 'dog-box-portrait';
        img.src = getDogEntryPortraitUrl(boxDog);
        img.alt = boxDog.name;
        slot.appendChild(img);

        const lvlBadge = document.createElement('span');
        lvlBadge.className = 'dog-box-slot-lvl';
        lvlBadge.textContent = `Lv.${boxDog.level}`;
        slot.appendChild(lvlBadge);

        const nameEl = document.createElement('span');
        nameEl.className = 'dog-box-slot-name';
        nameEl.textContent = boxDog.name;
        slot.appendChild(nameEl);

        slot.addEventListener('click', (e) => {
          e.stopPropagation();
          swapPackAndBoxDogs(entry.id, boxDog.id);
        });
        boxGrid.appendChild(slot);
      });
      dogManageBody.appendChild(boxGrid);
      return;
    }

    if (view === 'swap-to-pack') {
      const activeWeather = getCurrentWeather();
      if (dogManageTitle) dogManageTitle.textContent = `Swap Into Pack`;
      dogManageBody.appendChild(buildDogManageHero(entry, false));

      const hint = document.createElement('p');
      hint.className = 'dog-swap-hint';
      hint.textContent = `Pack full (${deps.getState().roster.length}/${getMaxDogs()}). Choose an active pup to swap with ${entry.name}:`;
      dogManageBody.appendChild(hint);

      const list = document.createElement('div');
      list.className = 'dog-swap-list';
      deps.getState().roster.forEach(packDog => {
        const packBreedName = BREED_LABELS[packDog.breed] || packDog.breed;
        const packStats = getEffectiveBreedStats(packDog);
        const packWeatherMatch = hasActiveWeatherPackAura(packDog.breed, activeWeather.id);
        const option = document.createElement('button');
        option.type = 'button';
        option.className = `dog-swap-option${packWeatherMatch ? ` is-weather-match weather-${activeWeather.id}` : ''}`;
        option.setAttribute('aria-label', `Swap ${entry.name} with ${packDog.name}${packWeatherMatch ? `, Active ${activeWeather.name} Pack Aura` : ''}`);

        const avatar = document.createElement('div');
        avatar.className = `dog-swap-option-avatar${packDog.isShiny ? ' is-shiny' : ''}`;
        const img = document.createElement('img');
        img.src = getDogEntryPortraitUrl(packDog);
        img.alt = packDog.name;
        avatar.appendChild(img);

        const optInfo = document.createElement('div');
        optInfo.className = 'dog-swap-option-info';
        const optName = document.createElement('div');
        optName.className = 'dog-swap-option-name';
        const optNameText = document.createElement('span');
        optNameText.textContent = packDog.name;
        optName.appendChild(optNameText);
        if (packDog.isShiny) {
          optName.insertAdjacentHTML('beforeend', uiIconHtml('spark'));
        }
        if (packDog.isFavorite) {
          const favSpan = document.createElement('span');
          favSpan.style.color = 'var(--gold)';
          favSpan.innerHTML = uiIconHtml('starFilled');
          optName.appendChild(favSpan);
        }
        if (packWeatherMatch) {
          const weatherBadge = document.createElement('span');
          weatherBadge.className = `roster-weather-badge weather-${activeWeather.id}`;
          weatherBadge.insertAdjacentHTML('beforeend', uiIconHtml(activeWeather.icon));
          const wLabel = document.createElement('span');
          wLabel.textContent = activeWeather.name;
          weatherBadge.append(document.createTextNode(' '), wLabel);
          optName.appendChild(weatherBadge);
        }
        const optSub = document.createElement('div');
        optSub.className = 'dog-swap-option-sub';
        optSub.textContent = `${packBreedName} • Lv. ${packDog.level} • ${packStats.boneYield.toFixed(2)}x Yield`;
        optInfo.append(optName, optSub);

        const tag = document.createElement('span');
        tag.className = 'dog-swap-option-tag';
        tag.textContent = 'Swap';

        option.append(avatar, optInfo, tag);
        option.addEventListener('click', (e) => {
          e.stopPropagation();
          swapPackAndBoxDogs(packDog.id, entry.id);
        });
        list.appendChild(option);
      });
      dogManageBody.appendChild(list);
      return;
    }

    if (view === 'stats') {
      if (dogManageTitle) dogManageTitle.textContent = `${entry.name} — Stats`;
      dogManageBody.appendChild(buildDogManageHero(entry, true));

      const xpNeeded = getXpNeededForLevel(entry.level);
      const isMaxLevel = entry.level >= MAX_DOG_LEVEL;
      const pct = isMaxLevel ? 100 : Math.min(100, Math.max(0, (entry.xp / xpNeeded) * 100));
      const levelBonusPct = Math.round((getDogLevelBonusMult(entry) - 1) * 100);

      const xpWrap = document.createElement('div');
      xpWrap.style.display = 'flex';
      xpWrap.style.flexDirection = 'column';
      xpWrap.style.gap = '3px';
      const xpLabel = document.createElement('div');
      xpLabel.className = 'dog-stat-label';
      xpLabel.style.display = 'flex';
      xpLabel.style.justifyContent = 'space-between';
      xpLabel.innerHTML = `<span>Level ${entry.level}${isMaxLevel ? ' (MAX)' : ''}</span><span>${isMaxLevel ? 'Max Level' : `${Math.floor(entry.xp).toLocaleString()} / ${xpNeeded.toLocaleString()} XP`}</span>`;
      const xpTrack = document.createElement('div');
      xpTrack.className = 'roster-xp-track';
      const xpFill = document.createElement('div');
      xpFill.className = 'roster-xp-fill';
      xpFill.style.width = `${pct}%`;
      xpTrack.appendChild(xpFill);
      xpWrap.append(xpLabel, xpTrack);
      dogManageBody.appendChild(xpWrap);

      const statsGrid = document.createElement('div');
      statsGrid.className = 'dog-stats-grid';
      const rawTreasureMult = (stats.treasureChance || BASE_TREASURE_CHANCE) / BASE_TREASURE_CHANCE;
      const treasureMultStr = `${Number(rawTreasureMult.toFixed(2))}x`;
      const statCells: Array<{ label: string; html: string }> = [
        { label: 'Bone Yield', html: `${stats.boneYield.toFixed(2)}x <em>(+${stats.bonusPayout.toFixed(2)}, +${levelBonusPct}% Lv.)</em>` },
        { label: 'Pack Growth', html: `${stats.packGrowth.toFixed(2)}x <em>(+${stats.bonusScaling.toFixed(2)})</em>` },
        { label: 'XP Rate', html: `${stats.quickLearner.toFixed(2)}x <em>(+${stats.bonusXp.toFixed(2)})</em>` },
        { label: 'Walk & Dig', html: `${stats.walkMult.toFixed(2)}x • ${stats.digSec.toFixed(2)}s` },
        { label: 'Magic / Treasure', html: `+${((stats.magicBonus || 0) * 100).toFixed(1)}% • ${treasureMultStr}` },
        { label: 'Digs / Bones', html: `${Math.floor(entry.digsCompleted || 0).toLocaleString()} • ${boneInlineHtml(Math.floor(entry.bonesEarned || 0).toLocaleString())}` },
        { label: 'Coat', html: entry.isShiny ? `${uiIconHtml('spark')} Shiny (+${SHINY_MAGIC_BONE_BONUS} ${uiIconHtml('magicBone')})` : 'Standard Coat' },
        {
          label: 'Tier & Role',
          html: `${({ small: 'Companion', working: 'Field', athletic: 'Noble', giant: 'Legend' } as Record<BreedTier, string>)[breedSpec?.tier || 'small']}${breedSpec?.roleTag ? ` • ${breedSpec.roleTag}` : ''}`
        }
      ];
      statCells.forEach(cell => {
        const el = document.createElement('div');
        el.className = 'dog-stat-cell';
        const l = document.createElement('span');
        l.className = 'dog-stat-label';
        l.textContent = cell.label;
        const v = document.createElement('span');
        v.className = 'dog-stat-val';
        v.innerHTML = cell.html;
        el.append(l, v);
        statsGrid.appendChild(el);
      });
      dogManageBody.appendChild(statsGrid);

      const traitWrap = document.createElement('div');
      traitWrap.innerHTML = formatBreedTraitHtml(entry.breed, true);
      if (traitWrap.firstElementChild) {
        dogManageBody.appendChild(traitWrap.firstElementChild);
      }
      return;
    }

    // Default view: 'menu' (compact, zero-scroll, no top title bar)
    if (dogManageTitle) dogManageTitle.textContent = '';
    dogManageBody.appendChild(buildDogManageHero(entry, true));

    const traitWrap = document.createElement('div');
    traitWrap.innerHTML = formatBreedTraitHtml(entry.breed, true);
    if (traitWrap.firstElementChild) {
      dogManageBody.appendChild(traitWrap.firstElementChild);
    }

    const actions = document.createElement('div');
    actions.className = 'dog-manage-actions';

    if (location === 'box') {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'dog-manage-btn is-primary';
      if (hasOpenPackSlot) {
        addBtn.innerHTML = `<span>Add to Pack</span><span class="dog-manage-btn-sub">Open slot (${deps.getState().roster.length}/${getMaxDogs()})</span>`;
        addBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          addBoxDogToPack(entry.id);
        });
      } else {
        addBtn.innerHTML = `<span>Swap Into Pack</span><span class="dog-manage-btn-sub">Pack full (${deps.getState().roster.length}/${getMaxDogs()}) — pick pup</span>`;
        addBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (activeDogManageState) {
            activeDogManageState.view = 'swap-to-pack';
            renderDogManageModal();
          }
        });
      }
      actions.appendChild(addBtn);
    }

    const isFav = Boolean(entry.isFavorite);
    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = `dog-manage-btn${isFav ? ' is-fav-active' : ''}`;
    favBtn.setAttribute('aria-pressed', String(isFav));
    favBtn.innerHTML = `<span>${uiIconHtml(isFav ? 'starFilled' : 'starOutline')} ${isFav ? 'Favorited' : 'Favorite'}</span><span class="dog-manage-btn-sub">${isFav ? 'Retire locked' : 'Lock retire'}</span>`;
    favBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavoriteDog(entry.id);
    });
    actions.appendChild(favBtn);

    const statsBtn = document.createElement('button');
    statsBtn.type = 'button';
    statsBtn.className = 'dog-manage-btn is-stats';
    statsBtn.innerHTML = `<span>Stats Page</span><span class="dog-manage-btn-sub">Stats &amp; Reroll</span>`;
    statsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (activeDogManageState) {
        activeDogManageState.view = 'stats';
        renderDogManageModal();
      }
    });
    actions.appendChild(statsBtn);

    const refundPreview = getDogRetirementRefund(entry).refund;
    const retireBtn = document.createElement('button');
    retireBtn.type = 'button';
    retireBtn.className = 'dog-manage-btn is-retire';
    const retireBlockedByLastDog = location === 'roster' && deps.getState().roster.length <= 1;
    retireBtn.disabled = isFav || retireBlockedByLastDog;
    if (isFav) {
      retireBtn.setAttribute('aria-disabled', 'true');
      retireBtn.title = 'Unfavorite pup before retiring';
      retireBtn.innerHTML = `<span>Retire (Locked)</span><span class="dog-manage-btn-sub">Unfavorite to retire</span>`;
    } else if (retireBlockedByLastDog) {
      retireBtn.setAttribute('aria-disabled', 'true');
      retireBtn.innerHTML = `<span>Retire</span><span class="dog-manage-btn-sub">Last active pup</span>`;
    } else {
      retireBtn.innerHTML = `<span>Retire Pup</span><span class="dog-manage-btn-sub">Refund ${boneInlineHtml(`+${refundPreview.toLocaleString()}`)}</span>`;
    }
    retireBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!retireBtn.disabled) {
        openRetireConfirm(entry.id);
      }
    });
    actions.appendChild(retireBtn);

    dogManageBody.appendChild(actions);
  }

  function renderDogBoxTab(): void {
    syncRosterSubtabCounts();
    const grid = document.getElementById('dogBoxGrid');
    if (!grid) return;

    grid.innerHTML = '';
    const activeWeather = getCurrentWeather();
    const sortedBoxDogs = getSortedDogBoxEntries();

    for (let i = 0; i < DOG_BOX_MAX; i++) {
      const entry = sortedBoxDogs[i];
      if (!entry) {
        const emptySlot = document.createElement('div');
        emptySlot.className = 'dog-box-slot is-empty';
        emptySlot.setAttribute('role', 'gridcell');
        emptySlot.setAttribute('aria-label', `Empty box slot ${i + 1}`);
        grid.appendChild(emptySlot);
        continue;
      }

      const breedName = BREED_LABELS[entry.breed] || entry.breed;
      const isWeatherMatch = hasActiveWeatherPackAura(entry.breed, activeWeather.id);
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = `dog-box-slot is-occupied${entry.isShiny ? ' is-shiny' : ''}${entry.isFavorite ? ' is-favorite' : ''}${isWeatherMatch ? ` is-weather-match weather-${activeWeather.id}` : ''}`;
      slot.setAttribute('role', 'gridcell');
      slot.setAttribute(
        'aria-label',
        `${entry.name}, ${entry.isShiny ? 'Shiny ' : ''}${breedName}, Level ${entry.level}${entry.isFavorite ? ', Favorited' : ''}${isWeatherMatch ? `, Active ${activeWeather.name} Pack Aura` : ''}. Tap to view options.`
      );
      slot.title = `${entry.name} (${breedName}, Lv. ${entry.level}${isWeatherMatch ? ` • Active ${activeWeather.name} Pack Aura` : ''})`;

      if (entry.isFavorite) {
        const favBadge = document.createElement('span');
        favBadge.className = 'dog-box-slot-fav';
        favBadge.setAttribute('aria-hidden', 'true');
        favBadge.innerHTML = uiIconHtml('starFilled');
        slot.appendChild(favBadge);
      }

      if (entry.isShiny) {
        const shinyBadge = document.createElement('span');
        shinyBadge.className = 'dog-box-slot-shiny';
        shinyBadge.setAttribute('aria-hidden', 'true');
        shinyBadge.innerHTML = uiIconHtml('spark');
        slot.appendChild(shinyBadge);
      }

      const img = document.createElement('img');
      img.className = 'dog-box-portrait';
      img.src = getDogEntryPortraitUrl(entry);
      img.alt = entry.name;
      slot.appendChild(img);

      const lvlBadge = document.createElement('span');
      lvlBadge.className = 'dog-box-slot-lvl';
      lvlBadge.textContent = `Lv.${entry.level}`;
      slot.appendChild(lvlBadge);

      const nameEl = document.createElement('span');
      nameEl.className = 'dog-box-slot-name';
      nameEl.textContent = entry.name;
      slot.appendChild(nameEl);

      slot.addEventListener('click', (e) => {
        e.stopPropagation();
        openDogManageModal(entry.id, 'menu');
      });

      grid.appendChild(slot);
    }
  }

  function retireDog(dogId: string): void {
    initAudio();
    const found = findDogAnywhere(dogId);
    if (!found) return;
    if (found.location === 'roster' && deps.getState().roster.length <= 1) return;
    if (found.entry.isFavorite) return;

    const retiredDog = found.location === 'roster'
      ? deps.getState().roster.splice(found.index, 1)[0]
      : deps.getState().dogBox.splice(found.index, 1)[0];

    const refundPct = Math.round(RETIRE_REFUND_RATE * 100);
    const info = getDogRetirementRefund(retiredDog);

    const actualRefund = info.refund > 0 ? awardRetirementBones(info.refund) : 0;

    if (found.location === 'roster') {
      syncBreedCountsFromRoster();
      rebuildCanvasDogsFromRoster();
    }
    if (activeDogManageState && activeDogManageState.dogId === retiredDog.id) {
      closeDogManageModal();
    }
    deps.getState().packPresets = pruneDogIdFromPresets(ensurePackPresets(), retiredDog.id);
    if (activePresetDraft) {
      activePresetDraft.slotDogIds = activePresetDraft.slotDogIds.map(id => (id === retiredDog.id ? null : id));
      renderPresetEditorContent();
    }
    sfx.thud();

    const reason = info.basis === 'cost'
      ? `${refundPct}% of their ${info.baseCost.toLocaleString()} base breed cost`
      : info.basis === 'cap'
        ? `capped at 2× their ${info.baseCost.toLocaleString()} base breed cost`
        : `${refundPct}% of their ${info.bonesEarned.toLocaleString()} lifetime bones dug`;
    const msg = `${retiredDog.name} retired! You received ${actualRefund.toLocaleString()} Bones (${reason}).`;
    if (found.location === 'box') {
      showDogBoxNotice(msg);
    } else {
      showRetireNotice(msg);
    }

    updateUI();
    renderRosterTab();
    renderDogBoxTab();
    saveGame();
  }

  let lastRosterStructuralSig = '';

  function buildRosterStructuralSig(): string {
    const st = deps.getState();
    const activeWeatherId = getCurrentWeather().id;
    const canRetire = st.roster.length > 1 ? 1 : 0;
    const canSendToBox = st.roster.length > 1 && st.dogBox.length < DOG_BOX_MAX ? 1 : 0;
    const canSwapWithBox = st.dogBox.length > 0 ? 1 : 0;
    const entriesKey = st.roster
      .map(
        e =>
          `${e.id}:${e.breed}:${e.isFavorite ? 1 : 0}:${e.isShiny ? 1 : 0}:${e.rollGrade || ''}:${e.rerollCount || 0}:${hasActiveWeatherPackAura(e.breed, activeWeatherId) ? 1 : 0}`
      )
      .join('|');
    const presetsKey = ensurePackPresets()
      .map(p => `${p.name}:${p.theme}:${p.dogIds.join(',')}`)
      .join(';');
    return `${activeWeatherId}|${getMaxDogs()}|${canRetire}${canSendToBox}${canSwapWithBox}|${entriesKey}|${presetsKey}`;
  }

  function renderRosterTab(): void {
    syncRosterSubtabCounts();
    renderPackPresetsStrip();
    const container = document.getElementById('rosterListContainer');
    if (!container) return;

    if (container.querySelector('button:active')) {
      return;
    }

    const canRetire = deps.getState().roster.length > 1;
    const canSendToBox = deps.getState().roster.length > 1 && deps.getState().dogBox.length < DOG_BOX_MAX;
    const canSwapWithBox = deps.getState().dogBox.length > 0;
    container.innerHTML = '';

    deps.getState().roster.forEach(entry => {
      if (
        typeof entry.bonusPayout !== 'number' ||
        typeof entry.bonusScaling !== 'number' ||
        typeof entry.bonusXp !== 'number' ||
        !entry.rollGrade
      ) {
        const rolled = rollDogBonusStats();
        entry.bonusPayout = rolled.bonusPayout;
        entry.bonusScaling = rolled.bonusScaling;
        entry.bonusXp = rolled.bonusXp;
        entry.rollGrade = rolled.rollGrade;
      }

      const stats = getEffectiveBreedStats(entry);
      const xpNeeded = getXpNeededForLevel(entry.level);
      const isMaxLevel = entry.level >= MAX_DOG_LEVEL;
      const pct = isMaxLevel ? 100 : Math.min(100, Math.max(0, (entry.xp / xpNeeded) * 100));
      const levelBonusPct = Math.round((getDogLevelBonusMult(entry) - 1) * 100);
      const refundPreview = getDogRetirementRefund(entry).refund;
      const breedName = BREED_LABELS[entry.breed] || entry.breed;
      const isFav = Boolean(entry.isFavorite);

      const gradeClass = isMaxRollGrade(stats.rollGrade)
        ? 'grade-max'
        : stats.rollGrade === 'Prime'
          ? 'grade-prime'
          : stats.rollGrade === 'Sharp'
            ? 'grade-sharp'
            : 'grade-standard';

      const activeWeather = getCurrentWeather();
      const isWeatherMatch = hasActiveWeatherPackAura(entry.breed, activeWeather.id);

      const card = document.createElement('div');
      card.className = `roster-card${isFav ? ' is-favorite' : ''}${isWeatherMatch ? ` is-weather-match weather-${activeWeather.id}` : ''}`;
      card.dataset.dogId = entry.id;

      const mainCol = document.createElement('div');
      mainCol.className = 'roster-main';

      const topRow = document.createElement('div');
      topRow.className = 'roster-top';

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'roster-name-input';
      nameInput.value = entry.name;
      nameInput.maxLength = 24;
      nameInput.enterKeyHint = 'done';
      nameInput.autocomplete = 'off';
      nameInput.setAttribute('aria-label', `Name for ${breedName}`);

      const commitName = () => {
        entry.name = sanitizeDisplayName(nameInput.value, breedName, 24);
        nameInput.value = entry.name;
        requestSave();
      };
      const recoverViewportAfterInput = () => {
        resetPhantomScroll();
        scheduleResize();
        window.setTimeout(() => {
          resetPhantomScroll();
          resize(true);
        }, 80);
        window.setTimeout(() => {
          resetPhantomScroll();
          resize(true);
        }, 260);
      };
      nameInput.addEventListener('change', commitName);
      nameInput.addEventListener('keydown', (ev: KeyboardEvent) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          nameInput.blur();
        }
      });
      nameInput.addEventListener('blur', () => {
        commitName();
        recoverViewportAfterInput();
      });

      topRow.appendChild(nameInput);

      if (isWeatherMatch) {
        const wBadge = document.createElement('span');
        wBadge.className = `roster-weather-badge weather-${activeWeather.id}`;
        wBadge.title = `Active ${activeWeather.name} Pack Aura`;
        wBadge.innerHTML = `${uiIconHtml(activeWeather.icon)} <span>${activeWeather.name}</span>`;
        topRow.appendChild(wBadge);
      }

      const xpBarOuter = document.createElement('div');
      xpBarOuter.className = 'roster-xp-track';

      const xpBarInner = document.createElement('div');
      xpBarInner.className = 'roster-xp-fill';
      xpBarInner.dataset.liveXpBar = '1';
      xpBarInner.style.width = `${pct}%`;
      xpBarOuter.appendChild(xpBarInner);

      const metaRow = document.createElement('div');
      metaRow.className = 'roster-meta-row';
      metaRow.innerHTML = `
        <span>${breedName}${entry.isShiny ? ` ${uiIconHtml('spark')}` : ''}</span>
        <span class="roster-meta-sep" aria-hidden="true">|</span>
        <span data-live-level="1">Lv. <strong>${entry.level}</strong>${entry.level >= MAX_DOG_LEVEL ? ' (MAX)' : ''}</span>
        <span class="roster-meta-sep" aria-hidden="true">|</span>
        <strong class="${gradeClass}">${formatRollGradeHtml(stats.rollGrade)}</strong>
        <span class="roster-meta-sep" aria-hidden="true">|</span>
        <span data-live-digs="1"><strong>${Math.floor(entry.digsCompleted || 0).toLocaleString()}</strong> Digs</span>
        <span class="roster-meta-sep" aria-hidden="true">|</span>
        <span data-live-bones="1">${boneInlineHtml(`<strong>${Math.floor(entry.bonesEarned).toLocaleString()}</strong>`)}</span>
      `;

      const bonusRow = document.createElement('div');
      bonusRow.className = 'roster-bonus-row';
      bonusRow.innerHTML = `
        <span class="lvl-bonus" data-live-lvl-bonus="1">+${levelBonusPct}% Lv. Bonus</span>
        ${entry.isShiny ? `<span class="lvl-bonus">Shiny ${magicInlineHtml(`<strong>+${SHINY_MAGIC_BONE_BONUS}</strong>`)}</span>` : ''}
        <span data-live-next-xp="1">${isMaxLevel ? `<strong>Max Lv.</strong>` : `Next Lv. <strong>${Math.floor(entry.xp).toLocaleString()}/${xpNeeded.toLocaleString()}</strong>`}</span>
      `;

      const ratesStrip = document.createElement('div');
      ratesStrip.className = 'breed-output-strip roster-output-strip';
      ratesStrip.dataset.liveRates = '1';
      ratesStrip.setAttribute('aria-label', 'Estimated live output');
      ratesStrip.innerHTML = formatOwnedPupOutputHtml(entry);

      const traitBlock = document.createElement('div');
      traitBlock.innerHTML = formatBreedTraitHtml(entry.breed, true);

      mainCol.appendChild(topRow);
      mainCol.appendChild(xpBarOuter);
      mainCol.appendChild(metaRow);
      mainCol.appendChild(bonusRow);
      mainCol.appendChild(ratesStrip);
      if (traitBlock.firstElementChild) {
        mainCol.appendChild(traitBlock.firstElementChild);
      }
      card.classList.add('is-clickable');
      card.addEventListener('click', (e) => {
        const target = e.target as HTMLElement | null;
        if (target && target.closest('input, button, a, label')) return;
        openDogManageModal(entry.id, 'stats', true);
      });
      card.appendChild(mainCol);

      const rightAction = document.createElement('div');
      rightAction.className = 'roster-right-action';

      const iconRow = document.createElement('div');
      iconRow.className = 'roster-icon-row';

      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = `fav-star-btn${isFav ? ' active' : ''}`;
      favBtn.setAttribute('aria-pressed', String(isFav));
      favBtn.setAttribute('aria-label', isFav ? `Unfavorite ${entry.name}` : `Favorite ${entry.name}`);
      favBtn.innerHTML = uiIconHtml(isFav ? 'starFilled' : 'starOutline');
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavoriteDog(entry.id);
      });
      iconRow.appendChild(favBtn);

      const rerollBtn = document.createElement('button');
      rerollBtn.type = 'button';
      rerollBtn.className = 'reroll-dice-btn';
      rerollBtn.setAttribute('aria-label', `Reroll stats for ${entry.name}`);
      rerollBtn.title = `Reroll Stats & Shiny Chance (${getRerollCost(entry)} Magic Bones)`;
      rerollBtn.innerHTML = `<img class="reroll-dice-img" src="${getGoalIconDataUrl('dice')}" alt="" aria-hidden="true" />`;
      rerollBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openRerollModal(entry.id);
      });
      iconRow.appendChild(rerollBtn);

      rightAction.appendChild(iconRow);

      const boxActions = document.createElement('div');
      boxActions.className = 'roster-box-actions';

      const toBoxBtn = document.createElement('button');
      toBoxBtn.type = 'button';
      toBoxBtn.className = 'roster-box-btn';
      toBoxBtn.textContent = 'To Box';
      toBoxBtn.disabled = !canSendToBox;
      toBoxBtn.setAttribute('aria-label', `Store ${entry.name} in Dog Box`);
      toBoxBtn.title = deps.getState().roster.length <= 1
        ? 'Keep at least 1 pup active in the park'
        : deps.getState().dogBox.length >= DOG_BOX_MAX
          ? `Dog Box is full (${DOG_BOX_MAX}/${DOG_BOX_MAX})`
          : `Move ${entry.name} to Dog Box`;
      toBoxBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (canSendToBox) {
          openToBoxConfirm(entry.id);
        }
      });
      boxActions.appendChild(toBoxBtn);

      const swapBtn = document.createElement('button');
      swapBtn.type = 'button';
      swapBtn.className = 'roster-box-btn is-swap';
      swapBtn.textContent = 'Swap';
      swapBtn.disabled = !canSwapWithBox;
      swapBtn.setAttribute('aria-label', `Swap ${entry.name} with a boxed pup`);
      swapBtn.title = canSwapWithBox
        ? `Swap ${entry.name} with a pup in your Dog Box`
        : 'Store a pup in the Dog Box first to swap';
      swapBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (canSwapWithBox) {
          openRosterSwapPicker(entry.id);
        }
      });
      boxActions.appendChild(swapBtn);

      rightAction.appendChild(boxActions);

      const bottomActions = document.createElement('div');
      bottomActions.className = 'roster-bottom-actions';

      const statsBtn = document.createElement('button');
      statsBtn.type = 'button';
      statsBtn.className = 'roster-box-btn is-stats';
      statsBtn.textContent = 'Stats';
      statsBtn.setAttribute('aria-label', `View stats for ${entry.name}`);
      statsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openDogManageModal(entry.id, 'stats', true);
      });
      bottomActions.appendChild(statsBtn);

      if (canRetire) {
        const retireBtn = document.createElement('button');
        retireBtn.type = 'button';
        retireBtn.className = 'retire-pill-btn retire-pill-two-line';
        retireBtn.disabled = isFav;
        if (isFav) {
          retireBtn.setAttribute('aria-disabled', 'true');
          retireBtn.setAttribute('aria-label', `Cannot retire ${entry.name} while favorited`);
          retireBtn.title = 'Unfavorite pup before retiring';
        } else {
          retireBtn.setAttribute('aria-label', `Retire ${entry.name}`);
          retireBtn.title = '';
        }
        retireBtn.innerHTML = `
          <span class="retire-line-top">Retire</span>
          <span class="retire-line-sub">${boneInlineHtml(`+${refundPreview.toLocaleString()}`)}</span>
        `;
        retireBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!isFav) {
            openRetireConfirm(entry.id);
          }
        });
        bottomActions.appendChild(retireBtn);
      }

      rightAction.appendChild(bottomActions);

      card.appendChild(rightAction);
      container.appendChild(card);
    });
    lastRosterStructuralSig = buildRosterStructuralSig();
  }

  /**
   * Smoothly updates live XP bars, levels, digs, and dug totals in place while the Pack tab
   * is open, avoiding DOM destruction / scroll jitter unless roster structure actually changed.
   */
  function refreshRosterTabLiveStats(): void {
    const container = document.getElementById('rosterListContainer');
    if (!container) return;
    const nextSig = buildRosterStructuralSig();
    if (nextSig !== lastRosterStructuralSig || container.childElementCount !== deps.getState().roster.length) {
      renderRosterTab();
      return;
    }

    syncRosterSubtabCounts();
    deps.getState().roster.forEach((entry, idx) => {
      const card = container.children[idx] as HTMLElement | undefined;
      if (!card || card.dataset.dogId !== entry.id) return;
      const xpNeeded = getXpNeededForLevel(entry.level);
      const isMaxLevel = entry.level >= MAX_DOG_LEVEL;
      const pct = isMaxLevel ? 100 : Math.min(100, Math.max(0, (entry.xp / xpNeeded) * 100));
      const levelBonusPct = Math.round((getDogLevelBonusMult(entry) - 1) * 100);

      const xpBar = card.querySelector<HTMLElement>('[data-live-xp-bar]');
      if (xpBar) {
        const w = `${pct.toFixed(2)}%`;
        if (xpBar.style.width !== w) xpBar.style.width = w;
      }
      const lvlEl = card.querySelector<HTMLElement>('[data-live-level]');
      if (lvlEl) {
        setHtmlIfChanged(lvlEl, `Lv. <strong>${entry.level}</strong>${isMaxLevel ? ' (MAX)' : ''}`);
      }
      const digsEl = card.querySelector<HTMLElement>('[data-live-digs]');
      if (digsEl) {
        setHtmlIfChanged(digsEl, `<strong>${Math.floor(entry.digsCompleted || 0).toLocaleString()}</strong> Digs`);
      }
      const bonesEl = card.querySelector<HTMLElement>('[data-live-bones]');
      if (bonesEl) {
        setHtmlIfChanged(bonesEl, boneInlineHtml(`<strong>${Math.floor(entry.bonesEarned).toLocaleString()}</strong>`));
      }
      const lvlBonusEl = card.querySelector<HTMLElement>('[data-live-lvl-bonus]');
      if (lvlBonusEl) {
        const txt = `+${levelBonusPct}% Lv. Bonus`;
        if (lvlBonusEl.textContent !== txt) lvlBonusEl.textContent = txt;
      }
      const nextXpEl = card.querySelector<HTMLElement>('[data-live-next-xp]');
      if (nextXpEl) {
        setHtmlIfChanged(
          nextXpEl,
          isMaxLevel ? '<strong>Max Lv.</strong>' : `Next Lv. <strong>${Math.floor(entry.xp).toLocaleString()}/${xpNeeded.toLocaleString()}</strong>`
        );
      }
      const ratesEl = card.querySelector<HTMLElement>('[data-live-rates]');
      if (ratesEl) {
        setHtmlIfChanged(ratesEl, formatOwnedPupOutputHtml(entry));
      }
    });
  }


  function closeRetireConfirmModal(): void {
    pendingRetireDogId = null;
    if (retireConfirmModal) retireConfirmModal.style.display = "none";
  }

  function closeToBoxConfirmModal(): void {
    pendingToBoxDogId = null;
    if (toBoxConfirmModal) toBoxConfirmModal.style.display = "none";
  }

  function clearPendingDialogs(): void {
    pendingRetireDogId = null;
    pendingToBoxDogId = null;
    pendingRerollDogId = null;
    hidePresetNotice();
    closePresetEditModal();
    if (retireConfirmModal) retireConfirmModal.style.display = "none";
    if (toBoxConfirmModal) toBoxConfirmModal.style.display = "none";
    if (rerollModal) rerollModal.style.display = "none";
  }

  function refreshOpenRerollModal(): void {
    if (pendingRerollDogId && rerollModal && rerollModal.style.display === "flex") {
      const found = findDogAnywhere(pendingRerollDogId);
      const activeRerollDog = found?.entry;
      const nextCost = getRerollCost(activeRerollDog);
      if (activeRerollDog && rerollRulesText) {
        rerollRulesText.textContent = formatRerollRulesText(activeRerollDog);
      }
      if (rerollCostLabel) {
        setHtmlIfChanged(rerollCostLabel, magicInlineHtml(nextCost.toLocaleString()));
      }
      if (btnConfirmReroll) {
        btnConfirmReroll.disabled = (deps.getState().magicBones || 0) < nextCost;
      }
      if (activeRerollDog && btnShinyGroom && shinyGroomSection) {
        if (activeRerollDog.isShiny) {
          shinyGroomSection.style.display = 'none';
        } else {
          const breedDef = BREED_BY_KEY[normalizeBreedKey(activeRerollDog.breed)];
          const groomCost = getShinyGroomingCost(breedDef?.tier || 'small');
          btnShinyGroom.disabled = (deps.getState().magicBones || 0) < groomCost;
        }
      }
    }
  }

  function hasActiveDogManageModal(): boolean {
    return Boolean(activeDogManageState);
  }

  return {
    syncRosterSubtabCounts,
    closeRerollModal,
    closeRetireConfirmModal,
    closeToBoxConfirmModal,
    clearPendingDialogs,
    refreshOpenRerollModal,
    hideRetireNotice,
    hideDogBoxNotice,
    showDogBoxNotice,
    spawnEntryOnCanvas,
    closeDogManageModal,
    closePresetEditModal,
    renderDogManageModal,
    hasActiveDogManageModal,
    renderDogBoxTab,
    renderRosterTab,
    refreshRosterTabLiveStats
  };
}
