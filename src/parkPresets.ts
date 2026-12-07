import { normalizeDecorRotation, resolveDecorColorVariant } from './decorPalettes';
import { sanitizeDisplayName } from './saveSanitizer';
import {
  BASE_GRID_SIZE,
  WATER_MAX_COVERAGE_RATIO,
  type CustomTileStyle,
  type DecorRotation,
  type DecorType,
  type ManorColorId,
  type ManorColorUpgradeId,
  type PlacedDecor,
  type StarterPropsState
} from './state/gameState';
import type { UiIconId } from './uiIcons';
import type { WeatherId } from './weather';

export const ALL_DECOR_TYPES: readonly DecorType[] = [
  'parkSign',
  'steppingPath',
  'fence',
  'flowers',
  'mushrooms',
  'hydrant',
  'tree',
  'pineTree',
  'lamp',
  'campfire',
  'windmill',
  'fountain',
  'slide',
  'gazebo',
  'goldenHydrant',
  'doghouseManor'
];

export const PARK_PRESET_SLOT_COUNT = 6;
export const PARK_PRESET_NAME_MAX_LEN = 14;

export type ParkPresetThemeId =
  | 'sunny'
  | 'rain'
  | 'snow'
  | 'windy'
  | 'twilight'
  | 'custom';

export interface ParkPresetThemeMeta {
  id: ParkPresetThemeId;
  label: string;
  icon: UiIconId;
}

export const PARK_PRESET_THEMES: readonly ParkPresetThemeMeta[] = [
  { id: 'sunny', label: 'Sunny', icon: 'weatherSunny' },
  { id: 'rain', label: 'Rainy', icon: 'weatherRain' },
  { id: 'snow', label: 'Snowy', icon: 'weatherSnow' },
  { id: 'windy', label: 'Windy', icon: 'weatherWindy' },
  { id: 'twilight', label: 'Twilight', icon: 'weatherTwilight' },
  { id: 'custom', label: 'Custom', icon: 'spark' }
];

export const PARK_PRESET_THEME_BY_ID: Record<ParkPresetThemeId, ParkPresetThemeMeta> = Object.fromEntries(
  PARK_PRESET_THEMES.map(t => [t.id, t])
) as Record<ParkPresetThemeId, ParkPresetThemeMeta>;

const VALID_PARK_PRESET_THEMES: ReadonlySet<string> = new Set(PARK_PRESET_THEMES.map(t => t.id));
const VALID_DECOR_TYPE_SET: ReadonlySet<string> = new Set(ALL_DECOR_TYPES);
const VALID_TILE_STYLE_SET: ReadonlySet<string> = new Set<CustomTileStyle>([
  'cobble',
  'sand',
  'clover',
  'moss',
  'water'
]);
const VALID_MANOR_COLORS: ReadonlySet<string> = new Set<ManorColorId>([
  'classic',
  'ivory',
  'sage',
  'rose',
  'midnight'
]);

export const DEFAULT_PARK_PRESET_TEMPLATES: ReadonlyArray<{
  id: string;
  name: string;
  theme: ParkPresetThemeId;
}> = [
  { id: 'park_preset_1', name: 'Sunny', theme: 'sunny' },
  { id: 'park_preset_2', name: 'Rainy', theme: 'rain' },
  { id: 'park_preset_3', name: 'Snowy', theme: 'snow' },
  { id: 'park_preset_4', name: 'Windy', theme: 'windy' },
  { id: 'park_preset_5', name: 'Twilight', theme: 'twilight' },
  { id: 'park_preset_6', name: 'Custom', theme: 'custom' }
];

export interface ParkPresetSnapshot {
  gridSize: number;
  placedDecorations: PlacedDecor[];
  tileMap: Record<string, CustomTileStyle>;
  doghousePos: { gx: number; gy: number };
  doghouseRotation: DecorRotation;
  manorColor: ManorColorId;
  doghouseChristmasLightsOn: boolean;
  pineTreeChristmasLightsOn: boolean;
  starterProps?: StarterPropsState;
  savedAt: number;
}

export interface ParkPresetSlot {
  id: string;
  name: string;
  theme: ParkPresetThemeId;
  snapshot: ParkPresetSnapshot | null;
}

export function isValidParkPresetTheme(raw: unknown): raw is ParkPresetThemeId {
  return typeof raw === 'string' && VALID_PARK_PRESET_THEMES.has(raw);
}

export function createDefaultParkPresets(): ParkPresetSlot[] {
  return DEFAULT_PARK_PRESET_TEMPLATES.map(tpl => ({
    id: tpl.id,
    name: tpl.name,
    theme: tpl.theme,
    snapshot: null
  }));
}

export function doesParkPresetMatchWeather(
  theme: ParkPresetThemeId,
  activeWeatherId: WeatherId
): boolean {
  if (theme === 'sunny') return activeWeatherId === 'sunny';
  if (theme === 'rain') return activeWeatherId === 'rain' || activeWeatherId === 'heavyRain';
  if (theme === 'snow') return activeWeatherId === 'snow';
  if (theme === 'windy') return activeWeatherId === 'windy';
  if (theme === 'twilight') return activeWeatherId === 'twilight' || activeWeatherId === 'aurora';
  return false;
}

function sanitizeStarterProps(raw: unknown): StarterPropsState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as Record<string, unknown>;
  const rawMush = Array.isArray(rec.showMushrooms) ? rec.showMushrooms : [];
  const showMushrooms: [boolean, boolean, boolean, boolean] = [
    rawMush[0] === undefined ? true : Boolean(rawMush[0]),
    rawMush[1] === undefined ? true : Boolean(rawMush[1]),
    rawMush[2] === undefined ? true : Boolean(rawMush[2]),
    rawMush[3] === undefined ? true : Boolean(rawMush[3])
  ];
  const out: StarterPropsState = {
    showTree: rec.showTree === undefined ? true : Boolean(rec.showTree),
    showMushrooms
  };
  if (typeof rec.showSign === 'boolean') out.showSign = rec.showSign;
  if (typeof rec.signGx === 'number' && Number.isFinite(rec.signGx)) out.signGx = Math.floor(rec.signGx);
  if (typeof rec.signGy === 'number' && Number.isFinite(rec.signGy)) out.signGy = Math.floor(rec.signGy);
  return out;
}

export function sanitizeParkPresetSnapshot(raw: unknown): ParkPresetSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;

  const rawGrid = Number(rec.gridSize);
  const gridSize = rawGrid === 8 ? 8 : BASE_GRID_SIZE;

  const placedDecorations: PlacedDecor[] = [];
  if (Array.isArray(rec.placedDecorations)) {
    for (const item of rec.placedDecorations) {
      if (!item || typeof item !== 'object') continue;
      const d = item as Record<string, unknown>;
      if (typeof d.type !== 'string' || !VALID_DECOR_TYPE_SET.has(d.type)) continue;
      const gx = Math.floor(Number(d.gx));
      const gy = Math.floor(Number(d.gy));
      if (!Number.isFinite(gx) || !Number.isFinite(gy) || gx < 0 || gy < 0 || gx >= 8 || gy >= 8) continue;
      const type = d.type as DecorType;
      const cleanDecor: PlacedDecor = {
        type,
        gx,
        gy
      };
      if (typeof d.color === 'string' && d.color.trim().length > 0) {
        cleanDecor.color = resolveDecorColorVariant(type, d.color).id;
      }
      if (d.rotation !== undefined) {
        cleanDecor.rotation = normalizeDecorRotation(d.rotation);
      }
      placedDecorations.push(cleanDecor);
      if (placedDecorations.length >= 120) break;
    }
  }

  const tileMap: Record<string, CustomTileStyle> = {};
  if (rec.tileMap && typeof rec.tileMap === 'object' && !Array.isArray(rec.tileMap)) {
    for (const [key, val] of Object.entries(rec.tileMap as Record<string, unknown>)) {
      if (typeof val !== 'string' || !VALID_TILE_STYLE_SET.has(val)) continue;
      const parts = key.split(',');
      if (parts.length !== 2) continue;
      const gx = Number(parts[0]);
      const gy = Number(parts[1]);
      if (
        !Number.isInteger(gx) ||
        !Number.isInteger(gy) ||
        gx < 0 ||
        gy < 0 ||
        gx >= 8 ||
        gy >= 8
      ) {
        continue;
      }
      tileMap[`${gx},${gy}`] = val as CustomTileStyle;
    }
  }

  const rawDh = rec.doghousePos && typeof rec.doghousePos === 'object'
    ? (rec.doghousePos as Record<string, unknown>)
    : null;
  const dhGx = rawDh && Number.isFinite(Number(rawDh.gx))
    ? Math.max(0, Math.min(7, Math.floor(Number(rawDh.gx))))
    : 1;
  const dhGy = rawDh && Number.isFinite(Number(rawDh.gy))
    ? Math.max(0, Math.min(7, Math.floor(Number(rawDh.gy))))
    : 1;

  const manorColor: ManorColorId =
    typeof rec.manorColor === 'string' && VALID_MANOR_COLORS.has(rec.manorColor)
      ? (rec.manorColor as ManorColorId)
      : 'classic';

  const savedAtRaw = Number(rec.savedAt);
  const savedAt = Number.isFinite(savedAtRaw) && savedAtRaw > 0 ? Math.floor(savedAtRaw) : 0;

  return {
    gridSize,
    placedDecorations,
    tileMap,
    doghousePos: { gx: dhGx, gy: dhGy },
    doghouseRotation: normalizeDecorRotation(rec.doghouseRotation),
    manorColor,
    doghouseChristmasLightsOn: Boolean(rec.doghouseChristmasLightsOn),
    pineTreeChristmasLightsOn: Boolean(rec.pineTreeChristmasLightsOn),
    ...(rec.starterProps ? { starterProps: sanitizeStarterProps(rec.starterProps) } : {}),
    savedAt
  };
}

export function sanitizeParkPresets(raw: unknown): ParkPresetSlot[] {
  const defaults = createDefaultParkPresets();
  if (!Array.isArray(raw)) {
    return defaults;
  }

  return defaults.map((fallback, idx) => {
    const candidate = raw[idx];
    if (!candidate || typeof candidate !== 'object') {
      return fallback;
    }
    const rec = candidate as Record<string, unknown>;
    const name = sanitizeDisplayName(rec.name, fallback.name, PARK_PRESET_NAME_MAX_LEN);
    const theme: ParkPresetThemeId = isValidParkPresetTheme(rec.theme) ? rec.theme : fallback.theme;
    const snapshot = sanitizeParkPresetSnapshot(rec.snapshot);
    return {
      id: fallback.id,
      name,
      theme,
      snapshot
    };
  });
}

export interface CaptureParkLayoutInput {
  gridSize: number;
  placedDecorations: ReadonlyArray<PlacedDecor>;
  tileMap: Readonly<Record<string, CustomTileStyle>>;
  doghousePos: { gx: number; gy: number };
  doghouseRotation?: DecorRotation;
  manorColor: ManorColorId;
  doghouseChristmasLightsOn: boolean;
  pineTreeChristmasLightsOn: boolean;
  starterProps?: StarterPropsState;
  nowMs?: number;
}

export function captureParkLayoutSnapshot(input: CaptureParkLayoutInput): ParkPresetSnapshot {
  const gridSize = input.gridSize === 8 ? 8 : BASE_GRID_SIZE;
  const placedDecorations: PlacedDecor[] = input.placedDecorations.map(dec => {
    const cloned: PlacedDecor = {
      type: dec.type,
      gx: Math.floor(dec.gx),
      gy: Math.floor(dec.gy)
    };
    if (dec.color !== undefined) cloned.color = dec.color;
    if (dec.rotation !== undefined) cloned.rotation = normalizeDecorRotation(dec.rotation);
    return cloned;
  });

  const tileMap: Record<string, CustomTileStyle> = {};
  for (const [k, v] of Object.entries(input.tileMap || {})) {
    if (VALID_TILE_STYLE_SET.has(v)) {
      tileMap[k] = v;
    }
  }

  const snapshot: ParkPresetSnapshot = {
    gridSize,
    placedDecorations,
    tileMap,
    doghousePos: {
      gx: Math.max(0, Math.min(gridSize - 1, Math.floor(input.doghousePos.gx))),
      gy: Math.max(0, Math.min(gridSize - 1, Math.floor(input.doghousePos.gy)))
    },
    doghouseRotation: normalizeDecorRotation(input.doghouseRotation),
    manorColor: input.manorColor,
    doghouseChristmasLightsOn: Boolean(input.doghouseChristmasLightsOn),
    pineTreeChristmasLightsOn: Boolean(input.pineTreeChristmasLightsOn),
    savedAt: Math.floor(input.nowMs ?? Date.now())
  };

  if (input.starterProps) {
    snapshot.starterProps = sanitizeStarterProps(input.starterProps);
  }
  return snapshot;
}

export interface ApplyParkLayoutParams {
  snapshot: ParkPresetSnapshot;
  currentPlacedDecorations: ReadonlyArray<PlacedDecor>;
  currentDecorInventory: Readonly<Record<DecorType, number>>;
  gridSize: number;
  unlockedTiles: Readonly<Record<CustomTileStyle, boolean>>;
  unlockedManorColors: Readonly<Record<ManorColorUpgradeId, boolean>>;
  doghouseChristmasLightsUnlocked: boolean;
  currentManorColor: ManorColorId;
  getDecorFootprint: (
    type: DecorType,
    gx: number,
    gy: number,
    rotation?: DecorRotation
  ) => Array<{ gx: number; gy: number }>;
  getWaterBowlTileForLayout: (
    doghousePos: { gx: number; gy: number },
    doghouseRotation: DecorRotation,
    manor: PlacedDecor | undefined,
    gridSize: number
  ) => { gx: number; gy: number };
  isOuterEdgeTile: (gx: number, gy: number, gridSize: number) => boolean;
}

export interface ApplyParkLayoutResult {
  nextPlacedDecorations: PlacedDecor[];
  nextDecorInventory: Record<DecorType, number>;
  nextTileMap: Record<string, CustomTileStyle>;
  nextDoghousePos: { gx: number; gy: number };
  nextDoghouseRotation: DecorRotation;
  nextManorColor: ManorColorId;
  nextDoghouseChristmasLightsOn: boolean;
  nextPineTreeChristmasLightsOn: boolean;
  nextStarterProps?: StarterPropsState;
  placedCount: number;
  paintedTileCount: number;
  skippedUnownedDecor: number;
  skippedOutOfBoundsDecor: number;
  skippedCollisionDecor: number;
  skippedLockedTiles: number;
  skippedInvalidTiles: number;
}

export function applyParkLayoutSnapshot(params: ApplyParkLayoutParams): ApplyParkLayoutResult {
  const {
    snapshot,
    currentPlacedDecorations,
    currentDecorInventory,
    gridSize,
    unlockedTiles,
    unlockedManorColors,
    doghouseChristmasLightsUnlocked,
    currentManorColor,
    getDecorFootprint,
    getWaterBowlTileForLayout,
    isOuterEdgeTile
  } = params;

  // 1. Consolidate all owned decor (inventory + currently placed) so applying can never duplicate or lose stock.
  const ownedStock = {} as Record<DecorType, number>;
  for (const type of ALL_DECOR_TYPES) {
    ownedStock[type] = Math.max(0, Math.floor(Number(currentDecorInventory[type]) || 0));
  }
  for (const dec of currentPlacedDecorations) {
    if (dec && VALID_DECOR_TYPE_SET.has(dec.type)) {
      ownedStock[dec.type] = (ownedStock[dec.type] || 0) + 1;
    }
  }

  const nextDoghousePos = {
    gx: Math.max(0, Math.min(gridSize - 1, Math.floor(snapshot.doghousePos.gx))),
    gy: Math.max(0, Math.min(gridSize - 1, Math.floor(snapshot.doghousePos.gy)))
  };
  const nextDoghouseRotation = normalizeDecorRotation(snapshot.doghouseRotation);

  const nextPlacedDecorations: PlacedDecor[] = [];
  const occupiedTiles = new Map<string, string>();
  let skippedUnownedDecor = 0;
  let skippedOutOfBoundsDecor = 0;
  let skippedCollisionDecor = 0;

  const tryPlaceDecor = (dec: PlacedDecor): boolean => {
    if ((ownedStock[dec.type] || 0) <= 0) {
      skippedUnownedDecor += 1;
      return false;
    }
    const rot = dec.rotation !== undefined ? normalizeDecorRotation(dec.rotation) : undefined;
    const footprint = getDecorFootprint(dec.type, dec.gx, dec.gy, rot);
    for (const t of footprint) {
      if (t.gx < 0 || t.gy < 0 || t.gx >= gridSize || t.gy >= gridSize) {
        skippedOutOfBoundsDecor += 1;
        return false;
      }
    }
    for (const t of footprint) {
      if (occupiedTiles.has(`${t.gx},${t.gy}`)) {
        skippedCollisionDecor += 1;
        return false;
      }
    }

    const placed: PlacedDecor = {
      type: dec.type,
      gx: dec.gx,
      gy: dec.gy
    };
    if (dec.color !== undefined) {
      placed.color = resolveDecorColorVariant(dec.type, dec.color).id;
    }
    if (rot !== undefined) {
      placed.rotation = rot;
    }

    ownedStock[dec.type] -= 1;
    nextPlacedDecorations.push(placed);
    for (const t of footprint) {
      occupiedTiles.set(`${t.gx},${t.gy}`, dec.type);
    }
    return true;
  };

  // 2. Place Grand Doghouse Manor first if present in snapshot & owned; otherwise reserve starter doghouse tile.
  let placedManor: PlacedDecor | undefined;
  const manorIndices = new Set<number>();
  snapshot.placedDecorations.forEach((dec, idx) => {
    if (dec.type === 'doghouseManor') {
      manorIndices.add(idx);
      if (!placedManor && tryPlaceDecor(dec)) {
        placedManor = nextPlacedDecorations[nextPlacedDecorations.length - 1];
      }
    }
  });

  if (!placedManor) {
    occupiedTiles.set(`${nextDoghousePos.gx},${nextDoghousePos.gy}`, 'Doghouse');
  }

  // 3. Place all remaining snapshot decorations strictly within owned stock & bounds.
  snapshot.placedDecorations.forEach((dec, idx) => {
    if (manorIndices.has(idx)) return;
    tryPlaceDecor(dec);
  });

  // 4. Rebuild tileMap strictly respecting bounds, unlocked tiles, water cap, outer edge, bowl, and bridge rules.
  const nextTileMap: Record<string, CustomTileStyle> = {};
  const maxWaterAllowed = Math.floor(gridSize * gridSize * WATER_MAX_COVERAGE_RATIO);
  const bowlPos = getWaterBowlTileForLayout(nextDoghousePos, nextDoghouseRotation, placedManor, gridSize);
  const bowlTileKey = `${Math.floor(bowlPos.gx)},${Math.floor(bowlPos.gy)}`;
  let keptWaterCount = 0;
  let skippedLockedTiles = 0;
  let skippedInvalidTiles = 0;

  for (const [key, style] of Object.entries(snapshot.tileMap || {})) {
    if (!VALID_TILE_STYLE_SET.has(style)) continue;
    const parts = key.split(',');
    if (parts.length !== 2) continue;
    const gx = Number(parts[0]);
    const gy = Number(parts[1]);
    if (!Number.isInteger(gx) || !Number.isInteger(gy) || gx < 0 || gy < 0 || gx >= gridSize || gy >= gridSize) {
      skippedInvalidTiles += 1;
      continue;
    }
    if (!unlockedTiles[style]) {
      skippedLockedTiles += 1;
      continue;
    }
    const tileKey = `${gx},${gy}`;
    if (style === 'water') {
      const occLabel = occupiedTiles.get(tileKey);
      const isCedarBridge =
        occLabel === 'steppingPath' &&
        nextPlacedDecorations.some(
          d => d.type === 'steppingPath' && d.color === 'cedar' && d.gx === gx && d.gy === gy
        );
      if (
        isOuterEdgeTile(gx, gy, gridSize) ||
        (Boolean(occLabel) && !isCedarBridge) ||
        tileKey === bowlTileKey ||
        keptWaterCount >= maxWaterAllowed
      ) {
        skippedInvalidTiles += 1;
        continue;
      }
      keptWaterCount += 1;
    }
    nextTileMap[tileKey] = style;
  }

  // 5. Manor color & holiday lights (gated by unlock status)
  const nextManorColor: ManorColorId =
    snapshot.manorColor === 'classic' || unlockedManorColors[snapshot.manorColor]
      ? snapshot.manorColor
      : currentManorColor;

  const nextDoghouseChristmasLightsOn =
    doghouseChristmasLightsUnlocked && Boolean(snapshot.doghouseChristmasLightsOn);
  const nextPineTreeChristmasLightsOn =
    doghouseChristmasLightsUnlocked && Boolean(snapshot.pineTreeChristmasLightsOn);

  return {
    nextPlacedDecorations,
    nextDecorInventory: ownedStock,
    nextTileMap,
    nextDoghousePos,
    nextDoghouseRotation,
    nextManorColor,
    nextDoghouseChristmasLightsOn,
    nextPineTreeChristmasLightsOn,
    ...(snapshot.starterProps ? { nextStarterProps: sanitizeStarterProps(snapshot.starterProps) } : {}),
    placedCount: nextPlacedDecorations.length,
    paintedTileCount: Object.keys(nextTileMap).length,
    skippedUnownedDecor,
    skippedOutOfBoundsDecor,
    skippedCollisionDecor,
    skippedLockedTiles,
    skippedInvalidTiles
  };
}

export function formatParkPresetSummary(snapshot: ParkPresetSnapshot | null): string {
  if (!snapshot) return 'Empty slot';
  const decorCount = snapshot.placedDecorations.length;
  const tileCount = Object.keys(snapshot.tileMap).length;
  const parts: string[] = [
    `${decorCount} decor`,
    `${tileCount} ${tileCount === 1 ? 'tile' : 'tiles'}`
  ];
  if (snapshot.doghouseChristmasLightsOn || snapshot.pineTreeChristmasLightsOn) {
    parts.push('Lights on');
  }
  return parts.join(' · ');
}
