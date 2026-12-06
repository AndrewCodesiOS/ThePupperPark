import { PupperParkSfx } from '../audioEngine';
import {
  BASE_TREASURE_CHANCE,
  BREED_BY_KEY,
  BREED_LIST,
  getMatchingWeatherAffinity
} from '../breeds';
import { getSlideBasis, normalizeDecorRotation, slideAlongToWorld } from '../decorPalettes';
import { scaleMagicDrop } from '../economy';
import { DailyGoalMetric } from '../goals';
import { drawIllustratedDog } from '../dogArt';
import { PackAuraContext, PackTraitBonuses } from '../packAuras';
import { drawMiniSparkle as drawMiniSparkleBase, drawRoundedRect } from '../render/isoProjection';
import {
  BARK_TEXT_DURATION,
  BARK_WORDS,
  BASE_DIG_XP,
  BASE_MAGIC_DIG_XP,
  BASE_PET_HAPPINESS_GAIN,
  BASE_PET_XP,
  BASE_SLIDE_XP,
  BASE_SWIM_XP,
  BREED_CONFIG,
  DAY_SLEEP_COOLDOWN_MAX_SEC,
  DAY_SLEEP_COOLDOWN_MIN_SEC,
  DAY_SLEEP_MAX_SEC,
  DAY_SLEEP_MIN_SEC,
  DOG_BARK_MAX_COOLDOWN,
  DOG_BARK_MIN_COOLDOWN,
  DecorRotation,
  MAX_DOG_LEVEL,
  MAX_MAGIC_CHANCE,
  NIGHT_SLEEP_CHANCE,
  NIGHT_SLEEP_MAX_MS,
  NIGHT_SLEEP_MIN_MS,
  PARK_EXPANSION_WALK_BONUS,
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
  TileStyle,
  WORLD_TREAT_CONFIG,
  WorldTreat,
  getBreedTrait,
  getMsUntilSevenAm,
  isNightSleepWindow,
  normalizeBreedKey
} from '../state/gameState';
import { TreasureBonuses } from '../treasures';
import { FULL_MOON_MAGIC_ADD, WeatherId, isFullMoonDay } from '../weather';
import { ParkNavigation } from './parkNavigation';
import {
  BarkPopupItem,
  DogEntityLike,
  DrinkTarget,
  DroppedBoneItem,
  FloatingTextIcon,
  ParticleItem,
  SwimTarget
} from './simTypes';

const BREED_LABELS: Record<string, string> = Object.fromEntries(
  BREED_LIST.map(b => [b.key, b.shortLabel])
);

export interface DogEntityStateView {
  everSkatedOnIce: boolean;
  everSwamInPond: boolean;
  feastAnimTimer: number;
  isDraftingPerk: boolean;
  kongTimer: number;
  magicChance: number;
  parkExpanded: boolean;
  placedDecorations: PlacedDecor[];
  roster: RosterEntry[];
  showNameTags: boolean;
  tileMap: Record<string, TileStyle>;
  totalDigsCount: number;
  totalPetsCount: number;
  totalRainDigs: number;
  totalSnowDigs: number;
  treasurePityProgress: number;
}

export interface DogEntityDeps {
  ctx: CanvasRenderingContext2D;
  nav: ParkNavigation;
  sfx: PupperParkSfx;
  particles: ParticleItem[];
  barkPopups: BarkPopupItem[];
  droppedBones: DroppedBoneItem[];
  worldTreats: WorldTreat[];
  getState: () => DogEntityStateView;
  getDogs: () => readonly DogEntityLike[];
  getScale: () => number;
  getGridSize: () => number;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  getCenteredTilePos: (gx: number, gy: number) => { x: number; y: number };
  getGridVectorScreenX: (dgx: number, dgy: number) => number;
  getGridVectorScreenY: (dgx: number, dgy: number) => number;
  getScreenPan: (screenX: number) => number;
  addFloatingText: (
    x: number,
    y: number,
    text: string,
    color?: string,
    align?: CanvasTextAlign,
    icon?: FloatingTextIcon
  ) => void;
  awardPlayMood: (baseAmount: number, traitBonus?: number) => void;
  addPackHappiness: (delta: number, announceTierUp?: boolean) => void;
  getDogPetHappinessCooldownMs: (entry: RosterEntry | null | undefined, nowMs?: number) => number;
  getEffectiveBreedStats: (
    entry: RosterEntry | null | undefined,
    fallbackBreed?: string
  ) => {
    boneYield: number;
    quickLearner: number;
    treasureChance: number;
    scalingMult: number;
  };
  getActiveXpBoostMult: () => number;
  getActiveTreatTypeCount: () => number;
  getActiveBaconPaceMult: (overrideBacon?: boolean) => number;
  getActiveCupMult: (overrideActive?: boolean) => number;
  grantDogXp: (entry: RosterEntry, xpGain: number) => boolean;
  getPackTraitBonuses: (overrides?: Partial<PackAuraContext>) => PackTraitBonuses;
  getPerkMultipliers: () => TreasureBonuses;
  getCurrentWeather: () => {
    id: WeatherId;
    digSpeedMult: number;
    walkSpeedMult: number;
    boneMult: number;
    treasureMult: number;
    magicAdd: number;
    xpMult: number;
  };
  getPackHappinessInfo: () => {
    tier: string;
    boneMult: number;
    paceMult: number;
    magicAdd: number;
    xpMult: number;
    wagMult: number;
    wagAmp: number;
  };
  getDecorBonuses: () => {
    xpMult: number;
    magicAdd: number;
    payoutMult: number;
    paceMult: number;
    windyTreasureAdd: number;
    windyBoneAdd: number;
    snowBoneAdd: number;
    snowXpAdd: number;
  };
  getTreasurePityMultiplier: (progress: number) => number;
  getDigMultiplier: () => number;
  getDogLevelBonusMult: (entry: RosterEntry | null | undefined) => number;
  getEffectiveDigPower: (now?: number) => number;
  getCurrentPrestigeBonus: () => number;
  recordDailyProgress: (metric: DailyGoalMetric, amount: number, isMaxValue?: boolean) => void;
  recordWeeklyParkCare: (kind: 'pet' | 'treat', nowMs?: number) => void;
  triggerPerkDraft: () => void;
  refreshGoalBadges: () => void;
  requestSave: () => void;
  onOnboardingEvent?: (event: 'pet_dog' | 'dog_auto_dig') => void;
  updateUI: () => void;
}

export function createDogClass(deps: DogEntityDeps) {
  const {
    ctx,
    nav,
    sfx,
    particles,
    barkPopups,
    droppedBones,
    worldTreats,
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
    getActiveTreatTypeCount,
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
    refreshGoalBadges,
    requestSave,
    updateUI
  } = deps;

  const {
    pushOutsideAllObstacles,
    isNearSlideZone,
    isNearWaterBowl,
    isNearParkToy,
    isNearAnyWaterTile,
    isPointBlockedByObstacle,
    isSpotCrowdedByDog,
    isWaterTile,
    findNavPath,
    getBreedDrinkReachPx,
    getSideDrinkSpot,
    BOWL_DRINK_DY_PX,
    getBreedTreatReachPx,
    EAT_TREAT_DY_PX,
    isWaterFrozen,
    isLiquidWaterTile,
    isFrozenWaterTile,
    getAvailableWaterSource,
    getAvailableSlide,
    getAvailableSwimSpot,
    TOY_CLEAR_MARGIN,
    WATER_REST_MARGIN,
    getReachableOpenPositions,
    isNearWaterTile,
    getDogPersonalRadius,
    DOG_MIN_SEPARATION,
    DOG_AVOID_RADIUS,
    getLiquidWaterShorePush,
    segmentBlockedByObstacles,
    getPredictiveObstacleSteer
  } = nav;

  const drawMiniSparkle = (
    x: number,
    y: number,
    r: number,
    color: string,
    alpha: number,
    targetCtx: CanvasRenderingContext2D = ctx
  ): void => {
    drawMiniSparkleBase(targetCtx, x, y, r, color, alpha);
  };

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
    slideTarget: { gx: number; gy: number; rotation?: DecorRotation } | null;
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
    lastWpDist: number;
    stuckPathMoved: number;
    walkTargetElapsed: number;
    smoothSteerX: number;
    smoothSteerY: number;
    squeezeTimer: number;
    avoidSidePref: number;
    avoidSideTimer: number;
    replanCooldown: number;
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
      this.lastWpDist = 0;
      this.stuckPathMoved = 0;
      this.walkTargetElapsed = 0;
      this.smoothSteerX = 0;
      this.smoothSteerY = 0;
      this.squeezeTimer = 0;
      this.avoidSidePref = 0;
      this.avoidSideTimer = 0;
      this.replanCooldown = 0;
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
      this.lastWpDist = 0;
      this.stuckPathMoved = 0;
      this.walkTargetElapsed = 0;
      this.smoothSteerX = 0;
      this.smoothSteerY = 0;
      this.squeezeTimer = 0;
      this.avoidSidePref = 0;
      this.avoidSideTimer = 0;
      this.replanCooldown = 0;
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
      this.lastWpDist = this.lastTargetDist;
      this.stuckPathMoved = 0;
      this.walkTargetElapsed = 0;
      this.smoothSteerX = 0;
      this.smoothSteerY = 0;
      this.squeezeTimer = 0;
      this.avoidSidePref = 0;
      this.avoidSideTimer = 0;
      this.replanCooldown = 0;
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

    getStationaryDogBlockers(): Array<{ gx: number; gy: number; r: number }> {
      const myR = getDogPersonalRadius(this.breed);
      const blockers: Array<{ gx: number; gy: number; r: number }> = [];
      const allDogs = deps.getDogs();
      for (let i = 0; i < allDogs.length; i++) {
        const other = allDogs[i];
        if (other === this) continue;
        if (other.state === 'WALK' || other.state === 'SLIDE_CLIMB' || other.state === 'SLIDE_DOWN') continue;
        blockers.push({
          gx: other.gx,
          gy: other.gy,
          r: myR + getDogPersonalRadius(other.breed) * 0.85
        });
      }
      return blockers;
    }

    computeNavPath(force = false): boolean {
      if (!force && this.navRecalcCooldown > 0 && this.navWaypoints.length > 0 && this.navBuiltVersion === deps.nav.getNavCacheVersion()) {
        return true;
      }
      const avoidDogs = this.getStationaryDogBlockers();
      const path = findNavPath(this.gx, this.gy, this.targetGx, this.targetGy, { avoidDogs });
      this.navBuiltVersion = deps.nav.getNavCacheVersion();
      this.navRecalcCooldown = 0.45;
      if (!path || path.length === 0) {
        this.navWaypoints = [];
        return false;
      }
      this.navWaypoints = path;
      this.lastWpDist = Math.hypot(path[0].gx - this.gx, path[0].gy - this.gy);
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
        const exists = deps.getState().placedDecorations.some(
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
      const exists = deps.getState().placedDecorations.some(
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
      const gridSize = getGridSize();
      const rawLand = target
        ? slideAlongToWorld(target.gx, target.gy, target.rotation, 1.66)
        : { gx: this.gx, gy: this.gy };
      const landGx = Math.max(0.25, Math.min(gridSize - 0.25, rawLand.gx));
      const landGy = Math.max(0.25, Math.min(gridSize - 0.25, rawLand.gy));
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
      if (deps.getState().tileMap[key] !== 'water' || isPointBlockedByObstacle(this.swimTarget.centerGx, this.swimTarget.centerGy, 0.08)) {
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
      if (deps.getState().tileMap[key] !== 'water' || isPointBlockedByObstacle(this.swimTarget.centerGx, this.swimTarget.centerGy, 0.08)) {
        this.cancelSwim();
        return;
      }
      this.swimFromPaint = false;
      this.state = 'SKATE';
      this.timer = SWIM_DURATION_MIN_SEC + Math.random() * (SWIM_DURATION_MAX_SEC - SWIM_DURATION_MIN_SEC);
      this.swimLapAngle = Math.random() * Math.PI * 2;
      this.swimLapDir = Math.random() < 0.5 ? 1 : -1;
      if (!(typeof document !== 'undefined' && document.hidden) && !deps.getState().everSkatedOnIce) {
        deps.getState().everSkatedOnIce = true;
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
      return deps.getState().roster.find(r => r.id === this.rosterId) || null;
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
        deps.getState().totalPetsCount = (Number(deps.getState().totalPetsCount) || 0) + 1;
        recordDailyProgress('pets', 1);
        recordWeeklyParkCare('pet');
        deps.onOnboardingEvent?.('pet_dog');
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
          const slideRot = normalizeDecorRotation(openSlide.rotation);
          const rawLadder = slideAlongToWorld(openSlide.gx, openSlide.gy, slideRot, 0.26);
          const gridSize = getGridSize();
          const ladderGx = Math.max(0.24, Math.min(gridSize - 0.24, rawLadder.gx));
          const ladderGy = Math.max(0.24, Math.min(gridSize - 0.24, rawLadder.gy));
          if (findNavPath(this.gx, this.gy, ladderGx, ladderGy) !== null) {
            this.drinkTarget = null;
            this.onReachWater = null;
            this.swimTarget = null;
            this.onReachSwim = null;
            this.slideTarget = { gx: openSlide.gx, gy: openSlide.gy, rotation: slideRot };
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

      const stationaryBlockers = this.getStationaryDogBlockers();
      // Sample open, reachable dry digging/strolling spots spaced away from obstacles, water edges, and other deps.getDogs()
      const gridSize = getGridSize();
      for (let attempt = 0; attempt < 26; attempt++) {
        const rx = 0.62 + Math.random() * (gridSize - 1.24);
        const ry = 0.62 + Math.random() * (gridSize - 1.24);
        if (isPointBlockedByObstacle(rx, ry, 0.14)) continue;
        if (isNearWaterBowl(rx, ry, 0.72)) continue;
        if (isNearParkToy(rx, ry, attempt < 22 ? TOY_CLEAR_MARGIN : 0.50)) continue;
        if (isNearAnyWaterTile(rx, ry, attempt < 20 ? WATER_REST_MARGIN : 0.24)) continue;
        if (Math.hypot(rx - this.gx, ry - this.gy) < 0.55) continue;

        const minDogSpacing = attempt < 18 ? 0.88 : 0.64;
        const minTargetSpacing = attempt < 18 ? 0.78 : 0.56;
        const crowded = deps.getDogs().some(other =>
          other !== this &&
          (Math.hypot(other.gx - rx, other.gy - ry) < minDogSpacing ||
            Math.hypot(other.targetGx - rx, other.targetGy - ry) < minTargetSpacing)
        );
        if (crowded) continue;

        const path = findNavPath(this.gx, this.gy, rx, ry, { avoidDogs: stationaryBlockers });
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
            deps.getDogs().every(other => other === this || Math.hypot(other.gx - p.gx, other.gy - p.gy) >= 0.62)
          );
          const pool = spread.length > 0 ? spread : basePool;
          const pick = pool[Math.floor(Math.random() * pool.length)];
          chosen = pick;
          chosenPath = findNavPath(this.gx, this.gy, pick.gx, pick.gy, { avoidDogs: stationaryBlockers });
        }
      }

      if (chosen) {
        this.setWalkTarget(chosen.gx, chosen.gy);
        if (chosenPath && chosenPath.length > 0) {
          this.navWaypoints = chosenPath;
          this.navBuiltVersion = deps.nav.getNavCacheVersion();
          this.navRecalcCooldown = 0.45;
          this.lastWpDist = Math.hypot(chosenPath[0].gx - this.gx, chosenPath[0].gy - this.gy);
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
      const expandedWalkMult = deps.getState().parkExpanded ? 1 + PARK_EXPANSION_WALK_BONUS : 1;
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
      if (inWaterNow && !deps.getState().everSwamInPond) {
        deps.getState().everSwamInPond = true;
        refreshGoalBadges();
      }
      if (
        !(typeof document !== 'undefined' && document.hidden) &&
        onFrozenIceNow &&
        (this.state === 'WALK' || this.state === 'SKATE') &&
        !deps.getState().everSkatedOnIce
      ) {
        deps.getState().everSkatedOnIce = true;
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
        if (deps.getState().tileMap[`${tx},${ty}`] !== 'water' || isPointBlockedByObstacle(tx + 0.5, ty + 0.5, 0.08)) {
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
        if (deps.getState().tileMap[`${tx},${ty}`] !== 'water' || isPointBlockedByObstacle(tx + 0.5, ty + 0.5, 0.08)) {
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
        const basis = getSlideBasis(this.slideTarget.gx, this.slideTarget.gy, this.slideTarget.rotation);
        const pStart = gridToScreen(basis.startGx, basis.startGy);
        const pEnd = gridToScreen(basis.startGx + basis.dirGx, basis.startGy + basis.dirGy);
        this.facingRight = pEnd.x >= pStart.x;

        this.slideProgress = Math.min(1, this.slideProgress + dt / 0.68);
        const t = this.slideProgress;
        let sAlong: number;
        if (t <= 0.8) {
          const climbT = t / 0.8;
          sAlong = 0.26 + climbT * 0.38;
          this.slideElevation = climbT * 38 + Math.abs(Math.sin(climbT * Math.PI * 4)) * 2.2;
          this.slideTilt = -0.22 * (1 - climbT * 0.65);
        } else {
          const hopT = (t - 0.8) / 0.2;
          sAlong = 0.64 + hopT * 0.14;
          this.slideElevation = 38 + Math.sin(hopT * Math.PI) * 3;
          this.slideTilt = -0.07 * (1 - hopT) + 0.12 * hopT;
        }
        const worldPos = slideAlongToWorld(this.slideTarget.gx, this.slideTarget.gy, this.slideTarget.rotation, sAlong);
        this.gx = worldPos.gx;
        this.gy = worldPos.gy;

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
        const basis = getSlideBasis(this.slideTarget.gx, this.slideTarget.gy, this.slideTarget.rotation);
        const pStart = gridToScreen(basis.startGx, basis.startGy);
        const pEnd = gridToScreen(basis.startGx + basis.dirGx, basis.startGy + basis.dirGy);
        this.facingRight = pEnd.x >= pStart.x;

        this.slideProgress = Math.min(1, this.slideProgress + dt / 0.72);
        const t = this.slideProgress;
        const u = 0.22 * t + 0.78 * t * t;
        const omu = 1 - u;

        // Exact Quadratic Bezier matching drawDogSlide chute curve (deckFront -> chuteCtrl -> chuteFoot)
        const sAlong = omu * omu * 0.78 + 2 * omu * u * 1.12 + u * u * 1.66;
        const worldPos = slideAlongToWorld(this.slideTarget.gx, this.slideTarget.gy, this.slideTarget.rotation, sAlong);
        this.gx = worldPos.gx;
        this.gy = worldPos.gy;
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
          const exists = deps.getState().placedDecorations.some(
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

          const onUnderlyingWater = deps.getState().tileMap[`${Math.floor(this.gx)},${Math.floor(this.gy)}`] === 'water';
          if (!this.digOnArrival || isWaterTile(this.gx, this.gy) || onUnderlyingWater || isNearParkToy(this.gx, this.gy, 0.56)) {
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
          const fullMoonMagic = isFullMoonDay() ? FULL_MOON_MAGIC_ADD : 0;
          const magicChanceTotal = Math.min(
            MAX_MAGIC_CHANCE,
            deps.getState().magicChance +
              magicBonus +
              decorMagic +
              weather.magicAdd +
              fullMoonMagic +
              moodMagic +
              packTraits.packMagicAura +
              (weatherMatch?.magicAdd || 0) +
              (cfg.magicBonus || 0)
          );
          this.isMagicDig = deps.getState().kongTimer > 0 ? false : Math.random() < magicChanceTotal;

          const treasureChance =
            (cfg.treasureChance || BASE_TREASURE_CHANCE) *
            weather.treasureMult *
            treasureOddsMult *
            (trait.personalTreasureMult ?? 1) *
            (1 + packTraits.packTreasureAura);
          if (!deps.getState().isDraftingPerk) {
            const pityProg = Math.max(0, Number(deps.getState().treasurePityProgress) || 0);
            const effectiveTreasureChance = pityProg >= TREASURE_PITY_HARD_CAP
              ? 1
              : Math.min(1, treasureChance * getTreasurePityMultiplier(pityProg));
            if (Math.random() < effectiveTreasureChance) {
              deps.getState().treasurePityProgress = 0;
              triggerPerkDraft();
            } else {
              deps.getState().treasurePityProgress = Math.min(TREASURE_PITY_HARD_CAP, pityProg + treasureChance);
            }
          }
        } else {
          // Lazily compute or refresh cached A* waypoints only when needed
          if (this.navWaypoints.length === 0 || this.navBuiltVersion !== deps.nav.getNavCacheVersion()) {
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
            const reachRadius = isNearWaterTile(wp.gx, wp.gy, 0.28) ? 0.12 : 0.22;
            if (Math.hypot(wp.gx - this.gx, wp.gy - this.gy) < reachRadius) {
              this.navWaypoints.shift();
              if (this.navWaypoints.length > 0) {
                this.lastWpDist = Math.hypot(this.navWaypoints[0].gx - this.gx, this.navWaypoints[0].gy - this.gy);
              }
            } else {
              break;
            }
          }

          if (this.squeezeTimer > 0) this.squeezeTimer = Math.max(0, this.squeezeTimer - dt);
          if (this.faceFlipCooldown > 0) this.faceFlipCooldown = Math.max(0, this.faceFlipCooldown - dt);
          if (this.replanCooldown > 0) this.replanCooldown = Math.max(0, this.replanCooldown - dt);
          if (this.avoidSideTimer > 0) {
            this.avoidSideTimer = Math.max(0, this.avoidSideTimer - dt);
            if (this.avoidSideTimer === 0) this.avoidSidePref = 0;
          }

          const myRadius = getDogPersonalRadius(this.breed);
          const isCasualWalkTarget = !this.drinkTarget && !this.slideTarget && !this.treatTarget && !this.swimTarget && !this.onReachToy;
          // Early blocked-destination escape: if a stationary pup occupies our stroll/dig spot, pick a clean open spot instead of circling!
          if (isCasualWalkTarget && dist < 1.35) {
            const targetOccupiedByStationaryDog = deps.getDogs().some(other => {
              if (other === this || other.state === 'WALK' || other.state === 'SLIDE_CLIMB' || other.state === 'SLIDE_DOWN') return false;
              const needClear = myRadius + getDogPersonalRadius(other.breed) + 0.12;
              return Math.hypot(other.gx - this.targetGx, other.gy - this.targetGy) < needClear;
            });
            if (targetOccupiedByStationaryDog || isPointBlockedByObstacle(this.targetGx, this.targetGy, 0.04)) {
              this.pickNewTarget();
              return;
            }
          }

          const ignoreObsKey = this.drinkTarget?.key;
          let activeWp = this.navWaypoints[0] || { gx: this.targetGx, gy: this.targetGy };
          let sdx = activeWp.gx - this.gx;
          let sdy = activeWp.gy - this.gy;
          let sDist = Math.hypot(sdx, sdy);

          // Live path self-healing: if avoidance nudged us behind a static object relative to our next waypoint, re-plan around it immediately!
          if (
            this.replanCooldown <= 0 &&
            sDist > 0.36 &&
            segmentBlockedByObstacles(this.gx, this.gy, activeWp.gx, activeWp.gy, 0.04, ignoreObsKey)
          ) {
            this.replanCooldown = 0.28;
            if (this.computeNavPath(true) && this.navWaypoints.length > 0) {
              activeWp = this.navWaypoints[0];
              sdx = activeWp.gx - this.gx;
              sdy = activeWp.gy - this.gy;
              sDist = Math.hypot(sdx, sdy);
            }
          }

          let moveX = sDist > 1e-4 ? sdx / sDist : 0;
          let moveY = sDist > 1e-4 ? sdy / sDist : 0;

          const gridSize = getGridSize();
          const edgeMargin = this.slideTarget ? 0.2 : 0.32;
          const nearObstacle = isPointBlockedByObstacle(this.gx, this.gy, 0.24, ignoreObsKey);
          const avoidWaterStep =
            !isWaterFrozen() &&
            !this.swimTarget &&
            !inWaterNow &&
            !isLiquidWaterTile(this.targetGx, this.targetGy) &&
            !isLiquidWaterTile(activeWp.gx, activeWp.gy);

          // Long-range predictive steering around BOTH static obstacles and other dogs (prevents tight circling & collision jitter)
          let avoidX = 0;
          let avoidY = 0;
          let forwardDamp = 1.0;
          const approachingReserved = Boolean(
            ((this.drinkTarget || this.slideTarget || this.treatTarget) && dist < 0.42) ||
            (this.onReachToy && dist < 0.48)
          );
          let avoidScale = approachingReserved ? 0.30 : 1.0;
          if (this.squeezeTimer > 0) {
            avoidScale *= 0.36;
          }

          let committedSide = 0;
          // 1. Predictive static-obstacle lookahead (up to 1.2 tiles ahead) so dogs arc smoothly around trees/fountains/doghouse early
          if (!approachingReserved && sDist > 0.28) {
            const obsLookAhead = Math.min(1.20, Math.max(0.55, sDist));
            const obsSteer = getPredictiveObstacleSteer(
              this.gx,
              this.gy,
              moveX,
              moveY,
              obsLookAhead,
              this.avoidSidePref,
              ignoreObsKey,
              avoidWaterStep
            );
            if (Math.abs(obsSteer.x) > 1e-4 || Math.abs(obsSteer.y) > 1e-4) {
              avoidX += obsSteer.x * (this.squeezeTimer > 0 ? 0.65 : 1.0);
              avoidY += obsSteer.y * (this.squeezeTimer > 0 ? 0.65 : 1.0);
              if (obsSteer.side !== 0) {
                committedSide = obsSteer.side;
              }
            }
          }

          // 2. Predictive dog-to-dog steering (near + far lookahead & moving-dog velocity lead)
          const nearLookGx = this.gx + moveX * 0.42;
          const nearLookGy = this.gy + moveY * 0.42;
          const farLookGx = this.gx + moveX * 0.92;
          const farLookGy = this.gy + moveY * 0.92;

          for (let i = 0; i < deps.getDogs().length; i++) {
            const other = deps.getDogs()[i];
            if (other === this) continue;
            if (other.state === 'SLIDE_CLIMB' || other.state === 'SLIDE_DOWN') continue;

            const pairMinSep = Math.max(DOG_MIN_SEPARATION * 0.8, myRadius + getDogPersonalRadius(other.breed));
            const pairAvoidRadius = Math.max(DOG_AVOID_RADIUS + 0.32, pairMinSep + 0.76);
            const radialEngageRadius = pairMinSep + 0.30;

            // Predict where a walking dog will be ~0.45s ahead so two pups arc cleanly around each other early
            const otherLead = other.state === 'WALK' ? 0.42 : 0;
            const predOtherGx = other.gx + other.moveDirGx * otherLead;
            const predOtherGy = other.gy + other.moveDirGy * otherLead;

            const rx = this.gx - other.gx;
            const ry = this.gy - other.gy;
            const d = Math.hypot(rx, ry);
            const nearLookDist = Math.hypot(nearLookGx - predOtherGx, nearLookGy - predOtherGy);
            const farLookDist = Math.hypot(farLookGx - predOtherGx, farLookGy - predOtherGy);
            const effectiveD = Math.min(d, nearLookDist, farLookDist + 0.14);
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
            if (aheadDot < -0.15 && d > pairMinSep) continue;

            // Radial pushback only engages inside the inner personal cushion (outer zone uses smooth tangent arc only)
            if (d < radialEngageRadius) {
              const radialClose = Math.max(0, Math.min(1, (radialEngageRadius - d) / radialEngageRadius));
              const radialWeight =
                (nearObstacle ? 0.65 : 1.18) *
                (0.28 * radialClose + 0.92 * radialClose * radialClose) *
                avoidScale;
              avoidX += nx * radialWeight;
              avoidY += ny * radialWeight;
            }

            // Smooth obstacle-aware tangential sidestep so dogs arc wide early and straighten once alongside/past
            if (aheadDot > 0.04) {
              const txR = -ny;
              const tyR = nx;
              const txL = ny;
              const tyL = -nx;
              const probeDist = 0.54;
              const rGx = this.gx + txR * probeDist;
              const rGy = this.gy + tyR * probeDist;
              const lGx = this.gx + txL * probeDist;
              const lGy = this.gy + tyL * probeDist;
              const rightClear =
                rGx >= edgeMargin && rGx <= gridSize - edgeMargin &&
                rGy >= edgeMargin && rGy <= gridSize - edgeMargin &&
                !isPointBlockedByObstacle(rGx, rGy, 0.05, ignoreObsKey) &&
                (!avoidWaterStep || !isNearWaterTile(rGx, rGy, 0.16));
              const leftClear =
                lGx >= edgeMargin && lGx <= gridSize - edgeMargin &&
                lGy >= edgeMargin && lGy <= gridSize - edgeMargin &&
                !isPointBlockedByObstacle(lGx, lGy, 0.05, ignoreObsKey) &&
                (!avoidWaterStep || !isNearWaterTile(lGx, lGy, 0.16));

              let sideSign = 1;
              if (rightClear && !leftClear) {
                sideSign = 1;
              } else if (leftClear && !rightClear) {
                sideSign = -1;
              } else if (other.state === 'WALK') {
                // Consistent right-hand passing rule: both choosing +1 steers them cleanly into opposite lanes!
                sideSign = 1;
              } else {
                // Around stationary dogs, keep committed passing side if open to prevent flip-flop circling
                const alignR = txR * moveX + tyR * moveY;
                const alignL = txL * moveX + tyL * moveY;
                if (this.avoidSidePref !== 0 && Math.abs(alignR - alignL) < 0.35) {
                  sideSign = this.avoidSidePref;
                } else {
                  sideSign = alignR >= alignL ? 1 : -1;
                }
                if (committedSide === 0) {
                  committedSide = sideSign;
                }
              }

              // Dampen forward shove only when close and boxed in, keeping forward progress alive when a pass lane is open
              if (aheadDot > 0.30 && d < pairMinSep * 1.15 && !approachingReserved && this.squeezeTimer <= 0) {
                const bothBlocked = !rightClear && !leftClear;
                const minForward = bothBlocked ? 0.18 : 0.38;
                const blockRatio = Math.max(0, Math.min(1, (pairMinSep * 1.15 - d) / (pairMinSep * 0.65)));
                forwardDamp = Math.min(forwardDamp, Math.max(minForward, 1 - blockRatio * aheadDot * 0.65));
              }

              const closeness = Math.max(0, Math.min(1, (pairAvoidRadius - effectiveD) / pairAvoidRadius));
              const aheadScale = Math.min(1, aheadDot / 0.35);
              const tangentBase = other.state === 'WALK' ? 1.22 : 1.34;
              const tangent = closeness * aheadScale * tangentBase * avoidScale;
              avoidX += (-ny * sideSign) * tangent;
              avoidY += (nx * sideSign) * tangent;
            }
          }

          if (committedSide !== 0) {
            this.avoidSidePref = committedSide;
            this.avoidSideTimer = 0.45;
          }

          // Cap avoidance force so crowded gaps never cancel forward intent into zero-length jitter
          const avoidMag = Math.hypot(avoidX, avoidY);
          const maxAvoid = nearObstacle ? 1.65 : 2.15;
          if (avoidMag > maxAvoid) {
            avoidX = (avoidX / avoidMag) * maxAvoid;
            avoidY = (avoidY / avoidMag) * maxAvoid;
          }

          // Gentle shoreline cushion keeps dry dogs smoothly gliding parallel to liquid pond edges instead of dragging
          let shoreX = 0;
          let shoreY = 0;
          if (avoidWaterStep) {
            const sp = getLiquidWaterShorePush(this.gx, this.gy, 0.28);
            shoreX = sp.x * 1.10;
            shoreY = sp.y * 1.10;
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

          const alreadyTouchingObstacle = isPointBlockedByObstacle(prevGx, prevGy, 0.02, ignoreObsKey);
          const stepBlocked = (gx: number, gy: number): boolean =>
            isPointBlockedByObstacle(gx, gy, 0.02, ignoreObsKey) ||
            (!alreadyTouchingObstacle && segmentBlockedByObstacles(prevGx, prevGy, gx, gy, 0.02, ignoreObsKey)) ||
            (avoidWaterStep && isLiquidWaterTile(gx, gy));

          const stepCrowdsDog = (gx: number, gy: number): boolean => {
            if (approachingReserved || this.squeezeTimer > 0) return false;
            const crowdScale = nearObstacle ? 0.68 : 0.90;
            for (let i = 0; i < deps.getDogs().length; i++) {
              const other = deps.getDogs()[i];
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
            // Continuity-aware obstacle, shoreline & dog-passing slide (breaks symmetric left/right ties cleanly without jitter!)
            const baseAngle = Math.atan2(steerY, steerX);
            const slideDirs: Array<{ ux: number; uy: number }> = [];
            if (Math.abs(steerX) > 0.05) slideDirs.push({ ux: steerX >= 0 ? 1 : -1, uy: 0 });
            if (Math.abs(steerY) > 0.05) slideDirs.push({ ux: 0, uy: steerY >= 0 ? 1 : -1 });
            const rotOffsets = [0.55, -0.55, 1.05, -1.05, 1.57, -1.57];
            for (let r = 0; r < rotOffsets.length; r++) {
              const a = baseAngle + rotOffsets[r];
              slideDirs.push({ ux: Math.cos(a), uy: Math.sin(a) });
            }
            let bestCand: { gx: number; gy: number; ux: number; uy: number } | null = null;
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
              const dirUx = cdx / cLen;
              const dirUy = cdy / cLen;
              const goalDot = dirUx * moveX + dirUy * moveY;
              const contDot = dirUx * this.moveDirGx + dirUy * this.moveDirGy;
              const score = goalDot + contDot * 0.42 + (cLen / Math.max(1e-4, step)) * 0.25 - (crowds ? 1.6 : 0);
              if (score > bestScore) {
                bestScore = score;
                bestCand = { gx: candGx, gy: candGy, ux: dirUx, uy: dirUy };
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
          if (isPointBlockedByObstacle(this.gx, this.gy, 0.015, ignoreObsKey)) {
            const pushed = pushOutsideAllObstacles(this.gx, this.gy, 0.03, ignoreObsKey);
            this.gx = pushed.gx;
            this.gy = pushed.gy;
          }

          // Smooth, size-aware personal-space separation that yields gracefully in tight corridors (never shoving dry dogs into water)
          const sepBlend = Math.min(0.62, dt * 14);
          for (let i = 0; i < deps.getDogs().length; i++) {
            const other = deps.getDogs()[i];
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
              const pushCrossesObs =
                isPointBlockedByObstacle(candGx, candGy, 0.02, ignoreObsKey) ||
                (!isPointBlockedByObstacle(this.gx, this.gy, 0.02, ignoreObsKey) &&
                  segmentBlockedByObstacles(this.gx, this.gy, candGx, candGy, 0.02, ignoreObsKey)) ||
                (avoidWaterStep && isLiquidWaterTile(candGx, candGy));
              if (!pushCrossesObs) {
                this.gx = candGx;
                this.gy = candGy;
              }
            }
          }

          // Record normalized grid movement direction & face actual camera-projected heading (FPS & zoom independent)
          const stepGx = this.gx - prevGx;
          const stepGy = this.gy - prevGy;
          const stepLen = Math.hypot(stepGx, stepGy);
          this.stuckPathMoved += stepLen;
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
              this.faceFlipCooldown = 0.12;
            }
          }

          // Fast anti-stuck, anti-jitter & anti-circling recovery across ALL legs (intermediate & final)
          this.walkTargetElapsed += dt;
          this.stuckTimer += dt;
          if (this.stuckTimer >= 0.45) {
            const netProgress = Math.hypot(this.gx - this.lastProgressGx, this.gy - this.lastProgressGy);
            const curTargetDist = Math.hypot(this.targetGx - this.gx, this.targetGy - this.gy);
            const curWpDist = Math.hypot(activeWp.gx - this.gx, activeWp.gy - this.gy);
            const onFinalLeg = this.navWaypoints.length <= 1;
            const tightCircling = this.stuckPathMoved > 0.30 && netProgress < this.stuckPathMoved * 0.44;
            const notClosingWp = this.walkTargetElapsed > 1.0 && curWpDist > this.lastWpDist - 0.05 && curWpDist > 0.22;
            const orbiting =
              tightCircling ||
              notClosingWp ||
              (onFinalLeg && this.walkTargetElapsed > 1.1 && curTargetDist > this.lastTargetDist - 0.06 && curTargetDist > 0.22) ||
              this.walkTargetElapsed > 12.0;
            this.lastProgressGx = this.gx;
            this.lastProgressGy = this.gy;
            this.stuckPathMoved = 0;
            this.stuckTimer = 0;

            if (netProgress < 0.07 || orbiting) {
              this.stuckCount += 1;
              if (this.stuckCount === 1 && this.walkTargetElapsed <= 12.0 && !(isCasualWalkTarget && onFinalLeg && tightCircling)) {
                this.squeezeTimer = 0.95;
                this.avoidSidePref = 0;
                this.avoidSideTimer = 0;
                this.lastTargetDist = curTargetDist;
                this.lastWpDist = curWpDist;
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
              this.lastWpDist = Math.min(this.lastWpDist, curWpDist);
            }
          }
        }
      } else if (this.state === 'DIG') {
        this.timer -= dt;
        if (Math.random() < 0.35) {
          const pos = gridToScreen(this.gx, this.gy);
          const scale = getScale();
          const sparkleParticle = this.isMagicDig || (deps.getState().kongTimer > 0 && Math.random() < 0.55);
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

      deps.getState().totalDigsCount = (Number(deps.getState().totalDigsCount) || 0) + 1;
      const digWeatherId = getCurrentWeather().id;
      if (digWeatherId === 'rain' || digWeatherId === 'heavyRain') {
        deps.getState().totalRainDigs = (Number(deps.getState().totalRainDigs) || 0) + 1;
      } else if (digWeatherId === 'snow') {
        deps.getState().totalSnowDigs = (Number(deps.getState().totalSnowDigs) || 0) + 1;
      }
      recordDailyProgress('digs', 1);
      deps.onOnboardingEvent?.('dog_auto_dig');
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
        vx: deps.getState().kongTimer > 0 ? -24 - Math.random() * 18 : (Math.random() - 0.5) * 50,
        vy: -110,
        groundY: pos.y + 4,
        age: 0,
        isMagic: this.isMagicDig,
        value: boneValue
      });

      if (deps.getState().kongTimer > 0) {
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

      const extraMagicChance = Math.min(1, trait.extraMagicChance || 0);
      if (!this.isMagicDig && extraMagicChance > 0 && Math.random() < extraMagicChance) {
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
      if (deps.getState().feastAnimTimer > 0 && !isGroundedRest && !isSitting && !isOnSlide && !isDipping && !isSwimming) {
        feastJump = Math.abs(Math.sin(deps.getState().feastAnimTimer * Math.PI * 4)) * 14;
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
      const isJoyful = !isSleeping && !isDipping && (isSwimming || isIceSliding || this.petBounce > 0.05 || this.state === 'SLIDE_DOWN' || deps.getState().feastAnimTimer > 0 || isWatchingTreat);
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

      if (deps.getState().showNameTags) {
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

  return Dog;
}

export type DogEntity = InstanceType<ReturnType<typeof createDogClass>>;
