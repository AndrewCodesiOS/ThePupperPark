import { createSaveManager } from '../persistence/saveManager';
import { DogEntity } from '../sim/dogEntity';
import { createParkNavigation } from '../sim/parkNavigation';
import { BarkPopupItem, DroppedBoneItem, ParticleItem } from '../sim/simTypes';
import {
  DecorRotation,
  DecorType,
  GameState,
  RosterEntry,
  WeatherConfig,
  WorldTreat
} from '../state/gameState';
import { normalizeTextScale } from '../ui/introAndSettingsUI';
import { WeatherId } from '../weather';
import { EconomyController } from './EconomyController';
import { FloatingTextItem, TileRippleItem } from './GameRendering';
import { createResetGameState } from './GameState';
import { ProgressionController } from './ProgressionController';
import { GameAudioController } from './GameAudioController';
import {
  BASE_DIG_POWER,
  BASE_IDLE_MULTIPLIER,
  BASE_MAGIC_CHANCE,
  BASE_SPEED_MULTIPLIER,
  DECOR_CONFIG,
  DECOR_TYPES,
  DEFAULT_PUP_NAMES,
  EXPANDED_PUP_NAMES_100,
  EXPANDED_PUP_NAMES_SET,
  FREE_TREAT_COOLDOWN_MS,
  FRESH_BALL_DURATION_MS,
  FRESH_BALL_POWER_BONUS,
  FRESH_DUCK_DURATION_MS,
  FRESH_DUCK_TREASURE_BONUS,
  FRESH_FRISBEE_DURATION_MS,
  FRESH_FRISBEE_SPEED_BONUS,
  HAPPINESS_AWAY_FULL_DECAY_HOURS,
  HAPPINESS_ECSTATIC_AWAY_FULL_HOURS,
  HAPPINESS_FLOOR_RECOVERY_PER_SEC,
  HAPPINESS_TREAT_TRICKLE_PER_SEC,
  MANOR_DAILY_OFFERINGS,
  MAX_USER_ZOOM,
  MIN_USER_ZOOM,
  MUSHROOM_COLOR_PALETTES,
  TIMED_TREAT_MAX_STACKS,
  TOY_CONFIG,
  TREAT_CONFIG,
  TREAT_CRAVING_DECAY_MULT,
  TREAT_HUNGRY_AWAY_MS,
  TREAT_HUNGRY_DECAY_MULT,
  TREAT_SATISFIED_AWAY_MS,
  buildShuffledNamePool,
  generateDefaultName,
  getXpNeededForLevel,
  rollDogBonusStats,
  rollStarterShiny
} from './parkConfig';

export interface SaveControllerDeps {
  canvas: HTMLCanvasElement;
  getState: () => GameState;
  setState: (next: GameState) => void;
  getNav: () => ReturnType<typeof createParkNavigation>;
  getDogs: () => DogEntity[];
  getTransientArrays: () => {
    droppedBones: DroppedBoneItem[];
    worldTreats: WorldTreat[];
    particles: ParticleItem[];
    barkPopups: BarkPopupItem[];
    floatingTexts: FloatingTextItem[];
    tileRipples: TileRippleItem[];
  };
  getViewport: () => { w: number; h: number };
  getCamera: () => { angle: number; zoom: number };
  setCamera: (angle: number, zoom: number, velocity?: number) => void;
  onResetFrameClock: () => void;
  onResetParkBarkCooldown: () => void;
  audioEngine: GameAudioController['audioEngine'];
  sfx: GameAudioController['sfx'];
  initAudio: () => void;
  updateAmbientBed: () => void;
  economy: EconomyController;
  progression: ProgressionController;
  createDog: (
    gx: number,
    gy: number,
    rosterId: string,
    breed: string,
    isShiny: boolean,
    shinyColor: string | null
  ) => DogEntity;
  getDecorFootprint: (
    type: DecorType,
    gx: number,
    gy: number,
    rotation?: DecorRotation
  ) => Array<{ gx: number; gy: number }>;
  getOccupiedTileMap: (ignoreIndex?: number) => Map<string, string>;
  getWaterBowlPos: () => { gx: number; gy: number };
  rebuildTileDetails: () => void;
  rebuildCanvasDogsFromRoster: () => void;
  cancelDecorPlacement: () => void;
  stopDecorMoveMode: () => void;
  stopTilePaintMode: () => void;
  closeParkPresets: () => void;
  resetParkPresetsUndo: () => void;
  applyTextScale: (raw: unknown) => ReturnType<typeof normalizeTextScale>;
  getActiveParkName: () => string;
  isSplashOverlayOpaque: () => boolean;
  resetPhantomScroll: () => void;
  resize: (force?: boolean) => void;
  scheduleViewportSettle: () => void;
  syncRootBackgroundColor: () => void;
  updateUI: (forceFull?: boolean) => void;
  refreshGoalBadges: () => void;
  refreshParkScoreHUD: (nowMs?: number, animatePop?: boolean) => void;
  maybeShowWeeklyScoreModal: () => boolean;
  openIntroModal: () => void;
  closeMenu: () => void;
  closeParkScorePopover: () => void;
  clearPendingDialogs: () => void;
  closeDogManageModal: () => void;
  closePresetEditModal: () => void;
  hideRetireNotice: () => void;
  stopDraftTreasureAnimations: () => void;
  closeTreasureInspector: () => void;
  renderDogsShop: () => void;
  renderRosterTab: () => void;
  renderTreasuresTab: () => void;
  renderGoalsTab: (force?: boolean) => void;
  getModals: () => {
    introModal: HTMLElement | null;
    helpModal: HTMLElement | null;
    resetConfirmModal: HTMLElement | null;
  };
}

export function createSaveController(deps: SaveControllerDeps) {
  const {
    canvas,
    getState,
    setState,
    getNav,
    getDogs,
    getTransientArrays,
    getViewport,
    getCamera,
    setCamera,
    onResetFrameClock,
    onResetParkBarkCooldown,
    audioEngine,
    sfx,
    initAudio,
    updateAmbientBed,
    economy,
    progression,
    createDog,
    getDecorFootprint,
    getOccupiedTileMap,
    getWaterBowlPos,
    rebuildTileDetails,
    rebuildCanvasDogsFromRoster,
    cancelDecorPlacement,
    stopDecorMoveMode,
    stopTilePaintMode,
    closeParkPresets,
    resetParkPresetsUndo,
    applyTextScale,
    getActiveParkName,
    isSplashOverlayOpaque,
    resetPhantomScroll,
    resize,
    scheduleViewportSettle,
    syncRootBackgroundColor,
    updateUI,
    refreshGoalBadges,
    refreshParkScoreHUD,
    maybeShowWeeklyScoreModal,
    openIntroModal,
    closeMenu,
    closeParkScorePopover,
    clearPendingDialogs,
    closeDogManageModal,
    closePresetEditModal,
    hideRetireNotice,
    stopDraftTreasureAnimations,
    closeTreasureInspector,
    renderDogsShop,
    renderRosterTab,
    renderTreasuresTab,
    renderGoalsTab,
    getModals
  } = deps;

  const saveManager = createSaveManager({
    getState,
    setState,
    getNav,
    getDogs,
    getViewport,
    getCamera,
    setCamera: (angle, zoom) => setCamera(angle, zoom),
    onResetFrameClock,
    config: {
      BASE_DIG_POWER,
      BASE_IDLE_MULTIPLIER,
      BASE_MAGIC_CHANCE,
      BASE_SPEED_MULTIPLIER,
      DECOR_CONFIG,
      DECOR_TYPES,
      DEFAULT_PUP_NAMES,
      EXPANDED_PUP_NAMES_100,
      EXPANDED_PUP_NAMES_SET,
      FREE_TREAT_COOLDOWN_MS,
      FRESH_BALL_DURATION_MS,
      FRESH_BALL_POWER_BONUS,
      FRESH_DUCK_DURATION_MS,
      FRESH_DUCK_TREASURE_BONUS,
      FRESH_FRISBEE_DURATION_MS,
      FRESH_FRISBEE_SPEED_BONUS,
      HAPPINESS_AWAY_FULL_DECAY_HOURS,
      HAPPINESS_ECSTATIC_AWAY_FULL_HOURS,
      HAPPINESS_FLOOR_RECOVERY_PER_SEC,
      HAPPINESS_TREAT_TRICKLE_PER_SEC,
      MANOR_DAILY_OFFERINGS,
      MAX_USER_ZOOM,
      MIN_USER_ZOOM,
      MUSHROOM_COLOR_PALETTES,
      TIMED_TREAT_MAX_STACKS,
      TOY_CONFIG,
      TREAT_CONFIG,
      TREAT_CRAVING_DECAY_MULT,
      TREAT_HUNGRY_AWAY_MS,
      TREAT_HUNGRY_DECAY_MULT,
      TREAT_SATISFIED_AWAY_MS
    },
    canvas,
    audioEngine,
    sfx,
    helpModal: document.getElementById('helpModal'),
    introModal: document.getElementById('introModal'),
    initAudio,
    createDog,
    addMagicBones: economy.addMagicBones,
    addRegularBones: economy.addRegularBones,
    applyParkScoreHappinessSegment: progression.applyParkScoreHappinessSegment,
    applyTextScale,
    normalizeTextScale,
    buildShuffledNamePool,
    createRosterEntry: economy.createRosterEntry,
    generateDefaultName,
    getActiveParkName,
    getCozyFloor: economy.getCozyFloor,
    getCurrentBoneCap: economy.getCurrentBoneCap,
    getCurrentPrestigeBonus: economy.getCurrentPrestigeBonus,
    getCurrentWeather: economy.getCurrentWeather,
    getDecorBonuses: economy.getDecorBonuses,
    getDecorFootprint,
    getEcstaticDecorDecayMult: economy.getEcstaticDecorDecayMult,
    getEffectiveWeatherConfig: (id: WeatherId): WeatherConfig => economy.getEffectiveWeatherConfig(id),
    getEstimatedPackRates: economy.getEstimatedPackRates,
    getGridSize: economy.getGridSize,
    getMaxDogs: economy.getMaxDogs,
    getMaxOfflineSeconds: economy.getMaxOfflineSeconds,
    getOccupiedTileMap,
    getPackHappinessCap: economy.getPackHappinessCap,
    getPackTraitBonuses: economy.getPackTraitBonuses,
    getParkBeautySnapshot: progression.getParkBeautySnapshot,
    getTotalOfflineRate: economy.getTotalOfflineRate,
    getWaterBowlPos,
    getXpNeededForLevel,
    grantDogXp: economy.grantDogXp,
    isEcstaticUnlocked: economy.isEcstaticUnlocked,
    isSplashOverlayOpaque,
    performReset: (b, m, showIntro) => performReset(b, m, showIntro),
    rebuildCanvasDogsFromRoster,
    rebuildTileDetails,
    recordCheckInIfEligible: progression.recordCheckInIfEligible,
    recordOwnedBreed: economy.recordOwnedBreed,
    renderDogsShop,
    resetPhantomScroll,
    resize,
    rollDogBonusStats,
    rollStarterShiny,
    scheduleViewportSettle,
    syncBreedCountsFromRoster: economy.syncBreedCountsFromRoster,
    syncDailyGoalsToWeeklyParkScore: progression.syncDailyGoalsToWeeklyParkScore,
    syncRootBackgroundColor,
    syncTodayCheckInToWeeklyParkScore: progression.syncTodayCheckInToWeeklyParkScore,
    updateAmbientBed,
    updateUI: () => updateUI(),
    refreshGoalBadges,
    refreshParkScoreHUD,
    maybeShowWeeklyScoreModal,
    openIntroModal,
    renderRosterTab,
    renderTreasuresTab,
    renderGoalsTab
  });

  function performReset(startingBones = 0, startingMagicBones = 0, showIntroOnReset = false): void {
    initAudio();
    localStorage.removeItem('pupperpark_save');
    clearPendingDialogs();
    closeDogManageModal();
    closePresetEditModal();
    closeParkPresets();
    resetParkPresetsUndo();
    setCamera(0, 1, 0);
    const starterShinyRoll = showIntroOnReset ? { isShiny: false, shinyColor: null } : rollStarterShiny();
    const resetNow = Date.now();
    saveManager.resetSessionTracking(resetNow, true);

    cancelDecorPlacement();
    stopDecorMoveMode();
    stopTilePaintMode();

    const starterEntry: RosterEntry | null = showIntroOnReset
      ? null
      : economy.createRosterEntry('aussie', starterShinyRoll.isShiny, starterShinyRoll.shinyColor, 'Biscuit');
    const nextState = createResetGameState({
      prevState: getState(),
      resetNow,
      startingBones,
      startingMagicBones,
      showIntroOnReset,
      starterEntry,
      starterIsShiny: starterShinyRoll.isShiny
    });
    setState(nextState);

    economy.recordWeatherExperience(economy.getCurrentWeather().id, resetNow);
    progression.recordCheckInIfEligible(resetNow);
    rebuildTileDetails();
    economy.syncBreedCountsFromRoster();
    economy.initDefaultCosts();

    rebuildCanvasDogsFromRoster();
    resize(true);
    const {
      droppedBones,
      worldTreats,
      particles,
      barkPopups,
      floatingTexts,
      tileRipples
    } = getTransientArrays();
    droppedBones.length = 0;
    worldTreats.length = 0;
    particles.length = 0;
    barkPopups.length = 0;
    floatingTexts.length = 0;
    tileRipples.length = 0;
    onResetParkBarkCooldown();

    hideRetireNotice();

    const { introModal, helpModal, resetConfirmModal } = getModals();
    if (resetConfirmModal) resetConfirmModal.style.display = 'none';
    clearPendingDialogs();
    const prestigeModalEl = document.getElementById('prestigeModal');
    if (prestigeModalEl) prestigeModalEl.style.display = 'none';
    const perkModalEl = document.getElementById('perkModal');
    if (perkModalEl) perkModalEl.style.display = 'none';
    const offlineModalEl = document.getElementById('offlineModal');
    if (offlineModalEl) offlineModalEl.style.display = 'none';
    const weeklyScoreModalEl = document.getElementById('weeklyScoreModal');
    if (weeklyScoreModalEl) weeklyScoreModalEl.style.display = 'none';
    closeParkScorePopover();
    if (introModal) introModal.style.display = 'none';
    if (helpModal) helpModal.style.display = 'none';
    progression.closeManorOfferingModal();
    stopDraftTreasureAnimations();
    closeTreasureInspector();
    cancelDecorPlacement();
    stopDecorMoveMode();
    closeMenu();
    updateUI();
    renderRosterTab();
    saveManager.saveGameAt(resetNow);
    if (showIntroOnReset) {
      openIntroModal();
    }
  }

  function bindUI(): void {
    document.getElementById('btnConfirmReset')?.addEventListener('click', () => {
      performReset(0, 0, true);
    });
  }

  return {
    ...saveManager,
    performReset,
    bindUI
  };
}

export type SaveController = ReturnType<typeof createSaveController>;
