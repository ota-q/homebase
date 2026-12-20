import { matches } from './catalogSearch';
import type { FurnitureType, Shape } from './furniture';
import { guessShape } from './productImport';
import { ikeaLight, PIECE_LIGHTS } from './pieceLight';

/**
 * The IKEA catalogue: a public dataset on Hugging Face of IKEA's own product models (GLB, metres, Y up), photos and
 * details. Nothing of it ships with the app: the list is fetched when the IKEA catalogue is opened, and a model only
 * when its piece is placed. Both are kept in the browser's cache so placed pieces still show offline.
 */
export const IKEA_DATASET = 'T-K-233/ikea-furniture';
/** Pinned to one commit of the dataset, so a model and its row always match. */
export const IKEA_REVISION = 'a6dea1bba516ec9ce963a56fbe21f8a5741da17d';
export const IKEA_BASE = `https://huggingface.co/datasets/${IKEA_DATASET}/resolve/${IKEA_REVISION}/`;

export interface IkeaItem {
  /** IKEA's eight-digit article number. */
  id: string;
  /** The product's name (BILLY) and what it is (Bookcase). */
  name: string;
  type: string;
  /** Category ids, broadest first. */
  cats: string[];
  /** Colour or material ("white stained oak veneer"). */
  variant: string;
  /** Path of its photo in the dataset (no leading slash), if it has one. */
  image?: string;
  /** The model's size on disk, bytes, and a hash of its bytes (the same model sold in several countries shares one). */
  bytes: number;
  hash: string;
  /** IKEA's own measurements, metres (not every product gives all three). */
  dims: { width?: number; height?: number; depth?: number; length?: number; diameter?: number };
  colors: string[];
  productUrl?: string;
}

export interface IkeaCategory { path: string[]; name: string; count: number }
export interface IkeaManifest { total: number; chunks: string[]; columns: string[]; categories: IkeaCategory[] }

export const ikeaUrl = (path: string) => IKEA_BASE + path.replace(/^\/+/, '');
/** Where an article's model is in the dataset. */
export const modelPath = (id: string) => `raw/${id.slice(0, 2)}/${id}/model.glb`;

/** One row of a catalogue chunk (an array in the manifest's column order) as an item. */
export function rowToItem(columns: string[], row: unknown[]): IkeaItem {
  const v = (k: string) => row[columns.indexOf(k)];
  const str = (k: string) => (typeof v(k) === 'string' ? (v(k) as string) : '');
  const image = str('image').replace(/^\/+/, '');
  const dims = (v('dimensions') && typeof v('dimensions') === 'object' ? v('dimensions') : {}) as IkeaItem['dims'];
  return {
    id: str('id'), name: str('name'), type: str('type'),
    cats: Array.isArray(v('path')) ? (v('path') as string[]) : [],
    variant: str('variant'), ...(image ? { image } : {}),
    bytes: Number(v('bytes')) || 0, hash: str('hash') || str('id'), dims,
    colors: Array.isArray(v('colors')) ? (v('colors') as string[]) : [],
    ...(str('productUrl') ? { productUrl: str('productUrl') } : {}),
  };
}

/** The top-level categories (Storage & organization, Beds & mattresses…), A–Z. */
export const topCategories = (cats: IkeaCategory[]) => cats.filter((c) => c.path.length === 1).sort((a, b) => a.name.localeCompare(b.name));

/**
 * Items whose name, kind or colour match every word of the query, in the chosen top-level category, each model
 * once (the same model is listed for every country it's sold in). Pieces whose name or kind match come first.
 */
export function searchIkea(items: IkeaItem[], query: string, category = '', limit = 60): { list: IkeaItem[]; more: boolean } {
  const q = query.trim();
  if (!q && !category) return { list: [], more: false };
  const seen = new Set<string>(), first: IkeaItem[] = [], then: IkeaItem[] = [];
  for (const it of items) {
    if (category && it.cats[0] !== category) continue;
    if (seen.has(it.hash)) continue;
    const title = `${it.name} ${it.type}`;
    const hit = !q || matches(title, q) ? first : matches(`${title} ${it.variant}`, q) ? then : undefined;
    if (!hit) continue;
    seen.add(it.hash);
    hit.push(it);
    if (first.length > limit) break;
  }
  const all = [...first, ...then];
  return { list: all.slice(0, limit), more: all.length > limit };
}

const IKEA_WORDS: [Shape, RegExp][] = [
  ['wallshelf', /\bwall shel(f|ves)\b|\bwall-mounted shelf/i],
  ['wallcab', /\bwall cabinet|wall-mounted cabinet|wall cupboard/i],
];

/** What kind of piece an IKEA product is, so it hangs on a wall or stands on the floor as it should. */
export function ikeaShape(it: Pick<IkeaItem, 'type'> & { cats?: string[] }): Shape {
  const light = ikeaLight(it);
  if (light && light !== 'builtin') return 'lamp';
  for (const [s, re] of IKEA_WORDS) if (re.test(it.type)) return s;
  return guessShape(it.type);
}

/** Its name as it reads in the catalogue: "BILLY bookcase, white". */
export function ikeaName(it: Pick<IkeaItem, 'name' | 'type' | 'variant'>): string {
  const kind = it.type ? ' ' + it.type[0].toLowerCase() + it.type.slice(1) : '';
  return `${it.name}${kind}${it.variant ? ', ' + it.variant : ''}`;
}

/** IKEA's own size, as width × height × depth in metres, where it gives one (a round thing's diameter twice). */
export function ikeaSize(it: Pick<IkeaItem, 'dims'>): [number, number, number] | undefined {
  const d = it.dims, w = d.width ?? d.length ?? d.diameter, dp = d.depth ?? d.diameter ?? d.width;
  return w && d.height && dp ? [w, d.height, dp] : undefined;
}

/** A catalogue entry for the product, its size the model's own (measured once it has loaded). */
export function ikeaType(it: IkeaItem, size: [number, number, number]): FurnitureType {
  const shape = ikeaShape(it), light = ikeaLight(it), hang = light && PIECE_LIGHTS[light].hang;
  const r = (v: number) => Math.max(0.01, Math.round(v * 1000) / 1000);
  return {
    id: `ikea:${it.id}`, name: ikeaName(it), shape, size: [r(size[0]), r(size[1]), r(size[2])], color: '#d9d4cc',
    ikea: it.id, ...(it.productUrl ? { url: it.productUrl } : {}), ...(it.image ? { image: ikeaUrl(it.image) } : {}),
    ...(shape === 'wallshelf' || shape === 'wallcab' ? { lift: 1.2 } : {}),
    // lamps light up; one for a wall goes on the wall (a light strip under a wall cabinet); a ceiling one is hung when placed
    ...(light ? { light } : {}), ...(hang === 'wall' ? { lift: light === 'strip' ? 1.4 : 1.7 } : {}),
  };
}
