import { BREED_BY_KEY, BREED_LIST, BreedTraitSpec } from '../breeds';
import { DailyGoalsState } from '../goals';
import { OnboardingState } from '../onboarding';
import { ParkScoreTierId, WeeklyParkScoreState } from '../parkScore';
import { PackPresetSlot } from '../packPresets';
import { ParkPresetSlot } from '../parkPresets';
import { UiIconId } from '../uiIcons';
import { WeatherId } from '../weather';

export const BREED_LABELS: Record<string, string> = Object.fromEntries(
  BREED_LIST.map(b => [b.key, b.shortLabel])
);

export const BASE_MAX_DOGS = 6;
export const EXPANDED_MAX_DOGS = 8;
export const DOG_BOX_MAX = 50;
export const EXPANDED_GRID_SIZE = 8;
export const MAX_BONES = 50000000;
export const AWAY_MIN_SECONDS = 15;
export const RETIRE_REFUND_RATE = 0.25;
export const REROLL_STEP_COST = 25;
export const REROLL_MAX_COST = 250;

export const HAPPINESS_BASE_FLOOR = 30;
export const HAPPINESS_MAX = 100;
export const HAPPINESS_MAX_FLOOR = 50;
export const HAPPINESS_MAX_FRESH_TOY_FLOOR = 8;
export const TREAT_CRAVING_FLOOR_DROP = 15;
export const HAPPINESS_CRAVING_MIN_FLOOR = 20;

export const VALID_WEATHER_IDS: ReadonlySet<WeatherId> = new Set<WeatherId>([
  'sunny',
  'windy',
  'rain',
  'heavyRain',
  'twilight',
  'snow',
  'aurora'
]);

export const VALID_TREAT_VARIETIES: ReadonlySet<string> = new Set<string>([
  'free',
  'cup',
  'xp',
  'kong',
  'feast',
  'bacon'
]);


export interface BreedCfg {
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

export const BREED_CONFIG: Record<string, BreedCfg> = Object.fromEntries(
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

export function normalizeBreedKey(breed: string): string {
  return BREED_CONFIG[breed] ? breed : 'aussie';
}

export function getBreedTrait(breed: string | null | undefined): BreedTraitSpec {
  const key = breed ? normalizeBreedKey(breed) : 'aussie';
  return (BREED_BY_KEY[key] || BREED_BY_KEY.aussie).trait;
}

export interface RosterEntry {
  id: string;
  breed: string;
  name: string;
  level: number;
  xp: number;
  bonesEarned: number;
  digsCompleted?: number;
  isFavorite: boolean;
  isShiny: boolean;
  shinyColor: string | null;
  bonusPayout: number;
  bonusScaling: number;
  bonusXp: number;
  rollGrade: string;
  rerollCount: number;
  lastPetHappinessAt?: number;
}

export interface PerkItem {
  id: string;
  name: string;
  rarity: string;
  desc: string;
  mult?: number;
  workMult?: number;
  magicAdd?: number;
}

export type DecorType =
  | 'parkSign'
  | 'steppingPath'
  | 'fence'
  | 'tree'
  | 'pineTree'
  | 'flowers'
  | 'mushrooms'
  | 'fountain'
  | 'hydrant'
  | 'slide'
  | 'lamp'
  | 'campfire'
  | 'windmill'
  | 'gazebo'
  | 'goldenHydrant'
  | 'doghouseManor';

export type DecorRotation = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type CustomTileStyle = 'cobble' | 'sand' | 'clover' | 'moss' | 'water';
export type TileStyle = 'grass' | CustomTileStyle;
export type ManorColorUpgradeId = 'ivory' | 'sage' | 'rose' | 'midnight';
export type ManorColorId = 'classic' | ManorColorUpgradeId;
export type MushroomColorId = 'lavender' | 'rose' | 'mint' | 'gold' | 'crimson';

export interface StarterPropsState {
  showTree: boolean;
  showSign?: boolean;
  signGx?: number;
  signGy?: number;
  showMushrooms: [boolean, boolean, boolean, boolean];
}

export interface PlacedDecor {
  type: DecorType;
  gx: number;
  gy: number;
  color?: string;
  rotation?: DecorRotation;
}

export type WorldTreatKind = 'free' | 'cup' | 'xp' | 'kong' | 'feast' | 'bacon';

export interface WorldTreat {
  id: number;
  kind: WorldTreatKind;
  ownerRosterId: string;
  gx: number;
  gy: number;
  height: number;
  vz: number;
  bounced: boolean;
  landed: boolean;
  eatDuration: number;
  eatElapsed: number;
  beingEaten: boolean;
  consumed: boolean;
  age: number;
  rot: number;
}

export const WORLD_TREAT_CONFIG: Record<
  WorldTreatKind,
  { minSec: number; maxSec: number; crumbs: readonly string[] }
> = {
  free: { minSec: 1.8, maxSec: 2.5, crumbs: ['#ffe4a8', '#e59b42', '#ff9ff3'] },
  bacon: { minSec: 2.3, maxSec: 3.1, crumbs: ['#d9483b', '#ffe5c2', '#ff9f68'] },
  cup: { minSec: 2.6, maxSec: 3.5, crumbs: ['#ffffff', '#ece7ff', '#74b9ff'] },
  xp: { minSec: 2.7, maxSec: 3.6, crumbs: ['#ffe4a8', '#a29bfe', '#81ecec'] },
  feast: { minSec: 3.3, maxSec: 4.3, crumbs: ['#e3634b', '#9c2c1d', '#ffeaa7'] },
  kong: { minSec: 3.6, maxSec: 4.6, crumbs: ['#ffe082', '#e69f38', '#ff6b6b'] }
};

export interface TennisBallRenderState {
  gx: number;
  gy: number;
  z: number;
  waterDip: number;
  spinAngle: number;
  squash: number;
  isRolling: boolean;
  bouncePhase: number;
}

export interface FrisbeeRenderState {
  gx: number;
  gy: number;
  vx: number;
  vy: number;
  z: number;
  waterDip: number;
  spinAngle: number;
  tilt: number;
  wobble: number;
  wobblePhase: number;
  isMoving: boolean;
}

export interface DuckRenderState {
  gx: number;
  gy: number;
  z: number;
  waterDip: number;
  squash: number;
  wobble: number;
  facingRight: boolean;
  isMoved: boolean;
  quackPhase: number;
}

export interface TileDetail {
  gx: number;
  gy: number;
  tufts: Array<{ dx: number; dy: number; h: number }>;
}

export const MAX_IDLE_MULTIPLIER = 0.30;
export const MAX_DIG_POWER = 15;
export const MAX_SPEED_MULTIPLIER = 1.80;

export const BASE_TILE_W = 96;
export const BASE_TILE_H = 48;

export const BASE_GRID_SIZE = 7;
export const PARK_EXPANSION_WALK_BONUS = 0.15;
export const PARK_EXPANSION_COZY_FLOOR_BONUS = 12;
export const MAX_DOG_LEVEL = 1000;

export const BASE_DIG_XP = 10;
export const BASE_MAGIC_DIG_XP = 15;
export const BASE_PET_XP = 8;
export const BASE_SLIDE_XP = 12;
export const BASE_SWIM_XP = 10;
export const BASE_TOY_PLAY_XP = 6;

export const SLIDE_RUSH_DURATION_SEC = 20;
export const SLIDE_RUSH_PACE_BONUS = 0.30;
export const SLIDE_RUSH_BONE_BONUS = 0.25;

export const SWIM_TRIGGER_CHANCE = 0.055;
export const SWIM_COOLDOWN_MIN_SEC = 110;
export const SWIM_COOLDOWN_MAX_SEC = 160;
export const SWIM_DURATION_MIN_SEC = 6.5;
export const SWIM_DURATION_MAX_SEC = 8.5;
export const SWIM_BOOST_DURATION_SEC = 45;
export const SWIM_BOOST_BONE_BONUS = 0.35;
export const WATER_MAX_COVERAGE_RATIO = 0.25;

export const TREASURE_PITY_HARD_CAP = 2.5;
export const MAX_MAGIC_CHANCE = 0.75;

export const DAY_SLEEP_MIN_SEC = 7.0;
export const DAY_SLEEP_MAX_SEC = 13.0;
export const DAY_SLEEP_COOLDOWN_MIN_SEC = 35;
export const DAY_SLEEP_COOLDOWN_MAX_SEC = 65;

export const NIGHT_SLEEP_START_HOUR = 21;
export const NIGHT_SLEEP_END_HOUR = 7;
export const NIGHT_SLEEP_CHANCE = 0.50;
export const NIGHT_SLEEP_MIN_MS = 35 * 60 * 1000;
export const NIGHT_SLEEP_MAX_MS = 2 * 60 * 60 * 1000;

export function isNightSleepWindow(nowMs = Date.now()): boolean {
  const h = new Date(nowMs).getHours();
  return h >= NIGHT_SLEEP_START_HOUR || h < NIGHT_SLEEP_END_HOUR;
}

export function getMsUntilSevenAm(nowMs = Date.now()): number {
  const d = new Date(nowMs);
  const target = new Date(d);
  target.setHours(NIGHT_SLEEP_END_HOUR, 0, 0, 0);
  if (target.getTime() <= nowMs) {
    target.setDate(target.getDate() + 1);
  }
  return Math.max(0, target.getTime() - nowMs);
}

export const BASE_PET_HAPPINESS_GAIN = 1;
export const SHINY_MAGIC_BONE_BONUS = 1;
export const SHINY_PALETTES = ['#f1c40f', '#e67e22', '#e84393', '#00cec9', '#fd79a8'];

export const DOG_BARK_MIN_COOLDOWN = 11.0;
export const DOG_BARK_MAX_COOLDOWN = 20.0;
export const BARK_TEXT_DURATION = 0.72;
export const BARK_WORDS = ['Woof!', 'Arf!', 'Bork!', 'Yip!'];

export const DOGHOUSE_TILE = { gx: 1, gy: 1 };
export const GRAND_DOGHOUSE_ANCHOR = { gx: 0, gy: 0 };
export const GRAND_DOGHOUSE_TILES: ReadonlyArray<{ gx: number; gy: number }> = [
  { gx: 0, gy: 0 },
  { gx: 1, gy: 0 },
  { gx: 0, gy: 1 },
  { gx: 1, gy: 1 }
];
export const WATER_BOWL_POS = { gx: 2.1, gy: 1.46 };
export const GRAND_WATER_BOWL_POS = { gx: 2.1, gy: 1.44 };
export const STARTER_TREE_TILE = { gx: 5, gy: 1 };
export const STARTER_SIGN_TILE = { gx: 3, gy: 0 };

export function createDefaultStarterProps(): StarterPropsState {
  return {
    showTree: true,
    showSign: true,
    signGx: STARTER_SIGN_TILE.gx,
    signGy: STARTER_SIGN_TILE.gy,
    showMushrooms: [true, true, true, true]
  };
}

export const DOGHOUSE_LIGHTS_COST = 50;
export const MANOR_COLOR_COST = 0;
export const MANOR_COLOR_UPGRADES: ManorColorUpgradeId[] = ['ivory', 'sage', 'rose', 'midnight'];

export interface ManorColorPalette {
  name: string;
  foundationFill: string;
  foundationStroke: string;
  porchFill: string;
  porchStroke: string;
  stepTopFill: string;
  stepBottomFill: string;
  chimneyFill: string;
  chimneyStroke: string;
  chimneyCapFill: string;
  wingFront: [string, string, string];
  wingBack: [string, string, string];
  wallStroke: string;
  clapboardStroke: string;
  trimFill: string;
  trimWainscot: string;
  trimStroke: string;
  muntinStroke: string;
  wideRoof: [string, string, string];
  mainRoof: [string, string, string];
  roofStroke: string;
  roofShingleHighlight: string;
  pavFront: [string, string, string];
  pavBack: [string, string, string];
  gableFront: string;
  gableBack: string;
  doorFrameFill: string;
  doorFrameStroke: string;
  cushionFill: string;
  sparkleColor: string;
}

export const MANOR_COLOR_PALETTES: Record<ManorColorId, ManorColorPalette> = {
  classic: {
    name: 'Classic',
    foundationFill: '#5c4b42',
    foundationStroke: '#3a2b22',
    porchFill: '#7c4820',
    porchStroke: '#4a280e',
    stepTopFill: '#9c602d',
    stepBottomFill: '#b4743b',
    chimneyFill: '#a44a3f',
    chimneyStroke: '#5c251f',
    chimneyCapFill: '#e7d7bf',
    wingFront: ['#a86730', '#8f5222', '#733f18'],
    wingBack: ['#7c471e', '#6b3c18', '#573012'],
    wallStroke: '#4a260c',
    clapboardStroke: 'rgba(54, 28, 10, 0.42)',
    trimFill: '#f2e5d0',
    trimWainscot: 'rgba(242, 229, 208, 0.85)',
    trimStroke: '#532c10',
    muntinStroke: '#734018',
    wideRoof: ['#5a90be', '#3b6d98', '#264a6a'],
    mainRoof: ['#6ba4d4', '#4276a4', '#2a5276'],
    roofStroke: '#1b354c',
    roofShingleHighlight: 'rgba(255, 255, 255, 0.14)',
    pavFront: ['#b77237', '#9b5a26', '#7b4319'],
    pavBack: ['#864e22', '#73411a', '#5c3313'],
    gableFront: '#945624',
    gableBack: '#77431b',
    doorFrameFill: '#f8efe0',
    doorFrameStroke: '#5c3314',
    cushionFill: '#c0392b',
    sparkleColor: '#74b9ff'
  },
  ivory: {
    name: 'Royal Ivory',
    foundationFill: '#645c6b',
    foundationStroke: '#3d3544',
    porchFill: '#7b6251',
    porchStroke: '#4c3a2e',
    stepTopFill: '#987c67',
    stepBottomFill: '#b0947d',
    chimneyFill: '#9a7a8f',
    chimneyStroke: '#543c4d',
    chimneyCapFill: '#f7f2fa',
    wingFront: ['#f6efe4', '#e8dfd0', '#d4c7b4'],
    wingBack: ['#d5cbbd', '#c3b8a8', '#ada08f'],
    wallStroke: '#7f7264',
    clapboardStroke: 'rgba(116, 102, 86, 0.3)',
    trimFill: '#ffffff',
    trimWainscot: 'rgba(255, 255, 255, 0.9)',
    trimStroke: '#6d5e72',
    muntinStroke: '#6c5a75',
    wideRoof: ['#8d66c8', '#6844a4', '#452874'],
    mainRoof: ['#a27cdc', '#754eb5', '#4e2e84'],
    roofStroke: '#2e1952',
    roofShingleHighlight: 'rgba(255, 240, 255, 0.2)',
    pavFront: ['#fbf6ee', '#efe7da', '#ddd2c1'],
    pavBack: ['#ddd3c6', '#cbc0b0', '#b5a897'],
    gableFront: '#ece3d4',
    gableBack: '#cfc4b4',
    doorFrameFill: '#ffffff',
    doorFrameStroke: '#5d4a6e',
    cushionFill: '#7c5ce7',
    sparkleColor: '#c3a6ff'
  },
  sage: {
    name: 'Forest Sage',
    foundationFill: '#565c52',
    foundationStroke: '#323830',
    porchFill: '#8b5e34',
    porchStroke: '#533519',
    stepTopFill: '#a37141',
    stepBottomFill: '#bc8854',
    chimneyFill: '#b85c3a',
    chimneyStroke: '#662d19',
    chimneyCapFill: '#f2e6cf',
    wingFront: ['#89b38d', '#6d9973', '#527a58'],
    wingBack: ['#6a8e6e', '#56785a', '#426046'],
    wallStroke: '#345039',
    clapboardStroke: 'rgba(38, 66, 44, 0.34)',
    trimFill: '#f7edd6',
    trimWainscot: 'rgba(247, 237, 214, 0.88)',
    trimStroke: '#465d44',
    muntinStroke: '#4d6649',
    wideRoof: ['#dc7d56', '#bc5c38', '#8d3e22'],
    mainRoof: ['#e98f68', '#c96741', '#9a4526'],
    roofStroke: '#632814',
    roofShingleHighlight: 'rgba(255, 235, 215, 0.18)',
    pavFront: ['#98c29c', '#7aa680', '#5d8863'],
    pavBack: ['#749978', '#608364', '#4b6b4f'],
    gableFront: '#739f79',
    gableBack: '#5a7e5f',
    doorFrameFill: '#faf2df',
    doorFrameStroke: '#475c43',
    cushionFill: '#218c54',
    sparkleColor: '#7bed9f'
  },
  rose: {
    name: 'Rose Cottage',
    foundationFill: '#5b5663',
    foundationStroke: '#37333d',
    porchFill: '#856560',
    porchStroke: '#4e3835',
    stepTopFill: '#9e7c76',
    stepBottomFill: '#b6938d',
    chimneyFill: '#875765',
    chimneyStroke: '#4c2c36',
    chimneyCapFill: '#f7ecf0',
    wingFront: ['#dd93a6', '#c5758a', '#a3566b'],
    wingBack: ['#b26f81', '#9a5b6c', '#7e4656'],
    wallStroke: '#6b3242',
    clapboardStroke: 'rgba(104, 42, 60, 0.3)',
    trimFill: '#fdf5f8',
    trimWainscot: 'rgba(253, 245, 248, 0.9)',
    trimStroke: '#643846',
    muntinStroke: '#734252',
    wideRoof: ['#6e7c90', '#505c6f', '#363f4e'],
    mainRoof: ['#808fa4', '#5c697d', '#3e4859'],
    roofStroke: '#232934',
    roofShingleHighlight: 'rgba(240, 246, 255, 0.18)',
    pavFront: ['#e8a2b4', '#d18297', '#b06378'],
    pavBack: ['#bd798b', '#a46476', '#884e5e'],
    gableFront: '#cc7c91',
    gableBack: '#a26173',
    doorFrameFill: '#fff8fa',
    doorFrameStroke: '#6b3a49',
    cushionFill: '#b83b5e',
    sparkleColor: '#ffb8cc'
  },
  midnight: {
    name: 'Midnight Gold',
    foundationFill: '#3b425c',
    foundationStroke: '#1e2336',
    porchFill: '#55413d',
    porchStroke: '#2e201e',
    stepTopFill: '#6f554f',
    stepBottomFill: '#886961',
    chimneyFill: '#4d5b82',
    chimneyStroke: '#242c44',
    chimneyCapFill: '#ffeaa7',
    wingFront: ['#445a8b', '#334672', '#233256'],
    wingBack: ['#33446c', '#263455', '#1b2640'],
    wallStroke: '#161e36',
    clapboardStroke: 'rgba(18, 25, 48, 0.45)',
    trimFill: '#fff0bf',
    trimWainscot: 'rgba(255, 240, 191, 0.88)',
    trimStroke: '#2a3554',
    muntinStroke: '#8d6516',
    wideRoof: ['#f5c957', '#d49a24', '#9a690d'],
    mainRoof: ['#ffe07d', '#e5ab2c', '#aa7410'],
    roofStroke: '#6c4706',
    roofShingleHighlight: 'rgba(255, 252, 224, 0.28)',
    pavFront: ['#4f679c', '#3b5080', '#293a62'],
    pavBack: ['#3b4f7b', '#2d3d63', '#202d4c'],
    gableFront: '#384c7a',
    gableBack: '#2a3a60',
    doorFrameFill: '#fff3cc',
    doorFrameStroke: '#734f0c',
    cushionFill: '#2980b9',
    sparkleColor: '#ffeaa7'
  }
};

export const CUSTOM_TILE_STYLES: CustomTileStyle[] = ['cobble', 'sand', 'clover', 'moss', 'water'];

export function createEmptyDecorInventory(): Record<DecorType, number> {
  return {
    parkSign: 0,
    steppingPath: 0,
    fence: 0,
    tree: 0,
    pineTree: 0,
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

export const STARTER_FREE_DECOR_COUNTS: Partial<Record<DecorType, number>> = {
  parkSign: 1,
  tree: 1,
  mushrooms: 1
};

export function createStarterDecorInventory(): Record<DecorType, number> {
  return {
    ...createEmptyDecorInventory(),
    parkSign: STARTER_FREE_DECOR_COUNTS.parkSign ?? 1,
    tree: STARTER_FREE_DECOR_COUNTS.tree ?? 1,
    mushrooms: STARTER_FREE_DECOR_COUNTS.mushrooms ?? 1
  };
}

/** Count placed decor items excluding the 3 free starter pieces (1 Park Sign, 1 Shade Tree, 1 Mushroom Cluster). */
export function countPurchasedPlacedDecor(placedDecorations: ReadonlyArray<PlacedDecor> | null | undefined): number {
  if (!Array.isArray(placedDecorations) || placedDecorations.length === 0) return 0;
  const counts: Record<string, number> = {};
  for (const item of placedDecorations) {
    if (!item || typeof item.type !== 'string') continue;
    counts[item.type] = (counts[item.type] || 0) + 1;
  }
  let purchased = 0;
  for (const [type, count] of Object.entries(counts)) {
    const freeAllowance = STARTER_FREE_DECOR_COUNTS[type as DecorType] ?? 0;
    purchased += Math.max(0, count - freeAllowance);
  }
  return purchased;
}

/** Count distinct decor types that include at least one purchased & placed piece (excluding free starter pieces). */
export function countPurchasedUniqueDecorTypes(
  placedDecorations: ReadonlyArray<PlacedDecor> | null | undefined
): number {
  if (!Array.isArray(placedDecorations) || placedDecorations.length === 0) return 0;
  const counts: Record<string, number> = {};
  for (const item of placedDecorations) {
    if (!item || typeof item.type !== 'string') continue;
    counts[item.type] = (counts[item.type] || 0) + 1;
  }
  let uniquePurchased = 0;
  for (const [type, count] of Object.entries(counts)) {
    const freeAllowance = STARTER_FREE_DECOR_COUNTS[type as DecorType] ?? 0;
    if (count > freeAllowance) {
      uniquePurchased += 1;
    }
  }
  return uniquePurchased;
}

export function createRandomStarterPlacedDecorations(
  gridSize = BASE_GRID_SIZE,
  rng: () => number = Math.random
): PlacedDecor[] {
  const bowlGx = Math.floor(WATER_BOWL_POS.gx);
  const bowlGy = Math.floor(WATER_BOWL_POS.gy);
  const candidates: Array<{ gx: number; gy: number }> = [];
  for (let gx = 0; gx < gridSize; gx++) {
    for (let gy = 0; gy < gridSize; gy++) {
      if (gx === DOGHOUSE_TILE.gx && gy === DOGHOUSE_TILE.gy) continue;
      if (gx === 0 && gy === 0) continue;
      if (gx === bowlGx && gy === bowlGy) continue;
      candidates.push({ gx, gy });
    }
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }
  const signTile = candidates[0] || STARTER_SIGN_TILE;
  const treeTile = candidates[1] || STARTER_TREE_TILE;
  const shroomTile = candidates[2] || { gx: 3, gy: 3 };
  return [
    { type: 'parkSign', gx: signTile.gx, gy: signTile.gy },
    { type: 'tree', gx: treeTile.gx, gy: treeTile.gy },
    { type: 'mushrooms', gx: shroomTile.gx, gy: shroomTile.gy, color: 'crimson' }
  ];
}

export function createDefaultUnlockedTiles(): Record<CustomTileStyle, boolean> {
  return {
    cobble: false,
    sand: false,
    clover: false,
    moss: false,
    water: false
  };
}

export function createDefaultUnlockedManorColors(): Record<ManorColorUpgradeId, boolean> {
  return {
    ivory: true,
    sage: true,
    rose: true,
    midnight: true
  };
}

export interface GameState {
  bones: number;
  lifetimeBones: number;
  magicBones: number;
  nextNameIndex: number;
  namePool?: string[];
  dogs: Record<string, number>;
  shinyDogs: Array<{ breed: string; color: string | null }>;
  roster: RosterEntry[];
  dogBox: RosterEntry[];
  packPresets: PackPresetSlot[];
  parkPresets: ParkPresetSlot[];
  perks: PerkItem[];
  decorInventory: Record<DecorType, number>;
  decorUpgradeLevels?: Partial<Record<DecorType, number>>;
  placedDecorations: PlacedDecor[];
  starterProps?: StarterPropsState;
  selectedMushroomColor: MushroomColorId;
  selectedDecorColors?: Partial<Record<DecorType, string>>;
  placementRotation?: DecorRotation;
  isPlacingDecor: boolean;
  activeDecorType: DecorType | null;
  isMovingDecor: boolean;
  movingDecorIndex: number | null;
  unlockedTiles: Record<CustomTileStyle, boolean>;
  tileMap: Record<string, CustomTileStyle>;
  parkExpanded: boolean;
  boneVaultLevel: number;
  unlockedManorColors: Record<ManorColorUpgradeId, boolean>;
  manorColor: ManorColorId;
  doghousePos?: { gx: number; gy: number };
  doghouseRotation?: DecorRotation;
  doghouseChristmasLightsUnlocked: boolean;
  doghouseChristmasLightsOn: boolean;
  pineTreeChristmasLightsOn: boolean;
  manorOfferingsDateKey: string;
  manorOfferingsUsed: number;
  highestSeenDateKey: string;
  isPaintingTiles: boolean;
  activeTileBrush: TileStyle;
  showNameTags: boolean;
  soundEnabled: boolean;
  sfxVolume: number;
  ambientEnabled: boolean;
  ambientVolume: number;
  invertParkRotation: boolean;
  textScale: 1 | 1.15 | 1.3;
  hasSeenHint: boolean;
  hasSeenIntro: boolean;
  onboarding: OnboardingState;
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
  kongCooldownUntil: number;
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
  everAppliedManorColor: boolean;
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

export type DrawerSnapState = 'half' | 'expanded';

export type HappinessTierId = 'cozy' | 'happy' | 'joyful' | 'ecstatic';

export interface HappinessInfo {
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

export interface WeatherConfig {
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



