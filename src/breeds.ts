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

export interface BreedPackWeatherAura {
  weather: BreedWeatherId;
  paceBonus?: number;
  boneBonus?: number;
  digSpeedBonus?: number;
  magicAdd?: number;
  xpBonus?: number;
  extraMagicChance?: number;
  growthBonus?: number;
  treasureBonus?: number;
  luckyDigChance?: number;
  luckyDigMult?: number;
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
  packDigSpeedAura?: number;
  packLuckyDigChance?: number;
  packLuckyDigMult?: number;
  packExtraMagicChance?: number;
  packPetXpAura?: number;
  packTreatBoneAura?: number;
  packTreatPaceAura?: number;
  packEcstaticBoneAura?: number;
  packMaxHappinessBoneAura?: number;
  packRottweilerXpStep?: number;
  packWeatherAura?: BreedPackWeatherAura;
  extraPackWeatherAura?: BreedPackWeatherAura;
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

export function weatherMatchesAffinity(
  targetWeather: BreedWeatherId,
  activeWeatherId: BreedWeatherId
): boolean {
  return (
    targetWeather === activeWeatherId ||
    (targetWeather === 'rain' && activeWeatherId === 'heavyRain') ||
    (targetWeather === 'twilight' && activeWeatherId === 'aurora')
  );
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
  if (trait.weatherAffinity && weatherMatchesAffinity(trait.weatherAffinity.weather, weatherId)) {
    return trait.weatherAffinity;
  }
  if (trait.extraWeatherAffinity && weatherMatchesAffinity(trait.extraWeatherAffinity.weather, weatherId)) {
    return trait.extraWeatherAffinity;
  }
  return null;
}

export function getBreedPackWeatherAuras(trait: BreedTraitSpec): BreedPackWeatherAura[] {
  const list: BreedPackWeatherAura[] = [];
  if (trait.packWeatherAura) list.push(trait.packWeatherAura);
  if (trait.extraPackWeatherAura) list.push(trait.extraPackWeatherAura);
  return list;
}

export function getMatchingPackWeatherAura(
  trait: BreedTraitSpec,
  weatherId: BreedWeatherId
): BreedPackWeatherAura | null {
  if (trait.packWeatherAura && weatherMatchesAffinity(trait.packWeatherAura.weather, weatherId)) {
    return trait.packWeatherAura;
  }
  if (trait.extraPackWeatherAura && weatherMatchesAffinity(trait.extraPackWeatherAura.weather, weatherId)) {
    return trait.extraPackWeatherAura;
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
      summary: '40% less likely to nap after digging. Pack Aura: +8% Walk & Dig Pace in Sunny.',
      napChanceMult: 0.60,
      packWeatherAura: {
        weather: 'sunny',
        paceBonus: 0.08
      }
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
      summary: '+18% Pace & +12% Bone Yield in Snow. Pack Aura: +2 Cozy Floor, +4% Pup XP, +10% Pup XP & +8% Bone Yield in Snow, & +8% Pup XP & +6% Pace in Windy.',
      cozyFloorAdd: 2,
      packXpAura: 0.04,
      weatherAffinity: {
        weather: 'snow',
        paceBonus: 0.18,
        boneBonus: 0.12
      },
      packWeatherAura: {
        weather: 'snow',
        xpBonus: 0.10,
        boneBonus: 0.08
      },
      extraPackWeatherAura: {
        weather: 'windy',
        xpBonus: 0.08,
        paceBonus: 0.06
      }
    }
  },
  {
    key: 'yorkie',
    name: 'Yorkshire Terrier',
    shortLabel: 'Yorkie',
    tier: 'small',
    rank: 3,
    role: 'Feisty little digger with crisp speed, 2x treasure odds, and bold lucky strikes.',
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
      summary: '25% chance for a 2x Lucky Dig. Pack Aura: +12% Dig Speed & +6% chance for 1.5x Lucky Dig in Windy.',
      luckyDigChance: 0.25,
      luckyDigMult: 2.0,
      packWeatherAura: {
        weather: 'windy',
        digSpeedBonus: 0.12,
        luckyDigChance: 0.06,
        luckyDigMult: 1.5
      }
    }
  },
  {
    key: 'corgi',
    name: 'Pembroke Welsh Corgi',
    shortLabel: 'Corgi',
    tier: 'small',
    rank: 4,
    role: 'Cheerful low-riding herder that rallies the pack under sunny skies.',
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
      summary: 'Whistle gather boosts this pup\'s walk & dig pace +25% for 12s. Pack Aura: +10% walk & dig pace in Sunny weather.',
      whistlePaceBonus: 0.25,
      whistleDuration: 12,
      packWeatherAura: {
        weather: 'sunny',
        paceBonus: 0.10
      }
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
      summary: 'Petting grants +7 Pack Mood. Pack Aura: +3 Cozy Floor, plus +8% Bone Yield & +8% Pup XP in Twilight.',
      petMoodBonus: 7,
      cozyFloorAdd: 3,
      packWeatherAura: {
        weather: 'twilight',
        boneBonus: 0.08,
        xpBonus: 0.08
      }
    }
  },
  {
    key: 'frenchBulldog',
    name: 'French Bulldog',
    shortLabel: 'Frenchie',
    tier: 'small',
    rank: 6,
    role: 'Sturdy snack-loving companion that supercharges bone yield during treat time.',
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
      summary: '+28% personal Bone Yield during Treats. Pack Aura: +14% Bone Yield during Treats, plus +10% Dig Speed & +8% Bone Yield in Twilight.',
      treatBoneBonus: 0.28,
      packTreatBoneAura: 0.14,
      packWeatherAura: {
        weather: 'twilight',
        digSpeedBonus: 0.10,
        boneBonus: 0.08
      }
    }
  },
  {
    key: 'dachshund',
    name: 'Dachshund',
    shortLabel: 'Dachshund',
    tier: 'small',
    rank: 7,
    role: 'Dedicated burrower with 3x treasure odds, rapid bursts, and pack-wide lucky digs.',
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
      summary: 'Every 4th dig finishes in 0.25s. Pack Aura: +10% chance for 1.5x Lucky Dig, plus +14% Dig Speed & +6% chance for 1.5x Lucky Dig in Rain.',
      quickBurrowEvery: 4,
      packLuckyDigChance: 0.10,
      packLuckyDigMult: 1.5,
      packWeatherAura: {
        weather: 'rain',
        digSpeedBonus: 0.14,
        luckyDigChance: 0.06,
        luckyDigMult: 1.5
      }
    }
  },
  {
    key: 'shihTzu',
    name: 'Shih Tzu',
    shortLabel: 'Shih Tzu',
    tier: 'small',
    rank: 8,
    role: 'Affectionate lap pup that turns belly rubs into big XP for the whole pack.',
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
      summary: 'Petting grants +8 Pack Mood & 2x Pet XP. Pack Aura: +25% Petting XP, plus +1.5% Magic & +10% Pup XP in Twilight.',
      petMoodBonus: 8,
      petXpMult: 2.0,
      packPetXpAura: 0.25,
      packWeatherAura: {
        weather: 'twilight',
        magicAdd: 0.015,
        xpBonus: 0.10
      }
    }
  },
  {
    key: 'cockerSpaniel',
    name: 'Cocker Spaniel',
    shortLabel: 'Spaniel',
    tier: 'small',
    rank: 9,
    role: 'Silky-eared sunshine chaser with swift strides and keen 4x treasure instincts.',
    cost: 2300,
    costMult: 1.24,
    priceCap: 80000,
    walkMult: 1.22,
    digSec: 1.38,
    payoutMult: 1.38,
    scalingMult: 1.17,
    xpMult: 1.22,
    magicBonus: 0.026,
    treasureChance: 0.00072,
    barkPitch: 495,
    sizeClass: 'standard',
    highlights: ['boneYield', 'walk', 'dig', 'treasure'],
    trait: {
      name: 'Sunny Fetcher',
      summary: '+22% Pace & +14% Bone Yield in Sunny. Pack Aura: +15% Treasure odds & +6% Bone Yield in Sunny.',
      weatherAffinity: {
        weather: 'sunny',
        paceBonus: 0.22,
        boneBonus: 0.14
      },
      packWeatherAura: {
        weather: 'sunny',
        treasureBonus: 0.15,
        boneBonus: 0.06
      }
    }
  },
  {
    key: 'beagle',
    name: 'Beagle',
    shortLabel: 'Beagle',
    tier: 'small',
    rank: 10,
    role: 'Sharp-nosed scent hound specialized in tracking buried relics for the whole pack.',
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
      summary: '+25% personal Treasure odds. Pack Aura: +15% Treasure odds, plus +20% Treasure odds & +6% Bone Yield in Rain.',
      personalTreasureMult: 1.25,
      packTreasureAura: 0.15,
      packWeatherAura: {
        weather: 'rain',
        treasureBonus: 0.20,
        boneBonus: 0.06
      }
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
    role: 'Unbothered low-slung hound with 3x treasure odds, heavy yield, and away earnings.',
    cost: 4200,
    costMult: 1.25,
    priceCap: 135000,
    walkMult: 0.88,
    digSec: 1.72,
    payoutMult: 1.62,
    scalingMult: 1.24,
    xpMult: 1.10,
    magicBonus: 0.028,
    treasureChance: 0.00054,
    barkPitch: 325,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'magic', 'treasure'],
    trait: {
      name: 'Easygoing Earner',
      summary: 'Pack Aura: +3% Offline earnings, plus +18% Treasure odds & +10% Bone Yield in Rain.',
      offlineBonus: 0.03,
      packWeatherAura: {
        weather: 'rain',
        treasureBonus: 0.18,
        boneBonus: 0.10
      }
    }
  },
  {
    key: 'collie',
    name: 'Border Collie',
    shortLabel: 'Collie',
    tier: 'working',
    rank: 12,
    role: 'Relentless herder that keeps the whole pack moving faster and flies in sunshine.',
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
      summary: '+16% personal Pace in Sunny. Pack Aura: +8% Walk & Dig Pace, plus +10% Pace & +8% Pup XP in Sunny.',
      packPaceAura: 0.08,
      weatherAffinity: {
        weather: 'sunny',
        paceBonus: 0.16
      },
      packWeatherAura: {
        weather: 'sunny',
        paceBonus: 0.10,
        xpBonus: 0.08
      }
    }
  },
  {
    key: 'pitbull',
    name: 'Pitbull',
    shortLabel: 'Pitbull',
    tier: 'working',
    rank: 13,
    role: 'Muscular powerhouse that accelerates pack digging and surges on grass taps.',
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
      summary: 'Manual park taps boost pace +30% for 8s. Pack Aura: +25% Dig Speed, plus +14% Dig Speed & +8% Bone Yield in Sunny.',
      tapHypePaceBonus: 0.30,
      tapHypeDuration: 8,
      packDigSpeedAura: 0.25,
      packWeatherAura: {
        weather: 'sunny',
        digSpeedBonus: 0.14,
        boneBonus: 0.08
      }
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
      summary: 'Pack Aura: +10% Pup XP & +9% Bone Yield, plus +10% Pup XP & +8% Bone Yield in Windy.',
      packXpAura: 0.10,
      packBoneAura: 0.09,
      packWeatherAura: {
        weather: 'windy',
        xpBonus: 0.10,
        boneBonus: 0.08
      }
    }
  },
  {
    key: 'dalmatian',
    name: 'Dalmatian',
    shortLabel: 'Dalmatian',
    tier: 'working',
    rank: 15,
    role: 'Spotted marathon sprinter that sets a blistering pace for the entire pack.',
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
      summary: '50% less likely to nap, +28% Pace & +15% Bone Yield in Windy. Pack Aura: +14% Walk & Dig Pace, plus +12% Pace in Windy.',
      napChanceMult: 0.50,
      packPaceAura: 0.14,
      weatherAffinity: {
        weather: 'windy',
        paceBonus: 0.28,
        boneBonus: 0.15
      },
      packWeatherAura: {
        weather: 'windy',
        paceBonus: 0.12
      }
    }
  },
  {
    key: 'redboneCoonhound',
    name: 'Redbone Coonhound',
    shortLabel: 'Redbone Coonhound',
    tier: 'working',
    rank: 16,
    role: 'Sleek mahogany scent-tracker with 5x treasure odds and pack-wide digging speed.',
    cost: 17200,
    costMult: 1.28,
    priceCap: 380000,
    walkMult: 1.26,
    digSec: 1.32,
    payoutMult: 1.66,
    scalingMult: 1.26,
    xpMult: 1.22,
    magicBonus: 0.036,
    treasureChance: 0.00090,
    barkPitch: 315,
    sizeClass: 'standard',
    highlights: ['treasure', 'walk', 'dig', 'boneYield'],
    trait: {
      name: 'Baying Trail',
      summary: '+35% personal Treasure odds & Whistle boosts pace +30% for 14s. Pack Aura: +25% Dig Speed, plus +25% Treasure odds & +14% Dig Speed in Twilight.',
      personalTreasureMult: 1.35,
      whistlePaceBonus: 0.30,
      whistleDuration: 14,
      packDigSpeedAura: 0.25,
      packWeatherAura: {
        weather: 'twilight',
        treasureBonus: 0.25,
        digSpeedBonus: 0.14
      }
    }
  },
  {
    key: 'boxer',
    name: 'Boxer',
    shortLabel: 'Boxer',
    tier: 'working',
    rank: 17,
    role: 'Bouncy athletic coach that turns play into morale and accelerates pack XP.',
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
      summary: '2.5x XP & +2 Pack Mood from Slide & Toys. Pack Aura: +18% Pup XP, plus +14% Pup XP & +8% Pace in Windy.',
      playXpMult: 2.5,
      playMoodBonus: 2,
      packXpAura: 0.18,
      packWeatherAura: {
        weather: 'windy',
        xpBonus: 0.14,
        paceBonus: 0.08
      }
    }
  },
  {
    key: 'cattleDog',
    name: 'Australian Cattle Dog',
    shortLabel: 'Cattle Dog',
    tier: 'working',
    rank: 18,
    role: 'Tireless speckled heeler with 3x treasure odds that skips naps and drives pack output.',
    cost: 25000,
    costMult: 1.29,
    priceCap: 520000,
    walkMult: 1.26,
    digSec: 1.24,
    payoutMult: 1.76,
    scalingMult: 1.30,
    xpMult: 1.20,
    magicBonus: 0.038,
    treasureChance: 0.00054,
    barkPitch: 455,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'walk', 'dig'],
    trait: {
      name: 'Outback Grit',
      summary: 'Never naps & +12% faster digs. Pack Aura: +15% Bone Yield, plus +10% Bone Yield & +8% Pack Growth in Sunny.',
      napChanceMult: 0,
      digSpeedBonus: 0.12,
      packBoneAura: 0.15,
      packWeatherAura: {
        weather: 'sunny',
        boneBonus: 0.10,
        growthBonus: 0.08
      }
    }
  },
  {
    key: 'husky',
    name: 'Siberian Husky',
    shortLabel: 'Husky',
    tier: 'working',
    rank: 19,
    role: 'Endurance snow runner that empowers the entire pack in snowfall and shines at twilight.',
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
      summary: 'Personal Twilight & Snow boosts. Pack Aura: +5% Offline earnings, +10% Pace, +2% Magic & +10% Pup XP in Snow, & +8% Pace, +1.5% Magic & +8% Pup XP in Twilight.',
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
      },
      packWeatherAura: {
        weather: 'snow',
        paceBonus: 0.10,
        magicAdd: 0.02,
        xpBonus: 0.10
      },
      extraPackWeatherAura: {
        weather: 'twilight',
        paceBonus: 0.08,
        magicAdd: 0.015,
        xpBonus: 0.08
      }
    }
  },
  {
    key: 'poodle',
    name: 'Standard Poodle',
    shortLabel: 'Poodle',
    tier: 'working',
    rank: 20,
    role: 'Clever arcane specialist with 4x treasure odds and pack-wide bonus magic drops.',
    cost: 38000,
    costMult: 1.30,
    priceCap: 740000,
    walkMult: 1.22,
    digSec: 1.42,
    payoutMult: 1.72,
    scalingMult: 1.30,
    xpMult: 1.30,
    magicBonus: 0.058,
    treasureChance: 0.00072,
    barkPitch: 465,
    sizeClass: 'standard',
    highlights: ['xp', 'magic', 'treasure', 'dig'],
    trait: {
      name: 'Arcane Scholar',
      summary: '22% personal extra Magic Bone. Pack Aura: +5% Extra Magic Bone, plus +6% Extra Magic Bone & +1.5% Magic in Rain.',
      extraMagicChance: 0.22,
      packExtraMagicChance: 0.05,
      packWeatherAura: {
        weather: 'rain',
        extraMagicChance: 0.06,
        magicAdd: 0.015
      }
    }
  },

  // =========================================================================
  // TIER 3 — NOBLE & ATHLETIC (10 breeds)
  // =========================================================================
  {
    key: 'shiba',
    name: 'Shiba Inu',
    shortLabel: 'Shiba',
    tier: 'athletic',
    rank: 21,
    role: 'Independent fortune hunter with 9x treasure odds and high magic luck.',
    cost: 52000,
    costMult: 1.31,
    priceCap: 900000,
    walkMult: 1.16,
    digSec: 1.56,
    payoutMult: 1.58,
    scalingMult: 1.28,
    xpMult: 1.18,
    magicBonus: 0.060,
    treasureChance: 0.00162,
    barkPitch: 580,
    sizeClass: 'standard',
    highlights: ['magic', 'treasure', 'boneYield', 'packGrowth'],
    trait: {
      name: 'Lucky Coin',
      summary: '16% chance for a 2.5x Lucky Dig. Pack Aura: +20% Bonus Offline Magic, plus +25% Treasure odds & +1.5% Magic in Windy.',
      luckyDigChance: 0.16,
      luckyDigMult: 2.5,
      offlineMagicBonus: 0.20,
      packWeatherAura: {
        weather: 'windy',
        treasureBonus: 0.25,
        magicAdd: 0.015
      }
    }
  },
  {
    key: 'chowChow',
    name: 'Chow Chow',
    shortLabel: 'Chow Chow',
    tier: 'athletic',
    rank: 22,
    role: 'Regal lion-maned guardian that rewards high morale and surges at 100% Max Happiness.',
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
      summary: '+28% personal Bone Yield in Joyful or better Mood. Pack Aura: +4 Cozy Floor, +14% Bone Yield in Ecstatic (+22% at 100%), +14% Bone & +2% Magic in Snow, & +12% Bone & +8% Pack Growth in Twilight.',
      cozyFloorAdd: 4,
      happyMoodBoneBonus: 0.28,
      packEcstaticBoneAura: 0.14,
      packMaxHappinessBoneAura: 0.22,
      packWeatherAura: {
        weather: 'snow',
        boneBonus: 0.14,
        magicAdd: 0.02
      },
      extraPackWeatherAura: {
        weather: 'twilight',
        boneBonus: 0.12,
        growthBonus: 0.08
      }
    }
  },
  {
    key: 'samoyed',
    name: 'Samoyed',
    shortLabel: 'Samoyed',
    tier: 'athletic',
    rank: 23,
    role: 'Beaming fluff cloud that preserves Park Mood and boosts snowy pack hauls.',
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
      summary: 'Personal +8 Pet Mood, +22% Bone Yield & +15% XP in Snow. Pack Aura: +5 Cozy Floor, 28% slower Mood decay, +11% Bone Yield in Snow, & +10% Bone Yield & +10% Pup XP in Windy.',
      cozyFloorAdd: 5,
      moodDecayMult: 0.72,
      petMoodBonus: 8,
      weatherAffinity: {
        weather: 'snow',
        boneBonus: 0.22,
        xpBonus: 0.15
      },
      packWeatherAura: {
        weather: 'snow',
        boneBonus: 0.11
      },
      extraPackWeatherAura: {
        weather: 'windy',
        boneBonus: 0.10,
        xpBonus: 0.10
      }
    }
  },
  {
    key: 'golden',
    name: 'Golden Retriever',
    shortLabel: 'Golden',
    tier: 'athletic',
    rank: 24,
    role: 'Warm-hearted anchor with 3x treasure odds, booming 3x lucky digs, and pack yield.',
    cost: 125000,
    costMult: 1.32,
    priceCap: 1550000,
    walkMult: 1.12,
    digSec: 1.54,
    payoutMult: 2.12,
    scalingMult: 1.38,
    xpMult: 1.20,
    magicBonus: 0.050,
    treasureChance: 0.00054,
    barkPitch: 390,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'xp', 'treasure'],
    trait: {
      name: 'Golden Heart',
      summary: '25% chance for a 3x Lucky Dig. Pack Aura: +9% Bone Yield, plus +12% Bone Yield & +8% chance for 2x Lucky Dig in Sunny.',
      luckyDigChance: 0.25,
      luckyDigMult: 3.0,
      packBoneAura: 0.09,
      packWeatherAura: {
        weather: 'sunny',
        boneBonus: 0.12,
        luckyDigChance: 0.08,
        luckyDigMult: 2.0
      }
    }
  },
  {
    key: 'labrador',
    name: 'Labrador Retriever',
    shortLabel: 'Labrador',
    tier: 'athletic',
    rank: 25,
    role: 'Water-loving retriever with 3x treasure odds that energizes the entire pack in Rain.',
    cost: 165000,
    costMult: 1.32,
    priceCap: 1850000,
    walkMult: 1.22,
    digSec: 1.44,
    payoutMult: 2.18,
    scalingMult: 1.40,
    xpMult: 1.22,
    magicBonus: 0.054,
    treasureChance: 0.00054,
    barkPitch: 370,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'walk', 'dig'],
    trait: {
      name: 'Water Splash',
      summary: '+8% faster digs, 2x water boost duration (36s), & +22% Bone Yield in Rain. Pack Aura: +20% walk & dig pace in Rain.',
      digSpeedBonus: 0.08,
      drinkBoostDurationMult: 2.0,
      weatherAffinity: {
        weather: 'rain',
        boneBonus: 0.22
      },
      packWeatherAura: {
        weather: 'rain',
        paceBonus: 0.20
      }
    }
  },
  {
    key: 'afghanHound',
    name: 'Afghan Hound',
    shortLabel: 'Afghan Hound',
    tier: 'athletic',
    rank: 26,
    role: 'Glamorous silk-draped sighthound with 5x treasure odds and twilight pack magic bursts.',
    cost: 188000,
    costMult: 1.32,
    priceCap: 2000000,
    walkMult: 1.36,
    digSec: 1.34,
    payoutMult: 2.10,
    scalingMult: 1.40,
    xpMult: 1.28,
    magicBonus: 0.062,
    treasureChance: 0.00090,
    barkPitch: 395,
    sizeClass: 'standard',
    highlights: ['walk', 'magic', 'xp', 'treasure'],
    trait: {
      name: 'Silken Glide',
      summary: '+22% pace & +4.5% Magic in Twilight, 25% personal extra Magic Bone. Pack Aura: +12% chance for +1 extra Magic Bone on regular digs in Twilight.',
      extraMagicChance: 0.25,
      weatherAffinity: {
        weather: 'twilight',
        paceBonus: 0.22,
        magicAdd: 0.045
      },
      packWeatherAura: {
        weather: 'twilight',
        extraMagicChance: 0.12
      }
    }
  },
  {
    key: 'malinois',
    name: 'Belgian Malinois',
    shortLabel: 'Malinois',
    tier: 'athletic',
    rank: 27,
    role: 'High-drive working dynamo with zero downtime that accelerates the pack during Treats.',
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
      summary: 'Never naps & +25% faster digs during Treats. Pack Aura: +10% Pace during Treats, plus +12% Pace & +14% Dig Speed in Sunny.',
      napChanceMult: 0,
      treatDigSpeedBonus: 0.25,
      packTreatPaceAura: 0.10,
      packWeatherAura: {
        weather: 'sunny',
        paceBonus: 0.12,
        digSpeedBonus: 0.14
      }
    }
  },
  {
    key: 'shepherd',
    name: 'German Shepherd',
    shortLabel: 'Shepherd',
    tier: 'athletic',
    rank: 28,
    role: 'Disciplined field leader with crisp 2x lucky digs and strong Pack Growth aura.',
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
      summary: '25% chance for a 2x Lucky Dig. Pack Aura: +10% Pack Growth, plus +12% Pack Growth & +10% Pup XP in Rain.',
      luckyDigChance: 0.25,
      luckyDigMult: 2.0,
      packGrowthAura: 0.10,
      packWeatherAura: {
        weather: 'rain',
        growthBonus: 0.12,
        xpBonus: 0.10
      }
    }
  },
  {
    key: 'doberman',
    name: 'Doberman',
    shortLabel: 'Doberman',
    tier: 'athletic',
    rank: 29,
    role: 'Sleek, focused sprinter whose streak escalates while lifting pack bone yield.',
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
      summary: '+6% Bone Yield per consecutive dig (up to +30%). Pack Aura: +10% Bone Yield, plus +12% Pace & +12% Bone Yield in Twilight.',
      digStreakStep: 0.06,
      digStreakMax: 0.30,
      packBoneAura: 0.10,
      packWeatherAura: {
        weather: 'twilight',
        paceBonus: 0.12,
        boneBonus: 0.12
      }
    }
  },
  {
    key: 'borzoi',
    name: 'Borzoi',
    shortLabel: 'Borzoi',
    tier: 'athletic',
    rank: 30,
    role: 'Aristocratic sighthound with unmatched stride speed, 6x treasure odds, and mystic grace.',
    cost: 360000,
    costMult: 1.34,
    priceCap: 3100000,
    walkMult: 1.40,
    digSec: 1.42,
    payoutMult: 2.26,
    scalingMult: 1.48,
    xpMult: 1.25,
    magicBonus: 0.064,
    treasureChance: 0.00108,
    barkPitch: 315,
    sizeClass: 'giant',
    highlights: ['walk', 'magic', 'treasure', 'boneYield'],
    trait: {
      name: 'Velvet Stride',
      summary: '+25% personal Bone Yield in Windy. Pack Aura: +1.5% Magic, +20% Bonus Offline Magic, plus +12% Pace & +2% Magic in Windy.',
      packMagicAura: 0.015,
      offlineMagicBonus: 0.20,
      weatherAffinity: {
        weather: 'windy',
        boneBonus: 0.25
      },
      packWeatherAura: {
        weather: 'windy',
        paceBonus: 0.12,
        magicAdd: 0.02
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
    role: 'Noble spitz powerhouse that scales with level and leads the pack swiftly through Snow.',
    cost: 450000,
    costMult: 1.34,
    priceCap: 3400000,
    walkMult: 1.14,
    digSec: 1.48,
    payoutMult: 2.38,
    scalingMult: 1.56,
    xpMult: 1.34,
    magicBonus: 0.062,
    treasureChance: 0.00072,
    barkPitch: 295,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'xp', 'magic'],
    trait: {
      name: 'Loyal Guardian',
      summary: '+1.6% Bone Yield per Dog Level, +25% Bone & +15% Pace in Snow. Pack Aura: +10% Pace in Snow, plus +10% Pace & +12% Pup XP in Twilight.',
      levelBonusRate: 0.016,
      weatherAffinity: {
        weather: 'snow',
        boneBonus: 0.25,
        paceBonus: 0.15
      },
      packWeatherAura: {
        weather: 'snow',
        paceBonus: 0.10
      },
      extraPackWeatherAura: {
        weather: 'twilight',
        paceBonus: 0.10,
        xpBonus: 0.12
      }
    }
  },
  {
    key: 'rottweiler',
    name: 'Rottweiler',
    shortLabel: 'Rottweiler',
    tier: 'giant',
    rank: 32,
    role: 'Heavy-hitting guardian built for booming Lucky Digs and escalating pack XP synergy.',
    cost: 580000,
    costMult: 1.34,
    priceCap: 3700000,
    walkMult: 1.08,
    digSec: 1.48,
    payoutMult: 2.50,
    scalingMult: 1.58,
    xpMult: 1.20,
    magicBonus: 0.060,
    treasureChance: 0.00072,
    barkPitch: 275,
    sizeClass: 'standard',
    highlights: ['boneYield', 'packGrowth', 'dig', 'xp'],
    trait: {
      name: 'Iron Stamina',
      summary: '24% chance for a 2.5x Lucky Dig & 50% shorter naps. Pack Aura: +5% × Rottweiler count Bonus XP (cap +60%), plus +14% Bone Yield & +12% Pup XP in Rain.',
      luckyDigChance: 0.24,
      luckyDigMult: 2.5,
      napDurationMult: 0.50,
      packRottweilerXpStep: 0.05,
      packWeatherAura: {
        weather: 'rain',
        boneBonus: 0.14,
        xpBonus: 0.12
      }
    }
  },
  {
    key: 'bernese',
    name: 'Bernese Mountain Dog',
    shortLabel: 'Bernese',
    tier: 'giant',
    rank: 33,
    role: 'Plush alpine giant combining 5.5x treasure, high magic odds, and snowy pack magic.',
    cost: 760000,
    costMult: 1.35,
    priceCap: 4000000,
    walkMult: 1.12,
    digSec: 1.40,
    payoutMult: 2.58,
    scalingMult: 1.62,
    xpMult: 1.28,
    magicBonus: 0.074,
    treasureChance: 0.00099,
    barkPitch: 290,
    sizeClass: 'giant',
    highlights: ['boneYield', 'xp', 'magic', 'treasure'],
    trait: {
      name: 'Alpine Fortune',
      summary: '30% extra Magic Bone, +25% Bone Yield & +4% Magic in Snow. Pack Aura: +4 Cozy Floor, +4% Magic in Snow, & +2.5% Magic & +12% Bone Yield in Windy.',
      extraMagicChance: 0.30,
      cozyFloorAdd: 4,
      weatherAffinity: {
        weather: 'snow',
        boneBonus: 0.25,
        magicAdd: 0.04
      },
      packWeatherAura: {
        weather: 'snow',
        magicAdd: 0.04
      },
      extraPackWeatherAura: {
        weather: 'windy',
        magicAdd: 0.025,
        boneBonus: 0.12
      }
    }
  },
  {
    key: 'greatPyrenees',
    name: 'Great Pyrenees',
    shortLabel: 'Great Pyrenees',
    tier: 'giant',
    rank: 34,
    role: 'Serene snow-white mountain guardian that empowers the pack across Twilight and Snow.',
    cost: 860000,
    costMult: 1.35,
    priceCap: 4100000,
    walkMult: 1.06,
    digSec: 1.50,
    payoutMult: 2.64,
    scalingMult: 1.64,
    xpMult: 1.26,
    magicBonus: 0.072,
    treasureChance: 0.00081,
    barkPitch: 248,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'magic', 'xp'],
    trait: {
      name: 'Mountain Watch',
      summary: 'Pack Aura: +5 Cozy Floor, 20% slower Mood decay, +14% Offline earnings, & +12% Bone Yield + +3% Magic in Twilight & Snow.',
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
      },
      packWeatherAura: {
        weather: 'twilight',
        boneBonus: 0.12,
        magicAdd: 0.03
      },
      extraPackWeatherAura: {
        weather: 'snow',
        boneBonus: 0.12,
        magicAdd: 0.03
      }
    }
  },
  {
    key: 'newfoundland',
    name: 'Newfoundland',
    shortLabel: 'Newfoundland',
    tier: 'giant',
    rank: 35,
    role: 'Gentle bear-like water giant that powers up the entire pack during Rain showers.',
    cost: 980000,
    costMult: 1.35,
    priceCap: 4200000,
    walkMult: 1.02,
    digSec: 1.54,
    payoutMult: 2.68,
    scalingMult: 1.65,
    xpMult: 1.24,
    magicBonus: 0.072,
    treasureChance: 0.00081,
    barkPitch: 250,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'magic', 'treasure'],
    trait: {
      name: 'Tidebringer',
      summary: '+35% Bone Yield & +5% Magic in Rain. Pack Aura: +15% Bone Yield & +3% Magic in Rain, +12% Offline earnings & +15% Bonus Offline Magic.',
      offlineBonus: 0.12,
      offlineMagicBonus: 0.15,
      weatherAffinity: {
        weather: 'rain',
        boneBonus: 0.35,
        magicAdd: 0.05
      },
      packWeatherAura: {
        weather: 'rain',
        boneBonus: 0.15,
        magicAdd: 0.03
      }
    }
  },
  {
    key: 'saintBernard',
    name: 'Saint Bernard',
    shortLabel: 'St. Bernard',
    tier: 'giant',
    rank: 36,
    role: 'Warm alpine rescuer that anchors park mood, pack yield, snow XP, and away gains.',
    cost: 1250000,
    costMult: 1.35,
    priceCap: 4350000,
    walkMult: 0.98,
    digSec: 1.58,
    payoutMult: 2.76,
    scalingMult: 1.68,
    xpMult: 1.26,
    magicBonus: 0.070,
    treasureChance: 0.00090,
    barkPitch: 245,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'xp', 'magic'],
    trait: {
      name: 'Alpine Rescue',
      summary: 'Personal +32% Bone Yield & +20% XP in Snow. Pack Aura: +6 Cozy Floor, +16% Bone Yield, +18% Offline earnings, +15% Pup XP in Snow, & +14% Bone Yield & +10% Pup XP in Rain.',
      cozyFloorAdd: 6,
      packBoneAura: 0.16,
      offlineBonus: 0.18,
      weatherAffinity: {
        weather: 'snow',
        boneBonus: 0.32,
        xpBonus: 0.20
      },
      packWeatherAura: {
        weather: 'snow',
        xpBonus: 0.15
      },
      extraPackWeatherAura: {
        weather: 'rain',
        boneBonus: 0.14,
        xpBonus: 0.10
      }
    }
  },
  {
    key: 'greatDane',
    name: 'Great Dane',
    shortLabel: 'Great Dane',
    tier: 'giant',
    rank: 37,
    role: 'Towering powerhouse with huge strides, booming lucky digs, and colossal pack yield.',
    cost: 1500000,
    costMult: 1.36,
    priceCap: 4450000,
    walkMult: 1.24,
    digSec: 1.46,
    payoutMult: 2.90,
    scalingMult: 1.72,
    xpMult: 1.26,
    magicBonus: 0.070,
    treasureChance: 0.00090,
    barkPitch: 235,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'walk', 'magic'],
    trait: {
      name: 'Colossal Haul',
      summary: '24% chance for a 2.5x Lucky Dig. Pack Aura: +18% Bone Yield, plus +16% Bone Yield & +10% Pack Growth in Sunny.',
      packBoneAura: 0.18,
      luckyDigChance: 0.24,
      luckyDigMult: 2.5,
      packWeatherAura: {
        weather: 'sunny',
        boneBonus: 0.16,
        growthBonus: 0.10
      }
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
    treasureChance: 0.00099,
    barkPitch: 215,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'xp', 'magic'],
    trait: {
      name: 'Ursine Might',
      summary: '24% chance for 2.5x Lucky Dig, +1.2% Bone Yield per Dog Level, & personal Snow boosts. Pack Aura: +12% Pack Growth, +16% Bone Yield, +16% Bone & +10% Pack Growth in Snow, & +14% Bone & +10% Pack Growth in Windy.',
      packGrowthAura: 0.12,
      packBoneAura: 0.16,
      luckyDigChance: 0.24,
      luckyDigMult: 2.5,
      levelBonusRate: 0.012,
      weatherAffinity: {
        weather: 'snow',
        boneBonus: 0.30,
        paceBonus: 0.18
      },
      packWeatherAura: {
        weather: 'snow',
        boneBonus: 0.16,
        growthBonus: 0.10
      },
      extraPackWeatherAura: {
        weather: 'windy',
        boneBonus: 0.14,
        growthBonus: 0.10
      }
    }
  },
  {
    key: 'irishWolfhound',
    name: 'Irish Wolfhound',
    shortLabel: 'Wolfhound',
    tier: 'giant',
    rank: 39,
    role: 'Tallest shaggy legend in the park with 7x treasure odds, empowering pack magic and relics.',
    cost: 1800000,
    costMult: 1.36,
    priceCap: 4500000,
    walkMult: 1.22,
    digSec: 1.44,
    payoutMult: 3.05,
    scalingMult: 1.76,
    xpMult: 1.30,
    magicBonus: 0.080,
    treasureChance: 0.00126,
    barkPitch: 220,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'magic', 'treasure'],
    trait: {
      name: 'Ancient Legend',
      summary: '35% personal extra Magic Bone. Pack Aura: +45% Treasure, +3.5% Magic, +15% Bonus Offline Magic, plus +30% Treasure, +2.5% Magic & +6% Extra Magic Bone in Rain.',
      packTreasureAura: 0.45,
      packMagicAura: 0.035,
      extraMagicChance: 0.35,
      offlineMagicBonus: 0.15,
      packWeatherAura: {
        weather: 'rain',
        treasureBonus: 0.30,
        magicAdd: 0.025,
        extraMagicChance: 0.06
      }
    }
  },
  {
    key: 'komondor',
    name: 'Komondor',
    shortLabel: 'Komondor',
    tier: 'giant',
    rank: 40,
    role: 'Iconic corded-coat apex guardian uniting pack wealth, magic, 7.5x relics, and serene morale.',
    cost: 2200000,
    costMult: 1.36,
    priceCap: 4600000,
    walkMult: 1.18,
    digSec: 1.30,
    payoutMult: 3.65,
    scalingMult: 1.92,
    xpMult: 1.32,
    magicBonus: 0.085,
    treasureChance: 0.00135,
    barkPitch: 210,
    sizeClass: 'giant',
    highlights: ['boneYield', 'packGrowth', 'magic', 'treasure'],
    trait: {
      name: 'Corded Crown',
      summary: '28% chance for 3x Lucky Dig & 40% extra Magic Bone. Pack Aura: +22% Bone, +4% Magic, +50% Treasure, +6 Cozy Floor, 22% slower Mood decay, +10% Offline, +25% Offline Magic, plus +15% Bone, +2.5% Magic & +25% Treasure in Sunny.',
      packBoneAura: 0.22,
      packMagicAura: 0.04,
      packTreasureAura: 0.50,
      cozyFloorAdd: 6,
      moodDecayMult: 0.78,
      offlineBonus: 0.10,
      luckyDigChance: 0.28,
      luckyDigMult: 3.0,
      extraMagicChance: 0.40,
      offlineMagicBonus: 0.25,
      packWeatherAura: {
        weather: 'sunny',
        boneBonus: 0.15,
        magicAdd: 0.025,
        treasureBonus: 0.25
      }
    }
  }
];

export const BREED_BY_KEY: Record<string, BreedDefinition> = Object.fromEntries(
  BREED_LIST.map(b => [b.key, b])
);
