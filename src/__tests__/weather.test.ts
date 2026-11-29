import { describe, expect, it } from 'vitest';
import {
  BREED_BY_KEY,
  BREED_LIST,
  getMatchingWeatherAffinity
} from '../breeds';
import {
  getEffectiveRerollShinyOdds,
  getEffectiveSpawnShinyOdds
} from '../economy';
import {
  AURORA_NIGHT_HOURS,
  computeInitialSnowCover,
  getAuroraDayOfWeekForWeek,
  getAuroraWindowForWeek,
  getWeatherIdForHour,
  isAuroraHourBucket,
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

  it('mixes Snow into roughly a third of winter hours, includes Heavy Rain year-round, and never snows outside winter', () => {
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
    let springStormHours = 0;
    for (let i = 0; i < 480; i++) {
      const w = getWeatherIdForHour(springStartBucket + i);
      expect(w).not.toBe('snow');
      if (w === 'heavyRain') springStormHours++;
    }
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
