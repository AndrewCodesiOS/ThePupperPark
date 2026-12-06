import { describe, it, expect } from 'vitest';
import {
  CORE_LESSON_IDS,
  DISCOVERY_LESSON_IDS,
  ONBOARDING_LESSONS,
  ONBOARDING_SCHEMA_VERSION,
  OnboardingMilestoneContext,
  applyOnboardingEvent,
  completeOnboardingLesson,
  createBypassedOnboardingState,
  createInitialOnboardingState,
  detectExistingPlayerSave,
  evaluateDiscoveryMilestone,
  getCoreProgressSummary,
  getNextPendingCoreLessonId,
  maybeActivateDiscoveryMilestone,
  sanitizeOnboardingState,
  setOnboardingPaused,
  skipOnboardingLesson
} from '../onboarding';
import { computeClippedSpotlightRect } from '../ui/onboardingUI';
import { safeParseSaveJson, sanitizeCoreSaveFields } from '../saveSanitizer';

function makeBaseMilestoneCtx(overrides: Partial<OnboardingMilestoneContext> = {}): OnboardingMilestoneContext {
  return {
    hasSeenIntro: true,
    activeRosterCount: 1,
    maxActiveDogs: 5,
    dogBoxCount: 0,
    placedDecorCount: 0,
    packHappiness: 50,
    currentWeatherId: 'sunny',
    weathersSeenCount: 1,
    hasManor: false,
    parkExpanded: false,
    lifetimeBones: 100,
    prestigeLevel: 0,
    ...overrides
  };
}

describe('Interactive Onboarding System', () => {
  it('initializes first-time tutorial state cleanly with all 8 core lessons and 4 discovery lessons', () => {
    const initial = createInitialOnboardingState();

    expect(initial.version).toBe(ONBOARDING_SCHEMA_VERSION);
    expect(initial.bypassedForExistingPlayer).toBe(false);
    expect(initial.coreCompleted).toBe(false);
    expect(initial.paused).toBe(false);
    expect(initial.activeLessonId).toBe('digging');
    expect(initial.lessons).toEqual({});
    expect(initial.stepProgress).toEqual({});

    expect(CORE_LESSON_IDS).toHaveLength(10);
    expect(DISCOVERY_LESSON_IDS).toHaveLength(4);
    expect(ONBOARDING_LESSONS).toHaveLength(14);

    const uniqueIds = new Set(ONBOARDING_LESSONS.map(l => l.id));
    expect(uniqueIds.size).toBe(ONBOARDING_LESSONS.length);

    // Brand-new empty save initializes active onboarding rather than bypassing
    const freshSanitized = sanitizeCoreSaveFields({}, 1_760_000_000_000);
    expect(freshSanitized.onboarding.bypassedForExistingPlayer).toBe(false);
    expect(freshSanitized.onboarding.coreCompleted).toBe(false);
    expect(freshSanitized.onboarding.activeLessonId).toBe('digging');
  });

  it('progresses step-by-step through all 8 core lessons via real gameplay events', () => {
    const ob = createInitialOnboardingState();

    // Unrelated event during digging does not advance
    const ignored = applyOnboardingEvent(ob, 'open_weather_popover');
    expect(ignored.changed).toBe(false);
    expect(ob.activeLessonId).toBe('digging');

    // Lesson 1: Digging requires 3 grass taps
    expect(applyOnboardingEvent(ob, 'grass_tap').completedLessonId).toBeNull();
    expect(ob.stepProgress.digging).toBe(1);
    expect(applyOnboardingEvent(ob, 'grass_tap').completedLessonId).toBeNull();
    expect(ob.stepProgress.digging).toBe(2);

    const digDone = applyOnboardingEvent(ob, 'grass_tap');
    expect(digDone.completedLessonId).toBe('digging');
    expect(digDone.nextLessonId).toBe('auto_dogs');
    expect(ob.lessons.digging).toBe('completed');
    expect(ob.stepProgress.digging).toBeUndefined();

    // Lesson 2: Automatic dog behavior
    const autoDone = applyOnboardingEvent(ob, 'dog_auto_dig');
    expect(autoDone.completedLessonId).toBe('auto_dogs');
    expect(autoDone.nextLessonId).toBe('happiness_basics');

    // Lesson 3: Pack Happiness (petting, mood badge, or treats)
    const happyDone = applyOnboardingEvent(ob, 'pet_dog');
    expect(happyDone.completedLessonId).toBe('happiness_basics');
    expect(happyDone.nextLessonId).toBe('upgrades');

    // Lesson 4: Toys & Treats (giving free Happy Snaps to starter pup)
    expect(applyOnboardingEvent(ob, 'visit_tab_toys').changed).toBe(false);
    const upgDone = applyOnboardingEvent(ob, 'give_treat');
    expect(upgDone.completedLessonId).toBe('upgrades');
    expect(upgDone.nextLessonId).toBe('decor_move');

    // Lesson 5: Decor & Moving Items (Move/Remove -> tap Park Sign -> tap square to place)
    expect(applyOnboardingEvent(ob, 'visit_tab_decor').changed).toBe(false);
    const decorDone = applyOnboardingEvent(ob, 'move_decor');
    expect(decorDone.completedLessonId).toBe('decor_move');
    expect(decorDone.nextLessonId).toBe('dog_management');

    // Lesson 6: Dog management (Roster card inspection)
    const rosterDone = applyOnboardingEvent(ob, 'visit_tab_roster');
    expect(rosterDone.completedLessonId).toBe('dog_management');
    expect(rosterDone.nextLessonId).toBe('pack_management');

    // Lesson 7: Pack management (Dog Box / moving dogs)
    const boxDone = applyOnboardingEvent(ob, 'open_dog_box');
    expect(boxDone.completedLessonId).toBe('pack_management');
    expect(boxDone.nextLessonId).toBe('weather');

    // Lesson 8: Weather
    const weatherDone = applyOnboardingEvent(ob, 'open_weather_popover');
    expect(weatherDone.completedLessonId).toBe('weather');
    expect(weatherDone.nextLessonId).toBe('progression');
    expect(weatherDone.coreJustCompleted).toBe(false);

    // Lesson 9: Daily Goals & Park Score
    const progDone = applyOnboardingEvent(ob, 'visit_tab_goals');
    expect(progDone.completedLessonId).toBe('progression');
    expect(progDone.nextLessonId).toBe('treasures');
    expect(progDone.coreJustCompleted).toBe(false);

    // Lesson 10: Treasures & Relics
    const treasuresDone = applyOnboardingEvent(ob, 'visit_tab_perks');
    expect(treasuresDone.completedLessonId).toBe('treasures');
    expect(treasuresDone.nextLessonId).toBeNull();
    expect(treasuresDone.coreJustCompleted).toBe(true);
    expect(ob.coreCompleted).toBe(true);
    expect(ob.activeLessonId).toBeNull();

    const summary = getCoreProgressSummary(ob);
    expect(summary).toEqual({
      completedCount: 10,
      resolvedCount: 10,
      totalCount: 10,
      activeStepIndex: 10
    });
  });

  it('supports skipping individual lessons, manual Got It completion, and non-destructive replays', () => {
    const ob = createInitialOnboardingState();

    // Skip lesson 1 (digging) -> advances to lesson 2 (auto_dogs) and never repeats digging
    const skipRes = skipOnboardingLesson(ob);
    expect(skipRes.changed).toBe(true);
    expect(ob.lessons.digging).toBe('skipped');
    expect(ob.activeLessonId).toBe('auto_dogs');
    expect(getNextPendingCoreLessonId(ob)).toBe('auto_dogs');

    // Manual acknowledge completes lesson 2 cleanly
    const ackRes = completeOnboardingLesson(ob);
    expect(ackRes.completedLessonId).toBe('auto_dogs');
    expect(ob.lessons.auto_dogs).toBe('completed');
    expect(ob.activeLessonId).toBe('happiness_basics');

    // Replay previously skipped digging lesson while activeLessonId stays on happiness_basics
    expect(applyOnboardingEvent(ob, 'grass_tap', 'digging').completedLessonId).toBeNull();
    expect(applyOnboardingEvent(ob, 'grass_tap', 'digging').completedLessonId).toBeNull();
    const replayDone = applyOnboardingEvent(ob, 'grass_tap', 'digging');
    expect(replayDone.completedLessonId).toBe('digging');
    expect(ob.lessons.digging).toBe('completed');
    expect(ob.activeLessonId).toBe('happiness_basics');

    // Skipping all remaining core lessons marks coreCompleted without errors
    while (ob.activeLessonId) {
      skipOnboardingLesson(ob);
    }
    expect(ob.coreCompleted).toBe(true);
    expect(ob.activeLessonId).toBeNull();
    expect(getCoreProgressSummary(ob).resolvedCount).toBe(10);
  });

  it('saves and restores tutorial progress across JSON serialization and sanitizer round-trips', () => {
    const ob = createInitialOnboardingState();
    applyOnboardingEvent(ob, 'grass_tap');
    applyOnboardingEvent(ob, 'grass_tap');
    applyOnboardingEvent(ob, 'grass_tap'); // digging completed
    skipOnboardingLesson(ob); // auto_dogs skipped -> now on happiness_basics

    const payload = JSON.stringify({
      hasSeenIntro: true,
      bones: 45,
      lifetimeBones: 45,
      roster: [{ id: 'd1', name: 'Biscuit', breed: 'aussie' }],
      onboarding: ob,
      lastSaveTime: 1_760_000_000_000
    });

    const parsed = safeParseSaveJson(payload);
    expect(parsed.ok).toBe(true);

    const sanitized = sanitizeCoreSaveFields(parsed.data!, 1_760_000_005_000);
    expect(sanitized.onboarding.bypassedForExistingPlayer).toBe(false);
    expect(sanitized.onboarding.coreCompleted).toBe(false);
    expect(sanitized.onboarding.lessons.digging).toBe('completed');
    expect(sanitized.onboarding.lessons.auto_dogs).toBe('skipped');
    expect(sanitized.onboarding.activeLessonId).toBe('happiness_basics');

    // Completed/skipped lessons do not reappear on reload
    expect(getNextPendingCoreLessonId(sanitized.onboarding)).toBe('happiness_basics');
  });

  it('automatically bypasses onboarding for existing returning players without altering their progress', () => {
    // Legacy save with no onboarding object at all, but clear prior play
    const legacySaves = [
      { hasSeenIntro: true, bones: 0, roster: [{ id: 'd1', breed: 'aussie' }] },
      { lifetimeBones: 500, bones: 120 },
      { totalDigsCount: 15 },
      { placedDecorations: [{ type: 'flowers', gx: 2, gy: 2 }] },
      { prestigeLevel: 1 },
      { parkExpanded: true }
    ];

    for (const raw of legacySaves) {
      expect(detectExistingPlayerSave(raw)).toBe(true);
      const sanitized = sanitizeCoreSaveFields(raw, 1_760_000_000_000);
      expect(sanitized.onboarding.bypassedForExistingPlayer).toBe(true);
      expect(sanitized.onboarding.coreCompleted).toBe(true);
      expect(sanitized.onboarding.activeLessonId).toBeNull();
    }

    // Returning player's bones & progression are untouched
    const veteran = sanitizeCoreSaveFields(
      {
        hasSeenIntro: true,
        bones: 25_000,
        lifetimeBones: 90_000,
        magicBones: 42,
        prestigeLevel: 1,
        prestigeBonusTotal: 0.12
      },
      1_760_000_000_000
    );
    expect(veteran.bones).toBe(25_000);
    expect(veteran.lifetimeBones).toBe(90_000);
    expect(veteran.magicBones).toBe(42);
    expect(veteran.onboarding.bypassedForExistingPlayer).toBe(true);

    // Discovery milestones stay suppressed for bypassed existing players
    const bypassed = createBypassedOnboardingState();
    const milestone = evaluateDiscoveryMilestone(
      bypassed,
      makeBaseMilestoneCtx({
        activeRosterCount: 5,
        dogBoxCount: 2,
        currentWeatherId: 'rain',
        placedDecorCount: 4,
        hasManor: true
      })
    );
    expect(milestone).toBeNull();
  });

  it('handles interrupted and paused tutorial sessions across reloads without losing sub-step progress', () => {
    const ob = createInitialOnboardingState();
    // Player digs twice (2/3) then closes the browser / reloads
    applyOnboardingEvent(ob, 'grass_tap');
    applyOnboardingEvent(ob, 'grass_tap');
    expect(ob.stepProgress.digging).toBe(2);

    const reloadedMidLesson = sanitizeOnboardingState(JSON.parse(JSON.stringify(ob)), {
      hasSeenIntro: true,
      bones: 4,
      lifetimeBones: 4,
      totalDigsCount: 2
    });
    expect(reloadedMidLesson.bypassedForExistingPlayer).toBe(false);
    expect(reloadedMidLesson.activeLessonId).toBe('digging');
    expect(reloadedMidLesson.stepProgress.digging).toBe(2);

    // One more tap completes digging immediately
    const finalTap = applyOnboardingEvent(reloadedMidLesson, 'grass_tap');
    expect(finalTap.completedLessonId).toBe('digging');
    expect(reloadedMidLesson.activeLessonId).toBe('auto_dogs');

    // Player pauses the guide mid-track and reloads
    expect(setOnboardingPaused(reloadedMidLesson, true)).toBe(true);
    const reloadedPaused = sanitizeOnboardingState(JSON.parse(JSON.stringify(reloadedMidLesson)), {
      hasSeenIntro: true,
      bones: 20
    });
    expect(reloadedPaused.paused).toBe(true);
    // Events are ignored while paused
    expect(applyOnboardingEvent(reloadedPaused, 'dog_auto_dig').changed).toBe(false);

    // Resuming restores the exact pending lesson cleanly
    expect(setOnboardingPaused(reloadedPaused, false)).toBe(true);
    expect(reloadedPaused.activeLessonId).toBe('auto_dogs');
    expect(applyOnboardingEvent(reloadedPaused, 'dog_auto_dig').completedLessonId).toBe('auto_dogs');
  });

  it('sanitizes malformed or migrated onboarding save payloads safely', () => {
    const malformed = sanitizeOnboardingState(
      {
        version: 999,
        bypassedForExistingPlayer: false,
        coreCompleted: false,
        paused: false,
        activeLessonId: 'digging', // already completed below -> should advance to next pending lesson
        lessons: {
          digging: 'completed',
          auto_dogs: 'not-a-valid-status',
          nonexistent_lesson: 'completed'
        },
        stepProgress: {
          digging: 99,
          happiness_basics: -5,
          upgrades: 'NaN'
        }
      },
      { hasSeenIntro: true }
    );

    expect(malformed.version).toBe(ONBOARDING_SCHEMA_VERSION);
    expect(malformed.lessons.digging).toBe('completed');
    expect(malformed.lessons.auto_dogs).toBeUndefined();
    expect((malformed.lessons as Record<string, unknown>).nonexistent_lesson).toBeUndefined();
    // Stale activeLessonId pointing to completed digging auto-advances to auto_dogs
    expect(malformed.activeLessonId).toBe('auto_dogs');
    // Clamped & invalid stepProgress sanitized
    expect(malformed.stepProgress.digging).toBe(3);
    expect(malformed.stepProgress.happiness_basics).toBeUndefined();
    expect(malformed.stepProgress.upgrades).toBeUndefined();
  });

  it('triggers progressive feature discovery milestones only after core onboarding at relevant milestones', () => {
    const ob = createInitialOnboardingState();

    // Never triggers discovery before core onboarding finishes
    expect(
      evaluateDiscoveryMilestone(
        ob,
        makeBaseMilestoneCtx({ activeRosterCount: 5, currentWeatherId: 'rain', placedDecorCount: 4, hasManor: true })
      )
    ).toBeNull();

    // Finish all core lessons
    for (const id of CORE_LESSON_IDS) {
      ob.lessons[id] = 'completed';
    }
    ob.coreCompleted = true;
    ob.activeLessonId = null;

    // 1. Storage milestone triggers when active pack is full or Dog Box gets a pup
    expect(maybeActivateDiscoveryMilestone(ob, makeBaseMilestoneCtx({ activeRosterCount: 5, maxActiveDogs: 5 }))).toBe(
      true
    );
    expect(ob.activeLessonId).toBe('milestone_storage_swap');
    expect(applyOnboardingEvent(ob, 'move_dog_storage').completedLessonId).toBe('milestone_storage_swap');
    expect(ob.activeLessonId).toBeNull();

    // 2. Weather synergy does NOT fire merely from starting in non-sunny weather;
    // it waits for an active live hourly transition to a different weather type
    expect(
      maybeActivateDiscoveryMilestone(ob, makeBaseMilestoneCtx({ currentWeatherId: 'snow', weathersSeenCount: 2, activeWeatherChangedLive: false }))
    ).toBe(false);
    expect(
      maybeActivateDiscoveryMilestone(ob, makeBaseMilestoneCtx({ currentWeatherId: 'rain', activeWeatherChangedLive: true }))
    ).toBe(true);
    expect(ob.activeLessonId).toBe('milestone_weather_synergy');
    expect(applyOnboardingEvent(ob, 'open_weather_popover').completedLessonId).toBe('milestone_weather_synergy');

    // 3. Advanced Pack Happiness triggers once player places 2+ decor or reaches 65+ mood
    expect(maybeActivateDiscoveryMilestone(ob, makeBaseMilestoneCtx({ placedDecorCount: 2 }))).toBe(true);
    expect(ob.activeLessonId).toBe('milestone_advanced_happiness');
    expect(applyOnboardingEvent(ob, 'open_mood_popover').completedLessonId).toBe('milestone_advanced_happiness');

    // 4. Prestige discovery triggers when approaching prestige stage (e.g. Manor or Expanded Park or 1M lifetime bones)
    expect(maybeActivateDiscoveryMilestone(ob, makeBaseMilestoneCtx({ parkExpanded: true }))).toBe(true);
    expect(ob.activeLessonId).toBe('milestone_prestige');
    expect(skipOnboardingLesson(ob).changed).toBe(true);
    expect(ob.lessons.milestone_prestige).toBe('skipped');
    expect(ob.activeLessonId).toBeNull();

    // Once resolved, no milestone repeats
    expect(
      maybeActivateDiscoveryMilestone(
        ob,
        makeBaseMilestoneCtx({
          activeRosterCount: 5,
          currentWeatherId: 'aurora',
          placedDecorCount: 5,
          hasManor: true,
          parkExpanded: true,
          lifetimeBones: 5_000_000
        })
      )
    ).toBe(false);
  });

  it('clips or hides the onboarding spotlight when a target scrolls outside its scroll container', () => {
    // Simulated .modal-body clip bounds occupying the bottom half of the viewport
    const modalBodyClip = { left: 0, top: 420, right: 800, bottom: 900 };

    // Fully visible Dog Box button inside .modal-body (including sub-pixel coordinates)
    const visibleBtn = { left: 220.5, top: 440.5, right: 350.5, bottom: 476.5, width: 130, height: 36 };
    const normalSpot = computeClippedSpotlightRect(visibleBtn, modalBodyClip, 4);
    expect(normalSpot).toEqual({ x: 216.5, y: 436.5, width: 138, height: 44 });
    // Center of spotlight matches center of button exactly
    expect(normalSpot!.x + normalSpot!.width / 2).toBe(visibleBtn.left + visibleBtn.width / 2);
    expect(normalSpot!.y + normalSpot!.height / 2).toBe(visibleBtn.top + visibleBtn.height / 2);

    // Partially scrolled past the top edge of .modal-body -> clamped strictly inside clipTop
    const partialBtn = { left: 220, top: 405, right: 350, bottom: 441, width: 130, height: 36 };
    const clampedSpot = computeClippedSpotlightRect(partialBtn, modalBodyClip, 4);
    expect(clampedSpot).not.toBeNull();
    expect(clampedSpot!.y).toBeGreaterThanOrEqual(modalBodyClip.top);

    // Scrolled completely above .modal-body into the middle of the screen (still inside window!) -> hidden
    const scrolledOffBtn = { left: 220, top: 260, right: 350, bottom: 296, width: 130, height: 36 };
    expect(computeClippedSpotlightRect(scrolledOffBtn, modalBodyClip, 4)).toBeNull();
  });
});
