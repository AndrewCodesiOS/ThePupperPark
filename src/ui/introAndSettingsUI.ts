/**
 * Intro / Starter Pup wizard, Park Naming, Accessibility Text Scale,
 * Audio/NameTag settings toggles, Help Guide modal, and Reset confirmation
 * modal controller for PupperPark.
 */

import { normalizeSfxVolume, type PupperParkAudioEngine, type PupperParkSfx } from '../audioEngine';
import { BREED_BY_KEY, BREED_LIST, type BreedTier } from '../breeds';
import { getDogPortraitDataUrl } from '../shopArt';
import { sanitizeDisplayName } from '../saveSanitizer';
import type { GameState, RosterEntry } from '../state/gameState';
import type { OnboardingUIController } from './onboardingUI';

export interface StarterChoiceOption {
  breed: string;
  tier: BreedTier;
  name: string;
  isShiny: boolean;
  shinyColor: string | null;
}

export interface IntroAndSettingsUIDeps {
  getState: () => GameState;
  getMasterMuted: () => boolean;
  setMasterMuted: (muted: boolean) => void;
  audioEngine: PupperParkAudioEngine;
  sfx: PupperParkSfx;
  initAudio: () => void;
  bindReliableCloseButton: (btn: HTMLElement | null, onClose: () => void) => void;
  buildShuffledNamePool: (excludeLower?: Set<string>) => string[];
  rollStarterShiny: () => { isShiny: boolean; shinyColor: string | null };
  createRosterEntry: (
    breed: string,
    isShiny?: boolean,
    shinyColor?: string | null,
    customName?: string | null
  ) => RosterEntry;
  syncBreedCountsFromRoster: () => void;
  rebuildCanvasDogsFromRoster: () => void;
  updateUI: () => void;
  renderRosterTab: () => void;
  refreshGoalBadges: () => void;
  saveGame: () => void;
  saveGameAt: (ts: number) => void;
  resetPhantomScroll: () => void;
  scheduleResize: () => void;
  resize: (force?: boolean) => void;
  showParkArrivalBanner: (force?: boolean) => void;
  scheduleParkArrivalBanner: (delayMs?: number) => void;
  flushPendingArrivalBanner: (delayMs?: number) => void;
  markPendingArrivalBanner: () => void;
  syncOnboardingUI: (checkDiscovery?: boolean) => void;
  getOnboardingUI: () => OnboardingUIController | null;
}

export function normalizeTextScale(raw: unknown): 1 | 1.15 | 1.3 {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (num >= 1.25) return 1.3;
  if (num >= 1.1) return 1.15;
  return 1;
}

export function sanitizeParkName(raw: string): string {
  return sanitizeDisplayName(raw, 'PupperPark', 24);
}

export function createIntroAndSettingsUI(deps: IntroAndSettingsUIDeps) {
  const {
    getState,
    getMasterMuted,
    setMasterMuted,
    audioEngine,
    sfx,
    initAudio,
    bindReliableCloseButton,
    buildShuffledNamePool,
    rollStarterShiny,
    createRosterEntry,
    syncBreedCountsFromRoster,
    rebuildCanvasDogsFromRoster,
    updateUI,
    renderRosterTab,
    refreshGoalBadges,
    saveGame,
    saveGameAt,
    resetPhantomScroll,
    scheduleResize,
    resize,
    showParkArrivalBanner,
    scheduleParkArrivalBanner,
    flushPendingArrivalBanner,
    markPendingArrivalBanner,
    syncOnboardingUI,
    getOnboardingUI
  } = deps;

  function syncAudioContextState(): void {
    audioEngine.syncState();
  }

  document.getElementById('btnQuickMute')?.addEventListener('click', () => {
    const nextMuted = !getMasterMuted();
    setMasterMuted(nextMuted);
    syncAudioContextState();
    if (!nextMuted && getState().soundEnabled) {
      sfx.uiClick();
    }
    updateUI();
  });

  function syncSfxVolumeUI(): void {
    const st = getState();
    const vol = normalizeSfxVolume(st.sfxVolume);
    const pct = Math.round(vol * 100);
    const slider = document.getElementById('sfxVolumeSlider') as HTMLInputElement | null;
    const valEl = document.getElementById('sfxVolumeValue');
    const rowEl = document.getElementById('sfxVolumeRow');
    if (slider) {
      if (slider.value !== String(pct)) slider.value = String(pct);
      slider.style.setProperty('--slider-pct', `${pct}%`);
    }
    if (valEl) valEl.textContent = `${pct}%`;
    if (rowEl) rowEl.classList.toggle('is-muted', !st.soundEnabled || pct <= 0);
  }

  syncSfxVolumeUI();

  document.getElementById('btnToggleSound')?.addEventListener('click', () => {
    const st = getState();
    const currentlyAudible = st.soundEnabled && normalizeSfxVolume(st.sfxVolume) > 0;
    st.soundEnabled = !currentlyAudible;
    if (st.soundEnabled) {
      if (normalizeSfxVolume(st.sfxVolume) <= 0) {
        st.sfxVolume = 0.75;
      }
      setMasterMuted(false);
      syncAudioContextState();
      sfx.uiClick();
    } else {
      syncAudioContextState();
    }
    syncSfxVolumeUI();
    updateUI();
    saveGame();
  });

  const sfxVolumeSlider = document.getElementById('sfxVolumeSlider') as HTMLInputElement | null;
  sfxVolumeSlider?.addEventListener('input', () => {
    const st = getState();
    const pct = Math.max(0, Math.min(100, Math.round(Number(sfxVolumeSlider.value) || 0)));
    st.sfxVolume = normalizeSfxVolume(pct / 100);
    if (pct > 0 && !st.soundEnabled) {
      st.soundEnabled = true;
    }
    if (pct > 0) {
      setMasterMuted(false);
    }
    syncAudioContextState();
    syncSfxVolumeUI();
    const soundLabel = document.getElementById('soundSettingLabel');
    if (soundLabel) soundLabel.textContent = st.soundEnabled && pct > 0 ? 'ON' : 'OFF';
  });

  sfxVolumeSlider?.addEventListener('change', () => {
    const st = getState();
    if (st.soundEnabled && normalizeSfxVolume(st.sfxVolume) > 0) {
      initAudio();
      sfx.uiClick();
    }
    updateUI();
    saveGame();
  });

  function syncAmbientVolumeUI(): void {
    const st = getState();
    const vol = normalizeSfxVolume(st.ambientVolume);
    const pct = Math.round(vol * 100);
    const slider = document.getElementById('ambientVolumeSlider') as HTMLInputElement | null;
    const valEl = document.getElementById('ambientVolumeValue');
    const rowEl = document.getElementById('ambientVolumeRow');
    if (slider) {
      if (slider.value !== String(pct)) slider.value = String(pct);
      slider.style.setProperty('--slider-pct', `${pct}%`);
    }
    if (valEl) valEl.textContent = `${pct}%`;
    if (rowEl) rowEl.classList.toggle('is-muted', !st.ambientEnabled || pct <= 0);
  }

  syncAmbientVolumeUI();

  document.getElementById('btnToggleAmbient')?.addEventListener('click', () => {
    const st = getState();
    const currentlyAudible = st.ambientEnabled && normalizeSfxVolume(st.ambientVolume) > 0;
    st.ambientEnabled = !currentlyAudible;
    if (st.ambientEnabled) {
      if (normalizeSfxVolume(st.ambientVolume) <= 0) {
        st.ambientVolume = 0.75;
      }
      setMasterMuted(false);
      syncAudioContextState();
      setTimeout(() => audioEngine.playAmbientPreview(), 60);
    } else {
      syncAudioContextState();
      sfx.uiClick();
    }
    syncAmbientVolumeUI();
    updateUI();
    saveGame();
  });

  const ambientVolumeSlider = document.getElementById('ambientVolumeSlider') as HTMLInputElement | null;
  ambientVolumeSlider?.addEventListener('input', () => {
    const st = getState();
    const pct = Math.max(0, Math.min(100, Math.round(Number(ambientVolumeSlider.value) || 0)));
    st.ambientVolume = normalizeSfxVolume(pct / 100);
    if (pct > 0 && !st.ambientEnabled) {
      st.ambientEnabled = true;
    }
    if (pct > 0) {
      setMasterMuted(false);
    }
    syncAudioContextState();
    syncAmbientVolumeUI();
    const ambientLabel = document.getElementById('ambientSettingLabel');
    if (ambientLabel) ambientLabel.textContent = st.ambientEnabled && pct > 0 ? 'ON' : 'OFF';
  });

  ambientVolumeSlider?.addEventListener('change', () => {
    const st = getState();
    if (st.ambientEnabled && normalizeSfxVolume(st.ambientVolume) > 0) {
      initAudio();
      setTimeout(() => audioEngine.playAmbientPreview(), 40);
    }
    updateUI();
    saveGame();
  });

  document.getElementById('btnToggleNameTags')?.addEventListener('click', () => {
    initAudio();
    const st = getState();
    st.showNameTags = !st.showNameTags;
    sfx.uiClick();
    updateUI();
    saveGame();
  });

  document.getElementById('btnToggleInvertRotation')?.addEventListener('click', () => {
    initAudio();
    const st = getState();
    st.invertParkRotation = !st.invertParkRotation;
    sfx.uiClick();
    updateUI();
    saveGame();
  });

  function syncTextScaleButtons(scale: 1 | 1.15 | 1.3): void {
    document.querySelectorAll<HTMLButtonElement>('.text-scale-btn[data-text-scale]').forEach(btn => {
      const btnScale = normalizeTextScale(btn.dataset.textScale);
      const isActive = btnScale === scale;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function applyTextScale(raw: unknown): 1 | 1.15 | 1.3 {
    const scale = normalizeTextScale(raw);
    document.documentElement.style.setProperty('--text-scale', String(scale));
    try {
      localStorage.setItem('pupperpark_text_scale', String(scale));
    } catch {
      // ignore storage quota / private mode failures
    }
    syncTextScaleButtons(scale);
    return scale;
  }

  // Restore saved accessibility text scale immediately on boot before save hydration finishes
  try {
    const storedScale = localStorage.getItem('pupperpark_text_scale');
    if (storedScale !== null) {
      getState().textScale = applyTextScale(storedScale);
    } else {
      applyTextScale(getState().textScale);
    }
  } catch {
    applyTextScale(getState().textScale);
  }

  document.querySelectorAll<HTMLButtonElement>('.text-scale-btn[data-text-scale]').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      getState().textScale = applyTextScale(btn.dataset.textScale);
      sfx.uiClick();
      updateUI();
      saveGame();
    });
  });

  const introModal = document.getElementById('introModal');
  const helpModal = document.getElementById('helpModal');
  const introStepName = document.getElementById('introStepName');
  const introStepWelcome = document.getElementById('introStepWelcome');
  const introStepStarter = document.getElementById('introStepStarter');
  const introWelcomeHeading = document.getElementById('introWelcomeHeading');
  const introParkNameInput = document.getElementById('introParkNameInput') as HTMLInputElement | null;
  const introStarterSubtitle = document.getElementById('introStarterSubtitle');
  const introStarterGrid = document.getElementById('introStarterGrid');
  const btnIntroNameNext = document.getElementById('btnIntroNameNext') as HTMLButtonElement | null;
  const btnIntroWelcomeBack = document.getElementById('btnIntroWelcomeBack') as HTMLButtonElement | null;
  const btnIntroNextStep = document.getElementById('btnIntroNextStep') as HTMLButtonElement | null;
  const btnIntroBackStep = document.getElementById('btnIntroBackStep') as HTMLButtonElement | null;
  const btnConfirmStarter = document.getElementById('btnConfirmStarter') as HTMLButtonElement | null;
  const settingsParkNameInput = document.getElementById('settingsParkNameInput') as HTMLInputElement | null;
  const resetConfirmModal = document.getElementById('resetConfirmModal');

  let pendingStarterChoices: StarterChoiceOption[] = [];
  let selectedStarterIdx: number | null = null;
  let currentIntroStep: 1 | 2 | 3 = 1;

  function getActiveParkName(): string {
    return sanitizeParkName(getState().parkName);
  }

  function rollStarterChoices(): StarterChoiceOption[] {
    const eligibleBreeds = BREED_LIST.filter(b => b.tier === 'small' || b.tier === 'working');
    const shuffled = [...eligibleBreeds];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    const pickedBreeds = shuffled.slice(0, 3);
    const nameBag = buildShuffledNamePool(new Set(['biscuit']));
    return pickedBreeds.map(breed => {
      const shinyRoll = rollStarterShiny();
      const pupName = breed.key === 'aussie'
        ? 'Biscuit'
        : (nameBag.pop() || breed.shortLabel || 'Scout');
      return {
        breed: breed.key,
        tier: breed.tier,
        name: pupName,
        isShiny: shinyRoll.isShiny,
        shinyColor: shinyRoll.shinyColor
      };
    });
  }

  function updateStarterConfirmButton(): void {
    if (!btnConfirmStarter) return;
    if (selectedStarterIdx === null || !pendingStarterChoices[selectedStarterIdx]) {
      btnConfirmStarter.disabled = true;
      btnConfirmStarter.textContent = 'Select a Pup to Begin';
      return;
    }
    const choice = pendingStarterChoices[selectedStarterIdx];
    btnConfirmStarter.disabled = false;
    btnConfirmStarter.textContent = `Start with ${choice.name} →`;
  }

  function syncStarterSelectionUI(): void {
    if (!introStarterGrid) return;
    const cards = introStarterGrid.querySelectorAll<HTMLButtonElement>('.intro-starter-card');
    cards.forEach((card, idx) => {
      const isSelected = selectedStarterIdx === idx;
      card.classList.toggle('is-selected', isSelected);
      card.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    });
    updateStarterConfirmButton();
  }

  function renderStarterChoices(): void {
    if (!introStarterGrid) return;
    const parkLabel = sanitizeParkName(introParkNameInput?.value || getState().parkName);
    if (introStarterSubtitle) {
      introStarterSubtitle.textContent =
        `Three pups from the Companions & Field categories trotted up to ${parkLabel}! Pick your first companion to begin.`;
    }
    introStarterGrid.replaceChildren();
    pendingStarterChoices.forEach((choice, idx) => {
      const breedDef = BREED_BY_KEY[choice.breed];
      if (!breedDef) return;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'intro-starter-card';
      if (choice.isShiny) card.classList.add('is-shiny');
      if (selectedStarterIdx === idx) card.classList.add('is-selected');
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', selectedStarterIdx === idx ? 'true' : 'false');

      const portraitWrap = document.createElement('div');
      portraitWrap.className = `intro-starter-portrait tier-${choice.tier}`;
      const img = document.createElement('img');
      img.src = getDogPortraitDataUrl(choice.breed, choice.tier, choice.isShiny, choice.shinyColor);
      img.alt = choice.isShiny ? `Shiny ${breedDef.name}` : breedDef.name;
      portraitWrap.appendChild(img);

      const meta = document.createElement('div');
      meta.className = 'intro-starter-meta';

      const nameEl = document.createElement('div');
      nameEl.className = 'intro-starter-name';
      nameEl.textContent = choice.name;

      const breedEl = document.createElement('div');
      breedEl.className = 'intro-starter-breed';
      breedEl.textContent = breedDef.name;

      const badgesEl = document.createElement('div');
      badgesEl.className = 'intro-starter-badges';

      const tierEl = document.createElement('span');
      tierEl.className = `intro-starter-tier tier-${choice.tier}`;
      tierEl.textContent = choice.tier === 'small' ? 'Companions' : 'Field';
      badgesEl.appendChild(tierEl);

      if (choice.isShiny) {
        const shinyTag = document.createElement('span');
        shinyTag.className = 'intro-shiny-badge';
        shinyTag.textContent = '★ SHINY';
        badgesEl.appendChild(shinyTag);
      }

      const roleEl = document.createElement('p');
      roleEl.className = 'intro-starter-role';
      roleEl.textContent = breedDef.role;

      meta.append(nameEl, breedEl, badgesEl, roleEl);
      card.append(portraitWrap, meta);

      card.addEventListener('click', () => {
        initAudio();
        sfx.uiClick();
        selectedStarterIdx = idx;
        syncStarterSelectionUI();
      });

      introStarterGrid.appendChild(card);
    });
    updateStarterConfirmButton();
  }

  function showIntroStep(step: 1 | 2 | 3): void {
    if (step !== 1 && introParkNameInput && document.activeElement === introParkNameInput) {
      introParkNameInput.blur();
    }
    if (step !== 1) {
      window.scrollTo(0, 0);
    }
    currentIntroStep = step;
    if (introStepName) introStepName.style.display = step === 1 ? 'flex' : 'none';
    if (introStepWelcome) introStepWelcome.style.display = step === 2 ? 'flex' : 'none';
    if (introStepStarter) introStepStarter.style.display = step === 3 ? 'flex' : 'none';
    if (step === 2 && introWelcomeHeading) {
      const parkLabel = sanitizeParkName(introParkNameInput?.value || getState().parkName);
      introWelcomeHeading.textContent = `Welcome to ${parkLabel}!`;
    }
    if (step === 3) {
      if (pendingStarterChoices.length !== 3) {
        pendingStarterChoices = rollStarterChoices();
      }
      renderStarterChoices();
    }
  }

  function openHelpModal(): void {
    initAudio();
    getOnboardingUI()?.renderLessonsModal();
    if (helpModal) helpModal.style.display = 'flex';
    syncOnboardingUI();
  }

  function closeHelpModal(): void {
    if (helpModal) helpModal.style.display = 'none';
    flushPendingArrivalBanner(240);
    syncOnboardingUI();
  }

  function openIntroModal(): void {
    const st = getState();
    if (helpModal) helpModal.style.display = 'none';
    pendingStarterChoices = rollStarterChoices();
    selectedStarterIdx = null;
    if (introParkNameInput) {
      introParkNameInput.value = st.parkName && st.parkName !== 'PupperPark' ? st.parkName : '';
    }
    showIntroStep(1);
    if (introModal) introModal.style.display = 'flex';
    syncOnboardingUI();
  }

  function commitIntroSelectionAndOpenGuide(openGuideAfter = false): void {
    if (!introModal || introModal.style.display === 'none') return;
    if (introParkNameInput && document.activeElement === introParkNameInput) {
      introParkNameInput.blur();
    }
    window.scrollTo(0, 0);
    const st = getState();
    const chosenParkName = sanitizeParkName(introParkNameInput?.value || st.parkName);
    st.parkName = chosenParkName;
    if (chosenParkName.toLowerCase() !== 'pupperpark') {
      st.everNamedPark = true;
    }

    if (st.roster.length === 0) {
      if (pendingStarterChoices.length === 0) {
        pendingStarterChoices = rollStarterChoices();
      }
      const chosen =
        selectedStarterIdx !== null && pendingStarterChoices[selectedStarterIdx]
          ? pendingStarterChoices[selectedStarterIdx]
          : pendingStarterChoices[0];
      const starterEntry = createRosterEntry(chosen.breed, chosen.isShiny, chosen.shinyColor, chosen.name);
      st.roster = [starterEntry];
      st.starterBreed = chosen.breed;
      st.starterWasShiny = Boolean(chosen.isShiny);
      st.uniqueBreedsOwned = [chosen.breed];
      st.everRecruitedFieldBreed = false;
      st.everRecruitedShiny = false;
      st.totalShiniesFound = chosen.isShiny ? 1 : 0;
      st.namePool = buildShuffledNamePool(new Set([chosen.name.trim().toLowerCase(), 'biscuit']));
      st.nextNameIndex = 1;
      syncBreedCountsFromRoster();
      rebuildCanvasDogsFromRoster();
      if (chosen.isShiny) {
        sfx.shiny();
      } else {
        sfx.collect();
      }
    }

    st.hasSeenIntro = true;
    introModal.style.display = 'none';
    pendingStarterChoices = [];
    selectedStarterIdx = null;
    updateUI();
    renderRosterTab();
    refreshGoalBadges();
    saveGameAt(Date.now());
    if (openGuideAfter) {
      markPendingArrivalBanner();
      openHelpModal();
    } else {
      scheduleParkArrivalBanner(360);
    }
    syncOnboardingUI(true);
  }

  btnIntroNameNext?.addEventListener('click', () => {
    initAudio();
    sfx.uiClick();
    showIntroStep(2);
  });

  introParkNameInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      initAudio();
      sfx.uiClick();
      showIntroStep(2);
    }
  });

  introParkNameInput?.addEventListener('blur', () => {
    window.scrollTo(0, 0);
  });

  btnIntroWelcomeBack?.addEventListener('click', () => {
    initAudio();
    sfx.uiClick();
    showIntroStep(1);
  });

  btnIntroNextStep?.addEventListener('click', () => {
    initAudio();
    sfx.uiClick();
    showIntroStep(3);
  });

  btnIntroBackStep?.addEventListener('click', () => {
    initAudio();
    sfx.uiClick();
    showIntroStep(2);
  });

  btnConfirmStarter?.addEventListener('click', () => {
    if (selectedStarterIdx === null) return;
    initAudio();
    commitIntroSelectionAndOpenGuide(false);
  });

  let isEditingSettingsParkName = false;
  let lastSavedSettingsParkNameAt = 0;

  const recoverViewportAfterParkNameInput = (): void => {
    resetPhantomScroll();
    scheduleResize();
    window.setTimeout(() => {
      resetPhantomScroll();
      resize(true);
    }, 80);
    window.setTimeout(() => {
      resetPhantomScroll();
      resize(true);
    }, 260);
  };

  const saveSettingsParkName = (options?: { announce?: boolean; blurInput?: boolean }): void => {
    if (!settingsParkNameInput) return;
    const st = getState();
    const now = Date.now();
    const nextName = sanitizeParkName(settingsParkNameInput.value);
    const prevName = getActiveParkName();
    const changed = nextName !== prevName;
    const shouldAnnounce = options?.announce !== false;
    const shouldBlur = options?.blurInput !== false;

    isEditingSettingsParkName = false;
    st.parkName = nextName;
    if (st.parkName.toLowerCase() !== 'pupperpark') {
      st.everNamedPark = true;
    }
    settingsParkNameInput.value = st.parkName;
    if (shouldBlur && document.activeElement === settingsParkNameInput) {
      settingsParkNameInput.blur();
    }
    recoverViewportAfterParkNameInput();

    if (changed || (shouldAnnounce && now - lastSavedSettingsParkNameAt > 350)) {
      lastSavedSettingsParkNameAt = now;
      initAudio();
      sfx.uiClick();
      updateUI();
      refreshGoalBadges();
      saveGame();
      if (shouldAnnounce) {
        showParkArrivalBanner(true);
      }
    }
  };

  const btnSaveParkName = document.getElementById('btnSaveParkName');
  btnSaveParkName?.addEventListener('pointerdown', (e: PointerEvent) => {
    if (document.activeElement === settingsParkNameInput) {
      e.preventDefault();
    }
  });
  btnSaveParkName?.addEventListener('click', () => {
    saveSettingsParkName({ announce: true, blurInput: true });
  });
  settingsParkNameInput?.addEventListener('focus', () => {
    isEditingSettingsParkName = true;
    window.setTimeout(() => {
      settingsParkNameInput.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 120);
  });
  settingsParkNameInput?.addEventListener('input', () => {
    isEditingSettingsParkName = true;
  });
  settingsParkNameInput?.addEventListener('change', () => {
    saveSettingsParkName({ announce: true, blurInput: false });
  });
  settingsParkNameInput?.addEventListener('blur', () => {
    const draft = sanitizeParkName(settingsParkNameInput.value);
    const current = getActiveParkName();
    if (draft !== current) {
      saveSettingsParkName({ announce: true, blurInput: false });
    } else {
      isEditingSettingsParkName = false;
      settingsParkNameInput.value = current;
      recoverViewportAfterParkNameInput();
    }
  });
  settingsParkNameInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveSettingsParkName({ announce: true, blurInput: true });
    }
  });

  document.getElementById('btnQuickHelp')?.addEventListener('click', openHelpModal);
  document.getElementById('btnOpenHelp')?.addEventListener('click', openHelpModal);
  bindReliableCloseButton(document.getElementById('btnCloseHelp'), closeHelpModal);
  document.getElementById('btnConfirmHelp')?.addEventListener('click', closeHelpModal);
  helpModal?.addEventListener('click', e => {
    if (e.target === helpModal) closeHelpModal();
  });

  document.getElementById('btnResetProgress')?.addEventListener('click', () => {
    initAudio();
    if (resetConfirmModal) resetConfirmModal.style.display = 'flex';
  });

  document.getElementById('btnCancelReset')?.addEventListener('click', () => {
    initAudio();
    if (resetConfirmModal) resetConfirmModal.style.display = 'none';
  });

  resetConfirmModal?.addEventListener('click', e => {
    if (e.target === resetConfirmModal) {
      resetConfirmModal.style.display = 'none';
    }
  });

  return {
    introModal,
    helpModal,
    resetConfirmModal,
    settingsParkNameInput,
    getCurrentIntroStep: () => currentIntroStep,
    isEditingSettingsParkName: () => isEditingSettingsParkName,
    normalizeTextScale,
    syncTextScaleButtons,
    syncSfxVolumeUI,
    syncAmbientVolumeUI,
    applyTextScale,
    getActiveParkName,
    showIntroStep,
    openHelpModal,
    closeHelpModal,
    openIntroModal,
    commitIntroSelectionAndOpenGuide
  };
}
