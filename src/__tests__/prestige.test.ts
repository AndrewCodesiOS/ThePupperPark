import { describe, it, expect } from 'vitest';
import {
  PrestigeRosterDog,
  buildPrestigedState,
  canPrestigePark,
  canRecruitNewDog,
  getPrestigePreview,
  getSafeMaxActiveDogs
} from '../prestige';

function makeDog(overrides: Partial<PrestigeRosterDog> = {}): PrestigeRosterDog {
  return {
    id: overrides.id ?? `dog_${Math.random().toString(36).slice(2, 7)}`,
    breed: overrides.breed ?? 'aussie',
    name: overrides.name ?? 'Pup',
    isShiny: overrides.isShiny ?? false,
    shinyColor: overrides.shinyColor ?? null,
    level: overrides.level ?? 42,
    xp: overrides.xp ?? 180,
    bonesEarned: overrides.bonesEarned ?? 125_000,
    digsCompleted: overrides.digsCompleted ?? 900,
    isFavorite: overrides.isFavorite ?? false,
    bonusPayout: overrides.bonusPayout ?? 1.08,
    bonusScaling: overrides.bonusScaling ?? 1.06,
    bonusXp: overrides.bonusXp ?? 1.05,
    rollGrade: overrides.rollGrade ?? 'Great Roll',
    rerollCount: overrides.rerollCount ?? 2,
    lastPetHappinessAt: overrides.lastPetHappinessAt ?? 123456
  };
}

function makeEndgameState(roster: PrestigeRosterDog[], overrides: Record<string, unknown> = {}) {
  return {
    bones: 48_500_000,
    magicBones: 9_200,
    lifetimeBones: 120_000_000,
    lifetimeMagicBones: 24_000,
    prestigeLevel: 0,
    totalPrestiges: 0,
    parkExpanded: true,
    decorInventory: { doghouseManor: 1, fountain: 2, slide: 1 },
    placedDecorations: [{ id: 'm1', type: 'doghouseManor', gx: 0, gy: 0 }],
    tileMap: { '2,2': 'moss', '3,3': 'sand' },
    unlockedTiles: { cobble: true, sand: true, clover: true, moss: true },
    unlockedManorColors: { ivory: true, sage: false, rose: true, midnight: false },
    manorColor: 'rose',
    selectedMushroomColor: 'mint',
    perks: [{ id: 'diamond_bowl', name: 'Diamond Bowl', rank: 3 }],
    claimedAchievements: { ach_manor: true, ach_expand_park: true },
    dailyGoals: { dateKey: '2026-11-28', progress: { digs: 40 }, claimed: {}, bonusClaimed: false },
    checkInStreak: 7,
    bestCheckInStreak: 12,
    uniqueBreedsOwned: ['aussie', 'corgi', 'komondor'],
    hasTennisBall: true,
    hasFrisbee: true,
    hasDuck: true,
    digPower: 15,
    speedMultiplier: 1.8,
    idleMultiplier: 0.3,
    freshBallUntil: 9999999999999,
    kongTimer: 45,
    kongStacks: 2,
    packHappiness: 95,
    costs: { aussie: 9999, corgi: 50000 },
    dogs: { aussie: 1 },
    shinyDogs: [],
    roster,
    ...overrides
  };
}

function runPrestige(prevState: ReturnType<typeof makeEndgameState>) {
  return buildPrestigedState({
    nowMs: 1_760_000_000_000,
    todayDateKey: '2026-11-28',
    baseDigPower: 1,
    baseSpeedMultiplier: 1,
    baseIdleMultiplier: 0.1,
    baseMagicChance: 0.15,
    baseHappinessFloor: 40,
    createStarterPup: () => makeDog({ id: 'starter_biscuit', breed: 'aussie', name: 'Biscuit', isShiny: false, level: 1, xp: 0, bonesEarned: 0, digsCompleted: 0 }),
    createEmptyDecorInventory: () => ({ flowers: 0, mushrooms: 0, hydrant: 0, tree: 0, lamp: 0, fountain: 0, slide: 0, goldenHydrant: 0, doghouseManor: 0 }),
    createInitialDogCounts: () => ({ aussie: 0, corgi: 0, komondor: 0 }),
    createDefaultStarterProps: () => ({ tree: true, mushrooms: [true, true, true, true] }),
    createDefaultCosts: () => ({ aussie: 25, corgi: 120, toyBones: 100 }),
    rebuildNamePool: used => ['Milo', 'Luna', 'Biscuit'].filter(n => !used.has(n.toLowerCase())),
    prevState
  });
}

describe('Park Prestige Eligibility & State Transition', () => {
  it('requires BOTH Grand Doghouse Manor and Park Expansion (8x8) to prestige', () => {
    const base = makeEndgameState([makeDog()]);

    expect(canPrestigePark({ ...base, parkExpanded: false }).canPrestige).toBe(false);
    expect(canPrestigePark({ ...base, decorInventory: { doghouseManor: 0 }, placedDecorations: [] }).canPrestige).toBe(false);

    // Manor in inventory (unplaced) + Expansion still counts as owning Manor
    expect(
      canPrestigePark({ ...base, decorInventory: { doghouseManor: 1 }, placedDecorations: [], parkExpanded: true }).canPrestige
    ).toBe(true);

    expect(() => runPrestige(makeEndgameState([makeDog()], { parkExpanded: false }))).toThrow();
  });

  it('gives a fresh Level 1 starter Aussie Biscuit when player has 0 Shiny Dogs', () => {
    const prev = makeEndgameState([
      makeDog({ id: 'd1', breed: 'komondor', name: 'Mop', isShiny: false, level: 200 }),
      makeDog({ id: 'd2', breed: 'corgi', name: 'Toast', isShiny: false, level: 120 })
    ]);

    const next = runPrestige(prev);
    expect(next.prestigeLevel).toBe(1);
    expect(next.totalPrestiges).toBe(1);
    expect(next.roster).toHaveLength(1);
    expect(next.roster[0].name).toBe('Biscuit');
    expect(next.roster[0].breed).toBe('aussie');
    expect(next.roster[0].level).toBe(1);
  });

  it('auto-keeps all 1-6 Shiny Dogs at Level 1 while preserving Shiny coat, favorite, and rolled traits', () => {
    const shinyA = makeDog({
      id: 'shiny_1',
      breed: 'komondor',
      name: 'Starlight',
      isShiny: true,
      shinyColor: '#a29bfe',
      level: 350,
      xp: 440,
      bonesEarned: 900_000,
      digsCompleted: 5000,
      isFavorite: true,
      bonusPayout: 1.15,
      bonusScaling: 1.14,
      bonusXp: 1.12,
      rollGrade: 'Max Roll',
      rerollCount: 7
    });
    const shinyB = makeDog({
      id: 'shiny_2',
      breed: 'corgi',
      name: 'Nugget',
      isShiny: true,
      shinyColor: '#ffeaa7',
      level: 140
    });
    const normalDog = makeDog({ id: 'norm_1', breed: 'aussie', name: 'Biscuit', isShiny: false, level: 99 });

    const next = runPrestige(makeEndgameState([normalDog, shinyA, shinyB]));
    expect(next.roster).toHaveLength(2);
    expect(next.roster.map(d => d.id)).toEqual(['shiny_1', 'shiny_2']);

    const keptA = next.roster[0];
    expect(keptA.isShiny).toBe(true);
    expect(keptA.shinyColor).toBe('#a29bfe');
    expect(keptA.isFavorite).toBe(true);
    expect(keptA.bonusPayout).toBe(1.15);
    expect(keptA.rollGrade).toBe('Max Roll');
    expect(keptA.rerollCount).toBe(7);
    expect(keptA.level).toBe(1);
    expect(keptA.xp).toBe(0);
    expect(keptA.bonesEarned).toBe(0);
    expect(keptA.digsCompleted).toBe(0);
  });

  it('preserves ALL 7 or 8 Shiny Dogs safely when resetting from 8x8 back to 7x7 without truncating', () => {
    const eightShinies = Array.from({ length: 8 }, (_, idx) =>
      makeDog({
        id: `shiny_${idx + 1}`,
        name: `Sparkle ${idx + 1}`,
        breed: 'komondor',
        isShiny: true,
        shinyColor: '#ffeaa7',
        level: 250 + idx
      })
    );

    const next = runPrestige(makeEndgameState(eightShinies));
    expect(next.parkExpanded).toBe(false);
    expect(next.roster).toHaveLength(8);
    expect(next.roster.every(d => d.isShiny && d.level === 1)).toBe(true);

    // Safe max active cap preserves all 8, while recruiting new pups stays locked until 8x8 re-unlocks
    expect(getSafeMaxActiveDogs(next.parkExpanded, next.roster.length)).toBe(8);
    expect(canRecruitNewDog(next.parkExpanded, next.roster.length)).toBe(false);
    expect(canRecruitNewDog(true, 7)).toBe(true);
  });

  it('retains Treasures, Achievements, Ground Tiles, Manor Colors, and Lifetime Stats while resetting run items', () => {
    const prev = makeEndgameState([makeDog({ isShiny: true, name: 'Nova' })]);
    const next = runPrestige(prev);

    // Kept permanently
    expect(next.perks).toEqual(prev.perks);
    expect(next.claimedAchievements).toEqual(prev.claimedAchievements);
    expect(next.unlockedTiles).toEqual(prev.unlockedTiles);
    expect(next.unlockedManorColors).toEqual(prev.unlockedManorColors);
    expect(next.manorColor).toBe('rose');
    expect(next.selectedMushroomColor).toBe('mint');
    expect(next.lifetimeBones).toBe(120_000_000);
    expect(next.lifetimeMagicBones).toBe(24_000);
    expect(next.checkInStreak).toBe(7);
    expect(next.bestCheckInStreak).toBe(12);

    // Reset for new run
    expect(next.bones).toBe(0);
    expect(next.magicBones).toBe(0);
    expect(next.parkExpanded).toBe(false);
    expect(next.placedDecorations).toEqual([]);
    expect(next.decorInventory.doghouseManor).toBe(0);
    expect(next.tileMap).toEqual({});
    expect(next.hasTennisBall).toBe(false);
    expect(next.hasFrisbee).toBe(false);
    expect(next.hasDuck).toBe(false);
    expect(next.digPower).toBe(1);
    expect(next.speedMultiplier).toBe(1);
    expect(next.idleMultiplier).toBe(0.1);
    expect(next.freshBallUntil).toBe(0);
    expect(next.kongTimer).toBe(0);
    expect(next.kongStacks).toBe(0);
    expect(next.costs.aussie).toBe(25);
  });

  it('computes accurate before-and-after Prestige preview summary', () => {
    const prev = makeEndgameState([
      makeDog({ id: 's1', isShiny: true, name: 'Comet', breed: 'aussie' }),
      makeDog({ id: 'n1', isShiny: false, name: 'Buddy', breed: 'corgi' })
    ], { prestigeLevel: 2 });

    const preview = getPrestigePreview(prev);
    expect(preview.currentLevel).toBe(2);
    expect(preview.nextLevel).toBe(3);
    expect(preview.eligibility.canPrestige).toBe(true);
    expect(preview.shinyDogsToKeep).toHaveLength(1);
    expect(preview.willReceiveStarterPup).toBe(false);
    expect(preview.currentBonuses.boneCap).toBe(100_000_000);
    expect(preview.nextBonuses.boneCap).toBe(125_000_000);
    expect(preview.nextBonuses.boneMult).toBeCloseTo(1.75, 6);
    expect(preview.nextBonuses.magicMult).toBeCloseTo(1.45, 6);
  });
});
