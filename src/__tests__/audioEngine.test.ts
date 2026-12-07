import { describe, it, expect } from 'vitest';
import {
  COLLECT_COMBO_FREQS,
  computeStereoPan,
  getBreedBarkProfile,
  getCollectComboFreq,
  getWeatherBedConfig,
  normalizeSfxVolume,
  sfxVolumeToGain
} from '../audioEngine';
import type { WeatherId } from '../weather';

describe('PupperPark Audio Engine Helpers', () => {
  it('computes bounded stereo panning smoothly across viewport width', () => {
    expect(computeStereoPan(500, 1000, 0.55)).toBeCloseTo(0, 6);
    expect(computeStereoPan(0, 1000, 0.55)).toBeCloseTo(-0.55, 6);
    expect(computeStereoPan(1000, 1000, 0.55)).toBeCloseTo(0.55, 6);
    expect(computeStereoPan(-200, 1000, 0.55)).toBeCloseTo(-0.55, 6);
    expect(computeStereoPan(1500, 1000, 0.55)).toBeCloseTo(0.55, 6);
    expect(computeStereoPan(100, 0, 0.55)).toBe(0);
  });

  it('climbs harmoniously through the C-major pentatonic bone pickup combo scale and clamps cleanly', () => {
    for (let i = 1; i < COLLECT_COMBO_FREQS.length; i++) {
      expect(getCollectComboFreq(i)).toBeGreaterThan(getCollectComboFreq(i - 1));
    }
    expect(getCollectComboFreq(-2)).toBe(COLLECT_COMBO_FREQS[0]);
    expect(getCollectComboFreq(999)).toBe(COLLECT_COMBO_FREQS[COLLECT_COMBO_FREQS.length - 1]);
  });

  it('assigns distinct vocal timbre profiles to toy, medium, and large dog breeds', () => {
    const toy = getBreedBarkProfile('chihuahua');
    const medium = getBreedBarkProfile('aussie');
    const large = getBreedBarkProfile('greatDane');

    expect(toy.sizeClass).toBe('toy');
    expect(medium.sizeClass).toBe('medium');
    expect(large.sizeClass).toBe('large');

    expect(toy.basePitch).toBeGreaterThan(medium.basePitch);
    expect(medium.basePitch).toBeGreaterThan(large.basePitch);
    expect(large.duration).toBeGreaterThan(toy.duration);
    expect(toy.doubleChance).toBeGreaterThan(large.doubleChance);
  });

  it('provides distinct valid stereo ambient bed mixes for every weather type', () => {
    const weathers: WeatherId[] = ['sunny', 'windy', 'rain', 'heavyRain', 'twilight', 'snow', 'aurora'];
    for (const w of weathers) {
      const cfg = getWeatherBedConfig(w);
      expect(cfg.breezeGain).toBeGreaterThan(0);
      expect(cfg.breezeFreq).toBeGreaterThan(100);
      expect(cfg.rainGain).toBeGreaterThan(0);
    }

    const rain = getWeatherBedConfig('rain');
    const heavyRain = getWeatherBedConfig('heavyRain');
    const sunny = getWeatherBedConfig('sunny');
    const windy = getWeatherBedConfig('windy');

    expect(heavyRain.rainGain).toBeGreaterThan(rain.rainGain);
    expect(rain.rainGain).toBeGreaterThan(sunny.rainGain * 10);
    expect(windy.breezeGain).toBeGreaterThan(sunny.breezeGain);
  });

  it('normalizes SFX volume cleanly and maps it to a smooth monotonic Web Audio gain curve', () => {
    expect(normalizeSfxVolume(undefined)).toBe(1);
    expect(normalizeSfxVolume(Number.NaN)).toBe(1);
    expect(normalizeSfxVolume(-0.4)).toBe(0);
    expect(normalizeSfxVolume(1.8)).toBe(1);
    expect(normalizeSfxVolume(0.654)).toBe(0.65);

    expect(sfxVolumeToGain(1, false)).toBeCloseTo(0.0001, 6);
    expect(sfxVolumeToGain(0, true)).toBeCloseTo(0.0001, 6);
    expect(sfxVolumeToGain(1, true)).toBeCloseTo(1, 6);
    const quarter = sfxVolumeToGain(0.25, true);
    const half = sfxVolumeToGain(0.5, true);
    const threeQuarters = sfxVolumeToGain(0.75, true);
    expect(quarter).toBeGreaterThan(0.0001);
    expect(half).toBeGreaterThan(quarter);
    expect(threeQuarters).toBeGreaterThan(half);
    expect(threeQuarters).toBeLessThan(1);
  });
});

