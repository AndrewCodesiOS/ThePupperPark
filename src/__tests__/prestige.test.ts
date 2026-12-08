import { describe, it, expect } from 'vitest';
import {
  PrestigeRosterDog,
  buildPrestigedState,
  calculateRunPrestigeBonus,
  canPrestigePark,
  canRecruitNewDog,
  evaluatePrestigeLegacyMilestones,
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
    bones: 2_500_000,
    magicBones: 9_200,
    lifetimeBones: 120_000_000,
    lifetimeMagicBones: 24_000,
    runBonesEarned: 4_000_000,
    runBoneCapReached: false,
    prestigeLevel: 0,
    totalPrestiges: 0,
    prestigeBonusTotal: 0,
    parkExpanded: true,
    decorInventory: { doghouseManor: 1, fountain: 2, slide: 1 },
    placedDecorations: [{ id: 'm1', type: 'doghouseManor', gx: 0, gy: 0 }],
    tileMap: { '2,2': 'moss', '3,3': 'sand' },
    unlockedTiles: { cobble: true, sand: true, clover: true, moss: true, water: true },
    unlockedManorColors: { ivory: true, sage: false, rose: true, midnight: false },
    manorColor: 'rose',
    selectedMushroomColor: 'mint',
    perks: [
      { id: 'diamond_bowl', name: 'Diamond Bowl' },
      { id: 'diamond_bowl', name: 'Diamond Bowl' },
      { id: 'diamond_bowl', name: 'Diamond Bowl' },
      { id: 'gold_collar', name: 'Golden Collar' },
      { id: 'gold_collar', name: 'Golden Collar' }
    ],
    claimedAchievements: { ach_manor: true, ach_expand_park: true },
    dailyGoals: { dateKey: '2026-11-28', progress: { digs: 40 }, claimed: {}, bonusClaimed: false },
    checkInStreak: 7,
    bestCheckInStreak: 12,
    uniqueBreedsOwned: ['aussie', 'corgi', 'komondor'],
    hasTennisBall: true,
    hasFrisbee: true,
    hasDuck: true,
    digPower: 10,
    speedMultiplier: 1.4,
    idleMultiplier: 0.2,
    freshBallUntil: 9999999999999,
    kongTimer: 45,
    kongStacks: 2,
    packHappiness: 100,
    runMaxHappinessReached: true,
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
    createEmptyDecorInventory: () => ({
      flowers: 0,
      mushrooms: 0,
      hydrant: 0,
      tree: 0,
      lamp: 0,
      campfire: 0,
      windmill: 0,
      fountain: 0,
      slide: 0,
      gazebo: 0,
      goldenHydrant: 0,
      doghouseManor: 0
    }),
    createInitialDogCounts: () => ({ aussie: 0, corgi: 0, komondor: 0 }),
    createDefaultStarterProps: () => ({ tree: true, mushrooms: [true, true, true, true] }),
    createDefaultCosts: () => ({ aussie: 25, corgi: 120, toyBones: 100 }),
    rebuildNamePool: used => ['Milo', 'Luna', 'Biscuit'].filter(n => !used.has(n.toLowerCase())),
    prevState
  });
}

describe('Park Prestige Hybrid Scaling, Legacy Milestones & State Transition', () => {
  it('requires Grand Doghouse Manor, Park Expansion (8x8), AND Max Pack Happiness (100%) to prestige', () => {
    const base = makeEndgameState([makeDog()]);

    expect(canPrestigePark({ ...base, parkExpanded: false }).canPrestige).toBe(false);
    expect(canPrestigePark({ ...base, decorInventory: { doghouseManor: 0 }, placedDecorations: [] }).canPrestige).toBe(false);
    expect(canPrestigePark({ ...base, packHappiness: 95, runMaxHappinessReached: false }).canPrestige).toBe(false);

    // Reaching 100% once in the run keeps Prestige unlocked even if mood dips later
    expect(
      canPrestigePark({ ...base, packHappiness: 92, runMaxHappinessReached: true }).canPrestige
    ).toBe(true);

    expect(
      canPrestigePark({ ...base, decorInventory: { doghouseManor: 1 }, placedDecorations: [], parkExpanded: true, packHappiness: 100, runMaxHappinessReached: false }).canPrestige
    ).toBe(true);

    expect(() => runPrestige(makeEndgameState([makeDog()], { parkExpanded: false }))).toThrow();
    expect(() => runPrestige(makeEndgameState([makeDog()], { packHappiness: 88, runMaxHappinessReached: false }))).toThrow();
  });

  it('awards +10% base with 0/5 Legacy milestones, +19% with 3/5, and +25% with all 5/5', () => {
    const bare = makeEndgameState([makeDog({ level: 40 })]);
    const bareSummary = calculateRunPrestigeBonus(bare);
    expect(bareSummary.completedCount).toBe(0);
    expect(bareSummary.baseBonus).toBeCloseTo(0.10, 6);
    expect(bareSummary.legacyBonus).toBeCloseTo(0, 6);
    expect(bareSummary.totalRunBonus).toBeCloseTo(0.10, 6);

    const mid = makeEndgameState(
      [makeDog({ level: 130 }), makeDog({ level: 125 })], // 255 combined levels (1)
      {
        digPower: 15,
        idleMultiplier: 0.30,
        speedMultiplier: 1.80, // all 3 toys maxed (2)
        runBonesEarned: 18_000_000 // 15M+ run bones (3)
      }
    );
    const midSummary = calculateRunPrestigeBonus(mid);
    expect(midSummary.completedCount).toBe(3);
    expect(midSummary.legacyBonus).toBeCloseTo(0.09, 6);
    expect(midSummary.totalRunBonus).toBeCloseTo(0.19, 6);

    const maxed = makeEndgameState(
      [makeDog({ level: 150 }), makeDog({ level: 110 })],
      {
        digPower: 15,
        idleMultiplier: 0.30,
        speedMultiplier: 1.80,
        placedDecorations: Array.from({ length: 20 }, (_, idx) => ({
          id: `d_${idx}`,
          type: idx === 0 ? 'doghouseManor' : 'flowers',
          gx: idx % 8,
          gy: Math.floor(idx / 8)
        })),
        runBonesEarned: 52_000_000,
        runBoneCapReached: true
      }
    );
    const milestones = evaluatePrestigeLegacyMilestones(maxed);
    expect(milestones.every(m => m.completed)).toBe(true);
    const maxedSummary = calculateRunPrestigeBonus(maxed);
    expect(maxedSummary.completedCount).toBe(5);
    expect(maxedSummary.legacyBonus).toBeCloseTo(0.15, 6);
    expect(maxedSummary.totalRunBonus).toBeCloseTo(0.25, 6);
  });

  it('accumulates prestigeBonusTotal across consecutive prestiges and resets run trackers', () => {
    // Run 1: maxed all 5 Legacy milestones -> +25%
    const run1End = makeEndgameState(
      [makeDog({ isShiny: true, name: 'Nova', level: 260 })],
      {
        digPower: 15,
        idleMultiplier: 0.30,
        speedMultiplier: 1.80,
        placedDecorations: Array.from({ length: 20 }, (_, idx) => ({
          id: `d_${idx}`,
          type: idx === 0 ? 'doghouseManor' : 'flowers',
          gx: idx % 8,
          gy: Math.floor(idx / 8)
        })),
        runBonesEarned: 50_000_000,
        runBoneCapReached: true
      }
    );
    const afterRun1 = runPrestige(run1End);
    expect(afterRun1.prestigeLevel).toBe(1);
    expect(afterRun1.prestigeBonusTotal).toBeCloseTo(0.25, 6);
    expect(afterRun1.totalPrestigeLegacyMilestones).toBe(5);
    expect(afterRun1.bestPrestigeLegacyMilestones).toBe(5);
    expect(afterRun1.maxShiniesCarriedPrestige).toBe(1);
    expect(afterRun1.runBonesEarned).toBe(0);
    expect(afterRun1.runBoneCapReached).toBe(false);
    expect(afterRun1.runMaxHappinessReached).toBe(false);

    // Run 2 (at Prestige 1): Legacy #4 target scales to 26M -> 26M+ completes 1 Legacy milestone (+13% -> total 0.38)
    const run2End = makeEndgameState(
      [...afterRun1.roster, makeDog({ isShiny: true, name: 'Comet' })],
      {
        prestigeLevel: afterRun1.prestigeLevel,
        totalPrestiges: afterRun1.totalPrestiges,
        prestigeBonusTotal: afterRun1.prestigeBonusTotal,
        totalPrestigeLegacyMilestones: afterRun1.totalPrestigeLegacyMilestones,
        bestPrestigeLegacyMilestones: afterRun1.bestPrestigeLegacyMilestones,
        maxShiniesCarriedPrestige: afterRun1.maxShiniesCarriedPrestige,
        runBonesEarned: 27_000_000,
        runBoneCapReached: false
      }
    );
    const afterRun2 = runPrestige(run2End);
    expect(afterRun2.prestigeLevel).toBe(2);
    expect(afterRun2.prestigeBonusTotal).toBeCloseTo(0.38, 6);
    expect(afterRun2.totalPrestigeLegacyMilestones).toBe(6);
    expect(afterRun2.bestPrestigeLegacyMilestones).toBe(5);
    expect(afterRun2.maxShiniesCarriedPrestige).toBe(2);
    expect(afterRun2.runBonesEarned).toBe(0);
    expect(afterRun2.runBoneCapReached).toBe(false);
    expect(afterRun2.boneVaultLevel).toBe(0);
    expect(afterRun2.decorUpgradeLevels).toEqual({});
    expect(afterRun2.kongCooldownUntil).toBe(0);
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

  it('preserves ALL 8 Shiny Dogs safely when resetting from 8x8 back to 7x7: 6 active in roster + 2 overflow in Dog Box', () => {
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

    const next = runPrestige(makeEndgameState(eightShinies)) as ReturnType<typeof runPrestige> & {
      dogBox: PrestigeRosterDog[];
    };
    expect(next.parkExpanded).toBe(false);
    expect(next.roster).toHaveLength(6);
    expect(next.dogBox).toHaveLength(2);
    expect(next.roster.every(d => d.isShiny && d.level === 1)).toBe(true);
    expect(next.dogBox.every(d => d.isShiny && d.level === 1)).toBe(true);
    expect(next.roster.map(d => d.id)).toEqual(['shiny_1', 'shiny_2', 'shiny_3', 'shiny_4', 'shiny_5', 'shiny_6']);
    expect(next.dogBox.map(d => d.id)).toEqual(['shiny_7', 'shiny_8']);

    expect(getSafeMaxActiveDogs(next.parkExpanded, next.roster.length)).toBe(6);
    expect(canRecruitNewDog(next.parkExpanded, next.roster.length)).toBe(false);
    expect(canRecruitNewDog(true, 7)).toBe(true);
  });

  it('excludes spam filler decor (steppingPath, fence, parkSign) from Legacy #2 milestone count', () => {
    const spamDecor = Array.from({ length: 18 }, (_, idx) => ({
      id: `path_${idx}`,
      type: idx % 2 === 0 ? 'steppingPath' : 'fence',
      gx: idx % 8,
      gy: Math.floor(idx / 8)
    }));
    const spamState = makeEndgameState([makeDog()], {
      placedDecorations: [{ id: 'm1', type: 'doghouseManor', gx: 0, gy: 0 }, ...spamDecor]
    });
    const spamDecorMilestone = evaluatePrestigeLegacyMilestones(spamState).find(m => m.id === 'decorPlaced10');
    expect(spamDecorMilestone?.completed).toBe(false);

    const realDecor = Array.from({ length: 12 }, (_, idx) => ({
      id: `fl_${idx}`,
      type: idx === 0 ? 'doghouseManor' : 'flowers',
      gx: idx % 8,
      gy: Math.floor(idx / 8)
    }));
    const realState = makeEndgameState([makeDog()], { placedDecorations: realDecor });
    const realDecorMilestone = evaluatePrestigeLegacyMilestones(realState).find(m => m.id === 'decorPlaced10');
    expect(realDecorMilestone?.completed).toBe(true);
  });

  it('retains Treasures reset to Rank I, Achievements, Ground Tiles, and Lifetime Stats while resetting all bones and run items', () => {
    const prev = makeEndgameState([makeDog({ isShiny: true, name: 'Nova' })]);
    const next = runPrestige(prev);

    expect(next.perks).toHaveLength(2);
    expect(next.perks.map((p: { id?: string; name?: string }) => p.name)).toEqual([
      'Diamond Bowl',
      'Golden Collar'
    ]);
    expect(next.claimedAchievements).toEqual(prev.claimedAchievements);
    expect(next.unlockedTiles).toEqual(prev.unlockedTiles);
    expect(next.unlockedManorColors).toEqual(prev.unlockedManorColors);
    expect(next.manorColor).toBe('rose');
    expect(next.selectedMushroomColor).toBe('mint');
    expect(next.lifetimeBones).toBe(120_000_000);
    expect(next.lifetimeMagicBones).toBe(24_000);
    expect(next.checkInStreak).toBe(7);
    expect(next.bestCheckInStreak).toBe(12);

    expect(next.bones).toBe(0);
    expect(next.magicBones).toBe(0);
    expect(next.runBonesEarned).toBe(0);
    expect(next.runBoneCapReached).toBe(false);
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

  it('computes accurate before-and-after Hybrid Prestige preview summary', () => {
    const prev = makeEndgameState(
      [
        makeDog({ id: 's1', isShiny: true, name: 'Comet', breed: 'aussie', level: 130 }),
        makeDog({ id: 'n1', isShiny: false, name: 'Buddy', breed: 'corgi', level: 130 })
      ],
      {
        prestigeLevel: 2,
        prestigeBonusTotal: 0.24,
        runBonesEarned: 40_000_000 // P2 Legacy #4 target is 38M -> +10% base + 2x3% legacy -> +16% this run -> 0.40 total
      }
    );

    const preview = getPrestigePreview(prev);
    expect(preview.currentLevel).toBe(2);
    expect(preview.nextLevel).toBe(3);
    expect(preview.currentBonusTotal).toBeCloseTo(0.24, 6);
    expect(preview.runBonus.completedCount).toBe(2);
    expect(preview.runBonus.totalRunBonus).toBeCloseTo(0.16, 6);
    expect(preview.nextBonusTotal).toBeCloseTo(0.40, 6);
    expect(preview.eligibility.canPrestige).toBe(true);
    expect(preview.shinyDogsToKeep).toHaveLength(1);
    expect(preview.willReceiveStarterPup).toBe(false);
    expect(preview.magicBonesToKeep).toBe(0);
    expect(preview.magicBonesToReset).toBe(9_200);
    expect(preview.currentBonuses.boneCap).toBe(125_000_000);
    expect(preview.nextBonuses.boneCap).toBe(170_000_000);
    expect(preview.nextBonuses.nextManorMagicCost).toBe(10_300);
    expect(preview.nextBonuses.nextExpansionMagicCost).toBe(10_300);
    expect(preview.nextBonuses.nextExpansionBoneCost).toBe(8_600_000);
    expect(preview.currentBonuses.boneMult).toBeCloseTo(1.24, 6);
    expect(preview.currentBonuses.xpMult).toBeCloseTo(1.24, 6);
    expect(preview.nextBonuses.boneMult).toBeCloseTo(1.40, 6);
    expect(preview.nextBonuses.magicMult).toBeCloseTo(1.40, 6);
    expect(preview.nextBonuses.xpMult).toBeCloseTo(1.40, 6);
    expect(preview.nextBonuses.shinyBoost).toBeCloseTo(1.40, 6);
  });

  it('carries over Shiny dogs stored in Dog Box at Level 1 on Prestige and promotes one if roster has no shinies', () => {
    const rosterShiny = makeDog({ id: 'r_shiny', name: 'Aurora', isShiny: true, level: 95, isFavorite: true });
    const boxShiny = makeDog({ id: 'b_shiny', name: 'Comet', isShiny: true, level: 120, isFavorite: true });
    const boxNormal = makeDog({ id: 'b_norm', name: 'Milo', isShiny: false, level: 80 });

    const bothPrev = makeEndgameState([rosterShiny], { dogBox: [boxShiny, boxNormal] });
    const bothPreview = getPrestigePreview(bothPrev);
    expect(bothPreview.shinyDogsToKeep.map(d => d.id)).toEqual(['r_shiny', 'b_shiny']);

    const bothNext = runPrestige(bothPrev) as ReturnType<typeof runPrestige> & { dogBox: PrestigeRosterDog[] };
    expect(bothNext.roster.map(d => d.id)).toEqual(['r_shiny']);
    expect(bothNext.dogBox.map(d => d.id)).toEqual(['b_shiny']);
    expect(bothNext.dogBox[0].level).toBe(1);
    expect(bothNext.dogBox[0].isFavorite).toBe(true);

    // If only boxed dogs are shiny, promote the first boxed shiny into the active park and keep the rest in Dog Box
    const boxShiny2 = makeDog({ id: 'b_shiny_2', name: 'Nova', isShiny: true, level: 60 });
    const boxOnlyPrev = makeEndgameState(
      [makeDog({ id: 'r_norm', name: 'Biscuit', isShiny: false, level: 90 })],
      { dogBox: [boxShiny, boxShiny2, boxNormal] }
    );
    const boxOnlyNext = runPrestige(boxOnlyPrev) as ReturnType<typeof runPrestige> & { dogBox: PrestigeRosterDog[] };
    expect(boxOnlyNext.roster.map(d => d.id)).toEqual(['b_shiny']);
    expect(boxOnlyNext.dogBox.map(d => d.id)).toEqual(['b_shiny_2']);
    expect(boxOnlyNext.roster[0].level).toBe(1);
    expect(boxOnlyNext.dogBox[0].level).toBe(1);
  });
});
