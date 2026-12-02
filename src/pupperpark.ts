import { drawIllustratedDog } from './dogArt';
import {
  BASE_TREASURE_CHANCE,
  BREED_BY_KEY,
  BREED_ECONOMY_VERSION,
  BREED_LIST,
  BreedTier,
  BreedTraitSpec,
  getBreedPackWeatherAuras,
  getBreedWeatherAffinities,
  getMatchingPackWeatherAura,
  getMatchingWeatherAffinity,
  weatherMatchesAffinity
} from './breeds';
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
  WeatherId,
  computeInitialSnowCover,
  getAuroraWindowForWeek,
  getWeatherIdForHour,
  stepSnowCover
} from './weather';
import {
  buildOfflineTimelineSlices,
  getTreatAppetiteInfo,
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
import { computeStereoPan, createAudioEngine } from './audioEngine';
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
  PRESTIGE_SHINY_BOOST_CAP,
  getEffectiveBoneCap,
  getEffectiveRerollShinyOdds as computeEffectiveRerollShinyOdds,
  getEffectiveSpawnShinyOdds as computeEffectiveSpawnShinyOdds,
  getPrestigeBoneMult,
  getPrestigeMagicMult,
  getPrestigeShinyBoost,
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
import { sanitizePrestigeFields } from './saveSanitizer';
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
import { getDogPortraitDataUrl, getMushroomShopArtDataUrl, hydrateStaticShopArt } from './shopArt';
import {
  BASE_TILE_H,
  BASE_TILE_W,
  CustomTileStyle,
  DOGHOUSE_LIGHTS_COST,
  DOGHOUSE_TILE,
  DecorType,
  GRAND_DOGHOUSE_ANCHOR,
  GRAND_DOGHOUSE_TILES,
  GRAND_WATER_BOWL_POS,
  MANOR_COLOR_COST,
  MANOR_COLOR_PALETTES,
  MANOR_COLOR_UPGRADES,
  MAX_DIG_POWER,
  MAX_IDLE_MULTIPLIER,
  MAX_SPEED_MULTIPLIER,
  ManorColorId,
  ManorColorUpgradeId,
  MushroomColorId,
  PerkItem,
  PlacedDecor,
  RosterEntry,
  STARTER_SIGN_TILE,
  STARTER_TREE_TILE,
  StarterPropsState,
  TileDetail,
  TileStyle,
  WATER_BOWL_POS,
  WORLD_TREAT_CONFIG,
  WorldTreat,
  WorldTreatKind
} from './state/gameState';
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
import { createParkDecorRenderer } from './render/parkDecorRenderer';

export type {
  RosterEntry,
  PerkItem,
  DecorType,
  CustomTileStyle,
  TileStyle,
  ManorColorUpgradeId,
  ManorColorId,
  MushroomColorId,
  StarterPropsState,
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

  const BASE_GRID_SIZE = 7;
  const EXPANDED_GRID_SIZE = 8;
  const PARK_EXPANSION_BONE_COST = 2500000;
  const PARK_EXPANSION_MAGIC_COST = 5000;
  const PARK_EXPANSION_WALK_BONUS = 0.15;
  const BASE_MAX_DOGS = 6;
  const EXPANDED_MAX_DOGS = 8;
  const DOG_BOX_MAX = 50;
  const MAX_DOG_LEVEL = 1000;
  // Dig-count-based XP scale (independent of bone payout size so petting & play always stay meaningful)
  const BASE_DIG_XP = 10;
  const BASE_MAGIC_DIG_XP = 15;
  const BASE_PET_XP = 8;
  const BASE_SLIDE_XP = 12;
  const BASE_SWIM_XP = 10;
  const BASE_TOY_PLAY_XP = 6;
  const SLIDE_RUSH_DURATION_SEC = 20;
  const SLIDE_RUSH_PACE_BONUS = 0.30;
  const SLIDE_RUSH_BONE_BONUS = 0.25;
  const WINDMILL_WINDY_TREASURE_BONUS = 0.15;
  const WINDMILL_WINDY_BONE_BONUS = 0.10;
  const CAMPFIRE_AWAY_DECAY_REDUCTION = 0.12;
  const CAMPFIRE_SNOW_BONE_BONUS = 0.10;
  const CAMPFIRE_SNOW_XP_BONUS = 0.15;
  const SWIM_TRIGGER_CHANCE = 0.055;
  const SWIM_COOLDOWN_MIN_SEC = 110;
  const SWIM_COOLDOWN_MAX_SEC = 160;
  const SWIM_DURATION_MIN_SEC = 6.5;
  const SWIM_DURATION_MAX_SEC = 8.5;
  const SWIM_BOOST_DURATION_SEC = 45;
  const SWIM_BOOST_BONE_BONUS = 0.35;
  const WATER_MAX_COVERAGE_RATIO = 0.25;
  const MANUAL_TAP_COOLDOWN_MS = 250;
  const KONG_TAP_MAGIC_COOLDOWN_MS = 2000;
  const MAX_BONES = 50000000;
  const PACK_GROWTH_DUG_CAP = 250000;
  const BASE_MAX_OFFLINE_SECONDS = 24 * 60 * 60; // 24 hours base
  const MANOR_MAX_OFFLINE_SECONDS = 48 * 60 * 60; // 48 hours with Grand Doghouse Manor
  const AWAY_MIN_SECONDS = 15;
  const RETIRE_REFUND_RATE = 0.25;
  const LEVEL_BONUS_PER_LEVEL = 0.01;
  const DIG_MULT_BASE = 1.0;
  const DIG_MULT_SQRT_SCALE = 0.0018;
  const TREASURE_PITY_SOFT_START = 1.0;
  const TREASURE_PITY_HARD_CAP = 2.5;
  const TREASURE_PITY_RAMP = 2.5;
  const MANOR_DAILY_OFFERINGS: ReadonlyArray<{ bones: number; magic: number }> = [
    { bones: 250000, magic: 125 },
    { bones: 750000, magic: 200 },
    { bones: 2000000, magic: 325 }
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
  const MAX_MAGIC_CHANCE = 0.75;

  const MIN_USER_ZOOM = 0.70;
  const MAX_USER_ZOOM = 1.95;
  const MAX_CAMERA_VELOCITY = 4.2;
  const MIN_PINCH_DIST = 26;

  // Daytime nap tuning: cozy 7-13s naps with a 35-65s real-time cooldown between sleeps
  const DAY_SLEEP_MIN_SEC = 7.0;
  const DAY_SLEEP_MAX_SEC = 13.0;
  const DAY_SLEEP_COOLDOWN_MIN_SEC = 35;
  const DAY_SLEEP_COOLDOWN_MAX_SEC = 65;

  // Overnight deep sleep window (9:00 PM - 7:00 AM local time): flat 50% chance to sleep up to 2h straight
  const NIGHT_SLEEP_START_HOUR = 21;
  const NIGHT_SLEEP_END_HOUR = 7;
  const NIGHT_SLEEP_CHANCE = 0.50;
  const NIGHT_SLEEP_MIN_MS = 35 * 60 * 1000;
  const NIGHT_SLEEP_MAX_MS = 2 * 60 * 60 * 1000;

  function isNightSleepWindow(nowMs = Date.now()): boolean {
    const h = new Date(nowMs).getHours();
    return h >= NIGHT_SLEEP_START_HOUR || h < NIGHT_SLEEP_END_HOUR;
  }

  function getMsUntilSevenAm(nowMs = Date.now()): number {
    const d = new Date(nowMs);
    const target = new Date(d);
    target.setHours(NIGHT_SLEEP_END_HOUR, 0, 0, 0);
    if (target.getTime() <= nowMs) {
      target.setDate(target.getDate() + 1);
    }
    return Math.max(0, target.getTime() - nowMs);
  }

  const BONUS_PAYOUT_MAX = 0.25;
  const BONUS_SCALING_MAX = 0.16;
  const BONUS_XP_MAX = 0.15;
  const TIMED_TREAT_MAX_STACKS = 5;

  const DECOR_TYPES: DecorType[] = [
    'flowers',
    'mushrooms',
    'hydrant',
    'tree',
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
      xpBonus: 0,
      magicBonus: 0.01,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 0.5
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
      xpBonus: 0,
      magicBonus: 0.01,
      payoutBonus: 0,
      paceBonus: 0,
      cozyFloor: 0.5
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
      xpBonus: 0,
      magicBonus: 0,
      payoutBonus: 0,
      paceBonus: 0.03,
      cozyFloor: 1.0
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
      cozyFloor: 1.0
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
      cozyFloor: 1.0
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
      cozyFloor: 1.5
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
      cozyFloor: 1.5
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
      cozyFloor: 1.5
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
      cozyFloor: 3.0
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
      cozyFloor: 3.0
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
      xpBonus: 0,
      magicBonus: 0.025,
      payoutBonus: 0.10,
      paceBonus: 0.05,
      cozyFloor: 3.0
    },
    doghouseManor: {
      cost: 5000,
      max: 1,
      tileWidth: 2,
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
      cozyFloor: 5.0
    }
  };

  const TILE_UNLOCK_COST = 250;
  const WATER_TILE_UNLOCK_COST = 400;
  const CUSTOM_TILE_STYLES: CustomTileStyle[] = ['cobble', 'sand', 'clover', 'moss', 'water'];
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

  function createEmptyDecorInventory(): Record<DecorType, number> {
    return {
      tree: 0,
      flowers: 0,
      mushrooms: 0,
      fountain: 0,
      hydrant: 0,
      slide: 0,
      lamp: 0,
      campfire: 0,
      windmill: 0,
      gazebo: 0,
      goldenHydrant: 0,
      doghouseManor: 0
    };
  }

  function createDefaultStarterProps(): StarterPropsState {
    return {
      showTree: true,
      showSign: true,
      signGx: STARTER_SIGN_TILE.gx,
      signGy: STARTER_SIGN_TILE.gy,
      showMushrooms: [true, true, true, true]
    };
  }

  function createDefaultUnlockedTiles(): Record<CustomTileStyle, boolean> {
    return {
      cobble: false,
      sand: false,
      clover: false,
      moss: false,
      water: false
    };
  }

  function createDefaultUnlockedManorColors(): Record<ManorColorUpgradeId, boolean> {
    return {
      ivory: false,
      sage: false,
      rose: false,
      midnight: false
    };
  }

  const HAPPINESS_BASE_FLOOR = 30;
  const HAPPINESS_MAX = 100;
  const HAPPINESS_BASE_CAP = 70; // Starting Max Happiness with 0 decor (smoothly climbs to 100% as you place decorations)
  const HAPPINESS_ECSTATIC_DECOR_REQ = 20; // +20% Decor Floor lifts Max Happiness to 90% and unlocks Ecstatic
  const HAPPINESS_PASSIVE_PLAY_CAP = 65; // Autonomous toy/slide play keeps pack Happy; Joyful (70%+) & Ecstatic (90%+) require care
  const HAPPINESS_MAX_FLOOR = 50; // Permanent Cozy Floor cap (leaving 50% active care range)
  const HAPPINESS_MAX_FRESH_TOY_FLOOR = 8; // Fresh Toys add up to +8% temporary Cozy Floor (58% max)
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
  const TREAT_CRAVING_FLOOR_DROP = 15; // Craving lets mood dip up to 15% below Cozy Floor
  const HAPPINESS_CRAVING_MIN_FLOOR = 20; // Absolute minimum happiness even when craving treats
  const HAPPINESS_FLOOR_RECOVERY_PER_SEC = 0.20; // Smoothly warms back toward Cozy Floor after feeding
  const WHISTLE_COOLDOWN_MS = 10 * 1000; // 10-second cooldown between whistle calls
  const WHISTLE_HAPPINESS_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes between Whistle mood boosts
  const PLAY_MOOD_COOLDOWN_MS = 15000; // 15s park-wide cooldown for autonomous toy chase & slide mood bumps
  const PET_HAPPINESS_COOLDOWN_MS = 20 * 60 * 1000; // 20 minutes per dog
  const BASE_PET_HAPPINESS_GAIN = 1; // Base Pack Mood per pet (breeds with petMoodBonus traits grant bonus mood)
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

  const STARTER_SHINY_ODDS = 1 / 325;
  const SHINY_MAGIC_BONE_BONUS = 1;
  const REROLL_STEP_COST = 25;
  const REROLL_MAX_COST = 250;
  const SHINY_PALETTES = ['#f1c40f', '#e67e22', '#e84393', '#00cec9', '#fd79a8'];

  const PARK_BARK_MIN_COOLDOWN = 4.2;
  const PARK_BARK_MAX_COOLDOWN = 7.8;
  const DOG_BARK_MIN_COOLDOWN = 11.0;
  const DOG_BARK_MAX_COOLDOWN = 20.0;
  const BARK_TEXT_DURATION = 0.72;

  const BARK_WORDS = ['Woof!', 'Arf!', 'Bork!', 'Yip!'];

  const BREED_LABELS: Record<string, string> = Object.fromEntries(
    BREED_LIST.map(b => [b.key, b.shortLabel])
  );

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
    return !masterMuted && state.soundEnabled;
  }

  function isAmbientActive(): boolean {
    return !masterMuted && state.ambientEnabled;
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
    getWeatherId: () => getCurrentWeather().id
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

  interface BreedCfg {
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
  }

  const BREED_CONFIG: Record<string, BreedCfg> = Object.fromEntries(
    BREED_LIST.map(b => [
      b.key,
      {
        rank: b.rank,
        cost: b.cost,
        costMult: b.costMult,
        priceCap: b.priceCap,
        walkMult: b.walkMult,
        digSec: b.digSec,
        payoutMult: b.payoutMult,
        scalingMult: b.scalingMult,
        xpMult: b.xpMult,
        magicBonus: b.magicBonus,
        treasureChance: b.treasureChance
      }
    ])
  );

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

  function normalizeBreedKey(breed: string): string {
    return BREED_CONFIG[breed] ? breed : 'aussie';
  }

  function getBreedTrait(breed: string | null | undefined): BreedTraitSpec {
    const key = breed ? normalizeBreedKey(breed) : 'aussie';
    return (BREED_BY_KEY[key] || BREED_BY_KEY.aussie).trait;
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
      currentOfflineRate: overrides?.currentOfflineRate
    };
  }

  function getPackTraitBonuses(overrides?: Partial<PackAuraContext>): PackTraitBonuses {
    return computePackTraitBonuses(state.roster || [], getCurrentPackAuraContext(overrides));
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
      personalParts.push(`+${formatTraitPct(trait.levelBonusRate)}% Bone Yield per Dog Level (vs +${formatTraitPct(LEVEL_BONUS_PER_LEVEL)}%)`);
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
      packParts.push(`+${formatTraitPct(trait.packMagicAura)}% Magic chance`);
    }
    if (trait.packExtraMagicChance && trait.packExtraMagicChance > 0) {
      packParts.push(`+${formatTraitPct(trait.packExtraMagicChance)}% Extra Magic Bone on regular digs`);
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
      if (wa.magicAdd) wParts.push(`+${formatTraitPct(wa.magicAdd)}% Magic`);
      if (wa.extraMagicChance) wParts.push(`+${formatTraitPct(wa.extraMagicChance)}% Extra Magic Bone`);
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

  interface GameState {
    bones: number;
    lifetimeBones: number;
    magicBones: number;
    nextNameIndex: number;
    namePool?: string[];
    dogs: Record<string, number>;
    shinyDogs: Array<{ breed: string; color: string | null }>;
    roster: RosterEntry[];
    dogBox: RosterEntry[];
    perks: PerkItem[];
    decorInventory: Record<DecorType, number>;
    placedDecorations: PlacedDecor[];
    starterProps: StarterPropsState;
    selectedMushroomColor: MushroomColorId;
    isPlacingDecor: boolean;
    isMovingParkSign: boolean;
    activeDecorType: DecorType | null;
    isClearingDecor: boolean;
    unlockedTiles: Record<CustomTileStyle, boolean>;
    tileMap: Record<string, CustomTileStyle>;
    parkExpanded: boolean;
    unlockedManorColors: Record<ManorColorUpgradeId, boolean>;
    manorColor: ManorColorId;
    doghouseChristmasLightsUnlocked: boolean;
    doghouseChristmasLightsOn: boolean;
    manorOfferingsDateKey: string;
    manorOfferingsUsed: number;
    isPaintingTiles: boolean;
    activeTileBrush: TileStyle;
    showNameTags: boolean;
    soundEnabled: boolean;
    ambientEnabled: boolean;
    textScale: 1 | 1.15 | 1.3;
    hasSeenHint: boolean;
    hasSeenIntro: boolean;
    parkName: string;
    starterBreed: string | null;
    starterWasShiny: boolean;
    everNamedPark: boolean;
    cameraAngle: number;
    zoomLevel: number;
    digPower: number;
    speedMultiplier: number;
    idleMultiplier: number;
    magicChance: number;
    boneCapEverShown: boolean;
    boneCapReachedNotified: boolean;
    kongTimer: number;
    baconTimer: number;
    pupCupTimer: number;
    xpTreatTimer: number;
    feastTimer: number;
    kongStacks: number;
    baconStacks: number;
    pupCupStacks: number;
    xpTreatStacks: number;
    feastStacks: number;
    feastAnimTimer: number;
    hasTennisBall: boolean;
    hasFrisbee: boolean;
    hasDuck: boolean;
    freshBallUntil: number;
    freshDuckUntil: number;
    freshFrisbeeUntil: number;
    isDraftingPerk: boolean;
    treasurePityProgress: number;
    packHappiness: number;
    lastWhistleBoostAt: number;
    lastFreeTreatAt: number;
    lastTreatAt: number;
    costs: Record<string, number>;
    breedEconomyVersion: number;
    startDate: number;
    activePlaySeconds: number;
    lifetimeMagicBones: number;
    totalDigsCount: number;
    totalTapsCount: number;
    totalPetsCount: number;
    totalTreatsCount: number;
    totalDogTreatsServed: number;
    uniqueTreatsGiven: string[];
    totalFeastsGiven: number;
    totalWhistlesCount: number;
    totalRerollsCount: number;
    totalFreshToyBoosts: number;
    totalShiniesFound: number;
    totalCheckInsCount: number;
    totalCheckInDays: number;
    lastCheckInDateKey: string;
    checkInStreak: number;
    bestCheckInStreak: number;
    totalDailyGoalsClaimed: number;
    totalDailyBonusesClaimed: number;
    uniqueBreedsOwned: string[];
    everRecruitedFieldBreed: boolean;
    everRecruitedShiny: boolean;
    everFullPack: boolean;
    everExpandedPack: boolean;
    everJoyful: boolean;
    everEcstatic: boolean;
    everBuiltWaterPond: boolean;
    everSwamInPond: boolean;
    everSkatedOnIce: boolean;
    everCampfireInSnow: boolean;
    weathersSeen: WeatherId[];
    auroraNightsVisited: string[];
    totalRainDigs: number;
    totalSnowDigs: number;
    auroraShiniesFound: number;
    claimedAchievements: Record<string, boolean>;
    dailyGoals: DailyGoalsState;
    weeklyParkScore: WeeklyParkScoreState;
    highestParkScore: number;
    highestParkScoreTier: ParkScoreTierId;
    highestParkScoreWeekKey: string;
    prestigeLevel: number;
    totalPrestiges: number;
    prestigeBonusTotal: number;
    totalPrestigeLegacyMilestones: number;
    bestPrestigeLegacyMilestones: number;
    maxShiniesCarriedPrestige: number;
    runBonesEarned: number;
    runBoneCapReached: boolean;
    runMaxHappinessReached: boolean;
    lastSaveTime: number;
    [key: string]: unknown;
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
    perks: [],
    decorInventory: createEmptyDecorInventory(),
    placedDecorations: [],
    starterProps: createDefaultStarterProps(),
    selectedMushroomColor: 'lavender',
    isPlacingDecor: false,
    isMovingParkSign: false,
    activeDecorType: null,
    isClearingDecor: false,
    unlockedTiles: createDefaultUnlockedTiles(),
    tileMap: {},
    parkExpanded: false,
    unlockedManorColors: createDefaultUnlockedManorColors(),
    manorColor: 'classic',
    doghouseChristmasLightsUnlocked: false,
    doghouseChristmasLightsOn: false,
    manorOfferingsDateKey: getLocalDateKey(),
    manorOfferingsUsed: 0,
    isPaintingTiles: false,
    activeTileBrush: 'grass',
    showNameTags: true,
    soundEnabled: true,
    ambientEnabled: true,
    textScale: 1,
    hasSeenHint: false,
    hasSeenIntro: false,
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

  function getDecorBonuses(): {
    counts: Record<DecorType, number>;
    treeCount: number;
    flowerCount: number;
    fountainCount: number;
    campfireCount: number;
    windmillCount: number;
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
  } {
    const placed = Array.isArray(state.placedDecorations) ? state.placedDecorations : [];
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

    return {
      counts,
      treeCount: counts.tree,
      flowerCount: counts.flowers,
      fountainCount: counts.fountain,
      campfireCount,
      windmillCount,
      xpMult: 1 + xpBonus,
      magicAdd,
      payoutMult: 1 + payoutBonus,
      paceMult: 1 + paceBonus,
      cozyFloorBonus: Math.round(cozyFloor * 10) / 10,
      awayMoodDecayMult: Math.max(0.70, 1 - campfireCount * CAMPFIRE_AWAY_DECAY_REDUCTION),
      windyTreasureAdd: windmillCount * WINDMILL_WINDY_TREASURE_BONUS,
      windyBoneAdd: windmillCount * WINDMILL_WINDY_BONE_BONUS,
      snowBoneAdd: campfireCount * CAMPFIRE_SNOW_BONE_BONUS,
      snowXpAdd: campfireCount * CAMPFIRE_SNOW_XP_BONUS
    };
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
    const last = typeof entry.lastPetHappinessAt === 'number' && !Number.isNaN(entry.lastPetHappinessAt)
      ? entry.lastPetHappinessAt
      : 0;
    if (last <= 0) return 0;
    return Math.max(0, PET_HAPPINESS_COOLDOWN_MS - (nowMs - last));
  }

  function getFreeTreatCooldownMs(nowMs = Date.now()): number {
    const last = typeof state.lastFreeTreatAt === 'number' && !Number.isNaN(state.lastFreeTreatAt)
      ? state.lastFreeTreatAt
      : 0;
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
    return 1 + Math.max(0, lvl - 1) * rate;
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

  interface WeatherConfig {
    id: WeatherId;
    name: string;
    icon: UiIconId;
    shortMod: string;
    modLabel: string;
    desc: string;
    digSpeedMult: number;
    walkSpeedMult: number;
    boneMult: number;
    treasureMult: number;
    magicAdd: number;
    xpMult: number;
    shinyMult: number;
  }

  const WEATHER_TYPES: Record<WeatherId, WeatherConfig> = {
    sunny: {
      id: 'sunny',
      name: 'Sunny',
      icon: 'weatherSunny',
      shortMod: '+12% Speed',
      modLabel: '+12% Dig Speed',
      desc: 'Warm sunbeams energize your pack to walk and dig 12% faster.',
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
      shortMod: '+35% XP, -15% Walk',
      modLabel: '+35% Pup XP · -15% Walk Speed',
      desc: 'Rolling thunderstorms slow pups’ walking pace by 15%, but boost all Pup XP by +35%.',
      digSpeedMult: 1,
      walkSpeedMult: 0.85,
      boneMult: 1,
      treasureMult: 1,
      magicAdd: 0,
      xpMult: 1.35,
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
      desc: 'A rare once-a-week night sky aurora shimmers overhead, doubling Shiny odds when recruiting or rerolling pups!',
      digSpeedMult: 1,
      walkSpeedMult: 1,
      boneMult: 1,
      treasureMult: 1,
      magicAdd: 0,
      xpMult: 1,
      shinyMult: 2
    }
  };

  const VALID_WEATHER_IDS: ReadonlySet<WeatherId> = new Set<WeatherId>([
    'sunny',
    'windy',
    'rain',
    'heavyRain',
    'twilight',
    'snow',
    'aurora'
  ]);
  const VALID_TREAT_VARIETIES: ReadonlySet<string> = new Set<string>([
    'free',
    'cup',
    'xp',
    'kong',
    'feast',
    'bacon'
  ]);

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

  function getEffectiveWeatherConfig(weatherId: WeatherId): WeatherConfig {
    const base = WEATHER_TYPES[weatherId] || WEATHER_TYPES.sunny;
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

  type HappinessTierId = 'cozy' | 'happy' | 'joyful' | 'ecstatic';

  interface HappinessInfo {
    value: number;
    roundedPct: number;
    floor: number;
    tier: HappinessTierId;
    name: string;
    icon: UiIconId;
    boneMult: number;
    xpMult: number;
    paceMult: number;
    magicAdd: number;
    wagMult: number;
    wagAmp: number;
    shortBonus: string;
    bonusSummary: string;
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
    return getDecorBonuses().cozyFloorBonus;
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
    return Math.max(0.50, 1 - extraDecor * 0.028);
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
    return getTreatAppetiteInfo(nowMs - lastFed, hasShopTreat, {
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

  const tennisBall: {
    gx: number;
    gy: number;
    targetGx: number;
    targetGy: number;
    vx: number;
    vy: number;
    z: number;
    vz: number;
    waterDip: number;
    waterDipVel: number;
    wasInWater: boolean;
    spinAngle: number;
    squash: number;
    isRolling: boolean;
    timer: number;
    bouncePhase: number;
    passChainCount: number;
    ricochetCount: number;
    soundCooldown: number;
    chaserRedirectCooldown: number;
    kickerGrace: number;
    kicker: Dog | null;
    chaser: Dog | null;
  } = {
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
  const frisbee: {
    gx: number;
    gy: number;
    targetGx: number;
    targetGy: number;
    vx: number;
    vy: number;
    z: number;
    vz: number;
    waterDip: number;
    waterDipVel: number;
    wasInWater: boolean;
    spinAngle: number;
    tilt: number;
    wobble: number;
    wobblePhase: number;
    curveRate: number;
    isMoving: boolean;
    timer: number;
    ricochetCount: number;
    soundCooldown: number;
    chaserRedirectCooldown: number;
    kickerGrace: number;
    kicker: Dog | null;
    chaser: Dog | null;
  } = {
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
  const duck: {
    gx: number;
    gy: number;
    targetGx: number;
    targetGy: number;
    vx: number;
    vy: number;
    z: number;
    vz: number;
    waterDip: number;
    waterDipVel: number;
    wasInWater: boolean;
    squash: number;
    wobble: number;
    facingRight: boolean;
    isMoved: boolean;
    timer: number;
    quackPhase: number;
    ricochetCount: number;
    soundCooldown: number;
    chaserRedirectCooldown: number;
    kickerGrace: number;
    kicker: Dog | null;
    chaser: Dog | null;
  } = {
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
  const barkPopups: Array<{
    dog: Dog;
    baseOffsetY: number;
    fallbackX: number;
    fallbackY: number;
    text: string;
    age: number;
    duration: number;
  }> = [];

  type FloatingTextIcon = 'bone' | 'magic' | 'heart' | 'spark';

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

  interface AwayProgressSummary {
    actualEarned: number;
    actualMagicEarned: number;
    bonusMagicEarned?: number;
    estimatedDigs: number;
    foundTreasures: OfflineTreasureResult[];
    moodBefore?: number;
    moodAfter?: number;
    offlineXpTotal?: number;
    offlineLevelUps?: number;
  }

  let pendingRetireDogId: string | null = null;
  let pendingRerollDogId: string | null = null;
  let queuedAwayProgress: AwayProgressSummary | null = null;
  let activeOfflineModalSummary: AwayProgressSummary | null = null;
  let hasLoadedGame = false;
  let loadedFromExistingSave = false;
  let hasSettledInitialReturn = false;
  let isSettlingAwayProgress = false;
  let lastReturnHandledAt = 0;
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

  function getCurrencyPillAnchor(isMagic: boolean): { flyX: number; flyY: number; textX: number; textY: number } {
    const pillEl = document.getElementById(isMagic ? 'magicCurrencyPill' : 'boneCurrencyPill');
    if (pillEl) {
      const pillRect = pillEl.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      if (pillRect.width > 0 && pillRect.height > 0) {
        const centerY = pillRect.top - canvasRect.top + pillRect.height * 0.5;
        return {
          flyX: pillRect.left - canvasRect.left + Math.min(24, pillRect.width * 0.3),
          flyY: centerY,
          textX: Math.min(viewportW - 56, pillRect.right - canvasRect.left + 10),
          textY: centerY + 4
        };
      }
    }
    return {
      flyX: 38,
      flyY: isMagic ? 74 : 32,
      textX: isMagic ? 116 : 196,
      textY: isMagic ? 78 : 36
    };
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

  document.getElementById('btnCloseBoneCap')?.addEventListener('click', () => {
    initAudio();
    const modal = document.getElementById('boneCapModal');
    if (modal) modal.style.display = 'none';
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

  function ensureCurrentDailyGoals(nowMs: number = Date.now()): DailyGoalsState {
    const todayKey = getLocalDateKey(nowMs);
    if (!state.dailyGoals || typeof state.dailyGoals !== 'object' || state.dailyGoals.dateKey !== todayKey) {
      state.dailyGoals = createEmptyDailyGoalsState(todayKey);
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
    const uniqueDecorSet = new Set<string>();
    let hasGrandManor = false;
    if (Array.isArray(state.placedDecorations)) {
      for (const item of state.placedDecorations) {
        if (!item || typeof item.type !== 'string') continue;
        uniqueDecorSet.add(item.type);
        if (item.type === 'doghouseManor') {
          hasGrandManor = true;
        }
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
      uniqueDecorTypes: uniqueDecorSet.size,
      customTileStyles: customTileStyleSet.size,
      customTileCount,
      hasGrandManor,
      christmasLightsLit: Boolean(state.doghouseChristmasLightsUnlocked && state.doghouseChristmasLightsOn),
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
    const dailyList = getDailyGoalsForDate(dg.dateKey);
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

  function getPerkMultipliers(): TreasureBonuses {
    return computeTreasureBonuses(state.perks);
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
    return (DIG_MULT_BASE + dugSum) * effectiveSpeed * treatDigMult * freeSnapsMult * workBonus * boneMult * decorMult * moodBoneMult * weatherBoneMult * (1 + packTraits.packBoneAura) * prestigeBoneMult;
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
      const totalExtraMagicChance = Math.min(1, (trait.extraMagicChance || 0) + packTraits.packExtraMagicChance);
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

  function rollOfflineTreasure(): OfflineTreasureResult | null {
    const result = rollSingleWeightedTreasure(state.perks);
    if (result.kind === 'jackpot') {
      const scaledJackpot = scaleMagicReward(result.magicBones, getCurrentPrestigeBonus());
      addMagicBones(scaledJackpot, false);
      return { ...result, magicBones: scaledJackpot };
    }
    state.perks.push(createSavedPerkRecord(result.def, result.newRank));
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
      offlineXpTotal: (target.offlineXpTotal || 0) + (incoming.offlineXpTotal || 0),
      offlineLevelUps: (target.offlineLevelUps || 0) + (incoming.offlineLevelUps || 0)
    };
  }

  function flushQueuedAwayProgressIfReady(): void {
    if (!queuedAwayProgress) return;
    if (state.isDraftingPerk || isModalCurrentlyOpen('perkModal')) {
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

    if (typeof state.lastSaveTime !== 'number' || Number.isNaN(state.lastSaveTime)) {
      state.lastSaveTime = now;
      saveGameAt(now);
      return false;
    }

    const rawElapsedSeconds = (now - state.lastSaveTime) / 1000;
    if (rawElapsedSeconds <= AWAY_MIN_SECONDS) {
      if (now > state.lastSaveTime) {
        const curMood = typeof state.packHappiness === 'number' && Number.isFinite(state.packHappiness)
          ? state.packHappiness
          : HAPPINESS_BASE_FLOOR;
        applyParkScoreHappinessSegment(state.lastSaveTime, now, curMood);
        state.lastSaveTime = now;
      }
      return false;
    }

    isSettlingAwayProgress = true;
    try {
      const prevSaveTime = state.lastSaveTime;
      // Advance timestamp immediately so overlapping return events cannot settle the same span twice
      state.lastSaveTime = now;

      const maxOfflineSec = getMaxOfflineSeconds();
      const effectiveSeconds = Math.min(rawElapsedSeconds, maxOfflineSec);
      const totalAwayMs = Math.max(1, effectiveSeconds * 1000);
      const awayEndMs = prevSaveTime + totalAwayMs;

      // Capture exact historical Fresh Toy expirations & treat timers BEFORE clearing/decaying state
      const origFreshBallUntil = state.digPower >= MAX_DIG_POWER && Number.isFinite(state.freshBallUntil) ? state.freshBallUntil : 0;
      const origFreshFrisbeeUntil = state.speedMultiplier >= MAX_SPEED_MULTIPLIER && Number.isFinite(state.freshFrisbeeUntil) ? state.freshFrisbeeUntil : 0;
      const origFreshDuckUntil = state.idleMultiplier >= MAX_IDLE_MULTIPLIER && Number.isFinite(state.freshDuckUntil) ? state.freshDuckUntil : 0;
      const origTreatRemainingSec = {
        cup: Math.max(0, Number(state.pupCupTimer) || 0),
        feast: Math.max(0, Number(state.feastTimer) || 0),
        bacon: Math.max(0, Number(state.baconTimer) || 0),
        kong: Math.max(0, Number(state.kongTimer) || 0),
        xp: Math.max(0, Number(state.xpTreatTimer) || 0)
      };

      const origFreeSnapsUntil =
        typeof state.lastFreeTreatAt === 'number' && Number.isFinite(state.lastFreeTreatAt) && state.lastFreeTreatAt > 0
          ? state.lastFreeTreatAt + FREE_TREAT_COOLDOWN_MS
          : 0;
      const origLastTreatAt =
        typeof state.lastTreatAt === 'number' && Number.isFinite(state.lastTreatAt) && state.lastTreatAt > 0
          ? state.lastTreatAt
          : prevSaveTime;

      const packTraits = getPackTraitBonuses();
      const startCozyFloor = getCozyFloor(prevSaveTime);
      const moodCap = getPackHappinessCap();
      const startMinFloor = Math.min(startCozyFloor, HAPPINESS_CRAVING_MIN_FLOOR);
      const currentMood = typeof state.packHappiness === 'number' && !Number.isNaN(state.packHappiness)
        ? Math.max(startMinFloor, Math.min(moodCap, state.packHappiness))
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

      const baseDigPower = Math.max(BASE_DIG_POWER, Math.min(MAX_DIG_POWER, Number(state.digPower) || BASE_DIG_POWER));
      const baseSpeedMult = Math.max(
        BASE_SPEED_MULTIPLIER,
        Math.min(MAX_SPEED_MULTIPLIER, Number(state.speedMultiplier) || BASE_SPEED_MULTIPLIER)
      );
      const rosterById = new Map(state.roster.map(entry => [entry.id, entry]));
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

        if (slice.moodEnd >= 70) {
          state.everJoyful = true;
        }
        if (slice.moodEnd >= 90 && isEcstaticUnlocked()) {
          state.everEcstatic = true;
        }
        if (moodCap >= 100 && slice.moodEnd >= 99.5) {
          state.runMaxHappinessReached = true;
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
          if ((state.placedDecorations || []).some(d => d.type === 'campfire')) {
            state.everCampfireInSnow = true;
          }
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
          }
        }
        nextMood = postCap.endMood;
        finalLastTreatAt = postCap.endLastTreatAtMs;
      }

      // Commit expired Fresh Toys, decayed treat timers, last-fed timestamp, and final Pack Mood after simulation completes
      if (state.freshBallUntil > 0 && state.freshBallUntil <= now) state.freshBallUntil = 0;
      if (state.freshDuckUntil > 0 && state.freshDuckUntil <= now) state.freshDuckUntil = 0;
      if (state.freshFrisbeeUntil > 0 && state.freshFrisbeeUntil <= now) state.freshFrisbeeUntil = 0;

      state.pupCupTimer = Math.max(0, origTreatRemainingSec.cup - rawElapsedSeconds);
      if (state.pupCupTimer === 0) state.pupCupStacks = 0;
      state.feastTimer = Math.max(0, origTreatRemainingSec.feast - rawElapsedSeconds);
      if (state.feastTimer === 0) state.feastStacks = 0;
      state.baconTimer = Math.max(0, origTreatRemainingSec.bacon - rawElapsedSeconds);
      if (state.baconTimer === 0) state.baconStacks = 0;
      state.kongTimer = Math.max(0, origTreatRemainingSec.kong - rawElapsedSeconds);
      if (state.kongTimer === 0) state.kongStacks = 0;
      state.xpTreatTimer = Math.max(0, origTreatRemainingSec.xp - rawElapsedSeconds);
      if (state.xpTreatTimer === 0) state.xpTreatStacks = 0;

      state.lastTreatAt = finalLastTreatAt;
      const finalCozyFloor = getCozyFloor(now);
      const finalMinFloor = Math.min(finalCozyFloor, HAPPINESS_CRAVING_MIN_FLOOR);
      state.packHappiness = Math.max(finalMinFloor, Math.min(moodCap, nextMood));

      const estimatedDigs = Math.max(0, Math.floor(totalEstimatedDigs));
      if (estimatedDigs > 0) {
        state.totalDigsCount = (Number(state.totalDigsCount) || 0) + estimatedDigs;
      }
      const estimatedRainDigs = Math.max(0, Math.floor(totalOfflineRainDigs));
      if (estimatedRainDigs > 0) {
        state.totalRainDigs = (Number(state.totalRainDigs) || 0) + estimatedRainDigs;
      }
      const estimatedSnowDigs = Math.max(0, Math.floor(totalOfflineSnowDigs));
      if (estimatedSnowDigs > 0) {
        state.totalSnowDigs = (Number(state.totalSnowDigs) || 0) + estimatedSnowDigs;
      }
      const earned = Math.floor(totalEarnedBones);

      const offlineMagicBonusMult = 1 + packTraits.offlineMagicBonus;
      const rawMagicEarned = Math.floor(totalBaseOfflineMagic * offlineMagicBonusMult);
      const bonusMagicEarned = packTraits.offlineMagicBonus > 0
        ? Math.max(0, rawMagicEarned - Math.floor(totalBaseOfflineMagic))
        : 0;

      // Strictly proportional offline treasure odds compounded across every simulated weather/treat/toy slice
      const weightedFreshDuckTreasureMult = totalSimulatedSec > 0
        ? freshDuckTreasureWeightSum / totalSimulatedSec
        : 1;
      const offlineTreasureChance = totalOfflineTreasureDigs > 0
        ? Math.min(0.30 * weightedFreshDuckTreasureMult, Math.max(0, 1 - noTreasureProb))
        : 0;
      const foundTreasure = Math.random() < offlineTreasureChance ? rollOfflineTreasure() : null;
      if (foundTreasure) {
        state.treasurePityProgress = 0;
      } else if (totalExpectedTreasures > 0) {
        const curPity = Math.max(0, Number(state.treasurePityProgress) || 0);
        const awayPityGain = Math.min(0.75, totalExpectedTreasures);
        state.treasurePityProgress = Math.min(TREASURE_PITY_HARD_CAP - 0.1, curPity + awayPityGain);
      }

      const displayedBonesBefore = Math.floor(Math.max(0, Number(state.bones) || 0));
      const rawBonesAdded = earned > 0 ? addRegularBones(earned, false) : 0;
      const actualEarned = rawBonesAdded > 0
        ? Math.max(1, Math.floor(Math.max(0, Number(state.bones) || 0)) - displayedBonesBefore)
        : 0;
      const actualMagicEarned = rawMagicEarned > 0 ? addMagicBones(rawMagicEarned, false) : 0;
      const moodBeforeRounded = Math.round(currentMood);
      const moodAfterRounded = Math.round(state.packHappiness);

      // Persist immediately so awarded rewards and the updated lastSaveTime commit atomically
      saveGameAt(now);

      if (actualEarned > 0 || actualMagicEarned > 0 || offlineXpTotal > 0 || foundTreasure) {
        const incoming: AwayProgressSummary = {
          actualEarned,
          actualMagicEarned,
          bonusMagicEarned: actualMagicEarned > 0 ? Math.min(actualMagicEarned, bonusMagicEarned) : 0,
          estimatedDigs,
          foundTreasures: foundTreasure ? [foundTreasure] : [],
          moodBefore: moodBeforeRounded,
          moodAfter: moodAfterRounded,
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
        } else if (state.isDraftingPerk || isModalCurrentlyOpen('perkModal')) {
          queuedAwayProgress = queuedAwayProgress
            ? mergeAwayProgressSummary(queuedAwayProgress, incoming)
            : incoming;
        } else {
          showOfflineModal(incoming);
        }
        return true;
      }

      if (moodAfterRounded !== moodBeforeRounded) {
        updateUI();
      }

      return false;
    } finally {
      isSettlingAwayProgress = false;
    }
  }

  let viewportW = 360;
  let viewportH = 640;
  let originX = 0;
  let originY = 0;
  let cameraAngle = 0;
  let cameraVelocity = 0;
  let userZoom = 1;
  let autoFitScale = 1;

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
    crimson: { label: 'Crimson', color: '#ff6b6b', capDark: '#c0392b', glow: 'rgba(255, 107, 107, 0.40)' },
    sky: { label: 'Sky Blue', color: '#74b9ff', capDark: '#2980b9', glow: 'rgba(116, 185, 255, 0.42)' }
  };

  const mushrooms: Array<{
    gx: number;
    gy: number;
    label: string;
    color: string;
    capDark: string;
    glow: string;
  }> = [
    { ...MUSHROOM_COLOR_PALETTES.lavender, gx: 2, gy: 2, label: 'Lavender Shrooms' },
    { ...MUSHROOM_COLOR_PALETTES.rose, gx: 4, gy: 2, label: 'Rose Shrooms' },
    { ...MUSHROOM_COLOR_PALETTES.mint, gx: 2, gy: 4, label: 'Mint Shrooms' },
    { ...MUSHROOM_COLOR_PALETTES.gold, gx: 4, gy: 4, label: 'Gold Shrooms' }
  ];

  function isGrandDoghouseTile(gx: number, gy: number): boolean {
    return gx >= 0 && gx <= 1 && gy >= 0 && gy <= 1;
  }

  function hasGrandDoghousePlaced(): boolean {
    return Array.isArray(state.placedDecorations) && state.placedDecorations.some(d => d.type === 'doghouseManor');
  }

  function getEffectiveRerollShinyOdds(): number {
    return computeEffectiveRerollShinyOdds(hasGrandDoghousePlaced(), getCurrentPrestigeBonus(), getCurrentWeather().shinyMult);
  }

  function formatRerollShinyOddsLabel(odds = getEffectiveRerollShinyOdds()): string {
    const denom = Math.max(1, Math.round(1 / odds));
    return `1-in-${denom.toLocaleString()}`;
  }

  function getEffectiveSpawnShinyOdds(): number {
    return computeEffectiveSpawnShinyOdds(hasGrandDoghousePlaced(), getCurrentPrestigeBonus(), getCurrentWeather().shinyMult);
  }

  function getWaterBowlPos(): { gx: number; gy: number } {
    return hasGrandDoghousePlaced() ? GRAND_WATER_BOWL_POS : WATER_BOWL_POS;
  }

  function getDecorFootprint(type: DecorType, gx: number, gy: number): Array<{ gx: number; gy: number }> {
    if (type === 'doghouseManor') {
      return GRAND_DOGHOUSE_TILES.map(t => ({ gx: t.gx, gy: t.gy }));
    }
    const width = DECOR_CONFIG[type]?.tileWidth || 1;
    const height = DECOR_CONFIG[type]?.tileHeight || 1;
    const tiles: Array<{ gx: number; gy: number }> = [];
    for (let dx = 0; dx < width; dx++) {
      for (let dy = 0; dy < height; dy++) {
        tiles.push({ gx: gx + dx, gy: gy + dy });
      }
    }
    return tiles;
  }

  function getParkSignTile(): { gx: number; gy: number } {
    const gridSize = getGridSize();
    const sp = state.starterProps;
    if (
      sp &&
      typeof sp.signGx === 'number' &&
      typeof sp.signGy === 'number' &&
      Number.isInteger(sp.signGx) &&
      Number.isInteger(sp.signGy) &&
      sp.signGx >= 0 &&
      sp.signGx < gridSize &&
      sp.signGy >= 0 &&
      sp.signGy < gridSize
    ) {
      return { gx: sp.signGx, gy: sp.signGy };
    }
    return { gx: STARTER_SIGN_TILE.gx, gy: STARTER_SIGN_TILE.gy };
  }

  function getOccupiedTileMap(): Map<string, string> {
    const occupied = new Map<string, string>();
    occupied.set(`${DOGHOUSE_TILE.gx},${DOGHOUSE_TILE.gy}`, 'Doghouse');

    const sp = state.starterProps || createDefaultStarterProps();
    if (sp.showTree) {
      occupied.set(`${STARTER_TREE_TILE.gx},${STARTER_TREE_TILE.gy}`, 'Starter Tree');
    }
    if (sp.showSign !== false) {
      const signTile = getParkSignTile();
      occupied.set(`${signTile.gx},${signTile.gy}`, 'Park Sign');
    }
    mushrooms.forEach((m, idx) => {
      if (sp.showMushrooms[idx] !== false) {
        occupied.set(`${m.gx},${m.gy}`, m.label);
      }
    });

    if (Array.isArray(state.placedDecorations)) {
      state.placedDecorations.forEach(dec => {
        getDecorFootprint(dec.type, dec.gx, dec.gy).forEach(t => {
          occupied.set(`${t.gx},${t.gy}`, dec.type);
        });
      });
    }
    return occupied;
  }

  function resolvePlacementAnchor(
    type: DecorType,
    rawGx: number,
    rawGy: number
  ): { ok: true; gx: number; gy: number } | { ok: false; gx: number; gy: number; reason: string } {
    const gridSize = getGridSize();
    const tx = clampTileIndex(rawGx);
    const ty = clampTileIndex(rawGy);
    if (rawGx < 0 || rawGx >= gridSize || rawGy < 0 || rawGy >= gridSize) {
      return { ok: false, gx: tx, gy: ty, reason: 'Tap a tile inside your park!' };
    }
    const occupied = getOccupiedTileMap();
    const width = DECOR_CONFIG[type]?.tileWidth || 1;
    const height = DECOR_CONFIG[type]?.tileHeight || 1;

    if (width === 1 && height === 1) {
      if (occupied.has(`${tx},${ty}`)) {
        return { ok: false, gx: tx, gy: ty, reason: 'That tile is occupied — tap an open tile!' };
      }
      if (state.tileMap[`${tx},${ty}`] === 'water') {
        return { ok: false, gx: tx, gy: ty, reason: "Can't place decor on water — paint it back to grass first!" };
      }
      return { ok: true, gx: tx, gy: ty };
    }

    // Multi-tile placement (2x1 Dog Slide or 2x2 Park Gazebo): try anchor shifted into bounds cleanly
    const xCandidates: number[] = [];
    if (tx <= gridSize - width) xCandidates.push(tx);
    if (width > 1 && tx - 1 >= 0 && tx - 1 <= gridSize - width) xCandidates.push(tx - 1);

    const yCandidates: number[] = [];
    if (ty <= gridSize - height) yCandidates.push(ty);
    if (height > 1 && ty - 1 >= 0 && ty - 1 <= gridSize - height) yCandidates.push(ty - 1);

    let blockedByWaterOnly = false;
    for (const anchorY of yCandidates) {
      for (const anchorX of xCandidates) {
        const footprint = getDecorFootprint(type, anchorX, anchorY);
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
      : `${DECOR_LABELS[type] || 'This decor'} needs 2 open dry tiles side-by-side!`;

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
  const droppedBones: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    groundY: number;
    age: number;
    isMagic: boolean;
    value: number;
  }> = [];

  const worldTreats: WorldTreat[] = [];
  let nextWorldTreatId = 1;

  const particles: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    color: string;
    size: number;
    isRing?: boolean;
    isHeart?: boolean;
  }> = [];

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

  function loadGame(): void {
    const saved = localStorage.getItem('pupperpark_save');
    let migratedBreedEconomy = false;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        state = { ...state, ...parsed };
        const sanitizedPrestige = sanitizePrestigeFields(state);
        state.prestigeLevel = sanitizedPrestige.prestigeLevel;
        state.totalPrestiges = sanitizedPrestige.totalPrestiges;
        state.prestigeBonusTotal = sanitizedPrestige.prestigeBonusTotal;
        const loadedBoneCap = getCurrentBoneCap();
        state.magicChance = BASE_MAGIC_CHANCE;
        if (typeof state.lifetimeBones !== 'number' || Number.isNaN(state.lifetimeBones)) {
          state.lifetimeBones = Math.max(0, state.bones || 0);
        }
        if (typeof state.runBonesEarned !== 'number' || !Number.isFinite(state.runBonesEarned) || state.runBonesEarned < 0) {
          state.runBonesEarned = state.prestigeLevel === 0
            ? Math.max(state.lifetimeBones || 0, state.bones || 0)
            : Math.max(0, state.bones || 0);
        }
        if (typeof state.boneCapEverShown !== 'boolean') {
          state.boneCapEverShown = Boolean(state.boneCapReachedNotified);
        }
        if (typeof state.runBoneCapReached !== 'boolean') {
          state.runBoneCapReached = (state.prestigeLevel === 0 && Boolean(state.boneCapEverShown)) || (state.bones || 0) >= loadedBoneCap;
        }
        if (typeof state.boneCapReachedNotified !== 'boolean') {
          state.boneCapReachedNotified = state.boneCapEverShown || (state.bones || 0) >= loadedBoneCap;
        } else if ((state.bones || 0) < loadedBoneCap) {
          state.boneCapReachedNotified = false;
        }
        if (typeof state.showNameTags !== 'boolean') {
          state.showNameTags = true;
        }
        if (typeof state.soundEnabled !== 'boolean') {
          state.soundEnabled = true;
        }
        if (typeof state.ambientEnabled !== 'boolean') {
          state.ambientEnabled = true;
        }
        state.textScale = normalizeTextScale(state.textScale);
        applyTextScale(state.textScale);
        const hasExistingProgress =
          (Number(state.lifetimeBones) || 0) > 0 ||
          (Array.isArray(state.roster) && state.roster.length > 1) ||
          (Array.isArray(state.placedDecorations) && state.placedDecorations.length > 0);
        if (typeof state.hasSeenHint !== 'boolean') {
          state.hasSeenHint = hasExistingProgress;
        } else if (!state.hasSeenHint && hasExistingProgress) {
          state.hasSeenHint = true;
        }
        if (typeof state.hasSeenIntro !== 'boolean') {
          state.hasSeenIntro = true;
        } else if (!state.hasSeenIntro && hasExistingProgress) {
          state.hasSeenIntro = true;
        }
        const rawParkName = typeof parsed.parkName === 'string' ? parsed.parkName.trim().slice(0, 24) : '';
        state.parkName = rawParkName || 'PupperPark';
        state.starterBreed =
          typeof parsed.starterBreed === 'string' && parsed.starterBreed.trim()
            ? normalizeBreedKey(parsed.starterBreed)
            : 'aussie';
        if (typeof state.cameraAngle !== 'number' || Number.isNaN(state.cameraAngle)) {
          state.cameraAngle = 0;
        }
        if (typeof state.zoomLevel !== 'number' || Number.isNaN(state.zoomLevel)) {
          state.zoomLevel = 1;
        }
        state.zoomLevel = Math.max(MIN_USER_ZOOM, Math.min(MAX_USER_ZOOM, state.zoomLevel));
        if (typeof state.xpTreatTimer !== 'number' || Number.isNaN(state.xpTreatTimer)) {
          state.xpTreatTimer = 0;
        }
        if (typeof state.feastTimer !== 'number' || Number.isNaN(state.feastTimer)) {
          state.feastTimer = 0;
        }
        ['kongStacks', 'baconStacks', 'pupCupStacks', 'xpTreatStacks', 'feastStacks'].forEach(sk => {
          const val = state[sk];
          if (typeof val !== 'number' || Number.isNaN(val) || val < 0) {
            state[sk] = 0;
          } else {
            state[sk] = Math.min(TIMED_TREAT_MAX_STACKS, Math.floor(val));
          }
        });
        if (!state.shinyDogs) state.shinyDogs = [];
        if (!state.perks) state.perks = [];
        const rawPity = Number(state.treasurePityProgress);
        state.treasurePityProgress = Number.isFinite(rawPity) && rawPity > 0
          ? Math.min(TREASURE_PITY_HARD_CAP, rawPity)
          : 0;
        const rawDecorInv = (state.decorInventory && typeof state.decorInventory === 'object')
          ? state.decorInventory as Record<string, unknown>
          : {};
        const mergedDecorInv = createEmptyDecorInventory();
        DECOR_TYPES.forEach(type => {
          const v = Number(rawDecorInv[type]);
          mergedDecorInv[type] = Number.isFinite(v) && v > 0
            ? Math.min(DECOR_CONFIG[type].max, Math.floor(v))
            : 0;
        });
        // Migrate legacy Cozy Park Bench saves seamlessly into Dog Slide (max 1) + refund extra benches
        const legacyBenches = Number(rawDecorInv.bench);
        if (Number.isFinite(legacyBenches) && legacyBenches > 0) {
          const legacyCount = Math.floor(legacyBenches);
          if (mergedDecorInv.slide < 1) {
            mergedDecorInv.slide = 1;
            const extra = Math.max(0, legacyCount - 1);
            if (extra > 0) {
              state.magicBones = (state.magicBones || 0) + extra * 600;
            }
          } else {
            state.magicBones = (state.magicBones || 0) + legacyCount * 600;
          }
        }
        // Refund any retired Puppy Tunnel saves gracefully
        const legacyTunnels = Number(rawDecorInv.tunnel);
        if (Number.isFinite(legacyTunnels) && legacyTunnels > 0) {
          state.magicBones = (state.magicBones || 0) + Math.floor(legacyTunnels) * 1250;
        }
        state.parkExpanded = Boolean(parsed.parkExpanded);
        const activeGridSize = getGridSize();
        state.decorInventory = mergedDecorInv;
        if (!Array.isArray(state.placedDecorations)) {
          state.placedDecorations = [];
        } else {
          state.placedDecorations = state.placedDecorations
            .filter((d): d is PlacedDecor => {
              if (!d || typeof d.type !== 'string' || !(d.type in DECOR_CONFIG)) return false;
              if (d.type === 'doghouseManor') return true;
              if (!Number.isInteger(d.gx) || !Number.isInteger(d.gy)) return false;
              const footprint = getDecorFootprint(d.type, d.gx, d.gy);
              return footprint.every(
                t => t.gx >= 0 && t.gx < activeGridSize && t.gy >= 0 && t.gy < activeGridSize
              );
            })
            .map(d => {
              if (d.type === 'mushrooms') {
                const validColor: MushroomColorId =
                  typeof d.color === 'string' && d.color in MUSHROOM_COLOR_PALETTES
                    ? (d.color as MushroomColorId)
                    : 'lavender';
                return { type: d.type, gx: d.gx, gy: d.gy, color: validColor };
              }
              return { type: d.type, gx: d.gx, gy: d.gy };
            });
        }
        state.selectedMushroomColor =
          typeof state.selectedMushroomColor === 'string' && state.selectedMushroomColor in MUSHROOM_COLOR_PALETTES
            ? state.selectedMushroomColor
            : 'lavender';
        const rawStarterProps = (state.starterProps && typeof state.starterProps === 'object')
          ? state.starterProps as Partial<StarterPropsState>
          : {};
        const rawShrooms = Array.isArray(rawStarterProps.showMushrooms) ? rawStarterProps.showMushrooms : [];
        const resolvedShowTree = rawStarterProps.showTree !== false;
        const resolvedShowMushrooms: [boolean, boolean, boolean, boolean] = [
          rawShrooms[0] !== false,
          rawShrooms[1] !== false,
          rawShrooms[2] !== false,
          rawShrooms[3] !== false
        ];
        const hasValidSavedSignCoords =
          typeof rawStarterProps.signGx === 'number' &&
          typeof rawStarterProps.signGy === 'number' &&
          Number.isInteger(rawStarterProps.signGx) &&
          Number.isInteger(rawStarterProps.signGy) &&
          rawStarterProps.signGx >= 0 &&
          rawStarterProps.signGx < activeGridSize &&
          rawStarterProps.signGy >= 0 &&
          rawStarterProps.signGy < activeGridSize &&
          !(rawStarterProps.signGx === DOGHOUSE_TILE.gx && rawStarterProps.signGy === DOGHOUSE_TILE.gy) &&
          !(resolvedShowTree && rawStarterProps.signGx === STARTER_TREE_TILE.gx && rawStarterProps.signGy === STARTER_TREE_TILE.gy) &&
          !mushrooms.some((m, idx) => resolvedShowMushrooms[idx] && m.gx === rawStarterProps.signGx && m.gy === rawStarterProps.signGy);
        const resolvedSignGx = hasValidSavedSignCoords ? (rawStarterProps.signGx as number) : STARTER_SIGN_TILE.gx;
        const resolvedSignGy = hasValidSavedSignCoords ? (rawStarterProps.signGy as number) : STARTER_SIGN_TILE.gy;
        const rawSignKey = `${resolvedSignGx},${resolvedSignGy}`;
        const signTileBlockedByLegacySave =
          (Array.isArray(state.placedDecorations) &&
            state.placedDecorations.some(dec =>
              getDecorFootprint(dec.type, dec.gx, dec.gy).some(
                t => t.gx === resolvedSignGx && t.gy === resolvedSignGy
              )
            )) ||
          (state.tileMap && typeof state.tileMap === 'object' && (state.tileMap as Record<string, unknown>)[rawSignKey] === 'water');
        const resolvedShowSign =
          typeof rawStarterProps.showSign === 'boolean'
            ? (rawStarterProps.showSign && !signTileBlockedByLegacySave)
            : !signTileBlockedByLegacySave;
        state.starterProps = {
          showTree: resolvedShowTree,
          showSign: resolvedShowSign,
          signGx: resolvedSignGx,
          signGy: resolvedSignGy,
          showMushrooms: resolvedShowMushrooms
        };
        const rawUnlockedTiles = (state.unlockedTiles && typeof state.unlockedTiles === 'object')
          ? state.unlockedTiles as Partial<Record<CustomTileStyle, unknown>>
          : {};
        state.unlockedTiles = {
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
        const maxWaterAllowed = getMaxWaterTiles(activeGridSize);
        let keptWaterCount = 0;
        if (state.tileMap && typeof state.tileMap === 'object') {
          Object.entries(state.tileMap).forEach(([k, val]) => {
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
                if (
                  isOuterEdgeTile(gx, gy, activeGridSize) ||
                  occupiedForWaterSanitize.has(tileKey) ||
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
        state.tileMap = cleanTileMap;
        const rawManorColors = (state.unlockedManorColors && typeof state.unlockedManorColors === 'object')
          ? state.unlockedManorColors as Partial<Record<ManorColorUpgradeId, unknown>>
          : {};
        state.unlockedManorColors = {
          ivory: Boolean(rawManorColors.ivory),
          sage: Boolean(rawManorColors.sage),
          rose: Boolean(rawManorColors.rose),
          midnight: Boolean(rawManorColors.midnight)
        };
        const rawActiveManorColor = state.manorColor;
        if (
          rawActiveManorColor === 'classic' ||
          (
            (rawActiveManorColor === 'ivory' || rawActiveManorColor === 'sage' || rawActiveManorColor === 'rose' || rawActiveManorColor === 'midnight') &&
            state.unlockedManorColors[rawActiveManorColor]
          )
        ) {
          state.manorColor = rawActiveManorColor;
        } else {
          state.manorColor = 'classic';
        }
        const todayOfferKey = getLocalDateKey();
        if (typeof parsed.manorOfferingsDateKey === 'string' && parsed.manorOfferingsDateKey === todayOfferKey) {
          state.manorOfferingsDateKey = todayOfferKey;
          const usedRaw = Number(parsed.manorOfferingsUsed);
          state.manorOfferingsUsed = Number.isFinite(usedRaw) && usedRaw > 0
            ? Math.min(MANOR_DAILY_OFFERINGS.length, Math.floor(usedRaw))
            : 0;
        } else {
          state.manorOfferingsDateKey = todayOfferKey;
          state.manorOfferingsUsed = 0;
        }
        if (typeof state.digPower !== 'number' || Number.isNaN(state.digPower)) {
          state.digPower = BASE_DIG_POWER;
        }
        state.digPower = Math.max(BASE_DIG_POWER, Math.min(MAX_DIG_POWER, state.digPower));
        if (typeof state.speedMultiplier !== 'number' || Number.isNaN(state.speedMultiplier)) {
          state.speedMultiplier = BASE_SPEED_MULTIPLIER;
        }
        state.speedMultiplier = Math.max(BASE_SPEED_MULTIPLIER, Math.min(MAX_SPEED_MULTIPLIER, state.speedMultiplier));
        if (typeof state.idleMultiplier !== 'number' || Number.isNaN(state.idleMultiplier)) {
          state.idleMultiplier = BASE_IDLE_MULTIPLIER;
        }
        state.idleMultiplier = Math.max(BASE_IDLE_MULTIPLIER, Math.min(MAX_IDLE_MULTIPLIER, state.idleMultiplier));
        state.freshBallUntil =
          typeof state.freshBallUntil === 'number' && Number.isFinite(state.freshBallUntil) && state.freshBallUntil > 0
            ? state.freshBallUntil
            : 0;
        state.freshDuckUntil =
          typeof state.freshDuckUntil === 'number' && Number.isFinite(state.freshDuckUntil) && state.freshDuckUntil > 0
            ? state.freshDuckUntil
            : 0;
        state.freshFrisbeeUntil =
          typeof state.freshFrisbeeUntil === 'number' && Number.isFinite(state.freshFrisbeeUntil) && state.freshFrisbeeUntil > 0
            ? state.freshFrisbeeUntil
            : 0;
        state.doghouseChristmasLightsUnlocked = Boolean(parsed.doghouseChristmasLightsUnlocked);
        state.doghouseChristmasLightsOn =
          state.doghouseChristmasLightsUnlocked && Boolean(parsed.doghouseChristmasLightsOn);
        state.isDraftingPerk = false;
        state.isPlacingDecor = false;
        state.isMovingParkSign = false;
        state.activeDecorType = null;
        state.isClearingDecor = false;
        state.isPaintingTiles = false;
        state.activeTileBrush = 'grass';
        if (typeof state.lastWhistleBoostAt !== 'number' || Number.isNaN(state.lastWhistleBoostAt)) {
          state.lastWhistleBoostAt = 0;
        }
        if (typeof state.lastFreeTreatAt !== 'number' || Number.isNaN(state.lastFreeTreatAt)) {
          state.lastFreeTreatAt = 0;
        }
        if (typeof parsed.lastTreatAt !== 'number' || !Number.isFinite(parsed.lastTreatAt) || parsed.lastTreatAt <= 0) {
          const fallbackSavedAt =
            typeof parsed.lastSaveTime === 'number' && Number.isFinite(parsed.lastSaveTime) && parsed.lastSaveTime > 0
              ? parsed.lastSaveTime
              : Date.now();
          state.lastTreatAt = Math.max(state.lastFreeTreatAt || 0, fallbackSavedAt);
        } else {
          state.lastTreatAt = parsed.lastTreatAt;
        }
        if (typeof parsed.packHappiness !== 'number' || Number.isNaN(parsed.packHappiness)) {
          state.packHappiness = getCozyFloor();
        } else {
          const minLoadedFloor = Math.min(getCozyFloor(), HAPPINESS_CRAVING_MIN_FLOOR);
          state.packHappiness = Math.max(minLoadedFloor, Math.min(getPackHappinessCap(), parsed.packHappiness));
        }
        if (typeof parsed.startDate !== 'number' || !Number.isFinite(parsed.startDate) || parsed.startDate <= 0) {
          state.startDate = typeof parsed.lastSaveTime === 'number' && Number.isFinite(parsed.lastSaveTime) && parsed.lastSaveTime > 0
            ? parsed.lastSaveTime
            : Date.now();
        } else {
          state.startDate = parsed.startDate;
        }
        if (typeof parsed.activePlaySeconds !== 'number' || !Number.isFinite(parsed.activePlaySeconds) || parsed.activePlaySeconds < 0) {
          state.activePlaySeconds = 0;
        } else {
          state.activePlaySeconds = parsed.activePlaySeconds;
        }
        const currentShinyCount = Array.isArray(state.roster) ? state.roster.filter(e => e && e.isShiny).length : 0;
        const rosterDigSum = Array.isArray(state.roster)
          ? state.roster.reduce((sum, e) => sum + (Number(e?.digsCompleted) || 0), 0)
          : 0;
        const rosterRerollSum = Array.isArray(state.roster)
          ? state.roster.reduce((sum, e) => sum + (Number(e?.rerollCount) || 0), 0)
          : 0;
        state.lifetimeMagicBones =
          typeof parsed.lifetimeMagicBones === 'number' && Number.isFinite(parsed.lifetimeMagicBones) && parsed.lifetimeMagicBones >= 0
            ? Math.max(parsed.lifetimeMagicBones, Math.max(0, Number(state.magicBones) || 0))
            : Math.max(0, Number(state.magicBones) || 0);
        state.totalDigsCount =
          typeof parsed.totalDigsCount === 'number' && Number.isFinite(parsed.totalDigsCount) && parsed.totalDigsCount >= 0
            ? Math.max(parsed.totalDigsCount, rosterDigSum)
            : rosterDigSum;
        state.totalTapsCount =
          typeof parsed.totalTapsCount === 'number' && Number.isFinite(parsed.totalTapsCount) && parsed.totalTapsCount >= 0
            ? parsed.totalTapsCount
            : 0;
        state.totalPetsCount =
          typeof parsed.totalPetsCount === 'number' && Number.isFinite(parsed.totalPetsCount) && parsed.totalPetsCount >= 0
            ? parsed.totalPetsCount
            : 0;
        state.totalTreatsCount =
          typeof parsed.totalTreatsCount === 'number' && Number.isFinite(parsed.totalTreatsCount) && parsed.totalTreatsCount >= 0
            ? parsed.totalTreatsCount
            : 0;
        state.totalDogTreatsServed =
          typeof parsed.totalDogTreatsServed === 'number' && Number.isFinite(parsed.totalDogTreatsServed) && parsed.totalDogTreatsServed >= 0
            ? Math.max(parsed.totalDogTreatsServed, state.totalTreatsCount)
            : state.totalTreatsCount;
        const cleanUniqueTreats = new Set<string>();
        if (Array.isArray(parsed.uniqueTreatsGiven)) {
          parsed.uniqueTreatsGiven.forEach((t: unknown) => {
            if (typeof t === 'string' && VALID_TREAT_VARIETIES.has(t)) {
              cleanUniqueTreats.add(t);
            }
          });
        }
        if (state.pupCupTimer > 0) cleanUniqueTreats.add('cup');
        if (state.xpTreatTimer > 0) cleanUniqueTreats.add('xp');
        if (state.kongTimer > 0) cleanUniqueTreats.add('kong');
        if (state.feastTimer > 0) cleanUniqueTreats.add('feast');
        if (state.baconTimer > 0) cleanUniqueTreats.add('bacon');
        if ((Number(state.lastFreeTreatAt) || 0) > 0) cleanUniqueTreats.add('free');
        state.uniqueTreatsGiven = Array.from(cleanUniqueTreats);
        state.totalFeastsGiven =
          typeof parsed.totalFeastsGiven === 'number' && Number.isFinite(parsed.totalFeastsGiven) && parsed.totalFeastsGiven >= 0
            ? parsed.totalFeastsGiven
            : (state.feastTimer > 0 ? 1 : 0);
        state.totalWhistlesCount =
          typeof parsed.totalWhistlesCount === 'number' && Number.isFinite(parsed.totalWhistlesCount) && parsed.totalWhistlesCount >= 0
            ? parsed.totalWhistlesCount
            : 0;
        state.totalRerollsCount =
          typeof parsed.totalRerollsCount === 'number' && Number.isFinite(parsed.totalRerollsCount) && parsed.totalRerollsCount >= 0
            ? Math.max(parsed.totalRerollsCount, rosterRerollSum)
            : rosterRerollSum;
        state.totalFreshToyBoosts =
          typeof parsed.totalFreshToyBoosts === 'number' && Number.isFinite(parsed.totalFreshToyBoosts) && parsed.totalFreshToyBoosts >= 0
            ? parsed.totalFreshToyBoosts
            : 0;
        state.totalShiniesFound =
          typeof parsed.totalShiniesFound === 'number' && Number.isFinite(parsed.totalShiniesFound) && parsed.totalShiniesFound >= 0
            ? Math.max(parsed.totalShiniesFound, currentShinyCount)
            : currentShinyCount;
        state.totalCheckInsCount =
          typeof parsed.totalCheckInsCount === 'number' && Number.isFinite(parsed.totalCheckInsCount) && parsed.totalCheckInsCount >= 0
            ? parsed.totalCheckInsCount
            : 0;
        state.totalCheckInDays =
          typeof parsed.totalCheckInDays === 'number' && Number.isFinite(parsed.totalCheckInDays) && parsed.totalCheckInDays >= 0
            ? parsed.totalCheckInDays
            : 0;
        state.lastCheckInDateKey = typeof parsed.lastCheckInDateKey === 'string' ? parsed.lastCheckInDateKey : '';
        state.checkInStreak =
          typeof parsed.checkInStreak === 'number' && Number.isFinite(parsed.checkInStreak) && parsed.checkInStreak >= 0
            ? parsed.checkInStreak
            : 0;
        state.bestCheckInStreak =
          typeof parsed.bestCheckInStreak === 'number' && Number.isFinite(parsed.bestCheckInStreak) && parsed.bestCheckInStreak >= 0
            ? Math.max(parsed.bestCheckInStreak, state.checkInStreak)
            : state.checkInStreak;
        state.totalDailyGoalsClaimed =
          typeof parsed.totalDailyGoalsClaimed === 'number' && Number.isFinite(parsed.totalDailyGoalsClaimed) && parsed.totalDailyGoalsClaimed >= 0
            ? parsed.totalDailyGoalsClaimed
            : 0;
        state.totalDailyBonusesClaimed =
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
        if (Array.isArray(state.roster)) {
          state.roster.forEach(e => {
            if (e && e.breed) ownedBreedsSet.add(normalizeBreedKey(e.breed));
          });
        }
        state.uniqueBreedsOwned = Array.from(ownedBreedsSet);
        state.everFullPack = Boolean(parsed.everFullPack) || (Array.isArray(state.roster) && state.roster.length >= BASE_MAX_DOGS);
        state.everExpandedPack = Boolean(parsed.everExpandedPack) || (Array.isArray(state.roster) && state.roster.length >= EXPANDED_MAX_DOGS);
        state.everNamedPark = Boolean(parsed.everNamedPark) || getActiveParkName().toLowerCase() !== 'pupperpark';
        state.everBuiltWaterPond =
          Boolean(parsed.everBuiltWaterPond) ||
          (Boolean(state.unlockedTiles?.water) && Object.values(state.tileMap || {}).some(t => t === 'water'));
        state.everSwamInPond = Boolean(parsed.everSwamInPond);
        state.everSkatedOnIce = Boolean(parsed.everSkatedOnIce);
        state.everCampfireInSnow = Boolean(parsed.everCampfireInSnow);
        state.everJoyful = Boolean(parsed.everJoyful) || state.packHappiness >= 70;
        state.everEcstatic = Boolean(parsed.everEcstatic) || (state.packHappiness >= 90 && isEcstaticUnlocked());
        state.runMaxHappinessReached =
          Boolean(parsed.runMaxHappinessReached) ||
          (getPackHappinessCap() >= 100 && state.packHappiness >= 99.5);
        const cleanWeathersSeen = new Set<WeatherId>();
        if (Array.isArray(parsed.weathersSeen)) {
          parsed.weathersSeen.forEach((w: unknown) => {
            if (typeof w === 'string' && VALID_WEATHER_IDS.has(w as WeatherId)) {
              cleanWeathersSeen.add(w as WeatherId);
            }
          });
        }
        state.weathersSeen = Array.from(cleanWeathersSeen);
        const cleanAuroraNights = new Set<string>();
        if (Array.isArray(parsed.auroraNightsVisited)) {
          parsed.auroraNightsVisited.forEach((k: unknown) => {
            if (typeof k === 'string' && k.trim()) cleanAuroraNights.add(k.trim());
          });
        }
        state.auroraNightsVisited = Array.from(cleanAuroraNights);
        state.totalRainDigs =
          typeof parsed.totalRainDigs === 'number' && Number.isFinite(parsed.totalRainDigs) && parsed.totalRainDigs >= 0
            ? parsed.totalRainDigs
            : 0;
        state.totalSnowDigs =
          typeof parsed.totalSnowDigs === 'number' && Number.isFinite(parsed.totalSnowDigs) && parsed.totalSnowDigs >= 0
            ? parsed.totalSnowDigs
            : 0;
        state.auroraShiniesFound =
          typeof parsed.auroraShiniesFound === 'number' && Number.isFinite(parsed.auroraShiniesFound) && parsed.auroraShiniesFound >= 0
            ? parsed.auroraShiniesFound
            : 0;
        state.totalPrestigeLegacyMilestones =
          typeof parsed.totalPrestigeLegacyMilestones === 'number' &&
          Number.isFinite(parsed.totalPrestigeLegacyMilestones) &&
          parsed.totalPrestigeLegacyMilestones >= 0
            ? Math.floor(parsed.totalPrestigeLegacyMilestones)
            : 0;
        state.bestPrestigeLegacyMilestones =
          typeof parsed.bestPrestigeLegacyMilestones === 'number' &&
          Number.isFinite(parsed.bestPrestigeLegacyMilestones) &&
          parsed.bestPrestigeLegacyMilestones >= 0
            ? Math.min(5, Math.floor(parsed.bestPrestigeLegacyMilestones))
            : 0;
        state.maxShiniesCarriedPrestige =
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
        state.claimedAchievements = cleanClaimedAch;
        const loadedBeauty = getParkBeautySnapshot();
        const loadedHighest =
          typeof parsed.highestParkScore === 'number' && Number.isFinite(parsed.highestParkScore) && parsed.highestParkScore >= 0
            ? Math.min(MAX_PARK_SCORE, Math.round(parsed.highestParkScore))
            : 0;
        state.highestParkScore = loadedHighest;
        state.highestParkScoreTier =
          typeof parsed.highestParkScoreTier === 'string' && parsed.highestParkScoreTier.trim()
            ? (parsed.highestParkScoreTier as ParkScoreTierId)
            : getParkScoreTier(loadedHighest).id;
        state.highestParkScoreWeekKey =
          typeof parsed.highestParkScoreWeekKey === 'string' ? parsed.highestParkScoreWeekKey : '';
        state.weeklyParkScore = sanitizeWeeklyParkScoreState(
          parsed.weeklyParkScore,
          Number(state.lastSaveTime) || Date.now(),
          loadedBeauty
        );
        // Personal Best only reflects completed end-of-week scores, never the active in-progress week
        if (state.highestParkScoreWeekKey === state.weeklyParkScore.weekKey) {
          state.highestParkScore = 0;
          state.highestParkScoreTier = 'starter';
          state.highestParkScoreWeekKey = '';
        }
        const loadedStarterBreed = state.starterBreed ? normalizeBreedKey(state.starterBreed) : 'aussie';
        const looksLikeShinyStarter =
          Array.isArray(state.roster) &&
          state.roster.length > 0 &&
          Boolean(state.roster[0]?.isShiny) &&
          (Number(state.roster[0]?.rerollCount) || 0) === 0 &&
          normalizePrestigeLevel(state.prestigeLevel) === 0 &&
          (!state.starterBreed || normalizeBreedKey(state.roster[0].breed) === loadedStarterBreed);
        state.starterWasShiny =
          Boolean(parsed.starterWasShiny) ||
          Boolean(cleanClaimedAch.ach_shiny_starter) ||
          looksLikeShinyStarter;
        const hasNonStarterFieldBreed = Array.from(ownedBreedsSet).some(
          k => k !== loadedStarterBreed && BREED_BY_KEY[k]?.tier === 'working'
        );
        const starterBreedCountNow = Array.isArray(state.roster)
          ? state.roster.filter(e => e && normalizeBreedKey(e.breed) === loadedStarterBreed).length
          : 0;
        const starterBreedCfg = BREED_CONFIG[loadedStarterBreed];
        const recruitedStarterFieldBefore =
          BREED_BY_KEY[loadedStarterBreed]?.tier === 'working' &&
          (starterBreedCountNow >= 2 ||
            (Boolean(starterBreedCfg) &&
              typeof state.costs?.[loadedStarterBreed] === 'number' &&
              state.costs[loadedStarterBreed] > starterBreedCfg.cost));
        state.everRecruitedFieldBreed =
          Boolean(parsed.everRecruitedFieldBreed) ||
          Boolean(cleanClaimedAch.ach_field_breed) ||
          hasNonStarterFieldBreed ||
          recruitedStarterFieldBefore;
        const hasNonStarterRecruitedShiny =
          Array.isArray(state.roster) &&
          state.roster.some(
            (e, idx) =>
              Boolean(e?.isShiny) &&
              (Number(e?.rerollCount) || 0) === 0 &&
              (idx > 0 || !state.starterWasShiny)
          );
        state.everRecruitedShiny =
          Boolean(parsed.everRecruitedShiny) ||
          Boolean(cleanClaimedAch.ach_shiny_1) ||
          hasNonStarterRecruitedShiny ||
          (!state.starterWasShiny && state.totalShiniesFound > 0 && state.totalRerollsCount === 0);
        const rawDaily = parsed.dailyGoals as Partial<DailyGoalsState> | undefined;
        const todayKey = getLocalDateKey();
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
          state.dailyGoals = {
            dateKey: todayKey,
            progress: cleanProgress,
            claimed: cleanDailyClaimed,
            bonusClaimed: Boolean(rawDaily.bonusClaimed),
            lastCheckInAt:
              typeof rawDaily.lastCheckInAt === 'number' && Number.isFinite(rawDaily.lastCheckInAt) && rawDaily.lastCheckInAt > 0
                ? rawDaily.lastCheckInAt
                : 0
          };
        } else {
          state.dailyGoals = createEmptyDailyGoalsState(todayKey);
        }
        if (state.packHappiness >= 70) {
          state.dailyGoals.progress.joyfulReached = 1;
        }
        if (!state.dogs) state.dogs = {};
        if (!state.costs) state.costs = {};
        const rawEconomyVersion = typeof parsed.breedEconomyVersion === 'number' && !Number.isNaN(parsed.breedEconomyVersion)
          ? parsed.breedEconomyVersion
          : 1;
        const shouldResetBreedCosts = rawEconomyVersion < BREED_ECONOMY_VERSION;
        if (shouldResetBreedCosts) {
          migratedBreedEconomy = true;
          if ((state.bones || 0) < getCurrentBoneCap()) {
            state.boneCapEverShown = false;
            state.boneCapReachedNotified = false;
          }
        }
        state.breedEconomyVersion = BREED_ECONOMY_VERSION;
        Object.keys(BREED_CONFIG).forEach(b => {
          if (state.dogs[b] === undefined) state.dogs[b] = 0;
          if (shouldResetBreedCosts || !state.costs[b]) {
            state.costs[b] = BREED_CONFIG[b].cost;
          } else {
            state.costs[b] = Math.min(BREED_CONFIG[b].priceCap, state.costs[b]);
          }
        });
        Object.keys(TOY_CONFIG).forEach(t => {
          if (!state.costs[t]) state.costs[t] = TOY_CONFIG[t].baseCost;
          else state.costs[t] = Math.max(TOY_CONFIG[t].baseCost, Math.min(TOY_CONFIG[t].priceCap, state.costs[t]));
        });
        Object.keys(TREAT_CONFIG).forEach(tr => {
          state.costs[tr] = TREAT_CONFIG[tr].baseCost;
        });
      } catch (e) {
        console.error('Failed to load save data, resetting save', e);
        localStorage.removeItem('pupperpark_save');
      }
    }

    if (saved && (!Array.isArray(state.roster) || state.roster.length === 0)) {
      state.roster = [];
      Object.keys(state.dogs || {}).forEach(rawBreed => {
        const breed = normalizeBreedKey(rawBreed);
        const count = state.dogs[rawBreed] || 0;
        for (let i = 0; i < count; i++) {
          const isStarterSlot = state.roster.length === 0 && breed === 'aussie';
          state.roster.push(createRosterEntry(breed, false, null, isStarterSlot ? 'Biscuit' : null));
        }
      });
      (state.shinyDogs || []).forEach(shiny => {
        state.roster.push(createRosterEntry(normalizeBreedKey(shiny.breed), true, shiny.color));
      });
    }

    const activeBoneCap = getCurrentBoneCap();
    if (typeof state.bones !== 'number' || Number.isNaN(state.bones) || state.bones < 0) {
      state.bones = 0;
    } else if (state.bones > activeBoneCap) {
      state.bones = activeBoneCap;
    }
    if (typeof state.magicBones !== 'number' || Number.isNaN(state.magicBones) || state.magicBones < 0) {
      state.magicBones = 0;
    }

    const activeMaxDogs = getMaxDogs();
    if (state.roster.length > activeMaxDogs) {
      state.roster = state.roster.slice(0, activeMaxDogs);
    }

    if (!Array.isArray(state.dogBox)) {
      state.dogBox = [];
    } else {
      state.dogBox = state.dogBox.filter((d): d is RosterEntry => Boolean(d && typeof d === 'object'));
      if (state.dogBox.length > DOG_BOX_MAX) {
        state.dogBox = state.dogBox.slice(0, DOG_BOX_MAX);
      }
    }

    if (state.roster.length === 0 && state.hasSeenIntro) {
      const starterShinyRoll = rollStarterShiny();
      state.roster.push(createRosterEntry('aussie', starterShinyRoll.isShiny, starterShinyRoll.shinyColor, 'Biscuit'));
      state.starterBreed = 'aussie';
      state.starterWasShiny = starterShinyRoll.isShiny;
      state.namePool = buildShuffledNamePool(new Set(['biscuit']));
    }

    const activeNamesNow = new Set(
      [...state.roster, ...state.dogBox]
        .map(d => (typeof d.name === 'string' ? d.name.trim().toLowerCase() : ''))
        .filter(Boolean)
    );
    if (!Array.isArray(state.namePool)) {
      state.namePool = buildShuffledNamePool(activeNamesNow);
    } else {
      state.namePool = state.namePool.filter(n => typeof n === 'string' && n.trim().toLowerCase() !== 'biscuit');
      const hasExpandedNames = state.namePool.some(n => EXPANDED_PUP_NAMES_SET.has(n.trim().toLowerCase()));
      if (!hasExpandedNames) {
        const existingPoolSet = new Set(state.namePool.map(n => n.trim().toLowerCase()));
        EXPANDED_PUP_NAMES_100.forEach(name => {
          const lower = name.toLowerCase();
          if (!activeNamesNow.has(lower) && !existingPoolSet.has(lower)) {
            state.namePool!.push(name);
            existingPoolSet.add(lower);
          }
        });
        for (let i = state.namePool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = state.namePool[i];
          state.namePool[i] = state.namePool[j];
          state.namePool[j] = tmp;
        }
      }
    }

    if (typeof state.nextNameIndex !== 'number' || Number.isNaN(state.nextNameIndex) || state.nextNameIndex < 0) {
      state.nextNameIndex = state.roster.length % DEFAULT_PUP_NAMES.length;
    } else {
      state.nextNameIndex = Math.floor(state.nextNameIndex) % DEFAULT_PUP_NAMES.length;
    }

    const seenDogIds = new Set<string>();
    const sanitizeRosterEntry = (entry: RosterEntry, idx: number, idPrefix: string): void => {
      entry.breed = normalizeBreedKey(entry.breed);
      if (!entry.id || seenDogIds.has(entry.id)) {
        entry.id = `${idPrefix}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
      }
      seenDogIds.add(entry.id);
      if (!entry.name) entry.name = generateDefaultName(entry.breed, idx + 1);
      if (typeof entry.level !== 'number' || entry.level < 1) entry.level = 1;
      if (entry.level >= MAX_DOG_LEVEL) {
        entry.level = MAX_DOG_LEVEL;
        entry.xp = 0;
      } else {
        if (typeof entry.xp !== 'number' || Number.isNaN(entry.xp) || entry.xp < 0) entry.xp = 0;
        const maxCarryXp = Math.max(0, getXpNeededForLevel(entry.level) - 1);
        if (entry.xp > maxCarryXp) entry.xp = maxCarryXp;
      }
      if (typeof entry.bonesEarned !== 'number' || Number.isNaN(entry.bonesEarned) || entry.bonesEarned < 0) entry.bonesEarned = 0;
      if (typeof entry.digsCompleted !== 'number' || Number.isNaN(entry.digsCompleted) || entry.digsCompleted < 0) entry.digsCompleted = 0;
      if (typeof entry.isFavorite !== 'boolean') entry.isFavorite = false;
      if (typeof entry.isShiny !== 'boolean') entry.isShiny = false;
      if (entry.shinyColor !== null && typeof entry.shinyColor !== 'string') entry.shinyColor = null;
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
      if (typeof entry.rerollCount !== 'number' || Number.isNaN(entry.rerollCount) || entry.rerollCount < 0) {
        entry.rerollCount = 0;
      }
      if (typeof entry.lastPetHappinessAt !== 'number' || Number.isNaN(entry.lastPetHappinessAt) || entry.lastPetHappinessAt < 0) {
        entry.lastPetHappinessAt = 0;
      }
    };

    state.roster.forEach((entry, idx) => sanitizeRosterEntry(entry, idx, 'dog'));
    state.dogBox.forEach((entry, idx) => sanitizeRosterEntry(entry, idx, 'boxdog'));

    cameraAngle = typeof state.cameraAngle === 'number' && !Number.isNaN(state.cameraAngle)
      ? state.cameraAngle
      : 0;
    userZoom = typeof state.zoomLevel === 'number' && !Number.isNaN(state.zoomLevel)
      ? state.zoomLevel
      : 1;

    if (typeof state.lifetimeBones !== 'number' || Number.isNaN(state.lifetimeBones) || state.lifetimeBones < 0) {
      state.lifetimeBones = Math.max(0, state.bones || 0);
    }

    if (!Array.isArray(state.uniqueBreedsOwned)) {
      state.uniqueBreedsOwned = [];
    }
    state.roster.forEach(entry => {
      if (entry && entry.breed) recordOwnedBreed(entry.breed);
    });
    state.dogBox.forEach(entry => {
      if (entry && entry.breed) recordOwnedBreed(entry.breed);
    });

    rebuildTileDetails();
    syncBreedCountsFromRoster();
    rebuildCanvasDogsFromRoster();
    resize(true);

    hasLoadedGame = true;
    loadedFromExistingSave = Boolean(saved);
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

  function saveGameAt(timestampMs = Date.now()): void {
    state.cameraAngle = cameraAngle;
    state.zoomLevel = userZoom;
    state.lastSaveTime = timestampMs;
    lastWrittenSaveAt = timestampMs;
    if (pendingSaveTimeout) {
      clearTimeout(pendingSaveTimeout);
      pendingSaveTimeout = null;
    }
    try {
      localStorage.setItem('pupperpark_save', JSON.stringify(state));
    } catch {
      // Ignore storage quota/restriction errors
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
      typeof state.lastSaveTime === 'number' &&
      !Number.isNaN(state.lastSaveTime) &&
      (now - state.lastSaveTime) / 1000 > AWAY_MIN_SECONDS
    ) {
      handleReturnToGame(now);
      return;
    }
    state.cameraAngle = cameraAngle;
    state.zoomLevel = userZoom;
    state.lastSaveTime = now;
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

  let parkSignBounce = 0;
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

    lastTime = performance.now();
    audioEngine.resumeIfAllowed();

    if (!hasSettledInitialReturn && !loadedFromExistingSave) {
      recordCheckInIfEligible(now);
      state.lastSaveTime = now;
      hasSettledInitialReturn = true;
      refreshGoalBadges();
      refreshParkScoreHUD(now, false);
      saveGameAt(now);
      return;
    }

    const prevSaveMs = Number(state.lastSaveTime) || 0;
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
    if ((isInitialEntry && state.hasSeenIntro) || awaySeconds >= 10) {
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
      typeof state.lastSaveTime === 'number' &&
      !Number.isNaN(state.lastSaveTime) &&
      (now - state.lastSaveTime) / 1000 > AWAY_MIN_SECONDS
    ) {
      handleReturnToGame(now);
      return;
    }
    saveGameAt(now);
  }, 10000);

  let lastTime = performance.now();

  const isAppleTouchDevice =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalonePwa =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    (typeof window.matchMedia === 'function' && (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches
    ));
  document.documentElement.classList.toggle('ios-device', isAppleTouchDevice);
  document.documentElement.classList.toggle('pwa-standalone', isStandalonePwa);

  const iosTopEdgeCapEl = document.getElementById('iosTopEdgeCap');
  if (isAppleTouchDevice && isStandalonePwa && iosTopEdgeCapEl) {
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
        Math.abs(cw - viewportW) <= 2 &&
        Math.abs(ch - viewportH) <= 2 &&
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
        moodLine.textContent = `Your pups missed you — Pack Happiness cooled from ${summary.moodBefore}% to ${summary.moodAfter}%. Pet or treat them to perk them right back up!`;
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
              <div class="offline-treasure-meta">All 16 relics are already at Rank V (MAX). See details in the Treasures tab.</div>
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
  }

  document.getElementById('btnCloseOffline')?.addEventListener('click', () => {
    closeOfflineModal();
  });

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

  type DrawerSnapState = 'half' | 'expanded';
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
    stopSingleClearMode();
    openMenu('half');
    updateUI();
    renderRosterTab();
    renderDogBoxTab();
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
      updateUI();
      if (tabId === 'tab-roster') {
        renderRosterTab();
        renderDogBoxTab();
      } else {
        hideRetireNotice();
        hideDogBoxNotice();
      }
      if (tabId === 'tab-goals') {
        renderGoalsTab(true);
      }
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

  rosterSubtabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const target = btn.dataset.rosterSubtab === 'roster-sub-box' ? 'roster-sub-box' : 'roster-sub-pack';
      setActiveRosterSubtab(target);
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

  function findDogAnywhere(dogId: string): {
    entry: RosterEntry;
    location: 'roster' | 'box';
    index: number;
  } | null {
    const rosterIdx = state.roster.findIndex(d => d.id === dogId);
    if (rosterIdx !== -1) {
      return { entry: state.roster[rosterIdx], location: 'roster', index: rosterIdx };
    }
    const boxIdx = state.dogBox.findIndex(d => d.id === dogId);
    if (boxIdx !== -1) {
      return { entry: state.dogBox[boxIdx], location: 'box', index: boxIdx };
    }
    return null;
  }

  function getDogEntryPortraitUrl(entry: RosterEntry): string {
    const normBreed = normalizeBreedKey(entry.breed);
    const tier = BREED_BY_KEY[normBreed]?.tier || 'small';
    return getDogPortraitDataUrl(normBreed, tier, Boolean(entry.isShiny), entry.shinyColor || null);
  }

  function syncRosterSubtabCounts(): void {
    const packCountEl = document.getElementById('rosterPackTabCount');
    if (packCountEl) {
      packCountEl.textContent = `${state.roster.length}/${getMaxDogs()}`;
    }
    const boxCountEl = document.getElementById('rosterBoxTabCount');
    if (boxCountEl) {
      boxCountEl.textContent = `${state.dogBox.length}/${DOG_BOX_MAX}`;
    }
    const boxBadgeEl = document.getElementById('dogBoxCountBadge');
    if (boxBadgeEl) {
      boxBadgeEl.textContent = `${state.dogBox.length} / ${DOG_BOX_MAX} Stored`;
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

  interface RerollResultInfo {
    keptPrevious: boolean;
    becameShiny: boolean;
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
    const shinyOddsLabel = formatRerollShinyOddsLabel(getEffectiveRerollShinyOdds());
    const bonusParts: string[] = [];
    if (manorActive) bonusParts.push('Manor');
    if (auroraActive) bonusParts.push(`Aurora ${getCurrentWeather().shinyMult}×`);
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
    const canAfford = (state.magicBones || 0) >= cost;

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
        { label: 'Quick Learner', text: `+${stats.bonusXp.toFixed(2)} (${stats.quickLearner.toFixed(2)}x)` }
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

        const rolledGradeLabel = formatRollGradeText(resultInfo.rolledGrade);
        const currentGradeLabel = formatRollGradeText(stats.rollGrade);
        const statMsg = resultInfo.keptPrevious
          ? `Rolled ${rolledGradeLabel} (+${resultInfo.rolledPayout.toFixed(2)} Yield / +${resultInfo.rolledScaling.toFixed(2)} Growth / +${resultInfo.rolledXp.toFixed(2)} XP) — previous higher-rated stats (${currentGradeLabel}) were kept!`
          : `New roll applied! Now ${currentGradeLabel} (+${stats.bonusPayout.toFixed(2)} Yield / +${stats.bonusScaling.toFixed(2)} Growth / +${stats.bonusXp.toFixed(2)} XP).`;

        const statLine = document.createElement('div');
        statLine.textContent = statMsg;

        const bannerNodes: HTMLElement[] = [statLine];
        if (resultInfo.becameShiny) {
          const shinyCallout = document.createElement('div');
          shinyCallout.className = 'reroll-shiny-callout';
          const rollOddsLabel = formatRerollShinyOddsLabel(resultInfo.rolledShinyOdds);
          shinyCallout.innerHTML = `${uiIconHtml('spark')} <span>JACKPOT! ${rollOddsLabel} Shiny roll hit — ${entry.name} is now Shiny!</span>`;
          bannerNodes.push(shinyCallout);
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
    if ((state.magicBones || 0) < cost) return;

    state.magicBones -= cost;
    entry.rerollCount = getDogRerollCount(entry) + 1;
    state.totalRerollsCount = (Number(state.totalRerollsCount) || 0) + 1;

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
      state.totalShiniesFound = (Number(state.totalShiniesFound) || 0) + 1;
      if (getCurrentWeather().id === 'aurora') {
        state.auroraShiniesFound = (Number(state.auroraShiniesFound) || 0) + 1;
      }

      const canvasDog = dogs.find(d => d.rosterId === entry.id);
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

  if (btnConfirmReroll) {
    btnConfirmReroll.style.touchAction = 'manipulation';
    btnConfirmReroll.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pendingRerollDogId) {
        executeDogReroll(pendingRerollDogId);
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
    basis: 'earned' | 'cost';
    baseCost: number;
    bonesEarned: number;
  } {
    const bonesEarned = Math.max(0, Math.floor(entry.bonesEarned || 0));
    const earnedRefund = Math.floor(bonesEarned * RETIRE_REFUND_RATE);
    const cfg = BREED_CONFIG[normalizeBreedKey(entry.breed)];
    const baseCost = Math.max(0, Math.floor(cfg?.cost || 0));
    const costRefund = Math.floor(baseCost * RETIRE_REFUND_RATE);
    if (costRefund > earnedRefund) {
      return { refund: costRefund, basis: 'cost', baseCost, bonesEarned };
    }
    return { refund: earnedRefund, basis: 'earned', baseCost, bonesEarned };
  }

  function openRetireConfirm(dogId: string): void {
    initAudio();
    const found = findDogAnywhere(dogId);
    if (!found) return;
    if (found.location === 'roster' && state.roster.length <= 1) return;
    const target = found.entry;
    if (target.isFavorite) return;

    pendingRetireDogId = dogId;
    const refundPct = Math.round(RETIRE_REFUND_RATE * 100);
    const info = getDogRetirementRefund(target);
    if (retireConfirmText) {
      const reason = info.basis === 'cost'
        ? `${refundPct}% of their ${info.baseCost.toLocaleString()} base breed cost`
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
    const base = pushOutsideAllObstacles(baseRaw.gx, baseRaw.gy, 0.08);
    const minClearance = 0.48;

    const minDistToDogs = (gx: number, gy: number): number => {
      let best = Infinity;
      for (let i = 0; i < dogs.length; i++) {
        const other = dogs[i];
        if (other.state === 'SLIDE_CLIMB' || other.state === 'SLIDE_DOWN') continue;
        const d = Math.hypot(other.gx - gx, other.gy - gy);
        if (d < best) best = d;
      }
      return best;
    };

    if (!isPointBlockedByObstacle(base.gx, base.gy, 0.06) && minDistToDogs(base.gx, base.gy) >= minClearance) {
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
        if (isPointBlockedByObstacle(cx, cy, 0.08) || isNearSlideZone(cx, cy)) continue;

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
    const spawnedDog = new Dog(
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
    dogs.push(spawnedDog);
  }

  function storeDogToBox(rosterDogId: string): boolean {
    initAudio();
    if (state.roster.length <= 1) {
      showRetireNotice('Keep at least 1 pup active in the park!');
      return false;
    }
    if (state.dogBox.length >= DOG_BOX_MAX) {
      showRetireNotice(`Dog Box is full (${DOG_BOX_MAX}/${DOG_BOX_MAX}). Swap or retire a boxed pup first.`);
      return false;
    }
    const idx = state.roster.findIndex(d => d.id === rosterDogId);
    if (idx === -1) return false;

    const [movedDog] = state.roster.splice(idx, 1);
    state.dogBox.push(movedDog);

    const canvasIdx = dogs.findIndex(d => d.rosterId === movedDog.id);
    if (canvasIdx !== -1) {
      dogs.splice(canvasIdx, 1);
    }

    syncBreedCountsFromRoster();
    sfx.collect();
    showRetireNotice(`${movedDog.name} moved to Dog Box (${state.dogBox.length}/${DOG_BOX_MAX}).`);
    updateUI();
    renderRosterTab();
    renderDogBoxTab();
    saveGame();
    return true;
  }

  function addBoxDogToPack(boxDogId: string): boolean {
    initAudio();
    if (!canRecruitNewDog(state.parkExpanded, getTotalDogs(), BASE_MAX_DOGS, EXPANDED_MAX_DOGS)) {
      return false;
    }
    const boxIdx = state.dogBox.findIndex(d => d.id === boxDogId);
    if (boxIdx === -1) return false;

    const [movedDog] = state.dogBox.splice(boxIdx, 1);
    state.roster.push(movedDog);
    syncBreedCountsFromRoster();
    spawnEntryOnCanvas(movedDog);

    if (state.roster.length >= BASE_MAX_DOGS) {
      state.everFullPack = true;
    }
    if (state.roster.length >= EXPANDED_MAX_DOGS) {
      state.everExpandedPack = true;
    }

    sfx.upgrade();
    closeDogManageModal();
    showDogBoxNotice(`${movedDog.name} joined your active park pack!`);
    showRetireNotice(`${movedDog.name} joined your active park pack!`);
    updateUI();
    renderRosterTab();
    renderDogBoxTab();
    saveGame();
    return true;
  }

  function swapPackAndBoxDogs(rosterDogId: string, boxDogId: string): boolean {
    initAudio();
    const rosterIdx = state.roster.findIndex(d => d.id === rosterDogId);
    const boxIdx = state.dogBox.findIndex(d => d.id === boxDogId);
    if (rosterIdx === -1 || boxIdx === -1) return false;

    const outgoingDog = state.roster[rosterIdx];
    const incomingDog = state.dogBox[boxIdx];

    state.roster[rosterIdx] = incomingDog;
    state.dogBox[boxIdx] = outgoingDog;

    const canvasIdx = dogs.findIndex(d => d.rosterId === outgoingDog.id);
    if (canvasIdx !== -1) {
      dogs.splice(canvasIdx, 1);
    }
    syncBreedCountsFromRoster();
    spawnEntryOnCanvas(incomingDog);

    sfx.gather();
    closeDogManageModal();
    const swapMsg = `Swapped ${incomingDog.name} into the park and stored ${outgoingDog.name} in the Dog Box!`;
    showRetireNotice(swapMsg);
    showDogBoxNotice(swapMsg);
    updateUI();
    renderRosterTab();
    renderDogBoxTab();
    saveGame();
    return true;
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
      return state.dogBox.slice();
    }
    const dir = effectiveAsc ? 1 : -1;
    return state.dogBox.slice().sort((a, b) => {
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
  }
  let activeDogManageState: DogManageState | null = null;

  function openDogManageModal(dogId: string, view: DogManageView = 'menu'): void {
    initAudio();
    const found = findDogAnywhere(dogId);
    if (!found) return;
    activeDogManageState = { dogId, view };
    renderDogManageModal();
    if (dogManageModal) {
      dogManageModal.style.display = 'flex';
    }
  }

  function openRosterSwapPicker(rosterDogId: string): void {
    initAudio();
    if (state.dogBox.length === 0) return;
    const exists = state.roster.some(d => d.id === rosterDogId);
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
      if (activeDogManageState.view === 'stats' || activeDogManageState.view === 'swap-to-pack') {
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
        const cleaned = nameInput.value.trim();
        entry.name = cleaned || breedName;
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
    const hasOpenPackSlot = canRecruitNewDog(state.parkExpanded, getTotalDogs(), BASE_MAX_DOGS, EXPANDED_MAX_DOGS);

    dogManageWindow?.classList.toggle('is-menu-view', view === 'menu');

    if (btnDogManageBack) {
      btnDogManageBack.style.display = (view === 'stats' || view === 'swap-to-pack') ? 'inline-flex' : 'none';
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
        if (isWeatherMatch) {
          const weatherBadge = document.createElement('span');
          weatherBadge.className = 'dog-box-slot-weather';
          weatherBadge.setAttribute('aria-hidden', 'true');
          weatherBadge.innerHTML = uiIconHtml(activeWeather.icon);
          slot.appendChild(weatherBadge);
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
      hint.textContent = `Pack full (${state.roster.length}/${getMaxDogs()}). Choose an active pup to swap with ${entry.name}:`;
      dogManageBody.appendChild(hint);

      const list = document.createElement('div');
      list.className = 'dog-swap-list';
      state.roster.forEach(packDog => {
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
        optName.innerHTML = `<span>${packDog.name}</span>${packDog.isShiny ? uiIconHtml('spark') : ''}${packDog.isFavorite ? `<span style="color:var(--gold);">${uiIconHtml('starFilled')}</span>` : ''}${packWeatherMatch ? `<span class="roster-weather-badge weather-${activeWeather.id}">${uiIconHtml(activeWeather.icon)} <span>${activeWeather.name}</span></span>` : ''}`;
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
      const statCells: Array<{ label: string; html: string }> = [
        { label: 'Bone Yield', html: `${stats.boneYield.toFixed(2)}x <em>(+${stats.bonusPayout.toFixed(2)}, +${levelBonusPct}% Lv.)</em>` },
        { label: 'Pack Growth', html: `${stats.packGrowth.toFixed(2)}x <em>(+${stats.bonusScaling.toFixed(2)})</em>` },
        { label: 'Quick Learner', html: `${stats.quickLearner.toFixed(2)}x <em>(+${stats.bonusXp.toFixed(2)})</em>` },
        { label: 'Walk & Dig', html: `${stats.walkMult.toFixed(2)}x • ${stats.digSec.toFixed(2)}s` },
        { label: 'Magic / Treasure', html: `+${Math.round((stats.magicBonus || 0) * 100)}% • ${((stats.treasureChance || 0) * 100).toFixed(1)}%` },
        { label: 'Digs / Bones', html: `${Math.floor(entry.digsCompleted || 0).toLocaleString()} • ${boneInlineHtml(Math.floor(entry.bonesEarned || 0).toLocaleString())}` },
        { label: 'Coat', html: entry.isShiny ? `${uiIconHtml('spark')} Shiny (+${SHINY_MAGIC_BONE_BONUS} ${uiIconHtml('magicBone')})` : 'Standard Coat' },
        {
          label: 'Tier',
          html: ({ small: 'Companion', working: 'Field', athletic: 'Noble', giant: 'Legend' } as Record<BreedTier, string>)[breedSpec?.tier || 'small']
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

      const rerollAction = document.createElement('button');
      rerollAction.type = 'button';
      rerollAction.className = 'dog-manage-btn is-stats';
      rerollAction.style.width = '100%';
      rerollAction.innerHTML = `<span>Reroll Stats &amp; Shiny Chance</span><span class="dog-manage-btn-sub">${magicInlineHtml(getRerollCost(entry).toLocaleString())} Magic Bones</span>`;
      rerollAction.addEventListener('click', (e) => {
        e.stopPropagation();
        openRerollModal(entry.id);
      });
      dogManageBody.appendChild(rerollAction);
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
        addBtn.innerHTML = `<span>Add to Pack</span><span class="dog-manage-btn-sub">Open slot (${state.roster.length}/${getMaxDogs()})</span>`;
        addBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          addBoxDogToPack(entry.id);
        });
      } else {
        addBtn.innerHTML = `<span>Swap Into Pack</span><span class="dog-manage-btn-sub">Pack full (${state.roster.length}/${getMaxDogs()}) — pick pup</span>`;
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
    const retireBlockedByLastDog = location === 'roster' && state.roster.length <= 1;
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

      if (isWeatherMatch) {
        const weatherBadge = document.createElement('span');
        weatherBadge.className = 'dog-box-slot-weather';
        weatherBadge.setAttribute('aria-hidden', 'true');
        weatherBadge.innerHTML = uiIconHtml(activeWeather.icon);
        slot.appendChild(weatherBadge);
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
    if (found.location === 'roster' && state.roster.length <= 1) return;
    if (found.entry.isFavorite) return;

    const retiredDog = found.location === 'roster'
      ? state.roster.splice(found.index, 1)[0]
      : state.dogBox.splice(found.index, 1)[0];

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
    sfx.thud();

    const reason = info.basis === 'cost'
      ? `${refundPct}% of their ${info.baseCost.toLocaleString()} base breed cost`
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

  function renderRosterTab(): void {
    syncRosterSubtabCounts();
    const container = document.getElementById('rosterListContainer');
    if (!container) return;

    if (container.querySelector('button:active')) {
      return;
    }

    const canRetire = state.roster.length > 1;
    const canSendToBox = state.roster.length > 1 && state.dogBox.length < DOG_BOX_MAX;
    const canSwapWithBox = state.dogBox.length > 0;
    container.innerHTML = '';

    state.roster.forEach(entry => {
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
        const cleaned = nameInput.value.trim();
        entry.name = cleaned || breedName;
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
      xpBarInner.style.width = `${pct}%`;
      xpBarOuter.appendChild(xpBarInner);

      const metaRow = document.createElement('div');
      metaRow.className = 'roster-meta-row';
      metaRow.innerHTML = `
        <span>${breedName}${entry.isShiny ? ` ${uiIconHtml('spark')}` : ''}</span>
        <span class="roster-meta-sep" aria-hidden="true">|</span>
        <span>Lv. <strong>${entry.level}</strong>${entry.level >= MAX_DOG_LEVEL ? ' (MAX)' : ''}</span>
        <span class="roster-meta-sep" aria-hidden="true">|</span>
        <strong class="${gradeClass}">${formatRollGradeHtml(stats.rollGrade)}</strong>
        <span class="roster-meta-sep" aria-hidden="true">|</span>
        <span><strong>${Math.floor(entry.digsCompleted || 0).toLocaleString()}</strong> Digs</span>
        <span class="roster-meta-sep" aria-hidden="true">|</span>
        <span>${boneInlineHtml(`<strong>${Math.floor(entry.bonesEarned).toLocaleString()}</strong>`)}</span>
      `;

      const bonusRow = document.createElement('div');
      bonusRow.className = 'roster-bonus-row';
      bonusRow.innerHTML = `
        <span>Bone Yield <strong>${stats.boneYield.toFixed(2)}x</strong> <em>(+${stats.bonusPayout.toFixed(2)})</em> <span class="lvl-bonus">(+${levelBonusPct}% Lv.)</span></span>
        <span>Pack Growth <strong>${stats.packGrowth.toFixed(2)}x</strong> <em>(+${stats.bonusScaling.toFixed(2)})</em></span>
        <span>XP <strong>${stats.quickLearner.toFixed(2)}x</strong> <em>(+${stats.bonusXp.toFixed(2)})</em></span>
        ${entry.isShiny ? `<span class="lvl-bonus">Shiny ${magicInlineHtml(`<strong>+${SHINY_MAGIC_BONE_BONUS}</strong>`)}</span>` : ''}
        <span>${isMaxLevel ? `<strong>Max Lv.</strong>` : `Next Lv. <strong>${Math.floor(entry.xp).toLocaleString()}/${xpNeeded.toLocaleString()}</strong>`}</span>
      `;

      const traitBlock = document.createElement('div');
      traitBlock.innerHTML = formatBreedTraitHtml(entry.breed, true);

      mainCol.appendChild(topRow);
      mainCol.appendChild(xpBarOuter);
      mainCol.appendChild(metaRow);
      mainCol.appendChild(bonusRow);
      if (traitBlock.firstElementChild) {
        mainCol.appendChild(traitBlock.firstElementChild);
      }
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
      toBoxBtn.title = state.roster.length <= 1
        ? 'Keep at least 1 pup active in the park'
        : state.dogBox.length >= DOG_BOX_MAX
          ? `Dog Box is full (${DOG_BOX_MAX}/${DOG_BOX_MAX})`
          : `Move ${entry.name} to Dog Box`;
      toBoxBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (canSendToBox) {
          storeDogToBox(entry.id);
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
        rightAction.appendChild(retireBtn);
      }

      card.appendChild(rightAction);
      container.appendChild(card);
    });
  }

  const DECOR_LABELS: Record<DecorType, string> = {
    flowers: 'Flower Patch',
    mushrooms: 'Glowing Mushrooms',
    hydrant: 'Fire Hydrant',
    tree: 'Park Tree',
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

  function cancelDecorPlacement(): void {
    state.isPlacingDecor = false;
    state.isMovingParkSign = false;
    state.activeDecorType = null;
    const banner = document.getElementById('placementBanner');
    if (banner) banner.style.display = 'none';
    const mushroomColorsBar = document.getElementById('mushroomPlacementColors');
    if (mushroomColorsBar) mushroomColorsBar.style.display = 'none';
  }

  function stopSingleClearMode(): void {
    state.isClearingDecor = false;
    const banner = document.getElementById('clearDecorBanner');
    if (banner) banner.style.display = 'none';
    canvas.classList.remove('is-clearing-decor');
  }

  function startSingleClearMode(): void {
    cancelDecorPlacement();
    stopTilePaintMode();
    state.isClearingDecor = true;
    closeMenu();
    const banner = document.getElementById('clearDecorBanner');
    const bannerText = document.getElementById('clearDecorBannerText');
    const hasDecor = state.placedDecorations.length > 0;
    if (bannerText) {
      bannerText.textContent = hasDecor
        ? 'Tap a highlighted decoration to return it to your inventory'
        : 'No placed decorations to clear';
    }
    if (banner) banner.style.display = 'flex';
    canvas.classList.add('is-clearing-decor');
    sfx.gather();
  }

  function clearSingleTileAt(tx: number, ty: number): void {
    const bannerText = document.getElementById('clearDecorBannerText');
    const key = `${tx},${ty}`;
    const tileScreen = getCenteredTilePos(tx, ty);
    const scale = getScale();

    // 1. Check if a placed decoration occupies this tile (supports multi-tile decor like slide & manor)
    const decorIdx = state.placedDecorations.findIndex(dec =>
      getDecorFootprint(dec.type, dec.gx, dec.gy).some(t => t.gx === tx && t.gy === ty)
    );

    if (decorIdx !== -1) {
      const removed = state.placedDecorations[decorIdx];
      const footprint = getDecorFootprint(removed.type, removed.gx, removed.gy);
      state.placedDecorations.splice(decorIdx, 1);
      invalidateNavCache();

      dogs.forEach(d => {
        if (removed.type === 'slide') d.cancelSlide();
        if (removed.type === 'fountain' && d.drinkTarget?.kind === 'fountain' && d.drinkTarget.gx === removed.gx && d.drinkTarget.gy === removed.gy) {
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
      showLandmarkToggleNote(null);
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

      if (bannerText) {
        const anyLeft = state.placedDecorations.length > 0;
        bannerText.textContent = anyLeft
          ? `Returned ${label} to inventory! Tap another decoration or Done.`
          : 'All placed decorations returned to inventory!';
      }

      updateUI();
      saveGame();
      return;
    }

    // 2. Nothing removable on this tile — provide gentle feedback (ground tiles are edited on the Ground Tiles tab)
    const sp = state.starterProps || createDefaultStarterProps();
    const signTileForClear = getParkSignTile();
    const isStarterLandmark =
      (tx === DOGHOUSE_TILE.gx && ty === DOGHOUSE_TILE.gy) ||
      (sp.showTree && tx === STARTER_TREE_TILE.gx && ty === STARTER_TREE_TILE.gy) ||
      (sp.showSign !== false && tx === signTileForClear.gx && ty === signTileForClear.gy) ||
      mushrooms.some((m, idx) => sp.showMushrooms[idx] !== false && m.gx === tx && m.gy === ty);

    tileRipples.push({
      gx: tx,
      gy: ty,
      age: 0,
      duration: 0.38,
      color: 'rgba(255, 118, 117, 0.7)'
    });
    if (bannerText) {
      bannerText.textContent = isStarterLandmark
        ? 'Default park landmarks can be toggled in the Decor menu'
        : 'No placed decor there — tap a highlighted decoration';
    }
    sfx.thud();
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
  }

  function startTilePaintMode(brush: TileStyle): void {
    cancelDecorPlacement();
    stopSingleClearMode();
    state.isPaintingTiles = true;
    state.activeTileBrush = brush;
    closeMenu();
    showTilePaintHint(null);
    refreshTilePaintBar();
    const paintBar = document.getElementById('tilePaintBar');
    if (paintBar) paintBar.style.display = 'flex';
    canvas.classList.add('is-painting-tiles');
    sfx.gather();
  }

  document.getElementById('btnCancelPlacement')?.addEventListener('click', () => {
    initAudio();
    cancelDecorPlacement();
  });

  document.getElementById('btnDoneSingleClear')?.addEventListener('click', () => {
    initAudio();
    stopSingleClearMode();
    sfx.collect();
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

  // Decor Sub-Tab Switcher (Park Decor | Ground Tiles)
  document.querySelectorAll<HTMLButtonElement>('.decor-subtab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const targetId = btn.dataset.decorSubtab;
      if (!targetId) return;
      document.querySelectorAll<HTMLButtonElement>('.decor-subtab-btn').forEach(b => {
        const isActive = b === btn;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      document.querySelectorAll<HTMLElement>('.decor-subtab-panel').forEach(panel => {
        panel.classList.toggle('active', panel.id === targetId);
      });
    });
  });

  function syncMushroomColorUI(): void {
    const activeColor: MushroomColorId =
      state.selectedMushroomColor && state.selectedMushroomColor in MUSHROOM_COLOR_PALETTES
        ? state.selectedMushroomColor
        : 'lavender';
    const palette = MUSHROOM_COLOR_PALETTES[activeColor];
    document.querySelectorAll<HTMLButtonElement>('[data-mushroom-color]').forEach(btn => {
      const isSelected = btn.dataset.mushroomColor === activeColor;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    });
    const nameEl = document.getElementById('selectedMushroomColorName');
    if (nameEl) nameEl.textContent = palette.label;
    const thumbEl = document.getElementById('thumbDecorMushrooms');
    if (thumbEl) {
      const url = getMushroomShopArtDataUrl(activeColor, palette.color, palette.capDark, palette.glow);
      const existingImg = thumbEl.querySelector<HTMLImageElement>('img.shop-art-img');
      if (existingImg) {
        if (existingImg.src !== url) existingImg.src = url;
      } else {
        thumbEl.innerHTML = `<img class="shop-art-img" src="${url}" alt="" />`;
      }
    }
  }

  function startDecorPlacement(type: DecorType, message: string): void {
    stopTilePaintMode();
    stopSingleClearMode();
    state.isMovingParkSign = false;
    state.isPlacingDecor = true;
    state.activeDecorType = type;
    closeMenu();
    const banner = document.getElementById('placementBanner');
    const bannerText = document.getElementById('placementBannerText');
    const mushroomColorsBar = document.getElementById('mushroomPlacementColors');
    if (bannerText) bannerText.textContent = message;
    if (mushroomColorsBar) {
      mushroomColorsBar.style.display = type === 'mushrooms' ? 'flex' : 'none';
    }
    if (type === 'mushrooms') {
      syncMushroomColorUI();
    }
    if (banner) banner.style.display = 'flex';
    sfx.gather();
  }

  function startParkSignMove(): void {
    stopTilePaintMode();
    stopSingleClearMode();
    state.isPlacingDecor = false;
    state.activeDecorType = null;
    state.isMovingParkSign = true;
    closeMenu();
    const banner = document.getElementById('placementBanner');
    const bannerText = document.getElementById('placementBannerText');
    const mushroomColorsBar = document.getElementById('mushroomPlacementColors');
    if (mushroomColorsBar) mushroomColorsBar.style.display = 'none';
    if (bannerText) bannerText.textContent = 'Tap an open park tile to move your Park Sign!';
    if (banner) banner.style.display = 'flex';
    sfx.gather();
  }

  function placeGrandDoghouseManor(): void {
    const cfg = DECOR_CONFIG.doghouseManor;
    const placedCount = state.placedDecorations.filter(d => d.type === 'doghouseManor').length;
    const available = (state.decorInventory.doghouseManor || 0) - placedCount;
    if (available <= 0 || placedCount >= cfg.max) return;

    // Automatically return any placed decor overlapping the 3 tiles behind the doghouse (or the doghouse tile) to inventory
    const keptDecor: PlacedDecor[] = [];
    let returnedCount = 0;
    let removedSlide = false;
    let removedFountain = false;
    state.placedDecorations.forEach(dec => {
      const footprint = getDecorFootprint(dec.type, dec.gx, dec.gy);
      const overlapsManor = footprint.some(t => isGrandDoghouseTile(t.gx, t.gy));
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
      gx: GRAND_DOGHOUSE_ANCHOR.gx,
      gy: GRAND_DOGHOUSE_ANCHOR.gy
    });
    state.placedDecorations = keptDecor;
    GRAND_DOGHOUSE_TILES.forEach(t => {
      if (state.tileMap[`${t.gx},${t.gy}`] === 'water') {
        delete state.tileMap[`${t.gx},${t.gy}`];
      }
    });
    // If the player previously moved the Park Sign onto one of the 2x2 Manor tiles, relocate it cleanly
    const spManor = state.starterProps || createDefaultStarterProps();
    state.starterProps = spManor;
    const currentSignTile = getParkSignTile();
    if (spManor.showSign !== false && isGrandDoghouseTile(currentSignTile.gx, currentSignTile.gy)) {
      const defaultKey = `${STARTER_SIGN_TILE.gx},${STARTER_SIGN_TILE.gy}`;
      const occNow = getOccupiedTileMap();
      if (!occNow.has(defaultKey) && state.tileMap[defaultKey] !== 'water') {
        spManor.signGx = STARTER_SIGN_TILE.gx;
        spManor.signGy = STARTER_SIGN_TILE.gy;
      } else {
        spManor.showSign = false;
      }
    }
    invalidateNavCache();

    // Safely release any pups sliding/drinking/swimming on evicted decor or standing inside the new 2x2 manor footprint
    dogs.forEach(d => {
      if (removedSlide) d.cancelSlide();
      if (removedFountain) d.cancelDrink(true);
      if (d.swimTarget && isGrandDoghouseTile(d.swimTarget.tileGx, d.swimTarget.tileGy)) {
        d.cancelSwim();
      }
      if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
      if (isInsideDoghouseObstacle(d.gx, d.gy)) {
        const safe = pushOutsideAllObstacles(2.15 + Math.random() * 0.45, 2.15 + Math.random() * 0.45, 0.08);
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

    const manorCenter = gridToScreen(1.0, 1.0);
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
    const housePos = hasGrandDoghousePlaced()
      ? gridToScreen(1.0, 1.0)
      : getCenteredTilePos(DOGHOUSE_TILE.gx, DOGHOUSE_TILE.gy);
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

  document.querySelectorAll<HTMLButtonElement>('[data-mushroom-color]').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const colorId = btn.dataset.mushroomColor as MushroomColorId | undefined;
      if (!colorId || !(colorId in MUSHROOM_COLOR_PALETTES)) return;
      state.selectedMushroomColor = colorId;
      syncMushroomColorUI();
      sfx.collect();
      saveGame();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-manor-color]').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const colorId = btn.dataset.manorColor as ManorColorId | undefined;
      if (!colorId || !(colorId in MANOR_COLOR_PALETTES)) return;
      const hasManor = hasGrandDoghousePlaced() || (state.decorInventory.doghouseManor || 0) > 0;
      if (!hasManor) return;

      const unlocked = state.unlockedManorColors || createDefaultUnlockedManorColors();
      state.unlockedManorColors = unlocked;
      const isUnlocked = colorId === 'classic' || Boolean(unlocked[colorId]);

      if (!isUnlocked) {
        if (state.magicBones < MANOR_COLOR_COST) return;
        state.magicBones -= MANOR_COLOR_COST;
        unlocked[colorId] = true;
        state.manorColor = colorId;
        sfx.shiny();

        if (hasGrandDoghousePlaced()) {
          const palette = MANOR_COLOR_PALETTES[colorId];
          const manorCenter = gridToScreen(1.0, 1.0);
          const s = getScale();
          for (let i = 0; i < 14; i++) {
            const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.2;
            const spd = 24 + Math.random() * 38;
            particles.push({
              x: manorCenter.x,
              y: manorCenter.y - 24 * s,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 20,
              life: 0.65 + Math.random() * 0.35,
              maxLife: 1.0,
              color: i % 2 === 0 ? palette.sparkleColor : '#ffeaa7',
              size: 2.3 + Math.random() * 1.8
            });
          }
          addFloatingText(manorCenter.x, manorCenter.y - 64 * s, `${palette.name} Manor!`, '#ffeaa7');
        }
        updateUI();
        saveGame();
        return;
      }

      if (state.manorColor === colorId) return;
      state.manorColor = colorId;
      sfx.collect();
      updateUI();
      saveGame();
    });
  });

  function ensureCurrentManorOfferings(nowMs: number = Date.now()): number {
    const todayKey = getLocalDateKey(nowMs);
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
        ? 'All 3 daily offerings completed! Return tomorrow for more Magic Bones.'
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

  document.getElementById('btnExpandPark')?.addEventListener('click', () => {
    initAudio();
    if (state.parkExpanded) return;
    if (state.bones < PARK_EXPANSION_BONE_COST || state.magicBones < PARK_EXPANSION_MAGIC_COST) {
      sfx.thud();
      return;
    }

    spendRegularBones(PARK_EXPANSION_BONE_COST);
    state.magicBones = Math.max(0, state.magicBones - PARK_EXPANSION_MAGIC_COST);
    state.parkExpanded = true;

    cancelDecorPlacement();
    stopSingleClearMode();
    stopTilePaintMode();
    rebuildTileDetails();
    invalidateNavCache();
    resize(true);

    const gridSize = getGridSize();
    const center = gridToScreen(gridSize / 2, gridSize / 2);
    addFloatingText(center.x, center.y - 26, '8×8 Park & +2 Pup Slots!', '#ffeaa7');
    particles.push({
      x: center.x,
      y: center.y,
      vx: 0,
      vy: 0,
      life: 0.9,
      maxLife: 0.9,
      color: '#ffd700',
      size: 6,
      isRing: true
    });
    for (let i = 0; i < gridSize; i++) {
      tileRipples.push({ gx: gridSize - 1, gy: i, age: 0, duration: 0.65, color: '#ffeaa7' });
      if (i < gridSize - 1) {
        tileRipples.push({ gx: i, gy: gridSize - 1, age: 0, duration: 0.65, color: '#55efc4' });
      }
    }

    sfx.upgrade();
    closeMenu();
    updateUI();
    saveGame();
  });

  const clearDecorConfirmModal = document.getElementById('clearDecorConfirmModal');
  function syncClearDecorModalButtons(): void {
    const decorCount = state.placedDecorations.length;
    const singleBtn = document.getElementById('btnStartSingleClear') as HTMLButtonElement | null;
    const allBtn = document.getElementById('btnConfirmClearDecor') as HTMLButtonElement | null;
    if (singleBtn) {
      singleBtn.disabled = decorCount === 0;
    }
    if (allBtn) {
      allBtn.disabled = decorCount === 0;
    }
  }

  document.getElementById('btnClearDecor')?.addEventListener('click', () => {
    initAudio();
    syncClearDecorModalButtons();
    if (clearDecorConfirmModal) clearDecorConfirmModal.style.display = 'flex';
  });

  document.getElementById('btnStartSingleClear')?.addEventListener('click', () => {
    initAudio();
    if (clearDecorConfirmModal) clearDecorConfirmModal.style.display = 'none';
    startSingleClearMode();
  });

  document.getElementById('btnCancelClearDecor')?.addEventListener('click', () => {
    initAudio();
    if (clearDecorConfirmModal) clearDecorConfirmModal.style.display = 'none';
  });

  function showLandmarkToggleNote(message: string | null): void {
    const noteEl = document.getElementById('landmarkToggleNote');
    if (!noteEl) return;
    if (!message) {
      noteEl.textContent = '';
      noteEl.style.display = 'none';
      return;
    }
    noteEl.textContent = message;
    noteEl.style.display = 'block';
  }

  document.getElementById('btnToggleStarterTree')?.addEventListener('click', () => {
    initAudio();
    const sp = state.starterProps || createDefaultStarterProps();
    state.starterProps = sp;
    if (sp.showTree) {
      sp.showTree = false;
      invalidateNavCache();
      showLandmarkToggleNote(null);
      sfx.collect();
      updateUI();
      saveGame();
      return;
    }
    const occupied = getOccupiedTileMap();
    const starterTreeKey = `${STARTER_TREE_TILE.gx},${STARTER_TREE_TILE.gy}`;
    if (occupied.has(starterTreeKey)) {
      sfx.thud();
      showLandmarkToggleNote('Clear the placed decor on the Starter Tree tile before restoring it.');
      return;
    }
    if (state.tileMap[starterTreeKey] === 'water') {
      sfx.thud();
      showLandmarkToggleNote('Paint the water tile back to grass before restoring the Starter Tree.');
      return;
    }
    sp.showTree = true;
    invalidateNavCache();
    nudgeEntitiesOutsideObstacles();
    showLandmarkToggleNote(null);
    sfx.gather();
    updateUI();
    saveGame();
  });

  document.getElementById('btnToggleStarterSign')?.addEventListener('click', () => {
    initAudio();
    const sp = state.starterProps || createDefaultStarterProps();
    state.starterProps = sp;
    if (sp.showSign !== false) {
      sp.showSign = false;
      invalidateNavCache();
      showLandmarkToggleNote(null);
      sfx.collect();
      updateUI();
      saveGame();
      return;
    }
    const occupied = getOccupiedTileMap();
    const signTile = getParkSignTile();
    const starterSignKey = `${signTile.gx},${signTile.gy}`;
    if (occupied.has(starterSignKey)) {
      sfx.thud();
      showLandmarkToggleNote('That tile is occupied — clear it or tap Move Park Sign to pick an open tile.');
      return;
    }
    if (state.tileMap[starterSignKey] === 'water') {
      sfx.thud();
      showLandmarkToggleNote('That tile is water — paint it back to grass or tap Move Park Sign to pick an open tile.');
      return;
    }
    sp.showSign = true;
    parkSignBounce = 0.85;
    invalidateNavCache();
    nudgeEntitiesOutsideObstacles();
    showLandmarkToggleNote(null);
    sfx.gather();
    updateUI();
    saveGame();
  });

  document.getElementById('btnMoveStarterSign')?.addEventListener('click', () => {
    initAudio();
    showLandmarkToggleNote(null);
    startParkSignMove();
  });

  mushrooms.forEach((m, idx) => {
    document.getElementById(`btnToggleMushroom${idx}`)?.addEventListener('click', () => {
      initAudio();
      const sp = state.starterProps || createDefaultStarterProps();
      state.starterProps = sp;
      const currentlyShown = sp.showMushrooms[idx] !== false;
      if (currentlyShown) {
        sp.showMushrooms[idx] = false;
        invalidateNavCache();
        showLandmarkToggleNote(null);
        sfx.collect();
        updateUI();
        saveGame();
        return;
      }
      const occupied = getOccupiedTileMap();
      const mKey = `${m.gx},${m.gy}`;
      if (occupied.has(mKey)) {
        sfx.thud();
        showLandmarkToggleNote(`Clear the placed decor on the ${m.label} tile before restoring them.`);
        return;
      }
      if (state.tileMap[mKey] === 'water') {
        sfx.thud();
        showLandmarkToggleNote(`Paint the water tile back to grass before restoring the ${m.label}.`);
        return;
      }
      sp.showMushrooms[idx] = true;
      invalidateNavCache();
      nudgeEntitiesOutsideObstacles();
      showLandmarkToggleNote(null);
      sfx.gather();
      updateUI();
      saveGame();
    });
  });

  document.getElementById('btnConfirmClearDecor')?.addEventListener('click', () => {
    initAudio();
    state.placedDecorations = [];
    invalidateNavCache();
    dogs.forEach(d => {
      d.cancelSlide();
      d.cancelDrink();
      d.clearNavPath();
    });
    showLandmarkToggleNote(null);
    state.packHappiness = Math.max(getCozyFloor(), Math.min(getPackHappinessCap(), state.packHappiness || getCozyFloor()));
    sfx.thud();
    if (clearDecorConfirmModal) clearDecorConfirmModal.style.display = 'none';
    updateUI();
    saveGame();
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

  function syncAudioContextState(): void {
    audioEngine.syncState();
  }

  document.getElementById('btnQuickMute')?.addEventListener('click', () => {
    masterMuted = !masterMuted;
    syncAudioContextState();
    if (!masterMuted && state.soundEnabled) {
      sfx.uiClick();
    }
    updateUI();
  });

  document.getElementById('btnToggleSound')?.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    if (state.soundEnabled) {
      masterMuted = false;
      syncAudioContextState();
      sfx.uiClick();
    } else {
      syncAudioContextState();
    }
    updateUI();
    saveGame();
  });

  document.getElementById('btnToggleAmbient')?.addEventListener('click', () => {
    state.ambientEnabled = !state.ambientEnabled;
    if (state.ambientEnabled) {
      masterMuted = false;
      syncAudioContextState();
      setTimeout(() => audioEngine.playAmbientPreview(), 60);
    } else {
      syncAudioContextState();
      sfx.uiClick();
    }
    updateUI();
    saveGame();
  });

  document.getElementById('btnToggleNameTags')?.addEventListener('click', () => {
    initAudio();
    state.showNameTags = !state.showNameTags;
    sfx.uiClick();
    updateUI();
    saveGame();
  });

  function normalizeTextScale(raw: unknown): 1 | 1.15 | 1.3 {
    const num = typeof raw === 'number' ? raw : Number(raw);
    if (num >= 1.25) return 1.3;
    if (num >= 1.1) return 1.15;
    return 1;
  }

  function syncTextScaleButtons(scale: 1 | 1.15 | 1.3): void {
    document.querySelectorAll<HTMLButtonElement>('.text-scale-btn[data-text-scale]').forEach(btn => {
      const btnScale = normalizeTextScale(btn.dataset.textScale);
      const isActive = btnScale === scale;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function applyTextScale(raw: unknown): 1 | 1.15 | 1.3 {
    const scale = normalizeTextScale(raw);
    document.documentElement.style.setProperty('--text-scale', String(scale));
    try {
      localStorage.setItem('pupperpark_text_scale', String(scale));
    } catch {
      // ignore storage quota / private mode failures
    }
    syncTextScaleButtons(scale);
    return scale;
  }

  // Restore saved accessibility text scale immediately on boot before save hydration finishes
  try {
    const storedScale = localStorage.getItem('pupperpark_text_scale');
    if (storedScale !== null) {
      state.textScale = applyTextScale(storedScale);
    } else {
      applyTextScale(state.textScale);
    }
  } catch {
    applyTextScale(state.textScale);
  }

  document.querySelectorAll<HTMLButtonElement>('.text-scale-btn[data-text-scale]').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      state.textScale = applyTextScale(btn.dataset.textScale);
      sfx.uiClick();
      updateUI();
      saveGame();
    });
  });

  interface StarterChoiceOption {
    breed: string;
    tier: BreedTier;
    name: string;
    isShiny: boolean;
    shinyColor: string | null;
  }

  const introModal = document.getElementById('introModal');
  const helpModal = document.getElementById('helpModal');
  const introStepName = document.getElementById('introStepName');
  const introStepWelcome = document.getElementById('introStepWelcome');
  const introStepStarter = document.getElementById('introStepStarter');
  const introWelcomeHeading = document.getElementById('introWelcomeHeading');
  const introParkNameInput = document.getElementById('introParkNameInput') as HTMLInputElement | null;
  const introStarterSubtitle = document.getElementById('introStarterSubtitle');
  const introStarterGrid = document.getElementById('introStarterGrid');
  const btnIntroNameNext = document.getElementById('btnIntroNameNext') as HTMLButtonElement | null;
  const btnIntroWelcomeBack = document.getElementById('btnIntroWelcomeBack') as HTMLButtonElement | null;
  const btnIntroNextStep = document.getElementById('btnIntroNextStep') as HTMLButtonElement | null;
  const btnIntroBackStep = document.getElementById('btnIntroBackStep') as HTMLButtonElement | null;
  const btnConfirmStarter = document.getElementById('btnConfirmStarter') as HTMLButtonElement | null;
  const settingsParkNameInput = document.getElementById('settingsParkNameInput') as HTMLInputElement | null;

  let pendingStarterChoices: StarterChoiceOption[] = [];
  let selectedStarterIdx: number | null = null;
  let currentIntroStep: 1 | 2 | 3 = 1;

  function sanitizeParkName(raw: string): string {
    const cleaned = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 24);
    return cleaned || 'PupperPark';
  }

  function getActiveParkName(): string {
    return sanitizeParkName(state.parkName);
  }

  function rollStarterChoices(): StarterChoiceOption[] {
    const eligibleBreeds = BREED_LIST.filter(b => b.tier === 'small' || b.tier === 'working');
    const shuffled = [...eligibleBreeds];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    const pickedBreeds = shuffled.slice(0, 3);
    const nameBag = buildShuffledNamePool(new Set(['biscuit']));
    return pickedBreeds.map(breed => {
      const shinyRoll = rollStarterShiny();
      const pupName = breed.key === 'aussie'
        ? 'Biscuit'
        : (nameBag.pop() || breed.shortLabel || 'Scout');
      return {
        breed: breed.key,
        tier: breed.tier,
        name: pupName,
        isShiny: shinyRoll.isShiny,
        shinyColor: shinyRoll.shinyColor
      };
    });
  }

  function updateStarterConfirmButton(): void {
    if (!btnConfirmStarter) return;
    if (selectedStarterIdx === null || !pendingStarterChoices[selectedStarterIdx]) {
      btnConfirmStarter.disabled = true;
      btnConfirmStarter.textContent = 'Select a Pup to Begin';
      return;
    }
    const choice = pendingStarterChoices[selectedStarterIdx];
    btnConfirmStarter.disabled = false;
    btnConfirmStarter.textContent = `Start with ${choice.name} →`;
  }

  function syncStarterSelectionUI(): void {
    if (!introStarterGrid) return;
    const cards = introStarterGrid.querySelectorAll<HTMLButtonElement>('.intro-starter-card');
    cards.forEach((card, idx) => {
      const isSelected = selectedStarterIdx === idx;
      card.classList.toggle('is-selected', isSelected);
      card.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    });
    updateStarterConfirmButton();
  }

  function renderStarterChoices(): void {
    if (!introStarterGrid) return;
    const parkLabel = sanitizeParkName(introParkNameInput?.value || state.parkName);
    if (introStarterSubtitle) {
      introStarterSubtitle.textContent =
        `Three pups from the Companions & Field categories trotted up to ${parkLabel}! Pick your first companion to begin.`;
    }
    introStarterGrid.replaceChildren();
    pendingStarterChoices.forEach((choice, idx) => {
      const breedDef = BREED_BY_KEY[choice.breed];
      if (!breedDef) return;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'intro-starter-card';
      if (choice.isShiny) card.classList.add('is-shiny');
      if (selectedStarterIdx === idx) card.classList.add('is-selected');
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', selectedStarterIdx === idx ? 'true' : 'false');

      const portraitWrap = document.createElement('div');
      portraitWrap.className = `intro-starter-portrait tier-${choice.tier}`;
      const img = document.createElement('img');
      img.src = getDogPortraitDataUrl(choice.breed, choice.tier, choice.isShiny, choice.shinyColor);
      img.alt = choice.isShiny ? `Shiny ${breedDef.name}` : breedDef.name;
      portraitWrap.appendChild(img);

      const meta = document.createElement('div');
      meta.className = 'intro-starter-meta';

      const nameEl = document.createElement('div');
      nameEl.className = 'intro-starter-name';
      nameEl.textContent = choice.name;

      const breedEl = document.createElement('div');
      breedEl.className = 'intro-starter-breed';
      breedEl.textContent = breedDef.name;

      const badgesEl = document.createElement('div');
      badgesEl.className = 'intro-starter-badges';

      const tierEl = document.createElement('span');
      tierEl.className = `intro-starter-tier tier-${choice.tier}`;
      tierEl.textContent = choice.tier === 'small' ? 'Companions' : 'Field';
      badgesEl.appendChild(tierEl);

      if (choice.isShiny) {
        const shinyTag = document.createElement('span');
        shinyTag.className = 'intro-shiny-badge';
        shinyTag.textContent = '★ SHINY';
        badgesEl.appendChild(shinyTag);
      }

      const roleEl = document.createElement('p');
      roleEl.className = 'intro-starter-role';
      roleEl.textContent = breedDef.role;

      meta.append(nameEl, breedEl, badgesEl, roleEl);
      card.append(portraitWrap, meta);

      card.addEventListener('click', () => {
        initAudio();
        sfx.uiClick();
        selectedStarterIdx = idx;
        syncStarterSelectionUI();
      });

      introStarterGrid.appendChild(card);
    });
    updateStarterConfirmButton();
  }

  function showIntroStep(step: 1 | 2 | 3): void {
    if (step !== 1 && introParkNameInput && document.activeElement === introParkNameInput) {
      introParkNameInput.blur();
    }
    if (step !== 1) {
      window.scrollTo(0, 0);
    }
    currentIntroStep = step;
    if (introStepName) introStepName.style.display = step === 1 ? 'flex' : 'none';
    if (introStepWelcome) introStepWelcome.style.display = step === 2 ? 'flex' : 'none';
    if (introStepStarter) introStepStarter.style.display = step === 3 ? 'flex' : 'none';
    if (step === 2 && introWelcomeHeading) {
      const parkLabel = sanitizeParkName(introParkNameInput?.value || state.parkName);
      introWelcomeHeading.textContent = `Welcome to ${parkLabel}!`;
    }
    if (step === 3) {
      if (pendingStarterChoices.length !== 3) {
        pendingStarterChoices = rollStarterChoices();
      }
      renderStarterChoices();
    }
  }

  function openHelpModal(): void {
    initAudio();
    if (helpModal) helpModal.style.display = 'flex';
  }
  function closeHelpModal(): void {
    if (helpModal) helpModal.style.display = 'none';
    flushPendingArrivalBanner(240);
  }
  function openIntroModal(): void {
    if (helpModal) helpModal.style.display = 'none';
    pendingStarterChoices = rollStarterChoices();
    selectedStarterIdx = null;
    if (introParkNameInput) {
      introParkNameInput.value = state.parkName && state.parkName !== 'PupperPark' ? state.parkName : '';
    }
    showIntroStep(1);
    if (introModal) introModal.style.display = 'flex';
  }

  function commitIntroSelectionAndOpenGuide(openGuideAfter = true): void {
    if (!introModal || introModal.style.display === 'none') return;
    if (introParkNameInput && document.activeElement === introParkNameInput) {
      introParkNameInput.blur();
    }
    window.scrollTo(0, 0);
    const chosenParkName = sanitizeParkName(introParkNameInput?.value || state.parkName);
    state.parkName = chosenParkName;
    if (chosenParkName.toLowerCase() !== 'pupperpark') {
      state.everNamedPark = true;
    }

    if (state.roster.length === 0) {
      if (pendingStarterChoices.length === 0) {
        pendingStarterChoices = rollStarterChoices();
      }
      const chosen =
        selectedStarterIdx !== null && pendingStarterChoices[selectedStarterIdx]
          ? pendingStarterChoices[selectedStarterIdx]
          : pendingStarterChoices[0];
      const starterEntry = createRosterEntry(chosen.breed, chosen.isShiny, chosen.shinyColor, chosen.name);
      state.roster = [starterEntry];
      state.starterBreed = chosen.breed;
      state.starterWasShiny = Boolean(chosen.isShiny);
      state.uniqueBreedsOwned = [chosen.breed];
      state.everRecruitedFieldBreed = false;
      state.everRecruitedShiny = false;
      state.totalShiniesFound = chosen.isShiny ? 1 : 0;
      state.namePool = buildShuffledNamePool(new Set([chosen.name.trim().toLowerCase(), 'biscuit']));
      state.nextNameIndex = 1;
      syncBreedCountsFromRoster();
      rebuildCanvasDogsFromRoster();
      if (chosen.isShiny) {
        sfx.shiny();
      } else {
        sfx.collect();
      }
    }

    state.hasSeenIntro = true;
    introModal.style.display = 'none';
    pendingStarterChoices = [];
    selectedStarterIdx = null;
    updateUI();
    renderRosterTab();
    refreshGoalBadges();
    saveGameAt(Date.now());
    if (openGuideAfter) {
      pendingParkArrivalBanner = true;
      openHelpModal();
    } else {
      scheduleParkArrivalBanner(360);
    }
  }

  btnIntroNameNext?.addEventListener('click', () => {
    initAudio();
    sfx.uiClick();
    showIntroStep(2);
  });

  introParkNameInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      initAudio();
      sfx.uiClick();
      showIntroStep(2);
    }
  });

  introParkNameInput?.addEventListener('blur', () => {
    window.scrollTo(0, 0);
  });

  btnIntroWelcomeBack?.addEventListener('click', () => {
    initAudio();
    sfx.uiClick();
    showIntroStep(1);
  });

  btnIntroNextStep?.addEventListener('click', () => {
    initAudio();
    sfx.uiClick();
    showIntroStep(3);
  });

  btnIntroBackStep?.addEventListener('click', () => {
    initAudio();
    sfx.uiClick();
    showIntroStep(2);
  });

  btnConfirmStarter?.addEventListener('click', () => {
    if (selectedStarterIdx === null) return;
    initAudio();
    commitIntroSelectionAndOpenGuide(true);
  });

  let isEditingSettingsParkName = false;
  let lastSavedSettingsParkNameAt = 0;

  const recoverViewportAfterParkNameInput = (): void => {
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

  const saveSettingsParkName = (options?: { announce?: boolean; blurInput?: boolean }): void => {
    if (!settingsParkNameInput) return;
    const now = Date.now();
    const nextName = sanitizeParkName(settingsParkNameInput.value);
    const prevName = getActiveParkName();
    const changed = nextName !== prevName;
    const shouldAnnounce = options?.announce !== false;
    const shouldBlur = options?.blurInput !== false;

    isEditingSettingsParkName = false;
    state.parkName = nextName;
    if (state.parkName.toLowerCase() !== 'pupperpark') {
      state.everNamedPark = true;
    }
    settingsParkNameInput.value = state.parkName;
    if (shouldBlur && document.activeElement === settingsParkNameInput) {
      settingsParkNameInput.blur();
    }
    recoverViewportAfterParkNameInput();

    if (changed || (shouldAnnounce && now - lastSavedSettingsParkNameAt > 350)) {
      lastSavedSettingsParkNameAt = now;
      initAudio();
      sfx.uiClick();
      updateUI();
      refreshGoalBadges();
      saveGame();
      if (shouldAnnounce) {
        showParkArrivalBanner(true);
      }
    }
  };

  const btnSaveParkName = document.getElementById('btnSaveParkName');
  btnSaveParkName?.addEventListener('pointerdown', (e: PointerEvent) => {
    // Prevent mobile blur/keyboard-dismiss layout shift from swallowing the Save tap
    if (document.activeElement === settingsParkNameInput) {
      e.preventDefault();
    }
  });
  btnSaveParkName?.addEventListener('click', () => {
    saveSettingsParkName({ announce: true, blurInput: true });
  });
  settingsParkNameInput?.addEventListener('focus', () => {
    isEditingSettingsParkName = true;
    window.setTimeout(() => {
      settingsParkNameInput.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 120);
  });
  settingsParkNameInput?.addEventListener('input', () => {
    isEditingSettingsParkName = true;
  });
  settingsParkNameInput?.addEventListener('change', () => {
    saveSettingsParkName({ announce: true, blurInput: false });
  });
  settingsParkNameInput?.addEventListener('blur', () => {
    const draft = sanitizeParkName(settingsParkNameInput.value);
    const current = getActiveParkName();
    if (draft !== current) {
      saveSettingsParkName({ announce: true, blurInput: false });
    } else {
      isEditingSettingsParkName = false;
      settingsParkNameInput.value = current;
      recoverViewportAfterParkNameInput();
    }
  });
  settingsParkNameInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveSettingsParkName({ announce: true, blurInput: true });
    }
  });

  document.getElementById('btnQuickHelp')?.addEventListener('click', openHelpModal);
  document.getElementById('btnOpenHelp')?.addEventListener('click', openHelpModal);
  bindReliableCloseButton(document.getElementById('btnCloseHelp'), closeHelpModal);
  document.getElementById('btnConfirmHelp')?.addEventListener('click', closeHelpModal);
  helpModal?.addEventListener('click', (e) => {
    if (e.target === helpModal) closeHelpModal();
  });

  const resetConfirmModal = document.getElementById('resetConfirmModal');
  document.getElementById('btnResetProgress')?.addEventListener('click', () => {
    initAudio();
    if (resetConfirmModal) resetConfirmModal.style.display = 'flex';
  });

  document.getElementById('btnCancelReset')?.addEventListener('click', () => {
    initAudio();
    if (resetConfirmModal) resetConfirmModal.style.display = 'none';
  });

  function performReset(startingBones = 0, startingMagicBones = 0, showIntroOnReset = false): void {
    initAudio();
    localStorage.removeItem('pupperpark_save');
    pendingRetireDogId = null;
    pendingRerollDogId = null;
    closeDogManageModal();
    queuedAwayProgress = null;
    activeOfflineModalSummary = null;
    cameraAngle = 0;
    cameraVelocity = 0;
    userZoom = 1;
    const starterShinyRoll = showIntroOnReset ? { isShiny: false, shinyColor: null } : rollStarterShiny();
    const resetNow = Date.now();
    hasSettledInitialReturn = true;
    loadedFromExistingSave = true;
    lastReturnHandledAt = resetNow;
    const clampedBones = Math.max(0, Math.min(MAX_BONES, Math.floor(startingBones)));
    const clampedMagic = Math.max(0, Math.floor(startingMagicBones));

    cancelDecorPlacement();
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
      perks: [],
      decorInventory: createEmptyDecorInventory(),
      placedDecorations: [],
      starterProps: createDefaultStarterProps(),
      selectedMushroomColor: 'lavender',
      isPlacingDecor: false,
      isMovingParkSign: false,
      activeDecorType: null,
      isClearingDecor: false,
      unlockedTiles: createDefaultUnlockedTiles(),
      tileMap: {},
      parkExpanded: false,
      unlockedManorColors: createDefaultUnlockedManorColors(),
      manorColor: 'classic',
      doghouseChristmasLightsUnlocked: false,
      doghouseChristmasLightsOn: false,
      manorOfferingsDateKey: getLocalDateKey(resetNow),
      manorOfferingsUsed: 0,
      isPaintingTiles: false,
      activeTileBrush: 'grass',
      showNameTags: true,
      soundEnabled: state.soundEnabled,
      ambientEnabled: state.ambientEnabled,
      textScale: normalizeTextScale(state.textScale),
      hasSeenHint: clampedBones > 0 || clampedMagic > 0,
      hasSeenIntro: !showIntroOnReset && (clampedBones > 0 || clampedMagic > 0),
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
    if (retireConfirmModal) retireConfirmModal.style.display = 'none';
    if (rerollModal) rerollModal.style.display = 'none';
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
    stopSingleClearMode();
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
    const preview = getPrestigePreview(state);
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
    setEl('btnConfirmPrestigeLabel', `Prestige to ★ ${preview.nextLevel} (+${totalPct}%)`);

    const shinyHeading = document.getElementById('prestigeShinyHeading');
    const shinyList = document.getElementById('prestigeShinyList');
    if (shinyHeading) {
      shinyHeading.textContent = preview.shinyDogsToKeep.length > 0
        ? `Shiny Dogs Carrying Over at Level 1 (${preview.shinyDogsToKeep.length})`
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
    if (!canPrestigePark(state).canPrestige) {
      sfx.thud();
      return;
    }
    renderPrestigeModal();
    const modal = document.getElementById('prestigeModal');
    if (modal) modal.style.display = 'flex';
  }

  function executeParkPrestige(): void {
    initAudio();
    if (!canPrestigePark(state).canPrestige) {
      sfx.thud();
      return;
    }
    const now = Date.now();
    cancelDecorPlacement();
    stopTilePaintMode();
    stopSingleClearMode();
    closePrestigeModal();
    closeManorOfferingModal();
    closeDogManageModal();
    closeTreasureInspector();
    stopDraftTreasureAnimations();

    pendingRetireDogId = null;
    pendingRerollDogId = null;
    queuedAwayProgress = null;
    activeOfflineModalSummary = null;
    cameraAngle = 0;
    cameraVelocity = 0;
    userZoom = 1;
    lastReturnHandledAt = now;

    const buildDefaultCostsMap = (): Record<string, number> => {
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
    };

    state = buildPrestigedState<GameState, RosterEntry>({
      nowMs: now,
      todayDateKey: getLocalDateKey(now),
      baseDigPower: BASE_DIG_POWER,
      baseSpeedMultiplier: BASE_SPEED_MULTIPLIER,
      baseIdleMultiplier: BASE_IDLE_MULTIPLIER,
      baseMagicChance: BASE_MAGIC_CHANCE,
      baseHappinessFloor: HAPPINESS_BASE_FLOOR,
      createStarterPup: () => {
        const starterShinyRoll = rollStarterShiny();
        return createRosterEntry('aussie', starterShinyRoll.isShiny, starterShinyRoll.shinyColor, 'Biscuit');
      },
      createEmptyDecorInventory: () => createEmptyDecorInventory(),
      createInitialDogCounts: () => createInitialDogCounts(),
      createDefaultStarterProps: () => createDefaultStarterProps(),
      createDefaultCosts: buildDefaultCostsMap,
      rebuildNamePool: usedNames => buildShuffledNamePool(usedNames),
      prevState: state
    });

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

    closeMenu();
    sfx.shiny();
    for (let i = 0; i < 32; i++) {
      const ang = (Math.PI * 2 * i) / 32 + Math.random() * 0.15;
      const spd = 48 + Math.random() * 95;
      particles.push({
        x: viewportW * 0.5,
        y: viewportH * 0.44,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        life: 0.9 + Math.random() * 0.45,
        maxLife: 1.35,
        color: i % 3 === 0 ? '#ffeaa7' : (i % 3 === 1 ? '#fdcb6e' : '#55efc4'),
        size: 3.2 + Math.random() * 2.4
      });
    }
    addFloatingText(
      viewportW * 0.5,
      viewportH * 0.36,
      `Park Prestiged! ★ ${state.prestigeLevel}`,
      '#ffeaa7',
      'center'
    );
    addFloatingText(
      viewportW * 0.5,
      viewportH * 0.42,
      `Star Park Active! (${getPrestigeBoneMult(getCurrentPrestigeBonus()).toFixed(2)}×)`,
      '#55efc4',
      'center'
    );

    updateUI();
    renderRosterTab();
    saveGameAt(now);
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
      currentOfflineRate
    };
    const report = buildPackSynergyReport(state.roster || [], ctx);

    if (subEl) {
      const moodLabel = isMaxHappiness ? '100% Max Happiness' : `${moodInfo.name} (${moodInfo.roundedPct}%)`;
      const treatLabel = anyTreatActive ? 'Treats Active' : 'No Treats';
      subEl.textContent = `${state.roster.length} Pup${state.roster.length === 1 ? '' : 's'} • ${formatWeatherLabel(weather.id)} • ${moodLabel} • ${treatLabel}`;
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
      : '<div class="pack-aura-empty">No Pack Auras active yet — recruit pups with Pack Aura traits to build team synergies!</div>';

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

  document.getElementById('btnConfirmReset')?.addEventListener('click', () => {
    performReset(0, 0, true);
  });

  const devTestStatusEl = document.getElementById('devTestStatus');
  let devTestStatusTimer: number | null = null;
  document.getElementById('btnDevTestGrant')?.addEventListener('click', () => {
    initAudio();
    const grantBones = 10000000;
    const grantMagic = 50000;
    const currentBoneCap = getCurrentBoneCap();
    const prevBones = state.bones;
    state.bones = Math.min(currentBoneCap, state.bones + grantBones);
    const addedBones = Math.max(0, state.bones - prevBones);
    state.magicBones += grantMagic;
    state.lifetimeBones += addedBones + grantMagic;
    state.lifetimeMagicBones += grantMagic;
    state.runBonesEarned = Math.max(0, Number(state.runBonesEarned) || 0) + addedBones;
    if (state.bones >= currentBoneCap) {
      state.runBoneCapReached = true;
    }
    sfx.magicCollect();
    updateUI();
    saveGameAt(Date.now());
    if (devTestStatusEl) {
      devTestStatusEl.textContent = `Added +${grantBones.toLocaleString()} Bones & +${grantMagic.toLocaleString()} Magic Bones!`;
      devTestStatusEl.classList.remove('is-error');
      devTestStatusEl.style.display = 'block';
      if (devTestStatusTimer !== null) window.clearTimeout(devTestStatusTimer);
      devTestStatusTimer = window.setTimeout(() => {
        if (devTestStatusEl) devTestStatusEl.style.display = 'none';
      }, 3000);
    }
  });

  const saveBackupStatusEl = document.getElementById('saveBackupStatus');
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

  function exportSaveToFile(): void {
    initAudio();
    const exportNow = Date.now();
    saveGameAt(exportNow);
    const payload = {
      app: 'PupperPark',
      formatVersion: 1,
      exportedAt: exportNow,
      save: state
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
      showSaveBackupStatus(`Save exported! (${state.roster.length} pups, ${Math.floor(state.bones).toLocaleString()} Bones)`);
    } catch {
      sfx.thud();
      showSaveBackupStatus('Could not export save file on this device.', true);
    }
  }

  function importSaveFromJsonText(rawText: string): void {
    let parsedRoot: unknown;
    try {
      parsedRoot = JSON.parse(rawText);
    } catch {
      sfx.thud();
      showSaveBackupStatus('Invalid file — please choose a valid PupperPark .json backup.', true);
      return;
    }

    if (!parsedRoot || typeof parsedRoot !== 'object' || Array.isArray(parsedRoot)) {
      sfx.thud();
      showSaveBackupStatus('Invalid save structure — file is not a PupperPark backup.', true);
      return;
    }

    const rootObj = parsedRoot as Record<string, unknown>;
    const candidate = (rootObj.app === 'PupperPark' && rootObj.save && typeof rootObj.save === 'object' && !Array.isArray(rootObj.save))
      ? rootObj.save as Record<string, unknown>
      : rootObj;

    const looksValid =
      Array.isArray(candidate.roster) ||
      typeof candidate.bones === 'number' ||
      typeof candidate.magicBones === 'number' ||
      Array.isArray(candidate.perks);

    if (!looksValid) {
      sfx.thud();
      showSaveBackupStatus('This JSON file does not look like a PupperPark save backup.', true);
      return;
    }

    const importNow = Date.now();
    const sanitizedImport: Record<string, unknown> = {
      ...candidate,
      lastSaveTime: importNow,
      isDraftingPerk: false,
      isPlacingDecor: false,
      isMovingParkSign: false,
      activeDecorType: null,
      isClearingDecor: false,
      isPaintingTiles: false
    };

    try {
      // Reset live state cleanly first so no fields from the previous park leak into the import
      performReset(0, 0);
      localStorage.setItem('pupperpark_save', JSON.stringify(sanitizedImport));
      loadGame();
      invalidateNavCache();
      renderDogsShop();
      renderRosterTab();
      renderTreasuresTab();
      renderGoalsTab();
      updateUI();
      saveGameAt(importNow);
      sfx.shiny();
      showSaveBackupStatus(
        `Save imported! Restored ${state.roster.length} pups, ${Math.floor(state.bones).toLocaleString()} Bones & ${Math.floor(state.magicBones).toLocaleString()} Magic.`
      );
    } catch {
      sfx.thud();
      showSaveBackupStatus('Failed to load imported save file.', true);
    }
  }

  document.getElementById('btnExportSave')?.addEventListener('click', exportSaveToFile);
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
    originY = visibleHeight / 2 + 8;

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

  function gridToScreen(gx: number, gy: number): { x: number; y: number } {
    const gridSize = getGridSize();
    const cx = gridSize / 2;
    const cy = gridSize / 2;

    const relX = gx - cx;
    const relY = gy - cy;

    const cosA = Math.cos(cameraAngle);
    const sinA = Math.sin(cameraAngle);
    const rotX = relX * cosA - relY * sinA;
    const rotY = relX * sinA + relY * cosA;

    const tw = getTileW();
    const th = getTileH();

    return {
      x: originX + (rotX - rotY) * (tw / 2),
      y: originY + (rotX + rotY) * (th / 2)
    };
  }

  function getGridVectorScreenX(dgx: number, dgy: number): number {
    const cosA = Math.cos(cameraAngle);
    const sinA = Math.sin(cameraAngle);
    const rotX = dgx * cosA - dgy * sinA;
    const rotY = dgx * sinA + dgy * cosA;
    return rotX - rotY;
  }

  function getGridVectorScreenY(dgx: number, dgy: number): number {
    const cosA = Math.cos(cameraAngle);
    const sinA = Math.sin(cameraAngle);
    const rotX = dgx * cosA - dgy * sinA;
    const rotY = dgx * sinA + dgy * cosA;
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
    if (!lastWhistleActionAt) return 0;
    return Math.max(0, WHISTLE_COOLDOWN_MS - (nowMs - lastWhistleActionAt));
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
    if (!state.isClearingDecor && !state.isPlacingDecor && !state.isMovingParkSign && !state.isPaintingTiles) {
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
      const dAngle = clampedDeltaX * 0.0075;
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

      if (state.isMovingParkSign) {
        if (
          gridPos.gx >= 0 && gridPos.gx < gridSize &&
          gridPos.gy >= 0 && gridPos.gy < gridSize
        ) {
          const tx = clampTileIndex(gridPos.gx);
          const ty = clampTileIndex(gridPos.gy);
          const tileKey = `${tx},${ty}`;
          const occupied = getOccupiedTileMap();
          const occLabel = occupied.get(tileKey);
          const bannerText = document.getElementById('placementBannerText');
          if (occLabel && occLabel !== 'Park Sign') {
            tileRipples.push({ gx: tx, gy: ty, age: 0, duration: 0.45, color: '#ff7675' });
            if (bannerText) bannerText.textContent = 'That tile is occupied — tap an open tile!';
            sfx.thud();
            return;
          }
          if (state.tileMap[tileKey] === 'water') {
            tileRipples.push({ gx: tx, gy: ty, age: 0, duration: 0.45, color: '#ff7675' });
            if (bannerText) bannerText.textContent = "Can't place the Park Sign on water — pick a dry tile!";
            sfx.thud();
            return;
          }
          const spMove = state.starterProps || createDefaultStarterProps();
          state.starterProps = spMove;
          spMove.signGx = tx;
          spMove.signGy = ty;
          spMove.showSign = true;
          parkSignBounce = 1.0;
          invalidateNavCache();
          dogs.forEach(d => {
            if (d.swimTarget && d.swimTarget.tileGx === tx && d.swimTarget.tileGy === ty) {
              d.cancelSwim();
            }
          });
          nudgeEntitiesOutsideObstacles();
          cancelDecorPlacement();
          tileRipples.push({ gx: tx, gy: ty, age: 0, duration: 0.55, color: '#ffeaa7' });
          const newSignPos = getCenteredTilePos(tx, ty);
          addFloatingText(newSignPos.x, newSignPos.y - 34 * getScale(), 'Park Sign Moved!', '#ffeaa7');
          sfx.gather();
          updateUI();
          saveGame();
        }
        return;
      }

      if (state.isPlacingDecor && state.activeDecorType) {
        if (
          gridPos.gx >= 0 && gridPos.gx < gridSize &&
          gridPos.gy >= 0 && gridPos.gy < gridSize
        ) {
          const check = resolvePlacementAnchor(state.activeDecorType, gridPos.gx, gridPos.gy);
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
            gy: check.gy
          };
          if (placedType === 'mushrooms') {
            placedEntry.color = state.selectedMushroomColor || 'lavender';
          }
          state.placedDecorations.push(placedEntry);
          invalidateNavCache();
          const placedFootprint = getDecorFootprint(placedType, check.gx, check.gy);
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
          cancelDecorPlacement();
          addPackHappiness(2.5);
          sfx.gather();
          updateUI();
          saveGame();
        }
        return;
      }

      if (state.isClearingDecor) {
        if (
          gridPos.gx >= 0 && gridPos.gx < gridSize &&
          gridPos.gy >= 0 && gridPos.gy < gridSize
        ) {
          clearSingleTileAt(clampTileIndex(gridPos.gx), clampTileIndex(gridPos.gy));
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
      const spTap = state.starterProps || createDefaultStarterProps();
      if (spTap.showSign !== false) {
        const tapSignTile = getParkSignTile();
        const signPos = getCenteredTilePos(tapSignTile.gx, tapSignTile.gy);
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

        const { magicBonus } = getPerkMultipliers();
        const decorMagic = getDecorBonuses().magicAdd;
        const weatherMagic = getCurrentWeather().magicAdd;
        const moodMagic = getPackHappinessInfo().magicAdd;
        const packMagicAura = getPackTraitBonuses().packMagicAura;
        const kongActive = state.kongTimer > 0;
        const kongTapBonusReady = kongActive && (tapNow - lastKongTapMagicAt >= KONG_TAP_MAGIC_COOLDOWN_MS);
        const manualMagicChance = Math.min(
          MAX_MAGIC_CHANCE,
          state.magicChance + magicBonus + decorMagic + weatherMagic + moodMagic + packMagicAura
        );
        const naturalMagic = Math.random() < manualMagicChance;
        const cupMult = getActiveCupMult();
        const freeSnapsMult = getActiveFreeSnapsMult();
        const tapBones = Math.max(1, Math.round(getEffectiveDigPower() * cupMult * freeSnapsMult * 10) / 10);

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

  function getAvailableSlide(excludeDog?: Dog): PlacedDecor | null {
    if (!Array.isArray(state.placedDecorations)) return null;
    const slides = state.placedDecorations.filter(d => d.type === 'slide');
    if (slides.length === 0) return null;
    for (const s of slides) {
      const busy = dogs.some(
        d => d !== excludeDog && d.slideTarget && d.slideTarget.gx === s.gx && d.slideTarget.gy === s.gy
      );
      if (!busy) return s;
    }
    return null;
  }

  interface DrinkTarget {
    kind: 'bowl' | 'fountain';
    key: string;
    gx?: number;
    gy?: number;
    waterGx: number;
    waterGy: number;
    standGx: number;
    standGy: number;
  }

  function isNearSlideZone(gx: number, gy: number): boolean {
    if (!Array.isArray(state.placedDecorations)) return false;
    return state.placedDecorations.some(d => {
      if (d.type !== 'slide') return false;
      return (
        gx >= d.gx - 0.35 &&
        gx <= d.gx + 2.45 &&
        gy >= d.gy - 0.35 &&
        gy <= d.gy + 1.45
      );
    });
  }

  const TOY_CLEAR_MARGIN = 0.72;

  function isNearWaterBowl(gx: number, gy: number, minDist = 0.78): boolean {
    const bowlPos = getWaterBowlPos();
    return Math.hypot(gx - bowlPos.gx, gy - bowlPos.gy) < minDist;
  }

  function isNearParkToy(gx: number, gy: number, minDist = TOY_CLEAR_MARGIN): boolean {
    if (state.hasTennisBall) {
      if (
        Math.hypot(gx - tennisBall.gx, gy - tennisBall.gy) < minDist ||
        (tennisBall.isRolling && Math.hypot(gx - tennisBall.targetGx, gy - tennisBall.targetGy) < minDist)
      ) {
        return true;
      }
    }
    if (state.hasFrisbee) {
      if (
        Math.hypot(gx - frisbee.gx, gy - frisbee.gy) < minDist ||
        (frisbee.isMoving && Math.hypot(gx - frisbee.targetGx, gy - frisbee.targetGy) < minDist)
      ) {
        return true;
      }
    }
    if (state.hasDuck) {
      if (
        Math.hypot(gx - duck.gx, gy - duck.gy) < minDist ||
        (duck.isMoved && Math.hypot(gx - duck.targetGx, gy - duck.targetGy) < minDist)
      ) {
        return true;
      }
    }
    return false;
  }

  function pushToyClearOfRestingDogs(gx: number, gy: number): { gx: number; gy: number } {
    const gridSize = getGridSize();
    let tx = gx;
    let ty = gy;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < dogs.length; i++) {
        const d = dogs[i];
        if (d.state !== 'SLEEP' && d.state !== 'SIT' && d.state !== 'LAY' && d.state !== 'DIG') continue;
        const minClear = getDogPersonalRadius(d.breed) + 0.36;
        const dx = tx - d.gx;
        const dy = ty - d.gy;
        const dist = Math.hypot(dx, dy);
        if (dist < minClear) {
          const ang = dist > 1e-4 ? Math.atan2(dy, dx) : (i * 1.7 + 0.4);
          const candGx = Math.max(0.55, Math.min(gridSize - 0.55, d.gx + Math.cos(ang) * (minClear + 0.08)));
          const candGy = Math.max(0.55, Math.min(gridSize - 0.55, d.gy + Math.sin(ang) * (minClear + 0.08)));
          const safe = pushOutsideAllObstacles(candGx, candGy, 0.1);
          tx = safe.gx;
          ty = safe.gy;
        }
      }
    }
    return { gx: tx, gy: ty };
  }

  interface ObstacleBounds {
    minGx: number;
    maxGx: number;
    minGy: number;
    maxGy: number;
  }

  type StaticObstacle =
    | { kind: 'box'; key: string; minGx: number; maxGx: number; minGy: number; maxGy: number }
    | { kind: 'circle'; key: string; cx: number; cy: number; r: number };

  const NAV_SUBDIV = 2;
  const NAV_CELL = 1 / NAV_SUBDIV;
  const NAV_AGENT_PAD = 0.08;
  const DOG_AVOID_RADIUS = 1.05;
  const DOG_MIN_SEPARATION = 0.62;
  const WATER_REST_MARGIN = 0.46;

  function getDogPersonalRadius(breed: string): number {
    const sizeClass = BREED_BY_KEY[breed]?.sizeClass || 'standard';
    if (sizeClass === 'toy') return 0.25;
    if (sizeClass === 'giant') return 0.37;
    return 0.31;
  }

  function isSpotCrowdedByDog(gx: number, gy: number, self: Dog, minDist = 0.56): boolean {
    for (let i = 0; i < dogs.length; i++) {
      const other = dogs[i];
      if (other === self || other.state === 'SLIDE_CLIMB' || other.state === 'SLIDE_DOWN') continue;
      if (Math.hypot(other.gx - gx, other.gy - gy) < minDist) {
        return true;
      }
    }
    return false;
  }

  function getNavSize(): number {
    return getGridSize() * NAV_SUBDIV;
  }

  let navCacheVersion = 0;
  let navCacheBuiltForVersion = -1;
  let cachedStaticObstacles: StaticObstacle[] = [];
  let cachedNavBlocked: Uint8Array = new Uint8Array(BASE_GRID_SIZE * NAV_SUBDIV * BASE_GRID_SIZE * NAV_SUBDIV);

  function invalidateNavCache(): void {
    navCacheVersion += 1;
  }

  function getDoghouseBlockedBounds(): ObstacleBounds {
    if (hasGrandDoghousePlaced()) {
      // Full 2x2 Grand Doghouse Manor footprint: tiles (0,0), (1,0), (0,1), (1,1)
      return { minGx: 0.0, maxGx: 2.04, minGy: 0.0, maxGy: 2.04 };
    }
    // Classic 1-tile doghouse footprint: tile (1,1)
    return {
      minGx: DOGHOUSE_TILE.gx - 0.04,
      maxGx: DOGHOUSE_TILE.gx + 1.04,
      minGy: DOGHOUSE_TILE.gy - 0.04,
      maxGy: DOGHOUSE_TILE.gy + 1.04
    };
  }

  function isInsideDoghouseObstacle(gx: number, gy: number): boolean {
    const b = getDoghouseBlockedBounds();
    return gx > b.minGx && gx < b.maxGx && gy > b.minGy && gy < b.maxGy;
  }

  function pushOutsideDoghouseObstacle(gx: number, gy: number): { gx: number; gy: number } {
    const gridSize = getGridSize();
    const clampedGx = Math.max(0.32, Math.min(gridSize - 0.32, gx));
    const clampedGy = Math.max(0.32, Math.min(gridSize - 0.32, gy));
    const b = getDoghouseBlockedBounds();
    if (!(clampedGx > b.minGx && clampedGx < b.maxGx && clampedGy > b.minGy && clampedGy < b.maxGy)) {
      return { gx: clampedGx, gy: clampedGy };
    }

    const candidates: Array<{ gx: number; gy: number; dist: number }> = [
      { gx: b.maxGx + 0.04, gy: clampedGy, dist: Math.abs(b.maxGx + 0.04 - clampedGx) },
      { gx: clampedGx, gy: b.maxGy + 0.04, dist: Math.abs(b.maxGy + 0.04 - clampedGy) }
    ];
    if (b.minGx >= 0.42) {
      candidates.push({ gx: b.minGx - 0.04, gy: clampedGy, dist: Math.abs(clampedGx - (b.minGx - 0.04)) });
    }
    if (b.minGy >= 0.42) {
      candidates.push({ gx: clampedGx, gy: b.minGy - 0.04, dist: Math.abs(clampedGy - (b.minGy - 0.04)) });
    }
    candidates.sort((a, c) => a.dist - c.dist);
    return {
      gx: Math.max(0.32, Math.min(gridSize - 0.32, candidates[0].gx)),
      gy: Math.max(0.32, Math.min(gridSize - 0.32, candidates[0].gy))
    };
  }

  function ensureNavCache(): void {
    if (navCacheBuiltForVersion === navCacheVersion) return;
    navCacheBuiltForVersion = navCacheVersion;

    const obstacles: StaticObstacle[] = [];
    const dh = getDoghouseBlockedBounds();
    obstacles.push({
      kind: 'box',
      key: 'doghouse',
      minGx: dh.minGx,
      maxGx: dh.maxGx,
      minGy: dh.minGy,
      maxGy: dh.maxGy
    });

    const bowlPos = getWaterBowlPos();
    obstacles.push({
      kind: 'circle',
      key: 'bowl',
      cx: bowlPos.gx,
      cy: bowlPos.gy,
      r: 0.15
    });

    const sp = state.starterProps || createDefaultStarterProps();
    if (sp.showTree !== false) {
      obstacles.push({
        kind: 'circle',
        key: 'starterTree',
        cx: STARTER_TREE_TILE.gx + 0.5,
        cy: STARTER_TREE_TILE.gy + 0.5,
        r: 0.36
      });
    }
    if (sp.showSign !== false) {
      const signTile = getParkSignTile();
      obstacles.push({
        kind: 'circle',
        key: 'starterSign',
        cx: signTile.gx + 0.5,
        cy: signTile.gy + 0.5,
        r: 0.30
      });
    }

    mushrooms.forEach((m, idx) => {
      if (sp.showMushrooms[idx] !== false) {
        obstacles.push({
          kind: 'circle',
          key: `mushroom:${idx}`,
          cx: m.gx + 0.5,
          cy: m.gy + 0.5,
          r: 0.30
        });
      }
    });

    if (Array.isArray(state.placedDecorations)) {
      state.placedDecorations.forEach(dec => {
        if (dec.type === 'flowers' || dec.type === 'doghouseManor') return;
        if (dec.type === 'fountain') {
          obstacles.push({
            kind: 'circle',
            key: `fountain:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.42
          });
        } else if (dec.type === 'slide') {
          // Solid tower & chute body; leaves ladder entry (gx+0.26) and landing (gx+1.66) clear
          obstacles.push({
            kind: 'box',
            key: `slide:${dec.gx},${dec.gy}`,
            minGx: dec.gx + 0.28,
            maxGx: dec.gx + 1.58,
            minGy: dec.gy + 0.18,
            maxGy: dec.gy + 0.82
          });
        } else if (dec.type === 'tree') {
          obstacles.push({
            kind: 'circle',
            key: `tree:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.36
          });
        } else if (dec.type === 'hydrant' || dec.type === 'goldenHydrant') {
          obstacles.push({
            kind: 'circle',
            key: `${dec.type}:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.30
          });
        } else if (dec.type === 'lamp') {
          obstacles.push({
            kind: 'circle',
            key: `lamp:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.28
          });
        } else if (dec.type === 'campfire') {
          obstacles.push({
            kind: 'circle',
            key: `campfire:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.36
          });
        } else if (dec.type === 'windmill') {
          obstacles.push({
            kind: 'circle',
            key: `windmill:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.38
          });
        } else if (dec.type === 'gazebo') {
          // Grand 2x2 octagonal cedar gazebo footprint spanning all 4 tiles with visual body clearance
          obstacles.push({
            kind: 'box',
            key: `gazebo:${dec.gx},${dec.gy}`,
            minGx: dec.gx - 0.04,
            maxGx: dec.gx + 2.04,
            minGy: dec.gy - 0.04,
            maxGy: dec.gy + 2.04
          });
        } else if (dec.type === 'mushrooms') {
          obstacles.push({
            kind: 'circle',
            key: `customMushroom:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.30
          });
        }
      });
    }

    cachedStaticObstacles = obstacles;

    const gridSize = getGridSize();
    const navSize = getNavSize();
    const blocked = new Uint8Array(navSize * navSize);
    for (let cy = 0; cy < navSize; cy++) {
      const wy = Math.max(0.32, Math.min(gridSize - 0.32, (cy + 0.5) * NAV_CELL));
      for (let cx = 0; cx < navSize; cx++) {
        const wx = Math.max(0.32, Math.min(gridSize - 0.32, (cx + 0.5) * NAV_CELL));
        let isBlocked = false;
        for (let i = 0; i < obstacles.length; i++) {
          if (pointIntersectsObstacle(wx, wy, obstacles[i], NAV_AGENT_PAD)) {
            isBlocked = true;
            break;
          }
        }
        blocked[cy * navSize + cx] = isBlocked ? 1 : 0;
      }
    }
    cachedNavBlocked = blocked;
  }

  function pointIntersectsObstacle(gx: number, gy: number, obs: StaticObstacle, pad = 0): boolean {
    if (obs.kind === 'box') {
      return (
        gx > obs.minGx - pad &&
        gx < obs.maxGx + pad &&
        gy > obs.minGy - pad &&
        gy < obs.maxGy + pad
      );
    }
    const r = obs.r + pad;
    const dx = gx - obs.cx;
    const dy = gy - obs.cy;
    return dx * dx + dy * dy < r * r;
  }

  function isPointBlockedByObstacle(gx: number, gy: number, pad = 0, ignoreKey?: string): boolean {
    ensureNavCache();
    for (let i = 0; i < cachedStaticObstacles.length; i++) {
      const obs = cachedStaticObstacles[i];
      if (ignoreKey && obs.key === ignoreKey) continue;
      if (pointIntersectsObstacle(gx, gy, obs, pad)) return true;
    }
    return false;
  }

  function pushOutsideAllObstacles(
    gx: number,
    gy: number,
    pad = 0.03,
    ignoreKey?: string
  ): { gx: number; gy: number } {
    ensureNavCache();
    const gridSize = getGridSize();
    let x = Math.max(0.32, Math.min(gridSize - 0.32, gx));
    let y = Math.max(0.32, Math.min(gridSize - 0.32, gy));

    for (let iter = 0; iter < 5; iter++) {
      let moved = false;
      for (let i = 0; i < cachedStaticObstacles.length; i++) {
        const obs = cachedStaticObstacles[i];
        if (ignoreKey && obs.key === ignoreKey) continue;
        if (!pointIntersectsObstacle(x, y, obs, pad)) continue;

        moved = true;
        if (obs.kind === 'box') {
          const minX = obs.minGx - pad;
          const maxX = obs.maxGx + pad;
          const minY = obs.minGy - pad;
          const maxY = obs.maxGy + pad;
          const options: Array<{ x: number; y: number; dist: number }> = [
            { x: maxX + 0.03, y, dist: Math.abs(maxX + 0.03 - x) },
            { x, y: maxY + 0.03, dist: Math.abs(maxY + 0.03 - y) }
          ];
          if (minX >= 0.36) options.push({ x: minX - 0.03, y, dist: Math.abs(x - (minX - 0.03)) });
          if (minY >= 0.36) options.push({ x, y: minY - 0.03, dist: Math.abs(y - (minY - 0.03)) });
          options.sort((a, b) => a.dist - b.dist);
          x = options[0].x;
          y = options[0].y;
        } else {
          const dx = x - obs.cx;
          const dy = y - obs.cy;
          const d = Math.hypot(dx, dy);
          const targetR = obs.r + pad + 0.03;
          if (d < 1e-4) {
            x = obs.cx + targetR;
          } else {
            x = obs.cx + (dx / d) * targetR;
            y = obs.cy + (dy / d) * targetR;
          }
        }
        x = Math.max(0.32, Math.min(gridSize - 0.32, x));
        y = Math.max(0.32, Math.min(gridSize - 0.32, y));
      }
      if (!moved) break;
    }

    // If corner-trapped between obstacles, snap cleanly to the nearest walkable nav sub-cell
    if (isPointBlockedByObstacle(x, y, 0.01, ignoreKey)) {
      const cell = findNearestWalkableCell(x, y);
      if (cell) {
        return navCellToWorld(cell.cx, cell.cy);
      }
    }

    return { gx: x, gy: y };
  }

  function segmentIntersectsBox(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    b: ObstacleBounds
  ): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    let tMin = 0;
    let tMax = 1;

    if (Math.abs(dx) < 1e-6) {
      if (x0 <= b.minGx || x0 >= b.maxGx) return false;
    } else {
      const invD = 1 / dx;
      let t1 = (b.minGx - x0) * invD;
      let t2 = (b.maxGx - x0) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin >= tMax) return false;
    }

    if (Math.abs(dy) < 1e-6) {
      if (y0 <= b.minGy || y0 >= b.maxGy) return false;
    } else {
      const invD = 1 / dy;
      let t1 = (b.minGy - y0) * invD;
      let t2 = (b.maxGy - y0) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin >= tMax) return false;
    }

    return tMax > 0.001 && tMin < 0.999;
  }

  function segmentIntersectsCircle(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    cx: number,
    cy: number,
    r: number
  ): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-8) {
      t = Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / lenSq));
    }
    const nearX = x0 + t * dx;
    const nearY = y0 + t * dy;
    const ox = nearX - cx;
    const oy = nearY - cy;
    return ox * ox + oy * oy < r * r;
  }

  function segmentBlockedByObstacles(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    pad = 0.04,
    ignoreKey?: string
  ): boolean {
    ensureNavCache();
    for (let i = 0; i < cachedStaticObstacles.length; i++) {
      const obs = cachedStaticObstacles[i];
      if (ignoreKey && obs.key === ignoreKey) continue;
      if (obs.kind === 'box') {
        if (segmentIntersectsBox(x0, y0, x1, y1, {
          minGx: obs.minGx - pad,
          maxGx: obs.maxGx + pad,
          minGy: obs.minGy - pad,
          maxGy: obs.maxGy + pad
        })) {
          return true;
        }
      } else if (segmentIntersectsCircle(x0, y0, x1, y1, obs.cx, obs.cy, obs.r + pad)) {
        return true;
      }
    }
    return false;
  }

  function worldToNavCell(gx: number, gy: number): { cx: number; cy: number } {
    const navSize = getNavSize();
    return {
      cx: Math.max(0, Math.min(navSize - 1, Math.floor(gx * NAV_SUBDIV))),
      cy: Math.max(0, Math.min(navSize - 1, Math.floor(gy * NAV_SUBDIV)))
    };
  }

  function navCellToWorld(cx: number, cy: number): { gx: number; gy: number } {
    const gridSize = getGridSize();
    return {
      gx: Math.max(0.34, Math.min(gridSize - 0.34, (cx + 0.5) * NAV_CELL)),
      gy: Math.max(0.34, Math.min(gridSize - 0.34, (cy + 0.5) * NAV_CELL))
    };
  }

  function findNearestWalkableCell(gx: number, gy: number): { cx: number; cy: number } | null {
    ensureNavCache();
    const navSize = getNavSize();
    const base = worldToNavCell(gx, gy);
    if (cachedNavBlocked[base.cy * navSize + base.cx] === 0) {
      return base;
    }

    let bestCx = -1;
    let bestCy = -1;
    let bestDistSq = Infinity;
    for (let radius = 1; radius <= 5; radius++) {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
          const cx = base.cx + dx;
          const cy = base.cy + dy;
          if (cx < 0 || cx >= navSize || cy < 0 || cy >= navSize) continue;
          if (cachedNavBlocked[cy * navSize + cx] !== 0) continue;
          const wp = navCellToWorld(cx, cy);
          const distSq = (wp.gx - gx) * (wp.gx - gx) + (wp.gy - gy) * (wp.gy - gy);
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestCx = cx;
            bestCy = cy;
          }
        }
      }
      if (bestCx >= 0) return { cx: bestCx, cy: bestCy };
    }
    return null;
  }

  function isNearAnyWaterTile(gx: number, gy: number, pad = WATER_REST_MARGIN): boolean {
    const gridSize = getGridSize();
    const baseTx = Math.floor(gx);
    const baseTy = Math.floor(gy);
    const padSq = pad * pad;
    for (let tx = Math.max(0, baseTx - 1); tx <= Math.min(gridSize - 1, baseTx + 1); tx++) {
      for (let ty = Math.max(0, baseTy - 1); ty <= Math.min(gridSize - 1, baseTy + 1); ty++) {
        if (state.tileMap[`${tx},${ty}`] !== 'water') continue;
        const dx = gx < tx ? tx - gx : (gx > tx + 1 ? gx - (tx + 1) : 0);
        const dy = gy < ty ? ty - gy : (gy > ty + 1 ? gy - (ty + 1) : 0);
        if (dx * dx + dy * dy < padSq) {
          return true;
        }
      }
    }
    return false;
  }

  function isNearWaterTile(gx: number, gy: number, pad = 0.18): boolean {
    if (isWaterFrozen()) return false;
    return isNearAnyWaterTile(gx, gy, pad);
  }

  function getLiquidWaterShorePush(gx: number, gy: number, pad = 0.24): { x: number; y: number } {
    if (isWaterFrozen()) return { x: 0, y: 0 };
    const gridSize = getGridSize();
    const baseTx = Math.floor(gx);
    const baseTy = Math.floor(gy);
    let pushX = 0;
    let pushY = 0;
    for (let tx = Math.max(0, baseTx - 1); tx <= Math.min(gridSize - 1, baseTx + 1); tx++) {
      for (let ty = Math.max(0, baseTy - 1); ty <= Math.min(gridSize - 1, baseTy + 1); ty++) {
        if (state.tileMap[`${tx},${ty}`] !== 'water') continue;
        const clampedX = Math.max(tx, Math.min(tx + 1, gx));
        const clampedY = Math.max(ty, Math.min(ty + 1, gy));
        const dx = gx - clampedX;
        const dy = gy - clampedY;
        const dist = Math.hypot(dx, dy);
        if (dist > 1e-4 && dist < pad) {
          const weight = (pad - dist) / pad;
          pushX += (dx / dist) * weight;
          pushY += (dy / dist) * weight;
        }
      }
    }
    return { x: pushX, y: pushY };
  }

  function segmentCrossesWater(x0: number, y0: number, x1: number, y1: number, pad = 0): boolean {
    if (isWaterFrozen()) return false;
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(3, Math.ceil(dist * (pad > 0 ? 6 : 4)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      if (pad > 0 ? isNearWaterTile(sx, sy, pad) : isLiquidWaterTile(sx, sy)) {
        return true;
      }
    }
    return false;
  }

  function segmentCrossesAnyWater(x0: number, y0: number, x1: number, y1: number, pad = 0): boolean {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(3, Math.ceil(dist * (pad > 0 ? 6 : 4)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      if (pad > 0 ? isNearAnyWaterTile(sx, sy, pad) : isWaterTile(sx, sy)) {
        return true;
      }
    }
    return false;
  }

  function findNavPath(
    startGx: number,
    startGy: number,
    goalGx: number,
    goalGy: number
  ): Array<{ gx: number; gy: number }> | null {
    ensureNavCache();
    const waterFrozen = isWaterFrozen();
    const startOrGoalWater = isLiquidWaterTile(startGx, startGy) || isLiquidWaterTile(goalGx, goalGy);
    const startOrGoalAnyWater = isWaterTile(startGx, startGy) || isWaterTile(goalGx, goalGy);
    const waterMargin = 0.24;
    // Fast path: direct line-of-sight unobstructed (maintains shoreline clearance around liquid ponds, and routes through A* when crossing frozen ponds so dry paths are gently preferred)
    if (
      !segmentBlockedByObstacles(startGx, startGy, goalGx, goalGy, 0.05) &&
      (waterFrozen
        ? (startOrGoalAnyWater || !segmentCrossesAnyWater(startGx, startGy, goalGx, goalGy, 0))
        : (startOrGoalWater || !segmentCrossesWater(startGx, startGy, goalGx, goalGy, waterMargin)))
    ) {
      return [{ gx: goalGx, gy: goalGy }];
    }

    const startCell = findNearestWalkableCell(startGx, startGy);
    const goalCell = findNearestWalkableCell(goalGx, goalGy);
    if (!startCell || !goalCell) return null;

    const navSize = getNavSize();
    const total = navSize * navSize;
    const startIdx = startCell.cy * navSize + startCell.cx;
    const goalIdx = goalCell.cy * navSize + goalCell.cx;

    if (startIdx === goalIdx) {
      return [{ gx: goalGx, gy: goalGy }];
    }

    const gScore = new Float32Array(total);
    const fScore = new Float32Array(total);
    const cameFrom = new Int16Array(total);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);
    gScore.fill(1e9);
    fScore.fill(1e9);
    cameFrom.fill(-1);

    const openList: number[] = [startIdx];
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(goalCell.cx - startCell.cx, goalCell.cy - startCell.cy);
    inOpen[startIdx] = 1;

    const dirs: ReadonlyArray<[number, number, number]> = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.41421356],
      [1, -1, 1.41421356],
      [-1, 1, 1.41421356],
      [-1, -1, 1.41421356]
    ];

    let found = false;
    while (openList.length > 0) {
      let bestPos = 0;
      let current = openList[0];
      let bestF = fScore[current];
      for (let i = 1; i < openList.length; i++) {
        const idx = openList[i];
        if (fScore[idx] < bestF) {
          bestF = fScore[idx];
          current = idx;
          bestPos = i;
        }
      }

      if (current === goalIdx) {
        found = true;
        break;
      }

      openList[bestPos] = openList[openList.length - 1];
      openList.pop();
      inOpen[current] = 0;
      closed[current] = 1;

      const cx = current % navSize;
      const cy = (current - cx) / navSize;

      for (let d = 0; d < dirs.length; d++) {
        const nx = cx + dirs[d][0];
        const ny = cy + dirs[d][1];
        if (nx < 0 || nx >= navSize || ny < 0 || ny >= navSize) continue;
        const nIdx = ny * navSize + nx;
        if (closed[nIdx] || cachedNavBlocked[nIdx]) continue;

        // Prevent diagonal corner cutting across solid obstacles
        const isDiag = dirs[d][0] !== 0 && dirs[d][1] !== 0;
        if (isDiag) {
          if (cachedNavBlocked[cy * navSize + nx] || cachedNavBlocked[ny * navSize + cx]) {
            continue;
          }
        }

        // Soft terrain cost: steer cleanly wide around liquid ponds, and gently prefer dry snowy paths over frozen ice unless crossing is meaningfully shorter
        const nWorld = navCellToWorld(nx, ny);
        let costMult = 1;
        if (isLiquidWaterTile(nWorld.gx, nWorld.gy)) {
          costMult = 12.0;
        } else if (isFrozenWaterTile(nWorld.gx, nWorld.gy)) {
          costMult = 1.65;
        } else if (!startOrGoalWater && !waterFrozen) {
          if (isDiag) {
            const o1 = navCellToWorld(nx, cy);
            const o2 = navCellToWorld(cx, ny);
            if (isLiquidWaterTile(o1.gx, o1.gy) || isLiquidWaterTile(o2.gx, o2.gy)) {
              costMult = 9.0;
            }
          }
          if (costMult === 1 && isNearWaterTile(nWorld.gx, nWorld.gy, waterMargin)) {
            costMult = 1.9;
          }
        }
        const stepCost = dirs[d][2] * costMult;
        const tentativeG = gScore[current] + stepCost;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(goalCell.cx - nx, goalCell.cy - ny);
          if (!inOpen[nIdx]) {
            openList.push(nIdx);
            inOpen[nIdx] = 1;
          }
        }
      }
    }

    if (!found) return null;

    const rawWaypoints: Array<{ gx: number; gy: number }> = [];
    let cur = goalIdx;
    while (cur !== -1 && cur !== startIdx) {
      const cx = cur % navSize;
      const cy = (cur - cx) / navSize;
      rawWaypoints.push(navCellToWorld(cx, cy));
      cur = cameFrom[cur];
    }
    rawWaypoints.reverse();

    // Ensure final waypoint is the exact destination
    if (rawWaypoints.length === 0) {
      rawWaypoints.push({ gx: goalGx, gy: goalGy });
    } else {
      const last = rawWaypoints[rawWaypoints.length - 1];
      if (Math.hypot(last.gx - goalGx, last.gy - goalGy) > 0.04) {
        rawWaypoints.push({ gx: goalGx, gy: goalGy });
      }
    }

    // String-pulling / line-of-sight smoothing for natural diagonal curves (preserving pond avoidance on dry paths)
    const smoothed: Array<{ gx: number; gy: number }> = [];
    let anchorX = startGx;
    let anchorY = startGy;
    let i = 0;
    while (i < rawWaypoints.length) {
      let furthest = i;
      for (let j = rawWaypoints.length - 1; j > i; j--) {
        const wp = rawWaypoints[j];
        const clearWaterForPull = waterFrozen
          ? (isWaterTile(anchorX, anchorY) || isWaterTile(wp.gx, wp.gy) || !segmentCrossesAnyWater(anchorX, anchorY, wp.gx, wp.gy, 0))
          : (isLiquidWaterTile(anchorX, anchorY) || isLiquidWaterTile(wp.gx, wp.gy) || !segmentCrossesWater(anchorX, anchorY, wp.gx, wp.gy, waterMargin));
        if (
          !segmentBlockedByObstacles(anchorX, anchorY, wp.gx, wp.gy, 0.05) &&
          clearWaterForPull
        ) {
          furthest = j;
          break;
        }
      }
      const nextWp = rawWaypoints[furthest];
      smoothed.push(nextWp);
      anchorX = nextWp.gx;
      anchorY = nextWp.gy;
      i = furthest + 1;
    }

    return smoothed;
  }

  function getReachableOpenPositions(startGx: number, startGy: number): Array<{ gx: number; gy: number }> {
    ensureNavCache();
    const startCell = findNearestWalkableCell(startGx, startGy);
    if (!startCell) return [];

    const navSize = getNavSize();
    const visited = new Uint8Array(navSize * navSize);
    const startIdx = startCell.cy * navSize + startCell.cx;
    const queue: number[] = [startIdx];
    visited[startIdx] = 1;

    const positions: Array<{ gx: number; gy: number }> = [];
    let head = 0;
    const orthDirs: ReadonlyArray<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < queue.length) {
      const cur = queue[head++];
      const cx = cur % navSize;
      const cy = (cur - cx) / navSize;
      positions.push(navCellToWorld(cx, cy));
      for (let d = 0; d < orthDirs.length; d++) {
        const nx = cx + orthDirs[d][0];
        const ny = cy + orthDirs[d][1];
        if (nx < 0 || nx >= navSize || ny < 0 || ny >= navSize) continue;
        const nIdx = ny * navSize + nx;
        if (visited[nIdx] || cachedNavBlocked[nIdx]) continue;
        visited[nIdx] = 1;
        queue.push(nIdx);
      }
    }
    return positions;
  }

  function nudgeEntitiesOutsideObstacles(): void {
    ensureNavCache();
    dogs.forEach(d => {
      if (d.state === 'SLIDE_CLIMB' || d.state === 'SLIDE_DOWN') return;
      if (isPointBlockedByObstacle(d.gx, d.gy, 0.02)) {
        const safe = pushOutsideAllObstacles(d.gx, d.gy, 0.08);
        d.gx = safe.gx;
        d.gy = safe.gy;
        if (d.state === 'SLEEP' || d.state === 'LAY' || d.state === 'SIT' || d.state === 'DRINK' || d.state === 'EAT') {
          if (d.state === 'SLEEP') {
            d.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * (DAY_SLEEP_COOLDOWN_MAX_SEC - DAY_SLEEP_COOLDOWN_MIN_SEC);
          }
          d.cancelDrink();
          d.cancelEat();
          d.isNightSleep = false;
          d.nightSleepUntilMs = 0;
          d.state = 'IDLE';
          d.timer = 0.5;
        }
      }
      if (isPointBlockedByObstacle(d.targetGx, d.targetGy, 0.02)) {
        const safeT = pushOutsideAllObstacles(d.targetGx, d.targetGy, 0.08);
        d.targetGx = safeT.gx;
        d.targetGy = safeT.gy;
      }
      d.clearNavPath();
    });

    worldTreats.forEach(t => {
      if (t.consumed) return;
      if (isPointBlockedByObstacle(t.gx, t.gy, 0.04)) {
        const safeT = pushOutsideAllObstacles(t.gx, t.gy, 0.08);
        t.gx = safeT.gx;
        t.gy = safeT.gy;
      }
    });

    [tennisBall, frisbee, duck].forEach(toy => {
      if (isPointBlockedByObstacle(toy.gx, toy.gy, 0.04)) {
        const safe = pushOutsideAllObstacles(toy.gx, toy.gy, 0.1);
        toy.gx = safe.gx;
        toy.gy = safe.gy;
      }
      if (isPointBlockedByObstacle(toy.targetGx, toy.targetGy, 0.04)) {
        const safeT = pushOutsideAllObstacles(toy.targetGx, toy.targetGy, 0.1);
        toy.targetGx = safeT.gx;
        toy.targetGy = safeT.gy;
      }
    });
  }

  const BOWL_DRINK_DY_PX = -3.6;

  function getBreedDrinkReachPx(breed: string): number {
    if (breed === 'borzoi') return 24.0;
    if (breed === 'irishWolfhound' || breed === 'wolfhound') return 23.0;
    if (breed === 'greatDane') return 22.4;
    if (breed === 'afghanHound' || breed === 'dachshund') return 21.8;
    if (breed === 'pomeranian') return 14.8;
    if (breed === 'frenchBulldog' || breed === 'pug') return 15.2;
    if (breed === 'chihuahua') return 15.8;
    if (breed === 'yorkie' || breed === 'shihTzu') return 16.4;
    if (breed === 'cockerSpaniel') return 16.8;
    if (breed === 'chowChow') return 17.2;
    if (breed === 'boxer' || breed === 'cattleDog') return 17.8;
    if (breed === 'akita' || breed === 'beagle' || breed === 'shiba' || breed === 'malinois') return 19.0;
    const sizeClass = BREED_BY_KEY[breed]?.sizeClass || 'standard';
    if (sizeClass === 'toy') return 16.0;
    if (sizeClass === 'giant') return 20.6;
    return 19.8;
  }

  /**
   * Calibrated horizontal distance (unscaled px) from dog origin to treat center so
   * the dipped muzzle reaches the near edge of the snack while keeping the treat clearly visible.
   */
  const EAT_TREAT_DY_PX = -2.6;

  function getBreedTreatReachPx(breed: string): number {
    if (breed === 'borzoi' || breed === 'irishWolfhound' || breed === 'wolfhound' || breed === 'greatDane') {
      return 32.0;
    }
    if (
      breed === 'afghanHound' ||
      breed === 'shepherd' ||
      breed === 'malinois' ||
      breed === 'doberman' ||
      breed === 'collie' ||
      breed === 'poodle' ||
      breed === 'bassetHound' ||
      breed === 'redboneCoonhound'
    ) {
      return 29.0;
    }
    if (breed === 'chowChow' || breed === 'samoyed' || breed === 'akita' || breed === 'rottweiler') {
      return 28.0;
    }
    if (breed === 'chihuahua' || breed === 'pug' || breed === 'frenchBulldog') {
      return 22.5;
    }
    const sizeClass = BREED_BY_KEY[breed]?.sizeClass || 'standard';
    if (sizeClass === 'toy') return 24.0;
    if (sizeClass === 'giant') return 30.5;
    return 27.0;
  }

  function getSideDrinkSpot(
    waterGx: number,
    waterGy: number,
    sideOffsetPx: number,
    dyPx: number,
    dogGx: number,
    dogGy: number,
    ignoreObstacleKey?: string
  ): { gx: number; gy: number } {
    const waterScreen = gridToScreen(waterGx, waterGy);
    const s = getScale();
    const rawOptions = [
      screenToGrid(waterScreen.x + sideOffsetPx * s, waterScreen.y + dyPx * s),
      screenToGrid(waterScreen.x - sideOffsetPx * s, waterScreen.y + dyPx * s),
      screenToGrid(waterScreen.x + sideOffsetPx * s, waterScreen.y + (dyPx - 3.5) * s),
      screenToGrid(waterScreen.x - sideOffsetPx * s, waterScreen.y + (dyPx - 3.5) * s),
      screenToGrid(waterScreen.x + sideOffsetPx * s, waterScreen.y + (dyPx + 3.5) * s),
      screenToGrid(waterScreen.x - sideOffsetPx * s, waterScreen.y + (dyPx + 3.5) * s)
    ];

    const gridSize = getGridSize();
    const scored = rawOptions.map(raw => {
      const clampedGx = Math.max(0.35, Math.min(gridSize - 0.35, raw.gx));
      const clampedGy = Math.max(0.35, Math.min(gridSize - 0.35, raw.gy));
      const blocked = isPointBlockedByObstacle(clampedGx, clampedGy, 0.02, ignoreObstacleKey);
      const safe = blocked ? pushOutsideAllObstacles(clampedGx, clampedGy, 0.05) : { gx: clampedGx, gy: clampedGy };
      const finalGx = Math.max(0.35, Math.min(gridSize - 0.35, safe.gx));
      const finalGy = Math.max(0.35, Math.min(gridSize - 0.35, safe.gy));
      const finalScreen = gridToScreen(finalGx, finalGy);
      const horizSep = Math.abs(finalScreen.x - waterScreen.x) / Math.max(0.01, s);
      const vertErr = Math.abs((finalScreen.y - waterScreen.y) / Math.max(0.01, s) - dyPx);
      const horizErr = Math.abs(horizSep - sideOffsetPx);
      const distFromDog = Math.hypot(finalGx - dogGx, finalGy - dogGy);
      // Strictly keep the dog directly beside the water (penalize vertical drift heavily so it never stands in front)
      const penalty =
        (blocked ? 50 : 0) +
        vertErr * 2.8 +
        horizErr * 1.4 +
        Math.max(0, sideOffsetPx * 0.78 - horizSep) * 2.0;
      return { gx: finalGx, gy: finalGy, score: penalty + distFromDog * 0.12 };
    });

    scored.sort((a, b) => a.score - b.score);
    return { gx: scored[0].gx, gy: scored[0].gy };
  }

  function getAvailableWaterSource(dog: Dog): DrinkTarget | null {
    const candidates: DrinkTarget[] = [];
    const bowlPos = getWaterBowlPos();
    const reachPx = getBreedDrinkReachPx(dog.breed);

    const bowlBusy = dogs.some(d => d !== dog && d.drinkTarget?.key === 'bowl');
    if (!bowlBusy) {
      // Stand directly beside the bowl so torso clears the rim and nose/tongue dip cleanly into the water
      const sideSpot = getSideDrinkSpot(bowlPos.gx, bowlPos.gy, reachPx, BOWL_DRINK_DY_PX, dog.gx, dog.gy, 'bowl');
      if (findNavPath(dog.gx, dog.gy, sideSpot.gx, sideSpot.gy) !== null) {
        candidates.push({
          kind: 'bowl',
          key: 'bowl',
          waterGx: bowlPos.gx,
          waterGy: bowlPos.gy,
          standGx: sideSpot.gx,
          standGy: sideSpot.gy
        });
      }
    }

    const fountainCandidates: DrinkTarget[] = [];
    if (Array.isArray(state.placedDecorations)) {
      for (const dec of state.placedDecorations) {
        if (dec.type !== 'fountain') continue;
        const key = `fountain:${dec.gx},${dec.gy}`;
        const busy = dogs.some(d => d !== dog && d.drinkTarget?.key === key);
        if (busy) continue;

        const centerGx = dec.gx + 0.5;
        const centerGy = dec.gy + 0.5;
        const safeStand = getSideDrinkSpot(centerGx, centerGy, reachPx + 11.0, 0.5, dog.gx, dog.gy);
        if (findNavPath(dog.gx, dog.gy, safeStand.gx, safeStand.gy) === null) continue;

        fountainCandidates.push({
          kind: 'fountain',
          key,
          gx: dec.gx,
          gy: dec.gy,
          waterGx: centerGx,
          waterGy: centerGy,
          standGx: safeStand.gx,
          standGy: safeStand.gy
        });
      }
    }

    // Once the player places fountains, pups happily favor drinking from them while still using the doghouse bowl
    if (fountainCandidates.length > 0 && (candidates.length === 0 || Math.random() < 0.68)) {
      return fountainCandidates[Math.floor(Math.random() * fountainCandidates.length)];
    }
    return candidates.length > 0 ? candidates[0] : null;
  }

  function getMaxWaterTiles(gridSize = getGridSize()): number {
    // 12 tiles on 7x7 starter park, 16 tiles on 8x8 expanded park (keeps ~75%+ of the island dry land)
    return Math.max(8, Math.floor(gridSize * gridSize * WATER_MAX_COVERAGE_RATIO));
  }

  function getWaterTileCount(): number {
    const gridSize = getGridSize();
    let count = 0;
    Object.entries(state.tileMap || {}).forEach(([key, style]) => {
      if (style !== 'water') return;
      const [gxStr, gyStr] = key.split(',');
      const tx = Number(gxStr);
      const ty = Number(gyStr);
      if (Number.isInteger(tx) && Number.isInteger(ty) && tx >= 0 && tx < gridSize && ty >= 0 && ty < gridSize) {
        count += 1;
      }
    });
    return count;
  }

  function isOuterEdgeTile(tx: number, ty: number, gridSize = getGridSize()): boolean {
    return tx <= 0 || ty <= 0 || tx >= gridSize - 1 || ty >= gridSize - 1;
  }

  function getWaterBlockingItemLabel(tx: number, ty: number): string | null {
    const key = `${tx},${ty}`;
    const occupied = getOccupiedTileMap();
    const occ = occupied.get(key);
    if (occ) {
      if (occ === 'Doghouse' || occ === 'doghouseManor') return 'Doghouse';
      if (occ === 'Starter Tree') return 'Starter Tree';
      if (occ in DECOR_CONFIG) return 'decor';
      return occ;
    }
    const bowlPos = getWaterBowlPos();
    if (Math.floor(bowlPos.gx) === tx && Math.floor(bowlPos.gy) === ty) {
      return 'Water Bowl';
    }
    if (state.hasTennisBall && Math.floor(tennisBall.gx) === tx && Math.floor(tennisBall.gy) === ty) {
      return 'Tennis Ball';
    }
    if (state.hasFrisbee && Math.floor(frisbee.gx) === tx && Math.floor(frisbee.gy) === ty) {
      return 'Frisbee';
    }
    if (state.hasDuck && Math.floor(duck.gx) === tx && Math.floor(duck.gy) === ty) {
      return 'Squeaky Duck';
    }
    if (worldTreats.some(t => !t.consumed && Math.floor(t.gx) === tx && Math.floor(t.gy) === ty)) {
      return 'treat';
    }
    return null;
  }

  function canPaintWaterAt(tx: number, ty: number): { ok: true } | { ok: false; reason: string } {
    const gridSize = getGridSize();
    if (tx < 0 || tx >= gridSize || ty < 0 || ty >= gridSize) {
      return { ok: false, reason: 'Tap a tile inside your park!' };
    }
    if (isOuterEdgeTile(tx, ty, gridSize)) {
      return { ok: false, reason: 'Keep the outer shoreline dry so ponds stay inside the island' };
    }
    const blockingItem = getWaterBlockingItemLabel(tx, ty);
    if (blockingItem) {
      if (blockingItem === 'decor') {
        return { ok: false, reason: "Can't place water on a tile with decor" };
      }
      if (blockingItem === 'treat') {
        return { ok: false, reason: 'Wait for your pup to finish that treat first' };
      }
      return { ok: false, reason: `Can't place water under the ${blockingItem}` };
    }
    if (state.tileMap[`${tx},${ty}`] !== 'water') {
      const maxWater = getMaxWaterTiles(gridSize);
      if (getWaterTileCount() >= maxWater) {
        return { ok: false, reason: `Pond limit reached (${maxWater}/${maxWater}) — paint a water tile back to grass first` };
      }
    }
    return { ok: true };
  }

  const WATER_FREEZE_THRESHOLD = 0.42;

  function isWaterFrozen(): boolean {
    return snowGroundCover >= WATER_FREEZE_THRESHOLD;
  }

  function isWaterTile(gx: number, gy: number): boolean {
    const gridSize = getGridSize();
    const tx = Math.floor(gx);
    const ty = Math.floor(gy);
    if (tx < 0 || tx >= gridSize || ty < 0 || ty >= gridSize) return false;
    return state.tileMap[`${tx},${ty}`] === 'water';
  }

  function isLiquidWaterTile(gx: number, gy: number): boolean {
    return !isWaterFrozen() && isWaterTile(gx, gy);
  }

  function isFrozenWaterTile(gx: number, gy: number): boolean {
    return isWaterFrozen() && isWaterTile(gx, gy);
  }

  function getOpenWaterTiles(): Array<{ gx: number; gy: number }> {
    const gridSize = getGridSize();
    const occupied = getOccupiedTileMap();
    const open: Array<{ gx: number; gy: number }> = [];
    Object.entries(state.tileMap || {}).forEach(([key, style]) => {
      if (style !== 'water') return;
      if (occupied.has(key)) return;
      const [gxStr, gyStr] = key.split(',');
      const tx = Number(gxStr);
      const ty = Number(gyStr);
      if (!Number.isInteger(tx) || !Number.isInteger(ty)) return;
      if (tx < 0 || tx >= gridSize || ty < 0 || ty >= gridSize) return;
      const cx = tx + 0.5;
      const cy = ty + 0.5;
      if (isPointBlockedByObstacle(cx, cy, 0.08) || isNearSlideZone(cx, cy)) return;
      open.push({ gx: tx, gy: ty });
    });
    return open;
  }

  interface SwimTarget {
    tileGx: number;
    tileGy: number;
    centerGx: number;
    centerGy: number;
  }

  function getAvailableSwimSpot(dog: Dog): SwimTarget | null {
    const openWater = getOpenWaterTiles();
    if (openWater.length === 0) return null;

    const freeTiles = openWater.filter(t =>
      !dogs.some(other => other !== dog && other.swimTarget?.tileGx === t.gx && other.swimTarget?.tileGy === t.gy)
    );
    const pool = freeTiles.length > 0 ? freeTiles : openWater;
    // Shuffle lightly by sampling up to 6 reachable tiles
    for (let i = 0; i < Math.min(6, pool.length); i++) {
      const idx = Math.floor(Math.random() * pool.length);
      const pick = pool[idx];
      const cx = pick.gx + 0.5;
      const cy = pick.gy + 0.5;
      if (findNavPath(dog.gx, dog.gy, cx, cy) !== null) {
        return { tileGx: pick.gx, tileGy: pick.gy, centerGx: cx, centerGy: cy };
      }
    }
    return null;
  }

  class Dog {
    gx: number;
    gy: number;
    targetGx: number;
    targetGy: number;
    state: 'IDLE' | 'WALK' | 'DIG' | 'SLEEP' | 'SIT' | 'LAY' | 'DRINK' | 'EAT' | 'SLIDE_CLIMB' | 'SLIDE_DOWN' | 'SWIM' | 'SKATE';
    timer: number;
    facingRight: boolean;
    sleepFacingRight: boolean;
    sleepCooldown: number;
    isNightSleep: boolean;
    nightSleepUntilMs: number;
    nightSleepRollCooldown: number;
    digOnArrival: boolean;
    moveDirGx: number;
    moveDirGy: number;
    animPhase: number;
    wagPhase: number;
    barkCooldown: number;
    petCooldown: number;
    petBounce: number;
    rosterId: string;
    breed: string;
    isShiny: boolean;
    shinyColor: string;
    isMagicDig: boolean;
    onReachToy: (() => void) | null;
    slideTarget: { gx: number; gy: number } | null;
    slideProgress: number;
    slideElevation: number;
    slideTilt: number;
    slideCooldown: number;
    slideRushTimer: number;
    onReachSlide: (() => void) | null;
    drinkTarget: DrinkTarget | null;
    drinkCooldown: number;
    waterBoostTimer: number;
    onReachWater: (() => void) | null;
    swimTarget: SwimTarget | null;
    swimCooldown: number;
    swimBoostTimer: number;
    swimLapAngle: number;
    swimLapDir: number;
    swimFromPaint: boolean;
    onReachSwim: (() => void) | null;
    treatTarget: WorldTreat | null;
    onReachTreat: (() => void) | null;
    digCount: number;
    digStreak: number;
    whistleBoostTimer: number;
    tapHypeTimer: number;
    blinkTimer: number;
    navWaypoints: Array<{ gx: number; gy: number }>;
    navBuiltVersion: number;
    navRecalcCooldown: number;
    stuckTimer: number;
    stuckCount: number;
    lastProgressGx: number;
    lastProgressGy: number;
    lastTargetDist: number;
    walkTargetElapsed: number;
    smoothSteerX: number;
    smoothSteerY: number;
    squeezeTimer: number;
    faceFlipCooldown: number;

    constructor(gx: number, gy: number, rosterId: string, breed = 'aussie', isShiny = false, shinyColor: string | null = null) {
      const safeStart = pushOutsideAllObstacles(gx, gy, 0.08);
      this.gx = safeStart.gx;
      this.gy = safeStart.gy;
      this.targetGx = safeStart.gx;
      this.targetGy = safeStart.gy;
      this.state = 'IDLE';
      this.timer = 0.8 + Math.random() * 1.6;
      this.facingRight = Math.random() > 0.5;
      this.sleepFacingRight = this.facingRight;
      this.sleepCooldown = 12 + Math.random() * 18;
      this.isNightSleep = false;
      this.nightSleepUntilMs = 0;
      this.nightSleepRollCooldown = 0;
      this.digOnArrival = false;
      this.moveDirGx = 0;
      this.moveDirGy = 0;
      this.animPhase = Math.random() * Math.PI * 2;
      this.wagPhase = this.animPhase;
      this.barkCooldown = DOG_BARK_MIN_COOLDOWN * 0.5 + Math.random() * (DOG_BARK_MAX_COOLDOWN - DOG_BARK_MIN_COOLDOWN * 0.5);
      this.petCooldown = 0;
      this.petBounce = 0;
      this.rosterId = rosterId;
      this.breed = normalizeBreedKey(breed);
      this.isShiny = isShiny;
      this.shinyColor = shinyColor || SHINY_PALETTES[Math.floor(Math.random() * SHINY_PALETTES.length)];
      this.isMagicDig = false;
      this.onReachToy = null;
      this.slideTarget = null;
      this.slideProgress = 0;
      this.slideElevation = 0;
      this.slideTilt = 0;
      this.slideCooldown = 3 + Math.random() * 6;
      this.slideRushTimer = 0;
      this.onReachSlide = null;
      this.drinkTarget = null;
      this.drinkCooldown = 18 + Math.random() * 32;
      this.waterBoostTimer = 0;
      this.onReachWater = null;
      this.swimTarget = null;
      this.swimCooldown = 35 + Math.random() * 55;
      this.swimBoostTimer = 0;
      this.swimLapAngle = Math.random() * Math.PI * 2;
      this.swimLapDir = Math.random() < 0.5 ? 1 : -1;
      this.swimFromPaint = false;
      this.onReachSwim = null;
      this.treatTarget = null;
      this.onReachTreat = null;
      this.digCount = 0;
      this.digStreak = 0;
      this.whistleBoostTimer = 0;
      this.tapHypeTimer = 0;
      this.blinkTimer = 1.4 + Math.random() * 4.2;
      this.navWaypoints = [];
      this.navBuiltVersion = -1;
      this.navRecalcCooldown = 0;
      this.stuckTimer = 0;
      this.stuckCount = 0;
      this.lastProgressGx = safeStart.gx;
      this.lastProgressGy = safeStart.gy;
      this.lastTargetDist = 0;
      this.walkTargetElapsed = 0;
      this.smoothSteerX = 0;
      this.smoothSteerY = 0;
      this.squeezeTimer = 0;
      this.faceFlipCooldown = 0;

      // During 9 PM - 7 AM local time, each dog starts with a flat 50% chance to be curled up in overnight sleep
      const nowMs = Date.now();
      if (
        isNightSleepWindow(nowMs) &&
        !isNearSlideZone(this.gx, this.gy) &&
        !isNearWaterBowl(this.gx, this.gy) &&
        !isNearParkToy(this.gx, this.gy) &&
        !isNearAnyWaterTile(this.gx, this.gy) &&
        !isPointBlockedByObstacle(this.gx, this.gy, 0.04) &&
        !isSpotCrowdedByDog(this.gx, this.gy, this)
      ) {
        if (Math.random() < NIGHT_SLEEP_CHANCE) {
          this.enterNightSleep(nowMs);
        } else {
          this.nightSleepRollCooldown = 20 * 60 + Math.random() * 15 * 60;
        }
      }
    }

    clearNavPath(): void {
      this.navWaypoints = [];
      this.navBuiltVersion = -1;
      this.stuckTimer = 0;
      this.stuckCount = 0;
      this.lastProgressGx = this.gx;
      this.lastProgressGy = this.gy;
      this.lastTargetDist = 0;
      this.walkTargetElapsed = 0;
      this.smoothSteerX = 0;
      this.smoothSteerY = 0;
      this.squeezeTimer = 0;
    }

    setWalkTarget(gx: number, gy: number): void {
      // Never retain a stale swim/skate arrival callback when redirecting a dog to dry ground
      if (!isWaterTile(gx, gy)) {
        this.swimTarget = null;
        this.onReachSwim = null;
      }
      this.targetGx = gx;
      this.targetGy = gy;
      this.navWaypoints = [];
      this.navBuiltVersion = -1;
      this.stuckTimer = 0;
      this.stuckCount = 0;
      this.lastProgressGx = this.gx;
      this.lastProgressGy = this.gy;
      this.lastTargetDist = Math.hypot(gx - this.gx, gy - this.gy);
      this.walkTargetElapsed = 0;
      this.smoothSteerX = 0;
      this.smoothSteerY = 0;
      this.squeezeTimer = 0;
      const dgx = gx - this.gx;
      const dgy = gy - this.gy;
      const dLen = Math.hypot(dgx, dgy);
      if (dLen > 0.02) {
        const ndx = dgx / dLen;
        const ndy = dgy / dLen;
        this.moveDirGx = ndx;
        this.moveDirGy = ndy;
        const headingScreenX = getGridVectorScreenX(ndx, ndy);
        if (Math.abs(headingScreenX) > 0.12) {
          this.facingRight = headingScreenX >= 0;
        }
      }
    }

    computeNavPath(force = false): boolean {
      if (!force && this.navRecalcCooldown > 0 && this.navWaypoints.length > 0 && this.navBuiltVersion === navCacheVersion) {
        return true;
      }
      const path = findNavPath(this.gx, this.gy, this.targetGx, this.targetGy);
      this.navBuiltVersion = navCacheVersion;
      this.navRecalcCooldown = 0.45;
      if (!path || path.length === 0) {
        this.navWaypoints = [];
        return false;
      }
      this.navWaypoints = path;
      return true;
    }

    cancelSlide(): void {
      this.slideTarget = null;
      this.slideProgress = 0;
      this.slideElevation = 0;
      this.slideTilt = 0;
      this.onReachSlide = null;
      if (this.state === 'SLIDE_CLIMB' || this.state === 'SLIDE_DOWN') {
        this.state = 'IDLE';
        this.timer = 0.6 + Math.random() * 0.8;
      }
    }

    cancelDrink(onlyFountain = false): void {
      if (onlyFountain && this.drinkTarget?.kind !== 'fountain') {
        return;
      }
      this.drinkTarget = null;
      this.onReachWater = null;
      if (this.state === 'DRINK') {
        this.state = 'IDLE';
        this.timer = 0.5 + Math.random() * 0.7;
      }
    }

    startDrinking(): void {
      if (!this.drinkTarget) {
        this.state = 'IDLE';
        this.timer = 0.5;
        return;
      }
      if (this.drinkTarget.kind === 'fountain') {
        const exists = state.placedDecorations.some(
          d => d.type === 'fountain' && d.gx === this.drinkTarget?.gx && d.gy === this.drinkTarget?.gy
        );
        if (!exists) {
          this.cancelDrink();
          return;
        }
      }
      const reachPx = getBreedDrinkReachPx(this.breed);
      const isBowl = this.drinkTarget.kind === 'bowl';
      const alignedSpot = getSideDrinkSpot(
        this.drinkTarget.waterGx,
        this.drinkTarget.waterGy,
        isBowl ? reachPx : reachPx + 11.0,
        isBowl ? BOWL_DRINK_DY_PX : 0.5,
        this.gx,
        this.gy,
        isBowl ? 'bowl' : undefined
      );
      this.drinkTarget.standGx = alignedSpot.gx;
      this.drinkTarget.standGy = alignedSpot.gy;
      if (Math.hypot(alignedSpot.gx - this.gx, alignedSpot.gy - this.gy) < 0.35) {
        this.gx = alignedSpot.gx;
        this.gy = alignedSpot.gy;
      }
      const dogPos = gridToScreen(this.gx, this.gy);
      const waterPos = gridToScreen(this.drinkTarget.waterGx, this.drinkTarget.waterGy);
      if (Math.abs(waterPos.x - dogPos.x) > 0.5) {
        this.facingRight = waterPos.x >= dogPos.x;
      }
      this.state = 'DRINK';
      this.timer = 2.1 + Math.random() * 0.9;
    }

    finishDrink(): void {
      const target = this.drinkTarget;
      this.drinkTarget = null;
      this.onReachWater = null;
      this.drinkCooldown = 50 + Math.random() * 40;
      // Subtle hydration speed boost (+18% walk & dig pace for 18s, extended by water-loving breeds)
      const trait = getBreedTrait(this.breed);
      this.waterBoostTimer = 18 * (trait.drinkBoostDurationMult ?? 1);
      this.petBounce = 0.22;
      this.state = 'IDLE';
      this.timer = 0.4 + Math.random() * 0.5;

      const pos = gridToScreen(target ? target.waterGx : this.gx, target ? target.waterGy : this.gy);
      sfx.drink(getScreenPan(pos.x));
      const scale = getScale();
      for (let i = 0; i < 3; i++) {
        particles.push({
          x: pos.x + (Math.random() - 0.5) * 14 * scale,
          y: pos.y - 6 * scale,
          vx: (Math.random() - 0.5) * 26,
          vy: -24 - Math.random() * 18,
          life: 0.48,
          maxLife: 0.48,
          color: i % 2 === 0 ? '#81ecec' : '#dff9fb',
          size: 2.3 * scale
        });
      }
    }

    cancelEat(): void {
      if (this.treatTarget) {
        this.treatTarget.beingEaten = false;
      }
      this.treatTarget = null;
      this.onReachTreat = null;
      if (this.state === 'EAT') {
        this.state = 'IDLE';
        this.timer = 0.4 + Math.random() * 0.5;
      }
    }

    alertForTreat(treat: WorldTreat): void {
      const wasSleeping = this.state === 'SLEEP';
      if (wasSleeping) {
        this.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * (DAY_SLEEP_COOLDOWN_MAX_SEC - DAY_SLEEP_COOLDOWN_MIN_SEC);
        if (this.isNightSleep) {
          this.isNightSleep = false;
          this.nightSleepUntilMs = 0;
          this.nightSleepRollCooldown = 25 * 60 + Math.random() * 20 * 60;
        }
        this.facingRight = this.sleepFacingRight;
        this.petBounce = Math.max(this.petBounce, 0.4);
      } else if (this.state === 'LAY' || this.state === 'SIT') {
        this.facingRight = this.sleepFacingRight;
        this.petBounce = Math.max(this.petBounce, 0.3);
      } else {
        this.petBounce = Math.max(this.petBounce, 0.28);
      }

      // If mid-slide, let the dog finish sliding down; finishSlide() will immediately claim the waiting treat
      if (this.state === 'SLIDE_CLIMB' || this.state === 'SLIDE_DOWN') {
        return;
      }

      // If already eating or walking to another unconsumed treat, finish that one first; finishEat() chains the rest
      if (this.treatTarget && !this.treatTarget.consumed && (this.state === 'EAT' || this.onReachTreat)) {
        return;
      }

      this.cancelDrink();
      this.cancelSwim();
      this.onReachSlide = null;
      this.slideTarget = null;
      this.onReachToy = null;
      this.digOnArrival = false;
      this.clearNavPath();
      this.assignTreatTarget(treat);
    }

    assignTreatTarget(treat: WorldTreat): void {
      this.treatTarget = treat;
      const s = Math.max(0.01, getScale());
      const reachPx = getBreedTreatReachPx(this.breed);
      const dogPos = gridToScreen(this.gx, this.gy);
      const treatPos = gridToScreen(treat.gx, treat.gy);
      const horizSep = Math.abs(treatPos.x - dogPos.x) / s;
      const vertErr = Math.abs((dogPos.y - treatPos.y) / s - EAT_TREAT_DY_PX);

      if (Math.abs(treatPos.x - dogPos.x) > 0.5) {
        this.facingRight = treatPos.x >= dogPos.x;
      }

      // If treat landed right in front of the dog at a comfortable eating distance, enter EAT cleanly
      if (Math.abs(horizSep - reachPx) <= 10 && vertErr <= 10) {
        this.onReachTreat = null;
        this.state = 'EAT';
        return;
      }

      // Otherwise trot smoothly to a clear side spot beside the treat
      const standSpot = getSideDrinkSpot(treat.gx, treat.gy, reachPx, EAT_TREAT_DY_PX, this.gx, this.gy);
      this.setWalkTarget(standSpot.gx, standSpot.gy);
      this.onReachTreat = () => this.startEating();
      this.state = 'WALK';
    }

    tryClaimNextTreat(): boolean {
      const next = worldTreats.find(t => !t.consumed && t.ownerRosterId === this.rosterId);
      if (!next) return false;
      this.assignTreatTarget(next);
      return true;
    }

    startEating(): void {
      if (!this.treatTarget || this.treatTarget.consumed) {
        this.cancelEat();
        return;
      }
      const reachPx = getBreedTreatReachPx(this.breed);
      const alignedSpot = getSideDrinkSpot(this.treatTarget.gx, this.treatTarget.gy, reachPx, EAT_TREAT_DY_PX, this.gx, this.gy);
      if (Math.hypot(alignedSpot.gx - this.gx, alignedSpot.gy - this.gy) < 0.35) {
        this.gx = alignedSpot.gx;
        this.gy = alignedSpot.gy;
      }
      const dogPos = gridToScreen(this.gx, this.gy);
      const treatPos = gridToScreen(this.treatTarget.gx, this.treatTarget.gy);
      if (Math.abs(treatPos.x - dogPos.x) > 0.5) {
        this.facingRight = treatPos.x >= dogPos.x;
      }
      this.onReachTreat = null;
      this.state = 'EAT';
    }

    finishEat(): void {
      const target = this.treatTarget;
      if (target) {
        target.consumed = true;
        target.beingEaten = false;
      }
      this.treatTarget = null;
      this.onReachTreat = null;
      this.petBounce = 0.32;

      const pos = gridToScreen(this.gx, this.gy);
      sfx.eat(getScreenPan(pos.x));
      const scale = getScale();
      for (let i = 0; i < 3; i++) {
        particles.push({
          x: pos.x + (Math.random() - 0.5) * 18 * scale,
          y: pos.y - 20 * scale,
          vx: (Math.random() - 0.5) * 26,
          vy: -36 - Math.random() * 18,
          life: 0.72,
          maxLife: 0.72,
          color: i % 2 === 0 ? '#ff9ff3' : '#ffeaa7',
          size: i % 2 === 0 ? 4.6 : 3.2 * scale,
          isHeart: i % 2 === 0
        });
      }

      if (this.tryClaimNextTreat()) {
        return;
      }
      this.state = 'IDLE';
      this.timer = 0.4 + Math.random() * 0.5;
    }

    startSlideClimb(): void {
      if (!this.slideTarget) {
        this.state = 'IDLE';
        this.timer = 0.5;
        return;
      }
      const exists = state.placedDecorations.some(
        d => d.type === 'slide' && d.gx === this.slideTarget?.gx && d.gy === this.slideTarget?.gy
      );
      if (!exists) {
        this.cancelSlide();
        return;
      }
      this.state = 'SLIDE_CLIMB';
      this.slideProgress = 0;
      this.slideElevation = 0;
      this.slideTilt = 0;
    }

    finishSlide(): void {
      const target = this.slideTarget;
      const landGx = target ? Math.min(getGridSize() - 0.25, target.gx + 1.66) : this.gx;
      const landGy = target ? target.gy + 0.5 : this.gy;
      const safeLand = pushOutsideAllObstacles(landGx, landGy, 0.04);
      this.gx = safeLand.gx;
      this.gy = safeLand.gy;
      this.clearNavPath();
      this.slideTarget = null;
      this.slideProgress = 0;
      this.slideElevation = 0;
      this.slideTilt = 0;
      this.onReachSlide = null;
      this.slideCooldown = 16 + Math.random() * 8;
      this.slideRushTimer = SLIDE_RUSH_DURATION_SEC;
      this.petBounce = 0.42;
      if (!this.tryClaimNextTreat()) {
        this.state = 'IDLE';
        this.timer = 0.7 + Math.random() * 0.9;
      }

      const pos = gridToScreen(this.gx, this.gy);
      const scale = getScale();
      const trait = getBreedTrait(this.breed);
      sfx.slide(getScreenPan(pos.x));
      awardPlayMood(0.6, trait.playMoodBonus || 0);

      for (let i = 0; i < 5; i++) {
        particles.push({
          x: pos.x + (Math.random() - 0.5) * 20 * scale,
          y: pos.y - 16 * scale,
          vx: (Math.random() - 0.5) * 44,
          vy: -42 - Math.random() * 28,
          life: 0.72,
          maxLife: 0.72,
          color: i % 2 === 0 ? '#ffeaa7' : '#ff9ff3',
          size: i % 2 === 0 ? 3.5 : 4.5,
          isHeart: i % 2 === 1
        });
      }

      const entry = this.getRosterEntry();
      if (entry && entry.level < MAX_DOG_LEVEL) {
        const stats = getEffectiveBreedStats(entry, this.breed);
        const xpGain = Math.max(4, Math.round(BASE_SLIDE_XP * (trait.playXpMult ?? 1) * stats.quickLearner * getActiveXpBoostMult()));
        const leveledUp = grantDogXp(entry, xpGain);
        addFloatingText(pos.x, pos.y - 34 * scale, leveledUp ? 'Level Up! Slide Rush!' : `Slide Rush! +${xpGain} XP`, '#ffeaa7');
        if (leveledUp) {
          sfx.levelUp(getScreenPan(pos.x));
        }
        requestSave();
      } else {
        addFloatingText(pos.x, pos.y - 34 * scale, 'Slide Rush!', '#ffeaa7');
      }
      updateUI();
    }

    cancelSwim(): void {
      this.swimTarget = null;
      this.onReachSwim = null;
      this.swimFromPaint = false;
      if (this.state === 'SWIM' || this.state === 'SKATE') {
        this.state = 'IDLE';
        this.timer = 0.4 + Math.random() * 0.6;
      }
    }

    enterWaterFromPaint(tx: number, ty: number): void {
      if (this.state === 'SLIDE_CLIMB' || this.state === 'SLIDE_DOWN') return;
      if (isWaterFrozen()) return;
      if (this.state === 'SWIM' && this.swimTarget && this.swimTarget.tileGx === tx && this.swimTarget.tileGy === ty) {
        return;
      }
      this.cancelDrink();
      this.cancelEat();
      this.onReachToy = null;
      this.onReachSwim = null;
      this.isMagicDig = false;
      this.digOnArrival = false;
      this.isNightSleep = false;
      this.nightSleepUntilMs = 0;
      this.clearNavPath();
      this.swimTarget = { tileGx: tx, tileGy: ty, centerGx: tx + 0.5, centerGy: ty + 0.5 };
      this.startSwimming(true);
    }

    startSwimming(fromPlayerPaint = false): void {
      if (!this.swimTarget || isWaterFrozen()) {
        this.cancelSwim();
        return;
      }
      // Guarantee a dog NEVER begins swimming unless it is physically inside a liquid water tile
      if (!isLiquidWaterTile(this.gx, this.gy)) {
        this.cancelSwim();
        return;
      }
      const key = `${this.swimTarget.tileGx},${this.swimTarget.tileGy}`;
      if (state.tileMap[key] !== 'water' || isPointBlockedByObstacle(this.swimTarget.centerGx, this.swimTarget.centerGy, 0.08)) {
        this.cancelSwim();
        return;
      }
      this.swimFromPaint = fromPlayerPaint && this.swimCooldown > 0;
      this.state = 'SWIM';
      this.timer = SWIM_DURATION_MIN_SEC + Math.random() * (SWIM_DURATION_MAX_SEC - SWIM_DURATION_MIN_SEC);
      this.swimLapAngle = Math.random() * Math.PI * 2;
      this.swimLapDir = Math.random() < 0.5 ? 1 : -1;
      const pos = gridToScreen(this.gx, this.gy);
      const scale = getScale();
      sfx.swimSplash(getScreenPan(pos.x), 0.9);
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
        particles.push({
          x: pos.x + Math.cos(ang) * 8 * scale,
          y: pos.y - 3 * scale,
          vx: Math.cos(ang) * (24 + Math.random() * 18),
          vy: -22 - Math.random() * 20,
          life: 0.46,
          maxLife: 0.46,
          color: i % 2 === 0 ? '#dff9fb' : '#74d7ff',
          size: (2.2 + Math.random() * 1.1) * scale
        });
      }
    }

    finishSwim(): void {
      const skipXp = this.swimFromPaint;
      this.swimTarget = null;
      this.onReachSwim = null;
      this.swimFromPaint = false;
      this.swimCooldown = SWIM_COOLDOWN_MIN_SEC + Math.random() * (SWIM_COOLDOWN_MAX_SEC - SWIM_COOLDOWN_MIN_SEC);
      this.swimBoostTimer = SWIM_BOOST_DURATION_SEC;
      this.petBounce = 0.36;

      const pos = gridToScreen(this.gx, this.gy);
      const scale = getScale();
      const trait = getBreedTrait(this.breed);
      sfx.swimSplash(getScreenPan(pos.x), 0.72);
      awardPlayMood(0.45, trait.playMoodBonus || 0);

      for (let i = 0; i < 7; i++) {
        particles.push({
          x: pos.x + (Math.random() - 0.5) * 18 * scale,
          y: pos.y - 10 * scale,
          vx: (Math.random() - 0.5) * 52,
          vy: -32 - Math.random() * 28,
          life: 0.62,
          maxLife: 0.62,
          color: i % 3 === 0 ? '#ffeaa7' : (i % 2 === 0 ? '#74d7ff' : '#dff9fb'),
          size: (2.4 + Math.random() * 1.2) * scale
        });
      }

      const entry = this.getRosterEntry();
      if (!skipXp && entry && entry.level < MAX_DOG_LEVEL) {
        const stats = getEffectiveBreedStats(entry, this.breed);
        const xpGain = Math.max(4, Math.round(BASE_SWIM_XP * (trait.playXpMult ?? 1) * stats.quickLearner * getActiveXpBoostMult()));
        const leveledUp = grantDogXp(entry, xpGain);
        addFloatingText(
          pos.x,
          pos.y - 34 * scale,
          leveledUp ? 'Level Up! Swim Boost!' : `Swim Boost! +35% Bones`,
          leveledUp ? '#ffeaa7' : '#74d7ff'
        );
        if (leveledUp) {
          sfx.levelUp(getScreenPan(pos.x));
        }
        requestSave();
      } else {
        addFloatingText(pos.x, pos.y - 34 * scale, 'Swim Boost! +35% Bones', '#74d7ff');
      }

      if (!this.tryClaimNextTreat()) {
        // Trot happily back onto dry land to dig boosted bones!
        this.pickNewTarget();
      }
      updateUI();
    }

    startSkating(): void {
      if (!this.swimTarget || !isFrozenWaterTile(this.gx, this.gy)) {
        this.cancelSwim();
        return;
      }
      const key = `${this.swimTarget.tileGx},${this.swimTarget.tileGy}`;
      if (state.tileMap[key] !== 'water' || isPointBlockedByObstacle(this.swimTarget.centerGx, this.swimTarget.centerGy, 0.08)) {
        this.cancelSwim();
        return;
      }
      this.swimFromPaint = false;
      this.state = 'SKATE';
      this.timer = SWIM_DURATION_MIN_SEC + Math.random() * (SWIM_DURATION_MAX_SEC - SWIM_DURATION_MIN_SEC);
      this.swimLapAngle = Math.random() * Math.PI * 2;
      this.swimLapDir = Math.random() < 0.5 ? 1 : -1;
      if (!state.everSkatedOnIce) {
        state.everSkatedOnIce = true;
        refreshGoalBadges();
      }
      const pos = gridToScreen(this.gx, this.gy);
      const scale = getScale();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
        particles.push({
          x: pos.x + Math.cos(ang) * 8 * scale,
          y: pos.y + 1 * scale,
          vx: Math.cos(ang) * (20 + Math.random() * 16),
          vy: -16 - Math.random() * 16,
          life: 0.42,
          maxLife: 0.42,
          color: i % 2 === 0 ? '#ffffff' : '#bfefff',
          size: (2.0 + Math.random() * 1.0) * scale
        });
      }
    }

    finishSkate(): void {
      this.swimTarget = null;
      this.onReachSwim = null;
      this.swimFromPaint = false;
      this.swimCooldown = SWIM_COOLDOWN_MIN_SEC + Math.random() * (SWIM_COOLDOWN_MAX_SEC - SWIM_COOLDOWN_MIN_SEC);
      this.swimBoostTimer = SWIM_BOOST_DURATION_SEC;
      this.petBounce = 0.36;

      const pos = gridToScreen(this.gx, this.gy);
      const scale = getScale();
      const trait = getBreedTrait(this.breed);
      awardPlayMood(0.45, trait.playMoodBonus || 0);

      for (let i = 0; i < 7; i++) {
        particles.push({
          x: pos.x + (Math.random() - 0.5) * 18 * scale,
          y: pos.y - 10 * scale,
          vx: (Math.random() - 0.5) * 52,
          vy: -30 - Math.random() * 26,
          life: 0.62,
          maxLife: 0.62,
          color: i % 3 === 0 ? '#ffeaa7' : (i % 2 === 0 ? '#bfefff' : '#ffffff'),
          size: (2.4 + Math.random() * 1.1) * scale
        });
      }

      const entry = this.getRosterEntry();
      if (entry && entry.level < MAX_DOG_LEVEL) {
        const stats = getEffectiveBreedStats(entry, this.breed);
        const xpGain = Math.max(4, Math.round(BASE_SWIM_XP * (trait.playXpMult ?? 1) * stats.quickLearner * getActiveXpBoostMult()));
        const leveledUp = grantDogXp(entry, xpGain);
        addFloatingText(
          pos.x,
          pos.y - 34 * scale,
          leveledUp ? 'Level Up! Ice Glide!' : 'Ice Glide! +35% Bones',
          leveledUp ? '#ffeaa7' : '#bfefff'
        );
        if (leveledUp) {
          sfx.levelUp(getScreenPan(pos.x));
        }
        requestSave();
      } else {
        addFloatingText(pos.x, pos.y - 34 * scale, 'Ice Glide! +35% Bones', '#bfefff');
      }

      if (!this.tryClaimNextTreat()) {
        // Glide happily back onto dry land to dig boosted bones!
        this.pickNewTarget();
      }
      updateUI();
    }

    enterSleep(): void {
      if (this.waterBoostTimer > 0 || this.sleepCooldown > 0) {
        this.pickNewTarget();
        return;
      }
      this.cancelSlide();
      this.cancelDrink();
      this.cancelSwim();
      if (isNearSlideZone(this.gx, this.gy) || isNearWaterBowl(this.gx, this.gy) || isNearParkToy(this.gx, this.gy) || isPointBlockedByObstacle(this.gx, this.gy, 0.04) || isNearAnyWaterTile(this.gx, this.gy) || isSpotCrowdedByDog(this.gx, this.gy, this)) {
        this.pickNewTarget();
        return;
      }
      const trait = getBreedTrait(this.breed);
      this.digStreak = 0;
      this.isNightSleep = false;
      this.nightSleepUntilMs = 0;
      this.state = 'SLEEP';
      this.sleepFacingRight = this.facingRight;
      this.timer = (DAY_SLEEP_MIN_SEC + Math.random() * (DAY_SLEEP_MAX_SEC - DAY_SLEEP_MIN_SEC)) * (trait.napDurationMult ?? 1);
    }

    enterNightSleep(nowMs = Date.now()): void {
      if (this.waterBoostTimer > 0 || !isNightSleepWindow(nowMs)) {
        this.pickNewTarget();
        return;
      }
      this.cancelSlide();
      this.cancelDrink();
      this.cancelSwim();
      if (isNearSlideZone(this.gx, this.gy) || isNearWaterBowl(this.gx, this.gy) || isNearParkToy(this.gx, this.gy) || isPointBlockedByObstacle(this.gx, this.gy, 0.04) || isNearAnyWaterTile(this.gx, this.gy) || isSpotCrowdedByDog(this.gx, this.gy, this)) {
        this.pickNewTarget();
        return;
      }
      const msUntil7Am = getMsUntilSevenAm(nowMs);
      if (msUntil7Am <= 5000) {
        this.pickNewTarget();
        return;
      }
      const maxAllowedMs = Math.min(NIGHT_SLEEP_MAX_MS, msUntil7Am);
      const durationMs = maxAllowedMs <= NIGHT_SLEEP_MIN_MS
        ? maxAllowedMs
        : NIGHT_SLEEP_MIN_MS + Math.random() * (maxAllowedMs - NIGHT_SLEEP_MIN_MS);
      this.digStreak = 0;
      this.isNightSleep = true;
      this.nightSleepUntilMs = nowMs + durationMs;
      this.state = 'SLEEP';
      this.sleepFacingRight = this.facingRight;
      this.timer = durationMs / 1000;
    }

    enterSit(): void {
      this.cancelSlide();
      this.cancelDrink();
      this.cancelSwim();
      if (isNearSlideZone(this.gx, this.gy) || isNearWaterBowl(this.gx, this.gy) || isNearParkToy(this.gx, this.gy) || isPointBlockedByObstacle(this.gx, this.gy, 0.04) || isNearAnyWaterTile(this.gx, this.gy) || isSpotCrowdedByDog(this.gx, this.gy, this)) {
        this.pickNewTarget();
        return;
      }
      this.isNightSleep = false;
      this.nightSleepUntilMs = 0;
      this.state = 'SIT';
      this.sleepFacingRight = this.facingRight;
      this.timer = 3.2 + Math.random() * 3.3;
    }

    enterLayDown(): void {
      this.cancelSlide();
      this.cancelDrink();
      this.cancelSwim();
      if (isNearSlideZone(this.gx, this.gy) || isNearWaterBowl(this.gx, this.gy) || isNearParkToy(this.gx, this.gy) || isPointBlockedByObstacle(this.gx, this.gy, 0.04) || isNearAnyWaterTile(this.gx, this.gy) || isSpotCrowdedByDog(this.gx, this.gy, this)) {
        this.pickNewTarget();
        return;
      }
      this.isNightSleep = false;
      this.nightSleepUntilMs = 0;
      this.state = 'LAY';
      this.sleepFacingRight = this.facingRight;
      this.timer = 4.0 + Math.random() * 3.8;
    }

    getRosterEntry(): RosterEntry | null {
      return state.roster.find(r => r.id === this.rosterId) || null;
    }

    canBark(): boolean {
      return this.state !== 'SLEEP' && this.barkCooldown <= 0;
    }

    triggerBark(): boolean {
      if (!this.canBark()) return false;
      this.barkCooldown = DOG_BARK_MIN_COOLDOWN + Math.random() * (DOG_BARK_MAX_COOLDOWN - DOG_BARK_MIN_COOLDOWN);
      const pos = gridToScreen(this.gx, this.gy);
      sfx.bark(this.breed, getScreenPan(pos.x));
      const word = BARK_WORDS[Math.floor(Math.random() * BARK_WORDS.length)];
      barkPopups.push({
        dog: this,
        baseOffsetY: (-36 - this.slideElevation) * getScale(),
        fallbackX: pos.x,
        fallbackY: pos.y - (36 + this.slideElevation) * getScale(),
        text: word,
        age: 0,
        duration: BARK_TEXT_DURATION
      });
      return true;
    }

    pet(): void {
      const pos = gridToScreen(this.gx, this.gy);
      const scale = getScale();
      if (this.state === 'SLEEP') {
        this.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * (DAY_SLEEP_COOLDOWN_MAX_SEC - DAY_SLEEP_COOLDOWN_MIN_SEC);
        if (this.isNightSleep) {
          this.isNightSleep = false;
          this.nightSleepUntilMs = 0;
          this.nightSleepRollCooldown = 25 * 60 + Math.random() * 20 * 60;
        }
        this.state = 'IDLE';
        this.timer = 1.2;
      }
      this.petBounce = 0.45;
      sfx.pet(getScreenPan(pos.x));
      if (this.barkCooldown <= 3) {
        this.barkCooldown = 0;
        this.triggerBark();
      }

      for (let i = 0; i < 4; i++) {
        particles.push({
          x: pos.x + (Math.random() - 0.5) * 18 * scale,
          y: pos.y - (20 + this.slideElevation) * scale,
          vx: (Math.random() - 0.5) * 35,
          vy: -45 - Math.random() * 25,
          life: 0.75,
          maxLife: 0.75,
          color: '#ff7675',
          size: 5,
          isHeart: true
        });
      }

      const entry = this.getRosterEntry();
      const trait = getBreedTrait(this.breed);
      const petMoodAmt = trait.petMoodBonus ?? BASE_PET_HAPPINESS_GAIN;
      const nowMs = Date.now();
      let gaveHappiness = false;
      if (entry && getDogPetHappinessCooldownMs(entry, nowMs) <= 0) {
        entry.lastPetHappinessAt = nowMs;
        addPackHappiness(petMoodAmt);
        gaveHappiness = true;
      }

      if (this.petCooldown <= 0) {
        this.petCooldown = 3.0;
        state.totalPetsCount = (Number(state.totalPetsCount) || 0) + 1;
        recordDailyProgress('pets', 1);
        recordWeeklyParkCare('pet');
        if (entry && entry.level < MAX_DOG_LEVEL) {
          const stats = getEffectiveBreedStats(entry, this.breed);
          const packPetXpMult = 1 + getPackTraitBonuses().packPetXpAura;
          const xpGain = Math.max(
            2,
            Math.round(BASE_PET_XP * stats.quickLearner * getActiveXpBoostMult() * (trait.petXpMult ?? 1) * packPetXpMult)
          );
          const leveledUp = grantDogXp(entry, xpGain);
          const petMsg = leveledUp
            ? 'Level Up!'
            : gaveHappiness
              ? `+${xpGain} XP • +${petMoodAmt} Mood`
              : `+${xpGain} XP`;
          addFloatingText(
            pos.x,
            pos.y - (32 + this.slideElevation) * scale,
            petMsg,
            leveledUp ? '#ffeaa7' : '#ff9ff3',
            'center',
            leveledUp ? 'spark' : 'heart'
          );
          if (leveledUp) {
            sfx.levelUp(getScreenPan(pos.x));
          }
          requestSave();
        } else {
          const petMsg = gaveHappiness ? `+${petMoodAmt} Mood!` : 'Happy Pup!';
          addFloatingText(pos.x, pos.y - (32 + this.slideElevation) * scale, petMsg, '#ff9ff3', 'center', 'heart');
          if (gaveHappiness) {
            requestSave();
          }
        }
        updateUI();
      } else if (gaveHappiness) {
        addFloatingText(pos.x, pos.y - (32 + this.slideElevation) * scale, `+${petMoodAmt} Mood!`, '#ff9ff3', 'center', 'heart');
        requestSave();
        updateUI();
      }
    }

    pickNewTarget(): void {
      if (this.tryClaimNextTreat()) {
        return;
      }
      if (this.drinkCooldown <= 0 && !this.onReachToy) {
        const waterSource = getAvailableWaterSource(this);
        if (waterSource && Math.random() < 0.10) {
          this.slideTarget = null;
          this.onReachSlide = null;
          this.swimTarget = null;
          this.onReachSwim = null;
          this.drinkTarget = waterSource;
          this.setWalkTarget(waterSource.standGx, waterSource.standGy);
          this.onReachWater = () => this.startDrinking();
          this.state = 'WALK';
          return;
        }
      }
      if (this.slideCooldown <= 0 && !this.onReachToy) {
        const openSlide = getAvailableSlide(this);
        if (openSlide && Math.random() < 0.32) {
          const ladderGx = Math.max(0.24, openSlide.gx + 0.26);
          const ladderGy = openSlide.gy + 0.5;
          if (findNavPath(this.gx, this.gy, ladderGx, ladderGy) !== null) {
            this.drinkTarget = null;
            this.onReachWater = null;
            this.swimTarget = null;
            this.onReachSwim = null;
            this.slideTarget = { gx: openSlide.gx, gy: openSlide.gy };
            this.setWalkTarget(ladderGx, ladderGy);
            this.onReachSlide = () => this.startSlideClimb();
            this.state = 'WALK';
            return;
          }
        }
      }
      if (this.swimCooldown <= 0 && !this.onReachToy) {
        const swimSpot = getAvailableSwimSpot(this);
        const frozenNow = isWaterFrozen();
        if (
          swimSpot &&
          Math.random() < SWIM_TRIGGER_CHANCE &&
          (frozenNow
            ? isFrozenWaterTile(swimSpot.centerGx, swimSpot.centerGy)
            : isLiquidWaterTile(swimSpot.centerGx, swimSpot.centerGy)) &&
          findNavPath(this.gx, this.gy, swimSpot.centerGx, swimSpot.centerGy) !== null
        ) {
          this.slideTarget = null;
          this.onReachSlide = null;
          this.drinkTarget = null;
          this.onReachWater = null;
          this.setWalkTarget(swimSpot.centerGx, swimSpot.centerGy);
          this.swimTarget = swimSpot;
          this.onReachSwim = frozenNow ? () => this.startSkating() : () => this.startSwimming();
          this.state = 'WALK';
          return;
        }
      }
      this.slideTarget = null;
      this.onReachSlide = null;
      this.drinkTarget = null;
      this.onReachWater = null;
      this.swimTarget = null;
      this.onReachSwim = null;

      let chosen: { gx: number; gy: number } | null = null;
      let chosenPath: Array<{ gx: number; gy: number }> | null = null;

      // Sample open, reachable dry digging/strolling spots spaced away from obstacles, water edges, and other dogs
      const gridSize = getGridSize();
      for (let attempt = 0; attempt < 26; attempt++) {
        const rx = 0.62 + Math.random() * (gridSize - 1.24);
        const ry = 0.62 + Math.random() * (gridSize - 1.24);
        if (isPointBlockedByObstacle(rx, ry, 0.12)) continue;
        if (isNearWaterBowl(rx, ry, 0.72)) continue;
        if (isNearParkToy(rx, ry, attempt < 22 ? TOY_CLEAR_MARGIN : 0.50)) continue;
        if (isNearAnyWaterTile(rx, ry, attempt < 20 ? WATER_REST_MARGIN : 0.24)) continue;
        if (Math.hypot(rx - this.gx, ry - this.gy) < 0.55) continue;

        const minDogSpacing = attempt < 18 ? 0.88 : 0.64;
        const minTargetSpacing = attempt < 18 ? 0.78 : 0.56;
        const crowded = dogs.some(other =>
          other !== this &&
          (Math.hypot(other.gx - rx, other.gy - ry) < minDogSpacing ||
            Math.hypot(other.targetGx - rx, other.targetGy - ry) < minTargetSpacing)
        );
        if (crowded) continue;

        const path = findNavPath(this.gx, this.gy, rx, ry);
        if (path) {
          chosen = { gx: rx, gy: ry };
          chosenPath = path;
          break;
        }
      }

      // Guaranteed fallback in densely decorated or heavily water-painted parks: prefer shore-clear & toy-clear dry open cells first
      if (!chosen) {
        const reachable = getReachableOpenPositions(this.gx, this.gy).filter(
          p => Math.hypot(p.gx - this.gx, p.gy - this.gy) > 0.35
        );
        const shoreClearDry = reachable.filter(p => !isNearAnyWaterTile(p.gx, p.gy, WATER_REST_MARGIN) && !isNearWaterBowl(p.gx, p.gy, 0.72) && !isNearParkToy(p.gx, p.gy, TOY_CLEAR_MARGIN));
        const dryReachable = shoreClearDry.length > 0 ? shoreClearDry : reachable.filter(p => !isWaterTile(p.gx, p.gy) && !isNearParkToy(p.gx, p.gy, 0.50));
        const basePool = dryReachable.length > 0 ? dryReachable : reachable;
        if (basePool.length > 0) {
          const spread = basePool.filter(p =>
            dogs.every(other => other === this || Math.hypot(other.gx - p.gx, other.gy - p.gy) >= 0.62)
          );
          const pool = spread.length > 0 ? spread : basePool;
          const pick = pool[Math.floor(Math.random() * pool.length)];
          chosen = pick;
          chosenPath = findNavPath(this.gx, this.gy, pick.gx, pick.gy);
        }
      }

      if (chosen) {
        this.setWalkTarget(chosen.gx, chosen.gy);
        if (chosenPath && chosenPath.length > 0) {
          this.navWaypoints = chosenPath;
          this.navBuiltVersion = navCacheVersion;
          this.navRecalcCooldown = 0.45;
        }
        // Dogs stroll & explore more often than they dig, keeping bone flow paced and the park lifelike
        const digChance = getActiveTreatTypeCount() > 0 ? 0.62 : 0.42;
        this.digOnArrival = Math.random() < digChance;
        this.state = 'WALK';
      } else {
        // Completely boxed in: idle right where safe rather than stalling
        const safeHere = pushOutsideAllObstacles(this.gx, this.gy, 0.04);
        this.gx = safeHere.gx;
        this.gy = safeHere.gy;
        this.state = 'IDLE';
        this.timer = 1.2 + Math.random() * 1.4;
      }
    }

    update(dt: number): void {
      if (this.barkCooldown > 0) {
        this.barkCooldown = Math.max(0, this.barkCooldown - dt);
      }
      if (this.petCooldown > 0) {
        this.petCooldown = Math.max(0, this.petCooldown - dt);
      }
      if (this.petBounce > 0) {
        this.petBounce = Math.max(0, this.petBounce - dt);
      }
      if (this.slideCooldown > 0) {
        this.slideCooldown = Math.max(0, this.slideCooldown - dt);
      }
      if (this.slideRushTimer > 0) {
        this.slideRushTimer = Math.max(0, this.slideRushTimer - dt);
      }
      if (this.drinkCooldown > 0) {
        this.drinkCooldown = Math.max(0, this.drinkCooldown - dt);
      }
      if (this.waterBoostTimer > 0) {
        this.waterBoostTimer = Math.max(0, this.waterBoostTimer - dt);
      }
      if (this.swimCooldown > 0) {
        this.swimCooldown = Math.max(0, this.swimCooldown - dt);
      }
      if (this.swimBoostTimer > 0) {
        this.swimBoostTimer = Math.max(0, this.swimBoostTimer - dt);
      }
      if (this.whistleBoostTimer > 0) {
        this.whistleBoostTimer = Math.max(0, this.whistleBoostTimer - dt);
      }
      if (this.tapHypeTimer > 0) {
        this.tapHypeTimer = Math.max(0, this.tapHypeTimer - dt);
      }
      if (this.navRecalcCooldown > 0) {
        this.navRecalcCooldown = Math.max(0, this.navRecalcCooldown - dt);
      }
      if (this.sleepCooldown > 0) {
        this.sleepCooldown = Math.max(0, this.sleepCooldown - dt);
      }
      if (this.nightSleepRollCooldown > 0) {
        this.nightSleepRollCooldown = Math.max(0, this.nightSleepRollCooldown - dt);
      }
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkTimer = 2.6 + Math.random() * 4.2;
      }

      const cfg = BREED_CONFIG[this.breed] || BREED_CONFIG.aussie;
      const trait = getBreedTrait(this.breed);
      const packTraits = getPackTraitBonuses();
      const treasureBonuses = getPerkMultipliers();
      const { workBonus } = treasureBonuses;
      const weather = getCurrentWeather();
      const weatherMatch = getMatchingWeatherAffinity(trait, weather.id);
      const moodInfo = getPackHappinessInfo();

      const baconPaceMult = getActiveBaconPaceMult();
      const decorPaceMult = getDecorBonuses().paceMult;
      const hydrationPaceMult = this.waterBoostTimer > 0 ? 1.18 : 1;
      const slideRushPaceMult = this.slideRushTimer > 0 ? 1 + SLIDE_RUSH_PACE_BONUS : 1;
      const whistlePaceMult = this.whistleBoostTimer > 0 ? 1 + (trait.whistlePaceBonus || 0) : 1;
      const tapHypePaceMult = this.tapHypeTimer > 0 ? 1 + (trait.tapHypePaceBonus || 0) : 1;
      const weatherTraitPaceMult = weatherMatch?.paceBonus ? 1 + weatherMatch.paceBonus : 1;
      const expandedWalkMult = state.parkExpanded ? 1 + PARK_EXPANSION_WALK_BONUS : 1;
      const visualPace =
        Math.min(1.6, 1 + Math.log1p(Math.max(0, workBonus - 1)) * 0.25) *
        weather.digSpeedMult *
        moodInfo.paceMult *
        baconPaceMult *
        decorPaceMult *
        treasureBonuses.paceMult *
        hydrationPaceMult *
        slideRushPaceMult *
        (1 + packTraits.packPaceAura) *
        weatherTraitPaceMult *
        whistlePaceMult *
        tapHypePaceMult;
      const inWaterNow =
        this.state !== 'SLIDE_CLIMB' &&
        this.state !== 'SLIDE_DOWN' &&
        isLiquidWaterTile(this.gx, this.gy);
      const onFrozenIceNow =
        this.state !== 'SLIDE_CLIMB' &&
        this.state !== 'SLIDE_DOWN' &&
        isFrozenWaterTile(this.gx, this.gy);
      if (inWaterNow && !state.everSwamInPond) {
        state.everSwamInPond = true;
        refreshGoalBadges();
      }
      if (onFrozenIceNow && (this.state === 'WALK' || this.state === 'SKATE') && !state.everSkatedOnIce) {
        state.everSkatedOnIce = true;
        refreshGoalBadges();
      }
      const walkSpeed = (cfg.walkMult || 1.1) * expandedWalkMult * weather.walkSpeedMult * visualPace;

      this.animPhase += dt * (
        this.state === 'SWIM' || inWaterNow
          ? 11.2
          : onFrozenIceNow && (this.state === 'WALK' || this.state === 'SKATE')
            ? 5.6 * Math.min(1.4, visualPace)
            : this.state === 'WALK' || this.state === 'SLIDE_CLIMB'
              ? 9 * Math.min(1.45, visualPace)
              : this.state === 'SLEEP'
                ? 1.4
                : this.state === 'LAY' || this.state === 'SIT'
                  ? 2.2
                  : this.state === 'DRINK'
                    ? 7.4
                    : this.state === 'EAT'
                      ? 7.8
                      : 5 * Math.min(1.35, visualPace)
      );
      this.wagPhase += dt * (
        this.state === 'SLEEP' && !inWaterNow
          ? 1.4
          : this.state === 'LAY' && !inWaterNow
            ? 3.2 * moodInfo.wagMult
            : this.state === 'SIT' && !inWaterNow
              ? 4.4 * moodInfo.wagMult
              : this.state === 'SLIDE_DOWN' || this.state === 'SWIM' || inWaterNow || (onFrozenIceNow && (this.state === 'WALK' || this.state === 'SKATE'))
                ? 10.5 * moodInfo.wagMult
                : this.state === 'EAT'
                  ? 8.4 * moodInfo.wagMult
                  : this.state === 'DRINK'
                    ? 6.4 * moodInfo.wagMult
                    : 5.2 * moodInfo.wagMult
      );

      if (moodInfo.tier === 'ecstatic' && this.state !== 'SLEEP' && Math.random() < dt * 0.45) {
        const p = gridToScreen(this.gx, this.gy);
        const s = getScale();
        particles.push({
          x: p.x + (Math.random() - 0.5) * 14 * s,
          y: p.y - (24 + this.slideElevation) * s,
          vx: (Math.random() - 0.5) * 14,
          vy: -24 - Math.random() * 14,
          life: 0.8,
          maxLife: 0.8,
          color: '#ff9ff3',
          size: 4,
          isHeart: true
        });
      }

      // Subtle refreshed aqua-gold water shimmer droplets while Swim / Ice Glide Boost (+35% Bones) is active
      if (this.swimBoostTimer > 0 && this.state !== 'SWIM' && this.state !== 'SKATE' && this.state !== 'SLEEP' && Math.random() < dt * 1.4) {
        const p = gridToScreen(this.gx, this.gy);
        const s = getScale();
        particles.push({
          x: p.x + (Math.random() - 0.5) * 16 * s,
          y: p.y - (14 + this.slideElevation) * s,
          vx: (Math.random() - 0.5) * 18,
          vy: -18 - Math.random() * 14,
          life: 0.55,
          maxLife: 0.55,
          color: Math.random() < 0.45 ? '#ffeaa7' : '#74d7ff',
          size: 2.2 * s
        });
      }

      if (this.state === 'SWIM') {
        if (!this.swimTarget || !isLiquidWaterTile(this.gx, this.gy)) {
          this.cancelSwim();
          return;
        }
        const tx = this.swimTarget.tileGx;
        const ty = this.swimTarget.tileGy;
        if (state.tileMap[`${tx},${ty}`] !== 'water' || isPointBlockedByObstacle(tx + 0.5, ty + 0.5, 0.08)) {
          this.cancelSwim();
          return;
        }

        // Expand swim lap gently into connected unobstructed adjacent liquid water tiles for natural pond gliding
        const waterCanGo = (nx: number, ny: number): boolean =>
          isLiquidWaterTile(nx + 0.5, ny + 0.5) && !isPointBlockedByObstacle(nx + 0.5, ny + 0.5, 0.08);
        const minGx = tx + (waterCanGo(tx - 1, ty) ? -0.18 : 0.28);
        const maxGx = tx + (waterCanGo(tx + 1, ty) ? 1.18 : 0.72);
        const minGy = ty + (waterCanGo(tx, ty - 1) ? -0.18 : 0.28);
        const maxGy = ty + (waterCanGo(tx, ty + 1) ? 1.18 : 0.72);

        const lapCenterX = (minGx + maxGx) * 0.5;
        const lapCenterY = (minGy + maxGy) * 0.5;
        const radiusX = Math.max(0.16, (maxGx - minGx) * 0.42);
        const radiusY = Math.max(0.16, (maxGy - minGy) * 0.42);

        const prevGx = this.gx;
        const prevGy = this.gy;
        this.swimLapAngle += dt * 1.35 * this.swimLapDir;
        const goalGx = lapCenterX + Math.cos(this.swimLapAngle) * radiusX;
        const goalGy = lapCenterY + Math.sin(this.swimLapAngle * 1.15) * radiusY;
        const blend = Math.min(1, dt * 3.6);
        const candGx = this.gx + (goalGx - this.gx) * blend;
        const candGy = this.gy + (goalGy - this.gy) * blend;
        if (isWaterTile(candGx, candGy) && !isPointBlockedByObstacle(candGx, candGy, 0.04)) {
          this.gx = candGx;
          this.gy = candGy;
        }

        const stepGx = this.gx - prevGx;
        const stepGy = this.gy - prevGy;
        if (Math.hypot(stepGx, stepGy) > 0.0005) {
          const sx = getGridVectorScreenX(stepGx, stepGy);
          if (Math.abs(sx) > 0.002 && this.faceFlipCooldown <= 0) {
            const wantRight = sx >= 0;
            if (wantRight !== this.facingRight) {
              this.facingRight = wantRight;
              this.faceFlipCooldown = 0.24;
            }
          }
        }
        if (this.faceFlipCooldown > 0) this.faceFlipCooldown = Math.max(0, this.faceFlipCooldown - dt);

        // Joyful paddling splash droplets around chest & kicking paws
        if (Math.random() < dt * 11) {
          const p = gridToScreen(this.gx, this.gy);
          const s = getScale();
          const frontSide = this.facingRight ? 1 : -1;
          particles.push({
            x: p.x + (frontSide * (5 + Math.random() * 8) + (Math.random() - 0.5) * 8) * s,
            y: p.y - (2 + Math.random() * 4) * s,
            vx: frontSide * (10 + Math.random() * 18) + (Math.random() - 0.5) * 16,
            vy: -14 - Math.random() * 16,
            life: 0.36,
            maxLife: 0.36,
            color: Math.random() < 0.55 ? '#dff9fb' : '#74d7ff',
            size: (1.7 + Math.random() * 1.1) * s
          });
        }

        this.timer -= dt;
        if (this.timer <= 0) {
          this.finishSwim();
        }
        return;
      }

      if (this.state === 'SKATE') {
        if (!this.swimTarget || !isFrozenWaterTile(this.gx, this.gy)) {
          this.cancelSwim();
          return;
        }
        const tx = this.swimTarget.tileGx;
        const ty = this.swimTarget.tileGy;
        if (state.tileMap[`${tx},${ty}`] !== 'water' || isPointBlockedByObstacle(tx + 0.5, ty + 0.5, 0.08)) {
          this.cancelSwim();
          return;
        }

        // Expand skating rink smoothly into connected unobstructed adjacent frozen pond tiles for playful figure-8 glides
        const iceCanGo = (nx: number, ny: number): boolean =>
          isFrozenWaterTile(nx + 0.5, ny + 0.5) && !isPointBlockedByObstacle(nx + 0.5, ny + 0.5, 0.08);
        const minGx = tx + (iceCanGo(tx - 1, ty) ? -0.22 : 0.26);
        const maxGx = tx + (iceCanGo(tx + 1, ty) ? 1.22 : 0.74);
        const minGy = ty + (iceCanGo(tx, ty - 1) ? -0.22 : 0.26);
        const maxGy = ty + (iceCanGo(tx, ty + 1) ? 1.22 : 0.74);

        const lapCenterX = (minGx + maxGx) * 0.5;
        const lapCenterY = (minGy + maxGy) * 0.5;
        const radiusX = Math.max(0.18, (maxGx - minGx) * 0.44);
        const radiusY = Math.max(0.18, (maxGy - minGy) * 0.44);

        const prevGx = this.gx;
        const prevGy = this.gy;
        this.swimLapAngle += dt * 1.75 * this.swimLapDir;
        const goalGx = lapCenterX + Math.cos(this.swimLapAngle) * radiusX;
        const goalGy = lapCenterY + Math.sin(this.swimLapAngle * 1.35) * radiusY;
        const blend = Math.min(1, dt * 4.4);
        const candGx = this.gx + (goalGx - this.gx) * blend;
        const candGy = this.gy + (goalGy - this.gy) * blend;
        if (isFrozenWaterTile(candGx, candGy) && !isPointBlockedByObstacle(candGx, candGy, 0.04)) {
          this.gx = candGx;
          this.gy = candGy;
        }

        const stepGx = this.gx - prevGx;
        const stepGy = this.gy - prevGy;
        const stepLen = Math.hypot(stepGx, stepGy);
        if (stepLen > 0.0005) {
          this.moveDirGx = stepGx / stepLen;
          this.moveDirGy = stepGy / stepLen;
          const sx = getGridVectorScreenX(stepGx, stepGy);
          if (Math.abs(sx) > 0.002 && this.faceFlipCooldown <= 0) {
            const wantRight = sx >= 0;
            if (wantRight !== this.facingRight) {
              this.facingRight = wantRight;
              this.faceFlipCooldown = 0.22;
            }
          }
        }
        if (this.faceFlipCooldown > 0) this.faceFlipCooldown = Math.max(0, this.faceFlipCooldown - dt);

        // Crisp frosty skate spray & crystalline ice sparkles trailing behind paws
        if (Math.random() < dt * 12) {
          const p = gridToScreen(this.gx, this.gy);
          const s = getScale();
          const backSide = this.facingRight ? -1 : 1;
          particles.push({
            x: p.x + (backSide * (6 + Math.random() * 7) + (Math.random() - 0.5) * 6) * s,
            y: p.y + (1 + Math.random() * 2) * s,
            vx: backSide * (14 + Math.random() * 16) + (Math.random() - 0.5) * 10,
            vy: -10 - Math.random() * 12,
            life: 0.34,
            maxLife: 0.34,
            color: Math.random() < 0.6 ? '#ffffff' : '#bfefff',
            size: (1.5 + Math.random() * 1.0) * s
          });
        }

        this.timer -= dt;
        if (this.timer <= 0) {
          this.finishSkate();
        }
        return;
      }

      if (this.state === 'SLIDE_CLIMB') {
        if (!this.slideTarget) {
          this.cancelSlide();
          return;
        }
        const pStart = getCenteredTilePos(this.slideTarget.gx, this.slideTarget.gy);
        const pEnd = getCenteredTilePos(this.slideTarget.gx + 1, this.slideTarget.gy);
        this.facingRight = pEnd.x >= pStart.x;

        this.slideProgress = Math.min(1, this.slideProgress + dt / 0.68);
        const t = this.slideProgress;
        if (t <= 0.8) {
          const climbT = t / 0.8;
          this.gx = this.slideTarget.gx + 0.26 + climbT * 0.38;
          this.slideElevation = climbT * 38 + Math.abs(Math.sin(climbT * Math.PI * 4)) * 2.2;
          this.slideTilt = -0.22 * (1 - climbT * 0.65);
        } else {
          const hopT = (t - 0.8) / 0.2;
          this.gx = this.slideTarget.gx + 0.64 + hopT * 0.14;
          this.slideElevation = 38 + Math.sin(hopT * Math.PI) * 3;
          this.slideTilt = -0.07 * (1 - hopT) + 0.12 * hopT;
        }
        this.gy = this.slideTarget.gy + 0.5;

        if (this.slideProgress >= 1) {
          this.state = 'SLIDE_DOWN';
          this.slideProgress = 0;
          sfx.gather();
        }
        return;
      }

      if (this.state === 'SLIDE_DOWN') {
        if (!this.slideTarget) {
          this.cancelSlide();
          return;
        }
        const pStart = getCenteredTilePos(this.slideTarget.gx, this.slideTarget.gy);
        const pEnd = getCenteredTilePos(this.slideTarget.gx + 1, this.slideTarget.gy);
        this.facingRight = pEnd.x >= pStart.x;

        this.slideProgress = Math.min(1, this.slideProgress + dt / 0.72);
        const t = this.slideProgress;
        const u = 0.22 * t + 0.78 * t * t;
        const omu = 1 - u;

        // Exact Quadratic Bezier matching drawDogSlide chute curve (deckFront -> chuteCtrl -> chuteFoot)
        const gx0 = this.slideTarget.gx + 0.78;
        const gx1 = this.slideTarget.gx + 1.12;
        const gx2 = this.slideTarget.gx + 1.66;
        this.gx = omu * omu * gx0 + 2 * omu * u * gx1 + u * u * gx2;
        this.gy = this.slideTarget.gy + 0.5;
        this.slideElevation = omu * omu * 38 + 2 * omu * u * 9.12 + u * u * 0;
        this.slideTilt = 0.34 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.85);

        if (Math.random() < 0.45) {
          const p = gridToScreen(this.gx, this.gy);
          const s = getScale();
          particles.push({
            x: p.x + (Math.random() - 0.5) * 10 * s,
            y: p.y - (this.slideElevation + 8) * s,
            vx: (this.facingRight ? -18 : 18) + (Math.random() - 0.5) * 12,
            vy: -14 - Math.random() * 14,
            life: 0.36,
            maxLife: 0.36,
            color: '#ffeaa7',
            size: 2.6 * s
          });
        }

        if (this.slideProgress >= 1) {
          this.finishSlide();
        }
        return;
      }

      if (this.state === 'DRINK') {
        if (!this.drinkTarget) {
          this.cancelDrink();
          return;
        }
        if (this.drinkTarget.kind === 'fountain') {
          const exists = state.placedDecorations.some(
            d => d.type === 'fountain' && d.gx === this.drinkTarget?.gx && d.gy === this.drinkTarget?.gy
          );
          if (!exists) {
            this.cancelDrink();
            return;
          }
        }
        const sNow = Math.max(0.01, getScale());
        const isBowl = this.drinkTarget.kind === 'bowl';
        const reachPx = getBreedDrinkReachPx(this.breed);
        const desiredSidePx = isBowl ? reachPx : reachPx + 11.0;
        const desiredDyPx = isBowl ? BOWL_DRINK_DY_PX : 0.5;
        let dogPos = gridToScreen(this.gx, this.gy);
        const waterPos = gridToScreen(this.drinkTarget.waterGx, this.drinkTarget.waterGy);
        const curHorizSep = Math.abs(dogPos.x - waterPos.x) / sNow;
        const curVertErr = Math.abs((dogPos.y - waterPos.y) / sNow - desiredDyPx);
        if (curVertErr > 0.8 || Math.abs(curHorizSep - desiredSidePx) > 1.0) {
          const liveSpot = getSideDrinkSpot(
            this.drinkTarget.waterGx,
            this.drinkTarget.waterGy,
            desiredSidePx,
            desiredDyPx,
            this.gx,
            this.gy,
            isBowl ? 'bowl' : undefined
          );
          const blend = Math.min(1, dt * 10);
          this.gx += (liveSpot.gx - this.gx) * blend;
          this.gy += (liveSpot.gy - this.gy) * blend;
          dogPos = gridToScreen(this.gx, this.gy);
        }
        if (Math.abs(waterPos.x - dogPos.x) > 0.5) {
          this.facingRight = waterPos.x >= dogPos.x;
        }
        if (Math.sin(this.animPhase * 2.6) > 0.25 && Math.random() < dt * 7.5) {
          const s = getScale();
          const splashX = this.drinkTarget.kind === 'fountain'
            ? waterPos.x + (this.facingRight ? -10 : 10) * s + (Math.random() - 0.5) * 6 * s
            : waterPos.x + (Math.random() - 0.5) * 7 * s;
          particles.push({
            x: splashX,
            y: waterPos.y - 3.6 * s,
            vx: (Math.random() - 0.5) * 20,
            vy: -15 - Math.random() * 14,
            life: 0.34,
            maxLife: 0.34,
            color: Math.random() < 0.5 ? '#81ecec' : '#dff9fb',
            size: 1.9 * s
          });
        }
        this.timer -= dt;
        if (this.timer <= 0) {
          this.finishDrink();
        }
        return;
      }

      if (this.state === 'EAT') {
        const treat = this.treatTarget;
        if (!treat || treat.consumed) {
          this.cancelEat();
          return;
        }
        const sNow = Math.max(0.01, getScale());
        const reachPx = getBreedTreatReachPx(this.breed);
        const desiredDyPx = EAT_TREAT_DY_PX;
        let dogPos = gridToScreen(this.gx, this.gy);
        const treatPos = gridToScreen(treat.gx, treat.gy);
        const curHorizSep = Math.abs(dogPos.x - treatPos.x) / sNow;
        const curVertErr = Math.abs((dogPos.y - treatPos.y) / sNow - desiredDyPx);
        if (curVertErr > 1.6 || Math.abs(curHorizSep - reachPx) > 1.8) {
          const liveSpot = getSideDrinkSpot(treat.gx, treat.gy, reachPx, desiredDyPx, this.gx, this.gy);
          const blend = Math.min(1, dt * 11);
          this.gx += (liveSpot.gx - this.gx) * blend;
          this.gy += (liveSpot.gy - this.gy) * blend;
          dogPos = gridToScreen(this.gx, this.gy);
        }
        if (Math.abs(treatPos.x - dogPos.x) > 0.5) {
          this.facingRight = treatPos.x >= dogPos.x;
        }

        if (!treat.landed) {
          treat.beingEaten = false;
          return;
        }

        treat.beingEaten = true;
        treat.eatElapsed += dt;

        // Crumb / cream / sparkle nibbles popping up in sync with each munch
        if (Math.sin(this.animPhase * 3.1) > 0.35 && Math.random() < dt * 7.8) {
          const crumbs = WORLD_TREAT_CONFIG[treat.kind].crumbs;
          const col = crumbs[Math.floor(Math.random() * crumbs.length)];
          particles.push({
            x: treatPos.x + (Math.random() - 0.5) * 9 * sNow,
            y: treatPos.y - (3 + Math.random() * 4) * sNow,
            vx: (Math.random() - 0.5) * 28,
            vy: -18 - Math.random() * 18,
            life: 0.36,
            maxLife: 0.36,
            color: col,
            size: (1.8 + Math.random() * 1.1) * sNow
          });
        }

        if (treat.eatElapsed >= treat.eatDuration) {
          this.finishEat();
        }
        return;
      }

      if (inWaterNow && (this.state === 'SLEEP' || this.state === 'SIT' || this.state === 'LAY' || this.state === 'DIG')) {
        this.enterWaterFromPaint(Math.floor(this.gx), Math.floor(this.gy));
        return;
      }

      if (this.state === 'SLEEP') {
        this.facingRight = this.sleepFacingRight;
        if (this.isNightSleep) {
          const nowMs = Date.now();
          this.timer = Math.max(0, (this.nightSleepUntilMs - nowMs) / 1000);
          if (nowMs >= this.nightSleepUntilMs || !isNightSleepWindow(nowMs)) {
            this.isNightSleep = false;
            this.nightSleepUntilMs = 0;
            this.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * (DAY_SLEEP_COOLDOWN_MAX_SEC - DAY_SLEEP_COOLDOWN_MIN_SEC);
            this.nightSleepRollCooldown = isNightSleepWindow(nowMs)
              ? 30 * 60 + Math.random() * 20 * 60
              : 0;
            this.state = 'IDLE';
            this.timer = 1.0 + Math.random() * 1.4;
          }
        } else {
          this.timer -= dt * baconPaceMult;
          if (this.timer <= 0) {
            this.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * (DAY_SLEEP_COOLDOWN_MAX_SEC - DAY_SLEEP_COOLDOWN_MIN_SEC);
            this.state = 'IDLE';
            this.timer = 1.0 + Math.random() * 1.4;
          }
        }
      } else if (this.state === 'SIT') {
        this.facingRight = this.sleepFacingRight;
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = 'IDLE';
          this.timer = 0.9 + Math.random() * 1.1;
        }
      } else if (this.state === 'LAY') {
        this.facingRight = this.sleepFacingRight;
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = 'IDLE';
          this.timer = 1.0 + Math.random() * 1.2;
        }
      } else if (this.state === 'IDLE') {
        if (this.tryClaimNextTreat()) {
          return;
        }
        if ((inWaterNow || onFrozenIceNow || isNearParkToy(this.gx, this.gy, 0.60)) && this.timer > 0.35) {
          this.timer = 0.35;
        }
        this.timer -= dt * visualPace;
        if (this.timer <= 0) {
          const nowMs = Date.now();
          const clearGround = !isNearSlideZone(this.gx, this.gy) && !isNearWaterBowl(this.gx, this.gy) && !isNearParkToy(this.gx, this.gy) && !isPointBlockedByObstacle(this.gx, this.gy, 0.04) && !isNearAnyWaterTile(this.gx, this.gy) && !isSpotCrowdedByDog(this.gx, this.gy, this);

          // Overnight (9:00 PM - 7:00 AM): flat 50% chance to curl up for up to 2 hours straight
          if (
            clearGround &&
            this.waterBoostTimer <= 0 &&
            this.nightSleepRollCooldown <= 0 &&
            isNightSleepWindow(nowMs)
          ) {
            if (Math.random() < NIGHT_SLEEP_CHANCE) {
              this.enterNightSleep(nowMs);
              return;
            }
            this.nightSleepRollCooldown = 20 * 60 + Math.random() * 15 * 60;
          }

          if (clearGround) {
            const napChance = (this.waterBoostTimer <= 0 && this.sleepCooldown <= 0)
              ? Math.min(0.32, 0.14 * (trait.napChanceMult ?? 1))
              : 0;
            const sitChance = 0.20;
            const layChance = 0.16;
            const roll = Math.random();
            if (roll < napChance) {
              this.enterSleep();
              return;
            }
            if (roll < napChance + sitChance) {
              this.enterSit();
              return;
            }
            if (roll < napChance + sitChance + layChance) {
              this.enterLayDown();
              return;
            }
          }
          this.pickNewTarget();
        }
      } else if (this.state === 'WALK') {
        // Ensure final destination never lies inside a solid park obstacle
        const ignoreObsKey = this.drinkTarget?.kind === 'bowl' ? 'bowl' : undefined;
        if (!this.slideTarget && isPointBlockedByObstacle(this.targetGx, this.targetGy, 0.02, ignoreObsKey)) {
          const safeT = pushOutsideAllObstacles(this.targetGx, this.targetGy, 0.06);
          this.setWalkTarget(safeT.gx, safeT.gy);
        }

        const dx = this.targetGx - this.gx;
        const dy = this.targetGy - this.gy;
        const dist = Math.hypot(dx, dy);

        const arriveDist = this.onReachToy ? 0.24 : 0.09;
        if (dist < arriveDist) {
          if (!this.onReachToy) {
            this.gx = this.targetGx;
            this.gy = this.targetGy;
          }
          this.clearNavPath();

          if (this.onReachSlide) {
            const cb = this.onReachSlide;
            this.onReachSlide = null;
            cb();
            return;
          }

          if (this.onReachWater) {
            const cb = this.onReachWater;
            this.onReachWater = null;
            cb();
            return;
          }

          if (this.onReachSwim) {
            const cb = this.onReachSwim;
            this.onReachSwim = null;
            if (isLiquidWaterTile(this.gx, this.gy) || isFrozenWaterTile(this.gx, this.gy)) {
              cb();
              return;
            }
            this.cancelSwim();
          }

          if (this.onReachTreat) {
            const cb = this.onReachTreat;
            this.onReachTreat = null;
            cb();
            return;
          }

          if (this.onReachToy) {
            const cb = this.onReachToy;
            this.onReachToy = null;
            cb();
            return;
          }

          if (!this.digOnArrival || isWaterTile(this.gx, this.gy) || isNearParkToy(this.gx, this.gy, 0.56)) {
            this.digOnArrival = false;
            const clearSpot = !isNearSlideZone(this.gx, this.gy) && !isNearWaterBowl(this.gx, this.gy) && !isNearParkToy(this.gx, this.gy) && !isPointBlockedByObstacle(this.gx, this.gy, 0.04) && !isNearAnyWaterTile(this.gx, this.gy) && !isSpotCrowdedByDog(this.gx, this.gy, this);
            const postWalkRoll = Math.random();
            if (clearSpot && postWalkRoll < 0.35) {
              this.enterSit();
            } else if (clearSpot && postWalkRoll < 0.55) {
              this.enterLayDown();
            } else {
              this.state = 'IDLE';
              this.timer = isNearParkToy(this.gx, this.gy, 0.60) ? 0.35 : (1.4 + Math.random() * 1.8);
            }
            return;
          }

          this.digOnArrival = false;
          this.state = 'DIG';
          this.digCount += 1;
          const anyTreatActive = getActiveTreatTypeCount() > 0;
          const digRateMult =
            1 +
            (trait.digSpeedBonus || 0) +
            (anyTreatActive ? (trait.treatDigSpeedBonus || 0) : 0) +
            packTraits.packDigSpeedAura;
          if (trait.quickBurrowEvery && this.digCount % trait.quickBurrowEvery === 0) {
            this.timer = 0.25;
            const burrowPos = gridToScreen(this.gx, this.gy);
            addFloatingText(burrowPos.x, burrowPos.y - 32 * getScale(), 'Quick Burrow!', '#55efc4');
          } else {
            this.timer = (cfg.digSec || 1.0) / (visualPace * digRateMult);
          }

          const { magicBonus, treasureOddsMult } = getPerkMultipliers();
          const decorMagic = getDecorBonuses().magicAdd;
          const moodMagic = getPackHappinessInfo().magicAdd;
          const magicChanceTotal = Math.min(
            MAX_MAGIC_CHANCE,
            state.magicChance +
              magicBonus +
              decorMagic +
              weather.magicAdd +
              moodMagic +
              packTraits.packMagicAura +
              (weatherMatch?.magicAdd || 0) +
              (cfg.magicBonus || 0)
          );
          this.isMagicDig = state.kongTimer > 0 ? false : Math.random() < magicChanceTotal;

          const treasureChance =
            (cfg.treasureChance || BASE_TREASURE_CHANCE) *
            weather.treasureMult *
            treasureOddsMult *
            (trait.personalTreasureMult ?? 1) *
            (1 + packTraits.packTreasureAura);
          if (!state.isDraftingPerk) {
            const pityProg = Math.max(0, Number(state.treasurePityProgress) || 0);
            const effectiveTreasureChance = pityProg >= TREASURE_PITY_HARD_CAP
              ? 1
              : Math.min(1, treasureChance * getTreasurePityMultiplier(pityProg));
            if (Math.random() < effectiveTreasureChance) {
              state.treasurePityProgress = 0;
              triggerPerkDraft();
            } else {
              state.treasurePityProgress = Math.min(TREASURE_PITY_HARD_CAP, pityProg + treasureChance);
            }
          }
        } else {
          // Lazily compute or refresh cached A* waypoints only when needed
          if (this.navWaypoints.length === 0 || this.navBuiltVersion !== navCacheVersion) {
            const ok = this.computeNavPath(false);
            if (!ok) {
              this.cancelSlide();
              this.cancelDrink();
              this.cancelSwim();
              this.cancelEat();
              this.onReachToy = null;
              this.pickNewTarget();
              return;
            }
          }

          // Advance through reached intermediate waypoints (tighter turn radius near ponds so corners aren't clipped)
          while (this.navWaypoints.length > 1) {
            const wp = this.navWaypoints[0];
            const reachRadius = isNearWaterTile(wp.gx, wp.gy, 0.28) ? 0.10 : 0.18;
            if (Math.hypot(wp.gx - this.gx, wp.gy - this.gy) < reachRadius) {
              this.navWaypoints.shift();
            } else {
              break;
            }
          }

          const activeWp = this.navWaypoints[0] || { gx: this.targetGx, gy: this.targetGy };
          const sdx = activeWp.gx - this.gx;
          const sdy = activeWp.gy - this.gy;
          const sDist = Math.hypot(sdx, sdy);

          let moveX = sDist > 1e-4 ? sdx / sDist : 0;
          let moveY = sDist > 1e-4 ? sdy / sDist : 0;

          if (this.squeezeTimer > 0) this.squeezeTimer = Math.max(0, this.squeezeTimer - dt);
          if (this.faceFlipCooldown > 0) this.faceFlipCooldown = Math.max(0, this.faceFlipCooldown - dt);

          const gridSize = getGridSize();
          const edgeMargin = this.slideTarget ? 0.2 : 0.32;
          const nearObstacle = isPointBlockedByObstacle(this.gx, this.gy, 0.22);
          const avoidWaterStep =
            !isWaterFrozen() &&
            !this.swimTarget &&
            !inWaterNow &&
            !isLiquidWaterTile(this.targetGx, this.targetGy) &&
            !isLiquidWaterTile(activeWp.gx, activeWp.gy);

          // Smooth size-aware dog-to-dog avoidance steering with predictive lookahead & obstacle-aware passing
          let avoidX = 0;
          let avoidY = 0;
          let forwardDamp = 1.0;
          const myRadius = getDogPersonalRadius(this.breed);
          const approachingReserved = Boolean(
            ((this.drinkTarget || this.slideTarget || this.treatTarget) && dist < 0.34) ||
            (this.onReachToy && dist < 0.48)
          );
          let avoidScale = approachingReserved ? 0.32 : 1.0;
          if (this.squeezeTimer > 0) {
            avoidScale *= 0.36;
          }

          const lookAheadGx = this.gx + moveX * 0.24;
          const lookAheadGy = this.gy + moveY * 0.24;

          for (let i = 0; i < dogs.length; i++) {
            const other = dogs[i];
            if (other === this) continue;
            if (other.state === 'SLIDE_CLIMB' || other.state === 'SLIDE_DOWN') continue;

            const pairMinSep = Math.max(DOG_MIN_SEPARATION * 0.8, myRadius + getDogPersonalRadius(other.breed));
            const pairAvoidRadius = Math.max(DOG_AVOID_RADIUS, pairMinSep + 0.46);

            const rx = this.gx - other.gx;
            const ry = this.gy - other.gy;
            const d = Math.hypot(rx, ry);
            const lookDist = Math.hypot(lookAheadGx - other.gx, lookAheadGy - other.gy);
            const effectiveD = Math.min(d, lookDist);
            if (effectiveD >= pairAvoidRadius) continue;

            let nx = 0;
            let ny = 0;
            if (d < 1e-4) {
              const seedAngle = (this.rosterId.charCodeAt(0) || 1) * 1.7 + i * 0.9;
              nx = Math.cos(seedAngle);
              ny = Math.sin(seedAngle);
            } else {
              nx = rx / d;
              ny = ry / d;
            }

            // Positive aheadDot means the other dog is ahead along our current path
            const aheadDot = moveX * (-nx) + moveY * (-ny);
            // Ignore dogs we've already passed unless we're still within personal-space separation
            if (aheadDot < -0.25 && d > pairMinSep) continue;

            const closeness = Math.max(0, Math.min(1, (pairAvoidRadius - effectiveD) / pairAvoidRadius));
            const radialWeight =
              (nearObstacle ? 0.72 : 1.38) *
              (0.32 * closeness + 0.98 * closeness * closeness) *
              avoidScale;
            avoidX += nx * radialWeight;
            avoidY += ny * radialWeight;

            // Cancel straight-ahead shove when walking directly into another dog's personal space
            if (aheadDot > 0.25 && d < pairMinSep * 1.18 && !approachingReserved && this.squeezeTimer <= 0) {
              const blockRatio = Math.max(0, Math.min(1, (pairMinSep * 1.18 - d) / (pairMinSep * 0.65)));
              forwardDamp = Math.min(forwardDamp, Math.max(0.18, 1 - blockRatio * aheadDot * 0.82));
            }

            // Smooth obstacle-aware tangential sidestep so dogs arc cleanly around each other
            if (aheadDot > -0.20) {
              const txR = -ny;
              const tyR = nx;
              const txL = ny;
              const tyL = -nx;
              const probeDist = 0.44;
              const rGx = this.gx + txR * probeDist;
              const rGy = this.gy + tyR * probeDist;
              const lGx = this.gx + txL * probeDist;
              const lGy = this.gy + tyL * probeDist;
              const rightClear =
                rGx >= edgeMargin && rGx <= gridSize - edgeMargin &&
                rGy >= edgeMargin && rGy <= gridSize - edgeMargin &&
                !isPointBlockedByObstacle(rGx, rGy, 0.04) &&
                (!avoidWaterStep || !isNearWaterTile(rGx, rGy, 0.16));
              const leftClear =
                lGx >= edgeMargin && lGx <= gridSize - edgeMargin &&
                lGy >= edgeMargin && lGy <= gridSize - edgeMargin &&
                !isPointBlockedByObstacle(lGx, lGy, 0.04) &&
                (!avoidWaterStep || !isNearWaterTile(lGx, lGy, 0.16));

              let sideSign = 1;
              if (rightClear && !leftClear) {
                sideSign = 1;
              } else if (leftClear && !rightClear) {
                sideSign = -1;
              } else if (other.state === 'WALK') {
                // Consistent right-hand passing rule: because (nx, ny) is opposite for each dog,
                // both choosing +1 steers them cleanly into opposite lanes without head-on deadlock!
                sideSign = 1;
              } else {
                // Around stationary dogs (sitting/sleeping/digging/eating), take whichever open side aligns best with our goal
                const alignR = txR * moveX + tyR * moveY;
                const alignL = txL * moveX + tyL * moveY;
                sideSign = alignR >= alignL ? 1 : -1;
              }

              const tangentBase = other.state === 'WALK' ? 1.38 : 1.58;
              const tangent = closeness * tangentBase * avoidScale;
              avoidX += (-ny * sideSign) * tangent;
              avoidY += (nx * sideSign) * tangent;
            }
          }

          // Cap avoidance force so crowded gaps never cancel forward intent into zero-length jitter
          const avoidMag = Math.hypot(avoidX, avoidY);
          const maxAvoid = nearObstacle ? 1.55 : 2.25;
          if (avoidMag > maxAvoid) {
            avoidX = (avoidX / avoidMag) * maxAvoid;
            avoidY = (avoidY / avoidMag) * maxAvoid;
          }

          // Gentle shoreline cushion keeps dry dogs smoothly gliding parallel to liquid pond edges instead of dragging
          let shoreX = 0;
          let shoreY = 0;
          if (avoidWaterStep) {
            const sp = getLiquidWaterShorePush(this.gx, this.gy, 0.26);
            shoreX = sp.x * 1.05;
            shoreY = sp.y * 1.05;
          }

          let rawSteerX = moveX * forwardDamp + avoidX + shoreX;
          let rawSteerY = moveY * forwardDamp + avoidY + shoreY;
          const rawSteerLen = Math.hypot(rawSteerX, rawSteerY);
          if (rawSteerLen > 0.08) {
            rawSteerX /= rawSteerLen;
            rawSteerY /= rawSteerLen;
          } else {
            rawSteerX = moveX;
            rawSteerY = moveY;
          }

          const effectiveMoveSpeed = inWaterNow
            ? walkSpeed * 0.72
            : onFrozenIceNow
              ? walkSpeed * 1.24
              : walkSpeed;

          // Smooth steering blend (gentle glide momentum on frozen ice scaled to speed & waypoint proximity so dogs never orbit)
          if (Math.hypot(this.smoothSteerX, this.smoothSteerY) < 0.05) {
            this.smoothSteerX = rawSteerX;
            this.smoothSteerY = rawSteerY;
          } else {
            const iceSteerRate = Math.max(7.5, effectiveMoveSpeed * 3.4) + (sDist < 0.75 ? 6.5 : 0);
            const drySteerRate = Math.max(13, effectiveMoveSpeed * 4.5);
            const steerBlend = Math.min(1, dt * (onFrozenIceNow ? iceSteerRate : drySteerRate));
            this.smoothSteerX += (rawSteerX - this.smoothSteerX) * steerBlend;
            this.smoothSteerY += (rawSteerY - this.smoothSteerY) * steerBlend;
            const smLen = Math.hypot(this.smoothSteerX, this.smoothSteerY);
            if (smLen > 1e-4) {
              this.smoothSteerX /= smLen;
              this.smoothSteerY /= smLen;
            } else {
              this.smoothSteerX = moveX;
              this.smoothSteerY = moveY;
            }
          }

          const steerX = this.smoothSteerX;
          const steerY = this.smoothSteerY;

          const step = Math.min(Math.max(sDist, 0.05), effectiveMoveSpeed * dt);
          const prevGx = this.gx;
          const prevGy = this.gy;

          const tryGx = Math.max(edgeMargin, Math.min(gridSize - edgeMargin, prevGx + steerX * step));
          const tryGy = Math.max(edgeMargin, Math.min(gridSize - edgeMargin, prevGy + steerY * step));

          const stepBlocked = (gx: number, gy: number): boolean =>
            isPointBlockedByObstacle(gx, gy, 0.02) || (avoidWaterStep && isLiquidWaterTile(gx, gy));

          const stepCrowdsDog = (gx: number, gy: number): boolean => {
            if (approachingReserved || this.squeezeTimer > 0) return false;
            const crowdScale = nearObstacle ? 0.68 : 0.90;
            for (let i = 0; i < dogs.length; i++) {
              const other = dogs[i];
              if (other === this || other.state === 'SLIDE_CLIMB' || other.state === 'SLIDE_DOWN') continue;
              const minClear = (myRadius + getDogPersonalRadius(other.breed)) * crowdScale;
              const prevD = Math.hypot(prevGx - other.gx, prevGy - other.gy);
              const nextD = Math.hypot(gx - other.gx, gy - other.gy);
              if (nextD < minClear && nextD < prevD - 0.0005) {
                return true;
              }
            }
            return false;
          };

          if (!stepBlocked(tryGx, tryGy) && !stepCrowdsDog(tryGx, tryGy)) {
            this.gx = tryGx;
            this.gy = tryGy;
          } else {
            // Full-speed goal-aligned obstacle, shoreline & dog-passing slide (normalized unit vectors so dogs arc cleanly!)
            const baseAngle = Math.atan2(steerY, steerX);
            const slideDirs: Array<{ ux: number; uy: number }> = [];
            if (Math.abs(steerX) > 0.05) slideDirs.push({ ux: steerX >= 0 ? 1 : -1, uy: 0 });
            if (Math.abs(steerY) > 0.05) slideDirs.push({ ux: 0, uy: steerY >= 0 ? 1 : -1 });
            const rotOffsets = [0.55, -0.55, 1.05, -1.05, 1.57, -1.57];
            for (let r = 0; r < rotOffsets.length; r++) {
              const a = baseAngle + rotOffsets[r];
              slideDirs.push({ ux: Math.cos(a), uy: Math.sin(a) });
            }
            let bestCand: { gx: number; gy: number } | null = null;
            let bestScore = -Infinity;
            for (let c = 0; c < slideDirs.length; c++) {
              const sd = slideDirs[c];
              const candGx = Math.max(edgeMargin, Math.min(gridSize - edgeMargin, prevGx + sd.ux * step));
              const candGy = Math.max(edgeMargin, Math.min(gridSize - edgeMargin, prevGy + sd.uy * step));
              const cdx = candGx - prevGx;
              const cdy = candGy - prevGy;
              const cLen = Math.hypot(cdx, cdy);
              if (cLen < step * 0.35) continue;
              if (stepBlocked(candGx, candGy)) continue;
              const crowds = stepCrowdsDog(candGx, candGy);
              const goalDot = (cdx / cLen) * moveX + (cdy / cLen) * moveY;
              const score = goalDot + (cLen / Math.max(1e-4, step)) * 0.25 - (crowds ? 1.6 : 0);
              if (score > bestScore) {
                bestScore = score;
                bestCand = { gx: candGx, gy: candGy };
              }
            }
            if (bestCand) {
              this.gx = bestCand.gx;
              this.gy = bestCand.gy;
            }
          }

          if (inWaterNow && Math.random() < dt * 7.5) {
            const p = gridToScreen(this.gx, this.gy);
            const s = getScale();
            const frontSide = this.facingRight ? 1 : -1;
            particles.push({
              x: p.x + (frontSide * (5 + Math.random() * 7) + (Math.random() - 0.5) * 7) * s,
              y: p.y - (2 + Math.random() * 3) * s,
              vx: frontSide * (8 + Math.random() * 14) + (Math.random() - 0.5) * 14,
              vy: -12 - Math.random() * 14,
              life: 0.34,
              maxLife: 0.34,
              color: Math.random() < 0.55 ? '#dff9fb' : '#74d7ff',
              size: (1.6 + Math.random() * 1.0) * s
            });
          } else if (onFrozenIceNow && Math.random() < dt * 11) {
            // Crisp frosty skate spray & crystalline ice sparkles trailing behind sliding paws
            const p = gridToScreen(this.gx, this.gy);
            const s = getScale();
            const backSide = this.facingRight ? -1 : 1;
            particles.push({
              x: p.x + (backSide * (6 + Math.random() * 7) + (Math.random() - 0.5) * 6) * s,
              y: p.y + (1 + Math.random() * 2) * s,
              vx: backSide * (14 + Math.random() * 16) + (Math.random() - 0.5) * 10,
              vy: -10 - Math.random() * 12,
              life: 0.34,
              maxLife: 0.34,
              color: Math.random() < 0.6 ? '#ffffff' : '#bfefff',
              size: (1.5 + Math.random() * 1.0) * s
            });
          }

          // Hard safety invariant: never allow a walking dog inside any solid park obstacle
          if (isPointBlockedByObstacle(this.gx, this.gy, 0.015)) {
            const pushed = pushOutsideAllObstacles(this.gx, this.gy, 0.03);
            this.gx = pushed.gx;
            this.gy = pushed.gy;
          }

          // Smooth, size-aware personal-space separation that yields gracefully in tight corridors (never shoving dry dogs into water)
          const sepBlend = Math.min(0.62, dt * 14);
          for (let i = 0; i < dogs.length; i++) {
            const other = dogs[i];
            if (other === this || other.state === 'SLIDE_CLIMB' || other.state === 'SLIDE_DOWN') continue;
            const pairMinSep = myRadius + getDogPersonalRadius(other.breed);
            const effectiveMinSep = (this.squeezeTimer > 0 || nearObstacle)
              ? Math.max(0.32, pairMinSep * 0.58)
              : pairMinSep;
            const rx = this.gx - other.gx;
            const ry = this.gy - other.gy;
            const d = Math.hypot(rx, ry);
            if (d < effectiveMinSep) {
              let ux = 0;
              let uy = 0;
              if (d < 1e-4) {
                const seedAngle = ((this.rosterId.charCodeAt(this.rosterId.length - 1) || 1) * 1.9 + i * 0.7);
                ux = Math.cos(seedAngle);
                uy = Math.sin(seedAngle);
              } else {
                ux = rx / d;
                uy = ry / d;
              }
              const push = Math.min(0.075, (effectiveMinSep - d) * sepBlend);
              const candGx = Math.max(edgeMargin, Math.min(gridSize - edgeMargin, this.gx + ux * push));
              const candGy = Math.max(edgeMargin, Math.min(gridSize - edgeMargin, this.gy + uy * push));
              if (!stepBlocked(candGx, candGy)) {
                this.gx = candGx;
                this.gy = candGy;
              }
            }
          }

          // Record normalized grid movement direction & face actual camera-projected heading (FPS & zoom independent)
          const stepGx = this.gx - prevGx;
          const stepGy = this.gy - prevGy;
          const stepLen = Math.hypot(stepGx, stepGy);
          if (stepLen > 0.0005) {
            const dirBlend = Math.min(1, dt * 16);
            const targetDirX = stepGx / stepLen;
            const targetDirY = stepGy / stepLen;
            this.moveDirGx += (targetDirX - this.moveDirGx) * dirBlend;
            this.moveDirGy += (targetDirY - this.moveDirGy) * dirBlend;
            const mLen = Math.hypot(this.moveDirGx, this.moveDirGy);
            if (mLen > 1e-4) {
              this.moveDirGx /= mLen;
              this.moveDirGy /= mLen;
            }
          } else {
            this.moveDirGx = steerX;
            this.moveDirGy = steerY;
          }
          const headingScreenX = getGridVectorScreenX(this.moveDirGx, this.moveDirGy);
          if (Math.abs(headingScreenX) > 0.14 && this.faceFlipCooldown <= 0) {
            const wantRight = headingScreenX >= 0;
            if (wantRight !== this.facingRight) {
              this.facingRight = wantRight;
              this.faceFlipCooldown = 0.10;
            }
          }

          // Anti-stuck & anti-orbit recovery: detect stalled motion or circling around a target without closing in
          this.walkTargetElapsed += dt;
          this.stuckTimer += dt;
          if (this.stuckTimer >= 0.55) {
            const progress = Math.hypot(this.gx - this.lastProgressGx, this.gy - this.lastProgressGy);
            const curTargetDist = Math.hypot(this.targetGx - this.gx, this.targetGy - this.gy);
            const onFinalLeg = this.navWaypoints.length <= 1;
            const orbiting =
              (onFinalLeg && this.walkTargetElapsed > 1.4 && curTargetDist > this.lastTargetDist - 0.06 && curTargetDist > 0.22) ||
              this.walkTargetElapsed > 14.0;
            this.lastProgressGx = this.gx;
            this.lastProgressGy = this.gy;
            this.stuckTimer = 0;

            if (progress < 0.08 || orbiting) {
              this.stuckCount += 1;
              if (this.stuckCount === 1 && this.walkTargetElapsed <= 14.0) {
                this.squeezeTimer = 1.05;
                this.lastTargetDist = curTargetDist;
                if (!this.computeNavPath(true)) {
                  this.cancelSlide();
                  this.cancelDrink();
                  this.cancelSwim();
                  this.cancelEat();
                  this.onReachToy = null;
                  this.pickNewTarget();
                }
              } else {
                this.cancelSlide();
                this.cancelDrink();
                this.cancelSwim();
                this.cancelEat();
                this.onReachToy = null;
                this.pickNewTarget();
              }
            } else {
              this.stuckCount = 0;
              this.lastTargetDist = onFinalLeg ? Math.min(this.lastTargetDist, curTargetDist) : curTargetDist;
            }
          }
        }
      } else if (this.state === 'DIG') {
        this.timer -= dt;
        if (Math.random() < 0.35) {
          const pos = gridToScreen(this.gx, this.gy);
          const scale = getScale();
          const sparkleParticle = this.isMagicDig || (state.kongTimer > 0 && Math.random() < 0.55);
          particles.push({
            x: pos.x + (this.facingRight ? 12 : -12) * scale,
            y: pos.y + 4 * scale,
            vx: (Math.random() - 0.5) * 45,
            vy: -30 - Math.random() * 40,
            life: 0.5,
            maxLife: 0.5,
            color: sparkleParticle ? '#ffeaa7' : '#795548',
            size: (sparkleParticle ? 3.5 : 3) * scale
          });
        }

        if (this.timer <= 0) {
          this.finishDig();
          this.state = 'IDLE';
          this.timer = 1.2 + Math.random() * 1.6;
        }
      }
    }

    finishDig(): void {
      const entry = this.getRosterEntry();
      const stats = getEffectiveBreedStats(entry, this.breed);
      const trait = getBreedTrait(this.breed);
      const weather = getCurrentWeather();
      const weatherMatch = getMatchingWeatherAffinity(trait, weather.id);
      const moodInfo = getPackHappinessInfo();
      const anyTreatActive = getActiveTreatTypeCount() > 0;
      const cupMult = getActiveCupMult();
      const packTraits = getPackTraitBonuses();

      const packDigMult = getDigMultiplier();
      const levelMult = getDogLevelBonusMult(entry);
      const pos = gridToScreen(this.gx, this.gy);
      const scale = getScale();

      let personalBoneMult = 1;
      if (!this.isMagicDig) {
        if (this.slideRushTimer > 0) {
          personalBoneMult *= 1 + SLIDE_RUSH_BONE_BONUS;
        }
        if (this.swimBoostTimer > 0) {
          personalBoneMult *= 1 + SWIM_BOOST_BONE_BONUS;
        }
        if (anyTreatActive && trait.treatBoneBonus) {
          personalBoneMult *= 1 + trait.treatBoneBonus;
        }
        if ((moodInfo.tier === 'joyful' || moodInfo.tier === 'ecstatic') && trait.happyMoodBoneBonus) {
          personalBoneMult *= 1 + trait.happyMoodBoneBonus;
        }
        if (weatherMatch?.boneBonus) {
          personalBoneMult *= 1 + weatherMatch.boneBonus;
        }
        if (trait.digStreakStep && trait.digStreakMax) {
          const streakBonus = Math.min(trait.digStreakMax, this.digStreak * trait.digStreakStep);
          personalBoneMult *= 1 + streakBonus;
          const maxStacks = Math.round(trait.digStreakMax / trait.digStreakStep);
          this.digStreak = Math.min(maxStacks, this.digStreak + 1);
        }
        let luckyMultTriggered = 0;
        let isPackLucky = false;
        if (trait.luckyDigChance && trait.luckyDigMult && trait.luckyDigMult > 1 && Math.random() < trait.luckyDigChance) {
          luckyMultTriggered = trait.luckyDigMult;
        } else if (
          packTraits.packLuckyDigChance > 0 &&
          packTraits.packLuckyDigMult > 1 &&
          Math.random() < packTraits.packLuckyDigChance
        ) {
          luckyMultTriggered = packTraits.packLuckyDigMult;
          isPackLucky = true;
        }
        if (luckyMultTriggered > 1) {
          personalBoneMult *= luckyMultTriggered;
          const multLabel = Number.isInteger(luckyMultTriggered)
            ? `${luckyMultTriggered}x`
            : `${luckyMultTriggered.toFixed(1)}x`;
          sfx.luckyDig(getScreenPan(pos.x));
          addFloatingText(
            pos.x,
            pos.y - 34 * scale,
            isPackLucky ? `${multLabel} Pack Lucky!` : `${multLabel} Lucky Dig!`,
            '#ffeaa7'
          );
          for (let i = 0; i < 6; i++) {
            particles.push({
              x: pos.x + (Math.random() - 0.5) * 16 * scale,
              y: pos.y - 12 * scale,
              vx: (Math.random() - 0.5) * 65,
              vy: -42 - Math.random() * 36,
              life: 0.62,
              maxLife: 0.62,
              color: i % 2 === 0 ? '#ffeaa7' : '#fdcb6e',
              size: 3.6 * scale
            });
          }
        }
      }

      sfx.dig(getScreenPan(pos.x));
      const rawAmount = getEffectiveDigPower() * stats.boneYield * levelMult * cupMult * packDigMult * personalBoneMult;
      const amount = Math.max(1, Math.round(rawAmount * 10) / 10);
      const baseMagicYield = 1 + (this.isShiny ? SHINY_MAGIC_BONE_BONUS : 0);
      const magicYield = scaleMagicDrop(baseMagicYield, getCurrentPrestigeBonus());
      const boneValue = this.isMagicDig ? magicYield : amount;

      state.totalDigsCount = (Number(state.totalDigsCount) || 0) + 1;
      const digWeatherId = getCurrentWeather().id;
      if (digWeatherId === 'rain' || digWeatherId === 'heavyRain') {
        state.totalRainDigs = (Number(state.totalRainDigs) || 0) + 1;
      } else if (digWeatherId === 'snow') {
        state.totalSnowDigs = (Number(state.totalSnowDigs) || 0) + 1;
      }
      recordDailyProgress('digs', 1);
      if (entry) {
        entry.digsCompleted = (entry.digsCompleted || 0) + 1;
        if (!this.isMagicDig) {
          entry.bonesEarned = (entry.bonesEarned || 0) + amount;
        }
        if (entry.level < MAX_DOG_LEVEL) {
          // Flat dig-count-based XP (independent of bone payout amount)
          const baseXp = this.isMagicDig ? BASE_MAGIC_DIG_XP : BASE_DIG_XP;
          const xpTreatMult = getActiveXpBoostMult();
          const weatherXpMult = weatherMatch?.xpBonus ? 1 + weatherMatch.xpBonus : 1;
          const xpGain = Math.max(1, Math.round(baseXp * stats.quickLearner * xpTreatMult * weatherXpMult));
          const leveledUp = grantDogXp(entry, xpGain);
          if (leveledUp) {
            sfx.levelUp(getScreenPan(pos.x));
            addFloatingText(pos.x, pos.y - 38 * scale, 'Level Up!', '#ffeaa7');
          }
        } else {
          entry.level = MAX_DOG_LEVEL;
          entry.xp = 0;
        }
      }

      droppedBones.push({
        x: pos.x,
        y: pos.y - 6,
        vx: state.kongTimer > 0 ? -24 - Math.random() * 18 : (Math.random() - 0.5) * 50,
        vy: -110,
        groundY: pos.y + 4,
        age: 0,
        isMagic: this.isMagicDig,
        value: boneValue
      });

      if (state.kongTimer > 0) {
        droppedBones.push({
          x: pos.x + 7,
          y: pos.y - 8,
          vx: 24 + Math.random() * 18,
          vy: -124,
          groundY: pos.y + 4,
          age: 0,
          isMagic: true,
          value: scaleMagicDrop(baseMagicYield, getCurrentPrestigeBonus())
        });
      }

      const combinedExtraMagicChance = Math.min(1, (trait.extraMagicChance || 0) + packTraits.packExtraMagicChance);
      if (!this.isMagicDig && combinedExtraMagicChance > 0 && Math.random() < combinedExtraMagicChance) {
        const extraMagicAmt = scaleMagicDrop(1, getCurrentPrestigeBonus());
        droppedBones.push({
          x: pos.x + 8,
          y: pos.y - 10,
          vx: 22 + Math.random() * 18,
          vy: -126,
          groundY: pos.y + 4,
          age: 0,
          isMagic: true,
          value: extraMagicAmt
        });
        addFloatingText(pos.x, pos.y - 46 * scale, `+${extraMagicAmt} Bonus!`, '#ffeaa7', 'center', 'magic');
        for (let i = 0; i < 4; i++) {
          particles.push({
            x: pos.x + (Math.random() - 0.5) * 14 * scale,
            y: pos.y - 14 * scale,
            vx: (Math.random() - 0.5) * 48,
            vy: -38 - Math.random() * 32,
            life: 0.55,
            maxLife: 0.55,
            color: '#ffeaa7',
            size: 3.2 * scale
          });
        }
      }
    }

    draw(c: CanvasRenderingContext2D): void {
      const pos = gridToScreen(this.gx, this.gy);
      const scale = getScale();
      const isSleeping = this.state === 'SLEEP';
      const isLayingDown = this.state === 'LAY';
      const isSitting = this.state === 'SIT';
      const isGroundedRest = isSleeping || isLayingDown;
      const isDrinking = this.state === 'DRINK';
      const isEating = this.state === 'EAT' && Boolean(this.treatTarget?.landed);
      const isWatchingTreat = this.state === 'EAT' && !isEating;
      const isDipping = isDrinking || isEating;
      const isOnSlide = this.state === 'SLIDE_CLIMB' || this.state === 'SLIDE_DOWN';
      const isSwimming = !isOnSlide && isLiquidWaterTile(this.gx, this.gy);
      const isIceSliding = !isOnSlide && (this.state === 'WALK' || this.state === 'SKATE') && isFrozenWaterTile(this.gx, this.gy);
      const effectiveFacingRight = (isGroundedRest || isSitting) ? this.sleepFacingRight : this.facingRight;

      c.save();
      c.translate(pos.x, pos.y);
      c.scale(scale, scale);

      const sizeClass = BREED_BY_KEY[this.breed]?.sizeClass || 'standard';
      const isToyBreed = sizeClass === 'toy';
      const isGiantBreed = sizeClass === 'giant';
      const shadowScaleX = isToyBreed ? 0.78 : isGiantBreed ? 1.16 : 1.0;
      const shadowScaleY = isToyBreed ? 0.8 : isGiantBreed ? 1.14 : 1.0;

      if (this.isShiny && !isOnSlide) {
        c.save();
        c.strokeStyle = 'rgba(255, 234, 167, 0.8)';
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(
          0,
          4,
          (isGroundedRest ? 22 : isSitting ? 21 : 24 + Math.sin(this.animPhase * 3) * 3) * shadowScaleX,
          (isGroundedRest ? 9.5 : 11) * shadowScaleY,
          0,
          0,
          Math.PI * 2
        );
        c.stroke();
        c.restore();
      }

      if (this.state === 'DIG' && this.isMagicDig) {
        c.save();
        c.strokeStyle = 'rgba(255, 234, 167, 0.85)';
        c.lineWidth = 2.5;
        c.beginPath();
        c.ellipse(0, 6, 26 + Math.sin(this.animPhase * 2) * 3, 13, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      let feastJump = 0;
      if (state.feastAnimTimer > 0 && !isGroundedRest && !isSitting && !isOnSlide && !isDipping && !isSwimming) {
        feastJump = Math.abs(Math.sin(state.feastAnimTimer * Math.PI * 4)) * 14;
      }

      const petHop = this.petBounce > 0 ? Math.sin((this.petBounce / 0.45) * Math.PI) * 9 : 0;
      const sleepBreath = isSleeping
        ? Math.sin(this.animPhase) * 0.35
        : isLayingDown
          ? Math.sin(this.animPhase * 0.85) * 0.22
          : isSitting
            ? Math.sin(this.animPhase * 0.7) * 0.14
            : 0;
      const swimBob = isSwimming ? Math.sin(this.animPhase * 0.72) * 1.7 : 0;
      const swimSinkPx = isToyBreed ? -4.2 : isGiantBreed ? -7.2 : -5.8;
      const bounce = isSwimming
        ? swimSinkPx + swimBob + petHop * 0.45
        : isSleeping
          ? -4.2
          : isLayingDown
            ? -4.2 + petHop * 0.42
            : isSitting
              ? -0.8 + petHop * 0.65
              : isOnSlide
                ? this.slideElevation
                : isDipping
                  ? petHop
                  : isIceSliding
                    ? feastJump + petHop
                    : (this.state === 'WALK' ? Math.abs(Math.sin(this.animPhase)) * 3 : 0) + feastJump + petHop;

      if (isSwimming) {
        // Soft underwater shadow & expanding animated swim ripple rings
        c.fillStyle = 'rgba(8, 44, 78, 0.28)';
        c.beginPath();
        c.ellipse(0, 2.5, 19 * shadowScaleX, 8.8 * shadowScaleY, 0, 0, Math.PI * 2);
        c.fill();

        for (let r = 0; r < 2; r++) {
          const cyc = ((this.animPhase * 0.11 + r * 0.5) % 1);
          const rx = (15 + cyc * 14) * shadowScaleX;
          const ry = (6.5 + cyc * 6.5) * shadowScaleY;
          c.strokeStyle = `rgba(224, 249, 255, ${((1 - cyc) * 0.72).toFixed(3)})`;
          c.lineWidth = 1.6 - cyc * 0.7;
          c.beginPath();
          c.ellipse(0, 1.5, rx, ry, 0, 0, Math.PI * 2);
          c.stroke();
        }
      } else if (isOnSlide) {
        c.fillStyle = 'rgba(18, 12, 8, 0.20)';
        c.beginPath();
        c.ellipse(0, -this.slideElevation + 4.5, 11 * shadowScaleX, 4.2 * shadowScaleY, 0, 0, Math.PI * 2);
        c.fill();
      } else {
        const hopLift = Math.max(0, bounce);
        const hopShrink = Math.max(0.72, 1 - hopLift * 0.018);
        const shadowOffsetX = isSitting ? (effectiveFacingRight ? -1.2 : 1.2) : 0;
        const baseRx = (isGroundedRest ? 20.5 : isSitting ? 16 : 17.5) * shadowScaleX * hopShrink;
        const baseRy = (isGroundedRest ? 8.8 : isSitting ? 8.0 : 8.2) * shadowScaleY * hopShrink;
        // Soft directional isometric drop shadow cast gently down-right (matching upper-left sun on Doghouse/Manor)
        const outerX = shadowOffsetX + 1.5;
        const outerY = 4.4;
        const outerGrad = c.createRadialGradient(outerX, outerY, baseRx * 0.22, outerX, outerY, baseRx * 1.18);
        outerGrad.addColorStop(0, `rgba(18, 22, 12, ${(0.34 * hopShrink).toFixed(3)})`);
        outerGrad.addColorStop(0.68, `rgba(18, 22, 12, ${(0.18 * hopShrink).toFixed(3)})`);
        outerGrad.addColorStop(1, 'rgba(18, 22, 12, 0)');
        c.fillStyle = outerGrad;
        c.beginPath();
        c.ellipse(outerX, outerY, baseRx * 1.18, baseRy * 1.16, 0, 0, Math.PI * 2);
        c.fill();

        // Crisp inner contact shadow directly beneath paws to plant the pup on the isometric tile
        c.fillStyle = `rgba(22, 14, 8, ${(0.24 * hopShrink).toFixed(3)})`;
        c.beginPath();
        c.ellipse(shadowOffsetX, 3.8, baseRx * 0.78, baseRy * 0.68, 0, 0, Math.PI * 2);
        c.fill();

        // Crisp twin frosty skate gleam lines trailing beneath paws while sliding on frozen pond ice
        if (isIceSliding) {
          const trailDir = effectiveFacingRight ? -1 : 1;
          c.save();
          c.strokeStyle = 'rgba(255, 255, 255, 0.78)';
          c.lineWidth = 1.4;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(trailDir * 4 * shadowScaleX, 2.5);
          c.lineTo(trailDir * 17 * shadowScaleX, 4.2);
          c.moveTo(trailDir * 6 * shadowScaleX, 5.2);
          c.lineTo(trailDir * 19 * shadowScaleX, 6.7);
          c.stroke();
          c.restore();
        }
      }

      const waterlineY = isToyBreed ? -1.8 : isGiantBreed ? -3.2 : -2.5;

      c.save();
      if (isSwimming) {
        // Clip the lower submerged legs/belly cleanly at the animated pond waterline
        c.beginPath();
        c.rect(-48, -68, 96, 68 + waterlineY);
        c.clip();
      }
      if (!effectiveFacingRight) {
        c.scale(-1, 1);
      }

      const isoWalkPitch = this.state === 'WALK'
        ? Math.max(-0.052, Math.min(0.052, getGridVectorScreenY(this.moveDirGx, this.moveDirGy) * 0.036))
        : 0;
      const poseTilt = isSwimming
        ? -0.14 + Math.sin(this.animPhase * 0.72) * 0.05
        : isIceSliding
          ? 0.14 + Math.sin(this.animPhase * 0.45) * 0.03
          : isGroundedRest || isSitting
            ? 0
            : isOnSlide
              ? this.slideTilt
              : isDipping
                ? 0.05
                : (this.state === 'DIG' ? 0.25 : isoWalkPitch);

      c.translate(0, -bounce);
      c.rotate(poseTilt);

      const legSwing = isSwimming
        ? Math.sin(this.animPhase * 1.45) * 5.2
        : isIceSliding
          ? 3.2 + Math.sin(this.animPhase * 0.55) * 1.2
          : isGroundedRest || isSitting || isDipping
            ? 0
            : (this.state === 'WALK' || this.state === 'SLIDE_CLIMB'
                ? Math.sin(this.animPhase) * 4.1
                : (this.state === 'DIG' ? Math.sin(this.animPhase * 3) * 4.8 : (this.state === 'SLIDE_DOWN' ? 3.5 : 0)));
      const moodInfo = getPackHappinessInfo();
      const moodWagAmp = moodInfo.wagAmp;
      const tailWag = isSleeping
        ? Math.sin(this.wagPhase * 0.65) * 0.5
        : isLayingDown
          ? Math.sin(this.wagPhase * 1.45) * 1.45 * moodWagAmp
          : isSitting
            ? Math.sin(this.wagPhase * 1.9) * 2.1 * moodWagAmp
            : Math.sin(this.wagPhase * 2.2) * 2.5 * moodWagAmp;
      const isBlinking = !isSleeping && this.blinkTimer < 0.13;
      const isJoyful = !isSleeping && !isDipping && (isSwimming || isIceSliding || this.petBounce > 0.05 || this.state === 'SLIDE_DOWN' || state.feastAnimTimer > 0 || isWatchingTreat);
      const showTongue = isDipping || isSwimming || isIceSliding
        ? true
        : isJoyful || (!isSleeping && moodInfo.tier === 'ecstatic' && Math.sin(this.wagPhase * 0.45) > 0.35);
      const earBounce = isSleeping
        ? 0
        : isSwimming
          ? Math.sin(this.animPhase * 1.1) * 1.35
          : isIceSliding
            ? -1.4 + Math.sin(this.animPhase * 0.7) * 0.5
            : this.state === 'SLIDE_DOWN'
              ? -1.8
              : this.petBounce > 0
                ? -Math.sin((this.petBounce / 0.45) * Math.PI) * 2.0
                : (this.state === 'WALK' || this.state === 'SLIDE_CLIMB' ? Math.sin(this.animPhase * 2) * 0.95 : 0);

      drawIllustratedDog(c, {
        breed: this.breed,
        isShiny: this.isShiny,
        shinyColor: this.shinyColor,
        isSleeping,
        isLayingDown,
        isSitting,
        isBlinking,
        isJoyful,
        showTongue,
        legSwing,
        sleepBreath,
        wagPhase: this.wagPhase,
        animPhase: this.animPhase,
        moodWagAmp,
        tailWag,
        earBounce,
        isDrinking,
        isEating
      });

      c.restore();

      if (isSwimming) {
        // Foreground water surface ribbon & frothy chest-wake collar right over the dog's waterline
        const frontDir = effectiveFacingRight ? 1 : -1;
        const waveShift = Math.sin(this.animPhase * 1.1) * 1.6;
        c.save();
        c.fillStyle = 'rgba(52, 184, 232, 0.46)';
        c.beginPath();
        c.ellipse(0, waterlineY + 1.4, 17.5 * shadowScaleX, 4.6 * shadowScaleY, 0, 0, Math.PI);
        c.fill();

        c.strokeStyle = 'rgba(232, 251, 255, 0.88)';
        c.lineWidth = 2.0;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-16.5 * shadowScaleX, waterlineY + 0.4);
        c.quadraticCurveTo(-5 * shadowScaleX + waveShift, waterlineY + 3.6, 5 * shadowScaleX - waveShift, waterlineY + 1.1);
        c.quadraticCurveTo(12 * shadowScaleX, waterlineY + 3.2, 17 * shadowScaleX, waterlineY + 0.2);
        c.stroke();

        // Tiny bright bow-wave foam puffs at the pup's paddling chest
        c.fillStyle = 'rgba(255, 255, 255, 0.85)';
        c.beginPath();
        c.arc(frontDir * 12.5 * shadowScaleX, waterlineY + 0.6 + Math.sin(this.animPhase * 1.5) * 0.8, 1.9, 0, Math.PI * 2);
        c.arc(frontDir * 16.0 * shadowScaleX, waterlineY + 1.8 - Math.cos(this.animPhase * 1.5) * 0.8, 1.3, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      if (this.isShiny) {
        const t = performance.now() * 0.0044 + (this.rosterId.charCodeAt(this.rosterId.length - 1) || 0) * 0.9;
        const sp1 = 0.5 + 0.5 * Math.sin(t);
        const sp2 = 0.5 + 0.5 * Math.sin(t + 2.1);
        const sp3 = 0.5 + 0.5 * Math.sin(t * 0.92 + 4.2);
        const spreadX = isToyBreed ? 12.5 : isGiantBreed ? 19.5 : 15.5;
        const heightMult = isToyBreed ? 0.85 : isGiantBreed ? 1.15 : 1.0;
        const baseSparkleY = (isGroundedRest ? -10 : isSitting ? -20 : -18) * heightMult - this.slideElevation;

        drawMiniSparkle(
          -spreadX * 0.85,
          baseSparkleY - 4.5 - sp1 * 3.0,
          1.9 + sp1 * 2.0,
          '#fff9c4',
          0.38 + sp1 * 0.58,
          c
        );
        drawMiniSparkle(
          spreadX * 0.88,
          baseSparkleY - 1.2 - sp2 * 2.6,
          1.6 + sp2 * 1.9,
          '#ffffff',
          0.35 + sp2 * 0.6,
          c
        );
        drawMiniSparkle(
          spreadX * 0.1 + Math.sin(t * 0.5) * 2.8,
          baseSparkleY - 9.8 - sp3 * 2.4,
          1.4 + sp3 * 1.6,
          this.shinyColor || '#ffeaa7',
          0.32 + sp3 * 0.58,
          c
        );
      }

      if (state.showNameTags) {
        const entry = this.getRosterEntry();
        const label = entry ? entry.name : (BREED_LABELS[this.breed] || this.breed);
        const baseTagY = isGiantBreed
          ? (isGroundedRest ? -25 : isSitting ? -44 : -42)
          : isToyBreed
            ? (isGroundedRest ? -20 : isSitting ? -34 : -32)
            : (isGroundedRest ? -22 : isSitting ? -38 : -36);
        const tagY = baseTagY - this.slideElevation;

        c.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
        const textWidth = c.measureText(label).width;
        const padX = 7;
        const boxW = textWidth + padX * 2;
        const boxH = 18;

        c.fillStyle = 'rgba(13, 11, 26, 0.82)';
        drawRoundedRect(c, -boxW / 2, tagY - boxH / 2, boxW, boxH, 7);
        c.fill();

        c.strokeStyle = this.isShiny ? 'rgba(255, 234, 167, 0.85)' : 'rgba(162, 155, 254, 0.5)';
        c.lineWidth = 1;
        c.stroke();

        c.fillStyle = this.isShiny ? '#ffeaa7' : '#ffffff';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, 0, tagY + 0.5);

        if (isSleeping) {
          const zDrift = (this.animPhase * 2.5) % 6;
          c.save();
          c.font = '800 10px "Outfit", system-ui, sans-serif';
          c.fillStyle = this.isNightSleep ? 'rgba(190, 214, 255, 0.92)' : 'rgba(200, 210, 218, 0.85)';
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          c.fillText('zZz', boxW / 2 + 5 + zDrift * 0.25, tagY - zDrift * 0.45);
          c.restore();
        }
      } else if (isSleeping) {
        const zDrift = (this.animPhase * 3.5) % 10;
        c.save();
        c.font = '800 10px "Outfit", system-ui, sans-serif';
        c.fillStyle = this.isNightSleep ? 'rgba(190, 214, 255, 0.92)' : 'rgba(200, 210, 218, 0.85)';
        c.textAlign = 'center';
        c.fillText('zZz', 10 + zDrift * 0.4, -16 - zDrift);
        c.restore();
      }

      c.restore();
    }
  }

  let draftArtStops: Array<() => void> = [];

  function stopDraftTreasureAnimations(): void {
    for (const stop of draftArtStops) {
      stop();
    }
    draftArtStops = [];
  }

  function triggerPerkDraft(): void {
    state.isDraftingPerk = true;
    sfx.treasure();
    const modal = document.getElementById('perkModal');
    const subtitleEl = document.getElementById('perkModalSubtitle');
    const choicesContainer = document.getElementById('perkChoices');
    if (!modal || !choicesContainer) return;

    stopDraftTreasureAnimations();
    choicesContainer.innerHTML = '';

    const counts = getTreasureCounts(state.perks);
    const options = rollWeightedTreasureOptions(state.perks, 3);

    if (options.length === 0) {
      if (subtitleEl) {
        subtitleEl.textContent = 'Every relic in your gallery has reached Rank V (MAX)!';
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
        state.isDraftingPerk = false;
        modal.style.display = 'none';
        sfx.shiny();
        addFloatingText(viewportW / 2, viewportH * 0.34, `+${scaledJackpotMagic.toLocaleString()} Vault Jackpot!`, '#ffeaa7', 'center', 'magic');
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
        ? 'Your pack uncovered the final relic needed to finish your collection!'
        : `Your pack uncovered a buried chest! Choose 1 of ${options.length} relics to claim:`;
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
        const beforeCounts = getTreasureCounts(state.perks);
        const wasSetComplete = isSetCompleted(beforeCounts, relic.setId);
        const isFirstDiamondBowl = relic.id === 'bp_6' && getRelicRank(beforeCounts, 'bp_6') === 0;
        state.perks.push(createSavedPerkRecord(relic, nextRank));
        const afterCounts = getTreasureCounts(state.perks);
        const nowSetComplete = !wasSetComplete && isSetCompleted(afterCounts, relic.setId);

        state.isDraftingPerk = false;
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
          addFloatingText(viewportW / 2, viewportH * 0.30, `Set Complete: ${setDef.name}!`, '#55efc4');
        } else {
          sfx.upgrade();
          addFloatingText(viewportW / 2, viewportH * 0.34, `${relic.name} | Rank ${getRankRoman(nextRank)}`, meta.color);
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
    drawTileGrassTufts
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
    drawTree,
    drawParkSignpost,
    drawCustomTree,
    drawFlowerPatch,
    drawWaterFountain,
    drawFireHydrant,
    drawGoldenFireHydrant,
    drawDogSlide,
    drawLampPost,
    drawCampfire,
    drawWindmill,
    drawGazebo,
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
    getParkSignTile,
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
      const baseGx = isSliding && dog.slideTarget
        ? Math.min(gridSize - 0.5, dog.slideTarget.gx + 1.66)
        : dog.gx;
      const baseGy = isSliding && dog.slideTarget ? dog.slideTarget.gy + 0.5 : dog.gy;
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
        showDogBoxNotice(`${entry.name} recruited straight into your Dog Box (${state.dogBox.length}/${DOG_BOX_MAX})!`);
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

  function renderDogsShop(): void {
    const listEl = document.getElementById('dogsShopList');
    if (!listEl) return;
    listEl.innerHTML = '';

    BREED_LIST.forEach(breed => {
      const capBreed = breed.key.charAt(0).toUpperCase() + breed.key.slice(1);
      const hl = new Set(breed.highlights);
      const magicPctStr = (breed.magicBonus * 100).toFixed(1);
      const rawTreasureMult = breed.treasureChance / BASE_TREASURE_CHANCE;
      const treasureStr = Number.isInteger(rawTreasureMult)
        ? `${rawTreasureMult}.0`
        : Number(rawTreasureMult.toFixed(2)).toString();

      const card = document.createElement('div');
      card.className = 'shop-card dog-breed-card';
      card.dataset.dogTier = breed.tier;
      const portraitUrl = getDogPortraitDataUrl(breed.key, breed.tier);
      card.innerHTML = `
        <div class="shop-art-thumb dog-portrait-thumb tier-${breed.tier}" aria-hidden="true">
          <img class="shop-art-img" src="${portraitUrl}" alt="" />
        </div>
        <div class="shop-info">
          <h3>${breed.name}</h3>
          <p class="breed-role">${breed.role}</p>
          ${formatBreedTraitHtml(breed.key, false)}
          <div class="breed-stats-group">
            <div class="breed-stats-line">
              <span class="${hl.has('boneYield') ? 'breed-stat-highlight' : ''}">Bone Yield <strong>${breed.payoutMult.toFixed(2)}x</strong></span>
              <span class="breed-sep">|</span>
              <span class="${hl.has('packGrowth') ? 'breed-stat-highlight' : ''}">Pack Growth <strong>${breed.scalingMult.toFixed(2)}x</strong></span>
              <span class="breed-sep">|</span>
              <span class="${hl.has('walk') ? 'breed-stat-highlight' : ''}">Walk <strong>${breed.walkMult.toFixed(2)}x</strong></span>
              <span class="breed-sep">|</span>
              <span class="${hl.has('dig') ? 'breed-stat-highlight' : ''}">Dig <strong>${breed.digSec.toFixed(2)}s</strong></span>
            </div>
            <div class="breed-stats-line">
              <span class="${hl.has('xp') ? 'breed-stat-highlight' : ''}">XP <strong>${breed.xpMult.toFixed(2)}x</strong></span>
              <span class="breed-sep">|</span>
              <span class="${hl.has('magic') ? 'breed-stat-highlight' : ''}">Magic <strong>+${magicPctStr}%</strong></span>
              <span class="breed-sep">|</span>
              <span class="${hl.has('treasure') ? 'breed-stat-highlight' : ''}">Treasure <strong>${treasureStr}x</strong></span>
            </div>
          </div>
          <span class="shop-owned">Owned: <span id="count${capBreed}">0</span></span>
        </div>
        <button type="button" class="action-btn" id="btnSummon${capBreed}">
          <span class="btn-name">Recruit</span>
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

  renderDogsShop();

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
    const counts = getTreasureCounts(state.perks);
    const rank = getRelicRank(counts, relic.id);
    if (rank <= 0) {
      showTreasureLockedHint('Undiscovered relic — unearthed by digging across the park.');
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
    const counts = getTreasureCounts(state.perks);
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
        tile.setAttribute('aria-label', isDiscovered ? `Inspect ${relic.name}, Rank ${getRankRoman(rank)}` : `Undiscovered ${relic.rarity} relic`);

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
            showTreasureLockedHint(`Undiscovered ${relic.rarity} relic in ${setDef.name} — found by digging!`);
          }
        });

        grid.appendChild(tile);
      });

      section.appendChild(grid);
      perkListContainer.appendChild(section);
    });
  }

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

  function updateUI(): void {
    const boneCountEl = document.getElementById('boneCount');
    if (boneCountEl) boneCountEl.textContent = Math.floor(state.bones).toLocaleString();
    const magicBoneCountEl = document.getElementById('magicBoneCount');
    if (magicBoneCountEl) magicBoneCountEl.textContent = Math.floor(state.magicBones).toLocaleString();

    const total = getTotalDogs();
    const maxDogs = getMaxDogs();
    const atDogCap = !canRecruitNewDog(state.parkExpanded, total, BASE_MAX_DOGS, EXPANDED_MAX_DOGS);
    const hasBoxSpace = state.dogBox.length < DOG_BOX_MAX;
    const miniDogsEl = document.getElementById('miniDogs');
    if (miniDogsEl) miniDogsEl.textContent = `${total}/${maxDogs}`;
    syncRosterSubtabCounts();

    const prestigeLevel = normalizePrestigeLevel(state.prestigeLevel);
    const hudPrestigeRankEl = document.getElementById('hudPrestigeRank');
    const hudPrestigeLevelEl = document.getElementById('hudPrestigeLevel');
    if (hudPrestigeRankEl) {
      hudPrestigeRankEl.style.display = prestigeLevel > 0 ? 'inline-flex' : 'none';
    }
    if (hudPrestigeLevelEl) {
      hudPrestigeLevelEl.textContent = String(prestigeLevel);
    }

    const nameTagLabel = document.getElementById('nameTagSettingLabel');
    if (nameTagLabel) nameTagLabel.textContent = state.showNameTags ? 'ON' : 'OFF';

    const soundLabel = document.getElementById('soundSettingLabel');
    if (soundLabel) soundLabel.textContent = state.soundEnabled ? 'ON' : 'OFF';

    const ambientLabel = document.getElementById('ambientSettingLabel');
    if (ambientLabel) ambientLabel.textContent = state.ambientEnabled ? 'ON' : 'OFF';

    syncTextScaleButtons(normalizeTextScale(state.textScale));

    const anyAudioOn = !masterMuted && (state.soundEnabled || state.ambientEnabled);
    const iconOn = document.getElementById('iconSoundOn');
    const iconOff = document.getElementById('iconSoundOff');
    const muteBtn = document.getElementById('btnQuickMute');
    if (iconOn) iconOn.style.display = anyAudioOn ? 'block' : 'none';
    if (iconOff) iconOff.style.display = anyAudioOn ? 'none' : 'block';
    if (muteBtn) muteBtn.classList.toggle('is-muted', !anyAudioOn);

    const hintEl = document.getElementById('onboardingHint');
    if (hintEl) {
      hintEl.style.display = state.hasSeenHint ? 'none' : 'block';
    }

    Object.keys(BREED_CONFIG).forEach(breed => {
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
      const btnEl = document.getElementById(`btnSummon${capBreed}`) as HTMLButtonElement | null;
      if (btnEl) {
        const bothFull = atDogCap && !hasBoxSpace;
        btnEl.disabled = bothFull || state.bones < state.costs[breed];
        const nameEl = btnEl.querySelector('.btn-name');
        if (nameEl) {
          nameEl.textContent = !atDogCap ? 'Recruit' : hasBoxSpace ? 'To Box' : 'Box Full';
        }
      }
    });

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
          if (nameSpan) nameSpan.textContent = 'Max Placed';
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

    syncMushroomColorUI();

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

    // Grand Doghouse Manor color upgrade selector (shown once upgraded to Manor)
    const manorColorSection = document.getElementById('manorColorSection');
    const manorUpgraded = hasGrandDoghousePlaced() || (state.decorInventory.doghouseManor || 0) > 0;
    if (manorColorSection) {
      manorColorSection.style.display = manorUpgraded ? 'flex' : 'none';
    }
    if (manorUpgraded) {
      const unlockedColors = state.unlockedManorColors || createDefaultUnlockedManorColors();
      const activeColor: ManorColorId = state.manorColor || 'classic';
      const allColors: ManorColorId[] = ['classic', ...MANOR_COLOR_UPGRADES];
      allColors.forEach(cid => {
        const btn = document.querySelector<HTMLButtonElement>(`[data-manor-color="${cid}"]`);
        if (!btn) return;
        const isUnlocked = cid === 'classic' || Boolean(unlockedColors[cid]);
        const isActive = activeColor === cid;
        btn.classList.toggle('is-active', isActive);
        btn.classList.toggle('is-unlocked', isUnlocked);
        btn.disabled = !isUnlocked && state.magicBones < MANOR_COLOR_COST;
        const tag = btn.querySelector('.manor-color-tag');
        if (tag) {
          setHtmlIfChanged(
            tag,
            isActive
              ? 'Active'
              : (isUnlocked ? 'Use' : magicInlineHtml(String(MANOR_COLOR_COST)))
          );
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
        if (offeringDescEl) offeringDescEl.textContent = 'All 3 daily offerings completed! Return tomorrow for more Magic Bones.';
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
        ? '8×8 Unlocked (64 tiles) | 8 Max Pups | +15% Walk'
        : '7×7 (49 tiles) | 6 Max Pups';
    }
    const btnExpandPark = document.getElementById('btnExpandPark') as HTMLButtonElement | null;
    if (btnExpandPark) {
      const nameSpan = btnExpandPark.querySelector('.btn-name');
      const costSpan = document.getElementById('costExpandPark');
      if (state.parkExpanded) {
        if (nameSpan) nameSpan.textContent = 'Unlocked';
        if (costSpan) costSpan.style.display = 'none';
        btnExpandPark.disabled = true;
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
      nextPreviewEl.textContent = `After Prestige (★ ${prestigePreview.nextLevel}, +${runTotalPct}%): ${nb.boneMult.toFixed(2)}× Bones · ${nb.magicMult.toFixed(2)}× Magic · ${formatCompactBoneCap(nb.boneCap)} Bone Cap · ${nb.shinyBoost.toFixed(2)}× Shiny${shinyCapTag}`;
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
    const sp = state.starterProps || createDefaultStarterProps();
    const syncLandmarkBtn = (id: string, shown: boolean): void => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.classList.toggle('is-on', shown);
      btn.classList.toggle('is-off', !shown);
      const stateSpan = btn.querySelector('.landmark-toggle-state');
      if (stateSpan) stateSpan.textContent = shown ? 'Shown' : 'Hidden';
    };
    syncLandmarkBtn('btnToggleStarterTree', sp.showTree !== false);
    syncLandmarkBtn('btnToggleStarterSign', sp.showSign !== false);
    mushrooms.forEach((_, idx) => {
      syncLandmarkBtn(`btnToggleMushroom${idx}`, sp.showMushrooms[idx] !== false);
    });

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
      const totalMagic = Math.min(
        MAX_MAGIC_CHANCE,
        state.magicChance +
          getPerkMultipliers().magicBonus +
          decorBonuses.magicAdd +
          getCurrentWeather().magicAdd +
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
      if (packTraits.packExtraMagicChance > 0) {
        addAuraItem('Extra Magic', magicInlineHtml(`+${formatPctStat(packTraits.packExtraMagicChance)}%`), packTraits.packExtraMagicChance >= PACK_AURA_CAPS.packExtraMagicChance);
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
    const statPrestigeLevelEl = document.getElementById('statPrestigeLevel');
    if (statPrestigeLevelEl) {
      statPrestigeLevelEl.textContent = `★ ${prestigeLevel}`;
    }
    const statPrestigeBonusesEl = document.getElementById('statPrestigeBonuses');
    if (statPrestigeBonusesEl) {
      const pBonus = getCurrentPrestigeBonus();
      const pBone = getPrestigeBoneMult(pBonus);
      const pMagic = getPrestigeMagicMult(pBonus);
      const pCap = formatCompactBoneCap(getCurrentBoneCap());
      const pShiny = getPrestigeShinyBoost(pBonus);
      statPrestigeBonusesEl.textContent = prestigeLevel > 0 || pBonus > 0
        ? `${pBone.toFixed(2)}× Bones | ${pMagic.toFixed(2)}× Magic | ${pCap} Cap | ${pShiny.toFixed(2)}× Shiny`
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

    if (pendingRerollDogId && rerollModal && rerollModal.style.display === 'flex') {
      const activeRerollDog = state.roster.find(d => d.id === pendingRerollDogId);
      const nextCost = getRerollCost(activeRerollDog);
      if (activeRerollDog && rerollRulesText) {
        rerollRulesText.textContent = formatRerollRulesText(activeRerollDog);
      }
      if (rerollCostLabel) {
        setHtmlIfChanged(rerollCostLabel, magicInlineHtml(nextCost.toLocaleString()));
      }
      if (btnConfirmReroll) {
        btnConfirmReroll.disabled = (state.magicBones || 0) < nextCost;
      }
    }

    refreshGoalBadges();
    const goalsTabEl = document.getElementById('tab-goals');
    if (goalsTabEl && goalsTabEl.classList.contains('active') && gameModal && gameModal.style.display === 'flex') {
      renderGoalsTab(false);
    }
  }

  let activeAchFilter: AchievementFilter = 'all';

  function buildGoalSnapshot(): GoalSnapshot {
    const relicCounts = getTreasureCounts(state.perks);
    const completedSetsCount = TREASURE_SETS.filter(set => isSetCompleted(relicCounts, set.id)).length;
    const totalRelicRanks = Array.from(relicCounts.values()).reduce(
      (sum, c) => sum + Math.min(MAX_RELIC_RANK, Math.max(0, Number(c) || 0)),
      0
    );
    const hasMaxRankRelic = Array.from(relicCounts.values()).some(c => c >= MAX_RELIC_RANK);
    const shinyCountNow = state.roster.filter(e => e && e.isShiny).length;
    const maxDogLevel = state.roster.reduce((max, e) => Math.max(max, Number(e?.level) || 1), 1);
    const totalPackLevels = state.roster.reduce((sum, e) => sum + Math.max(1, Number(e?.level) || 1), 0);
    const toysOwnedCount = (state.hasTennisBall ? 1 : 0) + (state.hasDuck ? 1 : 0) + (state.hasFrisbee ? 1 : 0);
    const maxedToysCount =
      (state.digPower >= MAX_DIG_POWER ? 1 : 0) +
      (state.idleMultiplier >= MAX_IDLE_MULTIPLIER ? 1 : 0) +
      (state.speedMultiplier >= MAX_SPEED_MULTIPLIER ? 1 : 0);
    const hasMaxedToy = maxedToysCount > 0;
    const ownedBreedsSet = new Set<string>(Array.isArray(state.uniqueBreedsOwned) ? state.uniqueBreedsOwned : []);
    state.roster.forEach(e => {
      if (e && e.breed) ownedBreedsSet.add(normalizeBreedKey(e.breed));
    });
    const ownedBreedKeys = Array.from(ownedBreedsSet);
    const starterBreedKey = state.starterBreed ? normalizeBreedKey(state.starterBreed) : 'aussie';
    const hasFieldBreed =
      Boolean(state.everRecruitedFieldBreed) ||
      ownedBreedKeys.some(k => k !== starterBreedKey && BREED_BY_KEY[k]?.tier === 'working');
    const hasNobleBreed = ownedBreedKeys.some(k => BREED_BY_KEY[k]?.tier === 'athletic');
    const hasLegendBreed = ownedBreedKeys.some(k => BREED_BY_KEY[k]?.tier === 'giant');
    const hasKomondor = ownedBreedsSet.has('komondor');
    const hasMaxRollPup = state.roster.some(e => e && isMaxRollGrade(e.rollGrade));
    const unlockedTilesCount = Object.values(state.unlockedTiles || {}).filter(Boolean).length;
    const unlockedManorColorsCount = Object.values(state.unlockedManorColors || {}).filter(Boolean).length;
    const hasCampfire = state.placedDecorations.some(d => d.type === 'campfire');
    const hasGazebo = state.placedDecorations.some(d => d.type === 'gazebo');
    const hasGoldenHydrant =
      state.placedDecorations.some(d => d.type === 'goldenHydrant') || (state.decorInventory?.goldenHydrant || 0) > 0;
    const hasWaterTilePainted = Object.values(state.tileMap || {}).some(t => t === 'water');
    const hasWaterPond = Boolean(state.everBuiltWaterPond) || (Boolean(state.unlockedTiles?.water) && hasWaterTilePainted);
    const hasCustomParkName = Boolean(state.everNamedPark) || getActiveParkName().toLowerCase() !== 'pupperpark';

    const weathersSeenSet = new Set<WeatherId>(
      Array.isArray(state.weathersSeen)
        ? state.weathersSeen.filter((w): w is WeatherId => VALID_WEATHER_IDS.has(w))
        : []
    );
    const currentWeatherNow = getCurrentWeather().id;
    weathersSeenSet.add(currentWeatherNow);
    const everCampfireInSnow = Boolean(state.everCampfireInSnow) || (currentWeatherNow === 'snow' && hasCampfire);
    const auroraNightsCount = Array.isArray(state.auroraNightsVisited)
      ? state.auroraNightsVisited.length
      : (weathersSeenSet.has('aurora') ? 1 : 0);
    const prestigeBonusPct = Math.round(getCurrentPrestigeBonus() * 100);
    const uniqueTreatsCount = Array.isArray(state.uniqueTreatsGiven) ? state.uniqueTreatsGiven.length : 0;

    const baseSnap: GoalSnapshot = {
      lifetimeBones: Math.max(0, Number(state.lifetimeBones) || 0),
      lifetimeMagicBones: Math.max(0, Number(state.lifetimeMagicBones) || 0),
      bones: Math.max(0, Number(state.bones) || 0),
      boneCapReached: Boolean(state.boneCapEverShown) || (Number(state.bones) || 0) >= getCurrentBoneCap(),
      totalDigs: Math.max(0, Number(state.totalDigsCount) || 0),
      totalTaps: Math.max(0, Number(state.totalTapsCount) || 0),
      rosterCount: state.roster.length,
      everFullPack: Boolean(state.everFullPack) || state.roster.length >= BASE_MAX_DOGS,
      everExpandedPack: Boolean(state.everExpandedPack) || state.roster.length >= EXPANDED_MAX_DOGS,
      maxDogLevel,
      totalPackLevels,
      shinyCountNow,
      totalShiniesFound: Math.max(shinyCountNow, Number(state.totalShiniesFound) || 0),
      hasShinyStarter: Boolean(state.starterWasShiny),
      hasRecruitedShiny: Boolean(state.everRecruitedShiny),
      hasFieldBreed,
      hasNobleBreed,
      hasLegendBreed,
      hasKomondor,
      uniqueBreedsCount: ownedBreedsSet.size,
      totalPets: Math.max(0, Number(state.totalPetsCount) || 0),
      totalRerolls: Math.max(0, Number(state.totalRerollsCount) || 0),
      hasMaxRollPup,
      totalTreats: Math.max(0, Number(state.totalTreatsCount) || 0),
      totalDogTreatsServed: Math.max(
        Math.max(0, Number(state.totalTreatsCount) || 0),
        Math.max(0, Number(state.totalDogTreatsServed) || 0)
      ),
      uniqueTreatsGivenCount: uniqueTreatsCount,
      totalFeastsGiven: Math.max(0, Number(state.totalFeastsGiven) || 0),
      totalWhistles: Math.max(0, Number(state.totalWhistlesCount) || 0),
      toysOwnedCount,
      maxedToysCount,
      hasMaxedToy,
      totalFreshToyBoosts: Math.max(0, Number(state.totalFreshToyBoosts) || 0),
      everJoyful: Boolean(state.everJoyful) || (Number(state.packHappiness) || 0) >= 70,
      everEcstatic: Boolean(state.everEcstatic) || ((Number(state.packHappiness) || 0) >= 90 && isEcstaticUnlocked()),
      hasCustomParkName,
      placedDecorCount: state.placedDecorations.length,
      decorFloorBonus: getDecorFloorBonus(),
      maxHappinessCap: getPackHappinessCap(),
      hasManor: state.placedDecorations.some(d => d.type === 'doghouseManor') || (state.decorInventory?.doghouseManor || 0) > 0,
      hasSlide: state.placedDecorations.some(d => d.type === 'slide'),
      hasCampfire,
      hasGazebo,
      hasGoldenHydrant,
      parkExpanded: Boolean(state.parkExpanded),
      hasWaterPond,
      everSwamInPond: Boolean(state.everSwamInPond),
      everSkatedOnIce: Boolean(state.everSkatedOnIce),
      unlockedTilesCount,
      unlockedManorColorsCount,
      uniqueRelicsCount: relicCounts.size,
      completedSetsCount,
      totalRelicRanks,
      hasDiamondBowl: hasDiamondBowl(),
      hasMaxRankRelic,
      activePlaySeconds: Math.max(0, Number(state.activePlaySeconds) || 0),
      totalCheckIns: Math.max(0, Number(state.totalCheckInsCount) || 0),
      bestCheckInStreak: Math.max(Number(state.bestCheckInStreak) || 0, Number(state.checkInStreak) || 0),
      totalDailyGoalsClaimed: Math.max(0, Number(state.totalDailyGoalsClaimed) || 0),
      totalDailyBonusesClaimed: Math.max(0, Number(state.totalDailyBonusesClaimed) || 0),
      prestigeLevel: normalizePrestigeLevel(state.prestigeLevel),
      prestigeBonusPercent: prestigeBonusPct,
      totalPrestigeLegacyMilestones: Math.max(0, Math.floor(Number(state.totalPrestigeLegacyMilestones) || 0)),
      bestPrestigeLegacyMilestones: Math.max(0, Math.floor(Number(state.bestPrestigeLegacyMilestones) || 0)),
      maxShiniesCarriedPrestige: Math.max(0, Math.floor(Number(state.maxShiniesCarriedPrestige) || 0)),
      weathersSeenCount: weathersSeenSet.size,
      seenWindy: weathersSeenSet.has('windy'),
      seenRain: weathersSeenSet.has('rain'),
      seenHeavyRain: weathersSeenSet.has('heavyRain'),
      seenTwilight: weathersSeenSet.has('twilight'),
      seenSnow: weathersSeenSet.has('snow'),
      seenAurora: weathersSeenSet.has('aurora'),
      auroraNightsVisitedCount: Math.max(weathersSeenSet.has('aurora') ? 1 : 0, auroraNightsCount),
      totalRainDigs: Math.max(0, Number(state.totalRainDigs) || 0),
      totalSnowDigs: Math.max(0, Number(state.totalSnowDigs) || 0),
      everCampfireInSnow,
      auroraShiniesFound: Math.max(0, Number(state.auroraShiniesFound) || 0),
      otherAchievementsCompletedCount: 0
    };

    const claimedAch = state.claimedAchievements || {};
    let otherAchievementsCompletedCount = 0;
    ACHIEVEMENTS.forEach(ach => {
      if (ach.id === ALL_ACHIEVEMENTS_ID) return;
      if (claimedAch[ach.id] || ach.getValue(baseSnap) >= ach.target) {
        otherAchievementsCompletedCount += 1;
      }
    });
    baseSnap.otherAchievementsCompletedCount = otherAchievementsCompletedCount;
    return baseSnap;
  }

  function getUnclaimedGoalsSummary(): { dailyReady: number; bonusReady: boolean; achReady: number; total: number } {
    const dg = ensureCurrentDailyGoals();
    const dailyList = getDailyGoalsForDate(dg.dateKey);
    let dailyReady = 0;
    let dailyCompletedCount = 0;
    dailyList.forEach(goal => {
      const val = Number(dg.progress[goal.metric]) || 0;
      const done = val >= goal.target;
      if (done) dailyCompletedCount += 1;
      if (done && !dg.claimed[goal.id]) {
        dailyReady += 1;
      }
    });
    const bonusReady = dailyCompletedCount >= dailyList.length && !dg.bonusClaimed;

    const snap = buildGoalSnapshot();
    const claimedAch = state.claimedAchievements || {};
    let achReady = 0;
    ACHIEVEMENTS.forEach(ach => {
      if (!claimedAch[ach.id] && ach.getValue(snap) >= ach.target) {
        achReady += 1;
      }
    });
    const total = dailyReady + (bonusReady ? 1 : 0) + achReady;
    return { dailyReady, bonusReady, achReady, total };
  }

  function refreshGoalBadges(): void {
    const summary = getUnclaimedGoalsSummary();
    const hasUnclaimed = summary.total > 0;
    const menuBadge = document.getElementById('menuBtnBadge');
    if (menuBadge) menuBadge.style.display = hasUnclaimed ? 'block' : 'none';
    const tabBadge = document.getElementById('goalsTabBadge');
    if (tabBadge) tabBadge.style.display = hasUnclaimed ? 'block' : 'none';
  }

  function refreshDailyResetTimer(): void {
    const timerEl = document.getElementById('dailyResetTimer');
    if (timerEl) {
      timerEl.textContent = `Resets in ${formatCountdownToMidnight(getMsUntilLocalMidnight())}`;
    }
  }

  function awardGoalMagicPopup(magicAmount: number, label: string): void {
    if (magicAmount <= 0) return;
    const scaledMagic = scaleMagicReward(magicAmount, getCurrentPrestigeBonus());
    addMagicBones(scaledMagic, false);
    sfx.goalClaim();
    const anchor = getCurrencyPillAnchor(true);
    addFloatingText(anchor.textX, anchor.textY, `+${scaledMagic.toLocaleString()} ${label}`, '#ffeaa7', 'left', 'magic');
  }

  function claimDailyGoal(goalId: string): void {
    initAudio();
    const dg = ensureCurrentDailyGoals();
    const goal = getDailyGoalsForDate(dg.dateKey).find(g => g.id === goalId);
    if (!goal || dg.claimed[goal.id]) return;
    const cur = Number(dg.progress[goal.metric]) || 0;
    if (cur < goal.target) return;
    dg.claimed[goal.id] = true;
    state.totalDailyGoalsClaimed = (Number(state.totalDailyGoalsClaimed) || 0) + 1;
    awardGoalMagicPopup(goal.rewardMagic, 'Daily!');
    updateUI();
    renderGoalsTab(true);
    saveGame();
  }

  function claimDailyBonus(): void {
    initAudio();
    const dg = ensureCurrentDailyGoals();
    if (dg.bonusClaimed) return;
    const dailyList = getDailyGoalsForDate(dg.dateKey);
    const allDone = dailyList.every(g => (Number(dg.progress[g.metric]) || 0) >= g.target);
    if (!allDone) return;
    dg.bonusClaimed = true;
    state.totalDailyBonusesClaimed = (Number(state.totalDailyBonusesClaimed) || 0) + 1;
    awardGoalMagicPopup(DAILY_BONUS_MAGIC, 'Daily Bonus!');
    updateUI();
    renderGoalsTab(true);
    saveGame();
  }

  function claimAchievement(achId: string): void {
    initAudio();
    if (!state.claimedAchievements) state.claimedAchievements = {};
    if (state.claimedAchievements[achId]) return;
    const ach = ACHIEVEMENTS.find(a => a.id === achId);
    if (!ach) return;
    const snap = buildGoalSnapshot();
    if (ach.getValue(snap) < ach.target) return;
    state.claimedAchievements[ach.id] = true;
    awardGoalMagicPopup(ach.rewardMagic, 'Achievement!');
    updateUI();
    renderGoalsTab(true);
    saveGame();
  }

  function claimAllGoals(): void {
    initAudio();
    const dg = ensureCurrentDailyGoals();
    const dailyList = getDailyGoalsForDate(dg.dateKey);
    let totalMagic = 0;
    let completedCount = 0;

    dailyList.forEach(goal => {
      const val = Number(dg.progress[goal.metric]) || 0;
      if (val >= goal.target) {
        completedCount += 1;
        if (!dg.claimed[goal.id]) {
          dg.claimed[goal.id] = true;
          state.totalDailyGoalsClaimed = (Number(state.totalDailyGoalsClaimed) || 0) + 1;
          totalMagic += goal.rewardMagic;
        }
      }
    });

    if (completedCount >= dailyList.length && !dg.bonusClaimed) {
      dg.bonusClaimed = true;
      state.totalDailyBonusesClaimed = (Number(state.totalDailyBonusesClaimed) || 0) + 1;
      totalMagic += DAILY_BONUS_MAGIC;
    }

    if (!state.claimedAchievements) state.claimedAchievements = {};
    const snap = buildGoalSnapshot();
    ACHIEVEMENTS.forEach(ach => {
      if (!state.claimedAchievements[ach.id] && ach.getValue(snap) >= ach.target) {
        state.claimedAchievements[ach.id] = true;
        totalMagic += ach.rewardMagic;
      }
    });

    if (totalMagic > 0) {
      awardGoalMagicPopup(totalMagic, 'Claimed!');
      updateUI();
      renderGoalsTab(true);
      saveGame();
    }
  }

  function renderGoalsTab(force = false): void {
    const dailyListEl = document.getElementById('dailyGoalsList');
    const achListEl = document.getElementById('achievementsList');
    if (!dailyListEl || !achListEl) return;
    if (!force && (containerHasActivePointer(dailyListEl) || containerHasActivePointer(achListEl))) {
      return;
    }

    const dg = ensureCurrentDailyGoals();
    const dailyGoals = getDailyGoalsForDate(dg.dateKey);
    refreshDailyResetTimer();

    const renderRewardBadge = (amount: number): string =>
      `<span class="goal-reward-val">+${amount.toLocaleString()}${MAGIC_SPARK_INLINE_SVG}</span>`;

    const bonusIconEl = document.getElementById('dailyBonusIcon');
    if (bonusIconEl && !bonusIconEl.firstChild) {
      bonusIconEl.innerHTML = `<img class="goal-icon-img" src="${getGoalIconDataUrl('giftChest')}" alt="" />`;
    }

    let completedDailyCount = 0;
    dailyListEl.innerHTML = '';

    dailyGoals.forEach(goal => {
      const rawVal = Number(dg.progress[goal.metric]) || 0;
      const pct = Math.max(0, Math.min(100, (rawVal / goal.target) * 100));
      const isComplete = rawVal >= goal.target;
      const isClaimed = Boolean(dg.claimed[goal.id]);
      if (isComplete) completedDailyCount += 1;

      let goalDesc = goal.desc;
      if (goal.id === 'daily_checkin_3' && rawVal > 0 && rawVal < goal.target) {
        const nextReadyMs = (Number(dg.lastCheckInAt) || 0) + CHECKIN_COOLDOWN_MS - Date.now();
        if (nextReadyMs > 0) {
          goalDesc = `Check in 3 separate times today — next visit counts in ${formatCountdownToMidnight(nextReadyMs)}.`;
        }
      }

      const card = document.createElement('div');
      card.className = `goal-card${isClaimed ? ' is-claimed' : isComplete ? ' is-claimable' : ''}`;
      card.innerHTML = `
        <div class="goal-card-left">
          <div class="goal-icon" aria-hidden="true"><img class="goal-icon-img" src="${getGoalIconDataUrl(goal.icon)}" alt="" /></div>
          <div class="goal-body">
            <div class="goal-title-row">
              <span class="goal-title">${goal.title}</span>
              <span class="goal-progress-text">${formatGoalProgress(rawVal, goal.target, goal.format)}</span>
            </div>
            <div class="goal-desc">${goalDesc}</div>
            <div class="goal-progress-track">
              <div class="goal-progress-fill" style="width: ${pct.toFixed(1)}%;"></div>
            </div>
          </div>
        </div>
        <button type="button" class="goal-claim-btn${isClaimed ? ' is-done' : isComplete ? ' is-ready' : ''}" ${isClaimed || !isComplete ? 'disabled' : ''}>
          ${isClaimed ? `<span class="goal-claimed-label">${uiIconHtml('check')} Claimed</span>` : isComplete ? `<span>Claim</span><span class="goal-claim-sub">${renderRewardBadge(goal.rewardMagic)}</span>` : renderRewardBadge(goal.rewardMagic)}
        </button>
      `;
      if (isComplete && !isClaimed) {
        const btn = card.querySelector<HTMLButtonElement>('.goal-claim-btn');
        btn?.addEventListener('click', () => claimDailyGoal(goal.id));
      }
      dailyListEl.appendChild(card);
    });

    const bonusCard = document.getElementById('dailyBonusCard');
    const bonusSub = document.getElementById('dailyBonusSub');
    const btnBonus = document.getElementById('btnClaimDailyBonus') as HTMLButtonElement | null;
    const allDailyComplete = completedDailyCount >= dailyGoals.length;
    const bonusClaimed = Boolean(dg.bonusClaimed);
    if (bonusCard) {
      bonusCard.classList.toggle('is-claimable', allDailyComplete && !bonusClaimed);
      bonusCard.classList.toggle('is-claimed', bonusClaimed);
    }
    if (bonusSub) {
      bonusSub.textContent = bonusClaimed
        ? `All ${dailyGoals.length} Daily Goals complete — bonus claimed!`
        : allDailyComplete
          ? `All ${dailyGoals.length} Daily Goals complete — ready to claim!`
          : `Complete all ${dailyGoals.length} Daily Goals today (${completedDailyCount} / ${dailyGoals.length})`;
    }
    if (btnBonus) {
      btnBonus.disabled = bonusClaimed || !allDailyComplete;
      btnBonus.className = `goal-claim-btn${bonusClaimed ? ' is-done' : allDailyComplete ? ' is-ready' : ''}`;
      btnBonus.innerHTML = bonusClaimed
        ? `<span class="goal-claimed-label">${uiIconHtml('check')} Claimed</span>`
        : allDailyComplete
          ? `<span>Claim</span><span class="goal-claim-sub">${renderRewardBadge(DAILY_BONUS_MAGIC)}</span>`
          : renderRewardBadge(DAILY_BONUS_MAGIC);
    }

    const snap = buildGoalSnapshot();
    const claimedAch = state.claimedAchievements || {};
    let totalCompletedAch = 0;
    ACHIEVEMENTS.forEach(ach => {
      if (claimedAch[ach.id] || ach.getValue(snap) >= ach.target) {
        totalCompletedAch += 1;
      }
    });

    const achCountEl = document.getElementById('achCompletedCount');
    if (achCountEl) {
      achCountEl.textContent = `${totalCompletedAch} / ${ACHIEVEMENTS.length}`;
    }

    const unclaimedSummary = getUnclaimedGoalsSummary();
    const claimAllBtn = document.getElementById('btnClaimAllGoals') as HTMLButtonElement | null;
    if (claimAllBtn) {
      claimAllBtn.style.display = unclaimedSummary.total >= 2 ? 'inline-flex' : 'none';
      claimAllBtn.textContent = `Claim All (${unclaimedSummary.total})`;
    }

    const filteredAch = ACHIEVEMENTS.filter(a => activeAchFilter === 'all' || a.category === activeAchFilter);
    // Sort: claimable first, then in-progress, then claimed
    const sortedAch = [...filteredAch].sort((a, b) => {
      const aClaimed = Boolean(claimedAch[a.id]);
      const bClaimed = Boolean(claimedAch[b.id]);
      const aDone = aClaimed || a.getValue(snap) >= a.target;
      const bDone = bClaimed || b.getValue(snap) >= b.target;
      const rank = (done: boolean, claimed: boolean): number => (done && !claimed ? 0 : !done ? 1 : 2);
      return rank(aDone, aClaimed) - rank(bDone, bClaimed);
    });

    achListEl.innerHTML = '';
    sortedAch.forEach(ach => {
      const isClaimed = Boolean(claimedAch[ach.id]);
      const rawVal = isClaimed ? ach.target : ach.getValue(snap);
      const pct = Math.max(0, Math.min(100, (rawVal / ach.target) * 100));
      const isComplete = isClaimed || rawVal >= ach.target;

      const card = document.createElement('div');
      card.className = `goal-card${isClaimed ? ' is-claimed' : isComplete ? ' is-claimable' : ''}`;
      card.innerHTML = `
        <div class="goal-card-left">
          <div class="goal-icon" aria-hidden="true"><img class="goal-icon-img" src="${getGoalIconDataUrl(ach.icon)}" alt="" /></div>
          <div class="goal-body">
            <div class="goal-title-row">
              <span class="goal-title">${ach.title}</span>
              <span class="goal-progress-text">${formatGoalProgress(rawVal, ach.target, ach.format)}</span>
            </div>
            <div class="goal-desc">${ach.desc}</div>
            <div class="goal-progress-track">
              <div class="goal-progress-fill" style="width: ${pct.toFixed(1)}%;"></div>
            </div>
          </div>
        </div>
        <button type="button" class="goal-claim-btn${isClaimed ? ' is-done' : isComplete ? ' is-ready' : ''}" ${isClaimed || !isComplete ? 'disabled' : ''}>
          ${isClaimed ? `<span class="goal-claimed-label">${uiIconHtml('check')} Claimed</span>` : isComplete ? `<span>Claim</span><span class="goal-claim-sub">${renderRewardBadge(ach.rewardMagic)}</span>` : renderRewardBadge(ach.rewardMagic)}
        </button>
      `;
      if (isComplete && !isClaimed) {
        const btn = card.querySelector<HTMLButtonElement>('.goal-claim-btn');
        btn?.addEventListener('click', () => claimAchievement(ach.id));
      }
      achListEl.appendChild(card);
    });
  }

  document.getElementById('btnClaimDailyBonus')?.addEventListener('click', claimDailyBonus);
  document.getElementById('btnClaimAllGoals')?.addEventListener('click', claimAllGoals);
  document.querySelectorAll<HTMLButtonElement>('#achCategoryFilters .dogs-tier-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const rawCat = btn.dataset.achCat || 'all';
      activeAchFilter =
        rawCat === 'bones' ||
        rawCat === 'pack' ||
        rawCat === 'park' ||
        rawCat === 'weather' ||
        rawCat === 'prestige' ||
        rawCat === 'relics'
          ? rawCat
          : 'all';
      document.querySelectorAll<HTMLButtonElement>('#achCategoryFilters .dogs-tier-btn').forEach(b => {
        const isAct = b.dataset.achCat === activeAchFilter;
        b.classList.toggle('active', isAct);
        b.setAttribute('aria-selected', String(isAct));
      });
      renderGoalsTab(true);
    });
  });

  function containerHasActivePointer(container: HTMLElement | null): boolean {
    if (!container) return false;
    return Boolean(container.querySelector('button:active'));
  }

  const weatherBadgeBtn = document.getElementById('weatherBadge');
  const weatherPopoverEl = document.getElementById('weatherPopover');
  const moodBadgeBtn = document.getElementById('moodBadge');
  const moodPopoverEl = document.getElementById('moodPopover');
  const parkScoreBadgeBtn = document.getElementById('parkScoreBadge');
  const parkScorePopoverEl = document.getElementById('parkScorePopover');
  let lastDisplayedParkScore = -1;
  let lastParkScorePopTimer: number | null = null;
  let lastParkScoreLiveHudAt = 0;

  function formatWeatherCountdown(ms: number): string {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    if (totalSec >= 3600) {
      const hours = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      return `Next change in ${hours}h ${String(mins).padStart(2, '0')}m`;
    }
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `Next change in ${mins}m ${String(secs).padStart(2, '0')}s`;
  }

  function getActiveTreatTypeCount(): number {
    let count = 0;
    if (state.xpTreatTimer > 0) count += 1;
    if (state.kongTimer > 0) count += 1;
    if (state.pupCupTimer > 0) count += 1;
    if (state.feastTimer > 0) count += 1;
    if (state.baconTimer > 0) count += 1;
    if (getFreeTreatCooldownMs() > 0) count += 1;
    return count;
  }

  function refreshMoodHUD(): void {
    const info = getPackHappinessInfo();
    const floorPct = Math.round(info.floor);
    const tierClass = `mood-${info.tier}`;

    const moodIconEl = document.getElementById('moodBadgeIcon');
    const moodTextEl = document.getElementById('moodBadgeText');
    setHtmlIfChanged(moodIconEl, uiIconHtml(info.icon));
    if (moodTextEl) moodTextEl.textContent = `${info.name} | ${info.shortBonus}`;
    if (moodBadgeBtn) {
      moodBadgeBtn.classList.remove('mood-cozy', 'mood-happy', 'mood-joyful', 'mood-ecstatic');
      moodBadgeBtn.classList.add(tierClass);
    }

    const popTitleEl = document.getElementById('moodPopoverTitle');
    const popBonusEl = document.getElementById('moodPopoverBonus');
    const popFillEl = document.getElementById('moodPopoverFill');
    const popFloorEl = document.getElementById('moodPopoverFloor');
    const popFloorLabelEl = document.getElementById('moodPopoverFloorLabel');
    setHtmlIfChanged(popTitleEl, `${uiIconHtml(info.icon)} <span>${info.name} (${info.roundedPct}%)</span>`);
    if (popBonusEl) popBonusEl.textContent = info.bonusSummary;
    if (popFillEl) popFillEl.style.width = `${info.value}%`;
    if (popFloorEl) popFloorEl.style.left = `${info.floor}%`;
    if (popFloorLabelEl) popFloorLabelEl.textContent = `Cozy floor: ${floorPct}%`;

    const rosterParkTitleEl = document.getElementById('rosterParkTitle');
    if (rosterParkTitleEl) {
      const parkLabel = getActiveParkName();
      rosterParkTitleEl.textContent = parkLabel === 'PupperPark' ? 'Pack Happiness' : `${parkLabel} • Happiness`;
    }
    const statParkNameEl = document.getElementById('statParkName');
    if (statParkNameEl) {
      statParkNameEl.textContent = getActiveParkName();
    }
    const activeParkTitle = getActiveParkName();
    const desiredDocTitle = activeParkTitle === 'PupperPark' ? 'PupperPark' : `${activeParkTitle} • PupperPark`;
    if (document.title !== desiredDocTitle) {
      document.title = desiredDocTitle;
    }
    if (
      settingsParkNameInput &&
      !isEditingSettingsParkName &&
      document.activeElement !== settingsParkNameInput
    ) {
      settingsParkNameInput.value = activeParkTitle;
    }

    const rosterTierEl = document.getElementById('rosterMoodTier');
    const rosterEffectsEl = document.getElementById('rosterMoodEffects');
    const rosterFillEl = document.getElementById('rosterMoodFill');
    const rosterFloorEl = document.getElementById('rosterMoodFloorMark');
    if (rosterTierEl) {
      setHtmlIfChanged(rosterTierEl, `${uiIconHtml(info.icon)} <span>${info.name} | ${info.roundedPct}%</span>`);
      rosterTierEl.classList.remove('mood-cozy', 'mood-happy', 'mood-joyful', 'mood-ecstatic');
      rosterTierEl.classList.add(tierClass);
    }
    if (rosterEffectsEl) {
      rosterEffectsEl.textContent = `${info.bonusSummary} | Cozy Floor ${floorPct}%`;
    }
    if (rosterFillEl) rosterFillEl.style.width = `${info.value}%`;
    if (rosterFloorEl) rosterFloorEl.style.left = `${info.floor}%`;

    const activeTreats = getActiveTreatTypeCount();
    const nowMs = Date.now();
    const toyInfo = getToyFloorBreakdown(nowMs);
    const decorFloor = getDecorFloorBonus();
    const maxCap = getPackHappinessCap();
    const ecstaticOpen = isEcstaticUnlocked();
    const decorFmt = formatCleanDecimal(decorFloor);
    const capFmt = formatCleanDecimal(maxCap);
    const lockedPct = Math.max(0, Math.min(100, HAPPINESS_MAX - maxCap));

    const popCapEl = document.getElementById('moodPopoverCap');
    if (popCapEl) {
      popCapEl.style.width = `${lockedPct}%`;
      popCapEl.style.display = lockedPct > 0 ? 'block' : 'none';
    }
    const rosterCapEl = document.getElementById('rosterMoodCap');
    if (rosterCapEl) {
      rosterCapEl.style.width = `${lockedPct}%`;
      rosterCapEl.style.display = lockedPct > 0 ? 'block' : 'none';
    }

    if (rosterEffectsEl) {
      rosterEffectsEl.textContent = maxCap < HAPPINESS_MAX
        ? `${info.bonusSummary} | Floor ${floorPct}% • Max ${capFmt}%`
        : `${info.bonusSummary} | Cozy Floor ${floorPct}%`;
    }

    const popDescEl = document.getElementById('moodPopoverDesc');
    if (popDescEl) {
      if (!ecstaticOpen) {
        popDescEl.textContent =
          `Your park's Max Happiness is ${capFmt}%. Place Park Decorations to raise the cap to 90%+ and unlock Ecstatic!`;
      } else if (maxCap < HAPPINESS_MAX) {
        popDescEl.textContent =
          `Ecstatic unlocked (Max ${capFmt}%)! Pet pups, give treats, and keep decorating to push Max Happiness to 100%.`;
      } else {
        popDescEl.textContent =
          'Max Happiness reached (100%)! Pet pups and give treats to keep your pack Ecstatic.';
      }
    }

    const appetite = getLiveTreatAppetiteInfo(nowMs);
    const effectiveFloorPct = Math.round(getEffectiveHappinessFloor(nowMs));
    const freeRemMs = getFreeTreatCooldownMs(nowMs);

    const popAppetiteEl = document.getElementById('moodPopoverAppetite');
    if (popAppetiteEl) {
      popAppetiteEl.classList.remove('is-satisfied', 'is-hungry', 'is-craving');
      if (activeTreats > 0) {
        popAppetiteEl.classList.add('is-satisfied');
        popAppetiteEl.textContent =
          activeTreats === 1 && freeRemMs > 0
            ? `Appetite: Well-Fed • Happy Snaps +10% Bones (${formatPetCooldownShort(freeRemMs)})`
            : `Appetite: Well-Fed (${activeTreats} treat${activeTreats > 1 ? 's' : ''} active)`;
      } else if (appetite.state === 'craving') {
        popAppetiteEl.classList.add('is-craving');
        popAppetiteEl.textContent = `Craving Treats (2.25x decay, -${TREAT_CRAVING_FLOOR_DROP}% floor) • Give a treat!`;
      } else if (appetite.state === 'hungry') {
        popAppetiteEl.classList.add('is-hungry');
        popAppetiteEl.textContent = `Getting Hungry (1.5x decay • fed ${formatTimeSinceTreatShort(appetite.msSinceTreat)})`;
      } else {
        popAppetiteEl.classList.add('is-satisfied');
        popAppetiteEl.textContent = `Appetite: Well-Fed (fed ${formatTimeSinceTreatShort(appetite.msSinceTreat)})`;
      }
    }

    if (popFloorLabelEl) {
      if (appetite.state === 'craving' && effectiveFloorPct < floorPct) {
        popFloorLabelEl.textContent = `Cozy floor: ${floorPct}% (${effectiveFloorPct}% craving)`;
      } else {
        popFloorLabelEl.textContent = toyInfo.freshFloorBonus > 0
          ? `Cozy floor: ${floorPct}% (+${toyInfo.freshFloorBonus}% Fresh)`
          : `Cozy floor: ${floorPct}%`;
      }
    }

    const totalPups = state.roster.length;
    const readyEntries = state.roster.filter(entry => getDogPetHappinessCooldownMs(entry, nowMs) <= 0);
    const readyPups = readyEntries.length;
    const minPetCooldownMs = totalPups > 0
      ? Math.min(...state.roster.map(entry => getDogPetHappinessCooldownMs(entry, nowMs)))
      : 0;

    const petSourceEl = document.getElementById('moodSourcePetting');
    if (petSourceEl) {
      let petGainLabel = `+${BASE_PET_HAPPINESS_GAIN}`;
      if (readyPups > 0) {
        const readyGains = readyEntries.map(entry => getBreedTrait(entry.breed).petMoodBonus ?? BASE_PET_HAPPINESS_GAIN);
        const minGain = Math.min(...readyGains);
        const maxGain = Math.max(...readyGains);
        petGainLabel = minGain === maxGain ? `+${minGain}` : `+${minGain}–${maxGain}`;
      }
      if (totalPups <= 1) {
        petSourceEl.textContent = readyPups > 0 ? `Ready (${petGainLabel})` : `Cooldown (${formatPetCooldownShort(minPetCooldownMs)})`;
      } else if (readyPups > 0) {
        petSourceEl.textContent = `${readyPups}/${totalPups} ready (${petGainLabel})`;
      } else {
        petSourceEl.textContent = `Next in ${formatPetCooldownShort(minPetCooldownMs)}`;
      }
    }
    const treatSourceEl = document.getElementById('moodSourceTreats');
    if (treatSourceEl) {
      if (activeTreats > 0) {
        treatSourceEl.textContent = `${activeTreats} active (Fed)`;
      } else if (freeRemMs > 0) {
        treatSourceEl.textContent = `Snaps +10% (${formatPetCooldownShort(freeRemMs)})`;
      } else if (appetite.state === 'craving') {
        treatSourceEl.textContent = 'Craving! Snaps Ready';
      } else if (appetite.state === 'hungry') {
        treatSourceEl.textContent = 'Hungry • Snaps Ready';
      } else {
        treatSourceEl.textContent = 'Happy Snaps Ready';
      }
    }
    const toySourceEl = document.getElementById('moodSourceToys');
    if (toySourceEl) {
      if (toyInfo.freshFloorBonus > 0) {
        toySourceEl.textContent = `+${toyInfo.floorBonus}% (+${toyInfo.freshFloorBonus}% Fresh)`;
      } else {
        toySourceEl.textContent = toyInfo.floorBonus > 0 ? `+${toyInfo.floorBonus}% floor` : '0/3 owned';
      }
    }
    const decorSourceEl = document.getElementById('moodSourceDecor');
    if (decorSourceEl) {
      const decorBonuses = getDecorBonuses();
      const awaySlowPct = Math.round((1 - decorBonuses.awayMoodDecayMult) * 100);
      const campfireNote = awaySlowPct > 0 ? ` • -${awaySlowPct}% away decay` : '';
      decorSourceEl.textContent = decorFloor <= 0
        ? `None (Max ${capFmt}%)`
        : `+${decorFmt}% (Max ${capFmt}%)${campfireNote}`;
    }
  }

  function refreshWeatherHUD(): void {
    const weather = getCurrentWeather();
    const { next, msRemaining } = getNextWeatherInfo();

    const badgeIcon = document.getElementById('weatherBadgeIcon');
    const badgeText = document.getElementById('weatherBadgeText');
    setHtmlIfChanged(badgeIcon, uiIconHtml(weather.icon));
    if (badgeText) badgeText.textContent = `${weather.name} | ${weather.shortMod}`;
    if (weatherBadgeBtn) {
      weatherBadgeBtn.classList.remove('weather-sunny', 'weather-windy', 'weather-rain', 'weather-heavyRain', 'weather-twilight', 'weather-snow', 'weather-aurora');
      weatherBadgeBtn.classList.add(`weather-${weather.id}`);
    }

    const popTitle = document.getElementById('weatherPopoverTitle');
    const popMod = document.getElementById('weatherPopoverMod');
    const popDesc = document.getElementById('weatherPopoverDesc');
    const popSky = document.getElementById('weatherSkyStatus');
    const popCount = document.getElementById('weatherCountdown');
    const popNext = document.getElementById('weatherNextPreview');
    const tod = getTimeOfDayInfo();
    const moon = getMoonPhaseInfo();
    setHtmlIfChanged(popTitle, `${uiIconHtml(weather.icon)} <span>${weather.name}</span>`);
    if (popMod) popMod.textContent = weather.modLabel;
    if (popDesc) popDesc.textContent = weather.desc;
    setHtmlIfChanged(popSky, `${uiIconHtml(tod.icon)} <span>${tod.name}</span> <span>|</span> ${uiIconHtml(moon.icon)} <span>${moon.name}</span>`);
    if (popCount) {
      popCount.textContent = formatWeatherCountdown(msRemaining);
    }
    setHtmlIfChanged(popNext, `<span>Next:</span> ${uiIconHtml(next.icon)} <span>${next.name}</span>`);
  }

  function closeWeatherPopover(): void {
    if (weatherPopoverEl) weatherPopoverEl.style.display = 'none';
    if (weatherBadgeBtn) weatherBadgeBtn.setAttribute('aria-expanded', 'false');
  }

  function closeMoodPopover(): void {
    if (moodPopoverEl) moodPopoverEl.style.display = 'none';
    if (moodBadgeBtn) moodBadgeBtn.setAttribute('aria-expanded', 'false');
  }

  function closeParkScorePopover(): void {
    if (parkScorePopoverEl) parkScorePopoverEl.style.display = 'none';
    if (parkScoreBadgeBtn) parkScoreBadgeBtn.setAttribute('aria-expanded', 'false');
  }

  function formatCheckInWaitShort(ms: number): string {
    const totalMin = Math.max(1, Math.ceil(ms / 60000));
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }

  function refreshParkScoreHUD(nowMs: number = Date.now(), animatePop = false): void {
    const breakdown = getLiveParkScoreBreakdown(nowMs);
    const prevScore = lastDisplayedParkScore;
    lastDisplayedParkScore = breakdown.totalScore;
    lastParkScoreLiveHudAt = nowMs;

    const badgeText = document.getElementById('parkScoreBadgeText');
    if (badgeText) {
      badgeText.textContent = `Score ${breakdown.totalScore}`;
    }
    if (parkScoreBadgeBtn) {
      parkScoreBadgeBtn.classList.remove(
        'tier-starter',
        'tier-bronze',
        'tier-silver',
        'tier-gold',
        'tier-platinum',
        'tier-diamond',
        'tier-star'
      );
      parkScoreBadgeBtn.classList.add(`tier-${breakdown.tier.id}`);
      parkScoreBadgeBtn.title = `Weekly Park Score: ${breakdown.totalScore}/1,000 (${breakdown.tier.name})`;
      if (animatePop && prevScore >= 0 && breakdown.totalScore > prevScore) {
        parkScoreBadgeBtn.classList.remove('is-score-pop');
        void parkScoreBadgeBtn.offsetWidth;
        parkScoreBadgeBtn.classList.add('is-score-pop');
        if (lastParkScorePopTimer !== null) window.clearTimeout(lastParkScorePopTimer);
        lastParkScorePopTimer = window.setTimeout(() => {
          parkScoreBadgeBtn.classList.remove('is-score-pop');
          lastParkScorePopTimer = null;
        }, 360);
      }
    }

    const popoverOpen = Boolean(parkScorePopoverEl && parkScorePopoverEl.style.display !== 'none');
    if (!popoverOpen) return;

    const popTitle = document.getElementById('parkScorePopoverTitle');
    const popTier = document.getElementById('parkScorePopoverTier');
    const bestLabel = document.getElementById('parkScoreBestLabel');
    const newBestBadge = document.getElementById('parkScoreNewBestBadge');
    const barsEl = document.getElementById('parkScoreBars');
    const todayCheckInEl = document.getElementById('parkScoreTodayCheckIn');
    const weekStripEl = document.getElementById('parkScoreWeekStrip');
    const rewardEl = document.getElementById('parkScoreRewardPreview');
    const countdownEl = document.getElementById('parkScoreResetCountdown');

    setHtmlIfChanged(popTitle, `${uiIconHtml('trophy')} <span>Park Score: ${breakdown.totalScore} / 1,000</span>`);
    if (popTier) {
      popTier.textContent = breakdown.tier.name;
    }

    const bestScore = Math.max(0, Math.round(Number(state.highestParkScore) || 0));
    const isBeatingBest = bestScore > 0 && breakdown.totalScore > bestScore;
    if (bestLabel) {
      bestLabel.textContent =
        bestScore > 0
          ? `Personal Best: ${bestScore.toLocaleString()} (${getParkScoreTier(bestScore).shortName})`
          : 'Personal Best: 0';
    }
    if (newBestBadge) {
      newBestBadge.textContent = 'ON PACE!';
      newBestBadge.style.display = isBeatingBest ? 'inline-flex' : 'none';
    }

    if (barsEl) {
      const rows = [
        {
          label: 'Happiness',
          sub: `${Math.round(breakdown.avgHappiness)}% weekly avg`,
          pts: breakdown.happinessPoints,
          max: HAPPINESS_SCORE_CAP
        },
        {
          label: '3× Check-Ins',
          sub: `${breakdown.fullCheckInDays}/7 full days`,
          pts: breakdown.fullCheckInPoints,
          max: FULL_CHECKIN_SCORE_CAP
        },
        {
          label: 'Day Streak',
          sub: breakdown.bestCheckInStreak >= 2 ? `${breakdown.bestCheckInStreak}d best run` : 'Need 2+ days',
          pts: breakdown.streakBonusPoints,
          max: 110
        },
        {
          label: 'Active Care',
          sub: `${breakdown.petsCount} pets • ${breakdown.treatsCount} treats`,
          pts: breakdown.carePoints,
          max: CARE_SCORE_CAP
        },
        {
          label: 'Daily Goals',
          sub: `${breakdown.goalsCompleted} done • ${breakdown.goalClearDays} clears`,
          pts: breakdown.goalsPoints,
          max: GOALS_SCORE_CAP
        },
        {
          label: 'Park Design',
          sub: 'Decor, tiles & upgrades',
          pts: breakdown.beautyPoints,
          max: BEAUTY_SCORE_CAP
        }
      ];
      const barsHtml = rows
        .map(row => {
          const pct = Math.max(0, Math.min(100, Math.round((row.pts / row.max) * 100)));
          const maxedCls = row.pts >= row.max ? ' is-maxed' : '';
          return (
            `<div class="park-score-bar-row">` +
            `<div class="park-score-bar-head">` +
            `<span class="park-score-bar-label">${row.label}</span>` +
            `<span class="park-score-bar-val">${row.pts}/${row.max}</span>` +
            `</div>` +
            `<div class="park-score-bar-track"><div class="park-score-bar-fill${maxedCls}" style="width: ${pct}%;"></div></div>` +
            `<div class="park-score-bar-sub">${row.sub}</div>` +
            `</div>`
          );
        })
        .join('');
      setHtmlIfChanged(barsEl, barsHtml);
    }

    if (todayCheckInEl) {
      const dg = ensureCurrentDailyGoals(nowMs);
      const todayCount = Math.max(0, Math.floor(Number(dg.progress.checkIns) || 0));
      const lastAt = Number(dg.lastCheckInAt) || 0;
      const waitMs = lastAt > 0 ? Math.max(0, lastAt + CHECKIN_COOLDOWN_MS - nowMs) : 0;
      if (todayCount >= 3) {
        todayCheckInEl.textContent = `Today: ${todayCount}/3 ✓`;
      } else if (waitMs > 0) {
        todayCheckInEl.textContent = `Today: ${todayCount}/3 • Next in ${formatCheckInWaitShort(waitMs)}`;
      } else {
        todayCheckInEl.textContent = `Today: ${todayCount}/3 • Ready!`;
      }
    }

    if (weekStripEl) {
      const stripHtml = breakdown.weekDays
        .map(day => {
          const cls = [
            'park-score-day-cell',
            day.isToday ? 'is-today' : '',
            day.isFull ? 'is-full' : '',
            day.isFuture ? 'is-future' : ''
          ]
            .filter(Boolean)
            .join(' ');
          const dots = [0, 1, 2]
            .map(i => `<span class="park-score-day-dot${day.checkIns > i ? ' is-lit' : ''}"></span>`)
            .join('');
          return (
            `<div class="${cls}" title="${day.dayShort}: ${day.checkIns}/3 check-ins">` +
            `<span class="park-score-day-label">${day.dayShort}</span>` +
            `<span class="park-score-day-dots">${dots}</span>` +
            `</div>`
          );
        })
        .join('');
      setHtmlIfChanged(weekStripEl, stripHtml);
    }

    if (rewardEl) {
      setHtmlIfChanged(
        rewardEl,
        breakdown.projectedMagicReward > 0
          ? `<span>Sun Reward:</span> ${magicInlineHtml(`+${breakdown.projectedMagicReward}`)}`
          : `<span>Sun Reward:</span> <span>Earn 50+ pts</span>`
      );
    }
    if (countdownEl) {
      countdownEl.textContent = `Resets in ${formatResetCountdown(getNextSundayResetMs(nowMs) - nowMs)}`;
    }
  }

  function maybeShowWeeklyScoreModal(): boolean {
    const pending = state.weeklyParkScore?.pendingWeeklyReward;
    if (!pending || pending.magicBones <= 0) return false;
    if (
      isModalCurrentlyOpen('introModal') ||
      isModalCurrentlyOpen('offlineModal') ||
      isModalCurrentlyOpen('perkModal') ||
      isModalCurrentlyOpen('helpModal') ||
      isModalCurrentlyOpen('weeklyScoreModal') ||
      Boolean(activeOfflineModalSummary)
    ) {
      return false;
    }

    const modal = document.getElementById('weeklyScoreModal');
    if (!modal) return false;
    const weekEl = document.getElementById('weeklyScoreModalWeek');
    const valEl = document.getElementById('weeklyScoreModalValue');
    const tierEl = document.getElementById('weeklyScoreModalTier');
    const newBestEl = document.getElementById('weeklyScoreModalNewBest');
    const statsEl = document.getElementById('weeklyScoreModalStats');
    const rewardEl = document.getElementById('weeklyScoreModalReward');

    if (weekEl) weekEl.textContent = `Week of ${pending.weekLabel}`;
    if (valEl) valEl.textContent = `${pending.score.toLocaleString()} / 1,000`;
    if (tierEl) tierEl.textContent = pending.tierName;
    if (newBestEl) newBestEl.style.display = pending.isNewBest ? 'inline-flex' : 'none';
    if (statsEl) {
      const streakTxt = pending.bestCheckInStreak >= 2 ? ` • ${pending.bestCheckInStreak}d Streak` : '';
      statsEl.textContent = `Avg Mood ${Math.round(pending.avgHappiness)}% • ${pending.fullCheckInDays}/7 Check-In Days${streakTxt}`;
    }
    if (rewardEl) {
      setHtmlIfChanged(rewardEl, `<span class="pp-inline-pair"><span>+${pending.magicBones.toLocaleString()}</span>${uiIconHtml('hudMagicBone')}</span>`);
    }

    closeWeatherPopover();
    closeMoodPopover();
    closeParkScorePopover();
    modal.style.display = 'flex';
    syncRootBackgroundColor();
    return true;
  }

  function claimPendingWeeklyScoreReward(): void {
    const modal = document.getElementById('weeklyScoreModal');
    const pending = state.weeklyParkScore?.pendingWeeklyReward;
    if (pending && pending.magicBones > 0) {
      const awarded = addMagicBones(pending.magicBones, false);
      state.weeklyParkScore.pendingWeeklyReward = null;
      sfx.goalClaim();
      addFloatingText(
        viewportW * 0.5,
        viewportH * 0.42,
        `+${awarded.toLocaleString()} Magic!`,
        '#ffeaa7',
        'center',
        'magic'
      );
      updateUI();
      saveGame();
    }
    if (modal) modal.style.display = 'none';
    syncRootBackgroundColor();
    flushPendingArrivalBanner(220);
  }

  document.getElementById('btnClaimWeeklyScore')?.addEventListener('click', () => {
    initAudio();
    claimPendingWeeklyScoreReward();
  });

  weatherBadgeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    if (!weatherPopoverEl) return;
    const isOpen = weatherPopoverEl.style.display !== 'none';
    closeMoodPopover();
    closeParkScorePopover();
    if (isOpen) {
      closeWeatherPopover();
    } else {
      refreshWeatherHUD();
      weatherPopoverEl.style.display = 'flex';
      weatherBadgeBtn.setAttribute('aria-expanded', 'true');
      sfx.collect();
    }
  });

  moodBadgeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    if (!moodPopoverEl) return;
    const isOpen = moodPopoverEl.style.display !== 'none';
    closeWeatherPopover();
    closeParkScorePopover();
    if (isOpen) {
      closeMoodPopover();
    } else {
      refreshMoodHUD();
      moodPopoverEl.style.display = 'flex';
      moodBadgeBtn.setAttribute('aria-expanded', 'true');
      sfx.collect();
    }
  });

  parkScoreBadgeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    if (!parkScorePopoverEl) return;
    const isOpen = parkScorePopoverEl.style.display !== 'none';
    closeWeatherPopover();
    closeMoodPopover();
    if (isOpen) {
      closeParkScorePopover();
    } else {
      parkScorePopoverEl.style.display = 'flex';
      parkScoreBadgeBtn.setAttribute('aria-expanded', 'true');
      refreshParkScoreHUD(Date.now(), false);
      sfx.collect();
    }
  });

  document.getElementById('btnOpenMoodBreakdown')?.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    closeMoodPopover();
    closeParkScorePopover();
    tabBtns.forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    const rosterTabBtn = document.querySelector<HTMLButtonElement>('.tab-btn[data-tab="tab-roster"]');
    rosterTabBtn?.classList.add('active');
    document.getElementById('tab-roster')?.classList.add('active');
    openMenu('half');
    updateUI();
    renderRosterTab();
  });

  document.addEventListener('click', (e) => {
    if (
      weatherPopoverEl &&
      weatherPopoverEl.style.display !== 'none' &&
      !weatherPopoverEl.contains(e.target as Node) &&
      e.target !== weatherBadgeBtn &&
      !weatherBadgeBtn?.contains(e.target as Node)
    ) {
      closeWeatherPopover();
    }
    if (
      moodPopoverEl &&
      moodPopoverEl.style.display !== 'none' &&
      !moodPopoverEl.contains(e.target as Node) &&
      e.target !== moodBadgeBtn &&
      !moodBadgeBtn?.contains(e.target as Node)
    ) {
      closeMoodPopover();
    }
    if (
      parkScorePopoverEl &&
      parkScorePopoverEl.style.display !== 'none' &&
      !parkScorePopoverEl.contains(e.target as Node) &&
      e.target !== parkScoreBadgeBtn &&
      !parkScoreBadgeBtn?.contains(e.target as Node)
    ) {
      closeParkScorePopover();
    }
  });

  function handleAndroidBackNavigation(): boolean {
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
      if (currentIntroStep === 3) {
        showIntroStep(2);
      } else if (currentIntroStep === 2) {
        showIntroStep(1);
      } else {
        commitIntroSelectionAndOpenGuide(true);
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
    if (isModalCurrentlyOpen('clearDecorConfirmModal') && clearDecorConfirmModal) {
      clearDecorConfirmModal.style.display = 'none';
      return true;
    }
    if (isModalCurrentlyOpen('clearTilesConfirmModal') && clearTilesConfirmModal) {
      clearTilesConfirmModal.style.display = 'none';
      return true;
    }
    if (isModalCurrentlyOpen('retireConfirmModal') && retireConfirmModal) {
      pendingRetireDogId = null;
      retireConfirmModal.style.display = 'none';
      return true;
    }
    if (isModalCurrentlyOpen('rerollModal')) {
      closeRerollModal();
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
    if (state.isPlacingDecor || state.isMovingParkSign) {
      cancelDecorPlacement();
      return true;
    }
    if (state.isClearingDecor) {
      stopSingleClearMode();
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

  loadGame();
  if (!state.hasSeenIntro) {
    openIntroModal();
  }

  lastTime = performance.now();
  let lastRosterUiRefresh = 0;
  let lastMoodUiRefresh = 0;
  let lastFreshToyTickSec = 0;
  let lastFreeTreatTickSec = -1;
  let lastLiveAppetiteState: TreatAppetiteState | null = null;
  let lastWhistleCooldownTickSec = -1;

  function loop(now: number): void {
    try {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = rawDt > 1 ? 0.016 : Math.min(0.05, Math.max(0, rawDt));

      if (!document.hidden && dt > 0) {
        const prevActiveSec = Math.floor(Math.max(0, Number(state.activePlaySeconds) || 0));
        state.activePlaySeconds = Math.max(0, Number(state.activePlaySeconds) || 0) + dt;
        const dgBefore = ensureCurrentDailyGoals();
        const prevDailyMin = Math.floor(Number(dgBefore.progress.activeMinutes) || 0);
        dgBefore.progress.activeMinutes = (Number(dgBefore.progress.activeMinutes) || 0) + dt / 60;
        const nextDailyMin = Math.floor(dgBefore.progress.activeMinutes);
        const nextActiveSec = Math.floor(state.activePlaySeconds);
        if (nextActiveSec !== prevActiveSec) {
          const activeTimeEl = document.getElementById('statActiveTime');
          if (activeTimeEl) {
            activeTimeEl.textContent = formatActivePlayTime(state.activePlaySeconds);
          }
          if (nextActiveSec % 15 === 0 || nextDailyMin !== prevDailyMin) {
            if (recordCheckInIfEligible()) {
              requestSave();
            }
            refreshDailyResetTimer();
            refreshGoalBadges();
            const goalsTabEl = document.getElementById('tab-goals');
            if (goalsTabEl && goalsTabEl.classList.contains('active') && gameModal && gameModal.style.display === 'flex') {
              renderGoalsTab(false);
            }
          }
        }
      }

      // Smooth rotational inertia after flicking the park (hard-clamped against NaN/runaway velocity)
      if (!Number.isFinite(cameraAngle)) {
        cameraAngle = 0;
      }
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

      const prevKongCeil = Math.ceil(state.kongTimer);
      const prevBaconCeil = Math.ceil(state.baconTimer);
      const prevCupCeil = Math.ceil(state.pupCupTimer);
      const prevXpCeil = Math.ceil(state.xpTreatTimer);
      const prevFeastCeil = Math.ceil(state.feastTimer);

      if (state.kongTimer > 0) {
        state.kongTimer = Math.max(0, state.kongTimer - dt);
        if (state.kongTimer === 0) state.kongStacks = 0;
      } else if (state.kongStacks > 0) {
        state.kongStacks = 0;
      }

      if (state.baconTimer > 0) {
        state.baconTimer = Math.max(0, state.baconTimer - dt);
        if (state.baconTimer === 0) {
          state.baconStacks = 0;
        }
      } else if (state.baconStacks > 0) {
        state.baconStacks = 0;
      }

      if (state.pupCupTimer > 0) {
        state.pupCupTimer = Math.max(0, state.pupCupTimer - dt);
        if (state.pupCupTimer === 0) {
          state.pupCupStacks = 0;
        }
      } else if (state.pupCupStacks > 0) {
        state.pupCupStacks = 0;
      }

      if (state.xpTreatTimer > 0) {
        state.xpTreatTimer = Math.max(0, state.xpTreatTimer - dt);
        if (state.xpTreatTimer === 0) state.xpTreatStacks = 0;
      } else if (state.xpTreatStacks > 0) {
        state.xpTreatStacks = 0;
      }

      if (state.feastTimer > 0) {
        state.feastTimer = Math.max(0, state.feastTimer - dt);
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
        } else if (cur >= 90) {
          // Ecstatic zone requires active care; extra decor & traits slow cooling, hunger speeds it up
          const ecstaticCoolPerSec =
            (HAPPINESS_ECSTATIC_LIVE_COOL_PER_MIN / 60) *
            getEcstaticDecorDecayMult() *
            getPackTraitBonuses().moodDecayMult *
            currentAppetite.decayMult;
          cur = Math.max(effectiveFloor, cur - ecstaticCoolPerSec * dt);
        } else if (cur > effectiveFloor) {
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
      } else if (freshNowMs - lastParkScoreLiveHudAt >= 1000) {
        refreshParkScoreHUD(freshNowMs, false);
      }
      if (nextMoodInfo.tier !== prevMoodTier) {
        updateUI();
      } else if (nextMoodInfo.roundedPct !== prevMoodRounded || appetiteChanged) {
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

      const applyToyPlayBonuses = (walker: Dog): void => {
        const trait = getBreedTrait(walker.breed);
        awardPlayMood(0.4, trait.playMoodBonus || 0);
        if (trait.playXpMult && trait.playXpMult > 1) {
          const entry = walker.getRosterEntry();
          if (entry && entry.level < MAX_DOG_LEVEL) {
            const stats = getEffectiveBreedStats(entry, walker.breed);
            const xpGain = Math.max(4, Math.round(BASE_TOY_PLAY_XP * trait.playXpMult * stats.quickLearner * getActiveXpBoostMult()));
            const leveledUp = grantDogXp(entry, xpGain);
            const pos = gridToScreen(walker.gx, walker.gy);
            addFloatingText(pos.x, pos.y - 34 * getScale(), leveledUp ? 'Level Up!' : `Bounce! +${xpGain} XP`, '#ffeaa7');
            if (leveledUp) {
              sfx.levelUp(getScreenPan(pos.x));
            }
            requestSave();
            updateUI();
          }
        }
      };

      type ParkToyKind = 'ball' | 'frisbee' | 'duck';

      const pointToSegmentDist = (
        px: number,
        py: number,
        ax: number,
        ay: number,
        bx: number,
        by: number
      ): number => {
        const abx = bx - ax;
        const aby = by - ay;
        const abLenSq = abx * abx + aby * aby;
        if (abLenSq <= 1e-6) return Math.hypot(px - ax, py - ay);
        const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / abLenSq));
        return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
      };

      const pickForwardToySpot = (
        walker: Dog,
        curGx: number,
        curGy: number,
        minDist: number,
        maxDist: number
      ): { gx: number; gy: number } => {
        const gridSize = getGridSize();
        const dogScreen = gridToScreen(walker.gx, walker.gy);
        const faceSign = walker.facingRight ? 1 : -1;

        // Determine forward direction in grid space from walk approach vector, falling back to screen-facing vector
        let fwdGx = walker.moveDirGx;
        let fwdGy = walker.moveDirGy;
        const moveLen = Math.hypot(fwdGx, fwdGy);
        if (moveLen > 0.5) {
          fwdGx /= moveLen;
          fwdGy /= moveLen;
        } else {
          const aheadGrid = screenToGrid(dogScreen.x + faceSign * 42, dogScreen.y);
          const adx = aheadGrid.gx - walker.gx;
          const ady = aheadGrid.gy - walker.gy;
          const alen = Math.hypot(adx, ady) || 1;
          fwdGx = adx / alen;
          fwdGy = ady / alen;
        }

        // Ensure primary forward axis aligns with the dog's visual facing direction on screen
        const probeScreen = gridToScreen(curGx + fwdGx, curGy + fwdGy);
        if ((probeScreen.x - dogScreen.x) * faceSign < -4) {
          const aheadGrid = screenToGrid(dogScreen.x + faceSign * 42, dogScreen.y);
          const adx = aheadGrid.gx - walker.gx;
          const ady = aheadGrid.gy - walker.gy;
          const alen = Math.hypot(adx, ady) || 1;
          fwdGx = adx / alen;
          fwdGy = ady / alen;
        }

        const baseAngle = Math.atan2(fwdGy, fwdGx);
        // Try narrow natural forward cone first, only widening if blocked by park edge/obstacles
        const conePasses = [0.52, 0.92, 1.32];
        let bestSpot: { gx: number; gy: number } | null = null;
        let bestScore = -Infinity;

        for (let pass = 0; pass < conePasses.length; pass++) {
          const maxCone = conePasses[pass];
          for (let tries = 0; tries < 8; tries++) {
            const offsetAngle = (Math.random() * 2 - 1) * maxCone;
            const angle = baseAngle + offsetAngle;
            const dist = minDist + Math.random() * (maxDist - minDist);
            const rawGx = curGx + Math.cos(angle) * dist;
            const rawGy = curGy + Math.sin(angle) * dist;
            if (rawGx < 0.65 || rawGx > gridSize - 0.65 || rawGy < 0.65 || rawGy > gridSize - 0.65) {
              continue;
            }
            const cand = pushOutsideAllObstacles(rawGx, rawGy, 0.1);
            const actualDx = cand.gx - curGx;
            const actualDy = cand.gy - curGy;
            const actualDist = Math.hypot(actualDx, actualDy);
            if (actualDist < 0.72) continue;

            const forwardDot = (actualDx * fwdGx + actualDy * fwdGy) / actualDist;
            if (forwardDot <= 0.12) continue;

            const candScreen = gridToScreen(cand.gx, cand.gy);
            const screenForward = (candScreen.x - dogScreen.x) * faceSign;
            const waterPenalty = isLiquidWaterTile(cand.gx, cand.gy) ? -2.2 : 0;
            const score = forwardDot * 3.0 + (screenForward > 0 ? 1.8 : -1.5) + Math.min(actualDist, maxDist) * 0.4 + waterPenalty;
            if (score > bestScore) {
              bestScore = score;
              bestSpot = cand;
            }
          }
          if (bestSpot && bestScore > 2.4) break;
        }

        if (!bestSpot) {
          // Cornered against fence fallback: pick furthest valid spot maximizing forward alignment
          const fallbackSteps = 12;
          for (let i = 0; i < fallbackSteps; i++) {
            const angle = baseAngle + ((i / fallbackSteps) * Math.PI * 2 - Math.PI);
            const dist = minDist + 0.25;
            const cand = pushOutsideAllObstacles(
              Math.max(0.7, Math.min(gridSize - 0.7, curGx + Math.cos(angle) * dist)),
              Math.max(0.7, Math.min(gridSize - 0.7, curGy + Math.sin(angle) * dist)),
              0.1
            );
            const actualDx = cand.gx - curGx;
            const actualDy = cand.gy - curGy;
            const actualDist = Math.hypot(actualDx, actualDy);
            if (actualDist < 0.45) continue;
            const forwardDot = (actualDx * fwdGx + actualDy * fwdGy) / actualDist;
            const waterPenalty = isLiquidWaterTile(cand.gx, cand.gy) ? -2.2 : 0;
            const score = forwardDot * 2.5 + actualDist * 0.5 + waterPenalty;
            if (score > bestScore) {
              bestScore = score;
              bestSpot = cand;
            }
          }
        }

        const chosen = bestSpot || pushOutsideAllObstacles(
          Math.max(0.7, Math.min(gridSize - 0.7, curGx + fwdGx * minDist)),
          Math.max(0.7, Math.min(gridSize - 0.7, curGy + fwdGy * minDist)),
          0.1
        );

        const chosenScreen = gridToScreen(chosen.gx, chosen.gy);
        if (Math.abs(chosenScreen.x - dogScreen.x) > 2) {
          walker.facingRight = chosenScreen.x >= dogScreen.x;
        }
        return chosen;
      };

      const isEligibleForToy = (d: Dog): boolean =>
        d.state !== 'SLIDE_CLIMB' &&
        d.state !== 'SLIDE_DOWN' &&
        d.state !== 'SWIM' &&
        d.state !== 'SKATE' &&
        d.state !== 'DRINK' &&
        d.state !== 'EAT' &&
        d.state !== 'SLEEP' &&
        !d.isNightSleep &&
        !d.slideTarget &&
        !d.swimTarget &&
        !d.drinkTarget &&
        !d.treatTarget &&
        !d.onReachToy;

      const isEligibleForBallPass = (d: Dog, kicker: Dog): boolean =>
        d !== kicker &&
        d.state !== 'SLEEP' &&
        isEligibleForToy(d);

      const dispatchDogToToy = (walker: Dog, toyKind: ParkToyKind, comboDepth = 0): boolean => {
        let rawGx = 0;
        let rawGy = 0;
        if (toyKind === 'ball') {
          if (!state.hasTennisBall) return false;
          rawGx = tennisBall.isRolling ? tennisBall.targetGx : tennisBall.gx;
          rawGy = tennisBall.isRolling ? tennisBall.targetGy : tennisBall.gy;
        } else if (toyKind === 'frisbee') {
          if (!state.hasFrisbee) return false;
          rawGx = frisbee.isMoving ? frisbee.targetGx : frisbee.gx;
          rawGy = frisbee.isMoving ? frisbee.targetGy : frisbee.gy;
        } else {
          if (!state.hasDuck) return false;
          rawGx = duck.isMoved ? duck.targetGx : duck.gx;
          rawGy = duck.isMoved ? duck.targetGy : duck.gy;
        }

        const safeSpot = pushOutsideAllObstacles(rawGx, rawGy, 0.08);
        if (toyKind === 'ball' && !tennisBall.isRolling) {
          tennisBall.gx = safeSpot.gx;
          tennisBall.gy = safeSpot.gy;
        } else if (toyKind === 'frisbee' && !frisbee.isMoving) {
          frisbee.gx = safeSpot.gx;
          frisbee.gy = safeSpot.gy;
        } else if (toyKind === 'duck' && !duck.isMoved) {
          duck.gx = safeSpot.gx;
          duck.gy = safeSpot.gy;
        }

        if (findNavPath(walker.gx, walker.gy, safeSpot.gx, safeSpot.gy) === null) {
          return false;
        }

        const BALL_DRAG = 3.15;
        const FRISBEE_DRAG = 2.15;
        const DUCK_DRAG = 3.85;

        const launchTennisBallToward = (
          kicker: Dog,
          startGx: number,
          startGy: number,
          targetGx: number,
          targetGy: number
        ): void => {
          const dx = targetGx - startGx;
          const dy = targetGy - startGy;
          const dist = Math.hypot(dx, dy) || 0.01;
          const launchSpeed = Math.max(4.6, Math.min(9.8, dist * (BALL_DRAG + 0.32)));
          tennisBall.vx = (dx / dist) * launchSpeed;
          tennisBall.vy = (dy / dist) * launchSpeed;
          tennisBall.z = Math.max(tennisBall.z, 1.5);
          tennisBall.vz = 115 + Math.random() * 35;
          tennisBall.squash = 0.24;
          tennisBall.isRolling = true;
          tennisBall.ricochetCount = 0;
          tennisBall.kicker = kicker;
          tennisBall.kickerGrace = 0.28;
          tennisBall.chaser = null;
          tennisBall.targetGx = targetGx;
          tennisBall.targetGy = targetGy;
        };

        const launchFrisbeeToward = (
          kicker: Dog,
          startGx: number,
          startGy: number,
          targetGx: number,
          targetGy: number
        ): void => {
          const dx = targetGx - startGx;
          const dy = targetGy - startGy;
          const dist = Math.hypot(dx, dy) || 0.01;
          const launchSpeed = Math.max(4.4, Math.min(8.6, dist * (FRISBEE_DRAG + 0.35)));
          frisbee.vx = (dx / dist) * launchSpeed;
          frisbee.vy = (dy / dist) * launchSpeed;
          frisbee.z = Math.max(frisbee.z, 2.5);
          frisbee.vz = 72 + Math.random() * 18;
          frisbee.curveRate = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.34);
          frisbee.wobble = 0.14;
          frisbee.isMoving = true;
          frisbee.ricochetCount = 0;
          frisbee.kicker = kicker;
          frisbee.kickerGrace = 0.30;
          frisbee.chaser = null;
          frisbee.targetGx = targetGx;
          frisbee.targetGy = targetGy;
        };

        const launchDuckToward = (
          kicker: Dog,
          startGx: number,
          startGy: number,
          targetGx: number,
          targetGy: number
        ): void => {
          const dx = targetGx - startGx;
          const dy = targetGy - startGy;
          const dist = Math.hypot(dx, dy) || 0.01;
          const launchSpeed = Math.max(3.8, Math.min(7.2, dist * (DUCK_DRAG + 0.25)));
          duck.vx = (dx / dist) * launchSpeed;
          duck.vy = (dy / dist) * launchSpeed;
          duck.z = Math.max(duck.z, 1.0);
          duck.vz = 68 + Math.random() * 18;
          duck.squash = 0.26;
          duck.wobble = 0.55;
          const duckLaunchScreenX = getGridVectorScreenX(dx, dy);
          if (Math.abs(duckLaunchScreenX) > 0.05) {
            duck.facingRight = duckLaunchScreenX >= 0;
          }
          duck.isMoved = true;
          duck.ricochetCount = 0;
          duck.kicker = kicker;
          duck.kickerGrace = 0.30;
          duck.chaser = null;
          duck.targetGx = targetGx;
          duck.targetGy = targetGy;
        };

        walker.cancelSlide();
        walker.cancelSwim();
        walker.cancelDrink();
        walker.setWalkTarget(safeSpot.gx, safeSpot.gy);
        walker.digOnArrival = false;
        walker.state = 'WALK';
        if (toyKind === 'ball') {
          tennisBall.chaser = walker;
        } else if (toyKind === 'frisbee') {
          frisbee.chaser = walker;
        } else {
          duck.chaser = walker;
        }
        walker.onReachToy = () => {
          applyToyPlayBonuses(walker);
          walker.petBounce = 0.28;

          let kickedBallToReceiver = false;

          if (toyKind === 'ball') {
            sfx.squeak(getGridPan(tennisBall.gx, tennisBall.gy));
            const startGx = tennisBall.gx;
            const startGy = tennisBall.gy;
            const nextSpot = pickForwardToySpot(walker, startGx, startGy, 1.25, 2.55);
            launchTennisBallToward(walker, startGx, startGy, nextSpot.gx, nextSpot.gy);

            // If the ball was kicked close to another awake pup, give them a high chance to play with it!
            if (tennisBall.passChainCount < 3 && dogs.length > 1) {
              let bestReceiver: Dog | null = null;
              let bestProximity = Infinity;
              for (const other of dogs) {
                if (!isEligibleForBallPass(other, walker)) continue;
                const endDist = Math.hypot(other.gx - nextSpot.gx, other.gy - nextSpot.gy);
                const pathDist = pointToSegmentDist(other.gx, other.gy, startGx, startGy, nextSpot.gx, nextSpot.gy);
                const proximity = Math.min(endDist, pathDist + 0.25);
                if (proximity <= 1.55 && proximity < bestProximity) {
                  bestProximity = proximity;
                  bestReceiver = other;
                }
              }
              if (bestReceiver) {
                const passChance = bestProximity <= 0.95 ? 0.72 : 0.50;
                if (Math.random() < passChance && dispatchDogToToy(bestReceiver, 'ball', 0)) {
                  kickedBallToReceiver = true;
                  tennisBall.passChainCount += 1;
                  tennisBall.timer = 8.0 + Math.random() * 6.0;
                  bestReceiver.petBounce = 0.24;
                }
              }
            }
          } else if (toyKind === 'frisbee') {
            sfx.frisbeeWhoosh(getGridPan(frisbee.gx, frisbee.gy));
            const startGx = frisbee.gx;
            const startGy = frisbee.gy;
            const nextSpot = pickForwardToySpot(walker, startGx, startGy, 1.45, 2.85);
            launchFrisbeeToward(walker, startGx, startGy, nextSpot.gx, nextSpot.gy);
          } else {
            sfx.quack(getGridPan(duck.gx, duck.gy));
            const startGx = duck.gx;
            const startGy = duck.gy;
            const nextSpot = pickForwardToySpot(walker, startGx, startGy, 0.95, 1.75);
            launchDuckToward(walker, startGx, startGy, nextSpot.gx, nextSpot.gy);
          }

          // After batting the toy, occasionally chain into chasing the same toy again (22%, if not passed)
          // or running to another owned toy (16%); majority of the time, walk off somewhere else.
          if (comboDepth < 1) {
            const followRoll = Math.random();
            if (!kickedBallToReceiver && followRoll < 0.22) {
              if (dispatchDogToToy(walker, toyKind, comboDepth + 1)) {
                return;
              }
            } else if (followRoll < (kickedBallToReceiver ? 0.16 : 0.38)) {
              const otherToys: ParkToyKind[] = [];
              if (toyKind !== 'ball' && state.hasTennisBall) otherToys.push('ball');
              if (toyKind !== 'frisbee' && state.hasFrisbee) otherToys.push('frisbee');
              if (toyKind !== 'duck' && state.hasDuck) otherToys.push('duck');
              if (otherToys.length > 0) {
                const pickOther = otherToys[Math.floor(Math.random() * otherToys.length)];
                if (dispatchDogToToy(walker, pickOther, comboDepth + 1)) {
                  return;
                }
              }
            }
          }

          walker.pickNewTarget();
        };
        return true;
      };

      // Shared sub-stepped collision resolver for park toys against fences, static park obstacles, and bystander dogs
      interface ToyPhysBody {
        gx: number;
        gy: number;
        vx: number;
        vy: number;
        kicker: Dog | null;
        kickerGrace: number;
        chaser: Dog | null;
      }

      const resolveToyWorldCollisions = (
        body: ToyPhysBody,
        radius: number,
        restitution: number,
        dogRestitution: number,
        gridSz: number,
        onHit: (hitGx: number, hitGy: number, impactSpeed: number, splashBlue: boolean) => void
      ): void => {
        const minEdge = 0.36;
        const maxEdge = gridSz - 0.36;

        // 1. Park perimeter fences
        if (body.gx < minEdge) {
          body.gx = minEdge;
          if (body.vx < 0) {
            const imp = Math.abs(body.vx);
            body.vx = -body.vx * restitution;
            onHit(body.gx, body.gy, imp, false);
          }
        } else if (body.gx > maxEdge) {
          body.gx = maxEdge;
          if (body.vx > 0) {
            const imp = Math.abs(body.vx);
            body.vx = -body.vx * restitution;
            onHit(body.gx, body.gy, imp, false);
          }
        }
        if (body.gy < minEdge) {
          body.gy = minEdge;
          if (body.vy < 0) {
            const imp = Math.abs(body.vy);
            body.vy = -body.vy * restitution;
            onHit(body.gx, body.gy, imp, false);
          }
        } else if (body.gy > maxEdge) {
          body.gy = maxEdge;
          if (body.vy > 0) {
            const imp = Math.abs(body.vy);
            body.vy = -body.vy * restitution;
            onHit(body.gx, body.gy, imp, false);
          }
        }

        // 2. Static park obstacles (trees, hydrants, fountains, lamps, mushrooms, doghouse/manor, slides, water bowl)
        for (let i = 0; i < cachedStaticObstacles.length; i++) {
          const obs = cachedStaticObstacles[i];
          let nx = 0;
          let ny = 0;
          let hit = false;
          let hitX = body.gx;
          let hitY = body.gy;

          if (obs.kind === 'circle') {
            const minDist = obs.r + radius;
            const dx = body.gx - obs.cx;
            const dy = body.gy - obs.cy;
            const distSq = dx * dx + dy * dy;
            if (distSq < minDist * minDist) {
              hit = true;
              const dist = Math.sqrt(distSq);
              if (dist > 1e-4) {
                nx = dx / dist;
                ny = dy / dist;
              } else {
                const spd = Math.hypot(body.vx, body.vy) || 1;
                nx = -body.vx / spd;
                ny = -body.vy / spd;
              }
              body.gx = obs.cx + nx * (minDist + 0.004);
              body.gy = obs.cy + ny * (minDist + 0.004);
              hitX = obs.cx + nx * obs.r;
              hitY = obs.cy + ny * obs.r;
            }
          } else {
            const closestX = Math.max(obs.minGx, Math.min(obs.maxGx, body.gx));
            const closestY = Math.max(obs.minGy, Math.min(obs.maxGy, body.gy));
            const dx = body.gx - closestX;
            const dy = body.gy - closestY;
            const distSq = dx * dx + dy * dy;
            if (distSq < radius * radius) {
              hit = true;
              if (distSq > 1e-8) {
                const dist = Math.sqrt(distSq);
                nx = dx / dist;
                ny = dy / dist;
                body.gx = closestX + nx * (radius + 0.004);
                body.gy = closestY + ny * (radius + 0.004);
                hitX = closestX;
                hitY = closestY;
              } else {
                const dLeft = Math.abs(body.gx - obs.minGx);
                const dRight = Math.abs(obs.maxGx - body.gx);
                const dTop = Math.abs(body.gy - obs.minGy);
                const dBottom = Math.abs(obs.maxGy - body.gy);
                const minD = Math.min(dLeft, dRight, dTop, dBottom);
                if (minD === dLeft) {
                  nx = -1; ny = 0;
                  body.gx = obs.minGx - (radius + 0.004);
                } else if (minD === dRight) {
                  nx = 1; ny = 0;
                  body.gx = obs.maxGx + (radius + 0.004);
                } else if (minD === dTop) {
                  nx = 0; ny = -1;
                  body.gy = obs.minGy - (radius + 0.004);
                } else {
                  nx = 0; ny = 1;
                  body.gy = obs.maxGy + (radius + 0.004);
                }
                hitX = body.gx;
                hitY = body.gy;
              }
            }
          }

          if (hit) {
            const vn = body.vx * nx + body.vy * ny;
            if (vn < 0) {
              const imp = -vn;
              body.vx -= (1 + restitution) * vn * nx;
              body.vy -= (1 + restitution) * vn * ny;
              const jitter = (Math.random() - 0.5) * 0.09;
              const cosJ = Math.cos(jitter);
              const sinJ = Math.sin(jitter);
              const rvx = body.vx * cosJ - body.vy * sinJ;
              const rvy = body.vx * sinJ + body.vy * cosJ;
              body.vx = rvx;
              body.vy = rvy;
              const isWaterObject = obs.key === 'bowl' || obs.key.startsWith('fountain:');
              onHit(hitX, hitY, imp, isWaterObject);
            }
          }
        }

        // 3. Bystander dogs (excluding active chaser, just-kicked grace window, and dogs on slides)
        for (let i = 0; i < dogs.length; i++) {
          const d = dogs[i];
          if (d === body.chaser) continue;
          if (d === body.kicker && body.kickerGrace > 0) continue;
          if (d.state === 'SLIDE_CLIMB' || d.state === 'SLIDE_DOWN') continue;
          const minDist = radius + 0.23;
          const dx = body.gx - d.gx;
          const dy = body.gy - d.gy;
          const distSq = dx * dx + dy * dy;
          if (distSq < minDist * minDist && distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            const vn = body.vx * nx + body.vy * ny;
            if (vn < 0) {
              const imp = -vn;
              body.gx = d.gx + nx * (minDist + 0.004);
              body.gy = d.gy + ny * (minDist + 0.004);
              body.vx -= (1 + dogRestitution) * vn * nx;
              body.vy -= (1 + dogRestitution) * vn * ny;
              if (d.state !== 'SLEEP') {
                d.petBounce = Math.max(d.petBounce, 0.22);
              }
              onHit((body.gx + d.gx) * 0.5, (body.gy + d.gy) * 0.5, imp, false);
            }
          }
        }
      };

      const spawnToyImpactParticles = (
        hitGx: number,
        hitGy: number,
        heightPx: number,
        primaryColor: string,
        splashBlue: boolean
      ): void => {
        const hitScreen = gridToScreen(hitGx, hitGy);
        const s = getScale();
        const hitY = hitScreen.y - (4 + heightPx) * s;
        particles.push({
          x: hitScreen.x,
          y: hitY,
          vx: 0,
          vy: 0,
          life: 0.24,
          maxLife: 0.24,
          color: splashBlue ? '#74b9ff' : primaryColor,
          size: 3.5,
          isRing: true
        });
        const burstCount = splashBlue ? 5 : 4;
        for (let p = 0; p < burstCount; p++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 22 + Math.random() * 34;
          particles.push({
            x: hitScreen.x,
            y: hitY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 16,
            life: 0.26 + Math.random() * 0.16,
            maxLife: 0.42,
            color: splashBlue ? (p % 2 === 0 ? '#74b9ff' : '#dff9fb') : (p % 2 === 0 ? '#ffffff' : primaryColor),
            size: 1.6 + Math.random() * 1.4
          });
        }
      };

      const spawnToyWaterSplash = (gx: number, gy: number, intensity = 1, playSound = true): void => {
        const pos = gridToScreen(gx, gy);
        const s = getScale();
        const count = Math.max(4, Math.min(10, Math.round(5 + intensity * 4)));
        for (let p = 0; p < count; p++) {
          const ang = (Math.PI * 2 * p) / count + (Math.random() - 0.5) * 0.55;
          const spd = (14 + Math.random() * 22) * (0.7 + intensity * 0.4);
          particles.push({
            x: pos.x + Math.cos(ang) * 4 * s,
            y: pos.y - 1 * s,
            vx: Math.cos(ang) * spd,
            vy: -18 - Math.random() * (18 * Math.min(1.5, intensity)),
            life: 0.34 + Math.random() * 0.16,
            maxLife: 0.50,
            color: p % 2 === 0 ? '#dff9fb' : '#74d7ff',
            size: (1.7 + Math.random() * 1.2) * s
          });
        }
        if (playSound) {
          sfx.swimSplash(getGridPan(gx, gy), Math.max(0.35, Math.min(0.85, 0.45 * intensity)));
        }
      };

      const nudgeTennisBallFromImpact = (nx: number, ny: number, imp: number): void => {
        const boost = Math.max(2.0, Math.min(5.2, imp * 0.85));
        tennisBall.vx = -nx * boost;
        tennisBall.vy = -ny * boost;
        tennisBall.z = Math.max(tennisBall.z, 1.0);
        tennisBall.vz = Math.max(tennisBall.vz, 75);
        tennisBall.squash = Math.max(tennisBall.squash, 0.24);
        tennisBall.isRolling = true;
      };

      const nudgeFrisbeeFromImpact = (nx: number, ny: number, imp: number): void => {
        const boost = Math.max(1.8, Math.min(4.6, imp * 0.72));
        frisbee.vx = -nx * boost;
        frisbee.vy = -ny * boost;
        frisbee.z = Math.max(frisbee.z, 1.5);
        frisbee.vz = Math.max(frisbee.vz, 38);
        frisbee.wobble = Math.max(frisbee.wobble, 0.45);
        frisbee.curveRate = (Math.random() < 0.5 ? -1 : 1) * 0.25;
        frisbee.isMoving = true;
      };

      const nudgeDuckFromImpact = (nx: number, ny: number, imp: number): void => {
        const boost = Math.max(1.6, Math.min(4.0, imp * 0.65));
        duck.vx = -nx * boost;
        duck.vy = -ny * boost;
        duck.z = Math.max(duck.z, 0.8);
        duck.vz = Math.max(duck.vz, 48);
        duck.squash = Math.max(duck.squash, 0.30);
        duck.wobble = Math.max(duck.wobble, 0.62);
        duck.quackPhase += 1.4;
        const duckImpactScreenX = getGridVectorScreenX(duck.vx, duck.vy);
        if (Math.abs(duckImpactScreenX) > 0.05) {
          duck.facingRight = duckImpactScreenX >= 0;
        }
        duck.isMoved = true;
      };

      if (state.hasTennisBall) {
        const BALL_DRAG = 3.15;
        const BALL_RADIUS = 0.12;
        const BALL_GRAVITY = 385;
        const BALL_RESTITUTION = 0.84;

        tennisBall.bouncePhase += dt;
        tennisBall.squash *= Math.exp(-16 * dt);
        if (tennisBall.soundCooldown > 0) tennisBall.soundCooldown = Math.max(0, tennisBall.soundCooldown - dt);
        if (tennisBall.chaserRedirectCooldown > 0) {
          tennisBall.chaserRedirectCooldown = Math.max(0, tennisBall.chaserRedirectCooldown - dt);
        }
        if (tennisBall.kickerGrace > 0) {
          tennisBall.kickerGrace = Math.max(0, tennisBall.kickerGrace - dt);
          if (tennisBall.kickerGrace <= 0) tennisBall.kicker = null;
        }
        if (tennisBall.chaser && (!tennisBall.chaser.onReachToy || tennisBall.chaser.state !== 'WALK')) {
          tennisBall.chaser = null;
        }

        const triggerBallRicochet = (
          hitGx: number,
          hitGy: number,
          impactSpeed: number,
          splashBlue = false,
          overrideQuack = false
        ): void => {
          tennisBall.ricochetCount += 1;
          tennisBall.vz = Math.max(tennisBall.vz, 72 + Math.min(62, impactSpeed * 10));
          tennisBall.squash = Math.max(tennisBall.squash, Math.min(0.36, 0.16 + impactSpeed * 0.03));

          if (tennisBall.soundCooldown <= 0) {
            const hitPan = getGridPan(hitGx, hitGy);
            if (overrideQuack) {
              sfx.duckBonk(tennisBall.ricochetCount - 1, hitPan);
            } else {
              sfx.ballBounce(tennisBall.ricochetCount - 1, hitPan);
            }
            tennisBall.soundCooldown = 0.075;
            spawnToyImpactParticles(hitGx, hitGy, tennisBall.z, '#d8ff66', splashBlue);
          }

          const gridSz = getGridSize();
          const pred = pushOutsideAllObstacles(
            Math.max(0.4, Math.min(gridSz - 0.4, tennisBall.gx + tennisBall.vx / BALL_DRAG)),
            Math.max(0.4, Math.min(gridSz - 0.4, tennisBall.gy + tennisBall.vy / BALL_DRAG)),
            0.1
          );
          tennisBall.targetGx = pred.gx;
          tennisBall.targetGy = pred.gy;
          if (
            tennisBall.chaser &&
            tennisBall.chaser.onReachToy &&
            tennisBall.chaser.state === 'WALK' &&
            tennisBall.chaserRedirectCooldown <= 0
          ) {
            tennisBall.chaser.setWalkTarget(pred.gx, pred.gy);
            tennisBall.chaserRedirectCooldown = 0.16;
          }
        };

        const ballOverLiquid = isLiquidWaterTile(tennisBall.gx, tennisBall.gy);
        if (tennisBall.isRolling || tennisBall.z > 0 || Math.abs(tennisBall.vz) > 1) {
          tennisBall.vz -= BALL_GRAVITY * dt;
          tennisBall.z += tennisBall.vz * dt;
          if (tennisBall.z <= 0) {
            const impactVz = Math.abs(tennisBall.vz);
            tennisBall.z = 0;
            if (ballOverLiquid) {
              // No bounce in liquid water: plunge slightly under the surface and float with buoyant damping
              tennisBall.vz = 0;
              if (impactVz > 12) {
                tennisBall.waterDipVel = Math.max(tennisBall.waterDipVel, Math.min(42, 16 + impactVz * 0.24));
                if (tennisBall.soundCooldown <= 0) {
                  spawnToyWaterSplash(tennisBall.gx, tennisBall.gy, Math.min(1.4, impactVz / 80), true);
                  tennisBall.soundCooldown = 0.14;
                }
              }
            } else if (impactVz > 26) {
              tennisBall.squash = Math.max(tennisBall.squash, Math.min(0.24, impactVz * 0.0018));
              tennisBall.vz = -tennisBall.vz * 0.56;
            } else {
              tennisBall.vz = 0;
              const hSpeed = Math.hypot(tennisBall.vx, tennisBall.vy);
              if (tennisBall.isRolling && hSpeed > 1.4) {
                tennisBall.vz = Math.min(48, hSpeed * 7.5);
              }
            }
          }
        }
        // Buoyancy spring in liquid water (resets smoothly on dry ground or frozen ice)
        if (ballOverLiquid && tennisBall.z <= 0.6) {
          if (!tennisBall.wasInWater) {
            tennisBall.wasInWater = true;
            const entrySpeed = Math.hypot(tennisBall.vx, tennisBall.vy);
            tennisBall.waterDipVel = Math.max(tennisBall.waterDipVel, Math.min(34, 14 + entrySpeed * 4.5));
            if (tennisBall.soundCooldown <= 0) {
              spawnToyWaterSplash(tennisBall.gx, tennisBall.gy, Math.max(0.6, Math.min(1.2, entrySpeed * 0.3)), entrySpeed > 0.35);
              tennisBall.soundCooldown = 0.16;
            }
          }
          const restDip = 3.2;
          const springAcc = (restDip - tennisBall.waterDip) * 44 - tennisBall.waterDipVel * 7.8;
          tennisBall.waterDipVel += springAcc * dt;
          tennisBall.waterDip = Math.max(0, Math.min(10.5, tennisBall.waterDip + tennisBall.waterDipVel * dt));
        } else {
          tennisBall.wasInWater = false;
          tennisBall.waterDip *= Math.exp(-14 * dt);
          tennisBall.waterDipVel = 0;
        }

        if (tennisBall.isRolling) {
          ensureNavCache();
          const gridSz = getGridSize();
          const startSpeed = Math.hypot(tennisBall.vx, tennisBall.vy);
          const steps = Math.max(1, Math.min(12, Math.ceil((startSpeed * dt) / 0.05)));
          const subDt = dt / steps;

          for (let step = 0; step < steps; step++) {
            tennisBall.gx += tennisBall.vx * subDt;
            tennisBall.gy += tennisBall.vy * subDt;

            resolveToyWorldCollisions(
              tennisBall,
              BALL_RADIUS,
              BALL_RESTITUTION,
              0.74,
              gridSz,
              (hx, hy, imp, splashBlue) => triggerBallRicochet(hx, hy, imp, splashBlue)
            );

            // Bounce off Frisbee & knock it into a glide
            if (state.hasFrisbee) {
              const minDist = BALL_RADIUS + 0.21;
              const dx = tennisBall.gx - frisbee.gx;
              const dy = tennisBall.gy - frisbee.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                tennisBall.gx = frisbee.gx + nx * (minDist + 0.004);
                tennisBall.gy = frisbee.gy + ny * (minDist + 0.004);
                const vn = tennisBall.vx * nx + tennisBall.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  tennisBall.vx -= (1 + 0.78) * vn * nx;
                  tennisBall.vy -= (1 + 0.78) * vn * ny;
                  nudgeFrisbeeFromImpact(nx, ny, imp);
                  triggerBallRicochet((tennisBall.gx + frisbee.gx) * 0.5, (tennisBall.gy + frisbee.gy) * 0.5, imp);
                }
              }
            }

            // Bounce off Rubber Duck & make it scoot and wobble
            if (state.hasDuck) {
              const minDist = BALL_RADIUS + 0.20;
              const dx = tennisBall.gx - duck.gx;
              const dy = tennisBall.gy - duck.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                tennisBall.gx = duck.gx + nx * (minDist + 0.004);
                tennisBall.gy = duck.gy + ny * (minDist + 0.004);
                const vn = tennisBall.vx * nx + tennisBall.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  tennisBall.vx -= (1 + 0.76) * vn * nx;
                  tennisBall.vy -= (1 + 0.76) * vn * ny;
                  nudgeDuckFromImpact(nx, ny, imp);
                  triggerBallRicochet((tennisBall.gx + duck.gx) * 0.5, (tennisBall.gy + duck.gy) * 0.5, imp, false, true);
                }
              }
            }

            const activeBallDrag = (tennisBall.z <= 0.5 && isLiquidWaterTile(tennisBall.gx, tennisBall.gy)) ? 5.0 : BALL_DRAG;
            const drag = Math.exp(-activeBallDrag * subDt);
            tennisBall.vx *= drag;
            tennisBall.vy *= drag;
          }

          const curSpeed = Math.hypot(tennisBall.vx, tennisBall.vy);
          const screenSpinDir = (tennisBall.vx - tennisBall.vy) >= 0 ? 1 : -1;
          tennisBall.spinAngle += screenSpinDir * curSpeed * dt * 4.4;

          if (curSpeed < 0.24) {
            tennisBall.vx = 0;
            tennisBall.vy = 0;
            tennisBall.isRolling = false;
            const safeObs = pushOutsideAllObstacles(tennisBall.gx, tennisBall.gy, 0.1);
            const safeRest = pushToyClearOfRestingDogs(safeObs.gx, safeObs.gy);
            tennisBall.gx = safeRest.gx;
            tennisBall.gy = safeRest.gy;
            tennisBall.targetGx = safeRest.gx;
            tennisBall.targetGy = safeRest.gy;
            if (
              tennisBall.chaser &&
              tennisBall.chaser.onReachToy &&
              tennisBall.chaser.state === 'WALK' &&
              Math.hypot(tennisBall.chaser.targetGx - safeRest.gx, tennisBall.chaser.targetGy - safeRest.gy) > 0.22
            ) {
              tennisBall.chaser.setWalkTarget(safeRest.gx, safeRest.gy);
            }
          }
        } else {
          tennisBall.timer -= dt;
          if (tennisBall.timer <= 0 && dogs.length > 0) {
            tennisBall.timer = 8.0 + Math.random() * 6.0;
            tennisBall.passChainCount = 0;
            const eligible = dogs.filter(isEligibleForToy);
            if (eligible.length > 0) {
              const walker = eligible[Math.floor(Math.random() * eligible.length)];
              dispatchDogToToy(walker, 'ball', 0);
            }
          }
        }
      }

      if (state.hasFrisbee) {
        const FRISBEE_AIR_DRAG = 2.15;
        const FRISBEE_GROUND_DRAG = 4.6;
        const FRISBEE_RADIUS = 0.19;
        const FRISBEE_GRAVITY = 155;
        const FRISBEE_RESTITUTION = 0.68;

        frisbee.wobblePhase += dt;
        frisbee.wobble *= Math.exp(-5.2 * dt);
        if (frisbee.soundCooldown > 0) frisbee.soundCooldown = Math.max(0, frisbee.soundCooldown - dt);
        if (frisbee.chaserRedirectCooldown > 0) {
          frisbee.chaserRedirectCooldown = Math.max(0, frisbee.chaserRedirectCooldown - dt);
        }
        if (frisbee.kickerGrace > 0) {
          frisbee.kickerGrace = Math.max(0, frisbee.kickerGrace - dt);
          if (frisbee.kickerGrace <= 0) frisbee.kicker = null;
        }
        if (frisbee.chaser && (!frisbee.chaser.onReachToy || frisbee.chaser.state !== 'WALK')) {
          frisbee.chaser = null;
        }

        const triggerFrisbeeRicochet = (
          hitGx: number,
          hitGy: number,
          impactSpeed: number,
          splashBlue = false,
          overrideQuack = false
        ): void => {
          frisbee.ricochetCount += 1;
          frisbee.wobble = Math.max(frisbee.wobble, Math.min(0.68, 0.34 + impactSpeed * 0.06));
          frisbee.curveRate = -frisbee.curveRate * 0.7;
          // Crisp flat deflection (tiny lift pop if airborne, no high ball-like bounce)
          if (frisbee.z > 1) {
            frisbee.vz = Math.max(frisbee.vz, 22);
          }

          if (frisbee.soundCooldown <= 0) {
            const hitPan = getGridPan(hitGx, hitGy);
            if (overrideQuack) {
              sfx.duckBonk(frisbee.ricochetCount - 1, hitPan);
            } else {
              sfx.frisbeeClack(frisbee.ricochetCount - 1, hitPan);
            }
            frisbee.soundCooldown = 0.08;
            spawnToyImpactParticles(hitGx, hitGy, frisbee.z, '#74b9ff', splashBlue);
          }

          const gridSz = getGridSize();
          const pred = pushOutsideAllObstacles(
            Math.max(0.4, Math.min(gridSz - 0.4, frisbee.gx + frisbee.vx / FRISBEE_AIR_DRAG)),
            Math.max(0.4, Math.min(gridSz - 0.4, frisbee.gy + frisbee.vy / FRISBEE_AIR_DRAG)),
            0.1
          );
          frisbee.targetGx = pred.gx;
          frisbee.targetGy = pred.gy;
          if (
            frisbee.chaser &&
            frisbee.chaser.onReachToy &&
            frisbee.chaser.state === 'WALK' &&
            frisbee.chaserRedirectCooldown <= 0
          ) {
            frisbee.chaser.setWalkTarget(pred.gx, pred.gy);
            frisbee.chaserRedirectCooldown = 0.16;
          }
        };

        // Smooth aerodynamic glide height (floats while spinning fast, settles into buoyant water without bouncing)
        const frisbeeOverLiquid = isLiquidWaterTile(frisbee.gx, frisbee.gy);
        if (frisbee.isMoving || frisbee.z > 0 || Math.abs(frisbee.vz) > 1) {
          const hSpeed = Math.hypot(frisbee.vx, frisbee.vy);
          const liftFactor = frisbee.isMoving && frisbee.z > 1.5 ? Math.min(0.72, hSpeed * 0.13) : 0;
          const effGravity = FRISBEE_GRAVITY * (1 - liftFactor);
          frisbee.vz -= effGravity * dt;
          frisbee.z += frisbee.vz * dt;
          if (frisbee.z > 22) {
            frisbee.z = 22;
            if (frisbee.vz > 0) frisbee.vz *= 0.4;
          }
          if (frisbee.z <= 0) {
            const impactVz = Math.abs(frisbee.vz);
            frisbee.z = 0;
            if (frisbeeOverLiquid) {
              frisbee.vz = 0;
              if (impactVz > 12) {
                frisbee.waterDipVel = Math.max(frisbee.waterDipVel, Math.min(34, 12 + impactVz * 0.22));
                if (frisbee.soundCooldown <= 0) {
                  spawnToyWaterSplash(frisbee.gx, frisbee.gy, Math.min(1.2, impactVz / 70), true);
                  frisbee.soundCooldown = 0.14;
                }
              }
            } else if (impactVz > 34) {
              frisbee.vz = -frisbee.vz * 0.18;
              frisbee.wobble = Math.max(frisbee.wobble, 0.18);
            } else {
              frisbee.vz = 0;
            }
          }
        }
        if (frisbeeOverLiquid && frisbee.z <= 0.6) {
          if (!frisbee.wasInWater) {
            frisbee.wasInWater = true;
            const entrySpeed = Math.hypot(frisbee.vx, frisbee.vy);
            frisbee.waterDipVel = Math.max(frisbee.waterDipVel, Math.min(28, 11 + entrySpeed * 3.8));
            if (frisbee.soundCooldown <= 0) {
              spawnToyWaterSplash(frisbee.gx, frisbee.gy, Math.max(0.55, Math.min(1.1, entrySpeed * 0.28)), entrySpeed > 0.35);
              frisbee.soundCooldown = 0.16;
            }
          }
          const restDip = 2.3;
          const springAcc = (restDip - frisbee.waterDip) * 40 - frisbee.waterDipVel * 8.0;
          frisbee.waterDipVel += springAcc * dt;
          frisbee.waterDip = Math.max(0, Math.min(8.5, frisbee.waterDip + frisbee.waterDipVel * dt));
        } else {
          frisbee.wasInWater = false;
          frisbee.waterDip *= Math.exp(-14 * dt);
          frisbee.waterDipVel = 0;
        }

        if (frisbee.isMoving) {
          ensureNavCache();
          const gridSz = getGridSize();
          const startSpeed = Math.hypot(frisbee.vx, frisbee.vy);
          const steps = Math.max(1, Math.min(12, Math.ceil((startSpeed * dt) / 0.05)));
          const subDt = dt / steps;

          for (let step = 0; step < steps; step++) {
            // Subtle aerodynamic curve while gliding through the air
            if (frisbee.z > 1.5 && Math.abs(frisbee.curveRate) > 0.01) {
              const turn = frisbee.curveRate * subDt;
              const cosT = Math.cos(turn);
              const sinT = Math.sin(turn);
              const nvx = frisbee.vx * cosT - frisbee.vy * sinT;
              const nvy = frisbee.vx * sinT + frisbee.vy * cosT;
              frisbee.vx = nvx;
              frisbee.vy = nvy;
            }

            frisbee.gx += frisbee.vx * subDt;
            frisbee.gy += frisbee.vy * subDt;

            resolveToyWorldCollisions(
              frisbee,
              FRISBEE_RADIUS,
              FRISBEE_RESTITUTION,
              0.60,
              gridSz,
              (hx, hy, imp, splashBlue) => triggerFrisbeeRicochet(hx, hy, imp, splashBlue)
            );

            // Clack into Tennis Ball
            if (state.hasTennisBall) {
              const minDist = FRISBEE_RADIUS + 0.14;
              const dx = frisbee.gx - tennisBall.gx;
              const dy = frisbee.gy - tennisBall.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                frisbee.gx = tennisBall.gx + nx * (minDist + 0.004);
                frisbee.gy = tennisBall.gy + ny * (minDist + 0.004);
                const vn = frisbee.vx * nx + frisbee.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  frisbee.vx -= (1 + 0.62) * vn * nx;
                  frisbee.vy -= (1 + 0.62) * vn * ny;
                  nudgeTennisBallFromImpact(nx, ny, imp);
                  triggerFrisbeeRicochet((frisbee.gx + tennisBall.gx) * 0.5, (frisbee.gy + tennisBall.gy) * 0.5, imp);
                }
              }
            }

            // Clack into Rubber Duck
            if (state.hasDuck) {
              const minDist = FRISBEE_RADIUS + 0.19;
              const dx = frisbee.gx - duck.gx;
              const dy = frisbee.gy - duck.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                frisbee.gx = duck.gx + nx * (minDist + 0.004);
                frisbee.gy = duck.gy + ny * (minDist + 0.004);
                const vn = frisbee.vx * nx + frisbee.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  frisbee.vx -= (1 + 0.62) * vn * nx;
                  frisbee.vy -= (1 + 0.62) * vn * ny;
                  nudgeDuckFromImpact(nx, ny, imp);
                  triggerFrisbeeRicochet((frisbee.gx + duck.gx) * 0.5, (frisbee.gy + duck.gy) * 0.5, imp, false, true);
                }
              }
            }

            const activeDrag = frisbee.z > 0.5
              ? FRISBEE_AIR_DRAG
              : (isLiquidWaterTile(frisbee.gx, frisbee.gy) ? 5.6 : FRISBEE_GROUND_DRAG);
            const drag = Math.exp(-activeDrag * subDt);
            frisbee.vx *= drag;
            frisbee.vy *= drag;
          }

          const curSpeed = Math.hypot(frisbee.vx, frisbee.vy);
          const screenVx = frisbee.vx - frisbee.vy;
          frisbee.spinAngle += (frisbee.curveRate >= 0 ? 1 : -1) * (4.5 + curSpeed * 3.8) * dt;
          const targetTilt = Math.max(-0.22, Math.min(0.22, screenVx * 0.032 + frisbee.curveRate * 0.18));
          frisbee.tilt += (targetTilt - frisbee.tilt) * Math.min(1, dt * 10);

          if (curSpeed < 0.22) {
            frisbee.vx = 0;
            frisbee.vy = 0;
            frisbee.isMoving = false;
            const safeObs = pushOutsideAllObstacles(frisbee.gx, frisbee.gy, 0.1);
            const safeRest = pushToyClearOfRestingDogs(safeObs.gx, safeObs.gy);
            frisbee.gx = safeRest.gx;
            frisbee.gy = safeRest.gy;
            frisbee.targetGx = safeRest.gx;
            frisbee.targetGy = safeRest.gy;
            if (
              frisbee.chaser &&
              frisbee.chaser.onReachToy &&
              frisbee.chaser.state === 'WALK' &&
              Math.hypot(frisbee.chaser.targetGx - safeRest.gx, frisbee.chaser.targetGy - safeRest.gy) > 0.22
            ) {
              frisbee.chaser.setWalkTarget(safeRest.gx, safeRest.gy);
            }
          }
        } else {
          frisbee.tilt *= Math.exp(-10 * dt);
          frisbee.timer -= dt;
          if (frisbee.timer <= 0 && dogs.length > 0) {
            frisbee.timer = 10.0 + Math.random() * 8.0;
            const eligible = dogs.filter(isEligibleForToy);
            if (eligible.length > 0) {
              const walker = eligible[Math.floor(Math.random() * eligible.length)];
              dispatchDogToToy(walker, 'frisbee', 0);
            }
          }
        }
      }

      if (state.hasDuck) {
        const DUCK_DRAG = 3.85;
        const DUCK_RADIUS = 0.18;
        const DUCK_GRAVITY = 470;
        const DUCK_RESTITUTION = 0.62;

        duck.quackPhase += dt * (duck.isMoved ? 2.4 : 1.0);
        duck.squash *= Math.exp(-13 * dt);
        duck.wobble *= Math.exp((duck.isMoved ? -2.2 : -5.5) * dt);
        if (duck.soundCooldown > 0) duck.soundCooldown = Math.max(0, duck.soundCooldown - dt);
        if (duck.chaserRedirectCooldown > 0) {
          duck.chaserRedirectCooldown = Math.max(0, duck.chaserRedirectCooldown - dt);
        }
        if (duck.kickerGrace > 0) {
          duck.kickerGrace = Math.max(0, duck.kickerGrace - dt);
          if (duck.kickerGrace <= 0) duck.kicker = null;
        }
        if (duck.chaser && (!duck.chaser.onReachToy || duck.chaser.state !== 'WALK')) {
          duck.chaser = null;
        }

        const triggerDuckRicochet = (
          hitGx: number,
          hitGy: number,
          impactSpeed: number,
          splashBlue = false
        ): void => {
          duck.ricochetCount += 1;
          duck.squash = Math.max(duck.squash, Math.min(0.38, 0.22 + impactSpeed * 0.04));
          duck.wobble = Math.max(duck.wobble, Math.min(0.85, 0.50 + impactSpeed * 0.08));
          duck.vz = Math.max(duck.vz, 48 + Math.min(34, impactSpeed * 6));
          const duckRicochetScreenX = getGridVectorScreenX(duck.vx, duck.vy);
          if (Math.abs(duckRicochetScreenX) > 0.05) {
            duck.facingRight = duckRicochetScreenX >= 0;
          }

          if (duck.soundCooldown <= 0) {
            sfx.duckBonk(duck.ricochetCount - 1, getGridPan(hitGx, hitGy));
            duck.soundCooldown = 0.095;
            spawnToyImpactParticles(hitGx, hitGy, duck.z, '#ffeaa7', splashBlue);
          }

          const gridSz = getGridSize();
          const pred = pushOutsideAllObstacles(
            Math.max(0.4, Math.min(gridSz - 0.4, duck.gx + duck.vx / DUCK_DRAG)),
            Math.max(0.4, Math.min(gridSz - 0.4, duck.gy + duck.vy / DUCK_DRAG)),
            0.1
          );
          duck.targetGx = pred.gx;
          duck.targetGy = pred.gy;
          if (
            duck.chaser &&
            duck.chaser.onReachToy &&
            duck.chaser.state === 'WALK' &&
            duck.chaserRedirectCooldown <= 0
          ) {
            duck.chaser.setWalkTarget(pred.gx, pred.gy);
            duck.chaserRedirectCooldown = 0.16;
          }
        };

        // Cute heavy short hop & soft rubbery plop landing (floats & bobs without bouncing in liquid water!)
        const duckOverLiquid = isLiquidWaterTile(duck.gx, duck.gy);
        if (duck.isMoved || duck.z > 0 || Math.abs(duck.vz) > 1) {
          duck.vz -= DUCK_GRAVITY * dt;
          duck.z += duck.vz * dt;
          if (duck.z <= 0) {
            const impactVz = Math.abs(duck.vz);
            duck.z = 0;
            if (duckOverLiquid) {
              duck.vz = 0;
              if (impactVz > 12) {
                duck.waterDipVel = Math.max(duck.waterDipVel, Math.min(38, 15 + impactVz * 0.24));
                if (duck.soundCooldown <= 0) {
                  spawnToyWaterSplash(duck.gx, duck.gy, Math.min(1.3, impactVz / 75), true);
                  duck.soundCooldown = 0.14;
                }
              }
            } else if (impactVz > 38) {
              duck.squash = Math.max(duck.squash, 0.20);
              duck.vz = -duck.vz * 0.26;
            } else {
              duck.vz = 0;
            }
          }
        }
        if (duckOverLiquid && duck.z <= 0.6) {
          if (!duck.wasInWater) {
            duck.wasInWater = true;
            const entrySpeed = Math.hypot(duck.vx, duck.vy);
            duck.waterDipVel = Math.max(duck.waterDipVel, Math.min(32, 13 + entrySpeed * 4.2));
            if (duck.soundCooldown <= 0) {
              spawnToyWaterSplash(duck.gx, duck.gy, Math.max(0.6, Math.min(1.2, entrySpeed * 0.32)), entrySpeed > 0.35);
              duck.soundCooldown = 0.16;
            }
          }
          const restDip = 2.9;
          const springAcc = (restDip - duck.waterDip) * 42 - duck.waterDipVel * 7.6;
          duck.waterDipVel += springAcc * dt;
          duck.waterDip = Math.max(0, Math.min(9.5, duck.waterDip + duck.waterDipVel * dt));
        } else {
          duck.wasInWater = false;
          duck.waterDip *= Math.exp(-14 * dt);
          duck.waterDipVel = 0;
        }

        if (duck.isMoved) {
          ensureNavCache();
          const gridSz = getGridSize();
          const startSpeed = Math.hypot(duck.vx, duck.vy);
          const steps = Math.max(1, Math.min(12, Math.ceil((startSpeed * dt) / 0.05)));
          const subDt = dt / steps;

          for (let step = 0; step < steps; step++) {
            duck.gx += duck.vx * subDt;
            duck.gy += duck.vy * subDt;

            resolveToyWorldCollisions(
              duck,
              DUCK_RADIUS,
              DUCK_RESTITUTION,
              0.56,
              gridSz,
              (hx, hy, imp, splashBlue) => triggerDuckRicochet(hx, hy, imp, splashBlue)
            );

            // Bump into Tennis Ball
            if (state.hasTennisBall) {
              const minDist = DUCK_RADIUS + 0.14;
              const dx = duck.gx - tennisBall.gx;
              const dy = duck.gy - tennisBall.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                duck.gx = tennisBall.gx + nx * (minDist + 0.004);
                duck.gy = tennisBall.gy + ny * (minDist + 0.004);
                const vn = duck.vx * nx + duck.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  duck.vx -= (1 + 0.58) * vn * nx;
                  duck.vy -= (1 + 0.58) * vn * ny;
                  nudgeTennisBallFromImpact(nx, ny, imp);
                  triggerDuckRicochet((duck.gx + tennisBall.gx) * 0.5, (duck.gy + tennisBall.gy) * 0.5, imp);
                }
              }
            }

            // Bump into Frisbee
            if (state.hasFrisbee) {
              const minDist = DUCK_RADIUS + 0.19;
              const dx = duck.gx - frisbee.gx;
              const dy = duck.gy - frisbee.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                duck.gx = frisbee.gx + nx * (minDist + 0.004);
                duck.gy = frisbee.gy + ny * (minDist + 0.004);
                const vn = duck.vx * nx + duck.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  duck.vx -= (1 + 0.58) * vn * nx;
                  duck.vy -= (1 + 0.58) * vn * ny;
                  nudgeFrisbeeFromImpact(nx, ny, imp);
                  triggerDuckRicochet((duck.gx + frisbee.gx) * 0.5, (duck.gy + frisbee.gy) * 0.5, imp);
                }
              }
            }

            const activeDuckDrag = (duck.z <= 0.5 && isLiquidWaterTile(duck.gx, duck.gy)) ? 5.2 : DUCK_DRAG;
            const drag = Math.exp(-activeDuckDrag * subDt);
            duck.vx *= drag;
            duck.vy *= drag;
          }

          const curSpeed = Math.hypot(duck.vx, duck.vy);
          const duckMoveScreenX = getGridVectorScreenX(duck.vx, duck.vy);
          if (curSpeed > 0.35 && Math.abs(duckMoveScreenX) > 0.08) {
            duck.facingRight = duckMoveScreenX >= 0;
          }
          if (curSpeed > 0.6) {
            duck.wobble = Math.max(duck.wobble, Math.min(0.45, curSpeed * 0.09));
          }

          if (curSpeed < 0.22) {
            duck.vx = 0;
            duck.vy = 0;
            duck.isMoved = false;
            const safeObs = pushOutsideAllObstacles(duck.gx, duck.gy, 0.1);
            const safeRest = pushToyClearOfRestingDogs(safeObs.gx, safeObs.gy);
            duck.gx = safeRest.gx;
            duck.gy = safeRest.gy;
            duck.targetGx = safeRest.gx;
            duck.targetGy = safeRest.gy;
            if (
              duck.chaser &&
              duck.chaser.onReachToy &&
              duck.chaser.state === 'WALK' &&
              Math.hypot(duck.chaser.targetGx - safeRest.gx, duck.chaser.targetGy - safeRest.gy) > 0.22
            ) {
              duck.chaser.setWalkTarget(safeRest.gx, safeRest.gy);
            }
          }
        } else {
          duck.timer -= dt;
          if (duck.timer <= 0 && dogs.length > 0) {
            duck.timer = 9.0 + Math.random() * 6.0;
            const eligible = dogs.filter(isEligibleForToy);
            if (eligible.length > 0) {
              const walker = eligible[Math.floor(Math.random() * eligible.length)];
              dispatchDogToToy(walker, 'duck', 0);
            }
          }
        }
      }

      const nowMs = Date.now();
      const liveHour = getHourBucket(nowMs);
      if (liveHour !== currentWeatherHour) {
        const prevWeatherId = getCurrentWeather().id;
        currentWeatherHour = liveHour;
        const w = getCurrentWeather();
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
        if (activeDogManageState && isModalCurrentlyOpen('dogManageModal')) {
          renderDogManageModal();
        }
        updateUI();
      } else if (weatherPopoverEl && weatherPopoverEl.style.display !== 'none') {
        const popCount = document.getElementById('weatherCountdown');
        if (popCount) {
          popCount.textContent = formatWeatherCountdown(getNextWeatherInfo(nowMs).msRemaining);
        }
        const popSky = document.getElementById('weatherSkyStatus');
        if (popSky) {
          const tod = getTimeOfDayInfo(nowMs);
          const moon = getMoonPhaseInfo(nowMs);
          setHtmlIfChanged(popSky, `${uiIconHtml(tod.icon)} <span>${tod.name}</span> <span>|</span> ${uiIconHtml(moon.icon)} <span>${moon.name}</span>`);
        }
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
      const liveCanvasW = canvas.clientWidth;
      const liveCanvasH = canvas.clientHeight;
      if (
        liveCanvasW >= 240 &&
        liveCanvasH >= 240 &&
        (Math.abs(liveCanvasW - viewportW) > 1 || Math.abs(liveCanvasH - viewportH) > 1)
      ) {
        resize(true);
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
      if (lastSkyBotRgb !== skyResult.skyBotRgb || lastSkyTopRgb !== skyResult.skyTopRgb) {
        lastSkyBotTuple = skyResult.skyBotTuple;
        lastSkyTopTuple = skyResult.skyTopTuple;
        lastSkyBotRgb = skyResult.skyBotRgb;
        lastSkyTopRgb = skyResult.skyTopRgb;
        document.documentElement.dataset.skyBot = skyResult.skyBotRgb;
      }
      syncRootBackgroundColor();

      // 3D Soil & Bedrock Island Platform
      drawIslandBase();

      const activeGridSize = getGridSize();
      for (let gx = 0; gx < activeGridSize; gx++) {
        for (let gy = 0; gy < activeGridSize; gy++) {
          drawIsometricTile(gx, gy);
        }
      }

      drawConnectedWaterLayer();
      drawTileGrassTufts();

      // Occupied-Tile & Water-Tile Overlay while placing decor or moving the Park Sign so open dry tiles are unmistakable
      if (state.isPlacingDecor || state.isMovingParkSign) {
        const occupied = getOccupiedTileMap();
        const currentSignTile = getParkSignTile();
        const currentSignKey = `${currentSignTile.gx},${currentSignTile.gy}`;
        const blockedKeys = new Set<string>();
        occupied.forEach((label, key) => {
          if (state.isMovingParkSign && label === 'Park Sign') return;
          blockedKeys.add(key);
        });
        Object.entries(state.tileMap || {}).forEach(([k, style]) => {
          if (style === 'water') blockedKeys.add(k);
        });
        ctx.save();
        if (state.isMovingParkSign && state.starterProps?.showSign !== false) {
          const top = gridToScreen(currentSignTile.gx, currentSignTile.gy);
          const right = gridToScreen(currentSignTile.gx + 1, currentSignTile.gy);
          const bottom = gridToScreen(currentSignTile.gx + 1, currentSignTile.gy + 1);
          const left = gridToScreen(currentSignTile.gx, currentSignTile.gy + 1);
          ctx.beginPath();
          ctx.moveTo(top.x, top.y);
          ctx.lineTo(right.x, right.y);
          ctx.lineTo(bottom.x, bottom.y);
          ctx.lineTo(left.x, left.y);
          ctx.closePath();
          ctx.fillStyle = 'rgba(255, 234, 167, 0.24)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 234, 167, 0.85)';
          ctx.lineWidth = 1.8;
          ctx.stroke();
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

      // Removable-Tile Overlay while in single-item clear mode
      if (state.isClearingDecor) {
        const decorTileKeys = new Set<string>();
        state.placedDecorations.forEach(dec => {
          getDecorFootprint(dec.type, dec.gx, dec.gy).forEach(t => {
            decorTileKeys.add(`${t.gx},${t.gy}`);
          });
        });

        const drawClearHighlight = (
          ogx: number,
          ogy: number,
          fill: string,
          stroke: string,
          drawCross: boolean
        ): void => {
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
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.65;
          ctx.stroke();

          if (drawCross) {
            const cPos = getCenteredTilePos(ogx, ogy);
            const r = 5.5 * getScale();
            ctx.strokeStyle = 'rgba(255, 232, 232, 0.8)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(cPos.x - r, cPos.y - r * 0.55);
            ctx.lineTo(cPos.x + r, cPos.y + r * 0.55);
            ctx.moveTo(cPos.x + r, cPos.y - r * 0.55);
            ctx.lineTo(cPos.x - r, cPos.y + r * 0.55);
            ctx.stroke();
          }
        };

        ctx.save();
        // Highlight placed decoration footprints (coral)
        decorTileKeys.forEach(key => {
          const [gxStr, gyStr] = key.split(',');
          const ogx = Number(gxStr);
          const ogy = Number(gyStr);
          drawClearHighlight(ogx, ogy, 'rgba(255, 107, 107, 0.24)', 'rgba(255, 118, 117, 0.85)', true);
        });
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
      const spRender = state.starterProps || createDefaultStarterProps();
      if (hasGrandDoghousePlaced()) {
        renderables.push({
          sortY: gridToScreen(1.0, 1.0).y + 4 * getScale(),
          draw: drawGrandDoghouseManor
        });
      } else {
        renderables.push({
          sortY: getCenteredTilePos(DOGHOUSE_TILE.gx, DOGHOUSE_TILE.gy).y,
          draw: drawDoghouse
        });
      }
      const activeBowlPos = getWaterBowlPos();
      renderables.push({ sortY: gridToScreen(activeBowlPos.gx, activeBowlPos.gy).y, draw: drawDogWaterBowl });
      if (spRender.showTree !== false) {
        renderables.push({ sortY: getCenteredTilePos(STARTER_TREE_TILE.gx, STARTER_TREE_TILE.gy).y, draw: drawTree });
      }
      if (parkSignBounce > 0) {
        parkSignBounce = Math.max(0, parkSignBounce - dt * 1.9);
      }
      if (spRender.showSign !== false) {
        const renderSignTile = getParkSignTile();
        renderables.push({ sortY: getCenteredTilePos(renderSignTile.gx, renderSignTile.gy).y, draw: drawParkSignpost });
      }

      fountainAnimPhase += dt * 4.2;
      windmillSpinPhase += dt * (0.55 + weatherWeights.windy * 4.2 + weatherWeights.heavyRain * 1.15);

      if (state.placedDecorations) {
        state.placedDecorations.forEach(dec => {
          const centeredY = getCenteredTilePos(dec.gx, dec.gy).y;
          if (dec.type === 'tree') {
            renderables.push({
              sortY: centeredY,
              draw: () => drawCustomTree(dec.gx, dec.gy)
            });
          } else if (dec.type === 'flowers') {
            renderables.push({
              sortY: centeredY,
              draw: () => drawFlowerPatch(dec.gx, dec.gy)
            });
          } else if (dec.type === 'mushrooms') {
            const palette = MUSHROOM_COLOR_PALETTES[dec.color || 'lavender'] || MUSHROOM_COLOR_PALETTES.lavender;
            renderables.push({
              sortY: centeredY,
              draw: () =>
                drawMushroomCluster({
                  gx: dec.gx,
                  gy: dec.gy,
                  color: palette.color,
                  capDark: palette.capDark,
                  glow: palette.glow
                })
            });
          } else if (dec.type === 'fountain') {
            renderables.push({
              sortY: centeredY,
              draw: () => drawWaterFountain(dec.gx, dec.gy)
            });
          } else if (dec.type === 'hydrant') {
            renderables.push({
              sortY: centeredY,
              draw: () => drawFireHydrant(dec.gx, dec.gy)
            });
          } else if (dec.type === 'slide') {
            const endY = getCenteredTilePos(dec.gx + 1, dec.gy).y;
            renderables.push({
              sortY: (centeredY + endY) * 0.5,
              draw: () => drawDogSlide(dec.gx, dec.gy)
            });
          } else if (dec.type === 'lamp') {
            renderables.push({
              sortY: centeredY,
              draw: () => drawLampPost(dec.gx, dec.gy)
            });
          } else if (dec.type === 'campfire') {
            renderables.push({
              sortY: centeredY,
              draw: () => drawCampfire(dec.gx, dec.gy)
            });
          } else if (dec.type === 'windmill') {
            renderables.push({
              sortY: centeredY,
              draw: () => drawWindmill(dec.gx, dec.gy)
            });
          } else if (dec.type === 'gazebo') {
            renderables.push({
              sortY: gridToScreen(dec.gx + 1.0, dec.gy + 1.0).y,
              draw: () => drawGazebo(dec.gx, dec.gy)
            });
          } else if (dec.type === 'goldenHydrant') {
            renderables.push({
              sortY: centeredY,
              draw: () => drawGoldenFireHydrant(dec.gx, dec.gy)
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

      mushrooms.forEach((m, idx) => {
        if (spRender.showMushrooms[idx] === false) return;
        renderables.push({
          sortY: getCenteredTilePos(m.gx, m.gy).y,
          draw: () => drawMushroomCluster(m)
        });
      });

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
          const y1 = getCenteredTilePos(dog.slideTarget.gx, dog.slideTarget.gy).y;
          const y2 = getCenteredTilePos(dog.slideTarget.gx + 1, dog.slideTarget.gy).y;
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
        if (b.dog && dogs.includes(b.dog)) {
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
              updateUI();
              const freshAnchor = getCurrencyPillAnchor(true);
              const overlap = floatingTexts.some(
                ft => ft.align === 'left' && Math.abs(ft.y - freshAnchor.textY) < 12 && ft.age < 0.25
              );
              addFloatingText(
                freshAnchor.textX,
                freshAnchor.textY + (overlap ? 12 : 0),
                `+${magicAmt}`,
                '#ffeaa7',
                'left',
                'magic'
              );
            } else {
              const added = addRegularBones(b.value);
              sfx.collect(getScreenPan(b.x));
              updateUI();
              if (added > 0) {
                const labelVal = Number.isInteger(added) ? added.toLocaleString() : added.toFixed(1);
                const freshAnchor = getCurrencyPillAnchor(false);
                const overlap = floatingTexts.some(
                  ft => ft.align === 'left' && Math.abs(ft.y - freshAnchor.textY) < 12 && ft.age < 0.25
                );
                addFloatingText(
                  freshAnchor.textX,
                  freshAnchor.textY + (overlap ? 12 : 0),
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
          ctx.shadowColor = '#ffeaa7';
          ctx.shadowBlur = 8;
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

      const rosterTab = document.getElementById('tab-roster');
      const isRosterOpen = Boolean(
        gameModal &&
        gameModal.style.display === 'flex' &&
        rosterTab &&
        rosterTab.classList.contains('active')
      );
      const isMoodPopoverOpen = Boolean(moodPopoverEl && moodPopoverEl.style.display !== 'none');
      if ((isRosterOpen || isMoodPopoverOpen) && now - lastMoodUiRefresh > 400) {
        lastMoodUiRefresh = now;
        refreshMoodHUD();
      }

      const isPointerDownInRoster = containerHasActivePointer(rosterTab);
      if (
        isRosterOpen &&
        document.activeElement?.tagName !== 'INPUT' &&
        !isPointerDownInRoster &&
        now - lastRosterUiRefresh > 900
      ) {
        lastRosterUiRefresh = now;
        renderRosterTab();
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
  updateUI();
  requestAnimationFrame(startFrameLoop);

  return {
    syncRootBackground: syncRootBackgroundColor
  };
}
