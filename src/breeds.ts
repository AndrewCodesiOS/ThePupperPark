export type BreedTier = 'small' | 'working' | 'athletic' | 'giant';

export type BreedStatKey =
  | 'boneYield'
  | 'packGrowth'
  | 'walk'
  | 'dig'
  | 'xp'
  | 'magic'
  | 'treasure';

export type BreedWeatherId = 'sunny' | 'windy' | 'rain' | 'heavyRain' | 'twilight' | 'snow' | 'aurora';

export interface BreedWeatherAffinity {
  weather: BreedWeatherId;
  paceBonus?: number;
  boneBonus?: number;
  magicAdd?: number;
  xpBonus?: number;
}

export interface BreedTraitSpec {
  name: string;
  summary: string;
  luckyDigChance?: number;
  luckyDigMult?: number;
  extraMagicChance?: number;
  napChanceMult?: number;
  napDurationMult?: number;
  digSpeedBonus?: number;
  quickBurrowEvery?: number;
  digStreakStep?: number;
  digStreakMax?: number;
  tapHypePaceBonus?: number;
  tapHypeDuration?: number;
  cozyFloorAdd?: number;
  moodDecayMult?: number;
  offlineBonus?: number;
  offlineMagicBonus?: number;
  weatherAffinity?: BreedWeatherAffinity;
  extraWeatherAffinity?: BreedWeatherAffinity;
  packBoneAura?: number;
  packPaceAura?: number;
  packXpAura?: number;
  packMagicAura?: number;
  packGrowthAura?: number;
  packTreasureAura?: number;
  personalTreasureMult?: number;
  treatBoneBonus?: number;
  treatDigSpeedBonus?: number;
  petMoodBonus?: number;
  petXpMult?: number;
  whistlePaceBonus?: number;
  whistleDuration?: number;
  playXpMult?: number;
  playMoodBonus?: number;
  levelBonusRate?: number;
  happyMoodBoneBonus?: number;
  drinkBoostDurationMult?: number;
}

export function getBreedWeatherAffinities(trait: BreedTraitSpec): BreedWeatherAffinity[] {
  const list: BreedWeatherAffinity[] = [];
  if (trait.weatherAffinity) list.push(trait.weatherAffinity);
  if (trait.extraWeatherAffinity) list.push(trait.extraWeatherAffinity);
  return list;
}

export function getMatchingWeatherAffinity(
  trait: BreedTraitSpec,
  weatherId: BreedWeatherId
): BreedWeatherAffinity | null {
  const matches = (wa: BreedWeatherAffinity): boolean =>
    wa.weather === weatherId ||
    (wa.weather === 'rain' && weatherId === 'heavyRain') ||
    (wa.weather === 'twilight' && weatherId === 'aurora');

  if (trait.weatherAffinity && matches(trait.weatherAffinity)) {
    return trait.weatherAffinity;
  }
  if (trait.extraWeatherAffinity && matches(trait.extraWeatherAffinity)) {
    return trait.extraWeatherAffinity;
  }
  return null;
}

export interface BreedDefinition {
  key: string;
  name: string;
  shortLabel: string;
  tier: BreedTier;
  rank: number;
  role: string;
  cost: number;
  costMult: number;
  priceCap: number;
  walkMult: number;
  digSec: number;
  payoutMult: number;
  scalingMult: number;
  xpMult: number;
  magicBonus: number;
  treasureChance: number;
  barkPitch: number;
  sizeClass: 'toy' | 'standard' | 'giant';
  highlights: readonly [BreedStatKey, BreedStatKey, BreedStatKey, BreedStatKey];
  trait: BreedTraitSpec;
}

export const BREED_ECONOMY_VERSION = 3;

export const BASE_TREASURE_CHANCE = 0.00018;

export const BREED_TIER_TABS: ReadonlyArray<{
  id: 'all' | BreedTier;
  label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'small', label: 'Companions' },
  { id: 'working', label: 'Field' },
  { id: 'athletic', label: 'Noble' },
  { id: 'giant', label: 'Legends' }
];

export const BREED_LIST: readonly BreedDefinition[] = [
  // =========================================================================
  // TIER 1 — COMPANIONS (10 breeds)
  // =========================================================================
  {
    key: 'chihuahua',
    name: 'Chihuahua',
    shortLabel: 'Chihuahua',
    tier: 'small',
    rank: 1,
    role: 'Zippy pocket sprinter that barely pauses to rest.',
    cost: 50,
    costMult: 1.20,
    priceCap: 5000,
    walkMult: 1.24,
    digSec: 1.56,
    payoutMult: 0.95,
    scalingMult: 1.00,
    xpMult: 1.06,
    magicBonus: 0.005,
    treasureChance: 0.00018,
    barkPitch: 720,
    sizeClass: 'toy',
    highlights: ['walk', 'dig', 'xp', 'magic'],
    trait: {
      name: 'Tiny Dynamo',
      summary: '40% less likely to nap after digging.',
      napChanceMult: 0.60
    }
  },
  {
    key: 'pomeranian',
    name: 'Pomeranian',
    shortLabel: 'Pomeranian',
    tier: 'small',
    rank: 2,
    role: 'Plush little cheerleader that lifts pack morale and learns quickly.',
    cost: 110,
    costMult: 1.20,
    priceCap: 8500,
    walkMult: 1.18,
    digSec: 1.52,
    payoutMult: 1.00,
    scalingMult: 1.04,
    xpMult: 1.14,
    magicBonus: 0.012,
    treasureChance: 0.000225,
    barkPitch: 690,
    sizeClass: 'toy',
    highlights: ['walk', 'dig', 'xp', 'magic'],
    trait: {
      name: 'Fluff Charm',
      summary: '+2 Cozy Floor & Pack Aura: +4% Pup XP for all pups, plus +18% walk & dig pace & +12% Bone Yield in Snow.',
      cozyFloorAdd: 2,
      packXpAura: 0.04,
      weatherAffinity: {
        weather: 'snow',
        paceBonus: 0.18,
        boneBonus: 0.12
      }
    }
  },
  {
    key: 'yorkie',
    name: 'Yorkshire Terrier',
    shortLabel: 'Yorkie',
    tier: 'small',
    rank: 3,
    role: 'Feisty little digger with crisp speed and 2x treasure odds.',
    cost: 220,
    costMult: 1.21,
    priceCap: 14000,
    walkMult: 1.20,
    digSec: 1.42,
    payoutMult: 1.06,
    scalingMult: 1.06,
    xpMult: 1.10,
    magicBonus: 0.010,
    treasureChance: 0.00036,
    barkPitch: 660,
    sizeClass: 'toy',
    highlights: ['walk', 'dig', 'xp', 'treasure'],
    trait: {
      name: 'Pocket Prospector',
      summary: '15% chance for a 1.5x Lucky Dig.',
      luckyDigChance: 0.15,
      luckyDigMult: 1.5
    }
  },
  {
    key: 'corgi',
    name: 'Pembroke Welsh Corgi',
    shortLabel: 'Corgi',
    tier: 'small',
    rank: 4,
    role: 'Cheerful low-riding herder that thrives on whistle rallies.',
    cost: 420,
    costMult: 1.22,
    priceCap: 22000,
    walkMult: 1.14,
    digSec: 1.46,
    payoutMult: 1.16,
    scalingMult: 1.09,
    xpMult: 1.15,
    magicBonus: 0.013,
    treasureChance: 0.000225,
    barkPitch: 600,
    sizeClass: 'standard',
    highlights: ['boneYield', 'walk', 'dig', 'xp'],
    trait: {
      name: 'Royal Rally',
      summary: 'Whistle gather boosts this pup\'s walk & dig pace +25% for 12s.',
      whistlePaceBonus: 0.25,
      whistleDuration: 12
    }
  },
  {
    key: 'pug',
    name: 'Pug',
    shortLabel: 'Pug',
    tier: 'small',
    rank: 5,
    role: 'Wrinkly charm-ball that turns belly rubs and cozy vibes into lasting park morale.',
    cost: 580,
    costMult: 1.22,
    priceCap: 27000,
    walkMult: 0.98,
    digSec: 1.58,
    payoutMult: 1.24,
    scalingMult: 1.12,
    xpMult: 1.18,
    magicBonus: 0.016,
    treasureChance: 0.00027,
    barkPitch: 550,
    sizeClass: 'toy',
    highlights: ['boneYield', 'xp', 'magic', 'packGrowth'],
    trait: {
      name: 'Wrinkle Charm',
      summary: 'Petting this pup grants +7 Pack Mood & +3 Cozy Floor while in pack.',
      petMoodBonus: 7,
      cozyFloorAdd: 3
    }
  },
  {
    key: 'frenchBulldog',
    name: 'French Bulldog',
    shortLabel: 'Frenchie',
    tier: 'small',
    rank: 6,
    role: 'Sturdy snack-loving companion with hefty bone yield for its size.',
    cost: 750,
    costMult: 1.22,
    priceCap: 32000,
    walkMult: 0.96,
    digSec: 1.62,
    payoutMult: 1.36,
    scalingMult: 1.15,
    xpMult: 1.14,
    magicBonus: 0.018,
    treasureChance: 0.00027,
    barkPitch: 525,
    sizeClass: 'toy',
    highlights: ['boneYield', 'packGrowth', 'xp', 'magic'],
    trait: {
      name: 'Snack Lover',
      summary: '+28% Bone Yield whenever any Treat is active.',
      treatBoneBonus: 0.28
    }
  },
  {
    key: 'dachshund',
    name: 'Dachshund',
    shortLabel: 'Dachshund',
    tier: 'small',
    rank: 7,
    role: 'Dedicated burrower with 3x treasure odds and rhythmic dig bursts.',
    cost: 1200,
    costMult: 1.23,
    priceCap: 46000,
    walkMult: 1.14,
    digSec: 1.44,
    payoutMult: 1.24,
    scalingMult: 1.12,
    xpMult: 1.12,
    magicBonus: 0.022,
    treasureChance: 0.00054,
    barkPitch: 560,
    sizeClass: 'standard',
    highlights: ['boneYield', 'dig', 'magic', 'treasure'],
    trait: {
      name: 'Quick Burrow',
      summary: 'Every 4th dig finishes almost instantly (0.25s dig time).',
      quickBurrowEvery: 4
    }
  },
  {
    key: 'shihTzu',
    name: 'Shih Tzu',
    shortLabel: 'Shih Tzu',
    tier: 'small',
    rank: 8,
    role: 'Affectionate lap pup that turns belly rubs into big XP and morale.',
    cost: 1800,
    costMult: 1.24,
    priceCap: 62000,
    walkMult: 1.02,
    digSec: 1.62,
    payoutMult: 1.30,
    scalingMult: 1.14,
    xpMult: 1.20,
    magicBonus: 0.030,
    treasureChance: 0.00036,
    barkPitch: 610,
    sizeClass: 'toy',
    highlights: ['boneYield', 'xp', 'magic', 'treasure'],
    trait: {
      name: 'Pampered Glow',
      summary: 'Petting this pup grants +8 Pack Mood (instead of +3) & 2x pet XP.',
      petMoodBonus: 8,
      petXpMult: 2.0
    }
  },
  {
    key: 'cockerSpaniel',
    name: 'Cocker Spaniel',
    shortLabel: 'Spaniel',
    tier: 'small',
    rank: 9,
    role: 'Silky-eared sunshine chaser with swift, joyful strides.',
    cost: 2300,
    costMult: 1.24,
    priceCap: 80000,
    walkMult: 1.22,
    digSec: 1.38,
    payoutMult: 1.38,
    scalingMult: 1.17,
    xpMult: 1.22,
    magicBonus: 0.026,
    treasureChance: 0.000315,
    barkPitch: 495,
    sizeClass: 'standard',
    highlights: ['boneYield', 'walk', 'dig', 'xp'],
    trait: {
      name: 'Sunny Fetcher',
      summary: '+22% walk & dig pace & +14% Bone Yield during Sunny weather.',
      weatherAffinity: {
        weather: 'sunny',
        paceBonus: 0.22,
        boneBonus: 0.14
      }
    }
  },
  {
    key: 'beagle',
    name: 'Beagle',
    shortLabel: 'Beagle',
    tier: 'small',
    rank: 10,
    role: 'Sharp-nosed scent hound specialized in tracking buried relics.',
    cost: 2800,
    costMult: 1.25,
    priceCap: 100000,
    walkMult: 1.06,
    digSec: 1.64,
    payoutMult: 1.44,
    scalingMult: 1.18,
    xpMult: 1.12,
    magicBonus: 0.024,
    treasureChance: 0.00063,
    barkPitch: 510,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'magic', 'treasure'],
    trait: {
      name: 'Scent Trail',
      summary: '+25% personal Treasure odds.',
      personalTreasureMult: 1.25
    }
  },

  // =========================================================================
  // TIER 2 — AGILE & WORKING (10 breeds)
  // =========================================================================
  {
    key: 'bassetHound',
    name: 'Basset Hound',
    shortLabel: 'Basset',
    tier: 'working',
    rank: 11,
    role: 'Unbothered low-slung hound with heavy yield and strong away earnings.',
    cost: 4200,
    costMult: 1.25,
    priceCap: 135000,
    walkMult: 0.88,
    digSec: 1.72,
    payoutMult: 1.62,
    scalingMult: 1.24,
    xpMult: 1.10,
    magicBonus: 0.028,
    treasureChance: 0.00045,
    barkPitch: 325,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'magic', 'treasure'],
    trait: {
      name: 'Easygoing Earner',
      summary: '+3% Offline earnings (additive up to 75% max).',
      offlineBonus: 0.03
    }
  },
  {
    key: 'collie',
    name: 'Border Collie',
    shortLabel: 'Collie',
    tier: 'working',
    rank: 12,
    role: 'Relentless herder that keeps the whole pack moving faster.',
    cost: 6200,
    costMult: 1.26,
    priceCap: 175000,
    walkMult: 1.30,
    digSec: 1.18,
    payoutMult: 1.42,
    scalingMult: 1.21,
    xpMult: 1.18,
    magicBonus: 0.025,
    treasureChance: 0.000225,
    barkPitch: 470,
    sizeClass: 'standard',
    highlights: ['walk', 'dig', 'xp', 'packGrowth'],
    trait: {
      name: 'Herding Tempo',
      summary: 'Pack Aura: +8% walk & dig pace for all pups.',
      packPaceAura: 0.08
    }
  },
  {
    key: 'pitbull',
    name: 'Pitbull',
    shortLabel: 'Pitbull',
    tier: 'working',
    rank: 13,
    role: 'Muscular active-play powerhouse that surges whenever you tap the grass.',
    cost: 8500,
    costMult: 1.27,
    priceCap: 220000,
    walkMult: 1.18,
    digSec: 1.32,
    payoutMult: 1.66,
    scalingMult: 1.24,
    xpMult: 1.15,
    magicBonus: 0.028,
    treasureChance: 0.00027,
    barkPitch: 340,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'walk', 'dig'],
    trait: {
      name: 'Tap Hype',
      summary: 'Manual park taps boost this pup\'s walk & dig pace +30% for 8s.',
      tapHypePaceBonus: 0.30,
      tapHypeDuration: 8
    }
  },
  {
    key: 'aussie',
    name: 'Australian Shepherd',
    shortLabel: 'Aussie',
    tier: 'working',
    rank: 14,
    role: 'Versatile park captain that lifts XP and Bone Yield for every teammate.',
    cost: 11500,
    costMult: 1.28,
    priceCap: 280000,
    walkMult: 1.22,
    digSec: 1.36,
    payoutMult: 1.68,
    scalingMult: 1.28,
    xpMult: 1.22,
    magicBonus: 0.036,
    treasureChance: 0.00036,
    barkPitch: 430,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'dig', 'xp'],
    trait: {
      name: 'Trail Leader',
      summary: 'Pack Aura: +6% Pup XP & +4% Bone Yield for all pups.',
      packXpAura: 0.06,
      packBoneAura: 0.04
    }
  },
  {
    key: 'dalmatian',
    name: 'Dalmatian',
    shortLabel: 'Dalmatian',
    tier: 'working',
    rank: 15,
    role: 'Spotted marathon sprinter built to fly across breezy pastures.',
    cost: 15000,
    costMult: 1.28,
    priceCap: 340000,
    walkMult: 1.32,
    digSec: 1.34,
    payoutMult: 1.60,
    scalingMult: 1.25,
    xpMult: 1.20,
    magicBonus: 0.034,
    treasureChance: 0.000315,
    barkPitch: 445,
    sizeClass: 'standard',
    highlights: ['walk', 'dig', 'xp', 'magic'],
    trait: {
      name: 'Wind Runner',
      summary: '50% less likely to nap, plus +28% walk & dig pace & +15% Bone Yield in Windy weather.',
      napChanceMult: 0.50,
      weatherAffinity: {
        weather: 'windy',
        paceBonus: 0.28,
        boneBonus: 0.15
      }
    }
  },
  {
    key: 'redboneCoonhound',
    name: 'Redbone Coonhound',
    shortLabel: 'Redbone Coonhound',
    tier: 'working',
    rank: 16,
    role: 'Sleek mahogany scent-tracker with tireless trail speed and keen relic instincts.',
    cost: 17200,
    costMult: 1.28,
    priceCap: 380000,
    walkMult: 1.26,
    digSec: 1.32,
    payoutMult: 1.66,
    scalingMult: 1.26,
    xpMult: 1.22,
    magicBonus: 0.036,
    treasureChance: 0.00072,
    barkPitch: 315,
    sizeClass: 'standard',
    highlights: ['treasure', 'walk', 'dig', 'boneYield'],
    trait: {
      name: 'Baying Trail',
      summary: '+35% personal Treasure odds & Whistle gather boosts walk & dig pace +30% for 14s.',
      personalTreasureMult: 1.35,
      whistlePaceBonus: 0.30,
      whistleDuration: 14
    }
  },
  {
    key: 'boxer',
    name: 'Boxer',
    shortLabel: 'Boxer',
    tier: 'working',
    rank: 17,
    role: 'Bouncy athletic goofball that turns slides and toys into huge morale.',
    cost: 19500,
    costMult: 1.29,
    priceCap: 420000,
    walkMult: 1.24,
    digSec: 1.36,
    payoutMult: 1.72,
    scalingMult: 1.28,
    xpMult: 1.26,
    magicBonus: 0.036,
    treasureChance: 0.000315,
    barkPitch: 360,
    sizeClass: 'standard',
    highlights: ['boneYield', 'walk', 'dig', 'xp'],
    trait: {
      name: 'Playful Bounce',
      summary: '2.5x XP & +2 bonus Pack Mood from Dog Slide rides and Toy chases.',
      playXpMult: 2.5,
      playMoodBonus: 2
    }
  },
  {
    key: 'cattleDog',
    name: 'Australian Cattle Dog',
    shortLabel: 'Cattle Dog',
    tier: 'working',
    rank: 18,
    role: 'Tireless speckled heeler that skips naps to dig non-stop.',
    cost: 25000,
    costMult: 1.29,
    priceCap: 520000,
    walkMult: 1.26,
    digSec: 1.24,
    payoutMult: 1.76,
    scalingMult: 1.30,
    xpMult: 1.20,
    magicBonus: 0.038,
    treasureChance: 0.000405,
    barkPitch: 455,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'walk', 'dig'],
    trait: {
      name: 'Outback Grit',
      summary: 'Never naps during work cycles & +12% faster digs.',
      napChanceMult: 0,
      digSpeedBonus: 0.12
    }
  },
  {
    key: 'husky',
    name: 'Siberian Husky',
    shortLabel: 'Husky',
    tier: 'working',
    rank: 19,
    role: 'Endurance snow runner that shines brightest under twilight skies.',
    cost: 31000,
    costMult: 1.30,
    priceCap: 620000,
    walkMult: 1.28,
    digSec: 1.42,
    payoutMult: 1.74,
    scalingMult: 1.29,
    xpMult: 1.24,
    magicBonus: 0.044,
    treasureChance: 0.00036,
    barkPitch: 540,
    sizeClass: 'standard',
    highlights: ['walk', 'xp', 'magic', 'boneYield'],
    trait: {
      name: 'Aurora Runner',
      summary: '+5% Offline earnings, +3% Magic & +20% Pup XP in Twilight, plus +25% walk & dig pace, +3% Magic & +20% Pup XP in Snow.',
      offlineBonus: 0.05,
      weatherAffinity: {
        weather: 'twilight',
        magicAdd: 0.03,
        xpBonus: 0.20
      },
      extraWeatherAffinity: {
        weather: 'snow',
        paceBonus: 0.25,
        magicAdd: 0.03,
        xpBonus: 0.20
      }
    }
  },
  {
    key: 'poodle',
    name: 'Standard Poodle',
    shortLabel: 'Poodle',
    tier: 'working',
    rank: 20,
    role: 'Clever arcane specialist prized for rapid XP and extra magic drops.',
    cost: 38000,
    costMult: 1.30,
    priceCap: 740000,
    walkMult: 1.22,
    digSec: 1.42,
    payoutMult: 1.72,
    scalingMult: 1.30,
    xpMult: 1.30,
    magicBonus: 0.058,
    treasureChance: 0.000495,
    barkPitch: 465,
    sizeClass: 'standard',
    highlights: ['xp', 'magic', 'treasure', 'dig'],
    trait: {
      name: 'Arcane Scholar',
      summary: '22% chance for +1 extra Magic Bone on regular digs.',
      extraMagicChance: 0.22
    }
  },

  // =========================================================================
  // TIER 3 — NOBLE & ATHLETIC (9 breeds)
  // =========================================================================
  {
    key: 'shiba',
    name: 'Shiba Inu',
    shortLabel: 'Shiba',
    tier: 'athletic',
    rank: 21,
    role: 'Independent fortune hunter with 8x treasure odds and high magic luck.',
    cost: 52000,
    costMult: 1.31,
    priceCap: 900000,
    walkMult: 1.16,
    digSec: 1.56,
    payoutMult: 1.58,
    scalingMult: 1.28,
    xpMult: 1.18,
    magicBonus: 0.060,
    treasureChance: 0.00144,
    barkPitch: 580,
    sizeClass: 'standard',
    highlights: ['magic', 'treasure', 'boneYield', 'packGrowth'],
    trait: {
      name: 'Lucky Coin',
      summary: '16% chance for a 2.5x Lucky Dig.\nPack Aura: +20% Bonus Offline Magic',
      luckyDigChance: 0.16,
      luckyDigMult: 2.5,
      offlineMagicBonus: 0.20
    }
  },
  {
    key: 'chowChow',
    name: 'Chow Chow',
    shortLabel: 'Chow Chow',
    tier: 'athletic',
    rank: 22,
    role: 'Regal lion-maned guardian that rewards a Joyful or Ecstatic park.',
    cost: 72000,
    costMult: 1.31,
    priceCap: 1100000,
    walkMult: 0.98,
    digSec: 1.66,
    payoutMult: 2.14,
    scalingMult: 1.36,
    xpMult: 1.18,
    magicBonus: 0.054,
    treasureChance: 0.00045,
    barkPitch: 330,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'magic', 'treasure'],
    trait: {
      name: 'Imperial Poise',
      summary: '+4 Cozy Floor & +28% Bone Yield while Park Mood is Joyful or Ecstatic.',
      cozyFloorAdd: 4,
      happyMoodBoneBonus: 0.28
    }
  },
  {
    key: 'samoyed',
    name: 'Samoyed',
    shortLabel: 'Samoyed',
    tier: 'athletic',
    rank: 23,
    role: 'Beaming fluff cloud that preserves high Park Mood for the entire pack.',
    cost: 95000,
    costMult: 1.31,
    priceCap: 1300000,
    walkMult: 1.14,
    digSec: 1.52,
    payoutMult: 1.94,
    scalingMult: 1.35,
    xpMult: 1.25,
    magicBonus: 0.056,
    treasureChance: 0.000405,
    barkPitch: 410,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'xp', 'magic'],
    trait: {
      name: 'Cloud Smile',
      summary: 'Pack Aura: +5 Cozy Floor, 28% slower Mood decay & petting grants +8 Pack Mood, plus +22% Bone Yield & +15% Pup XP in Snow.',
      cozyFloorAdd: 5,
      moodDecayMult: 0.72,
      petMoodBonus: 8,
      weatherAffinity: {
        weather: 'snow',
        boneBonus: 0.22,
        xpBonus: 0.15
      }
    }
  },
  {
    key: 'golden',
    name: 'Golden Retriever',
    shortLabel: 'Golden',
    tier: 'athletic',
    rank: 24,
    role: 'Warm-hearted anchor that lifts Bone Yield across every pup in the park.',
    cost: 125000,
    costMult: 1.32,
    priceCap: 1550000,
    walkMult: 1.12,
    digSec: 1.54,
    payoutMult: 2.12,
    scalingMult: 1.38,
    xpMult: 1.20,
    magicBonus: 0.050,
    treasureChance: 0.00036,
    barkPitch: 390,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'xp', 'magic'],
    trait: {
      name: 'Golden Heart',
      summary: 'Pack Aura: +9% Bone Yield for all pups.',
      packBoneAura: 0.09
    }
  },
  {
    key: 'labrador',
    name: 'Labrador Retriever',
    shortLabel: 'Labrador',
    tier: 'athletic',
    rank: 25,
    role: 'Water-loving retriever with extended hydration bursts and rain yield.',
    cost: 165000,
    costMult: 1.32,
    priceCap: 1850000,
    walkMult: 1.22,
    digSec: 1.44,
    payoutMult: 2.18,
    scalingMult: 1.40,
    xpMult: 1.22,
    magicBonus: 0.054,
    treasureChance: 0.000405,
    barkPitch: 370,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'walk', 'dig'],
    trait: {
      name: 'Water Splash',
      summary: '+8% faster digs, water boosts last 2x longer (36s), & +22% Bone Yield in Rain.',
      digSpeedBonus: 0.08,
      drinkBoostDurationMult: 2.0,
      weatherAffinity: {
        weather: 'rain',
        boneBonus: 0.22
      }
    }
  },
  {
    key: 'afghanHound',
    name: 'Afghan Hound',
    shortLabel: 'Afghan Hound',
    tier: 'athletic',
    rank: 26,
    role: 'Glamorous silk-draped sighthound that glides through twilight and draws magic shimmer.',
    cost: 188000,
    costMult: 1.32,
    priceCap: 2000000,
    walkMult: 1.36,
    digSec: 1.34,
    payoutMult: 2.10,
    scalingMult: 1.40,
    xpMult: 1.28,
    magicBonus: 0.062,
    treasureChance: 0.000585,
    barkPitch: 395,
    sizeClass: 'standard',
    highlights: ['walk', 'magic', 'xp', 'treasure'],
    trait: {
      name: 'Silken Glide',
      summary: '+22% walk & dig pace & +4.5% Magic chance in Twilight, plus 25% chance for +1 extra Magic Bone on regular digs.',
      extraMagicChance: 0.25,
      weatherAffinity: {
        weather: 'twilight',
        paceBonus: 0.22,
        magicAdd: 0.045
      }
    }
  },
  {
    key: 'malinois',
    name: 'Belgian Malinois',
    shortLabel: 'Malinois',
    tier: 'athletic',
    rank: 27,
    role: 'High-drive working dynamo with blazing pace and zero downtime.',
    cost: 210000,
    costMult: 1.33,
    priceCap: 2150000,
    walkMult: 1.34,
    digSec: 1.18,
    payoutMult: 2.06,
    scalingMult: 1.42,
    xpMult: 1.24,
    magicBonus: 0.052,
    treasureChance: 0.000405,
    barkPitch: 385,
    sizeClass: 'standard',
    highlights: ['walk', 'dig', 'boneYield', 'packGrowth'],
    trait: {
      name: 'Relentless Drive',
      summary: 'Never naps & +25% faster digs while any Treat is active.',
      napChanceMult: 0,
      treatDigSpeedBonus: 0.25
    }
  },
  {
    key: 'shepherd',
    name: 'German Shepherd',
    shortLabel: 'Shepherd',
    tier: 'athletic',
    rank: 28,
    role: 'Disciplined field leader that supercharges the whole pack\'s Pack Growth.',
    cost: 250000,
    costMult: 1.33,
    priceCap: 2450000,
    walkMult: 1.20,
    digSec: 1.44,
    payoutMult: 2.16,
    scalingMult: 1.48,
    xpMult: 1.23,
    magicBonus: 0.056,
    treasureChance: 0.00045,
    barkPitch: 350,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'xp', 'magic'],
    trait: {
      name: 'Pack Commander',
      summary: 'Pack Aura: +10% Pack Growth for all pups.',
      packGrowthAura: 0.10
    }
  },
  {
    key: 'doberman',
    name: 'Doberman',
    shortLabel: 'Doberman',
    tier: 'athletic',
    rank: 29,
    role: 'Sleek, focused sprinter whose Bone Yield escalates on consecutive digs.',
    cost: 290000,
    costMult: 1.33,
    priceCap: 2750000,
    walkMult: 1.32,
    digSec: 1.26,
    payoutMult: 2.24,
    scalingMult: 1.46,
    xpMult: 1.22,
    magicBonus: 0.056,
    treasureChance: 0.000495,
    barkPitch: 310,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'walk', 'dig'],
    trait: {
      name: 'Focus Streak',
      summary: 'Consecutive digs without napping add +6% Bone Yield per stack (up to +30%).',
      digStreakStep: 0.06,
      digStreakMax: 0.30
    }
  },

  {
    key: 'borzoi',
    name: 'Borzoi',
    shortLabel: 'Borzoi',
    tier: 'athletic',
    rank: 30,
    role: 'Aristocratic sighthound with unmatched stride speed and mystic grace.',
    cost: 360000,
    costMult: 1.34,
    priceCap: 3100000,
    walkMult: 1.40,
    digSec: 1.42,
    payoutMult: 2.26,
    scalingMult: 1.48,
    xpMult: 1.25,
    magicBonus: 0.064,
    treasureChance: 0.00063,
    barkPitch: 315,
    sizeClass: 'giant',
    highlights: ['walk', 'magic', 'treasure', 'boneYield'],
    trait: {
      name: 'Velvet Stride',
      summary: 'Pack Aura: +1.5% Magic chance & +20% Bonus Offline Magic for the pack, plus +25% Bone Yield in Windy weather.',
      packMagicAura: 0.015,
      offlineMagicBonus: 0.20,
      weatherAffinity: {
        weather: 'windy',
        boneBonus: 0.25
      }
    }
  },

  // =========================================================================
  // TIER 4 — LEGENDS (10 breeds)
  // =========================================================================
  {
    key: 'akita',
    name: 'Akita',
    shortLabel: 'Akita',
    tier: 'giant',
    rank: 31,
    role: 'Noble spitz powerhouse whose Bone Yield scales faster with every level.',
    cost: 450000,
    costMult: 1.34,
    priceCap: 3400000,
    walkMult: 1.14,
    digSec: 1.48,
    payoutMult: 2.38,
    scalingMult: 1.56,
    xpMult: 1.34,
    magicBonus: 0.062,
    treasureChance: 0.00054,
    barkPitch: 295,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'xp', 'magic'],
    trait: {
      name: 'Loyal Guardian',
      summary: 'Gains +1.6% Bone Yield per Dog Level (instead of +1%), plus +25% Bone Yield & +15% walk & dig pace in Snow.',
      levelBonusRate: 0.016,
      weatherAffinity: {
        weather: 'snow',
        boneBonus: 0.25,
        paceBonus: 0.15
      }
    }
  },
  {
    key: 'rottweiler',
    name: 'Rottweiler',
    shortLabel: 'Rottweiler',
    tier: 'giant',
    rank: 32,
    role: 'Heavy-hitting guardian built for booming Lucky Digs and brief rests.',
    cost: 580000,
    costMult: 1.34,
    priceCap: 3700000,
    walkMult: 1.08,
    digSec: 1.48,
    payoutMult: 2.50,
    scalingMult: 1.58,
    xpMult: 1.20,
    magicBonus: 0.060,
    treasureChance: 0.00054,
    barkPitch: 275,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'dig', 'magic'],
    trait: {
      name: 'Iron Stamina',
      summary: '24% chance for a 2.5x Lucky Dig & 50% shorter naps.',
      luckyDigChance: 0.24,
      luckyDigMult: 2.5,
      napDurationMult: 0.50
    }
  },
  {
    key: 'bernese',
    name: 'Bernese Mountain Dog',
    shortLabel: 'Bernese',
    tier: 'giant',
    rank: 33,
    role: 'Plush alpine giant combining high magic odds, 4.5x treasure, and warmth.',
    cost: 760000,
    costMult: 1.35,
    priceCap: 4000000,
    walkMult: 1.12,
    digSec: 1.40,
    payoutMult: 2.58,
    scalingMult: 1.62,
    xpMult: 1.28,
    magicBonus: 0.074,
    treasureChance: 0.00081,
    barkPitch: 290,
    sizeClass: 'giant',
    highlights: ['boneYield', 'xp', 'magic', 'treasure'],
    trait: {
      name: 'Alpine Fortune',
      summary: '30% chance for +1 extra Magic Bone on regular digs & +4 Cozy Floor, plus +25% Bone Yield & +4% Magic chance in Snow.',
      extraMagicChance: 0.30,
      cozyFloorAdd: 4,
      weatherAffinity: {
        weather: 'snow',
        boneBonus: 0.25,
        magicAdd: 0.04
      }
    }
  },
  {
    key: 'greatPyrenees',
    name: 'Great Pyrenees',
    shortLabel: 'Great Pyrenees',
    tier: 'giant',
    rank: 34,
    role: 'Serene snow-white mountain guardian that watches over the pack by day and twilight.',
    cost: 860000,
    costMult: 1.35,
    priceCap: 4100000,
    walkMult: 1.06,
    digSec: 1.50,
    payoutMult: 2.64,
    scalingMult: 1.64,
    xpMult: 1.26,
    magicBonus: 0.072,
    treasureChance: 0.000675,
    barkPitch: 248,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'magic', 'xp'],
    trait: {
      name: 'Mountain Watch',
      summary: 'Pack Aura: +5 Cozy Floor & 20% slower Mood decay, +30% Bone Yield & +4% Magic in Twilight & Snow, plus +14% Offline earnings.',
      cozyFloorAdd: 5,
      moodDecayMult: 0.80,
      offlineBonus: 0.14,
      weatherAffinity: {
        weather: 'twilight',
        boneBonus: 0.30,
        magicAdd: 0.04
      },
      extraWeatherAffinity: {
        weather: 'snow',
        boneBonus: 0.30,
        magicAdd: 0.04
      }
    }
  },
  {
    key: 'newfoundland',
    name: 'Newfoundland',
    shortLabel: 'Newfoundland',
    tier: 'giant',
    rank: 35,
    role: 'Gentle bear-like water giant that dominates Rain showers and away time.',
    cost: 980000,
    costMult: 1.35,
    priceCap: 4200000,
    walkMult: 1.02,
    digSec: 1.54,
    payoutMult: 2.68,
    scalingMult: 1.65,
    xpMult: 1.24,
    magicBonus: 0.072,
    treasureChance: 0.000675,
    barkPitch: 250,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'magic', 'treasure'],
    trait: {
      name: 'Tidebringer',
      summary: '+35% Bone Yield & +5% Magic chance in Rain, plus +12% Offline earnings & +15% Bonus Offline Magic.',
      offlineBonus: 0.12,
      offlineMagicBonus: 0.15,
      weatherAffinity: {
        weather: 'rain',
        boneBonus: 0.35,
        magicAdd: 0.05
      }
    }
  },
  {
    key: 'saintBernard',
    name: 'Saint Bernard',
    shortLabel: 'St. Bernard',
    tier: 'giant',
    rank: 36,
    role: 'Warm alpine rescuer that anchors park mood, pack yield, and away gains.',
    cost: 1250000,
    costMult: 1.35,
    priceCap: 4350000,
    walkMult: 0.98,
    digSec: 1.58,
    payoutMult: 2.76,
    scalingMult: 1.68,
    xpMult: 1.26,
    magicBonus: 0.070,
    treasureChance: 0.00072,
    barkPitch: 245,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'xp', 'magic'],
    trait: {
      name: 'Alpine Rescue',
      summary: 'Pack Aura: +6 Cozy Floor, +8% Bone Yield for all pups & +18% Offline earnings, plus +32% Bone Yield & +20% Pup XP in Snow.',
      cozyFloorAdd: 6,
      packBoneAura: 0.08,
      offlineBonus: 0.18,
      weatherAffinity: {
        weather: 'snow',
        boneBonus: 0.32,
        xpBonus: 0.20
      }
    }
  },
  {
    key: 'greatDane',
    name: 'Great Dane',
    shortLabel: 'Great Dane',
    tier: 'giant',
    rank: 37,
    role: 'Towering powerhouse with huge strides and colossal bone yield.',
    cost: 1500000,
    costMult: 1.36,
    priceCap: 4450000,
    walkMult: 1.24,
    digSec: 1.46,
    payoutMult: 2.90,
    scalingMult: 1.72,
    xpMult: 1.26,
    magicBonus: 0.070,
    treasureChance: 0.00072,
    barkPitch: 235,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'walk', 'magic'],
    trait: {
      name: 'Colossal Haul',
      summary: 'Pack Aura: +8% Bone Yield for all pups & 16% chance for a 2.2x Lucky Dig.',
      packBoneAura: 0.08,
      luckyDigChance: 0.16,
      luckyDigMult: 2.2
    }
  },
  {
    key: 'russianBearDog',
    name: 'Russian Bear Dog',
    shortLabel: 'Russian Bear Dog',
    tier: 'giant',
    rank: 38,
    role: 'Colossal shaggy mountain titan with massive bone hauls and unshakable bear strength.',
    cost: 1650000,
    costMult: 1.36,
    priceCap: 4480000,
    walkMult: 1.04,
    digSec: 1.44,
    payoutMult: 2.98,
    scalingMult: 1.74,
    xpMult: 1.28,
    magicBonus: 0.074,
    treasureChance: 0.000765,
    barkPitch: 215,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'xp', 'magic'],
    trait: {
      name: 'Ursine Might',
      summary: 'Pack Aura: +7% Pack Growth & +6% Bone Yield for all pups, 16% chance for a 2.2x Lucky Dig, +1.2% Bone Yield per Dog Level, plus +30% Bone Yield & +18% walk & dig pace in Snow.',
      packGrowthAura: 0.07,
      packBoneAura: 0.06,
      luckyDigChance: 0.16,
      luckyDigMult: 2.2,
      levelBonusRate: 0.012,
      weatherAffinity: {
        weather: 'snow',
        boneBonus: 0.30,
        paceBonus: 0.18
      }
    }
  },
  {
    key: 'irishWolfhound',
    name: 'Irish Wolfhound',
    shortLabel: 'Wolfhound',
    tier: 'giant',
    rank: 39,
    role: 'Tallest shaggy legend in the park, empowering pack magic and relics.',
    cost: 1800000,
    costMult: 1.36,
    priceCap: 4500000,
    walkMult: 1.22,
    digSec: 1.44,
    payoutMult: 3.05,
    scalingMult: 1.76,
    xpMult: 1.30,
    magicBonus: 0.080,
    treasureChance: 0.00099,
    barkPitch: 220,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'magic', 'treasure'],
    trait: {
      name: 'Ancient Legend',
      summary: 'Pack Aura: +30% Treasure odds, +2% Magic chance & +15% Bonus Offline Magic for all pups, plus 35% chance for +1 extra Magic Bone on regular digs.',
      packTreasureAura: 0.30,
      packMagicAura: 0.02,
      extraMagicChance: 0.35,
      offlineMagicBonus: 0.15
    }
  },
  {
    key: 'komondor',
    name: 'Komondor',
    shortLabel: 'Komondor',
    tier: 'giant',
    rank: 40,
    role: 'Iconic corded-coat apex guardian uniting pack wealth, magic, relics, and serene morale.',
    cost: 2200000,
    costMult: 1.36,
    priceCap: 4600000,
    walkMult: 1.18,
    digSec: 1.30,
    payoutMult: 3.65,
    scalingMult: 1.92,
    xpMult: 1.32,
    magicBonus: 0.085,
    treasureChance: 0.001035,
    barkPitch: 210,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'magic', 'treasure'],
    trait: {
      name: 'Corded Crown',
      summary: 'Pack Aura: +12% Bone Yield, +2.5% Magic, +35% Treasure, +6 Cozy Floor, 22% slower Mood decay, +10% Offline earnings & +25% Bonus Offline Magic; 22% chance for 2.5x Lucky Dig & 40% chance for +1 extra Magic Bone on regular digs.',
      packBoneAura: 0.12,
      packMagicAura: 0.025,
      packTreasureAura: 0.35,
      cozyFloorAdd: 6,
      moodDecayMult: 0.78,
      offlineBonus: 0.10,
      luckyDigChance: 0.22,
      luckyDigMult: 2.5,
      extraMagicChance: 0.40,
      offlineMagicBonus: 0.25
    }
  }
];

export const BREED_BY_KEY: Record<string, BreedDefinition> = Object.fromEntries(
  BREED_LIST.map(b => [b.key, b])
);
