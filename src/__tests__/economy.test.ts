import { describe, it, expect } from 'vitest';
import {
  BASE_BONE_CAP,
  BASE_MAX_OFFLINE_SECONDS,
  BASE_REROLL_SHINY_ODDS,
  BASE_SPAWN_SHINY_ODDS,
  MANOR_MAX_OFFLINE_SECONDS,
  MANOR_REROLL_SHINY_ODDS,
  MANOR_SPAWN_SHINY_ODDS,
  MAX_SAFE_BONE_CAP,
  PRESTIGE_BONE_CAP_STEP,
  PRESTIGE_SHINY_BOOST_CAP,
  clampBonesToCap,
  computeFreshToyCost,
  computeOfflineEarnings,
  computeOfflineElapsedSeconds,
  getEffectiveBoneCap,
  getEffectiveRerollShinyOdds,
  getEffectiveSpawnShinyOdds,
  getPrestigeBoneMult,
  getPrestigeMagicMult,
  getPrestigeShinyBoost,
  normalizePrestigeLevel,
  scaleMagicDrop,
  scaleMagicReward,
  simulateParkProgression
} from '../economy';

describe('Park Prestige & Economy Math', () => {
  it('computes bone payout, magic reward, bone cap, and shiny boost cleanly per Prestige star', () => {
    expect(getPrestigeBoneMult(0)).toBe(1);
    expect(getPrestigeBoneMult(1)).toBeCloseTo(1.25, 6);
    expect(getPrestigeBoneMult(4)).toBeCloseTo(2.0, 6);

    expect(getPrestigeMagicMult(0)).toBe(1);
    expect(getPrestigeMagicMult(1)).toBeCloseTo(1.15, 6);
    expect(getPrestigeMagicMult(4)).toBeCloseTo(1.6, 6);

    expect(getEffectiveBoneCap(0)).toBe(BASE_BONE_CAP);
    expect(getEffectiveBoneCap(1)).toBe(BASE_BONE_CAP + PRESTIGE_BONE_CAP_STEP);
    expect(getEffectiveBoneCap(3)).toBe(125_000_000);
    expect(getEffectiveBoneCap(999999)).toBeLessThanOrEqual(MAX_SAFE_BONE_CAP);
  });

  it('caps Shiny odds boost at 3x and stacks multiplicatively with Grand Doghouse Manor', () => {
    expect(getPrestigeShinyBoost(0)).toBe(1);
    expect(getPrestigeShinyBoost(1)).toBeCloseTo(1.15, 6);
    expect(getPrestigeShinyBoost(10)).toBeCloseTo(2.5, 6);
    expect(getPrestigeShinyBoost(20)).toBe(PRESTIGE_SHINY_BOOST_CAP);
    expect(getPrestigeShinyBoost(100)).toBe(PRESTIGE_SHINY_BOOST_CAP);

    expect(BASE_SPAWN_SHINY_ODDS).toBeCloseTo(1 / 650, 10);
    expect(MANOR_SPAWN_SHINY_ODDS).toBeCloseTo(1 / 458, 10);
    expect(BASE_REROLL_SHINY_ODDS).toBeCloseTo(1 / 1300, 10);
    expect(MANOR_REROLL_SHINY_ODDS).toBeCloseTo(1 / 916, 10);

    expect(getEffectiveSpawnShinyOdds(false, 0)).toBeCloseTo(BASE_SPAWN_SHINY_ODDS, 8);
    expect(getEffectiveSpawnShinyOdds(true, 0)).toBeCloseTo(MANOR_SPAWN_SHINY_ODDS, 8);
    expect(getEffectiveSpawnShinyOdds(true, 20)).toBeCloseTo(MANOR_SPAWN_SHINY_ODDS * 3, 8);

    expect(getEffectiveRerollShinyOdds(false, 0)).toBeCloseTo(BASE_REROLL_SHINY_ODDS, 8);
    expect(getEffectiveRerollShinyOdds(true, 0)).toBeCloseTo(MANOR_REROLL_SHINY_ODDS, 8);
    expect(getEffectiveRerollShinyOdds(true, 20)).toBeCloseTo(MANOR_REROLL_SHINY_ODDS * 3, 8);
  });

  it('sanitizes negative, NaN, and fractional Prestige levels safely', () => {
    expect(normalizePrestigeLevel(-5)).toBe(0);
    expect(normalizePrestigeLevel(NaN)).toBe(0);
    expect(normalizePrestigeLevel('abc')).toBe(0);
    expect(normalizePrestigeLevel(2.9)).toBe(2);
  });

  it('scales small Magic drops via stochastic rounding and lump rewards deterministically', () => {
    // At Prestige 1 (+15%), 1-bone drop yields 2 when rng < 0.15 and 1 when rng >= 0.15
    expect(scaleMagicDrop(1, 1, () => 0.10)).toBe(2);
    expect(scaleMagicDrop(1, 1, () => 0.16)).toBe(1);
    expect(scaleMagicDrop(2, 1, () => 0.29)).toBe(3);
    expect(scaleMagicDrop(2, 1, () => 0.31)).toBe(2);

    // Lump-sum rewards scale smoothly
    expect(scaleMagicReward(125, 0)).toBe(125);
    expect(scaleMagicReward(125, 1)).toBe(144);
    expect(scaleMagicReward(200, 2)).toBe(260);
  });

  it('enforces dynamic Bone cap clamping and Fresh Toy cost bounds', () => {
    expect(clampBonesToCap(90_000_000, 0)).toBe(50_000_000);
    expect(clampBonesToCap(90_000_000, 1)).toBe(75_000_000);
    expect(clampBonesToCap(90_000_000, 2)).toBe(90_000_000);
    expect(clampBonesToCap(-100, 1)).toBe(0);
    expect(clampBonesToCap(Number.NaN, 1)).toBe(0);

    expect(computeFreshToyCost('ball', 0)).toBe(15_000);
    expect(computeFreshToyCost('ball', 10_000_000)).toBe(1_500_000);
    expect(computeFreshToyCost('duck', 10_000)).toBe(80_000);
    expect(computeFreshToyCost('frisbee', 10_000)).toBe(22_000);
  });

  it('clamps offline elapsed seconds to 24h base vs 48h Manor cap and guards against backward clock skew', () => {
    const now = 1_750_000_000_000;
    const tooShort = computeOfflineElapsedSeconds(now - 10_000, now, false);
    expect(tooShort.effectiveSeconds).toBe(0);
    expect(tooShort.wasClockSkewed).toBe(false);

    const skewed = computeOfflineElapsedSeconds(now + 60_000, now, false);
    expect(skewed.effectiveSeconds).toBe(0);
    expect(skewed.wasClockSkewed).toBe(true);

    const threeDaysMs = 72 * 3600 * 1000;
    const baseCap = computeOfflineElapsedSeconds(now - threeDaysMs, now, false);
    expect(baseCap.effectiveSeconds).toBe(BASE_MAX_OFFLINE_SECONDS);

    const manorCap = computeOfflineElapsedSeconds(now - threeDaysMs, now, true);
    expect(manorCap.effectiveSeconds).toBe(MANOR_MAX_OFFLINE_SECONDS);
  });

  it('computes offline earnings consistently with offline rate cap and bonus magic', () => {
    const res = computeOfflineEarnings({
      bonesPerMin: 1_000,
      magicPerHour: 200,
      effectiveSeconds: 3600, // 1 hour
      offlineRate: 0.5,
      offlineMagicBonus: 0.25
    });
    expect(res.bones).toBe(30_000); // 1000 * 60 * 0.5
    // base magic = 200 * 1 * 0.5 * 0.15 = 15, +25% bonus = 18.75 -> 18
    expect(res.magic).toBe(18);
    expect(res.bonusMagic).toBe(3);
  });

  it('headless multi-day progression simulation confirms faster, healthy pacing from Prestige 0 -> 1 -> 3', () => {
    const p0 = simulateParkProgression({
      prestigeLevel: 0,
      activeMinutesPerDay: 25,
      offlineHoursPerDay: 14,
      days: 14
    });
    const p1 = simulateParkProgression({
      prestigeLevel: 1,
      activeMinutesPerDay: 25,
      offlineHoursPerDay: 14,
      days: 14
    });
    const p3 = simulateParkProgression({
      prestigeLevel: 3,
      activeMinutesPerDay: 25,
      offlineHoursPerDay: 14,
      days: 14
    });

    // Monotonic earnings growth across Prestige tiers
    expect(p1.totalBonesEarned).toBeGreaterThan(p0.totalBonesEarned);
    expect(p3.totalBonesEarned).toBeGreaterThan(p1.totalBonesEarned);
    expect(p1.totalMagicEarned).toBeGreaterThan(p0.totalMagicEarned);
    expect(p3.totalMagicEarned).toBeGreaterThan(p1.totalMagicEarned);

    // Reasonable pacing: milestones are reachable and faster on higher Prestige
    expect(p0.daysToExpansionBones).not.toBeNull();
    expect(p1.daysToExpansionBones!).toBeLessThanOrEqual(p0.daysToExpansionBones!);
    expect(p3.daysToExpansionBones!).toBeLessThanOrEqual(p1.daysToExpansionBones!);

    // No NaN or Infinity runaway
    expect(Number.isFinite(p3.totalBonesEarned)).toBe(true);
    expect(Number.isFinite(p3.totalMagicEarned)).toBe(true);
  });
});
