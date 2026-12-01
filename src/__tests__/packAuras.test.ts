import { describe, it, expect } from 'vitest';
import { BASE_TREASURE_CHANCE, BREED_BY_KEY } from '../breeds';
import {
  PACK_AURA_CAPS,
  buildPackSynergyReport,
  computePackTraitBonuses,
  type PackAuraContext
} from '../packAuras';
import { buildOfflineTimelineSlices } from '../offlineSim';

function makeCtx(overrides?: Partial<PackAuraContext>): PackAuraContext {
  return {
    weatherId: 'sunny',
    anyTreatActive: false,
    moodTier: 'cozy',
    isMaxHappiness: false,
    ...overrides
  };
}

describe('Breed Traits, Treasure Odds & Pack Aura Engine', () => {
  it('verifies updated treasure multipliers across Tiers 1-4', () => {
    const mult = (key: string) =>
      Math.round((BREED_BY_KEY[key].treasureChance / BASE_TREASURE_CHANCE) * 100) / 100;

    expect(mult('cockerSpaniel')).toBe(4);
    expect(mult('bassetHound')).toBe(3);
    expect(mult('redboneCoonhound')).toBe(5);
    expect(mult('cattleDog')).toBe(3);
    expect(mult('poodle')).toBe(4);
    expect(mult('shiba')).toBe(9);
    expect(mult('golden')).toBe(3);
    expect(mult('labrador')).toBe(3);
    expect(mult('afghanHound')).toBe(5);
    expect(mult('borzoi')).toBe(6);
    expect(mult('akita')).toBe(4);
    expect(mult('rottweiler')).toBe(4);
    expect(mult('bernese')).toBe(5.5);
    expect(mult('greatPyrenees')).toBe(4.5);
    expect(mult('newfoundland')).toBe(4.5);
    expect(mult('saintBernard')).toBe(5);
    expect(mult('greatDane')).toBe(5);
    expect(mult('russianBearDog')).toBe(5.5);
    expect(mult('irishWolfhound')).toBe(7);
    expect(mult('komondor')).toBe(7.5);
  });

  it('verifies personal Lucky Dig & Sunny Border Collie updates', () => {
    expect(BREED_BY_KEY.yorkie.trait.luckyDigChance).toBe(0.25);
    expect(BREED_BY_KEY.yorkie.trait.luckyDigMult).toBe(2.0);
    expect(BREED_BY_KEY.golden.trait.luckyDigChance).toBe(0.25);
    expect(BREED_BY_KEY.golden.trait.luckyDigMult).toBe(3.0);
    expect(BREED_BY_KEY.shepherd.trait.luckyDigChance).toBe(0.25);
    expect(BREED_BY_KEY.shepherd.trait.luckyDigMult).toBe(2.0);
    expect(BREED_BY_KEY.collie.trait.weatherAffinity).toEqual({
      weather: 'sunny',
      paceBonus: 0.16
    });
  });

  it('activates weather-gated Pack Auras accurately across Sunny, Rain/Heavy Rain, Snow, and Twilight/Aurora', () => {
    const roster = [
      { breed: 'corgi' },
      { breed: 'labrador' },
      { breed: 'husky' },
      { breed: 'samoyed' },
      { breed: 'akita' },
      { breed: 'bernese' },
      { breed: 'afghanHound' },
      { breed: 'greatPyrenees' },
      { breed: 'newfoundland' },
      { breed: 'saintBernard' }
    ];

    const sunny = computePackTraitBonuses(roster, makeCtx({ weatherId: 'sunny' }));
    expect(sunny.packPaceAura).toBeCloseTo(0.10, 4); // Corgi
    expect(sunny.packBoneAura).toBeCloseTo(0.16, 4); // St. Bernard base only
    expect(sunny.packExtraMagicChance).toBe(0);

    const rain = computePackTraitBonuses(roster, makeCtx({ weatherId: 'heavyRain' }));
    expect(rain.packPaceAura).toBeCloseTo(0.20, 4); // Labrador matches heavyRain
    expect(rain.packBoneAura).toBeCloseTo(0.31, 4); // St. Bernard (0.16) + Newfoundland Rain (0.15)
    expect(rain.packMagicAura).toBeCloseTo(0.03, 4); // Newfoundland Rain

    const snow = computePackTraitBonuses(roster, makeCtx({ weatherId: 'snow' }));
    expect(snow.packPaceAura).toBeCloseTo(0.20, 4); // Husky (0.10) + Akita (0.10)
    expect(snow.packBoneAura).toBeCloseTo(0.39, 4); // St. Bernard (0.16) + Samoyed (0.11) + Pyrenees (0.12)
    expect(snow.packMagicAura).toBeCloseTo(0.09, 4); // Husky (0.02) + Bernese (0.04) + Pyrenees (0.03)
    expect(snow.packXpAura).toBeCloseTo(0.25, 4); // Husky (0.10) + St. Bernard (0.15)

    const aurora = computePackTraitBonuses(roster, makeCtx({ weatherId: 'aurora' }));
    expect(aurora.packExtraMagicChance).toBeCloseTo(0.12, 4); // Afghan matches aurora
    expect(aurora.packBoneAura).toBeCloseTo(0.28, 4); // St. Bernard (0.16) + Pyrenees (0.12)
    expect(aurora.packMagicAura).toBeCloseTo(0.03, 4); // Pyrenees Twilight
  });

  it('activates treat-gated and mood-gated Pack Auras (Frenchie, Malinois, Chow Chow Ecstatic vs 100%)', () => {
    const roster = [{ breed: 'frenchBulldog' }, { breed: 'malinois' }, { breed: 'chowChow' }];

    const base = computePackTraitBonuses(roster, makeCtx({ anyTreatActive: false, moodTier: 'joyful' }));
    expect(base.packBoneAura).toBe(0);
    expect(base.packPaceAura).toBe(0);

    const treatsAndEcstatic = computePackTraitBonuses(
      roster,
      makeCtx({ anyTreatActive: true, moodTier: 'ecstatic', isMaxHappiness: false })
    );
    expect(treatsAndEcstatic.packBoneAura).toBeCloseTo(0.28, 4); // Frenchie 14% + Chow Ecstatic 14%
    expect(treatsAndEcstatic.packPaceAura).toBeCloseTo(0.10, 4); // Malinois 10%

    const maxMood = computePackTraitBonuses(
      roster,
      makeCtx({ anyTreatActive: false, moodTier: 'ecstatic', isMaxHappiness: true })
    );
    expect(maxMood.packBoneAura).toBeCloseTo(0.22, 4); // Chow Chow 100% Max Happiness upgrade
  });

  it('computes Rottweiler Option A quadratic XP Synergy separately from standard Pack XP cap', () => {
    const r1 = computePackTraitBonuses([{ breed: 'rottweiler' }], makeCtx());
    const r2 = computePackTraitBonuses([{ breed: 'rottweiler' }, { breed: 'rottweiler' }], makeCtx());
    const r3 = computePackTraitBonuses(
      [{ breed: 'rottweiler' }, { breed: 'rottweiler' }, { breed: 'rottweiler' }],
      makeCtx()
    );
    const r4 = computePackTraitBonuses(
      [
        { breed: 'rottweiler' },
        { breed: 'rottweiler' },
        { breed: 'rottweiler' },
        { breed: 'rottweiler' },
        { breed: 'boxer' },
        { breed: 'boxer' },
        { breed: 'boxer' },
        { breed: 'boxer' },
        { breed: 'boxer' },
        { breed: 'boxer' },
        { breed: 'boxer' }
      ],
      makeCtx()
    );

    expect(r1.packRottweilerXpAura).toBeCloseTo(0.05, 4);
    expect(r2.packRottweilerXpAura).toBeCloseTo(0.20, 4);
    expect(r3.packRottweilerXpAura).toBeCloseTo(0.45, 4);
    expect(r4.packRottweilerXpAura).toBe(PACK_AURA_CAPS.packRottweilerXpAura); // capped at 60%
    expect(r4.packXpAura).toBe(PACK_AURA_CAPS.packXpAura); // 7 Boxers capped at 120% independently
  });

  it('enforces all new and raised Pack Aura caps cleanly', () => {
    const roster = [
      ...Array.from({ length: 8 }, () => ({ breed: 'komondor' })), // 176% bone, 32% magic, 400% treasure
      ...Array.from({ length: 5 }, () => ({ breed: 'dalmatian' })), // 70% pace
      ...Array.from({ length: 4 }, () => ({ breed: 'pitbull' })), // 100% dig speed
      ...Array.from({ length: 4 }, () => ({ breed: 'dachshund' })), // 40% lucky dig 1.5x
      ...Array.from({ length: 6 }, () => ({ breed: 'poodle' })), // 30% extra magic
      ...Array.from({ length: 5 }, () => ({ breed: 'shihTzu' })) // 125% pet XP
    ];
    const bonuses = computePackTraitBonuses(roster, makeCtx());

    expect(bonuses.packBoneAura).toBe(PACK_AURA_CAPS.packBoneAura);
    expect(bonuses.packMagicAura).toBe(PACK_AURA_CAPS.packMagicAura);
    expect(bonuses.packTreasureAura).toBe(PACK_AURA_CAPS.packTreasureAura);
    expect(bonuses.packPaceAura).toBe(PACK_AURA_CAPS.packPaceAura);
    expect(bonuses.packDigSpeedAura).toBe(PACK_AURA_CAPS.packDigSpeedAura);
    expect(bonuses.packLuckyDigChance).toBe(PACK_AURA_CAPS.packLuckyDigChance);
    expect(bonuses.packLuckyDigMult).toBe(1.5);
    expect(bonuses.packExtraMagicChance).toBe(PACK_AURA_CAPS.packExtraMagicChance);
    expect(bonuses.packPetXpAura).toBe(PACK_AURA_CAPS.packPetXpAura);
  });

  it('grades packs, tracks overcap waste, and lists active vs standby conditional auras', () => {
    const overcappedRoster = [
      { breed: 'dalmatian' },
      { breed: 'dalmatian' },
      { breed: 'dalmatian' },
      { breed: 'dalmatian' },
      { breed: 'dalmatian' }, // 70% pace -> 10% over 60% cap
      { breed: 'chowChow' },
      { breed: 'labrador' }
    ];
    const report = buildPackSynergyReport(
      overcappedRoster,
      makeCtx({ weatherId: 'sunny', moodTier: 'ecstatic', isMaxHappiness: false })
    );

    const paceRow = report.rows.find(r => r.id === 'pace');
    expect(paceRow?.atCap).toBe(true);
    expect(paceRow?.overcapValue).toBeCloseTo(0.10, 4);
    expect(report.overcapCount).toBe(1);

    const chowCond = report.conditionals.find(c => c.breedKey === 'chowChow');
    const labCond = report.conditionals.find(c => c.breedKey === 'labrador');
    expect(chowCond?.isActive).toBe(true);
    expect(labCond?.isActive).toBe(false);
    expect(report.tips.some(t => t.includes('over its cap'))).toBe(true);
  });

  it('splits offline timeline cleanly at 99.5% so 100% Max Happiness aura decays accurately offline', () => {
    const startMs = new Date(2026, 5, 15, 12, 0, 0, 0).getTime();
    const endMs = startMs + 2 * 3_600_000; // 2 hours cooling from 100 -> 90
    const res = buildOfflineTimelineSlices({
      startMs,
      endMs,
      initialMood: 100,
      moodCap: 100,
      ecstaticUnlocked: true,
      moodDecayMult: 1,
      ecstaticDecorDecayMult: 1,
      ecstaticAwayFullHours: 2,
      awayFullDecayHours: 24,
      treatTricklePerSec: 0.12,
      treatRemainingSec: { cup: 0, feast: 0, bacon: 0, kong: 0, xp: 0 },
      freshBallUntil: 0,
      freshFrisbeeUntil: 0,
      freshDuckUntil: 0,
      getCozyFloorAt: () => 40
    });

    // First slice cools 100 -> 99.5 (0.5 pts out of 10 pts over 2h = 360s = 6 min)
    const maxHappinessSlices = res.slices.filter(s => Math.round(s.moodMid) >= 100);
    const maxSec = maxHappinessSlices.reduce((sum, s) => sum + s.durationSec, 0);
    expect(maxSec).toBeCloseTo(360, 1);
  });
});
