import { BASE_TILE_H, BASE_TILE_W } from '../state/gameState';

export type RgbTuple = [number, number, number];

export interface SkyKeyframe {
  hour: number;
  top: RgbTuple;
  mid: RgbTuple;
  bot: RgbTuple;
  glow: RgbTuple;
  glowAlpha: number;
  sunMix: number;
  moonMix: number;
  starMix: number;
}

export interface IsoVec2 {
  x: number;
  y: number;
}

export interface IsoProjector {
  pt: (u: number, v: number, z?: number) => IsoVec2;
  depth: (u: number, v: number) => number;
  camU: number;
  camV: number;
  isVisible: (pts: IsoVec2[]) => boolean;
  poly: (pts: IsoVec2[], fill: string | CanvasGradient, stroke?: string, lineWidth?: number) => void;
  shadeAlpha: (nu: number, nv: number, maxShade?: number) => number;
  drawShadedPoly: (
    pts: IsoVec2[],
    fill: string | CanvasGradient,
    nu: number,
    nv: number,
    stroke?: string,
    lineWidth?: number,
    maxShade?: number
  ) => void;
  drawBox: (
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    z0: number,
    z1: number,
    opts: {
      sideFill: string;
      topFill?: string;
      stroke: string;
      lineWidth?: number;
      maxShade?: number;
    }
  ) => void;
}

export function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpRgb(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];
}

export function rgbaStr(rgb: RgbTuple, alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

export function drawRoundedRect(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + radius, y);
  c.lineTo(x + w - radius, y);
  c.quadraticCurveTo(x + w, y, x + w, y + radius);
  c.lineTo(x + w, y + h - radius);
  c.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  c.lineTo(x + radius, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - radius);
  c.lineTo(x, y + radius);
  c.quadraticCurveTo(x, y, x + radius, y);
  c.closePath();
}

export function drawMiniSparkle(
  targetCtx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number
): void {
  if (r <= 0.2 || alpha <= 0.02) return;
  targetCtx.save();
  targetCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
  targetCtx.fillStyle = color;
  targetCtx.beginPath();
  targetCtx.moveTo(x, y - r);
  targetCtx.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
  targetCtx.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
  targetCtx.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
  targetCtx.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
  targetCtx.closePath();
  targetCtx.fill();
  targetCtx.restore();
}

export function createIsoProjector(
  ctx: CanvasRenderingContext2D,
  cameraAngle: number,
  baseTileW = BASE_TILE_W,
  baseTileH = BASE_TILE_H
): IsoProjector {
  // Rotate local building axes 45° diagonally on the tile grid so the front doorway (+v)
  // faces straight down into the park in the default diamond view (cameraAngle = 0)
  const angle = cameraAngle - Math.PI / 4;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const halfW = baseTileW * 0.5;
  const halfH = baseTileH * 0.5;
  // Camera-facing direction in local (u, v) plane
  const camU = cosA + sinA;
  const camV = cosA - sinA;
  // Screen upper-left directional light mapped into (u, v) space so lighting stays warm & consistent at all angles
  const leftU = -(cosA - sinA);
  const leftV = cosA + sinA;
  const rawSunU = leftU * 0.84 + camU * 0.36;
  const rawSunV = leftV * 0.84 + camV * 0.36;
  const sunLen = Math.hypot(rawSunU, rawSunV) || 1;
  const sunU = rawSunU / sunLen;
  const sunV = rawSunV / sunLen;

  const pt = (u: number, v: number, z = 0): IsoVec2 => {
    const rx = u * cosA - v * sinA;
    const ry = u * sinA + v * cosA;
    return {
      x: (rx - ry) * halfW,
      y: (rx + ry) * halfH - z
    };
  };

  const depth = (u: number, v: number): number => u * camU + v * camV;

  const isVisible = (pts: IsoVec2[]): boolean => {
    let area2 = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      area2 += a.x * b.y - b.x * a.y;
    }
    return area2 < -0.25;
  };

  const poly = (
    pts: IsoVec2[],
    fill: string | CanvasGradient,
    stroke?: string,
    lineWidth = 1.05
  ): void => {
    if (pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  };

  const shadeAlpha = (nu: number, nv: number, maxShade = 0.2): number => {
    const nLen = Math.hypot(nu, nv) || 1;
    const dot = (nu / nLen) * sunU + (nv / nLen) * sunV;
    const t = Math.max(0, Math.min(1, (1 - dot) * 0.5));
    return t * maxShade;
  };

  const drawShadedPoly = (
    pts: IsoVec2[],
    fill: string | CanvasGradient,
    nu: number,
    nv: number,
    stroke?: string,
    lineWidth = 1.05,
    maxShade = 0.2
  ): void => {
    poly(pts, fill);
    const sa = shadeAlpha(nu, nv, maxShade);
    if (sa > 0.01) {
      poly(pts, `rgba(26, 14, 8, ${sa.toFixed(3)})`);
    }
    if (stroke) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.closePath();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  };

  const drawBox = (
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    z0: number,
    z1: number,
    opts: {
      sideFill: string;
      topFill?: string;
      stroke: string;
      lineWidth?: number;
      maxShade?: number;
    }
  ): void => {
    const lw = opts.lineWidth ?? 1;
    const ms = opts.maxShade ?? 0.22;
    const front = [pt(u0, v1, z0), pt(u1, v1, z0), pt(u1, v1, z1), pt(u0, v1, z1)];
    const back = [pt(u1, v0, z0), pt(u0, v0, z0), pt(u0, v0, z1), pt(u1, v0, z1)];
    const right = [pt(u1, v1, z0), pt(u1, v0, z0), pt(u1, v0, z1), pt(u1, v1, z1)];
    const left = [pt(u0, v0, z0), pt(u0, v1, z0), pt(u0, v1, z1), pt(u0, v0, z1)];
    if (isVisible(front)) drawShadedPoly(front, opts.sideFill, 0, 1, opts.stroke, lw, ms);
    if (isVisible(back)) drawShadedPoly(back, opts.sideFill, 0, -1, opts.stroke, lw, ms);
    if (isVisible(right)) drawShadedPoly(right, opts.sideFill, 1, 0, opts.stroke, lw, ms);
    if (isVisible(left)) drawShadedPoly(left, opts.sideFill, -1, 0, opts.stroke, lw, ms);
    if (opts.topFill) {
      const top = [pt(u0, v1, z1), pt(u1, v1, z1), pt(u1, v0, z1), pt(u0, v0, z1)];
      poly(top, opts.topFill, opts.stroke, lw);
    }
  };

  return { pt, depth, camU, camV, isVisible, poly, shadeAlpha, drawShadedPoly, drawBox };
}
