import { DailyGoalsState } from '../goals';
import { TreatAppetiteInfo, TreatAppetiteState, isOvernightRestAt } from '../offlineSim';
import { PackTraitBonuses } from '../packAuras';
import {
  ExpansionCutsceneCallbacks,
  ParkExpansionCutscene
} from '../render/expansionCutscene';
import {
  ParkPrestigeCutscene,
  PrestigeCutsceneCallbacks
} from '../render/prestigeCutscene';
import { DogEntity } from '../sim/dogEntity';
import {
  AWAY_MIN_SECONDS,
  GameState,
  HAPPINESS_CRAVING_MIN_FLOOR,
  HappinessInfo,
  WeatherConfig
} from '../state/gameState';
import { WeatherId, isFullMoonDay } from '../weather';
import { GameAudioController } from './GameAudioController';
import { GameRenderingController } from './GameRendering';
import {
  HAPPINESS_ECSTATIC_LIVE_COOL_PER_MIN,
  HAPPINESS_FLOOR_RECOVERY_PER_SEC,
  HAPPINESS_LIVE_FULL_DECAY_HOURS,
  HAPPINESS_TREAT_TRICKLE_PER_SEC,
  KONG_COOLDOWN_MS,
  MAX_CAMERA_VELOCITY,
  PARK_BARK_MAX_COOLDOWN,
  PARK_BARK_MIN_COOLDOWN,
  formatActivePlayTime
} from './parkConfig';

export interface GameLoopCameraBridge {
  getCameraAngle: () => number;
  setCameraAngle: (angle: number) => void;
  getCameraVelocity: () => number;
  setCameraVelocity: (vel: number) => void;
  setUserZoom: (zoom: number) => void;
  setCutsceneShake: (x: number, y: number) => void;
  isRotating: () => boolean;
  getActivePointerCount: () => number;
  getViewportSize: () => { viewportW: number; viewportH: number };
  resize: (force?: boolean) => void;
}

export interface GameLoopDeps {
  canvas: HTMLCanvasElement;
  getState: () => GameState;
  getDogs: () => DogEntity[];
  audioController: GameAudioController;
  renderingController: GameRenderingController;
  camera: GameLoopCameraBridge;
  expansionCutscene: ParkExpansionCutscene;
  expansionCutsceneCallbacks: ExpansionCutsceneCallbacks;
  prestigeCutscene: ParkPrestigeCutscene;
  prestigeCutsceneCallbacks: PrestigeCutsceneCallbacks;
  stepToys: (dt: number) => void;
  ensureCurrentDailyGoals: () => DailyGoalsState;
  recordCheckInIfEligible: () => boolean;
  refreshDailyResetTimer: () => void;
  refreshGoalBadges: () => void;
  renderGoalsTab: (force?: boolean) => void;
  refreshTreatButtonTimers: (nowMs?: number) => void;
  refreshToyBoostBadges: (nowMs?: number) => void;
  getFreeTreatCooldownMs: (nowMs?: number) => number;
  getWhistleCooldownMs: (nowMs?: number) => number;
  refreshWhistleButton: (nowMs?: number) => void;
  getPackHappinessInfo: () => HappinessInfo;
  getActiveTreatTypeCount: () => number;
  getPackHappinessCap: () => number;
  getLiveTreatAppetiteInfo: (nowMs?: number) => TreatAppetiteInfo;
  getCozyFloor: (nowMs?: number) => number;
  getEffectiveHappinessFloor: (nowMs?: number) => number;
  getEcstaticDecorDecayMult: () => number;
  getPackTraitBonuses: () => PackTraitBonuses;
  addPackHappiness: (delta: number, announceTierUp?: boolean) => void;
  applyParkScoreHappinessSegment: (startMs: number, endMs: number, avgHappiness: number) => boolean;
  syncTodayCheckInToWeeklyParkScore: (nowMs?: number) => void;
  syncDailyGoalsToWeeklyParkScore: (nowMs?: number) => void;
  refreshParkScoreHUD: (nowMs?: number, force?: boolean) => void;
  getLastParkScoreLiveHudAt: () => number;
  maybeShowWeeklyScoreModal: () => void;
  refreshMoodHUD: () => void;
  getHourBucket: (ts?: number) => number;
  getCurrentWeather: () => WeatherConfig;
  getCurrentWeatherHour: () => number;
  setCurrentWeatherHour: (hour: number) => void;
  getLastFullMoonActive: () => boolean;
  setLastFullMoonActive: (active: boolean) => void;
  markLiveWeatherTransitionSeen: () => void;
  recordWeatherExperience: (weatherId: WeatherId, nowMs?: number) => boolean;
  addFloatingText: (x: number, y: number, text: string, color?: string) => void;
  renderDogsShop: () => void;
  renderRosterTab: () => void;
  renderDogBoxTab: () => void;
  hasActiveDogManageModal: () => boolean;
  isModalCurrentlyOpen: (id: string) => boolean;
  renderDogManageModal: () => void;
  refreshWeatherHUD: () => void;
  updateUI: (forceFull?: boolean) => void;
  syncOnboardingUI: (checkDiscovery?: boolean) => void;
  requestSave: () => void;
  saveGameAt: (nowMs: number) => void;
  isDirtyUiPending: () => boolean;
  getLastCoalescedUiFlushAt: () => number;
  refreshRosterTabLiveStats: () => void;
  containerHasActivePointer: (el: HTMLElement | null) => boolean;
  getUiElements: () => {
    gameModal: HTMLElement | null;
    cachedActiveTimeEl: HTMLElement | null;
    cachedGoalsTabEl: HTMLElement | null;
    cachedRosterTabEl: HTMLElement | null;
    moodPopoverEl: HTMLElement | null;
    weatherPopoverEl: HTMLElement | null;
  };
  onFirstFrameRendered?: () => void;
}

export interface GameLoopController {
  start: () => void;
  stop: () => void;
  resetParkBarkCooldown: () => void;
  syncLastTime: (ts: number) => void;
}

export function createGameLoopController(deps: GameLoopDeps): GameLoopController {
  let rafId: number | null = null;
  let stopped = false;
  let lastTime = performance.now();
  let lastRosterUiRefresh = 0;
  let lastMoodUiRefresh = 0;
  let lastFreshToyTickSec = 0;
  let lastFreeTreatTickSec = -1;
  let lastLiveAppetiteState: TreatAppetiteState | null = null;
  let lastLiveOvernightRest: boolean | null = null;
  let lastWhistleCooldownTickSec = -1;
  let lastCanvasBoxCheckAt = 0;
  let parkBarkCooldown = PARK_BARK_MIN_COOLDOWN + Math.random() * (PARK_BARK_MAX_COOLDOWN - PARK_BARK_MIN_COOLDOWN);
  let hasReportedFirstFrame = false;

  function reportFirstFrame(): void {
    if (hasReportedFirstFrame) return;
    hasReportedFirstFrame = true;
    try {
      deps.onFirstFrameRendered?.();
    } catch {
      // Ignore splash callback errors
    }
  }

  function loop(now: number): void {
    if (stopped) return;
    if (document.hidden) {
      lastTime = now;
      rafId = requestAnimationFrame(loop);
      return;
    }

    try {
      const state = deps.getState();
      const dogs = deps.getDogs();
      const uiEls = deps.getUiElements();
      const { gameModal, cachedActiveTimeEl, cachedGoalsTabEl, cachedRosterTabEl, moodPopoverEl, weatherPopoverEl } = uiEls;

      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = rawDt > 1 ? 0.016 : Math.min(0.05, Math.max(0, rawDt));
      const treatDt = Math.min(AWAY_MIN_SECONDS, Math.max(0, rawDt));

      if (dt > 0) {
        const prevActiveSec = Math.floor(Math.max(0, Number(state.activePlaySeconds) || 0));
        state.activePlaySeconds = Math.max(0, Number(state.activePlaySeconds) || 0) + dt;
        const dgBefore = deps.ensureCurrentDailyGoals();
        const prevDailyMin = Math.floor(Number(dgBefore.progress.activeMinutes) || 0);
        dgBefore.progress.activeMinutes = (Number(dgBefore.progress.activeMinutes) || 0) + dt / 60;
        const nextDailyMin = Math.floor(dgBefore.progress.activeMinutes);
        const nextActiveSec = Math.floor(state.activePlaySeconds);
        if (nextActiveSec !== prevActiveSec) {
          if (cachedActiveTimeEl && gameModal && gameModal.style.display !== 'none') {
            cachedActiveTimeEl.textContent = formatActivePlayTime(state.activePlaySeconds);
          }
          if (nextActiveSec % 15 === 0 || nextDailyMin !== prevDailyMin) {
            if (deps.recordCheckInIfEligible()) {
              deps.requestSave();
            }
            deps.refreshDailyResetTimer();
            deps.refreshGoalBadges();
            if (cachedGoalsTabEl && cachedGoalsTabEl.classList.contains('active') && gameModal && gameModal.style.display === 'flex') {
              deps.renderGoalsTab(false);
            }
          }
        }
      }

      let cameraAngle = deps.camera.getCameraAngle();
      let cameraVelocity = deps.camera.getCameraVelocity();
      if (!Number.isFinite(cameraAngle)) {
        cameraAngle = 0;
        deps.camera.setCameraAngle(0);
      }
      if (deps.expansionCutscene.isActive()) {
        deps.camera.setCameraVelocity(0);
        deps.expansionCutscene.step(dt, deps.expansionCutsceneCallbacks);
        const cam = deps.expansionCutscene.getCameraState();
        deps.camera.setCameraAngle(cam.angle);
        deps.camera.setUserZoom(cam.zoom);
        deps.camera.setCutsceneShake(cam.shakeX, cam.shakeY);
      } else if (deps.prestigeCutscene.isActive()) {
        deps.camera.setCameraVelocity(0);
        deps.prestigeCutscene.step(dt, deps.prestigeCutsceneCallbacks);
        const cam = deps.prestigeCutscene.getCameraState();
        deps.camera.setCameraAngle(cam.angle);
        deps.camera.setUserZoom(cam.zoom);
        deps.camera.setCutsceneShake(cam.shakeX, cam.shakeY);
      } else {
        deps.camera.setCutsceneShake(0, 0);
        if (!Number.isFinite(cameraVelocity) || deps.camera.getActivePointerCount() > 0) {
          cameraVelocity = 0;
          deps.camera.setCameraVelocity(0);
        }
        if (!deps.camera.isRotating() && Math.abs(cameraVelocity) > 0.002) {
          cameraVelocity = Math.max(-MAX_CAMERA_VELOCITY, Math.min(MAX_CAMERA_VELOCITY, cameraVelocity));
          cameraAngle += cameraVelocity * dt;
          if (cameraAngle > Math.PI || cameraAngle < -Math.PI) {
            cameraAngle = ((cameraAngle + Math.PI) % (Math.PI * 2) + (Math.PI * 2)) % (Math.PI * 2) - Math.PI;
          }
          cameraVelocity *= Math.pow(0.06, dt);
          if (Math.abs(cameraVelocity) <= 0.002) {
            cameraVelocity = 0;
            state.cameraAngle = cameraAngle;
            deps.requestSave();
          }
          deps.camera.setCameraAngle(cameraAngle);
          deps.camera.setCameraVelocity(cameraVelocity);
        }
      }

      const kongCdNowMs = Date.now();
      const prevKongCdSec = state.kongCooldownUntil > kongCdNowMs
        ? Math.ceil((state.kongCooldownUntil - kongCdNowMs) / 1000)
        : 0;
      const prevKongCeil = Math.ceil(state.kongTimer);
      const prevBaconCeil = Math.ceil(state.baconTimer);
      const prevCupCeil = Math.ceil(state.pupCupTimer);
      const prevXpCeil = Math.ceil(state.xpTreatTimer);
      const prevFeastCeil = Math.ceil(state.feastTimer);

      if (state.kongTimer > 0) {
        state.kongTimer = Math.max(0, state.kongTimer - treatDt);
        if (state.kongTimer === 0) {
          state.kongStacks = 0;
          state.kongCooldownUntil = kongCdNowMs + KONG_COOLDOWN_MS;
        }
      } else if (state.kongStacks > 0) {
        state.kongStacks = 0;
      }

      let kongCdExpired = false;
      if (state.kongCooldownUntil > 0 && state.kongCooldownUntil <= kongCdNowMs) {
        state.kongCooldownUntil = 0;
        kongCdExpired = true;
      }
      const nextKongCdSec = state.kongCooldownUntil > kongCdNowMs
        ? Math.ceil((state.kongCooldownUntil - kongCdNowMs) / 1000)
        : 0;

      if (state.baconTimer > 0) {
        state.baconTimer = Math.max(0, state.baconTimer - treatDt);
        if (state.baconTimer === 0) {
          state.baconStacks = 0;
        }
      } else if (state.baconStacks > 0) {
        state.baconStacks = 0;
      }

      if (state.pupCupTimer > 0) {
        state.pupCupTimer = Math.max(0, state.pupCupTimer - treatDt);
        if (state.pupCupTimer === 0) {
          state.pupCupStacks = 0;
        }
      } else if (state.pupCupStacks > 0) {
        state.pupCupStacks = 0;
      }

      if (state.xpTreatTimer > 0) {
        state.xpTreatTimer = Math.max(0, state.xpTreatTimer - treatDt);
        if (state.xpTreatTimer === 0) state.xpTreatStacks = 0;
      } else if (state.xpTreatStacks > 0) {
        state.xpTreatStacks = 0;
      }

      if (state.feastTimer > 0) {
        state.feastTimer = Math.max(0, state.feastTimer - treatDt);
        if (state.feastTimer === 0) {
          state.feastStacks = 0;
        }
      } else if (state.feastStacks > 0) {
        state.feastStacks = 0;
      }

      const treatExpired =
        (prevKongCeil > 0 && state.kongTimer === 0) ||
        (prevBaconCeil > 0 && state.baconTimer === 0) ||
        (prevCupCeil > 0 && state.pupCupTimer === 0) ||
        (prevXpCeil > 0 && state.xpTreatTimer === 0) ||
        (prevFeastCeil > 0 && state.feastTimer === 0) ||
        kongCdExpired;

      if (
        Math.ceil(state.kongTimer) !== prevKongCeil ||
        Math.ceil(state.baconTimer) !== prevBaconCeil ||
        Math.ceil(state.pupCupTimer) !== prevCupCeil ||
        Math.ceil(state.xpTreatTimer) !== prevXpCeil ||
        Math.ceil(state.feastTimer) !== prevFeastCeil ||
        nextKongCdSec !== prevKongCdSec ||
        kongCdExpired
      ) {
        deps.refreshTreatButtonTimers();
        if (treatExpired) {
          deps.updateUI();
        }
      }

      const freshNowMs = Date.now();
      let freshToyExpired = false;
      if (state.freshBallUntil > 0 && state.freshBallUntil <= freshNowMs) {
        state.freshBallUntil = 0;
        freshToyExpired = true;
      }
      if (state.freshDuckUntil > 0 && state.freshDuckUntil <= freshNowMs) {
        state.freshDuckUntil = 0;
        freshToyExpired = true;
      }
      if (state.freshFrisbeeUntil > 0 && state.freshFrisbeeUntil <= freshNowMs) {
        state.freshFrisbeeUntil = 0;
        freshToyExpired = true;
      }
      if (freshToyExpired) {
        lastFreshToyTickSec = Math.floor(freshNowMs / 1000);
        deps.updateUI();
        deps.requestSave();
      } else if (
        state.freshBallUntil > freshNowMs ||
        state.freshDuckUntil > freshNowMs ||
        state.freshFrisbeeUntil > freshNowMs
      ) {
        const freshSec = Math.floor(freshNowMs / 1000);
        if (freshSec !== lastFreshToyTickSec) {
          lastFreshToyTickSec = freshSec;
          deps.refreshToyBoostBadges(freshNowMs);
        }
      }

      const freeTreatRemMs = deps.getFreeTreatCooldownMs(freshNowMs);
      if (freeTreatRemMs > 0) {
        const freeSec = Math.floor(freshNowMs / 1000);
        if (freeSec !== lastFreeTreatTickSec) {
          lastFreeTreatTickSec = freeSec;
          deps.refreshTreatButtonTimers(freshNowMs);
          deps.refreshMoodHUD();
        }
      } else if (lastFreeTreatTickSec !== -1) {
        lastFreeTreatTickSec = -1;
        deps.updateUI();
      }

      const whistleRemMs = deps.getWhistleCooldownMs(freshNowMs);
      if (whistleRemMs > 0) {
        const whistleRemSec = Math.ceil(whistleRemMs / 1000);
        if (whistleRemSec !== lastWhistleCooldownTickSec) {
          lastWhistleCooldownTickSec = whistleRemSec;
          deps.refreshWhistleButton(freshNowMs);
        }
      } else if (lastWhistleCooldownTickSec !== -1) {
        lastWhistleCooldownTickSec = -1;
        deps.refreshWhistleButton(freshNowMs);
      }

      if (state.feastAnimTimer > 0) state.feastAnimTimer = Math.max(0, state.feastAnimTimer - dt);

      const prevMoodInfo = deps.getPackHappinessInfo();
      const prevMoodRounded = prevMoodInfo.roundedPct;
      const prevMoodTier = prevMoodInfo.tier;
      const activeTreats = deps.getActiveTreatTypeCount();
      const moodCap = deps.getPackHappinessCap();
      const currentAppetite = deps.getLiveTreatAppetiteInfo(freshNowMs);
      const overnightRestNow = isOvernightRestAt(freshNowMs);
      if (activeTreats > 0) {
        state.lastTreatAt = freshNowMs;
        const trickle = Math.min(0.45, activeTreats * HAPPINESS_TREAT_TRICKLE_PER_SEC) * dt;
        deps.addPackHappiness(trickle, true);
      } else {
        const cozyFloor = deps.getCozyFloor(freshNowMs);
        const effectiveFloor = deps.getEffectiveHappinessFloor(freshNowMs);
        const minBound = Math.min(effectiveFloor, HAPPINESS_CRAVING_MIN_FLOOR);
        let cur = typeof state.packHappiness === 'number' && Number.isFinite(state.packHappiness)
          ? state.packHappiness
          : cozyFloor;
        if (cur > moodCap) {
          cur = moodCap;
        }
        if (cur < effectiveFloor) {
          cur = Math.min(effectiveFloor, cur + HAPPINESS_FLOOR_RECOVERY_PER_SEC * dt);
        } else if (!overnightRestNow && cur >= 90) {
          const ecstaticCoolPerSec =
            (HAPPINESS_ECSTATIC_LIVE_COOL_PER_MIN / 60) *
            deps.getEcstaticDecorDecayMult() *
            deps.getPackTraitBonuses().moodDecayMult *
            currentAppetite.decayMult;
          cur = Math.max(effectiveFloor, cur - ecstaticCoolPerSec * dt);
        } else if (!overnightRestNow && cur > effectiveFloor) {
          const decayableSpan = Math.max(0, 90 - cozyFloor);
          const liveCoolPerSec =
            (decayableSpan / (HAPPINESS_LIVE_FULL_DECAY_HOURS * 3600)) *
            deps.getPackTraitBonuses().moodDecayMult *
            currentAppetite.decayMult;
          cur = Math.max(effectiveFloor, cur - liveCoolPerSec * dt);
        }
        state.packHappiness = Math.max(minBound, Math.min(moodCap, cur));
      }
      const appetiteChanged = lastLiveAppetiteState !== currentAppetite.state;
      lastLiveAppetiteState = currentAppetite.state;
      const overnightRestChanged = lastLiveOvernightRest !== overnightRestNow;
      lastLiveOvernightRest = overnightRestNow;
      const nextMoodInfo = deps.getPackHappinessInfo();
      const rolledOverWeek = deps.applyParkScoreHappinessSegment(
        Math.max(0, freshNowMs - dt * 1000),
        freshNowMs,
        state.packHappiness
      );
      if (rolledOverWeek) {
        deps.syncTodayCheckInToWeeklyParkScore(freshNowMs);
        deps.syncDailyGoalsToWeeklyParkScore(freshNowMs);
        deps.refreshParkScoreHUD(freshNowMs, false);
        deps.saveGameAt(freshNowMs);
        deps.maybeShowWeeklyScoreModal();
      } else if (freshNowMs - deps.getLastParkScoreLiveHudAt() >= 1000) {
        deps.refreshParkScoreHUD(freshNowMs, false);
      }
      if (nextMoodInfo.tier !== prevMoodTier) {
        deps.updateUI();
      } else if (nextMoodInfo.roundedPct !== prevMoodRounded || appetiteChanged || overnightRestChanged) {
        deps.refreshMoodHUD();
      }

      deps.audioController.stepAmbientEvent(dt);

      if (parkBarkCooldown > 0) {
        parkBarkCooldown = Math.max(0, parkBarkCooldown - dt);
      }
      if (parkBarkCooldown <= 0 && dogs.length > 0) {
        const awakeBarkReadyDogs = dogs.filter(d => d.canBark());
        if (awakeBarkReadyDogs.length > 0) {
          const barker = awakeBarkReadyDogs[Math.floor(Math.random() * awakeBarkReadyDogs.length)];
          if (barker.triggerBark()) {
            parkBarkCooldown = PARK_BARK_MIN_COOLDOWN + Math.random() * (PARK_BARK_MAX_COOLDOWN - PARK_BARK_MIN_COOLDOWN);
          } else {
            parkBarkCooldown = 1.5;
          }
        } else {
          parkBarkCooldown = 1.5;
        }
      }

      deps.stepToys(dt);

      const nowMs = Date.now();
      const { viewportW, viewportH } = deps.camera.getViewportSize();
      const liveFullMoon = isFullMoonDay(nowMs);
      if (!document.hidden && liveFullMoon !== deps.getLastFullMoonActive()) {
        deps.setLastFullMoonActive(liveFullMoon);
        if (liveFullMoon) {
          deps.addFloatingText(
            viewportW / 2,
            Math.max(122, viewportH * 0.21),
            'Full Moon All-Day Bonus! (2× Bones · +10% Magic · 1.5× Shiny)',
            '#dbeafe'
          );
          deps.audioController.sfx.gather();
        }
        deps.renderDogsShop();
        deps.updateUI();
        deps.refreshWeatherHUD();
      }
      const liveHour = deps.getHourBucket(nowMs);
      if (!document.hidden && liveHour !== deps.getCurrentWeatherHour()) {
        const prevWeatherId = deps.getCurrentWeather().id;
        deps.setCurrentWeatherHour(liveHour);
        const w = deps.getCurrentWeather();
        if (w.id !== prevWeatherId && state.onboarding.coreCompleted) {
          deps.markLiveWeatherTransitionSeen();
        }
        const recordedWeather = deps.recordWeatherExperience(w.id, nowMs);
        if (w.id !== prevWeatherId || w.id !== 'aurora') {
          deps.addFloatingText(
            viewportW / 2,
            Math.max(96, viewportH * 0.16),
            w.id === 'aurora' ? `Rare ${w.name}! (${w.modLabel})` : `${w.name} (${w.shortMod})`,
            w.id === 'aurora' ? '#7efce0' : '#ffeaa7'
          );
          deps.audioController.sfx.gather();
        }
        if (recordedWeather) {
          deps.requestSave();
        }
        deps.audioController.updateAmbientBed();
        deps.renderDogsShop();
        deps.renderRosterTab();
        deps.renderDogBoxTab();
        if (deps.hasActiveDogManageModal() && deps.isModalCurrentlyOpen('dogManageModal')) {
          deps.renderDogManageModal();
        }
        deps.updateUI();
        deps.syncOnboardingUI(true);
      } else if (weatherPopoverEl && weatherPopoverEl.style.display !== 'none') {
        deps.refreshWeatherHUD();
      }

      const activeWeatherId = deps.getCurrentWeather().id;
      deps.renderingController.stepWeatherAtmosphere(dt, activeWeatherId);

      if (now - lastCanvasBoxCheckAt >= 250) {
        lastCanvasBoxCheckAt = now;
        const liveCanvasW = deps.canvas.clientWidth;
        const liveCanvasH = deps.canvas.clientHeight;
        if (
          liveCanvasW >= 240 &&
          liveCanvasH >= 240 &&
          (Math.abs(liveCanvasW - viewportW) > 1 || Math.abs(liveCanvasH - viewportH) > 1)
        ) {
          deps.camera.resize(true);
        }
      }

      deps.renderingController.renderFrame(dt, now, nowMs);

      if (deps.isDirtyUiPending() && now - deps.getLastCoalescedUiFlushAt() >= 180) {
        deps.updateUI();
      }

      const isRosterOpen = Boolean(
        gameModal &&
        gameModal.style.display === 'flex' &&
        cachedRosterTabEl &&
        cachedRosterTabEl.classList.contains('active')
      );
      const isMoodPopoverOpen = Boolean(moodPopoverEl && moodPopoverEl.style.display !== 'none');
      if ((isRosterOpen || isMoodPopoverOpen) && now - lastMoodUiRefresh > 400) {
        lastMoodUiRefresh = now;
        deps.refreshMoodHUD();
      }

      const isPointerDownInRoster = deps.containerHasActivePointer(cachedRosterTabEl);
      if (
        isRosterOpen &&
        document.activeElement?.tagName !== 'INPUT' &&
        !isPointerDownInRoster &&
        now - lastRosterUiRefresh > 900
      ) {
        lastRosterUiRefresh = now;
        deps.refreshRosterTabLiveStats();
      }
    } catch (err) {
      console.error('Game loop error caught:', err);
    }

    if (!stopped) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function startFrameLoop(now: number): void {
    loop(now);
    reportFirstFrame();
  }

  return {
    start(): void {
      stopped = false;
      lastTime = performance.now();
      rafId = requestAnimationFrame(startFrameLoop);
    },
    stop(): void {
      stopped = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    resetParkBarkCooldown(): void {
      parkBarkCooldown = PARK_BARK_MIN_COOLDOWN + Math.random() * (PARK_BARK_MAX_COOLDOWN - PARK_BARK_MIN_COOLDOWN);
    },
    syncLastTime(ts: number): void {
      lastTime = ts;
    }
  };
}
