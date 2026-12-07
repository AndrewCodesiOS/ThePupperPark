import { describe, it, expect } from 'vitest';
import {
  CORRUPT_SAVE_BACKUP_KEY,
  SAVE_STORAGE_KEY,
  clampFutureUntilTimestamp,
  clampPastTimestamp,
  extractImportSaveCandidate,
  isValidDateKey,
  migrateLegacyBenchDecor,
  quarantineCorruptSave,
  readQuarantinedCorruptSave,
  resolveMonotonicDateKey,
  safeParseSaveJson,
  sanitizeCoreSaveFields,
  sanitizeDisplayName,
  sanitizeFiniteNonNegative,
  sanitizePrestigeFields,
  sanitizeRosterLevel
} from '../saveSanitizer';
import { BASE_MAX_OFFLINE_SECONDS, MANOR_MAX_OFFLINE_SECONDS } from '../economy';
import { ACHIEVEMENTS, ALL_ACHIEVEMENTS_ID, GoalSnapshot, REQUIRED_ACHIEVEMENTS_FOR_ALL_COUNT } from '../goals';

describe('Save Parser, Migration, Sanitizer & Prestige Achievements', () => {
  it('safely handles malformed, empty, or non-object JSON payloads', () => {
    expect(safeParseSaveJson(null).ok).toBe(false);
    expect(safeParseSaveJson('').ok).toBe(false);
    expect(safeParseSaveJson('{bad json').ok).toBe(false);
    expect(safeParseSaveJson('[1,2,3]').ok).toBe(false);
    expect(safeParseSaveJson('"hello"').ok).toBe(false);

    const valid = safeParseSaveJson(JSON.stringify({ bones: 500, prestigeLevel: 2, prestigeBonusTotal: 0.22 }));
    expect(valid.ok).toBe(true);
    expect(valid.data?.bones).toBe(500);
    expect(valid.data?.prestigeLevel).toBe(2);
    expect(valid.data?.prestigeBonusTotal).toBe(0.22);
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

  it('round-trips Prestige fields, bonus total, run trackers, and clamps Bones to dynamic Prestige Bone Cap', () => {
    const raw = {
      prestigeLevel: 2,
      totalPrestiges: 1, // lower than prestigeLevel should normalize up
      prestigeBonusTotal: 0.26,
      runBonesEarned: 18_500_000,
      runBoneCapReached: true,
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
    expect(sanitized.prestigeBonusTotal).toBeCloseTo(0.26, 6);
    expect(sanitized.runBonesEarned).toBe(100_000_000); // at least clamped current bones
    expect(sanitized.runBoneCapReached).toBe(true);
    expect(sanitized.boneCap).toBe(100_000_000);
    expect(sanitized.bones).toBe(100_000_000);
    expect(sanitized.magicBones).toBe(0);
    expect(sanitized.lifetimeBones).toBe(100_000_000);
    expect(sanitized.effectiveMaxDogs).toBe(7); // preserves 7 carried Shiny Dogs on 7x7 park
    expect(sanitized.offlineElapsed.maxCapSeconds).toBe(MANOR_MAX_OFFLINE_SECONDS);
    expect(sanitized.offlineElapsed.effectiveSeconds).toBe(40 * 3600);
  });

  it('backfills prestigeBonusTotal cleanly for legacy saves that only stored prestigeLevel', () => {
    expect(sanitizePrestigeFields({ prestigeLevel: 2, totalPrestiges: 2 })).toEqual({
      prestigeLevel: 2,
      totalPrestiges: 2,
      prestigeBonusTotal: 0.2
    });

    expect(sanitizePrestigeFields({ prestigeLevel: -4, totalPrestiges: NaN, prestigeBonusTotal: -1 })).toEqual({
      prestigeLevel: 0,
      totalPrestiges: 0,
      prestigeBonusTotal: 0
    });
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

  it('evaluates Prestige, Weather, and Treat Achievements accurately from GoalSnapshot', () => {
    const prestigeIds = [
      'ach_prestige_1',
      'ach_prestige_3',
      'ach_prestige_5',
      'ach_prestige_10',
      'ach_prestige_20',
      'ach_prestige_bonus_25',
      'ach_prestige_bonus_50',
      'ach_prestige_bonus_100',
      'ach_prestige_legacy_5',
      'ach_prestige_legacy_15',
      'ach_prestige_legacy_full',
      'ach_prestige_carry_shiny_1',
      'ach_prestige_carry_shiny_4'
    ];
    const weatherIds = [
      'ach_weather_windy',
      'ach_weather_rain',
      'ach_weather_storm',
      'ach_weather_twilight',
      'ach_weather_snow',
      'ach_weather_aurora',
      'ach_weather_aurora_3',
      'ach_weather_types_4',
      'ach_weather_types_all',
      'ach_weather_rain_digs_100',
      'ach_weather_rain_digs_500',
      'ach_weather_aurora_shiny'
    ];
    const treatIds = [
      'ach_treats_500',
      'ach_treats_1000',
      'ach_treats_2500',
      'ach_treats_5000',
      'ach_dog_treats_100',
      'ach_dog_treats_1000',
      'ach_dog_treats_5000',
      'ach_treats_all_types',
      'ach_treats_feast_25'
    ];

    const byId = (id: string) => {
      const a = ACHIEVEMENTS.find(item => item.id === id);
      expect(a, `Missing achievement ${id}`).toBeDefined();
      return a!;
    };

    prestigeIds.forEach(id => expect(byId(id).category).toBe('prestige'));
    weatherIds.forEach(id => expect(byId(id).category).toBe('weather'));
    treatIds.forEach(id => expect(byId(id).category).toBe('pack'));
    ['ach_treats_15', 'ach_treats_75', 'ach_treats_250', 'ach_mood_joyful', 'ach_mood_ecstatic', 'ach_whistles_10'].forEach(
      id => expect(byId(id).category).toBe('pack')
    );
    ['ach_active_15m', 'ach_checkins_5', 'ach_streak_7', 'ach_daily_claimed_10'].forEach(
      id => expect(byId(id).category).toBe('park')
    );
    expect(ACHIEVEMENTS.filter(a => a.category === 'relics').every(a => a.id.startsWith('ach_relic') || a.id === 'ach_diamond_bowl')).toBe(true);

    // Ensure unique achievement IDs across the entire catalog
    const uniqueIds = new Set(ACHIEVEMENTS.map(a => a.id));
    expect(uniqueIds.size).toBe(ACHIEVEMENTS.length);

    const baseSnap: GoalSnapshot = {
      lifetimeBones: 0,
      lifetimeMagicBones: 0,
      bones: 0,
      boneCapReached: false,
      totalDigs: 0,
      totalTaps: 0,
      rosterCount: 1,
      everFullPack: false,
      everExpandedPack: false,
      maxDogLevel: 1,
      totalPackLevels: 1,
      shinyCountNow: 1,
      totalShiniesFound: 1,
      hasShinyStarter: true,
      hasRecruitedShiny: false,
      hasFieldBreed: false,
      hasNobleBreed: false,
      hasLegendBreed: false,
      hasKomondor: false,
      uniqueBreedsCount: 1,
      totalPets: 0,
      totalRerolls: 0,
      hasMaxRollPup: false,
      totalTreats: 1000,
      totalDogTreatsServed: 1200,
      uniqueTreatsGivenCount: 6,
      totalFeastsGiven: 25,
      totalWhistles: 0,
      toysOwnedCount: 0,
      maxedToysCount: 0,
      hasMaxedToy: false,
      totalFreshToyBoosts: 0,
      everJoyful: false,
      everEcstatic: false,
      hasCustomParkName: true,
      placedDecorCount: 0,
      decorFloorBonus: 0,
      maxHappinessCap: 70,
      hasManor: false,
      hasSlide: false,
      hasCampfire: true,
      hasGazebo: true,
      hasGoldenHydrant: false,
      parkExpanded: false,
      hasWaterPond: true,
      everSwamInPond: true,
      everSkatedOnIce: false,
      unlockedTilesCount: 5,
      hasAppliedManorColor: false,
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
      prestigeLevel: 3,
      prestigeBonusPercent: 35,
      totalPrestigeLegacyMilestones: 8,
      bestPrestigeLegacyMilestones: 5,
      maxShiniesCarriedPrestige: 2,
      weathersSeenCount: 5,
      seenWindy: true,
      seenRain: false,
      seenHeavyRain: true,
      seenTwilight: true,
      seenSnow: false,
      seenAurora: true,
      auroraNightsVisitedCount: 2,
      totalRainDigs: 250,
      totalSnowDigs: 120,
      everCampfireInSnow: true,
      auroraShiniesFound: 1,
      bestParkScore: 760,
      otherAchievementsCompletedCount: REQUIRED_ACHIEVEMENTS_FOR_ALL_COUNT
    };

    // Prestige assertions
    expect(byId('ach_prestige_1').getValue(baseSnap)).toBeGreaterThanOrEqual(byId('ach_prestige_1').target);
    expect(byId('ach_prestige_3').getValue(baseSnap)).toBeGreaterThanOrEqual(byId('ach_prestige_3').target);
    expect(byId('ach_prestige_5').getValue(baseSnap)).toBeLessThan(byId('ach_prestige_5').target);
    expect(byId('ach_prestige_bonus_25').getValue(baseSnap)).toBe(35);
    expect(byId('ach_prestige_bonus_50').getValue(baseSnap)).toBeLessThan(50);
    expect(byId('ach_prestige_legacy_5').getValue(baseSnap)).toBeGreaterThanOrEqual(5);
    expect(byId('ach_prestige_legacy_full').getValue(baseSnap)).toBe(5);
    expect(byId('ach_prestige_carry_shiny_1').getValue(baseSnap)).toBeGreaterThanOrEqual(1);
    expect(byId('ach_prestige_carry_shiny_4').getValue(baseSnap)).toBeLessThan(4);

    // Weather assertions (Puddle Paws = Gentle Rain only; Storm Watcher = Heavy Rain only; no overlap)
    expect(byId('ach_weather_rain').getValue(baseSnap)).toBe(0);
    expect(byId('ach_weather_rain').getValue({ ...baseSnap, seenRain: true, seenHeavyRain: false })).toBe(1);
    expect(byId('ach_weather_storm').getValue(baseSnap)).toBe(1);
    expect(byId('ach_weather_storm').getValue({ ...baseSnap, seenRain: true, seenHeavyRain: false })).toBe(0);
    expect(byId('ach_weather_snow').getValue(baseSnap)).toBe(0);
    expect(byId('ach_weather_snow_digs_100').getValue(baseSnap)).toBe(120);
    expect(byId('ach_weather_snow_campfire').getValue(baseSnap)).toBe(1);
    expect(byId('ach_weather_ice_skater').getValue(baseSnap)).toBe(0);
    expect(byId('ach_weather_aurora').getValue(baseSnap)).toBe(1);
    expect(byId('ach_weather_aurora_3').getValue(baseSnap)).toBe(2);
    expect(byId('ach_weather_types_4').getValue(baseSnap)).toBeGreaterThanOrEqual(4);
    expect(byId('ach_weather_types_all').getValue(baseSnap)).toBeLessThan(7);
    expect(byId('ach_weather_rain_digs_100').getValue(baseSnap)).toBe(250);
    expect(byId('ach_weather_rain_digs_500').getValue(baseSnap)).toBeLessThan(500);
    expect(byId('ach_weather_aurora_shiny').getValue(baseSnap)).toBe(1);

    // Shiny starter is a Bonus Feat excluded from Ultimate Park Legend so players aren't soft-locked
    expect(byId('ach_shiny_starter').isBonusFeat).toBe(true);
    expect(byId('ach_shiny_starter').getValue(baseSnap)).toBe(1);
    expect(byId('ach_shiny_1').getValue(baseSnap)).toBe(0);
    expect(byId('ach_shiny_1').getValue({ ...baseSnap, hasRecruitedShiny: true })).toBe(1);
    expect(REQUIRED_ACHIEVEMENTS_FOR_ALL_COUNT).toBe(
      ACHIEVEMENTS.filter(a => a.id !== ALL_ACHIEVEMENTS_ID && !a.isBonusFeat).length
    );
    expect(byId('ach_all_achievements').target).toBe(REQUIRED_ACHIEVEMENTS_FOR_ALL_COUNT);
    expect(byId('ach_all_achievements').getValue(baseSnap)).toBe(REQUIRED_ACHIEVEMENTS_FOR_ALL_COUNT);
    expect(byId('ach_park_named').getValue(baseSnap)).toBe(1);
    expect(byId('ach_decor_campfire').getValue(baseSnap)).toBe(1);
    expect(byId('ach_decor_gazebo').getValue(baseSnap)).toBe(1);
    expect(byId('ach_tile_water').getValue(baseSnap)).toBe(1);
    expect(byId('ach_pond_swimmer').getValue(baseSnap)).toBe(1);

    // Fresh Coat of Paint requires applying a color to the Grand Doghouse Manor
    expect(byId('ach_manor_color').getValue(baseSnap)).toBe(0);
    expect(byId('ach_manor_color').getValue({ ...baseSnap, hasAppliedManorColor: true })).toBe(1);

    // Park Score achievements (start at Silver 350; Bronze 150 intentionally has no achievement)
    expect(ACHIEVEMENTS.some(a => a.id === 'ach_park_score_150')).toBe(false);
    ['ach_park_score_350', 'ach_park_score_550', 'ach_park_score_750', 'ach_park_score_900', 'ach_park_score_975'].forEach(
      id => expect(byId(id).category).toBe('park')
    );
    expect(byId('ach_park_score_350').getValue(baseSnap)).toBeGreaterThanOrEqual(350);
    expect(byId('ach_park_score_750').getValue(baseSnap)).toBeGreaterThanOrEqual(750);
    expect(byId('ach_park_score_900').getValue(baseSnap)).toBeLessThan(900);
    expect(byId('ach_park_score_975').getValue({ ...baseSnap, bestParkScore: 980 })).toBeGreaterThanOrEqual(975);
    expect(byId('ach_tiles_5').getValue(baseSnap)).toBe(5);

    // Treat assertions
    expect(byId('ach_treats_500').getValue(baseSnap)).toBeGreaterThanOrEqual(500);
    expect(byId('ach_treats_1000').getValue(baseSnap)).toBeGreaterThanOrEqual(1000);
    expect(byId('ach_treats_2500').getValue(baseSnap)).toBeLessThan(2500);
    expect(byId('ach_dog_treats_1000').getValue(baseSnap)).toBeGreaterThanOrEqual(1000);
    expect(byId('ach_treats_all_types').getValue(baseSnap)).toBe(6);
    expect(byId('ach_treats_feast_25').getValue(baseSnap)).toBe(25);
  });

  it('sanitizes player display names, rejects NaN/Infinity levels & values, validates imports, and quarantines corrupt saves', () => {
    // Display name sanitization
    expect(sanitizeDisplayName('  Biscuit\u0000\n  Pup  ', 'Fallback', 24)).toBe('Biscuit Pup');
    expect(sanitizeDisplayName('   \u0007\t  ', 'PupperPark', 24)).toBe('PupperPark');
    expect(sanitizeDisplayName(12345, 'Scout', 24)).toBe('Scout');
    expect(sanitizeDisplayName('A'.repeat(40), 'Fallback', 24)).toHaveLength(24);

    // Finite non-negative and roster level guards
    expect(sanitizeFiniteNonNegative(Number.NaN, 5)).toBe(5);
    expect(sanitizeFiniteNonNegative(Number.POSITIVE_INFINITY, 0)).toBe(0);
    expect(sanitizeFiniteNonNegative(-10, 0)).toBe(0);
    expect(sanitizeFiniteNonNegative(500, 0, 100)).toBe(100);

    expect(sanitizeRosterLevel(Number.NaN, 100)).toBe(1);
    expect(sanitizeRosterLevel(Number.POSITIVE_INFINITY, 100)).toBe(1);
    expect(sanitizeRosterLevel(-5, 100)).toBe(1);
    expect(sanitizeRosterLevel(0, 100)).toBe(1);
    expect(sanitizeRosterLevel(42.9, 100)).toBe(42);
    expect(sanitizeRosterLevel(999, 100)).toBe(100);

    // Import save extraction
    expect(extractImportSaveCandidate('{not valid json').ok).toBe(false);
    expect(extractImportSaveCandidate('[1,2,3]').ok).toBe(false);
    expect(extractImportSaveCandidate(JSON.stringify({ unrelated: true })).ok).toBe(false);

    const wrappedImport = extractImportSaveCandidate(
      JSON.stringify({ app: 'PupperPark', formatVersion: 1, save: { bones: 250, roster: [] } })
    );
    expect(wrappedImport.ok).toBe(true);
    if (wrappedImport.ok) {
      expect(wrappedImport.data.bones).toBe(250);
    }

    const rawImport = extractImportSaveCandidate(JSON.stringify({ magicBones: 12 }));
    expect(rawImport.ok).toBe(true);

    // Corrupt save quarantine preserves raw payload before clearing active key
    const store = new Map<string, string>([[SAVE_STORAGE_KEY, '{corrupt_json']]);
    const mockStorage = {
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      }
    };
    const backedUp = quarantineCorruptSave(mockStorage, '{corrupt_json', new Error('Unexpected token'));
    expect(backedUp).toBe(true);
    expect(store.has(SAVE_STORAGE_KEY)).toBe(false);
    const quarantined = store.get(CORRUPT_SAVE_BACKUP_KEY);
    expect(quarantined).toBeDefined();
    expect(JSON.parse(quarantined!).rawSave).toBe('{corrupt_json');
  });

  it('clamps future-skewed past timestamps, bounds timed-buff until timestamps, and reads quarantined backups safely', () => {
    const now = 1_760_000_000_000;

    // clampPastTimestamp clamps future timestamps to nowMs (preventing multi-month cooldown lockouts)
    expect(clampPastTimestamp(now + 86_400_000, now, 0)).toBe(now);
    expect(clampPastTimestamp(-500, now, 0)).toBe(0);
    expect(clampPastTimestamp(Number.NaN, now, 42)).toBe(42);
    expect(clampPastTimestamp(now - 60_000, now, 0)).toBe(now - 60_000);

    // clampFutureUntilTimestamp bounds excessively far-future buff expirations and zeroes expired ones
    const thirtyMin = 30 * 60 * 1000;
    expect(clampFutureUntilTimestamp(now + 365 * 86_400_000, now, thirtyMin)).toBe(now + thirtyMin);
    expect(clampFutureUntilTimestamp(now + 10 * 60 * 1000, now, thirtyMin)).toBe(now + 10 * 60 * 1000);
    expect(clampFutureUntilTimestamp(now - 5_000, now, thirtyMin)).toBe(0);
    expect(clampFutureUntilTimestamp(Number.NaN, now, thirtyMin)).toBe(0);

    // readQuarantinedCorruptSave round-trips cleanly with quarantineCorruptSave
    const backing = new Map<string, string>();
    const storage = {
      getItem: (k: string) => backing.get(k) ?? null,
      setItem: (k: string, v: string) => {
        backing.set(k, v);
      },
      removeItem: (k: string) => {
        backing.delete(k);
      }
    };
    expect(readQuarantinedCorruptSave(storage)).toBeNull();

    quarantineCorruptSave(storage, '{"broken":', new Error('Unexpected end of JSON'));
    const backupRaw = readQuarantinedCorruptSave(storage);
    expect(backupRaw).not.toBeNull();
    const parsed = JSON.parse(backupRaw!);
    expect(parsed.rawSave).toBe('{"broken":');
    expect(parsed.reason).toContain('Unexpected end of JSON');
    expect(typeof parsed.quarantinedAt).toBe('number');

    // Blank backup entry returns null gracefully
    backing.set(CORRUPT_SAVE_BACKUP_KEY, '   ');
    expect(readQuarantinedCorruptSave(storage)).toBeNull();
  });

  it('enforces monotonic highestSeenDateKey to block clock-rollback daily resets', () => {
    expect(isValidDateKey('2026-12-05')).toBe(true);
    expect(isValidDateKey('2026-12-5')).toBe(false);
    expect(isValidDateKey('')).toBe(false);
    expect(isValidDateKey(null)).toBe(false);

    // Normal forward progression advances highestSeenDateKey
    expect(resolveMonotonicDateKey('2026-12-06', '2026-12-05')).toEqual({
      effectiveDateKey: '2026-12-06',
      highestSeenDateKey: '2026-12-06',
      wasRolledBack: false
    });

    // Same-day check stays on same date
    expect(resolveMonotonicDateKey('2026-12-06', '2026-12-06')).toEqual({
      effectiveDateKey: '2026-12-06',
      highestSeenDateKey: '2026-12-06',
      wasRolledBack: false
    });

    // Clock rollback holds effectiveDateKey at highestSeenDateKey so daily offerings & goals cannot be re-triggered
    expect(resolveMonotonicDateKey('2026-12-01', '2026-12-06')).toEqual({
      effectiveDateKey: '2026-12-06',
      highestSeenDateKey: '2026-12-06',
      wasRolledBack: true
    });

    // Missing or malformed highestSeenDateKey initializes cleanly from rawTodayKey
    expect(resolveMonotonicDateKey('2026-12-06', undefined)).toEqual({
      effectiveDateKey: '2026-12-06',
      highestSeenDateKey: '2026-12-06',
      wasRolledBack: false
    });
  });
});
