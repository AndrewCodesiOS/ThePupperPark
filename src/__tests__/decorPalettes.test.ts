import { describe, expect, it } from 'vitest';
import {
  DECOR_COLOR_PALETTES,
  FENCE_OUTER_EDGE_OFFSET,
  getDefaultDecorColorId,
  getDecorColorVariants,
  getFenceAnchorOffset,
  getSlideBasis,
  isRotatableDecor,
  isValidDecorColor,
  normalizeDecorRotation,
  resolveDecorColorVariant,
  slideAlongToWorld
} from '../decorPalettes';
import {
  DecorType,
  MANOR_COLOR_COST,
  createDefaultUnlockedManorColors,
  createEmptyDecorInventory
} from '../state/gameState';
import { resetTreasuresToRankOne } from '../treasures';

describe('Decor Palettes, Rotation Basis, Free Manor Colors & Treasure Reset', () => {
  it('provides valid free color variants for all 16 decor types', () => {
    const allTypes = Object.keys(createEmptyDecorInventory()) as DecorType[];
    expect(allTypes).toHaveLength(16);

    for (const type of allTypes) {
      const variants = getDecorColorVariants(type);
      expect(variants).toHaveLength(5);
      const defaultId = getDefaultDecorColorId(type);
      expect(isValidDecorColor(type, defaultId)).toBe(true);
      expect(isValidDecorColor(type, 'nonexistent_color')).toBe(false);

      const resolvedDefault = resolveDecorColorVariant(type, undefined);
      expect(resolvedDefault.id).toBe(defaultId);

      const second = variants[1];
      const resolvedSecond = resolveDecorColorVariant(type, second.id);
      expect(resolvedSecond.id).toBe(second.id);
      expect(DECOR_COLOR_PALETTES[type]).toBeDefined();
    }

    const pathIds = getDecorColorVariants('steppingPath').map(v => v.id);
    expect(pathIds).toEqual(['flagstone', 'sandstone', 'slate', 'rose', 'cedar']);
  });

  it('marks Manor colors free and unlocked by default', () => {
    expect(MANOR_COLOR_COST).toBe(0);
    const unlocked = createDefaultUnlockedManorColors();
    expect(unlocked).toEqual({
      ivory: true,
      sage: true,
      rose: true,
      midnight: true
    });
  });

  it('marks slide, gazebo, doghouseManor, path, and fence as rotatable and normalizes rotations 0..7', () => {
    expect(isRotatableDecor('slide')).toBe(true);
    expect(isRotatableDecor('gazebo')).toBe(true);
    expect(isRotatableDecor('doghouseManor')).toBe(true);
    expect(isRotatableDecor('steppingPath')).toBe(true);
    expect(isRotatableDecor('fence')).toBe(true);
    expect(isRotatableDecor('tree')).toBe(false);

    expect(normalizeDecorRotation(0)).toBe(0);
    expect(normalizeDecorRotation(1)).toBe(1);
    expect(normalizeDecorRotation(7)).toBe(7);
    expect(normalizeDecorRotation(8)).toBe(0);
    expect(normalizeDecorRotation(-1)).toBe(7);
    expect(normalizeDecorRotation(undefined)).toBe(0);
  });

  it('computes slide orientation basis and world positions cleanly across all 8 rotations (45° steps)', () => {
    const b0 = getSlideBasis(2, 3, 0);
    expect(b0.tileWidth).toBe(2);
    expect(b0.tileHeight).toBe(1);
    expect(slideAlongToWorld(2, 3, 0, 0.5)).toEqual({ gx: 2.5, gy: 3.5 });
    expect(slideAlongToWorld(2, 3, 0, 1.5)).toEqual({ gx: 3.5, gy: 3.5 });

    const b1 = getSlideBasis(2, 3, 1);
    expect(b1.tileWidth).toBe(2);
    expect(b1.tileHeight).toBe(2);
    const mid1 = slideAlongToWorld(2, 3, 1, 1.0);
    expect(mid1.gx).toBeCloseTo(3.0, 5);
    expect(mid1.gy).toBeCloseTo(4.0, 5);
    expect(b1.dirGx).toBeCloseTo(Math.SQRT1_2, 5);
    expect(b1.dirGy).toBeCloseTo(Math.SQRT1_2, 5);

    const b2 = getSlideBasis(2, 3, 2);
    expect(b2.tileWidth).toBe(1);
    expect(b2.tileHeight).toBe(2);
    expect(slideAlongToWorld(2, 3, 2, 0.5)).toEqual({ gx: 2.5, gy: 3.5 });
    expect(slideAlongToWorld(2, 3, 2, 1.5)).toEqual({ gx: 2.5, gy: 4.5 });

    const b4 = getSlideBasis(2, 3, 4);
    expect(b4.tileWidth).toBe(2);
    expect(b4.tileHeight).toBe(1);
    expect(slideAlongToWorld(2, 3, 4, 0.5)).toEqual({ gx: 3.5, gy: 3.5 });
    expect(slideAlongToWorld(2, 3, 4, 1.5)).toEqual({ gx: 2.5, gy: 3.5 });

    const b6 = getSlideBasis(2, 3, 6);
    expect(b6.tileWidth).toBe(1);
    expect(b6.tileHeight).toBe(2);
    expect(slideAlongToWorld(2, 3, 6, 0.5)).toEqual({ gx: 2.5, gy: 4.5 });
    expect(slideAlongToWorld(2, 3, 6, 1.5)).toEqual({ gx: 2.5, gy: 3.5 });

    const b7 = getSlideBasis(2, 3, 7);
    expect(b7.tileWidth).toBe(2);
    expect(b7.tileHeight).toBe(2);
    expect(b7.dirGx).toBeCloseTo(Math.SQRT1_2, 5);
    expect(b7.dirGy).toBeCloseTo(-Math.SQRT1_2, 5);
  });

  it('resets discovered treasures to Rank I (1 copy per relic) on Prestige', () => {
    const perks = [
      { id: 'diamond_bowl', name: 'Diamond Bowl' },
      { id: 'diamond_bowl', name: 'Diamond Bowl' },
      { id: 'gold_collar', name: 'Golden Collar' },
      { id: 'diamond_bowl', name: 'Diamond Bowl' },
      { id: 'ancient_bone', name: 'Ancient Fossil' }
    ];
    const reset = resetTreasuresToRankOne(perks);
    expect(reset).toHaveLength(3);
    expect(reset.map(p => p.name)).toEqual([
      'Diamond Bowl',
      'Golden Collar',
      'Ancient Fossil'
    ]);
    expect(reset[0].id).toBe('bp_6');
    expect(reset[1].id).toBe('bp_5');
    expect(reset[2].id).toBe('ancient_bone');
  });

  it('aligns non-diagonal fences on outer perimeter tiles with the island edge and keeps interior/diagonal fences centered', () => {
    const g = 7;
    const edge = FENCE_OUTER_EDGE_OFFSET;

    // Interior tiles remain centered
    expect(getFenceAnchorOffset(3, 3, g, 0)).toEqual({ u: 0, v: 0 });
    expect(getFenceAnchorOffset(1, 5, g, 2)).toEqual({ u: 0, v: 0 });

    // All 4 perimeter edges align flush to the outer edge
    expect(getFenceAnchorOffset(0, 3, g, 0)).toEqual({ u: -edge, v: 0 });
    expect(getFenceAnchorOffset(g - 1, 3, g, 0)).toEqual({ u: edge, v: 0 });
    expect(getFenceAnchorOffset(3, 0, g, 0)).toEqual({ u: 0, v: -edge });
    expect(getFenceAnchorOffset(3, g - 1, g, 0)).toEqual({ u: 0, v: edge });

    // Corners align to both outer edges simultaneously
    expect(getFenceAnchorOffset(0, 0, g, 0)).toEqual({ u: -edge, v: -edge });
    expect(getFenceAnchorOffset(g - 1, g - 1, g, 2)).toEqual({ u: edge, v: edge });

    // 45-degree diagonal fences stay centered on the tile even on perimeter tiles
    expect(getFenceAnchorOffset(0, 0, g, 1)).toEqual({ u: 0, v: 0 });
    expect(getFenceAnchorOffset(g - 1, 3, g, 3)).toEqual({ u: 0, v: 0 });
  });
});
