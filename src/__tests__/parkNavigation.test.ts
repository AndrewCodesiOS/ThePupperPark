import { describe, expect, it } from 'vitest';
import { createParkNavigation, ParkNavigationStateView } from '../sim/parkNavigation';
import { DuckSimState, FrisbeeSimState, TennisBallSimState } from '../sim/simTypes';
import {
  BASE_TILE_H,
  BASE_TILE_W,
  PlacedDecor,
  TileStyle,
  WATER_MAX_COVERAGE_RATIO
} from '../state/gameState';

function makeNavHarness(opts?: {
  gridSize?: number;
  snowGroundCover?: number;
  tileMap?: Record<string, TileStyle>;
  placedDecorations?: PlacedDecor[];
  hasGrandDoghouse?: boolean;
}) {
  const gridSize = opts?.gridSize ?? 8;
  let snowGroundCover = opts?.snowGroundCover ?? 0;
  let state: ParkNavigationStateView = {
    hasDuck: false,
    hasFrisbee: false,
    hasTennisBall: false,
    placedDecorations: opts?.placedDecorations ?? [],
    tileMap: opts?.tileMap ?? {}
  };

  const scale = 1;
  const originX = 400;
  const originY = 120;
  const gridToScreen = (gx: number, gy: number) => ({
    x: originX + (gx - gy) * (BASE_TILE_W * 0.5) * scale,
    y: originY + (gx + gy) * (BASE_TILE_H * 0.5) * scale
  });
  const screenToGrid = (sx: number, sy: number) => {
    const dx = (sx - originX) / (BASE_TILE_W * 0.5 * scale);
    const dy = (sy - originY) / (BASE_TILE_H * 0.5 * scale);
    return { gx: (dx + dy) * 0.5, gy: (dy - dx) * 0.5 };
  };

  const tennisBall: TennisBallSimState = {
    gx: 4, gy: 4, targetGx: 4, targetGy: 4,
    vx: 0, vy: 0, z: 0, vz: 0,
    waterDip: 0, waterDipVel: 0, wasInWater: false,
    spinAngle: 0, squash: 0, isRolling: false, bouncePhase: 0,
    timer: 0, passChainCount: 0, ricochetCount: 0,
    soundCooldown: 0, chaserRedirectCooldown: 0, kickerGrace: 0,
    kicker: null, chaser: null
  };
  const frisbee: FrisbeeSimState = {
    gx: 5, gy: 5, targetGx: 5, targetGy: 5,
    vx: 0, vy: 0, z: 0, vz: 0,
    waterDip: 0, waterDipVel: 0, wasInWater: false,
    spinAngle: 0, tilt: 0, wobble: 0, wobblePhase: 0, isMoving: false,
    curveRate: 0, timer: 0, ricochetCount: 0,
    soundCooldown: 0, chaserRedirectCooldown: 0, kickerGrace: 0,
    kicker: null, chaser: null
  };
  const duck: DuckSimState = {
    gx: 6, gy: 6, targetGx: 6, targetGy: 6,
    vx: 0, vy: 0, z: 0, vz: 0,
    waterDip: 0, waterDipVel: 0, wasInWater: false,
    squash: 0, wobble: 0, facingRight: true, isMoved: false, quackPhase: 0,
    timer: 0, ricochetCount: 0,
    soundCooldown: 0, chaserRedirectCooldown: 0, kickerGrace: 0,
    kicker: null, chaser: null
  };

  const nav = createParkNavigation({
    getState: () => state,
    getDogs: () => [],
    getGridSize: () => gridSize,
    getScale: () => scale,
    getSnowGroundCover: () => snowGroundCover,
    getWaterBowlPos: () => ({ gx: 2.3, gy: 1.55 }),
    hasGrandDoghousePlaced: () => Boolean(opts?.hasGrandDoghouse),
    getOccupiedTileMap: () => {
      const m = new Map<string, string>();
      m.set('1,1', 'doghouse');
      for (const d of state.placedDecorations) {
        m.set(`${d.gx},${d.gy}`, d.type);
      }
      return m;
    },
    isDecorType: (key: string) => key === 'hydrant' || key === 'bench' || key === 'slide' || key === 'parkSign',
    gridToScreen,
    screenToGrid,
    worldTreats: [],
    tennisBall,
    frisbee,
    duck
  });

  return {
    nav,
    setSnowCover(val: number) {
      snowGroundCover = val;
    },
    replaceState(next: ParkNavigationStateView) {
      state = next;
    }
  };
}

describe('parkNavigation', () => {
  it('enforces outer-edge, occupancy, and coverage rules when painting water', () => {
    const { nav } = makeNavHarness({ gridSize: 8 });
    expect(nav.isOuterEdgeTile(0, 3)).toBe(true);
    expect(nav.isOuterEdgeTile(7, 4)).toBe(true);
    expect(nav.isOuterEdgeTile(3, 3)).toBe(false);
    expect(nav.getMaxWaterTiles()).toBe(Math.floor(64 * WATER_MAX_COVERAGE_RATIO));

    expect(nav.canPaintWaterAt(0, 3).ok).toBe(false);
    expect(nav.canPaintWaterAt(1, 1).ok).toBe(false);
    expect(nav.canPaintWaterAt(4, 4).ok).toBe(true);
  });

  it('transitions liquid water tiles to frozen ice at the snow freeze threshold', () => {
    const { nav, setSnowCover } = makeNavHarness({
      tileMap: { '4,4': 'water' }
    });

    expect(nav.isWaterTile(4, 4)).toBe(true);
    expect(nav.isLiquidWaterTile(4, 4)).toBe(true);
    expect(nav.isFrozenWaterTile(4, 4)).toBe(false);

    setSnowCover(nav.WATER_FREEZE_THRESHOLD + 0.05);
    expect(nav.isWaterFrozen()).toBe(true);
    expect(nav.isLiquidWaterTile(4, 4)).toBe(false);
    expect(nav.isFrozenWaterTile(4, 4)).toBe(true);
  });

  it('pushes positions outside static doghouse obstacles and routes paths around obstacles', () => {
    const { nav } = makeNavHarness({
      placedDecorations: [{ type: 'hydrant', gx: 4, gy: 4 }]
    });

    const pushed = nav.pushOutsideAllObstacles(1.5, 1.5, 0.2);
    expect(nav.isPointBlockedByObstacle(pushed.gx, pushed.gy, 0.15)).toBe(false);

    const path = nav.findNavPath(2.5, 4.5, 6.5, 4.5);
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThan(0);
    const last = path![path!.length - 1];
    expect(Math.hypot(last.gx - 6.5, last.gy - 4.5)).toBeLessThan(0.5);
  });

  it('reacts dynamically when state is replaced (reset / prestige safety)', () => {
    const { nav, replaceState } = makeNavHarness({
      tileMap: { '4,4': 'water' }
    });
    expect(nav.getWaterTileCount()).toBe(1);

    replaceState({
      hasDuck: false,
      hasFrisbee: false,
      hasTennisBall: false,
      placedDecorations: [],
      tileMap: {}
    });
    expect(nav.getWaterTileCount()).toBe(0);
  });

  it('predicts static obstacles well ahead and curves smoothly around them', () => {
    const { nav } = makeNavHarness({
      placedDecorations: [{ type: 'fountain', gx: 4, gy: 4 }]
    });

    // Dog at (3.2, 4.55) heading east (+X) directly toward fountain centered at (4.5, 4.5)
    const steer = nav.getPredictiveObstacleSteer(3.2, 4.55, 1, 0, 1.2, 0);
    expect(steer.side).not.toBe(0);
    expect(Math.abs(steer.y)).toBeGreaterThan(0.2);

    // Heading away from the fountain should produce zero obstacle avoidance
    const away = nav.getPredictiveObstacleSteer(3.2, 4.55, -1, 0, 1.2, 0);
    expect(away.side).toBe(0);
    expect(away.x).toBe(0);
    expect(away.y).toBe(0);
  });

  it('routes A* paths around stationary dogs blocking a direct line', () => {
    const { nav } = makeNavHarness();
    const path = nav.findNavPath(2.5, 4.5, 6.5, 4.5, {
      avoidDogs: [{ gx: 4.5, gy: 4.5, r: 0.58 }]
    });
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThan(1);
    // At least one intermediate waypoint curves off the y=4.5 center line around the sleeping dog
    expect(path!.some(wp => Math.abs(wp.gy - 4.5) > 0.25)).toBe(true);
  });

  it('tracks dynamic obstacle bounds when Starter Doghouse or Grand Doghouse Manor is moved', () => {
    const { nav, replaceState } = makeNavHarness();
    // Default starter doghouse at (1, 1)
    expect(nav.isInsideDoghouseObstacle(1.5, 1.5)).toBe(true);
    expect(nav.isInsideDoghouseObstacle(5.5, 4.5)).toBe(false);

    // Move Starter Doghouse to (5, 4)
    replaceState({
      hasDuck: false,
      hasFrisbee: false,
      hasTennisBall: false,
      placedDecorations: [],
      tileMap: {},
      doghousePos: { gx: 5, gy: 4 }
    });
    expect(nav.isInsideDoghouseObstacle(1.5, 1.5)).toBe(false);
    expect(nav.isInsideDoghouseObstacle(5.5, 4.5)).toBe(true);

    // Upgrade & move Grand Doghouse Manor to (3, 3) occupying 2x2 (3..5, 3..5)
    const manorHarness = makeNavHarness({
      hasGrandDoghouse: true,
      placedDecorations: [{ type: 'doghouseManor', gx: 3, gy: 3 }]
    });
    expect(manorHarness.nav.isInsideDoghouseObstacle(1.0, 1.0)).toBe(false);
    expect(manorHarness.nav.isInsideDoghouseObstacle(3.5, 3.5)).toBe(true);
    expect(manorHarness.nav.isInsideDoghouseObstacle(4.6, 4.6)).toBe(true);
  });

  it('treats Cedar Planks over water as walkable bridges while blocking water under stone paths', () => {
    const { nav } = makeNavHarness({
      tileMap: { '4,4': 'water', '4,5': 'water' },
      placedDecorations: [
        { type: 'steppingPath', gx: 4, gy: 4, color: 'cedar' },
        { type: 'steppingPath', gx: 3, gy: 4, color: 'cedar' },
        { type: 'steppingPath', gx: 5, gy: 4, color: 'flagstone' }
      ]
    });

    // Bridged water tile (4,4) acts as walkable dry deck; open water tile (4,5) stays swimming water
    expect(nav.isWaterTile(4.5, 4.5)).toBe(false);
    expect(nav.isLiquidWaterTile(4.5, 4.5)).toBe(false);
    expect(nav.isWaterTile(4.5, 5.5)).toBe(true);
    // Underlying water tile still counts toward total pond water count
    expect(nav.getWaterTileCount()).toBe(2);

    // Painting water under Cedar Planks at (3,4) is allowed, but blocked under Flagstone at (5,4)
    expect(nav.canPaintWaterAt(3, 4).ok).toBe(true);
    expect(nav.canPaintWaterAt(5, 4).ok).toBe(false);
  });

  it('blocks dogs from walking or pathfinding through connected, standalone, and diagonal fences', () => {
    // Full horizontal fence wall across gy=4 from gx=0..7 with NO gate
    const fullWall: PlacedDecor[] = Array.from({ length: 8 }, (_, gx) => ({
      type: 'fence' as const,
      gx,
      gy: 4,
      rotation: 0
    }));
    const walled = makeNavHarness({ gridSize: 8, placedDecorations: fullWall });
    // Segment straight across fence midpoint AND seam between tiles must be blocked
    expect(walled.nav.segmentBlockedByObstacles(3.5, 3.5, 3.5, 5.5, 0.02)).toBe(true);
    expect(walled.nav.segmentBlockedByObstacles(4.0, 3.5, 4.0, 5.5, 0.02)).toBe(true);
    // No A* path can cross a sealed fence wall
    expect(walled.nav.findNavPath(3.5, 2.5, 3.5, 6.5)).toBeNull();

    // Open a 1-tile gate at gx=6 -> A* must route around through gx=6..7 without crossing gy=4 at gx<6
    const gatedWall = fullWall.filter(f => f.gx !== 6);
    const gated = makeNavHarness({ gridSize: 8, placedDecorations: gatedWall });
    const path = gated.nav.findNavPath(2.5, 2.5, 2.5, 6.5);
    expect(path).not.toBeNull();
    expect(path!.some(wp => wp.gx >= 5.9 && wp.gx <= 7.1)).toBe(true);
    // Verify no consecutive segment in the returned path crosses any fence barrier
    let prev = { gx: 2.5, gy: 2.5 };
    for (const wp of path!) {
      expect(gated.nav.segmentBlockedByObstacles(prev.gx, prev.gy, wp.gx, wp.gy, 0.01)).toBe(false);
      prev = wp;
    }

    // Standalone fence and 45°-diagonal fence also block walking straight across their rails
    const standalone = makeNavHarness({
      gridSize: 8,
      placedDecorations: [{ type: 'fence', gx: 4, gy: 4, rotation: 0 }]
    });
    expect(standalone.nav.segmentBlockedByObstacles(4.3, 3.8, 4.3, 5.2, 0.02)).toBe(true);
    expect(standalone.nav.segmentBlockedByObstacles(4.7, 3.8, 4.7, 5.2, 0.02)).toBe(true);

    const diagonal = makeNavHarness({
      gridSize: 8,
      placedDecorations: [
        { type: 'fence', gx: 3, gy: 3, rotation: 1 },
        { type: 'fence', gx: 4, gy: 4, rotation: 1 }
      ]
    });
    expect(diagonal.nav.segmentBlockedByObstacles(3.2, 4.8, 4.8, 3.2, 0.02)).toBe(true);
  });
});


