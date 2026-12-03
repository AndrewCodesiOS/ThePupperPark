import { describe, expect, it } from 'vitest';
import {
  EMPTY_BEAUTY_SNAPSHOT,
  computeConsecutiveFullCheckInStreak,
  computeParkBeautyPoints,
  computeWeeklyParkScore,
  createEmptyWeeklyParkScoreState,
  getParkScoreTier,
  getSundayWeekKey,
  getSundayWeekStartMs,
  getWeekDateKeys,
  getWeeklyMagicReward,
  integrateHappinessSegment,
  sanitizeWeeklyParkScoreState,
  type ParkScoreBeautySnapshot,
  type ParkScorePersonalBest
} from '../parkScore';
import { buildPrestigedState } from '../prestige';

function localMs(year: number, month1Based: number, day: number, hour = 0, min = 0, sec = 0): number {
  return new Date(year, month1Based - 1, day, hour, min, sec, 0).getTime();
}

describe('Weekly Park Score engine', () => {
  it('computes time-weighted average happiness across live and away segments', () => {
    // Sunday Nov 29, 2026
    const sunNoon = localMs(2026, 11, 29, 12, 0, 0);
    let ws = createEmptyWeeklyParkScoreState(sunNoon);
    let best: ParkScorePersonalBest = { highestParkScore: 0, highestParkScoreTier: 'starter', highestParkScoreWeekKey: '' };

    // 1 hour at 90% happiness
    const r1 = integrateHappinessSegment(ws, sunNoon, sunNoon + 3600 * 1000, 90, EMPTY_BEAUTY_SNAPSHOT, best);
    ws = r1.weeklyState;
    best = r1.personalBest;

    // 3 hours away at 50% happiness
    const r2 = integrateHappinessSegment(
      ws,
      sunNoon + 3600 * 1000,
      sunNoon + 4 * 3600 * 1000,
      50,
      EMPTY_BEAUTY_SNAPSHOT,
      best
    );
    ws = r2.weeklyState;

    const breakdown = computeWeeklyParkScore(ws, EMPTY_BEAUTY_SNAPSHOT, 50, sunNoon + 4 * 3600 * 1000);
    // (1*90 + 3*50) / 4 = 60% -> 240 / 400 pts
    expect(breakdown.avgHappiness).toBeCloseTo(60, 4);
    expect(breakdown.happinessPoints).toBe(240);
    expect(breakdown.totalScore).toBe(240);
    expect(breakdown.tier.id).toBe('bronze');
  });

  it('scores 3x daily check-in days and consecutive 2..7 day streak bonuses accurately', () => {
    const sunStart = localMs(2026, 11, 29, 9, 0, 0);
    const weekKey = getSundayWeekKey(sunStart);
    const days = getWeekDateKeys(weekKey);
    expect(days).toHaveLength(7);

    // 1 day -> 0 streak bonus
    expect(computeConsecutiveFullCheckInStreak({ [days[0]]: 3 }, weekKey)).toEqual({
      fullDays: 1,
      bestStreak: 1,
      streakBonusPoints: 0
    });

    // Broken streak: Sun, Mon (2d), skip Tue, Wed, Thu, Fri (3d) -> best streak = 3 (+30), total fullDays = 5
    const mixed = {
      [days[0]]: 3,
      [days[1]]: 4,
      [days[2]]: 2, // only 2 check-ins -> breaks streak
      [days[3]]: 3,
      [days[4]]: 3,
      [days[5]]: 3
    };
    expect(computeConsecutiveFullCheckInStreak(mixed, weekKey)).toEqual({
      fullDays: 5,
      bestStreak: 3,
      streakBonusPoints: 30
    });

    // Perfect 7-day streak -> 7 full days (+140) + 7d streak bonus (+110) = 250 pts
    const perfectCounts: Record<string, number> = {};
    days.forEach(d => {
      perfectCounts[d] = 3;
    });
    expect(computeConsecutiveFullCheckInStreak(perfectCounts, weekKey)).toEqual({
      fullDays: 7,
      bestStreak: 7,
      streakBonusPoints: 110
    });
  });

  it('caps Active Care, Daily Goals, and Park Beauty variety at their exact maximums for a 1,000-pt perfect park', () => {
    const sunStart = localMs(2026, 11, 29, 10, 0, 0);
    const weekKey = getSundayWeekKey(sunStart);
    const days = getWeekDateKeys(weekKey);

    const ws = createEmptyWeeklyParkScoreState(sunStart);
    ws.moodWeightedSum = 100 * 3600;
    ws.moodTotalSec = 3600;
    days.forEach(d => {
      ws.dailyCheckInCounts[d] = 3;
      for (let g = 1; g <= 5; g++) {
        ws.completedGoalKeys.push(`${d}:goal_${g}`);
      }
      ws.goalClearDateKeys.push(d);
    });
    ws.petsCount = 350; // target 300 -> cap 45
    ws.treatsCount = 55; // includes Happy Snaps, target 50 -> cap 80 (45 + 80 = 125)
    ws.snapsCount = 0;

    const maxBeauty: ParkScoreBeautySnapshot = {
      uniqueDecorTypes: 12, // 60 cap
      customTileStyles: 6, // 10 cap
      customTileCount: 40, // 10 cap
      hasGrandManor: true, // +10
      christmasLightsLit: true, // +5
      parkExpanded: true // +5
    };
    expect(computeParkBeautyPoints(maxBeauty)).toBe(100);

    const breakdown = computeWeeklyParkScore(ws, maxBeauty, 100, sunStart + 3600 * 1000);
    expect(breakdown.happinessPoints).toBe(400);
    expect(breakdown.fullCheckInPoints).toBe(140);
    expect(breakdown.streakBonusPoints).toBe(110);
    expect(breakdown.carePoints).toBe(125);
    expect(breakdown.goalsPoints).toBe(125);
    expect(breakdown.beautyPoints).toBe(100);
    expect(breakdown.totalScore).toBe(1000);
    expect(breakdown.tier.id).toBe('star');
    expect(breakdown.projectedMagicReward).toBe(650);

    // Day-1 active care (100 pets + 15 treats) scales proportionally (~1/3 of full 3-day target)
    const day1 = createEmptyWeeklyParkScoreState(sunStart);
    day1.petsCount = 100;
    day1.treatsCount = 15;
    const day1Breakdown = computeWeeklyParkScore(day1, EMPTY_BEAUTY_SNAPSHOT, 0, sunStart);
    expect(day1Breakdown.petPoints).toBe(15);
    expect(day1Breakdown.treatPoints).toBe(24);
    expect(day1Breakdown.carePoints).toBe(39);
  });

  it('maps all 7 score tiers and Sunday Magic Bone payouts correctly', () => {
    expect(getParkScoreTier(0).id).toBe('starter');
    expect(getWeeklyMagicReward(20, 0)).toBe(0);
    expect(getWeeklyMagicReward(20, 1)).toBe(10);
    expect(getWeeklyMagicReward(50, 0)).toBe(10);
    expect(getWeeklyMagicReward(150, 0)).toBe(30);
    expect(getWeeklyMagicReward(350, 0)).toBe(75);
    expect(getWeeklyMagicReward(550, 0)).toBe(150);
    expect(getWeeklyMagicReward(750, 0)).toBe(275);
    expect(getWeeklyMagicReward(900, 0)).toBe(450);
    expect(getWeeklyMagicReward(975, 0)).toBe(650);
  });

  it('splits an away happiness segment across Sunday 00:00, locks Personal Best, and creates pendingWeeklyReward', () => {
    // Saturday Dec 5, 2026 at 22:00 -> Sunday Dec 6, 2026 at 04:00 (2h in old week, 4h in new week)
    const sat22 = localMs(2026, 12, 5, 22, 0, 0);
    const sun04 = localMs(2026, 12, 6, 4, 0, 0);
    const prevWeekKey = getSundayWeekKey(sat22);
    const nextWeekKey = getSundayWeekKey(sun04);
    expect(prevWeekKey).not.toBe(nextWeekKey);

    const ws = createEmptyWeeklyParkScoreState(sat22);
    // Earlier in the week: 2 hours at 100% happiness + 2 full check-in days (Sun & Mon)
    ws.moodWeightedSum = 100 * 7200;
    ws.moodTotalSec = 7200;
    const prevDays = getWeekDateKeys(prevWeekKey);
    ws.dailyCheckInCounts[prevDays[0]] = 3;
    ws.dailyCheckInCounts[prevDays[1]] = 3;

    const beauty: ParkScoreBeautySnapshot = {
      uniqueDecorTypes: 5, // 40
      customTileStyles: 2, // 4
      customTileCount: 9, // 3
      hasGrandManor: false,
      christmasLightsLit: false,
      parkExpanded: false
    };

    const res = integrateHappinessSegment(
      ws,
      sat22,
      sun04,
      60, // away average mood 60% across the 6h span
      beauty,
      { highestParkScore: 100, highestParkScoreTier: 'starter', highestParkScoreWeekKey: '' }
    );

    expect(res.rolledOver).toBe(true);
    expect(res.weeklyState.weekKey).toBe(nextWeekKey);
    // New week should have exactly the 4h (14,400s) after Sunday 00:00 at 60% mood
    expect(res.weeklyState.moodTotalSec).toBeCloseTo(4 * 3600, 1);
    expect(res.weeklyState.moodWeightedSum / res.weeklyState.moodTotalSec).toBeCloseTo(60, 4);

    // Old week had 2h @ 100% + 2h @ 60% => 80% avg = 320 pts + 40 (2 full days) + 15 (2d streak) + 47 beauty = 422 pts (Silver Park, +75 Magic)
    const pending = res.weeklyState.pendingWeeklyReward;
    expect(pending).not.toBeNull();
    expect(pending?.weekKey).toBe(prevWeekKey);
    expect(pending?.score).toBe(422);
    expect(pending?.tierId).toBe('silver');
    expect(pending?.magicBones).toBe(75);
    expect(pending?.isNewBest).toBe(true);

    expect(res.personalBest.highestParkScore).toBe(422);
    expect(res.personalBest.highestParkScoreTier).toBe('silver');
    expect(res.personalBest.highestParkScoreWeekKey).toBe(prevWeekKey);
  });

  it('sanitizes malformed save data safely without throwing', () => {
    const now = localMs(2026, 12, 1, 15, 0, 0);
    const cleaned = sanitizeWeeklyParkScoreState(
      {
        weekKey: 'invalid-key',
        moodWeightedSum: 999999999,
        moodTotalSec: 10,
        petsCount: -5,
        treatsCount: 3,
        snapsCount: 4,
        dailyCheckInCounts: { '1999-01-01': 9, [getSundayWeekKey(now)]: 3 }
      },
      now
    );
    expect(cleaned.weekKey).toBe(getSundayWeekKey(now));
    expect(cleaned.weekStartMs).toBe(getSundayWeekStartMs(now));
    expect(cleaned.moodWeightedSum).toBeLessThanOrEqual(cleaned.moodTotalSec * 100);
    expect(cleaned.petsCount).toBe(0);
    expect(cleaned.treatsCount).toBe(7);
    expect(cleaned.snapsCount).toBe(0);
    expect(cleaned.dailyCheckInCounts['1999-01-01']).toBeUndefined();
    expect(cleaned.dailyCheckInCounts[getSundayWeekKey(now)]).toBe(3);
  });

  it('preserves Weekly Park Score and Highest Park Score across Park Prestige', () => {
    const now = localMs(2026, 12, 1, 14, 0, 0);
    const weekly = createEmptyWeeklyParkScoreState(now);
    weekly.petsCount = 22;

    const makeDog = (id: string, level: number) => ({
      id,
      breed: 'aussie',
      name: 'Biscuit',
      level,
      xp: 0,
      isShiny: false,
      shinyColor: null,
      bonesEarned: 0,
      bonusPayout: 1,
      bonusScaling: 1,
      bonusXp: 1,
      rollGrade: 'A',
      rerollCount: 0
    });

    const prestiged = buildPrestigedState({
      nowMs: now,
      todayDateKey: '2026-12-01',
      baseDigPower: 1,
      baseSpeedMultiplier: 1,
      baseIdleMultiplier: 1,
      baseMagicChance: 0.15,
      baseHappinessFloor: 30,
      createStarterPup: () => makeDog('pup_1', 1),
      createEmptyDecorInventory: () => ({}),
      createInitialDogCounts: () => ({ aussie: 0 }),
      createDefaultStarterProps: () => ({}),
      createDefaultCosts: () => ({}),
      rebuildNamePool: () => ['Biscuit'],
      prevState: {
        parkExpanded: true,
        decorInventory: {},
        placedDecorations: [{ type: 'doghouseManor' }],
        runMaxHappinessReached: true,
        roster: [makeDog('dog_1', 25)],
        dogBox: [],
        prestigeLevel: 0,
        weeklyParkScore: weekly,
        highestParkScore: 785,
        highestParkScoreTier: 'platinum',
        highestParkScoreWeekKey: '2026-11-22'
      }
    });

    expect((prestiged as unknown as Record<string, unknown>).highestParkScore).toBe(785);
    expect((prestiged as unknown as Record<string, unknown>).highestParkScoreTier).toBe('platinum');
    expect((prestiged as unknown as Record<string, unknown>).highestParkScoreWeekKey).toBe('2026-11-22');
    expect((prestiged as unknown as { weeklyParkScore: typeof weekly }).weeklyParkScore.petsCount).toBe(22);
  });
});
