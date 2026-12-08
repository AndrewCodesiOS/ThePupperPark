import { BREED_LIST, type BreedDefinition } from '../breeds';
import { PACK_AURA_CAPS, type PackTraitBonuses } from '../packAuras';
import { FULL_MOON_MAGIC_ADD, FULL_MOON_SHINY_MULT, isFullMoonDay } from '../weather';
import { formatWeekRangeLabel, getParkScoreTier, type ParkScoreBreakdown } from '../parkScore';
import { normalizeSfxVolume } from '../audioEngine';
import {
  BONE_VAULT_MAX_LEVEL,
  DECOR_UPGRADE_MAX_TIER,
  PRESTIGE_SHINY_BOOST_CAP,
  UPGRADEABLE_DECOR_TYPES,
  getBoneVaultBonus,
  getBoneVaultUpgradeCost,
  getDecorTierStatMultiplier,
  getDecorUpgradeCost,
  getPrestigeBoneMult,
  getPrestigeExpansionBoneCost,
  getPrestigeExpansionMagicCost,
  getPrestigeMagicMult,
  getPrestigeManorMagicCost,
  getPrestigeShinyBoost,
  getPrestigeXpMult,
  normalizePrestigeLevel,
  scaleMagicReward,
  type UpgradeableDecorType
} from '../economy';
import { canRecruitNewDog, getPrestigePreview, type PrestigeLegacyMilestone } from '../prestige';
import {
  UiIconId,
  boneInlineHtml,
  magicInlineHtml,
  setHtmlIfChanged,
  uiIconHtml
} from '../uiIcons';
import {
  BASE_MAX_DOGS,
  CUSTOM_TILE_STYLES,
  DOGHOUSE_LIGHTS_COST,
  DOG_BOX_MAX,
  DrawerSnapState,
  EXPANDED_MAX_DOGS,
  GameState,
  MANOR_COLOR_UPGRADES,
  MAX_MAGIC_CHANCE,
  ManorColorId,
  DecorType
} from '../state/gameState';
import { normalizeTextScale } from '../ui/introAndSettingsUI';
import type { OnboardingEventType } from '../onboarding';
import type { OnboardingUIController } from '../ui/onboardingUI';
import type { FloatingTextIcon } from '../sim/simTypes';
import type { FloatingTextItem } from './GameRendering';
import type { DecorBonusesResult } from './EconomyController';
import type { AdoptShopRateContext } from './DogController';
import {
  CUSTOM_TILE_CONFIG,
  DECOR_CONFIG,
  DECOR_TYPES,
  MANOR_DAILY_OFFERINGS,
  MAX_OFFLINE_MAGIC_BONUS,
  MAX_TOTAL_OFFLINE_RATE,
  blendModalOverlayRgb,
  formatActivePlayTime,
  formatCompactBoneCap,
  formatTraitMult
} from './parkConfig';

export type PillAnchor = { flyX: number; flyY: number; textX: number; textY: number };

export interface SkyColorUpdatePayload {
  skyBotTuple: [number, number, number];
  skyTopTuple: [number, number, number];
  skyBotRgb: string;
  skyTopRgb: string;
}

export interface GameUIControllerDeps {
  canvas: HTMLCanvasElement;
  getState: () => GameState;
  getFloatingTexts: () => FloatingTextItem[];
  getViewportW: () => number;
  getViewportH: () => number;
  isAsymmetricPortraitSideInset: () => boolean;
  getIosTopEdgeCapEl: () => HTMLElement | null;
  getMasterMuted: () => boolean;
  initAudio: () => void;
  resize: (force?: boolean) => void;
  getOnboardingUI: () => OnboardingUIController | null;
  notifyOnboarding: (event: OnboardingEventType) => void;
  syncOnboardingUI: (checkDiscovery?: boolean) => void;
  getTotalDogs: () => number;
  getMaxDogs: () => number;
  getEstimatedPackRates: () => {
    bonesPerMin: number;
    magicPerHour: number;
    avgBonesPerDig: number;
  };
  getEffectiveDigPower: () => number;
  getDigMultiplier: () => number;
  getCurrentWeather: () => { magicAdd: number; shinyMult: number };
  getEffectiveSpawnShinyOdds: () => number;
  formatRerollShinyOddsLabel: (odds: number) => string;
  getDecorBonuses: () => DecorBonusesResult;
  getPerkMultipliers: () => { magicBonus: number };
  getPackTraitBonuses: () => PackTraitBonuses;
  getPackHappinessInfo: () => { magicAdd: number };
  getPackHappinessCap: () => number;
  getCurrentPrestigeBonus: () => number;
  getCurrentBoneCap: () => number;
  getTotalOfflineRate: () => number;
  getMaxOfflineSeconds: () => number;
  hasGrandDoghousePlaced: () => boolean;
  ensureCurrentManorOfferings: () => number;
  getLiveParkScoreBreakdown: () => ParkScoreBreakdown;
  isModalCurrentlyOpen: (modalId: string) => boolean;
  cancelDecorPlacement: () => void;
  stopTilePaintMode: () => void;
  stopDecorMoveMode: () => void;
  refreshTilePaintBar: () => void;
  syncDecorColorUI: () => void;
  syncDecorShopThumb: (type: DecorType) => void;
  syncManorOfferingModalUI: () => void;
  renderPackAuraReportModal: () => void;
  renderDecorReportModal: () => void;
  refreshWeatherHUD: () => void;
  refreshMoodHUD: () => void;
  refreshParkScoreHUD: () => void;
  refreshOpenRerollModal: () => void;
  refreshGoalBadges: () => void;
  renderGoalsTab: (force?: boolean) => void;
  syncRosterSubtabCounts: () => void;
  renderRosterTab: () => void;
  renderDogBoxTab: () => void;
  hideRetireNotice: () => void;
  hideDogBoxNotice: () => void;
  syncSfxVolumeUI: () => void;
  syncAmbientVolumeUI: () => void;
  syncTextScaleButtons: (scale: 1 | 1.15 | 1.3) => void;
  getAdoptShopRateContext: () => AdoptShopRateContext;
  formatAdoptOutputHtml: (breedDef: BreedDefinition, opts: AdoptShopRateContext) => string;
  renderTreasuresTab: () => void;
  renderPrestigeLegacyList: (container: HTMLElement | null, milestones: PrestigeLegacyMilestone[]) => void;
  refreshToyBoostBadges: () => void;
  refreshTreatButtonTimers: () => void;
  refreshTreatButtonStates: () => void;
  requestSave: () => void;
}

export interface GameUIController {
  gameModal: HTMLElement | null;
  drawerWindow: HTMLElement | null;
  tabBtns: NodeListOf<HTMLButtonElement>;
  addFloatingText: (
    x: number,
    y: number,
    text: string,
    color?: string,
    align?: CanvasTextAlign,
    icon?: FloatingTextIcon
  ) => void;
  invalidateCurrencyPillAnchors: () => void;
  getCurrencyPillAnchor: (isMagic: boolean) => PillAnchor;
  isSplashOverlayOpaque: () => boolean;
  isAnyFullScreenModalOpen: () => boolean;
  syncRootBackgroundColor: () => void;
  onSkyColorUpdated: (skyResult: SkyColorUpdatePayload, now: number) => void;
  bindReliableCloseButton: (btn: HTMLElement | null, onClose: () => void) => void;
  applyDrawerSnap: (snap: DrawerSnapState, animate?: boolean) => void;
  syncDrawerAfterResize: (isEditableTarget: (target: EventTarget | null) => boolean) => void;
  syncDrawerAfterSettle: () => void;
  openMenu: (initialSnap?: DrawerSnapState) => void;
  closeMenu: () => void;
  setActiveRosterSubtab: (targetId: 'roster-sub-pack' | 'roster-sub-box') => void;
  ensureRosterSubtabActive: () => void;
  dismissOnboardingHint: () => void;
  updateCurrencyHudFast: () => void;
  scheduleDeferredUIUpdate: () => void;
  isDirtyUiPending: () => boolean;
  getLastCoalescedUiFlushAt: () => number;
  getLoopUiElements: () => {
    gameModal: HTMLElement | null;
    cachedActiveTimeEl: HTMLElement | null;
    cachedGoalsTabEl: HTMLElement | null;
    cachedRosterTabEl: HTMLElement | null;
  };
  updateUI: (forceFull?: boolean) => void;
  bindUI: () => void;
}

const SPLASH_ROOT_BG = '#0d0b1a';
const DRAWER_BOTTOM_BG = '#15112e';
const PILL_ANCHOR_CACHE_MS = 400;

export function createGameUIController(deps: GameUIControllerDeps): GameUIController {
  const { canvas } = deps;

  const gameModal = document.getElementById('gameModal');
  const drawerWindow = document.getElementById('drawerWindow');
  const drawerHandle = document.getElementById('drawerHandle');
  const splashScreenEl = document.getElementById('splashScreen');
  const fullScreenModalEls = Array.from(document.querySelectorAll<HTMLElement>('.modal'));
  const tabBtns = document.querySelectorAll<HTMLButtonElement>('.tab-btn');
  const rosterSubtabBtns = document.querySelectorAll<HTMLButtonElement>('[data-roster-subtab]');

  const cachedBoneCountEl = document.getElementById('boneCount');
  const cachedMagicBoneCountEl = document.getElementById('magicBoneCount');
  const cachedMiniDogsEl = document.getElementById('miniDogs');
  const cachedBpsCountEl = document.getElementById('bpsCount');
  const cachedHudPrestigeRankEl = document.getElementById('hudPrestigeRank');
  const cachedHudPrestigeLevelEl = document.getElementById('hudPrestigeLevel');
  const cachedActiveTimeEl = document.getElementById('statActiveTime');
  const cachedRosterTabEl = document.getElementById('tab-roster');
  const cachedDogsTabEl = document.getElementById('tab-dogs');
  const cachedGoalsTabEl = document.getElementById('tab-goals');

  let cachedBonePillAnchor: PillAnchor | null = null;
  let cachedMagicPillAnchor: PillAnchor | null = null;
  let cachedBonePillAt = 0;
  let cachedMagicPillAt = 0;

  let lastSkyBotTuple: [number, number, number] = [13, 11, 26];
  let lastSkyTopTuple: [number, number, number] = [13, 11, 26];
  let lastSkyBotRgb = '#0d0b1a';
  let lastSkyTopRgb = '#0d0b1a';
  let lastAppliedRootBg = '';
  let lastAppliedRootBgImage = '';
  let lastAppliedThemeColor = '';
  let lastRootBgSyncAt = 0;

  if (gameModal) {
    gameModal.style.display = 'none';
  }

  let drawerSnapState: DrawerSnapState = 'half';
  let drawerStartY = 0;
  let drawerStartHeight = 0;
  let drawerStartTime = 0;
  let drawerCurrentDeltaY = 0;
  let drawerDismissOffset = 0;
  let drawerDraggedHeight = 0;
  let drawerDidMove = false;
  let isDrawerDragging = false;

  let dirtyUiPending = false;
  let lastCoalescedUiFlushAt = 0;

  function addFloatingText(
    x: number,
    y: number,
    text: string,
    color = '#ffeaa7',
    align: CanvasTextAlign = 'center',
    icon?: FloatingTextIcon
  ): void {
    const floatingTexts = deps.getFloatingTexts();
    floatingTexts.push({ x, y, text, color, age: 0, duration: 0.85, align, icon });
    if (floatingTexts.length > 24) {
      floatingTexts.shift();
    }
  }

  function invalidateCurrencyPillAnchors(): void {
    cachedBonePillAnchor = null;
    cachedMagicPillAnchor = null;
    cachedBonePillAt = 0;
    cachedMagicPillAt = 0;
  }

  function getCurrencyPillAnchor(isMagic: boolean): PillAnchor {
    const now = performance.now();
    if (isMagic) {
      if (cachedMagicPillAnchor && now - cachedMagicPillAt < PILL_ANCHOR_CACHE_MS) {
        return cachedMagicPillAnchor;
      }
    } else if (cachedBonePillAnchor && now - cachedBonePillAt < PILL_ANCHOR_CACHE_MS) {
      return cachedBonePillAnchor;
    }

    const pillEl = document.getElementById(isMagic ? 'magicCurrencyPill' : 'boneCurrencyPill');
    let anchor: PillAnchor;
    if (pillEl) {
      const pillRect = pillEl.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      if (pillRect.width > 0 && pillRect.height > 0) {
        const centerY = pillRect.top - canvasRect.top + pillRect.height * 0.5;
        anchor = {
          flyX: pillRect.left - canvasRect.left + Math.min(24, pillRect.width * 0.3),
          flyY: centerY,
          textX: Math.min(deps.getViewportW() - 56, pillRect.right - canvasRect.left + 10),
          textY: centerY + 4
        };
      } else {
        anchor = {
          flyX: 38,
          flyY: isMagic ? 74 : 32,
          textX: isMagic ? 116 : 196,
          textY: isMagic ? 78 : 36
        };
      }
    } else {
      anchor = {
        flyX: 38,
        flyY: isMagic ? 74 : 32,
        textX: isMagic ? 116 : 196,
        textY: isMagic ? 78 : 36
      };
    }

    if (isMagic) {
      cachedMagicPillAnchor = anchor;
      cachedMagicPillAt = now;
    } else {
      cachedBonePillAnchor = anchor;
      cachedBonePillAt = now;
    }
    return anchor;
  }

  function isSplashOverlayOpaque(): boolean {
    if (!splashScreenEl) return false;
    return (
      splashScreenEl.style.display !== 'none' &&
      !splashScreenEl.classList.contains('is-hiding')
    );
  }

  function isAnyFullScreenModalOpen(): boolean {
    for (let i = 0; i < fullScreenModalEls.length; i++) {
      const el = fullScreenModalEls[i];
      if (el.style.display && el.style.display !== 'none') {
        return true;
      }
    }
    return false;
  }

  function syncRootBackgroundColor(): void {
    const isSplashActive = isSplashOverlayOpaque();
    const isPwaBackgrounded = document.documentElement.classList.contains('pwa-backgrounded');
    const isModalOpen = isAnyFullScreenModalOpen();
    const isMenuOpen = Boolean(gameModal && gameModal.style.display !== 'none');

    let desiredRootBg = lastSkyBotRgb;
    let desiredThemeColor = lastSkyTopRgb;
    let desiredRootBgImage = `linear-gradient(180deg, ${lastSkyTopRgb} 0%, ${lastSkyBotRgb} 100%)`;

    if (isSplashActive || isPwaBackgrounded) {
      desiredRootBg = SPLASH_ROOT_BG;
      desiredThemeColor = SPLASH_ROOT_BG;
      desiredRootBgImage = 'none';
    } else if (isModalOpen) {
      const modalBot = blendModalOverlayRgb(lastSkyBotTuple);
      const modalTop = blendModalOverlayRgb(lastSkyTopTuple);
      desiredRootBg = modalBot;
      desiredThemeColor = modalTop;
      desiredRootBgImage = `linear-gradient(180deg, ${modalTop} 0%, ${modalBot} 100%)`;
    } else if (isMenuOpen) {
      desiredRootBg = DRAWER_BOTTOM_BG;
      desiredRootBgImage = 'none';
    }

    if (lastAppliedRootBg !== desiredRootBg) {
      lastAppliedRootBg = desiredRootBg;
      document.documentElement.style.backgroundColor = desiredRootBg;
      document.body.style.backgroundColor = desiredRootBg;
    }
    if (lastAppliedRootBgImage !== desiredRootBgImage) {
      lastAppliedRootBgImage = desiredRootBgImage;
      document.documentElement.style.backgroundImage = desiredRootBgImage;
      document.body.style.backgroundImage = desiredRootBgImage;
    }
    if (lastAppliedThemeColor !== desiredThemeColor) {
      lastAppliedThemeColor = desiredThemeColor;
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) themeMeta.setAttribute('content', desiredThemeColor);
      const iosTopEdgeCapEl = deps.getIosTopEdgeCapEl();
      if (iosTopEdgeCapEl) iosTopEdgeCapEl.style.backgroundColor = desiredThemeColor;
    }
  }

  function onSkyColorUpdated(skyResult: SkyColorUpdatePayload, now: number): void {
    const skyColorChanged = lastSkyBotRgb !== skyResult.skyBotRgb || lastSkyTopRgb !== skyResult.skyTopRgb;
    if (skyColorChanged) {
      lastSkyBotTuple = skyResult.skyBotTuple;
      lastSkyTopTuple = skyResult.skyTopTuple;
      lastSkyBotRgb = skyResult.skyBotRgb;
      lastSkyTopRgb = skyResult.skyTopRgb;
      document.documentElement.dataset.skyBot = skyResult.skyBotRgb;
    }
    if (skyColorChanged || now - lastRootBgSyncAt >= 350) {
      lastRootBgSyncAt = now;
      syncRootBackgroundColor();
    }
  }

  function bindReliableCloseButton(btn: HTMLElement | null, onClose: () => void): void {
    if (!btn) return;
    let activeTouchId: number | null = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let lastClosedAt = 0;

    const triggerClose = (): void => {
      const now = performance.now();
      if (now - lastClosedAt < 280) return;
      lastClosedAt = now;
      onClose();
    };

    btn.addEventListener('touchstart', (e: TouchEvent) => {
      if (e.changedTouches.length === 0) return;
      const t = e.changedTouches[0];
      activeTouchId = t.identifier;
      touchStartX = t.clientX;
      touchStartY = t.clientY;
    }, { passive: true });

    btn.addEventListener('touchend', (e: TouchEvent) => {
      if (activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === activeTouchId) {
          activeTouchId = null;
          const dist = Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY);
          if (dist <= 12) {
            e.preventDefault();
            e.stopPropagation();
            triggerClose();
          }
          break;
        }
      }
    }, { passive: false });

    btn.addEventListener('touchcancel', () => {
      activeTouchId = null;
    }, { passive: true });

    btn.addEventListener('click', (e: MouseEvent) => {
      e.stopPropagation();
      triggerClose();
    });
  }

  function updateDrawerCutoutClearance(currentDrawerHeight: number): void {
    if (!drawerWindow) return;
    if (!deps.isAsymmetricPortraitSideInset()) {
      drawerWindow.classList.remove('clears-side-cutout');
      return;
    }
    const viewportH = deps.getViewportH();
    const measuredH = viewportH > 0
      ? viewportH
      : (window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight || 640);
    const drawerTop = measuredH - currentDrawerHeight;
    drawerWindow.classList.toggle('clears-side-cutout', drawerTop < Math.round(measuredH * 0.25));
  }

  function getDrawerSnapHeights(): { halfHeight: number; expandedHeight: number } {
    const viewportH = deps.getViewportH();
    const measuredH = viewportH > 0
      ? viewportH
      : (window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight || 640);
    const vh = Math.max(320, Math.round(measuredH));
    if (deps.isAsymmetricPortraitSideInset()) {
      // On asymmetric portrait side-cutout screens (e.g. iPhone Duo front screen),
      // keep half-sheet generous (56%) and expanded cleanly below the upper-side status cluster (74%)
      // so the entire drawer spans full edge-to-edge width without overlapping the clock/Dynamic Island.
      const expandedHeight = Math.max(300, Math.min(vh - 28, Math.round(vh * 0.74)));
      const halfHeight = Math.max(250, Math.min(expandedHeight - 60, Math.round(vh * 0.56)));
      return { halfHeight, expandedHeight };
    }
    const expandedHeight = Math.max(300, Math.min(vh - 28, Math.round(vh * 0.9)));
    const halfHeight = Math.max(240, Math.min(expandedHeight - 60, Math.round(vh * 0.52)));
    return { halfHeight, expandedHeight };
  }

  function applyDrawerSnap(snap: DrawerSnapState, animate = true): void {
    drawerSnapState = snap;
    if (!drawerWindow) return;
    const { halfHeight, expandedHeight } = getDrawerSnapHeights();
    const targetH = snap === 'expanded' ? expandedHeight : halfHeight;
    if (!animate) {
      drawerWindow.classList.add('is-dragging');
    } else {
      drawerWindow.classList.remove('is-dragging');
    }
    drawerWindow.classList.toggle('is-expanded', snap === 'expanded');
    drawerWindow.style.height = `${targetH}px`;
    drawerWindow.style.transform = '';
    updateDrawerCutoutClearance(targetH);
    if (!animate) {
      void drawerWindow.offsetHeight;
      drawerWindow.classList.remove('is-dragging');
    }
  }

  function syncDrawerAfterResize(isEditableTarget: (target: EventTarget | null) => boolean): void {
    const activeDrawerInput =
      document.activeElement instanceof HTMLElement &&
      isEditableTarget(document.activeElement) &&
      Boolean(drawerWindow && drawerWindow.contains(document.activeElement));
    if (gameModal && gameModal.style.display !== 'none' && !isDrawerDragging && !activeDrawerInput) {
      applyDrawerSnap(drawerSnapState, false);
    }
  }

  function syncDrawerAfterSettle(): void {
    if (gameModal && gameModal.style.display !== 'none' && !isDrawerDragging) {
      applyDrawerSnap(drawerSnapState, false);
    }
  }

  function openMenu(initialSnap: DrawerSnapState = 'half'): void {
    isDrawerDragging = false;
    drawerCurrentDeltaY = 0;
    drawerDismissOffset = 0;
    deps.resize();
    if (drawerWindow) {
      drawerWindow.classList.add('is-dragging');
      const { halfHeight, expandedHeight } = getDrawerSnapHeights();
      const targetH = initialSnap === 'expanded' ? expandedHeight : halfHeight;
      drawerSnapState = initialSnap;
      drawerWindow.classList.toggle('is-expanded', initialSnap === 'expanded');
      drawerWindow.style.height = `${targetH}px`;
      drawerWindow.style.transform = '';
      updateDrawerCutoutClearance(targetH);
    }
    if (gameModal) {
      gameModal.style.display = 'flex';
    }
    syncRootBackgroundColor();
    updateUI(true);
    if (drawerWindow) {
      void drawerWindow.offsetHeight;
      drawerWindow.classList.remove('is-dragging');
    }
  }

  function closeMenu(): void {
    isDrawerDragging = false;
    drawerCurrentDeltaY = 0;
    drawerDismissOffset = 0;
    drawerSnapState = 'half';
    if (gameModal) {
      gameModal.style.display = 'none';
    }
    syncRootBackgroundColor();
    if (drawerWindow) {
      drawerWindow.classList.remove('is-dragging', 'is-expanded', 'clears-side-cutout');
      drawerWindow.style.height = '';
      drawerWindow.style.transform = '';
    }
    deps.hideRetireNotice();
    deps.hideDogBoxNotice();
    deps.syncOnboardingUI();
  }

  function setActiveRosterSubtab(targetId: 'roster-sub-pack' | 'roster-sub-box'): void {
    rosterSubtabBtns.forEach(btn => {
      const isMatch = btn.dataset.rosterSubtab === targetId;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });
    const packPanel = document.getElementById('roster-sub-pack');
    const boxPanel = document.getElementById('roster-sub-box');
    packPanel?.classList.toggle('active', targetId === 'roster-sub-pack');
    boxPanel?.classList.toggle('active', targetId === 'roster-sub-box');
    if (targetId === 'roster-sub-box') {
      deps.renderDogBoxTab();
    } else {
      deps.renderRosterTab();
    }
  }

  function ensureRosterSubtabActive(): void {
    const packPanel = document.getElementById('roster-sub-pack');
    const boxPanel = document.getElementById('roster-sub-box');
    const packActive = Boolean(packPanel?.classList.contains('active'));
    const boxActive = Boolean(boxPanel?.classList.contains('active'));
    if (!packActive && !boxActive) {
      setActiveRosterSubtab('roster-sub-pack');
    } else {
      const activeTarget = boxActive ? 'roster-sub-box' : 'roster-sub-pack';
      rosterSubtabBtns.forEach(btn => {
        const isMatch = btn.dataset.rosterSubtab === activeTarget;
        btn.classList.toggle('active', isMatch);
        btn.setAttribute('aria-selected', String(isMatch));
      });
    }
  }

  function dismissOnboardingHint(): void {
    const state = deps.getState();
    if (!state.hasSeenHint) {
      state.hasSeenHint = true;
      const hintEl = document.getElementById('onboardingHint');
      if (hintEl) hintEl.style.display = 'none';
      deps.requestSave();
    }
  }

  function updateCurrencyHudFast(): void {
    const state = deps.getState();
    if (cachedBoneCountEl) {
      const nextBones = Math.floor(state.bones).toLocaleString();
      if (cachedBoneCountEl.textContent !== nextBones) {
        cachedBoneCountEl.textContent = nextBones;
      }
    }
    if (cachedMagicBoneCountEl) {
      const nextMagic = Math.floor(state.magicBones).toLocaleString();
      if (cachedMagicBoneCountEl.textContent !== nextMagic) {
        cachedMagicBoneCountEl.textContent = nextMagic;
      }
    }
  }

  function scheduleDeferredUIUpdate(): void {
    dirtyUiPending = true;
  }

  function updateUI(forceFull = false): void {
    const state = deps.getState();
    dirtyUiPending = false;
    lastCoalescedUiFlushAt = performance.now();
    updateCurrencyHudFast();

    const total = deps.getTotalDogs();
    const maxDogs = deps.getMaxDogs();
    const atDogCap = !canRecruitNewDog(state.parkExpanded, total, BASE_MAX_DOGS, EXPANDED_MAX_DOGS);
    const hasBoxSpace = state.dogBox.length < DOG_BOX_MAX;
    if (cachedMiniDogsEl) cachedMiniDogsEl.textContent = `${total}/${maxDogs}`;

    const prestigeLevel = normalizePrestigeLevel(state.prestigeLevel);
    if (cachedHudPrestigeRankEl) {
      cachedHudPrestigeRankEl.style.display = prestigeLevel > 0 ? 'inline-flex' : 'none';
    }
    if (cachedHudPrestigeLevelEl) {
      cachedHudPrestigeLevelEl.textContent = String(prestigeLevel);
    }

    const anyAudioOn =
      !deps.getMasterMuted() &&
      ((state.soundEnabled && normalizeSfxVolume(state.sfxVolume) > 0) ||
        (state.ambientEnabled && normalizeSfxVolume(state.ambientVolume) > 0));
    const iconOn = document.getElementById('iconSoundOn');
    const iconOff = document.getElementById('iconSoundOff');
    const muteBtn = document.getElementById('btnQuickMute');
    if (iconOn) iconOn.style.display = anyAudioOn ? 'block' : 'none';
    if (iconOff) iconOff.style.display = anyAudioOn ? 'none' : 'block';
    if (muteBtn) muteBtn.classList.toggle('is-muted', !anyAudioOn);

    deps.syncOnboardingUI();
    const onboardingUI = deps.getOnboardingUI();
    const hintEl = document.getElementById('onboardingHint');
    if (hintEl) {
      const suppressLegacyHint =
        state.hasSeenHint ||
        !state.onboarding.coreCompleted ||
        Boolean(onboardingUI?.isCoachVisible());
      hintEl.style.display = suppressLegacyHint ? 'none' : 'block';
    }

    const isDrawerVisible = Boolean(gameModal && gameModal.style.display !== 'none');
    if (!isDrawerVisible && !forceFull) {
      const packRatesFast = deps.getEstimatedPackRates();
      const trueBonesPerDigFast = state.roster.length > 0 ? packRatesFast.avgBonesPerDig : deps.getEffectiveDigPower();
      const formattedFast = Number.isInteger(trueBonesPerDigFast)
        ? trueBonesPerDigFast.toLocaleString()
        : trueBonesPerDigFast.toFixed(1);
      if (cachedBpsCountEl) cachedBpsCountEl.textContent = `avg ${formattedFast}/dig`;
      if (state.isPaintingTiles) deps.refreshTilePaintBar();
      if (deps.isModalCurrentlyOpen('manorOfferingModal')) deps.syncManorOfferingModalUI();
      if (deps.isModalCurrentlyOpen('packAuraModal')) deps.renderPackAuraReportModal();
      if (deps.isModalCurrentlyOpen('decorReportModal')) deps.renderDecorReportModal();
      deps.refreshWeatherHUD();
      deps.refreshMoodHUD();
      deps.refreshParkScoreHUD();
      deps.refreshOpenRerollModal();
      deps.refreshGoalBadges();
      return;
    }

    deps.syncRosterSubtabCounts();

    const nameTagLabel = document.getElementById('nameTagSettingLabel');
    if (nameTagLabel) nameTagLabel.textContent = state.showNameTags ? 'ON' : 'OFF';

    const invertRotLabel = document.getElementById('invertRotationSettingLabel');
    if (invertRotLabel) invertRotLabel.textContent = state.invertParkRotation ? 'ON' : 'OFF';

    const soundLabel = document.getElementById('soundSettingLabel');
    if (soundLabel) soundLabel.textContent = state.soundEnabled && normalizeSfxVolume(state.sfxVolume) > 0 ? 'ON' : 'OFF';
    deps.syncSfxVolumeUI();

    const ambientLabel = document.getElementById('ambientSettingLabel');
    if (ambientLabel) {
      ambientLabel.textContent = state.ambientEnabled && normalizeSfxVolume(state.ambientVolume) > 0 ? 'ON' : 'OFF';
    }
    deps.syncAmbientVolumeUI();

    deps.syncTextScaleButtons(normalizeTextScale(state.textScale));

    const isAdoptTabVisible = Boolean(cachedDogsTabEl && cachedDogsTabEl.classList.contains('active'));
    const adoptRateOpts = isAdoptTabVisible || forceFull ? deps.getAdoptShopRateContext() : null;
    BREED_LIST.forEach(breedDef => {
      const breed = breedDef.key;
      const capBreed = breed.charAt(0).toUpperCase() + breed.slice(1);
      const el = document.getElementById(`count${capBreed}`);
      if (el) {
        const breedTotal =
          state.roster.filter(d => d.breed === breed).length +
          state.dogBox.filter(d => d.breed === breed).length;
        el.textContent = String(breedTotal);
      }
      const costEl = document.getElementById(`cost${capBreed}`);
      if (costEl) {
        setHtmlIfChanged(costEl, boneInlineHtml(state.costs[breed].toLocaleString()));
      }
      if (adoptRateOpts) {
        const ratesEl = document.getElementById(`rates${capBreed}`);
        if (ratesEl) {
          setHtmlIfChanged(ratesEl, deps.formatAdoptOutputHtml(breedDef, adoptRateOpts));
        }
      }
      const btnEl = document.getElementById(`btnSummon${capBreed}`) as HTMLButtonElement | null;
      if (btnEl) {
        const bothFull = atDogCap && !hasBoxSpace;
        btnEl.disabled = bothFull || state.bones < state.costs[breed];
        const nameEl = btnEl.querySelector('.btn-name');
        if (nameEl) {
          nameEl.textContent = !atDogCap ? 'Adopt' : hasBoxSpace ? 'To Box' : 'Box Full';
        }
      }
    });

    const dogsShinyBanner = document.getElementById('dogsShinyBoostBanner');
    if (dogsShinyBanner) {
      const fullMoonActive = isFullMoonDay();
      const auroraActive = deps.getCurrentWeather().shinyMult > 1;
      if (fullMoonActive || auroraActive) {
        const adoptOdds = deps.formatRerollShinyOddsLabel(deps.getEffectiveSpawnShinyOdds());
        const sources: string[] = [];
        if (auroraActive) sources.push(`Aurora ${deps.getCurrentWeather().shinyMult}×`);
        if (fullMoonActive) sources.push(`Full Moon ${FULL_MOON_SHINY_MULT}×`);
        dogsShinyBanner.style.display = 'flex';
        dogsShinyBanner.classList.toggle('is-aurora', auroraActive);
        dogsShinyBanner.classList.toggle('is-full-moon', fullMoonActive);
        const iconId: UiIconId = auroraActive ? 'weatherAurora' : 'moonFull';
        setHtmlIfChanged(
          dogsShinyBanner,
          `${uiIconHtml(iconId)} <span><strong>${sources.join(' + ')} Active</strong> · Adopt Shiny Odds: <strong>${adoptOdds}</strong></span>`
        );
      } else {
        dogsShinyBanner.style.display = 'none';
      }
    }

    deps.renderTreasuresTab();

    const decorBonuses = deps.getDecorBonuses();

    DECOR_TYPES.forEach(type => {
      const cfg = DECOR_CONFIG[type];
      const owned = state.decorInventory[type] || 0;
      const placed = decorBonuses.counts[type] || 0;
      const buyCost = type === 'doghouseManor'
        ? getPrestigeManorMagicCost(state.prestigeLevel)
        : cfg.cost;

      const ownedEl = document.getElementById(cfg.ownedId);
      if (ownedEl) ownedEl.textContent = String(owned);
      const countEl = document.getElementById(cfg.countId);
      if (countEl) countEl.textContent = String(placed);

      const buyBtn = document.getElementById(cfg.buyBtnId) as HTMLButtonElement | null;
      if (buyBtn) {
        const atMaxOwned = owned >= cfg.max;
        buyBtn.disabled = state.magicBones < buyCost || atMaxOwned;
        const nameSpan = buyBtn.querySelector('.btn-name');
        if (nameSpan) nameSpan.textContent = atMaxOwned ? 'Max Owned' : cfg.buyLabel;
        if (type === 'doghouseManor') {
          const costSpan = buyBtn.querySelector('.btn-cost');
          if (costSpan) {
            setHtmlIfChanged(costSpan, magicInlineHtml(buyCost.toLocaleString()));
          }
        }
      }

      const placeBtn = document.getElementById(cfg.placeBtnId) as HTMLButtonElement | null;
      if (placeBtn) {
        const unplaced = owned - placed;
        const nameSpan = placeBtn.querySelector('.btn-name');
        if (placed >= cfg.max) {
          if (nameSpan) nameSpan.textContent = type === 'parkSign' ? 'Placed' : 'Max Placed';
          placeBtn.disabled = true;
        } else if (unplaced <= 0) {
          if (nameSpan) nameSpan.textContent = 'Place';
          placeBtn.disabled = true;
        } else {
          if (nameSpan) nameSpan.textContent = 'Place';
          placeBtn.disabled = false;
        }
      }
    });

    // Landmark Decor Tier II / III upgrade rows
    const LANDMARK_DOM: Record<
      UpgradeableDecorType,
      { section: string; tier: string; desc: string; btn: string; name: string; cost: string; label: string }
    > = {
      fountain: {
        section: 'decorUpgradeSectionFountain',
        tier: 'decorUpgradeTierFountain',
        desc: 'decorUpgradeDescFountain',
        btn: 'btnUpgradeDecorFountain',
        name: 'decorUpgradeNameFountain',
        cost: 'decorUpgradeCostFountain',
        label: 'Water Fountain'
      },
      gazebo: {
        section: 'decorUpgradeSectionGazebo',
        tier: 'decorUpgradeTierGazebo',
        desc: 'decorUpgradeDescGazebo',
        btn: 'btnUpgradeDecorGazebo',
        name: 'decorUpgradeNameGazebo',
        cost: 'decorUpgradeCostGazebo',
        label: 'Park Gazebo'
      },
      goldenHydrant: {
        section: 'decorUpgradeSectionGoldenHydrant',
        tier: 'decorUpgradeTierGoldenHydrant',
        desc: 'decorUpgradeDescGoldenHydrant',
        btn: 'btnUpgradeDecorGoldenHydrant',
        name: 'decorUpgradeNameGoldenHydrant',
        cost: 'decorUpgradeCostGoldenHydrant',
        label: 'Golden Fire Hydrant'
      },
      doghouseManor: {
        section: 'decorUpgradeSectionDoghouseManor',
        tier: 'decorUpgradeTierDoghouseManor',
        desc: 'decorUpgradeDescDoghouseManor',
        btn: 'btnUpgradeDecorDoghouseManor',
        name: 'decorUpgradeNameDoghouseManor',
        cost: 'decorUpgradeCostDoghouseManor',
        label: 'Grand Doghouse Manor'
      }
    };
    const TIER_ROMAN = ['I', 'II', 'III'] as const;
    UPGRADEABLE_DECOR_TYPES.forEach(type => {
      const ids = LANDMARK_DOM[type];
      const sectionEl = document.getElementById(ids.section);
      const owned = state.decorInventory[type] || 0;
      if (sectionEl) {
        sectionEl.style.display = owned > 0 ? 'flex' : 'none';
      }
      if (owned <= 0) return;

      const curTier = Math.max(1, Math.min(DECOR_UPGRADE_MAX_TIER, Math.floor(Number(state.decorUpgradeLevels?.[type]) || 1)));
      const curMult = getDecorTierStatMultiplier(curTier);
      const tierEl = document.getElementById(ids.tier);
      const descEl = document.getElementById(ids.desc);
      const btnEl = document.getElementById(ids.btn) as HTMLButtonElement | null;
      const nameEl = document.getElementById(ids.name);
      const costEl = document.getElementById(ids.cost);

      if (tierEl) {
        tierEl.textContent = `Tier ${TIER_ROMAN[curTier - 1]} (${curMult.toFixed(2)}× stats)`;
      }

      if (curTier >= DECOR_UPGRADE_MAX_TIER) {
        if (descEl) {
          descEl.textContent = `${ids.label} is fully upgraded to Tier III (+50% stronger landmark bonuses).`;
        }
        if (nameEl) nameEl.textContent = 'Max Tier III';
        if (costEl) costEl.style.display = 'none';
        if (btnEl) btnEl.disabled = true;
      } else {
        const nextTier = curTier + 1;
        const nextMult = getDecorTierStatMultiplier(nextTier);
        const nextPct = Math.round((nextMult - 1) * 100);
        const cost = getDecorUpgradeCost(DECOR_CONFIG[type].cost, curTier, state.prestigeLevel);
        if (descEl) {
          descEl.textContent = `Upgrade ${ids.label} to Tier ${TIER_ROMAN[nextTier - 1]} (+${nextPct}% landmark bonuses).`;
        }
        if (nameEl) nameEl.textContent = `Upgrade Tier ${TIER_ROMAN[nextTier - 1]}`;
        if (costEl) {
          costEl.style.display = '';
          setHtmlIfChanged(
            costEl,
            `${boneInlineHtml(formatCompactBoneCap(cost.bones))}${magicInlineHtml(`+ ${cost.magic.toLocaleString()}`)}`
          );
        }
        if (btnEl) {
          btnEl.disabled = state.bones < cost.bones || state.magicBones < cost.magic;
        }
      }
    });

    deps.syncDecorColorUI();

    const btnMoveDecorTop = document.getElementById('btnMoveDecorTop') as HTMLButtonElement | null;
    if (btnMoveDecorTop) {
      btnMoveDecorTop.disabled = false;
    }

    // Doghouse Christmas Lights unlock & on/off toggle sync
    const statusDoghouseLights = document.getElementById('statusDoghouseLights');
    const btnDoghouseLights = document.getElementById('btnDoghouseLights') as HTMLButtonElement | null;
    const lightsUnlocked = Boolean(state.doghouseChristmasLightsUnlocked);
    const lightsOn = lightsUnlocked && Boolean(state.doghouseChristmasLightsOn);
    if (statusDoghouseLights) {
      statusDoghouseLights.textContent = lightsUnlocked
        ? (lightsOn ? 'Unlocked | Currently On' : 'Unlocked | Currently Off')
        : 'Locked | One-time unlock';
    }
    if (btnDoghouseLights) {
      const nameSpan = btnDoghouseLights.querySelector('.btn-name');
      const costSpan = btnDoghouseLights.querySelector('.btn-cost') as HTMLElement | null;
      btnDoghouseLights.classList.toggle('is-lights-on', lightsUnlocked && lightsOn);
      btnDoghouseLights.classList.toggle('is-lights-off', lightsUnlocked && !lightsOn);
      if (lightsUnlocked) {
        if (nameSpan) nameSpan.textContent = lightsOn ? 'Lights: ON' : 'Lights: OFF';
        if (costSpan) {
          costSpan.style.display = '';
          costSpan.textContent = lightsOn ? 'Tap to turn off' : 'Tap to turn on';
        }
        btnDoghouseLights.disabled = false;
      } else {
        if (nameSpan) nameSpan.textContent = 'Unlock Lights';
        if (costSpan) {
          costSpan.style.display = '';
          setHtmlIfChanged(costSpan, magicInlineHtml(String(DOGHOUSE_LIGHTS_COST)));
        }
        btnDoghouseLights.disabled = state.magicBones < DOGHOUSE_LIGHTS_COST;
      }
    }

    // Pine Tree Christmas Lights sub-row toggle (only visible once Christmas Lights are unlocked)
    const pineTreeLightsRow = document.getElementById('pineTreeLightsRow');
    const btnPineTreeLights = document.getElementById('btnPineTreeLights') as HTMLButtonElement | null;
    const pineLightsOn = lightsUnlocked && Boolean(state.pineTreeChristmasLightsOn);
    if (pineTreeLightsRow) {
      pineTreeLightsRow.style.display = lightsUnlocked ? 'flex' : 'none';
    }
    if (btnPineTreeLights) {
      btnPineTreeLights.classList.toggle('is-lights-on', pineLightsOn);
      btnPineTreeLights.classList.toggle('is-lights-off', !pineLightsOn);
      btnPineTreeLights.setAttribute('aria-pressed', pineLightsOn ? 'true' : 'false');
      const nameSpan = btnPineTreeLights.querySelector('.btn-name');
      if (nameSpan) nameSpan.textContent = pineLightsOn ? 'Lights: ON' : 'Lights: OFF';
    }
    deps.syncDecorShopThumb('pineTree');

    // Grand Doghouse Manor color selector (free colors, shown once Manor is owned/placed)
    const manorColorSection = document.getElementById('manorColorSection');
    const manorPlaced = deps.hasGrandDoghousePlaced();
    const manorUpgraded = manorPlaced || (state.decorInventory.doghouseManor || 0) > 0;
    if (manorColorSection) {
      manorColorSection.style.display = manorUpgraded ? 'flex' : 'none';
    }
    if (manorUpgraded) {
      const activeColor: ManorColorId = state.manorColor || 'classic';
      const allColors: ManorColorId[] = ['classic', ...MANOR_COLOR_UPGRADES];
      allColors.forEach(cid => {
        const btn = document.querySelector<HTMLButtonElement>(`[data-manor-color="${cid}"]`);
        if (!btn) return;
        const isActive = activeColor === cid;
        btn.classList.toggle('is-active', isActive);
        btn.classList.add('is-unlocked');
        btn.disabled = false;
        const tag = btn.querySelector('.manor-color-tag');
        if (tag) {
          setHtmlIfChanged(tag, isActive ? 'Active' : 'Use');
        }
      });
    }

    // Grand Doghouse Manor Daily Offering sync
    const manorOfferingSection = document.getElementById('manorOfferingSection');
    if (manorOfferingSection) {
      manorOfferingSection.style.display = manorUpgraded ? 'flex' : 'none';
    }
    if (manorUpgraded) {
      const usedOfferings = deps.ensureCurrentManorOfferings();
      const maxOfferings = MANOR_DAILY_OFFERINGS.length;
      const offeringStatusEl = document.getElementById('manorOfferingStatus');
      if (offeringStatusEl) {
        offeringStatusEl.textContent = `${usedOfferings} / ${maxOfferings} offered today | Resets daily`;
      }
      const offeringDescEl = document.getElementById('manorOfferingDesc');
      const offeringBtn = document.getElementById('btnManorOffering') as HTMLButtonElement | null;
      const offeringRewardEl = document.getElementById('manorOfferingRewardLabel');
      const offeringCostEl = document.getElementById('manorOfferingCostLabel');
      if (usedOfferings >= maxOfferings) {
        if (offeringDescEl) offeringDescEl.textContent = `All ${maxOfferings} daily offerings completed! Return tomorrow for more Magic Bones.`;
        if (offeringRewardEl) offeringRewardEl.textContent = 'Done Today';
        if (offeringCostEl) offeringCostEl.style.display = 'none';
        if (offeringBtn) offeringBtn.disabled = true;
      } else {
        const tier = MANOR_DAILY_OFFERINGS[usedOfferings];
        const scaledTierMagic = scaleMagicReward(tier.magic, deps.getCurrentPrestigeBonus());
        if (offeringDescEl) offeringDescEl.textContent = `Offering ${usedOfferings + 1} of ${maxOfferings}: Trade surplus Bones at the Manor altar for Magic Bones.`;
        if (offeringRewardEl) setHtmlIfChanged(offeringRewardEl, magicInlineHtml(`+${scaledTierMagic.toLocaleString()}`));
        if (offeringCostEl) {
          offeringCostEl.style.display = '';
          setHtmlIfChanged(offeringCostEl, boneInlineHtml(tier.bones.toLocaleString()));
        }
        if (offeringBtn) offeringBtn.disabled = state.bones < tier.bones;
      }
    }
    deps.syncManorOfferingModalUI();

    // Bone Vault UI sync
    const vaultLvl = Math.max(0, Math.min(BONE_VAULT_MAX_LEVEL, Math.floor(Number(state.boneVaultLevel) || 0)));
    const vaultBonus = getBoneVaultBonus(vaultLvl);
    const liveBoneCap = deps.getCurrentBoneCap();
    const boneVaultLevelStatus = document.getElementById('boneVaultLevelStatus');
    if (boneVaultLevelStatus) {
      const bonusLabel = vaultBonus > 0 ? `+${formatCompactBoneCap(vaultBonus)} Vault` : '+0 Vault';
      boneVaultLevelStatus.textContent = `Lv. ${vaultLvl} / ${BONE_VAULT_MAX_LEVEL} (${bonusLabel}) · Current Cap: ${formatCompactBoneCap(liveBoneCap)}`;
    }
    const btnUpgradeBoneVault = document.getElementById('btnUpgradeBoneVault') as HTMLButtonElement | null;
    const boneVaultBtnName = document.getElementById('boneVaultBtnName');
    const costUpgradeBoneVault = document.getElementById('costUpgradeBoneVault');
    if (btnUpgradeBoneVault) {
      if (vaultLvl >= BONE_VAULT_MAX_LEVEL) {
        if (boneVaultBtnName) boneVaultBtnName.textContent = 'Vault Maxed';
        if (costUpgradeBoneVault) costUpgradeBoneVault.style.display = 'none';
        btnUpgradeBoneVault.disabled = true;
      } else {
        const vaultCost = getBoneVaultUpgradeCost(vaultLvl, state.prestigeLevel);
        if (boneVaultBtnName) boneVaultBtnName.textContent = `Upgrade Lv. ${vaultLvl + 1}`;
        if (costUpgradeBoneVault) {
          costUpgradeBoneVault.style.display = '';
          setHtmlIfChanged(costUpgradeBoneVault, boneInlineHtml(formatCompactBoneCap(vaultCost)));
        }
        btnUpgradeBoneVault.disabled = state.bones < vaultCost;
      }
    }

    // Park Expansion (8x8) UI sync
    const expBoneCost = getPrestigeExpansionBoneCost(state.prestigeLevel);
    const expMagicCost = getPrestigeExpansionMagicCost(state.prestigeLevel);
    const parkGridSizeStatus = document.getElementById('parkGridSizeStatus');
    if (parkGridSizeStatus) {
      parkGridSizeStatus.textContent = state.parkExpanded
        ? '8×8 Unlocked (64 tiles) | 8 Max Pups | +15% Walk | +12 Cozy Floor'
        : '7×7 (49 tiles) | 6 Max Pups';
    }
    const btnExpandPark = document.getElementById('btnExpandPark') as HTMLButtonElement | null;
    if (btnExpandPark) {
      const nameSpan = btnExpandPark.querySelector('.btn-name');
      const costSpan = document.getElementById('costExpandPark');
      if (state.parkExpanded) {
        if (nameSpan) nameSpan.textContent = 'Watch Cutscene';
        if (costSpan) costSpan.style.display = 'none';
        btnExpandPark.disabled = false;
      } else {
        if (nameSpan) nameSpan.textContent = 'Expand Park';
        if (costSpan) {
          costSpan.style.display = '';
          setHtmlIfChanged(
            costSpan,
            `${boneInlineHtml(expBoneCost.toLocaleString())}${magicInlineHtml(`+ ${expMagicCost.toLocaleString()}`)}`
          );
        }
        btnExpandPark.disabled =
          state.bones < expBoneCost ||
          state.magicBones < expMagicCost;
      }
    }

    // Park Prestige card UI sync
    const prestigePreview = getPrestigePreview(state);
    const runTotalPct = Math.round(prestigePreview.runBonus.totalRunBonus * 100);
    const prestigeRankEl = document.getElementById('prestigeCurrentRank');
    if (prestigeRankEl) {
      prestigeRankEl.textContent = `Rank ★ ${prestigePreview.currentLevel}`;
    }
    const manorStatusEl = document.getElementById('prestigeManorStatus');
    if (manorStatusEl) {
      manorStatusEl.textContent = prestigePreview.eligibility.hasManor ? 'Ready' : 'Incomplete';
      manorStatusEl.classList.toggle('is-ready', prestigePreview.eligibility.hasManor);
      manorStatusEl.classList.toggle('is-incomplete', !prestigePreview.eligibility.hasManor);
    }
    const expandStatusEl = document.getElementById('prestigeExpandStatus');
    if (expandStatusEl) {
      expandStatusEl.textContent = prestigePreview.eligibility.hasExpansion ? 'Ready' : 'Incomplete';
      expandStatusEl.classList.toggle('is-ready', prestigePreview.eligibility.hasExpansion);
      expandStatusEl.classList.toggle('is-incomplete', !prestigePreview.eligibility.hasExpansion);
    }
    const happinessStatusEl = document.getElementById('prestigeHappinessStatus');
    if (happinessStatusEl) {
      const hasMaxMood = prestigePreview.eligibility.hasMaxHappiness;
      const capNow = Math.round(deps.getPackHappinessCap());
      const moodNow = Math.round(state.packHappiness || 0);
      happinessStatusEl.textContent = hasMaxMood
        ? 'Ready'
        : (capNow < 100 ? `Cap ${capNow}% / 100%` : `${moodNow}% / 100%`);
      happinessStatusEl.classList.toggle('is-ready', hasMaxMood);
      happinessStatusEl.classList.toggle('is-incomplete', !hasMaxMood);
    }
    const runPayoutLabelEl = document.getElementById('prestigeRunPayoutLabel');
    if (runPayoutLabelEl) {
      runPayoutLabelEl.textContent = `This Run: +${runTotalPct}%`;
    }
    deps.renderPrestigeLegacyList(
      document.getElementById('prestigeLegacyList'),
      prestigePreview.runBonus.milestones
    );
    const nextPreviewEl = document.getElementById('prestigeNextPreview');
    if (nextPreviewEl) {
      const nb = prestigePreview.nextBonuses;
      const shinyCapTag = nb.shinyBoost >= PRESTIGE_SHINY_BOOST_CAP - 1e-6 ? ' (MAX)' : '';
      nextPreviewEl.textContent = `After Prestige (★ ${prestigePreview.nextLevel}, +${runTotalPct}%): ${nb.boneMult.toFixed(2)}× Bones · ${nb.magicMult.toFixed(2)}× Magic · ${nb.xpMult.toFixed(2)}× XP · ${formatCompactBoneCap(nb.boneCap)} Base Cap · ${nb.shinyBoost.toFixed(2)}× Shiny${shinyCapTag} · Next Manor ${nb.nextManorMagicCost.toLocaleString()} Magic · Expand ${formatCompactBoneCap(nb.nextExpansionBoneCost)} + ${nb.nextExpansionMagicCost.toLocaleString()} Magic`;
    }
    const btnOpenPrestige = document.getElementById('btnOpenPrestigeModal') as HTMLButtonElement | null;
    const btnOpenPrestigeLabel = document.getElementById('btnOpenPrestigeLabel');
    const btnOpenPrestigeSub = document.getElementById('btnOpenPrestigeSub');
    if (btnOpenPrestige) {
      btnOpenPrestige.disabled = !prestigePreview.eligibility.canPrestige;
    }
    if (btnOpenPrestigeLabel) {
      btnOpenPrestigeLabel.textContent = prestigePreview.eligibility.canPrestige
        ? `Prestige to ★ ${prestigePreview.nextLevel}`
        : 'Prestige Park';
    }
    if (btnOpenPrestigeSub) {
      btnOpenPrestigeSub.textContent = prestigePreview.eligibility.canPrestige
        ? `+${runTotalPct}% · ${prestigePreview.shinyDogsToKeep.length} Shiny Kept`
        : 'Requires Milestones';
    }

    // Custom Ground Tiles UI sync
    const tileEntries = Object.values(state.tileMap || {});
    CUSTOM_TILE_STYLES.forEach(style => {
      const cfg = CUSTOM_TILE_CONFIG[style];
      const isUnlocked = Boolean(state.unlockedTiles?.[style]);
      const paintedCount = tileEntries.filter(v => v === style).length;

      const statusEl = document.getElementById(cfg.statusId);
      if (statusEl) {
        statusEl.textContent = isUnlocked
          ? `Unlocked | ${paintedCount} painted`
          : 'Locked | One-time unlock';
      }

      const btn = document.getElementById(cfg.btnId) as HTMLButtonElement | null;
      if (btn) {
        const nameSpan = btn.querySelector('.btn-name');
        const costSpan = btn.querySelector('.btn-cost') as HTMLElement | null;
        if (isUnlocked) {
          if (nameSpan) nameSpan.textContent = 'Paint';
          if (costSpan) costSpan.style.display = 'none';
          btn.disabled = false;
        } else {
          if (nameSpan) nameSpan.textContent = 'Unlock';
          if (costSpan) {
            costSpan.style.display = '';
            setHtmlIfChanged(costSpan, magicInlineHtml(cfg.cost.toLocaleString()));
          }
          btn.disabled = state.magicBones < cfg.cost;
        }
      }
    });

    const totalPaintedTiles = tileEntries.length;
    const countPaintedEl = document.getElementById('countPaintedTiles');
    if (countPaintedEl) countPaintedEl.textContent = String(totalPaintedTiles);
    const btnClearTiles = document.getElementById('btnClearTiles') as HTMLButtonElement | null;
    if (btnClearTiles) btnClearTiles.disabled = totalPaintedTiles === 0;

    deps.refreshTilePaintBar();

    const packRates = deps.getEstimatedPackRates();
    const trueBonesPerDig = state.roster.length > 0 ? packRates.avgBonesPerDig : deps.getEffectiveDigPower();
    const formattedTrueBones = Number.isInteger(trueBonesPerDig)
      ? trueBonesPerDig.toLocaleString()
      : trueBonesPerDig.toFixed(1);

    const bpsCountEl = document.getElementById('bpsCount');
    if (bpsCountEl) bpsCountEl.textContent = `avg ${formattedTrueBones}/dig`;

    deps.refreshToyBoostBadges();

    deps.refreshTreatButtonTimers();

    const statBonesPerMinEl = document.getElementById('statBonesPerMin');
    if (statBonesPerMinEl) {
      const formattedBpm = packRates.bonesPerMin >= 100
        ? Math.round(packRates.bonesPerMin).toLocaleString()
        : packRates.bonesPerMin.toFixed(1);
      setHtmlIfChanged(statBonesPerMinEl, boneInlineHtml(`~${formattedBpm}`));
    }
    const statMagicPerHourEl = document.getElementById('statMagicPerHour');
    if (statMagicPerHourEl) {
      const formattedMph = packRates.magicPerHour >= 10
        ? Math.round(packRates.magicPerHour).toLocaleString()
        : packRates.magicPerHour.toFixed(1);
      setHtmlIfChanged(statMagicPerHourEl, magicInlineHtml(`~${formattedMph}`));
    }
    const statDigPowerEl = document.getElementById('statDigPower');
    if (statDigPowerEl) statDigPowerEl.textContent = String(Number(deps.getEffectiveDigPower().toFixed(1)));
    const statSpeedEl = document.getElementById('statSpeed');
    if (statSpeedEl) statSpeedEl.textContent = `${deps.getDigMultiplier().toFixed(2)}x`;
    const packTraits = deps.getPackTraitBonuses();
    const statChanceEl = document.getElementById('statChance');
    if (statChanceEl) {
      const fullMoonMagic = isFullMoonDay() ? FULL_MOON_MAGIC_ADD : 0;
      const totalMagic = Math.min(
        MAX_MAGIC_CHANCE,
        state.magicChance +
          deps.getPerkMultipliers().magicBonus +
          decorBonuses.magicAdd +
          deps.getCurrentWeather().magicAdd +
          fullMoonMagic +
          deps.getPackHappinessInfo().magicAdd +
          packTraits.packMagicAura
      );
      const magicPct = Math.round(totalMagic * 1000) / 10;
      statChanceEl.textContent = `${Number.isInteger(magicPct) ? magicPct : magicPct.toFixed(1)}%`;
    }
    const lifetimeEl = document.getElementById('statLifetimeBones');
    if (lifetimeEl) {
      lifetimeEl.textContent = Math.floor(state.lifetimeBones).toLocaleString();
    }
    const formatPctStat = (val: number): string => {
      const pct = Math.round(val * 1000) / 10;
      return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
    };
    const decorBonusEl = document.getElementById('statDecorBonus');
    if (decorBonusEl) {
      const parts: string[] = [];
      if (decorBonuses.xpMult > 1) parts.push(`+${formatPctStat(decorBonuses.xpMult - 1)}% XP`);
      if (decorBonuses.magicAdd > 0) parts.push(magicInlineHtml(`+${formatPctStat(decorBonuses.magicAdd)}%`));
      if (decorBonuses.payoutMult > 1) parts.push(boneInlineHtml(`+${formatPctStat(decorBonuses.payoutMult - 1)}%`));
      if (decorBonuses.paceMult > 1) parts.push(`+${formatPctStat(decorBonuses.paceMult - 1)}% Pace`);
      setHtmlIfChanged(decorBonusEl, parts.length > 0 ? parts.join(' | ') : 'None yet');
    }
    const offlineRateEl = document.getElementById('statOfflineRate');
    if (offlineRateEl) {
      const totalOfflineRate = deps.getTotalOfflineRate();
      const offlinePct = Math.round(totalOfflineRate * 100);
      const capHours = Math.round(deps.getMaxOfflineSeconds() / 3600);
      offlineRateEl.textContent = totalOfflineRate >= MAX_TOTAL_OFFLINE_RATE
        ? `${offlinePct}% MAX (${capHours}h cap)`
        : `${offlinePct}% (${capHours}h cap)`;
    }
    const packAurasEl = document.getElementById('statPackAuras');
    if (packAurasEl) {
      const auraItems: string[] = [];
      const addAuraItem = (label: string, valHtml: string, atCap = false) => {
        auraItems.push(
          `<div class="pack-aura-item"><span class="pack-aura-label">${label}</span><strong>${valHtml}${atCap ? ' <em class="pack-aura-cap">MAX</em>' : ''}</strong></div>`
        );
      };
      if (packTraits.packBoneAura > 0) {
        addAuraItem('Bone Yield', boneInlineHtml(`+${formatPctStat(packTraits.packBoneAura)}%`), packTraits.packBoneAura >= PACK_AURA_CAPS.packBoneAura);
      }
      if (packTraits.packPaceAura > 0) {
        addAuraItem('Walk & Dig Pace', `+${formatPctStat(packTraits.packPaceAura)}%`, packTraits.packPaceAura >= PACK_AURA_CAPS.packPaceAura);
      }
      if (packTraits.packDigSpeedAura > 0) {
        addAuraItem('Dig Speed', `+${formatPctStat(packTraits.packDigSpeedAura)}%`, packTraits.packDigSpeedAura >= PACK_AURA_CAPS.packDigSpeedAura);
      }
      if (packTraits.packXpAura > 0) {
        addAuraItem('Pup XP', `+${formatPctStat(packTraits.packXpAura)}%`, packTraits.packXpAura >= PACK_AURA_CAPS.packXpAura);
      }
      if (packTraits.packRottweilerXpAura > 0) {
        addAuraItem('Rottweiler XP', `+${formatPctStat(packTraits.packRottweilerXpAura)}%`, packTraits.packRottweilerXpAura >= PACK_AURA_CAPS.packRottweilerXpAura);
      }
      if (packTraits.packMagicAura > 0) {
        addAuraItem('Magic Chance', magicInlineHtml(`+${formatPctStat(packTraits.packMagicAura)}%`), packTraits.packMagicAura >= PACK_AURA_CAPS.packMagicAura);
      }
      if (packTraits.packLuckyDigChance > 0) {
        addAuraItem(
          `Lucky Dig (${formatTraitMult(packTraits.packLuckyDigMult)}x)`,
          `${formatPctStat(packTraits.packLuckyDigChance)}%`,
          packTraits.packLuckyDigChance >= PACK_AURA_CAPS.packLuckyDigChance
        );
      }
      if (packTraits.packGrowthAura > 0) {
        addAuraItem('Pack Growth', `+${formatPctStat(packTraits.packGrowthAura)}%`, packTraits.packGrowthAura >= PACK_AURA_CAPS.packGrowthAura);
      }
      if (packTraits.packTreasureAura > 0) {
        addAuraItem('Treasure Odds', `+${formatPctStat(packTraits.packTreasureAura)}%`, packTraits.packTreasureAura >= PACK_AURA_CAPS.packTreasureAura);
      }
      if (packTraits.packPetXpAura > 0) {
        addAuraItem('Petting XP', `+${formatPctStat(packTraits.packPetXpAura)}%`, packTraits.packPetXpAura >= PACK_AURA_CAPS.packPetXpAura);
      }
      if (packTraits.cozyFloorAdd > 0) {
        addAuraItem('Cozy Mood Floor', `+${packTraits.cozyFloorAdd}`);
      }
      if (packTraits.moodDecayMult < 1) {
        addAuraItem('Mood Decay', `-${formatPctStat(1 - packTraits.moodDecayMult)}%`, packTraits.moodDecayMult <= PACK_AURA_CAPS.moodDecayFloorMult);
      }
      if (packTraits.offlineBonus > 0) {
        addAuraItem('Offline Earnings', `+${formatPctStat(packTraits.offlineBonus)}%`, deps.getTotalOfflineRate() >= MAX_TOTAL_OFFLINE_RATE);
      }
      if (packTraits.offlineMagicBonus > 0) {
        addAuraItem('Bonus Offline Magic', magicInlineHtml(`+${formatPctStat(packTraits.offlineMagicBonus)}%`), packTraits.offlineMagicBonus >= MAX_OFFLINE_MAGIC_BONUS);
      }
      setHtmlIfChanged(
        packAurasEl,
        auraItems.length > 0 ? auraItems.join('') : '<span class="pack-aura-empty">None active</span>'
      );
    }
    if (deps.isModalCurrentlyOpen('packAuraModal')) {
      deps.renderPackAuraReportModal();
    }
    if (deps.isModalCurrentlyOpen('decorReportModal')) {
      deps.renderDecorReportModal();
    }
    const statPrestigeLevelEl = document.getElementById('statPrestigeLevel');
    if (statPrestigeLevelEl) {
      statPrestigeLevelEl.textContent = `★ ${prestigeLevel}`;
    }
    const statPrestigeBonusesEl = document.getElementById('statPrestigeBonuses');
    if (statPrestigeBonusesEl) {
      const pBonus = deps.getCurrentPrestigeBonus();
      const pBone = getPrestigeBoneMult(pBonus);
      const pMagic = getPrestigeMagicMult(pBonus);
      const pXp = getPrestigeXpMult(pBonus);
      const pCap = formatCompactBoneCap(deps.getCurrentBoneCap());
      const pShiny = getPrestigeShinyBoost(pBonus);
      statPrestigeBonusesEl.textContent = prestigeLevel > 0 || pBonus > 0
        ? `${pBone.toFixed(2)}× Bones | ${pMagic.toFixed(2)}× Magic | ${pXp.toFixed(2)}× XP | ${pCap} Cap | ${pShiny.toFixed(2)}× Shiny`
        : `Base (${pCap} Cap)`;
    }
    const statWeeklyParkScoreEl = document.getElementById('statWeeklyParkScore');
    const statHighestParkScoreEl = document.getElementById('statHighestParkScore');
    if (statWeeklyParkScoreEl || statHighestParkScoreEl) {
      const liveScore = deps.getLiveParkScoreBreakdown();
      if (statWeeklyParkScoreEl) {
        statWeeklyParkScoreEl.textContent = `${liveScore.totalScore.toLocaleString()} / 1,000 (${liveScore.tier.shortName})`;
      }
      if (statHighestParkScoreEl) {
        const bestScore = Math.max(0, Math.round(Number(state.highestParkScore) || 0));
        const bestTier = getParkScoreTier(bestScore);
        const weekRange = state.highestParkScoreWeekKey ? ` • ${formatWeekRangeLabel(state.highestParkScoreWeekKey)}` : '';
        statHighestParkScoreEl.textContent =
          bestScore > 0
            ? `${bestScore.toLocaleString()} / 1,000 (${bestTier.shortName}${weekRange})`
            : '0 / 1,000';
      }
    }
    const startDateEl = document.getElementById('statStartDate');
    if (startDateEl) {
      const startTs = typeof state.startDate === 'number' && Number.isFinite(state.startDate) && state.startDate > 0
        ? state.startDate
        : Date.now();
      startDateEl.textContent = new Date(startTs).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    }
    const activeTimeEl = document.getElementById('statActiveTime');
    if (activeTimeEl) {
      activeTimeEl.textContent = formatActivePlayTime(state.activePlaySeconds);
    }

    deps.refreshWeatherHUD();
    deps.refreshMoodHUD();
    deps.refreshParkScoreHUD();

    deps.refreshTreatButtonStates();

    deps.refreshOpenRerollModal();

    deps.refreshGoalBadges();
    const goalsTabEl = document.getElementById('tab-goals');
    if (goalsTabEl && goalsTabEl.classList.contains('active') && gameModal && gameModal.style.display === 'flex') {
      deps.renderGoalsTab(false);
    }
  }

  function bindUI(): void {
    document.getElementById('btnOpenMenu')?.addEventListener('click', () => {
      deps.initAudio();
      dismissOnboardingHint();
      deps.cancelDecorPlacement();
      deps.stopTilePaintMode();
      deps.stopDecorMoveMode();
      openMenu('half');
      ensureRosterSubtabActive();
      updateUI();
      deps.renderRosterTab();
      deps.renderDogBoxTab();
      deps.notifyOnboarding('open_menu');
      deps.syncOnboardingUI();
    });

    bindReliableCloseButton(document.getElementById('btnCloseMenu'), closeMenu);

    drawerHandle?.addEventListener('pointerdown', (e: PointerEvent) => {
      if (!drawerWindow) return;
      isDrawerDragging = true;
      drawerDidMove = false;
      drawerStartY = e.clientY;
      drawerStartHeight = drawerWindow.getBoundingClientRect().height;
      drawerDraggedHeight = drawerStartHeight;
      drawerStartTime = performance.now();
      drawerCurrentDeltaY = 0;
      drawerDismissOffset = 0;
      drawerWindow.classList.add('is-dragging');
      try {
        drawerHandle.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    });

    drawerHandle?.addEventListener('pointermove', (e: PointerEvent) => {
      if (!isDrawerDragging || !drawerWindow) return;
      const dy = e.clientY - drawerStartY;
      drawerCurrentDeltaY = dy;
      if (Math.abs(dy) > 5) {
        drawerDidMove = true;
      }

      const { halfHeight, expandedHeight } = getDrawerSnapHeights();
      const rawTargetHeight = drawerStartHeight - dy;

      if (rawTargetHeight >= halfHeight) {
        const clampedHeight = rawTargetHeight > expandedHeight
          ? expandedHeight + (rawTargetHeight - expandedHeight) * 0.2
          : rawTargetHeight;
        drawerDraggedHeight = clampedHeight;
        drawerDismissOffset = 0;
        drawerWindow.style.height = `${Math.round(clampedHeight)}px`;
        drawerWindow.style.transform = '';
        updateDrawerCutoutClearance(clampedHeight);
      } else {
        drawerDraggedHeight = halfHeight;
        drawerDismissOffset = halfHeight - rawTargetHeight;
        drawerWindow.style.height = `${halfHeight}px`;
        drawerWindow.style.transform = `translateY(${Math.round(drawerDismissOffset)}px)`;
        updateDrawerCutoutClearance(halfHeight);
      }
    });

    function finishDrawerDrag(e: PointerEvent): void {
      if (!isDrawerDragging) return;
      isDrawerDragging = false;
      drawerWindow?.classList.remove('is-dragging');
      try {
        drawerHandle?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      const elapsedMs = Math.max(16, performance.now() - drawerStartTime);
      const velocityY = drawerCurrentDeltaY / elapsedMs;
      const { halfHeight, expandedHeight } = getDrawerSnapHeights();

      if (!drawerDidMove) {
        applyDrawerSnap(drawerSnapState === 'expanded' ? 'half' : 'expanded');
      } else if (drawerDismissOffset > 80 || (velocityY > 0.65 && drawerDismissOffset > 18)) {
        closeMenu();
      } else if (velocityY > 0.42 && drawerDismissOffset === 0) {
        applyDrawerSnap('half');
      } else if (velocityY < -0.42 || drawerDraggedHeight > (halfHeight + expandedHeight) * 0.5) {
        applyDrawerSnap('expanded');
      } else {
        applyDrawerSnap('half');
      }

      drawerCurrentDeltaY = 0;
      drawerDismissOffset = 0;
    }

    drawerHandle?.addEventListener('pointerup', finishDrawerDrag);
    drawerHandle?.addEventListener('pointercancel', finishDrawerDrag);
    drawerHandle?.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        applyDrawerSnap(drawerSnapState === 'expanded' ? 'half' : 'expanded');
      }
    });

    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

        btn.classList.add('active');
        const tabId = btn.dataset.tab;
        if (tabId) {
          document.getElementById(tabId)?.classList.add('active');
        }
        const modalBody = gameModal?.querySelector<HTMLElement>('.modal-body');
        if (modalBody) modalBody.scrollTop = 0;
        updateUI();
        if (tabId === 'tab-roster') {
          ensureRosterSubtabActive();
          deps.renderRosterTab();
          deps.renderDogBoxTab();
        } else {
          deps.hideRetireNotice();
          deps.hideDogBoxNotice();
        }
        if (tabId === 'tab-goals') {
          deps.renderGoalsTab(true);
        }
        const tabEventMap: Record<string, OnboardingEventType> = {
          'tab-roster': 'visit_tab_roster',
          'tab-dogs': 'visit_tab_dogs',
          'tab-toys': 'visit_tab_toys',
          'tab-treats': 'visit_tab_treats',
          'tab-perks': 'visit_tab_perks',
          'tab-decor': 'visit_tab_decor',
          'tab-goals': 'visit_tab_goals'
        };
        if (tabId && tabEventMap[tabId]) {
          deps.notifyOnboarding(tabEventMap[tabId]);
        }
        deps.syncOnboardingUI();
      });
    });

    rosterSubtabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        deps.initAudio();
        const target = btn.dataset.rosterSubtab === 'roster-sub-box' ? 'roster-sub-box' : 'roster-sub-pack';
        setActiveRosterSubtab(target);
        if (target === 'roster-sub-box') {
          deps.notifyOnboarding('open_dog_box');
        }
        deps.syncOnboardingUI();
      });
    });

    document.getElementById('onboardingHint')?.addEventListener('click', () => {
      dismissOnboardingHint();
    });
  }

  return {
    gameModal,
    drawerWindow,
    tabBtns,
    addFloatingText,
    invalidateCurrencyPillAnchors,
    getCurrencyPillAnchor,
    isSplashOverlayOpaque,
    isAnyFullScreenModalOpen,
    syncRootBackgroundColor,
    onSkyColorUpdated,
    bindReliableCloseButton,
    applyDrawerSnap,
    syncDrawerAfterResize,
    syncDrawerAfterSettle,
    openMenu,
    closeMenu,
    setActiveRosterSubtab,
    ensureRosterSubtabActive,
    dismissOnboardingHint,
    updateCurrencyHudFast,
    scheduleDeferredUIUpdate,
    isDirtyUiPending: () => dirtyUiPending,
    getLastCoalescedUiFlushAt: () => lastCoalescedUiFlushAt,
    getLoopUiElements: () => ({
      gameModal,
      cachedActiveTimeEl,
      cachedGoalsTabEl,
      cachedRosterTabEl
    }),
    updateUI,
    bindUI
  };
}
