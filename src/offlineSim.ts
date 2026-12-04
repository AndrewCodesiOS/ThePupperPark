/**
 * Pure chronological offline timeline and Pack Mood evolution engine for PupperPark.
 * Partitions an away interval [startMs, endMs] at every exact state boundary:
 *   - Hourly weather cycle transitions (Sunny, Windy, Gentle Rain, Heavy Rain, Twilight, Snow, Aurora)
 *   - Active treat expiration timestamps (Pup Cup, Feast, Bacon, Kong, XP Biscuit, Happy Snaps)
 *   - Fresh Toy expiration timestamps (Tennis Ball, Frisbee, Rubber Duck)
 *   - Treat-appetite care transitions (Satisfied -> Getting Hungry -> Craving Treats)
 *   - Pack Mood tier threshold crossings (Ecstatic / Joyful / Happy / Cozy)
 *
 * Kept DOM-free and side-effect-free so runtime offline settlement and Vitest
 * parity suites share a single deterministic source of truth.
 */

import { getHourBucket, getWeatherIdForHour, isFullMoonDay, type WeatherId } from './weather';

export const OVERNIGHT_REST_START_HOUR = 22; // 10:00 PM local time
export const OVERNIGHT_REST_END_HOUR = 7;    // 7:00 AM local time

/** True when `tsMs` falls inside local Overnight Rest hours (10:00 PM – 7:00 AM). */
export function isOvernightRestAt(tsMs: number): boolean {
  const hour = new Date(tsMs).getHours();
  return hour >= OVERNIGHT_REST_START_HOUR || hour < OVERNIGHT_REST_END_HOUR;
}

/**
 * Computes milliseconds elapsed between `fromMs` and `toMs` EXCLUDING
 * Overnight Rest hours (10:00 PM – 7:00 AM local time).
 */
export function computeAwakeElapsedMs(fromMs: number, toMs: number): number {
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs) return 0;
  const span = toMs - fromMs;
  if (span > 365 * 86_400_000) {
    return span * ((OVERNIGHT_REST_START_HOUR - OVERNIGHT_REST_END_HOUR) / 24);
  }
  const startDate = new Date(fromMs);
  const endDate = new Date(toMs);
  const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const lastDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  let awakeMs = 0;
  while (cursor.getTime() <= lastDay.getTime()) {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const d = cursor.getDate();
    const awakeStart = new Date(y, m, d, OVERNIGHT_REST_END_HOUR, 0, 0, 0).getTime();
    const awakeEnd = new Date(y, m, d, OVERNIGHT_REST_START_HOUR, 0, 0, 0).getTime();
    const lo = Math.max(fromMs, awakeStart);
    const hi = Math.min(toMs, awakeEnd);
    if (hi > lo) {
      awakeMs += hi - lo;
    }
    cursor.setDate(d + 1);
  }
  return awakeMs;
}

/**
 * Finds the exact timestamp at which `targetAwakeMs` of non-overnight time
 * has elapsed after `anchorMs`, skipping local Overnight Rest (10 PM – 7 AM).
 */
export function addAwakeMs(anchorMs: number, targetAwakeMs: number): number {
  if (!Number.isFinite(anchorMs) || !Number.isFinite(targetAwakeMs) || targetAwakeMs <= 0) {
    return anchorMs;
  }
  const startDate = new Date(anchorMs);
  const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  let rem = targetAwakeMs;
  for (let dayOffset = 0; dayOffset < 60; dayOffset++) {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const d = cursor.getDate();
    const awakeStart = new Date(y, m, d, OVERNIGHT_REST_END_HOUR, 0, 0, 0).getTime();
    const awakeEnd = new Date(y, m, d, OVERNIGHT_REST_START_HOUR, 0, 0, 0).getTime();
    const segStart = Math.max(anchorMs, awakeStart);
    if (segStart < awakeEnd) {
      const avail = awakeEnd - segStart;
      if (rem <= avail) {
        return segStart + rem;
      }
      rem -= avail;
    }
    cursor.setDate(d + 1);
  }
  return anchorMs + targetAwakeMs;
}

function collectOvernightRestBoundaries(startMs: number, endMs: number): number[] {
  const out: number[] = [];
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return out;
  const startDate = new Date(startMs);
  const endDate = new Date(endMs);
  const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const lastDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  let safety = 0;
  while (cursor.getTime() <= lastDay.getTime() && safety < 400) {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const d = cursor.getDate();
    const wakeTs = new Date(y, m, d, OVERNIGHT_REST_END_HOUR, 0, 0, 0).getTime();
    const restTs = new Date(y, m, d, OVERNIGHT_REST_START_HOUR, 0, 0, 0).getTime();
    if (wakeTs > startMs + EPS_MS && wakeTs < endMs - EPS_MS) out.push(wakeTs);
    if (restTs > startMs + EPS_MS && restTs < endMs - EPS_MS) out.push(restTs);
    cursor.setDate(d + 1);
    safety += 1;
  }
  return out;
}

function collectLocalMidnightBoundaries(startMs: number, endMs: number): number[] {
  const out: number[] = [];
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return out;
  const startDate = new Date(startMs);
  const endDate = new Date(endMs);
  const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + 1, 0, 0, 0, 0);
  const lastDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 0, 0, 0, 0);
  let safety = 0;
  while (cursor.getTime() <= lastDay.getTime() && safety < 400) {
    const midnightTs = cursor.getTime();
    if (midnightTs > startMs + EPS_MS && midnightTs < endMs - EPS_MS) {
      out.push(midnightTs);
    }
    cursor.setDate(cursor.getDate() + 1);
    safety += 1;
  }
  return out;
}

export type TreatAppetiteState = 'satisfied' | 'hungry' | 'craving';

export interface TreatAppetiteThresholds {
  satisfiedMs: number;
  hungryMs: number;
  hungryDecayMult: number;
  cravingDecayMult: number;
  cravingFloorDrop: number;
}

export interface TreatAppetiteInfo {
  state: TreatAppetiteState;
  decayMult: number;
  floorDrop: number;
  msSinceTreat: number;
}

export interface OfflineTreatCareConfig extends TreatAppetiteThresholds {
  lastTreatAtMs: number;
  minCravingFloor: number;
  floorRecoveryPerSec: number;
}

export interface OfflineTreatRemainingSec {
  cup: number;
  feast: number;
  bacon: number;
  kong: number;
  xp: number;
}

export interface OfflineTimelineInput {
  startMs: number;
  endMs: number;
  initialMood: number;
  moodCap: number;
  ecstaticUnlocked: boolean;
  moodDecayMult: number;
  ecstaticDecorDecayMult: number;
  ecstaticAwayFullHours: number;
  awayFullDecayHours: number;
  treatTricklePerSec: number;
  treatRemainingSec: OfflineTreatRemainingSec;
  freeSnapsUntil?: number;
  freshBallUntil: number;
  freshFrisbeeUntil: number;
  freshDuckUntil: number;
  getCozyFloorAt: (tsMs: number) => number;
  treatCare?: OfflineTreatCareConfig;
  /** Pause mood decay & hunger progression during local 10:00 PM – 7:00 AM Overnight Rest (defaults to true). */
  pauseOvernightRest?: boolean;
}

export interface OfflineTimelineSlice {
  startMs: number;
  endMs: number;
  durationSec: number;
  midMs: number;
  weatherId: WeatherId;
  fullMoonActive: boolean;
  overnightRest: boolean;
  cupActive: boolean;
  feastActive: boolean;
  baconActive: boolean;
  kongActive: boolean;
  xpTreatActive: boolean;
  freeSnapsActive: boolean;
  freshBallActive: boolean;
  freshFrisbeeActive: boolean;
  freshDuckActive: boolean;
  cozyFloor: number;
  effectiveFloor: number;
  appetiteState: TreatAppetiteState;
  moodStart: number;
  moodMid: number;
  moodEnd: number;
}

export interface OfflineTimelineResult {
  slices: OfflineTimelineSlice[];
  endMood: number;
  endLastTreatAtMs: number;
}

const EPS_MS = 1;
const EPS_MOOD = 1e-6;
const ECSTATIC_ROUND_THRESHOLD = 89.5; // Math.round(v) >= 90 triggers Ecstatic tier
const MAX_HAPPINESS_ROUND_THRESHOLD = 99.5; // Math.round(v) >= 100 triggers Max Happiness tier

/**
 * Shared appetite-state classifier used identically by live park care and offline simulation.
 */
export function getTreatAppetiteInfo(
  msSinceTreat: number,
  hasActiveShopTreat: boolean,
  thresholds: TreatAppetiteThresholds
): TreatAppetiteInfo {
  const safeMs = hasActiveShopTreat ? 0 : Math.max(0, Number.isFinite(msSinceTreat) ? msSinceTreat : 0);
  if (hasActiveShopTreat || safeMs < thresholds.satisfiedMs) {
    return {
      state: 'satisfied',
      decayMult: 1,
      floorDrop: 0,
      msSinceTreat: safeMs
    };
  }
  if (safeMs < thresholds.hungryMs) {
    return {
      state: 'hungry',
      decayMult: Math.max(1, thresholds.hungryDecayMult),
      floorDrop: 0,
      msSinceTreat: safeMs
    };
  }
  return {
    state: 'craving',
    decayMult: Math.max(1, thresholds.cravingDecayMult),
    floorDrop: Math.max(0, thresholds.cravingFloorDrop),
    msSinceTreat: safeMs
  };
}

function clampMood(val: number, floor: number, cap: number): number {
  const safeCap = Math.max(0, cap);
  const safeFloor = Math.max(0, Math.min(safeCap, floor));
  if (!Number.isFinite(val)) return safeFloor;
  return Math.max(safeFloor, Math.min(safeCap, val));
}

function resolveEffectiveFloor(
  cozyFloor: number,
  moodCap: number,
  floorDrop: number,
  minCravingFloor: number
): number {
  const safeCap = Math.max(0, moodCap);
  const safeCozy = Math.max(0, Math.min(safeCap, cozyFloor));
  if (floorDrop <= 0) return safeCozy;
  const minFloor = Math.min(safeCozy, Math.max(0, minCravingFloor));
  return Math.max(minFloor, safeCozy - floorDrop);
}

/**
 * Build chronological sub-slices across [startMs, endMs] where weather, active treats,
 * Happy Snaps, Fresh Toy states, appetite care state, Cozy Floor, and Pack Mood tier
 * are each strictly constant within a slice.
 */
export function buildOfflineTimelineSlices(input: OfflineTimelineInput): OfflineTimelineResult {
  const startMs = Number(input.startMs) || 0;
  const endMs = Number(input.endMs) || startMs;
  const treatCare = input.treatCare;
  const initialLastTreatAtMs = treatCare
    ? (Number.isFinite(treatCare.lastTreatAtMs) && treatCare.lastTreatAtMs > 0 ? treatCare.lastTreatAtMs : startMs)
    : startMs;

  const startCozyFloor = Math.max(0, Math.min(input.moodCap, input.getCozyFloorAt(startMs)));
  let curMood = treatCare
    ? clampMood(
        input.initialMood,
        Math.min(startCozyFloor, Math.max(0, treatCare.minCravingFloor)),
        input.moodCap
      )
    : clampMood(input.initialMood, startCozyFloor, input.moodCap);

  if (endMs <= startMs + EPS_MS) {
    return { slices: [], endMood: curMood, endLastTreatAtMs: initialLastTreatAtMs };
  }

  const cupUntil = startMs + Math.max(0, Number(input.treatRemainingSec.cup) || 0) * 1000;
  const feastUntil = startMs + Math.max(0, Number(input.treatRemainingSec.feast) || 0) * 1000;
  const baconUntil = startMs + Math.max(0, Number(input.treatRemainingSec.bacon) || 0) * 1000;
  const kongUntil = startMs + Math.max(0, Number(input.treatRemainingSec.kong) || 0) * 1000;
  const xpUntil = startMs + Math.max(0, Number(input.treatRemainingSec.xp) || 0) * 1000;
  const freeSnapsUntil = Number.isFinite(input.freeSnapsUntil) ? Number(input.freeSnapsUntil) : 0;

  const maxActiveTreatUntil = Math.max(startMs, cupUntil, feastUntil, baconUntil, kongUntil, xpUntil, freeSnapsUntil);
  // While any treat (including Happy Snaps) is active, the pack stays continuously fed until the last treat expires.
  const appetiteAnchorMs = maxActiveTreatUntil > startMs + EPS_MS
    ? Math.max(initialLastTreatAtMs, maxActiveTreatUntil)
    : initialLastTreatAtMs;

  const pauseOvernightRest = input.pauseOvernightRest !== false;
  const rawBoundaries: number[] = [startMs, endMs];

  // Hourly boundaries capture every deterministic weather transition
  let hourCursor = (getHourBucket(startMs) + 1) * 3_600_000;
  while (hourCursor < endMs - EPS_MS) {
    if (hourCursor > startMs + EPS_MS) {
      rawBoundaries.push(hourCursor);
    }
    hourCursor += 3_600_000;
  }

  // Exact local midnight boundaries capture all-day Full Moon transitions cleanly in every timezone
  for (const midnightTs of collectLocalMidnightBoundaries(startMs, endMs)) {
    rawBoundaries.push(midnightTs);
  }

  // Exact local 10:00 PM / 7:00 AM Overnight Rest boundaries (handles all timezones & DST)
  if (pauseOvernightRest) {
    for (const restTs of collectOvernightRestBoundaries(startMs, endMs)) {
      rawBoundaries.push(restTs);
    }
  }

  // Treat expiration, Happy Snaps expiration, Fresh Toy expiration & appetite transition boundaries
  const eventTsList = [
    cupUntil,
    feastUntil,
    baconUntil,
    kongUntil,
    xpUntil,
    freeSnapsUntil,
    input.freshBallUntil,
    input.freshFrisbeeUntil,
    input.freshDuckUntil
  ];
  if (treatCare) {
    eventTsList.push(
      pauseOvernightRest ? addAwakeMs(appetiteAnchorMs, treatCare.satisfiedMs) : appetiteAnchorMs + treatCare.satisfiedMs,
      pauseOvernightRest ? addAwakeMs(appetiteAnchorMs, treatCare.hungryMs) : appetiteAnchorMs + treatCare.hungryMs
    );
  }
  for (const ts of eventTsList) {
    if (Number.isFinite(ts) && ts > startMs + EPS_MS && ts < endMs - EPS_MS) {
      rawBoundaries.push(ts);
    }
  }

  rawBoundaries.sort((a, b) => a - b);
  const coarseBounds: number[] = [rawBoundaries[0]];
  for (let i = 1; i < rawBoundaries.length; i++) {
    if (rawBoundaries[i] - coarseBounds[coarseBounds.length - 1] > EPS_MS) {
      coarseBounds.push(rawBoundaries[i]);
    }
  }
  if (coarseBounds[coarseBounds.length - 1] < endMs) {
    coarseBounds[coarseBounds.length - 1] = endMs;
  }

  const slices: OfflineTimelineSlice[] = [];
  const moodDecayMult = Math.max(0, Number(input.moodDecayMult) || 0);
  const ecstaticDecorDecayMult = Math.max(0, Number(input.ecstaticDecorDecayMult) || 0);
  const ecstaticAwayFullSec = Math.max(1, (Number(input.ecstaticAwayFullHours) || 1) * 3600);
  const awayFullDecaySec = Math.max(1, (Number(input.awayFullDecayHours) || 9) * 3600);
  const treatTricklePerSec = Math.max(0, Number(input.treatTricklePerSec) || 0);

  let lastFedAtMs = initialLastTreatAtMs;

  for (let i = 0; i < coarseBounds.length - 1; i++) {
    const segStart = coarseBounds[i];
    const segEnd = coarseBounds[i + 1];
    if (segEnd - segStart <= EPS_MS) continue;

    const segMid = (segStart + segEnd) * 0.5;
    const weatherId = getWeatherIdForHour(getHourBucket(segMid));
    const fullMoonActive = isFullMoonDay(segMid);
    const overnightRest = pauseOvernightRest && isOvernightRestAt(segMid);
    const cupActive = segMid < cupUntil;
    const feastActive = segMid < feastUntil;
    const baconActive = segMid < baconUntil;
    const kongActive = segMid < kongUntil;
    const xpTreatActive = segMid < xpUntil;
    const freeSnapsActive = freeSnapsUntil > segMid;
    const activeTreatCount =
      (cupActive ? 1 : 0) +
      (feastActive ? 1 : 0) +
      (baconActive ? 1 : 0) +
      (kongActive ? 1 : 0) +
      (xpTreatActive ? 1 : 0) +
      (freeSnapsActive ? 1 : 0);

    if (activeTreatCount > 0) {
      lastFedAtMs = Math.max(lastFedAtMs, segEnd);
    }

    const freshBallActive = Number.isFinite(input.freshBallUntil) && input.freshBallUntil > segMid;
    const freshFrisbeeActive = Number.isFinite(input.freshFrisbeeUntil) && input.freshFrisbeeUntil > segMid;
    const freshDuckActive = Number.isFinite(input.freshDuckUntil) && input.freshDuckUntil > segMid;

    const cozyFloor = Math.max(0, Math.min(input.moodCap, input.getCozyFloorAt(segMid)));
    const unfedElapsedMs = pauseOvernightRest
      ? computeAwakeElapsedMs(lastFedAtMs, segMid)
      : Math.max(0, segMid - lastFedAtMs);
    const appetite: TreatAppetiteInfo = treatCare
      ? getTreatAppetiteInfo(unfedElapsedMs, activeTreatCount > 0, treatCare)
      : { state: 'satisfied', decayMult: 1, floorDrop: 0, msSinceTreat: 0 };
    const effectiveFloor = treatCare
      ? resolveEffectiveFloor(cozyFloor, input.moodCap, appetite.floorDrop, treatCare.minCravingFloor)
      : cozyFloor;

    if (!treatCare && curMood < cozyFloor) {
      curMood = cozyFloor;
    } else if (curMood > input.moodCap) {
      curMood = input.moodCap;
    }

    const pushSlice = (t0: number, t1: number, m0: number, m1: number): void => {
      if (t1 - t0 <= EPS_MS) return;
      slices.push({
        startMs: t0,
        endMs: t1,
        durationSec: (t1 - t0) / 1000,
        midMs: (t0 + t1) * 0.5,
        weatherId,
        fullMoonActive,
        overnightRest,
        cupActive,
        feastActive,
        baconActive,
        kongActive,
        xpTreatActive,
        freeSnapsActive,
        freshBallActive,
        freshFrisbeeActive,
        freshDuckActive,
        cozyFloor,
        effectiveFloor,
        appetiteState: appetite.state,
        moodStart: m0,
        moodMid: (m0 + m1) * 0.5,
        moodEnd: m1
      });
    };

    let tCursor = segStart;
    if (activeTreatCount > 0) {
      // Mirrors live play: active shop treats trickle Pack Mood upward and pause decay
      const upPerSec = Math.min(0.45, activeTreatCount * treatTricklePerSec);
      const upThresholds: number[] = [50, 70];
      if (input.ecstaticUnlocked) upThresholds.push(ECSTATIC_ROUND_THRESHOLD);
      if (input.moodCap >= 100) upThresholds.push(MAX_HAPPINESS_ROUND_THRESHOLD);
      upThresholds.push(input.moodCap);

      while (tCursor < segEnd - EPS_MS) {
        const remSec = (segEnd - tCursor) / 1000;
        if (upPerSec <= 0 || curMood >= input.moodCap - EPS_MOOD) {
          pushSlice(tCursor, segEnd, curMood, curMood);
          tCursor = segEnd;
          break;
        }
        let nextTarget = input.moodCap;
        for (const th of upThresholds) {
          if (th > curMood + EPS_MOOD && th < nextTarget) {
            nextTarget = th;
          }
        }
        const secToTarget = (nextTarget - curMood) / upPerSec;
        if (secToTarget >= remSec) {
          const endM = Math.min(input.moodCap, curMood + upPerSec * remSec);
          pushSlice(tCursor, segEnd, curMood, endM);
          curMood = endM;
          tCursor = segEnd;
        } else {
          const tNext = tCursor + secToTarget * 1000;
          pushSlice(tCursor, tNext, curMood, nextTarget);
          curMood = nextTarget;
          tCursor = tNext;
        }
      }
    } else if (treatCare && curMood < effectiveFloor - EPS_MOOD) {
      // Mirrors live play: when mood is below the active floor (e.g. fed after craving), warm smoothly back up
      const recoverPerSec = Math.max(0, Number(treatCare.floorRecoveryPerSec) || 0);
      const upThresholds: number[] = [50, 70, effectiveFloor];
      while (tCursor < segEnd - EPS_MS) {
        const remSec = (segEnd - tCursor) / 1000;
        if (recoverPerSec <= 0 || curMood >= effectiveFloor - EPS_MOOD) {
          const flatMood = Math.min(input.moodCap, curMood);
          pushSlice(tCursor, segEnd, flatMood, flatMood);
          curMood = flatMood;
          tCursor = segEnd;
          break;
        }
        let nextTarget = effectiveFloor;
        for (const th of upThresholds) {
          if (th > curMood + EPS_MOOD && th < nextTarget) {
            nextTarget = th;
          }
        }
        const secToTarget = (nextTarget - curMood) / recoverPerSec;
        if (secToTarget >= remSec) {
          const endM = Math.min(effectiveFloor, curMood + recoverPerSec * remSec);
          pushSlice(tCursor, segEnd, curMood, endM);
          curMood = endM;
          tCursor = segEnd;
        } else {
          const tNext = tCursor + secToTarget * 1000;
          pushSlice(tCursor, tNext, curMood, nextTarget);
          curMood = nextTarget;
          tCursor = tNext;
        }
      }
    } else if (overnightRest) {
      // Overnight Rest (10:00 PM – 7:00 AM local time): zero mood decay & zero hunger progression
      pushSlice(segStart, segEnd, curMood, curMood);
    } else {
      // Mirrors away cooling: Ecstatic buffer (>90) cools at Ecstatic rate, then below 90 cools toward effectiveFloor
      const ecstaticCoolPerSec =
        (10 / ecstaticAwayFullSec) * ecstaticDecorDecayMult * moodDecayMult * appetite.decayMult;
      const below90Span = Math.max(0, 90 - cozyFloor);
      const below90CoolPerSec =
        (below90Span / awayFullDecaySec) * moodDecayMult * appetite.decayMult;

      // Phase 1: Above 90 (Ecstatic zone, split cleanly at 99.5% Max Happiness boundary)
      const ecstaticFloorTarget = Math.max(90, effectiveFloor);
      const ecstaticThresholds: number[] = [ecstaticFloorTarget];
      if (input.moodCap >= 100 && MAX_HAPPINESS_ROUND_THRESHOLD > ecstaticFloorTarget + EPS_MOOD) {
        ecstaticThresholds.push(MAX_HAPPINESS_ROUND_THRESHOLD);
      }
      while (curMood > ecstaticFloorTarget + EPS_MOOD && tCursor < segEnd - EPS_MS) {
        const remSec = (segEnd - tCursor) / 1000;
        if (ecstaticCoolPerSec <= 0) {
          pushSlice(tCursor, segEnd, curMood, curMood);
          tCursor = segEnd;
          break;
        }
        let nextTarget = ecstaticFloorTarget;
        for (const th of ecstaticThresholds) {
          if (th < curMood - EPS_MOOD && th > nextTarget) {
            nextTarget = th;
          }
        }
        const secToTarget = (curMood - nextTarget) / ecstaticCoolPerSec;
        if (secToTarget >= remSec) {
          const endM = Math.max(nextTarget, curMood - ecstaticCoolPerSec * remSec);
          pushSlice(tCursor, segEnd, curMood, endM);
          curMood = endM;
          tCursor = segEnd;
        } else {
          const tNext = tCursor + secToTarget * 1000;
          pushSlice(tCursor, tNext, curMood, nextTarget);
          curMood = nextTarget;
          tCursor = tNext;
        }
      }

      // Phase 2: 90 down to effectiveFloor (split at exact tier boundaries 89.5, 70, 50, cozyFloor, effectiveFloor)
      const downThresholds: number[] = [];
      if (input.ecstaticUnlocked) downThresholds.push(ECSTATIC_ROUND_THRESHOLD);
      downThresholds.push(70, 50, cozyFloor, effectiveFloor);

      while (tCursor < segEnd - EPS_MS) {
        const remSec = (segEnd - tCursor) / 1000;
        if (curMood <= effectiveFloor + EPS_MOOD || below90CoolPerSec <= 0) {
          const flatMood = Math.max(effectiveFloor, curMood);
          pushSlice(tCursor, segEnd, flatMood, flatMood);
          curMood = flatMood;
          tCursor = segEnd;
          break;
        }
        let nextTarget = effectiveFloor;
        for (const th of downThresholds) {
          if (th < curMood - EPS_MOOD && th > nextTarget) {
            nextTarget = th;
          }
        }
        const secToTarget = (curMood - nextTarget) / below90CoolPerSec;
        if (secToTarget >= remSec) {
          const endM = Math.max(effectiveFloor, curMood - below90CoolPerSec * remSec);
          pushSlice(tCursor, segEnd, curMood, endM);
          curMood = endM;
          tCursor = segEnd;
        } else {
          const tNext = tCursor + secToTarget * 1000;
          pushSlice(tCursor, tNext, curMood, nextTarget);
          curMood = nextTarget;
          tCursor = tNext;
        }
      }
    }
  }

  const endCozyFloor = Math.max(0, Math.min(input.moodCap, input.getCozyFloorAt(endMs)));
  const endMinFloor = treatCare
    ? Math.min(endCozyFloor, Math.max(0, treatCare.minCravingFloor))
    : endCozyFloor;

  return {
    slices,
    endMood: clampMood(curMood, endMinFloor, input.moodCap),
    endLastTreatAtMs: lastFedAtMs
  };
}
