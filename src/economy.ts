/**
 * Pure economy, Park Prestige multiplier, and progression math for PupperPark.
 * Kept DOM-free and side-effect-free so both runtime gameplay and Vitest
 * balance/invariant suites share a single source of truth.
 */

export const BASE_BONE_CAP = 50_000_000;
export const PRESTIGE_BONE_CAP_STEP = 25_000_000;
export const MAX_PRESTIGE_LEVEL = 1_000;
export const MAX_SAFE_BONE_CAP = 9_000_000_000_000_000; // safely below Number.MAX_SAFE_INTEGER

export const BONE_VAULT_MAX_LEVEL = 12;
export const BONE_VAULT_BASE_COST = 10_000_000;
export const BONE_VAULT_COST_MULT = 1.75;
export const DYNAMIC_BONE_CAP_LIVE_MINUTES = 360; // Always holds at least 6h of untreated live production

export const BASE_EXPANSION_BONE_COST = 2_500_000;
export const BASE_EXPANSION_MAGIC_COST = 5_000;
export const BASE_MANOR_MAGIC_COST = 5_000;
export const BASE_LEGACY_RUN_BONES_TARGET = 15_000_000;

export const DECOR_UPGRADE_MAX_TIER = 3;
export const UPGRADEABLE_DECOR_TYPES = ['fountain', 'gazebo', 'goldenHydrant', 'doghouseManor'] as const;
export type UpgradeableDecorType = (typeof UPGRADEABLE_DECOR_TYPES)[number];

export const SHINY_GROOMING_COSTS: Record<'small' | 'working' | 'athletic' | 'giant', number> = {
  small: 2_000,
  working: 3_500,
  athletic: 5_000,
  giant: 7_500
};

/** Hybrid Prestige scaling: +10% base + up to +15% (5 x +3% Park Legacy milestones) = +10% to +25% per run. */
export const PRESTIGE_BASE_BONUS = 0.10;
export const PRESTIGE_LEGACY_STEP = 0.03;
export const PRESTIGE_LEGACY_MILESTONE_COUNT = 5;
export const PRESTIGE_MAX_BONUS_PER_RUN =
  Math.round((PRESTIGE_BASE_BONUS + PRESTIGE_LEGACY_STEP * PRESTIGE_LEGACY_MILESTONE_COUNT) * 10_000) / 10_000; // 0.25
export const MAX_PRESTIGE_BONUS_TOTAL =
  Math.round(MAX_PRESTIGE_LEVEL * PRESTIGE_MAX_BONUS_PER_RUN * 10_000) / 10_000; // 250
export const PRESTIGE_SHINY_BOOST_CAP = 3.0; // Capped at 3x base Shiny odds
/** Percentage of unspent Magic Bones carried over when Prestiging (0% — all currencies reset). */
export const PRESTIGE_MAGIC_CARRYOVER_RATE = 0;

export const STARTER_SHINY_ODDS = 1 / 325;
export const BASE_SPAWN_SHINY_ODDS = 1 / 650;
export const MANOR_SPAWN_SHINY_ODDS = 1 / 458;
export const BASE_REROLL_SHINY_ODDS = 1 / 1300;
export const MANOR_REROLL_SHINY_ODDS = 1 / 916;

export const BASE_MAX_OFFLINE_SECONDS = 24 * 60 * 60; // 24 hours
export const MANOR_MAX_OFFLINE_SECONDS = 48 * 60 * 60; // 48 hours
export const AWAY_MIN_SECONDS = 15;
export const MAX_TOTAL_OFFLINE_RATE = 0.75;
export const FRESH_DUCK_MAX_OFFLINE_RATE = 0.85;
export const BASE_OFFLINE_MAGIC_FACTOR = 0.25;

export const DOG_LEVEL_SOFT_CAP = 100;
export const DOG_LEVEL_BASE_RATE = 0.01;
export const DOG_LEVEL_POST_SOFT_CAP_FACTOR = 0.25;
export const DOG_LEVEL_BASE_MAX_MULT = 3.5;
export const DOG_LEVEL_SPECIALIST_MAX_MULT = 4.0;

/**
 * Compute Bone Yield multiplier from a pup's level with diminishing returns and a cap
 * so breed choice stays meaningful into late game:
 * - Levels 2..100: +ratePerLevel per level (default +1.0%/lvl)
 * - Levels 101+: +(ratePerLevel * 0.25) per level (default +0.25%/lvl)
 * - Capped at 3.5x for standard breeds (up to 4.0x for level-scaling specialists).
 */
export function computeDogLevelBonusMult(
  rawLevel: unknown,
  rawRatePerLevel = DOG_LEVEL_BASE_RATE
): number {
  const lvl = Math.max(1, Math.floor(Number.isFinite(Number(rawLevel)) ? Number(rawLevel) : 1));
  const rate =
    Number.isFinite(rawRatePerLevel) && rawRatePerLevel > 0 ? rawRatePerLevel : DOG_LEVEL_BASE_RATE;
  const levelsAboveOne = lvl - 1;
  const softSteps = Math.min(levelsAboveOne, DOG_LEVEL_SOFT_CAP - 1);
  const postSteps = Math.max(0, levelsAboveOne - (DOG_LEVEL_SOFT_CAP - 1));
  const rawBonus = softSteps * rate + postSteps * rate * DOG_LEVEL_POST_SOFT_CAP_FACTOR;
  const maxMult =
    rate > DOG_LEVEL_BASE_RATE
      ? Math.min(
          DOG_LEVEL_SPECIALIST_MAX_MULT,
          1 + (DOG_LEVEL_BASE_MAX_MULT - 1) * (rate / DOG_LEVEL_BASE_RATE)
        )
      : DOG_LEVEL_BASE_MAX_MULT;
  return Math.min(maxMult, Math.round((1 + rawBonus) * 10_000) / 10_000);
}

export const FRESH_TOY_PRICING_TABLE: Record<
  'ball' | 'duck' | 'frisbee',
  { minCost: number; maxCost: number; bpmFactor: number; capShareOfBoneCap: number }
> = {
  ball: { minCost: 15_000, maxCost: 1_500_000, bpmFactor: 4.5, capShareOfBoneCap: 0.06 },
  duck: { minCost: 20_000, maxCost: 2_500_000, bpmFactor: 8.0, capShareOfBoneCap: 0.08 },
  frisbee: { minCost: 12_000, maxCost: 750_000, bpmFactor: 2.2, capShareOfBoneCap: 0.04 }
};

/** Clamp raw prestige rank input to a safe non-negative integer within bounds. */
export function normalizePrestigeLevel(rawLevel: unknown): number {
  const n = Number(rawLevel);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(MAX_PRESTIGE_LEVEL, Math.floor(n));
}

/** Clamp accumulated permanent Prestige bonus decimal safely to [0, MAX_PRESTIGE_BONUS_TOTAL]. */
export function normalizePrestigeBonus(rawBonus: unknown): number {
  const n = Number(rawBonus);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const clamped = Math.min(MAX_PRESTIGE_BONUS_TOTAL, n);
  return Math.round(clamped * 10_000) / 10_000;
}

/** Clamp Bone Vault upgrade level safely to [0, BONE_VAULT_MAX_LEVEL]. */
export function normalizeBoneVaultLevel(rawLevel: unknown): number {
  const n = Number(rawLevel);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(BONE_VAULT_MAX_LEVEL, Math.floor(n));
}

/** Additional Bone Storage granted by Bone Vault upgrades (+50M at Lv1, scaling exponentially). */
export function getBoneVaultBonus(vaultLevel: number): number {
  const lvl = normalizeBoneVaultLevel(vaultLevel);
  if (lvl <= 0) return 0;
  const raw = BASE_BONE_CAP * (Math.pow(1.65, lvl) - 1);
  return Math.min(MAX_SAFE_BONE_CAP, Math.max(50_000_000, Math.round(raw / 5_000_000) * 5_000_000));
}

/** Bone cost for the next Bone Vault upgrade (always priced below current cap so it remains purchasable). */
export function getBoneVaultUpgradeCost(currentVaultLevel: number, prestigeLevel = 0): number {
  const lvl = normalizeBoneVaultLevel(currentVaultLevel);
  if (lvl >= BONE_VAULT_MAX_LEVEL) return 0;
  const p = normalizePrestigeLevel(prestigeLevel);
  const prestigeScale = Math.pow(1 + 0.35 * p, 1.15);
  const raw = BONE_VAULT_BASE_COST * Math.pow(BONE_VAULT_COST_MULT, lvl) * prestigeScale;
  const rounded = Math.round(raw / 500_000) * 500_000;
  const currentStaticCap = getEffectiveBoneCap(p, lvl, 0);
  return Math.min(Math.floor(currentStaticCap * 0.8), Math.max(BONE_VAULT_BASE_COST, rounded));
}

/**
 * Effective Bone storage cap:
 * - Scales super-linearly with Prestige rank: 50M * (1 + 0.5*P)^1.35 (P0=50M, P1=85M, P2=130M, P5=310M)
 * - Adds Bone Vault upgrade capacity
 * - Guarantees at least 6 hours of untreated live production capacity when BPM is supplied
 */
export function getEffectiveBoneCap(
  prestigeLevel: number,
  vaultLevel = 0,
  untreatedBonesPerMin = 0
): number {
  const lvl = normalizePrestigeLevel(prestigeLevel);
  const rawPrestigeCap = BASE_BONE_CAP * Math.pow(1 + 0.5 * lvl, 1.35);
  const prestigeCap = lvl === 0
    ? BASE_BONE_CAP
    : Math.max(BASE_BONE_CAP + lvl * PRESTIGE_BONE_CAP_STEP, Math.round(rawPrestigeCap / 5_000_000) * 5_000_000);
  const staticCap = prestigeCap + getBoneVaultBonus(vaultLevel);
  const safeBpm = Number.isFinite(untreatedBonesPerMin) && untreatedBonesPerMin > 0 ? untreatedBonesPerMin : 0;
  const dynamicFloor = safeBpm > 0
    ? Math.ceil((safeBpm * DYNAMIC_BONE_CAP_LIVE_MINUTES) / 5_000_000) * 5_000_000
    : 0;
  return Math.min(MAX_SAFE_BONE_CAP, Math.max(staticCap, dynamicFloor));
}

/** Prestige-scaled Bone cost for Park Expansion (8x8): 2.5M at P0, scaling smoothly each Prestige. */
export function getPrestigeExpansionBoneCost(prestigeLevel: number): number {
  const lvl = normalizePrestigeLevel(prestigeLevel);
  if (lvl === 0) return BASE_EXPANSION_BONE_COST;
  const raw = BASE_EXPANSION_BONE_COST * Math.pow(1 + 0.5 * lvl, 1.35);
  return Math.min(MAX_SAFE_BONE_CAP, Math.round(raw / 50_000) * 50_000);
}

/** Prestige-scaled Magic Bone cost for Park Expansion (8x8): 5,000 at P0, +35% per Prestige. */
export function getPrestigeExpansionMagicCost(prestigeLevel: number): number {
  const lvl = normalizePrestigeLevel(prestigeLevel);
  if (lvl === 0) return BASE_EXPANSION_MAGIC_COST;
  return Math.round((BASE_EXPANSION_MAGIC_COST * (1 + 0.35 * lvl)) / 100) * 100;
}

/** Prestige-scaled Magic Bone cost for Grand Doghouse Manor: 5,000 at P0, +35% per Prestige. */
export function getPrestigeManorMagicCost(prestigeLevel: number): number {
  const lvl = normalizePrestigeLevel(prestigeLevel);
  if (lvl === 0) return BASE_MANOR_MAGIC_COST;
  return Math.round((BASE_MANOR_MAGIC_COST * (1 + 0.35 * lvl)) / 100) * 100;
}

/** Prestige-scaled Run Bones target for Legacy Milestone #4: 15M at P0, scaling with Prestige. */
export function getPrestigeLegacyRunBonesTarget(prestigeLevel: number): number {
  const lvl = normalizePrestigeLevel(prestigeLevel);
  if (lvl === 0) return BASE_LEGACY_RUN_BONES_TARGET;
  const raw = BASE_LEGACY_RUN_BONES_TARGET * Math.pow(1 + 0.5 * lvl, 1.35);
  return Math.min(MAX_SAFE_BONE_CAP, Math.round(raw / 500_000) * 500_000);
}

/** Stat multiplier for Landmark Decor upgrade tiers (Tier I = 1.0x, Tier II = 1.25x, Tier III = 1.50x). */
export function getDecorTierStatMultiplier(rawTier: unknown): number {
  const tier = Math.max(1, Math.min(DECOR_UPGRADE_MAX_TIER, Math.floor(Number(rawTier) || 1)));
  return 1 + (tier - 1) * 0.25;
}

/** Check whether a decor type supports Tier II / Tier III upgrades. */
export function isUpgradeableDecorType(type: string): type is UpgradeableDecorType {
  return (UPGRADEABLE_DECOR_TYPES as readonly string[]).includes(type);
}

/** Compute Bone & Magic Bone cost to upgrade an owned landmark decoration from currentTier (1 or 2) to nextTier. */
export function getDecorUpgradeCost(
  baseMagicCost: number,
  currentTier: number,
  prestigeLevel = 0
): { bones: number; magic: number } {
  const tier = Math.max(1, Math.min(DECOR_UPGRADE_MAX_TIER, Math.floor(Number(currentTier) || 1)));
  if (tier >= DECOR_UPGRADE_MAX_TIER) return { bones: 0, magic: 0 };
  const p = normalizePrestigeLevel(prestigeLevel);
  const magicMult = tier === 1 ? 1.5 : 3.0;
  const boneBase = tier === 1 ? 5_000_000 : 15_000_000;
  const magic = Math.round((baseMagicCost * magicMult * (1 + 0.25 * p)) / 50) * 50;
  const bones = Math.round((boneBase * Math.pow(1 + 0.4 * p, 1.2)) / 250_000) * 250_000;
  return { bones, magic };
}

/** Magic Bone cost for the deterministic Shiny Grooming Charm by breed tier. */
export function getShinyGroomingCost(tier: string): number {
  if (tier === 'small') return SHINY_GROOMING_COSTS.small;
  if (tier === 'working') return SHINY_GROOMING_COSTS.working;
  if (tier === 'athletic') return SHINY_GROOMING_COSTS.athletic;
  return SHINY_GROOMING_COSTS.giant;
}

/** Permanent Bone payout multiplier: 1 + prestigeBonusTotal. */
export function getPrestigeBoneMult(prestigeBonusTotal: number): number {
  return Math.round((1 + normalizePrestigeBonus(prestigeBonusTotal)) * 10_000) / 10_000;
}

/** Permanent Magic Bone rewards multiplier: 1 + prestigeBonusTotal. */
export function getPrestigeMagicMult(prestigeBonusTotal: number): number {
  return Math.round((1 + normalizePrestigeBonus(prestigeBonusTotal)) * 10_000) / 10_000;
}

/** Permanent Pup XP multiplier: 1 + prestigeBonusTotal. */
export function getPrestigeXpMult(prestigeBonusTotal: number): number {
  return Math.round((1 + normalizePrestigeBonus(prestigeBonusTotal)) * 10_000) / 10_000;
}

/** Magic Bones carried over on Prestige (0% — both Bones and Magic Bones reset to 0). */
export function getPrestigeMagicCarryover(rawMagicBones: unknown): number {
  const n = Number(rawMagicBones);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n * PRESTIGE_MAGIC_CARRYOVER_RATE);
}

/** Permanent Shiny Odds boost multiplier: min(3, 1 + prestigeBonusTotal). */
export function getPrestigeShinyBoost(prestigeBonusTotal: number): number {
  const mult = Math.round((1 + normalizePrestigeBonus(prestigeBonusTotal)) * 10_000) / 10_000;
  return Math.min(PRESTIGE_SHINY_BOOST_CAP, mult);
}

/** Effective adopt/spawn Shiny probability given Manor status, Prestige bonus, weather multiplier, and Full Moon multiplier. */
export function getEffectiveSpawnShinyOdds(
  hasManorPlaced: boolean,
  prestigeBonusTotal: number,
  weatherShinyMult = 1,
  fullMoonShinyMult = 1
): number {
  const base = hasManorPlaced ? MANOR_SPAWN_SHINY_ODDS : BASE_SPAWN_SHINY_ODDS;
  const safeWeatherMult = Number.isFinite(weatherShinyMult) && weatherShinyMult > 0 ? weatherShinyMult : 1;
  const safeFullMoonMult = Number.isFinite(fullMoonShinyMult) && fullMoonShinyMult > 0 ? fullMoonShinyMult : 1;
  return Math.min(0.5, base * getPrestigeShinyBoost(prestigeBonusTotal) * safeWeatherMult * safeFullMoonMult);
}

/** Effective reroll Shiny probability given Manor status, Prestige bonus, weather multiplier, and Full Moon multiplier. */
export function getEffectiveRerollShinyOdds(
  hasManorPlaced: boolean,
  prestigeBonusTotal: number,
  weatherShinyMult = 1,
  fullMoonShinyMult = 1
): number {
  const base = hasManorPlaced ? MANOR_REROLL_SHINY_ODDS : BASE_REROLL_SHINY_ODDS;
  const safeWeatherMult = Number.isFinite(weatherShinyMult) && weatherShinyMult > 0 ? weatherShinyMult : 1;
  const safeFullMoonMult = Number.isFinite(fullMoonShinyMult) && fullMoonShinyMult > 0 ? fullMoonShinyMult : 1;
  return Math.min(0.5, base * getPrestigeShinyBoost(prestigeBonusTotal) * safeWeatherMult * safeFullMoonMult);
}

/**
 * Scale an integer Magic Bone drop by the Prestige Magic multiplier using
 * stochastic rounding so small drops (e.g. 1 or 2 Magic Bones at +5%..+15%)
 * deliver their exact expected value rather than rounding away to 0 bonus.
 */
export function scaleMagicDrop(
  baseAmount: number,
  prestigeBonusTotal: number,
  rng: () => number = Math.random
): number {
  const safeBase = Math.max(0, Number(baseAmount) || 0);
  if (safeBase <= 0) return 0;
  const exact = safeBase * getPrestigeMagicMult(prestigeBonusTotal);
  const whole = Math.floor(exact);
  const frac = exact - whole;
  return whole + (frac > 0 && rng() < frac ? 1 : 0);
}

/** Scale a larger lump-sum Magic Bone reward (offerings, goals, jackpots) deterministically. */
export function scaleMagicReward(baseAmount: number, prestigeBonusTotal: number): number {
  const safeBase = Math.max(0, Number(baseAmount) || 0);
  if (safeBase <= 0) return 0;
  return Math.max(1, Math.round(safeBase * getPrestigeMagicMult(prestigeBonusTotal)));
}

/** Clamp a Bones balance safely into [0, effectiveBoneCap]. */
export function clampBonesToCap(
  rawBones: unknown,
  prestigeLevel: number,
  vaultLevel = 0,
  untreatedBonesPerMin = 0
): number {
  const cap = getEffectiveBoneCap(prestigeLevel, vaultLevel, untreatedBonesPerMin);
  const n = Number(rawBones);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(cap, n);
}

/** Compute dynamic Fresh Toy cost anchored to untreated Bones/min, rounded to nearest 500, with cap scaling by Bone Cap. */
export function computeFreshToyCost(
  kind: 'ball' | 'duck' | 'frisbee',
  untreatedBonesPerMin: number,
  currentBoneCap?: number
): number {
  const cfg = FRESH_TOY_PRICING_TABLE[kind];
  const safeBpm = Number.isFinite(untreatedBonesPerMin) && untreatedBonesPerMin > 0 ? untreatedBonesPerMin : 0;
  const effectiveMax =
    typeof currentBoneCap === 'number' && Number.isFinite(currentBoneCap) && currentBoneCap > 0
      ? Math.max(cfg.maxCost, Math.round((currentBoneCap * cfg.capShareOfBoneCap) / 500) * 500)
      : cfg.maxCost;
  const raw = Math.round((safeBpm * cfg.bpmFactor) / 500) * 500;
  return Math.max(cfg.minCost, Math.min(effectiveMax, raw));
}

export interface ManualTapBonesInput {
  digPower: number;
  cupMult?: number;
  freeSnapsMult?: number;
  fullMoonBoneMult?: number;
  prestigeBoneMult?: number;
  moodBoneMult?: number;
  weatherBoneMult?: number;
  decorBoneMult?: number;
  treasureBoneMult?: number;
}

/**
 * Compute Bones earned from a manual grass tap.
 * Preserves exact Day-1 pacing (1 Bone/tap at base multipliers) while scaling
 * smoothly with park-wide progression (Prestige, Mood, Weather, Decor, and sqrt of
 * Treasure bone multiplier) so active tapping stays rewarding in mid/late game
 * without overshadowing idle pack income.
 */
export function computeManualTapBones(input: ManualTapBonesInput): number {
  const safePos = (v: number | undefined, fallback = 1): number =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : fallback;
  const digPower = safePos(input.digPower, 1);
  const cupMult = safePos(input.cupMult, 1);
  const freeSnapsMult = safePos(input.freeSnapsMult, 1);
  const fullMoonBoneMult = safePos(input.fullMoonBoneMult, 1);
  const prestigeBoneMult = safePos(input.prestigeBoneMult, 1);
  const moodBoneMult = safePos(input.moodBoneMult, 1);
  const weatherBoneMult = safePos(input.weatherBoneMult, 1);
  const decorBoneMult = safePos(input.decorBoneMult, 1);
  const treasureBoneMult = Math.max(1, safePos(input.treasureBoneMult, 1));
  const treasureTapScale = Math.sqrt(treasureBoneMult);

  const raw =
    digPower *
    cupMult *
    freeSnapsMult *
    fullMoonBoneMult *
    prestigeBoneMult *
    moodBoneMult *
    weatherBoneMult *
    decorBoneMult *
    treasureTapScale;
  return Math.max(1, Math.round(raw * 10) / 10);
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
  maxOfflineRate?: number;
  offlineMagicBonus?: number;
  extraTreatBones?: number;
  extraTreatMagic?: number;
}): { bones: number; magic: number; bonusMagic: number } {
  const maxRate = Math.max(
    MAX_TOTAL_OFFLINE_RATE,
    Math.min(FRESH_DUCK_MAX_OFFLINE_RATE, Number(params.maxOfflineRate) || MAX_TOTAL_OFFLINE_RATE)
  );
  const rate = Math.max(0, Math.min(maxRate, Number(params.offlineRate) || 0));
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
  /** Accumulated permanent Prestige bonus decimal (defaults to prestigeLevel * 0.05 if omitted). */
  prestigeBonusTotal?: number;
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
  prestigeBonusTotal: number;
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
  const prestigeBonusTotal = normalizePrestigeBonus(
    cfg.prestigeBonusTotal !== undefined ? cfg.prestigeBonusTotal : prestigeLevel * PRESTIGE_BASE_BONUS
  );
  const boneCap = getEffectiveBoneCap(prestigeLevel);
  const boneMult = getPrestigeBoneMult(prestigeBonusTotal);
  const magicMult = getPrestigeMagicMult(prestigeBonusTotal);
  const shinyBoost = getPrestigeShinyBoost(prestigeBonusTotal);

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
    prestigeBonusTotal,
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
