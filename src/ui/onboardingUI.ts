/**
 * Modular Interactive Onboarding & Spotlight Coachmark UI controller for PupperPark.
 *
 * Renders:
 *  1. Non-blocking live spotlight ring around the actual HUD/drawer/canvas target element.
 *  2. Compact floating PupperPark coachmark card with progress bar, clear action prompt,
 *     live sub-step counter, Skip button, optional Got It button, and Pause/Hide control.
 *  3. Interactive Lessons directory inside the existing `#helpModal` so players can
 *     revisit/replay completed or skipped lessons anytime, or resume a paused guide.
 */

import { PupperParkSfx } from '../audioEngine';
import {
  CORE_LESSON_IDS,
  DISCOVERY_LESSON_IDS,
  ONBOARDING_LESSONS,
  OnboardingEventType,
  OnboardingLessonDef,
  OnboardingLessonId,
  OnboardingMilestoneContext,
  OnboardingState,
  applyOnboardingEvent,
  completeOnboardingLesson,
  getCoreProgressSummary,
  getOnboardingLesson,
  maybeActivateDiscoveryMilestone,
  setOnboardingPaused,
  skipOnboardingLesson
} from '../onboarding';

export interface SpotlightBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ClipBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Computes the screen-space spotlight rect clipped cleanly to the visible bounds of
 * the viewport and any scrollable/overflow-clipping ancestor containers.
 * Returns null if the target has scrolled mostly or fully out of its clipping bounds.
 */
export function computeClippedSpotlightRect(
  targetRect: SpotlightBox,
  clipBounds: ClipBounds,
  pad = 4
): { x: number; y: number; width: number; height: number } | null {
  if (targetRect.width <= 0 || targetRect.height <= 0) return null;
  if (clipBounds.right <= clipBounds.left || clipBounds.bottom <= clipBounds.top) return null;

  const visLeft = Math.max(targetRect.left, clipBounds.left);
  const visRight = Math.min(targetRect.right, clipBounds.right);
  const visTop = Math.max(targetRect.top, clipBounds.top);
  const visBottom = Math.min(targetRect.bottom, clipBounds.bottom);
  const visW = visRight - visLeft;
  const visH = visBottom - visTop;

  const minVisibleW = Math.min(12, targetRect.width * 0.4);
  const minVisibleH = Math.min(12, targetRect.height * 0.4);
  if (visW < minVisibleW || visH < minVisibleH) {
    return null;
  }

  const snapHalf = (v: number): number => Math.round(v * 2) / 2;
  const x0 = snapHalf(Math.max(clipBounds.left, visLeft - pad));
  const y0 = snapHalf(Math.max(clipBounds.top, visTop - pad));
  const x1 = snapHalf(Math.min(clipBounds.right, visRight + pad));
  const y1 = snapHalf(Math.min(clipBounds.bottom, visBottom + pad));
  const width = snapHalf(x1 - x0);
  const height = snapHalf(y1 - y0);
  if (width < 10 || height < 10) return null;
  return { x: x0, y: y0, width, height };
}

export interface OnboardingUIDeps {
  getOnboardingState: () => OnboardingState;
  getMilestoneContext: () => OnboardingMilestoneContext;
  isAnyCutsceneActive: () => boolean;
  isMenuOpen: () => boolean;
  getActiveMenuTabId: () => string | null;
  hasBlockingModalOpen: () => boolean;
  isMovingDecor?: () => boolean;
  isDecorPickedForMove?: () => boolean;
  getParkSignScreenRect?: () => { left: number; top: number; width: number; height: number } | null;
  stopDecorMoveMode?: () => void;
  isFreeTreatOnCooldown?: () => boolean;
  closeHelpModal: () => void;
  closeMenu: () => void;
  initAudio: () => void;
  sfx: PupperParkSfx;
  requestSave: () => void;
  onCoreCompleted?: () => void;
}

export interface OnboardingUIController {
  notifyEvent: (event: OnboardingEventType) => void;
  checkMilestones: () => void;
  sync: () => void;
  renderLessonsModal: () => void;
  startLessonReplay: (lessonId: OnboardingLessonId) => void;
  resumeGuide: () => void;
  isCoachVisible: () => boolean;
  pauseActiveCoach: () => void;
}

const CELEBRATION_MS = 2000;

export function createOnboardingUI(deps: OnboardingUIDeps): OnboardingUIController {
  const coachEl = document.getElementById('onboardingCoach');
  const spotlightEl = document.getElementById('onboardingSpotlight');
  const canvasSpotEl = document.getElementById('onboardingCanvasSpot');
  const kickerEl = document.getElementById('onboardingCoachKicker');
  const titleEl = document.getElementById('onboardingCoachTitle');
  const descEl = document.getElementById('onboardingCoachDesc');
  const actionTextEl = document.getElementById('onboardingCoachActionText');
  const actionCountEl = document.getElementById('onboardingCoachActionCount');
  const progressBarEl = document.getElementById('onboardingCoachProgress');
  const btnAckEl = document.getElementById('btnOnboardingAck') as HTMLButtonElement | null;
  const btnSkipEl = document.getElementById('btnOnboardingSkip') as HTMLButtonElement | null;
  const btnPauseEl = document.getElementById('btnOnboardingPause') as HTMLButtonElement | null;

  const helpLessonsListEl = document.getElementById('helpLessonsList');
  const helpLessonsProgressEl = document.getElementById('helpLessonsProgress');
  const btnResumeGuideEl = document.getElementById('btnHelpResumeGuide') as HTMLButtonElement | null;
  const helpTabBtns = document.querySelectorAll<HTMLButtonElement>('[data-help-subtab]');

  let replayLessonId: OnboardingLessonId | null = null;
  let celebrationText: string | null = null;
  let celebrationTimer: number | null = null;
  let spotlightRafId: number | null = null;
  let lastScrolledTarget: Element | null = null;
  let coachVisible = false;

  function setActiveHelpSubtab(targetId: 'help-sub-lessons' | 'help-sub-reference'): void {
    helpTabBtns.forEach(btn => {
      const match = btn.dataset.helpSubtab === targetId;
      btn.classList.toggle('active', match);
      btn.setAttribute('aria-selected', String(match));
    });
    const lessonsPanel = document.getElementById('help-sub-lessons');
    const refPanel = document.getElementById('help-sub-reference');
    lessonsPanel?.classList.toggle('active', targetId === 'help-sub-lessons');
    refPanel?.classList.toggle('active', targetId === 'help-sub-reference');
  }

  helpTabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      deps.initAudio();
      deps.sfx.uiClick();
      const target = btn.dataset.helpSubtab === 'help-sub-reference' ? 'help-sub-reference' : 'help-sub-lessons';
      setActiveHelpSubtab(target);
      if (target === 'help-sub-lessons') {
        renderLessonsModal();
      }
    });
  });

  function getDisplayedLesson(): OnboardingLessonDef | null {
    const ob = deps.getOnboardingState();
    const id = replayLessonId ?? (ob.paused ? null : ob.activeLessonId);
    return getOnboardingLesson(id);
  }

  function getAncestorClipBounds(el: HTMLElement): ClipBounds {
    const clip: ClipBounds = {
      left: 0,
      top: 0,
      right: window.innerWidth || 0,
      bottom: window.innerHeight || 0
    };
    let parent = el.parentElement;
    while (parent && parent !== document.body && parent !== document.documentElement) {
      const cs = window.getComputedStyle(parent);
      const clipsX =
        cs.overflowX === 'hidden' ||
        cs.overflowX === 'auto' ||
        cs.overflowX === 'scroll' ||
        cs.overflowX === 'clip';
      const clipsY =
        cs.overflowY === 'hidden' ||
        cs.overflowY === 'auto' ||
        cs.overflowY === 'scroll' ||
        cs.overflowY === 'clip';
      if (clipsX || clipsY) {
        const pr = parent.getBoundingClientRect();
        const innerLeft = pr.left + parent.clientLeft;
        const innerTop = pr.top + parent.clientTop;
        const innerRight = parent.clientWidth > 0 ? innerLeft + parent.clientWidth : pr.right;
        const innerBottom = parent.clientHeight > 0 ? innerTop + parent.clientHeight : pr.bottom;
        if (clipsX) {
          clip.left = Math.max(clip.left, innerLeft);
          clip.right = Math.min(clip.right, innerRight);
        }
        if (clipsY) {
          clip.top = Math.max(clip.top, innerTop);
          clip.bottom = Math.min(clip.bottom, innerBottom);
        }
      }
      parent = parent.parentElement;
    }
    return clip;
  }

  function resolveSpotlightTarget(lesson: OnboardingLessonDef): {
    el: HTMLElement | null;
    customRect: { left: number; top: number; width: number; height: number } | null;
    useCanvasSpot: boolean;
  } {
    const menuOpen = deps.isMenuOpen();
    const movingDecor = Boolean(deps.isMovingDecor?.());

    if (movingDecor && lesson.allowDuringMoveDecor && !menuOpen) {
      if (deps.isDecorPickedForMove?.()) {
        // Once the Park Sign is picked up, keep the island unobstructed so open tiles are clearly visible
        return { el: null, customRect: null, useCanvasSpot: false };
      }
      const signRect = deps.getParkSignScreenRect?.() ?? null;
      return { el: null, customRect: signRect, useCanvasSpot: false };
    }

    if (lesson.target.isCanvasSpot && !menuOpen) {
      return { el: null, customRect: null, useCanvasSpot: true };
    }

    let selector: string | null = null;
    if (!menuOpen) {
      selector = lesson.target.closedSelector;
    } else if (
      lesson.target.requiredTabId &&
      deps.getActiveMenuTabId() === lesson.target.requiredTabId &&
      lesson.target.inTabSelector
    ) {
      selector = lesson.target.inTabSelector;
    } else {
      selector = lesson.target.openSelector || lesson.target.closedSelector;
    }

    if (!selector) return { el: null, customRect: null, useCanvasSpot: false };
    const found = document.querySelector<HTMLElement>(selector);
    if (!found) return { el: null, customRect: null, useCanvasSpot: false };

    const rect = found.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { el: null, customRect: null, useCanvasSpot: false };
    }

    if (menuOpen && found !== lastScrolledTarget) {
      lastScrolledTarget = found;
      ensureTargetComfortablyVisible(found);
    }

    return { el: found, customRect: null, useCanvasSpot: false };
  }

  function ensureTargetComfortablyVisible(el: HTMLElement): void {
    const margin = 14;
    let scrolledVertically = false;
    let parent = el.parentElement;
    while (parent && parent !== document.body && parent !== document.documentElement) {
      const cs = window.getComputedStyle(parent);
      const canScrollY =
        (cs.overflowY === 'auto' || cs.overflowY === 'scroll') &&
        parent.scrollHeight > parent.clientHeight + 1;
      const canScrollX =
        (cs.overflowX === 'auto' || cs.overflowX === 'scroll') &&
        parent.scrollWidth > parent.clientWidth + 1;
      if (canScrollY || canScrollX) {
        const er = el.getBoundingClientRect();
        const pr = parent.getBoundingClientRect();
        if (canScrollY) {
          if (er.top < pr.top + margin) {
            const delta = er.top - (pr.top + margin);
            parent.scrollTo({ top: Math.max(0, parent.scrollTop + delta), behavior: 'smooth' });
            scrolledVertically = true;
          } else if (er.bottom > pr.bottom - margin) {
            const delta = er.bottom - (pr.bottom - margin);
            parent.scrollTo({ top: parent.scrollTop + delta, behavior: 'smooth' });
            scrolledVertically = true;
          }
        }
        if (canScrollX) {
          if (er.left < pr.left + margin || er.right > pr.right - margin) {
            const targetCenter = er.left + er.width * 0.5;
            const containerCenter = pr.left + pr.width * 0.5;
            parent.scrollTo({
              left: Math.max(0, parent.scrollLeft + (targetCenter - containerCenter)),
              behavior: 'smooth'
            });
          }
        }
      }
      parent = parent.parentElement;
    }
    if (!scrolledVertically) {
      try {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      } catch {
        // Ignore older browsers without scrollIntoView options
      }
    }
  }

  function getConcentricSpotlightRadius(el: HTMLElement, pad: number): string {
    const raw = window.getComputedStyle(el).borderRadius || '';
    const firstNum = Number.parseFloat(raw);
    if (!Number.isFinite(firstNum) || firstNum <= 0) return '12px';
    if (firstNum >= 100) return '999px';
    return `${Math.round((firstNum + pad) * 2) / 2}px`;
  }

  function hideSpotlights(): void {
    if (spotlightEl) {
      spotlightEl.classList.remove('is-visible');
    }
    if (canvasSpotEl) {
      canvasSpotEl.classList.remove('is-visible');
    }
  }

  function stopSpotlightLoop(): void {
    if (spotlightRafId !== null) {
      window.cancelAnimationFrame(spotlightRafId);
      spotlightRafId = null;
    }
    hideSpotlights();
  }

  function updateSpotlightPosition(): void {
    if (!coachVisible) {
      stopSpotlightLoop();
      return;
    }

    const lesson = getDisplayedLesson();
    if (!lesson || celebrationText) {
      hideSpotlights();
    } else {
      const { el, customRect, useCanvasSpot } = resolveSpotlightTarget(lesson);
      if (useCanvasSpot) {
        if (spotlightEl) spotlightEl.classList.remove('is-visible');
        if (canvasSpotEl) canvasSpotEl.classList.add('is-visible');
      } else if (customRect && spotlightEl) {
        if (canvasSpotEl) canvasSpotEl.classList.remove('is-visible');
        const vw = window.innerWidth || 0;
        const vh = window.innerHeight || 0;
        const clipped = computeClippedSpotlightRect(
          {
            left: customRect.left,
            top: customRect.top,
            right: customRect.left + customRect.width,
            bottom: customRect.top + customRect.height,
            width: customRect.width,
            height: customRect.height
          },
          { left: 0, top: 0, right: vw, bottom: vh },
          4
        );
        if (!clipped) {
          spotlightEl.classList.remove('is-visible');
        } else {
          spotlightEl.style.transform = `translate3d(${clipped.x}px, ${clipped.y}px, 0)`;
          spotlightEl.style.width = `${clipped.width}px`;
          spotlightEl.style.height = `${clipped.height}px`;
          spotlightEl.style.borderRadius = '14px';
          spotlightEl.classList.add('is-visible');
        }
      } else if (el && spotlightEl) {
        if (canvasSpotEl) canvasSpotEl.classList.remove('is-visible');
        const pad = 4;
        const rect = el.getBoundingClientRect();
        const clipBounds = getAncestorClipBounds(el);
        const clipped = computeClippedSpotlightRect(rect, clipBounds, pad);
        if (!clipped) {
          spotlightEl.classList.remove('is-visible');
        } else {
          spotlightEl.style.transform = `translate3d(${clipped.x}px, ${clipped.y}px, 0)`;
          spotlightEl.style.width = `${clipped.width}px`;
          spotlightEl.style.height = `${clipped.height}px`;
          spotlightEl.style.borderRadius = getConcentricSpotlightRadius(el, pad);
          spotlightEl.classList.add('is-visible');
        }
      } else {
        hideSpotlights();
      }
    }

    spotlightRafId = window.requestAnimationFrame(updateSpotlightPosition);
  }

  function ensureSpotlightLoop(): void {
    if (spotlightRafId === null && coachVisible) {
      spotlightRafId = window.requestAnimationFrame(updateSpotlightPosition);
    }
  }

  function renderProgressSegments(ob: OnboardingState, activeLesson: OnboardingLessonDef): void {
    if (!progressBarEl) return;
    if (activeLesson.track !== 'core') {
      progressBarEl.style.display = 'none';
      return;
    }
    progressBarEl.style.display = 'grid';
    progressBarEl.innerHTML = '';
    for (const id of CORE_LESSON_IDS) {
      const seg = document.createElement('span');
      seg.className = 'onboarding-progress-seg';
      const st = ob.lessons[id];
      if (st === 'completed') {
        seg.classList.add('is-done');
      } else if (st === 'skipped') {
        seg.classList.add('is-skipped');
      }
      if (id === activeLesson.id) {
        seg.classList.add('is-active');
      }
      progressBarEl.appendChild(seg);
    }
  }

  function sync(): void {
    if (!coachEl) return;
    const ctx = deps.getMilestoneContext();
    const ob = deps.getOnboardingState();

    const lesson = getDisplayedLesson();
    const movingDecor = Boolean(deps.isMovingDecor?.());
    const suppressedByMoveMode = movingDecor && !celebrationText && !lesson?.allowDuringMoveDecor;

    const shouldSuppress =
      !ctx.hasSeenIntro ||
      deps.isAnyCutsceneActive() ||
      deps.hasBlockingModalOpen() ||
      suppressedByMoveMode;

    if (shouldSuppress || (!lesson && !celebrationText)) {
      coachVisible = false;
      coachEl.classList.remove('is-visible', 'is-celebrating');
      coachEl.setAttribute('aria-hidden', 'true');
      stopSpotlightLoop();
      return;
    }

    const menuOpen = deps.isMenuOpen();
    coachEl.classList.toggle('is-top-dock', menuOpen);
    coachEl.classList.toggle('is-celebrating', Boolean(celebrationText));

    if (celebrationText) {
      if (kickerEl) kickerEl.textContent = 'Lesson Complete';
      if (titleEl) titleEl.textContent = celebrationText;
      if (descEl) descEl.textContent = '';
      if (actionTextEl) actionTextEl.textContent = 'Nice work!';
      if (actionCountEl) actionCountEl.style.display = 'none';
      if (btnAckEl) btnAckEl.style.display = 'none';
      if (btnSkipEl) btnSkipEl.style.display = 'none';
      if (btnPauseEl) btnPauseEl.style.display = 'none';
      if (progressBarEl) progressBarEl.style.display = 'none';
    } else if (lesson) {
      const summary = getCoreProgressSummary(ob);
      const isReplay = replayLessonId === lesson.id;
      const kickerBase =
        lesson.track === 'core'
          ? `Lesson ${lesson.order} of ${summary.totalCount}`
          : 'Park Discovery';
      if (kickerEl) {
        kickerEl.textContent = isReplay ? `${kickerBase} · Replay` : kickerBase;
      }
      if (titleEl) titleEl.textContent = lesson.title;
      if (descEl) descEl.textContent = lesson.summary;

      const curCount = Math.max(0, Math.floor(Number(ob.stepProgress[lesson.id]) || 0));
      const activeTabId = deps.getActiveMenuTabId();
      const onRequiredTab = Boolean(menuOpen && lesson.target.requiredTabId && activeTabId === lesson.target.requiredTabId);
      const freeTreatOnCooldown = Boolean(lesson.id === 'upgrades' && deps.isFreeTreatOnCooldown?.());

      let dynamicPrompt: string;
      if (movingDecor && lesson.allowDuringMoveDecor && !menuOpen) {
        if (deps.isDecorPickedForMove?.()) {
          dynamicPrompt = lesson.moveModePlacePrompt || lesson.actionPrompt;
        } else {
          const hasParkSign = Boolean(deps.getParkSignScreenRect?.());
          dynamicPrompt = hasParkSign
            ? lesson.moveModePickPrompt || lesson.actionPrompt
            : 'Tap any placed decoration or doghouse to pick it up';
        }
      } else if (onRequiredTab && freeTreatOnCooldown) {
        dynamicPrompt = 'Happy Snaps are recharging—toss any treat or tap Got It';
      } else if (onRequiredTab) {
        dynamicPrompt = lesson.inTabActionPrompt || lesson.openActionPrompt || lesson.actionPrompt;
      } else if (menuOpen) {
        dynamicPrompt = lesson.openActionPrompt || lesson.actionPrompt;
      } else {
        dynamicPrompt = lesson.actionPrompt;
      }

      if (actionTextEl) {
        actionTextEl.textContent = dynamicPrompt;
      }
      if (actionCountEl) {
        if (lesson.targetCount > 1) {
          actionCountEl.textContent = `${Math.min(lesson.targetCount, curCount)} / ${lesson.targetCount}`;
          actionCountEl.style.display = 'inline';
        } else {
          actionCountEl.style.display = 'none';
        }
      }

      renderProgressSegments(ob, lesson);

      const allowAck = Boolean(lesson.allowManualAcknowledge) || freeTreatOnCooldown;
      if (btnAckEl) {
        btnAckEl.style.display = allowAck ? 'inline-flex' : 'none';
        btnAckEl.textContent = 'Got It';
      }
      if (btnSkipEl) {
        btnSkipEl.style.display = 'inline-flex';
        btnSkipEl.textContent = isReplay ? 'Close' : 'Skip';
      }
      if (btnPauseEl) {
        btnPauseEl.style.display = 'inline-flex';
      }
    }

    coachVisible = true;
    coachEl.classList.add('is-visible');
    coachEl.setAttribute('aria-hidden', 'false');
    ensureSpotlightLoop();
  }

  function triggerCelebration(message: string): void {
    celebrationText = message;
    if (celebrationTimer !== null) {
      window.clearTimeout(celebrationTimer);
    }
    sync();
    celebrationTimer = window.setTimeout(() => {
      celebrationTimer = null;
      celebrationText = null;
      lastScrolledTarget = null;
      checkMilestones();
      sync();
    }, CELEBRATION_MS);
  }

  function handleCompletionFeedback(completedId: OnboardingLessonId, coreJustCompleted: boolean): void {
    const def = getOnboardingLesson(completedId);
    deps.sfx.collect();
    if (coreJustCompleted) {
      deps.onCoreCompleted?.();
      triggerCelebration('Park Basics Complete — Enjoy PupperPark!');
    } else if (def) {
      triggerCelebration(def.title);
    } else {
      sync();
    }
  }

  function notifyEvent(event: OnboardingEventType): void {
    const ctx = deps.getMilestoneContext();
    if (!ctx.hasSeenIntro) return;
    if (celebrationText) return;

    const ob = deps.getOnboardingState();
    const res = applyOnboardingEvent(ob, event, replayLessonId);
    if (!res.changed) return;

    if (res.completedLessonId && replayLessonId === res.completedLessonId) {
      replayLessonId = null;
    }

    if (res.completedLessonId === 'decor_move' && deps.isMovingDecor?.()) {
      deps.stopDecorMoveMode?.();
    }

    deps.requestSave();
    renderLessonsModal();

    if (res.completedLessonId) {
      handleCompletionFeedback(res.completedLessonId, res.coreJustCompleted);
    } else {
      deps.sfx.uiClick();
      sync();
    }
  }

  function checkMilestones(): void {
    if (replayLessonId || celebrationText) return;
    const ob = deps.getOnboardingState();
    const ctx = deps.getMilestoneContext();
    if (maybeActivateDiscoveryMilestone(ob, ctx)) {
      lastScrolledTarget = null;
      deps.requestSave();
      sync();
    }
  }

  function startLessonReplay(lessonId: OnboardingLessonId): void {
    const def = getOnboardingLesson(lessonId);
    if (!def) return;
    const ob = deps.getOnboardingState();
    delete ob.stepProgress[lessonId];
    replayLessonId = lessonId;
    celebrationText = null;
    if (celebrationTimer !== null) {
      window.clearTimeout(celebrationTimer);
      celebrationTimer = null;
    }
    lastScrolledTarget = null;
    deps.closeHelpModal();
    if (def.target.isCanvasSpot) {
      deps.closeMenu();
    }
    deps.sfx.uiClick();
    sync();
  }

  function resumeGuide(): void {
    const ob = deps.getOnboardingState();
    replayLessonId = null;
    ob.bypassedForExistingPlayer = false;
    setOnboardingPaused(ob, false);
    if (!ob.activeLessonId && ob.coreCompleted) {
      // If all core lessons were already completed/skipped, replay from lesson 1 cleanly
      replayLessonId = CORE_LESSON_IDS[0];
      delete ob.stepProgress[CORE_LESSON_IDS[0]];
    }
    lastScrolledTarget = null;
    deps.requestSave();
    deps.closeHelpModal();
    deps.sfx.uiClick();
    sync();
  }

  function pauseActiveCoach(): void {
    if (replayLessonId) {
      replayLessonId = null;
      lastScrolledTarget = null;
      sync();
      return;
    }
    const ob = deps.getOnboardingState();
    if (setOnboardingPaused(ob, true)) {
      deps.requestSave();
    }
    lastScrolledTarget = null;
    sync();
  }

  function renderLessonsModal(): void {
    if (!helpLessonsListEl) return;
    const ob = deps.getOnboardingState();
    const summary = getCoreProgressSummary(ob);

    if (helpLessonsProgressEl) {
      const doneCore = summary.completedCount;
      helpLessonsProgressEl.textContent = `${doneCore} / ${summary.totalCount} Core Lessons Completed`;
    }

    if (btnResumeGuideEl) {
      if (!ob.coreCompleted && (ob.paused || ob.activeLessonId)) {
        btnResumeGuideEl.style.display = 'inline-flex';
        btnResumeGuideEl.textContent = ob.paused ? 'Resume Interactive Guide' : 'Continue Active Lesson';
      } else {
        btnResumeGuideEl.style.display = 'none';
      }
    }

    helpLessonsListEl.innerHTML = '';

    const appendSection = (heading: string, ids: readonly OnboardingLessonId[]): void => {
      const secHead = document.createElement('div');
      secHead.className = 'help-lesson-section-title';
      secHead.textContent = heading;
      helpLessonsListEl.appendChild(secHead);

      for (const id of ids) {
        const def = getOnboardingLesson(id);
        if (!def) continue;
        const st = ob.lessons[id] || 'pending';
        const isCurrent = ob.activeLessonId === id && !ob.paused;

        const row = document.createElement('div');
        row.className = 'help-lesson-row';
        if (st === 'completed') row.classList.add('is-completed');
        if (isCurrent) row.classList.add('is-current');

        const info = document.createElement('div');
        info.className = 'help-lesson-info';

        const topLine = document.createElement('div');
        topLine.className = 'help-lesson-top';

        const nameEl = document.createElement('strong');
        nameEl.textContent = def.track === 'core' ? `${def.order}. ${def.title}` : def.title;

        const statusEl = document.createElement('span');
        statusEl.className = `help-lesson-status is-${st}`;
        statusEl.textContent =
          st === 'completed'
            ? 'Completed'
            : isCurrent
              ? 'Active'
              : st === 'skipped'
                ? 'Skipped'
                : 'Ready';

        topLine.appendChild(nameEl);
        topLine.appendChild(statusEl);

        const desc = document.createElement('p');
        desc.className = 'help-lesson-desc';
        desc.textContent = def.summary;

        info.appendChild(topLine);
        info.appendChild(desc);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'help-lesson-btn';
        btn.textContent = st === 'completed' ? 'Replay' : 'Start';
        btn.addEventListener('click', () => {
          deps.initAudio();
          startLessonReplay(id);
        });

        row.appendChild(info);
        row.appendChild(btn);
        helpLessonsListEl.appendChild(row);
      }
    };

    appendSection('Core Park Basics', CORE_LESSON_IDS);
    appendSection('Progressive Park Discoveries', DISCOVERY_LESSON_IDS);
  }

  btnAckEl?.addEventListener('click', () => {
    deps.initAudio();
    const ob = deps.getOnboardingState();
    const isReplay = replayLessonId !== null;
    const targetId = replayLessonId ?? ob.activeLessonId;
    const res = completeOnboardingLesson(ob, targetId, isReplay);
    if (!res.changed) return;
    if (isReplay) replayLessonId = null;
    deps.requestSave();
    renderLessonsModal();
    if (res.completedLessonId) {
      handleCompletionFeedback(res.completedLessonId, res.coreJustCompleted);
    } else {
      sync();
    }
  });

  btnSkipEl?.addEventListener('click', () => {
    deps.initAudio();
    deps.sfx.uiClick();
    const skippedLessonId = replayLessonId ?? deps.getOnboardingState().activeLessonId;
    if (skippedLessonId === 'decor_move' && deps.isMovingDecor?.()) {
      deps.stopDecorMoveMode?.();
    }
    if (replayLessonId) {
      replayLessonId = null;
      lastScrolledTarget = null;
      sync();
      return;
    }
    const ob = deps.getOnboardingState();
    const res = skipOnboardingLesson(ob);
    if (res.changed) {
      if (res.coreJustCompleted) {
        deps.onCoreCompleted?.();
      }
      deps.requestSave();
      renderLessonsModal();
    }
    lastScrolledTarget = null;
    checkMilestones();
    sync();
  });

  btnPauseEl?.addEventListener('click', () => {
    deps.initAudio();
    deps.sfx.uiClick();
    pauseActiveCoach();
  });

  btnResumeGuideEl?.addEventListener('click', () => {
    deps.initAudio();
    resumeGuide();
  });

  window.addEventListener('resize', () => {
    if (coachVisible) {
      updateSpotlightPosition();
    }
  });

  // Expose lesson catalog count check to satisfy tree-shaking clarity
  void ONBOARDING_LESSONS.length;

  return {
    notifyEvent,
    checkMilestones,
    sync,
    renderLessonsModal,
    startLessonReplay,
    resumeGuide,
    isCoachVisible: () => coachVisible,
    pauseActiveCoach
  };
}
