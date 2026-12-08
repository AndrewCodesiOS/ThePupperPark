import {
  BASE_TREASURE_CHANCE,
  getMatchingWeatherAffinity
} from '../breeds';
import {
  FRESH_DUCK_MAX_OFFLINE_RATE,
  computeFreshToyCost,
  getDecorTierStatMultiplier,
  getEffectiveBoneCap,
  getEffectiveRerollShinyOdds as computeEffectiveRerollShinyOdds,
  getEffectiveSpawnShinyOdds as computeEffectiveSpawnShinyOdds,
  getPrestigeBoneMult,
  getPrestigeMagicMult,
  getPrestigeXpMult,
  normalizePrestigeBonus
} from '../economy';
import { DailyGoalMetric } from '../goals';
import {
  computeAwakeElapsedMs,
  getTreatAppetiteInfo,
  type TreatAppetiteInfo
} from '../offlineSim';
import {
  type PackAuraContext,
  type PackTraitBonuses,
  computePackCozyFloorBonus,
  computePackTraitBonuses
} from '../packAuras';
import { getSafeMaxActiveDogs } from '../prestige';
import { clampPastTimestamp } from '../saveSanitizer';
import {
  BASE_DIG_XP,
  BASE_GRID_SIZE,
  BASE_MAGIC_DIG_XP,
  BASE_MAX_DOGS,
  BASE_SLIDE_XP,
  BASE_SWIM_XP,
  BASE_TOY_PLAY_XP,
  BREED_CONFIG,
  BREED_LABELS,
  DAY_SLEEP_COOLDOWN_MAX_SEC,
  DAY_SLEEP_COOLDOWN_MIN_SEC,
  DAY_SLEEP_MAX_SEC,
  DAY_SLEEP_MIN_SEC,
  DecorType,
  EXPANDED_GRID_SIZE,
  EXPANDED_MAX_DOGS,
  GameState,
  HAPPINESS_BASE_FLOOR,
  HAPPINESS_CRAVING_MIN_FLOOR,
  HAPPINESS_MAX,
  HAPPINESS_MAX_FLOOR,
  HAPPINESS_MAX_FRESH_TOY_FLOOR,
  HappinessInfo,
  MAX_DIG_POWER,
  MAX_DOG_LEVEL,
  MAX_IDLE_MULTIPLIER,
  MAX_MAGIC_CHANCE,
  MAX_SPEED_MULTIPLIER,
  PARK_EXPANSION_COZY_FLOOR_BONUS,
  PARK_EXPANSION_WALK_BONUS,
  REROLL_MAX_COST,
  REROLL_STEP_COST,
  RosterEntry,
  SHINY_MAGIC_BONE_BONUS,
  SLIDE_RUSH_BONE_BONUS,
  SLIDE_RUSH_DURATION_SEC,
  SLIDE_RUSH_PACE_BONUS,
  SWIM_BOOST_BONE_BONUS,
  SWIM_BOOST_DURATION_SEC,
  SWIM_COOLDOWN_MAX_SEC,
  SWIM_COOLDOWN_MIN_SEC,
  SWIM_DURATION_MAX_SEC,
  SWIM_DURATION_MIN_SEC,
  SWIM_TRIGGER_CHANCE,
  TREAT_CRAVING_FLOOR_DROP,
  VALID_TREAT_VARIETIES,
  VALID_WEATHER_IDS,
  WeatherConfig,
  createEmptyDecorInventory,
  getBreedTrait,
  normalizeBreedKey
} from '../state/gameState';
import { TreasureBonuses, computeTreasureBonuses } from '../treasures';
import {
  FULL_MOON_BONE_MULT,
  FULL_MOON_MAGIC_ADD,
  FULL_MOON_SHINY_MULT,
  WeatherId,
  getAuroraWindowForWeek,
  getWeatherIdForHour,
  isFullMoonDay
} from '../weather';
import {
  BASE_DIG_POWER,
  BASE_IDLE_MULTIPLIER,
  BASE_MAX_OFFLINE_SECONDS,
  BASE_SPEED_MULTIPLIER,
  CAMPFIRE_AWAY_DECAY_REDUCTION,
  CAMPFIRE_SNOW_BONE_BONUS,
  CAMPFIRE_SNOW_XP_BONUS,
  DECOR_CONFIG,
  DECOR_TYPES,
  DEFAULT_PUP_NAMES,
  DIG_MULT_BASE,
  DIG_MULT_SQRT_SCALE,
  FOUNTAIN_SUNNY_BONE_BONUS,
  FOUNTAIN_SUNNY_TREASURE_BONUS,
  FREE_TREAT_BONE_BONUS,
  FREE_TREAT_COOLDOWN_MS,
  FRESH_BALL_POWER_BONUS,
  FRESH_DUCK_OFFLINE_BONUS,
  FRESH_FRISBEE_SPEED_BONUS,
  FRESH_TOY_COZY_FLOOR_BONUS,
  FRESH_TOY_PRICING,
  GAZEBO_TWILIGHT_RAIN_BONE_BONUS,
  GAZEBO_TWILIGHT_RAIN_XP_BONUS,
  HAPPINESS_BASE_CAP,
  HAPPINESS_ECSTATIC_DECOR_REQ,
  HAPPINESS_PASSIVE_PLAY_CAP,
  KONG_MAX_STACKS,
  LAMP_TWILIGHT_RAIN_BONE_BONUS,
  LAMP_TWILIGHT_RAIN_MAGIC_BONUS,
  MANOR_MAX_OFFLINE_SECONDS,
  MAX_TOTAL_OFFLINE_RATE,
  PACK_GROWTH_DUG_CAP,
  PET_HAPPINESS_COOLDOWN_MS,
  PLAY_MOOD_COOLDOWN_MS,
  SLIDE_SUNNY_PACE_BONUS,
  SLIDE_SUNNY_XP_BONUS,
  TIMED_TREAT_MAX_STACKS,
  TOY_CONFIG,
  TREAT_CONFIG,
  TREAT_CRAVING_DECAY_MULT,
  TREAT_HUNGRY_DECAY_MULT,
  TREAT_HUNGRY_LIVE_MS,
  TREAT_SATISFIED_LIVE_MS,
  TREAT_STACK_MAP,
  WEATHER_TYPES,
  WINDMILL_WINDY_BONE_BONUS,
  WINDMILL_WINDY_TREASURE_BONUS,
  buildShuffledNamePool,
  formatBreedTraitHtml as formatBreedTraitHtmlWithWeather,
  getDogLevelBonusMult,
  getDogRerollCount,
  getFreshToyRemainingMs,
  getXpNeededForLevel,
  rollDogBonusStats,
  roundTreatCost
} from './parkConfig';

export type DecorBonusesResult = {
  counts: Record<DecorType, number>;
  treeCount: number;
  flowerCount: number;
  fountainCount: number;
  campfireCount: number;
  windmillCount: number;
  slideCount: number;
  lampCount: number;
  gazeboCount: number;
  xpMult: number;
  magicAdd: number;
  payoutMult: number;
  paceMult: number;
  cozyFloorBonus: number;
  awayMoodDecayMult: number;
  windyTreasureAdd: number;
  windyBoneAdd: number;
  snowBoneAdd: number;
  snowXpAdd: number;
  sunnyXpAdd: number;
  sunnyPaceAdd: number;
  sunnyBoneAdd: number;
  sunnyTreasureAdd: number;
  twilightRainMagicAdd: number;
  twilightRainBoneAdd: number;
  twilightRainXpAdd: number;
};

export interface DigMultiplierOverrides {
  cupActive?: boolean;
  feastActive?: boolean;
  baconActive?: boolean;
  kongActive?: boolean;
  xpTreatActive?: boolean;
  freeSnapsActive?: boolean;
  anyTreatActive?: boolean;
  speedMultOverride?: number;
  weatherOverride?: WeatherConfig;
  fullMoonOverride?: boolean;
  moodOverride?: number;
  cozyFloorOverride?: number;
}

export interface EstimatedPackRatesOverrides {
  cupActive?: boolean;
  feastActive?: boolean;
  baconActive?: boolean;
  kongActive?: boolean;
  xpTreatActive?: boolean;
  freeSnapsActive?: boolean;
  digPowerOverride?: number;
  speedMultOverride?: number;
  weatherOverride?: WeatherConfig;
  fullMoonOverride?: boolean;
  moodOverride?: number;
  cozyFloorOverride?: number;
}

export interface EstimatedPackRatesResult {
  avgBonesPerDig: number;
  bonesPerMin: number;
  magicPerHour: number;
  digsPerMin: number;
  perDogRates: Array<{
    id: string;
    digsPerMin: number;
    bonesPerMin: number;
    xpPerMin: number;
    treasureChance: number;
  }>;
}

export interface EconomyControllerDeps {
  getState: () => GameState;
  initAudio: () => void;
  getActiveTreatTypeCount: () => number;
  hasGrandDoghousePlaced: () => boolean;
  getOpenWaterTiles: () => Array<{ gx: number; gy: number }>;
  recordDailyProgress: (metric: DailyGoalMetric, amount: number, isMaxValue?: boolean) => void;
  refreshMoodHUD: () => void;
  updateUI: (forceFull?: boolean) => void;
}

export function createEconomyController(deps: EconomyControllerDeps) {
  const {
    getState,
    initAudio,
    getActiveTreatTypeCount,
    hasGrandDoghousePlaced,
    getOpenWaterTiles,
    recordDailyProgress,
    refreshMoodHUD,
    updateUI
  } = deps;

  let cachedPackTraitsKey = '';
  let cachedPackTraitsVal: PackTraitBonuses | null = null;

  let cachedDecorBonusesKey = '';
  let cachedDecorBonusesVal: DecorBonusesResult | null = null;

  let cachedPerkBonusesKey = '';
  let cachedPerkBonusesVal: TreasureBonuses | null = null;

  let lastPlayMoodAt = 0;

  function getHourBucket(ts = Date.now()): number {
    return Math.floor(ts / 3600000);
  }

  let currentWeatherHour = getHourBucket();
  let lastFullMoonActive = isFullMoonDay();

  function getCurrentPackAuraContext(overrides?: Partial<PackAuraContext>): PackAuraContext {
    const state = getState();
    const weatherId = overrides?.weatherId ?? getCurrentWeather().id;
    const anyTreatActive =
      typeof overrides?.anyTreatActive === 'boolean'
        ? overrides.anyTreatActive
        : getActiveTreatTypeCount() > 0;
    const moodInfo =
      overrides?.moodTier && typeof overrides?.isMaxHappiness === 'boolean'
        ? null
        : getPackHappinessInfo();
    const moodTier = overrides?.moodTier ?? moodInfo?.tier ?? 'cozy';
    const isMaxHappiness =
      typeof overrides?.isMaxHappiness === 'boolean'
        ? overrides.isMaxHappiness
        : getPackHappinessCap() >= 100 && (moodInfo?.roundedPct ?? 0) >= 100;
    return {
      weatherId,
      anyTreatActive,
      moodTier,
      isMaxHappiness,
      currentOfflineRate: overrides?.currentOfflineRate,
      maxActiveDogs: overrides?.maxActiveDogs ?? (state.parkExpanded ? EXPANDED_MAX_DOGS : BASE_MAX_DOGS)
    };
  }

  function getPackTraitBonuses(overrides?: Partial<PackAuraContext>): PackTraitBonuses {
    const state = getState();
    const roster = state.roster || [];
    const ctx = getCurrentPackAuraContext(overrides);
    let rosterKey = '';
    for (let i = 0; i < roster.length; i++) {
      if (i > 0) rosterKey += ',';
      rosterKey += roster[i]?.breed || '';
    }
    const key = `${rosterKey}|${ctx.weatherId}|${ctx.anyTreatActive ? 1 : 0}|${ctx.moodTier}|${ctx.isMaxHappiness ? 1 : 0}|${ctx.currentOfflineRate ?? ''}|${ctx.maxActiveDogs ?? ''}`;
    if (cachedPackTraitsVal && key === cachedPackTraitsKey) {
      return cachedPackTraitsVal;
    }
    const next = computePackTraitBonuses(roster, ctx);
    cachedPackTraitsKey = key;
    cachedPackTraitsVal = next;
    return next;
  }

  function formatBreedTraitHtml(breedKey: string, compact = false): string {
    return formatBreedTraitHtmlWithWeather(breedKey, getCurrentWeather(), compact);
  }

  function isFreshBallActive(now = Date.now()): boolean {
    const state = getState();
    return state.digPower >= MAX_DIG_POWER && getFreshToyRemainingMs(state.freshBallUntil, now) > 0;
  }

  function isFreshDuckActive(now = Date.now()): boolean {
    const state = getState();
    return state.idleMultiplier >= MAX_IDLE_MULTIPLIER && getFreshToyRemainingMs(state.freshDuckUntil, now) > 0;
  }

  function isFreshFrisbeeActive(now = Date.now()): boolean {
    const state = getState();
    return state.speedMultiplier >= MAX_SPEED_MULTIPLIER && getFreshToyRemainingMs(state.freshFrisbeeUntil, now) > 0;
  }

  function getEffectiveDigPower(now = Date.now()): number {
    const state = getState();
    const basePower = Math.max(BASE_DIG_POWER, Math.min(MAX_DIG_POWER, Number(state.digPower) || BASE_DIG_POWER));
    return isFreshBallActive(now) ? basePower + FRESH_BALL_POWER_BONUS : basePower;
  }

  function getEffectiveSpeedMultiplier(now = Date.now()): number {
    const state = getState();
    const baseSpeed = Math.max(
      BASE_SPEED_MULTIPLIER,
      Math.min(MAX_SPEED_MULTIPLIER, Number(state.speedMultiplier) || BASE_SPEED_MULTIPLIER)
    );
    return isFreshFrisbeeActive(now)
      ? Math.round((baseSpeed + FRESH_FRISBEE_SPEED_BONUS) * 1000) / 1000
      : baseSpeed;
  }

  function getTotalOfflineRate(now = Date.now(), freshDuckFrac?: number): number {
    const state = getState();
    const duckBase = Math.max(
      BASE_IDLE_MULTIPLIER,
      Math.min(MAX_IDLE_MULTIPLIER, Number(state.idleMultiplier) || BASE_IDLE_MULTIPLIER)
    );
    const packOfflineAdd = getPackTraitBonuses().offlineBonus;
    const baseTotal = Math.min(MAX_TOTAL_OFFLINE_RATE, Math.round((duckBase + packOfflineAdd) * 1000) / 1000);
    if (typeof freshDuckFrac === 'number') {
      const clampedFrac = Math.max(0, Math.min(1, freshDuckFrac));
      if (clampedFrac <= 0) return baseTotal;
      const boostedTotal = Math.min(
        FRESH_DUCK_MAX_OFFLINE_RATE,
        Math.round((duckBase + FRESH_DUCK_OFFLINE_BONUS + packOfflineAdd) * 1000) / 1000
      );
      return Math.round((baseTotal * (1 - clampedFrac) + boostedTotal * clampedFrac) * 10000) / 10000;
    }
    const freshActive = isFreshDuckActive(now);
    const freshAdd = freshActive ? FRESH_DUCK_OFFLINE_BONUS : 0;
    const cap = freshActive ? FRESH_DUCK_MAX_OFFLINE_RATE : MAX_TOTAL_OFFLINE_RATE;
    return Math.min(cap, Math.round((duckBase + freshAdd + packOfflineAdd) * 1000) / 1000);
  }

  function buildDefaultCostsMap(): Record<string, number> {
    const costs: Record<string, number> = {};
    Object.keys(BREED_CONFIG).forEach(b => {
      costs[b] = BREED_CONFIG[b].cost;
    });
    Object.keys(TOY_CONFIG).forEach(t => {
      costs[t] = TOY_CONFIG[t].baseCost;
    });
    Object.keys(TREAT_CONFIG).forEach(tr => {
      costs[tr] = TREAT_CONFIG[tr].baseCost;
    });
    return costs;
  }

  function initDefaultCosts(): void {
    const state = getState();
    Object.keys(BREED_CONFIG).forEach(b => {
      state.costs[b] = BREED_CONFIG[b].cost;
    });
    Object.keys(TOY_CONFIG).forEach(t => {
      state.costs[t] = TOY_CONFIG[t].baseCost;
    });
    Object.keys(TREAT_CONFIG).forEach(tr => {
      state.costs[tr] = TREAT_CONFIG[tr].baseCost;
    });
  }

  function getDecorBonuses(): DecorBonusesResult {
    const state = getState();
    const placed = Array.isArray(state.placedDecorations) ? state.placedDecorations : [];
    const tiers = state.decorUpgradeLevels || {};
    let key = `${placed.length}|t:${tiers.fountain || 0},${tiers.gazebo || 0},${tiers.goldenHydrant || 0},${tiers.doghouseManor || 0}`;
    for (let i = 0; i < placed.length; i++) {
      key += '|' + (placed[i]?.type || '');
    }
    if (cachedDecorBonusesVal && key === cachedDecorBonusesKey) {
      return cachedDecorBonusesVal;
    }

    const counts = createEmptyDecorInventory();
    placed.forEach(d => {
      if (d && d.type in counts) {
        counts[d.type] += 1;
      }
    });

    let xpBonus = 0;
    let magicAdd = 0;
    let payoutBonus = 0;
    let paceBonus = 0;
    let cozyFloor = 0;

    DECOR_TYPES.forEach(type => {
      const n = counts[type];
      if (n <= 0) return;
      const cfg = DECOR_CONFIG[type];
      const tierMult = getDecorTierStatMultiplier(tiers[type]);
      xpBonus += n * cfg.xpBonus * tierMult;
      magicAdd += n * cfg.magicBonus * tierMult;
      payoutBonus += n * cfg.payoutBonus * tierMult;
      paceBonus += n * cfg.paceBonus * tierMult;
      cozyFloor += n * cfg.cozyFloor * tierMult;
    });

    const campfireCount = counts.campfire || 0;
    const windmillCount = counts.windmill || 0;
    const fountainCount = counts.fountain || 0;
    const slideCount = counts.slide || 0;
    const lampCount = counts.lamp || 0;
    const gazeboCount = counts.gazebo || 0;
    const fountainTierMult = getDecorTierStatMultiplier(tiers.fountain);
    const gazeboTierMult = getDecorTierStatMultiplier(tiers.gazebo);

    const result: DecorBonusesResult = {
      counts,
      treeCount: counts.tree,
      flowerCount: counts.flowers,
      fountainCount,
      campfireCount,
      windmillCount,
      slideCount,
      lampCount,
      gazeboCount,
      xpMult: 1 + xpBonus,
      magicAdd,
      payoutMult: 1 + payoutBonus,
      paceMult: 1 + paceBonus,
      cozyFloorBonus: Math.round(cozyFloor * 10) / 10,
      awayMoodDecayMult: Math.max(0.70, 1 - campfireCount * CAMPFIRE_AWAY_DECAY_REDUCTION),
      windyTreasureAdd: windmillCount * WINDMILL_WINDY_TREASURE_BONUS,
      windyBoneAdd: windmillCount * WINDMILL_WINDY_BONE_BONUS,
      snowBoneAdd: campfireCount * CAMPFIRE_SNOW_BONE_BONUS,
      snowXpAdd: campfireCount * CAMPFIRE_SNOW_XP_BONUS,
      sunnyXpAdd: slideCount * SLIDE_SUNNY_XP_BONUS,
      sunnyPaceAdd: slideCount * SLIDE_SUNNY_PACE_BONUS,
      sunnyBoneAdd: fountainCount * FOUNTAIN_SUNNY_BONE_BONUS * fountainTierMult,
      sunnyTreasureAdd: fountainCount * FOUNTAIN_SUNNY_TREASURE_BONUS * fountainTierMult,
      twilightRainMagicAdd: lampCount * LAMP_TWILIGHT_RAIN_MAGIC_BONUS,
      twilightRainBoneAdd:
        lampCount * LAMP_TWILIGHT_RAIN_BONE_BONUS +
        gazeboCount * GAZEBO_TWILIGHT_RAIN_BONE_BONUS * gazeboTierMult,
      twilightRainXpAdd: gazeboCount * GAZEBO_TWILIGHT_RAIN_XP_BONUS * gazeboTierMult
    };
    cachedDecorBonusesKey = key;
    cachedDecorBonusesVal = result;
    return result;
  }

  function getNextLoopingPupName(breed: string): string {
    const state = getState();
    const activeNames = new Set(
      (Array.isArray(state.roster) ? state.roster : [])
        .map(d => (typeof d.name === 'string' ? d.name.trim().toLowerCase() : ''))
        .filter(Boolean)
    );

    if (!Array.isArray(state.namePool)) {
      state.namePool = buildShuffledNamePool(activeNames);
    }

    let chosen: string | null = null;
    for (let attempt = 0; attempt < 2 && !chosen; attempt++) {
      if (state.namePool.length === 0) {
        state.namePool = buildShuffledNamePool(activeNames);
      }
      while (state.namePool.length > 0) {
        const candidate = String(state.namePool.pop() || '').trim();
        if (candidate && !activeNames.has(candidate.toLowerCase())) {
          chosen = candidate;
          break;
        }
      }
    }

    if (!chosen) {
      const fallback = DEFAULT_PUP_NAMES.find(n => !activeNames.has(n.trim().toLowerCase()));
      chosen = fallback ? fallback.trim() : DEFAULT_PUP_NAMES[Math.floor(Math.random() * DEFAULT_PUP_NAMES.length)].trim();
    }

    return chosen || (BREED_LABELS[breed] || 'Pup');
  }

  function getRerollCost(entryOrDogId: RosterEntry | string | null = null): number {
    const state = getState();
    const entry = typeof entryOrDogId === 'string'
      ? state.roster.find(d => d.id === entryOrDogId)
      : entryOrDogId;
    const dogCount = getDogRerollCount(entry);
    return Math.min(REROLL_MAX_COST, REROLL_STEP_COST * (dogCount + 1));
  }

  function getEffectiveBreedStats(entry: RosterEntry | null | undefined, fallbackBreed = 'aussie') {
    const breedKey = normalizeBreedKey((entry && entry.breed) || fallbackBreed);
    const cfg = BREED_CONFIG[breedKey] || BREED_CONFIG.aussie;
    const bonusPayout = entry && typeof entry.bonusPayout === 'number' ? entry.bonusPayout : 0;
    const bonusScaling = entry && typeof entry.bonusScaling === 'number' ? entry.bonusScaling : 0;
    const bonusXp = entry && typeof entry.bonusXp === 'number' ? entry.bonusXp : 0;

    return {
      ...cfg,
      breedKey,
      boneYield: (cfg.payoutMult || 1.0) + bonusPayout,
      packGrowth: (cfg.scalingMult || 1.0) + bonusScaling,
      quickLearner: (cfg.xpMult || 1.0) + bonusXp,
      bonusPayout,
      bonusScaling,
      bonusXp,
      rollGrade: (entry && entry.rollGrade) || 'Standard'
    };
  }

  function createRosterEntry(
    breed: string,
    isShiny = false,
    shinyColor: string | null = null,
    customName: string | null = null
  ): RosterEntry {
    const rolls = rollDogBonusStats();
    return {
      id: `dog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      breed,
      name: customName || getNextLoopingPupName(breed),
      level: 1,
      xp: 0,
      bonesEarned: 0,
      digsCompleted: 0,
      isFavorite: false,
      isShiny,
      shinyColor: shinyColor || null,
      bonusPayout: rolls.bonusPayout,
      bonusScaling: rolls.bonusScaling,
      bonusXp: rolls.bonusXp,
      rollGrade: rolls.rollGrade,
      rerollCount: 0,
      lastPetHappinessAt: 0
    };
  }

  function getDogPetHappinessCooldownMs(entry: RosterEntry | null | undefined, nowMs = Date.now()): number {
    if (!entry) return 0;
    const last = clampPastTimestamp(entry.lastPetHappinessAt, nowMs, 0);
    if (last <= 0) return 0;
    return Math.max(0, PET_HAPPINESS_COOLDOWN_MS - (nowMs - last));
  }

  function getFreeTreatCooldownMs(nowMs = Date.now()): number {
    const state = getState();
    const last = clampPastTimestamp(state.lastFreeTreatAt, nowMs, 0);
    if (last <= 0) return 0;
    return Math.max(0, FREE_TREAT_COOLDOWN_MS - (nowMs - last));
  }

  function grantDogXp(entry: RosterEntry, xpGain: number): boolean {
    if (entry.level >= MAX_DOG_LEVEL) {
      entry.level = MAX_DOG_LEVEL;
      entry.xp = 0;
      return false;
    }
    const safeGain = Math.max(1, Math.round(xpGain));
    entry.xp = (entry.xp || 0) + safeGain;
    let leveledUp = false;
    while (entry.level < MAX_DOG_LEVEL && entry.xp >= getXpNeededForLevel(entry.level)) {
      entry.xp -= getXpNeededForLevel(entry.level);
      entry.level += 1;
      leveledUp = true;
    }
    if (entry.level >= MAX_DOG_LEVEL) {
      entry.level = MAX_DOG_LEVEL;
      entry.xp = 0;
    }
    return leveledUp;
  }

  function getTreatMaxStacks(treatKey: string): number {
    return treatKey === 'kong' ? KONG_MAX_STACKS : TIMED_TREAT_MAX_STACKS;
  }

  function getTreatMaxDuration(treatKey: string): number {
    const cfg = TREAT_STACK_MAP[treatKey];
    return cfg ? cfg.duration * getTreatMaxStacks(treatKey) : 0;
  }

  function isTreatAtMaxDuration(treatKey: string): boolean {
    const state = getState();
    const cfg = TREAT_STACK_MAP[treatKey];
    if (!cfg) return true;
    const timer = Math.max(0, Number(state[cfg.timerKey]) || 0);
    const maxDur = cfg.duration * getTreatMaxStacks(treatKey);
    return timer > maxDur - cfg.duration + 0.5;
  }

  function getTreatStacks(treatKey: string): number {
    const state = getState();
    const cfg = TREAT_STACK_MAP[treatKey];
    if (!cfg) return 0;
    const timer = Math.max(0, Number(state[cfg.timerKey]) || 0);
    if (timer <= 0) return 0;
    return Math.min(getTreatMaxStacks(treatKey), Math.max(1, Math.ceil(timer / cfg.duration)));
  }

  function getAuroraNightKey(nowMs = Date.now()): string {
    const d = new Date(nowMs);
    const anchor =
      d.getHours() < 3
        ? new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 20, 0, 0, 0)
        : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 20, 0, 0, 0);
    return String(getAuroraWindowForWeek(anchor).startBucket);
  }

  function recordWeatherExperience(weatherId: WeatherId, nowMs = Date.now()): boolean {
    if (!VALID_WEATHER_IDS.has(weatherId)) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    const state = getState();
    let changed = false;
    if (!Array.isArray(state.weathersSeen)) state.weathersSeen = [];
    if (!state.weathersSeen.includes(weatherId)) {
      state.weathersSeen.push(weatherId);
      changed = true;
    }
    if (weatherId === 'snow' && (state.placedDecorations || []).some(d => d.type === 'campfire') && !state.everCampfireInSnow) {
      state.everCampfireInSnow = true;
      changed = true;
    }
    if (weatherId === 'aurora') {
      if (!Array.isArray(state.auroraNightsVisited)) state.auroraNightsVisited = [];
      const nightKey = getAuroraNightKey(nowMs);
      if (!state.auroraNightsVisited.includes(nightKey)) {
        state.auroraNightsVisited.push(nightKey);
        changed = true;
      }
    }
    return changed;
  }

  function recordTreatServedMetrics(treatKind: string, dogCount: number): void {
    const state = getState();
    const served = Math.max(1, Math.floor(dogCount));
    state.totalDogTreatsServed = (Number(state.totalDogTreatsServed) || 0) + served;
    if (VALID_TREAT_VARIETIES.has(treatKind)) {
      if (!Array.isArray(state.uniqueTreatsGiven)) state.uniqueTreatsGiven = [];
      if (!state.uniqueTreatsGiven.includes(treatKind)) {
        state.uniqueTreatsGiven.push(treatKind);
      }
    }
    if (treatKind === 'feast') {
      state.totalFeastsGiven = (Number(state.totalFeastsGiven) || 0) + 1;
    }
  }

  function getEffectiveWeatherConfig(weatherId: WeatherId): WeatherConfig {
    const base = WEATHER_TYPES[weatherId] || WEATHER_TYPES.sunny;
    const formatPctShort = (v: number): string => {
      const pct = Math.round(v * 1000) / 10;
      return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
    };

    if (base.id === 'sunny') {
      const decorBonuses = getDecorBonuses();
      if (decorBonuses.slideCount <= 0 && decorBonuses.fountainCount <= 0) return base;
      const digSpeedMult = Math.round((base.digSpeedMult + decorBonuses.sunnyPaceAdd) * 100) / 100;
      const xpMult = Math.round((base.xpMult + decorBonuses.sunnyXpAdd) * 100) / 100;
      const boneMult = Math.round((base.boneMult + decorBonuses.sunnyBoneAdd) * 100) / 100;
      const treasureMult = Math.round((base.treasureMult + decorBonuses.sunnyTreasureAdd) * 100) / 100;

      const pacePct = Math.round((digSpeedMult - 1) * 100);
      const xpPct = Math.round((xpMult - 1) * 100);
      const bonePct = Math.round((boneMult - 1) * 100);
      const treasurePct = Math.round((treasureMult - 1) * 100);

      const sources: string[] = [];
      if (decorBonuses.slideCount > 0) sources.push('Slide');
      if (decorBonuses.fountainCount > 0) {
        sources.push(decorBonuses.fountainCount === 1 ? 'Fountain' : `${decorBonuses.fountainCount} Fountains`);
      }
      const sourceLabel = sources.join(' & ');

      const modParts: string[] = [`+${pacePct}% Pace`];
      if (bonePct > 0) modParts.push(`+${bonePct}% Bones`);
      if (xpPct > 0) modParts.push(`+${xpPct}% XP`);
      if (treasurePct > 0) modParts.push(`+${treasurePct}% Treasure`);

      const shortMod =
        bonePct > 0
          ? `+${pacePct}% Pace, +${bonePct}% Bones`
          : `+${pacePct}% Pace, +${xpPct}% XP`;

      return {
        ...base,
        digSpeedMult,
        xpMult,
        boneMult,
        treasureMult,
        shortMod,
        modLabel: `${modParts.join(' · ')} (${sourceLabel})`,
        desc: `Warm sunbeams energize your ${sourceLabel} — boosting ${modParts.join(', ')}.`
      };
    }

    if (base.id === 'windy') {
      const decorBonuses = getDecorBonuses();
      if (decorBonuses.windmillCount <= 0) return base;
      const treasureMult = Math.round((base.treasureMult + decorBonuses.windyTreasureAdd) * 100) / 100;
      const boneMult = Math.round((base.boneMult + decorBonuses.windyBoneAdd) * 100) / 100;
      const treasurePct = Math.round((treasureMult - 1) * 100);
      const bonePct = Math.round((boneMult - 1) * 100);
      const millLabel = decorBonuses.windmillCount === 1 ? 'Windmill' : `${decorBonuses.windmillCount} Windmills`;
      return {
        ...base,
        treasureMult,
        boneMult,
        shortMod: `+${treasurePct}% Treasure, +${bonePct}% Bones`,
        modLabel: `+${treasurePct}% Treasure · +${bonePct}% Bones (${millLabel})`,
        desc: `Crisp gusts spin your ${millLabel} — uncovering +${treasurePct}% rare treasures and boosting Bone payouts by +${bonePct}%.`
      };
    }

    if (base.id === 'rain' || base.id === 'heavyRain' || base.id === 'twilight' || base.id === 'aurora') {
      const decorBonuses = getDecorBonuses();
      if (decorBonuses.lampCount <= 0 && decorBonuses.gazeboCount <= 0) return base;
      const magicAdd = Math.round((base.magicAdd + decorBonuses.twilightRainMagicAdd) * 10000) / 10000;
      const boneMult = Math.round((base.boneMult + decorBonuses.twilightRainBoneAdd) * 100) / 100;
      const xpMult = Math.round((base.xpMult + decorBonuses.twilightRainXpAdd) * 100) / 100;

      const magicPctStr = formatPctShort(magicAdd);
      const bonePct = Math.round((boneMult - 1) * 100);
      const xpPct = Math.round((xpMult - 1) * 100);

      const sources: string[] = [];
      if (decorBonuses.lampCount > 0) {
        sources.push(decorBonuses.lampCount === 1 ? 'Lamp' : `${decorBonuses.lampCount} Lamps`);
      }
      if (decorBonuses.gazeboCount > 0) sources.push('Gazebo');
      const sourceLabel = sources.join(' & ');

      const modParts: string[] = [];
      if (base.shinyMult > 1) modParts.push(`${base.shinyMult}× Shiny`);
      if (magicAdd > 0) modParts.push(`+${magicPctStr}% Magic`);
      if (bonePct > 0) modParts.push(`+${bonePct}% Bones`);
      if (xpPct > 0) modParts.push(`+${xpPct}% XP`);
      if (base.walkSpeedMult < 1) modParts.push(`-${Math.round((1 - base.walkSpeedMult) * 100)}% Walk`);

      const shortMod =
        base.id === 'aurora'
          ? `2× Shiny, +${bonePct}% Bones`
          : base.id === 'rain'
            ? `+${magicPctStr}% Magic, +${bonePct}% Bones`
            : `+${xpPct}% XP, +${bonePct}% Bones`;

      const weatherMood =
        base.id === 'rain' || base.id === 'heavyRain'
          ? 'in the rain'
          : base.id === 'aurora'
            ? 'under the aurora'
            : 'in the twilight glow';

      return {
        ...base,
        magicAdd,
        boneMult,
        xpMult,
        shortMod,
        modLabel: `${modParts.join(' · ')} (${sourceLabel})`,
        desc: `Your cozy ${sourceLabel} shines ${weatherMood} — granting ${modParts.join(', ')}.`
      };
    }

    if (base.id === 'snow') {
      const decorBonuses = getDecorBonuses();
      if (decorBonuses.campfireCount <= 0) return base;
      const boneMult = Math.round((base.boneMult + decorBonuses.snowBoneAdd) * 100) / 100;
      const xpMult = Math.round((base.xpMult + decorBonuses.snowXpAdd) * 100) / 100;
      const bonePct = Math.round((boneMult - 1) * 100);
      const xpPct = Math.round((xpMult - 1) * 100);
      const fireLabel = decorBonuses.campfireCount === 1 ? 'Campfire' : `${decorBonuses.campfireCount} Campfires`;
      return {
        ...base,
        boneMult,
        xpMult,
        shortMod: `+${bonePct}% Bones, +${xpPct}% XP`,
        modLabel: `+${bonePct}% Bones · +${xpPct}% XP (${fireLabel})`,
        desc: `Your crackling ${fireLabel} keeps the pack warm in the snow — boosting Bone payouts by +${bonePct}% and Pup XP by +${xpPct}%.`
      };
    }
    return base;
  }

  function getCurrentWeather(): WeatherConfig {
    return getEffectiveWeatherConfig(getWeatherIdForHour(currentWeatherHour));
  }

  function getNextWeatherInfo(nowMs = Date.now()): { next: WeatherConfig; msRemaining: number } {
    const currentScheduled = getWeatherIdForHour(currentWeatherHour);
    let nextHour = currentWeatherHour + 1;
    if (currentScheduled === 'aurora') {
      let guard = 0;
      while (getWeatherIdForHour(nextHour) === 'aurora' && guard < 12) {
        nextHour++;
        guard++;
      }
    }
    const msRemaining = Math.max(0, nextHour * 3600000 - nowMs);
    return {
      next: WEATHER_TYPES[getWeatherIdForHour(nextHour)],
      msRemaining
    };
  }

  function getToyFloorBreakdown(now = Date.now()): {
    ownedCount: number;
    floorBonus: number;
    freshCount: number;
    freshFloorBonus: number;
  } {
    const state = getState();
    let ownedCount = 0;
    let floorBonus = 0;
    let freshCount = 0;
    if (state.hasTennisBall) {
      ownedCount += 1;
      floorBonus += 1 + Math.min(2, Math.floor(Math.max(0, state.digPower - BASE_DIG_POWER) / 7));
      if (isFreshBallActive(now)) freshCount += 1;
    }
    if (state.hasDuck) {
      ownedCount += 1;
      floorBonus += 1 + Math.min(2, Math.floor(Math.max(0, state.idleMultiplier - BASE_IDLE_MULTIPLIER) / 0.10));
      if (isFreshDuckActive(now)) freshCount += 1;
    }
    if (state.hasFrisbee) {
      ownedCount += 1;
      floorBonus += 1 + Math.min(2, Math.floor(Math.max(0, state.speedMultiplier - BASE_SPEED_MULTIPLIER) / 0.35));
      if (isFreshFrisbeeActive(now)) freshCount += 1;
    }
    return {
      ownedCount,
      floorBonus,
      freshCount,
      freshFloorBonus: Math.min(HAPPINESS_MAX_FRESH_TOY_FLOOR, freshCount * FRESH_TOY_COZY_FLOOR_BONUS)
    };
  }

  function getDecorFloorBonus(): number {
    const state = getState();
    return getDecorBonuses().cozyFloorBonus + (state.parkExpanded ? PARK_EXPANSION_COZY_FLOOR_BONUS : 0);
  }

  function getPackHappinessCap(): number {
    const rawCap = HAPPINESS_BASE_CAP + getDecorFloorBonus();
    return Math.min(HAPPINESS_MAX, Math.round(rawCap * 10) / 10);
  }

  function isEcstaticUnlocked(): boolean {
    return getPackHappinessCap() >= 90;
  }

  function getEcstaticDecorDecayMult(): number {
    const extraDecor = Math.max(0, getDecorFloorBonus() - HAPPINESS_ECSTATIC_DECOR_REQ);
    return Math.max(0.50, 1 - extraDecor * 0.02);
  }

  function getCozyFloor(now = Date.now()): number {
    const state = getState();
    const toyInfo = getToyFloorBreakdown(now);
    const decorFloor = getDecorFloorBonus();
    const treasureFloor = getPerkMultipliers().cozyFloorAdd;
    const packTraitFloor = computePackCozyFloorBonus(state.roster || []);
    const permanentFloor = Math.min(
      HAPPINESS_MAX_FLOOR,
      HAPPINESS_BASE_FLOOR + toyInfo.floorBonus + decorFloor + treasureFloor + packTraitFloor
    );
    return Math.min(
      getPackHappinessCap(),
      Math.round((permanentFloor + toyInfo.freshFloorBonus) * 10) / 10
    );
  }

  function getHappinessTierIndex(value: number): number {
    if (Math.round(value) >= 90 && isEcstaticUnlocked()) return 3;
    if (value >= 70) return 2;
    if (value >= 50) return 1;
    return 0;
  }

  function getLiveTreatAppetiteInfo(nowMs = Date.now()): TreatAppetiteInfo {
    const state = getState();
    const hasShopTreat = getActiveTreatTypeCount() > 0;
    const lastFed = typeof state.lastTreatAt === 'number' && Number.isFinite(state.lastTreatAt) && state.lastTreatAt > 0
      ? state.lastTreatAt
      : nowMs;
    return getTreatAppetiteInfo(computeAwakeElapsedMs(lastFed, nowMs), hasShopTreat, {
      satisfiedMs: TREAT_SATISFIED_LIVE_MS,
      hungryMs: TREAT_HUNGRY_LIVE_MS,
      hungryDecayMult: TREAT_HUNGRY_DECAY_MULT,
      cravingDecayMult: TREAT_CRAVING_DECAY_MULT,
      cravingFloorDrop: TREAT_CRAVING_FLOOR_DROP
    });
  }

  function getEffectiveHappinessFloor(nowMs = Date.now()): number {
    const cozyFloor = getCozyFloor(nowMs);
    const appetite = getLiveTreatAppetiteInfo(nowMs);
    if (appetite.floorDrop <= 0) return cozyFloor;
    const minFloor = Math.min(cozyFloor, HAPPINESS_CRAVING_MIN_FLOOR);
    return Math.max(minFloor, Math.round((cozyFloor - appetite.floorDrop) * 10) / 10);
  }

  function getActiveFreeSnapsMult(overrideActive?: boolean, nowMs = Date.now()): number {
    const active = typeof overrideActive === 'boolean'
      ? overrideActive
      : getFreeTreatCooldownMs(nowMs) > 0;
    return active ? 1 + FREE_TREAT_BONE_BONUS : 1;
  }

  function getPackHappinessInfo(moodOverride?: number, cozyFloorOverride?: number): HappinessInfo {
    const state = getState();
    const cap = getPackHappinessCap();
    const floor = typeof cozyFloorOverride === 'number' && Number.isFinite(cozyFloorOverride)
      ? Math.max(0, Math.min(cap, cozyFloorOverride))
      : getCozyFloor();
    const raw = typeof moodOverride === 'number' && Number.isFinite(moodOverride)
      ? moodOverride
      : typeof state.packHappiness === 'number' && !Number.isNaN(state.packHappiness)
        ? state.packHappiness
        : floor;
    const minAllowed = typeof moodOverride === 'number' && Number.isFinite(moodOverride)
      ? Math.min(floor, HAPPINESS_CRAVING_MIN_FLOOR)
      : Math.min(
          floor,
          getEffectiveHappinessFloor(),
          Number.isFinite(raw) ? Math.max(HAPPINESS_CRAVING_MIN_FLOOR, raw) : floor
        );
    const value = Math.max(minAllowed, Math.min(cap, raw));
    const roundedPct = Math.round(value);

    if (roundedPct >= 90 && isEcstaticUnlocked()) {
      return {
        value,
        roundedPct,
        floor,
        tier: 'ecstatic',
        name: 'Ecstatic',
        icon: 'moodEcstatic',
        boneMult: 1.18,
        xpMult: 1.15,
        paceMult: 1.08,
        magicAdd: 0.02,
        wagMult: 1.48,
        wagAmp: 1.35,
        shortBonus: '+18%',
        bonusSummary: '+18% Bones | +15% XP | +8% Pace | +2% Magic'
      };
    }
    if (value >= 70) {
      return {
        value,
        roundedPct,
        floor,
        tier: 'joyful',
        name: 'Joyful',
        icon: 'moodJoyful',
        boneMult: 1.10,
        xpMult: 1.10,
        paceMult: 1.04,
        magicAdd: 0,
        wagMult: 1.26,
        wagAmp: 1.2,
        shortBonus: '+10%',
        bonusSummary: '+10% Bones & XP | +4% Pace'
      };
    }
    if (value >= 50) {
      return {
        value,
        roundedPct,
        floor,
        tier: 'happy',
        name: 'Happy',
        icon: 'moodHappy',
        boneMult: 1.05,
        xpMult: 1.05,
        paceMult: 1.0,
        magicAdd: 0,
        wagMult: 1.12,
        wagAmp: 1.08,
        shortBonus: '+5%',
        bonusSummary: '+5% Bones & XP'
      };
    }
    return {
      value,
      roundedPct,
      floor,
      tier: 'cozy',
      name: 'Cozy',
      icon: 'moodCozy',
      boneMult: 1.0,
      xpMult: 1.0,
      paceMult: 1.0,
      magicAdd: 0,
      wagMult: 1.0,
      wagAmp: 1.0,
      shortBonus: `${roundedPct}%`,
      bonusSummary: 'Base cozy mood'
    };
  }

  function addPackHappiness(delta: number, _announceTierUp = true): void {
    const state = getState();
    const effectiveFloor = getEffectiveHappinessFloor();
    const cap = getPackHappinessCap();
    const rawCur = Number(state.packHappiness);
    const baseCur = Number.isFinite(rawCur) ? rawCur : effectiveFloor;
    const minFloor = Math.min(effectiveFloor, Math.max(HAPPINESS_CRAVING_MIN_FLOOR, baseCur));
    const prev = Math.max(minFloor, Math.min(cap, baseCur));
    const prevTier = getHappinessTierIndex(prev);
    const next = Math.max(minFloor, Math.min(cap, prev + delta));
    state.packHappiness = next;

    if (next >= 70) {
      state.everJoyful = true;
      recordDailyProgress('joyfulReached', 1, true);
    }
    if (next >= 90 && isEcstaticUnlocked()) {
      state.everEcstatic = true;
    }
    const unlockedRunMaxHappiness = !state.runMaxHappinessReached && cap >= 100 && next >= 99.5;
    if (unlockedRunMaxHappiness) {
      state.runMaxHappinessReached = true;
    }

    const nextTier = getHappinessTierIndex(next);
    if (nextTier !== prevTier || unlockedRunMaxHappiness) {
      updateUI();
    } else if (Math.round(next) !== Math.round(prev)) {
      refreshMoodHUD();
    }
  }

  function awardPlayMood(baseAmount: number, traitBonus = 0): void {
    const state = getState();
    const nowMs = Date.now();
    if (nowMs - lastPlayMoodAt < PLAY_MOOD_COOLDOWN_MS) return;
    lastPlayMoodAt = nowMs;
    const effectiveFloor = getEffectiveHappinessFloor(nowMs);
    const playCap = Math.min(HAPPINESS_PASSIVE_PLAY_CAP, getPackHappinessCap());
    const rawCur = Number(state.packHappiness);
    const cur = Number.isFinite(rawCur)
      ? Math.max(Math.min(effectiveFloor, HAPPINESS_CRAVING_MIN_FLOOR), rawCur)
      : effectiveFloor;
    if (cur >= playCap) return;
    const gain = Math.min(baseAmount + traitBonus, playCap - cur);
    if (gain > 0) {
      addPackHappiness(gain);
    }
  }

  function getActiveXpBoostMult(): number {
    const state = getState();
    const treatMult = state.xpTreatTimer > 0
      ? 1 + (TREAT_CONFIG.treatXp.xpBonus || 1.0)
      : 1;
    const packTraits = getPackTraitBonuses();
    return (
      treatMult *
      getDecorBonuses().xpMult *
      getCurrentWeather().xpMult *
      getPackHappinessInfo().xpMult *
      getPerkMultipliers().xpMult *
      getPrestigeXpMult(getCurrentPrestigeBonus()) *
      (1 + packTraits.packXpAura) *
      (1 + packTraits.packRottweilerXpAura)
    );
  }

  function getActiveCupMult(overrideActive?: boolean): number {
    const state = getState();
    const active = typeof overrideActive === 'boolean' ? overrideActive : state.pupCupTimer > 0;
    return active ? 1 + TREAT_CONFIG.treatCup.payoutBonus : 1;
  }

  function getActiveFeastAndBaconMult(overrideFeast?: boolean, overrideBacon?: boolean): number {
    const state = getState();
    let mult = 1;
    const feastActive = typeof overrideFeast === 'boolean' ? overrideFeast : state.feastTimer > 0;
    if (feastActive) {
      mult *= 1 + TREAT_CONFIG.treatFeast.payoutBonus;
    }
    const baconActive = typeof overrideBacon === 'boolean' ? overrideBacon : state.baconTimer > 0;
    if (baconActive) {
      mult *= 1 + TREAT_CONFIG.treatBacon.payoutBonus;
    }
    return mult;
  }

  function getActiveBaconPaceMult(overrideBacon?: boolean): number {
    const state = getState();
    const baconActive = typeof overrideBacon === 'boolean' ? overrideBacon : state.baconTimer > 0;
    return baconActive ? 1 + (TREAT_CONFIG.treatBacon.paceBonus || 0.35) : 1;
  }

  function getMaxOfflineSeconds(): number {
    return hasGrandDoghousePlaced() ? MANOR_MAX_OFFLINE_SECONDS : BASE_MAX_OFFLINE_SECONDS;
  }

  function getUntreatedPackBonesPerMin(): number {
    const state = getState();
    return Math.max(0, getEstimatedPackRates({
      cupActive: false,
      feastActive: false,
      baconActive: false,
      kongActive: false,
      xpTreatActive: false,
      freeSnapsActive: false,
      digPowerOverride: Math.max(BASE_DIG_POWER, Math.min(MAX_DIG_POWER, Number(state.digPower) || BASE_DIG_POWER)),
      speedMultOverride: Math.max(BASE_SPEED_MULTIPLIER, Math.min(MAX_SPEED_MULTIPLIER, Number(state.speedMultiplier) || BASE_SPEED_MULTIPLIER))
    }).bonesPerMin);
  }

  function getTreatCost(costKey: string, untreatedBonesPerMin?: number): number {
    const econ = TREAT_CONFIG[costKey];
    if (!econ) return 0;
    const baseBpm = typeof untreatedBonesPerMin === 'number'
      ? untreatedBonesPerMin
      : getUntreatedPackBonesPerMin();
    const boneCap = getCurrentBoneCap();
    const dynamicCap = Math.max(econ.priceCap, Math.round(boneCap * (econ.capShareOfBoneCap || 0.03)));
    const scaled = baseBpm * econ.bpmFactor;
    const clamped = Math.max(econ.baseCost, Math.min(dynamicCap, scaled));
    return Math.max(econ.baseCost, Math.min(dynamicCap, roundTreatCost(clamped)));
  }

  function getFreshToyCost(kind: 'ball' | 'duck' | 'frisbee', untreatedBonesPerMin?: number): number {
    const cfg = FRESH_TOY_PRICING[kind];
    if (!cfg) return 0;
    const baseBpm = typeof untreatedBonesPerMin === 'number'
      ? untreatedBonesPerMin
      : getUntreatedPackBonesPerMin();
    return computeFreshToyCost(kind, baseBpm, getCurrentBoneCap());
  }

  function getGridSize(): number {
    return getState().parkExpanded ? EXPANDED_GRID_SIZE : BASE_GRID_SIZE;
  }

  function getMaxDogs(): number {
    const state = getState();
    return getSafeMaxActiveDogs(
      state.parkExpanded,
      Array.isArray(state.roster) ? state.roster.length : 0,
      BASE_MAX_DOGS,
      EXPANDED_MAX_DOGS
    );
  }

  let computingBoneCap = false;
  let lastCachedUntreatedBpm = 0;

  function getCurrentBoneCap(): number {
    const state = getState();
    let untreatedBpm = lastCachedUntreatedBpm;
    if (!computingBoneCap) {
      computingBoneCap = true;
      try {
        untreatedBpm = getUntreatedPackBonesPerMin();
        lastCachedUntreatedBpm = untreatedBpm;
      } finally {
        computingBoneCap = false;
      }
    }
    return getEffectiveBoneCap(state.prestigeLevel, state.boneVaultLevel || 0, untreatedBpm);
  }

  function getCurrentPrestigeBonus(): number {
    return normalizePrestigeBonus(getState().prestigeBonusTotal);
  }

  function showBoneCapCongratsModal(): void {
    const modal = document.getElementById('boneCapModal');
    const text = document.getElementById('boneCapModalText');
    const boneCap = getCurrentBoneCap();
    if (text) {
      text.textContent = `Congratulations! You reached the maximum cap of ${boneCap.toLocaleString()} Bones. Spend some bones on dogs, toys, or treats to collect more bones!`;
    }
    if (modal) {
      modal.style.display = 'flex';
    }
  }

  function triggerBoneCapMessageOnce(): void {
    const state = getState();
    if (!state.boneCapEverShown) {
      state.boneCapEverShown = true;
      state.boneCapReachedNotified = true;
      showBoneCapCongratsModal();
    }
  }

  function awardRetirementBones(amount: number): number {
    const state = getState();
    const safeRefund = Math.max(0, Math.floor(Number(amount) || 0));
    if (safeRefund <= 0) return 0;

    const boneCap = getCurrentBoneCap();
    const currentBones = Math.max(0, Math.min(boneCap, Number(state.bones) || 0));
    const spaceLeft = Math.max(0, boneCap - currentBones);
    const actualAdded = Math.min(safeRefund, spaceLeft);
    state.bones = currentBones + actualAdded;
    // Retirement refunds return previously spent/earned value and must not inflate lifetime or Legacy run totals
    if (state.bones >= boneCap) {
      state.bones = boneCap;
      state.runBoneCapReached = true;
      triggerBoneCapMessageOnce();
    }
    return actualAdded;
  }

  function recordOwnedBreed(rawBreed: string): void {
    const state = getState();
    const key = normalizeBreedKey(rawBreed);
    if (!Array.isArray(state.uniqueBreedsOwned)) {
      state.uniqueBreedsOwned = [];
    }
    if (!state.uniqueBreedsOwned.includes(key)) {
      state.uniqueBreedsOwned.push(key);
    }
  }

  function addRegularBones(rawAmount: number, countForDaily = true): number {
    const state = getState();
    const amount = Math.max(0, Number(rawAmount) || 0);
    if (amount <= 0) return 0;

    if (typeof state.lifetimeBones !== 'number' || Number.isNaN(state.lifetimeBones)) {
      state.lifetimeBones = 0;
    }

    const boneCap = getCurrentBoneCap();
    const currentBones = Math.max(0, Number(state.bones) || 0);
    if (currentBones >= boneCap) {
      state.runBoneCapReached = true;
      triggerBoneCapMessageOnce();
      return 0;
    }

    const spaceLeft = boneCap - currentBones;
    const added = Math.min(amount, spaceLeft);
    state.bones = currentBones + added;
    state.lifetimeBones += added;
    state.runBonesEarned = Math.max(0, Number(state.runBonesEarned) || 0) + added;
    if (countForDaily && added > 0) {
      recordDailyProgress('bonesEarned', added);
    }

    if (state.bones >= boneCap) {
      state.bones = boneCap;
      state.runBoneCapReached = true;
      triggerBoneCapMessageOnce();
    }

    return added;
  }

  function addMagicBones(rawAmount: number, fromDigOrTap = false): number {
    const state = getState();
    const amount = Math.max(0, Number(rawAmount) || 0);
    if (amount <= 0) return 0;
    if (typeof state.lifetimeBones !== 'number' || Number.isNaN(state.lifetimeBones)) {
      state.lifetimeBones = 0;
    }
    if (typeof state.lifetimeMagicBones !== 'number' || Number.isNaN(state.lifetimeMagicBones)) {
      state.lifetimeMagicBones = 0;
    }
    state.magicBones = (Number(state.magicBones) || 0) + amount;
    state.lifetimeBones += amount;
    state.lifetimeMagicBones += amount;
    if (fromDigOrTap) {
      recordDailyProgress('magicDigs', amount);
    }
    return amount;
  }

  function spendRegularBones(cost: number): void {
    const state = getState();
    const amt = Math.max(0, Number(cost) || 0);
    state.bones = Math.max(0, (Number(state.bones) || 0) - amt);
    if (state.bones < getCurrentBoneCap()) {
      state.boneCapReachedNotified = false;
    }
  }

  function syncBreedCountsFromRoster(): void {
    const state = getState();
    Object.keys(state.dogs).forEach(b => {
      state.dogs[b] = 0;
    });
    state.shinyDogs = [];

    state.roster.forEach(entry => {
      if (entry.isShiny) {
        state.shinyDogs.push({ breed: entry.breed, color: entry.shinyColor });
      } else if (state.dogs[entry.breed] !== undefined) {
        state.dogs[entry.breed]++;
      }
    });
  }

  function getTotalDogs(): number {
    return getState().roster.length;
  }

  function getPerkMultipliers(): TreasureBonuses {
    const state = getState();
    const perks = Array.isArray(state.perks) ? state.perks : [];
    let key = String(perks.length);
    for (let i = 0; i < perks.length; i++) {
      const p = perks[i];
      key += '|' + (p ? (p.id || p.name || '') : '');
    }
    if (cachedPerkBonusesVal && key === cachedPerkBonusesKey) {
      return cachedPerkBonusesVal;
    }
    const next = computeTreasureBonuses(perks);
    cachedPerkBonusesKey = key;
    cachedPerkBonusesVal = next;
    return next;
  }

  function getDogDugScaling(entry: RosterEntry): number {
    const rawDug = entry && entry.bonesEarned ? entry.bonesEarned : 0;
    if (rawDug <= 0) return 0;
    const dug = Math.min(PACK_GROWTH_DUG_CAP, rawDug);
    const stats = getEffectiveBreedStats(entry);
    return Math.sqrt(dug) * DIG_MULT_SQRT_SCALE * stats.packGrowth;
  }

  function getPackGrowthBonus(): number {
    const state = getState();
    let dugSum = 0;
    state.roster.forEach(r => {
      dugSum += getDogDugScaling(r);
    });
    const packTraits = getPackTraitBonuses();
    return dugSum * (1 + packTraits.packGrowthAura);
  }

  function getDigMultiplier(overrides?: DigMultiplierOverrides): number {
    const state = getState();
    const dugSum = getPackGrowthBonus();
    const { boneMult, workBonus } = getPerkMultipliers();
    const treatDigMult = getActiveFeastAndBaconMult(overrides?.feastActive, overrides?.baconActive);
    const freeSnapsMult = getActiveFreeSnapsMult(overrides?.freeSnapsActive);
    const decorMult = getDecorBonuses().payoutMult;
    const moodInfo = getPackHappinessInfo(overrides?.moodOverride, overrides?.cozyFloorOverride);
    const moodBoneMult = moodInfo.boneMult;
    const weather = overrides?.weatherOverride || getCurrentWeather();
    const fullMoonActive = typeof overrides?.fullMoonOverride === 'boolean' ? overrides.fullMoonOverride : isFullMoonDay();
    const fullMoonBoneMult = fullMoonActive ? FULL_MOON_BONE_MULT : 1;
    const anyTreatActive =
      typeof overrides?.anyTreatActive === 'boolean'
        ? overrides.anyTreatActive
        : (typeof overrides?.cupActive === 'boolean' ? overrides.cupActive : state.pupCupTimer > 0) ||
          (typeof overrides?.feastActive === 'boolean' ? overrides.feastActive : state.feastTimer > 0) ||
          (typeof overrides?.baconActive === 'boolean' ? overrides.baconActive : state.baconTimer > 0) ||
          (typeof overrides?.kongActive === 'boolean' ? overrides.kongActive : state.kongTimer > 0) ||
          (typeof overrides?.xpTreatActive === 'boolean' ? overrides.xpTreatActive : state.xpTreatTimer > 0) ||
          (typeof overrides?.freeSnapsActive === 'boolean' ? overrides.freeSnapsActive : getFreeTreatCooldownMs() > 0);
    const packTraits = getPackTraitBonuses({
      weatherId: weather.id,
      anyTreatActive,
      moodTier: moodInfo.tier,
      isMaxHappiness: getPackHappinessCap() >= 100 && moodInfo.roundedPct >= 100
    });
    const weatherBoneMult = weather.boneMult;
    const effectiveSpeed = typeof overrides?.speedMultOverride === 'number'
      ? overrides.speedMultOverride
      : getEffectiveSpeedMultiplier();
    const prestigeBoneMult = getPrestigeBoneMult(getCurrentPrestigeBonus());
    return (DIG_MULT_BASE + dugSum) * effectiveSpeed * treatDigMult * freeSnapsMult * workBonus * boneMult * decorMult * moodBoneMult * weatherBoneMult * fullMoonBoneMult * (1 + packTraits.packBoneAura) * prestigeBoneMult;
  }

  function getAverageBonesPerDig(overrides?: { digPowerOverride?: number; speedMultOverride?: number }): number {
    const state = getState();
    const effectiveDigPower = typeof overrides?.digPowerOverride === 'number'
      ? overrides.digPowerOverride
      : getEffectiveDigPower();
    if (!state.roster || state.roster.length === 0) return effectiveDigPower;
    return getEstimatedPackRates({
      digPowerOverride: effectiveDigPower,
      speedMultOverride: overrides?.speedMultOverride
    }).avgBonesPerDig;
  }

  function getEstimatedPackRates(overrides?: EstimatedPackRatesOverrides): EstimatedPackRatesResult {
    const state = getState();
    if (!state.roster || state.roster.length === 0) {
      return { avgBonesPerDig: 0, bonesPerMin: 0, magicPerHour: 0, digsPerMin: 0, perDogRates: [] };
    }
    const weather = overrides?.weatherOverride || getCurrentWeather();
    const fullMoonActive = typeof overrides?.fullMoonOverride === 'boolean' ? overrides.fullMoonOverride : isFullMoonDay();
    const fullMoonMagicAdd = fullMoonActive ? FULL_MOON_MAGIC_ADD : 0;
    const cupMult = getActiveCupMult(overrides?.cupActive);
    const kongActive = typeof overrides?.kongActive === 'boolean' ? overrides.kongActive : state.kongTimer > 0;
    const xpTreatActive = typeof overrides?.xpTreatActive === 'boolean' ? overrides.xpTreatActive : state.xpTreatTimer > 0;
    const anyTreatActive =
      (typeof overrides?.cupActive === 'boolean' ? overrides.cupActive : state.pupCupTimer > 0) ||
      (typeof overrides?.feastActive === 'boolean' ? overrides.feastActive : state.feastTimer > 0) ||
      (typeof overrides?.baconActive === 'boolean' ? overrides.baconActive : state.baconTimer > 0) ||
      kongActive ||
      xpTreatActive ||
      (typeof overrides?.freeSnapsActive === 'boolean' ? overrides.freeSnapsActive : getFreeTreatCooldownMs() > 0);
    const packDigMult = getDigMultiplier({
      cupActive: overrides?.cupActive,
      feastActive: overrides?.feastActive,
      baconActive: overrides?.baconActive,
      kongActive,
      xpTreatActive,
      freeSnapsActive: overrides?.freeSnapsActive,
      anyTreatActive,
      speedMultOverride: overrides?.speedMultOverride,
      weatherOverride: weather,
      fullMoonOverride: fullMoonActive,
      moodOverride: overrides?.moodOverride,
      cozyFloorOverride: overrides?.cozyFloorOverride
    });
    const effectiveDigPower = typeof overrides?.digPowerOverride === 'number'
      ? overrides.digPowerOverride
      : getEffectiveDigPower();
    const baconPaceMult = getActiveBaconPaceMult(overrides?.baconActive);
    const { workBonus, magicBonus, paceMult: treasurePaceMult, xpMult: treasureXpMult, treasureOddsMult } = getPerkMultipliers();
    const decorBonuses = getDecorBonuses();
    const decorMagic = decorBonuses.magicAdd;
    const moodInfo = getPackHappinessInfo(overrides?.moodOverride, overrides?.cozyFloorOverride);
    const isHighMood = moodInfo.tier === 'joyful' || moodInfo.tier === 'ecstatic';
    const isMaxHappiness = getPackHappinessCap() >= 100 && moodInfo.roundedPct >= 100;
    const packTraits = getPackTraitBonuses({
      weatherId: weather.id,
      anyTreatActive,
      moodTier: moodInfo.tier,
      isMaxHappiness
    });
    const xpTreatMult = (xpTreatActive ? 1 + (TREAT_CONFIG.treatXp.xpBonus || 1.0) : 1) *
      decorBonuses.xpMult *
      weather.xpMult *
      moodInfo.xpMult *
      treasureXpMult *
      getPrestigeXpMult(getCurrentPrestigeBonus()) *
      (1 + packTraits.packXpAura) *
      (1 + packTraits.packRottweilerXpAura);
    const expandedWalkMult = state.parkExpanded ? 1 + PARK_EXPANSION_WALK_BONUS : 1;

    const baseVisualPace =
      Math.min(1.6, 1 + Math.log1p(Math.max(0, workBonus - 1)) * 0.25) *
      weather.digSpeedMult *
      moodInfo.paceMult *
      baconPaceMult *
      decorBonuses.paceMult *
      treasurePaceMult *
      (1 + packTraits.packPaceAura);

    const digChance = anyTreatActive ? 0.62 : 0.50;
    const strollsPerDig = (1 - digChance) / digChance;
    const avgWalkDist = 0.54 * (getGridSize() - 1.24);
    const packCount = state.roster.length;
    const hasSlide = (state.placedDecorations || []).some(d => d.type === 'slide');
    const slideAvail = 1 / Math.max(1, 1 + (packCount - 1) * 0.12);
    const waterSources = 1 + (state.placedDecorations || []).filter(d => d.type === 'fountain').length;
    const drinkAvail = Math.min(1, waterSources / Math.max(1, packCount * 0.22));
    const pDrink = 0.10 * drinkAvail;
    const openWaterCount = getOpenWaterTiles().length;
    const hasWaterTiles = openWaterCount > 0;
    const swimAvail = hasWaterTiles ? Math.min(1, openWaterCount / Math.max(1, packCount * 0.18)) : 0;
    const pSwim = SWIM_TRIGGER_CHANCE * swimAvail;
    const avgSwimDurationSec = (SWIM_DURATION_MIN_SEC + SWIM_DURATION_MAX_SEC) * 0.5;
    const avgSwimCooldownSec = (SWIM_COOLDOWN_MIN_SEC + SWIM_COOLDOWN_MAX_SEC) * 0.5;
    const avgNapCooldownSec = (DAY_SLEEP_COOLDOWN_MIN_SEC + DAY_SLEEP_COOLDOWN_MAX_SEC) * 0.5;

    let bonesPerMin = 0;
    let magicPerHour = 0;
    let totalDigsPerMin = 0;
    let totalRegularDigsPerMin = 0;
    const perDogRates: EstimatedPackRatesResult['perDogRates'] = [];

    state.roster.forEach(entry => {
      const cfg = BREED_CONFIG[entry.breed] || BREED_CONFIG.aussie;
      const stats = getEffectiveBreedStats(entry);
      const levelMult = getDogLevelBonusMult(entry);
      const trait = getBreedTrait(entry.breed);
      const weatherMatch = getMatchingWeatherAffinity(trait, weather.id);

      const walkMult = Math.max(0.5, stats.walkMult || 1.1) * expandedWalkMult * weather.walkSpeedMult;
      const digRateMult =
        1 +
        (trait.digSpeedBonus || 0) +
        (anyTreatActive ? (trait.treatDigSpeedBonus || 0) : 0) +
        packTraits.packDigSpeedAura;
      const baseDogVisualPace = baseVisualPace * (1 + (weatherMatch?.paceBonus || 0));
      const rawNapChance = 0.14 * (trait.napChanceMult ?? 1);
      const napChance = rawNapChance <= 0 ? 0 : Math.max(0.02, Math.min(0.32, rawNapChance));
      const avgNapSec = ((DAY_SLEEP_MIN_SEC + DAY_SLEEP_MAX_SEC) * 0.5 * (trait.napDurationMult ?? 1)) / baconPaceMult;
      const drinkBoostSec = 18 * (trait.drinkBoostDurationMult ?? 1);

      const calcCore = (vPace: number, effNapPerRoll: number) => {
        const pExit = Math.max(0.25, 0.64 - effNapPerRoll);
        const preWalkRestSec =
          (0.20 / pExit) * (4.85 + 1.45 / vPace) +
          (0.16 / pExit) * (5.90 + 1.60 / vPace);
        const postStrollSec =
          0.35 * (4.85 + 1.45 / vPace) +
          0.20 * (5.90 + 1.60 / vPace) +
          0.45 * (2.30 / vPace);
        const avgWalkSec = avgWalkDist / (walkMult * vPace);
        const baseDigSec = (stats.digSec || 1.5) / (vPace * digRateMult);
        const avgDigSec = trait.quickBurrowEvery && trait.quickBurrowEvery > 1
          ? (baseDigSec * (trait.quickBurrowEvery - 1) + 0.25) / trait.quickBurrowEvery
          : baseDigSec;
        const digBranchSec = avgWalkSec + avgDigSec + 2.0 / vPace + preWalkRestSec;
        const strollBranchSec = avgWalkSec + postStrollSec + preWalkRestSec;
        const activeDigCycleSec = digBranchSec + strollsPerDig * strollBranchSec;
        const avgDecisionGapSec = activeDigCycleSec / (1 + strollsPerDig);
        const avgIdleRollGapSec = avgDecisionGapSec * pExit;
        return { preWalkRestSec, avgWalkSec, activeDigCycleSec, avgDecisionGapSec, avgIdleRollGapSec };
      };

      const p1 = calcCore(baseDogVisualPace, napChance > 0 ? 0.05 : 0);
      const drinkAction1 = p1.avgWalkSec + 2.55 + 0.65 / baseDogVisualPace + p1.preWalkRestSec;
      const drinkWaitDecisions = 1 / Math.max(0.01, pDrink) - 0.5;
      const drinkCycle1 = 70 + drinkWaitDecisions * p1.avgDecisionGapSec + drinkAction1;
      const hydratedShare = Math.min(0.45, drinkBoostSec / Math.max(1, drinkCycle1));

      const slideAction1 = p1.avgWalkSec + 1.40 + 1.15 / baseDogVisualPace + p1.preWalkRestSec;
      const slideWaitDecisions = 1 / Math.max(0.01, 0.32 * slideAvail) - 0.5;
      const slideCycle1 = 20 + slideWaitDecisions * p1.avgDecisionGapSec + slideAction1;
      const slideRushShare1 = hasSlide ? Math.min(0.65, SLIDE_RUSH_DURATION_SEC / Math.max(1, slideCycle1)) : 0;

      const dogVisualPace = baseDogVisualPace * (1 + 0.18 * hydratedShare) * (1 + SLIDE_RUSH_PACE_BONUS * slideRushShare1);

      let effNapPerRoll = 0;
      let napWaitRolls = Infinity;
      if (napChance > 0) {
        const napAction1 = avgNapSec + 1.70 / dogVisualPace;
        napWaitRolls = 1 / Math.max(0.01, napChance * (1 - hydratedShare)) - 0.5;
        const napCycle1 = avgNapCooldownSec + napWaitRolls * p1.avgIdleRollGapSec + napAction1;
        const rollsPerNapCycle = Math.max(1, (napCycle1 - napAction1) / Math.max(0.5, p1.avgIdleRollGapSec));
        effNapPerRoll = Math.min(0.22, 1 / rollsPerNapCycle);
      }

      const p2 = calcCore(dogVisualPace, effNapPerRoll);
      const drinkActionSec = p2.avgWalkSec + 2.55 + 0.65 / dogVisualPace + p2.preWalkRestSec;
      const avgDrinkCycleSec = 70 + drinkWaitDecisions * p2.avgDecisionGapSec + drinkActionSec;
      const drinkTimeShare = Math.min(0.18, drinkActionSec / Math.max(1, avgDrinkCycleSec));

      const slideActionSec = p2.avgWalkSec + 1.40 + 1.15 / dogVisualPace + p2.preWalkRestSec;
      const avgSlideCycleSec = 20 + slideWaitDecisions * p2.avgDecisionGapSec + slideActionSec;
      const slideTimeShare = hasSlide ? Math.min(0.26, slideActionSec / Math.max(1, avgSlideCycleSec)) : 0;
      const slideRushShare = hasSlide ? Math.min(0.65, SLIDE_RUSH_DURATION_SEC / Math.max(1, avgSlideCycleSec)) : 0;

      let swimTimeShare = 0;
      let swimBoostShare = 0;
      let avgSwimCycleSec = Infinity;
      if (hasWaterTiles && pSwim > 0) {
        const swimActionSec = p2.avgWalkSec + avgSwimDurationSec;
        const swimWaitDecisions = 1 / Math.max(0.01, pSwim) - 0.5;
        avgSwimCycleSec = avgSwimCooldownSec + swimWaitDecisions * p2.avgDecisionGapSec + swimActionSec;
        swimTimeShare = Math.min(0.14, swimActionSec / Math.max(1, avgSwimCycleSec));
        swimBoostShare = Math.min(0.50, SWIM_BOOST_DURATION_SEC / Math.max(1, avgSwimCycleSec));
      }

      let avgNapCycleSec = Infinity;
      let napTimeShare = 0;
      if (napChance > 0) {
        const napActionSec = avgNapSec + 1.70 / dogVisualPace;
        avgNapCycleSec = avgNapCooldownSec + napWaitRolls * p2.avgIdleRollGapSec + napActionSec;
        napTimeShare = Math.min(0.32, napActionSec / Math.max(1, avgNapCycleSec));
      }

      const nonDigTimeShare = Math.min(0.70, drinkTimeShare + slideTimeShare + swimTimeShare + napTimeShare);
      const cycleSec = p2.activeDigCycleSec / Math.max(0.25, 1 - nonDigTimeShare);
      const digsPerMin = 60 / Math.max(0.5, cycleSec);
      totalDigsPerMin += digsPerMin;

      const magicChanceTotal = Math.min(
        MAX_MAGIC_CHANCE,
        state.magicChance +
          magicBonus +
          decorMagic +
          weather.magicAdd +
          fullMoonMagicAdd +
          moodInfo.magicAdd +
          packTraits.packMagicAura +
          (weatherMatch?.magicAdd || 0) +
          (stats.magicBonus || 0)
      );
      const nonMagicShare = kongActive ? 1 : Math.max(0, 1 - magicChanceTotal);

      let personalBoneMult = 1;
      if (slideRushShare > 0) {
        personalBoneMult *= 1 + SLIDE_RUSH_BONE_BONUS * slideRushShare;
      }
      if (swimBoostShare > 0) {
        personalBoneMult *= 1 + SWIM_BOOST_BONE_BONUS * swimBoostShare;
      }
      if (anyTreatActive && trait.treatBoneBonus) {
        personalBoneMult *= 1 + trait.treatBoneBonus;
      }
      if (isHighMood && trait.happyMoodBoneBonus) {
        personalBoneMult *= 1 + trait.happyMoodBoneBonus;
      }
      if (weatherMatch?.boneBonus) {
        personalBoneMult *= 1 + weatherMatch.boneBonus;
      }
      if (trait.digStreakStep && trait.digStreakMax) {
        const maxStacks = Math.max(1, Math.round(trait.digStreakMax / trait.digStreakStep));
        const avgStacks = !Number.isFinite(avgNapCycleSec)
          ? maxStacks
          : (() => {
              const awakeNapSec = Math.max(cycleSec, avgNapCycleSec - avgNapSec);
              const expectedRegDigsPerNap = Math.max(1, awakeNapSec / Math.max(0.5, cycleSec));
              return expectedRegDigsPerNap <= maxStacks + 1
                ? (expectedRegDigsPerNap - 1) * 0.5
                : (maxStacks * (maxStacks + 1) * 0.5 + (expectedRegDigsPerNap - maxStacks - 1) * maxStacks) / expectedRegDigsPerNap;
            })();
        personalBoneMult *= 1 + Math.max(0, avgStacks) * trait.digStreakStep;
      }
      const baseRawBones = effectiveDigPower * stats.boneYield * levelMult * cupMult * packDigMult * personalBoneMult;
      const normalDigBones = Math.max(1, Math.round(baseRawBones * 10) / 10);
      const personalLuckyChance =
        trait.luckyDigChance && trait.luckyDigMult && trait.luckyDigMult > 1 ? trait.luckyDigChance : 0;
      const personalLuckyBones = personalLuckyChance > 0
        ? Math.max(1, Math.round(baseRawBones * (trait.luckyDigMult || 1) * 10) / 10)
        : normalDigBones;
      const packLuckyTriggeredChance =
        packTraits.packLuckyDigChance > 0 && packTraits.packLuckyDigMult > 1
          ? (1 - personalLuckyChance) * packTraits.packLuckyDigChance
          : 0;
      const packLuckyBones = packLuckyTriggeredChance > 0
        ? Math.max(1, Math.round(baseRawBones * packTraits.packLuckyDigMult * 10) / 10)
        : normalDigBones;
      const normalDigShare = Math.max(0, 1 - personalLuckyChance - packLuckyTriggeredChance);
      const bonesPerRegularDig =
        normalDigShare * normalDigBones +
        personalLuckyChance * personalLuckyBones +
        packLuckyTriggeredChance * packLuckyBones;

      const prestigeMagicMult = getPrestigeMagicMult(getCurrentPrestigeBonus());
      const magicPerDrop = (1 + (entry.isShiny ? SHINY_MAGIC_BONE_BONUS : 0)) * prestigeMagicMult;
      const totalExtraMagicChance = Math.min(1, trait.extraMagicChance || 0);
      const extraMagicRate = totalExtraMagicChance * prestigeMagicMult;
      totalRegularDigsPerMin += digsPerMin;
      const dogBonesPerMin = digsPerMin * bonesPerRegularDig;
      bonesPerMin += dogBonesPerMin;
      if (kongActive) {
        magicPerHour += digsPerMin * 60 * (magicPerDrop + extraMagicRate);
      } else {
        magicPerHour += digsPerMin * 60 * (magicChanceTotal * magicPerDrop + nonMagicShare * extraMagicRate);
      }

      const avgBaseDigXp = kongActive
        ? BASE_DIG_XP
        : nonMagicShare * BASE_DIG_XP + (1 - nonMagicShare) * BASE_MAGIC_DIG_XP;
      const weatherXpMult = weatherMatch?.xpBonus ? 1 + weatherMatch.xpBonus : 1;
      const digXpPerMin = digsPerMin * avgBaseDigXp * stats.quickLearner * xpTreatMult * weatherXpMult;
      const slideRidesPerMin = hasSlide ? 60 / Math.max(1, avgSlideCycleSec) : 0;
      const slideXpPerMin = slideRidesPerMin * Math.max(4, BASE_SLIDE_XP * (trait.playXpMult ?? 1) * stats.quickLearner * xpTreatMult);
      const swimLapsPerMin = hasWaterTiles && pSwim > 0 && Number.isFinite(avgSwimCycleSec)
        ? 60 / Math.max(1, avgSwimCycleSec)
        : 0;
      const swimXpPerMin = swimLapsPerMin * Math.max(4, BASE_SWIM_XP * (trait.playXpMult ?? 1) * stats.quickLearner * xpTreatMult);
      const toyEventsPerMin =
        (state.hasTennisBall ? 60 / 11 : 0) +
        (state.hasDuck ? 60 / 12 : 0) +
        (state.hasFrisbee ? 60 / 14 : 0);
      const toyPlayXpPerMin = trait.playXpMult && trait.playXpMult > 1 && toyEventsPerMin > 0
        ? (toyEventsPerMin / Math.max(1, packCount)) *
          Math.max(0.25, 1 - nonDigTimeShare) *
          Math.max(4, BASE_TOY_PLAY_XP * trait.playXpMult * stats.quickLearner * xpTreatMult)
        : 0;
      const dogXpPerMin = digXpPerMin + slideXpPerMin + swimXpPerMin + toyPlayXpPerMin;

      const dogTreasureChance =
        (cfg.treasureChance || BASE_TREASURE_CHANCE) *
        weather.treasureMult *
        treasureOddsMult *
        (trait.personalTreasureMult ?? 1) *
        (1 + packTraits.packTreasureAura);

      perDogRates.push({
        id: entry.id,
        digsPerMin,
        bonesPerMin: dogBonesPerMin,
        xpPerMin: dogXpPerMin,
        treasureChance: dogTreasureChance
      });
    });

    const avgBonesPerDig = totalRegularDigsPerMin > 0 ? bonesPerMin / totalRegularDigsPerMin : 0;
    return { avgBonesPerDig, bonesPerMin, magicPerHour, digsPerMin: totalDigsPerMin, perDogRates };
  }

  function getEffectiveRerollShinyOdds(): number {
    const fullMoonMult = isFullMoonDay() ? FULL_MOON_SHINY_MULT : 1;
    return computeEffectiveRerollShinyOdds(hasGrandDoghousePlaced(), getCurrentPrestigeBonus(), getCurrentWeather().shinyMult, fullMoonMult);
  }

  function formatRerollShinyOddsLabel(odds = getEffectiveRerollShinyOdds()): string {
    const denom = Math.max(1, Math.round(1 / odds));
    return `1-in-${denom.toLocaleString()}`;
  }

  function getEffectiveSpawnShinyOdds(): number {
    const fullMoonMult = isFullMoonDay() ? FULL_MOON_SHINY_MULT : 1;
    return computeEffectiveSpawnShinyOdds(hasGrandDoghousePlaced(), getCurrentPrestigeBonus(), getCurrentWeather().shinyMult, fullMoonMult);
  }

  function bindUI(): void {
    const boneCapModalEl = document.getElementById('boneCapModal');
    document.getElementById('btnCloseBoneCap')?.addEventListener('click', () => {
      initAudio();
      if (boneCapModalEl) boneCapModalEl.style.display = 'none';
    });
    boneCapModalEl?.addEventListener('click', (e) => {
      if (e.target === boneCapModalEl) boneCapModalEl.style.display = 'none';
    });
  }

  return {
    getCurrentPackAuraContext,
    getPackTraitBonuses,
    formatBreedTraitHtml,
    isFreshBallActive,
    isFreshDuckActive,
    isFreshFrisbeeActive,
    getEffectiveDigPower,
    getEffectiveSpeedMultiplier,
    getTotalOfflineRate,
    buildDefaultCostsMap,
    initDefaultCosts,
    getDecorBonuses,
    getNextLoopingPupName,
    getRerollCost,
    getEffectiveBreedStats,
    createRosterEntry,
    getDogPetHappinessCooldownMs,
    getFreeTreatCooldownMs,
    grantDogXp,
    getTreatMaxDuration,
    isTreatAtMaxDuration,
    getTreatStacks,
    getAuroraNightKey,
    recordWeatherExperience,
    recordTreatServedMetrics,
    getHourBucket,
    getCurrentWeatherHour: () => currentWeatherHour,
    setCurrentWeatherHour: (hour: number) => {
      currentWeatherHour = hour;
    },
    getLastFullMoonActive: () => lastFullMoonActive,
    setLastFullMoonActive: (active: boolean) => {
      lastFullMoonActive = active;
    },
    getEffectiveWeatherConfig,
    getCurrentWeather,
    getNextWeatherInfo,
    getToyFloorBreakdown,
    getDecorFloorBonus,
    getPackHappinessCap,
    isEcstaticUnlocked,
    getEcstaticDecorDecayMult,
    getCozyFloor,
    getHappinessTierIndex,
    getLiveTreatAppetiteInfo,
    getEffectiveHappinessFloor,
    getActiveFreeSnapsMult,
    getPackHappinessInfo,
    addPackHappiness,
    awardPlayMood,
    getActiveXpBoostMult,
    getActiveCupMult,
    getActiveFeastAndBaconMult,
    getActiveBaconPaceMult,
    getMaxOfflineSeconds,
    getUntreatedPackBonesPerMin,
    getTreatCost,
    getFreshToyCost,
    getGridSize,
    getMaxDogs,
    getCurrentBoneCap,
    getCurrentPrestigeBonus,
    showBoneCapCongratsModal,
    triggerBoneCapMessageOnce,
    awardRetirementBones,
    recordOwnedBreed,
    addRegularBones,
    addMagicBones,
    spendRegularBones,
    syncBreedCountsFromRoster,
    getTotalDogs,
    getPerkMultipliers,
    getDogDugScaling,
    getPackGrowthBonus,
    getDigMultiplier,
    getAverageBonesPerDig,
    getEstimatedPackRates,
    getEffectiveRerollShinyOdds,
    formatRerollShinyOddsLabel,
    getEffectiveSpawnShinyOdds,
    bindUI
  };
}

export type EconomyController = ReturnType<typeof createEconomyController>;
