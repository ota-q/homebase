/** Floor finishes a room can have, and the colours offered for each. */
export type FloorType = 'concrete' | 'wood' | 'deck' | 'carpet' | 'tile' | 'vinyl';

export interface FloorFinish {
  type: FloorType;
  color: string;
  /** tile edge, or plank width, m */
  size?: number;
  /** Which way planks and tile joints run, degrees from the plan's main walls (0 = along them). */
  angle?: number;
  /** Tile shape. */
  pattern?: TilePattern;
  /** Long tiles: length over width (4 by default). */
  ratio?: number;
  /** Long tiles: offset by half a tile like bricks (the default), or straight in a grid. */
  layout?: 'brick' | 'grid';
}

export type TilePattern = 'square' | 'long' | 'hex' | 'circle';

export const TILE_PATTERNS: Record<TilePattern, string> = { square: 'Square', long: 'Long', hex: 'Hexagon', circle: 'Penny round' };

/** Tile sizes offered per pattern (m): square edge, long tile length (4 : 1), hexagon width, penny diameter. */
/** Common long-tile sizes, length × width (m). */
export const LONG_SIZES: [number, number][] = [[0.3, 0.075], [0.6, 0.15], [0.6, 0.3], [0.9, 0.15], [1.2, 0.2], [1.2, 0.3]];

/** A long tile's width, m. */
export const longWidth = (f: Pick<FloorFinish, 'size' | 'ratio'>) => (f.size ?? PATTERN_SIZES.long[1]) / Math.max(1, f.ratio ?? 4);

export const PATTERN_SIZES: Record<TilePattern, number[]> = { square: [0.3, 0.6, 0.9], long: [0.3, 0.6, 1.2], hex: [0.1, 0.2, 0.3], circle: [0.02, 0.03, 0.05] };

export const FLOOR_TYPES: Record<FloorType, { label: string; size: number; sizes?: number[]; roughness: number; colors: [string, string][] }> = {
  wood: { label: 'Wood', size: 0.19, sizes: [0.12, 0.19, 0.24], roughness: 0.55, colors: [['Oak', '#b48a5c'], ['Ash', '#d3b893'], ['Walnut', '#6b4a32'], ['Grey wash', '#9d958b'], ['Ebony', '#3b2e27']] },
  // interlocking deck tiles: each a mosaic parquet of four squares of slats, each square turned a quarter from its
  // neighbours (basketweave); the size is the whole tile, as sold
  deck: { label: 'Deck tiles', size: 0.3, sizes: [0.3, 0.4, 0.5], roughness: 0.6, colors: [['Acacia', '#b08658'], ['Teak', '#b38a5a'], ['Weathered', '#9b8f80'], ['Dark', '#5d4330']] },
  vinyl: { label: 'Vinyl', size: 0.18, sizes: [0.15, 0.18, 0.23], roughness: 0.45, colors: [['Light oak', '#c9ad88'], ['Smoked', '#8b7b6a'], ['Stone grey', '#9a9a96'], ['Sand', '#ddd3c2']] },
  tile: { label: 'Tile', size: 0.6, sizes: [0.3, 0.6, 0.9], roughness: 0.25, colors: [['White', '#ecebe7'], ['Light grey', '#c3c2bd'], ['Charcoal', '#3a3b3e'], ['Terracotta', '#b8674a'], ['Travertine', '#d9cbb4']] },
  concrete: { label: 'Concrete', size: 2, roughness: 0.85, colors: [['Polished', '#b0afaa'], ['Dark', '#6f706f'], ['Warm', '#c9c1b4']] },
  carpet: { label: 'Carpet', size: 1, roughness: 1, colors: [['Oatmeal', '#c4baa8'], ['Grey', '#878b91'], ['Navy', '#39445a'], ['Charcoal', '#45474c'], ['Sage', '#8e9a84']] },
};

export const DEFAULT_FLOOR: FloorFinish = { type: 'wood', color: '#b48a5c', size: 0.19 };
