import { describe, it, expect } from 'vitest';
import {
  migrateLegacyBenchDecor,
  safeParseSaveJson,
  sanitizeCoreSaveFields,
  sanitizePrestigeFields
} from '../saveSanitizer';
import { BASE_MAX_OFFLINE_SECONDS, MANOR_MAX_OFFLINE_SECONDS } from '../economy';
import { ACHIEVEMENTS, GoalSnapshot } from '../goals';

describe('Save Parser, Migration, Sanitizer & Prestige Achievements', () => {
  it('safely handles malformed, empty, or non-object JSON payloads', () => {
    expect(safeParseSaveJson(null).ok).toBe(false);
    expect(safeParseSaveJson('').ok).toBe(false);
    expect(safeParseSaveJson('{bad json').ok).toBe(false);
    expect(safeParseSaveJson('[1,2,3]').ok).toBe(false);
    expect(safeParseSaveJson('"hello"').ok).toBe(false);

    const valid = safeParseSaveJson(JSON.stringify({ bones: 500, prestigeLevel: 2 }));
    expect(valid.ok).toBe(true);
    expect(valid.data?.bones).toBe(500);
    expect(valid.data?.prestigeLevel).toBe(2);
  });

  it('migrates legacy bench decor inventory and placed items into slide cleanly', () => {
    const migrated = migrateLegacyBenchDecor({
      rawInventory: { bench: 2, slide: 0 },
      rawPlaced: [
        { id: 'b1', type: 'bench', gx: 2, gy: 3 },
        { id: 'f1', type: 'flowers', gx: 4, gy: 4 }
      ]
    });

    expect(migrated.slideInventoryCount).toBe(1);
    expect(migrated.placedDecorations).toHaveLength(2);
    expect(migrated.placedDecorations[0].type).toBe('slide');
    expect(migrated.placedDecorations[1].type).toBe('flowers');
    expect(migrated.migratedCount).toBeGreaterThan(0);
  });

  it('round-trips Prestige fields and clamps Bones to dynamic Prestige Bone Cap', () => {
    const raw = {
      prestigeLevel: 2,
      totalPrestiges: 1, // lower than prestigeLevel should normalize up
      bones: 150_000_000, // exceeds Prestige 2 cap of 100M
      magicBones: -50,
      lifetimeBones: 20_000_000,
      parkExpanded: false,
      roster: Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, isShiny: true })),
      placedDecorations: [{ id: 'm1', type: 'doghouseManor', gx: 0, gy: 0 }],
      lastSaveTime: 1_760_000_000_000 - 40 * 3600 * 1000 // 40h ago
    };

    const sanitized = sanitizeCoreSaveFields(raw, 1_760_000_000_000);
    expect(sanitized.prestigeLevel).toBe(2);
    expect(sanitized.totalPrestiges).toBe(2);
    expect(sanitized.boneCap).toBe(100_000_000);
    expect(sanitized.bones).toBe(100_000_000);
    expect(sanitized.magicBones).toBe(0);
    expect(sanitized.lifetimeBones).toBe(100_000_000); // never less than current bones
    expect(sanitized.effectiveMaxDogs).toBe(7); // preserves 7 carried Shiny Dogs on 7x7 park
    expect(sanitized.offlineElapsed.maxCapSeconds).toBe(MANOR_MAX_OFFLINE_SECONDS);
    expect(sanitized.offlineElapsed.effectiveSeconds).toBe(40 * 3600);
  });

  it('protects against backward clock skew and enforces 24h cap without Manor', () => {
    const now = 1_760_000_000_000;
    const skewed = sanitizeCoreSaveFields(
      { bones: 1000, placedDecorations: [], lastSaveTime: now + 10_000_000 },
      now
    );
    expect(skewed.offlineElapsed.wasClockSkewed).toBe(true);
    expect(skewed.offlineElapsed.effectiveSeconds).toBe(0);

    const capped = sanitizeCoreSaveFields(
      { bones: 1000, placedDecorations: [], lastSaveTime: now - 60 * 3600 * 1000 },
      now
    );
    expect(capped.offlineElapsed.maxCapSeconds).toBe(BASE_MAX_OFFLINE_SECONDS);
    expect(capped.offlineElapsed.effectiveSeconds).toBe(BASE_MAX_OFFLINE_SECONDS);
  });

  it('sanitizes invalid prestige fields cleanly', () => {
    expect(sanitizePrestigeFields({ prestigeLevel: -4, totalPrestiges: NaN })).toEqual({
      prestigeLevel: 0,
      totalPrestiges: 0
    });
  });

  it('evaluates the 3 new Prestige Achievements accurately from GoalSnapshot', () => {
    const prestigeIds = ['ach_prestige_1', 'ach_prestige_3', 'ach_prestige_5'];
    const found = prestigeIds.map(id => ACHIEVEMENTS.find(a => a.id === id));
    expect(found.every(Boolean)).toBe(true);

    const baseSnap: GoalSnapshot = {
      lifetimeBones: 0,
      lifetimeMagicBones: 0,
      bones: 0,
      boneCapReached: false,
      totalDigs: 0,
      totalTaps: 0,
      rosterCount: 1,
      everFullPack: false,
      maxDogLevel: 1,
      totalPackLevels: 1,
      shinyCountNow: 0,
      totalShiniesFound: 0,
      hasFieldBreed: false,
      hasNobleBreed: false,
      hasLegendBreed: false,
      hasKomondor: false,
      uniqueBreedsCount: 1,
      totalPets: 0,
      totalRerolls: 0,
      hasMaxRollPup: false,
      totalTreats: 0,
      totalWhistles: 0,
      toysOwnedCount: 0,
      maxedToysCount: 0,
      hasMaxedToy: false,
      totalFreshToyBoosts: 0,
      everJoyful: false,
      everEcstatic: false,
      placedDecorCount: 0,
      decorFloorBonus: 0,
      maxHappinessCap: 80,
      hasManor: false,
      hasSlide: false,
      hasGoldenHydrant: false,
      parkExpanded: false,
      unlockedTilesCount: 0,
      unlockedManorColorsCount: 0,
      uniqueRelicsCount: 0,
      completedSetsCount: 0,
      totalRelicRanks: 0,
      hasDiamondBowl: false,
      hasMaxRankRelic: false,
      activePlaySeconds: 0,
      totalCheckIns: 0,
      bestCheckInStreak: 0,
      totalDailyGoalsClaimed: 0,
      totalDailyBonusesClaimed: 0,
      prestigeLevel: 3
    };

    const p1 = found[0]!;
    const p3 = found[1]!;
    const p5 = found[2]!;
    expect(p1.getValue(baseSnap)).toBeGreaterThanOrEqual(p1.target);
    expect(p3.getValue(baseSnap)).toBeGreaterThanOrEqual(p3.target);
    expect(p5.getValue(baseSnap)).toBeLessThan(p5.target);
  });
});
