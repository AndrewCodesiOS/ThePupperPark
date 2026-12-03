import { describe, expect, it } from 'vitest';
import {
  createEmptyDailyGoalsState,
  getDailyGoalsForDate,
  roundNiceBoneTarget,
  scaleDailyBoneTarget
} from '../goals';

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
});
