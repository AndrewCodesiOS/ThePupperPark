import { PupperParkSfx } from "../audioEngine";
import { BREED_BY_KEY } from "../breeds";
import { PRESTIGE_SHINY_BOOST_CAP, getPrestigeBoneMult, scaleMagicReward } from "../economy";
import { type DecorReport } from "../decorReport";
import { getLocalDateKey } from "../goals";
import { PackAuraContext, buildPackSynergyReport, formatWeatherLabel } from "../packAuras";
import {
  PrestigeLegacyMilestone,
  buildPrestigedState,
  canPrestigePark,
  getPrestigePreview
} from "../prestige";
import { FloatingTextIcon, ParticleItem } from "../sim/simTypes";
import {
  BASE_MAX_DOGS,
  EXPANDED_MAX_DOGS,
  GameState,
  HAPPINESS_BASE_FLOOR,
  HappinessInfo,
  RosterEntry,
  WeatherConfig,
  createRandomStarterPlacedDecorations,
  createStarterDecorInventory
} from "../state/gameState";
import { renderTreasureCanvasFrame, startAnimatedTreasureCanvas } from "../treasureArt";
import {
  MAXED_TREASURE_JACKPOT_MAGIC,
  MAX_RELIC_RANK,
  RARITY_META,
  TREASURE_SETS,
  TreasureBonuses,
  TreasureSetId,
  createSavedPerkRecord,
  formatActiveTreasureSummary,
  formatRelicStatsAtRank,
  formatRelicUpgradePreview,
  getRankRoman,
  getRelicRank,
  getSetProgress,
  getTreasureById,
  getTreasureCounts,
  getTreasureSetById,
  isSetCompleted,
  rollWeightedTreasureOptions
} from "../treasures";
import { magicInlineHtml, setHtmlIfChanged, uiIconHtml } from "../uiIcons";

export interface TreasuresAndPrestigeUIDeps {
  getState: () => GameState;
  getViewport: () => { w: number; h: number };
  particles: ParticleItem[];
  sfx: PupperParkSfx;
  baseDigPower: number;
  baseSpeedMultiplier: number;
  baseIdleMultiplier: number;
  baseMagicChance: number;
  buildDefaultCostsMap: () => Record<string, number>;
  applyPrestigedState: (nextState: GameState, nowMs: number) => void;
  startParkPrestigeCutscene: (opts: {
    isPreview: boolean;
    targetRank: number;
    boneMult: number;
    magicMult: number;
    boneCapLabel: string;
    shinyBoost: number;
    carriedShiniesCount: number;
    commitPrestige?: () => void;
  }) => void;
  initAudio: () => void;
  bindReliableCloseButton: (btn: HTMLElement | null, onClose: () => void) => void;
  formatCompactBoneCap: (cap: number) => string;
  formatTraitPct: (val: number) => string;
  getCurrentBoneCap: () => number;
  getCurrentPrestigeBonus: () => number;
  getCurrentWeather: () => WeatherConfig;
  getActiveTreatTypeCount: () => number;
  getPackHappinessCap: () => number;
  getPackHappinessInfo: (moodOverride?: number, cozyFloorOverride?: number) => HappinessInfo;
  getDecorReportData: () => DecorReport;
  getTotalOfflineRate: (now?: number, freshDuckFrac?: number) => number;
  getPerkMultipliers: () => TreasureBonuses;
  getWaterBowlPos: () => { gx: number; gy: number };
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  getScale: () => number;
  isModalCurrentlyOpen: (modalId: string) => boolean;
  createInitialDogCounts: () => Record<string, number>;
  createRosterEntry: (
    breed: string,
    isShiny?: boolean,
    shinyColor?: string | null,
    customName?: string | null
  ) => RosterEntry;
  rollStarterShiny: () => { isShiny: boolean; shinyColor: string | null };
  buildShuffledNamePool: (excludeLower?: Set<string>) => string[];
  addMagicBones: (amount: number, countInLifetime?: boolean) => number;
  addFloatingText: (
    x: number,
    y: number,
    text: string,
    color?: string,
    align?: CanvasTextAlign,
    icon?: FloatingTextIcon
  ) => void;
  cancelDecorPlacement: () => void;
  stopTilePaintMode: () => void;
  stopDecorMoveMode: () => void;
  closeManorOfferingModal: () => void;
  closeDogManageModal: () => void;
  closeMenu: () => void;
  renderRosterTab: () => void;
  flushQueuedAwayProgressIfReady: () => void;
  updateUI: () => void;
  saveGame: () => void;
  saveGameAt: (timestampMs?: number) => void;
  onOnboardingEvent?: (event: 'open_prestige_modal') => void;
}

export function createTreasuresAndPrestigeUI(deps: TreasuresAndPrestigeUIDeps) {
  const {
    particles,
    sfx,
    initAudio,
    bindReliableCloseButton,
    formatCompactBoneCap,
    formatTraitPct,
    getCurrentBoneCap,
    getCurrentPrestigeBonus,
    getCurrentWeather,
    getActiveTreatTypeCount,
    getPackHappinessCap,
    getPackHappinessInfo,
    getDecorReportData,
    getTotalOfflineRate,
    getPerkMultipliers,
    getWaterBowlPos,
    gridToScreen,
    getScale,
    isModalCurrentlyOpen,
    createInitialDogCounts,
    createRosterEntry,
    rollStarterShiny,
    buildShuffledNamePool,
    addMagicBones,
    addFloatingText,
    cancelDecorPlacement,
    stopTilePaintMode,
    stopDecorMoveMode,
    closeManorOfferingModal,
    closeDogManageModal,
    closeMenu,
    renderRosterTab,
    flushQueuedAwayProgressIfReady,
    updateUI,
    saveGame,
    saveGameAt
  } = deps;

  function closePrestigeModal(): void {
    const modal = document.getElementById('prestigeModal');
    if (modal) modal.style.display = 'none';
  }

  function renderPrestigeLegacyList(container: HTMLElement | null, milestones: PrestigeLegacyMilestone[]): void {
    if (!container) return;
    const sig = milestones.map(m => `${m.id}:${m.completed ? 1 : 0}:${m.progressLabel}`).join('|');
    if (container.dataset.legacySig === sig) return;
    container.dataset.legacySig = sig;
    container.replaceChildren();
    milestones.forEach(m => {
      const row = document.createElement('div');
      row.className = m.completed ? 'prestige-legacy-row is-done' : 'prestige-legacy-row';
      const labelSpan = document.createElement('span');
      labelSpan.className = 'prestige-legacy-label';
      labelSpan.textContent = m.label;
      const progressEl = document.createElement('strong');
      progressEl.className = 'prestige-legacy-progress';
      progressEl.textContent = m.progressLabel;
      row.append(labelSpan, progressEl);
      container.appendChild(row);
    });
  }

  function renderPrestigeModal(): void {
    const preview = getPrestigePreview(deps.getState());
    const titleEl = document.getElementById('prestigeModalTitle');
    if (titleEl) titleEl.textContent = `Prestige to Rank ★ ${preview.nextLevel}`;

    const basePct = Math.round(preview.runBonus.baseBonus * 100);
    const legacyPct = Math.round(preview.runBonus.legacyBonus * 100);
    const totalPct = Math.round(preview.runBonus.totalRunBonus * 100);

    const setEl = (id: string, text: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    setEl(
      'prestigeModalSub',
      `Locking in +${totalPct}% permanent Star Park bonus (+${basePct}% base + ${legacyPct}% Park Legacy).`
    );
    setEl('prestigeNowBones', `${preview.currentBonuses.boneMult.toFixed(2)}×`);
    setEl('prestigeNextBones', `${preview.nextBonuses.boneMult.toFixed(2)}×`);
    setEl('prestigeNowMagic', `${preview.currentBonuses.magicMult.toFixed(2)}×`);
    setEl('prestigeNextMagic', `${preview.nextBonuses.magicMult.toFixed(2)}×`);
    setEl('prestigeNowXp', `${preview.currentBonuses.xpMult.toFixed(2)}×`);
    setEl('prestigeNextXp', `${preview.nextBonuses.xpMult.toFixed(2)}×`);
    setEl('prestigeNowCap', formatCompactBoneCap(preview.currentBonuses.boneCap));
    setEl('prestigeNextCap', formatCompactBoneCap(preview.nextBonuses.boneCap));
    const curShinyMaxed = preview.currentBonuses.shinyBoost >= PRESTIGE_SHINY_BOOST_CAP - 1e-6;
    const nextShinyMaxed = preview.nextBonuses.shinyBoost >= PRESTIGE_SHINY_BOOST_CAP - 1e-6;
    setEl('prestigeNowShiny', curShinyMaxed ? `${preview.currentBonuses.shinyBoost.toFixed(2)}× (MAX)` : `${preview.currentBonuses.shinyBoost.toFixed(2)}×`);
    setEl('prestigeNextShiny', nextShinyMaxed ? `${preview.nextBonuses.shinyBoost.toFixed(2)}× (MAX)` : `${preview.nextBonuses.shinyBoost.toFixed(2)}×`);
    setEl(
      'prestigeModalLegacySummary',
      `${preview.runBonus.completedCount} / ${preview.runBonus.totalCount} (+${legacyPct}%)`
    );
    renderPrestigeLegacyList(
      document.getElementById('prestigeModalLegacyList'),
      preview.runBonus.milestones
    );
    const magicNoteEl = document.getElementById('prestigeMagicCarryoverNote');
    if (magicNoteEl) {
      const currentMagic = Math.max(0, Math.floor(Number(deps.getState().magicBones) || 0));
      const nb = preview.nextBonuses;
      const nextCostsNote = `Next Run Milestones: Manor ${nb.nextManorMagicCost.toLocaleString()} Magic · Expand ${formatCompactBoneCap(nb.nextExpansionBoneCost)} Bones + ${nb.nextExpansionMagicCost.toLocaleString()} Magic.`;
      magicNoteEl.textContent =
        currentMagic > 0
          ? `Currency Reset: All Bones and ${currentMagic.toLocaleString()} Magic Bones reset to 0 on Prestige (spend extra Magic Bones on permanent Ground Tiles or Shiny Grooming before Prestiging). Discovered Treasures carry over at Rank I. ${nextCostsNote}`
          : `Currency Reset: All Bones and Magic Bones reset to 0 on Prestige. Discovered Treasures carry over at Rank I. ${nextCostsNote}`;
    }
    setEl('btnConfirmPrestigeLabel', `Prestige to ★ ${preview.nextLevel} (+${totalPct}%)`);

    const shinyHeading = document.getElementById('prestigeShinyHeading');
    const shinyList = document.getElementById('prestigeShinyList');
    if (shinyHeading) {
      const totalShinies = preview.shinyDogsToKeep.length;
      shinyHeading.textContent = totalShinies > 6
        ? `Shiny Dogs Carrying Over at Level 1 (${totalShinies} · 6 Active, ${totalShinies - 6} to Dog Box)`
        : totalShinies > 0
          ? `Shiny Dogs Carrying Over at Level 1 (${totalShinies})`
          : 'Starting Pack for Next Prestige';
    }
    if (shinyList) {
      shinyList.replaceChildren();
      if (preview.shinyDogsToKeep.length > 0) {
        preview.shinyDogsToKeep.forEach(dog => {
          const breedLabel = BREED_BY_KEY[dog.breed]?.name || dog.breed;
          const row = document.createElement('div');
          row.className = 'prestige-shiny-item';
          const nameSpan = document.createElement('span');
          nameSpan.textContent = `★ ${dog.name} (${breedLabel})`;
          const metaSpan = document.createElement('span');
          metaSpan.className = 'prestige-shiny-meta';
          metaSpan.textContent = 'Level 1 · Kept';
          row.append(nameSpan, metaSpan);
          shinyList.appendChild(row);
        });
      } else {
        const row = document.createElement('div');
        row.className = 'prestige-shiny-item';
        const span = document.createElement('span');
        span.textContent = 'No Shiny Dogs in pack yet — you will start fresh with Level 1 Biscuit (Australian Shepherd).';
        row.appendChild(span);
        shinyList.appendChild(row);
      }
    }

    const confirmBtn = document.getElementById('btnConfirmPrestige') as HTMLButtonElement | null;
    if (confirmBtn) {
      confirmBtn.disabled = !preview.eligibility.canPrestige;
    }
  }

  function openPrestigeModal(): void {
    initAudio();
    if (!canPrestigePark(deps.getState()).canPrestige) {
      sfx.thud();
      return;
    }
    renderPrestigeModal();
    const modal = document.getElementById('prestigeModal');
    if (modal) modal.style.display = 'flex';
    deps.onOnboardingEvent?.('open_prestige_modal');
  }

  function executeParkPrestige(): void {
    initAudio();
    if (!canPrestigePark(deps.getState()).canPrestige) {
      sfx.thud();
      return;
    }
    const now = Date.now();
    cancelDecorPlacement();
    stopTilePaintMode();
    stopDecorMoveMode();
    closePrestigeModal();
    closeManorOfferingModal();
    closeDogManageModal();
    closeTreasureInspector();
    stopDraftTreasureAnimations();

    const preview = getPrestigePreview(deps.getState());
    const nextState = buildPrestigedState<GameState, RosterEntry>({
      nowMs: now,
      todayDateKey: getLocalDateKey(now),
      baseDigPower: deps.baseDigPower,
      baseSpeedMultiplier: deps.baseSpeedMultiplier,
      baseIdleMultiplier: deps.baseIdleMultiplier,
      baseMagicChance: deps.baseMagicChance,
      baseHappinessFloor: HAPPINESS_BASE_FLOOR,
      createStarterPup: () => {
        const starterShinyRoll = rollStarterShiny();
        return createRosterEntry('aussie', starterShinyRoll.isShiny, starterShinyRoll.shinyColor, 'Biscuit');
      },
      createEmptyDecorInventory: () => createStarterDecorInventory(),
      createStarterPlacedDecorations: () => createRandomStarterPlacedDecorations(),
      createInitialDogCounts: () => createInitialDogCounts(),
      createDefaultCosts: () => deps.buildDefaultCostsMap(),
      rebuildNamePool: usedNames => buildShuffledNamePool(usedNames),
      prevState: deps.getState()
    });

    let committed = false;
    const commitPrestige = (): void => {
      if (committed) return;
      committed = true;
      deps.applyPrestigedState(nextState, now);
      updateUI();
      renderRosterTab();
      saveGameAt(now);
    };

    closeMenu();
    deps.startParkPrestigeCutscene({
      isPreview: false,
      targetRank: nextState.prestigeLevel,
      boneMult: preview.nextBonuses.boneMult,
      magicMult: preview.nextBonuses.magicMult,
      boneCapLabel: formatCompactBoneCap(preview.nextBonuses.boneCap),
      shinyBoost: preview.nextBonuses.shinyBoost,
      carriedShiniesCount: preview.shinyDogsToKeep.length,
      commitPrestige
    });
  }

  document.getElementById('btnOpenPrestigeModal')?.addEventListener('click', openPrestigeModal);
  document.getElementById('btnClosePrestigeModal')?.addEventListener('click', () => {
    initAudio();
    closePrestigeModal();
  });
  document.getElementById('btnCancelPrestige')?.addEventListener('click', () => {
    initAudio();
    closePrestigeModal();
  });
  document.getElementById('btnConfirmPrestige')?.addEventListener('click', executeParkPrestige);
  document.getElementById('prestigeModal')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) {
      closePrestigeModal();
    }
  });

  function formatReportVal(val: number, unit: 'pct' | 'flat' | 'decay' | 'lucky'): string {
    if (unit === 'flat') return `+${Math.round(val)}`;
    if (unit === 'decay') return `-${formatTraitPct(val)}%`;
    if (unit === 'lucky') return `${formatTraitPct(val)}%`;
    return `+${formatTraitPct(val)}%`;
  }

  function renderPackAuraReportModal(): void {
    const subEl = document.getElementById('packAuraModalSub');
    const bodyEl = document.getElementById('packAuraModalBody');
    if (!bodyEl) return;

    const weather = getCurrentWeather();
    const moodInfo = getPackHappinessInfo();
    const isMaxHappiness = getPackHappinessCap() >= 100 && moodInfo.roundedPct >= 100;
    const anyTreatActive = getActiveTreatTypeCount() > 0;
    const currentOfflineRate = getTotalOfflineRate();
    const ctx: PackAuraContext = {
      weatherId: weather.id,
      anyTreatActive,
      moodTier: moodInfo.tier,
      isMaxHappiness,
      currentOfflineRate,
      maxActiveDogs: deps.getState().parkExpanded ? EXPANDED_MAX_DOGS : BASE_MAX_DOGS
    };
    const report = buildPackSynergyReport(deps.getState().roster || [], ctx);

    if (subEl) {
      const moodLabel = isMaxHappiness ? '100% Max Happiness' : `${moodInfo.name} (${moodInfo.roundedPct}%)`;
      const treatLabel = anyTreatActive ? 'Treats Active' : 'No Treats';
      subEl.textContent = `${deps.getState().roster.length} Pup${deps.getState().roster.length === 1 ? '' : 's'} • ${formatWeatherLabel(weather.id)} • ${moodLabel} • ${treatLabel}`;
    }

    const gradeClass =
      report.grade.startsWith('S')
        ? 'grade-s'
        : report.grade.startsWith('A')
          ? 'grade-a'
          : report.grade.startsWith('B')
            ? 'grade-b'
            : 'grade-c';

    const capSummaryText =
      report.overcapCount > 0
        ? `${report.overcapCount} stat${report.overcapCount === 1 ? '' : 's'} over cap (+${report.totalOvercapPctPoints}% wasted)`
        : 'Zero wasted overcap';

    const pillarHtml = (label: string, score: number) => `
      <div class="pack-pillar-card">
        <div class="pack-pillar-row"><span>${label}</span><strong>${score}</strong></div>
        <div class="pack-pillar-track"><div class="pack-pillar-fill" style="width:${Math.max(4, Math.min(100, score))}%;"></div></div>
      </div>
    `;

    const capCardsHtml = report.rows.length > 0
      ? report.rows
          .map(row => {
            const isOver = row.overcapValue > 0.005;
            const fillPct = row.cap && row.cap > 0 ? Math.min(100, Math.round((row.activeValue / row.cap) * 100)) : 100;
            const activeStr = formatReportVal(row.activeValue, row.unit);
            const capStr = row.cap !== null ? formatReportVal(row.cap, row.unit) : 'No Cap';
            const contribStr = row.contributors
              .map(c => {
                const vStr = formatReportVal(c.totalValue, row.unit);
                const cond = c.conditionLabel ? ` [${c.conditionLabel}]` : '';
                return `${c.count}× ${c.breedName} (${vStr}${cond})`;
              })
              .join(' · ');
            const overWarnHtml = isOver
              ? `<div class="pack-cap-warn">Over cap by +${formatTraitPct(row.overcapValue)}% (${formatReportVal(row.rawValue, row.unit)} stacked)</div>`
              : '';
            const cardCls = isOver ? 'is-overcap' : row.atCap ? 'is-capped' : '';
            const extraHtml = row.extraLabel ? `<span class="pack-cap-extra">(${row.extraLabel})</span>` : '';
            return `
              <div class="pack-cap-card ${cardCls}">
                <div class="pack-cap-row-top">
                  <span class="pack-cap-name">${row.label}${extraHtml}</span>
                  <span class="pack-cap-nums">${activeStr} / ${capStr}${row.atCap ? ' MAX' : ''}</span>
                </div>
                <div class="pack-cap-bar-track"><div class="pack-cap-bar-fill" style="width:${fillPct}%;"></div></div>
                <div class="pack-cap-contribs">${contribStr}</div>
                ${overWarnHtml}
              </div>
            `;
          })
          .join('')
      : '<div class="pack-aura-empty">No Pack Auras active yet — adopt pups with Pack Aura traits to build team synergies!</div>';

    const condCardsHtml = report.conditionals.length > 0
      ? `
        <div class="pack-report-section">
          <div class="pack-report-section-title">Conditional Auras (Weather, Treats &amp; Mood)</div>
          <div class="pack-cond-list">
            ${report.conditionals
              .map(c => `
                <div class="pack-cond-card ${c.isActive ? 'is-active' : ''}">
                  <div class="pack-cond-top">
                    <span class="pack-cond-breed">${c.count}× ${c.breedName}</span>
                    <span class="pack-cond-state ${c.isActive ? 'is-active' : 'is-standby'}">${c.isActive ? 'Active Now' : 'Standby'}</span>
                  </div>
                  <div class="pack-cond-detail"><strong>${c.triggerLabel}:</strong> ${c.effectLabel}</div>
                  ${c.note ? `<div class="pack-cond-note">${c.note}</div>` : ''}
                </div>
              `)
              .join('')}
          </div>
        </div>
      `
      : '';

    const tipsHtml = report.tips.length > 0
      ? `
        <div class="pack-report-section">
          <div class="pack-report-section-title">Pack Optimization Notes</div>
          <div class="pack-tips-list">
            ${report.tips.map(tip => `<div class="pack-tip-item">${tip}</div>`).join('')}
          </div>
        </div>
      `
      : '';

    const html = `
      <div class="pack-report-hero">
        <div class="pack-grade-badge ${gradeClass}">
          <span class="pack-grade-letter">${report.grade}</span>
          <span class="pack-grade-score">${report.totalScore}/100</span>
        </div>
        <div class="pack-hero-meta">
          <div class="pack-hero-top">
            <span class="pack-hero-archetype">${report.archetype}</span>
            <span class="pack-hero-status ${report.overcapCount > 0 ? 'is-warn' : ''}">${capSummaryText}</span>
          </div>
          <div class="pack-pillars-grid">
            ${pillarHtml('Coverage', report.pillars.coverage)}
            ${pillarHtml('Efficiency', report.pillars.efficiency)}
            ${pillarHtml('Synergy', report.pillars.synergy)}
            ${pillarHtml('Pack Power', report.pillars.power)}
          </div>
        </div>
      </div>

      <div class="pack-report-section">
        <div class="pack-report-section-title">Active Stacking Auras &amp; Caps</div>
        <div class="pack-cap-list">${capCardsHtml}</div>
      </div>

      ${condCardsHtml}
      ${tipsHtml}
    `;

    setHtmlIfChanged(bodyEl, html);
  }

  function openPackAuraModal(): void {
    const modal = document.getElementById('packAuraModal');
    if (!modal) return;
    initAudio();
    renderPackAuraReportModal();
    modal.style.display = 'flex';
  }

  function closePackAuraModal(): void {
    const modal = document.getElementById('packAuraModal');
    if (modal) modal.style.display = 'none';
  }

  document.getElementById('btnPackAuraInfo')?.addEventListener('click', openPackAuraModal);
  document.getElementById('btnRosterPackReport')?.addEventListener('click', openPackAuraModal);
  document.getElementById('btnClosePackAuraModal')?.addEventListener('click', () => {
    initAudio();
    closePackAuraModal();
  });
  document.getElementById('btnDonePackAuraModal')?.addEventListener('click', () => {
    initAudio();
    closePackAuraModal();
  });
  document.getElementById('packAuraModal')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) {
      closePackAuraModal();
    }
  });

  function formatDecorReportVal(val: number, unit: 'pct' | 'flat' | 'decay'): string {
    if (unit === 'flat') {
      const r = Math.round(val * 10) / 10;
      return `+${Number.isInteger(r) ? r : r.toFixed(1)}`;
    }
    if (unit === 'decay') return `-${formatTraitPct(val)}%`;
    return `+${formatTraitPct(val)}%`;
  }

  function renderDecorReportModal(): void {
    const subEl = document.getElementById('decorReportModalSub');
    const bodyEl = document.getElementById('decorReportModalBody');
    if (!bodyEl) return;

    const weather = getCurrentWeather();
    const report = getDecorReportData();
    const { totals } = report;

    if (subEl) {
      const waterNote =
        report.waterTileCount > 0
          ? ` • ${report.waterTileCount} Water Tile${report.waterTileCount === 1 ? '' : 's'}`
          : '';
      const capStr = Number.isInteger(totals.maxHappinessCap)
        ? String(totals.maxHappinessCap)
        : totals.maxHappinessCap.toFixed(1);
      subEl.textContent = `${report.totalPlaced} Placed (${report.typesPlaced}/${report.totalTypes} Types)${waterNote} • Max Mood Cap ${capStr}% • ${formatWeatherLabel(weather.id)}`;
    }

    const badgeClass =
      totals.maxHappinessCap >= 100
        ? 'grade-s'
        : totals.ecstaticUnlocked
          ? 'grade-a'
          : report.totalPlaced > 0 || report.parkExpanded
            ? 'grade-b'
            : 'grade-c';

    const capDisplay = Number.isInteger(totals.maxHappinessCap)
      ? `${totals.maxHappinessCap}%`
      : `${totals.maxHappinessCap.toFixed(1)}%`;

    const moodStatusText =
      totals.maxHappinessCap >= 100
        ? totals.ecstaticDecayReduction > 0.001
          ? `100% Max Mood Cap · -${formatTraitPct(totals.ecstaticDecayReduction)}% Ecstatic decay`
          : '100% Max Mood Cap unlocked'
        : totals.ecstaticUnlocked
          ? `Ecstatic unlocked · +${totals.cozyFloorToMaxCap} Cozy Floor to 100% Cap`
          : `+${totals.cozyFloorToEcstatic} Cozy Floor to unlock Ecstatic (90%)`;

    const heroTitle =
      report.totalPlaced === 0
        ? (report.parkExpanded ? 'Park Expanded · 0 Decor Placed' : 'No Decor Placed Yet')
        : `${report.totalPlaced} / ${report.maxPlaceable} Park Decor Placed`;

    const statFill = (active: number, rowId: 'bone' | 'magic' | 'xp' | 'pace') => {
      const row = report.rows.find(r => r.id === rowId);
      if (!row || row.maxValue <= 0) return 0;
      return Math.min(100, Math.round((active / row.maxValue) * 100));
    };

    const pillarHtml = (label: string, valText: string, fillPct: number) => `
      <div class="pack-pillar-card">
        <div class="pack-pillar-row"><span>${label}</span><strong>${valText}</strong></div>
        <div class="pack-pillar-track"><div class="pack-pillar-fill" style="width:${fillPct > 0 ? Math.max(4, fillPct) : 0}%;"></div></div>
      </div>
    `;

    const rowsHtml = report.rows.length > 0
      ? report.rows
          .map(row => {
            const fillPct = row.maxValue > 0 ? Math.min(100, Math.round((row.activeValue / row.maxValue) * 100)) : 100;
            const activeStr = formatDecorReportVal(row.activeValue, row.unit);
            const maxStr = formatDecorReportVal(row.maxValue, row.unit);
            const contribStr = row.contributors
              .map(c =>
                c.type === 'parkExpansion'
                  ? `${c.label} (${formatDecorReportVal(c.totalValue, row.unit)})`
                  : `${c.count}× ${c.label} (${formatDecorReportVal(c.totalValue, row.unit)})`
              )
              .join(' · ');
            const extraHtml = row.extraLabel ? `<span class="pack-cap-extra">(${row.extraLabel})</span>` : '';
            const numsStr =
              row.id === 'cozyFloor'
                ? (row.atMax ? `${activeStr} · Mood Perks MAX` : `${activeStr} / ${maxStr} Cap`)
                : `${activeStr} / ${maxStr}${row.atMax ? ' MAX' : ''}`;
            return `
              <div class="pack-cap-card ${row.atMax ? 'is-capped' : ''}">
                <div class="pack-cap-row-top">
                  <span class="pack-cap-name">${row.label}${extraHtml}</span>
                  <span class="pack-cap-nums">${numsStr}</span>
                </div>
                <div class="pack-cap-bar-track"><div class="pack-cap-bar-fill" style="width:${fillPct}%;"></div></div>
                <div class="pack-cap-contribs">${contribStr}</div>
              </div>
            `;
          })
          .join('')
      : '<div class="pack-aura-empty">No placed decorations yet — buy and place items from the Decor tab to stack park-wide Bone, Magic, XP, Pace, and Mood bonuses!</div>';

    const specialHtml = report.specialEffects.length > 0
      ? `
        <div class="pack-report-section">
          <div class="pack-report-section-title">Weather &amp; Interactive Decor Perks</div>
          <div class="pack-cond-list">
            ${report.specialEffects
              .map(eff => `
                <div class="pack-cond-card ${eff.isActive ? 'is-active' : ''}">
                  <div class="pack-cond-top">
                    <span class="pack-cond-breed">${eff.title}</span>
                    <span class="pack-cond-state ${eff.isActive ? 'is-active' : 'is-standby'}">${eff.isActive ? 'Active Now' : 'Standby'}</span>
                  </div>
                  <div class="pack-cond-detail"><strong>${eff.triggerLabel}:</strong> ${eff.effectLabel}</div>
                  ${eff.note ? `<div class="pack-cond-note">${eff.note}</div>` : ''}
                </div>
              `)
              .join('')}
          </div>
        </div>
      `
      : '';

    const placedItemsHtml = report.placedItems.length > 0
      ? `
        <div class="pack-report-section">
          <div class="pack-report-section-title">Placed Decor Breakdown (${report.totalPlaced} Placed)</div>
          <div class="decor-report-item-list">
            ${report.placedItems
              .map(item => `
                <div class="decor-report-item-card">
                  <div class="pack-cond-top">
                    <span class="pack-cond-breed">${item.label}</span>
                    <span class="decor-report-item-count">${item.placed} / ${item.max} Placed</span>
                  </div>
                  <div class="pack-cond-detail">${item.bonusSummary}</div>
                </div>
              `)
              .join('')}
          </div>
        </div>
      `
      : '';

    const unplacedItemsHtml = report.unplacedItems.length > 0
      ? `
        <div class="pack-report-section">
          <div class="pack-report-section-title">Owned in Storage (Not Granting Bonuses Yet)</div>
          <div class="decor-report-item-list">
            ${report.unplacedItems
              .map(item => `
                <div class="decor-report-item-card is-unplaced">
                  <div class="pack-cond-top">
                    <span class="pack-cond-breed">${item.label}</span>
                    <span class="decor-report-item-count">${item.unplaced} Unplaced</span>
                  </div>
                  <div class="pack-cond-detail">${item.bonusSummary}</div>
                </div>
              `)
              .join('')}
          </div>
        </div>
      `
      : '';

    const html = `
      <div class="pack-report-hero">
        <div class="pack-grade-badge ${badgeClass}">
          <span class="decor-report-badge-val">${capDisplay}</span>
          <span class="pack-grade-score">Mood Cap</span>
        </div>
        <div class="pack-hero-meta">
          <div class="pack-hero-top">
            <span class="pack-hero-archetype">${heroTitle}</span>
            <span class="pack-hero-status ${totals.ecstaticUnlocked ? '' : 'is-warn'}">${moodStatusText}</span>
          </div>
          <div class="pack-pillars-grid">
            ${pillarHtml('Bones', `+${formatTraitPct(totals.boneBonus)}%`, statFill(totals.boneBonus, 'bone'))}
            ${pillarHtml('Magic', `+${formatTraitPct(totals.magicAdd)}%`, statFill(totals.magicAdd, 'magic'))}
            ${pillarHtml('Pup XP', `+${formatTraitPct(totals.xpBonus)}%`, statFill(totals.xpBonus, 'xp'))}
            ${pillarHtml('Pace', `+${formatTraitPct(totals.paceBonus)}%`, statFill(totals.paceBonus, 'pace'))}
          </div>
        </div>
      </div>

      <div class="pack-report-section">
        <div class="pack-report-section-title">Active Passive Decor Bonuses</div>
        <div class="pack-cap-list">${rowsHtml}</div>
      </div>

      ${specialHtml}
      ${placedItemsHtml}
      ${unplacedItemsHtml}
    `;

    setHtmlIfChanged(bodyEl, html);
  }

  function openDecorReportModal(): void {
    const modal = document.getElementById('decorReportModal');
    if (!modal) return;
    initAudio();
    renderDecorReportModal();
    modal.style.display = 'flex';
  }

  function closeDecorReportModal(): void {
    const modal = document.getElementById('decorReportModal');
    if (modal) modal.style.display = 'none';
  }

  document.getElementById('btnDecorReportStats')?.addEventListener('click', openDecorReportModal);
  document.getElementById('btnDecorReportTab')?.addEventListener('click', openDecorReportModal);
  document.getElementById('btnCloseDecorReportModal')?.addEventListener('click', () => {
    initAudio();
    closeDecorReportModal();
  });
  document.getElementById('btnDoneDecorReportModal')?.addEventListener('click', () => {
    initAudio();
    closeDecorReportModal();
  });
  document.getElementById('decorReportModal')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) {
      closeDecorReportModal();
    }
  });


  let draftArtStops: Array<() => void> = [];

  function stopDraftTreasureAnimations(): void {
    for (const stop of draftArtStops) {
      stop();
    }
    draftArtStops = [];
  }

  function triggerPerkDraft(): void {
    deps.getState().isDraftingPerk = true;
    sfx.treasure();
    const modal = document.getElementById('perkModal');
    const subtitleEl = document.getElementById('perkModalSubtitle');
    const choicesContainer = document.getElementById('perkChoices');
    if (!modal || !choicesContainer) return;

    stopDraftTreasureAnimations();
    choicesContainer.innerHTML = '';

    const counts = getTreasureCounts(deps.getState().perks);
    const options = rollWeightedTreasureOptions(deps.getState().perks, 3);

    if (options.length === 0) {
      if (subtitleEl) {
        subtitleEl.textContent = 'Every Treasure in your gallery has reached Rank V (MAX)!';
      }
      const jackpotCard = document.createElement('div');
      const scaledJackpotMagic = scaleMagicReward(MAXED_TREASURE_JACKPOT_MAGIC, getCurrentPrestigeBonus());
      jackpotCard.className = 'perk-jackpot-card';
      jackpotCard.innerHTML = `
        <h3>Master Collector Jackpot</h3>
        <p>Your pack unearthed a golden vault chest overflowing with <strong>${magicInlineHtml(`+${scaledJackpotMagic.toLocaleString()}`)} Magic Bones</strong>!</p>
      `;
      const claimBtn = document.createElement('button');
      claimBtn.type = 'button';
      claimBtn.className = 'action-btn';
      claimBtn.style.cssText = 'width: 100%; max-width: 240px; padding: 11px;';
      claimBtn.innerHTML = `<span class="pp-inline-pair"><span>Claim +${scaledJackpotMagic.toLocaleString()}</span>${uiIconHtml('magicBone')}</span>`;
      claimBtn.addEventListener('click', () => {
        stopDraftTreasureAnimations();
        addMagicBones(scaledJackpotMagic, false);
        deps.getState().isDraftingPerk = false;
        modal.style.display = 'none';
        sfx.shiny();
        addFloatingText(deps.getViewport().w / 2, deps.getViewport().h * 0.34, `+${scaledJackpotMagic.toLocaleString()} Vault Jackpot!`, '#ffeaa7', 'center', 'magic');
        updateUI();
        saveGame();
        flushQueuedAwayProgressIfReady();
      });
      jackpotCard.appendChild(claimBtn);
      choicesContainer.appendChild(jackpotCard);
      modal.style.display = 'flex';
      return;
    }

    if (subtitleEl) {
      subtitleEl.textContent = options.length === 1
        ? 'Your pack uncovered the final Treasure needed to finish your collection!'
        : `Your pack uncovered a buried chest! Choose 1 of ${options.length} Treasures to claim:`;
    }

    options.forEach(relic => {
      const meta = RARITY_META[relic.rarity];
      const setDef = getTreasureSetById(relic.setId);
      const currentRank = getRelicRank(counts, relic.id);
      const nextRank = Math.min(MAX_RELIC_RANK, currentRank + 1);
      const setProg = getSetProgress(counts, relic.setId);
      const willCompleteSet = currentRank === 0 && setProg.owned === setProg.total - 1;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `perk-choice-btn ${meta.cssClass}`;

      const artWrap = document.createElement('div');
      artWrap.className = 'perk-choice-art-wrap';
      const artCanvas = document.createElement('canvas');
      artCanvas.className = 'perk-choice-img';
      artCanvas.setAttribute('role', 'img');
      artCanvas.setAttribute('aria-label', relic.name);
      artWrap.appendChild(artCanvas);

      const content = document.createElement('div');
      content.className = 'perk-choice-content';

      const stateText = currentRank <= 0
        ? 'New Discovery | Rank I'
        : `Rank ${getRankRoman(currentRank)} → Rank ${getRankRoman(nextRank)}${nextRank >= MAX_RELIC_RANK ? ' (MAX)' : ''}`;
      const statsPreview = formatRelicUpgradePreview(relic, currentRank);

      content.innerHTML = `
        <div class="perk-choice-name">${relic.name}</div>
        <div class="perk-choice-meta"><span style="color: ${meta.color};">${relic.rarity}</span> | ${setDef ? setDef.shortName : ''}</div>
        <div class="perk-choice-state${currentRank > 0 ? ' is-upgrade' : ''}">${stateText}</div>
        <div class="perk-choice-stats">${statsPreview}</div>
        ${willCompleteSet && setDef ? `<div class="perk-choice-set-hint">Completes ${setDef.name} Set!</div>` : ''}
      `;

      btn.appendChild(artWrap);
      btn.appendChild(content);

      btn.addEventListener('click', () => {
        stopDraftTreasureAnimations();
        const beforeCounts = getTreasureCounts(deps.getState().perks);
        const wasSetComplete = isSetCompleted(beforeCounts, relic.setId);
        const isFirstDiamondBowl = relic.id === 'bp_6' && getRelicRank(beforeCounts, 'bp_6') === 0;
        deps.getState().perks.push(createSavedPerkRecord(relic, nextRank));
        const afterCounts = getTreasureCounts(deps.getState().perks);
        const nowSetComplete = !wasSetComplete && isSetCompleted(afterCounts, relic.setId);

        deps.getState().isDraftingPerk = false;
        modal.style.display = 'none';

        if (isFirstDiamondBowl) {
          const curBowlPos = getWaterBowlPos();
          const bowlPos = gridToScreen(curBowlPos.gx, curBowlPos.gy);
          particles.push({
            x: bowlPos.x,
            y: bowlPos.y - 4 * getScale(),
            vx: 0,
            vy: 0,
            life: 0.75,
            maxLife: 0.75,
            color: '#9ef0ff',
            size: 4,
            isRing: true
          });
          for (let i = 0; i < 12; i++) {
            const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.25;
            const spd = 22 + Math.random() * 28;
            particles.push({
              x: bowlPos.x,
              y: bowlPos.y - 4 * getScale(),
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 18,
              life: 0.65 + Math.random() * 0.35,
              maxLife: 1.0,
              color: i % 3 === 0 ? '#fff9c4' : (i % 2 === 0 ? '#ffffff' : '#8eeaff'),
              size: 2.2 + Math.random() * 1.8
            });
          }
        }

        if (nowSetComplete && setDef) {
          sfx.shiny();
          addFloatingText(deps.getViewport().w / 2, deps.getViewport().h * 0.30, `Set Complete: ${setDef.name}!`, '#55efc4');
        } else {
          sfx.upgrade();
          addFloatingText(deps.getViewport().w / 2, deps.getViewport().h * 0.34, `${relic.name} | Rank ${getRankRoman(nextRank)}`, meta.color);
        }

        updateUI();
        saveGame();
        flushQueuedAwayProgressIfReady();
      });

      choicesContainer.appendChild(btn);
      draftArtStops.push(startAnimatedTreasureCanvas(artCanvas, relic.id, relic.rarity, 200));
    });

    modal.style.display = 'flex';
  }


  let activeTreasureSetFilter: 'all' | TreasureSetId = 'all';
  let treasureLockedHintTimer: number | null = null;
  let lastTreasuresRenderKey = '';
  let inspectArtStop: (() => void) | null = null;

  function showTreasureLockedHint(message: string): void {
    const hintEl = document.getElementById('treasureLockedHint');
    if (!hintEl) return;
    hintEl.textContent = message;
    hintEl.style.display = 'block';
    if (treasureLockedHintTimer !== null) {
      window.clearTimeout(treasureLockedHintTimer);
    }
    treasureLockedHintTimer = window.setTimeout(() => {
      hintEl.style.display = 'none';
      treasureLockedHintTimer = null;
    }, 3200);
  }

  function closeTreasureInspector(): void {
    if (inspectArtStop) {
      inspectArtStop();
      inspectArtStop = null;
    }
    const modal = document.getElementById('treasureInspectModal');
    if (modal) modal.style.display = 'none';
  }

  function openTreasureInspector(relicId: string): void {
    const relic = getTreasureById(relicId);
    if (!relic) return;
    const counts = getTreasureCounts(deps.getState().perks);
    const rank = getRelicRank(counts, relic.id);
    if (rank <= 0) {
      showTreasureLockedHint('Undiscovered Treasure — unearthed by digging across the park.');
      return;
    }

    if (inspectArtStop) {
      inspectArtStop();
      inspectArtStop = null;
    }

    const modal = document.getElementById('treasureInspectModal');
    const artFrame = document.getElementById('inspectArtFrame');
    const canvasEl = document.getElementById('inspectRelicCanvas') as HTMLCanvasElement | null;
    const nameEl = document.getElementById('inspectRelicName');
    const metaEl = document.getElementById('inspectRelicMeta');
    const loreEl = document.getElementById('inspectRelicLore');
    const rankLabelEl = document.getElementById('inspectRelicRankLabel');
    const rankPipsEl = document.getElementById('inspectRelicRankPips');
    const statsEl = document.getElementById('inspectRelicStats');
    const nextRankEl = document.getElementById('inspectRelicNextRank');
    const setBoxEl = document.getElementById('inspectRelicSetBox');
    const setTitleEl = document.getElementById('inspectRelicSetTitle');
    const setBonusEl = document.getElementById('inspectRelicSetBonus');

    const rarityMeta = RARITY_META[relic.rarity];
    const setDef = getTreasureSetById(relic.setId);
    const setProg = getSetProgress(counts, relic.setId);

    if (artFrame) {
      artFrame.className = `treasure-inspect-art-wrap ${rarityMeta.cssClass}`;
    }
    if (canvasEl) {
      canvasEl.setAttribute('aria-label', relic.name);
      inspectArtStop = startAnimatedTreasureCanvas(canvasEl, relic.id, relic.rarity, 260);
    }
    if (nameEl) nameEl.textContent = relic.name;
    if (metaEl) {
      metaEl.innerHTML = `<span style="color: ${rarityMeta.color};">${relic.rarity}</span> | ${setDef ? setDef.name : ''}`;
    }
    if (loreEl) loreEl.textContent = relic.lore;

    if (rankLabelEl) {
      rankLabelEl.textContent = rank >= MAX_RELIC_RANK
        ? `Rank ${getRankRoman(rank)} / V (MAX)`
        : `Rank ${getRankRoman(rank)} / V`;
    }
    if (rankPipsEl) {
      rankPipsEl.innerHTML = '';
      for (let i = 1; i <= MAX_RELIC_RANK; i++) {
        const pip = document.createElement('span');
        pip.className = `treasure-rank-pip${i <= rank ? ' is-filled' : ''}`;
        rankPipsEl.appendChild(pip);
      }
    }

    if (statsEl) {
      statsEl.textContent = formatRelicStatsAtRank(relic, rank);
    }
    if (nextRankEl) {
      if (rank >= MAX_RELIC_RANK) {
        nextRankEl.textContent = 'Mastered — removed from future treasure chest drafts.';
      } else {
        const nextRoman = getRankRoman(rank + 1);
        nextRankEl.textContent = `Next (Rank ${nextRoman}): ${formatRelicStatsAtRank(relic, rank + 1)}`;
      }
    }

    if (setBoxEl && setDef) {
      setBoxEl.classList.toggle('is-complete', setProg.completed);
      if (setTitleEl) {
        setTitleEl.textContent = setProg.completed
          ? `${setDef.name} (${setProg.owned}/${setProg.total}) | Set Bonus Active`
          : `${setDef.name} (${setProg.owned}/${setProg.total}) | Collect ${setProg.total - setProg.owned} more`;
      }
      if (setBonusEl) {
        setBonusEl.textContent = setDef.bonusLabel;
      }
    }

    if (modal) {
      modal.style.display = 'flex';
    }
  }

  bindReliableCloseButton(document.getElementById('btnCloseTreasureInspect'), closeTreasureInspector);
  document.getElementById('btnDoneTreasureInspect')?.addEventListener('click', closeTreasureInspector);
  document.getElementById('treasureInspectModal')?.addEventListener('click', (e: MouseEvent) => {
    if (e.target === e.currentTarget) {
      closeTreasureInspector();
    }
  });
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isModalCurrentlyOpen('treasureInspectModal')) {
      closeTreasureInspector();
    }
  });

  document.querySelectorAll<HTMLButtonElement>('.treasure-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetSet = btn.getAttribute('data-treasure-set');
      if (
        targetSet === 'all' ||
        targetSet === 'explorer' ||
        targetSet === 'kennel' ||
        targetSet === 'arcane' ||
        targetSet === 'mythic'
      ) {
        activeTreasureSetFilter = targetSet;
        document.querySelectorAll<HTMLButtonElement>('.treasure-filter-btn').forEach(other => {
          const isMatch = other === btn;
          other.classList.toggle('active', isMatch);
          other.setAttribute('aria-selected', isMatch ? 'true' : 'false');
        });
        renderTreasuresTab();
      }
    });
  });

  function renderTreasuresTab(): void {
    const counts = getTreasureCounts(deps.getState().perks);
    const perkListContainer = document.getElementById('perkListContainer');

    const countParts: string[] = [];
    counts.forEach((rank, id) => {
      countParts.push(`${id}:${rank}`);
    });
    countParts.sort();
    const renderKey = `${activeTreasureSetFilter}|${countParts.join(',')}`;
    if (perkListContainer && renderKey === lastTreasuresRenderKey && perkListContainer.childElementCount > 0) {
      return;
    }
    lastTreasuresRenderKey = renderKey;

    const bonuses = getPerkMultipliers();

    const perkCountEl = document.getElementById('perkCountDisplay');
    if (perkCountEl) perkCountEl.textContent = String(bonuses.discoveredCount);

    const perkRanksEl = document.getElementById('perkRanksDisplay');
    if (perkRanksEl) perkRanksEl.textContent = String(bonuses.totalRanks);

    const perkSetsEl = document.getElementById('perkSetsDisplay');
    if (perkSetsEl) perkSetsEl.textContent = String(bonuses.completedSets.length);

    const summaryEl = document.getElementById('treasureActiveSummary');
    if (summaryEl) {
      summaryEl.textContent = formatActiveTreasureSummary(bonuses);
    }

    if (!perkListContainer) return;
    perkListContainer.innerHTML = '';

    const setsToRender = activeTreasureSetFilter === 'all'
      ? TREASURE_SETS
      : TREASURE_SETS.filter(s => s.id === activeTreasureSetFilter);

    setsToRender.forEach(setDef => {
      const setProg = getSetProgress(counts, setDef.id);

      const section = document.createElement('section');
      section.className = 'treasure-set-section';

      const header = document.createElement('div');
      header.className = 'treasure-set-header';

      const titleRow = document.createElement('div');
      titleRow.className = 'treasure-set-title-row';

      const setNameEl = document.createElement('h4');
      setNameEl.className = 'treasure-set-name';
      setNameEl.textContent = setDef.name;

      const setCountEl = document.createElement('span');
      setCountEl.className = `treasure-set-count${setProg.completed ? ' is-complete' : ''}`;
      setCountEl.textContent = setProg.completed ? `${setProg.owned} / ${setProg.total} | Active` : `${setProg.owned} / ${setProg.total}`;

      titleRow.appendChild(setNameEl);
      titleRow.appendChild(setCountEl);

      const bonusEl = document.createElement('div');
      bonusEl.className = `treasure-set-bonus${setProg.completed ? ' is-complete' : ''}`;
      bonusEl.textContent = setProg.completed
        ? `Set Bonus Active: ${setDef.bonusLabel}`
        : `4/4 Set Bonus: ${setDef.bonusLabel}`;

      header.appendChild(titleRow);
      header.appendChild(bonusEl);
      section.appendChild(header);

      const grid = document.createElement('div');
      grid.className = 'treasure-grid';

      setDef.relicIds.forEach(relicId => {
        const relic = getTreasureById(relicId);
        if (!relic) return;
        const rank = getRelicRank(counts, relic.id);
        const isDiscovered = rank > 0;
        const isMaxed = rank >= MAX_RELIC_RANK;
        const rarityMeta = RARITY_META[relic.rarity];

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = isDiscovered
          ? `treasure-tile ${rarityMeta.cssClass}${isMaxed ? ' is-maxed' : ''}`
          : 'treasure-tile is-locked';
        tile.setAttribute('aria-label', isDiscovered ? `Inspect ${relic.name}, Rank ${getRankRoman(rank)}` : `Undiscovered ${relic.rarity} Treasure`);

        const thumbWrap = document.createElement('div');
        thumbWrap.className = 'treasure-tile-thumb-wrap';

        if (isDiscovered) {
          const thumbCanvas = document.createElement('canvas');
          thumbCanvas.className = 'treasure-tile-img';
          thumbCanvas.setAttribute('role', 'img');
          thumbCanvas.setAttribute('aria-label', relic.name);
          thumbWrap.appendChild(thumbCanvas);
          renderTreasureCanvasFrame(thumbCanvas, relic.id, relic.rarity, 128);
        } else {
          const sil = document.createElement('span');
          sil.className = 'treasure-tile-silhouette';
          sil.textContent = '???';
          thumbWrap.appendChild(sil);
        }

        const info = document.createElement('div');
        info.className = 'treasure-tile-info';

        const nameDiv = document.createElement('div');
        nameDiv.className = 'treasure-tile-name';
        nameDiv.textContent = isDiscovered ? relic.name : 'Undiscovered';

        const metaDiv = document.createElement('div');
        metaDiv.className = 'treasure-tile-meta';
        if (isDiscovered) {
          const rankLabel = isMaxed ? 'Rank V MAX' : `Rank ${getRankRoman(rank)}`;
          metaDiv.innerHTML = `<span style="color: ${rarityMeta.color};">${relic.rarity}</span> | ${rankLabel}`;
        } else {
          metaDiv.innerHTML = `<span style="color: ${rarityMeta.color};">${relic.rarity}</span> | Locked`;
        }

        info.appendChild(nameDiv);
        info.appendChild(metaDiv);

        tile.appendChild(thumbWrap);
        tile.appendChild(info);

        tile.addEventListener('click', () => {
          if (isDiscovered) {
            openTreasureInspector(relic.id);
          } else {
            showTreasureLockedHint(`Undiscovered ${relic.rarity} Treasure in ${setDef.name} — found by digging!`);
          }
        });

        grid.appendChild(tile);
      });

      section.appendChild(grid);
      perkListContainer.appendChild(section);
    });
  }


  return {
    closePrestigeModal,
    renderPrestigeLegacyList,
    renderPrestigeModal,
    openPrestigeModal,
    renderPackAuraReportModal,
    closePackAuraModal,
    renderDecorReportModal,
    closeDecorReportModal,
    stopDraftTreasureAnimations,
    triggerPerkDraft,
    closeTreasureInspector,
    renderTreasuresTab
  };
}
