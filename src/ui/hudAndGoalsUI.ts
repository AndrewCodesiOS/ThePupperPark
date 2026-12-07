import { PupperParkSfx } from "../audioEngine";
import { BREED_BY_KEY } from "../breeds";
import { normalizePrestigeLevel, scaleMagicReward } from "../economy";
import { MAGIC_SPARK_INLINE_SVG, getGoalIconDataUrl } from "../goalIcons";
import {
  ACHIEVEMENTS,
  ALL_ACHIEVEMENTS_ID,
  AchievementFilter,
  CHECKIN_COOLDOWN_MS,
  DAILY_BONUS_MAGIC,
  DailyGoalsState,
  GoalSnapshot,
  formatCountdownToMidnight,
  formatGoalProgress,
  getDailyGoalsForDate,
  getMsUntilLocalMidnight
} from "../goals";
import { TreatAppetiteInfo, isOvernightRestAt } from "../offlineSim";
import {
  BEAUTY_SCORE_CAP,
  CARE_SCORE_CAP,
  FULL_CHECKIN_SCORE_CAP,
  GOALS_SCORE_CAP,
  HAPPINESS_SCORE_CAP,
  ParkScoreBreakdown,
  formatResetCountdown,
  getNextSundayResetMs,
  getParkScoreTier
} from "../parkScore";
import { getMoonPhaseInfo, getTimeOfDayInfo } from "../render/skyWeatherRenderer";
import { getDaysUntilNextFullMoon, isFullMoonDay } from "../weather";
import { DogEntityLike, FloatingTextIcon } from "../sim/simTypes";
import {
  BASE_MAX_DOGS,
  BASE_PET_HAPPINESS_GAIN,
  countPurchasedPlacedDecor,
  DrawerSnapState,
  EXPANDED_MAX_DOGS,
  GameState,
  HAPPINESS_MAX,
  HappinessInfo,
  MAX_DIG_POWER,
  MAX_IDLE_MULTIPLIER,
  MAX_SPEED_MULTIPLIER,
  RosterEntry,
  TREAT_CRAVING_FLOOR_DROP,
  VALID_WEATHER_IDS,
  WeatherConfig,
  getBreedTrait,
  normalizeBreedKey
} from "../state/gameState";
import { MAX_RELIC_RANK, TREASURE_SETS, getTreasureCounts, isSetCompleted } from "../treasures";
import { magicInlineHtml, setHtmlIfChanged, uiIconHtml } from "../uiIcons";
import { WeatherId } from "../weather";

export interface HudAndGoalsUIDeps {
  getState: () => GameState;
  getDogs: () => readonly DogEntityLike[];
  getViewport: () => { w: number; h: number };
  hasActiveOfflineModal: () => boolean;
  isEditingSettingsParkName: () => boolean;
  sfx: PupperParkSfx;
  tabBtns: NodeListOf<HTMLButtonElement>;
  helpModal: HTMLElement | null;
  introModal: HTMLElement | null;
  settingsParkNameInput: HTMLInputElement | null;
  initAudio: () => void;
  ensureCurrentDailyGoals: (nowMs?: number) => DailyGoalsState;
  getCurrentBoneCap: () => number;
  getCurrentPrestigeBonus: () => number;
  getCurrentWeather: () => WeatherConfig;
  getNextWeatherInfo: (nowMs?: number) => { next: WeatherConfig; msRemaining: number };
  getDecorBonuses: () => { awayMoodDecayMult: number };
  getDecorFloorBonus: () => number;
  getToyFloorBreakdown: (now?: number) => {
    ownedCount: number;
    floorBonus: number;
    freshCount: number;
    freshFloorBonus: number;
  };
  getEffectiveHappinessFloor: (nowMs?: number) => number;
  getPackHappinessCap: () => number;
  getPackHappinessInfo: (moodOverride?: number, cozyFloorOverride?: number) => HappinessInfo;
  getLiveTreatAppetiteInfo: (nowMs?: number) => TreatAppetiteInfo;
  getLiveParkScoreBreakdown: (nowMs?: number) => ParkScoreBreakdown;
  getDogPetHappinessCooldownMs: (entry: RosterEntry | null | undefined, nowMs?: number) => number;
  getFreeTreatCooldownMs: (nowMs?: number) => number;
  getActiveParkName: () => string;
  getCurrencyPillAnchor: (isMagic: boolean) => { flyX: number; flyY: number; textX: number; textY: number };
  hasDiamondBowl: () => boolean;
  isEcstaticUnlocked: () => boolean;
  isMaxRollGrade: (grade: string | undefined | null) => boolean;
  isModalCurrentlyOpen: (modalId: string) => boolean;
  formatCleanDecimal: (n: number, maxDecimals?: number) => string;
  formatPetCooldownShort: (ms: number) => string;
  formatTimeSinceTreatShort: (ms: number) => string;
  addMagicBones: (amount: number, countInLifetime?: boolean) => number;
  addFloatingText: (
    x: number,
    y: number,
    text: string,
    color?: string,
    align?: CanvasTextAlign,
    icon?: FloatingTextIcon
  ) => void;
  openMenu: (initialSnap?: DrawerSnapState) => void;
  renderRosterTab: () => void;
  flushPendingArrivalBanner: (delayMs?: number) => void;
  syncRootBackgroundColor: () => void;
  saveGame: () => void;
  updateUI: () => void;
  onOnboardingEvent?: (event: 'open_mood_popover' | 'open_weather_popover' | 'open_park_score_popover') => void;
}

export function createHudAndGoalsUI(deps: HudAndGoalsUIDeps) {
  const {
    sfx,
    tabBtns,
    helpModal,
    introModal,
    settingsParkNameInput,
    initAudio,
    ensureCurrentDailyGoals,
    getCurrentBoneCap,
    getCurrentPrestigeBonus,
    getCurrentWeather,
    getNextWeatherInfo,
    getDecorBonuses,
    getDecorFloorBonus,
    getToyFloorBreakdown,
    getEffectiveHappinessFloor,
    getPackHappinessCap,
    getPackHappinessInfo,
    getLiveTreatAppetiteInfo,
    getLiveParkScoreBreakdown,
    getDogPetHappinessCooldownMs,
    getFreeTreatCooldownMs,
    getActiveParkName,
    getCurrencyPillAnchor,
    hasDiamondBowl,
    isEcstaticUnlocked,
    isMaxRollGrade,
    isModalCurrentlyOpen,
    formatCleanDecimal,
    formatPetCooldownShort,
    formatTimeSinceTreatShort,
    addMagicBones,
    addFloatingText,
    openMenu,
    renderRosterTab,
    flushPendingArrivalBanner,
    syncRootBackgroundColor,
    saveGame,
    updateUI
  } = deps;

  let activeAchFilter: AchievementFilter = 'all';

  function buildGoalSnapshot(): GoalSnapshot {
    const relicCounts = getTreasureCounts(deps.getState().perks);
    const completedSetsCount = TREASURE_SETS.filter(set => isSetCompleted(relicCounts, set.id)).length;
    const totalRelicRanks = Array.from(relicCounts.values()).reduce(
      (sum, c) => sum + Math.min(MAX_RELIC_RANK, Math.max(0, Number(c) || 0)),
      0
    );
    const hasMaxRankRelic = Array.from(relicCounts.values()).some(c => c >= MAX_RELIC_RANK);
    const shinyCountNow = deps.getState().roster.filter(e => e && e.isShiny).length;
    const maxDogLevel = deps.getState().roster.reduce((max, e) => Math.max(max, Number(e?.level) || 1), 1);
    const totalPackLevels = deps.getState().roster.reduce((sum, e) => sum + Math.max(1, Number(e?.level) || 1), 0);
    const toysOwnedCount = (deps.getState().hasTennisBall ? 1 : 0) + (deps.getState().hasDuck ? 1 : 0) + (deps.getState().hasFrisbee ? 1 : 0);
    const maxedToysCount =
      (deps.getState().digPower >= MAX_DIG_POWER ? 1 : 0) +
      (deps.getState().idleMultiplier >= MAX_IDLE_MULTIPLIER ? 1 : 0) +
      (deps.getState().speedMultiplier >= MAX_SPEED_MULTIPLIER ? 1 : 0);
    const hasMaxedToy = maxedToysCount > 0;
    const ownedBreedsSet = new Set<string>(Array.isArray(deps.getState().uniqueBreedsOwned) ? deps.getState().uniqueBreedsOwned : []);
    deps.getState().roster.forEach(e => {
      if (e && e.breed) ownedBreedsSet.add(normalizeBreedKey(e.breed));
    });
    const ownedBreedKeys = Array.from(ownedBreedsSet);
    const rawStarterBreed = deps.getState().starterBreed;
    const starterBreedKey = rawStarterBreed ? normalizeBreedKey(rawStarterBreed) : 'aussie';
    const hasFieldBreed =
      Boolean(deps.getState().everRecruitedFieldBreed) ||
      ownedBreedKeys.some(k => k !== starterBreedKey && BREED_BY_KEY[k]?.tier === 'working');
    const hasNobleBreed = ownedBreedKeys.some(k => BREED_BY_KEY[k]?.tier === 'athletic');
    const hasLegendBreed = ownedBreedKeys.some(k => BREED_BY_KEY[k]?.tier === 'giant');
    const hasKomondor = ownedBreedsSet.has('komondor');
    const hasMaxRollPup = deps.getState().roster.some(e => e && isMaxRollGrade(e.rollGrade));
    const unlockedTilesCount = Object.values(deps.getState().unlockedTiles || {}).filter(Boolean).length;
    const hasManor =
      deps.getState().placedDecorations.some(d => d.type === 'doghouseManor') ||
      (deps.getState().decorInventory?.doghouseManor || 0) > 0;
    const hasAppliedManorColor =
      Boolean(deps.getState().everAppliedManorColor) ||
      (hasManor && Boolean(deps.getState().manorColor) && deps.getState().manorColor !== 'classic');
    const hasCampfire = deps.getState().placedDecorations.some(d => d.type === 'campfire');
    const hasGazebo = deps.getState().placedDecorations.some(d => d.type === 'gazebo');
    const hasGoldenHydrant =
      deps.getState().placedDecorations.some(d => d.type === 'goldenHydrant') || (deps.getState().decorInventory?.goldenHydrant || 0) > 0;
    const hasWaterTilePainted = Object.values(deps.getState().tileMap || {}).some(t => t === 'water');
    const hasWaterPond = Boolean(deps.getState().everBuiltWaterPond) || (Boolean(deps.getState().unlockedTiles?.water) && hasWaterTilePainted);
    const hasCustomParkName = Boolean(deps.getState().everNamedPark) || getActiveParkName().toLowerCase() !== 'pupperpark';

    const weathersSeenSet = new Set<WeatherId>(
      Array.isArray(deps.getState().weathersSeen)
        ? deps.getState().weathersSeen.filter((w): w is WeatherId => VALID_WEATHER_IDS.has(w))
        : []
    );
    const isDocumentVisible = typeof document === 'undefined' || !document.hidden;
    const currentWeatherNow = getCurrentWeather().id;
    if (isDocumentVisible) {
      weathersSeenSet.add(currentWeatherNow);
    }
    const everCampfireInSnow =
      Boolean(deps.getState().everCampfireInSnow) ||
      (isDocumentVisible && currentWeatherNow === 'snow' && hasCampfire);
    const auroraNightsCount = Array.isArray(deps.getState().auroraNightsVisited)
      ? deps.getState().auroraNightsVisited.length
      : (weathersSeenSet.has('aurora') ? 1 : 0);
    const prestigeBonusPct = Math.round(getCurrentPrestigeBonus() * 100);
    const uniqueTreatsCount = Array.isArray(deps.getState().uniqueTreatsGiven) ? deps.getState().uniqueTreatsGiven.length : 0;

    const baseSnap: GoalSnapshot = {
      lifetimeBones: Math.max(0, Number(deps.getState().lifetimeBones) || 0),
      lifetimeMagicBones: Math.max(0, Number(deps.getState().lifetimeMagicBones) || 0),
      bones: Math.max(0, Number(deps.getState().bones) || 0),
      boneCapReached: Boolean(deps.getState().boneCapEverShown) || (Number(deps.getState().bones) || 0) >= getCurrentBoneCap(),
      totalDigs: Math.max(0, Number(deps.getState().totalDigsCount) || 0),
      totalTaps: Math.max(0, Number(deps.getState().totalTapsCount) || 0),
      rosterCount: deps.getState().roster.length,
      everFullPack: Boolean(deps.getState().everFullPack) || deps.getState().roster.length >= BASE_MAX_DOGS,
      everExpandedPack: Boolean(deps.getState().everExpandedPack) || deps.getState().roster.length >= EXPANDED_MAX_DOGS,
      maxDogLevel,
      totalPackLevels,
      shinyCountNow,
      totalShiniesFound: Math.max(shinyCountNow, Number(deps.getState().totalShiniesFound) || 0),
      hasShinyStarter: Boolean(deps.getState().starterWasShiny),
      hasRecruitedShiny: Boolean(deps.getState().everRecruitedShiny),
      hasFieldBreed,
      hasNobleBreed,
      hasLegendBreed,
      hasKomondor,
      uniqueBreedsCount: ownedBreedsSet.size,
      totalPets: Math.max(0, Number(deps.getState().totalPetsCount) || 0),
      totalRerolls: Math.max(0, Number(deps.getState().totalRerollsCount) || 0),
      hasMaxRollPup,
      totalTreats: Math.max(0, Number(deps.getState().totalTreatsCount) || 0),
      totalDogTreatsServed: Math.max(
        Math.max(0, Number(deps.getState().totalTreatsCount) || 0),
        Math.max(0, Number(deps.getState().totalDogTreatsServed) || 0)
      ),
      uniqueTreatsGivenCount: uniqueTreatsCount,
      totalFeastsGiven: Math.max(0, Number(deps.getState().totalFeastsGiven) || 0),
      totalWhistles: Math.max(0, Number(deps.getState().totalWhistlesCount) || 0),
      toysOwnedCount,
      maxedToysCount,
      hasMaxedToy,
      totalFreshToyBoosts: Math.max(0, Number(deps.getState().totalFreshToyBoosts) || 0),
      everJoyful: Boolean(deps.getState().everJoyful) || (Number(deps.getState().packHappiness) || 0) >= 70,
      everEcstatic: Boolean(deps.getState().everEcstatic) || ((Number(deps.getState().packHappiness) || 0) >= 90 && isEcstaticUnlocked()),
      hasCustomParkName,
      placedDecorCount: countPurchasedPlacedDecor(deps.getState().placedDecorations),
      decorFloorBonus: getDecorFloorBonus(),
      maxHappinessCap: getPackHappinessCap(),
      hasManor,
      hasSlide: deps.getState().placedDecorations.some(d => d.type === 'slide'),
      hasCampfire,
      hasGazebo,
      hasGoldenHydrant,
      parkExpanded: Boolean(deps.getState().parkExpanded),
      hasWaterPond,
      everSwamInPond: Boolean(deps.getState().everSwamInPond),
      everSkatedOnIce: Boolean(deps.getState().everSkatedOnIce),
      unlockedTilesCount,
      hasAppliedManorColor,
      uniqueRelicsCount: relicCounts.size,
      completedSetsCount,
      totalRelicRanks,
      hasDiamondBowl: hasDiamondBowl(),
      hasMaxRankRelic,
      activePlaySeconds: Math.max(0, Number(deps.getState().activePlaySeconds) || 0),
      totalCheckIns: Math.max(0, Number(deps.getState().totalCheckInsCount) || 0),
      bestCheckInStreak: Math.max(Number(deps.getState().bestCheckInStreak) || 0, Number(deps.getState().checkInStreak) || 0),
      totalDailyGoalsClaimed: Math.max(0, Number(deps.getState().totalDailyGoalsClaimed) || 0),
      totalDailyBonusesClaimed: Math.max(0, Number(deps.getState().totalDailyBonusesClaimed) || 0),
      prestigeLevel: normalizePrestigeLevel(deps.getState().prestigeLevel),
      prestigeBonusPercent: prestigeBonusPct,
      totalPrestigeLegacyMilestones: Math.max(0, Math.floor(Number(deps.getState().totalPrestigeLegacyMilestones) || 0)),
      bestPrestigeLegacyMilestones: Math.max(0, Math.floor(Number(deps.getState().bestPrestigeLegacyMilestones) || 0)),
      maxShiniesCarriedPrestige: Math.max(0, Math.floor(Number(deps.getState().maxShiniesCarriedPrestige) || 0)),
      weathersSeenCount: weathersSeenSet.size,
      seenWindy: weathersSeenSet.has('windy'),
      seenRain: weathersSeenSet.has('rain'),
      seenHeavyRain: weathersSeenSet.has('heavyRain'),
      seenTwilight: weathersSeenSet.has('twilight'),
      seenSnow: weathersSeenSet.has('snow'),
      seenAurora: weathersSeenSet.has('aurora'),
      auroraNightsVisitedCount: Math.max(weathersSeenSet.has('aurora') ? 1 : 0, auroraNightsCount),
      totalRainDigs: Math.max(0, Number(deps.getState().totalRainDigs) || 0),
      totalSnowDigs: Math.max(0, Number(deps.getState().totalSnowDigs) || 0),
      everCampfireInSnow,
      auroraShiniesFound: Math.max(0, Number(deps.getState().auroraShiniesFound) || 0),
      bestParkScore: Math.max(
        Math.max(0, Math.round(Number(deps.getState().highestParkScore) || 0)),
        Math.max(0, Math.round(getLiveParkScoreBreakdown().totalScore || 0))
      ),
      otherAchievementsCompletedCount: 0
    };

    const claimedAch = deps.getState().claimedAchievements || {};
    let otherAchievementsCompletedCount = 0;
    ACHIEVEMENTS.forEach(ach => {
      if (ach.id === ALL_ACHIEVEMENTS_ID || ach.isBonusFeat) return;
      if (claimedAch[ach.id] || ach.getValue(baseSnap) >= ach.target) {
        otherAchievementsCompletedCount += 1;
      }
    });
    baseSnap.otherAchievementsCompletedCount = otherAchievementsCompletedCount;
    return baseSnap;
  }

  function getUnclaimedGoalsSummary(): { dailyReady: number; bonusReady: boolean; achReady: number; total: number } {
    const dg = ensureCurrentDailyGoals();
    const dailyList = getDailyGoalsForDate(dg.dateKey, dg.bonesPerMinSnapshot);
    let dailyReady = 0;
    let dailyCompletedCount = 0;
    dailyList.forEach(goal => {
      const val = Number(dg.progress[goal.metric]) || 0;
      const done = val >= goal.target;
      if (done) dailyCompletedCount += 1;
      if (done && !dg.claimed[goal.id]) {
        dailyReady += 1;
      }
    });
    const bonusReady = dailyCompletedCount >= dailyList.length && !dg.bonusClaimed;

    const snap = buildGoalSnapshot();
    const claimedAch = deps.getState().claimedAchievements || {};
    let achReady = 0;
    ACHIEVEMENTS.forEach(ach => {
      if (!claimedAch[ach.id] && ach.getValue(snap) >= ach.target) {
        achReady += 1;
      }
    });
    const total = dailyReady + (bonusReady ? 1 : 0) + achReady;
    return { dailyReady, bonusReady, achReady, total };
  }

  function refreshGoalBadges(): void {
    const summary = getUnclaimedGoalsSummary();
    const hasUnclaimed = summary.total > 0;
    const menuBadge = document.getElementById('menuBtnBadge');
    if (menuBadge) menuBadge.style.display = hasUnclaimed ? 'block' : 'none';
    const tabBadge = document.getElementById('goalsTabBadge');
    if (tabBadge) tabBadge.style.display = hasUnclaimed ? 'block' : 'none';
  }

  function refreshDailyResetTimer(): void {
    const timerEl = document.getElementById('dailyResetTimer');
    if (timerEl) {
      timerEl.textContent = `Resets in ${formatCountdownToMidnight(getMsUntilLocalMidnight())}`;
    }
  }

  function awardGoalMagicPopup(magicAmount: number, label: string): void {
    if (magicAmount <= 0) return;
    const scaledMagic = scaleMagicReward(magicAmount, getCurrentPrestigeBonus());
    addMagicBones(scaledMagic, false);
    sfx.goalClaim();
    const anchor = getCurrencyPillAnchor(true);
    addFloatingText(anchor.textX, anchor.textY, `+${scaledMagic.toLocaleString()} ${label}`, '#ffeaa7', 'left', 'magic');
  }

  function claimDailyGoal(goalId: string): void {
    initAudio();
    const dg = ensureCurrentDailyGoals();
    const goal = getDailyGoalsForDate(dg.dateKey, dg.bonesPerMinSnapshot).find(g => g.id === goalId);
    if (!goal || dg.claimed[goal.id]) return;
    const cur = Number(dg.progress[goal.metric]) || 0;
    if (cur < goal.target) return;
    dg.claimed[goal.id] = true;
    deps.getState().totalDailyGoalsClaimed = (Number(deps.getState().totalDailyGoalsClaimed) || 0) + 1;
    awardGoalMagicPopup(goal.rewardMagic, 'Daily!');
    updateUI();
    renderGoalsTab(true);
    saveGame();
  }

  function claimDailyBonus(): void {
    initAudio();
    const dg = ensureCurrentDailyGoals();
    if (dg.bonusClaimed) return;
    const dailyList = getDailyGoalsForDate(dg.dateKey, dg.bonesPerMinSnapshot);
    const allDone = dailyList.every(g => (Number(dg.progress[g.metric]) || 0) >= g.target);
    if (!allDone) return;
    dg.bonusClaimed = true;
    deps.getState().totalDailyBonusesClaimed = (Number(deps.getState().totalDailyBonusesClaimed) || 0) + 1;
    awardGoalMagicPopup(DAILY_BONUS_MAGIC, 'Daily Bonus!');
    updateUI();
    renderGoalsTab(true);
    saveGame();
  }

  function claimAchievement(achId: string): void {
    initAudio();
    if (!deps.getState().claimedAchievements) deps.getState().claimedAchievements = {};
    if (deps.getState().claimedAchievements[achId]) return;
    const ach = ACHIEVEMENTS.find(a => a.id === achId);
    if (!ach) return;
    const snap = buildGoalSnapshot();
    if (ach.getValue(snap) < ach.target) return;
    deps.getState().claimedAchievements[ach.id] = true;
    awardGoalMagicPopup(ach.rewardMagic, 'Achievement!');
    updateUI();
    renderGoalsTab(true);
    saveGame();
  }

  function claimAllGoals(): void {
    initAudio();
    const dg = ensureCurrentDailyGoals();
    const dailyList = getDailyGoalsForDate(dg.dateKey, dg.bonesPerMinSnapshot);
    let totalMagic = 0;
    let completedCount = 0;

    dailyList.forEach(goal => {
      const val = Number(dg.progress[goal.metric]) || 0;
      if (val >= goal.target) {
        completedCount += 1;
        if (!dg.claimed[goal.id]) {
          dg.claimed[goal.id] = true;
          deps.getState().totalDailyGoalsClaimed = (Number(deps.getState().totalDailyGoalsClaimed) || 0) + 1;
          totalMagic += goal.rewardMagic;
        }
      }
    });

    if (completedCount >= dailyList.length && !dg.bonusClaimed) {
      dg.bonusClaimed = true;
      deps.getState().totalDailyBonusesClaimed = (Number(deps.getState().totalDailyBonusesClaimed) || 0) + 1;
      totalMagic += DAILY_BONUS_MAGIC;
    }

    if (!deps.getState().claimedAchievements) deps.getState().claimedAchievements = {};
    const snap = buildGoalSnapshot();
    ACHIEVEMENTS.forEach(ach => {
      if (!deps.getState().claimedAchievements[ach.id] && ach.getValue(snap) >= ach.target) {
        deps.getState().claimedAchievements[ach.id] = true;
        totalMagic += ach.rewardMagic;
      }
    });

    if (totalMagic > 0) {
      awardGoalMagicPopup(totalMagic, 'Claimed!');
      updateUI();
      renderGoalsTab(true);
      saveGame();
    }
  }

  function renderGoalsTab(force = false): void {
    const dailyListEl = document.getElementById('dailyGoalsList');
    const achListEl = document.getElementById('achievementsList');
    if (!dailyListEl || !achListEl) return;
    if (!force && (containerHasActivePointer(dailyListEl) || containerHasActivePointer(achListEl))) {
      return;
    }

    const dg = ensureCurrentDailyGoals();
    const dailyGoals = getDailyGoalsForDate(dg.dateKey, dg.bonesPerMinSnapshot);
    refreshDailyResetTimer();

    const renderRewardBadge = (amount: number): string =>
      `<span class="goal-reward-val">+${amount.toLocaleString()}${MAGIC_SPARK_INLINE_SVG}</span>`;

    const bonusIconEl = document.getElementById('dailyBonusIcon');
    if (bonusIconEl && !bonusIconEl.firstChild) {
      bonusIconEl.innerHTML = `<img class="goal-icon-img" src="${getGoalIconDataUrl('giftChest')}" alt="" />`;
    }

    let completedDailyCount = 0;
    dailyListEl.innerHTML = '';

    dailyGoals.forEach(goal => {
      const rawVal = Number(dg.progress[goal.metric]) || 0;
      const pct = Math.max(0, Math.min(100, (rawVal / goal.target) * 100));
      const isComplete = rawVal >= goal.target;
      const isClaimed = Boolean(dg.claimed[goal.id]);
      if (isComplete) completedDailyCount += 1;

      let goalDesc = goal.desc;
      if (goal.id === 'daily_checkin_3' && rawVal > 0 && rawVal < goal.target) {
        const nextReadyMs = (Number(dg.lastCheckInAt) || 0) + CHECKIN_COOLDOWN_MS - Date.now();
        if (nextReadyMs > 0) {
          goalDesc = `Check in 3 separate times today — next visit counts in ${formatCountdownToMidnight(nextReadyMs)}.`;
        }
      }

      const card = document.createElement('div');
      card.className = `goal-card${isClaimed ? ' is-claimed' : isComplete ? ' is-claimable' : ''}`;
      card.innerHTML = `
        <div class="goal-card-left">
          <div class="goal-icon" aria-hidden="true"><img class="goal-icon-img" src="${getGoalIconDataUrl(goal.icon)}" alt="" /></div>
          <div class="goal-body">
            <div class="goal-title-row">
              <span class="goal-title">${goal.title}</span>
              <span class="goal-progress-text">${formatGoalProgress(rawVal, goal.target, goal.format)}</span>
            </div>
            <div class="goal-desc">${goalDesc}</div>
            <div class="goal-progress-track">
              <div class="goal-progress-fill" style="width: ${pct.toFixed(1)}%;"></div>
            </div>
          </div>
        </div>
        <button type="button" class="goal-claim-btn${isClaimed ? ' is-done' : isComplete ? ' is-ready' : ''}" ${isClaimed || !isComplete ? 'disabled' : ''}>
          ${isClaimed ? `<span class="goal-claimed-label">${uiIconHtml('check')} Claimed</span>` : isComplete ? `<span>Claim</span><span class="goal-claim-sub">${renderRewardBadge(goal.rewardMagic)}</span>` : renderRewardBadge(goal.rewardMagic)}
        </button>
      `;
      if (isComplete && !isClaimed) {
        const btn = card.querySelector<HTMLButtonElement>('.goal-claim-btn');
        btn?.addEventListener('click', () => claimDailyGoal(goal.id));
      }
      dailyListEl.appendChild(card);
    });

    const bonusCard = document.getElementById('dailyBonusCard');
    const bonusSub = document.getElementById('dailyBonusSub');
    const btnBonus = document.getElementById('btnClaimDailyBonus') as HTMLButtonElement | null;
    const allDailyComplete = completedDailyCount >= dailyGoals.length;
    const bonusClaimed = Boolean(dg.bonusClaimed);
    if (bonusCard) {
      bonusCard.classList.toggle('is-claimable', allDailyComplete && !bonusClaimed);
      bonusCard.classList.toggle('is-claimed', bonusClaimed);
    }
    if (bonusSub) {
      bonusSub.textContent = bonusClaimed
        ? `All ${dailyGoals.length} Daily Goals complete — bonus claimed!`
        : allDailyComplete
          ? `All ${dailyGoals.length} Daily Goals complete — ready to claim!`
          : `Complete all ${dailyGoals.length} Daily Goals today (${completedDailyCount} / ${dailyGoals.length})`;
    }
    if (btnBonus) {
      btnBonus.disabled = bonusClaimed || !allDailyComplete;
      btnBonus.className = `goal-claim-btn${bonusClaimed ? ' is-done' : allDailyComplete ? ' is-ready' : ''}`;
      btnBonus.innerHTML = bonusClaimed
        ? `<span class="goal-claimed-label">${uiIconHtml('check')} Claimed</span>`
        : allDailyComplete
          ? `<span>Claim</span><span class="goal-claim-sub">${renderRewardBadge(DAILY_BONUS_MAGIC)}</span>`
          : renderRewardBadge(DAILY_BONUS_MAGIC);
    }

    const snap = buildGoalSnapshot();
    const claimedAch = deps.getState().claimedAchievements || {};
    let totalCompletedAch = 0;
    ACHIEVEMENTS.forEach(ach => {
      if (claimedAch[ach.id] || ach.getValue(snap) >= ach.target) {
        totalCompletedAch += 1;
      }
    });

    const achCountEl = document.getElementById('achCompletedCount');
    if (achCountEl) {
      achCountEl.textContent = `${totalCompletedAch} / ${ACHIEVEMENTS.length}`;
    }

    const unclaimedSummary = getUnclaimedGoalsSummary();
    const claimAllBtn = document.getElementById('btnClaimAllGoals') as HTMLButtonElement | null;
    if (claimAllBtn) {
      claimAllBtn.style.display = unclaimedSummary.total >= 2 ? 'inline-flex' : 'none';
      claimAllBtn.textContent = `Claim All (${unclaimedSummary.total})`;
    }

    const filteredAch = ACHIEVEMENTS.filter(a => activeAchFilter === 'all' || a.category === activeAchFilter);
    // Sort: claimable first, then in-progress, then claimed
    const sortedAch = [...filteredAch].sort((a, b) => {
      const aClaimed = Boolean(claimedAch[a.id]);
      const bClaimed = Boolean(claimedAch[b.id]);
      const aDone = aClaimed || a.getValue(snap) >= a.target;
      const bDone = bClaimed || b.getValue(snap) >= b.target;
      const rank = (done: boolean, claimed: boolean): number => (done && !claimed ? 0 : !done ? 1 : 2);
      return rank(aDone, aClaimed) - rank(bDone, bClaimed);
    });

    achListEl.innerHTML = '';
    sortedAch.forEach(ach => {
      const isClaimed = Boolean(claimedAch[ach.id]);
      const rawVal = isClaimed ? ach.target : ach.getValue(snap);
      const pct = Math.max(0, Math.min(100, (rawVal / ach.target) * 100));
      const isComplete = isClaimed || rawVal >= ach.target;

      const card = document.createElement('div');
      card.className = `goal-card${isClaimed ? ' is-claimed' : isComplete ? ' is-claimable' : ''}`;
      card.innerHTML = `
        <div class="goal-card-left">
          <div class="goal-icon" aria-hidden="true"><img class="goal-icon-img" src="${getGoalIconDataUrl(ach.icon)}" alt="" /></div>
          <div class="goal-body">
            <div class="goal-title-row">
              <span class="goal-title">${ach.title}</span>
              <span class="goal-progress-text">${formatGoalProgress(rawVal, ach.target, ach.format)}</span>
            </div>
            <div class="goal-desc">${ach.desc}</div>
            <div class="goal-progress-track">
              <div class="goal-progress-fill" style="width: ${pct.toFixed(1)}%;"></div>
            </div>
          </div>
        </div>
        <button type="button" class="goal-claim-btn${isClaimed ? ' is-done' : isComplete ? ' is-ready' : ''}" ${isClaimed || !isComplete ? 'disabled' : ''}>
          ${isClaimed ? `<span class="goal-claimed-label">${uiIconHtml('check')} Claimed</span>` : isComplete ? `<span>Claim</span><span class="goal-claim-sub">${renderRewardBadge(ach.rewardMagic)}</span>` : renderRewardBadge(ach.rewardMagic)}
        </button>
      `;
      if (isComplete && !isClaimed) {
        const btn = card.querySelector<HTMLButtonElement>('.goal-claim-btn');
        btn?.addEventListener('click', () => claimAchievement(ach.id));
      }
      achListEl.appendChild(card);
    });
  }

  document.getElementById('btnClaimDailyBonus')?.addEventListener('click', claimDailyBonus);
  document.getElementById('btnClaimAllGoals')?.addEventListener('click', claimAllGoals);
  document.querySelectorAll<HTMLButtonElement>('#achCategoryFilters .dogs-tier-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const rawCat = btn.dataset.achCat || 'all';
      activeAchFilter =
        rawCat === 'bones' ||
        rawCat === 'pack' ||
        rawCat === 'park' ||
        rawCat === 'weather' ||
        rawCat === 'prestige' ||
        rawCat === 'relics'
          ? rawCat
          : 'all';
      document.querySelectorAll<HTMLButtonElement>('#achCategoryFilters .dogs-tier-btn').forEach(b => {
        const isAct = b.dataset.achCat === activeAchFilter;
        b.classList.toggle('active', isAct);
        b.setAttribute('aria-selected', String(isAct));
      });
      renderGoalsTab(true);
    });
  });

  function containerHasActivePointer(container: HTMLElement | null): boolean {
    if (!container) return false;
    return Boolean(container.querySelector('button:active'));
  }

  const weatherBadgeBtn = document.getElementById('weatherBadge');
  const weatherPopoverEl = document.getElementById('weatherPopover');
  const moodBadgeBtn = document.getElementById('moodBadge');
  const moodPopoverEl = document.getElementById('moodPopover');
  const parkScoreBadgeBtn = document.getElementById('parkScoreBadge');
  const parkScorePopoverEl = document.getElementById('parkScorePopover');
  let lastDisplayedParkScore = -1;
  let lastParkScorePopTimer: number | null = null;
  let lastParkScoreLiveHudAt = 0;

  function formatWeatherCountdown(ms: number): string {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    if (totalSec >= 3600) {
      const hours = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      return `Next change in ${hours}h ${String(mins).padStart(2, '0')}m`;
    }
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `Next change in ${mins}m ${String(secs).padStart(2, '0')}s`;
  }

  function getActiveTreatTypeCount(): number {
    let count = 0;
    if (deps.getState().xpTreatTimer > 0) count += 1;
    if (deps.getState().kongTimer > 0) count += 1;
    if (deps.getState().pupCupTimer > 0) count += 1;
    if (deps.getState().feastTimer > 0) count += 1;
    if (deps.getState().baconTimer > 0) count += 1;
    if (getFreeTreatCooldownMs() > 0) count += 1;
    return count;
  }

  function refreshMoodHUD(): void {
    const info = getPackHappinessInfo();
    const floorPct = Math.round(info.floor);
    const tierClass = `mood-${info.tier}`;

    const moodIconEl = document.getElementById('moodBadgeIcon');
    const moodTextEl = document.getElementById('moodBadgeText');
    setHtmlIfChanged(moodIconEl, uiIconHtml(info.icon));
    if (moodTextEl) moodTextEl.textContent = `${info.name} | ${info.shortBonus}`;
    if (moodBadgeBtn) {
      moodBadgeBtn.classList.remove('mood-cozy', 'mood-happy', 'mood-joyful', 'mood-ecstatic');
      moodBadgeBtn.classList.add(tierClass);
    }

    const popTitleEl = document.getElementById('moodPopoverTitle');
    const popBonusEl = document.getElementById('moodPopoverBonus');
    const popFillEl = document.getElementById('moodPopoverFill');
    const popFloorEl = document.getElementById('moodPopoverFloor');
    const popFloorLabelEl = document.getElementById('moodPopoverFloorLabel');
    setHtmlIfChanged(popTitleEl, `${uiIconHtml(info.icon)} <span>${info.name} (${info.roundedPct}%)</span>`);
    if (popBonusEl) popBonusEl.textContent = info.bonusSummary;
    if (popFillEl) popFillEl.style.width = `${info.value}%`;
    if (popFloorEl) popFloorEl.style.left = `${info.floor}%`;
    if (popFloorLabelEl) popFloorLabelEl.textContent = `Cozy floor: ${floorPct}%`;

    const rosterParkTitleEl = document.getElementById('rosterParkTitle');
    if (rosterParkTitleEl) {
      const parkLabel = getActiveParkName();
      rosterParkTitleEl.textContent = parkLabel === 'PupperPark' ? 'Pack Happiness' : `${parkLabel} • Happiness`;
    }
    const activeParkTitle = getActiveParkName();
    const desiredDocTitle = activeParkTitle === 'PupperPark' ? 'PupperPark' : `${activeParkTitle} • PupperPark`;
    if (document.title !== desiredDocTitle) {
      document.title = desiredDocTitle;
    }
    if (
      settingsParkNameInput &&
      !deps.isEditingSettingsParkName() &&
      document.activeElement !== settingsParkNameInput
    ) {
      settingsParkNameInput.value = activeParkTitle;
    }

    const rosterTierEl = document.getElementById('rosterMoodTier');
    const rosterEffectsEl = document.getElementById('rosterMoodEffects');
    const rosterFillEl = document.getElementById('rosterMoodFill');
    const rosterFloorEl = document.getElementById('rosterMoodFloorMark');
    if (rosterTierEl) {
      setHtmlIfChanged(rosterTierEl, `${uiIconHtml(info.icon)} <span>${info.name} | ${info.roundedPct}%</span>`);
      rosterTierEl.classList.remove('mood-cozy', 'mood-happy', 'mood-joyful', 'mood-ecstatic');
      rosterTierEl.classList.add(tierClass);
    }
    if (rosterEffectsEl) {
      rosterEffectsEl.textContent = `${info.bonusSummary} | Cozy Floor ${floorPct}%`;
    }
    if (rosterFillEl) rosterFillEl.style.width = `${info.value}%`;
    if (rosterFloorEl) rosterFloorEl.style.left = `${info.floor}%`;

    const activeTreats = getActiveTreatTypeCount();
    const nowMs = Date.now();
    const toyInfo = getToyFloorBreakdown(nowMs);
    const decorFloor = getDecorFloorBonus();
    const maxCap = getPackHappinessCap();
    const ecstaticOpen = isEcstaticUnlocked();
    const decorFmt = formatCleanDecimal(decorFloor);
    const capFmt = formatCleanDecimal(maxCap);
    const lockedPct = Math.max(0, Math.min(100, HAPPINESS_MAX - maxCap));

    const popCapEl = document.getElementById('moodPopoverCap');
    if (popCapEl) {
      popCapEl.style.width = `${lockedPct}%`;
      popCapEl.style.display = lockedPct > 0 ? 'block' : 'none';
    }
    const rosterCapEl = document.getElementById('rosterMoodCap');
    if (rosterCapEl) {
      rosterCapEl.style.width = `${lockedPct}%`;
      rosterCapEl.style.display = lockedPct > 0 ? 'block' : 'none';
    }

    if (rosterEffectsEl) {
      rosterEffectsEl.textContent = maxCap < HAPPINESS_MAX
        ? `${info.bonusSummary} | Floor ${floorPct}% • Max ${capFmt}%`
        : `${info.bonusSummary} | Cozy Floor ${floorPct}%`;
    }

    const popDescEl = document.getElementById('moodPopoverDesc');
    if (popDescEl) {
      if (!ecstaticOpen) {
        popDescEl.textContent =
          `Your park's Max Happiness is ${capFmt}%. Place Park Decorations to raise the cap to 90%+ and unlock Ecstatic!`;
      } else if (maxCap < HAPPINESS_MAX) {
        popDescEl.textContent =
          `Ecstatic unlocked (Max ${capFmt}%)! Pet pups, give treats, and keep decorating to push Max Happiness to 100%.`;
      } else {
        popDescEl.textContent =
          'Max Happiness reached (100%)! Pet pups and give treats to keep your pack Ecstatic.';
      }
    }

    const appetite = getLiveTreatAppetiteInfo(nowMs);
    const overnightRestActive = isOvernightRestAt(nowMs);
    const effectiveFloorPct = Math.round(getEffectiveHappinessFloor(nowMs));
    const freeRemMs = getFreeTreatCooldownMs(nowMs);

    const popAppetiteEl = document.getElementById('moodPopoverAppetite');
    if (popAppetiteEl) {
      popAppetiteEl.classList.remove('is-satisfied', 'is-hungry', 'is-craving');
      if (activeTreats > 0) {
        popAppetiteEl.classList.add('is-satisfied');
        popAppetiteEl.textContent =
          activeTreats === 1 && freeRemMs > 0
            ? `Appetite: Well-Fed • Happy Snaps +10% Bones (${formatPetCooldownShort(freeRemMs)})`
            : `Appetite: Well-Fed (${activeTreats} treat${activeTreats > 1 ? 's' : ''} active)`;
      } else if (appetite.state === 'craving') {
        popAppetiteEl.classList.add('is-craving');
        popAppetiteEl.textContent = overnightRestActive
          ? 'Craving Treats (paused until 7 AM) • Give a treat!'
          : `Craving Treats (2.25x decay, -${TREAT_CRAVING_FLOOR_DROP}% floor) • Give a treat!`;
      } else if (appetite.state === 'hungry') {
        popAppetiteEl.classList.add('is-hungry');
        popAppetiteEl.textContent = overnightRestActive
          ? 'Getting Hungry (paused until 7 AM)'
          : `Getting Hungry (1.5x decay • fed ${formatTimeSinceTreatShort(appetite.msSinceTreat)})`;
      } else {
        popAppetiteEl.classList.add('is-satisfied');
        popAppetiteEl.textContent = overnightRestActive
          ? 'Appetite: Well-Fed (paused until 7 AM)'
          : `Appetite: Well-Fed (fed ${formatTimeSinceTreatShort(appetite.msSinceTreat)})`;
      }
    }

    const popRestEl = document.getElementById('moodPopoverRest');
    if (popRestEl) {
      popRestEl.classList.toggle('is-active', overnightRestActive);
      popRestEl.textContent = overnightRestActive
        ? 'Overnight Rest active (10 PM – 7 AM) • Mood & hunger paused'
        : 'Overnight Rest (10 PM – 7 AM) • No mood or hunger decay';
    }

    if (popFloorLabelEl) {
      if (appetite.state === 'craving' && effectiveFloorPct < floorPct) {
        popFloorLabelEl.textContent = `Cozy floor: ${floorPct}% (${effectiveFloorPct}% craving)`;
      } else {
        popFloorLabelEl.textContent = toyInfo.freshFloorBonus > 0
          ? `Cozy floor: ${floorPct}% (+${toyInfo.freshFloorBonus}% Fresh)`
          : `Cozy floor: ${floorPct}%`;
      }
    }

    const totalPups = deps.getState().roster.length;
    const readyEntries = deps.getState().roster.filter(entry => getDogPetHappinessCooldownMs(entry, nowMs) <= 0);
    const readyPups = readyEntries.length;
    const minPetCooldownMs = totalPups > 0
      ? Math.min(...deps.getState().roster.map(entry => getDogPetHappinessCooldownMs(entry, nowMs)))
      : 0;

    const petSourceEl = document.getElementById('moodSourcePetting');
    if (petSourceEl) {
      let petGainLabel = `+${BASE_PET_HAPPINESS_GAIN}`;
      if (readyPups > 0) {
        const readyGains = readyEntries.map(entry => getBreedTrait(entry.breed).petMoodBonus ?? BASE_PET_HAPPINESS_GAIN);
        const minGain = Math.min(...readyGains);
        const maxGain = Math.max(...readyGains);
        petGainLabel = minGain === maxGain ? `+${minGain}` : `+${minGain}–${maxGain}`;
      }
      if (totalPups <= 1) {
        petSourceEl.textContent = readyPups > 0 ? `Ready (${petGainLabel})` : `Cooldown (${formatPetCooldownShort(minPetCooldownMs)})`;
      } else if (readyPups > 0) {
        petSourceEl.textContent = `${readyPups}/${totalPups} ready (${petGainLabel})`;
      } else {
        petSourceEl.textContent = `Next in ${formatPetCooldownShort(minPetCooldownMs)}`;
      }
    }
    const treatSourceEl = document.getElementById('moodSourceTreats');
    if (treatSourceEl) {
      if (activeTreats > 0) {
        treatSourceEl.textContent = `${activeTreats} active (Fed)`;
      } else if (freeRemMs > 0) {
        treatSourceEl.textContent = `Snaps +10% (${formatPetCooldownShort(freeRemMs)})`;
      } else if (appetite.state === 'craving') {
        treatSourceEl.textContent = 'Craving! Snaps Ready';
      } else if (appetite.state === 'hungry') {
        treatSourceEl.textContent = 'Hungry • Snaps Ready';
      } else {
        treatSourceEl.textContent = 'Happy Snaps Ready';
      }
    }
    const toySourceEl = document.getElementById('moodSourceToys');
    if (toySourceEl) {
      if (toyInfo.freshFloorBonus > 0) {
        toySourceEl.textContent = `+${toyInfo.floorBonus}% (+${toyInfo.freshFloorBonus}% Fresh)`;
      } else {
        toySourceEl.textContent = toyInfo.floorBonus > 0 ? `+${toyInfo.floorBonus}% floor` : '0/3 owned';
      }
    }
    const decorSourceEl = document.getElementById('moodSourceDecor');
    if (decorSourceEl) {
      const decorBonuses = getDecorBonuses();
      const awaySlowPct = Math.round((1 - decorBonuses.awayMoodDecayMult) * 100);
      const campfireNote = awaySlowPct > 0 ? ` • -${awaySlowPct}% away decay` : '';
      decorSourceEl.textContent = decorFloor <= 0
        ? `None (Max ${capFmt}%)`
        : `+${decorFmt}% (Max ${capFmt}%)${campfireNote}`;
    }
  }

  function refreshWeatherHUD(): void {
    const weather = getCurrentWeather();
    const { next, msRemaining } = getNextWeatherInfo();

    const nowMs = Date.now();
    const fullMoonActive = isFullMoonDay(nowMs);
    const badgeIcon = document.getElementById('weatherBadgeIcon');
    const badgeText = document.getElementById('weatherBadgeText');
    const badgeMoonIcon = document.getElementById('weatherBadgeMoonIcon');
    setHtmlIfChanged(badgeIcon, uiIconHtml(weather.icon));
    if (badgeText) badgeText.textContent = `${weather.name} | ${weather.shortMod}`;
    if (badgeMoonIcon) {
      badgeMoonIcon.style.display = fullMoonActive ? 'inline-flex' : 'none';
      if (fullMoonActive) {
        setHtmlIfChanged(badgeMoonIcon, uiIconHtml('moonFull'));
      }
    }
    if (weatherBadgeBtn) {
      weatherBadgeBtn.classList.remove('weather-sunny', 'weather-windy', 'weather-rain', 'weather-heavyRain', 'weather-twilight', 'weather-snow', 'weather-aurora');
      weatherBadgeBtn.classList.add(`weather-${weather.id}`);
      weatherBadgeBtn.classList.toggle('is-full-moon', fullMoonActive);
      weatherBadgeBtn.title = fullMoonActive
        ? 'Current park weather • Full Moon Bonus Active All Day!'
        : 'Current park weather';
    }

    const popTitle = document.getElementById('weatherPopoverTitle');
    const popMod = document.getElementById('weatherPopoverMod');
    const popDesc = document.getElementById('weatherPopoverDesc');
    const popSky = document.getElementById('weatherSkyStatus');
    const popFullMoon = document.getElementById('weatherFullMoonCallout');
    const popCount = document.getElementById('weatherCountdown');
    const popNext = document.getElementById('weatherNextPreview');
    const tod = getTimeOfDayInfo(nowMs);
    const moon = getMoonPhaseInfo(nowMs);
    setHtmlIfChanged(popTitle, `${uiIconHtml(weather.icon)} <span>${weather.name}</span>`);
    if (popMod) popMod.textContent = weather.modLabel;
    if (popDesc) popDesc.textContent = weather.desc;
    setHtmlIfChanged(popSky, `${uiIconHtml(tod.icon)} <span>${tod.name}</span> <span>|</span> ${uiIconHtml(moon.icon)} <span>${moon.name}</span>`);
    if (popFullMoon) {
      if (fullMoonActive) {
        popFullMoon.classList.add('is-active');
        popFullMoon.classList.remove('is-countdown');
        setHtmlIfChanged(
          popFullMoon,
          `<div class="weather-full-moon-head">${uiIconHtml('moonFull')} <strong>Full Moon Bonus Active (All Day)</strong></div>` +
          `<div class="weather-full-moon-mods">2× Bone Yield · +10% Magic Chance · 1.5× Shiny Odds</div>`
        );
      } else {
        const daysLeft = getDaysUntilNextFullMoon(nowMs);
        const dayLabel = daysLeft === 1 ? 'tomorrow' : `in ${daysLeft} days`;
        popFullMoon.classList.remove('is-active');
        popFullMoon.classList.add('is-countdown');
        setHtmlIfChanged(
          popFullMoon,
          `${uiIconHtml('moonFull')} <span>Next Full Moon ${dayLabel}</span>`
        );
      }
    }
    if (popCount) {
      popCount.textContent = formatWeatherCountdown(msRemaining);
    }
    setHtmlIfChanged(popNext, `<span>Next:</span> ${uiIconHtml(next.icon)} <span>${next.name}</span>`);
  }

  function closeWeatherPopover(): void {
    if (weatherPopoverEl) weatherPopoverEl.style.display = 'none';
    if (weatherBadgeBtn) weatherBadgeBtn.setAttribute('aria-expanded', 'false');
  }

  function closeMoodPopover(): void {
    if (moodPopoverEl) moodPopoverEl.style.display = 'none';
    if (moodBadgeBtn) moodBadgeBtn.setAttribute('aria-expanded', 'false');
  }

  function closeParkScorePopover(): void {
    if (parkScorePopoverEl) parkScorePopoverEl.style.display = 'none';
    if (parkScoreBadgeBtn) parkScoreBadgeBtn.setAttribute('aria-expanded', 'false');
  }

  function formatCheckInWaitShort(ms: number): string {
    const totalMin = Math.max(1, Math.ceil(ms / 60000));
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }

  function refreshParkScoreHUD(nowMs: number = Date.now(), animatePop = false): void {
    const breakdown = getLiveParkScoreBreakdown(nowMs);
    const prevScore = lastDisplayedParkScore;
    lastDisplayedParkScore = breakdown.totalScore;
    lastParkScoreLiveHudAt = nowMs;

    const badgeText = document.getElementById('parkScoreBadgeText');
    if (badgeText) {
      badgeText.textContent = `Score ${breakdown.totalScore}`;
    }
    if (parkScoreBadgeBtn) {
      parkScoreBadgeBtn.classList.remove(
        'tier-starter',
        'tier-bronze',
        'tier-silver',
        'tier-gold',
        'tier-platinum',
        'tier-diamond',
        'tier-star'
      );
      parkScoreBadgeBtn.classList.add(`tier-${breakdown.tier.id}`);
      parkScoreBadgeBtn.title = `Weekly Park Score: ${breakdown.totalScore}/1,000 (${breakdown.tier.name})`;
      if (animatePop && prevScore >= 0 && breakdown.totalScore > prevScore) {
        parkScoreBadgeBtn.classList.remove('is-score-pop');
        void parkScoreBadgeBtn.offsetWidth;
        parkScoreBadgeBtn.classList.add('is-score-pop');
        if (lastParkScorePopTimer !== null) window.clearTimeout(lastParkScorePopTimer);
        lastParkScorePopTimer = window.setTimeout(() => {
          parkScoreBadgeBtn.classList.remove('is-score-pop');
          lastParkScorePopTimer = null;
        }, 360);
      }
    }

    const popoverOpen = Boolean(parkScorePopoverEl && parkScorePopoverEl.style.display !== 'none');
    if (!popoverOpen) return;

    const popTitle = document.getElementById('parkScorePopoverTitle');
    const popTier = document.getElementById('parkScorePopoverTier');
    const bestLabel = document.getElementById('parkScoreBestLabel');
    const newBestBadge = document.getElementById('parkScoreNewBestBadge');
    const barsEl = document.getElementById('parkScoreBars');
    const todayCheckInEl = document.getElementById('parkScoreTodayCheckIn');
    const weekStripEl = document.getElementById('parkScoreWeekStrip');
    const rewardEl = document.getElementById('parkScoreRewardPreview');
    const countdownEl = document.getElementById('parkScoreResetCountdown');

    setHtmlIfChanged(popTitle, `${uiIconHtml('trophy')} <span>Park Score: ${breakdown.totalScore} / 1,000</span>`);
    if (popTier) {
      popTier.textContent = breakdown.tier.name;
    }

    const bestScore = Math.max(0, Math.round(Number(deps.getState().highestParkScore) || 0));
    const isBeatingBest = bestScore > 0 && breakdown.totalScore > bestScore;
    if (bestLabel) {
      bestLabel.textContent =
        bestScore > 0
          ? `Personal Best: ${bestScore.toLocaleString()} (${getParkScoreTier(bestScore).shortName})`
          : 'Personal Best: 0';
    }
    if (newBestBadge) {
      newBestBadge.textContent = 'ON PACE!';
      newBestBadge.style.display = isBeatingBest ? 'inline-flex' : 'none';
    }

    if (barsEl) {
      const rows = [
        {
          label: 'Happiness',
          sub: `${Math.round(breakdown.avgHappiness)}% weekly avg`,
          pts: breakdown.happinessPoints,
          max: HAPPINESS_SCORE_CAP
        },
        {
          label: '3× Check-Ins',
          sub: `${breakdown.fullCheckInDays}/7 full days`,
          pts: breakdown.fullCheckInPoints,
          max: FULL_CHECKIN_SCORE_CAP
        },
        {
          label: 'Day Streak',
          sub: breakdown.bestCheckInStreak >= 2 ? `${breakdown.bestCheckInStreak}d best run` : 'Need 2+ days',
          pts: breakdown.streakBonusPoints,
          max: 110
        },
        {
          label: 'Active Care',
          sub: `${breakdown.petsCount.toLocaleString()} pets • ${breakdown.treatsCount.toLocaleString()} treats`,
          pts: breakdown.carePoints,
          max: CARE_SCORE_CAP
        },
        {
          label: 'Daily Goals',
          sub: `${breakdown.goalsCompleted} done • ${breakdown.goalClearDays} clears`,
          pts: breakdown.goalsPoints,
          max: GOALS_SCORE_CAP
        },
        {
          label: 'Park Design',
          sub: 'Decor, tiles & upgrades',
          pts: breakdown.beautyPoints,
          max: BEAUTY_SCORE_CAP
        }
      ];
      const barsHtml = rows
        .map(row => {
          const pct = Math.max(0, Math.min(100, Math.round((row.pts / row.max) * 100)));
          const maxedCls = row.pts >= row.max ? ' is-maxed' : '';
          return (
            `<div class="park-score-bar-row">` +
            `<div class="park-score-bar-head">` +
            `<span class="park-score-bar-label">${row.label}</span>` +
            `<span class="park-score-bar-val">${row.pts}/${row.max}</span>` +
            `</div>` +
            `<div class="park-score-bar-track"><div class="park-score-bar-fill${maxedCls}" style="width: ${pct}%;"></div></div>` +
            `<div class="park-score-bar-sub">${row.sub}</div>` +
            `</div>`
          );
        })
        .join('');
      setHtmlIfChanged(barsEl, barsHtml);
    }

    if (todayCheckInEl) {
      const dg = ensureCurrentDailyGoals(nowMs);
      const todayCount = Math.max(0, Math.floor(Number(dg.progress.checkIns) || 0));
      const lastAt = Number(dg.lastCheckInAt) || 0;
      const waitMs = lastAt > 0 ? Math.max(0, lastAt + CHECKIN_COOLDOWN_MS - nowMs) : 0;
      if (todayCount >= 3) {
        todayCheckInEl.textContent = `Today: ${todayCount}/3 ✓`;
      } else if (waitMs > 0) {
        todayCheckInEl.textContent = `Today: ${todayCount}/3 • Next in ${formatCheckInWaitShort(waitMs)}`;
      } else {
        todayCheckInEl.textContent = `Today: ${todayCount}/3 • Ready!`;
      }
    }

    if (weekStripEl) {
      const stripHtml = breakdown.weekDays
        .map(day => {
          const cls = [
            'park-score-day-cell',
            day.isToday ? 'is-today' : '',
            day.isFull ? 'is-full' : '',
            day.isFuture ? 'is-future' : ''
          ]
            .filter(Boolean)
            .join(' ');
          const dots = [0, 1, 2]
            .map(i => `<span class="park-score-day-dot${day.checkIns > i ? ' is-lit' : ''}"></span>`)
            .join('');
          return (
            `<div class="${cls}" title="${day.dayShort}: ${day.checkIns}/3 check-ins">` +
            `<span class="park-score-day-label">${day.dayShort}</span>` +
            `<span class="park-score-day-dots">${dots}</span>` +
            `</div>`
          );
        })
        .join('');
      setHtmlIfChanged(weekStripEl, stripHtml);
    }

    if (rewardEl) {
      setHtmlIfChanged(
        rewardEl,
        breakdown.projectedMagicReward > 0
          ? `<span>Sun Reward:</span> ${magicInlineHtml(`+${breakdown.projectedMagicReward}`)}`
          : `<span>Sun Reward:</span> <span>Earn 50+ pts</span>`
      );
    }
    if (countdownEl) {
      countdownEl.textContent = `Resets in ${formatResetCountdown(getNextSundayResetMs(nowMs) - nowMs)}`;
    }
  }

  function maybeShowWeeklyScoreModal(): boolean {
    const pending = deps.getState().weeklyParkScore?.pendingWeeklyReward;
    if (!pending || pending.magicBones <= 0) return false;
    if (
      isModalCurrentlyOpen('introModal') ||
      isModalCurrentlyOpen('offlineModal') ||
      isModalCurrentlyOpen('perkModal') ||
      isModalCurrentlyOpen('helpModal') ||
      isModalCurrentlyOpen('weeklyScoreModal') ||
      Boolean(deps.hasActiveOfflineModal())
    ) {
      return false;
    }

    const modal = document.getElementById('weeklyScoreModal');
    if (!modal) return false;
    const weekEl = document.getElementById('weeklyScoreModalWeek');
    const valEl = document.getElementById('weeklyScoreModalValue');
    const tierEl = document.getElementById('weeklyScoreModalTier');
    const newBestEl = document.getElementById('weeklyScoreModalNewBest');
    const statsEl = document.getElementById('weeklyScoreModalStats');
    const rewardEl = document.getElementById('weeklyScoreModalReward');

    if (weekEl) weekEl.textContent = `Week of ${pending.weekLabel}`;
    if (valEl) valEl.textContent = `${pending.score.toLocaleString()} / 1,000`;
    if (tierEl) tierEl.textContent = pending.tierName;
    if (newBestEl) newBestEl.style.display = pending.isNewBest ? 'inline-flex' : 'none';
    if (statsEl) {
      const streakTxt = pending.bestCheckInStreak >= 2 ? ` • ${pending.bestCheckInStreak}d Streak` : '';
      statsEl.textContent = `Avg Mood ${Math.round(pending.avgHappiness)}% • ${pending.fullCheckInDays}/7 Check-In Days${streakTxt}`;
    }
    if (rewardEl) {
      setHtmlIfChanged(rewardEl, `<span class="pp-inline-pair"><span>+${pending.magicBones.toLocaleString()}</span>${uiIconHtml('hudMagicBone')}</span>`);
    }

    closeWeatherPopover();
    closeMoodPopover();
    closeParkScorePopover();
    modal.style.display = 'flex';
    syncRootBackgroundColor();
    return true;
  }

  function claimPendingWeeklyScoreReward(): void {
    const modal = document.getElementById('weeklyScoreModal');
    const pending = deps.getState().weeklyParkScore?.pendingWeeklyReward;
    if (pending && pending.magicBones > 0) {
      const awarded = addMagicBones(pending.magicBones, false);
      deps.getState().weeklyParkScore.pendingWeeklyReward = null;
      sfx.goalClaim();
      addFloatingText(
        deps.getViewport().w * 0.5,
        deps.getViewport().h * 0.42,
        `+${awarded.toLocaleString()} Magic!`,
        '#ffeaa7',
        'center',
        'magic'
      );
      updateUI();
      saveGame();
    }
    if (modal) modal.style.display = 'none';
    syncRootBackgroundColor();
    flushPendingArrivalBanner(220);
  }

  document.getElementById('btnClaimWeeklyScore')?.addEventListener('click', () => {
    initAudio();
    claimPendingWeeklyScoreReward();
  });

  weatherBadgeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    if (!weatherPopoverEl) return;
    const isOpen = weatherPopoverEl.style.display !== 'none';
    closeMoodPopover();
    closeParkScorePopover();
    if (isOpen) {
      closeWeatherPopover();
    } else {
      refreshWeatherHUD();
      weatherPopoverEl.style.display = 'flex';
      weatherBadgeBtn.setAttribute('aria-expanded', 'true');
      sfx.collect();
      deps.onOnboardingEvent?.('open_weather_popover');
    }
  });

  moodBadgeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    if (!moodPopoverEl) return;
    const isOpen = moodPopoverEl.style.display !== 'none';
    closeWeatherPopover();
    closeParkScorePopover();
    if (isOpen) {
      closeMoodPopover();
    } else {
      refreshMoodHUD();
      moodPopoverEl.style.display = 'flex';
      moodBadgeBtn.setAttribute('aria-expanded', 'true');
      sfx.collect();
      deps.onOnboardingEvent?.('open_mood_popover');
    }
  });

  parkScoreBadgeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    if (!parkScorePopoverEl) return;
    const isOpen = parkScorePopoverEl.style.display !== 'none';
    closeWeatherPopover();
    closeMoodPopover();
    if (isOpen) {
      closeParkScorePopover();
    } else {
      parkScorePopoverEl.style.display = 'flex';
      parkScoreBadgeBtn.setAttribute('aria-expanded', 'true');
      refreshParkScoreHUD(Date.now(), false);
      sfx.collect();
      deps.onOnboardingEvent?.('open_park_score_popover');
    }
  });

  document.getElementById('btnOpenMoodBreakdown')?.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    closeMoodPopover();
    closeParkScorePopover();
    tabBtns.forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    const rosterTabBtn = document.querySelector<HTMLButtonElement>('.tab-btn[data-tab="tab-roster"]');
    rosterTabBtn?.classList.add('active');
    document.getElementById('tab-roster')?.classList.add('active');
    document.querySelectorAll<HTMLButtonElement>('[data-roster-subtab]').forEach(b => {
      const isPack = b.dataset.rosterSubtab === 'roster-sub-pack';
      b.classList.toggle('active', isPack);
      b.setAttribute('aria-selected', String(isPack));
    });
    document.getElementById('roster-sub-pack')?.classList.add('active');
    document.getElementById('roster-sub-box')?.classList.remove('active');
    openMenu('half');
    updateUI();
    renderRosterTab();
  });

  document.addEventListener('click', (e) => {
    if (
      weatherPopoverEl &&
      weatherPopoverEl.style.display !== 'none' &&
      !weatherPopoverEl.contains(e.target as Node) &&
      e.target !== weatherBadgeBtn &&
      !weatherBadgeBtn?.contains(e.target as Node)
    ) {
      closeWeatherPopover();
    }
    if (
      moodPopoverEl &&
      moodPopoverEl.style.display !== 'none' &&
      !moodPopoverEl.contains(e.target as Node) &&
      e.target !== moodBadgeBtn &&
      !moodBadgeBtn?.contains(e.target as Node)
    ) {
      closeMoodPopover();
    }
    if (
      parkScorePopoverEl &&
      parkScorePopoverEl.style.display !== 'none' &&
      !parkScorePopoverEl.contains(e.target as Node) &&
      e.target !== parkScoreBadgeBtn &&
      !parkScoreBadgeBtn?.contains(e.target as Node)
    ) {
      closeParkScorePopover();
    }
  });


  return {
    refreshGoalBadges,
    refreshDailyResetTimer,
    renderGoalsTab,
    containerHasActivePointer,
    weatherPopoverEl,
    moodPopoverEl,
    parkScorePopoverEl,
    getLastParkScoreLiveHudAt: (): number => lastParkScoreLiveHudAt,
    formatWeatherCountdown,
    getActiveTreatTypeCount,
    refreshMoodHUD,
    refreshWeatherHUD,
    closeWeatherPopover,
    closeMoodPopover,
    closeParkScorePopover,
    refreshParkScoreHUD,
    maybeShowWeeklyScoreModal,
    claimPendingWeeklyScoreReward
  };
}
