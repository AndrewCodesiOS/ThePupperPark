import { FULL_MOON_BONE_MULT, FULL_MOON_MAGIC_ADD, isFullMoonDay, type WeatherId } from '../weather';
import { computeManualTapBones, getPrestigeBoneMult, scaleMagicDrop } from '../economy';
import {
  BASE_TILE_H,
  BASE_TILE_W,
  DecorRotation,
  GameState,
  MAX_MAGIC_CHANCE,
  PlacedDecor,
  getBreedTrait
} from '../state/gameState';
import { isRotatableDecor, normalizeDecorRotation } from '../decorPalettes';
import type { AudioSfxApi } from './GameAudioController';
import type { ParkExpansionCutscene } from '../render/expansionCutscene';
import type { DogEntity } from '../sim/dogEntity';
import type { DroppedBoneItem, FloatingTextIcon, ParticleItem } from '../sim/simTypes';
import type { TileRippleItem } from './GameRendering';
import type { DecorBonusesResult } from './EconomyController';
import type { OnboardingEventType } from '../onboarding';
import type { DailyGoalMetric } from '../goals';
import {
  KONG_TAP_MAGIC_COOLDOWN_MS,
  MANUAL_TAP_COOLDOWN_MS,
  MANUAL_TAP_MAGIC_COOLDOWN_MS,
  MAX_CAMERA_VELOCITY,
  MAX_USER_ZOOM,
  MIN_PINCH_DIST,
  MIN_USER_ZOOM
} from './parkConfig';

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    App?: {
      addListener?: (
        eventName: string,
        callback: (data?: { canGoBack?: boolean }) => void
      ) => void;
      exitApp?: () => void;
    };
  };
}

export interface ViewportSnapshot {
  viewportW: number;
  viewportH: number;
  lastVisibleH: number;
  lastDpr: number;
  originX: number;
  originY: number;
  baseOriginY: number;
  editModeOriginOffsetY: number;
  cameraAngle: number;
}

export interface HoldIndicatorSnapshot {
  active: boolean;
  startTime: number;
  duration: number;
  x: number;
  y: number;
}

export interface GameInputDeps {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  getState: () => GameState;
  getDogs: () => DogEntity[];
  getParticles: () => ParticleItem[];
  getTileRipples: () => TileRippleItem[];
  getDroppedBones: () => DroppedBoneItem[];
  getExpansionCutscene: () => ParkExpansionCutscene;
  isAnyCutsceneActive: () => boolean;
  skipActiveCutscene: () => void;
  getDevicePwaInfo: () => { isAppleTouchDevice: boolean; isStandalonePwa: boolean };
  sfx: AudioSfxApi;
  initAudio: () => void;
  getScreenPan: (screenX: number) => number;
  getGridSize: () => number;
  getCurrentWeather: () => { id: WeatherId; boneMult: number; magicAdd: number };
  getEffectiveDigPower: () => number;
  getActiveCupMult: () => number;
  getActiveFreeSnapsMult: () => number;
  getCurrentPrestigeBonus: () => number;
  getPackHappinessInfo: () => { boneMult: number; magicAdd: number };
  getDecorBonuses: () => DecorBonusesResult;
  getPerkMultipliers: () => { magicBonus: number; boneMult: number };
  getPackTraitBonuses: () => { packMagicAura: number };
  recordWeatherExperience: (weatherId: WeatherId, nowMs?: number) => boolean;
  addPackHappiness: (amount: number) => void;
  addFloatingText: (
    x: number,
    y: number,
    text: string,
    color?: string,
    align?: CanvasTextAlign,
    icon?: FloatingTextIcon
  ) => void;
  invalidateCurrencyPillAnchors: () => void;
  syncDrawerAfterResize: (isEditableTarget: (target: EventTarget | null) => boolean) => void;
  syncDrawerAfterSettle: () => void;
  dismissOnboardingHint: () => void;
  gatherPackAt: (gx: number, gy: number, clickX: number, clickY: number) => void;
  getSelectedDecorColor: (type: PlacedDecor['type']) => string;
  resolvePlacementAnchor: (
    type: PlacedDecor['type'],
    gx: number,
    gy: number,
    ignoreIndex?: number,
    rotation?: DecorRotation,
    color?: string
  ) => { ok: true; gx: number; gy: number } | { ok: false; gx: number; gy: number; reason: string };
  getDecorFootprint: (
    type: PlacedDecor['type'],
    gx: number,
    gy: number,
    rotation?: DecorRotation
  ) => Array<{ gx: number; gy: number }>;
  invalidateNavCache: () => void;
  nudgeEntitiesOutsideObstacles: () => void;
  triggerParkSignBounce: () => void;
  cancelDecorPlacement: () => void;
  handleDecorMoveTapAt: (gx: number, gy: number) => void;
  paintTileAtScreenPos: (clientX: number, clientY: number) => boolean;
  hasGrandDoghousePlaced: () => boolean;
  openManorOfferingModal: () => void;
  showParkArrivalBanner: (force?: boolean) => void;
  recordDailyProgress: (metric: DailyGoalMetric, amount: number, isMaxValue?: boolean) => void;
  refreshGoalBadges: () => void;
  notifyOnboarding: (event: OnboardingEventType) => void;
  syncOnboardingUI: (checkDiscovery?: boolean) => void;
  updateUI: (forceFull?: boolean) => void;
  saveGame: () => void;
  requestSave: () => void;
  // Back navigation & modal/popover dismissal hooks
  getPopovers: () => {
    parkScorePopoverEl: HTMLElement | null;
    moodPopoverEl: HTMLElement | null;
    weatherPopoverEl: HTMLElement | null;
  };
  closeParkScorePopover: () => void;
  closeMoodPopover: () => void;
  closeWeatherPopover: () => void;
  isModalCurrentlyOpen: (modalId: string) => boolean;
  claimPendingWeeklyScoreReward: () => void;
  getCurrentIntroStep: () => number;
  showIntroStep: (step: 1 | 2 | 3) => void;
  commitIntroSelectionAndOpenGuide: (openGuide: boolean) => void;
  closeHelpModal: () => void;
  getSimpleModals: () => {
    resetConfirmModal: HTMLElement | null;
    clearTilesConfirmModal: HTMLElement | null;
    gameModal: HTMLElement | null;
  };
  closeRetireConfirmModal: () => void;
  closeToBoxConfirmModal: () => void;
  closeTreasureInspector: () => void;
  closeRerollModal: () => void;
  closePresetEditModal: () => void;
  closeDogManageModal: () => void;
  closePackAuraModal: () => void;
  closeDecorReportModal: () => void;
  closePrestigeModal: () => void;
  closeManorOfferingModal: () => void;
  closeOfflineModal: () => void;
  isParkPresetsOpen: () => boolean;
  closeParkPresets: () => void;
  deselectMovingDecor: () => void;
  stopDecorMoveMode: () => void;
  stopTilePaintMode: () => void;
  closeMenu: () => void;
}

export interface GameInputController {
  isNativeCapacitor: boolean;
  isEditableTarget: (target: EventTarget | null) => boolean;
  isAsymmetricPortraitSideInset: () => boolean;
  getViewportW: () => number;
  getViewportH: () => number;
  getViewport: () => { w: number; h: number };
  getViewportSnapshot: () => ViewportSnapshot;
  getCameraAngle: () => number;
  setCameraAngle: (angle: number) => void;
  getCameraVelocity: () => number;
  setCameraVelocity: (vel: number) => void;
  getUserZoom: () => number;
  setUserZoom: (zoom: number) => void;
  setCameraState: (next: { cameraAngle?: number; userZoom?: number; cameraVelocity?: number }) => void;
  setCutsceneShake: (x: number, y: number) => void;
  setEditOriginState: (nextEditOffset: number, nextOriginY: number) => void;
  isRotating: () => boolean;
  getActivePointerCount: () => number;
  getHoldIndicator: () => HoldIndicatorSnapshot;
  getScale: () => number;
  getTileW: () => number;
  getTileH: () => number;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  getGridVectorScreenX: (dgx: number, dgy: number) => number;
  getGridVectorScreenY: (dgx: number, dgy: number) => number;
  screenToGrid: (sx: number, sy: number) => { gx: number; gy: number };
  clampTileIndex: (val: number) => number;
  getCenteredTilePos: (gx: number, gy: number) => { x: number; y: number };
  clampUserZoom: (z: number) => number;
  resetPhantomScroll: () => void;
  resize: (force?: boolean) => void;
  scheduleResize: () => void;
  scheduleViewportSettle: () => void;
  scheduleOrientationResize: () => void;
  resetCanvasGestureState: (zeroVelocity?: boolean) => void;
  handleAndroidBackNavigation: () => boolean;
  bindEvents: () => void;
}

export function createGameInputController(deps: GameInputDeps): GameInputController {
  const { canvas, ctx } = deps;

  let viewportW = 360;
  let viewportH = 640;
  let originX = 0;
  let originY = 0;
  let baseOriginY = 0;
  let editModeOriginOffsetY = 0;
  let cameraAngle = 0;
  let cameraVelocity = 0;
  let userZoom = 1;
  let autoFitScale = 1;
  let cutsceneShakeX = 0;
  let cutsceneShakeY = 0;

  let lastManualGrassTapAt = 0;
  let lastKongTapMagicAt = 0;
  let lastManualTapMagicAt = 0;

  let safeInsetProbeEl: HTMLDivElement | null = null;
  let viewportLvhProbeEl: HTMLDivElement | null = null;
  let viewportFixedProbeEl: HTMLDivElement | null = null;
  let isAsymmetricPortraitSideInsetState = false;

  let orientationRecoveryTimers: number[] = [];
  let viewportSettleTimers: number[] = [];
  let resizeRafId: number | null = null;
  let lastAppliedAppWidth = '';
  let lastAppliedAppHeight = '';
  let lastViewportW = 0;
  let lastViewportH = 0;
  let lastVisibleH = 0;
  let lastDpr = 0;

  let cachedCamTrigAngle = Number.NaN;
  let cachedCamCos = 1;
  let cachedCamSin = 0;

  // Reusable per-frame snapshot objects to avoid unnecessary allocations in the render loop
  const viewportSnapshot: ViewportSnapshot = {
    viewportW: 360,
    viewportH: 640,
    lastVisibleH: 0,
    lastDpr: 0,
    originX: 0,
    originY: 0,
    baseOriginY: 0,
    editModeOriginOffsetY: 0,
    cameraAngle: 0
  };

  // Multi-touch pointer tracking for pinch-to-zoom + drag rotation + tap + hold whistle
  const activePointers = new Map<number, { x: number; y: number }>();
  let pinchPointerIds: [number, number] | null = null;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let hadMultiTouchInGesture = false;

  let isRotatingState = false;
  let rotatingPointerId: number | null = null;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let lastRotateTime = 0;
  let dragTotalDist = 0;
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let holdStartTime = 0;
  let holdPosition = { x: 0, y: 0 };
  const HOLD_DURATION = 900;
  let lastPointerDownAt = 0;

  const holdIndicatorSnapshot: HoldIndicatorSnapshot = {
    active: false,
    startTime: 0,
    duration: HOLD_DURATION,
    x: 0,
    y: 0
  };

  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  const isNativeCapacitor = Boolean(
    cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()
  );

  function getScale(): number {
    return autoFitScale * userZoom;
  }

  function getTileW(): number {
    return BASE_TILE_W * getScale();
  }

  function getTileH(): number {
    return BASE_TILE_H * getScale();
  }

  function ensureViewportProbes(): void {
    if (!document.body) return;
    if (!safeInsetProbeEl) {
      safeInsetProbeEl = document.createElement('div');
      safeInsetProbeEl.className = 'safe-inset-probe';
      safeInsetProbeEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(safeInsetProbeEl);
    }
    if (!viewportLvhProbeEl) {
      viewportLvhProbeEl = document.createElement('div');
      viewportLvhProbeEl.className = 'viewport-lvh-probe';
      viewportLvhProbeEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(viewportLvhProbeEl);
    }
    if (!viewportFixedProbeEl) {
      viewportFixedProbeEl = document.createElement('div');
      viewportFixedProbeEl.className = 'viewport-fixed-probe';
      viewportFixedProbeEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(viewportFixedProbeEl);
    }
  }

  function measureSafeInsets(): { top: number; right: number; bottom: number; left: number } {
    ensureViewportProbes();
    if (!safeInsetProbeEl || typeof window.getComputedStyle !== 'function') {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    }
    const cs = window.getComputedStyle(safeInsetProbeEl);
    return {
      top: parseFloat(cs.paddingTop) || 0,
      right: parseFloat(cs.paddingRight) || 0,
      bottom: parseFloat(cs.paddingBottom) || 0,
      left: parseFloat(cs.paddingLeft) || 0
    };
  }

  function measureCssViewportBounds(): { lvwW: number; lvhH: number; fixedW: number; fixedH: number } {
    ensureViewportProbes();
    const lvhRect = viewportLvhProbeEl ? viewportLvhProbeEl.getBoundingClientRect() : null;
    const fixedRect = viewportFixedProbeEl ? viewportFixedProbeEl.getBoundingClientRect() : null;
    return {
      lvwW: lvhRect ? Math.round(lvhRect.width || 0) : 0,
      lvhH: lvhRect ? Math.round(lvhRect.height || 0) : 0,
      fixedW: fixedRect ? Math.round(fixedRect.width || 0) : 0,
      fixedH: fixedRect ? Math.round(fixedRect.height || 0) : 0
    };
  }

  function syncAsymmetricSafeAreaMode(width: number, height: number): boolean {
    const sideInsets = measureSafeInsets();
    const next = height > width && Math.abs(sideInsets.right - sideInsets.left) >= 20;
    const changed = next !== isAsymmetricPortraitSideInsetState;
    isAsymmetricPortraitSideInsetState = next;
    document.documentElement.classList.toggle('asymmetric-side-safe-area', next);
    return changed;
  }

  function getViewportSize(): { width: number; height: number; visibleHeight: number } {
    const { isAppleTouchDevice, isStandalonePwa } = deps.getDevicePwaInfo();
    const docEl = document.documentElement;
    const winW = window.innerWidth || (docEl ? docEl.clientWidth : 0) || 360;
    const winH = window.innerHeight || (docEl ? docEl.clientHeight : 0) || 640;
    const activeTag = document.activeElement?.tagName;
    const isInputFocused = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
    const isPageZoomed = Boolean(window.visualViewport && window.visualViewport.scale > 1.02);
    const vvW = (!isInputFocused && !isPageZoomed && window.visualViewport && window.visualViewport.width > 0)
      ? window.visualViewport.width
      : winW;
    const vvH = (!isInputFocused && !isPageZoomed && window.visualViewport && window.visualViewport.height > 0)
      ? window.visualViewport.height
      : winH;
    const { lvwW, lvhH, fixedW, fixedH } = measureCssViewportBounds();

    // In regular mobile browsers, match the true visible viewport without overflowing behind browser chrome.
    // In standalone/fullscreen PWA mode, include CSS 100lvw/100lvh so the live canvas fills edge-to-edge
    // through side/bottom safe areas whenever WebKit exposes the full screen bounds.
    const fullW = isStandalonePwa
      ? Math.max(winW, vvW, fixedW, lvwW)
      : Math.max(winW, vvW, fixedW);
    let fullH = isStandalonePwa
      ? Math.max(winH, vvH, fixedH, lvhH)
      : Math.max(winH, vvH, fixedH);

    // Additional iOS/iPadOS standalone fallback when WebKit reports innerHeight and 100lvh
    // shorter than the physical screen height by the status-bar/home-indicator safe area.
    if (isAppleTouchDevice && isStandalonePwa && window.screen) {
      const screenShort = Math.min(window.screen.width || 0, window.screen.height || 0);
      const screenLong = Math.max(window.screen.width || 0, window.screen.height || 0);
      if (screenShort > 0 && screenLong > 0) {
        const isLandscape = fullW > winH;
        const expectedW = isLandscape ? screenLong : screenShort;
        const expectedH = isLandscape ? screenShort : screenLong;
        const widthMatchesFullscreen = Math.abs(fullW - expectedW) <= 16;
        const gap = expectedH - fullH;
        if (widthMatchesFullscreen && gap >= -2 && gap <= 120) {
          fullH = expectedH;
        }
      }
    }

    const width = Math.max(240, Math.round(fullW));
    const height = Math.max(240, Math.round(fullH));
    const visibleHeight = (isInputFocused || isPageZoomed)
      ? height
      : Math.max(240, Math.min(height, Math.round(Math.max(vvH, fullH))));
    return { width, height, visibleHeight };
  }

  function resetPhantomScroll(): void {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
    if (window.scrollX !== 0 || window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
    if (document.documentElement.scrollTop !== 0) document.documentElement.scrollTop = 0;
    if (document.body.scrollTop !== 0) document.body.scrollTop = 0;
  }

  function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
  }

  function resize(force = false): void {
    let { width, height, visibleHeight } = getViewportSize();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let desiredAppWidth = `${width}px`;
    let desiredAppHeight = `${height}px`;

    if (lastAppliedAppWidth !== desiredAppWidth) {
      lastAppliedAppWidth = desiredAppWidth;
      document.documentElement.style.setProperty('--app-width', desiredAppWidth);
    }
    if (lastAppliedAppHeight !== desiredAppHeight) {
      lastAppliedAppHeight = desiredAppHeight;
      document.documentElement.style.setProperty('--app-height', desiredAppHeight);
    }

    // Always match the 2D canvas drawing buffer to its actual rendered CSS box (both width & height)
    // so transient WebKit resume/fold/orientation sizing can never stretch or scrunch the canvas.
    const canvasRect = canvas.getBoundingClientRect();
    const canvasBoxW = Math.round(canvasRect.width || 0);
    const canvasBoxH = Math.ceil(canvasRect.height || 0);
    if (canvasBoxW >= 240 && Math.abs(canvasBoxW - width) >= 1) {
      width = canvasBoxW;
      if (canvasBoxW > parseInt(desiredAppWidth, 10) && canvasBoxW - parseInt(desiredAppWidth, 10) <= 140) {
        desiredAppWidth = `${width}px`;
        if (lastAppliedAppWidth !== desiredAppWidth) {
          lastAppliedAppWidth = desiredAppWidth;
          document.documentElement.style.setProperty('--app-width', desiredAppWidth);
        }
      }
    }
    if (canvasBoxH >= 240 && canvasBoxH !== height) {
      height = canvasBoxH;
      visibleHeight = Math.min(height, Math.max(240, Math.round(Math.max(visibleHeight, canvasBoxH))));
      if (canvasBoxH > parseInt(desiredAppHeight, 10) && canvasBoxH - parseInt(desiredAppHeight, 10) <= 140) {
        desiredAppHeight = `${height}px`;
        if (lastAppliedAppHeight !== desiredAppHeight) {
          lastAppliedAppHeight = desiredAppHeight;
          document.documentElement.style.setProperty('--app-height', desiredAppHeight);
        }
      }
    }

    const asymmetricModeChanged = syncAsymmetricSafeAreaMode(width, height);

    if (
      !force &&
      !asymmetricModeChanged &&
      width === lastViewportW &&
      height === lastViewportH &&
      visibleHeight === lastVisibleH &&
      dpr === lastDpr &&
      canvas.width === Math.round(width * dpr) &&
      canvas.height === Math.round(height * dpr)
    ) {
      return;
    }

    lastViewportW = width;
    lastViewportH = height;
    lastVisibleH = visibleHeight;
    lastDpr = dpr;

    viewportW = width;
    viewportH = height;
    const targetCanvasW = Math.round(width * dpr);
    const targetCanvasH = Math.round(height * dpr);
    if (canvas.width !== targetCanvasW || canvas.height !== targetCanvasH) {
      canvas.width = targetCanvasW;
      canvas.height = targetCanvasH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Auto-fit the active isometric island (7x7 or 8x8) comfortably inside narrow portrait or wide landscape screens
    const gridSize = deps.getGridSize();
    const fitW = (width - 28) / (gridSize * BASE_TILE_W * 1.05);
    const fitH = (visibleHeight - 150) / (gridSize * BASE_TILE_H * 1.45);
    autoFitScale = Math.max(0.40, Math.min(1.15, Math.min(fitW, fitH)));

    originX = viewportW / 2;
    baseOriginY = visibleHeight / 2 + 8;
    originY = baseOriginY - editModeOriginOffsetY;
    deps.invalidateCurrencyPillAnchors();
    deps.syncDrawerAfterResize(isEditableTarget);
  }

  function scheduleResize(): void {
    if (resizeRafId !== null) return;
    resizeRafId = window.requestAnimationFrame(() => {
      resizeRafId = null;
      resize();
    });
  }

  function scheduleViewportSettle(): void {
    viewportSettleTimers.forEach(id => window.clearTimeout(id));
    viewportSettleTimers = [];
    const settle = (): void => {
      resetPhantomScroll();
      resize();
      deps.syncDrawerAfterSettle();
    };
    window.requestAnimationFrame(settle);
    viewportSettleTimers.push(window.setTimeout(settle, 100));
    viewportSettleTimers.push(window.setTimeout(settle, 280));
    viewportSettleTimers.push(window.setTimeout(settle, 600));
  }

  function scheduleOrientationResize(): void {
    orientationRecoveryTimers.forEach(id => window.clearTimeout(id));
    orientationRecoveryTimers = [];
    resetPhantomScroll();
    resize(true);
    const recover = (): void => {
      resetPhantomScroll();
      resize();
      deps.syncDrawerAfterSettle();
    };
    orientationRecoveryTimers.push(window.setTimeout(recover, 120));
    orientationRecoveryTimers.push(window.setTimeout(recover, 300));
    orientationRecoveryTimers.push(window.setTimeout(recover, 550));
  }

  function syncCameraTrig(): void {
    if (cachedCamTrigAngle !== cameraAngle) {
      cachedCamTrigAngle = cameraAngle;
      cachedCamCos = Math.cos(cameraAngle);
      cachedCamSin = Math.sin(cameraAngle);
    }
  }

  function gridToScreen(gx: number, gy: number): { x: number; y: number } {
    const gridSize = deps.getGridSize();
    const expansionCutscene = deps.getExpansionCutscene();
    const centerCoord = expansionCutscene.isActive()
      ? expansionCutscene.getGridCenterCoordinate()
      : gridSize / 2;
    const cx = centerCoord;
    const cy = centerCoord;

    const relX = gx - cx;
    const relY = gy - cy;

    syncCameraTrig();
    const rotX = relX * cachedCamCos - relY * cachedCamSin;
    const rotY = relX * cachedCamSin + relY * cachedCamCos;

    const tw = getTileW();
    const th = getTileH();

    return {
      x: originX + cutsceneShakeX + (rotX - rotY) * (tw / 2),
      y: originY + cutsceneShakeY + (rotX + rotY) * (th / 2)
    };
  }

  function getGridVectorScreenX(dgx: number, dgy: number): number {
    syncCameraTrig();
    const rotX = dgx * cachedCamCos - dgy * cachedCamSin;
    const rotY = dgx * cachedCamSin + dgy * cachedCamCos;
    return rotX - rotY;
  }

  function getGridVectorScreenY(dgx: number, dgy: number): number {
    syncCameraTrig();
    const rotX = dgx * cachedCamCos - dgy * cachedCamSin;
    const rotY = dgx * cachedCamSin + dgy * cachedCamCos;
    return rotX + rotY;
  }

  function screenToGrid(sx: number, sy: number): { gx: number; gy: number } {
    const dx = sx - originX;
    const dy = sy - originY;
    const tw = getTileW();
    const th = getTileH();

    const isoX = dx / (tw / 2);
    const isoY = dy / (th / 2);

    const rotX = (isoX + isoY) / 2;
    const rotY = (isoY - isoX) / 2;

    const cosA = Math.cos(-cameraAngle);
    const sinA = Math.sin(-cameraAngle);
    const relX = rotX * cosA - rotY * sinA;
    const relY = rotX * sinA + rotY * cosA;

    const gridSize = deps.getGridSize();
    const cx = gridSize / 2;
    const cy = gridSize / 2;

    return {
      gx: relX + cx,
      gy: relY + cy
    };
  }

  function clampTileIndex(val: number): number {
    return Math.max(0, Math.min(deps.getGridSize() - 1, Math.floor(val)));
  }

  function getCenteredTilePos(gx: number, gy: number): { x: number; y: number } {
    return gridToScreen(clampTileIndex(gx) + 0.5, clampTileIndex(gy) + 0.5);
  }

  function clampUserZoom(z: number): number {
    if (!Number.isFinite(z)) return 1;
    return Math.max(MIN_USER_ZOOM, Math.min(MAX_USER_ZOOM, z));
  }

  function clearHoldTimer(): void {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
  }

  function resetCanvasGestureState(zeroVelocity = true): void {
    activePointers.clear();
    pinchPointerIds = null;
    pinchStartDist = 0;
    hadMultiTouchInGesture = false;
    isRotatingState = false;
    rotatingPointerId = null;
    clearHoldTimer();
    if (zeroVelocity) {
      cameraVelocity = 0;
    }
  }

  function syncPinchAnchor(): boolean {
    if (activePointers.size < 2) {
      pinchPointerIds = null;
      pinchStartDist = 0;
      return false;
    }
    const entries = Array.from(activePointers.entries());
    const [idA, ptA] = entries[0];
    const [idB, ptB] = entries[1];
    pinchPointerIds = [idA, idB];
    const dist = Math.hypot(ptB.x - ptA.x, ptB.y - ptA.y);
    pinchStartDist = dist >= MIN_PINCH_DIST ? dist : 0;
    pinchStartZoom = userZoom;
    return true;
  }

  function clearPointer(e: PointerEvent): boolean {
    const wasMultiTouch = hadMultiTouchInGesture;
    activePointers.delete(e.pointerId);
    if (e.pointerId === rotatingPointerId) {
      rotatingPointerId = null;
      isRotatingState = false;
    }
    if (activePointers.size < 2) {
      pinchPointerIds = null;
      pinchStartDist = 0;
    } else if (
      pinchPointerIds &&
      (pinchPointerIds[0] === e.pointerId || pinchPointerIds[1] === e.pointerId)
    ) {
      syncPinchAnchor();
    }
    if (activePointers.size === 0) {
      hadMultiTouchInGesture = false;
    }
    return wasMultiTouch;
  }

  function handleAndroidBackNavigation(): boolean {
    if (deps.isAnyCutsceneActive()) {
      deps.skipActiveCutscene();
      return true;
    }
    const { parkScorePopoverEl, moodPopoverEl, weatherPopoverEl } = deps.getPopovers();
    if (parkScorePopoverEl && parkScorePopoverEl.style.display !== 'none') {
      deps.closeParkScorePopover();
      return true;
    }
    if (moodPopoverEl && moodPopoverEl.style.display !== 'none') {
      deps.closeMoodPopover();
      return true;
    }
    if (weatherPopoverEl && weatherPopoverEl.style.display !== 'none') {
      deps.closeWeatherPopover();
      return true;
    }
    if (deps.isModalCurrentlyOpen('weeklyScoreModal')) {
      deps.claimPendingWeeklyScoreReward();
      return true;
    }
    if (deps.isModalCurrentlyOpen('introModal')) {
      const introStep = deps.getCurrentIntroStep();
      if (introStep === 3) {
        deps.showIntroStep(2);
      } else if (introStep === 2) {
        deps.showIntroStep(1);
      } else {
        deps.commitIntroSelectionAndOpenGuide(false);
      }
      return true;
    }
    if (deps.isModalCurrentlyOpen('helpModal')) {
      deps.closeHelpModal();
      return true;
    }
    const { resetConfirmModal, clearTilesConfirmModal, gameModal } = deps.getSimpleModals();
    if (deps.isModalCurrentlyOpen('resetConfirmModal') && resetConfirmModal) {
      resetConfirmModal.style.display = 'none';
      return true;
    }
    if (deps.isModalCurrentlyOpen('clearTilesConfirmModal') && clearTilesConfirmModal) {
      clearTilesConfirmModal.style.display = 'none';
      return true;
    }
    if (deps.isModalCurrentlyOpen('retireConfirmModal')) {
      deps.closeRetireConfirmModal();
      return true;
    }
    if (deps.isModalCurrentlyOpen('toBoxConfirmModal')) {
      deps.closeToBoxConfirmModal();
      return true;
    }
    if (deps.isModalCurrentlyOpen('treasureInspectModal')) {
      deps.closeTreasureInspector();
      return true;
    }
    if (deps.isModalCurrentlyOpen('rerollModal')) {
      deps.closeRerollModal();
      return true;
    }
    if (deps.isModalCurrentlyOpen('presetEditModal')) {
      deps.closePresetEditModal();
      return true;
    }
    if (deps.isModalCurrentlyOpen('dogManageModal')) {
      deps.closeDogManageModal();
      return true;
    }
    if (deps.isModalCurrentlyOpen('packAuraModal')) {
      deps.closePackAuraModal();
      return true;
    }
    if (deps.isModalCurrentlyOpen('decorReportModal')) {
      deps.closeDecorReportModal();
      return true;
    }
    if (deps.isModalCurrentlyOpen('prestigeModal')) {
      deps.closePrestigeModal();
      return true;
    }
    if (deps.isModalCurrentlyOpen('manorOfferingModal')) {
      deps.closeManorOfferingModal();
      return true;
    }
    const boneCapModal = document.getElementById('boneCapModal');
    if (deps.isModalCurrentlyOpen('boneCapModal') && boneCapModal) {
      boneCapModal.style.display = 'none';
      return true;
    }
    if (deps.isModalCurrentlyOpen('offlineModal')) {
      deps.closeOfflineModal();
      return true;
    }
    const state = deps.getState();
    if (state.isPlacingDecor) {
      deps.cancelDecorPlacement();
      return true;
    }
    if (state.isMovingDecor) {
      if (deps.isParkPresetsOpen()) {
        deps.closeParkPresets();
        deps.sfx.collect();
      } else if (state.movingDecorIndex !== null) {
        deps.deselectMovingDecor();
        deps.sfx.collect();
      } else {
        deps.stopDecorMoveMode();
      }
      return true;
    }
    if (state.isPaintingTiles) {
      deps.stopTilePaintMode();
      return true;
    }
    if (gameModal && gameModal.style.display === 'flex') {
      deps.closeMenu();
      return true;
    }
    return false;
  }

  function bindEvents(): void {
    window.addEventListener('resize', scheduleResize);
    window.addEventListener('load', scheduleViewportSettle);
    window.addEventListener('orientationchange', scheduleOrientationResize);
    if (screen.orientation && typeof screen.orientation.addEventListener === 'function') {
      screen.orientation.addEventListener('change', scheduleOrientationResize);
    }
    const orientationMql = typeof window.matchMedia === 'function'
      ? window.matchMedia('(orientation: landscape)')
      : null;
    if (orientationMql && typeof orientationMql.addEventListener === 'function') {
      orientationMql.addEventListener('change', scheduleOrientationResize);
    }
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', scheduleResize);
      window.visualViewport.addEventListener('scroll', scheduleResize);
    }
    if (typeof ResizeObserver === 'function') {
      const canvasResizeObserver = new ResizeObserver(() => {
        scheduleResize();
      });
      canvasResizeObserver.observe(canvas);
    }
    resize(true);
    scheduleViewportSettle();

    canvas.addEventListener('wheel', (e: WheelEvent) => {
      e.preventDefault();
      if (deps.isAnyCutsceneActive()) return;
      const step = Math.max(-0.14, Math.min(0.14, -e.deltaY * 0.0012));
      const factor = step === 0 ? (e.deltaY > 0 ? 0.92 : 1.08) : 1 + step;
      userZoom = clampUserZoom(userZoom * factor);
      deps.getState().zoomLevel = userZoom;
      deps.dismissOnboardingHint();
      deps.requestSave();
    }, { passive: false });

    // Prevent iOS Safari native page-pinch / zoom gestures everywhere in the app
    // so stray multi-touch near HUD chrome never gets the browser viewport stuck zoomed in.
    const preventNativeSafariGesture = (e: Event): void => {
      e.preventDefault();
    };
    document.addEventListener('gesturestart', preventNativeSafariGesture, { passive: false });
    document.addEventListener('gesturechange', preventNativeSafariGesture, { passive: false });
    document.addEventListener('gestureend', preventNativeSafariGesture, { passive: false });

    // Suppress native long-press context menu and text-selection magnifier outside text inputs.
    document.addEventListener('contextmenu', (e: MouseEvent) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    });
    document.addEventListener('selectstart', (e: Event) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    });
    document.addEventListener('touchstart', (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
      }
    }, { passive: false });

    // Suppress iOS WebKit long-press magnifying loupe & native pinch/scroll directly on the park canvas.
    canvas.addEventListener('touchstart', (e: TouchEvent) => {
      e.preventDefault();
      const activeEl = document.activeElement;
      if (activeEl instanceof HTMLElement && isEditableTarget(activeEl)) {
        activeEl.blur();
      }
    }, { passive: false });
    canvas.addEventListener('touchmove', (e: TouchEvent) => {
      e.preventDefault();
    }, { passive: false });

    const syncTouchEndCleanup = (e: TouchEvent): void => {
      if (e.touches.length === 0) {
        const endedAt = performance.now();
        window.setTimeout(() => {
          if (activePointers.size > 0 && lastPointerDownAt <= endedAt) {
            resetCanvasGestureState(true);
          }
        }, 60);
      }
    };
    canvas.addEventListener('touchend', syncTouchEndCleanup, { passive: true });
    canvas.addEventListener('touchcancel', syncTouchEndCleanup, { passive: true });

    window.addEventListener('blur', () => resetCanvasGestureState(true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        resetCanvasGestureState(true);
      } else if (deps.recordWeatherExperience(deps.getCurrentWeather().id, Date.now())) {
        deps.requestSave();
        deps.updateUI();
      }
    });

    canvas.addEventListener('pointerdown', (e: PointerEvent) => {
      if (deps.isAnyCutsceneActive()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      lastPointerDownAt = performance.now();
      if (e.pointerType === 'mouse' && activePointers.size > 0) {
        resetCanvasGestureState(true);
      }
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }

      if (activePointers.size >= 2) {
        hadMultiTouchInGesture = true;
        clearHoldTimer();
        isRotatingState = false;
        rotatingPointerId = null;
        cameraVelocity = 0;
        if (activePointers.size === 2 || !pinchPointerIds) {
          syncPinchAnchor();
        }
        return;
      }

      if (hadMultiTouchInGesture) {
        cameraVelocity = 0;
        return;
      }

      isRotatingState = true;
      rotatingPointerId = e.pointerId;
      cameraVelocity = 0;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      lastRotateTime = performance.now();
      dragTotalDist = 0;

      holdStartTime = lastRotateTime;
      holdPosition = { x: e.clientX, y: e.clientY };

      clearHoldTimer();
      const state = deps.getState();
      if (!state.isMovingDecor && !state.isPlacingDecor && !state.isPaintingTiles) {
        holdTimer = setTimeout(() => {
          holdTimer = null;
          if (activePointers.size !== 1 || hadMultiTouchInGesture || dragTotalDist >= 12) return;
          const rect = canvas.getBoundingClientRect();
          const clickX = holdPosition.x - rect.left;
          const clickY = holdPosition.y - rect.top;
          const targetGrid = screenToGrid(clickX, clickY);
          deps.gatherPackAt(targetGrid.gx, targetGrid.gy, clickX, clickY);
          isRotatingState = false;
          rotatingPointerId = null;
          cameraVelocity = 0;
          deps.dismissOnboardingHint();
        }, HOLD_DURATION);
      }
    });

    canvas.addEventListener('pointermove', (e: PointerEvent) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size >= 2) {
        hadMultiTouchInGesture = true;
        isRotatingState = false;
        rotatingPointerId = null;
        cameraVelocity = 0;
        clearHoldTimer();

        if (
          !pinchPointerIds ||
          !activePointers.has(pinchPointerIds[0]) ||
          !activePointers.has(pinchPointerIds[1])
        ) {
          syncPinchAnchor();
          return;
        }

        const ptA = activePointers.get(pinchPointerIds[0])!;
        const ptB = activePointers.get(pinchPointerIds[1])!;
        const dist = Math.hypot(ptB.x - ptA.x, ptB.y - ptA.y);

        if (pinchStartDist < MIN_PINCH_DIST) {
          if (dist >= MIN_PINCH_DIST) {
            pinchStartDist = dist;
            pinchStartZoom = userZoom;
          }
          return;
        }

        if (dist >= MIN_PINCH_DIST * 0.65) {
          const rawRatio = dist / pinchStartDist;
          if (Number.isFinite(rawRatio) && rawRatio > 0) {
            const desiredZoom = clampUserZoom(pinchStartZoom * rawRatio);
            const maxStep = 0.16;
            const nextZoom = clampUserZoom(
              userZoom + Math.max(-maxStep, Math.min(maxStep, desiredZoom - userZoom))
            );
            userZoom = nextZoom;
            deps.getState().zoomLevel = userZoom;

            // Re-anchor at zoom limits so reversing pinch direction immediately zooms back out/in.
            if (
              (userZoom <= MIN_USER_ZOOM + 0.001 && rawRatio < 1) ||
              (userZoom >= MAX_USER_ZOOM - 0.001 && rawRatio > 1)
            ) {
              pinchStartDist = Math.max(MIN_PINCH_DIST, dist);
              pinchStartZoom = userZoom;
            }
            deps.dismissOnboardingHint();
            deps.requestSave();
          }
        }
        return;
      }

      // Ignore residual single-finger movement after a multi-touch pinch until all fingers lift.
      if (hadMultiTouchInGesture) {
        isRotatingState = false;
        rotatingPointerId = null;
        cameraVelocity = 0;
        return;
      }

      if (!isRotatingState || e.pointerId !== rotatingPointerId) return;

      const moveDist = Math.hypot(e.clientX - lastMouseX, e.clientY - lastMouseY);
      const distFromHold = Math.hypot(e.clientX - holdPosition.x, e.clientY - holdPosition.y);
      dragTotalDist += moveDist;

      if ((moveDist > 10 || dragTotalDist > 12 || distFromHold > 14) && holdTimer) {
        clearHoldTimer();
      }

      const rawDeltaX = e.clientX - lastMouseX;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      const now = performance.now();
      const moveDt = Math.max(0.008, Math.min(0.1, (now - lastRotateTime) / 1000));
      lastRotateTime = now;

      if (dragTotalDist >= 12 && Math.abs(rawDeltaX) > 0) {
        // Clamp per-event horizontal jump to eliminate multi-touch handoff or frame-spike spins.
        const clampedDeltaX = Math.max(-64, Math.min(64, rawDeltaX));
        const state = deps.getState();
        const rotDir = state.invertParkRotation ? -1 : 1;
        const dAngle = clampedDeltaX * 0.0075 * rotDir;
        cameraAngle += dAngle;
        const instantVel = Math.max(
          -MAX_CAMERA_VELOCITY,
          Math.min(MAX_CAMERA_VELOCITY, dAngle / moveDt)
        );
        cameraVelocity = cameraVelocity * 0.45 + instantVel * 0.55;
        state.cameraAngle = cameraAngle;
        deps.dismissOnboardingHint();
        deps.requestSave();
      }
    });

    canvas.addEventListener('pointerup', (e: PointerEvent) => {
      const wasRotatingThisPointer = isRotatingState && e.pointerId === rotatingPointerId;
      const wasMultiTouch = clearPointer(e);
      clearHoldTimer();
      try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }

      const state = deps.getState();

      if (wasMultiTouch) {
        cameraVelocity = 0;
        if (activePointers.size === 0) {
          state.zoomLevel = userZoom;
          deps.saveGame();
        }
        return;
      }

      if (!wasRotatingThisPointer) {
        return;
      }

      // If the player paused their finger before lifting, stop inertia cleanly.
      if (performance.now() - lastRotateTime > 85 || dragTotalDist < 12) {
        cameraVelocity = 0;
      } else {
        cameraVelocity = Math.max(-MAX_CAMERA_VELOCITY, Math.min(MAX_CAMERA_VELOCITY, cameraVelocity));
      }

      if (dragTotalDist >= 12) {
        state.cameraAngle = cameraAngle;
        deps.saveGame();
      }

      if (dragTotalDist < 14) {
        deps.initAudio();
        deps.dismissOnboardingHint();
        const rect = canvas.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;
        const gridPos = screenToGrid(clickX, clickY);

        const gridSize = deps.getGridSize();
        const dogs = deps.getDogs();
        const tileRipples = deps.getTileRipples();
        const particles = deps.getParticles();
        const droppedBones = deps.getDroppedBones();

        if (state.isPlacingDecor && state.activeDecorType) {
          if (
            gridPos.gx >= 0 && gridPos.gx < gridSize &&
            gridPos.gy >= 0 && gridPos.gy < gridSize
          ) {
            const placementRot: DecorRotation = isRotatableDecor(state.activeDecorType)
              ? normalizeDecorRotation(state.placementRotation)
              : 0;
            const placementColor = deps.getSelectedDecorColor(state.activeDecorType);
            const check = deps.resolvePlacementAnchor(
              state.activeDecorType,
              gridPos.gx,
              gridPos.gy,
              undefined,
              placementRot,
              placementColor
            );
            if (!check.ok) {
              tileRipples.push({
                gx: check.gx,
                gy: check.gy,
                age: 0,
                duration: 0.45,
                color: '#ff7675'
              });
              const bannerText = document.getElementById('placementBannerText');
              if (bannerText) bannerText.textContent = check.reason;
              deps.sfx.thud();
              return;
            }
            const placedType = state.activeDecorType;
            const placedEntry: PlacedDecor = {
              type: placedType,
              gx: check.gx,
              gy: check.gy,
              color: deps.getSelectedDecorColor(placedType)
            };
            if (isRotatableDecor(placedType) && placementRot !== 0) {
              placedEntry.rotation = placementRot;
            }
            state.placedDecorations.push(placedEntry);
            deps.invalidateNavCache();
            const placedFootprint = deps.getDecorFootprint(placedType, check.gx, check.gy, placedEntry.rotation);
            dogs.forEach(d => {
              if (d.swimTarget && placedFootprint.some(ft => ft.gx === d.swimTarget?.tileGx && ft.gy === d.swimTarget?.tileGy)) {
                d.cancelSwim();
              }
            });
            deps.nudgeEntitiesOutsideObstacles();
            if (placedType === 'slide') {
              dogs.forEach(d => {
                d.slideCooldown = Math.min(d.slideCooldown, 1.2);
              });
            }
            if (placedType === 'parkSign') {
              deps.triggerParkSignBounce();
            }
            if (placedType === 'campfire') {
              deps.recordWeatherExperience(deps.getCurrentWeather().id);
            }
            deps.cancelDecorPlacement();
            deps.addPackHappiness(2.5);
            deps.sfx.gather();
            deps.updateUI();
            deps.saveGame();
            deps.notifyOnboarding('buy_decor');
            deps.syncOnboardingUI(true);
          }
          return;
        }

        if (state.isMovingDecor) {
          if (
            gridPos.gx >= 0 && gridPos.gx < gridSize &&
            gridPos.gy >= 0 && gridPos.gy < gridSize
          ) {
            deps.handleDecorMoveTapAt(gridPos.gx, gridPos.gy);
          }
          return;
        }

        if (state.isPaintingTiles) {
          if (deps.paintTileAtScreenPos(e.clientX, e.clientY)) {
            deps.updateUI();
            deps.saveGame();
          }
          return;
        }

        // Check if player tapped a pup to pet it
        const scale = getScale();
        let tappedDog: DogEntity | null = null;
        let bestDist = Math.max(34, 38 * scale);
        dogs.forEach(d => {
          const dp = gridToScreen(d.gx, d.gy);
          const dist = Math.hypot(clickX - dp.x, clickY - (dp.y - (12 + d.slideElevation) * scale));
          if (dist < bestDist) {
            bestDist = dist;
            tappedDog = d;
          }
        });

        if (tappedDog) {
          (tappedDog as DogEntity).pet();
          return;
        }

        // Check if player tapped the placed Grand Doghouse Manor to open Daily Offerings
        if (deps.hasGrandDoghousePlaced()) {
          const manorPos = gridToScreen(1.0, 1.0);
          const dxManor = (clickX - manorPos.x) / scale;
          const dyManor = (clickY - manorPos.y) / scale;
          if (dxManor >= -52 && dxManor <= 52 && dyManor >= -68 && dyManor <= 16) {
            deps.openManorOfferingModal();
            return;
          }
        }

        // Check if player tapped the Wooden Park Signpost for a playful wiggle & arrival banner
        const placedSign = state.placedDecorations.find(d => d.type === 'parkSign');
        if (placedSign) {
          const signPos = getCenteredTilePos(placedSign.gx, placedSign.gy);
          const dxSign = (clickX - signPos.x) / scale;
          const dySign = (clickY - signPos.y) / scale;
          if (dxSign >= -28 && dxSign <= 28 && dySign >= -42 && dySign <= 8) {
            deps.triggerParkSignBounce();
            deps.sfx.uiClick();
            for (let i = 0; i < 6; i++) {
              const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
              particles.push({
                x: signPos.x + (Math.random() - 0.5) * 28 * scale,
                y: signPos.y - (20 + Math.random() * 14) * scale,
                vx: Math.cos(ang) * (18 + Math.random() * 16),
                vy: -26 - Math.random() * 22,
                life: 0.65,
                maxLife: 0.65,
                color: i % 2 === 0 ? '#ffeaa7' : '#ffffff',
                size: 3.2
              });
            }
            deps.showParkArrivalBanner(true);
            return;
          }
        }

        if (
          gridPos.gx >= 0 && gridPos.gx < gridSize &&
          gridPos.gy >= 0 && gridPos.gy < gridSize
        ) {
          const tapNow = Date.now();
          if (tapNow - lastManualGrassTapAt < MANUAL_TAP_COOLDOWN_MS) {
            return;
          }
          lastManualGrassTapAt = tapNow;

          const { magicBonus, boneMult } = deps.getPerkMultipliers();
          const decorBonuses = deps.getDecorBonuses();
          const decorMagic = decorBonuses.magicAdd;
          const weather = deps.getCurrentWeather();
          const weatherMagic = weather.magicAdd;
          const fullMoonActive = isFullMoonDay();
          const fullMoonMagic = fullMoonActive ? FULL_MOON_MAGIC_ADD : 0;
          const moodInfo = deps.getPackHappinessInfo();
          const moodMagic = moodInfo.magicAdd;
          const packMagicAura = deps.getPackTraitBonuses().packMagicAura;
          const kongActive = state.kongTimer > 0;
          const kongTapBonusReady = kongActive && (tapNow - lastKongTapMagicAt >= KONG_TAP_MAGIC_COOLDOWN_MS);
          const manualMagicChance = Math.min(
            MAX_MAGIC_CHANCE,
            state.magicChance + magicBonus + decorMagic + weatherMagic + fullMoonMagic + moodMagic + packMagicAura
          );
          const naturalMagicReady = !kongTapBonusReady && (tapNow - lastManualTapMagicAt >= MANUAL_TAP_MAGIC_COOLDOWN_MS);
          const naturalMagic = naturalMagicReady && Math.random() < manualMagicChance;
          const cupMult = deps.getActiveCupMult();
          const freeSnapsMult = deps.getActiveFreeSnapsMult();
          const fullMoonBoneMult = fullMoonActive ? FULL_MOON_BONE_MULT : 1;
          const tapBones = computeManualTapBones({
            digPower: deps.getEffectiveDigPower(),
            cupMult,
            freeSnapsMult,
            fullMoonBoneMult,
            prestigeBoneMult: getPrestigeBoneMult(deps.getCurrentPrestigeBonus()),
            moodBoneMult: moodInfo.boneMult,
            weatherBoneMult: weather.boneMult,
            decorBoneMult: decorBonuses.payoutMult,
            treasureBoneMult: boneMult
          });

          dogs.forEach(d => {
            const t = getBreedTrait(d.breed);
            if (t.tapHypePaceBonus && t.tapHypePaceBonus > 0) {
              const wasActive = d.tapHypeTimer > 0;
              d.tapHypeTimer = t.tapHypeDuration || 10;
              if (!wasActive) {
                const dp = gridToScreen(d.gx, d.gy);
                deps.addFloatingText(dp.x, dp.y - 34 * getScale(), 'Tap Hype!', '#ffeaa7');
              }
            }
          });

          tileRipples.push({
            gx: clampTileIndex(gridPos.gx),
            gy: clampTileIndex(gridPos.gy),
            age: 0,
            duration: 0.45,
            color: (kongTapBonusReady || naturalMagic) ? '#ffeaa7' : '#55efc4'
          });
          deps.sfx.dig(deps.getScreenPan(clickX));

          if (kongTapBonusReady || naturalMagic) {
            if (kongTapBonusReady) {
              lastKongTapMagicAt = tapNow;
            } else {
              lastManualTapMagicAt = tapNow;
            }
            droppedBones.push({
              x: clickX - 5,
              y: clickY - 10,
              vx: -24 - Math.random() * 18,
              vy: -92,
              groundY: clickY + 5,
              age: 0,
              isMagic: false,
              value: tapBones
            });
            droppedBones.push({
              x: clickX + 6,
              y: clickY - 12,
              vx: 24 + Math.random() * 18,
              vy: -108,
              groundY: clickY + 5,
              age: 0,
              isMagic: true,
              value: scaleMagicDrop(1, deps.getCurrentPrestigeBonus())
            });
          } else {
            droppedBones.push({
              x: clickX,
              y: clickY - 10,
              vx: (Math.random() - 0.5) * 40,
              vy: -95,
              groundY: clickY + 5,
              age: 0,
              isMagic: false,
              value: tapBones
            });
          }
          state.totalTapsCount = (Number(state.totalTapsCount) || 0) + 1;
          deps.recordDailyProgress('taps', 1);
          deps.refreshGoalBadges();
          deps.notifyOnboarding('grass_tap');
        }
      }
    });

    const handlePointerAbort = (e: PointerEvent): void => {
      clearPointer(e);
      clearHoldTimer();
      cameraVelocity = 0;
      try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      deps.requestSave();
    };
    canvas.addEventListener('pointercancel', handlePointerAbort);
    canvas.addEventListener('lostpointercapture', (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        handlePointerAbort(e);
      }
    });

    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleAndroidBackNavigation();
      }
    });

    if (cap?.Plugins?.App?.addListener) {
      cap.Plugins.App.addListener('backButton', () => {
        const handled = handleAndroidBackNavigation();
        if (!handled) {
          deps.saveGame();
          cap.Plugins?.App?.exitApp?.();
        }
      });
    }
  }

  return {
    isNativeCapacitor,
    isEditableTarget,
    isAsymmetricPortraitSideInset: () => isAsymmetricPortraitSideInsetState,
    getViewportW: () => viewportW,
    getViewportH: () => viewportH,
    getViewport: () => ({ w: viewportW, h: viewportH }),
    getViewportSnapshot: () => {
      viewportSnapshot.viewportW = viewportW;
      viewportSnapshot.viewportH = viewportH;
      viewportSnapshot.lastVisibleH = lastVisibleH;
      viewportSnapshot.lastDpr = lastDpr;
      viewportSnapshot.originX = originX;
      viewportSnapshot.originY = originY;
      viewportSnapshot.baseOriginY = baseOriginY;
      viewportSnapshot.editModeOriginOffsetY = editModeOriginOffsetY;
      viewportSnapshot.cameraAngle = cameraAngle;
      return viewportSnapshot;
    },
    getCameraAngle: () => cameraAngle,
    setCameraAngle: (angle: number) => {
      cameraAngle = angle;
    },
    getCameraVelocity: () => cameraVelocity,
    setCameraVelocity: (vel: number) => {
      cameraVelocity = vel;
    },
    getUserZoom: () => userZoom,
    setUserZoom: (zoom: number) => {
      userZoom = zoom;
    },
    setCameraState: (next) => {
      if (typeof next.cameraAngle === 'number') cameraAngle = next.cameraAngle;
      if (typeof next.userZoom === 'number') userZoom = next.userZoom;
      if (typeof next.cameraVelocity === 'number') cameraVelocity = next.cameraVelocity;
    },
    setCutsceneShake: (x: number, y: number) => {
      cutsceneShakeX = x;
      cutsceneShakeY = y;
    },
    setEditOriginState: (nextEditOffset: number, nextOriginY: number) => {
      editModeOriginOffsetY = nextEditOffset;
      originY = nextOriginY;
    },
    isRotating: () => isRotatingState,
    getActivePointerCount: () => activePointers.size,
    getHoldIndicator: () => {
      holdIndicatorSnapshot.active = Boolean(holdTimer);
      holdIndicatorSnapshot.startTime = holdStartTime;
      holdIndicatorSnapshot.duration = HOLD_DURATION;
      holdIndicatorSnapshot.x = holdPosition.x;
      holdIndicatorSnapshot.y = holdPosition.y;
      return holdIndicatorSnapshot;
    },
    getScale,
    getTileW,
    getTileH,
    gridToScreen,
    getGridVectorScreenX,
    getGridVectorScreenY,
    screenToGrid,
    clampTileIndex,
    getCenteredTilePos,
    clampUserZoom,
    resetPhantomScroll,
    resize,
    scheduleResize,
    scheduleViewportSettle,
    scheduleOrientationResize,
    resetCanvasGestureState,
    handleAndroidBackNavigation,
    bindEvents
  };
}
