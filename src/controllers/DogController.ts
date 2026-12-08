import {
  BASE_TREASURE_CHANCE,
  BREED_BY_KEY,
  BREED_LIST,
  BreedDefinition,
  BreedTier,
  getMatchingPackWeatherAura,
  getMatchingWeatherAffinity
} from '../breeds';
import { slideAlongToWorld } from '../decorPalettes';
import { getPrestigeMagicMult } from '../economy';
import { DailyGoalMetric } from '../goals';
import { OnboardingEventType } from '../onboarding';
import {
  PackAuraContext,
  PackTraitBonuses,
  computePackTraitBonuses
} from '../packAuras';
import { canRecruitNewDog } from '../prestige';
import { clampPastTimestamp } from '../saveSanitizer';
import { getDogPortraitDataUrl } from '../shopArt';
import { FULL_MOON_MAGIC_ADD, isFullMoonDay } from '../weather';
import { DogEntity } from '../sim/dogEntity';
import { FloatingTextIcon, ParticleItem } from '../sim/simTypes';
import {
  BASE_GRID_SIZE,
  BASE_MAX_DOGS,
  BREED_CONFIG,
  DAY_SLEEP_COOLDOWN_MAX_SEC,
  DAY_SLEEP_COOLDOWN_MIN_SEC,
  DAY_SLEEP_MAX_SEC,
  DAY_SLEEP_MIN_SEC,
  DOG_BOX_MAX,
  EXPANDED_MAX_DOGS,
  GameState,
  MAX_DIG_POWER,
  MAX_IDLE_MULTIPLIER,
  MAX_MAGIC_CHANCE,
  MAX_SPEED_MULTIPLIER,
  PARK_EXPANSION_WALK_BONUS,
  RosterEntry,
  SHINY_MAGIC_BONE_BONUS,
  SHINY_PALETTES,
  SLIDE_RUSH_BONE_BONUS,
  SLIDE_RUSH_DURATION_SEC,
  SLIDE_RUSH_PACE_BONUS,
  SWIM_BOOST_BONE_BONUS,
  SWIM_BOOST_DURATION_SEC,
  SWIM_COOLDOWN_MAX_SEC,
  SWIM_COOLDOWN_MIN_SEC,
  SWIM_DURATION_MAX_SEC,
  SWIM_DURATION_MIN_SEC,
  SWIM_TRIGGER_CHANCE,
  WORLD_TREAT_CONFIG,
  WeatherConfig,
  WorldTreat,
  WorldTreatKind,
  getBreedTrait,
  normalizeBreedKey
} from '../state/gameState';
import { boneInlineHtml, magicInlineHtml, setHtmlIfChanged, uiIconHtml } from '../uiIcons';
import { AudioSfxApi } from './GameAudioController';
import {
  BASE_DIG_POWER,
  BASE_IDLE_MULTIPLIER,
  BASE_MAGIC_CHANCE,
  BASE_SPEED_MULTIPLIER,
  DUCK_IDLE_STEP,
  FREE_TREAT_HAPPINESS_GAIN,
  FRESH_BALL_DURATION_MS,
  FRESH_BALL_POWER_BONUS,
  FRESH_DUCK_DURATION_MS,
  FRESH_FRISBEE_DURATION_MS,
  FRESH_FRISBEE_SPEED_BONUS,
  FRESH_TOY_COZY_FLOOR_BONUS,
  FRESH_TOY_HAPPINESS_GAIN,
  FRESH_TOY_PRICING,
  FRISBEE_SPEED_STEP,
  KONG_MAX_STACKS,
  TENNIS_BALL_FLAT_GAIN,
  TIMED_TREAT_MAX_STACKS,
  TOY_CONFIG,
  TREAT_CONFIG,
  TREAT_STACK_MAP,
  WEATHER_TYPES,
  WHISTLE_COOLDOWN_MS,
  WHISTLE_HAPPINESS_COOLDOWN_MS,
  computeNextCappedCost,
  formatAdoptCompactRate,
  formatFreshRemaining,
  formatPetCooldownShort,
  formatToyBoostBadge,
  formatToyFlatBadge,
  getBreedRoleSlug,
  getDogLevelBonusMult,
  getFreshToyRemainingMs
} from './parkConfig';

export interface AdoptShopRateContext {
  weather: WeatherConfig;
  auraCtx: PackAuraContext;
  basePackTraits: PackTraitBonuses;
  effectiveDigPower: number;
  basePackDigMult: number;
  baseVisualPaceWithoutPackPace: number;
  baseMagicWithoutPackAura: number;
  prestigeMagicMult: number;
  isHighMood: boolean;
  expandedWalkMult: number;
  avgWalkDist: number;
  hasSlide: boolean;
  slideAvail: number;
  pDrink: number;
  hasWaterTiles: boolean;
  pSwim: number;
  avgSwimDurationSec: number;
  avgSwimCooldownSec: number;
  avgNapCooldownSec: number;
}

export interface DogControllerDeps {
  getState: () => GameState;
  getDogs: () => DogEntity[];
  getWorldTreats: () => WorldTreat[];
  getParticles: () => ParticleItem[];
  createDogEntity: (
    gx: number,
    gy: number,
    rosterId: string,
    breed: string,
    isShiny: boolean,
    shinyColor: string | null
  ) => DogEntity;
  getViewport: () => { w: number; h: number };
  sfx: AudioSfxApi;
  initAudio: () => void;
  getGridSize: () => number;
  getScale: () => number;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  screenToGrid: (sx: number, sy: number) => { gx: number; gy: number };
  invalidateNavCache: () => void;
  pushOutsideAllObstacles: (gx: number, gy: number, pad?: number) => { gx: number; gy: number };
  isPointBlockedByObstacle: (gx: number, gy: number, pad?: number) => boolean;
  getOpenWaterTiles: () => Array<{ gx: number; gy: number }>;
  getEatTreatDyPx: () => number;
  getBreedTreatReachPx: (breed: string) => number;
  getCurrentWeather: () => WeatherConfig;
  getPackHappinessCap: () => number;
  getPackHappinessInfo: () => {
    value: number;
    roundedPct: number;
    tier: 'cozy' | 'happy' | 'joyful' | 'ecstatic';
    paceMult: number;
    magicAdd: number;
  };
  addPackHappiness: (delta: number, announceTierUp?: boolean) => void;
  getPackTraitBonuses: (overrides?: Partial<PackAuraContext>) => PackTraitBonuses;
  getPerkMultipliers: () => { workBonus: number; magicBonus: number; paceMult: number };
  getDecorBonuses: () => { paceMult: number; magicAdd: number };
  getDigMultiplier: (overrides?: {
    cupActive?: boolean;
    feastActive?: boolean;
    baconActive?: boolean;
    kongActive?: boolean;
    xpTreatActive?: boolean;
    freeSnapsActive?: boolean;
    anyTreatActive?: boolean;
    weatherOverride?: WeatherConfig;
    fullMoonOverride?: boolean;
  }) => number;
  getEffectiveDigPower: (now?: number) => number;
  getEffectiveSpeedMultiplier: (now?: number) => number;
  getTotalOfflineRate: (now?: number, freshDuckFrac?: number) => number;
  getCurrentPrestigeBonus: () => number;
  getEffectiveBreedStats: (entry: RosterEntry) => {
    walkMult: number;
    digSec: number;
    boneYield: number;
    magicBonus: number;
  };
  formatBreedTraitHtml: (breedKey: string, includePackContext?: boolean) => string;
  getTotalDogs: () => number;
  spendRegularBones: (cost: number) => void;
  getEffectiveSpawnShinyOdds: () => number;
  createRosterEntry: (breed: string, isShiny: boolean, shinyColor: string | null) => RosterEntry;
  recordOwnedBreed: (rawBreed: string) => void;
  syncBreedCountsFromRoster: () => void;
  spawnEntryOnCanvas: (entry: RosterEntry) => void;
  showDogBoxNotice: (msg: string) => void;
  renderRosterTab: () => void;
  renderDogBoxTab: () => void;
  getFreeTreatCooldownMs: (nowMs?: number) => number;
  getTreatMaxDuration: (treatKey: string) => number;
  isTreatAtMaxDuration: (treatKey: string) => boolean;
  getUntreatedPackBonesPerMin: () => number;
  getTreatCost: (costKey: string, untreatedBpm?: number) => number;
  getFreshToyCost: (kind: 'ball' | 'duck' | 'frisbee', untreatedBpm?: number) => number;
  isFreshBallActive: (now?: number) => boolean;
  isFreshDuckActive: (now?: number) => boolean;
  isFreshFrisbeeActive: (now?: number) => boolean;
  recordTreatServedMetrics: (treatKind: string, packSize: number) => void;
  recordDailyProgress: (metric: DailyGoalMetric, amount: number) => void;
  recordWeeklyParkCare: (kind: 'treat' | 'pet', nowMs?: number) => void;
  refreshGoalBadges: () => void;
  addFloatingText: (
    x: number,
    y: number,
    text: string,
    color?: string,
    align?: CanvasTextAlign,
    icon?: FloatingTextIcon
  ) => void;
  dismissOnboardingHint: () => void;
  notifyOnboarding: (event: OnboardingEventType) => void;
  syncOnboardingUI: (checkDiscovery?: boolean) => void;
  updateUI: (forceFull?: boolean) => void;
  saveGame: () => void;
  requestSave: () => void;
}

export function createDogController(deps: DogControllerDeps) {
  const {
    getState,
    getDogs,
    getWorldTreats,
    getParticles,
    createDogEntity,
    getViewport,
    sfx,
    initAudio,
    getGridSize,
    getScale,
    gridToScreen,
    screenToGrid,
    invalidateNavCache,
    pushOutsideAllObstacles,
    isPointBlockedByObstacle,
    getOpenWaterTiles,
    getEatTreatDyPx,
    getBreedTreatReachPx,
    getCurrentWeather,
    getPackHappinessCap,
    getPackHappinessInfo,
    addPackHappiness,
    getPackTraitBonuses,
    getPerkMultipliers,
    getDecorBonuses,
    getDigMultiplier,
    getEffectiveDigPower,
    getEffectiveSpeedMultiplier,
    getTotalOfflineRate,
    getCurrentPrestigeBonus,
    getEffectiveBreedStats,
    formatBreedTraitHtml,
    getTotalDogs,
    spendRegularBones,
    getEffectiveSpawnShinyOdds,
    createRosterEntry,
    recordOwnedBreed,
    syncBreedCountsFromRoster,
    spawnEntryOnCanvas,
    showDogBoxNotice,
    renderRosterTab,
    renderDogBoxTab,
    getFreeTreatCooldownMs,
    getTreatMaxDuration,
    isTreatAtMaxDuration,
    getUntreatedPackBonesPerMin,
    getTreatCost,
    getFreshToyCost,
    isFreshBallActive,
    isFreshDuckActive,
    isFreshFrisbeeActive,
    recordTreatServedMetrics,
    recordDailyProgress,
    recordWeeklyParkCare,
    refreshGoalBadges,
    addFloatingText,
    dismissOnboardingHint,
    notifyOnboarding,
    syncOnboardingUI,
    updateUI,
    saveGame,
    requestSave
  } = deps;

  let nextWorldTreatId = 1;
  let lastWhistleActionAt = 0;
  let activeDogTierFilter: 'all' | BreedTier = 'all';

  function rebuildCanvasDogsFromRoster(): void {
    const state = getState();
    const dogs = getDogs();
    const worldTreats = getWorldTreats();
    invalidateNavCache();
    dogs.length = 0;
    worldTreats.length = 0;
    state.roster.forEach(entry => {
      let spawnPos = pushOutsideAllObstacles(
        1.5 + Math.random() * 4,
        1.5 + Math.random() * 4,
        0.12
      );
      const gridSize = getGridSize();
      for (let attempt = 0; attempt < 16; attempt++) {
        const candidate = pushOutsideAllObstacles(
          0.8 + Math.random() * (gridSize - 1.6),
          0.8 + Math.random() * (gridSize - 1.6),
          0.12
        );
        const clearOfDogs = dogs.every(other => Math.hypot(other.gx - candidate.gx, other.gy - candidate.gy) >= 0.58);
        if (!isPointBlockedByObstacle(candidate.gx, candidate.gy, 0.08) && clearOfDogs) {
          spawnPos = candidate;
          break;
        }
      }
      dogs.push(createDogEntity(
        spawnPos.gx,
        spawnPos.gy,
        entry.id,
        entry.breed,
        Boolean(entry.isShiny),
        entry.shinyColor || null
      ));
    });
  }

  function getWhistleCooldownMs(nowMs = Date.now()): number {
    const last = clampPastTimestamp(lastWhistleActionAt, nowMs, 0);
    if (last <= 0) return 0;
    return Math.max(0, WHISTLE_COOLDOWN_MS - (nowMs - last));
  }

  function refreshWhistleButton(nowMs = Date.now()): void {
    const btn = document.getElementById('btnWhistle') as HTMLButtonElement | null;
    if (!btn) return;
    const labelEl = document.getElementById('whistleBtnLabel') || btn.querySelector('span');
    const remMs = getWhistleCooldownMs(nowMs);
    if (remMs > 0) {
      const remSec = Math.max(1, Math.ceil(remMs / 1000));
      btn.disabled = true;
      btn.classList.add('is-cooldown');
      btn.title = `Call pack ready in ${remSec}s`;
      btn.setAttribute('aria-label', `Call pack ready in ${remSec} seconds`);
      if (labelEl) labelEl.textContent = `${remSec}s`;
    } else {
      btn.disabled = false;
      btn.classList.remove('is-cooldown');
      btn.title = 'Call pack together';
      btn.setAttribute('aria-label', 'Whistle to gather pack');
      if (labelEl) labelEl.textContent = 'Call';
    }
  }

  function gatherPackAt(gx: number, gy: number, ringScreenX: number, ringScreenY: number): void {
    const state = getState();
    const dogs = getDogs();
    const particles = getParticles();
    const nowMs = Date.now();
    const remMs = getWhistleCooldownMs(nowMs);
    if (remMs > 0) {
      const remSec = Math.max(1, Math.ceil(remMs / 1000));
      addFloatingText(ringScreenX, ringScreenY - 18, `Call ready in ${remSec}s`, '#dfe6e9');
      refreshWhistleButton(nowMs);
      return;
    }
    lastWhistleActionAt = nowMs;
    refreshWhistleButton(nowMs);
    initAudio();
    sfx.gather();
    if (nowMs - (state.lastWhistleBoostAt || 0) >= WHISTLE_HAPPINESS_COOLDOWN_MS) {
      state.lastWhistleBoostAt = nowMs;
      addPackHappiness(3);
      updateUI();
      requestSave();
    }
    const gridSize = getGridSize();
    dogs.forEach((dog, idx) => {
      dog.cancelSlide();
      dog.cancelDrink();
      dog.cancelSwim();
      dog.cancelEat();
      dog.onReachToy = null;
      dog.digOnArrival = false;
      if (dog.state === 'SLEEP') {
        dog.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * (DAY_SLEEP_COOLDOWN_MAX_SEC - DAY_SLEEP_COOLDOWN_MIN_SEC);
      }
      if (dog.isNightSleep) {
        dog.isNightSleep = false;
        dog.nightSleepUntilMs = 0;
        dog.nightSleepRollCooldown = 20 * 60 + Math.random() * 15 * 60;
      }
      const angle = (Math.PI * 2 * idx) / Math.max(1, dogs.length);
      const ringRadius = dogs.length > 1 ? 0.36 + (idx % 2) * 0.16 : 0;
      const rawGx = Math.max(0.45, Math.min(gridSize - 0.45, gx + Math.cos(angle) * ringRadius));
      const rawGy = Math.max(0.45, Math.min(gridSize - 0.45, gy + Math.sin(angle) * ringRadius));
      const safeTarget = pushOutsideAllObstacles(rawGx, rawGy, 0.1);
      dog.setWalkTarget(safeTarget.gx, safeTarget.gy);
      dog.state = 'WALK';
      dog.petBounce = 0.35;
      const dogTrait = getBreedTrait(dog.breed);
      if (dogTrait.whistlePaceBonus && dogTrait.whistlePaceBonus > 0) {
        dog.whistleBoostTimer = dogTrait.whistleDuration || 12;
        const dp = gridToScreen(dog.gx, dog.gy);
        addFloatingText(dp.x, dp.y - 34 * getScale(), 'Whistle Sprint!', '#55efc4');
      }
      if (idx === 0) {
        dog.barkCooldown = 0;
        dog.triggerBark();
      }
    });

    addFloatingText(ringScreenX, ringScreenY - 18, 'Here, pups!', '#ffeaa7');

    particles.push({
      x: ringScreenX,
      y: ringScreenY,
      vx: 0,
      vy: 0,
      life: 0.75,
      maxLife: 0.75,
      color: '#ffeaa7',
      size: 5,
      isRing: true
    });

    state.totalWhistlesCount = (Number(state.totalWhistlesCount) || 0) + 1;
    recordDailyProgress('whistles', 1);
    refreshGoalBadges();
  }

  function dropTreatForActivePack(kind: WorldTreatKind): void {
    const dogs = getDogs();
    const worldTreats = getWorldTreats();
    const cfg = WORLD_TREAT_CONFIG[kind];
    if (!cfg || dogs.length === 0) return;
    const scale = Math.max(0.01, getScale());
    const gridSize = getGridSize();
    const eatTreatDyPx = getEatTreatDyPx();

    dogs.forEach(dog => {
      // Stacking rule: at most 1 active treat of each kind on screen per dog at a time
      const existingSameKind = worldTreats.find(
        t => !t.consumed && t.ownerRosterId === dog.rosterId && t.kind === kind
      );
      if (existingSameKind) {
        if (existingSameKind.landed && !existingSameKind.beingEaten) {
          existingSameKind.vz = 42;
          existingSameKind.height = Math.max(existingSameKind.height, 1.5);
          existingSameKind.landed = false;
          existingSameKind.bounced = true;
        }
        dog.alertForTreat(existingSameKind);
        return;
      }

      const isSliding = (dog.state === 'SLIDE_CLIMB' || dog.state === 'SLIDE_DOWN') && Boolean(dog.slideTarget);
      let baseGx = dog.gx;
      let baseGy = dog.gy;
      if (isSliding && dog.slideTarget) {
        const landingPos = slideAlongToWorld(dog.slideTarget.gx, dog.slideTarget.gy, dog.slideTarget.rotation, 1.66);
        baseGx = Math.max(0.5, Math.min(gridSize - 0.5, landingPos.gx));
        baseGy = Math.max(0.5, Math.min(gridSize - 0.5, landingPos.gy));
      }
      const baseScreen = gridToScreen(baseGx, baseGy);

      const effectiveFacing = (dog.state === 'SLEEP' || dog.state === 'LAY' || dog.state === 'SIT')
        ? dog.sleepFacingRight
        : dog.facingRight;
      const faceSign = effectiveFacing ? 1 : -1;
      const reachPx = getBreedTreatReachPx(dog.breed);

      // If this dog already has other distinct treat types waiting, fan them neatly beside each other
      const otherActiveCount = worldTreats.filter(t => !t.consumed && t.ownerRosterId === dog.rosterId).length;
      const spreadPattern: Array<[number, number]> = [
        [0, 0],
        [7, 7],
        [-5, 9],
        [10, -4],
        [-6, -5],
        [4, 12]
      ];
      const [spreadX, spreadY] = spreadPattern[otherActiveCount % spreadPattern.length];

      // Place treat cleanly ahead and slightly toward the foreground (-EAT_TREAT_DY_PX) so it stays fully visible
      const rawGrid = screenToGrid(
        baseScreen.x + (faceSign * reachPx + spreadX) * scale,
        baseScreen.y + (-eatTreatDyPx + spreadY) * scale
      );
      const clampedGx = Math.max(0.42, Math.min(gridSize - 0.42, rawGrid.gx));
      const clampedGy = Math.max(0.42, Math.min(gridSize - 0.42, rawGrid.gy));
      const safePos = isPointBlockedByObstacle(clampedGx, clampedGy, 0.04)
        ? pushOutsideAllObstacles(clampedGx, clampedGy, 0.07)
        : { gx: clampedGx, gy: clampedGy };

      const treat: WorldTreat = {
        id: nextWorldTreatId++,
        kind,
        ownerRosterId: dog.rosterId,
        gx: Math.max(0.42, Math.min(gridSize - 0.42, safePos.gx)),
        gy: Math.max(0.42, Math.min(gridSize - 0.42, safePos.gy)),
        height: 54 + Math.random() * 18,
        vz: 16 + Math.random() * 16,
        bounced: false,
        landed: false,
        eatDuration: cfg.minSec + Math.random() * (cfg.maxSec - cfg.minSec),
        eatElapsed: 0,
        beingEaten: false,
        consumed: false,
        age: 0,
        rot: (Math.random() - 0.5) * 0.28
      };

      worldTreats.push(treat);
      dog.alertForTreat(treat);
    });
  }

  function updateWorldTreats(dt: number): void {
    const worldTreats = getWorldTreats();
    if (worldTreats.length === 0) return;
    const dogs = getDogs();
    const particles = getParticles();
    const activeIds = new Set(dogs.map(d => d.rosterId));

    for (let i = worldTreats.length - 1; i >= 0; i--) {
      const t = worldTreats[i];
      t.age += dt;

      if (t.consumed || !activeIds.has(t.ownerRosterId) || (!t.beingEaten && t.age > 35)) {
        t.consumed = true;
        worldTreats.splice(i, 1);
        continue;
      }

      if (!t.landed) {
        t.vz -= 460 * dt;
        t.height += t.vz * dt;
        if (t.height <= 0) {
          t.height = 0;
          if (!t.bounced) {
            t.bounced = true;
            t.vz = 72 + Math.random() * 22;
            const pos = gridToScreen(t.gx, t.gy);
            const s = getScale();
            const crumbs = WORLD_TREAT_CONFIG[t.kind].crumbs;
            for (let k = 0; k < 3; k++) {
              particles.push({
                x: pos.x + (Math.random() - 0.5) * 10 * s,
                y: pos.y - 2 * s,
                vx: (Math.random() - 0.5) * 34,
                vy: -20 - Math.random() * 16,
                life: 0.34,
                maxLife: 0.34,
                color: crumbs[k % crumbs.length],
                size: 2.0 * s
              });
            }
          } else {
            t.vz = 0;
            t.landed = true;
          }
        }
      }
    }
  }

  function recruitDog(breed: string): void {
    const state = getState();
    initAudio();
    const hasPackRoom = canRecruitNewDog(state.parkExpanded, getTotalDogs(), BASE_MAX_DOGS, EXPANDED_MAX_DOGS);
    const hasBoxRoom = state.dogBox.length < DOG_BOX_MAX;
    if (!hasPackRoom && !hasBoxRoom) return;
    const normBreed = normalizeBreedKey(breed);
    const cfg = BREED_CONFIG[normBreed];
    const cost = state.costs[normBreed];
    if (state.bones >= cost) {
      spendRegularBones(cost);
      state.costs[normBreed] = computeNextCappedCost(cost, cfg.costMult, cfg.priceCap);

      const isShiny = Math.random() < getEffectiveSpawnShinyOdds();
      const chosenColor = isShiny ? SHINY_PALETTES[Math.floor(Math.random() * SHINY_PALETTES.length)] : null;

      const entry = createRosterEntry(normBreed, isShiny, chosenColor);
      recordOwnedBreed(normBreed);
      if (BREED_BY_KEY[normBreed]?.tier === 'working') {
        state.everRecruitedFieldBreed = true;
      }

      if (hasPackRoom) {
        state.roster.push(entry);
        syncBreedCountsFromRoster();
        spawnEntryOnCanvas(entry);
        if (state.roster.length >= BASE_MAX_DOGS) {
          state.everFullPack = true;
        }
        if (state.roster.length >= EXPANDED_MAX_DOGS) {
          state.everExpandedPack = true;
        }
      } else {
        state.dogBox.push(entry);
        showDogBoxNotice(`${entry.name} adopted straight into your Dog Box (${state.dogBox.length}/${DOG_BOX_MAX})!`);
        const vp = getViewport();
        addFloatingText(
          vp.w * 0.5,
          vp.h * 0.34,
          `${entry.name} sent to Dog Box!`,
          isShiny ? '#ffeaa7' : '#a29bfe'
        );
      }

      if (isShiny) {
        state.everRecruitedShiny = true;
        state.totalShiniesFound = (Number(state.totalShiniesFound) || 0) + 1;
        if (getCurrentWeather().id === 'aurora') {
          state.auroraShiniesFound = (Number(state.auroraShiniesFound) || 0) + 1;
        }
        sfx.shiny();
      } else {
        sfx.upgrade();
      }

      updateUI();
      renderRosterTab();
      renderDogBoxTab();
      saveGame();
      notifyOnboarding('recruit_dog');
      syncOnboardingUI(true);
    }
  }

  function applyDogTierFilter(tier: 'all' | BreedTier, resetScroll = false): void {
    activeDogTierFilter = tier;
    const filterButtons = document.querySelectorAll<HTMLButtonElement>('#dogsTierFilters .dogs-tier-btn');
    filterButtons.forEach(btn => {
      const isActive = btn.dataset.dogTier === tier;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    const cards = document.querySelectorAll<HTMLElement>('#dogsShopList .dog-breed-card');
    cards.forEach(card => {
      const matches = tier === 'all' || card.dataset.dogTier === tier;
      card.classList.toggle('is-filtered-out', !matches);
    });

    if (resetScroll) {
      const modalBody = document.querySelector<HTMLElement>('#menuModal .modal-body');
      if (modalBody) modalBody.scrollTop = 0;
    }
  }

  function getAdoptShopRateContext(useLive = true): AdoptShopRateContext {
    const state = getState();
    const weather = getCurrentWeather();
    const avgSwimDurationSec = (SWIM_DURATION_MIN_SEC + SWIM_DURATION_MAX_SEC) * 0.5;
    const avgSwimCooldownSec = (SWIM_COOLDOWN_MIN_SEC + SWIM_COOLDOWN_MAX_SEC) * 0.5;
    const avgNapCooldownSec = (DAY_SLEEP_COOLDOWN_MIN_SEC + DAY_SLEEP_COOLDOWN_MAX_SEC) * 0.5;

    if (!useLive) {
      const auraCtx: PackAuraContext = {
        weatherId: weather.id,
        anyTreatActive: false,
        moodTier: 'cozy',
        isMaxHappiness: false,
        maxActiveDogs: BASE_MAX_DOGS
      };
      return {
        weather,
        auraCtx,
        basePackTraits: computePackTraitBonuses([], auraCtx),
        effectiveDigPower: 1,
        basePackDigMult: 1,
        baseVisualPaceWithoutPackPace: weather.digSpeedMult,
        baseMagicWithoutPackAura: BASE_MAGIC_CHANCE + weather.magicAdd,
        prestigeMagicMult: 1,
        isHighMood: false,
        expandedWalkMult: 1,
        avgWalkDist: 0.54 * (BASE_GRID_SIZE - 1.24),
        hasSlide: false,
        slideAvail: 1,
        pDrink: 0.10,
        hasWaterTiles: false,
        pSwim: 0,
        avgSwimDurationSec,
        avgSwimCooldownSec,
        avgNapCooldownSec
      };
    }

    const fullMoonActive = isFullMoonDay();
    const fullMoonMagicAdd = fullMoonActive ? FULL_MOON_MAGIC_ADD : 0;
    const moodInfo = getPackHappinessInfo();
    const isHighMood = moodInfo.tier === 'joyful' || moodInfo.tier === 'ecstatic';
    const isMaxHappiness = getPackHappinessCap() >= 100 && moodInfo.roundedPct >= 100;
    const auraCtx: PackAuraContext = {
      weatherId: weather.id,
      anyTreatActive: false,
      moodTier: moodInfo.tier,
      isMaxHappiness,
      maxActiveDogs: state.parkExpanded ? EXPANDED_MAX_DOGS : BASE_MAX_DOGS
    };
    const basePackTraits = getPackTraitBonuses(auraCtx);
    const { workBonus, magicBonus, paceMult: treasurePaceMult } = getPerkMultipliers();
    const decorBonuses = getDecorBonuses();
    const packDigMult = getDigMultiplier({
      cupActive: false,
      feastActive: false,
      baconActive: false,
      kongActive: false,
      xpTreatActive: false,
      freeSnapsActive: false,
      anyTreatActive: false,
      weatherOverride: weather,
      fullMoonOverride: fullMoonActive
    });
    const basePackDigMult = packDigMult / Math.max(0.01, 1 + basePackTraits.packBoneAura);
    const baseVisualPaceWithoutPackPace =
      Math.min(1.6, 1 + Math.log1p(Math.max(0, workBonus - 1)) * 0.25) *
      weather.digSpeedMult *
      moodInfo.paceMult *
      decorBonuses.paceMult *
      treasurePaceMult;
    const baseMagicWithoutPackAura =
      state.magicChance +
      magicBonus +
      decorBonuses.magicAdd +
      weather.magicAdd +
      fullMoonMagicAdd +
      moodInfo.magicAdd;

    const packCount = Math.max(1, state.roster.length);
    const expandedWalkMult = state.parkExpanded ? 1 + PARK_EXPANSION_WALK_BONUS : 1;
    const avgWalkDist = 0.54 * (getGridSize() - 1.24);
    const hasSlide = (state.placedDecorations || []).some(d => d.type === 'slide');
    const slideAvail = 1 / Math.max(1, 1 + (packCount - 1) * 0.12);
    const waterSources = 1 + (state.placedDecorations || []).filter(d => d.type === 'fountain').length;
    const drinkAvail = Math.min(1, waterSources / Math.max(1, packCount * 0.22));
    const pDrink = 0.10 * drinkAvail;
    const openWaterCount = getOpenWaterTiles().length;
    const hasWaterTiles = openWaterCount > 0;
    const swimAvail = hasWaterTiles ? Math.min(1, openWaterCount / Math.max(1, packCount * 0.18)) : 0;
    const pSwim = SWIM_TRIGGER_CHANCE * swimAvail;

    return {
      weather,
      auraCtx,
      basePackTraits,
      effectiveDigPower: getEffectiveDigPower(),
      basePackDigMult,
      baseVisualPaceWithoutPackPace,
      baseMagicWithoutPackAura,
      prestigeMagicMult: getPrestigeMagicMult(getCurrentPrestigeBonus()),
      isHighMood,
      expandedWalkMult,
      avgWalkDist,
      hasSlide,
      slideAvail,
      pDrink,
      hasWaterTiles,
      pSwim,
      avgSwimDurationSec,
      avgSwimCooldownSec,
      avgNapCooldownSec
    };
  }

  function estimateAdoptBreedLiveRates(
    breed: BreedDefinition,
    ctx: AdoptShopRateContext,
    ownedEntry?: RosterEntry
  ): { bonesPerHour: number; magicPerHour: number } {
    const state = getState();
    const trait = breed.trait;
    const weather = ctx.weather;
    const weatherMatch = getMatchingWeatherAffinity(trait, weather.id);
    const ownsBreedInPark = ownedEntry
      ? state.roster.some(d => d.id === ownedEntry.id)
      : state.roster.some(d => d.breed === breed.key);
    const packTraits = ownsBreedInPark
      ? ctx.basePackTraits
      : computePackTraitBonuses([...state.roster, { breed: breed.key }], ctx.auraCtx);

    const effStats = ownedEntry ? getEffectiveBreedStats(ownedEntry) : null;
    const pupWalkMult = effStats ? effStats.walkMult : breed.walkMult;
    const pupDigSec = effStats ? effStats.digSec : breed.digSec;
    const pupBoneYield = effStats ? effStats.boneYield : breed.payoutMult;
    const pupMagicBonus = effStats ? effStats.magicBonus : breed.magicBonus;
    const pupLevelMult = ownedEntry ? getDogLevelBonusMult(ownedEntry) : 1;
    const pupShinyMagicMult = ownedEntry?.isShiny ? 1 + SHINY_MAGIC_BONE_BONUS : 1;

    const walkMult = Math.max(0.5, pupWalkMult) * ctx.expandedWalkMult * weather.walkSpeedMult;
    const digRateMult = 1 + (trait.digSpeedBonus || 0) + packTraits.packDigSpeedAura;
    const baseVisualPace = ctx.baseVisualPaceWithoutPackPace * (1 + packTraits.packPaceAura);
    const baseDogVisualPace = baseVisualPace * (1 + (weatherMatch?.paceBonus || 0));

    const rawNapChance = 0.14 * (trait.napChanceMult ?? 1);
    const napChance = rawNapChance <= 0 ? 0 : Math.max(0.02, Math.min(0.32, rawNapChance));
    const avgNapSec = (DAY_SLEEP_MIN_SEC + DAY_SLEEP_MAX_SEC) * 0.5 * (trait.napDurationMult ?? 1);
    const drinkBoostSec = 18 * (trait.drinkBoostDurationMult ?? 1);

    const digChance = 0.42;
    const strollsPerDig = (1 - digChance) / digChance;

    const calcCore = (vPace: number, effNapPerRoll: number) => {
      const pExit = Math.max(0.25, 0.64 - effNapPerRoll);
      const preWalkRestSec =
        (0.20 / pExit) * (4.85 + 1.45 / vPace) +
        (0.16 / pExit) * (5.90 + 1.60 / vPace);
      const postStrollSec =
        0.35 * (4.85 + 1.45 / vPace) +
        0.20 * (5.90 + 1.60 / vPace) +
        0.45 * (2.30 / vPace);
      const avgWalkSec = ctx.avgWalkDist / (walkMult * vPace);
      const baseDigSec = (pupDigSec || 1.5) / (vPace * digRateMult);
      const avgDigSec =
        trait.quickBurrowEvery && trait.quickBurrowEvery > 1
          ? (baseDigSec * (trait.quickBurrowEvery - 1) + 0.25) / trait.quickBurrowEvery
          : baseDigSec;
      const digBranchSec = avgWalkSec + avgDigSec + 2.0 / vPace + preWalkRestSec;
      const strollBranchSec = avgWalkSec + postStrollSec + preWalkRestSec;
      const activeDigCycleSec = digBranchSec + strollsPerDig * strollBranchSec;
      const avgDecisionGapSec = activeDigCycleSec / (1 + strollsPerDig);
      const avgIdleRollGapSec = avgDecisionGapSec * pExit;
      return { preWalkRestSec, avgWalkSec, activeDigCycleSec, avgDecisionGapSec, avgIdleRollGapSec };
    };

    const p1 = calcCore(baseDogVisualPace, napChance > 0 ? 0.05 : 0);
    const drinkAction1 = p1.avgWalkSec + 2.55 + 0.65 / baseDogVisualPace + p1.preWalkRestSec;
    const drinkWaitDecisions = 1 / Math.max(0.01, ctx.pDrink) - 0.5;
    const drinkCycle1 = 70 + drinkWaitDecisions * p1.avgDecisionGapSec + drinkAction1;
    const hydratedShare = Math.min(0.45, drinkBoostSec / Math.max(1, drinkCycle1));

    const slideAction1 = p1.avgWalkSec + 1.40 + 1.15 / baseDogVisualPace + p1.preWalkRestSec;
    const slideWaitDecisions = 1 / Math.max(0.01, 0.32 * ctx.slideAvail) - 0.5;
    const slideCycle1 = 20 + slideWaitDecisions * p1.avgDecisionGapSec + slideAction1;
    const slideRushShare1 = ctx.hasSlide ? Math.min(0.65, SLIDE_RUSH_DURATION_SEC / Math.max(1, slideCycle1)) : 0;

    const dogVisualPace =
      baseDogVisualPace * (1 + 0.18 * hydratedShare) * (1 + SLIDE_RUSH_PACE_BONUS * slideRushShare1);

    let effNapPerRoll = 0;
    let napWaitRolls = Infinity;
    if (napChance > 0) {
      const napAction1 = avgNapSec + 1.70 / dogVisualPace;
      napWaitRolls = 1 / Math.max(0.01, napChance * (1 - hydratedShare)) - 0.5;
      const napCycle1 = ctx.avgNapCooldownSec + napWaitRolls * p1.avgIdleRollGapSec + napAction1;
      const rollsPerNapCycle = Math.max(1, (napCycle1 - napAction1) / Math.max(0.5, p1.avgIdleRollGapSec));
      effNapPerRoll = Math.min(0.22, 1 / rollsPerNapCycle);
    }

    const p2 = calcCore(dogVisualPace, effNapPerRoll);
    const drinkActionSec = p2.avgWalkSec + 2.55 + 0.65 / dogVisualPace + p2.preWalkRestSec;
    const avgDrinkCycleSec = 70 + drinkWaitDecisions * p2.avgDecisionGapSec + drinkActionSec;
    const drinkTimeShare = Math.min(0.18, drinkActionSec / Math.max(1, avgDrinkCycleSec));

    const slideActionSec = p2.avgWalkSec + 1.40 + 1.15 / dogVisualPace + p2.preWalkRestSec;
    const avgSlideCycleSec = 20 + slideWaitDecisions * p2.avgDecisionGapSec + slideActionSec;
    const slideTimeShare = ctx.hasSlide ? Math.min(0.26, slideActionSec / Math.max(1, avgSlideCycleSec)) : 0;
    const slideRushShare = ctx.hasSlide ? Math.min(0.65, SLIDE_RUSH_DURATION_SEC / Math.max(1, avgSlideCycleSec)) : 0;

    let swimTimeShare = 0;
    let swimBoostShare = 0;
    if (ctx.hasWaterTiles && ctx.pSwim > 0) {
      const swimActionSec = p2.avgWalkSec + ctx.avgSwimDurationSec;
      const swimWaitDecisions = 1 / Math.max(0.01, ctx.pSwim) - 0.5;
      const avgSwimCycleSec = ctx.avgSwimCooldownSec + swimWaitDecisions * p2.avgDecisionGapSec + swimActionSec;
      swimTimeShare = Math.min(0.14, swimActionSec / Math.max(1, avgSwimCycleSec));
      swimBoostShare = Math.min(0.50, SWIM_BOOST_DURATION_SEC / Math.max(1, avgSwimCycleSec));
    }

    let avgNapCycleSec = Infinity;
    let napTimeShare = 0;
    if (napChance > 0) {
      const napActionSec = avgNapSec + 1.70 / dogVisualPace;
      avgNapCycleSec = ctx.avgNapCooldownSec + napWaitRolls * p2.avgIdleRollGapSec + napActionSec;
      napTimeShare = Math.min(0.32, napActionSec / Math.max(1, avgNapCycleSec));
    }

    const nonDigTimeShare = Math.min(0.70, drinkTimeShare + slideTimeShare + swimTimeShare + napTimeShare);
    const cycleSec = p2.activeDigCycleSec / Math.max(0.25, 1 - nonDigTimeShare);
    const digsPerHour = 3600 / Math.max(0.5, cycleSec);

    const magicChanceTotal = Math.min(
      MAX_MAGIC_CHANCE,
      ctx.baseMagicWithoutPackAura +
        packTraits.packMagicAura +
        (weatherMatch?.magicAdd || 0) +
        (pupMagicBonus || 0)
    );
    const regularShare = Math.max(0, 1 - magicChanceTotal);

    let personalBoneMult = 1;
    if (slideRushShare > 0) personalBoneMult *= 1 + SLIDE_RUSH_BONE_BONUS * slideRushShare;
    if (swimBoostShare > 0) personalBoneMult *= 1 + SWIM_BOOST_BONE_BONUS * swimBoostShare;
    if (ctx.isHighMood && trait.happyMoodBoneBonus) personalBoneMult *= 1 + trait.happyMoodBoneBonus;
    if (weatherMatch?.boneBonus) personalBoneMult *= 1 + weatherMatch.boneBonus;
    if (trait.digStreakStep && trait.digStreakMax) {
      const maxStacks = Math.max(1, Math.round(trait.digStreakMax / trait.digStreakStep));
      const avgStacks = !Number.isFinite(avgNapCycleSec)
        ? maxStacks
        : (() => {
            const awakeNapSec = Math.max(cycleSec, avgNapCycleSec - avgNapSec);
            const expectedRegDigsPerNap = Math.max(1, (awakeNapSec / Math.max(0.5, cycleSec)) * regularShare);
            return expectedRegDigsPerNap <= maxStacks + 1
              ? (expectedRegDigsPerNap - 1) * 0.5
              : (maxStacks * (maxStacks + 1) * 0.5 + (expectedRegDigsPerNap - maxStacks - 1) * maxStacks) /
                  expectedRegDigsPerNap;
          })();
      personalBoneMult *= 1 + Math.max(0, avgStacks) * trait.digStreakStep;
    }

    const effectivePackDigMult = ctx.basePackDigMult * (1 + packTraits.packBoneAura);
    const baseRawBones = ctx.effectiveDigPower * pupBoneYield * pupLevelMult * effectivePackDigMult * personalBoneMult;
    const normalDigBones = Math.max(1, Math.round(baseRawBones * 10) / 10);
    const personalLuckyChance =
      trait.luckyDigChance && trait.luckyDigMult && trait.luckyDigMult > 1 ? trait.luckyDigChance : 0;
    const personalLuckyBones =
      personalLuckyChance > 0 ? Math.max(1, Math.round(baseRawBones * (trait.luckyDigMult || 1) * 10) / 10) : normalDigBones;
    const packLuckyTriggeredChance =
      packTraits.packLuckyDigChance > 0 && packTraits.packLuckyDigMult > 1
        ? (1 - personalLuckyChance) * packTraits.packLuckyDigChance
        : 0;
    const packLuckyBones =
      packLuckyTriggeredChance > 0
        ? Math.max(1, Math.round(baseRawBones * packTraits.packLuckyDigMult * 10) / 10)
        : normalDigBones;
    const normalDigShare = Math.max(0, 1 - personalLuckyChance - packLuckyTriggeredChance);
    const bonesPerRegularDig =
      normalDigShare * normalDigBones +
      personalLuckyChance * personalLuckyBones +
      packLuckyTriggeredChance * packLuckyBones;

    const magicPerDrop = pupShinyMagicMult * ctx.prestigeMagicMult;
    const extraMagicRate = Math.min(1, trait.extraMagicChance || 0) * ctx.prestigeMagicMult;
    const bonesPerHour = digsPerHour * regularShare * bonesPerRegularDig;
    const magicPerHour = digsPerHour * (magicChanceTotal * magicPerDrop + regularShare * extraMagicRate);

    return { bonesPerHour, magicPerHour };
  }

  function formatAdoptOutputHtml(
    breed: BreedDefinition,
    rateCtx: AdoptShopRateContext,
    ownedEntry?: RosterEntry
  ): string {
    const activeWeatherId = rateCtx.weather.id;
    const weatherMatch = getMatchingWeatherAffinity(breed.trait, activeWeatherId);
    const packWeatherMatch = getMatchingPackWeatherAura(breed.trait, activeWeatherId);
    const weatherClass = ` is-weather-boosted weather-${activeWeatherId}`;
    const weatherIconKey = WEATHER_TYPES[activeWeatherId]?.icon || null;
    const weatherBadgeHtml = weatherIconKey
      ? `<span class="breed-rate-weather-icon" aria-hidden="true">${uiIconHtml(weatherIconKey)}</span>`
      : '';

    const rates = estimateAdoptBreedLiveRates(breed, rateCtx, ownedEntry);
    const bonesStr = `${formatAdoptCompactRate(rates.bonesPerHour)}/hr`;
    const magicStr = `${rates.magicPerHour >= 100 ? Math.round(rates.magicPerHour).toLocaleString() : rates.magicPerHour.toFixed(1)}/hr`;

    const bonesBoosted = Boolean(
      (weatherMatch && ((weatherMatch.boneBonus || 0) > 0 || (weatherMatch.paceBonus || 0) > 0)) ||
      (packWeatherMatch &&
        ((packWeatherMatch.boneBonus || 0) > 0 ||
          (packWeatherMatch.paceBonus || 0) > 0 ||
          (packWeatherMatch.digSpeedBonus || 0) > 0 ||
          ((packWeatherMatch.luckyDigChance || 0) > 0 && (packWeatherMatch.luckyDigMult || 1) > 1)))
    );
    const magicBoosted = Boolean(
      (weatherMatch && ((weatherMatch.magicAdd || 0) > 0 || (weatherMatch.paceBonus || 0) > 0)) ||
      (packWeatherMatch &&
        ((packWeatherMatch.magicAdd || 0) > 0 ||
          (packWeatherMatch.paceBonus || 0) > 0 ||
          (packWeatherMatch.digSpeedBonus || 0) > 0))
    );
    const treasureWeatherBonus = packWeatherMatch?.treasureBonus || 0;
    const treasureBoosted = treasureWeatherBonus > 0;

    const effTreasureMult =
      (breed.treasureChance / BASE_TREASURE_CHANCE) *
      (breed.trait.personalTreasureMult || 1) *
      (1 + treasureWeatherBonus);
    const roundedTreasureMult = Number(effTreasureMult.toFixed(2));
    const treasureStr = `${roundedTreasureMult}x`;

    const levelLabel = ownedEntry ? `at Level ${ownedEntry.level}` : 'at Level 1';
    const bonesTitle = bonesBoosted
      ? `Estimated Bones per hour ${levelLabel} (boosted by active weather bonus)`
      : `Estimated Bones per hour ${levelLabel} with current park bonuses`;
    const magicTitle = magicBoosted
      ? `Estimated Magic Bones per hour ${levelLabel} (boosted by active weather bonus)`
      : `Estimated Magic Bones per hour ${levelLabel}`;
    const treasureTitle = treasureBoosted
      ? `Treasure odds multiplier (${treasureStr} with active weather bonus)`
      : `Treasure odds multiplier (${treasureStr} base odds${breed.trait.personalTreasureMult ? ', including personal trait' : ''})`;

    return `
      <span class="breed-rate-item rate-bones${bonesBoosted ? weatherClass : ''}" title="${bonesTitle}">
        ${uiIconHtml('bone')}<strong>${bonesStr}</strong>${bonesBoosted ? weatherBadgeHtml : ''}
      </span>
      <span class="breed-rate-item rate-magic${magicBoosted ? weatherClass : ''}" title="${magicTitle}">
        ${uiIconHtml('magicBone')}<strong>${magicStr}</strong>${magicBoosted ? weatherBadgeHtml : ''}
      </span>
      <span class="breed-rate-item rate-treasure${treasureBoosted ? weatherClass : ''}" title="${treasureTitle}">
        ${uiIconHtml('trophy')}<strong>${treasureStr}</strong>${treasureBoosted ? weatherBadgeHtml : ''}
      </span>
    `;
  }

  function formatOwnedPupOutputHtml(entry: RosterEntry): string {
    const breed = BREED_BY_KEY[normalizeBreedKey(entry.breed)] || BREED_BY_KEY.aussie;
    return formatAdoptOutputHtml(breed, getAdoptShopRateContext(true), entry);
  }

  function renderDogsShop(useLiveRates = true): void {
    const listEl = document.getElementById('dogsShopList');
    if (!listEl) return;
    listEl.innerHTML = '';
    const rateCtx = getAdoptShopRateContext(useLiveRates);

    BREED_LIST.forEach(breed => {
      const capBreed = breed.key.charAt(0).toUpperCase() + breed.key.slice(1);
      const roleSlug = getBreedRoleSlug(breed.roleTag);

      const card = document.createElement('div');
      card.className = 'shop-card dog-breed-card';
      card.dataset.dogTier = breed.tier;
      const portraitUrl = getDogPortraitDataUrl(breed.key, breed.tier);
      card.innerHTML = `
        <div class="shop-art-thumb dog-portrait-thumb tier-${breed.tier}" aria-hidden="true">
          <img class="shop-art-img" src="${portraitUrl}" alt="" />
        </div>
        <div class="shop-info">
          <div class="breed-title-row">
            <h3>${breed.name}</h3>
            <span class="breed-role-tag role-${roleSlug}">${breed.roleTag}</span>
          </div>
          <p class="breed-role">${breed.role}</p>
          ${formatBreedTraitHtml(breed.key, false)}
          <div class="breed-output-strip" id="rates${capBreed}" aria-label="Estimated solo output">${formatAdoptOutputHtml(breed, rateCtx)}</div>
          <span class="shop-owned">Owned: <span id="count${capBreed}">0</span></span>
        </div>
        <button type="button" class="action-btn" id="btnSummon${capBreed}">
          <span class="btn-name">Adopt</span>
          <span class="btn-cost" id="cost${capBreed}">${boneInlineHtml(breed.cost.toLocaleString())}</span>
        </button>
      `;

      const summonBtn = card.querySelector<HTMLButtonElement>(`#btnSummon${capBreed}`);
      summonBtn?.addEventListener('click', () => recruitDog(breed.key));
      listEl.appendChild(card);
    });

    applyDogTierFilter(activeDogTierFilter, false);
  }

  function getKongCooldownRemainingMs(nowMs = Date.now()): number {
    const state = getState();
    if (state.kongTimer > 0) return 0;
    const until = Number(state.kongCooldownUntil) || 0;
    return Math.max(0, until - nowMs);
  }

  function buyTimedTreat(treatKey: string, costKey: string): void {
    const state = getState();
    const dogs = getDogs();
    const cfg = TREAT_STACK_MAP[treatKey];
    const econ = TREAT_CONFIG[costKey];
    if (!cfg || !econ) return;
    if (isTreatAtMaxDuration(treatKey)) return;
    if (treatKey === 'kong' && getKongCooldownRemainingMs() > 0) return;

    const cost = getTreatCost(costKey);
    state.costs[costKey] = cost;
    if (state.bones >= cost) {
      spendRegularBones(cost);
      const maxDur = getTreatMaxDuration(treatKey);
      const maxStacks = treatKey === 'kong' ? KONG_MAX_STACKS : TIMED_TREAT_MAX_STACKS;
      const prevTimer = Number(state[cfg.timerKey]) || 0;
      const nextTimer = Math.min(maxDur, prevTimer + cfg.duration);
      state[cfg.timerKey] = nextTimer;
      state[cfg.stackKey] = Math.min(maxStacks, Math.max(1, Math.ceil(nextTimer / cfg.duration)));
      if (treatKey === 'kong') {
        state.kongCooldownUntil = 0;
      }
      if (treatKey === 'feast') {
        state.feastAnimTimer = 1.5;
      }
      state.lastTreatAt = Date.now();
      addPackHappiness(8);
      state.totalTreatsCount = (Number(state.totalTreatsCount) || 0) + 1;
      recordTreatServedMetrics(treatKey, dogs.length);
      recordDailyProgress('treats', 1);
      recordWeeklyParkCare('treat');
      dropTreatForActivePack(treatKey as WorldTreatKind);
      sfx.treat();
      updateUI();
      saveGame();
      notifyOnboarding('give_treat');
    }
  }

  function formatTimedTreatCostHtml(cost: number, timer: number, treatKey: string, configKey: string, nowMs = Date.now()): string {
    if (treatKey === 'kong' && timer <= 0) {
      const cdRem = getKongCooldownRemainingMs(nowMs);
      if (cdRem > 0) {
        return `Cooldown • ${formatPetCooldownShort(cdRem)}`;
      }
    }
    const resolvedCost = cost > 0 ? cost : getTreatCost(configKey);
    const secs = Math.ceil(Math.max(0, timer));
    if (isTreatAtMaxDuration(treatKey)) {
      return secs > 0 ? `MAX | ${secs}s` : 'MAX';
    }
    const baseHtml = boneInlineHtml(resolvedCost.toLocaleString());
    if (secs > 0) {
      return `${baseHtml} | ${secs}s`;
    }
    return baseHtml;
  }

  function refreshTreatButtonStates(nowMs = Date.now(), untreatedBpm?: number): void {
    const state = getState();
    const baseBpm = typeof untreatedBpm === 'number' ? untreatedBpm : getUntreatedPackBonesPerMin();
    const freeRemMs = getFreeTreatCooldownMs(nowMs);
    const btnTreatFree = document.getElementById('btnTreatFree') as HTMLButtonElement | null;
    if (btnTreatFree) btnTreatFree.disabled = freeRemMs > 0;
    const costTreatFreeEl = document.getElementById('costTreatFree');
    if (costTreatFreeEl) {
      costTreatFreeEl.textContent = freeRemMs > 0 ? `Active • ${formatPetCooldownShort(freeRemMs)}` : 'Free';
    }
    const kongCdRemMs = getKongCooldownRemainingMs(nowMs);
    const btnTreatKong = document.getElementById('btnTreatKong') as HTMLButtonElement | null;
    if (btnTreatKong) {
      btnTreatKong.disabled =
        kongCdRemMs > 0 ||
        state.bones < getTreatCost('treatKong', baseBpm) ||
        isTreatAtMaxDuration('kong');
    }
    const btnTreatBacon = document.getElementById('btnTreatBacon') as HTMLButtonElement | null;
    if (btnTreatBacon) btnTreatBacon.disabled = state.bones < getTreatCost('treatBacon', baseBpm) || isTreatAtMaxDuration('bacon');
    const btnTreatFeast = document.getElementById('btnTreatFeast') as HTMLButtonElement | null;
    if (btnTreatFeast) btnTreatFeast.disabled = state.bones < getTreatCost('treatFeast', baseBpm) || isTreatAtMaxDuration('feast');
    const btnTreatCup = document.getElementById('btnTreatCup') as HTMLButtonElement | null;
    if (btnTreatCup) btnTreatCup.disabled = state.bones < getTreatCost('treatCup', baseBpm) || isTreatAtMaxDuration('cup');
    const btnTreatXpEl = document.getElementById('btnTreatXp') as HTMLButtonElement | null;
    if (btnTreatXpEl) btnTreatXpEl.disabled = state.bones < getTreatCost('treatXp', baseBpm) || isTreatAtMaxDuration('xp');
  }

  function refreshTreatButtonTimers(nowMs = Date.now()): void {
    const state = getState();
    const baseBpm = getUntreatedPackBonesPerMin();
    const xpCost = getTreatCost('treatXp', baseBpm);
    const kongCost = getTreatCost('treatKong', baseBpm);
    const cupCost = getTreatCost('treatCup', baseBpm);
    const feastCost = getTreatCost('treatFeast', baseBpm);
    const baconCost = getTreatCost('treatBacon', baseBpm);
    state.costs.treatXp = xpCost;
    state.costs.treatKong = kongCost;
    state.costs.treatCup = cupCost;
    state.costs.treatFeast = feastCost;
    state.costs.treatBacon = baconCost;

    const costTreatXpEl = document.getElementById('costTreatXp');
    setHtmlIfChanged(costTreatXpEl, formatTimedTreatCostHtml(xpCost, state.xpTreatTimer, 'xp', 'treatXp', nowMs));

    const costTreatKongEl = document.getElementById('costTreatKong');
    setHtmlIfChanged(costTreatKongEl, formatTimedTreatCostHtml(kongCost, state.kongTimer, 'kong', 'treatKong', nowMs));

    const costTreatCupEl = document.getElementById('costTreatCup');
    setHtmlIfChanged(costTreatCupEl, formatTimedTreatCostHtml(cupCost, state.pupCupTimer, 'cup', 'treatCup', nowMs));

    const costTreatFeastEl = document.getElementById('costTreatFeast');
    setHtmlIfChanged(costTreatFeastEl, formatTimedTreatCostHtml(feastCost, state.feastTimer, 'feast', 'treatFeast', nowMs));

    const costTreatBaconEl = document.getElementById('costTreatBacon');
    setHtmlIfChanged(costTreatBaconEl, formatTimedTreatCostHtml(baconCost, state.baconTimer, 'bacon', 'treatBacon', nowMs));

    refreshTreatButtonStates(nowMs, baseBpm);

    const activeBuffsBar = document.getElementById('activeBuffsBar');
    if (activeBuffsBar) {
      const chips: string[] = [];
      const freeRemMs = getFreeTreatCooldownMs(nowMs);
      if (freeRemMs > 0) chips.push(`Snaps +10% Bones | ${formatPetCooldownShort(freeRemMs)}`);
      if (state.pupCupTimer > 0) chips.push(`Cup 1.35x | ${Math.ceil(state.pupCupTimer)}s`);
      if (state.xpTreatTimer > 0) chips.push(`2x XP | ${Math.ceil(state.xpTreatTimer)}s`);
      if (state.kongTimer > 0) chips.push(`${magicInlineHtml('+1')} Bonus | ${Math.ceil(state.kongTimer)}s`);
      if (state.feastTimer > 0) chips.push(`Feast 1.50x | ${Math.ceil(state.feastTimer)}s`);
      if (state.baconTimer > 0) chips.push(`Bacon Frenzy | ${Math.ceil(state.baconTimer)}s`);

      setHtmlIfChanged(activeBuffsBar, chips.map(c => `<span class="buff-chip">${c}</span>`).join(''));
    }
  }

  function refreshToyBoostBadges(now = Date.now()): void {
    const state = getState();
    const atDigPowerCap = state.digPower >= MAX_DIG_POWER;
    const atDuckCap = state.idleMultiplier >= MAX_IDLE_MULTIPLIER;
    const atSpeedCap = state.speedMultiplier >= MAX_SPEED_MULTIPLIER;

    const ballRem = atDigPowerCap ? getFreshToyRemainingMs(state.freshBallUntil, now) : 0;
    const duckRem = atDuckCap ? getFreshToyRemainingMs(state.freshDuckUntil, now) : 0;
    const frisbeeRem = atSpeedCap ? getFreshToyRemainingMs(state.freshFrisbeeUntil, now) : 0;

    const ballFresh = ballRem > 0;
    const duckFresh = duckRem > 0;
    const frisbeeFresh = frisbeeRem > 0;

    const ballBoostEl = document.getElementById('ballCurrentBoost');
    if (ballBoostEl) {
      ballBoostEl.classList.toggle('is-fresh', ballFresh);
      ballBoostEl.classList.toggle('is-worn', atDigPowerCap && !ballFresh);
      if (ballFresh) {
        ballBoostEl.textContent = `Fresh ${formatFreshRemaining(ballRem)} | ${getEffectiveDigPower(now)}`;
      } else if (atDigPowerCap) {
        ballBoostEl.textContent = `MAX | ${MAX_DIG_POWER}`;
      } else {
        const currentPower = Number(state.digPower) || BASE_DIG_POWER;
        const bonusVal = Math.max(0, currentPower - BASE_DIG_POWER);
        ballBoostEl.textContent = formatToyFlatBadge(bonusVal, currentPower);
      }
    }

    const duckBoostEl = document.getElementById('duckCurrentBoost');
    if (duckBoostEl) {
      duckBoostEl.classList.toggle('is-fresh', duckFresh);
      duckBoostEl.classList.toggle('is-worn', atDuckCap && !duckFresh);
      const totalRatio = getTotalOfflineRate(now);
      if (duckFresh) {
        duckBoostEl.textContent = `Fresh ${formatFreshRemaining(duckRem)} | ${Math.round(totalRatio * 100)}%`;
      } else if (atDuckCap) {
        duckBoostEl.textContent = `MAX | ${Math.round(totalRatio * 100)}%`;
      } else {
        const currentIdle = Number(state.idleMultiplier) || BASE_IDLE_MULTIPLIER;
        const bonusRatio = Math.max(0, currentIdle - BASE_IDLE_MULTIPLIER);
        duckBoostEl.textContent = formatToyBoostBadge(bonusRatio, totalRatio);
      }
    }

    const frisbeeBoostEl = document.getElementById('frisbeeCurrentBoost');
    if (frisbeeBoostEl) {
      frisbeeBoostEl.classList.toggle('is-fresh', frisbeeFresh);
      frisbeeBoostEl.classList.toggle('is-worn', atSpeedCap && !frisbeeFresh);
      if (frisbeeFresh) {
        frisbeeBoostEl.textContent = `Fresh ${formatFreshRemaining(frisbeeRem)} | ${getEffectiveSpeedMultiplier(now).toFixed(2)}x`;
      } else if (atSpeedCap) {
        frisbeeBoostEl.textContent = `MAX | ${MAX_SPEED_MULTIPLIER.toFixed(2)}x`;
      } else {
        const currentSpeed = Number(state.speedMultiplier) || BASE_SPEED_MULTIPLIER;
        const bonusRatio = Math.max(0, (currentSpeed - BASE_SPEED_MULTIPLIER) / BASE_SPEED_MULTIPLIER);
        const totalRatio = currentSpeed / BASE_SPEED_MULTIPLIER;
        frisbeeBoostEl.textContent = formatToyBoostBadge(bonusRatio, totalRatio);
      }
    }

    const descToyBones = document.getElementById('descToyBones');
    if (descToyBones) {
      descToyBones.textContent = atDigPowerCap
        ? `Maxed (${MAX_DIG_POWER})! Grab a Fresh Ball for +${FRESH_BALL_POWER_BONUS} Dig Power (${MAX_DIG_POWER + FRESH_BALL_POWER_BONUS} total) for 30m, +${FRESH_TOY_HAPPINESS_GAIN} Mood & +${FRESH_TOY_COZY_FLOOR_BONUS}% Cozy Floor. Counts toward offline digs too.`
        : `+${TENNIS_BALL_FLAT_GAIN} Dig Power per buy, up to max ${MAX_DIG_POWER} (price caps at ${TOY_CONFIG.toyBones.priceCap.toLocaleString()} Bones). Unlocks Fresh Ball boosts at max!`;
    }
    const descToyIdle = document.getElementById('descToyIdle');
    if (descToyIdle) {
      descToyIdle.textContent = atDuckCap
        ? `Maxed (+20%)! Grab a Fresh Duck for +10% Offline Yield (lifts cap to 85%) & +25% Offline Treasure odds for 12h, +${FRESH_TOY_HAPPINESS_GAIN} Mood & +${FRESH_TOY_COZY_FLOOR_BONUS}% Cozy Floor.`
        : `Boosts base offline bone yield by +1% per buy, from 10% up to 30% (+20% max from toy; price caps at ${TOY_CONFIG.toyIdle.priceCap.toLocaleString()} Bones). Dog abilities lift total offline yield up to 75% (85% with Fresh Duck). Unlocks Fresh Duck boosts at max!`;
    }
    const descToySpeed = document.getElementById('descToySpeed');
    if (descToySpeed) {
      descToySpeed.textContent = atSpeedCap
        ? `Maxed (${MAX_SPEED_MULTIPLIER.toFixed(2)}x)! Grab a Fresh Frisbee for +${FRESH_FRISBEE_SPEED_BONUS.toFixed(2)}x Pack Dig Multiplier (${(MAX_SPEED_MULTIPLIER + FRESH_FRISBEE_SPEED_BONUS).toFixed(2)}x total) for 30m, +${FRESH_TOY_HAPPINESS_GAIN} Mood & +${FRESH_TOY_COZY_FLOOR_BONUS}% Cozy Floor. Counts toward offline digs too.`
        : `Boosts the pack's dig multiplier by +3% per buy, up to ${MAX_SPEED_MULTIPLIER.toFixed(2)}x (price caps at ${TOY_CONFIG.toySpeed.priceCap.toLocaleString()} Bones). Unlocks Fresh Frisbee boosts at max!`;
    }

    const freshBaseBpm = (atDigPowerCap || atDuckCap || atSpeedCap) ? getUntreatedPackBonesPerMin() : 0;
    const freshBallCost = atDigPowerCap ? getFreshToyCost('ball', freshBaseBpm) : FRESH_TOY_PRICING.ball.minCost;
    const freshDuckCost = atDuckCap ? getFreshToyCost('duck', freshBaseBpm) : FRESH_TOY_PRICING.duck.minCost;
    const freshFrisbeeCost = atSpeedCap ? getFreshToyCost('frisbee', freshBaseBpm) : FRESH_TOY_PRICING.frisbee.minCost;

    const nameToyBones = document.getElementById('nameToyBones');
    const costToyBonesEl = document.getElementById('costToyBones');
    const btnToyBones = document.getElementById('btnToyBones') as HTMLButtonElement | null;
    if (nameToyBones) {
      nameToyBones.textContent = ballFresh ? 'Fresh Active' : (atDigPowerCap ? 'Fresh Ball' : 'Get Toy');
    }
    if (costToyBonesEl) {
      setHtmlIfChanged(
        costToyBonesEl,
        ballFresh
          ? `${formatFreshRemaining(ballRem)} left`
          : atDigPowerCap
            ? boneInlineHtml(freshBallCost.toLocaleString())
            : boneInlineHtml(state.costs.toyBones.toLocaleString())
      );
    }
    if (btnToyBones) {
      btnToyBones.classList.toggle('is-fresh-ready', atDigPowerCap && !ballFresh);
      btnToyBones.classList.toggle('is-fresh-active', ballFresh);
      btnToyBones.disabled = ballFresh
        ? true
        : atDigPowerCap
          ? state.bones < freshBallCost
          : state.bones < state.costs.toyBones;
    }

    const nameToyIdle = document.getElementById('nameToyIdle');
    const costToyIdleEl = document.getElementById('costToyIdle');
    const btnToyIdle = document.getElementById('btnToyIdle') as HTMLButtonElement | null;
    if (nameToyIdle) {
      nameToyIdle.textContent = duckFresh ? 'Fresh Active' : (atDuckCap ? 'Fresh Duck' : 'Get Toy');
    }
    if (costToyIdleEl) {
      setHtmlIfChanged(
        costToyIdleEl,
        duckFresh
          ? `${formatFreshRemaining(duckRem)} left`
          : atDuckCap
            ? boneInlineHtml(freshDuckCost.toLocaleString())
            : boneInlineHtml(state.costs.toyIdle.toLocaleString())
      );
    }
    if (btnToyIdle) {
      btnToyIdle.classList.toggle('is-fresh-ready', atDuckCap && !duckFresh);
      btnToyIdle.classList.toggle('is-fresh-active', duckFresh);
      btnToyIdle.disabled = duckFresh
        ? true
        : atDuckCap
          ? state.bones < freshDuckCost
          : state.bones < state.costs.toyIdle;
    }

    const nameToySpeed = document.getElementById('nameToySpeed');
    const costToySpeedEl = document.getElementById('costToySpeed');
    const btnToySpeed = document.getElementById('btnToySpeed') as HTMLButtonElement | null;
    if (nameToySpeed) {
      nameToySpeed.textContent = frisbeeFresh ? 'Fresh Active' : (atSpeedCap ? 'Fresh Frisbee' : 'Get Toy');
    }
    if (costToySpeedEl) {
      setHtmlIfChanged(
        costToySpeedEl,
        frisbeeFresh
          ? `${formatFreshRemaining(frisbeeRem)} left`
          : atSpeedCap
            ? boneInlineHtml(freshFrisbeeCost.toLocaleString())
            : boneInlineHtml(state.costs.toySpeed.toLocaleString())
      );
    }
    if (btnToySpeed) {
      btnToySpeed.classList.toggle('is-fresh-ready', atSpeedCap && !frisbeeFresh);
      btnToySpeed.classList.toggle('is-fresh-active', frisbeeFresh);
      btnToySpeed.disabled = frisbeeFresh
        ? true
        : atSpeedCap
          ? state.bones < freshFrisbeeCost
          : state.bones < state.costs.toySpeed;
    }
  }

  function bindUI(): void {
    document.getElementById('btnWhistle')?.addEventListener('click', () => {
      if (getWhistleCooldownMs() > 0) return;
      dismissOnboardingHint();
      const gridSize = getGridSize();
      const center = gridToScreen(gridSize / 2, gridSize / 2);
      gatherPackAt(gridSize / 2, gridSize / 2, center.x, center.y);
    });

    document.querySelectorAll<HTMLButtonElement>('#dogsTierFilters .dogs-tier-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        initAudio();
        const rawTier = btn.dataset.dogTier || 'all';
        const tier: 'all' | BreedTier =
          rawTier === 'small' || rawTier === 'working' || rawTier === 'athletic' || rawTier === 'giant'
            ? rawTier
            : 'all';
        applyDogTierFilter(tier, true);
      });
    });

    renderDogsShop(false);

    document.getElementById('btnTreatFree')?.addEventListener('click', () => {
      initAudio();
      const state = getState();
      const dogs = getDogs();
      const particles = getParticles();
      const now = Date.now();
      if (getFreeTreatCooldownMs(now) > 0) return;
      const prevMood = Math.round(getPackHappinessInfo().value);
      const moodCap = getPackHappinessCap();
      state.lastFreeTreatAt = now;
      state.lastTreatAt = now;
      addPackHappiness(FREE_TREAT_HAPPINESS_GAIN);
      const nextMood = Math.round(getPackHappinessInfo().value);
      const gainedMood = Math.max(0, nextMood - prevMood);
      state.totalTreatsCount = (Number(state.totalTreatsCount) || 0) + 1;
      recordTreatServedMetrics('free', dogs.length);
      recordDailyProgress('treats', 1);
      recordWeeklyParkCare('treat', now);
      dropTreatForActivePack('free');
      sfx.treat();
      notifyOnboarding('give_treat');
      const s = getScale();
      dogs.forEach(d => {
        d.petBounce = Math.max(d.petBounce, 0.35);
        const p = gridToScreen(d.gx, d.gy);
        for (let i = 0; i < 3; i++) {
          particles.push({
            x: p.x + (Math.random() - 0.5) * 18 * s,
            y: p.y - (20 + d.slideElevation) * s,
            vx: (Math.random() - 0.5) * 28,
            vy: -40 - Math.random() * 20,
            life: 0.75,
            maxLife: 0.75,
            color: '#ff9ff3',
            size: 5,
            isHeart: true
          });
        }
      });
      const hitCap = gainedMood > 0 && gainedMood < FREE_TREAT_HAPPINESS_GAIN && nextMood >= Math.round(moodCap);
      const moodPrefix = gainedMood > 0
        ? (hitCap ? `+${gainedMood} Mood (Max!)` : `+${gainedMood} Mood!`)
        : 'Happy Pack!';
      const moodText = `${moodPrefix} • +10% Bones (10m)`;
      const vp = getViewport();
      addFloatingText(vp.w / 2, Math.max(110, vp.h * 0.24), moodText, '#ff9ff3', 'center', 'heart');
      updateUI();
      saveGame();
    });

    document.getElementById('btnToyBones')?.addEventListener('click', () => {
      initAudio();
      const state = getState();
      const now = Date.now();
      if (state.digPower >= MAX_DIG_POWER) {
        if (isFreshBallActive(now)) return;
        const freshCost = getFreshToyCost('ball');
        if (state.bones >= freshCost) {
          spendRegularBones(freshCost);
          state.freshBallUntil = now + FRESH_BALL_DURATION_MS;
          state.hasTennisBall = true;
          state.totalFreshToyBoosts = (Number(state.totalFreshToyBoosts) || 0) + 1;
          addPackHappiness(FRESH_TOY_HAPPINESS_GAIN);
          sfx.upgrade();
          updateUI();
          saveGame();
          notifyOnboarding('buy_toy');
        }
        return;
      }
      const econ = TOY_CONFIG.toyBones;
      if (state.bones >= state.costs.toyBones) {
        spendRegularBones(state.costs.toyBones);
        state.digPower = Math.min(MAX_DIG_POWER, Math.round((state.digPower + TENNIS_BALL_FLAT_GAIN) * 10) / 10);
        state.costs.toyBones = computeNextCappedCost(state.costs.toyBones, econ.costMult, econ.priceCap);
        state.hasTennisBall = true;
        addPackHappiness(4);
        sfx.upgrade();
        updateUI();
        saveGame();
        notifyOnboarding('buy_toy');
      }
    });

    document.getElementById('btnToyIdle')?.addEventListener('click', () => {
      initAudio();
      const state = getState();
      const now = Date.now();
      if (state.idleMultiplier >= MAX_IDLE_MULTIPLIER) {
        if (isFreshDuckActive(now)) return;
        const freshCost = getFreshToyCost('duck');
        if (state.bones >= freshCost) {
          spendRegularBones(freshCost);
          state.freshDuckUntil = now + FRESH_DUCK_DURATION_MS;
          state.hasDuck = true;
          state.totalFreshToyBoosts = (Number(state.totalFreshToyBoosts) || 0) + 1;
          addPackHappiness(FRESH_TOY_HAPPINESS_GAIN);
          sfx.upgrade();
          updateUI();
          saveGame();
          notifyOnboarding('buy_toy');
        }
        return;
      }
      const econ = TOY_CONFIG.toyIdle;
      if (state.bones >= state.costs.toyIdle && state.idleMultiplier < MAX_IDLE_MULTIPLIER) {
        spendRegularBones(state.costs.toyIdle);
        state.idleMultiplier = Math.min(MAX_IDLE_MULTIPLIER, Math.round((state.idleMultiplier + DUCK_IDLE_STEP) * 1000) / 1000);
        state.costs.toyIdle = computeNextCappedCost(state.costs.toyIdle, econ.costMult, econ.priceCap);
        state.hasDuck = true;
        addPackHappiness(4);
        sfx.upgrade();
        updateUI();
        saveGame();
        notifyOnboarding('buy_toy');
      }
    });

    document.getElementById('btnToySpeed')?.addEventListener('click', () => {
      initAudio();
      const state = getState();
      const now = Date.now();
      if (state.speedMultiplier >= MAX_SPEED_MULTIPLIER) {
        if (isFreshFrisbeeActive(now)) return;
        const freshCost = getFreshToyCost('frisbee');
        if (state.bones >= freshCost) {
          spendRegularBones(freshCost);
          state.freshFrisbeeUntil = now + FRESH_FRISBEE_DURATION_MS;
          state.hasFrisbee = true;
          state.totalFreshToyBoosts = (Number(state.totalFreshToyBoosts) || 0) + 1;
          addPackHappiness(FRESH_TOY_HAPPINESS_GAIN);
          sfx.upgrade();
          updateUI();
          saveGame();
          notifyOnboarding('buy_toy');
        }
        return;
      }
      const econ = TOY_CONFIG.toySpeed;
      if (state.bones >= state.costs.toySpeed) {
        spendRegularBones(state.costs.toySpeed);
        state.speedMultiplier = Math.min(MAX_SPEED_MULTIPLIER, Math.round(state.speedMultiplier * FRISBEE_SPEED_STEP * 1000) / 1000);
        state.costs.toySpeed = computeNextCappedCost(state.costs.toySpeed, econ.costMult, econ.priceCap);
        state.hasFrisbee = true;
        addPackHappiness(4);
        sfx.upgrade();
        updateUI();
        saveGame();
        notifyOnboarding('buy_toy');
      }
    });

    document.getElementById('btnTreatXp')?.addEventListener('click', () => {
      initAudio();
      buyTimedTreat('xp', 'treatXp');
    });

    document.getElementById('btnTreatKong')?.addEventListener('click', () => {
      initAudio();
      buyTimedTreat('kong', 'treatKong');
    });

    document.getElementById('btnTreatCup')?.addEventListener('click', () => {
      initAudio();
      buyTimedTreat('cup', 'treatCup');
    });

    document.getElementById('btnTreatFeast')?.addEventListener('click', () => {
      initAudio();
      buyTimedTreat('feast', 'treatFeast');
    });

    document.getElementById('btnTreatBacon')?.addEventListener('click', () => {
      initAudio();
      buyTimedTreat('bacon', 'treatBacon');
    });
  }

  return {
    rebuildCanvasDogsFromRoster,
    getWhistleCooldownMs,
    refreshWhistleButton,
    gatherPackAt,
    dropTreatForActivePack,
    updateWorldTreats,
    recruitDog,
    applyDogTierFilter,
    getAdoptShopRateContext,
    estimateAdoptBreedLiveRates,
    formatAdoptOutputHtml,
    formatOwnedPupOutputHtml,
    renderDogsShop,
    buyTimedTreat,
    formatTimedTreatCostHtml,
    refreshTreatButtonStates,
    refreshTreatButtonTimers,
    refreshToyBoostBadges,
    bindUI
  };
}

export type DogController = ReturnType<typeof createDogController>;
