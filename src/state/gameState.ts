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
  | 'tree'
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

export type CustomTileStyle = 'cobble' | 'sand' | 'clover' | 'moss' | 'water';
export type TileStyle = 'grass' | CustomTileStyle;
export type ManorColorUpgradeId = 'ivory' | 'sage' | 'rose' | 'midnight';
export type ManorColorId = 'classic' | ManorColorUpgradeId;
export type MushroomColorId = 'lavender' | 'rose' | 'mint' | 'gold' | 'crimson' | 'sky';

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
  color?: MushroomColorId;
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

export const DOGHOUSE_LIGHTS_COST = 50;
export const MANOR_COLOR_COST = 200;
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
