import { describe, expect, it } from 'vitest';
import {
  ALL_DECOR_TYPES,
  PARK_PRESET_NAME_MAX_LEN,
  PARK_PRESET_SLOT_COUNT,
  applyParkLayoutSnapshot,
  captureParkLayoutSnapshot,
  createDefaultParkPresets,
  doesParkPresetMatchWeather,
  formatParkPresetSummary,
  sanitizeParkPresets
} from '../parkPresets';
import { buildPrestigedState, type PrestigeRosterDog } from '../prestige';
import {
  type CustomTileStyle,
  type DecorRotation,
  type DecorType,
  type PlacedDecor
} from '../state/gameState';

function makeEmptyInventory(): Record<DecorType, number> {
  return Object.fromEntries(ALL_DECOR_TYPES.map(t => [t, 0])) as Record<DecorType, number>;
}

function simpleFootprint(
  type: DecorType,
  gx: number,
  gy: number,
  _rotation?: DecorRotation
): Array<{ gx: number; gy: number }> {
  if (type === 'doghouseManor') {
    return [
      { gx, gy },
      { gx: gx + 1, gy },
      { gx, gy: gy + 1 },
      { gx: gx + 1, gy: gy + 1 }
    ];
  }
  return [{ gx, gy }];
}

function isOuterEdge(gx: number, gy: number, gridSize: number): boolean {
  return gx === 0 || gy === 0 || gx === gridSize - 1 || gy === gridSize - 1;
}

describe('Park Layout Presets (Decor & Tiles)', () => {
  it('creates 6 default weather+custom slots and sanitizes partial/malformed data safely', () => {
    const defaults = createDefaultParkPresets();
    expect(defaults).toHaveLength(PARK_PRESET_SLOT_COUNT);
    expect(defaults.map(p => p.name)).toEqual([
      'Sunny',
      'Rainy',
      'Snowy',
      'Windy',
      'Twilight',
      'Custom'
    ]);
    expect(defaults.every(p => p.snapshot === null)).toBe(true);
    expect(defaults.every(p => p.name.length <= PARK_PRESET_NAME_MAX_LEN)).toBe(true);

    const sanitized = sanitizeParkPresets([
      {
        name: '   Super Long Cozy Winter Wonderland   ',
        theme: 'snow',
        snapshot: {
          gridSize: 8,
          placedDecorations: [
            { type: 'pineTree', gx: 2, gy: 3, rotation: 2 },
            { type: 'not_real_decor', gx: 1, gy: 1 },
            { type: 'lamp', gx: 99, gy: 0 }
          ],
          tileMap: {
            '2,2': 'cobble',
            '3,3': 'lava',
            '9,9': 'water'
          },
          doghousePos: { gx: 4, gy: 4 },
          doghouseRotation: 6,
          manorColor: 'midnight',
          doghouseChristmasLightsOn: true,
          pineTreeChristmasLightsOn: true,
          savedAt: 12345
        }
      },
      {
        name: '   ',
        theme: 'bogus_theme',
        snapshot: null
      }
    ]);

    expect(sanitized).toHaveLength(6);
    expect(sanitized[0].name.length).toBeLessThanOrEqual(PARK_PRESET_NAME_MAX_LEN);
    expect(sanitized[0].theme).toBe('snow');
    expect(sanitized[0].snapshot?.placedDecorations).toHaveLength(1);
    expect(sanitized[0].snapshot?.placedDecorations[0].type).toBe('pineTree');
    expect(sanitized[0].snapshot?.tileMap).toEqual({ '2,2': 'cobble' });
    expect(sanitized[0].snapshot?.manorColor).toBe('midnight');
    expect(sanitized[0].snapshot?.doghouseChristmasLightsOn).toBe(true);

    // Slot 2 falls back cleanly
    expect(sanitized[1].name).toBe('Rainy');
    expect(sanitized[1].theme).toBe('rain');
    expect(sanitized[1].snapshot).toBeNull();
  });

  it('matches live weather conditions accurately including heavyRain and aurora', () => {
    expect(doesParkPresetMatchWeather('sunny', 'sunny')).toBe(true);
    expect(doesParkPresetMatchWeather('rain', 'rain')).toBe(true);
    expect(doesParkPresetMatchWeather('rain', 'heavyRain')).toBe(true);
    expect(doesParkPresetMatchWeather('snow', 'snow')).toBe(true);
    expect(doesParkPresetMatchWeather('windy', 'windy')).toBe(true);
    expect(doesParkPresetMatchWeather('twilight', 'twilight')).toBe(true);
    expect(doesParkPresetMatchWeather('twilight', 'aurora')).toBe(true);
    expect(doesParkPresetMatchWeather('custom', 'sunny')).toBe(false);
  });

  it('captures and applies full park layouts atomically without duplicating or losing decor inventory', () => {
    const winterSnapshot = captureParkLayoutSnapshot({
      gridSize: 7,
      placedDecorations: [
        { type: 'pineTree', gx: 2, gy: 2 },
        { type: 'pineTree', gx: 4, gy: 2 },
        { type: 'campfire', gx: 3, gy: 3 },
        { type: 'steppingPath', gx: 3, gy: 4, color: 'cedar', rotation: 2 }
      ],
      tileMap: {
        '2,4': 'cobble',
        '3,4': 'water', // cedar bridge over water
        '4,4': 'water'
      },
      doghousePos: { gx: 1, gy: 1 },
      doghouseRotation: 4,
      manorColor: 'ivory',
      doghouseChristmasLightsOn: true,
      pineTreeChristmasLightsOn: true,
      nowMs: 5000
    });

    expect(formatParkPresetSummary(winterSnapshot)).toBe('4 decor · 3 tiles · Lights on');

    // Current park has a completely different layout using the same owned pool
    const currentPlaced: PlacedDecor[] = [
      { type: 'pineTree', gx: 0, gy: 0 },
      { type: 'campfire', gx: 5, gy: 5 }
    ];
    const currentInv = makeEmptyInventory();
    currentInv.pineTree = 2; // 3 total owned (1 placed + 2 inv)
    currentInv.steppingPath = 1; // 1 total owned
    currentInv.lamp = 2; // 2 total owned (unused in winter snapshot)

    const unlockedTiles: Record<CustomTileStyle, boolean> = {
      cobble: true,
      sand: true,
      clover: true,
      moss: true,
      water: true
    };

    const res = applyParkLayoutSnapshot({
      snapshot: winterSnapshot,
      currentPlacedDecorations: currentPlaced,
      currentDecorInventory: currentInv,
      gridSize: 7,
      unlockedTiles,
      unlockedManorColors: { ivory: true, sage: true, rose: true, midnight: true },
      doghouseChristmasLightsUnlocked: true,
      currentManorColor: 'classic',
      getDecorFootprint: simpleFootprint,
      getWaterBowlTileForLayout: () => ({ gx: 1, gy: 2 }),
      isOuterEdgeTile: isOuterEdge
    });

    expect(res.placedCount).toBe(4);
    expect(res.paintedTileCount).toBe(3);
    expect(res.skippedUnownedDecor).toBe(0);
    expect(res.nextDecorInventory.pineTree).toBe(1); // 3 owned - 2 placed = 1 left in inv
    expect(res.nextDecorInventory.campfire).toBe(0); // 1 owned - 1 placed = 0
    expect(res.nextDecorInventory.steppingPath).toBe(0); // 1 owned - 1 placed = 0
    expect(res.nextDecorInventory.lamp).toBe(2); // untouched
    expect(res.nextDoghouseRotation).toBe(4);
    expect(res.nextManorColor).toBe('ivory');
    expect(res.nextDoghouseChristmasLightsOn).toBe(true);
    expect(res.nextPineTreeChristmasLightsOn).toBe(true);
    // Cedar steppingPath bridge preserves water tile underneath
    expect(res.nextTileMap['3,4']).toBe('water');
  });

  it('safely skips unowned decor, out-of-bounds 8x8 items on 7x7 park, locked tiles, and invalid water tiles', () => {
    const expandedSnapshot = captureParkLayoutSnapshot({
      gridSize: 8,
      placedDecorations: [
        { type: 'lamp', gx: 2, gy: 2 },
        { type: 'lamp', gx: 3, gy: 2 }, // player only owns 1 lamp -> skip
        { type: 'tree', gx: 7, gy: 7 } // out of bounds on 7x7 -> skip
      ],
      tileMap: {
        '0,0': 'water', // outer edge water -> skip
        '2,2': 'water', // under non-bridge lamp -> skip
        '3,3': 'moss', // locked tile -> skip
        '4,4': 'cobble', // unlocked valid tile -> keep
        '7,7': 'cobble' // out of bounds on 7x7 -> skip
      },
      doghousePos: { gx: 1, gy: 1 },
      doghouseRotation: 0,
      manorColor: 'rose',
      doghouseChristmasLightsOn: true,
      pineTreeChristmasLightsOn: true
    });

    const inv = makeEmptyInventory();
    inv.lamp = 1;
    inv.tree = 1;

    const res = applyParkLayoutSnapshot({
      snapshot: expandedSnapshot,
      currentPlacedDecorations: [],
      currentDecorInventory: inv,
      gridSize: 7,
      unlockedTiles: { cobble: true, sand: false, clover: false, moss: false, water: true },
      unlockedManorColors: { ivory: false, sage: false, rose: false, midnight: false },
      doghouseChristmasLightsUnlocked: false,
      currentManorColor: 'classic',
      getDecorFootprint: simpleFootprint,
      getWaterBowlTileForLayout: () => ({ gx: 1, gy: 2 }),
      isOuterEdgeTile: isOuterEdge
    });

    expect(res.placedCount).toBe(1);
    expect(res.skippedUnownedDecor).toBe(1);
    expect(res.skippedOutOfBoundsDecor).toBe(1);
    expect(res.nextDecorInventory.lamp).toBe(0);
    expect(res.nextDecorInventory.tree).toBe(1); // unplaced out-of-bounds item remains safely in inventory
    expect(res.nextTileMap).toEqual({ '4,4': 'cobble' });
    expect(res.skippedLockedTiles).toBe(1);
    expect(res.skippedInvalidTiles).toBe(3);
    expect(res.nextManorColor).toBe('classic');
    expect(res.nextDoghouseChristmasLightsOn).toBe(false);
    expect(res.nextPineTreeChristmasLightsOn).toBe(false);
  });

  it('preserves saved Park Presets across Park Prestige', () => {
    const starter: PrestigeRosterDog = {
      id: 'pup_1',
      breed: 'aussie',
      name: 'Biscuit',
      isShiny: false,
      shinyColor: null,
      level: 1,
      xp: 0,
      bonesEarned: 0,
      bonusPayout: 0,
      bonusScaling: 0,
      bonusXp: 0,
      rollGrade: 'Standard'
    };

    const customPresets = createDefaultParkPresets();
    customPresets[2] = {
      id: 'park_preset_3',
      name: 'Winter Lodge',
      theme: 'snow',
      snapshot: captureParkLayoutSnapshot({
        gridSize: 8,
        placedDecorations: [{ type: 'pineTree', gx: 2, gy: 2 }],
        tileMap: { '3,3': 'cobble' },
        doghousePos: { gx: 1, gy: 1 },
        manorColor: 'midnight',
        doghouseChristmasLightsOn: true,
        pineTreeChristmasLightsOn: true
      })
    };

    const next = buildPrestigedState({
      nowMs: 1_700_000_000_000,
      todayDateKey: '2026-12-07',
      baseDigPower: 1,
      baseSpeedMultiplier: 1,
      baseIdleMultiplier: 0.1,
      baseMagicChance: 0.08,
      baseHappinessFloor: 30,
      createStarterPup: () => starter,
      createEmptyDecorInventory: () => makeEmptyInventory(),
      createInitialDogCounts: () => ({}),
      createDefaultCosts: () => ({}),
      rebuildNamePool: () => [],
      prevState: {
        parkExpanded: true,
        placedDecorations: [{ type: 'doghouseManor' }],
        decorInventory: { doghouseManor: 1 },
        packHappiness: 100,
        roster: [starter],
        dogBox: [],
        parkPresets: customPresets
      }
    }) as { parkPresets: ReturnType<typeof createDefaultParkPresets> };

    expect(next.parkPresets).toHaveLength(6);
    expect(next.parkPresets[2].name).toBe('Winter Lodge');
    expect(next.parkPresets[2].snapshot?.placedDecorations).toHaveLength(1);
    expect(next.parkPresets[2].snapshot?.doghouseChristmasLightsOn).toBe(true);
  });
});
