import { BreedTier } from './breeds';
import { drawIllustratedDog } from './dogArt';
import { HUD_BONE_PRESETS, drawHudStyleBone } from './uiIcons';

export type ShopArtId =
  | 'toyBall'
  | 'toyDuck'
  | 'toyFrisbee'
  | 'treatSnaps'
  | 'treatCup'
  | 'treatXp'
  | 'treatKong'
  | 'treatFeast'
  | 'treatBacon'
  | 'decorParkSign'
  | 'decorFlowers'
  | 'decorMushrooms'
  | 'decorHydrant'
  | 'decorTree'
  | 'decorPineTree'
  | 'decorPineTreeLit'
  | 'decorLamp'
  | 'decorCampfire'
  | 'decorWindmill'
  | 'decorFountain'
  | 'decorSlide'
  | 'decorGazebo'
  | 'decorGoldenHydrant'
  | 'decorDoghouseManor'
  | 'decorDoghouseLights'
  | 'decorExpansion'
  | 'decorPrestige'
  | 'tileCobble'
  | 'tileSand'
  | 'tileClover'
  | 'tileMoss'
  | 'tileWater'
  | 'tileGrass';

const INK = '#261738';
const SHOP_ART_CACHE = new Map<string, string>();

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color = '#fff8c9',
  alpha = 1
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawParkBackdrop(
  ctx: CanvasRenderingContext2D,
  topCol: string,
  botCol: string,
  grassHill = true
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 64);
  sky.addColorStop(0, topCol);
  sky.addColorStop(1, botCol);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 64, 64);

  if (grassHill) {
    const hill = ctx.createLinearGradient(0, 42, 0, 64);
    hill.addColorStop(0, '#55c768');
    hill.addColorStop(1, '#2f8f47');
    ctx.fillStyle = hill;
    ctx.beginPath();
    ctx.ellipse(32, 59, 42, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(32, 59, 41, 15.2, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
}

function drawGroundShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  ctx.fillStyle = 'rgba(18, 28, 22, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMiniHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, col: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.88);
  ctx.bezierCurveTo(-r * 1.25, r * 0.15, -r * 1.15, -r * 0.92, -r * 0.48, -r * 0.92);
  ctx.bezierCurveTo(-r * 0.15, -r * 0.92, 0, -r * 0.62, 0, -r * 0.42);
  ctx.bezierCurveTo(0, -r * 0.62, r * 0.15, -r * 0.92, r * 0.48, -r * 0.92);
  ctx.bezierCurveTo(r * 1.15, -r * 0.92, r * 1.25, r * 0.15, 0, r * 0.88);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

function drawHydrantShape(ctx: CanvasRenderingContext2D, isGold: boolean, scale = 1): void {
  ctx.save();
  ctx.scale(scale, scale);

  // Anchor flange base
  ctx.fillStyle = isGold ? '#9e6f0c' : '#741616';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 2.2, 11.4, 5.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isGold ? '#d49d1b' : '#b22222';
  ctx.beginPath();
  ctx.ellipse(0, 0.9, 10.0, 4.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Barrel
  const bodyGrad = ctx.createLinearGradient(-7.6, 0, 7.6, 0);
  if (isGold) {
    bodyGrad.addColorStop(0, '#8f6008');
    bodyGrad.addColorStop(0.28, '#fff4b8');
    bodyGrad.addColorStop(0.56, '#ffd32a');
    bodyGrad.addColorStop(0.84, '#cc9414');
    bodyGrad.addColorStop(1, '#7a5005');
  } else {
    bodyGrad.addColorStop(0, '#871616');
    bodyGrad.addColorStop(0.28, '#ff7675');
    bodyGrad.addColorStop(0.56, '#e02f2f');
    bodyGrad.addColorStop(0.84, '#b81d1d');
    bodyGrad.addColorStop(1, '#701010');
  }
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-7.6, 0.8);
  ctx.lineTo(-6.5, -21.2);
  ctx.lineTo(6.5, -21.2);
  ctx.lineTo(7.6, 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fluting lines
  ctx.strokeStyle = isGold ? 'rgba(115, 77, 6, 0.3)' : 'rgba(72, 10, 10, 0.3)';
  ctx.lineWidth = 1.0;
  [-3.2, 0, 3.2].forEach(fx => {
    ctx.beginPath();
    ctx.moveTo(fx, -19.2);
    ctx.lineTo(fx * 1.1, -2.5);
    ctx.stroke();
  });

  // Side brass/gold nozzles
  const capMain = isGold ? '#ffe97f' : '#e6c25b';
  [-1, 1].forEach(side => {
    ctx.fillStyle = capMain;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(side * 9.3, -13.6, 3.4, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Front steamer port
  ctx.fillStyle = capMain;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -11.6, 4.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isGold ? '#fff8d4' : '#f7dc84';
  ctx.beginPath();
  ctx.arc(0, -11.6, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Shoulder flange + dome bonnet + nut
  ctx.fillStyle = isGold ? '#e8b62c' : '#c92323';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, -20.8, 8.6, 3.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const domeGrad = ctx.createRadialGradient(-2.4, -26.2, 1, 0, -23.4, 9.5);
  if (isGold) {
    domeGrad.addColorStop(0, '#fff9d6');
    domeGrad.addColorStop(0.5, '#ffd32a');
    domeGrad.addColorStop(1, '#b8820b');
  } else {
    domeGrad.addColorStop(0, '#ff8787');
    domeGrad.addColorStop(0.5, '#e02f2f');
    domeGrad.addColorStop(1, '#8c1414');
  }
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(0, -21.2, 7.6, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top operating nut
  ctx.fillStyle = capMain;
  ctx.beginPath();
  ctx.roundRect(-2.6, -31.8, 5.2, 3.6, 1.2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawShopArt(ctx: CanvasRenderingContext2D, id: ShopArtId): void {
  switch (id) {
    case 'toyBall': {
      drawParkBackdrop(ctx, '#28365d', '#3e4e7a', true);
      drawGroundShadow(ctx, 32, 51, 14, 5.2);

      // Fuzzy tennis ball matching drawTennisBall (#ccff00 / #739900)
      const grad = ctx.createRadialGradient(25, 22, 3, 32, 31, 20);
      grad.addColorStop(0, '#eaff66');
      grad.addColorStop(0.55, '#ccff00');
      grad.addColorStop(1, '#79a600');
      ctx.fillStyle = grad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(32, 30, 17.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Classic white curved tennis seams
      ctx.save();
      ctx.beginPath();
      ctx.arc(32, 30, 16.4, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(17.5, 30, 12.6, -0.95, 0.95);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(46.5, 30, 12.6, Math.PI - 0.95, Math.PI + 0.95);
      ctx.stroke();
      ctx.restore();

      // Specular gleam + bounce arcs
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(25.5, 21.5, 4.4, 2.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      drawSparkle(ctx, 50, 13, 5.2, '#fff8c9');
      break;
    }

    case 'toyDuck': {
      drawParkBackdrop(ctx, '#2a3d66', '#3d5a8a', true);
      drawGroundShadow(ctx, 32, 52, 18, 5.8);

      // Rubber duck matching drawDuck (#ffeaa7 / #fdcb6e / #e17055)
      const bodyGrad = ctx.createRadialGradient(24, 32, 3, 29, 38, 19);
      bodyGrad.addColorStop(0, '#fff7bf');
      bodyGrad.addColorStop(0.55, '#ffe066');
      bodyGrad.addColorStop(1, '#f3b324');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.3;

      // Tail flick + plump body
      ctx.beginPath();
      ctx.moveTo(14, 34);
      ctx.quadraticCurveTo(10, 27, 17, 30);
      ctx.quadraticCurveTo(23, 27, 36, 31);
      ctx.quadraticCurveTo(47, 35, 45, 43);
      ctx.quadraticCurveTo(42, 51, 27, 51);
      ctx.quadraticCurveTo(13, 50, 14, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wing contour
      ctx.strokeStyle = '#d49415';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(27, 40, 8.2, 0.15, Math.PI * 0.92);
      ctx.stroke();

      // Head
      const headGrad = ctx.createRadialGradient(36, 19, 2, 39, 23, 12);
      headGrad.addColorStop(0, '#fff9cf');
      headGrad.addColorStop(0.6, '#ffe066');
      headGrad.addColorStop(1, '#f3b324');
      ctx.fillStyle = headGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.arc(38.5, 23, 10.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Orange bill
      ctx.fillStyle = '#ff793f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(50, 25.2, 6.2, 3.5, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eye + shine
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(41.8, 21.2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(42.5, 20.4, 0.85, 0, Math.PI * 2);
      ctx.fill();

      drawSparkle(ctx, 16, 14, 4.8, '#fff8c9');
      break;
    }

    case 'toyFrisbee': {
      drawParkBackdrop(ctx, '#22355e', '#35548c', true);
      drawGroundShadow(ctx, 32, 52, 18, 4.8);

      // Motion swoosh lines
      ctx.strokeStyle = 'rgba(129, 236, 236, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, 21);
      ctx.quadraticCurveTo(15, 17, 22, 19);
      ctx.moveTo(6, 28);
      ctx.quadraticCurveTo(11, 26, 15, 27);
      ctx.stroke();

      // Tilted flying disc matching drawFrisbee (#0984e3 / #00cec9 / #74b9ff)
      ctx.save();
      ctx.translate(33, 33);
      ctx.rotate(-0.22);

      // Outer rim thickness
      ctx.fillStyle = '#065aa0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.ellipse(0, 3.2, 22, 10.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Main blue disc with vibrant cyan rim
      const discGrad = ctx.createLinearGradient(-20, -9, 20, 9);
      discGrad.addColorStop(0, '#2ea4ff');
      discGrad.addColorStop(0.55, '#0984e3');
      discGrad.addColorStop(1, '#0768b8');
      ctx.fillStyle = discGrad;
      ctx.strokeStyle = '#00cec9';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 21.2, 10.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Outer ink edge
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22.3, 11.0, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner sky-blue dome
      ctx.fillStyle = '#74b9ff';
      ctx.beginPath();
      ctx.ellipse(0, -1.2, 12.2, 5.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glossy highlight arc
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(-2, -1.8, 10.5, 4.2, 0, Math.PI * 1.12, Math.PI * 1.72);
      ctx.stroke();
      ctx.restore();

      drawSparkle(ctx, 52, 16, 4.8, '#c7f9ff');
      break;
    }

    case 'treatSnaps': {
      drawParkBackdrop(ctx, '#3a2459', '#57337d', false);
      const aura = ctx.createRadialGradient(32, 34, 4, 32, 34, 28);
      aura.addColorStop(0, 'rgba(255, 179, 232, 0.36)');
      aura.addColorStop(1, 'rgba(255, 179, 232, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, 64, 64);

      // Cute cluster of golden honey-baked HUD-style snap biscuits
      drawHudStyleBone(ctx, { x: 24, y: 39, width: 27, rot: -0.35, ...HUD_BONE_PRESETS.biscuit });
      drawHudStyleBone(ctx, { x: 40, y: 44, width: 27, rot: 0.25, ...HUD_BONE_PRESETS.biscuitLight });
      drawMiniHeart(ctx, 32, 21, 9.2, '#ff8ad8');
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(28.5, 18, 2.0, 0, Math.PI * 2);
      ctx.fill();
      drawSparkle(ctx, 50, 17, 4.4, '#ffeaa7');
      drawSparkle(ctx, 14, 22, 3.5, '#ffd6f5');
      break;
    }

    case 'treatCup': {
      drawParkBackdrop(ctx, '#2d285c', '#4b3b82', false);
      const aura = ctx.createRadialGradient(32, 32, 4, 32, 32, 28);
      aura.addColorStop(0, 'rgba(129, 236, 236, 0.30)');
      aura.addColorStop(1, 'rgba(129, 236, 236, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, 64, 64);

      // Cute paper pup cup base
      const cupGrad = ctx.createLinearGradient(18, 34, 46, 56);
      cupGrad.addColorStop(0, '#74b9ff');
      cupGrad.addColorStop(1, '#4a69bd');
      ctx.fillStyle = cupGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(19, 34);
      ctx.lineTo(45, 34);
      ctx.lineTo(41, 54);
      ctx.quadraticCurveTo(32, 57, 23, 54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cup paw stripe & white rim
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(22, 42, 20, 4.5);
      ctx.fillStyle = '#f5f6fa';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.roundRect(16.5, 31, 31, 5.2, 2.5);
      ctx.fill();
      ctx.stroke();

      // Fluffy vanilla whipped-cream swirl
      const creamGrad = ctx.createLinearGradient(22, 10, 42, 33);
      creamGrad.addColorStop(0, '#ffffff');
      creamGrad.addColorStop(1, '#ece7ff');
      ctx.fillStyle = creamGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(19, 32);
      ctx.quadraticCurveTo(17, 24, 24, 23);
      ctx.quadraticCurveTo(22, 16, 30, 15);
      ctx.quadraticCurveTo(33, 9, 37, 13);
      ctx.quadraticCurveTo(43, 15, 41, 22);
      ctx.quadraticCurveTo(47, 24, 45, 32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Mini golden HUD-style bone biscuit tucked into cream
      drawHudStyleBone(ctx, { x: 43, y: 19, width: 16, rot: 0.55, ...HUD_BONE_PRESETS.biscuitLight });
      drawSparkle(ctx, 15, 16, 4.4, '#ffeaa7');
      break;
    }

    case 'treatXp': {
      drawParkBackdrop(ctx, '#22285a', '#3c3480', false);
      const aura = ctx.createRadialGradient(32, 32, 5, 32, 32, 28);
      aura.addColorStop(0, 'rgba(162, 155, 254, 0.52)');
      aura.addColorStop(1, 'rgba(162, 155, 254, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, 64, 64);

      // Crisp golden star-baked HUD-style XP bone biscuit
      drawHudStyleBone(ctx, { x: 32, y: 34, width: 45, rot: -0.32, ...HUD_BONE_PRESETS.biscuit });

      // Glowing lavender-gold XP star emblem stamped in center
      ctx.save();
      ctx.translate(32, 34);
      ctx.rotate(-0.32);
      ctx.fillStyle = '#a29bfe';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI / 5) * i - Math.PI / 2;
        const rad = i % 2 === 0 ? 7.2 : 3.2;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawSparkle(ctx, 14, 16, 5.2, '#81ecec');
      drawSparkle(ctx, 51, 18, 4.6, '#ffeaa7');
      drawSparkle(ctx, 48, 49, 4.0, '#c7bfff');
      break;
    }

    case 'treatKong': {
      drawParkBackdrop(ctx, '#381e4a', '#592963', false);
      const aura = ctx.createRadialGradient(32, 34, 4, 32, 34, 28);
      aura.addColorStop(0, 'rgba(255, 234, 167, 0.42)');
      aura.addColorStop(1, 'rgba(255, 234, 167, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, 64, 64);

      // Iconic tiered ruby-red rubber Kong toy
      const redGrad = ctx.createLinearGradient(18, 16, 46, 52);
      redGrad.addColorStop(0, '#ff6b6b');
      redGrad.addColorStop(0.5, '#e83a3a');
      redGrad.addColorStop(1, '#a81818');

      // Bottom bulb
      ctx.fillStyle = redGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.ellipse(32, 44, 14.5, 10.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Middle bulb
      ctx.beginPath();
      ctx.ellipse(32, 31.5, 11.4, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Top bulb
      ctx.beginPath();
      ctx.ellipse(32, 20.5, 8.2, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy highlights on bulbs
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.beginPath();
      ctx.ellipse(25, 42, 3.0, 5.2, 0.2, 0, Math.PI * 2);
      ctx.ellipse(26.5, 30.5, 2.3, 4.0, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Creamy golden peanut butter overflowing the top opening!
      const pbGrad = ctx.createLinearGradient(25, 11, 39, 24);
      pbGrad.addColorStop(0, '#ffe082');
      pbGrad.addColorStop(0.55, '#e69f38');
      pbGrad.addColorStop(1, '#c5771d');
      ctx.fillStyle = pbGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(25.5, 17.5);
      ctx.quadraticCurveTo(26, 11.5, 32, 12.2);
      ctx.quadraticCurveTo(38, 11.2, 38.5, 17.5);
      ctx.quadraticCurveTo(40.5, 22.5, 36.5, 23.2);
      ctx.quadraticCurveTo(34.5, 19.5, 32.5, 20.8);
      ctx.quadraticCurveTo(29.8, 25.0, 27.6, 22.0);
      ctx.quadraticCurveTo(24.2, 20.8, 25.5, 17.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawSparkle(ctx, 49, 16, 5.2, '#ffeaa7');
      drawSparkle(ctx, 15, 22, 4.0, '#ffeaa7');
      break;
    }

    case 'treatFeast': {
      drawParkBackdrop(ctx, '#3d2240', '#633349', false);
      const aura = ctx.createRadialGradient(32, 33, 4, 32, 33, 28);
      aura.addColorStop(0, 'rgba(255, 168, 128, 0.36)');
      aura.addColorStop(1, 'rgba(255, 168, 128, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, 64, 64);

      // Bold savory meat-colored HUD-style jumbo bone
      drawHudStyleBone(ctx, { x: 32, y: 33, width: 48, rot: -0.42, ...HUD_BONE_PRESETS.meaty });

      drawSparkle(ctx, 15, 16, 4.6, '#ffeaa7');
      drawSparkle(ctx, 50, 48, 4.0, '#ffd8a8');
      break;
    }

    case 'treatBacon': {
      drawParkBackdrop(ctx, '#422036', '#6b2f42', false);
      const aura = ctx.createRadialGradient(32, 32, 4, 32, 32, 28);
      aura.addColorStop(0, 'rgba(255, 159, 104, 0.42)');
      aura.addColorStop(1, 'rgba(255, 159, 104, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, 64, 64);

      // Sizzling wavy crispy bacon chew strip
      ctx.save();
      ctx.translate(32, 34);
      ctx.rotate(-0.48);

      const stripPath = (yOffset: number, halfH: number) => {
        ctx.beginPath();
        ctx.moveTo(-22, yOffset - halfH + 2);
        ctx.bezierCurveTo(-11, yOffset - halfH - 5, -2, yOffset - halfH + 6, 9, yOffset - halfH - 4);
        ctx.quadraticCurveTo(16, yOffset - halfH - 6, 22, yOffset - halfH + 1);
        ctx.lineTo(22, yOffset + halfH + 1);
        ctx.quadraticCurveTo(16, yOffset + halfH - 6, 9, yOffset + halfH - 4);
        ctx.bezierCurveTo(-2, yOffset + halfH + 6, -11, yOffset + halfH - 5, -22, yOffset + halfH + 2);
        ctx.closePath();
      };

      const baconGrad = ctx.createLinearGradient(0, -10, 0, 10);
      baconGrad.addColorStop(0, '#d9483b');
      baconGrad.addColorStop(0.5, '#b82e24');
      baconGrad.addColorStop(1, '#851c16');
      ctx.fillStyle = baconGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      stripPath(0, 9.5);
      ctx.fill();
      ctx.stroke();

      // Marbled cream-gold crispy fat ribbons
      ctx.fillStyle = '#ffe5c2';
      stripPath(-2.4, 2.3);
      ctx.fill();
      ctx.fillStyle = '#ffd1a3';
      stripPath(3.6, 1.9);
      ctx.fill();

      // Crisp edge sheen
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-16, -6.5);
      ctx.quadraticCurveTo(-5, -10, 4, -5);
      ctx.stroke();
      ctx.restore();

      // Warm sizzle aroma wisps
      ctx.strokeStyle = 'rgba(255, 234, 167, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(16, 20);
      ctx.quadraticCurveTo(14, 14, 18, 10);
      ctx.moveTo(24, 16);
      ctx.quadraticCurveTo(22, 11, 26, 7);
      ctx.stroke();
      drawSparkle(ctx, 51, 18, 4.6, '#ffeaa7');
      break;
    }

    case 'decorParkSign': {
      drawParkBackdrop(ctx, '#243a69', '#3d6396', true);

      ctx.save();
      ctx.translate(32, 48);
      ctx.scale(1.06, 1.06);

      // Grounded shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 3.2, 23, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Base grass blades & wildflowers
      ctx.strokeStyle = '#3d8b4f';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      [
        [-17, 2.5, -20, -2.5],
        [-15, 2.8, -14, -2.2],
        [15, 2.6, 14.5, -2.2],
        [17, 2.4, 20.5, -2.4]
      ].forEach(([x0, y0, x1, y1]) => {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      });
      [
        { x: -18.5, y: 1.4, c: '#ffeaa7' },
        { x: 18.8, y: 1.0, c: '#ffd1dc' }
      ].forEach(b => {
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f39c12';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 0.75, 0, Math.PI * 2);
        ctx.fill();
      });

      // Twin cedar posts & fairy-lantern finials
      [-14.5, 14.5].forEach(px => {
        const postGrad = ctx.createLinearGradient(px - 2.6, 0, px + 2.6, 0);
        postGrad.addColorStop(0, '#5a3217');
        postGrad.addColorStop(0.45, '#8a5228');
        postGrad.addColorStop(1, '#4b2711');
        ctx.fillStyle = postGrad;
        ctx.strokeStyle = '#361b0b';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(px - 2.6, -34.5, 5.2, 36.8, [2.2, 2.2, 1.2, 1.2]);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#6f3e1d';
        ctx.beginPath();
        ctx.roundRect(px - 3.3, -36.5, 6.6, 2.8, 1.2);
        ctx.fill();
        ctx.stroke();

        const bulbY = -38.1;
        const halo = ctx.createRadialGradient(px, bulbY, 0.5, px, bulbY, 8.8);
        halo.addColorStop(0, 'rgba(255, 240, 175, 0.7)');
        halo.addColorStop(0.55, 'rgba(255, 206, 108, 0.28)');
        halo.addColorStop(1, 'rgba(255, 206, 108, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, bulbY, 8.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff5c4';
        ctx.strokeStyle = '#6b4218';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(px, bulbY, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Main carved wooden signboard
      const boardW = 46;
      const boardH = 22;
      const boardX = -boardW / 2;
      const boardY = -32;

      const frameGrad = ctx.createLinearGradient(0, boardY, 0, boardY + boardH);
      frameGrad.addColorStop(0, '#9b5e2e');
      frameGrad.addColorStop(0.55, '#7c4820');
      frameGrad.addColorStop(1, '#5d3315');
      ctx.fillStyle = frameGrad;
      ctx.strokeStyle = '#361b0b';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.roundRect(boardX, boardY, boardW, boardH, 4.2);
      ctx.fill();
      ctx.stroke();

      // Cream-caramel inset plaque
      const insetPad = 2.6;
      const plaqueGrad = ctx.createLinearGradient(0, boardY + insetPad, 0, boardY + boardH - insetPad);
      plaqueGrad.addColorStop(0, '#f8e6c1');
      plaqueGrad.addColorStop(1, '#e8cb97');
      ctx.fillStyle = plaqueGrad;
      ctx.strokeStyle = 'rgba(84, 46, 18, 0.55)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.roundRect(
        boardX + insetPad,
        boardY + insetPad,
        boardW - insetPad * 2,
        boardH - insetPad * 2,
        2.5
      );
      ctx.fill();
      ctx.stroke();

      // Four brass corner studs
      ctx.fillStyle = '#d9a441';
      [
        [boardX + 1.6, boardY + 1.6],
        [boardX + boardW - 1.6, boardY + 1.6],
        [boardX + 1.6, boardY + boardH - 1.6],
        [boardX + boardW - 1.6, boardY + boardH - 1.6]
      ].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(sx, sy, 0.95, 0, Math.PI * 2);
        ctx.fill();
      });

      // Carved paw crest
      const pawY = boardY + 6.4;
      ctx.fillStyle = '#8b5324';
      ctx.beginPath();
      ctx.ellipse(0, pawY + 0.9, 1.9, 1.35, 0, 0, Math.PI * 2);
      ctx.fill();
      [
        [-2.1, -0.5],
        [-0.75, -1.4],
        [0.75, -1.4],
        [2.1, -0.5]
      ].forEach(([tx, ty]) => {
        ctx.beginPath();
        ctx.arc(tx, pawY + ty, 0.68, 0, Math.PI * 2);
        ctx.fill();
      });

      // Carved welcome lettering ("PARK")
      ctx.font = "800 7.2px 'Fredoka', 'Nunito', system-ui, sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 250, 235, 0.65)';
      ctx.fillText('PARK', 0, boardY + 15.1);
      ctx.fillStyle = '#47250e';
      ctx.fillText('PARK', 0, boardY + 14.6);

      ctx.restore();
      drawSparkle(ctx, 10, 11, 3.6, '#ffeaa7', 0.85);
      drawSparkle(ctx, 54, 12, 3.4, '#fff8c9', 0.8);
      break;
    }

    case 'decorFlowers': {
      drawParkBackdrop(ctx, '#263f6b', '#3b6496', true);

      // Exact in-game drawFlowerPatch geometry (stone ring, loam soil, veined leaves, 7 storybook blossoms)
      ctx.save();
      ctx.translate(32, 41);
      ctx.scale(1.42, 1.42);

      // Grounded shadow under garden bed
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0.5, 4.2, 18.5, 9.2, 0, 0, Math.PI * 2);
      ctx.fill();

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

      const drawGardenStone = (st: (typeof borderStones)[number]): void => {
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

      // Front garden stones hugging the front soil rim
      borderStones.filter(st => st.front).forEach(drawGardenStone);

      // Sunlit moss puffs nestled just inside front rim
      ctx.fillStyle = '#27ae60';
      ctx.beginPath();
      ctx.ellipse(-6.0, 2.6, 4.4, 2.2, -0.15, 0, Math.PI * 2);
      ctx.ellipse(0.5, 3.4, 5.0, 2.3, 0.05, 0, Math.PI * 2);
      ctx.ellipse(6.8, 2.5, 4.3, 2.1, 0.18, 0, Math.PI * 2);
      ctx.fill();

      // Exact 7 multi-petal blossoms from drawFlowerPatch
      const flowerData = [
        { bx: -3.2, by: -2.2, h: 11.2, lean: -1.6, r: 4.5, petals: 5, c: '#a29bfe', shade: '#6c5ce7', hi: '#e3e0ff', center: '#fff3b0' },
        { bx: 4.6, by: -2.0, h: 10.8, lean: 1.8, r: 4.4, petals: 5, c: '#ff7675', shade: '#d63031', hi: '#ffc2c2', center: '#ffeaa7' },
        { bx: -8.2, by: 0.4, h: 8.8, lean: -2.2, r: 4.1, petals: 5, c: '#fd79a8', shade: '#d63384', hi: '#ffd0e3', center: '#ffeaa7' },
        { bx: 9.0, by: 0.6, h: 8.6, lean: 2.3, r: 4.0, petals: 5, c: '#ffeaa7', shade: '#f39c12', hi: '#fffbe6', center: '#e17055' },
        { bx: 0.4, by: 0.8, h: 9.8, lean: -0.4, r: 4.7, petals: 6, c: '#ffffff', shade: '#ced6e0', hi: '#ffffff', center: '#f9ca24' },
        { bx: -4.4, by: 2.6, h: 7.4, lean: -1.1, r: 3.9, petals: 5, c: '#74b9ff', shade: '#0984e3', hi: '#d0e8ff', center: '#ffeaa7' },
        { bx: 5.0, by: 2.8, h: 7.2, lean: 1.2, r: 3.9, petals: 5, c: '#fab1a0', shade: '#e17055', hi: '#ffe3dc', center: '#fff3b0' }
      ];

      flowerData.forEach(f => {
        const hx = f.bx + f.lean;
        const hy = f.by - f.h;
        const ctrlX = f.bx + f.lean * 0.35;
        const ctrlY = f.by - f.h * 0.52;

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

        ctx.save();
        ctx.translate(hx, hy);

        ctx.fillStyle = f.shade;
        for (let p = 0; p < f.petals; p++) {
          const a = (p / f.petals) * Math.PI * 2 - Math.PI * 0.5;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * f.r * 0.56, Math.sin(a) * f.r * 0.48 + 0.65, f.r * 0.46, f.r * 0.36, a, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = f.c;
        for (let p = 0; p < f.petals; p++) {
          const a = (p / f.petals) * Math.PI * 2 - Math.PI * 0.5;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * f.r * 0.56, Math.sin(a) * f.r * 0.48, f.r * 0.45, f.r * 0.35, a, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = f.hi;
        for (let p = 0; p < f.petals; p++) {
          const a = (p / f.petals) * Math.PI * 2 - Math.PI * 0.5;
          if (Math.sin(a) > 0.35) continue;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * f.r * 0.62, Math.sin(a) * f.r * 0.52 - 0.35, f.r * 0.24, f.r * 0.15, a, 0, Math.PI * 2);
          ctx.fill();
        }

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

      ctx.restore();
      break;
    }

    case 'decorMushrooms': {
      drawMushroomClusterShopArt(ctx, '#a29bfe', '#6c5ce7', 'rgba(162, 155, 254, 0.48)');
      break;
    }

    case 'decorHydrant': {
      drawParkBackdrop(ctx, '#263a66', '#3d588a', true);
      drawGroundShadow(ctx, 32, 52, 16, 5.4);
      ctx.save();
      ctx.translate(32, 49);
      drawHydrantShape(ctx, false, 1.18);
      ctx.restore();
      break;
    }

    case 'decorTree': {
      drawParkBackdrop(ctx, '#25426b', '#4171a1', true);

      // Exact in-game drawDetailedTreeAt geometry (flared bark trunk, forked boughs, layered soft foliage puffs)
      ctx.save();
      ctx.translate(32, 51.5);
      ctx.scale(0.86, 0.86);

      // Dappled canopy ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
      ctx.beginPath();
      ctx.ellipse(1.5, 4.5, 21, 9.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft moss tuft around root base
      ctx.fillStyle = '#2b8a3e';
      ctx.beginPath();
      ctx.ellipse(0, 2.2, 9.2, 3.8, 0, 0, Math.PI * 2);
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

      // Deep forest shaded underside foliage puffs
      ctx.fillStyle = '#1b7a43';
      ctx.beginPath();
      ctx.arc(-11.5, -25.5, 11.2, 0, Math.PI * 2);
      ctx.arc(11.8, -25.0, 10.8, 0, Math.PI * 2);
      ctx.arc(0, -23.5, 13.0, 0, Math.PI * 2);
      ctx.fill();

      // Rich mid-emerald canopy body clusters
      ctx.fillStyle = '#27ae60';
      ctx.beginPath();
      ctx.arc(-10.5, -30.5, 11.5, 0, Math.PI * 2);
      ctx.arc(10.5, -30.0, 11.2, 0, Math.PI * 2);
      ctx.arc(0, -34.5, 13.8, 0, Math.PI * 2);
      ctx.fill();

      // Vibrant upper leaf puffs
      ctx.fillStyle = '#2ecc71';
      ctx.beginPath();
      ctx.arc(-7.5, -35.8, 9.6, 0, Math.PI * 2);
      ctx.arc(7.8, -35.0, 9.2, 0, Math.PI * 2);
      ctx.arc(0.5, -40.5, 10.5, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit golden-lime crown highlights
      ctx.fillStyle = '#7bed9f';
      ctx.beginPath();
      ctx.arc(-5.2, -39.5, 5.4, 0, Math.PI * 2);
      ctx.arc(3.8, -42.5, 5.0, 0, Math.PI * 2);
      ctx.arc(8.4, -36.8, 3.8, 0, Math.PI * 2);
      ctx.fill();

      // Tiny decorative leaf stipples
      ctx.fillStyle = 'rgba(220, 255, 210, 0.55)';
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

      ctx.restore();
      break;
    }

    case 'decorPineTree':
    case 'decorPineTreeLit': {
      const isLit = id === 'decorPineTreeLit';
      drawParkBackdrop(ctx, isLit ? '#162447' : '#213d63', isLit ? '#29487a' : '#3d6e9e', true);

      ctx.save();
      ctx.translate(32, 54.5);
      ctx.scale(0.84, 0.84);

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
      ctx.beginPath();
      ctx.ellipse(1.2, 4.2, 19.5, 8.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trunk base moss
      ctx.fillStyle = '#1b6641';
      ctx.beginPath();
      ctx.ellipse(0, 2.2, 8.2, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tapered bark trunk
      const trunkGrad = ctx.createLinearGradient(-5, 0, 5, 0);
      trunkGrad.addColorStop(0, '#4f2f1c');
      trunkGrad.addColorStop(0.42, '#835234');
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

      const pineTiers = [
        { yBase: -9.5, yTip: -27.5, halfW: 19.2, droop: 3.4, lobes: 5 },
        { yBase: -20.5, yTip: -38.0, halfW: 15.6, droop: 2.9, lobes: 4 },
        { yBase: -31.0, yTip: -47.2, halfW: 11.8, droop: 2.3, lobes: 3 },
        { yBase: -40.8, yTip: -54.8, halfW: 7.4, droop: 1.7, lobes: 2 }
      ];

      const traceTier = (yBase: number, yTip: number, halfW: number, droop: number, lobes: number) => {
        ctx.beginPath();
        ctx.moveTo(0, yTip);
        ctx.quadraticCurveTo(halfW * 0.48, (yTip + yBase) * 0.52, halfW, yBase);
        for (let i = 0; i < lobes; i++) {
          const t0 = i / lobes;
          const t1 = (i + 1) / lobes;
          const x0 = halfW * (1 - 2 * t0);
          const x1 = halfW * (1 - 2 * t1);
          const xm = (x0 + x1) * 0.5;
          const midDip = yBase + droop * (1 - Math.abs(0.5 - (t0 + t1) * 0.5) * 0.65);
          ctx.quadraticCurveTo(xm, midDip + 1.1, x1, yBase - (i < lobes - 1 ? 0.6 : 0));
        }
        ctx.quadraticCurveTo(-halfW * 0.48, (yTip + yBase) * 0.52, 0, yTip);
        ctx.closePath();
      };

      pineTiers.forEach((tier, idx) => {
        ctx.save();
        ctx.translate(0, 1.35);
        traceTier(tier.yBase, tier.yTip + 1.0, tier.halfW * 0.99, tier.droop, tier.lobes);
        ctx.fillStyle = '#0e4731';
        ctx.fill();
        ctx.restore();

        const boughGrad = ctx.createLinearGradient(-tier.halfW, tier.yTip, tier.halfW, tier.yBase);
        boughGrad.addColorStop(0, idx >= 2 ? '#2aa360' : '#228e52');
        boughGrad.addColorStop(0.52, '#1a7546');
        boughGrad.addColorStop(1, '#125336');
        traceTier(tier.yBase, tier.yTip, tier.halfW, tier.droop, tier.lobes);
        ctx.fillStyle = boughGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(10, 44, 28, 0.55)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.fillStyle = idx >= 2 ? 'rgba(106, 224, 148, 0.36)' : 'rgba(72, 198, 122, 0.28)';
        ctx.beginPath();
        ctx.moveTo(0, tier.yTip + 0.6);
        ctx.quadraticCurveTo(-tier.halfW * 0.42, (tier.yTip + tier.yBase) * 0.52, -tier.halfW * 0.78, tier.yBase - 0.6);
        ctx.quadraticCurveTo(-tier.halfW * 0.25, tier.yBase + tier.droop * 0.35, -tier.halfW * 0.08, tier.yBase - 1.2);
        ctx.closePath();
        ctx.fill();
      });

      if (isLit) {
        const bulbPal = [
          { core: '#ff5252', glow: '255, 82, 82' },
          { core: '#ffd93d', glow: '255, 217, 61' },
          { core: '#2ecc71', glow: '46, 204, 113' },
          { core: '#48dbfb', glow: '72, 219, 251' },
          { core: '#ff9f43', glow: '255, 159, 67' }
        ];
        const strands = [
          { x0: -14.5, y0: -12.6, x1: 14.5, y1: -10.8, sag: 3.3, bulbs: 5 },
          { x0: -11.6, y0: -23.0, x1: 11.6, y1: -21.2, sag: 2.8, bulbs: 4 },
          { x0: -8.2, y0: -33.2, x1: 8.2, y1: -31.8, sag: 2.1, bulbs: 3 }
        ];
        strands.forEach((st, sIdx) => {
          const cy = (st.y0 + st.y1) * 0.5 + st.sag * 1.45;
          ctx.strokeStyle = 'rgba(14, 42, 28, 0.85)';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(st.x0, st.y0);
          ctx.quadraticCurveTo(0, cy, st.x1, st.y1);
          ctx.stroke();

          for (let i = 0; i < st.bulbs; i++) {
            const t = (i + 0.5) / st.bulbs;
            const omt = 1 - t;
            const bx = omt * omt * st.x0 + t * t * st.x1;
            const by = omt * omt * st.y0 + 2 * omt * t * cy + t * t * st.y1;
            const pal = bulbPal[(i + sIdx * 2) % bulbPal.length];
            const halo = ctx.createRadialGradient(bx, by + 0.6, 0.4, bx, by + 0.6, 5.8);
            halo.addColorStop(0, `rgba(${pal.glow}, 0.82)`);
            halo.addColorStop(0.55, `rgba(${pal.glow}, 0.28)`);
            halo.addColorStop(1, `rgba(${pal.glow}, 0)`);
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(bx, by + 0.6, 5.8, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = pal.core;
            ctx.beginPath();
            ctx.ellipse(bx, by + 0.9, 1.45, 1.85, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.beginPath();
            ctx.arc(bx - 0.35, by + 0.5, 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        // Glowing star topper
        const starHalo = ctx.createRadialGradient(0, -56.4, 0.6, 0, -56.4, 10.5);
        starHalo.addColorStop(0, 'rgba(255, 238, 145, 0.92)');
        starHalo.addColorStop(0.5, 'rgba(255, 204, 77, 0.36)');
        starHalo.addColorStop(1, 'rgba(255, 204, 77, 0)');
        ctx.fillStyle = starHalo;
        ctx.beginPath();
        ctx.arc(0, -56.4, 10.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(0, -56.4);
        ctx.fillStyle = '#ffe066';
        ctx.strokeStyle = '#d48806';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        for (let p = 0; p < 10; p++) {
          const ang = -Math.PI / 2 + (p * Math.PI) / 5;
          const rad = p % 2 === 0 ? 4.4 : 2.0;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (p === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      break;
    }

    case 'decorLamp': {
      drawParkBackdrop(ctx, '#181a3d', '#2d285c', true);

      // Exact in-game drawLampPost geometry (flared octagonal iron base, mid collar, crossbar, glass mullion, Victorian cap)
      ctx.save();
      ctx.translate(32, 53);
      ctx.scale(0.92, 0.92);

      const glowStrength = 0.92;

      // Warm golden ground pool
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

      // Flared octagonal cast-iron pedestal base
      ctx.fillStyle = '#2c343c';
      ctx.strokeStyle = '#181d22';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(0, 1.6, 7.2, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#39434d';
      ctx.beginPath();
      ctx.moveTo(-4.4, 1.0);
      ctx.lineTo(-2.3, -9.0);
      ctx.lineTo(2.3, -9.0);
      ctx.lineTo(4.4, 1.0);
      ctx.closePath();
      ctx.fill();

      // Slender iron post + highlight + decorative mid collar
      ctx.fillStyle = '#2d353e';
      ctx.fillRect(-1.8, -32.0, 3.6, 24.0);
      ctx.fillStyle = '#4e5b68';
      ctx.fillRect(-0.8, -32.0, 1.0, 24.0);

      ctx.fillStyle = '#3e4a56';
      ctx.beginPath();
      ctx.ellipse(0, -18.0, 3.2, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ornamental scroll crossbar beneath lantern
      ctx.strokeStyle = '#2c343c';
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
      glassGrad.addColorStop(0.55, '#ffe588');
      glassGrad.addColorStop(1, '#f3b647');
      ctx.fillStyle = glassGrad;
      ctx.strokeStyle = '#252c33';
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
      ctx.strokeStyle = 'rgba(37, 44, 51, 0.72)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -32.2);
      ctx.lineTo(0, -41.5);
      ctx.stroke();

      // Peaked Victorian lantern cap + finial spire
      ctx.fillStyle = '#242b32';
      ctx.beginPath();
      ctx.moveTo(-6.6, -41.4);
      ctx.lineTo(0, -46.8);
      ctx.lineTo(6.6, -41.4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -47.6, 1.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      break;
    }

    case 'decorFountain': {
      drawParkBackdrop(ctx, '#243c6b', '#3a6294', true);

      // Exact in-game drawWaterFountain geometry (3-tier sculpted limestone & marble centerpiece with 8 cascading arcs)
      ctx.save();
      ctx.translate(32, 46);
      ctx.scale(1.06, 1.06);

      // Grounded soft shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 5.5, 24, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted limestone base plinth
      const baseGrad = ctx.createLinearGradient(-21, 0, 21, 0);
      baseGrad.addColorStop(0, '#99a5b2');
      baseGrad.addColorStop(0.32, '#dce3ea');
      baseGrad.addColorStop(0.7, '#bfc8d2');
      baseGrad.addColorStop(1, '#7f8c99');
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
      ctx.strokeStyle = '#6c7a89';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Beveled bright marble outer rim
      ctx.fillStyle = '#eef3f7';
      ctx.strokeStyle = '#9aa7b4';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, -2.5, 19.5, 9.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Recessed inner basin wall
      ctx.fillStyle = '#7f8fa6';
      ctx.beginPath();
      ctx.ellipse(0, -2.2, 16.5, 7.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Layered turquoise-to-cerulean water pool
      const waterGrad = ctx.createRadialGradient(-3, -3.5, 2, 0, -2, 16);
      waterGrad.addColorStop(0, '#48dbfb');
      waterGrad.addColorStop(0.55, '#0984e3');
      waterGrad.addColorStop(1, '#0652dd');
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.ellipse(0, -1.6, 15.6, 7.0, 0, 0, Math.PI * 2);
      ctx.fill();

      // Two staggered concentric water ripples
      [0.24, 0.72].forEach(cycle => {
        const radX = 4.2 + cycle * 10.6;
        const radY = radX * 0.45;
        ctx.strokeStyle = `rgba(225, 248, 255, ${(1 - cycle) * 0.65})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, -1.6, radX, radY, 0, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Subtle sunlit shimmer highlight on basin water
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(-4.5, -2.5, 5.5, 2.1, -0.15, Math.PI * 1.05, Math.PI * 1.85);
      ctx.stroke();

      // Fluted center marble column
      const colGrad = ctx.createLinearGradient(-4.5, 0, 4.5, 0);
      colGrad.addColorStop(0, '#9aa7b4');
      colGrad.addColorStop(0.35, '#f5f8fa');
      colGrad.addColorStop(0.75, '#cfd8e0');
      colGrad.addColorStop(1, '#83919e');
      ctx.fillStyle = colGrad;
      ctx.beginPath();
      ctx.moveTo(-4.8, -1.5);
      ctx.lineTo(-3.6, -24.5);
      ctx.lineTo(3.6, -24.5);
      ctx.lineTo(4.8, -1.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7e8c99';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Decorative carved pedestal base ring
      ctx.fillStyle = '#e6edf2';
      ctx.beginPath();
      ctx.ellipse(0, -2.2, 6.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Mid-tier sculpted saucer bowl underside
      ctx.fillStyle = '#a5b2bf';
      ctx.beginPath();
      ctx.ellipse(0, -16.8, 10.8, 4.8, 0, 0, Math.PI);
      ctx.quadraticCurveTo(-5, -12.5, 0, -12.2);
      ctx.quadraticCurveTo(5, -12.5, 10.8, -16.8);
      ctx.closePath();
      ctx.fill();

      // Mid-tier saucer rim
      ctx.fillStyle = '#f1f5f8';
      ctx.strokeStyle = '#8b99a7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, -17.4, 11.4, 5.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mid-tier water pool
      const midWaterGrad = ctx.createRadialGradient(-2, -18, 1, 0, -17.4, 9.5);
      midWaterGrad.addColorStop(0, '#74f0ff');
      midWaterGrad.addColorStop(1, '#0984e3');
      ctx.fillStyle = midWaterGrad;
      ctx.beginPath();
      ctx.ellipse(0, -17.4, 9.2, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Upper tier neck
      ctx.fillStyle = colGrad;
      ctx.beginPath();
      ctx.moveTo(-2.8, -17.6);
      ctx.lineTo(-2.1, -28.5);
      ctx.lineTo(2.1, -28.5);
      ctx.lineTo(2.8, -17.6);
      ctx.closePath();
      ctx.fill();

      // Top small saucer & brass nozzle
      ctx.fillStyle = '#eef3f7';
      ctx.strokeStyle = '#8b99a7';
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
        { sx: -9.5, sy: -16.4, cx: -13.5, cy: -11.5, ex: -12.6, ey: -1.8, t: 0.35 },
        { sx: 9.5, sy: -16.4, cx: 13.5, cy: -11.5, ex: 12.6, ey: -1.8, t: 0.62 },
        { sx: -4.2, sy: -14.2, cx: -6.8, cy: -8.5, ex: -6.2, ey: 0.4, t: 0.78 },
        { sx: 4.2, sy: -14.2, cx: 6.8, cy: -8.5, ex: 6.2, ey: 0.4, t: 0.28 }
      ];
      lowerStreams.forEach(st => {
        ctx.strokeStyle = 'rgba(148, 226, 255, 0.82)';
        ctx.lineWidth = 1.65;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(st.sx, st.sy);
        ctx.quadraticCurveTo(st.cx, st.cy, st.ex, st.ey);
        ctx.stroke();

        const omt = 1 - st.t;
        const dx = omt * omt * st.sx + 2 * omt * st.t * st.cx + st.t * st.t * st.ex;
        const dy = omt * omt * st.sy + 2 * omt * st.t * st.cy + st.t * st.t * st.ey;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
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
      upperStreams.forEach(st => {
        ctx.strokeStyle = 'rgba(205, 244, 255, 0.88)';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(st.sx, st.sy);
        ctx.quadraticCurveTo(st.cx, st.cy, st.ex, st.ey);
        ctx.stroke();
      });

      // Bubbling top water plume + mist sparkles
      const jetHeight = 3.8;
      ctx.fillStyle = 'rgba(230, 250, 255, 0.92)';
      ctx.beginPath();
      ctx.ellipse(0, -32.2 - jetHeight * 0.5, 2.4, 2.2 + jetHeight * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      [
        { x: -3.2, y: -35.0 },
        { x: 3.0, y: -34.2 },
        { x: 0.4, y: -37.8 }
      ].forEach(sp => {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 1.05, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
      break;
    }

    case 'decorSlide': {
      drawParkBackdrop(ctx, '#243c6b', '#3d6394', true);
      drawGroundShadow(ctx, 32, 53, 22, 5.6);

      // Royal-blue tubular ladder & support frame matching drawDogSlide (#2980b9 / #3498db)
      const drawPipe = (x1: number, y1: number, x2: number, y2: number, w: number, col: string) => {
        ctx.strokeStyle = INK;
        ctx.lineWidth = w + 2.2;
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

      // Rear ladder rails & rungs
      drawPipe(11, 49, 21, 21, 2.6, '#2980b9');
      drawPipe(17, 51, 27, 23, 2.6, '#3498db');
      for (let i = 1; i <= 4; i++) {
        const t = i / 5;
        drawPipe(11 + 10 * t, 49 - 28 * t, 17 + 10 * t, 51 - 28 * t, 2.0, '#5dade2');
      }

      // Vertical tower support posts
      drawPipe(23, 49, 23, 21, 2.8, '#2471a3');
      drawPipe(29, 51, 29, 23, 2.8, '#3498db');

      // Top blue landing deck & safety handrails
      drawPipe(22, 21, 22, 13, 2.4, '#2471a3');
      drawPipe(22, 13, 28, 15, 2.4, '#2471a3');
      ctx.fillStyle = '#2980b9';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(20, 21);
      ctx.lineTo(31, 21);
      ctx.lineTo(33, 25);
      ctx.lineTo(22, 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sweeping glossy sunny-yellow slide chute (#ffe169 / #f6c90e)
      const chuteGrad = ctx.createLinearGradient(26, 22, 54, 49);
      chuteGrad.addColorStop(0, '#ffe169');
      chuteGrad.addColorStop(0.55, '#f6c90e');
      chuteGrad.addColorStop(1, '#e0a400');
      ctx.fillStyle = chuteGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(25, 23);
      ctx.quadraticCurveTo(37, 42, 54, 45);
      ctx.lineTo(50, 51);
      ctx.quadraticCurveTo(32, 47, 22, 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chute specular shine
      ctx.strokeStyle = 'rgba(255, 253, 224, 0.8)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(26, 25.5);
      ctx.quadraticCurveTo(36, 43, 50, 47);
      ctx.stroke();

      // Front blue handrail
      drawPipe(29, 23, 29, 15, 2.6, '#3498db');
      drawPipe(29, 15, 34, 17, 2.6, '#5dade2');
      drawSparkle(ctx, 50, 16, 4.4, '#ffeaa7');
      break;
    }

    case 'decorCampfire': {
      drawParkBackdrop(ctx, '#1b1636', '#332457', true);
      drawGroundShadow(ctx, 32, 51, 21, 7);

      // Warm campfire glow halo
      const halo = ctx.createRadialGradient(32, 37, 3, 32, 37, 26);
      halo.addColorStop(0, 'rgba(255, 212, 102, 0.72)');
      halo.addColorStop(0.55, 'rgba(255, 118, 56, 0.30)');
      halo.addColorStop(1, 'rgba(255, 92, 40, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(32, 37, 26, 0, Math.PI * 2);
      ctx.fill();

      // Rear stone ring
      const backStones = [
        { x: 18, y: 45, rx: 4.8, ry: 3.1, c: '#8d99ae' },
        { x: 26, y: 42, rx: 4.5, ry: 2.9, c: '#a0acb8' },
        { x: 37, y: 42, rx: 4.6, ry: 2.9, c: '#8d99ae' },
        { x: 45, y: 45, rx: 4.8, ry: 3.1, c: '#7a869a' }
      ];
      backStones.forEach(s => {
        ctx.fillStyle = s.c;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Crossed firewood logs
      ctx.save();
      ctx.translate(32, 45);
      [-0.36, 0.36].forEach((rot, idx) => {
        ctx.save();
        ctx.rotate(rot);
        ctx.fillStyle = idx === 0 ? '#7c4a24' : '#945a2e';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-13, -3.2, 26, 6.4, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d7a876';
        ctx.beginPath();
        ctx.ellipse(12.2, 0, 1.8, 2.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();

      // Layered crackling flames
      const outerFlame = ctx.createLinearGradient(32, 16, 32, 46);
      outerFlame.addColorStop(0, '#ff6b35');
      outerFlame.addColorStop(0.55, '#ff9f1c');
      outerFlame.addColorStop(1, '#e63946');
      ctx.fillStyle = outerFlame;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(21, 43);
      ctx.bezierCurveTo(17, 34, 24, 27, 26, 22);
      ctx.bezierCurveTo(28, 26, 30, 18, 33, 15);
      ctx.bezierCurveTo(37, 22, 39, 24, 41, 21);
      ctx.bezierCurveTo(45, 29, 46, 36, 43, 43);
      ctx.quadraticCurveTo(32, 47, 21, 43);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner bright yellow flame core
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.moveTo(26, 43);
      ctx.bezierCurveTo(24, 36, 29, 29, 32, 23);
      ctx.bezierCurveTo(36, 29, 40, 36, 38, 43);
      ctx.quadraticCurveTo(32, 45.5, 26, 43);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fffce0';
      ctx.beginPath();
      ctx.ellipse(32, 39, 3.6, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Front stone ring
      const frontStones = [
        { x: 16, y: 49, rx: 5.0, ry: 3.3, c: '#9aa6b8' },
        { x: 24, y: 52, rx: 5.2, ry: 3.4, c: '#b8c4d4' },
        { x: 33, y: 53, rx: 5.3, ry: 3.4, c: '#a4b0c2' },
        { x: 42, y: 51, rx: 5.0, ry: 3.3, c: '#8d99ae' },
        { x: 48, y: 48, rx: 4.5, ry: 3.0, c: '#7d8a9e' }
      ];
      frontStones.forEach(s => {
        ctx.fillStyle = s.c;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Floating glowing embers
      drawSparkle(ctx, 24, 15, 2.8, '#ffeaa7');
      drawSparkle(ctx, 41, 13, 3.2, '#ffb347');
      drawSparkle(ctx, 35, 9, 2.3, '#fff6cc');
      break;
    }

    case 'decorWindmill': {
      drawParkBackdrop(ctx, '#1e4268', '#4888b2', true);
      drawGroundShadow(ctx, 32, 54, 16, 5.2);

      // Stone base plinth
      ctx.fillStyle = '#8d99ae';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(32, 52, 13, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tapered cream-and-timber tower body
      const towerGrad = ctx.createLinearGradient(21, 0, 43, 0);
      towerGrad.addColorStop(0, '#d8ccb8');
      towerGrad.addColorStop(0.42, '#fff9ee');
      towerGrad.addColorStop(1, '#c3b39a');
      ctx.fillStyle = towerGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(22, 51);
      ctx.lineTo(25.5, 22);
      ctx.lineTo(38.5, 22);
      ctx.lineTo(42, 51);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Arched wooden doorway
      ctx.fillStyle = '#7c4a24';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(28.5, 51);
      ctx.lineTo(28.5, 42.5);
      ctx.arc(32, 42.5, 3.5, Math.PI, 0);
      ctx.lineTo(35.5, 51);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Conical terracotta shingle roof cap
      const roofGrad = ctx.createLinearGradient(23, 12, 41, 24);
      roofGrad.addColorStop(0, '#e17055');
      roofGrad.addColorStop(1, '#a93c28');
      ctx.fillStyle = roofGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(22.5, 23);
      ctx.quadraticCurveTo(32, 11, 41.5, 23);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 4 lattice windmill sails centered at hub (32, 23)
      ctx.save();
      ctx.translate(32, 23);
      ctx.rotate(-0.38);
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        // Sail cloth panel
        ctx.fillStyle = '#fff5db';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.rect(1, -18, 6.2, 13.5);
        ctx.fill();
        ctx.stroke();
        // Timber spar & lattice bars
        ctx.strokeStyle = '#6c3f1d';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -19.2);
        ctx.stroke();
        ctx.lineWidth = 0.9;
        [-14, -10, -6.5].forEach(ly => {
          ctx.beginPath();
          ctx.moveTo(0.8, ly);
          ctx.lineTo(7.1, ly);
          ctx.stroke();
        });
        ctx.restore();
      }
      // Hub cap
      ctx.fillStyle = '#f6c90e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Subtle breeze swirl
      ctx.strokeStyle = 'rgba(223, 249, 251, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(7, 15);
      ctx.quadraticCurveTo(15, 11, 21, 15);
      ctx.stroke();
      break;
    }

    case 'decorGazebo': {
      drawParkBackdrop(ctx, '#281d3d', '#4f3a6b', true);

      // Isometric projector matching the in-park 4-tile octagonal wooden Park Gazebo
      const originX = 32;
      const originY = 50.0;
      const sx = 19.4;
      const sy = 9.1;
      const zScale = 0.45;
      const pt = (u: number, v: number, z = 0) => ({
        x: originX + (u - v) * sx,
        y: originY + (u + v) * sy - z * zScale
      });
      const depthOf = (u: number, v: number) => u + v;
      const octVerts = (r: number) =>
        Array.from({ length: 8 }, (_, i) => {
          const a = (i + 0.5) * (Math.PI / 4);
          return { u: Math.cos(a) * r, v: Math.sin(a) * r };
        });

      const fillPoly = (
        pts: Array<{ x: number; y: number }>,
        fill: string | CanvasGradient,
        stroke?: string,
        lw = 0.9
      ) => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = lw;
          ctx.lineJoin = 'round';
          ctx.stroke();
        }
      };

      const drawShadedFace = (
        pts: Array<{ x: number; y: number }>,
        fill: string | CanvasGradient,
        midU: number,
        midV: number,
        stroke: string,
        lw = 0.85,
        maxShade = 0.24
      ) => {
        fillPoly(pts, fill);
        const len = Math.hypot(midU, midV) || 1;
        const sun = (-midU / len) * 0.72 + (-midV / len) * 0.69;
        if (sun > 0.05) {
          fillPoly(pts, `rgba(255, 245, 220, ${(sun * 0.16).toFixed(3)})`);
        } else if (sun < -0.05) {
          fillPoly(pts, `rgba(28, 12, 4, ${(-sun * maxShade).toFixed(3)})`);
        }
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.stroke();
      };

      const drawOctPrism = (
        rBot: number,
        rTop: number,
        z0: number,
        z1: number,
        sideFill: string,
        topFill: string,
        stroke: string,
        lw = 0.85
      ) => {
        const vb = octVerts(rBot);
        const vt = octVerts(rTop);
        const faces = Array.from({ length: 8 }, (_, i) => {
          const j = (i + 1) % 8;
          const midU = (vb[i].u + vb[j].u) * 0.5;
          const midV = (vb[i].v + vb[j].v) * 0.5;
          return { i, j, midU, midV, d: depthOf(midU, midV) };
        }).sort((a, b) => a.d - b.d);
        for (const f of faces) {
          drawShadedFace(
            [
              pt(vb[f.i].u, vb[f.i].v, z0),
              pt(vb[f.j].u, vb[f.j].v, z0),
              pt(vt[f.j].u, vt[f.j].v, z1),
              pt(vt[f.i].u, vt[f.i].v, z1)
            ],
            sideFill,
            f.midU,
            f.midV,
            stroke,
            lw
          );
        }
        fillPoly(vt.map(p => pt(p.u, p.v, z1)), topFill, stroke, lw);
      };

      const drawIsoBox = (
        u0: number,
        u1: number,
        v0: number,
        v1: number,
        z0: number,
        z1: number,
        sideFill: string,
        topFill: string,
        stroke: string,
        lw = 0.75
      ) => {
        // Right (+u) & front (+v) faces are visible in standard isometric view
        drawShadedFace(
          [pt(u1, v0, z0), pt(u1, v1, z0), pt(u1, v1, z1), pt(u1, v0, z1)],
          sideFill,
          1,
          0,
          stroke,
          lw
        );
        drawShadedFace(
          [pt(u0, v1, z0), pt(u1, v1, z0), pt(u1, v1, z1), pt(u0, v1, z1)],
          sideFill,
          0,
          1,
          stroke,
          lw
        );
        fillPoly([pt(u0, v0, z1), pt(u1, v0, z1), pt(u1, v1, z1), pt(u0, v1, z1)], topFill, stroke, lw);
      };

      // 1. Ground shadow & warm golden lawn glow
      fillPoly(
        octVerts(0.88).map(p => pt(p.u + 0.03, p.v + 0.04, -1)),
        'rgba(18, 10, 6, 0.36)'
      );
      const warmHalo = ctx.createRadialGradient(32, 39, 3, 32, 39, 24);
      warmHalo.addColorStop(0, 'rgba(255, 224, 130, 0.48)');
      warmHalo.addColorStop(0.6, 'rgba(255, 192, 92, 0.16)');
      warmHalo.addColorStop(1, 'rgba(255, 224, 130, 0)');
      ctx.fillStyle = warmHalo;
      ctx.beginPath();
      ctx.arc(32, 39, 24, 0, Math.PI * 2);
      ctx.fill();

      // 2. Sandstone curb, raised honey-cedar octagonal deck & carved front entry steps
      drawOctPrism(0.80, 0.78, 0, 4.4, '#9a9083', '#b8ae9e', '#4c443c', 0.85);
      const zDeck = 9.6;
      drawOctPrism(0.75, 0.75, 4.4, zDeck, '#8c5222', '#cf8f4e', '#4a270e', 0.85);

      // Two-tier carved cedar entry steps on the front (+v) archway side
      drawIsoBox(-0.30, 0.30, 0.72, 0.90, 0, 3.4, '#8b5324', '#cf9050', '#4a270e', 0.75);
      drawIsoBox(-0.27, 0.27, 0.66, 0.81, 3.4, 6.8, '#9a5d29', '#dda15e', '#4a270e', 0.75);

      // 3. Depth-sorted turned cedar columns & carved balustrade railings
      const postRing = octVerts(0.67);
      const zEave = 43.0;
      const zRailTop = 21.8;
      const zRailBot = 12.0;

      const drawPost = (u: number, v: number) => {
        const hw = 0.062;
        drawIsoBox(u - hw * 1.3, u + hw * 1.3, v - hw * 1.3, v + hw * 1.3, zDeck, zDeck + 3.2, '#7f481d', '#b87639', '#45240d', 0.6);
        drawIsoBox(u - hw, u + hw, v - hw, v + hw, zDeck + 3.2, zEave - 2.4, '#b26e32', '#d89b5a', '#4b280e', 0.65);
        drawIsoBox(u - hw * 1.4, u + hw * 1.4, v - hw * 1.4, v + hw * 1.4, zEave - 2.4, zEave + 0.4, '#d99c5a', '#efc084', '#4b280e', 0.6);
      };

      const drawBay = (i: number) => {
        const j = (i + 1) % 8;
        const a = postRing[i];
        const b = postRing[j];
        if (i !== 1) {
          // Bottom sill rail
          const b0 = pt(a.u, a.v, zRailBot);
          const b1 = pt(b.u, b.v, zRailBot);
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#4b280e';
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.moveTo(b0.x, b0.y);
          ctx.lineTo(b1.x, b1.y);
          ctx.stroke();
          ctx.strokeStyle = '#9c5c26';
          ctx.lineWidth = 1.0;
          ctx.stroke();

          // Carved wooden spindles
          for (let s = 1; s <= 4; s++) {
            const f = s / 5;
            const su = a.u + (b.u - a.u) * f;
            const sv = a.v + (b.v - a.v) * f;
            const sp0 = pt(su, sv, zRailBot);
            const sp1 = pt(su, sv, zRailTop);
            ctx.strokeStyle = '#5a3113';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(sp0.x, sp0.y);
            ctx.lineTo(sp1.x, sp1.y);
            ctx.stroke();
            ctx.strokeStyle = '#d89a56';
            ctx.lineWidth = 0.65;
            ctx.stroke();
          }

          // Top honey-oak handrail
          const t0 = pt(a.u, a.v, zRailTop);
          const t1 = pt(b.u, b.v, zRailTop);
          ctx.strokeStyle = '#4b280e';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(t0.x, t0.y);
          ctx.lineTo(t1.x, t1.y);
          ctx.stroke();
          ctx.strokeStyle = '#e5ad6b';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      };

      const backItems: Array<{ d: number; draw: () => void }> = [];
      const frontItems: Array<{ d: number; draw: () => void }> = [];
      for (let i = 0; i < 8; i++) {
        const p = postRing[i];
        const pd = depthOf(p.u, p.v);
        (pd < 0 ? backItems : frontItems).push({ d: pd, draw: () => drawPost(p.u, p.v) });
        const j = (i + 1) % 8;
        const bd = depthOf((p.u + postRing[j].u) * 0.5, (p.v + postRing[j].v) * 0.5);
        (bd < 0 ? backItems : frontItems).push({ d: bd - 0.01, draw: () => drawBay(i) });
      }
      backItems.sort((a, b) => a.d - b.d).forEach(m => m.draw());

      // 4. Cozy interior bench, turned pedestal table & glowing centerpiece brass lantern
      drawIsoBox(-0.31, 0.31, -0.51, -0.34, zDeck, zDeck + 5.8, '#8d5122', '#c98847', '#4c290f', 0.65);
      const tBot = pt(0, 0, zDeck);
      const tTop = pt(0, 0, zDeck + 8.8);
      ctx.strokeStyle = '#4c290f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tBot.x, tBot.y);
      ctx.lineTo(tTop.x, tTop.y);
      ctx.stroke();
      fillPoly(octVerts(0.24).map(p => pt(p.u, p.v, zDeck + 8.8)), '#d59350', '#4d2a10', 0.7);

      const lantern = pt(0, 0, zDeck + 12.2);
      const lGlow = ctx.createRadialGradient(lantern.x, lantern.y, 0.8, lantern.x, lantern.y, 8.5);
      lGlow.addColorStop(0, 'rgba(255, 242, 170, 0.88)');
      lGlow.addColorStop(0.6, 'rgba(255, 200, 96, 0.32)');
      lGlow.addColorStop(1, 'rgba(255, 200, 96, 0)');
      ctx.fillStyle = lGlow;
      ctx.beginPath();
      ctx.arc(lantern.x, lantern.y, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5bd';
      ctx.strokeStyle = '#5a3412';
      ctx.lineWidth = 0.7;
      ctx.fillRect(lantern.x - 1.5, lantern.y - 2.0, 3.0, 3.4);
      ctx.strokeRect(lantern.x - 1.5, lantern.y - 2.0, 3.0, 3.4);

      frontItems.sort((a, b) => a.d - b.d).forEach(m => m.draw());

      // 5. Lower sweeping faceted redwood/cedar shingle pagoda roof
      const zLowerEave = zEave - 0.5;
      const zLowerTop = 62.5;
      const lowerOuter = octVerts(0.89);
      const lowerInner = octVerts(0.36);

      fillPoly(octVerts(0.88).map(p => pt(p.u, p.v, zLowerEave - 1.2)), '#5e3214', '#3f1f0a', 0.8);

      const lowerFaces = Array.from({ length: 8 }, (_, i) => {
        const j = (i + 1) % 8;
        const midU = (lowerOuter[i].u + lowerOuter[j].u) * 0.5;
        const midV = (lowerOuter[i].v + lowerOuter[j].v) * 0.5;
        return { i, j, midU, midV, d: depthOf(midU, midV) };
      }).sort((a, b) => a.d - b.d);

      for (const f of lowerFaces) {
        const p0 = pt(lowerOuter[f.i].u, lowerOuter[f.i].v, zLowerEave);
        const p1 = pt(lowerOuter[f.j].u, lowerOuter[f.j].v, zLowerEave);
        const p2 = pt(lowerInner[f.j].u, lowerInner[f.j].v, zLowerTop);
        const p3 = pt(lowerInner[f.i].u, lowerInner[f.i].v, zLowerTop);
        const fg = ctx.createLinearGradient((p3.x + p2.x) * 0.5, (p3.y + p2.y) * 0.5, (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5);
        fg.addColorStop(0, '#c6652f');
        fg.addColorStop(0.55, '#9d471d');
        fg.addColorStop(1, '#753111');
        drawShadedFace([p0, p1, p2, p3], fg, f.midU, f.midV, '#4a1f0b', 0.85, 0.28);

        // Honey-oak eave trim lip
        ctx.strokeStyle = '#ecc082';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }

      // 5b. Unobstructed draped fairy-light garlands along front/side outer eaves
      for (const f of lowerFaces) {
        if (f.d < -0.14) continue;
        const a = lowerOuter[f.i];
        const b = lowerOuter[f.j];
        const e0 = pt(a.u, a.v, zLowerEave - 0.5);
        const e1 = pt(b.u, b.v, zLowerEave - 0.5);
        const midDrop = pt(f.midU, f.midV, zLowerEave - 7.5);
        ctx.strokeStyle = 'rgba(62, 32, 14, 0.88)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(e0.x, e0.y);
        ctx.quadraticCurveTo(midDrop.x, midDrop.y, e1.x, e1.y);
        ctx.stroke();

        for (let bIdx = 1; bIdx <= 3; bIdx++) {
          const bf = bIdx / 4;
          const bu = a.u + (b.u - a.u) * bf;
          const bv = a.v + (b.v - a.v) * bf;
          const sag = Math.sin(bf * Math.PI) * 4.4;
          const bp = pt(bu, bv, zLowerEave - 1.1 - sag);
          ctx.fillStyle = 'rgba(255, 208, 88, 0.45)';
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fffbe0';
          ctx.strokeStyle = 'rgba(176, 108, 22, 0.78)';
          ctx.lineWidth = 0.45;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, 1.0, 0, Math.PI * 2);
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
        return { i, j, midU, midV, d: depthOf(midU, midV) };
      }).sort((a, b) => a.d - b.d);

      for (const f of cupolaFaces) {
        drawShadedFace(
          [
            pt(cupolaVerts[f.i].u, cupolaVerts[f.i].v, zCupolaBot),
            pt(cupolaVerts[f.j].u, cupolaVerts[f.j].v, zCupolaBot),
            pt(cupolaVerts[f.j].u, cupolaVerts[f.j].v, zCupolaTop),
            pt(cupolaVerts[f.i].u, cupolaVerts[f.i].v, zCupolaTop)
          ],
          '#ffe79e',
          f.midU,
          f.midV,
          '#572d11',
          0.8,
          0.16
        );
      }

      // 7. Upper peaked octagonal cedar cupola pagoda cap
      const upperEave = octVerts(0.43);
      const apex = pt(0, 0, 84.5);
      const upperFaces = Array.from({ length: 8 }, (_, i) => {
        const j = (i + 1) % 8;
        const midU = (upperEave[i].u + upperEave[j].u) * 0.5;
        const midV = (upperEave[i].v + upperEave[j].v) * 0.5;
        return { i, j, midU, midV, d: depthOf(midU, midV) };
      }).sort((a, b) => a.d - b.d);

      for (const f of upperFaces) {
        const p0 = pt(upperEave[f.i].u, upperEave[f.i].v, zCupolaTop - 0.8);
        const p1 = pt(upperEave[f.j].u, upperEave[f.j].v, zCupolaTop - 0.8);
        const cg = ctx.createLinearGradient(apex.x, apex.y, (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5);
        cg.addColorStop(0, '#d8763b');
        cg.addColorStop(1, '#7c3415');
        drawShadedFace([p0, p1, apex], cg, f.midU, f.midV, '#4a1f0b', 0.8, 0.26);

        ctx.strokeStyle = '#f0c487';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }

      // 8. Sculpted golden brass finial & spire
      const finialBase = pt(0, 0, 85.2);
      const finialTip = pt(0, 0, 94.0);
      ctx.strokeStyle = '#9c6c14';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(finialBase.x, finialBase.y);
      ctx.lineTo(finialTip.x, finialTip.y);
      ctx.stroke();

      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#8f6010';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(finialBase.x, finialBase.y - 0.8, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(finialTip.x, finialTip.y, 1.0, 0, Math.PI * 2);
      ctx.fill();

      drawSparkle(ctx, 51, 12, 3.6, '#ffeaa7');
      break;
    }

    case 'decorGoldenHydrant': {
      drawParkBackdrop(ctx, '#29224d', '#4c3875', true);

      // Prestige golden aura
      const aura = ctx.createRadialGradient(32, 30, 4, 32, 30, 26);
      aura.addColorStop(0, 'rgba(255, 234, 167, 0.55)');
      aura.addColorStop(1, 'rgba(255, 234, 167, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(32, 30, 26, 0, Math.PI * 2);
      ctx.fill();

      drawGroundShadow(ctx, 32, 54, 19, 5.4);

      // Dual-stepped ivory marble monument plinth with gold trim
      ctx.fillStyle = '#aebbc7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(32, 52, 17.5, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f5f8fc';
      ctx.beginPath();
      ctx.ellipse(32, 49.4, 15.6, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#e2b128';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(32, 48.8, 13.2, 4.2, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 24k Gold Hydrant on plinth
      ctx.save();
      ctx.translate(32, 46.5);
      drawHydrantShape(ctx, true, 1.04);
      ctx.restore();

      drawSparkle(ctx, 16, 18, 5.0, '#fff9d6');
      drawSparkle(ctx, 49, 22, 4.5, '#ffeaa7');
      drawSparkle(ctx, 36, 9, 3.8, '#ffffff');
      break;
    }

    case 'decorDoghouseManor': {
      drawParkBackdrop(ctx, '#241e4a', '#463170', true);
      const aura = ctx.createRadialGradient(32, 28, 5, 32, 28, 28);
      aura.addColorStop(0, 'rgba(255, 224, 140, 0.38)');
      aura.addColorStop(1, 'rgba(255, 224, 140, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, 64, 64);

      drawGroundShadow(ctx, 32, 53, 24, 5.8);

      // Side wings (storybook cream walls & burgundy wing roofs)
      ctx.fillStyle = '#f3e5c8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillRect(10, 31, 44, 21);
      ctx.strokeRect(10, 31, 44, 21);

      // Side wing roofs
      const roofGrad = ctx.createLinearGradient(0, 10, 0, 34);
      roofGrad.addColorStop(0, '#c0392b');
      roofGrad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = roofGrad;
      ctx.beginPath();
      ctx.moveTo(6, 33);
      ctx.lineTo(15, 23);
      ctx.lineTo(49, 23);
      ctx.lineTo(58, 33);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Central grand manor tower & pitched gable roof
      ctx.fillStyle = '#fff5e0';
      ctx.fillRect(20, 24, 24, 28);
      ctx.strokeRect(20, 24, 24, 28);

      ctx.fillStyle = roofGrad;
      ctx.beginPath();
      ctx.moveTo(16, 26);
      ctx.lineTo(32, 10);
      ctx.lineTo(48, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gold gable trim & finial
      ctx.strokeStyle = '#ffd32a';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(18, 25.5);
      ctx.lineTo(32, 12);
      ctx.lineTo(46, 25.5);
      ctx.stroke();
      ctx.fillStyle = '#ffeaa7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(32, 9.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Warm glowing arched doorway
      const doorGrad = ctx.createRadialGradient(32, 44, 2, 32, 44, 11);
      doorGrad.addColorStop(0, '#ffeaa7');
      doorGrad.addColorStop(0.6, '#d68910');
      doorGrad.addColorStop(1, '#5d341a');
      ctx.fillStyle = doorGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(26, 52);
      ctx.lineTo(26, 40);
      ctx.arc(32, 40, 6, Math.PI, 0, false);
      ctx.lineTo(38, 52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wing windows & golden crest medallion above door
      ctx.fillStyle = '#ffeaa7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.fillRect(13, 37, 5, 6);
      ctx.strokeRect(13, 37, 5, 6);
      ctx.fillRect(46, 37, 5, 6);
      ctx.strokeRect(46, 37, 5, 6);

      ctx.fillStyle = '#ffd32a';
      ctx.beginPath();
      ctx.arc(32, 22, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawSparkle(ctx, 12, 15, 4.4, '#ffeaa7');
      drawSparkle(ctx, 52, 16, 4.2, '#ffeaa7');
      break;
    }

    case 'decorExpansion': {
      drawParkBackdrop(ctx, '#1e3559', '#315778', false);

      // Expanded isometric 8x8 park diamond
      ctx.save();
      ctx.translate(32, 34);

      // Outer expanded lawn border glow
      const outerGrad = ctx.createLinearGradient(0, -18, 0, 18);
      outerGrad.addColorStop(0, '#6ce87f');
      outerGrad.addColorStop(1, '#2fa852');
      ctx.fillStyle = outerGrad;
      ctx.strokeStyle = '#ffeaa7';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(26, 0);
      ctx.lineTo(0, 18);
      ctx.lineTo(-26, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner grid lines
      ctx.strokeStyle = 'rgba(38, 23, 56, 0.28)';
      ctx.lineWidth = 1.0;
      for (let i = -2; i <= 2; i++) {
        const f = i / 3;
        ctx.beginPath();
        ctx.moveTo(-26 * (1 - Math.abs(f)), f * 18);
        ctx.lineTo(26 * (1 - Math.abs(f)), f * 18);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-13, -9);
      ctx.lineTo(13, 9);
      ctx.moveTo(13, -9);
      ctx.lineTo(-13, 9);
      ctx.stroke();

      // Golden expansion corner arrows
      ctx.strokeStyle = '#ffeaa7';
      ctx.fillStyle = '#ffeaa7';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      [
        [0, -24, 0, -20],
        [0, 24, 0, 20],
        [-29, 0, -26, 0],
        [29, 0, 26, 0]
      ].forEach(([tx, ty, bx, by]) => {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      });

      ctx.restore();
      drawSparkle(ctx, 13, 14, 4.4, '#ffeaa7');
      drawSparkle(ctx, 52, 15, 4.0, '#ffeaa7');
      break;
    }

    case 'tileCobble':
    case 'tileSand':
    case 'tileClover':
    case 'tileMoss':
    case 'tileWater':
    case 'tileGrass': {
      const tileStyle =
        id === 'tileCobble'
          ? 'cobble'
          : id === 'tileSand'
            ? 'sand'
            : id === 'tileClover'
              ? 'clover'
              : id === 'tileMoss'
                ? 'moss'
                : id === 'tileWater'
                  ? 'water'
                  : 'grass';
      drawParkBackdrop(ctx, '#1b2c4e', '#2d4973', false);

      // Exact 2x2 isometric mini-patch matching drawIsometricTile & park earth rim
      const originX = 32;
      const originY = 15.5;
      const halfW = 13.8;
      const halfH = 7.6;
      const toScreen = (gx: number, gy: number) => ({
        x: originX + (gx - gy) * halfW,
        y: originY + (gx + gy) * halfH
      });

      const leftCorner = toScreen(0, 2);
      const bottomCorner = toScreen(2, 2);
      const rightCorner = toScreen(2, 0);
      const depth = 5.4;
      const subDepth = 2.2;

      // Grounded shadow beneath mini-island
      ctx.fillStyle = 'rgba(10, 14, 28, 0.36)';
      ctx.beginPath();
      ctx.ellipse(32, bottomCorner.y + depth + 1.5, 24, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3D park earth cliff & bedrock trim on front-left & front-right edges
      const cliffEdges = [
        { a: leftCorner, b: bottomCorner, shade: '#8d603c', rim: '#5b3b23' },
        { a: bottomCorner, b: rightCorner, shade: '#6f482b', rim: '#462b18' }
      ];
      cliffEdges.forEach(edge => {
        ctx.beginPath();
        ctx.moveTo(edge.a.x, edge.a.y);
        ctx.lineTo(edge.b.x, edge.b.y);
        ctx.lineTo(edge.b.x, edge.b.y + depth);
        ctx.lineTo(edge.a.x, edge.a.y + depth);
        ctx.closePath();
        ctx.fillStyle = edge.shade;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(edge.a.x, edge.a.y + depth);
        ctx.lineTo(edge.b.x, edge.b.y + depth);
        ctx.lineTo(edge.b.x, edge.b.y + depth + subDepth);
        ctx.lineTo(edge.a.x, edge.a.y + depth + subDepth);
        ctx.closePath();
        ctx.fillStyle = edge.rim;
        ctx.fill();
      });

      const drawIsoQuad = (
        gx: number,
        gy: number,
        u0: number,
        v0: number,
        u1: number,
        v1: number,
        fill: string,
        stroke?: string
      ) => {
        const p0 = toScreen(gx + u0, gy + v0);
        const p1 = toScreen(gx + u1, gy + v0);
        const p2 = toScreen(gx + u1, gy + v1);
        const p3 = toScreen(gx + u0, gy + v1);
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
          ctx.lineWidth = 0.65;
          ctx.stroke();
        }
      };

      const tileScale = 0.64;

      for (let gx = 0; gx < 2; gx++) {
        for (let gy = 0; gy < 2; gy++) {
          const top = toScreen(gx, gy);
          const right = toScreen(gx + 1, gy);
          const bottom = toScreen(gx + 1, gy + 1);
          const left = toScreen(gx, gy + 1);
          const isChecker = (gx + gy) % 2 === 0;
          const seed = ((gx * 37 + gy * 17) % 11) / 11;

          const traceTile = () => {
            ctx.beginPath();
            ctx.moveTo(top.x, top.y);
            ctx.lineTo(right.x, right.y);
            ctx.lineTo(bottom.x, bottom.y);
            ctx.lineTo(left.x, left.y);
            ctx.closePath();
          };

          traceTile();

          if (tileStyle === 'grass') {
            ctx.fillStyle = isChecker ? '#4cd137' : '#44bd32';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 0.85;
            ctx.stroke();

            // Subtle crisp park grass blade tufts
            const tuft = toScreen(gx + (isChecker ? 0.42 : 0.56), gy + (isChecker ? 0.54 : 0.46));
            ctx.strokeStyle = isChecker ? '#2f9e2b' : '#6be854';
            ctx.lineWidth = 1.0;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(tuft.x, tuft.y);
            ctx.lineTo(tuft.x - 1.6, tuft.y - 2.6);
            ctx.moveTo(tuft.x, tuft.y);
            ctx.lineTo(tuft.x + 0.3, tuft.y - 3.2);
            ctx.moveTo(tuft.x, tuft.y);
            ctx.lineTo(tuft.x + 1.8, tuft.y - 2.3);
            ctx.stroke();
          } else if (tileStyle === 'cobble') {
            ctx.fillStyle = isChecker ? '#756f66' : '#6c665d';
            ctx.fill();
            ctx.save();
            ctx.clip();

            const stonePalette = ['#c5bcb0', '#b2aaa0', '#cbc0ae', '#a49f96', '#b9afa2', '#9d978e'];
            const stones = isChecker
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
              drawIsoQuad(gx, gy, u0, v0, u1, v1, col, 'rgba(255, 250, 240, 0.24)');
            });

            ctx.restore();
            traceTile();
            ctx.strokeStyle = 'rgba(42, 38, 34, 0.30)';
            ctx.lineWidth = 0.85;
            ctx.stroke();
          } else if (tileStyle === 'sand') {
            ctx.fillStyle = isChecker ? '#e8c785' : '#e0bc75';
            ctx.fill();
            ctx.save();
            ctx.clip();

            ctx.strokeStyle = 'rgba(181, 136, 68, 0.42)';
            ctx.lineWidth = 1.05;
            ctx.lineCap = 'round';
            for (let r = 0; r < 2; r++) {
              const vBase = 0.28 + r * 0.42 + (seed - 0.5) * 0.08;
              const pStart = toScreen(gx + 0.14, gy + vBase);
              const pCtrl = toScreen(gx + 0.52, gy + vBase - 0.12);
              const pEnd = toScreen(gx + 0.86, gy + vBase + 0.04);
              ctx.beginPath();
              ctx.moveTo(pStart.x, pStart.y);
              ctx.quadraticCurveTo(pCtrl.x, pCtrl.y, pEnd.x, pEnd.y);
              ctx.stroke();
            }

            const pebbles = [
              { u: 0.24 + seed * 0.12, v: 0.32, r: 1.9, c: '#c49f66' },
              { u: 0.72 - seed * 0.1, v: 0.28 + seed * 0.15, r: 1.5, c: '#f7e5be' },
              { u: 0.55, v: 0.74 - seed * 0.1, r: 2.0, c: '#b89056' }
            ];
            pebbles.forEach(pb => {
              const pt = toScreen(gx + pb.u, gy + pb.v);
              ctx.fillStyle = pb.c;
              ctx.beginPath();
              ctx.ellipse(pt.x, pt.y, pb.r * tileScale, pb.r * 0.58 * tileScale, 0, 0, Math.PI * 2);
              ctx.fill();
            });

            ctx.restore();
            traceTile();
            ctx.strokeStyle = 'rgba(255, 245, 215, 0.24)';
            ctx.lineWidth = 0.85;
            ctx.stroke();
          } else if (tileStyle === 'moss') {
            // Soft velvety Woodland Moss with organic fading grass tones
            const gradFrom = isChecker ? top : left;
            const gradTo = isChecker ? bottom : right;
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

            const lightPt = toScreen(gx + (isChecker ? 0.26 : 0.36), gy + (isChecker ? 0.26 : 0.22));
            const lightWash = ctx.createRadialGradient(lightPt.x, lightPt.y, 0, lightPt.x, lightPt.y, 11.5);
            lightWash.addColorStop(0, 'rgba(164, 206, 108, 0.42)');
            lightWash.addColorStop(0.58, 'rgba(136, 180, 86, 0.16)');
            lightWash.addColorStop(1, 'rgba(136, 180, 86, 0)');
            ctx.fillStyle = lightWash;
            ctx.fillRect(lightPt.x - 12, lightPt.y - 12, 24, 24);

            const shadePt = toScreen(gx + (isChecker ? 0.72 : 0.64), gy + (isChecker ? 0.70 : 0.76));
            const shadeWash = ctx.createRadialGradient(shadePt.x, shadePt.y, 0, shadePt.x, shadePt.y, 10.5);
            shadeWash.addColorStop(0, 'rgba(38, 66, 24, 0.36)');
            shadeWash.addColorStop(0.6, 'rgba(38, 66, 24, 0.12)');
            shadeWash.addColorStop(1, 'rgba(38, 66, 24, 0)');
            ctx.fillStyle = shadeWash;
            ctx.fillRect(shadePt.x - 11, shadePt.y - 11, 22, 22);

            const wisps = [
              { u: 0.32, v: 0.42, lit: true },
              { u: 0.64, v: 0.56, lit: false }
            ];
            ctx.lineWidth = 0.9;
            ctx.lineCap = 'round';
            wisps.forEach(w => {
              const pt = toScreen(gx + w.u, gy + w.v);
              ctx.strokeStyle = w.lit ? 'rgba(174, 214, 118, 0.65)' : 'rgba(42, 72, 26, 0.50)';
              ctx.beginPath();
              ctx.moveTo(pt.x, pt.y);
              ctx.lineTo(pt.x - 1.3, pt.y - 1.9);
              ctx.moveTo(pt.x, pt.y);
              ctx.lineTo(pt.x + 0.15, pt.y - 2.3);
              ctx.moveTo(pt.x, pt.y);
              ctx.lineTo(pt.x + 1.3, pt.y - 1.8);
              ctx.stroke();
            });

            ctx.restore();
            traceTile();
            ctx.strokeStyle = 'rgba(176, 212, 122, 0.12)';
            ctx.lineWidth = 0.85;
            ctx.stroke();
          } else if (tileStyle === 'clover') {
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
              const jitterU = (((gx * 7 + gy * 13 + idx * 5) % 9) - 4) * 0.02;
              const jitterV = (((gx * 11 + gy * 3 + idx * 7) % 9) - 4) * 0.02;
              const pt = toScreen(gx + cl.u + jitterU, gy + cl.v + jitterV);
              const r = 2.5 * tileScale;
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
              const pt = toScreen(gx + bl.u, gy + bl.v);
              ctx.fillStyle = bl.c;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, 1.85 * tileScale, 0, Math.PI * 2);
              ctx.fill();
            });

            ctx.restore();
            traceTile();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
            ctx.lineWidth = 0.85;
            ctx.stroke();
          } else if (tileStyle === 'water') {
            // Rendered as one unified seamless 2x2 pond immediately below
          }
        }
      }
      if (tileStyle === 'water') {
        const pTop = toScreen(0, 0);
        const pRight = toScreen(2, 0);
        const pBot = toScreen(2, 2);
        const pLeft = toScreen(0, 2);

        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pRight.x, pRight.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.lineTo(pLeft.x, pLeft.y);
        ctx.closePath();

        const wGrad = ctx.createLinearGradient(pTop.x, pTop.y, pBot.x, pBot.y);
        wGrad.addColorStop(0, '#3bc6f0');
        wGrad.addColorStop(0.55, '#1e9ad1');
        wGrad.addColorStop(1, '#1372ab');
        ctx.fillStyle = wGrad;
        ctx.fill();

        ctx.save();
        ctx.clip();

        // Soft underwater sunlit caustic shimmer patches flowing across the unified pond
        [
          { u: 0.72, v: 0.68, r: 14 },
          { u: 1.34, v: 1.26, r: 12 }
        ].forEach(c => {
          const pt = toScreen(c.u, c.v);
          const caust = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, c.r);
          caust.addColorStop(0, 'rgba(182, 246, 255, 0.42)');
          caust.addColorStop(1, 'rgba(182, 246, 255, 0)');
          ctx.fillStyle = caust;
          ctx.fillRect(pt.x - c.r, pt.y - c.r, c.r * 2, c.r * 2);
        });

        // Continuous shimmering water waves flowing smoothly across the whole pond
        ctx.strokeStyle = 'rgba(224, 249, 255, 0.62)';
        ctx.lineWidth = 1.15;
        ctx.lineCap = 'round';
        [0.45, 0.96, 1.48].forEach((vBase, idx) => {
          const wStart = toScreen(0.18, vBase);
          const wCtrl1 = toScreen(0.76, vBase - 0.14 + (idx % 2) * 0.06);
          const wMid = toScreen(1.08, vBase + 0.04);
          const wCtrl2 = toScreen(1.48, vBase - 0.10);
          const wEnd = toScreen(1.84, vBase + 0.02);
          ctx.beginPath();
          ctx.moveTo(wStart.x, wStart.y);
          ctx.quadraticCurveTo(wCtrl1.x, wCtrl1.y, wMid.x, wMid.y);
          ctx.quadraticCurveTo(wCtrl2.x, wCtrl2.y, wEnd.x, wEnd.y);
          ctx.stroke();
        });

        // Soft inner shoreline foam along the outer pond border only
        ctx.strokeStyle = 'rgba(216, 248, 255, 0.56)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pRight.x, pRight.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.lineTo(pLeft.x, pLeft.y);
        ctx.closePath();
        ctx.stroke();

        ctx.restore();

        // Crisp recessed outer shoreline rim
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pRight.x, pRight.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.lineTo(pLeft.x, pLeft.y);
        ctx.closePath();
        ctx.strokeStyle = 'rgba(130, 108, 76, 0.62)';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        drawSparkle(ctx, 21, 24, 3.8, '#ffffff', 0.95);
        drawSparkle(ctx, 43, 30, 3.2, '#dff9fb', 0.9);
      }
      break;
    }
    case 'decorPrestige': {
      drawParkBackdrop(ctx, '#1b1440', '#382a6e', true);
      drawGroundShadow(ctx, 32, 52, 16, 4.5);

      // Warm golden radial aura behind crest
      const aura = ctx.createRadialGradient(32, 28, 3, 32, 28, 25);
      aura.addColorStop(0, 'rgba(255, 234, 167, 0.55)');
      aura.addColorStop(0.55, 'rgba(253, 203, 110, 0.18)');
      aura.addColorStop(1, 'rgba(253, 203, 110, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(32, 28, 25, 0, Math.PI * 2);
      ctx.fill();

      // Royal crest shield base
      const shieldGrad = ctx.createLinearGradient(16, 12, 48, 48);
      shieldGrad.addColorStop(0, '#ffeaa7');
      shieldGrad.addColorStop(0.45, '#fdcb6e');
      shieldGrad.addColorStop(1, '#c78a16');
      ctx.fillStyle = shieldGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(32, 9);
      ctx.lineTo(48, 16);
      ctx.lineTo(46, 33);
      ctx.quadraticCurveTo(44, 44, 32, 50);
      ctx.quadraticCurveTo(20, 44, 18, 33);
      ctx.lineTo(16, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner deep indigo enamel
      const innerGrad = ctx.createLinearGradient(20, 15, 44, 44);
      innerGrad.addColorStop(0, '#30235f');
      innerGrad.addColorStop(1, '#1a1238');
      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.moveTo(32, 13.5);
      ctx.lineTo(43.8, 18.8);
      ctx.lineTo(42.2, 32);
      ctx.quadraticCurveTo(40.8, 40.5, 32, 45.2);
      ctx.quadraticCurveTo(23.2, 40.5, 21.8, 32);
      ctx.lineTo(20.2, 18.8);
      ctx.closePath();
      ctx.fill();

      // Five-point prestige star
      const cx = 32;
      const cy = 28.5;
      const outerR = 11.2;
      const innerR = 4.9;
      const starGrad = ctx.createLinearGradient(cx, cy - outerR, cx, cy + outerR);
      starGrad.addColorStop(0, '#fff9db');
      starGrad.addColorStop(0.55, '#ffe066');
      starGrad.addColorStop(1, '#e19c16');
      ctx.fillStyle = starGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawSparkle(ctx, 13, 14, 4.2, '#fff8c9', 0.95);
      drawSparkle(ctx, 51, 13, 3.6, '#81ecec', 0.9);
      drawSparkle(ctx, 50, 42, 3.2, '#ffeaa7', 0.85);
      break;
    }
    case 'decorDoghouseLights': {
      // Cozy twilight winter sky backdrop so the festive bulbs glow vividly
      const bgGrad = ctx.createRadialGradient(32, 26, 4, 32, 32, 32);
      bgGrad.addColorStop(0, '#2c3e68');
      bgGrad.addColorStop(0.65, '#1a2342');
      bgGrad.addColorStop(1, '#12172c');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.roundRect(4, 4, 56, 56, 12);
      ctx.fill();

      // Cozy cedar cabin base
      ctx.fillStyle = '#9c5d29';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(15, 31, 34, 21, 3);
      ctx.fill();
      ctx.stroke();

      // Arched doorway with warm cozy interior glow
      const doorGrad = ctx.createLinearGradient(32, 37, 32, 52);
      doorGrad.addColorStop(0, '#5a2d10');
      doorGrad.addColorStop(1, '#ffcf70');
      ctx.fillStyle = doorGrad;
      ctx.strokeStyle = '#f5ead6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(32, 43, 6.2, Math.PI, 0);
      ctx.lineTo(38.2, 52);
      ctx.lineTo(25.8, 52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Slate-blue pitched roof
      const roofGrad = ctx.createLinearGradient(32, 13, 32, 35);
      roofGrad.addColorStop(0, '#6298c7');
      roofGrad.addColorStop(1, '#2b5274');
      ctx.fillStyle = roofGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(9.5, 34);
      ctx.lineTo(32, 14.5);
      ctx.lineTo(54.5, 34);
      ctx.lineTo(48.5, 35.5);
      ctx.lineTo(32, 21.5);
      ctx.lineTo(15.5, 35.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dark green string-light wire draped along gable eaves
      ctx.strokeStyle = '#1b4332';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(11, 35);
      ctx.quadraticCurveTo(21, 28, 32, 18.5);
      ctx.quadraticCurveTo(43, 28, 53, 35);
      ctx.stroke();

      // Festive glowing Christmas bulbs along the gable
      const bulbs = [
        { x: 13.5, y: 34.2, c: '#ff5252', g: 'rgba(255, 82, 82, 0.55)' },
        { x: 19.5, y: 29.5, c: '#ffd93d', g: 'rgba(255, 217, 61, 0.58)' },
        { x: 25.8, y: 24.4, c: '#2ecc71', g: 'rgba(46, 204, 113, 0.55)' },
        { x: 32.0, y: 19.8, c: '#48dbfb', g: 'rgba(72, 219, 251, 0.58)' },
        { x: 38.2, y: 24.4, c: '#ff5252', g: 'rgba(255, 82, 82, 0.55)' },
        { x: 44.5, y: 29.5, c: '#ffd93d', g: 'rgba(255, 217, 61, 0.58)' },
        { x: 50.5, y: 34.2, c: '#2ecc71', g: 'rgba(46, 204, 113, 0.55)' }
      ];
      bulbs.forEach(b => {
        const halo = ctx.createRadialGradient(b.x, b.y, 0.6, b.x, b.y, 6.2);
        halo.addColorStop(0, b.g);
        halo.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 6.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = b.c;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 0.6, 2.3, 3.0, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(b.x - 0.6, b.y - 0.3, 0.75, 0, Math.PI * 2);
        ctx.fill();
      });

      drawSparkle(ctx, 14, 14, 3.2, '#fff8c9', 0.9);
      drawSparkle(ctx, 50, 14, 3.0, '#74d7ff', 0.85);
      break;
    }
  }
}

function drawMushroomClusterShopArt(
  ctx: CanvasRenderingContext2D,
  color: string,
  capDark: string,
  glow: string
): void {
  drawParkBackdrop(ctx, '#1f234a', '#353e73', true);

  ctx.save();
  ctx.translate(32, 43);
  ctx.scale(1.62, 1.62);

  // Bioluminescent fairy-ring halo
  const grad = ctx.createRadialGradient(0, -6, 2, 0, -6, 22);
  grad.addColorStop(0, glow);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, -6, 22, 0, Math.PI * 2);
  ctx.fill();

  // Soft ground shadow (no green patch)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 3.0, 14.2, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(20, 14, 10, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 2.0, 10.6, 4.2, 0, 0, Math.PI * 2);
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

    ctx.fillStyle = '#ece6d8';
    ctx.beginPath();
    ctx.ellipse(0, -10.8, 7.8, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    const capGrad = ctx.createRadialGradient(-2.6, -15.6, 1.2, 0, -12.5, 10.5);
    capGrad.addColorStop(0, '#ffffff');
    capGrad.addColorStop(0.22, color);
    capGrad.addColorStop(1, capDark);
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.ellipse(0, -11.2, 8.8, 7.2, 0, Math.PI, 0);
    ctx.quadraticCurveTo(4.4, -9.2, 0, -9.4);
    ctx.quadraticCurveTo(-4.4, -9.2, -8.8, -11.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 245, 0.86)';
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

    ctx.restore();
  });

  ctx.restore();
  drawSparkle(ctx, 16, 16, 2.8, '#fffef0', 0.85);
  drawSparkle(ctx, 49, 14, 3.2, '#ffeaa7', 0.9);
}

export function getShopArtDataUrl(id: ShopArtId): string {
  const key = `shop:${id}`;
  const cached = SHOP_ART_CACHE.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  const size = 128;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(size / 64, size / 64);
    drawShopArt(ctx, id);
  }
  const url = canvas.toDataURL('image/png');
  SHOP_ART_CACHE.set(key, url);
  return url;
}

export function getMushroomShopArtDataUrl(
  colorId: string,
  color: string,
  capDark: string,
  glow: string
): string {
  const key = `shop:decorMushrooms:${colorId}`;
  const cached = SHOP_ART_CACHE.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  const size = 128;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(size / 64, size / 64);
    drawMushroomClusterShopArt(ctx, color, capDark, glow);
  }
  const url = canvas.toDataURL('image/png');
  SHOP_ART_CACHE.set(key, url);
  return url;
}

const TIER_SKY_PALETTES: Record<BreedTier, [string, string]> = {
  small: ['#234466', '#3d708c'],
  working: ['#243a6b', '#3d5e94'],
  athletic: ['#302763', '#544091'],
  giant: ['#3d2759', '#6e4554']
};

let dogPortraitScratchCanvas: HTMLCanvasElement | null = null;
let dogPortraitScratchCtx: CanvasRenderingContext2D | null = null;

function getDogPortraitScratch(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (!dogPortraitScratchCanvas) {
    dogPortraitScratchCanvas = document.createElement('canvas');
    dogPortraitScratchCanvas.width = 180;
    dogPortraitScratchCanvas.height = 180;
    dogPortraitScratchCtx = dogPortraitScratchCanvas.getContext('2d', {
      willReadFrequently: true
    });
  }
  if (!dogPortraitScratchCtx) return null;
  dogPortraitScratchCtx.clearRect(0, 0, dogPortraitScratchCanvas.width, dogPortraitScratchCanvas.height);
  return { canvas: dogPortraitScratchCanvas, ctx: dogPortraitScratchCtx };
}

/**
 * Renders the exact in-game illustrated dog for any of the 40 breeds,
 * auto-measuring its rendered pixel bounds so every breed (from Chihuahua to Komondor)
 * is cleanly centered and generously framed inside the shop portrait card.
 */
export function getDogPortraitDataUrl(
  breedKey: string,
  tier: BreedTier,
  isShiny = false,
  shinyColor: string | null = null
): string {
  const effectiveShinyColor = shinyColor || '#f1c40f';
  const key = isShiny ? `dog:${breedKey}:shiny:${effectiveShinyColor}` : `dog:${breedKey}`;
  const cached = SHOP_ART_CACHE.get(key);
  if (cached) return cached;

  // 1. Render raw dog onto a shared offscreen scratch canvas solely to measure exact tight bounds
  const scratchHandle = getDogPortraitScratch();
  if (!scratchHandle) return '';
  const { canvas: scratch, ctx: sctx } = scratchHandle;

  const dogParams = {
    breed: breedKey,
    isShiny,
    shinyColor: isShiny ? effectiveShinyColor : '#ffffff',
    isSleeping: false,
    isBlinking: false,
    isJoyful: isShiny,
    showTongue: true,
    legSwing: 0,
    sleepBreath: 0,
    wagPhase: 0.7,
    animPhase: 0.2,
    moodWagAmp: 1,
    tailWag: 1.0,
    earBounce: 0,
    isDrinking: false,
    isLayingDown: false,
    isSitting: false
  };

  const SCRATCH_TX = 90;
  const SCRATCH_TY = 128;
  const SCRATCH_SCALE = 2.2;

  sctx.save();
  sctx.translate(SCRATCH_TX, SCRATCH_TY);
  sctx.scale(SCRATCH_SCALE, SCRATCH_SCALE);
  drawIllustratedDog(sctx, dogParams);
  sctx.restore();

  const imgData = sctx.getImageData(0, 0, scratch.width, scratch.height).data;
  let minX = scratch.width;
  let minY = scratch.height;
  let maxX = 0;
  let maxY = 0;
  let found = false;
  for (let y = 0; y < scratch.height; y++) {
    for (let x = 0; x < scratch.width; x++) {
      if (imgData[(y * scratch.width + x) * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  // 2. Render directly as crisp HiDPI 256x256 native vectors (zero bitmap upscaling blur on Retina displays)
  const OUT_SIZE = 256;
  const out = document.createElement('canvas');
  out.width = OUT_SIZE;
  out.height = OUT_SIZE;
  const octx = out.getContext('2d');
  if (octx) {
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    const [topCol, botCol] = TIER_SKY_PALETTES[tier] || TIER_SKY_PALETTES.small;
    octx.save();
    octx.scale(OUT_SIZE / 64, OUT_SIZE / 64);
    drawParkBackdrop(octx, isShiny ? '#2c1f57' : topCol, isShiny ? '#533b8e' : botCol, true);
    if (isShiny) {
      const aura = octx.createRadialGradient(32, 34, 4, 32, 34, 30);
      aura.addColorStop(0, 'rgba(255, 234, 167, 0.42)');
      aura.addColorStop(0.55, 'rgba(255, 215, 110, 0.16)');
      aura.addColorStop(1, 'rgba(255, 234, 167, 0)');
      octx.fillStyle = aura;
      octx.beginPath();
      octx.arc(32, 34, 30, 0, Math.PI * 2);
      octx.fill();
      drawSparkle(octx, 11, 13, 4.4, '#ffeaa7', 0.96);
      drawSparkle(octx, 53, 12, 5.0, effectiveShinyColor, 0.96);
      drawSparkle(octx, 55, 29, 3.2, '#ffffff', 0.85);
      drawSparkle(octx, 9, 31, 2.8, '#ffeaa7', 0.8);
    } else if (tier === 'giant') {
      drawSparkle(octx, 53, 12, 4.2, '#ffeaa7', 0.9);
    } else if (tier === 'athletic') {
      drawSparkle(octx, 53, 12, 3.6, '#dcd6ff', 0.75);
    }
    octx.restore();

    if (found && maxX > minX && maxY > minY) {
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const maxFitW = 208;
      const maxFitH = 184;
      const fitScale = Math.min(maxFitW / bw, maxFitH / bh, 2.76);
      const drawW = bw * fitScale;
      const drawH = bh * fitScale;
      const dx = (OUT_SIZE - drawW) * 0.5;
      const dy = Math.min(224 - drawH, (236 - drawH) * 0.56);

      // Subtle grounded shadow right beneath paws
      octx.fillStyle = 'rgba(18, 28, 22, 0.34)';
      octx.beginPath();
      octx.ellipse(OUT_SIZE * 0.5, dy + drawH - 6, Math.min(88, drawW * 0.42), 15, 0, 0, Math.PI * 2);
      octx.fill();

      // Re-draw vector illustration directly at target HiDPI scale
      octx.save();
      octx.translate(dx + (SCRATCH_TX - minX) * fitScale, dy + (SCRATCH_TY - minY) * fitScale);
      octx.scale(SCRATCH_SCALE * fitScale, SCRATCH_SCALE * fitScale);
      drawIllustratedDog(octx, dogParams);
      octx.restore();
    }
  }

  const url = out.toDataURL('image/png');
  SHOP_ART_CACHE.set(key, url);
  return url;
}

export function hydrateStaticShopArt(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-pp-shop-art]').forEach(el => {
    const id = el.dataset.ppShopArt as ShopArtId | undefined;
    if (!id) return;
    const url = getShopArtDataUrl(id);
    if (el.tagName === 'IMG') {
      (el as HTMLImageElement).src = url;
    } else {
      el.innerHTML = `<img class="shop-art-img" src="${url}" alt="" />`;
    }
  });
}
