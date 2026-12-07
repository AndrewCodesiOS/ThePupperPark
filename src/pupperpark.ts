import { drawIllustratedDog } from './dogArt';
import {
  BASE_TREASURE_CHANCE,
  BREED_BY_KEY,
  BREED_ECONOMY_VERSION,
  BREED_LIST,
  BreedDefinition,
  BreedRoleTag,
  BreedTier,
  BreedTraitSpec,
  getBreedPackWeatherAuras,
  getBreedWeatherAffinities,
  getMatchingPackWeatherAura,
  getMatchingWeatherAffinity,
  weatherMatchesAffinity
} from './breeds';
import { buildDecorReport } from './decorReport';
import {
  ParkExpansionCutscene,
  type ExpansionCutsceneCallbacks
} from './render/expansionCutscene';
import {
  ParkPrestigeCutscene,
  type PrestigeCutsceneCallbacks
} from './render/prestigeCutscene';
import {
  PACK_AURA_CAPS,
  type PackAuraContext,
  type PackTraitBonuses,
  buildPackSynergyReport,
  computePackCozyFloorBonus,
  computePackTraitBonuses,
  formatWeatherLabel
} from './packAuras';
import {
  FULL_MOON_BONE_MULT,
  FULL_MOON_MAGIC_ADD,
  FULL_MOON_SHINY_MULT,
  WeatherId,
  computeInitialSnowCover,
  getAuroraWindowForWeek,
  getWeatherIdForHour,
  isFullMoonDay,
  stepSnowCover
} from './weather';
import {
  buildOfflineTimelineSlices,
  computeAwakeElapsedMs,
  getTreatAppetiteInfo,
  isOvernightRestAt,
  type TreatAppetiteInfo,
  type TreatAppetiteState
} from './offlineSim';
import {
  BEAUTY_SCORE_CAP,
  CARE_SCORE_CAP,
  FULL_CHECKIN_SCORE_CAP,
  GOALS_SCORE_CAP,
  HAPPINESS_SCORE_CAP,
  MAX_PARK_SCORE,
  computeWeeklyParkScore,
  createEmptyWeeklyParkScoreState,
  formatResetCountdown,
  formatWeekRangeLabel,
  getNextSundayResetMs,
  getParkScoreTier,
  getWeekDateKeys,
  integrateHappinessSegment,
  sanitizeWeeklyParkScoreState,
  type ParkScoreBeautySnapshot,
  type ParkScoreBreakdown,
  type ParkScoreTierId,
  type WeeklyParkScoreState
} from './parkScore';
import { computeStereoPan, createAudioEngine, normalizeSfxVolume } from './audioEngine';
import { renderTreasureCanvasFrame, startAnimatedTreasureCanvas } from './treasureArt';
import {
  TREASURE_SETS,
  RARITY_META,
  MAX_RELIC_RANK,
  MAXED_TREASURE_JACKPOT_MAGIC,
  TreasureSetId,
  OfflineTreasureResult,
  TreasureBonuses,
  computeTreasureBonuses,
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
  rollSingleWeightedTreasure,
  rollWeightedTreasureOptions
} from './treasures';
import {
  ACHIEVEMENTS,
  ALL_ACHIEVEMENTS_ID,
  AchievementFilter,
  CHECKIN_COOLDOWN_MS,
  DAILY_BONUS_MAGIC,
  DailyGoalMetric,
  DailyGoalsState,
  GoalSnapshot,
  createEmptyDailyGoalsState,
  formatCountdownToMidnight,
  formatGoalProgress,
  getDailyGoalsForDate,
  getLocalDateKey,
  getMsUntilLocalMidnight,
  getPreviousLocalDateKey
} from './goals';
import { MAGIC_SPARK_INLINE_SVG, getGoalIconDataUrl } from './goalIcons';
import {
  BASE_OFFLINE_MAGIC_FACTOR,
  DOG_LEVEL_BASE_MAX_MULT,
  DOG_LEVEL_BASE_RATE,
  DOG_LEVEL_SPECIALIST_MAX_MULT,
  PRESTIGE_SHINY_BOOST_CAP,
  STARTER_SHINY_ODDS,
  computeDogLevelBonusMult,
  computeManualTapBones,
  getEffectiveBoneCap,
  getEffectiveRerollShinyOdds as computeEffectiveRerollShinyOdds,
  getEffectiveSpawnShinyOdds as computeEffectiveSpawnShinyOdds,
  getPrestigeBoneMult,
  getPrestigeMagicMult,
  getPrestigeShinyBoost,
  getPrestigeXpMult,
  normalizePrestigeBonus,
  normalizePrestigeLevel,
  scaleMagicDrop,
  scaleMagicReward
} from './economy';
import {
  PrestigeLegacyMilestone,
  buildPrestigedState,
  canPrestigePark,
  canRecruitNewDog,
  getPrestigePreview,
  getSafeMaxActiveDogs
} from './prestige';
import { clampPastTimestamp, resolveMonotonicDateKey, sanitizePrestigeFields } from './saveSanitizer';
import { createDefaultPackPresets } from './packPresets';
import { createDefaultParkPresets } from './parkPresets';
import { createParkPresetsUI } from './ui/parkPresetsUI';
import {
  HUD_BONE_PRESETS,
  UiIconId,
  boneInlineHtml,
  drawHudStyleBone,
  hydrateStaticUiIcons,
  magicInlineHtml,
  setHtmlIfChanged,
  uiIconHtml
} from './uiIcons';
import { ShopArtId, getDogPortraitDataUrl, getShopArtDataUrl, hydrateStaticShopArt } from './shopArt';
import {
  BARK_TEXT_DURATION,
  BARK_WORDS,
  BASE_DIG_XP,
  BASE_GRID_SIZE,
  BASE_MAGIC_DIG_XP,
  BASE_PET_HAPPINESS_GAIN,
  BASE_PET_XP,
  BASE_SLIDE_XP,
  BASE_SWIM_XP,
  BASE_TILE_H,
  BASE_TILE_W,
  BASE_TOY_PLAY_XP,
  BREED_CONFIG,
  CustomTileStyle,
  DAY_SLEEP_COOLDOWN_MAX_SEC,
  DAY_SLEEP_COOLDOWN_MIN_SEC,
  DAY_SLEEP_MAX_SEC,
  DAY_SLEEP_MIN_SEC,
  DOGHOUSE_LIGHTS_COST,
  DOGHOUSE_TILE,
  DOG_BARK_MAX_COOLDOWN,
  DOG_BARK_MIN_COOLDOWN,
  DecorRotation,
  DecorType,
  GRAND_DOGHOUSE_ANCHOR,
  MANOR_COLOR_PALETTES,
  MANOR_COLOR_UPGRADES,
  MAX_DIG_POWER,
  MAX_DOG_LEVEL,
  MAX_IDLE_MULTIPLIER,
  MAX_MAGIC_CHANCE,
  MAX_SPEED_MULTIPLIER,
  ManorColorId,
  ManorColorUpgradeId,
  MushroomColorId,
  NIGHT_SLEEP_CHANCE,
  NIGHT_SLEEP_END_HOUR,
  NIGHT_SLEEP_MAX_MS,
  NIGHT_SLEEP_MIN_MS,
  NIGHT_SLEEP_START_HOUR,
  PARK_EXPANSION_COZY_FLOOR_BONUS,
  PARK_EXPANSION_WALK_BONUS,
  PerkItem,
  PlacedDecor,
  RosterEntry,
  SHINY_MAGIC_BONE_BONUS,
  SHINY_PALETTES,
  SLIDE_RUSH_BONE_BONUS,
  SLIDE_RUSH_DURATION_SEC,
  SLIDE_RUSH_PACE_BONUS,
  SWIM_BOOST_BONE_BONUS,
  SWIM_BOOST_DURATION_SEC,
  SWIM_COOLDOWN_MAX_SEC,
  SWIM_COOLDOWN_MIN_SEC,
  SWIM_DURATION_MAX_SEC,
  SWIM_DURATION_MIN_SEC,
  SWIM_TRIGGER_CHANCE,
  TREASURE_PITY_HARD_CAP,
  TileDetail,
  TileStyle,
  WATER_MAX_COVERAGE_RATIO,
  WORLD_TREAT_CONFIG,
  WorldTreat,
  WorldTreatKind,
  countPurchasedPlacedDecor,
  countPurchasedUniqueDecorTypes,
  getBreedTrait,
  getMsUntilSevenAm,
  isNightSleepWindow,
  AWAY_MIN_SECONDS,
  BASE_MAX_DOGS,
  BREED_LABELS,
  CUSTOM_TILE_STYLES,
  DOG_BOX_MAX,
  DrawerSnapState,
  EXPANDED_GRID_SIZE,
  EXPANDED_MAX_DOGS,
  GameState,
  HAPPINESS_BASE_FLOOR,
  HAPPINESS_CRAVING_MIN_FLOOR,
  HAPPINESS_MAX,
  HAPPINESS_MAX_FLOOR,
  HAPPINESS_MAX_FRESH_TOY_FLOOR,
  HappinessInfo,
  HappinessTierId,
  MAX_BONES,
  REROLL_MAX_COST,
  REROLL_STEP_COST,
  RETIRE_REFUND_RATE,
  TREAT_CRAVING_FLOOR_DROP,
  VALID_TREAT_VARIETIES,
  VALID_WEATHER_IDS,
  WeatherConfig,
  createDefaultUnlockedManorColors,
  createDefaultUnlockedTiles,
  createEmptyDecorInventory,
  createRandomStarterPlacedDecorations,
  createStarterDecorInventory,
  normalizeBreedKey
} from './state/gameState';
import { createHudAndGoalsUI } from './ui/hudAndGoalsUI';
import { createIntroAndSettingsUI, normalizeTextScale } from './ui/introAndSettingsUI';
import { createRosterManagerUI } from './ui/rosterManagerUI';
import { createTreasuresAndPrestigeUI } from './ui/treasuresAndPrestigeUI';
import { createSaveManager } from './persistence/saveManager';
import {
  OnboardingEventType,
  OnboardingMilestoneContext,
  createBypassedOnboardingState,
  createInitialOnboardingState
} from './onboarding';
import { OnboardingUIController, createOnboardingUI } from './ui/onboardingUI';
import {
  RgbTuple,
  drawRoundedRect,
  lerpNum,
  lerpRgb,
  rgbaStr
} from './render/isoProjection';
import {
  getLocalHourFloat,
  getMoonPhaseInfo,
  getTimeOfDayInfo,
  renderSkyBackdrop,
  renderWeatherOverlays,
  sampleTimeOfDaySky
} from './render/skyWeatherRenderer';
import { createParkTerrainRenderer } from './render/parkTerrainRenderer';
import { NeighborMask, createParkDecorRenderer } from './render/parkDecorRenderer';
import {
  getDefaultDecorColorId,
  getDecorColorVariants,
  getFenceAnchorOffset,
  getSlideBasis,
  isRotatableDecor,
  isValidDecorColor,
  normalizeDecorRotation,
  resolveDecorColorVariant,
  slideAlongToWorld
} from './decorPalettes';
import { createParkNavigation } from './sim/parkNavigation';
import { DogEntity, createDogClass } from './sim/dogEntity';
import { createToyPhysicsController } from './sim/toyPhysics';
import {
  BarkPopupItem,
  DroppedBoneItem,
  DuckSimState,
  FloatingTextIcon,
  FrisbeeSimState,
  ParticleItem,
  TennisBallSimState
} from './sim/simTypes';

export type {
  RosterEntry,
  PerkItem,
  DecorType,
  CustomTileStyle,
  TileStyle,
  ManorColorUpgradeId,
  ManorColorId,
  MushroomColorId,
  PlacedDecor
};

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    App?: {
      addListener?: (
        eventName: string,
        callback: (data?: { canGoBack?: boolean }) => void
      ) => void;
      exitApp?: () => void;
    };
  };
}

let initialized = false;

export interface InitPupperParkOptions {
  onFirstFrameRendered?: () => void;
}

export interface PupperParkHandle {
  syncRootBackground: () => void;
}

export function initPupperPark(options: InitPupperParkOptions = {}): PupperParkHandle {
  const noopHandle: PupperParkHandle = { syncRootBackground() {} };
  if (initialized) return noopHandle;
  initialized = true;
  hydrateStaticUiIcons();
  hydrateStaticShopArt();

  const canvasEl = document.getElementById('gameCanvas') as HTMLCanvasElement | null;
  if (!canvasEl) return noopHandle;
  const canvas: HTMLCanvasElement = canvasEl;
  const ctxMaybe = canvas.getContext('2d');
  if (!ctxMaybe) return noopHandle;
  const ctx: CanvasRenderingContext2D = ctxMaybe;

  type Dog = DogEntity;

  const PARK_EXPANSION_BONE_COST = 2500000;
  const PARK_EXPANSION_MAGIC_COST = 5000;
  const WINDMILL_WINDY_TREASURE_BONUS = 0.15;
  const WINDMILL_WINDY_BONE_BONUS = 0.10;
  const CAMPFIRE_AWAY_DECAY_REDUCTION = 0.12;
  const CAMPFIRE_SNOW_BONE_BONUS = 0.10;
  const CAMPFIRE_SNOW_XP_BONUS = 0.15;
  const SLIDE_SUNNY_XP_BONUS = 0.12;
  const SLIDE_SUNNY_PACE_BONUS = 0.08;
  const FOUNTAIN_SUNNY_BONE_BONUS = 0.08;
  const FOUNTAIN_SUNNY_TREASURE_BONUS = 0.10;
  const LAMP_TWILIGHT_RAIN_MAGIC_BONUS = 0.005;
  const LAMP_TWILIGHT_RAIN_BONE_BONUS = 0.02;
  const GAZEBO_TWILIGHT_RAIN_BONE_BONUS = 0.12;
  const GAZEBO_TWILIGHT_RAIN_XP_BONUS = 0.12;
  const MANUAL_TAP_COOLDOWN_MS = 250;
  const KONG_TAP_MAGIC_COOLDOWN_MS = 2000;
  const PACK_GROWTH_DUG_CAP = 250000;
  const BASE_MAX_OFFLINE_SECONDS = 24 * 60 * 60; // 24 hours base
  const MANOR_MAX_OFFLINE_SECONDS = 48 * 60 * 60; // 48 hours with Grand Doghouse Manor
  const LEVEL_BONUS_PER_LEVEL = DOG_LEVEL_BASE_RATE;
  const DIG_MULT_BASE = 1.0;
  const DIG_MULT_SQRT_SCALE = 0.0018;
  const TREASURE_PITY_SOFT_START = 1.0;
  const TREASURE_PITY_RAMP = 2.5;
  const MANOR_DAILY_OFFERINGS: ReadonlyArray<{ bones: number; magic: number }> = [
    { bones: 250000, magic: 125 },
    { bones: 750000, magic: 200 },
    { bones: 2000000, magic: 325 },
    { bones: 6000000, magic: 550 },
    { bones: 15000000, magic: 950 }
  ];

  const BASE_IDLE_MULTIPLIER = 0.10;
  const DUCK_IDLE_STEP = 0.010;
  const MAX_TOTAL_OFFLINE_RATE = 0.75;
  const MAX_OFFLINE_MAGIC_BONUS = 1.00;

  const BASE_DIG_POWER = 1;
  const TENNIS_BALL_FLAT_GAIN = 0.5;

  const BASE_SPEED_MULTIPLIER = 1;
  const FRISBEE_SPEED_STEP = 1.03;

  const FRESH_TOY_PRICING: Record<'ball' | 'duck' | 'frisbee', { minCost: number; maxCost: number; bpmFactor: number }> = {
    ball:    { minCost: 15000, maxCost: 1500000, bpmFactor: 4.5 },
    duck:    { minCost: 20000, maxCost: 2500000, bpmFactor: 8.0 },
    frisbee: { minCost: 12000, maxCost: 750000,  bpmFactor: 2.2 }
  };
  const FRESH_BALL_DURATION_MS = 30 * 60 * 1000;
  const FRESH_BALL_POWER_BONUS = 5;

  const FRESH_DUCK_DURATION_MS = 12 * 60 * 60 * 1000;
  const FRESH_DUCK_OFFLINE_BONUS = 0.10;
  const FRESH_DUCK_TREASURE_BONUS = 0.25;

  const FRESH_FRISBEE_DURATION_MS = 30 * 60 * 1000;
  const FRESH_FRISBEE_SPEED_BONUS = 0.25;

  const FRESH_TOY_HAPPINESS_GAIN = 8;
  const FRESH_TOY_COZY_FLOOR_BONUS = 3;

  const BASE_MAGIC_CHANCE = 0.15;

  const MIN_USER_ZOOM = 0.70;
  const MAX_USER_ZOOM = 1.95;
  const MAX_CAMERA_VELOCITY = 4.2;
  const MIN_PINCH_DIST = 26;

  const BONUS_PAYOUT_MAX = 0.25;
  const BONUS_SCALING_MAX = 0.16;
  const BONUS_XP_MAX = 0.15;
  const TIMED_TREAT_MAX_STACKS = 5;

  const DECOR_TYPES: DecorType[] = [
    'parkSign',
    'steppingPath',
    'fence',
    'flowers',
    'mushrooms',
    'hydrant',
    'tree',
    'pineTree',
    'lamp',
    'campfire',
    'windmill',
    'fountain',
    'slide',
    'gazebo',
    'goldenHydrant',
    'doghouseManor'
  ];

  const DECOR_CONFIG: Record<DecorType, {
    cost: number;
    max: number;
    tileWidth: number;
    tileHeight?: number;
    buyLabel: string;
    placePrompt: string;
    ownedId: string;
    countId: string;
    buyBtnId: string;
    placeBtnId: string;
    xpBonus: number;
    magicBonus: number;
    payoutBonus: number;
    paceBonus: number;
    cozyFloor: number;
  }> = {
    parkSign: {
      cost: 0,
      max: 1,
      tileWidth: 1,
      buyLabel: 'Park Sign',
      placePrompt: 'Tap an open park tile to place your Park Sign!',
      ownedId: 'ownedDecorParkSign',
      countId: 'countDecorParkSign',
      buyBtnId: 'btnBuyDecorParkSign',
      placeBtnId: 'btnPlaceDecorParkSign',
      xpBonus: 0,
      magicBonus: 0,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 0
    },
    steppingPath: {
      cost: 15,
      max: 20,
      tileWidth: 1,
      buyLabel: 'Buy Path',
      placePrompt: 'Tap an open park tile to place your Stepping Path!',
      ownedId: 'ownedDecorSteppingPath',
      countId: 'countDecorSteppingPath',
      buyBtnId: 'btnBuyDecorSteppingPath',
      placeBtnId: 'btnPlaceDecorSteppingPath',
      xpBonus: 0,
      magicBonus: 0,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 0
    },
    fence: {
      cost: 20,
      max: 16,
      tileWidth: 1,
      buyLabel: 'Buy Fence',
      placePrompt: 'Tap an open park tile to place your Park Fence!',
      ownedId: 'ownedDecorFence',
      countId: 'countDecorFence',
      buyBtnId: 'btnBuyDecorFence',
      placeBtnId: 'btnPlaceDecorFence',
      xpBonus: 0,
      magicBonus: 0,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 0
    },
    flowers: {
      cost: 100,
      max: 5,
      tileWidth: 1,
      buyLabel: 'Buy Flowers',
      placePrompt: 'Tap an open park tile to place your flower patch!',
      ownedId: 'ownedDecorFlowers',
      countId: 'countDecorFlowers',
      buyBtnId: 'btnBuyDecorFlowers',
      placeBtnId: 'btnPlaceDecorFlowers',
      xpBonus: 0.01,
      magicBonus: 0.01,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 1
    },
    mushrooms: {
      cost: 100,
      max: 5,
      tileWidth: 1,
      buyLabel: 'Buy Shrooms',
      placePrompt: 'Tap an open park tile to place your glowing mushrooms!',
      ownedId: 'ownedDecorMushrooms',
      countId: 'countDecorMushrooms',
      buyBtnId: 'btnBuyDecorMushrooms',
      placeBtnId: 'btnPlaceDecorMushrooms',
      xpBonus: 0.01,
      magicBonus: 0.01,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 1
    },
    hydrant: {
      cost: 150,
      max: 3,
      tileWidth: 1,
      buyLabel: 'Buy Hydrant',
      placePrompt: 'Tap an open park tile to place your fire hydrant!',
      ownedId: 'ownedDecorHydrant',
      countId: 'countDecorHydrant',
      buyBtnId: 'btnBuyDecorHydrant',
      placeBtnId: 'btnPlaceDecorHydrant',
      xpBonus: 0.02,
      magicBonus: 0,
      payoutBonus: 0,
      paceBonus: 0.03,
      cozyFloor: 1
    },
    tree: {
      cost: 200,
      max: 5,
      tileWidth: 1,
      buyLabel: 'Buy Tree',
      placePrompt: 'Tap an open park tile to place your tree!',
      ownedId: 'ownedDecorTree',
      countId: 'countDecorTree',
      buyBtnId: 'btnBuyDecorTree',
      placeBtnId: 'btnPlaceDecorTree',
      xpBonus: 0.03,
      magicBonus: 0,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 2
    },
    pineTree: {
      cost: 200,
      max: 5,
      tileWidth: 1,
      buyLabel: 'Buy Pine',
      placePrompt: 'Tap an open park tile to place your pine tree!',
      ownedId: 'ownedDecorPineTree',
      countId: 'countDecorPineTree',
      buyBtnId: 'btnBuyDecorPineTree',
      placeBtnId: 'btnPlaceDecorPineTree',
      xpBonus: 0.03,
      magicBonus: 0,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 2
    },
    lamp: {
      cost: 300,
      max: 4,
      tileWidth: 1,
      buyLabel: 'Buy Lamp',
      placePrompt: 'Tap an open park tile to place your warm lamp post!',
      ownedId: 'ownedDecorLamp',
      countId: 'countDecorLamp',
      buyBtnId: 'btnBuyDecorLamp',
      placeBtnId: 'btnPlaceDecorLamp',
      xpBonus: 0,
      magicBonus: 0.01,
      payoutBonus: 0.02,
      paceBonus: 0,
      cozyFloor: 3
    },
    campfire: {
      cost: 300,
      max: 2,
      tileWidth: 1,
      buyLabel: 'Buy Campfire',
      placePrompt: 'Tap an open park tile to place your Cozy Campfire!',
      ownedId: 'ownedDecorCampfire',
      countId: 'countDecorCampfire',
      buyBtnId: 'btnBuyDecorCampfire',
      placeBtnId: 'btnPlaceDecorCampfire',
      xpBonus: 0,
      magicBonus: 0,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 4
    },
    windmill: {
      cost: 500,
      max: 2,
      tileWidth: 1,
      buyLabel: 'Buy Windmill',
      placePrompt: 'Tap an open park tile to place your Park Windmill!',
      ownedId: 'ownedDecorWindmill',
      countId: 'countDecorWindmill',
      buyBtnId: 'btnBuyDecorWindmill',
      placeBtnId: 'btnPlaceDecorWindmill',
      xpBonus: 0,
      magicBonus: 0,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 4
    },
    fountain: {
      cost: 750,
      max: 2,
      tileWidth: 1,
      buyLabel: 'Buy Fountain',
      placePrompt: 'Tap an open park tile to place your fountain!',
      ownedId: 'ownedDecorFountain',
      countId: 'countDecorFountain',
      buyBtnId: 'btnBuyDecorFountain',
      placeBtnId: 'btnPlaceDecorFountain',
      xpBonus: 0,
      magicBonus: 0,
      payoutBonus: 0.05,
      paceBonus: 0,
      cozyFloor: 5
    },
    slide: {
      cost: 1000,
      max: 1,
      tileWidth: 2,
      buyLabel: 'Buy Slide',
      placePrompt: 'Tap an open spot (2 tiles side-by-side) for your Dog Slide!',
      ownedId: 'ownedDecorSlide',
      countId: 'countDecorSlide',
      buyBtnId: 'btnBuyDecorSlide',
      placeBtnId: 'btnPlaceDecorSlide',
      xpBonus: 0.08,
      magicBonus: 0,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 7
    },
    gazebo: {
      cost: 1250,
      max: 1,
      tileWidth: 2,
      tileHeight: 2,
      buyLabel: 'Buy Gazebo',
      placePrompt: 'Tap an open 2×2 area (4 tiles) to place your Park Gazebo!',
      ownedId: 'ownedDecorGazebo',
      countId: 'countDecorGazebo',
      buyBtnId: 'btnBuyDecorGazebo',
      placeBtnId: 'btnPlaceDecorGazebo',
      xpBonus: 0,
      magicBonus: 0,
      payoutBonus: 0.07,
      paceBonus: 0,
      cozyFloor: 8
    },
    goldenHydrant: {
      cost: 1250,
      max: 1,
      tileWidth: 1,
      buyLabel: 'Buy Golden',
      placePrompt: 'Tap an open park tile to place your Golden Fire Hydrant!',
      ownedId: 'ownedDecorGoldenHydrant',
      countId: 'countDecorGoldenHydrant',
      buyBtnId: 'btnBuyDecorGoldenHydrant',
      placeBtnId: 'btnPlaceDecorGoldenHydrant',
      xpBonus: 0.06,
      magicBonus: 0.025,
      payoutBonus: 0.10,
      paceBonus: 0.05,
      cozyFloor: 8
    },
    doghouseManor: {
      cost: 5000,
      max: 1,
      tileWidth: 2,
      tileHeight: 2,
      buyLabel: 'Buy Manor',
      placePrompt: 'Upgrading doghouse to the 4-tile Grand Doghouse Manor!',
      ownedId: 'ownedDecorDoghouseManor',
      countId: 'countDecorDoghouseManor',
      buyBtnId: 'btnBuyDecorDoghouseManor',
      placeBtnId: 'btnPlaceDecorDoghouseManor',
      xpBonus: 0.10,
      magicBonus: 0.035,
      payoutBonus: 0.15,
      paceBonus: 0.08,
      cozyFloor: 12
    }
  };

  const TILE_UNLOCK_COST = 250;
  const WATER_TILE_UNLOCK_COST = 400;
  const CUSTOM_TILE_CONFIG: Record<CustomTileStyle, {
    name: string;
    btnId: string;
    statusId: string;
    cost: number;
  }> = {
    cobble: { name: 'Cobblestone Path', btnId: 'btnTileCobble', statusId: 'statusTileCobble', cost: TILE_UNLOCK_COST },
    sand: { name: 'Sandy Dig Pit', btnId: 'btnTileSand', statusId: 'statusTileSand', cost: TILE_UNLOCK_COST },
    clover: { name: 'Clover Meadow', btnId: 'btnTileClover', statusId: 'statusTileClover', cost: TILE_UNLOCK_COST },
    moss: { name: 'Woodland Moss', btnId: 'btnTileMoss', statusId: 'statusTileMoss', cost: TILE_UNLOCK_COST },
    water: { name: 'Water', btnId: 'btnTileWater', statusId: 'statusTileWater', cost: WATER_TILE_UNLOCK_COST }
  };
  const TILE_RIPPLE_COLORS: Record<TileStyle, string> = {
    grass: '#55efc4',
    cobble: '#dcd6cb',
    sand: '#f6d38b',
    clover: '#7bed9f',
    moss: '#9cc268',
    water: '#74d7ff'
  };

  const HAPPINESS_BASE_CAP = 70; // Starting Max Happiness with 0 decor (smoothly climbs to 100% as you place decorations)
  const HAPPINESS_ECSTATIC_DECOR_REQ = 20; // +20% Decor Floor lifts Max Happiness to 90% and unlocks Ecstatic
  const HAPPINESS_PASSIVE_PLAY_CAP = 65; // Autonomous toy/slide play keeps pack Happy; Joyful (70%+) & Ecstatic (90%+) require care
  const HAPPINESS_TREAT_TRICKLE_PER_SEC = 0.12;
  const HAPPINESS_AWAY_CHECKIN_HOURS = 3; // Lose 1/3 of decayable happiness per 3h away
  const HAPPINESS_AWAY_FULL_DECAY_HOURS = HAPPINESS_AWAY_CHECKIN_HOURS * 3; // 9h to settle to Cozy Floor
  const HAPPINESS_LIVE_FULL_DECAY_HOURS = 2; // 2h of idle in-park play to cool below Ecstatic down to Cozy Floor
  const HAPPINESS_ECSTATIC_LIVE_COOL_PER_MIN = 1.2; // Base Ecstatic cooling (~8.3m 100->90, slowed up to 50% by extra decor)
  const HAPPINESS_ECSTATIC_AWAY_FULL_HOURS = 1; // Ecstatic buffer (100->90) cools over ~1h away (slowed by decor & traits)
  const TREAT_SATISFIED_LIVE_MS = 30 * 60 * 1000; // 30m satisfied in-park after any treat
  const TREAT_HUNGRY_LIVE_MS = 2 * 60 * 60 * 1000; // 2h unfed in-park -> Craving Treats
  const TREAT_SATISFIED_AWAY_MS = 2 * 60 * 60 * 1000; // 2h satisfied away after last treat
  const TREAT_HUNGRY_AWAY_MS = 6 * 60 * 60 * 1000; // 6h unfed away -> Craving Treats
  const TREAT_HUNGRY_DECAY_MULT = 1.5; // 1.5x faster happiness decay when Getting Hungry
  const TREAT_CRAVING_DECAY_MULT = 2.25; // 2.25x faster decay when Craving Treats
  const HAPPINESS_FLOOR_RECOVERY_PER_SEC = 0.20; // Smoothly warms back toward Cozy Floor after feeding
  const WHISTLE_COOLDOWN_MS = 10 * 1000; // 10-second cooldown between whistle calls
  const WHISTLE_HAPPINESS_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes between Whistle mood boosts
  const PLAY_MOOD_COOLDOWN_MS = 15000; // 15s park-wide cooldown for autonomous toy chase & slide mood bumps
  const PET_HAPPINESS_COOLDOWN_MS = 20 * 60 * 1000; // 20 minutes per dog
  const FREE_TREAT_HAPPINESS_GAIN = 8;
  const FREE_TREAT_BONE_BONUS = 0.10; // +10% Bone Yield for 10m after tossing Happy Snaps
  const FREE_TREAT_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes between free Happy Snaps

  const TOY_CONFIG: Record<string, { baseCost: number; costMult: number; priceCap: number }> = {
    toyBones: { baseCost: 150, costMult: 1.32, priceCap: 25000 },
    toyIdle: { baseCost: 600, costMult: 1.34, priceCap: 35000 },
    toySpeed: { baseCost: 1200, costMult: 1.35, priceCap: 50000 }
  };

  const TREAT_CONFIG: Record<string, {
    baseCost: number;
    costMult: number;
    priceCap: number;
    bpmFactor: number;
    duration: number;
    payoutBonus: number;
    paceBonus?: number;
    xpBonus?: number;
  }> = {
    treatCup:   { baseCost: 60,  costMult: 1, priceCap: 150000, bpmFactor: 0.30, duration: 90, payoutBonus: 0.35 },
    treatXp:    { baseCost: 120, costMult: 1, priceCap: 120000, bpmFactor: 0.25, duration: 60, payoutBonus: 0, xpBonus: 1.00 },
    treatKong:  { baseCost: 500, costMult: 1, priceCap: 45000,  bpmFactor: 0.65, duration: 20, payoutBonus: 0 },
    treatFeast: { baseCost: 150, costMult: 1, priceCap: 300000, bpmFactor: 0.42, duration: 90, payoutBonus: 0.50 },
    treatBacon: { baseCost: 250, costMult: 1, priceCap: 450000, bpmFactor: 0.48, duration: 60, payoutBonus: 0.35, paceBonus: 0.35 }
  };

  const PARK_BARK_MIN_COOLDOWN = 4.2;
  const PARK_BARK_MAX_COOLDOWN = 7.8;

  const EXPANDED_PUP_NAMES_100 = [
    'Alfie', 'Amber', 'Apollo', 'Atlas', 'Auggie', 'Bailey', 'Banjo', 'Barley', 'Basil', 'Baxter',
    'Bean', 'Beau', 'Bella', 'Bentley', 'Berry', 'Blue', 'Boomer', 'Brioche', 'Bruno', 'Buttercup',
    'Chai', 'Chester', 'Chico', 'Cinnamon', 'Clementine', 'Clifford', 'Clyde', 'Coby', 'Comet', 'Cookie',
    'Cooper', 'Copper', 'Cosmo', 'Cricket', 'Cupcake', 'Dahlia', 'Dakota', 'Darcy', 'Dash', 'Dexter',
    'Dingo', 'Dixie', 'Dodger', 'Domino', 'Duke', 'Dusty', 'Echo', 'Eddie', 'Ellie', 'Ember',
    'Enzo', 'Ernie', 'Evie', 'Fable', 'Fig', 'Finley', 'Fletcher', 'Foxy', 'Frankie', 'Freya',
    'Fudge', 'Gatsby', 'Georgie', 'Gizmo', 'Gnocchi', 'Goose', 'Gouda', 'Gracie', 'Griff', 'Gumbo',
    'Harley', 'Harper', 'Harvey', 'Hector', 'Henry', 'Hobbes', 'Holly', 'Huckle', 'Hugo', 'Indie',
    'Iris', 'Ivy', 'Izzy', 'Juno', 'Kipper', 'Kiwi', 'Kobe', 'Lacey', 'Lark', 'Lola',
    'Lucky', 'Lulu', 'Mac', 'Maggie', 'Mango', 'Margo', 'Marshmallow', 'Maverick', 'Meadow', 'Muffin'
  ];
  const EXPANDED_PUP_NAMES_SET = new Set(EXPANDED_PUP_NAMES_100.map(n => n.toLowerCase()));

  const DEFAULT_PUP_NAMES = [
    'Scout', 'Max', 'Rover', 'Waffles', 'Buddy',
    'Maple', 'Ziggy', 'Otis', 'Penny', 'Bramble', 'Toby',
    'Sunny', 'Nora', 'Rosie', 'Finn',
    'Clover', 'Milo', 'Daisy', 'Charlie', 'Luna', 'Bear',
    'Hazel', 'Moose', 'Olive', 'Pip', 'Pippa', 'Jasper',
    'Willow', 'Archie', 'Ruby', 'Theo', 'Juniper', 'Gus',
    'Poppy', 'Barnaby', 'Peaches', 'Simba', 'Ginger', 'Hank',
    'Bowie', 'Coco', 'Louie', 'Fern', 'Ollie', 'Sadie',
    'Bandit', 'Mochi', 'Koda', 'Nova', 'Rusty', 'Zelda',
    'Bagel', 'Sprout', 'Pepper', 'Casper', 'Tilly', 'Felix',
    'Honey', 'Buster', 'Dottie', 'Rocco', 'Cleo', 'Marley',
    'Aspen', 'Bennie', 'Franklin', 'Flora',
    ...EXPANDED_PUP_NAMES_100
  ];

  let masterMuted = false;
  let ambientEventCooldown = 2.2 + Math.random() * 2.5;

  function isSfxActive(): boolean {
    return !masterMuted && state.soundEnabled && normalizeSfxVolume(state.sfxVolume) > 0;
  }

  function isAmbientActive(): boolean {
    return !masterMuted && state.ambientEnabled && normalizeSfxVolume(state.ambientVolume) > 0;
  }

  function getScreenPan(screenX: number): number {
    return computeStereoPan(screenX, viewportW, 0.55);
  }

  function getGridPan(gx: number, gy: number): number {
    return getScreenPan(gridToScreen(gx, gy).x);
  }

  const audioEngine = createAudioEngine({
    isSfxEnabled: isSfxActive,
    isAmbientEnabled: isAmbientActive,
    getWeatherId: () => getCurrentWeather().id,
    getSfxVolume: () => normalizeSfxVolume(state.sfxVolume),
    getAmbientVolume: () => normalizeSfxVolume(state.ambientVolume)
  });

  function updateAmbientBed(): void {
    audioEngine.updateAmbientBed();
  }

  function initAudio(): void {
    audioEngine.init();
  }

  function playThunderRumble(intensity = 1): void {
    audioEngine.playThunderRumble(intensity);
  }

  function playAmbientParkEvent(): void {
    audioEngine.playAmbientParkEvent();
  }

  const sfx = audioEngine.sfx;

  function createInitialDogCounts(): Record<string, number> {
    const counts: Record<string, number> = {};
    Object.keys(BREED_CONFIG).forEach(b => {
      counts[b] = b === 'aussie' ? 1 : 0;
    });
    return counts;
  }

  function computeNextCappedCost(currentCost: number, mult: number, cap?: number): number {
    const safeCost = Math.max(1, Number(currentCost) || 1);
    if (typeof cap === 'number' && cap > 0) {
      if (safeCost >= cap) return cap;
      return Math.min(cap, Math.floor(safeCost * mult));
    }
    return Math.floor(safeCost * mult);
  }

  function generateDefaultName(_breed: string, indexNum: number): string {
    const totalNames = DEFAULT_PUP_NAMES.length;
    const safeIndex = (((Math.max(1, Number(indexNum) || 1) - 1) % totalNames) + totalNames) % totalNames;
    return DEFAULT_PUP_NAMES[safeIndex].trim();
  }

  function getCurrentPackAuraContext(overrides?: Partial<PackAuraContext>): PackAuraContext {
    const weatherId = overrides?.weatherId ?? getCurrentWeather().id;
    const anyTreatActive =
      typeof overrides?.anyTreatActive === 'boolean'
        ? overrides.anyTreatActive
        : getActiveTreatTypeCount() > 0;
    const moodInfo =
      overrides?.moodTier && typeof overrides?.isMaxHappiness === 'boolean'
        ? null
        : getPackHappinessInfo();
    const moodTier = overrides?.moodTier ?? moodInfo?.tier ?? 'cozy';
    const isMaxHappiness =
      typeof overrides?.isMaxHappiness === 'boolean'
        ? overrides.isMaxHappiness
        : getPackHappinessCap() >= 100 && (moodInfo?.roundedPct ?? 0) >= 100;
    return {
      weatherId,
      anyTreatActive,
      moodTier,
      isMaxHappiness,
      currentOfflineRate: overrides?.currentOfflineRate,
      maxActiveDogs: overrides?.maxActiveDogs ?? (state.parkExpanded ? EXPANDED_MAX_DOGS : BASE_MAX_DOGS)
    };
  }

  let cachedPackTraitsKey = '';
  let cachedPackTraitsVal: PackTraitBonuses | null = null;

  function getPackTraitBonuses(overrides?: Partial<PackAuraContext>): PackTraitBonuses {
    const roster = state.roster || [];
    const ctx = getCurrentPackAuraContext(overrides);
    let rosterKey = '';
    for (let i = 0; i < roster.length; i++) {
      if (i > 0) rosterKey += ',';
      rosterKey += roster[i]?.breed || '';
    }
    const key = `${rosterKey}|${ctx.weatherId}|${ctx.anyTreatActive ? 1 : 0}|${ctx.moodTier}|${ctx.isMaxHappiness ? 1 : 0}|${ctx.currentOfflineRate ?? ''}|${ctx.maxActiveDogs ?? ''}`;
    if (cachedPackTraitsVal && key === cachedPackTraitsKey) {
      return cachedPackTraitsVal;
    }
    const next = computePackTraitBonuses(roster, ctx);
    cachedPackTraitsKey = key;
    cachedPackTraitsVal = next;
    return next;
  }

  function formatTraitPct(val: number): string {
    const pct = Math.round(val * 1000) / 10;
    return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
  }

  function formatTraitMult(val: number): string {
    return Number.isInteger(val) ? String(val) : Number(val.toFixed(2)).toString();
  }

  function formatBreedTraitHtml(breedKey: string, compact = false): string {
    const trait = getBreedTrait(breedKey);
    const activeWeather = getCurrentWeather();
    const activeWeatherId = activeWeather.id;
    const personalParts: string[] = [];
    const packParts: string[] = [];

    const wrapWeatherClause = (targetWeather: WeatherId, clauseText: string): string => {
      if (weatherMatchesAffinity(targetWeather, activeWeatherId)) {
        return `<span class="trait-weather-clause is-active weather-${activeWeatherId}" title="Active right now (${activeWeather.name})">${uiIconHtml(activeWeather.icon)} ${clauseText}</span>`;
      }
      return `<span class="trait-weather-clause">${clauseText}</span>`;
    };

    if (trait.luckyDigChance && trait.luckyDigMult && trait.luckyDigMult > 1) {
      personalParts.push(`${formatTraitPct(trait.luckyDigChance)}% chance for ${formatTraitMult(trait.luckyDigMult)}x Lucky Dig`);
    }
    if (trait.extraMagicChance && trait.extraMagicChance > 0) {
      personalParts.push(`${formatTraitPct(trait.extraMagicChance)}% chance for +1 extra Magic Bone on regular digs`);
    }
    if (typeof trait.napChanceMult === 'number') {
      if (trait.napChanceMult <= 0) {
        personalParts.push('Never naps');
      } else if (trait.napChanceMult < 1) {
        personalParts.push(`${formatTraitPct(1 - trait.napChanceMult)}% less likely to nap`);
      }
    }
    if (typeof trait.napDurationMult === 'number' && trait.napDurationMult < 1) {
      personalParts.push(`${formatTraitPct(1 - trait.napDurationMult)}% shorter naps`);
    }
    if (trait.digSpeedBonus && trait.digSpeedBonus > 0) {
      personalParts.push(`+${formatTraitPct(trait.digSpeedBonus)}% faster digs`);
    }
    if (trait.quickBurrowEvery && trait.quickBurrowEvery > 1) {
      const n = trait.quickBurrowEvery;
      const ord = n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
      personalParts.push(`Every ${ord} dig finishes in 0.25s`);
    }
    if (trait.digStreakStep && trait.digStreakMax) {
      personalParts.push(`+${formatTraitPct(trait.digStreakStep)}% Bone Yield per consecutive dig (up to +${formatTraitPct(trait.digStreakMax)}%)`);
    }
    if (trait.personalTreasureMult && trait.personalTreasureMult > 1) {
      personalParts.push(`+${formatTraitPct(trait.personalTreasureMult - 1)}% Treasure odds`);
    }
    if (trait.treatBoneBonus && trait.treatBoneBonus > 0) {
      personalParts.push(`+${formatTraitPct(trait.treatBoneBonus)}% Bone Yield during Treats`);
    }
    if (trait.treatDigSpeedBonus && trait.treatDigSpeedBonus > 0) {
      personalParts.push(`+${formatTraitPct(trait.treatDigSpeedBonus)}% faster digs during Treats`);
    }
    if (trait.happyMoodBoneBonus && trait.happyMoodBoneBonus > 0) {
      personalParts.push(`+${formatTraitPct(trait.happyMoodBoneBonus)}% Bone Yield in Joyful or better Mood`);
    }
    if (trait.drinkBoostDurationMult && trait.drinkBoostDurationMult > 1) {
      const dur = Math.round(18 * trait.drinkBoostDurationMult);
      personalParts.push(`Water boosts last ${formatTraitMult(trait.drinkBoostDurationMult)}x longer (${dur}s)`);
    }
    if (trait.levelBonusRate && trait.levelBonusRate > LEVEL_BONUS_PER_LEVEL) {
      personalParts.push(
        `+${formatTraitPct(trait.levelBonusRate)}% Bone Yield per Dog Level (up to ${DOG_LEVEL_SPECIALIST_MAX_MULT}× cap vs ${DOG_LEVEL_BASE_MAX_MULT}×)`
      );
    }
    const weatherAffinities = getBreedWeatherAffinities(trait);
    weatherAffinities.forEach(wa => {
      const wParts: string[] = [];
      if (wa.paceBonus) wParts.push(`+${formatTraitPct(wa.paceBonus)}% Pace`);
      if (wa.boneBonus) wParts.push(`+${formatTraitPct(wa.boneBonus)}% Bone Yield`);
      if (wa.magicAdd) wParts.push(`+${formatTraitPct(wa.magicAdd)}% Magic`);
      if (wa.xpBonus) wParts.push(`+${formatTraitPct(wa.xpBonus)}% XP`);
      if (wParts.length > 0) {
        personalParts.push(wrapWeatherClause(wa.weather, `${wParts.join(' & ')} in ${formatWeatherLabel(wa.weather)}`));
      }
    });
    if (trait.whistlePaceBonus && trait.whistlePaceBonus > 0) {
      personalParts.push(`Whistle boosts pace +${formatTraitPct(trait.whistlePaceBonus)}% for ${trait.whistleDuration || 12}s`);
    }
    if (trait.tapHypePaceBonus && trait.tapHypePaceBonus > 0) {
      personalParts.push(`Grass taps boost pace +${formatTraitPct(trait.tapHypePaceBonus)}% for ${trait.tapHypeDuration || 10}s`);
    }
    if (trait.petMoodBonus || (trait.petXpMult && trait.petXpMult > 1)) {
      const pBits: string[] = [];
      if (trait.petMoodBonus) pBits.push(`+${trait.petMoodBonus} Pack Mood`);
      if (trait.petXpMult && trait.petXpMult > 1) pBits.push(`${formatTraitMult(trait.petXpMult)}x Pet XP`);
      personalParts.push(`Petting gives ${pBits.join(' & ')}`);
    }
    if ((trait.playXpMult && trait.playXpMult > 1) || trait.playMoodBonus) {
      const plBits: string[] = [];
      if (trait.playXpMult && trait.playXpMult > 1) plBits.push(`${formatTraitMult(trait.playXpMult)}x XP`);
      if (trait.playMoodBonus) plBits.push(`+${trait.playMoodBonus} Pack Mood`);
      personalParts.push(`Slide & Toy play gives ${plBits.join(' & ')}`);
    }

    if (trait.packBoneAura && trait.packBoneAura > 0) {
      packParts.push(`+${formatTraitPct(trait.packBoneAura)}% Bone Yield`);
    }
    if (trait.packTreatBoneAura && trait.packTreatBoneAura > 0) {
      packParts.push(`+${formatTraitPct(trait.packTreatBoneAura)}% Bone Yield during Treats`);
    }
    if (trait.packEcstaticBoneAura || trait.packMaxHappinessBoneAura) {
      const ecstStr = trait.packEcstaticBoneAura ? `+${formatTraitPct(trait.packEcstaticBoneAura)}%` : '';
      const maxStr = trait.packMaxHappinessBoneAura ? `+${formatTraitPct(trait.packMaxHappinessBoneAura)}%` : '';
      if (ecstStr && maxStr && maxStr !== ecstStr) {
        packParts.push(`${ecstStr} Bone Yield in Ecstatic (${maxStr} at 100% Mood)`);
      } else if (ecstStr || maxStr) {
        packParts.push(`${ecstStr || maxStr} Bone Yield in Ecstatic Mood`);
      }
    }
    if (trait.packPaceAura && trait.packPaceAura > 0) {
      packParts.push(`+${formatTraitPct(trait.packPaceAura)}% Walk & Dig Pace`);
    }
    if (trait.packTreatPaceAura && trait.packTreatPaceAura > 0) {
      packParts.push(`+${formatTraitPct(trait.packTreatPaceAura)}% Pace during Treats`);
    }
    if (trait.packDigSpeedAura && trait.packDigSpeedAura > 0) {
      packParts.push(`+${formatTraitPct(trait.packDigSpeedAura)}% Dig Speed`);
    }
    if (trait.packXpAura && trait.packXpAura > 0) {
      packParts.push(`+${formatTraitPct(trait.packXpAura)}% Pup XP`);
    }
    if (trait.packRottweilerXpStep && trait.packRottweilerXpStep > 0) {
      packParts.push(`+${formatTraitPct(trait.packRottweilerXpStep)}% × Rottweilers Bonus XP (up to +${formatTraitPct(PACK_AURA_CAPS.packRottweilerXpAura)}%)`);
    }
    if (trait.packPetXpAura && trait.packPetXpAura > 0) {
      packParts.push(`+${formatTraitPct(trait.packPetXpAura)}% Petting XP`);
    }
    if (trait.packMagicAura && trait.packMagicAura > 0) {
      packParts.push(`+${formatTraitPct(trait.packMagicAura)}% Magic Chance`);
    }
    if (trait.packLuckyDigChance && trait.packLuckyDigMult && trait.packLuckyDigMult > 1) {
      packParts.push(`+${formatTraitPct(trait.packLuckyDigChance)}% chance for ${formatTraitMult(trait.packLuckyDigMult)}x Lucky Dig`);
    }
    if (trait.packGrowthAura && trait.packGrowthAura > 0) {
      packParts.push(`+${formatTraitPct(trait.packGrowthAura)}% Pack Growth`);
    }
    if (trait.packTreasureAura && trait.packTreasureAura > 0) {
      packParts.push(`+${formatTraitPct(trait.packTreasureAura)}% Treasure odds`);
    }
    const packWeatherAuras = getBreedPackWeatherAuras(trait);
    packWeatherAuras.forEach(wa => {
      const wParts: string[] = [];
      if (wa.boneBonus) wParts.push(`+${formatTraitPct(wa.boneBonus)}% Bone Yield`);
      if (wa.paceBonus) wParts.push(`+${formatTraitPct(wa.paceBonus)}% Pace`);
      if (wa.digSpeedBonus) wParts.push(`+${formatTraitPct(wa.digSpeedBonus)}% Dig Speed`);
      if (wa.xpBonus) wParts.push(`+${formatTraitPct(wa.xpBonus)}% Pup XP`);
      if (wa.magicAdd) wParts.push(`+${formatTraitPct(wa.magicAdd)}% Magic Chance`);
      if (wa.growthBonus) wParts.push(`+${formatTraitPct(wa.growthBonus)}% Pack Growth`);
      if (wa.treasureBonus) wParts.push(`+${formatTraitPct(wa.treasureBonus)}% Treasure`);
      if (wa.luckyDigChance && wa.luckyDigMult && wa.luckyDigMult > 1) {
        wParts.push(`+${formatTraitPct(wa.luckyDigChance)}% Lucky Dig (${formatTraitMult(wa.luckyDigMult)}x)`);
      }
      if (wParts.length > 0) {
        packParts.push(wrapWeatherClause(wa.weather, `${wParts.join(' & ')} in ${formatWeatherLabel(wa.weather)}`));
      }
    });
    if (trait.cozyFloorAdd && trait.cozyFloorAdd > 0) {
      packParts.push(`+${trait.cozyFloorAdd} Cozy Floor`);
    }
    if (typeof trait.moodDecayMult === 'number' && trait.moodDecayMult < 1) {
      packParts.push(`${formatTraitPct(1 - trait.moodDecayMult)}% slower Mood decay`);
    }
    if (trait.offlineBonus && trait.offlineBonus > 0) {
      packParts.push(`+${formatTraitPct(trait.offlineBonus)}% Offline Earnings`);
    }
    if (trait.offlineMagicBonus && trait.offlineMagicBonus > 0) {
      packParts.push(`+${formatTraitPct(trait.offlineMagicBonus)}% Bonus Offline Magic`);
    }

    const rows: string[] = [];
    if (personalParts.length > 0) {
      rows.push(
        `<div class="trait-scope-row"><span class="trait-scope-tag is-pup">This Pup</span><span class="trait-scope-text">${personalParts.join(' · ')}</span></div>`
      );
    }
    if (packParts.length > 0) {
      rows.push(
        `<div class="trait-scope-row"><span class="trait-scope-tag is-pack">Pack Aura</span><span class="trait-scope-text">${packParts.join(' · ')}</span></div>`
      );
    }
    if (rows.length === 0) {
      return `<div class="${compact ? 'roster-trait-block' : 'breed-trait-block'}">${trait.summary}</div>`;
    }
    return `<div class="${compact ? 'roster-trait-block' : 'breed-trait-block'}">${rows.join('')}</div>`;
  }

  function getFreshToyRemainingMs(untilTs: number, now = Date.now()): number {
    if (typeof untilTs !== 'number' || !Number.isFinite(untilTs)) return 0;
    return Math.max(0, untilTs - now);
  }

  function isFreshBallActive(now = Date.now()): boolean {
    return state.digPower >= MAX_DIG_POWER && getFreshToyRemainingMs(state.freshBallUntil, now) > 0;
  }

  function isFreshDuckActive(now = Date.now()): boolean {
    return state.idleMultiplier >= MAX_IDLE_MULTIPLIER && getFreshToyRemainingMs(state.freshDuckUntil, now) > 0;
  }

  function isFreshFrisbeeActive(now = Date.now()): boolean {
    return state.speedMultiplier >= MAX_SPEED_MULTIPLIER && getFreshToyRemainingMs(state.freshFrisbeeUntil, now) > 0;
  }

  function formatFreshRemaining(ms: number): string {
    const totalSec = Math.max(1, Math.ceil(ms / 1000));
    if (totalSec >= 3600) {
      const hrs = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
    }
    if (totalSec >= 60) {
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      return secs > 0 && mins < 10 ? `${mins}m ${secs}s` : `${mins}m`;
    }
    return `${totalSec}s`;
  }

  function getEffectiveDigPower(now = Date.now()): number {
    const basePower = Math.max(BASE_DIG_POWER, Math.min(MAX_DIG_POWER, Number(state.digPower) || BASE_DIG_POWER));
    return isFreshBallActive(now) ? basePower + FRESH_BALL_POWER_BONUS : basePower;
  }

  function getEffectiveSpeedMultiplier(now = Date.now()): number {
    const baseSpeed = Math.max(
      BASE_SPEED_MULTIPLIER,
      Math.min(MAX_SPEED_MULTIPLIER, Number(state.speedMultiplier) || BASE_SPEED_MULTIPLIER)
    );
    return isFreshFrisbeeActive(now)
      ? Math.round((baseSpeed + FRESH_FRISBEE_SPEED_BONUS) * 1000) / 1000
      : baseSpeed;
  }

  function getTotalOfflineRate(now = Date.now(), freshDuckFrac?: number): number {
    const duckBase = Math.max(
      BASE_IDLE_MULTIPLIER,
      Math.min(MAX_IDLE_MULTIPLIER, Number(state.idleMultiplier) || BASE_IDLE_MULTIPLIER)
    );
    const packOfflineAdd = getPackTraitBonuses().offlineBonus;
    const baseTotal = Math.min(MAX_TOTAL_OFFLINE_RATE, Math.round((duckBase + packOfflineAdd) * 1000) / 1000);
    if (typeof freshDuckFrac === 'number') {
      const clampedFrac = Math.max(0, Math.min(1, freshDuckFrac));
      if (clampedFrac <= 0) return baseTotal;
      const boostedTotal = Math.min(
        MAX_TOTAL_OFFLINE_RATE,
        Math.round((duckBase + FRESH_DUCK_OFFLINE_BONUS + packOfflineAdd) * 1000) / 1000
      );
      return Math.round((baseTotal * (1 - clampedFrac) + boostedTotal * clampedFrac) * 10000) / 10000;
    }
    const freshAdd = isFreshDuckActive(now) ? FRESH_DUCK_OFFLINE_BONUS : 0;
    return Math.min(MAX_TOTAL_OFFLINE_RATE, Math.round((duckBase + freshAdd + packOfflineAdd) * 1000) / 1000);
  }

  let state: GameState = {
    bones: 0,
    lifetimeBones: 0,
    magicBones: 0,
    nextNameIndex: 1,
    namePool: [],
    dogs: createInitialDogCounts(),
    shinyDogs: [],
    roster: [],
    dogBox: [],
    packPresets: createDefaultPackPresets(),
    parkPresets: createDefaultParkPresets(),
    perks: [],
    decorInventory: createStarterDecorInventory(),
    placedDecorations: createRandomStarterPlacedDecorations(),
    selectedMushroomColor: 'lavender',
    selectedDecorColors: {},
    placementRotation: 0,
    isPlacingDecor: false,
    activeDecorType: null,
    isMovingDecor: false,
    movingDecorIndex: null,
    unlockedTiles: createDefaultUnlockedTiles(),
    tileMap: {},
    parkExpanded: false,
    unlockedManorColors: createDefaultUnlockedManorColors(),
    manorColor: 'classic',
    doghousePos: { gx: DOGHOUSE_TILE.gx, gy: DOGHOUSE_TILE.gy },
    doghouseRotation: 0,
    doghouseChristmasLightsUnlocked: false,
    doghouseChristmasLightsOn: false,
    pineTreeChristmasLightsOn: false,
    manorOfferingsDateKey: getLocalDateKey(),
    manorOfferingsUsed: 0,
    highestSeenDateKey: getLocalDateKey(),
    isPaintingTiles: false,
    activeTileBrush: 'grass',
    showNameTags: true,
    soundEnabled: true,
    sfxVolume: 1,
    ambientEnabled: true,
    ambientVolume: 1,
    invertParkRotation: false,
    textScale: 1,
    hasSeenHint: false,
    hasSeenIntro: false,
    onboarding: createInitialOnboardingState(),
    parkName: 'PupperPark',
    starterBreed: null,
    starterWasShiny: false,
    everNamedPark: false,
    cameraAngle: 0,
    zoomLevel: 1,
    digPower: BASE_DIG_POWER,
    speedMultiplier: BASE_SPEED_MULTIPLIER,
    idleMultiplier: BASE_IDLE_MULTIPLIER,
    magicChance: BASE_MAGIC_CHANCE,
    boneCapEverShown: false,
    boneCapReachedNotified: false,
    kongTimer: 0,
    baconTimer: 0,
    pupCupTimer: 0,
    xpTreatTimer: 0,
    feastTimer: 0,
    kongStacks: 0,
    baconStacks: 0,
    pupCupStacks: 0,
    xpTreatStacks: 0,
    feastStacks: 0,
    feastAnimTimer: 0,
    hasTennisBall: false,
    hasFrisbee: false,
    hasDuck: false,
    freshBallUntil: 0,
    freshDuckUntil: 0,
    freshFrisbeeUntil: 0,
    isDraftingPerk: false,
    treasurePityProgress: 0,
    packHappiness: HAPPINESS_BASE_FLOOR,
    lastWhistleBoostAt: 0,
    lastFreeTreatAt: 0,
    lastTreatAt: Date.now(),
    costs: {},
    breedEconomyVersion: BREED_ECONOMY_VERSION,
    startDate: Date.now(),
    activePlaySeconds: 0,
    lifetimeMagicBones: 0,
    totalDigsCount: 0,
    totalTapsCount: 0,
    totalPetsCount: 0,
    totalTreatsCount: 0,
    totalDogTreatsServed: 0,
    uniqueTreatsGiven: [],
    totalFeastsGiven: 0,
    totalWhistlesCount: 0,
    totalRerollsCount: 0,
    totalFreshToyBoosts: 0,
    totalShiniesFound: 0,
    totalCheckInsCount: 0,
    totalCheckInDays: 0,
    lastCheckInDateKey: '',
    checkInStreak: 0,
    bestCheckInStreak: 0,
    totalDailyGoalsClaimed: 0,
    totalDailyBonusesClaimed: 0,
    uniqueBreedsOwned: [],
    everRecruitedFieldBreed: false,
    everRecruitedShiny: false,
    everFullPack: false,
    everExpandedPack: false,
    everJoyful: false,
    everEcstatic: false,
    everBuiltWaterPond: false,
    everSwamInPond: false,
    everSkatedOnIce: false,
    everCampfireInSnow: false,
    everAppliedManorColor: false,
    weathersSeen: [],
    auroraNightsVisited: [],
    totalRainDigs: 0,
    totalSnowDigs: 0,
    auroraShiniesFound: 0,
    claimedAchievements: {},
    dailyGoals: createEmptyDailyGoalsState(),
    weeklyParkScore: createEmptyWeeklyParkScoreState(Date.now()),
    highestParkScore: 0,
    highestParkScoreTier: 'starter',
    highestParkScoreWeekKey: '',
    prestigeLevel: 0,
    totalPrestiges: 0,
    prestigeBonusTotal: 0,
    totalPrestigeLegacyMilestones: 0,
    bestPrestigeLegacyMilestones: 0,
    maxShiniesCarriedPrestige: 0,
    runBonesEarned: 0,
    runBoneCapReached: false,
    runMaxHappinessReached: false,
    lastSaveTime: Date.now()
  };

  let onboardingUI: OnboardingUIController | null = null;
  function notifyOnboarding(event: OnboardingEventType): void {
    onboardingUI?.notifyEvent(event);
  }
  function syncOnboardingUI(checkDiscovery = false): void {
    if (!onboardingUI) return;
    if (checkDiscovery) onboardingUI.checkMilestones();
    onboardingUI.sync();
  }

  function initDefaultCosts(): void {
    Object.keys(BREED_CONFIG).forEach(b => {
      state.costs[b] = BREED_CONFIG[b].cost;
    });
    Object.keys(TOY_CONFIG).forEach(t => {
      state.costs[t] = TOY_CONFIG[t].baseCost;
    });
    Object.keys(TREAT_CONFIG).forEach(tr => {
      state.costs[tr] = TREAT_CONFIG[tr].baseCost;
    });
  }

  initDefaultCosts();

  type DecorBonusesResult = {
    counts: Record<DecorType, number>;
    treeCount: number;
    flowerCount: number;
    fountainCount: number;
    campfireCount: number;
    windmillCount: number;
    slideCount: number;
    lampCount: number;
    gazeboCount: number;
    xpMult: number;
    magicAdd: number;
    payoutMult: number;
    paceMult: number;
    cozyFloorBonus: number;
    awayMoodDecayMult: number;
    windyTreasureAdd: number;
    windyBoneAdd: number;
    snowBoneAdd: number;
    snowXpAdd: number;
    sunnyXpAdd: number;
    sunnyPaceAdd: number;
    sunnyBoneAdd: number;
    sunnyTreasureAdd: number;
    twilightRainMagicAdd: number;
    twilightRainBoneAdd: number;
    twilightRainXpAdd: number;
  };
  let cachedDecorBonusesKey = '';
  let cachedDecorBonusesVal: DecorBonusesResult | null = null;

  function getDecorBonuses(): DecorBonusesResult {
    const placed = Array.isArray(state.placedDecorations) ? state.placedDecorations : [];
    let key = String(placed.length);
    for (let i = 0; i < placed.length; i++) {
      key += '|' + (placed[i]?.type || '');
    }
    if (cachedDecorBonusesVal && key === cachedDecorBonusesKey) {
      return cachedDecorBonusesVal;
    }

    const counts = createEmptyDecorInventory();
    placed.forEach(d => {
      if (d && d.type in counts) {
        counts[d.type] += 1;
      }
    });

    let xpBonus = 0;
    let magicAdd = 0;
    let payoutBonus = 0;
    let paceBonus = 0;
    let cozyFloor = 0;

    DECOR_TYPES.forEach(type => {
      const n = counts[type];
      if (n <= 0) return;
      const cfg = DECOR_CONFIG[type];
      xpBonus += n * cfg.xpBonus;
      magicAdd += n * cfg.magicBonus;
      payoutBonus += n * cfg.payoutBonus;
      paceBonus += n * cfg.paceBonus;
      cozyFloor += n * cfg.cozyFloor;
    });

    const campfireCount = counts.campfire || 0;
    const windmillCount = counts.windmill || 0;
    const fountainCount = counts.fountain || 0;
    const slideCount = counts.slide || 0;
    const lampCount = counts.lamp || 0;
    const gazeboCount = counts.gazebo || 0;

    const result: DecorBonusesResult = {
      counts,
      treeCount: counts.tree,
      flowerCount: counts.flowers,
      fountainCount,
      campfireCount,
      windmillCount,
      slideCount,
      lampCount,
      gazeboCount,
      xpMult: 1 + xpBonus,
      magicAdd,
      payoutMult: 1 + payoutBonus,
      paceMult: 1 + paceBonus,
      cozyFloorBonus: Math.round(cozyFloor * 10) / 10,
      awayMoodDecayMult: Math.max(0.70, 1 - campfireCount * CAMPFIRE_AWAY_DECAY_REDUCTION),
      windyTreasureAdd: windmillCount * WINDMILL_WINDY_TREASURE_BONUS,
      windyBoneAdd: windmillCount * WINDMILL_WINDY_BONE_BONUS,
      snowBoneAdd: campfireCount * CAMPFIRE_SNOW_BONE_BONUS,
      snowXpAdd: campfireCount * CAMPFIRE_SNOW_XP_BONUS,
      sunnyXpAdd: slideCount * SLIDE_SUNNY_XP_BONUS,
      sunnyPaceAdd: slideCount * SLIDE_SUNNY_PACE_BONUS,
      sunnyBoneAdd: fountainCount * FOUNTAIN_SUNNY_BONE_BONUS,
      sunnyTreasureAdd: fountainCount * FOUNTAIN_SUNNY_TREASURE_BONUS,
      twilightRainMagicAdd: lampCount * LAMP_TWILIGHT_RAIN_MAGIC_BONUS,
      twilightRainBoneAdd: lampCount * LAMP_TWILIGHT_RAIN_BONE_BONUS + gazeboCount * GAZEBO_TWILIGHT_RAIN_BONE_BONUS,
      twilightRainXpAdd: gazeboCount * GAZEBO_TWILIGHT_RAIN_XP_BONUS
    };
    cachedDecorBonusesKey = key;
    cachedDecorBonusesVal = result;
    return result;
  }

  function buildShuffledNamePool(excludeLower?: Set<string>): string[] {
    const pool = DEFAULT_PUP_NAMES
      .map(n => n.trim())
      .filter(n => n && (!excludeLower || !excludeLower.has(n.toLowerCase())));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool;
  }

  function getNextLoopingPupName(breed: string): string {
    const activeNames = new Set(
      (Array.isArray(state.roster) ? state.roster : [])
        .map(d => (typeof d.name === 'string' ? d.name.trim().toLowerCase() : ''))
        .filter(Boolean)
    );

    if (!Array.isArray(state.namePool)) {
      state.namePool = buildShuffledNamePool(activeNames);
    }

    let chosen: string | null = null;
    for (let attempt = 0; attempt < 2 && !chosen; attempt++) {
      if (state.namePool.length === 0) {
        state.namePool = buildShuffledNamePool(activeNames);
      }
      while (state.namePool.length > 0) {
        const candidate = String(state.namePool.pop() || '').trim();
        if (candidate && !activeNames.has(candidate.toLowerCase())) {
          chosen = candidate;
          break;
        }
      }
    }

    if (!chosen) {
      const fallback = DEFAULT_PUP_NAMES.find(n => !activeNames.has(n.trim().toLowerCase()));
      chosen = fallback ? fallback.trim() : DEFAULT_PUP_NAMES[Math.floor(Math.random() * DEFAULT_PUP_NAMES.length)].trim();
    }

    return chosen || (BREED_LABELS[breed] || 'Pup');
  }

  function rollStarterShiny(): { isShiny: boolean; shinyColor: string | null } {
    const isShiny = Math.random() < STARTER_SHINY_ODDS;
    const shinyColor = isShiny
      ? SHINY_PALETTES[Math.floor(Math.random() * SHINY_PALETTES.length)]
      : null;
    return { isShiny, shinyColor };
  }

  function rollDogBonusStats(): { bonusPayout: number; bonusScaling: number; bonusXp: number; rollGrade: string } {
    const payoutSteps = Math.floor(Math.random() * 6);
    const scalingSteps = Math.floor(Math.random() * 9);
    const xpSteps = Math.floor(Math.random() * 6);

    const bonusPayout = Math.round(payoutSteps * 0.05 * 100) / 100;
    const bonusScaling = Math.round(scalingSteps * 0.02 * 100) / 100;
    const bonusXp = Math.round(xpSteps * 0.03 * 100) / 100;

    const rollRatio = (
      (bonusPayout / BONUS_PAYOUT_MAX) +
      (bonusScaling / BONUS_SCALING_MAX) +
      (bonusXp / BONUS_XP_MAX)
    ) / 3;

    let rollGrade = 'Standard';
    if (rollRatio >= 0.95) {
      rollGrade = 'Max Roll';
    } else if (rollRatio >= 0.65) {
      rollGrade = 'Prime';
    } else if (rollRatio >= 0.35) {
      rollGrade = 'Sharp';
    }

    return { bonusPayout, bonusScaling, bonusXp, rollGrade };
  }

  function isMaxRollGrade(grade: string | undefined | null): boolean {
    if (!grade) return false;
    return grade === 'Max Roll' || grade.endsWith('Max Roll');
  }

  function formatRollGradeText(grade: string | undefined | null): string {
    if (!grade) return 'Standard';
    return isMaxRollGrade(grade) ? 'Max Roll' : grade;
  }

  function formatRollGradeHtml(grade: string | undefined | null): string {
    if (isMaxRollGrade(grade)) {
      return `${uiIconHtml('starFilled')} Max Roll`;
    }
    return formatRollGradeText(grade);
  }

  function getRollRating(entryOrRoll: { bonusPayout?: number; bonusScaling?: number; bonusXp?: number } | null): number {
    if (!entryOrRoll) return 0;
    const payout = typeof entryOrRoll.bonusPayout === 'number' ? entryOrRoll.bonusPayout : 0;
    const scaling = typeof entryOrRoll.bonusScaling === 'number' ? entryOrRoll.bonusScaling : 0;
    const xp = typeof entryOrRoll.bonusXp === 'number' ? entryOrRoll.bonusXp : 0;

    return (
      (payout / BONUS_PAYOUT_MAX) +
      (scaling / BONUS_SCALING_MAX) +
      (xp / BONUS_XP_MAX)
    ) / 3;
  }

  function getDogRerollCount(entry: RosterEntry | null | undefined): number {
    if (!entry || typeof entry.rerollCount !== 'number' || Number.isNaN(entry.rerollCount)) {
      return 0;
    }
    return Math.max(0, Math.floor(entry.rerollCount));
  }

  function getRerollCost(entryOrDogId: RosterEntry | string | null = null): number {
    const entry = typeof entryOrDogId === 'string'
      ? state.roster.find(d => d.id === entryOrDogId)
      : entryOrDogId;
    const dogCount = getDogRerollCount(entry);
    return Math.min(REROLL_MAX_COST, REROLL_STEP_COST * (dogCount + 1));
  }

  function getEffectiveBreedStats(entry: RosterEntry | null | undefined, fallbackBreed = 'aussie') {
    const breedKey = normalizeBreedKey((entry && entry.breed) || fallbackBreed);
    const cfg = BREED_CONFIG[breedKey] || BREED_CONFIG.aussie;
    const bonusPayout = entry && typeof entry.bonusPayout === 'number' ? entry.bonusPayout : 0;
    const bonusScaling = entry && typeof entry.bonusScaling === 'number' ? entry.bonusScaling : 0;
    const bonusXp = entry && typeof entry.bonusXp === 'number' ? entry.bonusXp : 0;

    return {
      ...cfg,
      breedKey,
      boneYield: (cfg.payoutMult || 1.0) + bonusPayout,
      packGrowth: (cfg.scalingMult || 1.0) + bonusScaling,
      quickLearner: (cfg.xpMult || 1.0) + bonusXp,
      bonusPayout,
      bonusScaling,
      bonusXp,
      rollGrade: (entry && entry.rollGrade) || 'Standard'
    };
  }

  function createRosterEntry(
    breed: string,
    isShiny = false,
    shinyColor: string | null = null,
    customName: string | null = null
  ): RosterEntry {
    const rolls = rollDogBonusStats();
    return {
      id: `dog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      breed,
      name: customName || getNextLoopingPupName(breed),
      level: 1,
      xp: 0,
      bonesEarned: 0,
      digsCompleted: 0,
      isFavorite: false,
      isShiny,
      shinyColor: shinyColor || null,
      bonusPayout: rolls.bonusPayout,
      bonusScaling: rolls.bonusScaling,
      bonusXp: rolls.bonusXp,
      rollGrade: rolls.rollGrade,
      rerollCount: 0,
      lastPetHappinessAt: 0
    };
  }

  function getDogPetHappinessCooldownMs(entry: RosterEntry | null | undefined, nowMs = Date.now()): number {
    if (!entry) return 0;
    const last = clampPastTimestamp(entry.lastPetHappinessAt, nowMs, 0);
    if (last <= 0) return 0;
    return Math.max(0, PET_HAPPINESS_COOLDOWN_MS - (nowMs - last));
  }

  function getFreeTreatCooldownMs(nowMs = Date.now()): number {
    const last = clampPastTimestamp(state.lastFreeTreatAt, nowMs, 0);
    if (last <= 0) return 0;
    return Math.max(0, FREE_TREAT_COOLDOWN_MS - (nowMs - last));
  }

  function formatPetCooldownShort(ms: number): string {
    const totalSec = Math.max(1, Math.ceil(ms / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    if (mins > 0) {
      return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
    }
    return `${secs}s`;
  }

  function formatActivePlayTime(rawSeconds: number): string {
    const totalSec = Math.max(0, Math.floor(Number(rawSeconds) || 0));
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (days > 0) {
      return `${days}d ${hours}h ${mins}m`;
    }
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    if (mins > 0) {
      return `${mins}m ${secs}s`;
    }
    return `${secs}s`;
  }

  function getXpNeededForLevel(level: number): number {
    const l = Math.max(1, Math.floor(level));
    // Smooth dig-based progression curve (at 10 base XP per dig):
    // Lv 1: 30 XP (3 digs), Lv 10: 185 XP (~19 digs), Lv 25: 492 XP (~49 digs), Lv 50: 1,081 XP, Lv 99: 2,415 XP
    return Math.floor(30 + (l - 1) * 14 + Math.pow(l - 1, 1.48) * 1.15);
  }

  function grantDogXp(entry: RosterEntry, xpGain: number): boolean {
    if (entry.level >= MAX_DOG_LEVEL) {
      entry.level = MAX_DOG_LEVEL;
      entry.xp = 0;
      return false;
    }
    const safeGain = Math.max(1, Math.round(xpGain));
    entry.xp = (entry.xp || 0) + safeGain;
    let leveledUp = false;
    while (entry.level < MAX_DOG_LEVEL && entry.xp >= getXpNeededForLevel(entry.level)) {
      entry.xp -= getXpNeededForLevel(entry.level);
      entry.level += 1;
      leveledUp = true;
    }
    if (entry.level >= MAX_DOG_LEVEL) {
      entry.level = MAX_DOG_LEVEL;
      entry.xp = 0;
    }
    return leveledUp;
  }

  function getDogLevelBonusMult(entry: RosterEntry | null | undefined): number {
    const lvl = entry && entry.level ? entry.level : 1;
    const rate = getBreedTrait(entry?.breed).levelBonusRate ?? LEVEL_BONUS_PER_LEVEL;
    return computeDogLevelBonusMult(lvl, rate);
  }

  const TREAT_STACK_MAP: Record<string, { timerKey: string; stackKey: string; duration: number }> = {
    xp: { timerKey: 'xpTreatTimer', stackKey: 'xpTreatStacks', duration: TREAT_CONFIG.treatXp.duration },
    kong: { timerKey: 'kongTimer', stackKey: 'kongStacks', duration: TREAT_CONFIG.treatKong.duration },
    cup: { timerKey: 'pupCupTimer', stackKey: 'pupCupStacks', duration: TREAT_CONFIG.treatCup.duration },
    feast: { timerKey: 'feastTimer', stackKey: 'feastStacks', duration: TREAT_CONFIG.treatFeast.duration },
    bacon: { timerKey: 'baconTimer', stackKey: 'baconStacks', duration: TREAT_CONFIG.treatBacon.duration }
  };

  function getTreatMaxDuration(treatKey: string): number {
    const cfg = TREAT_STACK_MAP[treatKey];
    return cfg ? cfg.duration * TIMED_TREAT_MAX_STACKS : 0;
  }

  function isTreatAtMaxDuration(treatKey: string): boolean {
    const cfg = TREAT_STACK_MAP[treatKey];
    if (!cfg) return true;
    const timer = Math.max(0, Number(state[cfg.timerKey]) || 0);
    const maxDur = cfg.duration * TIMED_TREAT_MAX_STACKS;
    return timer > maxDur - cfg.duration + 0.5;
  }

  function getTreatStacks(treatKey: string): number {
    const cfg = TREAT_STACK_MAP[treatKey];
    if (!cfg) return 0;
    const timer = Math.max(0, Number(state[cfg.timerKey]) || 0);
    if (timer <= 0) return 0;
    return Math.min(TIMED_TREAT_MAX_STACKS, Math.max(1, Math.ceil(timer / cfg.duration)));
  }

  const WEATHER_TYPES: Record<WeatherId, WeatherConfig> = {
    sunny: {
      id: 'sunny',
      name: 'Sunny',
      icon: 'weatherSunny',
      shortMod: '+12% Pace',
      modLabel: '+12% Pack Pace',
      desc: 'Warm sunbeams energize your pack with +12% Pack Pace.',
      digSpeedMult: 1.12,
      walkSpeedMult: 1,
      boneMult: 1,
      treasureMult: 1,
      magicAdd: 0,
      xpMult: 1,
      shinyMult: 1
    },
    windy: {
      id: 'windy',
      name: 'Windy',
      icon: 'weatherWindy',
      shortMod: '+25% Treasure',
      modLabel: '+25% Treasure Odds',
      desc: 'Crisp gusts scatter leaves and uncover 25% more rare treasures.',
      digSpeedMult: 1,
      walkSpeedMult: 1,
      boneMult: 1,
      treasureMult: 1.25,
      magicAdd: 0,
      xpMult: 1,
      shinyMult: 1
    },
    rain: {
      id: 'rain',
      name: 'Gentle Rain',
      icon: 'weatherRain',
      shortMod: '+3% Magic',
      modLabel: '+3% Magic Chance',
      desc: 'Soft, soothing showers boost Magic Bone odds by +3% on digs & taps.',
      digSpeedMult: 1,
      walkSpeedMult: 1,
      boneMult: 1,
      treasureMult: 1,
      magicAdd: 0.03,
      xpMult: 1,
      shinyMult: 1
    },
    heavyRain: {
      id: 'heavyRain',
      name: 'Heavy Rain',
      icon: 'weatherHeavyRain',
      shortMod: '+25% Pup XP',
      modLabel: '+25% Pup XP',
      desc: 'Rolling thunderstorms energize the park and boost all Pup XP by +25%.',
      digSpeedMult: 1,
      walkSpeedMult: 1,
      boneMult: 1,
      treasureMult: 1,
      magicAdd: 0,
      xpMult: 1.25,
      shinyMult: 1
    },
    twilight: {
      id: 'twilight',
      name: 'Cozy Twilight',
      icon: 'weatherTwilight',
      shortMod: '+15% Pup XP',
      modLabel: '+15% Pup XP',
      desc: 'Fireflies gather under evening skies, granting pups +15% bonus XP from digs & pets.',
      digSpeedMult: 1,
      walkSpeedMult: 1,
      boneMult: 1,
      treasureMult: 1,
      magicAdd: 0,
      xpMult: 1.15,
      shinyMult: 1
    },
    snow: {
      id: 'snow',
      name: 'Snowfall',
      icon: 'weatherSnow',
      shortMod: '+15% Bones',
      modLabel: '+15% Bone Yield',
      desc: 'Winter snowfall blankets the park and boosts all Bone payouts by +15%.',
      digSpeedMult: 1,
      walkSpeedMult: 1,
      boneMult: 1.15,
      treasureMult: 1,
      magicAdd: 0,
      xpMult: 1,
      shinyMult: 1
    },
    aurora: {
      id: 'aurora',
      name: 'Aurora Borealis',
      icon: 'weatherAurora',
      shortMod: '2× Shiny',
      modLabel: '2× Shiny Odds',
      desc: 'A rare once-a-week night sky aurora shimmers overhead, doubling Shiny odds when adopting or rerolling pups!',
      digSpeedMult: 1,
      walkSpeedMult: 1,
      boneMult: 1,
      treasureMult: 1,
      magicAdd: 0,
      xpMult: 1,
      shinyMult: 2
    }
  };

  function getAuroraNightKey(nowMs = Date.now()): string {
    const d = new Date(nowMs);
    const anchor =
      d.getHours() < 3
        ? new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 20, 0, 0, 0)
        : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 20, 0, 0, 0);
    return String(getAuroraWindowForWeek(anchor).startBucket);
  }

  function recordWeatherExperience(weatherId: WeatherId, nowMs = Date.now()): boolean {
    if (!VALID_WEATHER_IDS.has(weatherId)) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    let changed = false;
    if (!Array.isArray(state.weathersSeen)) state.weathersSeen = [];
    if (!state.weathersSeen.includes(weatherId)) {
      state.weathersSeen.push(weatherId);
      changed = true;
    }
    if (weatherId === 'snow' && (state.placedDecorations || []).some(d => d.type === 'campfire') && !state.everCampfireInSnow) {
      state.everCampfireInSnow = true;
      changed = true;
    }
    if (weatherId === 'aurora') {
      if (!Array.isArray(state.auroraNightsVisited)) state.auroraNightsVisited = [];
      const nightKey = getAuroraNightKey(nowMs);
      if (!state.auroraNightsVisited.includes(nightKey)) {
        state.auroraNightsVisited.push(nightKey);
        changed = true;
      }
    }
    return changed;
  }

  function recordTreatServedMetrics(treatKind: string, dogCount: number): void {
    const served = Math.max(1, Math.floor(dogCount));
    state.totalDogTreatsServed = (Number(state.totalDogTreatsServed) || 0) + served;
    if (VALID_TREAT_VARIETIES.has(treatKind)) {
      if (!Array.isArray(state.uniqueTreatsGiven)) state.uniqueTreatsGiven = [];
      if (!state.uniqueTreatsGiven.includes(treatKind)) {
        state.uniqueTreatsGiven.push(treatKind);
      }
    }
    if (treatKind === 'feast') {
      state.totalFeastsGiven = (Number(state.totalFeastsGiven) || 0) + 1;
    }
  }

  function getHourBucket(ts = Date.now()): number {
    return Math.floor(ts / 3600000);
  }

  let currentWeatherHour = getHourBucket();
  let lastFullMoonActive = isFullMoonDay();

  function getEffectiveWeatherConfig(weatherId: WeatherId): WeatherConfig {
    const base = WEATHER_TYPES[weatherId] || WEATHER_TYPES.sunny;
    const formatPctShort = (v: number): string => {
      const pct = Math.round(v * 1000) / 10;
      return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
    };

    if (base.id === 'sunny') {
      const decorBonuses = getDecorBonuses();
      if (decorBonuses.slideCount <= 0 && decorBonuses.fountainCount <= 0) return base;
      const digSpeedMult = Math.round((base.digSpeedMult + decorBonuses.sunnyPaceAdd) * 100) / 100;
      const xpMult = Math.round((base.xpMult + decorBonuses.sunnyXpAdd) * 100) / 100;
      const boneMult = Math.round((base.boneMult + decorBonuses.sunnyBoneAdd) * 100) / 100;
      const treasureMult = Math.round((base.treasureMult + decorBonuses.sunnyTreasureAdd) * 100) / 100;

      const pacePct = Math.round((digSpeedMult - 1) * 100);
      const xpPct = Math.round((xpMult - 1) * 100);
      const bonePct = Math.round((boneMult - 1) * 100);
      const treasurePct = Math.round((treasureMult - 1) * 100);

      const sources: string[] = [];
      if (decorBonuses.slideCount > 0) sources.push('Slide');
      if (decorBonuses.fountainCount > 0) {
        sources.push(decorBonuses.fountainCount === 1 ? 'Fountain' : `${decorBonuses.fountainCount} Fountains`);
      }
      const sourceLabel = sources.join(' & ');

      const modParts: string[] = [`+${pacePct}% Pace`];
      if (bonePct > 0) modParts.push(`+${bonePct}% Bones`);
      if (xpPct > 0) modParts.push(`+${xpPct}% XP`);
      if (treasurePct > 0) modParts.push(`+${treasurePct}% Treasure`);

      const shortMod =
        bonePct > 0
          ? `+${pacePct}% Pace, +${bonePct}% Bones`
          : `+${pacePct}% Pace, +${xpPct}% XP`;

      return {
        ...base,
        digSpeedMult,
        xpMult,
        boneMult,
        treasureMult,
        shortMod,
        modLabel: `${modParts.join(' · ')} (${sourceLabel})`,
        desc: `Warm sunbeams energize your ${sourceLabel} — boosting ${modParts.join(', ')}.`
      };
    }

    if (base.id === 'windy') {
      const decorBonuses = getDecorBonuses();
      if (decorBonuses.windmillCount <= 0) return base;
      const treasureMult = Math.round((base.treasureMult + decorBonuses.windyTreasureAdd) * 100) / 100;
      const boneMult = Math.round((base.boneMult + decorBonuses.windyBoneAdd) * 100) / 100;
      const treasurePct = Math.round((treasureMult - 1) * 100);
      const bonePct = Math.round((boneMult - 1) * 100);
      const millLabel = decorBonuses.windmillCount === 1 ? 'Windmill' : `${decorBonuses.windmillCount} Windmills`;
      return {
        ...base,
        treasureMult,
        boneMult,
        shortMod: `+${treasurePct}% Treasure, +${bonePct}% Bones`,
        modLabel: `+${treasurePct}% Treasure · +${bonePct}% Bones (${millLabel})`,
        desc: `Crisp gusts spin your ${millLabel} — uncovering +${treasurePct}% rare treasures and boosting Bone payouts by +${bonePct}%.`
      };
    }

    if (base.id === 'rain' || base.id === 'heavyRain' || base.id === 'twilight' || base.id === 'aurora') {
      const decorBonuses = getDecorBonuses();
      if (decorBonuses.lampCount <= 0 && decorBonuses.gazeboCount <= 0) return base;
      const magicAdd = Math.round((base.magicAdd + decorBonuses.twilightRainMagicAdd) * 10000) / 10000;
      const boneMult = Math.round((base.boneMult + decorBonuses.twilightRainBoneAdd) * 100) / 100;
      const xpMult = Math.round((base.xpMult + decorBonuses.twilightRainXpAdd) * 100) / 100;

      const magicPctStr = formatPctShort(magicAdd);
      const bonePct = Math.round((boneMult - 1) * 100);
      const xpPct = Math.round((xpMult - 1) * 100);

      const sources: string[] = [];
      if (decorBonuses.lampCount > 0) {
        sources.push(decorBonuses.lampCount === 1 ? 'Lamp' : `${decorBonuses.lampCount} Lamps`);
      }
      if (decorBonuses.gazeboCount > 0) sources.push('Gazebo');
      const sourceLabel = sources.join(' & ');

      const modParts: string[] = [];
      if (base.shinyMult > 1) modParts.push(`${base.shinyMult}× Shiny`);
      if (magicAdd > 0) modParts.push(`+${magicPctStr}% Magic`);
      if (bonePct > 0) modParts.push(`+${bonePct}% Bones`);
      if (xpPct > 0) modParts.push(`+${xpPct}% XP`);
      if (base.walkSpeedMult < 1) modParts.push(`-${Math.round((1 - base.walkSpeedMult) * 100)}% Walk`);

      const shortMod =
        base.id === 'aurora'
          ? `2× Shiny, +${bonePct}% Bones`
          : base.id === 'rain'
            ? `+${magicPctStr}% Magic, +${bonePct}% Bones`
            : `+${xpPct}% XP, +${bonePct}% Bones`;

      const weatherMood =
        base.id === 'rain' || base.id === 'heavyRain'
          ? 'in the rain'
          : base.id === 'aurora'
            ? 'under the aurora'
            : 'in the twilight glow';

      return {
        ...base,
        magicAdd,
        boneMult,
        xpMult,
        shortMod,
        modLabel: `${modParts.join(' · ')} (${sourceLabel})`,
        desc: `Your cozy ${sourceLabel} shines ${weatherMood} — granting ${modParts.join(', ')}.`
      };
    }

    if (base.id === 'snow') {
      const decorBonuses = getDecorBonuses();
      if (decorBonuses.campfireCount <= 0) return base;
      const boneMult = Math.round((base.boneMult + decorBonuses.snowBoneAdd) * 100) / 100;
      const xpMult = Math.round((base.xpMult + decorBonuses.snowXpAdd) * 100) / 100;
      const bonePct = Math.round((boneMult - 1) * 100);
      const xpPct = Math.round((xpMult - 1) * 100);
      const fireLabel = decorBonuses.campfireCount === 1 ? 'Campfire' : `${decorBonuses.campfireCount} Campfires`;
      return {
        ...base,
        boneMult,
        xpMult,
        shortMod: `+${bonePct}% Bones, +${xpPct}% XP`,
        modLabel: `+${bonePct}% Bones · +${xpPct}% XP (${fireLabel})`,
        desc: `Your crackling ${fireLabel} keeps the pack warm in the snow — boosting Bone payouts by +${bonePct}% and Pup XP by +${xpPct}%.`
      };
    }
    return base;
  }

  function getCurrentWeather(): WeatherConfig {
    return getEffectiveWeatherConfig(getWeatherIdForHour(currentWeatherHour));
  }

  function getNextWeatherInfo(nowMs = Date.now()): { next: WeatherConfig; msRemaining: number } {
    const currentScheduled = getWeatherIdForHour(currentWeatherHour);
    let nextHour = currentWeatherHour + 1;
    if (currentScheduled === 'aurora') {
      let guard = 0;
      while (getWeatherIdForHour(nextHour) === 'aurora' && guard < 12) {
        nextHour++;
        guard++;
      }
    }
    const msRemaining = Math.max(0, nextHour * 3600000 - nowMs);
    return {
      next: WEATHER_TYPES[getWeatherIdForHour(nextHour)],
      msRemaining
    };
  }

  function getToyFloorBreakdown(now = Date.now()): {
    ownedCount: number;
    floorBonus: number;
    freshCount: number;
    freshFloorBonus: number;
  } {
    let ownedCount = 0;
    let floorBonus = 0;
    let freshCount = 0;
    if (state.hasTennisBall) {
      ownedCount += 1;
      floorBonus += 1 + Math.min(2, Math.floor(Math.max(0, state.digPower - BASE_DIG_POWER) / 7));
      if (isFreshBallActive(now)) freshCount += 1;
    }
    if (state.hasDuck) {
      ownedCount += 1;
      floorBonus += 1 + Math.min(2, Math.floor(Math.max(0, state.idleMultiplier - BASE_IDLE_MULTIPLIER) / 0.10));
      if (isFreshDuckActive(now)) freshCount += 1;
    }
    if (state.hasFrisbee) {
      ownedCount += 1;
      floorBonus += 1 + Math.min(2, Math.floor(Math.max(0, state.speedMultiplier - BASE_SPEED_MULTIPLIER) / 0.35));
      if (isFreshFrisbeeActive(now)) freshCount += 1;
    }
    return {
      ownedCount,
      floorBonus,
      freshCount,
      freshFloorBonus: Math.min(HAPPINESS_MAX_FRESH_TOY_FLOOR, freshCount * FRESH_TOY_COZY_FLOOR_BONUS)
    };
  }

  function getDecorFloorBonus(): number {
    return getDecorBonuses().cozyFloorBonus + (state.parkExpanded ? PARK_EXPANSION_COZY_FLOOR_BONUS : 0);
  }

  function getPackHappinessCap(): number {
    const rawCap = HAPPINESS_BASE_CAP + getDecorFloorBonus();
    return Math.min(HAPPINESS_MAX, Math.round(rawCap * 10) / 10);
  }

  function isEcstaticUnlocked(): boolean {
    return getPackHappinessCap() >= 90;
  }

  function getEcstaticDecorDecayMult(): number {
    const extraDecor = Math.max(0, getDecorFloorBonus() - HAPPINESS_ECSTATIC_DECOR_REQ);
    return Math.max(0.50, 1 - extraDecor * 0.02);
  }

  function getCozyFloor(now = Date.now()): number {
    const toyInfo = getToyFloorBreakdown(now);
    const decorFloor = getDecorFloorBonus();
    const treasureFloor = getPerkMultipliers().cozyFloorAdd;
    const packTraitFloor = computePackCozyFloorBonus(state.roster || []);
    const permanentFloor = Math.min(
      HAPPINESS_MAX_FLOOR,
      HAPPINESS_BASE_FLOOR + toyInfo.floorBonus + decorFloor + treasureFloor + packTraitFloor
    );
    return Math.min(
      getPackHappinessCap(),
      Math.round((permanentFloor + toyInfo.freshFloorBonus) * 10) / 10
    );
  }

  function getHappinessTierIndex(value: number): number {
    if (Math.round(value) >= 90 && isEcstaticUnlocked()) return 3;
    if (value >= 70) return 2;
    if (value >= 50) return 1;
    return 0;
  }

  function getLiveTreatAppetiteInfo(nowMs = Date.now()): TreatAppetiteInfo {
    const hasShopTreat = getActiveTreatTypeCount() > 0;
    const lastFed = typeof state.lastTreatAt === 'number' && Number.isFinite(state.lastTreatAt) && state.lastTreatAt > 0
      ? state.lastTreatAt
      : nowMs;
    return getTreatAppetiteInfo(computeAwakeElapsedMs(lastFed, nowMs), hasShopTreat, {
      satisfiedMs: TREAT_SATISFIED_LIVE_MS,
      hungryMs: TREAT_HUNGRY_LIVE_MS,
      hungryDecayMult: TREAT_HUNGRY_DECAY_MULT,
      cravingDecayMult: TREAT_CRAVING_DECAY_MULT,
      cravingFloorDrop: TREAT_CRAVING_FLOOR_DROP
    });
  }

  function getEffectiveHappinessFloor(nowMs = Date.now()): number {
    const cozyFloor = getCozyFloor(nowMs);
    const appetite = getLiveTreatAppetiteInfo(nowMs);
    if (appetite.floorDrop <= 0) return cozyFloor;
    const minFloor = Math.min(cozyFloor, HAPPINESS_CRAVING_MIN_FLOOR);
    return Math.max(minFloor, Math.round((cozyFloor - appetite.floorDrop) * 10) / 10);
  }

  function formatTimeSinceTreatShort(ms: number): string {
    const totalMin = Math.max(0, Math.floor(ms / 60000));
    if (totalMin < 1) return 'just now';
    if (totalMin < 60) return `${totalMin}m ago`;
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    return mins > 0 ? `${hours}h ${mins}m ago` : `${hours}h ago`;
  }

  function getActiveFreeSnapsMult(overrideActive?: boolean, nowMs = Date.now()): number {
    const active = typeof overrideActive === 'boolean'
      ? overrideActive
      : getFreeTreatCooldownMs(nowMs) > 0;
    return active ? 1 + FREE_TREAT_BONE_BONUS : 1;
  }

  function getPackHappinessInfo(moodOverride?: number, cozyFloorOverride?: number): HappinessInfo {
    const cap = getPackHappinessCap();
    const floor = typeof cozyFloorOverride === 'number' && Number.isFinite(cozyFloorOverride)
      ? Math.max(0, Math.min(cap, cozyFloorOverride))
      : getCozyFloor();
    const raw = typeof moodOverride === 'number' && Number.isFinite(moodOverride)
      ? moodOverride
      : typeof state.packHappiness === 'number' && !Number.isNaN(state.packHappiness)
        ? state.packHappiness
        : floor;
    const minAllowed = typeof moodOverride === 'number' && Number.isFinite(moodOverride)
      ? Math.min(floor, HAPPINESS_CRAVING_MIN_FLOOR)
      : Math.min(
          floor,
          getEffectiveHappinessFloor(),
          Number.isFinite(raw) ? Math.max(HAPPINESS_CRAVING_MIN_FLOOR, raw) : floor
        );
    const value = Math.max(minAllowed, Math.min(cap, raw));
    const roundedPct = Math.round(value);

    if (roundedPct >= 90 && isEcstaticUnlocked()) {
      return {
        value,
        roundedPct,
        floor,
        tier: 'ecstatic',
        name: 'Ecstatic',
        icon: 'moodEcstatic',
        boneMult: 1.18,
        xpMult: 1.15,
        paceMult: 1.08,
        magicAdd: 0.02,
        wagMult: 1.48,
        wagAmp: 1.35,
        shortBonus: '+18%',
        bonusSummary: '+18% Bones | +15% XP | +8% Pace | +2% Magic'
      };
    }
    if (value >= 70) {
      return {
        value,
        roundedPct,
        floor,
        tier: 'joyful',
        name: 'Joyful',
        icon: 'moodJoyful',
        boneMult: 1.10,
        xpMult: 1.10,
        paceMult: 1.04,
        magicAdd: 0,
        wagMult: 1.26,
        wagAmp: 1.2,
        shortBonus: '+10%',
        bonusSummary: '+10% Bones & XP | +4% Pace'
      };
    }
    if (value >= 50) {
      return {
        value,
        roundedPct,
        floor,
        tier: 'happy',
        name: 'Happy',
        icon: 'moodHappy',
        boneMult: 1.05,
        xpMult: 1.05,
        paceMult: 1.0,
        magicAdd: 0,
        wagMult: 1.12,
        wagAmp: 1.08,
        shortBonus: '+5%',
        bonusSummary: '+5% Bones & XP'
      };
    }
    return {
      value,
      roundedPct,
      floor,
      tier: 'cozy',
      name: 'Cozy',
      icon: 'moodCozy',
      boneMult: 1.0,
      xpMult: 1.0,
      paceMult: 1.0,
      magicAdd: 0,
      wagMult: 1.0,
      wagAmp: 1.0,
      shortBonus: `${roundedPct}%`,
      bonusSummary: 'Base cozy mood'
    };
  }

  function addPackHappiness(delta: number, _announceTierUp = true): void {
    const effectiveFloor = getEffectiveHappinessFloor();
    const cap = getPackHappinessCap();
    const rawCur = Number(state.packHappiness);
    const baseCur = Number.isFinite(rawCur) ? rawCur : effectiveFloor;
    const minFloor = Math.min(effectiveFloor, Math.max(HAPPINESS_CRAVING_MIN_FLOOR, baseCur));
    const prev = Math.max(minFloor, Math.min(cap, baseCur));
    const prevTier = getHappinessTierIndex(prev);
    const next = Math.max(minFloor, Math.min(cap, prev + delta));
    state.packHappiness = next;

    if (next >= 70) {
      state.everJoyful = true;
      recordDailyProgress('joyfulReached', 1, true);
    }
    if (next >= 90 && isEcstaticUnlocked()) {
      state.everEcstatic = true;
    }
    const unlockedRunMaxHappiness = !state.runMaxHappinessReached && cap >= 100 && next >= 99.5;
    if (unlockedRunMaxHappiness) {
      state.runMaxHappinessReached = true;
    }

    const nextTier = getHappinessTierIndex(next);
    if (nextTier !== prevTier || unlockedRunMaxHappiness) {
      updateUI();
    } else if (Math.round(next) !== Math.round(prev)) {
      refreshMoodHUD();
    }
  }

  let lastPlayMoodAt = 0;
  function awardPlayMood(baseAmount: number, traitBonus = 0): void {
    const nowMs = Date.now();
    if (nowMs - lastPlayMoodAt < PLAY_MOOD_COOLDOWN_MS) return;
    lastPlayMoodAt = nowMs;
    const effectiveFloor = getEffectiveHappinessFloor(nowMs);
    const playCap = Math.min(HAPPINESS_PASSIVE_PLAY_CAP, getPackHappinessCap());
    const rawCur = Number(state.packHappiness);
    const cur = Number.isFinite(rawCur)
      ? Math.max(Math.min(effectiveFloor, HAPPINESS_CRAVING_MIN_FLOOR), rawCur)
      : effectiveFloor;
    if (cur >= playCap) return;
    const gain = Math.min(baseAmount + traitBonus, playCap - cur);
    if (gain > 0) {
      addPackHappiness(gain);
    }
  }

  function getActiveXpBoostMult(): number {
    const treatMult = state.xpTreatTimer > 0
      ? 1 + (TREAT_CONFIG.treatXp.xpBonus || 1.0)
      : 1;
    const packTraits = getPackTraitBonuses();
    return (
      treatMult *
      getDecorBonuses().xpMult *
      getCurrentWeather().xpMult *
      getPackHappinessInfo().xpMult *
      getPerkMultipliers().xpMult *
      getPrestigeXpMult(getCurrentPrestigeBonus()) *
      (1 + packTraits.packXpAura) *
      (1 + packTraits.packRottweilerXpAura)
    );
  }

  function getActiveCupMult(overrideActive?: boolean): number {
    const active = typeof overrideActive === 'boolean' ? overrideActive : state.pupCupTimer > 0;
    return active ? 1 + TREAT_CONFIG.treatCup.payoutBonus : 1;
  }

  function getActiveFeastAndBaconMult(overrideFeast?: boolean, overrideBacon?: boolean): number {
    let mult = 1;
    const feastActive = typeof overrideFeast === 'boolean' ? overrideFeast : state.feastTimer > 0;
    if (feastActive) {
      mult *= 1 + TREAT_CONFIG.treatFeast.payoutBonus;
    }
    const baconActive = typeof overrideBacon === 'boolean' ? overrideBacon : state.baconTimer > 0;
    if (baconActive) {
      mult *= 1 + TREAT_CONFIG.treatBacon.payoutBonus;
    }
    return mult;
  }

  function getActiveBaconPaceMult(overrideBacon?: boolean): number {
    const baconActive = typeof overrideBacon === 'boolean' ? overrideBacon : state.baconTimer > 0;
    return baconActive ? 1 + (TREAT_CONFIG.treatBacon.paceBonus || 0.35) : 1;
  }

  function getMaxOfflineSeconds(): number {
    return hasGrandDoghousePlaced() ? MANOR_MAX_OFFLINE_SECONDS : BASE_MAX_OFFLINE_SECONDS;
  }

  function getTreasurePityMultiplier(progress: number): number {
    const safe = Math.max(0, Number(progress) || 0);
    if (safe <= TREASURE_PITY_SOFT_START) return 1;
    return 1 + TREASURE_PITY_RAMP * Math.pow(safe - TREASURE_PITY_SOFT_START, 1.5);
  }

  function roundTreatCost(raw: number): number {
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    if (raw < 500) return Math.round(raw / 10) * 10;
    if (raw < 5000) return Math.round(raw / 50) * 50;
    if (raw < 50000) return Math.round(raw / 250) * 250;
    return Math.round(raw / 1000) * 1000;
  }

  function getUntreatedPackBonesPerMin(): number {
    return Math.max(0, getEstimatedPackRates({
      cupActive: false,
      feastActive: false,
      baconActive: false,
      kongActive: false,
      xpTreatActive: false,
      freeSnapsActive: false,
      digPowerOverride: Math.max(BASE_DIG_POWER, Math.min(MAX_DIG_POWER, Number(state.digPower) || BASE_DIG_POWER)),
      speedMultOverride: Math.max(BASE_SPEED_MULTIPLIER, Math.min(MAX_SPEED_MULTIPLIER, Number(state.speedMultiplier) || BASE_SPEED_MULTIPLIER))
    }).bonesPerMin);
  }

  function getTreatCost(costKey: string, untreatedBonesPerMin?: number): number {
    const econ = TREAT_CONFIG[costKey];
    if (!econ) return 0;
    const baseBpm = typeof untreatedBonesPerMin === 'number'
      ? untreatedBonesPerMin
      : getUntreatedPackBonesPerMin();
    const scaled = baseBpm * econ.bpmFactor;
    const clamped = Math.max(econ.baseCost, Math.min(econ.priceCap, scaled));
    return Math.max(econ.baseCost, Math.min(econ.priceCap, roundTreatCost(clamped)));
  }

  function getFreshToyCost(kind: 'ball' | 'duck' | 'frisbee', untreatedBonesPerMin?: number): number {
    const cfg = FRESH_TOY_PRICING[kind];
    if (!cfg) return 0;
    const baseBpm = typeof untreatedBonesPerMin === 'number'
      ? untreatedBonesPerMin
      : getUntreatedPackBonesPerMin();
    const scaled = baseBpm * cfg.bpmFactor;
    const clamped = Math.max(cfg.minCost, Math.min(cfg.maxCost, scaled));
    return Math.max(cfg.minCost, Math.min(cfg.maxCost, roundTreatCost(clamped)));
  }

  const tennisBall: TennisBallSimState = {
    gx: 3.5,
    gy: 3.5,
    targetGx: 3.5,
    targetGy: 3.5,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    waterDip: 0,
    waterDipVel: 0,
    wasInWater: false,
    spinAngle: 0,
    squash: 0,
    isRolling: false,
    timer: 6.0,
    bouncePhase: 0,
    passChainCount: 0,
    ricochetCount: 0,
    soundCooldown: 0,
    chaserRedirectCooldown: 0,
    kickerGrace: 0,
    kicker: null,
    chaser: null
  };
  const frisbee: FrisbeeSimState = {
    gx: 2.0,
    gy: 5.0,
    targetGx: 2.0,
    targetGy: 5.0,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    waterDip: 0,
    waterDipVel: 0,
    wasInWater: false,
    spinAngle: 0,
    tilt: 0,
    wobble: 0,
    wobblePhase: 0,
    curveRate: 0,
    isMoving: false,
    timer: 7.5,
    ricochetCount: 0,
    soundCooldown: 0,
    chaserRedirectCooldown: 0,
    kickerGrace: 0,
    kicker: null,
    chaser: null
  };
  const duck: DuckSimState = {
    gx: 5.0,
    gy: 5.0,
    targetGx: 5.0,
    targetGy: 5.0,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    waterDip: 0,
    waterDipVel: 0,
    wasInWater: false,
    squash: 0,
    wobble: 0,
    facingRight: true,
    isMoved: false,
    timer: 5.5,
    quackPhase: 0,
    ricochetCount: 0,
    soundCooldown: 0,
    chaserRedirectCooldown: 0,
    kickerGrace: 0,
    kicker: null,
    chaser: null
  };

  let parkBarkCooldown = PARK_BARK_MIN_COOLDOWN + Math.random() * (PARK_BARK_MAX_COOLDOWN - PARK_BARK_MIN_COOLDOWN);
  const barkPopups: BarkPopupItem[] = [];

  const floatingTexts: Array<{
    x: number;
    y: number;
    text: string;
    color: string;
    age: number;
    duration: number;
    align?: CanvasTextAlign;
    icon?: FloatingTextIcon;
  }> = [];

  const tileRipples: Array<{
    gx: number;
    gy: number;
    age: number;
    duration: number;
    color: string;
  }> = [];

  const fireflies = Array.from({ length: 28 }, (_, idx) => ({
    gx: 0.4 + Math.random() * 6.2,
    gy: 0.4 + Math.random() * 6.2,
    height: 18 + Math.random() * 44,
    phase: Math.random() * Math.PI * 2,
    speed: 0.5 + Math.random() * 0.7,
    twilightOnly: idx >= 14
  }));

  const skyStars = Array.from({ length: 42 }, () => ({
    x: 0.04 + Math.random() * 0.92,
    y: 0.04 + Math.random() * 0.54,
    r: 0.65 + Math.random() * 1.15,
    phase: Math.random() * Math.PI * 2,
    speed: 0.65 + Math.random() * 1.15,
    alpha: 0.35 + Math.random() * 0.45
  }));

  const weatherWeights: Record<WeatherId, number> = {
    sunny: 0,
    windy: 0,
    rain: 0,
    heavyRain: 0,
    twilight: 0,
    snow: 0,
    aurora: 0
  };
  weatherWeights[getCurrentWeather().id] = 1;
  let snowGroundCover = computeInitialSnowCover(Date.now());

  const AURORA_MOTE_COLORS = ['#2ef5a7', '#38bdf8', '#c084fc', '#f472b6', '#7efce0'];
  const auroraMotes = Array.from({ length: 28 }, (_, idx) => ({
    x: Math.random(),
    y: 0.06 + Math.random() * 0.86,
    r: 1.2 + Math.random() * 2.0,
    speedY: -0.008 - Math.random() * 0.012,
    drift: Math.random() * Math.PI * 2,
    phase: Math.random() * Math.PI * 2,
    color: AURORA_MOTE_COLORS[idx % AURORA_MOTE_COLORS.length]
  }));

  const sunMotes = Array.from({ length: 20 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.5 + Math.random() * 2.3,
    speedY: -0.012 - Math.random() * 0.018,
    drift: Math.random() * Math.PI * 2,
    phase: Math.random() * Math.PI * 2
  }));

  const LEAF_COLORS = ['#e17055', '#fdcb6e', '#55efc4', '#fab1a0', '#f39c12'];
  const windLeaves = Array.from({ length: 24 }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: 0.08 + Math.random() * 0.08,
    vy: 0.045 + Math.random() * 0.055,
    size: 4 + Math.random() * 3.5,
    rot: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 3.2,
    sway: Math.random() * Math.PI * 2,
    color: LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)]
  }));

  const windGusts = Array.from({ length: 5 }, (_, idx) => ({
    x: Math.random(),
    y: 0.14 + idx * 0.17,
    len: 70 + Math.random() * 60,
    speed: 0.35 + Math.random() * 0.25,
    phase: Math.random() * Math.PI * 2
  }));

  const rainDrops = Array.from({ length: 56 }, () => ({
    x: Math.random(),
    y: Math.random(),
    len: 12 + Math.random() * 12,
    speed: 0.72 + Math.random() * 0.38
  }));

  const snowFlakes = Array.from({ length: 72 }, (_, idx) => {
    const foreground = idx % 3 === 0;
    return {
      x: Math.random(),
      y: Math.random(),
      r: foreground ? 2.1 + Math.random() * 1.9 : 1.1 + Math.random() * 1.2,
      speedY: foreground ? 0.075 + Math.random() * 0.045 : 0.042 + Math.random() * 0.032,
      driftAmp: foreground ? 0.022 + Math.random() * 0.018 : 0.012 + Math.random() * 0.014,
      driftFreq: 0.9 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      alpha: foreground ? 0.72 + Math.random() * 0.24 : 0.44 + Math.random() * 0.26,
      foreground
    };
  });

  function getGridSize(): number {
    return state.parkExpanded ? EXPANDED_GRID_SIZE : BASE_GRID_SIZE;
  }

  function getMaxDogs(): number {
    return getSafeMaxActiveDogs(
      state.parkExpanded,
      Array.isArray(state.roster) ? state.roster.length : 0,
      BASE_MAX_DOGS,
      EXPANDED_MAX_DOGS
    );
  }

  function getCurrentBoneCap(): number {
    return getEffectiveBoneCap(state.prestigeLevel);
  }

  function getCurrentPrestigeBonus(): number {
    return normalizePrestigeBonus(state.prestigeBonusTotal);
  }

  const rainSplashes = Array.from({ length: 12 }, () => ({
    gx: 0.4 + Math.random() * (getGridSize() - 0.8),
    gy: 0.4 + Math.random() * (getGridSize() - 0.8),
    age: Math.random() * 0.7,
    duration: 0.55 + Math.random() * 0.25
  }));

  const stormRainDrops = Array.from({ length: 115 }, () => ({
    x: Math.random() * 1.2,
    y: Math.random(),
    len: 17 + Math.random() * 16,
    speed: 1.15 + Math.random() * 0.55,
    width: 1.25 + Math.random() * 0.85
  }));

  const stormSplashes = Array.from({ length: 18 }, () => ({
    gx: 0.35 + Math.random() * (getGridSize() - 0.7),
    gy: 0.35 + Math.random() * (getGridSize() - 0.7),
    age: Math.random() * 0.45,
    duration: 0.34 + Math.random() * 0.18
  }));

  interface LightningSegment {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    width: number;
  }

  let lightningBoltSegments: LightningSegment[] = [];
  let lightningOriginX = 0;
  let lightningBoltAge = 99;
  let lightningBoltDuration = 0.42;
  let lightningFlashAlpha = 0;
  let nextLightningTimer = 1.8;
  let pendingThunderTimer = -1;
  let pendingThunderIntensity = 1;

  function triggerLightningStrike(vw: number, vh: number): void {
    const segments: LightningSegment[] = [];
    const startX = vw * (0.12 + Math.random() * 0.76);
    const endY = vh * (0.28 + Math.random() * 0.2);
    const steps = 8 + Math.floor(Math.random() * 4);
    let cx = startX;
    let cy = -6;
    const stepY = (endY - cy) / steps;

    for (let i = 0; i < steps; i++) {
      const jitterX = (Math.random() - 0.5) * Math.min(64, vw * 0.075);
      const nx = cx + jitterX;
      const ny = cy + stepY * (0.85 + Math.random() * 0.3);
      const width = Math.max(1.0, 2.5 - (i / steps) * 1.4);
      segments.push({ x1: cx, y1: cy, x2: nx, y2: ny, width });

      // Occasional branching fork off the distant main bolt
      if (i >= 1 && i <= steps - 2 && Math.random() < 0.46) {
        let bx = nx;
        let by = ny;
        const dir = Math.random() < 0.5 ? -1 : 1;
        const branchSteps = 2 + Math.floor(Math.random() * 3);
        for (let b = 0; b < branchSteps; b++) {
          const nbx = bx + dir * (10 + Math.random() * 20);
          const nby = by + stepY * (0.55 + Math.random() * 0.45);
          segments.push({ x1: bx, y1: by, x2: nbx, y2: nby, width: Math.max(0.7, width * 0.5) });
          bx = nbx;
          by = nby;
        }
      }

      cx = nx;
      cy = ny;
    }

    lightningBoltSegments = segments;
    lightningOriginX = startX;
    lightningBoltAge = 0;
    lightningBoltDuration = 0.36 + Math.random() * 0.14;
    lightningFlashAlpha = 0.68 + Math.random() * 0.22;
    pendingThunderTimer = 0.28 + Math.random() * 0.42;
    pendingThunderIntensity = 0.75 + Math.random() * 0.35;
  }

  let lastManualGrassTapAt = 0;
  let lastKongTapMagicAt = 0;

  function addFloatingText(
    x: number,
    y: number,
    text: string,
    color = '#ffeaa7',
    align: CanvasTextAlign = 'center',
    icon?: FloatingTextIcon
  ): void {
    floatingTexts.push({ x, y, text, color, age: 0, duration: 0.85, align, icon });
    if (floatingTexts.length > 24) {
      floatingTexts.shift();
    }
  }

  type PillAnchor = { flyX: number; flyY: number; textX: number; textY: number };
  let cachedBonePillAnchor: PillAnchor | null = null;
  let cachedMagicPillAnchor: PillAnchor | null = null;
  let cachedBonePillAt = 0;
  let cachedMagicPillAt = 0;
  const PILL_ANCHOR_CACHE_MS = 400;

  function invalidateCurrencyPillAnchors(): void {
    cachedBonePillAnchor = null;
    cachedMagicPillAnchor = null;
    cachedBonePillAt = 0;
    cachedMagicPillAt = 0;
  }

  function getCurrencyPillAnchor(isMagic: boolean): PillAnchor {
    const now = performance.now();
    if (isMagic) {
      if (cachedMagicPillAnchor && now - cachedMagicPillAt < PILL_ANCHOR_CACHE_MS) {
        return cachedMagicPillAnchor;
      }
    } else if (cachedBonePillAnchor && now - cachedBonePillAt < PILL_ANCHOR_CACHE_MS) {
      return cachedBonePillAnchor;
    }

    const pillEl = document.getElementById(isMagic ? 'magicCurrencyPill' : 'boneCurrencyPill');
    let anchor: PillAnchor;
    if (pillEl) {
      const pillRect = pillEl.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      if (pillRect.width > 0 && pillRect.height > 0) {
        const centerY = pillRect.top - canvasRect.top + pillRect.height * 0.5;
        anchor = {
          flyX: pillRect.left - canvasRect.left + Math.min(24, pillRect.width * 0.3),
          flyY: centerY,
          textX: Math.min(viewportW - 56, pillRect.right - canvasRect.left + 10),
          textY: centerY + 4
        };
      } else {
        anchor = {
          flyX: 38,
          flyY: isMagic ? 74 : 32,
          textX: isMagic ? 116 : 196,
          textY: isMagic ? 78 : 36
        };
      }
    } else {
      anchor = {
        flyX: 38,
        flyY: isMagic ? 74 : 32,
        textX: isMagic ? 116 : 196,
        textY: isMagic ? 78 : 36
      };
    }

    if (isMagic) {
      cachedMagicPillAnchor = anchor;
      cachedMagicPillAt = now;
    } else {
      cachedBonePillAnchor = anchor;
      cachedBonePillAt = now;
    }
    return anchor;
  }

  function showBoneCapCongratsModal(): void {
    const modal = document.getElementById('boneCapModal');
    const text = document.getElementById('boneCapModalText');
    const boneCap = getCurrentBoneCap();
    if (text) {
      text.textContent = `Congratulations! You reached the maximum cap of ${boneCap.toLocaleString()} Bones. Spend some bones on dogs, toys, or treats to collect more bones!`;
    }
    if (modal) {
      modal.style.display = 'flex';
    }
  }

  const boneCapModalEl = document.getElementById('boneCapModal');
  document.getElementById('btnCloseBoneCap')?.addEventListener('click', () => {
    initAudio();
    if (boneCapModalEl) boneCapModalEl.style.display = 'none';
  });
  boneCapModalEl?.addEventListener('click', (e) => {
    if (e.target === boneCapModalEl) boneCapModalEl.style.display = 'none';
  });

  function triggerBoneCapMessageOnce(): void {
    if (!state.boneCapEverShown) {
      state.boneCapEverShown = true;
      state.boneCapReachedNotified = true;
      showBoneCapCongratsModal();
    }
  }

  function awardRetirementBones(amount: number): number {
    const safeRefund = Math.max(0, Math.floor(Number(amount) || 0));
    if (safeRefund <= 0) return 0;

    if (typeof state.lifetimeBones !== 'number' || Number.isNaN(state.lifetimeBones)) {
      state.lifetimeBones = 0;
    }

    const boneCap = getCurrentBoneCap();
    const currentBones = Math.max(0, Math.min(boneCap, Number(state.bones) || 0));
    const spaceLeft = Math.max(0, boneCap - currentBones);
    const actualAdded = Math.min(safeRefund, spaceLeft);
    state.bones = currentBones + actualAdded;
    state.lifetimeBones += actualAdded;
    state.runBonesEarned = Math.max(0, Number(state.runBonesEarned) || 0) + actualAdded;
    if (state.bones >= boneCap) {
      state.bones = boneCap;
      state.runBoneCapReached = true;
      triggerBoneCapMessageOnce();
    }
    return actualAdded;
  }

  function getEffectiveTodayDateKey(nowMs: number = Date.now()): string {
    const resolved = resolveMonotonicDateKey(getLocalDateKey(nowMs), state.highestSeenDateKey);
    state.highestSeenDateKey = resolved.highestSeenDateKey;
    return resolved.effectiveDateKey;
  }

  function ensureCurrentDailyGoals(nowMs: number = Date.now()): DailyGoalsState {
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
    const ws = ensureCurrentWeeklyParkScore(nowMs);
    const beauty = getParkBeautySnapshot();
    ws.lastBeautySnapshot = beauty;
    const currentMood = typeof state.packHappiness === 'number' && Number.isFinite(state.packHappiness)
      ? state.packHappiness
      : HAPPINESS_BASE_FLOOR;
    return computeWeeklyParkScore(ws, beauty, currentMood, nowMs);
  }

  function recordOwnedBreed(rawBreed: string): void {
    const key = normalizeBreedKey(rawBreed);
    if (!Array.isArray(state.uniqueBreedsOwned)) {
      state.uniqueBreedsOwned = [];
    }
    if (!state.uniqueBreedsOwned.includes(key)) {
      state.uniqueBreedsOwned.push(key);
    }
  }

  function addRegularBones(rawAmount: number, countForDaily = true): number {
    const amount = Math.max(0, Number(rawAmount) || 0);
    if (amount <= 0) return 0;

    if (typeof state.lifetimeBones !== 'number' || Number.isNaN(state.lifetimeBones)) {
      state.lifetimeBones = 0;
    }

    const boneCap = getCurrentBoneCap();
    const currentBones = Math.max(0, Number(state.bones) || 0);
    if (currentBones >= boneCap) {
      state.runBoneCapReached = true;
      triggerBoneCapMessageOnce();
      return 0;
    }

    const spaceLeft = boneCap - currentBones;
    const added = Math.min(amount, spaceLeft);
    state.bones = currentBones + added;
    state.lifetimeBones += added;
    state.runBonesEarned = Math.max(0, Number(state.runBonesEarned) || 0) + added;
    if (countForDaily && added > 0) {
      recordDailyProgress('bonesEarned', added);
    }

    if (state.bones >= boneCap) {
      state.bones = boneCap;
      state.runBoneCapReached = true;
      triggerBoneCapMessageOnce();
    }

    return added;
  }

  function addMagicBones(rawAmount: number, fromDigOrTap = false): number {
    const amount = Math.max(0, Number(rawAmount) || 0);
    if (amount <= 0) return 0;
    if (typeof state.lifetimeBones !== 'number' || Number.isNaN(state.lifetimeBones)) {
      state.lifetimeBones = 0;
    }
    if (typeof state.lifetimeMagicBones !== 'number' || Number.isNaN(state.lifetimeMagicBones)) {
      state.lifetimeMagicBones = 0;
    }
    state.magicBones = (Number(state.magicBones) || 0) + amount;
    state.lifetimeBones += amount;
    state.lifetimeMagicBones += amount;
    if (fromDigOrTap) {
      recordDailyProgress('magicDigs', amount);
    }
    return amount;
  }

  function spendRegularBones(cost: number): void {
    const amt = Math.max(0, Number(cost) || 0);
    state.bones = Math.max(0, (Number(state.bones) || 0) - amt);
    if (state.bones < getCurrentBoneCap()) {
      state.boneCapReachedNotified = false;
    }
  }

  function syncBreedCountsFromRoster(): void {
    Object.keys(state.dogs).forEach(b => {
      state.dogs[b] = 0;
    });
    state.shinyDogs = [];

    state.roster.forEach(entry => {
      if (entry.isShiny) {
        state.shinyDogs.push({ breed: entry.breed, color: entry.shinyColor });
      } else if (state.dogs[entry.breed] !== undefined) {
        state.dogs[entry.breed]++;
      }
    });
  }

  function getTotalDogs(): number {
    return state.roster.length;
  }

  let cachedPerkBonusesKey = '';
  let cachedPerkBonusesVal: TreasureBonuses | null = null;

  function getPerkMultipliers(): TreasureBonuses {
    const perks = Array.isArray(state.perks) ? state.perks : [];
    let key = String(perks.length);
    for (let i = 0; i < perks.length; i++) {
      const p = perks[i];
      key += '|' + (p ? (p.id || p.name || '') : '');
    }
    if (cachedPerkBonusesVal && key === cachedPerkBonusesKey) {
      return cachedPerkBonusesVal;
    }
    const next = computeTreasureBonuses(perks);
    cachedPerkBonusesKey = key;
    cachedPerkBonusesVal = next;
    return next;
  }

  function getDogDugScaling(entry: RosterEntry): number {
    const rawDug = entry && entry.bonesEarned ? entry.bonesEarned : 0;
    if (rawDug <= 0) return 0;
    const dug = Math.min(PACK_GROWTH_DUG_CAP, rawDug);
    const stats = getEffectiveBreedStats(entry);
    return Math.sqrt(dug) * DIG_MULT_SQRT_SCALE * stats.packGrowth;
  }

  function getPackGrowthBonus(): number {
    let dugSum = 0;
    state.roster.forEach(r => {
      dugSum += getDogDugScaling(r);
    });
    const packTraits = getPackTraitBonuses();
    return dugSum * (1 + packTraits.packGrowthAura);
  }

  function getDigMultiplier(overrides?: {
    cupActive?: boolean;
    feastActive?: boolean;
    baconActive?: boolean;
    kongActive?: boolean;
    xpTreatActive?: boolean;
    freeSnapsActive?: boolean;
    anyTreatActive?: boolean;
    speedMultOverride?: number;
    weatherOverride?: WeatherConfig;
    fullMoonOverride?: boolean;
    moodOverride?: number;
    cozyFloorOverride?: number;
  }): number {
    const dugSum = getPackGrowthBonus();
    const { boneMult, workBonus } = getPerkMultipliers();
    const treatDigMult = getActiveFeastAndBaconMult(overrides?.feastActive, overrides?.baconActive);
    const freeSnapsMult = getActiveFreeSnapsMult(overrides?.freeSnapsActive);
    const decorMult = getDecorBonuses().payoutMult;
    const moodInfo = getPackHappinessInfo(overrides?.moodOverride, overrides?.cozyFloorOverride);
    const moodBoneMult = moodInfo.boneMult;
    const weather = overrides?.weatherOverride || getCurrentWeather();
    const fullMoonActive = typeof overrides?.fullMoonOverride === 'boolean' ? overrides.fullMoonOverride : isFullMoonDay();
    const fullMoonBoneMult = fullMoonActive ? FULL_MOON_BONE_MULT : 1;
    const anyTreatActive =
      typeof overrides?.anyTreatActive === 'boolean'
        ? overrides.anyTreatActive
        : (typeof overrides?.cupActive === 'boolean' ? overrides.cupActive : state.pupCupTimer > 0) ||
          (typeof overrides?.feastActive === 'boolean' ? overrides.feastActive : state.feastTimer > 0) ||
          (typeof overrides?.baconActive === 'boolean' ? overrides.baconActive : state.baconTimer > 0) ||
          (typeof overrides?.kongActive === 'boolean' ? overrides.kongActive : state.kongTimer > 0) ||
          (typeof overrides?.xpTreatActive === 'boolean' ? overrides.xpTreatActive : state.xpTreatTimer > 0) ||
          (typeof overrides?.freeSnapsActive === 'boolean' ? overrides.freeSnapsActive : getFreeTreatCooldownMs() > 0);
    const packTraits = getPackTraitBonuses({
      weatherId: weather.id,
      anyTreatActive,
      moodTier: moodInfo.tier,
      isMaxHappiness: getPackHappinessCap() >= 100 && moodInfo.roundedPct >= 100
    });
    const weatherBoneMult = weather.boneMult;
    const effectiveSpeed = typeof overrides?.speedMultOverride === 'number'
      ? overrides.speedMultOverride
      : getEffectiveSpeedMultiplier();
    const prestigeBoneMult = getPrestigeBoneMult(getCurrentPrestigeBonus());
    return (DIG_MULT_BASE + dugSum) * effectiveSpeed * treatDigMult * freeSnapsMult * workBonus * boneMult * decorMult * moodBoneMult * weatherBoneMult * fullMoonBoneMult * (1 + packTraits.packBoneAura) * prestigeBoneMult;
  }

  function getAverageBonesPerDig(overrides?: { digPowerOverride?: number; speedMultOverride?: number }): number {
    const effectiveDigPower = typeof overrides?.digPowerOverride === 'number'
      ? overrides.digPowerOverride
      : getEffectiveDigPower();
    if (!state.roster || state.roster.length === 0) return effectiveDigPower;
    return getEstimatedPackRates({
      digPowerOverride: effectiveDigPower,
      speedMultOverride: overrides?.speedMultOverride
    }).avgBonesPerDig;
  }

  function getEstimatedPackRates(overrides?: {
    cupActive?: boolean;
    feastActive?: boolean;
    baconActive?: boolean;
    kongActive?: boolean;
    xpTreatActive?: boolean;
    freeSnapsActive?: boolean;
    digPowerOverride?: number;
    speedMultOverride?: number;
    weatherOverride?: WeatherConfig;
    fullMoonOverride?: boolean;
    moodOverride?: number;
    cozyFloorOverride?: number;
  }): {
    avgBonesPerDig: number;
    bonesPerMin: number;
    magicPerHour: number;
    digsPerMin: number;
    perDogRates: Array<{
      id: string;
      digsPerMin: number;
      bonesPerMin: number;
      xpPerMin: number;
      treasureChance: number;
    }>;
  } {
    if (!state.roster || state.roster.length === 0) {
      return { avgBonesPerDig: 0, bonesPerMin: 0, magicPerHour: 0, digsPerMin: 0, perDogRates: [] };
    }
    const weather = overrides?.weatherOverride || getCurrentWeather();
    const fullMoonActive = typeof overrides?.fullMoonOverride === 'boolean' ? overrides.fullMoonOverride : isFullMoonDay();
    const fullMoonMagicAdd = fullMoonActive ? FULL_MOON_MAGIC_ADD : 0;
    const cupMult = getActiveCupMult(overrides?.cupActive);
    const kongActive = typeof overrides?.kongActive === 'boolean' ? overrides.kongActive : state.kongTimer > 0;
    const xpTreatActive = typeof overrides?.xpTreatActive === 'boolean' ? overrides.xpTreatActive : state.xpTreatTimer > 0;
    const anyTreatActive =
      (typeof overrides?.cupActive === 'boolean' ? overrides.cupActive : state.pupCupTimer > 0) ||
      (typeof overrides?.feastActive === 'boolean' ? overrides.feastActive : state.feastTimer > 0) ||
      (typeof overrides?.baconActive === 'boolean' ? overrides.baconActive : state.baconTimer > 0) ||
      kongActive ||
      xpTreatActive ||
      (typeof overrides?.freeSnapsActive === 'boolean' ? overrides.freeSnapsActive : getFreeTreatCooldownMs() > 0);
    const packDigMult = getDigMultiplier({
      cupActive: overrides?.cupActive,
      feastActive: overrides?.feastActive,
      baconActive: overrides?.baconActive,
      kongActive,
      xpTreatActive,
      freeSnapsActive: overrides?.freeSnapsActive,
      anyTreatActive,
      speedMultOverride: overrides?.speedMultOverride,
      weatherOverride: weather,
      fullMoonOverride: fullMoonActive,
      moodOverride: overrides?.moodOverride,
      cozyFloorOverride: overrides?.cozyFloorOverride
    });
    const effectiveDigPower = typeof overrides?.digPowerOverride === 'number'
      ? overrides.digPowerOverride
      : getEffectiveDigPower();
    const baconPaceMult = getActiveBaconPaceMult(overrides?.baconActive);
    const { workBonus, magicBonus, paceMult: treasurePaceMult, xpMult: treasureXpMult, treasureOddsMult } = getPerkMultipliers();
    const decorBonuses = getDecorBonuses();
    const decorMagic = decorBonuses.magicAdd;
    const moodInfo = getPackHappinessInfo(overrides?.moodOverride, overrides?.cozyFloorOverride);
    const isHighMood = moodInfo.tier === 'joyful' || moodInfo.tier === 'ecstatic';
    const isMaxHappiness = getPackHappinessCap() >= 100 && moodInfo.roundedPct >= 100;
    const packTraits = getPackTraitBonuses({
      weatherId: weather.id,
      anyTreatActive,
      moodTier: moodInfo.tier,
      isMaxHappiness
    });
    const xpTreatMult = (xpTreatActive ? 1 + (TREAT_CONFIG.treatXp.xpBonus || 1.0) : 1) *
      decorBonuses.xpMult *
      weather.xpMult *
      moodInfo.xpMult *
      treasureXpMult *
      getPrestigeXpMult(getCurrentPrestigeBonus()) *
      (1 + packTraits.packXpAura) *
      (1 + packTraits.packRottweilerXpAura);
    const expandedWalkMult = state.parkExpanded ? 1 + PARK_EXPANSION_WALK_BONUS : 1;

    const baseVisualPace =
      Math.min(1.6, 1 + Math.log1p(Math.max(0, workBonus - 1)) * 0.25) *
      weather.digSpeedMult *
      moodInfo.paceMult *
      baconPaceMult *
      decorBonuses.paceMult *
      treasurePaceMult *
      (1 + packTraits.packPaceAura);

    const digChance = anyTreatActive ? 0.62 : 0.42;
    const strollsPerDig = (1 - digChance) / digChance;
    const avgWalkDist = 0.54 * (getGridSize() - 1.24);
    const packCount = state.roster.length;
    const hasSlide = (state.placedDecorations || []).some(d => d.type === 'slide');
    const slideAvail = 1 / Math.max(1, 1 + (packCount - 1) * 0.12);
    const waterSources = 1 + (state.placedDecorations || []).filter(d => d.type === 'fountain').length;
    const drinkAvail = Math.min(1, waterSources / Math.max(1, packCount * 0.22));
    const pDrink = 0.10 * drinkAvail;
    // Both liquid ponds (Swim) and frozen ponds (Ice Skate) share the same trigger chance, cooldown, duration, XP, and +35% Bone Yield boost
    const openWaterCount = getOpenWaterTiles().length;
    const hasWaterTiles = openWaterCount > 0;
    const swimAvail = hasWaterTiles ? Math.min(1, openWaterCount / Math.max(1, packCount * 0.18)) : 0;
    const pSwim = SWIM_TRIGGER_CHANCE * swimAvail;
    const avgSwimDurationSec = (SWIM_DURATION_MIN_SEC + SWIM_DURATION_MAX_SEC) * 0.5;
    const avgSwimCooldownSec = (SWIM_COOLDOWN_MIN_SEC + SWIM_COOLDOWN_MAX_SEC) * 0.5;
    const avgNapCooldownSec = (DAY_SLEEP_COOLDOWN_MIN_SEC + DAY_SLEEP_COOLDOWN_MAX_SEC) * 0.5;

    let bonesPerMin = 0;
    let magicPerHour = 0;
    let totalDigsPerMin = 0;
    let totalRegularDigsPerMin = 0;
    const perDogRates: Array<{
      id: string;
      digsPerMin: number;
      bonesPerMin: number;
      xpPerMin: number;
      treasureChance: number;
    }> = [];

    state.roster.forEach(entry => {
      const cfg = BREED_CONFIG[entry.breed] || BREED_CONFIG.aussie;
      const stats = getEffectiveBreedStats(entry);
      const levelMult = getDogLevelBonusMult(entry);
      const trait = getBreedTrait(entry.breed);
      const weatherMatch = getMatchingWeatherAffinity(trait, weather.id);

      const walkMult = Math.max(0.5, stats.walkMult || 1.1) * expandedWalkMult * weather.walkSpeedMult;
      const digRateMult =
        1 +
        (trait.digSpeedBonus || 0) +
        (anyTreatActive ? (trait.treatDigSpeedBonus || 0) : 0) +
        packTraits.packDigSpeedAura;
      const baseDogVisualPace = baseVisualPace * (1 + (weatherMatch?.paceBonus || 0));
      const rawNapChance = 0.14 * (trait.napChanceMult ?? 1);
      const napChance = rawNapChance <= 0 ? 0 : Math.max(0.02, Math.min(0.32, rawNapChance));
      const avgNapSec = ((DAY_SLEEP_MIN_SEC + DAY_SLEEP_MAX_SEC) * 0.5 * (trait.napDurationMult ?? 1)) / baconPaceMult;
      const drinkBoostSec = 18 * (trait.drinkBoostDurationMult ?? 1);

      const calcCore = (vPace: number, effNapPerRoll: number) => {
        const pExit = Math.max(0.25, 0.64 - effNapPerRoll);
        const preWalkRestSec =
          (0.20 / pExit) * (4.85 + 1.45 / vPace) +
          (0.16 / pExit) * (5.90 + 1.60 / vPace);
        const postStrollSec =
          0.35 * (4.85 + 1.45 / vPace) +
          0.20 * (5.90 + 1.60 / vPace) +
          0.45 * (2.30 / vPace);
        const avgWalkSec = avgWalkDist / (walkMult * vPace);
        const baseDigSec = (stats.digSec || 1.5) / (vPace * digRateMult);
        const avgDigSec = trait.quickBurrowEvery && trait.quickBurrowEvery > 1
          ? (baseDigSec * (trait.quickBurrowEvery - 1) + 0.25) / trait.quickBurrowEvery
          : baseDigSec;
        const digBranchSec = avgWalkSec + avgDigSec + 2.0 / vPace + preWalkRestSec;
        const strollBranchSec = avgWalkSec + postStrollSec + preWalkRestSec;
        const activeDigCycleSec = digBranchSec + strollsPerDig * strollBranchSec;
        const avgDecisionGapSec = activeDigCycleSec / (1 + strollsPerDig);
        const avgIdleRollGapSec = avgDecisionGapSec * pExit;
        return { preWalkRestSec, avgWalkSec, activeDigCycleSec, avgDecisionGapSec, avgIdleRollGapSec };
      };

      // Pass 1: estimate hydration, Slide Rush uptime & effective daytime nap probability per idle roll
      const p1 = calcCore(baseDogVisualPace, napChance > 0 ? 0.05 : 0);
      const drinkAction1 = p1.avgWalkSec + 2.55 + 0.65 / baseDogVisualPace + p1.preWalkRestSec;
      const drinkWaitDecisions = 1 / Math.max(0.01, pDrink) - 0.5;
      const drinkCycle1 = 70 + drinkWaitDecisions * p1.avgDecisionGapSec + drinkAction1;
      const hydratedShare = Math.min(0.45, drinkBoostSec / Math.max(1, drinkCycle1));

      const slideAction1 = p1.avgWalkSec + 1.40 + 1.15 / baseDogVisualPace + p1.preWalkRestSec;
      const slideWaitDecisions = 1 / Math.max(0.01, 0.32 * slideAvail) - 0.5;
      const slideCycle1 = 20 + slideWaitDecisions * p1.avgDecisionGapSec + slideAction1;
      const slideRushShare1 = hasSlide ? Math.min(0.65, SLIDE_RUSH_DURATION_SEC / Math.max(1, slideCycle1)) : 0;

      const dogVisualPace = baseDogVisualPace * (1 + 0.18 * hydratedShare) * (1 + SLIDE_RUSH_PACE_BONUS * slideRushShare1);

      let effNapPerRoll = 0;
      let napWaitRolls = Infinity;
      if (napChance > 0) {
        const napAction1 = avgNapSec + 1.70 / dogVisualPace;
        napWaitRolls = 1 / Math.max(0.01, napChance * (1 - hydratedShare)) - 0.5;
        const napCycle1 = avgNapCooldownSec + napWaitRolls * p1.avgIdleRollGapSec + napAction1;
        const rollsPerNapCycle = Math.max(1, (napCycle1 - napAction1) / Math.max(0.5, p1.avgIdleRollGapSec));
        effNapPerRoll = Math.min(0.22, 1 / rollsPerNapCycle);
      }

      // Pass 2: compute exact steady-state cycle including strolls, sit/lay, naps, drinks & slide
      const p2 = calcCore(dogVisualPace, effNapPerRoll);
      const drinkActionSec = p2.avgWalkSec + 2.55 + 0.65 / dogVisualPace + p2.preWalkRestSec;
      const avgDrinkCycleSec = 70 + drinkWaitDecisions * p2.avgDecisionGapSec + drinkActionSec;
      const drinkTimeShare = Math.min(0.18, drinkActionSec / Math.max(1, avgDrinkCycleSec));

      const slideActionSec = p2.avgWalkSec + 1.40 + 1.15 / dogVisualPace + p2.preWalkRestSec;
      const avgSlideCycleSec = 20 + slideWaitDecisions * p2.avgDecisionGapSec + slideActionSec;
      const slideTimeShare = hasSlide ? Math.min(0.26, slideActionSec / Math.max(1, avgSlideCycleSec)) : 0;
      const slideRushShare = hasSlide ? Math.min(0.65, SLIDE_RUSH_DURATION_SEC / Math.max(1, avgSlideCycleSec)) : 0;

      let swimTimeShare = 0;
      let swimBoostShare = 0;
      let avgSwimCycleSec = Infinity;
      if (hasWaterTiles && pSwim > 0) {
        const swimActionSec = p2.avgWalkSec + avgSwimDurationSec;
        const swimWaitDecisions = 1 / Math.max(0.01, pSwim) - 0.5;
        avgSwimCycleSec = avgSwimCooldownSec + swimWaitDecisions * p2.avgDecisionGapSec + swimActionSec;
        swimTimeShare = Math.min(0.14, swimActionSec / Math.max(1, avgSwimCycleSec));
        swimBoostShare = Math.min(0.50, SWIM_BOOST_DURATION_SEC / Math.max(1, avgSwimCycleSec));
      }

      let avgNapCycleSec = Infinity;
      let napTimeShare = 0;
      if (napChance > 0) {
        const napActionSec = avgNapSec + 1.70 / dogVisualPace;
        avgNapCycleSec = avgNapCooldownSec + napWaitRolls * p2.avgIdleRollGapSec + napActionSec;
        napTimeShare = Math.min(0.32, napActionSec / Math.max(1, avgNapCycleSec));
      }

      const nonDigTimeShare = Math.min(0.70, drinkTimeShare + slideTimeShare + swimTimeShare + napTimeShare);
      const cycleSec = p2.activeDigCycleSec / Math.max(0.25, 1 - nonDigTimeShare);
      const digsPerMin = 60 / Math.max(0.5, cycleSec);
      totalDigsPerMin += digsPerMin;

      const magicChanceTotal = Math.min(
        MAX_MAGIC_CHANCE,
        state.magicChance +
          magicBonus +
          decorMagic +
          weather.magicAdd +
          fullMoonMagicAdd +
          moodInfo.magicAdd +
          packTraits.packMagicAura +
          (weatherMatch?.magicAdd || 0) +
          (stats.magicBonus || 0)
      );
      const regularShare = kongActive ? 1 : Math.max(0, 1 - magicChanceTotal);

      let personalBoneMult = 1;
      if (slideRushShare > 0) {
        personalBoneMult *= 1 + SLIDE_RUSH_BONE_BONUS * slideRushShare;
      }
      if (swimBoostShare > 0) {
        personalBoneMult *= 1 + SWIM_BOOST_BONE_BONUS * swimBoostShare;
      }
      if (anyTreatActive && trait.treatBoneBonus) {
        personalBoneMult *= 1 + trait.treatBoneBonus;
      }
      if (isHighMood && trait.happyMoodBoneBonus) {
        personalBoneMult *= 1 + trait.happyMoodBoneBonus;
      }
      if (weatherMatch?.boneBonus) {
        personalBoneMult *= 1 + weatherMatch.boneBonus;
      }
      if (trait.digStreakStep && trait.digStreakMax) {
        const maxStacks = Math.max(1, Math.round(trait.digStreakMax / trait.digStreakStep));
        const avgStacks = !Number.isFinite(avgNapCycleSec)
          ? maxStacks
          : (() => {
              const awakeNapSec = Math.max(cycleSec, avgNapCycleSec - avgNapSec);
              const expectedRegDigsPerNap = Math.max(1, (awakeNapSec / Math.max(0.5, cycleSec)) * regularShare);
              return expectedRegDigsPerNap <= maxStacks + 1
                ? (expectedRegDigsPerNap - 1) * 0.5
                : (maxStacks * (maxStacks + 1) * 0.5 + (expectedRegDigsPerNap - maxStacks - 1) * maxStacks) / expectedRegDigsPerNap;
            })();
        personalBoneMult *= 1 + Math.max(0, avgStacks) * trait.digStreakStep;
      }
      const baseRawBones = effectiveDigPower * stats.boneYield * levelMult * cupMult * packDigMult * personalBoneMult;
      const normalDigBones = Math.max(1, Math.round(baseRawBones * 10) / 10);
      const personalLuckyChance =
        trait.luckyDigChance && trait.luckyDigMult && trait.luckyDigMult > 1 ? trait.luckyDigChance : 0;
      const personalLuckyBones = personalLuckyChance > 0
        ? Math.max(1, Math.round(baseRawBones * (trait.luckyDigMult || 1) * 10) / 10)
        : normalDigBones;
      const packLuckyTriggeredChance =
        packTraits.packLuckyDigChance > 0 && packTraits.packLuckyDigMult > 1
          ? (1 - personalLuckyChance) * packTraits.packLuckyDigChance
          : 0;
      const packLuckyBones = packLuckyTriggeredChance > 0
        ? Math.max(1, Math.round(baseRawBones * packTraits.packLuckyDigMult * 10) / 10)
        : normalDigBones;
      const normalDigShare = Math.max(0, 1 - personalLuckyChance - packLuckyTriggeredChance);
      const bonesPerRegularDig =
        normalDigShare * normalDigBones +
        personalLuckyChance * personalLuckyBones +
        packLuckyTriggeredChance * packLuckyBones;

      const prestigeMagicMult = getPrestigeMagicMult(getCurrentPrestigeBonus());
      const magicPerDrop = (1 + (entry.isShiny ? SHINY_MAGIC_BONE_BONUS : 0)) * prestigeMagicMult;
      const totalExtraMagicChance = Math.min(1, trait.extraMagicChance || 0);
      const extraMagicRate = totalExtraMagicChance * prestigeMagicMult;
      totalRegularDigsPerMin += digsPerMin * regularShare;
      let dogBonesPerMin = 0;
      if (kongActive) {
        dogBonesPerMin = digsPerMin * bonesPerRegularDig;
        bonesPerMin += dogBonesPerMin;
        magicPerHour += digsPerMin * 60 * (magicPerDrop + extraMagicRate);
      } else {
        dogBonesPerMin = digsPerMin * regularShare * bonesPerRegularDig;
        bonesPerMin += dogBonesPerMin;
        magicPerHour += digsPerMin * 60 * (magicChanceTotal * magicPerDrop + regularShare * extraMagicRate);
      }

      const avgBaseDigXp = kongActive
        ? BASE_DIG_XP
        : regularShare * BASE_DIG_XP + (1 - regularShare) * BASE_MAGIC_DIG_XP;
      const weatherXpMult = weatherMatch?.xpBonus ? 1 + weatherMatch.xpBonus : 1;
      const digXpPerMin = digsPerMin * avgBaseDigXp * stats.quickLearner * xpTreatMult * weatherXpMult;
      const slideRidesPerMin = hasSlide ? 60 / Math.max(1, avgSlideCycleSec) : 0;
      const slideXpPerMin = slideRidesPerMin * Math.max(4, BASE_SLIDE_XP * (trait.playXpMult ?? 1) * stats.quickLearner * xpTreatMult);
      const swimLapsPerMin = hasWaterTiles && pSwim > 0 && Number.isFinite(avgSwimCycleSec)
        ? 60 / Math.max(1, avgSwimCycleSec)
        : 0;
      const swimXpPerMin = swimLapsPerMin * Math.max(4, BASE_SWIM_XP * (trait.playXpMult ?? 1) * stats.quickLearner * xpTreatMult);
      const toyEventsPerMin =
        (state.hasTennisBall ? 60 / 11 : 0) +
        (state.hasDuck ? 60 / 12 : 0) +
        (state.hasFrisbee ? 60 / 14 : 0);
      const toyPlayXpPerMin = trait.playXpMult && trait.playXpMult > 1 && toyEventsPerMin > 0
        ? (toyEventsPerMin / Math.max(1, packCount)) *
          Math.max(0.25, 1 - nonDigTimeShare) *
          Math.max(4, BASE_TOY_PLAY_XP * trait.playXpMult * stats.quickLearner * xpTreatMult)
        : 0;
      const dogXpPerMin = digXpPerMin + slideXpPerMin + swimXpPerMin + toyPlayXpPerMin;

      const dogTreasureChance =
        (cfg.treasureChance || BASE_TREASURE_CHANCE) *
        weather.treasureMult *
        treasureOddsMult *
        (trait.personalTreasureMult ?? 1) *
        (1 + packTraits.packTreasureAura);

      perDogRates.push({
        id: entry.id,
        digsPerMin,
        bonesPerMin: dogBonesPerMin,
        xpPerMin: dogXpPerMin,
        treasureChance: dogTreasureChance
      });
    });

    const avgBonesPerDig = totalRegularDigsPerMin > 0 ? bonesPerMin / totalRegularDigsPerMin : 0;
    return { avgBonesPerDig, bonesPerMin, magicPerHour, digsPerMin: totalDigsPerMin, perDogRates };
  }

  let viewportW = 360;
  let viewportH = 640;
  let originX = 0;
  let originY = 0;
  let baseOriginY = 0;
  let editModeOriginOffsetY = 0;
  let cameraAngle = 0;
  let cameraVelocity = 0;
  let userZoom = 1;
  let autoFitScale = 1;
  const expansionCutscene = new ParkExpansionCutscene();
  const prestigeCutscene = new ParkPrestigeCutscene();
  let pendingPrestigeCommit: (() => void) | null = null;
  let cutsceneShakeX = 0;
  let cutsceneShakeY = 0;

  function isAnyCutsceneActive(): boolean {
    return expansionCutscene.isActive() || prestigeCutscene.isActive();
  }

  function getScale(): number {
    return autoFitScale * userZoom;
  }

  function getTileW(): number {
    return BASE_TILE_W * getScale();
  }

  function getTileH(): number {
    return BASE_TILE_H * getScale();
  }

  const MUSHROOM_COLOR_PALETTES: Record<
    MushroomColorId,
    { label: string; color: string; capDark: string; glow: string }
  > = {
    lavender: { label: 'Lavender', color: '#a29bfe', capDark: '#6c5ce7', glow: 'rgba(162, 155, 254, 0.42)' },
    rose: { label: 'Rose', color: '#fd79a8', capDark: '#d6306e', glow: 'rgba(253, 121, 168, 0.42)' },
    mint: { label: 'Mint', color: '#55efc4', capDark: '#00a383', glow: 'rgba(85, 239, 196, 0.42)' },
    gold: { label: 'Gold', color: '#ffeaa7', capDark: '#e1a12b', glow: 'rgba(255, 234, 167, 0.44)' },
    crimson: { label: 'Crimson', color: '#ff6b6b', capDark: '#c0392b', glow: 'rgba(255, 107, 107, 0.40)' }
  };

  function getStarterDoghouseTile(): { gx: number; gy: number } {
    const gridSize = getGridSize();
    const rawGx = state.doghousePos?.gx;
    const rawGy = state.doghousePos?.gy;
    const gx = typeof rawGx === 'number' && Number.isFinite(rawGx)
      ? Math.max(0, Math.min(gridSize - 1, Math.floor(rawGx)))
      : DOGHOUSE_TILE.gx;
    const gy = typeof rawGy === 'number' && Number.isFinite(rawGy)
      ? Math.max(0, Math.min(gridSize - 1, Math.floor(rawGy)))
      : DOGHOUSE_TILE.gy;
    return { gx, gy };
  }

  function getPlacedManor(): PlacedDecor | undefined {
    return Array.isArray(state.placedDecorations)
      ? state.placedDecorations.find(d => d.type === 'doghouseManor')
      : undefined;
  }

  function isGrandDoghouseTile(
    gx: number,
    gy: number,
    anchor?: { gx: number; gy: number }
  ): boolean {
    const base = anchor || getPlacedManor() || GRAND_DOGHOUSE_ANCHOR;
    return gx >= base.gx && gx <= base.gx + 1 && gy >= base.gy && gy <= base.gy + 1;
  }

  function hasGrandDoghousePlaced(): boolean {
    return Boolean(getPlacedManor());
  }

  function getEffectiveRerollShinyOdds(): number {
    const fullMoonMult = isFullMoonDay() ? FULL_MOON_SHINY_MULT : 1;
    return computeEffectiveRerollShinyOdds(hasGrandDoghousePlaced(), getCurrentPrestigeBonus(), getCurrentWeather().shinyMult, fullMoonMult);
  }

  function formatRerollShinyOddsLabel(odds = getEffectiveRerollShinyOdds()): string {
    const denom = Math.max(1, Math.round(1 / odds));
    return `1-in-${denom.toLocaleString()}`;
  }

  function getEffectiveSpawnShinyOdds(): number {
    const fullMoonMult = isFullMoonDay() ? FULL_MOON_SHINY_MULT : 1;
    return computeEffectiveSpawnShinyOdds(hasGrandDoghousePlaced(), getCurrentPrestigeBonus(), getCurrentWeather().shinyMult, fullMoonMult);
  }

  function rotateGridOffset(
    dx: number,
    dy: number,
    rotation?: DecorRotation
  ): { dx: number; dy: number } {
    const rot = normalizeDecorRotation(rotation);
    if (rot === 0) return { dx, dy };
    if (rot === 2) return { dx: -dy, dy: dx };
    if (rot === 4) return { dx: -dx, dy: -dy };
    if (rot === 6) return { dx: dy, dy: -dx };
    const theta = rot * (Math.PI / 4);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    return {
      dx: dx * cosT - dy * sinT,
      dy: dx * sinT + dy * cosT
    };
  }

  function getWaterBowlPos(): { gx: number; gy: number } {
    const gridSize = getGridSize();
    const minCoord = 0.25;
    const maxCoord = gridSize - 0.25;
    const manor = getPlacedManor();
    const isManor = Boolean(manor);
    const cx = manor ? manor.gx + 1.0 : getStarterDoghouseTile().gx + 0.5;
    const cy = manor ? manor.gy + 1.0 : getStarterDoghouseTile().gy + 0.5;
    const rot = normalizeDecorRotation(manor ? manor.rotation : state.doghouseRotation);

    // Base offsets at rot = 0 (front faces down in default diamond view):
    // primary sits on the front-right side; secondary sits on the front-left side of the same front face.
    const frontRight = isManor ? { dx: 1.1, dy: 0.44 } : { dx: 0.6, dy: -0.04 };
    const frontLeft = isManor ? { dx: 0.44, dy: 1.1 } : { dx: -0.04, dy: 0.6 };
    const minClear = isManor ? 1.12 : 0.62;

    const projectOutsideBox = (raw: { dx: number; dy: number }): { dx: number; dy: number } => {
      const chebyshev = Math.max(Math.abs(raw.dx), Math.abs(raw.dy));
      if (chebyshev >= minClear || chebyshev < 1e-4) return raw;
      const scale = minClear / chebyshev;
      return { dx: raw.dx * scale, dy: raw.dy * scale };
    };

    const offsets = [
      projectOutsideBox(rotateGridOffset(frontRight.dx, frontRight.dy, rot)),
      projectOutsideBox(rotateGridOffset(frontLeft.dx, frontLeft.dy, rot)),
      projectOutsideBox(rotateGridOffset(frontRight.dx, frontRight.dy, ((rot + 2) % 8) as DecorRotation)),
      projectOutsideBox(rotateGridOffset(frontLeft.dx, frontLeft.dy, ((rot + 6) % 8) as DecorRotation))
    ];

    for (const off of offsets) {
      const gx = cx + off.dx;
      const gy = cy + off.dy;
      if (gx >= minCoord && gx <= maxCoord && gy >= minCoord && gy <= maxCoord) {
        return { gx, gy };
      }
    }
    return {
      gx: Math.max(minCoord, Math.min(maxCoord, cx + offsets[0].dx)),
      gy: Math.max(minCoord, Math.min(maxCoord, cy + offsets[0].dy))
    };
  }

  function getWaterBowlTileForLayout(
    doghousePos: { gx: number; gy: number },
    doghouseRotation: DecorRotation,
    manor: PlacedDecor | undefined,
    gridSize: number
  ): { gx: number; gy: number } {
    const minCoord = 0.25;
    const maxCoord = gridSize - 0.25;
    const isManor = Boolean(manor);
    const cx = manor ? manor.gx + 1.0 : doghousePos.gx + 0.5;
    const cy = manor ? manor.gy + 1.0 : doghousePos.gy + 0.5;
    const rot = normalizeDecorRotation(manor ? manor.rotation : doghouseRotation);
    const frontRight = isManor ? { dx: 1.1, dy: 0.44 } : { dx: 0.6, dy: -0.04 };
    const frontLeft = isManor ? { dx: 0.44, dy: 1.1 } : { dx: -0.04, dy: 0.6 };
    const minClear = isManor ? 1.12 : 0.62;
    const projectOutsideBox = (raw: { dx: number; dy: number }): { dx: number; dy: number } => {
      const chebyshev = Math.max(Math.abs(raw.dx), Math.abs(raw.dy));
      if (chebyshev >= minClear || chebyshev < 1e-4) return raw;
      const scale = minClear / chebyshev;
      return { dx: raw.dx * scale, dy: raw.dy * scale };
    };
    const offsets = [
      projectOutsideBox(rotateGridOffset(frontRight.dx, frontRight.dy, rot)),
      projectOutsideBox(rotateGridOffset(frontLeft.dx, frontLeft.dy, rot)),
      projectOutsideBox(rotateGridOffset(frontRight.dx, frontRight.dy, ((rot + 2) % 8) as DecorRotation)),
      projectOutsideBox(rotateGridOffset(frontLeft.dx, frontLeft.dy, ((rot + 6) % 8) as DecorRotation))
    ];
    for (const off of offsets) {
      const gx = cx + off.dx;
      const gy = cy + off.dy;
      if (gx >= minCoord && gx <= maxCoord && gy >= minCoord && gy <= maxCoord) {
        return { gx, gy };
      }
    }
    return {
      gx: Math.max(minCoord, Math.min(maxCoord, cx + offsets[0].dx)),
      gy: Math.max(minCoord, Math.min(maxCoord, cy + offsets[0].dy))
    };
  }

  function getDecorFootprint(
    type: DecorType,
    gx: number,
    gy: number,
    rotation?: DecorRotation
  ): Array<{ gx: number; gy: number }> {
    if (type === 'doghouseManor') {
      return [
        { gx, gy },
        { gx: gx + 1, gy },
        { gx, gy: gy + 1 },
        { gx: gx + 1, gy: gy + 1 }
      ];
    }
    const rot = normalizeDecorRotation(rotation);
    let width = DECOR_CONFIG[type]?.tileWidth || 1;
    let height = DECOR_CONFIG[type]?.tileHeight || 1;
    if (type === 'slide') {
      const basis = getSlideBasis(gx, gy, rot);
      width = basis.tileWidth;
      height = basis.tileHeight;
    }
    const tiles: Array<{ gx: number; gy: number }> = [];
    for (let dx = 0; dx < width; dx++) {
      for (let dy = 0; dy < height; dy++) {
        tiles.push({ gx: gx + dx, gy: gy + dy });
      }
    }
    return tiles;
  }

  function getOccupiedTileMap(ignoreDecorIndex?: number, ignoreStarterDoghouse = false): Map<string, string> {
    const occupied = new Map<string, string>();
    if (!hasGrandDoghousePlaced() && !ignoreStarterDoghouse) {
      const dh = getStarterDoghouseTile();
      occupied.set(`${dh.gx},${dh.gy}`, 'Doghouse');
    }

    if (Array.isArray(state.placedDecorations)) {
      state.placedDecorations.forEach((dec, idx) => {
        if (ignoreDecorIndex !== undefined && idx === ignoreDecorIndex) return;
        getDecorFootprint(dec.type, dec.gx, dec.gy, dec.rotation).forEach(t => {
          occupied.set(`${t.gx},${t.gy}`, dec.type);
        });
      });
    }
    return occupied;
  }

  function resolvePlacementAnchor(
    type: DecorType,
    rawGx: number,
    rawGy: number,
    ignoreDecorIndex?: number,
    rotation?: DecorRotation,
    colorId?: string
  ): { ok: true; gx: number; gy: number } | { ok: false; gx: number; gy: number; reason: string } {
    const gridSize = getGridSize();
    const tx = clampTileIndex(rawGx);
    const ty = clampTileIndex(rawGy);
    if (rawGx < 0 || rawGx >= gridSize || rawGy < 0 || rawGy >= gridSize) {
      return { ok: false, gx: tx, gy: ty, reason: 'Tap a tile inside your park!' };
    }
    const occupied = getOccupiedTileMap(ignoreDecorIndex);
    const rot = normalizeDecorRotation(rotation);
    let width = DECOR_CONFIG[type]?.tileWidth || 1;
    let height = DECOR_CONFIG[type]?.tileHeight || 1;
    if (type === 'slide') {
      const basis = getSlideBasis(tx, ty, rot);
      width = basis.tileWidth;
      height = basis.tileHeight;
    }

    if (width === 1 && height === 1) {
      if (occupied.has(`${tx},${ty}`)) {
        return { ok: false, gx: tx, gy: ty, reason: 'That tile is occupied — tap an open tile!' };
      }
      const canBridgeWater = type === 'steppingPath' && colorId === 'cedar';
      if (state.tileMap[`${tx},${ty}`] === 'water' && !canBridgeWater) {
        return {
          ok: false,
          gx: tx,
          gy: ty,
          reason: type === 'steppingPath'
            ? 'Only Cedar Planks can bridge across water!'
            : "Can't place decor on water — paint it back to grass first!"
        };
      }
      return { ok: true, gx: tx, gy: ty };
    }

    // Multi-tile placement (2x1 / 1x2 Dog Slide or 2x2 Park Gazebo): try anchor shifted into bounds cleanly
    const xCandidates: number[] = [];
    if (tx <= gridSize - width) xCandidates.push(tx);
    if (width > 1 && tx - 1 >= 0 && tx - 1 <= gridSize - width) xCandidates.push(tx - 1);

    const yCandidates: number[] = [];
    if (ty <= gridSize - height) yCandidates.push(ty);
    if (height > 1 && ty - 1 >= 0 && ty - 1 <= gridSize - height) yCandidates.push(ty - 1);

    let blockedByWaterOnly = false;
    for (const anchorY of yCandidates) {
      for (const anchorX of xCandidates) {
        const footprint = getDecorFootprint(type, anchorX, anchorY, rot);
        const inBoundsAndClear = footprint.every(
          t => t.gx >= 0 && t.gx < gridSize && t.gy >= 0 && t.gy < gridSize && !occupied.has(`${t.gx},${t.gy}`)
        );
        if (inBoundsAndClear) {
          const hasWater = footprint.some(t => state.tileMap[`${t.gx},${t.gy}`] === 'water');
          if (!hasWater) {
            return { ok: true, gx: anchorX, gy: anchorY };
          }
          blockedByWaterOnly = true;
        }
      }
    }

    const sizeHint = width === 2 && height === 2
      ? `${DECOR_LABELS[type] || 'This decor'} needs an open 2×2 square of 4 dry tiles!`
      : `${DECOR_LABELS[type] || 'This decor'} needs 2 open dry tiles ${width === 2 ? 'side-by-side' : 'in a row'}!`;

    return {
      ok: false,
      gx: tx,
      gy: ty,
      reason: blockedByWaterOnly
        ? "Can't place decor on water — paint it back to grass first!"
        : sizeHint
    };
  }

  // Deterministic grass tuft positions per tile for organic texture
  const tileDetails: TileDetail[] = [];
  function rebuildTileDetails(): void {
    tileDetails.length = 0;
    const gridSize = getGridSize();
    for (let gx = 0; gx < gridSize; gx++) {
      for (let gy = 0; gy < gridSize; gy++) {
        const seed = ((gx + 1) * 73856093) ^ ((gy + 1) * 19349663);
        if ((seed & 3) === 0) {
          tileDetails.push({
            gx,
            gy,
            tufts: [
              { dx: ((seed >> 2) % 3) * 0.14 + 0.25, dy: ((seed >> 4) % 3) * 0.14 + 0.25, h: 4 + (seed % 3) },
              { dx: ((seed >> 6) % 3) * 0.12 + 0.52, dy: ((seed >> 8) % 3) * 0.12 + 0.48, h: 3 + ((seed >> 1) % 3) }
            ]
          });
        }
      }
    }
  }
  rebuildTileDetails();

  const dogs: Dog[] = [];
  const droppedBones: DroppedBoneItem[] = [];

  const worldTreats: WorldTreat[] = [];
  let nextWorldTreatId = 1;

  const particles: ParticleItem[] = [];

  function rebuildCanvasDogsFromRoster(): void {
    invalidateNavCache();
    dogs.length = 0;
    worldTreats.length = 0;
    state.roster.forEach(entry => {
      let spawnPos = pushOutsideAllObstacles(
        1.5 + Math.random() * 4,
        1.5 + Math.random() * 4,
        0.12
      );
      const gridSize = getGridSize();
      for (let attempt = 0; attempt < 16; attempt++) {
        const candidate = pushOutsideAllObstacles(
          0.8 + Math.random() * (gridSize - 1.6),
          0.8 + Math.random() * (gridSize - 1.6),
          0.12
        );
        const clearOfDogs = dogs.every(other => Math.hypot(other.gx - candidate.gx, other.gy - candidate.gy) >= 0.58);
        if (!isPointBlockedByObstacle(candidate.gx, candidate.gy, 0.08) && clearOfDogs) {
          spawnPos = candidate;
          break;
        }
      }
      dogs.push(new Dog(
        spawnPos.gx,
        spawnPos.gy,
        entry.id,
        entry.breed,
        Boolean(entry.isShiny),
        entry.shinyColor || null
      ));
    });
  }

  let parkSignBounce = 0;
  let lastTime = performance.now();

  const saveManager = createSaveManager({
    getState: () => state,
    setState: next => {
      state = next;
    },
    getNav: () => nav,
    getDogs: () => dogs,
    getViewport: () => ({ w: viewportW, h: viewportH }),
    getCamera: () => ({ angle: cameraAngle, zoom: userZoom }),
    setCamera: (angle, zoom) => {
      cameraAngle = angle;
      userZoom = zoom;
    },
    onResetFrameClock: () => {
      lastTime = performance.now();
    },
    config: {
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
      FRESH_BALL_DURATION_MS,
      FRESH_BALL_POWER_BONUS,
      FRESH_DUCK_DURATION_MS,
      FRESH_DUCK_TREASURE_BONUS,
      FRESH_FRISBEE_DURATION_MS,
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
    },
    canvas,
    audioEngine,
    sfx,
    helpModal: document.getElementById('helpModal'),
    introModal: document.getElementById('introModal'),
    initAudio,
    createDog: (gx, gy, rosterId, breed, isShiny, shinyColor) =>
      new Dog(gx, gy, rosterId, breed, isShiny, shinyColor),
    addMagicBones,
    addRegularBones,
    applyParkScoreHappinessSegment,
    applyTextScale: raw => applyTextScale(raw),
    normalizeTextScale,
    buildShuffledNamePool,
    createRosterEntry,
    generateDefaultName,
    getActiveParkName: () => getActiveParkName(),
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
    isSplashOverlayOpaque: () => isSplashOverlayOpaque(),
    performReset: (b, m, showIntro) => performReset(b, m, showIntro),
    rebuildCanvasDogsFromRoster,
    rebuildTileDetails,
    recordCheckInIfEligible,
    recordOwnedBreed,
    renderDogsShop: () => renderDogsShop(),
    resetPhantomScroll: () => resetPhantomScroll(),
    resize: force => resize(force),
    rollDogBonusStats,
    rollStarterShiny,
    scheduleViewportSettle: () => scheduleViewportSettle(),
    syncBreedCountsFromRoster,
    syncDailyGoalsToWeeklyParkScore,
    syncRootBackgroundColor: () => syncRootBackgroundColor(),
    syncTodayCheckInToWeeklyParkScore,
    updateAmbientBed,
    updateUI: () => updateUI(),
    refreshGoalBadges: () => refreshGoalBadges(),
    refreshParkScoreHUD: (nowMs, animatePop) => refreshParkScoreHUD(nowMs, animatePop),
    maybeShowWeeklyScoreModal: () => maybeShowWeeklyScoreModal(),
    openIntroModal: () => openIntroModal(),
    renderRosterTab: () => renderRosterTab(),
    renderTreasuresTab: () => renderTreasuresTab(),
    renderGoalsTab: force => renderGoalsTab(force)
  });

  const {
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
  } = saveManager;

  const gameModal = document.getElementById('gameModal');
  const drawerWindow = document.getElementById('drawerWindow');
  const drawerHandle = document.getElementById('drawerHandle');
  const splashScreenEl = document.getElementById('splashScreen');
  const fullScreenModalEls = Array.from(document.querySelectorAll<HTMLElement>('.modal'));

  const SPLASH_ROOT_BG = '#0d0b1a';
  const DRAWER_BOTTOM_BG = '#15112e';
  let lastSkyBotTuple: [number, number, number] = [13, 11, 26];
  let lastSkyTopTuple: [number, number, number] = [13, 11, 26];
  let lastSkyBotRgb = '#0d0b1a';
  let lastSkyTopRgb = '#0d0b1a';
  let lastAppliedRootBg = '';
  let lastAppliedThemeColor = '';

  function blendModalOverlayRgb(baseRgb: [number, number, number]): string {
    // Matches .modal backdrop: rgba(13, 11, 26, 0.78) composited over the sky canvas
    const alpha = 0.78;
    const inv = 1 - alpha;
    const r = Math.round(13 * alpha + baseRgb[0] * inv);
    const g = Math.round(11 * alpha + baseRgb[1] * inv);
    const b = Math.round(26 * alpha + baseRgb[2] * inv);
    return `rgb(${r}, ${g}, ${b})`;
  }

  function isSplashOverlayOpaque(): boolean {
    if (!splashScreenEl) return false;
    return (
      splashScreenEl.style.display !== 'none' &&
      !splashScreenEl.classList.contains('is-hiding')
    );
  }

  function isAnyFullScreenModalOpen(): boolean {
    for (let i = 0; i < fullScreenModalEls.length; i++) {
      const el = fullScreenModalEls[i];
      if (el.style.display && el.style.display !== 'none') {
        return true;
      }
    }
    return false;
  }

  function syncRootBackgroundColor(): void {
    const isSplashActive = isSplashOverlayOpaque();
    const isPwaBackgrounded = document.documentElement.classList.contains('pwa-backgrounded');
    const isModalOpen = isAnyFullScreenModalOpen();
    const isMenuOpen = Boolean(gameModal && gameModal.style.display !== 'none');

    let desiredRootBg = lastSkyBotRgb;
    let desiredThemeColor = lastSkyTopRgb;

    if (isSplashActive || isPwaBackgrounded) {
      desiredRootBg = SPLASH_ROOT_BG;
      desiredThemeColor = SPLASH_ROOT_BG;
    } else if (isModalOpen) {
      desiredRootBg = blendModalOverlayRgb(lastSkyBotTuple);
      desiredThemeColor = blendModalOverlayRgb(lastSkyTopTuple);
    } else if (isMenuOpen) {
      desiredRootBg = DRAWER_BOTTOM_BG;
    }

    if (lastAppliedRootBg !== desiredRootBg) {
      lastAppliedRootBg = desiredRootBg;
      document.documentElement.style.backgroundColor = desiredRootBg;
      document.body.style.backgroundColor = desiredRootBg;
    }
    if (lastAppliedThemeColor !== desiredThemeColor) {
      lastAppliedThemeColor = desiredThemeColor;
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) themeMeta.setAttribute('content', desiredThemeColor);
      if (iosTopEdgeCapEl) iosTopEdgeCapEl.style.backgroundColor = desiredThemeColor;
    }
  }

  if (gameModal) {
    gameModal.style.display = 'none';
  }

  let drawerSnapState: DrawerSnapState = 'half';

  function bindReliableCloseButton(btn: HTMLElement | null, onClose: () => void): void {
    if (!btn) return;
    let activeTouchId: number | null = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let lastClosedAt = 0;

    const triggerClose = (): void => {
      const now = performance.now();
      if (now - lastClosedAt < 280) return;
      lastClosedAt = now;
      onClose();
    };

    btn.addEventListener('touchstart', (e: TouchEvent) => {
      if (e.changedTouches.length === 0) return;
      const t = e.changedTouches[0];
      activeTouchId = t.identifier;
      touchStartX = t.clientX;
      touchStartY = t.clientY;
    }, { passive: true });

    btn.addEventListener('touchend', (e: TouchEvent) => {
      if (activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === activeTouchId) {
          activeTouchId = null;
          const dist = Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY);
          if (dist <= 12) {
            e.preventDefault();
            e.stopPropagation();
            triggerClose();
          }
          break;
        }
      }
    }, { passive: false });

    btn.addEventListener('touchcancel', () => {
      activeTouchId = null;
    }, { passive: true });

    btn.addEventListener('click', (e: MouseEvent) => {
      e.stopPropagation();
      triggerClose();
    });
  }

  let safeInsetProbeEl: HTMLDivElement | null = null;
  let viewportLvhProbeEl: HTMLDivElement | null = null;
  let viewportFixedProbeEl: HTMLDivElement | null = null;
  let isAsymmetricPortraitSideInset = false;

  function ensureViewportProbes(): void {
    if (!document.body) return;
    if (!safeInsetProbeEl) {
      safeInsetProbeEl = document.createElement('div');
      safeInsetProbeEl.className = 'safe-inset-probe';
      safeInsetProbeEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(safeInsetProbeEl);
    }
    if (!viewportLvhProbeEl) {
      viewportLvhProbeEl = document.createElement('div');
      viewportLvhProbeEl.className = 'viewport-lvh-probe';
      viewportLvhProbeEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(viewportLvhProbeEl);
    }
    if (!viewportFixedProbeEl) {
      viewportFixedProbeEl = document.createElement('div');
      viewportFixedProbeEl.className = 'viewport-fixed-probe';
      viewportFixedProbeEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(viewportFixedProbeEl);
    }
  }

  function measureSafeInsets(): { top: number; right: number; bottom: number; left: number } {
    ensureViewportProbes();
    if (!safeInsetProbeEl || typeof window.getComputedStyle !== 'function') {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    }
    const cs = window.getComputedStyle(safeInsetProbeEl);
    return {
      top: parseFloat(cs.paddingTop) || 0,
      right: parseFloat(cs.paddingRight) || 0,
      bottom: parseFloat(cs.paddingBottom) || 0,
      left: parseFloat(cs.paddingLeft) || 0
    };
  }

  function measureCssViewportHeights(): { lvhH: number; fixedH: number } {
    ensureViewportProbes();
    const lvhH = viewportLvhProbeEl ? Math.round(viewportLvhProbeEl.getBoundingClientRect().height || 0) : 0;
    const fixedH = viewportFixedProbeEl ? Math.round(viewportFixedProbeEl.getBoundingClientRect().height || 0) : 0;
    return { lvhH, fixedH };
  }

  function syncAsymmetricSafeAreaMode(width: number, height: number): boolean {
    const sideInsets = measureSafeInsets();
    const next = height > width && Math.abs(sideInsets.right - sideInsets.left) >= 20;
    const changed = next !== isAsymmetricPortraitSideInset;
    isAsymmetricPortraitSideInset = next;
    document.documentElement.classList.toggle('asymmetric-side-safe-area', next);
    return changed;
  }

  function updateDrawerCutoutClearance(currentDrawerHeight: number): void {
    if (!drawerWindow) return;
    if (!isAsymmetricPortraitSideInset) {
      drawerWindow.classList.remove('clears-side-cutout');
      return;
    }
    const measuredH = viewportH > 0
      ? viewportH
      : (window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight || 640);
    const drawerTop = measuredH - currentDrawerHeight;
    drawerWindow.classList.toggle('clears-side-cutout', drawerTop < Math.round(measuredH * 0.25));
  }

  function getDrawerSnapHeights(): { halfHeight: number; expandedHeight: number } {
    const measuredH = viewportH > 0
      ? viewportH
      : (window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight || 640);
    const vh = Math.max(320, Math.round(measuredH));
    if (isAsymmetricPortraitSideInset) {
      // On asymmetric portrait side-cutout screens (e.g. iPhone Duo front screen),
      // keep half-sheet generous (56%) and expanded cleanly below the upper-side status cluster (74%)
      // so the entire drawer spans full edge-to-edge width without overlapping the clock/Dynamic Island.
      const expandedHeight = Math.max(300, Math.min(vh - 28, Math.round(vh * 0.74)));
      const halfHeight = Math.max(250, Math.min(expandedHeight - 60, Math.round(vh * 0.56)));
      return { halfHeight, expandedHeight };
    }
    const expandedHeight = Math.max(300, Math.min(vh - 28, Math.round(vh * 0.9)));
    const halfHeight = Math.max(240, Math.min(expandedHeight - 60, Math.round(vh * 0.52)));
    return { halfHeight, expandedHeight };
  }

  function applyDrawerSnap(snap: DrawerSnapState, animate = true): void {
    drawerSnapState = snap;
    if (!drawerWindow) return;
    const { halfHeight, expandedHeight } = getDrawerSnapHeights();
    const targetH = snap === 'expanded' ? expandedHeight : halfHeight;
    if (!animate) {
      drawerWindow.classList.add('is-dragging');
    } else {
      drawerWindow.classList.remove('is-dragging');
    }
    drawerWindow.classList.toggle('is-expanded', snap === 'expanded');
    drawerWindow.style.height = `${targetH}px`;
    drawerWindow.style.transform = '';
    updateDrawerCutoutClearance(targetH);
    if (!animate) {
      void drawerWindow.offsetHeight;
      drawerWindow.classList.remove('is-dragging');
    }
  }

  let drawerStartY = 0;
  let drawerStartHeight = 0;
  let drawerStartTime = 0;
  let drawerCurrentDeltaY = 0;
  let drawerDismissOffset = 0;
  let drawerDraggedHeight = 0;
  let drawerDidMove = false;
  let isDrawerDragging = false;

  function openMenu(initialSnap: DrawerSnapState = 'half'): void {
    isDrawerDragging = false;
    drawerCurrentDeltaY = 0;
    drawerDismissOffset = 0;
    resize();
    if (drawerWindow) {
      drawerWindow.classList.add('is-dragging');
      const { halfHeight, expandedHeight } = getDrawerSnapHeights();
      const targetH = initialSnap === 'expanded' ? expandedHeight : halfHeight;
      drawerSnapState = initialSnap;
      drawerWindow.classList.toggle('is-expanded', initialSnap === 'expanded');
      drawerWindow.style.height = `${targetH}px`;
      drawerWindow.style.transform = '';
      updateDrawerCutoutClearance(targetH);
    }
    if (gameModal) {
      gameModal.style.display = 'flex';
    }
    syncRootBackgroundColor();
    updateUI(true);
    if (drawerWindow) {
      void drawerWindow.offsetHeight;
      drawerWindow.classList.remove('is-dragging');
    }
  }

  document.getElementById('btnOpenMenu')?.addEventListener('click', () => {
    initAudio();
    dismissOnboardingHint();
    cancelDecorPlacement();
    stopTilePaintMode();
    stopDecorMoveMode();
    openMenu('half');
    ensureRosterSubtabActive();
    updateUI();
    renderRosterTab();
    renderDogBoxTab();
    notifyOnboarding('open_menu');
    syncOnboardingUI();
  });

  function closeMenu(): void {
    isDrawerDragging = false;
    drawerCurrentDeltaY = 0;
    drawerDismissOffset = 0;
    drawerSnapState = 'half';
    if (gameModal) {
      gameModal.style.display = 'none';
    }
    syncRootBackgroundColor();
    if (drawerWindow) {
      drawerWindow.classList.remove('is-dragging', 'is-expanded', 'clears-side-cutout');
      drawerWindow.style.height = '';
      drawerWindow.style.transform = '';
    }
    hideRetireNotice();
    hideDogBoxNotice();
    syncOnboardingUI();
  }

  bindReliableCloseButton(document.getElementById('btnCloseMenu'), closeMenu);

  drawerHandle?.addEventListener('pointerdown', (e: PointerEvent) => {
    if (!drawerWindow) return;
    isDrawerDragging = true;
    drawerDidMove = false;
    drawerStartY = e.clientY;
    drawerStartHeight = drawerWindow.getBoundingClientRect().height;
    drawerDraggedHeight = drawerStartHeight;
    drawerStartTime = performance.now();
    drawerCurrentDeltaY = 0;
    drawerDismissOffset = 0;
    drawerWindow.classList.add('is-dragging');
    try {
      drawerHandle.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  });

  drawerHandle?.addEventListener('pointermove', (e: PointerEvent) => {
    if (!isDrawerDragging || !drawerWindow) return;
    const dy = e.clientY - drawerStartY;
    drawerCurrentDeltaY = dy;
    if (Math.abs(dy) > 5) {
      drawerDidMove = true;
    }

    const { halfHeight, expandedHeight } = getDrawerSnapHeights();
    const rawTargetHeight = drawerStartHeight - dy;

    if (rawTargetHeight >= halfHeight) {
      const clampedHeight = rawTargetHeight > expandedHeight
        ? expandedHeight + (rawTargetHeight - expandedHeight) * 0.2
        : rawTargetHeight;
      drawerDraggedHeight = clampedHeight;
      drawerDismissOffset = 0;
      drawerWindow.style.height = `${Math.round(clampedHeight)}px`;
      drawerWindow.style.transform = '';
      updateDrawerCutoutClearance(clampedHeight);
    } else {
      drawerDraggedHeight = halfHeight;
      drawerDismissOffset = halfHeight - rawTargetHeight;
      drawerWindow.style.height = `${halfHeight}px`;
      drawerWindow.style.transform = `translateY(${Math.round(drawerDismissOffset)}px)`;
      updateDrawerCutoutClearance(halfHeight);
    }
  });

  function finishDrawerDrag(e: PointerEvent): void {
    if (!isDrawerDragging) return;
    isDrawerDragging = false;
    drawerWindow?.classList.remove('is-dragging');
    try {
      drawerHandle?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    const elapsedMs = Math.max(16, performance.now() - drawerStartTime);
    const velocityY = drawerCurrentDeltaY / elapsedMs;
    const { halfHeight, expandedHeight } = getDrawerSnapHeights();

    if (!drawerDidMove) {
      applyDrawerSnap(drawerSnapState === 'expanded' ? 'half' : 'expanded');
    } else if (drawerDismissOffset > 80 || (velocityY > 0.65 && drawerDismissOffset > 18)) {
      closeMenu();
    } else if (velocityY > 0.42 && drawerDismissOffset === 0) {
      applyDrawerSnap('half');
    } else if (velocityY < -0.42 || drawerDraggedHeight > (halfHeight + expandedHeight) * 0.5) {
      applyDrawerSnap('expanded');
    } else {
      applyDrawerSnap('half');
    }

    drawerCurrentDeltaY = 0;
    drawerDismissOffset = 0;
  }

  drawerHandle?.addEventListener('pointerup', finishDrawerDrag);
  drawerHandle?.addEventListener('pointercancel', finishDrawerDrag);
  drawerHandle?.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      applyDrawerSnap(drawerSnapState === 'expanded' ? 'half' : 'expanded');
    }
  });

  const tabBtns = document.querySelectorAll<HTMLButtonElement>('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      const tabId = btn.dataset.tab;
      if (tabId) {
        document.getElementById(tabId)?.classList.add('active');
      }
      const modalBody = gameModal?.querySelector<HTMLElement>('.modal-body');
      if (modalBody) modalBody.scrollTop = 0;
      updateUI();
      if (tabId === 'tab-roster') {
        ensureRosterSubtabActive();
        renderRosterTab();
        renderDogBoxTab();
      } else {
        hideRetireNotice();
        hideDogBoxNotice();
      }
      if (tabId === 'tab-goals') {
        renderGoalsTab(true);
      }
      const tabEventMap: Record<string, OnboardingEventType> = {
        'tab-roster': 'visit_tab_roster',
        'tab-dogs': 'visit_tab_dogs',
        'tab-toys': 'visit_tab_toys',
        'tab-treats': 'visit_tab_treats',
        'tab-perks': 'visit_tab_perks',
        'tab-decor': 'visit_tab_decor',
        'tab-goals': 'visit_tab_goals'
      };
      if (tabId && tabEventMap[tabId]) {
        notifyOnboarding(tabEventMap[tabId]);
      }
      syncOnboardingUI();
    });
  });

  const rosterSubtabBtns = document.querySelectorAll<HTMLButtonElement>('[data-roster-subtab]');
  function setActiveRosterSubtab(targetId: 'roster-sub-pack' | 'roster-sub-box'): void {
    rosterSubtabBtns.forEach(btn => {
      const isMatch = btn.dataset.rosterSubtab === targetId;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });
    const packPanel = document.getElementById('roster-sub-pack');
    const boxPanel = document.getElementById('roster-sub-box');
    packPanel?.classList.toggle('active', targetId === 'roster-sub-pack');
    boxPanel?.classList.toggle('active', targetId === 'roster-sub-box');
    if (targetId === 'roster-sub-box') {
      renderDogBoxTab();
    } else {
      renderRosterTab();
    }
  }

  function ensureRosterSubtabActive(): void {
    const packPanel = document.getElementById('roster-sub-pack');
    const boxPanel = document.getElementById('roster-sub-box');
    const packActive = Boolean(packPanel?.classList.contains('active'));
    const boxActive = Boolean(boxPanel?.classList.contains('active'));
    if (!packActive && !boxActive) {
      setActiveRosterSubtab('roster-sub-pack');
    } else {
      const activeTarget = boxActive ? 'roster-sub-box' : 'roster-sub-pack';
      rosterSubtabBtns.forEach(btn => {
        const isMatch = btn.dataset.rosterSubtab === activeTarget;
        btn.classList.toggle('active', isMatch);
        btn.setAttribute('aria-selected', String(isMatch));
      });
    }
  }

  rosterSubtabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const target = btn.dataset.rosterSubtab === 'roster-sub-box' ? 'roster-sub-box' : 'roster-sub-pack';
      setActiveRosterSubtab(target);
      if (target === 'roster-sub-box') {
        notifyOnboarding('open_dog_box');
      }
      syncOnboardingUI();
    });
  });

  function dismissOnboardingHint(): void {
    if (!state.hasSeenHint) {
      state.hasSeenHint = true;
      const hintEl = document.getElementById('onboardingHint');
      if (hintEl) hintEl.style.display = 'none';
      requestSave();
    }
  }

  document.getElementById('onboardingHint')?.addEventListener('click', () => {
    dismissOnboardingHint();
  });

  const rosterManager = createRosterManagerUI({
    getState: () => state,
    getDogs: () => dogs,
    getNav: () => nav,
    createDog: (gx, gy, rosterId, breed, isShiny, shinyColor) =>
      new Dog(gx, gy, rosterId, breed, isShiny, shinyColor),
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
    formatOwnedPupOutputHtml: (entry) => formatOwnedPupOutputHtml(entry),
    getEffectiveBreedStats,
    awardRetirementBones,
    syncBreedCountsFromRoster,
    rebuildCanvasDogsFromRoster,
    resetPhantomScroll,
    resize,
    scheduleResize,
    saveGame,
    requestSave,
    updateUI,
    onOnboardingEvent: (ev) => notifyOnboarding(ev)
  });

  const {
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
  } = rosterManager;

  const DECOR_LABELS: Record<DecorType, string> = {
    parkSign: 'Park Sign',
    steppingPath: 'Stepping Path',
    fence: 'Park Fence',
    flowers: 'Flower Patch',
    mushrooms: 'Glowing Mushrooms',
    hydrant: 'Fire Hydrant',
    tree: 'Park Tree',
    pineTree: 'Pine Tree',
    lamp: 'Lamp Post',
    campfire: 'Cozy Campfire',
    windmill: 'Park Windmill',
    fountain: 'Water Fountain',
    slide: 'Dog Slide',
    gazebo: 'Park Gazebo',
    goldenHydrant: 'Golden Hydrant',
    doghouseManor: 'Grand Doghouse Manor'
  };

  const TILE_LABELS: Record<TileStyle, string> = {
    grass: 'Lush Grass',
    cobble: 'Cobblestone',
    sand: 'Sandy Dig Pit',
    clover: 'Clover Meadow',
    moss: 'Woodland Moss',
    water: 'Water'
  };

  function getSelectedDecorColor(type: DecorType): string {
    if (type === 'doghouseManor') {
      return state.manorColor || 'classic';
    }
    const stored = state.selectedDecorColors?.[type];
    if (stored && isValidDecorColor(type, stored)) {
      return stored;
    }
    if (type === 'mushrooms' && state.selectedMushroomColor && isValidDecorColor('mushrooms', state.selectedMushroomColor)) {
      return state.selectedMushroomColor;
    }
    return getDefaultDecorColorId(type);
  }

  function setSelectedDecorColor(type: DecorType, colorId: string): void {
    if (!isValidDecorColor(type, colorId)) return;
    if (type === 'doghouseManor') {
      state.manorColor = colorId as ManorColorId;
      if (colorId !== 'classic') {
        state.everAppliedManorColor = true;
      }
      return;
    }
    if (!state.selectedDecorColors) state.selectedDecorColors = {};
    state.selectedDecorColors[type] = colorId;
    if (type === 'mushrooms') {
      state.selectedMushroomColor = colorId as MushroomColorId;
    }
  }

  function renderBannerColorSwatches(
    containerId: string,
    nameId: string,
    type: DecorType,
    activeColorId: string,
    onPick: (colorId: string) => void
  ): void {
    const container = document.getElementById(containerId);
    const nameEl = document.getElementById(nameId);
    const variants = getDecorColorVariants(type);
    const resolved = resolveDecorColorVariant(type, activeColorId);
    if (nameEl) nameEl.textContent = resolved.label;
    if (!container) return;
    container.innerHTML = '';
    variants.forEach(variant => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mushroom-color-btn';
      btn.style.background = variant.swatchBg;
      btn.title = variant.label;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-label', variant.label);
      const isActive = variant.id === resolved.id;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-checked', isActive ? 'true' : 'false');
      btn.addEventListener('click', () => {
        initAudio();
        onPick(variant.id);
      });
      container.appendChild(btn);
    });
  }

  function syncPlacementBannerControls(): void {
    const type = state.activeDecorType;
    const rotateBtn = document.getElementById('btnRotatePlacement');
    const colorsBar = document.getElementById('decorPlacementColors');
    if (!state.isPlacingDecor || !type) {
      if (rotateBtn) rotateBtn.style.display = 'none';
      if (colorsBar) colorsBar.style.display = 'none';
      return;
    }
    if (rotateBtn) {
      const canRotate = isRotatableDecor(type);
      rotateBtn.style.display = canRotate ? 'inline-flex' : 'none';
      if (canRotate) {
        const deg = normalizeDecorRotation(state.placementRotation) * 45;
        rotateBtn.textContent = `↻ Rotate (${deg}°)`;
      }
    }
    if (colorsBar) {
      const variants = getDecorColorVariants(type);
      if (variants.length > 1) {
        colorsBar.style.display = 'flex';
        renderBannerColorSwatches(
          'decorPlacementSwatches',
          'placementColorName',
          type,
          getSelectedDecorColor(type),
          colorId => {
            setSelectedDecorColor(type, colorId);
            syncDecorColorUI();
            sfx.collect();
            saveGame();
          }
        );
      } else {
        colorsBar.style.display = 'none';
      }
    }
  }

  function syncParkEditModeUI(): void {
    const isEditing = Boolean(state.isPlacingDecor || state.isMovingDecor || state.isPaintingTiles);
    document.body.classList.toggle('is-park-editing', isEditing);
  }

  function cancelDecorPlacement(): void {
    state.isPlacingDecor = false;
    state.activeDecorType = null;
    const banner = document.getElementById('placementBanner');
    if (banner) banner.style.display = 'none';
    const colorsBar = document.getElementById('decorPlacementColors');
    if (colorsBar) colorsBar.style.display = 'none';
    const rotateBtn = document.getElementById('btnRotatePlacement');
    if (rotateBtn) rotateBtn.style.display = 'none';
    syncParkEditModeUI();
  }

  let isStarterDoghouseSelected = false;
  let starterDoghouseSnapshot: {
    gx: number;
    gy: number;
    rotation: DecorRotation;
  } | null = null;

  function syncMoveDecorBanner(customMessage?: string): void {
    const banner = document.getElementById('moveDecorBanner');
    const bannerText = document.getElementById('moveDecorBannerText');
    const exitEditBtn = document.getElementById('btnDoneMoveDecor');
    const toolsBar = document.getElementById('moveDecorToolsBar');
    const selectionRow = document.getElementById('moveDecorSelectionRow');
    const removeBtn = document.getElementById('btnRemovePickedDecor');
    const rotateBtn = document.getElementById('btnRotatePickedDecor');
    const colorRow = document.getElementById('moveDecorColorRow');
    if (hasGrandDoghousePlaced() && isStarterDoghouseSelected) {
      isStarterDoghouseSelected = false;
      starterDoghouseSnapshot = null;
    }
    if (
      state.movingDecorIndex !== null &&
      !state.placedDecorations[state.movingDecorIndex]
    ) {
      state.movingDecorIndex = null;
    }
    const hasSelection = isStarterDoghouseSelected || state.movingDecorIndex !== null;
    const selectedDec = !isStarterDoghouseSelected && state.movingDecorIndex !== null
      ? state.placedDecorations[state.movingDecorIndex]
      : null;
    if (banner) {
      banner.classList.toggle('has-selection', hasSelection);
    }
    if (exitEditBtn) {
      exitEditBtn.style.display = hasSelection ? 'none' : '';
    }
    if (toolsBar) {
      toolsBar.style.display = hasSelection ? 'flex' : 'none';
    }
    if (selectionRow) {
      selectionRow.style.display = hasSelection ? 'flex' : 'none';
    }
    if (removeBtn) {
      removeBtn.style.display = isStarterDoghouseSelected ? 'none' : '';
    }
    if (rotateBtn) {
      if (isStarterDoghouseSelected) {
        rotateBtn.style.display = 'inline-flex';
        const deg = normalizeDecorRotation(state.doghouseRotation) * 45;
        rotateBtn.textContent = `↻ Rotate (${deg}°)`;
      } else {
        const canRotate = Boolean(selectedDec && isRotatableDecor(selectedDec.type));
        rotateBtn.style.display = canRotate ? 'inline-flex' : 'none';
        if (canRotate && selectedDec) {
          const deg = normalizeDecorRotation(selectedDec.rotation) * 45;
          rotateBtn.textContent = `↻ Rotate (${deg}°)`;
        }
      }
    }
    if (colorRow) {
      if (!isStarterDoghouseSelected && selectedDec && getDecorColorVariants(selectedDec.type).length > 1) {
        colorRow.style.display = 'flex';
        const activeColor = selectedDec.type === 'doghouseManor'
          ? (state.manorColor || 'classic')
          : resolveDecorColorVariant(selectedDec.type, selectedDec.color).id;
        renderBannerColorSwatches(
          'moveDecorSwatches',
          'moveDecorColorName',
          selectedDec.type,
          activeColor,
          colorId => {
            if (selectedDec.type === 'doghouseManor') {
              state.manorColor = colorId as ManorColorId;
              state.everAppliedManorColor = true;
            } else {
              const sitsOnWater = state.tileMap[`${selectedDec.gx},${selectedDec.gy}`] === 'water';
              if (selectedDec.type === 'steppingPath' && sitsOnWater && colorId !== 'cedar') {
                sfx.thud();
                syncMoveDecorBanner("Stone paths can't sit on water — move it to land first!");
                return;
              }
              selectedDec.color = colorId;
            }
            sfx.collect();
            syncMoveDecorBanner();
            updateUI();
            refreshGoalBadges();
            saveGame();
          }
        );
      } else {
        colorRow.style.display = 'none';
      }
    }
    if (!bannerText) return;
    if (customMessage) {
      bannerText.textContent = customMessage;
      return;
    }
    if (isStarterDoghouseSelected) {
      bannerText.textContent = 'Tap an open tile to move Doghouse';
      return;
    }
    if (selectedDec) {
      const label = DECOR_LABELS[selectedDec.type] || 'Decor';
      if (selectedDec.type === 'doghouseManor') {
        bannerText.textContent = 'Tap an open 2×2 area to move Grand Doghouse Manor';
      } else {
        bannerText.textContent = `Tap an open tile to move ${label}`;
      }
      return;
    }
    bannerText.textContent = 'Tap a highlighted decoration or doghouse to edit';
  }

  let pickedDecorSnapshot: {
    index: number;
    gx: number;
    gy: number;
    color?: string;
    rotation?: DecorRotation;
    manorColor?: ManorColorId;
  } | null = null;

  let parkPresetsUI: ReturnType<typeof createParkPresetsUI> | null = null;

  function stopDecorMoveMode(): void {
    state.isMovingDecor = false;
    state.movingDecorIndex = null;
    pickedDecorSnapshot = null;
    isStarterDoghouseSelected = false;
    starterDoghouseSnapshot = null;
    parkPresetsUI?.close();
    const banner = document.getElementById('moveDecorBanner');
    if (banner) {
      banner.style.display = 'none';
      banner.classList.remove('has-selection');
    }
    const toolsBar = document.getElementById('moveDecorToolsBar');
    if (toolsBar) toolsBar.style.display = 'none';
    const selectionRow = document.getElementById('moveDecorSelectionRow');
    if (selectionRow) selectionRow.style.display = 'none';
    const removeBtn = document.getElementById('btnRemovePickedDecor');
    if (removeBtn) removeBtn.style.display = '';
    const colorRow = document.getElementById('moveDecorColorRow');
    if (colorRow) colorRow.style.display = 'none';
    const rotateBtn = document.getElementById('btnRotatePickedDecor');
    if (rotateBtn) rotateBtn.style.display = 'none';
    canvas.classList.remove('is-moving-decor');
    syncParkEditModeUI();
    syncOnboardingUI();
  }

  function deselectMovingDecor(feedbackMessage?: string): void {
    state.movingDecorIndex = null;
    pickedDecorSnapshot = null;
    isStarterDoghouseSelected = false;
    starterDoghouseSnapshot = null;
    syncMoveDecorBanner(feedbackMessage);
    syncOnboardingUI();
  }

  function confirmPickedDecorChanges(): void {
    if (!state.isMovingDecor) return;
    if (isStarterDoghouseSelected) {
      isStarterDoghouseSelected = false;
      starterDoghouseSnapshot = null;
      syncMoveDecorBanner('Saved Doghouse — tap another decoration or Exit Edit');
      updateUI();
      saveGame();
      sfx.collect();
      return;
    }
    if (state.movingDecorIndex === null) return;
    const picked = state.placedDecorations[state.movingDecorIndex];
    const label = picked ? (DECOR_LABELS[picked.type] || 'Decor') : 'Decor';
    pickedDecorSnapshot = null;
    state.movingDecorIndex = null;
    syncMoveDecorBanner(`Saved ${label} — tap another decoration or Exit Edit`);
    updateUI();
    saveGame();
    sfx.collect();
    syncOnboardingUI();
  }

  function cancelPickedDecorChanges(): void {
    if (!state.isMovingDecor) {
      deselectMovingDecor('Tap a highlighted decoration or doghouse to edit');
      return;
    }
    if (isStarterDoghouseSelected) {
      const snap = starterDoghouseSnapshot;
      let reverted = false;
      if (snap) {
        const cur = getStarterDoghouseTile();
        const curRot = normalizeDecorRotation(state.doghouseRotation);
        if (cur.gx !== snap.gx || cur.gy !== snap.gy || curRot !== snap.rotation) {
          reverted = true;
          const posChanged = cur.gx !== snap.gx || cur.gy !== snap.gy;
          state.doghousePos = { gx: snap.gx, gy: snap.gy };
          state.doghouseRotation = snap.rotation;
          dogs.forEach(d => {
            if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
            d.clearNavPath();
          });
          if (posChanged) {
            invalidateNavCache();
            nudgeEntitiesOutsideObstacles();
          }
        }
      }
      isStarterDoghouseSelected = false;
      starterDoghouseSnapshot = null;
      syncMoveDecorBanner(
        reverted
          ? 'Changes cancelled — tap any highlighted decoration'
          : 'Selection cleared — tap any highlighted decoration'
      );
      updateUI();
      if (reverted) saveGame();
      sfx.collect();
      return;
    }
    if (state.movingDecorIndex === null) {
      deselectMovingDecor('Tap a highlighted decoration or doghouse to edit');
      return;
    }
    const idx = state.movingDecorIndex;
    const dec = state.placedDecorations[idx];
    const snap = pickedDecorSnapshot && pickedDecorSnapshot.index === idx ? pickedDecorSnapshot : null;
    let reverted = false;
    if (dec && snap) {
      const posOrRotChanged = dec.gx !== snap.gx || dec.gy !== snap.gy || dec.rotation !== snap.rotation;
      const colorChanged = dec.color !== snap.color || (dec.type === 'doghouseManor' && snap.manorColor && state.manorColor !== snap.manorColor);
      if (posOrRotChanged || colorChanged) {
        reverted = true;
        dec.gx = snap.gx;
        dec.gy = snap.gy;
        dec.color = snap.color;
        dec.rotation = snap.rotation;
        if (dec.type === 'doghouseManor' && snap.manorColor) {
          state.manorColor = snap.manorColor;
        }
        if (posOrRotChanged && (dec.type === 'slide' || dec.type === 'doghouseManor')) {
          invalidateNavCache();
          dogs.forEach(d => {
            if (dec.type === 'slide') d.cancelSlide();
            if (dec.type === 'doghouseManor' && d.drinkTarget?.kind === 'bowl') d.cancelDrink();
            d.clearNavPath();
          });
          nudgeEntitiesOutsideObstacles();
        }
      }
    }
    pickedDecorSnapshot = null;
    state.movingDecorIndex = null;
    syncMoveDecorBanner(
      reverted
        ? 'Changes cancelled — tap any highlighted decoration'
        : 'Selection cleared — tap any highlighted decoration'
    );
    updateUI();
    if (reverted) saveGame();
    sfx.collect();
    syncOnboardingUI();
  }

  function startDecorMoveMode(): void {
    cancelDecorPlacement();
    stopTilePaintMode();
    state.isMovingDecor = true;
    state.movingDecorIndex = null;
    pickedDecorSnapshot = null;
    isStarterDoghouseSelected = false;
    starterDoghouseSnapshot = null;
    closeMenu();
    const banner = document.getElementById('moveDecorBanner');
    syncMoveDecorBanner();
    if (banner) banner.style.display = 'flex';
    canvas.classList.add('is-moving-decor');
    syncParkEditModeUI();
    parkPresetsUI?.syncTopButtonState();
    syncOnboardingUI();
    sfx.gather();
  }

  function rotateGrandDoghouseManorInPlace(): void {
    const manorDec = getPlacedManor();
    if (!manorDec) {
      sfx.thud();
      return;
    }
    const nextRot = normalizeDecorRotation((manorDec.rotation || 0) + 1);
    manorDec.rotation = nextRot;
    dogs.forEach(d => {
      if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
      d.clearNavPath();
    });
    const manorCenter = gridToScreen(manorDec.gx + 1.0, manorDec.gy + 1.0);
    addFloatingText(manorCenter.x, manorCenter.y - 60 * getScale(), `Manor rotated ${nextRot * 45}°!`, '#ffeaa7');
    sfx.gather();
    if (state.isMovingDecor) syncMoveDecorBanner();
    updateUI();
    saveGame();
  }

  function rotatePickedDecor(): void {
    if (!state.isMovingDecor) return;
    if (isStarterDoghouseSelected) {
      const nextRot = normalizeDecorRotation((state.doghouseRotation || 0) + 1);
      state.doghouseRotation = nextRot;
      dogs.forEach(d => {
        if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
        d.clearNavPath();
      });
      const dh = getStarterDoghouseTile();
      tileRipples.push({ gx: dh.gx, gy: dh.gy, age: 0, duration: 0.42, color: '#ffeaa7' });
      const center = getCenteredTilePos(dh.gx, dh.gy);
      addFloatingText(center.x, center.y - 32 * getScale(), `Rotated ${nextRot * 45}°!`, '#ffeaa7');
      sfx.gather();
      syncMoveDecorBanner(`Rotated Doghouse to ${nextRot * 45}°!`);
      updateUI();
      saveGame();
      return;
    }
    if (state.movingDecorIndex === null) return;
    const picked = state.placedDecorations[state.movingDecorIndex];
    if (!picked || !isRotatableDecor(picked.type)) return;

    if (picked.type === 'doghouseManor') {
      rotateGrandDoghouseManorInPlace();
      return;
    }

    const nextRot = normalizeDecorRotation((picked.rotation || 0) + 1);
    if (picked.type === 'slide') {
      const slideCandidates: Array<[number, number]> = [
        [picked.gx, picked.gy],
        [picked.gx - 1, picked.gy],
        [picked.gx, picked.gy - 1],
        [picked.gx - 1, picked.gy - 1],
        [picked.gx + 1, picked.gy],
        [picked.gx, picked.gy + 1]
      ];
      let check = resolvePlacementAnchor('slide', picked.gx, picked.gy, state.movingDecorIndex, nextRot);
      if (!check.ok) {
        for (let i = 1; i < slideCandidates.length; i++) {
          const [candGx, candGy] = slideCandidates[i];
          const attempt = resolvePlacementAnchor('slide', candGx, candGy, state.movingDecorIndex, nextRot);
          if (attempt.ok) {
            check = attempt;
            break;
          }
        }
      }
      if (!check.ok) {
        tileRipples.push({
          gx: picked.gx,
          gy: picked.gy,
          age: 0,
          duration: 0.45,
          color: '#ff7675'
        });
        syncMoveDecorBanner('Not enough room to rotate Dog Slide here!');
        sfx.thud();
        return;
      }
      picked.gx = check.gx;
      picked.gy = check.gy;
      picked.rotation = nextRot;
      invalidateNavCache();
      dogs.forEach(d => {
        d.cancelSlide();
        d.slideCooldown = Math.min(d.slideCooldown, 1.2);
        d.clearNavPath();
      });
      nudgeEntitiesOutsideObstacles();
      getDecorFootprint('slide', picked.gx, picked.gy, nextRot).forEach(t => {
        tileRipples.push({ gx: t.gx, gy: t.gy, age: 0, duration: 0.45, color: '#ffeaa7' });
      });
      const slideCenter = getCenteredTilePos(picked.gx, picked.gy);
      addFloatingText(slideCenter.x, slideCenter.y - 32 * getScale(), `Rotated ${nextRot * 45}°!`, '#ffeaa7');
      sfx.gather();
      syncMoveDecorBanner(`Rotated Dog Slide to ${nextRot * 45}°!`);
      updateUI();
      saveGame();
      return;
    }

    picked.rotation = nextRot;
    getDecorFootprint(picked.type, picked.gx, picked.gy, nextRot).forEach(t => {
      tileRipples.push({ gx: t.gx, gy: t.gy, age: 0, duration: 0.42, color: '#ffeaa7' });
    });
    const label = DECOR_LABELS[picked.type] || 'Decor';
    const center = getCenteredTilePos(picked.gx, picked.gy);
    addFloatingText(center.x, center.y - 28 * getScale(), `Rotated ${nextRot * 45}°!`, '#ffeaa7');
    sfx.gather();
    syncMoveDecorBanner(`Rotated ${label} to ${nextRot * 45}°!`);
    updateUI();
    saveGame();
  }

  function removePickedDecor(): void {
    if (!state.isMovingDecor || isStarterDoghouseSelected || state.movingDecorIndex === null) return;
    const removed = state.placedDecorations[state.movingDecorIndex];
    if (!removed) {
      deselectMovingDecor();
      return;
    }

    const footprint = getDecorFootprint(removed.type, removed.gx, removed.gy, removed.rotation);
    const tileScreen = getCenteredTilePos(removed.gx, removed.gy);
    const scale = getScale();

    state.placedDecorations.splice(state.movingDecorIndex, 1);
    state.movingDecorIndex = null;
    pickedDecorSnapshot = null;

    if (removed.type === 'doghouseManor') {
      // Ensure starter doghouse reappears on an open, dry tile (preferring the Manor's vacated footprint if needed)
      const gridSize = getGridSize();
      const curDh = getStarterDoghouseTile();
      const occ = getOccupiedTileMap(undefined, true);
      const curBlocked = occ.has(`${curDh.gx},${curDh.gy}`) || state.tileMap[`${curDh.gx},${curDh.gy}`] === 'water';
      if (curBlocked) {
        state.doghousePos = {
          gx: Math.min(gridSize - 1, removed.gx + 1),
          gy: Math.min(gridSize - 1, removed.gy + 1)
        };
      }
    }

    invalidateNavCache();

    dogs.forEach(d => {
      if (removed.type === 'slide') d.cancelSlide();
      if (
        removed.type === 'fountain' &&
        d.drinkTarget?.kind === 'fountain' &&
        d.drinkTarget.gx === removed.gx &&
        d.drinkTarget.gy === removed.gy
      ) {
        d.cancelDrink(true);
      }
      if (removed.type === 'doghouseManor' && d.drinkTarget?.kind === 'bowl') {
        d.cancelDrink();
      }
      d.clearNavPath();
    });
    if (removed.type === 'doghouseManor') {
      nudgeEntitiesOutsideObstacles();
    }
    state.packHappiness = Math.max(getCozyFloor(), Math.min(getPackHappinessCap(), state.packHappiness || getCozyFloor()));

    footprint.forEach(t => {
      tileRipples.push({
        gx: t.gx,
        gy: t.gy,
        age: 0,
        duration: 0.45,
        color: '#ff7675'
      });
    });

    const label = DECOR_LABELS[removed.type] || 'Decor';
    addFloatingText(tileScreen.x, tileScreen.y - 26 * scale, `Returned ${label}`, '#ffeaa7');
    sfx.collect();

    syncMoveDecorBanner(`Returned ${label} to inventory! Tap another decoration or Exit Edit.`);

    updateUI();
    saveGame();
    syncOnboardingUI();
  }

  function handleDecorMoveTapAt(rawGx: number, rawGy: number): void {
    const gridSize = getGridSize();
    const tx = clampTileIndex(rawGx);
    const ty = clampTileIndex(rawGy);

    if (
      state.movingDecorIndex !== null &&
      !state.placedDecorations[state.movingDecorIndex]
    ) {
      state.movingDecorIndex = null;
    }

    // Step 1: Pick a placed decoration or the Starter Doghouse to edit
    if (!isStarterDoghouseSelected && state.movingDecorIndex === null) {
      if (!hasGrandDoghousePlaced()) {
        const dh = getStarterDoghouseTile();
        if (tx === dh.gx && ty === dh.gy) {
          isStarterDoghouseSelected = true;
          starterDoghouseSnapshot = {
            gx: dh.gx,
            gy: dh.gy,
            rotation: normalizeDecorRotation(state.doghouseRotation)
          };
          tileRipples.push({
            gx: dh.gx,
            gy: dh.gy,
            age: 0,
            duration: 0.45,
            color: '#ffeaa7'
          });
          syncMoveDecorBanner();
          syncOnboardingUI();
          sfx.collect();
          return;
        }
      }

      const decorIdx = state.placedDecorations.findIndex(dec =>
        getDecorFootprint(dec.type, dec.gx, dec.gy, dec.rotation).some(t => t.gx === tx && t.gy === ty)
      );

      if (decorIdx === -1) {
        tileRipples.push({
          gx: tx,
          gy: ty,
          age: 0,
          duration: 0.38,
          color: 'rgba(255, 118, 117, 0.7)'
        });
        syncMoveDecorBanner('Tap a highlighted decoration or doghouse to edit');
        sfx.thud();
        return;
      }

      const picked = state.placedDecorations[decorIdx];
      state.movingDecorIndex = decorIdx;
      pickedDecorSnapshot = {
        index: decorIdx,
        gx: picked.gx,
        gy: picked.gy,
        color: picked.color,
        rotation: picked.rotation,
        manorColor: picked.type === 'doghouseManor' ? (state.manorColor || 'classic') : undefined
      };
      getDecorFootprint(picked.type, picked.gx, picked.gy, picked.rotation).forEach(t => {
        tileRipples.push({
          gx: t.gx,
          gy: t.gy,
          age: 0,
          duration: 0.45,
          color: '#ffeaa7'
        });
      });
      syncMoveDecorBanner();
      syncOnboardingUI();
      sfx.collect();
      return;
    }

    // Step 2a: Move the Starter Doghouse to an open dry tile (or tap its current spot to deselect)
    if (isStarterDoghouseSelected) {
      const dh = getStarterDoghouseTile();
      if (rawGx < 0 || rawGx >= gridSize || rawGy < 0 || rawGy >= gridSize) {
        tileRipples.push({ gx: tx, gy: ty, age: 0, duration: 0.45, color: '#ff7675' });
        syncMoveDecorBanner('Tap a tile inside your park!');
        sfx.thud();
        return;
      }
      if (tx === dh.gx && ty === dh.gy) {
        deselectMovingDecor('Selection cleared — tap any highlighted decoration');
        sfx.collect();
        return;
      }
      const occupied = getOccupiedTileMap(undefined, true);
      if (occupied.has(`${tx},${ty}`)) {
        tileRipples.push({ gx: tx, gy: ty, age: 0, duration: 0.45, color: '#ff7675' });
        syncMoveDecorBanner('That tile is occupied — tap an open tile!');
        sfx.thud();
        return;
      }
      if (state.tileMap[`${tx},${ty}`] === 'water') {
        tileRipples.push({ gx: tx, gy: ty, age: 0, duration: 0.45, color: '#ff7675' });
        syncMoveDecorBanner("Can't place Doghouse on water — paint it back to grass first!");
        sfx.thud();
        return;
      }

      state.doghousePos = { gx: tx, gy: ty };
      invalidateNavCache();
      dogs.forEach(d => {
        if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
        if (d.swimTarget && d.swimTarget.tileGx === tx && d.swimTarget.tileGy === ty) {
          d.cancelSwim();
        }
        d.clearNavPath();
      });
      nudgeEntitiesOutsideObstacles();

      tileRipples.push({ gx: tx, gy: ty, age: 0, duration: 0.5, color: '#ffeaa7' });
      const targetScreen = getCenteredTilePos(tx, ty);
      addFloatingText(targetScreen.x, targetScreen.y - 28 * getScale(), 'Moved Doghouse!', '#ffeaa7');
      sfx.gather();

      isStarterDoghouseSelected = false;
      starterDoghouseSnapshot = null;
      syncMoveDecorBanner('Moved Doghouse! Tap another decoration or Exit Edit.');
      updateUI();
      saveGame();
      notifyOnboarding('move_decor');
      syncOnboardingUI();
      return;
    }

    // Step 2b: Move the selected decoration (including Grand Doghouse Manor) to an open dry area
    const movingIdx = state.movingDecorIndex!;
    const movingDec = state.placedDecorations[movingIdx];

    const check = resolvePlacementAnchor(
      movingDec.type,
      rawGx,
      rawGy,
      movingIdx,
      movingDec.rotation,
      movingDec.color
    );
    if (!check.ok) {
      tileRipples.push({
        gx: check.gx,
        gy: check.gy,
        age: 0,
        duration: 0.45,
        color: '#ff7675'
      });
      syncMoveDecorBanner(check.reason);
      sfx.thud();
      return;
    }

    if (check.gx === movingDec.gx && check.gy === movingDec.gy) {
      deselectMovingDecor('Selection cleared — tap any highlighted decoration');
      sfx.collect();
      return;
    }

    const oldGx = movingDec.gx;
    const oldGy = movingDec.gy;
    movingDec.gx = check.gx;
    movingDec.gy = check.gy;
    if (movingDec.type === 'doghouseManor') {
      state.doghousePos = {
        gx: Math.min(gridSize - 1, check.gx + 1),
        gy: Math.min(gridSize - 1, check.gy + 1)
      };
    }
    invalidateNavCache();

    const newFootprint = getDecorFootprint(movingDec.type, check.gx, check.gy, movingDec.rotation);
    dogs.forEach(d => {
      if (movingDec.type === 'slide') {
        d.cancelSlide();
        d.slideCooldown = Math.min(d.slideCooldown, 1.2);
      }
      if (movingDec.type === 'doghouseManor' && d.drinkTarget?.kind === 'bowl') {
        d.cancelDrink();
      }
      if (
        movingDec.type === 'fountain' &&
        d.drinkTarget?.kind === 'fountain' &&
        d.drinkTarget.gx === oldGx &&
        d.drinkTarget.gy === oldGy
      ) {
        d.cancelDrink(true);
      }
      if (d.swimTarget && newFootprint.some(ft => ft.gx === d.swimTarget?.tileGx && ft.gy === d.swimTarget?.tileGy)) {
        d.cancelSwim();
      }
      d.clearNavPath();
    });
    nudgeEntitiesOutsideObstacles();
    if (movingDec.type === 'parkSign') {
      parkSignBounce = 1.0;
    }

    newFootprint.forEach(t => {
      tileRipples.push({
        gx: t.gx,
        gy: t.gy,
        age: 0,
        duration: 0.5,
        color: '#ffeaa7'
      });
    });

    const label = DECOR_LABELS[movingDec.type] || 'Decor';
    const targetScreen = movingDec.type === 'doghouseManor'
      ? gridToScreen(check.gx + 1.0, check.gy + 1.0)
      : getCenteredTilePos(check.gx, check.gy);
    addFloatingText(targetScreen.x, targetScreen.y - 28 * getScale(), `Moved ${label}!`, '#ffeaa7');
    sfx.gather();

    state.movingDecorIndex = null;
    pickedDecorSnapshot = null;
    syncMoveDecorBanner(`Moved ${label}! Tap another decoration or Exit Edit.`);
    updateUI();
    saveGame();
    notifyOnboarding('move_decor');
    syncOnboardingUI();
  }

  let tilePaintHintTimeout: ReturnType<typeof setTimeout> | null = null;
  function showTilePaintHint(message: string | null): void {
    const hintEl = document.getElementById('tilePaintHint');
    if (tilePaintHintTimeout !== null) {
      clearTimeout(tilePaintHintTimeout);
      tilePaintHintTimeout = null;
    }
    if (!hintEl) return;
    if (!message) {
      hintEl.style.display = 'none';
      hintEl.textContent = '';
      return;
    }
    hintEl.textContent = message;
    hintEl.style.display = 'block';
    tilePaintHintTimeout = setTimeout(() => {
      hintEl.style.display = 'none';
      tilePaintHintTimeout = null;
    }, 2800);
  }

  function refreshTilePaintBar(): void {
    const brushBtns = document.querySelectorAll<HTMLButtonElement>('.tile-brush-btn');
    brushBtns.forEach(btn => {
      const brush = btn.dataset.tileBrush as TileStyle | undefined;
      if (!brush) return;
      const isUnlocked = brush === 'grass' || Boolean(state.unlockedTiles?.[brush]);
      btn.style.display = isUnlocked ? 'inline-flex' : 'none';
      btn.classList.toggle('active', state.activeTileBrush === brush);
    });
    const waterCountEl = document.getElementById('tilePaintWaterCount');
    if (waterCountEl) {
      const showWaterCount = state.activeTileBrush === 'water' && Boolean(state.unlockedTiles?.water);
      if (showWaterCount) {
        const cur = getWaterTileCount();
        const max = getMaxWaterTiles();
        waterCountEl.textContent = `${cur}/${max}`;
        waterCountEl.classList.toggle('at-limit', cur >= max);
        waterCountEl.style.display = 'inline-flex';
      } else {
        waterCountEl.style.display = 'none';
      }
    }
  }

  function stopTilePaintMode(): void {
    state.isPaintingTiles = false;
    const paintBar = document.getElementById('tilePaintBar');
    if (paintBar) paintBar.style.display = 'none';
    showTilePaintHint(null);
    canvas.classList.remove('is-painting-tiles');
    syncParkEditModeUI();
  }

  function startTilePaintMode(brush: TileStyle): void {
    cancelDecorPlacement();
    stopDecorMoveMode();
    state.isPaintingTiles = true;
    state.activeTileBrush = brush;
    closeMenu();
    showTilePaintHint(null);
    refreshTilePaintBar();
    const paintBar = document.getElementById('tilePaintBar');
    if (paintBar) paintBar.style.display = 'flex';
    canvas.classList.add('is-painting-tiles');
    syncParkEditModeUI();
    sfx.gather();
  }

  document.getElementById('btnCancelPlacement')?.addEventListener('click', () => {
    initAudio();
    cancelDecorPlacement();
  });

  document.getElementById('btnRotatePlacement')?.addEventListener('click', () => {
    initAudio();
    if (!state.isPlacingDecor || !state.activeDecorType || !isRotatableDecor(state.activeDecorType)) return;
    state.placementRotation = normalizeDecorRotation((state.placementRotation || 0) + 1);
    syncPlacementBannerControls();
    sfx.collect();
  });

  document.getElementById('btnRemovePickedDecor')?.addEventListener('click', () => {
    initAudio();
    removePickedDecor();
  });

  document.getElementById('btnRotatePickedDecor')?.addEventListener('click', () => {
    initAudio();
    rotatePickedDecor();
  });

  document.getElementById('btnConfirmMovePick')?.addEventListener('click', () => {
    initAudio();
    confirmPickedDecorChanges();
  });

  document.getElementById('btnCancelMovePick')?.addEventListener('click', () => {
    initAudio();
    cancelPickedDecorChanges();
  });

  document.getElementById('btnDoneMoveDecor')?.addEventListener('click', () => {
    initAudio();
    stopDecorMoveMode();
    sfx.collect();
  });

  parkPresetsUI = createParkPresetsUI({
    getState: () => state,
    sfx,
    initAudio,
    getGridSize,
    getCurrentWeather,
    getStarterDoghouseTile,
    getDecorFootprint,
    getWaterBowlTileForLayout,
    isOuterEdgeTile: (gx, gy, gridSize) => nav.isOuterEdgeTile(gx, gy, gridSize),
    onBeforeLayoutMutate: () => {
      if (state.movingDecorIndex !== null || isStarterDoghouseSelected) {
        deselectMovingDecor();
      }
    },
    onAfterLayoutApplied: () => {
      invalidateNavCache();
      rebuildTileDetails();
      dogs.forEach(d => {
        d.cancelSlide();
        if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
        d.clearNavPath();
      });
      nudgeEntitiesOutsideObstacles();
      if (state.isMovingDecor) {
        syncMoveDecorBanner();
      }
      refreshParkScoreHUD(Date.now(), false);
      refreshGoalBadges();
    },
    resetPhantomScroll,
    resize,
    scheduleResize,
    saveGame,
    updateUI
  });

  document.getElementById('btnMoveDecorTop')?.addEventListener('click', () => {
    initAudio();
    startDecorMoveMode();
  });

  document.getElementById('btnDecorPresetsTop')?.addEventListener('click', () => {
    initAudio();
    startDecorMoveMode();
    parkPresetsUI?.open();
  });

  document.getElementById('btnDoneTilePaint')?.addEventListener('click', () => {
    initAudio();
    stopTilePaintMode();
    sfx.collect();
  });

  document.querySelectorAll<HTMLButtonElement>('.tile-brush-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const brush = btn.dataset.tileBrush as TileStyle | undefined;
      if (!brush) return;
      if (brush !== 'grass' && !state.unlockedTiles?.[brush]) return;
      state.activeTileBrush = brush;
      showTilePaintHint(null);
      refreshTilePaintBar();
      sfx.collect();
    });
  });

  // Decor Sub-Tab Switcher (Park Decor | Ground Tiles) — scoped strictly to #tab-decor so Roster subtabs are never affected
  const decorSubtabBtns = document.querySelectorAll<HTMLButtonElement>('#tab-decor [data-decor-subtab]');
  const decorSubtabPanels = document.querySelectorAll<HTMLElement>('#tab-decor .decor-subtab-panel');
  decorSubtabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const targetId = btn.dataset.decorSubtab;
      if (!targetId) return;
      decorSubtabBtns.forEach(b => {
        const isActive = b === btn;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      decorSubtabPanels.forEach(panel => {
        panel.classList.toggle('active', panel.id === targetId);
      });
    });
  });

  function buildDecorColorPickers(): void {
    document.querySelectorAll<HTMLElement>('[data-decor-color-picker]').forEach(row => {
      const type = row.dataset.decorColorPicker as DecorType | undefined;
      if (!type || !(type in DECOR_CONFIG)) return;
      const variants = getDecorColorVariants(type);
      if (variants.length <= 1) {
        row.style.display = 'none';
        return;
      }
      row.innerHTML = '';
      const labelSpan = document.createElement('span');
      labelSpan.className = 'mushroom-color-label';
      labelSpan.innerHTML = `Color: <strong data-decor-color-name="${type}"></strong>`;
      row.appendChild(labelSpan);

      const swatchesWrap = document.createElement('div');
      swatchesWrap.className = 'mushroom-color-swatches';
      variants.forEach(variant => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mushroom-color-btn';
        btn.dataset.decorColorType = type;
        btn.dataset.decorColorId = variant.id;
        btn.style.background = variant.swatchBg;
        btn.title = variant.label;
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-label', variant.label);
        btn.addEventListener('click', () => {
          initAudio();
          setSelectedDecorColor(type, variant.id);
          syncDecorColorUI();
          sfx.collect();
          saveGame();
        });
        swatchesWrap.appendChild(btn);
      });
      row.appendChild(swatchesWrap);
    });
  }

  const DECOR_SHOP_ART_IDS: Record<DecorType, ShopArtId> = {
    parkSign: 'decorParkSign',
    steppingPath: 'decorSteppingPath',
    fence: 'decorFence',
    flowers: 'decorFlowers',
    mushrooms: 'decorMushrooms',
    hydrant: 'decorHydrant',
    tree: 'decorTree',
    pineTree: 'decorPineTree',
    lamp: 'decorLamp',
    campfire: 'decorCampfire',
    windmill: 'decorWindmill',
    fountain: 'decorFountain',
    slide: 'decorSlide',
    gazebo: 'decorGazebo',
    goldenHydrant: 'decorGoldenHydrant',
    doghouseManor: 'decorDoghouseManor'
  };

  function syncDecorShopThumb(type: DecorType): void {
    const pineLightsOn = Boolean(state.doghouseChristmasLightsUnlocked && state.pineTreeChristmasLightsOn);
    const artId: ShopArtId = type === 'pineTree'
      ? (pineLightsOn ? 'decorPineTreeLit' : 'decorPineTree')
      : DECOR_SHOP_ART_IDS[type];
    const thumbEl = type === 'pineTree'
      ? document.getElementById('thumbDecorPineTree')
      : document.querySelector<HTMLElement>(`.shop-art-thumb[data-pp-shop-art="${artId}"]`);
    if (!thumbEl) return;

    const activeColor = getSelectedDecorColor(type);
    const renderKey = `${artId}:${activeColor}`;
    if (thumbEl.dataset.ppShopArtKey === renderKey) return;
    thumbEl.dataset.ppShopArtKey = renderKey;
    if (type === 'pineTree') {
      thumbEl.dataset.ppShopArt = artId;
    }

    const url = getShopArtDataUrl(artId, activeColor);
    const existingImg = thumbEl.querySelector<HTMLImageElement>('img.shop-art-img');
    if (existingImg) {
      if (existingImg.src !== url) existingImg.src = url;
    } else {
      thumbEl.innerHTML = `<img class="shop-art-img" src="${url}" alt="" />`;
    }
  }

  function syncDecorColorUI(): void {
    DECOR_TYPES.forEach(type => {
      syncDecorShopThumb(type);
      if (type === 'doghouseManor') return;
      const activeId = getSelectedDecorColor(type);
      const resolved = resolveDecorColorVariant(type, activeId);
      const nameEl = document.querySelector<HTMLElement>(`[data-decor-color-name="${type}"]`);
      if (nameEl) nameEl.textContent = resolved.label;
      document
        .querySelectorAll<HTMLButtonElement>(`[data-decor-color-type="${type}"]`)
        .forEach(btn => {
          const isSelected = btn.dataset.decorColorId === resolved.id;
          btn.classList.toggle('is-active', isSelected);
          btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
        });
    });

    if (state.isPlacingDecor && state.activeDecorType) {
      syncPlacementBannerControls();
    }
  }

  buildDecorColorPickers();

  function startDecorPlacement(type: DecorType, message: string): void {
    stopTilePaintMode();
    stopDecorMoveMode();
    state.isPlacingDecor = true;
    state.activeDecorType = type;
    state.placementRotation = 0;
    closeMenu();
    const banner = document.getElementById('placementBanner');
    const bannerText = document.getElementById('placementBannerText');
    if (bannerText) bannerText.textContent = message;
    syncPlacementBannerControls();
    if (banner) banner.style.display = 'flex';
    syncParkEditModeUI();
    sfx.gather();
  }

  function placeGrandDoghouseManor(): void {
    const cfg = DECOR_CONFIG.doghouseManor;
    const placedCount = state.placedDecorations.filter(d => d.type === 'doghouseManor').length;
    const available = (state.decorInventory.doghouseManor || 0) - placedCount;
    if (available <= 0 || placedCount >= cfg.max) return;

    // Anchor the 2x2 Manor around the starter doghouse's current location (defaults to 0,0 when doghouse is at 1,1)
    const gridSize = getGridSize();
    const dh = getStarterDoghouseTile();
    const anchor = {
      gx: Math.max(0, Math.min(gridSize - 2, dh.gx - 1)),
      gy: Math.max(0, Math.min(gridSize - 2, dh.gy - 1))
    };
    const manorTiles = getDecorFootprint('doghouseManor', anchor.gx, anchor.gy);

    // Automatically return any placed decor overlapping the 2x2 Manor footprint to inventory
    const keptDecor: PlacedDecor[] = [];
    let returnedCount = 0;
    let removedSlide = false;
    let removedFountain = false;
    state.placedDecorations.forEach(dec => {
      const footprint = getDecorFootprint(dec.type, dec.gx, dec.gy, dec.rotation);
      const overlapsManor = footprint.some(t => isGrandDoghouseTile(t.gx, t.gy, anchor));
      if (overlapsManor) {
        returnedCount += 1;
        if (dec.type === 'slide') removedSlide = true;
        if (dec.type === 'fountain') removedFountain = true;
      } else {
        keptDecor.push(dec);
      }
    });

    keptDecor.push({
      type: 'doghouseManor',
      gx: anchor.gx,
      gy: anchor.gy,
      rotation: normalizeDecorRotation(state.doghouseRotation)
    });
    state.placedDecorations = keptDecor;
    manorTiles.forEach(t => {
      if (state.tileMap[`${t.gx},${t.gy}`] === 'water') {
        delete state.tileMap[`${t.gx},${t.gy}`];
      }
    });
    invalidateNavCache();

    // Safely release any pups sliding/drinking/swimming on evicted decor or standing inside the new 2x2 manor footprint
    dogs.forEach(d => {
      if (removedSlide) d.cancelSlide();
      if (removedFountain) d.cancelDrink(true);
      if (d.swimTarget && isGrandDoghouseTile(d.swimTarget.tileGx, d.swimTarget.tileGy, anchor)) {
        d.cancelSwim();
      }
      if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
      if (isInsideDoghouseObstacle(d.gx, d.gy)) {
        const safe = pushOutsideAllObstacles(
          Math.min(gridSize - 0.5, anchor.gx + 2.15) + Math.random() * 0.25,
          Math.min(gridSize - 0.5, anchor.gy + 2.15) + Math.random() * 0.25,
          0.08
        );
        d.gx = safe.gx;
        d.gy = safe.gy;
        d.targetGx = d.gx;
        d.targetGy = d.gy;
        d.clearNavPath();
        if (d.state === 'SLEEP' || d.state === 'LAY' || d.state === 'SIT') {
          if (d.state === 'SLEEP') {
            d.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * (DAY_SLEEP_COOLDOWN_MAX_SEC - DAY_SLEEP_COOLDOWN_MIN_SEC);
          }
          d.isNightSleep = false;
          d.nightSleepUntilMs = 0;
          d.state = 'IDLE';
          d.timer = 0.8;
        }
      } else if (isPointBlockedByObstacle(d.targetGx, d.targetGy, 0.04)) {
        const safeTarget = pushOutsideAllObstacles(d.targetGx, d.targetGy, 0.08);
        d.setWalkTarget(safeTarget.gx, safeTarget.gy);
      } else {
        d.clearNavPath();
      }
    });

    nudgeEntitiesOutsideObstacles();

    closeMenu();
    addPackHappiness(8);
    sfx.shiny();

    const manorCenter = gridToScreen(anchor.gx + 1.0, anchor.gy + 1.0);
    const s = getScale();
    particles.push({
      x: manorCenter.x,
      y: manorCenter.y - 12 * s,
      vx: 0,
      vy: 0,
      life: 0.85,
      maxLife: 0.85,
      color: '#ffeaa7',
      size: 6,
      isRing: true
    });
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.2;
      const spd = 28 + Math.random() * 44;
      particles.push({
        x: manorCenter.x,
        y: manorCenter.y - 18 * s,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 26,
        life: 0.75 + Math.random() * 0.4,
        maxLife: 1.15,
        color: i % 3 === 0 ? '#ffeaa7' : (i % 2 === 0 ? '#74b9ff' : '#ffffff'),
        size: 2.5 + Math.random() * 2.2
      });
    }

    const bannerMsg = returnedCount > 0
      ? `Grand Doghouse Built! (${returnedCount} decor returned to inventory)`
      : 'Grand Doghouse Manor Built!';
    addFloatingText(manorCenter.x, manorCenter.y - 68 * s, bannerMsg, '#ffeaa7');

    updateUI();
    saveGame();
  }

  DECOR_TYPES.forEach(type => {
    const cfg = DECOR_CONFIG[type];
    document.getElementById(cfg.buyBtnId)?.addEventListener('click', () => {
      initAudio();
      const currentOwned = state.decorInventory[type] || 0;
      if (state.magicBones >= cfg.cost && currentOwned < cfg.max) {
        state.magicBones -= cfg.cost;
        state.decorInventory[type] = currentOwned + 1;
        sfx.upgrade();
        updateUI();
        saveGame();
        notifyOnboarding('buy_decor');
      }
    });

    document.getElementById(cfg.placeBtnId)?.addEventListener('click', () => {
      initAudio();
      const placedCount = state.placedDecorations.filter(d => d.type === type).length;
      const available = (state.decorInventory[type] || 0) - placedCount;
      if (available <= 0 || placedCount >= cfg.max) return;
      if (type === 'doghouseManor') {
        placeGrandDoghouseManor();
        return;
      }
      startDecorPlacement(type, cfg.placePrompt);
    });
  });

  document.getElementById('btnDoghouseLights')?.addEventListener('click', () => {
    initAudio();
    const manor = getPlacedManor();
    const dh = getStarterDoghouseTile();
    const housePos = manor
      ? gridToScreen(manor.gx + 1.0, manor.gy + 1.0)
      : getCenteredTilePos(dh.gx, dh.gy);
    const scale = getScale();

    if (!state.doghouseChristmasLightsUnlocked) {
      if (state.magicBones < DOGHOUSE_LIGHTS_COST) {
        sfx.thud();
        return;
      }
      state.magicBones -= DOGHOUSE_LIGHTS_COST;
      state.doghouseChristmasLightsUnlocked = true;
      state.doghouseChristmasLightsOn = true;
      sfx.upgrade();
      addFloatingText(housePos.x, housePos.y - 44 * scale, 'Christmas Lights Unlocked!', '#ffeaa7');
      const lightColors = ['#ff5252', '#ffd93d', '#2ecc71', '#48dbfb'];
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.25;
        const spd = 22 + Math.random() * 28;
        particles.push({
          x: housePos.x + (Math.random() - 0.5) * 26 * scale,
          y: housePos.y - (24 + Math.random() * 14) * scale,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 22,
          life: 0.7 + Math.random() * 0.3,
          maxLife: 1.0,
          color: lightColors[i % lightColors.length],
          size: 3.0
        });
      }
      updateUI();
      saveGame();
      return;
    }

    state.doghouseChristmasLightsOn = !state.doghouseChristmasLightsOn;
    if (state.doghouseChristmasLightsOn) {
      sfx.gather();
      addFloatingText(housePos.x, housePos.y - 44 * scale, 'Christmas Lights On!', '#ffeaa7');
    } else {
      sfx.collect();
      addFloatingText(housePos.x, housePos.y - 44 * scale, 'Christmas Lights Off', '#cbd5e1');
    }
    updateUI();
    saveGame();
  });

  document.getElementById('btnPineTreeLights')?.addEventListener('click', () => {
    initAudio();
    if (!state.doghouseChristmasLightsUnlocked) return;
    state.pineTreeChristmasLightsOn = !state.pineTreeChristmasLightsOn;
    const placedPines = state.placedDecorations.filter(d => d.type === 'pineTree');
    const scale = getScale();

    if (state.pineTreeChristmasLightsOn) {
      sfx.gather();
      const lightColors = ['#ff5252', '#ffd93d', '#2ecc71', '#48dbfb'];
      if (placedPines.length > 0) {
        const firstPos = getCenteredTilePos(placedPines[0].gx, placedPines[0].gy);
        addFloatingText(firstPos.x, firstPos.y - 48 * scale, 'Pine Lights On!', '#ffeaa7');
        placedPines.forEach(pine => {
          const pPos = getCenteredTilePos(pine.gx, pine.gy);
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.3;
            const spd = 16 + Math.random() * 22;
            particles.push({
              x: pPos.x + (Math.random() - 0.5) * 18 * scale,
              y: pPos.y - (18 + Math.random() * 26) * scale,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 16,
              life: 0.65 + Math.random() * 0.25,
              maxLife: 0.9,
              color: lightColors[i % lightColors.length],
              size: 2.6
            });
          }
        });
      } else {
        const centerPos = gridToScreen(getGridSize() * 0.5, getGridSize() * 0.5);
        addFloatingText(centerPos.x, centerPos.y - 30 * scale, 'Pine Lights On!', '#ffeaa7');
      }
    } else {
      sfx.collect();
      if (placedPines.length > 0) {
        const firstPos = getCenteredTilePos(placedPines[0].gx, placedPines[0].gy);
        addFloatingText(firstPos.x, firstPos.y - 48 * scale, 'Pine Lights Off', '#cbd5e1');
      }
    }
    updateUI();
    saveGame();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-manor-color]').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const colorId = btn.dataset.manorColor as ManorColorId | undefined;
      if (!colorId || !(colorId in MANOR_COLOR_PALETTES)) return;
      const hasManor = hasGrandDoghousePlaced() || (state.decorInventory.doghouseManor || 0) > 0;
      if (!hasManor) return;

      const unlocked = state.unlockedManorColors || createDefaultUnlockedManorColors();
      MANOR_COLOR_UPGRADES.forEach(cid => {
        unlocked[cid] = true;
      });
      state.unlockedManorColors = unlocked;

      if (state.manorColor === colorId) return;
      state.manorColor = colorId;
      state.everAppliedManorColor = true;
      sfx.collect();

      const placedManorForColor = getPlacedManor();
      if (placedManorForColor) {
        const palette = MANOR_COLOR_PALETTES[colorId];
        const manorCenter = gridToScreen(placedManorForColor.gx + 1.0, placedManorForColor.gy + 1.0);
        const s = getScale();
        for (let i = 0; i < 10; i++) {
          const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.2;
          const spd = 20 + Math.random() * 32;
          particles.push({
            x: manorCenter.x,
            y: manorCenter.y - 24 * s,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 18,
            life: 0.55 + Math.random() * 0.3,
            maxLife: 0.85,
            color: i % 2 === 0 ? palette.sparkleColor : '#ffeaa7',
            size: 2.2 + Math.random() * 1.6
          });
        }
        addFloatingText(manorCenter.x, manorCenter.y - 64 * s, `${palette.name} Manor!`, '#ffeaa7');
      }
      updateUI();
      refreshGoalBadges();
      saveGame();
    });
  });

  function ensureCurrentManorOfferings(nowMs: number = Date.now()): number {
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

  CUSTOM_TILE_STYLES.forEach(style => {
    const cfg = CUSTOM_TILE_CONFIG[style];
    document.getElementById(cfg.btnId)?.addEventListener('click', () => {
      initAudio();
      if (state.unlockedTiles[style]) {
        startTilePaintMode(style);
        return;
      }
      if (state.magicBones >= cfg.cost) {
        state.magicBones -= cfg.cost;
        state.unlockedTiles[style] = true;
        sfx.upgrade();
        updateUI();
        saveGame();
      }
    });
  });

  document.getElementById('btnTileGrass')?.addEventListener('click', () => {
    initAudio();
    startTilePaintMode('grass');
  });

  const expansionCutsceneOverlayEl = document.getElementById('expansionCutsceneOverlay');
  const cutsceneStarCrestEl = document.getElementById('cutsceneStarCrest');
  const cutsceneEyebrowEl = document.getElementById('cutsceneEyebrow');
  const cutsceneTitleEl = document.getElementById('cutsceneTitle');
  const cutsceneBenefitsEl = document.getElementById('cutsceneBenefits');
  const cutsceneCaptionEl = document.getElementById('cutsceneCaption');
  const btnSkipCutsceneEl = document.getElementById('btnSkipCutscene');

  const expansionCutsceneCallbacks: ExpansionCutsceneCallbacks = {
    onTileStart: tile => {
      const pos = getCenteredTilePos(tile.gx, tile.gy);
      // Play one rising pentatonic chime per symmetric pair (gx === 7 covers every waveIndex 0..7)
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

      // Joyful pack celebration: hops, floating hearts, staggered barks, and excited sprints onto new turf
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
            if (!dogs.includes(dog)) return;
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
      cutsceneShakeX = 0;
      cutsceneShakeY = 0;
      document.body.classList.remove('is-cutscene-active');
      if (expansionCutsceneOverlayEl) {
        expansionCutsceneOverlayEl.classList.remove('is-active', 'is-celebrating', 'is-outro', 'is-prestige-mode');
        expansionCutsceneOverlayEl.setAttribute('aria-hidden', 'true');
      }
      state.cameraAngle = cameraAngle;
      state.zoomLevel = userZoom;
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
            if (!dogs.includes(dog)) return;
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
      const commitFn = pendingPrestigeCommit;
      pendingPrestigeCommit = null;
      if (commitFn) {
        commitFn();
      }
      cutsceneShakeX = 0;
      cutsceneShakeY = 0;
      document.body.classList.remove('is-cutscene-active');
      if (expansionCutsceneOverlayEl) {
        expansionCutsceneOverlayEl.classList.remove('is-active', 'is-celebrating', 'is-outro', 'is-prestige-mode');
        expansionCutsceneOverlayEl.setAttribute('aria-hidden', 'true');
      }
      state.cameraAngle = cameraAngle;
      state.zoomLevel = userZoom;
      updateUI();
      requestSave();
    }
  };

  function skipActiveCutscene(): void {
    if (expansionCutscene.isActive()) {
      sfx.uiClick();
      cameraAngle = 0;
      userZoom = 1;
      expansionCutscene.skip(expansionCutsceneCallbacks);
      return;
    }
    if (prestigeCutscene.isActive()) {
      sfx.uiClick();
      cameraAngle = 0;
      userZoom = 1;
      prestigeCutscene.skip(prestigeCutsceneCallbacks);
    }
  }

  function startParkExpansionCutscene(isReplay: boolean): void {
    if (isAnyCutsceneActive()) return;
    closeMenu();
    closeWeatherPopover();
    closeMoodPopover();
    closeParkScorePopover();
    cancelDecorPlacement();
    stopDecorMoveMode();
    stopTilePaintMode();
    resetCanvasGestureState(true);
    cameraVelocity = 0;

    // On replays, gently pull any pups currently standing on the outer rim slightly inward before the tiles rise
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
      startAngle: cameraAngle,
      startZoom: userZoom,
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
    closeMenu();
    closeWeatherPopover();
    closeMoodPopover();
    closeParkScorePopover();
    cancelDecorPlacement();
    stopDecorMoveMode();
    stopTilePaintMode();
    resetCanvasGestureState(true);
    cameraVelocity = 0;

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
      startAngle: cameraAngle,
      startZoom: userZoom,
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

  // Guarantee a live Prestige commits & saves if the player closes/refreshes mid-cutscene
  const flushPendingPrestigeOnLeave = (): void => {
    const commitFn = pendingPrestigeCommit;
    pendingPrestigeCommit = null;
    if (commitFn) {
      commitFn();
    }
  };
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

  document.getElementById('btnExpandPark')?.addEventListener('click', () => {
    initAudio();
    if (state.parkExpanded) {
      startParkExpansionCutscene(true);
      return;
    }
    if (state.bones < PARK_EXPANSION_BONE_COST || state.magicBones < PARK_EXPANSION_MAGIC_COST) {
      sfx.thud();
      return;
    }

    spendRegularBones(PARK_EXPANSION_BONE_COST);
    state.magicBones = Math.max(0, state.magicBones - PARK_EXPANSION_MAGIC_COST);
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

  const clearTilesConfirmModal = document.getElementById('clearTilesConfirmModal');
  document.getElementById('btnClearTiles')?.addEventListener('click', () => {
    initAudio();
    if (Object.keys(state.tileMap || {}).length === 0) return;
    if (clearTilesConfirmModal) clearTilesConfirmModal.style.display = 'flex';
  });

  document.getElementById('btnCancelClearTiles')?.addEventListener('click', () => {
    initAudio();
    if (clearTilesConfirmModal) clearTilesConfirmModal.style.display = 'none';
  });

  document.getElementById('btnConfirmClearTiles')?.addEventListener('click', () => {
    initAudio();
    state.tileMap = {};
    dogs.forEach(d => d.cancelSwim());
    sfx.thud();
    if (clearTilesConfirmModal) clearTilesConfirmModal.style.display = 'none';
    updateUI();
    saveGame();
  });

  clearTilesConfirmModal?.addEventListener('click', (e) => {
    if (e.target === clearTilesConfirmModal) clearTilesConfirmModal.style.display = 'none';
  });

  const introAndSettings = createIntroAndSettingsUI({
    getState: () => state,
    getMasterMuted: () => masterMuted,
    setMasterMuted: (muted: boolean) => {
      masterMuted = muted;
    },
    audioEngine,
    sfx,
    initAudio,
    bindReliableCloseButton,
    buildShuffledNamePool,
    rollStarterShiny,
    createRosterEntry,
    syncBreedCountsFromRoster,
    rebuildCanvasDogsFromRoster,
    updateUI: () => updateUI(),
    renderRosterTab: () => renderRosterTab(),
    refreshGoalBadges: () => refreshGoalBadges(),
    saveGame,
    saveGameAt,
    resetPhantomScroll,
    scheduleResize,
    resize,
    showParkArrivalBanner,
    scheduleParkArrivalBanner,
    flushPendingArrivalBanner,
    markPendingArrivalBanner,
    syncOnboardingUI,
    getOnboardingUI: () => onboardingUI
  });

  const {
    introModal,
    helpModal,
    resetConfirmModal,
    settingsParkNameInput,
    getCurrentIntroStep,
    isEditingSettingsParkName,
    syncTextScaleButtons,
    applyTextScale,
    getActiveParkName,
    showIntroStep,
    openHelpModal,
    closeHelpModal,
    openIntroModal,
    commitIntroSelectionAndOpenGuide
  } = introAndSettings;

  function performReset(startingBones = 0, startingMagicBones = 0, showIntroOnReset = false): void {
    initAudio();
    localStorage.removeItem('pupperpark_save');
    clearPendingDialogs();
    closeDogManageModal();
    closePresetEditModal();
    parkPresetsUI?.close();
    parkPresetsUI?.resetSessionUndo();
    cameraAngle = 0;
    cameraVelocity = 0;
    userZoom = 1;
    const starterShinyRoll = showIntroOnReset ? { isShiny: false, shinyColor: null } : rollStarterShiny();
    const resetNow = Date.now();
    resetSessionTracking(resetNow, true);
    const clampedBones = Math.max(0, Math.min(MAX_BONES, Math.floor(startingBones)));
    const clampedMagic = Math.max(0, Math.floor(startingMagicBones));

    cancelDecorPlacement();
    stopDecorMoveMode();
    stopTilePaintMode();
    state = {
      bones: clampedBones,
      lifetimeBones: clampedBones + clampedMagic,
      magicBones: clampedMagic,
      nextNameIndex: showIntroOnReset ? 0 : 1,
      namePool: buildShuffledNamePool(new Set(['biscuit'])),
      dogs: createInitialDogCounts(),
      shinyDogs: [],
      roster: showIntroOnReset
        ? []
        : [createRosterEntry('aussie', starterShinyRoll.isShiny, starterShinyRoll.shinyColor, 'Biscuit')],
      dogBox: [],
      packPresets: createDefaultPackPresets(),
      parkPresets: createDefaultParkPresets(),
      perks: [],
      decorInventory: createStarterDecorInventory(),
      placedDecorations: createRandomStarterPlacedDecorations(),
      selectedMushroomColor: 'lavender',
      selectedDecorColors: {},
      placementRotation: 0,
      isPlacingDecor: false,
      activeDecorType: null,
      isMovingDecor: false,
      movingDecorIndex: null,
      unlockedTiles: createDefaultUnlockedTiles(),
      tileMap: {},
      parkExpanded: false,
      unlockedManorColors: createDefaultUnlockedManorColors(),
      manorColor: 'classic',
      doghousePos: { gx: DOGHOUSE_TILE.gx, gy: DOGHOUSE_TILE.gy },
      doghouseRotation: 0,
      doghouseChristmasLightsUnlocked: false,
      doghouseChristmasLightsOn: false,
      pineTreeChristmasLightsOn: false,
      manorOfferingsDateKey: getLocalDateKey(resetNow),
      manorOfferingsUsed: 0,
      highestSeenDateKey: getLocalDateKey(resetNow),
      isPaintingTiles: false,
      activeTileBrush: 'grass',
      showNameTags: true,
      soundEnabled: state.soundEnabled,
      sfxVolume: normalizeSfxVolume(state.sfxVolume),
      ambientEnabled: state.ambientEnabled,
      ambientVolume: normalizeSfxVolume(state.ambientVolume),
      invertParkRotation: Boolean(state.invertParkRotation),
      textScale: normalizeTextScale(state.textScale),
      hasSeenHint: clampedBones > 0 || clampedMagic > 0,
      hasSeenIntro: !showIntroOnReset && (clampedBones > 0 || clampedMagic > 0),
      onboarding: showIntroOnReset ? createInitialOnboardingState() : createBypassedOnboardingState(),
      parkName: 'PupperPark',
      starterBreed: showIntroOnReset ? null : 'aussie',
      starterWasShiny: !showIntroOnReset && starterShinyRoll.isShiny,
      everNamedPark: false,
      cameraAngle: 0,
      zoomLevel: 1,
      digPower: BASE_DIG_POWER,
      speedMultiplier: BASE_SPEED_MULTIPLIER,
      idleMultiplier: BASE_IDLE_MULTIPLIER,
      magicChance: BASE_MAGIC_CHANCE,
      boneCapEverShown: clampedBones >= MAX_BONES,
      boneCapReachedNotified: clampedBones >= MAX_BONES,
      kongTimer: 0,
      baconTimer: 0,
      pupCupTimer: 0,
      xpTreatTimer: 0,
      feastTimer: 0,
      kongStacks: 0,
      baconStacks: 0,
      pupCupStacks: 0,
      xpTreatStacks: 0,
      feastStacks: 0,
      feastAnimTimer: 0,
      hasTennisBall: false,
      hasFrisbee: false,
      hasDuck: false,
      freshBallUntil: 0,
      freshDuckUntil: 0,
      freshFrisbeeUntil: 0,
      isDraftingPerk: false,
      treasurePityProgress: 0,
      packHappiness: HAPPINESS_BASE_FLOOR,
      lastWhistleBoostAt: 0,
      lastFreeTreatAt: 0,
      lastTreatAt: resetNow,
      costs: {},
      breedEconomyVersion: BREED_ECONOMY_VERSION,
      startDate: resetNow,
      activePlaySeconds: 0,
      lifetimeMagicBones: clampedMagic,
      totalDigsCount: 0,
      totalTapsCount: 0,
      totalPetsCount: 0,
      totalTreatsCount: 0,
      totalDogTreatsServed: 0,
      uniqueTreatsGiven: [],
      totalFeastsGiven: 0,
      totalWhistlesCount: 0,
      totalRerollsCount: 0,
      totalFreshToyBoosts: 0,
      totalShiniesFound: !showIntroOnReset && starterShinyRoll.isShiny ? 1 : 0,
      totalCheckInsCount: 0,
      totalCheckInDays: 0,
      lastCheckInDateKey: '',
      checkInStreak: 0,
      bestCheckInStreak: 0,
      totalDailyGoalsClaimed: 0,
      totalDailyBonusesClaimed: 0,
      uniqueBreedsOwned: showIntroOnReset ? [] : ['aussie'],
      everRecruitedFieldBreed: false,
      everRecruitedShiny: false,
      everFullPack: false,
      everExpandedPack: false,
      everJoyful: false,
      everEcstatic: false,
      everBuiltWaterPond: false,
      everSwamInPond: false,
      everSkatedOnIce: false,
      everCampfireInSnow: false,
      everAppliedManorColor: false,
      weathersSeen: [],
      auroraNightsVisited: [],
      totalRainDigs: 0,
      totalSnowDigs: 0,
      auroraShiniesFound: 0,
      claimedAchievements: {},
      dailyGoals: createEmptyDailyGoalsState(getLocalDateKey(resetNow)),
      weeklyParkScore: createEmptyWeeklyParkScoreState(resetNow),
      highestParkScore: 0,
      highestParkScoreTier: 'starter',
      highestParkScoreWeekKey: '',
      prestigeLevel: 0,
      totalPrestiges: 0,
      prestigeBonusTotal: 0,
      totalPrestigeLegacyMilestones: 0,
      bestPrestigeLegacyMilestones: 0,
      maxShiniesCarriedPrestige: 0,
      runBonesEarned: clampedBones,
      runBoneCapReached: clampedBones >= MAX_BONES,
      runMaxHappinessReached: false,
      lastSaveTime: resetNow
    };

    recordWeatherExperience(getCurrentWeather().id, resetNow);
    recordCheckInIfEligible(resetNow);
    rebuildTileDetails();
    syncBreedCountsFromRoster();
    initDefaultCosts();

    rebuildCanvasDogsFromRoster();
    resize(true);
    droppedBones.length = 0;
    worldTreats.length = 0;
    particles.length = 0;
    barkPopups.length = 0;
    floatingTexts.length = 0;
    tileRipples.length = 0;
    parkBarkCooldown = PARK_BARK_MIN_COOLDOWN + Math.random() * (PARK_BARK_MAX_COOLDOWN - PARK_BARK_MIN_COOLDOWN);

    hideRetireNotice();

    if (resetConfirmModal) resetConfirmModal.style.display = 'none';
    clearPendingDialogs();
    const prestigeModalEl = document.getElementById('prestigeModal');
    if (prestigeModalEl) prestigeModalEl.style.display = 'none';
    const perkModalEl = document.getElementById('perkModal');
    if (perkModalEl) perkModalEl.style.display = 'none';
    const offlineModalEl = document.getElementById('offlineModal');
    if (offlineModalEl) offlineModalEl.style.display = 'none';
    const weeklyScoreModalEl = document.getElementById('weeklyScoreModal');
    if (weeklyScoreModalEl) weeklyScoreModalEl.style.display = 'none';
    closeParkScorePopover();
    if (introModal) introModal.style.display = 'none';
    if (helpModal) helpModal.style.display = 'none';
    closeManorOfferingModal();
    stopDraftTreasureAnimations();
    closeTreasureInspector();
    cancelDecorPlacement();
    stopDecorMoveMode();
    closeMenu();
    updateUI();
    renderRosterTab();
    saveGameAt(resetNow);
    if (showIntroOnReset) {
      openIntroModal();
    }
  }

  function formatCompactBoneCap(cap: number): string {
    if (cap >= 1_000_000_000) {
      const b = cap / 1_000_000_000;
      return `${Number.isInteger(b) ? b : b.toFixed(2)}B`;
    }
    const m = cap / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }

  const treasuresAndPrestige = createTreasuresAndPrestigeUI({
    getState: () => state,
    getViewport: () => ({ w: viewportW, h: viewportH }),
    particles,
    sfx,
    baseDigPower: BASE_DIG_POWER,
    baseSpeedMultiplier: BASE_SPEED_MULTIPLIER,
    baseIdleMultiplier: BASE_IDLE_MULTIPLIER,
    baseMagicChance: BASE_MAGIC_CHANCE,
    buildDefaultCostsMap: () => {
      const costs: Record<string, number> = {};
      Object.keys(BREED_CONFIG).forEach(b => {
        costs[b] = BREED_CONFIG[b].cost;
      });
      Object.keys(TOY_CONFIG).forEach(t => {
        costs[t] = TOY_CONFIG[t].baseCost;
      });
      Object.keys(TREAT_CONFIG).forEach(tr => {
        costs[tr] = TREAT_CONFIG[tr].baseCost;
      });
      return costs;
    },
    applyPrestigedState: (nextState, now) => {
      clearPendingDialogs();
      resetSessionTracking(now, false);
      cameraAngle = 0;
      cameraVelocity = 0;
      userZoom = 1;
      state = nextState;
      rebuildTileDetails();
      syncBreedCountsFromRoster();
      rebuildCanvasDogsFromRoster();
      resize(true);
      droppedBones.length = 0;
      worldTreats.length = 0;
      particles.length = 0;
      barkPopups.length = 0;
      floatingTexts.length = 0;
      tileRipples.length = 0;
    },
    startParkPrestigeCutscene,
    initAudio,
    bindReliableCloseButton,
    formatCompactBoneCap,
    formatTraitPct,
    getCurrentBoneCap,
    getCurrentPrestigeBonus,
    getCurrentWeather,
    getActiveTreatTypeCount: () => getActiveTreatTypeCount(),
    getPackHappinessCap,
    getPackHappinessInfo,
    getDecorReportData: () =>
      buildDecorReport({
        placedDecorations: state.placedDecorations || [],
        ownedDecor: state.ownedDecor || {},
        customTiles: state.tileMap || {},
        decorConfig: DECOR_CONFIG,
        parkExpanded: Boolean(state.parkExpanded),
        weatherId: getCurrentWeather().id,
        happinessBaseCap: HAPPINESS_BASE_CAP,
        ecstaticDecorReq: HAPPINESS_ECSTATIC_DECOR_REQ,
        campfireAwayDecayReduction: CAMPFIRE_AWAY_DECAY_REDUCTION,
        campfireSnowBoneBonus: CAMPFIRE_SNOW_BONE_BONUS,
        campfireSnowXpBonus: CAMPFIRE_SNOW_XP_BONUS,
        windmillWindyTreasureBonus: WINDMILL_WINDY_TREASURE_BONUS,
        windmillWindyBoneBonus: WINDMILL_WINDY_BONE_BONUS,
        slideSunnyXpBonus: SLIDE_SUNNY_XP_BONUS,
        slideSunnyPaceBonus: SLIDE_SUNNY_PACE_BONUS,
        fountainSunnyBoneBonus: FOUNTAIN_SUNNY_BONE_BONUS,
        fountainSunnyTreasureBonus: FOUNTAIN_SUNNY_TREASURE_BONUS,
        lampTwilightRainMagicBonus: LAMP_TWILIGHT_RAIN_MAGIC_BONUS,
        lampTwilightRainBoneBonus: LAMP_TWILIGHT_RAIN_BONE_BONUS,
        gazeboTwilightRainBoneBonus: GAZEBO_TWILIGHT_RAIN_BONE_BONUS,
        gazeboTwilightRainXpBonus: GAZEBO_TWILIGHT_RAIN_XP_BONUS
      }),
    getTotalOfflineRate,
    getPerkMultipliers,
    getWaterBowlPos,
    gridToScreen: (gx, gy) => gridToScreen(gx, gy),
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
    saveGameAt,
    onOnboardingEvent: (ev) => notifyOnboarding(ev)
  });

  const {
    closePrestigeModal,
    renderPrestigeLegacyList,
    renderPackAuraReportModal,
    closePackAuraModal,
    renderDecorReportModal,
    closeDecorReportModal,
    stopDraftTreasureAnimations,
    triggerPerkDraft,
    closeTreasureInspector,
    renderTreasuresTab
  } = treasuresAndPrestige;

  document.getElementById('btnConfirmReset')?.addEventListener('click', () => {
    performReset(0, 0, true);
  });

  let orientationRecoveryTimers: number[] = [];
  let resizeRafId: number | null = null;
  let lastAppliedAppHeight = '';
  let lastViewportW = 0;
  let lastViewportH = 0;
  let lastVisibleH = 0;
  let lastDpr = 0;

  function getViewportSize(): { width: number; height: number; visibleHeight: number } {
    const docEl = document.documentElement;
    const winW = window.innerWidth || (docEl ? docEl.clientWidth : 0) || 360;
    const winH = window.innerHeight || (docEl ? docEl.clientHeight : 0) || 640;
    const activeTag = document.activeElement?.tagName;
    const isInputFocused = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
    const isPageZoomed = Boolean(window.visualViewport && window.visualViewport.scale > 1.02);
    const vvH = (!isInputFocused && !isPageZoomed && window.visualViewport && window.visualViewport.height > 0)
      ? window.visualViewport.height
      : winH;
    const { lvhH, fixedH } = measureCssViewportHeights();

    // In regular mobile browsers, match the true visible viewport without overflowing behind browser chrome.
    // In standalone/fullscreen PWA mode, include CSS 100lvh so the live canvas fills all the way
    // through the bottom home-indicator safe area with zero solid bottom bar seam.
    let fullH = isStandalonePwa
      ? Math.max(winH, vvH, fixedH, lvhH)
      : Math.max(winH, vvH, fixedH);

    // Additional iOS/iPadOS standalone fallback when WebKit reports innerHeight and 100lvh
    // shorter than the physical screen height by the status-bar/home-indicator safe area.
    if (isAppleTouchDevice && isStandalonePwa && window.screen) {
      const screenShort = Math.min(window.screen.width || 0, window.screen.height || 0);
      const screenLong = Math.max(window.screen.width || 0, window.screen.height || 0);
      if (screenShort > 0 && screenLong > 0) {
        const isLandscape = winW > winH;
        const expectedW = isLandscape ? screenLong : screenShort;
        const expectedH = isLandscape ? screenShort : screenLong;
        const widthMatchesFullscreen = Math.abs(winW - expectedW) <= 16;
        const gap = expectedH - fullH;
        if (widthMatchesFullscreen && gap >= -2 && gap <= 120) {
          fullH = expectedH;
        }
      }
    }

    const width = Math.max(240, Math.round(winW));
    const height = Math.max(240, Math.round(fullH));
    const visibleHeight = (isInputFocused || isPageZoomed)
      ? height
      : Math.max(240, Math.min(height, Math.round(Math.max(vvH, fullH))));
    return { width, height, visibleHeight };
  }

  function resetPhantomScroll(): void {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
    if (window.scrollX !== 0 || window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
    if (document.documentElement.scrollTop !== 0) document.documentElement.scrollTop = 0;
    if (document.body.scrollTop !== 0) document.body.scrollTop = 0;
  }

  function resize(force = false): void {
    let { width, height, visibleHeight } = getViewportSize();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let desiredAppHeight = `${height}px`;

    if (lastAppliedAppHeight !== desiredAppHeight) {
      lastAppliedAppHeight = desiredAppHeight;
      document.documentElement.style.setProperty('--app-height', desiredAppHeight);
    }

    // Always match the 2D canvas drawing buffer to its actual rendered CSS box (both width & height)
    // so transient WebKit resume/fold/orientation sizing can never stretch or scrunch the canvas.
    const canvasRect = canvas.getBoundingClientRect();
    const canvasBoxW = Math.round(canvasRect.width || 0);
    const canvasBoxH = Math.ceil(canvasRect.height || 0);
    if (canvasBoxW >= 240 && Math.abs(canvasBoxW - width) >= 1) {
      width = canvasBoxW;
    }
    if (canvasBoxH >= 240 && canvasBoxH !== height) {
      height = canvasBoxH;
      visibleHeight = Math.min(height, Math.max(240, Math.round(Math.max(visibleHeight, canvasBoxH))));
      if (canvasBoxH > parseInt(desiredAppHeight, 10) && canvasBoxH - parseInt(desiredAppHeight, 10) <= 140) {
        desiredAppHeight = `${height}px`;
        if (lastAppliedAppHeight !== desiredAppHeight) {
          lastAppliedAppHeight = desiredAppHeight;
          document.documentElement.style.setProperty('--app-height', desiredAppHeight);
        }
      }
    }

    const asymmetricModeChanged = syncAsymmetricSafeAreaMode(width, height);

    if (
      !force &&
      !asymmetricModeChanged &&
      width === lastViewportW &&
      height === lastViewportH &&
      visibleHeight === lastVisibleH &&
      dpr === lastDpr &&
      canvas.width === Math.round(width * dpr) &&
      canvas.height === Math.round(height * dpr)
    ) {
      return;
    }

    lastViewportW = width;
    lastViewportH = height;
    lastVisibleH = visibleHeight;
    lastDpr = dpr;

    viewportW = width;
    viewportH = height;
    const targetCanvasW = Math.round(width * dpr);
    const targetCanvasH = Math.round(height * dpr);
    if (canvas.width !== targetCanvasW || canvas.height !== targetCanvasH) {
      canvas.width = targetCanvasW;
      canvas.height = targetCanvasH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Auto-fit the active isometric island (7x7 or 8x8) comfortably inside narrow portrait or wide landscape screens
    const gridSize = getGridSize();
    const fitW = (width - 28) / (gridSize * BASE_TILE_W * 1.05);
    const fitH = (visibleHeight - 150) / (gridSize * BASE_TILE_H * 1.45);
    autoFitScale = Math.max(0.40, Math.min(1.15, Math.min(fitW, fitH)));

    originX = viewportW / 2;
    baseOriginY = visibleHeight / 2 + 8;
    originY = baseOriginY - editModeOriginOffsetY;
    invalidateCurrencyPillAnchors();

    const activeDrawerInput =
      document.activeElement instanceof HTMLElement &&
      isEditableTarget(document.activeElement) &&
      Boolean(drawerWindow && drawerWindow.contains(document.activeElement));
    if (gameModal && gameModal.style.display !== 'none' && !isDrawerDragging && !activeDrawerInput) {
      applyDrawerSnap(drawerSnapState, false);
    }
  }

  function scheduleResize(): void {
    if (resizeRafId !== null) return;
    resizeRafId = window.requestAnimationFrame(() => {
      resizeRafId = null;
      resize();
    });
  }

  let viewportSettleTimers: number[] = [];
  function scheduleViewportSettle(): void {
    viewportSettleTimers.forEach(id => window.clearTimeout(id));
    viewportSettleTimers = [];
    const settle = (): void => {
      resetPhantomScroll();
      resize();
      if (gameModal && gameModal.style.display !== 'none' && !isDrawerDragging) {
        applyDrawerSnap(drawerSnapState, false);
      }
    };
    window.requestAnimationFrame(settle);
    viewportSettleTimers.push(window.setTimeout(settle, 100));
    viewportSettleTimers.push(window.setTimeout(settle, 280));
    viewportSettleTimers.push(window.setTimeout(settle, 600));
  }

  function scheduleOrientationResize(): void {
    orientationRecoveryTimers.forEach(id => window.clearTimeout(id));
    orientationRecoveryTimers = [];
    resetPhantomScroll();
    resize(true);
    const recover = (): void => {
      resetPhantomScroll();
      resize();
      if (gameModal && gameModal.style.display !== 'none' && !isDrawerDragging) {
        applyDrawerSnap(drawerSnapState, false);
      }
    };
    orientationRecoveryTimers.push(window.setTimeout(recover, 120));
    orientationRecoveryTimers.push(window.setTimeout(recover, 300));
    orientationRecoveryTimers.push(window.setTimeout(recover, 550));
  }

  window.addEventListener('resize', scheduleResize);
  window.addEventListener('load', scheduleViewportSettle);
  window.addEventListener('orientationchange', scheduleOrientationResize);
  if (screen.orientation && typeof screen.orientation.addEventListener === 'function') {
    screen.orientation.addEventListener('change', scheduleOrientationResize);
  }
  const orientationMql = typeof window.matchMedia === 'function'
    ? window.matchMedia('(orientation: landscape)')
    : null;
  if (orientationMql && typeof orientationMql.addEventListener === 'function') {
    orientationMql.addEventListener('change', scheduleOrientationResize);
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', scheduleResize);
    window.visualViewport.addEventListener('scroll', scheduleResize);
  }
  if (typeof ResizeObserver === 'function') {
    const canvasResizeObserver = new ResizeObserver(() => {
      scheduleResize();
    });
    canvasResizeObserver.observe(canvas);
  }
  resize(true);
  scheduleViewportSettle();

  let cachedCamTrigAngle = Number.NaN;
  let cachedCamCos = 1;
  let cachedCamSin = 0;

  function syncCameraTrig(): void {
    if (cachedCamTrigAngle !== cameraAngle) {
      cachedCamTrigAngle = cameraAngle;
      cachedCamCos = Math.cos(cameraAngle);
      cachedCamSin = Math.sin(cameraAngle);
    }
  }

  function gridToScreen(gx: number, gy: number): { x: number; y: number } {
    const gridSize = getGridSize();
    const centerCoord = expansionCutscene.isActive()
      ? expansionCutscene.getGridCenterCoordinate()
      : gridSize / 2;
    const cx = centerCoord;
    const cy = centerCoord;

    const relX = gx - cx;
    const relY = gy - cy;

    syncCameraTrig();
    const rotX = relX * cachedCamCos - relY * cachedCamSin;
    const rotY = relX * cachedCamSin + relY * cachedCamCos;

    const tw = getTileW();
    const th = getTileH();

    return {
      x: originX + cutsceneShakeX + (rotX - rotY) * (tw / 2),
      y: originY + cutsceneShakeY + (rotX + rotY) * (th / 2)
    };
  }

  function getGridVectorScreenX(dgx: number, dgy: number): number {
    syncCameraTrig();
    const rotX = dgx * cachedCamCos - dgy * cachedCamSin;
    const rotY = dgx * cachedCamSin + dgy * cachedCamCos;
    return rotX - rotY;
  }

  function getGridVectorScreenY(dgx: number, dgy: number): number {
    syncCameraTrig();
    const rotX = dgx * cachedCamCos - dgy * cachedCamSin;
    const rotY = dgx * cachedCamSin + dgy * cachedCamCos;
    return rotX + rotY;
  }

  function screenToGrid(sx: number, sy: number): { gx: number; gy: number } {
    const dx = sx - originX;
    const dy = sy - originY;
    const tw = getTileW();
    const th = getTileH();

    const isoX = dx / (tw / 2);
    const isoY = dy / (th / 2);

    const rotX = (isoX + isoY) / 2;
    const rotY = (isoY - isoX) / 2;

    const cosA = Math.cos(-cameraAngle);
    const sinA = Math.sin(-cameraAngle);
    const relX = rotX * cosA - rotY * sinA;
    const relY = rotX * sinA + rotY * cosA;

    const gridSize = getGridSize();
    const cx = gridSize / 2;
    const cy = gridSize / 2;

    return {
      gx: relX + cx,
      gy: relY + cy
    };
  }

  function clampTileIndex(val: number): number {
    return Math.max(0, Math.min(getGridSize() - 1, Math.floor(val)));
  }

  function getCenteredTilePos(gx: number, gy: number): { x: number; y: number } {
    return gridToScreen(clampTileIndex(gx) + 0.5, clampTileIndex(gy) + 0.5);
  }

  let lastWhistleActionAt = 0;

  function getWhistleCooldownMs(nowMs = Date.now()): number {
    const last = clampPastTimestamp(lastWhistleActionAt, nowMs, 0);
    if (last <= 0) return 0;
    return Math.max(0, WHISTLE_COOLDOWN_MS - (nowMs - last));
  }

  function refreshWhistleButton(nowMs = Date.now()): void {
    const btn = document.getElementById('btnWhistle') as HTMLButtonElement | null;
    if (!btn) return;
    const labelEl = document.getElementById('whistleBtnLabel') || btn.querySelector('span');
    const remMs = getWhistleCooldownMs(nowMs);
    if (remMs > 0) {
      const remSec = Math.max(1, Math.ceil(remMs / 1000));
      btn.disabled = true;
      btn.classList.add('is-cooldown');
      btn.title = `Call pack ready in ${remSec}s`;
      btn.setAttribute('aria-label', `Call pack ready in ${remSec} seconds`);
      if (labelEl) labelEl.textContent = `${remSec}s`;
    } else {
      btn.disabled = false;
      btn.classList.remove('is-cooldown');
      btn.title = 'Call pack together';
      btn.setAttribute('aria-label', 'Whistle to gather pack');
      if (labelEl) labelEl.textContent = 'Call';
    }
  }

  function gatherPackAt(gx: number, gy: number, ringScreenX: number, ringScreenY: number): void {
    const nowMs = Date.now();
    const remMs = getWhistleCooldownMs(nowMs);
    if (remMs > 0) {
      const remSec = Math.max(1, Math.ceil(remMs / 1000));
      addFloatingText(ringScreenX, ringScreenY - 18, `Call ready in ${remSec}s`, '#dfe6e9');
      refreshWhistleButton(nowMs);
      return;
    }
    lastWhistleActionAt = nowMs;
    refreshWhistleButton(nowMs);
    initAudio();
    sfx.gather();
    if (nowMs - (state.lastWhistleBoostAt || 0) >= WHISTLE_HAPPINESS_COOLDOWN_MS) {
      state.lastWhistleBoostAt = nowMs;
      addPackHappiness(3);
      updateUI();
      requestSave();
    }
    const gridSize = getGridSize();
    dogs.forEach((dog, idx) => {
      dog.cancelSlide();
      dog.cancelDrink();
      dog.cancelSwim();
      dog.cancelEat();
      dog.onReachToy = null;
      dog.digOnArrival = false;
      if (dog.state === 'SLEEP') {
        dog.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * (DAY_SLEEP_COOLDOWN_MAX_SEC - DAY_SLEEP_COOLDOWN_MIN_SEC);
      }
      if (dog.isNightSleep) {
        dog.isNightSleep = false;
        dog.nightSleepUntilMs = 0;
        dog.nightSleepRollCooldown = 20 * 60 + Math.random() * 15 * 60;
      }
      const angle = (Math.PI * 2 * idx) / Math.max(1, dogs.length);
      const ringRadius = dogs.length > 1 ? 0.36 + (idx % 2) * 0.16 : 0;
      const rawGx = Math.max(0.45, Math.min(gridSize - 0.45, gx + Math.cos(angle) * ringRadius));
      const rawGy = Math.max(0.45, Math.min(gridSize - 0.45, gy + Math.sin(angle) * ringRadius));
      const safeTarget = pushOutsideAllObstacles(rawGx, rawGy, 0.1);
      dog.setWalkTarget(safeTarget.gx, safeTarget.gy);
      dog.state = 'WALK';
      dog.petBounce = 0.35;
      const dogTrait = getBreedTrait(dog.breed);
      if (dogTrait.whistlePaceBonus && dogTrait.whistlePaceBonus > 0) {
        dog.whistleBoostTimer = dogTrait.whistleDuration || 12;
        const dp = gridToScreen(dog.gx, dog.gy);
        addFloatingText(dp.x, dp.y - 34 * getScale(), 'Whistle Sprint!', '#55efc4');
      }
      if (idx === 0) {
        dog.barkCooldown = 0;
        dog.triggerBark();
      }
    });

    addFloatingText(ringScreenX, ringScreenY - 18, 'Here, pups!', '#ffeaa7');

    particles.push({
      x: ringScreenX,
      y: ringScreenY,
      vx: 0,
      vy: 0,
      life: 0.75,
      maxLife: 0.75,
      color: '#ffeaa7',
      size: 5,
      isRing: true
    });

    state.totalWhistlesCount = (Number(state.totalWhistlesCount) || 0) + 1;
    recordDailyProgress('whistles', 1);
    refreshGoalBadges();
  }

  document.getElementById('btnWhistle')?.addEventListener('click', () => {
    if (getWhistleCooldownMs() > 0) return;
    dismissOnboardingHint();
    const gridSize = getGridSize();
    const center = gridToScreen(gridSize / 2, gridSize / 2);
    gatherPackAt(gridSize / 2, gridSize / 2, center.x, center.y);
  });

  // Multi-touch pointer tracking for pinch-to-zoom + drag rotation + tap + hold whistle
  const activePointers = new Map<number, { x: number; y: number }>();
  let pinchPointerIds: [number, number] | null = null;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let hadMultiTouchInGesture = false;

  let isRotating = false;
  let rotatingPointerId: number | null = null;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let lastRotateTime = 0;
  let dragTotalDist = 0;
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let holdStartTime = 0;
  let holdPosition = { x: 0, y: 0 };
  const HOLD_DURATION = 900;

  function clampUserZoom(z: number): number {
    if (!Number.isFinite(z)) return 1;
    return Math.max(MIN_USER_ZOOM, Math.min(MAX_USER_ZOOM, z));
  }

  function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
  }

  function clearHoldTimer(): void {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
  }

  function resetCanvasGestureState(zeroVelocity = true): void {
    activePointers.clear();
    pinchPointerIds = null;
    pinchStartDist = 0;
    hadMultiTouchInGesture = false;
    isRotating = false;
    rotatingPointerId = null;
    clearHoldTimer();
    if (zeroVelocity) {
      cameraVelocity = 0;
    }
  }

  function syncPinchAnchor(): boolean {
    if (activePointers.size < 2) {
      pinchPointerIds = null;
      pinchStartDist = 0;
      return false;
    }
    const entries = Array.from(activePointers.entries());
    const [idA, ptA] = entries[0];
    const [idB, ptB] = entries[1];
    pinchPointerIds = [idA, idB];
    const dist = Math.hypot(ptB.x - ptA.x, ptB.y - ptA.y);
    pinchStartDist = dist >= MIN_PINCH_DIST ? dist : 0;
    pinchStartZoom = userZoom;
    return true;
  }

  canvas.addEventListener('wheel', (e: WheelEvent) => {
    e.preventDefault();
    if (isAnyCutsceneActive()) return;
    const step = Math.max(-0.14, Math.min(0.14, -e.deltaY * 0.0012));
    const factor = step === 0 ? (e.deltaY > 0 ? 0.92 : 1.08) : 1 + step;
    userZoom = clampUserZoom(userZoom * factor);
    state.zoomLevel = userZoom;
    dismissOnboardingHint();
    requestSave();
  }, { passive: false });

  // Prevent iOS Safari native page-pinch / zoom gestures everywhere in the app
  // so stray multi-touch near HUD chrome never gets the browser viewport stuck zoomed in.
  const preventNativeSafariGesture = (e: Event): void => {
    e.preventDefault();
  };
  document.addEventListener('gesturestart', preventNativeSafariGesture, { passive: false });
  document.addEventListener('gesturechange', preventNativeSafariGesture, { passive: false });
  document.addEventListener('gestureend', preventNativeSafariGesture, { passive: false });

  // Suppress native long-press context menu and text-selection magnifier outside text inputs.
  document.addEventListener('contextmenu', (e: MouseEvent) => {
    if (!isEditableTarget(e.target)) {
      e.preventDefault();
    }
  });
  document.addEventListener('selectstart', (e: Event) => {
    if (!isEditableTarget(e.target)) {
      e.preventDefault();
    }
  });
  document.addEventListener('touchstart', (e: TouchEvent) => {
    if (e.touches.length >= 2) {
      e.preventDefault();
    }
  }, { passive: false });

  // Suppress iOS WebKit long-press magnifying loupe & native pinch/scroll directly on the park canvas.
  canvas.addEventListener('touchstart', (e: TouchEvent) => {
    e.preventDefault();
    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLElement && isEditableTarget(activeEl)) {
      activeEl.blur();
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', (e: TouchEvent) => {
    e.preventDefault();
  }, { passive: false });
  let lastPointerDownAt = 0;
  const syncTouchEndCleanup = (e: TouchEvent): void => {
    if (e.touches.length === 0) {
      const endedAt = performance.now();
      window.setTimeout(() => {
        if (activePointers.size > 0 && lastPointerDownAt <= endedAt) {
          resetCanvasGestureState(true);
        }
      }, 60);
    }
  };
  canvas.addEventListener('touchend', syncTouchEndCleanup, { passive: true });
  canvas.addEventListener('touchcancel', syncTouchEndCleanup, { passive: true });

  window.addEventListener('blur', () => resetCanvasGestureState(true));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resetCanvasGestureState(true);
    } else if (recordWeatherExperience(getCurrentWeather().id, Date.now())) {
      requestSave();
      updateUI();
    }
  });

  function paintTileAtScreenPos(clientX: number, clientY: number): boolean {
    const rect = canvas.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const clickY = clientY - rect.top;
    const gridPos = screenToGrid(clickX, clickY);
    const gridSize = getGridSize();
    if (
      gridPos.gx < 0 || gridPos.gx >= gridSize ||
      gridPos.gy < 0 || gridPos.gy >= gridSize
    ) {
      return false;
    }
    const tx = Math.floor(gridPos.gx);
    const ty = Math.floor(gridPos.gy);
    const key = `${tx},${ty}`;

    const brush = state.activeTileBrush || 'grass';
    const currentStyle: TileStyle = state.tileMap[key] || 'grass';
    if (currentStyle === brush) return false;

    if (brush === 'water') {
      const check = canPaintWaterAt(tx, ty);
      if (!check.ok) {
        tileRipples.push({
          gx: tx,
          gy: ty,
          age: 0,
          duration: 0.44,
          color: '#ff7675'
        });
        showTilePaintHint(check.reason);
        sfx.thud();
        return false;
      }
    }

    if (brush === 'grass') {
      delete state.tileMap[key];
    } else {
      state.tileMap[key] = brush;
    }

    if (currentStyle === 'water' && brush !== 'water') {
      dogs.forEach(d => {
        if (d.swimTarget && d.swimTarget.tileGx === tx && d.swimTarget.tileGy === ty) {
          d.cancelSwim();
        }
      });
    } else if (brush === 'water') {
      if (!state.everBuiltWaterPond) {
        state.everBuiltWaterPond = true;
        refreshGoalBadges();
      }
      // Any dog standing directly on the newly painted water tile immediately splashes into a swim;
      // any dog resting right on the newly created shoreline stands up and trots to dry ground.
      dogs.forEach(d => {
        if (d.state === 'SLIDE_CLIMB' || d.state === 'SLIDE_DOWN') return;
        if (Math.floor(d.gx) === tx && Math.floor(d.gy) === ty) {
          d.enterWaterFromPaint(tx, ty);
        } else if (
          (d.state === 'SLEEP' || d.state === 'SIT' || d.state === 'LAY') &&
          isNearAnyWaterTile(d.gx, d.gy, WATER_REST_MARGIN)
        ) {
          d.isNightSleep = false;
          d.nightSleepUntilMs = 0;
          d.pickNewTarget();
        }
      });
    }

    showTilePaintHint(null);
    refreshTilePaintBar();

    tileRipples.push({
      gx: tx,
      gy: ty,
      age: 0,
      duration: 0.36,
      color: TILE_RIPPLE_COLORS[brush]
    });
    if (brush === 'water') {
      sfx.swimSplash(getScreenPan(clickX), 0.55);
    } else {
      sfx.collect();
    }
    return true;
  }

  canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    if (isAnyCutsceneActive()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    lastPointerDownAt = performance.now();
    if (e.pointerType === 'mouse' && activePointers.size > 0) {
      resetCanvasGestureState(true);
    }
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }

    if (activePointers.size >= 2) {
      hadMultiTouchInGesture = true;
      clearHoldTimer();
      isRotating = false;
      rotatingPointerId = null;
      cameraVelocity = 0;
      if (activePointers.size === 2 || !pinchPointerIds) {
        syncPinchAnchor();
      }
      return;
    }

    if (hadMultiTouchInGesture) {
      cameraVelocity = 0;
      return;
    }

    isRotating = true;
    rotatingPointerId = e.pointerId;
    cameraVelocity = 0;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    lastRotateTime = performance.now();
    dragTotalDist = 0;

    holdStartTime = lastRotateTime;
    holdPosition = { x: e.clientX, y: e.clientY };

    clearHoldTimer();
    if (!state.isMovingDecor && !state.isPlacingDecor && !state.isPaintingTiles) {
      holdTimer = setTimeout(() => {
        holdTimer = null;
        if (activePointers.size !== 1 || hadMultiTouchInGesture || dragTotalDist >= 12) return;
        const rect = canvas.getBoundingClientRect();
        const clickX = holdPosition.x - rect.left;
        const clickY = holdPosition.y - rect.top;
        const targetGrid = screenToGrid(clickX, clickY);
        gatherPackAt(targetGrid.gx, targetGrid.gy, clickX, clickY);
        isRotating = false;
        rotatingPointerId = null;
        cameraVelocity = 0;
        dismissOnboardingHint();
      }, HOLD_DURATION);
    }
  });

  canvas.addEventListener('pointermove', (e: PointerEvent) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size >= 2) {
      hadMultiTouchInGesture = true;
      isRotating = false;
      rotatingPointerId = null;
      cameraVelocity = 0;
      clearHoldTimer();

      if (
        !pinchPointerIds ||
        !activePointers.has(pinchPointerIds[0]) ||
        !activePointers.has(pinchPointerIds[1])
      ) {
        syncPinchAnchor();
        return;
      }

      const ptA = activePointers.get(pinchPointerIds[0])!;
      const ptB = activePointers.get(pinchPointerIds[1])!;
      const dist = Math.hypot(ptB.x - ptA.x, ptB.y - ptA.y);

      if (pinchStartDist < MIN_PINCH_DIST) {
        if (dist >= MIN_PINCH_DIST) {
          pinchStartDist = dist;
          pinchStartZoom = userZoom;
        }
        return;
      }

      if (dist >= MIN_PINCH_DIST * 0.65) {
        const rawRatio = dist / pinchStartDist;
        if (Number.isFinite(rawRatio) && rawRatio > 0) {
          const desiredZoom = clampUserZoom(pinchStartZoom * rawRatio);
          const maxStep = 0.16;
          const nextZoom = clampUserZoom(
            userZoom + Math.max(-maxStep, Math.min(maxStep, desiredZoom - userZoom))
          );
          userZoom = nextZoom;
          state.zoomLevel = userZoom;

          // Re-anchor at zoom limits so reversing pinch direction immediately zooms back out/in.
          if (
            (userZoom <= MIN_USER_ZOOM + 0.001 && rawRatio < 1) ||
            (userZoom >= MAX_USER_ZOOM - 0.001 && rawRatio > 1)
          ) {
            pinchStartDist = Math.max(MIN_PINCH_DIST, dist);
            pinchStartZoom = userZoom;
          }
          dismissOnboardingHint();
          requestSave();
        }
      }
      return;
    }

    // Ignore residual single-finger movement after a multi-touch pinch until all fingers lift.
    if (hadMultiTouchInGesture) {
      isRotating = false;
      rotatingPointerId = null;
      cameraVelocity = 0;
      return;
    }

    if (!isRotating || e.pointerId !== rotatingPointerId) return;

    const moveDist = Math.hypot(e.clientX - lastMouseX, e.clientY - lastMouseY);
    const distFromHold = Math.hypot(e.clientX - holdPosition.x, e.clientY - holdPosition.y);
    dragTotalDist += moveDist;

    if ((moveDist > 10 || dragTotalDist > 12 || distFromHold > 14) && holdTimer) {
      clearHoldTimer();
    }

    const rawDeltaX = e.clientX - lastMouseX;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    const now = performance.now();
    const moveDt = Math.max(0.008, Math.min(0.1, (now - lastRotateTime) / 1000));
    lastRotateTime = now;

    if (dragTotalDist >= 12 && Math.abs(rawDeltaX) > 0) {
      // Clamp per-event horizontal jump to eliminate multi-touch handoff or frame-spike spins.
      const clampedDeltaX = Math.max(-64, Math.min(64, rawDeltaX));
      const rotDir = state.invertParkRotation ? -1 : 1;
      const dAngle = clampedDeltaX * 0.0075 * rotDir;
      cameraAngle += dAngle;
      const instantVel = Math.max(
        -MAX_CAMERA_VELOCITY,
        Math.min(MAX_CAMERA_VELOCITY, dAngle / moveDt)
      );
      cameraVelocity = cameraVelocity * 0.45 + instantVel * 0.55;
      state.cameraAngle = cameraAngle;
      dismissOnboardingHint();
      requestSave();
    }
  });

  function clearPointer(e: PointerEvent): boolean {
    const wasMultiTouch = hadMultiTouchInGesture;
    activePointers.delete(e.pointerId);
    if (e.pointerId === rotatingPointerId) {
      rotatingPointerId = null;
      isRotating = false;
    }
    if (activePointers.size < 2) {
      pinchPointerIds = null;
      pinchStartDist = 0;
    } else if (
      pinchPointerIds &&
      (pinchPointerIds[0] === e.pointerId || pinchPointerIds[1] === e.pointerId)
    ) {
      syncPinchAnchor();
    }
    if (activePointers.size === 0) {
      hadMultiTouchInGesture = false;
    }
    return wasMultiTouch;
  }

  canvas.addEventListener('pointerup', (e: PointerEvent) => {
    const wasRotatingThisPointer = isRotating && e.pointerId === rotatingPointerId;
    const wasMultiTouch = clearPointer(e);
    clearHoldTimer();
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }

    if (wasMultiTouch) {
      cameraVelocity = 0;
      if (activePointers.size === 0) {
        state.zoomLevel = userZoom;
        saveGame();
      }
      return;
    }

    if (!wasRotatingThisPointer) {
      return;
    }

    // If the player paused their finger before lifting, stop inertia cleanly.
    if (performance.now() - lastRotateTime > 85 || dragTotalDist < 12) {
      cameraVelocity = 0;
    } else {
      cameraVelocity = Math.max(-MAX_CAMERA_VELOCITY, Math.min(MAX_CAMERA_VELOCITY, cameraVelocity));
    }

    if (dragTotalDist >= 12) {
      state.cameraAngle = cameraAngle;
      saveGame();
    }

    if (dragTotalDist < 14) {
      initAudio();
      dismissOnboardingHint();
      const rect = canvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      const gridPos = screenToGrid(clickX, clickY);

      const gridSize = getGridSize();

      if (state.isPlacingDecor && state.activeDecorType) {
        if (
          gridPos.gx >= 0 && gridPos.gx < gridSize &&
          gridPos.gy >= 0 && gridPos.gy < gridSize
        ) {
          const placementRot: DecorRotation = isRotatableDecor(state.activeDecorType)
            ? normalizeDecorRotation(state.placementRotation)
            : 0;
          const placementColor = getSelectedDecorColor(state.activeDecorType);
          const check = resolvePlacementAnchor(
            state.activeDecorType,
            gridPos.gx,
            gridPos.gy,
            undefined,
            placementRot,
            placementColor
          );
          if (!check.ok) {
            tileRipples.push({
              gx: check.gx,
              gy: check.gy,
              age: 0,
              duration: 0.45,
              color: '#ff7675'
            });
            const bannerText = document.getElementById('placementBannerText');
            if (bannerText) bannerText.textContent = check.reason;
            sfx.thud();
            return;
          }
          const placedType = state.activeDecorType;
          const placedEntry: PlacedDecor = {
            type: placedType,
            gx: check.gx,
            gy: check.gy,
            color: getSelectedDecorColor(placedType)
          };
          if (isRotatableDecor(placedType) && placementRot !== 0) {
            placedEntry.rotation = placementRot;
          }
          state.placedDecorations.push(placedEntry);
          invalidateNavCache();
          const placedFootprint = getDecorFootprint(placedType, check.gx, check.gy, placedEntry.rotation);
          dogs.forEach(d => {
            if (d.swimTarget && placedFootprint.some(ft => ft.gx === d.swimTarget?.tileGx && ft.gy === d.swimTarget?.tileGy)) {
              d.cancelSwim();
            }
          });
          nudgeEntitiesOutsideObstacles();
          if (placedType === 'slide') {
            dogs.forEach(d => {
              d.slideCooldown = Math.min(d.slideCooldown, 1.2);
            });
          }
          if (placedType === 'parkSign') {
            parkSignBounce = 1.0;
          }
          if (placedType === 'campfire') {
            recordWeatherExperience(getCurrentWeather().id);
          }
          cancelDecorPlacement();
          addPackHappiness(2.5);
          sfx.gather();
          updateUI();
          saveGame();
          notifyOnboarding('buy_decor');
          syncOnboardingUI(true);
        }
        return;
      }

      if (state.isMovingDecor) {
        if (
          gridPos.gx >= 0 && gridPos.gx < gridSize &&
          gridPos.gy >= 0 && gridPos.gy < gridSize
        ) {
          handleDecorMoveTapAt(gridPos.gx, gridPos.gy);
        }
        return;
      }

      if (state.isPaintingTiles) {
        if (paintTileAtScreenPos(e.clientX, e.clientY)) {
          updateUI();
          saveGame();
        }
        return;
      }

      // Check if player tapped a pup to pet it
      const scale = getScale();
      let tappedDog: Dog | null = null;
      let bestDist = Math.max(34, 38 * scale);
      dogs.forEach(d => {
        const dp = gridToScreen(d.gx, d.gy);
        const dist = Math.hypot(clickX - dp.x, clickY - (dp.y - (12 + d.slideElevation) * scale));
        if (dist < bestDist) {
          bestDist = dist;
          tappedDog = d;
        }
      });

      if (tappedDog) {
        (tappedDog as Dog).pet();
        return;
      }

      // Check if player tapped the placed Grand Doghouse Manor to open Daily Offerings
      if (hasGrandDoghousePlaced()) {
        const manorPos = gridToScreen(1.0, 1.0);
        const dxManor = (clickX - manorPos.x) / scale;
        const dyManor = (clickY - manorPos.y) / scale;
        if (dxManor >= -52 && dxManor <= 52 && dyManor >= -68 && dyManor <= 16) {
          openManorOfferingModal();
          return;
        }
      }

      // Check if player tapped the Wooden Park Signpost for a playful wiggle & arrival banner
      const placedSign = state.placedDecorations.find(d => d.type === 'parkSign');
      if (placedSign) {
        const signPos = getCenteredTilePos(placedSign.gx, placedSign.gy);
        const dxSign = (clickX - signPos.x) / scale;
        const dySign = (clickY - signPos.y) / scale;
        if (dxSign >= -28 && dxSign <= 28 && dySign >= -42 && dySign <= 8) {
          parkSignBounce = 1.0;
          sfx.uiClick();
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
            particles.push({
              x: signPos.x + (Math.random() - 0.5) * 28 * scale,
              y: signPos.y - (20 + Math.random() * 14) * scale,
              vx: Math.cos(ang) * (18 + Math.random() * 16),
              vy: -26 - Math.random() * 22,
              life: 0.65,
              maxLife: 0.65,
              color: i % 2 === 0 ? '#ffeaa7' : '#ffffff',
              size: 3.2
            });
          }
          showParkArrivalBanner(true);
          return;
        }
      }

      if (
        gridPos.gx >= 0 && gridPos.gx < gridSize &&
        gridPos.gy >= 0 && gridPos.gy < gridSize
      ) {
        const tapNow = Date.now();
        if (tapNow - lastManualGrassTapAt < MANUAL_TAP_COOLDOWN_MS) {
          return;
        }
        lastManualGrassTapAt = tapNow;

        const { magicBonus, boneMult } = getPerkMultipliers();
        const decorBonuses = getDecorBonuses();
        const decorMagic = decorBonuses.magicAdd;
        const weather = getCurrentWeather();
        const weatherMagic = weather.magicAdd;
        const fullMoonActive = isFullMoonDay();
        const fullMoonMagic = fullMoonActive ? FULL_MOON_MAGIC_ADD : 0;
        const moodInfo = getPackHappinessInfo();
        const moodMagic = moodInfo.magicAdd;
        const packMagicAura = getPackTraitBonuses().packMagicAura;
        const kongActive = state.kongTimer > 0;
        const kongTapBonusReady = kongActive && (tapNow - lastKongTapMagicAt >= KONG_TAP_MAGIC_COOLDOWN_MS);
        const manualMagicChance = Math.min(
          MAX_MAGIC_CHANCE,
          state.magicChance + magicBonus + decorMagic + weatherMagic + fullMoonMagic + moodMagic + packMagicAura
        );
        const naturalMagic = Math.random() < manualMagicChance;
        const cupMult = getActiveCupMult();
        const freeSnapsMult = getActiveFreeSnapsMult();
        const fullMoonBoneMult = fullMoonActive ? FULL_MOON_BONE_MULT : 1;
        const tapBones = computeManualTapBones({
          digPower: getEffectiveDigPower(),
          cupMult,
          freeSnapsMult,
          fullMoonBoneMult,
          prestigeBoneMult: getPrestigeBoneMult(getCurrentPrestigeBonus()),
          moodBoneMult: moodInfo.boneMult,
          weatherBoneMult: weather.boneMult,
          decorBoneMult: decorBonuses.payoutMult,
          treasureBoneMult: boneMult
        });

        dogs.forEach(d => {
          const t = getBreedTrait(d.breed);
          if (t.tapHypePaceBonus && t.tapHypePaceBonus > 0) {
            const wasActive = d.tapHypeTimer > 0;
            d.tapHypeTimer = t.tapHypeDuration || 10;
            if (!wasActive) {
              const dp = gridToScreen(d.gx, d.gy);
              addFloatingText(dp.x, dp.y - 34 * getScale(), 'Tap Hype!', '#ffeaa7');
            }
          }
        });

        tileRipples.push({
          gx: clampTileIndex(gridPos.gx),
          gy: clampTileIndex(gridPos.gy),
          age: 0,
          duration: 0.45,
          color: (kongTapBonusReady || naturalMagic) ? '#ffeaa7' : '#55efc4'
        });
        sfx.dig(getScreenPan(clickX));

        if (kongTapBonusReady) {
          lastKongTapMagicAt = tapNow;
          droppedBones.push({
            x: clickX - 5,
            y: clickY - 10,
            vx: -24 - Math.random() * 18,
            vy: -92,
            groundY: clickY + 5,
            age: 0,
            isMagic: false,
            value: tapBones
          });
          droppedBones.push({
            x: clickX + 6,
            y: clickY - 12,
            vx: 24 + Math.random() * 18,
            vy: -108,
            groundY: clickY + 5,
            age: 0,
            isMagic: true,
            value: scaleMagicDrop(1, getCurrentPrestigeBonus())
          });
        } else {
          droppedBones.push({
            x: clickX,
            y: clickY - 10,
            vx: (Math.random() - 0.5) * 40,
            vy: -95,
            groundY: clickY + 5,
            age: 0,
            isMagic: naturalMagic,
            value: naturalMagic ? scaleMagicDrop(1, getCurrentPrestigeBonus()) : tapBones
          });
        }
        state.totalDigsCount = (Number(state.totalDigsCount) || 0) + 1;
        state.totalTapsCount = (Number(state.totalTapsCount) || 0) + 1;
        const tapWeatherId = getCurrentWeather().id;
        if (tapWeatherId === 'rain' || tapWeatherId === 'heavyRain') {
          state.totalRainDigs = (Number(state.totalRainDigs) || 0) + 1;
        } else if (tapWeatherId === 'snow') {
          state.totalSnowDigs = (Number(state.totalSnowDigs) || 0) + 1;
        }
        recordDailyProgress('taps', 1);
        recordDailyProgress('digs', 1);
        refreshGoalBadges();
        notifyOnboarding('grass_tap');
      }
    }
  });

  const handlePointerAbort = (e: PointerEvent): void => {
    clearPointer(e);
    clearHoldTimer();
    cameraVelocity = 0;
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    requestSave();
  };
  canvas.addEventListener('pointercancel', handlePointerAbort);
  canvas.addEventListener('lostpointercapture', (e: PointerEvent) => {
    if (activePointers.has(e.pointerId)) {
      handlePointerAbort(e);
    }
  });

  const nav = createParkNavigation({
    getState: () => state,
    getDogs: () => dogs,
    getGridSize,
    getScale,
    getSnowGroundCover: () => snowGroundCover,
    getWaterBowlPos,
    hasGrandDoghousePlaced,
    getOccupiedTileMap,
    isDecorType: (key: string) => key in DECOR_CONFIG,
    gridToScreen,
    screenToGrid,
    worldTreats,
    tennisBall,
    frisbee,
    duck
  });
  const {
    getAvailableSlide,
    isNearSlideZone,
    TOY_CLEAR_MARGIN,
    isNearWaterBowl,
    isNearParkToy,
    pushToyClearOfRestingDogs,
    NAV_SUBDIV,
    NAV_CELL,
    NAV_AGENT_PAD,
    DOG_AVOID_RADIUS,
    DOG_MIN_SEPARATION,
    WATER_REST_MARGIN,
    getDogPersonalRadius,
    isSpotCrowdedByDog,
    getNavSize,
    invalidateNavCache,
    getDoghouseBlockedBounds,
    isInsideDoghouseObstacle,
    pushOutsideDoghouseObstacle,
    ensureNavCache,
    pointIntersectsObstacle,
    isPointBlockedByObstacle,
    pushOutsideAllObstacles,
    segmentIntersectsBox,
    segmentIntersectsCircle,
    segmentBlockedByObstacles,
    worldToNavCell,
    navCellToWorld,
    findNearestWalkableCell,
    isNearAnyWaterTile,
    isNearWaterTile,
    getLiquidWaterShorePush,
    segmentCrossesWater,
    segmentCrossesAnyWater,
    findNavPath,
    getReachableOpenPositions,
    nudgeEntitiesOutsideObstacles,
    BOWL_DRINK_DY_PX,
    getBreedDrinkReachPx,
    EAT_TREAT_DY_PX,
    getBreedTreatReachPx,
    getSideDrinkSpot,
    getAvailableWaterSource,
    getMaxWaterTiles,
    getWaterTileCount,
    isOuterEdgeTile,
    getWaterBlockingItemLabel,
    canPaintWaterAt,
    WATER_FREEZE_THRESHOLD,
    isWaterFrozen,
    isWaterTile,
    isLiquidWaterTile,
    isFrozenWaterTile,
    getOpenWaterTiles,
    getAvailableSwimSpot
  } = nav;

  const Dog = createDogClass({
    ctx,
    nav,
    sfx,
    particles,
    barkPopups,
    droppedBones,
    worldTreats,
    getState: () => state,
    getDogs: () => dogs,
    getScale,
    getGridSize,
    gridToScreen,
    getCenteredTilePos,
    getGridVectorScreenX,
    getGridVectorScreenY,
    getScreenPan,
    addFloatingText,
    awardPlayMood,
    addPackHappiness,
    getDogPetHappinessCooldownMs,
    getEffectiveBreedStats,
    getActiveXpBoostMult,
    getActiveTreatTypeCount: () => getActiveTreatTypeCount(),
    getActiveBaconPaceMult,
    getActiveCupMult,
    grantDogXp,
    getPackTraitBonuses,
    getPerkMultipliers,
    getCurrentWeather,
    getPackHappinessInfo,
    getDecorBonuses,
    getTreasurePityMultiplier,
    getDigMultiplier,
    getDogLevelBonusMult,
    getEffectiveDigPower,
    getCurrentPrestigeBonus,
    recordDailyProgress,
    recordWeeklyParkCare,
    triggerPerkDraft,
    refreshGoalBadges: () => refreshGoalBadges(),
    requestSave,
    onOnboardingEvent: (ev) => notifyOnboarding(ev),
    updateUI
  });

  const toyPhysics = createToyPhysicsController({
    nav,
    sfx,
    tennisBall,
    frisbee,
    duck,
    particles,
    getState: () => state,
    getDogs: () => dogs,
    getGridSize,
    getScale,
    gridToScreen,
    screenToGrid,
    getGridVectorScreenX,
    getScreenPan,
    getGridPan,
    awardPlayMood,
    getEffectiveBreedStats,
    getActiveXpBoostMult,
    grantDogXp,
    addFloatingText,
    requestSave,
    updateUI
  });

  function getTileStyle(gx: number, gy: number): TileStyle {
    return state.tileMap[`${gx},${gy}`] || 'grass';
  }

  function hasDiamondBowl(): boolean {
    return state.perks.some(p => p && (p.id === 'bp_6' || p.name === 'Diamond Bowl'));
  }

  let fountainAnimPhase = 0;
  let windmillSpinPhase = 0;

  const {
    drawIslandBase,
    drawIsometricTile,
    drawConnectedWaterLayer,
    drawTileGrassTufts,
    drawCachedStaticTerrain,
    drawTerrainSnowGlints
  } = createParkTerrainRenderer({
    ctx,
    getScale,
    getGridSize,
    getTileW,
    getTileH,
    gridToScreen,
    getTileStyle,
    getSnowGroundCover: () => snowGroundCover,
    getFountainAnimPhase: () => fountainAnimPhase,
    weatherWeights,
    tileDetails
  });

  const {
    drawDoghouse,
    drawGrandDoghouseManor,
    drawMiniSparkle,
    drawDogWaterBowl,
    drawParkSignpost,
    drawCustomTree,
    drawPineTree,
    drawFlowerPatch,
    drawWaterFountain,
    drawFireHydrant,
    drawGoldenFireHydrant,
    drawDogSlide,
    drawLampPost,
    drawCampfire,
    drawWindmill,
    drawGazebo,
    drawSteppingPath,
    drawParkFence,
    drawMushroomCluster,
    drawBoneSprite,
    drawWorldTreat,
    drawTennisBall,
    drawFrisbee,
    drawDuck
  } = createParkDecorRenderer({
    ctx,
    getState: () => state,
    weatherWeights,
    tennisBall,
    frisbee,
    duck,
    getScale,
    getGridSize,
    getCameraAngle: () => cameraAngle,
    gridToScreen,
    getCenteredTilePos,
    getSnowGroundCover: () => snowGroundCover,
    getFountainAnimPhase: () => fountainAnimPhase,
    getWindmillSpinPhase: () => windmillSpinPhase,
    getWaterBowlPos,
    getActiveParkName,
    getParkSignBounce: () => parkSignBounce,
    hasDiamondBowl,
    isAnyDogDrinking: () => dogs.some(d => d.state === 'DRINK' && d.drinkTarget?.kind === 'bowl'),
    isFreshBallActive,
    isFreshFrisbeeActive,
    isFreshDuckActive,
    isLiquidWaterTile
  });

  function dropTreatForActivePack(kind: WorldTreatKind): void {
    const cfg = WORLD_TREAT_CONFIG[kind];
    if (!cfg || dogs.length === 0) return;
    const scale = Math.max(0.01, getScale());
    const gridSize = getGridSize();

    dogs.forEach(dog => {
      // Stacking rule: at most 1 active treat of each kind on screen per dog at a time
      const existingSameKind = worldTreats.find(
        t => !t.consumed && t.ownerRosterId === dog.rosterId && t.kind === kind
      );
      if (existingSameKind) {
        if (existingSameKind.landed && !existingSameKind.beingEaten) {
          existingSameKind.vz = 42;
          existingSameKind.height = Math.max(existingSameKind.height, 1.5);
          existingSameKind.landed = false;
          existingSameKind.bounced = true;
        }
        dog.alertForTreat(existingSameKind);
        return;
      }

      const isSliding = (dog.state === 'SLIDE_CLIMB' || dog.state === 'SLIDE_DOWN') && Boolean(dog.slideTarget);
      let baseGx = dog.gx;
      let baseGy = dog.gy;
      if (isSliding && dog.slideTarget) {
        const landingPos = slideAlongToWorld(dog.slideTarget.gx, dog.slideTarget.gy, dog.slideTarget.rotation, 1.66);
        baseGx = Math.max(0.5, Math.min(gridSize - 0.5, landingPos.gx));
        baseGy = Math.max(0.5, Math.min(gridSize - 0.5, landingPos.gy));
      }
      const baseScreen = gridToScreen(baseGx, baseGy);

      const effectiveFacing = (dog.state === 'SLEEP' || dog.state === 'LAY' || dog.state === 'SIT')
        ? dog.sleepFacingRight
        : dog.facingRight;
      const faceSign = effectiveFacing ? 1 : -1;
      const reachPx = getBreedTreatReachPx(dog.breed);

      // If this dog already has other distinct treat types waiting, fan them neatly beside each other
      const otherActiveCount = worldTreats.filter(t => !t.consumed && t.ownerRosterId === dog.rosterId).length;
      const spreadPattern: Array<[number, number]> = [
        [0, 0],
        [7, 7],
        [-5, 9],
        [10, -4],
        [-6, -5],
        [4, 12]
      ];
      const [spreadX, spreadY] = spreadPattern[otherActiveCount % spreadPattern.length];

      // Place treat cleanly ahead and slightly toward the foreground (-EAT_TREAT_DY_PX) so it stays fully visible
      const rawGrid = screenToGrid(
        baseScreen.x + (faceSign * reachPx + spreadX) * scale,
        baseScreen.y + (-EAT_TREAT_DY_PX + spreadY) * scale
      );
      const clampedGx = Math.max(0.42, Math.min(gridSize - 0.42, rawGrid.gx));
      const clampedGy = Math.max(0.42, Math.min(gridSize - 0.42, rawGrid.gy));
      const safePos = isPointBlockedByObstacle(clampedGx, clampedGy, 0.04)
        ? pushOutsideAllObstacles(clampedGx, clampedGy, 0.07)
        : { gx: clampedGx, gy: clampedGy };

      const treat: WorldTreat = {
        id: nextWorldTreatId++,
        kind,
        ownerRosterId: dog.rosterId,
        gx: Math.max(0.42, Math.min(gridSize - 0.42, safePos.gx)),
        gy: Math.max(0.42, Math.min(gridSize - 0.42, safePos.gy)),
        height: 54 + Math.random() * 18,
        vz: 16 + Math.random() * 16,
        bounced: false,
        landed: false,
        eatDuration: cfg.minSec + Math.random() * (cfg.maxSec - cfg.minSec),
        eatElapsed: 0,
        beingEaten: false,
        consumed: false,
        age: 0,
        rot: (Math.random() - 0.5) * 0.28
      };

      worldTreats.push(treat);
      dog.alertForTreat(treat);
    });
  }

  function updateWorldTreats(dt: number): void {
    if (worldTreats.length === 0) return;
    const activeIds = new Set(dogs.map(d => d.rosterId));

    for (let i = worldTreats.length - 1; i >= 0; i--) {
      const t = worldTreats[i];
      t.age += dt;

      if (t.consumed || !activeIds.has(t.ownerRosterId) || (!t.beingEaten && t.age > 35)) {
        t.consumed = true;
        worldTreats.splice(i, 1);
        continue;
      }

      if (!t.landed) {
        t.vz -= 460 * dt;
        t.height += t.vz * dt;
        if (t.height <= 0) {
          t.height = 0;
          if (!t.bounced) {
            t.bounced = true;
            t.vz = 72 + Math.random() * 22;
            const pos = gridToScreen(t.gx, t.gy);
            const s = getScale();
            const crumbs = WORLD_TREAT_CONFIG[t.kind].crumbs;
            for (let k = 0; k < 3; k++) {
              particles.push({
                x: pos.x + (Math.random() - 0.5) * 10 * s,
                y: pos.y - 2 * s,
                vx: (Math.random() - 0.5) * 34,
                vy: -20 - Math.random() * 16,
                life: 0.34,
                maxLife: 0.34,
                color: crumbs[k % crumbs.length],
                size: 2.0 * s
              });
            }
          } else {
            t.vz = 0;
            t.landed = true;
          }
        }
      }
    }
  }

  function recruitDog(breed: string): void {
    initAudio();
    const hasPackRoom = canRecruitNewDog(state.parkExpanded, getTotalDogs(), BASE_MAX_DOGS, EXPANDED_MAX_DOGS);
    const hasBoxRoom = state.dogBox.length < DOG_BOX_MAX;
    if (!hasPackRoom && !hasBoxRoom) return;
    const normBreed = normalizeBreedKey(breed);
    const cfg = BREED_CONFIG[normBreed];
    const cost = state.costs[normBreed];
    if (state.bones >= cost) {
      spendRegularBones(cost);
      state.costs[normBreed] = computeNextCappedCost(cost, cfg.costMult, cfg.priceCap);

      const isShiny = Math.random() < getEffectiveSpawnShinyOdds();
      const chosenColor = isShiny ? SHINY_PALETTES[Math.floor(Math.random() * SHINY_PALETTES.length)] : null;

      const entry = createRosterEntry(normBreed, isShiny, chosenColor);
      recordOwnedBreed(normBreed);
      if (BREED_BY_KEY[normBreed]?.tier === 'working') {
        state.everRecruitedFieldBreed = true;
      }

      if (hasPackRoom) {
        state.roster.push(entry);
        syncBreedCountsFromRoster();
        spawnEntryOnCanvas(entry);
        if (state.roster.length >= BASE_MAX_DOGS) {
          state.everFullPack = true;
        }
        if (state.roster.length >= EXPANDED_MAX_DOGS) {
          state.everExpandedPack = true;
        }
      } else {
        state.dogBox.push(entry);
        showDogBoxNotice(`${entry.name} adopted straight into your Dog Box (${state.dogBox.length}/${DOG_BOX_MAX})!`);
        addFloatingText(
          viewportW * 0.5,
          viewportH * 0.34,
          `${entry.name} sent to Dog Box!`,
          isShiny ? '#ffeaa7' : '#a29bfe'
        );
      }

      if (isShiny) {
        state.everRecruitedShiny = true;
        state.totalShiniesFound = (Number(state.totalShiniesFound) || 0) + 1;
        if (getCurrentWeather().id === 'aurora') {
          state.auroraShiniesFound = (Number(state.auroraShiniesFound) || 0) + 1;
        }
        sfx.shiny();
      } else {
        sfx.upgrade();
      }

      updateUI();
      renderRosterTab();
      renderDogBoxTab();
      saveGame();
      notifyOnboarding('recruit_dog');
      syncOnboardingUI(true);
    }
  }

  let activeDogTierFilter: 'all' | BreedTier = 'all';

  function applyDogTierFilter(tier: 'all' | BreedTier, resetScroll = false): void {
    activeDogTierFilter = tier;
    const filterButtons = document.querySelectorAll<HTMLButtonElement>('#dogsTierFilters .dogs-tier-btn');
    filterButtons.forEach(btn => {
      const isActive = btn.dataset.dogTier === tier;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    const cards = document.querySelectorAll<HTMLElement>('#dogsShopList .dog-breed-card');
    cards.forEach(card => {
      const matches = tier === 'all' || card.dataset.dogTier === tier;
      card.classList.toggle('is-filtered-out', !matches);
    });

    if (resetScroll) {
      const modalBody = document.querySelector<HTMLElement>('#menuModal .modal-body');
      if (modalBody) modalBody.scrollTop = 0;
    }
  }

  function getBreedRoleSlug(roleTag: BreedRoleTag): string {
    return roleTag.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }

  function formatAdoptCompactRate(val: number): string {
    if (!Number.isFinite(val) || val <= 0) return '0';
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
    if (val >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
    if (val >= 1_000) return `${(val / 1_000).toFixed(2)}K`;
    if (val >= 100) return Math.round(val).toLocaleString();
    if (val >= 10) return val.toFixed(1);
    return val.toFixed(2);
  }

  interface AdoptShopRateContext {
    weather: WeatherConfig;
    auraCtx: PackAuraContext;
    basePackTraits: PackTraitBonuses;
    effectiveDigPower: number;
    basePackDigMult: number;
    baseVisualPaceWithoutPackPace: number;
    baseMagicWithoutPackAura: number;
    prestigeMagicMult: number;
    isHighMood: boolean;
    expandedWalkMult: number;
    avgWalkDist: number;
    hasSlide: boolean;
    slideAvail: number;
    pDrink: number;
    hasWaterTiles: boolean;
    pSwim: number;
    avgSwimDurationSec: number;
    avgSwimCooldownSec: number;
    avgNapCooldownSec: number;
  }

  function getAdoptShopRateContext(useLive = true): AdoptShopRateContext {
    const weather = getCurrentWeather();
    const avgSwimDurationSec = (SWIM_DURATION_MIN_SEC + SWIM_DURATION_MAX_SEC) * 0.5;
    const avgSwimCooldownSec = (SWIM_COOLDOWN_MIN_SEC + SWIM_COOLDOWN_MAX_SEC) * 0.5;
    const avgNapCooldownSec = (DAY_SLEEP_COOLDOWN_MIN_SEC + DAY_SLEEP_COOLDOWN_MAX_SEC) * 0.5;

    if (!useLive) {
      const auraCtx: PackAuraContext = {
        weatherId: weather.id,
        anyTreatActive: false,
        moodTier: 'cozy',
        isMaxHappiness: false,
        maxActiveDogs: BASE_MAX_DOGS
      };
      return {
        weather,
        auraCtx,
        basePackTraits: computePackTraitBonuses([], auraCtx),
        effectiveDigPower: 1,
        basePackDigMult: 1,
        baseVisualPaceWithoutPackPace: weather.digSpeedMult,
        baseMagicWithoutPackAura: BASE_MAGIC_CHANCE + weather.magicAdd,
        prestigeMagicMult: 1,
        isHighMood: false,
        expandedWalkMult: 1,
        avgWalkDist: 0.54 * (BASE_GRID_SIZE - 1.24),
        hasSlide: false,
        slideAvail: 1,
        pDrink: 0.10,
        hasWaterTiles: false,
        pSwim: 0,
        avgSwimDurationSec,
        avgSwimCooldownSec,
        avgNapCooldownSec
      };
    }

    const fullMoonActive = isFullMoonDay();
    const fullMoonMagicAdd = fullMoonActive ? FULL_MOON_MAGIC_ADD : 0;
    const moodInfo = getPackHappinessInfo();
    const isHighMood = moodInfo.tier === 'joyful' || moodInfo.tier === 'ecstatic';
    const isMaxHappiness = getPackHappinessCap() >= 100 && moodInfo.roundedPct >= 100;
    const auraCtx: PackAuraContext = {
      weatherId: weather.id,
      anyTreatActive: false,
      moodTier: moodInfo.tier,
      isMaxHappiness,
      maxActiveDogs: state.parkExpanded ? EXPANDED_MAX_DOGS : BASE_MAX_DOGS
    };
    const basePackTraits = getPackTraitBonuses(auraCtx);
    const { workBonus, magicBonus, paceMult: treasurePaceMult } = getPerkMultipliers();
    const decorBonuses = getDecorBonuses();
    const packDigMult = getDigMultiplier({
      cupActive: false,
      feastActive: false,
      baconActive: false,
      kongActive: false,
      xpTreatActive: false,
      freeSnapsActive: false,
      anyTreatActive: false,
      weatherOverride: weather,
      fullMoonOverride: fullMoonActive
    });
    const basePackDigMult = packDigMult / Math.max(0.01, 1 + basePackTraits.packBoneAura);
    const baseVisualPaceWithoutPackPace =
      Math.min(1.6, 1 + Math.log1p(Math.max(0, workBonus - 1)) * 0.25) *
      weather.digSpeedMult *
      moodInfo.paceMult *
      decorBonuses.paceMult *
      treasurePaceMult;
    const baseMagicWithoutPackAura =
      state.magicChance +
      magicBonus +
      decorBonuses.magicAdd +
      weather.magicAdd +
      fullMoonMagicAdd +
      moodInfo.magicAdd;

    const packCount = Math.max(1, state.roster.length);
    const expandedWalkMult = state.parkExpanded ? 1 + PARK_EXPANSION_WALK_BONUS : 1;
    const avgWalkDist = 0.54 * (getGridSize() - 1.24);
    const hasSlide = (state.placedDecorations || []).some(d => d.type === 'slide');
    const slideAvail = 1 / Math.max(1, 1 + (packCount - 1) * 0.12);
    const waterSources = 1 + (state.placedDecorations || []).filter(d => d.type === 'fountain').length;
    const drinkAvail = Math.min(1, waterSources / Math.max(1, packCount * 0.22));
    const pDrink = 0.10 * drinkAvail;
    const openWaterCount = getOpenWaterTiles().length;
    const hasWaterTiles = openWaterCount > 0;
    const swimAvail = hasWaterTiles ? Math.min(1, openWaterCount / Math.max(1, packCount * 0.18)) : 0;
    const pSwim = SWIM_TRIGGER_CHANCE * swimAvail;

    return {
      weather,
      auraCtx,
      basePackTraits,
      effectiveDigPower: getEffectiveDigPower(),
      basePackDigMult,
      baseVisualPaceWithoutPackPace,
      baseMagicWithoutPackAura,
      prestigeMagicMult: getPrestigeMagicMult(getCurrentPrestigeBonus()),
      isHighMood,
      expandedWalkMult,
      avgWalkDist,
      hasSlide,
      slideAvail,
      pDrink,
      hasWaterTiles,
      pSwim,
      avgSwimDurationSec,
      avgSwimCooldownSec,
      avgNapCooldownSec
    };
  }

  function estimateAdoptBreedLiveRates(
    breed: BreedDefinition,
    ctx: AdoptShopRateContext,
    ownedEntry?: RosterEntry
  ): { bonesPerHour: number; magicPerHour: number } {
    const trait = breed.trait;
    const weather = ctx.weather;
    const weatherMatch = getMatchingWeatherAffinity(trait, weather.id);
    const ownsBreedInPark = ownedEntry
      ? state.roster.some(d => d.id === ownedEntry.id)
      : state.roster.some(d => d.breed === breed.key);
    const packTraits = ownsBreedInPark
      ? ctx.basePackTraits
      : computePackTraitBonuses([...state.roster, { breed: breed.key }], ctx.auraCtx);

    const effStats = ownedEntry ? getEffectiveBreedStats(ownedEntry) : null;
    const pupWalkMult = effStats ? effStats.walkMult : breed.walkMult;
    const pupDigSec = effStats ? effStats.digSec : breed.digSec;
    const pupBoneYield = effStats ? effStats.boneYield : breed.payoutMult;
    const pupMagicBonus = effStats ? effStats.magicBonus : breed.magicBonus;
    const pupLevelMult = ownedEntry ? getDogLevelBonusMult(ownedEntry) : 1;
    const pupShinyMagicMult = ownedEntry?.isShiny ? 1 + SHINY_MAGIC_BONE_BONUS : 1;

    const walkMult = Math.max(0.5, pupWalkMult) * ctx.expandedWalkMult * weather.walkSpeedMult;
    const digRateMult = 1 + (trait.digSpeedBonus || 0) + packTraits.packDigSpeedAura;
    const baseVisualPace = ctx.baseVisualPaceWithoutPackPace * (1 + packTraits.packPaceAura);
    const baseDogVisualPace = baseVisualPace * (1 + (weatherMatch?.paceBonus || 0));

    const rawNapChance = 0.14 * (trait.napChanceMult ?? 1);
    const napChance = rawNapChance <= 0 ? 0 : Math.max(0.02, Math.min(0.32, rawNapChance));
    const avgNapSec = (DAY_SLEEP_MIN_SEC + DAY_SLEEP_MAX_SEC) * 0.5 * (trait.napDurationMult ?? 1);
    const drinkBoostSec = 18 * (trait.drinkBoostDurationMult ?? 1);

    const digChance = 0.42;
    const strollsPerDig = (1 - digChance) / digChance;

    const calcCore = (vPace: number, effNapPerRoll: number) => {
      const pExit = Math.max(0.25, 0.64 - effNapPerRoll);
      const preWalkRestSec =
        (0.20 / pExit) * (4.85 + 1.45 / vPace) +
        (0.16 / pExit) * (5.90 + 1.60 / vPace);
      const postStrollSec =
        0.35 * (4.85 + 1.45 / vPace) +
        0.20 * (5.90 + 1.60 / vPace) +
        0.45 * (2.30 / vPace);
      const avgWalkSec = ctx.avgWalkDist / (walkMult * vPace);
      const baseDigSec = (pupDigSec || 1.5) / (vPace * digRateMult);
      const avgDigSec =
        trait.quickBurrowEvery && trait.quickBurrowEvery > 1
          ? (baseDigSec * (trait.quickBurrowEvery - 1) + 0.25) / trait.quickBurrowEvery
          : baseDigSec;
      const digBranchSec = avgWalkSec + avgDigSec + 2.0 / vPace + preWalkRestSec;
      const strollBranchSec = avgWalkSec + postStrollSec + preWalkRestSec;
      const activeDigCycleSec = digBranchSec + strollsPerDig * strollBranchSec;
      const avgDecisionGapSec = activeDigCycleSec / (1 + strollsPerDig);
      const avgIdleRollGapSec = avgDecisionGapSec * pExit;
      return { preWalkRestSec, avgWalkSec, activeDigCycleSec, avgDecisionGapSec, avgIdleRollGapSec };
    };

    const p1 = calcCore(baseDogVisualPace, napChance > 0 ? 0.05 : 0);
    const drinkAction1 = p1.avgWalkSec + 2.55 + 0.65 / baseDogVisualPace + p1.preWalkRestSec;
    const drinkWaitDecisions = 1 / Math.max(0.01, ctx.pDrink) - 0.5;
    const drinkCycle1 = 70 + drinkWaitDecisions * p1.avgDecisionGapSec + drinkAction1;
    const hydratedShare = Math.min(0.45, drinkBoostSec / Math.max(1, drinkCycle1));

    const slideAction1 = p1.avgWalkSec + 1.40 + 1.15 / baseDogVisualPace + p1.preWalkRestSec;
    const slideWaitDecisions = 1 / Math.max(0.01, 0.32 * ctx.slideAvail) - 0.5;
    const slideCycle1 = 20 + slideWaitDecisions * p1.avgDecisionGapSec + slideAction1;
    const slideRushShare1 = ctx.hasSlide ? Math.min(0.65, SLIDE_RUSH_DURATION_SEC / Math.max(1, slideCycle1)) : 0;

    const dogVisualPace =
      baseDogVisualPace * (1 + 0.18 * hydratedShare) * (1 + SLIDE_RUSH_PACE_BONUS * slideRushShare1);

    let effNapPerRoll = 0;
    let napWaitRolls = Infinity;
    if (napChance > 0) {
      const napAction1 = avgNapSec + 1.70 / dogVisualPace;
      napWaitRolls = 1 / Math.max(0.01, napChance * (1 - hydratedShare)) - 0.5;
      const napCycle1 = ctx.avgNapCooldownSec + napWaitRolls * p1.avgIdleRollGapSec + napAction1;
      const rollsPerNapCycle = Math.max(1, (napCycle1 - napAction1) / Math.max(0.5, p1.avgIdleRollGapSec));
      effNapPerRoll = Math.min(0.22, 1 / rollsPerNapCycle);
    }

    const p2 = calcCore(dogVisualPace, effNapPerRoll);
    const drinkActionSec = p2.avgWalkSec + 2.55 + 0.65 / dogVisualPace + p2.preWalkRestSec;
    const avgDrinkCycleSec = 70 + drinkWaitDecisions * p2.avgDecisionGapSec + drinkActionSec;
    const drinkTimeShare = Math.min(0.18, drinkActionSec / Math.max(1, avgDrinkCycleSec));

    const slideActionSec = p2.avgWalkSec + 1.40 + 1.15 / dogVisualPace + p2.preWalkRestSec;
    const avgSlideCycleSec = 20 + slideWaitDecisions * p2.avgDecisionGapSec + slideActionSec;
    const slideTimeShare = ctx.hasSlide ? Math.min(0.26, slideActionSec / Math.max(1, avgSlideCycleSec)) : 0;
    const slideRushShare = ctx.hasSlide ? Math.min(0.65, SLIDE_RUSH_DURATION_SEC / Math.max(1, avgSlideCycleSec)) : 0;

    let swimTimeShare = 0;
    let swimBoostShare = 0;
    if (ctx.hasWaterTiles && ctx.pSwim > 0) {
      const swimActionSec = p2.avgWalkSec + ctx.avgSwimDurationSec;
      const swimWaitDecisions = 1 / Math.max(0.01, ctx.pSwim) - 0.5;
      const avgSwimCycleSec = ctx.avgSwimCooldownSec + swimWaitDecisions * p2.avgDecisionGapSec + swimActionSec;
      swimTimeShare = Math.min(0.14, swimActionSec / Math.max(1, avgSwimCycleSec));
      swimBoostShare = Math.min(0.50, SWIM_BOOST_DURATION_SEC / Math.max(1, avgSwimCycleSec));
    }

    let avgNapCycleSec = Infinity;
    let napTimeShare = 0;
    if (napChance > 0) {
      const napActionSec = avgNapSec + 1.70 / dogVisualPace;
      avgNapCycleSec = ctx.avgNapCooldownSec + napWaitRolls * p2.avgIdleRollGapSec + napActionSec;
      napTimeShare = Math.min(0.32, napActionSec / Math.max(1, avgNapCycleSec));
    }

    const nonDigTimeShare = Math.min(0.70, drinkTimeShare + slideTimeShare + swimTimeShare + napTimeShare);
    const cycleSec = p2.activeDigCycleSec / Math.max(0.25, 1 - nonDigTimeShare);
    const digsPerHour = 3600 / Math.max(0.5, cycleSec);

    const magicChanceTotal = Math.min(
      MAX_MAGIC_CHANCE,
      ctx.baseMagicWithoutPackAura +
        packTraits.packMagicAura +
        (weatherMatch?.magicAdd || 0) +
        (pupMagicBonus || 0)
    );
    const regularShare = Math.max(0, 1 - magicChanceTotal);

    let personalBoneMult = 1;
    if (slideRushShare > 0) personalBoneMult *= 1 + SLIDE_RUSH_BONE_BONUS * slideRushShare;
    if (swimBoostShare > 0) personalBoneMult *= 1 + SWIM_BOOST_BONE_BONUS * swimBoostShare;
    if (ctx.isHighMood && trait.happyMoodBoneBonus) personalBoneMult *= 1 + trait.happyMoodBoneBonus;
    if (weatherMatch?.boneBonus) personalBoneMult *= 1 + weatherMatch.boneBonus;
    if (trait.digStreakStep && trait.digStreakMax) {
      const maxStacks = Math.max(1, Math.round(trait.digStreakMax / trait.digStreakStep));
      const avgStacks = !Number.isFinite(avgNapCycleSec)
        ? maxStacks
        : (() => {
            const awakeNapSec = Math.max(cycleSec, avgNapCycleSec - avgNapSec);
            const expectedRegDigsPerNap = Math.max(1, (awakeNapSec / Math.max(0.5, cycleSec)) * regularShare);
            return expectedRegDigsPerNap <= maxStacks + 1
              ? (expectedRegDigsPerNap - 1) * 0.5
              : (maxStacks * (maxStacks + 1) * 0.5 + (expectedRegDigsPerNap - maxStacks - 1) * maxStacks) /
                  expectedRegDigsPerNap;
          })();
      personalBoneMult *= 1 + Math.max(0, avgStacks) * trait.digStreakStep;
    }

    const effectivePackDigMult = ctx.basePackDigMult * (1 + packTraits.packBoneAura);
    const baseRawBones = ctx.effectiveDigPower * pupBoneYield * pupLevelMult * effectivePackDigMult * personalBoneMult;
    const normalDigBones = Math.max(1, Math.round(baseRawBones * 10) / 10);
    const personalLuckyChance =
      trait.luckyDigChance && trait.luckyDigMult && trait.luckyDigMult > 1 ? trait.luckyDigChance : 0;
    const personalLuckyBones =
      personalLuckyChance > 0 ? Math.max(1, Math.round(baseRawBones * (trait.luckyDigMult || 1) * 10) / 10) : normalDigBones;
    const packLuckyTriggeredChance =
      packTraits.packLuckyDigChance > 0 && packTraits.packLuckyDigMult > 1
        ? (1 - personalLuckyChance) * packTraits.packLuckyDigChance
        : 0;
    const packLuckyBones =
      packLuckyTriggeredChance > 0
        ? Math.max(1, Math.round(baseRawBones * packTraits.packLuckyDigMult * 10) / 10)
        : normalDigBones;
    const normalDigShare = Math.max(0, 1 - personalLuckyChance - packLuckyTriggeredChance);
    const bonesPerRegularDig =
      normalDigShare * normalDigBones +
      personalLuckyChance * personalLuckyBones +
      packLuckyTriggeredChance * packLuckyBones;

    const magicPerDrop = pupShinyMagicMult * ctx.prestigeMagicMult;
    const extraMagicRate = Math.min(1, trait.extraMagicChance || 0) * ctx.prestigeMagicMult;
    const bonesPerHour = digsPerHour * regularShare * bonesPerRegularDig;
    const magicPerHour = digsPerHour * (magicChanceTotal * magicPerDrop + regularShare * extraMagicRate);

    return { bonesPerHour, magicPerHour };
  }

  function formatAdoptOutputHtml(
    breed: BreedDefinition,
    rateCtx: AdoptShopRateContext,
    ownedEntry?: RosterEntry
  ): string {
    const activeWeatherId = rateCtx.weather.id;
    const weatherMatch = getMatchingWeatherAffinity(breed.trait, activeWeatherId);
    const packWeatherMatch = getMatchingPackWeatherAura(breed.trait, activeWeatherId);
    const weatherClass = ` is-weather-boosted weather-${activeWeatherId}`;
    const weatherIconKey = WEATHER_TYPES[activeWeatherId]?.icon || null;
    const weatherBadgeHtml = weatherIconKey
      ? `<span class="breed-rate-weather-icon" aria-hidden="true">${uiIconHtml(weatherIconKey)}</span>`
      : '';

    const rates = estimateAdoptBreedLiveRates(breed, rateCtx, ownedEntry);
    const bonesStr = `${formatAdoptCompactRate(rates.bonesPerHour)}/hr`;
    const magicStr = `${rates.magicPerHour >= 100 ? Math.round(rates.magicPerHour).toLocaleString() : rates.magicPerHour.toFixed(1)}/hr`;

    const bonesBoosted = Boolean(
      (weatherMatch && ((weatherMatch.boneBonus || 0) > 0 || (weatherMatch.paceBonus || 0) > 0)) ||
      (packWeatherMatch &&
        ((packWeatherMatch.boneBonus || 0) > 0 ||
          (packWeatherMatch.paceBonus || 0) > 0 ||
          (packWeatherMatch.digSpeedBonus || 0) > 0 ||
          ((packWeatherMatch.luckyDigChance || 0) > 0 && (packWeatherMatch.luckyDigMult || 1) > 1)))
    );
    const magicBoosted = Boolean(
      (weatherMatch && ((weatherMatch.magicAdd || 0) > 0 || (weatherMatch.paceBonus || 0) > 0)) ||
      (packWeatherMatch &&
        ((packWeatherMatch.magicAdd || 0) > 0 ||
          (packWeatherMatch.paceBonus || 0) > 0 ||
          (packWeatherMatch.digSpeedBonus || 0) > 0))
    );
    const treasureWeatherBonus = packWeatherMatch?.treasureBonus || 0;
    const treasureBoosted = treasureWeatherBonus > 0;

    const effTreasureMult =
      (breed.treasureChance / BASE_TREASURE_CHANCE) *
      (breed.trait.personalTreasureMult || 1) *
      (1 + treasureWeatherBonus);
    const roundedTreasureMult = Number(effTreasureMult.toFixed(2));
    const treasureStr = `${roundedTreasureMult}x`;

    const levelLabel = ownedEntry ? `at Level ${ownedEntry.level}` : 'at Level 1';
    const bonesTitle = bonesBoosted
      ? `Estimated Bones per hour ${levelLabel} (boosted by active weather bonus)`
      : `Estimated Bones per hour ${levelLabel} with current park bonuses`;
    const magicTitle = magicBoosted
      ? `Estimated Magic Bones per hour ${levelLabel} (boosted by active weather bonus)`
      : `Estimated Magic Bones per hour ${levelLabel}`;
    const treasureTitle = treasureBoosted
      ? `Treasure odds multiplier (${treasureStr} with active weather bonus)`
      : `Treasure odds multiplier (${treasureStr} base odds${breed.trait.personalTreasureMult ? ', including personal trait' : ''})`;

    return `
      <span class="breed-rate-item rate-bones${bonesBoosted ? weatherClass : ''}" title="${bonesTitle}">
        ${uiIconHtml('bone')}<strong>${bonesStr}</strong>${bonesBoosted ? weatherBadgeHtml : ''}
      </span>
      <span class="breed-rate-item rate-magic${magicBoosted ? weatherClass : ''}" title="${magicTitle}">
        ${uiIconHtml('magicBone')}<strong>${magicStr}</strong>${magicBoosted ? weatherBadgeHtml : ''}
      </span>
      <span class="breed-rate-item rate-treasure${treasureBoosted ? weatherClass : ''}" title="${treasureTitle}">
        ${uiIconHtml('trophy')}<strong>${treasureStr}</strong>${treasureBoosted ? weatherBadgeHtml : ''}
      </span>
    `;
  }

  function formatOwnedPupOutputHtml(entry: RosterEntry): string {
    const breed = BREED_BY_KEY[normalizeBreedKey(entry.breed)] || BREED_BY_KEY.aussie;
    return formatAdoptOutputHtml(breed, getAdoptShopRateContext(true), entry);
  }

  function renderDogsShop(useLiveRates = true): void {
    const listEl = document.getElementById('dogsShopList');
    if (!listEl) return;
    listEl.innerHTML = '';
    const rateCtx = getAdoptShopRateContext(useLiveRates);

    BREED_LIST.forEach(breed => {
      const capBreed = breed.key.charAt(0).toUpperCase() + breed.key.slice(1);
      const roleSlug = getBreedRoleSlug(breed.roleTag);

      const card = document.createElement('div');
      card.className = 'shop-card dog-breed-card';
      card.dataset.dogTier = breed.tier;
      const portraitUrl = getDogPortraitDataUrl(breed.key, breed.tier);
      card.innerHTML = `
        <div class="shop-art-thumb dog-portrait-thumb tier-${breed.tier}" aria-hidden="true">
          <img class="shop-art-img" src="${portraitUrl}" alt="" />
        </div>
        <div class="shop-info">
          <div class="breed-title-row">
            <h3>${breed.name}</h3>
            <span class="breed-role-tag role-${roleSlug}">${breed.roleTag}</span>
          </div>
          <p class="breed-role">${breed.role}</p>
          ${formatBreedTraitHtml(breed.key, false)}
          <div class="breed-output-strip" id="rates${capBreed}" aria-label="Estimated solo output">${formatAdoptOutputHtml(breed, rateCtx)}</div>
          <span class="shop-owned">Owned: <span id="count${capBreed}">0</span></span>
        </div>
        <button type="button" class="action-btn" id="btnSummon${capBreed}">
          <span class="btn-name">Adopt</span>
          <span class="btn-cost" id="cost${capBreed}">${boneInlineHtml(breed.cost.toLocaleString())}</span>
        </button>
      `;

      const summonBtn = card.querySelector<HTMLButtonElement>(`#btnSummon${capBreed}`);
      summonBtn?.addEventListener('click', () => recruitDog(breed.key));
      listEl.appendChild(card);
    });

    applyDogTierFilter(activeDogTierFilter, false);
  }

  document.querySelectorAll<HTMLButtonElement>('#dogsTierFilters .dogs-tier-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const rawTier = btn.dataset.dogTier || 'all';
      const tier: 'all' | BreedTier =
        rawTier === 'small' || rawTier === 'working' || rawTier === 'athletic' || rawTier === 'giant'
          ? rawTier
          : 'all';
      applyDogTierFilter(tier, true);
    });
  });

  renderDogsShop(false);

  function buyTimedTreat(treatKey: string, costKey: string): void {
    const cfg = TREAT_STACK_MAP[treatKey];
    const econ = TREAT_CONFIG[costKey];
    if (!cfg || !econ) return;
    if (isTreatAtMaxDuration(treatKey)) return;

    const cost = getTreatCost(costKey);
    state.costs[costKey] = cost;
    if (state.bones >= cost) {
      spendRegularBones(cost);
      const maxDur = getTreatMaxDuration(treatKey);
      const prevTimer = Number(state[cfg.timerKey]) || 0;
      const nextTimer = Math.min(maxDur, prevTimer + cfg.duration);
      state[cfg.timerKey] = nextTimer;
      state[cfg.stackKey] = Math.min(TIMED_TREAT_MAX_STACKS, Math.max(1, Math.ceil(nextTimer / cfg.duration)));
      if (treatKey === 'feast') {
        state.feastAnimTimer = 1.5;
      }
      state.lastTreatAt = Date.now();
      addPackHappiness(8);
      state.totalTreatsCount = (Number(state.totalTreatsCount) || 0) + 1;
      recordTreatServedMetrics(treatKey, dogs.length);
      recordDailyProgress('treats', 1);
      recordWeeklyParkCare('treat');
      dropTreatForActivePack(treatKey as WorldTreatKind);
      sfx.treat();
      updateUI();
      saveGame();
      notifyOnboarding('give_treat');
    }
  }

  document.getElementById('btnTreatFree')?.addEventListener('click', () => {
    initAudio();
    const now = Date.now();
    if (getFreeTreatCooldownMs(now) > 0) return;
    const prevMood = Math.round(getPackHappinessInfo().value);
    const moodCap = getPackHappinessCap();
    state.lastFreeTreatAt = now;
    state.lastTreatAt = now;
    addPackHappiness(FREE_TREAT_HAPPINESS_GAIN);
    const nextMood = Math.round(getPackHappinessInfo().value);
    const gainedMood = Math.max(0, nextMood - prevMood);
    state.totalTreatsCount = (Number(state.totalTreatsCount) || 0) + 1;
    recordTreatServedMetrics('free', dogs.length);
    recordDailyProgress('treats', 1);
    recordWeeklyParkCare('treat', now);
    dropTreatForActivePack('free');
    sfx.treat();
    notifyOnboarding('give_treat');
    const s = getScale();
    dogs.forEach(d => {
      d.petBounce = Math.max(d.petBounce, 0.35);
      const p = gridToScreen(d.gx, d.gy);
      for (let i = 0; i < 3; i++) {
        particles.push({
          x: p.x + (Math.random() - 0.5) * 18 * s,
          y: p.y - (20 + d.slideElevation) * s,
          vx: (Math.random() - 0.5) * 28,
          vy: -40 - Math.random() * 20,
          life: 0.75,
          maxLife: 0.75,
          color: '#ff9ff3',
          size: 5,
          isHeart: true
        });
      }
    });
    const hitCap = gainedMood > 0 && gainedMood < FREE_TREAT_HAPPINESS_GAIN && nextMood >= Math.round(moodCap);
    const moodPrefix = gainedMood > 0
      ? (hitCap ? `+${gainedMood} Mood (Max!)` : `+${gainedMood} Mood!`)
      : 'Happy Pack!';
    const moodText = `${moodPrefix} • +10% Bones (10m)`;
    addFloatingText(viewportW / 2, Math.max(110, viewportH * 0.24), moodText, '#ff9ff3', 'center', 'heart');
    updateUI();
    saveGame();
  });

  document.getElementById('btnToyBones')?.addEventListener('click', () => {
    initAudio();
    const now = Date.now();
    if (state.digPower >= MAX_DIG_POWER) {
      if (isFreshBallActive(now)) return;
      const freshCost = getFreshToyCost('ball');
      if (state.bones >= freshCost) {
        spendRegularBones(freshCost);
        state.freshBallUntil = now + FRESH_BALL_DURATION_MS;
        state.hasTennisBall = true;
        state.totalFreshToyBoosts = (Number(state.totalFreshToyBoosts) || 0) + 1;
        addPackHappiness(FRESH_TOY_HAPPINESS_GAIN);
        sfx.upgrade();
        updateUI();
        saveGame();
        notifyOnboarding('buy_toy');
      }
      return;
    }
    const econ = TOY_CONFIG.toyBones;
    if (state.bones >= state.costs.toyBones) {
      spendRegularBones(state.costs.toyBones);
      state.digPower = Math.min(MAX_DIG_POWER, Math.round((state.digPower + TENNIS_BALL_FLAT_GAIN) * 10) / 10);
      state.costs.toyBones = computeNextCappedCost(state.costs.toyBones, econ.costMult, econ.priceCap);
      state.hasTennisBall = true;
      addPackHappiness(4);
      sfx.upgrade();
      updateUI();
      saveGame();
      notifyOnboarding('buy_toy');
    }
  });

  document.getElementById('btnToyIdle')?.addEventListener('click', () => {
    initAudio();
    const now = Date.now();
    if (state.idleMultiplier >= MAX_IDLE_MULTIPLIER) {
      if (isFreshDuckActive(now)) return;
      const freshCost = getFreshToyCost('duck');
      if (state.bones >= freshCost) {
        spendRegularBones(freshCost);
        state.freshDuckUntil = now + FRESH_DUCK_DURATION_MS;
        state.hasDuck = true;
        state.totalFreshToyBoosts = (Number(state.totalFreshToyBoosts) || 0) + 1;
        addPackHappiness(FRESH_TOY_HAPPINESS_GAIN);
        sfx.upgrade();
        updateUI();
        saveGame();
        notifyOnboarding('buy_toy');
      }
      return;
    }
    const econ = TOY_CONFIG.toyIdle;
    if (state.bones >= state.costs.toyIdle && state.idleMultiplier < MAX_IDLE_MULTIPLIER) {
      spendRegularBones(state.costs.toyIdle);
      state.idleMultiplier = Math.min(MAX_IDLE_MULTIPLIER, Math.round((state.idleMultiplier + DUCK_IDLE_STEP) * 1000) / 1000);
      state.costs.toyIdle = computeNextCappedCost(state.costs.toyIdle, econ.costMult, econ.priceCap);
      state.hasDuck = true;
      addPackHappiness(4);
      sfx.upgrade();
      updateUI();
      saveGame();
      notifyOnboarding('buy_toy');
    }
  });

  document.getElementById('btnToySpeed')?.addEventListener('click', () => {
    initAudio();
    const now = Date.now();
    if (state.speedMultiplier >= MAX_SPEED_MULTIPLIER) {
      if (isFreshFrisbeeActive(now)) return;
      const freshCost = getFreshToyCost('frisbee');
      if (state.bones >= freshCost) {
        spendRegularBones(freshCost);
        state.freshFrisbeeUntil = now + FRESH_FRISBEE_DURATION_MS;
        state.hasFrisbee = true;
        state.totalFreshToyBoosts = (Number(state.totalFreshToyBoosts) || 0) + 1;
        addPackHappiness(FRESH_TOY_HAPPINESS_GAIN);
        sfx.upgrade();
        updateUI();
        saveGame();
        notifyOnboarding('buy_toy');
      }
      return;
    }
    const econ = TOY_CONFIG.toySpeed;
    if (state.bones >= state.costs.toySpeed) {
      spendRegularBones(state.costs.toySpeed);
      state.speedMultiplier = Math.min(MAX_SPEED_MULTIPLIER, Math.round(state.speedMultiplier * FRISBEE_SPEED_STEP * 1000) / 1000);
      state.costs.toySpeed = computeNextCappedCost(state.costs.toySpeed, econ.costMult, econ.priceCap);
      state.hasFrisbee = true;
      addPackHappiness(4);
      sfx.upgrade();
      updateUI();
      saveGame();
      notifyOnboarding('buy_toy');
    }
  });

  document.getElementById('btnTreatXp')?.addEventListener('click', () => {
    initAudio();
    buyTimedTreat('xp', 'treatXp');
  });

  document.getElementById('btnTreatKong')?.addEventListener('click', () => {
    initAudio();
    buyTimedTreat('kong', 'treatKong');
  });

  document.getElementById('btnTreatCup')?.addEventListener('click', () => {
    initAudio();
    buyTimedTreat('cup', 'treatCup');
  });

  document.getElementById('btnTreatFeast')?.addEventListener('click', () => {
    initAudio();
    buyTimedTreat('feast', 'treatFeast');
  });

  document.getElementById('btnTreatBacon')?.addEventListener('click', () => {
    initAudio();
    buyTimedTreat('bacon', 'treatBacon');
  });

  function formatTimedTreatCostHtml(cost: number, timer: number, treatKey: string, configKey: string): string {
    const resolvedCost = cost > 0 ? cost : getTreatCost(configKey);
    const secs = Math.ceil(Math.max(0, timer));
    if (isTreatAtMaxDuration(treatKey)) {
      return secs > 0 ? `MAX | ${secs}s` : 'MAX';
    }
    const baseHtml = boneInlineHtml(resolvedCost.toLocaleString());
    if (secs > 0) {
      return `${baseHtml} | ${secs}s`;
    }
    return baseHtml;
  }

  function refreshTreatButtonStates(nowMs = Date.now(), untreatedBpm?: number): void {
    const baseBpm = typeof untreatedBpm === 'number' ? untreatedBpm : getUntreatedPackBonesPerMin();
    const freeRemMs = getFreeTreatCooldownMs(nowMs);
    const btnTreatFree = document.getElementById('btnTreatFree') as HTMLButtonElement | null;
    if (btnTreatFree) btnTreatFree.disabled = freeRemMs > 0;
    const costTreatFreeEl = document.getElementById('costTreatFree');
    if (costTreatFreeEl) {
      costTreatFreeEl.textContent = freeRemMs > 0 ? `Active • ${formatPetCooldownShort(freeRemMs)}` : 'Free';
    }
    const btnTreatKong = document.getElementById('btnTreatKong') as HTMLButtonElement | null;
    if (btnTreatKong) btnTreatKong.disabled = state.bones < getTreatCost('treatKong', baseBpm) || isTreatAtMaxDuration('kong');
    const btnTreatBacon = document.getElementById('btnTreatBacon') as HTMLButtonElement | null;
    if (btnTreatBacon) btnTreatBacon.disabled = state.bones < getTreatCost('treatBacon', baseBpm) || isTreatAtMaxDuration('bacon');
    const btnTreatFeast = document.getElementById('btnTreatFeast') as HTMLButtonElement | null;
    if (btnTreatFeast) btnTreatFeast.disabled = state.bones < getTreatCost('treatFeast', baseBpm) || isTreatAtMaxDuration('feast');
    const btnTreatCup = document.getElementById('btnTreatCup') as HTMLButtonElement | null;
    if (btnTreatCup) btnTreatCup.disabled = state.bones < getTreatCost('treatCup', baseBpm) || isTreatAtMaxDuration('cup');
    const btnTreatXpEl = document.getElementById('btnTreatXp') as HTMLButtonElement | null;
    if (btnTreatXpEl) btnTreatXpEl.disabled = state.bones < getTreatCost('treatXp', baseBpm) || isTreatAtMaxDuration('xp');
  }

  function refreshTreatButtonTimers(nowMs = Date.now()): void {
    const baseBpm = getUntreatedPackBonesPerMin();
    const xpCost = getTreatCost('treatXp', baseBpm);
    const kongCost = getTreatCost('treatKong', baseBpm);
    const cupCost = getTreatCost('treatCup', baseBpm);
    const feastCost = getTreatCost('treatFeast', baseBpm);
    const baconCost = getTreatCost('treatBacon', baseBpm);
    state.costs.treatXp = xpCost;
    state.costs.treatKong = kongCost;
    state.costs.treatCup = cupCost;
    state.costs.treatFeast = feastCost;
    state.costs.treatBacon = baconCost;

    const costTreatXpEl = document.getElementById('costTreatXp');
    setHtmlIfChanged(costTreatXpEl, formatTimedTreatCostHtml(xpCost, state.xpTreatTimer, 'xp', 'treatXp'));

    const costTreatKongEl = document.getElementById('costTreatKong');
    setHtmlIfChanged(costTreatKongEl, formatTimedTreatCostHtml(kongCost, state.kongTimer, 'kong', 'treatKong'));

    const costTreatCupEl = document.getElementById('costTreatCup');
    setHtmlIfChanged(costTreatCupEl, formatTimedTreatCostHtml(cupCost, state.pupCupTimer, 'cup', 'treatCup'));

    const costTreatFeastEl = document.getElementById('costTreatFeast');
    setHtmlIfChanged(costTreatFeastEl, formatTimedTreatCostHtml(feastCost, state.feastTimer, 'feast', 'treatFeast'));

    const costTreatBaconEl = document.getElementById('costTreatBacon');
    setHtmlIfChanged(costTreatBaconEl, formatTimedTreatCostHtml(baconCost, state.baconTimer, 'bacon', 'treatBacon'));

    refreshTreatButtonStates(nowMs, baseBpm);

    const activeBuffsBar = document.getElementById('activeBuffsBar');
    if (activeBuffsBar) {
      const chips: string[] = [];
      const freeRemMs = getFreeTreatCooldownMs(nowMs);
      if (freeRemMs > 0) chips.push(`Snaps +10% Bones | ${formatPetCooldownShort(freeRemMs)}`);
      if (state.pupCupTimer > 0) chips.push(`Cup 1.35x | ${Math.ceil(state.pupCupTimer)}s`);
      if (state.xpTreatTimer > 0) chips.push(`2x XP | ${Math.ceil(state.xpTreatTimer)}s`);
      if (state.kongTimer > 0) chips.push(`${magicInlineHtml('+1')} Bonus | ${Math.ceil(state.kongTimer)}s`);
      if (state.feastTimer > 0) chips.push(`Feast 1.50x | ${Math.ceil(state.feastTimer)}s`);
      if (state.baconTimer > 0) chips.push(`Bacon Frenzy | ${Math.ceil(state.baconTimer)}s`);

      setHtmlIfChanged(activeBuffsBar, chips.map(c => `<span class="buff-chip">${c}</span>`).join(''));
    }
  }

  function formatCleanDecimal(val: number): string {
    const rounded = Math.round(Math.max(0, Number(val) || 0) * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  }

  function formatToyFlatBadge(bonusVal: number, totalVal: number): string {
    return `+${formatCleanDecimal(bonusVal)} | ${formatCleanDecimal(totalVal)}`;
  }

  function formatToyBoostBadge(bonusRatio: number, totalRatio: number): string {
    const safeBonus = Math.max(0, Number(bonusRatio) || 0);
    const safeTotal = Math.max(0, Number(totalRatio) || 0);
    const bonusPct = Math.round(safeBonus * 100);
    const totalPct = Math.round(safeTotal * 100);
    return `+${bonusPct}% | ${totalPct}%`;
  }

  function refreshToyBoostBadges(now = Date.now()): void {
    const atDigPowerCap = state.digPower >= MAX_DIG_POWER;
    const atDuckCap = state.idleMultiplier >= MAX_IDLE_MULTIPLIER;
    const atSpeedCap = state.speedMultiplier >= MAX_SPEED_MULTIPLIER;

    const ballRem = atDigPowerCap ? getFreshToyRemainingMs(state.freshBallUntil, now) : 0;
    const duckRem = atDuckCap ? getFreshToyRemainingMs(state.freshDuckUntil, now) : 0;
    const frisbeeRem = atSpeedCap ? getFreshToyRemainingMs(state.freshFrisbeeUntil, now) : 0;

    const ballFresh = ballRem > 0;
    const duckFresh = duckRem > 0;
    const frisbeeFresh = frisbeeRem > 0;

    const ballBoostEl = document.getElementById('ballCurrentBoost');
    if (ballBoostEl) {
      ballBoostEl.classList.toggle('is-fresh', ballFresh);
      ballBoostEl.classList.toggle('is-worn', atDigPowerCap && !ballFresh);
      if (ballFresh) {
        ballBoostEl.textContent = `Fresh ${formatFreshRemaining(ballRem)} | ${getEffectiveDigPower(now)}`;
      } else if (atDigPowerCap) {
        ballBoostEl.textContent = `MAX | ${MAX_DIG_POWER}`;
      } else {
        const currentPower = Number(state.digPower) || BASE_DIG_POWER;
        const bonusVal = Math.max(0, currentPower - BASE_DIG_POWER);
        ballBoostEl.textContent = formatToyFlatBadge(bonusVal, currentPower);
      }
    }

    const duckBoostEl = document.getElementById('duckCurrentBoost');
    if (duckBoostEl) {
      duckBoostEl.classList.toggle('is-fresh', duckFresh);
      duckBoostEl.classList.toggle('is-worn', atDuckCap && !duckFresh);
      const totalRatio = getTotalOfflineRate(now);
      if (duckFresh) {
        duckBoostEl.textContent = `Fresh ${formatFreshRemaining(duckRem)} | ${Math.round(totalRatio * 100)}%`;
      } else if (atDuckCap) {
        duckBoostEl.textContent = `MAX | ${Math.round(totalRatio * 100)}%`;
      } else {
        const currentIdle = Number(state.idleMultiplier) || BASE_IDLE_MULTIPLIER;
        const bonusRatio = Math.max(0, currentIdle - BASE_IDLE_MULTIPLIER);
        duckBoostEl.textContent = formatToyBoostBadge(bonusRatio, totalRatio);
      }
    }

    const frisbeeBoostEl = document.getElementById('frisbeeCurrentBoost');
    if (frisbeeBoostEl) {
      frisbeeBoostEl.classList.toggle('is-fresh', frisbeeFresh);
      frisbeeBoostEl.classList.toggle('is-worn', atSpeedCap && !frisbeeFresh);
      if (frisbeeFresh) {
        frisbeeBoostEl.textContent = `Fresh ${formatFreshRemaining(frisbeeRem)} | ${getEffectiveSpeedMultiplier(now).toFixed(2)}x`;
      } else if (atSpeedCap) {
        frisbeeBoostEl.textContent = `MAX | ${MAX_SPEED_MULTIPLIER.toFixed(2)}x`;
      } else {
        const currentSpeed = Number(state.speedMultiplier) || BASE_SPEED_MULTIPLIER;
        const bonusRatio = Math.max(0, (currentSpeed - BASE_SPEED_MULTIPLIER) / BASE_SPEED_MULTIPLIER);
        const totalRatio = currentSpeed / BASE_SPEED_MULTIPLIER;
        frisbeeBoostEl.textContent = formatToyBoostBadge(bonusRatio, totalRatio);
      }
    }

    const descToyBones = document.getElementById('descToyBones');
    if (descToyBones) {
      descToyBones.textContent = atDigPowerCap
        ? `Maxed (${MAX_DIG_POWER})! Grab a Fresh Ball for +${FRESH_BALL_POWER_BONUS} Dig Power (${MAX_DIG_POWER + FRESH_BALL_POWER_BONUS} total) for 30m, +${FRESH_TOY_HAPPINESS_GAIN} Mood & +${FRESH_TOY_COZY_FLOOR_BONUS}% Cozy Floor. Counts toward offline digs too.`
        : `+${TENNIS_BALL_FLAT_GAIN} Dig Power per buy, up to max ${MAX_DIG_POWER} (price caps at ${TOY_CONFIG.toyBones.priceCap.toLocaleString()} Bones). Unlocks Fresh Ball boosts at max!`;
    }
    const descToyIdle = document.getElementById('descToyIdle');
    if (descToyIdle) {
      descToyIdle.textContent = atDuckCap
        ? `Maxed (+20%)! Grab a Fresh Duck for +10% Offline Yield (up to 75% cap) & +25% Offline Treasure odds for 12h, +${FRESH_TOY_HAPPINESS_GAIN} Mood & +${FRESH_TOY_COZY_FLOOR_BONUS}% Cozy Floor.`
        : `Boosts base offline bone yield by +1% per buy, from 10% up to 30% (+20% max from toy; price caps at ${TOY_CONFIG.toyIdle.priceCap.toLocaleString()} Bones). Dog abilities lift total offline yield up to 75%. Unlocks Fresh Duck boosts at max!`;
    }
    const descToySpeed = document.getElementById('descToySpeed');
    if (descToySpeed) {
      descToySpeed.textContent = atSpeedCap
        ? `Maxed (${MAX_SPEED_MULTIPLIER.toFixed(2)}x)! Grab a Fresh Frisbee for +${FRESH_FRISBEE_SPEED_BONUS.toFixed(2)}x Pack Dig Multiplier (${(MAX_SPEED_MULTIPLIER + FRESH_FRISBEE_SPEED_BONUS).toFixed(2)}x total) for 30m, +${FRESH_TOY_HAPPINESS_GAIN} Mood & +${FRESH_TOY_COZY_FLOOR_BONUS}% Cozy Floor. Counts toward offline digs too.`
        : `Boosts the pack's dig multiplier by +3% per buy, up to ${MAX_SPEED_MULTIPLIER.toFixed(2)}x (price caps at ${TOY_CONFIG.toySpeed.priceCap.toLocaleString()} Bones). Unlocks Fresh Frisbee boosts at max!`;
    }

    const freshBaseBpm = (atDigPowerCap || atDuckCap || atSpeedCap) ? getUntreatedPackBonesPerMin() : 0;
    const freshBallCost = atDigPowerCap ? getFreshToyCost('ball', freshBaseBpm) : FRESH_TOY_PRICING.ball.minCost;
    const freshDuckCost = atDuckCap ? getFreshToyCost('duck', freshBaseBpm) : FRESH_TOY_PRICING.duck.minCost;
    const freshFrisbeeCost = atSpeedCap ? getFreshToyCost('frisbee', freshBaseBpm) : FRESH_TOY_PRICING.frisbee.minCost;

    const nameToyBones = document.getElementById('nameToyBones');
    const costToyBonesEl = document.getElementById('costToyBones');
    const btnToyBones = document.getElementById('btnToyBones') as HTMLButtonElement | null;
    if (nameToyBones) {
      nameToyBones.textContent = ballFresh ? 'Fresh Active' : (atDigPowerCap ? 'Fresh Ball' : 'Get Toy');
    }
    if (costToyBonesEl) {
      setHtmlIfChanged(
        costToyBonesEl,
        ballFresh
          ? `${formatFreshRemaining(ballRem)} left`
          : atDigPowerCap
            ? boneInlineHtml(freshBallCost.toLocaleString())
            : boneInlineHtml(state.costs.toyBones.toLocaleString())
      );
    }
    if (btnToyBones) {
      btnToyBones.classList.toggle('is-fresh-ready', atDigPowerCap && !ballFresh);
      btnToyBones.classList.toggle('is-fresh-active', ballFresh);
      btnToyBones.disabled = ballFresh
        ? true
        : atDigPowerCap
          ? state.bones < freshBallCost
          : state.bones < state.costs.toyBones;
    }

    const nameToyIdle = document.getElementById('nameToyIdle');
    const costToyIdleEl = document.getElementById('costToyIdle');
    const btnToyIdle = document.getElementById('btnToyIdle') as HTMLButtonElement | null;
    if (nameToyIdle) {
      nameToyIdle.textContent = duckFresh ? 'Fresh Active' : (atDuckCap ? 'Fresh Duck' : 'Get Toy');
    }
    if (costToyIdleEl) {
      setHtmlIfChanged(
        costToyIdleEl,
        duckFresh
          ? `${formatFreshRemaining(duckRem)} left`
          : atDuckCap
            ? boneInlineHtml(freshDuckCost.toLocaleString())
            : boneInlineHtml(state.costs.toyIdle.toLocaleString())
      );
    }
    if (btnToyIdle) {
      btnToyIdle.classList.toggle('is-fresh-ready', atDuckCap && !duckFresh);
      btnToyIdle.classList.toggle('is-fresh-active', duckFresh);
      btnToyIdle.disabled = duckFresh
        ? true
        : atDuckCap
          ? state.bones < freshDuckCost
          : state.bones < state.costs.toyIdle;
    }

    const nameToySpeed = document.getElementById('nameToySpeed');
    const costToySpeedEl = document.getElementById('costToySpeed');
    const btnToySpeed = document.getElementById('btnToySpeed') as HTMLButtonElement | null;
    if (nameToySpeed) {
      nameToySpeed.textContent = frisbeeFresh ? 'Fresh Active' : (atSpeedCap ? 'Fresh Frisbee' : 'Get Toy');
    }
    if (costToySpeedEl) {
      setHtmlIfChanged(
        costToySpeedEl,
        frisbeeFresh
          ? `${formatFreshRemaining(frisbeeRem)} left`
          : atSpeedCap
            ? boneInlineHtml(freshFrisbeeCost.toLocaleString())
            : boneInlineHtml(state.costs.toySpeed.toLocaleString())
      );
    }
    if (btnToySpeed) {
      btnToySpeed.classList.toggle('is-fresh-ready', atSpeedCap && !frisbeeFresh);
      btnToySpeed.classList.toggle('is-fresh-active', frisbeeFresh);
      btnToySpeed.disabled = frisbeeFresh
        ? true
        : atSpeedCap
          ? state.bones < freshFrisbeeCost
          : state.bones < state.costs.toySpeed;
    }
  }

  const cachedBoneCountEl = document.getElementById('boneCount');
  const cachedMagicBoneCountEl = document.getElementById('magicBoneCount');
  const cachedMiniDogsEl = document.getElementById('miniDogs');
  const cachedBpsCountEl = document.getElementById('bpsCount');
  const cachedHudPrestigeRankEl = document.getElementById('hudPrestigeRank');
  const cachedHudPrestigeLevelEl = document.getElementById('hudPrestigeLevel');
  const cachedActiveTimeEl = document.getElementById('statActiveTime');
  const cachedRosterTabEl = document.getElementById('tab-roster');
  const cachedDogsTabEl = document.getElementById('tab-dogs');
  const cachedGoalsTabEl = document.getElementById('tab-goals');

  let dirtyUiPending = false;
  let lastCoalescedUiFlushAt = 0;

  function updateCurrencyHudFast(): void {
    if (cachedBoneCountEl) {
      const nextBones = Math.floor(state.bones).toLocaleString();
      if (cachedBoneCountEl.textContent !== nextBones) {
        cachedBoneCountEl.textContent = nextBones;
      }
    }
    if (cachedMagicBoneCountEl) {
      const nextMagic = Math.floor(state.magicBones).toLocaleString();
      if (cachedMagicBoneCountEl.textContent !== nextMagic) {
        cachedMagicBoneCountEl.textContent = nextMagic;
      }
    }
  }

  function scheduleDeferredUIUpdate(): void {
    dirtyUiPending = true;
  }

  function updateUI(forceFull = false): void {
    dirtyUiPending = false;
    lastCoalescedUiFlushAt = performance.now();
    updateCurrencyHudFast();

    const total = getTotalDogs();
    const maxDogs = getMaxDogs();
    const atDogCap = !canRecruitNewDog(state.parkExpanded, total, BASE_MAX_DOGS, EXPANDED_MAX_DOGS);
    const hasBoxSpace = state.dogBox.length < DOG_BOX_MAX;
    if (cachedMiniDogsEl) cachedMiniDogsEl.textContent = `${total}/${maxDogs}`;

    const prestigeLevel = normalizePrestigeLevel(state.prestigeLevel);
    if (cachedHudPrestigeRankEl) {
      cachedHudPrestigeRankEl.style.display = prestigeLevel > 0 ? 'inline-flex' : 'none';
    }
    if (cachedHudPrestigeLevelEl) {
      cachedHudPrestigeLevelEl.textContent = String(prestigeLevel);
    }

    const anyAudioOn =
      !masterMuted &&
      ((state.soundEnabled && normalizeSfxVolume(state.sfxVolume) > 0) ||
        (state.ambientEnabled && normalizeSfxVolume(state.ambientVolume) > 0));
    const iconOn = document.getElementById('iconSoundOn');
    const iconOff = document.getElementById('iconSoundOff');
    const muteBtn = document.getElementById('btnQuickMute');
    if (iconOn) iconOn.style.display = anyAudioOn ? 'block' : 'none';
    if (iconOff) iconOff.style.display = anyAudioOn ? 'none' : 'block';
    if (muteBtn) muteBtn.classList.toggle('is-muted', !anyAudioOn);

    syncOnboardingUI();
    const hintEl = document.getElementById('onboardingHint');
    if (hintEl) {
      const suppressLegacyHint =
        state.hasSeenHint ||
        !state.onboarding.coreCompleted ||
        Boolean(onboardingUI?.isCoachVisible());
      hintEl.style.display = suppressLegacyHint ? 'none' : 'block';
    }

    const isDrawerVisible = Boolean(gameModal && gameModal.style.display !== 'none');
    if (!isDrawerVisible && !forceFull) {
      const packRatesFast = getEstimatedPackRates();
      const trueBonesPerDigFast = state.roster.length > 0 ? packRatesFast.avgBonesPerDig : getEffectiveDigPower();
      const formattedFast = Number.isInteger(trueBonesPerDigFast)
        ? trueBonesPerDigFast.toLocaleString()
        : trueBonesPerDigFast.toFixed(1);
      if (cachedBpsCountEl) cachedBpsCountEl.textContent = `avg ${formattedFast}/dig`;
      if (state.isPaintingTiles) refreshTilePaintBar();
      if (isModalCurrentlyOpen('manorOfferingModal')) syncManorOfferingModalUI();
      if (isModalCurrentlyOpen('packAuraModal')) renderPackAuraReportModal();
      if (isModalCurrentlyOpen('decorReportModal')) renderDecorReportModal();
      refreshWeatherHUD();
      refreshMoodHUD();
      refreshParkScoreHUD();
      refreshOpenRerollModal();
      refreshGoalBadges();
      return;
    }

    syncRosterSubtabCounts();

    const nameTagLabel = document.getElementById('nameTagSettingLabel');
    if (nameTagLabel) nameTagLabel.textContent = state.showNameTags ? 'ON' : 'OFF';

    const invertRotLabel = document.getElementById('invertRotationSettingLabel');
    if (invertRotLabel) invertRotLabel.textContent = state.invertParkRotation ? 'ON' : 'OFF';

    const soundLabel = document.getElementById('soundSettingLabel');
    if (soundLabel) soundLabel.textContent = state.soundEnabled && normalizeSfxVolume(state.sfxVolume) > 0 ? 'ON' : 'OFF';
    introAndSettings.syncSfxVolumeUI();

    const ambientLabel = document.getElementById('ambientSettingLabel');
    if (ambientLabel) {
      ambientLabel.textContent = state.ambientEnabled && normalizeSfxVolume(state.ambientVolume) > 0 ? 'ON' : 'OFF';
    }
    introAndSettings.syncAmbientVolumeUI();

    syncTextScaleButtons(normalizeTextScale(state.textScale));

    const isAdoptTabVisible = Boolean(cachedDogsTabEl && cachedDogsTabEl.classList.contains('active'));
    const adoptRateOpts = isAdoptTabVisible || forceFull ? getAdoptShopRateContext() : null;
    BREED_LIST.forEach(breedDef => {
      const breed = breedDef.key;
      const capBreed = breed.charAt(0).toUpperCase() + breed.slice(1);
      const el = document.getElementById(`count${capBreed}`);
      if (el) {
        const breedTotal =
          state.roster.filter(d => d.breed === breed).length +
          state.dogBox.filter(d => d.breed === breed).length;
        el.textContent = String(breedTotal);
      }
      const costEl = document.getElementById(`cost${capBreed}`);
      if (costEl) {
        setHtmlIfChanged(costEl, boneInlineHtml(state.costs[breed].toLocaleString()));
      }
      if (adoptRateOpts) {
        const ratesEl = document.getElementById(`rates${capBreed}`);
        if (ratesEl) {
          setHtmlIfChanged(ratesEl, formatAdoptOutputHtml(breedDef, adoptRateOpts));
        }
      }
      const btnEl = document.getElementById(`btnSummon${capBreed}`) as HTMLButtonElement | null;
      if (btnEl) {
        const bothFull = atDogCap && !hasBoxSpace;
        btnEl.disabled = bothFull || state.bones < state.costs[breed];
        const nameEl = btnEl.querySelector('.btn-name');
        if (nameEl) {
          nameEl.textContent = !atDogCap ? 'Adopt' : hasBoxSpace ? 'To Box' : 'Box Full';
        }
      }
    });

    const dogsShinyBanner = document.getElementById('dogsShinyBoostBanner');
    if (dogsShinyBanner) {
      const fullMoonActive = isFullMoonDay();
      const auroraActive = getCurrentWeather().shinyMult > 1;
      if (fullMoonActive || auroraActive) {
        const adoptOdds = formatRerollShinyOddsLabel(getEffectiveSpawnShinyOdds());
        const sources: string[] = [];
        if (auroraActive) sources.push(`Aurora ${getCurrentWeather().shinyMult}×`);
        if (fullMoonActive) sources.push(`Full Moon ${FULL_MOON_SHINY_MULT}×`);
        dogsShinyBanner.style.display = 'flex';
        dogsShinyBanner.classList.toggle('is-aurora', auroraActive);
        dogsShinyBanner.classList.toggle('is-full-moon', fullMoonActive);
        const iconId: UiIconId = auroraActive ? 'weatherAurora' : 'moonFull';
        setHtmlIfChanged(
          dogsShinyBanner,
          `${uiIconHtml(iconId)} <span><strong>${sources.join(' + ')} Active</strong> · Adopt Shiny Odds: <strong>${adoptOdds}</strong></span>`
        );
      } else {
        dogsShinyBanner.style.display = 'none';
      }
    }

    renderTreasuresTab();

    const decorBonuses = getDecorBonuses();

    DECOR_TYPES.forEach(type => {
      const cfg = DECOR_CONFIG[type];
      const owned = state.decorInventory[type] || 0;
      const placed = decorBonuses.counts[type] || 0;

      const ownedEl = document.getElementById(cfg.ownedId);
      if (ownedEl) ownedEl.textContent = String(owned);
      const countEl = document.getElementById(cfg.countId);
      if (countEl) countEl.textContent = String(placed);

      const buyBtn = document.getElementById(cfg.buyBtnId) as HTMLButtonElement | null;
      if (buyBtn) {
        const atMaxOwned = owned >= cfg.max;
        buyBtn.disabled = state.magicBones < cfg.cost || atMaxOwned;
        const nameSpan = buyBtn.querySelector('.btn-name');
        if (nameSpan) nameSpan.textContent = atMaxOwned ? 'Max Owned' : cfg.buyLabel;
      }

      const placeBtn = document.getElementById(cfg.placeBtnId) as HTMLButtonElement | null;
      if (placeBtn) {
        const unplaced = owned - placed;
        const nameSpan = placeBtn.querySelector('.btn-name');
        if (placed >= cfg.max) {
          if (nameSpan) nameSpan.textContent = type === 'parkSign' ? 'Placed' : 'Max Placed';
          placeBtn.disabled = true;
        } else if (unplaced <= 0) {
          if (nameSpan) nameSpan.textContent = 'Place';
          placeBtn.disabled = true;
        } else {
          if (nameSpan) nameSpan.textContent = 'Place';
          placeBtn.disabled = false;
        }
      }
    });

    syncDecorColorUI();

    const btnMoveDecorTop = document.getElementById('btnMoveDecorTop') as HTMLButtonElement | null;
    if (btnMoveDecorTop) {
      btnMoveDecorTop.disabled = false;
    }

    // Doghouse Christmas Lights unlock & on/off toggle sync
    const statusDoghouseLights = document.getElementById('statusDoghouseLights');
    const btnDoghouseLights = document.getElementById('btnDoghouseLights') as HTMLButtonElement | null;
    const lightsUnlocked = Boolean(state.doghouseChristmasLightsUnlocked);
    const lightsOn = lightsUnlocked && Boolean(state.doghouseChristmasLightsOn);
    if (statusDoghouseLights) {
      statusDoghouseLights.textContent = lightsUnlocked
        ? (lightsOn ? 'Unlocked | Currently On' : 'Unlocked | Currently Off')
        : 'Locked | One-time unlock';
    }
    if (btnDoghouseLights) {
      const nameSpan = btnDoghouseLights.querySelector('.btn-name');
      const costSpan = btnDoghouseLights.querySelector('.btn-cost') as HTMLElement | null;
      btnDoghouseLights.classList.toggle('is-lights-on', lightsUnlocked && lightsOn);
      btnDoghouseLights.classList.toggle('is-lights-off', lightsUnlocked && !lightsOn);
      if (lightsUnlocked) {
        if (nameSpan) nameSpan.textContent = lightsOn ? 'Lights: ON' : 'Lights: OFF';
        if (costSpan) {
          costSpan.style.display = '';
          costSpan.textContent = lightsOn ? 'Tap to turn off' : 'Tap to turn on';
        }
        btnDoghouseLights.disabled = false;
      } else {
        if (nameSpan) nameSpan.textContent = 'Unlock Lights';
        if (costSpan) {
          costSpan.style.display = '';
          setHtmlIfChanged(costSpan, magicInlineHtml(String(DOGHOUSE_LIGHTS_COST)));
        }
        btnDoghouseLights.disabled = state.magicBones < DOGHOUSE_LIGHTS_COST;
      }
    }

    // Pine Tree Christmas Lights sub-row toggle (only visible once Christmas Lights are unlocked)
    const pineTreeLightsRow = document.getElementById('pineTreeLightsRow');
    const btnPineTreeLights = document.getElementById('btnPineTreeLights') as HTMLButtonElement | null;
    const pineLightsOn = lightsUnlocked && Boolean(state.pineTreeChristmasLightsOn);
    if (pineTreeLightsRow) {
      pineTreeLightsRow.style.display = lightsUnlocked ? 'flex' : 'none';
    }
    if (btnPineTreeLights) {
      btnPineTreeLights.classList.toggle('is-lights-on', pineLightsOn);
      btnPineTreeLights.classList.toggle('is-lights-off', !pineLightsOn);
      btnPineTreeLights.setAttribute('aria-pressed', pineLightsOn ? 'true' : 'false');
      const nameSpan = btnPineTreeLights.querySelector('.btn-name');
      if (nameSpan) nameSpan.textContent = pineLightsOn ? 'Lights: ON' : 'Lights: OFF';
    }
    syncDecorShopThumb('pineTree');

    // Grand Doghouse Manor color selector (free colors, shown once Manor is owned/placed)
    const manorColorSection = document.getElementById('manorColorSection');
    const manorPlaced = hasGrandDoghousePlaced();
    const manorUpgraded = manorPlaced || (state.decorInventory.doghouseManor || 0) > 0;
    if (manorColorSection) {
      manorColorSection.style.display = manorUpgraded ? 'flex' : 'none';
    }
    if (manorUpgraded) {
      const activeColor: ManorColorId = state.manorColor || 'classic';
      const allColors: ManorColorId[] = ['classic', ...MANOR_COLOR_UPGRADES];
      allColors.forEach(cid => {
        const btn = document.querySelector<HTMLButtonElement>(`[data-manor-color="${cid}"]`);
        if (!btn) return;
        const isActive = activeColor === cid;
        btn.classList.toggle('is-active', isActive);
        btn.classList.add('is-unlocked');
        btn.disabled = false;
        const tag = btn.querySelector('.manor-color-tag');
        if (tag) {
          setHtmlIfChanged(tag, isActive ? 'Active' : 'Use');
        }
      });
    }

    // Grand Doghouse Manor Daily Offering sync
    const manorOfferingSection = document.getElementById('manorOfferingSection');
    if (manorOfferingSection) {
      manorOfferingSection.style.display = manorUpgraded ? 'flex' : 'none';
    }
    if (manorUpgraded) {
      const usedOfferings = ensureCurrentManorOfferings();
      const maxOfferings = MANOR_DAILY_OFFERINGS.length;
      const offeringStatusEl = document.getElementById('manorOfferingStatus');
      if (offeringStatusEl) {
        offeringStatusEl.textContent = `${usedOfferings} / ${maxOfferings} offered today | Resets daily`;
      }
      const offeringDescEl = document.getElementById('manorOfferingDesc');
      const offeringBtn = document.getElementById('btnManorOffering') as HTMLButtonElement | null;
      const offeringRewardEl = document.getElementById('manorOfferingRewardLabel');
      const offeringCostEl = document.getElementById('manorOfferingCostLabel');
      if (usedOfferings >= maxOfferings) {
        if (offeringDescEl) offeringDescEl.textContent = `All ${maxOfferings} daily offerings completed! Return tomorrow for more Magic Bones.`;
        if (offeringRewardEl) offeringRewardEl.textContent = 'Done Today';
        if (offeringCostEl) offeringCostEl.style.display = 'none';
        if (offeringBtn) offeringBtn.disabled = true;
      } else {
        const tier = MANOR_DAILY_OFFERINGS[usedOfferings];
        const scaledTierMagic = scaleMagicReward(tier.magic, getCurrentPrestigeBonus());
        if (offeringDescEl) offeringDescEl.textContent = `Offering ${usedOfferings + 1} of ${maxOfferings}: Trade surplus Bones at the Manor altar for Magic Bones.`;
        if (offeringRewardEl) setHtmlIfChanged(offeringRewardEl, magicInlineHtml(`+${scaledTierMagic.toLocaleString()}`));
        if (offeringCostEl) {
          offeringCostEl.style.display = '';
          setHtmlIfChanged(offeringCostEl, boneInlineHtml(tier.bones.toLocaleString()));
        }
        if (offeringBtn) offeringBtn.disabled = state.bones < tier.bones;
      }
    }
    syncManorOfferingModalUI();

    // Park Expansion (8x8) UI sync
    const parkGridSizeStatus = document.getElementById('parkGridSizeStatus');
    if (parkGridSizeStatus) {
      parkGridSizeStatus.textContent = state.parkExpanded
        ? '8×8 Unlocked (64 tiles) | 8 Max Pups | +15% Walk | +12 Cozy Floor'
        : '7×7 (49 tiles) | 6 Max Pups';
    }
    const btnExpandPark = document.getElementById('btnExpandPark') as HTMLButtonElement | null;
    if (btnExpandPark) {
      const nameSpan = btnExpandPark.querySelector('.btn-name');
      const costSpan = document.getElementById('costExpandPark');
      if (state.parkExpanded) {
        if (nameSpan) nameSpan.textContent = 'Watch Cutscene';
        if (costSpan) costSpan.style.display = 'none';
        btnExpandPark.disabled = false;
      } else {
        if (nameSpan) nameSpan.textContent = 'Expand Park';
        if (costSpan) costSpan.style.display = '';
        btnExpandPark.disabled =
          state.bones < PARK_EXPANSION_BONE_COST ||
          state.magicBones < PARK_EXPANSION_MAGIC_COST;
      }
    }

    // Park Prestige card UI sync
    const prestigePreview = getPrestigePreview(state);
    const runTotalPct = Math.round(prestigePreview.runBonus.totalRunBonus * 100);
    const prestigeRankEl = document.getElementById('prestigeCurrentRank');
    if (prestigeRankEl) {
      prestigeRankEl.textContent = `Rank ★ ${prestigePreview.currentLevel}`;
    }
    const manorStatusEl = document.getElementById('prestigeManorStatus');
    if (manorStatusEl) {
      manorStatusEl.textContent = prestigePreview.eligibility.hasManor ? 'Ready' : 'Incomplete';
      manorStatusEl.classList.toggle('is-ready', prestigePreview.eligibility.hasManor);
      manorStatusEl.classList.toggle('is-incomplete', !prestigePreview.eligibility.hasManor);
    }
    const expandStatusEl = document.getElementById('prestigeExpandStatus');
    if (expandStatusEl) {
      expandStatusEl.textContent = prestigePreview.eligibility.hasExpansion ? 'Ready' : 'Incomplete';
      expandStatusEl.classList.toggle('is-ready', prestigePreview.eligibility.hasExpansion);
      expandStatusEl.classList.toggle('is-incomplete', !prestigePreview.eligibility.hasExpansion);
    }
    const happinessStatusEl = document.getElementById('prestigeHappinessStatus');
    if (happinessStatusEl) {
      const hasMaxMood = prestigePreview.eligibility.hasMaxHappiness;
      const capNow = Math.round(getPackHappinessCap());
      const moodNow = Math.round(state.packHappiness || 0);
      happinessStatusEl.textContent = hasMaxMood
        ? 'Ready'
        : (capNow < 100 ? `Cap ${capNow}% / 100%` : `${moodNow}% / 100%`);
      happinessStatusEl.classList.toggle('is-ready', hasMaxMood);
      happinessStatusEl.classList.toggle('is-incomplete', !hasMaxMood);
    }
    const runPayoutLabelEl = document.getElementById('prestigeRunPayoutLabel');
    if (runPayoutLabelEl) {
      runPayoutLabelEl.textContent = `This Run: +${runTotalPct}%`;
    }
    renderPrestigeLegacyList(
      document.getElementById('prestigeLegacyList'),
      prestigePreview.runBonus.milestones
    );
    const nextPreviewEl = document.getElementById('prestigeNextPreview');
    if (nextPreviewEl) {
      const nb = prestigePreview.nextBonuses;
      const shinyCapTag = nb.shinyBoost >= PRESTIGE_SHINY_BOOST_CAP - 1e-6 ? ' (MAX)' : '';
      nextPreviewEl.textContent = `After Prestige (★ ${prestigePreview.nextLevel}, +${runTotalPct}%): ${nb.boneMult.toFixed(2)}× Bones · ${nb.magicMult.toFixed(2)}× Magic · ${nb.xpMult.toFixed(2)}× XP · ${formatCompactBoneCap(nb.boneCap)} Bone Cap · ${nb.shinyBoost.toFixed(2)}× Shiny${shinyCapTag}`;
    }
    const btnOpenPrestige = document.getElementById('btnOpenPrestigeModal') as HTMLButtonElement | null;
    const btnOpenPrestigeLabel = document.getElementById('btnOpenPrestigeLabel');
    const btnOpenPrestigeSub = document.getElementById('btnOpenPrestigeSub');
    if (btnOpenPrestige) {
      btnOpenPrestige.disabled = !prestigePreview.eligibility.canPrestige;
    }
    if (btnOpenPrestigeLabel) {
      btnOpenPrestigeLabel.textContent = prestigePreview.eligibility.canPrestige
        ? `Prestige to ★ ${prestigePreview.nextLevel}`
        : 'Prestige Park';
    }
    if (btnOpenPrestigeSub) {
      btnOpenPrestigeSub.textContent = prestigePreview.eligibility.canPrestige
        ? `+${runTotalPct}% · ${prestigePreview.shinyDogsToKeep.length} Shiny Kept`
        : 'Requires Milestones';
    }

    // Custom Ground Tiles UI sync
    const tileEntries = Object.values(state.tileMap || {});
    CUSTOM_TILE_STYLES.forEach(style => {
      const cfg = CUSTOM_TILE_CONFIG[style];
      const isUnlocked = Boolean(state.unlockedTiles?.[style]);
      const paintedCount = tileEntries.filter(v => v === style).length;

      const statusEl = document.getElementById(cfg.statusId);
      if (statusEl) {
        statusEl.textContent = isUnlocked
          ? `Unlocked | ${paintedCount} painted`
          : 'Locked | One-time unlock';
      }

      const btn = document.getElementById(cfg.btnId) as HTMLButtonElement | null;
      if (btn) {
        const nameSpan = btn.querySelector('.btn-name');
        const costSpan = btn.querySelector('.btn-cost') as HTMLElement | null;
        if (isUnlocked) {
          if (nameSpan) nameSpan.textContent = 'Paint';
          if (costSpan) costSpan.style.display = 'none';
          btn.disabled = false;
        } else {
          if (nameSpan) nameSpan.textContent = 'Unlock';
          if (costSpan) {
            costSpan.style.display = '';
            setHtmlIfChanged(costSpan, magicInlineHtml(cfg.cost.toLocaleString()));
          }
          btn.disabled = state.magicBones < cfg.cost;
        }
      }
    });

    const totalPaintedTiles = tileEntries.length;
    const countPaintedEl = document.getElementById('countPaintedTiles');
    if (countPaintedEl) countPaintedEl.textContent = String(totalPaintedTiles);
    const btnClearTiles = document.getElementById('btnClearTiles') as HTMLButtonElement | null;
    if (btnClearTiles) btnClearTiles.disabled = totalPaintedTiles === 0;

    refreshTilePaintBar();

    const packRates = getEstimatedPackRates();
    const trueBonesPerDig = state.roster.length > 0 ? packRates.avgBonesPerDig : getEffectiveDigPower();
    const formattedTrueBones = Number.isInteger(trueBonesPerDig)
      ? trueBonesPerDig.toLocaleString()
      : trueBonesPerDig.toFixed(1);

    const bpsCountEl = document.getElementById('bpsCount');
    if (bpsCountEl) bpsCountEl.textContent = `avg ${formattedTrueBones}/dig`;

    refreshToyBoostBadges();

    refreshTreatButtonTimers();

    const statBonesPerMinEl = document.getElementById('statBonesPerMin');
    if (statBonesPerMinEl) {
      const formattedBpm = packRates.bonesPerMin >= 100
        ? Math.round(packRates.bonesPerMin).toLocaleString()
        : packRates.bonesPerMin.toFixed(1);
      setHtmlIfChanged(statBonesPerMinEl, boneInlineHtml(`~${formattedBpm}`));
    }
    const statMagicPerHourEl = document.getElementById('statMagicPerHour');
    if (statMagicPerHourEl) {
      const formattedMph = packRates.magicPerHour >= 10
        ? Math.round(packRates.magicPerHour).toLocaleString()
        : packRates.magicPerHour.toFixed(1);
      setHtmlIfChanged(statMagicPerHourEl, magicInlineHtml(`~${formattedMph}`));
    }
    const statDigPowerEl = document.getElementById('statDigPower');
    if (statDigPowerEl) statDigPowerEl.textContent = String(Number(getEffectiveDigPower().toFixed(1)));
    const statSpeedEl = document.getElementById('statSpeed');
    if (statSpeedEl) statSpeedEl.textContent = `${getDigMultiplier().toFixed(2)}x`;
    const packTraits = getPackTraitBonuses();
    const statChanceEl = document.getElementById('statChance');
    if (statChanceEl) {
      const fullMoonMagic = isFullMoonDay() ? FULL_MOON_MAGIC_ADD : 0;
      const totalMagic = Math.min(
        MAX_MAGIC_CHANCE,
        state.magicChance +
          getPerkMultipliers().magicBonus +
          decorBonuses.magicAdd +
          getCurrentWeather().magicAdd +
          fullMoonMagic +
          getPackHappinessInfo().magicAdd +
          packTraits.packMagicAura
      );
      const magicPct = Math.round(totalMagic * 1000) / 10;
      statChanceEl.textContent = `${Number.isInteger(magicPct) ? magicPct : magicPct.toFixed(1)}%`;
    }
    const lifetimeEl = document.getElementById('statLifetimeBones');
    if (lifetimeEl) {
      lifetimeEl.textContent = Math.floor(state.lifetimeBones).toLocaleString();
    }
    const formatPctStat = (val: number): string => {
      const pct = Math.round(val * 1000) / 10;
      return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
    };
    const decorBonusEl = document.getElementById('statDecorBonus');
    if (decorBonusEl) {
      const parts: string[] = [];
      if (decorBonuses.xpMult > 1) parts.push(`+${formatPctStat(decorBonuses.xpMult - 1)}% XP`);
      if (decorBonuses.magicAdd > 0) parts.push(magicInlineHtml(`+${formatPctStat(decorBonuses.magicAdd)}%`));
      if (decorBonuses.payoutMult > 1) parts.push(boneInlineHtml(`+${formatPctStat(decorBonuses.payoutMult - 1)}%`));
      if (decorBonuses.paceMult > 1) parts.push(`+${formatPctStat(decorBonuses.paceMult - 1)}% Pace`);
      setHtmlIfChanged(decorBonusEl, parts.length > 0 ? parts.join(' | ') : 'None yet');
    }
    const offlineRateEl = document.getElementById('statOfflineRate');
    if (offlineRateEl) {
      const totalOfflineRate = getTotalOfflineRate();
      const offlinePct = Math.round(totalOfflineRate * 100);
      const capHours = Math.round(getMaxOfflineSeconds() / 3600);
      offlineRateEl.textContent = totalOfflineRate >= MAX_TOTAL_OFFLINE_RATE
        ? `${offlinePct}% MAX (${capHours}h cap)`
        : `${offlinePct}% (${capHours}h cap)`;
    }
    const packAurasEl = document.getElementById('statPackAuras');
    if (packAurasEl) {
      const auraItems: string[] = [];
      const addAuraItem = (label: string, valHtml: string, atCap = false) => {
        auraItems.push(
          `<div class="pack-aura-item"><span class="pack-aura-label">${label}</span><strong>${valHtml}${atCap ? ' <em class="pack-aura-cap">MAX</em>' : ''}</strong></div>`
        );
      };
      if (packTraits.packBoneAura > 0) {
        addAuraItem('Bone Yield', boneInlineHtml(`+${formatPctStat(packTraits.packBoneAura)}%`), packTraits.packBoneAura >= PACK_AURA_CAPS.packBoneAura);
      }
      if (packTraits.packPaceAura > 0) {
        addAuraItem('Walk & Dig Pace', `+${formatPctStat(packTraits.packPaceAura)}%`, packTraits.packPaceAura >= PACK_AURA_CAPS.packPaceAura);
      }
      if (packTraits.packDigSpeedAura > 0) {
        addAuraItem('Dig Speed', `+${formatPctStat(packTraits.packDigSpeedAura)}%`, packTraits.packDigSpeedAura >= PACK_AURA_CAPS.packDigSpeedAura);
      }
      if (packTraits.packXpAura > 0) {
        addAuraItem('Pup XP', `+${formatPctStat(packTraits.packXpAura)}%`, packTraits.packXpAura >= PACK_AURA_CAPS.packXpAura);
      }
      if (packTraits.packRottweilerXpAura > 0) {
        addAuraItem('Rottweiler XP', `+${formatPctStat(packTraits.packRottweilerXpAura)}%`, packTraits.packRottweilerXpAura >= PACK_AURA_CAPS.packRottweilerXpAura);
      }
      if (packTraits.packMagicAura > 0) {
        addAuraItem('Magic Chance', magicInlineHtml(`+${formatPctStat(packTraits.packMagicAura)}%`), packTraits.packMagicAura >= PACK_AURA_CAPS.packMagicAura);
      }
      if (packTraits.packLuckyDigChance > 0) {
        addAuraItem(
          `Lucky Dig (${formatTraitMult(packTraits.packLuckyDigMult)}x)`,
          `${formatPctStat(packTraits.packLuckyDigChance)}%`,
          packTraits.packLuckyDigChance >= PACK_AURA_CAPS.packLuckyDigChance
        );
      }
      if (packTraits.packGrowthAura > 0) {
        addAuraItem('Pack Growth', `+${formatPctStat(packTraits.packGrowthAura)}%`, packTraits.packGrowthAura >= PACK_AURA_CAPS.packGrowthAura);
      }
      if (packTraits.packTreasureAura > 0) {
        addAuraItem('Treasure Odds', `+${formatPctStat(packTraits.packTreasureAura)}%`, packTraits.packTreasureAura >= PACK_AURA_CAPS.packTreasureAura);
      }
      if (packTraits.packPetXpAura > 0) {
        addAuraItem('Petting XP', `+${formatPctStat(packTraits.packPetXpAura)}%`, packTraits.packPetXpAura >= PACK_AURA_CAPS.packPetXpAura);
      }
      if (packTraits.cozyFloorAdd > 0) {
        addAuraItem('Cozy Mood Floor', `+${packTraits.cozyFloorAdd}`);
      }
      if (packTraits.moodDecayMult < 1) {
        addAuraItem('Mood Decay', `-${formatPctStat(1 - packTraits.moodDecayMult)}%`, packTraits.moodDecayMult <= PACK_AURA_CAPS.moodDecayFloorMult);
      }
      if (packTraits.offlineBonus > 0) {
        addAuraItem('Offline Earnings', `+${formatPctStat(packTraits.offlineBonus)}%`, getTotalOfflineRate() >= MAX_TOTAL_OFFLINE_RATE);
      }
      if (packTraits.offlineMagicBonus > 0) {
        addAuraItem('Bonus Offline Magic', magicInlineHtml(`+${formatPctStat(packTraits.offlineMagicBonus)}%`), packTraits.offlineMagicBonus >= MAX_OFFLINE_MAGIC_BONUS);
      }
      setHtmlIfChanged(
        packAurasEl,
        auraItems.length > 0 ? auraItems.join('') : '<span class="pack-aura-empty">None active</span>'
      );
    }
    if (isModalCurrentlyOpen('packAuraModal')) {
      renderPackAuraReportModal();
    }
    if (isModalCurrentlyOpen('decorReportModal')) {
      renderDecorReportModal();
    }
    const statPrestigeLevelEl = document.getElementById('statPrestigeLevel');
    if (statPrestigeLevelEl) {
      statPrestigeLevelEl.textContent = `★ ${prestigeLevel}`;
    }
    const statPrestigeBonusesEl = document.getElementById('statPrestigeBonuses');
    if (statPrestigeBonusesEl) {
      const pBonus = getCurrentPrestigeBonus();
      const pBone = getPrestigeBoneMult(pBonus);
      const pMagic = getPrestigeMagicMult(pBonus);
      const pXp = getPrestigeXpMult(pBonus);
      const pCap = formatCompactBoneCap(getCurrentBoneCap());
      const pShiny = getPrestigeShinyBoost(pBonus);
      statPrestigeBonusesEl.textContent = prestigeLevel > 0 || pBonus > 0
        ? `${pBone.toFixed(2)}× Bones | ${pMagic.toFixed(2)}× Magic | ${pXp.toFixed(2)}× XP | ${pCap} Cap | ${pShiny.toFixed(2)}× Shiny`
        : `Base (${pCap} Cap)`;
    }
    const statWeeklyParkScoreEl = document.getElementById('statWeeklyParkScore');
    const statHighestParkScoreEl = document.getElementById('statHighestParkScore');
    if (statWeeklyParkScoreEl || statHighestParkScoreEl) {
      const liveScore = getLiveParkScoreBreakdown();
      if (statWeeklyParkScoreEl) {
        statWeeklyParkScoreEl.textContent = `${liveScore.totalScore.toLocaleString()} / 1,000 (${liveScore.tier.shortName})`;
      }
      if (statHighestParkScoreEl) {
        const bestScore = Math.max(0, Math.round(Number(state.highestParkScore) || 0));
        const bestTier = getParkScoreTier(bestScore);
        const weekRange = state.highestParkScoreWeekKey ? ` • ${formatWeekRangeLabel(state.highestParkScoreWeekKey)}` : '';
        statHighestParkScoreEl.textContent =
          bestScore > 0
            ? `${bestScore.toLocaleString()} / 1,000 (${bestTier.shortName}${weekRange})`
            : '0 / 1,000';
      }
    }
    const startDateEl = document.getElementById('statStartDate');
    if (startDateEl) {
      const startTs = typeof state.startDate === 'number' && Number.isFinite(state.startDate) && state.startDate > 0
        ? state.startDate
        : Date.now();
      startDateEl.textContent = new Date(startTs).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    }
    const activeTimeEl = document.getElementById('statActiveTime');
    if (activeTimeEl) {
      activeTimeEl.textContent = formatActivePlayTime(state.activePlaySeconds);
    }

    refreshWeatherHUD();
    refreshMoodHUD();
    refreshParkScoreHUD();

    refreshTreatButtonStates();

    refreshOpenRerollModal();

    refreshGoalBadges();
    const goalsTabEl = document.getElementById('tab-goals');
    if (goalsTabEl && goalsTabEl.classList.contains('active') && gameModal && gameModal.style.display === 'flex') {
      renderGoalsTab(false);
    }
  }

  const hudAndGoals = createHudAndGoalsUI({
    getState: () => state,
    getDogs: () => dogs,
    getViewport: () => ({ w: viewportW, h: viewportH }),
    hasActiveOfflineModal: () => hasActiveOfflineModal(),
    isEditingSettingsParkName: () => isEditingSettingsParkName(),
    sfx,
    tabBtns,
    helpModal,
    introModal,
    settingsParkNameInput,
    initAudio,
    ensureCurrentDailyGoals,
    getCurrentBoneCap,
    getCurrentPrestigeBonus,
    getCurrentWeather,
    getNextWeatherInfo,
    getDecorBonuses,
    getDecorFloorBonus,
    getToyFloorBreakdown,
    getEffectiveHappinessFloor,
    getPackHappinessCap,
    getPackHappinessInfo,
    getLiveTreatAppetiteInfo,
    getLiveParkScoreBreakdown,
    getDogPetHappinessCooldownMs,
    getFreeTreatCooldownMs,
    getActiveParkName,
    getCurrencyPillAnchor,
    hasDiamondBowl,
    isEcstaticUnlocked,
    isMaxRollGrade,
    isModalCurrentlyOpen,
    formatCleanDecimal,
    formatPetCooldownShort,
    formatTimeSinceTreatShort,
    addMagicBones,
    addFloatingText,
    openMenu,
    renderRosterTab,
    flushPendingArrivalBanner,
    syncRootBackgroundColor,
    saveGame,
    updateUI,
    onOnboardingEvent: (ev) => notifyOnboarding(ev)
  });

  const {
    refreshGoalBadges,
    refreshDailyResetTimer,
    renderGoalsTab,
    containerHasActivePointer,
    weatherPopoverEl,
    moodPopoverEl,
    parkScorePopoverEl,
    getLastParkScoreLiveHudAt,
    formatWeatherCountdown,
    getActiveTreatTypeCount,
    refreshMoodHUD,
    refreshWeatherHUD,
    closeWeatherPopover,
    closeMoodPopover,
    closeParkScorePopover,
    refreshParkScoreHUD,
    maybeShowWeeklyScoreModal,
    claimPendingWeeklyScoreReward
  } = hudAndGoals;

  function handleAndroidBackNavigation(): boolean {
    if (isAnyCutsceneActive()) {
      skipActiveCutscene();
      return true;
    }
    if (parkScorePopoverEl && parkScorePopoverEl.style.display !== 'none') {
      closeParkScorePopover();
      return true;
    }
    if (moodPopoverEl && moodPopoverEl.style.display !== 'none') {
      closeMoodPopover();
      return true;
    }
    if (weatherPopoverEl && weatherPopoverEl.style.display !== 'none') {
      closeWeatherPopover();
      return true;
    }
    if (isModalCurrentlyOpen('weeklyScoreModal')) {
      claimPendingWeeklyScoreReward();
      return true;
    }
    if (isModalCurrentlyOpen('introModal')) {
      const introStep = getCurrentIntroStep();
      if (introStep === 3) {
        showIntroStep(2);
      } else if (introStep === 2) {
        showIntroStep(1);
      } else {
        commitIntroSelectionAndOpenGuide(false);
      }
      return true;
    }
    if (isModalCurrentlyOpen('helpModal')) {
      closeHelpModal();
      return true;
    }
    if (isModalCurrentlyOpen('resetConfirmModal') && resetConfirmModal) {
      resetConfirmModal.style.display = 'none';
      return true;
    }
    if (isModalCurrentlyOpen('clearTilesConfirmModal') && clearTilesConfirmModal) {
      clearTilesConfirmModal.style.display = 'none';
      return true;
    }
    if (isModalCurrentlyOpen('retireConfirmModal')) {
      closeRetireConfirmModal();
      return true;
    }
    if (isModalCurrentlyOpen('toBoxConfirmModal')) {
      closeToBoxConfirmModal();
      return true;
    }
    if (isModalCurrentlyOpen('treasureInspectModal')) {
      closeTreasureInspector();
      return true;
    }
    if (isModalCurrentlyOpen('rerollModal')) {
      closeRerollModal();
      return true;
    }
    if (isModalCurrentlyOpen('presetEditModal')) {
      closePresetEditModal();
      return true;
    }
    if (isModalCurrentlyOpen('dogManageModal')) {
      closeDogManageModal();
      return true;
    }
    if (isModalCurrentlyOpen('packAuraModal')) {
      closePackAuraModal();
      return true;
    }
    if (isModalCurrentlyOpen('decorReportModal')) {
      closeDecorReportModal();
      return true;
    }
    if (isModalCurrentlyOpen('prestigeModal')) {
      closePrestigeModal();
      return true;
    }
    if (isModalCurrentlyOpen('manorOfferingModal')) {
      closeManorOfferingModal();
      return true;
    }
    const boneCapModal = document.getElementById('boneCapModal');
    if (isModalCurrentlyOpen('boneCapModal') && boneCapModal) {
      boneCapModal.style.display = 'none';
      return true;
    }
    if (isModalCurrentlyOpen('offlineModal')) {
      closeOfflineModal();
      return true;
    }
    if (state.isPlacingDecor) {
      cancelDecorPlacement();
      return true;
    }
    if (state.isMovingDecor) {
      if (parkPresetsUI?.isOpen()) {
        parkPresetsUI.close();
        sfx.collect();
      } else if (state.movingDecorIndex !== null) {
        deselectMovingDecor();
        sfx.collect();
      } else {
        stopDecorMoveMode();
      }
      return true;
    }
    if (state.isPaintingTiles) {
      stopTilePaintMode();
      return true;
    }
    if (gameModal && gameModal.style.display === 'flex') {
      closeMenu();
      return true;
    }
    return false;
  }

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      handleAndroidBackNavigation();
    }
  });

  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  const isNativeCapacitor = Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());

  if (cap?.Plugins?.App?.addListener) {
    cap.Plugins.App.addListener('backButton', () => {
      const handled = handleAndroidBackNavigation();
      if (!handled) {
        saveGame();
        cap.Plugins?.App?.exitApp?.();
      }
    });
  }

  if (import.meta.env.DEV) {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => {
          reg.unregister().catch(() => {});
        });
      }).catch(() => {});
    }
    if ('caches' in window) {
      caches.keys().then((keys) => {
        keys.forEach((key) => {
          caches.delete(key).catch(() => {});
        });
      }).catch(() => {});
    }
  } else if (!isNativeCapacitor && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.error('Service worker registration failed:', err);
      });
    });
  }

  const BLOCKING_ONBOARDING_MODALS = [
    'introModal',
    'helpModal',
    'offlineModal',
    'weeklyScoreModal',
    'perkModal',
    'resetConfirmModal',
    'clearTilesConfirmModal',
    'retireConfirmModal',
    'toBoxConfirmModal',
    'rerollModal',
    'treasureInspectModal',
    'dogManageModal',
    'presetEditModal',
    'packAuraModal',
    'decorReportModal',
    'prestigeModal',
    'manorOfferingModal',
    'boneCapModal'
  ] as const;

  let sawLiveWeatherTransition = false;

  const getOnboardingMilestoneContext = (): OnboardingMilestoneContext => ({
    hasSeenIntro: Boolean(state.hasSeenIntro),
    activeRosterCount: state.roster.length,
    maxActiveDogs: getMaxDogs(),
    dogBoxCount: state.dogBox.length,
    placedDecorCount: countPurchasedPlacedDecor(state.placedDecorations),
    packHappiness: Math.round(getPackHappinessInfo().value),
    currentWeatherId: getCurrentWeather().id,
    weathersSeenCount: Array.isArray(state.weathersSeen) ? state.weathersSeen.length : 0,
    activeWeatherChangedLive: sawLiveWeatherTransition,
    hasManor: hasGrandDoghousePlaced() || (state.decorInventory.doghouseManor || 0) > 0,
    parkExpanded: Boolean(state.parkExpanded),
    lifetimeBones: Math.max(0, Number(state.lifetimeBones) || 0),
    prestigeLevel: Math.max(0, Math.floor(Number(state.prestigeLevel) || 0))
  });

  onboardingUI = createOnboardingUI({
    getOnboardingState: () => state.onboarding,
    getMilestoneContext: getOnboardingMilestoneContext,
    isAnyCutsceneActive,
    isMenuOpen: () => Boolean(gameModal && gameModal.style.display === 'flex'),
    getActiveMenuTabId: () => {
      const activeTab = document.querySelector<HTMLElement>('.tab-content.active');
      return activeTab ? activeTab.id : null;
    },
    hasBlockingModalOpen: () =>
      BLOCKING_ONBOARDING_MODALS.some(id => isModalCurrentlyOpen(id)) ||
      state.isPlacingDecor ||
      state.isPaintingTiles,
    isMovingDecor: () => state.isMovingDecor,
    isDecorPickedForMove: () => state.movingDecorIndex !== null || isStarterDoghouseSelected,
    getParkSignScreenRect: () => {
      const sign = state.placedDecorations.find(d => d.type === 'parkSign');
      if (!sign) return null;
      const p = getCenteredTilePos(sign.gx, sign.gy);
      const s = getScale();
      const canvasRect = canvas.getBoundingClientRect();
      return {
        left: canvasRect.left + p.x - 20 * s,
        top: canvasRect.top + p.y - 36 * s,
        width: 40 * s,
        height: 46 * s
      };
    },
    stopDecorMoveMode,
    isFreeTreatOnCooldown: () => getFreeTreatCooldownMs() > 0,
    closeHelpModal,
    closeMenu,
    initAudio,
    sfx,
    requestSave,
    onCoreCompleted: () => {
      state.hasSeenHint = true;
    }
  });

  loadGame();
  if (!state.hasSeenIntro) {
    openIntroModal();
  }
  syncOnboardingUI(true);

  lastTime = performance.now();
  let lastRosterUiRefresh = 0;
  let lastMoodUiRefresh = 0;
  let lastFreshToyTickSec = 0;
  let lastFreeTreatTickSec = -1;
  let lastLiveAppetiteState: TreatAppetiteState | null = null;
  let lastLiveOvernightRest: boolean | null = null;
  let lastWhistleCooldownTickSec = -1;
  let lastCanvasBoxCheckAt = 0;
  let lastRootBgSyncAt = 0;

  function loop(now: number): void {
    if (document.hidden) {
      lastTime = now;
      requestAnimationFrame(loop);
      return;
    }

    try {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = rawDt > 1 ? 0.016 : Math.min(0.05, Math.max(0, rawDt));
      const treatDt = Math.min(AWAY_MIN_SECONDS, Math.max(0, rawDt));

      if (dt > 0) {
        const prevActiveSec = Math.floor(Math.max(0, Number(state.activePlaySeconds) || 0));
        state.activePlaySeconds = Math.max(0, Number(state.activePlaySeconds) || 0) + dt;
        const dgBefore = ensureCurrentDailyGoals();
        const prevDailyMin = Math.floor(Number(dgBefore.progress.activeMinutes) || 0);
        dgBefore.progress.activeMinutes = (Number(dgBefore.progress.activeMinutes) || 0) + dt / 60;
        const nextDailyMin = Math.floor(dgBefore.progress.activeMinutes);
        const nextActiveSec = Math.floor(state.activePlaySeconds);
        if (nextActiveSec !== prevActiveSec) {
          if (cachedActiveTimeEl && gameModal && gameModal.style.display !== 'none') {
            cachedActiveTimeEl.textContent = formatActivePlayTime(state.activePlaySeconds);
          }
          if (nextActiveSec % 15 === 0 || nextDailyMin !== prevDailyMin) {
            if (recordCheckInIfEligible()) {
              requestSave();
            }
            refreshDailyResetTimer();
            refreshGoalBadges();
            if (cachedGoalsTabEl && cachedGoalsTabEl.classList.contains('active') && gameModal && gameModal.style.display === 'flex') {
              renderGoalsTab(false);
            }
          }
        }
      }

      // Smooth rotational inertia or choreographed Park Expansion / Prestige Cutscene camera
      if (!Number.isFinite(cameraAngle)) {
        cameraAngle = 0;
      }
      if (expansionCutscene.isActive()) {
        cameraVelocity = 0;
        expansionCutscene.step(dt, expansionCutsceneCallbacks);
        const cam = expansionCutscene.getCameraState();
        cameraAngle = cam.angle;
        userZoom = cam.zoom;
        cutsceneShakeX = cam.shakeX;
        cutsceneShakeY = cam.shakeY;
      } else if (prestigeCutscene.isActive()) {
        cameraVelocity = 0;
        prestigeCutscene.step(dt, prestigeCutsceneCallbacks);
        const cam = prestigeCutscene.getCameraState();
        cameraAngle = cam.angle;
        userZoom = cam.zoom;
        cutsceneShakeX = cam.shakeX;
        cutsceneShakeY = cam.shakeY;
      } else {
        cutsceneShakeX = 0;
        cutsceneShakeY = 0;
        if (!Number.isFinite(cameraVelocity) || activePointers.size > 0) {
          cameraVelocity = 0;
        }
        if (!isRotating && Math.abs(cameraVelocity) > 0.002) {
          cameraVelocity = Math.max(-MAX_CAMERA_VELOCITY, Math.min(MAX_CAMERA_VELOCITY, cameraVelocity));
          cameraAngle += cameraVelocity * dt;
          if (cameraAngle > Math.PI || cameraAngle < -Math.PI) {
            cameraAngle = ((cameraAngle + Math.PI) % (Math.PI * 2) + (Math.PI * 2)) % (Math.PI * 2) - Math.PI;
          }
          cameraVelocity *= Math.pow(0.06, dt);
          if (Math.abs(cameraVelocity) <= 0.002) {
            cameraVelocity = 0;
            state.cameraAngle = cameraAngle;
            requestSave();
          }
        }
      }

      const prevKongCeil = Math.ceil(state.kongTimer);
      const prevBaconCeil = Math.ceil(state.baconTimer);
      const prevCupCeil = Math.ceil(state.pupCupTimer);
      const prevXpCeil = Math.ceil(state.xpTreatTimer);
      const prevFeastCeil = Math.ceil(state.feastTimer);

      if (state.kongTimer > 0) {
        state.kongTimer = Math.max(0, state.kongTimer - treatDt);
        if (state.kongTimer === 0) state.kongStacks = 0;
      } else if (state.kongStacks > 0) {
        state.kongStacks = 0;
      }

      if (state.baconTimer > 0) {
        state.baconTimer = Math.max(0, state.baconTimer - treatDt);
        if (state.baconTimer === 0) {
          state.baconStacks = 0;
        }
      } else if (state.baconStacks > 0) {
        state.baconStacks = 0;
      }

      if (state.pupCupTimer > 0) {
        state.pupCupTimer = Math.max(0, state.pupCupTimer - treatDt);
        if (state.pupCupTimer === 0) {
          state.pupCupStacks = 0;
        }
      } else if (state.pupCupStacks > 0) {
        state.pupCupStacks = 0;
      }

      if (state.xpTreatTimer > 0) {
        state.xpTreatTimer = Math.max(0, state.xpTreatTimer - treatDt);
        if (state.xpTreatTimer === 0) state.xpTreatStacks = 0;
      } else if (state.xpTreatStacks > 0) {
        state.xpTreatStacks = 0;
      }

      if (state.feastTimer > 0) {
        state.feastTimer = Math.max(0, state.feastTimer - treatDt);
        if (state.feastTimer === 0) {
          state.feastStacks = 0;
        }
      } else if (state.feastStacks > 0) {
        state.feastStacks = 0;
      }

      const treatExpired =
        (prevKongCeil > 0 && state.kongTimer === 0) ||
        (prevBaconCeil > 0 && state.baconTimer === 0) ||
        (prevCupCeil > 0 && state.pupCupTimer === 0) ||
        (prevXpCeil > 0 && state.xpTreatTimer === 0) ||
        (prevFeastCeil > 0 && state.feastTimer === 0);

      if (
        Math.ceil(state.kongTimer) !== prevKongCeil ||
        Math.ceil(state.baconTimer) !== prevBaconCeil ||
        Math.ceil(state.pupCupTimer) !== prevCupCeil ||
        Math.ceil(state.xpTreatTimer) !== prevXpCeil ||
        Math.ceil(state.feastTimer) !== prevFeastCeil
      ) {
        refreshTreatButtonTimers();
        if (treatExpired) {
          updateUI();
        }
      }

      const freshNowMs = Date.now();
      let freshToyExpired = false;
      if (state.freshBallUntil > 0 && state.freshBallUntil <= freshNowMs) {
        state.freshBallUntil = 0;
        freshToyExpired = true;
      }
      if (state.freshDuckUntil > 0 && state.freshDuckUntil <= freshNowMs) {
        state.freshDuckUntil = 0;
        freshToyExpired = true;
      }
      if (state.freshFrisbeeUntil > 0 && state.freshFrisbeeUntil <= freshNowMs) {
        state.freshFrisbeeUntil = 0;
        freshToyExpired = true;
      }
      if (freshToyExpired) {
        lastFreshToyTickSec = Math.floor(freshNowMs / 1000);
        updateUI();
        requestSave();
      } else if (
        state.freshBallUntil > freshNowMs ||
        state.freshDuckUntil > freshNowMs ||
        state.freshFrisbeeUntil > freshNowMs
      ) {
        const freshSec = Math.floor(freshNowMs / 1000);
        if (freshSec !== lastFreshToyTickSec) {
          lastFreshToyTickSec = freshSec;
          refreshToyBoostBadges(freshNowMs);
        }
      }

      const freeTreatRemMs = getFreeTreatCooldownMs(freshNowMs);
      if (freeTreatRemMs > 0) {
        const freeSec = Math.floor(freshNowMs / 1000);
        if (freeSec !== lastFreeTreatTickSec) {
          lastFreeTreatTickSec = freeSec;
          refreshTreatButtonTimers(freshNowMs);
          refreshMoodHUD();
        }
      } else if (lastFreeTreatTickSec !== -1) {
        lastFreeTreatTickSec = -1;
        updateUI();
      }

      const whistleRemMs = getWhistleCooldownMs(freshNowMs);
      if (whistleRemMs > 0) {
        const whistleRemSec = Math.ceil(whistleRemMs / 1000);
        if (whistleRemSec !== lastWhistleCooldownTickSec) {
          lastWhistleCooldownTickSec = whistleRemSec;
          refreshWhistleButton(freshNowMs);
        }
      } else if (lastWhistleCooldownTickSec !== -1) {
        lastWhistleCooldownTickSec = -1;
        refreshWhistleButton(freshNowMs);
      }

      if (state.feastAnimTimer > 0) state.feastAnimTimer = Math.max(0, state.feastAnimTimer - dt);

      // Update Pack Happiness trickle (active shop treats), appetite care decay, or smooth floor recovery
      const prevMoodInfo = getPackHappinessInfo();
      const prevMoodRounded = prevMoodInfo.roundedPct;
      const prevMoodTier = prevMoodInfo.tier;
      const activeTreats = getActiveTreatTypeCount();
      const moodCap = getPackHappinessCap();
      const currentAppetite = getLiveTreatAppetiteInfo(freshNowMs);
      const overnightRestNow = isOvernightRestAt(freshNowMs);
      if (activeTreats > 0) {
        state.lastTreatAt = freshNowMs;
        const trickle = Math.min(0.45, activeTreats * HAPPINESS_TREAT_TRICKLE_PER_SEC) * dt;
        addPackHappiness(trickle, true);
      } else {
        const cozyFloor = getCozyFloor(freshNowMs);
        const effectiveFloor = getEffectiveHappinessFloor(freshNowMs);
        const minBound = Math.min(effectiveFloor, HAPPINESS_CRAVING_MIN_FLOOR);
        let cur = typeof state.packHappiness === 'number' && Number.isFinite(state.packHappiness)
          ? state.packHappiness
          : cozyFloor;
        if (cur > moodCap) {
          cur = moodCap;
        }
        if (cur < effectiveFloor) {
          // Smoothly warm back up toward Cozy Floor once pack is fed again
          cur = Math.min(effectiveFloor, cur + HAPPINESS_FLOOR_RECOVERY_PER_SEC * dt);
        } else if (!overnightRestNow && cur >= 90) {
          // Ecstatic zone requires active care; extra decor & traits slow cooling, hunger speeds it up
          const ecstaticCoolPerSec =
            (HAPPINESS_ECSTATIC_LIVE_COOL_PER_MIN / 60) *
            getEcstaticDecorDecayMult() *
            getPackTraitBonuses().moodDecayMult *
            currentAppetite.decayMult;
          cur = Math.max(effectiveFloor, cur - ecstaticCoolPerSec * dt);
        } else if (!overnightRestNow && cur > effectiveFloor) {
          // Live-park cooldown below Ecstatic, scaled by treat-appetite state
          const decayableSpan = Math.max(0, 90 - cozyFloor);
          const liveCoolPerSec =
            (decayableSpan / (HAPPINESS_LIVE_FULL_DECAY_HOURS * 3600)) *
            getPackTraitBonuses().moodDecayMult *
            currentAppetite.decayMult;
          cur = Math.max(effectiveFloor, cur - liveCoolPerSec * dt);
        }
        state.packHappiness = Math.max(minBound, Math.min(moodCap, cur));
      }
      const appetiteChanged = lastLiveAppetiteState !== currentAppetite.state;
      lastLiveAppetiteState = currentAppetite.state;
      const overnightRestChanged = lastLiveOvernightRest !== overnightRestNow;
      lastLiveOvernightRest = overnightRestNow;
      const nextMoodInfo = getPackHappinessInfo();
      const rolledOverWeek = applyParkScoreHappinessSegment(
        Math.max(0, freshNowMs - dt * 1000),
        freshNowMs,
        state.packHappiness
      );
      if (rolledOverWeek) {
        syncTodayCheckInToWeeklyParkScore(freshNowMs);
        syncDailyGoalsToWeeklyParkScore(freshNowMs);
        refreshParkScoreHUD(freshNowMs, false);
        saveGameAt(freshNowMs);
        maybeShowWeeklyScoreModal();
      } else if (freshNowMs - getLastParkScoreLiveHudAt() >= 1000) {
        refreshParkScoreHUD(freshNowMs, false);
      }
      if (nextMoodInfo.tier !== prevMoodTier) {
        updateUI();
      } else if (nextMoodInfo.roundedPct !== prevMoodRounded || appetiteChanged || overnightRestChanged) {
        refreshMoodHUD();
      }

      if (isAmbientActive() && !document.hidden) {
        ambientEventCooldown -= dt;
        if (ambientEventCooldown <= 0) {
          playAmbientParkEvent();
          const activeWeatherId = getCurrentWeather().id;
          if (activeWeatherId === 'rain' || activeWeatherId === 'heavyRain') {
            ambientEventCooldown = 2.2 + Math.random() * 2.8;
          } else if (activeWeatherId === 'windy') {
            ambientEventCooldown = 3.0 + Math.random() * 3.4;
          } else if (activeWeatherId === 'snow') {
            ambientEventCooldown = 4.6 + Math.random() * 4.2;
          } else if (activeWeatherId === 'aurora') {
            ambientEventCooldown = 4.4 + Math.random() * 3.8;
          } else if (activeWeatherId === 'twilight') {
            ambientEventCooldown = 3.2 + Math.random() * 3.8;
          } else {
            ambientEventCooldown = 3.4 + Math.random() * 4.2;
          }
        }
      }

      if (parkBarkCooldown > 0) {
        parkBarkCooldown = Math.max(0, parkBarkCooldown - dt);
      }
      if (parkBarkCooldown <= 0 && dogs.length > 0) {
        const awakeBarkReadyDogs = dogs.filter(d => d.canBark());
        if (awakeBarkReadyDogs.length > 0) {
          const barker = awakeBarkReadyDogs[Math.floor(Math.random() * awakeBarkReadyDogs.length)];
          if (barker.triggerBark()) {
            parkBarkCooldown = PARK_BARK_MIN_COOLDOWN + Math.random() * (PARK_BARK_MAX_COOLDOWN - PARK_BARK_MIN_COOLDOWN);
          } else {
            parkBarkCooldown = 1.5;
          }
        } else {
          parkBarkCooldown = 1.5;
        }
      }

      toyPhysics.stepToys(dt);

      const nowMs = Date.now();
      const liveFullMoon = isFullMoonDay(nowMs);
      if (!document.hidden && liveFullMoon !== lastFullMoonActive) {
        lastFullMoonActive = liveFullMoon;
        if (liveFullMoon) {
          addFloatingText(
            viewportW / 2,
            Math.max(122, viewportH * 0.21),
            'Full Moon All-Day Bonus! (2× Bones · +10% Magic · 1.5× Shiny)',
            '#dbeafe'
          );
          sfx.gather();
        }
        renderDogsShop();
        updateUI();
        refreshWeatherHUD();
      }
      const liveHour = getHourBucket(nowMs);
      if (!document.hidden && liveHour !== currentWeatherHour) {
        const prevWeatherId = getCurrentWeather().id;
        currentWeatherHour = liveHour;
        const w = getCurrentWeather();
        if (w.id !== prevWeatherId && state.onboarding.coreCompleted) {
          sawLiveWeatherTransition = true;
        }
        const recordedWeather = recordWeatherExperience(w.id, nowMs);
        if (w.id !== prevWeatherId || w.id !== 'aurora') {
          addFloatingText(
            viewportW / 2,
            Math.max(96, viewportH * 0.16),
            w.id === 'aurora' ? `Rare ${w.name}! (${w.modLabel})` : `${w.name} (${w.shortMod})`,
            w.id === 'aurora' ? '#7efce0' : '#ffeaa7'
          );
          sfx.gather();
        }
        if (recordedWeather) {
          requestSave();
        }
        updateAmbientBed();
        renderDogsShop();
        renderRosterTab();
        renderDogBoxTab();
        if (hasActiveDogManageModal() && isModalCurrentlyOpen('dogManageModal')) {
          renderDogManageModal();
        }
        updateUI();
        syncOnboardingUI(true);
      } else if (weatherPopoverEl && weatherPopoverEl.style.display !== 'none') {
        refreshWeatherHUD();
      }

      const activeWeatherId = getCurrentWeather().id;
      (['sunny', 'windy', 'rain', 'heavyRain', 'twilight', 'snow', 'aurora'] as WeatherId[]).forEach(wId => {
        const target = wId === activeWeatherId ? 1 : 0;
        const diff = target - weatherWeights[wId];
        if (Math.abs(diff) < 0.005) {
          weatherWeights[wId] = target;
        } else {
          weatherWeights[wId] += diff * Math.min(1, dt * 0.9);
        }
      });
      const wasWaterFrozen = isWaterFrozen();
      snowGroundCover = stepSnowCover(snowGroundCover, activeWeatherId, dt);
      const nowWaterFrozen = isWaterFrozen();
      if (nowWaterFrozen !== wasWaterFrozen) {
        if (nowWaterFrozen) {
          // Pond froze over: transition any swimming pups smoothly off swim & redirect walkers heading to pond into skating
          dogs.forEach(d => {
            if (d.state === 'SWIM') {
              d.cancelSwim();
              d.pickNewTarget();
            } else if (d.swimTarget && d.state === 'WALK') {
              d.onReachSwim = () => d.startSkating();
            }
          });
          tennisBall.wasInWater = false;
          frisbee.wasInWater = false;
          duck.wasInWater = false;
        } else {
          // Pond thawed back into liquid water: any pup skating or resting on water smoothly starts swimming
          dogs.forEach(d => {
            if (d.state === 'SKATE') {
              d.cancelSwim();
              if (isLiquidWaterTile(d.gx, d.gy)) {
                d.enterWaterFromPaint(Math.floor(d.gx), Math.floor(d.gy));
              } else {
                d.pickNewTarget();
              }
            } else if (d.swimTarget && d.state === 'WALK') {
              d.onReachSwim = () => d.startSwimming();
            } else if (isLiquidWaterTile(d.gx, d.gy) && (d.state === 'IDLE' || d.state === 'SLEEP' || d.state === 'SIT' || d.state === 'LAY' || d.state === 'DIG')) {
              d.enterWaterFromPaint(Math.floor(d.gx), Math.floor(d.gy));
            }
          });
        }
      }

      const hourFloat = getLocalHourFloat(nowMs);
      const baseSky = sampleTimeOfDaySky(hourFloat);
      const sunnyWeight = weatherWeights.sunny;
      const windyWeight = weatherWeights.windy;
      const rainWeight = weatherWeights.rain;
      const heavyRainWeight = weatherWeights.heavyRain;
      const twilightWeight = weatherWeights.twilight;
      const snowWeight = weatherWeights.snow;
      const auroraWeight = weatherWeights.aurora;

      if (heavyRainWeight > 0.35) {
        nextLightningTimer -= dt;
        if (nextLightningTimer <= 0) {
          triggerLightningStrike(viewportW, viewportH);
          nextLightningTimer = 5.5 + Math.random() * 8.5;
        }
      } else {
        nextLightningTimer = Math.min(nextLightningTimer, 1.8);
      }
      if (lightningBoltAge < lightningBoltDuration) {
        lightningBoltAge += dt;
      }
      if (lightningFlashAlpha > 0) {
        lightningFlashAlpha = Math.max(0, lightningFlashAlpha - dt * 2.9);
      }
      if (pendingThunderTimer >= 0) {
        pendingThunderTimer -= dt;
        if (pendingThunderTimer <= 0) {
          pendingThunderTimer = -1;
          playThunderRumble(pendingThunderIntensity);
        }
      }

      let skyTop = baseSky.top;
      let skyMid = baseSky.mid;
      let skyBot = baseSky.bot;
      let skyGlow = baseSky.glow;
      let skyGlowAlpha = baseSky.glowAlpha;

      if (sunnyWeight > 0.001) {
        const k = 0.26 * sunnyWeight * Math.max(0.25, baseSky.sunMix);
        skyTop = lerpRgb(skyTop, [60, 140, 224], k);
        skyMid = lerpRgb(skyMid, [114, 186, 242], k);
        skyBot = lerpRgb(skyBot, [182, 224, 246], k);
        skyGlow = lerpRgb(skyGlow, [255, 232, 166], 0.45 * sunnyWeight);
        skyGlowAlpha += 0.05 * sunnyWeight;
      }
      if (windyWeight > 0.001) {
        const k = 0.42 * windyWeight;
        skyTop = lerpRgb(skyTop, [20, 44, 62], k);
        skyMid = lerpRgb(skyMid, [46, 88, 102], k);
        skyBot = lerpRgb(skyBot, [92, 134, 136], k);
        skyGlow = lerpRgb(skyGlow, [160, 232, 220], 0.45 * windyWeight);
      }
      if (rainWeight > 0.001) {
        const k = 0.62 * rainWeight;
        skyTop = lerpRgb(skyTop, [16, 24, 42], k);
        skyMid = lerpRgb(skyMid, [32, 46, 68], k);
        skyBot = lerpRgb(skyBot, [52, 70, 92], k);
        skyGlow = lerpRgb(skyGlow, [116, 165, 212], 0.5 * rainWeight);
        skyGlowAlpha *= (1 - 0.55 * rainWeight);
      }
      if (heavyRainWeight > 0.001) {
        const k = 0.80 * heavyRainWeight;
        skyTop = lerpRgb(skyTop, [9, 13, 27], k);
        skyMid = lerpRgb(skyMid, [20, 30, 50], k);
        skyBot = lerpRgb(skyBot, [35, 48, 70], k);
        skyGlow = lerpRgb(skyGlow, [98, 132, 182], 0.55 * heavyRainWeight);
        skyGlowAlpha *= (1 - 0.78 * heavyRainWeight);
      }
      if (twilightWeight > 0.001) {
        const k = 0.56 * twilightWeight;
        skyTop = lerpRgb(skyTop, [14, 12, 38], k);
        skyMid = lerpRgb(skyMid, [42, 32, 78], k);
        skyBot = lerpRgb(skyBot, [78, 48, 96], k);
        skyGlow = lerpRgb(skyGlow, [172, 156, 252], 0.5 * twilightWeight);
      }
      if (snowWeight > 0.001) {
        const isNightSnow = baseSky.sunMix < 0.25;
        const k = (isNightSnow ? 0.48 : 0.52) * snowWeight;
        skyTop = lerpRgb(skyTop, isNightSnow ? [24, 38, 66] : [116, 146, 178], k);
        skyMid = lerpRgb(skyMid, isNightSnow ? [44, 66, 100] : [164, 192, 216], k);
        skyBot = lerpRgb(skyBot, isNightSnow ? [74, 100, 134] : [206, 224, 238], k);
        skyGlow = lerpRgb(skyGlow, [224, 242, 255], 0.52 * snowWeight);
        skyGlowAlpha *= (1 - 0.35 * snowWeight);
      }
      if (auroraWeight > 0.001) {
        const k = 0.9 * auroraWeight;
        skyTop = lerpRgb(skyTop, [5, 11, 28], k);
        skyMid = lerpRgb(skyMid, [10, 26, 48], k);
        skyBot = lerpRgb(skyBot, [15, 40, 62], k);
        skyGlow = lerpRgb(skyGlow, [64, 238, 198], 0.65 * auroraWeight);
        skyGlowAlpha = Math.max(skyGlowAlpha, 0.12 * auroraWeight);
      }

      const starVis = Math.max(0, Math.min(1, Math.max(baseSky.starMix, twilightWeight * 0.72, auroraWeight * 0.96) * (1 - 0.85 * rainWeight) * (1 - 0.94 * heavyRainWeight) * (1 - 0.55 * snowWeight)));
      const moonVis = Math.max(0, Math.min(1, Math.max(baseSky.moonMix, twilightWeight * 0.78, auroraWeight * 0.85) * (1 - 0.72 * rainWeight) * (1 - 0.88 * heavyRainWeight) * (1 - 0.32 * snowWeight)));
      const sunVis = Math.max(0, Math.min(1, baseSky.sunMix * (1 - 0.72 * rainWeight) * (1 - 0.90 * heavyRainWeight) * (1 - 0.55 * twilightWeight) * (1 - 0.45 * snowWeight) * (1 - 0.95 * auroraWeight)));

      // Guarantee zero aspect-ratio distortion even if WebKit resizes the canvas CSS box between resize events
      if (now - lastCanvasBoxCheckAt >= 250) {
        lastCanvasBoxCheckAt = now;
        const liveCanvasW = canvas.clientWidth;
        const liveCanvasH = canvas.clientHeight;
        if (
          liveCanvasW >= 240 &&
          liveCanvasH >= 240 &&
          (Math.abs(liveCanvasW - viewportW) > 1 || Math.abs(liveCanvasH - viewportH) > 1)
        ) {
          resize(true);
        }
      }

      ctx.clearRect(0, 0, viewportW, viewportH);

      // Dynamic Time-of-Day + Weather Skybox Backdrop
      const skyResult = renderSkyBackdrop({
        ctx,
        viewportW,
        viewportH,
        now,
        nowMs,
        hourFloat,
        skyTop,
        skyMid,
        skyBot,
        skyGlow,
        skyGlowAlpha,
        sunVis,
        moonVis,
        starVis,
        sunnyWeight,
        windyWeight,
        rainWeight,
        heavyRainWeight,
        snowWeight,
        auroraWeight,
        skyStars,
        lightningFlashAlpha,
        lightningOriginX,
        lightningBoltAge,
        lightningBoltDuration,
        lightningBoltSegments
      });
      const skyColorChanged = lastSkyBotRgb !== skyResult.skyBotRgb || lastSkyTopRgb !== skyResult.skyTopRgb;
      if (skyColorChanged) {
        lastSkyBotTuple = skyResult.skyBotTuple;
        lastSkyTopTuple = skyResult.skyTopTuple;
        lastSkyBotRgb = skyResult.skyBotRgb;
        lastSkyTopRgb = skyResult.skyTopRgb;
        document.documentElement.dataset.skyBot = skyResult.skyBotRgb;
      }
      if (skyColorChanged || now - lastRootBgSyncAt >= 350) {
        lastRootBgSyncAt = now;
        syncRootBackgroundColor();
      }

      // 3D Soil & Bedrock Island Platform
      const activeGridSize = getGridSize();
      const cutsceneActive = expansionCutscene.isActive();
      const prestigeCutsceneActive = prestigeCutscene.isActive();

      // Smoothly lift the island slightly above the bottom edit dock whenever Move/Place/Paint is active
      let targetEditOffsetY = 0;
      if (!cutsceneActive && !prestigeCutsceneActive && (state.isPlacingDecor || state.isMovingDecor || state.isPaintingTiles)) {
        const activeDockEl = state.isMovingDecor
          ? document.getElementById('moveDecorBanner')
          : state.isPlacingDecor
            ? document.getElementById('placementBanner')
            : document.getElementById('tilePaintBar');
        const activeDockH = activeDockEl ? activeDockEl.offsetHeight : 0;
        if (activeDockH > 0) {
          const effVisibleH = lastVisibleH || viewportH;
          const dockTopY = effVisibleH - (activeDockH + 14);
          const curScale = getScale();
          const islandHalfH = (activeGridSize * BASE_TILE_H * curScale) / 2;
          const islandBottomY = baseOriginY + islandHalfH + 22 * curScale;
          const islandTopY = baseOriginY - islandHalfH - 28 * curScale;
          const topSafeY = viewportW < 660 ? 96 : 16;
          const maxSafeLift = Math.max(0, islandTopY - topSafeY);
          const overlapLift = Math.max(0, islandBottomY + 10 - dockTopY);
          const comfortableLift = Math.min(28, activeDockH * 0.34);
          targetEditOffsetY = Math.min(maxSafeLift, Math.max(overlapLift, comfortableLift));
        }
      }
      if (Math.abs(targetEditOffsetY - editModeOriginOffsetY) > 0.25) {
        editModeOriginOffsetY += (targetEditOffsetY - editModeOriginOffsetY) * Math.min(1, dt * 11);
      } else {
        editModeOriginOffsetY = targetEditOffsetY;
      }
      originY = baseOriginY - editModeOriginOffsetY;

      if (prestigeCutsceneActive) {
        prestigeCutscene.drawBackgroundAtmosphere(
          ctx,
          viewportW,
          viewportH,
          gridToScreen(activeGridSize * 0.5, activeGridSize * 0.5),
          getScale()
        );
      }
      const baseIslandSize = cutsceneActive ? expansionCutscene.getBaseIslandSize() : activeGridSize;

      if (cutsceneActive) {
        drawIslandBase(baseIslandSize);
        const curScale = getScale();
        expansionCutscene.drawSurveyOutline(ctx, gridToScreen, curScale);
        // Draw original 7×7 interior tiles first
        for (let gx = 0; gx < 7; gx++) {
          for (let gy = 0; gy < 7; gy++) {
            drawIsometricTile(gx, gy);
          }
        }
        // Draw rising outer-rim tiles back-to-front with their own 3D soil/bedrock block while mid-air
        const outerTiles: Array<{
          gx: number;
          gy: number;
          sortY: number;
          rise: ReturnType<ParkExpansionCutscene['getTileRiseState']>;
        }> = [];
        for (let gx = 0; gx < activeGridSize; gx++) {
          for (let gy = 0; gy < activeGridSize; gy++) {
            if (gx < 7 && gy < 7) continue;
            const rise = expansionCutscene.getTileRiseState(gx, gy, curScale);
            if (!rise.visible) continue;
            outerTiles.push({
              gx,
              gy,
              sortY: gridToScreen(gx + 0.5, gy + 0.5).y,
              rise
            });
          }
        }
        outerTiles.sort((a, b) => a.sortY - b.sortY);
        outerTiles.forEach(item => {
          if (baseIslandSize < 8 || Math.abs(item.rise.offsetY) > 0.5) {
            expansionCutscene.drawRisingTileSkirt(
              ctx,
              item.gx,
              item.gy,
              item.rise.offsetY,
              item.rise.alpha,
              item.rise.glowAlpha,
              gridToScreen,
              curScale
            );
          }
          drawIsometricTile(item.gx, item.gy, item.rise.offsetY, item.rise.alpha);
        });
        drawConnectedWaterLayer();
        drawTileGrassTufts((gx, gy) => expansionCutscene.getTileRiseState(gx, gy, curScale));
      } else {
        let tileFingerprint = '';
        for (let gx = 0; gx < activeGridSize; gx++) {
          for (let gy = 0; gy < activeGridSize; gy++) {
            const st = getTileStyle(gx, gy);
            tileFingerprint += st === 'grass' ? 'g' : st === 'cobble' ? 'c' : st === 'sand' ? 's' : st === 'moss' ? 'm' : st === 'clover' ? 'l' : 'w';
          }
        }
        const terrainCacheKey = [
          viewportW,
          viewportH,
          Math.round(lastDpr * 100),
          Math.round(originX * 10),
          Math.round(originY * 10),
          Math.round(getScale() * 1000),
          Math.round(cameraAngle * 10000),
          activeGridSize,
          Math.round(snowGroundCover * 40),
          tileFingerprint
        ].join('|');
        drawCachedStaticTerrain(viewportW, viewportH, lastDpr || 1, terrainCacheKey);
        drawConnectedWaterLayer();
        drawTerrainSnowGlints();
      }

      // Occupied-Tile & Water-Tile Overlay while placing decor so open dry tiles are unmistakable
      if (state.isPlacingDecor) {
        const occupied = getOccupiedTileMap();
        const blockedKeys = new Set<string>();
        occupied.forEach((_, key) => {
          blockedKeys.add(key);
        });
        const canPlaceOnWater =
          state.activeDecorType === 'steppingPath' && getSelectedDecorColor('steppingPath') === 'cedar';
        if (!canPlaceOnWater) {
          Object.entries(state.tileMap || {}).forEach(([k, style]) => {
            if (style === 'water') blockedKeys.add(k);
          });
        }
        ctx.save();
        blockedKeys.forEach(key => {
          const [gxStr, gyStr] = key.split(',');
          const ogx = Number(gxStr);
          const ogy = Number(gyStr);
          const top = gridToScreen(ogx, ogy);
          const right = gridToScreen(ogx + 1, ogy);
          const bottom = gridToScreen(ogx + 1, ogy + 1);
          const left = gridToScreen(ogx, ogy + 1);

          ctx.beginPath();
          ctx.moveTo(top.x, top.y);
          ctx.lineTo(right.x, right.y);
          ctx.lineTo(bottom.x, bottom.y);
          ctx.lineTo(left.x, left.y);
          ctx.closePath();
          ctx.fillStyle = 'rgba(255, 107, 107, 0.22)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 118, 117, 0.72)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // Non-hue-only crisp diagonal cross mark inside blocked tile
          const cPos = getCenteredTilePos(ogx, ogy);
          const r = 6 * getScale();
          ctx.strokeStyle = 'rgba(255, 220, 220, 0.65)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cPos.x - r, cPos.y - r * 0.55);
          ctx.lineTo(cPos.x + r, cPos.y + r * 0.55);
          ctx.moveTo(cPos.x + r, cPos.y - r * 0.55);
          ctx.lineTo(cPos.x - r, cPos.y + r * 0.55);
          ctx.stroke();
        });
        ctx.restore();
      }

      // Pond Zone Guide Overlay while painting Sparkling Water tiles (shows protected outer shoreline & item-occupied tiles)
      if (state.isPaintingTiles && state.activeTileBrush === 'water') {
        const atWaterCap = getWaterTileCount() >= getMaxWaterTiles(activeGridSize);
        ctx.save();
        for (let tx = 0; tx < activeGridSize; tx++) {
          for (let ty = 0; ty < activeGridSize; ty++) {
            const isEdge = isOuterEdgeTile(tx, ty, activeGridSize);
            const hasItem = !isEdge && getWaterBlockingItemLabel(tx, ty) !== null;
            if (!isEdge && !hasItem && !atWaterCap) continue;
            if (!isEdge && !hasItem && state.tileMap[`${tx},${ty}`] === 'water') continue;

            const top = gridToScreen(tx, ty);
            const right = gridToScreen(tx + 1, ty);
            const bottom = gridToScreen(tx + 1, ty + 1);
            const left = gridToScreen(tx, ty + 1);

            ctx.beginPath();
            ctx.moveTo(top.x, top.y);
            ctx.lineTo(right.x, right.y);
            ctx.lineTo(bottom.x, bottom.y);
            ctx.lineTo(left.x, left.y);
            ctx.closePath();

            if (hasItem) {
              ctx.fillStyle = 'rgba(255, 107, 107, 0.22)';
              ctx.fill();
              ctx.strokeStyle = 'rgba(255, 118, 117, 0.68)';
              ctx.lineWidth = 1.4;
              ctx.stroke();

              const cPos = getCenteredTilePos(tx, ty);
              const r = 5.5 * getScale();
              ctx.strokeStyle = 'rgba(255, 224, 224, 0.65)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(cPos.x - r, cPos.y - r * 0.55);
              ctx.lineTo(cPos.x + r, cPos.y + r * 0.55);
              ctx.moveTo(cPos.x + r, cPos.y - r * 0.55);
              ctx.lineTo(cPos.x - r, cPos.y + r * 0.55);
              ctx.stroke();
            } else if (isEdge) {
              ctx.fillStyle = 'rgba(20, 34, 48, 0.16)';
              ctx.fill();
              ctx.strokeStyle = 'rgba(182, 232, 255, 0.24)';
              ctx.lineWidth = 1.0;
              ctx.stroke();
            } else {
              // At water cap: softly mute remaining dry interior tiles
              ctx.fillStyle = 'rgba(253, 203, 110, 0.10)';
              ctx.fill();
            }
          }
        }
        ctx.restore();
      }

      // Move / Remove Decor Overlay: Phase 1 highlights all placed decor & doghouse in mint; Phase 2 highlights picked item in gold + red blocked tiles
      if (state.isMovingDecor) {
        ctx.save();
        const activeMovingDec =
          !isStarterDoghouseSelected && state.movingDecorIndex !== null
            ? state.placedDecorations[state.movingDecorIndex]
            : null;

        if (!isStarterDoghouseSelected && !activeMovingDec) {
          // Pick phase: highlight all placed decoration footprints (and Starter Doghouse) in mint with a subtle 4-way move mark
          const editableTileKeys = new Set<string>();
          if (!hasGrandDoghousePlaced()) {
            const dh = getStarterDoghouseTile();
            editableTileKeys.add(`${dh.gx},${dh.gy}`);
          }
          state.placedDecorations.forEach(dec => {
            getDecorFootprint(dec.type, dec.gx, dec.gy, dec.rotation).forEach(t => {
              editableTileKeys.add(`${t.gx},${t.gy}`);
            });
          });

          editableTileKeys.forEach(key => {
            const [gxStr, gyStr] = key.split(',');
            const ogx = Number(gxStr);
            const ogy = Number(gyStr);
            const top = gridToScreen(ogx, ogy);
            const right = gridToScreen(ogx + 1, ogy);
            const bottom = gridToScreen(ogx + 1, ogy + 1);
            const left = gridToScreen(ogx, ogy + 1);

            ctx.beginPath();
            ctx.moveTo(top.x, top.y);
            ctx.lineTo(right.x, right.y);
            ctx.lineTo(bottom.x, bottom.y);
            ctx.lineTo(left.x, left.y);
            ctx.closePath();
            ctx.fillStyle = 'rgba(85, 239, 196, 0.24)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(85, 239, 196, 0.88)';
            ctx.lineWidth = 1.75;
            ctx.stroke();

            // Non-hue-only subtle 4-way move crosshair inside highlighted tile
            const cPos = getCenteredTilePos(ogx, ogy);
            const r = 6 * getScale();
            ctx.strokeStyle = 'rgba(225, 255, 246, 0.82)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(cPos.x - r, cPos.y);
            ctx.lineTo(cPos.x + r, cPos.y);
            ctx.moveTo(cPos.x, cPos.y - r * 0.62);
            ctx.lineTo(cPos.x, cPos.y + r * 0.62);
            ctx.stroke();
          });
        } else {
          // Selected phase: highlight selected decoration or doghouse footprint in gold
          const selectedFootprint = isStarterDoghouseSelected
            ? [getStarterDoghouseTile()]
            : getDecorFootprint(activeMovingDec!.type, activeMovingDec!.gx, activeMovingDec!.gy, activeMovingDec!.rotation);
          selectedFootprint.forEach(t => {
            const top = gridToScreen(t.gx, t.gy);
            const right = gridToScreen(t.gx + 1, t.gy);
            const bottom = gridToScreen(t.gx + 1, t.gy + 1);
            const left = gridToScreen(t.gx, t.gy + 1);
            ctx.beginPath();
            ctx.moveTo(top.x, top.y);
            ctx.lineTo(right.x, right.y);
            ctx.lineTo(bottom.x, bottom.y);
            ctx.lineTo(left.x, left.y);
            ctx.closePath();
            ctx.fillStyle = 'rgba(255, 234, 167, 0.28)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 234, 167, 0.92)';
            ctx.lineWidth = 2.0;
            ctx.stroke();
          });

          // Show blocked/water tiles for all movable items (including Starter Doghouse & Grand Doghouse Manor)
          const occupied = isStarterDoghouseSelected
            ? getOccupiedTileMap(undefined, true)
            : getOccupiedTileMap(state.movingDecorIndex ?? undefined);
          const blockedKeys = new Set<string>();
          occupied.forEach((_label, key) => {
            blockedKeys.add(key);
          });
          const canMoveToWater = Boolean(
            activeMovingDec && activeMovingDec.type === 'steppingPath' && activeMovingDec.color === 'cedar'
          );
          if (!canMoveToWater) {
            Object.entries(state.tileMap || {}).forEach(([k, style]) => {
              if (style === 'water') blockedKeys.add(k);
            });
          }

          blockedKeys.forEach(key => {
            const [gxStr, gyStr] = key.split(',');
            const ogx = Number(gxStr);
            const ogy = Number(gyStr);
            const top = gridToScreen(ogx, ogy);
            const right = gridToScreen(ogx + 1, ogy);
            const bottom = gridToScreen(ogx + 1, ogy + 1);
            const left = gridToScreen(ogx, ogy + 1);

            ctx.beginPath();
            ctx.moveTo(top.x, top.y);
            ctx.lineTo(right.x, right.y);
            ctx.lineTo(bottom.x, bottom.y);
            ctx.lineTo(left.x, left.y);
            ctx.closePath();
            ctx.fillStyle = 'rgba(255, 107, 107, 0.22)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 118, 117, 0.72)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            const cPos = getCenteredTilePos(ogx, ogy);
            const r = 6 * getScale();
            ctx.strokeStyle = 'rgba(255, 220, 220, 0.65)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(cPos.x - r, cPos.y - r * 0.55);
            ctx.lineTo(cPos.x + r, cPos.y + r * 0.55);
            ctx.moveTo(cPos.x + r, cPos.y - r * 0.55);
            ctx.lineTo(cPos.x - r, cPos.y + r * 0.55);
            ctx.stroke();
          });
        }
        ctx.restore();
      }

      // Tile Tap Ripples
      for (let i = tileRipples.length - 1; i >= 0; i--) {
        const r = tileRipples[i];
        r.age += dt;
        if (r.age >= r.duration) {
          tileRipples.splice(i, 1);
          continue;
        }
        const t = r.age / r.duration;
        const pos = getCenteredTilePos(r.gx, r.gy);
        const scale = getScale();
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y, (10 + t * 24) * scale, (5 + t * 12) * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const renderables: Array<{ sortY: number; draw: () => void }> = [];
      const placedManor = getPlacedManor();
      if (placedManor) {
        const manorGx = placedManor.gx;
        const manorGy = placedManor.gy;
        const manorRotation = placedManor.rotation;
        renderables.push({
          sortY: gridToScreen(manorGx + 1.0, manorGy + 1.0).y + 4 * getScale(),
          draw: () => drawGrandDoghouseManor(manorGx, manorGy, manorRotation)
        });
      } else {
        const dh = getStarterDoghouseTile();
        const dhRot = state.doghouseRotation;
        renderables.push({
          sortY: getCenteredTilePos(dh.gx, dh.gy).y,
          draw: () => drawDoghouse(dh.gx, dh.gy, dhRot)
        });
      }
      const activeBowlPos = getWaterBowlPos();
      renderables.push({ sortY: gridToScreen(activeBowlPos.gx, activeBowlPos.gy).y, draw: drawDogWaterBowl });
      if (parkSignBounce > 0) {
        parkSignBounce = Math.max(0, parkSignBounce - dt * 1.9);
      }

      fountainAnimPhase += dt * 4.2;
      windmillSpinPhase += dt * (0.55 + weatherWeights.windy * 4.2 + weatherWeights.heavyRain * 1.15);

      if (state.placedDecorations) {
        const curDecorScale = getScale();
        const placedKeySet = new Set<string>();
        state.placedDecorations.forEach(d => {
          if (d.type === 'steppingPath' || d.type === 'fence') {
            placedKeySet.add(`${d.type}:${d.gx},${d.gy}`);
          }
        });
        const getNeighborMask = (type: 'steppingPath' | 'fence', gx: number, gy: number): NeighborMask => ({
          n: placedKeySet.has(`${type}:${gx},${gy - 1}`),
          s: placedKeySet.has(`${type}:${gx},${gy + 1}`),
          e: placedKeySet.has(`${type}:${gx + 1},${gy}`),
          w: placedKeySet.has(`${type}:${gx - 1},${gy}`),
          ne: placedKeySet.has(`${type}:${gx + 1},${gy - 1}`),
          nw: placedKeySet.has(`${type}:${gx - 1},${gy - 1}`),
          se: placedKeySet.has(`${type}:${gx + 1},${gy + 1}`),
          sw: placedKeySet.has(`${type}:${gx - 1},${gy + 1}`)
        });

        state.placedDecorations.forEach(dec => {
          let decorLiftY = 0;
          let decorAlpha = 1;
          if (cutsceneActive) {
            const footprint = getDecorFootprint(dec.type, dec.gx, dec.gy, dec.rotation);
            const outerTile = footprint.find(t => t.gx === 7 || t.gy === 7);
            if (outerTile) {
              const rise = expansionCutscene.getTileRiseState(outerTile.gx, outerTile.gy, curDecorScale);
              if (!rise.visible) return;
              decorLiftY = rise.offsetY;
              decorAlpha = rise.alpha;
            }
          }
          const wrapDecorDraw = (drawFn: () => void): (() => void) => {
            if (Math.abs(decorLiftY) <= 0.05 && decorAlpha >= 0.999) return drawFn;
            return () => {
              ctx.save();
              ctx.translate(0, decorLiftY);
              ctx.globalAlpha *= Math.max(0, Math.min(1, decorAlpha));
              drawFn();
              ctx.restore();
            };
          };
          const centeredY = getCenteredTilePos(dec.gx, dec.gy).y;
          if (dec.type === 'steppingPath') {
            const mask = getNeighborMask('steppingPath', dec.gx, dec.gy);
            const isOverWater = state.tileMap[`${dec.gx},${dec.gy}`] === 'water';
            renderables.push({
              sortY: -100000 + centeredY,
              draw: wrapDecorDraw(() => drawSteppingPath(dec.gx, dec.gy, dec.color, dec.rotation, mask, isOverWater))
            });
          } else if (dec.type === 'fence') {
            const mask = getNeighborMask('fence', dec.gx, dec.gy);
            const fOff = getFenceAnchorOffset(dec.gx, dec.gy, activeGridSize, dec.rotation);
            const fenceSortY = gridToScreen(dec.gx + 0.5 + fOff.u, dec.gy + 0.5 + fOff.v).y;
            renderables.push({
              sortY: fenceSortY,
              draw: wrapDecorDraw(() => drawParkFence(dec.gx, dec.gy, dec.color, dec.rotation, mask))
            });
          } else if (dec.type === 'parkSign') {
            renderables.push({
              sortY: centeredY,
              draw: wrapDecorDraw(() => drawParkSignpost(dec.gx, dec.gy, dec.color))
            });
          } else if (dec.type === 'tree') {
            renderables.push({
              sortY: centeredY,
              draw: wrapDecorDraw(() => drawCustomTree(dec.gx, dec.gy, dec.color))
            });
          } else if (dec.type === 'pineTree') {
            renderables.push({
              sortY: centeredY,
              draw: wrapDecorDraw(() => drawPineTree(dec.gx, dec.gy, dec.color))
            });
          } else if (dec.type === 'flowers') {
            renderables.push({
              sortY: centeredY,
              draw: wrapDecorDraw(() => drawFlowerPatch(dec.gx, dec.gy, dec.color))
            });
          } else if (dec.type === 'mushrooms') {
            const mColor = (dec.color as MushroomColorId | undefined) || 'lavender';
            const palette = MUSHROOM_COLOR_PALETTES[mColor] || MUSHROOM_COLOR_PALETTES.lavender;
            renderables.push({
              sortY: centeredY,
              draw: wrapDecorDraw(() =>
                drawMushroomCluster({
                  gx: dec.gx,
                  gy: dec.gy,
                  color: palette.color,
                  capDark: palette.capDark,
                  glow: palette.glow
                })
              )
            });
          } else if (dec.type === 'fountain') {
            renderables.push({
              sortY: centeredY,
              draw: wrapDecorDraw(() => drawWaterFountain(dec.gx, dec.gy, dec.color))
            });
          } else if (dec.type === 'hydrant') {
            renderables.push({
              sortY: centeredY,
              draw: wrapDecorDraw(() => drawFireHydrant(dec.gx, dec.gy, dec.color))
            });
          } else if (dec.type === 'slide') {
            const basis = getSlideBasis(dec.gx, dec.gy, dec.rotation);
            const yStart = gridToScreen(basis.startGx, basis.startGy).y;
            const yEnd = gridToScreen(basis.startGx + basis.dirGx, basis.startGy + basis.dirGy).y;
            renderables.push({
              sortY: (yStart + yEnd) * 0.5,
              draw: wrapDecorDraw(() => drawDogSlide(dec.gx, dec.gy, dec.color, dec.rotation))
            });
          } else if (dec.type === 'lamp') {
            renderables.push({
              sortY: centeredY,
              draw: wrapDecorDraw(() => drawLampPost(dec.gx, dec.gy, dec.color))
            });
          } else if (dec.type === 'campfire') {
            renderables.push({
              sortY: centeredY,
              draw: wrapDecorDraw(() => drawCampfire(dec.gx, dec.gy, dec.color))
            });
          } else if (dec.type === 'windmill') {
            renderables.push({
              sortY: centeredY,
              draw: wrapDecorDraw(() => drawWindmill(dec.gx, dec.gy, dec.color))
            });
          } else if (dec.type === 'gazebo') {
            renderables.push({
              sortY: gridToScreen(dec.gx + 1.0, dec.gy + 1.0).y,
              draw: wrapDecorDraw(() => drawGazebo(dec.gx, dec.gy, dec.color, dec.rotation))
            });
          } else if (dec.type === 'goldenHydrant') {
            renderables.push({
              sortY: centeredY,
              draw: wrapDecorDraw(() => drawGoldenFireHydrant(dec.gx, dec.gy, dec.color))
            });
          }
        });
      }

      if (state.hasTennisBall) {
        renderables.push({ sortY: gridToScreen(tennisBall.gx, tennisBall.gy).y, draw: drawTennisBall });
      }
      if (state.hasFrisbee) {
        renderables.push({ sortY: gridToScreen(frisbee.gx, frisbee.gy).y, draw: drawFrisbee });
      }
      if (state.hasDuck) {
        renderables.push({ sortY: gridToScreen(duck.gx, duck.gy).y, draw: drawDuck });
      }

      updateWorldTreats(dt);
      worldTreats.forEach(treat => {
        if (treat.consumed) return;
        renderables.push({
          sortY: gridToScreen(treat.gx, treat.gy).y,
          draw: () => drawWorldTreat(treat)
        });
      });

      dogs.forEach(dog => {
        dog.update(dt);
        let dogSortY = gridToScreen(dog.gx, dog.gy).y;
        if ((dog.state === 'SLIDE_CLIMB' || dog.state === 'SLIDE_DOWN') && dog.slideTarget) {
          const basis = getSlideBasis(dog.slideTarget.gx, dog.slideTarget.gy, dog.slideTarget.rotation);
          const y1 = gridToScreen(basis.startGx, basis.startGy).y;
          const y2 = gridToScreen(basis.startGx + basis.dirGx, basis.startGy + basis.dirGy).y;
          dogSortY = Math.max(y1, y2) + 2;
        } else if (dog.state === 'DRINK' && dog.drinkTarget) {
          const waterSortY = dog.drinkTarget.kind === 'bowl'
            ? gridToScreen(activeBowlPos.gx, activeBowlPos.gy).y
            : getCenteredTilePos(dog.drinkTarget.gx ?? 0, dog.drinkTarget.gy ?? 0).y;
          dogSortY = Math.max(dogSortY, waterSortY + 1);
        } else if (dog.state === 'EAT' && dog.treatTarget) {
          // Keep the treat crisply in front of the dipping snout so the dog's head never hides it
          const treatSortY = gridToScreen(dog.treatTarget.gx, dog.treatTarget.gy).y;
          dogSortY = Math.min(dogSortY, treatSortY - 0.8);
        }
        renderables.push({
          sortY: dogSortY,
          draw: () => dog.draw(ctx)
        });
      });

      renderables.sort((a, b) => a.sortY - b.sortY);
      renderables.forEach(item => {
        if (item && typeof item.draw === 'function') {
          item.draw();
        }
      });

      const scale = getScale();

      renderWeatherOverlays({
        ctx,
        viewportW,
        viewportH,
        dt,
        scale,
        gridSize: getGridSize(),
        gridToScreen,
        skyTop,
        skyMid,
        skyBot,
        skyGlow,
        skyGlowAlpha,
        sunnyWeight,
        windyWeight,
        rainWeight,
        heavyRainWeight,
        twilightWeight,
        snowWeight,
        auroraWeight,
        fireflies,
        sunMotes,
        windGusts,
        windLeaves,
        rainDrops,
        rainSplashes,
        stormRainDrops,
        stormSplashes,
        snowFlakes,
        auroraMotes
      });

      if (cutsceneActive) {
        expansionCutscene.drawCelebrationEffects(ctx, viewportW, viewportH, gridToScreen, scale);
      }
      if (prestigeCutsceneActive) {
        const dogScreenPts = dogs.map(d => gridToScreen(d.gx, d.gy));
        prestigeCutscene.drawForegroundEffects(
          ctx,
          viewportW,
          viewportH,
          gridToScreen,
          activeGridSize,
          scale,
          dogScreenPts
        );
      }

      for (let i = barkPopups.length - 1; i >= 0; i--) {
        const b = barkPopups[i];
        b.age += dt;
        if (b.age >= b.duration) {
          barkPopups.splice(i, 1);
          continue;
        }

        const progress = b.age / b.duration;
        const alpha = Math.pow(1 - progress, 1.65);
        const floatUp = progress * 16;

        let bx = b.fallbackX;
        let by = b.fallbackY - floatUp;
        if (b.dog && dogs.some(d => d === b.dog)) {
          const dPos = gridToScreen(b.dog.gx, b.dog.gy);
          bx = dPos.x + (b.dog.facingRight ? 14 : -14) * scale;
          by = dPos.y + b.baseOffsetY - floatUp;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.font = '800 12px "Outfit", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(13, 11, 26, 0.85)';
        ctx.strokeText(b.text, bx, by);
        ctx.fillStyle = '#ffeaa7';
        ctx.fillText(b.text, bx, by);
        ctx.restore();
      }

      if (holdTimer) {
        const elapsed = performance.now() - holdStartTime;
        const progress = Math.min(1, elapsed / HOLD_DURATION);
        const rect = canvas.getBoundingClientRect();
        const hx = holdPosition.x - rect.left;
        const hy = holdPosition.y - rect.top;

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 234, 167, 0.9)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(hx, hy, 26, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 234, 167, 0.2)';
        ctx.beginPath();
        ctx.arc(hx, hy, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Coalesce overflow dropped bones directly into currency during rapid tap/dig storms
      while (droppedBones.length > 40) {
        const overflowBone = droppedBones.shift();
        if (!overflowBone) break;
        if (overflowBone.isMagic) {
          addMagicBones(Math.max(1, Math.round(overflowBone.value || 1)), true);
        } else {
          addRegularBones(overflowBone.value);
        }
        updateCurrencyHudFast();
        scheduleDeferredUIUpdate();
        requestSave();
      }

      for (let i = droppedBones.length - 1; i >= 0; i--) {
        const b = droppedBones[i];
        b.age += dt;

        if (b.age < 0.65) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vy += 320 * dt;
          if (b.y > b.groundY) {
            b.y = b.groundY;
            b.vy *= -0.4;
          }
        } else {
          const anchor = getCurrencyPillAnchor(b.isMagic);
          b.x += (anchor.flyX - b.x) * 6 * dt;
          b.y += (anchor.flyY - b.y) * 6 * dt;

          if (Math.hypot(anchor.flyX - b.x, anchor.flyY - b.y) < 18) {
            if (b.isMagic) {
              const magicAmt = Math.max(1, Math.round(b.value || 1));
              addMagicBones(magicAmt, true);
              sfx.magicCollect(getScreenPan(b.x));
              updateCurrencyHudFast();
              scheduleDeferredUIUpdate();
              const overlap = floatingTexts.some(
                ft => ft.align === 'left' && Math.abs(ft.y - anchor.textY) < 12 && ft.age < 0.25
              );
              addFloatingText(
                anchor.textX,
                anchor.textY + (overlap ? 12 : 0),
                `+${magicAmt}`,
                '#ffeaa7',
                'left',
                'magic'
              );
            } else {
              const added = addRegularBones(b.value);
              sfx.collect(getScreenPan(b.x));
              updateCurrencyHudFast();
              scheduleDeferredUIUpdate();
              if (added > 0) {
                const labelVal = Number.isInteger(added) ? added.toLocaleString() : added.toFixed(1);
                const overlap = floatingTexts.some(
                  ft => ft.align === 'left' && Math.abs(ft.y - anchor.textY) < 12 && ft.age < 0.25
                );
                addFloatingText(
                  anchor.textX,
                  anchor.textY + (overlap ? 12 : 0),
                  `+${labelVal}`,
                  '#55efc4',
                  'left'
                );
              }
            }
            droppedBones.splice(i, 1);
            requestSave();
            continue;
          }
        }

        drawBoneSprite(b.x, b.y, b.isMagic);
      }

      const drawCanvasHeart = (cx: number, cy: number, radius: number, color: string): void => {
        ctx.save();
        ctx.translate(cx, cy);
        const r = Math.max(3.5, radius);
        ctx.beginPath();
        ctx.moveTo(0, r * 0.88);
        ctx.bezierCurveTo(-r * 1.25, r * 0.15, -r * 1.15, -r * 0.92, -r * 0.48, -r * 0.92);
        ctx.bezierCurveTo(-r * 0.15, -r * 0.92, 0, -r * 0.62, 0, -r * 0.42);
        ctx.bezierCurveTo(0, -r * 0.62, r * 0.15, -r * 0.92, r * 0.48, -r * 0.92);
        ctx.bezierCurveTo(r * 1.15, -r * 0.92, r * 1.25, r * 0.15, 0, r * 0.88);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#261738';
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(-r * 0.36, -r * 0.36, r * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const drawInlineFloatingIcon = (
        icon: FloatingTextIcon,
        cx: number,
        cy: number
      ): void => {
        if (icon === 'heart') {
          drawCanvasHeart(cx, cy, 5.4, '#ff9ff3');
          return;
        }
        if (icon === 'spark') {
          ctx.save();
          ctx.translate(cx, cy);
          const r = 6.2;
          const inner = r * 0.28;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(inner, -inner);
          ctx.lineTo(r, 0);
          ctx.lineTo(inner, inner);
          ctx.lineTo(0, r);
          ctx.lineTo(-inner, inner);
          ctx.lineTo(-r, 0);
          ctx.lineTo(-inner, -inner);
          ctx.closePath();
          ctx.fillStyle = '#ffeaa7';
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = '#261738';
          ctx.stroke();
          ctx.restore();
          return;
        }
        // 'bone' or 'magic' — exact ground bone silhouette
        const isMagic = icon === 'magic';
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(0.68, 0.68);
        if (isMagic) {
          ctx.fillStyle = 'rgba(255, 234, 167, 0.30)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = isMagic ? '#ffeaa7' : '#f5f6fa';
        ctx.strokeStyle = isMagic ? '#f39c12' : '#8e9aaf';
        ctx.lineWidth = 2.0;
        const drawParts = (strokeOnly: boolean) => {
          if (strokeOnly) {
            ctx.strokeRect(-7, -2.5, 14, 5);
          } else {
            ctx.fillRect(-7, -2.5, 14, 5);
          }
          const knobs: Array<[number, number]> = [[-7, -3], [-7, 3], [7, -3], [7, 3]];
          knobs.forEach(([kx, ky]) => {
            ctx.beginPath();
            ctx.arc(kx, ky, 3, 0, Math.PI * 2);
            if (strokeOnly) ctx.stroke();
            else ctx.fill();
          });
        };
        drawParts(true);
        drawParts(false);
        ctx.restore();
      };

      if (particles.length > 140) {
        particles.splice(0, particles.length - 140);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (!p) continue;
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (!p.isHeart) {
          p.vy += 120 * dt;
        }

        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = p.life / p.maxLife;
        if (p.isRing) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, (1 - p.life / p.maxLife) * 45, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.isHeart) {
          drawCanvasHeart(p.x, p.y - 4, Math.max(4.5, p.size * 1.15), p.color);
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.age += dt;
        if (ft.age >= ft.duration) {
          floatingTexts.splice(i, 1);
          continue;
        }
        const prog = ft.age / ft.duration;
        const fy = ft.y - prog * 22;
        ctx.save();
        ctx.globalAlpha = 1 - prog;
        ctx.font = '800 13px "Outfit", system-ui, sans-serif';
        const align = ft.align || 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(13, 11, 26, 0.85)';

        if (ft.icon) {
          const textW = ctx.measureText(ft.text).width;
          const iconSpan = ft.icon === 'bone' || ft.icon === 'magic' ? 16 : 13;
          const gap = 5;
          let iconCx: number;
          let textX: number;
          if (align === 'left') {
            iconCx = ft.x + iconSpan * 0.5;
            textX = ft.x + iconSpan + gap;
            ctx.textAlign = 'left';
          } else {
            const totalW = iconSpan + gap + textW;
            const startX = ft.x - totalW * 0.5;
            iconCx = startX + iconSpan * 0.5;
            textX = startX + iconSpan + gap;
            ctx.textAlign = 'left';
          }
          drawInlineFloatingIcon(ft.icon, iconCx, fy - 4.2);
          ctx.strokeText(ft.text, textX, fy);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, textX, fy);
        } else {
          ctx.textAlign = align;
          ctx.strokeText(ft.text, ft.x, fy);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, ft.x, fy);
        }
        ctx.restore();
      }

      if (dirtyUiPending && now - lastCoalescedUiFlushAt >= 180) {
        updateUI();
      }

      const isRosterOpen = Boolean(
        gameModal &&
        gameModal.style.display === 'flex' &&
        cachedRosterTabEl &&
        cachedRosterTabEl.classList.contains('active')
      );
      const isMoodPopoverOpen = Boolean(moodPopoverEl && moodPopoverEl.style.display !== 'none');
      if ((isRosterOpen || isMoodPopoverOpen) && now - lastMoodUiRefresh > 400) {
        lastMoodUiRefresh = now;
        refreshMoodHUD();
      }

      const isPointerDownInRoster = containerHasActivePointer(cachedRosterTabEl);
      if (
        isRosterOpen &&
        document.activeElement?.tagName !== 'INPUT' &&
        !isPointerDownInRoster &&
        now - lastRosterUiRefresh > 900
      ) {
        lastRosterUiRefresh = now;
        refreshRosterTabLiveStats();
      }
    } catch (err) {
      console.error('Game loop error caught:', err);
    }

    requestAnimationFrame(loop);
  }

  let hasReportedFirstFrame = false;
  const reportFirstFrame = () => {
    if (hasReportedFirstFrame) return;
    hasReportedFirstFrame = true;
    try {
      options.onFirstFrameRendered?.();
    } catch {
      // Ignore splash callback errors
    }
  };

  function startFrameLoop(now: number): void {
    loop(now);
    reportFirstFrame();
  }

  if (recordWeatherExperience(getCurrentWeather().id, Date.now())) {
    saveGame();
  }
  syncRootBackgroundColor();
  updateUI(true);
  syncOnboardingUI(true);
  requestAnimationFrame(startFrameLoop);

  return {
    syncRootBackground: syncRootBackgroundColor
  };
}
