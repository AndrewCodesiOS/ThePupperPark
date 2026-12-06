import {
  DecorRotation,
  DuckRenderState,
  FrisbeeRenderState,
  PlacedDecor,
  RosterEntry,
  TennisBallRenderState,
  WorldTreat
} from '../state/gameState';

export type DogStateName =
  | 'IDLE'
  | 'WALK'
  | 'DIG'
  | 'SLEEP'
  | 'SIT'
  | 'LAY'
  | 'DRINK'
  | 'EAT'
  | 'SLIDE_CLIMB'
  | 'SLIDE_DOWN'
  | 'SWIM'
  | 'SKATE';

export interface DrinkTarget {
  kind: 'bowl' | 'fountain';
  key: string;
  gx?: number;
  gy?: number;
  waterGx: number;
  waterGy: number;
  standGx: number;
  standGy: number;
}

export interface SwimTarget {
  tileGx: number;
  tileGy: number;
  centerGx: number;
  centerGy: number;
}

export interface ObstacleBounds {
  minGx: number;
  maxGx: number;
  minGy: number;
  maxGy: number;
}

export type StaticObstacle =
  | { kind: 'box'; key: string; minGx: number; maxGx: number; minGy: number; maxGy: number }
  | { kind: 'circle'; key: string; cx: number; cy: number; r: number };

export interface DogEntityLike {
  gx: number;
  gy: number;
  targetGx: number;
  targetGy: number;
  state: DogStateName;
  timer: number;
  facingRight: boolean;
  sleepCooldown: number;
  isNightSleep: boolean;
  nightSleepUntilMs: number;
  digOnArrival: boolean;
  moveDirGx: number;
  moveDirGy: number;
  petBounce: number;
  breed: string;
  rosterId: string;
  slideTarget: { gx: number; gy: number; rotation?: DecorRotation } | null;
  drinkTarget: DrinkTarget | null;
  treatTarget: WorldTreat | null;
  swimTarget: SwimTarget | null;
  onReachToy: (() => void) | null;
  getRosterEntry: () => RosterEntry | null | undefined;
  clearNavPath: () => void;
  setWalkTarget: (tx: number, ty: number, allowWater?: boolean) => void;
  pickNewTarget: () => void;
  cancelSlide: () => void;
  cancelSwim: () => void;
  cancelDrink: () => void;
  cancelEat: () => void;
}

export interface TennisBallSimState extends TennisBallRenderState {
  targetGx: number;
  targetGy: number;
  vx: number;
  vy: number;
  vz: number;
  waterDipVel: number;
  wasInWater: boolean;
  timer: number;
  passChainCount: number;
  ricochetCount: number;
  soundCooldown: number;
  chaserRedirectCooldown: number;
  kickerGrace: number;
  kicker: DogEntityLike | null;
  chaser: DogEntityLike | null;
}

export interface FrisbeeSimState extends FrisbeeRenderState {
  targetGx: number;
  targetGy: number;
  vz: number;
  waterDipVel: number;
  wasInWater: boolean;
  curveRate: number;
  timer: number;
  ricochetCount: number;
  soundCooldown: number;
  chaserRedirectCooldown: number;
  kickerGrace: number;
  kicker: DogEntityLike | null;
  chaser: DogEntityLike | null;
}

export interface DuckSimState extends DuckRenderState {
  targetGx: number;
  targetGy: number;
  vx: number;
  vy: number;
  vz: number;
  waterDipVel: number;
  wasInWater: boolean;
  timer: number;
  ricochetCount: number;
  soundCooldown: number;
  chaserRedirectCooldown: number;
  kickerGrace: number;
  kicker: DogEntityLike | null;
  chaser: DogEntityLike | null;
}

export type FloatingTextIcon = 'bone' | 'magic' | 'heart' | 'spark';

export interface ParticleItem {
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
}

export interface BarkPopupItem {
  dog: DogEntityLike;
  baseOffsetY: number;
  fallbackX: number;
  fallbackY: number;
  text: string;
  age: number;
  duration: number;
}

export interface DroppedBoneItem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  groundY: number;
  age: number;
  isMagic: boolean;
  value: number;
}
