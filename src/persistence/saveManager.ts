import { PupperParkAudioEngine, PupperParkSfx, normalizeSfxVolume } from "../audioEngine";
import { BREED_BY_KEY, BREED_ECONOMY_VERSION } from "../breeds";
import {
  BASE_OFFLINE_MAGIC_FACTOR,
  BONE_VAULT_MAX_LEVEL,
  DECOR_UPGRADE_MAX_TIER,
  UPGRADEABLE_DECOR_TYPES,
  normalizePrestigeLevel,
  scaleMagicReward
} from "../economy";
import { DailyGoalsState, createEmptyDailyGoalsState, getLocalDateKey } from "../goals";
import { buildOfflineTimelineSlices } from "../offlineSim";
import { PackAuraContext, PackTraitBonuses } from "../packAuras";
import { sanitizePackPresets } from "../packPresets";
import { sanitizeParkPresets } from "../parkPresets";
import {
  MAX_PARK_SCORE,
  ParkScoreBeautySnapshot,
  ParkScoreTierId,
  getParkScoreTier,
  sanitizeWeeklyParkScoreState
} from "../parkScore";
import { getTimeOfDayInfo } from "../render/skyWeatherRenderer";
import {
  CORRUPT_SAVE_BACKUP_KEY,
  SAVE_STORAGE_KEY,
  clampFutureUntilTimestamp,
  clampPastTimestamp,
  extractImportSaveCandidate,
  isValidDateKey,
  quarantineCorruptSave,
  readQuarantinedCorruptSave,
  resolveMonotonicDateKey,
  safeParseSaveJson,
  sanitizeCoreSaveFields,
  sanitizeDisplayName,
  sanitizeFiniteNonNegative,
  sanitizeRosterLevel
} from "../saveSanitizer";
import { DogEntity } from "../sim/dogEntity";
import { ParkNavigation } from "../sim/parkNavigation";
import {
  AWAY_MIN_SECONDS,
  BASE_MAX_DOGS,
  BREED_CONFIG,
  CUSTOM_TILE_STYLES,
  CustomTileStyle,
  DOGHOUSE_TILE,
  DOG_BOX_MAX,
  DecorRotation,
  DecorType,
  EXPANDED_MAX_DOGS,
  GRAND_DOGHOUSE_TILES,
  GameState,
  HAPPINESS_BASE_FLOOR,
  HAPPINESS_CRAVING_MIN_FLOOR,
  MAX_DIG_POWER,
  MAX_DOG_LEVEL,
  MAX_IDLE_MULTIPLIER,
  MAX_SPEED_MULTIPLIER,
  ManorColorUpgradeId,
  MushroomColorId,
  PlacedDecor,
  RosterEntry,
  STARTER_SIGN_TILE,
  STARTER_TREE_TILE,
  StarterPropsState,
  TREASURE_PITY_HARD_CAP,
  TREAT_CRAVING_FLOOR_DROP,
  VALID_TREAT_VARIETIES,
  VALID_WEATHER_IDS,
  WeatherConfig,
  createDefaultStarterProps,
  createEmptyDecorInventory,
  normalizeBreedKey
} from "../state/gameState";
import { renderTreasureCanvasFrame } from "../treasureArt";
import {
  OfflineTreasureResult,
  RARITY_META,
  createSavedPerkRecord,
  getRankRoman,
  rollSingleWeightedTreasure
} from "../treasures";
import { magicInlineHtml, uiIconHtml } from "../uiIcons";
import { WeatherId } from "../weather";
import { isRotatableDecor, isValidDecorColor, normalizeDecorRotation } from "../decorPalettes";

export interface AwayProgressSummary {
  actualEarned: number;
  actualMagicEarned: number;
  bonusMagicEarned?: number;
  estimatedDigs: number;
  foundTreasures: OfflineTreasureResult[];
  moodBefore?: number;
  moodAfter?: number;
  overnightRestSec?: number;
  offlineXpTotal?: number;
  offlineLevelUps?: number;
}

export interface SaveManagerConfig {
  BASE_DIG_POWER: number;
  BASE_IDLE_MULTIPLIER: number;
  BASE_MAGIC_CHANCE: number;
  BASE_SPEED_MULTIPLIER: number;
  DECOR_CONFIG: Record<DecorType, { max: number; [k: string]: unknown }>;
  DECOR_TYPES: DecorType[];
  DEFAULT_PUP_NAMES: string[];
  EXPANDED_PUP_NAMES_100: readonly string[];
  EXPANDED_PUP_NAMES_SET: ReadonlySet<string>;
  FREE_TREAT_COOLDOWN_MS: number;
  FRESH_BALL_DURATION_MS?: number;
  FRESH_BALL_POWER_BONUS: number;
  FRESH_DUCK_DURATION_MS?: number;
  FRESH_DUCK_TREASURE_BONUS: number;
  FRESH_FRISBEE_DURATION_MS?: number;
  FRESH_FRISBEE_SPEED_BONUS: number;
  HAPPINESS_AWAY_FULL_DECAY_HOURS: number;
  HAPPINESS_ECSTATIC_AWAY_FULL_HOURS: number;
  HAPPINESS_FLOOR_RECOVERY_PER_SEC: number;
  HAPPINESS_TREAT_TRICKLE_PER_SEC: number;
  MANOR_DAILY_OFFERINGS: ReadonlyArray<{ bones: number; magic: number }>;
  MAX_USER_ZOOM: number;
  MIN_USER_ZOOM: number;
  MUSHROOM_COLOR_PALETTES: Record<MushroomColorId, unknown>;
  TIMED_TREAT_MAX_STACKS: number;
  TOY_CONFIG: Record<string, { baseCost: number; costMult: number; priceCap: number }>;
  TREAT_CONFIG: Record<string, { baseCost: number; costMult: number; priceCap: number; duration: number; [k: string]: unknown }>;
  TREAT_CRAVING_DECAY_MULT: number;
  TREAT_HUNGRY_AWAY_MS: number;
  TREAT_HUNGRY_DECAY_MULT: number;
  TREAT_SATISFIED_AWAY_MS: number;
}

export interface SaveManagerDeps {
  getState: () => GameState;
  setState: (next: GameState) => void;
  getNav: () => ParkNavigation;
  getDogs: () => DogEntity[];
  getViewport: () => { w: number; h: number };
  getCamera: () => { angle: number; zoom: number };
  setCamera: (angle: number, zoom: number) => void;
  onResetFrameClock: () => void;
  config: SaveManagerConfig;
  canvas: HTMLCanvasElement;
  audioEngine: PupperParkAudioEngine;
  sfx: PupperParkSfx;
  helpModal: HTMLElement | null;
  introModal: HTMLElement | null;
  initAudio: () => void;
  createDog: (
    gx: number,
    gy: number,
    rosterId: string,
    breed: string,
    isShiny: boolean,
    shinyColor: string | null
  ) => DogEntity;
  addMagicBones: (amount: number, countInLifetime?: boolean) => number;
  addRegularBones: (amount: number, countInLifetime?: boolean) => number;
  applyParkScoreHappinessSegment: (startMs: number, endMs: number, avgHappiness: number) => void;
  applyTextScale: (raw: unknown) => 1 | 1.15 | 1.3;
  normalizeTextScale: (raw: unknown) => 1 | 1.15 | 1.3;
  buildShuffledNamePool: (excludeLower?: Set<string>) => string[];
  createRosterEntry: (
    breed: string,
    isShiny?: boolean,
    shinyColor?: string | null,
    customName?: string | null
  ) => RosterEntry;
  generateDefaultName: (breed: string, indexNum: number) => string;
  getActiveParkName: () => string;
  getCozyFloor: (now?: number) => number;
  getCurrentBoneCap: () => number;
  getCurrentPrestigeBonus: () => number;
  getCurrentWeather: () => WeatherConfig;
  getDecorBonuses: () => { awayMoodDecayMult: number; [k: string]: unknown };
  getDecorFootprint: (
    type: DecorType,
    gx: number,
    gy: number,
    rotation?: DecorRotation
  ) => Array<{ gx: number; gy: number }>;
  getEcstaticDecorDecayMult: () => number;
  getEffectiveWeatherConfig: (weatherId: WeatherId) => WeatherConfig;
  getEstimatedPackRates: (overrides?: {
    cupActive?: boolean;
    feastActive?: boolean;
    baconActive?: boolean;
    kongActive?: boolean;
    xpTreatActive?: boolean;
    freeSnapsActive?: boolean;
    digPowerOverride?: number;
    speedMultOverride?: number;
    treasureMultBonus?: number;
    weatherOverride?: WeatherConfig;
    fullMoonOverride?: boolean;
    moodOverride?: number;
    cozyFloorOverride?: number;
  }) => {
    avgBonesPerDig: number;
    bonesPerMin: number;
    magicPerHour: number;
    digsPerMin: number;
    perDogRates: Array<{ id: string; bonesPerMin: number; digsPerMin: number; xpPerMin: number; treasureChance: number }>;
  };
  getGridSize: () => number;
  getMaxDogs: () => number;
  getMaxOfflineSeconds: () => number;
  getOccupiedTileMap: () => Map<string, string>;
  getPackHappinessCap: () => number;
  getPackTraitBonuses: (overrides?: Partial<PackAuraContext>) => PackTraitBonuses;
  getParkBeautySnapshot: () => ParkScoreBeautySnapshot;
  getTotalOfflineRate: (now?: number, freshDuckFrac?: number) => number;
  getWaterBowlPos: () => { gx: number; gy: number };
  getXpNeededForLevel: (level: number) => number;
  grantDogXp: (entry: RosterEntry, xpGain: number) => boolean;
  isEcstaticUnlocked: () => boolean;
  isSplashOverlayOpaque: () => boolean;
  performReset: (startingBones?: number, startingMagicBones?: number, showIntroOnReset?: boolean) => void;
  rebuildCanvasDogsFromRoster: () => void;
  rebuildTileDetails: () => void;
  recordCheckInIfEligible: (nowMs?: number) => boolean;
  recordOwnedBreed: (breedKey: string) => void;
  renderDogsShop: () => void;
  resetPhantomScroll: () => void;
  resize: (force?: boolean) => void;
  rollDogBonusStats: () => { bonusPayout: number; bonusScaling: number; bonusXp: number; rollGrade: string };
  rollStarterShiny: () => { isShiny: boolean; shinyColor: string | null };
  scheduleViewportSettle: () => void;
  syncBreedCountsFromRoster: () => void;
  syncDailyGoalsToWeeklyParkScore: (nowMs?: number) => void;
  syncRootBackgroundColor: () => void;
  syncTodayCheckInToWeeklyParkScore: (nowMs?: number) => void;
  updateAmbientBed: () => void;
  updateUI: () => void;
  refreshGoalBadges: () => void;
  refreshParkScoreHUD: (nowMs?: number, animatePop?: boolean) => void;
  maybeShowWeeklyScoreModal: () => boolean;
  openIntroModal: () => void;
  renderRosterTab: () => void;
  renderTreasuresTab: () => void;
  renderGoalsTab: (force?: boolean) => void;
}

export function createSaveManager(deps: SaveManagerDeps) {
  const {
    BASE_DIG_POWER,
    BASE_IDLE_MULTIPLIER,
    BASE_MAGIC_CHANCE,
    BASE_SPEED_MULTIPLIER,
    DECOR_CONFIG,
    DECOR_TYPES,
    DEFAULT_PUP_NAMES,
    EXPANDED_PUP_NAMES_100,
    EXPANDED_PUP_NAMES_SET,
    FREE_TREAT_COOLDOWN_MS,
    FRESH_BALL_DURATION_MS = 30 * 60 * 1000,
    FRESH_BALL_POWER_BONUS,
    FRESH_DUCK_DURATION_MS = 12 * 60 * 60 * 1000,
    FRESH_DUCK_TREASURE_BONUS,
    FRESH_FRISBEE_DURATION_MS = 30 * 60 * 1000,
    FRESH_FRISBEE_SPEED_BONUS,
    HAPPINESS_AWAY_FULL_DECAY_HOURS,
    HAPPINESS_ECSTATIC_AWAY_FULL_HOURS,
    HAPPINESS_FLOOR_RECOVERY_PER_SEC,
    HAPPINESS_TREAT_TRICKLE_PER_SEC,
    MANOR_DAILY_OFFERINGS,
    MAX_USER_ZOOM,
    MIN_USER_ZOOM,
    MUSHROOM_COLOR_PALETTES,
    TIMED_TREAT_MAX_STACKS,
    TOY_CONFIG,
    TREAT_CONFIG,
    TREAT_CRAVING_DECAY_MULT,
    TREAT_HUNGRY_AWAY_MS,
    TREAT_HUNGRY_DECAY_MULT,
    TREAT_SATISFIED_AWAY_MS
  } = deps.config;

  const {
    canvas,
    audioEngine,
    sfx,
    helpModal,
    introModal,
    initAudio,
    addMagicBones,
    addRegularBones,
    applyParkScoreHappinessSegment,
    applyTextScale,
    normalizeTextScale,
    buildShuffledNamePool,
    createRosterEntry,
    generateDefaultName,
    getActiveParkName,
    getCozyFloor,
    getCurrentBoneCap,
    getCurrentPrestigeBonus,
    getCurrentWeather,
    getDecorBonuses,
    getDecorFootprint,
    getEcstaticDecorDecayMult,
    getEffectiveWeatherConfig,
    getEstimatedPackRates,
    getGridSize,
    getMaxDogs,
    getMaxOfflineSeconds,
    getOccupiedTileMap,
    getPackHappinessCap,
    getPackTraitBonuses,
    getParkBeautySnapshot,
    getTotalOfflineRate,
    getWaterBowlPos,
    getXpNeededForLevel,
    grantDogXp,
    isEcstaticUnlocked,
    isSplashOverlayOpaque,
    performReset,
    rebuildCanvasDogsFromRoster,
    rebuildTileDetails,
    recordCheckInIfEligible,
    recordOwnedBreed,
    renderDogsShop,
    resetPhantomScroll,
    resize,
    rollDogBonusStats,
    rollStarterShiny,
    scheduleViewportSettle,
    syncBreedCountsFromRoster,
    syncDailyGoalsToWeeklyParkScore,
    syncRootBackgroundColor,
    syncTodayCheckInToWeeklyParkScore,
    updateAmbientBed,
    updateUI,
    refreshGoalBadges,
    refreshParkScoreHUD,
    maybeShowWeeklyScoreModal,
    openIntroModal,
    renderRosterTab,
    renderTreasuresTab,
    renderGoalsTab
  } = deps;

  let queuedAwayProgress: AwayProgressSummary | null = null;
  let activeOfflineModalSummary: AwayProgressSummary | null = null;
  let hasLoadedGame = false;
  let loadedFromExistingSave = false;
  let hasSettledInitialReturn = false;
  let isSettlingAwayProgress = false;
  let lastReturnHandledAt = 0;

  function rollOfflineTreasure(): OfflineTreasureResult | null {
    const result = rollSingleWeightedTreasure(deps.getState().perks);
    if (result.kind === 'jackpot') {
      const scaledJackpot = scaleMagicReward(result.magicBones, getCurrentPrestigeBonus());
      addMagicBones(scaledJackpot, false);
      return { ...result, magicBones: scaledJackpot };
    }
    deps.getState().perks.push(createSavedPerkRecord(result.def, result.newRank));
    return result;
  }

  function isModalCurrentlyOpen(modalId: string): boolean {
    const el = document.getElementById(modalId);
    if (!el) return false;
    const styleDisplay = el.style.display;
    if (styleDisplay && styleDisplay !== 'none') return true;
    return window.getComputedStyle(el).display !== 'none';
  }

  function mergeAwayProgressSummary(
    target: AwayProgressSummary,
    incoming: AwayProgressSummary
  ): AwayProgressSummary {
    return {
      actualEarned: target.actualEarned + incoming.actualEarned,
      actualMagicEarned: (target.actualMagicEarned || 0) + (incoming.actualMagicEarned || 0),
      bonusMagicEarned: (target.bonusMagicEarned || 0) + (incoming.bonusMagicEarned || 0),
      estimatedDigs: target.estimatedDigs + incoming.estimatedDigs,
      foundTreasures: [...target.foundTreasures, ...incoming.foundTreasures],
      moodBefore: typeof target.moodBefore === 'number' ? target.moodBefore : incoming.moodBefore,
      moodAfter: typeof incoming.moodAfter === 'number' ? incoming.moodAfter : target.moodAfter,
      overnightRestSec: (target.overnightRestSec || 0) + (incoming.overnightRestSec || 0),
      offlineXpTotal: (target.offlineXpTotal || 0) + (incoming.offlineXpTotal || 0),
      offlineLevelUps: (target.offlineLevelUps || 0) + (incoming.offlineLevelUps || 0)
    };
  }

  function flushQueuedAwayProgressIfReady(): void {
    if (!queuedAwayProgress) return;
    if (deps.getState().isDraftingPerk || isModalCurrentlyOpen('perkModal')) {
      return;
    }
    const pending = queuedAwayProgress;
    queuedAwayProgress = null;
    updateUI();
    if (activeOfflineModalSummary || isModalCurrentlyOpen('offlineModal')) {
      activeOfflineModalSummary = activeOfflineModalSummary
        ? mergeAwayProgressSummary(activeOfflineModalSummary, pending)
        : pending;
      showOfflineModal(activeOfflineModalSummary);
    } else {
      showOfflineModal(pending);
    }
  }

  function settleAwayProgressSinceLastSave(now = Date.now()): boolean {
    if (isSettlingAwayProgress) {
      return false;
    }

    if (typeof deps.getState().lastSaveTime !== 'number' || Number.isNaN(deps.getState().lastSaveTime)) {
      deps.getState().lastSaveTime = now;
      saveGameAt(now);
      return false;
    }

    const rawElapsedSeconds = (now - deps.getState().lastSaveTime) / 1000;
    if (rawElapsedSeconds <= AWAY_MIN_SECONDS) {
      if (now > deps.getState().lastSaveTime) {
        const curMood = typeof deps.getState().packHappiness === 'number' && Number.isFinite(deps.getState().packHappiness)
          ? deps.getState().packHappiness
          : HAPPINESS_BASE_FLOOR;
        applyParkScoreHappinessSegment(deps.getState().lastSaveTime, now, curMood);

        let treatTimersChanged = false;
        const decayShortTreat = (
          timerKey: 'pupCupTimer' | 'feastTimer' | 'baconTimer' | 'kongTimer' | 'xpTreatTimer',
          stackKey: 'pupCupStacks' | 'feastStacks' | 'baconStacks' | 'kongStacks' | 'xpTreatStacks'
        ): void => {
          const cur = Math.max(0, Number(deps.getState()[timerKey]) || 0);
          if (cur > 0) {
            const next = Math.max(0, cur - rawElapsedSeconds);
            deps.getState()[timerKey] = next;
            if (next === 0) deps.getState()[stackKey] = 0;
            treatTimersChanged = true;
          }
        };
        decayShortTreat('pupCupTimer', 'pupCupStacks');
        decayShortTreat('feastTimer', 'feastStacks');
        decayShortTreat('baconTimer', 'baconStacks');
        decayShortTreat('kongTimer', 'kongStacks');
        decayShortTreat('xpTreatTimer', 'xpTreatStacks');

        deps.getState().lastSaveTime = now;
        if (treatTimersChanged) {
          updateUI();
        }
      }
      return false;
    }

    isSettlingAwayProgress = true;
    try {
      const prevSaveTime = deps.getState().lastSaveTime;
      // Advance timestamp immediately so overlapping return events cannot settle the same span twice
      deps.getState().lastSaveTime = now;

      const maxOfflineSec = getMaxOfflineSeconds();
      const effectiveSeconds = Math.min(rawElapsedSeconds, maxOfflineSec);
      const totalAwayMs = Math.max(1, effectiveSeconds * 1000);
      const awayEndMs = prevSaveTime + totalAwayMs;

      // Capture exact historical Fresh Toy expirations & treat timers BEFORE clearing/decaying state
      const origFreshBallUntil = deps.getState().digPower >= MAX_DIG_POWER && Number.isFinite(deps.getState().freshBallUntil) ? deps.getState().freshBallUntil : 0;
      const origFreshFrisbeeUntil = deps.getState().speedMultiplier >= MAX_SPEED_MULTIPLIER && Number.isFinite(deps.getState().freshFrisbeeUntil) ? deps.getState().freshFrisbeeUntil : 0;
      const origFreshDuckUntil = deps.getState().idleMultiplier >= MAX_IDLE_MULTIPLIER && Number.isFinite(deps.getState().freshDuckUntil) ? deps.getState().freshDuckUntil : 0;
      const origTreatRemainingSec = {
        cup: Math.max(0, Number(deps.getState().pupCupTimer) || 0),
        feast: Math.max(0, Number(deps.getState().feastTimer) || 0),
        bacon: Math.max(0, Number(deps.getState().baconTimer) || 0),
        kong: Math.max(0, Number(deps.getState().kongTimer) || 0),
        xp: Math.max(0, Number(deps.getState().xpTreatTimer) || 0)
      };

      const origFreeSnapsUntil =
        typeof deps.getState().lastFreeTreatAt === 'number' && Number.isFinite(deps.getState().lastFreeTreatAt) && deps.getState().lastFreeTreatAt > 0
          ? deps.getState().lastFreeTreatAt + FREE_TREAT_COOLDOWN_MS
          : 0;
      const origLastTreatAt =
        typeof deps.getState().lastTreatAt === 'number' && Number.isFinite(deps.getState().lastTreatAt) && deps.getState().lastTreatAt > 0
          ? deps.getState().lastTreatAt
          : prevSaveTime;

      const packTraits = getPackTraitBonuses();
      const startCozyFloor = getCozyFloor(prevSaveTime);
      const moodCap = getPackHappinessCap();
      const startMinFloor = Math.min(startCozyFloor, HAPPINESS_CRAVING_MIN_FLOOR);
      const currentMood = typeof deps.getState().packHappiness === 'number' && Number.isFinite(deps.getState().packHappiness)
        ? Math.max(startMinFloor, Math.min(moodCap, deps.getState().packHappiness))
        : startCozyFloor;

      // Build exact chronological timeline slices across weather changes, treat timers, Happy Snaps, Fresh Toys & appetite care
      const awayDecorDecayMult = getDecorBonuses().awayMoodDecayMult;
      const baseAwayTreatCare = {
        satisfiedMs: TREAT_SATISFIED_AWAY_MS,
        hungryMs: TREAT_HUNGRY_AWAY_MS,
        hungryDecayMult: TREAT_HUNGRY_DECAY_MULT,
        cravingDecayMult: TREAT_CRAVING_DECAY_MULT,
        cravingFloorDrop: TREAT_CRAVING_FLOOR_DROP,
        minCravingFloor: HAPPINESS_CRAVING_MIN_FLOOR,
        floorRecoveryPerSec: HAPPINESS_FLOOR_RECOVERY_PER_SEC
      };
      const timeline = buildOfflineTimelineSlices({
        startMs: prevSaveTime,
        endMs: awayEndMs,
        initialMood: currentMood,
        moodCap,
        ecstaticUnlocked: isEcstaticUnlocked(),
        moodDecayMult: packTraits.moodDecayMult * awayDecorDecayMult,
        ecstaticDecorDecayMult: getEcstaticDecorDecayMult(),
        ecstaticAwayFullHours: HAPPINESS_ECSTATIC_AWAY_FULL_HOURS,
        awayFullDecayHours: HAPPINESS_AWAY_FULL_DECAY_HOURS,
        treatTricklePerSec: HAPPINESS_TREAT_TRICKLE_PER_SEC,
        treatRemainingSec: origTreatRemainingSec,
        freeSnapsUntil: origFreeSnapsUntil,
        freshBallUntil: origFreshBallUntil,
        freshFrisbeeUntil: origFreshFrisbeeUntil,
        freshDuckUntil: origFreshDuckUntil,
        getCozyFloorAt: (tsMs) => getCozyFloor(tsMs),
        treatCare: {
          ...baseAwayTreatCare,
          lastTreatAtMs: origLastTreatAt
        }
      });

      let totalEarnedBones = 0;
      let totalBaseOfflineMagic = 0;
      let totalEstimatedDigs = 0;
      let totalOfflineRainDigs = 0;
      let totalOfflineSnowDigs = 0;
      let offlineXpTotal = 0;
      let offlineLevelUps = 0;
      let noTreasureProb = 1;
      let totalOfflineTreasureDigs = 0;
      let totalExpectedTreasures = 0;
      let freshDuckTreasureWeightSum = 0;
      let totalSimulatedSec = 0;
      let totalOvernightRestSec = 0;

      const baseDigPower = Math.max(BASE_DIG_POWER, Math.min(MAX_DIG_POWER, Number(deps.getState().digPower) || BASE_DIG_POWER));
      const baseSpeedMult = Math.max(
        BASE_SPEED_MULTIPLIER,
        Math.min(MAX_SPEED_MULTIPLIER, Number(deps.getState().speedMultiplier) || BASE_SPEED_MULTIPLIER)
      );
      const rosterById = new Map(deps.getState().roster.map(entry => [entry.id, entry]));
      const dogXpCarry = new Map<string, number>();
      const dogDigCarry = new Map<string, number>();
      const dogBoneCarry = new Map<string, number>();

      for (const slice of timeline.slices) {
        const segSec = slice.durationSec;
        if (segSec <= 0) continue;
        applyParkScoreHappinessSegment(slice.startMs, slice.endMs, slice.moodMid);
        const segMin = segSec / 60;
        const segHr = segSec / 3600;
        totalSimulatedSec += segSec;
        if (slice.overnightRest) {
          totalOvernightRestSec += segSec;
        }

        if (slice.moodEnd >= 70) {
          deps.getState().everJoyful = true;
        }
        if (slice.moodEnd >= 90 && isEcstaticUnlocked()) {
          deps.getState().everEcstatic = true;
        }
        if (moodCap >= 100 && slice.moodEnd >= 99.5) {
          deps.getState().runMaxHappinessReached = true;
        }

        const segDigPower = baseDigPower + (slice.freshBallActive ? FRESH_BALL_POWER_BONUS : 0);
        const segSpeedMult = slice.freshFrisbeeActive
          ? Math.round((baseSpeedMult + FRESH_FRISBEE_SPEED_BONUS) * 1000) / 1000
          : baseSpeedMult;
        const segOfflineRate = getTotalOfflineRate(slice.midMs, slice.freshDuckActive ? 1 : 0);
        const segWeather = getEffectiveWeatherConfig(slice.weatherId);

        const segRates = getEstimatedPackRates({
          cupActive: slice.cupActive,
          feastActive: slice.feastActive,
          baconActive: slice.baconActive,
          kongActive: slice.kongActive,
          xpTreatActive: slice.xpTreatActive,
          freeSnapsActive: slice.freeSnapsActive,
          digPowerOverride: segDigPower,
          speedMultOverride: segSpeedMult,
          weatherOverride: segWeather,
          fullMoonOverride: slice.fullMoonActive,
          moodOverride: slice.moodMid,
          cozyFloorOverride: slice.cozyFloor
        });

        totalEarnedBones += segRates.bonesPerMin * segMin * segOfflineRate;
        totalBaseOfflineMagic += segRates.magicPerHour * segHr * segOfflineRate * BASE_OFFLINE_MAGIC_FACTOR;
        const segDigs = segRates.digsPerMin * segMin * segOfflineRate;
        totalEstimatedDigs += segDigs;
        if (slice.weatherId === 'rain' || slice.weatherId === 'heavyRain') {
          totalOfflineRainDigs += segDigs;
        } else if (slice.weatherId === 'snow') {
          totalOfflineSnowDigs += segDigs;
        }

        const segFreshDuckTreasureMult = slice.freshDuckActive ? 1 + FRESH_DUCK_TREASURE_BONUS : 1;
        freshDuckTreasureWeightSum += segFreshDuckTreasureMult * segSec;
        const segTreasureDigs = segDigs * 0.5;
        if (segTreasureDigs > 0 && segRates.digsPerMin > 0) {
          const segWeightedTreasureNum = segRates.perDogRates.reduce(
            (sum, r) => sum + r.digsPerMin * r.treasureChance,
            0
          );
          const segAvgTreasurePerDig = segWeightedTreasureNum / segRates.digsPerMin;
          const segPerDigChance = Math.min(0.5, Math.max(0, segAvgTreasurePerDig * segFreshDuckTreasureMult));
          if (segPerDigChance > 0) {
            noTreasureProb *= Math.pow(1 - segPerDigChance, segTreasureDigs);
            totalOfflineTreasureDigs += segTreasureDigs;
            totalExpectedTreasures += segTreasureDigs * segPerDigChance;
          }
        }

        // Apply progressive per-dog Pack Growth, Dig Count, and Dog XP so later slices benefit from leveling up
        for (const dr of segRates.perDogRates) {
          const entry = rosterById.get(dr.id);
          if (!entry) continue;

          const nextDigs = (dogDigCarry.get(dr.id) || 0) + dr.digsPerMin * segMin * segOfflineRate;
          const wholeDigs = Math.floor(nextDigs);
          dogDigCarry.set(dr.id, nextDigs - wholeDigs);
          if (wholeDigs > 0) {
            entry.digsCompleted = (entry.digsCompleted || 0) + wholeDigs;
          }

          const nextBones = (dogBoneCarry.get(dr.id) || 0) + dr.bonesPerMin * segMin * segOfflineRate * 0.25;
          const roundedTenths = Math.floor(nextBones * 10) / 10;
          dogBoneCarry.set(dr.id, nextBones - roundedTenths);
          if (roundedTenths > 0) {
            entry.bonesEarned = Math.round(((entry.bonesEarned || 0) + roundedTenths) * 10) / 10;
          }

          if (entry.level < MAX_DOG_LEVEL) {
            const nextXp = (dogXpCarry.get(dr.id) || 0) + dr.xpPerMin * segMin * segOfflineRate * 0.25;
            const wholeXp = Math.floor(nextXp);
            dogXpCarry.set(dr.id, nextXp - wholeXp);
            if (wholeXp > 0) {
              const prevLvl = entry.level;
              grantDogXp(entry, wholeXp);
              offlineXpTotal += wholeXp;
              if (entry.level > prevLvl) {
                offlineLevelUps += entry.level - prevLvl;
              }
            }
          }
        }
      }

      // If away longer than the offline reward cap, finish evolving Pack Mood & treat-care clock up to `now`
      let nextMood = timeline.endMood;
      let finalLastTreatAt = timeline.endLastTreatAtMs;
      if (now > awayEndMs + 1) {
        const postCap = buildOfflineTimelineSlices({
          startMs: awayEndMs,
          endMs: now,
          initialMood: timeline.endMood,
          moodCap,
          ecstaticUnlocked: isEcstaticUnlocked(),
          moodDecayMult: packTraits.moodDecayMult * awayDecorDecayMult,
          ecstaticDecorDecayMult: getEcstaticDecorDecayMult(),
          ecstaticAwayFullHours: HAPPINESS_ECSTATIC_AWAY_FULL_HOURS,
          awayFullDecayHours: HAPPINESS_AWAY_FULL_DECAY_HOURS,
          treatTricklePerSec: HAPPINESS_TREAT_TRICKLE_PER_SEC,
          treatRemainingSec: {
            cup: Math.max(0, origTreatRemainingSec.cup - effectiveSeconds),
            feast: Math.max(0, origTreatRemainingSec.feast - effectiveSeconds),
            bacon: Math.max(0, origTreatRemainingSec.bacon - effectiveSeconds),
            kong: Math.max(0, origTreatRemainingSec.kong - effectiveSeconds),
            xp: Math.max(0, origTreatRemainingSec.xp - effectiveSeconds)
          },
          freeSnapsUntil: origFreeSnapsUntil,
          freshBallUntil: origFreshBallUntil,
          freshFrisbeeUntil: origFreshFrisbeeUntil,
          freshDuckUntil: origFreshDuckUntil,
          getCozyFloorAt: (tsMs) => getCozyFloor(tsMs),
          treatCare: {
            ...baseAwayTreatCare,
            lastTreatAtMs: timeline.endLastTreatAtMs
          }
        });
        for (const slice of postCap.slices) {
          if (slice.durationSec > 0) {
            applyParkScoreHappinessSegment(slice.startMs, slice.endMs, slice.moodMid);
            if (slice.overnightRest) {
              totalOvernightRestSec += slice.durationSec;
            }
          }
        }
        nextMood = postCap.endMood;
        finalLastTreatAt = postCap.endLastTreatAtMs;
      }

      // Commit expired Fresh Toys, decayed treat timers, last-fed timestamp, and final Pack Mood after simulation completes
      if (deps.getState().freshBallUntil > 0 && deps.getState().freshBallUntil <= now) deps.getState().freshBallUntil = 0;
      if (deps.getState().freshDuckUntil > 0 && deps.getState().freshDuckUntil <= now) deps.getState().freshDuckUntil = 0;
      if (deps.getState().freshFrisbeeUntil > 0 && deps.getState().freshFrisbeeUntil <= now) deps.getState().freshFrisbeeUntil = 0;

      deps.getState().pupCupTimer = Math.max(0, origTreatRemainingSec.cup - rawElapsedSeconds);
      if (deps.getState().pupCupTimer === 0) deps.getState().pupCupStacks = 0;
      deps.getState().feastTimer = Math.max(0, origTreatRemainingSec.feast - rawElapsedSeconds);
      if (deps.getState().feastTimer === 0) deps.getState().feastStacks = 0;
      deps.getState().baconTimer = Math.max(0, origTreatRemainingSec.bacon - rawElapsedSeconds);
      if (deps.getState().baconTimer === 0) deps.getState().baconStacks = 0;
      deps.getState().kongTimer = Math.max(0, origTreatRemainingSec.kong - rawElapsedSeconds);
      if (deps.getState().kongTimer === 0) deps.getState().kongStacks = 0;
      deps.getState().xpTreatTimer = Math.max(0, origTreatRemainingSec.xp - rawElapsedSeconds);
      if (deps.getState().xpTreatTimer === 0) deps.getState().xpTreatStacks = 0;

      deps.getState().lastTreatAt = finalLastTreatAt;
      const finalCozyFloor = getCozyFloor(now);
      const finalMinFloor = Math.min(finalCozyFloor, HAPPINESS_CRAVING_MIN_FLOOR);
      deps.getState().packHappiness = Math.max(finalMinFloor, Math.min(moodCap, nextMood));

      const estimatedDigs = Math.max(0, Math.floor(totalEstimatedDigs));
      if (estimatedDigs > 0) {
        deps.getState().totalDigsCount = (Number(deps.getState().totalDigsCount) || 0) + estimatedDigs;
      }
      const estimatedRainDigs = Math.max(0, Math.floor(totalOfflineRainDigs));
      if (estimatedRainDigs > 0) {
        deps.getState().totalRainDigs = (Number(deps.getState().totalRainDigs) || 0) + estimatedRainDigs;
      }
      const estimatedSnowDigs = Math.max(0, Math.floor(totalOfflineSnowDigs));
      if (estimatedSnowDigs > 0) {
        deps.getState().totalSnowDigs = (Number(deps.getState().totalSnowDigs) || 0) + estimatedSnowDigs;
      }
      const earned = Math.floor(totalEarnedBones);

      const offlineMagicBonusMult = 1 + packTraits.offlineMagicBonus;
      const rawMagicEarned = Math.floor(totalBaseOfflineMagic * offlineMagicBonusMult);
      const bonusMagicEarned = packTraits.offlineMagicBonus > 0
        ? Math.max(0, rawMagicEarned - Math.floor(totalBaseOfflineMagic))
        : 0;

      // Multi-roll offline treasures: up to 1 roll per 8h away (max 3 for 24h, max 5 for 48h Manor)
      const weightedFreshDuckTreasureMult = totalSimulatedSec > 0
        ? freshDuckTreasureWeightSum / totalSimulatedSec
        : 1;
      const maxOfflineRolls = Math.min(
        getMaxOfflineSeconds() > 24 * 3600 ? 5 : 3,
        Math.max(1, Math.ceil(effectiveSeconds / (8 * 3600)))
      );
      const foundTreasures: OfflineTreasureResult[] = [];
      let rollingPity = Math.max(0, Number(deps.getState().treasurePityProgress) || 0);
      if (totalOfflineTreasureDigs > 0 && totalExpectedTreasures > 0) {
        const perRollExpected = totalExpectedTreasures / maxOfflineRolls;
        const perRollCap = Math.min(0.65, 0.45 * weightedFreshDuckTreasureMult);
        for (let r = 0; r < maxOfflineRolls; r++) {
          const pityBoost = rollingPity >= 1.0 ? 1 + (rollingPity - 1.0) * 1.5 : 1;
          const guaranteed = rollingPity + perRollExpected >= TREASURE_PITY_HARD_CAP;
          const rollChance = guaranteed
            ? 1
            : Math.min(perRollCap, Math.max(0, 1 - Math.exp(-perRollExpected * pityBoost)));
          if (Math.random() < rollChance) {
            const awardedTreasure = rollOfflineTreasure();
            if (awardedTreasure) {
              foundTreasures.push(awardedTreasure);
              rollingPity = 0;
              continue;
            }
          }
          rollingPity = Math.min(TREASURE_PITY_HARD_CAP - 0.1, rollingPity + Math.min(0.75, perRollExpected));
        }
      }
      deps.getState().treasurePityProgress = rollingPity;

      const displayedBonesBefore = Math.floor(Math.max(0, Number(deps.getState().bones) || 0));
      const rawBonesAdded = earned > 0 ? addRegularBones(earned, false) : 0;
      const actualEarned = rawBonesAdded > 0
        ? Math.max(1, Math.floor(Math.max(0, Number(deps.getState().bones) || 0)) - displayedBonesBefore)
        : 0;
      const actualMagicEarned = rawMagicEarned > 0 ? addMagicBones(rawMagicEarned, false) : 0;
      const moodBeforeRounded = Math.round(currentMood);
      const moodAfterRounded = Math.round(deps.getState().packHappiness);

      // Persist immediately so awarded rewards and the updated lastSaveTime commit atomically
      saveGameAt(now);

      if (actualEarned > 0 || actualMagicEarned > 0 || offlineXpTotal > 0 || foundTreasures.length > 0) {
        const incoming: AwayProgressSummary = {
          actualEarned,
          actualMagicEarned,
          bonusMagicEarned: actualMagicEarned > 0 ? Math.min(actualMagicEarned, bonusMagicEarned) : 0,
          estimatedDigs,
          foundTreasures,
          moodBefore: moodBeforeRounded,
          moodAfter: moodAfterRounded,
          overnightRestSec: totalOvernightRestSec,
          offlineXpTotal,
          offlineLevelUps
        };

        updateUI();
        renderRosterTab();
        if (activeOfflineModalSummary || isModalCurrentlyOpen('offlineModal')) {
          activeOfflineModalSummary = activeOfflineModalSummary
            ? mergeAwayProgressSummary(activeOfflineModalSummary, incoming)
            : incoming;
          showOfflineModal(activeOfflineModalSummary);
        } else if (deps.getState().isDraftingPerk || isModalCurrentlyOpen('perkModal')) {
          queuedAwayProgress = queuedAwayProgress
            ? mergeAwayProgressSummary(queuedAwayProgress, incoming)
            : incoming;
        } else {
          showOfflineModal(incoming);
        }
        return true;
      }

      const treatTimersChanged =
        origTreatRemainingSec.cup !== deps.getState().pupCupTimer ||
        origTreatRemainingSec.feast !== deps.getState().feastTimer ||
        origTreatRemainingSec.bacon !== deps.getState().baconTimer ||
        origTreatRemainingSec.kong !== deps.getState().kongTimer ||
        origTreatRemainingSec.xp !== deps.getState().xpTreatTimer;

      if (moodAfterRounded !== moodBeforeRounded || treatTimersChanged) {
        updateUI();
      }

      return false;
    } finally {
      isSettlingAwayProgress = false;
    }
  }


  function loadGame(options?: { rethrowOnError?: boolean }): void {
    const saved = localStorage.getItem(SAVE_STORAGE_KEY);
    let loadedValidSave = false;
    let migratedBreedEconomy = false;
    if (saved) {
      const parsedResult = safeParseSaveJson(saved);
      if (!parsedResult.ok || !parsedResult.data) {
        if (options?.rethrowOnError) {
          throw new Error(parsedResult.error || 'Invalid save data');
        }
        console.error('Failed to parse save data, quarantining backup', parsedResult.error);
        quarantineCorruptSave(localStorage, saved, parsedResult.error);
        syncQuarantinedBackupUI(true);
      } else {
        const parsed = parsedResult.data;
        const loadNowMs = Date.now();
        const fallbackStateSnapshot = { ...deps.getState() };
        try {
          deps.setState({ ...deps.getState(), ...parsed });
          const core = sanitizeCoreSaveFields(parsed);
          deps.getState().prestigeLevel = core.prestigeLevel;
          deps.getState().totalPrestiges = core.totalPrestiges;
          deps.getState().prestigeBonusTotal = core.prestigeBonusTotal;
          deps.getState().bones = core.bones;
          deps.getState().magicBones = core.magicBones;
          deps.getState().lifetimeBones = core.lifetimeBones;
          deps.getState().lifetimeMagicBones = core.lifetimeMagicBones;
          deps.getState().runBonesEarned = core.runBonesEarned;
          deps.getState().runBoneCapReached = core.runBoneCapReached;
          deps.getState().parkExpanded = core.parkExpanded;
          const dateCandidates = [
            parsed.highestSeenDateKey,
            parsed.manorOfferingsDateKey,
            parsed.lastCheckInDateKey,
            parsed.dailyGoals && typeof parsed.dailyGoals === 'object'
              ? (parsed.dailyGoals as { dateKey?: unknown }).dateKey
              : null
          ].filter(isValidDateKey);
          const priorMaxDateKey = dateCandidates.reduce<string>(
            (maxKey, key) => (key > maxKey ? key : maxKey),
            ''
          );
          const monotonicDate = resolveMonotonicDateKey(getLocalDateKey(loadNowMs), priorMaxDateKey);
          deps.getState().highestSeenDateKey = monotonicDate.highestSeenDateKey;
          const effectiveTodayKey = monotonicDate.effectiveDateKey;
          const loadedBoneCap = getCurrentBoneCap();
          deps.getState().magicChance = BASE_MAGIC_CHANCE;
          if (typeof deps.getState().boneCapEverShown !== 'boolean') {
            deps.getState().boneCapEverShown = Boolean(deps.getState().boneCapReachedNotified);
          }
          if (typeof deps.getState().boneCapReachedNotified !== 'boolean') {
            deps.getState().boneCapReachedNotified = deps.getState().boneCapEverShown || (deps.getState().bones || 0) >= loadedBoneCap;
          } else if ((deps.getState().bones || 0) < loadedBoneCap) {
            deps.getState().boneCapReachedNotified = false;
          }
          if (typeof deps.getState().showNameTags !== 'boolean') {
            deps.getState().showNameTags = true;
          }
          if (typeof deps.getState().soundEnabled !== 'boolean') {
            deps.getState().soundEnabled = true;
          }
          deps.getState().sfxVolume = normalizeSfxVolume(deps.getState().sfxVolume);
          if (typeof deps.getState().ambientEnabled !== 'boolean') {
            deps.getState().ambientEnabled = true;
          }
          deps.getState().ambientVolume = normalizeSfxVolume(deps.getState().ambientVolume);
          if (typeof deps.getState().invertParkRotation !== 'boolean') {
            deps.getState().invertParkRotation = false;
          }
          deps.getState().textScale = normalizeTextScale(deps.getState().textScale);
          applyTextScale(deps.getState().textScale);
          const loadedPlaced = Array.isArray(deps.getState().placedDecorations) ? deps.getState().placedDecorations : [];
          const hasNonStarterDecor =
            loadedPlaced.length > 3 ||
            loadedPlaced.some(d => d && d.type !== 'parkSign' && d.type !== 'tree' && d.type !== 'mushrooms');
          const hasExistingProgress =
            (Number(deps.getState().lifetimeBones) || 0) > 0 ||
            (Array.isArray(deps.getState().roster) && deps.getState().roster.length > 1) ||
            hasNonStarterDecor;
          if (typeof deps.getState().hasSeenHint !== 'boolean') {
            deps.getState().hasSeenHint = hasExistingProgress;
          } else if (!deps.getState().hasSeenHint && hasExistingProgress) {
            deps.getState().hasSeenHint = true;
          }
          if (typeof deps.getState().hasSeenIntro !== 'boolean') {
            deps.getState().hasSeenIntro = true;
          } else if (!deps.getState().hasSeenIntro && hasExistingProgress) {
            deps.getState().hasSeenIntro = true;
          }
          deps.getState().onboarding = core.onboarding;
          if (deps.getState().onboarding.coreCompleted) {
            deps.getState().hasSeenHint = true;
          }
          deps.getState().parkName = sanitizeDisplayName(parsed.parkName, 'PupperPark', 24);
          deps.getState().starterBreed =
            typeof parsed.starterBreed === 'string' && parsed.starterBreed.trim()
              ? normalizeBreedKey(parsed.starterBreed)
              : 'aussie';
          if (typeof deps.getState().cameraAngle !== 'number' || !Number.isFinite(deps.getState().cameraAngle)) {
            deps.getState().cameraAngle = 0;
          }
          if (typeof deps.getState().zoomLevel !== 'number' || !Number.isFinite(deps.getState().zoomLevel)) {
            deps.getState().zoomLevel = 1;
          }
          deps.getState().zoomLevel = Math.max(MIN_USER_ZOOM, Math.min(MAX_USER_ZOOM, deps.getState().zoomLevel));
          deps.getState().pupCupTimer = sanitizeFiniteNonNegative(deps.getState().pupCupTimer, 0);
          deps.getState().kongTimer = sanitizeFiniteNonNegative(deps.getState().kongTimer, 0);
          deps.getState().kongCooldownUntil = clampFutureUntilTimestamp(
            deps.getState().kongCooldownUntil,
            Date.now(),
            10 * 60 * 1000
          );
          deps.getState().baconTimer = sanitizeFiniteNonNegative(deps.getState().baconTimer, 0);
          deps.getState().xpTreatTimer = sanitizeFiniteNonNegative(deps.getState().xpTreatTimer, 0);
          deps.getState().feastTimer = sanitizeFiniteNonNegative(deps.getState().feastTimer, 0);
          ['kongStacks', 'baconStacks', 'pupCupStacks', 'xpTreatStacks', 'feastStacks'].forEach(sk => {
            const st = deps.getState();
            const val = st[sk];
            const stackCap = sk === 'kongStacks' ? 2 : TIMED_TREAT_MAX_STACKS;
            if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
              st[sk] = 0;
            } else {
              st[sk] = Math.min(stackCap, Math.floor(val));
            }
          });
        if (!deps.getState().shinyDogs) deps.getState().shinyDogs = [];
        if (!deps.getState().perks) deps.getState().perks = [];
        const rawPity = Number(deps.getState().treasurePityProgress);
        deps.getState().treasurePityProgress = Number.isFinite(rawPity) && rawPity > 0
          ? Math.min(TREASURE_PITY_HARD_CAP, rawPity)
          : 0;
        const rawVaultLvl = Number(parsed.boneVaultLevel);
        deps.getState().boneVaultLevel = Number.isFinite(rawVaultLvl) && rawVaultLvl > 0
          ? Math.min(BONE_VAULT_MAX_LEVEL, Math.floor(rawVaultLvl))
          : 0;
        const rawDecorUpgrades = (parsed.decorUpgradeLevels && typeof parsed.decorUpgradeLevels === 'object')
          ? parsed.decorUpgradeLevels as Record<string, unknown>
          : {};
        const cleanDecorUpgrades: Partial<Record<DecorType, number>> = {};
        UPGRADEABLE_DECOR_TYPES.forEach(type => {
          const lvl = Number(rawDecorUpgrades[type]);
          if (Number.isFinite(lvl) && lvl > 0) {
            cleanDecorUpgrades[type as DecorType] = Math.min(DECOR_UPGRADE_MAX_TIER, Math.floor(lvl));
          }
        });
        deps.getState().decorUpgradeLevels = cleanDecorUpgrades;
        const rawDecorInv = (deps.getState().decorInventory && typeof deps.getState().decorInventory === 'object')
          ? deps.getState().decorInventory as Record<string, unknown>
          : {};
        const mergedDecorInv = createEmptyDecorInventory();
        DECOR_TYPES.forEach(type => {
          const v = Number(rawDecorInv[type]);
          mergedDecorInv[type] = Number.isFinite(v) && v > 0
            ? Math.min(DECOR_CONFIG[type].max, Math.floor(v))
            : 0;
        });
        const isLegacyLandmarkSave = rawDecorInv.parkSign === undefined;
        // Park Sign is always owned (free starter item)
        mergedDecorInv.parkSign = 1;
        // Migrate legacy Cozy Park Bench saves seamlessly into Dog Slide (max 1) + refund extra benches
        const legacyBenches = Number(rawDecorInv.bench);
        if (Number.isFinite(legacyBenches) && legacyBenches > 0) {
          const legacyCount = Math.floor(legacyBenches);
          if (mergedDecorInv.slide < 1) {
            mergedDecorInv.slide = 1;
            const extra = Math.max(0, legacyCount - 1);
            if (extra > 0) {
              deps.getState().magicBones = (deps.getState().magicBones || 0) + extra * 600;
            }
          } else {
            deps.getState().magicBones = (deps.getState().magicBones || 0) + legacyCount * 600;
          }
        }
        // Refund any retired Puppy Tunnel saves gracefully
        const legacyTunnels = Number(rawDecorInv.tunnel);
        if (Number.isFinite(legacyTunnels) && legacyTunnels > 0) {
          deps.getState().magicBones = (deps.getState().magicBones || 0) + Math.floor(legacyTunnels) * 1250;
        }
        deps.getState().parkExpanded = Boolean(parsed.parkExpanded);
        const activeGridSize = getGridSize();
        const rawDhPos = parsed.doghousePos as { gx?: unknown; gy?: unknown } | undefined;
        const cleanDhGx = rawDhPos && Number.isInteger(rawDhPos.gx) && (rawDhPos.gx as number) >= 0 && (rawDhPos.gx as number) < activeGridSize
          ? (rawDhPos.gx as number)
          : DOGHOUSE_TILE.gx;
        const cleanDhGy = rawDhPos && Number.isInteger(rawDhPos.gy) && (rawDhPos.gy as number) >= 0 && (rawDhPos.gy as number) < activeGridSize
          ? (rawDhPos.gy as number)
          : DOGHOUSE_TILE.gy;
        deps.getState().doghousePos = { gx: cleanDhGx, gy: cleanDhGy };
        deps.getState().doghouseRotation = normalizeDecorRotation(parsed.doghouseRotation);
        deps.getState().decorInventory = mergedDecorInv;
        if (!Array.isArray(deps.getState().placedDecorations)) {
          deps.getState().placedDecorations = [];
        } else {
          deps.getState().placedDecorations = deps.getState().placedDecorations
            .filter((d): d is PlacedDecor => {
              if (!d || typeof d.type !== 'string' || !(d.type in DECOR_CONFIG)) return false;
              if (d.type === 'doghouseManor') return true;
              if (!Number.isInteger(d.gx) || !Number.isInteger(d.gy)) return false;
              const rot = isRotatableDecor(d.type) ? normalizeDecorRotation(d.rotation) : 0;
              const footprint = getDecorFootprint(d.type, d.gx, d.gy, rot);
              return footprint.every(
                t => t.gx >= 0 && t.gx < activeGridSize && t.gy >= 0 && t.gy < activeGridSize
              );
            })
            .map(d => {
              let gx = d.gx;
              let gy = d.gy;
              if (d.type === 'doghouseManor') {
                const maxManor = Math.max(0, activeGridSize - 2);
                gx = Number.isInteger(d.gx) ? Math.max(0, Math.min(maxManor, d.gx)) : 0;
                gy = Number.isInteger(d.gy) ? Math.max(0, Math.min(maxManor, d.gy)) : 0;
              }
              const entry: PlacedDecor = { type: d.type, gx, gy };
              if (isValidDecorColor(d.type, d.color)) {
                entry.color = d.color;
              } else if (d.type === 'mushrooms') {
                entry.color = 'lavender';
              }
              if (isRotatableDecor(d.type)) {
                const rot = normalizeDecorRotation(d.rotation);
                if (rot !== 0) entry.rotation = rot;
              }
              return entry;
            });
        }
        deps.getState().selectedMushroomColor =
          typeof deps.getState().selectedMushroomColor === 'string' && deps.getState().selectedMushroomColor in MUSHROOM_COLOR_PALETTES
            ? deps.getState().selectedMushroomColor
            : 'lavender';
        const rawSelectedDecorColors = (deps.getState().selectedDecorColors && typeof deps.getState().selectedDecorColors === 'object')
          ? deps.getState().selectedDecorColors as Record<string, unknown>
          : {};
        const cleanSelectedDecorColors: Partial<Record<DecorType, string>> = {};
        DECOR_TYPES.forEach(type => {
          const rawColor = rawSelectedDecorColors[type];
          if (isValidDecorColor(type, rawColor)) {
            cleanSelectedDecorColors[type] = rawColor;
          }
        });
        if (!cleanSelectedDecorColors.mushrooms) {
          cleanSelectedDecorColors.mushrooms = deps.getState().selectedMushroomColor;
        } else {
          deps.getState().selectedMushroomColor = cleanSelectedDecorColors.mushrooms as MushroomColorId;
        }
        deps.getState().selectedDecorColors = cleanSelectedDecorColors;

        // One-time migration for legacy saves where Park Sign, Starter Tree, and Starter Mushrooms lived in starterProps
        if (isLegacyLandmarkSave) {
          const rawStarterProps = (deps.getState().starterProps && typeof deps.getState().starterProps === 'object')
            ? deps.getState().starterProps as Partial<StarterPropsState>
            : {};
          const rawShrooms = Array.isArray(rawStarterProps.showMushrooms) ? rawStarterProps.showMushrooms : [];
          const rawTileMap = (deps.getState().tileMap && typeof deps.getState().tileMap === 'object')
            ? deps.getState().tileMap as Record<string, unknown>
            : {};
          const bowlPosForMig = getWaterBowlPos();
          const bowlGxMig = Math.floor(bowlPosForMig.gx);
          const bowlGyMig = Math.floor(bowlPosForMig.gy);
          const isTileFreeForLegacy = (gx: number, gy: number): boolean => {
            if (!Number.isInteger(gx) || !Number.isInteger(gy)) return false;
            if (gx < 0 || gx >= activeGridSize || gy < 0 || gy >= activeGridSize) return false;
            if (gx === DOGHOUSE_TILE.gx && gy === DOGHOUSE_TILE.gy) return false;
            if (gx === bowlGxMig && gy === bowlGyMig) return false;
            if (rawTileMap[`${gx},${gy}`] === 'water') return false;
            return !deps.getState().placedDecorations.some(dec =>
              getDecorFootprint(dec.type, dec.gx, dec.gy, dec.rotation).some(t => t.gx === gx && t.gy === gy)
            );
          };

          // 1. Park Sign (pre-placed if previously shown and tile is free)
          if (rawStarterProps.showSign !== false && !deps.getState().placedDecorations.some(d => d.type === 'parkSign')) {
            const candidateGx =
              typeof rawStarterProps.signGx === 'number' && Number.isInteger(rawStarterProps.signGx)
                ? rawStarterProps.signGx
                : STARTER_SIGN_TILE.gx;
            const candidateGy =
              typeof rawStarterProps.signGy === 'number' && Number.isInteger(rawStarterProps.signGy)
                ? rawStarterProps.signGy
                : STARTER_SIGN_TILE.gy;
            if (isTileFreeForLegacy(candidateGx, candidateGy)) {
              deps.getState().placedDecorations.push({ type: 'parkSign', gx: candidateGx, gy: candidateGy });
            } else if (isTileFreeForLegacy(STARTER_SIGN_TILE.gx, STARTER_SIGN_TILE.gy)) {
              deps.getState().placedDecorations.push({
                type: 'parkSign',
                gx: STARTER_SIGN_TILE.gx,
                gy: STARTER_SIGN_TILE.gy
              });
            }
          }

          // 2. Starter Park Tree (grant +1 up to max and place if previously shown & free)
          if (rawStarterProps.showTree !== false) {
            mergedDecorInv.tree = Math.min(DECOR_CONFIG.tree.max, mergedDecorInv.tree + 1);
            const placedTrees = deps.getState().placedDecorations.filter(d => d.type === 'tree').length;
            if (placedTrees < mergedDecorInv.tree && isTileFreeForLegacy(STARTER_TREE_TILE.gx, STARTER_TREE_TILE.gy)) {
              deps.getState().placedDecorations.push({
                type: 'tree',
                gx: STARTER_TREE_TILE.gx,
                gy: STARTER_TREE_TILE.gy
              });
            }
          }

          // 3. Single Crimson Starter Mushroom (grant +1 up to max if any legacy starter mushroom was shown)
          const legacyMushroomTiles = [
            { gx: 2, gy: 2 },
            { gx: 4, gy: 2 },
            { gx: 2, gy: 4 },
            { gx: 4, gy: 4 }
          ];
          const anyLegacyShroomShown = legacyMushroomTiles.some((_, idx) => rawShrooms[idx] !== false);
          if (anyLegacyShroomShown) {
            mergedDecorInv.mushrooms = Math.min(DECOR_CONFIG.mushrooms.max, mergedDecorInv.mushrooms + 1);
            const placedShrooms = deps.getState().placedDecorations.filter(d => d.type === 'mushrooms').length;
            if (placedShrooms < mergedDecorInv.mushrooms) {
              const freeLegacyTile = legacyMushroomTiles.find(
                (tile, idx) => rawShrooms[idx] !== false && isTileFreeForLegacy(tile.gx, tile.gy)
              );
              if (freeLegacyTile) {
                deps.getState().placedDecorations.push({
                  type: 'mushrooms',
                  gx: freeLegacyTile.gx,
                  gy: freeLegacyTile.gy,
                  color: 'crimson'
                });
              }
            }
          }
        }
        delete deps.getState().starterProps;
        const rawUnlockedTiles = (deps.getState().unlockedTiles && typeof deps.getState().unlockedTiles === 'object')
          ? deps.getState().unlockedTiles as Partial<Record<CustomTileStyle, unknown>>
          : {};
        deps.getState().unlockedTiles = {
          cobble: Boolean(rawUnlockedTiles.cobble),
          sand: Boolean(rawUnlockedTiles.sand),
          clover: Boolean(rawUnlockedTiles.clover),
          moss: Boolean(rawUnlockedTiles.moss),
          water: Boolean(rawUnlockedTiles.water)
        };
        const cleanTileMap: Record<string, CustomTileStyle> = {};
        const occupiedForWaterSanitize = getOccupiedTileMap();
        const bowlPosForSanitize = getWaterBowlPos();
        const bowlTileKeyForSanitize = `${Math.floor(bowlPosForSanitize.gx)},${Math.floor(bowlPosForSanitize.gy)}`;
        const maxWaterAllowed = deps.getNav().getMaxWaterTiles(activeGridSize);
        let keptWaterCount = 0;
        if (deps.getState().tileMap && typeof deps.getState().tileMap === 'object') {
          Object.entries(deps.getState().tileMap).forEach(([k, val]) => {
            const parts = k.split(',');
            if (parts.length !== 2) return;
            const gx = Number(parts[0]);
            const gy = Number(parts[1]);
            if (
              Number.isInteger(gx) && Number.isInteger(gy) &&
              gx >= 0 && gx < activeGridSize && gy >= 0 && gy < activeGridSize &&
              (val === 'cobble' || val === 'sand' || val === 'clover' || val === 'moss' || val === 'water')
            ) {
              if (val === 'water') {
                const tileKey = `${gx},${gy}`;
                const occLabel = occupiedForWaterSanitize.get(tileKey);
                const isCedarBridge =
                  occLabel === 'steppingPath' &&
                  deps.getState().placedDecorations.some(
                    d => d.type === 'steppingPath' && d.color === 'cedar' && d.gx === gx && d.gy === gy
                  );
                if (
                  deps.getNav().isOuterEdgeTile(gx, gy, activeGridSize) ||
                  (Boolean(occLabel) && !isCedarBridge) ||
                  tileKey === bowlTileKeyForSanitize ||
                  keptWaterCount >= maxWaterAllowed
                ) {
                  return;
                }
                keptWaterCount += 1;
              }
              cleanTileMap[`${gx},${gy}`] = val;
            }
          });
        }
        deps.getState().tileMap = cleanTileMap;
        // All Grand Doghouse Manor colors are free and unlocked for every player
        deps.getState().unlockedManorColors = {
          ivory: true,
          sage: true,
          rose: true,
          midnight: true
        };
        const rawActiveManorColor = deps.getState().manorColor;
        if (
          rawActiveManorColor === 'classic' ||
          rawActiveManorColor === 'ivory' ||
          rawActiveManorColor === 'sage' ||
          rawActiveManorColor === 'rose' ||
          rawActiveManorColor === 'midnight'
        ) {
          deps.getState().manorColor = rawActiveManorColor;
        } else {
          deps.getState().manorColor = 'classic';
        }
        const todayOfferKey = effectiveTodayKey;
        if (typeof parsed.manorOfferingsDateKey === 'string' && parsed.manorOfferingsDateKey === todayOfferKey) {
          deps.getState().manorOfferingsDateKey = todayOfferKey;
          const usedRaw = Number(parsed.manorOfferingsUsed);
          deps.getState().manorOfferingsUsed = Number.isFinite(usedRaw) && usedRaw > 0
            ? Math.min(MANOR_DAILY_OFFERINGS.length, Math.floor(usedRaw))
            : 0;
        } else {
          deps.getState().manorOfferingsDateKey = todayOfferKey;
          deps.getState().manorOfferingsUsed = 0;
        }
        if (typeof deps.getState().digPower !== 'number' || !Number.isFinite(deps.getState().digPower)) {
          deps.getState().digPower = BASE_DIG_POWER;
        }
        deps.getState().digPower = Math.max(BASE_DIG_POWER, Math.min(MAX_DIG_POWER, deps.getState().digPower));
        if (typeof deps.getState().speedMultiplier !== 'number' || !Number.isFinite(deps.getState().speedMultiplier)) {
          deps.getState().speedMultiplier = BASE_SPEED_MULTIPLIER;
        }
        deps.getState().speedMultiplier = Math.max(BASE_SPEED_MULTIPLIER, Math.min(MAX_SPEED_MULTIPLIER, deps.getState().speedMultiplier));
        if (typeof deps.getState().idleMultiplier !== 'number' || !Number.isFinite(deps.getState().idleMultiplier)) {
          deps.getState().idleMultiplier = BASE_IDLE_MULTIPLIER;
        }
        deps.getState().idleMultiplier = Math.max(BASE_IDLE_MULTIPLIER, Math.min(MAX_IDLE_MULTIPLIER, deps.getState().idleMultiplier));
        const clampFreshUntilForLoad = (raw: unknown, maxDurMs: number): number => {
          if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return 0;
          // Preserve legitimate historical expirations for away settlement while blocking clock-forward exploits
          return raw > loadNowMs + maxDurMs ? loadNowMs + maxDurMs : raw;
        };
        deps.getState().freshBallUntil = clampFreshUntilForLoad(deps.getState().freshBallUntil, FRESH_BALL_DURATION_MS);
        deps.getState().freshDuckUntil = clampFreshUntilForLoad(deps.getState().freshDuckUntil, FRESH_DUCK_DURATION_MS);
        deps.getState().freshFrisbeeUntil = clampFreshUntilForLoad(deps.getState().freshFrisbeeUntil, FRESH_FRISBEE_DURATION_MS);
        deps.getState().doghouseChristmasLightsUnlocked = Boolean(parsed.doghouseChristmasLightsUnlocked);
        deps.getState().doghouseChristmasLightsOn =
          deps.getState().doghouseChristmasLightsUnlocked && Boolean(parsed.doghouseChristmasLightsOn);
        deps.getState().pineTreeChristmasLightsOn =
          deps.getState().doghouseChristmasLightsUnlocked && Boolean(parsed.pineTreeChristmasLightsOn);
        deps.getState().isDraftingPerk = false;
        deps.getState().isPlacingDecor = false;
        deps.getState().activeDecorType = null;
        deps.getState().isMovingDecor = false;
        deps.getState().movingDecorIndex = null;
        deps.getState().isPaintingTiles = false;
        deps.getState().activeTileBrush = 'grass';
        deps.getState().lastWhistleBoostAt = clampPastTimestamp(deps.getState().lastWhistleBoostAt, loadNowMs, 0);
        deps.getState().lastFreeTreatAt = clampPastTimestamp(deps.getState().lastFreeTreatAt, loadNowMs, 0);
        if (typeof parsed.lastTreatAt !== 'number' || !Number.isFinite(parsed.lastTreatAt) || parsed.lastTreatAt <= 0) {
          const fallbackSavedAt = clampPastTimestamp(parsed.lastSaveTime, loadNowMs, loadNowMs);
          deps.getState().lastTreatAt = Math.max(deps.getState().lastFreeTreatAt || 0, fallbackSavedAt);
        } else {
          deps.getState().lastTreatAt = clampPastTimestamp(parsed.lastTreatAt, loadNowMs, loadNowMs);
        }
        if (typeof parsed.packHappiness !== 'number' || !Number.isFinite(parsed.packHappiness)) {
          deps.getState().packHappiness = getCozyFloor();
        } else {
          const minLoadedFloor = Math.min(getCozyFloor(), HAPPINESS_CRAVING_MIN_FLOOR);
          deps.getState().packHappiness = Math.max(minLoadedFloor, Math.min(getPackHappinessCap(), parsed.packHappiness));
        }
        if (typeof parsed.startDate !== 'number' || !Number.isFinite(parsed.startDate) || parsed.startDate <= 0) {
          deps.getState().startDate = clampPastTimestamp(parsed.lastSaveTime, loadNowMs, loadNowMs);
        } else {
          deps.getState().startDate = clampPastTimestamp(parsed.startDate, loadNowMs, loadNowMs);
        }
        if (typeof parsed.activePlaySeconds !== 'number' || !Number.isFinite(parsed.activePlaySeconds) || parsed.activePlaySeconds < 0) {
          deps.getState().activePlaySeconds = 0;
        } else {
          deps.getState().activePlaySeconds = parsed.activePlaySeconds;
        }
        const currentShinyCount = Array.isArray(deps.getState().roster) ? deps.getState().roster.filter(e => e && e.isShiny).length : 0;
        const rosterDigSum = Array.isArray(deps.getState().roster)
          ? deps.getState().roster.reduce((sum, e) => sum + (Number(e?.digsCompleted) || 0), 0)
          : 0;
        const rosterRerollSum = Array.isArray(deps.getState().roster)
          ? deps.getState().roster.reduce((sum, e) => sum + (Number(e?.rerollCount) || 0), 0)
          : 0;
        deps.getState().lifetimeMagicBones =
          typeof parsed.lifetimeMagicBones === 'number' && Number.isFinite(parsed.lifetimeMagicBones) && parsed.lifetimeMagicBones >= 0
            ? Math.max(parsed.lifetimeMagicBones, Math.max(0, Number(deps.getState().magicBones) || 0))
            : Math.max(0, Number(deps.getState().magicBones) || 0);
        deps.getState().totalDigsCount =
          typeof parsed.totalDigsCount === 'number' && Number.isFinite(parsed.totalDigsCount) && parsed.totalDigsCount >= 0
            ? Math.max(parsed.totalDigsCount, rosterDigSum)
            : rosterDigSum;
        deps.getState().totalTapsCount =
          typeof parsed.totalTapsCount === 'number' && Number.isFinite(parsed.totalTapsCount) && parsed.totalTapsCount >= 0
            ? parsed.totalTapsCount
            : 0;
        deps.getState().totalPetsCount =
          typeof parsed.totalPetsCount === 'number' && Number.isFinite(parsed.totalPetsCount) && parsed.totalPetsCount >= 0
            ? parsed.totalPetsCount
            : 0;
        deps.getState().totalTreatsCount =
          typeof parsed.totalTreatsCount === 'number' && Number.isFinite(parsed.totalTreatsCount) && parsed.totalTreatsCount >= 0
            ? parsed.totalTreatsCount
            : 0;
        deps.getState().totalDogTreatsServed =
          typeof parsed.totalDogTreatsServed === 'number' && Number.isFinite(parsed.totalDogTreatsServed) && parsed.totalDogTreatsServed >= 0
            ? Math.max(parsed.totalDogTreatsServed, deps.getState().totalTreatsCount)
            : deps.getState().totalTreatsCount;
        const cleanUniqueTreats = new Set<string>();
        if (Array.isArray(parsed.uniqueTreatsGiven)) {
          parsed.uniqueTreatsGiven.forEach((t: unknown) => {
            if (typeof t === 'string' && VALID_TREAT_VARIETIES.has(t)) {
              cleanUniqueTreats.add(t);
            }
          });
        }
        if (deps.getState().pupCupTimer > 0) cleanUniqueTreats.add('cup');
        if (deps.getState().xpTreatTimer > 0) cleanUniqueTreats.add('xp');
        if (deps.getState().kongTimer > 0) cleanUniqueTreats.add('kong');
        if (deps.getState().feastTimer > 0) cleanUniqueTreats.add('feast');
        if (deps.getState().baconTimer > 0) cleanUniqueTreats.add('bacon');
        if ((Number(deps.getState().lastFreeTreatAt) || 0) > 0) cleanUniqueTreats.add('free');
        deps.getState().uniqueTreatsGiven = Array.from(cleanUniqueTreats);
        deps.getState().totalFeastsGiven =
          typeof parsed.totalFeastsGiven === 'number' && Number.isFinite(parsed.totalFeastsGiven) && parsed.totalFeastsGiven >= 0
            ? parsed.totalFeastsGiven
            : (deps.getState().feastTimer > 0 ? 1 : 0);
        deps.getState().totalWhistlesCount =
          typeof parsed.totalWhistlesCount === 'number' && Number.isFinite(parsed.totalWhistlesCount) && parsed.totalWhistlesCount >= 0
            ? parsed.totalWhistlesCount
            : 0;
        deps.getState().totalRerollsCount =
          typeof parsed.totalRerollsCount === 'number' && Number.isFinite(parsed.totalRerollsCount) && parsed.totalRerollsCount >= 0
            ? Math.max(parsed.totalRerollsCount, rosterRerollSum)
            : rosterRerollSum;
        deps.getState().totalFreshToyBoosts =
          typeof parsed.totalFreshToyBoosts === 'number' && Number.isFinite(parsed.totalFreshToyBoosts) && parsed.totalFreshToyBoosts >= 0
            ? parsed.totalFreshToyBoosts
            : 0;
        deps.getState().totalShiniesFound =
          typeof parsed.totalShiniesFound === 'number' && Number.isFinite(parsed.totalShiniesFound) && parsed.totalShiniesFound >= 0
            ? Math.max(parsed.totalShiniesFound, currentShinyCount)
            : currentShinyCount;
        deps.getState().totalCheckInsCount =
          typeof parsed.totalCheckInsCount === 'number' && Number.isFinite(parsed.totalCheckInsCount) && parsed.totalCheckInsCount >= 0
            ? parsed.totalCheckInsCount
            : 0;
        deps.getState().totalCheckInDays =
          typeof parsed.totalCheckInDays === 'number' && Number.isFinite(parsed.totalCheckInDays) && parsed.totalCheckInDays >= 0
            ? parsed.totalCheckInDays
            : 0;
        deps.getState().lastCheckInDateKey = typeof parsed.lastCheckInDateKey === 'string' ? parsed.lastCheckInDateKey : '';
        deps.getState().checkInStreak =
          typeof parsed.checkInStreak === 'number' && Number.isFinite(parsed.checkInStreak) && parsed.checkInStreak >= 0
            ? parsed.checkInStreak
            : 0;
        deps.getState().bestCheckInStreak =
          typeof parsed.bestCheckInStreak === 'number' && Number.isFinite(parsed.bestCheckInStreak) && parsed.bestCheckInStreak >= 0
            ? Math.max(parsed.bestCheckInStreak, deps.getState().checkInStreak)
            : deps.getState().checkInStreak;
        deps.getState().totalDailyGoalsClaimed =
          typeof parsed.totalDailyGoalsClaimed === 'number' && Number.isFinite(parsed.totalDailyGoalsClaimed) && parsed.totalDailyGoalsClaimed >= 0
            ? parsed.totalDailyGoalsClaimed
            : 0;
        deps.getState().totalDailyBonusesClaimed =
          typeof parsed.totalDailyBonusesClaimed === 'number' && Number.isFinite(parsed.totalDailyBonusesClaimed) && parsed.totalDailyBonusesClaimed >= 0
            ? parsed.totalDailyBonusesClaimed
            : 0;
        const ownedBreedsSet = new Set<string>();
        if (Array.isArray(parsed.uniqueBreedsOwned)) {
          parsed.uniqueBreedsOwned.forEach((b: unknown) => {
            if (typeof b === 'string' && b.trim()) {
              ownedBreedsSet.add(normalizeBreedKey(b));
            }
          });
        }
        if (Array.isArray(deps.getState().roster)) {
          deps.getState().roster.forEach(e => {
            if (e && e.breed) ownedBreedsSet.add(normalizeBreedKey(e.breed));
          });
        }
        deps.getState().uniqueBreedsOwned = Array.from(ownedBreedsSet);
        deps.getState().everFullPack = Boolean(parsed.everFullPack) || (Array.isArray(deps.getState().roster) && deps.getState().roster.length >= BASE_MAX_DOGS);
        deps.getState().everExpandedPack = Boolean(parsed.everExpandedPack) || (Array.isArray(deps.getState().roster) && deps.getState().roster.length >= EXPANDED_MAX_DOGS);
        deps.getState().everNamedPark = Boolean(parsed.everNamedPark) || getActiveParkName().toLowerCase() !== 'pupperpark';
        deps.getState().everBuiltWaterPond =
          Boolean(parsed.everBuiltWaterPond) ||
          (Boolean(deps.getState().unlockedTiles?.water) && Object.values(deps.getState().tileMap || {}).some(t => t === 'water'));
        deps.getState().everSwamInPond = Boolean(parsed.everSwamInPond);
        deps.getState().everSkatedOnIce = Boolean(parsed.everSkatedOnIce);
        deps.getState().everCampfireInSnow = Boolean(parsed.everCampfireInSnow);
        deps.getState().everAppliedManorColor =
          Boolean(parsed.everAppliedManorColor) ||
          (Boolean(deps.getState().manorColor) && deps.getState().manorColor !== 'classic');
        deps.getState().everJoyful = Boolean(parsed.everJoyful) || deps.getState().packHappiness >= 70;
        deps.getState().everEcstatic = Boolean(parsed.everEcstatic) || (deps.getState().packHappiness >= 90 && isEcstaticUnlocked());
        deps.getState().runMaxHappinessReached =
          Boolean(parsed.runMaxHappinessReached) ||
          (getPackHappinessCap() >= 100 && deps.getState().packHappiness >= 99.5);
        const cleanWeathersSeen = new Set<WeatherId>();
        if (Array.isArray(parsed.weathersSeen)) {
          parsed.weathersSeen.forEach((w: unknown) => {
            if (typeof w === 'string' && VALID_WEATHER_IDS.has(w as WeatherId)) {
              cleanWeathersSeen.add(w as WeatherId);
            }
          });
        }
        deps.getState().weathersSeen = Array.from(cleanWeathersSeen);
        const cleanAuroraNights = new Set<string>();
        if (Array.isArray(parsed.auroraNightsVisited)) {
          parsed.auroraNightsVisited.forEach((k: unknown) => {
            if (typeof k === 'string' && k.trim()) cleanAuroraNights.add(k.trim());
          });
        }
        deps.getState().auroraNightsVisited = Array.from(cleanAuroraNights);
        deps.getState().totalRainDigs =
          typeof parsed.totalRainDigs === 'number' && Number.isFinite(parsed.totalRainDigs) && parsed.totalRainDigs >= 0
            ? parsed.totalRainDigs
            : 0;
        deps.getState().totalSnowDigs =
          typeof parsed.totalSnowDigs === 'number' && Number.isFinite(parsed.totalSnowDigs) && parsed.totalSnowDigs >= 0
            ? parsed.totalSnowDigs
            : 0;
        deps.getState().auroraShiniesFound =
          typeof parsed.auroraShiniesFound === 'number' && Number.isFinite(parsed.auroraShiniesFound) && parsed.auroraShiniesFound >= 0
            ? parsed.auroraShiniesFound
            : 0;
        deps.getState().totalPrestigeLegacyMilestones =
          typeof parsed.totalPrestigeLegacyMilestones === 'number' &&
          Number.isFinite(parsed.totalPrestigeLegacyMilestones) &&
          parsed.totalPrestigeLegacyMilestones >= 0
            ? Math.floor(parsed.totalPrestigeLegacyMilestones)
            : 0;
        deps.getState().bestPrestigeLegacyMilestones =
          typeof parsed.bestPrestigeLegacyMilestones === 'number' &&
          Number.isFinite(parsed.bestPrestigeLegacyMilestones) &&
          parsed.bestPrestigeLegacyMilestones >= 0
            ? Math.min(5, Math.floor(parsed.bestPrestigeLegacyMilestones))
            : 0;
        deps.getState().maxShiniesCarriedPrestige =
          typeof parsed.maxShiniesCarriedPrestige === 'number' &&
          Number.isFinite(parsed.maxShiniesCarriedPrestige) &&
          parsed.maxShiniesCarriedPrestige >= 0
            ? Math.floor(parsed.maxShiniesCarriedPrestige)
            : 0;
        const cleanClaimedAch: Record<string, boolean> = {};
        if (parsed.claimedAchievements && typeof parsed.claimedAchievements === 'object') {
          Object.entries(parsed.claimedAchievements as Record<string, unknown>).forEach(([k, v]) => {
            if (v === true) cleanClaimedAch[k] = true;
          });
        }
        deps.getState().claimedAchievements = cleanClaimedAch;
        const loadedBeauty = getParkBeautySnapshot();
        const loadedHighest =
          typeof parsed.highestParkScore === 'number' && Number.isFinite(parsed.highestParkScore) && parsed.highestParkScore >= 0
            ? Math.min(MAX_PARK_SCORE, Math.round(parsed.highestParkScore))
            : 0;
        deps.getState().highestParkScore = loadedHighest;
        deps.getState().highestParkScoreTier =
          typeof parsed.highestParkScoreTier === 'string' && parsed.highestParkScoreTier.trim()
            ? (parsed.highestParkScoreTier as ParkScoreTierId)
            : getParkScoreTier(loadedHighest).id;
        deps.getState().highestParkScoreWeekKey =
          typeof parsed.highestParkScoreWeekKey === 'string' ? parsed.highestParkScoreWeekKey : '';
        deps.getState().weeklyParkScore = sanitizeWeeklyParkScoreState(
          parsed.weeklyParkScore,
          Number(deps.getState().lastSaveTime) || Date.now(),
          loadedBeauty
        );
        // Personal Best only reflects completed end-of-week scores, never the active in-progress week
        if (deps.getState().highestParkScoreWeekKey === deps.getState().weeklyParkScore.weekKey) {
          deps.getState().highestParkScore = 0;
          deps.getState().highestParkScoreTier = 'starter';
          deps.getState().highestParkScoreWeekKey = '';
        }
        const loadedStarterBreed = (deps.getState().starterBreed ? normalizeBreedKey(deps.getState().starterBreed as string) : 'aussie');
        const looksLikeShinyStarter =
          Array.isArray(deps.getState().roster) &&
          deps.getState().roster.length > 0 &&
          Boolean(deps.getState().roster[0]?.isShiny) &&
          (Number(deps.getState().roster[0]?.rerollCount) || 0) === 0 &&
          normalizePrestigeLevel(deps.getState().prestigeLevel) === 0 &&
          (!deps.getState().starterBreed || normalizeBreedKey(deps.getState().roster[0].breed) === loadedStarterBreed);
        deps.getState().starterWasShiny =
          Boolean(parsed.starterWasShiny) ||
          Boolean(cleanClaimedAch.ach_shiny_starter) ||
          looksLikeShinyStarter;
        const hasNonStarterFieldBreed = Array.from(ownedBreedsSet).some(
          k => k !== loadedStarterBreed && BREED_BY_KEY[k]?.tier === 'working'
        );
        const starterBreedCountNow = Array.isArray(deps.getState().roster)
          ? deps.getState().roster.filter(e => e && normalizeBreedKey(e.breed) === loadedStarterBreed).length
          : 0;
        const starterBreedCfg = BREED_CONFIG[loadedStarterBreed];
        const recruitedStarterFieldBefore =
          BREED_BY_KEY[loadedStarterBreed]?.tier === 'working' &&
          (starterBreedCountNow >= 2 ||
            (Boolean(starterBreedCfg) &&
              typeof deps.getState().costs?.[loadedStarterBreed] === 'number' &&
              deps.getState().costs[loadedStarterBreed] > starterBreedCfg.cost));
        deps.getState().everRecruitedFieldBreed =
          Boolean(parsed.everRecruitedFieldBreed) ||
          Boolean(cleanClaimedAch.ach_field_breed) ||
          hasNonStarterFieldBreed ||
          recruitedStarterFieldBefore;
        const hasNonStarterRecruitedShiny =
          Array.isArray(deps.getState().roster) &&
          deps.getState().roster.some(
            (e, idx) =>
              Boolean(e?.isShiny) &&
              (Number(e?.rerollCount) || 0) === 0 &&
              (idx > 0 || !deps.getState().starterWasShiny)
          );
        deps.getState().everRecruitedShiny =
          Boolean(parsed.everRecruitedShiny) ||
          Boolean(cleanClaimedAch.ach_shiny_1) ||
          hasNonStarterRecruitedShiny ||
          (!deps.getState().starterWasShiny && deps.getState().totalShiniesFound > 0 && deps.getState().totalRerollsCount === 0);
        const rawDaily = parsed.dailyGoals as Partial<DailyGoalsState> | undefined;
        const todayKey = effectiveTodayKey;
        if (rawDaily && typeof rawDaily === 'object' && rawDaily.dateKey === todayKey) {
          const cleanProgress: Record<string, number> = {};
          if (rawDaily.progress && typeof rawDaily.progress === 'object') {
            Object.entries(rawDaily.progress).forEach(([k, v]) => {
              const num = Number(v);
              if (Number.isFinite(num) && num > 0) cleanProgress[k] = num;
            });
          }
          const cleanDailyClaimed: Record<string, boolean> = {};
          if (rawDaily.claimed && typeof rawDaily.claimed === 'object') {
            Object.entries(rawDaily.claimed).forEach(([k, v]) => {
              if (v === true) cleanDailyClaimed[k] = true;
            });
          }
          const loadedDaily: DailyGoalsState = {
            dateKey: todayKey,
            progress: cleanProgress,
            claimed: cleanDailyClaimed,
            bonusClaimed: Boolean(rawDaily.bonusClaimed),
            lastCheckInAt: clampPastTimestamp(rawDaily.lastCheckInAt, loadNowMs, 0)
          };
          if (
            typeof rawDaily.bonesPerMinSnapshot === 'number' &&
            Number.isFinite(rawDaily.bonesPerMinSnapshot) &&
            rawDaily.bonesPerMinSnapshot >= 0
          ) {
            loadedDaily.bonesPerMinSnapshot = Math.round(rawDaily.bonesPerMinSnapshot);
          }
          deps.getState().dailyGoals = loadedDaily;
        } else {
          deps.getState().dailyGoals = createEmptyDailyGoalsState(todayKey);
        }
        if (deps.getState().packHappiness >= 70) {
          deps.getState().dailyGoals.progress.joyfulReached = 1;
        }
        if (!deps.getState().dogs) deps.getState().dogs = {};
        if (!deps.getState().costs) deps.getState().costs = {};
        const rawEconomyVersion = typeof parsed.breedEconomyVersion === 'number' && Number.isFinite(parsed.breedEconomyVersion)
          ? parsed.breedEconomyVersion
          : 1;
        const shouldResetBreedCosts = rawEconomyVersion < BREED_ECONOMY_VERSION;
        if (shouldResetBreedCosts) {
          migratedBreedEconomy = true;
          if ((deps.getState().bones || 0) < getCurrentBoneCap()) {
            deps.getState().boneCapEverShown = false;
            deps.getState().boneCapReachedNotified = false;
          }
        }
        deps.getState().breedEconomyVersion = BREED_ECONOMY_VERSION;
        Object.keys(BREED_CONFIG).forEach(b => {
          if (deps.getState().dogs[b] === undefined) deps.getState().dogs[b] = 0;
          const savedBreedCost = deps.getState().costs[b];
          if (shouldResetBreedCosts || typeof savedBreedCost !== 'number' || !Number.isFinite(savedBreedCost) || savedBreedCost <= 0) {
            deps.getState().costs[b] = BREED_CONFIG[b].cost;
          } else {
            deps.getState().costs[b] = Math.min(BREED_CONFIG[b].priceCap, savedBreedCost);
          }
        });
        Object.keys(TOY_CONFIG).forEach(t => {
          const savedToyCost = deps.getState().costs[t];
          if (typeof savedToyCost !== 'number' || !Number.isFinite(savedToyCost) || savedToyCost <= 0) {
            deps.getState().costs[t] = TOY_CONFIG[t].baseCost;
          } else {
            deps.getState().costs[t] = Math.max(TOY_CONFIG[t].baseCost, Math.min(TOY_CONFIG[t].priceCap, savedToyCost));
          }
        });
        Object.keys(TREAT_CONFIG).forEach(tr => {
          deps.getState().costs[tr] = TREAT_CONFIG[tr].baseCost;
        });
        loadedValidSave = true;
      } catch (e) {
        if (options?.rethrowOnError) {
          throw e;
        }
        console.error('Failed to load save data, quarantining backup', e);
        deps.setState(fallbackStateSnapshot);
        quarantineCorruptSave(localStorage, saved, e);
        syncQuarantinedBackupUI(true);
      }
      }
    }

    if (loadedValidSave && (!Array.isArray(deps.getState().roster) || deps.getState().roster.length === 0)) {
      deps.getState().roster = [];
      Object.keys(deps.getState().dogs || {}).forEach(rawBreed => {
        const breed = normalizeBreedKey(rawBreed);
        const count = deps.getState().dogs[rawBreed] || 0;
        for (let i = 0; i < count; i++) {
          const isStarterSlot = deps.getState().roster.length === 0 && breed === 'aussie';
          deps.getState().roster.push(createRosterEntry(breed, false, null, isStarterSlot ? 'Biscuit' : null));
        }
      });
      (deps.getState().shinyDogs || []).forEach(shiny => {
        deps.getState().roster.push(createRosterEntry(normalizeBreedKey(shiny.breed), true, shiny.color));
      });
    }

    const activeBoneCap = getCurrentBoneCap();
    if (typeof deps.getState().bones !== 'number' || !Number.isFinite(deps.getState().bones) || deps.getState().bones < 0) {
      deps.getState().bones = 0;
    } else if (deps.getState().bones > activeBoneCap) {
      deps.getState().bones = activeBoneCap;
    }
    if (typeof deps.getState().magicBones !== 'number' || !Number.isFinite(deps.getState().magicBones) || deps.getState().magicBones < 0) {
      deps.getState().magicBones = 0;
    }

    const activeMaxDogs = getMaxDogs();
    if (deps.getState().roster.length > activeMaxDogs) {
      deps.getState().roster = deps.getState().roster.slice(0, activeMaxDogs);
    }

    if (!Array.isArray(deps.getState().dogBox)) {
      deps.getState().dogBox = [];
    } else {
      deps.getState().dogBox = deps.getState().dogBox.filter((d): d is RosterEntry => Boolean(d && typeof d === 'object'));
      if (deps.getState().dogBox.length > DOG_BOX_MAX) {
        deps.getState().dogBox = deps.getState().dogBox.slice(0, DOG_BOX_MAX);
      }
    }

    if (deps.getState().roster.length === 0 && deps.getState().hasSeenIntro) {
      const starterShinyRoll = rollStarterShiny();
      deps.getState().roster.push(createRosterEntry('aussie', starterShinyRoll.isShiny, starterShinyRoll.shinyColor, 'Biscuit'));
      deps.getState().starterBreed = 'aussie';
      deps.getState().starterWasShiny = starterShinyRoll.isShiny;
      deps.getState().namePool = buildShuffledNamePool(new Set(['biscuit']));
    }

    const activeNamesNow = new Set(
      [...deps.getState().roster, ...deps.getState().dogBox]
        .map(d => (typeof d.name === 'string' ? d.name.trim().toLowerCase() : ''))
        .filter(Boolean)
    );
    const curPool = deps.getState().namePool;
    if (!Array.isArray(curPool)) {
      deps.getState().namePool = buildShuffledNamePool(activeNamesNow);
    } else {
      const nextPool = curPool.filter(n => typeof n === 'string' && n.trim().toLowerCase() !== 'biscuit');
      deps.getState().namePool = nextPool;
      const hasExpandedNames = nextPool.some(n => EXPANDED_PUP_NAMES_SET.has(n.trim().toLowerCase()));
      if (!hasExpandedNames) {
        const existingPoolSet = new Set(nextPool.map(n => n.trim().toLowerCase()));
        EXPANDED_PUP_NAMES_100.forEach(name => {
          const lower = name.toLowerCase();
          if (!activeNamesNow.has(lower) && !existingPoolSet.has(lower)) {
            nextPool.push(name);
            existingPoolSet.add(lower);
          }
        });
        for (let i = nextPool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = nextPool[i];
          nextPool[i] = nextPool[j];
          nextPool[j] = tmp;
        }
      }
    }

    if (typeof deps.getState().nextNameIndex !== 'number' || !Number.isFinite(deps.getState().nextNameIndex) || deps.getState().nextNameIndex < 0) {
      deps.getState().nextNameIndex = deps.getState().roster.length % DEFAULT_PUP_NAMES.length;
    } else {
      deps.getState().nextNameIndex = Math.floor(deps.getState().nextNameIndex) % DEFAULT_PUP_NAMES.length;
    }

    const seenDogIds = new Set<string>();
    const sanitizeRosterEntry = (entry: RosterEntry, idx: number, idPrefix: string): void => {
      entry.breed = normalizeBreedKey(entry.breed);
      if (!entry.id || seenDogIds.has(entry.id)) {
        entry.id = `${idPrefix}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
      }
      seenDogIds.add(entry.id);
      entry.name = sanitizeDisplayName(entry.name, generateDefaultName(entry.breed, idx + 1), 24);
      entry.level = sanitizeRosterLevel(entry.level, MAX_DOG_LEVEL);
      if (entry.level >= MAX_DOG_LEVEL) {
        entry.level = MAX_DOG_LEVEL;
        entry.xp = 0;
      } else {
        entry.xp = sanitizeFiniteNonNegative(entry.xp, 0);
        const maxCarryXp = Math.max(0, getXpNeededForLevel(entry.level) - 1);
        if (entry.xp > maxCarryXp) entry.xp = maxCarryXp;
      }
      entry.bonesEarned = sanitizeFiniteNonNegative(entry.bonesEarned, 0);
      entry.digsCompleted = Math.floor(sanitizeFiniteNonNegative(entry.digsCompleted, 0));
      if (typeof entry.isFavorite !== 'boolean') entry.isFavorite = false;
      if (typeof entry.isShiny !== 'boolean') entry.isShiny = false;
      if (entry.shinyColor !== null && typeof entry.shinyColor !== 'string') entry.shinyColor = null;
      if (
        typeof entry.bonusPayout !== 'number' ||
        !Number.isFinite(entry.bonusPayout) ||
        entry.bonusPayout < 0 ||
        typeof entry.bonusScaling !== 'number' ||
        !Number.isFinite(entry.bonusScaling) ||
        entry.bonusScaling < 0 ||
        typeof entry.bonusXp !== 'number' ||
        !Number.isFinite(entry.bonusXp) ||
        entry.bonusXp < 0 ||
        !entry.rollGrade
      ) {
        const rolled = rollDogBonusStats();
        entry.bonusPayout = rolled.bonusPayout;
        entry.bonusScaling = rolled.bonusScaling;
        entry.bonusXp = rolled.bonusXp;
        entry.rollGrade = rolled.rollGrade;
      }
      entry.rerollCount = Math.floor(sanitizeFiniteNonNegative(entry.rerollCount, 0));
      entry.lastPetHappinessAt = clampPastTimestamp(entry.lastPetHappinessAt, Date.now(), 0);
    };

    deps.getState().roster.forEach((entry, idx) => sanitizeRosterEntry(entry, idx, 'dog'));
    deps.getState().dogBox.forEach((entry, idx) => sanitizeRosterEntry(entry, idx, 'boxdog'));
    deps.getState().packPresets = sanitizePackPresets(deps.getState().packPresets, seenDogIds);
    deps.getState().parkPresets = sanitizeParkPresets(deps.getState().parkPresets);

    const loadedCamAngle = typeof deps.getState().cameraAngle === 'number' && Number.isFinite(deps.getState().cameraAngle)
      ? deps.getState().cameraAngle
      : 0;
    const loadedCamZoom = typeof deps.getState().zoomLevel === 'number' && Number.isFinite(deps.getState().zoomLevel)
      ? deps.getState().zoomLevel
      : 1;
    deps.setCamera(loadedCamAngle, loadedCamZoom);

    if (typeof deps.getState().lifetimeBones !== 'number' || !Number.isFinite(deps.getState().lifetimeBones) || deps.getState().lifetimeBones < 0) {
      deps.getState().lifetimeBones = Math.max(0, deps.getState().bones || 0);
    }

    if (!Array.isArray(deps.getState().uniqueBreedsOwned)) {
      deps.getState().uniqueBreedsOwned = [];
    }
    deps.getState().roster.forEach(entry => {
      if (entry && entry.breed) recordOwnedBreed(entry.breed);
    });
    deps.getState().dogBox.forEach(entry => {
      if (entry && entry.breed) recordOwnedBreed(entry.breed);
    });

    rebuildTileDetails();
    syncBreedCountsFromRoster();
    rebuildCanvasDogsFromRoster();
    resize(true);

    hasLoadedGame = true;
    loadedFromExistingSave = loadedValidSave;
    if (!document.hidden) {
      handleReturnToGame(Date.now());
    }
    if (migratedBreedEconomy) {
      requestSave();
    }
  }

  const SAVE_COOLDOWN_MS = 1200;
  let pendingSaveTimeout: ReturnType<typeof setTimeout> | null = null;
  let lastWrittenSaveAt = 0;
  let lastStorageErrorWarnAt = 0;

  function saveGameAt(timestampMs = Date.now()): void {
    const cam = deps.getCamera();
    deps.getState().cameraAngle = cam.angle;
    deps.getState().zoomLevel = cam.zoom;
    deps.getState().lastSaveTime = timestampMs;
    lastWrittenSaveAt = timestampMs;
    if (pendingSaveTimeout) {
      clearTimeout(pendingSaveTimeout);
      pendingSaveTimeout = null;
    }
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(deps.getState()));
    } catch {
      const warnNow = Date.now();
      if (warnNow - lastStorageErrorWarnAt > 60_000) {
        lastStorageErrorWarnAt = warnNow;
        showSaveBackupStatus(
          'Browser storage is full or restricted — autosave could not write. Use Export Save in Settings to back up your park.',
          true
        );
      }
    }
  }

  function saveGame(): void {
    saveGameAt(Date.now());
  }

  function requestSave(): void {
    if (!hasLoadedGame || !hasSettledInitialReturn || document.hidden || isSettlingAwayProgress) {
      return;
    }
    const now = Date.now();
    if (
      typeof deps.getState().lastSaveTime === 'number' &&
      Number.isFinite(deps.getState().lastSaveTime) &&
      (now - deps.getState().lastSaveTime) / 1000 > AWAY_MIN_SECONDS
    ) {
      handleReturnToGame(now);
      return;
    }
    const cam = deps.getCamera();
    deps.getState().cameraAngle = cam.angle;
    deps.getState().zoomLevel = cam.zoom;
    deps.getState().lastSaveTime = now;
    const elapsed = now - lastWrittenSaveAt;
    if (elapsed >= SAVE_COOLDOWN_MS) {
      saveGameAt(now);
    } else if (!pendingSaveTimeout) {
      pendingSaveTimeout = setTimeout(() => {
        pendingSaveTimeout = null;
        if (!hasLoadedGame || !hasSettledInitialReturn || document.hidden || isSettlingAwayProgress) {
          return;
        }
        saveGame();
      }, SAVE_COOLDOWN_MS - elapsed);
    }
  }

  function handleLeaveGame(now = Date.now()): void {
    if (!hasLoadedGame || !hasSettledInitialReturn || isSettlingAwayProgress) {
      return;
    }
    saveGameAt(now);
  }

  const parkArrivalBannerEl = document.getElementById('parkArrivalBanner');
  const parkArrivalTitleEl = document.getElementById('parkArrivalTitle');
  const parkArrivalMetaEl = document.getElementById('parkArrivalMeta');
  let parkArrivalDelayTimer: number | null = null;
  let parkArrivalHideTimer: number | null = null;
  let pendingParkArrivalBanner = false;
  let lastParkArrivalShownAt = 0;

  function isArrivalBlockedByModal(): boolean {
    return (
      isModalCurrentlyOpen('introModal') ||
      isModalCurrentlyOpen('offlineModal') ||
      isModalCurrentlyOpen('weeklyScoreModal') ||
      isModalCurrentlyOpen('helpModal') ||
      Boolean(activeOfflineModalSummary)
    );
  }

  function showParkArrivalBanner(force = false): void {
    if (!parkArrivalBannerEl) return;
    if (!force && (document.hidden || isArrivalBlockedByModal())) {
      pendingParkArrivalBanner = true;
      return;
    }
    const now = Date.now();
    if (!force && now - lastParkArrivalShownAt < 4000) return;
    lastParkArrivalShownAt = now;
    pendingParkArrivalBanner = false;

    if (parkArrivalDelayTimer !== null) {
      window.clearTimeout(parkArrivalDelayTimer);
      parkArrivalDelayTimer = null;
    }
    if (parkArrivalHideTimer !== null) {
      window.clearTimeout(parkArrivalHideTimer);
      parkArrivalHideTimer = null;
    }

    const parkLabel = getActiveParkName();
    const weather = getCurrentWeather();
    const tod = getTimeOfDayInfo();
    if (parkArrivalTitleEl) parkArrivalTitleEl.textContent = parkLabel;
    if (parkArrivalMetaEl) parkArrivalMetaEl.textContent = `${weather.name} • ${tod.name}`;

    parkArrivalBannerEl.classList.remove('is-visible', 'is-fading');
    // Force reflow so rapid re-triggers (e.g. tapping signpost) replay the entrance smoothly
    void parkArrivalBannerEl.offsetWidth;
    parkArrivalBannerEl.classList.add('is-visible');

    parkArrivalHideTimer = window.setTimeout(() => {
      parkArrivalHideTimer = null;
      parkArrivalBannerEl.classList.remove('is-visible');
      parkArrivalBannerEl.classList.add('is-fading');
    }, 2650);
  }

  function scheduleParkArrivalBanner(delayMs = 450): void {
    if (!parkArrivalBannerEl) return;
    if (parkArrivalDelayTimer !== null) {
      window.clearTimeout(parkArrivalDelayTimer);
      parkArrivalDelayTimer = null;
    }
    parkArrivalDelayTimer = window.setTimeout(() => {
      parkArrivalDelayTimer = null;
      showParkArrivalBanner(false);
    }, Math.max(0, delayMs));
  }

  function flushPendingArrivalBanner(delayMs = 240): void {
    if (!pendingParkArrivalBanner) return;
    if (isArrivalBlockedByModal()) return;
    scheduleParkArrivalBanner(delayMs);
  }

  function handleReturnToGame(now = Date.now()): void {
    if (!hasLoadedGame || document.hidden || isSettlingAwayProgress) {
      return;
    }

    // Deduplicate overlapping lifecycle events (load, visibilitychange, pageshow)
    // firing within the same return session.
    if (hasSettledInitialReturn && now - lastReturnHandledAt < 500) {
      return;
    }
    lastReturnHandledAt = now;

    deps.onResetFrameClock();
    audioEngine.resumeIfAllowed();

    if (!hasSettledInitialReturn && !loadedFromExistingSave) {
      recordCheckInIfEligible(now);
      deps.getState().lastSaveTime = now;
      hasSettledInitialReturn = true;
      refreshGoalBadges();
      refreshParkScoreHUD(now, false);
      saveGameAt(now);
      return;
    }

    const prevSaveMs = Number(deps.getState().lastSaveTime) || 0;
    const awaySeconds = prevSaveMs > 0 ? Math.max(0, (now - prevSaveMs) / 1000) : 0;
    const isInitialEntry = !hasSettledInitialReturn;
    const settled = settleAwayProgressSinceLastSave(now);
    hasSettledInitialReturn = true;
    const recordedCheckIn = recordCheckInIfEligible(now);
    syncTodayCheckInToWeeklyParkScore(now);
    syncDailyGoalsToWeeklyParkScore(now);
    refreshParkScoreHUD(now, false);
    if (recordedCheckIn) {
      refreshGoalBadges();
    }
    if (!settled) {
      saveGameAt(now);
      maybeShowWeeklyScoreModal();
    } else if (recordedCheckIn) {
      saveGameAt(now);
    }
    if ((isInitialEntry && deps.getState().hasSeenIntro) || awaySeconds >= 10) {
      scheduleParkArrivalBanner(settled ? 260 : 520);
    }
  }

  setInterval(() => {
    if (!hasLoadedGame || document.hidden || isSettlingAwayProgress) {
      return;
    }
    const now = Date.now();
    if (!hasSettledInitialReturn) {
      handleReturnToGame(now);
      return;
    }
    if (
      typeof deps.getState().lastSaveTime === 'number' &&
      Number.isFinite(deps.getState().lastSaveTime) &&
      (now - deps.getState().lastSaveTime) / 1000 > AWAY_MIN_SECONDS
    ) {
      handleReturnToGame(now);
      return;
    }
    saveGameAt(now);
  }, 10000);

  const capGlobal = (window as Window & {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
  }).Capacitor;
  const isNativeCapacitor = Boolean(
    (capGlobal && typeof capGlobal.isNativePlatform === 'function' && capGlobal.isNativePlatform()) ||
    window.location.protocol === 'capacitor:'
  );
  const isAppleTouchDevice =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
    (isNativeCapacitor && capGlobal?.getPlatform?.() === 'ios');
  const isStandalonePwa =
    isNativeCapacitor ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    (typeof window.matchMedia === 'function' && (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches
    ));
  const isNativeIosApp = isNativeCapacitor && isAppleTouchDevice;
  document.documentElement.classList.toggle('ios-device', isAppleTouchDevice);
  document.documentElement.classList.toggle('pwa-standalone', isStandalonePwa);
  document.documentElement.classList.toggle('ios-native-app', isNativeIosApp);

  const iosTopEdgeCapEl = document.getElementById('iosTopEdgeCap');
  if (isAppleTouchDevice && isStandalonePwa && !isNativeIosApp && iosTopEdgeCapEl) {
    const flushIosTopEdgeCap = (): void => {
      window.requestAnimationFrame(() => {
        void iosTopEdgeCapEl.offsetHeight;
      });
    };
    window.addEventListener('load', flushIosTopEdgeCap, { once: true });
    window.addEventListener('pageshow', flushIosTopEdgeCap);
  }

  const pwaSnapshotCoverEl = document.getElementById('pwaSnapshotCover');
  let pwaResumeTimer: number | null = null;
  let pwaRevealRafId: number | null = null;
  let pwaRevealDeadline = 0;
  let pwaRevealStableFrames = 0;
  let pwaRevealLastKey = '';

  function cancelPendingPwaReveal(): void {
    if (pwaRevealRafId !== null) {
      window.cancelAnimationFrame(pwaRevealRafId);
      pwaRevealRafId = null;
    }
    pwaRevealStableFrames = 0;
    pwaRevealLastKey = '';
  }

  function showPwaSnapshotCover(): void {
    if (!isStandalonePwa || !pwaSnapshotCoverEl) return;
    if (isSplashOverlayOpaque()) return;
    cancelPendingPwaReveal();
    if (pwaResumeTimer !== null) {
      window.clearTimeout(pwaResumeTimer);
      pwaResumeTimer = null;
    }
    const root = document.documentElement;
    root.classList.remove('pwa-resuming');
    root.classList.add('pwa-backgrounded');
    syncRootBackgroundColor();
    // Force a synchronous layout/style flush so iOS WebKit paints the dark branded
    // cover before capturing its Home Screen app snapshot.
    void pwaSnapshotCoverEl.offsetHeight;
  }

  function finishHidePwaSnapshotCover(): void {
    cancelPendingPwaReveal();
    const root = document.documentElement;
    if (!root.classList.contains('pwa-backgrounded') && !root.classList.contains('pwa-resuming')) {
      return;
    }
    if (pwaResumeTimer !== null) {
      window.clearTimeout(pwaResumeTimer);
      pwaResumeTimer = null;
    }
    root.classList.remove('pwa-backgrounded');
    root.classList.add('pwa-resuming');
    syncRootBackgroundColor();
    pwaResumeTimer = window.setTimeout(() => {
      pwaResumeTimer = null;
      root.classList.remove('pwa-resuming');
    }, 180);
  }

  function hidePwaSnapshotCover(): void {
    const root = document.documentElement;
    if (!root.classList.contains('pwa-backgrounded') && !root.classList.contains('pwa-resuming')) {
      return;
    }
    if (!root.classList.contains('pwa-backgrounded')) {
      finishHidePwaSnapshotCover();
      return;
    }
    // Hold the dark snapshot cover across the first few animation frames on resume until
    // iOS/WebKit finishes settling its viewport & canvas box (eliminates transient stretched frames).
    cancelPendingPwaReveal();
    pwaRevealDeadline = performance.now() + 420;
    const waitUntilViewportSettled = (): void => {
      pwaRevealRafId = null;
      if (document.hidden || !root.classList.contains('pwa-backgrounded')) {
        return;
      }
      resetPhantomScroll();
      resize(true);
      const rect = canvas.getBoundingClientRect();
      const cw = Math.round(rect.width || 0);
      const ch = Math.round(rect.height || 0);
      const winW = Math.round(window.innerWidth || 0);
      const winH = Math.round(window.innerHeight || 0);
      const vvScale = window.visualViewport ? window.visualViewport.scale : 1;
      const vvW = window.visualViewport ? Math.round(window.visualViewport.width) : winW;
      const key = `${cw}x${ch}|${winW}x${winH}|${vvW}`;
      const layoutSynced =
        cw > 0 &&
        ch > 0 &&
        Math.abs(cw - deps.getViewport().w) <= 2 &&
        Math.abs(ch - deps.getViewport().h) <= 2 &&
        Math.abs(cw - winW) <= 4 &&
        Math.abs(vvScale - 1) <= 0.03;

      if (layoutSynced && key === pwaRevealLastKey) {
        pwaRevealStableFrames += 1;
      } else {
        pwaRevealStableFrames = 0;
        pwaRevealLastKey = key;
      }

      if (pwaRevealStableFrames >= 2 || performance.now() >= pwaRevealDeadline) {
        finishHidePwaSnapshotCover();
        return;
      }
      pwaRevealRafId = window.requestAnimationFrame(waitUntilViewportSettled);
    };
    pwaRevealRafId = window.requestAnimationFrame(waitUntilViewportSettled);
  }

  document.addEventListener('visibilitychange', () => {
    const now = Date.now();
    if (document.hidden) {
      showPwaSnapshotCover();
      updateAmbientBed();
      handleLeaveGame(now);
    } else {
      handleReturnToGame(now);
      resetPhantomScroll();
      resize(true);
      hidePwaSnapshotCover();
      scheduleViewportSettle();
    }
  });

  window.addEventListener('pageshow', (e: PageTransitionEvent) => {
    if (!document.hidden) {
      if (e.persisted) {
        handleReturnToGame(Date.now());
      }
      resetPhantomScroll();
      resize(true);
      hidePwaSnapshotCover();
      scheduleViewportSettle();
    }
  });

  window.addEventListener('focus', () => {
    if (!document.hidden) {
      resetPhantomScroll();
      resize(true);
      hidePwaSnapshotCover();
      scheduleViewportSettle();
    }
  });

  window.addEventListener('pagehide', () => {
    showPwaSnapshotCover();
    handleLeaveGame(Date.now());
  });

  window.addEventListener('beforeunload', () => {
    handleLeaveGame(Date.now());
  });

  function formatAwardedBones(amount: number): string {
    const safe = Math.max(0, Number(amount) || 0);
    return Math.round(safe).toLocaleString();
  }

  function showOfflineModal(summary: AwayProgressSummary): void {
    activeOfflineModalSummary = {
      actualEarned: summary.actualEarned,
      actualMagicEarned: summary.actualMagicEarned || 0,
      bonusMagicEarned: summary.bonusMagicEarned || 0,
      estimatedDigs: summary.estimatedDigs,
      foundTreasures: [...summary.foundTreasures],
      moodBefore: summary.moodBefore,
      moodAfter: summary.moodAfter,
      overnightRestSec: summary.overnightRestSec || 0,
      offlineXpTotal: summary.offlineXpTotal || 0,
      offlineLevelUps: summary.offlineLevelUps || 0
    };

    const modal = document.getElementById('offlineModal');
    const text = document.getElementById('offlineEarnings');
    const closeBtn = document.getElementById('btnCloseOffline');
    if (closeBtn) {
      closeBtn.textContent =
        (summary.actualMagicEarned || 0) > 0 ||
        (summary.offlineXpTotal || 0) > 0 ||
        summary.foundTreasures.length > 0
          ? 'Claim Rewards'
          : 'Claim Bones';
    }
    if (text) {
      text.innerHTML = '';

      if (summary.actualEarned > 0 || ((summary.actualMagicEarned || 0) <= 0 && (summary.offlineXpTotal || 0) <= 0)) {
        const bonesLine = document.createElement('div');
        bonesLine.innerHTML = `<span class="pp-inline-pair"><span>+${formatAwardedBones(summary.actualEarned)}</span>${uiIconHtml('hudBone')}</span>`;
        text.appendChild(bonesLine);
      }

      if ((summary.actualMagicEarned || 0) > 0) {
        const magicLine = document.createElement('div');
        magicLine.className = 'offline-magic-line';
        const bonusSuffix = (summary.bonusMagicEarned || 0) > 0
          ? ` <span class="offline-magic-bonus">(+${summary.bonusMagicEarned!.toLocaleString()} pack bonus)</span>`
          : '';
        magicLine.innerHTML = `<span class="pp-inline-pair"><span>+${summary.actualMagicEarned.toLocaleString()}</span>${uiIconHtml('hudMagicBone')}<span>Magic Bones</span></span>${bonusSuffix}`;
        text.appendChild(magicLine);
      }

      if ((summary.offlineXpTotal || 0) > 0) {
        const xpLine = document.createElement('div');
        xpLine.className = 'offline-xp-line';
        const lvlSuffix = (summary.offlineLevelUps || 0) > 0
          ? ` (${summary.offlineLevelUps} Level Up${summary.offlineLevelUps === 1 ? '' : 's'}!)`
          : '';
        xpLine.textContent = `+${summary.offlineXpTotal!.toLocaleString()} Pack XP${lvlSuffix}`;
        text.appendChild(xpLine);
      }

      if (
        typeof summary.moodBefore === 'number' &&
        typeof summary.moodAfter === 'number' &&
        summary.moodBefore - summary.moodAfter >= 2
      ) {
        const moodLine = document.createElement('div');
        moodLine.className = 'offline-mood-note';
        moodLine.textContent = (summary.overnightRestSec || 0) >= 600
          ? `Overnight Rest (10 PM – 7 AM) paused decay while you slept. During daytime hours, Pack Happiness cooled from ${summary.moodBefore}% to ${summary.moodAfter}%.`
          : `Your pups missed you — Pack Happiness cooled from ${summary.moodBefore}% to ${summary.moodAfter}%. Pet or treat them to perk them right back up!`;
        text.appendChild(moodLine);
      } else if (
        typeof summary.moodAfter === 'number' &&
        (summary.overnightRestSec || 0) >= 1800
      ) {
        const moodLine = document.createElement('div');
        moodLine.className = 'offline-mood-note offline-mood-note-rest';
        moodLine.textContent = `Your pack rested peacefully overnight (10 PM – 7 AM) — Pack Happiness stayed cozy at ${summary.moodAfter}%!`;
        text.appendChild(moodLine);
      }

      summary.foundTreasures.forEach(foundTreasure => {
        const card = document.createElement('div');
        card.className = 'offline-treasure-card';
        if (foundTreasure.kind === 'jackpot') {
          card.innerHTML = `
            <div class="offline-treasure-info">
              <div class="offline-treasure-kicker">Treasure Found While Away | Vault Mastered</div>
              <div class="offline-treasure-name">Treasure Jackpot: ${magicInlineHtml(`+${foundTreasure.magicBones.toLocaleString()}`)} Magic Bones</div>
              <div class="offline-treasure-meta">All 16 Treasures are already at Rank V (MAX). See details in the Treasures tab.</div>
            </div>
          `;
        } else {
          const { def, prevRank, newRank, completedSetName } = foundTreasure;
          const meta = RARITY_META[def.rarity];
          const progressTag = prevRank <= 0
            ? 'New Discovery | Rank I'
            : `Rank ${getRankRoman(prevRank)} → Rank ${getRankRoman(newRank)}`;

          const thumbCanvas = document.createElement('canvas');
          thumbCanvas.className = 'offline-treasure-thumb';
          thumbCanvas.setAttribute('role', 'img');
          thumbCanvas.setAttribute('aria-label', def.name);
          renderTreasureCanvasFrame(thumbCanvas, def.id, def.rarity, 64);

          const info = document.createElement('div');
          info.className = 'offline-treasure-info';
          info.innerHTML = `
            <div class="offline-treasure-kicker">Treasure Found While Away | ${progressTag}</div>
            <div class="offline-treasure-name">${def.name}</div>
            <div class="offline-treasure-meta"><span style="color: ${meta.color};">${def.rarity}</span> | See details in the Treasures tab.</div>
            ${completedSetName ? `<div class="offline-treasure-meta" style="color: #55efc4;">Set Bonus Activated: ${completedSetName}!</div>` : ''}
          `;

          card.appendChild(thumbCanvas);
          card.appendChild(info);
        }
        text.appendChild(card);
      });
    }
    if (modal) {
      modal.style.display = 'flex';
    }
    syncRootBackgroundColor();
  }

  function closeOfflineModal(): void {
    const modal = document.getElementById('offlineModal');
    if (modal) modal.style.display = 'none';
    activeOfflineModalSummary = null;
    syncRootBackgroundColor();
    flushQueuedAwayProgressIfReady();
    if (!maybeShowWeeklyScoreModal()) {
      flushPendingArrivalBanner(220);
    }
    updateUI();
  }

  document.getElementById('btnCloseOffline')?.addEventListener('click', () => {
    closeOfflineModal();
  });


  const saveBackupStatusEl = document.getElementById('saveBackupStatus');
  const quarantinedBackupRowEl = document.getElementById('quarantinedBackupRow');
  let saveBackupStatusTimer: number | null = null;
  function showSaveBackupStatus(message: string, isError = false): void {
    if (!saveBackupStatusEl) return;
    saveBackupStatusEl.textContent = message;
    saveBackupStatusEl.classList.toggle('is-error', isError);
    saveBackupStatusEl.style.display = 'block';
    if (saveBackupStatusTimer !== null) {
      window.clearTimeout(saveBackupStatusTimer);
    }
    saveBackupStatusTimer = window.setTimeout(() => {
      saveBackupStatusEl.style.display = 'none';
      saveBackupStatusTimer = null;
    }, 6500);
  }

  function syncQuarantinedBackupUI(announceIfFound = false): void {
    const rawBackup = readQuarantinedCorruptSave(localStorage);
    const hasBackup = Boolean(rawBackup);
    if (quarantinedBackupRowEl) {
      quarantinedBackupRowEl.style.display = hasBackup ? 'flex' : 'none';
    }
    if (announceIfFound && hasBackup) {
      showSaveBackupStatus(
        'A corrupted save was detected and quarantined safely. You can download it from Settings -> Local Save Backup.',
        true
      );
    }
  }

  function downloadQuarantinedBackup(): void {
    initAudio();
    const rawBackup = readQuarantinedCorruptSave(localStorage);
    if (!rawBackup) {
      syncQuarantinedBackupUI(false);
      return;
    }
    try {
      const blob = new Blob([rawBackup], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pupperpark-quarantined-backup-${getLocalDateKey(Date.now())}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      sfx.collect();
      showSaveBackupStatus('Downloaded quarantined save backup.');
    } catch {
      sfx.thud();
      showSaveBackupStatus('Could not download quarantined backup on this device.', true);
    }
  }

  function clearQuarantinedBackup(): void {
    initAudio();
    try {
      localStorage.removeItem(CORRUPT_SAVE_BACKUP_KEY);
    } catch {
      // Ignore restricted storage environments
    }
    syncQuarantinedBackupUI(false);
    sfx.uiClick();
    showSaveBackupStatus('Cleared quarantined backup from local storage.');
  }

  function exportSaveToFile(): void {
    initAudio();
    const exportNow = Date.now();
    saveGameAt(exportNow);
    const payload = {
      app: 'PupperPark',
      formatVersion: 1,
      exportedAt: exportNow,
      save: deps.getState()
    };
    try {
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pupperpark-save-${getLocalDateKey(exportNow)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      sfx.collect();
      showSaveBackupStatus(`Save exported! (${deps.getState().roster.length} pups, ${Math.floor(deps.getState().bones).toLocaleString()} Bones)`);
    } catch {
      sfx.thud();
      showSaveBackupStatus('Could not export save file on this device.', true);
    }
  }

  function importSaveFromJsonText(rawText: string): void {
    const extracted = extractImportSaveCandidate(rawText);
    if (!extracted.ok) {
      sfx.thud();
      showSaveBackupStatus(extracted.error, true);
      return;
    }

    const importNow = Date.now();
    const preSanitizedCore = sanitizeCoreSaveFields(extracted.data, importNow);
    const sanitizedImport: Record<string, unknown> = {
      ...extracted.data,
      prestigeLevel: preSanitizedCore.prestigeLevel,
      totalPrestiges: preSanitizedCore.totalPrestiges,
      prestigeBonusTotal: preSanitizedCore.prestigeBonusTotal,
      bones: preSanitizedCore.bones,
      magicBones: preSanitizedCore.magicBones,
      lifetimeBones: preSanitizedCore.lifetimeBones,
      lifetimeMagicBones: preSanitizedCore.lifetimeMagicBones,
      runBonesEarned: preSanitizedCore.runBonesEarned,
      runBoneCapReached: preSanitizedCore.runBoneCapReached,
      parkExpanded: preSanitizedCore.parkExpanded,
      onboarding: preSanitizedCore.onboarding,
      parkName: sanitizeDisplayName(extracted.data.parkName, 'PupperPark', 24),
      freshBallUntil: clampFutureUntilTimestamp(extracted.data.freshBallUntil, importNow, FRESH_BALL_DURATION_MS),
      freshDuckUntil: clampFutureUntilTimestamp(extracted.data.freshDuckUntil, importNow, FRESH_DUCK_DURATION_MS),
      freshFrisbeeUntil: clampFutureUntilTimestamp(extracted.data.freshFrisbeeUntil, importNow, FRESH_FRISBEE_DURATION_MS),
      lastSaveTime: importNow,
      isDraftingPerk: false,
      isPlacingDecor: false,
      activeDecorType: null,
      isMovingDecor: false,
      movingDecorIndex: null,
      isPaintingTiles: false
    };

    let serializedImport: string;
    try {
      serializedImport = JSON.stringify(sanitizedImport);
    } catch {
      sfx.thud();
      showSaveBackupStatus('Could not serialize imported save file.', true);
      return;
    }

    // Snapshot previous park before resetting so any import failure rolls back cleanly
    const prevSavedRaw = (() => {
      try {
        return localStorage.getItem(SAVE_STORAGE_KEY);
      } catch {
        return null;
      }
    })();
    const prevLiveFallbackRaw = (() => {
      try {
        return JSON.stringify(deps.getState());
      } catch {
        return null;
      }
    })();

    try {
      // Reset live state cleanly first so no fields from the previous park leak into the import
      performReset(0, 0);
      localStorage.setItem(SAVE_STORAGE_KEY, serializedImport);
      loadGame({ rethrowOnError: true });
      deps.getNav().invalidateNavCache();
      renderDogsShop();
      renderRosterTab();
      renderTreasuresTab();
      renderGoalsTab();
      updateUI();
      saveGameAt(importNow);
      sfx.shiny();
      showSaveBackupStatus(
        `Save imported! Restored ${deps.getState().roster.length} pups, ${Math.floor(deps.getState().bones).toLocaleString()} Bones & ${Math.floor(deps.getState().magicBones).toLocaleString()} Magic.`
      );
    } catch (err) {
      console.error('Failed to import save file, rolling back to previous park', err);
      const rollbackPayload = prevSavedRaw ?? prevLiveFallbackRaw;
      try {
        performReset(0, 0);
        if (rollbackPayload) {
          localStorage.setItem(SAVE_STORAGE_KEY, rollbackPayload);
        } else {
          localStorage.removeItem(SAVE_STORAGE_KEY);
        }
        loadGame();
        deps.getNav().invalidateNavCache();
        renderDogsShop();
        renderRosterTab();
        renderTreasuresTab();
        renderGoalsTab();
        updateUI();
      } catch (rollbackErr) {
        console.error('Rollback after failed save import failed', rollbackErr);
      }
      sfx.thud();
      showSaveBackupStatus('Failed to load imported save file — your previous park was preserved.', true);
    }
  }

  document.getElementById('btnExportSave')?.addEventListener('click', exportSaveToFile);
  document.getElementById('btnDownloadQuarantinedSave')?.addEventListener('click', downloadQuarantinedBackup);
  document.getElementById('btnClearQuarantinedSave')?.addEventListener('click', clearQuarantinedBackup);
  syncQuarantinedBackupUI(false);
  const importSaveInput = document.getElementById('importSaveInput') as HTMLInputElement | null;
  document.getElementById('btnImportSave')?.addEventListener('click', () => {
    initAudio();
    if (!importSaveInput) return;
    importSaveInput.value = '';
    importSaveInput.click();
  });
  importSaveInput?.addEventListener('change', () => {
    const file = importSaveInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      importSaveFromJsonText(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      sfx.thud();
      showSaveBackupStatus('Could not read the selected save file.', true);
    };
    reader.readAsText(file);
  });


  function hasActiveOfflineModal(): boolean {
    return Boolean(activeOfflineModalSummary);
  }

  function markPendingArrivalBanner(): void {
    pendingParkArrivalBanner = true;
  }

  function resetSessionTracking(nowMs: number, markSettledAndLoaded = false): void {
    queuedAwayProgress = null;
    activeOfflineModalSummary = null;
    lastReturnHandledAt = nowMs;
    if (markSettledAndLoaded) {
      hasSettledInitialReturn = true;
      loadedFromExistingSave = true;
    }
  }

  return {
    isModalCurrentlyOpen,
    flushQueuedAwayProgressIfReady,
    loadGame,
    saveGameAt,
    saveGame,
    requestSave,
    showParkArrivalBanner,
    scheduleParkArrivalBanner,
    flushPendingArrivalBanner,
    markPendingArrivalBanner,
    closeOfflineModal,
    hasActiveOfflineModal,
    resetSessionTracking,
    isAppleTouchDevice,
    isStandalonePwa,
    iosTopEdgeCapEl
  };
}
