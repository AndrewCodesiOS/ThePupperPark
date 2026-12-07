import {
  computeStereoPan,
  createAudioEngine,
  normalizeSfxVolume
} from '../audioEngine';
import { GameState, WeatherConfig } from '../state/gameState';

export type AudioEngineController = ReturnType<typeof createAudioEngine>;
export type AudioSfxApi = AudioEngineController['sfx'];

export interface GameAudioControllerDeps {
  getState: () => GameState;
  getCurrentWeather: () => WeatherConfig;
  getViewportW: () => number;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
}

export interface GameAudioController {
  audioEngine: AudioEngineController;
  sfx: AudioSfxApi;
  isSfxActive: () => boolean;
  isAmbientActive: () => boolean;
  getMasterMuted: () => boolean;
  setMasterMuted: (muted: boolean) => void;
  getScreenPan: (screenX: number) => number;
  getGridPan: (gx: number, gy: number) => number;
  initAudio: () => void;
  updateAmbientBed: () => void;
  playThunderRumble: (intensity?: number) => void;
  playAmbientParkEvent: () => void;
  stepAmbientEvent: (dt: number) => void;
}

export function createGameAudioController(deps: GameAudioControllerDeps): GameAudioController {
  let masterMuted = false;
  let ambientEventCooldown = 2.2 + Math.random() * 2.5;

  function isSfxActive(): boolean {
    const state = deps.getState();
    return !masterMuted && state.soundEnabled && normalizeSfxVolume(state.sfxVolume) > 0;
  }

  function isAmbientActive(): boolean {
    const state = deps.getState();
    return !masterMuted && state.ambientEnabled && normalizeSfxVolume(state.ambientVolume) > 0;
  }

  function getScreenPan(screenX: number): number {
    return computeStereoPan(screenX, deps.getViewportW(), 0.55);
  }

  function getGridPan(gx: number, gy: number): number {
    return getScreenPan(deps.gridToScreen(gx, gy).x);
  }

  const audioEngine = createAudioEngine({
    isSfxEnabled: isSfxActive,
    isAmbientEnabled: isAmbientActive,
    getWeatherId: () => deps.getCurrentWeather().id,
    getSfxVolume: () => normalizeSfxVolume(deps.getState().sfxVolume),
    getAmbientVolume: () => normalizeSfxVolume(deps.getState().ambientVolume)
  });

  function updateAmbientBed(): void {
    audioEngine.updateAmbientBed();
  }

  function initAudio(): void {
    audioEngine.init();
  }

  function playThunderRumble(intensity = 1): void {
    audioEngine.playThunderRumble(intensity);
  }

  function playAmbientParkEvent(): void {
    audioEngine.playAmbientParkEvent();
  }

  function stepAmbientEvent(dt: number): void {
    if (!isAmbientActive() || document.hidden) return;
    ambientEventCooldown -= dt;
    if (ambientEventCooldown <= 0) {
      playAmbientParkEvent();
      const activeWeatherId = deps.getCurrentWeather().id;
      if (activeWeatherId === 'rain' || activeWeatherId === 'heavyRain') {
        ambientEventCooldown = 2.2 + Math.random() * 2.8;
      } else if (activeWeatherId === 'windy') {
        ambientEventCooldown = 3.0 + Math.random() * 3.4;
      } else if (activeWeatherId === 'snow') {
        ambientEventCooldown = 4.6 + Math.random() * 4.2;
      } else if (activeWeatherId === 'aurora') {
        ambientEventCooldown = 4.4 + Math.random() * 3.8;
      } else if (activeWeatherId === 'twilight') {
        ambientEventCooldown = 3.2 + Math.random() * 3.8;
      } else {
        ambientEventCooldown = 3.4 + Math.random() * 4.2;
      }
    }
  }

  return {
    audioEngine,
    sfx: audioEngine.sfx,
    isSfxActive,
    isAmbientActive,
    getMasterMuted: () => masterMuted,
    setMasterMuted: (muted: boolean) => {
      masterMuted = muted;
    },
    getScreenPan,
    getGridPan,
    initAudio,
    updateAmbientBed,
    playThunderRumble,
    playAmbientParkEvent,
    stepAmbientEvent
  };
}
