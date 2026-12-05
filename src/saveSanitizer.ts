/**
 * Pure save JSON parsing, legacy migration, and field sanitization helpers.
 * Extracted so runtime loadGame() and automated Vitest tests validate identical
 * recovery, clamping, and migration guarantees.
 */

import {
  PRESTIGE_BASE_BONUS,
  clampBonesToCap,
  computeOfflineElapsedSeconds,
  getEffectiveBoneCap,
  normalizePrestigeBonus,
  normalizePrestigeLevel
} from './economy';
import { getSafeMaxActiveDogs } from './prestige';
import { OnboardingState, sanitizeOnboardingState } from './onboarding';

export const SAVE_STORAGE_KEY = 'pupperpark_save';
export const CORRUPT_SAVE_BACKUP_KEY = 'pupperpark_save_corrupt_backup';

export interface ParsedSaveResult {
  ok: boolean;
  data: Record<string, unknown> | null;
  error?: string;
}

export type ExtractImportResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string };

/** Sanitize player-controlled display names (dog names, park names) consistently. */
export function sanitizeDisplayName(raw: unknown, fallback: string, maxLen = 24): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, Math.max(1, maxLen));
  return cleaned || fallback;
}

/** Sanitize a finite non-negative number, rejecting NaN, Infinity, and negatives. */
export function sanitizeFiniteNonNegative(raw: unknown, fallback = 0, maxVal?: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return fallback;
  return typeof maxVal === 'number' ? Math.min(maxVal, raw) : raw;
}

/** Sanitize a roster dog level, rejecting NaN/Infinity/negatives and clamping to [1, maxLevel]. */
export function sanitizeRosterLevel(raw: unknown, maxLevel: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 1) return 1;
  return Math.min(Math.max(1, Math.floor(maxLevel)), Math.floor(raw));
}

/** Safely parse a raw save JSON string, rejecting malformed or non-object payloads. */
export function safeParseSaveJson(raw: string | null | undefined): ParsedSaveResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { ok: false, data: null, error: 'Empty save payload' };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, data: null, error: 'Save payload is not a JSON object' };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch (err) {
    return {
      ok: false,
      data: null,
      error: err instanceof Error ? err.message : 'Invalid JSON'
    };
  }
}

/** Validate and unwrap an imported PupperPark JSON save string before touching live state. */
export function extractImportSaveCandidate(rawText: string): ExtractImportResult {
  const parsed = safeParseSaveJson(rawText);
  if (!parsed.ok || !parsed.data) {
    return {
      ok: false,
      error: parsed.error === 'Save payload is not a JSON object'
        ? 'Invalid save structure — file is not a PupperPark backup.'
        : 'Invalid file — please choose a valid PupperPark .json backup.'
    };
  }

  const rootObj = parsed.data;
  const candidate =
    rootObj.app === 'PupperPark' &&
    rootObj.save &&
    typeof rootObj.save === 'object' &&
    !Array.isArray(rootObj.save)
      ? (rootObj.save as Record<string, unknown>)
      : rootObj;

  const looksValid =
    Array.isArray(candidate.roster) ||
    typeof candidate.bones === 'number' ||
    typeof candidate.magicBones === 'number' ||
    Array.isArray(candidate.perks);

  if (!looksValid) {
    return {
      ok: false,
      error: 'This JSON file does not look like a PupperPark save backup.'
    };
  }

  return { ok: true, data: candidate };
}

/**
 * Clamp a "last action" epoch timestamp so a future-dated value (e.g. from device
 * clock rewind) can never cause multi-hour or multi-month cooldown lockouts.
 */
export function clampPastTimestamp(raw: unknown, nowMs: number, fallback = 0): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return fallback;
  const safeNow = Number.isFinite(nowMs) && nowMs > 0 ? nowMs : Date.now();
  return raw > safeNow ? safeNow : raw;
}

/**
 * Clamp a buff expiration epoch timestamp (`*Until`) into `[0, nowMs + maxDurationMs]`
 * so forward clock manipulation cannot create artificially long buff durations.
 */
export function clampFutureUntilTimestamp(raw: unknown, nowMs: number, maxDurationMs: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return 0;
  const safeNow = Number.isFinite(nowMs) && nowMs > 0 ? nowMs : Date.now();
  const safeMax = Number.isFinite(maxDurationMs) && maxDurationMs > 0 ? maxDurationMs : 0;
  if (raw <= safeNow) return 0;
  return Math.min(raw, safeNow + safeMax);
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Return true when `raw` is a canonical YYYY-MM-DD local date key. */
export function isValidDateKey(raw: unknown): raw is string {
  return typeof raw === 'string' && DATE_KEY_PATTERN.test(raw);
}

/**
 * Guard daily rollovers (Daily Goals, Manor Offerings, Check-ins) against device
 * clock rollbacks by holding the effective date key at or above `highestSeenDateKey`.
 */
export function resolveMonotonicDateKey(
  rawTodayKey: string,
  highestSeenDateKey: unknown
): { effectiveDateKey: string; highestSeenDateKey: string; wasRolledBack: boolean } {
  const safeToday = isValidDateKey(rawTodayKey) ? rawTodayKey : '1970-01-01';
  if (isValidDateKey(highestSeenDateKey) && safeToday < highestSeenDateKey) {
    return {
      effectiveDateKey: highestSeenDateKey,
      highestSeenDateKey,
      wasRolledBack: true
    };
  }
  return {
    effectiveDateKey: safeToday,
    highestSeenDateKey: safeToday,
    wasRolledBack: false
  };
}

/** Read a quarantined corrupt save payload from storage, if present. */
export function readQuarantinedCorruptSave(storage: Pick<Storage, 'getItem'>): string | null {
  try {
    const raw = storage.getItem(CORRUPT_SAVE_BACKUP_KEY);
    return typeof raw === 'string' && raw.trim().length > 0 ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Quarantine an unreadable or corrupt save payload into a backup storage key
 * before clearing the active save key so player data is never silently destroyed.
 */
export function quarantineCorruptSave(
  storage: Pick<Storage, 'setItem' | 'removeItem'>,
  rawSave: string,
  error?: unknown
): boolean {
  let backedUp = false;
  try {
    const envelope = JSON.stringify({
      quarantinedAt: Date.now(),
      reason: error instanceof Error ? error.message : String(error ?? 'Unknown load error'),
      rawSave
    });
    storage.setItem(CORRUPT_SAVE_BACKUP_KEY, envelope);
    backedUp = true;
  } catch {
    try {
      storage.setItem(CORRUPT_SAVE_BACKUP_KEY, rawSave);
      backedUp = true;
    } catch {
      backedUp = false;
    }
  }
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
  return backedUp;
}

/** Sanitize prestigeLevel, totalPrestiges, and accumulated prestigeBonusTotal with legacy fallback. */
export function sanitizePrestigeFields(raw: Record<string, unknown>): {
  prestigeLevel: number;
  totalPrestiges: number;
  prestigeBonusTotal: number;
} {
  const prestigeLevel = normalizePrestigeLevel(raw.prestigeLevel);
  const rawTotal = normalizePrestigeLevel(raw.totalPrestiges);
  const hasExplicitBonus =
    typeof raw.prestigeBonusTotal === 'number' &&
    Number.isFinite(raw.prestigeBonusTotal) &&
    raw.prestigeBonusTotal >= 0;
  const prestigeBonusTotal = hasExplicitBonus
    ? normalizePrestigeBonus(raw.prestigeBonusTotal)
    : normalizePrestigeBonus(prestigeLevel * PRESTIGE_BASE_BONUS);
  return {
    prestigeLevel,
    totalPrestiges: Math.max(prestigeLevel, rawTotal),
    prestigeBonusTotal
  };
}

/**
 * Migrate legacy `bench` decor entries into `slide` (Dog Slide) cleanly without
 * losing owned counts or placed positions.
 */
export function migrateLegacyBenchDecor(params: {
  rawInventory: Record<string, unknown> | null | undefined;
  rawPlaced: Array<Record<string, unknown>> | null | undefined;
  maxSlideCount?: number;
}): {
  slideInventoryCount: number;
  placedDecorations: Array<Record<string, unknown>>;
  migratedCount: number;
} {
  const maxSlide = params.maxSlideCount ?? 1;
  const inv = params.rawInventory && typeof params.rawInventory === 'object' ? params.rawInventory : {};
  const legacyBenchOwned = Math.max(0, Math.floor(Number(inv.bench) || 0));
  const currentSlideOwned = Math.max(0, Math.floor(Number(inv.slide) || 0));
  const slideInventoryCount = Math.min(maxSlide, currentSlideOwned + legacyBenchOwned);

  let migratedCount = legacyBenchOwned > 0 ? 1 : 0;
  let slidePlacedSeen = 0;
  const placedDecorations: Array<Record<string, unknown>> = [];

  if (Array.isArray(params.rawPlaced)) {
    for (const item of params.rawPlaced) {
      if (!item || typeof item !== 'object') continue;
      const type = String(item.type || '');
      if (type === 'bench' || type === 'slide') {
        if (type === 'bench') migratedCount += 1;
        if (slidePlacedSeen < maxSlide) {
          slidePlacedSeen += 1;
          placedDecorations.push({ ...item, type: 'slide' });
        }
      } else {
        placedDecorations.push({ ...item });
      }
    }
  }

  return {
    slideInventoryCount: Math.max(slideInventoryCount, slidePlacedSeen),
    placedDecorations,
    migratedCount
  };
}

export interface SanitizedCoreFields {
  prestigeLevel: number;
  totalPrestiges: number;
  prestigeBonusTotal: number;
  boneCap: number;
  bones: number;
  runBonesEarned: number;
  runBoneCapReached: boolean;
  magicBones: number;
  lifetimeBones: number;
  lifetimeMagicBones: number;
  parkExpanded: boolean;
  effectiveMaxDogs: number;
  offlineElapsed: {
    rawElapsedSeconds: number;
    effectiveSeconds: number;
    maxCapSeconds: number;
    wasClockSkewed: boolean;
  };
  onboarding: OnboardingState;
}

/**
 * Sanitize core numeric, prestige, bone-cap, and offline-timestamp fields from a parsed save.
 * Guarantees finite non-negative balances, dynamic Bone cap enforcement, 7-8 Shiny roster safety,
 * and clock-skew-safe offline elapsed computation.
 */
export function sanitizeCoreSaveFields(
  raw: Record<string, unknown>,
  nowMs: number = Date.now()
): SanitizedCoreFields {
  const { prestigeLevel, totalPrestiges, prestigeBonusTotal } = sanitizePrestigeFields(raw);
  const boneCap = getEffectiveBoneCap(prestigeLevel);
  const bones = clampBonesToCap(raw.bones, prestigeLevel);

  const rawMagic = Number(raw.magicBones);
  const magicBones = Number.isFinite(rawMagic) && rawMagic > 0 ? rawMagic : 0;

  const rawLifetimeBones = Number(raw.lifetimeBones);
  const lifetimeBones = Number.isFinite(rawLifetimeBones) && rawLifetimeBones >= 0
    ? Math.max(rawLifetimeBones, bones)
    : bones;

  const rawLifetimeMagic = Number(raw.lifetimeMagicBones);
  const lifetimeMagicBones = Number.isFinite(rawLifetimeMagic) && rawLifetimeMagic >= 0
    ? Math.max(rawLifetimeMagic, magicBones)
    : magicBones;

  const rawRunBones = Number(raw.runBonesEarned);
  const runBonesEarned = Number.isFinite(rawRunBones) && rawRunBones >= 0
    ? Math.max(rawRunBones, bones)
    : (prestigeLevel === 0 ? lifetimeBones : bones);

  const runBoneCapReached = typeof raw.runBoneCapReached === 'boolean'
    ? raw.runBoneCapReached || bones >= boneCap
    : (prestigeLevel === 0 && Boolean(raw.boneCapEverShown)) || bones >= boneCap;

  const parkExpanded = Boolean(raw.parkExpanded);
  const rosterLen = Array.isArray(raw.roster) ? raw.roster.length : 0;
  const shinyCount = Array.isArray(raw.roster)
    ? raw.roster.filter(d => Boolean(d && typeof d === 'object' && (d as Record<string, unknown>).isShiny)).length
    : 0;

  // Preserve carried Shiny Dogs even if they exceed base 6 slots on a newly prestiged 7x7 park
  const effectiveMaxDogs = getSafeMaxActiveDogs(parkExpanded, shinyCount > 0 ? Math.max(shinyCount, Math.min(rosterLen, parkExpanded ? 8 : 6)) : 0);

  const placedArr = Array.isArray(raw.placedDecorations) ? raw.placedDecorations : [];
  const hasManorPlaced = placedArr.some(
    d => Boolean(d && typeof d === 'object' && (d as Record<string, unknown>).type === 'doghouseManor')
  );

  const lastSaveTime = Number(raw.lastSaveTime);
  const offlineElapsed = computeOfflineElapsedSeconds(lastSaveTime, nowMs, hasManorPlaced);

  const onboarding = sanitizeOnboardingState(raw.onboarding, raw);

  return {
    prestigeLevel,
    totalPrestiges,
    prestigeBonusTotal,
    boneCap,
    bones,
    runBonesEarned,
    runBoneCapReached,
    magicBones,
    lifetimeBones,
    lifetimeMagicBones,
    parkExpanded,
    effectiveMaxDogs,
    offlineElapsed,
    onboarding
  };
}
