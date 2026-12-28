import type { BetaContentBlockParam, BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages';
import type { Shape } from './furniture';
import { SHAPES } from './furniture';

/** What we learn about a product: enough to stand it in the room. Sizes in metres, [width, height, depth]. */
export interface ProductInfo {
  name: string;
  shape: Shape;
  size: [number, number, number];
  color: string;
  colorName?: string;
  image?: string;
  url?: string;
  notes?: string;
}

const KEY = 'rp-anthropic-key';
export const getApiKey = () => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } };
export const setApiKey = (k: string) => { try { if (k) localStorage.setItem(KEY, k.trim()); else localStorage.removeItem(KEY); } catch { /* private mode */ } };

const SHAPE_LIST = Object.keys(SHAPES) as Shape[];

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    found: { type: 'boolean', description: 'True when the dimensions were read from the product page or a reliable listing of the same product.' },
    name: { type: 'string', description: 'Short product name, e.g. "Harmony sofa, 3-seat".' },
    shape: { type: 'string', enum: SHAPE_LIST },
    width_m: { type: 'number', description: 'Overall width (side to side, facing it) in metres.' },
    height_m: { type: 'number', description: 'Overall height in metres.' },
    depth_m: { type: 'number', description: 'Overall depth (front to back) in metres.' },
    color_hex: { type: 'string', description: 'Main visible colour as #rrggbb.' },
    color_name: { type: 'string' },
    image_url: { type: ['string', 'null'], description: 'Main product image URL, or null.' },
    notes: { type: 'string', description: 'One short sentence: which variant or size was used, or what was guessed.' },
  },
  required: ['found', 'name', 'shape', 'width_m', 'height_m', 'depth_m', 'color_hex', 'color_name', 'image_url', 'notes'],
} as const;

function prompt(url: string, variant: string) {
  return `Look up this furniture product and give its overall dimensions so it can be placed in a 3D room plan.

Product page: ${url}
${variant ? `The variant I'm buying: ${variant}\n` : ''}
Fetch the page. If it doesn't show the dimensions (some shops load them separately or block fetching), search for the same product's specifications. Use the overall outside dimensions, converted to metres. Width is side to side as you face it, depth is front to back. For a sectional, width is the long side and depth includes the chaise. If several sizes are offered and none is named, use the default or first one and say so in notes.

Choose the shape that best matches from: ${SHAPE_LIST.map((s) => `${s} (${SHAPES[s]})`).join('; ')}.

If you can't find real dimensions, give typical ones for that kind of product, set found to false and say so in notes.`;
}

export class ImportError extends Error {
  constructor(message: string, public kind: 'key' | 'limit' | 'network' | 'refused' | 'unreadable' = 'unreadable') { super(message); }
}

/** Reads a product page with Claude (web fetch + web search) using the person's own API key. */
export async function importProduct(url: string, apiKey: string, variant = '', signal?: AbortSignal): Promise<ProductInfo & { found: boolean }> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  // the key stays in this browser and goes only to api.anthropic.com
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });
  const messages: BetaMessageParam[] = [{ role: 'user', content: prompt(url, variant) }];
  try {
    for (let round = 0; round < 5; round++) {
      const res = await client.beta.messages.create(
        {
          model: 'claude-opus-5-5',
          max_tokens: 16000,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          tools: [
            { type: 'web_fetch_20260318', name: 'web_fetch', max_uses: 4 },
            { type: 'web_search_20260318', name: 'web_search', max_uses: 3 },
          ],
          output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA as unknown as Record<string, unknown> } },
          messages,
        },
        { signal },
      );
      if (res.stop_reason === 'pause_turn') {
        messages.push({ role: 'assistant', content: res.content as BetaContentBlockParam[] });
        continue;
      }
      if (res.stop_reason === 'refusal') throw new ImportError('Claude declined to read this page. Try the paste option below.', 'refused');
      const text = res.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('').trim();
      return { ...checkProduct(JSON.parse(text)), url };
    }
    throw new ImportError('The page took too long to read. Try again, or paste the dimensions below.');
  } catch (e) {
    if (e instanceof ImportError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new ImportError('That API key was not accepted. Check it in the Claude Console.', 'key');
    if (e instanceof Anthropic.PermissionDeniedError) throw new ImportError('That API key may not use this model or web tools.', 'key');
    if (e instanceof Anthropic.RateLimitError) throw new ImportError('Rate limited. Wait a minute and try again.', 'limit');
    if (e instanceof Anthropic.APIConnectionError) throw new ImportError('Could not reach the Claude API. Check your connection.', 'network');
    if (e instanceof Anthropic.APIError) throw new ImportError(`The Claude API said: ${e.message}`);
    if (e instanceof SyntaxError) throw new ImportError('The answer could not be read. Try again.');
    throw e;
  }
}

const clampM = (v: unknown, lo: number, hi: number, dflt: number) => {
  const n = typeof v === 'number' && isFinite(v) ? v : dflt;
  return Math.round(Math.min(hi, Math.max(lo, n)) * 100) / 100;
};

/** Checks what came back and keeps it within believable bounds. */
export function checkProduct(raw: Record<string, unknown>): ProductInfo & { found: boolean } {
  const shape = SHAPE_LIST.includes(raw.shape as Shape) ? (raw.shape as Shape) : 'box';
  let [w, h, d] = [raw.width_m, raw.height_m, raw.depth_m].map(Number);
  // a page that gave centimetres or inches the model forgot to convert
  const big = Math.max(w || 0, h || 0, d || 0);
  if (big > 20) { const f = big > 400 ? 0.001 : 0.01; w *= f; h *= f; d *= f; }
  const minH = shape === 'rug' ? 0.005 : 0.05;
  const color = typeof raw.color_hex === 'string' && /^#[0-9a-f]{6}$/i.test(raw.color_hex) ? raw.color_hex.toLowerCase() : '#9a8f84';
  const image = typeof raw.image_url === 'string' && /^https:\/\//.test(raw.image_url) ? raw.image_url : undefined;
  return {
    found: raw.found === true,
    name: (typeof raw.name === 'string' && raw.name.trim().slice(0, 60)) || 'Product',
    shape,
    size: [clampM(w, 0.05, 6, 0.8), clampM(h, minH, 3.2, 0.8), clampM(d, 0.05, 6, 0.6)],
    color,
    colorName: typeof raw.color_name === 'string' ? raw.color_name : undefined,
    image,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
  };
}

/* ---------- without a key: read dimensions out of pasted text ---------- */

const UNIT: Record<string, number> = { mm: 0.001, cm: 0.01, m: 1, in: 0.0254, '"': 0.0254, '″': 0.0254, inch: 0.0254, inches: 0.0254, ft: 0.3048, "'": 0.3048 };
const unitOf = (u?: string) => (u ? UNIT[u.toLowerCase()] : undefined);
const NUM = String.raw`(\d+(?:[.,]\d+)?(?:\s+\d\/\d)?)`;
const U = String.raw`\s*(mm|cm|m|inches|inch|in|ft|"|″)?`;
const num = (s: string) => {
  const [a, frac] = s.replace(',', '.').split(/\s+/);
  let v = parseFloat(a);
  if (frac) { const [p, q] = frac.split('/').map(Number); v += p / q; }
  return v;
};

/** Guesses the unit when none was written, from how big the numbers are. */
function guessUnit(vals: number[]): number {
  const m = Math.max(...vals);
  if (m <= 4) return 1;      // metres
  if (m <= 130) return 0.0254; // inches (a 130" sectional is plausible, a 130 cm one too, but inches is the common case on shop pages)
  if (m <= 600) return 0.01;
  return 0.001;
}

/**
 * Reads width, height and depth out of text copied from a product page: "84" W x 38" D x 33" H",
 * "Width: 213 cm  Depth: 95 cm  Height: 85 cm", "200 x 90 x 75 cm" (taken as W x D x H) and the like.
 */
export function parseDimensions(text: string): { size: [number, number, number]; read: string } | undefined {
  const t = text.replace(/[×✕]/g, 'x').replace(/ /g, ' ');
  // 1. labelled: "Width: 84 in" or "84" W"
  const labels: Record<'w' | 'h' | 'd', RegExp[]> = {
    // "84" W" first; then "Width: 84 in" (a lone letter in front only with a colon or equals sign)
    w: [new RegExp(String.raw`${NUM}${U}[ \t]*(?:w|wide|width)\b`, 'i'), new RegExp(String.raw`\b(?:(?:overall\s+)?width|w\s*[:=])[^\d\n]{0,12}${NUM}${U}`, 'i')],
    h: [new RegExp(String.raw`${NUM}${U}[ \t]*(?:h|high|height|tall)\b`, 'i'), new RegExp(String.raw`\b(?:(?:overall\s+)?height|h\s*[:=])[^\d\n]{0,12}${NUM}${U}`, 'i')],
    d: [new RegExp(String.raw`${NUM}${U}[ \t]*(?:d|deep|depth|l|long|length)\b`, 'i'), new RegExp(String.raw`\b(?:(?:overall\s+)?(?:depth|length)|[dl]\s*[:=])[^\d\n]{0,12}${NUM}${U}`, 'i')],
  };
  const got: Partial<Record<'w' | 'h' | 'd', [number, number | undefined]>> = {};
  for (const k of ['w', 'h', 'd'] as const) {
    for (const re of labels[k]) {
      const m = re.exec(t);
      if (m) { got[k] = [num(m[1]), unitOf(m[2])]; break; }
    }
  }
  const textUnit = (() => {
    const m = /\b(cm|mm|inches|inch|in)\b|["″]/i.exec(t);
    return m ? unitOf(m[1] ?? '"') : undefined;
  })();
  if (got.w && got.h && got.d) {
    const vals = [got.w, got.h, got.d];
    const fallback = textUnit ?? guessUnit(vals.map((v) => v[0]));
    const size = vals.map(([v, u]) => v * (u ?? fallback)) as [number, number, number];
    return { size: size.map((v) => Math.round(v * 100) / 100) as [number, number, number], read: 'labelled' };
  }
  // 2. "A x B x C unit", with optional letters after each number
  const tri = new RegExp(`${NUM}${U}\\s*([whdl])?\\s*x\\s*${NUM}${U}\\s*([whdl])?\\s*x\\s*${NUM}${U}\\s*([whdl])?`, 'i').exec(t);
  if (tri) {
    const vals = [num(tri[1]), num(tri[4]), num(tri[7])];
    const units = [tri[2], tri[5], tri[8]].map(unitOf);
    const u = units.find(Boolean) ?? textUnit ?? guessUnit(vals);
    const m = vals.map((v, i) => v * (units[i] ?? u));
    const letters = [tri[3], tri[6], tri[9]].map((l) => l?.toLowerCase());
    let w = m[0], h = m[2], d = m[1]; // default W x D x H
    if (letters.every(Boolean)) {
      const at = (c: string, alt?: string) => letters.findIndex((l) => l === c || l === alt);
      const iw = at('w'), ih = at('h'), id = at('d', 'l');
      if (iw >= 0 && ih >= 0 && id >= 0) { w = m[iw]; h = m[ih]; d = m[id]; }
    }
    return { size: [w, h, d].map((v) => Math.round(v * 100) / 100) as [number, number, number], read: 'W x D x H' };
  }
  return undefined;
}

const WORDS: [Shape, RegExp][] = [
  ['sectional', /\bsectional|corner sofa|l-shaped|chaise sofa/i],
  ['sofa', /\bsofa|couch|loveseat|settee|daybed/i],
  ['armchair', /\barmchair|accent chair|lounge chair|recliner|club chair/i],
  ['bed', /\bbed\b|bed frame|bedframe|headboard|mattress/i],
  ['desk', /\bdesk\b/i],
  ['counter', /\bisland|counter\b|kitchen cart/i],
  ['tv', /\btv\b|media (?:console|unit|stand)|entertainment/i],
  ['mirror', /\bmirror\b/i],
  ['picture', /\bpicture frame|photo frame|\bframed\b|\bart print|\bposter\b|\bpainting\b|canvas print/i],
  ['microwave', /\bmicrowave/i],
  ['dishwasher', /\bdishwasher/i],
  ['pixelframe', /pixel (?:art )?(?:display|frame|board)|led pixel|pixoo/i],
  ['handheld', /handheld (?:game )?console|game console|nintendo switch|steam deck/i],
  ['tablet', /\btablet\b|\bipad\b|galaxy tab/i],
  ['laptop', /\blaptop|notebook computer|macbook|chromebook/i],
  ['book', /\bcoffee table book|\bhardcover\b|\bbook\b/i],
  ['board', /\bcork ?board|bulletin board|pin ?board|pegboard|brick panel/i],
  ['monitor', /\bmonitor\b|\bdisplay\b|imac|all-in-one/i],
  ['walltv', /wall[- ]mount(?:ed)? tv|tv wall mount/i],
  ['stove', /\bstove\b|\brange\b|cooker\b(?!.*rice)/i],
  ['oven', /\bwall oven|built-in oven|\boven\b/i],
  ['ricecooker', /rice cooker|slow cooker|pressure cooker|instant pot|air fryer/i],
  ['bin', /\btrash|\bbin\b|garbage|waste|recycling/i],
  ['washer', /washing machine|\bwasher\b/i],
  ['dryer', /\bdryer\b/i],
  ['drawers', /\bdresser|chest of drawers|drawer chest|\bdrawers\b/i],
  ['cabinet', /\bwardrobe|dresser|sideboard|cabinet|chest of drawers|nightstand|bedside|credenza|armoire|buffet/i],
  ['shelf', /\bbookcase|bookshelf|shelving|shelf|étagère/i],
  ['stool', /\bstool|ottoman|pouf/i],
  ['bench', /\bbench\b/i],
  ['chair', /\bchair\b/i],
  ['table', /\btable\b/i],
  ['rug', /\brug\b|carpet\b/i],
  ['lamp', /\blamp\b|floor light|torchiere/i],
  ['plant', /\bplant|planter|tree\b/i],
];

/** Guesses the shape from words in a product name or URL. */
export function guessShape(text: string): Shape {
  for (const [s, re] of WORDS) if (re.test(text)) return s;
  return 'box';
}

/** A readable name from a product URL's path. */
export function nameFromUrl(url: string): string {
  try {
    const parts = new URL(url).pathname.split('/').filter((p) => p && !/^\d+$/.test(p) && !/^(p|products?|item|dp|en|us|ca|shop)$/i.test(p));
    const best = parts.sort((a, b) => b.length - a.length)[0] ?? '';
    const words = best.replace(/\.(html?|php|aspx?)$/i, '').replace(/[-_+]+/g, ' ').replace(/\b[a-z]?\d{5,}\b/gi, '').trim();
    return words ? words[0].toUpperCase() + words.slice(1, 60) : '';
  } catch { return ''; }
}
