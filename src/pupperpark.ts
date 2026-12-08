import { buildDecorReport } from './decorReport';
import { hydrateStaticUiIcons } from './uiIcons';
import { hydrateStaticShopArt } from './shopArt';
import {
  CustomTileStyle,
  DecorType,
  GameState,
  ManorColorId,
  ManorColorUpgradeId,
  MushroomColorId,
  PerkItem,
  PlacedDecor,
  RosterEntry,
  TileStyle,
  WorldTreat,
  countPurchasedPlacedDecor
} from './state/gameState';
import { createHudAndGoalsUI } from './ui/hudAndGoalsUI';
import { createIntroAndSettingsUI } from './ui/introAndSettingsUI';
import { createRosterManagerUI } from './ui/rosterManagerUI';
import { createTreasuresAndPrestigeUI } from './ui/treasuresAndPrestigeUI';
import { OnboardingEventType, OnboardingMilestoneContext } from './onboarding';
import { OnboardingUIController, createOnboardingUI } from './ui/onboardingUI';
import { createParkNavigation } from './sim/parkNavigation';
import { DogEntity, createDogClass } from './sim/dogEntity';
import { createToyPhysicsController } from './sim/toyPhysics';
import { BarkPopupItem, DroppedBoneItem, ParticleItem } from './sim/simTypes';
import {
  BASE_DIG_POWER,
  BASE_IDLE_MULTIPLIER,
  BASE_MAGIC_CHANCE,
  BASE_SPEED_MULTIPLIER,
  CAMPFIRE_AWAY_DECAY_REDUCTION,
  CAMPFIRE_SNOW_BONE_BONUS,
  CAMPFIRE_SNOW_XP_BONUS,
  DECOR_CONFIG,
  FOUNTAIN_SUNNY_BONE_BONUS,
  FOUNTAIN_SUNNY_TREASURE_BONUS,
  GAZEBO_TWILIGHT_RAIN_BONE_BONUS,
  GAZEBO_TWILIGHT_RAIN_XP_BONUS,
  HAPPINESS_BASE_CAP,
  HAPPINESS_ECSTATIC_DECOR_REQ,
  LAMP_TWILIGHT_RAIN_BONE_BONUS,
  LAMP_TWILIGHT_RAIN_MAGIC_BONUS,
  SLIDE_SUNNY_PACE_BONUS,
  SLIDE_SUNNY_XP_BONUS,
  WINDMILL_WINDY_BONE_BONUS,
  WINDMILL_WINDY_TREASURE_BONUS,
  buildShuffledNamePool,
  createInitialDogCounts,
  formatCleanDecimal,
  formatCompactBoneCap,
  formatPetCooldownShort,
  formatRollGradeHtml,
  formatRollGradeText,
  formatTimeSinceTreatShort,
  formatTraitPct,
  getDogLevelBonusMult,
  getDogRerollCount,
  getRollRating,
  getTreasurePityMultiplier,
  getXpNeededForLevel,
  isMaxRollGrade,
  rollDogBonusStats,
  rollStarterShiny
} from './controllers/parkConfig';
import { createGameAudioController } from './controllers/GameAudioController';
import {
  FloatingTextItem,
  GameRenderingController,
  TileRippleItem,
  createGameRenderingController
} from './controllers/GameRendering';
import { GameLoopController, createGameLoopController } from './controllers/GameLoop';
import { ParkController, createParkController } from './controllers/ParkController';
import { DogController, createDogController } from './controllers/DogController';
import { createInitialGameState, createInitialToyStates } from './controllers/GameState';
import { createEconomyController } from './controllers/EconomyController';
import { createProgressionController } from './controllers/ProgressionController';
import { createSaveController } from './controllers/SaveController';
import { createGameInputController } from './controllers/GameInput';
import { createGameUIController } from './controllers/GameUIController';

export type {
  RosterEntry,
  PerkItem,
  DecorType,
  CustomTileStyle,
  TileStyle,
  ManorColorUpgradeId,
  ManorColorId,
  MushroomColorId,
  PlacedDecor
};

let initialized = false;

export interface InitPupperParkOptions {
  onFirstFrameRendered?: () => void;
}

export interface PupperParkHandle {
  syncRootBackground: () => void;
}

const BLOCKING_ONBOARDING_MODALS = [
  'introModal',
  'helpModal',
  'offlineModal',
  'weeklyScoreModal',
  'perkModal',
  'resetConfirmModal',
  'clearTilesConfirmModal',
  'retireConfirmModal',
  'toBoxConfirmModal',
  'rerollModal',
  'treasureInspectModal',
  'dogManageModal',
  'presetEditModal',
  'packAuraModal',
  'decorReportModal',
  'prestigeModal',
  'manorOfferingModal',
  'boneCapModal'
] as const;

export function initPupperPark(options: InitPupperParkOptions = {}): PupperParkHandle {
  const noopHandle: PupperParkHandle = { syncRootBackground() {} };
  if (initialized) return noopHandle;
  initialized = true;
  hydrateStaticUiIcons();
  hydrateStaticShopArt();

  const canvasEl = document.getElementById('gameCanvas') as HTMLCanvasElement | null;
  if (!canvasEl) return noopHandle;
  const canvas: HTMLCanvasElement = canvasEl;
  const ctxMaybe = canvas.getContext('2d');
  if (!ctxMaybe) return noopHandle;
  const ctx: CanvasRenderingContext2D = ctxMaybe;

  // Shared mutable game state and simulation collections
  let state: GameState = createInitialGameState();
  const { tennisBall, frisbee, duck } = createInitialToyStates();
  const dogs: DogEntity[] = [];
  const droppedBones: DroppedBoneItem[] = [];
  const worldTreats: WorldTreat[] = [];
  const particles: ParticleItem[] = [];
  const barkPopups: BarkPopupItem[] = [];
  const floatingTexts: FloatingTextItem[] = [];
  const tileRipples: TileRippleItem[] = [];

  let onboardingUI: OnboardingUIController | null = null;
  let renderingController: GameRenderingController | null = null;
  let gameLoopController: GameLoopController | null = null;
  let sawLiveWeatherTransition = false;

  function notifyOnboarding(event: OnboardingEventType): void {
    onboardingUI?.notifyEvent(event);
  }

  function syncOnboardingUI(checkDiscovery = false): void {
    if (!onboardingUI) return;
    if (checkDiscovery) onboardingUI.checkMilestones();
    onboardingUI.sync();
  }

  // 1. Audio controller
  const audioController = createGameAudioController({
    getState: () => state,
    getCurrentWeather: () => economyController.getCurrentWeather(),
    getViewportW: () => inputController.getViewportW(),
    gridToScreen: (gx, gy) => inputController.gridToScreen(gx, gy)
  });
  const {
    audioEngine,
    sfx,
    getScreenPan,
    getGridPan,
    initAudio,
    updateAmbientBed,
    playThunderRumble
  } = audioController;

  // 2. Economy controller
  const economyController = createEconomyController({
    getState: () => state,
    initAudio,
    getActiveTreatTypeCount: () => hudAndGoals.getActiveTreatTypeCount(),
    hasGrandDoghousePlaced: () => parkController.hasGrandDoghousePlaced(),
    getOpenWaterTiles: () => nav.getOpenWaterTiles(),
    recordDailyProgress: (metric, amount, isMaxValue) =>
      progressionController.recordDailyProgress(metric, amount, isMaxValue),
    refreshMoodHUD: () => hudAndGoals.refreshMoodHUD(),
    updateUI: (forceFull) => uiController.updateUI(forceFull)
  });
  economyController.initDefaultCosts();
  economyController.bindUI();

  // 3. Progression controller (daily goals, weekly park score, manor offerings, cutscenes)
  const progressionController = createProgressionController({
    getState: () => state,
    getDogs: () => dogs,
    getParticles: () => particles,
    getTileRipples: () => tileRipples,
    sfx,
    initAudio,
    getScreenPan,
    getGridSize: economyController.getGridSize,
    getScale: () => inputController.getScale(),
    gridToScreen: (gx, gy) => inputController.gridToScreen(gx, gy),
    getCenteredTilePos: (gx, gy) => inputController.getCenteredTilePos(gx, gy),
    getCameraState: () => ({
      cameraAngle: inputController.getCameraAngle(),
      userZoom: inputController.getUserZoom()
    }),
    setCameraState: (next) => inputController.setCameraState(next),
    setCutsceneShake: (x, y) => inputController.setCutsceneShake(x, y),
    hasGrandDoghousePlaced: () => parkController.hasGrandDoghousePlaced(),
    getCurrentPrestigeBonus: economyController.getCurrentPrestigeBonus,
    getUntreatedPackBonesPerMin: economyController.getUntreatedPackBonesPerMin,
    getCozyFloor: economyController.getCozyFloor,
    getPackHappinessCap: economyController.getPackHappinessCap,
    spendRegularBones: economyController.spendRegularBones,
    addMagicBones: economyController.addMagicBones,
    addFloatingText: (x, y, text, color, align, icon) =>
      uiController.addFloatingText(x, y, text, color, align, icon),
    pushOutsideAllObstacles: (gx, gy, pad) => nav.pushOutsideAllObstacles(gx, gy, pad),
    rebuildTileDetails: () => parkController.rebuildTileDetails(),
    invalidateNavCache: () => nav.invalidateNavCache(),
    resize: (force) => inputController.resize(force),
    closeMenu: () => uiController.closeMenu(),
    closeWeatherPopover: () => hudAndGoals.closeWeatherPopover(),
    closeMoodPopover: () => hudAndGoals.closeMoodPopover(),
    closeParkScorePopover: () => hudAndGoals.closeParkScorePopover(),
    cancelDecorPlacement: () => parkController.cancelDecorPlacement(),
    stopDecorMoveMode: () => parkController.stopDecorMoveMode(),
    stopTilePaintMode: () => parkController.stopTilePaintMode(),
    resetCanvasGestureState: (zeroVelocity) => inputController.resetCanvasGestureState(zeroVelocity),
    refreshParkScoreHUD: (nowMs, animatePop) => hudAndGoals.refreshParkScoreHUD(nowMs, animatePop),
    updateUI: (forceFull) => uiController.updateUI(forceFull),
    saveGame: () => saveController.saveGame(),
    requestSave: () => saveController.requestSave()
  });

  const clearTilesConfirmModal = document.getElementById('clearTilesConfirmModal');

  // 4. Input, viewport & camera projection controller
  const inputController = createGameInputController({
    canvas,
    ctx,
    getState: () => state,
    getDogs: () => dogs,
    getParticles: () => particles,
    getTileRipples: () => tileRipples,
    getDroppedBones: () => droppedBones,
    getExpansionCutscene: () => progressionController.expansionCutscene,
    isAnyCutsceneActive: progressionController.isAnyCutsceneActive,
    skipActiveCutscene: progressionController.skipActiveCutscene,
    getDevicePwaInfo: () => ({
      isAppleTouchDevice: saveController.isAppleTouchDevice,
      isStandalonePwa: saveController.isStandalonePwa
    }),
    sfx,
    initAudio,
    getScreenPan,
    getGridSize: economyController.getGridSize,
    getCurrentWeather: economyController.getCurrentWeather,
    getEffectiveDigPower: economyController.getEffectiveDigPower,
    getActiveCupMult: economyController.getActiveCupMult,
    getActiveFreeSnapsMult: economyController.getActiveFreeSnapsMult,
    getCurrentPrestigeBonus: economyController.getCurrentPrestigeBonus,
    getPackHappinessInfo: economyController.getPackHappinessInfo,
    getDecorBonuses: economyController.getDecorBonuses,
    getPerkMultipliers: economyController.getPerkMultipliers,
    getPackTraitBonuses: economyController.getPackTraitBonuses,
    recordWeatherExperience: economyController.recordWeatherExperience,
    addPackHappiness: economyController.addPackHappiness,
    addFloatingText: (x, y, text, color, align, icon) =>
      uiController.addFloatingText(x, y, text, color, align, icon),
    invalidateCurrencyPillAnchors: () => uiController.invalidateCurrencyPillAnchors(),
    syncDrawerAfterResize: (isEditable) => uiController.syncDrawerAfterResize(isEditable),
    syncDrawerAfterSettle: () => uiController.syncDrawerAfterSettle(),
    dismissOnboardingHint: () => uiController.dismissOnboardingHint(),
    gatherPackAt: (gx, gy, clickX, clickY) => dogController.gatherPackAt(gx, gy, clickX, clickY),
    getSelectedDecorColor: (type) => parkController.getSelectedDecorColor(type),
    resolvePlacementAnchor: (type, gx, gy, ignoreIndex, rotation, color) =>
      parkController.resolvePlacementAnchor(type, gx, gy, ignoreIndex, rotation, color),
    getDecorFootprint: (type, gx, gy, rotation) =>
      parkController.getDecorFootprint(type, gx, gy, rotation),
    invalidateNavCache: () => nav.invalidateNavCache(),
    nudgeEntitiesOutsideObstacles: () => nav.nudgeEntitiesOutsideObstacles(),
    triggerParkSignBounce: () => parkController.triggerParkSignBounce(),
    cancelDecorPlacement: () => parkController.cancelDecorPlacement(),
    handleDecorMoveTapAt: (gx, gy) => parkController.handleDecorMoveTapAt(gx, gy),
    paintTileAtScreenPos: (clientX, clientY) => parkController.paintTileAtScreenPos(clientX, clientY),
    hasGrandDoghousePlaced: () => parkController.hasGrandDoghousePlaced(),
    openManorOfferingModal: progressionController.openManorOfferingModal,
    showParkArrivalBanner: (force) => saveController.showParkArrivalBanner(force),
    recordDailyProgress: progressionController.recordDailyProgress,
    refreshGoalBadges: () => hudAndGoals.refreshGoalBadges(),
    notifyOnboarding,
    syncOnboardingUI,
    updateUI: (forceFull) => uiController.updateUI(forceFull),
    saveGame: () => saveController.saveGame(),
    requestSave: () => saveController.requestSave(),
    getPopovers: () => ({
      parkScorePopoverEl: hudAndGoals.parkScorePopoverEl,
      moodPopoverEl: hudAndGoals.moodPopoverEl,
      weatherPopoverEl: hudAndGoals.weatherPopoverEl
    }),
    closeParkScorePopover: () => hudAndGoals.closeParkScorePopover(),
    closeMoodPopover: () => hudAndGoals.closeMoodPopover(),
    closeWeatherPopover: () => hudAndGoals.closeWeatherPopover(),
    isModalCurrentlyOpen: (modalId) => saveController.isModalCurrentlyOpen(modalId),
    claimPendingWeeklyScoreReward: () => hudAndGoals.claimPendingWeeklyScoreReward(),
    getCurrentIntroStep: () => introAndSettings.getCurrentIntroStep(),
    showIntroStep: (step) => introAndSettings.showIntroStep(step),
    commitIntroSelectionAndOpenGuide: (openGuide) =>
      introAndSettings.commitIntroSelectionAndOpenGuide(openGuide),
    closeHelpModal: () => introAndSettings.closeHelpModal(),
    getSimpleModals: () => ({
      resetConfirmModal: introAndSettings.resetConfirmModal,
      clearTilesConfirmModal,
      gameModal: uiController.gameModal
    }),
    closeRetireConfirmModal: () => rosterManager.closeRetireConfirmModal(),
    closeToBoxConfirmModal: () => rosterManager.closeToBoxConfirmModal(),
    closeTreasureInspector: () => treasuresAndPrestige.closeTreasureInspector(),
    closeRerollModal: () => rosterManager.closeRerollModal(),
    closePresetEditModal: () => rosterManager.closePresetEditModal(),
    closeDogManageModal: () => rosterManager.closeDogManageModal(),
    closePackAuraModal: () => treasuresAndPrestige.closePackAuraModal(),
    closeDecorReportModal: () => treasuresAndPrestige.closeDecorReportModal(),
    closePrestigeModal: () => treasuresAndPrestige.closePrestigeModal(),
    closeManorOfferingModal: progressionController.closeManorOfferingModal,
    closeOfflineModal: () => saveController.closeOfflineModal(),
    isParkPresetsOpen: () => parkController.isParkPresetsOpen(),
    closeParkPresets: () => parkController.closeParkPresets(),
    deselectMovingDecor: () => parkController.deselectMovingDecor(),
    stopDecorMoveMode: () => parkController.stopDecorMoveMode(),
    stopTilePaintMode: () => parkController.stopTilePaintMode(),
    closeMenu: () => uiController.closeMenu()
  });

  // 5. UI coordination controller (drawer, tabs, HUD updates, root background)
  const uiController = createGameUIController({
    canvas,
    getState: () => state,
    getFloatingTexts: () => floatingTexts,
    getViewportW: inputController.getViewportW,
    getViewportH: inputController.getViewportH,
    isAsymmetricPortraitSideInset: inputController.isAsymmetricPortraitSideInset,
    getIosTopEdgeCapEl: () => saveController.iosTopEdgeCapEl,
    getMasterMuted: () => audioController.getMasterMuted(),
    initAudio,
    resize: inputController.resize,
    getOnboardingUI: () => onboardingUI,
    notifyOnboarding,
    syncOnboardingUI,
    getTotalDogs: economyController.getTotalDogs,
    getMaxDogs: economyController.getMaxDogs,
    getEstimatedPackRates: economyController.getEstimatedPackRates,
    getEffectiveDigPower: economyController.getEffectiveDigPower,
    getDigMultiplier: economyController.getDigMultiplier,
    getCurrentWeather: economyController.getCurrentWeather,
    getEffectiveSpawnShinyOdds: economyController.getEffectiveSpawnShinyOdds,
    formatRerollShinyOddsLabel: economyController.formatRerollShinyOddsLabel,
    getDecorBonuses: economyController.getDecorBonuses,
    getPerkMultipliers: economyController.getPerkMultipliers,
    getPackTraitBonuses: economyController.getPackTraitBonuses,
    getPackHappinessInfo: economyController.getPackHappinessInfo,
    getPackHappinessCap: economyController.getPackHappinessCap,
    getCurrentPrestigeBonus: economyController.getCurrentPrestigeBonus,
    getCurrentBoneCap: economyController.getCurrentBoneCap,
    getTotalOfflineRate: economyController.getTotalOfflineRate,
    getMaxOfflineSeconds: economyController.getMaxOfflineSeconds,
    hasGrandDoghousePlaced: () => parkController.hasGrandDoghousePlaced(),
    ensureCurrentManorOfferings: progressionController.ensureCurrentManorOfferings,
    getLiveParkScoreBreakdown: progressionController.getLiveParkScoreBreakdown,
    isModalCurrentlyOpen: (modalId) => saveController.isModalCurrentlyOpen(modalId),
    cancelDecorPlacement: () => parkController.cancelDecorPlacement(),
    stopTilePaintMode: () => parkController.stopTilePaintMode(),
    stopDecorMoveMode: () => parkController.stopDecorMoveMode(),
    refreshTilePaintBar: () => parkController.refreshTilePaintBar(),
    syncDecorColorUI: () => parkController.syncDecorColorUI(),
    syncDecorShopThumb: (type) => parkController.syncDecorShopThumb(type),
    syncManorOfferingModalUI: progressionController.syncManorOfferingModalUI,
    renderPackAuraReportModal: () => treasuresAndPrestige.renderPackAuraReportModal(),
    renderDecorReportModal: () => treasuresAndPrestige.renderDecorReportModal(),
    refreshWeatherHUD: () => hudAndGoals.refreshWeatherHUD(),
    refreshMoodHUD: () => hudAndGoals.refreshMoodHUD(),
    refreshParkScoreHUD: () => hudAndGoals.refreshParkScoreHUD(),
    refreshOpenRerollModal: () => rosterManager.refreshOpenRerollModal(),
    refreshGoalBadges: () => hudAndGoals.refreshGoalBadges(),
    renderGoalsTab: (force) => hudAndGoals.renderGoalsTab(force),
    syncRosterSubtabCounts: () => rosterManager.syncRosterSubtabCounts(),
    renderRosterTab: () => rosterManager.renderRosterTab(),
    renderDogBoxTab: () => rosterManager.renderDogBoxTab(),
    hideRetireNotice: () => rosterManager.hideRetireNotice(),
    hideDogBoxNotice: () => rosterManager.hideDogBoxNotice(),
    syncSfxVolumeUI: () => introAndSettings.syncSfxVolumeUI(),
    syncAmbientVolumeUI: () => introAndSettings.syncAmbientVolumeUI(),
    syncTextScaleButtons: (scale) => introAndSettings.syncTextScaleButtons(scale),
    getAdoptShopRateContext: () => dogController.getAdoptShopRateContext(),
    formatAdoptOutputHtml: (breedDef, opts) => dogController.formatAdoptOutputHtml(breedDef, opts),
    renderTreasuresTab: () => treasuresAndPrestige.renderTreasuresTab(),
    renderPrestigeLegacyList: (container, milestones) =>
      treasuresAndPrestige.renderPrestigeLegacyList(container, milestones),
    refreshToyBoostBadges: () => dogController.refreshToyBoostBadges(),
    refreshTreatButtonTimers: () => dogController.refreshTreatButtonTimers(),
    refreshTreatButtonStates: () => dogController.refreshTreatButtonStates(),
    requestSave: () => saveController.requestSave()
  });

  // 6. Park building, decor, tiles, and park presets controller
  const parkController: ParkController = createParkController({
    canvas,
    getState: () => state,
    getDogs: () => dogs,
    getParticles: () => particles,
    getTileRipples: () => tileRipples,
    sfx,
    initAudio,
    getScreenPan,
    getGridSize: economyController.getGridSize,
    getScale: inputController.getScale,
    gridToScreen: inputController.gridToScreen,
    screenToGrid: inputController.screenToGrid,
    clampTileIndex: inputController.clampTileIndex,
    getCenteredTilePos: inputController.getCenteredTilePos,
    getCurrentWeather: economyController.getCurrentWeather,
    getCozyFloor: economyController.getCozyFloor,
    getPackHappinessCap: economyController.getPackHappinessCap,
    addPackHappiness: economyController.addPackHappiness,
    spendRegularBones: economyController.spendRegularBones,
    addFloatingText: uiController.addFloatingText,
    invalidateNavCache: () => nav.invalidateNavCache(),
    nudgeEntitiesOutsideObstacles: () => nav.nudgeEntitiesOutsideObstacles(),
    isInsideDoghouseObstacle: (gx, gy) => nav.isInsideDoghouseObstacle(gx, gy),
    isPointBlockedByObstacle: (gx, gy, pad) => nav.isPointBlockedByObstacle(gx, gy, pad),
    pushOutsideAllObstacles: (gx, gy, pad) => nav.pushOutsideAllObstacles(gx, gy, pad),
    isOuterEdgeTile: (gx, gy, gs) => nav.isOuterEdgeTile(gx, gy, gs),
    isNearAnyWaterTile: (gx, gy, margin) => nav.isNearAnyWaterTile(gx, gy, margin),
    canPaintWaterAt: (tx, ty) => nav.canPaintWaterAt(tx, ty),
    getWaterTileCount: () => nav.getWaterTileCount(),
    getMaxWaterTiles: () => nav.getMaxWaterTiles(),
    closeMenu: uiController.closeMenu,
    resetPhantomScroll: inputController.resetPhantomScroll,
    resize: inputController.resize,
    scheduleResize: inputController.scheduleResize,
    updateUI: uiController.updateUI,
    saveGame: () => saveController.saveGame(),
    refreshGoalBadges: () => hudAndGoals.refreshGoalBadges(),
    refreshParkScoreHUD: (nowMs, force) => hudAndGoals.refreshParkScoreHUD(nowMs, force),
    notifyOnboarding,
    syncOnboardingUI
  });
  parkController.rebuildTileDetails();

  // 7. Dog lifecycle, adopt shop, treats/toys, and whistle controller
  const dogController: DogController = createDogController({
    getState: () => state,
    getDogs: () => dogs,
    getWorldTreats: () => worldTreats,
    getParticles: () => particles,
    createDogEntity: (gx, gy, rosterId, breed, isShiny, shinyColor) =>
      new Dog(gx, gy, rosterId, breed, isShiny, shinyColor),
    getViewport: inputController.getViewport,
    sfx,
    initAudio,
    getGridSize: economyController.getGridSize,
    getScale: inputController.getScale,
    gridToScreen: inputController.gridToScreen,
    screenToGrid: inputController.screenToGrid,
    invalidateNavCache: () => nav.invalidateNavCache(),
    pushOutsideAllObstacles: (gx, gy, pad) => nav.pushOutsideAllObstacles(gx, gy, pad),
    isPointBlockedByObstacle: (gx, gy, pad) => nav.isPointBlockedByObstacle(gx, gy, pad),
    getOpenWaterTiles: () => nav.getOpenWaterTiles(),
    getEatTreatDyPx: () => nav.EAT_TREAT_DY_PX,
    getBreedTreatReachPx: (breed) => nav.getBreedTreatReachPx(breed),
    getCurrentWeather: economyController.getCurrentWeather,
    getPackHappinessCap: economyController.getPackHappinessCap,
    getPackHappinessInfo: economyController.getPackHappinessInfo,
    addPackHappiness: economyController.addPackHappiness,
    getPackTraitBonuses: economyController.getPackTraitBonuses,
    getPerkMultipliers: economyController.getPerkMultipliers,
    getDecorBonuses: economyController.getDecorBonuses,
    getDigMultiplier: economyController.getDigMultiplier,
    getEffectiveDigPower: economyController.getEffectiveDigPower,
    getEffectiveSpeedMultiplier: economyController.getEffectiveSpeedMultiplier,
    getTotalOfflineRate: economyController.getTotalOfflineRate,
    getCurrentPrestigeBonus: economyController.getCurrentPrestigeBonus,
    getEffectiveBreedStats: economyController.getEffectiveBreedStats,
    formatBreedTraitHtml: economyController.formatBreedTraitHtml,
    getTotalDogs: economyController.getTotalDogs,
    spendRegularBones: economyController.spendRegularBones,
    getEffectiveSpawnShinyOdds: economyController.getEffectiveSpawnShinyOdds,
    createRosterEntry: economyController.createRosterEntry,
    recordOwnedBreed: economyController.recordOwnedBreed,
    syncBreedCountsFromRoster: economyController.syncBreedCountsFromRoster,
    spawnEntryOnCanvas: (entry) => rosterManager.spawnEntryOnCanvas(entry),
    showDogBoxNotice: (msg) => rosterManager.showDogBoxNotice(msg),
    renderRosterTab: () => rosterManager.renderRosterTab(),
    renderDogBoxTab: () => rosterManager.renderDogBoxTab(),
    getFreeTreatCooldownMs: economyController.getFreeTreatCooldownMs,
    getTreatMaxDuration: economyController.getTreatMaxDuration,
    isTreatAtMaxDuration: economyController.isTreatAtMaxDuration,
    getUntreatedPackBonesPerMin: economyController.getUntreatedPackBonesPerMin,
    getTreatCost: economyController.getTreatCost,
    getFreshToyCost: economyController.getFreshToyCost,
    isFreshBallActive: economyController.isFreshBallActive,
    isFreshDuckActive: economyController.isFreshDuckActive,
    isFreshFrisbeeActive: economyController.isFreshFrisbeeActive,
    recordTreatServedMetrics: economyController.recordTreatServedMetrics,
    recordDailyProgress: progressionController.recordDailyProgress,
    recordWeeklyParkCare: progressionController.recordWeeklyParkCare,
    refreshGoalBadges: () => hudAndGoals.refreshGoalBadges(),
    addFloatingText: uiController.addFloatingText,
    dismissOnboardingHint: uiController.dismissOnboardingHint,
    notifyOnboarding,
    syncOnboardingUI,
    updateUI: uiController.updateUI,
    saveGame: () => saveController.saveGame(),
    requestSave: () => saveController.requestSave()
  });

  // 8. Persistence, offline progression, and reset controller
  const saveController = createSaveController({
    canvas,
    getState: () => state,
    setState: (next) => {
      state = next;
    },
    getNav: () => nav,
    getDogs: () => dogs,
    getTransientArrays: () => ({
      droppedBones,
      worldTreats,
      particles,
      barkPopups,
      floatingTexts,
      tileRipples
    }),
    getViewport: inputController.getViewport,
    getCamera: () => ({
      angle: inputController.getCameraAngle(),
      zoom: inputController.getUserZoom()
    }),
    setCamera: (angle, zoom, velocity) =>
      inputController.setCameraState({
        cameraAngle: angle,
        userZoom: zoom,
        cameraVelocity: velocity
      }),
    onResetFrameClock: () => {
      gameLoopController?.syncLastTime(performance.now());
    },
    onResetParkBarkCooldown: () => {
      gameLoopController?.resetParkBarkCooldown();
    },
    audioEngine,
    sfx,
    initAudio,
    updateAmbientBed,
    economy: economyController,
    progression: progressionController,
    createDog: (gx, gy, rosterId, breed, isShiny, shinyColor) =>
      new Dog(gx, gy, rosterId, breed, isShiny, shinyColor),
    getDecorFootprint: parkController.getDecorFootprint,
    getOccupiedTileMap: parkController.getOccupiedTileMap,
    getWaterBowlPos: parkController.getWaterBowlPos,
    rebuildTileDetails: parkController.rebuildTileDetails,
    rebuildCanvasDogsFromRoster: dogController.rebuildCanvasDogsFromRoster,
    cancelDecorPlacement: parkController.cancelDecorPlacement,
    stopDecorMoveMode: parkController.stopDecorMoveMode,
    stopTilePaintMode: parkController.stopTilePaintMode,
    closeParkPresets: parkController.closeParkPresets,
    resetParkPresetsUndo: parkController.resetParkPresetsUndo,
    applyTextScale: (raw) => introAndSettings.applyTextScale(raw),
    getActiveParkName: () => introAndSettings.getActiveParkName(),
    isSplashOverlayOpaque: uiController.isSplashOverlayOpaque,
    resetPhantomScroll: inputController.resetPhantomScroll,
    resize: inputController.resize,
    scheduleViewportSettle: inputController.scheduleViewportSettle,
    syncRootBackgroundColor: uiController.syncRootBackgroundColor,
    updateUI: uiController.updateUI,
    refreshGoalBadges: () => hudAndGoals.refreshGoalBadges(),
    refreshParkScoreHUD: (nowMs, animatePop) => hudAndGoals.refreshParkScoreHUD(nowMs, animatePop),
    maybeShowWeeklyScoreModal: () => hudAndGoals.maybeShowWeeklyScoreModal(),
    openIntroModal: () => introAndSettings.openIntroModal(),
    closeMenu: uiController.closeMenu,
    closeParkScorePopover: () => hudAndGoals.closeParkScorePopover(),
    clearPendingDialogs: () => rosterManager.clearPendingDialogs(),
    closeDogManageModal: () => rosterManager.closeDogManageModal(),
    closePresetEditModal: () => rosterManager.closePresetEditModal(),
    hideRetireNotice: () => rosterManager.hideRetireNotice(),
    stopDraftTreasureAnimations: () => treasuresAndPrestige.stopDraftTreasureAnimations(),
    closeTreasureInspector: () => treasuresAndPrestige.closeTreasureInspector(),
    renderDogsShop: dogController.renderDogsShop,
    renderRosterTab: () => rosterManager.renderRosterTab(),
    renderTreasuresTab: () => treasuresAndPrestige.renderTreasuresTab(),
    renderGoalsTab: (force) => hudAndGoals.renderGoalsTab(force),
    getModals: () => ({
      introModal: introAndSettings.introModal,
      helpModal: introAndSettings.helpModal,
      resetConfirmModal: introAndSettings.resetConfirmModal
    })
  });

  // 9. Feature UI sub-controllers (roster/presets, intro/settings, treasures/prestige, HUD/goals)
  const rosterManager = createRosterManagerUI({
    getState: () => state,
    getDogs: () => dogs,
    getNav: () => nav,
    createDog: (gx, gy, rosterId, breed, isShiny, shinyColor) =>
      new Dog(gx, gy, rosterId, breed, isShiny, shinyColor),
    sfx,
    initAudio,
    bindReliableCloseButton: uiController.bindReliableCloseButton,
    getGridSize: economyController.getGridSize,
    getMaxDogs: economyController.getMaxDogs,
    getTotalDogs: economyController.getTotalDogs,
    getCurrentWeather: economyController.getCurrentWeather,
    hasGrandDoghousePlaced: parkController.hasGrandDoghousePlaced,
    getDogLevelBonusMult,
    getXpNeededForLevel,
    getDogRerollCount,
    getRerollCost: economyController.getRerollCost,
    getEffectiveRerollShinyOdds: economyController.getEffectiveRerollShinyOdds,
    formatRerollShinyOddsLabel: economyController.formatRerollShinyOddsLabel,
    getRollRating,
    rollDogBonusStats,
    isMaxRollGrade,
    formatRollGradeText,
    formatRollGradeHtml,
    formatBreedTraitHtml: economyController.formatBreedTraitHtml,
    formatOwnedPupOutputHtml: (entry) => dogController.formatOwnedPupOutputHtml(entry),
    getEffectiveBreedStats: economyController.getEffectiveBreedStats,
    awardRetirementBones: economyController.awardRetirementBones,
    syncBreedCountsFromRoster: economyController.syncBreedCountsFromRoster,
    rebuildCanvasDogsFromRoster: dogController.rebuildCanvasDogsFromRoster,
    resetPhantomScroll: inputController.resetPhantomScroll,
    resize: inputController.resize,
    scheduleResize: inputController.scheduleResize,
    saveGame: saveController.saveGame,
    requestSave: saveController.requestSave,
    updateUI: uiController.updateUI,
    onOnboardingEvent: notifyOnboarding
  });

  uiController.bindUI();
  parkController.bindUI();
  progressionController.bindUI();

  const introAndSettings = createIntroAndSettingsUI({
    getState: () => state,
    getMasterMuted: () => audioController.getMasterMuted(),
    setMasterMuted: (muted: boolean) => {
      audioController.setMasterMuted(muted);
    },
    audioEngine,
    sfx,
    initAudio,
    bindReliableCloseButton: uiController.bindReliableCloseButton,
    buildShuffledNamePool,
    rollStarterShiny,
    createRosterEntry: economyController.createRosterEntry,
    syncBreedCountsFromRoster: economyController.syncBreedCountsFromRoster,
    rebuildCanvasDogsFromRoster: dogController.rebuildCanvasDogsFromRoster,
    updateUI: () => uiController.updateUI(),
    renderRosterTab: () => rosterManager.renderRosterTab(),
    refreshGoalBadges: () => hudAndGoals.refreshGoalBadges(),
    saveGame: saveController.saveGame,
    saveGameAt: saveController.saveGameAt,
    resetPhantomScroll: inputController.resetPhantomScroll,
    scheduleResize: inputController.scheduleResize,
    resize: inputController.resize,
    showParkArrivalBanner: saveController.showParkArrivalBanner,
    scheduleParkArrivalBanner: saveController.scheduleParkArrivalBanner,
    flushPendingArrivalBanner: saveController.flushPendingArrivalBanner,
    markPendingArrivalBanner: saveController.markPendingArrivalBanner,
    syncOnboardingUI,
    getOnboardingUI: () => onboardingUI
  });

  const treasuresAndPrestige = createTreasuresAndPrestigeUI({
    getState: () => state,
    getViewport: inputController.getViewport,
    particles,
    sfx,
    baseDigPower: BASE_DIG_POWER,
    baseSpeedMultiplier: BASE_SPEED_MULTIPLIER,
    baseIdleMultiplier: BASE_IDLE_MULTIPLIER,
    baseMagicChance: BASE_MAGIC_CHANCE,
    buildDefaultCostsMap: economyController.buildDefaultCostsMap,
    applyPrestigedState: (nextState, now) => {
      rosterManager.clearPendingDialogs();
      saveController.resetSessionTracking(now, false);
      inputController.setCameraState({ cameraAngle: 0, cameraVelocity: 0, userZoom: 1 });
      state = nextState;
      parkController.rebuildTileDetails();
      economyController.syncBreedCountsFromRoster();
      dogController.rebuildCanvasDogsFromRoster();
      inputController.resize(true);
      droppedBones.length = 0;
      worldTreats.length = 0;
      particles.length = 0;
      barkPopups.length = 0;
      floatingTexts.length = 0;
      tileRipples.length = 0;
    },
    startParkPrestigeCutscene: progressionController.startParkPrestigeCutscene,
    initAudio,
    bindReliableCloseButton: uiController.bindReliableCloseButton,
    formatCompactBoneCap,
    formatTraitPct,
    getCurrentBoneCap: economyController.getCurrentBoneCap,
    getCurrentPrestigeBonus: economyController.getCurrentPrestigeBonus,
    getCurrentWeather: economyController.getCurrentWeather,
    getActiveTreatTypeCount: () => hudAndGoals.getActiveTreatTypeCount(),
    getPackHappinessCap: economyController.getPackHappinessCap,
    getPackHappinessInfo: economyController.getPackHappinessInfo,
    getDecorReportData: () =>
      buildDecorReport({
        placedDecorations: state.placedDecorations || [],
        ownedDecor: state.ownedDecor || {},
        customTiles: state.tileMap || {},
        decorConfig: DECOR_CONFIG,
        parkExpanded: Boolean(state.parkExpanded),
        weatherId: economyController.getCurrentWeather().id,
        happinessBaseCap: HAPPINESS_BASE_CAP,
        ecstaticDecorReq: HAPPINESS_ECSTATIC_DECOR_REQ,
        campfireAwayDecayReduction: CAMPFIRE_AWAY_DECAY_REDUCTION,
        campfireSnowBoneBonus: CAMPFIRE_SNOW_BONE_BONUS,
        campfireSnowXpBonus: CAMPFIRE_SNOW_XP_BONUS,
        windmillWindyTreasureBonus: WINDMILL_WINDY_TREASURE_BONUS,
        windmillWindyBoneBonus: WINDMILL_WINDY_BONE_BONUS,
        slideSunnyXpBonus: SLIDE_SUNNY_XP_BONUS,
        slideSunnyPaceBonus: SLIDE_SUNNY_PACE_BONUS,
        fountainSunnyBoneBonus: FOUNTAIN_SUNNY_BONE_BONUS,
        fountainSunnyTreasureBonus: FOUNTAIN_SUNNY_TREASURE_BONUS,
        lampTwilightRainMagicBonus: LAMP_TWILIGHT_RAIN_MAGIC_BONUS,
        lampTwilightRainBoneBonus: LAMP_TWILIGHT_RAIN_BONE_BONUS,
        gazeboTwilightRainBoneBonus: GAZEBO_TWILIGHT_RAIN_BONE_BONUS,
        gazeboTwilightRainXpBonus: GAZEBO_TWILIGHT_RAIN_XP_BONUS
      }),
    getTotalOfflineRate: economyController.getTotalOfflineRate,
    getPerkMultipliers: economyController.getPerkMultipliers,
    getWaterBowlPos: parkController.getWaterBowlPos,
    gridToScreen: inputController.gridToScreen,
    getScale: inputController.getScale,
    isModalCurrentlyOpen: saveController.isModalCurrentlyOpen,
    createInitialDogCounts,
    createRosterEntry: economyController.createRosterEntry,
    rollStarterShiny,
    buildShuffledNamePool,
    addMagicBones: economyController.addMagicBones,
    addFloatingText: uiController.addFloatingText,
    cancelDecorPlacement: parkController.cancelDecorPlacement,
    stopTilePaintMode: parkController.stopTilePaintMode,
    stopDecorMoveMode: parkController.stopDecorMoveMode,
    closeManorOfferingModal: progressionController.closeManorOfferingModal,
    closeDogManageModal: rosterManager.closeDogManageModal,
    closeMenu: uiController.closeMenu,
    renderRosterTab: rosterManager.renderRosterTab,
    flushQueuedAwayProgressIfReady: saveController.flushQueuedAwayProgressIfReady,
    updateUI: uiController.updateUI,
    saveGame: saveController.saveGame,
    saveGameAt: saveController.saveGameAt,
    onOnboardingEvent: notifyOnboarding
  });

  saveController.bindUI();
  inputController.bindEvents();

  // 10. Simulation subsystems (navigation, dog entity class, toy physics)
  const nav = createParkNavigation({
    getState: () => state,
    getDogs: () => dogs,
    getGridSize: economyController.getGridSize,
    getScale: inputController.getScale,
    getSnowGroundCover: () => renderingController?.getSnowGroundCover() ?? 0,
    getWaterBowlPos: parkController.getWaterBowlPos,
    hasGrandDoghousePlaced: parkController.hasGrandDoghousePlaced,
    getOccupiedTileMap: parkController.getOccupiedTileMap,
    isDecorType: (key: string) => key in DECOR_CONFIG,
    gridToScreen: inputController.gridToScreen,
    screenToGrid: inputController.screenToGrid,
    worldTreats,
    tennisBall,
    frisbee,
    duck
  });

  const Dog = createDogClass({
    ctx,
    nav,
    sfx,
    particles,
    barkPopups,
    droppedBones,
    worldTreats,
    getState: () => state,
    getDogs: () => dogs,
    getScale: inputController.getScale,
    getGridSize: economyController.getGridSize,
    gridToScreen: inputController.gridToScreen,
    getCenteredTilePos: inputController.getCenteredTilePos,
    getGridVectorScreenX: inputController.getGridVectorScreenX,
    getGridVectorScreenY: inputController.getGridVectorScreenY,
    getScreenPan,
    addFloatingText: uiController.addFloatingText,
    awardPlayMood: economyController.awardPlayMood,
    addPackHappiness: economyController.addPackHappiness,
    getDogPetHappinessCooldownMs: economyController.getDogPetHappinessCooldownMs,
    getEffectiveBreedStats: economyController.getEffectiveBreedStats,
    getActiveXpBoostMult: economyController.getActiveXpBoostMult,
    getActiveTreatTypeCount: () => hudAndGoals.getActiveTreatTypeCount(),
    getActiveBaconPaceMult: economyController.getActiveBaconPaceMult,
    getActiveCupMult: economyController.getActiveCupMult,
    grantDogXp: economyController.grantDogXp,
    getPackTraitBonuses: economyController.getPackTraitBonuses,
    getPerkMultipliers: economyController.getPerkMultipliers,
    getCurrentWeather: economyController.getCurrentWeather,
    getPackHappinessInfo: economyController.getPackHappinessInfo,
    getDecorBonuses: economyController.getDecorBonuses,
    getTreasurePityMultiplier,
    getDigMultiplier: economyController.getDigMultiplier,
    getDogLevelBonusMult,
    getEffectiveDigPower: economyController.getEffectiveDigPower,
    getCurrentPrestigeBonus: economyController.getCurrentPrestigeBonus,
    recordDailyProgress: progressionController.recordDailyProgress,
    recordWeeklyParkCare: progressionController.recordWeeklyParkCare,
    triggerPerkDraft: treasuresAndPrestige.triggerPerkDraft,
    refreshGoalBadges: () => hudAndGoals.refreshGoalBadges(),
    requestSave: saveController.requestSave,
    onOnboardingEvent: notifyOnboarding,
    updateUI: uiController.updateUI
  });

  const toyPhysics = createToyPhysicsController({
    nav,
    sfx,
    tennisBall,
    frisbee,
    duck,
    particles,
    getState: () => state,
    getDogs: () => dogs,
    getGridSize: economyController.getGridSize,
    getScale: inputController.getScale,
    gridToScreen: inputController.gridToScreen,
    screenToGrid: inputController.screenToGrid,
    getGridVectorScreenX: inputController.getGridVectorScreenX,
    getScreenPan,
    getGridPan,
    awardPlayMood: economyController.awardPlayMood,
    getEffectiveBreedStats: economyController.getEffectiveBreedStats,
    getActiveXpBoostMult: economyController.getActiveXpBoostMult,
    grantDogXp: economyController.grantDogXp,
    addFloatingText: uiController.addFloatingText,
    requestSave: saveController.requestSave,
    updateUI: uiController.updateUI
  });

  // 11. Rendering controller
  renderingController = createGameRenderingController({
    canvas,
    ctx,
    getState: () => state,
    getDogs: () => dogs,
    getTileDetails: () => parkController.getTileDetails(),
    getTileRipples: () => tileRipples,
    getWorldTreats: () => worldTreats,
    getBarkPopups: () => barkPopups,
    getDroppedBones: () => droppedBones,
    getParticles: () => particles,
    getFloatingTexts: () => floatingTexts,
    tennisBall,
    frisbee,
    duck,
    expansionCutscene: progressionController.expansionCutscene,
    prestigeCutscene: progressionController.prestigeCutscene,
    getInitialWeatherId: () => economyController.getCurrentWeather().id,
    getViewport: inputController.getViewportSnapshot,
    setEditOriginState: inputController.setEditOriginState,
    getScale: inputController.getScale,
    getGridSize: economyController.getGridSize,
    getTileW: inputController.getTileW,
    getTileH: inputController.getTileH,
    gridToScreen: inputController.gridToScreen,
    getCenteredTilePos: inputController.getCenteredTilePos,
    getTileStyle: parkController.getTileStyle,
    getWaterBowlPos: parkController.getWaterBowlPos,
    getActiveParkName: introAndSettings.getActiveParkName,
    getParkSignBounce: parkController.getParkSignBounce,
    stepParkSignBounce: parkController.stepParkSignBounce,
    hasDiamondBowl: parkController.hasDiamondBowl,
    isFreshBallActive: economyController.isFreshBallActive,
    isFreshFrisbeeActive: economyController.isFreshFrisbeeActive,
    isFreshDuckActive: economyController.isFreshDuckActive,
    isLiquidWaterTile: nav.isLiquidWaterTile,
    isWaterFrozen: nav.isWaterFrozen,
    isOuterEdgeTile: nav.isOuterEdgeTile,
    getWaterTileCount: nav.getWaterTileCount,
    getMaxWaterTiles: nav.getMaxWaterTiles,
    getWaterBlockingItemLabel: nav.getWaterBlockingItemLabel,
    getOccupiedTileMap: parkController.getOccupiedTileMap,
    getSelectedDecorColor: parkController.getSelectedDecorColor,
    isStarterDoghouseSelected: parkController.isStarterDoghouseSelected,
    hasGrandDoghousePlaced: parkController.hasGrandDoghousePlaced,
    getStarterDoghouseTile: parkController.getStarterDoghouseTile,
    getPlacedManor: parkController.getPlacedManor,
    getDecorFootprint: parkController.getDecorFootprint,
    getHoldIndicator: inputController.getHoldIndicator,
    getCurrencyPillAnchor: uiController.getCurrencyPillAnchor,
    getScreenPan,
    playThunderRumble,
    playCollectSfx: (pan) => sfx.collect(pan),
    playMagicCollectSfx: (pan) => sfx.magicCollect(pan),
    addRegularBones: economyController.addRegularBones,
    addMagicBones: economyController.addMagicBones,
    addFloatingText: uiController.addFloatingText,
    updateCurrencyHudFast: uiController.updateCurrencyHudFast,
    scheduleDeferredUIUpdate: uiController.scheduleDeferredUIUpdate,
    requestSave: saveController.requestSave,
    updateWorldTreats: dogController.updateWorldTreats,
    onSkyColorUpdated: uiController.onSkyColorUpdated
  });

  dogController.bindUI();

  // 12. HUD popovers & daily goals UI controller
  const hudAndGoals = createHudAndGoalsUI({
    getState: () => state,
    getDogs: () => dogs,
    getViewport: inputController.getViewport,
    hasActiveOfflineModal: saveController.hasActiveOfflineModal,
    isEditingSettingsParkName: introAndSettings.isEditingSettingsParkName,
    sfx,
    tabBtns: uiController.tabBtns,
    helpModal: introAndSettings.helpModal,
    introModal: introAndSettings.introModal,
    settingsParkNameInput: introAndSettings.settingsParkNameInput,
    initAudio,
    ensureCurrentDailyGoals: progressionController.ensureCurrentDailyGoals,
    getCurrentBoneCap: economyController.getCurrentBoneCap,
    getCurrentPrestigeBonus: economyController.getCurrentPrestigeBonus,
    getCurrentWeather: economyController.getCurrentWeather,
    getNextWeatherInfo: economyController.getNextWeatherInfo,
    getDecorBonuses: economyController.getDecorBonuses,
    getDecorFloorBonus: economyController.getDecorFloorBonus,
    getToyFloorBreakdown: economyController.getToyFloorBreakdown,
    getEffectiveHappinessFloor: economyController.getEffectiveHappinessFloor,
    getPackHappinessCap: economyController.getPackHappinessCap,
    getPackHappinessInfo: economyController.getPackHappinessInfo,
    getLiveTreatAppetiteInfo: economyController.getLiveTreatAppetiteInfo,
    getLiveParkScoreBreakdown: progressionController.getLiveParkScoreBreakdown,
    getDogPetHappinessCooldownMs: economyController.getDogPetHappinessCooldownMs,
    getFreeTreatCooldownMs: economyController.getFreeTreatCooldownMs,
    getActiveParkName: introAndSettings.getActiveParkName,
    getCurrencyPillAnchor: uiController.getCurrencyPillAnchor,
    hasDiamondBowl: parkController.hasDiamondBowl,
    isEcstaticUnlocked: economyController.isEcstaticUnlocked,
    isMaxRollGrade,
    isModalCurrentlyOpen: saveController.isModalCurrentlyOpen,
    formatCleanDecimal,
    formatPetCooldownShort,
    formatTimeSinceTreatShort,
    addMagicBones: economyController.addMagicBones,
    addFloatingText: uiController.addFloatingText,
    openMenu: uiController.openMenu,
    renderRosterTab: rosterManager.renderRosterTab,
    flushPendingArrivalBanner: saveController.flushPendingArrivalBanner,
    syncRootBackgroundColor: uiController.syncRootBackgroundColor,
    saveGame: saveController.saveGame,
    updateUI: uiController.updateUI,
    onOnboardingEvent: notifyOnboarding
  });

  // 13. Service worker lifecycle (dev cleanup / production PWA registration)
  if (import.meta.env.DEV) {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => {
          reg.unregister().catch(() => {});
        });
      }).catch(() => {});
    }
    if ('caches' in window) {
      caches.keys().then((keys) => {
        keys.forEach((key) => {
          caches.delete(key).catch(() => {});
        });
      }).catch(() => {});
    }
  } else if (!inputController.isNativeCapacitor && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.error('Service worker registration failed:', err);
      });
    });
  }

  // 14. Onboarding coach controller
  const getOnboardingMilestoneContext = (): OnboardingMilestoneContext => ({
    hasSeenIntro: Boolean(state.hasSeenIntro),
    activeRosterCount: state.roster.length,
    maxActiveDogs: economyController.getMaxDogs(),
    dogBoxCount: state.dogBox.length,
    placedDecorCount: countPurchasedPlacedDecor(state.placedDecorations),
    packHappiness: Math.round(economyController.getPackHappinessInfo().value),
    currentWeatherId: economyController.getCurrentWeather().id,
    weathersSeenCount: Array.isArray(state.weathersSeen) ? state.weathersSeen.length : 0,
    activeWeatherChangedLive: sawLiveWeatherTransition,
    hasManor: parkController.hasGrandDoghousePlaced() || (state.decorInventory.doghouseManor || 0) > 0,
    parkExpanded: Boolean(state.parkExpanded),
    lifetimeBones: Math.max(0, Number(state.lifetimeBones) || 0),
    prestigeLevel: Math.max(0, Math.floor(Number(state.prestigeLevel) || 0))
  });

  onboardingUI = createOnboardingUI({
    getOnboardingState: () => state.onboarding,
    getMilestoneContext: getOnboardingMilestoneContext,
    isAnyCutsceneActive: progressionController.isAnyCutsceneActive,
    isMenuOpen: () => Boolean(uiController.gameModal && uiController.gameModal.style.display === 'flex'),
    getActiveMenuTabId: () => {
      const activeTab = document.querySelector<HTMLElement>('.tab-content.active');
      return activeTab ? activeTab.id : null;
    },
    hasBlockingModalOpen: () =>
      BLOCKING_ONBOARDING_MODALS.some(id => saveController.isModalCurrentlyOpen(id)) ||
      state.isPlacingDecor ||
      state.isPaintingTiles,
    isMovingDecor: () => state.isMovingDecor,
    isDecorPickedForMove: () =>
      state.movingDecorIndex !== null || parkController.isStarterDoghouseSelected(),
    getParkSignScreenRect: () => {
      const sign = state.placedDecorations.find(d => d.type === 'parkSign');
      if (!sign) return null;
      const p = inputController.getCenteredTilePos(sign.gx, sign.gy);
      const s = inputController.getScale();
      const canvasRect = canvas.getBoundingClientRect();
      return {
        left: canvasRect.left + p.x - 20 * s,
        top: canvasRect.top + p.y - 36 * s,
        width: 40 * s,
        height: 46 * s
      };
    },
    stopDecorMoveMode: parkController.stopDecorMoveMode,
    isFreeTreatOnCooldown: () => economyController.getFreeTreatCooldownMs() > 0,
    closeHelpModal: introAndSettings.closeHelpModal,
    closeMenu: uiController.closeMenu,
    initAudio,
    sfx,
    requestSave: saveController.requestSave,
    onCoreCompleted: () => {
      state.hasSeenHint = true;
    }
  });

  // 15. Load saved state and kick off main simulation/render loop
  saveController.loadGame();
  if (!state.hasSeenIntro) {
    introAndSettings.openIntroModal();
  }
  syncOnboardingUI(true);

  const loopUiEls = uiController.getLoopUiElements();
  gameLoopController = createGameLoopController({
    canvas,
    getState: () => state,
    getDogs: () => dogs,
    audioController,
    renderingController,
    camera: {
      getCameraAngle: inputController.getCameraAngle,
      setCameraAngle: inputController.setCameraAngle,
      getCameraVelocity: inputController.getCameraVelocity,
      setCameraVelocity: inputController.setCameraVelocity,
      setUserZoom: inputController.setUserZoom,
      setCutsceneShake: inputController.setCutsceneShake,
      isRotating: inputController.isRotating,
      getActivePointerCount: inputController.getActivePointerCount,
      getViewportSize: () => ({
        viewportW: inputController.getViewportW(),
        viewportH: inputController.getViewportH()
      }),
      resize: inputController.resize
    },
    expansionCutscene: progressionController.expansionCutscene,
    expansionCutsceneCallbacks: progressionController.expansionCutsceneCallbacks,
    prestigeCutscene: progressionController.prestigeCutscene,
    prestigeCutsceneCallbacks: progressionController.prestigeCutsceneCallbacks,
    stepToys: (dt) => toyPhysics.stepToys(dt),
    ensureCurrentDailyGoals: progressionController.ensureCurrentDailyGoals,
    recordCheckInIfEligible: progressionController.recordCheckInIfEligible,
    refreshDailyResetTimer: hudAndGoals.refreshDailyResetTimer,
    refreshGoalBadges: hudAndGoals.refreshGoalBadges,
    renderGoalsTab: hudAndGoals.renderGoalsTab,
    refreshTreatButtonTimers: dogController.refreshTreatButtonTimers,
    refreshToyBoostBadges: dogController.refreshToyBoostBadges,
    getFreeTreatCooldownMs: economyController.getFreeTreatCooldownMs,
    getWhistleCooldownMs: dogController.getWhistleCooldownMs,
    refreshWhistleButton: dogController.refreshWhistleButton,
    getPackHappinessInfo: economyController.getPackHappinessInfo,
    getActiveTreatTypeCount: hudAndGoals.getActiveTreatTypeCount,
    getPackHappinessCap: economyController.getPackHappinessCap,
    getLiveTreatAppetiteInfo: economyController.getLiveTreatAppetiteInfo,
    getCozyFloor: economyController.getCozyFloor,
    getEffectiveHappinessFloor: economyController.getEffectiveHappinessFloor,
    getEcstaticDecorDecayMult: economyController.getEcstaticDecorDecayMult,
    getPackTraitBonuses: economyController.getPackTraitBonuses,
    addPackHappiness: economyController.addPackHappiness,
    applyParkScoreHappinessSegment: progressionController.applyParkScoreHappinessSegment,
    syncTodayCheckInToWeeklyParkScore: progressionController.syncTodayCheckInToWeeklyParkScore,
    syncDailyGoalsToWeeklyParkScore: progressionController.syncDailyGoalsToWeeklyParkScore,
    refreshParkScoreHUD: hudAndGoals.refreshParkScoreHUD,
    getLastParkScoreLiveHudAt: hudAndGoals.getLastParkScoreLiveHudAt,
    maybeShowWeeklyScoreModal: hudAndGoals.maybeShowWeeklyScoreModal,
    refreshMoodHUD: hudAndGoals.refreshMoodHUD,
    getHourBucket: economyController.getHourBucket,
    getCurrentWeather: economyController.getCurrentWeather,
    getCurrentWeatherHour: economyController.getCurrentWeatherHour,
    setCurrentWeatherHour: economyController.setCurrentWeatherHour,
    getLastFullMoonActive: economyController.getLastFullMoonActive,
    setLastFullMoonActive: economyController.setLastFullMoonActive,
    markLiveWeatherTransitionSeen: () => {
      sawLiveWeatherTransition = true;
    },
    recordWeatherExperience: economyController.recordWeatherExperience,
    addFloatingText: uiController.addFloatingText,
    renderDogsShop: dogController.renderDogsShop,
    renderRosterTab: rosterManager.renderRosterTab,
    renderDogBoxTab: rosterManager.renderDogBoxTab,
    hasActiveDogManageModal: rosterManager.hasActiveDogManageModal,
    isModalCurrentlyOpen: saveController.isModalCurrentlyOpen,
    renderDogManageModal: rosterManager.renderDogManageModal,
    refreshWeatherHUD: hudAndGoals.refreshWeatherHUD,
    updateUI: uiController.updateUI,
    syncOnboardingUI,
    requestSave: saveController.requestSave,
    saveGameAt: saveController.saveGameAt,
    isDirtyUiPending: uiController.isDirtyUiPending,
    getLastCoalescedUiFlushAt: uiController.getLastCoalescedUiFlushAt,
    refreshRosterTabLiveStats: rosterManager.refreshRosterTabLiveStats,
    containerHasActivePointer: hudAndGoals.containerHasActivePointer,
    getUiElements: () => ({
      gameModal: loopUiEls.gameModal,
      cachedActiveTimeEl: loopUiEls.cachedActiveTimeEl,
      cachedGoalsTabEl: loopUiEls.cachedGoalsTabEl,
      cachedRosterTabEl: loopUiEls.cachedRosterTabEl,
      moodPopoverEl: hudAndGoals.moodPopoverEl,
      weatherPopoverEl: hudAndGoals.weatherPopoverEl
    }),
    onFirstFrameRendered: options.onFirstFrameRendered
  });

  if (economyController.recordWeatherExperience(economyController.getCurrentWeather().id, Date.now())) {
    saveController.saveGame();
  }
  uiController.syncRootBackgroundColor();
  uiController.updateUI(true);
  syncOnboardingUI(true);
  gameLoopController.start();

  return {
    syncRootBackground: uiController.syncRootBackgroundColor
  };
}
