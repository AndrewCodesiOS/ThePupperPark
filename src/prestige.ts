/**
 * Pure Park Prestige rules, unlock gating, Park Legacy depth milestones,
 * preview summary, and deterministic state transition.
 *
 * Rules:
 * - Unlock milestone: Own Grand Doghouse Manor, Park Expansion (8x8), AND reach Max Pack Happiness (100%).
 * - Hybrid Permanent Bonus per Prestige:
 *   - Base: +10% (+0.10x) to Bone Payout, Magic Bone Rewards, Pup XP, and Shiny Odds (up to 3x cap) +25M Bone Cap.
 *   - Park Legacy Milestones (+3% each, up to +15% extra -> +25% max per run):
 *     1. Max all 3 Toys
 *     2. Place 20+ Park Decorations
 *     3. Reach 250+ Combined Pack Levels
 *     4. Earn 15M+ Bones in this park
 *     5. Hit your current Bone Cap
 * - Currencies: Both Bones and Magic Bones reset to 0 on Prestige (spend extra Magic Bones on permanent Ground Tiles beforehand).
 * - Shiny Dog carryover: Auto-keep all Shiny Dogs in active pack at Level 1.
 *   (0-Shiny fallback creates a fresh Level 1 starter Aussie "Biscuit";
 *    7-8 Shiny Dogs are ALL preserved safely without truncation.)
 * - Kept across Prestige: Shiny Dogs (Lv 1), Discovered Treasures (reset to Rank I), Achievements,
 *   Unlocked Ground Tiles, Daily Goals / Check-in streak, lifetime stats & user preferences.
 */

import {
  PRESTIGE_BASE_BONUS,
  PRESTIGE_LEGACY_STEP,
  getEffectiveBoneCap,
  getEffectiveRerollShinyOdds,
  getEffectiveSpawnShinyOdds,
  getPrestigeBoneMult,
  getPrestigeExpansionBoneCost,
  getPrestigeExpansionMagicCost,
  getPrestigeLegacyRunBonesTarget,
  getPrestigeMagicCarryover,
  getPrestigeMagicMult,
  getPrestigeManorMagicCost,
  getPrestigeShinyBoost,
  getPrestigeXpMult,
  normalizePrestigeBonus,
  normalizePrestigeLevel
} from './economy';
import { SavedPerkLike, resetTreasuresToRankOne } from './treasures';
import { sanitizePackPresets } from './packPresets';
import { sanitizeParkPresets } from './parkPresets';

export const PRESTIGE_LEGACY_DECOR_TARGET = 12;
export const PRESTIGE_NON_FUNCTIONAL_DECOR_TYPES = new Set(['steppingPath', 'fence', 'parkSign']);
export const PRESTIGE_MAX_HAPPINESS_TARGET = 100;
export const PRESTIGE_LEGACY_PACK_LEVEL_TARGET = 250;
export const PRESTIGE_LEGACY_RUN_BONES_TARGET = 15_000_000;
export const PRESTIGE_MAX_DIG_POWER = 15;
export const PRESTIGE_MAX_IDLE_MULTIPLIER = 0.30;
export const PRESTIGE_MAX_SPEED_MULTIPLIER = 1.80;

export interface PrestigeRosterDog {
  id: string;
  breed: string;
  name: string;
  isShiny: boolean;
  shinyColor: string | null;
  level: number;
  xp: number;
  bonesEarned: number;
  digsCompleted?: number;
  isFavorite?: boolean;
  bonusPayout: number;
  bonusScaling: number;
  bonusXp: number;
  rollGrade: string;
  rerollCount?: number;
  lastPetHappinessAt?: number;
}

export interface PrestigeCheckState {
  parkExpanded: boolean;
  placedDecorations: Array<{ type: string }>;
  decorInventory: Record<string, number>;
  roster: PrestigeRosterDog[];
  dogBox?: PrestigeRosterDog[];
  prestigeLevel?: number;
  prestigeBonusTotal?: number;
  bones?: number;
  magicBones?: number;
  runBonesEarned?: number;
  runBoneCapReached?: boolean;
  packHappiness?: number;
  runMaxHappinessReached?: boolean;
  digPower?: number;
  idleMultiplier?: number;
  speedMultiplier?: number;
}

export interface PrestigeEligibility {
  hasManor: boolean;
  hasExpansion: boolean;
  hasMaxHappiness: boolean;
  canPrestige: boolean;
}

export type PrestigeLegacyMilestoneId =
  | 'allToysMaxed'
  | 'decorPlaced10'
  | 'packLevels250'
  | 'runBones15m'
  | 'boneCapHit';

export interface PrestigeLegacyMilestone {
  id: PrestigeLegacyMilestoneId;
  label: string;
  progressLabel: string;
  completed: boolean;
  bonusDecimal: number;
}

export interface RunPrestigeBonusSummary {
  baseBonus: number;
  legacyBonus: number;
  totalRunBonus: number;
  completedCount: number;
  totalCount: number;
  milestones: PrestigeLegacyMilestone[];
}

export interface PrestigePreview {
  currentLevel: number;
  nextLevel: number;
  currentBonusTotal: number;
  nextBonusTotal: number;
  runBonus: RunPrestigeBonusSummary;
  eligibility: PrestigeEligibility;
  shinyDogsToKeep: Array<{ id: string; name: string; breed: string; shinyColor: string | null }>;
  willReceiveStarterPup: boolean;
  magicBonesToKeep: number;
  magicBonesToReset: number;
  currentBonuses: {
    boneMult: number;
    magicMult: number;
    xpMult: number;
    boneCap: number;
    shinyBoost: number;
    spawnShinyOdds: number;
    rerollShinyOdds: number;
  };
  nextBonuses: {
    boneMult: number;
    magicMult: number;
    xpMult: number;
    boneCap: number;
    shinyBoost: number;
    spawnShinyOdds: number;
    rerollShinyOdds: number;
    nextExpansionBoneCost: number;
    nextExpansionMagicCost: number;
    nextManorMagicCost: number;
  };
}

/** Check whether the player owns the Grand Doghouse Manor (placed or in inventory). */
export function ownsGrandDoghouseManor(state: Pick<PrestigeCheckState, 'placedDecorations' | 'decorInventory'>): boolean {
  const placed = Array.isArray(state.placedDecorations)
    && state.placedDecorations.some(d => d && d.type === 'doghouseManor');
  const inInventory = (Number(state.decorInventory?.doghouseManor) || 0) > 0;
  return placed || inInventory;
}

/** Determine whether a park meets all Prestige milestones (Grand Manor + 8x8 Expansion + 100% Max Happiness). */
export function canPrestigePark(state: PrestigeCheckState): PrestigeEligibility {
  const hasManor = ownsGrandDoghouseManor(state);
  const hasExpansion = Boolean(state.parkExpanded);
  const hasMaxHappiness =
    Boolean(state.runMaxHappinessReached) ||
    (Number(state.packHappiness) || 0) >= PRESTIGE_MAX_HAPPINESS_TARGET - 0.5;
  return {
    hasManor,
    hasExpansion,
    hasMaxHappiness,
    canPrestige: hasManor && hasExpansion && hasMaxHappiness
  };
}

function formatCompactCount(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${m >= 10 || Number.isInteger(m) ? Math.floor(m) : m.toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `${Math.floor(value / 1_000)}K`;
  }
  return String(Math.floor(value));
}

/** Evaluate the 5 optional Park Legacy depth milestones for the current park run (+3% each). */
export function evaluatePrestigeLegacyMilestones(state: PrestigeCheckState): PrestigeLegacyMilestone[] {
  const currentLevel = normalizePrestigeLevel(state.prestigeLevel);
  const currentCap = getEffectiveBoneCap(currentLevel, Number((state as { boneVaultLevel?: number }).boneVaultLevel) || 0);
  const runBonesTarget = getPrestigeLegacyRunBonesTarget(currentLevel);
  const stepPct = Math.round(PRESTIGE_LEGACY_STEP * 100);
  const earnedTag = `+${stepPct}% Earned`;

  const digMaxed = (Number(state.digPower) || 0) >= PRESTIGE_MAX_DIG_POWER - 1e-6;
  const idleMaxed = (Number(state.idleMultiplier) || 0) >= PRESTIGE_MAX_IDLE_MULTIPLIER - 1e-6;
  const speedMaxed = (Number(state.speedMultiplier) || 0) >= PRESTIGE_MAX_SPEED_MULTIPLIER - 1e-6;
  const maxedToys = (digMaxed ? 1 : 0) + (idleMaxed ? 1 : 0) + (speedMaxed ? 1 : 0);

  const placedDecorCount = Array.isArray(state.placedDecorations)
    ? state.placedDecorations.filter(d => d && !PRESTIGE_NON_FUNCTIONAL_DECOR_TYPES.has(d.type)).length
    : 0;
  const combinedPackLevels = (Array.isArray(state.roster) ? state.roster : []).reduce(
    (sum, d) => sum + Math.max(1, Math.floor(Number(d?.level) || 1)),
    0
  );
  const runBones = Math.max(0, Number(state.runBonesEarned) || 0, Number(state.bones) || 0);
  const boneCapHit = Boolean(state.runBoneCapReached) || (Number(state.bones) || 0) >= currentCap;

  return [
    {
      id: 'allToysMaxed',
      label: 'Max all 3 Toys',
      progressLabel: maxedToys >= 3 ? earnedTag : `${maxedToys} / 3 Toys`,
      completed: maxedToys >= 3,
      bonusDecimal: PRESTIGE_LEGACY_STEP
    },
    {
      id: 'decorPlaced10',
      label: `Place ${PRESTIGE_LEGACY_DECOR_TARGET}+ Stat Park Decorations`,
      progressLabel:
        placedDecorCount >= PRESTIGE_LEGACY_DECOR_TARGET
          ? earnedTag
          : `${placedDecorCount} / ${PRESTIGE_LEGACY_DECOR_TARGET}`,
      completed: placedDecorCount >= PRESTIGE_LEGACY_DECOR_TARGET,
      bonusDecimal: PRESTIGE_LEGACY_STEP
    },
    {
      id: 'packLevels250',
      label: `Reach ${PRESTIGE_LEGACY_PACK_LEVEL_TARGET}+ Combined Pack Levels`,
      progressLabel:
        combinedPackLevels >= PRESTIGE_LEGACY_PACK_LEVEL_TARGET
          ? earnedTag
          : `${combinedPackLevels} / ${PRESTIGE_LEGACY_PACK_LEVEL_TARGET}`,
      completed: combinedPackLevels >= PRESTIGE_LEGACY_PACK_LEVEL_TARGET,
      bonusDecimal: PRESTIGE_LEGACY_STEP
    },
    {
      id: 'runBones15m',
      label: `Earn ${formatCompactCount(runBonesTarget)}+ Bones in this park`,
      progressLabel:
        runBones >= runBonesTarget
          ? earnedTag
          : `${formatCompactCount(runBones)} / ${formatCompactCount(runBonesTarget)}`,
      completed: runBones >= runBonesTarget,
      bonusDecimal: PRESTIGE_LEGACY_STEP
    },
    {
      id: 'boneCapHit',
      label: `Hit your ${formatCompactCount(currentCap)} Bone Cap`,
      progressLabel: boneCapHit ? earnedTag : 'Not Yet',
      completed: boneCapHit,
      bonusDecimal: PRESTIGE_LEGACY_STEP
    }
  ];
}

/** Compute the exact permanent bonus (+10% base + up to +15% Legacy) this park run will grant on Prestige. */
export function calculateRunPrestigeBonus(state: PrestigeCheckState): RunPrestigeBonusSummary {
  const milestones = evaluatePrestigeLegacyMilestones(state);
  const completedCount = milestones.filter(m => m.completed).length;
  const legacyBonus = Math.round(completedCount * PRESTIGE_LEGACY_STEP * 10_000) / 10_000;
  const totalRunBonus = Math.round((PRESTIGE_BASE_BONUS + legacyBonus) * 10_000) / 10_000;
  return {
    baseBonus: PRESTIGE_BASE_BONUS,
    legacyBonus,
    totalRunBonus,
    completedCount,
    totalCount: milestones.length,
    milestones
  };
}

/** Resolve accumulated Prestige bonus, falling back to prestigeLevel * 5% for legacy saves. */
export function resolvePrestigeBonusTotal(state: Pick<PrestigeCheckState, 'prestigeLevel' | 'prestigeBonusTotal'>): number {
  if (typeof state.prestigeBonusTotal === 'number' && Number.isFinite(state.prestigeBonusTotal) && state.prestigeBonusTotal >= 0) {
    return normalizePrestigeBonus(state.prestigeBonusTotal);
  }
  return normalizePrestigeBonus(normalizePrestigeLevel(state.prestigeLevel) * PRESTIGE_BASE_BONUS);
}

/** Build the before/after Prestige preview displayed in the Decor card & confirmation modal. */
export function getPrestigePreview(state: PrestigeCheckState): PrestigePreview {
  const currentLevel = normalizePrestigeLevel(state.prestigeLevel);
  const nextLevel = currentLevel + 1;
  const currentBonusTotal = resolvePrestigeBonusTotal(state);
  const runBonus = calculateRunPrestigeBonus(state);
  const nextBonusTotal = normalizePrestigeBonus(currentBonusTotal + runBonus.totalRunBonus);
  const eligibility = canPrestigePark(state);
  const hasManorPlaced = Array.isArray(state.placedDecorations)
    && state.placedDecorations.some(d => d && d.type === 'doghouseManor');

  const rosterShinies = (Array.isArray(state.roster) ? state.roster : []).filter(d => Boolean(d && d.isShiny));
  const boxShinies = (Array.isArray(state.dogBox) ? state.dogBox : []).filter(d => Boolean(d && d.isShiny));
  const shinyDogsToKeep = [...rosterShinies, ...boxShinies]
    .map(d => ({
      id: d.id,
      name: d.name,
      breed: d.breed,
      shinyColor: d.shinyColor ?? null
    }));

  const currentMagic = Math.max(0, Math.floor(Number(state.magicBones) || 0));
  const magicBonesToKeep = getPrestigeMagicCarryover(currentMagic);
  const magicBonesToReset = Math.max(0, currentMagic - magicBonesToKeep);

  return {
    currentLevel,
    nextLevel,
    currentBonusTotal,
    nextBonusTotal,
    runBonus,
    eligibility,
    shinyDogsToKeep,
    willReceiveStarterPup: shinyDogsToKeep.length === 0,
    magicBonesToKeep,
    magicBonesToReset,
    currentBonuses: {
      boneMult: getPrestigeBoneMult(currentBonusTotal),
      magicMult: getPrestigeMagicMult(currentBonusTotal),
      xpMult: getPrestigeXpMult(currentBonusTotal),
      boneCap: getEffectiveBoneCap(currentLevel),
      shinyBoost: getPrestigeShinyBoost(currentBonusTotal),
      spawnShinyOdds: getEffectiveSpawnShinyOdds(hasManorPlaced, currentBonusTotal),
      rerollShinyOdds: getEffectiveRerollShinyOdds(hasManorPlaced, currentBonusTotal)
    },
    nextBonuses: {
      boneMult: getPrestigeBoneMult(nextBonusTotal),
      magicMult: getPrestigeMagicMult(nextBonusTotal),
      xpMult: getPrestigeXpMult(nextBonusTotal),
      boneCap: getEffectiveBoneCap(nextLevel),
      shinyBoost: getPrestigeShinyBoost(nextBonusTotal),
      spawnShinyOdds: getEffectiveSpawnShinyOdds(false, nextBonusTotal),
      rerollShinyOdds: getEffectiveRerollShinyOdds(false, nextBonusTotal),
      nextExpansionBoneCost: getPrestigeExpansionBoneCost(nextLevel),
      nextExpansionMagicCost: getPrestigeExpansionMagicCost(nextLevel),
      nextManorMagicCost: getPrestigeManorMagicCost(nextLevel)
    }
  };
}

/**
 * Reset a carried Shiny Dog cleanly to Level 1 while preserving its Shiny identity,
 * name, favorite status, and rolled bonus traits.
 */
export function resetCarriedShinyDog(dog: PrestigeRosterDog): PrestigeRosterDog {
  return {
    ...dog,
    isShiny: true,
    level: 1,
    xp: 0,
    bonesEarned: 0,
    digsCompleted: 0,
    lastPetHappinessAt: 0
  };
}

/**
 * Compute the effective active roster capacity so carried Shiny Dogs (e.g., 7 or 8
 * carried into a newly prestiged 7x7 park with 6 base slots) are NEVER truncated.
 */
export function getSafeMaxActiveDogs(
  parkExpanded: boolean,
  currentRosterLength: number,
  baseMaxDogs = 6,
  expandedMaxDogs = 8
): number {
  const slotCap = parkExpanded ? expandedMaxDogs : baseMaxDogs;
  return Math.max(slotCap, Math.max(0, Math.floor(currentRosterLength)));
}

/** Return true if recruiting a brand-new pup is allowed given base/expanded slot cap. */
export function canRecruitNewDog(
  parkExpanded: boolean,
  currentRosterLength: number,
  baseMaxDogs = 6,
  expandedMaxDogs = 8
): boolean {
  const slotCap = parkExpanded ? expandedMaxDogs : baseMaxDogs;
  return currentRosterLength < slotCap;
}

export interface BuildPrestigedStateDeps<TState extends Record<string, unknown>, TRoster extends PrestigeRosterDog> {
  nowMs: number;
  todayDateKey: string;
  baseDigPower: number;
  baseSpeedMultiplier: number;
  baseIdleMultiplier: number;
  baseMagicChance: number;
  baseHappinessFloor: number;
  createStarterPup: () => TRoster;
  createEmptyDecorInventory: () => Record<string, number>;
  createStarterPlacedDecorations?: () => Array<{ type: string; gx: number; gy: number; color?: string }>;
  createInitialDogCounts: () => Record<string, number>;
  createDefaultStarterProps?: () => unknown;
  createDefaultCosts: () => Record<string, number>;
  rebuildNamePool: (usedLowerNames: Set<string>) => string[];
  prevState: TState & PrestigeCheckState & {
    roster: TRoster[];
    dogBox?: TRoster[];
    totalPrestiges?: number;
    prestigeLevel?: number;
    prestigeBonusTotal?: number;
    totalPrestigeLegacyMilestones?: number;
    bestPrestigeLegacyMilestones?: number;
    maxShiniesCarriedPrestige?: number;
  };
}

/**
 * Pure, deterministic state transition for Park Prestige.
 * Throws if eligibility requirements (Grand Doghouse Manor + Park Expansion) are not met.
 */
export function buildPrestigedState<TState extends Record<string, unknown>, TRoster extends PrestigeRosterDog>(
  deps: BuildPrestigedStateDeps<TState, TRoster>
): TState & PrestigeCheckState & {
  roster: TRoster[];
  dogBox: TRoster[];
  prestigeLevel: number;
  totalPrestiges: number;
  prestigeBonusTotal: number;
  totalPrestigeLegacyMilestones: number;
  bestPrestigeLegacyMilestones: number;
  maxShiniesCarriedPrestige: number;
  runBonesEarned: number;
  runBoneCapReached: boolean;
  runMaxHappinessReached: boolean;
  boneVaultLevel: number;
  decorUpgradeLevels: Record<string, number>;
  kongCooldownUntil: number;
} {
  const { prevState, nowMs, todayDateKey } = deps;
  const eligibility = canPrestigePark(prevState);
  if (!eligibility.canPrestige) {
    throw new Error('Park Prestige requires Grand Doghouse Manor, Park Expansion (8x8), and Max Pack Happiness (100%).');
  }

  const nextPrestigeLevel = normalizePrestigeLevel(prevState.prestigeLevel) + 1;
  const nextTotalPrestiges = Math.max(nextPrestigeLevel, normalizePrestigeLevel(prevState.totalPrestiges) + 1);
  const prevBonusTotal = resolvePrestigeBonusTotal(prevState);
  const runBonus = calculateRunPrestigeBonus(prevState);
  const nextPrestigeBonusTotal = normalizePrestigeBonus(prevBonusTotal + runBonus.totalRunBonus);

  const carriedRosterShinies = (Array.isArray(prevState.roster) ? prevState.roster : [])
    .filter(d => Boolean(d && d.isShiny))
    .map(d => resetCarriedShinyDog(d) as TRoster);
  const carriedBoxShinies = (Array.isArray(prevState.dogBox) ? prevState.dogBox : [])
    .filter(d => Boolean(d && d.isShiny))
    .map(d => resetCarriedShinyDog(d) as TRoster);

  // Enforce 6 active slots on the freshly prestiged base park; overflow Shinies are safely kept in Dog Box
  const BASE_PRESTIGE_ACTIVE_SLOTS = 6;
  let nextRoster: TRoster[];
  let nextDogBox: TRoster[];
  if (carriedRosterShinies.length > 0) {
    nextRoster = carriedRosterShinies.slice(0, BASE_PRESTIGE_ACTIVE_SLOTS);
    const overflowRosterShinies = carriedRosterShinies.slice(BASE_PRESTIGE_ACTIVE_SLOTS);
    nextDogBox = [...overflowRosterShinies, ...carriedBoxShinies].slice(0, 50);
  } else if (carriedBoxShinies.length > 0) {
    nextRoster = [carriedBoxShinies[0]];
    nextDogBox = carriedBoxShinies.slice(1, 51);
  } else {
    nextRoster = [deps.createStarterPup()];
    nextDogBox = [];
  }

  const carriedShiniesCount = carriedRosterShinies.length + carriedBoxShinies.length;
  const carriedDogIds = new Set<string>([...nextRoster, ...nextDogBox].map(d => d.id));
  const nextPackPresets = sanitizePackPresets(
    (prevState as { packPresets?: unknown }).packPresets,
    carriedDogIds
  );
  const nextParkPresets = sanitizeParkPresets(
    (prevState as { parkPresets?: unknown }).parkPresets
  );

  const usedNames = new Set(
    [...nextRoster, ...nextDogBox]
      .map(d => (typeof d.name === 'string' ? d.name.trim().toLowerCase() : ''))
      .filter(Boolean)
  );

  // Sync dog counts & legacy shinyDogs mirror
  const nextDogs = deps.createInitialDogCounts();
  const nextShinyDogs: Array<{ breed: string; color: string | null }> = [];
  nextRoster.forEach(entry => {
    if (entry.isShiny) {
      nextShinyDogs.push({ breed: entry.breed, color: entry.shinyColor ?? null });
    } else if (nextDogs[entry.breed] !== undefined) {
      nextDogs[entry.breed] += 1;
    }
  });

  // Preserve uniqueBreedsOwned + ensure all active roster breeds are included
  const prevUniqueBreeds = Array.isArray(prevState.uniqueBreedsOwned)
    ? (prevState.uniqueBreedsOwned as string[])
    : [];
  const uniqueBreedsSet = new Set<string>(prevUniqueBreeds);
  nextRoster.forEach(entry => {
    if (entry.breed) uniqueBreedsSet.add(entry.breed);
  });

  const prevTotalLegacy = Math.max(0, Math.floor(Number(prevState.totalPrestigeLegacyMilestones) || 0));
  const prevBestLegacy = Math.max(0, Math.floor(Number(prevState.bestPrestigeLegacyMilestones) || 0));
  const prevMaxShiniesCarried = Math.max(0, Math.floor(Number(prevState.maxShiniesCarriedPrestige) || 0));
  const nextTotalPrestigeLegacyMilestones = prevTotalLegacy + runBonus.completedCount;
  const nextBestPrestigeLegacyMilestones = Math.max(prevBestLegacy, runBonus.completedCount);
  const nextMaxShiniesCarriedPrestige = Math.max(prevMaxShiniesCarried, carriedShiniesCount);

  // Return new state object preserving all permanent unlocks & lifetime records while resetting run state
  return {
    ...prevState,
    // Prestige counters & accumulated permanent bonus
    prestigeLevel: nextPrestigeLevel,
    totalPrestiges: nextTotalPrestiges,
    prestigeBonusTotal: nextPrestigeBonusTotal,
    totalPrestigeLegacyMilestones: nextTotalPrestigeLegacyMilestones,
    bestPrestigeLegacyMilestones: nextBestPrestigeLegacyMilestones,
    maxShiniesCarriedPrestige: nextMaxShiniesCarriedPrestige,

    // Fresh run currencies (all Bones & Magic Bones reset to 0), run legacy trackers & cap flags
    bones: 0,
    magicBones: getPrestigeMagicCarryover(prevState.magicBones),
    runBonesEarned: 0,
    runBoneCapReached: false,
    runMaxHappinessReached: false,
    boneCapReachedNotified: false,

    // Carry over all discovered Treasures reset to Rank I
    ...(Array.isArray(prevState.perks)
      ? { perks: resetTreasuresToRankOne(prevState.perks as SavedPerkLike[]) }
      : {}),

    // Active pack & Dog Box (all Shiny Dogs carried at Level 1, or fresh starter Biscuit)
    roster: nextRoster,
    dogBox: nextDogBox,
    packPresets: nextPackPresets,
    parkPresets: nextParkPresets,
    dogs: nextDogs,
    shinyDogs: nextShinyDogs,
    namePool: deps.rebuildNamePool(usedNames),
    nextNameIndex: nextRoster.length,
    uniqueBreedsOwned: Array.from(uniqueBreedsSet),

    // Reset Park layout & decor (keep unlockedTiles, decor color selections, manorColor, doghouseChristmasLights)
    decorInventory: deps.createEmptyDecorInventory(),
    decorUpgradeLevels: {},
    placedDecorations: deps.createStarterPlacedDecorations ? deps.createStarterPlacedDecorations() : [],
    doghousePos: { gx: 1, gy: 1 },
    doghouseRotation: 0,
    ...(deps.createDefaultStarterProps ? { starterProps: deps.createDefaultStarterProps() } : {}),
    isPlacingDecor: false,
    activeDecorType: null,
    isMovingDecor: false,
    movingDecorIndex: null,
    tileMap: {},
    parkExpanded: false,
    boneVaultLevel: 0,
    manorOfferingsDateKey: todayDateKey,
    manorOfferingsUsed: 0,
    isPaintingTiles: false,
    activeTileBrush: 'grass',

    // Reset Toys & Fresh Toy timers
    digPower: deps.baseDigPower,
    speedMultiplier: deps.baseSpeedMultiplier,
    idleMultiplier: deps.baseIdleMultiplier,
    magicChance: deps.baseMagicChance,
    hasTennisBall: false,
    hasFrisbee: false,
    hasDuck: false,
    freshBallUntil: 0,
    freshDuckUntil: 0,
    freshFrisbeeUntil: 0,

    // Reset active treats & timers
    kongTimer: 0,
    kongCooldownUntil: 0,
    baconTimer: 0,
    pupCupTimer: 0,
    xpTreatTimer: 0,
    feastTimer: 0,
    kongStacks: 0,
    baconStacks: 0,
    pupCupStacks: 0,
    xpTreatStacks: 0,
    feastStacks: 0,
    feastAnimTimer: 0,

    // Reset transient run flags & shop costs
    isDraftingPerk: false,
    treasurePityProgress: 0,
    packHappiness: deps.baseHappinessFloor,
    ...(prevState.dailyGoals && typeof prevState.dailyGoals === 'object'
      ? {
          dailyGoals: {
            ...(prevState.dailyGoals as Record<string, unknown>),
            bonesPerMinSnapshot: 0
          }
        }
      : {}),
    lastWhistleBoostAt: 0,
    lastFreeTreatAt: 0,
    lastTreatAt: nowMs,
    costs: deps.createDefaultCosts(),
    cameraAngle: 0,
    zoomLevel: 1,
    lastSaveTime: nowMs
  };
}
