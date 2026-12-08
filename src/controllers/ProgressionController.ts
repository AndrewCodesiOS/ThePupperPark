import {
  BONE_VAULT_MAX_LEVEL,
  getBoneVaultUpgradeCost,
  getPrestigeExpansionBoneCost,
  getPrestigeExpansionMagicCost,
  scaleMagicReward
} from '../economy';
import {
  CHECKIN_COOLDOWN_MS,
  DailyGoalMetric,
  DailyGoalsState,
  createEmptyDailyGoalsState,
  getDailyGoalsForDate,
  getLocalDateKey,
  getPreviousLocalDateKey
} from '../goals';
import {
  MAX_PARK_SCORE,
  computeWeeklyParkScore,
  createEmptyWeeklyParkScoreState,
  getParkScoreTier,
  getWeekDateKeys,
  integrateHappinessSegment,
  sanitizeWeeklyParkScoreState,
  type ParkScoreBeautySnapshot,
  type ParkScoreBreakdown,
  type ParkScoreTierId,
  type WeeklyParkScoreState
} from '../parkScore';
import {
  ParkExpansionCutscene,
  type ExpansionCutsceneCallbacks
} from '../render/expansionCutscene';
import {
  ParkPrestigeCutscene,
  type PrestigeCutsceneCallbacks
} from '../render/prestigeCutscene';
import { resolveMonotonicDateKey } from '../saveSanitizer';
import { DogEntity } from '../sim/dogEntity';
import { FloatingTextIcon, ParticleItem } from '../sim/simTypes';
import {
  DAY_SLEEP_COOLDOWN_MIN_SEC,
  GameState,
  HAPPINESS_BASE_FLOOR,
  countPurchasedUniqueDecorTypes
} from '../state/gameState';
import { boneInlineHtml, magicInlineHtml, setHtmlIfChanged } from '../uiIcons';
import { GameAudioController } from './GameAudioController';
import { TileRippleItem } from './GameRendering';
import {
  MANOR_DAILY_OFFERINGS
} from './parkConfig';

export interface ProgressionControllerDeps {
  getState: () => GameState;
  getDogs: () => DogEntity[];
  getParticles: () => ParticleItem[];
  getTileRipples: () => TileRippleItem[];
  sfx: GameAudioController['sfx'];
  initAudio: () => void;
  getScreenPan: (x: number) => number;
  getGridSize: () => number;
  getScale: () => number;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  getCenteredTilePos: (gx: number, gy: number) => { x: number; y: number };
  getCameraState: () => { cameraAngle: number; userZoom: number };
  setCameraState: (next: { cameraAngle?: number; userZoom?: number; cameraVelocity?: number }) => void;
  setCutsceneShake: (x: number, y: number) => void;
  hasGrandDoghousePlaced: () => boolean;
  getCurrentPrestigeBonus: () => number;
  getUntreatedPackBonesPerMin: () => number;
  getCozyFloor: () => number;
  getPackHappinessCap: () => number;
  spendRegularBones: (cost: number) => void;
  addMagicBones: (rawAmount: number, fromDigOrTap?: boolean) => number;
  addFloatingText: (
    x: number,
    y: number,
    text: string,
    color?: string,
    align?: CanvasTextAlign,
    icon?: FloatingTextIcon
  ) => void;
  pushOutsideAllObstacles: (gx: number, gy: number, pad?: number) => { gx: number; gy: number };
  rebuildTileDetails: () => void;
  invalidateNavCache: () => void;
  resize: (force?: boolean) => void;
  closeMenu: () => void;
  closeWeatherPopover: () => void;
  closeMoodPopover: () => void;
  closeParkScorePopover: () => void;
  cancelDecorPlacement: () => void;
  stopDecorMoveMode: () => void;
  stopTilePaintMode: () => void;
  resetCanvasGestureState: (zeroVelocity?: boolean) => void;
  refreshParkScoreHUD: (nowMs?: number, animatePop?: boolean) => void;
  updateUI: (forceFull?: boolean) => void;
  saveGame: () => void;
  requestSave: () => void;
}

export function createProgressionController(deps: ProgressionControllerDeps) {
  const {
    getState,
    getDogs,
    getParticles,
    getTileRipples,
    sfx,
    initAudio,
    getScreenPan,
    getGridSize,
    getScale,
    gridToScreen,
    getCenteredTilePos,
    getCameraState,
    setCameraState,
    setCutsceneShake,
    hasGrandDoghousePlaced,
    getCurrentPrestigeBonus,
    getUntreatedPackBonesPerMin,
    getCozyFloor,
    getPackHappinessCap,
    spendRegularBones,
    addMagicBones,
    addFloatingText,
    pushOutsideAllObstacles,
    rebuildTileDetails,
    invalidateNavCache,
    resize,
    closeMenu,
    closeWeatherPopover,
    closeMoodPopover,
    closeParkScorePopover,
    cancelDecorPlacement,
    stopDecorMoveMode,
    stopTilePaintMode,
    resetCanvasGestureState,
    refreshParkScoreHUD,
    updateUI,
    saveGame,
    requestSave
  } = deps;

  const expansionCutscene = new ParkExpansionCutscene();
  const prestigeCutscene = new ParkPrestigeCutscene();
  let pendingPrestigeCommit: (() => void) | null = null;

  function isAnyCutsceneActive(): boolean {
    return expansionCutscene.isActive() || prestigeCutscene.isActive();
  }

  function getEffectiveTodayDateKey(nowMs: number = Date.now()): string {
    const state = getState();
    const resolved = resolveMonotonicDateKey(getLocalDateKey(nowMs), state.highestSeenDateKey);
    state.highestSeenDateKey = resolved.highestSeenDateKey;
    return resolved.effectiveDateKey;
  }

  function ensureCurrentDailyGoals(nowMs: number = Date.now()): DailyGoalsState {
    const state = getState();
    const todayKey = getEffectiveTodayDateKey(nowMs);
    if (!state.dailyGoals || typeof state.dailyGoals !== 'object' || state.dailyGoals.dateKey !== todayKey) {
      const bpmSnapshot =
        Array.isArray(state.roster) && state.roster.length > 0
          ? Math.max(0, Math.round(getUntreatedPackBonesPerMin()))
          : undefined;
      state.dailyGoals = createEmptyDailyGoalsState(todayKey, bpmSnapshot);
      if (state.packHappiness >= 70) {
        state.dailyGoals.progress.joyfulReached = 1;
      }
    } else {
      if (!state.dailyGoals.progress || typeof state.dailyGoals.progress !== 'object') {
        state.dailyGoals.progress = {};
      }
      if (!state.dailyGoals.claimed || typeof state.dailyGoals.claimed !== 'object') {
        state.dailyGoals.claimed = {};
      }
      state.dailyGoals.bonusClaimed = Boolean(state.dailyGoals.bonusClaimed);
      if (typeof state.dailyGoals.lastCheckInAt !== 'number' || !Number.isFinite(state.dailyGoals.lastCheckInAt)) {
        state.dailyGoals.lastCheckInAt = 0;
      }
      if (
        (typeof state.dailyGoals.bonesPerMinSnapshot !== 'number' ||
          !Number.isFinite(state.dailyGoals.bonesPerMinSnapshot) ||
          state.dailyGoals.bonesPerMinSnapshot < 0) &&
        Array.isArray(state.roster) &&
        state.roster.length > 0
      ) {
        const alreadyStartedBones =
          (Number(state.dailyGoals.progress.bonesEarned) || 0) > 0 ||
          Boolean(state.dailyGoals.claimed.daily_bones_1500) ||
          Boolean(state.dailyGoals.claimed.daily_bones_5000);
        state.dailyGoals.bonesPerMinSnapshot = alreadyStartedBones
          ? 0
          : Math.max(0, Math.round(getUntreatedPackBonesPerMin()));
      }
    }
    return state.dailyGoals;
  }

  function recordDailyProgress(metric: DailyGoalMetric, amount: number, isMaxValue = false): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const dg = ensureCurrentDailyGoals();
    const prev = Number(dg.progress[metric]) || 0;
    dg.progress[metric] = isMaxValue ? Math.max(prev, amount) : prev + amount;
    syncDailyGoalsToWeeklyParkScore();
  }

  function recordCheckInIfEligible(nowMs: number = Date.now()): boolean {
    const state = getState();
    const dg = ensureCurrentDailyGoals(nowMs);
    const todayKey = dg.dateKey;
    const prevCheckIns = Math.max(0, Math.floor(Number(dg.progress.checkIns) || 0));
    const lastAt = Number(dg.lastCheckInAt) || 0;
    const isFirstToday = prevCheckIns === 0;
    const isCooldownElapsed = lastAt > 0 && nowMs - lastAt >= CHECKIN_COOLDOWN_MS;
    if (!isFirstToday && !isCooldownElapsed) {
      return false;
    }

    if (isFirstToday && state.lastCheckInDateKey !== todayKey) {
      const yesterdayKey = getPreviousLocalDateKey(nowMs);
      if (state.lastCheckInDateKey === yesterdayKey) {
        state.checkInStreak = Math.max(1, (Number(state.checkInStreak) || 0) + 1);
      } else {
        state.checkInStreak = 1;
      }
      state.bestCheckInStreak = Math.max(Number(state.bestCheckInStreak) || 0, state.checkInStreak);
      state.totalCheckInDays = Math.max(Number(state.totalCheckInDays) || 0, 0) + 1;
      state.lastCheckInDateKey = todayKey;
    }

    dg.progress.checkIns = prevCheckIns + 1;
    dg.lastCheckInAt = nowMs;
    state.totalCheckInsCount = Math.max(0, Number(state.totalCheckInsCount) || 0) + 1;
    syncTodayCheckInToWeeklyParkScore(nowMs);
    syncDailyGoalsToWeeklyParkScore(nowMs);
    refreshParkScoreHUD(nowMs, true);
    return true;
  }

  function getParkBeautySnapshot(): ParkScoreBeautySnapshot {
    const state = getState();
    const placedList = Array.isArray(state.placedDecorations) ? state.placedDecorations : [];
    const uniqueDecorTypes = countPurchasedUniqueDecorTypes(placedList);
    let hasGrandManor = false;
    let hasPineTree = false;
    for (const item of placedList) {
      if (!item || typeof item.type !== 'string') continue;
      if (item.type === 'doghouseManor') {
        hasGrandManor = true;
      } else if (item.type === 'pineTree') {
        hasPineTree = true;
      }
    }
    const customTileStyleSet = new Set<string>();
    let customTileCount = 0;
    if (state.tileMap && typeof state.tileMap === 'object') {
      for (const tileType of Object.values(state.tileMap)) {
        if (typeof tileType === 'string' && (tileType as string) !== 'grass') {
          customTileStyleSet.add(tileType);
          customTileCount += 1;
        }
      }
    }
    return {
      uniqueDecorTypes,
      customTileStyles: customTileStyleSet.size,
      customTileCount,
      hasGrandManor,
      christmasLightsLit: Boolean(
        state.doghouseChristmasLightsUnlocked &&
          (state.doghouseChristmasLightsOn || (state.pineTreeChristmasLightsOn && hasPineTree))
      ),
      parkExpanded: Boolean(state.parkExpanded)
    };
  }

  function applyParkScoreHappinessSegment(startMs: number, endMs: number, avgHappiness: number): boolean {
    const state = getState();
    const beauty = getParkBeautySnapshot();
    const ws = sanitizeWeeklyParkScoreState(state.weeklyParkScore, startMs, beauty);
    const currentBest = {
      highestParkScore: Math.max(0, Math.min(MAX_PARK_SCORE, Math.round(Number(state.highestParkScore) || 0))),
      highestParkScoreTier: (state.highestParkScoreTier || getParkScoreTier(Number(state.highestParkScore) || 0).id) as ParkScoreTierId,
      highestParkScoreWeekKey: typeof state.highestParkScoreWeekKey === 'string' ? state.highestParkScoreWeekKey : ''
    };
    const res = integrateHappinessSegment(ws, startMs, endMs, avgHappiness, beauty, currentBest);
    state.weeklyParkScore = res.weeklyState;
    state.highestParkScore = res.personalBest.highestParkScore;
    state.highestParkScoreTier = res.personalBest.highestParkScoreTier;
    state.highestParkScoreWeekKey = res.personalBest.highestParkScoreWeekKey;
    return res.rolledOver;
  }

  function ensureCurrentWeeklyParkScore(nowMs: number = Date.now()): WeeklyParkScoreState {
    const state = getState();
    const beauty = getParkBeautySnapshot();
    if (!state.weeklyParkScore || typeof state.weeklyParkScore !== 'object') {
      state.weeklyParkScore = createEmptyWeeklyParkScoreState(nowMs, beauty, null);
    }
    const currentMood = typeof state.packHappiness === 'number' && Number.isFinite(state.packHappiness)
      ? state.packHappiness
      : HAPPINESS_BASE_FLOOR;
    applyParkScoreHappinessSegment(nowMs, nowMs, currentMood);
    return state.weeklyParkScore;
  }

  function syncTodayCheckInToWeeklyParkScore(nowMs: number = Date.now()): void {
    const ws = ensureCurrentWeeklyParkScore(nowMs);
    const dg = ensureCurrentDailyGoals(nowMs);
    const weekDates = new Set(getWeekDateKeys(ws.weekKey));
    if (!weekDates.has(dg.dateKey)) return;
    const todayCheckIns = Math.max(0, Math.floor(Number(dg.progress.checkIns) || 0));
    if (todayCheckIns > 0) {
      const prev = Math.max(0, Math.floor(Number(ws.dailyCheckInCounts[dg.dateKey]) || 0));
      if (todayCheckIns > prev) {
        ws.dailyCheckInCounts[dg.dateKey] = todayCheckIns;
      }
    }
  }

  function syncDailyGoalsToWeeklyParkScore(nowMs: number = Date.now()): void {
    const ws = ensureCurrentWeeklyParkScore(nowMs);
    const dg = ensureCurrentDailyGoals(nowMs);
    const weekDates = new Set(getWeekDateKeys(ws.weekKey));
    if (!weekDates.has(dg.dateKey)) return;
    const dailyList = getDailyGoalsForDate(dg.dateKey, dg.bonesPerMinSnapshot);
    const completedSet = new Set<string>(Array.isArray(ws.completedGoalKeys) ? ws.completedGoalKeys : []);
    let allComplete = dailyList.length > 0;
    let changed = false;
    for (const goal of dailyList) {
      const prog = Math.max(0, Number(dg.progress[goal.metric]) || 0);
      if (prog >= goal.target) {
        const key = `${dg.dateKey}:${goal.id}`;
        if (!completedSet.has(key)) {
          completedSet.add(key);
          changed = true;
        }
      } else {
        allComplete = false;
      }
    }
    if (changed) {
      ws.completedGoalKeys = Array.from(completedSet);
    }
    if (allComplete) {
      const clearSet = new Set<string>(Array.isArray(ws.goalClearDateKeys) ? ws.goalClearDateKeys : []);
      if (!clearSet.has(dg.dateKey)) {
        clearSet.add(dg.dateKey);
        ws.goalClearDateKeys = Array.from(clearSet);
        changed = true;
      }
    }
    if (changed) {
      refreshParkScoreHUD(nowMs, true);
    }
  }

  function recordWeeklyParkCare(kind: 'pet' | 'treat', nowMs: number = Date.now()): void {
    const ws = ensureCurrentWeeklyParkScore(nowMs);
    if (kind === 'pet') {
      ws.petsCount = Math.max(0, Math.floor(Number(ws.petsCount) || 0)) + 1;
    } else {
      ws.treatsCount = Math.max(0, Math.floor(Number(ws.treatsCount) || 0)) + 1;
    }
    refreshParkScoreHUD(nowMs, true);
  }

  function getLiveParkScoreBreakdown(nowMs: number = Date.now()): ParkScoreBreakdown {
    const state = getState();
    const ws = ensureCurrentWeeklyParkScore(nowMs);
    const beauty = getParkBeautySnapshot();
    ws.lastBeautySnapshot = beauty;
    const currentMood = typeof state.packHappiness === 'number' && Number.isFinite(state.packHappiness)
      ? state.packHappiness
      : HAPPINESS_BASE_FLOOR;
    return computeWeeklyParkScore(ws, beauty, currentMood, nowMs);
  }

  function ensureCurrentManorOfferings(nowMs: number = Date.now()): number {
    const state = getState();
    const todayKey = getEffectiveTodayDateKey(nowMs);
    if (state.manorOfferingsDateKey !== todayKey) {
      state.manorOfferingsDateKey = todayKey;
      state.manorOfferingsUsed = 0;
    }
    const used = Math.max(0, Math.min(MANOR_DAILY_OFFERINGS.length, Math.floor(Number(state.manorOfferingsUsed) || 0)));
    state.manorOfferingsUsed = used;
    return used;
  }

  function syncManorOfferingModalUI(): void {
    const state = getState();
    const modal = document.getElementById('manorOfferingModal');
    if (!modal || modal.style.display === 'none') return;
    const hasManor = hasGrandDoghousePlaced() || (state.decorInventory.doghouseManor || 0) > 0;
    if (!hasManor) {
      modal.style.display = 'none';
      return;
    }
    const used = ensureCurrentManorOfferings();
    const maxOfferings = MANOR_DAILY_OFFERINGS.length;

    const statusEl = document.getElementById('manorOfferingModalStatus');
    if (statusEl) {
      statusEl.textContent = used >= maxOfferings
        ? `All ${maxOfferings} daily offerings completed! Return tomorrow for more Magic Bones.`
        : `${used} / ${maxOfferings} offered today | Resets daily`;
    }

    const tiersEl = document.getElementById('manorOfferingModalTiers');
    if (tiersEl) {
      const tiersHtml = MANOR_DAILY_OFFERINGS.map((tier, idx) => {
        const isDone = idx < used;
        const isActive = idx === used;
        const rowClass = isDone
          ? 'manor-offering-tier-row is-done'
          : (isActive ? 'manor-offering-tier-row is-active' : 'manor-offering-tier-row');
        const scaledTierMagic = scaleMagicReward(tier.magic, getCurrentPrestigeBonus());
        const rightContent = isDone
          ? '<span class="manor-offering-tier-badge">Completed</span>'
          : magicInlineHtml(`+${scaledTierMagic.toLocaleString()}`);
        return `
          <div class="${rowClass}">
            <div class="manor-offering-tier-left">
              <span class="manor-offering-tier-label">Offering ${idx + 1}</span>
              <span class="manor-offering-tier-cost">${boneInlineHtml(tier.bones.toLocaleString())}</span>
            </div>
            <div class="manor-offering-tier-reward">${rightContent}</div>
          </div>
        `;
      }).join('');
      setHtmlIfChanged(tiersEl, tiersHtml);
    }

    const balanceEl = document.getElementById('manorOfferingModalBalance');
    if (balanceEl) {
      setHtmlIfChanged(
        balanceEl,
        `<span>Your Bones</span><strong>${boneInlineHtml(Math.floor(state.bones).toLocaleString())}</strong>`
      );
    }

    const btn = document.getElementById('btnManorOfferingModal') as HTMLButtonElement | null;
    const rewardEl = document.getElementById('manorOfferingModalRewardLabel');
    const costEl = document.getElementById('manorOfferingModalCostLabel');
    if (used >= maxOfferings) {
      if (rewardEl) rewardEl.textContent = 'All Offerings Done Today';
      if (costEl) costEl.style.display = 'none';
      if (btn) btn.disabled = true;
    } else {
      const tier = MANOR_DAILY_OFFERINGS[used];
      const scaledMagic = scaleMagicReward(tier.magic, getCurrentPrestigeBonus());
      if (rewardEl) setHtmlIfChanged(rewardEl, `Offer for ${magicInlineHtml(`+${scaledMagic.toLocaleString()}`)}`);
      if (costEl) {
        costEl.style.display = '';
        setHtmlIfChanged(costEl, boneInlineHtml(tier.bones.toLocaleString()));
      }
      if (btn) btn.disabled = state.bones < tier.bones;
    }
  }

  function openManorOfferingModal(): void {
    const state = getState();
    const hasManor = hasGrandDoghousePlaced() || (state.decorInventory.doghouseManor || 0) > 0;
    if (!hasManor) return;
    const modal = document.getElementById('manorOfferingModal');
    if (!modal) return;
    modal.style.display = 'flex';
    syncManorOfferingModalUI();
  }

  function closeManorOfferingModal(): void {
    const modal = document.getElementById('manorOfferingModal');
    if (modal) modal.style.display = 'none';
  }

  function performManorOffering(): void {
    const state = getState();
    initAudio();
    const hasManor = hasGrandDoghousePlaced() || (state.decorInventory.doghouseManor || 0) > 0;
    if (!hasManor) return;
    const used = ensureCurrentManorOfferings();
    if (used >= MANOR_DAILY_OFFERINGS.length) return;
    const tier = MANOR_DAILY_OFFERINGS[used];
    if (state.bones < tier.bones) {
      sfx.thud();
      return;
    }

    const scaledMagic = scaleMagicReward(tier.magic, getCurrentPrestigeBonus());
    spendRegularBones(tier.bones);
    addMagicBones(scaledMagic, false);
    state.manorOfferingsUsed = used + 1;
    sfx.shiny();

    if (hasGrandDoghousePlaced()) {
      const particles = getParticles();
      const manorCenter = gridToScreen(1.0, 1.0);
      const s = getScale();
      for (let i = 0; i < 14; i++) {
        const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.2;
        const spd = 26 + Math.random() * 40;
        particles.push({
          x: manorCenter.x,
          y: manorCenter.y - 24 * s,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 22,
          life: 0.7 + Math.random() * 0.3,
          maxLife: 1.0,
          color: i % 2 === 0 ? '#a29bfe' : '#ffeaa7',
          size: 2.5 + Math.random() * 1.8
        });
      }
      addFloatingText(manorCenter.x, manorCenter.y - 62 * s, `+${scaledMagic} Offering!`, '#ffeaa7', 'center', 'magic');
    }

    updateUI();
    saveGame();
  }

  const expansionCutsceneOverlayEl = document.getElementById('expansionCutsceneOverlay');
  const cutsceneStarCrestEl = document.getElementById('cutsceneStarCrest');
  const cutsceneEyebrowEl = document.getElementById('cutsceneEyebrow');
  const cutsceneTitleEl = document.getElementById('cutsceneTitle');
  const cutsceneBenefitsEl = document.getElementById('cutsceneBenefits');
  const cutsceneCaptionEl = document.getElementById('cutsceneCaption');
  const btnSkipCutsceneEl = document.getElementById('btnSkipCutscene');

  const expansionCutsceneCallbacks: ExpansionCutsceneCallbacks = {
    onTileStart: tile => {
      const particles = getParticles();
      const pos = getCenteredTilePos(tile.gx, tile.gy);
      if (tile.gx === 7) {
        sfx.expansionTilePop(tile.waveIndex, getScreenPan(pos.x));
      }
      const scale = getScale();
      const sparkCount = tile.isKeystone ? 10 : 4;
      for (let s = 0; s < sparkCount; s++) {
        particles.push({
          x: pos.x + (Math.random() - 0.5) * 28 * scale,
          y: pos.y + (20 + Math.random() * 24) * scale,
          vx: (Math.random() - 0.5) * 42,
          vy: -(48 + Math.random() * 58),
          life: 0.55 + Math.random() * 0.35,
          maxLife: 0.9,
          color: tile.isKeystone ? '#ffeaa7' : s % 2 === 0 ? '#55efc4' : '#ffeaa7',
          size: (tile.isKeystone ? 3.2 : 2.3) * Math.max(0.75, scale)
        });
      }
    },
    onTileLand: tile => {
      const particles = getParticles();
      const tileRipples = getTileRipples();
      const pos = getCenteredTilePos(tile.gx, tile.gy);
      const scale = getScale();
      tileRipples.push({
        gx: tile.gx,
        gy: tile.gy,
        age: 0,
        duration: tile.isKeystone ? 0.85 : 0.55,
        color: tile.isKeystone ? '#ffeaa7' : tile.gx === 7 ? '#ffeaa7' : '#55efc4'
      });
      const puffCount = tile.isKeystone ? 16 : 5;
      for (let p = 0; p < puffCount; p++) {
        const ang = (Math.PI * 2 * p) / puffCount + Math.random() * 0.35;
        const spd = (tile.isKeystone ? 42 : 22) + Math.random() * (tile.isKeystone ? 64 : 32);
        particles.push({
          x: pos.x + Math.cos(ang) * 8 * scale,
          y: pos.y + Math.sin(ang) * 4 * scale,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.55 - (tile.isKeystone ? 56 : 32),
          life: 0.45 + Math.random() * 0.32,
          maxLife: 0.77,
          color: p % 3 === 0 ? '#ffeaa7' : p % 3 === 1 ? '#55efc4' : '#c8e6c9',
          size: (tile.isKeystone ? 3.4 : 2.2) * Math.max(0.75, scale)
        });
      }
    },
    onCelebrationStart: () => {
      const particles = getParticles();
      const dogs = getDogs();
      sfx.expansionFanfare();
      if (expansionCutsceneOverlayEl) {
        expansionCutsceneOverlayEl.classList.add('is-celebrating');
      }
      if (cutsceneCaptionEl) {
        cutsceneCaptionEl.textContent = '8×8 Park Unlocked!';
      }

      const center = gridToScreen(4, 4);
      particles.push({
        x: center.x,
        y: center.y,
        vx: 0,
        vy: 0,
        life: 0.95,
        maxLife: 0.95,
        color: '#ffd700',
        size: 6,
        isRing: true
      });

      const exploreTargets = [
        { gx: 7.45, gy: 6.45 },
        { gx: 6.45, gy: 7.45 },
        { gx: 7.45, gy: 7.45 },
        { gx: 7.45, gy: 4.5 },
        { gx: 4.5, gy: 7.45 },
        { gx: 7.45, gy: 2.5 },
        { gx: 2.5, gy: 7.45 },
        { gx: 7.45, gy: 5.5 }
      ];
      dogs.forEach((dog, idx) => {
        dog.petBounce = 0.55;
        const dp = gridToScreen(dog.gx, dog.gy);
        particles.push({
          x: dp.x + (Math.random() - 0.5) * 14,
          y: dp.y - 24 * getScale(),
          vx: (Math.random() - 0.5) * 16,
          vy: -26 - Math.random() * 14,
          life: 1.05,
          maxLife: 1.05,
          color: idx % 2 === 0 ? '#ff9ff3' : '#ffeaa7',
          size: 5.2,
          isHeart: true
        });
        if (idx < 3) {
          window.setTimeout(() => {
            if (!getDogs().includes(dog)) return;
            dog.barkCooldown = 0;
            dog.triggerBark();
          }, idx * 240);
        }
        const target = exploreTargets[idx % exploreTargets.length];
        if (target) {
          dog.cancelSlide();
          dog.cancelDrink();
          dog.cancelSwim();
          dog.cancelEat();
          dog.onReachToy = null;
          dog.digOnArrival = false;
          const safe = pushOutsideAllObstacles(target.gx, target.gy, 0.12);
          dog.setWalkTarget(safe.gx, safe.gy);
          dog.state = 'WALK';
        }
      });
    },
    onOutroStart: () => {
      if (expansionCutsceneOverlayEl) {
        expansionCutsceneOverlayEl.classList.add('is-outro');
      }
      document.body.classList.remove('is-cutscene-active');
    },
    onFinish: () => {
      const state = getState();
      const cam = getCameraState();
      setCutsceneShake(0, 0);
      document.body.classList.remove('is-cutscene-active');
      if (expansionCutsceneOverlayEl) {
        expansionCutsceneOverlayEl.classList.remove('is-active', 'is-celebrating', 'is-outro', 'is-prestige-mode');
        expansionCutsceneOverlayEl.setAttribute('aria-hidden', 'true');
      }
      state.cameraAngle = cam.cameraAngle;
      state.zoomLevel = cam.userZoom;
      updateUI();
      requestSave();
    }
  };

  const prestigeCutsceneCallbacks: PrestigeCutsceneCallbacks = {
    onApexStart: () => {
      sfx.prestigeApex();
      if (cutsceneCaptionEl) {
        cutsceneCaptionEl.textContent = 'Ascending to a Star Park…';
      }
    },
    onApexCommit: () => {
      const commitFn = pendingPrestigeCommit;
      pendingPrestigeCommit = null;
      if (commitFn) {
        commitFn();
      }
    },
    onRebirthStart: () => {
      const particles = getParticles();
      const dogs = getDogs();
      sfx.prestigeFanfare();
      if (expansionCutsceneOverlayEl) {
        expansionCutsceneOverlayEl.classList.add('is-celebrating');
      }
      if (cutsceneCaptionEl) {
        cutsceneCaptionEl.textContent = prestigeCutscene.getIsPreview()
          ? 'Star Park Preview'
          : `Welcome to ★ ${prestigeCutscene.getTargetRank()} Star Park!`;
      }

      const center = gridToScreen(getGridSize() / 2, getGridSize() / 2);
      for (let i = 0; i < 28; i++) {
        const ang = (Math.PI * 2 * i) / 28 + Math.random() * 0.2;
        const spd = 48 + Math.random() * 98;
        particles.push({
          x: center.x,
          y: center.y - 12 * getScale(),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.65 - 38,
          life: 0.85 + Math.random() * 0.45,
          maxLife: 1.3,
          color: i % 3 === 0 ? '#ffeaa7' : i % 3 === 1 ? '#7efce0' : '#a29bfe',
          size: 3.0 + Math.random() * 2.2
        });
      }

      dogs.forEach((dog, idx) => {
        dog.petBounce = 0.65;
        const dp = gridToScreen(dog.gx, dog.gy);
        particles.push({
          x: dp.x + (Math.random() - 0.5) * 12,
          y: dp.y - 26 * getScale(),
          vx: (Math.random() - 0.5) * 14,
          vy: -28 - Math.random() * 14,
          life: 1.15,
          maxLife: 1.15,
          color: idx % 2 === 0 ? '#ffeaa7' : '#ff9ff3',
          size: 5.4,
          isHeart: true
        });
        if (idx < 3) {
          window.setTimeout(() => {
            if (!getDogs().includes(dog)) return;
            dog.barkCooldown = 0;
            dog.triggerBark();
          }, idx * 240);
        }
      });
    },
    onOutroStart: () => {
      if (expansionCutsceneOverlayEl) {
        expansionCutsceneOverlayEl.classList.add('is-outro');
      }
      document.body.classList.remove('is-cutscene-active');
    },
    onFinish: () => {
      const state = getState();
      const cam = getCameraState();
      const commitFn = pendingPrestigeCommit;
      pendingPrestigeCommit = null;
      if (commitFn) {
        commitFn();
      }
      setCutsceneShake(0, 0);
      document.body.classList.remove('is-cutscene-active');
      if (expansionCutsceneOverlayEl) {
        expansionCutsceneOverlayEl.classList.remove('is-active', 'is-celebrating', 'is-outro', 'is-prestige-mode');
        expansionCutsceneOverlayEl.setAttribute('aria-hidden', 'true');
      }
      state.cameraAngle = cam.cameraAngle;
      state.zoomLevel = cam.userZoom;
      updateUI();
      requestSave();
    }
  };

  function skipActiveCutscene(): void {
    if (expansionCutscene.isActive()) {
      sfx.uiClick();
      setCameraState({ cameraAngle: 0, userZoom: 1 });
      expansionCutscene.skip(expansionCutsceneCallbacks);
      return;
    }
    if (prestigeCutscene.isActive()) {
      sfx.uiClick();
      setCameraState({ cameraAngle: 0, userZoom: 1 });
      prestigeCutscene.skip(prestigeCutsceneCallbacks);
    }
  }

  function startParkExpansionCutscene(isReplay: boolean): void {
    if (isAnyCutsceneActive()) return;
    const state = getState();
    const dogs = getDogs();
    const cam = getCameraState();
    closeMenu();
    closeWeatherPopover();
    closeMoodPopover();
    closeParkScorePopover();
    cancelDecorPlacement();
    stopDecorMoveMode();
    stopTilePaintMode();
    resetCanvasGestureState(true);
    setCameraState({ cameraVelocity: 0 });

    dogs.forEach(dog => {
      if (dog.state === 'SLEEP') {
        dog.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * 20;
        dog.state = 'IDLE';
      }
      if (dog.isNightSleep) {
        dog.isNightSleep = false;
        dog.nightSleepUntilMs = 0;
      }
      if (dog.gx >= 6.75 || dog.gy >= 6.75) {
        const inward = pushOutsideAllObstacles(
          Math.min(6.35, dog.gx),
          Math.min(6.35, dog.gy),
          0.12
        );
        dog.gx = inward.gx;
        dog.gy = inward.gy;
        dog.setWalkTarget(inward.gx, inward.gy);
      }
      dog.petBounce = 0.28;
    });

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const parkDisplayName =
      typeof state.parkName === 'string' && state.parkName.trim().length > 0
        ? state.parkName.trim()
        : 'PupperPark';

    if (cutsceneEyebrowEl) {
      cutsceneEyebrowEl.textContent = isReplay ? 'Park Expansion Replay' : 'Park Expanded';
    }
    if (cutsceneTitleEl) {
      cutsceneTitleEl.textContent = parkDisplayName;
    }
    if (cutsceneBenefitsEl) {
      cutsceneBenefitsEl.textContent = '64 Tiles · 8 Active Pups · +15% Walk Speed · +12 Cozy Floor';
    }
    if (cutsceneCaptionEl) {
      cutsceneCaptionEl.textContent = 'New ground is rising…';
    }

    document.body.classList.add('is-cutscene-active');
    if (expansionCutsceneOverlayEl) {
      expansionCutsceneOverlayEl.classList.remove('is-celebrating', 'is-outro', 'is-prestige-mode');
      expansionCutsceneOverlayEl.setAttribute('aria-hidden', 'false');
      void expansionCutsceneOverlayEl.offsetWidth;
      expansionCutsceneOverlayEl.classList.add('is-active');
    }

    expansionCutscene.start({
      startAngle: cam.cameraAngle,
      startZoom: cam.userZoom,
      targetAngle: 0,
      targetZoom: 1,
      reducedMotion,
      isReplay,
      parkName: parkDisplayName
    });
    sfx.expansionBuild();
  }

  function startParkPrestigeCutscene(opts: {
    isPreview: boolean;
    targetRank: number;
    boneMult: number;
    magicMult: number;
    boneCapLabel: string;
    shinyBoost: number;
    carriedShiniesCount: number;
    commitPrestige?: () => void;
  }): void {
    if (isAnyCutsceneActive()) return;
    const state = getState();
    const dogs = getDogs();
    const cam = getCameraState();
    closeMenu();
    closeWeatherPopover();
    closeMoodPopover();
    closeParkScorePopover();
    cancelDecorPlacement();
    stopDecorMoveMode();
    stopTilePaintMode();
    resetCanvasGestureState(true);
    setCameraState({ cameraVelocity: 0 });

    pendingPrestigeCommit = opts.commitPrestige || null;

    dogs.forEach(dog => {
      if (dog.state === 'SLEEP') {
        dog.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * 20;
        dog.state = 'IDLE';
      }
      if (dog.isNightSleep) {
        dog.isNightSleep = false;
        dog.nightSleepUntilMs = 0;
      }
      dog.petBounce = 0.34;
    });

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const parkDisplayName =
      typeof state.parkName === 'string' && state.parkName.trim().length > 0
        ? state.parkName.trim()
        : 'PupperPark';

    if (cutsceneStarCrestEl) {
      cutsceneStarCrestEl.textContent = `★ Rank ${opts.targetRank}`;
    }
    if (cutsceneEyebrowEl) {
      cutsceneEyebrowEl.textContent = opts.isPreview ? 'Star Park Cutscene' : 'Star Park Ascended';
    }
    if (cutsceneTitleEl) {
      cutsceneTitleEl.textContent = parkDisplayName;
    }
    if (cutsceneBenefitsEl) {
      const benefitParts = [
        `${opts.boneMult.toFixed(2)}× Bones`,
        `${opts.magicMult.toFixed(2)}× Magic`,
        `${opts.boneCapLabel} Cap`,
        `${opts.shinyBoost.toFixed(2)}× Shiny`
      ];
      if (!opts.isPreview && opts.carriedShiniesCount > 0) {
        benefitParts.push(
          opts.carriedShiniesCount === 1
            ? '1 Shiny Carried'
            : `${opts.carriedShiniesCount} Shinies Carried`
        );
      }
      cutsceneBenefitsEl.textContent = benefitParts.join(' · ');
    }
    if (cutsceneCaptionEl) {
      cutsceneCaptionEl.textContent = 'Gathering your park’s legacy…';
    }

    document.body.classList.add('is-cutscene-active');
    if (expansionCutsceneOverlayEl) {
      expansionCutsceneOverlayEl.classList.remove('is-celebrating', 'is-outro');
      expansionCutsceneOverlayEl.classList.add('is-prestige-mode');
      expansionCutsceneOverlayEl.setAttribute('aria-hidden', 'false');
      void expansionCutsceneOverlayEl.offsetWidth;
      expansionCutsceneOverlayEl.classList.add('is-active');
    }

    prestigeCutscene.start({
      startAngle: cam.cameraAngle,
      startZoom: cam.userZoom,
      targetAngle: 0,
      targetZoom: 1,
      reducedMotion,
      isPreview: opts.isPreview,
      parkName: parkDisplayName,
      targetRank: opts.targetRank,
      boneMult: opts.boneMult,
      magicMult: opts.magicMult,
      boneCapLabel: opts.boneCapLabel,
      shinyBoost: opts.shinyBoost,
      carriedShiniesCount: opts.carriedShiniesCount
    });
    sfx.prestigeAscend();
  }

  const flushPendingPrestigeOnLeave = (): void => {
    const commitFn = pendingPrestigeCommit;
    pendingPrestigeCommit = null;
    if (commitFn) {
      commitFn();
    }
  };

  function bindUI(): void {
    document.getElementById('btnManorOffering')?.addEventListener('click', performManorOffering);
    document.getElementById('btnManorOfferingModal')?.addEventListener('click', performManorOffering);
    document.getElementById('btnCloseManorOffering')?.addEventListener('click', () => {
      closeManorOfferingModal();
    });
    document.getElementById('manorOfferingModal')?.addEventListener('click', (e: MouseEvent) => {
      if (e.target === e.currentTarget) {
        closeManorOfferingModal();
      }
    });

    window.addEventListener('pagehide', flushPendingPrestigeOnLeave);
    window.addEventListener('beforeunload', flushPendingPrestigeOnLeave);

    btnSkipCutsceneEl?.addEventListener('click', () => {
      skipActiveCutscene();
    });

    document.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isAnyCutsceneActive()) {
        e.preventDefault();
        skipActiveCutscene();
      }
    });

    document.getElementById('btnUpgradeBoneVault')?.addEventListener('click', () => {
      const state = getState();
      initAudio();
      const curLvl = Math.max(0, Math.floor(Number(state.boneVaultLevel) || 0));
      if (curLvl >= BONE_VAULT_MAX_LEVEL) {
        sfx.thud();
        return;
      }
      const cost = getBoneVaultUpgradeCost(curLvl, state.prestigeLevel);
      if (state.bones < cost) {
        sfx.thud();
        return;
      }
      spendRegularBones(cost);
      state.boneVaultLevel = curLvl + 1;
      sfx.upgrade();
      updateUI();
      saveGame();
    });

    document.getElementById('btnExpandPark')?.addEventListener('click', () => {
      const state = getState();
      initAudio();
      if (state.parkExpanded) {
        startParkExpansionCutscene(true);
        return;
      }
      const expBoneCost = getPrestigeExpansionBoneCost(state.prestigeLevel);
      const expMagicCost = getPrestigeExpansionMagicCost(state.prestigeLevel);
      if (state.bones < expBoneCost || state.magicBones < expMagicCost) {
        sfx.thud();
        return;
      }

      spendRegularBones(expBoneCost);
      state.magicBones = Math.max(0, state.magicBones - expMagicCost);
      state.parkExpanded = true;
      state.packHappiness = Math.max(getCozyFloor(), Math.min(getPackHappinessCap(), state.packHappiness || getCozyFloor()));

      cancelDecorPlacement();
      stopDecorMoveMode();
      stopTilePaintMode();
      rebuildTileDetails();
      invalidateNavCache();
      resize(true);

      updateUI();
      saveGame();
      startParkExpansionCutscene(false);
    });
  }

  return {
    expansionCutscene,
    prestigeCutscene,
    expansionCutsceneCallbacks,
    prestigeCutsceneCallbacks,
    isAnyCutsceneActive,
    skipActiveCutscene,
    startParkExpansionCutscene,
    startParkPrestigeCutscene,
    getEffectiveTodayDateKey,
    ensureCurrentDailyGoals,
    recordDailyProgress,
    recordCheckInIfEligible,
    getParkBeautySnapshot,
    applyParkScoreHappinessSegment,
    ensureCurrentWeeklyParkScore,
    syncTodayCheckInToWeeklyParkScore,
    syncDailyGoalsToWeeklyParkScore,
    recordWeeklyParkCare,
    getLiveParkScoreBreakdown,
    ensureCurrentManorOfferings,
    syncManorOfferingModalUI,
    openManorOfferingModal,
    closeManorOfferingModal,
    performManorOffering,
    bindUI
  };
}

export type ProgressionController = ReturnType<typeof createProgressionController>;
