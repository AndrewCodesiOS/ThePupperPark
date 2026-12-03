import { getLocalDateKey } from './goals';

export type ParkScoreTierId =
  | 'starter'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'star';

export interface ParkScoreTierInfo {
  id: ParkScoreTierId;
  name: string;
  shortName: string;
  minScore: number;
  maxScore: number;
  magicReward: number;
}

export const PARK_SCORE_TIERS: readonly ParkScoreTierInfo[] = [
  { id: 'starter', name: 'Starter Park', shortName: 'Starter', minScore: 0, maxScore: 149, magicReward: 10 },
  { id: 'bronze', name: 'Bronze Park', shortName: 'Bronze', minScore: 150, maxScore: 349, magicReward: 30 },
  { id: 'silver', name: 'Silver Park', shortName: 'Silver', minScore: 350, maxScore: 549, magicReward: 75 },
  { id: 'gold', name: 'Gold Park', shortName: 'Gold', minScore: 550, maxScore: 749, magicReward: 150 },
  { id: 'platinum', name: 'Platinum Park', shortName: 'Platinum', minScore: 750, maxScore: 899, magicReward: 275 },
  { id: 'diamond', name: 'Diamond Park', shortName: 'Diamond', minScore: 900, maxScore: 974, magicReward: 450 },
  { id: 'star', name: 'Star Sanctuary', shortName: 'Star', minScore: 975, maxScore: 1000, magicReward: 650 }
] as const;

export const MAX_PARK_SCORE = 1000;
export const HAPPINESS_SCORE_CAP = 400;
export const FULL_CHECKIN_DAY_POINTS = 20;
export const FULL_CHECKIN_SCORE_CAP = 140;
export const STREAK_BONUS_TABLE: readonly number[] = [0, 0, 15, 30, 50, 70, 90, 110] as const;
export const CARE_PET_CAP = 45;
export const CARE_PET_TARGET = 300;
export const CARE_TREAT_CAP = 80;
export const CARE_TREAT_TARGET = 50;
export const CARE_SNAP_CAP = 0;
export const CARE_SCORE_CAP = 125;
export const GOALS_ITEM_POINTS = 3;
export const GOALS_ITEM_CAP = 90;
export const GOALS_CLEAR_POINTS = 5;
export const GOALS_CLEAR_CAP = 35;
export const GOALS_SCORE_CAP = 125;
export const BEAUTY_SCORE_CAP = 100;

export interface PendingWeeklyParkReward {
  weekKey: string;
  weekLabel: string;
  score: number;
  tierId: ParkScoreTierId;
  tierName: string;
  magicBones: number;
  avgHappiness: number;
  fullCheckInDays: number;
  bestCheckInStreak: number;
  isNewBest: boolean;
}

export interface WeeklyParkScoreState {
  weekKey: string;
  weekStartMs: number;
  moodWeightedSum: number;
  moodTotalSec: number;
  dailyCheckInCounts: Record<string, number>;
  petsCount: number;
  treatsCount: number;
  snapsCount: number;
  completedGoalKeys: string[];
  goalClearDateKeys: string[];
  lastBeautySnapshot: ParkScoreBeautySnapshot;
  pendingWeeklyReward: PendingWeeklyParkReward | null;
}

export interface ParkScoreBeautySnapshot {
  uniqueDecorTypes: number;
  customTileStyles: number;
  customTileCount: number;
  hasGrandManor: boolean;
  christmasLightsLit: boolean;
  parkExpanded: boolean;
}

export interface ParkScoreWeekDayStatus {
  dateKey: string;
  dayShort: string;
  checkIns: number;
  isFull: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface ParkScoreBreakdown {
  totalScore: number;
  tier: ParkScoreTierInfo;
  nextTier: ParkScoreTierInfo | null;
  projectedMagicReward: number;
  avgHappiness: number;
  happinessPoints: number;
  fullCheckInDays: number;
  totalCheckInsThisWeek: number;
  fullCheckInPoints: number;
  bestCheckInStreak: number;
  streakBonusPoints: number;
  petsCount: number;
  petPoints: number;
  treatsCount: number;
  treatPoints: number;
  snapsCount: number;
  snapPoints: number;
  carePoints: number;
  goalsCompleted: number;
  goalClearDays: number;
  goalsPoints: number;
  beautyPoints: number;
  weekDays: ParkScoreWeekDayStatus[];
}

export interface ParkScorePersonalBest {
  highestParkScore: number;
  highestParkScoreTier: ParkScoreTierId;
  highestParkScoreWeekKey: string;
}

export const EMPTY_BEAUTY_SNAPSHOT: ParkScoreBeautySnapshot = {
  uniqueDecorTypes: 0,
  customTileStyles: 0,
  customTileCount: 0,
  hasGrandManor: false,
  christmasLightsLit: false,
  parkExpanded: false
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Local Sunday 00:00:00.000 timestamp for the week containing `nowMs`. */
export function getSundayWeekStartMs(nowMs: number = Date.now()): number {
  const d = new Date(nowMs);
  const sunday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay(), 0, 0, 0, 0);
  return sunday.getTime();
}

/** Local Sunday date key (`YYYY-MM-DD`) for the week containing `nowMs`. */
export function getSundayWeekKey(nowMs: number = Date.now()): string {
  return getLocalDateKey(getSundayWeekStartMs(nowMs));
}

/** Local next Sunday 00:00:00.000 timestamp strictly after `nowMs`. */
export function getNextSundayResetMs(nowMs: number = Date.now()): number {
  const start = new Date(getSundayWeekStartMs(nowMs));
  const next = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7, 0, 0, 0, 0);
  return next.getTime();
}

/** Parse a `YYYY-MM-DD` local date key safely into a local midnight Date. */
export function parseLocalDateKey(dateKey: string): Date | null {
  if (typeof dateKey !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

/** Return the 7 local `YYYY-MM-DD` date keys (Sun through Sat) for a given Sunday week key. */
export function getWeekDateKeys(weekKey: string): string[] {
  const start = parseLocalDateKey(weekKey) ?? new Date(getSundayWeekStartMs(Date.now()));
  const keys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 0, 0, 0, 0);
    keys.push(getLocalDateKey(d.getTime()));
  }
  return keys;
}

/** Human-friendly date range label like "Nov 29 – Dec 5". */
export function formatWeekRangeLabel(weekKey: string): string {
  const start = parseLocalDateKey(weekKey);
  if (!start) return weekKey;
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 0, 0, 0, 0);
  const startStr = start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const endStr =
    start.getMonth() === end.getMonth()
      ? String(end.getDate())
      : end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${startStr} – ${endStr}`;
}

/** Format remaining milliseconds until next Sunday reset as compact text like "3d 14h" or "4h 22m". */
export function formatResetCountdown(msRemaining: number): string {
  const clamped = Math.max(0, Math.floor(msRemaining / 1000));
  const days = Math.floor(clamped / 86400);
  const hours = Math.floor((clamped % 86400) / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  return `${Math.max(1, mins)}m`;
}

export function getParkScoreTier(score: number): ParkScoreTierInfo {
  const clamped = Math.max(0, Math.min(MAX_PARK_SCORE, Math.round(Number(score) || 0)));
  for (let i = PARK_SCORE_TIERS.length - 1; i >= 0; i--) {
    if (clamped >= PARK_SCORE_TIERS[i].minScore) {
      return PARK_SCORE_TIERS[i];
    }
  }
  return PARK_SCORE_TIERS[0];
}

export function getNextParkScoreTier(score: number): ParkScoreTierInfo | null {
  const clamped = Math.max(0, Math.min(MAX_PARK_SCORE, Math.round(Number(score) || 0)));
  for (const tier of PARK_SCORE_TIERS) {
    if (clamped < tier.minScore) {
      return tier;
    }
  }
  return null;
}

export function getWeeklyMagicReward(score: number, totalCheckInsThisWeek: number): number {
  const clamped = Math.max(0, Math.min(MAX_PARK_SCORE, Math.round(Number(score) || 0)));
  const tier = getParkScoreTier(clamped);
  if (tier.id === 'starter') {
    return clamped >= 50 || totalCheckInsThisWeek >= 1 ? tier.magicReward : 0;
  }
  return tier.magicReward;
}

export function computeParkBeautyPoints(beauty: ParkScoreBeautySnapshot): number {
  const uniqueDecorPts = Math.min(60, Math.max(0, Math.floor(beauty.uniqueDecorTypes || 0)) * 8);
  const customStylePts = Math.min(10, Math.max(0, Math.floor(beauty.customTileStyles || 0)) * 2);
  const customCountPts = Math.min(10, Math.floor(Math.max(0, Math.floor(beauty.customTileCount || 0)) / 3));
  const manorPts = beauty.hasGrandManor ? 10 : 0;
  const lightsPts = beauty.christmasLightsLit ? 5 : 0;
  const expandPts = beauty.parkExpanded ? 5 : 0;
  return Math.min(BEAUTY_SCORE_CAP, uniqueDecorPts + customStylePts + customCountPts + manorPts + lightsPts + expandPts);
}

export function computeConsecutiveFullCheckInStreak(
  dailyCheckInCounts: Record<string, number>,
  weekKey: string
): { fullDays: number; bestStreak: number; streakBonusPoints: number } {
  const weekKeys = getWeekDateKeys(weekKey);
  let fullDays = 0;
  let currentStreak = 0;
  let bestStreak = 0;
  for (const dk of weekKeys) {
    const count = Math.max(0, Math.floor(Number(dailyCheckInCounts[dk]) || 0));
    if (count >= 3) {
      fullDays += 1;
      currentStreak += 1;
      if (currentStreak > bestStreak) {
        bestStreak = currentStreak;
      }
    } else {
      currentStreak = 0;
    }
  }
  const idx = Math.max(0, Math.min(STREAK_BONUS_TABLE.length - 1, bestStreak));
  return {
    fullDays,
    bestStreak,
    streakBonusPoints: STREAK_BONUS_TABLE[idx]
  };
}

export function createEmptyWeeklyParkScoreState(
  nowMs: number = Date.now(),
  beauty: ParkScoreBeautySnapshot = EMPTY_BEAUTY_SNAPSHOT,
  pendingWeeklyReward: PendingWeeklyParkReward | null = null
): WeeklyParkScoreState {
  const weekStartMs = getSundayWeekStartMs(nowMs);
  return {
    weekKey: getLocalDateKey(weekStartMs),
    weekStartMs,
    moodWeightedSum: 0,
    moodTotalSec: 0,
    dailyCheckInCounts: {},
    petsCount: 0,
    treatsCount: 0,
    snapsCount: 0,
    completedGoalKeys: [],
    goalClearDateKeys: [],
    lastBeautySnapshot: { ...beauty },
    pendingWeeklyReward
  };
}

function sanitizeBeautySnapshot(raw: unknown): ParkScoreBeautySnapshot {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_BEAUTY_SNAPSHOT };
  const obj = raw as Record<string, unknown>;
  return {
    uniqueDecorTypes: Math.max(0, Math.floor(Number(obj.uniqueDecorTypes) || 0)),
    customTileStyles: Math.max(0, Math.floor(Number(obj.customTileStyles) || 0)),
    customTileCount: Math.max(0, Math.floor(Number(obj.customTileCount) || 0)),
    hasGrandManor: Boolean(obj.hasGrandManor),
    christmasLightsLit: Boolean(obj.christmasLightsLit),
    parkExpanded: Boolean(obj.parkExpanded)
  };
}

function sanitizePendingReward(raw: unknown): PendingWeeklyParkReward | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.weekKey !== 'string' || !parseLocalDateKey(obj.weekKey)) return null;
  const score = Math.max(0, Math.min(MAX_PARK_SCORE, Math.round(Number(obj.score) || 0)));
  const tier = getParkScoreTier(score);
  const magicBones = Math.max(0, Math.floor(Number(obj.magicBones) || 0));
  if (magicBones <= 0) return null;
  return {
    weekKey: obj.weekKey,
    weekLabel: typeof obj.weekLabel === 'string' && obj.weekLabel.trim() ? obj.weekLabel.trim() : formatWeekRangeLabel(obj.weekKey),
    score,
    tierId: tier.id,
    tierName: tier.name,
    magicBones,
    avgHappiness: Math.max(0, Math.min(100, Number(obj.avgHappiness) || 0)),
    fullCheckInDays: Math.max(0, Math.min(7, Math.floor(Number(obj.fullCheckInDays) || 0))),
    bestCheckInStreak: Math.max(0, Math.min(7, Math.floor(Number(obj.bestCheckInStreak) || 0))),
    isNewBest: Boolean(obj.isNewBest)
  };
}

export function sanitizeWeeklyParkScoreState(
  raw: unknown,
  nowMs: number = Date.now(),
  fallbackBeauty: ParkScoreBeautySnapshot = EMPTY_BEAUTY_SNAPSHOT
): WeeklyParkScoreState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyWeeklyParkScoreState(nowMs, fallbackBeauty, null);
  }
  const obj = raw as Record<string, unknown>;
  const parsedKeyDate = typeof obj.weekKey === 'string' ? parseLocalDateKey(obj.weekKey) : null;
  const weekStartMs = parsedKeyDate
    ? getSundayWeekStartMs(parsedKeyDate.getTime())
    : typeof obj.weekStartMs === 'number' && Number.isFinite(obj.weekStartMs) && obj.weekStartMs > 0
      ? getSundayWeekStartMs(obj.weekStartMs)
      : getSundayWeekStartMs(nowMs);
  const weekKey = getLocalDateKey(weekStartMs);
  const validWeekDates = new Set(getWeekDateKeys(weekKey));

  const dailyCheckInCounts: Record<string, number> = {};
  if (obj.dailyCheckInCounts && typeof obj.dailyCheckInCounts === 'object') {
    Object.entries(obj.dailyCheckInCounts as Record<string, unknown>).forEach(([k, v]) => {
      if (validWeekDates.has(k)) {
        const n = Math.max(0, Math.floor(Number(v) || 0));
        if (n > 0) dailyCheckInCounts[k] = Math.min(20, n);
      }
    });
  }

  const completedGoalSet = new Set<string>();
  if (Array.isArray(obj.completedGoalKeys)) {
    obj.completedGoalKeys.forEach(item => {
      if (typeof item === 'string' && item.includes(':')) {
        const datePart = item.split(':')[0];
        if (validWeekDates.has(datePart)) {
          completedGoalSet.add(item);
        }
      }
    });
  }

  const clearDatesSet = new Set<string>();
  if (Array.isArray(obj.goalClearDateKeys)) {
    obj.goalClearDateKeys.forEach(item => {
      if (typeof item === 'string' && validWeekDates.has(item)) {
        clearDatesSet.add(item);
      }
    });
  }

  const moodTotalSec =
    typeof obj.moodTotalSec === 'number' && Number.isFinite(obj.moodTotalSec) && obj.moodTotalSec >= 0
      ? Math.min(8 * 86400, obj.moodTotalSec)
      : 0;
  const rawWeighted =
    typeof obj.moodWeightedSum === 'number' && Number.isFinite(obj.moodWeightedSum) && obj.moodWeightedSum >= 0
      ? obj.moodWeightedSum
      : 0;
  const moodWeightedSum = Math.min(moodTotalSec * 100, rawWeighted);

  return {
    weekKey,
    weekStartMs,
    moodWeightedSum,
    moodTotalSec,
    dailyCheckInCounts,
    petsCount: Math.max(0, Math.floor(Number(obj.petsCount) || 0)),
    treatsCount:
      Math.max(0, Math.floor(Number(obj.treatsCount) || 0)) +
      Math.max(0, Math.floor(Number(obj.snapsCount) || 0)),
    snapsCount: 0,
    completedGoalKeys: Array.from(completedGoalSet),
    goalClearDateKeys: Array.from(clearDatesSet),
    lastBeautySnapshot: obj.lastBeautySnapshot ? sanitizeBeautySnapshot(obj.lastBeautySnapshot) : { ...fallbackBeauty },
    pendingWeeklyReward: sanitizePendingReward(obj.pendingWeeklyReward)
  };
}

export function computeWeeklyParkScore(
  weeklyState: WeeklyParkScoreState,
  beauty: ParkScoreBeautySnapshot,
  currentHappiness: number,
  nowMs: number = Date.now()
): ParkScoreBreakdown {
  const clampedCurrentHappiness = Math.max(0, Math.min(100, Number(currentHappiness) || 0));
  const avgHappiness =
    weeklyState.moodTotalSec > 0
      ? Math.max(0, Math.min(100, weeklyState.moodWeightedSum / weeklyState.moodTotalSec))
      : clampedCurrentHappiness;
  const happinessPoints = Math.min(HAPPINESS_SCORE_CAP, Math.round((avgHappiness / 100) * HAPPINESS_SCORE_CAP));

  const weekKeys = getWeekDateKeys(weeklyState.weekKey);
  const todayKey = getLocalDateKey(nowMs);
  const weekDateSet = new Set(weekKeys);

  const { fullDays, bestStreak, streakBonusPoints } = computeConsecutiveFullCheckInStreak(
    weeklyState.dailyCheckInCounts,
    weeklyState.weekKey
  );
  const fullCheckInPoints = Math.min(FULL_CHECKIN_SCORE_CAP, fullDays * FULL_CHECKIN_DAY_POINTS);

  let totalCheckInsThisWeek = 0;
  const weekDays: ParkScoreWeekDayStatus[] = weekKeys.map((dk, idx) => {
    const count = Math.max(0, Math.floor(Number(weeklyState.dailyCheckInCounts[dk]) || 0));
    totalCheckInsThisWeek += count;
    return {
      dateKey: dk,
      dayShort: DAY_LABELS[idx],
      checkIns: count,
      isFull: count >= 3,
      isToday: dk === todayKey,
      isFuture: dk > todayKey
    };
  });

  const petsCount = Math.max(0, Math.floor(Number(weeklyState.petsCount) || 0));
  const treatsCount =
    Math.max(0, Math.floor(Number(weeklyState.treatsCount) || 0)) +
    Math.max(0, Math.floor(Number(weeklyState.snapsCount) || 0));
  const snapsCount = 0;
  const petPoints = Math.min(CARE_PET_CAP, Math.floor((petsCount * CARE_PET_CAP) / CARE_PET_TARGET));
  const treatPoints = Math.min(CARE_TREAT_CAP, Math.floor((treatsCount * CARE_TREAT_CAP) / CARE_TREAT_TARGET));
  const snapPoints = 0;
  const carePoints = Math.min(CARE_SCORE_CAP, petPoints + treatPoints);

  const uniqueGoalsInWeek = new Set<string>();
  for (const key of weeklyState.completedGoalKeys) {
    const datePart = key.split(':')[0];
    if (weekDateSet.has(datePart)) uniqueGoalsInWeek.add(key);
  }
  const uniqueClearsInWeek = new Set<string>();
  for (const dk of weeklyState.goalClearDateKeys) {
    if (weekDateSet.has(dk)) uniqueClearsInWeek.add(dk);
  }
  const goalsCompleted = uniqueGoalsInWeek.size;
  const goalClearDays = uniqueClearsInWeek.size;
  const goalsPoints = Math.min(
    GOALS_SCORE_CAP,
    Math.min(GOALS_ITEM_CAP, goalsCompleted * GOALS_ITEM_POINTS) +
      Math.min(GOALS_CLEAR_CAP, goalClearDays * GOALS_CLEAR_POINTS)
  );

  const beautyPoints = computeParkBeautyPoints(beauty);

  const totalScore = Math.min(
    MAX_PARK_SCORE,
    happinessPoints + fullCheckInPoints + streakBonusPoints + carePoints + goalsPoints + beautyPoints
  );
  const tier = getParkScoreTier(totalScore);
  const nextTier = getNextParkScoreTier(totalScore);
  const projectedMagicReward = getWeeklyMagicReward(totalScore, totalCheckInsThisWeek);

  return {
    totalScore,
    tier,
    nextTier,
    projectedMagicReward,
    avgHappiness,
    happinessPoints,
    fullCheckInDays: fullDays,
    totalCheckInsThisWeek,
    fullCheckInPoints,
    bestCheckInStreak: bestStreak,
    streakBonusPoints,
    petsCount,
    petPoints,
    treatsCount,
    treatPoints,
    snapsCount,
    snapPoints,
    carePoints,
    goalsCompleted,
    goalClearDays,
    goalsPoints,
    beautyPoints,
    weekDays
  };
}

export interface IntegrateSegmentResult {
  weeklyState: WeeklyParkScoreState;
  personalBest: ParkScorePersonalBest;
  rolledOver: boolean;
}

function finalizeEndedWeek(
  endingWeek: WeeklyParkScoreState,
  beauty: ParkScoreBeautySnapshot,
  fallbackHappiness: number,
  personalBest: ParkScorePersonalBest
): { nextPending: PendingWeeklyParkReward | null; personalBest: ParkScorePersonalBest } {
  const finalBreakdown = computeWeeklyParkScore(
    endingWeek,
    beauty,
    fallbackHappiness,
    endingWeek.weekStartMs + 6 * 86400 * 1000
  );
  const isNewBest = finalBreakdown.totalScore > personalBest.highestParkScore;
  const nextBest: ParkScorePersonalBest = isNewBest
    ? {
        highestParkScore: finalBreakdown.totalScore,
        highestParkScoreTier: finalBreakdown.tier.id,
        highestParkScoreWeekKey: endingWeek.weekKey
      }
    : personalBest;

  const rewardMagic = finalBreakdown.projectedMagicReward;
  const candidate: PendingWeeklyParkReward | null =
    rewardMagic > 0
      ? {
          weekKey: endingWeek.weekKey,
          weekLabel: formatWeekRangeLabel(endingWeek.weekKey),
          score: finalBreakdown.totalScore,
          tierId: finalBreakdown.tier.id,
          tierName: finalBreakdown.tier.name,
          magicBones: rewardMagic,
          avgHappiness: Math.round(finalBreakdown.avgHappiness * 10) / 10,
          fullCheckInDays: finalBreakdown.fullCheckInDays,
          bestCheckInStreak: finalBreakdown.bestCheckInStreak,
          isNewBest
        }
      : null;

  const prevPending = endingWeek.pendingWeeklyReward;
  let nextPending: PendingWeeklyParkReward | null = prevPending;
  if (candidate) {
    if (!prevPending || candidate.score >= prevPending.score) {
      nextPending = candidate;
    }
  }
  return { nextPending, personalBest: nextBest };
}

/**
 * Integrates a happiness time segment `[startMs, endMs]` (works identically for live frame ticks
 * and offline away slices). Automatically splits across any Sunday 00:00 local boundaries,
 * finalizes ended weeks into `pendingWeeklyReward`, and updates Personal Best.
 */
export function integrateHappinessSegment(
  weeklyState: WeeklyParkScoreState,
  startMs: number,
  endMs: number,
  avgHappiness: number,
  beauty: ParkScoreBeautySnapshot,
  personalBest: ParkScorePersonalBest
): IntegrateSegmentResult {
  const clampedMood = Math.max(0, Math.min(100, Number(avgHappiness) || 0));
  let cur: WeeklyParkScoreState = {
    ...weeklyState,
    lastBeautySnapshot: { ...beauty }
  };
  let best: ParkScorePersonalBest = { ...personalBest };
  let rolledOver = false;

  const safeEnd = Math.max(startMs, endMs);
  let cursor = startMs;

  // If saved state belongs to an earlier week than `startMs`, finalize it cleanly first
  let curNextReset = getNextSundayResetMs(cur.weekStartMs);
  if (cursor >= curNextReset) {
    const finalized = finalizeEndedWeek(cur, beauty, clampedMood, best);
    best = finalized.personalBest;
    cur = createEmptyWeeklyParkScoreState(cursor, beauty, finalized.nextPending);
    rolledOver = true;
    curNextReset = getNextSundayResetMs(cur.weekStartMs);
  }

  let guard = 0;
  while (cursor < safeEnd && guard < 120) {
    guard += 1;
    const segEnd = Math.min(safeEnd, curNextReset);
    const segSec = Math.max(0, (segEnd - cursor) / 1000);
    if (segSec > 0) {
      cur.moodWeightedSum += clampedMood * segSec;
      cur.moodTotalSec += segSec;
    }
    cursor = segEnd;

    if (cursor >= curNextReset) {
      const finalized = finalizeEndedWeek(cur, beauty, clampedMood, best);
      best = finalized.personalBest;
      cur = createEmptyWeeklyParkScoreState(cursor, beauty, finalized.nextPending);
      rolledOver = true;
      curNextReset = getNextSundayResetMs(cur.weekStartMs);
    }
  }

  // Also ensure rollover if `safeEnd === startMs` right at/past Sunday 00:00
  if (safeEnd >= curNextReset) {
    const finalized = finalizeEndedWeek(cur, beauty, clampedMood, best);
    best = finalized.personalBest;
    cur = createEmptyWeeklyParkScoreState(safeEnd, beauty, finalized.nextPending);
    rolledOver = true;
  }

  return {
    weeklyState: cur,
    personalBest: best,
    rolledOver
  };
}
