import {
  BASE_TILE_H,
  BASE_TILE_W,
  DOGHOUSE_TILE,
  DecorRotation,
  DuckRenderState,
  FrisbeeRenderState,
  GRAND_DOGHOUSE_ANCHOR,
  MANOR_COLOR_PALETTES,
  MAX_DIG_POWER,
  MAX_IDLE_MULTIPLIER,
  MAX_SPEED_MULTIPLIER,
  ManorColorId,
  TennisBallRenderState,
  WorldTreat
} from '../state/gameState';
import {
  DecorColorVariant,
  getFenceAnchorOffset,
  getSlideBasis,
  normalizeDecorRotation,
  resolveDecorColorVariant
} from '../decorPalettes';
import { WeatherId } from '../weather';
import { HUD_BONE_PRESETS, drawHudStyleBone } from '../uiIcons';
import {
  IsoProjector,
  IsoVec2,
  createIsoProjector as createIsoProjectorBase,
  drawMiniSparkle as drawMiniSparkleBase,
  drawRoundedRect
} from './isoProjection';

export interface NeighborMask {
  n: boolean;
  s: boolean;
  e: boolean;
  w: boolean;
  ne?: boolean;
  nw?: boolean;
  se?: boolean;
  sw?: boolean;
}

export interface ParkDecorStateView {
  readonly doghouseChristmasLightsUnlocked: boolean;
  readonly doghouseChristmasLightsOn: boolean;
  readonly pineTreeChristmasLightsOn: boolean;
  readonly manorColor: ManorColorId;
  readonly hasTennisBall: boolean;
  readonly hasFrisbee: boolean;
  readonly hasDuck: boolean;
  readonly digPower: number;
  readonly speedMultiplier: number;
  readonly idleMultiplier: number;
}

export interface ParkDecorRendererDeps {
  ctx: CanvasRenderingContext2D;
  getState: () => ParkDecorStateView;
  weatherWeights: Readonly<Record<WeatherId, number>>;
  tennisBall: TennisBallRenderState;
  frisbee: FrisbeeRenderState;
  duck: DuckRenderState;
  getScale: () => number;
  getGridSize: () => number;
  getCameraAngle: () => number;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  getCenteredTilePos: (gx: number, gy: number) => { x: number; y: number };
  getSnowGroundCover: () => number;
  getFountainAnimPhase: () => number;
  getWindmillSpinPhase: () => number;
  getWaterBowlPos: () => { gx: number; gy: number };
  getActiveParkName: () => string;
  getParkSignBounce: () => number;
  hasDiamondBowl: () => boolean;
  isAnyDogDrinking: () => boolean;
  isFreshBallActive: () => boolean;
  isFreshFrisbeeActive: () => boolean;
  isFreshDuckActive: () => boolean;
  isLiquidWaterTile: (gx: number, gy: number) => boolean;
}

export function createParkDecorRenderer(deps: ParkDecorRendererDeps) {
  const mainCtx = deps.ctx;
  let ctx: CanvasRenderingContext2D = mainCtx;
  const {
    weatherWeights,
    tennisBall,
    frisbee,
    duck,
    getScale,
    getGridSize,
    gridToScreen,
    getCenteredTilePos,
    getWaterBowlPos,
    getActiveParkName,
    hasDiamondBowl,
    isFreshBallActive,
    isFreshFrisbeeActive,
    isFreshDuckActive,
    isLiquidWaterTile
  } = deps;

  interface StaticSpriteCacheEntry {
    canvas: HTMLCanvasElement;
    minX: number;
    minY: number;
    width: number;
    height: number;
  }

  const STATIC_SPRITE_CACHE_LIMIT = 48;
  const staticSpriteCache = new Map<string, StaticSpriteCacheEntry>();

  const clearStaticDecorCache = (): void => {
    staticSpriteCache.clear();
  };

  const getSpriteDpr = (): number => {
    if (typeof window === 'undefined') return 1;
    return Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
  };

  const drawCachedLocalSprite = (
    cacheKey: string,
    anchorX: number,
    anchorY: number,
    scale: number,
    bounds: { minX: number; minY: number; maxX: number; maxY: number },
    renderLocal: () => void
  ): void => {
    if (typeof document === 'undefined' || !Number.isFinite(scale) || scale <= 0.01) {
      mainCtx.save();
      mainCtx.translate(anchorX, anchorY);
      mainCtx.scale(scale, scale);
      renderLocal();
      mainCtx.restore();
      return;
    }

    const dpr = getSpriteDpr();
    const qScale = Math.round(scale * 160);
    const fullKey = `${cacheKey}|s${qScale}|d${Math.round(dpr * 100)}`;
    let entry = staticSpriteCache.get(fullKey);
    if (entry) {
      // Refresh LRU position
      staticSpriteCache.delete(fullKey);
      staticSpriteCache.set(fullKey, entry);
    } else {
      const localW = bounds.maxX - bounds.minX;
      const localH = bounds.maxY - bounds.minY;
      const bakeScale = (qScale / 160) * dpr;
      const pixelW = Math.max(2, Math.ceil(localW * bakeScale));
      const pixelH = Math.max(2, Math.ceil(localH * bakeScale));
      const offCanvas = document.createElement('canvas');
      offCanvas.width = pixelW;
      offCanvas.height = pixelH;
      const offCtx = offCanvas.getContext('2d');
      if (!offCtx) {
        mainCtx.save();
        mainCtx.translate(anchorX, anchorY);
        mainCtx.scale(scale, scale);
        renderLocal();
        mainCtx.restore();
        return;
      }

      offCtx.setTransform(bakeScale, 0, 0, bakeScale, -bounds.minX * bakeScale, -bounds.minY * bakeScale);
      ctx = offCtx;
      try {
        renderLocal();
      } finally {
        ctx = mainCtx;
      }

      entry = {
        canvas: offCanvas,
        minX: bounds.minX,
        minY: bounds.minY,
        width: localW,
        height: localH
      };
      staticSpriteCache.set(fullKey, entry);
      if (staticSpriteCache.size > STATIC_SPRITE_CACHE_LIMIT) {
        const oldestKey = staticSpriteCache.keys().next().value;
        if (oldestKey !== undefined) staticSpriteCache.delete(oldestKey);
      }
    }

    mainCtx.drawImage(
      entry.canvas,
      anchorX + entry.minX * scale,
      anchorY + entry.minY * scale,
      entry.width * scale,
      entry.height * scale
    );
  };

  const createIsoProjector = (extraRotationRad = 0): IsoProjector =>
    createIsoProjectorBase(ctx, deps.getCameraAngle() + extraRotationRad, BASE_TILE_W, BASE_TILE_H);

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

  function drawIsoWallWindow(
    iso: IsoProjector,
    centerU: number,
    centerV: number,
    tanU: number,
    tanV: number,
    normU: number,
    normV: number,
    halfSpan: number,
    centerZ: number,
    halfH: number,
    glowStrength: number,
    opts: {
      frameFill: string;
      frameStroke: string;
      muntinStroke: string;
      withFlowerBox?: boolean;
      boxFill?: string;
      boxStroke?: string;
      haloRadius?: number;
    }
  ): void {
    const faceDot = normU * iso.camU + normV * iso.camV;
    if (faceDot <= 0.14) return;

    const cPt = iso.pt(centerU, centerV, centerZ);
    const haloR = opts.haloRadius ?? 13.5;
    const winHalo = ctx.createRadialGradient(cPt.x, cPt.y, 1, cPt.x, cPt.y, haloR);
    winHalo.addColorStop(0, `rgba(255, 236, 158, ${0.52 * glowStrength * Math.min(1, faceDot)})`);
    winHalo.addColorStop(1, 'rgba(255, 214, 112, 0)');
    ctx.fillStyle = winHalo;
    ctx.beginPath();
    ctx.arc(cPt.x, cPt.y, haloR, 0, Math.PI * 2);
    ctx.fill();

    const framePadU = Math.max(0.022, halfSpan * 0.2);
    const framePadZ = 1.7;
    const wp = (s: number, dz: number, out = 0): IsoVec2 =>
      iso.pt(centerU + tanU * s + normU * out, centerV + tanV * s + normV * out, centerZ + dz);

    // Outer frame
    const fSpan = halfSpan + framePadU;
    const fH = halfH + framePadZ;
    iso.poly(
      [wp(-fSpan, -fH), wp(fSpan, -fH), wp(fSpan, fH), wp(-fSpan, fH)],
      opts.frameFill,
      opts.frameStroke,
      0.95
    );

    // Glowing glass pane
    const paneTop = iso.pt(centerU, centerV, centerZ + halfH);
    const paneBot = iso.pt(centerU, centerV, centerZ - halfH);
    const paneGrad = ctx.createLinearGradient(paneTop.x, paneTop.y, paneBot.x, paneBot.y);
    paneGrad.addColorStop(0, '#fff7c4');
    paneGrad.addColorStop(1, '#f6be4f');
    iso.poly(
      [wp(-halfSpan, -halfH), wp(halfSpan, -halfH), wp(halfSpan, halfH), wp(-halfSpan, halfH)],
      paneGrad
    );

    // Muntin crossbars
    ctx.strokeStyle = opts.muntinStroke;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    const vTop = wp(0, halfH);
    const vBot = wp(0, -halfH);
    ctx.moveTo(vTop.x, vTop.y);
    ctx.lineTo(vBot.x, vBot.y);
    const hL = wp(-halfSpan, 0);
    const hR = wp(halfSpan, 0);
    ctx.moveTo(hL.x, hL.y);
    ctx.lineTo(hR.x, hR.y);
    ctx.stroke();

    if (opts.withFlowerBox) {
      const boxSpan = halfSpan + framePadU * 1.15;
      const boxTopZ = -halfH - framePadZ + 0.5;
      const boxBotZ = boxTopZ - 3.6;
      const out = 0.045;
      const boxFill = opts.boxFill ?? '#7c4820';
      const boxStroke = opts.boxStroke ?? '#4a280e';
      // Front face of flower box
      iso.poly(
        [wp(-boxSpan, boxBotZ, out), wp(boxSpan, boxBotZ, out), wp(boxSpan, boxTopZ, out), wp(-boxSpan, boxTopZ, out)],
        boxFill,
        boxStroke,
        0.8
      );
      // Top soil ledge of flower box
      iso.poly(
        [wp(-boxSpan, boxTopZ, out), wp(boxSpan, boxTopZ, out), wp(boxSpan, boxTopZ, 0), wp(-boxSpan, boxTopZ, 0)],
        '#5a3419',
        boxStroke,
        0.7
      );
      const blooms = ['#ff7675', '#ffeaa7', '#fd79a8', '#55efc4'];
      const count = halfSpan >= 0.08 ? 4 : 3;
      for (let b = 0; b < count; b++) {
        const frac = -0.72 + (b / (count - 1)) * 1.44;
        const bp = wp(boxSpan * frac, boxTopZ + 0.7, out * 0.6);
        ctx.fillStyle = '#2ecc71';
        ctx.beginPath();
        ctx.arc(bp.x, bp.y + 0.4, 1.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = blooms[b % blooms.length];
        ctx.beginPath();
        ctx.arc(bp.x, bp.y - 0.35, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawIsoRoundWindow(
    iso: IsoProjector,
    centerU: number,
    centerV: number,
    tanU: number,
    tanV: number,
    normU: number,
    normV: number,
    radSpan: number,
    centerZ: number,
    radZ: number,
    glowStrength: number,
    opts: {
      frameFill: string;
      frameStroke: string;
      muntinStroke: string;
      haloRadius?: number;
    }
  ): void {
    const faceDot = normU * iso.camU + normV * iso.camV;
    if (faceDot <= 0.14) return;

    const cPt = iso.pt(centerU, centerV, centerZ);
    if (opts.haloRadius && opts.haloRadius > 0) {
      const h = ctx.createRadialGradient(cPt.x, cPt.y, 0.8, cPt.x, cPt.y, opts.haloRadius);
      h.addColorStop(0, `rgba(255, 240, 170, ${0.46 * glowStrength * Math.min(1, faceDot)})`);
      h.addColorStop(1, 'rgba(255, 214, 112, 0)');
      ctx.fillStyle = h;
      ctx.beginPath();
      ctx.arc(cPt.x, cPt.y, opts.haloRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    const sampleRing = (rU: number, rZ: number): IsoVec2[] => {
      const ring: IsoVec2[] = [];
      const steps = 16;
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        ring.push(iso.pt(centerU + tanU * c * rU, centerV + tanV * c * rU, centerZ + s * rZ));
      }
      return ring;
    };

    iso.poly(sampleRing(radSpan * 1.28, radZ * 1.28), opts.frameFill, opts.frameStroke, 0.95);
    iso.poly(sampleRing(radSpan, radZ), '#ffeaa7');

    ctx.strokeStyle = opts.muntinStroke;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    const tPt = iso.pt(centerU, centerV, centerZ + radZ);
    const bPt = iso.pt(centerU, centerV, centerZ - radZ);
    const lPt = iso.pt(centerU - tanU * radSpan, centerV - tanV * radSpan, centerZ);
    const rPt = iso.pt(centerU + tanU * radSpan, centerV + tanV * radSpan, centerZ);
    ctx.moveTo(tPt.x, tPt.y);
    ctx.lineTo(bPt.x, bPt.y);
    ctx.moveTo(lPt.x, lPt.y);
    ctx.lineTo(rPt.x, rPt.y);
    ctx.stroke();
  }

  function drawIsoArchedDoorway(
    iso: IsoProjector,
    wallV: number,
    zBase: number,
    archCenterZ: number,
    outerRadU: number,
    outerRadZ: number,
    innerRadU: number,
    innerRadZ: number,
    glowStrength: number,
    opts: {
      frameFill: string;
      frameStroke?: string;
      cushionFill: string;
      cushionPiping: string;
      innerWarmGlow?: boolean;
    }
  ): void {
    if (iso.camV <= 0.1) return;
    const buildArch = (rU: number, rZ: number): IsoVec2[] => {
      const pts: IsoVec2[] = [iso.pt(-rU, wallV, zBase), iso.pt(rU, wallV, zBase)];
      const segs = 14;
      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * Math.PI;
        pts.push(iso.pt(Math.cos(ang) * rU, wallV, archCenterZ + Math.sin(ang) * rZ));
      }
      return pts;
    };

    iso.poly(buildArch(outerRadU, outerRadZ), opts.frameFill, opts.frameStroke, opts.frameStroke ? 0.95 : 0);
    const innerPts = buildArch(innerRadU, innerRadZ);
    iso.poly(innerPts, '#24140c');

    if (opts.innerWarmGlow) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(innerPts[0].x, innerPts[0].y);
      for (let i = 1; i < innerPts.length; i++) ctx.lineTo(innerPts[i].x, innerPts[i].y);
      ctx.closePath();
      ctx.clip();
      const mid = iso.pt(0, wallV, (zBase + archCenterZ) * 0.52);
      const warm = ctx.createRadialGradient(mid.x, mid.y, 1, mid.x, mid.y, innerRadZ * 1.15);
      warm.addColorStop(0, `rgba(255, 200, 108, ${0.34 * glowStrength})`);
      warm.addColorStop(1, 'rgba(36, 20, 12, 0)');
      ctx.fillStyle = warm;
      ctx.fillRect(mid.x - 24, mid.y - 24, 48, 48);
      ctx.restore();
    }

    // Plush pillow cushion peeking inside the doorway
    const cushPts: IsoVec2[] = [];
    const cRadU = innerRadU * 0.84;
    const cRadZ = Math.max(2.6, innerRadZ * 0.34);
    cushPts.push(iso.pt(-cRadU, wallV, zBase + 0.4));
    cushPts.push(iso.pt(cRadU, wallV, zBase + 0.4));
    for (let i = 0; i <= 10; i++) {
      const ang = (i / 10) * Math.PI;
      cushPts.push(iso.pt(Math.cos(ang) * cRadU, wallV, zBase + 0.6 + Math.sin(ang) * cRadZ));
    }
    iso.poly(cushPts, opts.cushionFill);

    const pipL = iso.pt(-cRadU * 0.56, wallV, zBase + 1.45);
    const pipR = iso.pt(cRadU * 0.56, wallV, zBase + 1.45);
    ctx.strokeStyle = opts.cushionPiping;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(pipL.x, pipL.y);
    ctx.lineTo(pipR.x, pipR.y);
    ctx.stroke();
  }

  function drawIsoBonePlaque(
    iso: IsoProjector,
    wallV: number,
    centerZ: number,
    halfU: number,
    halfZ: number,
    fill: string,
    stroke: string
  ): void {
    if (iso.camV <= 0.16) return;
    const foreshorten = Math.max(0.35, Math.min(1, iso.camV / Math.SQRT2));
    const shaft = [
      iso.pt(-halfU, wallV, centerZ - halfZ),
      iso.pt(halfU, wallV, centerZ - halfZ),
      iso.pt(halfU, wallV, centerZ + halfZ),
      iso.pt(-halfU, wallV, centerZ + halfZ)
    ];
    iso.poly(shaft, fill, stroke, 0.75);
    const knobR = halfZ * 0.88;
    [-halfU, halfU].forEach(uEnd => {
      [-halfZ * 0.72, halfZ * 0.72].forEach(zOff => {
        const kp = iso.pt(uEnd, wallV, centerZ + zOff);
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.ellipse(kp.x, kp.y, knobR * foreshorten, knobR, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    });
  }

  function drawIsoWallLantern(
    iso: IsoProjector,
    u: number,
    v: number,
    z: number,
    glowStrength: number,
    capColor: string,
    bulbColor: string,
    bulbRadius: number,
    haloRadius: number
  ): void {
    const p = iso.pt(u, v, z);
    const halo = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, haloRadius);
    halo.addColorStop(0, `rgba(255, 245, 180, ${0.88 * glowStrength})`);
    halo.addColorStop(1, 'rgba(255, 210, 105, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = capColor;
    ctx.fillRect(p.x - bulbRadius * 0.78, p.y - bulbRadius * 1.8, bulbRadius * 1.56, bulbRadius * 0.7);
    ctx.fillStyle = bulbColor;
    ctx.beginPath();
    ctx.arc(p.x, p.y - bulbRadius * 0.35, bulbRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  const CHRISTMAS_LIGHT_COLORS = [
    { core: '#ff5252', glow: '255, 82, 82' },
    { core: '#ffd93d', glow: '255, 217, 61' },
    { core: '#2ecc71', glow: '46, 204, 113' },
    { core: '#48dbfb', glow: '72, 219, 251' },
    { core: '#ff9f43', glow: '255, 159, 67' }
  ];

  function drawIsoChristmasLightStrand(
    iso: ReturnType<typeof createIsoProjector>,
    u0: number,
    v0: number,
    z0: number,
    u1: number,
    v1: number,
    z1: number,
    bulbCount: number,
    sagZ: number,
    phaseOffset: number,
    glowStrength: number,
    bulbRadius = 1.65
  ): void {
    const segs = Math.max(8, bulbCount * 2);
    ctx.strokeStyle = 'rgba(20, 56, 38, 0.88)';
    ctx.lineWidth = 1.05;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const u = u0 + (u1 - u0) * t;
      const v = v0 + (v1 - v0) * t;
      const z = z0 + (z1 - z0) * t - Math.sin(t * Math.PI) * sagZ;
      const pt = iso.pt(u, v, z);
      if (s === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    const haloBoost = 0.36 + glowStrength * 0.64;
    for (let i = 0; i < bulbCount; i++) {
      const t = bulbCount === 1 ? 0.5 : (i + 0.5) / bulbCount;
      const u = u0 + (u1 - u0) * t;
      const v = v0 + (v1 - v0) * t;
      const z = z0 + (z1 - z0) * t - Math.sin(t * Math.PI) * sagZ;
      const pt = iso.pt(u, v, z);
      const pal = CHRISTMAS_LIGHT_COLORS[(i + Math.round(phaseOffset)) % CHRISTMAS_LIGHT_COLORS.length];
      const twinkle = 0.72 + 0.28 * Math.sin(deps.getFountainAnimPhase() * 0.95 + i * 1.25 + phaseOffset);
      const haloR = (4.8 + glowStrength * 3.8) * twinkle;

      const halo = ctx.createRadialGradient(pt.x, pt.y + 1.0, 0.3, pt.x, pt.y + 1.0, haloR);
      halo.addColorStop(0, `rgba(${pal.glow}, ${(0.72 * haloBoost * twinkle).toFixed(3)})`);
      halo.addColorStop(0.55, `rgba(${pal.glow}, ${(0.26 * haloBoost * twinkle).toFixed(3)})`);
      halo.addColorStop(1, `rgba(${pal.glow}, 0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y + 1.0, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Tiny dark socket cap
      ctx.fillStyle = '#1b4332';
      ctx.fillRect(pt.x - 0.75, pt.y - 0.4, 1.5, 1.15);

      // Vibrant festive bulb
      ctx.fillStyle = pal.core;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y + 1.35, bulbRadius * 0.82, bulbRadius * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bright twinkle glint
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 + 0.4 * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pt.x - bulbRadius * 0.22, pt.y + 0.95, bulbRadius * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawDoghouse(
    gx: number = DOGHOUSE_TILE.gx,
    gy: number = DOGHOUSE_TILE.gy,
    rotation?: DecorRotation
  ): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const rot = normalizeDecorRotation(rotation);
    const glowStrength = Math.min(1, 0.28 + weatherWeights.twilight * 0.9 + weatherWeights.aurora * 0.92 + weatherWeights.rain * 0.45 + weatherWeights.heavyRain * 0.75 + weatherWeights.snow * 0.38);
    const stateView = deps.getState();
    const lightsActive = Boolean(stateView.doghouseChristmasLightsUnlocked && stateView.doghouseChristmasLightsOn);

    const drawDoghouseLocal = (): void => {
      const iso = createIsoProjector(rot * (Math.PI / 4));

    // 1. Grounded soft isometric shadow following the rotated cabin footprint
    const shadowPts = [
      iso.pt(-0.44, 0.48, -0.8),
      iso.pt(0.46, 0.48, -0.8),
      iso.pt(0.46, -0.42, -0.8),
      iso.pt(-0.44, -0.42, -0.8)
    ];
    iso.poly(shadowPts, 'rgba(0, 0, 0, 0.28)');

    // Warm cozy lantern spill onto the front grass right in front of the doorway
    const spillCenter = iso.pt(0, 0.56, 0);
    const lanternGrad = ctx.createRadialGradient(spillCenter.x, spillCenter.y, 1.5, spillCenter.x, spillCenter.y, 26);
    lanternGrad.addColorStop(0, `rgba(255, 232, 152, ${0.44 * glowStrength})`);
    lanternGrad.addColorStop(0.55, `rgba(255, 206, 110, ${0.16 * glowStrength})`);
    lanternGrad.addColorStop(1, 'rgba(255, 234, 167, 0)');
    ctx.fillStyle = lanternGrad;
    ctx.beginPath();
    ctx.ellipse(spillCenter.x, spillCenter.y, 26, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. True 3D wooden porch base deck
    const porchU = 0.36;
    const porchVBack = -0.35;
    const porchVFront = 0.41;
    const porchH = 3.8;
    iso.drawBox(-porchU, porchU, porchVBack, porchVFront, 0, porchH, {
      sideFill: '#6c3e1b',
      topFill: '#875024',
      stroke: '#47270f',
      lineWidth: 1.0,
      maxShade: 0.22
    });
    // Subtle porch deck plank lines
    ctx.strokeStyle = 'rgba(64, 34, 12, 0.35)';
    ctx.lineWidth = 0.7;
    for (let pv = porchVBack + 0.14; pv < porchVFront - 0.05; pv += 0.14) {
      const a = iso.pt(-porchU + 0.02, pv, porchH);
      const b = iso.pt(porchU - 0.02, pv, porchH);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // 3. Main 3D Cedar Cabin Walls + Gables
    const hu = 0.30;
    const hv = 0.31;
    const zBase = porchH;
    const zWall = 26.5;
    const zRidge = 44.5;
    const roofOverU = 0.39;
    const roofOverVBack = -0.39;
    const roofOverVFront = 0.42;
    const roofSlope = (zRidge - zWall) / hu;
    const zEave = zRidge - roofSlope * roofOverU;

    const drawClapboard = (uA: number, vA: number, uB: number, vB: number, zStart: number, zEnd: number): void => {
      ctx.strokeStyle = 'rgba(62, 32, 10, 0.42)';
      ctx.lineWidth = 0.85;
      for (let z = zStart + 4.4; z < zEnd - 1.2; z += 4.4) {
        const p1 = iso.pt(uA, vA, z);
        const p2 = iso.pt(uB, vB, z);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    };

    const drawCornerPosts = (uA: number, vA: number, uB: number, vB: number): void => {
      const du = uB - uA;
      const dv = vB - vA;
      const frac = 0.085;
      const post1 = [
        iso.pt(uA, vA, zBase),
        iso.pt(uA + du * frac, vA + dv * frac, zBase),
        iso.pt(uA + du * frac, vA + dv * frac, zWall),
        iso.pt(uA, vA, zWall)
      ];
      const post2 = [
        iso.pt(uB - du * frac, vB - dv * frac, zBase),
        iso.pt(uB, vB, zBase),
        iso.pt(uB, vB, zWall),
        iso.pt(uB - du * frac, vB - dv * frac, zWall)
      ];
      iso.poly(post1, '#f2e5d0');
      iso.poly(post2, '#f2e5d0');
    };

    // Side walls (+u Right, -u Left)
    const rightWall = [
      iso.pt(hu, hv, zBase),
      iso.pt(hu, -hv, zBase),
      iso.pt(hu, -hv, zWall),
      iso.pt(hu, hv, zWall)
    ];
    if (iso.isVisible(rightWall)) {
      iso.drawShadedPoly(rightWall, '#985a27', 1, 0, '#532c10', 1.05, 0.22);
      drawClapboard(hu, hv, hu, -hv, zBase, zWall);
      drawCornerPosts(hu, hv, hu, -hv);
      drawIsoWallWindow(iso, hu, 0, 0, -1, 1, 0, 0.095, 15.8, 4.4, glowStrength, {
        frameFill: '#f5ead6',
        frameStroke: '#532c10',
        muntinStroke: '#734018',
        withFlowerBox: true,
        boxFill: '#7c4820',
        boxStroke: '#47270f',
        haloRadius: 11.5
      });
    }

    const leftWall = [
      iso.pt(-hu, -hv, zBase),
      iso.pt(-hu, hv, zBase),
      iso.pt(-hu, hv, zWall),
      iso.pt(-hu, -hv, zWall)
    ];
    if (iso.isVisible(leftWall)) {
      iso.drawShadedPoly(leftWall, '#985a27', -1, 0, '#532c10', 1.05, 0.22);
      drawClapboard(-hu, -hv, -hu, hv, zBase, zWall);
      drawCornerPosts(-hu, -hv, -hu, hv);
      drawIsoWallWindow(iso, -hu, 0, 0, 1, -1, 0, 0.095, 15.8, 4.4, glowStrength, {
        frameFill: '#f5ead6',
        frameStroke: '#532c10',
        muntinStroke: '#734018',
        withFlowerBox: true,
        boxFill: '#7c4820',
        boxStroke: '#47270f',
        haloRadius: 11.5
      });
    }

    // Back wall + Back Gable (-v)
    const backWall = [
      iso.pt(hu, -hv, zBase),
      iso.pt(-hu, -hv, zBase),
      iso.pt(-hu, -hv, zWall),
      iso.pt(hu, -hv, zWall)
    ];
    if (iso.isVisible(backWall)) {
      iso.drawShadedPoly(backWall, '#8d5121', 0, -1, '#4e2c11', 1.05, 0.22);
      drawClapboard(hu, -hv, -hu, -hv, zBase, zWall);
      drawCornerPosts(hu, -hv, -hu, -hv);
      const backGable = [
        iso.pt(hu, -hv, zWall - 0.3),
        iso.pt(-hu, -hv, zWall - 0.3),
        iso.pt(0, -hv, zRidge)
      ];
      iso.drawShadedPoly(backGable, '#834a1e', 0, -1, '#4e2c11', 0.9, 0.22);
      drawIsoRoundWindow(iso, 0, -hv, -1, 0, 0, -1, 0.075, 22.0, 4.4, glowStrength, {
        frameFill: '#f2e5d0',
        frameStroke: '#4e2c11',
        muntinStroke: '#6c3e1b',
        haloRadius: 10.5
      });
    }

    // Front wall + Front Gable (+v)
    const frontWall = [
      iso.pt(-hu, hv, zBase),
      iso.pt(hu, hv, zBase),
      iso.pt(hu, hv, zWall),
      iso.pt(-hu, hv, zWall)
    ];
    const showFront = iso.isVisible(frontWall);
    if (showFront) {
      iso.drawShadedPoly(frontWall, '#a2612b', 0, 1, '#532c10', 1.05, 0.2);
      drawClapboard(-hu, hv, hu, hv, zBase, zWall);
      drawCornerPosts(-hu, hv, hu, hv);
      const frontGable = [
        iso.pt(-hu, hv, zWall - 0.3),
        iso.pt(hu, hv, zWall - 0.3),
        iso.pt(0, hv, zRidge)
      ];
      iso.drawShadedPoly(frontGable, '#945624', 0, 1, '#532c10', 0.9, 0.2);

      // Arched doorway + dark cozy interior + red cushion
      drawIsoArchedDoorway(iso, hv, zBase, 14.5, 0.165, 9.8, 0.135, 8.1, glowStrength, {
        frameFill: '#f5ead6',
        cushionFill: '#c0392b',
        cushionPiping: '#f5cd79',
        innerWarmGlow: true
      });

      // Miniature bone nameplate mounted cleanly on the front gable
      drawIsoBonePlaque(iso, hv, 30.8, 0.088, 1.85, '#fff5dc', '#6c3e1b');
    }

    // Hanging porch lantern right of the doorway when front wall is visible
    if (iso.camV > 0.08) {
      drawIsoWallLantern(iso, 0.22, hv + 0.035, 18.2, glowStrength, '#2d3436', '#ffeaa7', 1.9, 8.5);
    }

    // 4. True 3D Pitched Slate-Blue Shingled Roof (sorted far slope -> near slope)
    const fasciaDrop = 2.4;
    const drawDoghouseRoofSlope = (side: 'left' | 'right'): void => {
      const isRight = side === 'right';
      const eaveU = isRight ? roofOverU : -roofOverU;
      const pts = isRight
        ? [
            iso.pt(eaveU, roofOverVFront, zEave),
            iso.pt(eaveU, roofOverVBack, zEave),
            iso.pt(0, roofOverVBack, zRidge),
            iso.pt(0, roofOverVFront, zRidge)
          ]
        : [
            iso.pt(eaveU, roofOverVBack, zEave),
            iso.pt(eaveU, roofOverVFront, zEave),
            iso.pt(0, roofOverVFront, zRidge),
            iso.pt(0, roofOverVBack, zRidge)
          ];
      if (!iso.isVisible(pts)) return;

      // Side eave fascia thickness
      const fasciaPts = isRight
        ? [
            iso.pt(eaveU, roofOverVFront, zEave - fasciaDrop),
            iso.pt(eaveU, roofOverVBack, zEave - fasciaDrop),
            iso.pt(eaveU, roofOverVBack, zEave),
            iso.pt(eaveU, roofOverVFront, zEave)
          ]
        : [
            iso.pt(eaveU, roofOverVBack, zEave - fasciaDrop),
            iso.pt(eaveU, roofOverVFront, zEave - fasciaDrop),
            iso.pt(eaveU, roofOverVFront, zEave),
            iso.pt(eaveU, roofOverVBack, zEave)
          ];
      if (iso.isVisible(fasciaPts)) {
        iso.drawShadedPoly(fasciaPts, '#284a68', isRight ? 1 : -1, 0, '#1b354c', 0.9, 0.22);
      }

      const topPt = iso.pt(0, 0, zRidge);
      const botPt = iso.pt(eaveU, 0, zEave);
      const roofGrad = ctx.createLinearGradient(topPt.x, topPt.y, botPt.x, botPt.y);
      roofGrad.addColorStop(0, '#5a90be');
      roofGrad.addColorStop(0.55, '#3d709c');
      roofGrad.addColorStop(1, '#2b5274');
      iso.drawShadedPoly(pts, roofGrad, isRight ? 1 : -1, 0, '#1e3a52', 1.15, 0.24);

      // 3D shingle rows running parallel to the ridge
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 0.85;
      for (let r = 1; r <= 3; r++) {
        const t = r / 4;
        const ru = eaveU * t;
        const rz = zRidge + (zEave - zRidge) * t;
        const a = iso.pt(ru, roofOverVBack + 0.03, rz);
        const b = iso.pt(ru, roofOverVFront - 0.03, rz);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Accumulating & melting roof snow blanket
      if (deps.getSnowGroundCover() > 0.005) {
        const reach = 0.48 + 0.47 * Math.pow(deps.getSnowGroundCover(), 0.72);
        const snowEaveU = eaveU * reach;
        const snowEaveZ = zRidge + (zEave - zRidge) * reach + 0.6;
        const snowPts = isRight
          ? [
              iso.pt(snowEaveU, roofOverVFront - 0.015, snowEaveZ),
              iso.pt(snowEaveU, roofOverVBack + 0.015, snowEaveZ),
              iso.pt(0, roofOverVBack + 0.015, zRidge + 0.7),
              iso.pt(0, roofOverVFront - 0.015, zRidge + 0.7)
            ]
          : [
              iso.pt(snowEaveU, roofOverVBack + 0.015, snowEaveZ),
              iso.pt(snowEaveU, roofOverVFront - 0.015, snowEaveZ),
              iso.pt(0, roofOverVFront - 0.015, zRidge + 0.7),
              iso.pt(0, roofOverVBack + 0.015, zRidge + 0.7)
            ];
        const sTop = iso.pt(0, 0, zRidge + 0.7);
        const sBot = iso.pt(snowEaveU, 0, snowEaveZ);
        const sGrad = ctx.createLinearGradient(sTop.x, sTop.y, sBot.x, sBot.y);
        sGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * deps.getSnowGroundCover()).toFixed(3)})`);
        sGrad.addColorStop(1, `rgba(218, 236, 250, ${(0.90 * deps.getSnowGroundCover()).toFixed(3)})`);
        iso.drawShadedPoly(snowPts, sGrad, isRight ? 1 : -1, 0, `rgba(196, 222, 244, ${(0.55 * deps.getSnowGroundCover()).toFixed(3)})`, 0.85, 0.14);
      }
    };

    const farRoof: 'left' | 'right' = iso.camU >= 0 ? 'left' : 'right';
    const nearRoof: 'left' | 'right' = iso.camU >= 0 ? 'right' : 'left';
    drawDoghouseRoofSlope(farRoof);
    drawDoghouseRoofSlope(nearRoof);

    // Cream bargeboard trim along the visible front or back gable roof overhang
    const drawGableBargeboard = (vEdge: number): void => {
      const pL = iso.pt(-roofOverU, vEdge, zEave);
      const pMid = iso.pt(0, vEdge, zRidge);
      const pR = iso.pt(roofOverU, vEdge, zEave);
      ctx.strokeStyle = '#1e3a52';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y + 0.8);
      ctx.lineTo(pMid.x, pMid.y + 0.8);
      ctx.lineTo(pR.x, pR.y + 0.8);
      ctx.stroke();
      ctx.strokeStyle = '#f5ead6';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y + 0.6);
      ctx.lineTo(pMid.x, pMid.y + 0.6);
      ctx.lineTo(pR.x, pR.y + 0.6);
      ctx.stroke();
    };
    if (iso.camV >= 0) {
      drawGableBargeboard(roofOverVFront);
    } else {
      drawGableBargeboard(roofOverVBack);
    }

    // Cream ridge cap beam along roof spine
    const rBack = iso.pt(0, roofOverVBack, zRidge + 0.4);
    const rFront = iso.pt(0, roofOverVFront, zRidge + 0.4);
    ctx.strokeStyle = '#1e3a52';
    ctx.lineWidth = 3.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rBack.x, rBack.y);
    ctx.lineTo(rFront.x, rFront.y);
    ctx.stroke();
    ctx.strokeStyle = '#eef4f8';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(rBack.x, rBack.y);
    ctx.lineTo(rFront.x, rFront.y);
    ctx.stroke();

    if (deps.getSnowGroundCover() > 0.005) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.95 * deps.getSnowGroundCover()).toFixed(3)})`;
      ctx.lineWidth = 2.6 + 1.6 * Math.pow(deps.getSnowGroundCover(), 0.72);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rBack.x, rBack.y - 0.8);
      ctx.lineTo(rFront.x, rFront.y - 0.8);
      ctx.stroke();
    }

    if (deps.getState().doghouseChristmasLightsUnlocked && deps.getState().doghouseChristmasLightsOn) {
      const vGable = iso.camV >= 0 ? roofOverVFront + 0.01 : roofOverVBack - 0.01;
      const nearSideU = iso.camU >= 0 ? roofOverU + 0.01 : -roofOverU - 0.01;
      // Drape festive bulbs along the visible near eave
      drawIsoChristmasLightStrand(
        iso,
        nearSideU,
        roofOverVBack + 0.04,
        zEave - fasciaDrop * 0.65,
        nearSideU,
        roofOverVFront - 0.04,
        zEave - fasciaDrop * 0.65,
        5,
        1.1,
        0,
        glowStrength,
        1.55
      );
      // Drape festive bulbs along both slopes of the visible gable bargeboard
      drawIsoChristmasLightStrand(
        iso,
        -roofOverU + 0.02,
        vGable,
        zEave - 0.6,
        0,
        vGable,
        zRidge - 0.7,
        4,
        0.9,
        2,
        glowStrength,
        1.65
      );
      drawIsoChristmasLightStrand(
        iso,
        0,
        vGable,
        zRidge - 0.7,
        roofOverU - 0.02,
        vGable,
        zEave - 0.6,
        4,
        0.9,
        4,
        glowStrength,
        1.65
      );
      // Cozy horizontal doorway garland when facing the front entrance
      if (iso.camV > 0.08) {
        drawIsoChristmasLightStrand(
          iso,
          -hu + 0.04,
          hv + 0.02,
          zWall - 1.5,
          hu - 0.04,
          hv + 0.02,
          zWall - 1.5,
          4,
          1.35,
          1,
          glowStrength,
          1.45
        );
      }
    }
    };

    if (!lightsActive) {
      const snowStep = Math.round(deps.getSnowGroundCover() * 40);
      const glowStep = Math.round(glowStrength * 20);
      const angleStep = Math.round(((deps.getCameraAngle() % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 180 / Math.PI);
      drawCachedLocalSprite(
        `doghouse|r${rot}|a${angleStep}|sn${snowStep}|g${glowStep}`,
        pos.x,
        pos.y,
        scale,
        { minX: -54, minY: -66, maxX: 54, maxY: 36 },
        drawDoghouseLocal
      );
      return;
    }

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);
    drawDoghouseLocal();
    ctx.restore();
  }

  function drawGrandDoghouseManor(
    gx: number = GRAND_DOGHOUSE_ANCHOR.gx,
    gy: number = GRAND_DOGHOUSE_ANCHOR.gy,
    rotation?: DecorRotation
  ): void {
    const pos = gridToScreen(gx + 1.0, gy + 1.0);
    const scale = getScale();
    const glowStrength = Math.min(1, 0.34 + weatherWeights.twilight * 0.9 + weatherWeights.aurora * 0.92 + weatherWeights.rain * 0.45 + weatherWeights.heavyRain * 0.75 + weatherWeights.snow * 0.38);
    const palette = MANOR_COLOR_PALETTES[deps.getState().manorColor || 'classic'] || MANOR_COLOR_PALETTES.classic;
    const iso = createIsoProjector(normalizeDecorRotation(rotation) * (Math.PI / 4));

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    // 1. Grand isometric ground shadow spanning the rotated 2x2 footprint
    const shadowPts = [
      iso.pt(-0.82, 0.78, -1.0),
      iso.pt(0.82, 0.78, -1.0),
      iso.pt(0.82, -0.66, -1.0),
      iso.pt(-0.82, -0.66, -1.0)
    ];
    iso.poly(shadowPts, 'rgba(0, 0, 0, 0.32)');

    // Warm golden ambient spill onto the front lawn
    const lawnGlowPos = iso.pt(0, 0.94, 0);
    const porchGlow = ctx.createRadialGradient(lawnGlowPos.x, lawnGlowPos.y, 3, lawnGlowPos.x, lawnGlowPos.y, 46);
    porchGlow.addColorStop(0, `rgba(255, 232, 152, ${0.42 * glowStrength})`);
    porchGlow.addColorStop(0.55, `rgba(255, 206, 110, ${0.15 * glowStrength})`);
    porchGlow.addColorStop(1, 'rgba(255, 234, 167, 0)');
    ctx.fillStyle = porchGlow;
    ctx.beginPath();
    ctx.ellipse(lawnGlowPos.x, lawnGlowPos.y, 46, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Helper for the 2-tier grand front porch steps (depth-sorted relative to veranda)
    const drawFrontSteps = (): void => {
      // Bottom step (outer)
      iso.drawBox(-0.26, 0.26, 0.68, 0.85, 0, 2.8, {
        sideFill: palette.porchFill,
        topFill: palette.stepBottomFill,
        stroke: palette.porchStroke,
        lineWidth: 0.95,
        maxShade: 0.2
      });
      // Top step (inner)
      iso.drawBox(-0.22, 0.22, 0.64, 0.76, 2.8, 5.6, {
        sideFill: palette.porchFill,
        topFill: palette.stepTopFill,
        stroke: palette.porchStroke,
        lineWidth: 0.95,
        maxShade: 0.2
      });
    };

    // If viewing from behind, steps sit behind the veranda so draw them first
    if (iso.camV < 0) {
      drawFrontSteps();
    }

    // 2. Flagstone foundation & upper wooden wrap-around veranda deck
    iso.drawBox(-0.74, 0.74, -0.60, 0.68, 0, 4.4, {
      sideFill: palette.foundationFill,
      topFill: palette.foundationFill,
      stroke: palette.foundationStroke,
      lineWidth: 1.15,
      maxShade: 0.22
    });
    const zDeck = 8.0;
    iso.drawBox(-0.71, 0.71, -0.57, 0.64, 4.4, zDeck, {
      sideFill: palette.porchFill,
      topFill: palette.stepTopFill,
      stroke: palette.porchStroke,
      lineWidth: 1.05,
      maxShade: 0.2
    });
    // Veranda deck planks
    ctx.strokeStyle = 'rgba(42, 22, 10, 0.26)';
    ctx.lineWidth = 0.7;
    for (let pv = -0.46; pv <= 0.54; pv += 0.16) {
      const a = iso.pt(-0.69, pv, zDeck);
      const b = iso.pt(0.69, pv, zDeck);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    if (iso.camV >= 0) {
      drawFrontSteps();
    }

    // Shared architectural constants for cleanly separated 3D volumes
    const wingOuterU = 0.66;
    const pavHalfU = 0.30;
    const wallHalfV = 0.46;
    const zWingWall = 33.5;
    const zWingEave = 31.5;
    const zWingRidge = 44.5;
    const wingRoofOuterU = 0.74;
    const wingRoofHalfV = 0.54;

    const zPavWall = 49.0;
    const zPavRidge = 72.0;
    const pavRoofOverU = 0.36;
    const pavRoofHalfV = 0.56;
    const pavSlope = (zPavRidge - zPavWall) / pavHalfU;
    const zPavEave = zPavRidge - pavSlope * pavRoofOverU; // ~44.4 (sits cleanly above wing ridge!)

    const drawWallSiding = (
      uA: number,
      vA: number,
      uB: number,
      vB: number,
      zStart: number,
      zEnd: number,
      showWainscot = true
    ): void => {
      ctx.strokeStyle = palette.clapboardStroke;
      ctx.lineWidth = 0.8;
      for (let z = zStart + 4.8; z < zEnd - 1.5; z += 4.8) {
        const p1 = iso.pt(uA, vA, z);
        const p2 = iso.pt(uB, vB, z);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      if (showWainscot) {
        const wPoly = [
          iso.pt(uA, vA, zStart + 0.6),
          iso.pt(uB, vB, zStart + 0.6),
          iso.pt(uB, vB, zStart + 3.2),
          iso.pt(uA, vA, zStart + 3.2)
        ];
        iso.poly(wPoly, palette.trimWainscot);
      }
    };

    const drawPillarStrip = (uA: number, vA: number, uB: number, vB: number, zStart: number, zEnd: number, frac: number, fill: string): void => {
      const du = uB - uA;
      const dv = vB - vA;
      iso.poly(
        [
          iso.pt(uA, vA, zStart),
          iso.pt(uA + du * frac, vA + dv * frac, zStart),
          iso.pt(uA + du * frac, vA + dv * frac, zEnd),
          iso.pt(uA, vA, zEnd)
        ],
        fill
      );
    };

    // Brick chimney + animated rising smoke wisps (positioned on the Left Wing roof!)
    const drawChimney = (): void => {
      const cU0 = -0.59;
      const cU1 = -0.47;
      const cV0 = -0.19;
      const cV1 = -0.06;
      const cZ0 = 38.0;
      const cZ1 = 65.5;
      iso.drawBox(cU0, cU1, cV0, cV1, cZ0, cZ1, {
        sideFill: palette.chimneyFill,
        topFill: palette.chimneyStroke,
        stroke: palette.chimneyStroke,
        lineWidth: 1.0,
        maxShade: 0.22
      });

      // Brick mortar lines on visible chimney faces
      ctx.strokeStyle = 'rgba(245, 224, 205, 0.32)';
      ctx.lineWidth = 0.75;
      const drawMortar = (uA: number, vA: number, uB: number, vB: number): void => {
        for (let mz = 47; mz <= 62; mz += 5) {
          const p1 = iso.pt(uA, vA, mz);
          const p2 = iso.pt(uB, vB, mz);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      };
      if (iso.camV > 0) drawMortar(cU0, cV1, cU1, cV1);
      else drawMortar(cU1, cV0, cU0, cV0);
      if (iso.camU > 0) drawMortar(cU1, cV1, cU1, cV0);
      else drawMortar(cU0, cV0, cU0, cV1);

      // Overhanging stone chimney cap
      iso.drawBox(cU0 - 0.025, cU1 + 0.025, cV0 - 0.025, cV1 + 0.025, cZ1, cZ1 + 3.0, {
        sideFill: palette.chimneyCapFill,
        topFill: palette.chimneyCapFill,
        stroke: palette.chimneyStroke,
        lineWidth: 0.95,
        maxShade: 0.16
      });

      // Gentle rising chimney smoke wisps anchored at the true 3D chimney flue top
      const flueTop = iso.pt((cU0 + cU1) * 0.5, (cV0 + cV1) * 0.5, cZ1 + 3.5);
      for (let i = 0; i < 3; i++) {
        const cyc = (deps.getFountainAnimPhase() * 0.24 + i / 3) % 1;
        const sx = flueTop.x + Math.sin(cyc * Math.PI * 2 + i) * 4.2 + cyc * 4.8;
        const sy = flueTop.y - 3 - cyc * 23;
        const sr = 2.5 + cyc * 4.0;
        const sa = (1 - cyc) * 0.35;
        ctx.fillStyle = `rgba(235, 242, 250, ${sa})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Wing drawer (Left or Right wing: walls + windows + hipped wing roof)
    const drawManorWing = (side: 'left' | 'right'): void => {
      const isRight = side === 'right';
      const u0 = isRight ? pavHalfU : -wingOuterU;
      const u1 = isRight ? wingOuterU : -pavHalfU;
      const winCenterU = isRight ? (pavHalfU + wingOuterU) * 0.5 : -(pavHalfU + wingOuterU) * 0.5;

      // Front wall of wing (+v)
      const wFront = [
        iso.pt(u0, wallHalfV, zDeck),
        iso.pt(u1, wallHalfV, zDeck),
        iso.pt(u1, wallHalfV, zWingWall),
        iso.pt(u0, wallHalfV, zWingWall)
      ];
      if (iso.isVisible(wFront)) {
        iso.drawShadedPoly(wFront, palette.wingFront[1], 0, 1, palette.wallStroke, 1.05, 0.18);
        drawWallSiding(u0, wallHalfV, u1, wallHalfV, zDeck, zWingWall);
        if (isRight) {
          drawPillarStrip(u1, wallHalfV, u0, wallHalfV, zDeck, zWingWall, 0.12, palette.trimFill);
        } else {
          drawPillarStrip(u0, wallHalfV, u1, wallHalfV, zDeck, zWingWall, 0.12, palette.trimFill);
        }
        drawIsoWallWindow(iso, winCenterU, wallHalfV, 1, 0, 0, 1, 0.095, 21.2, 5.2, glowStrength, {
          frameFill: palette.doorFrameFill,
          frameStroke: palette.trimStroke,
          muntinStroke: palette.muntinStroke,
          withFlowerBox: true,
          boxFill: palette.porchFill,
          boxStroke: palette.porchStroke,
          haloRadius: 13.5
        });
      }

      // Back wall of wing (-v)
      const wBack = [
        iso.pt(u1, -wallHalfV, zDeck),
        iso.pt(u0, -wallHalfV, zDeck),
        iso.pt(u0, -wallHalfV, zWingWall),
        iso.pt(u1, -wallHalfV, zWingWall)
      ];
      if (iso.isVisible(wBack)) {
        iso.drawShadedPoly(wBack, palette.wingBack[1], 0, -1, palette.wallStroke, 1.05, 0.18);
        drawWallSiding(u1, -wallHalfV, u0, -wallHalfV, zDeck, zWingWall);
        if (isRight) {
          drawPillarStrip(u1, -wallHalfV, u0, -wallHalfV, zDeck, zWingWall, 0.12, palette.trimFill);
        } else {
          drawPillarStrip(u0, -wallHalfV, u1, -wallHalfV, zDeck, zWingWall, 0.12, palette.trimFill);
        }
        drawIsoWallWindow(iso, winCenterU, -wallHalfV, -1, 0, 0, -1, 0.095, 21.2, 5.2, glowStrength, {
          frameFill: palette.doorFrameFill,
          frameStroke: palette.trimStroke,
          muntinStroke: palette.muntinStroke,
          withFlowerBox: false,
          haloRadius: 13
        });
      }

      // Outer end wall of wing (+u for right wing, -u for left wing)
      const outerU = isRight ? wingOuterU : -wingOuterU;
      const wOuter = isRight
        ? [
            iso.pt(outerU, wallHalfV, zDeck),
            iso.pt(outerU, -wallHalfV, zDeck),
            iso.pt(outerU, -wallHalfV, zWingWall),
            iso.pt(outerU, wallHalfV, zWingWall)
          ]
        : [
            iso.pt(outerU, -wallHalfV, zDeck),
            iso.pt(outerU, wallHalfV, zDeck),
            iso.pt(outerU, wallHalfV, zWingWall),
            iso.pt(outerU, -wallHalfV, zWingWall)
          ];
      if (iso.isVisible(wOuter)) {
        iso.drawShadedPoly(wOuter, palette.wingFront[1], isRight ? 1 : -1, 0, palette.wallStroke, 1.05, 0.2);
        if (isRight) {
          drawWallSiding(outerU, wallHalfV, outerU, -wallHalfV, zDeck, zWingWall);
          drawPillarStrip(outerU, wallHalfV, outerU, -wallHalfV, zDeck, zWingWall, 0.08, palette.trimFill);
          drawPillarStrip(outerU, -wallHalfV, outerU, wallHalfV, zDeck, zWingWall, 0.08, palette.trimFill);
        } else {
          drawWallSiding(outerU, -wallHalfV, outerU, wallHalfV, zDeck, zWingWall);
          drawPillarStrip(outerU, -wallHalfV, outerU, wallHalfV, zDeck, zWingWall, 0.08, palette.trimFill);
          drawPillarStrip(outerU, wallHalfV, outerU, -wallHalfV, zDeck, zWingWall, 0.08, palette.trimFill);
        }
        // Rich manor side-elevation double window with flower box!
        drawIsoWallWindow(
          iso,
          outerU,
          0,
          0,
          isRight ? -1 : 1,
          isRight ? 1 : -1,
          0,
          0.145,
          21.4,
          5.6,
          glowStrength,
          {
            frameFill: palette.doorFrameFill,
            frameStroke: palette.trimStroke,
            muntinStroke: palette.muntinStroke,
            withFlowerBox: true,
            boxFill: palette.porchFill,
            boxStroke: palette.porchStroke,
            haloRadius: 14.5
          }
        );
      }

      // Hipped Wing Roof (3 visible-capable exterior faces: front slope, back slope, outer hip triangle)
      const rOuterU = isRight ? wingRoofOuterU : -wingRoofOuterU;
      const rInnerU = isRight ? pavHalfU - 0.02 : -pavHalfU + 0.02;
      const rHipU = isRight ? 0.44 : -0.44;

      const wingRoofFaces: Array<{
        pts: IsoVec2[];
        nu: number;
        nv: number;
        d: number;
        shingle?: { uA0: number; vA0: number; uB0: number; vB0: number; uA1: number; vA1: number; uB1: number; vB1: number };
      }> = [];

      // Front roof slope (+v)
      const fPts = isRight
        ? [
            iso.pt(rInnerU, wingRoofHalfV, zWingEave),
            iso.pt(rOuterU, wingRoofHalfV, zWingEave),
            iso.pt(rHipU, 0, zWingRidge),
            iso.pt(rInnerU, 0, zWingRidge)
          ]
        : [
            iso.pt(rOuterU, wingRoofHalfV, zWingEave),
            iso.pt(rInnerU, wingRoofHalfV, zWingEave),
            iso.pt(rInnerU, 0, zWingRidge),
            iso.pt(rHipU, 0, zWingRidge)
          ];
      wingRoofFaces.push({
        pts: fPts,
        nu: 0,
        nv: 1,
        d: iso.depth((rInnerU + rOuterU) * 0.5, wingRoofHalfV * 0.5),
        shingle: {
          uA0: isRight ? rInnerU : rOuterU,
          vA0: wingRoofHalfV,
          uB0: isRight ? rOuterU : rInnerU,
          vB0: wingRoofHalfV,
          uA1: isRight ? rInnerU : rHipU,
          vA1: 0,
          uB1: isRight ? rHipU : rInnerU,
          vB1: 0
        }
      });

      // Back roof slope (-v)
      const bPts = isRight
        ? [
            iso.pt(rOuterU, -wingRoofHalfV, zWingEave),
            iso.pt(rInnerU, -wingRoofHalfV, zWingEave),
            iso.pt(rInnerU, 0, zWingRidge),
            iso.pt(rHipU, 0, zWingRidge)
          ]
        : [
            iso.pt(rInnerU, -wingRoofHalfV, zWingEave),
            iso.pt(rOuterU, -wingRoofHalfV, zWingEave),
            iso.pt(rHipU, 0, zWingRidge),
            iso.pt(rInnerU, 0, zWingRidge)
          ];
      wingRoofFaces.push({
        pts: bPts,
        nu: 0,
        nv: -1,
        d: iso.depth((rInnerU + rOuterU) * 0.5, -wingRoofHalfV * 0.5),
        shingle: {
          uA0: isRight ? rOuterU : rInnerU,
          vA0: -wingRoofHalfV,
          uB0: isRight ? rInnerU : rOuterU,
          vB0: -wingRoofHalfV,
          uA1: isRight ? rHipU : rInnerU,
          vA1: 0,
          uB1: isRight ? rInnerU : rHipU,
          vB1: 0
        }
      });

      // Outer hip triangle (+u or -u)
      const hipPts = isRight
        ? [
            iso.pt(rOuterU, wingRoofHalfV, zWingEave),
            iso.pt(rOuterU, -wingRoofHalfV, zWingEave),
            iso.pt(rHipU, 0, zWingRidge)
          ]
        : [
            iso.pt(rOuterU, -wingRoofHalfV, zWingEave),
            iso.pt(rOuterU, wingRoofHalfV, zWingEave),
            iso.pt(rHipU, 0, zWingRidge)
          ];
      wingRoofFaces.push({
        pts: hipPts,
        nu: isRight ? 1 : -1,
        nv: 0,
        d: iso.depth((rOuterU * 2 + rHipU) / 3, 0)
      });

      wingRoofFaces.sort((a, b) => a.d - b.d);
      wingRoofFaces.forEach(face => {
        if (!iso.isVisible(face.pts)) return;
        const pTop = iso.pt(rHipU, 0, zWingRidge);
        const pBot = iso.pt(rOuterU, face.nv !== 0 ? face.nv * wingRoofHalfV : 0, zWingEave);
        const rg = ctx.createLinearGradient(pTop.x, pTop.y, pBot.x, pBot.y);
        rg.addColorStop(0, palette.wideRoof[0]);
        rg.addColorStop(0.55, palette.wideRoof[1]);
        rg.addColorStop(1, palette.wideRoof[2]);
        iso.drawShadedPoly(face.pts, rg, face.nu, face.nv, palette.roofStroke, 1.1, 0.22);

        if (face.shingle) {
          const sh = face.shingle;
          ctx.strokeStyle = palette.roofShingleHighlight;
          ctx.lineWidth = 0.8;
          for (let row = 1; row <= 2; row++) {
            const t = row / 3;
            const z = zWingEave + (zWingRidge - zWingEave) * t;
            const p1 = iso.pt(sh.uA0 + (sh.uA1 - sh.uA0) * t, sh.vA0 + (sh.vA1 - sh.vA0) * t, z);
            const p2 = iso.pt(sh.uB0 + (sh.uB1 - sh.uB0) * t, sh.vB0 + (sh.vB1 - sh.vB0) * t, z);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        }

        if (deps.getSnowGroundCover() > 0.005) {
          const wg = ctx.createLinearGradient(pTop.x, pTop.y, pBot.x, pBot.y);
          wg.addColorStop(0, `rgba(255, 255, 255, ${(0.92 * deps.getSnowGroundCover()).toFixed(3)})`);
          wg.addColorStop(1, `rgba(216, 236, 250, ${(0.84 * deps.getSnowGroundCover()).toFixed(3)})`);
          iso.drawShadedPoly(face.pts, wg, face.nu, face.nv, `rgba(198, 224, 245, ${(0.5 * deps.getSnowGroundCover()).toFixed(3)})`, 0.85, 0.14);
        }
      });
    };

    // Center 2-Story Grand Pavilion Walls + Doorway / Rear Dormer + Gables
    const drawCenterPavilionWalls = (): void => {
      // Side walls of upper/lower center pavilion (+u and -u)
      const pRight = [
        iso.pt(pavHalfU, wallHalfV, zDeck),
        iso.pt(pavHalfU, -wallHalfV, zDeck),
        iso.pt(pavHalfU, -wallHalfV, zPavWall),
        iso.pt(pavHalfU, wallHalfV, zPavWall)
      ];
      if (iso.isVisible(pRight)) {
        iso.drawShadedPoly(pRight, palette.pavFront[1], 1, 0, palette.wallStroke, 1.05, 0.2);
        drawWallSiding(pavHalfU, wallHalfV, pavHalfU, -wallHalfV, zDeck, zPavWall, false);
      }
      const pLeft = [
        iso.pt(-pavHalfU, -wallHalfV, zDeck),
        iso.pt(-pavHalfU, wallHalfV, zDeck),
        iso.pt(-pavHalfU, wallHalfV, zPavWall),
        iso.pt(-pavHalfU, -wallHalfV, zPavWall)
      ];
      if (iso.isVisible(pLeft)) {
        iso.drawShadedPoly(pLeft, palette.pavFront[1], -1, 0, palette.wallStroke, 1.05, 0.2);
        drawWallSiding(-pavHalfU, -wallHalfV, -pavHalfU, wallHalfV, zDeck, zPavWall, false);
      }

      // Back wall of Center Pavilion (-v) + Rear Stained-Glass Dormer + Rear Gable
      const pBack = [
        iso.pt(pavHalfU, -wallHalfV, zDeck),
        iso.pt(-pavHalfU, -wallHalfV, zDeck),
        iso.pt(-pavHalfU, -wallHalfV, zPavWall),
        iso.pt(pavHalfU, -wallHalfV, zPavWall)
      ];
      if (iso.isVisible(pBack)) {
        iso.drawShadedPoly(pBack, palette.pavBack[1], 0, -1, palette.wallStroke, 1.1, 0.18);
        drawWallSiding(pavHalfU, -wallHalfV, -pavHalfU, -wallHalfV, zDeck, zPavWall);
        drawPillarStrip(pavHalfU, -wallHalfV, -pavHalfU, -wallHalfV, zDeck, zPavWall, 0.09, palette.doorFrameFill);
        drawPillarStrip(-pavHalfU, -wallHalfV, pavHalfU, -wallHalfV, zDeck, zPavWall, 0.09, palette.doorFrameFill);

        // Rear gable triangle
        const backGable = [
          iso.pt(pavHalfU, -wallHalfV, zPavWall - 0.3),
          iso.pt(-pavHalfU, -wallHalfV, zPavWall - 0.3),
          iso.pt(0, -wallHalfV, zPavRidge)
        ];
        iso.drawShadedPoly(backGable, palette.gableBack, 0, -1, palette.wallStroke, 0.9, 0.18);

        // Grand rear stained-glass window
        drawIsoWallWindow(iso, 0, -wallHalfV, -1, 0, 0, -1, 0.125, 25.5, 7.2, glowStrength, {
          frameFill: palette.doorFrameFill,
          frameStroke: palette.trimStroke,
          muntinStroke: palette.muntinStroke,
          withFlowerBox: false,
          haloRadius: 16
        });

        // Second-story rear round oculus window
        drawIsoRoundWindow(iso, 0, -wallHalfV, -1, 0, 0, -1, 0.078, 55.8, 4.6, glowStrength, {
          frameFill: palette.doorFrameFill,
          frameStroke: palette.trimStroke,
          muntinStroke: palette.muntinStroke,
          haloRadius: 11
        });
      }

      // Front wall of Center Pavilion (+v) + Grand Arched Entrance + Lanterns + Gilded Bone + Oculus
      const pFront = [
        iso.pt(-pavHalfU, wallHalfV, zDeck),
        iso.pt(pavHalfU, wallHalfV, zDeck),
        iso.pt(pavHalfU, wallHalfV, zPavWall),
        iso.pt(-pavHalfU, wallHalfV, zPavWall)
      ];
      if (iso.isVisible(pFront)) {
        iso.drawShadedPoly(pFront, palette.pavFront[1], 0, 1, palette.wallStroke, 1.1, 0.16);
        drawWallSiding(-pavHalfU, wallHalfV, pavHalfU, wallHalfV, zDeck, zPavWall);
        drawPillarStrip(-pavHalfU, wallHalfV, pavHalfU, wallHalfV, zDeck, zPavWall, 0.09, palette.doorFrameFill);
        drawPillarStrip(pavHalfU, wallHalfV, -pavHalfU, wallHalfV, zDeck, zPavWall, 0.09, palette.doorFrameFill);

        // Front gable pediment triangle
        const frontGable = [
          iso.pt(-pavHalfU, wallHalfV, zPavWall - 0.3),
          iso.pt(pavHalfU, wallHalfV, zPavWall - 0.3),
          iso.pt(0, wallHalfV, zPavRidge)
        ];
        iso.drawShadedPoly(frontGable, palette.gableFront, 0, 1, palette.wallStroke, 0.9, 0.16);

        // Grand arched doorway with warm inner glow & plush bed
        drawIsoArchedDoorway(iso, wallHalfV, zDeck, 21.8, 0.185, 11.8, 0.152, 9.8, glowStrength, {
          frameFill: palette.doorFrameFill,
          frameStroke: palette.doorFrameStroke,
          cushionFill: palette.cushionFill,
          cushionPiping: '#ffd55a',
          innerWarmGlow: true
        });

        // Twin glowing brass porch lanterns flanking the grand entrance
        if (iso.camV > 0.12) {
          [-0.225, 0.225].forEach(lu => {
            drawIsoWallLantern(iso, lu, wallHalfV + 0.035, 25.0, glowStrength, '#c88a1e', '#fff2a8', 2.15, 9.8);
          });
        }

        // Gilded royal bone nameplate mounted below the upper gable
        drawIsoBonePlaque(iso, wallHalfV, 43.2, 0.115, 2.2, '#ffd55a', '#6c3e1b');

        // Second-story glowing round oculus dormer window in upper gable
        drawIsoRoundWindow(iso, 0, wallHalfV, 1, 0, 0, 1, 0.078, 55.8, 4.6, glowStrength, {
          frameFill: palette.doorFrameFill,
          frameStroke: palette.trimStroke,
          muntinStroke: palette.muntinStroke,
          haloRadius: 11.5
        });
      }
    };

    // 3. Draw Left Wing, Center Pavilion Walls, and Right Wing in exact back-to-front order along u
    if (iso.camU >= 0) {
      drawManorWing('left');
      drawChimney();
      drawCenterPavilionWalls();
      drawManorWing('right');
    } else {
      drawManorWing('right');
      drawCenterPavilionWalls();
      drawManorWing('left');
    }

    // 4. Tall Central Grand Manor Cross-Gable Roof (sits strictly above wing roofs!)
    const pavFasciaDrop = 2.6;
    const drawPavilionRoofSlope = (side: 'left' | 'right'): void => {
      const isRight = side === 'right';
      const eaveU = isRight ? pavRoofOverU : -pavRoofOverU;
      const pts = isRight
        ? [
            iso.pt(eaveU, pavRoofHalfV, zPavEave),
            iso.pt(eaveU, -pavRoofHalfV, zPavEave),
            iso.pt(0, -pavRoofHalfV, zPavRidge),
            iso.pt(0, pavRoofHalfV, zPavRidge)
          ]
        : [
            iso.pt(eaveU, -pavRoofHalfV, zPavEave),
            iso.pt(eaveU, pavRoofHalfV, zPavEave),
            iso.pt(0, pavRoofHalfV, zPavRidge),
            iso.pt(0, -pavRoofHalfV, zPavRidge)
          ];
      if (!iso.isVisible(pts)) return;

      // Eave fascia
      const fascia = isRight
        ? [
            iso.pt(eaveU, pavRoofHalfV, zPavEave - pavFasciaDrop),
            iso.pt(eaveU, -pavRoofHalfV, zPavEave - pavFasciaDrop),
            iso.pt(eaveU, -pavRoofHalfV, zPavEave),
            iso.pt(eaveU, pavRoofHalfV, zPavEave)
          ]
        : [
            iso.pt(eaveU, -pavRoofHalfV, zPavEave - pavFasciaDrop),
            iso.pt(eaveU, pavRoofHalfV, zPavEave - pavFasciaDrop),
            iso.pt(eaveU, pavRoofHalfV, zPavEave),
            iso.pt(eaveU, -pavRoofHalfV, zPavEave)
          ];
      if (iso.isVisible(fascia)) {
        iso.drawShadedPoly(fascia, palette.mainRoof[2], isRight ? 1 : -1, 0, palette.roofStroke, 0.95, 0.22);
      }

      const pTop = iso.pt(0, 0, zPavRidge);
      const pBot = iso.pt(eaveU, 0, zPavEave);
      const mg = ctx.createLinearGradient(pTop.x, pTop.y, pBot.x, pBot.y);
      mg.addColorStop(0, palette.mainRoof[0]);
      mg.addColorStop(0.55, palette.mainRoof[1]);
      mg.addColorStop(1, palette.mainRoof[2]);
      iso.drawShadedPoly(pts, mg, isRight ? 1 : -1, 0, palette.roofStroke, 1.2, 0.22);

      // Subtle shingle rows
      ctx.strokeStyle = palette.roofShingleHighlight;
      ctx.lineWidth = 0.85;
      for (let r = 1; r <= 3; r++) {
        const t = r / 4;
        const ru = eaveU * t;
        const rz = zPavRidge + (zPavEave - zPavRidge) * t;
        const a = iso.pt(ru, -pavRoofHalfV + 0.04, rz);
        const b = iso.pt(ru, pavRoofHalfV - 0.04, rz);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Accumulating & melting manor pavilion roof snow blanket
      if (deps.getSnowGroundCover() > 0.005) {
        const reach = 0.48 + 0.48 * Math.pow(deps.getSnowGroundCover(), 0.72);
        const snowEaveU = eaveU * reach;
        const snowEaveZ = zPavRidge + (zPavEave - zPavRidge) * reach + 0.65;
        const snowPts = isRight
          ? [
              iso.pt(snowEaveU, pavRoofHalfV - 0.015, snowEaveZ),
              iso.pt(snowEaveU, -pavRoofHalfV + 0.015, snowEaveZ),
              iso.pt(0, -pavRoofHalfV + 0.015, zPavRidge + 0.75),
              iso.pt(0, pavRoofHalfV - 0.015, zPavRidge + 0.75)
            ]
          : [
              iso.pt(snowEaveU, -pavRoofHalfV + 0.015, snowEaveZ),
              iso.pt(snowEaveU, pavRoofHalfV - 0.015, snowEaveZ),
              iso.pt(0, pavRoofHalfV - 0.015, zPavRidge + 0.75),
              iso.pt(0, -pavRoofHalfV + 0.015, zPavRidge + 0.75)
            ];
        const sTop = iso.pt(0, 0, zPavRidge + 0.75);
        const sBot = iso.pt(snowEaveU, 0, snowEaveZ);
        const sg = ctx.createLinearGradient(sTop.x, sTop.y, sBot.x, sBot.y);
        sg.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * deps.getSnowGroundCover()).toFixed(3)})`);
        sg.addColorStop(1, `rgba(218, 236, 250, ${(0.90 * deps.getSnowGroundCover()).toFixed(3)})`);
        iso.drawShadedPoly(snowPts, sg, isRight ? 1 : -1, 0, `rgba(196, 222, 244, ${(0.55 * deps.getSnowGroundCover()).toFixed(3)})`, 0.9, 0.14);
      }
    };

    const farPavSlope: 'left' | 'right' = iso.camU >= 0 ? 'left' : 'right';
    const nearPavSlope: 'left' | 'right' = iso.camU >= 0 ? 'right' : 'left';
    drawPavilionRoofSlope(farPavSlope);
    drawPavilionRoofSlope(nearPavSlope);

    // Decorative cream bargeboard along the visible front or back main gable peak
    const vBarge = iso.camV >= 0 ? pavRoofHalfV : -pavRoofHalfV;
    const bL = iso.pt(-pavRoofOverU, vBarge, zPavEave);
    const bMid = iso.pt(0, vBarge, zPavRidge);
    const bR = iso.pt(pavRoofOverU, vBarge, zPavEave);
    ctx.strokeStyle = palette.roofStroke;
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(bL.x, bL.y + 0.9);
    ctx.lineTo(bMid.x, bMid.y + 0.9);
    ctx.lineTo(bR.x, bR.y + 0.9);
    ctx.stroke();
    ctx.strokeStyle = palette.doorFrameFill;
    ctx.lineWidth = 2.15;
    ctx.beginPath();
    ctx.moveTo(bL.x, bL.y + 0.7);
    ctx.lineTo(bMid.x, bMid.y + 0.7);
    ctx.lineTo(bR.x, bR.y + 0.7);
    ctx.stroke();

    // Main ridge beam
    const prBack = iso.pt(0, -pavRoofHalfV, zPavRidge + 0.4);
    const prFront = iso.pt(0, pavRoofHalfV, zPavRidge + 0.4);
    ctx.strokeStyle = palette.roofStroke;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(prBack.x, prBack.y);
    ctx.lineTo(prFront.x, prFront.y);
    ctx.stroke();
    ctx.strokeStyle = palette.doorFrameFill;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(prBack.x, prBack.y);
    ctx.lineTo(prFront.x, prFront.y);
    ctx.stroke();

    if (deps.getSnowGroundCover() > 0.005) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.95 * deps.getSnowGroundCover()).toFixed(3)})`;
      ctx.lineWidth = 2.8 + 1.8 * Math.pow(deps.getSnowGroundCover(), 0.72);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prBack.x, prBack.y - 0.9);
      ctx.lineTo(prFront.x, prFront.y - 0.9);
      ctx.stroke();
    }

    // Gleaming 24k gold roof spire & miniature orb crowning the exact 3D peak center
    const spireBase = iso.pt(0, 0, zPavRidge + 0.2);
    const spireTip = iso.pt(0, 0, zPavRidge + 11.5);
    ctx.strokeStyle = '#7c440e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(spireBase.x, spireBase.y);
    ctx.lineTo(spireTip.x, spireTip.y);
    ctx.stroke();
    ctx.strokeStyle = '#ffe169';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.fillStyle = '#ffd55a';
    ctx.strokeStyle = '#7c440e';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(spireTip.x, spireTip.y - 1.0, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const spireGlint = 0.5 + 0.5 * Math.sin(deps.getFountainAnimPhase() * 1.4);
    drawMiniSparkle(spireTip.x, spireTip.y - 3.0, 2.2 + spireGlint * 1.6, '#fff9c4', 0.45 + spireGlint * 0.5);

    // If viewing from the Left side (camU < 0), chimney stands in front of the center roof
    if (iso.camU < 0) {
      drawChimney();
    }

    // Optional festive Christmas string lights across the Grand Manor eaves & main gable
    if (deps.getState().doghouseChristmasLightsUnlocked && deps.getState().doghouseChristmasLightsOn) {
      const vWingEdge = iso.camV >= 0 ? wingRoofHalfV + 0.01 : -wingRoofHalfV - 0.01;
      const vPavEdge = iso.camV >= 0 ? pavRoofHalfV + 0.01 : -pavRoofHalfV - 0.01;
      const nearPavU = iso.camU >= 0 ? pavRoofOverU + 0.01 : -pavRoofOverU - 0.01;
      const nearWingU = iso.camU >= 0 ? wingRoofOuterU + 0.01 : -wingRoofOuterU - 0.01;

      // Left & right wing front/back eaves
      drawIsoChristmasLightStrand(
        iso,
        -wingRoofOuterU + 0.03,
        vWingEdge,
        zWingEave - 0.5,
        -pavHalfU - 0.01,
        vWingEdge,
        zWingEave - 0.5,
        4,
        1.0,
        0,
        glowStrength,
        1.6
      );
      drawIsoChristmasLightStrand(
        iso,
        pavHalfU + 0.01,
        vWingEdge,
        zWingEave - 0.5,
        wingRoofOuterU - 0.03,
        vWingEdge,
        zWingEave - 0.5,
        4,
        1.0,
        2,
        glowStrength,
        1.6
      );
      // Visible outer wing side eave
      drawIsoChristmasLightStrand(
        iso,
        nearWingU,
        -wingRoofHalfV + 0.04,
        zWingEave - 0.5,
        nearWingU,
        wingRoofHalfV - 0.04,
        zWingEave - 0.5,
        5,
        1.1,
        3,
        glowStrength,
        1.55
      );
      // Visible upper pavilion side eave
      drawIsoChristmasLightStrand(
        iso,
        nearPavU,
        -pavRoofHalfV + 0.04,
        zPavEave - pavFasciaDrop * 0.65,
        nearPavU,
        pavRoofHalfV - 0.04,
        zPavEave - pavFasciaDrop * 0.65,
        5,
        1.1,
        1,
        glowStrength,
        1.6
      );
      // Grand central pavilion gable peak bargeboard (left & right slopes)
      drawIsoChristmasLightStrand(
        iso,
        -pavRoofOverU + 0.02,
        vPavEdge,
        zPavEave - 0.6,
        0,
        vPavEdge,
        zPavRidge - 0.8,
        5,
        1.0,
        4,
        glowStrength,
        1.75
      );
      drawIsoChristmasLightStrand(
        iso,
        0,
        vPavEdge,
        zPavRidge - 0.8,
        pavRoofOverU - 0.02,
        vPavEdge,
        zPavEave - 0.6,
        5,
        1.0,
        2,
        glowStrength,
        1.75
      );
    }

    ctx.restore();
  }


  function drawDogWaterBowl(): void {
    const bowlPos = getWaterBowlPos();
    const pos = gridToScreen(bowlPos.gx, bowlPos.gy);
    const scale = getScale();
    const isBeingDrunk = deps.isAnyDogDrinking();
    const isDiamond = hasDiamondBowl();

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    if (isDiamond) {
      // Soft icy crystal aura refracting light across the ground
      const auraPulse = 0.86 + 0.14 * Math.sin(deps.getFountainAnimPhase() * 0.85);
      const aura = ctx.createRadialGradient(0, -1, 1.5, 0, 0.5, 16 * auraPulse);
      aura.addColorStop(0, 'rgba(145, 245, 255, 0.42)');
      aura.addColorStop(0.55, 'rgba(66, 196, 245, 0.18)');
      aura.addColorStop(1, 'rgba(66, 196, 245, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.ellipse(0, 1.2, 16.5, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ground shadow
      ctx.fillStyle = 'rgba(14, 34, 64, 0.30)';
      ctx.beginPath();
      ctx.ellipse(0, 3.4, 11.8, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Faceted diamond crystal bowl body
      const diamondGrad = ctx.createLinearGradient(-11, -4.5, 11, 4.5);
      diamondGrad.addColorStop(0, '#eeffff');
      diamondGrad.addColorStop(0.32, '#8eeaff');
      diamondGrad.addColorStop(0.72, '#42c4f5');
      diamondGrad.addColorStop(1, '#2286d1');
      ctx.fillStyle = diamondGrad;
      ctx.strokeStyle = '#1f3a63';
      ctx.lineWidth = 1.15;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-8.4, -4.0);
      ctx.lineTo(8.4, -4.0);
      ctx.lineTo(10.8, 1.6);
      ctx.quadraticCurveTo(0, 6.2, -10.8, 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bright specular crystal facet planes (left & right)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.beginPath();
      ctx.moveTo(-8.4, -4.0);
      ctx.lineTo(-3.8, -2.8);
      ctx.lineTo(-5.2, 4.4);
      ctx.lineTo(-10.8, 1.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.beginPath();
      ctx.moveTo(3.8, -2.8);
      ctx.lineTo(8.4, -4.0);
      ctx.lineTo(10.8, 1.6);
      ctx.lineTo(5.2, 4.4);
      ctx.closePath();
      ctx.fill();

      // Crisp crystal facet edge lines
      ctx.strokeStyle = '#2570b5';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(-3.8, -2.8);
      ctx.lineTo(-5.2, 4.4);
      ctx.moveTo(3.8, -2.8);
      ctx.lineTo(5.2, 4.4);
      ctx.stroke();

      // Miniature golden paw crest on front crystal facet
      ctx.fillStyle = '#ffd55a';
      ctx.strokeStyle = '#7c440e';
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.ellipse(0, 2.2, 1.8, 1.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const pawToes: Array<[number, number]> = [
        [-1.9, 0.9],
        [-0.7, 0.25],
        [0.7, 0.25],
        [1.9, 0.9]
      ];
      for (const [tx, ty] of pawToes) {
        ctx.beginPath();
        ctx.arc(tx, ty, 0.58, 0, Math.PI * 2);
        ctx.fill();
      }

      // Icy faceted crystal top rim
      ctx.fillStyle = '#d4faff';
      ctx.strokeStyle = '#1f3a63';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, -4.0, 8.6, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sparkling crystal-clear water inside
      const waterGrad = ctx.createRadialGradient(-2, -4.6, 0.6, 0, -3.7, 7.2);
      waterGrad.addColorStop(0, '#f0ffff');
      waterGrad.addColorStop(0.45, '#7deeff');
      waterGrad.addColorStop(1, '#269de6');
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.ellipse(0, -3.7, 6.9, 2.65, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated water ripples while drinking or bright prism glint while idle
      if (isBeingDrunk) {
        for (let r = 0; r < 2; r++) {
          const cycle = (deps.getFountainAnimPhase() * 0.75 + r * 0.5) % 1;
          ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - cycle) * 0.9})`;
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.ellipse(0, -3.7, 1.5 + cycle * 4.8, (1.5 + cycle * 4.8) * 0.4, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        const glint = 0.55 + 0.3 * Math.sin(deps.getFountainAnimPhase() * 1.1);
        ctx.strokeStyle = `rgba(255, 255, 255, ${glint})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.ellipse(-1.8, -4.3, 2.7, 0.9, -0.15, Math.PI * 1.05, Math.PI * 1.85);
        ctx.stroke();
      }

      // Twinkling diamond sparkles floating near rim
      const sp1 = 0.5 + 0.5 * Math.sin(deps.getFountainAnimPhase() * 1.6);
      const sp2 = 0.5 + 0.5 * Math.sin(deps.getFountainAnimPhase() * 1.6 + 2.1);
      drawMiniSparkle(-7.5, -6.4 - sp1 * 1.6, 1.6 + sp1 * 1.2, '#fff9c4', 0.45 + sp1 * 0.5);
      drawMiniSparkle(7.4, -4.8 - sp2 * 1.4, 1.3 + sp2 * 1.1, '#ffffff', 0.4 + sp2 * 0.55);
      drawMiniSparkle(1.8, -8.8 - sp2 * 1.2, 1.1 + sp1 * 0.9, '#b8f7ff', 0.35 + sp1 * 0.55);

      ctx.restore();
      return;
    }

    // Soft ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.beginPath();
    ctx.ellipse(0, 3.2, 11.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ceramic tapered water bowl body matching the doghouse's slate-blue roof
    const bowlGrad = ctx.createLinearGradient(-10, -4, 10, 3);
    bowlGrad.addColorStop(0, '#6bb2e6');
    bowlGrad.addColorStop(0.45, '#4682b4');
    bowlGrad.addColorStop(1, '#2b5478');
    ctx.fillStyle = bowlGrad;
    ctx.strokeStyle = '#1e3a52';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(-8.2, -3.8);
    ctx.lineTo(-10.2, 1.4);
    ctx.ellipse(0, 1.4, 10.2, 4.4, 0, Math.PI, 0, true);
    ctx.lineTo(8.2, -3.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle glossy ceramic specular highlight on left front curve
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-5.2, -0.4, 1.5, 2.3, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Tiny white painted bone emblem on the front wall
    ctx.fillStyle = '#fff5dc';
    ctx.beginPath();
    ctx.roundRect(-2.3, 1.0, 4.6, 1.5, 0.7);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-2.4, 1.3, 0.85, 0, Math.PI * 2);
    ctx.arc(-2.4, 2.2, 0.85, 0, Math.PI * 2);
    ctx.arc(2.4, 1.3, 0.85, 0, Math.PI * 2);
    ctx.arc(2.4, 2.2, 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Cream ceramic top rim
    ctx.fillStyle = '#f2e8d5';
    ctx.strokeStyle = '#1e3a52';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, -3.8, 8.4, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fresh sky-aqua water surface
    const waterGrad = ctx.createRadialGradient(-2, -4.4, 0.8, 0, -3.6, 7.2);
    waterGrad.addColorStop(0, '#c8fbff');
    waterGrad.addColorStop(0.5, '#5cd6f5');
    waterGrad.addColorStop(1, '#1e90d6');
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.ellipse(0, -3.5, 6.8, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated water ripples while a pup is lapping (or gentle idle shimmer)
    if (isBeingDrunk) {
      for (let r = 0; r < 2; r++) {
        const cycle = (deps.getFountainAnimPhase() * 0.75 + r * 0.5) % 1;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - cycle) * 0.82})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(0, -3.5, 1.5 + cycle * 4.8, (1.5 + cycle * 4.8) * 0.4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const glint = 0.42 + 0.25 * Math.sin(deps.getFountainAnimPhase() * 0.9);
      ctx.strokeStyle = `rgba(255, 255, 255, ${glint})`;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.ellipse(-1.8, -4.1, 2.6, 0.9, -0.15, Math.PI * 1.05, Math.PI * 1.85);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawDetailedTreeAt(gx: number, gy: number, colorId?: string): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const snowStep = Math.round(deps.getSnowGroundCover() * 40);
    const variant = resolveDecorColorVariant('tree', colorId);
    drawCachedLocalSprite(
      `oak_tree|c${variant.id}|sn${snowStep}`,
      pos.x,
      pos.y,
      scale,
      { minX: -28, minY: -56, maxX: 28, maxY: 18 },
      () => {

    // Dappled canopy ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.beginPath();
    ctx.ellipse(1.5, 4.5, 21, 9.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle dark contact shadow hugging the flared trunk roots (lets underlying tile texture show through)
    ctx.fillStyle = 'rgba(22, 16, 10, 0.26)';
    ctx.beginPath();
    ctx.ellipse(0, 2.5, 8.2, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tapered organic bark trunk with flared roots & forked boughs
    const trunkGrad = ctx.createLinearGradient(-6, 0, 6, 0);
    trunkGrad.addColorStop(0, '#5a3822');
    trunkGrad.addColorStop(0.38, '#8d5b3a');
    trunkGrad.addColorStop(0.75, '#724629');
    trunkGrad.addColorStop(1, '#4c2e1b');
    ctx.fillStyle = trunkGrad;
    ctx.beginPath();
    ctx.moveTo(-7.2, 2.8);
    ctx.quadraticCurveTo(-4.4, -2.5, -4.0, -18.5);
    ctx.lineTo(-8.5, -24.5);
    ctx.lineTo(-5.2, -25.8);
    ctx.lineTo(-1.2, -20.8);
    ctx.lineTo(1.2, -20.8);
    ctx.lineTo(6.2, -26.2);
    ctx.lineTo(8.6, -24.2);
    ctx.lineTo(4.0, -18.0);
    ctx.quadraticCurveTo(4.5, -2.5, 7.2, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3f2414';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Subtle vertical bark grain lines
    ctx.strokeStyle = 'rgba(48, 26, 12, 0.42)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-1.8, -1.5);
    ctx.quadraticCurveTo(-1.4, -9, -2.0, -16);
    ctx.moveTo(1.6, 0.5);
    ctx.quadraticCurveTo(2.0, -7, 1.4, -14.5);
    ctx.stroke();

    // Deep shaded underside foliage puffs
    ctx.fillStyle = variant.id === 'oak' ? '#1b7a43' : variant.dark;
    ctx.beginPath();
    ctx.arc(-11.5, -25.5, 11.2, 0, Math.PI * 2);
    ctx.arc(11.8, -25.0, 10.8, 0, Math.PI * 2);
    ctx.arc(0, -23.5, 13.0, 0, Math.PI * 2);
    ctx.fill();

    // Rich mid canopy body clusters
    ctx.fillStyle = variant.id === 'oak' ? '#27ae60' : variant.primary;
    ctx.beginPath();
    ctx.arc(-10.5, -30.5, 11.5, 0, Math.PI * 2);
    ctx.arc(10.5, -30.0, 11.2, 0, Math.PI * 2);
    ctx.arc(0, -34.5, 13.8, 0, Math.PI * 2);
    ctx.fill();

    // Vibrant upper leaf puffs
    ctx.fillStyle = variant.id === 'oak' ? '#2ecc71' : variant.accent;
    ctx.beginPath();
    ctx.arc(-7.5, -35.8, 9.6, 0, Math.PI * 2);
    ctx.arc(7.8, -35.0, 9.2, 0, Math.PI * 2);
    ctx.arc(0.5, -40.5, 10.5, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit crown highlights
    ctx.fillStyle = variant.id === 'oak' ? '#7bed9f' : variant.secondary;
    ctx.beginPath();
    ctx.arc(-5.2, -39.5, 5.4, 0, Math.PI * 2);
    ctx.arc(3.8, -42.5, 5.0, 0, Math.PI * 2);
    ctx.arc(8.4, -36.8, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Tiny decorative leaf stipples for storybook texture
    ctx.fillStyle = variant.id === 'oak' ? 'rgba(220, 255, 210, 0.55)' : 'rgba(255, 255, 255, 0.45)';
    [
      { x: -11, y: -33, r: 1.5 },
      { x: -2, y: -45, r: 1.7 },
      { x: 9, y: -39, r: 1.5 },
      { x: 2, y: -31, r: 1.4 }
    ].forEach(dot => {
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Pillowy storybook snow caps resting across the upper canopy crowns
    if (deps.getSnowGroundCover() > 0.005) {
      const m = 0.55 + 0.45 * Math.pow(deps.getSnowGroundCover(), 0.72);
      const snowCrowns = [
        { x: -11.4, y: -32.2, rx: 6.4 * m, ry: 3.4 * m },
        { x: 11.4, y: -31.8, rx: 6.2 * m, ry: 3.3 * m },
        { x: -6.8, y: -38.8, rx: 7.4 * m, ry: 4.1 * m },
        { x: 7.2, y: -38.2, rx: 7.1 * m, ry: 3.9 * m },
        { x: 0.4, y: -44.2, rx: 8.6 * m, ry: 4.9 * m }
      ];
      ctx.save();
      ctx.globalAlpha = 0.94 * deps.getSnowGroundCover();
      // Soft ice-blue snow underside
      ctx.fillStyle = '#d3e9fa';
      snowCrowns.forEach(c => {
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 1.4 * m, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      // Bright fresh top snow pillows
      ctx.fillStyle = '#ffffff';
      snowCrowns.forEach(c => {
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.rx * 0.94, c.ry * 0.86, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }
      }
    );
  }

  function splitParkSignLines(name: string): string[] {
    const clean = name.trim();
    if (clean.length <= 13 || !clean.includes(' ')) return [clean];
    const words = clean.split(/\s+/);
    if (words.length < 2) return [clean];
    let bestSplit = 1;
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const left = words.slice(0, i).join(' ');
      const right = words.slice(i).join(' ');
      const diff = Math.abs(left.length - right.length) + Math.max(left.length, right.length) * 0.25;
      if (diff < bestDiff) {
        bestDiff = diff;
        bestSplit = i;
      }
    }
    return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
  }

  function drawParkSignpost(gx: number, gy: number, colorId?: string): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const variant = resolveDecorColorVariant('parkSign', colorId);
    const isClassic = variant.id === 'classic';
    const glowStrength = Math.min(
      1,
      0.22 +
        weatherWeights.twilight * 0.88 +
        weatherWeights.aurora * 0.92 +
        weatherWeights.rain * 0.38 +
        weatherWeights.heavyRain * 0.65 +
        weatherWeights.snow * 0.42
    );
    const snowAmount = deps.getSnowGroundCover();
    const parkLabel = getActiveParkName();

    const drawSignpostLocal = (): void => {

    // 1. Soft grounded lawn shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.beginPath();
    ctx.ellipse(0, 3.2, 23, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Cozy base grass blades & two tiny wildflowers flanking the posts
    ctx.strokeStyle = snowAmount > 0.45 ? '#8fb6c8' : '#3d8b4f';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    const grassTufts = [
      [-17, 2.5, -20, -2.5],
      [-15, 2.8, -14, -2.2],
      [15, 2.6, 14.5, -2.2],
      [17, 2.4, 20.5, -2.4],
      [-2, 3.5, -3.5, -0.8],
      [3, 3.3, 4.8, -0.6]
    ];
    grassTufts.forEach(([x0, y0, x1, y1]) => {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    });
    const tinyBlooms = [
      { x: -18.5, y: 1.4, c: '#ffeaa7' },
      { x: 18.8, y: 1.0, c: '#ffd1dc' }
    ];
    tinyBlooms.forEach(b => {
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f39c12';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 0.7, 0, Math.PI * 2);
      ctx.fill();
    });

    // Apply playful wiggle/bounce around the base when tapped
    if (deps.getParkSignBounce() > 0.001) {
      const wobble = Math.sin(deps.getParkSignBounce() * Math.PI * 3.5) * deps.getParkSignBounce() * 0.095;
      const lift = Math.sin(deps.getParkSignBounce() * Math.PI) * 1.6;
      ctx.translate(0, -lift);
      ctx.rotate(wobble);
    }

    // 3. Twin hand-hewn posts
    const postXs = [-14.5, 14.5];
    postXs.forEach(px => {
      // Main post body
      const postGrad = ctx.createLinearGradient(px - 2.6, 0, px + 2.6, 0);
      postGrad.addColorStop(0, isClassic ? '#5a3217' : variant.dark);
      postGrad.addColorStop(0.45, isClassic ? '#8a5228' : variant.primary);
      postGrad.addColorStop(1, isClassic ? '#4b2711' : variant.dark);
      ctx.fillStyle = postGrad;
      ctx.strokeStyle = isClassic ? '#361b0b' : variant.dark;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(px - 2.6, -34.5, 5.2, 36.8, [2.2, 2.2, 1.2, 1.2]);
      ctx.fill();
      ctx.stroke();

      // Subtle vertical wood highlight
      ctx.strokeStyle = 'rgba(255, 224, 178, 0.22)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(px - 0.5, -32.5);
      ctx.lineTo(px - 0.5, 0.5);
      ctx.stroke();

      // Post cap finial
      ctx.fillStyle = isClassic ? '#6f3e1d' : variant.primary;
      ctx.strokeStyle = isClassic ? '#361b0b' : variant.dark;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.roundRect(px - 3.3, -36.5, 6.6, 2.8, 1.2);
      ctx.fill();
      ctx.stroke();

      // Warm miniature fairy-lantern bulb perched on each post cap
      if (glowStrength > 0.15) {
        const bulbY = -38.1;
        const halo = ctx.createRadialGradient(px, bulbY, 0.5, px, bulbY, 9.5);
        halo.addColorStop(0, `rgba(255, 240, 175, ${0.58 * glowStrength})`);
        halo.addColorStop(0.55, `rgba(255, 206, 108, ${0.22 * glowStrength})`);
        halo.addColorStop(1, 'rgba(255, 206, 108, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, bulbY, 9.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = glowStrength > 0.45 ? '#fff5c4' : '#f7d78c';
        ctx.strokeStyle = '#6b4218';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(px, bulbY, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    });

    // 4. Main carved signboard
    const boardW = 48;
    const boardH = 22.5;
    const boardX = -boardW / 2;
    const boardY = -32.2;

    // Outer frame
    const frameGrad = ctx.createLinearGradient(0, boardY, 0, boardY + boardH);
    frameGrad.addColorStop(0, isClassic ? '#9b5e2e' : variant.secondary);
    frameGrad.addColorStop(0.55, isClassic ? '#7c4820' : variant.primary);
    frameGrad.addColorStop(1, isClassic ? '#5d3315' : variant.dark);
    ctx.fillStyle = frameGrad;
    ctx.strokeStyle = isClassic ? '#361b0b' : variant.dark;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.roundRect(boardX, boardY, boardW, boardH, 4.2);
    ctx.fill();
    ctx.stroke();

    // Warm cream-caramel inset plaque for crisp park name contrast
    const insetPad = 2.5;
    const plaqueGrad = ctx.createLinearGradient(0, boardY + insetPad, 0, boardY + boardH - insetPad);
    plaqueGrad.addColorStop(0, '#f8e6c1');
    plaqueGrad.addColorStop(1, '#e8cb97');
    ctx.fillStyle = plaqueGrad;
    ctx.strokeStyle = 'rgba(84, 46, 18, 0.55)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.roundRect(
      boardX + insetPad,
      boardY + insetPad,
      boardW - insetPad * 2,
      boardH - insetPad * 2,
      2.6
    );
    ctx.fill();
    ctx.stroke();

    // Subtle horizontal wood grain line across inset plaque
    ctx.strokeStyle = 'rgba(138, 86, 38, 0.14)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(boardX + insetPad + 2, boardY + boardH * 0.52);
    ctx.lineTo(boardX + boardW - insetPad - 2, boardY + boardH * 0.52);
    ctx.stroke();

    // Four tiny brass corner studs
    ctx.fillStyle = '#d9a441';
    const studs = [
      [boardX + 1.5, boardY + 1.6],
      [boardX + boardW - 1.5, boardY + 1.6],
      [boardX + 1.5, boardY + boardH - 1.6],
      [boardX + boardW - 1.5, boardY + boardH - 1.6]
    ];
    studs.forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, 0.9, 0, Math.PI * 2);
      ctx.fill();
    });

    // Tiny carved paw crest centered near the top of the plaque
    const pawY = boardY + 5.7;
    ctx.fillStyle = '#8b5324';
    ctx.beginPath();
    ctx.ellipse(0, pawY + 0.8, 1.55, 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    const toeOffsets = [
      [-1.7, -0.5],
      [-0.6, -1.2],
      [0.6, -1.2],
      [1.7, -0.5]
    ];
    toeOffsets.forEach(([tx, ty]) => {
      ctx.beginPath();
      ctx.arc(tx, pawY + ty, 0.55, 0, Math.PI * 2);
      ctx.fill();
    });

    // 5. Crisp auto-fitted park name text carved onto the plaque
    const lines = splitParkSignLines(parkLabel);
    const maxTextW = boardW - insetPad * 2 - 4.2;
    let fontSize = lines.length === 1 ? 7.6 : 6.2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const measureMaxLine = (size: number): number => {
      ctx.font = `800 ${size}px 'Fredoka', 'Nunito', system-ui, sans-serif`;
      return Math.max(...lines.map(l => ctx.measureText(l).width));
    };
    let measuredW = measureMaxLine(fontSize);
    while (measuredW > maxTextW && fontSize > 4.4) {
      fontSize -= 0.35;
      measuredW = measureMaxLine(fontSize);
    }
    ctx.font = `800 ${fontSize}px 'Fredoka', 'Nunito', system-ui, sans-serif`;

    // Soft carved bevel highlight + rich dark espresso-wood ink
    if (lines.length === 1) {
      const ty = boardY + 14.3;
      ctx.fillStyle = 'rgba(255, 250, 235, 0.65)';
      ctx.fillText(lines[0], 0, ty + 0.55, maxTextW);
      ctx.fillStyle = '#47250e';
      ctx.fillText(lines[0], 0, ty, maxTextW);
    } else {
      const lineGap = Math.max(5.4, fontSize * 1.08);
      const startY = boardY + 12.1;
      lines.forEach((line, idx) => {
        const ty = startY + idx * lineGap;
        ctx.fillStyle = 'rgba(255, 250, 235, 0.6)';
        ctx.fillText(line, 0, ty + 0.45, maxTextW);
        ctx.fillStyle = '#47250e';
        ctx.fillText(line, 0, ty, maxTextW);
      });
    }

    // 6. Soft winter snow cap resting along the top ridge of the signboard
    if (snowAmount > 0.08) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.95, snowAmount * 1.15);
      ctx.fillStyle = '#dbeeff';
      ctx.beginPath();
      ctx.moveTo(boardX + 1.5, boardY + 0.8);
      ctx.quadraticCurveTo(boardX + 10, boardY - 2.6, 0, boardY - 1.8);
      ctx.quadraticCurveTo(boardX + boardW - 10, boardY - 2.8, boardX + boardW - 1.5, boardY + 0.8);
      ctx.quadraticCurveTo(boardX + boardW - 6, boardY + 2.5, 6, boardY + 1.4);
      ctx.quadraticCurveTo(-8, boardY + 2.6, boardX + 1.5, boardY + 0.8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(boardX + 2.5, boardY + 0.2);
      ctx.quadraticCurveTo(boardX + 11, boardY - 2.5, 0, boardY - 1.7);
      ctx.quadraticCurveTo(boardX + boardW - 11, boardY - 2.6, boardX + boardW - 2.5, boardY + 0.2);
      ctx.quadraticCurveTo(0, boardY + 0.9, boardX + 2.5, boardY + 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    };

    if (deps.getParkSignBounce() <= 0.001) {
      const snowStep = Math.round(snowAmount * 40);
      const glowStep = Math.round(glowStrength * 20);
      drawCachedLocalSprite(
        `park_sign|c${variant.id}|n${parkLabel}|sn${snowStep}|g${glowStep}`,
        pos.x,
        pos.y,
        scale,
        { minX: -36, minY: -50, maxX: 36, maxY: 16 },
        drawSignpostLocal
      );
      return;
    }

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);
    drawSignpostLocal();
    ctx.restore();
  }

  function drawCustomTree(gx: number, gy: number, colorId?: string): void {
    drawDetailedTreeAt(gx, gy, colorId);
  }

  function drawPineTree(gx: number, gy: number, colorId?: string): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const variant = resolveDecorColorVariant('pineTree', colorId);
    const isClassicSpruce = variant.id === 'spruce';
    const snowCover = deps.getSnowGroundCover();
    const state = deps.getState();
    const lightsOn = Boolean(state.doghouseChristmasLightsUnlocked && state.pineTreeChristmasLightsOn);
    const phase = deps.getFountainAnimPhase();
    const tileSeed = gx * 2.17 + gy * 3.71;
    const sway = Math.sin(phase * 0.55 + tileSeed) * (0.45 + weatherWeights.windy * 1.45);
    const glowStrength = Math.min(
      1,
      0.30 +
        weatherWeights.twilight * 0.9 +
        weatherWeights.aurora * 0.92 +
        weatherWeights.rain * 0.45 +
        weatherWeights.heavyRain * 0.75 +
        weatherWeights.snow * 0.42
    );

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    // Grounded soft shadow beneath evergreen boughs
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.beginPath();
    ctx.ellipse(1.2, 4.4, 19.5, 9.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft warm tree glow cast onto the ground when Christmas lights are lit
    if (lightsOn) {
      const groundGlow = ctx.createRadialGradient(0, 1.5, 2, 0, 1.5, 24);
      groundGlow.addColorStop(0, `rgba(255, 224, 130, ${(0.34 * glowStrength).toFixed(3)})`);
      groundGlow.addColorStop(0.6, `rgba(255, 190, 110, ${(0.12 * glowStrength).toFixed(3)})`);
      groundGlow.addColorStop(1, 'rgba(255, 210, 120, 0)');
      ctx.fillStyle = groundGlow;
      ctx.beginPath();
      ctx.ellipse(0, 1.5, 24, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle mossy pine-needle ring around trunk base
    ctx.fillStyle = '#1b6641';
    ctx.beginPath();
    ctx.ellipse(0, 2.4, 8.2, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sturdy tapered pine trunk
    const trunkGrad = ctx.createLinearGradient(-5, 0, 5, 0);
    trunkGrad.addColorStop(0, '#4f2f1c');
    trunkGrad.addColorStop(0.4, '#835234');
    trunkGrad.addColorStop(0.75, '#683f25');
    trunkGrad.addColorStop(1, '#3f2414');
    ctx.fillStyle = trunkGrad;
    ctx.beginPath();
    ctx.moveTo(-5.2, 2.8);
    ctx.quadraticCurveTo(-3.4, -2.2, -3.1, -13.5);
    ctx.lineTo(3.1, -13.5);
    ctx.quadraticCurveTo(3.4, -2.2, 5.2, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#361e10';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Four layered conical evergreen bough tiers (bottom to crown)
    const tiers = [
      { yBase: -9.5, yTip: -27.5, halfW: 19.2, droop: 3.4, swayMul: 0.25, lobes: 5 },
      { yBase: -20.5, yTip: -38.0, halfW: 15.6, droop: 2.9, swayMul: 0.5, lobes: 4 },
      { yBase: -31.0, yTip: -47.2, halfW: 11.8, droop: 2.3, swayMul: 0.78, lobes: 3 },
      { yBase: -40.8, yTip: -54.8, halfW: 7.4, droop: 1.7, swayMul: 1.0, lobes: 2 }
    ];

    const traceBoughTier = (
      yBase: number,
      yTip: number,
      halfW: number,
      droop: number,
      swayOffset: number,
      lobes: number
    ) => {
      const tipX = swayOffset;
      const baseShift = swayOffset * 0.45;
      ctx.beginPath();
      ctx.moveTo(tipX, yTip);
      ctx.quadraticCurveTo(baseShift + halfW * 0.48, (yTip + yBase) * 0.52, baseShift + halfW, yBase);
      // Scalloped lower pine-bough skirt from right to left
      for (let i = 0; i < lobes; i++) {
        const t0 = i / lobes;
        const t1 = (i + 1) / lobes;
        const x0 = baseShift + halfW * (1 - 2 * t0);
        const x1 = baseShift + halfW * (1 - 2 * t1);
        const xm = (x0 + x1) * 0.5;
        const midDip = yBase + droop * (1 - Math.abs(0.5 - (t0 + t1) * 0.5) * 0.65);
        ctx.quadraticCurveTo(xm, midDip + 1.1, x1, yBase - (i < lobes - 1 ? 0.6 : 0));
      }
      ctx.quadraticCurveTo(baseShift - halfW * 0.48, (yTip + yBase) * 0.52, tipX, yTip);
      ctx.closePath();
    };

    tiers.forEach((tier, idx) => {
      const sOff = sway * tier.swayMul;

      // Deep shaded spruce underside silhouette
      ctx.save();
      ctx.translate(0, 1.35);
      traceBoughTier(tier.yBase, tier.yTip + 1.0, tier.halfW * 0.99, tier.droop, sOff, tier.lobes);
      ctx.fillStyle = isClassicSpruce ? '#0e4731' : variant.dark;
      ctx.fill();
      ctx.restore();

      // Main lush evergreen gradient body
      const boughGrad = ctx.createLinearGradient(
        sOff - tier.halfW,
        tier.yTip,
        sOff + tier.halfW,
        tier.yBase
      );
      boughGrad.addColorStop(0, isClassicSpruce ? (idx >= 2 ? '#2aa360' : '#228e52') : (idx >= 2 ? variant.secondary : variant.accent));
      boughGrad.addColorStop(0.52, isClassicSpruce ? '#1a7546' : variant.primary);
      boughGrad.addColorStop(1, isClassicSpruce ? '#125336' : variant.dark);
      traceBoughTier(tier.yBase, tier.yTip, tier.halfW, tier.droop, sOff, tier.lobes);
      ctx.fillStyle = boughGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(10, 44, 28, 0.55)';
      ctx.lineWidth = 0.75;
      ctx.stroke();

      // Sunlit alpine-green left-upper needle highlight facet
      ctx.fillStyle = isClassicSpruce
        ? (idx >= 2 ? 'rgba(106, 224, 148, 0.36)' : 'rgba(72, 198, 122, 0.28)')
        : 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(sOff, tier.yTip + 0.6);
      ctx.quadraticCurveTo(
        sOff - tier.halfW * 0.42,
        (tier.yTip + tier.yBase) * 0.52,
        sOff - tier.halfW * 0.78,
        tier.yBase - 0.6
      );
      ctx.quadraticCurveTo(
        sOff - tier.halfW * 0.25,
        tier.yBase + tier.droop * 0.35,
        sOff - tier.halfW * 0.08,
        tier.yBase - 1.2
      );
      ctx.closePath();
      ctx.fill();

      // Crisp needle-tuft accent strokes
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.34)';
      ctx.lineWidth = 0.85;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sOff - tier.halfW * 0.26, tier.yBase - 3.6);
      ctx.lineTo(sOff - tier.halfW * 0.44, tier.yBase - 0.8);
      ctx.moveTo(sOff + tier.halfW * 0.14, tier.yBase - 4.0);
      ctx.lineTo(sOff + tier.halfW * 0.28, tier.yBase - 1.1);
      ctx.stroke();

      // Snow frosting on pine boughs during Snowfall
      if (snowCover > 0.005) {
        const sAlpha = Math.min(0.95, 0.28 + snowCover * 0.72);
        const sReach = 0.42 + 0.42 * Math.pow(snowCover, 0.75);
        ctx.save();
        ctx.globalAlpha = sAlpha;
        ctx.fillStyle = '#f1f7ff';
        ctx.beginPath();
        ctx.moveTo(sOff, tier.yTip - 0.2);
        ctx.quadraticCurveTo(
          sOff + tier.halfW * 0.36 * sReach,
          tier.yTip + (tier.yBase - tier.yTip) * 0.42 * sReach,
          sOff + tier.halfW * 0.72 * sReach,
          tier.yTip + (tier.yBase - tier.yTip) * 0.78 * sReach
        );
        ctx.quadraticCurveTo(
          sOff + tier.halfW * 0.2 * sReach,
          tier.yTip + (tier.yBase - tier.yTip) * 0.66 * sReach,
          sOff,
          tier.yTip + (tier.yBase - tier.yTip) * 0.72 * sReach
        );
        ctx.quadraticCurveTo(
          sOff - tier.halfW * 0.25 * sReach,
          tier.yTip + (tier.yBase - tier.yTip) * 0.65 * sReach,
          sOff - tier.halfW * 0.76 * sReach,
          tier.yTip + (tier.yBase - tier.yTip) * 0.80 * sReach
        );
        ctx.quadraticCurveTo(
          sOff - tier.halfW * 0.36 * sReach,
          tier.yTip + (tier.yBase - tier.yTip) * 0.42 * sReach,
          sOff,
          tier.yTip - 0.2
        );
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    });

    // Optional festive twinkling Christmas lights + glowing star topper
    if (lightsOn) {
      const strands = [
        { x0: -14.8, y0: -12.8, x1: 14.8, y1: -10.8, sag: 3.4, bulbs: 6, swayMul: 0.28, pOff: 0 },
        { x0: -12.0, y0: -23.0, x1: 11.8, y1: -21.2, sag: 2.9, bulbs: 5, swayMul: 0.52, pOff: 2 },
        { x0: -8.6, y0: -33.2, x1: 8.6, y1: -31.8, sag: 2.2, bulbs: 4, swayMul: 0.76, pOff: 4 },
        { x0: -4.8, y0: -42.5, x1: 4.8, y1: -41.5, sag: 1.5, bulbs: 3, swayMul: 0.94, pOff: 1 }
      ];

      const haloBoost = 0.40 + glowStrength * 0.60;

      strands.forEach((strand, sIdx) => {
        const sOff = sway * strand.swayMul;
        const sx0 = strand.x0 + sOff * 0.55;
        const sx1 = strand.x1 + sOff * 0.55;

        // Draped dark evergreen garland wire
        ctx.strokeStyle = 'rgba(14, 42, 28, 0.85)';
        ctx.lineWidth = 0.95;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx0, strand.y0);
        ctx.quadraticCurveTo(
          (sx0 + sx1) * 0.5,
          (strand.y0 + strand.y1) * 0.5 + strand.sag * 1.45,
          sx1,
          strand.y1
        );
        ctx.stroke();

        // Twinkling bulbs along the quadratic curve
        for (let i = 0; i < strand.bulbs; i++) {
          const t = (i + 0.5) / strand.bulbs;
          const omt = 1 - t;
          const cx = (sx0 + sx1) * 0.5;
          const cy = (strand.y0 + strand.y1) * 0.5 + strand.sag * 1.45;
          const bx = omt * omt * sx0 + 2 * omt * t * cx + t * t * sx1;
          const by = omt * omt * strand.y0 + 2 * omt * t * cy + t * t * strand.y1;

          const pal = CHRISTMAS_LIGHT_COLORS[(i + strand.pOff + sIdx) % CHRISTMAS_LIGHT_COLORS.length];
          const twinkle = 0.72 + 0.28 * Math.sin(phase * 0.98 + tileSeed + i * 1.3 + sIdx * 1.9);
          const haloR = (4.4 + glowStrength * 3.4) * twinkle;

          const halo = ctx.createRadialGradient(bx, by + 0.7, 0.3, bx, by + 0.7, haloR);
          halo.addColorStop(0, `rgba(${pal.glow}, ${(0.76 * haloBoost * twinkle).toFixed(3)})`);
          halo.addColorStop(0.55, `rgba(${pal.glow}, ${(0.28 * haloBoost * twinkle).toFixed(3)})`);
          halo.addColorStop(1, `rgba(${pal.glow}, 0)`);
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(bx, by + 0.7, haloR, 0, Math.PI * 2);
          ctx.fill();

          // Tiny dark socket
          ctx.fillStyle = '#183c2b';
          ctx.fillRect(bx - 0.65, by - 0.45, 1.3, 1.0);

          // Vibrant festive bulb
          ctx.fillStyle = pal.core;
          ctx.beginPath();
          ctx.ellipse(bx, by + 1.05, 1.28, 1.62, 0, 0, Math.PI * 2);
          ctx.fill();

          // Specular twinkle glint
          ctx.fillStyle = `rgba(255, 255, 255, ${(0.58 + 0.38 * twinkle).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(bx - 0.32, by + 0.68, 0.46, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Warm twinkling golden star topper at the pine crown
      const starX = sway;
      const starY = -56.4;
      const starTwinkle = 0.8 + 0.2 * Math.sin(phase * 1.35 + tileSeed);
      const starHaloR = (8.5 + glowStrength * 5.2) * starTwinkle;

      const starHalo = ctx.createRadialGradient(starX, starY, 0.6, starX, starY, starHaloR);
      starHalo.addColorStop(0, `rgba(255, 238, 145, ${(0.82 * haloBoost * starTwinkle).toFixed(3)})`);
      starHalo.addColorStop(0.5, `rgba(255, 204, 77, ${(0.34 * haloBoost * starTwinkle).toFixed(3)})`);
      starHalo.addColorStop(1, 'rgba(255, 204, 77, 0)');
      ctx.fillStyle = starHalo;
      ctx.beginPath();
      ctx.arc(starX, starY, starHaloR, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(starX, starY);
      ctx.fillStyle = '#ffe066';
      ctx.strokeStyle = '#d48806';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (let p = 0; p < 10; p++) {
        const ang = -Math.PI / 2 + (p * Math.PI) / 5;
        const rad = p % 2 === 0 ? 4.1 : 1.85;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fffbe6';
      ctx.beginPath();
      ctx.arc(-0.4, -0.5, 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawFlowerPatch(gx: number, gy: number, colorId?: string): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const variant = resolveDecorColorVariant('flowers', colorId);
    const breezeAmp = 0.55 + weatherWeights.windy * 1.15;
    const tileSeed = gx * 2.13 + gy * 3.41;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    // Soft grounded shadow under garden bed
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0.5, 4.2, 18.5, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cozy back-rim garden border stones
    const borderStones = [
      { x: -14.2, y: -0.2, rx: 3.1, ry: 1.8, rot: -0.25, c: '#8d99a6', hi: '#c5d0db', front: false },
      { x: -9.5, y: -3.2, rx: 3.3, ry: 1.8, rot: -0.15, c: '#9ba7b4', hi: '#d1dbe5', front: false },
      { x: -3.4, y: -4.4, rx: 3.5, ry: 1.8, rot: 0, c: '#85929e', hi: '#bcc7d1', front: false },
      { x: 3.6, y: -4.3, rx: 3.4, ry: 1.8, rot: 0.08, c: '#9aa6b2', hi: '#d0dae3', front: false },
      { x: 9.8, y: -3.0, rx: 3.2, ry: 1.8, rot: 0.2, c: '#8693a0', hi: '#bec9d4', front: false },
      { x: 14.3, y: -0.1, rx: 3.1, ry: 1.8, rot: 0.28, c: '#7f8c99', hi: '#b6c2cd', front: false },
      { x: -13.6, y: 3.0, rx: 3.2, ry: 1.9, rot: 0.25, c: '#8a96a3', hi: '#c7d2dc', front: true },
      { x: -8.4, y: 5.5, rx: 3.5, ry: 2.0, rot: 0.16, c: '#9aa6b3', hi: '#d6e0e9', front: true },
      { x: -2.6, y: 6.7, rx: 3.6, ry: 2.0, rot: 0.04, c: '#85929f', hi: '#c2cdd8', front: true },
      { x: 3.4, y: 6.6, rx: 3.5, ry: 2.0, rot: -0.05, c: '#96a2af', hi: '#d3dde6', front: true },
      { x: 9.1, y: 5.2, rx: 3.4, ry: 1.9, rot: -0.18, c: '#818e9b', hi: '#bcc7d2', front: true },
      { x: 13.8, y: 2.7, rx: 3.1, ry: 1.8, rot: -0.26, c: '#7a8794', hi: '#b5c1cc', front: true }
    ];

    const drawGardenStone = (st: typeof borderStones[number]): void => {
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(st.rot);
      ctx.fillStyle = '#56606b';
      ctx.beginPath();
      ctx.ellipse(0, 0.7, st.rx, st.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = st.c;
      ctx.beginPath();
      ctx.ellipse(0, 0, st.rx, st.ry * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = st.hi;
      ctx.beginPath();
      ctx.ellipse(-st.rx * 0.22, -st.ry * 0.26, st.rx * 0.48, st.ry * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    borderStones.filter(st => !st.front).forEach(drawGardenStone);

    // Rich shaded dark-loam flowerbed soil
    const soilGrad = ctx.createRadialGradient(-2, -1, 1.5, 0, 1.2, 15.5);
    soilGrad.addColorStop(0, '#7c502e');
    soilGrad.addColorStop(0.65, '#5f3a1f');
    soilGrad.addColorStop(1, '#432713');
    ctx.fillStyle = soilGrad;
    ctx.beginPath();
    ctx.ellipse(0, 1.2, 14.2, 6.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lush deep-emerald back foliage cushion
    const backLeaves = [
      { x: -10.2, y: -0.6, rx: 5.2, ry: 3.1, rot: -0.45 },
      { x: -4.8, y: -2.4, rx: 5.8, ry: 3.5, rot: -0.18 },
      { x: 1.8, y: -2.8, rx: 6.0, ry: 3.6, rot: 0.1 },
      { x: 8.6, y: -1.4, rx: 5.4, ry: 3.2, rot: 0.38 },
      { x: 11.4, y: 0.6, rx: 4.4, ry: 2.6, rot: 0.52 }
    ];
    ctx.fillStyle = '#1b7a43';
    backLeaves.forEach(lf => {
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.rx, lf.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Mid-tone scalloped leaves & leafy shoots
    const drawPointedLeaf = (
      x: number,
      y: number,
      angle: number,
      length: number,
      width: number,
      fill: string,
      vein: string
    ): void => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * 0.48, -width, length, 0);
      ctx.quadraticCurveTo(length * 0.48, width, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = vein;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(length * 0.15, 0);
      ctx.lineTo(length * 0.78, 0);
      ctx.stroke();
      ctx.restore();
    };

    drawPointedLeaf(-5.5, 0.5, -2.55, 8.8, 3.0, '#27ae60', 'rgba(123,237,159,0.55)');
    drawPointedLeaf(-1.5, -1.2, -1.95, 8.2, 2.8, '#2ecc71', 'rgba(190,255,205,0.55)');
    drawPointedLeaf(3.2, -1.0, -0.95, 8.4, 2.9, '#27ae60', 'rgba(123,237,159,0.55)');
    drawPointedLeaf(6.2, 0.6, -0.45, 8.6, 2.9, '#2ecc71', 'rgba(190,255,205,0.55)');
    drawPointedLeaf(-8.2, 2.2, -2.9, 6.8, 2.4, '#2ecc71', 'rgba(190,255,205,0.5)');
    drawPointedLeaf(8.0, 2.5, 0.12, 6.8, 2.4, '#27ae60', 'rgba(123,237,159,0.5)');

    // Front cozy garden stones (hugging the front soil rim)
    borderStones.filter(st => st.front).forEach(drawGardenStone);

    // Subtle sunlit moss/leaf puffs nestled just inside front rim
    ctx.fillStyle = '#27ae60';
    ctx.beginPath();
    ctx.ellipse(-6.0, 2.6, 4.4, 2.2, -0.15, 0, Math.PI * 2);
    ctx.ellipse(0.5, 3.4, 5.0, 2.3, 0.05, 0, Math.PI * 2);
    ctx.ellipse(6.8, 2.5, 4.3, 2.1, 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Multi-petal storybook blossoms arranged back-to-front with gentle breeze sway
    const isMeadow = variant.id === 'meadow';
    const flowerPalette = isMeadow
      ? [
          { c: '#a29bfe', shade: '#6c5ce7', hi: '#e3e0ff', center: '#fff3b0' },
          { c: '#ff7675', shade: '#d63031', hi: '#ffc2c2', center: '#ffeaa7' },
          { c: '#fd79a8', shade: '#d63384', hi: '#ffd0e3', center: '#ffeaa7' },
          { c: '#ffeaa7', shade: '#f39c12', hi: '#fffbe6', center: '#e17055' },
          { c: '#ffffff', shade: '#ced6e0', hi: '#ffffff', center: '#f9ca24' },
          { c: '#74b9ff', shade: '#0984e3', hi: '#d0e8ff', center: '#ffeaa7' },
          { c: '#fab1a0', shade: '#e17055', hi: '#ffe3dc', center: '#fff3b0' }
        ]
      : [
          { c: variant.primary, shade: variant.dark, hi: variant.glow || '#ffffff', center: variant.accent },
          { c: variant.secondary, shade: variant.dark, hi: '#ffffff', center: variant.accent },
          { c: variant.primary, shade: variant.dark, hi: variant.secondary, center: '#fff3b0' },
          { c: variant.accent, shade: variant.primary, hi: '#ffffff', center: variant.dark },
          { c: variant.glow || '#ffffff', shade: variant.secondary, hi: '#ffffff', center: variant.accent },
          { c: variant.secondary, shade: variant.dark, hi: variant.glow || '#ffffff', center: '#ffeaa7' },
          { c: variant.primary, shade: variant.dark, hi: variant.secondary, center: variant.accent }
        ];
    const flowerData = [
      { bx: -3.2, by: -2.2, h: 11.2, lean: -1.6, r: 4.5, petals: 5, ...flowerPalette[0], phase: 0.4 },
      { bx: 4.6, by: -2.0, h: 10.8, lean: 1.8, r: 4.4, petals: 5, ...flowerPalette[1], phase: 1.5 },
      { bx: -8.2, by: 0.4, h: 8.8, lean: -2.2, r: 4.1, petals: 5, ...flowerPalette[2], phase: 2.3 },
      { bx: 9.0, by: 0.6, h: 8.6, lean: 2.3, r: 4.0, petals: 5, ...flowerPalette[3], phase: 3.1 },
      { bx: 0.4, by: 0.8, h: 9.8, lean: -0.4, r: 4.7, petals: 6, ...flowerPalette[4], phase: 0.9 },
      { bx: -4.4, by: 2.6, h: 7.4, lean: -1.1, r: 3.9, petals: 5, ...flowerPalette[5], phase: 4.0 },
      { bx: 5.0, by: 2.8, h: 7.2, lean: 1.2, r: 3.9, petals: 5, ...flowerPalette[6], phase: 5.1 }
    ];

    flowerData.forEach(f => {
      const sway = Math.sin(deps.getFountainAnimPhase() * 0.65 + tileSeed + f.phase) * breezeAmp;
      const hx = f.bx + f.lean + sway;
      const hy = f.by - f.h;
      const ctrlX = f.bx + (f.lean + sway) * 0.35;
      const ctrlY = f.by - f.h * 0.52;

      // Curved organic stem
      ctx.strokeStyle = '#1b8a4e';
      ctx.lineWidth = 1.65;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(f.bx, f.by);
      ctx.quadraticCurveTo(ctrlX, ctrlY, hx, hy);
      ctx.stroke();

      ctx.strokeStyle = '#55efc4';
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(f.bx - 0.3, f.by - 0.6);
      ctx.quadraticCurveTo(ctrlX - 0.3, ctrlY, hx - 0.25, hy + 1.0);
      ctx.stroke();

      // Tiny stem side leaf
      const leafSide = f.lean >= 0 ? -1 : 1;
      drawPointedLeaf(
        (f.bx + hx) * 0.5,
        (f.by + hy) * 0.5 + 0.8,
        leafSide > 0 ? -0.45 : -2.65,
        4.2,
        1.5,
        '#2ecc71',
        'rgba(220,255,220,0.45)'
      );

      // Blossom rosette
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(sway * 0.06);

      // Subtle petal underside shadow for depth
      ctx.fillStyle = f.shade;
      for (let p = 0; p < f.petals; p++) {
        const a = (p / f.petals) * Math.PI * 2 - Math.PI * 0.5;
        const px = Math.cos(a) * f.r * 0.56;
        const py = Math.sin(a) * f.r * 0.48 + 0.65;
        ctx.beginPath();
        ctx.ellipse(px, py, f.r * 0.46, f.r * 0.36, a, 0, Math.PI * 2);
        ctx.fill();
      }

      // Main vivid petals
      ctx.fillStyle = f.c;
      for (let p = 0; p < f.petals; p++) {
        const a = (p / f.petals) * Math.PI * 2 - Math.PI * 0.5;
        const px = Math.cos(a) * f.r * 0.56;
        const py = Math.sin(a) * f.r * 0.48;
        ctx.beginPath();
        ctx.ellipse(px, py, f.r * 0.45, f.r * 0.35, a, 0, Math.PI * 2);
        ctx.fill();
      }

      // Upper sunlit petal highlights
      ctx.fillStyle = f.hi;
      for (let p = 0; p < f.petals; p++) {
        const a = (p / f.petals) * Math.PI * 2 - Math.PI * 0.5;
        if (Math.sin(a) > 0.35) continue;
        const px = Math.cos(a) * f.r * 0.62;
        const py = Math.sin(a) * f.r * 0.52 - 0.35;
        ctx.beginPath();
        ctx.ellipse(px, py, f.r * 0.24, f.r * 0.15, a, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm shaded blossom center & bright pollen glint
      ctx.fillStyle = 'rgba(90, 48, 12, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0.35, f.r * 0.34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = f.center;
      ctx.beginPath();
      ctx.arc(0, 0, f.r * 0.32, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(-f.r * 0.09, -f.r * 0.09, f.r * 0.11, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });

    // Delicate baby's-breath micro-blossoms & buds for storybook fullness
    const microBuds = [
      { x: -10.8, y: -4.2, c: '#ffeaa7', r: 1.2 },
      { x: -0.8, y: -13.6, c: '#ffd0e3', r: 1.15 },
      { x: 7.4, y: -9.8, c: '#ffffff', r: 1.1 },
      { x: 11.4, y: -3.2, c: '#dfe6e9', r: 1.15 },
      { x: 0.6, y: -4.0, c: '#ffeaa7', r: 1.05 }
    ];
    microBuds.forEach((b, idx) => {
      const sway = Math.sin(deps.getFountainAnimPhase() * 0.72 + tileSeed + idx * 1.3) * breezeAmp * 0.55;
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc(b.x + sway, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Delicate winter snow dusting on border stones & foliage pockets (keeps blooms peeking out)
    if (deps.getSnowGroundCover() > 0.005) {
      const m = 0.55 + 0.45 * Math.pow(deps.getSnowGroundCover(), 0.72);
      ctx.save();
      ctx.globalAlpha = 0.86 * deps.getSnowGroundCover();
      ctx.fillStyle = '#f5fbff';
      borderStones.forEach(st => {
        ctx.save();
        ctx.translate(st.x, st.y - 0.95);
        ctx.rotate(st.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, st.rx * 0.78 * m, st.ry * 0.52 * m, 0, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
      // Soft snow tufts nestled in garden soil
      [
        { x: -6.8, y: 1.8, rx: 3.4 * m, ry: 1.5 * m },
        { x: 5.8, y: 2.2, rx: 3.2 * m, ry: 1.4 * m },
        { x: 0.4, y: -1.6, rx: 3.0 * m, ry: 1.3 * m }
      ].forEach(p => {
        ctx.fillStyle = 'rgba(245, 251, 255, 0.72)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    ctx.restore();
  }


  function drawWaterFountain(gx: number, gy: number, colorId?: string): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const variant = resolveDecorColorVariant('fountain', colorId);
    const isMarble = variant.id === 'marble';
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    // Grounded soft shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 5.5, 24, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted stone base plinth
    const baseGrad = ctx.createLinearGradient(-21, 0, 21, 0);
    baseGrad.addColorStop(0, isMarble ? '#99a5b2' : variant.dark);
    baseGrad.addColorStop(0.32, isMarble ? '#dce3ea' : variant.secondary);
    baseGrad.addColorStop(0.7, isMarble ? '#bfc8d2' : variant.primary);
    baseGrad.addColorStop(1, isMarble ? '#7f8c99' : variant.dark);
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.ellipse(0, 3.2, 21, 10.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Outer basin vertical wall
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2.2, 19.5, 9.2, 0, 0, Math.PI);
    ctx.lineTo(-19.5, -2.5);
    ctx.ellipse(0, -2.5, 19.5, 9.2, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isMarble ? '#6c7a89' : variant.dark;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Beveled outer rim
    ctx.fillStyle = isMarble ? '#eef3f7' : variant.secondary;
    ctx.strokeStyle = isMarble ? '#9aa7b4' : variant.dark;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -2.5, 19.5, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Recessed inner basin wall
    ctx.fillStyle = isMarble ? '#7f8fa6' : variant.dark;
    ctx.beginPath();
    ctx.ellipse(0, -2.2, 16.5, 7.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Layered water pool
    const waterGrad = ctx.createRadialGradient(-3, -3.5, 2, 0, -2, 16);
    waterGrad.addColorStop(0, isMarble ? '#48dbfb' : variant.accent);
    waterGrad.addColorStop(0.55, '#0984e3');
    waterGrad.addColorStop(1, '#0652dd');
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.ellipse(0, -1.6, 15.6, 7.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Two staggered concentric animated ripples
    for (let r = 0; r < 2; r++) {
      const cycle = ((deps.getFountainAnimPhase() * 0.28 + r * 0.5) % 1);
      const radX = 4.2 + cycle * 10.6;
      const radY = radX * 0.45;
      ctx.strokeStyle = `rgba(225, 248, 255, ${(1 - cycle) * 0.65})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, -1.6, radX, radY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle sunlit shimmer highlight on basin water
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-4.5, -2.5, 5.5, 2.1, -0.15, Math.PI * 1.05, Math.PI * 1.85);
    ctx.stroke();

    // Fluted center stone column
    const colGrad = ctx.createLinearGradient(-4.5, 0, 4.5, 0);
    colGrad.addColorStop(0, isMarble ? '#9aa7b4' : variant.dark);
    colGrad.addColorStop(0.35, isMarble ? '#f5f8fa' : variant.secondary);
    colGrad.addColorStop(0.75, isMarble ? '#cfd8e0' : variant.primary);
    colGrad.addColorStop(1, isMarble ? '#83919e' : variant.dark);
    ctx.fillStyle = colGrad;
    ctx.beginPath();
    ctx.moveTo(-4.8, -1.5);
    ctx.lineTo(-3.6, -24.5);
    ctx.lineTo(3.6, -24.5);
    ctx.lineTo(4.8, -1.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isMarble ? '#7e8c99' : variant.dark;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Decorative carved pedestal base ring
    ctx.fillStyle = isMarble ? '#e6edf2' : variant.secondary;
    ctx.beginPath();
    ctx.ellipse(0, -2.2, 6.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mid-tier sculpted saucer bowl underside
    ctx.fillStyle = isMarble ? '#a5b2bf' : variant.primary;
    ctx.beginPath();
    ctx.ellipse(0, -16.8, 10.8, 4.8, 0, 0, Math.PI);
    ctx.quadraticCurveTo(-5, -12.5, 0, -12.2);
    ctx.quadraticCurveTo(5, -12.5, 10.8, -16.8);
    ctx.closePath();
    ctx.fill();

    // Mid-tier saucer rim
    ctx.fillStyle = isMarble ? '#f1f5f8' : variant.secondary;
    ctx.strokeStyle = isMarble ? '#8b99a7' : variant.dark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -17.4, 11.4, 5.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Mid-tier water pool
    const midWaterGrad = ctx.createRadialGradient(-2, -18, 1, 0, -17.4, 9.5);
    midWaterGrad.addColorStop(0, isMarble ? '#74f0ff' : (variant.glow || variant.accent));
    midWaterGrad.addColorStop(1, '#0984e3');
    ctx.fillStyle = midWaterGrad;
    ctx.beginPath();
    ctx.ellipse(0, -17.4, 9.2, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Upper tier neck + carved crown finial
    ctx.fillStyle = colGrad;
    ctx.beginPath();
    ctx.moveTo(-2.8, -17.6);
    ctx.lineTo(-2.1, -28.5);
    ctx.lineTo(2.1, -28.5);
    ctx.lineTo(2.8, -17.6);
    ctx.closePath();
    ctx.fill();

    // Top small saucer & brass nozzle
    ctx.fillStyle = isMarble ? '#eef3f7' : variant.secondary;
    ctx.strokeStyle = isMarble ? '#8b99a7' : variant.dark;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, -27.2, 5.2, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.arc(0, -29.6, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // 4 Lower cascading parabolic water arcs (mid bowl -> main basin)
    const lowerStreams = [
      { sx: -9.5, sy: -16.4, cx: -13.5, cy: -11.5, ex: -12.6, ey: -1.8 },
      { sx: 9.5, sy: -16.4, cx: 13.5, cy: -11.5, ex: 12.6, ey: -1.8 },
      { sx: -4.2, sy: -14.2, cx: -6.8, cy: -8.5, ex: -6.2, ey: 0.4 },
      { sx: 4.2, sy: -14.2, cx: 6.8, cy: -8.5, ex: 6.2, ey: 0.4 }
    ];
    lowerStreams.forEach((st, idx) => {
      const shimmer = 0.58 + 0.32 * Math.sin(deps.getFountainAnimPhase() * 2.1 + idx * 1.4);
      ctx.strokeStyle = `rgba(148, 226, 255, ${shimmer})`;
      ctx.lineWidth = 1.65;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(st.sx, st.sy);
      ctx.quadraticCurveTo(st.cx, st.cy, st.ex, st.ey);
      ctx.stroke();

      // Animated water droplet sliding down arc
      const t = (deps.getFountainAnimPhase() * 0.55 + idx * 0.25) % 1;
      const omt = 1 - t;
      const dx = omt * omt * st.sx + 2 * omt * t * st.cx + t * t * st.ex;
      const dy = omt * omt * st.sy + 2 * omt * t * st.cy + t * t * st.ey;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(dx, dy, 1.15, 0, Math.PI * 2);
      ctx.fill();
    });

    // 4 Upper cascading parabolic water arcs (crown -> mid bowl)
    const upperStreams = [
      { sx: -1.4, sy: -30.2, cx: -6.4, cy: -34.2, ex: -7.6, ey: -17.6 },
      { sx: 1.4, sy: -30.2, cx: 6.4, cy: -34.2, ex: 7.6, ey: -17.6 },
      { sx: -0.7, sy: -30.2, cx: -3.2, cy: -32.6, ex: -3.6, ey: -16.6 },
      { sx: 0.7, sy: -30.2, cx: 3.2, cy: -32.6, ex: 3.6, ey: -16.6 }
    ];
    upperStreams.forEach((st, idx) => {
      const shimmer = 0.68 + 0.28 * Math.cos(deps.getFountainAnimPhase() * 2.4 + idx);
      ctx.strokeStyle = `rgba(205, 244, 255, ${shimmer})`;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(st.sx, st.sy);
      ctx.quadraticCurveTo(st.cx, st.cy, st.ex, st.ey);
      ctx.stroke();
    });

    // Bubbling top water plume + mist sparkles
    const jetHeight = 3.2 + Math.sin(deps.getFountainAnimPhase() * 2.4) * 2.2;
    ctx.fillStyle = 'rgba(230, 250, 255, 0.92)';
    ctx.beginPath();
    ctx.ellipse(0, -32.2 - jetHeight * 0.5, 2.4, 2.2 + jetHeight * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    const sparkOffsets = [
      { x: -3.2, y: -33.5 - ((deps.getFountainAnimPhase() * 2.2) % 3) },
      { x: 3.0, y: -32.8 - (((deps.getFountainAnimPhase() * 2.2) + 1.5) % 3) },
      { x: 0.4, y: -35.8 - jetHeight * 0.6 }
    ];
    sparkOffsets.forEach(sp => {
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 1.05, 0, Math.PI * 2);
      ctx.fill();
    });

    // Soft snow pillows clinging to marble fountain rims while water continues flowing
    if (deps.getSnowGroundCover() > 0.005) {
      const m = 0.55 + 0.45 * Math.pow(deps.getSnowGroundCover(), 0.72);
      ctx.save();
      ctx.globalAlpha = 0.9 * deps.getSnowGroundCover();
      const rimPatches = [
        { x: -16.2, y: -3.2, rx: 4.1 * m, ry: 1.7 * m, rot: -0.35 },
        { x: 16.0, y: -3.0, rx: 4.2 * m, ry: 1.7 * m, rot: 0.35 },
        { x: -8.6, y: 5.3, rx: 4.6 * m, ry: 1.65 * m, rot: 0.22 },
        { x: 8.8, y: 5.2, rx: 4.5 * m, ry: 1.65 * m, rot: -0.22 },
        { x: 0, y: 6.4, rx: 4.8 * m, ry: 1.55 * m, rot: 0 },
        { x: -9.6, y: -17.6, rx: 2.7 * m, ry: 1.25 * m, rot: -0.2 },
        { x: 9.6, y: -17.6, rx: 2.7 * m, ry: 1.25 * m, rot: 0.2 },
        { x: 0, y: -13.0, rx: 3.4 * m, ry: 1.2 * m, rot: 0 }
      ];
      rimPatches.forEach(rp => {
        ctx.save();
        ctx.translate(rp.x, rp.y);
        ctx.rotate(rp.rot);
        ctx.fillStyle = '#d8ecfb';
        ctx.beginPath();
        ctx.ellipse(0, 0.45, rp.rx, rp.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, 0, rp.rx * 0.9, rp.ry * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    }

    ctx.restore();
  }

  function drawHydrantBody(isGold: boolean, variant?: DecorColorVariant): void {
    const useCustom = Boolean(variant && ((isGold && variant.id !== 'gold') || (!isGold && variant.id !== 'classic')));
    const vDark = useCustom && variant ? variant.dark : (isGold ? '#855806' : '#741616');
    const vPrimary = useCustom && variant ? variant.primary : (isGold ? '#ffd32a' : '#e02f2f');
    const vSecondary = useCustom && variant ? variant.secondary : (isGold ? '#fff4b8' : '#ff6b6b');
    const vAccent = useCustom && variant ? variant.accent : (isGold ? '#ffe97f' : '#e6c25b');
    const vStroke = useCustom && variant ? variant.dark : (isGold ? '#734d06' : '#5e1111');

    // Bolted cast-iron / gold octagonal anchor flange plate
    ctx.fillStyle = vDark;
    ctx.strokeStyle = vStroke;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, 2.2, 10.6, 4.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = useCustom ? vPrimary : (isGold ? '#d49d1b' : '#b22222');
    ctx.beginPath();
    ctx.ellipse(0, 0.9, 9.4, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base anchor bolts
    ctx.fillStyle = isGold ? '#fff3b0' : '#dcdde1';
    [-7.2, -3.6, 3.6, 7.2].forEach(bx => {
      ctx.beginPath();
      ctx.arc(bx, 1.3 + (Math.abs(bx) < 5 ? 1.5 : 0.2), 0.95, 0, Math.PI * 2);
      ctx.fill();
    });

    // Tapered fluted cylinder barrel
    const bodyGrad = ctx.createLinearGradient(-7.2, 0, 7.2, 0);
    if (useCustom) {
      bodyGrad.addColorStop(0, vDark);
      bodyGrad.addColorStop(0.28, vSecondary);
      bodyGrad.addColorStop(0.56, vPrimary);
      bodyGrad.addColorStop(0.84, vDark);
      bodyGrad.addColorStop(1, vDark);
    } else if (isGold) {
      bodyGrad.addColorStop(0, '#855806');
      bodyGrad.addColorStop(0.26, '#fff4b8');
      bodyGrad.addColorStop(0.54, '#ffd32a');
      bodyGrad.addColorStop(0.82, '#cc9414');
      bodyGrad.addColorStop(1, '#7a5005');
    } else {
      bodyGrad.addColorStop(0, '#871616');
      bodyGrad.addColorStop(0.28, '#ff6b6b');
      bodyGrad.addColorStop(0.56, '#e02f2f');
      bodyGrad.addColorStop(0.84, '#b81d1d');
      bodyGrad.addColorStop(1, '#701010');
    }
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = vStroke;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(-7.2, 0.6);
    ctx.lineTo(-6.2, -21.0);
    ctx.lineTo(6.2, -21.0);
    ctx.lineTo(7.2, 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle vertical cast-iron fluting grooves
    ctx.strokeStyle = isGold ? 'rgba(115, 77, 6, 0.24)' : 'rgba(72, 10, 10, 0.25)';
    ctx.lineWidth = 0.75;
    [-3.2, 0, 3.2].forEach(fx => {
      ctx.beginPath();
      ctx.moveTo(fx, -19.5);
      ctx.lineTo(fx * 1.1, -2.5);
      ctx.stroke();
    });

    // Lower collar ring + upper shoulder flange
    const ringFill = useCustom ? vPrimary : (isGold ? '#e8b62c' : '#c92323');
    ctx.fillStyle = ringFill;
    ctx.strokeStyle = vStroke;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, -4.4, 7.6, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, -20.8, 7.9, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Twin 3D angled side hose nozzles + hanging chains
    const capMain = vAccent;
    const capEdge = useCustom ? vDark : (isGold ? '#8d620b' : '#96761d');
    [-1, 1].forEach(side => {
      // Short hanging chain loop from neck to side nozzle
      ctx.strokeStyle = isGold ? '#cfa020' : '#bdc3c7';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(side * 5.2, -19.5);
      ctx.quadraticCurveTo(side * 9.8, -11.5, side * 8.2, -14.2);
      ctx.stroke();

      // Nozzle collar sleeve
      ctx.fillStyle = useCustom ? vDark : (isGold ? '#bd8a12' : '#ad1c1c');
      ctx.fillRect(side < 0 ? -9.0 : 5.6, -16.8, 3.4, 5.4);

      // Brass/Gold threaded nozzle cap
      ctx.fillStyle = capMain;
      ctx.strokeStyle = capEdge;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(side * 9.0, -14.1, 2.4, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Nozzle lug nub
      ctx.fillStyle = '#fff5c2';
      ctx.beginPath();
      ctx.arc(side * 9.3, -14.1, 0.9, 0, Math.PI * 2);
      ctx.fill();
    });

    // Central prominent steamer port cap with pentagonal nut
    ctx.fillStyle = useCustom ? vDark : (isGold ? '#bd8a12' : '#9c1919');
    ctx.beginPath();
    ctx.arc(0, -12.6, 4.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = capMain;
    ctx.strokeStyle = capEdge;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, -12.6, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isGold ? '#fff7cc' : '#f7e097';
    ctx.beginPath();
    ctx.roundRect(-1.2, -13.8, 2.4, 2.4, 0.5);
    ctx.fill();

    // Scalloped ribbed domed bonnet cap
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = vStroke;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.arc(0, -21.2, 6.8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bonnet vertical ribs
    ctx.strokeStyle = isGold ? 'rgba(255, 250, 210, 0.45)' : 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, -21.2, 5.2, Math.PI * 1.15, Math.PI * 1.45);
    ctx.stroke();

    // Bonnet bolts along rim
    ctx.fillStyle = capMain;
    [-5.2, -2.0, 2.0, 5.2].forEach(bx => {
      ctx.beginPath();
      ctx.arc(bx, -20.5, 0.8, 0, Math.PI * 2);
      ctx.fill();
    });

    // Top pentagonal operating valve nut
    ctx.fillStyle = capMain;
    ctx.strokeStyle = capEdge;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.roundRect(-2.5, -30.4, 5.0, 3.1, 0.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9d6';
    ctx.fillRect(-1.5, -29.8, 1.4, 1.8);

    // Glossy specular sheen band on barrel
    ctx.fillStyle = isGold ? 'rgba(255, 255, 235, 0.36)' : 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.roundRect(-3.8, -19.0, 1.7, 13.5, 0.8);
    ctx.fill();

    // Cute snow cap hugging the hydrant bonnet & top valve nut
    if (deps.getSnowGroundCover() > 0.005) {
      const m = 0.55 + 0.45 * Math.pow(deps.getSnowGroundCover(), 0.72);
      ctx.save();
      ctx.globalAlpha = 0.94 * deps.getSnowGroundCover();
      ctx.fillStyle = '#d4eaf9';
      ctx.beginPath();
      ctx.arc(0, -21.5, 6.95 * (0.72 + 0.28 * m), Math.PI * 1.04, Math.PI * 1.96);
      ctx.quadraticCurveTo(3.2 * m, -22.8, 0, -23.4);
      ctx.quadraticCurveTo(-3.2 * m, -22.8, -6.95 * (0.72 + 0.28 * m), -22.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, -25.6, 5.7 * m, 2.7 * m, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny snow puff perched on top valve nut
      ctx.beginPath();
      ctx.ellipse(0, -30.7, 2.8 * m, 1.45 * m, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFireHydrant(gx: number, gy: number, colorId?: string): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const snowStep = Math.round(deps.getSnowGroundCover() * 40);
    const variant = resolveDecorColorVariant('hydrant', colorId);
    drawCachedLocalSprite(
      `hydrant|c${variant.id}|sn${snowStep}`,
      pos.x,
      pos.y,
      scale,
      { minX: -18, minY: -40, maxX: 18, maxY: 14 },
      () => {
        // Grounded shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.beginPath();
        ctx.ellipse(0, 4.0, 13.0, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();

        drawHydrantBody(false, variant);
      }
    );
  }

  function drawGoldenFireHydrant(gx: number, gy: number, colorId?: string): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const snowStep = Math.round(deps.getSnowGroundCover() * 40);
    const variant = resolveDecorColorVariant('goldenHydrant', colorId);

    drawCachedLocalSprite(
      `golden_hydrant|c${variant.id}|sn${snowStep}`,
      pos.x,
      pos.y,
      scale,
      { minX: -34, minY: -46, maxX: 34, maxY: 22 },
      () => {
        // Prestige warm golden aura
        const aura = ctx.createRadialGradient(0, -12, 3, 0, -12, 30);
        aura.addColorStop(0, 'rgba(255, 228, 118, 0.38)');
        aura.addColorStop(0.6, 'rgba(255, 210, 70, 0.14)');
        aura.addColorStop(1, 'rgba(255, 215, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, -12, 30, 0, Math.PI * 2);
        ctx.fill();

        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(0, 5.2, 16.5, 7.8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dual-stepped ivory marble monument plinth with gold trim
        ctx.fillStyle = '#aebbc7';
        ctx.strokeStyle = '#7b8a97';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(0, 3.2, 15.0, 6.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#eef3f7';
        ctx.beginPath();
        ctx.ellipse(0, 1.4, 14.2, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = variant.id === 'gold' ? '#e2b128' : variant.primary;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(0, 0.4, 12.6, 5.4, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(0, -0.8, 11.8, 5.0, 0, 0, Math.PI * 2);
        ctx.fill();

        // Elevated sculpted monument hydrant on plinth
        ctx.save();
        ctx.translate(0, -2.8);
        drawHydrantBody(true, variant);
        ctx.restore();
      }
    );

    // Gentle animated 4-point star sparkles drawn live over cached golden hydrant sprite
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);
    const sparkles = [
      { x: -11.0, y: -27.5, phase: 0 },
      { x: 11.4, y: -20.0, phase: 2.1 },
      { x: 2.2, y: -35.8, phase: 4.2 }
    ];
    sparkles.forEach(sp => {
      const pulse = Math.max(0, Math.sin(deps.getFountainAnimPhase() * 1.6 + sp.phase));
      if (pulse < 0.12) return;
      const r = 3.8 * pulse;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.fillStyle = `rgba(255, 252, 215, ${0.42 + pulse * 0.58})`;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.quadraticCurveTo(0, 0, 0, r);
      ctx.quadraticCurveTo(0, 0, -r, 0);
      ctx.quadraticCurveTo(0, 0, 0, -r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();
  }

  function drawDogSlide(gx: number, gy: number, colorId?: string, rotation?: DecorRotation): void {
    const basis = getSlideBasis(gx, gy, rotation);
    const pStart = gridToScreen(basis.startGx, basis.startGy);
    const pEnd = gridToScreen(basis.startGx + basis.dirGx, basis.startGy + basis.dirGy);
    const pSide = gridToScreen(basis.startGx + basis.sideGx, basis.startGy + basis.sideGy);
    const scale = getScale();
    const variant = resolveDecorColorVariant('slide', colorId);
    const frameMain = variant.accent;
    const frameDark = variant.glow || '#1b4f72';
    const frameLight = variant.id === 'classic' ? '#5dade2' : variant.accent;
    const chuteLight = variant.secondary;
    const chuteMid = variant.primary;
    const chuteDark = variant.dark;

    const dirX = pEnd.x - pStart.x;
    const dirY = pEnd.y - pStart.y;
    const sideX = pSide.x - pStart.x;
    const sideY = pSide.y - pStart.y;
    const deckH = 38 * scale;
    const chuteHalfW = 7.8 * scale;

    // Perpendicular lateral screen vector for 3D width across any rotation
    const len = Math.max(1, Math.hypot(dirX, dirY));
    const ux = dirX / len;
    const uy = dirY / len;
    // Use gently foreshortened isometric lateral offset
    const latX = -uy * chuteHalfW * 0.68;
    const latY = ux * chuteHalfW * 0.42;

    const towerCenter = { x: pStart.x + dirX * 0.14, y: pStart.y + dirY * 0.14 };
    const ladderFoot = { x: pStart.x - dirX * 0.24, y: pStart.y - dirY * 0.24 };
    const deckTop = { x: towerCenter.x, y: towerCenter.y - deckH };
    const chuteCtrl = { x: pStart.x + dirX * 0.62, y: pStart.y + dirY * 0.62 - deckH * 0.24 };
    const chuteFoot = { x: pEnd.x + dirX * 0.16, y: pEnd.y + dirY * 0.16 - 2 * scale };

    ctx.save();

    // Single unified rounded isometric ground shadow spanning ladder, tower, and chute
    const shA = { x: ladderFoot.x - dirX * 0.02 + 2.5 * scale, y: ladderFoot.y - dirY * 0.02 + 3.5 * scale };
    const shB = { x: chuteFoot.x + dirX * 0.02 + 2.5 * scale, y: chuteFoot.y + dirY * 0.02 + 5 * scale };
    const swX = sideX * 0.23;
    const swY = sideY * 0.23;
    const capX = dirX * 0.11;
    const capY = dirY * 0.11;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.moveTo(shA.x + swX, shA.y + swY);
    ctx.lineTo(shB.x + swX, shB.y + swY);
    ctx.quadraticCurveTo(shB.x + capX + swX * 0.55, shB.y + capY + swY * 0.55, shB.x + capX, shB.y + capY);
    ctx.quadraticCurveTo(shB.x + capX - swX * 0.55, shB.y + capY - swY * 0.55, shB.x - swX, shB.y - swY);
    ctx.lineTo(shA.x - swX, shA.y - swY);
    ctx.quadraticCurveTo(shA.x - capX - swX * 0.55, shA.y - capY - swY * 0.55, shA.x - capX, shA.y - capY);
    ctx.quadraticCurveTo(shA.x - capX + swX * 0.55, shA.y - capY + swY * 0.55, shA.x + swX, shA.y + swY);
    ctx.closePath();
    ctx.fill();

    // Tubular A-frame support legs & cross-braces
    const drawFramePipe = (x1: number, y1: number, x2: number, y2: number, width: number, color = frameMain): void => {
      ctx.strokeStyle = frameDark;
      ctx.lineWidth = width + 1.6 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    // Back & front vertical tower posts
    drawFramePipe(towerCenter.x - latX, towerCenter.y - latY + 2 * scale, deckTop.x - latX, deckTop.y - latY, 3.2 * scale, frameMain);
    drawFramePipe(towerCenter.x + latX, towerCenter.y + latY + 2 * scale, deckTop.x + latX, deckTop.y + latY, 3.2 * scale, frameLight);

    // Horizontal stabilizer bar between tower legs
    drawFramePipe(
      towerCenter.x - latX,
      towerCenter.y - latY - deckH * 0.42,
      towerCenter.x + latX,
      towerCenter.y + latY - deckH * 0.42,
      2.4 * scale,
      frameMain
    );

    // Rear angled climbing ladder side rails
    drawFramePipe(ladderFoot.x - latX, ladderFoot.y - latY + 2 * scale, deckTop.x - latX, deckTop.y - latY, 2.8 * scale, frameMain);
    drawFramePipe(ladderFoot.x + latX, ladderFoot.y + latY + 2 * scale, deckTop.x + latX, deckTop.y + latY, 2.8 * scale, frameLight);

    // 4 crisp climbing rungs
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      const rx = ladderFoot.x + (deckTop.x - ladderFoot.x) * t;
      const ry = ladderFoot.y + (deckTop.y - ladderFoot.y) * t;
      drawFramePipe(rx - latX, ry - latY, rx + latX, ry + latY, 2.2 * scale, frameLight);
    }

    // Back safety handrail arch on top platform
    drawFramePipe(
      deckTop.x - latX,
      deckTop.y - latY,
      deckTop.x - latX,
      deckTop.y - latY - 10 * scale,
      2.4 * scale,
      frameMain
    );
    drawFramePipe(
      deckTop.x - latX,
      deckTop.y - latY - 10 * scale,
      deckTop.x - latX + dirX * 0.14,
      deckTop.y - latY + dirY * 0.14 - 7 * scale,
      2.4 * scale,
      frameMain
    );

    // Top landing deck platform
    const deckFront = { x: deckTop.x + dirX * 0.14, y: deckTop.y + dirY * 0.14 };
    ctx.fillStyle = frameMain;
    ctx.strokeStyle = frameDark;
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.moveTo(deckTop.x - latX, deckTop.y - latY);
    ctx.lineTo(deckTop.x + latX, deckTop.y + latY);
    ctx.lineTo(deckFront.x + latX, deckFront.y + latY + 2 * scale);
    ctx.lineTo(deckFront.x - latX, deckFront.y - latY + 2 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sweeping glossy chute underside rim (gives real 3D thickness)
    const rimDrop = 4.6 * scale;
    ctx.fillStyle = chuteDark;
    ctx.beginPath();
    ctx.moveTo(deckFront.x - latX, deckFront.y - latY + rimDrop);
    ctx.quadraticCurveTo(chuteCtrl.x - latX, chuteCtrl.y - latY + rimDrop, chuteFoot.x - latX, chuteFoot.y - latY + rimDrop * 0.65);
    ctx.lineTo(chuteFoot.x + latX, chuteFoot.y + latY + rimDrop * 0.65);
    ctx.quadraticCurveTo(chuteCtrl.x + latX, chuteCtrl.y + latY + rimDrop, deckFront.x + latX, deckFront.y + latY + rimDrop);
    ctx.closePath();
    ctx.fill();

    // Main glossy chute bed
    const chuteGrad = ctx.createLinearGradient(deckFront.x, deckFront.y, chuteFoot.x, chuteFoot.y);
    chuteGrad.addColorStop(0, chuteLight);
    chuteGrad.addColorStop(0.5, chuteMid);
    chuteGrad.addColorStop(1, chuteMid);
    ctx.fillStyle = chuteGrad;
    ctx.strokeStyle = chuteDark;
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.moveTo(deckFront.x - latX, deckFront.y - latY);
    ctx.quadraticCurveTo(chuteCtrl.x - latX, chuteCtrl.y - latY, chuteFoot.x - latX, chuteFoot.y - latY);
    ctx.lineTo(chuteFoot.x + latX, chuteFoot.y + latY);
    ctx.quadraticCurveTo(chuteCtrl.x + latX, chuteCtrl.y + latY, deckFront.x + latX, deckFront.y + latY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular sunny shine stripe down center of chute
    ctx.strokeStyle = 'rgba(255, 253, 240, 0.56)';
    ctx.lineWidth = 3.2 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(deckFront.x, deckFront.y + 1 * scale);
    ctx.quadraticCurveTo(chuteCtrl.x, chuteCtrl.y, chuteFoot.x - dirX * 0.06, chuteFoot.y - dirY * 0.06);
    ctx.stroke();

    // Raised side guardrails along both chute edges
    [-1, 1].forEach(side => {
      const sx = side * latX;
      const sy = side * latY;
      ctx.strokeStyle = chuteDark;
      ctx.lineWidth = 3.4 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(deckFront.x + sx, deckFront.y + sy - 2.6 * scale);
      ctx.quadraticCurveTo(chuteCtrl.x + sx, chuteCtrl.y + sy - 2.6 * scale, chuteFoot.x + sx, chuteFoot.y + sy - 1.2 * scale);
      ctx.stroke();

      ctx.strokeStyle = side > 0 ? chuteLight : chuteMid;
      ctx.lineWidth = 2.1 * scale;
      ctx.beginPath();
      ctx.moveTo(deckFront.x + sx, deckFront.y + sy - 2.8 * scale);
      ctx.quadraticCurveTo(chuteCtrl.x + sx, chuteCtrl.y + sy - 2.8 * scale, chuteFoot.x + sx, chuteFoot.y + sy - 1.4 * scale);
      ctx.stroke();
    });

    // Fresh snow pad resting on the top platform & frosted chute rails
    if (deps.getSnowGroundCover() > 0.005) {
      const m = 0.55 + 0.45 * Math.pow(deps.getSnowGroundCover(), 0.72);
      ctx.save();
      ctx.globalAlpha = 0.9 * deps.getSnowGroundCover();
      const deckMidX = (deckTop.x + deckFront.x) * 0.5;
      const deckMidY = (deckTop.y + deckFront.y) * 0.5;
      ctx.fillStyle = '#f5fbff';
      ctx.beginPath();
      ctx.moveTo(deckMidX + (deckTop.x - deckMidX - latX * 0.88) * m, deckMidY + (deckTop.y - deckMidY - latY * 0.88) * m);
      ctx.lineTo(deckMidX + (deckTop.x - deckMidX + latX * 0.88) * m, deckMidY + (deckTop.y - deckMidY + latY * 0.88) * m);
      ctx.lineTo(deckMidX + (deckFront.x - deckMidX + latX * 0.88) * m, deckMidY + (deckFront.y - deckMidY + latY * 0.88) * m);
      ctx.lineTo(deckMidX + (deckFront.x - deckMidX - latX * 0.88) * m, deckMidY + (deckFront.y - deckMidY - latY * 0.88) * m);
      ctx.closePath();
      ctx.fill();

      // Light snow frosting along both chute guardrails
      [-1, 1].forEach(side => {
        const sx = side * latX;
        const sy = side * latY;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.lineWidth = (1.5 + 0.9 * m) * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(deckFront.x + sx, deckFront.y + sy - 3.3 * scale);
        ctx.quadraticCurveTo(chuteCtrl.x + sx, chuteCtrl.y + sy - 3.3 * scale, chuteFoot.x + sx, chuteFoot.y + sy - 1.9 * scale);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Front safety handrail on top platform
    drawFramePipe(
      deckTop.x + latX,
      deckTop.y + latY,
      deckTop.x + latX,
      deckTop.y + latY - 10 * scale,
      2.6 * scale,
      frameLight
    );
    drawFramePipe(
      deckTop.x + latX,
      deckTop.y + latY - 10 * scale,
      deckFront.x + latX,
      deckFront.y + latY - 7 * scale,
      2.6 * scale,
      frameLight
    );

    ctx.restore();
  }

  function drawLampPost(gx: number, gy: number, colorId?: string): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const variant = resolveDecorColorVariant('lamp', colorId);
    const isIron = variant.id === 'iron';
    const glowStrength = Math.min(1, 0.24 + weatherWeights.twilight * 0.95 + weatherWeights.aurora * 0.96 + weatherWeights.rain * 0.52 + weatherWeights.heavyRain * 0.82 + weatherWeights.snow * 0.45);
    const snowStep = Math.round(deps.getSnowGroundCover() * 40);
    const glowStep = Math.round(glowStrength * 20);
    drawCachedLocalSprite(
      `lamp_post|c${variant.id}|sn${snowStep}|g${glowStep}`,
      pos.x,
      pos.y,
      scale,
      { minX: -38, minY: -62, maxX: 38, maxY: 24 },
      () => {

    // Warm golden ground pool (subtle in sunlight, rich in twilight & rain)
    const poolGrad = ctx.createRadialGradient(0, 2, 2, 0, 2, 34);
    poolGrad.addColorStop(0, `rgba(255, 224, 130, ${0.42 * glowStrength})`);
    poolGrad.addColorStop(0.55, `rgba(255, 198, 92, ${0.20 * glowStrength})`);
    poolGrad.addColorStop(1, 'rgba(255, 198, 92, 0)');
    ctx.fillStyle = poolGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2, 34, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 3.5, 9.5, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flared octagonal pedestal base
    ctx.fillStyle = isIron ? '#2c343c' : variant.primary;
    ctx.strokeStyle = isIron ? '#181d22' : variant.dark;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, 1.6, 7.2, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isIron ? '#39434d' : variant.primary;
    ctx.beginPath();
    ctx.moveTo(-4.4, 1.0);
    ctx.lineTo(-2.3, -9.0);
    ctx.lineTo(2.3, -9.0);
    ctx.lineTo(4.4, 1.0);
    ctx.closePath();
    ctx.fill();

    // Slender post + decorative mid collar
    ctx.fillStyle = isIron ? '#2d353e' : variant.primary;
    ctx.fillRect(-1.8, -32.0, 3.6, 24.0);
    ctx.fillStyle = isIron ? '#4e5b68' : variant.secondary;
    ctx.fillRect(-0.8, -32.0, 1.0, 24.0);

    ctx.fillStyle = isIron ? '#3e4a56' : variant.secondary;
    ctx.beginPath();
    ctx.ellipse(0, -18.0, 3.2, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ornamental scroll crossbar beneath lantern
    ctx.strokeStyle = isIron ? '#2c343c' : variant.dark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6.2, -31.5);
    ctx.lineTo(6.2, -31.5);
    ctx.stroke();

    // Lantern ambient glow bloom
    const lanternHalo = ctx.createRadialGradient(0, -37.2, 2, 0, -37.2, 21);
    lanternHalo.addColorStop(0, `rgba(255, 243, 176, ${0.72 * glowStrength})`);
    lanternHalo.addColorStop(0.5, `rgba(255, 204, 102, ${0.30 * glowStrength})`);
    lanternHalo.addColorStop(1, 'rgba(255, 204, 102, 0)');
    ctx.fillStyle = lanternHalo;
    ctx.beginPath();
    ctx.arc(0, -37.2, 21, 0, Math.PI * 2);
    ctx.fill();

    // Lantern glass housing (trapezoid)
    const glassGrad = ctx.createRadialGradient(0, -37.5, 1, 0, -37.5, 7);
    glassGrad.addColorStop(0, '#fffef0');
    glassGrad.addColorStop(0.55, isIron ? '#ffe588' : variant.accent);
    glassGrad.addColorStop(1, isIron ? '#f3b647' : (variant.glow || '#f3b647'));
    ctx.fillStyle = glassGrad;
    ctx.strokeStyle = isIron ? '#252c33' : variant.dark;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-3.6, -32.2);
    ctx.lineTo(-5.4, -41.5);
    ctx.lineTo(5.4, -41.5);
    ctx.lineTo(3.6, -32.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center vertical lantern mullion
    ctx.strokeStyle = isIron ? 'rgba(37, 44, 51, 0.72)' : variant.dark;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -32.2);
    ctx.lineTo(0, -41.5);
    ctx.stroke();

    // Peaked Victorian lantern cap + finial spire
    ctx.fillStyle = isIron ? '#242b32' : variant.dark;
    ctx.beginPath();
    ctx.moveTo(-6.6, -41.4);
    ctx.lineTo(0, -46.8);
    ctx.lineTo(6.6, -41.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -47.6, 1.35, 0, Math.PI * 2);
    ctx.fill();

    // Snow cap perched on the peaked Victorian lantern roof
    if (deps.getSnowGroundCover() > 0.005) {
      const m = 0.52 + 0.48 * Math.pow(deps.getSnowGroundCover(), 0.72);
      ctx.save();
      ctx.globalAlpha = 0.94 * deps.getSnowGroundCover();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-6.7 * m, -41.7);
      ctx.quadraticCurveTo(-3.4 * m, -45.4, 0, -47.6);
      ctx.quadraticCurveTo(3.4 * m, -45.4, 6.7 * m, -41.7);
      ctx.quadraticCurveTo(3.2 * m, -42.5, 0, -43.0);
      ctx.quadraticCurveTo(-3.2 * m, -42.5, -6.7 * m, -41.7);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -48.3, 1.35 * m, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
      }
    );
  }

  function drawCampfire(gx: number, gy: number, colorId?: string): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const variant = resolveDecorColorVariant('campfire', colorId);
    const isClassic = variant.id === 'classic';
    const t = deps.getFountainAnimPhase() * 1.55 + gx * 1.7 + gy * 2.3;
    const flicker = 0.88 + 0.12 * Math.sin(t * 2.8) + 0.06 * Math.cos(t * 5.3);
    const glowStrength = Math.min(
      1.15,
      (0.42 + weatherWeights.twilight * 0.72 + weatherWeights.aurora * 0.75 + weatherWeights.snow * 0.35 + weatherWeights.rain * 0.25) * flicker
    );

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    // Warm flickering firelight pool on the park tile
    const haloGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, 34);
    if (isClassic) {
      haloGrad.addColorStop(0, `rgba(255, 174, 66, ${(0.44 * glowStrength).toFixed(3)})`);
      haloGrad.addColorStop(0.55, `rgba(255, 118, 52, ${(0.20 * glowStrength).toFixed(3)})`);
      haloGrad.addColorStop(1, 'rgba(255, 118, 52, 0)');
    } else {
      ctx.save();
      ctx.globalAlpha = Math.min(0.42, 0.36 * glowStrength);
      haloGrad.addColorStop(0, variant.secondary);
      haloGrad.addColorStop(0.55, variant.primary);
      haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.restore();
    }
    ctx.fillStyle = haloGrad;
    ctx.save();
    if (!isClassic) ctx.globalAlpha = Math.min(0.52, 0.42 * glowStrength);
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 34, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Soft ground shadow
    ctx.fillStyle = 'rgba(18, 12, 8, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 3.6, 17.5, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Charred ash bed
    ctx.fillStyle = '#2d2622';
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 12.2, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Back stones of ring
    const ringStones = [
      { x: -11.5, y: -1.6, rx: 4.3, ry: 2.8, c: '#7f8c8d', top: '#b2bec3', back: true },
      { x: -5.2, y: -4.1, rx: 4.5, ry: 2.7, c: '#6d7a7d', top: '#a4b0b5', back: true },
      { x: 2.6, y: -4.2, rx: 4.6, ry: 2.7, c: '#7d8a8e', top: '#b8c3c7', back: true },
      { x: 10.6, y: -2.0, rx: 4.4, ry: 2.8, c: '#687579', top: '#9eaab0', back: true },
      { x: -12.2, y: 2.6, rx: 4.4, ry: 2.9, c: '#6e7b7e', top: '#a4b0b5', back: false },
      { x: -5.2, y: 5.5, rx: 4.8, ry: 3.0, c: '#7e8b8e', top: '#bac5c9', back: false },
      { x: 3.4, y: 5.5, rx: 4.8, ry: 3.0, c: '#69767a', top: '#9faab0', back: false },
      { x: 11.4, y: 2.6, rx: 4.5, ry: 2.9, c: '#79868a', top: '#aebbc0', back: false }
    ];

    const drawStone = (st: typeof ringStones[number]): void => {
      ctx.fillStyle = st.c;
      ctx.strokeStyle = '#3b4447';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(st.x, st.y, st.rx, st.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = st.top;
      ctx.beginPath();
      ctx.ellipse(st.x - 0.7, st.y - 0.7, st.rx * 0.62, st.ry * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();

      if (deps.getSnowGroundCover() > 0.06) {
        ctx.save();
        ctx.globalAlpha = 0.62 * deps.getSnowGroundCover();
        ctx.fillStyle = '#eef7ff';
        ctx.beginPath();
        ctx.ellipse(st.x - 0.5, st.y - 1.2, st.rx * 0.58, st.ry * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    ringStones.filter(s => s.back).forEach(drawStone);

    // Crossed timber logs
    const drawLog = (x1: number, y1: number, x2: number, y2: number, w: number, col: string): void => {
      ctx.strokeStyle = '#3d2112';
      ctx.lineWidth = w + 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    drawLog(-8.8, 2.2, 8.6, -2.5, 3.6, '#7c4829');
    drawLog(-8.2, -2.4, 8.8, 2.5, 3.6, '#935632');
    drawLog(-5.2, 3.0, 4.4, -3.4, 3.0, '#6a3b20');

    // Glowing hot coal heart
    const coalGrad = ctx.createRadialGradient(0, 0.2, 1, 0, 0.2, 8.5);
    coalGrad.addColorStop(0, isClassic ? '#fff3b0' : variant.accent);
    coalGrad.addColorStop(0.5, isClassic ? '#ff7b29' : variant.primary);
    coalGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coalGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0.2, 8.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated layered flames
    const sway1 = Math.sin(t * 2.6) * 2.2;
    const sway2 = Math.cos(t * 3.4 + 0.9) * 1.9;
    const tall = 20.5 + Math.sin(t * 4.1) * 2.6;

    // Outer flame
    const outerFlame = ctx.createLinearGradient(0, 2, 0, -tall);
    outerFlame.addColorStop(0, isClassic ? '#e84118' : variant.dark);
    outerFlame.addColorStop(0.55, isClassic ? '#ff7f24' : variant.primary);
    outerFlame.addColorStop(1, isClassic ? '#fbc531' : variant.secondary);
    ctx.fillStyle = outerFlame;
    ctx.beginPath();
    ctx.moveTo(-8.4, 0.5);
    ctx.quadraticCurveTo(-10.2, -8.5, -3.6 + sway2 * 0.5, -13.5);
    ctx.quadraticCurveTo(-1.2 + sway1 * 0.6, -18.0, sway1, -tall);
    ctx.quadraticCurveTo(3.8 + sway1 * 0.5, -16.2, 5.2 + sway2 * 0.4, -12.0);
    ctx.quadraticCurveTo(9.8, -7.2, 8.4, 0.5);
    ctx.quadraticCurveTo(0, 3.2, -8.4, 0.5);
    ctx.closePath();
    ctx.fill();

    // Mid tongue
    ctx.fillStyle = isClassic ? '#ffbe3d' : variant.secondary;
    ctx.beginPath();
    ctx.moveTo(-5.4, 0.6);
    ctx.quadraticCurveTo(-6.2, -6.5, -0.5 + sway2 * 0.55, -(tall * 0.76));
    ctx.quadraticCurveTo(5.6, -6.2, 5.2, 0.6);
    ctx.quadraticCurveTo(0, 2.2, -5.4, 0.6);
    ctx.closePath();
    ctx.fill();

    // Inner bright flame core
    ctx.fillStyle = isClassic ? '#fff9d6' : variant.accent;
    ctx.beginPath();
    ctx.moveTo(-2.7, 0.5);
    ctx.quadraticCurveTo(-2.8, -4.4, sway1 * 0.35, -(tall * 0.42));
    ctx.quadraticCurveTo(2.8, -4.4, 2.7, 0.5);
    ctx.closePath();
    ctx.fill();

    // Front stones of ring (in front of log bases)
    ringStones.filter(s => !s.back).forEach(drawStone);

    // Rising glowing embers
    for (let i = 0; i < 5; i++) {
      const cyc = (t * 0.24 + i * 0.21) % 1;
      const ex = Math.sin(t * 1.4 + i * 2.3) * (4.5 + cyc * 6.5);
      const ey = -10 - cyc * 24;
      const alpha = Math.sin(cyc * Math.PI) * 0.92;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i % 2 === 0 ? (isClassic ? '#ffea8c' : variant.secondary) : (isClassic ? '#ff9440' : variant.primary);
      ctx.beginPath();
      ctx.arc(ex, ey, 1.35 * (1 - cyc * 0.45), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawWindmill(gx: number, gy: number, colorId?: string): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const variant = resolveDecorColorVariant('windmill', colorId);
    const isRed = variant.id === 'red';
    const windyBoost = weatherWeights.windy;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    // Grounded soft drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.beginPath();
    ctx.ellipse(2, 5.2, 18.5, 9.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Circular cobblestone foundation plinth
    ctx.fillStyle = '#8b939c';
    ctx.strokeStyle = '#4b525a';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(0, 2.8, 14.2, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#aeb6bf';
    ctx.beginPath();
    ctx.ellipse(0, 0.6, 13.4, 6.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tapered plaster tower body
    const bodyGrad = ctx.createLinearGradient(-11, -18, 11, -18);
    bodyGrad.addColorStop(0, isRed ? '#ded3bc' : variant.secondary);
    bodyGrad.addColorStop(0.45, isRed ? '#fff9eb' : '#ffffff');
    bodyGrad.addColorStop(1, isRed ? '#c9ba9e' : variant.secondary);
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = isRed ? '#6f5a44' : variant.dark;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-11.4, 0.8);
    ctx.lineTo(-7.6, -34.5);
    ctx.quadraticCurveTo(0, -37.2, 7.6, -34.5);
    ctx.lineTo(11.4, 0.8);
    ctx.quadraticCurveTo(0, 4.4, -11.4, 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Timber cross-banding trim
    ctx.strokeStyle = isRed ? '#7e5232' : variant.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-9.7, -14.8);
    ctx.quadraticCurveTo(0, -12.6, 9.7, -14.8);
    ctx.stroke();

    // Arched cottage door
    ctx.fillStyle = isRed ? '#7c4a27' : variant.accent;
    ctx.strokeStyle = isRed ? '#4a2b14' : variant.dark;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-3.4, 2.0);
    ctx.lineTo(-3.4, -5.8);
    ctx.arc(0, -5.8, 3.4, Math.PI, 0);
    ctx.lineTo(3.4, 2.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f6c85f';
    ctx.beginPath();
    ctx.arc(1.7, -2.5, 0.7, 0, Math.PI * 2);
    ctx.fill();

    // Small warm loft window
    ctx.fillStyle = weatherWeights.twilight > 0.25 || weatherWeights.aurora > 0.25 ? '#ffeaa7' : '#d6eaf8';
    ctx.strokeStyle = isRed ? '#6d4425' : variant.dark;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, -21.2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Conical cap roof
    const capGrad = ctx.createLinearGradient(-10, -45, 10, -34);
    capGrad.addColorStop(0, isRed ? '#e57350' : variant.primary);
    capGrad.addColorStop(0.55, isRed ? '#c84b31' : variant.primary);
    capGrad.addColorStop(1, isRed ? '#8d301d' : variant.dark);
    ctx.fillStyle = capGrad;
    ctx.strokeStyle = isRed ? '#692214' : variant.dark;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-10.2, -33.2);
    ctx.quadraticCurveTo(0, -49.5, 0, -49.5);
    ctx.lineTo(10.2, -33.2);
    ctx.quadraticCurveTo(0, -30.0, -10.2, -33.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Roof snow cap in Snowfall
    if (deps.getSnowGroundCover() > 0.005) {
      const m = 0.52 + 0.48 * Math.pow(deps.getSnowGroundCover(), 0.72);
      ctx.save();
      ctx.globalAlpha = 0.94 * deps.getSnowGroundCover();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-8.8 * m, -35.8);
      ctx.quadraticCurveTo(-4.0 * m, -43.5, 0, -49.8);
      ctx.quadraticCurveTo(4.0 * m, -43.5, 8.8 * m, -35.8);
      ctx.quadraticCurveTo(0, -33.4, -8.8 * m, -35.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Windmill rotor hub & 4 rotating lattice sails
    const hubX = 2.0;
    const hubY = -33.2;
    const spin = deps.getWindmillSpinPhase() + gx * 0.7 + gy * 1.1;

    // Subtle swirling breeze arcs when Windy weather is active
    if (windyBoost > 0.06) {
      ctx.save();
      ctx.translate(hubX, hubY);
      ctx.strokeStyle = `rgba(224, 249, 255, ${(0.52 * windyBoost).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        const arcStart = spin * 1.1 + i * Math.PI;
        ctx.beginPath();
        ctx.arc(0, 0, 23.5, arcStart, arcStart + 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(hubX, hubY);
    ctx.rotate(spin);

    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);

      // Cream canvas sail panel
      ctx.fillStyle = 'rgba(255, 251, 238, 0.93)';
      ctx.strokeStyle = '#7e5232';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.rect(1.0, -21.5, 6.2, 16.2);
      ctx.fill();
      ctx.stroke();

      // Lattice crossbars on sail
      ctx.strokeStyle = 'rgba(126, 82, 50, 0.65)';
      ctx.lineWidth = 0.75;
      for (let r = -17.5; r <= -9.5; r += 4) {
        ctx.beginPath();
        ctx.moveTo(1.0, r);
        ctx.lineTo(7.2, r);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(4.1, -21.5);
      ctx.lineTo(4.1, -5.3);
      ctx.stroke();

      // Main wooden spar arm
      ctx.strokeStyle = '#633c1e';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -22.2);
      ctx.stroke();

      ctx.restore();
    }

    // Center brass/wood rotor cap
    ctx.fillStyle = '#5c361a';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6c85f';
    ctx.beginPath();
    ctx.arc(-0.5, -0.5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  function drawGazebo(gx: number, gy: number, colorId?: string, rotation?: DecorRotation): void {
    // Centered across a full 2x2 (4-tile) footprint using the camera-rotated 3D isometric projector
    const pos = gridToScreen(gx + 1.0, gy + 1.0);
    const scale = getScale();
    const variant = resolveDecorColorVariant('gazebo', colorId);
    const isCedar = variant.id === 'cedar';
    const gPrimary = isCedar ? '#b26e32' : variant.primary;
    const gLight = isCedar ? '#dda15e' : variant.secondary;
    const gDark = isCedar ? '#4e2b11' : variant.dark;
    const gRoofTop = isCedar ? '#c6652f' : variant.accent;
    const gRoofMid = isCedar ? '#9d471d' : variant.accent;
    const gRoofDark = isCedar ? '#753111' : variant.dark;
    const iso = createIsoProjector(normalizeDecorRotation(rotation) * (Math.PI / 4));
    const lightGlow = Math.min(
      1,
      0.38 + weatherWeights.twilight * 0.85 + weatherWeights.aurora * 0.88 + weatherWeights.snow * 0.38 + weatherWeights.rain * 0.38
    );
    const twinkle = 0.88 + 0.12 * Math.sin(deps.getFountainAnimPhase() * 1.5 + gx * 2.1 + gy * 1.7);

    // 8 octagonal vertices where edge 1 -> 2 faces straight forward (+v) for the open grand archway
    const octVerts = (r: number): Array<{ u: number; v: number }> => {
      const pts: Array<{ u: number; v: number }> = [];
      for (let i = 0; i < 8; i++) {
        const a = (i + 0.5) * (Math.PI / 4);
        pts.push({ u: Math.cos(a) * r, v: Math.sin(a) * r });
      }
      return pts;
    };

    const drawOctagonPrism = (
      rBottom: number,
      rTop: number,
      z0: number,
      z1: number,
      sideFill: string,
      topFill: string | null,
      stroke: string,
      lineWidth = 1.0,
      maxShade = 0.24
    ): void => {
      const vb = octVerts(rBottom);
      const vt = octVerts(rTop);
      const faces = Array.from({ length: 8 }, (_, i) => {
        const j = (i + 1) % 8;
        const midU = (vb[i].u + vb[j].u) * 0.5;
        const midV = (vb[i].v + vb[j].v) * 0.5;
        return { i, j, midU, midV, d: iso.depth(midU, midV) };
      }).sort((a, b) => a.d - b.d);

      for (const f of faces) {
        const quad = [
          iso.pt(vb[f.i].u, vb[f.i].v, z0),
          iso.pt(vb[f.j].u, vb[f.j].v, z0),
          iso.pt(vt[f.j].u, vt[f.j].v, z1),
          iso.pt(vt[f.i].u, vt[f.i].v, z1)
        ];
        iso.drawShadedPoly(quad, sideFill, f.midU, f.midV, stroke, lineWidth, maxShade);
      }
      if (topFill) {
        const topPoly = vt.map(p => iso.pt(p.u, p.v, z1));
        iso.poly(topPoly, topFill, stroke, lineWidth);
      }
    };

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    // 1. Grand octagonal ground shadow nestled cleanly inside the 4-tile footprint
    const shadowPts = octVerts(0.86).map(p => iso.pt(p.u + 0.03, p.v + 0.03, -1.0));
    iso.poly(shadowPts, 'rgba(18, 10, 6, 0.30)');

    // Warm golden ambient glow spilling onto the lawn around the pavilion
    const lawnGlowPos = iso.pt(0, 0.1, 0);
    const lawnGrad = ctx.createRadialGradient(lawnGlowPos.x, lawnGlowPos.y, 8, lawnGlowPos.x, lawnGlowPos.y, 70);
    lawnGrad.addColorStop(0, `rgba(255, 224, 134, ${(0.36 * lightGlow * twinkle).toFixed(3)})`);
    lawnGrad.addColorStop(0.55, `rgba(255, 192, 92, ${(0.14 * lightGlow).toFixed(3)})`);
    lawnGrad.addColorStop(1, 'rgba(255, 192, 92, 0)');
    ctx.fillStyle = lawnGrad;
    ctx.beginPath();
    ctx.ellipse(lawnGlowPos.x, lawnGlowPos.y, 70, 35, 0, 0, Math.PI * 2);
    ctx.fill();

    // Helper for the 2-tier grand front entry steps (+v side)
    const drawEntrySteps = (): void => {
      // Lower outer step
      iso.drawBox(-0.30, 0.30, 0.72, 0.90, 0, 3.4, {
        sideFill: isCedar ? '#8b5324' : gPrimary,
        topFill: isCedar ? '#cf9050' : gLight,
        stroke: gDark,
        lineWidth: 1.0,
        maxShade: 0.22
      });
      // Upper inner step
      iso.drawBox(-0.27, 0.27, 0.66, 0.81, 3.4, 6.8, {
        sideFill: isCedar ? '#9a5d29' : gPrimary,
        topFill: gLight,
        stroke: gDark,
        lineWidth: 1.0,
        maxShade: 0.20
      });
    };

    if (iso.camV < 0) {
      drawEntrySteps();
    }

    // 2. Warm sandstone octagonal curb foundation & raised timber deck
    drawOctagonPrism(0.80, 0.78, 0, 4.4, '#9a9083', '#b8ae9e', '#5a5248', 1.1, 0.24);
    const zDeck = 9.6;
    drawOctagonPrism(0.75, 0.75, 4.4, zDeck, isCedar ? '#8c5222' : gPrimary, isCedar ? '#cf8f4e' : gLight, gDark, 1.05, 0.24);

    // Rich deck planks & inlaid octagonal trim border
    ctx.strokeStyle = 'rgba(72, 36, 12, 0.22)';
    ctx.lineWidth = 0.75;
    for (let pv = -0.56; pv <= 0.56; pv += 0.14) {
      const halfSpan = Math.min(0.67, Math.sqrt(Math.max(0.05, 0.69 * 0.69 - pv * pv)));
      const a = iso.pt(-halfSpan, pv, zDeck);
      const b = iso.pt(halfSpan, pv, zDeck);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    const inlayPoly = octVerts(0.62).map(p => iso.pt(p.u, p.v, zDeck + 0.1));
    ctx.beginPath();
    ctx.moveTo(inlayPoly[0].x, inlayPoly[0].y);
    for (let i = 1; i < inlayPoly.length; i++) ctx.lineTo(inlayPoly[i].x, inlayPoly[i].y);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(248, 214, 158, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    if (iso.camV >= 0) {
      drawEntrySteps();
    }

    // 3. Depth-sorted octagonal columns, carved balustrade railings & ornate brackets
    const postRing = octVerts(0.67);
    const zEave = 43.0;
    const zRailTop = 21.8;
    const zRailBot = 12.0;

    const drawCarvedPost = (u: number, v: number): void => {
      const hw = 0.058;
      // Decorative timber plinth base
      iso.drawBox(u - hw * 1.35, u + hw * 1.35, v - hw * 1.35, v + hw * 1.35, zDeck, zDeck + 3.2, {
        sideFill: isCedar ? '#7f481d' : gDark,
        topFill: gPrimary,
        stroke: gDark,
        lineWidth: 0.85,
        maxShade: 0.22
      });
      // Main turned column shaft
      iso.drawBox(u - hw, u + hw, v - hw, v + hw, zDeck + 3.2, zEave - 2.4, {
        sideFill: gPrimary,
        topFill: gLight,
        stroke: gDark,
        lineWidth: 0.9,
        maxShade: 0.24
      });
      // Ornate carved capital crown
      iso.drawBox(u - hw * 1.45, u + hw * 1.45, v - hw * 1.45, v + hw * 1.45, zEave - 2.4, zEave + 0.4, {
        sideFill: gLight,
        topFill: isCedar ? '#efc084' : gLight,
        stroke: gDark,
        lineWidth: 0.85,
        maxShade: 0.20
      });
    };

    const drawBayRailingAndArch = (i: number): void => {
      const j = (i + 1) % 8;
      const a = postRing[i];
      const b = postRing[j];
      const isEntryArch = i === 1;

      if (!isEntryArch) {
        // Bottom sill rail
        const b0 = iso.pt(a.u, a.v, zRailBot);
        const b1 = iso.pt(b.u, b.v, zRailBot);
        ctx.strokeStyle = gDark;
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b0.x, b0.y);
        ctx.lineTo(b1.x, b1.y);
        ctx.stroke();
        ctx.strokeStyle = isCedar ? '#9c5c26' : gPrimary;
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // Carved spindles (5 evenly spaced balusters)
        for (let s = 1; s <= 5; s++) {
          const f = s / 6;
          const su = a.u + (b.u - a.u) * f;
          const sv = a.v + (b.v - a.v) * f;
          const spBot = iso.pt(su, sv, zRailBot);
          const spTop = iso.pt(su, sv, zRailTop);
          ctx.strokeStyle = gDark;
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(spBot.x, spBot.y);
          ctx.lineTo(spTop.x, spTop.y);
          ctx.stroke();
          ctx.strokeStyle = gLight;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }

        // Smooth top handrail
        const t0 = iso.pt(a.u, a.v, zRailTop);
        const t1 = iso.pt(b.u, b.v, zRailTop);
        ctx.strokeStyle = gDark;
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.moveTo(t0.x, t0.y);
        ctx.lineTo(t1.x, t1.y);
        ctx.stroke();
        ctx.strokeStyle = gLight;
        ctx.lineWidth = 2.3;
        ctx.stroke();
      }

      // Ornate spandrel/valance arch beneath the eave beam
      const eA = iso.pt(a.u, a.v, zEave - 1.2);
      const eB = iso.pt(b.u, b.v, zEave - 1.2);
      const midU = (a.u + b.u) * 0.5;
      const midV = (a.v + b.v) * 0.5;
      const archDip = isEntryArch ? zEave - 4.2 : zEave - 6.0;
      const eMid = iso.pt(midU, midV, archDip);
      const dropA = iso.pt(a.u + (b.u - a.u) * 0.12, a.v + (b.v - a.v) * 0.12, zEave - 7.8);
      const dropB = iso.pt(b.u - (b.u - a.u) * 0.12, b.v - (b.v - a.v) * 0.12, zEave - 7.8);

      ctx.strokeStyle = gDark;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(eA.x, eA.y);
      ctx.lineTo(eB.x, eB.y);
      ctx.stroke();
      ctx.strokeStyle = gPrimary;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Decorative curved valance trim
      ctx.strokeStyle = gLight;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(dropA.x, dropA.y);
      ctx.quadraticCurveTo(eMid.x, eMid.y, dropB.x, dropB.y);
      ctx.stroke();
    };

    type GazeboMember = { d: number; draw: () => void };
    const backMembers: GazeboMember[] = [];
    const frontMembers: GazeboMember[] = [];

    for (let i = 0; i < 8; i++) {
      const p = postRing[i];
      const pd = iso.depth(p.u, p.v);
      (pd < 0 ? backMembers : frontMembers).push({ d: pd, draw: () => drawCarvedPost(p.u, p.v) });

      const j = (i + 1) % 8;
      const midU = (p.u + postRing[j].u) * 0.5;
      const midV = (p.v + postRing[j].v) * 0.5;
      const bd = iso.depth(midU, midV);
      (bd < 0 ? backMembers : frontMembers).push({ d: bd - 0.01, draw: () => drawBayRailingAndArch(i) });
    }

    backMembers.sort((a, b) => a.d - b.d);
    frontMembers.sort((a, b) => a.d - b.d);

    backMembers.forEach(m => m.draw());

    // 4. Cozy interior pavilion furnishings: built-in cedar benches + central wooden garden table & brass lantern
    // Back carved bench tucked along inner rear wall
    iso.drawBox(-0.31, 0.31, -0.51, -0.34, zDeck, zDeck + 5.8, {
      sideFill: '#8d5122',
      topFill: '#c98847',
      stroke: '#4c290f',
      lineWidth: 0.85,
      maxShade: 0.22
    });

    // Central turned wooden pedestal table
    const tableCenter = iso.pt(0, 0, zDeck);
    const tableTop = iso.pt(0, 0, zDeck + 8.8);
    ctx.strokeStyle = '#4c290f';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(tableCenter.x, tableCenter.y);
    ctx.lineTo(tableTop.x, tableTop.y);
    ctx.stroke();
    ctx.strokeStyle = '#9a5b26';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Round inlaid wooden tabletop
    const tablePoly = octVerts(0.24).map(p => iso.pt(p.u, p.v, zDeck + 8.8));
    iso.poly(tablePoly, '#c78544', '#4d2a10', 1.0);
    const tableInner = octVerts(0.18).map(p => iso.pt(p.u, p.v, zDeck + 9.0));
    iso.poly(tableInner, '#dfa15f');

    // Warm glowing brass centerpiece lantern resting on the table
    const lanternPt = iso.pt(0, 0, zDeck + 12.2);
    const lanternHalo = ctx.createRadialGradient(lanternPt.x, lanternPt.y, 1.5, lanternPt.x, lanternPt.y, 18);
    lanternHalo.addColorStop(0, `rgba(255, 240, 168, ${(0.72 * lightGlow * twinkle).toFixed(3)})`);
    lanternHalo.addColorStop(0.55, `rgba(255, 198, 96, ${(0.28 * lightGlow).toFixed(3)})`);
    lanternHalo.addColorStop(1, 'rgba(255, 198, 96, 0)');
    ctx.fillStyle = lanternHalo;
    ctx.beginPath();
    ctx.arc(lanternPt.x, lanternPt.y, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff5bd';
    ctx.strokeStyle = '#5a3412';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.roundRect(lanternPt.x - 2.6, lanternPt.y - 3.6, 5.2, 6.2, 1.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8b5420';
    ctx.beginPath();
    ctx.moveTo(lanternPt.x - 3.8, lanternPt.y - 3.6);
    ctx.lineTo(lanternPt.x, lanternPt.y - 6.8);
    ctx.lineTo(lanternPt.x + 3.8, lanternPt.y - 3.6);
    ctx.closePath();
    ctx.fill();

    // Draw front posts, railings & entrance archway in front of interior furnishings
    frontMembers.forEach(m => m.draw());

    // 5. Two-tier grand octagonal cedar-shingle pagoda roof with glowing clerestory cupola
    const zLowerEave = zEave - 0.5;
    const zLowerTop = 62.5;
    const lowerOuter = octVerts(0.89);
    const lowerInner = octVerts(0.36);

    // Warm wooden soffit / fascia underside ring
    const eaveRingPts = octVerts(0.88).map(p => iso.pt(p.u, p.v, zLowerEave - 1.2));
    iso.poly(eaveRingPts, gDark, gDark, 1.1);

    // Lower sweeping shingle facets (depth-sorted back-to-front)
    const lowerRoofFaces = Array.from({ length: 8 }, (_, i) => {
      const j = (i + 1) % 8;
      const midU = (lowerOuter[i].u + lowerOuter[j].u) * 0.5;
      const midV = (lowerOuter[i].v + lowerOuter[j].v) * 0.5;
      return { i, j, midU, midV, d: iso.depth(midU, midV) };
    }).sort((a, b) => a.d - b.d);

    for (const f of lowerRoofFaces) {
      const p0 = iso.pt(lowerOuter[f.i].u, lowerOuter[f.i].v, zLowerEave);
      const p1 = iso.pt(lowerOuter[f.j].u, lowerOuter[f.j].v, zLowerEave);
      const p2 = iso.pt(lowerInner[f.j].u, lowerInner[f.j].v, zLowerTop);
      const p3 = iso.pt(lowerInner[f.i].u, lowerInner[f.i].v, zLowerTop);
      const facetGrad = ctx.createLinearGradient(
        (p3.x + p2.x) * 0.5,
        (p3.y + p2.y) * 0.5,
        (p0.x + p1.x) * 0.5,
        (p0.y + p1.y) * 0.5
      );
      facetGrad.addColorStop(0, gRoofTop);
      facetGrad.addColorStop(0.55, gRoofMid);
      facetGrad.addColorStop(1, gRoofDark);
      iso.drawShadedPoly([p0, p1, p2, p3], facetGrad, f.midU, f.midV, gDark, 1.05, 0.28);

      // Subtle shingle course accent lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
      ctx.lineWidth = 0.8;
      for (const frac of [0.33, 0.66]) {
        const lx = p0.x + (p3.x - p0.x) * frac;
        const ly = p0.y + (p3.y - p0.y) * frac;
        const rx = p1.x + (p2.x - p1.x) * frac;
        const ry = p1.y + (p2.y - p1.y) * frac;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(rx, ry);
        ctx.stroke();
      }

      // Eave trim lip
      ctx.strokeStyle = gLight;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      // Snow frosting resting cleanly on each lower roof slope in Snowfall
      if (deps.getSnowGroundCover() > 0.005) {
        ctx.save();
        ctx.globalAlpha = 0.90 * deps.getSnowGroundCover();
        const snowPoly = [
          { x: p0.x + (p3.x - p0.x) * 0.10, y: p0.y + (p3.y - p0.y) * 0.10 },
          { x: p1.x + (p2.x - p1.x) * 0.10, y: p1.y + (p2.y - p1.y) * 0.10 },
          p2,
          p3
        ];
        iso.drawShadedPoly(snowPoly, '#f7fbff', f.midU, f.midV, 'rgba(196, 222, 244, 0.6)', 0.7, 0.12);
        ctx.restore();
      }
    }

    // 5b. Warm twinkling fairy-light garlands draped cleanly along the front/side outer eaves (unobstructed at every angle)
    const fairyGlow = Math.min(1, 0.62 + lightGlow * 0.45);
    for (const f of lowerRoofFaces) {
      if (f.d < -0.14) continue;
      const a = lowerOuter[f.i];
      const b = lowerOuter[f.j];
      const e0 = iso.pt(a.u, a.v, zLowerEave - 0.4);
      const e1 = iso.pt(b.u, b.v, zLowerEave - 0.4);
      const midDrop = iso.pt(f.midU, f.midV, zLowerEave - 6.6);

      // Draped bronze string-light wire
      ctx.strokeStyle = 'rgba(66, 36, 16, 0.85)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(e0.x, e0.y);
      ctx.quadraticCurveTo(midDrop.x, midDrop.y, e1.x, e1.y);
      ctx.stroke();

      // 4 glowing warm-gold fairy bulbs per visible eave edge
      for (let bIdx = 1; bIdx <= 4; bIdx++) {
        const bf = bIdx / 5;
        const bu = a.u + (b.u - a.u) * bf;
        const bv = a.v + (b.v - a.v) * bf;
        const sag = Math.sin(bf * Math.PI) * 3.8;
        const bp = iso.pt(bu, bv, zLowerEave - 1.0 - sag);
        const bulbPulse = 0.78 + 0.22 * Math.sin(deps.getFountainAnimPhase() * 2.4 + f.i * 1.5 + bIdx * 1.05);

        // Soft outer golden halo
        ctx.fillStyle = `rgba(255, 206, 86, ${(0.40 * fairyGlow * bulbPulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 4.6, 0, Math.PI * 2);
        ctx.fill();

        // Warm amber inner glow
        ctx.fillStyle = `rgba(255, 232, 136, ${(0.72 * fairyGlow * bulbPulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Crisp glowing filament core with warm bronze rim so bulbs stand out in daylight too
        ctx.fillStyle = '#fffbe0';
        ctx.strokeStyle = 'rgba(176, 108, 22, 0.72)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 1.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 6. Raised glowing octagonal clerestory cupola lantern tier
    const zCupolaBot = zLowerTop - 1.0;
    const zCupolaTop = 71.2;
    const cupolaVerts = octVerts(0.33);
    const cupolaFaces = Array.from({ length: 8 }, (_, i) => {
      const j = (i + 1) % 8;
      const midU = (cupolaVerts[i].u + cupolaVerts[j].u) * 0.5;
      const midV = (cupolaVerts[i].v + cupolaVerts[j].v) * 0.5;
      return { i, j, midU, midV, d: iso.depth(midU, midV) };
    }).sort((a, b) => a.d - b.d);

    for (const f of cupolaFaces) {
      const q = [
        iso.pt(cupolaVerts[f.i].u, cupolaVerts[f.i].v, zCupolaBot),
        iso.pt(cupolaVerts[f.j].u, cupolaVerts[f.j].v, zCupolaBot),
        iso.pt(cupolaVerts[f.j].u, cupolaVerts[f.j].v, zCupolaTop),
        iso.pt(cupolaVerts[f.i].u, cupolaVerts[f.i].v, zCupolaTop)
      ];
      const glowFill = lightGlow > 0.55 ? '#ffe79e' : '#f3d285';
      iso.drawShadedPoly(q, glowFill, f.midU, f.midV, '#572d11', 1.15, 0.16);
    }

    // 7. Upper peaked octagonal cedar cupola pagoda cap
    const upperEave = octVerts(0.43);
    const apex = iso.pt(0, 0, 84.5);
    const upperFaces = Array.from({ length: 8 }, (_, i) => {
      const j = (i + 1) % 8;
      const midU = (upperEave[i].u + upperEave[j].u) * 0.5;
      const midV = (upperEave[i].v + upperEave[j].v) * 0.5;
      return { i, j, midU, midV, d: iso.depth(midU, midV) };
    }).sort((a, b) => a.d - b.d);

    for (const f of upperFaces) {
      const p0 = iso.pt(upperEave[f.i].u, upperEave[f.i].v, zCupolaTop - 0.8);
      const p1 = iso.pt(upperEave[f.j].u, upperEave[f.j].v, zCupolaTop - 0.8);
      const capGrad = ctx.createLinearGradient(apex.x, apex.y, (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5);
      capGrad.addColorStop(0, isCedar ? '#d8763b' : gRoofTop);
      capGrad.addColorStop(1, gRoofDark);
      iso.drawShadedPoly([p0, p1, apex], capGrad, f.midU, f.midV, gDark, 1.0, 0.26);

      ctx.strokeStyle = gLight;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      if (deps.getSnowGroundCover() > 0.005) {
        ctx.save();
        ctx.globalAlpha = 0.92 * deps.getSnowGroundCover();
        const s0 = { x: p0.x + (apex.x - p0.x) * 0.14, y: p0.y + (apex.y - p0.y) * 0.14 };
        const s1 = { x: p1.x + (apex.x - p1.x) * 0.14, y: p1.y + (apex.y - p1.y) * 0.14 };
        iso.drawShadedPoly([s0, s1, apex], '#ffffff', f.midU, f.midV, 'rgba(200, 224, 245, 0.55)', 0.65, 0.10);
        ctx.restore();
      }
    }

    // 8. Ornate sculpted golden brass finial & spire
    const finialBase = iso.pt(0, 0, 85.2);
    const finialTip = iso.pt(0, 0, 94.0);
    ctx.strokeStyle = '#9c6c14';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(finialBase.x, finialBase.y);
    ctx.lineTo(finialTip.x, finialTip.y);
    ctx.stroke();

    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#8f6010';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(finialBase.x, finialBase.y - 1.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(finialBase.x - 0.8, finialBase.y - 2.3, 1.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffe169';
    ctx.beginPath();
    ctx.arc(finialTip.x, finialTip.y, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawMushroomCluster(m: { gx: number; gy: number; color: string; capDark: string; glow: string }): void {
    const pos = getCenteredTilePos(m.gx, m.gy);
    const scale = getScale();
    const glowBoost = 0.72 + weatherWeights.twilight * 0.6 + weatherWeights.aurora * 0.75 + weatherWeights.rain * 0.35 + weatherWeights.heavyRain * 0.52 + Math.sin(deps.getFountainAnimPhase() * 0.8 + m.gx) * 0.12;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    // Bioluminescent fairy-ring halo
    const grad = ctx.createRadialGradient(0, -6, 2, 0, -6, 26);
    grad.addColorStop(0, m.glow);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.globalAlpha = Math.min(1, glowBoost);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -6, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Soft ground shadow under cluster (lets underlying tile texture show cleanly on Sand, Moss, Cobble, etc.)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 3.2, 14.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(22, 16, 10, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 2.2, 10.8, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();

    const cluster = [
      { x: -7.5, y: 1.5, s: 0.74, lean: -0.14 },
      { x: 7.4, y: 2.2, s: 0.68, lean: 0.16 },
      { x: 0, y: 0.5, s: 1.04, lean: -0.04 }
    ];

    cluster.forEach(o => {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.scale(o.s, o.s);
      ctx.rotate(o.lean);

      // Curved tapered creamy-ivory stem
      const stemGrad = ctx.createLinearGradient(-3, 0, 3, 0);
      stemGrad.addColorStop(0, '#dcd6c8');
      stemGrad.addColorStop(0.45, '#fffdf7');
      stemGrad.addColorStop(1, '#c8c0b0');
      ctx.fillStyle = stemGrad;
      ctx.beginPath();
      ctx.moveTo(-3.4, 1.0);
      ctx.quadraticCurveTo(-2.2, -5.5, -2.1, -11.5);
      ctx.lineTo(2.1, -11.5);
      ctx.quadraticCurveTo(2.4, -5.5, 3.4, 1.0);
      ctx.closePath();
      ctx.fill();

      // Subtle gill underside ellipse
      ctx.fillStyle = '#ece6d8';
      ctx.beginPath();
      ctx.ellipse(0, -10.8, 7.8, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Richly shaded dome mushroom cap
      const capGrad = ctx.createRadialGradient(-2.6, -15.6, 1.2, 0, -12.5, 10.5);
      capGrad.addColorStop(0, '#ffffff');
      capGrad.addColorStop(0.22, m.color);
      capGrad.addColorStop(1, m.capDark);
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.ellipse(0, -11.2, 8.8, 7.2, 0, Math.PI, 0);
      ctx.quadraticCurveTo(4.4, -9.2, 0, -9.4);
      ctx.quadraticCurveTo(-4.4, -9.2, -8.8, -11.2);
      ctx.closePath();
      ctx.fill();

      // Soft cream storybook spots on cap
      ctx.fillStyle = 'rgba(255, 255, 245, 0.82)';
      [
        { sx: -3.8, sy: -14.2, r: 1.45 },
        { sx: 2.2, sy: -15.6, r: 1.65 },
        { sx: 5.0, sy: -12.8, r: 1.1 },
        { sx: -0.8, sy: -12.4, r: 1.05 }
      ].forEach(sp => {
        ctx.beginPath();
        ctx.arc(sp.sx, sp.sy, sp.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Cute snow cap hugging each mushroom dome
      if (deps.getSnowGroundCover() > 0.005) {
        const m = 0.52 + 0.48 * Math.pow(deps.getSnowGroundCover(), 0.72);
        ctx.save();
        ctx.globalAlpha = 0.92 * deps.getSnowGroundCover();
        ctx.fillStyle = '#d4eaf9';
        ctx.beginPath();
        ctx.ellipse(0, -14.8, 6.9 * m, 3.2 * m, 0, Math.PI, 0);
        ctx.quadraticCurveTo(3.2 * m, -13.6, 0, -14.0);
        ctx.quadraticCurveTo(-3.2 * m, -13.6, -6.9 * m, -14.8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, -15.6, 6.2 * m, 2.7 * m, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    });

    // Gently drifting glowing spore motes
    const sporePhase = deps.getFountainAnimPhase() * 0.6 + m.gx * 1.7 + m.gy;
    for (let i = 0; i < 2; i++) {
      const spT = (sporePhase + i * 0.5) % 1;
      const sx = Math.sin(sporePhase * 2 + i * 3) * 8;
      const sy = -14 - spT * 12;
      ctx.fillStyle = `rgba(255, 255, 235, ${(1 - spT) * 0.65 * Math.min(1, glowBoost)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBoneSprite(x: number, y: number, isMagic: boolean): void {
    const scale = Math.max(0.85, getScale());
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (isMagic) {
      ctx.fillStyle = 'rgba(255, 234, 167, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 234, 167, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = isMagic ? '#ffeaa7' : '#f5f6fa';
    ctx.strokeStyle = isMagic ? '#f39c12' : '#b2bec3';
    ctx.lineWidth = 1.5;

    ctx.fillRect(-7, -2.5, 14, 5);
    const knobs = [
      [-7, -3], [-7, 3],
      [7, -3], [7, 3]
    ];
    knobs.forEach(([kx, ky]) => {
      ctx.beginPath();
      ctx.arc(kx, ky, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }


  function drawWorldTreat(t: WorldTreat): void {
    const pos = gridToScreen(t.gx, t.gy);
    const scale = getScale();
    const ink = '#261738';
    const eatRatio = t.eatDuration > 0 ? Math.min(1, t.eatElapsed / t.eatDuration) : 0;
    const biteScale = Math.max(0.42, 1.1 - eatRatio * 0.56);
    const nibbleX = t.beingEaten ? Math.sin(t.age * 28) * 0.85 : 0;
    const nibbleY = t.beingEaten ? Math.abs(Math.sin(t.age * 16)) * -0.65 : 0;
    const shadowScale = Math.max(0.35, 1 - t.height / 95) * biteScale;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    // Soft grounded shadow under the treat
    ctx.fillStyle = `rgba(18, 28, 22, ${(0.32 * shadowScale).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, 2.2, 9.2 * shadowScale, 4.0 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(nibbleX, -t.height + nibbleY);
    ctx.scale(biteScale, biteScale);

    if (t.kind === 'free') {
      // Crunchy Snaps: two mini honey-baked HUD-style snap biscuits
      drawHudStyleBone(ctx, { x: -3.2, y: -1.5, width: 14.5, rot: -0.32 + t.rot, outlineScale: 0.56, ...HUD_BONE_PRESETS.biscuit });
      drawHudStyleBone(ctx, { x: 3.6, y: 0.6, width: 14.0, rot: 0.26 + t.rot, outlineScale: 0.56, ...HUD_BONE_PRESETS.biscuitLight });
    } else if (t.kind === 'xp') {
      // Starlight XP Biscuit: golden HUD-style bone with lavender XP star emblem
      drawHudStyleBone(ctx, { x: 0, y: -1.2, width: 20.5, rot: -0.22 + t.rot, outlineScale: 0.58, ...HUD_BONE_PRESETS.biscuit });
      ctx.save();
      ctx.translate(0, -1.2);
      ctx.rotate(-0.22 + t.rot);
      ctx.fillStyle = '#a29bfe';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI / 5) * i - Math.PI / 2;
        const rad = i % 2 === 0 ? 3.5 : 1.55;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (t.kind === 'feast') {
      // Jumbo Meaty Bone: bold savory roasted meat-colored HUD-style bone
      drawHudStyleBone(ctx, { x: 0, y: -1.4, width: 23.5, rot: -0.25 + t.rot, outlineScale: 0.6, ...HUD_BONE_PRESETS.meaty });
    } else if (t.kind === 'cup') {
      // Puppuccino: blue paper pup cup with vanilla whipped-cream swirl (lowers as eaten)
      const creamScale = Math.max(0.25, 1 - eatRatio * 0.78);
      const cupGrad = ctx.createLinearGradient(-6, -7, 6, 2);
      cupGrad.addColorStop(0, '#74b9ff');
      cupGrad.addColorStop(1, '#4a69bd');
      ctx.fillStyle = cupGrad;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-6.2, -7.2);
      ctx.lineTo(6.2, -7.2);
      ctx.lineTo(4.6, 1.4);
      ctx.quadraticCurveTo(0, 2.8, -4.6, 1.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // White paper cup lip
      ctx.fillStyle = '#f5f6fa';
      ctx.beginPath();
      ctx.roundRect(-7.0, -8.5, 14.0, 2.3, 1.1);
      ctx.fill();
      ctx.stroke();

      // Fluffy whipped cream peak
      ctx.save();
      ctx.translate(0, -8.2);
      ctx.scale(1, creamScale);
      const creamGrad = ctx.createLinearGradient(0, -8, 0, 1);
      creamGrad.addColorStop(0, '#ffffff');
      creamGrad.addColorStop(1, '#ece7ff');
      ctx.fillStyle = creamGrad;
      ctx.beginPath();
      ctx.moveTo(-5.8, 0.2);
      ctx.quadraticCurveTo(-6.4, -4.2, -2.2, -4.8);
      ctx.quadraticCurveTo(-1.2, -8.2, 1.6, -7.4);
      ctx.quadraticCurveTo(4.8, -6.2, 4.2, -3.6);
      ctx.quadraticCurveTo(6.6, -2.8, 5.8, 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (eatRatio < 0.72) {
        drawHudStyleBone(ctx, {
          x: 4.2,
          y: -11.5 * creamScale - 2.2,
          width: 8.6,
          rot: 0.52,
          outlineScale: 0.48,
          ...HUD_BONE_PRESETS.biscuitLight
        });
      }
    } else if (t.kind === 'kong') {
      // PB-Stuffed Kong: tiered ruby-red rubber Kong with creamy peanut butter peeking out
      const pbScale = Math.max(0.18, 1 - eatRatio * 0.85);
      const redGrad = ctx.createLinearGradient(-6, -12, 6, 2);
      redGrad.addColorStop(0, '#ff6b6b');
      redGrad.addColorStop(0.55, '#e83a3a');
      redGrad.addColorStop(1, '#a81818');
      ctx.fillStyle = redGrad;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.25;

      // Bottom, middle, top Kong bulbs
      ctx.beginPath();
      ctx.ellipse(0, -1.2, 6.2, 4.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -6.2, 4.8, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -10.4, 3.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy red shine
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-2.8, -1.8, 1.3, 2.1, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Overflowing creamy peanut butter
      ctx.save();
      ctx.translate(0, -11.6);
      ctx.scale(1, pbScale);
      ctx.fillStyle = '#e69f38';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-2.7, 0.4);
      ctx.quadraticCurveTo(-2.2, -3.0, 0, -2.4);
      ctx.quadraticCurveTo(2.4, -3.2, 2.7, 0.4);
      ctx.quadraticCurveTo(3.3, 2.6, 1.4, 2.4);
      ctx.quadraticCurveTo(0, 0.9, -1.3, 2.9);
      ctx.quadraticCurveTo(-3.2, 2.2, -2.7, 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      // Sizzling Bacon Strip: wavy crimson-brown bacon with marbled cream-gold ribbons
      ctx.save();
      ctx.translate(0, -1.6);
      ctx.rotate(-0.22 + t.rot);
      const traceBacon = (yOff: number, halfH: number): void => {
        ctx.beginPath();
        ctx.moveTo(-10.5, yOff - halfH + 1);
        ctx.bezierCurveTo(-5, yOff - halfH - 2.6, -1, yOff - halfH + 2.8, 4.5, yOff - halfH - 2.0);
        ctx.quadraticCurveTo(8, yOff - halfH - 2.8, 10.5, yOff - halfH + 0.5);
        ctx.lineTo(10.5, yOff + halfH + 0.5);
        ctx.quadraticCurveTo(8, yOff + halfH - 2.8, 4.5, yOff + halfH - 2.0);
        ctx.bezierCurveTo(-1, yOff + halfH + 2.8, -5, yOff + halfH - 2.6, -10.5, yOff + halfH + 1);
        ctx.closePath();
      };
      const baconGrad = ctx.createLinearGradient(0, -5, 0, 5);
      baconGrad.addColorStop(0, '#d9483b');
      baconGrad.addColorStop(0.55, '#b82e24');
      baconGrad.addColorStop(1, '#851c16');
      ctx.fillStyle = baconGrad;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      traceBacon(0, 4.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe5c2';
      traceBacon(-1.1, 1.1);
      ctx.fill();
      ctx.fillStyle = '#ffd1a3';
      traceBacon(1.6, 0.9);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawFreshToySparkle(x: number, y: number, phaseOffset: number, maxRadius = 4.2): void {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0055 + phaseOffset);
    const r = maxRadius * (0.45 + 0.55 * pulse);
    const inner = r * 0.28;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = `rgba(255, 252, 224, ${(0.55 + 0.45 * pulse).toFixed(2)})`;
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
    ctx.fill();
    ctx.restore();
  }

  function drawTennisBall(): void {
    if (!deps.getState().hasTennisBall) return;
    const pos = gridToScreen(tennisBall.gx, tennisBall.gy);
    const scale = getScale();
    const isFresh = isFreshBallActive();
    const isWorn = !isFresh && deps.getState().digPower >= MAX_DIG_POWER;
    const inLiquidWater = isLiquidWaterTile(tennisBall.gx, tennisBall.gy) && tennisBall.z <= 0.8;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    const bounceOffset = Math.max(0, tennisBall.z);
    if (inLiquidWater) {
      // Soft underwater shadow & gentle concentric floating ripples
      ctx.fillStyle = 'rgba(8, 44, 78, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 2.2, 6.8, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let r = 0; r < 2; r++) {
        const cyc = ((deps.getFountainAnimPhase() * 0.26 + tennisBall.gx * 0.37 + r * 0.5) % 1);
        const rx = 6.2 + cyc * 7.8;
        const ry = 3.0 + cyc * 3.8;
        ctx.strokeStyle = `rgba(226, 250, 255, ${((1 - cyc) * 0.68).toFixed(3)})`;
        ctx.lineWidth = 1.25 - cyc * 0.5;
        ctx.beginPath();
        ctx.ellipse(0, 0.8, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const shadowScale = Math.max(0.52, 1 - bounceOffset / 44);
      ctx.fillStyle = `rgba(0,0,0,${(0.32 * shadowScale).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(0, 4, 7 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const waterlineY = 0.6;
    const waterBob = inLiquidWater
      ? Math.max(0, tennisBall.waterDip) + Math.sin(deps.getFountainAnimPhase() * 1.15 + tennisBall.gx * 2.1 + tennisBall.gy * 1.7) * 0.95
      : 0;

    ctx.save();
    if (inLiquidWater) {
      ctx.beginPath();
      ctx.rect(-20, -32, 40, 32 + waterlineY);
      ctx.clip();
    }
    ctx.translate(0, -bounceOffset + waterBob);

    // Subtle squash-and-stretch during obstacle ricochets and ground landings
    const sq = tennisBall.squash;
    if (Math.abs(sq) > 0.005) {
      ctx.translate(0, -4);
      ctx.scale(1 + sq, 1 - sq * 0.8);
      ctx.translate(0, 4);
    }

    ctx.fillStyle = isFresh ? '#d8ff1f' : (isWorn ? '#b7d42c' : '#ccff00');
    ctx.strokeStyle = isFresh ? '#7aa800' : (isWorn ? '#6d7f23' : '#739900');
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -4, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Classic curved tennis seam rotating smoothly with ball spin
    ctx.save();
    ctx.translate(0, -4);
    ctx.rotate(tennisBall.spinAngle);
    ctx.strokeStyle = isFresh ? 'rgba(255,255,255,0.92)' : (isWorn ? 'rgba(240,242,225,0.45)' : 'rgba(255,255,255,0.65)');
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(-2.6, 0, 3.8, -0.85, 0.85);
    ctx.stroke();

    if (isWorn) {
      // Cute subtle scuff mark when Well-Loved
      ctx.fillStyle = 'rgba(92, 74, 42, 0.38)';
      ctx.beginPath();
      ctx.ellipse(2.2, 1.8, 1.8, 1.1, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (isFresh) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-2, -6.4, 1.4, 0, Math.PI * 2);
      ctx.fill();
      drawFreshToySparkle(5.5, -9.5, 0.4, 3.8);
    }
    ctx.restore();

    if (inLiquidWater) {
      // Crisp foreground water meniscus hugging the floating ball
      ctx.strokeStyle = 'rgba(232, 252, 255, 0.86)';
      ctx.lineWidth = 1.35;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6.2, waterlineY);
      ctx.quadraticCurveTo(0, waterlineY + 2.1, 6.2, waterlineY);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawFrisbee(): void {
    if (!deps.getState().hasFrisbee) return;
    const pos = gridToScreen(frisbee.gx, frisbee.gy);
    const scale = getScale();
    const isFresh = isFreshFrisbeeActive();
    const isWorn = !isFresh && deps.getState().speedMultiplier >= MAX_SPEED_MULTIPLIER;
    const inLiquidWater = isLiquidWaterTile(frisbee.gx, frisbee.gy) && frisbee.z <= 0.8;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    const glideHeight = Math.max(0, frisbee.z);
    if (inLiquidWater) {
      ctx.fillStyle = 'rgba(8, 44, 78, 0.26)';
      ctx.beginPath();
      ctx.ellipse(0, 2.4, 10.2, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let r = 0; r < 2; r++) {
        const cyc = ((deps.getFountainAnimPhase() * 0.24 + frisbee.gy * 0.41 + r * 0.5) % 1);
        const rx = 10.5 + cyc * 9.5;
        const ry = 5.0 + cyc * 4.5;
        ctx.strokeStyle = `rgba(226, 250, 255, ${((1 - cyc) * 0.65).toFixed(3)})`;
        ctx.lineWidth = 1.25 - cyc * 0.5;
        ctx.beginPath();
        ctx.ellipse(0, 1.0, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const shadowScale = Math.max(0.55, 1 - glideHeight / 46);
      ctx.fillStyle = `rgba(0,0,0,${(0.30 * shadowScale).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(0, 4, 9 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const waterlineY = 0.8;
    const waterBob = inLiquidWater
      ? Math.max(0, frisbee.waterDip) + Math.sin(deps.getFountainAnimPhase() * 1.05 + frisbee.gx * 1.9 + frisbee.gy * 2.3) * 0.85
      : 0;

    ctx.save();
    if (inLiquidWater) {
      ctx.beginPath();
      ctx.rect(-24, -32, 48, 32 + waterlineY);
      ctx.clip();
    }
    ctx.translate(0, -glideHeight + waterBob);

    // Subtle flight bank and post-ricochet wobble (gentle gentle tilt while floating)
    const waterRock = inLiquidWater ? Math.sin(deps.getFountainAnimPhase() * 0.9 + frisbee.gx) * 0.06 : 0;
    const totalTilt = frisbee.tilt + Math.sin(frisbee.wobblePhase * 18) * frisbee.wobble * 0.36 + waterRock;
    if (Math.abs(totalTilt) > 0.005) {
      ctx.translate(0, -2);
      ctx.rotate(totalTilt);
      ctx.translate(0, 2);
    }

    ctx.fillStyle = isFresh ? '#1696f7' : (isWorn ? '#3179ad' : '#0984e3');
    ctx.strokeStyle = isFresh ? '#55efc4' : (isWorn ? '#4ca6a8' : '#00cec9');
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -2, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isFresh ? '#9bd1ff' : (isWorn ? '#6ba0c9' : '#74b9ff');
    ctx.beginPath();
    ctx.ellipse(0, -3, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rotating rim glint while gliding/spinning
    const spinSpeed = Math.hypot(frisbee.vx, frisbee.vy);
    if (spinSpeed > 0.35 || glideHeight > 0.5) {
      const gxOff = Math.cos(frisbee.spinAngle) * 7.2;
      const gyOff = -2.2 + Math.sin(frisbee.spinAngle) * 3.4;
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath();
      ctx.ellipse(gxOff, gyOff, 2.4, 1.1, frisbee.spinAngle * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isWorn) {
      // Cute chew/scuff marks on rim
      ctx.strokeStyle = 'rgba(25, 42, 66, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(6.5, -0.5);
      ctx.lineTo(8.5, 1.2);
      ctx.moveTo(-7.5, -3.4);
      ctx.lineTo(-5.8, -2.0);
      ctx.stroke();
    } else if (isFresh) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-2.5, -3.2, 4.2, Math.PI * 1.08, Math.PI * 1.68);
      ctx.stroke();
      drawFreshToySparkle(9.2, -7.2, 2.1, 4.0);
    }
    ctx.restore();

    if (inLiquidWater) {
      // Foreground water shimmer gently lapping over the floating disc edge
      ctx.strokeStyle = 'rgba(232, 252, 255, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10.5, waterlineY);
      ctx.quadraticCurveTo(0, waterlineY + 2.6, 10.5, waterlineY);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawDuck(): void {
    if (!deps.getState().hasDuck) return;
    const pos = gridToScreen(duck.gx, duck.gy);
    const scale = getScale();
    const isFresh = isFreshDuckActive();
    const isWorn = !isFresh && deps.getState().idleMultiplier >= MAX_IDLE_MULTIPLIER;
    const inLiquidWater = isLiquidWaterTile(duck.gx, duck.gy) && duck.z <= 0.8;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    const hopHeight = Math.max(0, duck.z);
    if (inLiquidWater) {
      ctx.fillStyle = 'rgba(8, 44, 78, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 2.2, 9.2, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let r = 0; r < 2; r++) {
        const cyc = ((deps.getFountainAnimPhase() * 0.25 + duck.gx * 0.29 + r * 0.5) % 1);
        const rx = 8.4 + cyc * 9.0;
        const ry = 3.8 + cyc * 4.2;
        ctx.strokeStyle = `rgba(226, 250, 255, ${((1 - cyc) * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.3 - cyc * 0.5;
        ctx.beginPath();
        ctx.ellipse(0, 0.8, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const shadowScale = Math.max(0.62, 1 - hopHeight / 38);
      ctx.fillStyle = `rgba(0,0,0,${(0.30 * shadowScale).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(0, 4, 9 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const waterlineY = 0.5;
    const waterBob = inLiquidWater
      ? Math.max(0, duck.waterDip) + Math.sin(deps.getFountainAnimPhase() * 1.2 + duck.gx * 1.8 + duck.gy * 2.1) * 1.05
      : 0;

    ctx.save();
    if (inLiquidWater) {
      ctx.beginPath();
      ctx.rect(-24, -36, 48, 36 + waterlineY);
      ctx.clip();
    }
    ctx.translate(0, -hopHeight + waterBob);

    // Side-to-side waddle rocking, gentle water bobbing tilt & rubbery squish
    const floatRock = inLiquidWater ? Math.sin(deps.getFountainAnimPhase() * 1.0 + duck.gy * 1.6) * 0.08 : 0;
    const rockAngle = Math.sin(duck.quackPhase * 12) * duck.wobble * 0.34 + floatRock;
    if (Math.abs(rockAngle) > 0.004) {
      ctx.rotate(rockAngle);
    }
    const sq = duck.squash;
    if (Math.abs(sq) > 0.005) {
      ctx.scale(1 + sq, 1 - sq * 0.78);
    }
    if (!duck.facingRight) {
      ctx.scale(-1, 1);
    }

    ctx.fillStyle = isFresh ? '#fff06b' : (isWorn ? '#e6d396' : '#ffeaa7');
    ctx.strokeStyle = isFresh ? '#f9ca24' : (isWorn ? '#c9ad63' : '#fdcb6e');
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.ellipse(0, -3, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(5, -10, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isFresh ? '#ff793f' : (isWorn ? '#cc7a5c' : '#e17055');
    ctx.beginPath();
    ctx.ellipse(9, -9, 3.5, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2d3436';
    ctx.beginPath();
    ctx.arc(6, -11, 1, 0, Math.PI * 2);
    ctx.fill();

    if (isWorn) {
      // Cute tiny love-worn smudge on wing
      ctx.fillStyle = 'rgba(130, 102, 58, 0.28)';
      ctx.beginPath();
      ctx.ellipse(-2.4, -2.4, 2.5, 1.3, -0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (isFresh) {
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.arc(3.5, -12.2, 1.3, 0, Math.PI * 2);
      ctx.fill();
      drawFreshToySparkle(-5.5, -12.5, 3.8, 4.0);
    }
    ctx.restore();

    if (inLiquidWater) {
      // Foreground water-surface ribbon wrapping around the floating rubber ducky
      ctx.strokeStyle = 'rgba(232, 252, 255, 0.88)';
      ctx.lineWidth = 1.45;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8.5, waterlineY);
      ctx.quadraticCurveTo(0, waterlineY + 2.4, 8.5, waterlineY);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawSteppingPath(
    gx: number,
    gy: number,
    colorId?: string,
    rotation?: DecorRotation,
    neighbors?: NeighborMask,
    overWater = false
  ): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const variant = resolveDecorColorVariant('steppingPath', colorId);
    const rot = normalizeDecorRotation(rotation);
    const isDiagonal = rot % 2 === 1;
    // Even steps (0°, 90°, 180°, 270°) lock strictly to tile centerlines (u = Δgx, v = Δgy);
    // odd steps (45°, 135°, 225°, 315°) rotate 45° centered cleanly through the tile.
    const iso = createIsoProjector(isDiagonal ? Math.PI / 4 + rot * (Math.PI / 4) : Math.PI / 4);
    const nb: NeighborMask = neighbors || { n: false, s: false, e: false, w: false };
    let connectW = false;
    let connectE = false;
    let connectN = false;
    let connectS = false;
    let armLimit = 0.5;
    if (isDiagonal) {
      const posU = rot === 1 ? Boolean(nb.se) : rot === 3 ? Boolean(nb.sw) : rot === 5 ? Boolean(nb.nw) : Boolean(nb.ne);
      const negU = rot === 1 ? Boolean(nb.nw) : rot === 3 ? Boolean(nb.ne) : rot === 5 ? Boolean(nb.se) : Boolean(nb.sw);
      const hasDiagNeighbor = posU || negU;
      connectW = hasDiagNeighbor ? negU : true;
      connectE = hasDiagNeighbor ? posU : true;
      armLimit = hasDiagNeighbor ? Math.SQRT1_2 : 0.5;
    } else {
      const hasAnyNeighbor = nb.n || nb.s || nb.e || nb.w;
      const standAlongX = rot % 4 === 0;
      connectW = hasAnyNeighbor ? nb.w : standAlongX;
      connectE = hasAnyNeighbor ? nb.e : standAlongX;
      connectN = hasAnyNeighbor ? nb.n : !standAlongX;
      connectS = hasAnyNeighbor ? nb.s : !standAlongX;
    }
    const snowCover = deps.getSnowGroundCover();

    const tileSeed = ((gx + 3) * 73856093) ^ ((gy + 5) * 19349663);
    const rand = (idx: number): number => {
      const x = Math.sin(tileSeed * 0.00013 + idx * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    // Helper: draw an isometric elliptical patch on the ground plane
    const drawGroundEllipse = (
      cu: number,
      cv: number,
      ru: number,
      rv: number,
      z: number,
      fill: string
    ): void => {
      const pts: IsoVec2[] = [];
      const segs = 12;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(iso.pt(cu + Math.cos(a) * ru, cv + Math.sin(a) * rv, z));
      }
      iso.poly(pts, fill);
    };

    // Soft feathered earthen gravel bed underneath the path so it nestles naturally into the park grass
    const drawUnderlayStrip = (u0: number, u1: number, v0: number, v1: number): void => {
      iso.poly(
        [iso.pt(u0, v0, -0.35), iso.pt(u1, v0, -0.35), iso.pt(u1, v1, -0.35), iso.pt(u0, v1, -0.35)],
        'rgba(58, 48, 32, 0.22)'
      );
      const inset = 0.045;
      iso.poly(
        [
          iso.pt(u0 + inset, v0 + inset, -0.25),
          iso.pt(u1 - inset, v0 + inset, -0.25),
          iso.pt(u1 - inset, v1 - inset, -0.25),
          iso.pt(u0 + inset, v1 - inset, -0.25)
        ],
        'rgba(186, 170, 140, 0.16)'
      );
    };

    if (variant.id === 'cedar') {
      const isBridge = Boolean(overWater);

      // Bridges over water always span completely edge-to-edge across their tile (never dead-end mid-water)
      if (isBridge && !isDiagonal) {
        if ((connectW || connectE) && !connectN && !connectS) {
          connectW = true;
          connectE = true;
        } else if ((connectN || connectS) && !connectW && !connectE) {
          connectN = true;
          connectS = true;
        }
      }

      const halfW = isBridge ? 0.46 : 0.275;
      const isJunction = (connectW || connectE) && (connectN || connectS);
      const deckBaseZ = isBridge ? 1.15 : 0.45;
      const deckTopZ = isBridge ? 2.35 : 1.85;

      if (isBridge) {
        // Simple clean shadow beneath the bridge deck on the water surface
        const drawWaterShadow = (u0: number, u1: number, v0: number, v1: number): void => {
          iso.poly(
            [
              iso.pt(u0, v0, -0.3),
              iso.pt(u1, v0, -0.3),
              iso.pt(u1, v1, -0.3),
              iso.pt(u0, v1, -0.3)
            ],
            'rgba(8, 30, 48, 0.34)'
          );
        };
        if (isJunction) {
          drawWaterShadow(-armLimit, armLimit, -armLimit, armLimit);
        } else if (connectW || connectE) {
          drawWaterShadow(-armLimit, armLimit, -0.49, 0.49);
        } else if (connectN || connectS) {
          drawWaterShadow(-0.49, 0.49, -armLimit, armLimit);
        }
      } else {
        // Cozy handcrafted cedar garden boardwalk on dry ground
        if (connectW || connectE) {
          drawUnderlayStrip(connectW ? -armLimit : -0.3, connectE ? armLimit : 0.3, -halfW - 0.04, halfW + 0.04);
        }
        if (connectN || connectS) {
          drawUnderlayStrip(-halfW - 0.04, halfW + 0.04, connectN ? -armLimit : -0.3, connectS ? armLimit : 0.3);
        }
      }

      // Dark recessed timber stringer beams underneath the planks
      const drawStringer = (u0: number, u1: number, v0: number, v1: number): void => {
        iso.drawBox(u0, u1, v0, v1, isBridge ? 0.15 : 0, isBridge ? deckBaseZ + 0.1 : 0.9, {
          sideFill: '#3b210e',
          topFill: '#4e2c14',
          stroke: '#2a1608',
          lineWidth: 0.55,
          maxShade: 0.2
        });
      };
      const beamOff = isBridge ? 0.34 : 0.16;
      const beamHalf = isBridge ? 0.05 : 0.03;
      if (connectW || connectE) {
        const s0 = connectW || isBridge ? -armLimit : -0.26;
        const s1 = connectE || isBridge ? armLimit : 0.26;
        drawStringer(s0, s1, -beamOff - beamHalf, -beamOff + beamHalf);
        drawStringer(s0, s1, beamOff - beamHalf, beamOff + beamHalf);
      }
      if (connectN || connectS) {
        const s0 = connectN || isBridge ? -armLimit : -0.26;
        const s1 = connectS || isBridge ? armLimit : 0.26;
        drawStringer(-beamOff - beamHalf, -beamOff + beamHalf, s0, s1);
        drawStringer(beamOff - beamHalf, beamOff + beamHalf, s0, s1);
      }

      const drawPlank = (
        u0: number,
        u1: number,
        v0: number,
        v1: number,
        alongX: boolean,
        idx: number
      ): void => {
        const midU = (u0 + u1) * 0.5;
        const midV = (v0 + v1) * 0.5;
        const h = deckTopZ + (rand(idx + 3) - 0.5) * (isBridge ? 0.12 : 0.25);
        if (!isBridge) {
          iso.poly(
            [
              iso.pt(u0 - 0.015, v0 - 0.015, 0.1),
              iso.pt(u1 + 0.015, v0 - 0.015, 0.1),
              iso.pt(u1 + 0.015, v1 + 0.015, 0.1),
              iso.pt(u0 - 0.015, v1 + 0.015, 0.1)
            ],
            'rgba(24, 14, 6, 0.26)'
          );
        }
        const topTone = idx % 3 === 0 ? variant.secondary : idx % 3 === 1 ? variant.primary : variant.accent;
        iso.drawBox(u0, u1, v0, v1, deckBaseZ, h, {
          sideFill: variant.dark,
          topFill: topTone,
          stroke: variant.dark,
          lineWidth: 0.7,
          maxShade: 0.16
        });

        // Subtle sunlit bevel highlight + wood grain + tiny nail heads
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 240, 210, 0.28)';
        ctx.lineWidth = 0.72;
        ctx.beginPath();
        if (alongX) {
          const pA = iso.pt(u0 + 0.02, v0 + 0.04, h + 0.05);
          const pB = iso.pt(u0 + 0.02, v1 - 0.04, h + 0.05);
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
        } else {
          const pA = iso.pt(u0 + 0.04, v0 + 0.02, h + 0.05);
          const pB = iso.pt(u1 - 0.04, v0 + 0.02, h + 0.05);
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(72, 36, 12, 0.20)';
        ctx.lineWidth = 0.58;
        ctx.beginPath();
        if (alongX) {
          const gA = iso.pt(midU, v0 + 0.07, h + 0.05);
          const gB = iso.pt(midU, v1 - 0.07, h + 0.05);
          ctx.moveTo(gA.x, gA.y);
          ctx.lineTo(gB.x, gB.y);
        } else {
          const gA = iso.pt(u0 + 0.07, midV, h + 0.05);
          const gB = iso.pt(u1 - 0.07, midV, h + 0.05);
          ctx.moveTo(gA.x, gA.y);
          ctx.lineTo(gB.x, gB.y);
        }
        ctx.stroke();

        ctx.fillStyle = '#472812';
        const nailInset = isBridge ? 0.1 : 0.085;
        const nailPts = alongX
          ? [iso.pt(midU, v0 + nailInset, h + 0.08), iso.pt(midU, v1 - nailInset, h + 0.08)]
          : [iso.pt(u0 + nailInset, midV, h + 0.08), iso.pt(u1 - nailInset, midV, h + 0.08)];
        nailPts.forEach(np => {
          ctx.beginPath();
          ctx.arc(np.x, np.y, 0.8, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      };

      type PlankItem = { u0: number; u1: number; v0: number; v1: number; alongX: boolean; idx: number };
      const plankItems: PlankItem[] = [];
      const queuePlankArm = (alongX: boolean, start: number, end: number, seedBase: number, spanW: number): void => {
        const count = Math.max(2, Math.round((end - start) / (isBridge ? 0.19 : 0.165)));
        const step = (end - start) / count;
        const seam = isBridge ? 0.008 : 0.012;
        for (let i = 0; i < count; i++) {
          // Keep outermost edges completely flush with tile borders when bridging water
          const a = start + i * step + (isBridge && i === 0 ? 0 : seam);
          const b = start + (i + 1) * step - (isBridge && i === count - 1 ? 0 : seam);
          if (alongX) plankItems.push({ u0: a, u1: b, v0: -spanW, v1: spanW, alongX: true, idx: seedBase + i });
          else plankItems.push({ u0: -spanW, u1: spanW, v0: a, v1: b, alongX: false, idx: seedBase + i });
        }
      };

      if (isBridge && isJunction) {
        // Simple full edge-to-edge plank deck across water junction tiles
        queuePlankArm(true, -armLimit, armLimit, 10, armLimit);
      } else if (isJunction) {
        if (connectW) queuePlankArm(true, -armLimit, -0.24, 10, 0.255);
        if (connectE) queuePlankArm(true, 0.24, armLimit, 20, 0.255);
        if (connectN) queuePlankArm(false, -armLimit, -0.24, 30, 0.255);
        if (connectS) queuePlankArm(false, 0.24, armLimit, 40, 0.255);
      } else if (connectW || connectE) {
        const uStart = connectW || isBridge ? -armLimit : -0.28;
        const uEnd = connectE || isBridge ? armLimit : 0.28;
        queuePlankArm(true, uStart, uEnd, 10, isBridge ? 0.47 : 0.255);
      } else if (connectN || connectS) {
        const vStart = connectN || isBridge ? -armLimit : -0.28;
        const vEnd = connectS || isBridge ? armLimit : 0.28;
        queuePlankArm(false, vStart, vEnd, 30, isBridge ? 0.47 : 0.255);
      }

      plankItems.sort(
        (a, b) =>
          iso.depth((a.u0 + a.u1) * 0.5, (a.v0 + a.v1) * 0.5) -
          iso.depth((b.u0 + b.u1) * 0.5, (b.v0 + b.v1) * 0.5)
      );
      plankItems.forEach(pl => drawPlank(pl.u0, pl.u1, pl.v0, pl.v1, pl.alongX, pl.idx));

      if (!isBridge && isJunction) {
        // Clean framed landing pad at corner/T/cross intersections on dry land
        iso.drawBox(-0.245, 0.245, -0.245, 0.245, 0.45, 2.05, {
          sideFill: variant.dark,
          topFill: variant.primary,
          stroke: variant.dark,
          lineWidth: 0.8,
          maxShade: 0.16
        });
        iso.poly(
          [
            iso.pt(-0.19, -0.19, 2.1),
            iso.pt(0.19, -0.19, 2.1),
            iso.pt(0.19, 0.19, 2.1),
            iso.pt(-0.19, 0.19, 2.1)
          ],
          variant.secondary,
          'rgba(92, 48, 16, 0.25)',
          0.6
        );
      }

      // Simple low timber side edge curbs along open sides of a bridge over water
      if (isBridge) {
        type BridgeCurb = { u0: number; u1: number; v0: number; v1: number };
        const curbs: BridgeCurb[] = [];
        const edgeOut = 0.495;
        const edgeIn = 0.43;
        if (!connectN) curbs.push({ u0: -armLimit, u1: armLimit, v0: -edgeOut, v1: -edgeIn });
        if (!connectS) curbs.push({ u0: -armLimit, u1: armLimit, v0: edgeIn, v1: edgeOut });
        if (!connectW) curbs.push({ u0: -edgeOut, u1: -edgeIn, v0: -armLimit, v1: armLimit });
        if (!connectE) curbs.push({ u0: edgeIn, u1: edgeOut, v0: -armLimit, v1: armLimit });

        curbs.sort(
          (a, b) =>
            iso.depth((a.u0 + a.u1) * 0.5, (a.v0 + a.v1) * 0.5) -
            iso.depth((b.u0 + b.u1) * 0.5, (b.v0 + b.v1) * 0.5)
        );
        curbs.forEach(c => {
          iso.drawBox(c.u0, c.u1, c.v0, c.v1, deckBaseZ + 0.1, deckTopZ + 1.1, {
            sideFill: variant.dark,
            topFill: variant.secondary,
            stroke: '#3a1f0b',
            lineWidth: 0.7,
            maxShade: 0.18
          });
        });
      }

      if (snowCover > 0.08) {
        ctx.save();
        ctx.globalAlpha = 0.55 * snowCover;
        drawGroundEllipse(-0.04, -0.02, isBridge ? 0.24 : 0.18, isBridge ? 0.2 : 0.15, deckTopZ + 0.25, '#ffffff');
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // Hand-laid cobblestone & river-pebble garden path (Flagstone / Sandstone / Blue Slate / Rose Quartz)
    // Soft organic earthen bed tucked tightly under the rock clusters (no harsh rectangular border)
    const drawSoftBed = (cu: number, cv: number, ru: number, rv: number): void => {
      drawGroundEllipse(cu, cv, ru, rv, -0.35, 'rgba(46, 40, 28, 0.22)');
      drawGroundEllipse(cu, cv, ru * 0.78, rv * 0.78, -0.25, 'rgba(168, 156, 134, 0.14)');
    };
    drawSoftBed(0, 0, 0.23, 0.23);
    if (connectW) {
      drawSoftBed(-0.27, 0, 0.19, 0.2);
      drawSoftBed(-0.42, 0, 0.12, 0.18);
      if (isDiagonal) drawSoftBed(-0.58, 0, 0.16, 0.18);
    }
    if (connectE) {
      drawSoftBed(0.27, 0, 0.19, 0.2);
      drawSoftBed(0.42, 0, 0.12, 0.18);
      if (isDiagonal) drawSoftBed(0.58, 0, 0.16, 0.18);
    }
    if (connectN) {
      drawSoftBed(0, -0.27, 0.2, 0.19);
      drawSoftBed(0, -0.42, 0.18, 0.12);
      if (isDiagonal) drawSoftBed(0, -0.58, 0.18, 0.16);
    }
    if (connectS) {
      drawSoftBed(0, 0.27, 0.2, 0.19);
      drawSoftBed(0, 0.42, 0.18, 0.12);
      if (isDiagonal) drawSoftBed(0, 0.58, 0.18, 0.16);
    }

    const buildCobbleRing = (
      cu: number,
      cv: number,
      ru: number,
      rv: number,
      z: number,
      angle: number,
      stoneSeed: number
    ): IsoVec2[] => {
      const pts: IsoVec2[] = [];
      const steps = 8;
      const cosR = Math.cos(angle);
      const sinR = Math.sin(angle);
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 + 0.18;
        // Organic hand-cut / river-tumbled cobble silhouette with gentle flat facets
        const wobble =
          0.96 +
          0.08 * Math.cos(4 * a + stoneSeed * 0.7) +
          0.07 * Math.sin(3 * a + stoneSeed * 2.3) +
          0.045 * Math.cos(2 * a - stoneSeed * 1.5);
        const lu = Math.cos(a) * ru * wobble;
        const lv = Math.sin(a) * rv * wobble;
        const u = cu + lu * cosR - lv * sinR;
        const v = cv + lu * sinR + lv * cosR;
        pts.push(iso.pt(u, v, z));
      }
      return pts;
    };

    type StoneSpec = {
      cu: number;
      cv: number;
      ru: number;
      rv: number;
      h: number;
      angle: number;
      tone: number;
      idx: number;
    };

    const drawCobbleStone = (st: StoneSpec): void => {
      const { cu, cv, ru, rv, h, angle, tone, idx } = st;
      const sSeed = rand(idx * 11 + 3) * 12;

      // 1. Soft grounded shadow tucked under each small rock
      const shadowRing = buildCobbleRing(cu + 0.013, cv + 0.015, ru * 1.09, rv * 1.09, -0.25, angle, sSeed);
      iso.poly(shadowRing, 'rgba(16, 26, 14, 0.34)');

      // 2. 3D beveled rock sides (shaded darker on bottom-right, slightly softer on top-left)
      const baseRing = buildCobbleRing(cu, cv, ru, rv, 0, angle, sSeed);
      const topRing = buildCobbleRing(cu, cv, ru * 0.88, rv * 0.88, h, angle, sSeed);
      iso.poly(baseRing, variant.dark, variant.dark, 0.72);
      for (let i = 0; i < baseRing.length; i++) {
        const n = (i + 1) % baseRing.length;
        const quad = [baseRing[i], baseRing[n], topRing[n], topRing[i]];
        const midX = (baseRing[i].x + baseRing[n].x) * 0.5;
        const midY = (baseRing[i].y + baseRing[n].y) * 0.5;
        const cPtBase = iso.pt(cu, cv, 0);
        const isLitSide = midX - cPtBase.x + (midY - cPtBase.y) < 0;
        iso.poly(quad, isLitSide ? variant.accent : variant.dark);
      }

      // 3. Natural mottled stone top face with subtle per-rock tone variation
      const cPt = iso.pt(cu, cv, h);
      const topGrad = ctx.createRadialGradient(
        cPt.x - ru * 14,
        cPt.y - rv * 10,
        0.4,
        cPt.x + ru * 4,
        cPt.y + rv * 4,
        Math.max(ru, rv) * 44
      );
      if (tone === 0) {
        topGrad.addColorStop(0, variant.secondary);
        topGrad.addColorStop(0.55, variant.primary);
        topGrad.addColorStop(1, variant.accent);
      } else if (tone === 1) {
        topGrad.addColorStop(0, variant.secondary);
        topGrad.addColorStop(0.68, variant.secondary);
        topGrad.addColorStop(1, variant.primary);
      } else if (tone === 2) {
        topGrad.addColorStop(0, variant.primary);
        topGrad.addColorStop(0.6, variant.accent);
        topGrad.addColorStop(1, variant.dark);
      } else {
        topGrad.addColorStop(0, variant.primary);
        topGrad.addColorStop(0.58, variant.primary);
        topGrad.addColorStop(1, variant.accent);
      }
      iso.poly(topRing, topGrad, variant.dark, 0.62);

      // 4. Crisp upper-left sunlit stone rim highlight (tactile, matte-stone look)
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = ru > 0.06 ? 0.78 : 0.58;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      // Pick the upper-left vertices in screen space
      let bestStart = 0;
      let bestScore = Infinity;
      for (let i = 0; i < topRing.length; i++) {
        const sc = topRing[i].x + topRing[i].y;
        if (sc < bestScore) {
          bestScore = sc;
          bestStart = i;
        }
      }
      const prevIdx = (bestStart - 1 + topRing.length) % topRing.length;
      const nextIdx = (bestStart + 1) % topRing.length;
      ctx.moveTo(
        (topRing[prevIdx].x + topRing[bestStart].x) * 0.5,
        (topRing[prevIdx].y + topRing[bestStart].y) * 0.5
      );
      ctx.lineTo(topRing[bestStart].x, topRing[bestStart].y);
      ctx.lineTo(
        (topRing[bestStart].x + topRing[nextIdx].x) * 0.5,
        (topRing[bestStart].y + topRing[nextIdx].y) * 0.5
      );
      ctx.stroke();

      // Tiny mineral speckle on larger cobbles
      if (ru >= 0.068) {
        ctx.fillStyle = 'rgba(32, 36, 42, 0.18)';
        const sp = iso.pt(cu + ru * 0.24, cv + rv * 0.16, h + 0.08);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 0.58, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Gentle winter snow dusting perched on top of the cobbles
      if (snowCover > 0.08 && ru >= 0.05) {
        ctx.save();
        ctx.globalAlpha = 0.62 * snowCover;
        const snowRing = buildCobbleRing(
          cu - ru * 0.05,
          cv - rv * 0.06,
          ru * 0.62,
          rv * 0.58,
          h + 0.12,
          angle,
          sSeed + 0.8
        );
        iso.poly(snowRing, '#ffffff');
        ctx.restore();
      }
    };

    const stones: StoneSpec[] = [];
    let nextIdx = 1;

    // Collision-aware stone placer so cobbles fit snugly like real masonry without awkward stacking
    const tryAddStone = (
      cu: number,
      cv: number,
      ru: number,
      rv: number,
      h: number,
      angle?: number,
      toneOverride?: number,
      minGapFactor = 0.86
    ): boolean => {
      const idx = nextIdx++;
      for (let i = 0; i < stones.length; i++) {
        const o = stones[i];
        const du = cu - o.cu;
        const dv = cv - o.cv;
        const rx = (ru + o.ru) * minGapFactor;
        const ry = (rv + o.rv) * minGapFactor;
        if ((du * du) / (rx * rx) + (dv * dv) / (ry * ry) < 1) {
          return false;
        }
      }
      stones.push({
        cu,
        cv,
        ru,
        rv,
        h,
        angle: angle !== undefined ? angle : (rand(idx * 5 + 1) - 0.5) * 0.65,
        tone: toneOverride !== undefined ? toneOverride : Math.floor(rand(idx * 9 + 2) * 4),
        idx
      });
      return true;
    };

    // 1. Center hub cluster: 4–5 small varied fitted cobbles (no giant pancake slab)
    const straightHorizontal = (connectW || connectE) && !connectN && !connectS;
    const straightVertical = (connectN || connectS) && !connectW && !connectE;

    if (straightHorizontal) {
      // Staggered 2-row small cobble center aligned along U
      tryAddStone(-0.075 + (rand(1) - 0.5) * 0.02, -0.08 + (rand(2) - 0.5) * 0.02, 0.082, 0.068, 1.55, 0.12, 0);
      tryAddStone(0.08 + (rand(3) - 0.5) * 0.02, -0.07 + (rand(4) - 0.5) * 0.02, 0.074, 0.064, 1.4, -0.15, 1);
      tryAddStone(-0.06 + (rand(5) - 0.5) * 0.02, 0.08 + (rand(6) - 0.5) * 0.02, 0.076, 0.066, 1.45, -0.1, 3);
      tryAddStone(0.085 + (rand(7) - 0.5) * 0.02, 0.075 + (rand(8) - 0.5) * 0.02, 0.08, 0.064, 1.5, 0.16, 2);
      tryAddStone(0.005, 0.005, 0.044, 0.04, 1.15, 0.25, 1, 0.78);
    } else if (straightVertical) {
      // Staggered 2-row small cobble center aligned along V
      tryAddStone(-0.08 + (rand(1) - 0.5) * 0.02, -0.075 + (rand(2) - 0.5) * 0.02, 0.068, 0.082, 1.55, -0.12, 0);
      tryAddStone(-0.07 + (rand(3) - 0.5) * 0.02, 0.08 + (rand(4) - 0.5) * 0.02, 0.064, 0.074, 1.4, 0.15, 1);
      tryAddStone(0.08 + (rand(5) - 0.5) * 0.02, -0.06 + (rand(6) - 0.5) * 0.02, 0.066, 0.076, 1.45, 0.1, 3);
      tryAddStone(0.075 + (rand(7) - 0.5) * 0.02, 0.085 + (rand(8) - 0.5) * 0.02, 0.064, 0.08, 1.5, -0.16, 2);
      tryAddStone(0.005, 0.005, 0.04, 0.044, 1.15, -0.25, 1, 0.78);
    } else {
      // Cozy circular cobble rosette for corners, T-junctions, crossroads, or standalone pads
      tryAddStone((rand(1) - 0.5) * 0.025, (rand(2) - 0.5) * 0.025, 0.082, 0.078, 1.6, 0.1, 0);
      tryAddStone(-0.125, -0.11, 0.068, 0.062, 1.42, -0.22, 1);
      tryAddStone(0.125, -0.115, 0.066, 0.064, 1.38, 0.24, 2);
      tryAddStone(-0.12, 0.12, 0.064, 0.066, 1.45, 0.18, 3);
      tryAddStone(0.125, 0.115, 0.07, 0.062, 1.4, -0.2, 1);
    }

    // 2. Multi-row small cobbles extending smoothly along each connected arm
    const populateArm = (dirU: number, dirV: number, seedBase: number): void => {
      const alongX = dirU !== 0;
      const perpU = alongX ? 0 : 1;
      const perpV = alongX ? 1 : 0;
      const maxDist = armLimit - 0.048;
      // Staggered rows of smaller stones from center hub out to tile edge
      const rowSpecs = isDiagonal
        ? [
            { d: 0.255, mode: 'triple' as const },
            { d: 0.395, mode: 'pair' as const },
            { d: 0.525, mode: 'triple' as const },
            { d: 0.645, mode: 'pair' as const }
          ]
        : [
            { d: 0.255, mode: 'triple' as const },
            { d: 0.41, mode: 'pair' as const }
          ];

      rowSpecs.forEach((row, rIdx) => {
        if (row.d > maxDist + 0.02) return;
        const sBase = seedBase + rIdx * 17;
        if (row.mode === 'triple') {
          // Center small cobble + 2 cozy flank rocks
          const cJitAlong = (rand(sBase + 1) - 0.5) * 0.025;
          const cJitAcross = (rand(sBase + 2) - 0.5) * 0.03;
          const dC = row.d + cJitAlong;
          const rAlongC = 0.064 + rand(sBase + 3) * 0.014;
          const rAcrossC = 0.072 + rand(sBase + 4) * 0.014;
          tryAddStone(
            dirU * dC + perpU * cJitAcross,
            dirV * dC + perpV * cJitAcross,
            alongX ? rAlongC : rAcrossC,
            alongX ? rAcrossC : rAlongC,
            1.45 + rand(sBase + 5) * 0.2,
            undefined,
            (rIdx + seedBase) % 4
          );

          // Left and right flanking smaller stones
          [-1, 1].forEach((side, sIdx) => {
            const lat = side * (0.145 + (rand(sBase + 6 + sIdx) - 0.5) * 0.02);
            const dS = row.d + (rand(sBase + 8 + sIdx) - 0.5) * 0.032;
            const rA = 0.056 + rand(sBase + 10 + sIdx) * 0.012;
            const rB = 0.052 + rand(sBase + 12 + sIdx) * 0.012;
            tryAddStone(
              dirU * dS + perpU * lat,
              dirV * dS + perpV * lat,
              alongX ? rA : rB,
              alongX ? rB : rA,
              1.22 + rand(sBase + 14 + sIdx) * 0.18
            );
          });
        } else {
          // Pair of side-by-side medium-small cobbles reaching cleanly toward the tile border
          [-1, 1].forEach((side, sIdx) => {
            const lat = side * (0.092 + (rand(sBase + 1 + sIdx) - 0.5) * 0.022);
            const dS = Math.min(maxDist, row.d + (rand(sBase + 3 + sIdx) - 0.5) * 0.024);
            const rAlong = 0.068 + rand(sBase + 5 + sIdx) * 0.012;
            const rAcross = 0.074 + rand(sBase + 7 + sIdx) * 0.014;
            tryAddStone(
              dirU * dS + perpU * lat,
              dirV * dS + perpV * lat,
              alongX ? rAlong : rAcross,
              alongX ? rAcross : rAlong,
              1.38 + rand(sBase + 9 + sIdx) * 0.22
            );
          });
          // Small outer border pebbles tucked at the edges of the pair row
          [-1, 1].forEach((side, sIdx) => {
            if (rand(sBase + 11 + sIdx) < 0.35) return;
            const lat = side * (0.195 + (rand(sBase + 13 + sIdx) - 0.5) * 0.015);
            const dP = Math.min(maxDist, row.d + (rand(sBase + 15 + sIdx) - 0.5) * 0.04);
            tryAddStone(
              dirU * dP + perpU * lat,
              dirV * dP + perpV * lat,
              0.038 + rand(sBase + 16) * 0.008,
              0.036 + rand(sBase + 17) * 0.008,
              1.02
            );
          });
        }
      });
    };

    if (connectW) populateArm(-1, 0, 40);
    if (connectE) populateArm(1, 0, 120);
    if (connectN) populateArm(0, -1, 200);
    if (connectS) populateArm(0, 1, 280);

    // 3. Charming scattered river pebbles tucked organically along the path edges
    const edgePebbles = [
      { cu: -0.21, cv: -0.19, r: 0.04 },
      { cu: 0.21, cv: 0.19, r: 0.038 },
      { cu: -0.19, cv: 0.21, r: 0.036 },
      { cu: 0.2, cv: -0.2, r: 0.038 },
      { cu: -0.02, cv: -0.21, r: 0.035 },
      { cu: 0.02, cv: 0.21, r: 0.035 },
      { cu: -0.21, cv: 0.02, r: 0.035 },
      { cu: 0.21, cv: -0.02, r: 0.035 }
    ];
    edgePebbles.forEach((pb, i) => {
      if (rand(360 + i) > 0.38) {
        const jU = (rand(380 + i) - 0.5) * 0.035;
        const jV = (rand(400 + i) - 0.5) * 0.035;
        tryAddStone(pb.cu + jU, pb.cv + jV, pb.r, pb.r * 0.88, 1.0 + rand(420 + i) * 0.18, undefined, undefined, 0.9);
      }
    });

    // Sort small rocks back-to-front so 3D bevels overlap cleanly
    stones.sort((a, b) => iso.depth(a.cu, a.cv) - iso.depth(b.cu, b.cv));
    stones.forEach(st => drawCobbleStone(st));

    // Delicate mossy grass tufts peeking between the smaller rocks
    if (snowCover < 0.7) {
      ctx.save();
      ctx.globalAlpha = 1 - snowCover * 0.65;
      const tuftSpots = [
        { u: -0.19, v: 0.16 },
        { u: 0.18, v: -0.17 },
        { u: -0.16, v: -0.17 }
      ];
      tuftSpots.forEach((ts, i) => {
        if (rand(450 + i) < 0.35) return;
        const p = iso.pt(ts.u, ts.v, 0.2);
        ctx.strokeStyle = '#3d8f44';
        ctx.lineWidth = 1.05;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 1.6, p.y - 2.4);
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 1.4, p.y - 2.6);
        ctx.stroke();
      });
      ctx.restore();
    }

    ctx.restore();
  }

  function drawParkFence(
    gx: number,
    gy: number,
    colorId?: string,
    rotation?: DecorRotation,
    neighbors?: NeighborMask
  ): void {
    const pos = getCenteredTilePos(gx, gy);
    const scale = getScale();
    const variant = resolveDecorColorVariant('fence', colorId);
    const rot = normalizeDecorRotation(rotation);
    const isDiagonal = rot % 2 === 1;
    // Even steps (0°, 90°, 180°, 270°) lock strictly to tile centerlines (u = Δgx, v = Δgy) for seamless N/S/E/W fences;
    // odd steps (45°, 135°, 225°, 315°) angle 45° centered cleanly through the tile and connect across diagonal corners.
    const iso = createIsoProjector(isDiagonal ? Math.PI / 4 + rot * (Math.PI / 4) : Math.PI / 4);
    const nb: NeighborMask = neighbors || { n: false, s: false, e: false, w: false };
    const gridSize = getGridSize();
    const onWestEdge = gx === 0;
    const onEastEdge = gx === gridSize - 1;
    const onNorthEdge = gy === 0;
    const onSouthEdge = gy === gridSize - 1;
    const onVerticalOnlyEdge = (onWestEdge || onEastEdge) && !onNorthEdge && !onSouthEdge;
    const anchor = getFenceAnchorOffset(gx, gy, gridSize, rot);
    const anchorU = anchor.u;
    const anchorV = anchor.v;

    let hasAnyNeighbor = false;
    // Standalone fences on West/East outer borders default along the vertical island edge (and rotate 90° with rot % 4 === 2)
    let standAlongX = onVerticalOnlyEdge ? rot % 4 === 2 : rot % 4 === 0;
    let connectW = false;
    let connectE = false;
    let connectN = false;
    let connectS = false;
    let armLimit = 0.5;
    if (isDiagonal) {
      const posU = rot === 1 ? Boolean(nb.se) : rot === 3 ? Boolean(nb.sw) : rot === 5 ? Boolean(nb.nw) : Boolean(nb.ne);
      const negU = rot === 1 ? Boolean(nb.nw) : rot === 3 ? Boolean(nb.ne) : rot === 5 ? Boolean(nb.se) : Boolean(nb.sw);
      hasAnyNeighbor = posU || negU;
      standAlongX = true;
      connectW = hasAnyNeighbor ? negU : true;
      connectE = hasAnyNeighbor ? posU : true;
      armLimit = Math.SQRT1_2;
    } else {
      hasAnyNeighbor = nb.n || nb.s || nb.e || nb.w;
      connectW = hasAnyNeighbor ? nb.w : standAlongX;
      connectE = hasAnyNeighbor ? nb.e : standAlongX;
      connectN = hasAnyNeighbor ? nb.n : !standAlongX;
      connectS = hasAnyNeighbor ? nb.s : !standAlongX;
    }
    const isIron = variant.id === 'iron';
    const snowCover = deps.getSnowGroundCover();

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    // Soft grounded shadow along the fence line (respecting outer-edge alignment)
    const drawShadowBar = (u0: number, u1: number, v0: number, v1: number): void => {
      iso.poly(
        [iso.pt(u0, v0, -0.35), iso.pt(u1, v0, -0.35), iso.pt(u1, v1, -0.35), iso.pt(u0, v1, -0.35)],
        'rgba(18, 24, 20, 0.25)'
      );
    };
    if (hasAnyNeighbor) {
      drawShadowBar(anchorU - 0.11, anchorU + 0.11, anchorV - 0.11, anchorV + 0.11);
      if (connectW) drawShadowBar(-armLimit, anchorU, anchorV - 0.075, anchorV + 0.075);
      if (connectE) drawShadowBar(anchorU, armLimit, anchorV - 0.075, anchorV + 0.075);
      if (connectN) drawShadowBar(anchorU - 0.075, anchorU + 0.075, -armLimit, anchorV);
      if (connectS) drawShadowBar(anchorU - 0.075, anchorU + 0.075, anchorV, armLimit);
    } else if (standAlongX) {
      drawShadowBar(-0.46, 0.46, anchorV - 0.08, anchorV + 0.08);
    } else {
      drawShadowBar(anchorU - 0.08, anchorU + 0.08, -0.46, 0.46);
    }

    type FencePart = { d: number; draw: () => void };
    const parts: FencePart[] = [];

    const pushPost = (u: number, v: number, tall = 20.0, half = 0.068): void => {
      parts.push({
        d: iso.depth(u, v) + 0.004,
        draw: () => {
          // Grounded base plinth collar
          const plinthHalf = half * 1.26;
          iso.drawBox(u - plinthHalf, u + plinthHalf, v - plinthHalf, v + plinthHalf, 0, 2.2, {
            sideFill: variant.accent,
            topFill: variant.primary,
            stroke: variant.dark,
            lineWidth: 0.72,
            maxShade: 0.22
          });

          // Main fence post shaft
          iso.drawBox(u - half, u + half, v - half, v + half, 2.0, tall, {
            sideFill: variant.primary,
            topFill: variant.secondary,
            stroke: variant.dark,
            lineWidth: 0.82,
            maxShade: 0.22
          });

          // Molding collar under finial
          const collarHalf = half * 1.24;
          iso.drawBox(u - collarHalf, u + collarHalf, v - collarHalf, v + collarHalf, tall - 0.4, tall + 1.5, {
            sideFill: isIron ? variant.primary : variant.secondary,
            topFill: isIron ? variant.secondary : '#ffffff',
            stroke: variant.dark,
            lineWidth: 0.75,
            maxShade: 0.16
          });

          if (isIron) {
            // Gilded Victorian brass ball finial
            const ballPt = iso.pt(u, v, tall + 3.6);
            const ballGrad = ctx.createRadialGradient(
              ballPt.x - 1.1,
              ballPt.y - 1.2,
              0.4,
              ballPt.x,
              ballPt.y,
              3.2
            );
            ballGrad.addColorStop(0, '#fff7cc');
            ballGrad.addColorStop(0.55, variant.accent);
            ballGrad.addColorStop(1, '#9e7424');
            ctx.fillStyle = ballGrad;
            ctx.strokeStyle = variant.dark;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.arc(ballPt.x, ballPt.y, 2.75, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            // Sculpted pyramidal wood cap finial
            const capH = half * 1.08;
            const zBase = tall + 1.5;
            const zTip = tall + 4.0;
            const p00 = iso.pt(u - capH, v - capH, zBase);
            const p10 = iso.pt(u + capH, v - capH, zBase);
            const p11 = iso.pt(u + capH, v + capH, zBase);
            const p01 = iso.pt(u - capH, v + capH, zBase);
            const apex = iso.pt(u, v, zTip);
            const faces: Array<{ pts: IsoVec2[]; nu: number; nv: number }> = [
              { pts: [p01, p11, apex], nu: 0, nv: 1 },
              { pts: [p11, p10, apex], nu: 1, nv: 0 },
              { pts: [p10, p00, apex], nu: 0, nv: -1 },
              { pts: [p00, p01, apex], nu: -1, nv: 0 }
            ];
            faces.forEach(f => {
              if (iso.isVisible(f.pts)) {
                iso.drawShadedPoly(f.pts, variant.secondary, f.nu, f.nv, variant.dark, 0.72, 0.22);
              }
            });
          }

          // Cozy winter snow pillow on finial
          if (snowCover > 0.06) {
            const capPt = iso.pt(u, v, tall + 3.8);
            ctx.save();
            ctx.globalAlpha = 0.9 * snowCover;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.ellipse(capPt.x, capPt.y, 3.8, 1.9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      });
    };

    const pushPointedPicket = (u: number, v: number, alongX: boolean): void => {
      parts.push({
        d: iso.depth(u, v) + 0.002,
        draw: () => {
          if (isIron) {
            // Slender wrought-iron baluster + gilded spearhead tip
            const r = 0.022;
            iso.drawBox(u - r, u + r, v - r, v + r, 2.0, 17.0, {
              sideFill: variant.primary,
              topFill: variant.secondary,
              stroke: variant.dark,
              lineWidth: 0.6,
              maxShade: 0.2
            });
            const tipBase = iso.pt(u, v, 16.8);
            const tipTop = iso.pt(u, v, 20.1);
            const tipMid = iso.pt(u, v, 18.2);
            ctx.fillStyle = variant.accent;
            ctx.strokeStyle = variant.dark;
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(tipTop.x, tipTop.y);
            ctx.lineTo(tipMid.x + 1.8, tipMid.y);
            ctx.lineTo(tipBase.x, tipBase.y);
            ctx.lineTo(tipMid.x - 1.8, tipMid.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            // Crisp cottage wood picket slat with true pointed top
            const pwU = alongX ? 0.042 : 0.028;
            const pwV = alongX ? 0.028 : 0.042;
            const zBodyTop = 15.2;
            const zPointTop = 18.4;

            iso.drawBox(u - pwU, u + pwU, v - pwV, v + pwV, 1.4, zBodyTop, {
              sideFill: variant.primary,
              topFill: variant.secondary,
              stroke: variant.dark,
              lineWidth: 0.68,
              maxShade: 0.18
            });

            // Pointed triangular gable tip along the picket's broad face
            const ridgeA = alongX ? iso.pt(u, v - pwV, zPointTop) : iso.pt(u - pwU, v, zPointTop);
            const ridgeB = alongX ? iso.pt(u, v + pwV, zPointTop) : iso.pt(u + pwU, v, zPointTop);
            const c00 = iso.pt(u - pwU, v - pwV, zBodyTop);
            const c10 = iso.pt(u + pwU, v - pwV, zBodyTop);
            const c11 = iso.pt(u + pwU, v + pwV, zBodyTop);
            const c01 = iso.pt(u - pwU, v + pwV, zBodyTop);

            const tipFaces = alongX
              ? [
                  { pts: [c01, c11, ridgeB], nu: 0, nv: 1, fill: variant.primary },
                  { pts: [c10, c00, ridgeA], nu: 0, nv: -1, fill: variant.primary },
                  { pts: [c11, c10, ridgeA, ridgeB], nu: 1, nv: 0, fill: variant.secondary },
                  { pts: [c00, c01, ridgeB, ridgeA], nu: -1, nv: 0, fill: variant.secondary }
                ]
              : [
                  { pts: [c11, c10, ridgeB], nu: 1, nv: 0, fill: variant.primary },
                  { pts: [c00, c01, ridgeA], nu: -1, nv: 0, fill: variant.primary },
                  { pts: [c01, c11, ridgeB, ridgeA], nu: 0, nv: 1, fill: variant.secondary },
                  { pts: [c10, c00, ridgeA, ridgeB], nu: 0, nv: -1, fill: variant.secondary }
                ];

            tipFaces.forEach(f => {
              if (iso.isVisible(f.pts)) {
                iso.drawShadedPoly(f.pts, f.fill, f.nu, f.nv, variant.dark, 0.65, 0.18);
              }
            });
          }
        }
      });
    };

    const pushSpanRailsAndPickets = (
      alongX: boolean,
      fixedCoord: number,
      start: number,
      end: number,
      hasPostAtStart: boolean,
      hasPostAtEnd: boolean
    ): void => {
      const minC = Math.min(start, end);
      const maxC = Math.max(start, end);
      const spanLen = maxC - minC;
      if (spanLen < 0.03) return;

      const postPadMin = (start <= end ? hasPostAtStart : hasPostAtEnd) ? 0.062 : 0;
      const postPadMax = (start <= end ? hasPostAtEnd : hasPostAtStart) ? 0.062 : 0;
      const innerMin = minC + postPadMin;
      const innerMax = maxC - postPadMax;
      const innerLen = innerMax - innerMin;
      if (innerLen <= 0.01) return;

      // Dynamically space pickets cleanly across any arm length (including longer outer-edge arms!)
      const picketCoords: number[] = [];
      if (innerLen >= 0.11) {
        const picketCount = Math.max(1, Math.round(innerLen / 0.21));
        for (let i = 0; i < picketCount; i++) {
          const t = (i + 0.5) / picketCount;
          picketCoords.push(innerMin + t * innerLen);
        }
      }

      // Split each horizontal rail into sub-segments strictly between adjacent posts and pickets
      // so every post, picket, and rail sub-segment sorts identically regardless of island rotation!
      const railHalf = isIron ? 0.022 : 0.028;
      const railLevels = isIron ? [3.4, 14.6] : [4.8, 12.6];
      const railThick = isIron ? 1.5 : 2.1;
      const picketHalf = isIron ? 0.022 : 0.042;

      const railBreaks: number[] = [innerMin];
      picketCoords.forEach(c => {
        railBreaks.push(Math.max(innerMin, c - picketHalf * 0.85));
        railBreaks.push(Math.min(innerMax, c + picketHalf * 0.85));
      });
      railBreaks.push(innerMax);

      for (let s = 0; s < railBreaks.length; s += 2) {
        const segA = railBreaks[s];
        const segB = railBreaks[s + 1];
        if (segB - segA < 0.008) continue;
        const u0 = alongX ? segA : fixedCoord - railHalf;
        const u1 = alongX ? segB : fixedCoord + railHalf;
        const v0 = alongX ? fixedCoord - railHalf : segA;
        const v1 = alongX ? fixedCoord + railHalf : segB;
        const midU = (u0 + u1) * 0.5;
        const midV = (v0 + v1) * 0.5;
        for (const zBase of railLevels) {
          parts.push({
            d: iso.depth(midU, midV),
            draw: () => {
              iso.drawBox(u0, u1, v0, v1, zBase, zBase + railThick, {
                sideFill: isIron ? variant.primary : variant.accent,
                topFill: variant.secondary,
                stroke: variant.dark,
                lineWidth: 0.72,
                maxShade: 0.18
              });
            }
          });
        }
      }

      // Wrought-iron decorative upper ring filigree between rails + pointed pickets
      for (const coord of picketCoords) {
        const pu = alongX ? coord : fixedCoord;
        const pv = alongX ? fixedCoord : coord;
        if (isIron) {
          parts.push({
            d: iso.depth(pu, pv) + 0.001,
            draw: () => {
              const p = iso.pt(pu, pv, 13.0);
              ctx.strokeStyle = variant.dark;
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.arc(p.x, p.y, 1.9, 0, Math.PI * 2);
              ctx.stroke();
            }
          });
        }
        pushPointedPicket(pu, pv, alongX);
      }
    };

    if (hasAnyNeighbor) {
      // Connected mode: main post at (anchorU, anchorV) + rails reaching flush to ±armLimit on each connected edge!
      pushPost(anchorU, anchorV);
      if (connectW) pushSpanRailsAndPickets(true, anchorV, -armLimit, anchorU, false, true);
      if (connectE) pushSpanRailsAndPickets(true, anchorV, anchorU, armLimit, true, false);
      if (connectN) pushSpanRailsAndPickets(false, anchorU, -armLimit, anchorV, false, true);
      if (connectS) pushSpanRailsAndPickets(false, anchorU, anchorV, armLimit, true, false);
    } else {
      // Standalone single-tile fence segment: two neat end posts along the aligned outer edge or centerline
      const alongX = standAlongX;
      if (alongX) {
        pushPost(-0.42, anchorV, 19.6, 0.064);
        pushPost(0.42, anchorV, 19.6, 0.064);
        pushSpanRailsAndPickets(true, anchorV, -0.42, 0.42, true, true);
      } else {
        pushPost(anchorU, -0.42, 19.6, 0.064);
        pushPost(anchorU, 0.42, 19.6, 0.064);
        pushSpanRailsAndPickets(false, anchorU, -0.42, 0.42, true, true);
      }
    }

    parts.sort((a, b) => a.d - b.d);
    parts.forEach(p => p.draw());

    ctx.restore();
  }

  return {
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
    drawMushroomCluster,
    drawSteppingPath,
    drawParkFence,
    drawBoneSprite,
    drawWorldTreat,
    drawTennisBall,
    drawFrisbee,
    drawDuck,
    clearStaticDecorCache
  };
}
