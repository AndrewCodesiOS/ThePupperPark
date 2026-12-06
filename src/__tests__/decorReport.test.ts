import { describe, expect, it } from 'vitest';
import { buildDecorReport, type DecorReportItemConfig } from '../decorReport';
import type { DecorType } from '../state/gameState';

const TEST_DECOR_CONFIG: Record<DecorType, DecorReportItemConfig> = {
  parkSign: { max: 1, xpBonus: 0, magicBonus: 0, payoutBonus: 0, paceBonus: 0, cozyFloor: 0 },
  steppingPath: { max: 20, xpBonus: 0, magicBonus: 0, payoutBonus: 0, paceBonus: 0, cozyFloor: 0 },
  fence: { max: 16, xpBonus: 0, magicBonus: 0, payoutBonus: 0, paceBonus: 0, cozyFloor: 0 },
  flowers: { max: 5, xpBonus: 0.01, magicBonus: 0.01, payoutBonus: 0, paceBonus: 0, cozyFloor: 1 },
  mushrooms: { max: 5, xpBonus: 0.01, magicBonus: 0.01, payoutBonus: 0, paceBonus: 0, cozyFloor: 1 },
  hydrant: { max: 3, xpBonus: 0.02, magicBonus: 0, payoutBonus: 0, paceBonus: 0.03, cozyFloor: 1 },
  tree: { max: 5, xpBonus: 0.03, magicBonus: 0, payoutBonus: 0, paceBonus: 0, cozyFloor: 2 },
  pineTree: { max: 5, xpBonus: 0.03, magicBonus: 0, payoutBonus: 0, paceBonus: 0, cozyFloor: 2 },
  lamp: { max: 4, xpBonus: 0, magicBonus: 0.01, payoutBonus: 0.02, paceBonus: 0, cozyFloor: 3 },
  campfire: { max: 2, xpBonus: 0, magicBonus: 0, payoutBonus: 0, paceBonus: 0, cozyFloor: 4 },
  windmill: { max: 2, xpBonus: 0, magicBonus: 0, payoutBonus: 0, paceBonus: 0, cozyFloor: 4 },
  fountain: { max: 2, xpBonus: 0, magicBonus: 0, payoutBonus: 0.05, paceBonus: 0, cozyFloor: 5 },
  slide: { max: 1, xpBonus: 0.08, magicBonus: 0, payoutBonus: 0, paceBonus: 0, cozyFloor: 7 },
  gazebo: { max: 1, xpBonus: 0, magicBonus: 0, payoutBonus: 0.07, paceBonus: 0, cozyFloor: 8 },
  goldenHydrant: { max: 1, xpBonus: 0.06, magicBonus: 0.025, payoutBonus: 0.10, paceBonus: 0.05, cozyFloor: 8 },
  doghouseManor: { max: 1, xpBonus: 0.10, magicBonus: 0.035, payoutBonus: 0.15, paceBonus: 0.08, cozyFloor: 12 }
};

describe('Decor Report Builder', () => {
  it('returns clean empty state when no decorations or water tiles are placed', () => {
    const report = buildDecorReport({
      placedDecorations: [],
      ownedDecor: {},
      customTiles: {},
      decorConfig: TEST_DECOR_CONFIG,
      parkExpanded: false,
      weatherId: 'sunny',
      happinessBaseCap: 70,
      ecstaticDecorReq: 20,
      campfireAwayDecayReduction: 0.12,
      campfireSnowBoneBonus: 0.10,
      campfireSnowXpBonus: 0.15,
      windmillWindyTreasureBonus: 0.15,
      windmillWindyBoneBonus: 0.10
    });

    expect(report.totalPlaced).toBe(0);
    expect(report.maxPlaceable).toBe(74);
    expect(report.rows).toHaveLength(0);
    expect(report.specialEffects).toHaveLength(0);
    expect(report.totals.maxHappinessCap).toBe(70);
    expect(report.totals.ecstaticUnlocked).toBe(false);
    expect(report.totals.cozyFloorToEcstatic).toBe(20);
  });

  it('aggregates passive bonuses, per-item contributors, weather effects, interactive items, and unplaced inventory', () => {
    const report = buildDecorReport({
      placedDecorations: [
        { type: 'flowers', gx: 2, gy: 2 },
        { type: 'flowers', gx: 2, gy: 3 },
        { type: 'pineTree', gx: 3, gy: 2 },
        { type: 'lamp', gx: 4, gy: 2 },
        { type: 'campfire', gx: 5, gy: 2 },
        { type: 'windmill', gx: 5, gy: 3 },
        { type: 'slide', gx: 3, gy: 4 },
        { type: 'doghouseManor', gx: 0, gy: 0 }
      ],
      ownedDecor: {
        flowers: 3,
        pineTree: 2,
        lamp: 1,
        campfire: 1,
        windmill: 1,
        slide: 1,
        doghouseManor: 1,
        fountain: 1
      },
      customTiles: { '4,4': 'water', '4,5': 'water', '3,3': 'cobble' },
      decorConfig: TEST_DECOR_CONFIG,
      parkExpanded: false,
      weatherId: 'snow',
      happinessBaseCap: 70,
      ecstaticDecorReq: 20,
      campfireAwayDecayReduction: 0.12,
      campfireSnowBoneBonus: 0.10,
      campfireSnowXpBonus: 0.15,
      windmillWindyTreasureBonus: 0.15,
      windmillWindyBoneBonus: 0.10
    });

    expect(report.totalPlaced).toBe(8);
    expect(report.typesPlaced).toBe(7);
    expect(report.waterTileCount).toBe(2);

    // Passive totals:
    // Bone: lamp (0.02) + manor (0.15) = 0.17
    expect(report.totals.boneBonus).toBeCloseTo(0.17, 4);
    // Magic: 2*flowers (0.02) + lamp (0.01) + manor (0.035) = 0.065
    expect(report.totals.magicAdd).toBeCloseTo(0.065, 4);
    // XP: 2*flowers (0.02) + pineTree (0.03) + slide (0.08) + manor (0.10) = 0.23
    expect(report.totals.xpBonus).toBeCloseTo(0.23, 4);
    // Pace: manor (0.08)
    expect(report.totals.paceBonus).toBeCloseTo(0.08, 4);
    // Cozy floor: 2*1 + 2 + 3 + 4 + 4 + 7 + 12 = 34 -> Mood cap 100%, extraDecor = 14 -> 28% slower Ecstatic decay
    expect(report.totals.cozyFloor).toBe(34);
    expect(report.totals.maxHappinessCap).toBe(100);
    expect(report.totals.ecstaticUnlocked).toBe(true);
    expect(report.totals.ecstaticDecayReduction).toBeCloseTo(14 * 0.02, 4);
    expect(report.totals.awayDecayReduction).toBeCloseTo(0.12, 4);

    // Weather & interactive effects
    const campfireEffect = report.specialEffects.find(e => e.id === 'campfireSnow');
    const windmillEffect = report.specialEffects.find(e => e.id === 'windmillWindy');
    const slideEffect = report.specialEffects.find(e => e.id === 'slidePlay');
    const slideSunnyEffect = report.specialEffects.find(e => e.id === 'slideSunny');
    const lampEffect = report.specialEffects.find(e => e.id === 'lampTwilightRain');
    const waterEffect = report.specialEffects.find(e => e.id === 'waterTiles');
    expect(campfireEffect?.isActive).toBe(true);
    expect(windmillEffect?.isActive).toBe(false);
    expect(slideEffect?.isActive).toBe(true);
    expect(slideSunnyEffect?.isActive).toBe(false);
    expect(lampEffect?.isActive).toBe(false);
    expect(waterEffect?.isActive).toBe(true);
    expect(waterEffect?.triggerLabel).toBe('Frozen Water (Snow)');
    expect(waterEffect?.effectLabel).toContain('Ice Glide XP');

    // Unplaced owned items detected
    expect(report.unplacedItems.map(u => `${u.type}:${u.unplaced}`)).toEqual([
      'flowers:1',
      'pineTree:1',
      'fountain:1'
    ]);
  });

  it('includes Park Expansion +12 Cozy Floor, activates Sunny / Twilight & Rain decor perks, and caps Mood perks at +45', () => {
    const placedDecorations = [
      { type: 'tree' as const, gx: 0, gy: 0 },
      { type: 'lamp' as const, gx: 1, gy: 0 },
      { type: 'lamp' as const, gx: 1, gy: 1 },
      { type: 'fountain' as const, gx: 2, gy: 0 },
      { type: 'slide' as const, gx: 3, gy: 2 },
      { type: 'gazebo' as const, gx: 0, gy: 2 },
      { type: 'goldenHydrant' as const, gx: 3, gy: 0 },
      { type: 'doghouseManor' as const, gx: 0, gy: 4 }
    ]; // Decor Cozy floor = 2 + 6 + 5 + 7 + 8 + 8 + 12 = 48; +12 Park Expansion = 60 -> Cap 100%, Ecstatic decay capped at -50%

    const sunnyReport = buildDecorReport({
      placedDecorations,
      ownedDecor: {},
      customTiles: {},
      decorConfig: TEST_DECOR_CONFIG,
      parkExpanded: true,
      weatherId: 'sunny',
      happinessBaseCap: 70,
      ecstaticDecorReq: 20,
      campfireAwayDecayReduction: 0.12,
      campfireSnowBoneBonus: 0.10,
      campfireSnowXpBonus: 0.15,
      windmillWindyTreasureBonus: 0.15,
      windmillWindyBoneBonus: 0.10
    });

    expect(sunnyReport.parkExpanded).toBe(true);
    expect(sunnyReport.totals.cozyFloor).toBe(60);
    expect(sunnyReport.totals.maxHappinessCap).toBe(100);
    expect(sunnyReport.totals.ecstaticUnlocked).toBe(true);
    expect(sunnyReport.totals.cozyFloorToEcstatic).toBe(0);
    expect(sunnyReport.totals.cozyFloorToMaxCap).toBe(0);
    expect(sunnyReport.totals.ecstaticDecayReduction).toBeCloseTo(0.50, 4);
    // XP: tree (0.03) + slide (0.08) + goldenHydrant (0.06) + doghouseManor (0.10) = 0.27
    expect(sunnyReport.totals.xpBonus).toBeCloseTo(0.27, 4);

    const cozyRow = sunnyReport.rows.find(r => r.id === 'cozyFloor');
    expect(cozyRow?.atMax).toBe(true);
    expect(cozyRow?.maxValue).toBe(45);
    expect(cozyRow?.contributors.some(c => c.type === 'parkExpansion' && c.totalValue === 12)).toBe(true);

    expect(sunnyReport.specialEffects.find(e => e.id === 'fountainSunny')?.isActive).toBe(true);
    expect(sunnyReport.specialEffects.find(e => e.id === 'slideSunny')?.isActive).toBe(true);
    expect(sunnyReport.specialEffects.find(e => e.id === 'lampTwilightRain')?.isActive).toBe(false);
    expect(sunnyReport.specialEffects.find(e => e.id === 'gazeboTwilightRain')?.isActive).toBe(false);

    const rainReport = buildDecorReport({
      placedDecorations,
      ownedDecor: {},
      customTiles: {},
      decorConfig: TEST_DECOR_CONFIG,
      parkExpanded: true,
      weatherId: 'rain',
      happinessBaseCap: 70,
      ecstaticDecorReq: 20,
      campfireAwayDecayReduction: 0.12,
      campfireSnowBoneBonus: 0.10,
      campfireSnowXpBonus: 0.15,
      windmillWindyTreasureBonus: 0.15,
      windmillWindyBoneBonus: 0.10
    });

    expect(rainReport.specialEffects.find(e => e.id === 'fountainSunny')?.isActive).toBe(false);
    expect(rainReport.specialEffects.find(e => e.id === 'slideSunny')?.isActive).toBe(false);
    expect(rainReport.specialEffects.find(e => e.id === 'lampTwilightRain')?.isActive).toBe(true);
    expect(rainReport.specialEffects.find(e => e.id === 'gazeboTwilightRain')?.isActive).toBe(true);
  });

  it('seeds Park Sign, Park Tree, and 1 Crimson Mushroom in starter inventory with valid randomized placement', async () => {
    const {
      BASE_GRID_SIZE,
      DOGHOUSE_TILE,
      WATER_BOWL_POS,
      createRandomStarterPlacedDecorations,
      createStarterDecorInventory
    } = await import('../state/gameState');

    const inv = createStarterDecorInventory();
    expect(inv.parkSign).toBe(1);
    expect(inv.tree).toBe(1);
    expect(inv.mushrooms).toBe(1);
    expect(inv.flowers).toBe(0);

    const bowlGx = Math.floor(WATER_BOWL_POS.gx);
    const bowlGy = Math.floor(WATER_BOWL_POS.gy);

    for (let trial = 0; trial < 25; trial++) {
      const placed = createRandomStarterPlacedDecorations(BASE_GRID_SIZE);
      expect(placed).toHaveLength(3);
      expect(placed.map(d => d.type)).toEqual(['parkSign', 'tree', 'mushrooms']);
      expect(placed[2].color).toBe('crimson');

      const keys = new Set<string>();
      for (const dec of placed) {
        expect(dec.gx).toBeGreaterThanOrEqual(0);
        expect(dec.gx).toBeLessThan(BASE_GRID_SIZE);
        expect(dec.gy).toBeGreaterThanOrEqual(0);
        expect(dec.gy).toBeLessThan(BASE_GRID_SIZE);
        expect(!(dec.gx === DOGHOUSE_TILE.gx && dec.gy === DOGHOUSE_TILE.gy)).toBe(true);
        expect(!(dec.gx === 0 && dec.gy === 0)).toBe(true);
        expect(!(dec.gx === bowlGx && dec.gy === bowlGy)).toBe(true);
        keys.add(`${dec.gx},${dec.gy}`);
      }
      expect(keys.size).toBe(3);
    }
  });
});
