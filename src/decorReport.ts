/**
 * Pure Decor Bonus Report builder for PupperPark.
 * Aggregates placed decorations, owned-but-unplaced items, ground water tiles,
 * cozy floor / mood cap milestones, and weather/interactive decor effects
 * directly from live state + DECOR_CONFIG so numbers always match gameplay.
 */

import {
  HAPPINESS_MAX,
  PARK_EXPANSION_COZY_FLOOR_BONUS,
  PARK_EXPANSION_WALK_BONUS,
  SLIDE_RUSH_BONE_BONUS,
  SLIDE_RUSH_DURATION_SEC,
  SLIDE_RUSH_PACE_BONUS,
  SWIM_BOOST_BONE_BONUS,
  SWIM_BOOST_DURATION_SEC,
  type CustomTileStyle,
  type DecorType,
  type PlacedDecor
} from './state/gameState';
import type { WeatherId } from './weather';

export interface DecorReportItemConfig {
  max: number;
  xpBonus: number;
  magicBonus: number;
  payoutBonus: number;
  paceBonus: number;
  cozyFloor: number;
}

export interface DecorReportInput {
  placedDecorations: readonly PlacedDecor[];
  ownedDecor: Partial<Record<DecorType, number>>;
  customTiles: Readonly<Record<string, CustomTileStyle | string>>;
  decorConfig: Readonly<Record<DecorType, DecorReportItemConfig>>;
  parkExpanded?: boolean;
  weatherId: WeatherId;
  happinessBaseCap: number;
  ecstaticDecorReq: number;
  campfireAwayDecayReduction: number;
  campfireSnowBoneBonus: number;
  campfireSnowXpBonus: number;
  windmillWindyTreasureBonus: number;
  windmillWindyBoneBonus: number;
  slideSunnyXpBonus?: number;
  slideSunnyPaceBonus?: number;
  fountainSunnyBoneBonus?: number;
  fountainSunnyTreasureBonus?: number;
  lampTwilightRainMagicBonus?: number;
  lampTwilightRainBoneBonus?: number;
  gazeboTwilightRainBoneBonus?: number;
  gazeboTwilightRainXpBonus?: number;
}

export interface DecorBonusContributor {
  type: DecorType | 'parkExpansion';
  label: string;
  count: number;
  totalValue: number;
}

export interface DecorBonusRow {
  id: 'bone' | 'magic' | 'xp' | 'pace' | 'cozyFloor' | 'awayDecay';
  label: string;
  unit: 'pct' | 'flat' | 'decay';
  activeValue: number;
  maxValue: number;
  atMax: boolean;
  extraLabel?: string;
  contributors: DecorBonusContributor[];
}

export interface DecorSpecialEffectRow {
  id: string;
  title: string;
  triggerLabel: string;
  effectLabel: string;
  isActive: boolean;
  note?: string;
}

export interface DecorPlacedItemSummary {
  type: DecorType;
  label: string;
  placed: number;
  owned: number;
  unplaced: number;
  max: number;
  bonusSummary: string;
}

export interface DecorReport {
  totalPlaced: number;
  maxPlaceable: number;
  typesPlaced: number;
  totalTypes: number;
  waterTileCount: number;
  parkExpanded: boolean;
  totals: {
    boneBonus: number;
    magicAdd: number;
    xpBonus: number;
    paceBonus: number;
    cozyFloor: number;
    awayDecayReduction: number;
    maxHappinessCap: number;
    ecstaticUnlocked: boolean;
    cozyFloorToEcstatic: number;
    cozyFloorToMaxCap: number;
    ecstaticDecayReduction: number;
  };
  rows: DecorBonusRow[];
  specialEffects: DecorSpecialEffectRow[];
  placedItems: DecorPlacedItemSummary[];
  unplacedItems: DecorPlacedItemSummary[];
}

export const DECOR_DISPLAY_NAMES: Readonly<Record<DecorType, string>> = {
  parkSign: 'Park Sign',
  steppingPath: 'Stepping Path',
  fence: 'Park Fence',
  flowers: 'Flower Patch',
  mushrooms: 'Glowing Mushrooms',
  hydrant: 'Fire Hydrant',
  tree: 'Park Tree',
  pineTree: 'Pine Tree',
  lamp: 'Warm Lamp Post',
  campfire: 'Cozy Campfire',
  windmill: 'Park Windmill',
  fountain: 'Water Fountain',
  slide: 'Dog Slide',
  gazebo: 'Park Gazebo',
  goldenHydrant: 'Golden Fire Hydrant',
  doghouseManor: 'Grand Doghouse Manor'
};

const DECOR_REPORT_ORDER: readonly DecorType[] = Object.keys(DECOR_DISPLAY_NAMES) as DecorType[];

function round4(val: number): number {
  return Math.round(val * 10000) / 10000;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function formatPctClean(val: number): string {
  const pct = Math.round(val * 1000) / 10;
  return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
}

function formatFlatClean(val: number): string {
  const rounded = round1(val);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function buildDecorReport(input: DecorReportInput): DecorReport {
  const counts: Record<DecorType, number> = {
    parkSign: 0,
    steppingPath: 0,
    fence: 0,
    tree: 0,
    pineTree: 0,
    flowers: 0,
    mushrooms: 0,
    fountain: 0,
    hydrant: 0,
    slide: 0,
    lamp: 0,
    campfire: 0,
    windmill: 0,
    gazebo: 0,
    goldenHydrant: 0,
    doghouseManor: 0
  };

  for (const item of input.placedDecorations || []) {
    if (item && item.type in counts) {
      counts[item.type] += 1;
    }
  }

  let waterTileCount = 0;
  for (const style of Object.values(input.customTiles || {})) {
    if (style === 'water') waterTileCount += 1;
  }

  const boneContribs: DecorBonusContributor[] = [];
  const magicContribs: DecorBonusContributor[] = [];
  const xpContribs: DecorBonusContributor[] = [];
  const paceContribs: DecorBonusContributor[] = [];
  const cozyContribs: DecorBonusContributor[] = [];
  const awayDecayContribs: DecorBonusContributor[] = [];

  let totalPlaced = 0;
  let maxPlaceable = 0;
  let typesPlaced = 0;

  let boneBonus = 0;
  let magicAdd = 0;
  let xpBonus = 0;
  let paceBonus = 0;
  let cozyFloor = 0;

  let maxBone = 0;
  let maxMagic = 0;
  let maxXp = 0;
  let maxPace = 0;
  let maxCozyFloor = 0;

  const placedItems: DecorPlacedItemSummary[] = [];
  const unplacedItems: DecorPlacedItemSummary[] = [];

  const slideSunnyXp = input.slideSunnyXpBonus ?? 0.12;
  const slideSunnyPace = input.slideSunnyPaceBonus ?? 0.08;
  const fountainSunnyBone = input.fountainSunnyBoneBonus ?? 0.08;
  const fountainSunnyTreasure = input.fountainSunnyTreasureBonus ?? 0.10;
  const lampTwRainMagic = input.lampTwilightRainMagicBonus ?? 0.005;
  const lampTwRainBone = input.lampTwilightRainBoneBonus ?? 0.02;
  const gazeboTwRainBone = input.gazeboTwilightRainBoneBonus ?? 0.12;
  const gazeboTwRainXp = input.gazeboTwilightRainXpBonus ?? 0.12;

  for (const type of DECOR_REPORT_ORDER) {
    const cfg = input.decorConfig[type];
    if (!cfg) continue;

    const placed = counts[type] || 0;
    const owned = Math.max(placed, Math.floor(Number(input.ownedDecor?.[type]) || 0));
    const unplaced = Math.max(0, owned - placed);
    const label = DECOR_DISPLAY_NAMES[type] || type;

    totalPlaced += placed;
    maxPlaceable += cfg.max;
    if (placed > 0) typesPlaced += 1;

    maxBone += cfg.max * cfg.payoutBonus;
    maxMagic += cfg.max * cfg.magicBonus;
    maxXp += cfg.max * cfg.xpBonus;
    maxPace += cfg.max * cfg.paceBonus;
    maxCozyFloor += cfg.max * cfg.cozyFloor;

    const itemEffects: string[] = [];
    if (placed > 0) {
      if (cfg.payoutBonus > 0) {
        const val = round4(placed * cfg.payoutBonus);
        boneBonus += val;
        boneContribs.push({ type, label, count: placed, totalValue: val });
        itemEffects.push(`+${formatPctClean(val)}% Bone Yield`);
      }
      if (cfg.magicBonus > 0) {
        const val = round4(placed * cfg.magicBonus);
        magicAdd += val;
        magicContribs.push({ type, label, count: placed, totalValue: val });
        itemEffects.push(`+${formatPctClean(val)}% Magic`);
      }
      if (cfg.xpBonus > 0) {
        const val = round4(placed * cfg.xpBonus);
        xpBonus += val;
        xpContribs.push({ type, label, count: placed, totalValue: val });
        itemEffects.push(`+${formatPctClean(val)}% XP`);
      }
      if (cfg.paceBonus > 0) {
        const val = round4(placed * cfg.paceBonus);
        paceBonus += val;
        paceContribs.push({ type, label, count: placed, totalValue: val });
        itemEffects.push(`+${formatPctClean(val)}% Pace`);
      }
      if (cfg.cozyFloor > 0) {
        const val = round1(placed * cfg.cozyFloor);
        cozyFloor += val;
        cozyContribs.push({ type, label, count: placed, totalValue: val });
        itemEffects.push(`+${formatFlatClean(val)} Cozy Floor`);
      }
      if (type === 'lamp') {
        itemEffects.push(
          `Twilight & Rain: +${formatPctClean(placed * lampTwRainMagic)}% Magic & +${formatPctClean(placed * lampTwRainBone)}% Bones`
        );
      }
      if (type === 'campfire') {
        const rawDecay = round4(placed * input.campfireAwayDecayReduction);
        awayDecayContribs.push({ type, label, count: placed, totalValue: rawDecay });
        itemEffects.push(`-${formatPctClean(Math.min(0.30, rawDecay))}% Away Mood Decay`);
        itemEffects.push(
          `Snow: +${formatPctClean(placed * input.campfireSnowBoneBonus)}% Bones & +${formatPctClean(placed * input.campfireSnowXpBonus)}% XP`
        );
      }
      if (type === 'windmill') {
        itemEffects.push(
          `Windy: +${formatPctClean(placed * input.windmillWindyTreasureBonus)}% Treasure & +${formatPctClean(placed * input.windmillWindyBoneBonus)}% Bones`
        );
      }
      if (type === 'fountain') {
        itemEffects.push(
          `Sunny: +${formatPctClean(placed * fountainSunnyBone)}% Bones & +${formatPctClean(placed * fountainSunnyTreasure)}% Treasure`
        );
      }
      if (type === 'slide') {
        itemEffects.push(
          `Sunny: +${formatPctClean(placed * slideSunnyXp)}% XP & +${formatPctClean(placed * slideSunnyPace)}% Pace`
        );
        itemEffects.push(
          `Slide Rush (+${formatPctClean(SLIDE_RUSH_PACE_BONUS)}% Pace, +${formatPctClean(SLIDE_RUSH_BONE_BONUS)}% Bones)`
        );
      }
      if (type === 'gazebo') {
        itemEffects.push(
          `Twilight & Rain: +${formatPctClean(placed * gazeboTwRainBone)}% Bones & +${formatPctClean(placed * gazeboTwRainXp)}% XP`
        );
      }
      if (type === 'parkSign') {
        itemEffects.push('Custom Park Welcome Sign');
      }
      if (type === 'steppingPath') {
        itemEffects.push('Walkable Decorative Pathway');
      }
      if (type === 'fence') {
        itemEffects.push('Auto-Connecting Decorative Fence');
      }
      if (type === 'doghouseManor') {
        itemEffects.push('Daily Offering Shrine');
      }

      placedItems.push({
        type,
        label,
        placed,
        owned,
        unplaced,
        max: cfg.max,
        bonusSummary: itemEffects.join(' · ')
      });
    }

    if (unplaced > 0) {
      const perUnitParts: string[] = [];
      if (cfg.payoutBonus > 0) perUnitParts.push(`+${formatPctClean(cfg.payoutBonus)}% Bones`);
      if (cfg.magicBonus > 0) perUnitParts.push(`+${formatPctClean(cfg.magicBonus)}% Magic`);
      if (cfg.xpBonus > 0) perUnitParts.push(`+${formatPctClean(cfg.xpBonus)}% XP`);
      if (cfg.paceBonus > 0) perUnitParts.push(`+${formatPctClean(cfg.paceBonus)}% Pace`);
      if (cfg.cozyFloor > 0) perUnitParts.push(`+${formatFlatClean(cfg.cozyFloor)} Cozy Floor`);
      if (type === 'lamp') perUnitParts.push('Twilight & Rain Magic & Bone Boost');
      if (type === 'campfire') perUnitParts.push('Away Decay & Snow Boost');
      if (type === 'windmill') perUnitParts.push('Windy Treasure & Bone Boost');
      if (type === 'fountain') perUnitParts.push('Sunny Bone & Treasure Boost');
      if (type === 'slide') perUnitParts.push('Sunny XP/Pace & Slide Rush Boost');
      if (type === 'gazebo') perUnitParts.push('Twilight & Rain Bone & XP Boost');

      if (type === 'parkSign') perUnitParts.push('Custom Park Welcome Sign');
      if (type === 'steppingPath') perUnitParts.push('Walkable Decorative Pathway');
      if (type === 'fence') perUnitParts.push('Auto-Connecting Decorative Fence');

      const isCosmeticOnly =
        type === 'parkSign' || type === 'steppingPath' || type === 'fence';
      unplacedItems.push({
        type,
        label,
        placed,
        owned,
        unplaced,
        max: cfg.max,
        bonusSummary: isCosmeticOnly ? perUnitParts.join(' · ') : `${perUnitParts.join(' · ')} each`
      });
    }
  }

  const parkExpanded = Boolean(input.parkExpanded);
  if (parkExpanded) {
    cozyFloor += PARK_EXPANSION_COZY_FLOOR_BONUS;
    cozyContribs.push({
      type: 'parkExpansion',
      label: 'Park Expansion (8×8)',
      count: 1,
      totalValue: PARK_EXPANSION_COZY_FLOOR_BONUS
    });
  }

  boneBonus = round4(boneBonus);
  magicAdd = round4(magicAdd);
  xpBonus = round4(xpBonus);
  paceBonus = round4(paceBonus);
  cozyFloor = round1(cozyFloor);

  const campfireCount = counts.campfire || 0;
  const windmillCount = counts.windmill || 0;
  const awayDecayCap = 0.30;
  const awayDecayReduction = round4(Math.min(awayDecayCap, campfireCount * input.campfireAwayDecayReduction));

  const maxHappinessCap = Math.min(HAPPINESS_MAX, round1(input.happinessBaseCap + cozyFloor));
  const ecstaticUnlocked = maxHappinessCap >= 90;
  const cozyFloorToEcstatic = round1(Math.max(0, input.ecstaticDecorReq - cozyFloor));
  const cozyFloorToMaxCap = round1(Math.max(0, HAPPINESS_MAX - input.happinessBaseCap - cozyFloor));
  const extraDecorForEcstaticDecay = Math.max(0, cozyFloor - input.ecstaticDecorReq);
  const ecstaticDecayReduction = round4(Math.min(0.50, extraDecorForEcstaticDecay * 0.02));
  const cozyPerkMax = round1(input.ecstaticDecorReq + 25); // +45 maxes 100% Mood Cap (+30) & -50% Ecstatic decay (+45)

  const rows: DecorBonusRow[] = [];

  if (boneBonus > 0) {
    const cleanMax = round4(maxBone);
    rows.push({
      id: 'bone',
      label: 'Bone Yield',
      unit: 'pct',
      activeValue: boneBonus,
      maxValue: cleanMax,
      atMax: boneBonus >= cleanMax - 1e-6,
      contributors: boneContribs
    });
  }
  if (magicAdd > 0) {
    const cleanMax = round4(maxMagic);
    rows.push({
      id: 'magic',
      label: 'Magic Chance',
      unit: 'pct',
      activeValue: magicAdd,
      maxValue: cleanMax,
      atMax: magicAdd >= cleanMax - 1e-6,
      contributors: magicContribs
    });
  }
  if (xpBonus > 0) {
    const cleanMax = round4(maxXp);
    rows.push({
      id: 'xp',
      label: 'Pup XP',
      unit: 'pct',
      activeValue: xpBonus,
      maxValue: cleanMax,
      atMax: xpBonus >= cleanMax - 1e-6,
      contributors: xpContribs
    });
  }
  if (paceBonus > 0) {
    const cleanMax = round4(maxPace);
    rows.push({
      id: 'pace',
      label: 'Walk & Dig Pace',
      unit: 'pct',
      activeValue: paceBonus,
      maxValue: cleanMax,
      atMax: paceBonus >= cleanMax - 1e-6,
      contributors: paceContribs
    });
  }
  if (cozyFloor > 0) {
    const effectiveCap = Math.min(round1(maxCozyFloor + PARK_EXPANSION_COZY_FLOOR_BONUS), cozyPerkMax);
    const extraBits: string[] = [`Mood Cap ${formatFlatClean(maxHappinessCap)}%`];
    if (ecstaticDecayReduction > 0.001) {
      extraBits.push(`-${formatPctClean(ecstaticDecayReduction)}% Ecstatic decay`);
    }
    rows.push({
      id: 'cozyFloor',
      label: 'Cozy Floor',
      unit: 'flat',
      activeValue: cozyFloor,
      maxValue: effectiveCap,
      atMax: cozyFloor >= effectiveCap - 1e-6,
      extraLabel: extraBits.join(' · '),
      contributors: cozyContribs
    });
  }
  if (awayDecayReduction > 0) {
    const campfireMax = Math.min(awayDecayCap, (input.decorConfig.campfire?.max || 2) * input.campfireAwayDecayReduction);
    rows.push({
      id: 'awayDecay',
      label: 'Away Mood Decay',
      unit: 'decay',
      activeValue: awayDecayReduction,
      maxValue: round4(campfireMax),
      atMax: awayDecayReduction >= campfireMax - 1e-6,
      contributors: awayDecayContribs
    });
  }

  const specialEffects: DecorSpecialEffectRow[] = [];
  const isSunny = input.weatherId === 'sunny';
  const isTwilightOrRain =
    input.weatherId === 'twilight' ||
    input.weatherId === 'aurora' ||
    input.weatherId === 'rain' ||
    input.weatherId === 'heavyRain';

  if (counts.fountain > 0) {
    const bonePct = formatPctClean(counts.fountain * fountainSunnyBone);
    const treasurePct = formatPctClean(counts.fountain * fountainSunnyTreasure);
    specialEffects.push({
      id: 'fountainSunny',
      title: `${counts.fountain}× Water Fountain`,
      triggerLabel: 'Sunny Weather',
      effectLabel: `+${bonePct}% Bone Yield · +${treasurePct}% Treasure`,
      isActive: isSunny
    });
  }

  if (counts.slide > 0) {
    specialEffects.push({
      id: 'slideSunny',
      title: '1× Dog Slide',
      triggerLabel: 'Sunny Weather',
      effectLabel: `+${formatPctClean(slideSunnyXp)}% Pup XP · +${formatPctClean(slideSunnyPace)}% Pack Pace`,
      isActive: isSunny
    });
  }

  if (counts.lamp > 0) {
    const magicPct = formatPctClean(counts.lamp * lampTwRainMagic);
    const bonePct = formatPctClean(counts.lamp * lampTwRainBone);
    specialEffects.push({
      id: 'lampTwilightRain',
      title: `${counts.lamp}× Warm Lamp Post`,
      triggerLabel: 'Twilight & Rain',
      effectLabel: `+${magicPct}% Magic · +${bonePct}% Bone Yield`,
      isActive: isTwilightOrRain,
      note: 'Also active during Heavy Rain & Aurora nights.'
    });
  }

  if (counts.gazebo > 0) {
    specialEffects.push({
      id: 'gazeboTwilightRain',
      title: '1× Park Gazebo',
      triggerLabel: 'Twilight & Rain',
      effectLabel: `+${formatPctClean(gazeboTwRainBone)}% Bone Yield · +${formatPctClean(gazeboTwRainXp)}% Pup XP`,
      isActive: isTwilightOrRain,
      note: 'Also active during Heavy Rain & Aurora nights.'
    });
  }

  if (campfireCount > 0) {
    const isSnow = input.weatherId === 'snow';
    const bonePct = formatPctClean(campfireCount * input.campfireSnowBoneBonus);
    const xpPct = formatPctClean(campfireCount * input.campfireSnowXpBonus);
    specialEffects.push({
      id: 'campfireSnow',
      title: `${campfireCount}× Cozy Campfire`,
      triggerLabel: 'Snow Weather',
      effectLabel: `+${bonePct}% Bone Yield · +${xpPct}% Pup XP`,
      isActive: isSnow,
      note: `Also slows away Mood decay by -${formatPctClean(awayDecayReduction)}% in all weather.`
    });
  }

  if (windmillCount > 0) {
    const isWindy = input.weatherId === 'windy';
    const treasurePct = formatPctClean(windmillCount * input.windmillWindyTreasureBonus);
    const bonePct = formatPctClean(windmillCount * input.windmillWindyBoneBonus);
    specialEffects.push({
      id: 'windmillWindy',
      title: `${windmillCount}× Park Windmill`,
      triggerLabel: 'Windy Weather',
      effectLabel: `+${treasurePct}% Treasure · +${bonePct}% Bone Yield`,
      isActive: isWindy
    });
  }

  if (counts.slide > 0) {
    specialEffects.push({
      id: 'slidePlay',
      title: '1× Dog Slide',
      triggerLabel: 'Interactive Play',
      effectLabel: `Slide Rush: +${formatPctClean(SLIDE_RUSH_PACE_BONUS)}% Pace & +${formatPctClean(SLIDE_RUSH_BONE_BONUS)}% Bone Yield (${SLIDE_RUSH_DURATION_SEC}s) + Slide XP`,
      isActive: true
    });
  }

  if (waterTileCount > 0) {
    const isSnow = input.weatherId === 'snow';
    const boostPct = formatPctClean(SWIM_BOOST_BONE_BONUS);
    specialEffects.push({
      id: 'waterTiles',
      title: `${waterTileCount} Water Tile${waterTileCount === 1 ? '' : 's'}`,
      triggerLabel: isSnow ? 'Frozen Water (Snow)' : 'Painted Water',
      effectLabel: isSnow
        ? `Ice Glide: +${boostPct}% Bone Yield (${SWIM_BOOST_DURATION_SEC}s) + Ice Glide XP`
        : `Swim Boost: +${boostPct}% Bone Yield (${SWIM_BOOST_DURATION_SEC}s) + Swim XP`,
      isActive: true,
      note: isSnow
        ? `Pond is frozen in Snow — reverts to Swim Boost (+${boostPct}% Bone Yield & Swim XP) when thawed.`
        : `Freezes in Snow for Ice Glide (+${boostPct}% Bone Yield for ${SWIM_BOOST_DURATION_SEC}s) + Ice Glide XP.`
    });
  }

  if (counts.doghouseManor > 0) {
    specialEffects.push({
      id: 'doghouseManor',
      title: 'Grand Doghouse Manor',
      triggerLabel: 'Landmark Shrine',
      effectLabel: 'Unlocks Daily Manor Offering rewards & replaces starter Doghouse',
      isActive: true
    });
  }

  if (parkExpanded) {
    specialEffects.push({
      id: 'parkExpansion',
      title: 'Park Expansion (8×8)',
      triggerLabel: 'Park Upgrade',
      effectLabel: `64 Tiles · 8 Max Pups · +${formatPctClean(PARK_EXPANSION_WALK_BONUS)}% Walk Speed · +${PARK_EXPANSION_COZY_FLOOR_BONUS} Cozy Floor`,
      isActive: true
    });
  }

  specialEffects.sort((a, b) => Number(b.isActive) - Number(a.isActive));

  return {
    totalPlaced,
    maxPlaceable,
    typesPlaced,
    totalTypes: DECOR_REPORT_ORDER.length,
    waterTileCount,
    parkExpanded,
    totals: {
      boneBonus,
      magicAdd,
      xpBonus,
      paceBonus,
      cozyFloor,
      awayDecayReduction,
      maxHappinessCap,
      ecstaticUnlocked,
      cozyFloorToEcstatic,
      cozyFloorToMaxCap,
      ecstaticDecayReduction
    },
    rows,
    specialEffects,
    placedItems,
    unplacedItems
  };
}
