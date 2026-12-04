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

export interface OnboardingUIDeps {
  getOnboardingState: () => OnboardingState;
  getMilestoneContext: () => OnboardingMilestoneContext;
  isAnyCutsceneActive: () => boolean;
  isMenuOpen: () => boolean;
  getActiveMenuTabId: () => string | null;
  hasBlockingModalOpen: () => boolean;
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

  function resolveSpotlightTarget(lesson: OnboardingLessonDef): {
    el: HTMLElement | null;
    useCanvasSpot: boolean;
  } {
    const menuOpen = deps.isMenuOpen();
    if (lesson.target.isCanvasSpot && !menuOpen) {
      return { el: null, useCanvasSpot: true };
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

    if (!selector) return { el: null, useCanvasSpot: false };
    const found = document.querySelector<HTMLElement>(selector);
    if (!found) return { el: null, useCanvasSpot: false };

    const rect = found.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { el: null, useCanvasSpot: false };
    }

    if (menuOpen && found !== lastScrolledTarget) {
      lastScrolledTarget = found;
      try {
        found.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      } catch {
        // Ignore older browsers without scrollIntoView options
      }
    }

    return { el: found, useCanvasSpot: false };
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
      const { el, useCanvasSpot } = resolveSpotlightTarget(lesson);
      if (useCanvasSpot) {
        if (spotlightEl) spotlightEl.classList.remove('is-visible');
        if (canvasSpotEl) canvasSpotEl.classList.add('is-visible');
      } else if (el && spotlightEl) {
        if (canvasSpotEl) canvasSpotEl.classList.remove('is-visible');
        const rect = el.getBoundingClientRect();
        // Keep spotlight neatly inside visible viewport and avoid drawing below viewport
        const vw = window.innerWidth || 0;
        const vh = window.innerHeight || 0;
        if (rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) {
          spotlightEl.classList.remove('is-visible');
        } else {
          const pad = 5;
          const x = Math.max(2, Math.round(rect.left - pad));
          const y = Math.max(2, Math.round(rect.top - pad));
          const w = Math.max(12, Math.min(vw - x - 2, Math.round(rect.width + pad * 2)));
          const h = Math.max(12, Math.min(vh - y - 2, Math.round(rect.height + pad * 2)));
          const computedRadius = window.getComputedStyle(el).borderRadius || '12px';

          spotlightEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
          spotlightEl.style.width = `${w}px`;
          spotlightEl.style.height = `${h}px`;
          spotlightEl.style.borderRadius = computedRadius === '0px' ? '12px' : computedRadius;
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

    const shouldSuppress =
      !ctx.hasSeenIntro ||
      deps.isAnyCutsceneActive() ||
      deps.hasBlockingModalOpen();

    const lesson = getDisplayedLesson();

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
      const dynamicPrompt = onRequiredTab
        ? lesson.inTabActionPrompt || lesson.openActionPrompt || lesson.actionPrompt
        : menuOpen
          ? lesson.openActionPrompt || lesson.actionPrompt
          : lesson.actionPrompt;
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

      if (btnAckEl) {
        btnAckEl.style.display = lesson.allowManualAcknowledge ? 'inline-flex' : 'none';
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
