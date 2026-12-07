import {
  BREED_BY_KEY,
  getMatchingPackWeatherAura,
  getMatchingWeatherAffinity,
  type BreedWeatherId
} from './breeds';
import { computeDogLevelBonusMult } from './economy';
import { computePackTraitBonuses, formatWeatherLabel, type PackAuraContext } from './packAuras';
import { sanitizeDisplayName } from './saveSanitizer';
import type { UiIconId } from './uiIcons';
import type { WeatherId } from './weather';

export const PACK_PRESET_SLOT_COUNT = 6;
export const PACK_PRESET_NAME_MAX_LEN = 14;

export type PackPresetThemeId =
  | 'sunny'
  | 'rain'
  | 'windy'
  | 'twilight'
  | 'snow'
  | 'magic'
  | 'treasure'
  | 'offline'
  | 'xp'
  | 'custom';

export type PackPresetAutoFillMode =
  | 'currentWeather'
  | 'sunny'
  | 'rain'
  | 'windy'
  | 'twilight'
  | 'snow'
  | 'magic'
  | 'treasure'
  | 'offline'
  | 'xp';

export interface PackPresetSlot {
  id: string;
  name: string;
  theme: PackPresetThemeId;
  dogIds: string[];
}

export interface PackPresetThemeMeta {
  id: PackPresetThemeId;
  label: string;
  shortLabel: string;
  icon: UiIconId;
  autoFillMode: PackPresetAutoFillMode;
  autoFillLabel: string;
}

export const PACK_PRESET_THEMES: readonly PackPresetThemeMeta[] = [
  { id: 'sunny', label: 'Sunny', shortLabel: 'Sunny', icon: 'weatherSunny', autoFillMode: 'sunny', autoFillLabel: 'Sunny Weather' },
  { id: 'rain', label: 'Rain', shortLabel: 'Rain', icon: 'weatherRain', autoFillMode: 'rain', autoFillLabel: 'Rain & Storm' },
  { id: 'windy', label: 'Windy', shortLabel: 'Windy', icon: 'weatherWindy', autoFillMode: 'windy', autoFillLabel: 'Windy Weather' },
  { id: 'twilight', label: 'Twilight', shortLabel: 'Twilight', icon: 'weatherTwilight', autoFillMode: 'twilight', autoFillLabel: 'Twilight & Aurora' },
  { id: 'snow', label: 'Snow', shortLabel: 'Snow', icon: 'weatherSnow', autoFillMode: 'snow', autoFillLabel: 'Snow Weather' },
  { id: 'magic', label: 'Magic', shortLabel: 'Magic', icon: 'magicBone', autoFillMode: 'magic', autoFillLabel: 'Magic Farming' },
  { id: 'treasure', label: 'Treasure', shortLabel: 'Treasure', icon: 'trophy', autoFillMode: 'treasure', autoFillLabel: 'Treasure Hunting' },
  { id: 'offline', label: 'Away', shortLabel: 'Away', icon: 'skyNight', autoFillMode: 'offline', autoFillLabel: 'Away Earnings' },
  { id: 'xp', label: 'XP', shortLabel: 'XP', icon: 'spark', autoFillMode: 'xp', autoFillLabel: 'XP Leveling' },
  { id: 'custom', label: 'Custom', shortLabel: 'Custom', icon: 'pup', autoFillMode: 'currentWeather', autoFillLabel: 'Current Weather' }
];

export const PACK_PRESET_THEME_BY_ID: Record<PackPresetThemeId, PackPresetThemeMeta> = Object.fromEntries(
  PACK_PRESET_THEMES.map(theme => [theme.id, theme])
) as Record<PackPresetThemeId, PackPresetThemeMeta>;

const VALID_THEME_IDS: ReadonlySet<string> = new Set(PACK_PRESET_THEMES.map(t => t.id));

export const DEFAULT_PACK_PRESET_TEMPLATES: ReadonlyArray<{
  id: string;
  name: string;
  theme: PackPresetThemeId;
}> = [
  { id: 'preset_1', name: 'Sunny Squad', theme: 'sunny' },
  { id: 'preset_2', name: 'Rain Squad', theme: 'rain' },
  { id: 'preset_3', name: 'Windy Crew', theme: 'windy' },
  { id: 'preset_4', name: 'Twilight Pack', theme: 'twilight' },
  { id: 'preset_5', name: 'Magic Farm', theme: 'magic' },
  { id: 'preset_6', name: 'Snow Squad', theme: 'snow' }
];

export function isValidPackPresetTheme(raw: unknown): raw is PackPresetThemeId {
  return typeof raw === 'string' && VALID_THEME_IDS.has(raw);
}

export function createDefaultPackPresets(): PackPresetSlot[] {
  return DEFAULT_PACK_PRESET_TEMPLATES.map(tpl => ({
    id: tpl.id,
    name: tpl.name,
    theme: tpl.theme,
    dogIds: []
  }));
}

export function sanitizePackPresets(
  raw: unknown,
  validDogIds?: ReadonlySet<string>
): PackPresetSlot[] {
  const defaults = createDefaultPackPresets();
  if (!Array.isArray(raw)) {
    return defaults;
  }

  return defaults.map((fallback, idx) => {
    const candidate = raw[idx];
    if (!candidate || typeof candidate !== 'object') {
      return fallback;
    }
    const rec = candidate as Record<string, unknown>;
    const name = sanitizeDisplayName(rec.name, fallback.name, PACK_PRESET_NAME_MAX_LEN);
    const theme: PackPresetThemeId = isValidPackPresetTheme(rec.theme) ? rec.theme : fallback.theme;
    const seen = new Set<string>();
    const cleanIds: string[] = [];
    if (Array.isArray(rec.dogIds)) {
      for (const rawId of rec.dogIds) {
        if (typeof rawId !== 'string') continue;
        const id = rawId.trim();
        if (!id || seen.has(id)) continue;
        if (validDogIds && !validDogIds.has(id)) continue;
        seen.add(id);
        cleanIds.push(id);
        if (cleanIds.length >= 8) break;
      }
    }
    return {
      id: fallback.id,
      name,
      theme,
      dogIds: cleanIds
    };
  });
}

export function pruneDogIdFromPresets(
  presets: readonly PackPresetSlot[],
  removedDogId: string
): PackPresetSlot[] {
  return presets.map(slot => {
    if (!slot.dogIds.includes(removedDogId)) return slot;
    return {
      ...slot,
      dogIds: slot.dogIds.filter(id => id !== removedDogId)
    };
  });
}

export function prunePresetsToValidDogs(
  presets: readonly PackPresetSlot[],
  validDogIds: ReadonlySet<string>
): PackPresetSlot[] {
  return presets.map(slot => {
    const filtered = slot.dogIds.filter(id => validDogIds.has(id));
    if (filtered.length === slot.dogIds.length) return slot;
    return {
      ...slot,
      dogIds: filtered
    };
  });
}

export function getPresetValidDogIds(
  preset: PackPresetSlot,
  validDogIds: ReadonlySet<string>,
  maxActiveDogs?: number
): string[] {
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const id of preset.dogIds) {
    if (!validDogIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    valid.push(id);
    if (typeof maxActiveDogs === 'number' && maxActiveDogs > 0 && valid.length >= maxActiveDogs) {
      break;
    }
  }
  return valid;
}

export function isPresetMatchingActivePack(
  preset: PackPresetSlot,
  roster: ReadonlyArray<{ id: string }>,
  validDogIds: ReadonlySet<string>,
  maxActiveDogs?: number
): boolean {
  const targetIds = getPresetValidDogIds(preset, validDogIds, maxActiveDogs);
  if (targetIds.length === 0 || targetIds.length !== roster.length) {
    return false;
  }
  const rosterSet = new Set(roster.map(d => d.id));
  for (const id of targetIds) {
    if (!rosterSet.has(id)) return false;
  }
  return true;
}

export function doesPresetThemeMatchWeather(
  theme: PackPresetThemeId,
  activeWeatherId: WeatherId
): boolean {
  if (theme === 'sunny') return activeWeatherId === 'sunny';
  if (theme === 'rain') return activeWeatherId === 'rain' || activeWeatherId === 'heavyRain';
  if (theme === 'windy') return activeWeatherId === 'windy';
  if (theme === 'twilight') return activeWeatherId === 'twilight' || activeWeatherId === 'aurora';
  if (theme === 'snow') return activeWeatherId === 'snow';
  return false;
}

export function resolveAutoFillModeForTheme(theme: PackPresetThemeId): PackPresetAutoFillMode {
  return PACK_PRESET_THEME_BY_ID[theme]?.autoFillMode ?? 'currentWeather';
}

export interface SwapDogLike {
  id: string;
  level?: number;
  isFavorite?: boolean;
}

export interface ApplyPackPresetSwapParams<TDog extends SwapDogLike> {
  preset: PackPresetSlot;
  roster: readonly TDog[];
  dogBox: readonly TDog[];
  maxActiveDogs: number;
  dogBoxMax?: number;
}

export interface ApplyPackPresetSwapResult<TDog extends SwapDogLike> {
  ok: boolean;
  reason?: 'empty' | 'already_active' | 'box_full';
  changed: boolean;
  nextRoster: TDog[];
  nextDogBox: TDog[];
  stayingDogs: TDog[];
  enteringDogs: TDog[];
  leavingDogs: TDog[];
  keptExtraForBoxCap: number;
  neededBoxSlots: number;
}

/**
 * Atomically swaps Active Pack and Dog Box to deploy `preset`.
 * - Preserves dogs already in the park without respawning them (`stayingDogs`).
 * - Handles full 50/50 Dog Box swaps smoothly as long as net box size stays within `dogBoxMax`.
 * - If deploying a smaller preset would overflow Dog Box, retains just enough active dogs
 *   (favorites and highest levels first) so no pup is ever lost.
 */
export function applyPackPresetSwap<TDog extends SwapDogLike>(
  params: ApplyPackPresetSwapParams<TDog>
): ApplyPackPresetSwapResult<TDog> {
  const { preset, roster, dogBox } = params;
  const maxActiveDogs = Math.max(1, Math.floor(params.maxActiveDogs));
  const dogBoxMax = Math.max(1, Math.floor(params.dogBoxMax ?? 50));

  const allById = new Map<string, TDog>();
  const rosterIds = new Set<string>();
  for (const dog of roster) {
    allById.set(dog.id, dog);
    rosterIds.add(dog.id);
  }
  for (const dog of dogBox) {
    if (!allById.has(dog.id)) {
      allById.set(dog.id, dog);
    }
  }

  const validDogIds = new Set(allById.keys());
  const targetIds = getPresetValidDogIds(preset, validDogIds, maxActiveDogs);

  if (targetIds.length === 0) {
    return {
      ok: false,
      reason: 'empty',
      changed: false,
      nextRoster: roster.slice(),
      nextDogBox: dogBox.slice(),
      stayingDogs: roster.slice(),
      enteringDogs: [],
      leavingDogs: [],
      keptExtraForBoxCap: 0,
      neededBoxSlots: 0
    };
  }

  const targetSet = new Set(targetIds);
  const alreadyMatches =
    targetIds.length === roster.length && targetIds.every(id => rosterIds.has(id));
  if (alreadyMatches) {
    return {
      ok: true,
      reason: 'already_active',
      changed: false,
      nextRoster: roster.slice(),
      nextDogBox: dogBox.slice(),
      stayingDogs: roster.slice(),
      enteringDogs: [],
      leavingDogs: [],
      keptExtraForBoxCap: 0,
      neededBoxSlots: 0
    };
  }

  const keptBox = dogBox.filter(d => !targetSet.has(d.id));
  const leavingCandidates = roster.filter(d => !targetSet.has(d.id));
  const boxFreeSlots = Math.max(0, dogBoxMax - keptBox.length);

  let keptExtraDogs: TDog[] = [];
  let leavingDogs = leavingCandidates;

  if (leavingCandidates.length > boxFreeSlots) {
    const overflowCount = leavingCandidates.length - boxFreeSlots;
    const packSpareSlots = Math.max(0, maxActiveDogs - targetIds.length);
    if (overflowCount > packSpareSlots) {
      return {
        ok: false,
        reason: 'box_full',
        changed: false,
        nextRoster: roster.slice(),
        nextDogBox: dogBox.slice(),
        stayingDogs: roster.slice(),
        enteringDogs: [],
        leavingDogs: [],
        keptExtraForBoxCap: 0,
        neededBoxSlots: overflowCount - packSpareSlots
      };
    }

    // Retain favorites & highest-level active dogs so Dog Box stays within capacity
    const rankedToKeep = leavingCandidates
      .map((dog, originalIdx) => ({ dog, originalIdx }))
      .sort((a, b) => {
        const favDiff = Number(Boolean(b.dog.isFavorite)) - Number(Boolean(a.dog.isFavorite));
        if (favDiff !== 0) return favDiff;
        const lvlDiff = (b.dog.level ?? 1) - (a.dog.level ?? 1);
        if (lvlDiff !== 0) return lvlDiff;
        return a.originalIdx - b.originalIdx;
      });
    const keepSet = new Set(rankedToKeep.slice(0, overflowCount).map(item => item.dog.id));
    keptExtraDogs = leavingCandidates.filter(d => keepSet.has(d.id));
    leavingDogs = leavingCandidates.filter(d => !keepSet.has(d.id));
  }

  const nextRoster: TDog[] = [];
  const stayingDogs: TDog[] = [];
  const enteringDogs: TDog[] = [];

  for (const id of targetIds) {
    const dog = allById.get(id);
    if (!dog) continue;
    nextRoster.push(dog);
    if (rosterIds.has(id)) {
      stayingDogs.push(dog);
    } else {
      enteringDogs.push(dog);
    }
  }
  for (const extraDog of keptExtraDogs) {
    nextRoster.push(extraDog);
    stayingDogs.push(extraDog);
  }

  const nextDogBox = [...keptBox, ...leavingDogs];
  const changed = enteringDogs.length > 0 || leavingDogs.length > 0;

  return {
    ok: true,
    changed,
    nextRoster,
    nextDogBox,
    stayingDogs,
    enteringDogs,
    leavingDogs,
    keptExtraForBoxCap: keptExtraDogs.length,
    neededBoxSlots: 0
  };
}

export interface AutoFillDogCandidate {
  id: string;
  breed: string;
  name: string;
  level: number;
  isShiny?: boolean;
  isFavorite?: boolean;
  bonusPayout?: number;
  bonusScaling?: number;
  bonusXp?: number;
}

export interface AutoFillPresetResult {
  dogIds: string[];
  matchedCount: number;
  resolvedWeatherId: WeatherId;
  summary: string;
}

const WEATHER_AUTOFILL_SET: ReadonlySet<string> = new Set([
  'sunny',
  'rain',
  'windy',
  'twilight',
  'snow'
]);

function resolveTargetWeatherId(mode: PackPresetAutoFillMode, activeWeatherId: WeatherId): WeatherId {
  if (mode === 'currentWeather') return activeWeatherId;
  if (WEATHER_AUTOFILL_SET.has(mode)) return mode as WeatherId;
  return activeWeatherId;
}

export function doesDogMatchPresetGoal(
  breedKey: string,
  theme: PackPresetThemeId,
  activeWeatherId: WeatherId
): boolean {
  const def = BREED_BY_KEY[breedKey] || BREED_BY_KEY.aussie;
  const trait = def.trait;
  if (theme === 'sunny' || theme === 'rain' || theme === 'windy' || theme === 'twilight' || theme === 'snow') {
    const w = theme as BreedWeatherId;
    return Boolean(getMatchingPackWeatherAura(trait, w) || getMatchingWeatherAffinity(trait, w));
  }
  if (theme === 'custom') {
    return Boolean(
      getMatchingPackWeatherAura(trait, activeWeatherId) ||
        getMatchingWeatherAffinity(trait, activeWeatherId)
    );
  }
  if (theme === 'magic') {
    return Boolean(
      def.roleTag === 'Mage' ||
        def.magicBonus >= 0.055 ||
        trait.extraMagicChance ||
        trait.packMagicAura ||
        trait.offlineMagicBonus
    );
  }
  if (theme === 'treasure') {
    return Boolean(
      def.roleTag === 'Prospector' ||
        def.treasureChance >= 0.0007 ||
        trait.personalTreasureMult ||
        trait.packTreasureAura
    );
  }
  if (theme === 'offline') {
    return Boolean(def.roleTag === 'Idle Earner' || trait.offlineBonus || trait.offlineMagicBonus);
  }
  if (theme === 'xp') {
    return Boolean(
      def.roleTag === 'Mentor' ||
        def.xpMult >= 1.35 ||
        trait.packXpAura ||
        trait.packRottweilerXpStep
    );
  }
  return false;
}

function scorePackForAutoFill(
  pack: readonly AutoFillDogCandidate[],
  mode: PackPresetAutoFillMode,
  targetWeatherId: WeatherId,
  maxActiveDogs: number
): number {
  if (pack.length === 0) return 0;

  const ctx: PackAuraContext = {
    weatherId: targetWeatherId,
    anyTreatActive: false,
    moodTier: 'joyful',
    isMaxHappiness: false,
    maxActiveDogs
  };
  const bonuses = computePackTraitBonuses(pack, ctx);

  let scalingSum = 0;
  for (const dog of pack) {
    const def = BREED_BY_KEY[dog.breed] || BREED_BY_KEY.aussie;
    scalingSum += (def.scalingMult || 1) + (Number(dog.bonusScaling) || 0);
  }
  const packGrowthMult = 1 + 0.45 * scalingSum * (1 + bonuses.packGrowthAura);
  const baseVisualPace = 1 + bonuses.packPaceAura;

  const isWeatherMode = mode === 'currentWeather' || WEATHER_AUTOFILL_SET.has(mode);
  let totalBonesPerMin = 0;
  let totalMagicPerHr = 0;
  let totalTreasurePerHr = 0;
  let totalXpPerMin = 0;
  let weatherSynergyScore = 0;

  for (const dog of pack) {
    const def = BREED_BY_KEY[dog.breed] || BREED_BY_KEY.aussie;
    const trait = def.trait;
    const personalWeather = getMatchingWeatherAffinity(trait, targetWeatherId);
    const packWeather = getMatchingPackWeatherAura(trait, targetWeatherId);

    const vPace = baseVisualPace * (1 + (personalWeather?.paceBonus || 0));
    const digRateMult = 1 + (trait.digSpeedBonus || 0) + bonuses.packDigSpeedAura;
    const walkSec = 3.6 / (Math.max(0.5, def.walkMult) * vPace);
    const baseDigSec = Math.max(0.4, def.digSec) / (vPace * digRateMult);
    const avgDigSec =
      trait.quickBurrowEvery && trait.quickBurrowEvery > 1
        ? (baseDigSec * (trait.quickBurrowEvery - 1) + 0.25) / trait.quickBurrowEvery
        : baseDigSec;
    const napOverhead = 1 + 0.14 * (trait.napChanceMult ?? 1) * (trait.napDurationMult ?? 1);
    const cycleSec = (walkSec + avgDigSec + 6.5 / vPace) * napOverhead;
    const digsPerMin = 60 / Math.max(0.5, cycleSec);

    const lvlMult = computeDogLevelBonusMult(Math.max(1, dog.level || 1), trait.levelBonusRate);
    const effectivePayout = (def.payoutMult || 1) + (Number(dog.bonusPayout) || 0);
    const effectiveXp = (def.xpMult || 1) + (Number(dog.bonusXp) || 0);

    let personalBoneMult = lvlMult;
    if (personalWeather?.boneBonus) personalBoneMult *= 1 + personalWeather.boneBonus;
    if (trait.digStreakMax) personalBoneMult *= 1 + trait.digStreakMax * 0.6;
    if (trait.happyMoodBoneBonus) personalBoneMult *= 1 + trait.happyMoodBoneBonus;

    const pLuck =
      trait.luckyDigChance && trait.luckyDigMult && trait.luckyDigMult > 1 ? trait.luckyDigChance : 0;
    const pLuckMult = pLuck > 0 ? trait.luckyDigMult || 1 : 1;
    const packLuck =
      bonuses.packLuckyDigChance > 0 && bonuses.packLuckyDigMult > 1
        ? (1 - pLuck) * bonuses.packLuckyDigChance
        : 0;
    const luckyMult =
      Math.max(0, 1 - pLuck - packLuck) + pLuck * pLuckMult + packLuck * bonuses.packLuckyDigMult;

    const magicChance = Math.min(
      0.75,
      0.08 + (def.magicBonus || 0) + bonuses.packMagicAura + (personalWeather?.magicAdd || 0)
    );
    const regularShare = Math.max(0, 1 - magicChance);
    const extraMagic = Math.min(1, trait.extraMagicChance || 0);
    const magicDropYield = dog.isShiny ? 2 : 1; // Shiny adds +1 Magic Bone per Magic drop

    totalBonesPerMin +=
      digsPerMin *
      regularShare *
      effectivePayout *
      personalBoneMult *
      luckyMult *
      (1 + bonuses.packBoneAura) *
      packGrowthMult;

    totalMagicPerHr +=
      digsPerMin * 60 * (magicChance * magicDropYield + regularShare * extraMagic);

    totalTreasurePerHr +=
      digsPerMin *
      60 *
      def.treasureChance *
      (trait.personalTreasureMult || 1) *
      (1 + bonuses.packTreasureAura);

    totalXpPerMin +=
      digsPerMin *
      effectiveXp *
      (1 + (personalWeather?.xpBonus || 0)) *
      (1 + bonuses.packXpAura) *
      (1 + bonuses.packRottweilerXpAura);

    if (packWeather) weatherSynergyScore += 1.0;
    if (personalWeather) weatherSynergyScore += 0.65;
  }

  if (mode === 'magic') {
    return totalMagicPerHr * 100 + bonuses.offlineMagicBonus * 120 + totalBonesPerMin * 0.08;
  }
  if (mode === 'treasure') {
    return totalTreasurePerHr * 10000 + totalBonesPerMin * 0.1;
  }
  if (mode === 'offline') {
    const offlineRate = Math.min(0.75, 0.30 + bonuses.offlineBonus);
    const offlineMagicMult = 1 + bonuses.offlineMagicBonus;
    return (
      totalBonesPerMin * offlineRate * 1.4 +
      totalMagicPerHr * offlineRate * offlineMagicMult * 12 +
      bonuses.offlineBonus * 450 +
      bonuses.offlineMagicBonus * 320 +
      bonuses.cozyFloorAdd * 2.5
    );
  }
  if (mode === 'xp') {
    return totalXpPerMin * 100 + totalBonesPerMin * 0.15;
  }

  // Weather modes & Current Weather: strongly reward real Bones/min + weather synergy triggers
  const weatherBoostMult = isWeatherMode ? 1 + weatherSynergyScore * 0.055 : 1;
  return (totalBonesPerMin + totalMagicPerHr * 0.55 + totalXpPerMin * 0.12) * weatherBoostMult;
}

function compareCandidateTieBreak(a: AutoFillDogCandidate, b: AutoFillDogCandidate): number {
  if (b.level !== a.level) return b.level - a.level;
  const shinyDiff = Number(Boolean(b.isShiny)) - Number(Boolean(a.isShiny));
  if (shinyDiff !== 0) return shinyDiff;
  const rankA = BREED_BY_KEY[a.breed]?.rank ?? 0;
  const rankB = BREED_BY_KEY[b.breed]?.rank ?? 0;
  if (rankB !== rankA) return rankB - rankA;
  const favDiff = Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite));
  if (favDiff !== 0) return favDiff;
  return a.name.localeCompare(b.name);
}

/**
 * Cap-aware greedy + 1-opt Auto-Fill optimizer across Active Pack + Dog Box.
 * Selects up to `maxActiveDogs` pups tuned for the chosen weather or farming goal.
 */
export function buildAutoFillPresetLineup(params: {
  allDogs: readonly AutoFillDogCandidate[];
  mode: PackPresetAutoFillMode;
  activeWeatherId: WeatherId;
  maxActiveDogs: number;
}): AutoFillPresetResult {
  const { allDogs, mode, activeWeatherId } = params;
  const targetWeatherId = resolveTargetWeatherId(mode, activeWeatherId);
  const limit = Math.max(1, Math.min(Math.floor(params.maxActiveDogs), allDogs.length));

  if (allDogs.length === 0) {
    return {
      dogIds: [],
      matchedCount: 0,
      resolvedWeatherId: targetWeatherId,
      summary: 'No pups available yet.'
    };
  }

  // Deduplicate input dogs safely by ID and sort deterministically for stable tie-breaking
  const seen = new Set<string>();
  const pool: AutoFillDogCandidate[] = [];
  for (const d of allDogs) {
    if (!d || !d.id || seen.has(d.id)) continue;
    seen.add(d.id);
    pool.push(d);
  }
  pool.sort(compareCandidateTieBreak);

  const selected: AutoFillDogCandidate[] = [];
  const selectedIds = new Set<string>();

  // Step 1: Greedy marginal-gain selection respecting Pack Aura caps
  for (let slot = 0; slot < limit; slot++) {
    let bestDog: AutoFillDogCandidate | null = null;
    let bestScore = -Infinity;
    for (const cand of pool) {
      if (selectedIds.has(cand.id)) continue;
      const candidatePack = [...selected, cand];
      const score = scorePackForAutoFill(candidatePack, mode, targetWeatherId, limit);
      if (score > bestScore + 1e-9) {
        bestScore = score;
        bestDog = cand;
      }
    }
    if (!bestDog) break;
    selected.push(bestDog);
    selectedIds.add(bestDog.id);
  }

  // Step 2: Single-pass 1-opt local refinement to catch pair synergies (e.g., Rottweiler stacks or cap swaps)
  if (selected.length < pool.length && selected.length >= 2) {
    let currentScore = scorePackForAutoFill(selected, mode, targetWeatherId, limit);
    for (let i = 0; i < selected.length; i++) {
      let bestSwapCand: AutoFillDogCandidate | null = null;
      let bestSwapScore = currentScore;
      for (const cand of pool) {
        if (selectedIds.has(cand.id)) continue;
        const trial = selected.slice();
        trial[i] = cand;
        const score = scorePackForAutoFill(trial, mode, targetWeatherId, limit);
        if (score > bestSwapScore + 1e-6) {
          bestSwapScore = score;
          bestSwapCand = cand;
        }
      }
      if (bestSwapCand) {
        selectedIds.delete(selected[i].id);
        selected[i] = bestSwapCand;
        selectedIds.add(bestSwapCand.id);
        currentScore = bestSwapScore;
      }
    }
  }

  const themeForMatch: PackPresetThemeId =
    mode === 'currentWeather'
      ? activeWeatherId === 'heavyRain'
        ? 'rain'
        : activeWeatherId === 'aurora'
          ? 'twilight'
          : (activeWeatherId as PackPresetThemeId)
      : (mode as PackPresetThemeId);

  const matchedCount = selected.filter(d =>
    doesDogMatchPresetGoal(d.breed, themeForMatch, targetWeatherId)
  ).length;

  const goalLabel =
    mode === 'currentWeather'
      ? formatWeatherLabel(targetWeatherId)
      : PACK_PRESET_THEME_BY_ID[themeForMatch]?.autoFillLabel || formatWeatherLabel(targetWeatherId);

  const summary =
    matchedCount > 0
      ? `Picked ${selected.length} pups for ${goalLabel} (${matchedCount} direct ${matchedCount === 1 ? 'match' : 'matches'}).`
      : `Picked your ${selected.length} strongest pups for ${goalLabel}.`;

  return {
    dogIds: selected.map(d => d.id),
    matchedCount,
    resolvedWeatherId: targetWeatherId,
    summary
  };
}
