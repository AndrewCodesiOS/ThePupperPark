/**
 * Pure, modular Interactive Onboarding & Progressive Feature Discovery engine for PupperPark.
 *
 * Keeps all lesson definitions, state transitions, milestone triggers, save sanitization,
 * and returning-player bypass detection DOM-free and deterministic so both runtime UI
 * and Vitest suites share one source of truth.
 */

export const ONBOARDING_SCHEMA_VERSION = 1;

export type CoreLessonId =
  | 'digging'
  | 'auto_dogs'
  | 'happiness_basics'
  | 'upgrades'
  | 'decor_move'
  | 'dog_management'
  | 'pack_management'
  | 'weather'
  | 'progression'
  | 'treasures';

export type DiscoveryLessonId =
  | 'milestone_storage_swap'
  | 'milestone_weather_synergy'
  | 'milestone_advanced_happiness'
  | 'milestone_prestige';

export type OnboardingLessonId = CoreLessonId | DiscoveryLessonId;

export type OnboardingLessonTrack = 'core' | 'discovery';
export type OnboardingLessonStatus = 'pending' | 'completed' | 'skipped';

export type OnboardingEventType =
  | 'grass_tap'
  | 'dog_auto_dig'
  | 'pet_dog'
  | 'give_treat'
  | 'open_mood_popover'
  | 'open_menu'
  | 'visit_tab_roster'
  | 'visit_tab_dogs'
  | 'visit_tab_toys'
  | 'visit_tab_treats'
  | 'visit_tab_perks'
  | 'visit_tab_decor'
  | 'visit_tab_goals'
  | 'buy_toy'
  | 'buy_decor'
  | 'move_decor'
  | 'recruit_dog'
  | 'open_dog_manage'
  | 'open_dog_box'
  | 'move_dog_storage'
  | 'open_weather_popover'
  | 'open_park_score_popover'
  | 'open_prestige_modal';

export interface OnboardingTargetRule {
  /** Preferred CSS selector when the Menu drawer is closed. */
  closedSelector: string | null;
  /** Preferred CSS selector when the Menu drawer is open (may vary by active tab). */
  openSelector: string | null;
  /** Optional required Menu tab id (`tab-roster`, `tab-toys`, `tab-decor`, etc.) to highlight first when open on another tab. */
  requiredTabId?: string;
  /** Optional selector to highlight when on the required tab. */
  inTabSelector?: string;
  /** If true, highlights the central park playfield instead of a HUD box. */
  isCanvasSpot?: boolean;
}

export interface OnboardingLessonDef {
  id: OnboardingLessonId;
  track: OnboardingLessonTrack;
  order: number;
  title: string;
  summary: string;
  actionPrompt: string;
  /** Optional prompt shown when the Menu drawer is open (before switching to the target tab). */
  openActionPrompt?: string;
  /** Optional prompt shown when the Menu drawer is open and already on the target tab. */
  inTabActionPrompt?: string;
  /** Optional prompt shown during Move/Remove decor mode before an item is picked up. */
  moveModePickPrompt?: string;
  /** Optional prompt shown during Move/Remove decor mode after an item is picked up. */
  moveModePlacePrompt?: string;
  /** If true, keep the coachmark visible during Move/Remove decor mode instead of suppressing it. */
  allowDuringMoveDecor?: boolean;
  /** Events that advance/complete this lesson. */
  acceptedEvents: readonly OnboardingEventType[];
  /** Number of matching events needed to complete (defaults to 1). */
  targetCount: number;
  /** Allow explicit "Got It" confirmation in addition to live action (used for passive observation or reference steps). */
  allowManualAcknowledge?: boolean;
  target: OnboardingTargetRule;
}

export interface OnboardingState {
  version: number;
  /** True for returning/legacy players who already had progress before onboarding existed. */
  bypassedForExistingPlayer: boolean;
  /** True once every core lesson is either completed or skipped (or bypassed). */
  coreCompleted: boolean;
  /** True when the player temporarily dismissed/paused the active guide. */
  paused: boolean;
  /** Currently active guided lesson, or null when idle. */
  activeLessonId: OnboardingLessonId | null;
  /** Saved completion/skip status per lesson id. */
  lessons: Partial<Record<OnboardingLessonId, OnboardingLessonStatus>>;
  /** Sub-step counts for multi-action lessons (e.g. digging 2/3) preserved across reloads. */
  stepProgress: Partial<Record<OnboardingLessonId, number>>;
}

export interface OnboardingMilestoneContext {
  hasSeenIntro: boolean;
  activeRosterCount: number;
  maxActiveDogs: number;
  dogBoxCount: number;
  placedDecorCount: number;
  packHappiness: number;
  currentWeatherId: string;
  weathersSeenCount: number;
  /** True only when the player was actively playing during an hourly tick where the weather changed to a different type. */
  activeWeatherChangedLive?: boolean;
  hasManor: boolean;
  parkExpanded: boolean;
  lifetimeBones: number;
  prestigeLevel: number;
}

export interface OnboardingEventResult {
  changed: boolean;
  completedLessonId: OnboardingLessonId | null;
  nextLessonId: OnboardingLessonId | null;
  coreJustCompleted: boolean;
}

export const CORE_LESSON_IDS: readonly CoreLessonId[] = [
  'digging',
  'auto_dogs',
  'happiness_basics',
  'upgrades',
  'decor_move',
  'dog_management',
  'pack_management',
  'weather',
  'progression',
  'treasures'
] as const;

export const DISCOVERY_LESSON_IDS: readonly DiscoveryLessonId[] = [
  'milestone_storage_swap',
  'milestone_weather_synergy',
  'milestone_advanced_happiness',
  'milestone_prestige'
] as const;

export const ALL_LESSON_IDS: readonly OnboardingLessonId[] = [
  ...CORE_LESSON_IDS,
  ...DISCOVERY_LESSON_IDS
] as const;

const VALID_LESSON_ID_SET: ReadonlySet<string> = new Set(ALL_LESSON_IDS);

export const ONBOARDING_LESSONS: readonly OnboardingLessonDef[] = [
  // ── Core Guided Experience (1–10) ──
  {
    id: 'digging',
    track: 'core',
    order: 1,
    title: 'Dig for Bones',
    summary: 'Tap anywhere on the park grass to dig up extra Bones—and sometimes rare Magic Bones.',
    actionPrompt: 'Tap the park grass 3 times',
    openActionPrompt: 'Close Menu, then tap the park grass',
    acceptedEvents: ['grass_tap'],
    targetCount: 3,
    target: {
      closedSelector: '#gameCanvas',
      openSelector: '#btnCloseMenu',
      isCanvasSpot: true
    }
  },
  {
    id: 'auto_dogs',
    track: 'core',
    order: 2,
    title: 'Your Pack Works Automatically',
    summary: 'Your pups explore, play, and dig on their own—even while you are away. Every dig earns Bones and Pack XP.',
    actionPrompt: 'Watch your pups complete a dig',
    acceptedEvents: ['dog_auto_dig'],
    targetCount: 1,
    allowManualAcknowledge: true,
    target: {
      closedSelector: '#boneCurrencyPill',
      openSelector: '#boneCurrencyPill'
    }
  },
  {
    id: 'happiness_basics',
    track: 'core',
    order: 3,
    title: 'Keep Your Pack Happy',
    summary: 'Petting pups, tossing treats, and buying toys lift Pack Happiness, boosting Bones, XP, and dig pace.',
    actionPrompt: 'Pet your pup or tap the Happiness badge',
    openActionPrompt: 'Close Menu to pet a pup or tap Happiness',
    acceptedEvents: ['pet_dog', 'open_mood_popover', 'give_treat'],
    targetCount: 1,
    target: {
      closedSelector: '#moodBadge',
      openSelector: '#btnCloseMenu'
    }
  },
  {
    id: 'upgrades',
    track: 'core',
    order: 4,
    title: 'Toys & Treats',
    summary: 'Toys permanently boost Dig Power, Pace, and Away Yield. Treats give timed bursts—and Happy Snaps are free every 10 minutes!',
    actionPrompt: 'Open Menu → Treats to give free Happy Snaps',
    openActionPrompt: 'Tap the highlighted Treats tab',
    inTabActionPrompt: 'Tap Give Snaps to treat your starter pup!',
    acceptedEvents: ['give_treat'],
    targetCount: 1,
    target: {
      closedSelector: '#btnOpenMenu',
      openSelector: '.tab-btn[data-tab="tab-treats"]',
      requiredTabId: 'tab-treats',
      inTabSelector: '#btnTreatFree'
    }
  },
  {
    id: 'decor_move',
    track: 'core',
    order: 5,
    title: 'Decor & Moving Items',
    summary: 'Decorate your park with items that raise your Cozy Floor and grant bonuses. You can move, recolor, or store placed decor anytime.',
    actionPrompt: 'Open Menu → Decor to arrange your park',
    openActionPrompt: 'Tap the highlighted Decor tab',
    inTabActionPrompt: 'Tap Move / Remove to rearrange your park',
    moveModePickPrompt: 'Tap your Park Sign to pick it up',
    moveModePlacePrompt: 'Tap an open square to place your Park Sign',
    allowDuringMoveDecor: true,
    acceptedEvents: ['move_decor'],
    targetCount: 1,
    target: {
      closedSelector: '#btnOpenMenu',
      openSelector: '.tab-btn[data-tab="tab-decor"]',
      requiredTabId: 'tab-decor',
      inTabSelector: '#btnMoveDecorTop'
    }
  },
  {
    id: 'dog_management',
    track: 'core',
    order: 6,
    title: 'Meet Your Pupper',
    summary: 'My Puppers shows each pup’s Level, Roll Grade, Breed Trait, and stats. Rename, favorite, or reroll pups right from their card.',
    actionPrompt: 'Open Menu → My Puppers to inspect your pup',
    openActionPrompt: 'Tap the highlighted My Puppers tab',
    inTabActionPrompt: 'Review your pup’s stats card, then tap Got It',
    acceptedEvents: ['visit_tab_roster', 'open_dog_manage'],
    targetCount: 1,
    allowManualAcknowledge: true,
    target: {
      closedSelector: '#btnOpenMenu',
      openSelector: '.tab-btn[data-tab="tab-roster"]',
      requiredTabId: 'tab-roster',
      inTabSelector: '#rosterListContainer .roster-card, #rosterListContainer'
    }
  },
  {
    id: 'pack_management',
    track: 'core',
    order: 7,
    title: 'Active Pack & 50-Dog Storage',
    summary: 'Active pups dig in your park, while up to 50 extra pups can rest in your Dog Box. Swap pups between your pack and box anytime.',
    actionPrompt: 'Open Menu → My Puppers → Dog Box',
    openActionPrompt: 'Tap the highlighted My Puppers tab',
    inTabActionPrompt: 'Tap the highlighted Dog Box button',
    acceptedEvents: ['open_dog_box', 'move_dog_storage'],
    targetCount: 1,
    target: {
      closedSelector: '#btnOpenMenu',
      openSelector: '.tab-btn[data-tab="tab-roster"]',
      requiredTabId: 'tab-roster',
      inTabSelector: '[data-roster-subtab="roster-sub-box"]'
    }
  },
  {
    id: 'weather',
    track: 'core',
    order: 8,
    title: 'Hourly Weather & Sky Events',
    summary: 'Weather shifts every hour—Sunny boosts pace, Rain boosts Magic & XP, and rare nighttime Auroras boost Shiny odds.',
    actionPrompt: 'Tap the highlighted Weather badge',
    openActionPrompt: 'Close Menu, then tap the Weather badge',
    acceptedEvents: ['open_weather_popover'],
    targetCount: 1,
    target: {
      closedSelector: '#weatherBadge',
      openSelector: '#btnCloseMenu'
    }
  },
  {
    id: 'progression',
    track: 'core',
    order: 9,
    title: 'Daily Goals & Park Score',
    summary: 'Complete Daily Goals for steady rewards, and build your Weekly Park Score each week for bonus Magic Bones.',
    actionPrompt: 'Tap Score, or open Menu → Goals',
    openActionPrompt: 'Tap the highlighted Goals tab',
    inTabActionPrompt: 'Explore your Daily Goals & Achievements',
    acceptedEvents: ['open_park_score_popover', 'visit_tab_goals'],
    targetCount: 1,
    target: {
      closedSelector: '#parkScoreBadge',
      openSelector: '.tab-btn[data-tab="tab-goals"]',
      requiredTabId: 'tab-goals',
      inTabSelector: '#tab-goals'
    }
  },
  {
    id: 'treasures',
    track: 'core',
    order: 10,
    title: 'Treasures',
    summary: 'As your pups dig, they unearth rare Treasures that grant permanent park bonuses—and complete sets for even bigger perks.',
    actionPrompt: 'Open Menu → Treasures to view your collection',
    openActionPrompt: 'Tap the highlighted Treasures tab',
    inTabActionPrompt: 'Explore your Treasure collection, then tap Got It',
    acceptedEvents: ['visit_tab_perks'],
    targetCount: 1,
    allowManualAcknowledge: true,
    target: {
      closedSelector: '#btnOpenMenu',
      openSelector: '.tab-btn[data-tab="tab-perks"]',
      requiredTabId: 'tab-perks',
      inTabSelector: '#tab-perks'
    }
  },

  // ── Progressive Feature Discovery Milestones ──
  {
    id: 'milestone_storage_swap',
    track: 'discovery',
    order: 11,
    title: 'Managing a Growing Pack',
    summary: 'Extra adopted pups head to your 50-dog Storage Box. Swap pups between your active park and Dog Box anytime.',
    actionPrompt: 'Open Menu → My Puppers → Dog Box',
    openActionPrompt: 'Tap the highlighted My Puppers tab',
    inTabActionPrompt: 'Tap the highlighted Dog Box button',
    acceptedEvents: ['open_dog_box', 'move_dog_storage'],
    targetCount: 1,
    allowManualAcknowledge: true,
    target: {
      closedSelector: '#btnOpenMenu',
      openSelector: '.tab-btn[data-tab="tab-roster"]',
      requiredTabId: 'tab-roster',
      inTabSelector: '[data-roster-subtab="roster-sub-box"]'
    }
  },
  {
    id: 'milestone_weather_synergy',
    track: 'discovery',
    order: 12,
    title: 'Weather Synergy Unlocked',
    summary: 'The weather just shifted! Certain dog breeds and Decor items like Slides, Lampposts, and Campfires gain extra perks in matching skies.',
    actionPrompt: 'Tap the Weather badge to check bonuses',
    openActionPrompt: 'Close Menu, then tap the Weather badge',
    acceptedEvents: ['open_weather_popover'],
    targetCount: 1,
    allowManualAcknowledge: true,
    target: {
      closedSelector: '#weatherBadge',
      openSelector: '#btnCloseMenu'
    }
  },
  {
    id: 'milestone_advanced_happiness',
    track: 'discovery',
    order: 13,
    title: 'Cozy Floor & Ecstatic Mood',
    summary: 'Decor raises your Cozy Floor and pushes Max Happiness toward 100% (unlocking Ecstatic). Overnight Rest (10 PM–7 AM) pauses decay while you sleep.',
    actionPrompt: 'Tap Happiness to view your Cozy Floor',
    openActionPrompt: 'Close Menu, then tap Happiness',
    acceptedEvents: ['open_mood_popover'],
    targetCount: 1,
    allowManualAcknowledge: true,
    target: {
      closedSelector: '#moodBadge',
      openSelector: '#btnCloseMenu'
    }
  },
  {
    id: 'milestone_prestige',
    track: 'discovery',
    order: 14,
    title: 'Approaching Park Prestige',
    summary: 'Finish Grand Doghouse Manor, 8×8 Park Expansion, and 100% Happiness to ascend to a Star Park with permanent multipliers—keeping all Shinies & Treasures.',
    actionPrompt: 'Open Menu → Decor to preview Prestige',
    openActionPrompt: 'Tap the highlighted Decor tab',
    inTabActionPrompt: 'Check the highlighted Park Prestige card',
    acceptedEvents: ['visit_tab_decor', 'open_prestige_modal'],
    targetCount: 1,
    allowManualAcknowledge: true,
    target: {
      closedSelector: '#btnOpenMenu',
      openSelector: '.tab-btn[data-tab="tab-decor"]',
      requiredTabId: 'tab-decor',
      inTabSelector: '#parkPrestigeCard'
    }
  }
];

const LESSON_BY_ID: ReadonlyMap<OnboardingLessonId, OnboardingLessonDef> = new Map(
  ONBOARDING_LESSONS.map(lesson => [lesson.id, lesson])
);

export function getOnboardingLesson(id: OnboardingLessonId | null | undefined): OnboardingLessonDef | null {
  if (!id) return null;
  return LESSON_BY_ID.get(id) || null;
}

export function isValidOnboardingLessonId(id: unknown): id is OnboardingLessonId {
  return typeof id === 'string' && VALID_LESSON_ID_SET.has(id);
}

/** Create a brand-new onboarding state for a first-time player. */
export function createInitialOnboardingState(): OnboardingState {
  return {
    version: ONBOARDING_SCHEMA_VERSION,
    bypassedForExistingPlayer: false,
    coreCompleted: false,
    paused: false,
    activeLessonId: CORE_LESSON_IDS[0],
    lessons: {},
    stepProgress: {}
  };
}

/** Create a bypassed onboarding state for returning players with pre-existing saves. */
export function createBypassedOnboardingState(): OnboardingState {
  const lessons: Partial<Record<OnboardingLessonId, OnboardingLessonStatus>> = {};
  for (const id of CORE_LESSON_IDS) {
    lessons[id] = 'skipped';
  }
  return {
    version: ONBOARDING_SCHEMA_VERSION,
    bypassedForExistingPlayer: true,
    coreCompleted: true,
    paused: false,
    activeLessonId: null,
    lessons,
    stepProgress: {}
  };
}

/**
 * Determine whether a raw loaded save represents an existing returning player
 * who should never be forced through the new-player tutorial.
 */
export function detectExistingPlayerSave(rawSave: Record<string, unknown> | null | undefined): boolean {
  if (!rawSave || typeof rawSave !== 'object') return false;
  if (rawSave.hasSeenIntro === true) return true;
  if ((Number(rawSave.lifetimeBones) || 0) > 0) return true;
  if ((Number(rawSave.bones) || 0) > 0) return true;
  if ((Number(rawSave.magicBones) || 0) > 0) return true;
  if ((Number(rawSave.prestigeLevel) || 0) > 0) return true;
  if ((Number(rawSave.totalDigsCount) || 0) > 0) return true;
  if ((Number(rawSave.totalTapsCount) || 0) > 0) return true;
  if ((Number(rawSave.activePlaySeconds) || 0) >= 20) return true;
  if (rawSave.parkExpanded === true) return true;
  if (Array.isArray(rawSave.roster) && rawSave.roster.length > 1) return true;
  if (Array.isArray(rawSave.dogBox) && rawSave.dogBox.length > 0) return true;
  if (Array.isArray(rawSave.placedDecorations) && rawSave.placedDecorations.length > 0) return true;
  if (Array.isArray(rawSave.perks) && rawSave.perks.length > 0) return true;
  return false;
}

/** Get the first core lesson that is neither completed nor skipped. */
export function getNextPendingCoreLessonId(state: OnboardingState): CoreLessonId | null {
  for (const id of CORE_LESSON_IDS) {
    const status = state.lessons[id];
    if (status !== 'completed' && status !== 'skipped') {
      return id;
    }
  }
  return null;
}

export function isCoreOnboardingFinished(state: OnboardingState): boolean {
  return state.bypassedForExistingPlayer || getNextPendingCoreLessonId(state) === null;
}

export function getCoreProgressSummary(state: OnboardingState): {
  completedCount: number;
  resolvedCount: number;
  totalCount: number;
  activeStepIndex: number;
} {
  let completedCount = 0;
  let resolvedCount = 0;
  for (const id of CORE_LESSON_IDS) {
    const st = state.lessons[id];
    if (st === 'completed') {
      completedCount += 1;
      resolvedCount += 1;
    } else if (st === 'skipped') {
      resolvedCount += 1;
    }
  }
  const activeIdx = state.activeLessonId
    ? CORE_LESSON_IDS.indexOf(state.activeLessonId as CoreLessonId)
    : -1;
  return {
    completedCount,
    resolvedCount,
    totalCount: CORE_LESSON_IDS.length,
    activeStepIndex: activeIdx >= 0 ? activeIdx + 1 : Math.min(CORE_LESSON_IDS.length, resolvedCount + 1)
  };
}

/**
 * Sanitize & migrate persisted `onboarding` fields from a raw save payload.
 * Guarantees returning players without `onboarding` bypass the tutorial cleanly,
 * while partial/interrupted tutorial sessions restore accurately.
 */
export function sanitizeOnboardingState(
  rawOnboarding: unknown,
  rawSave?: Record<string, unknown> | null
): OnboardingState {
  if (!rawOnboarding || typeof rawOnboarding !== 'object' || Array.isArray(rawOnboarding)) {
    return detectExistingPlayerSave(rawSave)
      ? createBypassedOnboardingState()
      : createInitialOnboardingState();
  }

  const raw = rawOnboarding as Record<string, unknown>;
  const bypassed = Boolean(raw.bypassedForExistingPlayer);
  const paused = Boolean(raw.paused);

  const lessons: Partial<Record<OnboardingLessonId, OnboardingLessonStatus>> = {};
  if (raw.lessons && typeof raw.lessons === 'object' && !Array.isArray(raw.lessons)) {
    const rawLessons = raw.lessons as Record<string, unknown>;
    for (const id of ALL_LESSON_IDS) {
      const val = rawLessons[id];
      if (val === 'completed' || val === 'skipped' || val === 'pending') {
        if (val !== 'pending') {
          lessons[id] = val;
        }
      }
    }
  }

  if (bypassed || Boolean(raw.coreCompleted)) {
    for (const id of CORE_LESSON_IDS) {
      if (!lessons[id]) lessons[id] = 'skipped';
    }
  }

  const stepProgress: Partial<Record<OnboardingLessonId, number>> = {};
  if (raw.stepProgress && typeof raw.stepProgress === 'object' && !Array.isArray(raw.stepProgress)) {
    const rawProg = raw.stepProgress as Record<string, unknown>;
    for (const id of ALL_LESSON_IDS) {
      const def = LESSON_BY_ID.get(id);
      const val = Number(rawProg[id]);
      if (def && Number.isFinite(val) && val > 0) {
        stepProgress[id] = Math.min(def.targetCount, Math.floor(val));
      }
    }
  }

  const candidate: OnboardingState = {
    version: ONBOARDING_SCHEMA_VERSION,
    bypassedForExistingPlayer: bypassed,
    coreCompleted: Boolean(raw.coreCompleted) || bypassed,
    paused,
    activeLessonId: null,
    lessons,
    stepProgress
  };

  const nextCore = getNextPendingCoreLessonId(candidate);
  candidate.coreCompleted = bypassed || nextCore === null;

  const rawActive = isValidOnboardingLessonId(raw.activeLessonId) ? raw.activeLessonId : null;
  if (rawActive) {
    const activeStatus = candidate.lessons[rawActive];
    if (activeStatus !== 'completed' && activeStatus !== 'skipped') {
      candidate.activeLessonId = rawActive;
    } else if (!candidate.coreCompleted && !bypassed) {
      candidate.activeLessonId = nextCore;
    }
  } else if (!candidate.coreCompleted && !bypassed && !paused) {
    candidate.activeLessonId = nextCore;
  }

  return candidate;
}

/**
 * Evaluate progressive feature discovery milestones.
 * Returns the next eligible discovery lesson id if no lesson is currently active,
 * the player is not a bypassed legacy player, and the milestone condition is met.
 */
export function evaluateDiscoveryMilestone(
  state: OnboardingState,
  ctx: OnboardingMilestoneContext
): DiscoveryLessonId | null {
  if (!ctx.hasSeenIntro) return null;
  if (state.bypassedForExistingPlayer) return null;
  if (state.paused) return null;
  if (state.activeLessonId !== null) return null;
  if (!state.coreCompleted) return null;

  const isUnresolved = (id: DiscoveryLessonId): boolean => {
    const st = state.lessons[id];
    return st !== 'completed' && st !== 'skipped';
  };

  if (
    isUnresolved('milestone_storage_swap') &&
    (ctx.activeRosterCount >= ctx.maxActiveDogs || ctx.dogBoxCount >= 1)
  ) {
    return 'milestone_storage_swap';
  }

  if (
    isUnresolved('milestone_weather_synergy') &&
    ctx.activeWeatherChangedLive === true
  ) {
    return 'milestone_weather_synergy';
  }

  if (
    isUnresolved('milestone_advanced_happiness') &&
    (ctx.placedDecorCount >= 2 || ctx.packHappiness >= 65)
  ) {
    return 'milestone_advanced_happiness';
  }

  if (
    isUnresolved('milestone_prestige') &&
    ctx.prestigeLevel === 0 &&
    (ctx.hasManor || ctx.parkExpanded || ctx.lifetimeBones >= 1_000_000)
  ) {
    return 'milestone_prestige';
  }

  return null;
}

/** Activate a discovery milestone if eligible. Returns true if state changed. */
export function maybeActivateDiscoveryMilestone(
  state: OnboardingState,
  ctx: OnboardingMilestoneContext
): boolean {
  const milestoneId = evaluateDiscoveryMilestone(state, ctx);
  if (!milestoneId) return false;
  state.activeLessonId = milestoneId;
  return true;
}

/**
 * Process a live gameplay event against the currently active lesson (or a replayed lesson).
 * Mutates `state` cleanly only for persisted progression (replays do not overwrite completed flags).
 */
export function applyOnboardingEvent(
  state: OnboardingState,
  event: OnboardingEventType,
  replayLessonId: OnboardingLessonId | null = null
): OnboardingEventResult {
  const targetId = replayLessonId || (state.paused ? null : state.activeLessonId);
  if (!targetId) {
    return { changed: false, completedLessonId: null, nextLessonId: state.activeLessonId, coreJustCompleted: false };
  }

  const def = LESSON_BY_ID.get(targetId);
  if (!def || !def.acceptedEvents.includes(event)) {
    return { changed: false, completedLessonId: null, nextLessonId: state.activeLessonId, coreJustCompleted: false };
  }

  const prevCount = Math.max(0, Math.floor(Number(state.stepProgress[targetId]) || 0));
  const nextCount = Math.min(def.targetCount, prevCount + 1);

  if (nextCount < def.targetCount) {
    state.stepProgress[targetId] = nextCount;
    return {
      changed: true,
      completedLessonId: null,
      nextLessonId: targetId,
      coreJustCompleted: false
    };
  }

  // Lesson completed!
  delete state.stepProgress[targetId];
  const wasCoreCompleted = state.coreCompleted;

  if (replayLessonId) {
    // Replaying a lesson marks it completed if it was previously skipped/pending, without restarting the track
    state.lessons[replayLessonId] = 'completed';
    const nextCore = getNextPendingCoreLessonId(state);
    state.coreCompleted = state.bypassedForExistingPlayer || nextCore === null;
    return {
      changed: true,
      completedLessonId: replayLessonId,
      nextLessonId: state.activeLessonId,
      coreJustCompleted: !wasCoreCompleted && state.coreCompleted
    };
  }

  state.lessons[targetId] = 'completed';
  const nextCore = getNextPendingCoreLessonId(state);
  state.coreCompleted = state.bypassedForExistingPlayer || nextCore === null;
  state.activeLessonId = state.coreCompleted ? null : nextCore;

  return {
    changed: true,
    completedLessonId: targetId,
    nextLessonId: state.activeLessonId,
    coreJustCompleted: !wasCoreCompleted && state.coreCompleted
  };
}

/** Skip the currently active lesson (or a specific lesson id) and advance to the next pending core lesson. */
export function skipOnboardingLesson(
  state: OnboardingState,
  lessonId?: OnboardingLessonId | null
): OnboardingEventResult {
  const targetId = lessonId ?? state.activeLessonId;
  if (!targetId || !LESSON_BY_ID.has(targetId)) {
    return { changed: false, completedLessonId: null, nextLessonId: state.activeLessonId, coreJustCompleted: false };
  }

  const wasCoreCompleted = state.coreCompleted;
  if (state.lessons[targetId] !== 'completed') {
    state.lessons[targetId] = 'skipped';
  }
  delete state.stepProgress[targetId];

  const nextCore = getNextPendingCoreLessonId(state);
  state.coreCompleted = state.bypassedForExistingPlayer || nextCore === null;
  if (state.activeLessonId === targetId) {
    state.activeLessonId = state.coreCompleted ? null : nextCore;
  }

  return {
    changed: true,
    completedLessonId: null,
    nextLessonId: state.activeLessonId,
    coreJustCompleted: !wasCoreCompleted && state.coreCompleted
  };
}

/** Pause or resume the interactive guide without losing any lesson progress. */
export function setOnboardingPaused(state: OnboardingState, paused: boolean): boolean {
  if (state.paused === paused) return false;
  state.paused = paused;
  if (!paused && !state.activeLessonId && !state.coreCompleted && !state.bypassedForExistingPlayer) {
    state.activeLessonId = getNextPendingCoreLessonId(state);
  }
  return true;
}

/** Explicitly complete the currently active lesson (used for manual "Got It" acknowledgement). */
export function completeOnboardingLesson(
  state: OnboardingState,
  lessonId?: OnboardingLessonId | null,
  isReplay = false
): OnboardingEventResult {
  const targetId = lessonId ?? state.activeLessonId;
  if (!targetId || !LESSON_BY_ID.has(targetId)) {
    return { changed: false, completedLessonId: null, nextLessonId: state.activeLessonId, coreJustCompleted: false };
  }
  const def = LESSON_BY_ID.get(targetId)!;
  state.stepProgress[targetId] = Math.max(0, def.targetCount - 1);
  return applyOnboardingEvent(state, def.acceptedEvents[0], isReplay ? targetId : null);
}
