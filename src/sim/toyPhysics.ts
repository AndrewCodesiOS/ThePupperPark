import { PupperParkSfx } from '../audioEngine';
import { BASE_TOY_PLAY_XP, MAX_DOG_LEVEL, RosterEntry, getBreedTrait } from '../state/gameState';
import { ParkNavigation } from './parkNavigation';
import {
  DogEntityLike,
  DuckSimState,
  FloatingTextIcon,
  FrisbeeSimState,
  ParticleItem,
  TennisBallSimState
} from './simTypes';

export interface ToyPhysicsStateView {
  readonly hasTennisBall: boolean;
  readonly hasFrisbee: boolean;
  readonly hasDuck: boolean;
}

export interface ToyPhysicsDeps {
  nav: ParkNavigation;
  sfx: PupperParkSfx;
  tennisBall: TennisBallSimState;
  frisbee: FrisbeeSimState;
  duck: DuckSimState;
  particles: ParticleItem[];
  getState: () => ToyPhysicsStateView;
  getDogs: () => readonly DogEntityLike[];
  getGridSize: () => number;
  getScale: () => number;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  screenToGrid: (sx: number, sy: number) => { gx: number; gy: number };
  getGridVectorScreenX: (dgx: number, dgy: number) => number;
  getScreenPan: (screenX: number) => number;
  getGridPan: (gx: number, gy: number) => number;
  awardPlayMood: (baseAmount: number, traitBonus?: number) => void;
  getEffectiveBreedStats: (
    entry: RosterEntry | null | undefined,
    fallbackBreed?: string
  ) => { quickLearner: number };
  getActiveXpBoostMult: () => number;
  grantDogXp: (entry: RosterEntry, xpGain: number) => boolean;
  addFloatingText: (
    x: number,
    y: number,
    text: string,
    color?: string,
    align?: CanvasTextAlign,
    icon?: FloatingTextIcon
  ) => void;
  requestSave: () => void;
  updateUI: () => void;
}

export function createToyPhysicsController(deps: ToyPhysicsDeps) {
  const {
    nav,
    sfx,
    tennisBall,
    frisbee,
    duck,
    particles,
    getGridSize,
    getScale,
    gridToScreen,
    screenToGrid,
    getGridVectorScreenX,
    getScreenPan,
    getGridPan,
    awardPlayMood,
    getEffectiveBreedStats,
    getActiveXpBoostMult,
    grantDogXp,
    addFloatingText,
    requestSave,
    updateUI
  } = deps;

  const {
    ensureNavCache,
    findNavPath,
    isLiquidWaterTile,
    pushOutsideAllObstacles,
    pushToyClearOfRestingDogs
  } = nav;

  function stepToys(dt: number): void {
      const applyToyPlayBonuses = (walker: DogEntityLike): void => {
        const trait = getBreedTrait(walker.breed);
        awardPlayMood(0.4, trait.playMoodBonus || 0);
        if (trait.playXpMult && trait.playXpMult > 1) {
          const entry = walker.getRosterEntry();
          if (entry && entry.level < MAX_DOG_LEVEL) {
            const stats = getEffectiveBreedStats(entry, walker.breed);
            const xpGain = Math.max(4, Math.round(BASE_TOY_PLAY_XP * trait.playXpMult * stats.quickLearner * getActiveXpBoostMult()));
            const leveledUp = grantDogXp(entry, xpGain);
            const pos = gridToScreen(walker.gx, walker.gy);
            addFloatingText(pos.x, pos.y - 34 * getScale(), leveledUp ? 'Level Up!' : `Bounce! +${xpGain} XP`, '#ffeaa7');
            if (leveledUp) {
              sfx.levelUp(getScreenPan(pos.x));
            }
            requestSave();
            updateUI();
          }
        }
      };

      type ParkToyKind = 'ball' | 'frisbee' | 'duck';

      const pointToSegmentDist = (
        px: number,
        py: number,
        ax: number,
        ay: number,
        bx: number,
        by: number
      ): number => {
        const abx = bx - ax;
        const aby = by - ay;
        const abLenSq = abx * abx + aby * aby;
        if (abLenSq <= 1e-6) return Math.hypot(px - ax, py - ay);
        const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / abLenSq));
        return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
      };

      const pickForwardToySpot = (
        walker: DogEntityLike,
        curGx: number,
        curGy: number,
        minDist: number,
        maxDist: number
      ): { gx: number; gy: number } => {
        const gridSize = getGridSize();
        const dogScreen = gridToScreen(walker.gx, walker.gy);
        const faceSign = walker.facingRight ? 1 : -1;

        // Determine forward direction in grid space from walk approach vector, falling back to screen-facing vector
        let fwdGx = walker.moveDirGx;
        let fwdGy = walker.moveDirGy;
        const moveLen = Math.hypot(fwdGx, fwdGy);
        if (moveLen > 0.5) {
          fwdGx /= moveLen;
          fwdGy /= moveLen;
        } else {
          const aheadGrid = screenToGrid(dogScreen.x + faceSign * 42, dogScreen.y);
          const adx = aheadGrid.gx - walker.gx;
          const ady = aheadGrid.gy - walker.gy;
          const alen = Math.hypot(adx, ady) || 1;
          fwdGx = adx / alen;
          fwdGy = ady / alen;
        }

        // Ensure primary forward axis aligns with the dog's visual facing direction on screen
        const probeScreen = gridToScreen(curGx + fwdGx, curGy + fwdGy);
        if ((probeScreen.x - dogScreen.x) * faceSign < -4) {
          const aheadGrid = screenToGrid(dogScreen.x + faceSign * 42, dogScreen.y);
          const adx = aheadGrid.gx - walker.gx;
          const ady = aheadGrid.gy - walker.gy;
          const alen = Math.hypot(adx, ady) || 1;
          fwdGx = adx / alen;
          fwdGy = ady / alen;
        }

        const baseAngle = Math.atan2(fwdGy, fwdGx);
        // Try narrow natural forward cone first, only widening if blocked by park edge/obstacles
        const conePasses = [0.52, 0.92, 1.32];
        let bestSpot: { gx: number; gy: number } | null = null;
        let bestScore = -Infinity;

        for (let pass = 0; pass < conePasses.length; pass++) {
          const maxCone = conePasses[pass];
          for (let tries = 0; tries < 8; tries++) {
            const offsetAngle = (Math.random() * 2 - 1) * maxCone;
            const angle = baseAngle + offsetAngle;
            const dist = minDist + Math.random() * (maxDist - minDist);
            const rawGx = curGx + Math.cos(angle) * dist;
            const rawGy = curGy + Math.sin(angle) * dist;
            if (rawGx < 0.65 || rawGx > gridSize - 0.65 || rawGy < 0.65 || rawGy > gridSize - 0.65) {
              continue;
            }
            const cand = pushOutsideAllObstacles(rawGx, rawGy, 0.1);
            const actualDx = cand.gx - curGx;
            const actualDy = cand.gy - curGy;
            const actualDist = Math.hypot(actualDx, actualDy);
            if (actualDist < 0.72) continue;

            const forwardDot = (actualDx * fwdGx + actualDy * fwdGy) / actualDist;
            if (forwardDot <= 0.12) continue;

            const candScreen = gridToScreen(cand.gx, cand.gy);
            const screenForward = (candScreen.x - dogScreen.x) * faceSign;
            const waterPenalty = isLiquidWaterTile(cand.gx, cand.gy) ? -2.2 : 0;
            const score = forwardDot * 3.0 + (screenForward > 0 ? 1.8 : -1.5) + Math.min(actualDist, maxDist) * 0.4 + waterPenalty;
            if (score > bestScore) {
              bestScore = score;
              bestSpot = cand;
            }
          }
          if (bestSpot && bestScore > 2.4) break;
        }

        if (!bestSpot) {
          // Cornered against fence fallback: pick furthest valid spot maximizing forward alignment
          const fallbackSteps = 12;
          for (let i = 0; i < fallbackSteps; i++) {
            const angle = baseAngle + ((i / fallbackSteps) * Math.PI * 2 - Math.PI);
            const dist = minDist + 0.25;
            const cand = pushOutsideAllObstacles(
              Math.max(0.7, Math.min(gridSize - 0.7, curGx + Math.cos(angle) * dist)),
              Math.max(0.7, Math.min(gridSize - 0.7, curGy + Math.sin(angle) * dist)),
              0.1
            );
            const actualDx = cand.gx - curGx;
            const actualDy = cand.gy - curGy;
            const actualDist = Math.hypot(actualDx, actualDy);
            if (actualDist < 0.45) continue;
            const forwardDot = (actualDx * fwdGx + actualDy * fwdGy) / actualDist;
            const waterPenalty = isLiquidWaterTile(cand.gx, cand.gy) ? -2.2 : 0;
            const score = forwardDot * 2.5 + actualDist * 0.5 + waterPenalty;
            if (score > bestScore) {
              bestScore = score;
              bestSpot = cand;
            }
          }
        }

        const chosen = bestSpot || pushOutsideAllObstacles(
          Math.max(0.7, Math.min(gridSize - 0.7, curGx + fwdGx * minDist)),
          Math.max(0.7, Math.min(gridSize - 0.7, curGy + fwdGy * minDist)),
          0.1
        );

        const chosenScreen = gridToScreen(chosen.gx, chosen.gy);
        if (Math.abs(chosenScreen.x - dogScreen.x) > 2) {
          walker.facingRight = chosenScreen.x >= dogScreen.x;
        }
        return chosen;
      };

      const isEligibleForToy = (d: DogEntityLike): boolean =>
        d.state !== 'SLIDE_CLIMB' &&
        d.state !== 'SLIDE_DOWN' &&
        d.state !== 'SWIM' &&
        d.state !== 'SKATE' &&
        d.state !== 'DRINK' &&
        d.state !== 'EAT' &&
        d.state !== 'SLEEP' &&
        !d.isNightSleep &&
        !d.slideTarget &&
        !d.swimTarget &&
        !d.drinkTarget &&
        !d.treatTarget &&
        !d.onReachToy;

      const isEligibleForBallPass = (d: DogEntityLike, kicker: DogEntityLike): boolean =>
        d !== kicker &&
        d.state !== 'SLEEP' &&
        isEligibleForToy(d);

      const dispatchDogToToy = (walker: DogEntityLike, toyKind: ParkToyKind, comboDepth = 0): boolean => {
        let rawGx = 0;
        let rawGy = 0;
        if (toyKind === 'ball') {
          if (!deps.getState().hasTennisBall) return false;
          rawGx = tennisBall.isRolling ? tennisBall.targetGx : tennisBall.gx;
          rawGy = tennisBall.isRolling ? tennisBall.targetGy : tennisBall.gy;
        } else if (toyKind === 'frisbee') {
          if (!deps.getState().hasFrisbee) return false;
          rawGx = frisbee.isMoving ? frisbee.targetGx : frisbee.gx;
          rawGy = frisbee.isMoving ? frisbee.targetGy : frisbee.gy;
        } else {
          if (!deps.getState().hasDuck) return false;
          rawGx = duck.isMoved ? duck.targetGx : duck.gx;
          rawGy = duck.isMoved ? duck.targetGy : duck.gy;
        }

        const safeSpot = pushOutsideAllObstacles(rawGx, rawGy, 0.08);
        if (toyKind === 'ball' && !tennisBall.isRolling) {
          tennisBall.gx = safeSpot.gx;
          tennisBall.gy = safeSpot.gy;
        } else if (toyKind === 'frisbee' && !frisbee.isMoving) {
          frisbee.gx = safeSpot.gx;
          frisbee.gy = safeSpot.gy;
        } else if (toyKind === 'duck' && !duck.isMoved) {
          duck.gx = safeSpot.gx;
          duck.gy = safeSpot.gy;
        }

        if (findNavPath(walker.gx, walker.gy, safeSpot.gx, safeSpot.gy) === null) {
          return false;
        }

        const BALL_DRAG = 3.15;
        const FRISBEE_DRAG = 2.15;
        const DUCK_DRAG = 3.85;

        const launchTennisBallToward = (
          kicker: DogEntityLike,
          startGx: number,
          startGy: number,
          targetGx: number,
          targetGy: number
        ): void => {
          const dx = targetGx - startGx;
          const dy = targetGy - startGy;
          const dist = Math.hypot(dx, dy) || 0.01;
          const launchSpeed = Math.max(4.6, Math.min(9.8, dist * (BALL_DRAG + 0.32)));
          tennisBall.vx = (dx / dist) * launchSpeed;
          tennisBall.vy = (dy / dist) * launchSpeed;
          tennisBall.z = Math.max(tennisBall.z, 1.5);
          tennisBall.vz = 115 + Math.random() * 35;
          tennisBall.squash = 0.24;
          tennisBall.isRolling = true;
          tennisBall.ricochetCount = 0;
          tennisBall.kicker = kicker;
          tennisBall.kickerGrace = 0.28;
          tennisBall.chaser = null;
          tennisBall.targetGx = targetGx;
          tennisBall.targetGy = targetGy;
        };

        const launchFrisbeeToward = (
          kicker: DogEntityLike,
          startGx: number,
          startGy: number,
          targetGx: number,
          targetGy: number
        ): void => {
          const dx = targetGx - startGx;
          const dy = targetGy - startGy;
          const dist = Math.hypot(dx, dy) || 0.01;
          const launchSpeed = Math.max(4.4, Math.min(8.6, dist * (FRISBEE_DRAG + 0.35)));
          frisbee.vx = (dx / dist) * launchSpeed;
          frisbee.vy = (dy / dist) * launchSpeed;
          frisbee.z = Math.max(frisbee.z, 2.5);
          frisbee.vz = 72 + Math.random() * 18;
          frisbee.curveRate = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.34);
          frisbee.wobble = 0.14;
          frisbee.isMoving = true;
          frisbee.ricochetCount = 0;
          frisbee.kicker = kicker;
          frisbee.kickerGrace = 0.30;
          frisbee.chaser = null;
          frisbee.targetGx = targetGx;
          frisbee.targetGy = targetGy;
        };

        const launchDuckToward = (
          kicker: DogEntityLike,
          startGx: number,
          startGy: number,
          targetGx: number,
          targetGy: number
        ): void => {
          const dx = targetGx - startGx;
          const dy = targetGy - startGy;
          const dist = Math.hypot(dx, dy) || 0.01;
          const launchSpeed = Math.max(3.8, Math.min(7.2, dist * (DUCK_DRAG + 0.25)));
          duck.vx = (dx / dist) * launchSpeed;
          duck.vy = (dy / dist) * launchSpeed;
          duck.z = Math.max(duck.z, 1.0);
          duck.vz = 68 + Math.random() * 18;
          duck.squash = 0.26;
          duck.wobble = 0.55;
          const duckLaunchScreenX = getGridVectorScreenX(dx, dy);
          if (Math.abs(duckLaunchScreenX) > 0.05) {
            duck.facingRight = duckLaunchScreenX >= 0;
          }
          duck.isMoved = true;
          duck.ricochetCount = 0;
          duck.kicker = kicker;
          duck.kickerGrace = 0.30;
          duck.chaser = null;
          duck.targetGx = targetGx;
          duck.targetGy = targetGy;
        };

        walker.cancelSlide();
        walker.cancelSwim();
        walker.cancelDrink();
        walker.setWalkTarget(safeSpot.gx, safeSpot.gy);
        walker.digOnArrival = false;
        walker.state = 'WALK';
        if (toyKind === 'ball') {
          tennisBall.chaser = walker;
        } else if (toyKind === 'frisbee') {
          frisbee.chaser = walker;
        } else {
          duck.chaser = walker;
        }
        walker.onReachToy = () => {
          applyToyPlayBonuses(walker);
          walker.petBounce = 0.28;

          let kickedBallToReceiver = false;

          if (toyKind === 'ball') {
            sfx.squeak(getGridPan(tennisBall.gx, tennisBall.gy));
            const startGx = tennisBall.gx;
            const startGy = tennisBall.gy;
            const nextSpot = pickForwardToySpot(walker, startGx, startGy, 1.25, 2.55);
            launchTennisBallToward(walker, startGx, startGy, nextSpot.gx, nextSpot.gy);

            // If the ball was kicked close to another awake pup, give them a high chance to play with it!
            if (tennisBall.passChainCount < 3 && deps.getDogs().length > 1) {
              let bestReceiver: DogEntityLike | null = null;
              let bestProximity = Infinity;
              for (const other of deps.getDogs()) {
                if (!isEligibleForBallPass(other, walker)) continue;
                const endDist = Math.hypot(other.gx - nextSpot.gx, other.gy - nextSpot.gy);
                const pathDist = pointToSegmentDist(other.gx, other.gy, startGx, startGy, nextSpot.gx, nextSpot.gy);
                const proximity = Math.min(endDist, pathDist + 0.25);
                if (proximity <= 1.55 && proximity < bestProximity) {
                  bestProximity = proximity;
                  bestReceiver = other;
                }
              }
              if (bestReceiver) {
                const passChance = bestProximity <= 0.95 ? 0.72 : 0.50;
                if (Math.random() < passChance && dispatchDogToToy(bestReceiver, 'ball', 0)) {
                  kickedBallToReceiver = true;
                  tennisBall.passChainCount += 1;
                  tennisBall.timer = 8.0 + Math.random() * 6.0;
                  bestReceiver.petBounce = 0.24;
                }
              }
            }
          } else if (toyKind === 'frisbee') {
            sfx.frisbeeWhoosh(getGridPan(frisbee.gx, frisbee.gy));
            const startGx = frisbee.gx;
            const startGy = frisbee.gy;
            const nextSpot = pickForwardToySpot(walker, startGx, startGy, 1.45, 2.85);
            launchFrisbeeToward(walker, startGx, startGy, nextSpot.gx, nextSpot.gy);
          } else {
            sfx.quack(getGridPan(duck.gx, duck.gy));
            const startGx = duck.gx;
            const startGy = duck.gy;
            const nextSpot = pickForwardToySpot(walker, startGx, startGy, 0.95, 1.75);
            launchDuckToward(walker, startGx, startGy, nextSpot.gx, nextSpot.gy);
          }

          // After batting the toy, occasionally chain into chasing the same toy again (22%, if not passed)
          // or running to another owned toy (16%); majority of the time, walk off somewhere else.
          if (comboDepth < 1) {
            const followRoll = Math.random();
            if (!kickedBallToReceiver && followRoll < 0.22) {
              if (dispatchDogToToy(walker, toyKind, comboDepth + 1)) {
                return;
              }
            } else if (followRoll < (kickedBallToReceiver ? 0.16 : 0.38)) {
              const otherToys: ParkToyKind[] = [];
              if (toyKind !== 'ball' && deps.getState().hasTennisBall) otherToys.push('ball');
              if (toyKind !== 'frisbee' && deps.getState().hasFrisbee) otherToys.push('frisbee');
              if (toyKind !== 'duck' && deps.getState().hasDuck) otherToys.push('duck');
              if (otherToys.length > 0) {
                const pickOther = otherToys[Math.floor(Math.random() * otherToys.length)];
                if (dispatchDogToToy(walker, pickOther, comboDepth + 1)) {
                  return;
                }
              }
            }
          }

          walker.pickNewTarget();
        };
        return true;
      };

      // Shared sub-stepped collision resolver for park toys against fences, static park obstacles, and bystander deps.getDogs()
      interface ToyPhysBody {
        gx: number;
        gy: number;
        vx: number;
        vy: number;
        kicker: DogEntityLike | null;
        kickerGrace: number;
        chaser: DogEntityLike | null;
      }

      const resolveToyWorldCollisions = (
        body: ToyPhysBody,
        radius: number,
        restitution: number,
        dogRestitution: number,
        gridSz: number,
        onHit: (hitGx: number, hitGy: number, impactSpeed: number, splashBlue: boolean) => void
      ): void => {
        const minEdge = 0.36;
        const maxEdge = gridSz - 0.36;

        // 1. Park perimeter fences
        if (body.gx < minEdge) {
          body.gx = minEdge;
          if (body.vx < 0) {
            const imp = Math.abs(body.vx);
            body.vx = -body.vx * restitution;
            onHit(body.gx, body.gy, imp, false);
          }
        } else if (body.gx > maxEdge) {
          body.gx = maxEdge;
          if (body.vx > 0) {
            const imp = Math.abs(body.vx);
            body.vx = -body.vx * restitution;
            onHit(body.gx, body.gy, imp, false);
          }
        }
        if (body.gy < minEdge) {
          body.gy = minEdge;
          if (body.vy < 0) {
            const imp = Math.abs(body.vy);
            body.vy = -body.vy * restitution;
            onHit(body.gx, body.gy, imp, false);
          }
        } else if (body.gy > maxEdge) {
          body.gy = maxEdge;
          if (body.vy > 0) {
            const imp = Math.abs(body.vy);
            body.vy = -body.vy * restitution;
            onHit(body.gx, body.gy, imp, false);
          }
        }

        // 2. Static park obstacles (trees, hydrants, fountains, lamps, mushrooms, doghouse/manor, slides, water bowl)
        for (let i = 0; i < deps.nav.getStaticObstacles().length; i++) {
          const obs = deps.nav.getStaticObstacles()[i];
          let nx = 0;
          let ny = 0;
          let hit = false;
          let hitX = body.gx;
          let hitY = body.gy;

          if (obs.kind === 'circle') {
            const minDist = obs.r + radius;
            const dx = body.gx - obs.cx;
            const dy = body.gy - obs.cy;
            const distSq = dx * dx + dy * dy;
            if (distSq < minDist * minDist) {
              hit = true;
              const dist = Math.sqrt(distSq);
              if (dist > 1e-4) {
                nx = dx / dist;
                ny = dy / dist;
              } else {
                const spd = Math.hypot(body.vx, body.vy) || 1;
                nx = -body.vx / spd;
                ny = -body.vy / spd;
              }
              body.gx = obs.cx + nx * (minDist + 0.004);
              body.gy = obs.cy + ny * (minDist + 0.004);
              hitX = obs.cx + nx * obs.r;
              hitY = obs.cy + ny * obs.r;
            }
          } else {
            const closestX = Math.max(obs.minGx, Math.min(obs.maxGx, body.gx));
            const closestY = Math.max(obs.minGy, Math.min(obs.maxGy, body.gy));
            const dx = body.gx - closestX;
            const dy = body.gy - closestY;
            const distSq = dx * dx + dy * dy;
            if (distSq < radius * radius) {
              hit = true;
              if (distSq > 1e-8) {
                const dist = Math.sqrt(distSq);
                nx = dx / dist;
                ny = dy / dist;
                body.gx = closestX + nx * (radius + 0.004);
                body.gy = closestY + ny * (radius + 0.004);
                hitX = closestX;
                hitY = closestY;
              } else {
                const dLeft = Math.abs(body.gx - obs.minGx);
                const dRight = Math.abs(obs.maxGx - body.gx);
                const dTop = Math.abs(body.gy - obs.minGy);
                const dBottom = Math.abs(obs.maxGy - body.gy);
                const minD = Math.min(dLeft, dRight, dTop, dBottom);
                if (minD === dLeft) {
                  nx = -1; ny = 0;
                  body.gx = obs.minGx - (radius + 0.004);
                } else if (minD === dRight) {
                  nx = 1; ny = 0;
                  body.gx = obs.maxGx + (radius + 0.004);
                } else if (minD === dTop) {
                  nx = 0; ny = -1;
                  body.gy = obs.minGy - (radius + 0.004);
                } else {
                  nx = 0; ny = 1;
                  body.gy = obs.maxGy + (radius + 0.004);
                }
                hitX = body.gx;
                hitY = body.gy;
              }
            }
          }

          if (hit) {
            const vn = body.vx * nx + body.vy * ny;
            if (vn < 0) {
              const imp = -vn;
              body.vx -= (1 + restitution) * vn * nx;
              body.vy -= (1 + restitution) * vn * ny;
              const jitter = (Math.random() - 0.5) * 0.09;
              const cosJ = Math.cos(jitter);
              const sinJ = Math.sin(jitter);
              const rvx = body.vx * cosJ - body.vy * sinJ;
              const rvy = body.vx * sinJ + body.vy * cosJ;
              body.vx = rvx;
              body.vy = rvy;
              const isWaterObject = obs.key === 'bowl' || obs.key.startsWith('fountain:');
              onHit(hitX, hitY, imp, isWaterObject);
            }
          }
        }

        // 3. Bystander deps.getDogs() (excluding active chaser, just-kicked grace window, and deps.getDogs() on slides)
        for (let i = 0; i < deps.getDogs().length; i++) {
          const d = deps.getDogs()[i];
          if (d === body.chaser) continue;
          if (d === body.kicker && body.kickerGrace > 0) continue;
          if (d.state === 'SLIDE_CLIMB' || d.state === 'SLIDE_DOWN') continue;
          const minDist = radius + 0.23;
          const dx = body.gx - d.gx;
          const dy = body.gy - d.gy;
          const distSq = dx * dx + dy * dy;
          if (distSq < minDist * minDist && distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            const vn = body.vx * nx + body.vy * ny;
            if (vn < 0) {
              const imp = -vn;
              body.gx = d.gx + nx * (minDist + 0.004);
              body.gy = d.gy + ny * (minDist + 0.004);
              body.vx -= (1 + dogRestitution) * vn * nx;
              body.vy -= (1 + dogRestitution) * vn * ny;
              if (d.state !== 'SLEEP') {
                d.petBounce = Math.max(d.petBounce, 0.22);
              }
              onHit((body.gx + d.gx) * 0.5, (body.gy + d.gy) * 0.5, imp, false);
            }
          }
        }
      };

      const spawnToyImpactParticles = (
        hitGx: number,
        hitGy: number,
        heightPx: number,
        primaryColor: string,
        splashBlue: boolean
      ): void => {
        const hitScreen = gridToScreen(hitGx, hitGy);
        const s = getScale();
        const hitY = hitScreen.y - (4 + heightPx) * s;
        particles.push({
          x: hitScreen.x,
          y: hitY,
          vx: 0,
          vy: 0,
          life: 0.24,
          maxLife: 0.24,
          color: splashBlue ? '#74b9ff' : primaryColor,
          size: 3.5,
          isRing: true
        });
        const burstCount = splashBlue ? 5 : 4;
        for (let p = 0; p < burstCount; p++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 22 + Math.random() * 34;
          particles.push({
            x: hitScreen.x,
            y: hitY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 16,
            life: 0.26 + Math.random() * 0.16,
            maxLife: 0.42,
            color: splashBlue ? (p % 2 === 0 ? '#74b9ff' : '#dff9fb') : (p % 2 === 0 ? '#ffffff' : primaryColor),
            size: 1.6 + Math.random() * 1.4
          });
        }
      };

      const spawnToyWaterSplash = (gx: number, gy: number, intensity = 1, playSound = true): void => {
        const pos = gridToScreen(gx, gy);
        const s = getScale();
        const count = Math.max(4, Math.min(10, Math.round(5 + intensity * 4)));
        for (let p = 0; p < count; p++) {
          const ang = (Math.PI * 2 * p) / count + (Math.random() - 0.5) * 0.55;
          const spd = (14 + Math.random() * 22) * (0.7 + intensity * 0.4);
          particles.push({
            x: pos.x + Math.cos(ang) * 4 * s,
            y: pos.y - 1 * s,
            vx: Math.cos(ang) * spd,
            vy: -18 - Math.random() * (18 * Math.min(1.5, intensity)),
            life: 0.34 + Math.random() * 0.16,
            maxLife: 0.50,
            color: p % 2 === 0 ? '#dff9fb' : '#74d7ff',
            size: (1.7 + Math.random() * 1.2) * s
          });
        }
        if (playSound) {
          sfx.swimSplash(getGridPan(gx, gy), Math.max(0.35, Math.min(0.85, 0.45 * intensity)));
        }
      };

      const nudgeTennisBallFromImpact = (nx: number, ny: number, imp: number): void => {
        const boost = Math.max(2.0, Math.min(5.2, imp * 0.85));
        tennisBall.vx = -nx * boost;
        tennisBall.vy = -ny * boost;
        tennisBall.z = Math.max(tennisBall.z, 1.0);
        tennisBall.vz = Math.max(tennisBall.vz, 75);
        tennisBall.squash = Math.max(tennisBall.squash, 0.24);
        tennisBall.isRolling = true;
      };

      const nudgeFrisbeeFromImpact = (nx: number, ny: number, imp: number): void => {
        const boost = Math.max(1.8, Math.min(4.6, imp * 0.72));
        frisbee.vx = -nx * boost;
        frisbee.vy = -ny * boost;
        frisbee.z = Math.max(frisbee.z, 1.5);
        frisbee.vz = Math.max(frisbee.vz, 38);
        frisbee.wobble = Math.max(frisbee.wobble, 0.45);
        frisbee.curveRate = (Math.random() < 0.5 ? -1 : 1) * 0.25;
        frisbee.isMoving = true;
      };

      const nudgeDuckFromImpact = (nx: number, ny: number, imp: number): void => {
        const boost = Math.max(1.6, Math.min(4.0, imp * 0.65));
        duck.vx = -nx * boost;
        duck.vy = -ny * boost;
        duck.z = Math.max(duck.z, 0.8);
        duck.vz = Math.max(duck.vz, 48);
        duck.squash = Math.max(duck.squash, 0.30);
        duck.wobble = Math.max(duck.wobble, 0.62);
        duck.quackPhase += 1.4;
        const duckImpactScreenX = getGridVectorScreenX(duck.vx, duck.vy);
        if (Math.abs(duckImpactScreenX) > 0.05) {
          duck.facingRight = duckImpactScreenX >= 0;
        }
        duck.isMoved = true;
      };

      if (deps.getState().hasTennisBall) {
        const BALL_DRAG = 3.15;
        const BALL_RADIUS = 0.12;
        const BALL_GRAVITY = 385;
        const BALL_RESTITUTION = 0.84;

        tennisBall.bouncePhase += dt;
        tennisBall.squash *= Math.exp(-16 * dt);
        if (tennisBall.soundCooldown > 0) tennisBall.soundCooldown = Math.max(0, tennisBall.soundCooldown - dt);
        if (tennisBall.chaserRedirectCooldown > 0) {
          tennisBall.chaserRedirectCooldown = Math.max(0, tennisBall.chaserRedirectCooldown - dt);
        }
        if (tennisBall.kickerGrace > 0) {
          tennisBall.kickerGrace = Math.max(0, tennisBall.kickerGrace - dt);
          if (tennisBall.kickerGrace <= 0) tennisBall.kicker = null;
        }
        if (tennisBall.chaser && (!tennisBall.chaser.onReachToy || tennisBall.chaser.state !== 'WALK')) {
          tennisBall.chaser = null;
        }

        const triggerBallRicochet = (
          hitGx: number,
          hitGy: number,
          impactSpeed: number,
          splashBlue = false,
          overrideQuack = false
        ): void => {
          tennisBall.ricochetCount += 1;
          tennisBall.vz = Math.max(tennisBall.vz, 72 + Math.min(62, impactSpeed * 10));
          tennisBall.squash = Math.max(tennisBall.squash, Math.min(0.36, 0.16 + impactSpeed * 0.03));

          if (tennisBall.soundCooldown <= 0) {
            const hitPan = getGridPan(hitGx, hitGy);
            if (overrideQuack) {
              sfx.duckBonk(tennisBall.ricochetCount - 1, hitPan);
            } else {
              sfx.ballBounce(tennisBall.ricochetCount - 1, hitPan);
            }
            tennisBall.soundCooldown = 0.075;
            spawnToyImpactParticles(hitGx, hitGy, tennisBall.z, '#d8ff66', splashBlue);
          }

          const gridSz = getGridSize();
          const pred = pushOutsideAllObstacles(
            Math.max(0.4, Math.min(gridSz - 0.4, tennisBall.gx + tennisBall.vx / BALL_DRAG)),
            Math.max(0.4, Math.min(gridSz - 0.4, tennisBall.gy + tennisBall.vy / BALL_DRAG)),
            0.1
          );
          tennisBall.targetGx = pred.gx;
          tennisBall.targetGy = pred.gy;
          if (
            tennisBall.chaser &&
            tennisBall.chaser.onReachToy &&
            tennisBall.chaser.state === 'WALK' &&
            tennisBall.chaserRedirectCooldown <= 0
          ) {
            tennisBall.chaser.setWalkTarget(pred.gx, pred.gy);
            tennisBall.chaserRedirectCooldown = 0.16;
          }
        };

        const ballOverLiquid = isLiquidWaterTile(tennisBall.gx, tennisBall.gy);
        if (tennisBall.isRolling || tennisBall.z > 0 || Math.abs(tennisBall.vz) > 1) {
          tennisBall.vz -= BALL_GRAVITY * dt;
          tennisBall.z += tennisBall.vz * dt;
          if (tennisBall.z <= 0) {
            const impactVz = Math.abs(tennisBall.vz);
            tennisBall.z = 0;
            if (ballOverLiquid) {
              // No bounce in liquid water: plunge slightly under the surface and float with buoyant damping
              tennisBall.vz = 0;
              if (impactVz > 12) {
                tennisBall.waterDipVel = Math.max(tennisBall.waterDipVel, Math.min(42, 16 + impactVz * 0.24));
                if (tennisBall.soundCooldown <= 0) {
                  spawnToyWaterSplash(tennisBall.gx, tennisBall.gy, Math.min(1.4, impactVz / 80), true);
                  tennisBall.soundCooldown = 0.14;
                }
              }
            } else if (impactVz > 26) {
              tennisBall.squash = Math.max(tennisBall.squash, Math.min(0.24, impactVz * 0.0018));
              tennisBall.vz = -tennisBall.vz * 0.56;
            } else {
              tennisBall.vz = 0;
              const hSpeed = Math.hypot(tennisBall.vx, tennisBall.vy);
              if (tennisBall.isRolling && hSpeed > 1.4) {
                tennisBall.vz = Math.min(48, hSpeed * 7.5);
              }
            }
          }
        }
        // Buoyancy spring in liquid water (resets smoothly on dry ground or frozen ice)
        if (ballOverLiquid && tennisBall.z <= 0.6) {
          if (!tennisBall.wasInWater) {
            tennisBall.wasInWater = true;
            const entrySpeed = Math.hypot(tennisBall.vx, tennisBall.vy);
            tennisBall.waterDipVel = Math.max(tennisBall.waterDipVel, Math.min(34, 14 + entrySpeed * 4.5));
            if (tennisBall.soundCooldown <= 0) {
              spawnToyWaterSplash(tennisBall.gx, tennisBall.gy, Math.max(0.6, Math.min(1.2, entrySpeed * 0.3)), entrySpeed > 0.35);
              tennisBall.soundCooldown = 0.16;
            }
          }
          const restDip = 3.2;
          const springAcc = (restDip - tennisBall.waterDip) * 44 - tennisBall.waterDipVel * 7.8;
          tennisBall.waterDipVel += springAcc * dt;
          tennisBall.waterDip = Math.max(0, Math.min(10.5, tennisBall.waterDip + tennisBall.waterDipVel * dt));
        } else {
          tennisBall.wasInWater = false;
          tennisBall.waterDip *= Math.exp(-14 * dt);
          tennisBall.waterDipVel = 0;
        }

        if (tennisBall.isRolling) {
          ensureNavCache();
          const gridSz = getGridSize();
          const startSpeed = Math.hypot(tennisBall.vx, tennisBall.vy);
          const steps = Math.max(1, Math.min(12, Math.ceil((startSpeed * dt) / 0.05)));
          const subDt = dt / steps;

          for (let step = 0; step < steps; step++) {
            tennisBall.gx += tennisBall.vx * subDt;
            tennisBall.gy += tennisBall.vy * subDt;

            resolveToyWorldCollisions(
              tennisBall,
              BALL_RADIUS,
              BALL_RESTITUTION,
              0.74,
              gridSz,
              (hx, hy, imp, splashBlue) => triggerBallRicochet(hx, hy, imp, splashBlue)
            );

            // Bounce off Frisbee & knock it into a glide
            if (deps.getState().hasFrisbee) {
              const minDist = BALL_RADIUS + 0.21;
              const dx = tennisBall.gx - frisbee.gx;
              const dy = tennisBall.gy - frisbee.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                tennisBall.gx = frisbee.gx + nx * (minDist + 0.004);
                tennisBall.gy = frisbee.gy + ny * (minDist + 0.004);
                const vn = tennisBall.vx * nx + tennisBall.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  tennisBall.vx -= (1 + 0.78) * vn * nx;
                  tennisBall.vy -= (1 + 0.78) * vn * ny;
                  nudgeFrisbeeFromImpact(nx, ny, imp);
                  triggerBallRicochet((tennisBall.gx + frisbee.gx) * 0.5, (tennisBall.gy + frisbee.gy) * 0.5, imp);
                }
              }
            }

            // Bounce off Rubber Duck & make it scoot and wobble
            if (deps.getState().hasDuck) {
              const minDist = BALL_RADIUS + 0.20;
              const dx = tennisBall.gx - duck.gx;
              const dy = tennisBall.gy - duck.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                tennisBall.gx = duck.gx + nx * (minDist + 0.004);
                tennisBall.gy = duck.gy + ny * (minDist + 0.004);
                const vn = tennisBall.vx * nx + tennisBall.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  tennisBall.vx -= (1 + 0.76) * vn * nx;
                  tennisBall.vy -= (1 + 0.76) * vn * ny;
                  nudgeDuckFromImpact(nx, ny, imp);
                  triggerBallRicochet((tennisBall.gx + duck.gx) * 0.5, (tennisBall.gy + duck.gy) * 0.5, imp, false, true);
                }
              }
            }

            const activeBallDrag = (tennisBall.z <= 0.5 && isLiquidWaterTile(tennisBall.gx, tennisBall.gy)) ? 5.0 : BALL_DRAG;
            const drag = Math.exp(-activeBallDrag * subDt);
            tennisBall.vx *= drag;
            tennisBall.vy *= drag;
          }

          const curSpeed = Math.hypot(tennisBall.vx, tennisBall.vy);
          const screenSpinDir = (tennisBall.vx - tennisBall.vy) >= 0 ? 1 : -1;
          tennisBall.spinAngle += screenSpinDir * curSpeed * dt * 4.4;

          if (curSpeed < 0.24) {
            tennisBall.vx = 0;
            tennisBall.vy = 0;
            tennisBall.isRolling = false;
            const safeObs = pushOutsideAllObstacles(tennisBall.gx, tennisBall.gy, 0.1);
            const safeRest = pushToyClearOfRestingDogs(safeObs.gx, safeObs.gy);
            tennisBall.gx = safeRest.gx;
            tennisBall.gy = safeRest.gy;
            tennisBall.targetGx = safeRest.gx;
            tennisBall.targetGy = safeRest.gy;
            if (
              tennisBall.chaser &&
              tennisBall.chaser.onReachToy &&
              tennisBall.chaser.state === 'WALK' &&
              Math.hypot(tennisBall.chaser.targetGx - safeRest.gx, tennisBall.chaser.targetGy - safeRest.gy) > 0.22
            ) {
              tennisBall.chaser.setWalkTarget(safeRest.gx, safeRest.gy);
            }
          }
        } else {
          tennisBall.timer -= dt;
          if (tennisBall.timer <= 0 && deps.getDogs().length > 0) {
            tennisBall.timer = 8.0 + Math.random() * 6.0;
            tennisBall.passChainCount = 0;
            const eligible = deps.getDogs().filter(isEligibleForToy);
            if (eligible.length > 0) {
              const walker = eligible[Math.floor(Math.random() * eligible.length)];
              dispatchDogToToy(walker, 'ball', 0);
            }
          }
        }
      }

      if (deps.getState().hasFrisbee) {
        const FRISBEE_AIR_DRAG = 2.15;
        const FRISBEE_GROUND_DRAG = 4.6;
        const FRISBEE_RADIUS = 0.19;
        const FRISBEE_GRAVITY = 155;
        const FRISBEE_RESTITUTION = 0.68;

        frisbee.wobblePhase += dt;
        frisbee.wobble *= Math.exp(-5.2 * dt);
        if (frisbee.soundCooldown > 0) frisbee.soundCooldown = Math.max(0, frisbee.soundCooldown - dt);
        if (frisbee.chaserRedirectCooldown > 0) {
          frisbee.chaserRedirectCooldown = Math.max(0, frisbee.chaserRedirectCooldown - dt);
        }
        if (frisbee.kickerGrace > 0) {
          frisbee.kickerGrace = Math.max(0, frisbee.kickerGrace - dt);
          if (frisbee.kickerGrace <= 0) frisbee.kicker = null;
        }
        if (frisbee.chaser && (!frisbee.chaser.onReachToy || frisbee.chaser.state !== 'WALK')) {
          frisbee.chaser = null;
        }

        const triggerFrisbeeRicochet = (
          hitGx: number,
          hitGy: number,
          impactSpeed: number,
          splashBlue = false,
          overrideQuack = false
        ): void => {
          frisbee.ricochetCount += 1;
          frisbee.wobble = Math.max(frisbee.wobble, Math.min(0.68, 0.34 + impactSpeed * 0.06));
          frisbee.curveRate = -frisbee.curveRate * 0.7;
          // Crisp flat deflection (tiny lift pop if airborne, no high ball-like bounce)
          if (frisbee.z > 1) {
            frisbee.vz = Math.max(frisbee.vz, 22);
          }

          if (frisbee.soundCooldown <= 0) {
            const hitPan = getGridPan(hitGx, hitGy);
            if (overrideQuack) {
              sfx.duckBonk(frisbee.ricochetCount - 1, hitPan);
            } else {
              sfx.frisbeeClack(frisbee.ricochetCount - 1, hitPan);
            }
            frisbee.soundCooldown = 0.08;
            spawnToyImpactParticles(hitGx, hitGy, frisbee.z, '#74b9ff', splashBlue);
          }

          const gridSz = getGridSize();
          const pred = pushOutsideAllObstacles(
            Math.max(0.4, Math.min(gridSz - 0.4, frisbee.gx + frisbee.vx / FRISBEE_AIR_DRAG)),
            Math.max(0.4, Math.min(gridSz - 0.4, frisbee.gy + frisbee.vy / FRISBEE_AIR_DRAG)),
            0.1
          );
          frisbee.targetGx = pred.gx;
          frisbee.targetGy = pred.gy;
          if (
            frisbee.chaser &&
            frisbee.chaser.onReachToy &&
            frisbee.chaser.state === 'WALK' &&
            frisbee.chaserRedirectCooldown <= 0
          ) {
            frisbee.chaser.setWalkTarget(pred.gx, pred.gy);
            frisbee.chaserRedirectCooldown = 0.16;
          }
        };

        // Smooth aerodynamic glide height (floats while spinning fast, settles into buoyant water without bouncing)
        const frisbeeOverLiquid = isLiquidWaterTile(frisbee.gx, frisbee.gy);
        if (frisbee.isMoving || frisbee.z > 0 || Math.abs(frisbee.vz) > 1) {
          const hSpeed = Math.hypot(frisbee.vx, frisbee.vy);
          const liftFactor = frisbee.isMoving && frisbee.z > 1.5 ? Math.min(0.72, hSpeed * 0.13) : 0;
          const effGravity = FRISBEE_GRAVITY * (1 - liftFactor);
          frisbee.vz -= effGravity * dt;
          frisbee.z += frisbee.vz * dt;
          if (frisbee.z > 22) {
            frisbee.z = 22;
            if (frisbee.vz > 0) frisbee.vz *= 0.4;
          }
          if (frisbee.z <= 0) {
            const impactVz = Math.abs(frisbee.vz);
            frisbee.z = 0;
            if (frisbeeOverLiquid) {
              frisbee.vz = 0;
              if (impactVz > 12) {
                frisbee.waterDipVel = Math.max(frisbee.waterDipVel, Math.min(34, 12 + impactVz * 0.22));
                if (frisbee.soundCooldown <= 0) {
                  spawnToyWaterSplash(frisbee.gx, frisbee.gy, Math.min(1.2, impactVz / 70), true);
                  frisbee.soundCooldown = 0.14;
                }
              }
            } else if (impactVz > 34) {
              frisbee.vz = -frisbee.vz * 0.18;
              frisbee.wobble = Math.max(frisbee.wobble, 0.18);
            } else {
              frisbee.vz = 0;
            }
          }
        }
        if (frisbeeOverLiquid && frisbee.z <= 0.6) {
          if (!frisbee.wasInWater) {
            frisbee.wasInWater = true;
            const entrySpeed = Math.hypot(frisbee.vx, frisbee.vy);
            frisbee.waterDipVel = Math.max(frisbee.waterDipVel, Math.min(28, 11 + entrySpeed * 3.8));
            if (frisbee.soundCooldown <= 0) {
              spawnToyWaterSplash(frisbee.gx, frisbee.gy, Math.max(0.55, Math.min(1.1, entrySpeed * 0.28)), entrySpeed > 0.35);
              frisbee.soundCooldown = 0.16;
            }
          }
          const restDip = 2.3;
          const springAcc = (restDip - frisbee.waterDip) * 40 - frisbee.waterDipVel * 8.0;
          frisbee.waterDipVel += springAcc * dt;
          frisbee.waterDip = Math.max(0, Math.min(8.5, frisbee.waterDip + frisbee.waterDipVel * dt));
        } else {
          frisbee.wasInWater = false;
          frisbee.waterDip *= Math.exp(-14 * dt);
          frisbee.waterDipVel = 0;
        }

        if (frisbee.isMoving) {
          ensureNavCache();
          const gridSz = getGridSize();
          const startSpeed = Math.hypot(frisbee.vx, frisbee.vy);
          const steps = Math.max(1, Math.min(12, Math.ceil((startSpeed * dt) / 0.05)));
          const subDt = dt / steps;

          for (let step = 0; step < steps; step++) {
            // Subtle aerodynamic curve while gliding through the air
            if (frisbee.z > 1.5 && Math.abs(frisbee.curveRate) > 0.01) {
              const turn = frisbee.curveRate * subDt;
              const cosT = Math.cos(turn);
              const sinT = Math.sin(turn);
              const nvx = frisbee.vx * cosT - frisbee.vy * sinT;
              const nvy = frisbee.vx * sinT + frisbee.vy * cosT;
              frisbee.vx = nvx;
              frisbee.vy = nvy;
            }

            frisbee.gx += frisbee.vx * subDt;
            frisbee.gy += frisbee.vy * subDt;

            resolveToyWorldCollisions(
              frisbee,
              FRISBEE_RADIUS,
              FRISBEE_RESTITUTION,
              0.60,
              gridSz,
              (hx, hy, imp, splashBlue) => triggerFrisbeeRicochet(hx, hy, imp, splashBlue)
            );

            // Clack into Tennis Ball
            if (deps.getState().hasTennisBall) {
              const minDist = FRISBEE_RADIUS + 0.14;
              const dx = frisbee.gx - tennisBall.gx;
              const dy = frisbee.gy - tennisBall.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                frisbee.gx = tennisBall.gx + nx * (minDist + 0.004);
                frisbee.gy = tennisBall.gy + ny * (minDist + 0.004);
                const vn = frisbee.vx * nx + frisbee.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  frisbee.vx -= (1 + 0.62) * vn * nx;
                  frisbee.vy -= (1 + 0.62) * vn * ny;
                  nudgeTennisBallFromImpact(nx, ny, imp);
                  triggerFrisbeeRicochet((frisbee.gx + tennisBall.gx) * 0.5, (frisbee.gy + tennisBall.gy) * 0.5, imp);
                }
              }
            }

            // Clack into Rubber Duck
            if (deps.getState().hasDuck) {
              const minDist = FRISBEE_RADIUS + 0.19;
              const dx = frisbee.gx - duck.gx;
              const dy = frisbee.gy - duck.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                frisbee.gx = duck.gx + nx * (minDist + 0.004);
                frisbee.gy = duck.gy + ny * (minDist + 0.004);
                const vn = frisbee.vx * nx + frisbee.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  frisbee.vx -= (1 + 0.62) * vn * nx;
                  frisbee.vy -= (1 + 0.62) * vn * ny;
                  nudgeDuckFromImpact(nx, ny, imp);
                  triggerFrisbeeRicochet((frisbee.gx + duck.gx) * 0.5, (frisbee.gy + duck.gy) * 0.5, imp, false, true);
                }
              }
            }

            const activeDrag = frisbee.z > 0.5
              ? FRISBEE_AIR_DRAG
              : (isLiquidWaterTile(frisbee.gx, frisbee.gy) ? 5.6 : FRISBEE_GROUND_DRAG);
            const drag = Math.exp(-activeDrag * subDt);
            frisbee.vx *= drag;
            frisbee.vy *= drag;
          }

          const curSpeed = Math.hypot(frisbee.vx, frisbee.vy);
          const screenVx = frisbee.vx - frisbee.vy;
          frisbee.spinAngle += (frisbee.curveRate >= 0 ? 1 : -1) * (4.5 + curSpeed * 3.8) * dt;
          const targetTilt = Math.max(-0.22, Math.min(0.22, screenVx * 0.032 + frisbee.curveRate * 0.18));
          frisbee.tilt += (targetTilt - frisbee.tilt) * Math.min(1, dt * 10);

          if (curSpeed < 0.22) {
            frisbee.vx = 0;
            frisbee.vy = 0;
            frisbee.isMoving = false;
            const safeObs = pushOutsideAllObstacles(frisbee.gx, frisbee.gy, 0.1);
            const safeRest = pushToyClearOfRestingDogs(safeObs.gx, safeObs.gy);
            frisbee.gx = safeRest.gx;
            frisbee.gy = safeRest.gy;
            frisbee.targetGx = safeRest.gx;
            frisbee.targetGy = safeRest.gy;
            if (
              frisbee.chaser &&
              frisbee.chaser.onReachToy &&
              frisbee.chaser.state === 'WALK' &&
              Math.hypot(frisbee.chaser.targetGx - safeRest.gx, frisbee.chaser.targetGy - safeRest.gy) > 0.22
            ) {
              frisbee.chaser.setWalkTarget(safeRest.gx, safeRest.gy);
            }
          }
        } else {
          frisbee.tilt *= Math.exp(-10 * dt);
          frisbee.timer -= dt;
          if (frisbee.timer <= 0 && deps.getDogs().length > 0) {
            frisbee.timer = 10.0 + Math.random() * 8.0;
            const eligible = deps.getDogs().filter(isEligibleForToy);
            if (eligible.length > 0) {
              const walker = eligible[Math.floor(Math.random() * eligible.length)];
              dispatchDogToToy(walker, 'frisbee', 0);
            }
          }
        }
      }

      if (deps.getState().hasDuck) {
        const DUCK_DRAG = 3.85;
        const DUCK_RADIUS = 0.18;
        const DUCK_GRAVITY = 470;
        const DUCK_RESTITUTION = 0.62;

        duck.quackPhase += dt * (duck.isMoved ? 2.4 : 1.0);
        duck.squash *= Math.exp(-13 * dt);
        duck.wobble *= Math.exp((duck.isMoved ? -2.2 : -5.5) * dt);
        if (duck.soundCooldown > 0) duck.soundCooldown = Math.max(0, duck.soundCooldown - dt);
        if (duck.chaserRedirectCooldown > 0) {
          duck.chaserRedirectCooldown = Math.max(0, duck.chaserRedirectCooldown - dt);
        }
        if (duck.kickerGrace > 0) {
          duck.kickerGrace = Math.max(0, duck.kickerGrace - dt);
          if (duck.kickerGrace <= 0) duck.kicker = null;
        }
        if (duck.chaser && (!duck.chaser.onReachToy || duck.chaser.state !== 'WALK')) {
          duck.chaser = null;
        }

        const triggerDuckRicochet = (
          hitGx: number,
          hitGy: number,
          impactSpeed: number,
          splashBlue = false
        ): void => {
          duck.ricochetCount += 1;
          duck.squash = Math.max(duck.squash, Math.min(0.38, 0.22 + impactSpeed * 0.04));
          duck.wobble = Math.max(duck.wobble, Math.min(0.85, 0.50 + impactSpeed * 0.08));
          duck.vz = Math.max(duck.vz, 48 + Math.min(34, impactSpeed * 6));
          const duckRicochetScreenX = getGridVectorScreenX(duck.vx, duck.vy);
          if (Math.abs(duckRicochetScreenX) > 0.05) {
            duck.facingRight = duckRicochetScreenX >= 0;
          }

          if (duck.soundCooldown <= 0) {
            sfx.duckBonk(duck.ricochetCount - 1, getGridPan(hitGx, hitGy));
            duck.soundCooldown = 0.095;
            spawnToyImpactParticles(hitGx, hitGy, duck.z, '#ffeaa7', splashBlue);
          }

          const gridSz = getGridSize();
          const pred = pushOutsideAllObstacles(
            Math.max(0.4, Math.min(gridSz - 0.4, duck.gx + duck.vx / DUCK_DRAG)),
            Math.max(0.4, Math.min(gridSz - 0.4, duck.gy + duck.vy / DUCK_DRAG)),
            0.1
          );
          duck.targetGx = pred.gx;
          duck.targetGy = pred.gy;
          if (
            duck.chaser &&
            duck.chaser.onReachToy &&
            duck.chaser.state === 'WALK' &&
            duck.chaserRedirectCooldown <= 0
          ) {
            duck.chaser.setWalkTarget(pred.gx, pred.gy);
            duck.chaserRedirectCooldown = 0.16;
          }
        };

        // Cute heavy short hop & soft rubbery plop landing (floats & bobs without bouncing in liquid water!)
        const duckOverLiquid = isLiquidWaterTile(duck.gx, duck.gy);
        if (duck.isMoved || duck.z > 0 || Math.abs(duck.vz) > 1) {
          duck.vz -= DUCK_GRAVITY * dt;
          duck.z += duck.vz * dt;
          if (duck.z <= 0) {
            const impactVz = Math.abs(duck.vz);
            duck.z = 0;
            if (duckOverLiquid) {
              duck.vz = 0;
              if (impactVz > 12) {
                duck.waterDipVel = Math.max(duck.waterDipVel, Math.min(38, 15 + impactVz * 0.24));
                if (duck.soundCooldown <= 0) {
                  spawnToyWaterSplash(duck.gx, duck.gy, Math.min(1.3, impactVz / 75), true);
                  duck.soundCooldown = 0.14;
                }
              }
            } else if (impactVz > 38) {
              duck.squash = Math.max(duck.squash, 0.20);
              duck.vz = -duck.vz * 0.26;
            } else {
              duck.vz = 0;
            }
          }
        }
        if (duckOverLiquid && duck.z <= 0.6) {
          if (!duck.wasInWater) {
            duck.wasInWater = true;
            const entrySpeed = Math.hypot(duck.vx, duck.vy);
            duck.waterDipVel = Math.max(duck.waterDipVel, Math.min(32, 13 + entrySpeed * 4.2));
            if (duck.soundCooldown <= 0) {
              spawnToyWaterSplash(duck.gx, duck.gy, Math.max(0.6, Math.min(1.2, entrySpeed * 0.32)), entrySpeed > 0.35);
              duck.soundCooldown = 0.16;
            }
          }
          const restDip = 2.9;
          const springAcc = (restDip - duck.waterDip) * 42 - duck.waterDipVel * 7.6;
          duck.waterDipVel += springAcc * dt;
          duck.waterDip = Math.max(0, Math.min(9.5, duck.waterDip + duck.waterDipVel * dt));
        } else {
          duck.wasInWater = false;
          duck.waterDip *= Math.exp(-14 * dt);
          duck.waterDipVel = 0;
        }

        if (duck.isMoved) {
          ensureNavCache();
          const gridSz = getGridSize();
          const startSpeed = Math.hypot(duck.vx, duck.vy);
          const steps = Math.max(1, Math.min(12, Math.ceil((startSpeed * dt) / 0.05)));
          const subDt = dt / steps;

          for (let step = 0; step < steps; step++) {
            duck.gx += duck.vx * subDt;
            duck.gy += duck.vy * subDt;

            resolveToyWorldCollisions(
              duck,
              DUCK_RADIUS,
              DUCK_RESTITUTION,
              0.56,
              gridSz,
              (hx, hy, imp, splashBlue) => triggerDuckRicochet(hx, hy, imp, splashBlue)
            );

            // Bump into Tennis Ball
            if (deps.getState().hasTennisBall) {
              const minDist = DUCK_RADIUS + 0.14;
              const dx = duck.gx - tennisBall.gx;
              const dy = duck.gy - tennisBall.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                duck.gx = tennisBall.gx + nx * (minDist + 0.004);
                duck.gy = tennisBall.gy + ny * (minDist + 0.004);
                const vn = duck.vx * nx + duck.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  duck.vx -= (1 + 0.58) * vn * nx;
                  duck.vy -= (1 + 0.58) * vn * ny;
                  nudgeTennisBallFromImpact(nx, ny, imp);
                  triggerDuckRicochet((duck.gx + tennisBall.gx) * 0.5, (duck.gy + tennisBall.gy) * 0.5, imp);
                }
              }
            }

            // Bump into Frisbee
            if (deps.getState().hasFrisbee) {
              const minDist = DUCK_RADIUS + 0.19;
              const dx = duck.gx - frisbee.gx;
              const dy = duck.gy - frisbee.gy;
              const distSq = dx * dx + dy * dy;
              if (distSq < minDist * minDist && distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                duck.gx = frisbee.gx + nx * (minDist + 0.004);
                duck.gy = frisbee.gy + ny * (minDist + 0.004);
                const vn = duck.vx * nx + duck.vy * ny;
                if (vn < 0) {
                  const imp = -vn;
                  duck.vx -= (1 + 0.58) * vn * nx;
                  duck.vy -= (1 + 0.58) * vn * ny;
                  nudgeFrisbeeFromImpact(nx, ny, imp);
                  triggerDuckRicochet((duck.gx + frisbee.gx) * 0.5, (duck.gy + frisbee.gy) * 0.5, imp);
                }
              }
            }

            const activeDuckDrag = (duck.z <= 0.5 && isLiquidWaterTile(duck.gx, duck.gy)) ? 5.2 : DUCK_DRAG;
            const drag = Math.exp(-activeDuckDrag * subDt);
            duck.vx *= drag;
            duck.vy *= drag;
          }

          const curSpeed = Math.hypot(duck.vx, duck.vy);
          const duckMoveScreenX = getGridVectorScreenX(duck.vx, duck.vy);
          if (curSpeed > 0.35 && Math.abs(duckMoveScreenX) > 0.08) {
            duck.facingRight = duckMoveScreenX >= 0;
          }
          if (curSpeed > 0.6) {
            duck.wobble = Math.max(duck.wobble, Math.min(0.45, curSpeed * 0.09));
          }

          if (curSpeed < 0.22) {
            duck.vx = 0;
            duck.vy = 0;
            duck.isMoved = false;
            const safeObs = pushOutsideAllObstacles(duck.gx, duck.gy, 0.1);
            const safeRest = pushToyClearOfRestingDogs(safeObs.gx, safeObs.gy);
            duck.gx = safeRest.gx;
            duck.gy = safeRest.gy;
            duck.targetGx = safeRest.gx;
            duck.targetGy = safeRest.gy;
            if (
              duck.chaser &&
              duck.chaser.onReachToy &&
              duck.chaser.state === 'WALK' &&
              Math.hypot(duck.chaser.targetGx - safeRest.gx, duck.chaser.targetGy - safeRest.gy) > 0.22
            ) {
              duck.chaser.setWalkTarget(safeRest.gx, safeRest.gy);
            }
          }
        } else {
          duck.timer -= dt;
          if (duck.timer <= 0 && deps.getDogs().length > 0) {
            duck.timer = 9.0 + Math.random() * 6.0;
            const eligible = deps.getDogs().filter(isEligibleForToy);
            if (eligible.length > 0) {
              const walker = eligible[Math.floor(Math.random() * eligible.length)];
              dispatchDogToToy(walker, 'duck', 0);
            }
          }
        }
      }

  }

  return { stepToys };
}
