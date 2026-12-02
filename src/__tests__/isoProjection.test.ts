import { describe, expect, it } from 'vitest';
import { lerpNum, lerpRgb, rgbaStr } from '../render/isoProjection';
import {
  getMoonPhaseInfo,
  getTimeOfDayInfo,
  sampleTimeOfDaySky
} from '../render/skyWeatherRenderer';

describe('isoProjection helpers', () => {
  it('interpolates scalars and RGB tuples accurately', () => {
    expect(lerpNum(10, 20, 0.25)).toBeCloseTo(12.5);
    expect(lerpRgb([0, 100, 200], [100, 200, 0], 0.5)).toEqual([50, 150, 100]);
  });

  it('clamps alpha in rgbaStr', () => {
    expect(rgbaStr([12, 34, 56], 0.5)).toBe('rgba(12, 34, 56, 0.500)');
    expect(rgbaStr([12, 34, 56], -0.4)).toBe('rgba(12, 34, 56, 0.000)');
    expect(rgbaStr([12, 34, 56], 1.8)).toBe('rgba(12, 34, 56, 1.000)');
  });
});

describe('skyWeatherRenderer pure calculations', () => {
  it('classifies time-of-day buckets across the 24h cycle', () => {
    const mkLocal = (h: number, m = 0) => new Date(2026, 5, 15, h, m, 0).getTime();
    expect(getTimeOfDayInfo(mkLocal(6, 0)).name).toBe('Sunrise');
    expect(getTimeOfDayInfo(mkLocal(9, 30)).name).toBe('Morning');
    expect(getTimeOfDayInfo(mkLocal(14, 0)).name).toBe('Afternoon');
    expect(getTimeOfDayInfo(mkLocal(17, 30)).name).toBe('Sunset');
    expect(getTimeOfDayInfo(mkLocal(20, 0)).name).toBe('Dusk');
    expect(getTimeOfDayInfo(mkLocal(23, 0)).name).toBe('Night');
    expect(getTimeOfDayInfo(mkLocal(2, 0)).name).toBe('Night');
  });

  it('smoothly samples sky keyframes at midday and midnight', () => {
    const midday = sampleTimeOfDaySky(12.5);
    expect(midday.sunMix).toBe(1);
    expect(midday.starMix).toBe(0);

    const midnight = sampleTimeOfDaySky(0);
    expect(midnight.sunMix).toBe(0);
    expect(midnight.moonMix).toBe(1);
    expect(midnight.starMix).toBe(1);

    const sunriseBlend = sampleTimeOfDaySky(5.5);
    expect(sunriseBlend.sunMix).toBeGreaterThan(0.12);
    expect(sunriseBlend.sunMix).toBeLessThan(0.78);
  });

  it('returns valid lunar phase and illumination values', () => {
    const info = getMoonPhaseInfo(Date.UTC(2000, 0, 6, 18, 14, 0));
    expect(info.phase).toBeCloseTo(0, 4);
    expect(info.illumination).toBeCloseTo(0, 4);
    expect(info.name).toBe('New Moon');

    const fullApprox = getMoonPhaseInfo(Date.UTC(2000, 0, 21, 12, 0, 0));
    expect(fullApprox.illumination).toBeGreaterThan(0.95);
    expect(fullApprox.name).toBe('Full Moon');
  });
});
