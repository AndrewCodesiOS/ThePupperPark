/**
 * Pure Pack Aura aggregation, cap enforcement, and Pack Synergy Grader for PupperPark.
 * Shared across live gameplay, HUD rate estimates, offline timeline slices, and the
 * Stats -> Pack Report inspector modal so every number stays 100% consistent.
 */

import {
  BREED_BY_KEY,
  getBreedPackWeatherAuras,
  weatherMatchesAffinity,
  type BreedWeatherId
} from './breeds';

export const PACK_AURA_CAPS = {
  packBoneAura: 1.50,
  packPaceAura: 0.60,
  packXpAura: 1.20,
  packRottweilerXpAura: 0.60,
  packMagicAura: 0.18,
  packGrowthAura: 0.80,
  packTreasureAura: 2.50,
  packDigSpeedAura: 0.60,
  packLuckyDigChance: 0.30,
  packExtraMagicChance: 0.25,
  packPetXpAura: 1.00,
  moodDecayFloorMult: 0.40, // max 60% reduction
  offlineRateCap: 0.75,
  offlineMagicBonusCap: 0.50
} as const;

export interface PackAuraRosterEntry {
  breed: string;
}

export interface PackAuraContext {
  weatherId: BreedWeatherId;
  anyTreatActive: boolean;
  moodTier: 'cozy' | 'happy' | 'joyful' | 'ecstatic';
  isMaxHappiness: boolean;
  currentOfflineRate?: number;
}

export interface PackTraitBonuses {
  cozyFloorAdd: number;
  moodDecayMult: number;
  offlineBonus: number;
  offlineMagicBonus: number;
  packBoneAura: number;
  packPaceAura: number;
  packXpAura: number;
  packRottweilerXpAura: number;
  rottweilerCount: number;
  packMagicAura: number;
  packGrowthAura: number;
  packTreasureAura: number;
  packDigSpeedAura: number;
  packLuckyDigChance: number;
  packLuckyDigMult: number;
  packExtraMagicChance: number;
  packPetXpAura: number;
}

export interface AuraContributor {
  breedKey: string;
  breedName: string;
  count: number;
  totalValue: number;
  conditionLabel?: string;
}

export interface AuraBreakdownRow {
  id: string;
  label: string;
  unit: 'pct' | 'flat' | 'decay' | 'lucky';
  activeValue: number;
  rawValue: number;
  cap: number | null;
  overcapValue: number;
  atCap: boolean;
  extraLabel?: string;
  contributors: AuraContributor[];
}

export interface ConditionalAuraStatusRow {
  breedKey: string;
  breedName: string;
  count: number;
  triggerLabel: string;
  effectLabel: string;
  isActive: boolean;
  note?: string;
}

export interface PackSynergyReport {
  grade: 'S+' | 'S' | 'A+' | 'A' | 'B+' | 'B' | 'C' | 'D';
  archetype: string;
  totalScore: number;
  pillars: {
    coverage: number;
    efficiency: number;
    synergy: number;
    power: number;
  };
  bonuses: PackTraitBonuses;
  rows: AuraBreakdownRow[];
  conditionals: ConditionalAuraStatusRow[];
  tips: string[];
  overcapCount: number;
  totalOvercapPctPoints: number;
}

function formatPctClean(val: number): string {
  const pct = Math.round(val * 1000) / 10;
  return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
}

export function formatWeatherLabel(weather: BreedWeatherId): string {
  switch (weather) {
    case 'sunny':
      return 'Sunny';
    case 'windy':
      return 'Windy';
    case 'rain':
      return 'Rain';
    case 'heavyRain':
      return 'Heavy Rain';
    case 'snow':
      return 'Snow';
    case 'twilight':
      return 'Twilight';
    case 'aurora':
      return 'Aurora';
    default:
      return String(weather);
  }
}

export function computePackCozyFloorBonus(roster: readonly PackAuraRosterEntry[]): number {
  let cozyFloorAdd = 0;
  if (!Array.isArray(roster)) return 0;
  for (const entry of roster) {
    const def = BREED_BY_KEY[entry.breed] || BREED_BY_KEY.aussie;
    if (def?.trait?.cozyFloorAdd) {
      cozyFloorAdd += def.trait.cozyFloorAdd;
    }
  }
  return cozyFloorAdd;
}

export function computePackTraitBonuses(
  roster: readonly PackAuraRosterEntry[],
  ctx: PackAuraContext
): PackTraitBonuses {
  let cozyFloorAdd = 0;
  let moodDecayMult = 1;
  let offlineBonus = 0;
  let offlineMagicBonus = 0;
  let packBoneAura = 0;
  let packPaceAura = 0;
  let packXpAura = 0;
  let packMagicAura = 0;
  let packGrowthAura = 0;
  let packTreasureAura = 0;
  let packDigSpeedAura = 0;
  let packLuckyDigChance = 0;
  let packLuckyDigMult = 1;
  let packExtraMagicChance = 0;
  let packPetXpAura = 0;
  let rottweilerCount = 0;
  let rottweilerStep = 0;

  if (Array.isArray(roster)) {
    for (const entry of roster) {
      const def = BREED_BY_KEY[entry.breed] || BREED_BY_KEY.aussie;
      const trait = def?.trait;
      if (!trait) continue;

      if (trait.cozyFloorAdd) cozyFloorAdd += trait.cozyFloorAdd;
      if (trait.moodDecayMult) moodDecayMult *= trait.moodDecayMult;
      if (trait.offlineBonus) offlineBonus += trait.offlineBonus;
      if (trait.offlineMagicBonus) offlineMagicBonus += trait.offlineMagicBonus;
      if (trait.packBoneAura) packBoneAura += trait.packBoneAura;
      if (trait.packPaceAura) packPaceAura += trait.packPaceAura;
      if (trait.packXpAura) packXpAura += trait.packXpAura;
      if (trait.packMagicAura) packMagicAura += trait.packMagicAura;
      if (trait.packGrowthAura) packGrowthAura += trait.packGrowthAura;
      if (trait.packTreasureAura) packTreasureAura += trait.packTreasureAura;
      if (trait.packDigSpeedAura) packDigSpeedAura += trait.packDigSpeedAura;
      if (trait.packLuckyDigChance && trait.packLuckyDigMult && trait.packLuckyDigMult > 1) {
        packLuckyDigChance += trait.packLuckyDigChance;
        packLuckyDigMult = Math.max(packLuckyDigMult, trait.packLuckyDigMult);
      }
      if (trait.packExtraMagicChance) packExtraMagicChance += trait.packExtraMagicChance;
      if (trait.packPetXpAura) packPetXpAura += trait.packPetXpAura;

      if (ctx.anyTreatActive) {
        if (trait.packTreatBoneAura) packBoneAura += trait.packTreatBoneAura;
        if (trait.packTreatPaceAura) packPaceAura += trait.packTreatPaceAura;
      }

      if (ctx.isMaxHappiness && trait.packMaxHappinessBoneAura) {
        packBoneAura += trait.packMaxHappinessBoneAura;
      } else if (ctx.moodTier === 'ecstatic' && trait.packEcstaticBoneAura) {
        packBoneAura += trait.packEcstaticBoneAura;
      }

      if (trait.packRottweilerXpStep && trait.packRottweilerXpStep > 0) {
        rottweilerCount += 1;
        rottweilerStep = Math.max(rottweilerStep, trait.packRottweilerXpStep);
      }

      for (const weatherAura of getBreedPackWeatherAuras(trait)) {
        if (!weatherMatchesAffinity(weatherAura.weather, ctx.weatherId)) continue;
        if (weatherAura.paceBonus) packPaceAura += weatherAura.paceBonus;
        if (weatherAura.boneBonus) packBoneAura += weatherAura.boneBonus;
        if (weatherAura.digSpeedBonus) packDigSpeedAura += weatherAura.digSpeedBonus;
        if (weatherAura.magicAdd) packMagicAura += weatherAura.magicAdd;
        if (weatherAura.xpBonus) packXpAura += weatherAura.xpBonus;
        if (weatherAura.extraMagicChance) packExtraMagicChance += weatherAura.extraMagicChance;
        if (weatherAura.growthBonus) packGrowthAura += weatherAura.growthBonus;
        if (weatherAura.treasureBonus) packTreasureAura += weatherAura.treasureBonus;
        if (weatherAura.luckyDigChance && weatherAura.luckyDigMult && weatherAura.luckyDigMult > 1) {
          packLuckyDigChance += weatherAura.luckyDigChance;
          packLuckyDigMult = Math.max(packLuckyDigMult, weatherAura.luckyDigMult);
        }
      }
    }
  }

  const rawRottweilerXp = rottweilerCount * rottweilerCount * rottweilerStep;

  return {
    cozyFloorAdd,
    moodDecayMult: Math.max(PACK_AURA_CAPS.moodDecayFloorMult, moodDecayMult),
    offlineBonus: Math.min(PACK_AURA_CAPS.offlineRateCap, Math.round(offlineBonus * 1000) / 1000),
    offlineMagicBonus: Math.min(
      PACK_AURA_CAPS.offlineMagicBonusCap,
      Math.round(offlineMagicBonus * 1000) / 1000
    ),
    packBoneAura: Math.min(PACK_AURA_CAPS.packBoneAura, Math.round(packBoneAura * 10000) / 10000),
    packPaceAura: Math.min(PACK_AURA_CAPS.packPaceAura, Math.round(packPaceAura * 10000) / 10000),
    packXpAura: Math.min(PACK_AURA_CAPS.packXpAura, Math.round(packXpAura * 10000) / 10000),
    packRottweilerXpAura: Math.min(
      PACK_AURA_CAPS.packRottweilerXpAura,
      Math.round(rawRottweilerXp * 10000) / 10000
    ),
    rottweilerCount,
    packMagicAura: Math.min(PACK_AURA_CAPS.packMagicAura, Math.round(packMagicAura * 10000) / 10000),
    packGrowthAura: Math.min(PACK_AURA_CAPS.packGrowthAura, Math.round(packGrowthAura * 10000) / 10000),
    packTreasureAura: Math.min(PACK_AURA_CAPS.packTreasureAura, Math.round(packTreasureAura * 10000) / 10000),
    packDigSpeedAura: Math.min(PACK_AURA_CAPS.packDigSpeedAura, Math.round(packDigSpeedAura * 10000) / 10000),
    packLuckyDigChance: Math.min(
      PACK_AURA_CAPS.packLuckyDigChance,
      Math.round(packLuckyDigChance * 10000) / 10000
    ),
    packLuckyDigMult: packLuckyDigChance > 0 ? packLuckyDigMult : 1,
    packExtraMagicChance: Math.min(
      PACK_AURA_CAPS.packExtraMagicChance,
      Math.round(packExtraMagicChance * 10000) / 10000
    ),
    packPetXpAura: Math.min(PACK_AURA_CAPS.packPetXpAura, Math.round(packPetXpAura * 10000) / 10000)
  };
}

export function buildPackSynergyReport(
  roster: readonly PackAuraRosterEntry[],
  ctx: PackAuraContext
): PackSynergyReport {
  const bonuses = computePackTraitBonuses(roster, ctx);
  const breedCounts = new Map<string, number>();
  for (const entry of roster) {
    const key = BREED_BY_KEY[entry.breed] ? entry.breed : 'aussie';
    breedCounts.set(key, (breedCounts.get(key) || 0) + 1);
  }

  const contribMap: Record<string, AuraContributor[]> = {
    bone: [],
    pace: [],
    digSpeed: [],
    xp: [],
    rottweilerXp: [],
    magic: [],
    extraMagic: [],
    luckyDig: [],
    growth: [],
    treasure: [],
    petXp: [],
    cozyFloor: [],
    moodDecay: [],
    offline: [],
    offlineMagic: []
  };

  const rawTotals: Record<string, number> = {
    bone: 0,
    pace: 0,
    digSpeed: 0,
    xp: 0,
    rottweilerXp: 0,
    magic: 0,
    extraMagic: 0,
    luckyDig: 0,
    growth: 0,
    treasure: 0,
    petXp: 0,
    cozyFloor: 0,
    offline: 0,
    offlineMagic: 0
  };
  let rawMoodDecayMult = 1;

  const conditionals: ConditionalAuraStatusRow[] = [];

  const pushContrib = (
    bucket: string,
    breedKey: string,
    breedName: string,
    count: number,
    totalValue: number,
    conditionLabel?: string
  ) => {
    if (totalValue <= 0) return;
    contribMap[bucket].push({ breedKey, breedName, count, totalValue, conditionLabel });
    rawTotals[bucket] += totalValue;
  };

  let rankSum = 0;
  let totalDogs = 0;
  let activeConditionalCount = 0;

  for (const [breedKey, count] of breedCounts.entries()) {
    const def = BREED_BY_KEY[breedKey];
    if (!def) continue;
    const trait = def.trait;
    rankSum += def.rank * count;
    totalDogs += count;

    if (trait.packBoneAura) pushContrib('bone', breedKey, def.shortLabel, count, trait.packBoneAura * count);
    if (trait.packPaceAura) pushContrib('pace', breedKey, def.shortLabel, count, trait.packPaceAura * count);
    if (trait.packDigSpeedAura) pushContrib('digSpeed', breedKey, def.shortLabel, count, trait.packDigSpeedAura * count);
    if (trait.packXpAura) pushContrib('xp', breedKey, def.shortLabel, count, trait.packXpAura * count);
    if (trait.packMagicAura) pushContrib('magic', breedKey, def.shortLabel, count, trait.packMagicAura * count);
    if (trait.packExtraMagicChance) {
      pushContrib('extraMagic', breedKey, def.shortLabel, count, trait.packExtraMagicChance * count);
    }
    if (trait.packLuckyDigChance && trait.packLuckyDigMult && trait.packLuckyDigMult > 1) {
      pushContrib('luckyDig', breedKey, def.shortLabel, count, trait.packLuckyDigChance * count);
    }
    if (trait.packGrowthAura) pushContrib('growth', breedKey, def.shortLabel, count, trait.packGrowthAura * count);
    if (trait.packTreasureAura) pushContrib('treasure', breedKey, def.shortLabel, count, trait.packTreasureAura * count);
    if (trait.packPetXpAura) pushContrib('petXp', breedKey, def.shortLabel, count, trait.packPetXpAura * count);
    if (trait.cozyFloorAdd) pushContrib('cozyFloor', breedKey, def.shortLabel, count, trait.cozyFloorAdd * count);
    if (typeof trait.moodDecayMult === 'number' && trait.moodDecayMult < 1) {
      const combinedMult = Math.pow(trait.moodDecayMult, count);
      rawMoodDecayMult *= combinedMult;
      contribMap.moodDecay.push({
        breedKey,
        breedName: def.shortLabel,
        count,
        totalValue: 1 - combinedMult
      });
    }
    if (trait.offlineBonus) pushContrib('offline', breedKey, def.shortLabel, count, trait.offlineBonus * count);
    if (trait.offlineMagicBonus) {
      pushContrib('offlineMagic', breedKey, def.shortLabel, count, trait.offlineMagicBonus * count);
    }

    if (trait.packRottweilerXpStep && trait.packRottweilerXpStep > 0) {
      const totalRotXp = count * count * trait.packRottweilerXpStep;
      pushContrib('rottweilerXp', breedKey, def.shortLabel, count, totalRotXp, `${count}×${count}×5%`);
    }

    // Treat-gated Pack Auras
    if (trait.packTreatBoneAura) {
      const val = trait.packTreatBoneAura * count;
      if (ctx.anyTreatActive) {
        pushContrib('bone', breedKey, def.shortLabel, count, val, 'Treats');
        activeConditionalCount += 1;
      }
      conditionals.push({
        breedKey,
        breedName: def.shortLabel,
        count,
        triggerLabel: 'Any Treat Active',
        effectLabel: `+${formatPctClean(val)}% Bone Yield`,
        isActive: ctx.anyTreatActive
      });
    }
    if (trait.packTreatPaceAura) {
      const val = trait.packTreatPaceAura * count;
      if (ctx.anyTreatActive) {
        pushContrib('pace', breedKey, def.shortLabel, count, val, 'Treats');
        activeConditionalCount += 1;
      }
      conditionals.push({
        breedKey,
        breedName: def.shortLabel,
        count,
        triggerLabel: 'Any Treat Active',
        effectLabel: `+${formatPctClean(val)}% Walk & Dig Pace`,
        isActive: ctx.anyTreatActive
      });
    }

    // Mood-gated Pack Aura (Chow Chow)
    if (trait.packEcstaticBoneAura || trait.packMaxHappinessBoneAura) {
      const ecstVal = (trait.packEcstaticBoneAura || 0) * count;
      const maxVal = (trait.packMaxHappinessBoneAura || ecstVal) * count;
      if (ctx.isMaxHappiness && maxVal > 0) {
        pushContrib('bone', breedKey, def.shortLabel, count, maxVal, '100% Max Mood');
        activeConditionalCount += 1;
      } else if (ctx.moodTier === 'ecstatic' && ecstVal > 0) {
        pushContrib('bone', breedKey, def.shortLabel, count, ecstVal, 'Ecstatic');
        activeConditionalCount += 1;
      }
      conditionals.push({
        breedKey,
        breedName: def.shortLabel,
        count,
        triggerLabel: ctx.isMaxHappiness ? '100% Max Happiness' : 'Ecstatic / 100% Mood',
        effectLabel: ctx.isMaxHappiness
          ? `+${formatPctClean(maxVal)}% Bone Yield`
          : `+${formatPctClean(ecstVal)}% Bone (+${formatPctClean(maxVal)}% at 100%)`,
        isActive: ctx.moodTier === 'ecstatic' || ctx.isMaxHappiness,
        note:
          ctx.moodTier === 'ecstatic' && !ctx.isMaxHappiness
            ? `Reach 100% Mood for +${formatPctClean(maxVal - ecstVal)}% more`
            : undefined
      });
    }

    // Weather-gated Pack Auras
    const weatherAuras = getBreedPackWeatherAuras(trait);
    for (const wa of weatherAuras) {
      const matched = weatherMatchesAffinity(wa.weather, ctx.weatherId);
      const wLabel = formatWeatherLabel(wa.weather);
      const parts: string[] = [];
      if (wa.boneBonus) {
        const val = wa.boneBonus * count;
        parts.push(`+${formatPctClean(val)}% Bone Yield`);
        if (matched) pushContrib('bone', breedKey, def.shortLabel, count, val, wLabel);
      }
      if (wa.paceBonus) {
        const val = wa.paceBonus * count;
        parts.push(`+${formatPctClean(val)}% Pace`);
        if (matched) pushContrib('pace', breedKey, def.shortLabel, count, val, wLabel);
      }
      if (wa.digSpeedBonus) {
        const val = wa.digSpeedBonus * count;
        parts.push(`+${formatPctClean(val)}% Dig Speed`);
        if (matched) pushContrib('digSpeed', breedKey, def.shortLabel, count, val, wLabel);
      }
      if (wa.xpBonus) {
        const val = wa.xpBonus * count;
        parts.push(`+${formatPctClean(val)}% Pup XP`);
        if (matched) pushContrib('xp', breedKey, def.shortLabel, count, val, wLabel);
      }
      if (wa.magicAdd) {
        const val = wa.magicAdd * count;
        parts.push(`+${formatPctClean(val)}% Magic`);
        if (matched) pushContrib('magic', breedKey, def.shortLabel, count, val, wLabel);
      }
      if (wa.extraMagicChance) {
        const val = wa.extraMagicChance * count;
        parts.push(`+${formatPctClean(val)}% Extra Magic`);
        if (matched) pushContrib('extraMagic', breedKey, def.shortLabel, count, val, wLabel);
      }
      if (wa.growthBonus) {
        const val = wa.growthBonus * count;
        parts.push(`+${formatPctClean(val)}% Pack Growth`);
        if (matched) pushContrib('growth', breedKey, def.shortLabel, count, val, wLabel);
      }
      if (wa.treasureBonus) {
        const val = wa.treasureBonus * count;
        parts.push(`+${formatPctClean(val)}% Treasure`);
        if (matched) pushContrib('treasure', breedKey, def.shortLabel, count, val, wLabel);
      }
      if (wa.luckyDigChance && wa.luckyDigMult && wa.luckyDigMult > 1) {
        const val = wa.luckyDigChance * count;
        const multStr = Number.isInteger(wa.luckyDigMult) ? `${wa.luckyDigMult}x` : `${wa.luckyDigMult}x`;
        parts.push(`+${formatPctClean(val)}% Lucky Dig (${multStr})`);
        if (matched) pushContrib('luckyDig', breedKey, def.shortLabel, count, val, wLabel);
      }
      if (matched) activeConditionalCount += 1;
      if (parts.length > 0) {
        conditionals.push({
          breedKey,
          breedName: def.shortLabel,
          count,
          triggerLabel: `${wLabel} Weather`,
          effectLabel: parts.join(' · '),
          isActive: matched
        });
      }
    }
  }

  const makePctRow = (
    id: string,
    label: string,
    activeValue: number,
    rawValue: number,
    cap: number,
    contributors: AuraContributor[],
    unit: 'pct' | 'lucky' = 'pct',
    extraLabel?: string
  ): AuraBreakdownRow => {
    const cleanRaw = Math.round(rawValue * 10000) / 10000;
    const overcapValue = Math.max(0, Math.round((cleanRaw - cap) * 10000) / 10000);
    return {
      id,
      label,
      unit,
      activeValue,
      rawValue: cleanRaw,
      cap,
      overcapValue,
      atCap: activeValue >= cap - 1e-6,
      extraLabel,
      contributors
    };
  };

  const rows: AuraBreakdownRow[] = [];
  if (rawTotals.bone > 0) {
    rows.push(
      makePctRow('bone', 'Bone Yield', bonuses.packBoneAura, rawTotals.bone, PACK_AURA_CAPS.packBoneAura, contribMap.bone)
    );
  }
  if (rawTotals.pace > 0) {
    rows.push(
      makePctRow('pace', 'Walk & Dig Pace', bonuses.packPaceAura, rawTotals.pace, PACK_AURA_CAPS.packPaceAura, contribMap.pace)
    );
  }
  if (rawTotals.digSpeed > 0) {
    rows.push(
      makePctRow(
        'digSpeed',
        'Dig Speed',
        bonuses.packDigSpeedAura,
        rawTotals.digSpeed,
        PACK_AURA_CAPS.packDigSpeedAura,
        contribMap.digSpeed
      )
    );
  }
  if (rawTotals.xp > 0) {
    rows.push(
      makePctRow('xp', 'Pup XP', bonuses.packXpAura, rawTotals.xp, PACK_AURA_CAPS.packXpAura, contribMap.xp)
    );
  }
  if (rawTotals.rottweilerXp > 0) {
    rows.push(
      makePctRow(
        'rottweilerXp',
        'Rottweiler XP Synergy',
        bonuses.packRottweilerXpAura,
        rawTotals.rottweilerXp,
        PACK_AURA_CAPS.packRottweilerXpAura,
        contribMap.rottweilerXp,
        'pct',
        'Stacks separately'
      )
    );
  }
  if (rawTotals.magic > 0) {
    rows.push(
      makePctRow('magic', 'Magic Chance', bonuses.packMagicAura, rawTotals.magic, PACK_AURA_CAPS.packMagicAura, contribMap.magic)
    );
  }
  if (rawTotals.extraMagic > 0) {
    rows.push(
      makePctRow(
        'extraMagic',
        'Extra Magic Bone',
        bonuses.packExtraMagicChance,
        rawTotals.extraMagic,
        PACK_AURA_CAPS.packExtraMagicChance,
        contribMap.extraMagic
      )
    );
  }
  if (rawTotals.luckyDig > 0) {
    rows.push(
      makePctRow(
        'luckyDig',
        `Lucky Dig (${bonuses.packLuckyDigMult}x)`,
        bonuses.packLuckyDigChance,
        rawTotals.luckyDig,
        PACK_AURA_CAPS.packLuckyDigChance,
        contribMap.luckyDig,
        'lucky'
      )
    );
  }
  if (rawTotals.growth > 0) {
    rows.push(
      makePctRow(
        'growth',
        'Pack Growth',
        bonuses.packGrowthAura,
        rawTotals.growth,
        PACK_AURA_CAPS.packGrowthAura,
        contribMap.growth
      )
    );
  }
  if (rawTotals.treasure > 0) {
    rows.push(
      makePctRow(
        'treasure',
        'Treasure Odds',
        bonuses.packTreasureAura,
        rawTotals.treasure,
        PACK_AURA_CAPS.packTreasureAura,
        contribMap.treasure
      )
    );
  }
  if (rawTotals.petXp > 0) {
    rows.push(
      makePctRow(
        'petXp',
        'Petting XP',
        bonuses.packPetXpAura,
        rawTotals.petXp,
        PACK_AURA_CAPS.packPetXpAura,
        contribMap.petXp,
        'pct',
        'Active play'
      )
    );
  }
  if (rawTotals.cozyFloor > 0) {
    rows.push({
      id: 'cozyFloor',
      label: 'Cozy Mood Floor',
      unit: 'flat',
      activeValue: bonuses.cozyFloorAdd,
      rawValue: rawTotals.cozyFloor,
      cap: null,
      overcapValue: 0,
      atCap: false,
      contributors: contribMap.cozyFloor
    });
  }
  if (rawMoodDecayMult < 1) {
    const rawReduction = Math.round((1 - rawMoodDecayMult) * 10000) / 10000;
    const activeReduction = Math.round((1 - bonuses.moodDecayMult) * 10000) / 10000;
    const maxReduction = 1 - PACK_AURA_CAPS.moodDecayFloorMult;
    rows.push({
      id: 'moodDecay',
      label: 'Mood Decay Slowdown',
      unit: 'decay',
      activeValue: activeReduction,
      rawValue: rawReduction,
      cap: maxReduction,
      overcapValue: Math.max(0, Math.round((rawReduction - maxReduction) * 10000) / 10000),
      atCap: bonuses.moodDecayMult <= PACK_AURA_CAPS.moodDecayFloorMult + 1e-6,
      contributors: contribMap.moodDecay
    });
  }
  if (rawTotals.offline > 0) {
    const atCap =
      typeof ctx.currentOfflineRate === 'number'
        ? ctx.currentOfflineRate >= PACK_AURA_CAPS.offlineRateCap - 1e-6
        : bonuses.offlineBonus >= PACK_AURA_CAPS.offlineRateCap - 1e-6;
    rows.push({
      id: 'offline',
      label: 'Offline Earnings',
      unit: 'pct',
      activeValue: bonuses.offlineBonus,
      rawValue: Math.round(rawTotals.offline * 10000) / 10000,
      cap: PACK_AURA_CAPS.offlineRateCap,
      overcapValue: Math.max(0, Math.round((rawTotals.offline - PACK_AURA_CAPS.offlineRateCap) * 10000) / 10000),
      atCap,
      extraLabel: '75% total rate cap',
      contributors: contribMap.offline
    });
  }
  if (rawTotals.offlineMagic > 0) {
    rows.push(
      makePctRow(
        'offlineMagic',
        'Bonus Offline Magic',
        bonuses.offlineMagicBonus,
        rawTotals.offlineMagic,
        PACK_AURA_CAPS.offlineMagicBonusCap,
        contribMap.offlineMagic
      )
    );
  }

  // Sort conditionals: active first, then standby
  conditionals.sort((a, b) => Number(b.isActive) - Number(a.isActive));

  // Grade calculation across 4 balanced pillars (0–100 each)
  const coreMultiplierChecks = [
    bonuses.packBoneAura > 0,
    bonuses.packPaceAura > 0,
    bonuses.packDigSpeedAura > 0,
    bonuses.packXpAura > 0 || bonuses.packRottweilerXpAura > 0,
    bonuses.packMagicAura > 0 || bonuses.packExtraMagicChance > 0,
    bonuses.packLuckyDigChance > 0,
    bonuses.packGrowthAura > 0,
    bonuses.packTreasureAura > 0
  ];
  const coveredCategories = coreMultiplierChecks.filter(Boolean).length;
  const coverage = Math.min(100, Math.round((coveredCategories / 7) * 100));

  const overcappedRows = rows.filter(r => r.overcapValue > 0.005);
  const overcapCount = overcappedRows.length;
  const totalOvercapPctPoints = Math.round(
    overcappedRows.reduce((sum, r) => sum + r.overcapValue * 100, 0) * 10
  ) / 10;
  const efficiency = Math.max(
    25,
    Math.min(100, Math.round(100 - overcapCount * 10 - Math.min(45, totalOvercapPctPoints * 0.55)))
  );

  // Depth of active aura power relative to caps
  const fillRatios = [
    bonuses.packBoneAura / PACK_AURA_CAPS.packBoneAura,
    bonuses.packPaceAura / PACK_AURA_CAPS.packPaceAura,
    bonuses.packDigSpeedAura / PACK_AURA_CAPS.packDigSpeedAura,
    (bonuses.packXpAura + bonuses.packRottweilerXpAura) / PACK_AURA_CAPS.packXpAura,
    (bonuses.packMagicAura / PACK_AURA_CAPS.packMagicAura +
      bonuses.packExtraMagicChance / PACK_AURA_CAPS.packExtraMagicChance) * 0.5,
    bonuses.packLuckyDigChance / PACK_AURA_CAPS.packLuckyDigChance,
    bonuses.packGrowthAura / PACK_AURA_CAPS.packGrowthAura,
    bonuses.packTreasureAura / PACK_AURA_CAPS.packTreasureAura
  ];
  const avgFill = fillRatios.reduce((s, v) => s + Math.min(1, v), 0) / fillRatios.length;
  const synergy = Math.min(
    100,
    Math.round(avgFill * 88 + Math.min(12, activeConditionalCount * 4 + (bonuses.rottweilerCount >= 2 ? 6 : 0)))
  );

  const avgRank = totalDogs > 0 ? rankSum / totalDogs : 0;
  const power = Math.min(100, Math.round((avgRank / 36) * 85 + Math.min(15, (totalDogs / 20) * 15)));

  const totalScore = totalDogs === 0
    ? 0
    : Math.round(coverage * 0.30 + synergy * 0.32 + efficiency * 0.20 + power * 0.18);

  const grade: PackSynergyReport['grade'] =
    totalScore >= 92 ? 'S+'
      : totalScore >= 84 ? 'S'
        : totalScore >= 76 ? 'A+'
          : totalScore >= 68 ? 'A'
            : totalScore >= 58 ? 'B+'
              : totalScore >= 48 ? 'B'
                : totalScore >= 34 ? 'C'
                  : 'D';

  // Build archetype label
  let archetype = 'Starter Pack';
  if (totalDogs === 0) {
    archetype = 'Empty Park';
  } else if (overcapCount >= 2 && totalOvercapPctPoints >= 30) {
    archetype = 'Overcapped Heavyweights';
  } else if (bonuses.packExtraMagicChance >= 0.12 || bonuses.packMagicAura >= 0.09) {
    archetype = 'Arcane Magic Farm';
  } else if (bonuses.packTreasureAura >= 0.90) {
    archetype = 'Relic Hunters';
  } else if (bonuses.rottweilerCount >= 3 || bonuses.packXpAura + bonuses.packRottweilerXpAura >= 0.85) {
    archetype = 'XP Power Levelers';
  } else if (bonuses.packPaceAura >= 0.35 && bonuses.packDigSpeedAura >= 0.35) {
    archetype = 'Turbo Diggers';
  } else if (coveredCategories >= 6 && overcapCount === 0) {
    archetype = 'Balanced Powerhouse';
  } else if (bonuses.packBoneAura >= 0.65) {
    archetype = 'Bone Yield Titans';
  } else if (activeConditionalCount >= 2) {
    archetype = `${formatWeatherLabel(ctx.weatherId)} Specialists`;
  } else if (coveredCategories >= 4) {
    archetype = 'Versatile Squad';
  }

  // Smart, tailored build tips (max 3)
  const tips: string[] = [];
  if (overcappedRows.length > 0) {
    const worst = [...overcappedRows].sort((a, b) => b.overcapValue - a.overcapValue)[0];
    const wastedText = `+${formatPctClean(worst.overcapValue)}%`;
    const dupContributor = [...worst.contributors].sort((a, b) => b.totalValue - a.totalValue)[0];
    tips.push(
      `${worst.label} is ${wastedText} over its cap (${dupContributor ? `led by ${dupContributor.count}× ${dupContributor.breedName}` : 'duplicate auras'}) — swapping a duplicate for a non-capped aura increases total output.`
    );
  }

  const hasChow = breedCounts.has('chowChow');
  if (hasChow && !ctx.isMaxHappiness) {
    const chowCount = breedCounts.get('chowChow') || 1;
    const bonusAt100 = formatPctClean(0.22 * chowCount);
    tips.push(
      ctx.moodTier === 'ecstatic'
        ? `Your Chow Chow is giving Ecstatic Bone Aura, and hitting 100% Max Happiness upgrades it to +${bonusAt100}% Bone Yield!`
        : `Raise Pack Mood to Ecstatic or 100% Max Happiness to activate your Chow Chow's Pack Bone Aura (up to +${bonusAt100}%).`
    );
  }

  if (bonuses.rottweilerCount === 1 && tips.length < 3) {
    tips.push(
      'Rottweiler XP Synergy scales quadratically (1→+5%, 2→+20%, 3→+45%, 4→+60%) and stacks on top of the standard Pup XP cap.'
    );
  }

  if (tips.length < 3) {
    if (bonuses.packDigSpeedAura <= 0 && totalDogs >= 4) {
      tips.push('No Pack Dig Speed aura active yet — adding a Pitbull or Redbone Coonhound (+25% Dig Speed) multiplies every pup\'s dig rate.');
    } else if (bonuses.packLuckyDigChance <= 0 && totalDogs >= 4) {
      tips.push('No Pack Lucky Dig aura active — adding a Dachshund gives every pup a +10% chance for 1.5x Lucky Digs (up to 30%).');
    } else if (bonuses.packExtraMagicChance <= 0 && totalDogs >= 6) {
      tips.push('Adding a Standard Poodle (+5% always) or Afghan Hound (+12% in Twilight) grants extra Magic Bones on regular digs for the whole pack.');
    }
  }

  if (tips.length === 0 && totalDogs > 0) {
    tips.push('Clean aura balance with zero wasted overcap — keep mixing complementary Bone, Pace, Dig Speed, and Magic auras as your pack grows!');
  }

  return {
    grade,
    archetype,
    totalScore,
    pillars: {
      coverage,
      efficiency,
      synergy,
      power
    },
    bonuses,
    rows,
    conditionals,
    tips: tips.slice(0, 3),
    overcapCount,
    totalOvercapPctPoints
  };
}
