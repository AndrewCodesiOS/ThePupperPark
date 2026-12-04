import { drawMiniSparkle } from './isoProjection';

export type ExpansionCutscenePhase = 'idle' | 'anticipation' | 'rising' | 'celebration' | 'outro';

export interface ExpansionTileWaveItem {
  gx: number;
  gy: number;
  waveIndex: number;
  startSec: number;
  durationSec: number;
  isKeystone: boolean;
  started: boolean;
  landed: boolean;
}

export interface ExpansionTileRiseState {
  isNewTile: boolean;
  visible: boolean;
  /** Positive pixels downward (below final resting position); negative briefly on overshoot bounce. */
  offsetY: number;
  alpha: number;
  glowAlpha: number;
  landed: boolean;
}

export interface ExpansionCutsceneStartOptions {
  startAngle: number;
  startZoom: number;
  targetAngle?: number;
  targetZoom?: number;
  reducedMotion?: boolean;
  isReplay?: boolean;
  parkName?: string;
}

export interface ExpansionCutsceneCallbacks {
  onTileStart?: (tile: ExpansionTileWaveItem) => void;
  onTileLand?: (tile: ExpansionTileWaveItem) => void;
  onCelebrationStart?: () => void;
  onOutroStart?: () => void;
  onFinish?: () => void;
}

interface ConfettiPetal {
  xNorm: number;
  yNorm: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  w: number;
  h: number;
  color: string;
  phase: number;
  isStar: boolean;
}

const CONFETTI_COLORS = ['#ffeaa7', '#55efc4', '#fdcb6e', '#ff9ff3', '#74b9ff', '#ffffff'];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutBack(t: number, overshoot = 1.55): number {
  const x = clamp01(t);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
}

/** Shortest signed angular delta from `from` to `to` in [-PI, PI]. */
export function shortestAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Builds the symmetric 15-tile outer-rim wave schedule for expanding 7×7 -> 8×8.
 * Pairs race down both outer edges from (7,0)/(0,7) and converge on the front keystone corner (7,7).
 */
export function buildExpansionWaveSchedule(
  waveStartSec: number,
  stepSec: number,
  riseDurationSec: number
): ExpansionTileWaveItem[] {
  const items: ExpansionTileWaveItem[] = [];
  for (let i = 0; i < 7; i++) {
    const start = waveStartSec + i * stepSec;
    items.push({
      gx: 7,
      gy: i,
      waveIndex: i,
      startSec: start,
      durationSec: riseDurationSec,
      isKeystone: false,
      started: false,
      landed: false
    });
    items.push({
      gx: i,
      gy: 7,
      waveIndex: i,
      startSec: start + 0.035,
      durationSec: riseDurationSec,
      isKeystone: false,
      started: false,
      landed: false
    });
  }
  items.push({
    gx: 7,
    gy: 7,
    waveIndex: 7,
    startSec: waveStartSec + 7 * stepSec + 0.08,
    durationSec: riseDurationSec + 0.14,
    isKeystone: true,
    started: false,
    landed: false
  });
  return items;
}

export class ParkExpansionCutscene {
  private active = false;
  private elapsed = 0;
  private reducedMotion = false;
  private isReplay = false;
  private parkName = 'PupperPark';

  // Timeline markers (seconds)
  private anticipationEnd = 0.95;
  private celebrationStart = 3.25;
  private outroStart = 5.45;
  private totalDuration = 6.35;

  // Camera interpolation state
  private startAngle = 0;
  private targetAngle = 0;
  private startZoom = 1;
  private targetZoom = 1;

  // Event trigger flags
  private celebrationFired = false;
  private outroFired = false;

  // Tile wave lookup
  private waveItems: ExpansionTileWaveItem[] = [];
  private waveLookup = new Map<string, ExpansionTileWaveItem>();

  // Celebration confetti & shockwave state
  private confetti: ConfettiPetal[] = [];
  private shakeTimer = 0;
  private shakeDuration = 0.38;

  isActive(): boolean {
    return this.active;
  }

  getIsReplay(): boolean {
    return this.isReplay;
  }

  getParkName(): string {
    return this.parkName;
  }

  getElapsed(): number {
    return this.elapsed;
  }

  getTotalDuration(): number {
    return this.totalDuration;
  }

  getPhase(): ExpansionCutscenePhase {
    if (!this.active) return 'idle';
    if (this.elapsed < this.anticipationEnd) return 'anticipation';
    if (this.elapsed < this.celebrationStart) return 'rising';
    if (this.elapsed < this.outroStart) return 'celebration';
    return 'outro';
  }

  start(opts: ExpansionCutsceneStartOptions): void {
    this.active = true;
    this.elapsed = 0;
    this.reducedMotion = Boolean(opts.reducedMotion);
    this.isReplay = Boolean(opts.isReplay);
    this.parkName = (opts.parkName || 'PupperPark').trim() || 'PupperPark';

    this.startAngle = Number.isFinite(opts.startAngle) ? opts.startAngle : 0;
    this.targetAngle = Number.isFinite(opts.targetAngle ?? 0) ? (opts.targetAngle ?? 0) : 0;
    this.startZoom = Number.isFinite(opts.startZoom) ? opts.startZoom : 1;
    this.targetZoom = Number.isFinite(opts.targetZoom ?? 1) ? (opts.targetZoom ?? 1) : 1;

    this.celebrationFired = false;
    this.outroFired = false;
    this.shakeTimer = 0;

    if (this.reducedMotion) {
      this.anticipationEnd = 0.25;
      this.celebrationStart = 0.65;
      this.outroStart = 2.3;
      this.totalDuration = 2.8;
      this.waveItems = buildExpansionWaveSchedule(0.22, 0.02, 0.28);
    } else {
      this.anticipationEnd = 0.95;
      this.celebrationStart = 3.25;
      this.outroStart = 5.45;
      this.totalDuration = 6.35;
      this.waveItems = buildExpansionWaveSchedule(0.95, 0.21, 0.62);
    }

    this.waveLookup.clear();
    for (const item of this.waveItems) {
      this.waveLookup.set(`${item.gx},${item.gy}`, item);
    }

    this.confetti = Array.from({ length: this.reducedMotion ? 16 : 44 }, (_, idx) => ({
      xNorm: 0.08 + Math.random() * 0.84,
      yNorm: -0.06 - Math.random() * 0.42,
      vx: (Math.random() - 0.5) * 0.07,
      vy: 0.16 + Math.random() * 0.17,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 5.2,
      w: 5.5 + Math.random() * 4.5,
      h: 3.0 + Math.random() * 2.8,
      color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
      phase: Math.random() * Math.PI * 2,
      isStar: idx % 4 === 0
    }));
  }

  skip(callbacks?: ExpansionCutsceneCallbacks): void {
    if (!this.active) return;
    this.active = false;
    this.elapsed = this.totalDuration;
    this.shakeTimer = 0;
    for (const item of this.waveItems) {
      item.started = true;
      item.landed = true;
    }
    callbacks?.onFinish?.();
  }

  step(dt: number, callbacks?: ExpansionCutsceneCallbacks): void {
    if (!this.active) return;
    const clampedDt = Math.max(0, Math.min(0.1, dt));
    this.elapsed += clampedDt;

    for (const item of this.waveItems) {
      if (!item.started && this.elapsed >= item.startSec) {
        item.started = true;
        callbacks?.onTileStart?.(item);
      }
      if (!item.landed && this.elapsed >= item.startSec + item.durationSec) {
        item.landed = true;
        if (item.isKeystone && !this.reducedMotion) {
          this.shakeTimer = this.shakeDuration;
        }
        callbacks?.onTileLand?.(item);
      }
    }

    if (!this.celebrationFired && this.elapsed >= this.celebrationStart) {
      this.celebrationFired = true;
      if (!this.reducedMotion && this.shakeTimer <= 0) {
        this.shakeTimer = this.shakeDuration * 0.85;
      }
      callbacks?.onCelebrationStart?.();
    }

    if (!this.outroFired && this.elapsed >= this.outroStart) {
      this.outroFired = true;
      callbacks?.onOutroStart?.();
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - clampedDt);
    }

    if (this.elapsed >= this.celebrationStart - 0.15) {
      for (const petal of this.confetti) {
        petal.xNorm += (petal.vx + Math.sin(this.elapsed * 3.1 + petal.phase) * 0.025) * clampedDt;
        petal.yNorm += petal.vy * clampedDt;
        petal.rot += petal.vRot * clampedDt;
      }
    }

    if (this.elapsed >= this.totalDuration) {
      this.active = false;
      this.shakeTimer = 0;
      callbacks?.onFinish?.();
    }
  }

  /**
   * Returns 7 until all 15 rising tiles have locked into place, then 8 so the full outer cliff
   * appears right at keystone touchdown without floating empty dirt beneath unrisen tiles.
   */
  getBaseIslandSize(): number {
    if (!this.active) return 8;
    return this.elapsed >= this.celebrationStart - 0.04 ? 8 : 7;
  }

  /** Smoothly shifts the isometric projection pivot from 3.5 (7×7 center) to 4.0 (8×8 center). */
  getGridCenterCoordinate(): number {
    if (!this.active) return 4;
    const t = easeInOutCubic((this.elapsed - 0.15) / Math.max(0.2, this.celebrationStart - 0.35));
    return 3.5 + 0.5 * t;
  }

  /** Computes smooth cinematic camera angle, zoom, and damped keystone screen-shake offsets. */
  getCameraState(): {
    angle: number;
    zoom: number;
    shakeX: number;
    shakeY: number;
  } {
    if (!this.active) {
      return { angle: this.targetAngle, zoom: this.targetZoom, shakeX: 0, shakeY: 0 };
    }

    const angleDelta = shortestAngleDelta(this.startAngle, this.targetAngle);
    const angleEase = easeInOutCubic(this.elapsed / Math.max(0.25, this.anticipationEnd + 0.55));
    // Subtle heroic orbital drift during rising + celebration that settles squarely on targetAngle
    const driftWave = this.reducedMotion
      ? 0
      : Math.sin(clamp01((this.elapsed - 0.6) / (this.totalDuration - 0.8)) * Math.PI) * 0.14;
    const angle = this.startAngle + angleDelta * angleEase + driftWave;

    // Gentle zoom breathe: slightly pulls out during tile wave so all 8×8 edges sit in heroic view, then settles
    const zoomEase = easeInOutCubic(this.elapsed / Math.max(0.25, this.anticipationEnd + 0.45));
    const baseZoom = this.startZoom + (this.targetZoom - this.startZoom) * zoomEase;
    const pullBack = this.reducedMotion
      ? 0
      : Math.sin(clamp01(this.elapsed / this.outroStart) * Math.PI) * 0.065;
    const zoom = Math.max(0.7, baseZoom - pullBack);

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0 && !this.reducedMotion) {
      const decay = this.shakeTimer / this.shakeDuration;
      const amp = 3.2 * decay * decay;
      shakeX = Math.sin(this.elapsed * 58) * amp;
      shakeY = Math.cos(this.elapsed * 49) * amp * 0.72;
    }

    return { angle, zoom, shakeX, shakeY };
  }

  /** Returns per-tile vertical rise animation state for any (gx, gy) on the 8×8 board. */
  getTileRiseState(gx: number, gy: number, scale: number): ExpansionTileRiseState {
    const isNewTile = gx === 7 || gy === 7;
    if (!this.active || !isNewTile) {
      return { isNewTile, visible: true, offsetY: 0, alpha: 1, glowAlpha: 0, landed: true };
    }

    const item = this.waveLookup.get(`${gx},${gy}`);
    if (!item) {
      return { isNewTile, visible: true, offsetY: 0, alpha: 1, glowAlpha: 0, landed: true };
    }

    if (this.elapsed < item.startSec) {
      return { isNewTile, visible: false, offsetY: 90 * scale, alpha: 0, glowAlpha: 0, landed: false };
    }

    const rawT = clamp01((this.elapsed - item.startSec) / item.durationSec);
    if (this.reducedMotion) {
      const fade = easeOutCubic(rawT);
      return {
        isNewTile,
        visible: true,
        offsetY: (1 - fade) * 10 * scale,
        alpha: fade,
        glowAlpha: (1 - fade) * 0.65,
        landed: rawT >= 1
      };
    }

    const riseEase = easeOutBack(rawT, item.isKeystone ? 1.85 : 1.35);
    const startDrop = (item.isKeystone ? 112 : 84) * scale;
    const offsetY = (1 - riseEase) * startDrop;
    const alpha = clamp01(rawT * 3.4);

    // Warm golden seam flash as the block snaps into place, fading smoothly after landing
    const postLandSec = Math.max(0, this.elapsed - (item.startSec + item.durationSec));
    const glowAlpha =
      rawT < 1
        ? 0.25 + 0.45 * rawT
        : Math.max(0, 0.78 * (1 - postLandSec / 0.65));

    return {
      isNewTile,
      visible: true,
      offsetY,
      alpha,
      glowAlpha,
      landed: rawT >= 1
    };
  }

  /** Draws the luminous golden survey outline along the upcoming 15 outer tiles before they rise. */
  drawSurveyOutline(
    ctx: CanvasRenderingContext2D,
    gridToScreen: (gx: number, gy: number) => { x: number; y: number },
    scale: number
  ): void {
    if (!this.active) return;
    if (this.elapsed >= this.celebrationStart + 0.35) return;

    const fadeIn = clamp01(this.elapsed / 0.38);
    const fadeOut = clamp01((this.celebrationStart + 0.25 - this.elapsed) / 0.45);
    const pulse = 0.7 + 0.3 * Math.sin(this.elapsed * 7.5);
    const masterAlpha = fadeIn * fadeOut * pulse;
    if (masterAlpha <= 0.01) return;

    ctx.save();
    for (const item of this.waveItems) {
      if (this.elapsed >= item.startSec + item.durationSec * 0.45) continue;
      const top = gridToScreen(item.gx, item.gy);
      const right = gridToScreen(item.gx + 1, item.gy);
      const bottom = gridToScreen(item.gx + 1, item.gy + 1);
      const left = gridToScreen(item.gx, item.gy + 1);

      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(right.x, right.y);
      ctx.lineTo(bottom.x, bottom.y);
      ctx.lineTo(left.x, left.y);
      ctx.closePath();

      ctx.fillStyle = item.isKeystone
        ? `rgba(255, 224, 122, ${(0.22 * masterAlpha).toFixed(3)})`
        : `rgba(126, 252, 224, ${(0.12 * masterAlpha).toFixed(3)})`;
      ctx.fill();

      ctx.strokeStyle = item.isKeystone
        ? `rgba(255, 234, 167, ${(0.88 * masterAlpha).toFixed(3)})`
        : `rgba(255, 234, 167, ${(0.56 * masterAlpha).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.1, (item.isKeystone ? 2.1 : 1.35) * scale);
      ctx.setLineDash([5 * scale, 4 * scale]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  /**
   * Draws a compact 3D soil + bedrock block underneath an outer tile while it is rising mid-air
   * so it feels like a genuine isometric diorama chunk snapping into the floating island.
   */
  drawRisingTileSkirt(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    offsetY: number,
    alpha: number,
    glowAlpha: number,
    gridToScreen: (gx: number, gy: number) => { x: number; y: number },
    scale: number
  ): void {
    const p0 = gridToScreen(gx, gy);
    const p1 = gridToScreen(gx + 1, gy);
    const p2 = gridToScreen(gx + 1, gy + 1);
    const p3 = gridToScreen(gx, gy + 1);

    const depth = 22 * scale;
    const subDepth = 10 * scale;

    const edges = [
      { a: p0, b: p1, shade: '#5d4037', rim: '#4e342e' },
      { a: p1, b: p2, shade: '#6d4c41', rim: '#563930' },
      { a: p2, b: p3, shade: '#5d4037', rim: '#4e342e' },
      { a: p3, b: p0, shade: '#6d4c41', rim: '#563930' }
    ];
    edges.sort((e1, e2) => (e1.a.y + e1.b.y) / 2 - (e2.a.y + e2.b.y) / 2);
    const frontEdges = edges.slice(2);

    ctx.save();
    ctx.globalAlpha = clamp01(alpha);
    for (const edge of frontEdges) {
      // Rich soil layer
      ctx.beginPath();
      ctx.moveTo(edge.a.x, edge.a.y + offsetY);
      ctx.lineTo(edge.b.x, edge.b.y + offsetY);
      ctx.lineTo(edge.b.x, edge.b.y + offsetY + depth);
      ctx.lineTo(edge.a.x, edge.a.y + offsetY + depth);
      ctx.closePath();
      ctx.fillStyle = edge.shade;
      ctx.fill();

      // Bedrock trim
      ctx.beginPath();
      ctx.moveTo(edge.a.x, edge.a.y + offsetY + depth);
      ctx.lineTo(edge.b.x, edge.b.y + offsetY + depth);
      ctx.lineTo(edge.b.x, edge.b.y + offsetY + depth + subDepth);
      ctx.lineTo(edge.a.x, edge.a.y + offsetY + depth + subDepth);
      ctx.closePath();
      ctx.fillStyle = edge.rim;
      ctx.fill();
    }

    if (glowAlpha > 0.02) {
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y + offsetY);
      ctx.lineTo(p1.x, p1.y + offsetY);
      ctx.lineTo(p2.x, p2.y + offsetY);
      ctx.lineTo(p3.x, p3.y + offsetY);
      ctx.closePath();
      ctx.strokeStyle = `rgba(255, 238, 175, ${(glowAlpha * 0.92).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 2.4 * scale);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Draws golden seam glow on landed tiles, the Act 3 shockwave rings, and celebration confetti. */
  drawCelebrationEffects(
    ctx: CanvasRenderingContext2D,
    viewportW: number,
    viewportH: number,
    gridToScreen: (gx: number, gy: number) => { x: number; y: number },
    scale: number
  ): void {
    if (!this.active) return;

    // 1. Subtle golden flash along newly snapped tiles right after touchdown
    for (const item of this.waveItems) {
      if (!item.landed) continue;
      const postSec = this.elapsed - (item.startSec + item.durationSec);
      if (postSec < 0 || postSec > 0.72) continue;
      const glowA = Math.pow(1 - postSec / 0.72, 1.5) * (item.isKeystone ? 0.85 : 0.52);
      const p0 = gridToScreen(item.gx, item.gy);
      const p1 = gridToScreen(item.gx + 1, item.gy);
      const p2 = gridToScreen(item.gx + 1, item.gy + 1);
      const p3 = gridToScreen(item.gx, item.gy + 1);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fillStyle = `rgba(255, 238, 170, ${(glowA * 0.36).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 234, 167, ${glowA.toFixed(3)})`;
      ctx.lineWidth = Math.max(1.4, 2.2 * scale);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Radiant golden isometric shockwave sweeping across the 8×8 island at celebration start
    const celebAge = this.elapsed - this.celebrationStart;
    if (celebAge >= 0 && celebAge < 1.35) {
      const center = gridToScreen(4, 4);
      const ringSpecs = [
        { delay: 0, dur: 1.05, maxR: 320 * scale, color: 'rgba(255, 234, 167, ALPHA)', width: 3.4 * scale },
        { delay: 0.14, dur: 1.15, maxR: 375 * scale, color: 'rgba(85, 239, 196, ALPHA)', width: 2.2 * scale }
      ];
      ctx.save();
      for (const ring of ringSpecs) {
        const rt = (celebAge - ring.delay) / ring.dur;
        if (rt <= 0 || rt >= 1) continue;
        const ease = easeOutCubic(rt);
        const alpha = Math.pow(1 - rt, 1.35) * 0.82;
        const rx = Math.max(8, ease * ring.maxR);
        const ry = rx * 0.5;
        ctx.strokeStyle = ring.color.replace('ALPHA', alpha.toFixed(3));
        ctx.lineWidth = Math.max(1.2, ring.width * (1 - rt * 0.5));
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Soft celebratory confetti petals & starlight motes floating across the viewport
    if (celebAge >= -0.1) {
      const outroFade =
        this.elapsed >= this.outroStart
          ? clamp01(1 - (this.elapsed - this.outroStart) / Math.max(0.2, this.totalDuration - this.outroStart))
          : 1;
      const enterFade = clamp01((celebAge + 0.1) / 0.35);
      const confettiAlpha = enterFade * outroFade;
      if (confettiAlpha > 0.01) {
        ctx.save();
        for (const p of this.confetti) {
          if (p.yNorm < -0.05 || p.yNorm > 1.08) continue;
          const px = p.xNorm * viewportW;
          const py = p.yNorm * viewportH;
          if (p.isStar) {
            drawMiniSparkle(ctx, px, py, p.w * 0.68, p.color, confettiAlpha * 0.92);
          } else {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(p.rot);
            const flutter = Math.max(0.28, Math.abs(Math.cos(this.elapsed * 6.5 + p.phase)));
            ctx.scale(1, flutter);
            ctx.globalAlpha = confettiAlpha * 0.9;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.roundRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h, 1.5);
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();
      }
    }
  }
}
