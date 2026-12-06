import { describe, it, expect } from 'vitest';
import {
  BASE_BONE_CAP,
  BASE_MAX_OFFLINE_SECONDS,
  BASE_OFFLINE_MAGIC_FACTOR,
  BASE_REROLL_SHINY_ODDS,
  BASE_SPAWN_SHINY_ODDS,
  DOG_LEVEL_BASE_MAX_MULT,
  DOG_LEVEL_SPECIALIST_MAX_MULT,
  MANOR_MAX_OFFLINE_SECONDS,
  MANOR_REROLL_SHINY_ODDS,
  MANOR_SPAWN_SHINY_ODDS,
  MAX_PRESTIGE_BONUS_TOTAL,
  MAX_SAFE_BONE_CAP,
  PRESTIGE_BASE_BONUS,
  PRESTIGE_BONE_CAP_STEP,
  PRESTIGE_LEGACY_STEP,
  PRESTIGE_MAGIC_CARRYOVER_RATE,
  PRESTIGE_MAX_BONUS_PER_RUN,
  PRESTIGE_SHINY_BOOST_CAP,
  clampBonesToCap,
  computeDogLevelBonusMult,
  computeFreshToyCost,
  computeManualTapBones,
  computeOfflineEarnings,
  computeOfflineElapsedSeconds,
  getEffectiveBoneCap,
  getEffectiveRerollShinyOdds,
  getEffectiveSpawnShinyOdds,
  getPrestigeBoneMult,
  getPrestigeMagicCarryover,
  getPrestigeMagicMult,
  getPrestigeShinyBoost,
  getPrestigeXpMult,
  normalizePrestigeBonus,
  normalizePrestigeLevel,
  scaleMagicDrop,
  scaleMagicReward,
  simulateParkProgression
} from '../economy';

describe('Park Prestige Hybrid Scaling & Economy Math', () => {
  it('computes bone payout, magic reward, pup XP, carryover, bone cap, and hybrid bonus totals cleanly', () => {
    expect(PRESTIGE_BASE_BONUS).toBeCloseTo(0.10, 6);
    expect(PRESTIGE_LEGACY_STEP).toBeCloseTo(0.03, 6);
    expect(PRESTIGE_MAX_BONUS_PER_RUN).toBeCloseTo(0.25, 6);
    expect(PRESTIGE_MAGIC_CARRYOVER_RATE).toBe(0);

    expect(getPrestigeBoneMult(0)).toBe(1);
    expect(getPrestigeBoneMult(0.10)).toBeCloseTo(1.10, 6);
    expect(getPrestigeBoneMult(0.25)).toBeCloseTo(1.25, 6);
    expect(getPrestigeBoneMult(0.36)).toBeCloseTo(1.36, 6);

    expect(getPrestigeMagicMult(0)).toBe(1);
    expect(getPrestigeMagicMult(0.10)).toBeCloseTo(1.10, 6);
    expect(getPrestigeMagicMult(0.25)).toBeCloseTo(1.25, 6);
    expect(getPrestigeMagicMult(0.36)).toBeCloseTo(1.36, 6);

    expect(getPrestigeXpMult(0)).toBe(1);
    expect(getPrestigeXpMult(0.10)).toBeCloseTo(1.10, 6);
    expect(getPrestigeXpMult(0.25)).toBeCloseTo(1.25, 6);

    expect(getPrestigeMagicCarryover(0)).toBe(0);
    expect(getPrestigeMagicCarryover(-50)).toBe(0);
    expect(getPrestigeMagicCarryover(Number.NaN)).toBe(0);
    expect(getPrestigeMagicCarryover(1000)).toBe(0);
    expect(getPrestigeMagicCarryover(99)).toBe(0);

    expect(getEffectiveBoneCap(0)).toBe(BASE_BONE_CAP);
    expect(getEffectiveBoneCap(1)).toBe(BASE_BONE_CAP + PRESTIGE_BONE_CAP_STEP);
    expect(getEffectiveBoneCap(3)).toBe(125_000_000);
    expect(getEffectiveBoneCap(999999)).toBeLessThanOrEqual(MAX_SAFE_BONE_CAP);
  });

  it('caps Shiny odds boost at 3x while preserving exact original base and Manor odds', () => {
    expect(getPrestigeShinyBoost(0)).toBe(1);
    expect(getPrestigeShinyBoost(0.05)).toBeCloseTo(1.05, 6);
    expect(getPrestigeShinyBoost(0.15)).toBeCloseTo(1.15, 6);
    expect(getPrestigeShinyBoost(1.5)).toBeCloseTo(2.5, 6);
    expect(getPrestigeShinyBoost(2.0)).toBe(PRESTIGE_SHINY_BOOST_CAP);
    expect(getPrestigeShinyBoost(5.0)).toBe(PRESTIGE_SHINY_BOOST_CAP);

    expect(BASE_SPAWN_SHINY_ODDS).toBeCloseTo(1 / 650, 10);
    expect(MANOR_SPAWN_SHINY_ODDS).toBeCloseTo(1 / 458, 10);
    expect(BASE_REROLL_SHINY_ODDS).toBeCloseTo(1 / 1300, 10);
    expect(MANOR_REROLL_SHINY_ODDS).toBeCloseTo(1 / 916, 10);

    expect(getEffectiveSpawnShinyOdds(false, 0)).toBeCloseTo(BASE_SPAWN_SHINY_ODDS, 8);
    expect(getEffectiveSpawnShinyOdds(true, 0)).toBeCloseTo(MANOR_SPAWN_SHINY_ODDS, 8);
    expect(getEffectiveSpawnShinyOdds(true, 0.15)).toBeCloseTo(MANOR_SPAWN_SHINY_ODDS * 1.15, 8);
    expect(getEffectiveSpawnShinyOdds(true, 3.0)).toBeCloseTo(MANOR_SPAWN_SHINY_ODDS * 3, 8);

    expect(getEffectiveRerollShinyOdds(false, 0)).toBeCloseTo(BASE_REROLL_SHINY_ODDS, 8);
    expect(getEffectiveRerollShinyOdds(true, 0)).toBeCloseTo(MANOR_REROLL_SHINY_ODDS, 8);
    expect(getEffectiveRerollShinyOdds(true, 3.0)).toBeCloseTo(MANOR_REROLL_SHINY_ODDS * 3, 8);
  });

  it('sanitizes negative, NaN, and oversized Prestige levels and bonus totals safely', () => {
    expect(normalizePrestigeLevel(-5)).toBe(0);
    expect(normalizePrestigeLevel(NaN)).toBe(0);
    expect(normalizePrestigeLevel('abc')).toBe(0);
    expect(normalizePrestigeLevel(2.9)).toBe(2);

    expect(normalizePrestigeBonus(-0.5)).toBe(0);
    expect(normalizePrestigeBonus(NaN)).toBe(0);
    expect(normalizePrestigeBonus('bad')).toBe(0);
    expect(normalizePrestigeBonus(0.1500000001)).toBe(0.15);
    expect(normalizePrestigeBonus(99999)).toBe(MAX_PRESTIGE_BONUS_TOTAL);
  });

  it('scales small Magic drops via stochastic rounding and lump rewards deterministically', () => {
    // At +15% Prestige bonus (0.15), 1-bone drop yields 2 when rng < 0.15 and 1 when rng >= 0.15
    expect(scaleMagicDrop(1, 0.15, () => 0.10)).toBe(2);
    expect(scaleMagicDrop(1, 0.15, () => 0.16)).toBe(1);
    expect(scaleMagicDrop(2, 0.15, () => 0.29)).toBe(3);
    expect(scaleMagicDrop(2, 0.15, () => 0.31)).toBe(2);

    // At +5% base Prestige bonus (0.05)
    expect(scaleMagicDrop(1, 0.05, () => 0.04)).toBe(2);
    expect(scaleMagicDrop(1, 0.05, () => 0.06)).toBe(1);

    // Lump-sum rewards scale smoothly
    expect(scaleMagicReward(125, 0)).toBe(125);
    expect(scaleMagicReward(125, 0.05)).toBe(131);
    expect(scaleMagicReward(125, 0.15)).toBe(144);
    expect(scaleMagicReward(200, 0.30)).toBe(260);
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
    expect(BASE_OFFLINE_MAGIC_FACTOR).toBeCloseTo(0.25, 6);
    const baseOnly = computeOfflineEarnings({
      bonesPerMin: 1_000,
      magicPerHour: 200,
      effectiveSeconds: 3600,
      offlineRate: 0.5
    });
    expect(baseOnly.bones).toBe(30_000);
    expect(baseOnly.magic).toBe(25);
    expect(baseOnly.bonusMagic).toBe(0);

    const withBonus = computeOfflineEarnings({
      bonesPerMin: 1_000,
      magicPerHour: 200,
      effectiveSeconds: 3600,
      offlineRate: 0.5,
      offlineMagicBonus: 0.25
    });
    expect(withBonus.bones).toBe(30_000);
    expect(withBonus.magic).toBe(31);
    expect(withBonus.bonusMagic).toBe(6);
  });

  it('headless multi-day progression simulation confirms faster, healthy pacing across hybrid Prestige tiers', () => {
    const p0 = simulateParkProgression({
      prestigeLevel: 0,
      prestigeBonusTotal: 0,
      activeMinutesPerDay: 25,
      offlineHoursPerDay: 14,
      days: 14
    });
    const p1Base = simulateParkProgression({
      prestigeLevel: 1,
      prestigeBonusTotal: 0.05,
      activeMinutesPerDay: 25,
      offlineHoursPerDay: 14,
      days: 14
    });
    const p1LegacyMax = simulateParkProgression({
      prestigeLevel: 1,
      prestigeBonusTotal: 0.15,
      activeMinutesPerDay: 25,
      offlineHoursPerDay: 14,
      days: 14
    });
    const p3 = simulateParkProgression({
      prestigeLevel: 3,
      prestigeBonusTotal: 0.45,
      activeMinutesPerDay: 25,
      offlineHoursPerDay: 14,
      days: 14
    });

    expect(p1Base.totalBonesEarned).toBeGreaterThan(p0.totalBonesEarned);
    expect(p1LegacyMax.totalBonesEarned).toBeGreaterThan(p1Base.totalBonesEarned);
    expect(p3.totalBonesEarned).toBeGreaterThan(p1LegacyMax.totalBonesEarned);

    expect(p1Base.totalMagicEarned).toBeGreaterThan(p0.totalMagicEarned);
    expect(p1LegacyMax.totalMagicEarned).toBeGreaterThan(p1Base.totalMagicEarned);
    expect(p3.totalMagicEarned).toBeGreaterThan(p1LegacyMax.totalMagicEarned);

    expect(p0.daysToExpansionBones).not.toBeNull();
    expect(p1Base.daysToExpansionBones!).toBeLessThanOrEqual(p0.daysToExpansionBones!);
    expect(p3.daysToExpansionBones!).toBeLessThanOrEqual(p1LegacyMax.daysToExpansionBones!);

    expect(Number.isFinite(p3.totalBonesEarned)).toBe(true);
    expect(Number.isFinite(p3.totalMagicEarned)).toBe(true);
  });

  it('scales manual tap-digging smoothly with park progression while preserving exact Day-1 parity', () => {
    // Day-1 fresh park: digPower=1, all multipliers=1 -> 1 bone/tap
    expect(computeManualTapBones({ digPower: 1 })).toBe(1);

    // Active consumables & full moon stack cleanly
    expect(
      computeManualTapBones({
        digPower: 2,
        cupMult: 2,
        freeSnapsMult: 1.5,
        fullMoonBoneMult: 2
      })
    ).toBe(12);

    // Mid/late-game progression scales with Prestige, Mood, Weather, Decor, and sqrt(Treasure boneMult)
    const lateTap = computeManualTapBones({
      digPower: 25,
      cupMult: 1,
      freeSnapsMult: 1,
      fullMoonBoneMult: 1,
      prestigeBoneMult: 1.3,
      moodBoneMult: 1.4,
      weatherBoneMult: 1.2,
      decorBoneMult: 1.5,
      treasureBoneMult: 4 // sqrt(4) = 2x
    });
    expect(lateTap).toBeCloseTo(25 * 1.3 * 1.4 * 1.2 * 1.5 * 2, 1);
    expect(lateTap).toBeGreaterThan(25);

    // Guards against NaN, negative, or sub-1 inputs without ever returning < 1
    expect(
      computeManualTapBones({
        digPower: Number.NaN,
        cupMult: -3,
        prestigeBoneMult: 0.2,
        treasureBoneMult: -5
      })
    ).toBe(1);
  });

  it('caps dog level scaling with +1%/lvl to Lv 100, +0.25%/lvl after, and 3.5x/4.0x hard caps', () => {
    expect(computeDogLevelBonusMult(1)).toBe(1);
    expect(computeDogLevelBonusMult(50)).toBeCloseTo(1.49, 4);
    expect(computeDogLevelBonusMult(100)).toBeCloseTo(1.99, 4);
    // Post-Lv 100 tapers to +0.25%/lvl
    expect(computeDogLevelBonusMult(200)).toBeCloseTo(2.24, 4);
    expect(computeDogLevelBonusMult(500)).toBeCloseTo(2.99, 4);
    // Standard breeds cap at 3.5x
    expect(computeDogLevelBonusMult(800)).toBe(DOG_LEVEL_BASE_MAX_MULT);
    expect(computeDogLevelBonusMult(1000)).toBe(DOG_LEVEL_BASE_MAX_MULT);

    // Level specialists (e.g. Akita 1.5%/lvl) scale faster and cap at 4.0x
    expect(computeDogLevelBonusMult(100, 0.015)).toBeCloseTo(2.485, 4);
    expect(computeDogLevelBonusMult(800, 0.015)).toBe(DOG_LEVEL_SPECIALIST_MAX_MULT);

    // Invalid inputs safely fall back to Level 1
    expect(computeDogLevelBonusMult(Number.NaN)).toBe(1);
    expect(computeDogLevelBonusMult(-10)).toBe(1);
  });
});
