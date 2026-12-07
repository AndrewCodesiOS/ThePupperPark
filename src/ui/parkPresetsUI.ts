import { PupperParkSfx } from '../audioEngine';
import {
  DEFAULT_PARK_PRESET_TEMPLATES,
  PARK_PRESET_NAME_MAX_LEN,
  PARK_PRESET_THEME_BY_ID,
  ParkPresetSlot,
  ParkPresetSnapshot,
  applyParkLayoutSnapshot,
  captureParkLayoutSnapshot,
  doesParkPresetMatchWeather,
  formatParkPresetSummary,
  sanitizeParkPresets
} from '../parkPresets';
import { sanitizeDisplayName } from '../saveSanitizer';
import {
  DecorRotation,
  DecorType,
  GameState,
  PlacedDecor,
  WeatherConfig
} from '../state/gameState';
import { uiIconHtml } from '../uiIcons';

const PRESET_PENCIL_SVG =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>';

const PRESET_CHECK_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

export interface ParkPresetsUIDeps {
  getState: () => GameState;
  sfx: PupperParkSfx;
  initAudio: () => void;
  getGridSize: () => number;
  getCurrentWeather: () => WeatherConfig;
  getStarterDoghouseTile: () => { gx: number; gy: number };
  getDecorFootprint: (
    type: DecorType,
    gx: number,
    gy: number,
    rotation?: DecorRotation
  ) => Array<{ gx: number; gy: number }>;
  getWaterBowlTileForLayout: (
    doghousePos: { gx: number; gy: number },
    doghouseRotation: DecorRotation,
    manor: PlacedDecor | undefined,
    gridSize: number
  ) => { gx: number; gy: number };
  isOuterEdgeTile: (gx: number, gy: number, gridSize: number) => boolean;
  onBeforeLayoutMutate: () => void;
  onAfterLayoutApplied: () => void;
  resetPhantomScroll: () => void;
  resize: (force?: boolean) => void;
  scheduleResize: () => void;
  saveGame: () => void;
  updateUI: () => void;
}

export function createParkPresetsUI(deps: ParkPresetsUIDeps) {
  const {
    sfx,
    initAudio,
    getGridSize,
    getCurrentWeather,
    getStarterDoghouseTile,
    getDecorFootprint,
    getWaterBowlTileForLayout,
    isOuterEdgeTile,
    onBeforeLayoutMutate,
    onAfterLayoutApplied,
    resetPhantomScroll,
    resize,
    scheduleResize,
    saveGame,
    updateUI
  } = deps;

  const drawerEl = document.getElementById('parkPresetsDrawer');
  const listEl = document.getElementById('parkPresetsList');
  const weatherLabelEl = document.getElementById('parkPresetsWeatherHint');
  const undoBarEl = document.getElementById('parkPresetsUndoBar');
  const undoLabelEl = document.getElementById('parkPresetsUndoLabel');
  const btnUndo = document.getElementById('btnParkPresetsUndo') as HTMLButtonElement | null;
  const noticeEl = document.getElementById('parkPresetsNotice');
  const btnClose = document.getElementById('btnCloseParkPresets');
  const btnToggleTop = document.getElementById('btnMoveDecorPresets') as HTMLButtonElement | null;

  let isOpen = false;
  let editingSlotIndex: number | null = null;
  let pendingOverwriteIndex: number | null = null;
  let overwriteConfirmTimer: number | null = null;
  let noticeTimer: number | null = null;
  let undoSnapshot: { label: string; snapshot: ParkPresetSnapshot } | null = null;

  function ensureParkPresets(): ParkPresetSlot[] {
    const st = deps.getState();
    if (!Array.isArray(st.parkPresets) || st.parkPresets.length !== DEFAULT_PARK_PRESET_TEMPLATES.length) {
      st.parkPresets = sanitizeParkPresets(st.parkPresets);
    }
    return st.parkPresets;
  }

  function clearOverwriteConfirm(): void {
    pendingOverwriteIndex = null;
    if (overwriteConfirmTimer !== null) {
      window.clearTimeout(overwriteConfirmTimer);
      overwriteConfirmTimer = null;
    }
  }

  function hideNotice(): void {
    if (noticeTimer !== null) {
      window.clearTimeout(noticeTimer);
      noticeTimer = null;
    }
    if (noticeEl) {
      noticeEl.style.display = 'none';
      noticeEl.textContent = '';
    }
  }

  function showNotice(msg: string): void {
    if (!noticeEl) return;
    if (noticeTimer !== null) {
      window.clearTimeout(noticeTimer);
      noticeTimer = null;
    }
    noticeEl.textContent = msg;
    noticeEl.style.display = 'block';
    noticeTimer = window.setTimeout(() => {
      if (noticeEl) {
        noticeEl.style.display = 'none';
        noticeEl.textContent = '';
      }
      noticeTimer = null;
    }, 4200);
  }

  function syncTopButtonState(): void {
    if (!btnToggleTop) return;
    const isMoving = Boolean(deps.getState().isMovingDecor);
    btnToggleTop.style.display = isMoving ? 'inline-flex' : 'none';
    btnToggleTop.classList.toggle('is-open', isOpen && isMoving);
    btnToggleTop.setAttribute('aria-expanded', String(isOpen && isMoving));
  }

  function captureCurrentPark(): ParkPresetSnapshot {
    const st = deps.getState();
    return captureParkLayoutSnapshot({
      gridSize: getGridSize(),
      placedDecorations: st.placedDecorations,
      tileMap: st.tileMap,
      doghousePos: getStarterDoghouseTile(),
      doghouseRotation: st.doghouseRotation,
      manorColor: st.manorColor,
      doghouseChristmasLightsOn: Boolean(st.doghouseChristmasLightsOn),
      pineTreeChristmasLightsOn: Boolean(st.pineTreeChristmasLightsOn),
      starterProps: st.starterProps,
      nowMs: Date.now()
    });
  }

  function applySnapshotToState(snapshot: ParkPresetSnapshot): {
    placedCount: number;
    paintedTileCount: number;
    skippedTotal: number;
  } {
    onBeforeLayoutMutate();
    const st = deps.getState();
    const res = applyParkLayoutSnapshot({
      snapshot,
      currentPlacedDecorations: st.placedDecorations,
      currentDecorInventory: st.decorInventory,
      gridSize: getGridSize(),
      unlockedTiles: st.unlockedTiles,
      unlockedManorColors: st.unlockedManorColors,
      doghouseChristmasLightsUnlocked: Boolean(st.doghouseChristmasLightsUnlocked),
      currentManorColor: st.manorColor,
      getDecorFootprint,
      getWaterBowlTileForLayout,
      isOuterEdgeTile
    });

    st.placedDecorations = res.nextPlacedDecorations;
    st.decorInventory = res.nextDecorInventory;
    st.tileMap = res.nextTileMap;
    st.doghousePos = res.nextDoghousePos;
    st.doghouseRotation = res.nextDoghouseRotation;
    st.manorColor = res.nextManorColor;
    st.doghouseChristmasLightsOn = res.nextDoghouseChristmasLightsOn;
    st.pineTreeChristmasLightsOn = res.nextPineTreeChristmasLightsOn;
    if (res.nextStarterProps) {
      st.starterProps = res.nextStarterProps;
    }

    onAfterLayoutApplied();
    updateUI();
    saveGame();

    return {
      placedCount: res.placedCount,
      paintedTileCount: res.paintedTileCount,
      skippedTotal:
        res.skippedUnownedDecor +
        res.skippedOutOfBoundsDecor +
        res.skippedCollisionDecor +
        res.skippedLockedTiles +
        res.skippedInvalidTiles
    };
  }

  function handleSaveSlot(slotIndex: number): void {
    initAudio();
    const presets = ensureParkPresets();
    const slot = presets[slotIndex];
    if (!slot) return;

    // Require 2-tap confirmation when overwriting an existing saved layout
    if (slot.snapshot && pendingOverwriteIndex !== slotIndex) {
      clearOverwriteConfirm();
      pendingOverwriteIndex = slotIndex;
      sfx.collect();
      render();
      overwriteConfirmTimer = window.setTimeout(() => {
        pendingOverwriteIndex = null;
        overwriteConfirmTimer = null;
        if (isOpen) render();
      }, 3500);
      return;
    }

    clearOverwriteConfirm();
    onBeforeLayoutMutate();
    const snap = captureCurrentPark();
    presets[slotIndex] = {
      ...slot,
      snapshot: snap
    };
    sfx.upgrade();
    saveGame();
    showNotice(`Saved ${slot.name} (${formatParkPresetSummary(snap)}).`);
    render();
  }

  function handleApplySlot(slotIndex: number): void {
    initAudio();
    const presets = ensureParkPresets();
    const slot = presets[slotIndex];
    if (!slot || !slot.snapshot) return;

    clearOverwriteConfirm();
    const previousSnap = captureCurrentPark();
    const summary = applySnapshotToState(slot.snapshot);
    undoSnapshot = {
      label: slot.name,
      snapshot: previousSnap
    };
    sfx.upgrade();
    const skippedNote = summary.skippedTotal > 0 ? ` · ${summary.skippedTotal} skipped` : '';
    showNotice(
      `Applied ${slot.name} (${summary.placedCount} decor · ${summary.paintedTileCount} ${summary.paintedTileCount === 1 ? 'tile' : 'tiles'}${skippedNote}).`
    );
    render();
  }

  function handleUndo(): void {
    initAudio();
    if (!undoSnapshot) return;
    const prev = undoSnapshot;
    undoSnapshot = null;
    clearOverwriteConfirm();
    applySnapshotToState(prev.snapshot);
    sfx.collect();
    showNotice('Restored your previous park layout.');
    render();
  }

  function commitRename(slotIndex: number, rawValue: string): void {
    const presets = ensureParkPresets();
    const slot = presets[slotIndex];
    if (!slot) return;
    const fallback = DEFAULT_PARK_PRESET_TEMPLATES[slotIndex]?.name || `Preset ${slotIndex + 1}`;
    const cleanName = sanitizeDisplayName(rawValue, fallback, PARK_PRESET_NAME_MAX_LEN);
    presets[slotIndex] = {
      ...slot,
      name: cleanName
    };
    editingSlotIndex = null;
    saveGame();
    render();
  }

  function recoverViewportAfterRename(): void {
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
  }

  function render(): void {
    syncTopButtonState();
    if (!listEl) return;

    const presets = ensureParkPresets();
    const activeWeather = getCurrentWeather();

    if (weatherLabelEl) {
      weatherLabelEl.innerHTML = `${uiIconHtml(activeWeather.icon)} <span>${activeWeather.name}</span>`;
    }

    if (undoBarEl && undoLabelEl) {
      if (undoSnapshot) {
        undoBarEl.style.display = 'flex';
        undoLabelEl.textContent = `Applied ${undoSnapshot.label}`;
      } else {
        undoBarEl.style.display = 'none';
        undoLabelEl.textContent = '';
      }
    }

    listEl.innerHTML = '';
    presets.forEach((preset, idx) => {
      const hasSave = Boolean(preset.snapshot);
      const isWeatherMatch = doesParkPresetMatchWeather(preset.theme, activeWeather.id);
      const isEditingName = editingSlotIndex === idx;
      const isConfirmingSave = pendingOverwriteIndex === idx;
      const themeMeta = PARK_PRESET_THEME_BY_ID[preset.theme] || PARK_PRESET_THEME_BY_ID.custom;

      const row = document.createElement('div');
      row.className =
        `park-preset-row` +
        `${hasSave ? ' has-save' : ' is-empty'}` +
        `${isWeatherMatch ? ` is-weather-match weather-${activeWeather.id}` : ''}`;
      row.setAttribute('role', 'listitem');

      const header = document.createElement('div');
      header.className = 'park-preset-row-head';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'park-preset-title-wrap';

      const iconSpan = document.createElement('span');
      iconSpan.className = 'park-preset-icon';
      iconSpan.innerHTML = uiIconHtml(themeMeta.icon);
      titleWrap.appendChild(iconSpan);

      if (isEditingName) {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'park-preset-name-input';
        input.value = preset.name;
        input.maxLength = PARK_PRESET_NAME_MAX_LEN;
        input.autocomplete = 'off';
        input.enterKeyHint = 'done';
        input.setAttribute('aria-label', `Rename ${preset.name} park preset`);

        const countSpan = document.createElement('span');
        countSpan.className = 'park-preset-name-count';
        const syncCount = () => {
          countSpan.textContent = `${input.value.length}/${PARK_PRESET_NAME_MAX_LEN}`;
          countSpan.classList.toggle('is-at-limit', input.value.length >= PARK_PRESET_NAME_MAX_LEN);
        };
        syncCount();

        let committed = false;
        const finishRename = () => {
          if (committed) return;
          committed = true;
          commitRename(idx, input.value);
          recoverViewportAfterRename();
        };

        input.addEventListener('input', () => {
          if (input.value.length > PARK_PRESET_NAME_MAX_LEN) {
            input.value = input.value.slice(0, PARK_PRESET_NAME_MAX_LEN);
          }
          syncCount();
        });
        input.addEventListener('keydown', (ev: KeyboardEvent) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            input.blur();
          } else if (ev.key === 'Escape') {
            ev.preventDefault();
            committed = true;
            editingSlotIndex = null;
            render();
            recoverViewportAfterRename();
          }
        });
        input.addEventListener('blur', finishRename);

        titleWrap.append(input, countSpan);

        const doneBtn = document.createElement('button');
        doneBtn.type = 'button';
        doneBtn.className = 'park-preset-rename-btn is-confirm';
        doneBtn.setAttribute('aria-label', `Save name for preset ${idx + 1}`);
        doneBtn.innerHTML = PRESET_CHECK_SVG;
        doneBtn.addEventListener('mousedown', (e) => {
          e.preventDefault();
        });
        doneBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          initAudio();
          sfx.collect();
          finishRename();
        });

        header.append(titleWrap, doneBtn);
        window.requestAnimationFrame(() => {
          input.focus();
        });
      } else {
        const nameEl = document.createElement('span');
        nameEl.className = 'park-preset-name';
        nameEl.textContent = preset.name;
        titleWrap.appendChild(nameEl);

        if (isWeatherMatch) {
          const liveSpan = document.createElement('span');
          liveSpan.className = 'park-preset-live-tag';
          liveSpan.textContent = 'Live';
          titleWrap.appendChild(liveSpan);
        }

        const renameBtn = document.createElement('button');
        renameBtn.type = 'button';
        renameBtn.className = 'park-preset-rename-btn';
        renameBtn.setAttribute('aria-label', `Rename ${preset.name} preset`);
        renameBtn.title = `Rename ${preset.name}`;
        renameBtn.innerHTML = PRESET_PENCIL_SVG;
        renameBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          initAudio();
          clearOverwriteConfirm();
          editingSlotIndex = idx;
          sfx.collect();
          render();
        });

        header.append(titleWrap, renameBtn);
      }

      const meta = document.createElement('div');
      meta.className = 'park-preset-summary';
      meta.textContent = formatParkPresetSummary(preset.snapshot);

      const actions = document.createElement('div');
      actions.className = 'park-preset-actions';

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'park-preset-btn is-select';
      selectBtn.textContent = 'Select';
      selectBtn.disabled = !hasSave;
      selectBtn.setAttribute(
        'aria-label',
        hasSave ? `Apply ${preset.name} park layout` : `${preset.name} has no saved layout yet`
      );
      selectBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleApplySlot(idx);
      });

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = `park-preset-btn is-save${isConfirmingSave ? ' is-confirming' : ''}`;
      saveBtn.textContent = isConfirmingSave ? 'Confirm?' : 'Save';
      saveBtn.setAttribute(
        'aria-label',
        isConfirmingSave
          ? `Confirm overwriting ${preset.name} with current park layout`
          : `Save current park layout to ${preset.name}`
      );
      saveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleSaveSlot(idx);
      });

      actions.append(selectBtn, saveBtn);
      row.append(header, meta, actions);
      listEl.appendChild(row);
    });
  }

  function open(): void {
    isOpen = true;
    clearOverwriteConfirm();
    editingSlotIndex = null;
    if (drawerEl) {
      drawerEl.classList.add('is-open');
      drawerEl.setAttribute('aria-hidden', 'false');
    }
    render();
  }

  function close(): void {
    if (
      drawerEl &&
      document.activeElement instanceof HTMLElement &&
      drawerEl.contains(document.activeElement)
    ) {
      document.activeElement.blur();
      recoverViewportAfterRename();
    }
    isOpen = false;
    editingSlotIndex = null;
    clearOverwriteConfirm();
    if (drawerEl) {
      drawerEl.classList.remove('is-open');
      drawerEl.setAttribute('aria-hidden', 'true');
    }
    syncTopButtonState();
  }

  function toggle(): void {
    initAudio();
    if (isOpen) {
      close();
      sfx.collect();
    } else {
      open();
      sfx.gather();
    }
  }

  function resetSessionUndo(): void {
    undoSnapshot = null;
    hideNotice();
    clearOverwriteConfirm();
    if (isOpen) render();
  }

  function isDrawerOpen(): boolean {
    return isOpen;
  }

  btnToggleTop?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggle();
  });

  btnClose?.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    close();
    sfx.collect();
  });

  btnUndo?.addEventListener('click', (e) => {
    e.stopPropagation();
    handleUndo();
  });

  return {
    open,
    close,
    toggle,
    render,
    syncTopButtonState,
    resetSessionUndo,
    isOpen: isDrawerOpen
  };
}
