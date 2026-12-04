import { describe, it, expect } from 'vitest';
import {
  addAwakeMs,
  buildOfflineTimelineSlices,
  computeAwakeElapsedMs,
  isOvernightRestAt,
  type OfflineTimelineInput
} from '../offlineSim';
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
        getCozyFloorAt: () => 40,
        pauseOvernightRest: false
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

  it('splits exactly on Happy Snaps +10% Bone Yield expiration', () => {
    const startMs = new Date(2026, 5, 15, 12, 0, 0, 0).getTime();
    const snapsUntil = startMs + 6 * 60_000; // 6 minutes left on Happy Snaps
    const endMs = startMs + 20 * 60_000;

    const res = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs,
        endMs,
        initialMood: 70,
        freeSnapsUntil: snapsUntil,
        getCozyFloorAt: () => 50
      })
    );

    const activeSec = res.slices
      .filter(s => s.freeSnapsActive)
      .reduce((sum, s) => sum + s.durationSec, 0);
    const inactiveSec = res.slices
      .filter(s => !s.freeSnapsActive)
      .reduce((sum, s) => sum + s.durationSec, 0);

    expect(activeSec).toBeCloseTo(360, 1);
    expect(inactiveSec).toBeCloseTo(840, 1);
  });

  it('ramps treat-appetite decay from Satisfied to Hungry (1.5x) to Craving (2.25x & -15% floor)', () => {
    const startMs = new Date(2026, 5, 15, 12, 0, 0, 0).getTime();
    const endMs = startMs + 9 * 3_600_000; // 9 hours away from 100% Ecstatic, 50% Cozy Floor
    const res = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs,
        endMs,
        initialMood: 100,
        moodCap: 100,
        ecstaticAwayFullHours: 1,
        awayFullDecayHours: 9,
        getCozyFloorAt: () => 50,
        treatCare: {
          lastTreatAtMs: startMs,
          satisfiedMs: 2 * 3_600_000,
          hungryMs: 6 * 3_600_000,
          hungryDecayMult: 1.5,
          cravingDecayMult: 2.25,
          cravingFloorDrop: 15,
          minCravingFloor: 20,
          floorRecoveryPerSec: 0.2
        }
      })
    );

    const satisfiedSec = res.slices
      .filter(s => s.appetiteState === 'satisfied')
      .reduce((sum, s) => sum + s.durationSec, 0);
    const hungrySec = res.slices
      .filter(s => s.appetiteState === 'hungry')
      .reduce((sum, s) => sum + s.durationSec, 0);
    const cravingSec = res.slices
      .filter(s => s.appetiteState === 'craving')
      .reduce((sum, s) => sum + s.durationSec, 0);

    expect(satisfiedSec).toBeCloseTo(2 * 3600, 1);
    expect(hungrySec).toBeCloseTo(4 * 3600, 1);
    expect(cravingSec).toBeCloseTo(3 * 3600, 1);
    // 50% Cozy Floor - 15% Craving drop = 35% effective floor reached before 9h ends
    expect(res.endMood).toBeCloseTo(35, 3);
    expect(res.slices.some(s => s.appetiteState === 'craving' && s.effectiveFloor === 35)).toBe(true);
  });

  it('enforces the 20% minimum happiness floor even when Cozy Floor is 30% and pack is Craving', () => {
    const startMs = new Date(2026, 5, 15, 12, 0, 0, 0).getTime();
    const endMs = startMs + 12 * 3_600_000;
    const res = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs,
        endMs,
        initialMood: 60,
        moodCap: 70,
        ecstaticUnlocked: false,
        ecstaticAwayFullHours: 1,
        awayFullDecayHours: 9,
        getCozyFloorAt: () => 30,
        treatCare: {
          lastTreatAtMs: startMs,
          satisfiedMs: 2 * 3_600_000,
          hungryMs: 6 * 3_600_000,
          hungryDecayMult: 1.5,
          cravingDecayMult: 2.25,
          cravingFloorDrop: 15,
          minCravingFloor: 20,
          floorRecoveryPerSec: 0.2
        }
      })
    );

    expect(res.endMood).toBeCloseTo(20, 3);
  });

  it('keeps pack Satisfied while shop treats run and matches continuous evolution across offline cap splits', () => {
    const startMs = new Date(2026, 5, 15, 12, 0, 0, 0).getTime();
    const capMs = startMs + 5 * 3_600_000;
    const endMs = startMs + 10 * 3_600_000;
    const treatCareBase = {
      satisfiedMs: 2 * 3_600_000,
      hungryMs: 6 * 3_600_000,
      hungryDecayMult: 1.5,
      cravingDecayMult: 2.25,
      cravingFloorDrop: 15,
      minCravingFloor: 20,
      floorRecoveryPerSec: 0.2
    };

    const continuous = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs,
        endMs,
        initialMood: 85,
        ecstaticAwayFullHours: 1,
        awayFullDecayHours: 9,
        treatRemainingSec: { cup: 0, feast: 3600, bacon: 0, kong: 0, xp: 0 }, // 1h Feast
        getCozyFloorAt: () => 50,
        treatCare: { ...treatCareBase, lastTreatAtMs: startMs }
      })
    );

    const part1 = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs,
        endMs: capMs,
        initialMood: 85,
        ecstaticAwayFullHours: 1,
        awayFullDecayHours: 9,
        treatRemainingSec: { cup: 0, feast: 3600, bacon: 0, kong: 0, xp: 0 },
        getCozyFloorAt: () => 50,
        treatCare: { ...treatCareBase, lastTreatAtMs: startMs }
      })
    );
    expect(part1.endLastTreatAtMs).toBeCloseTo(startMs + 3_600_000, 1);

    const part2 = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs: capMs,
        endMs,
        initialMood: part1.endMood,
        ecstaticAwayFullHours: 1,
        awayFullDecayHours: 9,
        treatRemainingSec: { cup: 0, feast: 0, bacon: 0, kong: 0, xp: 0 },
        getCozyFloorAt: () => 50,
        treatCare: { ...treatCareBase, lastTreatAtMs: part1.endLastTreatAtMs }
      })
    );

    expect(part2.endMood).toBeCloseTo(continuous.endMood, 4);
    expect(part2.endLastTreatAtMs).toBeCloseTo(continuous.endLastTreatAtMs, 1);
  });

  it('pauses both mood decay and hunger completely during Overnight Rest (10 PM – 7 AM) and resumes at 7 AM', () => {
    const startMs = new Date(2026, 5, 15, 22, 0, 0, 0).getTime(); // 10:00 PM
    const wakeMs = new Date(2026, 5, 16, 7, 0, 0, 0).getTime();   // 7:00 AM next day (9h sleep)
    const morningMs = new Date(2026, 5, 16, 10, 0, 0, 0).getTime(); // 10:00 AM (3h awake after 7 AM)

    expect(isOvernightRestAt(startMs)).toBe(true);
    expect(isOvernightRestAt(new Date(2026, 5, 16, 6, 59, 0, 0).getTime())).toBe(true);
    expect(isOvernightRestAt(wakeMs)).toBe(false);
    expect(computeAwakeElapsedMs(startMs, wakeMs)).toBe(0);
    expect(computeAwakeElapsedMs(startMs, morningMs)).toBe(3 * 3_600_000);
    expect(addAwakeMs(startMs, 2 * 3_600_000)).toBe(new Date(2026, 5, 16, 9, 0, 0, 0).getTime());

    const treatCare = {
      lastTreatAtMs: startMs,
      satisfiedMs: 2 * 3_600_000,
      hungryMs: 6 * 3_600_000,
      hungryDecayMult: 1.5,
      cravingDecayMult: 2.25,
      cravingFloorDrop: 15,
      minCravingFloor: 20,
      floorRecoveryPerSec: 0.2
    };

    // Pure overnight sleep (10 PM – 7 AM): zero mood drop, zero hunger progression
    const sleepOnly = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs,
        endMs: wakeMs,
        initialMood: 96,
        moodCap: 100,
        ecstaticAwayFullHours: 1,
        awayFullDecayHours: 9,
        getCozyFloorAt: () => 50,
        treatCare
      })
    );
    expect(sleepOnly.endMood).toBeCloseTo(96, 5);
    expect(sleepOnly.slices.every(s => s.overnightRest)).toBe(true);
    expect(sleepOnly.slices.every(s => s.appetiteState === 'satisfied')).toBe(true);

    // Away from 10 PM until 10 AM: 0 decay until 7 AM, then Satisfied 7–9 AM and Hungry 9–10 AM
    const sleepPlusMorning = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs,
        endMs: morningMs,
        initialMood: 96,
        moodCap: 100,
        ecstaticAwayFullHours: 1,
        awayFullDecayHours: 9,
        getCozyFloorAt: () => 50,
        treatCare
      })
    );
    const overnightSec = sleepPlusMorning.slices
      .filter(s => s.overnightRest)
      .reduce((sum, s) => sum + s.durationSec, 0);
    const awakeSatisfiedSec = sleepPlusMorning.slices
      .filter(s => !s.overnightRest && s.appetiteState === 'satisfied')
      .reduce((sum, s) => sum + s.durationSec, 0);
    const awakeHungrySec = sleepPlusMorning.slices
      .filter(s => !s.overnightRest && s.appetiteState === 'hungry')
      .reduce((sum, s) => sum + s.durationSec, 0);

    expect(overnightSec).toBeCloseTo(9 * 3600, 1);
    expect(awakeSatisfiedSec).toBeCloseTo(2 * 3600, 1);
    expect(awakeHungrySec).toBeCloseTo(1 * 3600, 1);
    expect(sleepPlusMorning.endMood).toBeLessThan(96);
    expect(sleepPlusMorning.endMood).toBeGreaterThan(70);
  });

  it('preserves exact continuity when split across Overnight Rest and pre-bedtime unfed time', () => {
    const fedAt = new Date(2026, 5, 15, 21, 0, 0, 0).getTime();   // Fed 9:00 PM (1h before rest)
    const capMs = new Date(2026, 5, 16, 4, 0, 0, 0).getTime();    // Split mid-sleep at 4:00 AM
    const endMs = new Date(2026, 5, 16, 10, 0, 0, 0).getTime();   // Return 10:00 AM (1h + 3h = 4h awake)
    const treatCareBase = {
      satisfiedMs: 2 * 3_600_000,
      hungryMs: 6 * 3_600_000,
      hungryDecayMult: 1.5,
      cravingDecayMult: 2.25,
      cravingFloorDrop: 15,
      minCravingFloor: 20,
      floorRecoveryPerSec: 0.2
    };

    const continuous = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs: fedAt,
        endMs,
        initialMood: 90,
        ecstaticAwayFullHours: 1,
        awayFullDecayHours: 9,
        getCozyFloorAt: () => 50,
        treatCare: { ...treatCareBase, lastTreatAtMs: fedAt }
      })
    );

    const part1 = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs: fedAt,
        endMs: capMs,
        initialMood: 90,
        ecstaticAwayFullHours: 1,
        awayFullDecayHours: 9,
        getCozyFloorAt: () => 50,
        treatCare: { ...treatCareBase, lastTreatAtMs: fedAt }
      })
    );
    const part2 = buildOfflineTimelineSlices(
      makeBaseInput({
        startMs: capMs,
        endMs,
        initialMood: part1.endMood,
        ecstaticAwayFullHours: 1,
        awayFullDecayHours: 9,
        getCozyFloorAt: () => 50,
        treatCare: { ...treatCareBase, lastTreatAtMs: part1.endLastTreatAtMs }
      })
    );

    expect(part2.endMood).toBeCloseTo(continuous.endMood, 4);
    // 9–10 PM (1h Satisfied) + 7–8 AM (1h Satisfied) = 2h Satisfied; 8–10 AM = 2h Hungry; 0 Craving
    const awakeHungrySec = continuous.slices
      .filter(s => !s.overnightRest && s.appetiteState === 'hungry')
      .reduce((sum, s) => sum + s.durationSec, 0);
    expect(awakeHungrySec).toBeCloseTo(2 * 3600, 1);
    expect(continuous.slices.some(s => s.appetiteState === 'craving')).toBe(false);
  });
});

