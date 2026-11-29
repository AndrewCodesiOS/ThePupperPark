import { describe, it, expect } from 'vitest';
import { buildOfflineTimelineSlices, type OfflineTimelineInput } from '../offlineSim';
import { getHourBucket, getWeatherIdForHour } from '../weather';

function makeBaseInput(overrides?: Partial<OfflineTimelineInput>): OfflineTimelineInput {
  const startMs = new Date(2026, 0, 10, 10, 20, 0, 0).getTime(); // Jan 10, 10:20 AM local (snow season)
  const endMs = startMs + 4 * 3_600_000;
  return {
    startMs,
    endMs,
    initialMood: 60,
    moodCap: 100,
    ecstaticUnlocked: true,
    moodDecayMult: 1,
    ecstaticDecorDecayMult: 1,
    ecstaticAwayFullHours: 2,
    awayFullDecayHours: 24,
    treatTricklePerSec: 0.12,
    treatRemainingSec: { cup: 0, feast: 0, bacon: 0, kong: 0, xp: 0 },
    freshBallUntil: 0,
    freshFrisbeeUntil: 0,
    freshDuckUntil: 0,
    getCozyFloorAt: () => 40,
    ...overrides
  };
}

describe('Chronological Offline Timeline Simulator', () => {
  it('splits multi-hour away spans on exact hourly weather boundaries with zero lost time', () => {
    const startMs = new Date(2026, 0, 10, 10, 20, 0, 0).getTime(); // 10:20 AM
    const endMs = startMs + 6 * 3_600_000; // 4:20 PM (crosses 6 hourly boundaries)
    const res = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs,
        endMs,
        initialMood: 40,
        getCozyFloorAt: () => 40
      })
    );

    expect(res.slices.length).toBe(7); // 40m + 5x60m + 20m
    const totalSec = res.slices.reduce((sum, s) => sum + s.durationSec, 0);
    expect(totalSec).toBeCloseTo(6 * 3600, 3);

    for (let i = 0; i < res.slices.length; i++) {
      const s = res.slices[i];
      expect(s.weatherId).toBe(getWeatherIdForHour(getHourBucket(s.midMs)));
      if (i > 0) {
        expect(s.startMs).toBeCloseTo(res.slices[i - 1].endMs, 1);
      }
    }
  });

  it('credits Ecstatic, Joyful, Happy, and Cozy mood tiers sequentially as mood cools down', () => {
    const startMs = new Date(2026, 5, 15, 12, 0, 0, 0).getTime();
    const endMs = startMs + 24 * 3_600_000; // 24h away from 100% Ecstatic down to 40% Cozy Floor
    const res = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs,
        endMs,
        initialMood: 100,
        moodCap: 100,
        ecstaticUnlocked: true,
        getCozyFloorAt: () => 40
      })
    );

    const totalSec = res.slices.reduce((sum, s) => sum + s.durationSec, 0);
    expect(totalSec).toBeCloseTo(24 * 3600, 2);

    // First 2h cool from 100 -> 90 (Ecstatic), then 0.5 pts below 90 -> 89.5 (~14.4 min still Ecstatic)
    const ecstaticSec = res.slices
      .filter(s => Math.round(s.moodMid) >= 90)
      .reduce((sum, s) => sum + s.durationSec, 0);
    const joyfulSec = res.slices
      .filter(s => Math.round(s.moodMid) < 90 && s.moodMid >= 70)
      .reduce((sum, s) => sum + s.durationSec, 0);
    const happySec = res.slices
      .filter(s => s.moodMid >= 50 && s.moodMid < 70)
      .reduce((sum, s) => sum + s.durationSec, 0);
    const cozySec = res.slices
      .filter(s => s.moodMid < 50)
      .reduce((sum, s) => sum + s.durationSec, 0);

    // Exact math: 100->90 takes 2h; below 90, 50pt span over 24h = 0.48h/pt
    // Ecstatic (100->89.5): 2.24h = 8064s | Joyful (89.5->70): 9.36h = 33696s
    // Happy (70->50): 9.60h = 34560s | Cozy (50->44.167): 2.80h = 10080s
    expect(ecstaticSec).toBeCloseTo(8064, 0);
    expect(joyfulSec).toBeCloseTo(33696, 0);
    expect(happySec).toBeCloseTo(34560, 0);
    expect(cozySec).toBeCloseTo(10080, 0);
    expect(res.endMood).toBeCloseTo(90 - (22 / 24) * 50, 3);
  });

  it('pauses mood decay and trickles mood upward while treats are active, intersecting hourly boundaries', () => {
    const startMs = new Date(2026, 5, 15, 12, 50, 0, 0).getTime(); // 12:50 PM (10m before hour change)
    const endMs = startMs + 30 * 60_000; // 1:20 PM
    const res = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs,
        endMs,
        initialMood: 65,
        moodCap: 100,
        treatRemainingSec: { cup: 0, feast: 1200, bacon: 0, kong: 0, xp: 900 }, // 20m Feast, 15m XP Biscuit
        getCozyFloorAt: () => 40
      })
    );

    const xpSlices = res.slices.filter(s => s.xpTreatActive);
    const feastSlices = res.slices.filter(s => s.feastActive);
    const untreatedSlices = res.slices.filter(s => !s.feastActive && !s.xpTreatActive);

    expect(xpSlices.reduce((sum, s) => sum + s.durationSec, 0)).toBeCloseTo(900, 1);
    expect(feastSlices.reduce((sum, s) => sum + s.durationSec, 0)).toBeCloseTo(1200, 1);
    expect(untreatedSlices.reduce((sum, s) => sum + s.durationSec, 0)).toBeCloseTo(600, 1);

    // Mood should climb during the active treat slices (crossing 70% Joyful and reaching 100% cap)
    const peakMood = Math.max(...feastSlices.map(s => s.moodEnd));
    expect(peakMood).toBeGreaterThan(90);
    // And begin cooling only after the last treat expires
    const lastUntreated = untreatedSlices[untreatedSlices.length - 1];
    expect(lastUntreated.moodEnd).toBeLessThan(peakMood);
  });

  it('splits exactly on Fresh Toy expirations and updates Cozy Floor dynamically', () => {
    const startMs = new Date(2026, 5, 15, 12, 0, 0, 0).getTime();
    const ballEnd = startMs + 30 * 60_000;
    const duckEnd = startMs + 2 * 3_600_000;
    const endMs = startMs + 4 * 3_600_000;

    const res = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs,
        endMs,
        initialMood: 46,
        freshBallUntil: ballEnd,
        freshDuckUntil: duckEnd,
        getCozyFloorAt: (ts) => 40 + (ts < ballEnd ? 3 : 0) + (ts < duckEnd ? 3 : 0)
      })
    );

    const ballActiveSec = res.slices
      .filter(s => s.freshBallActive)
      .reduce((sum, s) => sum + s.durationSec, 0);
    const duckActiveSec = res.slices
      .filter(s => s.freshDuckActive)
      .reduce((sum, s) => sum + s.durationSec, 0);

    expect(ballActiveSec).toBeCloseTo(1800, 1);
    expect(duckActiveSec).toBeCloseTo(7200, 1);

    // Cozy Floor should be 46 while both Fresh Ball & Fresh Duck are active, 43 after Ball expires, 40 after Duck expires
    expect(res.slices[0].cozyFloor).toBe(46);
    const midDuckSlice = res.slices.find(s => !s.freshBallActive && s.freshDuckActive);
    const postDuckSlice = res.slices.find(s => !s.freshDuckActive);
    expect(midDuckSlice?.cozyFloor).toBe(43);
    expect(postDuckSlice?.cozyFloor).toBe(40);
  });

  it('matches continuous mood evolution when split at the offline reward cap', () => {
    const startMs = new Date(2026, 5, 15, 12, 0, 0, 0).getTime();
    const capMs = startMs + 24 * 3_600_000;
    const endMs = startMs + 36 * 3_600_000;

    const continuous = buildOfflineTimelineSlices(
      makeBaseInput({ startMs, endMs, initialMood: 98, getCozyFloorAt: () => 40 })
    );
    const part1 = buildOfflineTimelineSlices(
      makeBaseInput({ startMs, endMs: capMs, initialMood: 98, getCozyFloorAt: () => 40 })
    );
    const part2 = buildOfflineTimelineSlices(
      makeBaseInput({ startMs: capMs, endMs, initialMood: part1.endMood, getCozyFloorAt: () => 40 })
    );

    expect(part2.endMood).toBeCloseTo(continuous.endMood, 4);
  });
});
