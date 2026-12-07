/**
 * Modular Web Audio synthesis & spatial soundscape engine for PupperPark.
 *
 * Architecture:
 *   [SFX Voices]     ──► (StereoPanner) ──┬──► [sfxBus]     ──┐
 *                                         └──► [reverbSend] ──┼──► [Convolver Reverb] ──┐
 *   [Ambient Beds +  ──► (StereoPanner) ──┬──► [ambientBus] ──┤                        ├──► [DynamicsCompressor] ──► [masterGain] ──► destination
 *    Weather Events]                      └──► [ambRevSend] ──┘                        │
 *
 * Design principles:
 * - Zero `setTimeout` note scheduling: all multi-note sequences use sample-accurate `audioCtx.currentTime`.
 * - Pre-generated seamless stereo noise buffers (crossfaded brown, pink, and transient white) + warm park reverb IR.
 * - Cohesive C-major pentatonic / Lydian harmonic vocabulary so overlapping pickups, chimes, and pads never clash.
 * - Per-voice micro-throttling and combo pitch-climbing keep busy 8-dog parks lush and never cluttered.
 */

import { BREED_BY_KEY } from './breeds';
import type { WeatherId } from './weather';

export interface WeatherBedConfig {
  breezeGain: number;
  breezeFreq: number;
  breezeQ: number;
  lfoRate: number;
  lfoDepth: number;
  rainGain: number;
  rainLowFreq: number;
  rainHighFreq: number;
}

export interface BreedBarkProfile {
  basePitch: number;
  sizeClass: 'toy' | 'medium' | 'large';
  formantFreq: number;
  formantQ: number;
  breathGain: number;
  duration: number;
  doubleChance: number;
}

/** C-major pentatonic climb used when collecting bones in rapid succession. */
export const COLLECT_COMBO_FREQS: readonly number[] = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66, // D6
  1318.51 // E6
];

/** Compute subtle stereo pan in [-maxPan, +maxPan] from horizontal screen position. */
export function computeStereoPan(screenX: number, viewportW: number, maxPan = 0.55): number {
  if (!Number.isFinite(screenX) || !Number.isFinite(viewportW) || viewportW <= 0) return 0;
  const norm = (screenX / viewportW) * 2 - 1;
  return Math.max(-maxPan, Math.min(maxPan, norm * maxPan));
}

/** Map a combo step index to a harmonious C-major pentatonic frequency. */
export function getCollectComboFreq(stepIndex: number): number {
  const safe = Math.max(0, Math.floor(stepIndex));
  return COLLECT_COMBO_FREQS[Math.min(COLLECT_COMBO_FREQS.length - 1, safe)];
}

/** Clamp raw SFX volume cleanly into [0, 1] with 1% precision (default 1.0). */
export function normalizeSfxVolume(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return 1;
  const clamped = Math.max(0, Math.min(1, num));
  return Math.round(clamped * 100) / 100;
}

/** Convert normalized SFX volume [0..1] and enabled toggle into a perceptual Web Audio gain value. */
export function sfxVolumeToGain(rawVolume: unknown, enabled: boolean): number {
  if (!enabled) return 0.0001;
  const vol = normalizeSfxVolume(rawVolume);
  if (vol <= 0) return 0.0001;
  return Math.max(0.0001, Math.min(1, Math.pow(vol, 1.4)));
}

/** Derive vocal timbre profile (toy yip / lively medium bark / deep large woof) from breed pitch. */
export function getBreedBarkProfile(breed = 'aussie'): BreedBarkProfile {
  const basePitch = BREED_BY_KEY[breed]?.barkPitch || 430;
  if (basePitch >= 540) {
    return {
      basePitch,
      sizeClass: 'toy',
      formantFreq: basePitch * 2.35,
      formantQ: 2.8,
      breathGain: 0.016,
      duration: 0.135,
      doubleChance: 0.34
    };
  }
  if (basePitch <= 350) {
    return {
      basePitch,
      sizeClass: 'large',
      formantFreq: basePitch * 1.85,
      formantQ: 1.75,
      breathGain: 0.024,
      duration: 0.215,
      doubleChance: 0.16
    };
  }
  return {
    basePitch,
    sizeClass: 'medium',
    formantFreq: basePitch * 2.1,
    formantQ: 2.2,
    breathGain: 0.02,
    duration: 0.175,
    doubleChance: 0.25
  };
}

/** Return the continuous stereo ambient bed parameters tailored to each weather state. */
export function getWeatherBedConfig(weatherId: WeatherId): WeatherBedConfig {
  switch (weatherId) {
    case 'windy':
      return {
        breezeGain: 0.024,
        breezeFreq: 880,
        breezeQ: 1.5,
        lfoRate: 0.24,
        lfoDepth: 390,
        rainGain: 0.0001,
        rainLowFreq: 1050,
        rainHighFreq: 2650
      };
    case 'rain':
      return {
        breezeGain: 0.0038,
        breezeFreq: 400,
        breezeQ: 0.5,
        lfoRate: 0.1,
        lfoDepth: 80,
        rainGain: 0.022,
        rainLowFreq: 1080,
        rainHighFreq: 2700
      };
    case 'heavyRain':
      return {
        breezeGain: 0.012,
        breezeFreq: 660,
        breezeQ: 1.15,
        lfoRate: 0.23,
        lfoDepth: 270,
        rainGain: 0.04,
        rainLowFreq: 1580,
        rainHighFreq: 2050
      };
    case 'twilight':
      return {
        breezeGain: 0.0046,
        breezeFreq: 380,
        breezeQ: 0.5,
        lfoRate: 0.07,
        lfoDepth: 65,
        rainGain: 0.0001,
        rainLowFreq: 1050,
        rainHighFreq: 2650
      };
    case 'snow':
      return {
        breezeGain: 0.0056,
        breezeFreq: 290,
        breezeQ: 0.45,
        lfoRate: 0.06,
        lfoDepth: 50,
        rainGain: 0.0001,
        rainLowFreq: 1050,
        rainHighFreq: 2650
      };
    case 'aurora':
      return {
        breezeGain: 0.0044,
        breezeFreq: 340,
        breezeQ: 0.55,
        lfoRate: 0.055,
        lfoDepth: 60,
        rainGain: 0.0001,
        rainLowFreq: 1050,
        rainHighFreq: 2650
      };
    case 'sunny':
    default:
      return {
        breezeGain: 0.0088,
        breezeFreq: 580,
        breezeQ: 0.6,
        lfoRate: 0.11,
        lfoDepth: 145,
        rainGain: 0.0001,
        rainLowFreq: 1050,
        rainHighFreq: 2650
      };
  }
}

export interface AudioEngineHooks {
  isSfxEnabled: () => boolean;
  isAmbientEnabled: () => boolean;
  getWeatherId: () => WeatherId;
  getSfxVolume?: () => number;
  getAmbientVolume?: () => number;
}

export interface PupperParkSfx {
  collect: (pan?: number) => void;
  magicCollect: (pan?: number) => void;
  dig: (pan?: number) => void;
  luckyDig: (pan?: number) => void;
  drink: (pan?: number) => void;
  swimSplash: (pan?: number, intensity?: number) => void;
  slide: (pan?: number) => void;
  eat: (pan?: number) => void;
  levelUp: (pan?: number) => void;
  treasure: () => void;
  goalClaim: () => void;
  upgrade: () => void;
  expansionBuild: () => void;
  expansionTilePop: (stepIndex?: number, pan?: number) => void;
  expansionFanfare: () => void;
  prestigeAscend: () => void;
  prestigeApex: () => void;
  prestigeFanfare: () => void;
  shiny: () => void;
  gather: () => void;
  pet: (pan?: number) => void;
  treat: () => void;
  squeak: (pan?: number) => void;
  ballBounce: (pitchBoost?: number, pan?: number) => void;
  frisbeeWhoosh: (pan?: number) => void;
  frisbeeClack: (pitchBoost?: number, pan?: number) => void;
  duckBonk: (pitchBoost?: number, pan?: number) => void;
  quack: (pan?: number) => void;
  thud: () => void;
  uiClick: () => void;
  bark: (breed?: string, pan?: number) => void;
}

export interface PupperParkAudioEngine {
  init: () => void;
  syncState: () => void;
  resumeIfAllowed: () => void;
  updateAmbientBed: () => void;
  playAmbientParkEvent: () => void;
  playAmbientPreview: () => void;
  playThunderRumble: (intensity?: number) => void;
  sfx: PupperParkSfx;
}

/** Generate a seamless crossfaded stereo brown-noise buffer (decorrelated L/R for spatial warmth). */
function createStereoBrownBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.18), Math.floor(length * 0.12));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(length + fadeSamples);
    let lastOut = 0;
    for (let i = 0; i < raw.length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      raw[i] = lastOut * 2.35;
    }
    const out = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      out[i] = raw[i];
    }
    // Crossfade tail back into head for click-free infinite looping
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      out[i] = out[i] * t + raw[length + i] * (1 - t);
    }
  }
  return buffer;
}

/** Generate a seamless crossfaded stereo pink-noise buffer with subtle organic rain-patter breath. */
function createStereoPinkBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.15), Math.floor(length * 0.12));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(length + fadeSamples);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    const phaseOffset = ch * 1.37;
    for (let i = 0; i < raw.length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.052;
      b6 = white * 0.115926;
      const patter = 0.88 + 0.12 * Math.sin(i * 0.0007 + phaseOffset) * Math.cos(i * 0.0019 - phaseOffset);
      raw[i] = pink * patter;
    }
    const out = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      out[i] = raw[i];
    }
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      out[i] = out[i] * t + raw[length + i] * (1 - t);
    }
  }
  return buffer;
}

/** Generate a reusable crisp short noise buffer for organic transients (digs, crunches, whistle breath). */
function createShortNoiseBuffer(ctx: AudioContext, seconds = 0.65): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/** Generate a warm, open-air park stereo reverb impulse response (softly damped high frequencies). */
function createParkReverbImpulse(ctx: AudioContext, seconds = 1.45): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Gentle pre-delay swell + exponential open-air decay
      const attack = Math.min(1, i / (sampleRate * 0.018));
      const decay = Math.pow(1 - t, 2.85) * attack;
      const white = Math.random() * 2 - 1;
      // Progressive lowpass damping so tail feels cozy and grassy, never metallic
      const alpha = 0.28 - 0.18 * t;
      lp += alpha * (white - lp);
      data[i] = lp * decay * 0.95;
    }
  }
  return impulse;
}

export function createAudioEngine(hooks: AudioEngineHooks): PupperParkAudioEngine {
  let ctx: AudioContext | null = null;
  let graphInitialized = false;

  // Master & bus nodes
  let masterGain: GainNode | null = null;
  let sfxBus: GainNode | null = null;
  let sfxReverbBus: GainNode | null = null;
  let ambientBus: GainNode | null = null;
  let ambientReverbBus: GainNode | null = null;
  let reverbInput: GainNode | null = null;

  function getTargetSfxGain(): number {
    const rawVol = hooks.getSfxVolume ? hooks.getSfxVolume() : 1;
    return sfxVolumeToGain(rawVol, hooks.isSfxEnabled());
  }

  function getTargetAmbientGain(): number {
    const rawVol = hooks.getAmbientVolume ? hooks.getAmbientVolume() : 1;
    return sfxVolumeToGain(rawVol, hooks.isAmbientEnabled());
  }

  // Pre-generated reusable buffers
  let brownBuffer: AudioBuffer | null = null;
  let pinkBuffer: AudioBuffer | null = null;
  let shortNoiseBuffer: AudioBuffer | null = null;

  // Continuous ambient weather bed nodes
  let ambientBedGain: GainNode | null = null;
  let ambientBedFilter: BiquadFilterNode | null = null;
  let ambientBedLfo: OscillatorNode | null = null;
  let ambientBedLfoGain: GainNode | null = null;
  let rainBedGain: GainNode | null = null;
  let rainBedLowFilter: BiquadFilterNode | null = null;
  let rainBedHighFilter: BiquadFilterNode | null = null;

  // Voice throttling & musical combo state
  let lastCollectAt = 0;
  let collectComboStep = 0;
  let lastMagicCollectAt = 0;
  let magicVariationIdx = 0;
  let lastDigAt = 0;
  let lastDrinkAt = 0;
  let lastEatAt = 0;
  let petVariationIdx = 0;

  function createPanner(pan = 0): AudioNode {
    if (!ctx) throw new Error('AudioContext not initialized');
    const clamped = Math.max(-0.85, Math.min(0.85, Number(pan) || 0));
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.setValueAtTime(clamped, ctx.currentTime);
      return p;
    }
    return ctx.createGain();
  }

  /** Route a voice through optional stereo panning into SFX or Ambient bus + subtle reverb send. */
  function routeVoice(
    sourceNode: AudioNode,
    bus: 'sfx' | 'ambient',
    pan = 0,
    reverbSendAmt = 0
  ): void {
    if (!ctx || !sfxBus || !ambientBus) return;
    const targetBus = bus === 'sfx' ? sfxBus : ambientBus;
    const panner = createPanner(pan);
    sourceNode.connect(panner);
    panner.connect(targetBus);

    if (reverbSendAmt > 0 && reverbInput) {
      const send = ctx.createGain();
      send.gain.setValueAtTime(reverbSendAmt, ctx.currentTime);
      panner.connect(send);
      const revTarget = bus === 'sfx' ? (sfxReverbBus || reverbInput) : (ambientReverbBus || reverbInput);
      send.connect(revTarget);
    }
  }

  /** Play a warm harmonic tone (fundamental + optional soft overtone) at sample-accurate `startTime`. */
  function scheduleWarmTone(opts: {
    bus?: 'sfx' | 'ambient';
    freq: number;
    endFreq?: number;
    type?: OscillatorType;
    overtoneRatio?: number;
    overtoneGain?: number;
    overtoneType?: OscillatorType;
    startTime: number;
    attack?: number;
    duration: number;
    gain: number;
    pan?: number;
    reverb?: number;
    lowpassFreq?: number;
  }): void {
    if (!ctx) return;
    const bus = opts.bus || 'sfx';
    const start = Math.max(ctx.currentTime, opts.startTime);
    const attack = Math.max(0.004, opts.attack ?? 0.01);
    const dur = Math.max(attack + 0.02, opts.duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(opts.gain, start + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    let outNode: AudioNode = env;
    if (opts.lowpassFreq) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(opts.lowpassFreq, start);
      lp.Q.setValueAtTime(0.7, start);
      env.connect(lp);
      outNode = lp;
    }

    const osc = ctx.createOscillator();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, start);
    if (opts.endFreq && opts.endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(opts.endFreq, start + dur);
    }
    osc.connect(env);

    if (opts.overtoneRatio && opts.overtoneGain && opts.overtoneGain > 0) {
      const over = ctx.createOscillator();
      const overGain = ctx.createGain();
      over.type = opts.overtoneType || 'triangle';
      over.frequency.setValueAtTime(opts.freq * opts.overtoneRatio, start);
      if (opts.endFreq && opts.endFreq > 0) {
        over.frequency.exponentialRampToValueAtTime(opts.endFreq * opts.overtoneRatio, start + dur);
      }
      overGain.gain.setValueAtTime(opts.overtoneGain, start);
      over.connect(overGain);
      overGain.connect(env);
      over.start(start);
      over.stop(start + dur + 0.02);
    }

    routeVoice(outNode, bus, opts.pan ?? 0, opts.reverb ?? 0);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  /** Play a filtered noise burst using the pre-generated buffer (zero GC churn on main thread). */
  function scheduleNoiseBurst(opts: {
    bus?: 'sfx' | 'ambient';
    buffer?: AudioBuffer | null;
    startTime: number;
    duration: number;
    attack?: number;
    gain: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    Q?: number;
    pan?: number;
    reverb?: number;
  }): void {
    if (!ctx) return;
    const buf = opts.buffer || shortNoiseBuffer;
    if (!buf) return;
    const start = Math.max(ctx.currentTime, opts.startTime);
    const attack = Math.max(0.004, opts.attack ?? 0.012);
    const dur = Math.max(attack + 0.02, opts.duration);

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const maxOffset = Math.max(0, buf.duration - dur - 0.02);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.setValueAtTime(opts.freqStart, start);
    if (opts.freqEnd && opts.freqEnd > 0) {
      filter.frequency.exponentialRampToValueAtTime(opts.freqEnd, start + dur);
    }
    filter.Q.setValueAtTime(opts.Q ?? 1.0, start);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(opts.gain, start + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    src.connect(filter);
    filter.connect(env);
    routeVoice(env, opts.bus || 'sfx', opts.pan ?? 0, opts.reverb ?? 0);

    src.start(start, offset, dur + 0.03);
  }

  function ensureAudioGraph(): void {
    if (!ctx || graphInitialized) return;
    graphInitialized = true;
    try {
      const now = ctx.currentTime;

      // Master bus: gentle DynamicsCompressor -> masterGain -> destination
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, now);
      compressor.knee.setValueAtTime(18, now);
      compressor.ratio.setValueAtTime(4, now);
      compressor.attack.setValueAtTime(0.006, now);
      compressor.release.setValueAtTime(0.16, now);

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.95, now);

      const initSfxGain = getTargetSfxGain();
      const initAmbientGain = getTargetAmbientGain();
      sfxBus = ctx.createGain();
      sfxBus.gain.setValueAtTime(initSfxGain, now);

      ambientBus = ctx.createGain();
      ambientBus.gain.setValueAtTime(initAmbientGain, now);

      // Shared warm park stereo reverb (SFX and Ambient sends pass through dedicated reverb buses so volumes scale tails too)
      reverbInput = ctx.createGain();
      reverbInput.gain.setValueAtTime(1.0, now);
      sfxReverbBus = ctx.createGain();
      sfxReverbBus.gain.setValueAtTime(initSfxGain, now);
      sfxReverbBus.connect(reverbInput);
      ambientReverbBus = ctx.createGain();
      ambientReverbBus.gain.setValueAtTime(initAmbientGain, now);
      ambientReverbBus.connect(reverbInput);
      const convolver = ctx.createConvolver();
      convolver.buffer = createParkReverbImpulse(ctx, 1.45);
      const reverbReturn = ctx.createGain();
      reverbReturn.gain.setValueAtTime(0.42, now);

      reverbInput.connect(convolver);
      convolver.connect(reverbReturn);
      reverbReturn.connect(compressor);

      sfxBus.connect(compressor);
      ambientBus.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Pre-generate seamless reusable noise buffers once
      brownBuffer = createStereoBrownBuffer(ctx, 4.0);
      pinkBuffer = createStereoPinkBuffer(ctx, 3.0);
      shortNoiseBuffer = createShortNoiseBuffer(ctx, 0.7);

      // Continuous Ambient Layer 1: Stereo brown-noise breeze with LFO filter breathing
      const breezeSrc = ctx.createBufferSource();
      breezeSrc.buffer = brownBuffer;
      breezeSrc.loop = true;

      const breezeFilter = ctx.createBiquadFilter();
      breezeFilter.type = 'lowpass';
      breezeFilter.frequency.setValueAtTime(580, now);
      breezeFilter.Q.setValueAtTime(0.6, now);

      const breezeGain = ctx.createGain();
      breezeGain.gain.setValueAtTime(0.0001, now);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.11, now);
      lfoGain.gain.setValueAtTime(145, now);
      lfo.connect(lfoGain);
      lfoGain.connect(breezeFilter.frequency);

      breezeSrc.connect(breezeFilter);
      breezeFilter.connect(breezeGain);
      breezeGain.connect(ambientBus);
      breezeSrc.start();
      lfo.start();

      // Continuous Ambient Layer 2: Stereo pink-noise rain patter (warm body + crisp raindrop sheen)
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = pinkBuffer;
      rainSrc.loop = true;

      const rainLow = ctx.createBiquadFilter();
      rainLow.type = 'lowpass';
      rainLow.frequency.setValueAtTime(1080, now);
      rainLow.Q.setValueAtTime(0.55, now);

      const rainBodyGain = ctx.createGain();
      rainBodyGain.gain.setValueAtTime(0.78, now);

      const rainHigh = ctx.createBiquadFilter();
      rainHigh.type = 'bandpass';
      rainHigh.frequency.setValueAtTime(2700, now);
      rainHigh.Q.setValueAtTime(0.85, now);

      const rainSheenGain = ctx.createGain();
      rainSheenGain.gain.setValueAtTime(0.46, now);

      const rainMaster = ctx.createGain();
      rainMaster.gain.setValueAtTime(0.0001, now);

      rainSrc.connect(rainLow);
      rainLow.connect(rainBodyGain);
      rainBodyGain.connect(rainMaster);

      rainSrc.connect(rainHigh);
      rainHigh.connect(rainSheenGain);
      rainSheenGain.connect(rainMaster);

      rainMaster.connect(ambientBus);
      rainSrc.start();

      ambientBedFilter = breezeFilter;
      ambientBedGain = breezeGain;
      ambientBedLfo = lfo;
      ambientBedLfoGain = lfoGain;
      rainBedGain = rainMaster;
      rainBedLowFilter = rainLow;
      rainBedHighFilter = rainHigh;
    } catch {
      graphInitialized = false;
    }
  }

  function updateAmbientBed(): void {
    if (!ctx || !ambientBedGain || !ambientBedFilter) return;
    const now = ctx.currentTime;
    const targetSfxGain = getTargetSfxGain();
    if (sfxBus) {
      sfxBus.gain.setTargetAtTime(targetSfxGain, now, 0.03);
    }
    if (sfxReverbBus) {
      sfxReverbBus.gain.setTargetAtTime(targetSfxGain, now, 0.03);
    }
    if (document.hidden || !hooks.isAmbientEnabled()) {
      ambientBedGain.gain.setTargetAtTime(0.0001, now, 0.25);
      if (rainBedGain) {
        rainBedGain.gain.setTargetAtTime(0.0001, now, 0.25);
      }
      if (ambientBus) {
        ambientBus.gain.setTargetAtTime(0.0001, now, 0.22);
      }
      if (ambientReverbBus) {
        ambientReverbBus.gain.setTargetAtTime(0.0001, now, 0.22);
      }
      return;
    }

    const targetAmbientGain = getTargetAmbientGain();
    if (ambientBus) {
      ambientBus.gain.setTargetAtTime(targetAmbientGain, now, 0.06);
    }
    if (ambientReverbBus) {
      ambientReverbBus.gain.setTargetAtTime(targetAmbientGain, now, 0.06);
    }

    const cfg = getWeatherBedConfig(hooks.getWeatherId());
    ambientBedFilter.frequency.setTargetAtTime(cfg.breezeFreq, now, 0.8);
    ambientBedFilter.Q.setTargetAtTime(cfg.breezeQ, now, 0.8);
    ambientBedGain.gain.setTargetAtTime(cfg.breezeGain, now, 0.55);

    if (ambientBedLfo && ambientBedLfoGain) {
      ambientBedLfo.frequency.setTargetAtTime(cfg.lfoRate, now, 0.8);
      ambientBedLfoGain.gain.setTargetAtTime(cfg.lfoDepth, now, 0.8);
    }
    if (rainBedGain && rainBedLowFilter && rainBedHighFilter) {
      rainBedGain.gain.setTargetAtTime(cfg.rainGain, now, 0.65);
      rainBedLowFilter.frequency.setTargetAtTime(cfg.rainLowFreq, now, 0.8);
      rainBedHighFilter.frequency.setTargetAtTime(cfg.rainHighFreq, now, 0.8);
    }
  }

  function init(): void {
    if (!hooks.isSfxEnabled() && !hooks.isAmbientEnabled()) return;
    if (!ctx) {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextCtor) {
        ctx = new AudioContextCtor();
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().then(() => {
        ensureAudioGraph();
        updateAmbientBed();
      }).catch(() => {});
    } else if (ctx) {
      ensureAudioGraph();
      updateAmbientBed();
    }
  }

  function syncState(): void {
    if (!hooks.isSfxEnabled() && !hooks.isAmbientEnabled()) {
      updateAmbientBed();
      if (ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    } else {
      init();
      updateAmbientBed();
    }
  }

  function resumeIfAllowed(): void {
    if (!ctx) return;
    if (ctx.state === 'suspended' && (hooks.isSfxEnabled() || hooks.isAmbientEnabled())) {
      ctx.resume().then(() => updateAmbientBed()).catch(() => {});
    } else {
      updateAmbientBed();
    }
  }

  // ==================== AMBIENT WEATHER EVENTS ====================

  function playSongbirdCall(): void {
    if (!ctx || !hooks.isAmbientEnabled()) return;
    try {
      const now = ctx.currentTime;
      const pan = (Math.random() - 0.5) * 1.1;
      const species = Math.random();

      if (species < 0.45) {
        // Cheerful meadow songbird warble (2-4 sweet ascending/descending chirps)
        const notes = 2 + Math.floor(Math.random() * 3);
        const basePitch = 1900 + Math.random() * 850;
        let offset = 0;
        for (let i = 0; i < notes; i++) {
          const dur = 0.075 + Math.random() * 0.045;
          const p = basePitch * (1 + (Math.random() - 0.35) * 0.22);
          scheduleWarmTone({
            bus: 'ambient',
            freq: p,
            endFreq: p * (Math.random() > 0.4 ? 1.24 : 0.82),
            type: 'sine',
            startTime: now + offset,
            attack: 0.014,
            duration: dur,
            gain: 0.013,
            pan,
            reverb: 0.32
          });
          offset += dur + 0.045 + Math.random() * 0.05;
        }
      } else if (species < 0.78) {
        // Bright robin two-part musical trill
        const p1 = 2350 + Math.random() * 450;
        const p2 = p1 * 1.18;
        scheduleWarmTone({
          bus: 'ambient',
          freq: p1,
          endFreq: p2,
          type: 'sine',
          startTime: now,
          attack: 0.012,
          duration: 0.11,
          gain: 0.012,
          pan,
          reverb: 0.35
        });
        scheduleWarmTone({
          bus: 'ambient',
          freq: p2 * 0.96,
          endFreq: p1 * 0.92,
          type: 'sine',
          startTime: now + 0.14,
          attack: 0.014,
          duration: 0.15,
          gain: 0.011,
          pan,
          reverb: 0.38
        });
      } else {
        // Soft distant mourning dove coo (warm low woodwind-like double note)
        const base = 470 + Math.random() * 55;
        scheduleWarmTone({
          bus: 'ambient',
          freq: base * 0.92,
          endFreq: base * 1.06,
          type: 'sine',
          startTime: now,
          attack: 0.045,
          duration: 0.22,
          gain: 0.0095,
          pan,
          reverb: 0.45
        });
        scheduleWarmTone({
          bus: 'ambient',
          freq: base * 1.02,
          endFreq: base * 0.86,
          type: 'sine',
          startTime: now + 0.28,
          attack: 0.04,
          duration: 0.34,
          gain: 0.009,
          pan,
          reverb: 0.48
        });
      }
    } catch {
      // Ignore
    }
  }

  function playLeafRustle(): void {
    if (!ctx || !hooks.isAmbientEnabled()) return;
    try {
      const now = ctx.currentTime;
      const pan = (Math.random() - 0.5) * 1.1;
      scheduleNoiseBurst({
        bus: 'ambient',
        buffer: pinkBuffer,
        startTime: now,
        duration: 0.85 + Math.random() * 0.45,
        attack: 0.25,
        gain: 0.0095,
        filterType: 'bandpass',
        freqStart: 1350 + Math.random() * 450,
        freqEnd: 920 + Math.random() * 300,
        Q: 1.4,
        pan,
        reverb: 0.22
      });
    } catch {
      // Ignore
    }
  }

  function playDistantChime(): void {
    if (!ctx || !hooks.isAmbientEnabled()) return;
    try {
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      const freq = notes[Math.floor(Math.random() * notes.length)];
      const pan = (Math.random() - 0.5) * 0.9;
      scheduleWarmTone({
        bus: 'ambient',
        freq,
        type: 'sine',
        overtoneRatio: 2.0,
        overtoneGain: 0.14,
        overtoneType: 'sine',
        startTime: ctx.currentTime,
        attack: 0.024,
        duration: 0.95,
        gain: 0.0095,
        pan,
        reverb: 0.45
      });
    } catch {
      // Ignore
    }
  }

  function playRainDroplet(volumeScale = 1): void {
    if (!ctx || !hooks.isAmbientEnabled()) return;
    try {
      const now = ctx.currentTime;
      const pan = (Math.random() - 0.5) * 1.25;
      const style = Math.random();
      if (style < 0.65) {
        // Classic puddle plink (upward resonant pitch bend)
        const f = 560 + Math.random() * 440;
        scheduleWarmTone({
          bus: 'ambient',
          freq: f,
          endFreq: f * 1.48,
          type: 'sine',
          startTime: now,
          attack: 0.006,
          duration: 0.075,
          gain: 0.0075 * volumeScale,
          pan,
          reverb: 0.34
        });
      } else {
        // Soft leaf-tap double drip
        const f = 820 + Math.random() * 360;
        scheduleWarmTone({
          bus: 'ambient',
          freq: f,
          endFreq: f * 1.28,
          type: 'sine',
          startTime: now,
          attack: 0.005,
          duration: 0.055,
          gain: 0.0062 * volumeScale,
          pan,
          reverb: 0.28
        });
        scheduleWarmTone({
          bus: 'ambient',
          freq: f * 1.15,
          endFreq: f * 1.5,
          type: 'sine',
          startTime: now + 0.09 + Math.random() * 0.06,
          attack: 0.005,
          duration: 0.05,
          gain: 0.0046 * volumeScale,
          pan: Math.max(-0.7, Math.min(0.7, pan + (Math.random() - 0.5) * 0.25)),
          reverb: 0.28
        });
      }
    } catch {
      // Ignore
    }
  }

  function playWindGustSwell(strength = 1): void {
    if (!ctx || !hooks.isAmbientEnabled() || !brownBuffer) return;
    try {
      const now = ctx.currentTime;
      const dur = 1.9 + Math.random() * 0.9;
      const src = ctx.createBufferSource();
      src.buffer = brownBuffer;
      const offset = Math.random() * Math.max(0.1, brownBuffer.duration - dur - 0.1);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const lowF = 270 + Math.random() * 110;
      const peakF = (660 + Math.random() * 260) * Math.max(0.65, strength);
      filter.frequency.setValueAtTime(lowF, now);
      filter.frequency.exponentialRampToValueAtTime(peakF, now + dur * 0.42);
      filter.frequency.exponentialRampToValueAtTime(lowF * 0.9, now + dur);
      filter.Q.setValueAtTime(1.75 + Math.random() * 0.55, now);

      const env = ctx.createGain();
      const peakGain = 0.022 * strength;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peakGain, now + dur * 0.36);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(env);

      // Stereo sweeping pan from left->right or right->left!
      if (typeof ctx.createStereoPanner === 'function' && ambientBus) {
        const panner = ctx.createStereoPanner();
        const dir = Math.random() < 0.5 ? 1 : -1;
        panner.pan.setValueAtTime(-0.55 * dir, now);
        panner.pan.linearRampToValueAtTime(0.55 * dir, now + dur);
        env.connect(panner);
        panner.connect(ambientBus);
      } else {
        routeVoice(env, 'ambient', 0, 0.15);
      }

      src.start(now, offset, dur + 0.05);
    } catch {
      // Ignore
    }
  }

  function playWindChimeCluster(): void {
    if (!ctx || !hooks.isAmbientEnabled()) return;
    try {
      const pentatonic = [587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
      const count = 2 + Math.floor(Math.random() * 3);
      const now = ctx.currentTime;
      const basePan = (Math.random() - 0.5) * 0.7;
      for (let i = 0; i < count; i++) {
        const start = now + i * (0.12 + Math.random() * 0.12);
        const freq = pentatonic[Math.floor(Math.random() * pentatonic.length)];
        scheduleWarmTone({
          bus: 'ambient',
          freq,
          type: 'sine',
          overtoneRatio: 2.756, // Warm metallic/bamboo chime harmonic
          overtoneGain: 0.09,
          overtoneType: 'sine',
          startTime: start,
          attack: 0.018,
          duration: 1.15,
          gain: 0.0078,
          pan: Math.max(-0.7, Math.min(0.7, basePan + (i - 1) * 0.12)),
          reverb: 0.5
        });
      }
    } catch {
      // Ignore
    }
  }

  function playFrostSparkleChime(): void {
    if (!ctx || !hooks.isAmbientEnabled()) return;
    try {
      const crystalNotes = [1046.5, 1174.66, 1318.51, 1567.98, 1760];
      const now = ctx.currentTime;
      const count = Math.random() < 0.6 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const start = now + i * (0.21 + Math.random() * 0.14);
        const freq = crystalNotes[Math.floor(Math.random() * crystalNotes.length)];
        scheduleWarmTone({
          bus: 'ambient',
          freq,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.16,
          overtoneType: 'triangle',
          startTime: start,
          attack: 0.02,
          duration: 1.3,
          gain: 0.0062,
          pan: (Math.random() - 0.5) * 1.0,
          reverb: 0.55
        });
      }
    } catch {
      // Ignore
    }
  }

  function playCricketTrill(): void {
    if (!ctx || !hooks.isAmbientEnabled()) return;
    try {
      const now = ctx.currentTime;
      const pan = (Math.random() - 0.5) * 1.15;
      const freq = 3850 + Math.random() * 450;
      const pulses = 3 + (Math.random() < 0.4 ? 1 : 0);
      for (let i = 0; i < pulses; i++) {
        scheduleWarmTone({
          bus: 'ambient',
          freq,
          type: 'sine',
          startTime: now + i * 0.064,
          attack: 0.01,
          duration: 0.044,
          gain: 0.0065,
          pan,
          reverb: 0.25
        });
      }
    } catch {
      // Ignore
    }
  }

  function playDistantOwlHoot(): void {
    if (!ctx || !hooks.isAmbientEnabled()) return;
    try {
      const now = ctx.currentTime;
      const pan = (Math.random() - 0.5) * 1.0;
      const base = 365 + Math.random() * 40;
      // Classic gentle "hoo... hoo-hooo" silhouette
      scheduleWarmTone({
        bus: 'ambient',
        freq: base,
        endFreq: base * 0.94,
        type: 'sine',
        startTime: now,
        attack: 0.055,
        duration: 0.28,
        gain: 0.0085,
        pan,
        reverb: 0.55
      });
      scheduleWarmTone({
        bus: 'ambient',
        freq: base * 1.04,
        endFreq: base * 0.98,
        type: 'sine',
        startTime: now + 0.42,
        attack: 0.04,
        duration: 0.18,
        gain: 0.0072,
        pan,
        reverb: 0.55
      });
      scheduleWarmTone({
        bus: 'ambient',
        freq: base * 0.94,
        endFreq: base * 0.85,
        type: 'sine',
        startTime: now + 0.65,
        attack: 0.05,
        duration: 0.42,
        gain: 0.0082,
        pan,
        reverb: 0.6
      });
    } catch {
      // Ignore
    }
  }

  function playAuroraHarmonicPad(): void {
    if (!ctx || !hooks.isAmbientEnabled()) return;
    try {
      const now = ctx.currentTime;
      const chords = [
        [523.25, 659.25, 987.77], // C5, E5, B5
        [587.33, 880.0, 1174.66], // D5, A5, D6
        [493.88, 739.99, 987.77], // B4, F#5, B5
        [523.25, 783.99, 1174.66] // C5, G5, D6
      ];
      const chord = chords[Math.floor(Math.random() * chords.length)];
      const dur = 3.5 + Math.random() * 1.0;
      const pans = [-0.45, 0.05, 0.45];
      chord.forEach((freq, idx) => {
        scheduleWarmTone({
          bus: 'ambient',
          freq,
          endFreq: freq * (1 + (Math.random() - 0.5) * 0.007),
          type: idx === 2 ? 'triangle' : 'sine',
          startTime: now + idx * 0.16,
          attack: 1.15,
          duration: dur,
          gain: idx === 2 ? 0.0032 : 0.0046,
          pan: pans[idx] ?? 0,
          reverb: 0.62
        });
      });
    } catch {
      // Ignore
    }
  }

  function playThunderRumble(intensity = 1): void {
    if (!ctx || ctx.state !== 'running' || document.hidden || !hooks.isAmbientEnabled() || !brownBuffer) return;
    try {
      const now = ctx.currentTime;
      const clamped = Math.max(0.5, Math.min(1.3, intensity));
      const pan = (Math.random() - 0.5) * 0.7;

      // Stage 1: Distant muffled crack transient
      scheduleNoiseBurst({
        bus: 'ambient',
        buffer: pinkBuffer,
        startTime: now,
        duration: 0.34,
        attack: 0.015,
        gain: 0.048 * clamped,
        filterType: 'bandpass',
        freqStart: 540 + Math.random() * 160,
        freqEnd: 165,
        Q: 0.9,
        pan,
        reverb: 0.55
      });

      // Stage 2: Deep rolling stereo thunder rumble
      const dur = 2.2 + Math.random() * 0.9;
      const src = ctx.createBufferSource();
      src.buffer = brownBuffer;
      const offset = Math.random() * Math.max(0.1, brownBuffer.duration - dur - 0.1);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(290 + Math.random() * 90, now);
      filter.frequency.exponentialRampToValueAtTime(118, now + 0.48);
      filter.frequency.exponentialRampToValueAtTime(60, now + dur);

      const env = ctx.createGain();
      const peak = 0.16 * clamped;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.055);
      env.gain.exponentialRampToValueAtTime(peak * 0.44, now + 0.36);
      env.gain.linearRampToValueAtTime(peak * 0.7, now + 0.6);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(env);
      routeVoice(env, 'ambient', pan * 0.6, 0.45);
      src.start(now, offset, dur + 0.05);

      // Stage 3: Warm sub-bass boom
      scheduleWarmTone({
        bus: 'ambient',
        freq: 64,
        endFreq: 33,
        type: 'sine',
        startTime: now,
        attack: 0.055,
        duration: 1.45,
        gain: 0.062 * clamped,
        pan: 0,
        reverb: 0.2
      });
    } catch {
      // Ignore
    }
  }

  function playAmbientParkEvent(): void {
    if (!ctx || ctx.state !== 'running' || !hooks.isAmbientEnabled() || document.hidden) return;
    const wId = hooks.getWeatherId();
    const roll = Math.random();
    if (wId === 'sunny') {
      if (roll < 0.7) playSongbirdCall();
      else if (roll < 0.86) playLeafRustle();
      else playDistantChime();
    } else if (wId === 'windy') {
      if (roll < 0.56) playWindGustSwell(1);
      else if (roll < 0.84) playWindChimeCluster();
      else playLeafRustle();
    } else if (wId === 'rain') {
      playRainDroplet(1);
    } else if (wId === 'heavyRain') {
      playRainDroplet(0.75);
    } else if (wId === 'snow') {
      if (roll < 0.66) playFrostSparkleChime();
      else playWindGustSwell(0.42);
    } else if (wId === 'aurora') {
      if (roll < 0.62) playAuroraHarmonicPad();
      else playFrostSparkleChime();
    } else {
      // Cozy Twilight
      if (roll < 0.66) playCricketTrill();
      else if (roll < 0.82) playDistantOwlHoot();
      else playDistantChime();
    }
  }

  /** Plays a gentle signature preview sound matching the current weather when Ambient is toggled ON. */
  function playAmbientPreview(): void {
    if (!ctx || !hooks.isAmbientEnabled()) return;
    const wId = hooks.getWeatherId();
    if (wId === 'sunny') playSongbirdCall();
    else if (wId === 'windy') playWindChimeCluster();
    else if (wId === 'rain' || wId === 'heavyRain') playRainDroplet(1.1);
    else if (wId === 'snow') playFrostSparkleChime();
    else if (wId === 'aurora') playAuroraHarmonicPad();
    else playCricketTrill();
  }

  // ==================== SOUND EFFECTS (SFX) ====================

  function playBarkVoice(profile: BreedBarkProfile, startTime: number, pan: number, gainScale = 1): void {
    if (!ctx) return;
    const pitchJitter = 0.94 + Math.random() * 0.12;
    const f0 = profile.basePitch * pitchJitter;
    const dur = profile.duration;

    // 1. Expressive vocal pitch-contour oscillator through vocal formant bandpass
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    const formant = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0 * 0.82, startTime);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.32, startTime + dur * 0.26);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.72, startTime + dur);

    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(f0 * 0.5, startTime);
    subOsc.frequency.exponentialRampToValueAtTime(f0 * 0.62, startTime + dur * 0.26);
    subOsc.frequency.exponentialRampToValueAtTime(f0 * 0.42, startTime + dur);
    subGain.gain.setValueAtTime(profile.sizeClass === 'large' ? 0.55 : profile.sizeClass === 'medium' ? 0.35 : 0.15, startTime);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(profile.formantFreq * 0.9, startTime);
    formant.frequency.exponentialRampToValueAtTime(profile.formantFreq * 1.15, startTime + dur * 0.25);
    formant.frequency.exponentialRampToValueAtTime(profile.formantFreq * 0.78, startTime + dur);
    formant.Q.setValueAtTime(profile.formantQ, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.068 * gainScale, startTime + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(formant);
    subOsc.connect(subGain);
    subGain.connect(formant);
    formant.connect(env);
    routeVoice(env, 'sfx', pan, 0.14);

    osc.start(startTime);
    subOsc.start(startTime);
    osc.stop(startTime + dur + 0.02);
    subOsc.stop(startTime + dur + 0.02);

    // 2. Short organic breathy "huff" attack transient
    scheduleNoiseBurst({
      bus: 'sfx',
      startTime,
      duration: 0.045,
      attack: 0.008,
      gain: profile.breathGain * gainScale,
      filterType: 'bandpass',
      freqStart: profile.formantFreq * 1.1,
      freqEnd: profile.formantFreq * 0.7,
      Q: 1.4,
      pan,
      reverb: 0.1
    });
  }

  const sfx: PupperParkSfx = {
    collect: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      if (now - lastCollectAt < 0.042) return;
      if (now - lastCollectAt < 0.85) {
        collectComboStep = Math.min(COLLECT_COMBO_FREQS.length - 1, collectComboStep + 1);
      } else {
        collectComboStep = 0;
      }
      lastCollectAt = now;
      const freq = getCollectComboFreq(collectComboStep) * (0.992 + Math.random() * 0.016);
      // Warm wooden marimba pluck (fundamental + gentle 2nd harmonic)
      scheduleWarmTone({
        freq,
        type: 'sine',
        overtoneRatio: 2.0,
        overtoneGain: 0.14,
        overtoneType: 'triangle',
        startTime: now,
        attack: 0.006,
        duration: 0.14,
        gain: 0.042,
        pan,
        reverb: 0.16
      });
    },

    magicCollect: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      if (now - lastMagicCollectAt < 0.065) return;
      lastMagicCollectAt = now;
      const motifs = [
        [783.99, 1046.5, 1318.51], // G5 -> C6 -> E6
        [880.0, 1174.66, 1567.98], // A5 -> D6 -> G6
        [659.25, 987.77, 1318.51]  // E5 -> B5 -> E6
      ];
      const notes = motifs[magicVariationIdx % motifs.length];
      magicVariationIdx += 1;
      notes.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.18,
          overtoneType: 'triangle',
          startTime: now + idx * 0.055,
          attack: 0.008,
          duration: 0.19 + idx * 0.05,
          gain: 0.036 - idx * 0.004,
          pan: Math.max(-0.65, Math.min(0.65, pan + (idx - 1) * 0.08)),
          reverb: 0.34
        });
      });
    },

    dig: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      if (now - lastDigAt < 0.14) return;
      lastDigAt = now;
      // Cozy earthy paw-scratch + soft grass pop
      scheduleNoiseBurst({
        startTime: now,
        duration: 0.075,
        attack: 0.008,
        gain: 0.022,
        filterType: 'bandpass',
        freqStart: 620 + Math.random() * 220,
        freqEnd: 290,
        Q: 1.2,
        pan
      });
      scheduleWarmTone({
        freq: 175 + Math.random() * 30,
        endFreq: 105,
        type: 'sine',
        startTime: now + 0.015,
        attack: 0.005,
        duration: 0.065,
        gain: 0.024,
        pan
      });
    },

    luckyDig: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      const notes = [880, 1174.66, 1567.98];
      notes.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.22,
          overtoneType: 'triangle',
          startTime: now + idx * 0.05,
          attack: 0.007,
          duration: 0.22 + idx * 0.05,
          gain: 0.038,
          pan,
          reverb: 0.36
        });
      });
    },

    drink: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      if (now - lastDrinkAt < 0.35) return;
      lastDrinkAt = now;
      // Gentle delicate 2-droplet water-lap ripple
      const f1 = 440 + Math.random() * 90;
      scheduleWarmTone({
        freq: f1,
        endFreq: f1 * 1.42,
        type: 'sine',
        startTime: now,
        attack: 0.006,
        duration: 0.065,
        gain: 0.024,
        pan,
        reverb: 0.2
      });
      scheduleWarmTone({
        freq: f1 * 1.18,
        endFreq: f1 * 1.68,
        type: 'sine',
        startTime: now + 0.085,
        attack: 0.006,
        duration: 0.07,
        gain: 0.02,
        pan,
        reverb: 0.22
      });
    },

    slide: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Playful downward slide glide + joyful landing chime
      scheduleWarmTone({
        freq: 820,
        endFreq: 420,
        type: 'sine',
        overtoneRatio: 1.5,
        overtoneGain: 0.08,
        startTime: now,
        attack: 0.015,
        duration: 0.16,
        gain: 0.03,
        pan,
        reverb: 0.24
      });
      scheduleWarmTone({
        freq: 783.99,
        type: 'sine',
        overtoneRatio: 2.0,
        overtoneGain: 0.14,
        startTime: now + 0.12,
        attack: 0.008,
        duration: 0.16,
        gain: 0.034,
        pan,
        reverb: 0.28
      });
      scheduleWarmTone({
        freq: 1046.5,
        type: 'sine',
        overtoneRatio: 2.0,
        overtoneGain: 0.14,
        startTime: now + 0.18,
        attack: 0.008,
        duration: 0.22,
        gain: 0.032,
        pan,
        reverb: 0.32
      });
    },

    eat: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      if (now - lastEatAt < 0.18) return;
      lastEatAt = now;
      // Crisp cute two-bite biscuit crunch
      for (let i = 0; i < 2; i++) {
        scheduleNoiseBurst({
          startTime: now + i * 0.075,
          duration: 0.048,
          attack: 0.005,
          gain: 0.024 - i * 0.004,
          filterType: 'bandpass',
          freqStart: 1600 + i * 240 + Math.random() * 200,
          freqEnd: 900,
          Q: 1.6,
          pan
        });
      }
    },

    levelUp: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Uplifting C5 -> E5 -> G5 -> C6 warm fanfare
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'triangle',
          overtoneRatio: 2.0,
          overtoneGain: 0.16,
          overtoneType: 'sine',
          startTime: now + idx * 0.072,
          attack: 0.009,
          duration: idx === notes.length - 1 ? 0.36 : 0.18,
          gain: 0.044,
          pan,
          reverb: 0.34,
          lowpassFreq: 3800
        });
      });
    },

    treasure: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Lush harp glissando into shimmering C-major-9th chest-open chord
      const gliss = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
      gliss.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.2,
          overtoneType: 'triangle',
          startTime: now + idx * 0.058,
          attack: 0.01,
          duration: 0.45 + idx * 0.06,
          gain: 0.042,
          pan: -0.35 + (idx / (gliss.length - 1)) * 0.7,
          reverb: 0.48
        });
      });
    },

    goalClaim: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      const notes = [659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.15,
          startTime: now + idx * 0.055,
          attack: 0.008,
          duration: 0.24 + idx * 0.04,
          gain: 0.042,
          pan: (idx - 1.5) * 0.12,
          reverb: 0.32
        });
      });
    },

    upgrade: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Warm tactile marimba + bell upward chord (C5 -> G5 -> C6)
      const notes = [523.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.16,
          overtoneType: 'triangle',
          startTime: now + idx * 0.068,
          attack: 0.008,
          duration: 0.2 + idx * 0.05,
          gain: 0.042,
          pan: (idx - 1) * 0.14,
          reverb: 0.26
        });
      });
    },

    expansionBuild: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Soft earth-swell hum + shimmering warm fifth anticipation chord (C4 -> G4 -> D5)
      scheduleWarmTone({
        freq: 130.81,
        endFreq: 196.0,
        type: 'sine',
        startTime: now,
        attack: 0.18,
        duration: 0.85,
        gain: 0.048,
        reverb: 0.35
      });
      [261.63, 392.0, 587.33].forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.15,
          overtoneType: 'triangle',
          startTime: now + 0.08 + idx * 0.14,
          attack: 0.05,
          duration: 0.62,
          gain: 0.026,
          pan: (idx - 1) * 0.22,
          reverb: 0.45
        });
      });
    },

    expansionTilePop: (stepIndex = 0, pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Climbing C-major pentatonic marimba pop as the outer tiles rise into place
      const scaleNotes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
      const idx = Math.max(0, Math.min(scaleNotes.length - 1, Math.floor(stepIndex)));
      const freq = scaleNotes[idx];
      const isKeystone = idx >= scaleNotes.length - 1;
      scheduleWarmTone({
        freq: isKeystone ? 164.81 : 220 + idx * 14,
        endFreq: isKeystone ? 110.0 : 145 + idx * 10,
        type: 'sine',
        startTime: now,
        attack: 0.005,
        duration: isKeystone ? 0.24 : 0.12,
        gain: isKeystone ? 0.052 : 0.024,
        pan: pan * 0.65,
        reverb: 0.18
      });
      scheduleWarmTone({
        freq,
        type: 'sine',
        overtoneRatio: 2.0,
        overtoneGain: isKeystone ? 0.24 : 0.16,
        overtoneType: 'triangle',
        startTime: now + 0.015,
        attack: 0.006,
        duration: isKeystone ? 0.42 : 0.22,
        gain: isKeystone ? 0.048 : 0.032,
        pan: pan * 0.75,
        reverb: isKeystone ? 0.48 : 0.30
      });
    },

    expansionFanfare: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Warm celebratory storybook fanfare: rich Cmaj9 swell + sparkling celesta glissando
      const padNotes = [261.63, 329.63, 392.0, 493.88, 587.33];
      padNotes.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'triangle',
          overtoneRatio: 2.0,
          overtoneGain: 0.12,
          overtoneType: 'sine',
          startTime: now + idx * 0.04,
          attack: 0.04,
          duration: 1.15,
          gain: 0.026,
          pan: -0.35 + (idx / (padNotes.length - 1)) * 0.7,
          reverb: 0.56
        });
      });
      const sparkleNotes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
      sparkleNotes.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.22,
          overtoneType: 'triangle',
          startTime: now + 0.12 + idx * 0.072,
          attack: 0.008,
          duration: 0.36 + idx * 0.08,
          gain: 0.042 - idx * 0.0025,
          pan: -0.45 + (idx / (sparkleNotes.length - 1)) * 0.9,
          reverb: 0.58
        });
      });
    },

    prestigeAscend: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Deep celestial warm swell + ascending starlight harp spiral (C4 -> G4 -> B4 -> D5 -> G5 -> B5)
      scheduleWarmTone({
        freq: 130.81,
        endFreq: 196.0,
        type: 'sine',
        startTime: now,
        attack: 0.35,
        duration: 1.75,
        gain: 0.052,
        reverb: 0.6
      });
      scheduleWarmTone({
        freq: 196.0,
        endFreq: 261.63,
        type: 'triangle',
        startTime: now + 0.15,
        attack: 0.3,
        duration: 1.55,
        gain: 0.026,
        reverb: 0.58
      });
      const spiral = [261.63, 392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
      spiral.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.22,
          overtoneType: 'triangle',
          startTime: now + 0.12 + idx * 0.2,
          attack: 0.025,
          duration: 0.65,
          gain: 0.028,
          pan: Math.sin(idx * 1.1) * 0.55,
          reverb: 0.62
        });
      });
    },

    prestigeApex: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Luminous harmonic starlight buildup converging into the golden supernova flash
      const climb = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
      climb.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.24,
          overtoneType: 'triangle',
          startTime: now + idx * 0.19,
          attack: 0.02,
          duration: 0.58 + idx * 0.06,
          gain: 0.026 + idx * 0.0025,
          pan: -0.42 + (idx / (climb.length - 1)) * 0.84,
          reverb: 0.66
        });
      });
      // Golden shimmer crest right at flash apex (~1.55s after apexStart)
      scheduleWarmTone({
        freq: 261.63,
        endFreq: 523.25,
        type: 'triangle',
        startTime: now + 1.1,
        attack: 0.25,
        duration: 0.7,
        gain: 0.044,
        reverb: 0.68
      });
    },

    prestigeFanfare: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Grand Star Park Rebirth Fanfare: resonant bass bloom + majestic warm Cmaj9 chord + double celesta shimmer
      scheduleWarmTone({
        freq: 130.81,
        type: 'sine',
        startTime: now,
        attack: 0.03,
        duration: 1.65,
        gain: 0.06,
        reverb: 0.55
      });
      const grandChord = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
      grandChord.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'triangle',
          overtoneRatio: 2.0,
          overtoneGain: 0.16,
          overtoneType: 'sine',
          startTime: now + idx * 0.035,
          attack: 0.035,
          duration: 1.5,
          gain: 0.028,
          pan: -0.45 + (idx / (grandChord.length - 1)) * 0.9,
          reverb: 0.64
        });
      });
      const cascade = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98, 2093.0, 2637.02];
      cascade.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.26,
          overtoneType: 'triangle',
          startTime: now + 0.14 + idx * 0.075,
          attack: 0.008,
          duration: 0.44 + idx * 0.08,
          gain: 0.044 - idx * 0.0022,
          pan: -0.5 + (idx / (cascade.length - 1)) * 1.0,
          reverb: 0.68
        });
      });
    },

    shiny: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Dazzling 5-note celesta starlight arpeggio with wide stereo sparkle
      const notes = [783.99, 1046.5, 1318.51, 1567.98, 2093.0];
      notes.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.22,
          overtoneType: 'triangle',
          startTime: now + idx * 0.068,
          attack: 0.009,
          duration: 0.32 + idx * 0.08,
          gain: 0.046 - idx * 0.003,
          pan: -0.4 + (idx / (notes.length - 1)) * 0.8,
          reverb: 0.52
        });
      });
    },

    gather: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Authentic breathy two-tone park whistle (rising call + bright trill)
      scheduleWarmTone({
        freq: 1120,
        endFreq: 1620,
        type: 'sine',
        startTime: now,
        attack: 0.02,
        duration: 0.17,
        gain: 0.036,
        reverb: 0.34
      });
      scheduleWarmTone({
        freq: 1560,
        endFreq: 1920,
        type: 'sine',
        startTime: now + 0.16,
        attack: 0.018,
        duration: 0.22,
        gain: 0.04,
        reverb: 0.38
      });
      // Soft airy whistle breath layer
      scheduleNoiseBurst({
        startTime: now,
        duration: 0.34,
        attack: 0.03,
        gain: 0.011,
        filterType: 'bandpass',
        freqStart: 1500,
        freqEnd: 2100,
        Q: 4.5,
        reverb: 0.28
      });
    },

    pet: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // 3 tender harp/music-box double-pluck variations
      const pairs = [
        [659.25, 880.0],  // E5 -> A5
        [783.99, 1046.5], // G5 -> C6
        [587.33, 880.0]   // D5 -> A5
      ];
      const [f1, f2] = pairs[petVariationIdx % pairs.length];
      petVariationIdx += 1;
      scheduleWarmTone({
        freq: f1,
        type: 'sine',
        overtoneRatio: 2.0,
        overtoneGain: 0.12,
        startTime: now,
        attack: 0.008,
        duration: 0.13,
        gain: 0.036,
        pan,
        reverb: 0.26
      });
      scheduleWarmTone({
        freq: f2,
        type: 'sine',
        overtoneRatio: 2.0,
        overtoneGain: 0.14,
        startTime: now + 0.062,
        attack: 0.008,
        duration: 0.19,
        gain: 0.038,
        pan,
        reverb: 0.3
      });
    },

    treat: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Festive bubbly treat-toss burst
      const notes = [659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        scheduleWarmTone({
          freq: f,
          endFreq: f * 1.03,
          type: 'sine',
          overtoneRatio: 2.0,
          overtoneGain: 0.15,
          startTime: now + idx * 0.065,
          attack: 0.008,
          duration: 0.22,
          gain: 0.045,
          pan: (idx - 1) * 0.18,
          reverb: 0.3
        });
      });
    },

    squeak: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Playful pitch-bent plush-ball squeeze ("eeek-eek!")
      const jitter = 0.95 + Math.random() * 0.1;
      scheduleWarmTone({
        freq: 1120 * jitter,
        endFreq: 1460 * jitter,
        type: 'triangle',
        startTime: now,
        attack: 0.008,
        duration: 0.075,
        gain: 0.034,
        pan,
        lowpassFreq: 2800
      });
      scheduleWarmTone({
        freq: 1320 * jitter,
        endFreq: 960 * jitter,
        type: 'triangle',
        startTime: now + 0.068,
        attack: 0.008,
        duration: 0.085,
        gain: 0.03,
        pan,
        lowpassFreq: 2600
      });
    },

    ballBounce: (pitchBoost = 0, pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      const boost = Math.min(4, Math.max(0, pitchBoost));
      const base = 260 + boost * 48;
      // Hollow rubber-ball "pock!" (pitch drop + crisp felt pop)
      scheduleWarmTone({
        freq: base * 1.38,
        endFreq: base * 0.72,
        type: 'sine',
        startTime: now,
        attack: 0.004,
        duration: 0.085,
        gain: 0.04,
        pan,
        reverb: 0.12
      });
      scheduleWarmTone({
        freq: base * 2.1,
        endFreq: base * 1.4,
        type: 'triangle',
        startTime: now,
        attack: 0.004,
        duration: 0.04,
        gain: 0.018,
        pan
      });
    },

    frisbeeWhoosh: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Crisp airy spinning-disc throw ("zwoosh-flick!")
      scheduleNoiseBurst({
        startTime: now,
        duration: 0.19,
        attack: 0.025,
        gain: 0.028,
        filterType: 'bandpass',
        freqStart: 780,
        freqEnd: 2250,
        Q: 2.2,
        pan,
        reverb: 0.22
      });
      scheduleWarmTone({
        freq: 520,
        endFreq: 860,
        type: 'sine',
        startTime: now + 0.01,
        attack: 0.012,
        duration: 0.11,
        gain: 0.022,
        pan,
        reverb: 0.18
      });
    },

    frisbeeClack: (pitchBoost = 0, pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      const boost = Math.min(4, Math.max(0, pitchBoost));
      const f = 540 + boost * 44;
      // Hollow plastic disc bounce clack
      scheduleWarmTone({
        freq: f * 1.25,
        endFreq: f * 0.85,
        type: 'triangle',
        overtoneRatio: 2.4,
        overtoneGain: 0.22,
        startTime: now,
        attack: 0.004,
        duration: 0.06,
        gain: 0.032,
        pan,
        lowpassFreq: 2900
      });
      scheduleNoiseBurst({
        startTime: now,
        duration: 0.028,
        attack: 0.003,
        gain: 0.016,
        filterType: 'bandpass',
        freqStart: 1900,
        freqEnd: 1200,
        Q: 1.8,
        pan
      });
    },

    duckBonk: (pitchBoost = 0, pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      const boost = Math.min(4, Math.max(0, pitchBoost));
      const f = 430 + boost * 32;
      // Formant-filtered comical rubber-duck bonk
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.18, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.84, now + 0.11);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1120 + boost * 60, now);
      filter.Q.setValueAtTime(3.2, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.044, now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(filter);
      filter.connect(env);
      routeVoice(env, 'sfx', pan, 0.14);
      osc.start(now);
      osc.stop(now + 0.14);
    },

    quack: (pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Expressive dual-formant nasal rubber-duck "quack-quack!"
      const playSingleQuack = (start: number, baseFreq: number, dur: number, gainPeak: number) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const f1 = ctx.createBiquadFilter();
        const f2 = ctx.createBiquadFilter();
        const env = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(baseFreq * 1.14, start);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.86, start + dur);

        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(760, start);
        f1.frequency.exponentialRampToValueAtTime(620, start + dur);
        f1.Q.setValueAtTime(3.4, start);

        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(1620, start);
        f2.frequency.exponentialRampToValueAtTime(1280, start + dur);
        f2.Q.setValueAtTime(3.8, start);

        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(gainPeak, start + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        osc.connect(f1);
        osc.connect(f2);
        f1.connect(env);
        f2.connect(env);
        routeVoice(env, 'sfx', pan, 0.16);

        osc.start(start);
        osc.stop(start + dur + 0.02);
      };
      const jitter = 0.96 + Math.random() * 0.08;
      playSingleQuack(now, 390 * jitter, 0.095, 0.048);
      playSingleQuack(now + 0.09, 340 * jitter, 0.125, 0.042);
    },

    thud: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Warm muted wooden low bump (never harsh square wave)
      scheduleWarmTone({
        freq: 195,
        endFreq: 122,
        type: 'triangle',
        startTime: now,
        attack: 0.006,
        duration: 0.11,
        gain: 0.045,
        lowpassFreq: 480
      });
      scheduleWarmTone({
        freq: 138,
        endFreq: 94,
        type: 'sine',
        startTime: now + 0.055,
        attack: 0.006,
        duration: 0.12,
        gain: 0.038
      });
    },

    uiClick: () => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      const now = ctx.currentTime;
      // Tactile warm soft woodblock pop for settings & UI controls
      scheduleWarmTone({
        freq: 620,
        endFreq: 480,
        type: 'sine',
        overtoneRatio: 1.5,
        overtoneGain: 0.1,
        startTime: now,
        attack: 0.004,
        duration: 0.06,
        gain: 0.032
      });
    },

    bark: (breed = 'aussie', pan = 0) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      try {
        const now = ctx.currentTime;
        const profile = getBreedBarkProfile(breed);
        playBarkVoice(profile, now, pan, 1.0);
        // Occasional adorable rapid double-bark ("Arf-arf!")
        if (Math.random() < profile.doubleChance) {
          playBarkVoice(profile, now + profile.duration * 0.92 + 0.03, pan, 0.78);
        }
      } catch {
        // Ignore
      }
    },

    swimSplash: (pan = 0, intensity = 1) => {
      if (!hooks.isSfxEnabled() || !ctx) return;
      try {
        const now = ctx.currentTime;
        const amp = Math.max(0.35, Math.min(1.2, intensity));
        // Soft water splash swoosh (filtered white/pink noise burst)
        scheduleNoiseBurst({
          startTime: now,
          duration: 0.24 * amp,
          attack: 0.014,
          gain: 0.034 * amp,
          filterType: 'bandpass',
          freqStart: 1250,
          freqEnd: 580,
          Q: 1.35,
          pan,
          reverb: 0.28
        });
        // Two playful rising water droplet plops
        const base = 420 + Math.random() * 90;
        scheduleWarmTone({
          freq: base,
          endFreq: base * 1.62,
          type: 'sine',
          startTime: now + 0.025,
          attack: 0.008,
          duration: 0.09,
          gain: 0.028 * amp,
          pan: Math.max(-0.65, Math.min(0.65, pan - 0.08)),
          reverb: 0.26
        });
        scheduleWarmTone({
          freq: base * 1.28,
          endFreq: base * 1.95,
          type: 'sine',
          startTime: now + 0.095,
          attack: 0.008,
          duration: 0.085,
          gain: 0.022 * amp,
          pan: Math.max(-0.65, Math.min(0.65, pan + 0.08)),
          reverb: 0.26
        });
      } catch {
        // Ignore
      }
    }
  };

  return {
    init,
    syncState,
    resumeIfAllowed,
    updateAmbientBed,
    playAmbientParkEvent,
    playAmbientPreview,
    playThunderRumble,
    sfx
  };
}
