import { getFenceAnchorOffset, getSlideBasis } from '../decorPalettes';
import { ParkExpansionCutscene } from '../render/expansionCutscene';
import { lerpRgb } from '../render/isoProjection';
import { NeighborMask, createParkDecorRenderer } from '../render/parkDecorRenderer';
import { createParkTerrainRenderer } from '../render/parkTerrainRenderer';
import { ParkPrestigeCutscene } from '../render/prestigeCutscene';
import {
  getLocalHourFloat,
  renderSkyBackdrop,
  renderWeatherOverlays,
  sampleTimeOfDaySky
} from '../render/skyWeatherRenderer';
import { DogEntity } from '../sim/dogEntity';
import {
  BarkPopupItem,
  DroppedBoneItem,
  DuckSimState,
  FloatingTextIcon,
  FrisbeeSimState,
  ParticleItem,
  TennisBallSimState
} from '../sim/simTypes';
import {
  BASE_TILE_H,
  DecorRotation,
  DecorType,
  GameState,
  MushroomColorId,
  PlacedDecor,
  TileDetail,
  TileStyle,
  WorldTreat
} from '../state/gameState';
import { WeatherId, computeInitialSnowCover, stepSnowCover } from '../weather';
import { MUSHROOM_COLOR_PALETTES } from './parkConfig';

export interface FloatingTextItem {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  duration: number;
  align?: CanvasTextAlign;
  icon?: FloatingTextIcon;
}

export interface TileRippleItem {
  gx: number;
  gy: number;
  age: number;
  duration: number;
  color: string;
}

interface LightningSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

export interface SkyColorUpdate {
  skyTopTuple: [number, number, number];
  skyBotTuple: [number, number, number];
  skyTopRgb: string;
  skyBotRgb: string;
}

export interface GameRenderingDeps {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  getState: () => GameState;
  getDogs: () => DogEntity[];
  getTileDetails: () => TileDetail[];
  getTileRipples: () => TileRippleItem[];
  getWorldTreats: () => WorldTreat[];
  getBarkPopups: () => BarkPopupItem[];
  getDroppedBones: () => DroppedBoneItem[];
  getParticles: () => ParticleItem[];
  getFloatingTexts: () => FloatingTextItem[];
  tennisBall: TennisBallSimState;
  frisbee: FrisbeeSimState;
  duck: DuckSimState;
  expansionCutscene: ParkExpansionCutscene;
  prestigeCutscene: ParkPrestigeCutscene;
  getInitialWeatherId: () => WeatherId;
  getViewport: () => {
    viewportW: number;
    viewportH: number;
    lastVisibleH: number;
    lastDpr: number;
    originX: number;
    originY: number;
    baseOriginY: number;
    editModeOriginOffsetY: number;
    cameraAngle: number;
  };
  setEditOriginState: (editModeOriginOffsetY: number, originY: number) => void;
  getScale: () => number;
  getGridSize: () => number;
  getTileW: () => number;
  getTileH: () => number;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  getCenteredTilePos: (gx: number, gy: number) => { x: number; y: number };
  getTileStyle: (gx: number, gy: number) => TileStyle;
  getWaterBowlPos: () => { gx: number; gy: number };
  getActiveParkName: () => string;
  getParkSignBounce: () => number;
  stepParkSignBounce: (dt: number) => void;
  hasDiamondBowl: () => boolean;
  isFreshBallActive: () => boolean;
  isFreshFrisbeeActive: () => boolean;
  isFreshDuckActive: () => boolean;
  isLiquidWaterTile: (gx: number, gy: number) => boolean;
  isWaterFrozen: () => boolean;
  isOuterEdgeTile: (gx: number, gy: number, gridSize?: number) => boolean;
  getWaterTileCount: () => number;
  getMaxWaterTiles: (gridSize?: number) => number;
  getWaterBlockingItemLabel: (gx: number, gy: number) => string | null;
  getOccupiedTileMap: (ignoreDecorIndex?: number, ignoreStarterDoghouse?: boolean) => Map<string, string>;
  getSelectedDecorColor: (type: DecorType) => string;
  isStarterDoghouseSelected: () => boolean;
  hasGrandDoghousePlaced: () => boolean;
  getStarterDoghouseTile: () => { gx: number; gy: number };
  getPlacedManor: () => PlacedDecor | undefined;
  getDecorFootprint: (type: DecorType, gx: number, gy: number, rotation?: DecorRotation) => Array<{ gx: number; gy: number }>;
  getHoldIndicator: () => { active: boolean; startTime: number; duration: number; x: number; y: number };
  getCurrencyPillAnchor: (isMagic: boolean) => { flyX: number; flyY: number; textX: number; textY: number };
  getScreenPan: (screenX: number) => number;
  playThunderRumble: (intensity?: number) => void;
  playCollectSfx: (pan: number) => void;
  playMagicCollectSfx: (pan: number) => void;
  addRegularBones: (amount: number) => number;
  addMagicBones: (amount: number, fromDigOrTap?: boolean) => number;
  addFloatingText: (
    x: number,
    y: number,
    text: string,
    color?: string,
    align?: CanvasTextAlign,
    icon?: FloatingTextIcon
  ) => void;
  updateCurrencyHudFast: () => void;
  scheduleDeferredUIUpdate: () => void;
  requestSave: () => void;
  updateWorldTreats: (dt: number) => void;
  onSkyColorUpdated: (sky: SkyColorUpdate, now: number) => void;
}

export interface GameRenderingController {
  weatherWeights: Record<WeatherId, number>;
  getSnowGroundCover: () => number;
  stepWeatherAtmosphere: (dt: number, activeWeatherId: WeatherId) => void;
  renderFrame: (dt: number, now: number, nowMs: number) => void;
}

const ALL_WEATHER_IDS: WeatherId[] = ['sunny', 'windy', 'rain', 'heavyRain', 'twilight', 'snow', 'aurora'];
const AURORA_MOTE_COLORS = ['#2ef5a7', '#38bdf8', '#c084fc', '#f472b6', '#7efce0'];
const LEAF_COLORS = ['#e17055', '#fdcb6e', '#55efc4', '#fab1a0', '#f39c12'];

export function createGameRenderingController(deps: GameRenderingDeps): GameRenderingController {
  const { canvas, ctx, tennisBall, frisbee, duck, expansionCutscene, prestigeCutscene } = deps;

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
  weatherWeights[deps.getInitialWeatherId()] = 1;
  let snowGroundCover = computeInitialSnowCover(Date.now());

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

  const initialGrid = deps.getGridSize();
  const rainSplashes = Array.from({ length: 12 }, () => ({
    gx: 0.4 + Math.random() * (initialGrid - 0.8),
    gy: 0.4 + Math.random() * (initialGrid - 0.8),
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
    gx: 0.35 + Math.random() * (initialGrid - 0.7),
    gy: 0.35 + Math.random() * (initialGrid - 0.7),
    age: Math.random() * 0.45,
    duration: 0.34 + Math.random() * 0.18
  }));

  let lightningBoltSegments: LightningSegment[] = [];
  let lightningOriginX = 0;
  let lightningBoltAge = 99;
  let lightningBoltDuration = 0.42;
  let lightningFlashAlpha = 0;
  let nextLightningTimer = 1.8;
  let pendingThunderTimer = -1;
  let pendingThunderIntensity = 1;

  let fountainAnimPhase = 0;
  let windmillSpinPhase = 0;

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

  const {
    drawIslandBase,
    drawIsometricTile,
    drawConnectedWaterLayer,
    drawTileGrassTufts,
    drawCachedStaticTerrain,
    drawTerrainSnowGlints
  } = createParkTerrainRenderer({
    ctx,
    getScale: deps.getScale,
    getGridSize: deps.getGridSize,
    getTileW: deps.getTileW,
    getTileH: deps.getTileH,
    gridToScreen: deps.gridToScreen,
    getTileStyle: deps.getTileStyle,
    getSnowGroundCover: () => snowGroundCover,
    getFountainAnimPhase: () => fountainAnimPhase,
    weatherWeights,
    tileDetails: deps.getTileDetails()
  });

  const {
    drawDoghouse,
    drawGrandDoghouseManor,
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
    getState: deps.getState,
    weatherWeights,
    tennisBall,
    frisbee,
    duck,
    getScale: deps.getScale,
    getGridSize: deps.getGridSize,
    getCameraAngle: () => deps.getViewport().cameraAngle,
    gridToScreen: deps.gridToScreen,
    getCenteredTilePos: deps.getCenteredTilePos,
    getSnowGroundCover: () => snowGroundCover,
    getFountainAnimPhase: () => fountainAnimPhase,
    getWindmillSpinPhase: () => windmillSpinPhase,
    getWaterBowlPos: deps.getWaterBowlPos,
    getActiveParkName: deps.getActiveParkName,
    getParkSignBounce: deps.getParkSignBounce,
    hasDiamondBowl: deps.hasDiamondBowl,
    isAnyDogDrinking: () => deps.getDogs().some(d => d.state === 'DRINK' && d.drinkTarget?.kind === 'bowl'),
    isFreshBallActive: deps.isFreshBallActive,
    isFreshFrisbeeActive: deps.isFreshFrisbeeActive,
    isFreshDuckActive: deps.isFreshDuckActive,
    isLiquidWaterTile: deps.isLiquidWaterTile
  });

  function drawCanvasHeart(cx: number, cy: number, radius: number, color: string): void {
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
  }

  function drawInlineFloatingIcon(icon: FloatingTextIcon, cx: number, cy: number): void {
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
  }

  function stepWeatherAtmosphere(dt: number, activeWeatherId: WeatherId): void {
    const dogs = deps.getDogs();
    ALL_WEATHER_IDS.forEach(wId => {
      const target = wId === activeWeatherId ? 1 : 0;
      const diff = target - weatherWeights[wId];
      if (Math.abs(diff) < 0.005) {
        weatherWeights[wId] = target;
      } else {
        weatherWeights[wId] += diff * Math.min(1, dt * 0.9);
      }
    });
    const wasWaterFrozen = deps.isWaterFrozen();
    snowGroundCover = stepSnowCover(snowGroundCover, activeWeatherId, dt);
    const nowWaterFrozen = deps.isWaterFrozen();
    if (nowWaterFrozen !== wasWaterFrozen) {
      if (nowWaterFrozen) {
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
        dogs.forEach(d => {
          if (d.state === 'SKATE') {
            d.cancelSwim();
            if (deps.isLiquidWaterTile(d.gx, d.gy)) {
              d.enterWaterFromPaint(Math.floor(d.gx), Math.floor(d.gy));
            } else {
              d.pickNewTarget();
            }
          } else if (d.swimTarget && d.state === 'WALK') {
            d.onReachSwim = () => d.startSwimming();
          } else if (
            deps.isLiquidWaterTile(d.gx, d.gy) &&
            (d.state === 'IDLE' || d.state === 'SLEEP' || d.state === 'SIT' || d.state === 'LAY' || d.state === 'DIG')
          ) {
            d.enterWaterFromPaint(Math.floor(d.gx), Math.floor(d.gy));
          }
        });
      }
    }
  }

  function renderFrame(dt: number, now: number, nowMs: number): void {
    const state = deps.getState();
    const dogs = deps.getDogs();
    const tileRipples = deps.getTileRipples();
    const worldTreats = deps.getWorldTreats();
    const barkPopups = deps.getBarkPopups();
    const droppedBones = deps.getDroppedBones();
    const particles = deps.getParticles();
    const floatingTexts = deps.getFloatingTexts();
    const vp = deps.getViewport();
    const { viewportW, viewportH, lastVisibleH, lastDpr, originX, baseOriginY, cameraAngle } = vp;
    let { editModeOriginOffsetY, originY } = vp;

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
        deps.playThunderRumble(pendingThunderIntensity);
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

    ctx.clearRect(0, 0, viewportW, viewportH);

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
    deps.onSkyColorUpdated(skyResult, now);

    const activeGridSize = deps.getGridSize();
    const cutsceneActive = expansionCutscene.isActive();
    const prestigeCutsceneActive = prestigeCutscene.isActive();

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
        const curScale = deps.getScale();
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
    deps.setEditOriginState(editModeOriginOffsetY, originY);

    if (prestigeCutsceneActive) {
      prestigeCutscene.drawBackgroundAtmosphere(
        ctx,
        viewportW,
        viewportH,
        deps.gridToScreen(activeGridSize * 0.5, activeGridSize * 0.5),
        deps.getScale()
      );
    }
    const baseIslandSize = cutsceneActive ? expansionCutscene.getBaseIslandSize() : activeGridSize;

    if (cutsceneActive) {
      drawIslandBase(baseIslandSize);
      const curScale = deps.getScale();
      expansionCutscene.drawSurveyOutline(ctx, deps.gridToScreen, curScale);
      for (let gx = 0; gx < 7; gx++) {
        for (let gy = 0; gy < 7; gy++) {
          drawIsometricTile(gx, gy);
        }
      }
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
            sortY: deps.gridToScreen(gx + 0.5, gy + 0.5).y,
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
            deps.gridToScreen,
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
          const st = deps.getTileStyle(gx, gy);
          tileFingerprint += st === 'grass' ? 'g' : st === 'cobble' ? 'c' : st === 'sand' ? 's' : st === 'moss' ? 'm' : st === 'clover' ? 'l' : 'w';
        }
      }
      const terrainCacheKey = [
        viewportW,
        viewportH,
        Math.round(lastDpr * 100),
        Math.round(originX * 10),
        Math.round(originY * 10),
        Math.round(deps.getScale() * 1000),
        Math.round(cameraAngle * 10000),
        activeGridSize,
        Math.round(snowGroundCover * 40),
        tileFingerprint
      ].join('|');
      drawCachedStaticTerrain(viewportW, viewportH, lastDpr || 1, terrainCacheKey);
      drawConnectedWaterLayer();
      drawTerrainSnowGlints();
    }

    if (state.isPlacingDecor) {
      const occupied = deps.getOccupiedTileMap();
      const blockedKeys = new Set<string>();
      occupied.forEach((_, key) => {
        blockedKeys.add(key);
      });
      const canPlaceOnWater =
        state.activeDecorType === 'steppingPath' && deps.getSelectedDecorColor('steppingPath') === 'cedar';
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
        const top = deps.gridToScreen(ogx, ogy);
        const right = deps.gridToScreen(ogx + 1, ogy);
        const bottom = deps.gridToScreen(ogx + 1, ogy + 1);
        const left = deps.gridToScreen(ogx, ogy + 1);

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

        const cPos = deps.getCenteredTilePos(ogx, ogy);
        const r = 6 * deps.getScale();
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

    if (state.isPaintingTiles && state.activeTileBrush === 'water') {
      const atWaterCap = deps.getWaterTileCount() >= deps.getMaxWaterTiles(activeGridSize);
      ctx.save();
      for (let tx = 0; tx < activeGridSize; tx++) {
        for (let ty = 0; ty < activeGridSize; ty++) {
          const isEdge = deps.isOuterEdgeTile(tx, ty, activeGridSize);
          const hasItem = !isEdge && deps.getWaterBlockingItemLabel(tx, ty) !== null;
          if (!isEdge && !hasItem && !atWaterCap) continue;
          if (!isEdge && !hasItem && state.tileMap[`${tx},${ty}`] === 'water') continue;

          const top = deps.gridToScreen(tx, ty);
          const right = deps.gridToScreen(tx + 1, ty);
          const bottom = deps.gridToScreen(tx + 1, ty + 1);
          const left = deps.gridToScreen(tx, ty + 1);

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

            const cPos = deps.getCenteredTilePos(tx, ty);
            const r = 5.5 * deps.getScale();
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
            ctx.fillStyle = 'rgba(253, 203, 110, 0.10)';
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    if (state.isMovingDecor) {
      ctx.save();
      const starterSelected = deps.isStarterDoghouseSelected();
      const activeMovingDec =
        !starterSelected && state.movingDecorIndex !== null
          ? state.placedDecorations[state.movingDecorIndex]
          : null;

      if (!starterSelected && !activeMovingDec) {
        const editableTileKeys = new Set<string>();
        if (!deps.hasGrandDoghousePlaced()) {
          const dh = deps.getStarterDoghouseTile();
          editableTileKeys.add(`${dh.gx},${dh.gy}`);
        }
        state.placedDecorations.forEach(dec => {
          deps.getDecorFootprint(dec.type, dec.gx, dec.gy, dec.rotation).forEach(t => {
            editableTileKeys.add(`${t.gx},${t.gy}`);
          });
        });

        editableTileKeys.forEach(key => {
          const [gxStr, gyStr] = key.split(',');
          const ogx = Number(gxStr);
          const ogy = Number(gyStr);
          const top = deps.gridToScreen(ogx, ogy);
          const right = deps.gridToScreen(ogx + 1, ogy);
          const bottom = deps.gridToScreen(ogx + 1, ogy + 1);
          const left = deps.gridToScreen(ogx, ogy + 1);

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

          const cPos = deps.getCenteredTilePos(ogx, ogy);
          const r = 6 * deps.getScale();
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
        const selectedFootprint = starterSelected
          ? [deps.getStarterDoghouseTile()]
          : deps.getDecorFootprint(activeMovingDec!.type, activeMovingDec!.gx, activeMovingDec!.gy, activeMovingDec!.rotation);
        selectedFootprint.forEach(t => {
          const top = deps.gridToScreen(t.gx, t.gy);
          const right = deps.gridToScreen(t.gx + 1, t.gy);
          const bottom = deps.gridToScreen(t.gx + 1, t.gy + 1);
          const left = deps.gridToScreen(t.gx, t.gy + 1);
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

        const occupied = starterSelected
          ? deps.getOccupiedTileMap(undefined, true)
          : deps.getOccupiedTileMap(state.movingDecorIndex ?? undefined);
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
          const top = deps.gridToScreen(ogx, ogy);
          const right = deps.gridToScreen(ogx + 1, ogy);
          const bottom = deps.gridToScreen(ogx + 1, ogy + 1);
          const left = deps.gridToScreen(ogx, ogy + 1);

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

          const cPos = deps.getCenteredTilePos(ogx, ogy);
          const r = 6 * deps.getScale();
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

    for (let i = tileRipples.length - 1; i >= 0; i--) {
      const r = tileRipples[i];
      r.age += dt;
      if (r.age >= r.duration) {
        tileRipples.splice(i, 1);
        continue;
      }
      const t = r.age / r.duration;
      const pos = deps.getCenteredTilePos(r.gx, r.gy);
      const scale = deps.getScale();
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
    const placedManor = deps.getPlacedManor();
    if (placedManor) {
      const manorGx = placedManor.gx;
      const manorGy = placedManor.gy;
      const manorRotation = placedManor.rotation;
      renderables.push({
        sortY: deps.gridToScreen(manorGx + 1.0, manorGy + 1.0).y + 4 * deps.getScale(),
        draw: () => drawGrandDoghouseManor(manorGx, manorGy, manorRotation)
      });
    } else {
      const dh = deps.getStarterDoghouseTile();
      const dhRot = state.doghouseRotation;
      renderables.push({
        sortY: deps.getCenteredTilePos(dh.gx, dh.gy).y,
        draw: () => drawDoghouse(dh.gx, dh.gy, dhRot)
      });
    }
    const activeBowlPos = deps.getWaterBowlPos();
    renderables.push({ sortY: deps.gridToScreen(activeBowlPos.gx, activeBowlPos.gy).y, draw: drawDogWaterBowl });
    deps.stepParkSignBounce(dt);

    fountainAnimPhase += dt * 4.2;
    windmillSpinPhase += dt * (0.55 + weatherWeights.windy * 4.2 + weatherWeights.heavyRain * 1.15);

    if (state.placedDecorations) {
      const curDecorScale = deps.getScale();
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
          const footprint = deps.getDecorFootprint(dec.type, dec.gx, dec.gy, dec.rotation);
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
        const centeredY = deps.getCenteredTilePos(dec.gx, dec.gy).y;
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
          const fenceSortY = deps.gridToScreen(dec.gx + 0.5 + fOff.u, dec.gy + 0.5 + fOff.v).y;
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
          const yStart = deps.gridToScreen(basis.startGx, basis.startGy).y;
          const yEnd = deps.gridToScreen(basis.startGx + basis.dirGx, basis.startGy + basis.dirGy).y;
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
            sortY: deps.gridToScreen(dec.gx + 1.0, dec.gy + 1.0).y,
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
      renderables.push({ sortY: deps.gridToScreen(tennisBall.gx, tennisBall.gy).y, draw: drawTennisBall });
    }
    if (state.hasFrisbee) {
      renderables.push({ sortY: deps.gridToScreen(frisbee.gx, frisbee.gy).y, draw: drawFrisbee });
    }
    if (state.hasDuck) {
      renderables.push({ sortY: deps.gridToScreen(duck.gx, duck.gy).y, draw: drawDuck });
    }

    deps.updateWorldTreats(dt);
    worldTreats.forEach(treat => {
      if (treat.consumed) return;
      renderables.push({
        sortY: deps.gridToScreen(treat.gx, treat.gy).y,
        draw: () => drawWorldTreat(treat)
      });
    });

    dogs.forEach(dog => {
      dog.update(dt);
      let dogSortY = deps.gridToScreen(dog.gx, dog.gy).y;
      if ((dog.state === 'SLIDE_CLIMB' || dog.state === 'SLIDE_DOWN') && dog.slideTarget) {
        const basis = getSlideBasis(dog.slideTarget.gx, dog.slideTarget.gy, dog.slideTarget.rotation);
        const y1 = deps.gridToScreen(basis.startGx, basis.startGy).y;
        const y2 = deps.gridToScreen(basis.startGx + basis.dirGx, basis.startGy + basis.dirGy).y;
        dogSortY = Math.max(y1, y2) + 2;
      } else if (dog.state === 'DRINK' && dog.drinkTarget) {
        const waterSortY = dog.drinkTarget.kind === 'bowl'
          ? deps.gridToScreen(activeBowlPos.gx, activeBowlPos.gy).y
          : deps.getCenteredTilePos(dog.drinkTarget.gx ?? 0, dog.drinkTarget.gy ?? 0).y;
        dogSortY = Math.max(dogSortY, waterSortY + 1);
      } else if (dog.state === 'EAT' && dog.treatTarget) {
        const treatSortY = deps.gridToScreen(dog.treatTarget.gx, dog.treatTarget.gy).y;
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

    const scale = deps.getScale();

    renderWeatherOverlays({
      ctx,
      viewportW,
      viewportH,
      dt,
      scale,
      gridSize: deps.getGridSize(),
      gridToScreen: deps.gridToScreen,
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
      expansionCutscene.drawCelebrationEffects(ctx, viewportW, viewportH, deps.gridToScreen, scale);
    }
    if (prestigeCutsceneActive) {
      const dogScreenPts = dogs.map(d => deps.gridToScreen(d.gx, d.gy));
      prestigeCutscene.drawForegroundEffects(
        ctx,
        viewportW,
        viewportH,
        deps.gridToScreen,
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
        const dPos = deps.gridToScreen(b.dog.gx, b.dog.gy);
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

    const hold = deps.getHoldIndicator();
    if (hold.active) {
      const elapsed = performance.now() - hold.startTime;
      const progress = Math.min(1, elapsed / hold.duration);
      const rect = canvas.getBoundingClientRect();
      const hx = hold.x - rect.left;
      const hy = hold.y - rect.top;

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

    while (droppedBones.length > 40) {
      const overflowBone = droppedBones.shift();
      if (!overflowBone) break;
      if (overflowBone.isMagic) {
        deps.addMagicBones(Math.max(1, Math.round(overflowBone.value || 1)), true);
      } else {
        deps.addRegularBones(overflowBone.value);
      }
      deps.updateCurrencyHudFast();
      deps.scheduleDeferredUIUpdate();
      deps.requestSave();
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
        const anchor = deps.getCurrencyPillAnchor(b.isMagic);
        b.x += (anchor.flyX - b.x) * 6 * dt;
        b.y += (anchor.flyY - b.y) * 6 * dt;

        if (Math.hypot(anchor.flyX - b.x, anchor.flyY - b.y) < 18) {
          if (b.isMagic) {
            const magicAmt = Math.max(1, Math.round(b.value || 1));
            deps.addMagicBones(magicAmt, true);
            deps.playMagicCollectSfx(deps.getScreenPan(b.x));
            deps.updateCurrencyHudFast();
            deps.scheduleDeferredUIUpdate();
            const overlap = floatingTexts.some(
              ft => ft.align === 'left' && Math.abs(ft.y - anchor.textY) < 12 && ft.age < 0.25
            );
            deps.addFloatingText(
              anchor.textX,
              anchor.textY + (overlap ? 12 : 0),
              `+${magicAmt}`,
              '#ffeaa7',
              'left',
              'magic'
            );
          } else {
            const added = deps.addRegularBones(b.value);
            deps.playCollectSfx(deps.getScreenPan(b.x));
            deps.updateCurrencyHudFast();
            deps.scheduleDeferredUIUpdate();
            if (added > 0) {
              const labelVal = Number.isInteger(added) ? added.toLocaleString() : added.toFixed(1);
              const overlap = floatingTexts.some(
                ft => ft.align === 'left' && Math.abs(ft.y - anchor.textY) < 12 && ft.age < 0.25
              );
              deps.addFloatingText(
                anchor.textX,
                anchor.textY + (overlap ? 12 : 0),
                `+${labelVal}`,
                '#55efc4',
                'left'
              );
            }
          }
          droppedBones.splice(i, 1);
          deps.requestSave();
          continue;
        }
      }

      drawBoneSprite(b.x, b.y, b.isMagic);
    }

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
  }

  return {
    weatherWeights,
    getSnowGroundCover: () => snowGroundCover,
    stepWeatherAtmosphere,
    renderFrame
  };
}
