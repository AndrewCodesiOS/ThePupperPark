import {
  BreedRoleTag,
  getBreedPackWeatherAuras,
  getBreedWeatherAffinities,
  weatherMatchesAffinity
} from '../breeds';
import {
  DOG_LEVEL_BASE_MAX_MULT,
  DOG_LEVEL_BASE_RATE,
  DOG_LEVEL_SPECIALIST_MAX_MULT,
  STARTER_SHINY_ODDS,
  computeDogLevelBonusMult
} from '../economy';
import { PACK_AURA_CAPS, formatWeatherLabel } from '../packAuras';
import {
  BREED_CONFIG,
  CustomTileStyle,
  DecorType,
  MushroomColorId,
  RosterEntry,
  SHINY_PALETTES,
  TileStyle,
  WeatherConfig,
  getBreedTrait
} from '../state/gameState';

import { uiIconHtml } from '../uiIcons';
import { WeatherId } from '../weather';

export const MUSHROOM_COLOR_PALETTES: Record<
  MushroomColorId,
  { label: string; color: string; capDark: string; glow: string }
> = {
  lavender: { label: 'Lavender', color: '#a29bfe', capDark: '#6c5ce7', glow: 'rgba(162, 155, 254, 0.42)' },
  rose: { label: 'Rose', color: '#fd79a8', capDark: '#d6306e', glow: 'rgba(253, 121, 168, 0.42)' },
  mint: { label: 'Mint', color: '#55efc4', capDark: '#00a383', glow: 'rgba(85, 239, 196, 0.42)' },
  gold: { label: 'Gold', color: '#ffeaa7', capDark: '#e1a12b', glow: 'rgba(255, 234, 167, 0.44)' },
  crimson: { label: 'Crimson', color: '#ff6b6b', capDark: '#c0392b', glow: 'rgba(255, 107, 107, 0.40)' }
};

export const PARK_EXPANSION_BONE_COST = 2500000;
export const PARK_EXPANSION_MAGIC_COST = 5000;
export const WINDMILL_WINDY_TREASURE_BONUS = 0.15;
export const WINDMILL_WINDY_BONE_BONUS = 0.10;
export const CAMPFIRE_AWAY_DECAY_REDUCTION = 0.12;
export const CAMPFIRE_SNOW_BONE_BONUS = 0.10;
export const CAMPFIRE_SNOW_XP_BONUS = 0.15;
export const SLIDE_SUNNY_XP_BONUS = 0.12;
export const SLIDE_SUNNY_PACE_BONUS = 0.08;
export const FOUNTAIN_SUNNY_BONE_BONUS = 0.08;
export const FOUNTAIN_SUNNY_TREASURE_BONUS = 0.10;
export const LAMP_TWILIGHT_RAIN_MAGIC_BONUS = 0.005;
export const LAMP_TWILIGHT_RAIN_BONE_BONUS = 0.02;
export const GAZEBO_TWILIGHT_RAIN_BONE_BONUS = 0.12;
export const GAZEBO_TWILIGHT_RAIN_XP_BONUS = 0.12;
export const MANUAL_TAP_COOLDOWN_MS = 250;
export const MANUAL_TAP_MAGIC_COOLDOWN_MS = 4000;
export const KONG_TAP_MAGIC_COOLDOWN_MS = 2000;
export const KONG_COOLDOWN_MS = 120000;
export const KONG_MAX_STACKS = 2;
export const PACK_GROWTH_DUG_CAP = 2500000;
export const BASE_MAX_OFFLINE_SECONDS = 24 * 60 * 60; // 24 hours base
export const MANOR_MAX_OFFLINE_SECONDS = 48 * 60 * 60; // 48 hours with Grand Doghouse Manor
export const LEVEL_BONUS_PER_LEVEL = DOG_LEVEL_BASE_RATE;
export const DIG_MULT_BASE = 1.0;
export const DIG_MULT_SQRT_SCALE = 0.0005;
export const TREASURE_PITY_SOFT_START = 1.0;
export const TREASURE_PITY_RAMP = 2.5;

export const MANOR_DAILY_OFFERINGS: ReadonlyArray<{ bones: number; magic: number }> = [
  { bones: 250000, magic: 125 },
  { bones: 750000, magic: 200 },
  { bones: 2000000, magic: 325 },
  { bones: 6000000, magic: 550 },
  { bones: 15000000, magic: 950 }
];

export const BASE_IDLE_MULTIPLIER = 0.10;
export const DUCK_IDLE_STEP = 0.010;
export const MAX_TOTAL_OFFLINE_RATE = 0.75;
export const MAX_OFFLINE_MAGIC_BONUS = 1.00;

export const BASE_DIG_POWER = 1;
export const TENNIS_BALL_FLAT_GAIN = 0.5;

export const BASE_SPEED_MULTIPLIER = 1;
export const FRISBEE_SPEED_STEP = 1.03;

export const FRESH_TOY_PRICING: Record<'ball' | 'duck' | 'frisbee', { minCost: number; maxCost: number; bpmFactor: number }> = {
  ball: { minCost: 15000, maxCost: 1500000, bpmFactor: 4.5 },
  duck: { minCost: 20000, maxCost: 2500000, bpmFactor: 8.0 },
  frisbee: { minCost: 12000, maxCost: 750000, bpmFactor: 2.2 }
};
export const FRESH_BALL_DURATION_MS = 30 * 60 * 1000;
export const FRESH_BALL_POWER_BONUS = 5;

export const FRESH_DUCK_DURATION_MS = 12 * 60 * 60 * 1000;
export const FRESH_DUCK_OFFLINE_BONUS = 0.10;
export const FRESH_DUCK_TREASURE_BONUS = 0.25;

export const FRESH_FRISBEE_DURATION_MS = 30 * 60 * 1000;
export const FRESH_FRISBEE_SPEED_BONUS = 0.25;

export const FRESH_TOY_HAPPINESS_GAIN = 8;
export const FRESH_TOY_COZY_FLOOR_BONUS = 3;

export const BASE_MAGIC_CHANCE = 0.11;

export const MIN_USER_ZOOM = 0.70;
export const MAX_USER_ZOOM = 1.95;
export const MAX_CAMERA_VELOCITY = 4.2;
export const MIN_PINCH_DIST = 26;

export const BONUS_PAYOUT_MAX = 0.25;
export const BONUS_SCALING_MAX = 0.16;
export const BONUS_XP_MAX = 0.15;
export const TIMED_TREAT_MAX_STACKS = 5;

export const DECOR_TYPES: DecorType[] = [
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

export type DecorConfigEntry = {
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
}

export const DECOR_CONFIG: Record<DecorType, DecorConfigEntry> = {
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

export const TILE_UNLOCK_COST = 250;
export const WATER_TILE_UNLOCK_COST = 400;

export const CUSTOM_TILE_CONFIG: Record<CustomTileStyle, {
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

export const TILE_RIPPLE_COLORS: Record<TileStyle, string> = {
  grass: '#55efc4',
  cobble: '#dcd6cb',
  sand: '#f6d38b',
  clover: '#7bed9f',
  moss: '#9cc268',
  water: '#74d7ff'
};

export const HAPPINESS_BASE_CAP = 70;
export const HAPPINESS_ECSTATIC_DECOR_REQ = 20;
export const HAPPINESS_PASSIVE_PLAY_CAP = 65;
export const HAPPINESS_TREAT_TRICKLE_PER_SEC = 0.12;
export const HAPPINESS_AWAY_CHECKIN_HOURS = 3;
export const HAPPINESS_AWAY_FULL_DECAY_HOURS = HAPPINESS_AWAY_CHECKIN_HOURS * 3;
export const HAPPINESS_LIVE_FULL_DECAY_HOURS = 2;
export const HAPPINESS_ECSTATIC_LIVE_COOL_PER_MIN = 1.2;
export const HAPPINESS_ECSTATIC_AWAY_FULL_HOURS = 1;
export const TREAT_SATISFIED_LIVE_MS = 30 * 60 * 1000;
export const TREAT_HUNGRY_LIVE_MS = 2 * 60 * 60 * 1000;
export const TREAT_SATISFIED_AWAY_MS = 2 * 60 * 60 * 1000;
export const TREAT_HUNGRY_AWAY_MS = 6 * 60 * 60 * 1000;
export const TREAT_HUNGRY_DECAY_MULT = 1.5;
export const TREAT_CRAVING_DECAY_MULT = 2.25;
export const HAPPINESS_FLOOR_RECOVERY_PER_SEC = 0.20;
export const WHISTLE_COOLDOWN_MS = 10 * 1000;
export const WHISTLE_HAPPINESS_COOLDOWN_MS = 2 * 60 * 1000;
export const PLAY_MOOD_COOLDOWN_MS = 15000;
export const PET_HAPPINESS_COOLDOWN_MS = 20 * 60 * 1000;
export const FREE_TREAT_HAPPINESS_GAIN = 8;
export const FREE_TREAT_BONE_BONUS = 0.10;
export const FREE_TREAT_COOLDOWN_MS = 10 * 60 * 1000;

export const TOY_CONFIG: Record<string, { baseCost: number; costMult: number; priceCap: number }> = {
  toyBones: { baseCost: 150, costMult: 1.32, priceCap: 25000 },
  toyIdle: { baseCost: 600, costMult: 1.34, priceCap: 35000 },
  toySpeed: { baseCost: 1200, costMult: 1.35, priceCap: 50000 }
};

export const TREAT_CONFIG: Record<string, {
  baseCost: number;
  costMult: number;
  priceCap: number;
  capShareOfBoneCap: number;
  bpmFactor: number;
  duration: number;
  payoutBonus: number;
  paceBonus?: number;
  xpBonus?: number;
}> = {
  treatCup: { baseCost: 60, costMult: 1, priceCap: 150000, capShareOfBoneCap: 0.02, bpmFactor: 0.30, duration: 90, payoutBonus: 0.35 },
  treatXp: { baseCost: 120, costMult: 1, priceCap: 120000, capShareOfBoneCap: 0.015, bpmFactor: 0.25, duration: 60, payoutBonus: 0, xpBonus: 1.00 },
  treatKong: { baseCost: 500, costMult: 1, priceCap: 2500000, capShareOfBoneCap: 0.05, bpmFactor: 2.50, duration: 20, payoutBonus: 0 },
  treatFeast: { baseCost: 150, costMult: 1, priceCap: 300000, capShareOfBoneCap: 0.035, bpmFactor: 0.42, duration: 90, payoutBonus: 0.50 },
  treatBacon: { baseCost: 250, costMult: 1, priceCap: 450000, capShareOfBoneCap: 0.045, bpmFactor: 0.48, duration: 60, payoutBonus: 0.35, paceBonus: 0.35 }
};

export const TREAT_STACK_MAP: Record<string, { timerKey: string; stackKey: string; duration: number }> = {
  xp: { timerKey: 'xpTreatTimer', stackKey: 'xpTreatStacks', duration: TREAT_CONFIG.treatXp.duration },
  kong: { timerKey: 'kongTimer', stackKey: 'kongStacks', duration: TREAT_CONFIG.treatKong.duration },
  cup: { timerKey: 'pupCupTimer', stackKey: 'pupCupStacks', duration: TREAT_CONFIG.treatCup.duration },
  feast: { timerKey: 'feastTimer', stackKey: 'feastStacks', duration: TREAT_CONFIG.treatFeast.duration },
  bacon: { timerKey: 'baconTimer', stackKey: 'baconStacks', duration: TREAT_CONFIG.treatBacon.duration }
};

export const WEATHER_TYPES: Record<WeatherId, WeatherConfig> = {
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

export const PARK_BARK_MIN_COOLDOWN = 4.2;
export const PARK_BARK_MAX_COOLDOWN = 7.8;

export const EXPANDED_PUP_NAMES_100 = [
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
export const EXPANDED_PUP_NAMES_SET = new Set(EXPANDED_PUP_NAMES_100.map(n => n.toLowerCase()));

export const DEFAULT_PUP_NAMES = [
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

export function createInitialDogCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  Object.keys(BREED_CONFIG).forEach(b => {
    counts[b] = b === 'aussie' ? 1 : 0;
  });
  return counts;
}

export function computeNextCappedCost(currentCost: number, mult: number, cap?: number): number {
  const safeCost = Math.max(1, Number(currentCost) || 1);
  if (typeof cap === 'number' && cap > 0) {
    if (safeCost >= cap) return cap;
    return Math.min(cap, Math.floor(safeCost * mult));
  }
  return Math.floor(safeCost * mult);
}

export function generateDefaultName(_breed: string, indexNum: number): string {
  const totalNames = DEFAULT_PUP_NAMES.length;
  const safeIndex = (((Math.max(1, Number(indexNum) || 1) - 1) % totalNames) + totalNames) % totalNames;
  return DEFAULT_PUP_NAMES[safeIndex].trim();
}

export function buildShuffledNamePool(excludeLower?: Set<string>): string[] {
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

export function rollStarterShiny(): { isShiny: boolean; shinyColor: string | null } {
  const isShiny = Math.random() < STARTER_SHINY_ODDS;
  const shinyColor = isShiny
    ? SHINY_PALETTES[Math.floor(Math.random() * SHINY_PALETTES.length)]
    : null;
  return { isShiny, shinyColor };
}

export function rollDogBonusStats(): { bonusPayout: number; bonusScaling: number; bonusXp: number; rollGrade: string } {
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

export function isMaxRollGrade(grade: string | undefined | null): boolean {
  if (!grade) return false;
  return grade === 'Max Roll' || grade.endsWith('Max Roll');
}

export function formatRollGradeText(grade: string | undefined | null): string {
  if (!grade) return 'Standard';
  return isMaxRollGrade(grade) ? 'Max Roll' : grade;
}

export function formatRollGradeHtml(grade: string | undefined | null): string {
  if (isMaxRollGrade(grade)) {
    return `${uiIconHtml('starFilled')} Max Roll`;
  }
  return formatRollGradeText(grade);
}

export function getRollRating(entryOrRoll: { bonusPayout?: number; bonusScaling?: number; bonusXp?: number } | null): number {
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

export function getDogRerollCount(entry: RosterEntry | null | undefined): number {
  if (!entry || typeof entry.rerollCount !== 'number' || Number.isNaN(entry.rerollCount)) {
    return 0;
  }
  return Math.max(0, Math.floor(entry.rerollCount));
}

export function formatTraitPct(val: number): string {
  const pct = Math.round(val * 1000) / 10;
  return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
}

export function formatTraitMult(val: number): string {
  return Number.isInteger(val) ? String(val) : Number(val.toFixed(2)).toString();
}

export function formatBreedTraitHtml(breedKey: string, activeWeather: WeatherConfig, compact = false): string {
  const trait = getBreedTrait(breedKey);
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

export function getFreshToyRemainingMs(untilTs: number, now = Date.now()): number {
  if (typeof untilTs !== 'number' || !Number.isFinite(untilTs)) return 0;
  return Math.max(0, untilTs - now);
}

export function formatFreshRemaining(ms: number): string {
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

export function formatPetCooldownShort(ms: number): string {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins > 0) {
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }
  return `${secs}s`;
}

export function formatActivePlayTime(rawSeconds: number): string {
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

export function getXpNeededForLevel(level: number): number {
  const l = Math.max(1, Math.floor(level));
  return Math.floor(30 + (l - 1) * 14 + Math.pow(l - 1, 1.48) * 1.15);
}

export function getDogLevelBonusMult(entry: RosterEntry | null | undefined): number {
  const lvl = entry && entry.level ? entry.level : 1;
  const rate = getBreedTrait(entry?.breed).levelBonusRate ?? LEVEL_BONUS_PER_LEVEL;
  return computeDogLevelBonusMult(lvl, rate);
}

export function formatTimeSinceTreatShort(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  if (totalMin < 1) return 'just now';
  if (totalMin < 60) return `${totalMin}m ago`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `${hours}h ${mins}m ago` : `${hours}h ago`;
}

export function getTreasurePityMultiplier(progress: number): number {
  const safe = Math.max(0, Number(progress) || 0);
  if (safe <= TREASURE_PITY_SOFT_START) return 1;
  return 1 + TREASURE_PITY_RAMP * Math.pow(safe - TREASURE_PITY_SOFT_START, 1.5);
}

export function roundTreatCost(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  if (raw < 500) return Math.round(raw / 10) * 10;
  if (raw < 5000) return Math.round(raw / 50) * 50;
  if (raw < 50000) return Math.round(raw / 250) * 250;
  return Math.round(raw / 1000) * 1000;
}

export function blendModalOverlayRgb(baseRgb: [number, number, number]): string {
  const alpha = 0.78;
  const inv = 1 - alpha;
  const r = Math.round(13 * alpha + baseRgb[0] * inv);
  const g = Math.round(11 * alpha + baseRgb[1] * inv);
  const b = Math.round(26 * alpha + baseRgb[2] * inv);
  return `rgb(${r}, ${g}, ${b})`;
}

export function formatCompactBoneCap(cap: number): string {
  if (cap >= 1_000_000_000) {
    const b = cap / 1_000_000_000;
    return `${Number.isInteger(b) ? b : b.toFixed(2)}B`;
  }
  const m = cap / 1_000_000;
  return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
}

export function getBreedRoleSlug(roleTag: BreedRoleTag): string {
  return roleTag.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

export function formatAdoptCompactRate(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(2)}K`;
  if (val >= 100) return Math.round(val).toLocaleString();
  if (val >= 10) return val.toFixed(1);
  return val.toFixed(2);
}

export function formatCleanDecimal(val: number): string {
  const rounded = Math.round(Math.max(0, Number(val) || 0) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatToyFlatBadge(bonusVal: number, totalVal: number): string {
  return `+${formatCleanDecimal(bonusVal)} | ${formatCleanDecimal(totalVal)}`;
}

export function formatToyBoostBadge(bonusRatio: number, totalRatio: number): string {
  const safeBonus = Math.max(0, Number(bonusRatio) || 0);
  const safeTotal = Math.max(0, Number(totalRatio) || 0);
  const bonusPct = Math.round(safeBonus * 100);
  const totalPct = Math.round(safeTotal * 100);
  return `+${bonusPct}% | ${totalPct}%`;
}
