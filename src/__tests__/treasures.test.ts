import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MAXED_TREASURE_JACKPOT_MAGIC,
  MAX_RELIC_RANK,
  RANK_CURVE,
  TREASURE_CATALOG,
  TREASURE_SETS,
  computeTreasureBonuses,
  formatActiveTreasureSummary,
  formatRelicStatsAtRank,
  formatRelicUpgradePreview,
  getRankCurveMultiplier,
  getRankRoman,
  getRelicRank,
  getSetProgress,
  getTreasureById,
  getTreasureCounts,
  getTreasureSetById,
  isSetCompleted,
  rollSingleWeightedTreasure,
  rollWeightedTreasureOptions
} from '../treasures';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Treasure Catalog, Ranking, Set Bonuses & Weighted Rolls', () => {
  it('maintains 16 unique treasures cleanly partitioned into 4 sets of 4', () => {
    expect(TREASURE_CATALOG).toHaveLength(16);
    expect(TREASURE_SETS).toHaveLength(4);

    const ids = new Set(TREASURE_CATALOG.map(t => t.id));
    expect(ids.size).toBe(16);

    const setCovered = new Set<string>();
    for (const setDef of TREASURE_SETS) {
      expect(getTreasureSetById(setDef.id)).toBe(setDef);
      expect(setDef.relicIds).toHaveLength(4);
      for (const relicId of setDef.relicIds) {
        const def = getTreasureById(relicId);
        expect(def, `Missing treasure ${relicId}`).toBeDefined();
        expect(def!.setId).toBe(setDef.id);
        setCovered.add(relicId);
      }
    }
    expect(setCovered.size).toBe(16);
  });

  it('clamps rank helpers, counts duplicates up to Rank V, and matches legacy name-only records', () => {
    expect(getRankRoman(0)).toBe('I');
    expect(getRankRoman(1)).toBe('I');
    expect(getRankRoman(5)).toBe('V');
    expect(getRankRoman(99)).toBe('V');

    expect(getRankCurveMultiplier(1)).toBe(RANK_CURVE[0]);
    expect(getRankCurveMultiplier(5)).toBe(RANK_CURVE[4]);
    expect(getRankCurveMultiplier(10)).toBe(RANK_CURVE[4]);

    const perks = [
      { id: 'bp_1' },
      { id: 'bp_1' },
      { name: 'Muddy Map' }, // legacy save entry without id
      { id: 'bp_1' },
      { id: 'bp_1' },
      { id: 'bp_1' }, // 6th copy should clamp at MAX_RELIC_RANK (5)
      { id: 'unknown_id', name: 'Nonexistent Relic' }
    ];
    const counts = getTreasureCounts(perks);
    expect(getRelicRank(counts, 'bp_1')).toBe(MAX_RELIC_RANK);
    expect(getRelicRank(counts, 'bp_2')).toBe(0);
  });

  it('computes additive Rank I-V bonuses, Mythic multiplicative boneMultRanks, and Set Completion bonuses', () => {
    const empty = computeTreasureBonuses([]);
    expect(empty.boneMult).toBe(1);
    expect(empty.workBonus).toBe(1);
    expect(empty.magicBonus).toBe(0);
    expect(empty.xpMult).toBe(1);
    expect(empty.paceMult).toBe(1);
    expect(empty.cozyFloorAdd).toBe(0);
    expect(empty.treasureOddsMult).toBe(1);
    expect(empty.discoveredCount).toBe(0);
    expect(empty.totalRanks).toBe(0);
    expect(empty.maxTotalRanks).toBe(16 * MAX_RELIC_RANK);
    expect(empty.completedSets).toEqual([]);
    expect(formatActiveTreasureSummary(empty)).toContain('No Treasures discovered yet');

    // Complete Park Explorer's Pack at Rank I:
    // bp_1 (+0.10 bone), bp_2 (+0.12 bone), bp_3 (+0.15 bone), sp_1 (+0.08 scaling)
    // Set bonus scales by average relic rank (40% at Rank I -> 100% at Rank V):
    // Rank I set bonus: +0.18*0.4 = +0.072 scaling, +0.15*0.4 = +0.06 treasureOdds
    const explorerPerks = [{ id: 'bp_1' }, { id: 'bp_2' }, { id: 'bp_3' }, { id: 'sp_1' }];
    const explorerCounts = getTreasureCounts(explorerPerks);
    expect(isSetCompleted(explorerCounts, 'explorer')).toBe(true);
    expect(getSetProgress(explorerCounts, 'explorer')).toEqual({ owned: 4, total: 4, completed: true });

    const explorerBonuses = computeTreasureBonuses(explorerPerks);
    expect(explorerBonuses.completedSets).toEqual(['explorer']);
    expect(explorerBonuses.boneMult).toBeCloseTo(1 + 0.10 + 0.12 + 0.15, 6);
    expect(explorerBonuses.workBonus).toBeCloseTo(1 + 0.08 + 0.18 * 0.4, 6);
    expect(explorerBonuses.treasureOddsMult).toBeCloseTo(1 + 0.15 * 0.4, 6);

    // At Rank V across all 4 Explorer relics, Set Bonus reaches 100% full strength
    const explorerRank5 = explorerPerks.flatMap(p => Array.from({ length: 5 }, () => ({ id: p.id })));
    const explorerRank5Bonuses = computeTreasureBonuses(explorerRank5);
    expect(explorerRank5Bonuses.workBonus).toBeCloseTo(1 + 0.08 * 2.0 + 0.18, 6);
    expect(explorerRank5Bonuses.treasureOddsMult).toBeCloseTo(1 + 0.15, 6);

    // Complete Mythic Vault at Rank I:
    // sp_2 (+0.06 pace, +0.06 scaling), hp_1 (+6 cozyFloor, +0.22 xp),
    // myth_1 (1.25x bone, +0.12 scaling), myth_2 (1.20x bone, +0.03 magic, +0.25 xp)
    // Rank I Set bonus (40% scale): 1 + (1.25-1)*0.4 = 1.10x globalDigMult, +0.25*0.4 = +0.10 treasureOdds
    const mythicPerks = [{ id: 'sp_2' }, { id: 'hp_1' }, { id: 'myth_1' }, { id: 'myth_2' }];
    const mythicBonuses = computeTreasureBonuses(mythicPerks);
    expect(mythicBonuses.completedSets).toEqual(['mythic']);
    expect(mythicBonuses.boneMult).toBeCloseTo(1.25 * 1.20 * 1.10, 6);
    expect(mythicBonuses.workBonus).toBeCloseTo(1 + 0.06 + 0.12, 6);
    expect(mythicBonuses.magicBonus).toBeCloseTo(0.03, 6);
    expect(mythicBonuses.xpMult).toBeCloseTo(1 + 0.22 + 0.25, 6);
    expect(mythicBonuses.paceMult).toBeCloseTo(1.06, 6);
    expect(mythicBonuses.cozyFloorAdd).toBe(6);
    expect(mythicBonuses.treasureOddsMult).toBeCloseTo(1.10, 6);
  });

  it('formats relic stat descriptions and upgrade previews accurately', () => {
    const muddyMap = getTreasureById('bp_1')!;
    expect(formatRelicStatsAtRank(muddyMap, 1)).toBe('+10% Dig Bones');
    expect(formatRelicStatsAtRank(muddyMap, 5)).toBe('+20% Dig Bones');
    expect(formatRelicUpgradePreview(muddyMap, 0)).toBe('+10% Dig Bones');
    expect(formatRelicUpgradePreview(muddyMap, 1)).toBe('+10% → +13% Dig Bones');
    expect(formatRelicUpgradePreview(muddyMap, 5)).toBe('+20% Dig Bones');
  });

  it('rolls 3 unique options and guarantees Rare+ pity on the 3rd option if the first two are Common', () => {
    // Force Math.random() = 0 so the lowest-bucket rarity (Common) is picked whenever allowed
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const options = rollWeightedTreasureOptions([], 3);
    expect(options).toHaveLength(3);
    expect(new Set(options.map(o => o.id)).size).toBe(3);
    expect(options[0].rarity).toBe('Common');
    expect(options[1].rarity).toBe('Common');
    expect(options[2].rarity).not.toBe('Common');
  });

  it('awards the 250 Magic Bone jackpot once all 16 treasures reach Rank V and reports set completion', () => {
    // Build a fully maxed vault (16 treasures x 5 ranks = 80 records)
    const maxedPerks = TREASURE_CATALOG.flatMap(def =>
      Array.from({ length: MAX_RELIC_RANK }, () => ({ id: def.id }))
    );

    expect(rollWeightedTreasureOptions(maxedPerks, 3)).toEqual([]);
    expect(rollSingleWeightedTreasure(maxedPerks)).toEqual({
      kind: 'jackpot',
      magicBones: MAXED_TREASURE_JACKPOT_MAGIC
    });

    // Leave only sp_1 uncollected while every other relic is maxed -> single roll must complete Explorer's Pack
    const almostMaxed = TREASURE_CATALOG.flatMap(def =>
      def.id === 'sp_1' ? [] : Array.from({ length: MAX_RELIC_RANK }, () => ({ id: def.id }))
    );
    const result = rollSingleWeightedTreasure(almostMaxed);
    expect(result.kind).toBe('relic');
    if (result.kind === 'relic') {
      expect(result.def.id).toBe('sp_1');
      expect(result.prevRank).toBe(0);
      expect(result.newRank).toBe(1);
      expect(result.completedSetName).toBe("Park Explorer's Pack");
    }
  });
});
