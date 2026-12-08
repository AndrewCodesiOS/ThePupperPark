import {
  getDefaultDecorColorId,
  getDecorColorVariants,
  getSlideBasis,
  isRotatableDecor,
  isValidDecorColor,
  normalizeDecorRotation,
  resolveDecorColorVariant
} from '../decorPalettes';
import {
  DECOR_UPGRADE_MAX_TIER,
  UPGRADEABLE_DECOR_TYPES,
  getDecorUpgradeCost,
  getPrestigeManorMagicCost,
  type UpgradeableDecorType
} from '../economy';
import { OnboardingEventType } from '../onboarding';
import { ShopArtId, getShopArtDataUrl } from '../shopArt';
import { DogEntity } from '../sim/dogEntity';
import { FloatingTextIcon, ParticleItem } from '../sim/simTypes';
import {
  CUSTOM_TILE_STYLES,
  DAY_SLEEP_COOLDOWN_MAX_SEC,
  DAY_SLEEP_COOLDOWN_MIN_SEC,
  DOGHOUSE_LIGHTS_COST,
  DOGHOUSE_TILE,
  DecorRotation,
  DecorType,
  GRAND_DOGHOUSE_ANCHOR,
  GameState,
  MANOR_COLOR_PALETTES,
  MANOR_COLOR_UPGRADES,
  ManorColorId,
  MushroomColorId,
  PlacedDecor,
  TileDetail,
  TileStyle,
  WeatherConfig,
  createDefaultUnlockedManorColors
} from '../state/gameState';
import { createParkPresetsUI } from '../ui/parkPresetsUI';
import { AudioSfxApi } from './GameAudioController';
import { TileRippleItem } from './GameRendering';
import {
  CUSTOM_TILE_CONFIG,
  DECOR_CONFIG,
  DECOR_TYPES,
  TILE_RIPPLE_COLORS
} from './parkConfig';

export const DECOR_LABELS: Record<DecorType, string> = {
  parkSign: 'Park Sign',
  steppingPath: 'Stepping Path',
  fence: 'Park Fence',
  flowers: 'Flower Patch',
  mushrooms: 'Glowing Mushrooms',
  hydrant: 'Fire Hydrant',
  tree: 'Park Tree',
  pineTree: 'Pine Tree',
  lamp: 'Lamp Post',
  campfire: 'Cozy Campfire',
  windmill: 'Park Windmill',
  fountain: 'Water Fountain',
  slide: 'Dog Slide',
  gazebo: 'Park Gazebo',
  goldenHydrant: 'Golden Hydrant',
  doghouseManor: 'Grand Doghouse Manor'
};

export const TILE_LABELS: Record<TileStyle, string> = {
  grass: 'Lush Grass',
  cobble: 'Cobblestone',
  sand: 'Sandy Dig Pit',
  clover: 'Clover Meadow',
  moss: 'Woodland Moss',
  water: 'Water'
};

const DECOR_SHOP_ART_IDS: Record<DecorType, ShopArtId> = {
  parkSign: 'decorParkSign',
  steppingPath: 'decorSteppingPath',
  fence: 'decorFence',
  flowers: 'decorFlowers',
  mushrooms: 'decorMushrooms',
  hydrant: 'decorHydrant',
  tree: 'decorTree',
  pineTree: 'decorPineTree',
  lamp: 'decorLamp',
  campfire: 'decorCampfire',
  windmill: 'decorWindmill',
  fountain: 'decorFountain',
  slide: 'decorSlide',
  gazebo: 'decorGazebo',
  goldenHydrant: 'decorGoldenHydrant',
  doghouseManor: 'decorDoghouseManor'
};

export interface ParkControllerDeps {
  canvas: HTMLCanvasElement;
  getState: () => GameState;
  getDogs: () => DogEntity[];
  getParticles: () => ParticleItem[];
  getTileRipples: () => TileRippleItem[];
  sfx: AudioSfxApi;
  initAudio: () => void;
  getScreenPan: (screenX: number) => number;
  getGridSize: () => number;
  getScale: () => number;
  gridToScreen: (gx: number, gy: number) => { x: number; y: number };
  screenToGrid: (sx: number, sy: number) => { gx: number; gy: number };
  clampTileIndex: (val: number) => number;
  getCenteredTilePos: (gx: number, gy: number) => { x: number; y: number };
  getCurrentWeather: () => WeatherConfig;
  getCozyFloor: (now?: number) => number;
  getPackHappinessCap: () => number;
  addPackHappiness: (delta: number, announceTierUp?: boolean) => void;
  spendRegularBones: (cost: number) => void;
  addFloatingText: (
    x: number,
    y: number,
    text: string,
    color?: string,
    align?: CanvasTextAlign,
    icon?: FloatingTextIcon
  ) => void;
  invalidateNavCache: () => void;
  nudgeEntitiesOutsideObstacles: () => void;
  isInsideDoghouseObstacle: (gx: number, gy: number) => boolean;
  isPointBlockedByObstacle: (gx: number, gy: number, pad?: number) => boolean;
  pushOutsideAllObstacles: (gx: number, gy: number, pad?: number) => { gx: number; gy: number };
  isOuterEdgeTile: (gx: number, gy: number, gridSize?: number) => boolean;
  isNearAnyWaterTile: (gx: number, gy: number, margin?: number) => boolean;
  canPaintWaterAt: (tx: number, ty: number) => { ok: true } | { ok: false; reason: string };
  getWaterTileCount: () => number;
  getMaxWaterTiles: () => number;
  closeMenu: () => void;
  resetPhantomScroll: () => void;
  resize: (force?: boolean) => void;
  scheduleResize: () => void;
  updateUI: (forceFull?: boolean) => void;
  saveGame: () => void;
  refreshGoalBadges: () => void;
  refreshParkScoreHUD: (nowMs?: number, force?: boolean) => void;
  notifyOnboarding: (event: OnboardingEventType) => void;
  syncOnboardingUI: (checkDiscovery?: boolean) => void;
}

export function createParkController(deps: ParkControllerDeps) {
  const {
    canvas,
    getState,
    getDogs,
    getParticles,
    getTileRipples,
    sfx,
    initAudio,
    getScreenPan,
    getGridSize,
    getScale,
    gridToScreen,
    screenToGrid,
    clampTileIndex,
    getCenteredTilePos,
    getCurrentWeather,
    getCozyFloor,
    getPackHappinessCap,
    addPackHappiness,
    spendRegularBones,
    addFloatingText,
    invalidateNavCache,
    nudgeEntitiesOutsideObstacles,
    isInsideDoghouseObstacle,
    isPointBlockedByObstacle,
    pushOutsideAllObstacles,
    isOuterEdgeTile,
    isNearAnyWaterTile,
    canPaintWaterAt,
    getWaterTileCount,
    getMaxWaterTiles,
    closeMenu,
    resetPhantomScroll,
    resize,
    scheduleResize,
    updateUI,
    saveGame,
    refreshGoalBadges,
    refreshParkScoreHUD,
    notifyOnboarding,
    syncOnboardingUI
  } = deps;

  const tileDetails: TileDetail[] = [];
  let parkSignBounce = 0;

  let isStarterDoghouseSelected = false;
  let starterDoghouseSnapshot: {
    gx: number;
    gy: number;
    rotation: DecorRotation;
  } | null = null;

  let pickedDecorSnapshot: {
    index: number;
    gx: number;
    gy: number;
    color?: string;
    rotation?: DecorRotation;
    manorColor?: ManorColorId;
  } | null = null;

  let parkPresetsUI: ReturnType<typeof createParkPresetsUI> | null = null;
  let tilePaintHintTimeout: ReturnType<typeof setTimeout> | null = null;

  function getStarterDoghouseTile(): { gx: number; gy: number } {
    const state = getState();
    const gridSize = getGridSize();
    const rawGx = state.doghousePos?.gx;
    const rawGy = state.doghousePos?.gy;
    const gx = typeof rawGx === 'number' && Number.isFinite(rawGx)
      ? Math.max(0, Math.min(gridSize - 1, Math.floor(rawGx)))
      : DOGHOUSE_TILE.gx;
    const gy = typeof rawGy === 'number' && Number.isFinite(rawGy)
      ? Math.max(0, Math.min(gridSize - 1, Math.floor(rawGy)))
      : DOGHOUSE_TILE.gy;
    return { gx, gy };
  }

  function getPlacedManor(): PlacedDecor | undefined {
    const state = getState();
    return Array.isArray(state.placedDecorations)
      ? state.placedDecorations.find(d => d.type === 'doghouseManor')
      : undefined;
  }

  function isGrandDoghouseTile(
    gx: number,
    gy: number,
    anchor?: { gx: number; gy: number }
  ): boolean {
    const base = anchor || getPlacedManor() || GRAND_DOGHOUSE_ANCHOR;
    return gx >= base.gx && gx <= base.gx + 1 && gy >= base.gy && gy <= base.gy + 1;
  }

  function hasGrandDoghousePlaced(): boolean {
    return Boolean(getPlacedManor());
  }

  function rotateGridOffset(
    dx: number,
    dy: number,
    rotation?: DecorRotation
  ): { dx: number; dy: number } {
    const rot = normalizeDecorRotation(rotation);
    if (rot === 0) return { dx, dy };
    if (rot === 2) return { dx: -dy, dy: dx };
    if (rot === 4) return { dx: -dx, dy: -dy };
    if (rot === 6) return { dx: dy, dy: -dx };
    const theta = rot * (Math.PI / 4);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    return {
      dx: dx * cosT - dy * sinT,
      dy: dx * sinT + dy * cosT
    };
  }

  function getWaterBowlPos(): { gx: number; gy: number } {
    const state = getState();
    const gridSize = getGridSize();
    const minCoord = 0.25;
    const maxCoord = gridSize - 0.25;
    const manor = getPlacedManor();
    const isManor = Boolean(manor);
    const cx = manor ? manor.gx + 1.0 : getStarterDoghouseTile().gx + 0.5;
    const cy = manor ? manor.gy + 1.0 : getStarterDoghouseTile().gy + 0.5;
    const rot = normalizeDecorRotation(manor ? manor.rotation : state.doghouseRotation);

    // Base offsets at rot = 0 (front faces down in default diamond view):
    // primary sits on the front-right side; secondary sits on the front-left side of the same front face.
    const frontRight = isManor ? { dx: 1.1, dy: 0.44 } : { dx: 0.6, dy: -0.04 };
    const frontLeft = isManor ? { dx: 0.44, dy: 1.1 } : { dx: -0.04, dy: 0.6 };
    const minClear = isManor ? 1.12 : 0.62;

    const projectOutsideBox = (raw: { dx: number; dy: number }): { dx: number; dy: number } => {
      const chebyshev = Math.max(Math.abs(raw.dx), Math.abs(raw.dy));
      if (chebyshev >= minClear || chebyshev < 1e-4) return raw;
      const scale = minClear / chebyshev;
      return { dx: raw.dx * scale, dy: raw.dy * scale };
    };

    const offsets = [
      projectOutsideBox(rotateGridOffset(frontRight.dx, frontRight.dy, rot)),
      projectOutsideBox(rotateGridOffset(frontLeft.dx, frontLeft.dy, rot)),
      projectOutsideBox(rotateGridOffset(frontRight.dx, frontRight.dy, ((rot + 2) % 8) as DecorRotation)),
      projectOutsideBox(rotateGridOffset(frontLeft.dx, frontLeft.dy, ((rot + 6) % 8) as DecorRotation))
    ];

    for (const off of offsets) {
      const gx = cx + off.dx;
      const gy = cy + off.dy;
      if (gx >= minCoord && gx <= maxCoord && gy >= minCoord && gy <= maxCoord) {
        return { gx, gy };
      }
    }
    return {
      gx: Math.max(minCoord, Math.min(maxCoord, cx + offsets[0].dx)),
      gy: Math.max(minCoord, Math.min(maxCoord, cy + offsets[0].dy))
    };
  }

  function getWaterBowlTileForLayout(
    doghousePos: { gx: number; gy: number },
    doghouseRotation: DecorRotation,
    manor: PlacedDecor | undefined,
    gridSize: number
  ): { gx: number; gy: number } {
    const minCoord = 0.25;
    const maxCoord = gridSize - 0.25;
    const isManor = Boolean(manor);
    const cx = manor ? manor.gx + 1.0 : doghousePos.gx + 0.5;
    const cy = manor ? manor.gy + 1.0 : doghousePos.gy + 0.5;
    const rot = normalizeDecorRotation(manor ? manor.rotation : doghouseRotation);
    const frontRight = isManor ? { dx: 1.1, dy: 0.44 } : { dx: 0.6, dy: -0.04 };
    const frontLeft = isManor ? { dx: 0.44, dy: 1.1 } : { dx: -0.04, dy: 0.6 };
    const minClear = isManor ? 1.12 : 0.62;
    const projectOutsideBox = (raw: { dx: number; dy: number }): { dx: number; dy: number } => {
      const chebyshev = Math.max(Math.abs(raw.dx), Math.abs(raw.dy));
      if (chebyshev >= minClear || chebyshev < 1e-4) return raw;
      const scale = minClear / chebyshev;
      return { dx: raw.dx * scale, dy: raw.dy * scale };
    };
    const offsets = [
      projectOutsideBox(rotateGridOffset(frontRight.dx, frontRight.dy, rot)),
      projectOutsideBox(rotateGridOffset(frontLeft.dx, frontLeft.dy, rot)),
      projectOutsideBox(rotateGridOffset(frontRight.dx, frontRight.dy, ((rot + 2) % 8) as DecorRotation)),
      projectOutsideBox(rotateGridOffset(frontLeft.dx, frontLeft.dy, ((rot + 6) % 8) as DecorRotation))
    ];
    for (const off of offsets) {
      const gx = cx + off.dx;
      const gy = cy + off.dy;
      if (gx >= minCoord && gx <= maxCoord && gy >= minCoord && gy <= maxCoord) {
        return { gx, gy };
      }
    }
    return {
      gx: Math.max(minCoord, Math.min(maxCoord, cx + offsets[0].dx)),
      gy: Math.max(minCoord, Math.min(maxCoord, cy + offsets[0].dy))
    };
  }

  function getDecorFootprint(
    type: DecorType,
    gx: number,
    gy: number,
    rotation?: DecorRotation
  ): Array<{ gx: number; gy: number }> {
    if (type === 'doghouseManor') {
      return [
        { gx, gy },
        { gx: gx + 1, gy },
        { gx, gy: gy + 1 },
        { gx: gx + 1, gy: gy + 1 }
      ];
    }
    const rot = normalizeDecorRotation(rotation);
    let width = DECOR_CONFIG[type]?.tileWidth || 1;
    let height = DECOR_CONFIG[type]?.tileHeight || 1;
    if (type === 'slide') {
      const basis = getSlideBasis(gx, gy, rot);
      width = basis.tileWidth;
      height = basis.tileHeight;
    }
    const tiles: Array<{ gx: number; gy: number }> = [];
    for (let dx = 0; dx < width; dx++) {
      for (let dy = 0; dy < height; dy++) {
        tiles.push({ gx: gx + dx, gy: gy + dy });
      }
    }
    return tiles;
  }

  function getOccupiedTileMap(ignoreDecorIndex?: number, ignoreStarterDoghouse = false): Map<string, string> {
    const state = getState();
    const occupied = new Map<string, string>();
    if (!hasGrandDoghousePlaced() && !ignoreStarterDoghouse) {
      const dh = getStarterDoghouseTile();
      occupied.set(`${dh.gx},${dh.gy}`, 'Doghouse');
    }

    if (Array.isArray(state.placedDecorations)) {
      state.placedDecorations.forEach((dec, idx) => {
        if (ignoreDecorIndex !== undefined && idx === ignoreDecorIndex) return;
        getDecorFootprint(dec.type, dec.gx, dec.gy, dec.rotation).forEach(t => {
          occupied.set(`${t.gx},${t.gy}`, dec.type);
        });
      });
    }
    return occupied;
  }

  function resolvePlacementAnchor(
    type: DecorType,
    rawGx: number,
    rawGy: number,
    ignoreDecorIndex?: number,
    rotation?: DecorRotation,
    colorId?: string
  ): { ok: true; gx: number; gy: number } | { ok: false; gx: number; gy: number; reason: string } {
    const state = getState();
    const gridSize = getGridSize();
    const tx = clampTileIndex(rawGx);
    const ty = clampTileIndex(rawGy);
    if (rawGx < 0 || rawGx >= gridSize || rawGy < 0 || rawGy >= gridSize) {
      return { ok: false, gx: tx, gy: ty, reason: 'Tap a tile inside your park!' };
    }
    const occupied = getOccupiedTileMap(ignoreDecorIndex);
    const rot = normalizeDecorRotation(rotation);
    let width = DECOR_CONFIG[type]?.tileWidth || 1;
    let height = DECOR_CONFIG[type]?.tileHeight || 1;
    if (type === 'slide') {
      const basis = getSlideBasis(tx, ty, rot);
      width = basis.tileWidth;
      height = basis.tileHeight;
    }

    if (width === 1 && height === 1) {
      if (occupied.has(`${tx},${ty}`)) {
        return { ok: false, gx: tx, gy: ty, reason: 'That tile is occupied — tap an open tile!' };
      }
      const canBridgeWater = type === 'steppingPath' && colorId === 'cedar';
      if (state.tileMap[`${tx},${ty}`] === 'water' && !canBridgeWater) {
        return {
          ok: false,
          gx: tx,
          gy: ty,
          reason: type === 'steppingPath'
            ? 'Only Cedar Planks can bridge across water!'
            : "Can't place decor on water — paint it back to grass first!"
        };
      }
      return { ok: true, gx: tx, gy: ty };
    }

    // Multi-tile placement (2x1 / 1x2 Dog Slide or 2x2 Park Gazebo): try anchor shifted into bounds cleanly
    const xCandidates: number[] = [];
    if (tx <= gridSize - width) xCandidates.push(tx);
    if (width > 1 && tx - 1 >= 0 && tx - 1 <= gridSize - width) xCandidates.push(tx - 1);

    const yCandidates: number[] = [];
    if (ty <= gridSize - height) yCandidates.push(ty);
    if (height > 1 && ty - 1 >= 0 && ty - 1 <= gridSize - height) yCandidates.push(ty - 1);

    let blockedByWaterOnly = false;
    for (const anchorY of yCandidates) {
      for (const anchorX of xCandidates) {
        const footprint = getDecorFootprint(type, anchorX, anchorY, rot);
        const inBoundsAndClear = footprint.every(
          t => t.gx >= 0 && t.gx < gridSize && t.gy >= 0 && t.gy < gridSize && !occupied.has(`${t.gx},${t.gy}`)
        );
        if (inBoundsAndClear) {
          const hasWater = footprint.some(t => state.tileMap[`${t.gx},${t.gy}`] === 'water');
          if (!hasWater) {
            return { ok: true, gx: anchorX, gy: anchorY };
          }
          blockedByWaterOnly = true;
        }
      }
    }

    const sizeHint = width === 2 && height === 2
      ? `${DECOR_LABELS[type] || 'This decor'} needs an open 2×2 square of 4 dry tiles!`
      : `${DECOR_LABELS[type] || 'This decor'} needs 2 open dry tiles ${width === 2 ? 'side-by-side' : 'in a row'}!`;

    return {
      ok: false,
      gx: tx,
      gy: ty,
      reason: blockedByWaterOnly
        ? "Can't place decor on water — paint it back to grass first!"
        : sizeHint
    };
  }

  // Deterministic grass tuft positions per tile for organic texture
  function rebuildTileDetails(): void {
    tileDetails.length = 0;
    const gridSize = getGridSize();
    for (let gx = 0; gx < gridSize; gx++) {
      for (let gy = 0; gy < gridSize; gy++) {
        const seed = ((gx + 1) * 73856093) ^ ((gy + 1) * 19349663);
        if ((seed & 3) === 0) {
          tileDetails.push({
            gx,
            gy,
            tufts: [
              { dx: ((seed >> 2) % 3) * 0.14 + 0.25, dy: ((seed >> 4) % 3) * 0.14 + 0.25, h: 4 + (seed % 3) },
              { dx: ((seed >> 6) % 3) * 0.12 + 0.52, dy: ((seed >> 8) % 3) * 0.12 + 0.48, h: 3 + ((seed >> 1) % 3) }
            ]
          });
        }
      }
    }
  }

  function getTileStyle(gx: number, gy: number): TileStyle {
    return getState().tileMap[`${gx},${gy}`] || 'grass';
  }

  function hasDiamondBowl(): boolean {
    return getState().perks.some(p => p && (p.id === 'bp_6' || p.name === 'Diamond Bowl'));
  }

  function getSelectedDecorColor(type: DecorType): string {
    const state = getState();
    if (type === 'doghouseManor') {
      return state.manorColor || 'classic';
    }
    const stored = state.selectedDecorColors?.[type];
    if (stored && isValidDecorColor(type, stored)) {
      return stored;
    }
    if (type === 'mushrooms' && state.selectedMushroomColor && isValidDecorColor('mushrooms', state.selectedMushroomColor)) {
      return state.selectedMushroomColor;
    }
    return getDefaultDecorColorId(type);
  }

  function setSelectedDecorColor(type: DecorType, colorId: string): void {
    if (!isValidDecorColor(type, colorId)) return;
    const state = getState();
    if (type === 'doghouseManor') {
      state.manorColor = colorId as ManorColorId;
      if (colorId !== 'classic') {
        state.everAppliedManorColor = true;
      }
      return;
    }
    if (!state.selectedDecorColors) state.selectedDecorColors = {};
    state.selectedDecorColors[type] = colorId;
    if (type === 'mushrooms') {
      state.selectedMushroomColor = colorId as MushroomColorId;
    }
  }

  function renderBannerColorSwatches(
    containerId: string,
    nameId: string,
    type: DecorType,
    activeColorId: string,
    onPick: (colorId: string) => void
  ): void {
    const container = document.getElementById(containerId);
    const nameEl = document.getElementById(nameId);
    const variants = getDecorColorVariants(type);
    const resolved = resolveDecorColorVariant(type, activeColorId);
    if (nameEl) nameEl.textContent = resolved.label;
    if (!container) return;
    container.innerHTML = '';
    variants.forEach(variant => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mushroom-color-btn';
      btn.style.background = variant.swatchBg;
      btn.title = variant.label;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-label', variant.label);
      const isActive = variant.id === resolved.id;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-checked', isActive ? 'true' : 'false');
      btn.addEventListener('click', () => {
        initAudio();
        onPick(variant.id);
      });
      container.appendChild(btn);
    });
  }

  function syncPlacementBannerControls(): void {
    const state = getState();
    const type = state.activeDecorType;
    const rotateBtn = document.getElementById('btnRotatePlacement');
    const colorsBar = document.getElementById('decorPlacementColors');
    if (!state.isPlacingDecor || !type) {
      if (rotateBtn) rotateBtn.style.display = 'none';
      if (colorsBar) colorsBar.style.display = 'none';
      return;
    }
    if (rotateBtn) {
      const canRotate = isRotatableDecor(type);
      rotateBtn.style.display = canRotate ? 'inline-flex' : 'none';
      if (canRotate) {
        const deg = normalizeDecorRotation(state.placementRotation) * 45;
        rotateBtn.textContent = `↻ Rotate (${deg}°)`;
      }
    }
    if (colorsBar) {
      const variants = getDecorColorVariants(type);
      if (variants.length > 1) {
        colorsBar.style.display = 'flex';
        renderBannerColorSwatches(
          'decorPlacementSwatches',
          'placementColorName',
          type,
          getSelectedDecorColor(type),
          colorId => {
            setSelectedDecorColor(type, colorId);
            syncDecorColorUI();
            sfx.collect();
            saveGame();
          }
        );
      } else {
        colorsBar.style.display = 'none';
      }
    }
  }

  function syncParkEditModeUI(): void {
    const state = getState();
    const isEditing = Boolean(state.isPlacingDecor || state.isMovingDecor || state.isPaintingTiles);
    document.body.classList.toggle('is-park-editing', isEditing);
  }

  function cancelDecorPlacement(): void {
    const state = getState();
    state.isPlacingDecor = false;
    state.activeDecorType = null;
    const banner = document.getElementById('placementBanner');
    if (banner) banner.style.display = 'none';
    const colorsBar = document.getElementById('decorPlacementColors');
    if (colorsBar) colorsBar.style.display = 'none';
    const rotateBtn = document.getElementById('btnRotatePlacement');
    if (rotateBtn) rotateBtn.style.display = 'none';
    syncParkEditModeUI();
  }

  function syncMoveDecorBanner(customMessage?: string): void {
    const state = getState();
    const banner = document.getElementById('moveDecorBanner');
    const bannerText = document.getElementById('moveDecorBannerText');
    const exitEditBtn = document.getElementById('btnDoneMoveDecor');
    const toolsBar = document.getElementById('moveDecorToolsBar');
    const selectionRow = document.getElementById('moveDecorSelectionRow');
    const removeBtn = document.getElementById('btnRemovePickedDecor');
    const rotateBtn = document.getElementById('btnRotatePickedDecor');
    const colorRow = document.getElementById('moveDecorColorRow');
    if (hasGrandDoghousePlaced() && isStarterDoghouseSelected) {
      isStarterDoghouseSelected = false;
      starterDoghouseSnapshot = null;
    }
    if (
      state.movingDecorIndex !== null &&
      !state.placedDecorations[state.movingDecorIndex]
    ) {
      state.movingDecorIndex = null;
    }
    const hasSelection = isStarterDoghouseSelected || state.movingDecorIndex !== null;
    const selectedDec = !isStarterDoghouseSelected && state.movingDecorIndex !== null
      ? state.placedDecorations[state.movingDecorIndex]
      : null;
    if (banner) {
      banner.classList.toggle('has-selection', hasSelection);
    }
    if (exitEditBtn) {
      exitEditBtn.style.display = hasSelection ? 'none' : '';
    }
    if (toolsBar) {
      toolsBar.style.display = hasSelection ? 'flex' : 'none';
    }
    if (selectionRow) {
      selectionRow.style.display = hasSelection ? 'flex' : 'none';
    }
    if (removeBtn) {
      removeBtn.style.display = isStarterDoghouseSelected ? 'none' : '';
    }
    if (rotateBtn) {
      if (isStarterDoghouseSelected) {
        rotateBtn.style.display = 'inline-flex';
        const deg = normalizeDecorRotation(state.doghouseRotation) * 45;
        rotateBtn.textContent = `↻ Rotate (${deg}°)`;
      } else {
        const canRotate = Boolean(selectedDec && isRotatableDecor(selectedDec.type));
        rotateBtn.style.display = canRotate ? 'inline-flex' : 'none';
        if (canRotate && selectedDec) {
          const deg = normalizeDecorRotation(selectedDec.rotation) * 45;
          rotateBtn.textContent = `↻ Rotate (${deg}°)`;
        }
      }
    }
    if (colorRow) {
      if (!isStarterDoghouseSelected && selectedDec && getDecorColorVariants(selectedDec.type).length > 1) {
        colorRow.style.display = 'flex';
        const activeColor = selectedDec.type === 'doghouseManor'
          ? (state.manorColor || 'classic')
          : resolveDecorColorVariant(selectedDec.type, selectedDec.color).id;
        renderBannerColorSwatches(
          'moveDecorSwatches',
          'moveDecorColorName',
          selectedDec.type,
          activeColor,
          colorId => {
            if (selectedDec.type === 'doghouseManor') {
              state.manorColor = colorId as ManorColorId;
              state.everAppliedManorColor = true;
            } else {
              const sitsOnWater = state.tileMap[`${selectedDec.gx},${selectedDec.gy}`] === 'water';
              if (selectedDec.type === 'steppingPath' && sitsOnWater && colorId !== 'cedar') {
                sfx.thud();
                syncMoveDecorBanner("Stone paths can't sit on water — move it to land first!");
                return;
              }
              selectedDec.color = colorId;
            }
            sfx.collect();
            syncMoveDecorBanner();
            updateUI();
            refreshGoalBadges();
            saveGame();
          }
        );
      } else {
        colorRow.style.display = 'none';
      }
    }
    if (!bannerText) return;
    if (customMessage) {
      bannerText.textContent = customMessage;
      return;
    }
    if (isStarterDoghouseSelected) {
      bannerText.textContent = 'Tap an open tile to move Doghouse';
      return;
    }
    if (selectedDec) {
      const label = DECOR_LABELS[selectedDec.type] || 'Decor';
      if (selectedDec.type === 'doghouseManor') {
        bannerText.textContent = 'Tap an open 2×2 area to move Grand Doghouse Manor';
      } else {
        bannerText.textContent = `Tap an open tile to move ${label}`;
      }
      return;
    }
    bannerText.textContent = 'Tap a highlighted decoration or doghouse to edit';
  }

  function stopDecorMoveMode(): void {
    const state = getState();
    state.isMovingDecor = false;
    state.movingDecorIndex = null;
    pickedDecorSnapshot = null;
    isStarterDoghouseSelected = false;
    starterDoghouseSnapshot = null;
    parkPresetsUI?.close();
    const banner = document.getElementById('moveDecorBanner');
    if (banner) {
      banner.style.display = 'none';
      banner.classList.remove('has-selection');
    }
    const toolsBar = document.getElementById('moveDecorToolsBar');
    if (toolsBar) toolsBar.style.display = 'none';
    const selectionRow = document.getElementById('moveDecorSelectionRow');
    if (selectionRow) selectionRow.style.display = 'none';
    const removeBtn = document.getElementById('btnRemovePickedDecor');
    if (removeBtn) removeBtn.style.display = '';
    const colorRow = document.getElementById('moveDecorColorRow');
    if (colorRow) colorRow.style.display = 'none';
    const rotateBtn = document.getElementById('btnRotatePickedDecor');
    if (rotateBtn) rotateBtn.style.display = 'none';
    canvas.classList.remove('is-moving-decor');
    syncParkEditModeUI();
    syncOnboardingUI();
  }

  function deselectMovingDecor(feedbackMessage?: string): void {
    const state = getState();
    state.movingDecorIndex = null;
    pickedDecorSnapshot = null;
    isStarterDoghouseSelected = false;
    starterDoghouseSnapshot = null;
    syncMoveDecorBanner(feedbackMessage);
    syncOnboardingUI();
  }

  function confirmPickedDecorChanges(): void {
    const state = getState();
    if (!state.isMovingDecor) return;
    if (isStarterDoghouseSelected) {
      isStarterDoghouseSelected = false;
      starterDoghouseSnapshot = null;
      syncMoveDecorBanner('Saved Doghouse — tap another decoration or Exit Edit');
      updateUI();
      saveGame();
      sfx.collect();
      return;
    }
    if (state.movingDecorIndex === null) return;
    const picked = state.placedDecorations[state.movingDecorIndex];
    const label = picked ? (DECOR_LABELS[picked.type] || 'Decor') : 'Decor';
    pickedDecorSnapshot = null;
    state.movingDecorIndex = null;
    syncMoveDecorBanner(`Saved ${label} — tap another decoration or Exit Edit`);
    updateUI();
    saveGame();
    sfx.collect();
    syncOnboardingUI();
  }

  function cancelPickedDecorChanges(): void {
    const state = getState();
    const dogs = getDogs();
    if (!state.isMovingDecor) {
      deselectMovingDecor('Tap a highlighted decoration or doghouse to edit');
      return;
    }
    if (isStarterDoghouseSelected) {
      const snap = starterDoghouseSnapshot;
      let reverted = false;
      if (snap) {
        const cur = getStarterDoghouseTile();
        const curRot = normalizeDecorRotation(state.doghouseRotation);
        if (cur.gx !== snap.gx || cur.gy !== snap.gy || curRot !== snap.rotation) {
          reverted = true;
          const posChanged = cur.gx !== snap.gx || cur.gy !== snap.gy;
          state.doghousePos = { gx: snap.gx, gy: snap.gy };
          state.doghouseRotation = snap.rotation;
          dogs.forEach(d => {
            if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
            d.clearNavPath();
          });
          if (posChanged) {
            invalidateNavCache();
            nudgeEntitiesOutsideObstacles();
          }
        }
      }
      isStarterDoghouseSelected = false;
      starterDoghouseSnapshot = null;
      syncMoveDecorBanner(
        reverted
          ? 'Changes cancelled — tap any highlighted decoration'
          : 'Selection cleared — tap any highlighted decoration'
      );
      updateUI();
      if (reverted) saveGame();
      sfx.collect();
      return;
    }
    if (state.movingDecorIndex === null) {
      deselectMovingDecor('Tap a highlighted decoration or doghouse to edit');
      return;
    }
    const idx = state.movingDecorIndex;
    const dec = state.placedDecorations[idx];
    const snap = pickedDecorSnapshot && pickedDecorSnapshot.index === idx ? pickedDecorSnapshot : null;
    let reverted = false;
    if (dec && snap) {
      const posOrRotChanged = dec.gx !== snap.gx || dec.gy !== snap.gy || dec.rotation !== snap.rotation;
      const colorChanged = dec.color !== snap.color || (dec.type === 'doghouseManor' && snap.manorColor && state.manorColor !== snap.manorColor);
      if (posOrRotChanged || colorChanged) {
        reverted = true;
        dec.gx = snap.gx;
        dec.gy = snap.gy;
        dec.color = snap.color;
        dec.rotation = snap.rotation;
        if (dec.type === 'doghouseManor' && snap.manorColor) {
          state.manorColor = snap.manorColor;
        }
        if (posOrRotChanged && (dec.type === 'slide' || dec.type === 'doghouseManor')) {
          invalidateNavCache();
          dogs.forEach(d => {
            if (dec.type === 'slide') d.cancelSlide();
            if (dec.type === 'doghouseManor' && d.drinkTarget?.kind === 'bowl') d.cancelDrink();
            d.clearNavPath();
          });
          nudgeEntitiesOutsideObstacles();
        }
      }
    }
    pickedDecorSnapshot = null;
    state.movingDecorIndex = null;
    syncMoveDecorBanner(
      reverted
        ? 'Changes cancelled — tap any highlighted decoration'
        : 'Selection cleared — tap any highlighted decoration'
    );
    updateUI();
    if (reverted) saveGame();
    sfx.collect();
    syncOnboardingUI();
  }

  function startDecorMoveMode(): void {
    const state = getState();
    cancelDecorPlacement();
    stopTilePaintMode();
    state.isMovingDecor = true;
    state.movingDecorIndex = null;
    pickedDecorSnapshot = null;
    isStarterDoghouseSelected = false;
    starterDoghouseSnapshot = null;
    closeMenu();
    const banner = document.getElementById('moveDecorBanner');
    syncMoveDecorBanner();
    if (banner) banner.style.display = 'flex';
    canvas.classList.add('is-moving-decor');
    syncParkEditModeUI();
    parkPresetsUI?.syncTopButtonState();
    syncOnboardingUI();
    sfx.gather();
  }

  function rotateGrandDoghouseManorInPlace(): void {
    const state = getState();
    const dogs = getDogs();
    const manorDec = getPlacedManor();
    if (!manorDec) {
      sfx.thud();
      return;
    }
    const nextRot = normalizeDecorRotation((manorDec.rotation || 0) + 1);
    manorDec.rotation = nextRot;
    dogs.forEach(d => {
      if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
      d.clearNavPath();
    });
    const manorCenter = gridToScreen(manorDec.gx + 1.0, manorDec.gy + 1.0);
    addFloatingText(manorCenter.x, manorCenter.y - 60 * getScale(), `Manor rotated ${nextRot * 45}°!`, '#ffeaa7');
    sfx.gather();
    if (state.isMovingDecor) syncMoveDecorBanner();
    updateUI();
    saveGame();
  }

  function rotatePickedDecor(): void {
    const state = getState();
    const dogs = getDogs();
    const tileRipples = getTileRipples();
    if (!state.isMovingDecor) return;
    if (isStarterDoghouseSelected) {
      const nextRot = normalizeDecorRotation((state.doghouseRotation || 0) + 1);
      state.doghouseRotation = nextRot;
      dogs.forEach(d => {
        if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
        d.clearNavPath();
      });
      const dh = getStarterDoghouseTile();
      tileRipples.push({ gx: dh.gx, gy: dh.gy, age: 0, duration: 0.42, color: '#ffeaa7' });
      const center = getCenteredTilePos(dh.gx, dh.gy);
      addFloatingText(center.x, center.y - 32 * getScale(), `Rotated ${nextRot * 45}°!`, '#ffeaa7');
      sfx.gather();
      syncMoveDecorBanner(`Rotated Doghouse to ${nextRot * 45}°!`);
      updateUI();
      saveGame();
      return;
    }
    if (state.movingDecorIndex === null) return;
    const picked = state.placedDecorations[state.movingDecorIndex];
    if (!picked || !isRotatableDecor(picked.type)) return;

    if (picked.type === 'doghouseManor') {
      rotateGrandDoghouseManorInPlace();
      return;
    }

    const nextRot = normalizeDecorRotation((picked.rotation || 0) + 1);
    if (picked.type === 'slide') {
      const slideCandidates: Array<[number, number]> = [
        [picked.gx, picked.gy],
        [picked.gx - 1, picked.gy],
        [picked.gx, picked.gy - 1],
        [picked.gx - 1, picked.gy - 1],
        [picked.gx + 1, picked.gy],
        [picked.gx, picked.gy + 1]
      ];
      let check = resolvePlacementAnchor('slide', picked.gx, picked.gy, state.movingDecorIndex, nextRot);
      if (!check.ok) {
        for (let i = 1; i < slideCandidates.length; i++) {
          const [candGx, candGy] = slideCandidates[i];
          const attempt = resolvePlacementAnchor('slide', candGx, candGy, state.movingDecorIndex, nextRot);
          if (attempt.ok) {
            check = attempt;
            break;
          }
        }
      }
      if (!check.ok) {
        tileRipples.push({
          gx: picked.gx,
          gy: picked.gy,
          age: 0,
          duration: 0.45,
          color: '#ff7675'
        });
        syncMoveDecorBanner('Not enough room to rotate Dog Slide here!');
        sfx.thud();
        return;
      }
      picked.gx = check.gx;
      picked.gy = check.gy;
      picked.rotation = nextRot;
      invalidateNavCache();
      dogs.forEach(d => {
        d.cancelSlide();
        d.slideCooldown = Math.min(d.slideCooldown, 1.2);
        d.clearNavPath();
      });
      nudgeEntitiesOutsideObstacles();
      getDecorFootprint('slide', picked.gx, picked.gy, nextRot).forEach(t => {
        tileRipples.push({ gx: t.gx, gy: t.gy, age: 0, duration: 0.45, color: '#ffeaa7' });
      });
      const slideCenter = getCenteredTilePos(picked.gx, picked.gy);
      addFloatingText(slideCenter.x, slideCenter.y - 32 * getScale(), `Rotated ${nextRot * 45}°!`, '#ffeaa7');
      sfx.gather();
      syncMoveDecorBanner(`Rotated Dog Slide to ${nextRot * 45}°!`);
      updateUI();
      saveGame();
      return;
    }

    picked.rotation = nextRot;
    getDecorFootprint(picked.type, picked.gx, picked.gy, nextRot).forEach(t => {
      tileRipples.push({ gx: t.gx, gy: t.gy, age: 0, duration: 0.42, color: '#ffeaa7' });
    });
    const label = DECOR_LABELS[picked.type] || 'Decor';
    const center = getCenteredTilePos(picked.gx, picked.gy);
    addFloatingText(center.x, center.y - 28 * getScale(), `Rotated ${nextRot * 45}°!`, '#ffeaa7');
    sfx.gather();
    syncMoveDecorBanner(`Rotated ${label} to ${nextRot * 45}°!`);
    updateUI();
    saveGame();
  }

  function removePickedDecor(): void {
    const state = getState();
    const dogs = getDogs();
    const tileRipples = getTileRipples();
    if (!state.isMovingDecor || isStarterDoghouseSelected || state.movingDecorIndex === null) return;
    const removed = state.placedDecorations[state.movingDecorIndex];
    if (!removed) {
      deselectMovingDecor();
      return;
    }

    const footprint = getDecorFootprint(removed.type, removed.gx, removed.gy, removed.rotation);
    const tileScreen = getCenteredTilePos(removed.gx, removed.gy);
    const scale = getScale();

    state.placedDecorations.splice(state.movingDecorIndex, 1);
    state.movingDecorIndex = null;
    pickedDecorSnapshot = null;

    if (removed.type === 'doghouseManor') {
      // Ensure starter doghouse reappears on an open, dry tile (preferring the Manor's vacated footprint if needed)
      const gridSize = getGridSize();
      const curDh = getStarterDoghouseTile();
      const occ = getOccupiedTileMap(undefined, true);
      const curBlocked = occ.has(`${curDh.gx},${curDh.gy}`) || state.tileMap[`${curDh.gx},${curDh.gy}`] === 'water';
      if (curBlocked) {
        state.doghousePos = {
          gx: Math.min(gridSize - 1, removed.gx + 1),
          gy: Math.min(gridSize - 1, removed.gy + 1)
        };
      }
    }

    invalidateNavCache();

    dogs.forEach(d => {
      if (removed.type === 'slide') d.cancelSlide();
      if (
        removed.type === 'fountain' &&
        d.drinkTarget?.kind === 'fountain' &&
        d.drinkTarget.gx === removed.gx &&
        d.drinkTarget.gy === removed.gy
      ) {
        d.cancelDrink(true);
      }
      if (removed.type === 'doghouseManor' && d.drinkTarget?.kind === 'bowl') {
        d.cancelDrink();
      }
      d.clearNavPath();
    });
    if (removed.type === 'doghouseManor') {
      nudgeEntitiesOutsideObstacles();
    }
    state.packHappiness = Math.max(getCozyFloor(), Math.min(getPackHappinessCap(), state.packHappiness || getCozyFloor()));

    footprint.forEach(t => {
      tileRipples.push({
        gx: t.gx,
        gy: t.gy,
        age: 0,
        duration: 0.45,
        color: '#ff7675'
      });
    });

    const label = DECOR_LABELS[removed.type] || 'Decor';
    addFloatingText(tileScreen.x, tileScreen.y - 26 * scale, `Returned ${label}`, '#ffeaa7');
    sfx.collect();

    syncMoveDecorBanner(`Returned ${label} to inventory! Tap another decoration or Exit Edit.`);

    updateUI();
    saveGame();
    syncOnboardingUI();
  }

  function handleDecorMoveTapAt(rawGx: number, rawGy: number): void {
    const state = getState();
    const dogs = getDogs();
    const tileRipples = getTileRipples();
    const gridSize = getGridSize();
    const tx = clampTileIndex(rawGx);
    const ty = clampTileIndex(rawGy);

    if (
      state.movingDecorIndex !== null &&
      !state.placedDecorations[state.movingDecorIndex]
    ) {
      state.movingDecorIndex = null;
    }

    // Step 1: Pick a placed decoration or the Starter Doghouse to edit
    if (!isStarterDoghouseSelected && state.movingDecorIndex === null) {
      if (!hasGrandDoghousePlaced()) {
        const dh = getStarterDoghouseTile();
        if (tx === dh.gx && ty === dh.gy) {
          isStarterDoghouseSelected = true;
          starterDoghouseSnapshot = {
            gx: dh.gx,
            gy: dh.gy,
            rotation: normalizeDecorRotation(state.doghouseRotation)
          };
          tileRipples.push({
            gx: dh.gx,
            gy: dh.gy,
            age: 0,
            duration: 0.45,
            color: '#ffeaa7'
          });
          syncMoveDecorBanner();
          syncOnboardingUI();
          sfx.collect();
          return;
        }
      }

      const decorIdx = state.placedDecorations.findIndex(dec =>
        getDecorFootprint(dec.type, dec.gx, dec.gy, dec.rotation).some(t => t.gx === tx && t.gy === ty)
      );

      if (decorIdx === -1) {
        tileRipples.push({
          gx: tx,
          gy: ty,
          age: 0,
          duration: 0.38,
          color: 'rgba(255, 118, 117, 0.7)'
        });
        syncMoveDecorBanner('Tap a highlighted decoration or doghouse to edit');
        sfx.thud();
        return;
      }

      const picked = state.placedDecorations[decorIdx];
      state.movingDecorIndex = decorIdx;
      pickedDecorSnapshot = {
        index: decorIdx,
        gx: picked.gx,
        gy: picked.gy,
        color: picked.color,
        rotation: picked.rotation,
        manorColor: picked.type === 'doghouseManor' ? (state.manorColor || 'classic') : undefined
      };
      getDecorFootprint(picked.type, picked.gx, picked.gy, picked.rotation).forEach(t => {
        tileRipples.push({
          gx: t.gx,
          gy: t.gy,
          age: 0,
          duration: 0.45,
          color: '#ffeaa7'
        });
      });
      syncMoveDecorBanner();
      syncOnboardingUI();
      sfx.collect();
      return;
    }

    // Step 2a: Move the Starter Doghouse to an open dry tile (or tap its current spot to deselect)
    if (isStarterDoghouseSelected) {
      const dh = getStarterDoghouseTile();
      if (rawGx < 0 || rawGx >= gridSize || rawGy < 0 || rawGy >= gridSize) {
        tileRipples.push({ gx: tx, gy: ty, age: 0, duration: 0.45, color: '#ff7675' });
        syncMoveDecorBanner('Tap a tile inside your park!');
        sfx.thud();
        return;
      }
      if (tx === dh.gx && ty === dh.gy) {
        deselectMovingDecor('Selection cleared — tap any highlighted decoration');
        sfx.collect();
        return;
      }
      const occupied = getOccupiedTileMap(undefined, true);
      if (occupied.has(`${tx},${ty}`)) {
        tileRipples.push({ gx: tx, gy: ty, age: 0, duration: 0.45, color: '#ff7675' });
        syncMoveDecorBanner('That tile is occupied — tap an open tile!');
        sfx.thud();
        return;
      }
      if (state.tileMap[`${tx},${ty}`] === 'water') {
        tileRipples.push({ gx: tx, gy: ty, age: 0, duration: 0.45, color: '#ff7675' });
        syncMoveDecorBanner("Can't place Doghouse on water — paint it back to grass first!");
        sfx.thud();
        return;
      }

      state.doghousePos = { gx: tx, gy: ty };
      invalidateNavCache();
      dogs.forEach(d => {
        if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
        if (d.swimTarget && d.swimTarget.tileGx === tx && d.swimTarget.tileGy === ty) {
          d.cancelSwim();
        }
        d.clearNavPath();
      });
      nudgeEntitiesOutsideObstacles();

      tileRipples.push({ gx: tx, gy: ty, age: 0, duration: 0.5, color: '#ffeaa7' });
      const targetScreen = getCenteredTilePos(tx, ty);
      addFloatingText(targetScreen.x, targetScreen.y - 28 * getScale(), 'Moved Doghouse!', '#ffeaa7');
      sfx.gather();

      isStarterDoghouseSelected = false;
      starterDoghouseSnapshot = null;
      syncMoveDecorBanner('Moved Doghouse! Tap another decoration or Exit Edit.');
      updateUI();
      saveGame();
      notifyOnboarding('move_decor');
      syncOnboardingUI();
      return;
    }

    // Step 2b: Move the selected decoration (including Grand Doghouse Manor) to an open dry area
    const movingIdx = state.movingDecorIndex!;
    const movingDec = state.placedDecorations[movingIdx];

    const check = resolvePlacementAnchor(
      movingDec.type,
      rawGx,
      rawGy,
      movingIdx,
      movingDec.rotation,
      movingDec.color
    );
    if (!check.ok) {
      tileRipples.push({
        gx: check.gx,
        gy: check.gy,
        age: 0,
        duration: 0.45,
        color: '#ff7675'
      });
      syncMoveDecorBanner(check.reason);
      sfx.thud();
      return;
    }

    if (check.gx === movingDec.gx && check.gy === movingDec.gy) {
      deselectMovingDecor('Selection cleared — tap any highlighted decoration');
      sfx.collect();
      return;
    }

    const oldGx = movingDec.gx;
    const oldGy = movingDec.gy;
    movingDec.gx = check.gx;
    movingDec.gy = check.gy;
    if (movingDec.type === 'doghouseManor') {
      state.doghousePos = {
        gx: Math.min(gridSize - 1, check.gx + 1),
        gy: Math.min(gridSize - 1, check.gy + 1)
      };
    }
    invalidateNavCache();

    const newFootprint = getDecorFootprint(movingDec.type, check.gx, check.gy, movingDec.rotation);
    dogs.forEach(d => {
      if (movingDec.type === 'slide') {
        d.cancelSlide();
        d.slideCooldown = Math.min(d.slideCooldown, 1.2);
      }
      if (movingDec.type === 'doghouseManor' && d.drinkTarget?.kind === 'bowl') {
        d.cancelDrink();
      }
      if (
        movingDec.type === 'fountain' &&
        d.drinkTarget?.kind === 'fountain' &&
        d.drinkTarget.gx === oldGx &&
        d.drinkTarget.gy === oldGy
      ) {
        d.cancelDrink(true);
      }
      if (d.swimTarget && newFootprint.some(ft => ft.gx === d.swimTarget?.tileGx && ft.gy === d.swimTarget?.tileGy)) {
        d.cancelSwim();
      }
      d.clearNavPath();
    });
    nudgeEntitiesOutsideObstacles();
    if (movingDec.type === 'parkSign') {
      parkSignBounce = 1.0;
    }

    newFootprint.forEach(t => {
      tileRipples.push({
        gx: t.gx,
        gy: t.gy,
        age: 0,
        duration: 0.5,
        color: '#ffeaa7'
      });
    });

    const label = DECOR_LABELS[movingDec.type] || 'Decor';
    const targetScreen = movingDec.type === 'doghouseManor'
      ? gridToScreen(check.gx + 1.0, check.gy + 1.0)
      : getCenteredTilePos(check.gx, check.gy);
    addFloatingText(targetScreen.x, targetScreen.y - 28 * getScale(), `Moved ${label}!`, '#ffeaa7');
    sfx.gather();

    state.movingDecorIndex = null;
    pickedDecorSnapshot = null;
    syncMoveDecorBanner(`Moved ${label}! Tap another decoration or Exit Edit.`);
    updateUI();
    saveGame();
    notifyOnboarding('move_decor');
    syncOnboardingUI();
  }

  function showTilePaintHint(message: string | null): void {
    const hintEl = document.getElementById('tilePaintHint');
    if (tilePaintHintTimeout !== null) {
      clearTimeout(tilePaintHintTimeout);
      tilePaintHintTimeout = null;
    }
    if (!hintEl) return;
    if (!message) {
      hintEl.style.display = 'none';
      hintEl.textContent = '';
      return;
    }
    hintEl.textContent = message;
    hintEl.style.display = 'block';
    tilePaintHintTimeout = setTimeout(() => {
      hintEl.style.display = 'none';
      tilePaintHintTimeout = null;
    }, 2800);
  }

  function refreshTilePaintBar(): void {
    const state = getState();
    const brushBtns = document.querySelectorAll<HTMLButtonElement>('.tile-brush-btn');
    brushBtns.forEach(btn => {
      const brush = btn.dataset.tileBrush as TileStyle | undefined;
      if (!brush) return;
      const isUnlocked = brush === 'grass' || Boolean(state.unlockedTiles?.[brush]);
      btn.style.display = isUnlocked ? 'inline-flex' : 'none';
      btn.classList.toggle('active', state.activeTileBrush === brush);
    });
    const waterCountEl = document.getElementById('tilePaintWaterCount');
    if (waterCountEl) {
      const showWaterCount = state.activeTileBrush === 'water' && Boolean(state.unlockedTiles?.water);
      if (showWaterCount) {
        const cur = getWaterTileCount();
        const max = getMaxWaterTiles();
        waterCountEl.textContent = `${cur}/${max}`;
        waterCountEl.classList.toggle('at-limit', cur >= max);
        waterCountEl.style.display = 'inline-flex';
      } else {
        waterCountEl.style.display = 'none';
      }
    }
  }

  function stopTilePaintMode(): void {
    const state = getState();
    state.isPaintingTiles = false;
    const paintBar = document.getElementById('tilePaintBar');
    if (paintBar) paintBar.style.display = 'none';
    showTilePaintHint(null);
    canvas.classList.remove('is-painting-tiles');
    syncParkEditModeUI();
  }

  function startTilePaintMode(brush: TileStyle): void {
    const state = getState();
    cancelDecorPlacement();
    stopDecorMoveMode();
    state.isPaintingTiles = true;
    state.activeTileBrush = brush;
    closeMenu();
    showTilePaintHint(null);
    refreshTilePaintBar();
    const paintBar = document.getElementById('tilePaintBar');
    if (paintBar) paintBar.style.display = 'flex';
    canvas.classList.add('is-painting-tiles');
    syncParkEditModeUI();
    sfx.gather();
  }

  function paintTileAtScreenPos(clientX: number, clientY: number): boolean {
    const state = getState();
    const dogs = getDogs();
    const tileRipples = getTileRipples();
    const rect = canvas.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const clickY = clientY - rect.top;
    const gridPos = screenToGrid(clickX, clickY);
    const gridSize = getGridSize();
    if (
      gridPos.gx < 0 || gridPos.gx >= gridSize ||
      gridPos.gy < 0 || gridPos.gy >= gridSize
    ) {
      return false;
    }
    const tx = Math.floor(gridPos.gx);
    const ty = Math.floor(gridPos.gy);
    const key = `${tx},${ty}`;

    const brush = state.activeTileBrush || 'grass';
    const currentStyle: TileStyle = state.tileMap[key] || 'grass';
    if (currentStyle === brush) return false;

    if (brush === 'water') {
      const check = canPaintWaterAt(tx, ty);
      if (!check.ok) {
        tileRipples.push({
          gx: tx,
          gy: ty,
          age: 0,
          duration: 0.44,
          color: '#ff7675'
        });
        showTilePaintHint(check.reason);
        sfx.thud();
        return false;
      }
    }

    if (brush === 'grass') {
      delete state.tileMap[key];
    } else {
      state.tileMap[key] = brush;
    }

    if (currentStyle === 'water' && brush !== 'water') {
      dogs.forEach(d => {
        if (d.swimTarget && d.swimTarget.tileGx === tx && d.swimTarget.tileGy === ty) {
          d.cancelSwim();
        }
      });
    } else if (brush === 'water') {
      if (!state.everBuiltWaterPond) {
        state.everBuiltWaterPond = true;
        refreshGoalBadges();
      }
      // Any dog standing directly on the newly painted water tile immediately splashes into a swim;
      // any dog resting right on the newly created shoreline stands up and trots to dry ground.
      dogs.forEach(d => {
        if (d.state === 'SLIDE_CLIMB' || d.state === 'SLIDE_DOWN') return;
        if (Math.floor(d.gx) === tx && Math.floor(d.gy) === ty) {
          d.enterWaterFromPaint(tx, ty);
        } else if (
          (d.state === 'SLEEP' || d.state === 'SIT' || d.state === 'LAY') &&
          isNearAnyWaterTile(d.gx, d.gy)
        ) {
          d.isNightSleep = false;
          d.nightSleepUntilMs = 0;
          d.pickNewTarget();
        }
      });
    }

    showTilePaintHint(null);
    refreshTilePaintBar();

    tileRipples.push({
      gx: tx,
      gy: ty,
      age: 0,
      duration: 0.36,
      color: TILE_RIPPLE_COLORS[brush]
    });
    if (brush === 'water') {
      sfx.swimSplash(getScreenPan(clickX), 0.55);
    } else {
      sfx.collect();
    }
    return true;
  }

  function buildDecorColorPickers(): void {
    document.querySelectorAll<HTMLElement>('[data-decor-color-picker]').forEach(row => {
      const type = row.dataset.decorColorPicker as DecorType | undefined;
      if (!type || !(type in DECOR_CONFIG)) return;
      const variants = getDecorColorVariants(type);
      if (variants.length <= 1) {
        row.style.display = 'none';
        return;
      }
      row.innerHTML = '';
      const labelSpan = document.createElement('span');
      labelSpan.className = 'mushroom-color-label';
      labelSpan.innerHTML = `Color: <strong data-decor-color-name="${type}"></strong>`;
      row.appendChild(labelSpan);

      const swatchesWrap = document.createElement('div');
      swatchesWrap.className = 'mushroom-color-swatches';
      variants.forEach(variant => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mushroom-color-btn';
        btn.dataset.decorColorType = type;
        btn.dataset.decorColorId = variant.id;
        btn.style.background = variant.swatchBg;
        btn.title = variant.label;
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-label', variant.label);
        btn.addEventListener('click', () => {
          initAudio();
          setSelectedDecorColor(type, variant.id);
          syncDecorColorUI();
          sfx.collect();
          saveGame();
        });
        swatchesWrap.appendChild(btn);
      });
      row.appendChild(swatchesWrap);
    });
  }

  function syncDecorShopThumb(type: DecorType): void {
    const state = getState();
    const pineLightsOn = Boolean(state.doghouseChristmasLightsUnlocked && state.pineTreeChristmasLightsOn);
    const artId: ShopArtId = type === 'pineTree'
      ? (pineLightsOn ? 'decorPineTreeLit' : 'decorPineTree')
      : DECOR_SHOP_ART_IDS[type];
    const thumbEl = type === 'pineTree'
      ? document.getElementById('thumbDecorPineTree')
      : document.querySelector<HTMLElement>(`.shop-art-thumb[data-pp-shop-art="${artId}"]`);
    if (!thumbEl) return;

    const activeColor = getSelectedDecorColor(type);
    const renderKey = `${artId}:${activeColor}`;
    if (thumbEl.dataset.ppShopArtKey === renderKey) return;
    thumbEl.dataset.ppShopArtKey = renderKey;
    if (type === 'pineTree') {
      thumbEl.dataset.ppShopArt = artId;
    }

    const url = getShopArtDataUrl(artId, activeColor);
    const existingImg = thumbEl.querySelector<HTMLImageElement>('img.shop-art-img');
    if (existingImg) {
      if (existingImg.src !== url) existingImg.src = url;
    } else {
      thumbEl.innerHTML = `<img class="shop-art-img" src="${url}" alt="" />`;
    }
  }

  function syncDecorColorUI(): void {
    const state = getState();
    DECOR_TYPES.forEach(type => {
      syncDecorShopThumb(type);
      if (type === 'doghouseManor') return;
      const activeId = getSelectedDecorColor(type);
      const resolved = resolveDecorColorVariant(type, activeId);
      const nameEl = document.querySelector<HTMLElement>(`[data-decor-color-name="${type}"]`);
      if (nameEl) nameEl.textContent = resolved.label;
      document
        .querySelectorAll<HTMLButtonElement>(`[data-decor-color-type="${type}"]`)
        .forEach(btn => {
          const isSelected = btn.dataset.decorColorId === resolved.id;
          btn.classList.toggle('is-active', isSelected);
          btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
        });
    });

    if (state.isPlacingDecor && state.activeDecorType) {
      syncPlacementBannerControls();
    }
  }

  function startDecorPlacement(type: DecorType, message: string): void {
    const state = getState();
    stopTilePaintMode();
    stopDecorMoveMode();
    state.isPlacingDecor = true;
    state.activeDecorType = type;
    state.placementRotation = 0;
    closeMenu();
    const banner = document.getElementById('placementBanner');
    const bannerText = document.getElementById('placementBannerText');
    if (bannerText) bannerText.textContent = message;
    syncPlacementBannerControls();
    if (banner) banner.style.display = 'flex';
    syncParkEditModeUI();
    sfx.gather();
  }

  function placeGrandDoghouseManor(): void {
    const state = getState();
    const dogs = getDogs();
    const particles = getParticles();
    const cfg = DECOR_CONFIG.doghouseManor;
    const placedCount = state.placedDecorations.filter(d => d.type === 'doghouseManor').length;
    const available = (state.decorInventory.doghouseManor || 0) - placedCount;
    if (available <= 0 || placedCount >= cfg.max) return;

    // Anchor the 2x2 Manor around the starter doghouse's current location (defaults to 0,0 when doghouse is at 1,1)
    const gridSize = getGridSize();
    const dh = getStarterDoghouseTile();
    const anchor = {
      gx: Math.max(0, Math.min(gridSize - 2, dh.gx - 1)),
      gy: Math.max(0, Math.min(gridSize - 2, dh.gy - 1))
    };
    const manorTiles = getDecorFootprint('doghouseManor', anchor.gx, anchor.gy);

    // Automatically return any placed decor overlapping the 2x2 Manor footprint to inventory
    const keptDecor: PlacedDecor[] = [];
    let returnedCount = 0;
    let removedSlide = false;
    let removedFountain = false;
    state.placedDecorations.forEach(dec => {
      const footprint = getDecorFootprint(dec.type, dec.gx, dec.gy, dec.rotation);
      const overlapsManor = footprint.some(t => isGrandDoghouseTile(t.gx, t.gy, anchor));
      if (overlapsManor) {
        returnedCount += 1;
        if (dec.type === 'slide') removedSlide = true;
        if (dec.type === 'fountain') removedFountain = true;
      } else {
        keptDecor.push(dec);
      }
    });

    keptDecor.push({
      type: 'doghouseManor',
      gx: anchor.gx,
      gy: anchor.gy,
      rotation: normalizeDecorRotation(state.doghouseRotation)
    });
    state.placedDecorations = keptDecor;
    manorTiles.forEach(t => {
      if (state.tileMap[`${t.gx},${t.gy}`] === 'water') {
        delete state.tileMap[`${t.gx},${t.gy}`];
      }
    });
    invalidateNavCache();

    // Safely release any pups sliding/drinking/swimming on evicted decor or standing inside the new 2x2 manor footprint
    dogs.forEach(d => {
      if (removedSlide) d.cancelSlide();
      if (removedFountain) d.cancelDrink(true);
      if (d.swimTarget && isGrandDoghouseTile(d.swimTarget.tileGx, d.swimTarget.tileGy, anchor)) {
        d.cancelSwim();
      }
      if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
      if (isInsideDoghouseObstacle(d.gx, d.gy)) {
        const safe = pushOutsideAllObstacles(
          Math.min(gridSize - 0.5, anchor.gx + 2.15) + Math.random() * 0.25,
          Math.min(gridSize - 0.5, anchor.gy + 2.15) + Math.random() * 0.25,
          0.08
        );
        d.gx = safe.gx;
        d.gy = safe.gy;
        d.targetGx = d.gx;
        d.targetGy = d.gy;
        d.clearNavPath();
        if (d.state === 'SLEEP' || d.state === 'LAY' || d.state === 'SIT') {
          if (d.state === 'SLEEP') {
            d.sleepCooldown = DAY_SLEEP_COOLDOWN_MIN_SEC + Math.random() * (DAY_SLEEP_COOLDOWN_MAX_SEC - DAY_SLEEP_COOLDOWN_MIN_SEC);
          }
          d.isNightSleep = false;
          d.nightSleepUntilMs = 0;
          d.state = 'IDLE';
          d.timer = 0.8;
        }
      } else if (isPointBlockedByObstacle(d.targetGx, d.targetGy, 0.04)) {
        const safeTarget = pushOutsideAllObstacles(d.targetGx, d.targetGy, 0.08);
        d.setWalkTarget(safeTarget.gx, safeTarget.gy);
      } else {
        d.clearNavPath();
      }
    });

    nudgeEntitiesOutsideObstacles();

    closeMenu();
    addPackHappiness(8);
    sfx.shiny();

    const manorCenter = gridToScreen(anchor.gx + 1.0, anchor.gy + 1.0);
    const s = getScale();
    particles.push({
      x: manorCenter.x,
      y: manorCenter.y - 12 * s,
      vx: 0,
      vy: 0,
      life: 0.85,
      maxLife: 0.85,
      color: '#ffeaa7',
      size: 6,
      isRing: true
    });
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.2;
      const spd = 28 + Math.random() * 44;
      particles.push({
        x: manorCenter.x,
        y: manorCenter.y - 18 * s,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 26,
        life: 0.75 + Math.random() * 0.4,
        maxLife: 1.15,
        color: i % 3 === 0 ? '#ffeaa7' : (i % 2 === 0 ? '#74b9ff' : '#ffffff'),
        size: 2.5 + Math.random() * 2.2
      });
    }

    const bannerMsg = returnedCount > 0
      ? `Grand Doghouse Built! (${returnedCount} decor returned to inventory)`
      : 'Grand Doghouse Manor Built!';
    addFloatingText(manorCenter.x, manorCenter.y - 68 * s, bannerMsg, '#ffeaa7');

    updateUI();
    saveGame();
  }

  function bindUI(): void {
    document.getElementById('btnCancelPlacement')?.addEventListener('click', () => {
      initAudio();
      cancelDecorPlacement();
    });

    document.getElementById('btnRotatePlacement')?.addEventListener('click', () => {
      initAudio();
      const state = getState();
      if (!state.isPlacingDecor || !state.activeDecorType || !isRotatableDecor(state.activeDecorType)) return;
      state.placementRotation = normalizeDecorRotation((state.placementRotation || 0) + 1);
      syncPlacementBannerControls();
      sfx.collect();
    });

    document.getElementById('btnRemovePickedDecor')?.addEventListener('click', () => {
      initAudio();
      removePickedDecor();
    });

    document.getElementById('btnRotatePickedDecor')?.addEventListener('click', () => {
      initAudio();
      rotatePickedDecor();
    });

    document.getElementById('btnConfirmMovePick')?.addEventListener('click', () => {
      initAudio();
      confirmPickedDecorChanges();
    });

    document.getElementById('btnCancelMovePick')?.addEventListener('click', () => {
      initAudio();
      cancelPickedDecorChanges();
    });

    document.getElementById('btnDoneMoveDecor')?.addEventListener('click', () => {
      initAudio();
      stopDecorMoveMode();
      sfx.collect();
    });

    parkPresetsUI = createParkPresetsUI({
      getState,
      sfx,
      initAudio,
      getGridSize,
      getCurrentWeather,
      getStarterDoghouseTile,
      getDecorFootprint,
      getWaterBowlTileForLayout,
      isOuterEdgeTile: (gx, gy, gridSize) => isOuterEdgeTile(gx, gy, gridSize),
      onBeforeLayoutMutate: () => {
        const state = getState();
        if (state.movingDecorIndex !== null || isStarterDoghouseSelected) {
          deselectMovingDecor();
        }
      },
      onAfterLayoutApplied: () => {
        const state = getState();
        const dogs = getDogs();
        invalidateNavCache();
        rebuildTileDetails();
        dogs.forEach(d => {
          d.cancelSlide();
          if (d.drinkTarget?.kind === 'bowl') d.cancelDrink();
          d.clearNavPath();
        });
        nudgeEntitiesOutsideObstacles();
        if (state.isMovingDecor) {
          syncMoveDecorBanner();
        }
        refreshParkScoreHUD(Date.now(), false);
        refreshGoalBadges();
      },
      resetPhantomScroll,
      resize,
      scheduleResize,
      saveGame,
      updateUI
    });

    document.getElementById('btnMoveDecorTop')?.addEventListener('click', () => {
      initAudio();
      startDecorMoveMode();
    });

    document.getElementById('btnDecorPresetsTop')?.addEventListener('click', () => {
      initAudio();
      startDecorMoveMode();
      parkPresetsUI?.open();
    });

    document.getElementById('btnDoneTilePaint')?.addEventListener('click', () => {
      initAudio();
      stopTilePaintMode();
      sfx.collect();
    });

    document.querySelectorAll<HTMLButtonElement>('.tile-brush-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        initAudio();
        const state = getState();
        const brush = btn.dataset.tileBrush as TileStyle | undefined;
        if (!brush) return;
        if (brush !== 'grass' && !state.unlockedTiles?.[brush]) return;
        state.activeTileBrush = brush;
        showTilePaintHint(null);
        refreshTilePaintBar();
        sfx.collect();
      });
    });

    // Decor Sub-Tab Switcher (Park Decor | Ground Tiles) — scoped strictly to #tab-decor so Roster subtabs are never affected
    const decorSubtabBtns = document.querySelectorAll<HTMLButtonElement>('#tab-decor [data-decor-subtab]');
    const decorSubtabPanels = document.querySelectorAll<HTMLElement>('#tab-decor .decor-subtab-panel');
    decorSubtabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        initAudio();
        const targetId = btn.dataset.decorSubtab;
        if (!targetId) return;
        decorSubtabBtns.forEach(b => {
          const isActive = b === btn;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        decorSubtabPanels.forEach(panel => {
          panel.classList.toggle('active', panel.id === targetId);
        });
      });
    });

    buildDecorColorPickers();

    DECOR_TYPES.forEach(type => {
      const cfg = DECOR_CONFIG[type];
      document.getElementById(cfg.buyBtnId)?.addEventListener('click', () => {
        initAudio();
        const state = getState();
        const currentOwned = state.decorInventory[type] || 0;
        const buyCost = type === 'doghouseManor'
          ? getPrestigeManorMagicCost(state.prestigeLevel)
          : cfg.cost;
        if (state.magicBones >= buyCost && currentOwned < cfg.max) {
          state.magicBones -= buyCost;
          state.decorInventory[type] = currentOwned + 1;
          sfx.upgrade();
          updateUI();
          saveGame();
          notifyOnboarding('buy_decor');
        }
      });

      document.getElementById(cfg.placeBtnId)?.addEventListener('click', () => {
        initAudio();
        const state = getState();
        const placedCount = state.placedDecorations.filter(d => d.type === type).length;
        const available = (state.decorInventory[type] || 0) - placedCount;
        if (available <= 0 || placedCount >= cfg.max) return;
        if (type === 'doghouseManor') {
          placeGrandDoghouseManor();
          return;
        }
        startDecorPlacement(type, cfg.placePrompt);
      });
    });

    const UPGRADE_BTN_IDS: Record<UpgradeableDecorType, string> = {
      fountain: 'btnUpgradeDecorFountain',
      gazebo: 'btnUpgradeDecorGazebo',
      goldenHydrant: 'btnUpgradeDecorGoldenHydrant',
      doghouseManor: 'btnUpgradeDecorDoghouseManor'
    };
    UPGRADEABLE_DECOR_TYPES.forEach(type => {
      document.getElementById(UPGRADE_BTN_IDS[type])?.addEventListener('click', () => {
        initAudio();
        const state = getState();
        const owned = state.decorInventory[type] || 0;
        if (owned <= 0) {
          sfx.thud();
          return;
        }
        const curTier = Math.max(1, Math.min(DECOR_UPGRADE_MAX_TIER, Math.floor(Number(state.decorUpgradeLevels?.[type]) || 1)));
        if (curTier >= DECOR_UPGRADE_MAX_TIER) {
          sfx.thud();
          return;
        }
        const cost = getDecorUpgradeCost(DECOR_CONFIG[type].cost, curTier, state.prestigeLevel);
        if (state.bones < cost.bones || state.magicBones < cost.magic) {
          sfx.thud();
          return;
        }
        spendRegularBones(cost.bones);
        state.magicBones = Math.max(0, state.magicBones - cost.magic);
        state.decorUpgradeLevels = {
          ...(state.decorUpgradeLevels || {}),
          [type]: curTier + 1
        };
        sfx.upgrade();
        updateUI();
        saveGame();
      });
    });

    document.getElementById('btnDoghouseLights')?.addEventListener('click', () => {
      initAudio();
      const state = getState();
      const particles = getParticles();
      const manor = getPlacedManor();
      const dh = getStarterDoghouseTile();
      const housePos = manor
        ? gridToScreen(manor.gx + 1.0, manor.gy + 1.0)
        : getCenteredTilePos(dh.gx, dh.gy);
      const scale = getScale();

      if (!state.doghouseChristmasLightsUnlocked) {
        if (state.magicBones < DOGHOUSE_LIGHTS_COST) {
          sfx.thud();
          return;
        }
        state.magicBones -= DOGHOUSE_LIGHTS_COST;
        state.doghouseChristmasLightsUnlocked = true;
        state.doghouseChristmasLightsOn = true;
        sfx.upgrade();
        addFloatingText(housePos.x, housePos.y - 44 * scale, 'Christmas Lights Unlocked!', '#ffeaa7');
        const lightColors = ['#ff5252', '#ffd93d', '#2ecc71', '#48dbfb'];
        for (let i = 0; i < 12; i++) {
          const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.25;
          const spd = 22 + Math.random() * 28;
          particles.push({
            x: housePos.x + (Math.random() - 0.5) * 26 * scale,
            y: housePos.y - (24 + Math.random() * 14) * scale,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 22,
            life: 0.7 + Math.random() * 0.3,
            maxLife: 1.0,
            color: lightColors[i % lightColors.length],
            size: 3.0
          });
        }
        updateUI();
        saveGame();
        return;
      }

      state.doghouseChristmasLightsOn = !state.doghouseChristmasLightsOn;
      if (state.doghouseChristmasLightsOn) {
        sfx.gather();
        addFloatingText(housePos.x, housePos.y - 44 * scale, 'Christmas Lights On!', '#ffeaa7');
      } else {
        sfx.collect();
        addFloatingText(housePos.x, housePos.y - 44 * scale, 'Christmas Lights Off', '#cbd5e1');
      }
      updateUI();
      saveGame();
    });

    document.getElementById('btnPineTreeLights')?.addEventListener('click', () => {
      initAudio();
      const state = getState();
      const particles = getParticles();
      if (!state.doghouseChristmasLightsUnlocked) return;
      state.pineTreeChristmasLightsOn = !state.pineTreeChristmasLightsOn;
      const placedPines = state.placedDecorations.filter(d => d.type === 'pineTree');
      const scale = getScale();

      if (state.pineTreeChristmasLightsOn) {
        sfx.gather();
        const lightColors = ['#ff5252', '#ffd93d', '#2ecc71', '#48dbfb'];
        if (placedPines.length > 0) {
          const firstPos = getCenteredTilePos(placedPines[0].gx, placedPines[0].gy);
          addFloatingText(firstPos.x, firstPos.y - 48 * scale, 'Pine Lights On!', '#ffeaa7');
          placedPines.forEach(pine => {
            const pPos = getCenteredTilePos(pine.gx, pine.gy);
            for (let i = 0; i < 6; i++) {
              const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.3;
              const spd = 16 + Math.random() * 22;
              particles.push({
                x: pPos.x + (Math.random() - 0.5) * 18 * scale,
                y: pPos.y - (18 + Math.random() * 26) * scale,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 16,
                life: 0.65 + Math.random() * 0.25,
                maxLife: 0.9,
                color: lightColors[i % lightColors.length],
                size: 2.6
              });
            }
          });
        } else {
          const centerPos = gridToScreen(getGridSize() * 0.5, getGridSize() * 0.5);
          addFloatingText(centerPos.x, centerPos.y - 30 * scale, 'Pine Lights On!', '#ffeaa7');
        }
      } else {
        sfx.collect();
        if (placedPines.length > 0) {
          const firstPos = getCenteredTilePos(placedPines[0].gx, placedPines[0].gy);
          addFloatingText(firstPos.x, firstPos.y - 48 * scale, 'Pine Lights Off', '#cbd5e1');
        }
      }
      updateUI();
      saveGame();
    });

    document.querySelectorAll<HTMLButtonElement>('[data-manor-color]').forEach(btn => {
      btn.addEventListener('click', () => {
        initAudio();
        const state = getState();
        const particles = getParticles();
        const colorId = btn.dataset.manorColor as ManorColorId | undefined;
        if (!colorId || !(colorId in MANOR_COLOR_PALETTES)) return;
        const hasManor = hasGrandDoghousePlaced() || (state.decorInventory.doghouseManor || 0) > 0;
        if (!hasManor) return;

        const unlocked = state.unlockedManorColors || createDefaultUnlockedManorColors();
        MANOR_COLOR_UPGRADES.forEach(cid => {
          unlocked[cid] = true;
        });
        state.unlockedManorColors = unlocked;

        if (state.manorColor === colorId) return;
        state.manorColor = colorId;
        state.everAppliedManorColor = true;
        sfx.collect();

        const placedManorForColor = getPlacedManor();
        if (placedManorForColor) {
          const palette = MANOR_COLOR_PALETTES[colorId];
          const manorCenter = gridToScreen(placedManorForColor.gx + 1.0, placedManorForColor.gy + 1.0);
          const s = getScale();
          for (let i = 0; i < 10; i++) {
            const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.2;
            const spd = 20 + Math.random() * 32;
            particles.push({
              x: manorCenter.x,
              y: manorCenter.y - 24 * s,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 18,
              life: 0.55 + Math.random() * 0.3,
              maxLife: 0.85,
              color: i % 2 === 0 ? palette.sparkleColor : '#ffeaa7',
              size: 2.2 + Math.random() * 1.6
            });
          }
          addFloatingText(manorCenter.x, manorCenter.y - 64 * s, `${palette.name} Manor!`, '#ffeaa7');
        }
        updateUI();
        refreshGoalBadges();
        saveGame();
      });
    });

    CUSTOM_TILE_STYLES.forEach(style => {
      const cfg = CUSTOM_TILE_CONFIG[style];
      document.getElementById(cfg.btnId)?.addEventListener('click', () => {
        initAudio();
        const state = getState();
        if (state.unlockedTiles[style]) {
          startTilePaintMode(style);
          return;
        }
        if (state.magicBones >= cfg.cost) {
          state.magicBones -= cfg.cost;
          state.unlockedTiles[style] = true;
          sfx.upgrade();
          updateUI();
          saveGame();
        }
      });
    });

    document.getElementById('btnTileGrass')?.addEventListener('click', () => {
      initAudio();
      startTilePaintMode('grass');
    });

    const clearTilesConfirmModal = document.getElementById('clearTilesConfirmModal');
    document.getElementById('btnClearTiles')?.addEventListener('click', () => {
      initAudio();
      const state = getState();
      if (Object.keys(state.tileMap || {}).length === 0) return;
      if (clearTilesConfirmModal) clearTilesConfirmModal.style.display = 'flex';
    });

    document.getElementById('btnCancelClearTiles')?.addEventListener('click', () => {
      initAudio();
      if (clearTilesConfirmModal) clearTilesConfirmModal.style.display = 'none';
    });

    document.getElementById('btnConfirmClearTiles')?.addEventListener('click', () => {
      initAudio();
      const state = getState();
      state.tileMap = {};
      getDogs().forEach(d => d.cancelSwim());
      sfx.thud();
      if (clearTilesConfirmModal) clearTilesConfirmModal.style.display = 'none';
      updateUI();
      saveGame();
    });

    clearTilesConfirmModal?.addEventListener('click', (e) => {
      if (e.target === clearTilesConfirmModal) clearTilesConfirmModal.style.display = 'none';
    });
  }

  return {
    getTileDetails: () => tileDetails,
    getParkSignBounce: () => parkSignBounce,
    triggerParkSignBounce: () => {
      parkSignBounce = 1.0;
    },
    stepParkSignBounce: (dt: number) => {
      if (parkSignBounce > 0) {
        parkSignBounce = Math.max(0, parkSignBounce - dt * 1.9);
      }
    },
    isStarterDoghouseSelected: () => isStarterDoghouseSelected,
    isParkPresetsOpen: () => Boolean(parkPresetsUI?.isOpen()),
    closeParkPresets: () => {
      parkPresetsUI?.close();
    },
    resetParkPresetsUndo: () => {
      parkPresetsUI?.resetSessionUndo();
    },
    getStarterDoghouseTile,
    getPlacedManor,
    isGrandDoghouseTile,
    hasGrandDoghousePlaced,
    rotateGridOffset,
    getWaterBowlPos,
    getWaterBowlTileForLayout,
    getDecorFootprint,
    getOccupiedTileMap,
    resolvePlacementAnchor,
    rebuildTileDetails,
    getTileStyle,
    hasDiamondBowl,
    getSelectedDecorColor,
    setSelectedDecorColor,
    syncPlacementBannerControls,
    syncParkEditModeUI,
    cancelDecorPlacement,
    syncMoveDecorBanner,
    stopDecorMoveMode,
    deselectMovingDecor,
    confirmPickedDecorChanges,
    cancelPickedDecorChanges,
    startDecorMoveMode,
    rotateGrandDoghouseManorInPlace,
    rotatePickedDecor,
    removePickedDecor,
    handleDecorMoveTapAt,
    showTilePaintHint,
    refreshTilePaintBar,
    stopTilePaintMode,
    startTilePaintMode,
    paintTileAtScreenPos,
    syncDecorShopThumb,
    syncDecorColorUI,
    startDecorPlacement,
    placeGrandDoghouseManor,
    bindUI
  };
}

export type ParkController = ReturnType<typeof createParkController>;
