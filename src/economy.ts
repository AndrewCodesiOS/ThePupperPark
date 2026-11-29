/**
 * Pure economy, Park Prestige multiplier, and progression math for PupperPark.
 * Kept DOM-free and side-effect-free so both runtime gameplay and Vitest
 * balance/invariant suites share a single source of truth.
 */

export const BASE_BONE_CAP = 50_000_000;
export const PRESTIGE_BONE_CAP_STEP = 25_000_000;
export const MAX_PRESTIGE_LEVEL = 1_000;
export const MAX_SAFE_BONE_CAP = 9_000_000_000_000_000; // safely below Number.MAX_SAFE_INTEGER

export const PRESTIGE_BONE_MULT_STEP = 0.25;  // +25% Bone payout per Prestige star
export const PRESTIGE_MAGIC_MULT_STEP = 0.15; // +15% Magic Bone rewards per Prestige star
export const PRESTIGE_SHINY_BOOST_STEP = 0.15; // +15% Shiny odds per Prestige star
export const PRESTIGE_SHINY_BOOST_CAP = 3.0;   // Capped at 3x base Shiny odds

export const BASE_SPAWN_SHINY_ODDS = 1 / 650;
export const MANOR_SPAWN_SHINY_ODDS = 1 / 458;
export const BASE_REROLL_SHINY_ODDS = 1 / 1300;
export const MANOR_REROLL_SHINY_ODDS = 1 / 916;

export const BASE_MAX_OFFLINE_SECONDS = 24 * 60 * 60; // 24 hours
export const MANOR_MAX_OFFLINE_SECONDS = 48 * 60 * 60; // 48 hours
export const AWAY_MIN_SECONDS = 15;
export const MAX_TOTAL_OFFLINE_RATE = 0.75;
export const BASE_OFFLINE_MAGIC_FACTOR = 0.15;

export const FRESH_TOY_PRICING_TABLE: Record<
  'ball' | 'duck' | 'frisbee',
  { minCost: number; maxCost: number; bpmFactor: number }
> = {
  ball: { minCost: 15_000, maxCost: 1_500_000, bpmFactor: 4.5 },
  duck: { minCost: 20_000, maxCost: 2_500_000, bpmFactor: 8.0 },
  frisbee: { minCost: 12_000, maxCost: 750_000, bpmFactor: 2.2 }
};

/** Clamp raw prestige input to a safe non-negative integer within bounds. */
export function normalizePrestigeLevel(rawLevel: unknown): number {
  const n = Number(rawLevel);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(MAX_PRESTIGE_LEVEL, Math.floor(n));
}

/** Effective Bone storage cap: 50,000,000 base + 25,000,000 per Prestige Star. */
export function getEffectiveBoneCap(prestigeLevel: number): number {
  const lvl = normalizePrestigeLevel(prestigeLevel);
  return Math.min(MAX_SAFE_BONE_CAP, BASE_BONE_CAP + lvl * PRESTIGE_BONE_CAP_STEP);
}

/** Permanent Bone payout multiplier: 1 + prestigeLevel * 0.25. */
export function getPrestigeBoneMult(prestigeLevel: number): number {
  const lvl = normalizePrestigeLevel(prestigeLevel);
  return 1 + lvl * PRESTIGE_BONE_MULT_STEP;
}

/** Permanent Magic Bone rewards multiplier: 1 + prestigeLevel * 0.15. */
export function getPrestigeMagicMult(prestigeLevel: number): number {
  const lvl = normalizePrestigeLevel(prestigeLevel);
  return 1 + lvl * PRESTIGE_MAGIC_MULT_STEP;
}

/** Permanent Shiny Odds boost multiplier: min(3, 1 + prestigeLevel * 0.15). */
export function getPrestigeShinyBoost(prestigeLevel: number): number {
  const lvl = normalizePrestigeLevel(prestigeLevel);
  return Math.min(PRESTIGE_SHINY_BOOST_CAP, 1 + lvl * PRESTIGE_SHINY_BOOST_STEP);
}

/** Effective recruit/spawn Shiny probability given Manor status and Prestige level. */
export function getEffectiveSpawnShinyOdds(hasManorPlaced: boolean, prestigeLevel: number): number {
  const base = hasManorPlaced ? MANOR_SPAWN_SHINY_ODDS : BASE_SPAWN_SHINY_ODDS;
  return Math.min(0.5, base * getPrestigeShinyBoost(prestigeLevel));
}

/** Effective reroll Shiny probability given Manor status and Prestige level. */
export function getEffectiveRerollShinyOdds(hasManorPlaced: boolean, prestigeLevel: number): number {
  const base = hasManorPlaced ? MANOR_REROLL_SHINY_ODDS : BASE_REROLL_SHINY_ODDS;
  return Math.min(0.5, base * getPrestigeShinyBoost(prestigeLevel));
}

/**
 * Scale an integer Magic Bone drop by the Prestige Magic multiplier using
 * stochastic rounding so small drops (e.g. 1 or 2 Magic Bones at +15%)
 * deliver their exact expected value rather than rounding away to 0 bonus.
 */
export function scaleMagicDrop(
  baseAmount: number,
  prestigeLevel: number,
  rng: () => number = Math.random
): number {
  const safeBase = Math.max(0, Number(baseAmount) || 0);
  if (safeBase <= 0) return 0;
  const exact = safeBase * getPrestigeMagicMult(prestigeLevel);
  const whole = Math.floor(exact);
  const frac = exact - whole;
  return whole + (frac > 0 && rng() < frac ? 1 : 0);
}

/** Scale a larger lump-sum Magic Bone reward (offerings, goals, jackpots) deterministically. */
export function scaleMagicReward(baseAmount: number, prestigeLevel: number): number {
  const safeBase = Math.max(0, Number(baseAmount) || 0);
  if (safeBase <= 0) return 0;
  return Math.max(1, Math.round(safeBase * getPrestigeMagicMult(prestigeLevel)));
}

/** Clamp a Bones balance safely into [0, effectiveBoneCap]. */
export function clampBonesToCap(rawBones: unknown, prestigeLevel: number): number {
  const cap = getEffectiveBoneCap(prestigeLevel);
  const n = Number(rawBones);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(cap, n);
}

/** Compute dynamic Fresh Toy cost anchored to untreated Bones/min, rounded to nearest 500. */
export function computeFreshToyCost(
  kind: 'ball' | 'duck' | 'frisbee',
  untreatedBonesPerMin: number
): number {
  const cfg = FRESH_TOY_PRICING_TABLE[kind];
  const safeBpm = Number.isFinite(untreatedBonesPerMin) && untreatedBonesPerMin > 0 ? untreatedBonesPerMin : 0;
  const raw = Math.round((safeBpm * cfg.bpmFactor) / 500) * 500;
  return Math.max(cfg.minCost, Math.min(cfg.maxCost, raw));
}

/** Compute max offline accumulation cap in seconds (48h with Manor, 24h base). */
export function getMaxOfflineSecondsForManor(hasManorPlaced: boolean): number {
  return hasManorPlaced ? MANOR_MAX_OFFLINE_SECONDS : BASE_MAX_OFFLINE_SECONDS;
}

/**
 * Clamp elapsed offline time with clock-skew protection:
 * - Negative / backward clock jumps return 0
 * - Below AWAY_MIN_SECONDS returns 0 (not eligible for away modal)
 * - Above 24h/48h cap is clamped to the cap
 */
export function computeOfflineElapsedSeconds(
  prevSaveTimeMs: number,
  nowMs: number,
  hasManorPlaced: boolean
): { rawElapsedSeconds: number; effectiveSeconds: number; maxCapSeconds: number; wasClockSkewed: boolean } {
  const maxCapSeconds = getMaxOfflineSecondsForManor(hasManorPlaced);
  if (!Number.isFinite(prevSaveTimeMs) || !Number.isFinite(nowMs) || prevSaveTimeMs <= 0) {
    return { rawElapsedSeconds: 0, effectiveSeconds: 0, maxCapSeconds, wasClockSkewed: false };
  }
  const deltaSec = (nowMs - prevSaveTimeMs) / 1000;
  if (deltaSec < 0) {
    return { rawElapsedSeconds: 0, effectiveSeconds: 0, maxCapSeconds, wasClockSkewed: true };
  }
  if (deltaSec < AWAY_MIN_SECONDS) {
    return { rawElapsedSeconds: deltaSec, effectiveSeconds: 0, maxCapSeconds, wasClockSkewed: false };
  }
  return {
    rawElapsedSeconds: deltaSec,
    effectiveSeconds: Math.min(deltaSec, maxCapSeconds),
    maxCapSeconds,
    wasClockSkewed: false
  };
}

/** Pure offline bone & magic payout formula matching runtime settleAwayProgress. */
export function computeOfflineEarnings(params: {
  bonesPerMin: number;
  magicPerHour: number;
  effectiveSeconds: number;
  offlineRate: number;
  offlineMagicBonus?: number;
  extraTreatBones?: number;
  extraTreatMagic?: number;
}): { bones: number; magic: number; bonusMagic: number } {
  const rate = Math.max(0, Math.min(MAX_TOTAL_OFFLINE_RATE, Number(params.offlineRate) || 0));
  const sec = Math.max(0, Number(params.effectiveSeconds) || 0);
  const bpm = Math.max(0, Number(params.bonesPerMin) || 0);
  const mph = Math.max(0, Number(params.magicPerHour) || 0);
  const extraBones = Math.max(0, Number(params.extraTreatBones) || 0);
  const extraMagic = Math.max(0, Number(params.extraTreatMagic) || 0);
  const offlineMagicBonus = Math.max(0, Math.min(1, Number(params.offlineMagicBonus) || 0));

  const bones = Math.floor(bpm * (sec / 60) * rate + extraBones);
  const baseMagic = mph * (sec / 3600) * rate * BASE_OFFLINE_MAGIC_FACTOR + extraMagic;
  const totalMagic = Math.floor(baseMagic * (1 + offlineMagicBonus));
  const bonusMagic = offlineMagicBonus > 0 ? Math.max(0, totalMagic - Math.floor(baseMagic)) : 0;

  return { bones, magic: totalMagic, bonusMagic };
}

export interface ProgressionSimConfig {
  prestigeLevel: number;
  activeMinutesPerDay: number;
  offlineHoursPerDay: number;
  days: number;
  /** Average active pack Bones/min before Prestige multiplier (scales with days). */
  baseBonesPerMinDay1?: number;
  /** Average active pack Magic/hr before Prestige multiplier. */
  baseMagicPerHour?: number;
  offlineRate?: number;
  hasManor?: boolean;
}

export interface ProgressionSimResult {
  prestigeLevel: number;
  boneCap: number;
  boneMult: number;
  magicMult: number;
  shinyBoost: number;
  totalBonesEarned: number;
  totalMagicEarned: number;
  daysToExpansionBones: number | null;
  daysToManorMagic: number | null;
}

/**
 * Deterministic headless progression simulator used by automated balance tests
 * to verify pacing across Prestige 0 -> 1 -> 3+ and ensure no runaway overflow.
 */
export function simulateParkProgression(cfg: ProgressionSimConfig): ProgressionSimResult {
  const prestigeLevel = normalizePrestigeLevel(cfg.prestigeLevel);
  const boneCap = getEffectiveBoneCap(prestigeLevel);
  const boneMult = getPrestigeBoneMult(prestigeLevel);
  const magicMult = getPrestigeMagicMult(prestigeLevel);
  const shinyBoost = getPrestigeShinyBoost(prestigeLevel);

  const baseBpm = cfg.baseBonesPerMinDay1 ?? 420;
  const baseMph = cfg.baseMagicPerHour ?? 180;
  const offlineRate = Math.max(0.1, Math.min(MAX_TOTAL_OFFLINE_RATE, cfg.offlineRate ?? 0.30));
  const hasManor = Boolean(cfg.hasManor);
  const maxOfflineHours = getMaxOfflineSecondsForManor(hasManor) / 3600;
  const clampedOfflineHours = Math.min(Math.max(0, cfg.offlineHoursPerDay), maxOfflineHours);
  const activeMinutes = Math.max(0, cfg.activeMinutesPerDay);

  let totalBonesEarned = 0;
  let totalMagicEarned = 0;
  let daysToExpansionBones: number | null = null;
  let daysToManorMagic: number | null = null;

  for (let day = 1; day <= Math.max(1, Math.floor(cfg.days)); day++) {
    // Organic growth curve as player levels pack & buys toys/breeds over a run
    const growthFactor = 1 + Math.min(8, Math.pow(day, 1.15) * 0.45);
    const bpm = baseBpm * growthFactor * boneMult;
    const mph = baseMph * (1 + Math.min(1.5, day * 0.12)) * magicMult;

    const activeBones = bpm * activeMinutes;
    const activeMagic = mph * (activeMinutes / 60);
    const offline = computeOfflineEarnings({
      bonesPerMin: bpm,
      magicPerHour: mph,
      effectiveSeconds: clampedOfflineHours * 3600,
      offlineRate
    });

    totalBonesEarned += Math.floor(activeBones) + offline.bones;
    totalMagicEarned += Math.floor(activeMagic) + offline.magic;

    if (daysToExpansionBones === null && totalBonesEarned >= 2_500_000) {
      daysToExpansionBones = day;
    }
    if (daysToManorMagic === null && totalMagicEarned >= 6_000) {
      daysToManorMagic = day;
    }
  }

  return {
    prestigeLevel,
    boneCap,
    boneMult,
    magicMult,
    shinyBoost,
    totalBonesEarned,
    totalMagicEarned,
    daysToExpansionBones,
    daysToManorMagic
  };
}
