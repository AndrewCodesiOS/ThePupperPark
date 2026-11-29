/**
 * Pure Park Prestige rules, unlock gating, preview summary, and state transition.
 *
 * User-confirmed rules:
 * - Unlock milestone: Own Grand Doghouse Manor AND Park Expansion (8x8).
 * - Shiny Dog carryover: Auto-keep all Shiny Dogs in active pack at Level 1.
 *   (0-Shiny fallback creates a fresh Level 1 starter Aussie "Biscuit";
 *    7-8 Shiny Dogs are ALL preserved safely without truncation.)
 * - Permanent rewards per Prestige Star:
 *   +25% Bone payout, +15% Magic Bone rewards, +25M Bone Cap, +15% Shiny odds (up to 3x).
 * - Kept across Prestige: Shiny Dogs, Treasures/Relics, Achievements, Ground Tiles,
 *   Manor Colors, Daily Goals / Check-in streak, lifetime stats & user preferences.
 * - Reset for fresh run: Bones, Magic Bones, non-shiny pups & breed costs, toys & fresh timers,
 *   active treats, decor inventory & placed decor, painted tile map, Park Expansion (back to 7x7),
 *   starter landmark visibility.
 */

import {
  getEffectiveBoneCap,
  getEffectiveRerollShinyOdds,
  getEffectiveSpawnShinyOdds,
  getPrestigeBoneMult,
  getPrestigeMagicMult,
  getPrestigeShinyBoost,
  normalizePrestigeLevel
} from './economy';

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
  prestigeLevel?: number;
}

export interface PrestigeEligibility {
  hasManor: boolean;
  hasExpansion: boolean;
  canPrestige: boolean;
}

export interface PrestigePreview {
  currentLevel: number;
  nextLevel: number;
  eligibility: PrestigeEligibility;
  shinyDogsToKeep: Array<{ id: string; name: string; breed: string; shinyColor: string | null }>;
  willReceiveStarterPup: boolean;
  currentBonuses: {
    boneMult: number;
    magicMult: number;
    boneCap: number;
    shinyBoost: number;
    spawnShinyOdds: number;
    rerollShinyOdds: number;
  };
  nextBonuses: {
    boneMult: number;
    magicMult: number;
    boneCap: number;
    shinyBoost: number;
    spawnShinyOdds: number;
    rerollShinyOdds: number;
  };
}

/** Check whether the player owns the Grand Doghouse Manor (placed or in inventory). */
export function ownsGrandDoghouseManor(state: Pick<PrestigeCheckState, 'placedDecorations' | 'decorInventory'>): boolean {
  const placed = Array.isArray(state.placedDecorations)
    && state.placedDecorations.some(d => d && d.type === 'doghouseManor');
  const inInventory = (Number(state.decorInventory?.doghouseManor) || 0) > 0;
  return placed || inInventory;
}

/** Determine whether a park meets both Prestige milestones (Grand Manor + 8x8 Expansion). */
export function canPrestigePark(state: PrestigeCheckState): PrestigeEligibility {
  const hasManor = ownsGrandDoghouseManor(state);
  const hasExpansion = Boolean(state.parkExpanded);
  return {
    hasManor,
    hasExpansion,
    canPrestige: hasManor && hasExpansion
  };
}

/** Build the before/after Prestige preview displayed in the Decor card & confirmation modal. */
export function getPrestigePreview(state: PrestigeCheckState): PrestigePreview {
  const currentLevel = normalizePrestigeLevel(state.prestigeLevel);
  const nextLevel = currentLevel + 1;
  const eligibility = canPrestigePark(state);
  const hasManorPlaced = Array.isArray(state.placedDecorations)
    && state.placedDecorations.some(d => d && d.type === 'doghouseManor');

  const shinyDogsToKeep = (Array.isArray(state.roster) ? state.roster : [])
    .filter(d => Boolean(d && d.isShiny))
    .map(d => ({
      id: d.id,
      name: d.name,
      breed: d.breed,
      shinyColor: d.shinyColor ?? null
    }));

  return {
    currentLevel,
    nextLevel,
    eligibility,
    shinyDogsToKeep,
    willReceiveStarterPup: shinyDogsToKeep.length === 0,
    currentBonuses: {
      boneMult: getPrestigeBoneMult(currentLevel),
      magicMult: getPrestigeMagicMult(currentLevel),
      boneCap: getEffectiveBoneCap(currentLevel),
      shinyBoost: getPrestigeShinyBoost(currentLevel),
      spawnShinyOdds: getEffectiveSpawnShinyOdds(hasManorPlaced, currentLevel),
      rerollShinyOdds: getEffectiveRerollShinyOdds(hasManorPlaced, currentLevel)
    },
    nextBonuses: {
      boneMult: getPrestigeBoneMult(nextLevel),
      magicMult: getPrestigeMagicMult(nextLevel),
      boneCap: getEffectiveBoneCap(nextLevel),
      shinyBoost: getPrestigeShinyBoost(nextLevel),
      spawnShinyOdds: getEffectiveSpawnShinyOdds(false, nextLevel),
      rerollShinyOdds: getEffectiveRerollShinyOdds(false, nextLevel)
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
  createInitialDogCounts: () => Record<string, number>;
  createDefaultStarterProps: () => unknown;
  createDefaultCosts: () => Record<string, number>;
  rebuildNamePool: (usedLowerNames: Set<string>) => string[];
  prevState: TState & PrestigeCheckState & {
    roster: TRoster[];
    totalPrestiges?: number;
    prestigeLevel?: number;
  };
}

/**
 * Pure, deterministic state transition for Park Prestige.
 * Throws if eligibility requirements (Grand Doghouse Manor + Park Expansion) are not met.
 */
export function buildPrestigedState<TState extends Record<string, unknown>, TRoster extends PrestigeRosterDog>(
  deps: BuildPrestigedStateDeps<TState, TRoster>
): TState & PrestigeCheckState & { roster: TRoster[]; prestigeLevel: number; totalPrestiges: number } {
  const { prevState, nowMs, todayDateKey } = deps;
  const eligibility = canPrestigePark(prevState);
  if (!eligibility.canPrestige) {
    throw new Error('Park Prestige requires both Grand Doghouse Manor and Park Expansion (8x8).');
  }

  const nextPrestigeLevel = normalizePrestigeLevel(prevState.prestigeLevel) + 1;
  const nextTotalPrestiges = Math.max(nextPrestigeLevel, normalizePrestigeLevel(prevState.totalPrestiges) + 1);

  const carriedShinies = (Array.isArray(prevState.roster) ? prevState.roster : [])
    .filter(d => Boolean(d && d.isShiny))
    .map(d => resetCarriedShinyDog(d) as TRoster);

  const nextRoster: TRoster[] = carriedShinies.length > 0
    ? carriedShinies
    : [deps.createStarterPup()];

  const usedNames = new Set(
    nextRoster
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

  // Return new state object preserving all permanent unlocks & lifetime records while resetting run state
  return {
    ...prevState,
    // Prestige counters
    prestigeLevel: nextPrestigeLevel,
    totalPrestiges: nextTotalPrestiges,

    // Fresh run currencies & cap flags
    bones: 0,
    magicBones: 0,
    boneCapReachedNotified: false,

    // Active pack (all Shiny Dogs carried at Level 1, or fresh starter Biscuit)
    roster: nextRoster,
    dogs: nextDogs,
    shinyDogs: nextShinyDogs,
    namePool: deps.rebuildNamePool(usedNames),
    nextNameIndex: nextRoster.length,
    uniqueBreedsOwned: Array.from(uniqueBreedsSet),

    // Reset Park layout & decor (keep unlockedTiles, unlockedManorColors, manorColor, selectedMushroomColor)
    decorInventory: deps.createEmptyDecorInventory(),
    placedDecorations: [],
    starterProps: deps.createDefaultStarterProps(),
    isPlacingDecor: false,
    activeDecorType: null,
    isClearingDecor: false,
    tileMap: {},
    parkExpanded: false,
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
    lastWhistleBoostAt: 0,
    lastFreeTreatAt: 0,
    costs: deps.createDefaultCosts(),
    cameraAngle: 0,
    zoomLevel: 1,
    lastSaveTime: nowMs
  };
}
