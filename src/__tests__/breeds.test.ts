import { describe, expect, it } from 'vitest';
import {
  BASE_TREASURE_CHANCE,
  BREED_BY_KEY,
  BREED_LIST,
  BREED_TIER_TABS,
  type BreedRoleTag,
  type BreedTier,
  type BreedWeatherId,
  estimateBreedSoloRates,
  getBreedPackWeatherAuras,
  getBreedWeatherAffinities,
  getMatchingPackWeatherAura,
  getMatchingWeatherAffinity,
  weatherMatchesAffinity
} from '../breeds';

const VALID_TIERS = new Set<BreedTier>(['small', 'working', 'athletic', 'giant']);
const VALID_ROLES = new Set<BreedRoleTag>([
  'Sprinter',
  'Prospector',
  'Mage',
  'Heavy Digger',
  'Lucky Striker',
  'Mentor',
  'Idle Earner',
  'Support'
]);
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
  it('defines 40 unique breeds cleanly balanced across all 4 tiers with valid ranks, roles, and lookup map', () => {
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
      expect(VALID_ROLES.has(breed.roleTag)).toBe(true);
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

  it('enforces compressed payout and widened speed/dig/XP stat ranges with cost <= priceCap on every breed', () => {
    for (const breed of BREED_LIST) {
      expect(Number.isFinite(breed.cost) && breed.cost > 0).toBe(true);
      expect(Number.isFinite(breed.costMult) && breed.costMult >= 1).toBe(true);
      expect(Number.isFinite(breed.priceCap) && breed.priceCap >= breed.cost).toBe(true);
      expect(breed.payoutMult).toBeGreaterThanOrEqual(0.90);
      expect(breed.payoutMult).toBeLessThanOrEqual(2.50);
      expect(breed.digSec).toBeGreaterThanOrEqual(0.90);
      expect(breed.digSec).toBeLessThanOrEqual(2.00);
      expect(breed.walkMult).toBeGreaterThanOrEqual(0.70);
      expect(breed.walkMult).toBeLessThanOrEqual(1.60);
      expect(breed.xpMult).toBeGreaterThanOrEqual(0.90);
      expect(breed.xpMult).toBeLessThanOrEqual(1.60);
      expect(Number.isFinite(breed.scalingMult) && breed.scalingMult >= 1.0 && breed.scalingMult <= 1.75).toBe(true);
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

  it('prevents god-breed dominance: no breed is top-3 in multiple categories and non-Legends reach Top 6 Bones/hr', () => {
    const scored = BREED_LIST.map(breed => ({
      breed,
      rates: estimateBreedSoloRates(breed)
    }));

    const top3Keys = (selector: (x: (typeof scored)[number]) => number) =>
      [...scored]
        .sort((a, b) => selector(b) - selector(a))
        .slice(0, 3)
        .map(x => x.breed.key);

    const top3Bones = top3Keys(x => x.rates.bonesPerHour);
    const top3Magic = top3Keys(x => x.rates.magicPerHour);
    const top3Treasures = top3Keys(x => x.rates.treasuresPerDay);
    const top3Xp = top3Keys(x => x.rates.xpPerHour);

    const combined = [...top3Bones, ...top3Magic, ...top3Treasures, ...top3Xp];
    expect(new Set(combined).size).toBe(combined.length);

    // Top 6 Bones/hr must include at least 2 non-Legends
    const sortedBones = [...scored].sort((a, b) => b.rates.bonesPerHour - a.rates.bonesPerHour);
    const nonLegendsInTop6 = sortedBones.slice(0, 6).filter(x => x.breed.tier !== 'giant');
    expect(nonLegendsInTop6.length).toBeGreaterThanOrEqual(2);

    // Top-to-bottom Bones/hr spread stays compressed while rewarding Legend-tier Komondor
    const boneSpread =
      sortedBones[0].rates.bonesPerHour / sortedBones[sortedBones.length - 1].rates.bonesPerHour;
    expect(boneSpread).toBeLessThanOrEqual(2.85);

    // Specialist highlights (post-economy rebalance)
    expect(BREED_BY_KEY.komondor.payoutMult).toBe(2.45);
    expect(BREED_BY_KEY.komondor.trait.packGrowthAura).toBe(0.10);
    expect(BREED_BY_KEY.komondor.digSec).toBeGreaterThanOrEqual(1.50);
    expect(BREED_BY_KEY.komondor.magicBonus).toBeLessThanOrEqual(0.05);
    expect(BREED_BY_KEY.komondor.treasureChance).toBeLessThanOrEqual(0.00095);
    expect(BREED_BY_KEY.cattleDog.trait.packBoneAura).toBe(0.08);
    expect(BREED_BY_KEY.irishWolfhound.payoutMult).toBe(1.78);
    expect(BREED_BY_KEY.russianBearDog.trait.packGrowthAura).toBe(0.08);
    expect(BREED_BY_KEY.russianBearDog.trait.packBoneAura).toBe(0.12);

    // Border Collie is the fastest digger (<= 0.95s)
    const fastestDigger = [...BREED_LIST].sort((a, b) => a.digSec - b.digSec)[0];
    expect(fastestDigger.key).toBe('collie');
    expect(fastestDigger.digSec).toBeLessThanOrEqual(0.95);

    // Basset Hound (Field) holds the highest Offline Earnings aura in the game
    const bestOffline = [...BREED_LIST].sort(
      (a, b) => (b.trait.offlineBonus || 0) - (a.trait.offlineBonus || 0)
    )[0];
    expect(bestOffline.key).toBe('bassetHound');
    expect(bestOffline.tier).toBe('working');

    // Shih Tzu (Companion) is the best Magic-per-cost among dedicated Mages
    const mages = scored.filter(x => x.breed.roleTag === 'Mage');
    const bestMagicPerCostMage = [...mages].sort(
      (a, b) => b.rates.magicPerHour / b.breed.cost - a.rates.magicPerHour / a.breed.cost
    )[0];
    expect(bestMagicPerCostMage.breed.key).toBe('shihTzu');
    expect(bestMagicPerCostMage.breed.tier).toBe('small');

    // Weather swaps change top solo performers (e.g., Russian Bear Dog leads Snow, Newfoundland surges in Rain)
    const sunnyTop = [...BREED_LIST].sort(
      (a, b) =>
        estimateBreedSoloRates(b, { weatherId: 'sunny' }).bonesPerHour -
        estimateBreedSoloRates(a, { weatherId: 'sunny' }).bonesPerHour
    )[0];
    const snowTop = [...BREED_LIST].sort(
      (a, b) =>
        estimateBreedSoloRates(b, { weatherId: 'snow' }).bonesPerHour -
        estimateBreedSoloRates(a, { weatherId: 'snow' }).bonesPerHour
    )[0];
    expect(sunnyTop.key).not.toBe(snowTop.key);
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
