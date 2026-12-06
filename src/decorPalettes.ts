import { DecorRotation, DecorType, MANOR_COLOR_PALETTES, ManorColorId } from './state/gameState';

export interface DecorColorVariant {
  id: string;
  label: string;
  /** Radial/linear CSS swatch gradient for color picker dots */
  swatchBg: string;
  /** Primary surface / canopy / material fill */
  primary: string;
  /** Lighter highlight / trim / secondary fill */
  secondary: string;
  /** Darker shade / underside / stroke tint */
  dark: string;
  /** Accent / trim / blossom / roof / glow tint */
  accent: string;
  /** Optional glow or alternate highlight color */
  glow?: string;
}

export const ROTATABLE_DECOR_TYPES: ReadonlySet<DecorType> = new Set<DecorType>([
  'slide',
  'gazebo',
  'doghouseManor',
  'steppingPath',
  'fence'
]);

export function isRotatableDecor(type: DecorType): boolean {
  return ROTATABLE_DECOR_TYPES.has(type);
}

export function normalizeDecorRotation(raw: unknown): DecorRotation {
  const n = Math.floor(Number(raw) || 0);
  return (((n % 8) + 8) % 8) as DecorRotation;
}

export interface SlideBasis {
  rotation: DecorRotation;
  /** Center of ladder/tower tile */
  startGx: number;
  startGy: number;
  /** Unit step from tower tile to chute landing tile */
  dirGx: number;
  dirGy: number;
  /** Right-handed lateral unit step across chute */
  sideGx: number;
  sideGy: number;
  /** Footprint dimensions */
  tileWidth: 1 | 2;
  tileHeight: 1 | 2;
}

/**
 * Compute exact tile basis for a Dog Slide at anchor (gx, gy) and 45° rotation step 0..7.
 * - Even steps (0°, 90°, 180°, 270°): 2x1 or 1x2 cardinal alignment
 * - Odd steps (45°, 135°, 225°, 315°): 2x2 diagonal alignment centered at (gx+1, gy+1)
 */
export function getSlideBasis(gx: number, gy: number, rawRotation?: unknown): SlideBasis {
  const rotation = normalizeDecorRotation(rawRotation);
  if (rotation === 2) {
    return {
      rotation,
      startGx: gx + 0.5,
      startGy: gy + 0.5,
      dirGx: 0,
      dirGy: 1,
      sideGx: -1,
      sideGy: 0,
      tileWidth: 1,
      tileHeight: 2
    };
  }
  if (rotation === 4) {
    return {
      rotation,
      startGx: gx + 1.5,
      startGy: gy + 0.5,
      dirGx: -1,
      dirGy: 0,
      sideGx: 0,
      sideGy: -1,
      tileWidth: 2,
      tileHeight: 1
    };
  }
  if (rotation === 6) {
    return {
      rotation,
      startGx: gx + 0.5,
      startGy: gy + 1.5,
      dirGx: 0,
      dirGy: -1,
      sideGx: 1,
      sideGy: 0,
      tileWidth: 1,
      tileHeight: 2
    };
  }
  if (rotation % 2 === 1) {
    const theta = rotation * (Math.PI / 4);
    const dirGx = Math.cos(theta);
    const dirGy = Math.sin(theta);
    const sideGx = -dirGy;
    const sideGy = dirGx;
    const cx = gx + 1.0;
    const cy = gy + 1.0;
    return {
      rotation,
      startGx: cx - dirGx * 0.5,
      startGy: cy - dirGy * 0.5,
      dirGx,
      dirGy,
      sideGx,
      sideGy,
      tileWidth: 2,
      tileHeight: 2
    };
  }
  return {
    rotation: 0,
    startGx: gx + 0.5,
    startGy: gy + 0.5,
    dirGx: 1,
    dirGy: 0,
    sideGx: 0,
    sideGy: 1,
    tileWidth: 2,
    tileHeight: 1
  };
}

/** Map local slide longitudinal distance `s` (0.26 = ladder base, 0.5 = tower tile center, 1.66 = landing) to world grid coords. */
export function slideAlongToWorld(
  gx: number,
  gy: number,
  rawRotation: unknown,
  sAlong: number
): { gx: number; gy: number } {
  const b = getSlideBasis(gx, gy, rawRotation);
  const offset = sAlong - 0.5;
  return {
    gx: b.startGx + b.dirGx * offset,
    gy: b.startGy + b.dirGy * offset
  };
}

export const DECOR_COLOR_PALETTES: Readonly<Record<DecorType, readonly DecorColorVariant[]>> = {
  parkSign: [
    {
      id: 'classic',
      label: 'Warm Cedar',
      swatchBg: 'radial-gradient(circle at 32% 28%, #f0c080 0%, #c68642 48%, #7c481c 100%)',
      primary: '#c68642',
      secondary: '#e8b97c',
      dark: '#6c3b14',
      accent: '#ffeaa7'
    },
    {
      id: 'birch',
      label: 'Ivory Birch',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #e9dec9 50%, #a9957b 100%)',
      primary: '#e5d8c2',
      secondary: '#f9f3e8',
      dark: '#7c6a56',
      accent: '#6c5ce7'
    },
    {
      id: 'forest',
      label: 'Forest Pine',
      swatchBg: 'radial-gradient(circle at 32% 28%, #a3d9a5 0%, #4d915c 48%, #254f30 100%)',
      primary: '#4f8c5c',
      secondary: '#8bc393',
      dark: '#244b2f',
      accent: '#ffeaa7'
    },
    {
      id: 'blossom',
      label: 'Sakura Wood',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffdce8 0%, #e48fa8 50%, #8f3f58 100%)',
      primary: '#cf7c96',
      secondary: '#f8cedc',
      dark: '#6f2f45',
      accent: '#fff5f8'
    },
    {
      id: 'slate',
      label: 'Midnight Slate',
      swatchBg: 'radial-gradient(circle at 32% 28%, #9aaec9 0%, #4e6385 50%, #243047 100%)',
      primary: '#4b5f80',
      secondary: '#8ca1c2',
      dark: '#222d42',
      accent: '#ffe082'
    }
  ],
  steppingPath: [
    {
      id: 'flagstone',
      label: 'Flagstone',
      swatchBg: 'radial-gradient(circle at 32% 28%, #e4e9ee 0%, #aeb8c2 50%, #636e7b 100%)',
      primary: '#b4bec8',
      secondary: '#dce3ea',
      dark: '#626d78',
      accent: '#85929e'
    },
    {
      id: 'sandstone',
      label: 'Sandstone',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff0d4 0%, #dfba86 50%, #9b7444 100%)',
      primary: '#ddb985',
      secondary: '#f6e1be',
      dark: '#8d683b',
      accent: '#c29860'
    },
    {
      id: 'slate',
      label: 'Blue Slate',
      swatchBg: 'radial-gradient(circle at 32% 28%, #c6d7ea 0%, #7088a6 50%, #37485e 100%)',
      primary: '#7189a6',
      secondary: '#a2b7cf',
      dark: '#394a61',
      accent: '#546b87'
    },
    {
      id: 'rose',
      label: 'Rose Quartz',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffe3ec 0%, #df9db2 50%, #8f5669 100%)',
      primary: '#d89ab0',
      secondary: '#f5cddc',
      dark: '#824d61',
      accent: '#ba7a91'
    },
    {
      id: 'cedar',
      label: 'Cedar Planks',
      swatchBg: 'radial-gradient(circle at 32% 28%, #f0be88 0%, #bd7b42 50%, #6f3f19 100%)',
      primary: '#bc7a40',
      secondary: '#dfa166',
      dark: '#693b17',
      accent: '#9c5f2b'
    }
  ],
  fence: [
    {
      id: 'white',
      label: 'White Picket',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #eceef4 55%, #adb5c7 100%)',
      primary: '#f4f6fa',
      secondary: '#ffffff',
      dark: '#8d96aa',
      accent: '#dce2ee'
    },
    {
      id: 'cedar',
      label: 'Warm Cedar',
      swatchBg: 'radial-gradient(circle at 32% 28%, #f2c288 0%, #c17c3d 50%, #6b3c15 100%)',
      primary: '#c37d3e',
      secondary: '#e5a86b',
      dark: '#6b3b15',
      accent: '#9b5c26'
    },
    {
      id: 'sage',
      label: 'Sage Timber',
      swatchBg: 'radial-gradient(circle at 32% 28%, #d2ebd3 0%, #7ea982 50%, #406645 100%)',
      primary: '#82ac86',
      secondary: '#b3d4b6',
      dark: '#416546',
      accent: '#638c68'
    },
    {
      id: 'iron',
      label: 'Wrought Iron',
      swatchBg: 'radial-gradient(circle at 32% 28%, #8f9bb0 0%, #485266 50%, #1d222e 100%)',
      primary: '#465063',
      secondary: '#76839b',
      dark: '#1c212c',
      accent: '#f5cd79'
    },
    {
      id: 'rose',
      label: 'Rose Cottage',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffe0ea 0%, #d98aa3 50%, #7f3d53 100%)',
      primary: '#d88ca4',
      secondary: '#f6c7d7',
      dark: '#7c3c52',
      accent: '#b86a84'
    }
  ],
  flowers: [
    {
      id: 'meadow',
      label: 'Meadow Mix',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff2a6 0%, #ff79b0 48%, #74b9ff 100%)',
      primary: '#ff79b0',
      secondary: '#74b9ff',
      dark: '#a29bfe',
      accent: '#ffeaa7',
      glow: '#ff9f43'
    },
    {
      id: 'sunset',
      label: 'Sunset Poppies',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff0a8 0%, #ff7657 50%, #d63031 100%)',
      primary: '#ff6348',
      secondary: '#ffa502',
      dark: '#ff4757',
      accent: '#ffeaa7',
      glow: '#ff9f43'
    },
    {
      id: 'lavender',
      label: 'Lavender Mist',
      swatchBg: 'radial-gradient(circle at 32% 28%, #f2e8ff 0%, #b388ff 50%, #6c5ce7 100%)',
      primary: '#a29bfe',
      secondary: '#d6a2e8',
      dark: '#6c5ce7',
      accent: '#fff5c0',
      glow: '#e0c3fc'
    },
    {
      id: 'bluebell',
      label: 'Bluebell Glade',
      swatchBg: 'radial-gradient(circle at 32% 28%, #dff6ff 0%, #54a0ff 50%, #2e86de 100%)',
      primary: '#54a0ff',
      secondary: '#48dbfb',
      dark: '#2e86de',
      accent: '#ffffff',
      glow: '#c8ecff'
    },
    {
      id: 'blossom',
      label: 'Cherry Petals',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff0f5 0%, #ff9ec4 50%, #e84393 100%)',
      primary: '#ff9ec4',
      secondary: '#ffd6e6',
      dark: '#fd79a8',
      accent: '#fff9c4',
      glow: '#ffffff'
    }
  ],
  mushrooms: [
    {
      id: 'lavender',
      label: 'Lavender',
      swatchBg: 'radial-gradient(circle at 32% 28%, #e4e1ff 0%, #a29bfe 45%, #6c5ce7 100%)',
      primary: '#a29bfe',
      secondary: '#e4e1ff',
      dark: '#6c5ce7',
      accent: '#d9d4ff',
      glow: '#d9d4ff'
    },
    {
      id: 'rose',
      label: 'Rose',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffd6e6 0%, #fd79a8 45%, #d6306e 100%)',
      primary: '#fd79a8',
      secondary: '#ffd6e6',
      dark: '#d6306e',
      accent: '#ffc4dc',
      glow: '#ffc4dc'
    },
    {
      id: 'mint',
      label: 'Mint',
      swatchBg: 'radial-gradient(circle at 32% 28%, #d6fff3 0%, #55efc4 45%, #00a383 100%)',
      primary: '#55efc4',
      secondary: '#d6fff3',
      dark: '#00a383',
      accent: '#b8ffea',
      glow: '#b8ffea'
    },
    {
      id: 'gold',
      label: 'Gold',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fffbe0 0%, #ffeaa7 45%, #e1a12b 100%)',
      primary: '#ffeaa7',
      secondary: '#fffbe0',
      dark: '#e1a12b',
      accent: '#fff4c7',
      glow: '#fff4c7'
    },
    {
      id: 'crimson',
      label: 'Crimson',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffd4d4 0%, #ff6b6b 45%, #c0392b 100%)',
      primary: '#ff6b6b',
      secondary: '#ffd4d4',
      dark: '#c0392b',
      accent: '#ffb8b8',
      glow: '#ffb8b8'
    }
  ],
  hydrant: [
    {
      id: 'classic',
      label: 'Classic Red',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ff9999 0%, #e74c3c 50%, #922b21 100%)',
      primary: '#e74c3c',
      secondary: '#ff7675',
      dark: '#922b21',
      accent: '#ecf0f1'
    },
    {
      id: 'yellow',
      label: 'Sunny Yellow',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff7b2 0%, #f9ca24 50%, #b88400 100%)',
      primary: '#f6c21e',
      secondary: '#ffeaa7',
      dark: '#a97400',
      accent: '#fffbe6'
    },
    {
      id: 'blue',
      label: 'Cobalt Blue',
      swatchBg: 'radial-gradient(circle at 32% 28%, #a6dcff 0%, #2e86de 50%, #1b4f72 100%)',
      primary: '#2e86de',
      secondary: '#74b9ff',
      dark: '#1b4f72',
      accent: '#e8f4fd'
    },
    {
      id: 'teal',
      label: 'Mint Teal',
      swatchBg: 'radial-gradient(circle at 32% 28%, #b8fff0 0%, #00b894 50%, #006652 100%)',
      primary: '#00b894',
      secondary: '#55efc4',
      dark: '#006954',
      accent: '#e6fff9'
    },
    {
      id: 'pink',
      label: 'Coral Rose',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffd6e6 0%, #fd79a8 50%, #a82d5e 100%)',
      primary: '#e85d92',
      secondary: '#ffa8ca',
      dark: '#8f254f',
      accent: '#fff0f5'
    }
  ],
  tree: [
    {
      id: 'oak',
      label: 'Summer Oak',
      swatchBg: 'radial-gradient(circle at 32% 28%, #9df08c 0%, #2ecc71 50%, #196f3d 100%)',
      primary: '#2ecc71',
      secondary: '#7bed9f',
      dark: '#1e8449',
      accent: '#58d68d'
    },
    {
      id: 'sakura',
      label: 'Cherry Blossom',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff0f6 0%, #ff9ec4 50%, #c44569 100%)',
      primary: '#ff9ec4',
      secondary: '#ffd9e8',
      dark: '#c44569',
      accent: '#ffb8d4'
    },
    {
      id: 'autumn',
      label: 'Autumn Maple',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffd480 0%, #e67e22 50%, #a93226 100%)',
      primary: '#e67e22',
      secondary: '#f8c471',
      dark: '#a04000',
      accent: '#e74c3c'
    },
    {
      id: 'birch',
      label: 'Golden Birch',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff9b8 0%, #f1c40f 50%, #9a7d0a 100%)',
      primary: '#f1c40f',
      secondary: '#fff2a6',
      dark: '#9a7d0a',
      accent: '#f7dc6f'
    },
    {
      id: 'emerald',
      label: 'Jade Willow',
      swatchBg: 'radial-gradient(circle at 32% 28%, #b3ffec 0%, #1abc9c 50%, #0e6251 100%)',
      primary: '#1abc9c',
      secondary: '#76e8d0',
      dark: '#117a65',
      accent: '#48c9b0'
    }
  ],
  pineTree: [
    {
      id: 'spruce',
      label: 'Classic Spruce',
      swatchBg: 'radial-gradient(circle at 32% 28%, #7ed6a3 0%, #27ae60 50%, #145a32 100%)',
      primary: '#218c54',
      secondary: '#4ec982',
      dark: '#145a32',
      accent: '#2ecc71'
    },
    {
      id: 'blue',
      label: 'Blue Spruce',
      swatchBg: 'radial-gradient(circle at 32% 28%, #b3e5fc 0%, #4b8ea8 50%, #1e4b5c 100%)',
      primary: '#3f849e',
      secondary: '#7ec4db',
      dark: '#1d495a',
      accent: '#5ba5be'
    },
    {
      id: 'frosted',
      label: 'Frosted Pine',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #9ad9d6 50%, #3a757c 100%)',
      primary: '#6bb0b2',
      secondary: '#d8f4f6',
      dark: '#2f656b',
      accent: '#9bd8db'
    },
    {
      id: 'golden',
      label: 'Golden Cedar',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff5a8 0%, #b5c43a 50%, #5b6914 100%)',
      primary: '#97ab2c',
      secondary: '#d9e368',
      dark: '#526012',
      accent: '#bccb49'
    },
    {
      id: 'redwood',
      label: 'Deep Redwood',
      swatchBg: 'radial-gradient(circle at 32% 28%, #90d1a8 0%, #1e704c 50%, #0e3826 100%)',
      primary: '#1d6b48',
      secondary: '#3ea374',
      dark: '#0e3a26',
      accent: '#2c8a60'
    }
  ],
  lamp: [
    {
      id: 'iron',
      label: 'Victorian Iron',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff0a8 0%, #485460 52%, #1e272e 100%)',
      primary: '#2f3640',
      secondary: '#57606f',
      dark: '#181c22',
      accent: '#ffeaa7',
      glow: '#ffd369'
    },
    {
      id: 'brass',
      label: 'Antique Brass',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff8c4 0%, #d4a02c 50%, #6b4c0c 100%)',
      primary: '#b8861e',
      secondary: '#e6bd57',
      dark: '#5e4109',
      accent: '#fff2b2',
      glow: '#ffe082'
    },
    {
      id: 'copper',
      label: 'Copper Patina',
      swatchBg: 'radial-gradient(circle at 32% 28%, #b8ffea 0%, #48a999 50%, #1e5952 100%)',
      primary: '#3d9184',
      secondary: '#76c9bc',
      dark: '#1b4f48',
      accent: '#fff2be',
      glow: '#a8ffea'
    },
    {
      id: 'ivory',
      label: 'Garden Ivory',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #ebe5d8 50%, #9b9282 100%)',
      primary: '#ded6c6',
      secondary: '#faf6ee',
      dark: '#7d7567',
      accent: '#ffeaa7',
      glow: '#fff3c4'
    },
    {
      id: 'rosegold',
      label: 'Rose Lantern',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffe3ec 0%, #d6859b 50%, #75394b 100%)',
      primary: '#c2748b',
      secondary: '#ebb0c2',
      dark: '#693244',
      accent: '#ffd6e6',
      glow: '#ffb8d0'
    }
  ],
  campfire: [
    {
      id: 'classic',
      label: 'Warm Ember',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff6a8 0%, #ff7f50 48%, #c0392b 100%)',
      primary: '#ff6b35',
      secondary: '#ffe066',
      dark: '#c0392b',
      accent: '#fff7c2',
      glow: '#ff9f43'
    },
    {
      id: 'mystic',
      label: 'Mystic Blue',
      swatchBg: 'radial-gradient(circle at 32% 28%, #e0f7ff 0%, #48dbfb 48%, #0984e3 100%)',
      primary: '#2e86de',
      secondary: '#74e8ff',
      dark: '#0c4f8a',
      accent: '#e0fbff',
      glow: '#54a0ff'
    },
    {
      id: 'emerald',
      label: 'Forest Flame',
      swatchBg: 'radial-gradient(circle at 32% 28%, #e0fff4 0%, #2ecc71 48%, #007a52 100%)',
      primary: '#1dd1a1',
      secondary: '#a3ffdf',
      dark: '#007a52',
      accent: '#e8fff7',
      glow: '#55efc4'
    },
    {
      id: 'violet',
      label: 'Arcane Violet',
      swatchBg: 'radial-gradient(circle at 32% 28%, #f4e8ff 0%, #a29bfe 48%, #5f27cd 100%)',
      primary: '#8c6eff',
      secondary: '#e0c3fc',
      dark: '#4a1fb8',
      accent: '#f7f0ff',
      glow: '#a29bfe'
    },
    {
      id: 'golden',
      label: 'Sunfire Gold',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #ffd93d 48%, #d68910 100%)',
      primary: '#f9ca24',
      secondary: '#fff8b8',
      dark: '#b9770e',
      accent: '#ffffff',
      glow: '#ffeaa7'
    }
  ],
  windmill: [
    {
      id: 'red',
      label: 'Storybook Red',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffa69e 0%, #d64545 50%, #7d1f1f 100%)',
      primary: '#d64545',
      secondary: '#f5e8d3',
      dark: '#7d1f1f',
      accent: '#c68642'
    },
    {
      id: 'blue',
      label: 'Dutch Blue',
      swatchBg: 'radial-gradient(circle at 32% 28%, #b3d9ff 0%, #3b78b8 50%, #1d4470 100%)',
      primary: '#3b78b8',
      secondary: '#f0f4fa',
      dark: '#1d4470',
      accent: '#d4a359'
    },
    {
      id: 'sage',
      label: 'Meadow Sage',
      swatchBg: 'radial-gradient(circle at 32% 28%, #cfead2 0%, #5d9b6b 50%, #2c5938 100%)',
      primary: '#5d9b6b',
      secondary: '#f7efe0',
      dark: '#2c5938',
      accent: '#c48345'
    },
    {
      id: 'gold',
      label: 'Sunflower Gold',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff5b8 0%, #e0a82e 50%, #8a5e0d 100%)',
      primary: '#dfa62c',
      secondary: '#fff7e6',
      dark: '#85590c',
      accent: '#8d5524'
    },
    {
      id: 'ivory',
      label: 'Rose Ivory',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff2f6 0%, #d88ca4 50%, #7c3c52 100%)',
      primary: '#cf7d98',
      secondary: '#fff5f8',
      dark: '#78384e',
      accent: '#a97b6d'
    }
  ],
  fountain: [
    {
      id: 'marble',
      label: 'White Marble',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #dce6f0 52%, #8fa2b5 100%)',
      primary: '#dfe6ee',
      secondary: '#f8fbff',
      dark: '#8c9fb2',
      accent: '#74d0ff',
      glow: '#bfefff'
    },
    {
      id: 'sandstone',
      label: 'Warm Sandstone',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fff1d6 0%, #dec092 52%, #8f7045 100%)',
      primary: '#d8ba8c',
      secondary: '#f5e4c6',
      dark: '#8a6c42',
      accent: '#54d2d2',
      glow: '#b8f7f7'
    },
    {
      id: 'verdigris',
      label: 'Verdigris Bronze',
      swatchBg: 'radial-gradient(circle at 32% 28%, #c4f7ec 0%, #58ab9d 52%, #245c54 100%)',
      primary: '#58a89a',
      secondary: '#96d9cc',
      dark: '#255c54',
      accent: '#74d4ff',
      glow: '#d0f4ff'
    },
    {
      id: 'rose',
      label: 'Rose Quartz',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffe8f0 0%, #e2a4b8 52%, #8f5669 100%)',
      primary: '#dba0b4',
      secondary: '#fae0e9',
      dark: '#8a5266',
      accent: '#8ee8ff',
      glow: '#d6f7ff'
    },
    {
      id: 'terracotta',
      label: 'Terracotta',
      swatchBg: 'radial-gradient(circle at 32% 28%, #f7b89c 0%, #d4704f 52%, #7c341f 100%)',
      primary: '#d4704f',
      secondary: '#f4ae92',
      dark: '#7c341f',
      accent: '#5cd2ff',
      glow: '#bfefff'
    }
  ],
  slide: [
    {
      id: 'classic',
      label: 'Sunny Blue',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffe875 0%, #f6c90e 48%, #2980b9 100%)',
      primary: '#f6c90e',
      secondary: '#ffe875',
      dark: '#b97e04',
      accent: '#2980b9',
      glow: '#1b4f72'
    },
    {
      id: 'berry',
      label: 'Berry Pop',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffd1e6 0%, #ff6b9d 48%, #6c5ce7 100%)',
      primary: '#ff6b9d',
      secondary: '#ffb8d1',
      dark: '#b33262',
      accent: '#6c5ce7',
      glow: '#3d2fa0'
    },
    {
      id: 'mint',
      label: 'Mint Splash',
      swatchBg: 'radial-gradient(circle at 32% 28%, #d4fff2 0%, #2ed573 48%, #008b74 100%)',
      primary: '#3be39b',
      secondary: '#a8ffda',
      dark: '#118a58',
      accent: '#0984e3',
      glow: '#065294'
    },
    {
      id: 'coral',
      label: 'Sunset Coral',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffd8b8 0%, #ff7f50 48%, #2d98da 100%)',
      primary: '#ff7f50',
      secondary: '#ffc299',
      dark: '#b8421a',
      accent: '#20bf6b',
      glow: '#127340'
    },
    {
      id: 'violet',
      label: 'Royal Star',
      swatchBg: 'radial-gradient(circle at 32% 28%, #e8dcff 0%, #9b7bff 48%, #f6b93b 100%)',
      primary: '#a285ff',
      secondary: '#dcd0ff',
      dark: '#5b3ec4',
      accent: '#f5b726',
      glow: '#9c6d07'
    }
  ],
  gazebo: [
    {
      id: 'cedar',
      label: 'Honey Cedar',
      swatchBg: 'radial-gradient(circle at 32% 28%, #f0be82 0%, #b5652c 50%, #5b2e0e 100%)',
      primary: '#b5652c',
      secondary: '#dda15e',
      dark: '#4e2b11',
      accent: '#588157',
      glow: '#ffeaa7'
    },
    {
      id: 'white',
      label: 'Ivory Pavilion',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #e5e8f0 50%, #6d7ea3 100%)',
      primary: '#e7ebf2',
      secondary: '#ffffff',
      dark: '#6c778f',
      accent: '#547aa5',
      glow: '#ffeaa7'
    },
    {
      id: 'sage',
      label: 'Forest Sage',
      swatchBg: 'radial-gradient(circle at 32% 28%, #c7e8ca 0%, #6b9e73 50%, #2f5938 100%)',
      primary: '#6f9e76',
      secondary: '#a7cfa9',
      dark: '#315438',
      accent: '#c96741',
      glow: '#ffe0a3'
    },
    {
      id: 'rose',
      label: 'Rose Arbor',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffe3ec 0%, #d4839c 50%, #6d3145 100%)',
      primary: '#cf8098',
      secondary: '#f5c7d6',
      dark: '#6b3246',
      accent: '#5c697d',
      glow: '#ffd6e6'
    },
    {
      id: 'midnight',
      label: 'Midnight Gold',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffeaa7 0%, #445a8b 50%, #1c2640 100%)',
      primary: '#425684',
      secondary: '#768ec2',
      dark: '#1c2640',
      accent: '#e5ab2c',
      glow: '#ffe07d'
    }
  ],
  goldenHydrant: [
    {
      id: 'gold',
      label: '24k Gold',
      swatchBg: 'radial-gradient(circle at 32% 28%, #fffbe0 0%, #f5c93b 50%, #9c6b08 100%)',
      primary: '#f5c732',
      secondary: '#fff3a8',
      dark: '#9a6a08',
      accent: '#fffbe6'
    },
    {
      id: 'rosegold',
      label: 'Rose Gold',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffecee 0%, #e5989b 50%, #8f474e 100%)',
      primary: '#e08f94',
      secondary: '#ffd4d8',
      dark: '#8a434a',
      accent: '#fff2f4'
    },
    {
      id: 'platinum',
      label: 'Platinum',
      swatchBg: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #cfd8e6 50%, #6c7a91 100%)',
      primary: '#c8d2e0',
      secondary: '#f5f8fc',
      dark: '#67758c',
      accent: '#ffffff'
    },
    {
      id: 'emerald',
      label: 'Emerald Gold',
      swatchBg: 'radial-gradient(circle at 32% 28%, #c9ffe8 0%, #2ed58c 50%, #0e6b46 100%)',
      primary: '#26c485',
      secondary: '#9ef5d0',
      dark: '#0f6946',
      accent: '#ffeaa7'
    },
    {
      id: 'sapphire',
      label: 'Royal Sapphire',
      swatchBg: 'radial-gradient(circle at 32% 28%, #d4ecff 0%, #4b8bf5 50%, #1d3f8a 100%)',
      primary: '#4285f4',
      secondary: '#a8cdff',
      dark: '#1b3e87',
      accent: '#ffeaa7'
    }
  ],
  doghouseManor: (['classic', 'ivory', 'sage', 'rose', 'midnight'] as ManorColorId[]).map(id => {
    const p = MANOR_COLOR_PALETTES[id];
    return {
      id,
      label: p.name,
      swatchBg: `linear-gradient(135deg, ${p.mainRoof[0]} 0%, ${p.mainRoof[1]} 48%, ${p.wingFront[0]} 52%, ${p.wingFront[2]} 100%)`,
      primary: p.wingFront[0],
      secondary: p.trimFill,
      dark: p.wallStroke,
      accent: p.mainRoof[0],
      glow: p.sparkleColor
    };
  })
};

export function getDecorColorVariants(type: DecorType): readonly DecorColorVariant[] {
  return DECOR_COLOR_PALETTES[type] || [];
}

export function getDefaultDecorColorId(type: DecorType): string {
  const list = DECOR_COLOR_PALETTES[type];
  return list && list.length > 0 ? list[0].id : 'classic';
}

export function resolveDecorColorVariant(type: DecorType, colorId?: string | null): DecorColorVariant {
  const list = DECOR_COLOR_PALETTES[type];
  if (!list || list.length === 0) {
    return {
      id: 'classic',
      label: 'Classic',
      swatchBg: '#ffeaa7',
      primary: '#ffeaa7',
      secondary: '#ffffff',
      dark: '#7c5c10',
      accent: '#ffeaa7'
    };
  }
  if (colorId) {
    const matched = list.find(v => v.id === colorId);
    if (matched) return matched;
  }
  return list[0];
}

export function isValidDecorColor(type: DecorType, colorId: unknown): colorId is string {
  if (typeof colorId !== 'string') return false;
  const list = DECOR_COLOR_PALETTES[type];
  return Boolean(list && list.some(v => v.id === colorId));
}

export const FENCE_OUTER_EDGE_OFFSET = 0.42;

/**
 * Returns the local tile offset (u, v) in [-0.5, 0.5] for a fence post anchor.
 * Non-diagonal fences on the outer perimeter tiles hug the island's outer edge
 * cleanly, while interior and 45°-diagonal fences stay centered on the tile.
 */
export function getFenceAnchorOffset(
  gx: number,
  gy: number,
  gridSize: number,
  rotation?: DecorRotation
): { u: number; v: number } {
  const rot = normalizeDecorRotation(rotation);
  if (rot % 2 === 1) {
    return { u: 0, v: 0 };
  }
  const u = gx === 0 ? -FENCE_OUTER_EDGE_OFFSET : gx === gridSize - 1 ? FENCE_OUTER_EDGE_OFFSET : 0;
  const v = gy === 0 ? -FENCE_OUTER_EDGE_OFFSET : gy === gridSize - 1 ? FENCE_OUTER_EDGE_OFFSET : 0;
  return { u, v };
}

