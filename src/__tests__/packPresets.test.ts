import { describe, expect, it } from 'vitest';
import {
  PACK_PRESET_NAME_MAX_LEN,
  PACK_PRESET_SLOT_COUNT,
  applyPackPresetSwap,
  buildAutoFillPresetLineup,
  createDefaultPackPresets,
  doesPresetThemeMatchWeather,
  isPresetMatchingActivePack,
  pruneDogIdFromPresets,
  sanitizePackPresets,
  type AutoFillDogCandidate,
  type PackPresetSlot
} from '../packPresets';
import { buildPrestigedState, type PrestigeRosterDog } from '../prestige';

function makeDog(
  id: string,
  breed: string,
  opts: Partial<AutoFillDogCandidate> = {}
): AutoFillDogCandidate {
  return {
    id,
    breed,
    name: opts.name ?? id,
    level: opts.level ?? 25,
    isShiny: opts.isShiny ?? false,
    isFavorite: opts.isFavorite ?? false,
    bonusPayout: opts.bonusPayout ?? 0.05,
    bonusScaling: opts.bonusScaling ?? 0.04,
    bonusXp: opts.bonusXp ?? 0.04
  };
}

describe('Pack Quick-Swap Presets', () => {
  it('creates 6 default preset slots and sanitizes malformed or partial input safely', () => {
    const defaults = createDefaultPackPresets();
    expect(defaults).toHaveLength(PACK_PRESET_SLOT_COUNT);
    expect(defaults.map(p => p.name)).toEqual([
      'Sunny Squad',
      'Rain Squad',
      'Windy Crew',
      'Twilight Pack',
      'Magic Farm',
      'Snow Squad'
    ]);

    const validIds = new Set(['d1', 'd2', 'd3']);
    const sanitized = sanitizePackPresets(
      [
        {
          id: 'ignored',
          name: '   Storm Chasers Super Long Custom Title   ',
          theme: 'rain',
          dogIds: ['d1', 'd1', 'ghost', 'd2']
        },
        {
          name: '   ',
          theme: 'not_a_theme',
          dogIds: ['d3']
        }
      ],
      validIds
    );

    expect(PACK_PRESET_NAME_MAX_LEN).toBe(14);
    expect(defaults.every(p => p.name.length <= PACK_PRESET_NAME_MAX_LEN)).toBe(true);
    expect(sanitized).toHaveLength(6);
    expect(sanitized[5].name).toBe('Snow Squad');
    expect(sanitized[5].theme).toBe('snow');
    expect(sanitized[0].id).toBe('preset_1');
    expect(sanitized[0].name.length).toBeLessThanOrEqual(PACK_PRESET_NAME_MAX_LEN);
    expect(sanitized[0].theme).toBe('rain');
    expect(sanitized[0].dogIds).toEqual(['d1', 'd2']);

    // Blank name & invalid theme fall back cleanly to slot 2 defaults
    expect(sanitized[1].name).toBe('Rain Squad');
    expect(sanitized[1].theme).toBe('rain');
    expect(sanitized[1].dogIds).toEqual(['d3']);
  });

  it('matches weather themes accurately including heavyRain and aurora', () => {
    expect(doesPresetThemeMatchWeather('sunny', 'sunny')).toBe(true);
    expect(doesPresetThemeMatchWeather('sunny', 'rain')).toBe(false);
    expect(doesPresetThemeMatchWeather('rain', 'rain')).toBe(true);
    expect(doesPresetThemeMatchWeather('rain', 'heavyRain')).toBe(true);
    expect(doesPresetThemeMatchWeather('twilight', 'twilight')).toBe(true);
    expect(doesPresetThemeMatchWeather('twilight', 'aurora')).toBe(true);
    expect(doesPresetThemeMatchWeather('snow', 'snow')).toBe(true);
    expect(doesPresetThemeMatchWeather('magic', 'sunny')).toBe(false);
  });

  it('performs atomic batch swap while preserving staying dogs and handling full 50/50 Dog Box', () => {
    const roster = Array.from({ length: 8 }, (_, i) => makeDog(`r${i}`, 'golden', { level: 30 + i }));
    const dogBox = Array.from({ length: 50 }, (_, i) => makeDog(`b${i}`, 'labrador', { level: 20 + i }));

    // Preset keeps r0 and r1 in the park, swaps out r2..r7, and pulls in b0..b5 from a 50/50 full box
    const preset: PackPresetSlot = {
      id: 'preset_2',
      name: 'Rain Squad',
      theme: 'rain',
      dogIds: ['r0', 'r1', 'b0', 'b1', 'b2', 'b3', 'b4', 'b5']
    };

    const res = applyPackPresetSwap({
      preset,
      roster,
      dogBox,
      maxActiveDogs: 8,
      dogBoxMax: 50
    });

    expect(res.ok).toBe(true);
    expect(res.changed).toBe(true);
    expect(res.keptExtraForBoxCap).toBe(0);
    expect(res.nextRoster.map(d => d.id)).toEqual(['r0', 'r1', 'b0', 'b1', 'b2', 'b3', 'b4', 'b5']);
    expect(res.stayingDogs.map(d => d.id)).toEqual(['r0', 'r1']);
    expect(res.enteringDogs.map(d => d.id)).toEqual(['b0', 'b1', 'b2', 'b3', 'b4', 'b5']);
    expect(res.leavingDogs.map(d => d.id)).toEqual(['r2', 'r3', 'r4', 'r5', 'r6', 'r7']);
    expect(res.nextDogBox).toHaveLength(50);
    expect(res.nextRoster.length + res.nextDogBox.length).toBe(58);

    const allIds = new Set([...res.nextRoster, ...res.nextDogBox].map(d => d.id));
    expect(isPresetMatchingActivePack(preset, res.nextRoster, allIds, 8)).toBe(true);

    // Applying the same preset again detects already_active
    const repeat = applyPackPresetSwap({
      preset,
      roster: res.nextRoster,
      dogBox: res.nextDogBox,
      maxActiveDogs: 8,
      dogBoxMax: 50
    });
    expect(repeat.ok).toBe(true);
    expect(repeat.reason).toBe('already_active');
    expect(repeat.changed).toBe(false);
  });

  it('safely retains favorite & highest-level active dogs when deploying a smaller preset into a full 50/50 box', () => {
    const roster = [
      makeDog('r0', 'aussie', { level: 10 }),
      makeDog('r1', 'golden', { level: 40, isFavorite: true }),
      makeDog('r2', 'collie', { level: 80 }),
      makeDog('r3', 'pug', { level: 5 })
    ];
    const dogBox = Array.from({ length: 50 }, (_, i) => makeDog(`b${i}`, 'beagle', { level: 15 }));

    // Preset only has 2 dogs from box -> 4 dogs would want to leave, only 2 box slots freed -> must keep 2 active dogs
    const preset: PackPresetSlot = {
      id: 'preset_1',
      name: 'Mini Squad',
      theme: 'custom',
      dogIds: ['b0', 'b1']
    };

    const res = applyPackPresetSwap({
      preset,
      roster,
      dogBox,
      maxActiveDogs: 6,
      dogBoxMax: 50
    });

    expect(res.ok).toBe(true);
    expect(res.keptExtraForBoxCap).toBe(2);
    expect(res.nextDogBox).toHaveLength(50);
    // Favorite r1 and highest-level r2 are kept in the active park
    expect(res.nextRoster.map(d => d.id)).toEqual(['b0', 'b1', 'r1', 'r2']);
    expect(res.leavingDogs.map(d => d.id)).toEqual(['r0', 'r3']);
  });

  it('clamps oversized presets to active park cap and prunes retired dogs cleanly', () => {
    const roster = [makeDog('d1', 'aussie'), makeDog('d2', 'collie')];
    const dogBox = [
      makeDog('d3', 'golden'),
      makeDog('d4', 'labrador'),
      makeDog('d5', 'poodle'),
      makeDog('d6', 'shiba'),
      makeDog('d7', 'husky'),
      makeDog('d8', 'greatDane')
    ];
    const preset: PackPresetSlot = {
      id: 'preset_1',
      name: 'Big 8',
      theme: 'custom',
      dogIds: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8']
    };

    const res = applyPackPresetSwap({
      preset,
      roster,
      dogBox,
      maxActiveDogs: 6,
      dogBoxMax: 50
    });
    expect(res.ok).toBe(true);
    expect(res.nextRoster).toHaveLength(6);
    expect(res.nextDogBox).toHaveLength(2);

    const pruned = pruneDogIdFromPresets([preset], 'd3');
    expect(pruned[0].dogIds).not.toContain('d3');
    expect(pruned[0].dogIds).toHaveLength(7);
  });

  it('preserves preset names, themes, and carried Shiny dog IDs across Park Prestige', () => {
    const shinyDog: PrestigeRosterDog = {
      id: 'shiny_1',
      breed: 'newfoundland',
      name: 'Tide',
      isShiny: true,
      shinyColor: '#00cec9',
      level: 50,
      xp: 0,
      bonesEarned: 10000,
      bonusPayout: 0.1,
      bonusScaling: 0.1,
      bonusXp: 0.1,
      rollGrade: 'Prime'
    };
    const normalDog: PrestigeRosterDog = {
      id: 'normal_1',
      breed: 'labrador',
      name: 'Splash',
      isShiny: false,
      shinyColor: null,
      level: 40,
      xp: 0,
      bonesEarned: 5000,
      bonusPayout: 0.05,
      bonusScaling: 0.05,
      bonusXp: 0.05,
      rollGrade: 'Sharp'
    };

    const customPresets = createDefaultPackPresets();
    customPresets[0] = {
      id: 'preset_1',
      name: 'Monsoon Kings',
      theme: 'rain',
      dogIds: ['shiny_1', 'normal_1']
    };

    const next = buildPrestigedState({
      nowMs: 1_700_000_000_000,
      todayDateKey: '2026-12-07',
      baseDigPower: 1,
      baseSpeedMultiplier: 1,
      baseIdleMultiplier: 0.1,
      baseMagicChance: 0.08,
      baseHappinessFloor: 30,
      createStarterPup: () => normalDog,
      createEmptyDecorInventory: () => ({}),
      createInitialDogCounts: () => ({}),
      createDefaultCosts: () => ({}),
      rebuildNamePool: () => [],
      prevState: {
        parkExpanded: true,
        placedDecorations: [{ type: 'doghouseManor' }],
        decorInventory: { doghouseManor: 1 },
        packHappiness: 100,
        roster: [shinyDog, normalDog],
        dogBox: [],
        packPresets: customPresets
      }
    }) as { packPresets: PackPresetSlot[] };

    expect(next.packPresets).toHaveLength(6);
    expect(next.packPresets[0].name).toBe('Monsoon Kings');
    expect(next.packPresets[0].theme).toBe('rain');
    expect(next.packPresets[0].dogIds).toEqual(['shiny_1']);
  });

  it('auto-fills specialized lineups accurately for Rain, Magic, Treasure, Away, and XP goals', () => {
    const collection: AutoFillDogCandidate[] = [
      // Rain specialists
      makeDog('rain_newf', 'newfoundland', { level: 30 }),
      makeDog('rain_lab', 'labrador', { level: 30 }),
      makeDog('rain_st', 'saintBernard', { level: 30 }),
      // Magic specialists
      makeDog('magic_bern', 'bernese', { level: 30, isShiny: true }),
      makeDog('magic_afgh', 'afghanHound', { level: 30, isShiny: true }),
      makeDog('magic_pood', 'poodle', { level: 30 }),
      // Treasure specialists
      makeDog('tr_shiba', 'shiba', { level: 30 }),
      makeDog('tr_redbone', 'redboneCoonhound', { level: 30 }),
      makeDog('tr_borzoi', 'borzoi', { level: 30 }),
      // Away / Offline specialists
      makeDog('away_basset', 'bassetHound', { level: 30 }),
      makeDog('away_pyr', 'greatPyrenees', { level: 30 }),
      // XP specialists
      makeDog('xp_boxer', 'boxer', { level: 30 }),
      makeDog('xp_akita', 'akita', { level: 30 }),
      makeDog('xp_rot1', 'rottweiler', { level: 30 }),
      makeDog('xp_rot2', 'rottweiler', { level: 30 })
    ];

    const magicFill = buildAutoFillPresetLineup({
      allDogs: collection,
      mode: 'magic',
      activeWeatherId: 'sunny',
      maxActiveDogs: 3
    });
    expect(magicFill.dogIds).toHaveLength(3);
    expect(magicFill.dogIds).toContain('magic_bern');
    expect(magicFill.dogIds).toContain('magic_afgh');

    const treasureFill = buildAutoFillPresetLineup({
      allDogs: collection,
      mode: 'treasure',
      activeWeatherId: 'sunny',
      maxActiveDogs: 3
    });
    expect(treasureFill.dogIds).toContain('tr_shiba');
    expect(treasureFill.dogIds).toContain('tr_redbone');

    const awayFill = buildAutoFillPresetLineup({
      allDogs: collection,
      mode: 'offline',
      activeWeatherId: 'sunny',
      maxActiveDogs: 3
    });
    expect(awayFill.dogIds).toContain('away_basset');

    const xpFill = buildAutoFillPresetLineup({
      allDogs: collection,
      mode: 'xp',
      activeWeatherId: 'sunny',
      maxActiveDogs: 3
    });
    expect(xpFill.dogIds).toContain('xp_boxer');

    const rainFill = buildAutoFillPresetLineup({
      allDogs: collection,
      mode: 'rain',
      activeWeatherId: 'sunny',
      maxActiveDogs: 3
    });
    expect(rainFill.resolvedWeatherId).toBe('rain');
    expect(rainFill.dogIds.some(id => id.startsWith('rain_'))).toBe(true);
  });
});
