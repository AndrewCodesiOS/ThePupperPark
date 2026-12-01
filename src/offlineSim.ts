/**
 * Pure chronological offline timeline and Pack Mood evolution engine for PupperPark.
 * Partitions an away interval [startMs, endMs] at every exact state boundary:
 *   - Hourly weather cycle transitions (Sunny, Windy, Gentle Rain, Heavy Rain, Twilight, Snow, Aurora)
 *   - Active treat expiration timestamps (Pup Cup, Feast, Bacon, Kong, XP Biscuit)
 *   - Fresh Toy expiration timestamps (Tennis Ball, Frisbee, Rubber Duck)
 *   - Pack Mood tier threshold crossings (Ecstatic / Joyful / Happy / Cozy)
 *
 * Kept DOM-free and side-effect-free so runtime offline settlement and Vitest
 * parity suites share a single deterministic source of truth.
 */

import { getHourBucket, getWeatherIdForHour, type WeatherId } from './weather';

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
  freshBallUntil: number;
  freshFrisbeeUntil: number;
  freshDuckUntil: number;
  getCozyFloorAt: (tsMs: number) => number;
}

export interface OfflineTimelineSlice {
  startMs: number;
  endMs: number;
  durationSec: number;
  midMs: number;
  weatherId: WeatherId;
  cupActive: boolean;
  feastActive: boolean;
  baconActive: boolean;
  kongActive: boolean;
  xpTreatActive: boolean;
  freshBallActive: boolean;
  freshFrisbeeActive: boolean;
  freshDuckActive: boolean;
  cozyFloor: number;
  moodStart: number;
  moodMid: number;
  moodEnd: number;
}

export interface OfflineTimelineResult {
  slices: OfflineTimelineSlice[];
  endMood: number;
}

const EPS_MS = 1;
const EPS_MOOD = 1e-6;
const ECSTATIC_ROUND_THRESHOLD = 89.5; // Math.round(v) >= 90 triggers Ecstatic tier
const MAX_HAPPINESS_ROUND_THRESHOLD = 99.5; // Math.round(v) >= 100 triggers Max Happiness tier

function clampMood(val: number, floor: number, cap: number): number {
  const safeCap = Math.max(0, cap);
  const safeFloor = Math.max(0, Math.min(safeCap, floor));
  if (!Number.isFinite(val)) return safeFloor;
  return Math.max(safeFloor, Math.min(safeCap, val));
}

/**
 * Build chronological sub-slices across [startMs, endMs] where weather, active treats,
 * Fresh Toy states, Cozy Floor, and Pack Mood tier are each strictly constant within a slice.
 */
export function buildOfflineTimelineSlices(input: OfflineTimelineInput): OfflineTimelineResult {
  const startMs = Number(input.startMs) || 0;
  const endMs = Number(input.endMs) || startMs;
  const startFloor = input.getCozyFloorAt(startMs);
  let curMood = clampMood(input.initialMood, startFloor, input.moodCap);

  if (endMs <= startMs + EPS_MS) {
    return { slices: [], endMood: curMood };
  }

  const cupUntil = startMs + Math.max(0, Number(input.treatRemainingSec.cup) || 0) * 1000;
  const feastUntil = startMs + Math.max(0, Number(input.treatRemainingSec.feast) || 0) * 1000;
  const baconUntil = startMs + Math.max(0, Number(input.treatRemainingSec.bacon) || 0) * 1000;
  const kongUntil = startMs + Math.max(0, Number(input.treatRemainingSec.kong) || 0) * 1000;
  const xpUntil = startMs + Math.max(0, Number(input.treatRemainingSec.xp) || 0) * 1000;

  const rawBoundaries: number[] = [startMs, endMs];

  // Hourly boundaries capture every deterministic weather transition
  let hourCursor = (getHourBucket(startMs) + 1) * 3_600_000;
  while (hourCursor < endMs - EPS_MS) {
    if (hourCursor > startMs + EPS_MS) {
      rawBoundaries.push(hourCursor);
    }
    hourCursor += 3_600_000;
  }

  // Treat expiration & Fresh Toy expiration boundaries
  const eventTsList = [
    cupUntil,
    feastUntil,
    baconUntil,
    kongUntil,
    xpUntil,
    input.freshBallUntil,
    input.freshFrisbeeUntil,
    input.freshDuckUntil
  ];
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
  const ecstaticAwayFullSec = Math.max(1, (Number(input.ecstaticAwayFullHours) || 1.5) * 3600);
  const awayFullDecaySec = Math.max(1, (Number(input.awayFullDecayHours) || 18) * 3600);
  const treatTricklePerSec = Math.max(0, Number(input.treatTricklePerSec) || 0);

  for (let i = 0; i < coarseBounds.length - 1; i++) {
    const segStart = coarseBounds[i];
    const segEnd = coarseBounds[i + 1];
    if (segEnd - segStart <= EPS_MS) continue;

    const segMid = (segStart + segEnd) * 0.5;
    const weatherId = getWeatherIdForHour(getHourBucket(segMid));
    const cupActive = segMid < cupUntil;
    const feastActive = segMid < feastUntil;
    const baconActive = segMid < baconUntil;
    const kongActive = segMid < kongUntil;
    const xpTreatActive = segMid < xpUntil;
    const activeTreatCount =
      (cupActive ? 1 : 0) +
      (feastActive ? 1 : 0) +
      (baconActive ? 1 : 0) +
      (kongActive ? 1 : 0) +
      (xpTreatActive ? 1 : 0);

    const freshBallActive = Number.isFinite(input.freshBallUntil) && input.freshBallUntil > segMid;
    const freshFrisbeeActive = Number.isFinite(input.freshFrisbeeUntil) && input.freshFrisbeeUntil > segMid;
    const freshDuckActive = Number.isFinite(input.freshDuckUntil) && input.freshDuckUntil > segMid;

    const cozyFloor = Math.max(0, Math.min(input.moodCap, input.getCozyFloorAt(segMid)));
    if (curMood < cozyFloor) {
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
        cupActive,
        feastActive,
        baconActive,
        kongActive,
        xpTreatActive,
        freshBallActive,
        freshFrisbeeActive,
        freshDuckActive,
        cozyFloor,
        moodStart: m0,
        moodMid: (m0 + m1) * 0.5,
        moodEnd: m1
      });
    };

    let tCursor = segStart;
    if (activeTreatCount > 0) {
      // Mirrors live play: active treats trickle Pack Mood upward and pause decay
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
    } else {
      // Mirrors away cooling: Ecstatic buffer (>90) cools at Ecstatic rate, then below 90 cools toward Cozy Floor
      const ecstaticCoolPerSec = (10 / ecstaticAwayFullSec) * ecstaticDecorDecayMult * moodDecayMult;
      const below90Span = Math.max(0, 90 - cozyFloor);
      const below90CoolPerSec = (below90Span / awayFullDecaySec) * moodDecayMult;

      // Phase 1: Above 90 (Ecstatic zone, split cleanly at 99.5% Max Happiness boundary)
      const ecstaticFloorTarget = Math.max(90, cozyFloor);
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

      // Phase 2: 90 down to Cozy Floor (split at exact tier boundaries 89.5, 70, 50, cozyFloor)
      const downThresholds: number[] = [];
      if (input.ecstaticUnlocked) downThresholds.push(ECSTATIC_ROUND_THRESHOLD);
      downThresholds.push(70, 50, cozyFloor);

      while (tCursor < segEnd - EPS_MS) {
        const remSec = (segEnd - tCursor) / 1000;
        if (curMood <= cozyFloor + EPS_MOOD || below90CoolPerSec <= 0) {
          const flatMood = Math.max(cozyFloor, curMood);
          pushSlice(tCursor, segEnd, flatMood, flatMood);
          curMood = flatMood;
          tCursor = segEnd;
          break;
        }
        let nextTarget = cozyFloor;
        for (const th of downThresholds) {
          if (th < curMood - EPS_MOOD && th > nextTarget) {
            nextTarget = th;
          }
        }
        const secToTarget = (curMood - nextTarget) / below90CoolPerSec;
        if (secToTarget >= remSec) {
          const endM = Math.max(cozyFloor, curMood - below90CoolPerSec * remSec);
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

  const endFloor = input.getCozyFloorAt(endMs);
  return {
    slices,
    endMood: clampMood(curMood, endFloor, input.moodCap)
  };
}
