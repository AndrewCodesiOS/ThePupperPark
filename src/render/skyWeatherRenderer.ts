import { UiIconId } from '../uiIcons';
import { RgbTuple, SkyKeyframe, lerpNum, lerpRgb, rgbaStr } from './isoProjection';

export const SKY_KEYFRAMES: SkyKeyframe[] = [
  { hour: 0.0,   top: [7, 8, 22],    mid: [14, 15, 39],  bot: [24, 22, 54],   glow: [120, 140, 215], glowAlpha: 0.06, sunMix: 0,    moonMix: 1.0,  starMix: 1.0 },
  { hour: 4.75,  top: [11, 12, 34],  mid: [24, 24, 58],  bot: [48, 39, 84],   glow: [195, 130, 165], glowAlpha: 0.11, sunMix: 0.12, moonMix: 0.85, starMix: 0.75 },
  { hour: 6.25,  top: [34, 48, 102], mid: [102, 92, 142], bot: [204, 136, 118], glow: [255, 186, 128], glowAlpha: 0.24, sunMix: 0.78, moonMix: 0.28, starMix: 0.14 },
  { hour: 8.0,   top: [54, 118, 194], mid: [98, 162, 224], bot: [164, 206, 238], glow: [255, 232, 174], glowAlpha: 0.16, sunMix: 1.0,  moonMix: 0.03, starMix: 0 },
  { hour: 12.5,  top: [46, 122, 206], mid: [94, 168, 232], bot: [158, 212, 244], glow: [255, 244, 204], glowAlpha: 0.14, sunMix: 1.0,  moonMix: 0,    starMix: 0 },
  { hour: 16.25, top: [52, 112, 186], mid: [102, 156, 214], bot: [168, 194, 222], glow: [255, 218, 158], glowAlpha: 0.17, sunMix: 0.94, moonMix: 0.06, starMix: 0 },
  { hour: 18.0,  top: [28, 24, 64],  mid: [104, 56, 94], bot: [198, 104, 78], glow: [255, 148, 96],  glowAlpha: 0.27, sunMix: 0.7,  moonMix: 0.42, starMix: 0.2 },
  { hour: 19.6,  top: [17, 15, 44],  mid: [48, 36, 86],  bot: [92, 54, 98],   glow: [175, 132, 224], glowAlpha: 0.15, sunMix: 0.1,  moonMix: 0.85, starMix: 0.72 },
  { hour: 21.25, top: [8, 9, 24],    mid: [16, 17, 44],  bot: [26, 24, 58],   glow: [124, 146, 222], glowAlpha: 0.07, sunMix: 0,    moonMix: 1.0,  starMix: 1.0 },
  { hour: 24.0,  top: [7, 8, 22],    mid: [14, 15, 39],  bot: [24, 22, 54],   glow: [120, 140, 215], glowAlpha: 0.06, sunMix: 0,    moonMix: 1.0,  starMix: 1.0 }
];

export function getLocalHourFloat(nowMs = Date.now()): number {
  const d = new Date(nowMs);
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}

export function getTimeOfDayInfo(nowMs = Date.now()): { name: string; icon: UiIconId; hourFloat: number } {
  const h = getLocalHourFloat(nowMs);
  if (h >= 5.0 && h < 7.5) return { name: 'Sunrise', icon: 'skySunrise', hourFloat: h };
  if (h >= 7.5 && h < 11.75) return { name: 'Morning', icon: 'skyMorning', hourFloat: h };
  if (h >= 11.75 && h < 16.5) return { name: 'Afternoon', icon: 'skyAfternoon', hourFloat: h };
  if (h >= 16.5 && h < 19.0) return { name: 'Sunset', icon: 'skySunset', hourFloat: h };
  if (h >= 19.0 && h < 21.25) return { name: 'Dusk', icon: 'skyDusk', hourFloat: h };
  return { name: 'Night', icon: 'skyNight', hourFloat: h };
}

export function getMoonPhaseInfo(nowMs = Date.now()): {
  phase: number;
  illumination: number;
  name: string;
  icon: UiIconId;
} {
  const SYNODIC_MONTH_DAYS = 29.53058867;
  const SYNODIC_MONTH_MS = SYNODIC_MONTH_DAYS * 86400000;
  const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

  // Continuous lunar phase for smooth sky moon terminator & illumination
  const raw = (nowMs - KNOWN_NEW_MOON_MS) / SYNODIC_MONTH_MS;
  const phase = ((raw % 1) + 1) % 1;
  const illumination = 0.5 * (1 - Math.cos(phase * Math.PI * 2));

  // Anchor named phase to the local calendar day (local noon) so it never flips mid-day
  const localDate = new Date(nowMs);
  const localNoonMs = new Date(
    localDate.getFullYear(),
    localDate.getMonth(),
    localDate.getDate(),
    12,
    0,
    0,
    0
  ).getTime();
  const dayRaw = (localNoonMs - KNOWN_NEW_MOON_MS) / SYNODIC_MONTH_MS;
  const dayPhase = ((dayRaw % 1) + 1) % 1;

  // Primary phases (New, First Quarter, Full, Last Quarter) span the 1 calendar day containing the exact phase instant
  const primaryHalfWindow = 0.5 / SYNODIC_MONTH_DAYS;

  let name = 'New Moon';
  let icon: UiIconId = 'moonNew';
  if (dayPhase < primaryHalfWindow || dayPhase >= 1 - primaryHalfWindow) {
    name = 'New Moon';
    icon = 'moonNew';
  } else if (dayPhase < 0.25 - primaryHalfWindow) {
    name = 'Waxing Crescent';
    icon = 'moonWaxingCrescent';
  } else if (dayPhase < 0.25 + primaryHalfWindow) {
    name = 'First Quarter';
    icon = 'moonFirstQuarter';
  } else if (dayPhase < 0.5 - primaryHalfWindow) {
    name = 'Waxing Gibbous';
    icon = 'moonWaxingGibbous';
  } else if (dayPhase < 0.5 + primaryHalfWindow) {
    name = 'Full Moon';
    icon = 'moonFull';
  } else if (dayPhase < 0.75 - primaryHalfWindow) {
    name = 'Waning Gibbous';
    icon = 'moonWaningGibbous';
  } else if (dayPhase < 0.75 + primaryHalfWindow) {
    name = 'Last Quarter';
    icon = 'moonLastQuarter';
  } else {
    name = 'Waning Crescent';
    icon = 'moonWaningCrescent';
  }

  return { phase, illumination, name, icon };
}

export function sampleTimeOfDaySky(hourFloat: number): SkyKeyframe {
  for (let i = 0; i < SKY_KEYFRAMES.length - 1; i++) {
    const a = SKY_KEYFRAMES[i];
    const b = SKY_KEYFRAMES[i + 1];
    if (hourFloat >= a.hour && hourFloat <= b.hour) {
      const span = Math.max(0.001, b.hour - a.hour);
      const rawT = (hourFloat - a.hour) / span;
      const t = rawT * rawT * (3 - 2 * rawT);
      return {
        hour: hourFloat,
        top: lerpRgb(a.top, b.top, t),
        mid: lerpRgb(a.mid, b.mid, t),
        bot: lerpRgb(a.bot, b.bot, t),
        glow: lerpRgb(a.glow, b.glow, t),
        glowAlpha: lerpNum(a.glowAlpha, b.glowAlpha, t),
        sunMix: lerpNum(a.sunMix, b.sunMix, t),
        moonMix: lerpNum(a.moonMix, b.moonMix, t),
        starMix: lerpNum(a.starMix, b.starMix, t)
      };
    }
  }
  return SKY_KEYFRAMES[0];
}

export interface SkyStar {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  alpha: number;
}

export interface SkyLightningSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

export interface SkyBackdropParams {
  ctx: CanvasRenderingContext2D;
  viewportW: number;
  viewportH: number;
  now: number;
  nowMs: number;
  hourFloat: number;
  skyTop: RgbTuple;
  skyMid: RgbTuple;
  skyBot: RgbTuple;
  skyGlow: RgbTuple;
  skyGlowAlpha: number;
  sunVis: number;
  moonVis: number;
  starVis: number;
  sunnyWeight: number;
  windyWeight: number;
  rainWeight: number;
  heavyRainWeight: number;
  snowWeight: number;
  auroraWeight: number;
  skyStars: readonly SkyStar[];
  lightningFlashAlpha: number;
  lightningOriginX: number;
  lightningBoltAge: number;
  lightningBoltDuration: number;
  lightningBoltSegments: readonly SkyLightningSegment[];
}

export interface SkyBackdropResult {
  skyBotTuple: RgbTuple;
  skyTopTuple: RgbTuple;
  skyBotRgb: string;
  skyTopRgb: string;
}

export function renderSkyBackdrop(params: SkyBackdropParams): SkyBackdropResult {
  const {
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
  } = params;

  const skyTopStr = rgbaStr(skyTop, 1);
  const skyBotStr = rgbaStr(skyBot, 1);
  const overlayBotAlphaPreview =
    0.04 +
    0.05 * sunnyWeight +
    0.04 * windyWeight +
    0.05 * snowWeight +
    0.05 * auroraWeight +
    Math.min(0.06, skyGlowAlpha * 0.25);
  const botOverlayPreviewRgb = lerpRgb(skyBot, skyGlow, 0.25);
  let finalBotRgb = lerpRgb(skyBot, [9, 132, 227], 0.07 * rainWeight);
  finalBotRgb = lerpRgb(finalBotRgb, [14, 24, 48], 0.14 * heavyRainWeight);
  finalBotRgb = lerpRgb(finalBotRgb, [225, 242, 255], 0.08 * snowWeight);
  finalBotRgb = lerpRgb(finalBotRgb, [28, 178, 162], 0.06 * auroraWeight);
  finalBotRgb = lerpRgb(finalBotRgb, botOverlayPreviewRgb, overlayBotAlphaPreview);
  const skyBotTuple: RgbTuple = [
    Math.round(finalBotRgb[0]),
    Math.round(finalBotRgb[1]),
    Math.round(finalBotRgb[2])
  ];
  const skyTopTuple: RgbTuple = [
    Math.round(skyTop[0]),
    Math.round(skyTop[1]),
    Math.round(skyTop[2])
  ];
  const skyBotRgb = `rgb(${skyBotTuple[0]}, ${skyBotTuple[1]}, ${skyBotTuple[2]})`;
  const skyTopRgb = `rgb(${skyTopTuple[0]}, ${skyTopTuple[1]}, ${skyTopTuple[2]})`;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewportH);
  skyGrad.addColorStop(0, skyTopStr);
  skyGrad.addColorStop(0.54, rgbaStr(skyMid, 1));
  skyGrad.addColorStop(1, skyBotStr);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewportW, viewportH);

  // Soft Sunrise / Day / Sunset Solar Disc & Horizon Glow
  if (sunVis > 0.02) {
    const dayT = Math.max(0, Math.min(1, (hourFloat - 5.5) / 13.5));
    const sunX = viewportW * (0.16 + dayT * 0.68);
    const sunArc = Math.sin(dayT * Math.PI);
    const minSunY = viewportW <= 660 ? 148 : 72;
    const sunY = Math.max(minSunY, viewportH * (0.21 - sunArc * 0.08));

    if (skyGlowAlpha > 0.01) {
      const sunRadius = Math.max(viewportW, viewportH) * 0.54;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, sunRadius);
      sunGrad.addColorStop(0, rgbaStr(skyGlow, Math.min(0.42, skyGlowAlpha * sunVis * (1 + 0.35 * sunnyWeight))));
      sunGrad.addColorStop(0.45, rgbaStr(skyGlow, skyGlowAlpha * 0.36 * sunVis));
      sunGrad.addColorStop(1, rgbaStr(skyGlow, 0));
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, viewportW, viewportH);
    }

    const sunDiscVis = Math.max(0, Math.min(1, sunVis * (1 - 0.82 * rainWeight)));
    if (sunDiscVis > 0.03) {
      const sunR = Math.max(16, Math.min(25, Math.min(viewportW, viewportH) * 0.036)) * (1 + 0.1 * sunnyWeight);
      const coronaAlpha = (0.26 + 0.18 * sunnyWeight) * sunDiscVis;
      const coronaGrad = ctx.createRadialGradient(sunX, sunY, sunR * 0.45, sunX, sunY, sunR * 3.8);
      coronaGrad.addColorStop(0, `rgba(255, 240, 178, ${coronaAlpha.toFixed(3)})`);
      coronaGrad.addColorStop(0.45, rgbaStr(skyGlow, coronaAlpha * 0.45));
      coronaGrad.addColorStop(1, 'rgba(255, 224, 140, 0)');
      ctx.fillStyle = coronaGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 3.8, 0, Math.PI * 2);
      ctx.fill();

      if (sunnyWeight > 0.05) {
        ctx.save();
        ctx.translate(sunX, sunY);
        ctx.rotate(now * 0.00018);
        ctx.globalAlpha = 0.13 * sunnyWeight * sunDiscVis;
        ctx.strokeStyle = '#ffeaa7';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * (sunR * 1.25), Math.sin(ang) * (sunR * 1.25));
          ctx.lineTo(Math.cos(ang) * (sunR * 1.85), Math.sin(ang) * (sunR * 1.85));
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = 0.94 * sunDiscVis;
      const sunCoreGrad = ctx.createRadialGradient(
        sunX - sunR * 0.22,
        sunY - sunR * 0.22,
        sunR * 0.08,
        sunX,
        sunY,
        sunR
      );
      const rimColor = lerpRgb([255, 206, 102], skyGlow, 0.35);
      sunCoreGrad.addColorStop(0, '#fffdf2');
      sunCoreGrad.addColorStop(0.6, '#ffe58f');
      sunCoreGrad.addColorStop(1, rgbaStr(rimColor, 0.96));
      ctx.fillStyle = sunCoreGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Subtle Twinkling Stars at Night, Dusk, Dawn & Cozy Twilight
  if (starVis > 0.02) {
    ctx.save();
    skyStars.forEach(st => {
      const twinkle = 0.55 + 0.45 * Math.sin(now * 0.0014 * st.speed + st.phase);
      ctx.globalAlpha = st.alpha * twinkle * starVis;
      ctx.fillStyle = '#eef2ff';
      ctx.beginPath();
      ctx.arc(st.x * viewportW, st.y * viewportH, st.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  // Real Lunar Phase Moon Cycle
  if (moonVis > 0.03) {
    const moonInfo = getMoonPhaseInfo(nowMs);
    const nightProgress = hourFloat >= 17.5
      ? Math.min(1, (hourFloat - 17.5) / 14.5)
      : Math.min(1, (hourFloat + 6.5) / 14.5);
    const moonX = viewportW * (0.82 - nightProgress * 0.64);
    const moonArc = Math.sin(nightProgress * Math.PI);
    const minMoonY = viewportW <= 660 ? 148 : 72;
    const moonY = Math.max(minMoonY, viewportH * (0.20 - moonArc * 0.07));
    const moonR = Math.max(15, Math.min(24, Math.min(viewportW, viewportH) * 0.034));

    // Ambient moonlight halo scaled by lunar illumination
    const haloStrength = (0.14 + 0.18 * moonInfo.illumination) * moonVis;
    const haloGrad = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 4.4);
    haloGrad.addColorStop(0, `rgba(235, 240, 255, ${haloStrength.toFixed(3)})`);
    haloGrad.addColorStop(0.5, `rgba(188, 198, 255, ${(haloStrength * 0.35).toFixed(3)})`);
    haloGrad.addColorStop(1, 'rgba(188, 198, 255, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 4.4, 0, Math.PI * 2);
    ctx.fill();

    // Moon disc + accurate lunar phase terminator
    ctx.save();
    ctx.globalAlpha = 0.92 * moonVis;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(218, 226, 255, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(238, 242, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const p = moonInfo.phase;
    if (p > 0.025 && p < 0.975) {
      ctx.beginPath();
      const phi = p * Math.PI * 2;
      const rx = Math.abs(Math.cos(phi)) * moonR;
      if (p <= 0.5) {
        ctx.arc(moonX, moonY, moonR, -Math.PI / 2, Math.PI / 2, false);
        if (rx < 0.35) {
          ctx.closePath();
        } else {
          const bowRight = p < 0.25;
          ctx.ellipse(moonX, moonY, rx, moonR, 0, Math.PI / 2, -Math.PI / 2, bowRight);
          ctx.closePath();
        }
      } else {
        ctx.arc(moonX, moonY, moonR, -Math.PI / 2, Math.PI / 2, true);
        if (rx < 0.35) {
          ctx.closePath();
        } else {
          const bowRight = p < 0.75;
          ctx.ellipse(moonX, moonY, rx, moonR, 0, Math.PI / 2, -Math.PI / 2, bowRight);
          ctx.closePath();
        }
      }

      ctx.save();
      ctx.clip();
      const discGrad = ctx.createRadialGradient(
        moonX - moonR * 0.25,
        moonY - moonR * 0.25,
        moonR * 0.1,
        moonX,
        moonY,
        moonR * 1.15
      );
      discGrad.addColorStop(0, '#fffdf0');
      discGrad.addColorStop(0.75, '#f2ecd4');
      discGrad.addColorStop(1, '#d6d2c4');
      ctx.fillStyle = discGrad;
      ctx.fillRect(moonX - moonR - 2, moonY - moonR - 2, moonR * 2 + 4, moonR * 2 + 4);

      // Soft lunar maria texture
      ctx.fillStyle = 'rgba(155, 160, 178, 0.18)';
      ctx.beginPath();
      ctx.arc(moonX - moonR * 0.22, moonY - moonR * 0.14, moonR * 0.26, 0, Math.PI * 2);
      ctx.arc(moonX + moonR * 0.26, moonY + moonR * 0.2, moonR * 0.2, 0, Math.PI * 2);
      ctx.arc(moonX + moonR * 0.12, moonY - moonR * 0.32, moonR * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // Distant background sky lightning & storm-cloud illumination (strictly behind the floating park island)
  if (heavyRainWeight > 0.01 && (lightningFlashAlpha > 0.01 || lightningBoltAge < lightningBoltDuration)) {
    ctx.save();
    if (lightningFlashAlpha > 0.01) {
      const glowX = lightningOriginX > 0 ? lightningOriginX : viewportW * 0.5;
      const glowY = viewportH * 0.14;
      const glowR = Math.max(viewportW * 0.5, viewportH * 0.48);
      const peakGlow = Math.min(0.36, lightningFlashAlpha * 0.42 * heavyRainWeight);
      const cloudGlow = ctx.createRadialGradient(glowX, glowY, 8, glowX, glowY, glowR);
      cloudGlow.addColorStop(0, `rgba(218, 236, 255, ${peakGlow.toFixed(3)})`);
      cloudGlow.addColorStop(0.42, `rgba(154, 194, 248, ${(peakGlow * 0.45).toFixed(3)})`);
      cloudGlow.addColorStop(1, 'rgba(130, 174, 240, 0)');
      ctx.fillStyle = cloudGlow;
      ctx.fillRect(0, 0, viewportW, viewportH * 0.72);
    }

    if (lightningBoltAge < lightningBoltDuration && lightningBoltSegments.length > 0) {
      const progress = lightningBoltAge / lightningBoltDuration;
      const doubleFlicker = progress < 0.18
        ? 1
        : progress < 0.32
          ? 0.32
          : progress < 0.52
            ? 0.9
            : Math.max(0, 1 - (progress - 0.52) / 0.48);
      const boltAlpha = doubleFlicker * heavyRainWeight * 0.82;

      if (boltAlpha > 0.02) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(155, 206, 255, 0.62)';
        ctx.globalAlpha = boltAlpha * 0.58;
        lightningBoltSegments.forEach(seg => {
          ctx.lineWidth = seg.width * 3.4;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();
        });

        ctx.strokeStyle = '#edf6ff';
        ctx.globalAlpha = boltAlpha;
        lightningBoltSegments.forEach(seg => {
          ctx.lineWidth = seg.width;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();
        });
      }
    }
    ctx.restore();
  }

  // Rare Weekly Aurora Borealis seamless multicolored flowing ribbons in the distant night sky (strictly behind the floating park island)
  if (auroraWeight > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const auroraTime = nowMs * 0.00048;
    const bands = [
      {
        // Vivid emerald & electric aqua sweeping into cyan-violet
        baseY: 0.28,
        amp: 0.056,
        freq: 1.4,
        speed: 0.78,
        height: 0.24,
        colLow: [34, 245, 160],
        colMid: [0, 212, 245],
        colHigh: [139, 92, 246],
        crestStops: [
          [0, '46, 245, 168'],
          [0.35, '0, 229, 255'],
          [0.7, '168, 85, 247'],
          [1, '56, 239, 196']
        ] as Array<[number, string]>,
        alpha: 0.30
      },
      {
        // Rich royal violet & orchid magenta ribbon glowing across the mid-upper sky
        baseY: 0.21,
        amp: 0.052,
        freq: 1.85,
        speed: -0.62,
        height: 0.23,
        colLow: [168, 85, 247],
        colMid: [236, 72, 153],
        colHigh: [244, 114, 182],
        crestStops: [
          [0, '168, 85, 247'],
          [0.4, '236, 72, 153'],
          [0.75, '192, 132, 252'],
          [1, '244, 63, 142']
        ] as Array<[number, string]>,
        alpha: 0.27
      },
      {
        // Luminous sapphire blue & turquoise wave weaving between emerald and violet
        baseY: 0.34,
        amp: 0.044,
        freq: 1.22,
        speed: 0.5,
        height: 0.19,
        colLow: [56, 189, 248],
        colMid: [45, 212, 191],
        colHigh: [167, 139, 250],
        crestStops: [
          [0, '56, 189, 248'],
          [0.5, '45, 212, 191'],
          [1, '167, 139, 250']
        ] as Array<[number, string]>,
        alpha: 0.24
      },
      {
        // High crimson-rose & cosmic magenta crown dancing near the top of the sky
        baseY: 0.14,
        amp: 0.038,
        freq: 2.15,
        speed: 0.44,
        height: 0.16,
        colLow: [244, 63, 142],
        colMid: [192, 132, 252],
        colHigh: [96, 165, 250],
        crestStops: [
          [0, '244, 114, 182'],
          [0.5, '192, 132, 252'],
          [1, '96, 165, 250']
        ] as Array<[number, string]>,
        alpha: 0.20
      }
    ];

    const ptCount = 24;
    const startX = -viewportW * 0.08;
    const spanW = viewportW * 1.16;

    const traceSmoothPolyline = (pts: Array<{ x: number; y: number }>, moveToFirst: boolean): void => {
      if (pts.length === 0) return;
      if (moveToFirst) ctx.moveTo(pts[0].x, pts[0].y);
      else ctx.lineTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) * 0.5;
        const my = (pts[i].y + pts[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
    };

    bands.forEach((band, bIdx) => {
      const ribbonH = viewportH * band.height;
      const lowerPts: Array<{ x: number; y: number }> = [];
      const upperPts: Array<{ x: number; y: number }> = [];
      const haloUpperPts: Array<{ x: number; y: number }> = [];
      let minTopY = viewportH;
      let maxBotY = 0;

      for (let i = 0; i <= ptCount; i++) {
        const u = i / ptCount;
        const x = startX + u * spanW;
        const wave =
          Math.sin(u * Math.PI * band.freq + auroraTime * band.speed + bIdx * 1.75) * band.amp +
          Math.sin(u * Math.PI * (band.freq * 2.05) - auroraTime * (band.speed * 0.68) + bIdx * 1.1) * (band.amp * 0.36);
        const heightBreath = 0.82 + 0.26 * Math.sin(u * Math.PI * 2.3 + auroraTime * 1.1 + bIdx * 2.1);
        const botY = viewportH * (band.baseY + wave);
        const topY = botY - ribbonH * heightBreath;
        const haloY = botY - ribbonH * heightBreath * 1.48;
        lowerPts.push({ x, y: botY });
        upperPts.push({ x, y: topY });
        haloUpperPts.push({ x, y: haloY });
        if (haloY < minTopY) minTopY = haloY;
        if (botY > maxBotY) maxBotY = botY;
      }

      const pulse = 0.86 + 0.14 * Math.sin(auroraTime * 1.25 + bIdx * 1.8);
      const a = band.alpha * auroraWeight * pulse;
      if (a <= 0.004) return;

      // 1. Broad diffused upper aurora veil with angled chromatic sweep
      const tiltX = (bIdx % 2 === 0 ? 1 : -1) * viewportW * 0.14;
      ctx.beginPath();
      traceSmoothPolyline(lowerPts, true);
      traceSmoothPolyline([...haloUpperPts].reverse(), false);
      ctx.closePath();
      const haloGrad = ctx.createLinearGradient(viewportW * 0.5 - tiltX, maxBotY + 12, viewportW * 0.5 + tiltX, minTopY);
      haloGrad.addColorStop(0, `rgba(${band.colLow[0]}, ${band.colLow[1]}, ${band.colLow[2]}, 0)`);
      haloGrad.addColorStop(0.24, `rgba(${band.colLow[0]}, ${band.colLow[1]}, ${band.colLow[2]}, ${(a * 0.44).toFixed(3)})`);
      haloGrad.addColorStop(0.56, `rgba(${band.colMid[0]}, ${band.colMid[1]}, ${band.colMid[2]}, ${(a * 0.38).toFixed(3)})`);
      haloGrad.addColorStop(0.84, `rgba(${band.colHigh[0]}, ${band.colHigh[1]}, ${band.colHigh[2]}, ${(a * 0.26).toFixed(3)})`);
      haloGrad.addColorStop(1, `rgba(${band.colHigh[0]}, ${band.colHigh[1]}, ${band.colHigh[2]}, 0)`);
      ctx.fillStyle = haloGrad;
      ctx.fill();

      // 2. Silky luminous core ribbon
      ctx.beginPath();
      traceSmoothPolyline(lowerPts, true);
      traceSmoothPolyline([...upperPts].reverse(), false);
      ctx.closePath();
      const coreGrad = ctx.createLinearGradient(
        viewportW * 0.5 - tiltX * 0.6,
        maxBotY,
        viewportW * 0.5 + tiltX * 0.6,
        minTopY + ribbonH * 0.24
      );
      coreGrad.addColorStop(0, `rgba(${band.colLow[0]}, ${band.colLow[1]}, ${band.colLow[2]}, 0)`);
      coreGrad.addColorStop(0.18, `rgba(${band.colLow[0]}, ${band.colLow[1]}, ${band.colLow[2]}, ${(a * 0.86).toFixed(3)})`);
      coreGrad.addColorStop(0.52, `rgba(${band.colMid[0]}, ${band.colMid[1]}, ${band.colMid[2]}, ${(a * 0.66).toFixed(3)})`);
      coreGrad.addColorStop(0.84, `rgba(${band.colHigh[0]}, ${band.colHigh[1]}, ${band.colHigh[2]}, ${(a * 0.38).toFixed(3)})`);
      coreGrad.addColorStop(1, `rgba(${band.colHigh[0]}, ${band.colHigh[1]}, ${band.colHigh[2]}, 0)`);
      ctx.fillStyle = coreGrad;
      ctx.fill();

      // 3. Soft shimmering horizontal rainbow-aurora lower crest glow
      const crestGradWide = ctx.createLinearGradient(0, 0, viewportW, 0);
      const crestGradThin = ctx.createLinearGradient(0, 0, viewportW, 0);
      band.crestStops.forEach(([stop, rgb]) => {
        crestGradWide.addColorStop(stop, `rgba(${rgb}, ${(a * 0.34).toFixed(3)})`);
        crestGradThin.addColorStop(stop, `rgba(${rgb}, ${(a * 0.56).toFixed(3)})`);
      });

      ctx.beginPath();
      traceSmoothPolyline(lowerPts, true);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = crestGradWide;
      ctx.lineWidth = Math.max(9, viewportH * 0.022);
      ctx.stroke();

      ctx.strokeStyle = crestGradThin;
      ctx.lineWidth = Math.max(2.6, viewportH * 0.0065);
      ctx.stroke();
    });
    ctx.restore();
  }

  return { skyBotTuple, skyTopTuple, skyBotRgb, skyTopRgb };
}

export interface FireflyParticle {
  gx: number;
  gy: number;
  height: number;
  phase: number;
  speed: number;
  twilightOnly: boolean;
}

export interface SunMoteParticle {
  x: number;
  y: number;
  r: number;
  speedY: number;
  drift: number;
  phase: number;
}

export interface WindGustParticle {
  x: number;
  y: number;
  len: number;
  speed: number;
  phase: number;
}

export interface WindLeafParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  spin: number;
  sway: number;
  color: string;
}

export interface RainDropParticle {
  x: number;
  y: number;
  len: number;
  speed: number;
}

export interface StormRainDropParticle extends RainDropParticle {
  width: number;
}

export interface RainSplashParticle {
  gx: number;
  gy: number;
  age: number;
  duration: number;
}

export interface SnowFlakeParticle {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  alpha: number;
  foreground: boolean;
}

export interface AuroraMoteParticle {
  x: number;
  y: number;
  r: number;
  speedY: number;
  drift: number;
  phase: number;
  color: string;
}

export interface WeatherOverlayParams {
  ctx: CanvasRenderingContext2D;
  viewportW: number;
  viewportH: number;
  dt: number;
  scale: number;
  gridSize: number;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  skyTop: RgbTuple;
  skyMid: RgbTuple;
  skyBot: RgbTuple;
  skyGlow: RgbTuple;
  skyGlowAlpha: number;
  sunnyWeight: number;
  windyWeight: number;
  rainWeight: number;
  heavyRainWeight: number;
  twilightWeight: number;
  snowWeight: number;
  auroraWeight: number;
  fireflies: FireflyParticle[];
  sunMotes: SunMoteParticle[];
  windGusts: WindGustParticle[];
  windLeaves: WindLeafParticle[];
  rainDrops: RainDropParticle[];
  rainSplashes: RainSplashParticle[];
  stormRainDrops: StormRainDropParticle[];
  stormSplashes: RainSplashParticle[];
  snowFlakes: SnowFlakeParticle[];
  auroraMotes: AuroraMoteParticle[];
}

export function renderWeatherOverlays(params: WeatherOverlayParams): void {
  const {
    ctx,
    viewportW,
    viewportH,
    dt,
    scale,
    gridSize,
    gridToScreen,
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
  } = params;

  // Gentle twilight & aurora fireflies drifting over the park
  const nightGlowWeight = Math.max(twilightWeight, auroraWeight);
  fireflies.forEach(f => {
    if (f.twilightOnly && nightGlowWeight <= 0.02) return;
    f.phase += dt * f.speed;
    const p = gridToScreen(f.gx + Math.sin(f.phase * 0.7) * 0.25, f.gy + Math.cos(f.phase * 0.6) * 0.25);
    const fy = p.y - (f.height + Math.sin(f.phase * 1.6) * 6) * scale;
    const baseAlpha = 0.25 + (Math.sin(f.phase * 2.4) + 1) * 0.28;
    const alpha = f.twilightOnly ? baseAlpha * nightGlowWeight : baseAlpha * (1 + nightGlowWeight * 0.35);
    ctx.save();
    ctx.globalAlpha = Math.min(0.95, alpha);
    ctx.fillStyle = auroraWeight > twilightWeight
      ? (f.twilightOnly ? '#55efc4' : '#7efce0')
      : (f.twilightOnly ? '#a29bfe' : '#ffeaa7');
    ctx.beginPath();
    ctx.arc(p.x, fy, (f.twilightOnly ? 2.2 : 1.8) * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Weather Overlay: Sunny (warm sunbeams & floating golden dust motes)
  if (sunnyWeight > 0.01) {
    ctx.save();
    const beamGrad = ctx.createLinearGradient(0, 0, viewportW * 0.65, viewportH * 0.75);
    beamGrad.addColorStop(0, `rgba(255, 234, 167, ${0.12 * sunnyWeight})`);
    beamGrad.addColorStop(0.55, `rgba(253, 203, 110, ${0.04 * sunnyWeight})`);
    beamGrad.addColorStop(1, 'rgba(255, 234, 167, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(0, 0, viewportW, viewportH);

    sunMotes.forEach(m => {
      m.phase += dt * 1.4;
      m.y += m.speedY * dt;
      m.x += Math.sin(m.phase + m.drift) * 0.008 * dt;
      if (m.y < -0.05) m.y = 1.05;
      if (m.x < -0.05) m.x = 1.05;
      if (m.x > 1.05) m.x = -0.05;
      ctx.globalAlpha = (0.28 + Math.sin(m.phase * 2) * 0.16) * sunnyWeight;
      ctx.fillStyle = '#ffeaa7';
      ctx.beginPath();
      ctx.arc(m.x * viewportW, m.y * viewportH, m.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  // Weather Overlay: Windy (falling leaves & subtle breeze gusts)
  if (windyWeight > 0.01) {
    ctx.save();
    windGusts.forEach(g => {
      g.x += g.speed * dt;
      g.phase += dt * 2.2;
      if (g.x > 1.2) g.x = -0.25;
      const gx = g.x * viewportW;
      const gy = g.y * viewportH + Math.sin(g.phase) * 10;
      ctx.globalAlpha = 0.14 * windyWeight;
      ctx.strokeStyle = '#dff9fb';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + g.len * 0.5, gy - 7, gx + g.len, gy + 2);
      ctx.stroke();
    });

    windLeaves.forEach(lf => {
      lf.sway += dt * 2.5;
      lf.x += (lf.vx + Math.sin(lf.sway) * 0.025) * dt;
      lf.y += lf.vy * dt;
      lf.rot += lf.spin * dt;
      if (lf.x > 1.08) lf.x = -0.08;
      if (lf.y > 1.08) {
        lf.y = -0.08;
        lf.x = Math.random();
      }
      ctx.save();
      ctx.translate(lf.x * viewportW, lf.y * viewportH);
      ctx.rotate(lf.rot);
      ctx.globalAlpha = 0.78 * windyWeight;
      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.size, lf.size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();
  }

  // Weather Overlay: Gentle Rain (angled rain streaks, cool mist & grass puddle splashes)
  if (rainWeight > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(9, 132, 227, ${0.07 * rainWeight})`;
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.strokeStyle = 'rgba(129, 236, 236, 0.42)';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    rainDrops.forEach(drop => {
      drop.x -= drop.speed * 0.14 * dt;
      drop.y += drop.speed * dt;
      if (drop.y > 1.05) {
        drop.y = -0.05;
        drop.x = Math.random() * 1.15;
      }
      if (drop.x < -0.05) drop.x = 1.05;
      const rx = drop.x * viewportW;
      const ry = drop.y * viewportH;
      ctx.globalAlpha = 0.48 * rainWeight;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 3, ry + drop.len);
      ctx.stroke();
    });

    rainSplashes.forEach(sp => {
      sp.age += dt;
      if (sp.age >= sp.duration) {
        sp.age = 0;
        sp.gx = 0.4 + Math.random() * (gridSize - 0.8);
        sp.gy = 0.4 + Math.random() * (gridSize - 0.8);
      }
      const t = sp.age / sp.duration;
      const pos = gridToScreen(sp.gx, sp.gy);
      ctx.globalAlpha = (1 - t) * 0.45 * rainWeight;
      ctx.strokeStyle = '#81ecec';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, (3 + t * 8) * scale, (1.5 + t * 4) * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
  }

  // Weather Overlay: Heavy Rain & Thunderstorm (dense slanted downpour sheets & splashes; lightning renders in distant background sky)
  if (heavyRainWeight > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(14, 26, 54, ${(0.14 * heavyRainWeight).toFixed(3)})`;
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.strokeStyle = 'rgba(148, 210, 255, 0.56)';
    ctx.lineCap = 'round';
    stormRainDrops.forEach(drop => {
      drop.x -= drop.speed * 0.24 * dt;
      drop.y += drop.speed * dt;
      if (drop.y > 1.06) {
        drop.y = -0.06;
        drop.x = Math.random() * 1.24;
      }
      if (drop.x < -0.08) drop.x = 1.12;
      const rx = drop.x * viewportW;
      const ry = drop.y * viewportH;
      ctx.lineWidth = drop.width;
      ctx.globalAlpha = 0.62 * heavyRainWeight;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6.5, ry + drop.len);
      ctx.stroke();
    });

    stormSplashes.forEach(sp => {
      sp.age += dt;
      if (sp.age >= sp.duration) {
        sp.age = 0;
        sp.gx = 0.35 + Math.random() * (gridSize - 0.7);
        sp.gy = 0.35 + Math.random() * (gridSize - 0.7);
      }
      const t = sp.age / sp.duration;
      const pos = gridToScreen(sp.gx, sp.gy);
      ctx.globalAlpha = (1 - t) * 0.56 * heavyRainWeight;
      ctx.strokeStyle = '#a6dcff';
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, (3.6 + t * 9.5) * scale, (1.8 + t * 4.8) * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.restore();
  }

  // Weather Overlay: Seasonal Snowfall (soft winter mist & multi-depth drifting snowflakes)
  if (snowWeight > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(214, 238, 255, ${(0.06 * snowWeight).toFixed(3)})`;
    ctx.fillRect(0, 0, viewportW, viewportH);

    snowFlakes.forEach(fl => {
      fl.phase += dt * fl.driftFreq;
      fl.y += fl.speedY * dt;
      fl.x += Math.sin(fl.phase) * fl.driftAmp * dt;
      if (fl.y > 1.04) {
        fl.y = -0.04;
        fl.x = Math.random();
      }
      if (fl.x < -0.04) fl.x = 1.04;
      else if (fl.x > 1.04) fl.x = -0.04;

      const fx = fl.x * viewportW;
      const fy = fl.y * viewportH;
      if (fl.foreground) {
        ctx.globalAlpha = fl.alpha * 0.32 * snowWeight;
        ctx.fillStyle = '#dff2ff';
        ctx.beginPath();
        ctx.arc(fx, fy, fl.r * 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = fl.alpha * snowWeight;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx, fy, fl.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  // Cozy Twilight subtle starlit dusk aura
  if (twilightWeight > 0.01) {
    ctx.save();
    const duskGrad = ctx.createRadialGradient(
      viewportW * 0.5,
      viewportH * 0.35,
      30,
      viewportW * 0.5,
      viewportH * 0.5,
      Math.max(viewportW, viewportH) * 0.7
    );
    duskGrad.addColorStop(0, `rgba(162, 155, 254, ${0.06 * twilightWeight})`);
    duskGrad.addColorStop(1, 'rgba(13, 11, 26, 0)');
    ctx.fillStyle = duskGrad;
    ctx.fillRect(0, 0, viewportW, viewportH);
    ctx.restore();
  }

  // Rare Aurora Borealis drifting stardust motes & subtle emerald-violet night sheen
  if (auroraWeight > 0.01) {
    ctx.save();
    const auroraTint = ctx.createLinearGradient(0, 0, 0, viewportH);
    auroraTint.addColorStop(0, `rgba(0, 245, 212, ${(0.055 * auroraWeight).toFixed(3)})`);
    auroraTint.addColorStop(0.55, `rgba(162, 155, 254, ${(0.03 * auroraWeight).toFixed(3)})`);
    auroraTint.addColorStop(1, 'rgba(12, 24, 48, 0)');
    ctx.fillStyle = auroraTint;
    ctx.fillRect(0, 0, viewportW, viewportH);

    auroraMotes.forEach(m => {
      m.phase += dt * 1.65;
      m.y += m.speedY * dt;
      m.x += Math.sin(m.phase + m.drift) * 0.009 * dt;
      if (m.y < -0.04) m.y = 1.04;
      if (m.x < -0.04) m.x = 1.04;
      if (m.x > 1.04) m.x = -0.04;
      const twinkle = 0.25 + (Math.sin(m.phase * 2.6) + 1) * 0.32;
      ctx.globalAlpha = twinkle * auroraWeight;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x * viewportW, m.y * viewportH, m.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  // Subtle atmospheric skybox gradient overlay blending weather & time-of-day across the park
  ctx.save();
  const overlayGrad = ctx.createLinearGradient(0, 0, 0, viewportH);
  const topOverlayRgb = lerpRgb(skyTop, skyMid, 0.35);
  const botOverlayRgb = lerpRgb(skyBot, skyGlow, 0.25);
  const overlayTopAlpha =
    0.05 +
    0.05 * rainWeight +
    0.08 * heavyRainWeight +
    0.04 * twilightWeight +
    0.04 * snowWeight +
    0.05 * auroraWeight;
  const overlayBotAlpha =
    0.04 +
    0.05 * sunnyWeight +
    0.04 * windyWeight +
    0.05 * snowWeight +
    0.05 * auroraWeight +
    Math.min(0.06, skyGlowAlpha * 0.25);
  overlayGrad.addColorStop(0, rgbaStr(topOverlayRgb, overlayTopAlpha));
  overlayGrad.addColorStop(0.55, rgbaStr(skyMid, 0.02));
  overlayGrad.addColorStop(1, rgbaStr(botOverlayRgb, overlayBotAlpha));
  ctx.fillStyle = overlayGrad;
  ctx.fillRect(0, 0, viewportW, viewportH);
  ctx.restore();
}
