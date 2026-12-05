import { TileDetail, TileStyle } from '../state/gameState';
import { WeatherId } from '../weather';
import { drawMiniSparkle as drawMiniSparkleBase } from './isoProjection';

export interface ParkTerrainRendererDeps {
  ctx: CanvasRenderingContext2D;
  getScale: () => number;
  getGridSize: () => number;
  getTileW: () => number;
  getTileH: () => number;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  getTileStyle: (gx: number, gy: number) => TileStyle;
  getSnowGroundCover: () => number;
  getFountainAnimPhase: () => number;
  weatherWeights: Readonly<Record<WeatherId, number>>;
  tileDetails: readonly TileDetail[];
}

export function createParkTerrainRenderer(deps: ParkTerrainRendererDeps) {
  const mainCtx = deps.ctx;
  let ctx: CanvasRenderingContext2D = mainCtx;
  const {
    getScale,
    getGridSize,
    getTileW,
    getTileH,
    gridToScreen,
    getTileStyle,
    weatherWeights,
    tileDetails
  } = deps;

  let terrainCacheCanvas: HTMLCanvasElement | null = null;
  let terrainCacheCtx: CanvasRenderingContext2D | null = null;
  let terrainCacheKey = '';

  const invalidateTerrainCache = (): void => {
    terrainCacheKey = '';
  };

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

  function drawIslandBase(overrideGridSize?: number): void {
    const scale = getScale();
    const depth = 22 * scale;
    const subDepth = 10 * scale;

    // Soft floating island shadow
    const gridSize = typeof overrideGridSize === 'number' && overrideGridSize > 0 ? overrideGridSize : getGridSize();
    const center = gridToScreen(gridSize / 2, gridSize / 2);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + depth + 26 * scale, gridSize * getTileW() * 0.52, gridSize * getTileH() * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Determine the 4 outer edges and draw only the two front-facing ones (highest mid-Y)
    const edges = [
      { a: gridToScreen(0, 0), b: gridToScreen(gridSize, 0), shade: '#5d4037', rim: '#4e342e' },
      { a: gridToScreen(gridSize, 0), b: gridToScreen(gridSize, gridSize), shade: '#6d4c41', rim: '#563930' },
      { a: gridToScreen(gridSize, gridSize), b: gridToScreen(0, gridSize), shade: '#5d4037', rim: '#4e342e' },
      { a: gridToScreen(0, gridSize), b: gridToScreen(0, 0), shade: '#6d4c41', rim: '#563930' }
    ];

    edges.sort((e1, e2) => ((e1.a.y + e1.b.y) / 2) - ((e2.a.y + e2.b.y) / 2));
    const frontEdges = edges.slice(2);

    frontEdges.forEach(edge => {
      // Top rich soil layer
      ctx.beginPath();
      ctx.moveTo(edge.a.x, edge.a.y);
      ctx.lineTo(edge.b.x, edge.b.y);
      ctx.lineTo(edge.b.x, edge.b.y + depth);
      ctx.lineTo(edge.a.x, edge.a.y + depth);
      ctx.closePath();
      ctx.fillStyle = edge.shade;
      ctx.fill();

      // Deeper bedrock trim
      ctx.beginPath();
      ctx.moveTo(edge.a.x, edge.a.y + depth);
      ctx.lineTo(edge.b.x, edge.b.y + depth);
      ctx.lineTo(edge.b.x, edge.b.y + depth + subDepth);
      ctx.lineTo(edge.a.x, edge.a.y + depth + subDepth);
      ctx.closePath();
      ctx.fillStyle = edge.rim;
      ctx.fill();

      // Soft scalloped snow lip overhanging the front cliff edge (melts cleanly with deps.getSnowGroundCover())
      if (deps.getSnowGroundCover() > 0.005) {
        const meltScale = Math.pow(deps.getSnowGroundCover(), 0.72);
        const lipDepth = (3.4 + 4.4 * meltScale) * scale;
        const segments = Math.max(6, gridSize * 2);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(edge.a.x, edge.a.y - 0.4 * scale);
        ctx.lineTo(edge.b.x, edge.b.y - 0.4 * scale);
        for (let s = segments; s >= 0; s--) {
          const t = s / segments;
          const sx = edge.a.x + (edge.b.x - edge.a.x) * t;
          const sy = edge.a.y + (edge.b.y - edge.a.y) * t;
          const wave = Math.sin(t * Math.PI * segments + 0.9) * 1.45 * scale * meltScale;
          ctx.lineTo(sx, sy + lipDepth + wave);
        }
        ctx.closePath();
        const lipGrad = ctx.createLinearGradient(0, Math.min(edge.a.y, edge.b.y), 0, Math.max(edge.a.y, edge.b.y) + lipDepth + 2 * scale);
        lipGrad.addColorStop(0, `rgba(252, 254, 255, ${(0.92 * deps.getSnowGroundCover()).toFixed(3)})`);
        lipGrad.addColorStop(1, `rgba(202, 226, 245, ${(0.86 * deps.getSnowGroundCover()).toFixed(3)})`);
        ctx.fillStyle = lipGrad;
        ctx.fill();
        ctx.restore();
      }
    });
  }

  function drawIsoQuad(
    gx: number,
    gy: number,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    fill: string,
    stroke?: string
  ): void {
    const p0 = gridToScreen(gx + u0, gy + v0);
    const p1 = gridToScreen(gx + u1, gy + v0);
    const p2 = gridToScreen(gx + u1, gy + v1);
    const p3 = gridToScreen(gx + u0, gy + v1);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  function drawTileSnowOverlay(
    gx: number,
    gy: number,
    top: { x: number; y: number },
    right: { x: number; y: number },
    bottom: { x: number; y: number },
    left: { x: number; y: number },
    style: TileStyle,
    isChecker: boolean,
    _seed: number,
    scale: number,
    includeGlints = true
  ): void {
    const cover = deps.getSnowGroundCover();
    if (cover <= 0.005) return;
    // Smooth full-tile snow buildup from light frost dusting (0) to crisp fully snow-covered white blanket (1)
    const blanket = Math.pow(cover, 0.84);
    const maxCoverage = style === 'cobble' ? 0.94 : 0.985;
    const baseOpacity = maxCoverage * blanket;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(left.x, left.y);
    ctx.closePath();
    ctx.clip();

    // Clean full-tile winter snow blanket with gentle checkerboard shading so tiles stay crisp without snow circles
    const snowGrad = ctx.createLinearGradient(top.x, top.y, bottom.x, bottom.y);
    if (isChecker) {
      snowGrad.addColorStop(0, `rgba(255, 255, 255, ${baseOpacity.toFixed(3)})`);
      snowGrad.addColorStop(0.6, `rgba(246, 251, 255, ${(baseOpacity * 0.99).toFixed(3)})`);
      snowGrad.addColorStop(1, `rgba(232, 243, 253, ${(baseOpacity * 0.97).toFixed(3)})`);
    } else {
      snowGrad.addColorStop(0, `rgba(248, 252, 255, ${baseOpacity.toFixed(3)})`);
      snowGrad.addColorStop(0.6, `rgba(239, 247, 255, ${(baseOpacity * 0.99).toFixed(3)})`);
      snowGrad.addColorStop(1, `rgba(224, 238, 251, ${(baseOpacity * 0.97).toFixed(3)})`);
    }
    ctx.fillStyle = snowGrad;
    ctx.fill();

    // Subtle crisp ice-crystal sparkle glints once snow settles
    if (includeGlints && cover > 0.30) {
      const hA = ((gx * 23 + gy * 41 + 5) % 13) / 13;
      const hB = ((gx * 31 + gy * 19 + 9) % 13) / 13;
      const glintAlpha = Math.min(1, (cover - 0.30) / 0.45) * (0.45 + 0.35 * Math.sin(deps.getFountainAnimPhase() * 1.6 + gx * 2.1 + gy * 1.7));
      const gPt = gridToScreen(gx + 0.22 + hB * 0.56, gy + 0.22 + hA * 0.56);
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.88 * glintAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(gPt.x, gPt.y, 1.15 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Soft crisp snow tile seam highlight
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(left.x, left.y);
    ctx.closePath();
    ctx.strokeStyle = `rgba(202, 224, 244, ${(0.34 * blanket).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawIsometricTile(gx: number, gy: number, yOffsetPx = 0, tileAlpha = 1, includeSnowGlints = true): void {
    const style = getTileStyle(gx, gy);
    if (style === 'water') return;
    const top = gridToScreen(gx, gy);
    const right = gridToScreen(gx + 1, gy);
    const bottom = gridToScreen(gx + 1, gy + 1);
    const left = gridToScreen(gx, gy + 1);

    const isChecker = (gx + gy) % 2 === 0;
    const scale = getScale();
    const seed = ((gx * 37 + gy * 17) % 11) / 11;
    const hasLift = Math.abs(yOffsetPx) > 0.05 || tileAlpha < 0.999;

    if (hasLift) {
      ctx.save();
      ctx.translate(0, yOffsetPx);
      ctx.globalAlpha *= Math.max(0, Math.min(1, tileAlpha));
    }

    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(left.x, left.y);
    ctx.closePath();

    if (style === 'grass') {
      ctx.fillStyle = isChecker ? '#4cd137' : '#44bd32';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (style === 'cobble') {
      ctx.fillStyle = isChecker ? '#756f66' : '#6c665d';
      ctx.fill();
      ctx.save();
      ctx.clip();

      const stonePalette = ['#c5bcb0', '#b2aaa0', '#cbc0ae', '#a49f96', '#b9afa2', '#9d978e'];
      const stones = (gx + gy) % 2 === 0
        ? [
            [0.05, 0.05, 0.50, 0.45],
            [0.55, 0.05, 0.95, 0.43],
            [0.05, 0.50, 0.38, 0.95],
            [0.43, 0.48, 0.95, 0.72],
            [0.43, 0.76, 0.95, 0.95]
          ]
        : [
            [0.05, 0.05, 0.42, 0.52],
            [0.47, 0.05, 0.95, 0.38],
            [0.47, 0.43, 0.95, 0.95],
            [0.05, 0.57, 0.42, 0.95]
          ];

      stones.forEach(([u0, v0, u1, v1], idx) => {
        const col = stonePalette[(gx * 3 + gy * 5 + idx) % stonePalette.length];
        drawIsoQuad(gx, gy, u0, v0, u1, v1, col, 'rgba(255, 250, 240, 0.22)');
      });

      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(right.x, right.y);
      ctx.lineTo(bottom.x, bottom.y);
      ctx.lineTo(left.x, left.y);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(42, 38, 34, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (style === 'sand') {
      ctx.fillStyle = isChecker ? '#e8c785' : '#e0bc75';
      ctx.fill();
      ctx.save();
      ctx.clip();

      // Wind-swept sand ripple arcs projected onto isometric ground
      ctx.strokeStyle = 'rgba(181, 136, 68, 0.34)';
      ctx.lineWidth = Math.max(1, 1.3 * scale);
      ctx.lineCap = 'round';
      for (let r = 0; r < 2; r++) {
        const vBase = 0.28 + r * 0.42 + (seed - 0.5) * 0.08;
        const pStart = gridToScreen(gx + 0.14, gy + vBase);
        const pCtrl = gridToScreen(gx + 0.52, gy + vBase - 0.12);
        const pEnd = gridToScreen(gx + 0.86, gy + vBase + 0.04);
        ctx.beginPath();
        ctx.moveTo(pStart.x, pStart.y);
        ctx.quadraticCurveTo(pCtrl.x, pCtrl.y, pEnd.x, pEnd.y);
        ctx.stroke();
      }

      // Tiny smooth pebbles
      const pebbles = [
        { u: 0.24 + seed * 0.12, v: 0.32, r: 1.9, c: '#c49f66' },
        { u: 0.72 - seed * 0.1, v: 0.28 + seed * 0.15, r: 1.5, c: '#f7e5be' },
        { u: 0.55, v: 0.74 - seed * 0.1, r: 2.0, c: '#b89056' }
      ];
      pebbles.forEach(pb => {
        const pt = gridToScreen(gx + pb.u, gy + pb.v);
        ctx.fillStyle = pb.c;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, pb.r * scale, pb.r * 0.58 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(right.x, right.y);
      ctx.lineTo(bottom.x, bottom.y);
      ctx.lineTo(left.x, left.y);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255, 245, 215, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (style === 'moss') {
      // Soft velvety Woodland Moss with organic fading grass tones
      const hashA = ((gx * 19 + gy * 31 + 7) % 11) / 10;
      const hashB = ((gx * 29 + gy * 13 + 3) % 11) / 10;

      // Directional fading base gradient anchored to tile corners (rotates smoothly with camera)
      const gradFrom = (gx + gy) % 2 === 0 ? top : left;
      const gradTo = (gx + gy) % 2 === 0 ? bottom : right;
      const baseGrad = ctx.createLinearGradient(gradFrom.x, gradFrom.y, gradTo.x, gradTo.y);
      if (isChecker) {
        baseGrad.addColorStop(0, '#6e9a49');
        baseGrad.addColorStop(0.52, '#57823a');
        baseGrad.addColorStop(1, '#446b2e');
      } else {
        baseGrad.addColorStop(0, '#659143');
        baseGrad.addColorStop(0.5, '#507a36');
        baseGrad.addColorStop(1, '#3e6429');
      }
      ctx.fillStyle = baseGrad;
      ctx.fill();

      ctx.save();
      ctx.clip();

      // Wide feathered sunlit moss fade (dissolves to 0 alpha — no hard edges)
      const lightPt = gridToScreen(gx + 0.18 + hashA * 0.36, gy + 0.16 + hashB * 0.34);
      const lightR = (26 + hashA * 10) * scale;
      const lightWash = ctx.createRadialGradient(lightPt.x, lightPt.y, 0, lightPt.x, lightPt.y, lightR);
      lightWash.addColorStop(0, 'rgba(164, 206, 108, 0.36)');
      lightWash.addColorStop(0.55, 'rgba(136, 180, 86, 0.15)');
      lightWash.addColorStop(1, 'rgba(136, 180, 86, 0)');
      ctx.fillStyle = lightWash;
      ctx.fillRect(lightPt.x - lightR, lightPt.y - lightR, lightR * 2, lightR * 2);

      // Wide feathered shaded woodland-moss fade for velvety depth
      const shadePt = gridToScreen(gx + 0.52 + hashB * 0.34, gy + 0.54 + (1 - hashA) * 0.30);
      const shadeR = (24 + hashB * 9) * scale;
      const shadeWash = ctx.createRadialGradient(shadePt.x, shadePt.y, 0, shadePt.x, shadePt.y, shadeR);
      shadeWash.addColorStop(0, 'rgba(38, 66, 24, 0.34)');
      shadeWash.addColorStop(0.58, 'rgba(38, 66, 24, 0.12)');
      shadeWash.addColorStop(1, 'rgba(38, 66, 24, 0)');
      ctx.fillStyle = shadeWash;
      ctx.fillRect(shadePt.x - shadeR, shadePt.y - shadeR, shadeR * 2, shadeR * 2);

      // Gentle cross-tile moss sheen fade
      const sheenGrad = ctx.createLinearGradient(left.x, left.y, right.x, right.y);
      sheenGrad.addColorStop(0, 'rgba(182, 218, 126, 0.13)');
      sheenGrad.addColorStop(0.55, 'rgba(182, 218, 126, 0)');
      sheenGrad.addColorStop(1, 'rgba(36, 62, 22, 0.12)');
      ctx.fillStyle = sheenGrad;
      ctx.fill();

      // Delicate low-pile soft grass/moss wisps for plush velvety texture
      const wisps = [
        { u: 0.24 + hashA * 0.12, v: 0.30 + hashB * 0.10, h: 2.5, lit: true },
        { u: 0.62 - hashB * 0.10, v: 0.28 + hashA * 0.14, h: 2.2, lit: false },
        { u: 0.36 + hashB * 0.14, v: 0.66 - hashA * 0.10, h: 2.6, lit: false },
        { u: 0.72 - hashA * 0.12, v: 0.68 - hashB * 0.08, h: 2.3, lit: true }
      ];
      ctx.lineWidth = Math.max(0.85, 1.05 * scale);
      ctx.lineCap = 'round';
      wisps.forEach(w => {
        const pt = gridToScreen(gx + w.u, gy + w.v);
        const h = w.h * scale;
        ctx.strokeStyle = w.lit ? 'rgba(170, 210, 114, 0.48)' : 'rgba(42, 72, 26, 0.38)';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - 1.7 * scale, pt.y - h * 0.85);
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x + 0.2 * scale, pt.y - h);
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x + 1.6 * scale, pt.y - h * 0.8);
        ctx.stroke();
      });

      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(right.x, right.y);
      ctx.lineTo(bottom.x, bottom.y);
      ctx.lineTo(left.x, left.y);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(176, 212, 122, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      // Clover Meadow
      ctx.fillStyle = isChecker ? '#2fa857' : '#28994d';
      ctx.fill();
      ctx.save();
      ctx.clip();

      const clovers = [
        { u: 0.26, v: 0.28 },
        { u: 0.68, v: 0.34 },
        { u: 0.38, v: 0.72 },
        { u: 0.74, v: 0.74 }
      ];
      clovers.forEach((cl, idx) => {
        const jitterU = ((gx * 7 + gy * 13 + idx * 5) % 9 - 4) * 0.02;
        const jitterV = ((gx * 11 + gy * 3 + idx * 7) % 9 - 4) * 0.02;
        const pt = gridToScreen(gx + cl.u + jitterU, gy + cl.v + jitterV);
        const r = 2.4 * scale;
        ctx.fillStyle = idx % 2 === 0 ? '#1e7e3c' : '#3bd16a';
        ctx.beginPath();
        ctx.arc(pt.x - r * 0.6, pt.y, r * 0.75, 0, Math.PI * 2);
        ctx.arc(pt.x + r * 0.6, pt.y, r * 0.75, 0, Math.PI * 2);
        ctx.arc(pt.x, pt.y - r * 0.65, r * 0.75, 0, Math.PI * 2);
        ctx.fill();
      });

      const blossoms = [
        { u: 0.22 + seed * 0.16, v: 0.56, c: '#fffef5' },
        { u: 0.64, v: 0.22 + seed * 0.16, c: '#ffeaa7' },
        { u: 0.52 - seed * 0.1, v: 0.80, c: '#fffef5' }
      ];
      blossoms.forEach(bl => {
        const pt = gridToScreen(gx + bl.u, gy + bl.v);
        ctx.fillStyle = bl.c;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.75 * scale, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(right.x, right.y);
      ctx.lineTo(bottom.x, bottom.y);
      ctx.lineTo(left.x, left.y);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (deps.getSnowGroundCover() > 0.005) {
      drawTileSnowOverlay(gx, gy, top, right, bottom, left, style, isChecker, seed, scale, includeSnowGlints);
    }

    if (hasLift) {
      ctx.restore();
    }
  }

  function drawConnectedWaterLayer(): void {
    const gridSize = getGridSize();
    const waterTiles: Array<{ gx: number; gy: number }> = [];
    for (let gx = 0; gx < gridSize; gx++) {
      for (let gy = 0; gy < gridSize; gy++) {
        if (getTileStyle(gx, gy) === 'water') {
          waterTiles.push({ gx, gy });
        }
      }
    }
    if (waterTiles.length === 0) return;

    const neighborIsWater = (nx: number, ny: number): boolean =>
      nx >= 0 && nx < gridSize && ny >= 0 && ny < gridSize && getTileStyle(nx, ny) === 'water';

    const scale = getScale();
    const tWater = deps.getFountainAnimPhase() * 0.48;
    const nightTint = Math.min(1, weatherWeights.twilight * 0.85 + weatherWeights.aurora * 0.72);
    const rainTint = Math.min(1, weatherWeights.rain * 0.45 + weatherWeights.heavyRain * 0.78);
    const auroraSheen = weatherWeights.aurora;

    let minSX = Infinity;
    let maxSX = -Infinity;
    let minSY = Infinity;
    let maxSY = -Infinity;
    let minGx = gridSize;
    let maxGx = 0;
    let minGy = gridSize;
    let maxGy = 0;

    // Tiny overlap ONLY along shared water-to-water edges fuses adjacent tiles with zero hairline cracks
    const seamPad = 0.028;
    const outerShoreSegments: Array<{ a: { x: number; y: number }; b: { x: number; y: number }; phase: number }> = [];

    ctx.save();
    ctx.beginPath();
    waterTiles.forEach(({ gx, gy }) => {
      const nUp = neighborIsWater(gx, gy - 1);
      const nRight = neighborIsWater(gx + 1, gy);
      const nDown = neighborIsWater(gx, gy + 1);
      const nLeft = neighborIsWater(gx - 1, gy);

      const x0 = gx - (nLeft ? seamPad : 0);
      const x1 = gx + 1 + (nRight ? seamPad : 0);
      const y0 = gy - (nUp ? seamPad : 0);
      const y1 = gy + 1 + (nDown ? seamPad : 0);

      const p0 = gridToScreen(x0, y0);
      const p1 = gridToScreen(x1, y0);
      const p2 = gridToScreen(x1, y1);
      const p3 = gridToScreen(x0, y1);

      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();

      minSX = Math.min(minSX, p0.x, p1.x, p2.x, p3.x);
      maxSX = Math.max(maxSX, p0.x, p1.x, p2.x, p3.x);
      minSY = Math.min(minSY, p0.y, p1.y, p2.y, p3.y);
      maxSY = Math.max(maxSY, p0.y, p1.y, p2.y, p3.y);
      if (gx < minGx) minGx = gx;
      if (gx > maxGx) maxGx = gx;
      if (gy < minGy) minGy = gy;
      if (gy > maxGy) maxGy = gy;

      // Collect ONLY outer perimeter edges bordering dry land (never shared edges between connected water tiles)
      if (!nUp || !nRight || !nDown || !nLeft) {
        const top = gridToScreen(gx, gy);
        const right = gridToScreen(gx + 1, gy);
        const bottom = gridToScreen(gx + 1, gy + 1);
        const left = gridToScreen(gx, gy + 1);
        const phase = gx * 0.8 + gy * 0.9;
        if (!nUp) outerShoreSegments.push({ a: top, b: right, phase });
        if (!nRight) outerShoreSegments.push({ a: right, b: bottom, phase: phase + 0.5 });
        if (!nDown) outerShoreSegments.push({ a: bottom, b: left, phase: phase + 1.1 });
        if (!nLeft) outerShoreSegments.push({ a: left, b: top, phase: phase + 1.6 });
      }
    });

    // Clip to the entire merged water union so gradients, caustics, waves & ripples flow seamlessly across tiles
    ctx.clip();

    // 1) Continuous unified sky-reactive water gradient across the whole pond surface (zero per-tile color jumps!)
    const gradBottomY = Math.max(maxSY, minSY + 92 * scale);
    const baseGrad = ctx.createLinearGradient(0, minSY, 0, gradBottomY);
    if (nightTint > 0.45) {
      baseGrad.addColorStop(0, '#24669c');
      baseGrad.addColorStop(0.55, '#16497a');
      baseGrad.addColorStop(1, '#0f335c');
    } else if (rainTint > 0.45) {
      baseGrad.addColorStop(0, '#3196bd');
      baseGrad.addColorStop(0.55, '#1f749c');
      baseGrad.addColorStop(1, '#15577a');
    } else {
      baseGrad.addColorStop(0, '#3bc6f0');
      baseGrad.addColorStop(0.54, '#1e9ad1');
      baseGrad.addColorStop(1, '#1476ae');
    }
    ctx.fillStyle = baseGrad;
    ctx.fillRect(minSX - 4, minSY - 4, maxSX - minSX + 8, maxSY - minSY + 8);

    // Smooth freezing progression during Snowfall: liquid ripples calm down into a gleaming unified skating pond
    const freezeRatio = Math.max(0, Math.min(1, (deps.getSnowGroundCover() - 0.14) / 0.54));
    const liquidFactor = 1 - freezeRatio;

    // 2) World-space drifting underwater caustic shimmer pools that calm as water freezes
    if (liquidFactor > 0.04) {
      waterTiles.forEach(({ gx, gy }) => {
        const caustPhase = tWater + gx * 0.85 + gy * 0.65;
        const caustU = 0.5 + Math.sin(caustPhase * 0.72) * 0.30;
        const caustV = 0.5 + Math.cos(caustPhase * 0.58) * 0.28;
        const caustPt = gridToScreen(gx + caustU, gy + caustV);
        const caustR = (26 + Math.sin(caustPhase) * 4.5) * scale;
        const caustGrad = ctx.createRadialGradient(caustPt.x, caustPt.y, 0, caustPt.x, caustPt.y, caustR);
        if (auroraSheen > 0.15) {
          caustGrad.addColorStop(0, `rgba(116, 255, 214, ${((0.24 + auroraSheen * 0.14) * liquidFactor).toFixed(3)})`);
          caustGrad.addColorStop(0.55, `rgba(162, 155, 254, ${((0.10 + auroraSheen * 0.11) * liquidFactor).toFixed(3)})`);
          caustGrad.addColorStop(1, 'rgba(116, 255, 214, 0)');
        } else {
          const caustAlpha = (nightTint > 0.45 ? 0.20 : 0.28) * liquidFactor;
          caustGrad.addColorStop(0, `rgba(186, 246, 255, ${caustAlpha.toFixed(3)})`);
          caustGrad.addColorStop(0.58, `rgba(128, 224, 252, ${(caustAlpha * 0.42).toFixed(3)})`);
          caustGrad.addColorStop(1, 'rgba(128, 224, 252, 0)');
        }
        ctx.fillStyle = caustGrad;
        ctx.fillRect(caustPt.x - caustR, caustPt.y - caustR, caustR * 2, caustR * 2);
      });
    }

    // 3) Continuous world-space sinusoidal wave ribbons flowing smoothly across connected liquid water tiles
    if (liquidFactor > 0.04) {
      const waveAlpha = (nightTint > 0.45 ? 0.36 : 0.52) * liquidFactor;
      ctx.strokeStyle = auroraSheen > 0.25
        ? `rgba(184, 255, 238, ${(waveAlpha + 0.08 * liquidFactor).toFixed(3)})`
        : `rgba(226, 250, 255, ${waveAlpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 1.35 * scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const waveSpacing = 0.44;
      const waveDrift = (tWater * 0.14) % waveSpacing;
      const uStep = 0.28;
      let rowIdx = 0;
      for (let vBase = minGy - waveSpacing + waveDrift; vBase <= maxGy + 1.2; vBase += waveSpacing) {
        rowIdx += 1;
        const rowAlpha = 0.55 + 0.38 * Math.sin(tWater * 1.15 + rowIdx * 1.7);
        ctx.save();
        ctx.globalAlpha = rowAlpha;
        ctx.beginPath();
        let started = false;
        for (let u = minGx - 0.1; u <= maxGx + 1.15; u += uStep) {
          const bob = Math.sin(tWater * 1.45 + u * 2.3 + vBase * 1.7) * 0.055;
          const pt = gridToScreen(u, vBase + bob);
          if (!started) {
            ctx.moveTo(pt.x, pt.y);
            started = true;
          } else {
            ctx.lineTo(pt.x, pt.y);
          }
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3b) Seamless frozen crystalline ice sheet during Snowfall (fuses cleanly across all connected pond tiles)
    if (freezeRatio > 0.01) {
      const iceGrad = ctx.createLinearGradient(minSX, minSY, maxSX, gradBottomY);
      if (nightTint > 0.45) {
        iceGrad.addColorStop(0, `rgba(184, 224, 248, ${(0.88 * freezeRatio).toFixed(3)})`);
        iceGrad.addColorStop(0.5, `rgba(136, 194, 232, ${(0.90 * freezeRatio).toFixed(3)})`);
        iceGrad.addColorStop(1, `rgba(104, 168, 214, ${(0.92 * freezeRatio).toFixed(3)})`);
      } else {
        iceGrad.addColorStop(0, `rgba(228, 248, 255, ${(0.92 * freezeRatio).toFixed(3)})`);
        iceGrad.addColorStop(0.5, `rgba(176, 228, 250, ${(0.93 * freezeRatio).toFixed(3)})`);
        iceGrad.addColorStop(1, `rgba(136, 206, 240, ${(0.94 * freezeRatio).toFixed(3)})`);
      }
      ctx.fillStyle = iceGrad;
      ctx.fillRect(minSX - 4, minSY - 4, maxSX - minSX + 8, maxSY - minSY + 8);

      // Diagonal glossy skating-rink specular reflection bands
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.28 * freezeRatio).toFixed(3)})`;
      const bandSpan = (maxSX - minSX) + (maxSY - minSY) + 40 * scale;
      for (let b = 0; b < 3; b++) {
        const bx = minSX - 20 * scale + bandSpan * (0.18 + b * 0.30);
        const bw = (10 + (b % 2) * 7) * scale;
        ctx.beginPath();
        ctx.moveTo(bx, minSY - 10);
        ctx.lineTo(bx + bw, minSY - 10);
        ctx.lineTo(bx + bw - (maxSY - minSY) * 0.72, maxSY + 10);
        ctx.lineTo(bx - (maxSY - minSY) * 0.72, maxSY + 10);
        ctx.closePath();
        ctx.fill();
      }

      // Subtle frosted crystalline ice etchings & skate-gleam arcs
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.34 * freezeRatio).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.8, 1.05 * scale);
      ctx.lineCap = 'round';
      waterTiles.forEach(({ gx, gy }) => {
        const h1 = ((gx * 19 + gy * 31) % 7) / 7;
        const pA = gridToScreen(gx + 0.18 + h1 * 0.16, gy + 0.25 + h1 * 0.22);
        const pB = gridToScreen(gx + 0.64 + h1 * 0.18, gy + 0.56 - h1 * 0.16);
        const pCtrl = gridToScreen(gx + 0.44, gy + 0.34 + h1 * 0.12);
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.quadraticCurveTo(pCtrl.x, pCtrl.y, pB.x, pB.y);
        ctx.stroke();
      });
      ctx.restore();
    }

    // 4) Twinkling specular water/ice glints & raindrop splash rings (rain ripples only on liquid water)
    const activeRain = Math.max(weatherWeights.rain, weatherWeights.heavyRain);
    waterTiles.forEach(({ gx, gy }) => {
      const seed = ((gx * 37 + gy * 17) % 11) / 11;
      const glintPulse = Math.max(0, Math.sin(tWater * (freezeRatio > 0.5 ? 1.3 : 2.2) + gx * 2.7 + gy * 1.9));
      if (glintPulse > 0.22) {
        const gPt = gridToScreen(gx + 0.22 + seed * 0.56, gy + 0.24 + ((gx * 13 + gy * 29) % 10) * 0.05);
        const gA = ((glintPulse - 0.22) / 0.78) * (nightTint > 0.45 ? 0.68 : 0.92);
        drawMiniSparkle(gPt.x, gPt.y, (1.5 + glintPulse * 1.6) * scale, auroraSheen > 0.25 && freezeRatio < 0.5 ? '#b8ffee' : '#ffffff', gA, ctx);
      }

      if (activeRain > 0.08 && liquidFactor > 0.2) {
        const dropCyc = (tWater * 0.85 + seed * 1.7 + (gx * 0.31 + gy * 0.47)) % 1;
        const dPt = gridToScreen(gx + 0.20 + ((gx * 17 + gy * 11) % 7) * 0.095, gy + 0.20 + ((gx * 7 + gy * 23) % 7) * 0.095);
        const dr = (2.2 + dropCyc * 9.0) * scale;
        ctx.strokeStyle = `rgba(224, 248, 255, ${((1 - dropCyc) * 0.62 * activeRain * liquidFactor).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.85, 1.1 * scale);
        ctx.beginPath();
        ctx.ellipse(dPt.x, dPt.y, dr, dr * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // 5) Soft inner shoreline foam (liquid) or frosted icy rim (frozen) ONLY along outer edges
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2.6, 5.2 * scale);
    outerShoreSegments.forEach(seg => {
      const foamAlpha = freezeRatio > 0.5
        ? 0.58 * freezeRatio
        : (0.38 + 0.16 * Math.sin(tWater * 1.9 + seg.phase));
      ctx.strokeStyle = freezeRatio > 0.5
        ? `rgba(242, 251, 255, ${foamAlpha.toFixed(3)})`
        : `rgba(210, 247, 255, ${foamAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(seg.a.x, seg.a.y);
      ctx.lineTo(seg.b.x, seg.b.y);
      ctx.stroke();
    });

    ctx.restore();

    // 6) Crisp recessed outer shoreline bank rim ONLY along outer perimeter bordering dry land
    const bankCol = deps.getSnowGroundCover() > 0.2
      ? `rgba(226, 244, 255, ${(0.64 + deps.getSnowGroundCover() * 0.30).toFixed(3)})`
      : 'rgba(130, 108, 76, 0.56)';
    ctx.save();
    ctx.strokeStyle = bankCol;
    ctx.lineWidth = Math.max(1.4, 2.3 * scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    outerShoreSegments.forEach(seg => {
      ctx.moveTo(seg.a.x, seg.a.y);
      ctx.lineTo(seg.b.x, seg.b.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  function drawTileGrassTufts(
    getTileRise?: (gx: number, gy: number) => { visible: boolean; offsetY: number; alpha: number }
  ): void {
    const scale = getScale();
    const greenFade = Math.max(0, 1 - deps.getSnowGroundCover() * 1.15);
    if (greenFade <= 0.02 && deps.getSnowGroundCover() > 0.85) return;
    ctx.save();
    ctx.lineCap = 'round';
    tileDetails.forEach(td => {
      const rise = getTileRise ? getTileRise(td.gx, td.gy) : null;
      if (rise && !rise.visible) return;
      const offsetY = rise ? rise.offsetY : 0;
      const tuftAlpha = rise ? Math.max(0, Math.min(1, rise.alpha)) : 1;
      const hasShift = Math.abs(offsetY) > 0.05 || tuftAlpha < 0.999;
      if (hasShift) {
        ctx.save();
        ctx.translate(0, offsetY);
        ctx.globalAlpha *= tuftAlpha;
      }
      const style = getTileStyle(td.gx, td.gy);
      if (style === 'grass') {
        if (greenFade > 0.02) {
          ctx.strokeStyle = `rgba(30, 130, 45, ${(0.55 * greenFade).toFixed(3)})`;
          ctx.lineWidth = Math.max(1, 1.4 * scale);
          td.tufts.forEach(t => {
            const p = gridToScreen(td.gx + t.dx, td.gy + t.dy);
            const h = t.h * scale;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - 2.5 * scale, p.y - h);
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + 2 * scale, p.y - h * 0.85);
            ctx.stroke();
          });
        }
        if (deps.getSnowGroundCover() > 0.08 && deps.getSnowGroundCover() < 0.82) {
          const tipFade = Math.min(1, (deps.getSnowGroundCover() - 0.08) / 0.25) * Math.max(0, 1 - (deps.getSnowGroundCover() - 0.45) / 0.37);
          ctx.strokeStyle = `rgba(244, 251, 255, ${(0.65 * tipFade).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.9, 1.25 * scale);
          td.tufts.forEach(t => {
            const p = gridToScreen(td.gx + t.dx, td.gy + t.dy);
            const h = t.h * scale;
            ctx.beginPath();
            ctx.moveTo(p.x - 1.1 * scale, p.y - h * 0.44);
            ctx.lineTo(p.x - 2.5 * scale, p.y - h);
            ctx.moveTo(p.x + 0.9 * scale, p.y - h * 0.40);
            ctx.lineTo(p.x + 2 * scale, p.y - h * 0.85);
            ctx.stroke();
          });
        }
      } else if (style === 'moss') {
        ctx.lineWidth = Math.max(0.9, 1.15 * scale);
        td.tufts.forEach((t, idx) => {
          const p = gridToScreen(td.gx + t.dx, td.gy + t.dy);
          const h = t.h * 0.72 * scale;
          ctx.strokeStyle = idx % 2 === 0
            ? `rgba(156, 198, 102, ${(0.52 * greenFade).toFixed(3)})`
            : `rgba(42, 74, 28, ${(0.44 * greenFade).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 2.0 * scale, p.y - h * 0.9);
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 0.2 * scale, p.y - h);
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 1.8 * scale, p.y - h * 0.82);
          ctx.stroke();
          if (deps.getSnowGroundCover() > 0.12) {
            ctx.strokeStyle = `rgba(240, 249, 255, ${(0.62 * deps.getSnowGroundCover()).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(p.x - 0.9 * scale, p.y - h * 0.42);
            ctx.lineTo(p.x - 2.0 * scale, p.y - h * 0.9);
            ctx.moveTo(p.x + 0.8 * scale, p.y - h * 0.40);
            ctx.lineTo(p.x + 1.8 * scale, p.y - h * 0.82);
            ctx.stroke();
          }
        });
      }
      if (hasShift) {
        ctx.restore();
      }
    });
    ctx.restore();
  }

  function drawTerrainSnowGlints(): void {
    const cover = deps.getSnowGroundCover();
    if (cover <= 0.30) return;
    const gridSize = getGridSize();
    const scale = getScale();
    const phase = deps.getFountainAnimPhase();
    const baseGain = Math.min(1, (cover - 0.30) / 0.45);
    const radius = 1.15 * scale;
    for (let gx = 0; gx < gridSize; gx++) {
      for (let gy = 0; gy < gridSize; gy++) {
        if (getTileStyle(gx, gy) === 'water') continue;
        const hA = ((gx * 23 + gy * 41 + 5) % 13) / 13;
        const hB = ((gx * 31 + gy * 19 + 9) % 13) / 13;
        const glintAlpha = baseGain * (0.45 + 0.35 * Math.sin(phase * 1.6 + gx * 2.1 + gy * 1.7));
        const gPt = gridToScreen(gx + 0.22 + hB * 0.56, gy + 0.22 + hA * 0.56);
        mainCtx.fillStyle = `rgba(255, 255, 255, ${(0.88 * glintAlpha).toFixed(3)})`;
        mainCtx.beginPath();
        mainCtx.arc(gPt.x, gPt.y, radius, 0, Math.PI * 2);
        mainCtx.fill();
      }
    }
  }

  function drawCachedStaticTerrain(
    viewportW: number,
    viewportH: number,
    dpr: number,
    cacheKey: string
  ): void {
    const gridSize = getGridSize();
    const pixelW = Math.max(1, Math.round(viewportW * dpr));
    const pixelH = Math.max(1, Math.round(viewportH * dpr));

    if (!terrainCacheCanvas && typeof document !== 'undefined') {
      terrainCacheCanvas = document.createElement('canvas');
      terrainCacheCtx = terrainCacheCanvas.getContext('2d');
    }

    if (!terrainCacheCanvas || !terrainCacheCtx) {
      drawIslandBase(gridSize);
      for (let gx = 0; gx < gridSize; gx++) {
        for (let gy = 0; gy < gridSize; gy++) {
          drawIsometricTile(gx, gy, 0, 1, false);
        }
      }
      drawTileGrassTufts();
      return;
    }

    if (
      terrainCacheKey !== cacheKey ||
      terrainCacheCanvas.width !== pixelW ||
      terrainCacheCanvas.height !== pixelH
    ) {
      if (terrainCacheCanvas.width !== pixelW) terrainCacheCanvas.width = pixelW;
      if (terrainCacheCanvas.height !== pixelH) terrainCacheCanvas.height = pixelH;

      terrainCacheCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      terrainCacheCtx.clearRect(0, 0, viewportW, viewportH);

      ctx = terrainCacheCtx;
      try {
        drawIslandBase(gridSize);
        for (let gx = 0; gx < gridSize; gx++) {
          for (let gy = 0; gy < gridSize; gy++) {
            drawIsometricTile(gx, gy, 0, 1, false);
          }
        }
        drawTileGrassTufts();
      } finally {
        ctx = mainCtx;
      }
      terrainCacheKey = cacheKey;
    }

    mainCtx.drawImage(terrainCacheCanvas, 0, 0, viewportW, viewportH);
  }

  return {
    drawIslandBase,
    drawIsometricTile,
    drawConnectedWaterLayer,
    drawTileGrassTufts,
    drawCachedStaticTerrain,
    drawTerrainSnowGlints,
    invalidateTerrainCache
  };
}
