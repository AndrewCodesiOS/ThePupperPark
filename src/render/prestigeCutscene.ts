import { drawMiniSparkle } from './isoProjection';
import { shortestAngleDelta } from './expansionCutscene';

export type PrestigeCutscenePhase = 'idle' | 'ascension' | 'apex' | 'rebirth' | 'outro';

export interface PrestigeCutsceneStartOptions {
  startAngle: number;
  startZoom: number;
  targetAngle?: number;
  targetZoom?: number;
  reducedMotion?: boolean;
  isPreview?: boolean;
  parkName?: string;
  targetRank: number;
  boneMult: number;
  magicMult: number;
  boneCapLabel: string;
  shinyBoost: number;
  carriedShiniesCount: number;
}

export interface PrestigeCutsceneCallbacks {
  onApexStart?: () => void;
  onApexCommit?: () => void;
  onRebirthStart?: () => void;
  onOutroStart?: () => void;
  onFinish?: () => void;
}

interface SpiralMote {
  baseAngle: number;
  startRadius: number;
  heightSpan: number;
  speed: number;
  size: number;
  color: string;
  phase: number;
}

interface ShootingStar {
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  delay: number;
  duration: number;
  length: number;
  color: string;
}

interface StarPetal {
  xNorm: number;
  yNorm: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  size: number;
  color: string;
  phase: number;
  isStar: boolean;
}

const PRESTIGE_COLORS = ['#ffeaa7', '#ffd36b', '#fff5cc', '#7efce0', '#a29bfe', '#ffffff'];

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

function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

/**
 * Computes the warm golden-ivory supernova flash alpha envelope centered at `apexCommitSec`.
 * Softly capped in reduced-motion mode so there is never an intense bright strobe.
 */
export function computePrestigeFlashAlpha(
  elapsed: number,
  apexCommitSec: number,
  reducedMotion: boolean
): number {
  const peak = reducedMotion ? 0.42 : 0.94;
  const riseSpan = reducedMotion ? 0.35 : 0.42;
  const fallSpan = reducedMotion ? 0.55 : 0.95;

  if (elapsed < apexCommitSec - riseSpan || elapsed > apexCommitSec + fallSpan) {
    return 0;
  }
  if (elapsed <= apexCommitSec) {
    const t = (elapsed - (apexCommitSec - riseSpan)) / riseSpan;
    return peak * easeInCubic(t);
  }
  const t = (elapsed - apexCommitSec) / fallSpan;
  return peak * Math.pow(1 - clamp01(t), 1.65);
}

export class ParkPrestigeCutscene {
  private active = false;
  private elapsed = 0;
  private reducedMotion = false;
  private isPreview = false;
  private parkName = 'PupperPark';
  private targetRank = 1;

  // Timeline markers (seconds)
  private apexStart = 1.75;
  private apexCommit = 3.35;
  private rebirthStart = 3.55;
  private outroStart = 6.35;
  private totalDuration = 7.55;

  // Camera state
  private startAngle = 0;
  private targetAngle = 0;
  private startZoom = 1;
  private targetZoom = 1;

  // Event trigger flags
  private apexStartFired = false;
  private apexCommitFired = false;
  private rebirthFired = false;
  private outroFired = false;

  // Procedural visual elements
  private spiralMotes: SpiralMote[] = [];
  private shootingStars: ShootingStar[] = [];
  private starPetals: StarPetal[] = [];
  private shakeTimer = 0;
  private shakeDuration = 0.45;

  isActive(): boolean {
    return this.active;
  }

  getIsPreview(): boolean {
    return this.isPreview;
  }

  getTargetRank(): number {
    return this.targetRank;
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

  hasCommitted(): boolean {
    return this.apexCommitFired;
  }

  getPhase(): PrestigeCutscenePhase {
    if (!this.active) return 'idle';
    if (this.elapsed < this.apexStart) return 'ascension';
    if (this.elapsed < this.rebirthStart) return 'apex';
    if (this.elapsed < this.outroStart) return 'rebirth';
    return 'outro';
  }

  start(opts: PrestigeCutsceneStartOptions): void {
    this.active = true;
    this.elapsed = 0;
    this.reducedMotion = Boolean(opts.reducedMotion);
    this.isPreview = Boolean(opts.isPreview);
    this.parkName = (opts.parkName || 'PupperPark').trim() || 'PupperPark';
    this.targetRank = Math.max(1, Math.floor(opts.targetRank || 1));

    this.startAngle = Number.isFinite(opts.startAngle) ? opts.startAngle : 0;
    this.targetAngle = Number.isFinite(opts.targetAngle ?? 0) ? (opts.targetAngle ?? 0) : 0;
    this.startZoom = Number.isFinite(opts.startZoom) ? opts.startZoom : 1;
    this.targetZoom = Number.isFinite(opts.targetZoom ?? 1) ? (opts.targetZoom ?? 1) : 1;

    this.apexStartFired = false;
    this.apexCommitFired = false;
    this.rebirthFired = false;
    this.outroFired = false;
    this.shakeTimer = 0;

    if (this.reducedMotion) {
      this.apexStart = 0.4;
      this.apexCommit = 0.85;
      this.rebirthStart = 0.95;
      this.outroStart = 2.65;
      this.totalDuration = 3.2;
    } else {
      this.apexStart = 1.75;
      this.apexCommit = 3.35;
      this.rebirthStart = 3.55;
      this.outroStart = 6.35;
      this.totalDuration = 7.55;
    }

    this.spiralMotes = Array.from({ length: this.reducedMotion ? 22 : 68 }, (_, idx) => ({
      baseAngle: (Math.PI * 2 * idx) / (this.reducedMotion ? 22 : 68) + Math.random() * 0.4,
      startRadius: 1.6 + Math.random() * 2.8,
      heightSpan: 110 + Math.random() * 190,
      speed: 1.4 + Math.random() * 1.4,
      size: 2.2 + Math.random() * 3.1,
      color: PRESTIGE_COLORS[idx % PRESTIGE_COLORS.length],
      phase: Math.random() * Math.PI * 2
    }));

    this.shootingStars = [
      { startX: 0.14, startY: 0.14, vx: 0.42, vy: 0.15, delay: 0.08, duration: 0.72, length: 92, color: '#fff4c2' },
      { startX: 0.82, startY: 0.11, vx: -0.45, vy: 0.18, delay: 0.34, duration: 0.75, length: 108, color: '#7efce0' },
      { startX: 0.28, startY: 0.08, vx: 0.38, vy: 0.14, delay: 0.68, duration: 0.7, length: 84, color: '#ffeaa7' },
      { startX: 0.74, startY: 0.18, vx: -0.36, vy: 0.13, delay: 1.05, duration: 0.68, length: 78, color: '#ffffff' }
    ];

    this.starPetals = Array.from({ length: this.reducedMotion ? 18 : 56 }, (_, idx) => ({
      xNorm: 0.06 + Math.random() * 0.88,
      yNorm: -0.08 - Math.random() * 0.52,
      vx: (Math.random() - 0.5) * 0.055,
      vy: 0.12 + Math.random() * 0.15,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 4.4,
      size: 4.5 + Math.random() * 4.5,
      color: PRESTIGE_COLORS[idx % PRESTIGE_COLORS.length],
      phase: Math.random() * Math.PI * 2,
      isStar: idx % 2 === 0
    }));
  }

  skip(callbacks?: PrestigeCutsceneCallbacks): void {
    if (!this.active) return;
    if (!this.apexCommitFired) {
      this.apexCommitFired = true;
      callbacks?.onApexCommit?.();
    }
    this.active = false;
    this.elapsed = this.totalDuration;
    this.shakeTimer = 0;
    callbacks?.onFinish?.();
  }

  step(dt: number, callbacks?: PrestigeCutsceneCallbacks): void {
    if (!this.active) return;
    const clampedDt = Math.max(0, Math.min(0.1, dt));
    this.elapsed += clampedDt;

    if (!this.apexStartFired && this.elapsed >= this.apexStart) {
      this.apexStartFired = true;
      callbacks?.onApexStart?.();
    }

    if (!this.apexCommitFired && this.elapsed >= this.apexCommit) {
      this.apexCommitFired = true;
      if (!this.reducedMotion) {
        this.shakeTimer = this.shakeDuration;
      }
      callbacks?.onApexCommit?.();
    }

    if (!this.rebirthFired && this.elapsed >= this.rebirthStart) {
      this.rebirthFired = true;
      callbacks?.onRebirthStart?.();
    }

    if (!this.outroFired && this.elapsed >= this.outroStart) {
      this.outroFired = true;
      callbacks?.onOutroStart?.();
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - clampedDt);
    }

    if (this.elapsed >= this.apexCommit) {
      for (const p of this.starPetals) {
        p.xNorm += (p.vx + Math.sin(this.elapsed * 2.8 + p.phase) * 0.022) * clampedDt;
        p.yNorm += p.vy * clampedDt;
        p.rot += p.vRot * clampedDt;
      }
    }

    if (this.elapsed >= this.totalDuration) {
      this.active = false;
      this.shakeTimer = 0;
      callbacks?.onFinish?.();
    }
  }

  /**
   * Computes majestic celestial orbital camera motion:
   * - Smoothly pulls back and sweeps in an accelerating arc during Ascension -> Apex
   * - Settles cleanly to `targetAngle` and `targetZoom` during Rebirth -> Outro
   */
  getCameraState(): {
    angle: number;
    zoom: number;
    shakeX: number;
    shakeY: number;
  } {
    if (!this.active) {
      return { angle: this.targetAngle, zoom: this.targetZoom, shakeX: 0, shakeY: 0 };
    }

    if (this.reducedMotion) {
      const t = easeInOutCubic(this.elapsed / Math.max(0.3, this.outroStart));
      const delta = shortestAngleDelta(this.startAngle, this.targetAngle);
      return {
        angle: this.startAngle + delta * t,
        zoom: this.startZoom + (this.targetZoom - this.startZoom) * t,
        shakeX: 0,
        shakeY: 0
      };
    }

    let angle: number;
    let zoom: number;

    if (this.elapsed < this.apexCommit) {
      // Majestic accelerating orbital sweep (~210 degrees total) + gentle zoom-out before peak flash
      const t = clamp01(this.elapsed / this.apexCommit);
      const sweep = Math.PI * 1.15 * easeInOutCubic(t);
      angle = this.startAngle + sweep;
      const pullOut = Math.sin(t * Math.PI) * 0.08 + 0.06 * easeOutCubic(t);
      zoom = Math.max(0.72, this.startZoom * (1 - pullOut) + (this.targetZoom - this.startZoom) * t * 0.4);
    } else {
      // Smooth heroic settle into the fresh Star Park facing front-center (targetAngle = 0)
      const postT = clamp01((this.elapsed - this.apexCommit) / Math.max(0.3, this.totalDuration - this.apexCommit));
      const postStartAngle = this.targetAngle - 0.34;
      angle = postStartAngle + shortestAngleDelta(postStartAngle, this.targetAngle) * easeOutCubic(postT);
      const heroZoomStart = Math.max(0.78, this.targetZoom - 0.10);
      zoom = heroZoomStart + (this.targetZoom - heroZoomStart) * easeOutCubic(postT);
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      const decay = this.shakeTimer / this.shakeDuration;
      const amp = 4.0 * decay * decay;
      shakeX = Math.sin(this.elapsed * 54) * amp;
      shakeY = Math.cos(this.elapsed * 46) * amp * 0.7;
    }

    return { angle, zoom, shakeX, shakeY };
  }

  /**
   * Draws celestial twilight backdrop veil, shooting stars, and isometric ground rune rings
   * behind or around the park during the cutscene.
   */
  drawBackgroundAtmosphere(
    ctx: CanvasRenderingContext2D,
    viewportW: number,
    viewportH: number,
    gridCenterScreen: { x: number; y: number },
    scale: number
  ): void {
    if (!this.active) return;

    // 1. Deep celestial indigo veil that rises during Ascension and lifts gently during Outro
    const enter = clamp01(this.elapsed / 0.85);
    const outroExit =
      this.elapsed >= this.outroStart
        ? clamp01(1 - (this.elapsed - this.outroStart) / Math.max(0.25, this.totalDuration - this.outroStart))
        : 1;
    const postDim = this.elapsed >= this.apexCommit ? 0.62 : 1.0;
    const veilAlpha = enter * outroExit * postDim * 0.48;

    if (veilAlpha > 0.008) {
      ctx.save();
      const grad = ctx.createRadialGradient(
        gridCenterScreen.x,
        gridCenterScreen.y - 20 * scale,
        24 * scale,
        gridCenterScreen.x,
        gridCenterScreen.y,
        Math.max(viewportW, viewportH) * 0.78
      );
      grad.addColorStop(0, `rgba(42, 26, 86, ${(veilAlpha * 0.38).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(14, 10, 38, ${(veilAlpha * 0.78).toFixed(3)})`);
      grad.addColorStop(1, `rgba(8, 6, 24, ${(veilAlpha * 0.96).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewportW, viewportH);
      ctx.restore();
    }

    // 2. Shooting stars arcing gracefully across the upper sky after Rebirth
    const rebirthAge = this.elapsed - this.apexCommit;
    if (rebirthAge >= 0 && !this.reducedMotion) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const s of this.shootingStars) {
        const st = (rebirthAge - s.delay) / s.duration;
        if (st <= 0 || st >= 1) continue;
        const headX = (s.startX + s.vx * st) * viewportW;
        const headY = (s.startY + s.vy * st) * viewportH;
        const dirLen = Math.hypot(s.vx * viewportW, s.vy * viewportH) || 1;
        const tailX = headX - ((s.vx * viewportW) / dirLen) * s.length;
        const tailY = headY - ((s.vy * viewportH) / dirLen) * s.length;
        const alpha = Math.sin(st * Math.PI) * 0.92;

        const tailGrad = ctx.createLinearGradient(headX, headY, tailX, tailY);
        tailGrad.addColorStop(0, `rgba(255, 252, 232, ${alpha.toFixed(3)})`);
        tailGrad.addColorStop(0.35, `rgba(255, 234, 167, ${(alpha * 0.65).toFixed(3)})`);
        tailGrad.addColorStop(1, 'rgba(255, 234, 167, 0)');
        ctx.strokeStyle = tailGrad;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(headX, headY);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        drawMiniSparkle(ctx, headX, headY, 5.2, s.color, alpha);
      }
      ctx.restore();
    }
  }

  /**
   * Draws foreground celestial spectacle:
   * - Spiral starlight motes & rotating golden rune rings (Ascension & Apex)
   * - Central starlight ascension beam & glowing Star Crest (Apex)
   * - Pup arrival light beams, aurora/gold shockwave rings & drifting star confetti (Rebirth)
   * - Warm golden-ivory supernova flash at exact transformation apex
   */
  drawForegroundEffects(
    ctx: CanvasRenderingContext2D,
    viewportW: number,
    viewportH: number,
    gridToScreen: (gx: number, gy: number) => { x: number; y: number },
    gridSize: number,
    scale: number,
    dogPositions: ReadonlyArray<{ x: number; y: number }>
  ): void {
    if (!this.active) return;

    const half = gridSize * 0.5;
    const center = gridToScreen(half, half);

    // 1. Pre-apex golden rune rings + rising spiral starlight motes
    if (this.elapsed < this.apexCommit + 0.35) {
      const ascT = clamp01(this.elapsed / this.apexCommit);
      const ringAlpha = clamp01(this.elapsed / 0.55) * clamp01((this.apexCommit + 0.25 - this.elapsed) / 0.35);

      if (ringAlpha > 0.01) {
        ctx.save();
        // Twin isometric concentric celestial rings contracting toward the center
        const outerR = (255 - 85 * easeInOutCubic(ascT)) * scale;
        const innerR = (155 - 45 * easeInOutCubic(ascT)) * scale;

        ctx.strokeStyle = `rgba(255, 234, 167, ${(ringAlpha * 0.72).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.4, 2.4 * scale);
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, outerR, outerR * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(126, 252, 224, ${(ringAlpha * 0.58).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, 1.8 * scale);
        ctx.setLineDash([8 * scale, 6 * scale]);
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, innerR, innerR * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Orbiting 4-point star beacons along the outer ring
        for (let b = 0; b < 6; b++) {
          const ang = (Math.PI * 2 * b) / 6 + this.elapsed * (1.2 + ascT * 2.4);
          const bx = center.x + Math.cos(ang) * outerR;
          const by = center.y + Math.sin(ang) * outerR * 0.5;
          drawMiniSparkle(ctx, bx, by, (4.5 + ascT * 3.0) * scale, b % 2 === 0 ? '#ffeaa7' : '#7efce0', ringAlpha * 0.95);
        }

        // Spiraling starlight memories lifting upward from across the park
        for (const m of this.spiralMotes) {
          const localProg = (this.elapsed * m.speed * 0.36 + m.phase / (Math.PI * 2)) % 1;
          const pullIn = 1 - easeInOutCubic(ascT) * 0.68;
          const r = m.startRadius * pullIn * (1 - localProg * 0.45);
          const ang = m.baseAngle + this.elapsed * (0.9 + ascT * 2.8);
          const pt = gridToScreen(half + Math.cos(ang) * r, half + Math.sin(ang) * r);
          const liftY = localProg * m.heightSpan * scale * (0.65 + ascT * 0.75);
          const moteAlpha = Math.sin(localProg * Math.PI) * ringAlpha * 0.92;
          drawMiniSparkle(ctx, pt.x, pt.y - liftY, m.size * scale, m.color, moteAlpha);
        }
        ctx.restore();
      }
    }

    // 2. Central Golden Starlight Pillar & Ascending Star Emblem during Apex
    if (this.elapsed >= this.apexStart - 0.1 && this.elapsed <= this.apexCommit + 0.75) {
      const pillarIn = clamp01((this.elapsed - (this.apexStart - 0.1)) / 0.55);
      const pillarOut =
        this.elapsed > this.apexCommit
          ? clamp01(1 - (this.elapsed - this.apexCommit) / 0.72)
          : 1;
      const pillarAlpha = pillarIn * pillarOut;

      if (pillarAlpha > 0.01) {
        const apexBoost = clamp01((this.elapsed - this.apexStart) / Math.max(0.2, this.apexCommit - this.apexStart));
        const beamHalfW = (24 + apexBoost * 42) * scale;
        ctx.save();
        const beamGrad = ctx.createLinearGradient(center.x - beamHalfW, 0, center.x + beamHalfW, 0);
        beamGrad.addColorStop(0, 'rgba(255, 234, 167, 0)');
        beamGrad.addColorStop(0.28, `rgba(255, 224, 130, ${(pillarAlpha * 0.32).toFixed(3)})`);
        beamGrad.addColorStop(0.5, `rgba(255, 252, 236, ${(pillarAlpha * 0.78).toFixed(3)})`);
        beamGrad.addColorStop(0.72, `rgba(255, 224, 130, ${(pillarAlpha * 0.32).toFixed(3)})`);
        beamGrad.addColorStop(1, 'rgba(255, 234, 167, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(center.x - beamHalfW, 0, beamHalfW * 2, center.y + 18 * scale);

        // Radiant Star Emblem hovering & pulsing inside the beam
        const starY = center.y - (52 + apexBoost * 42) * scale;
        const starR = (16 + apexBoost * 18) * scale;
        const haloGrad = ctx.createRadialGradient(center.x, starY, 2, center.x, starY, starR * 2.6);
        haloGrad.addColorStop(0, `rgba(255, 250, 220, ${(pillarAlpha * 0.92).toFixed(3)})`);
        haloGrad.addColorStop(0.45, `rgba(255, 215, 102, ${(pillarAlpha * 0.45).toFixed(3)})`);
        haloGrad.addColorStop(1, 'rgba(255, 215, 102, 0)');
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(center.x, starY, starR * 2.6, 0, Math.PI * 2);
        ctx.fill();

        drawMiniSparkle(ctx, center.x, starY, starR, '#fffdf2', pillarAlpha);
        ctx.restore();
      }
    }

    // 3. Post-apex Rebirth Shockwaves, Pup Arrival Light Beams & Starlight Confetti
    const rebirthAge = this.elapsed - this.apexCommit;
    if (rebirthAge >= 0) {
      // Triple expanding celestial shockwaves across the new Star Park
      if (rebirthAge < 1.65) {
        const rings = [
          { delay: 0.0, dur: 1.15, maxR: 350 * scale, color: 'rgba(255, 234, 167, ALPHA)', width: 3.8 * scale },
          { delay: 0.14, dur: 1.25, maxR: 410 * scale, color: 'rgba(126, 252, 224, ALPHA)', width: 2.6 * scale },
          { delay: 0.28, dur: 1.32, maxR: 455 * scale, color: 'rgba(162, 155, 254, ALPHA)', width: 2.0 * scale }
        ];
        ctx.save();
        for (const r of rings) {
          const rt = (rebirthAge - r.delay) / r.dur;
          if (rt <= 0 || rt >= 1) continue;
          const ease = easeOutCubic(rt);
          const alpha = Math.pow(1 - rt, 1.35) * 0.86;
          const rx = Math.max(10, ease * r.maxR);
          ctx.strokeStyle = r.color.replace('ALPHA', alpha.toFixed(3));
          ctx.lineWidth = Math.max(1.2, r.width * (1 - rt * 0.5));
          ctx.beginPath();
          ctx.ellipse(center.x, center.y, rx, rx * 0.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Soft golden arrival pillars illuminating every pup (Shinies / starter Biscuit) in the new park
      if (rebirthAge < 1.35 && dogPositions.length > 0) {
        const beamAlpha = Math.sin(clamp01(rebirthAge / 1.35) * Math.PI) * 0.72;
        if (beamAlpha > 0.01) {
          ctx.save();
          const bw = 16 * scale;
          for (const dp of dogPositions) {
            const g = ctx.createLinearGradient(dp.x - bw, 0, dp.x + bw, 0);
            g.addColorStop(0, 'rgba(255, 234, 167, 0)');
            g.addColorStop(0.5, `rgba(255, 245, 200, ${beamAlpha.toFixed(3)})`);
            g.addColorStop(1, 'rgba(255, 234, 167, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(dp.x - bw, Math.max(0, dp.y - 160 * scale), bw * 2, 168 * scale);

            ctx.strokeStyle = `rgba(255, 234, 167, ${(beamAlpha * 0.9).toFixed(3)})`;
            ctx.lineWidth = Math.max(1.2, 1.8 * scale);
            ctx.beginPath();
            ctx.ellipse(dp.x, dp.y + 2 * scale, 18 * scale, 9 * scale, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Starlight petals & golden sparkles drifting softly across the park
      const outroFade =
        this.elapsed >= this.outroStart
          ? clamp01(1 - (this.elapsed - this.outroStart) / Math.max(0.25, this.totalDuration - this.outroStart))
          : 1;
      const enterFade = clamp01(rebirthAge / 0.4);
      const petalAlpha = enterFade * outroFade;
      if (petalAlpha > 0.01) {
        ctx.save();
        for (const p of this.starPetals) {
          if (p.yNorm < -0.06 || p.yNorm > 1.08) continue;
          const px = p.xNorm * viewportW;
          const py = p.yNorm * viewportH;
          if (p.isStar) {
            const twinkle = 0.7 + 0.3 * Math.sin(this.elapsed * 7 + p.phase);
            drawMiniSparkle(ctx, px, py, p.size * 0.72, p.color, petalAlpha * twinkle);
          } else {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(p.rot);
            const flutter = Math.max(0.3, Math.abs(Math.cos(this.elapsed * 5.8 + p.phase)));
            ctx.scale(1, flutter);
            ctx.globalAlpha = petalAlpha * 0.88;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.roundRect(-p.size * 0.55, -p.size * 0.28, p.size * 1.1, p.size * 0.56, 1.5);
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();
      }
    }

    // 4. Warm golden-ivory supernova flash hiding the exact 8x8 -> Star Park swap cleanly
    const flashAlpha = computePrestigeFlashAlpha(this.elapsed, this.apexCommit, this.reducedMotion);
    if (flashAlpha > 0.005) {
      ctx.save();
      const fg = ctx.createRadialGradient(
        center.x,
        center.y - 24 * scale,
        10,
        center.x,
        center.y,
        Math.max(viewportW, viewportH) * 0.85
      );
      fg.addColorStop(0, `rgba(255, 253, 240, ${Math.min(1, flashAlpha * 1.06).toFixed(3)})`);
      fg.addColorStop(0.55, `rgba(255, 242, 198, ${(flashAlpha * 0.95).toFixed(3)})`);
      fg.addColorStop(1, `rgba(255, 224, 140, ${(flashAlpha * 0.84).toFixed(3)})`);
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, viewportW, viewportH);
      ctx.restore();
    }
  }
}
