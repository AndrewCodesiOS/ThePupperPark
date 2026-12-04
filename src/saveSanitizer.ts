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

export interface ParsedSaveResult {
  ok: boolean;
  data: Record<string, unknown> | null;
  error?: string;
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
