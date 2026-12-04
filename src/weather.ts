/**
 * Pure seasonal weather schedule & snow ground-cover simulation for PupperPark.
 *
 * Rules:
 * - Standard weather rotation (Feb 26 – Nov 24): Sunny (day) / Cozy Twilight (night), Windy, Gentle Rain.
 * - Winter Snow Season (Nov 25 – Feb 25 every year, inclusive): Snow joins the hourly rotation (~33% of hours).
 * - Snow sticks smoothly to the ground and park props during Snow weather, then lingers and melts away
 *   gradually once another weather begins.
 */

export type WeatherId = 'sunny' | 'windy' | 'rain' | 'heavyRain' | 'twilight' | 'snow' | 'aurora';

/** Local hours covered by an 8:00 PM – 3:00 AM Aurora night (7 full hours ending at 3:00 AM). */
export const AURORA_NIGHT_HOURS: readonly number[] = [20, 21, 22, 23, 0, 1, 2];

/** All-day Full Moon event bonuses (active 12:00 AM – 11:59 PM local time on Full Moon calendar days). */
export const FULL_MOON_BONE_MULT = 2.0;
export const FULL_MOON_MAGIC_ADD = 0.10;
export const FULL_MOON_SHINY_MULT = 1.5;

export const SYNODIC_MONTH_DAYS = 29.53058867;
const SYNODIC_MONTH_MS = SYNODIC_MONTH_DAYS * 86_400_000;
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
export const LUNAR_PRIMARY_HALF_WINDOW = 0.5 / SYNODIC_MONTH_DAYS;

// === TEMP: Full Moon Test Toggle (remove when done testing) ===
let debugForceFullMoon = false;
export function isDebugForceFullMoon(): boolean {
  return debugForceFullMoon;
}
export function setDebugForceFullMoon(enabled: boolean): void {
  debugForceFullMoon = Boolean(enabled);
}
// === END TEMP: Full Moon Test Toggle ===

/**
 * Pure lunar phase calculator anchored to local calendar noon so named phases
 * (including Full Moon) stay consistent across the entire local 24-hour calendar day.
 */
export function getLunarDayPhase(nowMs = Date.now()): {
  phase: number;
  illumination: number;
  dayPhase: number;
} {
  if (debugForceFullMoon) {
    return { phase: 0.5, illumination: 1, dayPhase: 0.5 };
  }
  const safeMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const raw = (safeMs - KNOWN_NEW_MOON_MS) / SYNODIC_MONTH_MS;
  const phase = ((raw % 1) + 1) % 1;
  const illumination = 0.5 * (1 - Math.cos(phase * Math.PI * 2));

  const localDate = new Date(safeMs);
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

  return { phase, illumination, dayPhase };
}

/** True for the entire local calendar day (12:00 AM – 11:59 PM) of a Full Moon. */
export function isFullMoonDay(nowMs = Date.now()): boolean {
  if (debugForceFullMoon) return true;
  const { dayPhase } = getLunarDayPhase(nowMs);
  return dayPhase >= 0.5 - LUNAR_PRIMARY_HALF_WINDOW && dayPhase < 0.5 + LUNAR_PRIMARY_HALF_WINDOW;
}

/** Returns 0 if today is a Full Moon day, otherwise the exact number of local calendar days until the next Full Moon. */
export function getDaysUntilNextFullMoon(nowMs = Date.now()): number {
  const safeMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  if (isFullMoonDay(safeMs)) return 0;
  const base = new Date(safeMs);
  for (let offset = 1; offset <= 32; offset++) {
    const candidateNoon = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate() + offset,
      12,
      0,
      0,
      0
    ).getTime();
    if (isFullMoonDay(candidateNoon)) return offset;
  }
  return 1;
}

/** Returns the active Full Moon event multipliers/bonuses for a given timestamp. */
export function getFullMoonBonuses(nowMs = Date.now()): {
  active: boolean;
  boneMult: number;
  magicAdd: number;
  shinyMult: number;
} {
  const active = isFullMoonDay(nowMs);
  return {
    active,
    boneMult: active ? FULL_MOON_BONE_MULT : 1,
    magicAdd: active ? FULL_MOON_MAGIC_ADD : 0,
    shinyMult: active ? FULL_MOON_SHINY_MULT : 1
  };
}

/** Returns the deterministic UTC-epoch hourly bucket index for a timestamp in milliseconds. */
export function getHourBucket(tsMs = Date.now()): number {
  return Math.floor(tsMs / 3_600_000);
}

function hashWeekSeed(seed: number): number {
  let x = (seed | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

/**
 * Returns the chosen day of week (0 = Sun .. 6 = Sat) for the single weekly Aurora night
 * belonging to the local Sunday–Saturday calendar week containing `dateOrMs`.
 */
export function getAuroraDayOfWeekForWeek(dateOrMs: Date | number): number {
  const d = dateOrMs instanceof Date ? dateOrMs : new Date(dateOrMs);
  const weekSunday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
  const weekSeed = Math.floor(
    Date.UTC(weekSunday.getFullYear(), weekSunday.getMonth(), weekSunday.getDate()) / 86400000
  );
  return hashWeekSeed(weekSeed) % 7;
}

/**
 * Returns the exact `[startBucket, endBucket)` hour-bucket range (8:00 PM → 3:00 AM local time)
 * for the single weekly Aurora night of the local Sunday–Saturday calendar week containing `dateOrMs`.
 *
 * Guarantees:
 * - Strictly 1 Aurora night per local calendar week (Sunday–Saturday).
 * - Can start on any day of the week (Sunday–Saturday), varying week to week.
 * - Runs continuously from 8:00 PM until 3:00 AM the next morning (wrapping cleanly past midnight).
 */
export function getAuroraWindowForWeek(dateOrMs: Date | number): { startBucket: number; endBucket: number } {
  const d = dateOrMs instanceof Date ? dateOrMs : new Date(dateOrMs);
  const weekSunday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
  const auroraDayOfWeek = getAuroraDayOfWeekForWeek(weekSunday);

  const startLocal = new Date(
    weekSunday.getFullYear(),
    weekSunday.getMonth(),
    weekSunday.getDate() + auroraDayOfWeek,
    20,
    0,
    0,
    0
  );
  const endLocal = new Date(
    weekSunday.getFullYear(),
    weekSunday.getMonth(),
    weekSunday.getDate() + auroraDayOfWeek + 1,
    3,
    0,
    0,
    0
  );
  return {
    startBucket: Math.floor(startLocal.getTime() / 3600000),
    endBucket: Math.floor(endLocal.getTime() / 3600000)
  };
}

/**
 * Returns true if the given hour bucket falls within that week's single 8:00 PM – 3:00 AM
 * nighttime Aurora window. Hours from 00:00–02:59 anchor to the evening that began at 20:00
 * the previous calendar day so Saturday-night auroras never split at midnight.
 */
export function isAuroraHourBucket(hourBucket: number): boolean {
  const h = Math.abs(Math.floor(hourBucket));
  const bucketDate = new Date(h * 3600000);
  const localHour = bucketDate.getHours();
  if (localHour >= 3 && localHour < 20) return false;

  const nightAnchor = localHour < 3
    ? new Date(bucketDate.getFullYear(), bucketDate.getMonth(), bucketDate.getDate() - 1, 20, 0, 0, 0)
    : new Date(bucketDate.getFullYear(), bucketDate.getMonth(), bucketDate.getDate(), 20, 0, 0, 0);

  const { startBucket, endBucket } = getAuroraWindowForWeek(nightAnchor);
  return h >= startBucket && h < endBucket;
}

/**
 * Returns true if the given local date falls within the annual Snow Season:
 * November 25 through February 25 (inclusive), wrapping cleanly across New Year's.
 */
export function isSnowSeason(dateOrMs: Date | number): boolean {
  const d = dateOrMs instanceof Date ? dateOrMs : new Date(dateOrMs);
  const month = d.getMonth(); // 0 = Jan, 1 = Feb, ..., 10 = Nov, 11 = Dec
  const day = d.getDate();
  return (month === 10 && day >= 25) || month === 11 || month === 0 || (month === 1 && day <= 25);
}

/** Deterministic hourly weather selection matching local time-of-day, weekly Aurora, and winter Snow Season. */
export function getWeatherIdForHour(hourBucket: number): WeatherId {
  const h = Math.abs(Math.floor(hourBucket));
  if (isAuroraHourBucket(h)) {
    return 'aurora';
  }
  const bucketDate = new Date(h * 3600000);

  const localHour = bucketDate.getHours();
  const isTwilightHours = localHour >= 18 || localHour < 6;
  const primaryClearWeather: WeatherId = isTwilightHours ? 'twilight' : 'sunny';

  if (isSnowSeason(bucketDate)) {
    const winterRoll = ((h * 2654435761) >>> 16) % 9;
    if (winterRoll === 0 || winterRoll === 3 || winterRoll === 6) {
      return primaryClearWeather;
    }
    if (winterRoll === 1 || winterRoll === 4 || winterRoll === 7) {
      return 'snow';
    }
    if (winterRoll === 2) return 'windy';
    if (winterRoll === 5) return 'rain';
    return 'heavyRain';
  }

  const roll = ((h * 2654435761) >>> 16) % 8;
  if (roll === 0 || roll === 3 || roll === 6) {
    return primaryClearWeather;
  }
  if (roll === 1 || roll === 5) {
    return 'windy';
  }
  if (roll === 2 || roll === 4) {
    return 'rain';
  }
  return 'heavyRain';
}

/**
 * Compute initial ground/prop snow cover (0..1) on app load so active Snow already has a fresh
 * winter coat and a recently finished Snow hour leaves a softly melting dusting behind.
 */
export function computeInitialSnowCover(nowMs: number): number {
  const currentBucket = Math.floor(nowMs / 3600000);
  const currentWeather = getWeatherIdForHour(currentBucket);
  const minsIntoHour = Math.max(0, (nowMs - currentBucket * 3600000) / 60000);

  if (currentWeather === 'snow') {
    // Starts visibly frosted immediately and reaches full snow blanket within ~2.5 minutes of the hour
    return Math.min(1, 0.35 + (minsIntoHour / 2.5) * 0.65);
  }

  const prevWeather = getWeatherIdForHour(currentBucket - 1);
  if (prevWeather === 'snow' && minsIntoHour < 10) {
    // Lingering snow softly melting away if loaded shortly after Snow ended
    return Math.max(0, (1 - minsIntoHour / 10) * 0.72);
  }

  return 0;
}

/**
 * Advance ground & prop snow accumulation/melting smoothly per frame.
 * - Builds up from 0 -> 1 over ~28s while Snow is active.
 * - Lingers and melts gradually after Snow ends (~26s in Heavy Rain, ~38s in Rain, ~45s in Sunny, ~55s in Windy, ~65s in Twilight, ~70s in Aurora).
 */
export function stepSnowCover(
  currentCover: number,
  activeWeather: WeatherId,
  dtSeconds: number
): number {
  const dt = Math.max(0, Math.min(2, dtSeconds));
  const clamped = Math.max(0, Math.min(1, Number.isFinite(currentCover) ? currentCover : 0));

  if (activeWeather === 'snow') {
    const next = clamped + dt / 28;
    return next >= 0.998 ? 1 : next;
  }

  if (clamped <= 0) return 0;

  let meltDurationSec = 50;
  if (activeWeather === 'heavyRain') meltDurationSec = 26;
  else if (activeWeather === 'rain') meltDurationSec = 38;
  else if (activeWeather === 'sunny') meltDurationSec = 45;
  else if (activeWeather === 'windy') meltDurationSec = 55;
  else if (activeWeather === 'twilight') meltDurationSec = 65;
  else if (activeWeather === 'aurora') meltDurationSec = 70;

  const next = clamped - dt / meltDurationSec;
  return next <= 0.002 ? 0 : next;
}
