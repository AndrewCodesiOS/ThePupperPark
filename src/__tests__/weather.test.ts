import { describe, expect, it } from 'vitest';
import {
  BREED_BY_KEY,
  BREED_LIST,
  getMatchingWeatherAffinity
} from '../breeds';
import {
  STARTER_SHINY_ODDS,
  getEffectiveRerollShinyOdds,
  getEffectiveSpawnShinyOdds
} from '../economy';
import { buildOfflineTimelineSlices } from '../offlineSim';
import { getMoonPhaseInfo } from '../render/skyWeatherRenderer';
import {
  AURORA_NIGHT_HOURS,
  FULL_MOON_BONE_MULT,
  FULL_MOON_MAGIC_ADD,
  FULL_MOON_SHINY_MULT,
  computeInitialSnowCover,
  getAuroraDayOfWeekForWeek,
  getAuroraWindowForWeek,
  getDaysUntilNextFullMoon,
  getFullMoonBonuses,
  getWeatherIdForHour,
  isAuroraHourBucket,
  isFullMoonDay,
  isSnowSeason,
  stepSnowCover
} from '../weather';

describe('Seasonal Snow Weather schedule (Nov 25 – Feb 25)', () => {
  it('enables Snow Season inclusively from Nov 25 through Feb 25 every year', () => {
    expect(isSnowSeason(new Date(2026, 10, 24, 23, 59))).toBe(false); // Nov 24
    expect(isSnowSeason(new Date(2026, 10, 25, 0, 0))).toBe(true);    // Nov 25
    expect(isSnowSeason(new Date(2026, 11, 25, 12, 0))).toBe(true);   // Dec 25
    expect(isSnowSeason(new Date(2026, 11, 31, 23, 59))).toBe(true);  // Dec 31
    expect(isSnowSeason(new Date(2027, 0, 1, 0, 0))).toBe(true);      // Jan 1
    expect(isSnowSeason(new Date(2027, 1, 25, 23, 59))).toBe(true);   // Feb 25
    expect(isSnowSeason(new Date(2027, 1, 26, 0, 0))).toBe(false);    // Feb 26
    expect(isSnowSeason(new Date(2028, 1, 29, 12, 0))).toBe(false);   // Leap-year Feb 29
    expect(isSnowSeason(new Date(2026, 6, 4, 15, 0))).toBe(false);    // Jul 4
  });

  it('mixes Snow into roughly a third of winter hours, includes Heavy Rain year-round, and allows rare (~5%) off-season Snow outside winter', () => {
    const winterStartBucket = Math.floor(new Date(2026, 11, 1, 0, 0).getTime() / 3600000);
    let winterSnowHours = 0;
    let winterStormHours = 0;
    const totalWinterHours = 240; // 10 days
    for (let i = 0; i < totalWinterHours; i++) {
      const w = getWeatherIdForHour(winterStartBucket + i);
      if (w === 'snow') winterSnowHours++;
      if (w === 'heavyRain') winterStormHours++;
    }
    expect(winterSnowHours).toBeGreaterThan(50);
    expect(winterSnowHours).toBeLessThan(110);
    expect(winterStormHours).toBeGreaterThan(10);

    const springStartBucket = Math.floor(new Date(2027, 2, 1, 0, 0).getTime() / 3600000);
    let springSnowHours = 0;
    let springStormHours = 0;
    for (let i = 0; i < 480; i++) {
      const w = getWeatherIdForHour(springStartBucket + i);
      if (w === 'snow') springSnowHours++;
      if (w === 'heavyRain') springStormHours++;
    }
    // Rare ~5% off-season Snowfall keeps Snow breeds & achievements accessible year-round
    expect(springSnowHours).toBeGreaterThanOrEqual(8);
    expect(springSnowHours).toBeLessThanOrEqual(45);
    expect(springStormHours).toBeGreaterThan(30);
  });
});

describe('Snow ground & prop accumulation and melting', () => {
  it('accumulates during Snow and melts gradually after Snow ends', () => {
    let cover = 0;
    for (let i = 0; i < 30; i++) {
      cover = stepSnowCover(cover, 'snow', 1);
    }
    expect(cover).toBe(1);

    // Heavy Rain melts fastest, then Rain, Sunny, Windy, Twilight
    const afterHeavyRain = stepSnowCover(1, 'heavyRain', 10);
    const afterRain = stepSnowCover(1, 'rain', 10);
    const afterSunny = stepSnowCover(1, 'sunny', 10);
    const afterWindy = stepSnowCover(1, 'windy', 10);
    const afterTwilight = stepSnowCover(1, 'twilight', 10);

    expect(afterHeavyRain).toBeLessThan(afterRain);
    expect(afterRain).toBeLessThan(afterSunny);
    expect(afterSunny).toBeLessThan(afterWindy);
    expect(afterWindy).toBeLessThan(afterTwilight);
    expect(afterHeavyRain).toBeGreaterThan(0.5);

    // Lingers for a bit then fades all the way to 0
    let melting = 1;
    for (let i = 0; i < 60; i++) {
      melting = stepSnowCover(melting, 'sunny', 1);
    }
    expect(melting).toBe(0);
  });

  it('starts frosted during an active Snow hour and softly lingering right after Snow ends', () => {
    const startBucket = Math.floor(new Date(2026, 11, 5, 0, 0).getTime() / 3600000);
    let snowBucket = -1;
    let postSnowBucket = -1;
    for (let i = 0; i < 240; i++) {
      const b = startBucket + i;
      if (getWeatherIdForHour(b) === 'snow' && getWeatherIdForHour(b + 1) !== 'snow') {
        snowBucket = b;
        postSnowBucket = b + 1;
        break;
      }
    }
    expect(snowBucket).toBeGreaterThan(0);

    const duringSnow = computeInitialSnowCover(snowBucket * 3600000 + 3 * 60000);
    expect(duringSnow).toBe(1);

    const twoMinsAfter = computeInitialSnowCover(postSnowBucket * 3600000 + 2 * 60000);
    expect(twoMinsAfter).toBeGreaterThan(0.4);
    expect(twoMinsAfter).toBeLessThan(0.75);

    const fifteenMinsAfter = computeInitialSnowCover(postSnowBucket * 3600000 + 15 * 60000);
    expect(fifteenMinsAfter).toBe(0);
  });
});

describe('Approved 8 Snow breed boosts (no honorable mentions)', () => {
  const expectedSnowBreeds = new Set([
    'pomeranian',
    'husky',
    'samoyed',
    'akita',
    'bernese',
    'greatPyrenees',
    'saintBernard',
    'russianBearDog'
  ]);

  it('gives Snow affinity to exactly the 8 approved breeds and no others', () => {
    const actualSnowBreeds = BREED_LIST
      .filter(b => getMatchingWeatherAffinity(b.trait, 'snow') !== null)
      .map(b => b.key);

    expect(new Set(actualSnowBreeds)).toEqual(expectedSnowBreeds);
    expect(getMatchingWeatherAffinity(BREED_BY_KEY.chowChow.trait, 'snow')).toBeNull();
    expect(getMatchingWeatherAffinity(BREED_BY_KEY.corgi.trait, 'snow')).toBeNull();
  });

  it('matches exact Snow and preserved Twilight trait values', () => {
    expect(getMatchingWeatherAffinity(BREED_BY_KEY.pomeranian.trait, 'snow')).toEqual({
      weather: 'snow',
      paceBonus: 0.18,
      boneBonus: 0.12
    });

    // Siberian Husky keeps Twilight AND gains Snow
    expect(getMatchingWeatherAffinity(BREED_BY_KEY.husky.trait, 'twilight')).toEqual({
      weather: 'twilight',
      magicAdd: 0.03,
      xpBonus: 0.2
    });
    expect(getMatchingWeatherAffinity(BREED_BY_KEY.husky.trait, 'snow')).toEqual({
      weather: 'snow',
      paceBonus: 0.25,
      magicAdd: 0.03,
      xpBonus: 0.2
    });

    expect(getMatchingWeatherAffinity(BREED_BY_KEY.samoyed.trait, 'snow')).toEqual({
      weather: 'snow',
      boneBonus: 0.22,
      xpBonus: 0.15
    });

    expect(getMatchingWeatherAffinity(BREED_BY_KEY.akita.trait, 'snow')).toEqual({
      weather: 'snow',
      boneBonus: 0.25,
      paceBonus: 0.15
    });

    expect(getMatchingWeatherAffinity(BREED_BY_KEY.bernese.trait, 'snow')).toEqual({
      weather: 'snow',
      boneBonus: 0.25,
      magicAdd: 0.04
    });

    // Great Pyrenees keeps Twilight AND gains matching Snow boost
    expect(getMatchingWeatherAffinity(BREED_BY_KEY.greatPyrenees.trait, 'twilight')).toEqual({
      weather: 'twilight',
      boneBonus: 0.3,
      magicAdd: 0.04
    });
    expect(getMatchingWeatherAffinity(BREED_BY_KEY.greatPyrenees.trait, 'snow')).toEqual({
      weather: 'snow',
      boneBonus: 0.3,
      magicAdd: 0.04
    });

    expect(getMatchingWeatherAffinity(BREED_BY_KEY.saintBernard.trait, 'snow')).toEqual({
      weather: 'snow',
      boneBonus: 0.32,
      xpBonus: 0.2
    });

    expect(getMatchingWeatherAffinity(BREED_BY_KEY.russianBearDog.trait, 'snow')).toEqual({
      weather: 'snow',
      boneBonus: 0.3,
      paceBonus: 0.18
    });
  });
});

describe('Rare weekly nighttime Aurora Borealis event', () => {
  it('occurs strictly once per calendar week, lasts the entire 8 PM – 3 AM night continuously, and varies across all 7 days', () => {
    // Scan 52 full Sunday–Saturday weeks anchored at 03:00 AM Sunday so Saturday-night auroras
    // (Saturday 8 PM – Sunday 3 AM) belong cleanly to their starting week's scan window.
    const startSunday3am = new Date(2026, 0, 4, 3, 0, 0, 0);
    const seenDaysOfWeek = new Set<number>();

    for (let week = 0; week < 52; week++) {
      const weekStart = new Date(
        startSunday3am.getFullYear(),
        startSunday3am.getMonth(),
        startSunday3am.getDate() + week * 7,
        3, 0, 0, 0
      );
      const nextWeekStart = new Date(
        startSunday3am.getFullYear(),
        startSunday3am.getMonth(),
        startSunday3am.getDate() + (week + 1) * 7,
        3, 0, 0, 0
      );

      const startBucket = Math.floor(weekStart.getTime() / 3600000);
      const endBucket = Math.floor(nextWeekStart.getTime() / 3600000);
      const expectedWindow = getAuroraWindowForWeek(weekStart);

      const auroraBuckets: number[] = [];
      for (let b = startBucket; b < endBucket; b++) {
        if (getWeatherIdForHour(b) === 'aurora') {
          auroraBuckets.push(b);
          expect(isAuroraHourBucket(b)).toBe(true);
        }
      }

      // Strictly 1 contiguous 8 PM – 3 AM night window per week
      expect(auroraBuckets.length).toBe(expectedWindow.endBucket - expectedWindow.startBucket);
      expect(auroraBuckets.length).toBeGreaterThanOrEqual(6); // handles spring-forward DST
      expect(auroraBuckets.length).toBeLessThanOrEqual(8);    // handles fall-back DST
      expect(auroraBuckets[0]).toBe(expectedWindow.startBucket);
      expect(auroraBuckets[auroraBuckets.length - 1]).toBe(expectedWindow.endBucket - 1);

      // Every hour inside the Aurora run must be contiguous and within 8 PM – 2:59 AM
      for (let i = 0; i < auroraBuckets.length; i++) {
        if (i > 0) expect(auroraBuckets[i]).toBe(auroraBuckets[i - 1] + 1);
        const hr = new Date(auroraBuckets[i] * 3600000).getHours();
        expect(AURORA_NIGHT_HOURS).toContain(hr);
      }

      // Starts at 8:00 PM local time and ends cleanly at 3:00 AM local time
      const startDate = new Date(expectedWindow.startBucket * 3600000);
      const endDate = new Date(expectedWindow.endBucket * 3600000);
      expect(startDate.getHours()).toBe(20);
      expect(endDate.getHours()).toBe(3);
      expect(getWeatherIdForHour(expectedWindow.startBucket - 1)).not.toBe('aurora');
      expect(getWeatherIdForHour(expectedWindow.endBucket)).not.toBe('aurora');

      seenDaysOfWeek.add(getAuroraDayOfWeekForWeek(weekStart));
    }

    // Over 52 weeks, Aurora nights should land across all 7 days of the week (Sun–Sat)
    expect(seenDaysOfWeek.size).toBe(7);
  });

  it('doubles Shiny odds on spawn and reroll during Aurora (while respecting the 50% cap)', () => {
    const baseSpawn = getEffectiveSpawnShinyOdds(false, 0, 1);
    const auroraSpawn = getEffectiveSpawnShinyOdds(false, 0, 2);
    expect(auroraSpawn).toBeCloseTo(baseSpawn * 2, 10);

    const manorReroll = getEffectiveRerollShinyOdds(true, 0.25, 1);
    const auroraManorReroll = getEffectiveRerollShinyOdds(true, 0.25, 2);
    expect(auroraManorReroll).toBeCloseTo(manorReroll * 2, 10);

    // Extreme multiplier still respects the 50% safety cap
    expect(getEffectiveRerollShinyOdds(true, 2.0, 500)).toBe(0.5);
  });
});

describe('All-day Full Moon event & Shiny odds stacking', () => {
  it('stays consistent for the entire local calendar day (12:00 AM – 11:59 PM) and matches skyWeatherRenderer', () => {
    // Scan a 35-day window to find a Full Moon day
    const start = new Date(2026, 5, 1, 12, 0, 0, 0);
    let fullMoonDate: Date | null = null;
    for (let d = 0; d < 35; d++) {
      const candidate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + d, 12, 0, 0, 0);
      if (isFullMoonDay(candidate.getTime())) {
        fullMoonDate = candidate;
        break;
      }
    }
    expect(fullMoonDate).not.toBeNull();
    const fm = fullMoonDate!;

    // Must be active from 00:00:00 to 23:59:59 local time and match getMoonPhaseInfo().name === 'Full Moon'
    for (const [h, m, s] of [[0, 0, 0], [6, 30, 0], [12, 0, 0], [19, 45, 0], [23, 59, 59]]) {
      const ts = new Date(fm.getFullYear(), fm.getMonth(), fm.getDate(), h, m, s, 0).getTime();
      expect(isFullMoonDay(ts)).toBe(true);
      expect(getMoonPhaseInfo(ts).name).toBe('Full Moon');
      expect(getDaysUntilNextFullMoon(ts)).toBe(0);
      expect(getFullMoonBonuses(ts)).toEqual({
        active: true,
        boneMult: FULL_MOON_BONE_MULT,
        magicAdd: FULL_MOON_MAGIC_ADD,
        shinyMult: FULL_MOON_SHINY_MULT
      });
    }

    // Day immediately before must be 1 day away and inactive
    const prevDay = new Date(fm.getFullYear(), fm.getMonth(), fm.getDate() - 1, 23, 59, 0, 0).getTime();
    expect(isFullMoonDay(prevDay)).toBe(false);
    expect(getDaysUntilNextFullMoon(prevDay)).toBe(1);
    expect(getFullMoonBonuses(prevDay)).toEqual({
      active: false,
      boneMult: 1,
      magicAdd: 0,
      shinyMult: 1
    });

    // Day immediately after must be inactive and ~29-30 days away
    const nextDay = new Date(fm.getFullYear(), fm.getMonth(), fm.getDate() + 1, 0, 1, 0, 0).getTime();
    expect(isFullMoonDay(nextDay)).toBe(false);
    const daysAfter = getDaysUntilNextFullMoon(nextDay);
    expect(daysAfter).toBeGreaterThanOrEqual(28);
    expect(daysAfter).toBeLessThanOrEqual(30);
  });

  it('stacks Full Moon 1.5x Shiny odds multiplicatively with Manor, Prestige (3x cap), and Aurora (2x)', () => {
    // Starter odds: 1/325 per choice across 3 picks => ~1 in 108.67 chance of at least one shiny starter
    expect(STARTER_SHINY_ODDS).toBeCloseTo(1 / 325, 10);
    const atLeastOneStarterShiny = 1 - Math.pow(1 - STARTER_SHINY_ODDS, 3);
    expect(1 / atLeastOneStarterShiny).toBeCloseTo(108.67, 1);

    // Base Full Moon Adopt: (1/650) * 1.5 = 1 / 433.33
    const baseFmAdopt = getEffectiveSpawnShinyOdds(false, 0, 1, FULL_MOON_SHINY_MULT);
    expect(Math.round(1 / baseFmAdopt)).toBe(433);

    // Manor + Full Moon Adopt: (1/458) * 1.5 = 1 / 305.33
    const manorFmAdopt = getEffectiveSpawnShinyOdds(true, 0, 1, FULL_MOON_SHINY_MULT);
    expect(Math.round(1 / manorFmAdopt)).toBe(305);

    // Max Prestige (3x) + Manor + Full Moon + Aurora (2x) Adopt: (1/458) * 3 * 2 * 1.5 = 1 / 50.89 -> 1 in 51
    const maxStackAdopt = getEffectiveSpawnShinyOdds(true, 2.0, 2, FULL_MOON_SHINY_MULT);
    expect(Math.round(1 / maxStackAdopt)).toBe(51);

    // Max Prestige (3x) + Manor + Full Moon + Aurora (2x) Reroll: (1/916) * 3 * 2 * 1.5 = 1 / 101.78 -> 1 in 102
    const maxStackReroll = getEffectiveRerollShinyOdds(true, 2.0, 2, FULL_MOON_SHINY_MULT);
    expect(Math.round(1 / maxStackReroll)).toBe(102);
  });

  it('splits offline timeline slices cleanly at local midnight when crossing into or out of a Full Moon day', () => {
    // Find a Full Moon day
    const start = new Date(2026, 5, 1, 12, 0, 0, 0);
    let fm: Date | null = null;
    for (let d = 0; d < 35; d++) {
      const candidate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + d, 12, 0, 0, 0);
      if (isFullMoonDay(candidate.getTime())) {
        fm = candidate;
        break;
      }
    }
    expect(fm).not.toBeNull();
    const midnightStart = new Date(fm!.getFullYear(), fm!.getMonth(), fm!.getDate(), 0, 0, 0, 0).getTime();
    const beforeMs = midnightStart - 3 * 3_600_000; // 9:00 PM day before
    const afterMs = midnightStart + 3 * 3_600_000;  // 3:00 AM Full Moon day

    const result = buildOfflineTimelineSlices({
      startMs: beforeMs,
      endMs: afterMs,
      initialMood: 60,
      moodCap: 90,
      ecstaticUnlocked: false,
      moodDecayMult: 1,
      ecstaticDecorDecayMult: 1,
      ecstaticAwayFullHours: 1,
      awayFullDecayHours: 9,
      treatTricklePerSec: 0,
      treatRemainingSec: { cup: 0, feast: 0, bacon: 0, kong: 0, xp: 0 },
      freshBallUntil: 0,
      freshFrisbeeUntil: 0,
      freshDuckUntil: 0,
      getCozyFloorAt: () => 30
    });

    const preSlices = result.slices.filter(s => s.endMs <= midnightStart + 1);
    const postSlices = result.slices.filter(s => s.startMs >= midnightStart - 1);
    expect(preSlices.length).toBeGreaterThan(0);
    expect(postSlices.length).toBeGreaterThan(0);
    expect(preSlices.every(s => s.fullMoonActive === false)).toBe(true);
    expect(postSlices.every(s => s.fullMoonActive === true)).toBe(true);
  });
});
