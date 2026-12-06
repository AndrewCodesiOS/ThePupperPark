import { BREED_BY_KEY } from '../breeds';
import { getFenceAnchorOffset, normalizeDecorRotation } from '../decorPalettes';
import {
  BASE_GRID_SIZE,
  DAY_SLEEP_COOLDOWN_MAX_SEC,
  DAY_SLEEP_COOLDOWN_MIN_SEC,
  DOGHOUSE_TILE,
  DecorType,
  GRAND_DOGHOUSE_ANCHOR,
  PlacedDecor,
  TileStyle,
  WATER_MAX_COVERAGE_RATIO,
  WorldTreat
} from '../state/gameState';
import {
  DogEntityLike,
  DrinkTarget,
  DuckSimState,
  FrisbeeSimState,
  ObstacleBounds,
  StaticObstacle,
  SwimTarget,
  TennisBallSimState
} from './simTypes';

export interface NavDynamicBlocker {
  gx: number;
  gy: number;
  r: number;
}

export interface NavPathOptions {
  avoidDogs?: readonly NavDynamicBlocker[];
}

export interface ParkNavigationStateView {
  readonly hasDuck: boolean;
  readonly hasFrisbee: boolean;
  readonly hasTennisBall: boolean;
  readonly placedDecorations: PlacedDecor[];
  readonly tileMap: Record<string, TileStyle>;
  readonly doghousePos?: { gx: number; gy: number };
}

export interface ParkNavigationDeps {
  getState: () => ParkNavigationStateView;
  getDogs: () => readonly DogEntityLike[];
  getGridSize: () => number;
  getScale: () => number;
  getSnowGroundCover: () => number;
  getWaterBowlPos: () => { gx: number; gy: number };
  hasGrandDoghousePlaced: () => boolean;
  getOccupiedTileMap: () => Map<string, string>;
  isDecorType: (key: string) => boolean;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  screenToGrid: (sx: number, sy: number) => { gx: number; gy: number };
  worldTreats: WorldTreat[];
  tennisBall: TennisBallSimState;
  frisbee: FrisbeeSimState;
  duck: DuckSimState;
}

export function createParkNavigation(deps: ParkNavigationDeps) {
  const {
    getGridSize,
    getScale,
    getWaterBowlPos,
    hasGrandDoghousePlaced,
    getOccupiedTileMap,
    gridToScreen,
    screenToGrid,
    worldTreats,
    tennisBall,
    frisbee,
    duck
  } = deps;

  function getAvailableSlide(excludeDog?: DogEntityLike): PlacedDecor | null {
    if (!Array.isArray(deps.getState().placedDecorations)) return null;
    const slides = deps.getState().placedDecorations.filter(d => d.type === 'slide');
    if (slides.length === 0) return null;
    for (const s of slides) {
      const busy = deps.getDogs().some(
        d => d !== excludeDog && d.slideTarget && d.slideTarget.gx === s.gx && d.slideTarget.gy === s.gy
      );
      if (!busy) return s;
    }
    return null;
  }


  function isNearSlideZone(gx: number, gy: number): boolean {
    if (!Array.isArray(deps.getState().placedDecorations)) return false;
    return deps.getState().placedDecorations.some(d => {
      if (d.type !== 'slide') return false;
      const rot = normalizeDecorRotation(d.rotation);
      const isDiag = rot % 2 === 1;
      const isVertical = rot % 4 === 2;
      const spanX = isDiag ? 2.45 : (isVertical ? 1.45 : 2.45);
      const spanY = isDiag ? 2.45 : (isVertical ? 2.45 : 1.45);
      return (
        gx >= d.gx - 0.35 &&
        gx <= d.gx + spanX &&
        gy >= d.gy - 0.35 &&
        gy <= d.gy + spanY
      );
    });
  }

  const TOY_CLEAR_MARGIN = 0.72;

  function isNearWaterBowl(gx: number, gy: number, minDist = 0.78): boolean {
    const bowlPos = getWaterBowlPos();
    return Math.hypot(gx - bowlPos.gx, gy - bowlPos.gy) < minDist;
  }

  function isNearParkToy(gx: number, gy: number, minDist = TOY_CLEAR_MARGIN): boolean {
    if (deps.getState().hasTennisBall) {
      if (
        Math.hypot(gx - tennisBall.gx, gy - tennisBall.gy) < minDist ||
        (tennisBall.isRolling && Math.hypot(gx - tennisBall.targetGx, gy - tennisBall.targetGy) < minDist)
      ) {
        return true;
      }
    }
    if (deps.getState().hasFrisbee) {
      if (
        Math.hypot(gx - frisbee.gx, gy - frisbee.gy) < minDist ||
        (frisbee.isMoving && Math.hypot(gx - frisbee.targetGx, gy - frisbee.targetGy) < minDist)
      ) {
        return true;
      }
    }
    if (deps.getState().hasDuck) {
      if (
        Math.hypot(gx - duck.gx, gy - duck.gy) < minDist ||
        (duck.isMoved && Math.hypot(gx - duck.targetGx, gy - duck.targetGy) < minDist)
      ) {
        return true;
      }
    }
    return false;
  }

  function pushToyClearOfRestingDogs(gx: number, gy: number): { gx: number; gy: number } {
    const gridSize = getGridSize();
    let tx = gx;
    let ty = gy;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < deps.getDogs().length; i++) {
        const d = deps.getDogs()[i];
        if (d.state !== 'SLEEP' && d.state !== 'SIT' && d.state !== 'LAY' && d.state !== 'DIG') continue;
        const minClear = getDogPersonalRadius(d.breed) + 0.36;
        const dx = tx - d.gx;
        const dy = ty - d.gy;
        const dist = Math.hypot(dx, dy);
        if (dist < minClear) {
          const ang = dist > 1e-4 ? Math.atan2(dy, dx) : (i * 1.7 + 0.4);
          const candGx = Math.max(0.55, Math.min(gridSize - 0.55, d.gx + Math.cos(ang) * (minClear + 0.08)));
          const candGy = Math.max(0.55, Math.min(gridSize - 0.55, d.gy + Math.sin(ang) * (minClear + 0.08)));
          const safe = pushOutsideAllObstacles(candGx, candGy, 0.1);
          tx = safe.gx;
          ty = safe.gy;
        }
      }
    }
    return { gx: tx, gy: ty };
  }



  const NAV_SUBDIV = 2;
  const NAV_CELL = 1 / NAV_SUBDIV;
  const NAV_AGENT_PAD = 0.08;
  const DOG_AVOID_RADIUS = 1.05;
  const DOG_MIN_SEPARATION = 0.62;
  const WATER_REST_MARGIN = 0.46;

  function getDogPersonalRadius(breed: string): number {
    const sizeClass = BREED_BY_KEY[breed]?.sizeClass || 'standard';
    if (sizeClass === 'toy') return 0.25;
    if (sizeClass === 'giant') return 0.37;
    return 0.31;
  }

  function isSpotCrowdedByDog(gx: number, gy: number, self: DogEntityLike, minDist = 0.56): boolean {
    for (let i = 0; i < deps.getDogs().length; i++) {
      const other = deps.getDogs()[i];
      if (other === self || other.state === 'SLIDE_CLIMB' || other.state === 'SLIDE_DOWN') continue;
      if (Math.hypot(other.gx - gx, other.gy - gy) < minDist) {
        return true;
      }
    }
    return false;
  }

  function getNavSize(): number {
    return getGridSize() * NAV_SUBDIV;
  }

  let navCacheVersion = 0;
  let navCacheBuiltForVersion = -1;
  let cachedStaticObstacles: StaticObstacle[] = [];
  let cachedNavBlocked: Uint8Array = new Uint8Array(BASE_GRID_SIZE * NAV_SUBDIV * BASE_GRID_SIZE * NAV_SUBDIV);
  let cachedNavNearObs: Uint8Array = new Uint8Array(BASE_GRID_SIZE * NAV_SUBDIV * BASE_GRID_SIZE * NAV_SUBDIV);

  function invalidateNavCache(): void {
    navCacheVersion += 1;
  }

  function getDoghouseBlockedBounds(): ObstacleBounds {
    const st = deps.getState();
    const placedManor = Array.isArray(st.placedDecorations)
      ? st.placedDecorations.find(d => d && d.type === 'doghouseManor')
      : undefined;
    if (placedManor) {
      const mx = Number.isInteger(placedManor.gx) ? placedManor.gx : GRAND_DOGHOUSE_ANCHOR.gx;
      const my = Number.isInteger(placedManor.gy) ? placedManor.gy : GRAND_DOGHOUSE_ANCHOR.gy;
      return {
        minGx: mx === 0 ? 0.0 : mx - 0.04,
        maxGx: mx + 2.04,
        minGy: my === 0 ? 0.0 : my - 0.04,
        maxGy: my + 2.04
      };
    }
    const dh = st.doghousePos && Number.isInteger(st.doghousePos.gx) && Number.isInteger(st.doghousePos.gy)
      ? st.doghousePos
      : DOGHOUSE_TILE;
    return {
      minGx: dh.gx === 0 ? 0.0 : dh.gx - 0.04,
      maxGx: dh.gx + 1.04,
      minGy: dh.gy === 0 ? 0.0 : dh.gy - 0.04,
      maxGy: dh.gy + 1.04
    };
  }

  function isInsideDoghouseObstacle(gx: number, gy: number): boolean {
    const b = getDoghouseBlockedBounds();
    return gx > b.minGx && gx < b.maxGx && gy > b.minGy && gy < b.maxGy;
  }

  function pushOutsideDoghouseObstacle(gx: number, gy: number): { gx: number; gy: number } {
    const gridSize = getGridSize();
    const clampedGx = Math.max(0.32, Math.min(gridSize - 0.32, gx));
    const clampedGy = Math.max(0.32, Math.min(gridSize - 0.32, gy));
    const b = getDoghouseBlockedBounds();
    if (!(clampedGx > b.minGx && clampedGx < b.maxGx && clampedGy > b.minGy && clampedGy < b.maxGy)) {
      return { gx: clampedGx, gy: clampedGy };
    }

    const candidates: Array<{ gx: number; gy: number; dist: number }> = [
      { gx: b.maxGx + 0.04, gy: clampedGy, dist: Math.abs(b.maxGx + 0.04 - clampedGx) },
      { gx: clampedGx, gy: b.maxGy + 0.04, dist: Math.abs(b.maxGy + 0.04 - clampedGy) }
    ];
    if (b.minGx >= 0.42) {
      candidates.push({ gx: b.minGx - 0.04, gy: clampedGy, dist: Math.abs(clampedGx - (b.minGx - 0.04)) });
    }
    if (b.minGy >= 0.42) {
      candidates.push({ gx: clampedGx, gy: b.minGy - 0.04, dist: Math.abs(clampedGy - (b.minGy - 0.04)) });
    }
    candidates.sort((a, c) => a.dist - c.dist);
    return {
      gx: Math.max(0.32, Math.min(gridSize - 0.32, candidates[0].gx)),
      gy: Math.max(0.32, Math.min(gridSize - 0.32, candidates[0].gy))
    };
  }

  function ensureNavCache(): void {
    if (navCacheBuiltForVersion === navCacheVersion) return;
    navCacheBuiltForVersion = navCacheVersion;

    const obstacles: StaticObstacle[] = [];
    const dh = getDoghouseBlockedBounds();
    obstacles.push({
      kind: 'box',
      key: 'doghouse',
      minGx: dh.minGx,
      maxGx: dh.maxGx,
      minGy: dh.minGy,
      maxGy: dh.maxGy
    });

    const bowlPos = getWaterBowlPos();
    obstacles.push({
      kind: 'circle',
      key: 'bowl',
      cx: bowlPos.gx,
      cy: bowlPos.gy,
      r: 0.15
    });

    if (Array.isArray(deps.getState().placedDecorations)) {
      const placedList = deps.getState().placedDecorations;
      const fenceTileSet = new Set<string>();
      for (let i = 0; i < placedList.length; i++) {
        const d = placedList[i];
        if (d && d.type === 'fence') {
          fenceTileSet.add(`${d.gx},${d.gy}`);
        }
      }
      placedList.forEach(dec => {
        if (dec.type === 'flowers' || dec.type === 'steppingPath' || dec.type === 'doghouseManor') return;
        if (dec.type === 'fountain') {
          obstacles.push({
            kind: 'circle',
            key: `fountain:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.42
          });
        } else if (dec.type === 'slide') {
          // Solid tower & chute body; leaves ladder entry and landing clear in all 8 rotations
          const rot = normalizeDecorRotation(dec.rotation);
          if (rot === 0) {
            obstacles.push({
              kind: 'box',
              key: `slide:${dec.gx},${dec.gy}`,
              minGx: dec.gx + 0.28,
              maxGx: dec.gx + 1.58,
              minGy: dec.gy + 0.18,
              maxGy: dec.gy + 0.82
            });
          } else if (rot === 2) {
            obstacles.push({
              kind: 'box',
              key: `slide:${dec.gx},${dec.gy}`,
              minGx: dec.gx + 0.18,
              maxGx: dec.gx + 0.82,
              minGy: dec.gy + 0.28,
              maxGy: dec.gy + 1.58
            });
          } else if (rot === 4) {
            obstacles.push({
              kind: 'box',
              key: `slide:${dec.gx},${dec.gy}`,
              minGx: dec.gx + 0.42,
              maxGx: dec.gx + 1.72,
              minGy: dec.gy + 0.18,
              maxGy: dec.gy + 0.82
            });
          } else if (rot === 6) {
            obstacles.push({
              kind: 'box',
              key: `slide:${dec.gx},${dec.gy}`,
              minGx: dec.gx + 0.18,
              maxGx: dec.gx + 0.82,
              minGy: dec.gy + 0.42,
              maxGy: dec.gy + 1.72
            });
          } else {
            // Diagonal 45° slide centered in 2x2 footprint: central core leaves diagonal ladder & landing open
            obstacles.push({
              kind: 'circle',
              key: `slide:${dec.gx},${dec.gy}`,
              cx: dec.gx + 1.0,
              cy: dec.gy + 1.0,
              r: 0.52
            });
          }
        } else if (dec.type === 'tree' || dec.type === 'pineTree') {
          obstacles.push({
            kind: 'circle',
            key: `${dec.type}:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.36
          });
        } else if (dec.type === 'hydrant' || dec.type === 'goldenHydrant') {
          obstacles.push({
            kind: 'circle',
            key: `${dec.type}:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.30
          });
        } else if (dec.type === 'lamp') {
          obstacles.push({
            kind: 'circle',
            key: `lamp:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.28
          });
        } else if (dec.type === 'campfire') {
          obstacles.push({
            kind: 'circle',
            key: `campfire:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.36
          });
        } else if (dec.type === 'windmill') {
          obstacles.push({
            kind: 'circle',
            key: `windmill:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.38
          });
        } else if (dec.type === 'gazebo') {
          // Grand 2x2 octagonal cedar gazebo footprint spanning all 4 tiles with visual body clearance
          obstacles.push({
            kind: 'box',
            key: `gazebo:${dec.gx},${dec.gy}`,
            minGx: dec.gx - 0.04,
            maxGx: dec.gx + 2.04,
            minGy: dec.gy - 0.04,
            maxGy: dec.gy + 2.04
          });
        } else if (dec.type === 'mushrooms') {
          obstacles.push({
            kind: 'circle',
            key: `customMushroom:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.30
          });
        } else if (dec.type === 'parkSign') {
          obstacles.push({
            kind: 'circle',
            key: `parkSign:${dec.gx},${dec.gy}`,
            cx: dec.gx + 0.5,
            cy: dec.gy + 0.5,
            r: 0.30
          });
        } else if (dec.type === 'fence') {
          const gx = dec.gx;
          const gy = dec.gy;
          const gridSize = getGridSize();
          const rot = normalizeDecorRotation(dec.rotation);
          const isDiagonal = rot % 2 === 1;
          const fOff = getFenceAnchorOffset(gx, gy, gridSize, rot);
          const ax = gx + 0.5 + fOff.u;
          const ay = gy + 0.5 + fOff.v;
          const nbN = fenceTileSet.has(`${gx},${gy - 1}`);
          const nbS = fenceTileSet.has(`${gx},${gy + 1}`);
          const nbE = fenceTileSet.has(`${gx + 1},${gy}`);
          const nbW = fenceTileSet.has(`${gx - 1},${gy}`);
          const halfT = 0.18;
          const standHalf = 0.44;
          if (isDiagonal) {
            const nbNW = fenceTileSet.has(`${gx - 1},${gy - 1}`);
            const nbNE = fenceTileSet.has(`${gx + 1},${gy - 1}`);
            const nbSW = fenceTileSet.has(`${gx - 1},${gy + 1}`);
            const nbSE = fenceTileSet.has(`${gx + 1},${gy + 1}`);
            const posU = rot === 1 ? nbSE : rot === 3 ? nbSW : rot === 5 ? nbNW : nbNE;
            const negU = rot === 1 ? nbNW : rot === 3 ? nbNE : rot === 5 ? nbSE : nbSW;
            const hasDiagNb = posU || negU;
            const dirX = rot === 1 || rot === 7 ? Math.SQRT1_2 : -Math.SQRT1_2;
            const dirY = rot === 1 || rot === 3 ? Math.SQRT1_2 : -Math.SQRT1_2;
            const uMin = hasDiagNb ? (negU ? -Math.SQRT1_2 - 0.02 : 0) : -standHalf;
            const uMax = hasDiagNb ? (posU ? Math.SQRT1_2 + 0.02 : 0) : standHalf;
            const span = Math.max(0, uMax - uMin);
            const steps = Math.max(2, Math.ceil(span / 0.16));
            for (let s = 0; s <= steps; s++) {
              const u = uMin + (span * s) / steps;
              obstacles.push({
                kind: 'circle',
                key: `fence:${gx},${gy}:d${s}`,
                cx: ax + dirX * u,
                cy: ay + dirY * u,
                r: halfT
              });
            }
          } else {
            const onWestEdge = gx === 0;
            const onEastEdge = gx === gridSize - 1;
            const onNorthEdge = gy === 0;
            const onSouthEdge = gy === gridSize - 1;
            const onVerticalOnlyEdge = (onWestEdge || onEastEdge) && !onNorthEdge && !onSouthEdge;
            const standAlongX = onVerticalOnlyEdge ? rot % 4 === 2 : rot % 4 === 0;
            const hasAnyNb = nbN || nbS || nbE || nbW;
            const connectW = hasAnyNb ? nbW : standAlongX;
            const connectE = hasAnyNb ? nbE : standAlongX;
            const connectN = hasAnyNb ? nbN : !standAlongX;
            const connectS = hasAnyNb ? nbS : !standAlongX;
            if (connectW || connectE) {
              const minGx = connectW ? (hasAnyNb ? gx - 0.02 : ax - standHalf) : ax - halfT;
              const maxGx = connectE ? (hasAnyNb ? gx + 1.02 : ax + standHalf) : ax + halfT;
              obstacles.push({
                kind: 'box',
                key: `fence:${gx},${gy}:h`,
                minGx,
                maxGx,
                minGy: ay - halfT,
                maxGy: ay + halfT
              });
            }
            if (connectN || connectS) {
              const minGy = connectN ? (hasAnyNb ? gy - 0.02 : ay - standHalf) : ay - halfT;
              const maxGy = connectS ? (hasAnyNb ? gy + 1.02 : ay + standHalf) : ay + halfT;
              obstacles.push({
                kind: 'box',
                key: `fence:${gx},${gy}:v`,
                minGx: ax - halfT,
                maxGx: ax + halfT,
                minGy,
                maxGy
              });
            }
          }
        }
      });
    }

    cachedStaticObstacles = obstacles;

    const gridSize = getGridSize();
    const navSize = getNavSize();
    const blocked = new Uint8Array(navSize * navSize);
    const nearObs = new Uint8Array(navSize * navSize);
    const nearObsPad = NAV_AGENT_PAD + 0.24;
    for (let cy = 0; cy < navSize; cy++) {
      const wy = Math.max(0.32, Math.min(gridSize - 0.32, (cy + 0.5) * NAV_CELL));
      for (let cx = 0; cx < navSize; cx++) {
        const wx = Math.max(0.32, Math.min(gridSize - 0.32, (cx + 0.5) * NAV_CELL));
        let isBlocked = false;
        let isNear = false;
        for (let i = 0; i < obstacles.length; i++) {
          if (pointIntersectsObstacle(wx, wy, obstacles[i], NAV_AGENT_PAD)) {
            isBlocked = true;
            break;
          }
          if (!isNear && pointIntersectsObstacle(wx, wy, obstacles[i], nearObsPad)) {
            isNear = true;
          }
        }
        const cellIdx = cy * navSize + cx;
        blocked[cellIdx] = isBlocked ? 1 : 0;
        nearObs[cellIdx] = !isBlocked && isNear ? 1 : 0;
      }
    }
    cachedNavBlocked = blocked;
    cachedNavNearObs = nearObs;
  }

  function pointIntersectsObstacle(gx: number, gy: number, obs: StaticObstacle, pad = 0): boolean {
    if (obs.kind === 'box') {
      return (
        gx > obs.minGx - pad &&
        gx < obs.maxGx + pad &&
        gy > obs.minGy - pad &&
        gy < obs.maxGy + pad
      );
    }
    const r = obs.r + pad;
    const dx = gx - obs.cx;
    const dy = gy - obs.cy;
    return dx * dx + dy * dy < r * r;
  }

  function isPointBlockedByObstacle(gx: number, gy: number, pad = 0, ignoreKey?: string): boolean {
    ensureNavCache();
    for (let i = 0; i < cachedStaticObstacles.length; i++) {
      const obs = cachedStaticObstacles[i];
      if (ignoreKey && obs.key === ignoreKey) continue;
      if (pointIntersectsObstacle(gx, gy, obs, pad)) return true;
    }
    return false;
  }

  function pushOutsideAllObstacles(
    gx: number,
    gy: number,
    pad = 0.03,
    ignoreKey?: string
  ): { gx: number; gy: number } {
    ensureNavCache();
    const gridSize = getGridSize();
    let x = Math.max(0.32, Math.min(gridSize - 0.32, gx));
    let y = Math.max(0.32, Math.min(gridSize - 0.32, gy));

    for (let iter = 0; iter < 5; iter++) {
      let moved = false;
      for (let i = 0; i < cachedStaticObstacles.length; i++) {
        const obs = cachedStaticObstacles[i];
        if (ignoreKey && obs.key === ignoreKey) continue;
        if (!pointIntersectsObstacle(x, y, obs, pad)) continue;

        moved = true;
        if (obs.kind === 'box') {
          const minX = obs.minGx - pad;
          const maxX = obs.maxGx + pad;
          const minY = obs.minGy - pad;
          const maxY = obs.maxGy + pad;
          const options: Array<{ x: number; y: number; dist: number }> = [
            { x: maxX + 0.03, y, dist: Math.abs(maxX + 0.03 - x) },
            { x, y: maxY + 0.03, dist: Math.abs(maxY + 0.03 - y) }
          ];
          if (minX >= 0.36) options.push({ x: minX - 0.03, y, dist: Math.abs(x - (minX - 0.03)) });
          if (minY >= 0.36) options.push({ x, y: minY - 0.03, dist: Math.abs(y - (minY - 0.03)) });
          options.sort((a, b) => a.dist - b.dist);
          x = options[0].x;
          y = options[0].y;
        } else {
          const dx = x - obs.cx;
          const dy = y - obs.cy;
          const d = Math.hypot(dx, dy);
          const targetR = obs.r + pad + 0.03;
          if (d < 1e-4) {
            x = obs.cx + targetR;
          } else {
            x = obs.cx + (dx / d) * targetR;
            y = obs.cy + (dy / d) * targetR;
          }
        }
        x = Math.max(0.32, Math.min(gridSize - 0.32, x));
        y = Math.max(0.32, Math.min(gridSize - 0.32, y));
      }
      if (!moved) break;
    }

    // If corner-trapped between obstacles, snap cleanly to the nearest walkable nav sub-cell
    if (isPointBlockedByObstacle(x, y, 0.01, ignoreKey)) {
      const cell = findNearestWalkableCell(x, y);
      if (cell) {
        return navCellToWorld(cell.cx, cell.cy);
      }
    }

    return { gx: x, gy: y };
  }

  function segmentIntersectsBox(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    b: ObstacleBounds
  ): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    let tMin = 0;
    let tMax = 1;

    if (Math.abs(dx) < 1e-6) {
      if (x0 <= b.minGx || x0 >= b.maxGx) return false;
    } else {
      const invD = 1 / dx;
      let t1 = (b.minGx - x0) * invD;
      let t2 = (b.maxGx - x0) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin >= tMax) return false;
    }

    if (Math.abs(dy) < 1e-6) {
      if (y0 <= b.minGy || y0 >= b.maxGy) return false;
    } else {
      const invD = 1 / dy;
      let t1 = (b.minGy - y0) * invD;
      let t2 = (b.maxGy - y0) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin >= tMax) return false;
    }

    return tMax > 0.001 && tMin < 0.999;
  }

  function segmentIntersectsCircle(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    cx: number,
    cy: number,
    r: number
  ): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-8) {
      t = Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / lenSq));
    }
    const nearX = x0 + t * dx;
    const nearY = y0 + t * dy;
    const ox = nearX - cx;
    const oy = nearY - cy;
    return ox * ox + oy * oy < r * r;
  }

  function segmentBlockedByObstacles(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    pad = 0.04,
    ignoreKey?: string
  ): boolean {
    ensureNavCache();
    for (let i = 0; i < cachedStaticObstacles.length; i++) {
      const obs = cachedStaticObstacles[i];
      if (ignoreKey && obs.key === ignoreKey) continue;
      if (obs.kind === 'box') {
        if (segmentIntersectsBox(x0, y0, x1, y1, {
          minGx: obs.minGx - pad,
          maxGx: obs.maxGx + pad,
          minGy: obs.minGy - pad,
          maxGy: obs.maxGy + pad
        })) {
          return true;
        }
      } else if (segmentIntersectsCircle(x0, y0, x1, y1, obs.cx, obs.cy, obs.r + pad)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Look well ahead along a dog's desired heading and compute an early smooth tangential
   * steering vector around static park objects before the dog ever clips an obstacle edge.
   */
  function getPredictiveObstacleSteer(
    gx: number,
    gy: number,
    dirX: number,
    dirY: number,
    lookAheadDist = 1.15,
    preferredSide = 0,
    ignoreKey?: string,
    avoidWater = false
  ): { x: number; y: number; side: number; blockedAhead: boolean } {
    ensureNavCache();
    const dirLen = Math.hypot(dirX, dirY);
    if (dirLen < 1e-4 || lookAheadDist <= 0.05) {
      return { x: 0, y: 0, side: 0, blockedAhead: false };
    }
    const ux = dirX / dirLen;
    const uy = dirY / dirLen;
    const endX = gx + ux * lookAheadDist;
    const endY = gy + uy * lookAheadDist;
    const obsPad = 0.16;
    const corridorPad = 0.22;

    let bestThreat: {
      surfDist: number;
      latDist: number;
      effR: number;
      centerX: number;
      centerY: number;
      outX: number;
      outY: number;
    } | null = null;

    for (let i = 0; i < cachedStaticObstacles.length; i++) {
      const obs = cachedStaticObstacles[i];
      if (ignoreKey && obs.key === ignoreKey) continue;

      if (obs.kind === 'circle') {
        const effR = obs.r + obsPad;
        const ox = obs.cx - gx;
        const oy = obs.cy - gy;
        const proj = ox * ux + oy * uy;
        if (proj < -effR * 0.35 || proj > lookAheadDist + effR) continue;

        const t = Math.max(0, Math.min(lookAheadDist, proj));
        const px = obs.cx - (gx + ux * t);
        const py = obs.cy - (gy + uy * t);
        const latDist = Math.hypot(px, py);
        if (latDist >= effR + corridorPad) continue;

        const centerDist = Math.hypot(ox, oy);
        const surfDist = Math.max(0, centerDist - effR);
        if (!bestThreat || surfDist < bestThreat.surfDist) {
          const outX = centerDist > 1e-4 ? -ox / centerDist : -uy;
          const outY = centerDist > 1e-4 ? -oy / centerDist : ux;
          bestThreat = {
            surfDist,
            latDist,
            effR,
            centerX: obs.cx,
            centerY: obs.cy,
            outX,
            outY
          };
        }
      } else {
        const minX = obs.minGx - obsPad;
        const maxX = obs.maxGx + obsPad;
        const minY = obs.minGy - obsPad;
        const maxY = obs.maxGy + obsPad;
        const centerX = (obs.minGx + obs.maxGx) * 0.5;
        const centerY = (obs.minGy + obs.maxGy) * 0.5;
        const halfDiag = Math.hypot(obs.maxGx - obs.minGx, obs.maxGy - obs.minGy) * 0.5 + obsPad;

        const ox = centerX - gx;
        const oy = centerY - gy;
        const proj = ox * ux + oy * uy;
        if (proj < -halfDiag || proj > lookAheadDist + halfDiag) continue;

        const hitsCorridor = segmentIntersectsBox(gx, gy, endX, endY, {
          minGx: minX - corridorPad,
          maxGx: maxX + corridorPad,
          minGy: minY - corridorPad,
          maxGy: maxY + corridorPad
        });
        if (!hitsCorridor) continue;

        const clampX = Math.max(minX, Math.min(maxX, gx));
        const clampY = Math.max(minY, Math.min(maxY, gy));
        const dx = gx - clampX;
        const dy = gy - clampY;
        const surfDist = Math.hypot(dx, dy);

        // Estimate closest lateral gap along the lookahead ray to the expanded box
        let minRayGap = surfDist;
        for (let s = 1; s <= 4; s++) {
          const sx = gx + ux * (lookAheadDist * (s / 4));
          const sy = gy + uy * (lookAheadDist * (s / 4));
          const cx = Math.max(minX, Math.min(maxX, sx));
          const cy = Math.max(minY, Math.min(maxY, sy));
          const g = Math.hypot(sx - cx, sy - cy);
          if (g < minRayGap) minRayGap = g;
        }
        if (minRayGap >= corridorPad && surfDist >= corridorPad) continue;

        if (!bestThreat || surfDist < bestThreat.surfDist) {
          let outX: number;
          let outY: number;
          if (surfDist > 1e-4) {
            outX = dx / surfDist;
            outY = dy / surfDist;
          } else {
            const cDist = Math.hypot(ox, oy);
            outX = cDist > 1e-4 ? -ox / cDist : -uy;
            outY = cDist > 1e-4 ? -oy / cDist : ux;
          }
          bestThreat = {
            surfDist,
            latDist: minRayGap,
            effR: 0.12,
            centerX,
            centerY,
            outX,
            outY
          };
        }
      }
    }

    const blockedAhead = segmentBlockedByObstacles(
      gx,
      gy,
      gx + ux * Math.min(lookAheadDist, 0.85),
      gy + uy * Math.min(lookAheadDist, 0.85),
      0.04,
      ignoreKey
    );

    if (!bestThreat) {
      return { x: 0, y: 0, side: 0, blockedAhead };
    }

    const gridSize = getGridSize();
    const txR = -uy;
    const tyR = ux;
    const headingAngle = Math.atan2(uy, ux);
    const probeSideClear = (sideSign: number): boolean => {
      const ang = headingAngle + sideSign * 0.68;
      const px1 = gx + Math.cos(ang) * 0.38;
      const py1 = gy + Math.sin(ang) * 0.38;
      const px2 = gx + Math.cos(ang) * 0.68;
      const py2 = gy + Math.sin(ang) * 0.68;
      const margin = 0.34;
      if (px1 < margin || px1 > gridSize - margin || py1 < margin || py1 > gridSize - margin) return false;
      if (px2 < margin || px2 > gridSize - margin || py2 < margin || py2 > gridSize - margin) return false;
      if (isPointBlockedByObstacle(px1, py1, 0.04, ignoreKey) || isPointBlockedByObstacle(px2, py2, 0.05, ignoreKey)) {
        return false;
      }
      if (avoidWater && (isNearWaterTile(px1, py1, 0.14) || isNearWaterTile(px2, py2, 0.16))) {
        return false;
      }
      return true;
    };

    const rightClear = probeSideClear(1);
    const leftClear = probeSideClear(-1);
    const sideDotR = (bestThreat.centerX - gx) * txR + (bestThreat.centerY - gy) * tyR;
    let side = sideDotR > 0 ? -1 : 1;
    if (rightClear && !leftClear) {
      side = 1;
    } else if (leftClear && !rightClear) {
      side = -1;
    } else if (preferredSide !== 0 && Math.abs(sideDotR) < 0.24) {
      side = preferredSide;
    }

    const farFactor = Math.max(0, Math.min(1, 1 - bestThreat.surfDist / Math.max(0.3, lookAheadDist)));
    const latSpan = bestThreat.effR + corridorPad;
    const latFactor = Math.max(0, Math.min(1, 1 - bestThreat.latDist / Math.max(0.12, latSpan)));
    const tangentMag = (0.36 + 1.12 * farFactor * farFactor) * (0.38 + 0.62 * latFactor);
    const cushionMag = bestThreat.surfDist < 0.42
      ? ((0.42 - bestThreat.surfDist) / 0.42) * 0.92
      : 0;

    return {
      x: txR * side * tangentMag + bestThreat.outX * cushionMag,
      y: tyR * side * tangentMag + bestThreat.outY * cushionMag,
      side,
      blockedAhead
    };
  }

  function worldToNavCell(gx: number, gy: number): { cx: number; cy: number } {
    const navSize = getNavSize();
    return {
      cx: Math.max(0, Math.min(navSize - 1, Math.floor(gx * NAV_SUBDIV))),
      cy: Math.max(0, Math.min(navSize - 1, Math.floor(gy * NAV_SUBDIV)))
    };
  }

  function navCellToWorld(cx: number, cy: number): { gx: number; gy: number } {
    const gridSize = getGridSize();
    return {
      gx: Math.max(0.34, Math.min(gridSize - 0.34, (cx + 0.5) * NAV_CELL)),
      gy: Math.max(0.34, Math.min(gridSize - 0.34, (cy + 0.5) * NAV_CELL))
    };
  }

  function findNearestWalkableCell(gx: number, gy: number): { cx: number; cy: number } | null {
    ensureNavCache();
    const navSize = getNavSize();
    const base = worldToNavCell(gx, gy);
    if (cachedNavBlocked[base.cy * navSize + base.cx] === 0) {
      return base;
    }

    let bestCx = -1;
    let bestCy = -1;
    let bestDistSq = Infinity;
    for (let radius = 1; radius <= 5; radius++) {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
          const cx = base.cx + dx;
          const cy = base.cy + dy;
          if (cx < 0 || cx >= navSize || cy < 0 || cy >= navSize) continue;
          if (cachedNavBlocked[cy * navSize + cx] !== 0) continue;
          const wp = navCellToWorld(cx, cy);
          const distSq = (wp.gx - gx) * (wp.gx - gx) + (wp.gy - gy) * (wp.gy - gy);
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestCx = cx;
            bestCy = cy;
          }
        }
      }
      if (bestCx >= 0) return { cx: bestCx, cy: bestCy };
    }
    return null;
  }

  function isNearAnyWaterTile(gx: number, gy: number, pad = WATER_REST_MARGIN): boolean {
    const gridSize = getGridSize();
    const baseTx = Math.floor(gx);
    const baseTy = Math.floor(gy);
    const padSq = pad * pad;
    for (let tx = Math.max(0, baseTx - 1); tx <= Math.min(gridSize - 1, baseTx + 1); tx++) {
      for (let ty = Math.max(0, baseTy - 1); ty <= Math.min(gridSize - 1, baseTy + 1); ty++) {
        if (deps.getState().tileMap[`${tx},${ty}`] !== 'water' || hasCedarBridgeAt(tx, ty)) continue;
        const dx = gx < tx ? tx - gx : (gx > tx + 1 ? gx - (tx + 1) : 0);
        const dy = gy < ty ? ty - gy : (gy > ty + 1 ? gy - (ty + 1) : 0);
        if (dx * dx + dy * dy < padSq) {
          return true;
        }
      }
    }
    return false;
  }

  function isNearWaterTile(gx: number, gy: number, pad = 0.18): boolean {
    if (isWaterFrozen()) return false;
    return isNearAnyWaterTile(gx, gy, pad);
  }

  function getLiquidWaterShorePush(gx: number, gy: number, pad = 0.24): { x: number; y: number } {
    if (isWaterFrozen()) return { x: 0, y: 0 };
    const gridSize = getGridSize();
    const baseTx = Math.floor(gx);
    const baseTy = Math.floor(gy);
    let pushX = 0;
    let pushY = 0;
    for (let tx = Math.max(0, baseTx - 1); tx <= Math.min(gridSize - 1, baseTx + 1); tx++) {
      for (let ty = Math.max(0, baseTy - 1); ty <= Math.min(gridSize - 1, baseTy + 1); ty++) {
        if (deps.getState().tileMap[`${tx},${ty}`] !== 'water' || hasCedarBridgeAt(tx, ty)) continue;
        const clampedX = Math.max(tx, Math.min(tx + 1, gx));
        const clampedY = Math.max(ty, Math.min(ty + 1, gy));
        const dx = gx - clampedX;
        const dy = gy - clampedY;
        const dist = Math.hypot(dx, dy);
        if (dist > 1e-4 && dist < pad) {
          const weight = (pad - dist) / pad;
          pushX += (dx / dist) * weight;
          pushY += (dy / dist) * weight;
        }
      }
    }
    return { x: pushX, y: pushY };
  }

  function segmentCrossesWater(x0: number, y0: number, x1: number, y1: number, pad = 0): boolean {
    if (isWaterFrozen()) return false;
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(3, Math.ceil(dist * (pad > 0 ? 6 : 4)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      if (pad > 0 ? isNearWaterTile(sx, sy, pad) : isLiquidWaterTile(sx, sy)) {
        return true;
      }
    }
    return false;
  }

  function segmentCrossesAnyWater(x0: number, y0: number, x1: number, y1: number, pad = 0): boolean {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(3, Math.ceil(dist * (pad > 0 ? 6 : 4)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      if (pad > 0 ? isNearAnyWaterTile(sx, sy, pad) : isWaterTile(sx, sy)) {
        return true;
      }
    }
    return false;
  }

  function segmentBlockedByDynamicDogs(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    avoidDogs?: readonly NavDynamicBlocker[]
  ): boolean {
    if (!avoidDogs || avoidDogs.length === 0) return false;
    for (let i = 0; i < avoidDogs.length; i++) {
      const d = avoidDogs[i];
      // Do not block a leg if the start or goal endpoint itself sits right beside this dog
      if (Math.hypot(x0 - d.gx, y0 - d.gy) < d.r + 0.14 || Math.hypot(x1 - d.gx, y1 - d.gy) < d.r + 0.14) {
        continue;
      }
      if (segmentIntersectsCircle(x0, y0, x1, y1, d.gx, d.gy, d.r)) {
        return true;
      }
    }
    return false;
  }

  function findNavPath(
    startGx: number,
    startGy: number,
    goalGx: number,
    goalGy: number,
    options?: NavPathOptions
  ): Array<{ gx: number; gy: number }> | null {
    ensureNavCache();
    const avoidDogs = options?.avoidDogs;
    const waterFrozen = isWaterFrozen();
    const startOrGoalWater = isLiquidWaterTile(startGx, startGy) || isLiquidWaterTile(goalGx, goalGy);
    const startOrGoalAnyWater = isWaterTile(startGx, startGy) || isWaterTile(goalGx, goalGy);
    const waterMargin = 0.24;
    const losObstaclePad = 0.13;
    // Fast path: direct line-of-sight unobstructed with comfortable clearance around static objects & stationary dogs
    if (
      !segmentBlockedByObstacles(startGx, startGy, goalGx, goalGy, losObstaclePad) &&
      !segmentBlockedByDynamicDogs(startGx, startGy, goalGx, goalGy, avoidDogs) &&
      (waterFrozen
        ? (startOrGoalAnyWater || !segmentCrossesAnyWater(startGx, startGy, goalGx, goalGy, 0))
        : (startOrGoalWater || !segmentCrossesWater(startGx, startGy, goalGx, goalGy, waterMargin)))
    ) {
      return [{ gx: goalGx, gy: goalGy }];
    }

    const startCell = findNearestWalkableCell(startGx, startGy);
    const goalCell = findNearestWalkableCell(goalGx, goalGy);
    if (!startCell || !goalCell) return null;

    const navSize = getNavSize();
    const total = navSize * navSize;
    const startIdx = startCell.cy * navSize + startCell.cx;
    const goalIdx = goalCell.cy * navSize + goalCell.cx;

    if (startIdx === goalIdx) {
      return [{ gx: goalGx, gy: goalGy }];
    }

    const gScore = new Float32Array(total);
    const fScore = new Float32Array(total);
    const cameFrom = new Int16Array(total);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);
    gScore.fill(1e9);
    fScore.fill(1e9);
    cameFrom.fill(-1);

    const openList: number[] = [startIdx];
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(goalCell.cx - startCell.cx, goalCell.cy - startCell.cy);
    inOpen[startIdx] = 1;

    const dirs: ReadonlyArray<[number, number, number]> = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.41421356],
      [1, -1, 1.41421356],
      [-1, 1, 1.41421356],
      [-1, -1, 1.41421356]
    ];

    let found = false;
    while (openList.length > 0) {
      let bestPos = 0;
      let current = openList[0];
      let bestF = fScore[current];
      for (let i = 1; i < openList.length; i++) {
        const idx = openList[i];
        if (fScore[idx] < bestF) {
          bestF = fScore[idx];
          current = idx;
          bestPos = i;
        }
      }

      if (current === goalIdx) {
        found = true;
        break;
      }

      openList[bestPos] = openList[openList.length - 1];
      openList.pop();
      inOpen[current] = 0;
      closed[current] = 1;

      const cx = current % navSize;
      const cy = (current - cx) / navSize;
      const curWorld = navCellToWorld(cx, cy);

      for (let d = 0; d < dirs.length; d++) {
        const nx = cx + dirs[d][0];
        const ny = cy + dirs[d][1];
        if (nx < 0 || nx >= navSize || ny < 0 || ny >= navSize) continue;
        const nIdx = ny * navSize + nx;
        if (closed[nIdx] || cachedNavBlocked[nIdx]) continue;

        // Prevent diagonal corner cutting across solid obstacles
        const isDiag = dirs[d][0] !== 0 && dirs[d][1] !== 0;
        if (isDiag) {
          if (cachedNavBlocked[cy * navSize + nx] || cachedNavBlocked[ny * navSize + cx]) {
            continue;
          }
        }

        // Prevent stepping across thin solid barriers such as fences
        const nWorld = navCellToWorld(nx, ny);
        if (segmentBlockedByObstacles(curWorld.gx, curWorld.gy, nWorld.gx, nWorld.gy, 0.03)) {
          continue;
        }

        // Soft terrain cost: steer wide around ponds, static obstacles, and stationary dogs while keeping tight gaps passable
        let costMult = 1;
        if (isLiquidWaterTile(nWorld.gx, nWorld.gy)) {
          costMult = 12.0;
        } else if (isFrozenWaterTile(nWorld.gx, nWorld.gy)) {
          costMult = 1.65;
        } else if (!startOrGoalWater && !waterFrozen) {
          if (isDiag) {
            const o1 = navCellToWorld(nx, cy);
            const o2 = navCellToWorld(cx, ny);
            if (isLiquidWaterTile(o1.gx, o1.gy) || isLiquidWaterTile(o2.gx, o2.gy)) {
              costMult = 9.0;
            }
          }
          if (costMult === 1 && isNearWaterTile(nWorld.gx, nWorld.gy, waterMargin)) {
            costMult = 1.9;
          }
        }

        if (cachedNavNearObs[nIdx] && nIdx !== goalIdx) {
          costMult += 0.65;
        }

        if (avoidDogs && avoidDogs.length > 0 && nIdx !== goalIdx) {
          for (let b = 0; b < avoidDogs.length; b++) {
            const blocker = avoidDogs[b];
            const distToBlocker = Math.hypot(nWorld.gx - blocker.gx, nWorld.gy - blocker.gy);
            if (distToBlocker < blocker.r + 0.16) {
              costMult += 4.2;
              break;
            }
          }
        }

        const stepCost = dirs[d][2] * costMult;
        const tentativeG = gScore[current] + stepCost;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(goalCell.cx - nx, goalCell.cy - ny);
          if (!inOpen[nIdx]) {
            openList.push(nIdx);
            inOpen[nIdx] = 1;
          }
        }
      }
    }

    if (!found) return null;

    const rawWaypoints: Array<{ gx: number; gy: number }> = [];
    let cur = goalIdx;
    while (cur !== -1 && cur !== startIdx) {
      const cx = cur % navSize;
      const cy = (cur - cx) / navSize;
      rawWaypoints.push(navCellToWorld(cx, cy));
      cur = cameFrom[cur];
    }
    rawWaypoints.reverse();

    // Ensure final waypoint is the exact destination
    if (rawWaypoints.length === 0) {
      rawWaypoints.push({ gx: goalGx, gy: goalGy });
    } else {
      const last = rawWaypoints[rawWaypoints.length - 1];
      if (Math.hypot(last.gx - goalGx, last.gy - goalGy) > 0.04) {
        rawWaypoints.push({ gx: goalGx, gy: goalGy });
      }
    }

    // String-pulling / line-of-sight smoothing with generous obstacle & stationary-dog clearance
    const smoothed: Array<{ gx: number; gy: number }> = [];
    let anchorX = startGx;
    let anchorY = startGy;
    let i = 0;
    while (i < rawWaypoints.length) {
      let furthest = i;
      for (let j = rawWaypoints.length - 1; j > i; j--) {
        const wp = rawWaypoints[j];
        const clearWaterForPull = waterFrozen
          ? (isWaterTile(anchorX, anchorY) || isWaterTile(wp.gx, wp.gy) || !segmentCrossesAnyWater(anchorX, anchorY, wp.gx, wp.gy, 0))
          : (isLiquidWaterTile(anchorX, anchorY) || isLiquidWaterTile(wp.gx, wp.gy) || !segmentCrossesWater(anchorX, anchorY, wp.gx, wp.gy, waterMargin));
        if (
          !segmentBlockedByObstacles(anchorX, anchorY, wp.gx, wp.gy, losObstaclePad) &&
          !segmentBlockedByDynamicDogs(anchorX, anchorY, wp.gx, wp.gy, avoidDogs) &&
          clearWaterForPull
        ) {
          furthest = j;
          break;
        }
      }
      const nextWp = rawWaypoints[furthest];
      smoothed.push(nextWp);
      anchorX = nextWp.gx;
      anchorY = nextWp.gy;
      i = furthest + 1;
    }

    return smoothed;
  }

  function getReachableOpenPositions(startGx: number, startGy: number): Array<{ gx: number; gy: number }> {
    ensureNavCache();
    const startCell = findNearestWalkableCell(startGx, startGy);
    if (!startCell) return [];

    const navSize = getNavSize();
    const visited = new Uint8Array(navSize * navSize);
    const startIdx = startCell.cy * navSize + startCell.cx;
    const queue: number[] = [startIdx];
    visited[startIdx] = 1;

    const positions: Array<{ gx: number; gy: number }> = [];
    let head = 0;
    const orthDirs: ReadonlyArray<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < queue.length) {
      const cur = queue[head++];
      const cx = cur % navSize;
      const cy = (cur - cx) / navSize;
      const curWorld = navCellToWorld(cx, cy);
      positions.push(curWorld);
      for (let d = 0; d < orthDirs.length; d++) {
        const nx = cx + orthDirs[d][0];
        const ny = cy + orthDirs[d][1];
        if (nx < 0 || nx >= navSize || ny < 0 || ny >= navSize) continue;
        const nIdx = ny * navSize + nx;
        if (visited[nIdx] || cachedNavBlocked[nIdx]) continue;
        const nWorld = navCellToWorld(nx, ny);
        if (segmentBlockedByObstacles(curWorld.gx, curWorld.gy, nWorld.gx, nWorld.gy, 0.03)) continue;
        visited[nIdx] = 1;
        queue.push(nIdx);
      }
    }
    return positions;
  }

  function nudgeEntitiesOutsideObstacles(): void {
    ensureNavCache();
    deps.getDogs().forEach(d => {
      if (d.state === 'SLIDE_CLIMB' || d.state === 'SLIDE_DOWN') return;
      if (isPointBlockedByObstacle(d.gx, d.gy, 0.02)) {
        const safe = pushOutsideAllObstacles(d.gx, d.gy, 0.08);
        d.gx = safe.gx;
        d.gy = safe.gy;
        if (d.state === 'SLEEP' || d.state === 'LAY' || d.state === 'SIT' || d.state === 'DRINK' || d.state === 'EAT') {
          if (d.state === 'SLEEP') {
            d.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * (DAY_SLEEP_COOLDOWN_MAX_SEC - DAY_SLEEP_COOLDOWN_MIN_SEC);
          }
          d.cancelDrink();
          d.cancelEat();
          d.isNightSleep = false;
          d.nightSleepUntilMs = 0;
          d.state = 'IDLE';
          d.timer = 0.5;
        }
      }
      if (isPointBlockedByObstacle(d.targetGx, d.targetGy, 0.02)) {
        const safeT = pushOutsideAllObstacles(d.targetGx, d.targetGy, 0.08);
        d.targetGx = safeT.gx;
        d.targetGy = safeT.gy;
      }
      d.clearNavPath();
    });

    worldTreats.forEach(t => {
      if (t.consumed) return;
      if (isPointBlockedByObstacle(t.gx, t.gy, 0.04)) {
        const safeT = pushOutsideAllObstacles(t.gx, t.gy, 0.08);
        t.gx = safeT.gx;
        t.gy = safeT.gy;
      }
    });

    [tennisBall, frisbee, duck].forEach(toy => {
      if (isPointBlockedByObstacle(toy.gx, toy.gy, 0.04)) {
        const safe = pushOutsideAllObstacles(toy.gx, toy.gy, 0.1);
        toy.gx = safe.gx;
        toy.gy = safe.gy;
      }
      if (isPointBlockedByObstacle(toy.targetGx, toy.targetGy, 0.04)) {
        const safeT = pushOutsideAllObstacles(toy.targetGx, toy.targetGy, 0.1);
        toy.targetGx = safeT.gx;
        toy.targetGy = safeT.gy;
      }
    });
  }

  const BOWL_DRINK_DY_PX = -3.6;

  function getBreedDrinkReachPx(breed: string): number {
    if (breed === 'borzoi') return 24.0;
    if (breed === 'irishWolfhound' || breed === 'wolfhound') return 23.0;
    if (breed === 'greatDane') return 22.4;
    if (breed === 'afghanHound' || breed === 'dachshund') return 21.8;
    if (breed === 'pomeranian') return 14.8;
    if (breed === 'frenchBulldog' || breed === 'pug') return 15.2;
    if (breed === 'chihuahua') return 15.8;
    if (breed === 'yorkie' || breed === 'shihTzu') return 16.4;
    if (breed === 'cockerSpaniel') return 16.8;
    if (breed === 'chowChow') return 17.2;
    if (breed === 'boxer' || breed === 'cattleDog') return 17.8;
    if (breed === 'akita' || breed === 'beagle' || breed === 'shiba' || breed === 'malinois') return 19.0;
    const sizeClass = BREED_BY_KEY[breed]?.sizeClass || 'standard';
    if (sizeClass === 'toy') return 16.0;
    if (sizeClass === 'giant') return 20.6;
    return 19.8;
  }

  /**
   * Calibrated horizontal distance (unscaled px) from dog origin to treat center so
   * the dipped muzzle reaches the near edge of the snack while keeping the treat clearly visible.
   */
  const EAT_TREAT_DY_PX = -2.6;

  function getBreedTreatReachPx(breed: string): number {
    if (breed === 'borzoi' || breed === 'irishWolfhound' || breed === 'wolfhound' || breed === 'greatDane') {
      return 32.0;
    }
    if (
      breed === 'afghanHound' ||
      breed === 'shepherd' ||
      breed === 'malinois' ||
      breed === 'doberman' ||
      breed === 'collie' ||
      breed === 'poodle' ||
      breed === 'bassetHound' ||
      breed === 'redboneCoonhound'
    ) {
      return 29.0;
    }
    if (breed === 'chowChow' || breed === 'samoyed' || breed === 'akita' || breed === 'rottweiler') {
      return 28.0;
    }
    if (breed === 'chihuahua' || breed === 'pug' || breed === 'frenchBulldog') {
      return 22.5;
    }
    const sizeClass = BREED_BY_KEY[breed]?.sizeClass || 'standard';
    if (sizeClass === 'toy') return 24.0;
    if (sizeClass === 'giant') return 30.5;
    return 27.0;
  }

  function getSideDrinkSpot(
    waterGx: number,
    waterGy: number,
    sideOffsetPx: number,
    dyPx: number,
    dogGx: number,
    dogGy: number,
    ignoreObstacleKey?: string
  ): { gx: number; gy: number } {
    const waterScreen = gridToScreen(waterGx, waterGy);
    const s = getScale();
    const rawOptions = [
      screenToGrid(waterScreen.x + sideOffsetPx * s, waterScreen.y + dyPx * s),
      screenToGrid(waterScreen.x - sideOffsetPx * s, waterScreen.y + dyPx * s),
      screenToGrid(waterScreen.x + sideOffsetPx * s, waterScreen.y + (dyPx - 3.5) * s),
      screenToGrid(waterScreen.x - sideOffsetPx * s, waterScreen.y + (dyPx - 3.5) * s),
      screenToGrid(waterScreen.x + sideOffsetPx * s, waterScreen.y + (dyPx + 3.5) * s),
      screenToGrid(waterScreen.x - sideOffsetPx * s, waterScreen.y + (dyPx + 3.5) * s)
    ];

    const gridSize = getGridSize();
    const scored = rawOptions.map(raw => {
      const clampedGx = Math.max(0.35, Math.min(gridSize - 0.35, raw.gx));
      const clampedGy = Math.max(0.35, Math.min(gridSize - 0.35, raw.gy));
      const blocked = isPointBlockedByObstacle(clampedGx, clampedGy, 0.02, ignoreObstacleKey);
      const safe = blocked ? pushOutsideAllObstacles(clampedGx, clampedGy, 0.05) : { gx: clampedGx, gy: clampedGy };
      const finalGx = Math.max(0.35, Math.min(gridSize - 0.35, safe.gx));
      const finalGy = Math.max(0.35, Math.min(gridSize - 0.35, safe.gy));
      const finalScreen = gridToScreen(finalGx, finalGy);
      const horizSep = Math.abs(finalScreen.x - waterScreen.x) / Math.max(0.01, s);
      const vertErr = Math.abs((finalScreen.y - waterScreen.y) / Math.max(0.01, s) - dyPx);
      const horizErr = Math.abs(horizSep - sideOffsetPx);
      const distFromDog = Math.hypot(finalGx - dogGx, finalGy - dogGy);
      // Strictly keep the dog directly beside the water (penalize vertical drift heavily so it never stands in front)
      const penalty =
        (blocked ? 50 : 0) +
        vertErr * 2.8 +
        horizErr * 1.4 +
        Math.max(0, sideOffsetPx * 0.78 - horizSep) * 2.0;
      return { gx: finalGx, gy: finalGy, score: penalty + distFromDog * 0.12 };
    });

    scored.sort((a, b) => a.score - b.score);
    return { gx: scored[0].gx, gy: scored[0].gy };
  }

  function getAvailableWaterSource(dog: DogEntityLike): DrinkTarget | null {
    const candidates: DrinkTarget[] = [];
    const bowlPos = getWaterBowlPos();
    const reachPx = getBreedDrinkReachPx(dog.breed);

    const bowlBusy = deps.getDogs().some(d => d !== dog && d.drinkTarget?.key === 'bowl');
    if (!bowlBusy) {
      // Stand directly beside the bowl so torso clears the rim and nose/tongue dip cleanly into the water
      const sideSpot = getSideDrinkSpot(bowlPos.gx, bowlPos.gy, reachPx, BOWL_DRINK_DY_PX, dog.gx, dog.gy, 'bowl');
      if (findNavPath(dog.gx, dog.gy, sideSpot.gx, sideSpot.gy) !== null) {
        candidates.push({
          kind: 'bowl',
          key: 'bowl',
          waterGx: bowlPos.gx,
          waterGy: bowlPos.gy,
          standGx: sideSpot.gx,
          standGy: sideSpot.gy
        });
      }
    }

    const fountainCandidates: DrinkTarget[] = [];
    if (Array.isArray(deps.getState().placedDecorations)) {
      for (const dec of deps.getState().placedDecorations) {
        if (dec.type !== 'fountain') continue;
        const key = `fountain:${dec.gx},${dec.gy}`;
        const busy = deps.getDogs().some(d => d !== dog && d.drinkTarget?.key === key);
        if (busy) continue;

        const centerGx = dec.gx + 0.5;
        const centerGy = dec.gy + 0.5;
        const safeStand = getSideDrinkSpot(centerGx, centerGy, reachPx + 11.0, 0.5, dog.gx, dog.gy);
        if (findNavPath(dog.gx, dog.gy, safeStand.gx, safeStand.gy) === null) continue;

        fountainCandidates.push({
          kind: 'fountain',
          key,
          gx: dec.gx,
          gy: dec.gy,
          waterGx: centerGx,
          waterGy: centerGy,
          standGx: safeStand.gx,
          standGy: safeStand.gy
        });
      }
    }

    // Once the player places fountains, pups happily favor drinking from them while still using the doghouse bowl
    if (fountainCandidates.length > 0 && (candidates.length === 0 || Math.random() < 0.68)) {
      return fountainCandidates[Math.floor(Math.random() * fountainCandidates.length)];
    }
    return candidates.length > 0 ? candidates[0] : null;
  }

  function getMaxWaterTiles(gridSize = getGridSize()): number {
    // 12 tiles on 7x7 starter park, 16 tiles on 8x8 expanded park (keeps ~75%+ of the island dry land)
    return Math.max(8, Math.floor(gridSize * gridSize * WATER_MAX_COVERAGE_RATIO));
  }

  function getWaterTileCount(): number {
    const gridSize = getGridSize();
    let count = 0;
    Object.entries(deps.getState().tileMap || {}).forEach(([key, style]) => {
      if (style !== 'water') return;
      const [gxStr, gyStr] = key.split(',');
      const tx = Number(gxStr);
      const ty = Number(gyStr);
      if (Number.isInteger(tx) && Number.isInteger(ty) && tx >= 0 && tx < gridSize && ty >= 0 && ty < gridSize) {
        count += 1;
      }
    });
    return count;
  }

  function isOuterEdgeTile(tx: number, ty: number, gridSize = getGridSize()): boolean {
    return tx <= 0 || ty <= 0 || tx >= gridSize - 1 || ty >= gridSize - 1;
  }

  function hasCedarBridgeAt(tx: number, ty: number): boolean {
    const placed = deps.getState().placedDecorations;
    if (!Array.isArray(placed) || placed.length === 0) return false;
    return placed.some(
      dec => dec.type === 'steppingPath' && dec.color === 'cedar' && dec.gx === tx && dec.gy === ty
    );
  }

  function getWaterBlockingItemLabel(tx: number, ty: number): string | null {
    const key = `${tx},${ty}`;
    const occupied = getOccupiedTileMap();
    const occ = occupied.get(key);
    if (occ) {
      // Cedar Planks bridge across water tiles cleanly!
      if (occ === 'steppingPath' && hasCedarBridgeAt(tx, ty)) {
        // Allowed: painting water underneath Cedar Planks turns them into a wooden bridge
      } else {
        if (occ === 'Doghouse' || occ === 'doghouseManor') return 'Doghouse';
        if (occ === 'Starter Tree') return 'Starter Tree';
        if (deps.isDecorType(occ)) return 'decor';
        return occ;
      }
    }
    const bowlPos = getWaterBowlPos();
    if (Math.floor(bowlPos.gx) === tx && Math.floor(bowlPos.gy) === ty) {
      return 'Water Bowl';
    }
    if (deps.getState().hasTennisBall && Math.floor(tennisBall.gx) === tx && Math.floor(tennisBall.gy) === ty) {
      return 'Tennis Ball';
    }
    if (deps.getState().hasFrisbee && Math.floor(frisbee.gx) === tx && Math.floor(frisbee.gy) === ty) {
      return 'Frisbee';
    }
    if (deps.getState().hasDuck && Math.floor(duck.gx) === tx && Math.floor(duck.gy) === ty) {
      return 'Squeaky Duck';
    }
    if (worldTreats.some(t => !t.consumed && Math.floor(t.gx) === tx && Math.floor(t.gy) === ty)) {
      return 'treat';
    }
    return null;
  }

  function canPaintWaterAt(tx: number, ty: number): { ok: true } | { ok: false; reason: string } {
    const gridSize = getGridSize();
    if (tx < 0 || tx >= gridSize || ty < 0 || ty >= gridSize) {
      return { ok: false, reason: 'Tap a tile inside your park!' };
    }
    if (isOuterEdgeTile(tx, ty, gridSize)) {
      return { ok: false, reason: 'Keep the outer shoreline dry so ponds stay inside the island' };
    }
    const blockingItem = getWaterBlockingItemLabel(tx, ty);
    if (blockingItem) {
      if (blockingItem === 'decor') {
        return { ok: false, reason: "Can't place water on a tile with decor" };
      }
      if (blockingItem === 'treat') {
        return { ok: false, reason: 'Wait for your pup to finish that treat first' };
      }
      return { ok: false, reason: `Can't place water under the ${blockingItem}` };
    }
    if (deps.getState().tileMap[`${tx},${ty}`] !== 'water') {
      const maxWater = getMaxWaterTiles(gridSize);
      if (getWaterTileCount() >= maxWater) {
        return { ok: false, reason: `Pond limit reached (${maxWater}/${maxWater}) — paint a water tile back to grass first` };
      }
    }
    return { ok: true };
  }

  const WATER_FREEZE_THRESHOLD = 0.42;

  function isWaterFrozen(): boolean {
    return deps.getSnowGroundCover() >= WATER_FREEZE_THRESHOLD;
  }

  function isWaterTile(gx: number, gy: number): boolean {
    const gridSize = getGridSize();
    const tx = Math.floor(gx);
    const ty = Math.floor(gy);
    if (tx < 0 || tx >= gridSize || ty < 0 || ty >= gridSize) return false;
    if (deps.getState().tileMap[`${tx},${ty}`] !== 'water') return false;
    return !hasCedarBridgeAt(tx, ty);
  }

  function isLiquidWaterTile(gx: number, gy: number): boolean {
    return !isWaterFrozen() && isWaterTile(gx, gy);
  }

  function isFrozenWaterTile(gx: number, gy: number): boolean {
    return isWaterFrozen() && isWaterTile(gx, gy);
  }

  function getOpenWaterTiles(): Array<{ gx: number; gy: number }> {
    const gridSize = getGridSize();
    const occupied = getOccupiedTileMap();
    const open: Array<{ gx: number; gy: number }> = [];
    Object.entries(deps.getState().tileMap || {}).forEach(([key, style]) => {
      if (style !== 'water') return;
      if (occupied.has(key)) return;
      const [gxStr, gyStr] = key.split(',');
      const tx = Number(gxStr);
      const ty = Number(gyStr);
      if (!Number.isInteger(tx) || !Number.isInteger(ty)) return;
      if (tx < 0 || tx >= gridSize || ty < 0 || ty >= gridSize) return;
      const cx = tx + 0.5;
      const cy = ty + 0.5;
      if (isPointBlockedByObstacle(cx, cy, 0.08) || isNearSlideZone(cx, cy)) return;
      open.push({ gx: tx, gy: ty });
    });
    return open;
  }


  function getAvailableSwimSpot(dog: DogEntityLike): SwimTarget | null {
    const openWater = getOpenWaterTiles();
    if (openWater.length === 0) return null;

    const freeTiles = openWater.filter(t =>
      !deps.getDogs().some(other => other !== dog && other.swimTarget?.tileGx === t.gx && other.swimTarget?.tileGy === t.gy)
    );
    const pool = freeTiles.length > 0 ? freeTiles : openWater;
    // Shuffle lightly by sampling up to 6 reachable tiles
    for (let i = 0; i < Math.min(6, pool.length); i++) {
      const idx = Math.floor(Math.random() * pool.length);
      const pick = pool[idx];
      const cx = pick.gx + 0.5;
      const cy = pick.gy + 0.5;
      if (findNavPath(dog.gx, dog.gy, cx, cy) !== null) {
        return { tileGx: pick.gx, tileGy: pick.gy, centerGx: cx, centerGy: cy };
      }
    }
    return null;
  }


  return {
    getAvailableSlide,
    isNearSlideZone,
    TOY_CLEAR_MARGIN,
    isNearWaterBowl,
    isNearParkToy,
    pushToyClearOfRestingDogs,
    NAV_SUBDIV,
    NAV_CELL,
    NAV_AGENT_PAD,
    DOG_AVOID_RADIUS,
    DOG_MIN_SEPARATION,
    WATER_REST_MARGIN,
    getDogPersonalRadius,
    isSpotCrowdedByDog,
    getNavSize,
    getNavCacheVersion: (): number => navCacheVersion,
    invalidateNavCache,
    getDoghouseBlockedBounds,
    isInsideDoghouseObstacle,
    pushOutsideDoghouseObstacle,
    ensureNavCache,
    getStaticObstacles: (): readonly StaticObstacle[] => {
      ensureNavCache();
      return cachedStaticObstacles;
    },
    pointIntersectsObstacle,
    isPointBlockedByObstacle,
    pushOutsideAllObstacles,
    segmentIntersectsBox,
    segmentIntersectsCircle,
    segmentBlockedByObstacles,
    getPredictiveObstacleSteer,
    worldToNavCell,
    navCellToWorld,
    findNearestWalkableCell,
    isNearAnyWaterTile,
    isNearWaterTile,
    getLiquidWaterShorePush,
    segmentCrossesWater,
    segmentCrossesAnyWater,
    findNavPath,
    getReachableOpenPositions,
    nudgeEntitiesOutsideObstacles,
    BOWL_DRINK_DY_PX,
    getBreedDrinkReachPx,
    EAT_TREAT_DY_PX,
    getBreedTreatReachPx,
    getSideDrinkSpot,
    getAvailableWaterSource,
    getMaxWaterTiles,
    getWaterTileCount,
    isOuterEdgeTile,
    getWaterBlockingItemLabel,
    canPaintWaterAt,
    WATER_FREEZE_THRESHOLD,
    isWaterFrozen,
    isWaterTile,
    isLiquidWaterTile,
    isFrozenWaterTile,
    getOpenWaterTiles,
    getAvailableSwimSpot
  };
}

export type ParkNavigation = ReturnType<typeof createParkNavigation>;
