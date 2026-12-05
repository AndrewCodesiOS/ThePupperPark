import { describe, expect, it } from 'vitest';
import {
  BASE_TREASURE_CHANCE,
  BREED_BY_KEY,
  BREED_LIST,
  BREED_TIER_TABS,
  type BreedTier,
  type BreedWeatherId,
  getBreedPackWeatherAuras,
  getBreedWeatherAffinities,
  getMatchingPackWeatherAura,
  getMatchingWeatherAffinity,
  weatherMatchesAffinity
} from '../breeds';

const VALID_TIERS = new Set<BreedTier>(['small', 'working', 'athletic', 'giant']);
const VALID_WEATHERS = new Set<BreedWeatherId>([
  'sunny',
  'windy',
  'rain',
  'heavyRain',
  'twilight',
  'snow',
  'aurora'
]);

describe('Breed Catalog & Weather Affinity Integrity', () => {
  it('defines 40 unique breeds cleanly balanced across all 4 tiers with valid ranks and lookup map', () => {
    expect(BREED_LIST).toHaveLength(40);
    expect(BREED_TIER_TABS.map(t => t.id)).toEqual(['all', 'small', 'working', 'athletic', 'giant']);

    const keys = new Set<string>();
    const ranks = new Set<number>();
    const tierCounts: Record<BreedTier, number> = {
      small: 0,
      working: 0,
      athletic: 0,
      giant: 0
    };

    for (const breed of BREED_LIST) {
      expect(keys.has(breed.key), `Duplicate breed key: ${breed.key}`).toBe(false);
      keys.add(breed.key);

      expect(ranks.has(breed.rank), `Duplicate breed rank: ${breed.rank}`).toBe(false);
      ranks.add(breed.rank);

      expect(VALID_TIERS.has(breed.tier)).toBe(true);
      tierCounts[breed.tier] += 1;

      expect(BREED_BY_KEY[breed.key]).toBe(breed);
      expect(breed.name.trim().length).toBeGreaterThan(0);
      expect(breed.shortLabel.trim().length).toBeGreaterThan(0);
      expect(breed.role.trim().length).toBeGreaterThan(0);
      expect(breed.trait.name.trim().length).toBeGreaterThan(0);
      expect(breed.trait.summary.trim().length).toBeGreaterThan(0);
    }

    expect(tierCounts).toEqual({
      small: 10,
      working: 10,
      athletic: 10,
      giant: 10
    });
    expect(Object.keys(BREED_BY_KEY)).toHaveLength(40);
  });

  it('enforces finite, positive economy and gameplay stats with cost <= priceCap on every breed', () => {
    for (const breed of BREED_LIST) {
      expect(Number.isFinite(breed.cost) && breed.cost > 0).toBe(true);
      expect(Number.isFinite(breed.costMult) && breed.costMult >= 1).toBe(true);
      expect(Number.isFinite(breed.priceCap) && breed.priceCap >= breed.cost).toBe(true);
      expect(Number.isFinite(breed.walkMult) && breed.walkMult > 0).toBe(true);
      expect(Number.isFinite(breed.digSec) && breed.digSec > 0).toBe(true);
      expect(Number.isFinite(breed.payoutMult) && breed.payoutMult > 0).toBe(true);
      expect(Number.isFinite(breed.scalingMult) && breed.scalingMult > 0).toBe(true);
      expect(Number.isFinite(breed.xpMult) && breed.xpMult > 0).toBe(true);
      expect(Number.isFinite(breed.magicBonus) && breed.magicBonus >= 0).toBe(true);
      expect(Number.isFinite(breed.treasureChance) && breed.treasureChance >= BASE_TREASURE_CHANCE).toBe(true);
      expect(Number.isFinite(breed.barkPitch) && breed.barkPitch > 0).toBe(true);
      expect(breed.highlights).toHaveLength(4);

      for (const aff of getBreedWeatherAffinities(breed.trait)) {
        expect(VALID_WEATHERS.has(aff.weather)).toBe(true);
      }
      for (const aura of getBreedPackWeatherAuras(breed.trait)) {
        expect(VALID_WEATHERS.has(aura.weather)).toBe(true);
      }
    }
  });

  it('matches rain affinities during heavyRain and twilight affinities during aurora', () => {
    expect(weatherMatchesAffinity('sunny', 'sunny')).toBe(true);
    expect(weatherMatchesAffinity('sunny', 'rain')).toBe(false);
    expect(weatherMatchesAffinity('rain', 'rain')).toBe(true);
    expect(weatherMatchesAffinity('rain', 'heavyRain')).toBe(true);
    expect(weatherMatchesAffinity('heavyRain', 'rain')).toBe(false);
    expect(weatherMatchesAffinity('twilight', 'twilight')).toBe(true);
    expect(weatherMatchesAffinity('twilight', 'aurora')).toBe(true);
    expect(weatherMatchesAffinity('aurora', 'twilight')).toBe(false);

    const labrador = BREED_BY_KEY.labrador;
    expect(getMatchingWeatherAffinity(labrador.trait, 'heavyRain')?.weather).toBe('rain');
    expect(getMatchingPackWeatherAura(labrador.trait, 'heavyRain')?.paceBonus).toBeGreaterThan(0);
    expect(getMatchingWeatherAffinity(labrador.trait, 'sunny')).toBeNull();

    const husky = BREED_BY_KEY.husky;
    expect(getMatchingWeatherAffinity(husky.trait, 'aurora')?.weather).toBe('twilight');
    expect(getMatchingWeatherAffinity(husky.trait, 'snow')?.weather).toBe('snow');
    expect(getMatchingPackWeatherAura(husky.trait, 'aurora')?.weather).toBe('twilight');
  });
});
