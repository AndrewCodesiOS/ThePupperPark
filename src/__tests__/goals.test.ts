import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_CATEGORIES,
  createEmptyDailyGoalsState,
  formatCountdownToMidnight,
  formatGoalProgress,
  getDailyGoalsForDate,
  getLocalDateKey,
  getMsUntilLocalMidnight,
  getPreviousLocalDateKey,
  roundNiceBoneTarget,
  scaleDailyBoneTarget
} from '../goals';
import { computeParkBeautyPoints, computeWeeklyParkScore, createEmptyWeeklyParkScoreState } from '../parkScore';
import {
  countPurchasedPlacedDecor,
  countPurchasedUniqueDecorTypes,
  createRandomStarterPlacedDecorations
} from '../state/gameState';

describe('Daily Bone Harvest Goal Scaling', () => {
  it('enforces minimum floors for early-game packs and legacy saves without a snapshot', () => {
    expect(scaleDailyBoneTarget(1500, 'daily_bones_1500')).toBe(1500);
    expect(scaleDailyBoneTarget(5000, 'daily_bones_5000')).toBe(5000);
    expect(scaleDailyBoneTarget(1500, 'daily_bones_1500', 0)).toBe(1500);
    expect(scaleDailyBoneTarget(1500, 'daily_bones_1500', 80)).toBe(1500);
    expect(scaleDailyBoneTarget(5000, 'daily_bones_5000', 120)).toBe(5000);
  });

  it('scales Daily Haul (~10m BPM) and Bone Harvest (~25m BPM) to clean milestones', () => {
    // Mid-game: 600 BPM -> 6,000 / 15,000
    expect(scaleDailyBoneTarget(1500, 'daily_bones_1500', 600)).toBe(6000);
    expect(scaleDailyBoneTarget(5000, 'daily_bones_5000', 600)).toBe(15000);

    // Late-game: 5,230 BPM -> ~52,300 -> 50,000; ~130,750 -> 130,000
    expect(scaleDailyBoneTarget(1500, 'daily_bones_1500', 5230)).toBe(50000);
    expect(scaleDailyBoneTarget(5000, 'daily_bones_5000', 5230)).toBe(130000);

    // Endgame: 25,000 BPM -> 250,000 / 630,000
    expect(scaleDailyBoneTarget(1500, 'daily_bones_1500', 25000)).toBe(250000);
    expect(scaleDailyBoneTarget(5000, 'daily_bones_5000', 25000)).toBe(630000);

    // Rounding steps check
    expect(roundNiceBoneTarget(6230)).toBe(6000);
    expect(roundNiceBoneTarget(15400)).toBe(15000);
    expect(roundNiceBoneTarget(123000)).toBe(125000);
    expect(roundNiceBoneTarget(1480000)).toBe(1500000);
  });

  it('updates both target and description text when getDailyGoalsForDate receives a snapshot', () => {
    // Find a date that rolls a bonesEarned goal in Pool 4
    let boneDate = '';
    let baseBoneGoalId = '';
    for (let day = 1; day <= 31; day++) {
      const dateKey = `2026-12-${String(day).padStart(2, '0')}`;
      const goals = getDailyGoalsForDate(dateKey);
      const found = goals.find(g => g.metric === 'bonesEarned');
      if (found) {
        boneDate = dateKey;
        baseBoneGoalId = found.id;
        break;
      }
    }
    expect(boneDate).not.toBe('');

    const scaledGoals = getDailyGoalsForDate(boneDate, 4000);
    const scaledBone = scaledGoals.find(g => g.id === baseBoneGoalId);
    expect(scaledBone).toBeDefined();
    const expectedTarget = baseBoneGoalId === 'daily_bones_1500' ? 40000 : 100000;
    expect(scaledBone?.target).toBe(expectedTarget);
    expect(scaledBone?.desc).toBe(`Earn ${expectedTarget.toLocaleString()} Bones in the park today.`);

    // Empty daily state stores rounded snapshot when provided
    const dg = createEmptyDailyGoalsState(boneDate, 4012.7);
    expect(dg.bonesPerMinSnapshot).toBe(4013);
  });

  it('produces deterministic 6-goal daily lists with unique IDs and formats progress & midnight timers cleanly', () => {
    const first = getDailyGoalsForDate('2026-07-15');
    const second = getDailyGoalsForDate('2026-07-15');
    expect(first).toHaveLength(6);
    expect(first.map(g => g.id)).toEqual(second.map(g => g.id));
    expect(first[0].id).toBe('daily_checkin_1');
    expect(first[1].id).toBe('daily_checkin_3');
    expect(new Set(first.map(g => g.id)).size).toBe(6);

    // Formatting helpers clamp negatives and overshoots
    expect(formatGoalProgress(-5, 100)).toBe('0 / 100');
    expect(formatGoalProgress(150, 100)).toBe('100 / 100');
    expect(formatGoalProgress(12, 30, 'minutes')).toBe('12m / 30m');
    expect(formatGoalProgress(25, 30, 'percent')).toBe('+25% / +30%');

    // Midnight countdown & date key helpers
    expect(formatCountdownToMidnight(0)).toBe('1m');
    expect(formatCountdownToMidnight(45 * 60 * 1000)).toBe('45m');
    expect(formatCountdownToMidnight((2 * 3600 + 15 * 60) * 1000)).toBe('2h 15m');

    const sampleNoon = new Date(2026, 6, 15, 12, 0, 0, 0).getTime();
    expect(getLocalDateKey(sampleNoon)).toBe('2026-07-15');
    expect(getPreviousLocalDateKey(sampleNoon)).toBe('2026-07-14');
    expect(getMsUntilLocalMidnight(sampleNoon)).toBe(12 * 3600 * 1000);

    // Achievement catalog structural invariants
    const validCategories = new Set(ACHIEVEMENT_CATEGORIES.filter(c => c.id !== 'all').map(c => c.id));
    for (const ach of ACHIEVEMENTS) {
      expect(validCategories.has(ach.category)).toBe(true);
      expect(ach.target).toBeGreaterThan(0);
      expect(ach.rewardMagic).toBeGreaterThan(0);
    }
  });

  it('excludes free starter decor from First Touch achievement count and initial Park Design score', () => {
    const starterDecor = createRandomStarterPlacedDecorations(7, () => 0.25);
    expect(starterDecor).toHaveLength(3);
    expect(countPurchasedPlacedDecor(starterDecor)).toBe(0);
    expect(countPurchasedUniqueDecorTypes(starterDecor)).toBe(0);

    // Moving or removing starter decor never counts as purchased decor
    expect(countPurchasedPlacedDecor(starterDecor.slice(0, 2))).toBe(0);

    // Initial Park Design beauty points = 0 and starting Weekly Park Score stays below 150 (Bronze Sanctuary)
    const emptyBeauty = {
      uniqueDecorTypes: countPurchasedUniqueDecorTypes(starterDecor),
      customTileStyles: 0,
      customTileCount: 0,
      hasGrandManor: false,
      christmasLightsLit: false,
      parkExpanded: false
    };
    expect(computeParkBeautyPoints(emptyBeauty)).toBe(0);
    const nowMs = 1_796_600_000_000;
    const weekly = createEmptyWeeklyParkScoreState(nowMs, emptyBeauty);
    const breakdown = computeWeeklyParkScore(weekly, emptyBeauty, 35, nowMs);
    expect(breakdown.beautyPoints).toBe(0);
    expect(breakdown.totalScore).toBeLessThan(150);

    // Purchasing and placing a new decor item immediately unlocks First Touch (1) and adds +8 Park Design
    const withPurchasedFlowers = [...starterDecor, { type: 'flowers' as const, gx: 4, gy: 4 }];
    expect(countPurchasedPlacedDecor(withPurchasedFlowers)).toBe(1);
    expect(countPurchasedUniqueDecorTypes(withPurchasedFlowers)).toBe(1);
    expect(
      computeParkBeautyPoints({
        ...emptyBeauty,
        uniqueDecorTypes: countPurchasedUniqueDecorTypes(withPurchasedFlowers)
      })
    ).toBe(8);

    // Purchasing and placing a 2nd tree (same type as a starter item) also counts as 1 purchased decor
    const withSecondTree = [...starterDecor, { type: 'tree' as const, gx: 5, gy: 5 }];
    expect(countPurchasedPlacedDecor(withSecondTree)).toBe(1);
    expect(countPurchasedUniqueDecorTypes(withSecondTree)).toBe(1);
  });
});


