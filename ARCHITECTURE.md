# PupperPark Architecture

This document describes the modular controller architecture of PupperPark following the decomposition of `src/pupperpark.ts` into dedicated, single-responsibility controllers under `src/controllers/`.

## High-Level Overview

`src/pupperpark.ts` is the application's composition root and backward-compatible public facade (`initPupperPark`, `InitPupperParkOptions`, `PupperParkHandle`, and re-exported state types). It owns the single shared `GameState` reference and transient simulation collections (`dogs`, `droppedBones`, `worldTreats`, `particles`, `barkPopups`, `floatingTexts`, `tileRipples`, and toy physics objects), wires all controllers via explicit dependency injection, preserves deterministic startup/load order, and starts the main loop.

No controller duplicates mutable game state; every controller reads or mutates the canonical `GameState` through `getState()` (and `setState()` in `SaveController` for load/reset/prestige transitions) so all modules share one source of truth.

---

## Module Map (`src/controllers/`)

### 1. `src/controllers/parkConfig.ts`
- **Responsibility**: Static gameplay configuration tables, balance constants, decor/tile/toy/treat/weather/manor catalogs, and pure formatting, cost, roll-rating, and naming helpers.
- **State Owned / Accessed**: None (stateless constants and pure functions; reads only arguments passed by callers).
- **Dependencies**: `../breeds`, `../weather`, `../economy`, `../state/gameState`, `../uiIcons`.

### 2. `src/controllers/GameState.ts`
- **Responsibility**: Factory helpers for creating a fresh `GameState` (`createInitialGameState`), resetting state (`createResetGameState`), and initializing toy simulation objects (`createInitialToyStates`).
- **State Owned / Accessed**: Produces canonical `GameState` and toy state objects (`TennisBallSimState`, `FrisbeeSimState`, `DuckSimState`).
- **Dependencies**: `../goals`, `../onboarding`, `../packPresets`, `../parkPresets`, `../parkScore`, `../state/gameState`, `../sim/simTypes`, `./parkConfig`.

### 3. `src/controllers/GameAudioController.ts`
- **Responsibility**: Audio engine lifecycle (`createAudioEngine`), master mute flag, stereo panning helpers (`getScreenPan`, `getGridPan`), ambient soundbed synchronization, ambient event scheduling, and thunder rumble playback.
- **State Owned / Accessed**: Owns `masterMuted` and ambient event scheduling timers; reads `GameState` audio preferences (`soundEnabled`, `sfxVolume`, `ambientEnabled`, `ambientVolume`).
- **Dependencies**: `../audioEngine`, `../state/gameState`, `../weather`.

### 4. `src/controllers/EconomyController.ts`
- **Responsibility**: Core economy math and caches, pack trait/aura aggregation, decor bonus calculation (with memoized signature cache), weather & full-moon modifiers, pack happiness/cozy-floor/appetite calculations, breed effective stats & XP leveling, bone/magic-bone currency transactions, bone cap modal UI, pack rate estimator (`getEstimatedPackRates`), and shiny odds helpers.
- **State Owned / Accessed**: Owns memoization caches (`cachedDecorBonusesSig/Val`, weather-hour and full-moon trackers); reads/mutates currency, treat timers, breed counts, happiness, and dog XP/levels on `GameState`.
- **Dependencies**: `../breeds`, `../economy`, `../goals`, `../offlineSim`, `../packAuras`, `../prestige`, `../saveSanitizer`, `../state/gameState`, `../treasures`, `../weather`, `./parkConfig`.

### 5. `src/controllers/ProgressionController.ts`
- **Responsibility**: Daily goals lifecycle and progress tracking, daily check-in streaks, weekly park score tracking and live breakdown computation, Grand Doghouse Manor daily bone-to-magic-bone offerings (card + modal), 8×8 park expansion purchase/replay, and full-screen expansion & prestige cutscene orchestration.
- **State Owned / Accessed**: Owns `ParkExpansionCutscene` and `ParkPrestigeCutscene` instances; reads/mutates `dailyGoals`, `weeklyParkScore`, `manorOfferingCount/Date`, `parkExpanded`, and `highestParkScore` on `GameState`.
- **Dependencies**: `../economy`, `../goals`, `../parkScore`, `../render/expansionCutscene`, `../render/prestigeCutscene`, `../sim/dogEntity`, `../sim/simTypes`, `../state/gameState`, `../uiIcons`, `./GameAudioController`, `./GameRendering`, `./parkConfig`.

### 6. `src/controllers/ParkController.ts`
- **Responsibility**: Park geometry & tile-detail generation (`rebuildTileDetails`), starter doghouse & Grand Doghouse Manor anchor resolution, decor footprint & occupancy map calculation, decor placement/move/remove/rotate workflows, decor color swatches, custom ground tile unlocking & painting, Christmas lights & manor color controls, park signpost bounce animation, and Park Presets drawer integration (`createParkPresetsUI`).
- **State Owned / Accessed**: Owns tile details cache, park signpost bounce spring state, decor placement/move banner state, and `parkPresetsUI` instance; reads/mutates `placedDecorations`, `decorInventory`, `tileMap`, `unlockedTiles`, `parkPresets`, and edit-mode flags on `GameState`.
- **Dependencies**: `../decorPalettes`, `../goals`, `../onboarding`, `../shopArt`, `../sim/dogEntity`, `../sim/simTypes`, `../state/gameState`, `../ui/parkPresetsUI`, `../uiIcons`, `../weather`, `./GameAudioController`, `./GameRendering`, `./parkConfig`.

### 7. `src/controllers/DogController.ts`
- **Responsibility**: Syncing canvas `DogEntity` instances with `state.roster` (`rebuildCanvasDogsFromRoster`), whistle/gather pack interaction, world treat spawning and feeding updates (`updateWorldTreats`), Adopt Shop rendering and adoption transactions, and Treats & Toys shop actions/timers/badges.
- **State Owned / Accessed**: Reads/mutates `roster`, `dogBox`, `costs`, treat timers, fresh-toy timers, and `whistleLastUsedAt` on `GameState`, plus the shared `dogs` and `worldTreats` arrays.
- **Dependencies**: `../breeds`, `../decorPalettes`, `../economy`, `../goals`, `../onboarding`, `../packAuras`, `../prestige`, `../saveSanitizer`, `../shopArt`, `../sim/dogEntity`, `../sim/simTypes`, `../state/gameState`, `../uiIcons`, `../weather`, `./GameAudioController`, `./parkConfig`.

### 8. `src/controllers/SaveController.ts`
- **Responsibility**: Persistence wrapper around `createSaveManager` (auto-save, throttled `requestSave`, `loadGame`, `saveGame`, offline away-progression modal, arrival banner, PWA/iOS top-edge helpers) plus full save reset (`performReset` and `#btnConfirmReset` confirmation wiring).
- **State Owned / Accessed**: Replaces `GameState` via `setState()` during load/reset and clears transient arrays via `getTransientArrays()`.
- **Dependencies**: `../audioEngine`, `../economy`, `../persistence/saveManager`, `../sim/dogEntity`, `../sim/parkNavigation`, `../sim/simTypes`, `../state/gameState`, `../ui/introAndSettingsUI`, `./EconomyController`, `./GameAudioController`, `./GameRendering`, `./GameState`, `./ProgressionController`, `./parkConfig`.

### 9. `src/controllers/GameInput.ts`
- **Responsibility**: Viewport & safe-area probes (`resize`, `scheduleResize`, `scheduleViewportSettle`, `scheduleOrientationResize`), isometric camera state & projection (`gridToScreen`, `screenToGrid`, `getScale`, trig caching), multi-touch pinch-to-zoom, drag-to-rotate with inertia, hold-to-whistle timer, tap handling (decor place/move, tile paint, dog petting, manor offerings, signpost bounce, manual grass digging), Safari gesture & phantom-scroll guards, `Escape` key, and Capacitor/Android hardware back navigation.
- **State Owned / Accessed**: Owns viewport metrics, camera angle/velocity/zoom, cutscene shake offsets, active pointer map, pinch/drag/hold gesture state, and manual-tap cooldown timestamps; syncs `cameraAngle`, `zoomLevel`, and tap/dig counters onto `GameState`.
- **Dependencies**: `../decorPalettes`, `../economy`, `../goals`, `../onboarding`, `../render/expansionCutscene`, `../sim/dogEntity`, `../sim/simTypes`, `../state/gameState`, `../weather`, `./EconomyController`, `./GameAudioController`, `./GameRendering`, `./parkConfig`.

### 10. `src/controllers/GameUIController.ts`
- **Responsibility**: Bottom drawer open/close/drag/snap state machine, asymmetric safe-area drawer clearance, main tab & roster subtab switching, root background & `theme-color` sync (`syncRootBackgroundColor`, `onSkyColorUpdated`), reliable touch/click close-button helper, floating canvas text queue (`addFloatingText`), currency pill anchor caching, fast HUD currency updates (`updateCurrencyHudFast`), deferred UI coalescing (`scheduleDeferredUIUpdate`), and full drawer/HUD synchronization (`updateUI`).
- **State Owned / Accessed**: Owns drawer drag/snap state, cached HUD DOM references, pill anchor cache, sky-to-root background color state, and dirty-UI coalescing flags; reads `GameState` and mutates `hasSeenHint` on dismissal.
- **Dependencies**: `../audioEngine`, `../breeds`, `../economy`, `../onboarding`, `../packAuras`, `../parkScore`, `../prestige`, `../state/gameState`, `../ui/introAndSettingsUI`, `../ui/onboardingUI`, `../uiIcons`, `../weather`, `./DogController`, `./EconomyController`, `./GameRendering`, `./parkConfig`.

### 11. `src/controllers/GameRendering.ts`
- **Responsibility**: Per-frame canvas rendering orchestration (`renderFrame`), weather particle pools (rain, snow, leaves, sparkles, aurora), weather transition weights, snow ground cover accumulation, lightning flash timing, animated water/fountain/windmill phases, terrain & depth-sorted decor/entity rendering (`createParkTerrainRenderer`, `createParkDecorRenderer`), dropped bone flight & collection visuals, floating text & bark popups, and edit-mode overlays.
- **State Owned / Accessed**: Owns visual-only particle pools, weather blend weights, snow cover scalar, lightning timers, and animation phases; reads `GameState` and transient simulation arrays.
- **Dependencies**: `../decorPalettes`, `../render/expansionCutscene`, `../render/isoProjection`, `../render/parkDecorRenderer`, `../render/parkTerrainRenderer`, `../render/prestigeCutscene`, `../render/skyWeatherRenderer`, `../sim/dogEntity`, `../sim/simTypes`, `../state/gameState`, `../uiIcons`, `../weather`, `./parkConfig`.

### 12. `src/controllers/GameLoop.ts`
- **Responsibility**: `requestAnimationFrame` lifecycle (`start`, `stop`, `syncLastTime`, `resetParkBarkCooldown`), frame delta clamping, camera inertia, cutscene ticks, dog/toy simulation updates, happiness/mood live decay & recovery, hourly weather & full-moon transition checks, throttled UI/HUD/timer refresh cadence, ambient park barks, and invoking `GameRendering.renderFrame`.
- **State Owned / Accessed**: Owns RAF handle, frame clock (`lastTime`), periodic UI/save/mood/bark accumulators, and first-frame notification guard.
- **Dependencies**: `../render/expansionCutscene`, `../render/prestigeCutscene`, `../sim/dogEntity`, `../sim/simTypes`, `../state/gameState`, `../weather`, `./GameAudioController`, `./GameRendering`, `./parkConfig`.

---

## Dependency Graph

```text
src/main.tsx
  └── src/pupperpark.ts  (Composition Root & Public Facade)
        ├── Controllers (src/controllers/)
        │     ├── parkConfig.ts          (leaf constants & pure helpers)
        │     ├── GameState.ts           (state & toy factories)
        │     ├── GameAudioController.ts (audio & ambient coordination)
        │     ├── EconomyController.ts   (economy, bonuses, mood, currency)
        │     ├── ProgressionController.ts (goals, park score, manor, cutscenes)
        │     ├── ParkController.ts      (decor, tiles, park presets)
        │     ├── DogController.ts       (dogs, adopt shop, treats, toys, whistle)
        │     ├── SaveController.ts      (save/load/reset/offline wrapper)
        │     ├── GameInput.ts           (viewport, camera, pointer/touch/back input)
        │     ├── GameUIController.ts    (drawer, tabs, HUD, root theme sync)
        │     ├── GameRendering.ts       (canvas render pipeline & weather VFX)
        │     └── GameLoop.ts            (RAF loop & simulation/UI tick cadence)
        ├── Existing Domain & Simulation Systems
        │     ├── state/gameState.ts, breeds.ts, economy.ts, weather.ts,
        │     │   treasures.ts, goals.ts, parkScore.ts, prestige.ts, packAuras.ts
        │     ├── sim/parkNavigation.ts, sim/dogEntity.ts, sim/toyPhysics.ts
        │     ├── render/skyWeatherRenderer.ts, parkTerrainRenderer.ts, parkDecorRenderer.ts
        │     └── persistence/saveManager.ts
        └── Existing Feature UI Modules (src/ui/)
              ├── rosterManagerUI.ts, hudAndGoalsUI.ts, introAndSettingsUI.ts,
              │   treasuresAndPrestigeUI.ts, onboardingUI.ts, parkPresetsUI.ts
```

All controller modules form a directed acyclic graph with **zero circular imports** across `src/pupperpark.ts` and `src/controllers/*.ts`.

---

## Coordination & Lifecycle in `src/pupperpark.ts`

1. **Bootstrap & Guards**: Prevents double initialization, hydrates static UI icons and shop art, and resolves `#gameCanvas` + 2D context.
2. **State Allocation**: Creates the canonical mutable `state`, toy physics objects, and transient entity/VFX arrays.
3. **Controller Assembly**: Instantiates controllers in dependency order (Audio → Economy → Progression → Input → UI → Park → Dog → Save → Feature UIs → Navigation/Dog/Toy Simulation → Rendering → HUD/Goals → Onboarding).
4. **Event & UI Binding**: Calls `bindUI()` / `bindEvents()` on each controller, performing the initial `resize(true)` + `scheduleViewportSettle()` prior to save loading.
5. **State Hydration & Start**: Runs `saveController.loadGame()`, opens the intro modal if needed, records initial weather experience, syncs root background & full UI, and starts `gameLoopController.start()`.

---

## Where to Implement New Gameplay Features

| Feature Area | Primary Module(s) |
| --- | --- |
| New balance constants, decor/tile/treat/toy tables, formatting helpers | `src/controllers/parkConfig.ts` (and `src/state/gameState.ts` for new state fields) |
| New currencies, multipliers, mood/cozy rules, rate calculations | `src/controllers/EconomyController.ts` (plus pure formulas in `src/economy.ts`) |
| New breeds, adopt/treat/toy shop flows, pack whistle/world treats | `src/controllers/DogController.ts` (and `src/breeds.ts` / `src/sim/dogEntity.ts`) |
| New decor items, tile types, placement rules, park preset behavior | `src/controllers/ParkController.ts` (and `src/decorPalettes.ts` / `src/render/parkDecorRenderer.ts`) |
| New daily goals, weekly park score rules, manor offerings, cutscenes | `src/controllers/ProgressionController.ts` |
| New touch/mouse/keyboard interactions, camera controls, back-button targets | `src/controllers/GameInput.ts` |
| New drawer tabs, HUD counters, theme/background sync, updateUI panels | `src/controllers/GameUIController.ts` (or a dedicated module in `src/ui/`) |
| New canvas VFX, weather overlays, or draw passes | `src/controllers/GameRendering.ts` |
| New per-frame or periodic timers/ticks | `src/controllers/GameLoop.ts` |
| New persisted fields, migration, reset cleanup, or offline simulation | `src/controllers/GameState.ts`, `src/controllers/SaveController.ts`, and `src/persistence/saveManager.ts` |
| New sound effects or ambient audio cues | `src/controllers/GameAudioController.ts` (and `src/audioEngine.ts`) |
