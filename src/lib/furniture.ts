import { ventParts, type VentKind } from './vents';
import type { ThrowStyle } from './drape';
import type { WoodPart } from './modelParts';
import type { Pt, WallLook } from './floorplan';
import type { Finish } from './finishes';
import { pieceLight, type PieceLight } from './pieceLight';
import { plushParts, type PlushKind } from './plushies';
import type { BlobSpec } from './blob';

/**
 * Furniture: simple, recognisable pieces placed on a floor level. Sizes are metres:
 * width (along the piece's front), height, depth.
 */
export type Shape =
  | 'sofa' | 'sectional' | 'armchair' | 'bed' | 'table' | 'chair' | 'stool' | 'bench' | 'desk' | 'cabinet' | 'shelf' | 'rug' | 'plant' | 'lamp' | 'box' | 'tv' | 'counter'
  | 'toilet' | 'bathtub' | 'sink' | 'vanity' | 'standdesk' | 'wallshelf' | 'wallcab' | 'fridge' | 'record' | 'console' | 'rail' | 'washer' | 'dryer'
  | 'mirror' | 'picture' | 'stove' | 'oven' | 'bin' | 'microwave' | 'ricecooker' | 'drawers'
  | 'monitor' | 'laptop' | 'walltv' | 'dishwasher' | 'wallrail' | 'humidifier' | 'cushion' | 'basin' | 'projector'
  | 'bathmat' | 'breaker' | 'glasspanel' | 'printer' | 'espresso' | 'coffeemaker' | 'standtv'
  | 'sign' | 'sticker' | 'outlet' | 'switch' | 'router' | 'nightlight' | 'speaker' | 'hvac' | 'robovac' | 'deskchair' | 'plush'
  | 'surround' | 'centerspeaker' | 'subwoofer' | 'cooktop' | 'guitar' | 'guitarwall' | 'keyboard' | 'trackpad' | 'printer3d'
  | 'receiver' | 'framebench' | 'tpholder' | 'ledsign' | 'vent' | 'floorvent' | 'ceilingvent' | 'throw' | 'book' | 'board' | 'tablet' | 'pixelframe' | 'handheld';

/** What each shape is, for people and for reading a product page. */
export const SHAPES: Record<Shape, string> = {
  sofa: 'Sofa, loveseat or daybed', sectional: 'L-shaped sectional sofa (chaise on the right)', armchair: 'Armchair or accent chair',
  bed: 'Bed or bed frame', table: 'Dining, coffee, side or console table', chair: 'Dining or desk chair', stool: 'Stool or ottoman',
  bench: 'Bench', desk: 'Desk', cabinet: 'Wardrobe, dresser, sideboard, nightstand or other closed storage', shelf: 'Bookcase or open shelving',
  rug: 'Rug', plant: 'Plant or planter', lamp: 'Floor or table lamp', box: 'Anything else (a plain box)', tv: 'TV stand or media unit', counter: 'Kitchen counter or island',
  toilet: 'Toilet', bathtub: 'Bathtub', sink: 'Kitchen sink unit', vanity: 'Bathroom sink or vanity', standdesk: 'Standing desk (height-adjustable)',
  wallshelf: 'Wall-mounted shelf or shelves', wallcab: 'Wall-mounted cabinet with doors', fridge: 'Fridge or freezer', record: 'Record player and vinyl storage',
  console: 'Low console, credenza or media console', rail: 'Clothes rail', washer: 'Washing machine', dryer: 'Tumble dryer',
  mirror: 'Mirror (wall or floor)', picture: 'Picture frame, painting or poster', stove: 'Stove, range or cooker with oven', oven: 'Built-in wall oven',
  bin: 'Trash bin or recycling bin', microwave: 'Microwave', ricecooker: 'Rice cooker, slow cooker or kettle-sized appliance', drawers: 'Dresser or chest of drawers',
  monitor: 'Computer monitor or all-in-one computer', laptop: 'Laptop (open)', walltv: 'Wall-mounted TV', dishwasher: 'Dishwasher',
  wallrail: 'Wall-mounted rail or towel bar', vent: 'Wall vent or air conditioner (register, return grille, slot, mini-split)', floorvent: 'Floor vent or heater (floor register, baseboard heater, radiator)', ceilingvent: 'Ceiling vent (square, round or slot diffuser)', humidifier: 'Humidifier or diffuser', cushion: 'Throw pillow or cushion', throw: 'Throw blanket, draped over a sofa, chair or bed',
  basin: 'Countertop sink or vessel basin (stands on a counter)', projector: 'Projector (throws a picture on the wall it faces)',
  bathmat: 'Slatted bath mat (teak or other wood)', breaker: 'Breaker box, fuse box or electrical panel', glasspanel: 'Glass panel, shower screen or glass partition',
  printer: 'Printer or all-in-one printer and scanner', espresso: 'Espresso machine', coffeemaker: 'Filter (drip) coffee maker',
  standtv: 'TV on its own feet (stands on a cabinet, console or table)',
  sign: 'Traffic or road sign (metal, screwed to the wall)', sticker: 'Die-cut sticker or decal (cut to the shape of its picture)',
  outlet: 'Power outlet, wall socket or receptacle', switch: 'Light switch or dimmer', router: 'Wi-Fi router, modem or mesh point',
  nightlight: 'Plug-in night light', speaker: 'Bookshelf speaker on a tilting wall bracket', hvac: 'Wall heating or air-handler (HVAC) unit, with an access door and a return grille',
  robovac: 'Robot vacuum parked in its self-emptying dock',
  receiver: 'AV receiver or stereo amplifier (a display and two big knobs on the front)', framebench: 'Outdoor metal bench in a tall frame (perforated back and sides, ladder rails up the sides)',
  tpholder: 'Toilet paper holder (a bar on the wall with the roll on it)',
  ledsign: 'LED matrix sign (a thin panel of coloured lights showing words, on a wall or window)',
  deskchair: 'Office or desk chair on casters',
  plush: 'Plush toy (a stuffed animal or character)',
  surround: 'Rear or surround speaker, flat on the wall on a small bracket', centerspeaker: 'Centre-channel speaker (long and low, sits under or over a TV)',
  subwoofer: 'Subwoofer (a down-firing cube on feet)', cooktop: 'Glass cooktop or hob (sits on a counter)',
  guitar: 'Guitar on a floor stand', guitarwall: 'Guitar hung on the wall from a hanger arm',
  keyboard: 'Computer keyboard', trackpad: 'Trackpad or touchpad', printer3d: '3D printer (with a filament box on top)',
  book: 'Books: a coffee table book lying flat, a stack of them, or a row standing upright on a shelf (a picture can be their dust jacket)',
  board: 'Flat board on the wall faced in cork, pegboard, brick or another material (bulletin board, pegboard, feature panel)',
  tablet: 'Tablet computer, on a stand or lying flat (its screen lights up)', pixelframe: 'Pixel art display (a square grid of LED pixels in a frame)',
  handheld: 'Handheld game console with controllers on its sides, in its TV dock or lying flat',
};

/** Shapes that hang on a wall: they start off the floor and back onto the wall they're placed on. */
export const MOUNTED: Shape[] = ['board', 'wallshelf', 'wallcab', 'mirror', 'picture', 'walltv', 'wallrail', 'breaker', 'sign', 'sticker', 'outlet', 'switch', 'nightlight', 'speaker', 'hvac', 'surround', 'guitarwall', 'tpholder', 'ledsign', 'vent'];

/** Traffic signs: yield, one-way arrows, and round blue arrow signs (kept as the sign's variant). */
export type SignKind = 'yield' | 'onewayleft' | 'onewayright' | 'ahead' | 'left' | 'right' | 'keepright';
export const SIGNS: Record<SignKind, string> = { yield: 'Yield', onewayleft: 'One way ←', onewayright: 'One way →', ahead: 'Ahead only ↑', left: 'Turn left ←', right: 'Turn right →', keepright: 'Keep right ↘' };
/** A sign's usual size, m: [width, height]. */
export const SIGN_SIZE: Record<SignKind, [number, number]> = { yield: [0.75, 0.65], onewayleft: [0.9, 0.3], onewayright: [0.9, 0.3], ahead: [0.6, 0.6], left: [0.6, 0.6], right: [0.6, 0.6], keepright: [0.6, 0.6] };
/** Wall sockets: North American (two outlets a plate), British (with its own switch) or European (Schuko). */
export type OutletKind = 'us' | 'uk' | 'eu';
export const OUTLETS: Record<OutletKind, string> = { us: 'North American', uk: 'British', eu: 'European' };
/** Light switches: a wide rocker (Decora), a toggle, or a square European rocker. */
export type SwitchKind = 'rocker' | 'toggle' | 'square';
export const SWITCHES: Record<SwitchKind, string> = { rocker: 'Wide rocker', toggle: 'Toggle', square: 'Square' };
/** Routers: a flat box with antennas, or a mesh point (a small tower). */
export type RouterKind = 'antennas' | 'mesh';
export const ROUTERS: Record<RouterKind, string> = { antennas: 'With antennas', mesh: 'Mesh point' };
/** A plate's size for this many outlets or switches side by side, m: [width, height]. */
export function plateSize(kind: OutletKind | SwitchKind, n: number): [number, number] {
  const k = Math.max(1, Math.min(4, Math.round(n)));
  if (kind === 'uk') return [0.026 + 0.06 * k, 0.086];
  if (kind === 'eu' || kind === 'square') return [0.009 + 0.071 * k, 0.08];
  return [0.024 + 0.046 * k, 0.115];
}

/** Mirrors come rectangular, with rounded corners, or round. */
export type MirrorShape = 'rect' | 'rounded' | 'circle';
export const MIRROR_SHAPES: Record<MirrorShape, string> = { rect: 'Rectangle', rounded: 'Rounded', circle: 'Round' };
/** Which kind of a shape a piece is: a plant, a mirror's outline, or a clothes rail with nothing on it. */
export type Variant = 'grille' | 'plain' | PlantKind | HangPlant | MirrorShape | RugShape | GlassKind | SignKind | OutletKind | SwitchKind | RouterKind | 'bare' | 'studio' | 'open' | 'platform' | 'floating' | 'channel' | 'beverage' | 'panel' | 'crossleg' | 'glow' | 'diffuser' | PlushKind | VentKind | ThrowStyle | BookStyle | 'stand' | 'flat' | 'dock';
/** Books: one lying flat (a coffee table book), a stack of them, or a row standing upright. */
export type BookStyle = 'single' | 'stack' | 'row';
export const BOOK_STYLES: Record<BookStyle, string> = { single: 'One book', stack: 'Stack', row: 'Row, upright' };
/** Rugs: rectangular (runners too), round, or cut to the outline of an uploaded picture. */
export type RugShape = 'rect' | 'circle' | 'custom';
export const RUG_SHAPES: Record<RugShape, string> = { rect: 'Rectangle', circle: 'Round', custom: 'From picture' };
/** How deep a rug's pile is: flat-woven, a short pile, or a deep shag. */
export type Pile = 'flat' | 'low' | 'high';
export const PILES: Record<Pile, string> = { flat: 'Flat', low: 'Low pile', high: 'High pile' };
/** A rug's height for each pile, m. */
export const PILE_HEIGHT: Record<Pile, number> = { flat: 0.006, low: 0.012, high: 0.04 };
/** A rug's pile: set on it, else read from its height. */
export const pileOf = (f: { pile?: Pile; size: [number, number, number] }): Pile => f.pile ?? (f.size[1] >= 0.03 ? 'high' : f.size[1] <= 0.007 ? 'flat' : 'low');
/** Glass panels: clear or frosted. */
export type GlassKind = 'clear' | 'frosted';
export const GLASS_KINDS: Record<GlassKind, string> = { clear: 'Clear', frosted: 'Frosted' };
/** Frame width a new mirror or picture gets, m. */
export const FRAME = 0.035;
/** Pieces with a frame round them (mirrors and pictures). */
export const FRAMED: Shape[] = ['mirror', 'picture', 'glasspanel'];

export interface Furniture {
  id: string;
  name: string;
  shape: Shape;
  level: number;
  /** Centre on the floor, world x/z. */
  at: Pt;
  /** A 3D model's wooden parts (a bed's frame and headboard): each its own wood finish, or painted a colour. */
  woods?: Partial<Record<WoodPart, { finish?: Finish; color?: string }>>;
  /** A throw blanket: the piece it lies on (it stands where that piece does, and moves with it). */
  on?: string;
  /** A throw blanket: put over the left arm or toward the left end, rather than the right. */
  left?: boolean;
  /** A throw blanket: a fringe of tassels along its two ends. */
  fringe?: boolean;
  /** Facing, radians around the vertical (0 = front faces +z). */
  angle: number;
  size: [number, number, number];
  color: string;
  url?: string;
  /** Height of its underside off the floor, m (wall-mounted pieces). */
  lift?: number;
  /** What its hard parts are made of (wood, glass, stone or metal); unset, they take its colour. */
  finish?: Finish;
  /** Kitchen counters, sinks and vanities: the countertop's own colour and finish; unset, it's like the rest. */
  top?: { color?: string; finish?: Finish };
  /** Plants: which plant, and the pot's colour. Mirrors: their outline. Clothes rails: 'bare' has no clothes. */
  variant?: Variant;
  pot?: string;
  /** Mirrors and pictures: how wide the frame is, m (0 = no frame). */
  frame?: number;
  /** Pictures: the image in the frame (a small data URL), else a made-up painting. Books: their dust jacket's print. */
  art?: string;
  /** Books: how many in a stack or a row. */
  books?: number;
  /** Boards: what they're faced with (cork, pegboard, brick, tile, wood…), like a wall. */
  surface?: WallLook;
  /** Screens (TVs, monitors, laptops): lit up, and what they show (an image or GIF as a data URL). Lamps: lit. */
  /** Locked in place: it can't be dragged, nudged or turned until it's unlocked (its look can still change). */
  locked?: boolean;
  /** On the wishlist: not bought yet. Drawn see-through with sparkles round it and a tag over it. */
  wish?: boolean;
  /** a plain box's ends cut on a slant, left then right, m: how far in the cut goes at the top (or, negative, at the bottom) */
  wedge?: [number, number];
  /** a plain box's corners rounded off, m */
  corner?: number;
  screenOn?: boolean;
  /** A night light inside it (a glowing humidifier): its colour (#rrggbb); unset, it's off. */
  glow?: string;
  /** A lamp's kind of light (IKEA's lamps): how it throws its light. */
  /** A 3D model's parts (material names) that glow while it's on: its bulb, LEDs or shade. The light comes from them. */
  glowParts?: string[];
  /** The colour of the light it gives (#rrggbb), instead of its own or warm white. */
  lightColor?: string;
  light?: PieceLight;
  media?: string;
  /** An LED matrix sign: the words it shows, their colour ('rainbow' or unset: a colour per letter), and whether they scroll. */
  ledText?: string;
  ledColor?: string;
  ledScroll?: boolean;
  /** Sofas: how many seat cushions across, whatever the length (unset: by length). */
  seats?: number;
  /** Sinks, basins and baths: the tap. */
  faucet?: FaucetStyle;
  /** Anything with doors or drawers: the handles (unset: what it comes with). */
  handle?: HandleStyle;
  /** Wall rails: what hangs on them, and how far the bar stands out from the wall (its middle, m; unset: the usual). */
  hang?: HangStyle;
  reach?: number;
  /** Beds and throw pillows: each textile's colour, pattern or picture (a bed's duvet and pillows apart). */
  fabrics?: Fabrics;
  /** Upholstery and clothes: what the cloth is (unset: cotton). A bed's or pillow's own textiles each have theirs. */
  textile?: Weave;
  /** Screens: the size picked from the common ones (a key of SCREEN_SIZES), so it shows as chosen. */
  inches?: string;
  /** Rugs: the outline cut from their picture (a PNG data URL, opaque where the rug is), and the pile. */
  mask?: string;
  pile?: Pile;
  /** Projectors: how far the lens is tipped up, degrees (unset: PROJECTOR_TILT). */
  tilt?: number;
  /** Cabinets, consoles, counters, sinks and TV units: doors across (dressers: drawers across). Unset: by width. */
  doors?: number;
  /** Dressers: rows of drawers. Unset: by height. */
  rows?: number;
  /** An IKEA product (its article number): drawn with IKEA's own model, scaled to its size. */
  ikea?: string;
  /** A model in one plain colour (no pictures on it): drawn in the piece's own colour, which can be changed. */
  tinted?: boolean;
  /** Tipped forward (its top towards its front, +) or back (−), degrees. A wall speaker tips on its bracket's hinge. */
  pitch?: number;
  /** A wall or rear speaker turned on its bracket's swivel, degrees (+ turns its front to its left, as you face it). */
  swivel?: number;
  /** Laid down: on its side (turned a quarter about its front-to-back axis) or on its back (front facing up). */
  lie?: Lie;
  /** Rolled about its front-to-back axis, degrees (+ turns its top to its right, as you face it; 180: upside down). */
  roll?: number;
  /** Doors hung from the top (a lift-up flap, its pull along the bottom), or an integrated fridge's hinges, left or right. */
  hinge?: Hinge;
  /** An integrated fridge's doors that stand open. */
  opened?: FridgeDoor[];
  /** Cabinets: each door across, left to right, shut (unset), standing open, or taken off to show the shelves. */
  fronts?: Front[];
  /** Cabinets: how the inside is divided (seen with a door open or off). Unset: by its height and its doors. */
  shelves?: ShelfLayout;
  /** Cabinets: rows of fronts, top to bottom, each of doors or drawers. Unset: one row of doors (`doors` across). */
  frontRows?: FrontRow[];
  /** Cabinets: where each door hangs (by the fronts' numbering); unset ones are hung away from their handle (or `hinge`). */
  hinges?: (Hinge | null)[];
  /** An IKEA piece drawn simply (so its doors open and come off): the IKEA product it was, and its kind then. */
  ikeaWas?: { id: string; shape: Shape };
}

/**
 * The inside of a cabinet: `rows` of space one above another (a shelf between each), `cols` side by side (a divider
 * between each, evenly spaced; unset: one per door, or per pair of doors that meet in the middle), and whether a
 * pair of doors meeting in the middle has a divider between them all the same (`split`).
 */
export interface ShelfLayout { rows?: number; cols?: number; split?: boolean }
/** A row of a cabinet's fronts: `n` doors or drawers across, `size` its share of the height (unset: 2 for doors, 1 for drawers). */
export interface FrontRow { kind: 'doors' | 'drawers'; n: number; size?: number }
export const MAX_FRONT_ROWS = 6, MAX_ROW_SIZE = 6;
export const rowSize = (r: FrontRow) => r.size ?? (r.kind === 'drawers' ? 1 : 2);
export const MAX_SHELF_ROWS = 8, MAX_SHELF_COLS = 6;
/** Cabinets whose inside has shelves (a sink's or vanity's holds the plumbing). */
export const shelved = (shape: Shape) => TOP_HUNG.includes(shape) && shape !== 'sink' && shape !== 'vanity';

/** A cabinet door: shut, standing open, or taken off. */
export type Front = 'shut' | 'open' | 'off';
export const FRONTS: Record<Front, string> = { shut: 'Shut', open: 'Open', off: 'Off' };
/** How far an open cabinet door swings out (a flap hung from the top lifts up), radians. */
export const FRONT_SWING = (100 * Math.PI) / 180, FLAP_LIFT = (92 * Math.PI) / 180;
/** Door `k` set to `to`, the rest as they were (unset when every door is shut). */
export function setFront(fronts: Front[] | undefined, n: number, k: number, to: Front): Front[] | undefined {
  const next = Array.from({ length: n }, (_, i) => (i === k ? to : fronts?.[i] ?? 'shut'));
  return next.some((x) => x !== 'shut') ? next : undefined;
}
/** IKEA pieces that can be drawn simply as a cabinet, so their doors open and come off (their own model's can't). */
export const ikeaDoored = (f: { shape: Shape; name: string }) =>
  ['tv', 'cabinet', 'wallcab', 'console', 'counter', 'sink', 'vanity'].includes(f.shape) || /\b(door|doors|cabinet|bench|sideboard|cupboard|wardrobe|storage|unit)\b/i.test(f.name);
/** The change that draws an IKEA piece simply (a cabinet, about 60 cm a door) or puts its own model back. */
export function ikeaDrawn(f: Pick<Furniture, 'ikea' | 'ikeaWas' | 'shape' | 'size'>, drawn: boolean): Partial<Furniture> {
  if (drawn && f.ikea) {
    const shape: Shape = f.shape === 'wallcab' || f.shape === 'sink' || f.shape === 'vanity' || f.shape === 'counter' ? f.shape : 'cabinet';
    return { ikea: undefined, ikeaWas: { id: f.ikea, shape: f.shape }, shape, doors: Math.max(1, Math.min(maxDoors(f.size[0]), Math.round(f.size[0] / 0.6))), fronts: undefined };
  }
  if (!drawn && f.ikeaWas) return { ikea: f.ikeaWas.id, shape: f.ikeaWas.shape, ikeaWas: undefined, doors: undefined, fronts: undefined };
  return {};
}
/** Any door not shut. */
export const anyFrontAjar = (f: { fronts?: Front[] }) => !!f.fronts?.some((x) => x && x !== 'shut');

/** Where doors hang: from their side (unset), from the top, or an integrated fridge's on its left or right. */
export type Hinge = 'top' | 'left' | 'right';
/** An integrated fridge's two doors: the fridge above, the freezer below. */
export type FridgeDoor = 'fridge' | 'freezer';
/** Pieces whose doors can hang from the top, a pull along their bottom edge. */
/** Pieces with a countertop that can be its own material. */
export const WORKTOPS: Shape[] = ['counter', 'sink', 'vanity'];

export const TOP_HUNG: Shape[] = ['cabinet', 'wallcab', 'counter', 'console', 'tv', 'sink', 'vanity'];
/** An integrated fridge's open doors with one opened or shut (undefined when none is open). */
export function toggleDoor(opened: FridgeDoor[] | undefined, d: FridgeDoor, open: boolean): FridgeDoor[] | undefined {
  const next = (opened ?? []).filter((x) => x !== d).concat(open ? [d] : []);
  return next.length ? next : undefined;
}

/** How far an open fridge door swings, radians. */
export const DOOR_SWING = (100 * Math.PI) / 180;

/** How a piece stands: upright as made, on its side (a bookcase laid long and low) or on its back. */
export type Lie = 'side' | 'back';
export const LIES: [Lie | undefined, string][] = [[undefined, 'Upright'], ['side', 'On its side'], ['back', 'On its back']];
/** The turn that lays a piece down, as three's rotation of its model: a quarter about z (side) or tipped back about x. */
export const lieRotation = (lie?: Lie): [number, number, number] => (lie === 'side' ? [0, 0, Math.PI / 2] : lie === 'back' ? [-Math.PI / 2, 0, 0] : [0, 0, 0]);
type Box = { min: [number, number, number]; max: [number, number, number] };
/**
 * A box in the upright piece's frame, laid down as the piece lies, with the shift that puts what it takes back on
 * the floor and centred where the piece is (so `at` stays the middle of its footprint).
 */
export function layBox(lie: Lie | undefined, b: Box): Box & { offset: [number, number, number] } {
  const [x0, y0, z0] = b.min, [x1, y1, z1] = b.max;
  if (lie === 'side') {
    // (x, y, z) → (−y, x, z)
    const offset: [number, number, number] = [(y0 + y1) / 2, -x0, 0];
    return { min: [-y1 + offset[0], 0, z0], max: [-y0 + offset[0], x1 - x0, z1], offset };
  }
  if (lie === 'back') {
    // (x, y, z) → (x, z, −y): the front faces up
    const offset: [number, number, number] = [0, -z0, (y0 + y1) / 2];
    return { min: [x0, 0, -y1 + offset[2]], max: [x1, z1 - z0, -y0 + offset[2]], offset };
  }
  return { ...b, offset: [0, 0, 0] };
}
/** How far a piece can be rolled each way, degrees: right round (180 is upside down). */
export const MAX_ROLL = 180;
const rollOf = (f: { roll?: number }) => (((((f.roll ?? 0) + 180) % 360) + 360) % 360) - 180;
/**
 * A box as it lies (see layBox), rolled about the front-to-back axis by `roll` degrees, with the shift that sets it
 * back on the floor (its lowest corner at 0) in the middle of its footprint. The box's corners, so it's a little
 * loose between quarter turns.
 */
export function rollBox(roll: number | undefined, b: Box): Box & { offset: [number, number, number]; angle: number } {
  const deg = rollOf({ roll });
  if (!deg) return { ...b, offset: [0, 0, 0], angle: 0 };
  // three turns +z by the right hand: a negative angle takes the top towards +x (its right, facing its front)
  const a = (-deg * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) {
    const rx = x * c - y * sn, ry = x * sn + y * c;
    x0 = Math.min(x0, rx); x1 = Math.max(x1, rx); y0 = Math.min(y0, ry); y1 = Math.max(y1, ry);
  }
  const offset: [number, number, number] = [-(x0 + x1) / 2, -y0, 0];
  return { min: [x0 + offset[0], 0, b.min[2]], max: [x1 + offset[0], y1 - y0, b.max[2]], offset, angle: a };
}
/** How far a piece can be tipped forward or back, degrees: onto its front or its back. */
export const MAX_PITCH = 90;
/** Shapes that tip only part of themselves (a speaker on its bracket's hinge), not the whole piece. */
const OWN_TILT: Shape[] = ['speaker'];
/**
 * Where a tipped piece turns, in its frame, and by how much (radians about x, + bringing its top forward): on the
 * floor, about the bottom edge it tips onto (front when tipped forward, back when tipped back), so it stays on the
 * floor; on a wall, about the back edge that stays against the wall (bottom forward, top back).
 */
export function tiltPivot(f: { shape: Shape; pitch?: number }, b: Box): { pivot: [number, number, number]; angle: number } {
  const deg = OWN_TILT.includes(f.shape) ? 0 : Math.max(-MAX_PITCH, Math.min(MAX_PITCH, f.pitch ?? 0));
  if (!deg) return { pivot: [0, 0, 0], angle: 0 };
  const fwd = deg > 0, x = (b.min[0] + b.max[0]) / 2;
  const pivot: [number, number, number] = MOUNTED.includes(f.shape)
    ? [x, fwd ? b.min[1] : b.max[1], b.min[2]]
    : [x, b.min[1], fwd ? b.max[2] : b.min[2]];
  return { pivot, angle: (deg * Math.PI) / 180 };
}

/** Its size as it lies: width (across its footprint, along its turned front), height off the floor, depth. */
export function laidSize(f: { size: [number, number, number]; lie?: Lie; roll?: number }): [number, number, number] {
  const [w, h, d] = f.size;
  const [a, b, c] = f.lie === 'side' ? [h, w, d] : f.lie === 'back' ? [w, d, h] : [w, h, d];
  const deg = rollOf(f);
  if (!deg) return [a, b, c];
  // rolled: what it spans across and up, corner to corner
  const r = (deg * Math.PI) / 180, co = Math.abs(Math.cos(r)), si = Math.abs(Math.sin(r));
  return [a * co + b * si, a * si + b * co, c];
}

/** How far a TV on legs stands its screen up off what it stands on, m. */
const TV_FEET = 0.1;

/** A common screen size: its diagonal (inches) and shape (width over height). */
export interface ScreenSize { key: string; label: string; inches: number; aspect: number }
const tvs = [32, 43, 50, 55, 65, 75, 85].map((n) => ({ key: String(n), label: `${n}″`, inches: n, aspect: 16 / 9 }));
/** Popular sizes for each kind of screen. */
export const SCREEN_SIZES: Partial<Record<Shape, ScreenSize[]>> = {
  tv: tvs, walltv: tvs, standtv: tvs,
  monitor: [
    ...[22, 24, 27, 32].map((n) => ({ key: String(n), label: `${n}″`, inches: n, aspect: 16 / 9 })),
    { key: '34w', label: '34″ wide', inches: 34, aspect: 21 / 9 }, { key: '49w', label: '49″ super-wide', inches: 49, aspect: 32 / 9 },
  ],
  laptop: [13, 14, 15, 16].map((n) => ({ key: String(n), label: `${n}″`, inches: n, aspect: 16 / 10 })),
};
/** The visible picture of a screen size, m: [width, height]. */
export function screenArea(z: ScreenSize): [number, number] {
  const diag = z.inches * 0.0254, w = (diag * z.aspect) / Math.hypot(z.aspect, 1);
  return [w, w / z.aspect];
}
/** What a piece becomes at a screen size: its size (a TV unit keeps its stand; its TV changes). */
export function sizedScreen(f: Pick<Furniture, 'shape' | 'size'>, key: string): Partial<Furniture> {
  const z = SCREEN_SIZES[f.shape]?.find((x) => x.key === key);
  if (!z) return {};
  const [sw, sh] = screenArea(z), r = (x: number) => Math.round(x * 1000) / 1000;
  const [, , d] = f.size;
  switch (f.shape) {
    case 'walltv': return { inches: key, size: [r(sw + 0.016), r(sh + 0.016), d] };
    case 'standtv': return { inches: key, size: [r(sw + 0.016), r(sh + 0.016 + TV_FEET), d] };
    case 'monitor': {
      // the panel (picture plus its bezel), on a stand that lifts it a little: the panel is 78% of the height
      const w = sw + 0.02, ph = sh + 0.032;
      return { inches: key, size: [r(w), r(ph / 0.78), r(Math.max(d, 0.18))] };
    }
    case 'laptop': {
      const w = sw + 0.03, lid = sh + 0.03;
      return { inches: key, size: [r(w), r(0.016 + lid * Math.cos(0.3)), r(lid + 0.012)] };
    }
    case 'tv': return { inches: key };
    default: return {};
  }
}

/** The textiles of a piece: a bed's duvet and its pillows, or a throw pillow's cover. */
export type FabricPart = 'duvet' | 'pillows' | 'cushion' | 'headboard' | 'throw' | 'sheet';
export type Motif = 'plain' | 'stripes' | 'check' | 'dots' | 'grid' | 'waves' | 'floral';
export const MOTIFS: Record<Motif, string> = { plain: 'Plain', stripes: 'Stripes', check: 'Check', dots: 'Dots', grid: 'Grid', waves: 'Waves', floral: 'Floral' };
/** What a cloth is woven or knitted like. */
export type Weave = 'cotton' | 'canvas' | 'corduroy' | 'knit' | 'organza' | 'minky';
export const WEAVES: Record<Weave, string> = { cotton: 'Cotton', canvas: 'Canvas', corduroy: 'Corduroy', knit: 'Knit', minky: 'Minky plush', organza: 'Organza' };
/** One textile: its colour, what it's woven like, a pattern in a second colour, or a picture printed on its face. */
export interface Textile { color?: string; weave?: Weave; motif?: Motif; ink?: string; image?: string }
export type Fabrics = Partial<Record<FabricPart, Textile>>;
/** What each textile is called, and its colour before it's changed. */
export const FABRICS: Record<FabricPart, { label: string; color: string }> = {
  duvet: { label: 'Duvet', color: '#ddd6c9' }, pillows: { label: 'Pillows', color: '#f3f1ec' }, cushion: { label: 'Cover', color: '#c9a27a' },
  headboard: { label: 'Headboard', color: '#d9cfbe' }, throw: { label: 'Blanket', color: '#d9cbb8' },
  sheet: { label: 'Fitted sheet', color: '#d9d6d0' },
};
/** A textile part's colour: what was picked for it, else its usual colour (a cushion's is the piece's colour). */
export const fabricColor = (f: { fabrics?: Fabrics; color: string }, k: FabricPart) => f.fabrics?.[k]?.color ?? (k === 'cushion' || k === 'throw' ? f.color : FABRICS[k].color);
/** The textiles each kind of piece has. */
export const FABRIC_PARTS: Partial<Record<Shape, FabricPart[]>> = { bed: ['duvet', 'pillows'], cushion: ['cushion'], throw: ['throw'] };
/** The cloth a part is made of, if it's cloth that can be woven differently: a textile's own, else the piece's (towels stay terry). */
export const weaveOf = (f: { fabrics?: Fabrics; textile?: Weave }, p: Pick<Part, 'fabric' | 'cloth'>): Weave | undefined =>
  p.fabric ? f.fabrics?.[p.fabric]?.weave : p.cloth === 'plush' ? f.textile ?? 'minky' : p.cloth === 'weave' || p.cloth === 'garment' ? f.textile : undefined;
/** Whether a piece has upholstery or clothes (cloth outside its named textiles), and so a fabric to choose for them. */
export const clothOf = (parts: Pick<Part, 'fabric' | 'cloth'>[]): 'upholstery' | 'clothes' | 'plush' | undefined =>
  parts.some((p) => p.cloth === 'plush') ? 'plush' : parts.some((p) => !p.fabric && p.cloth === 'weave') ? 'upholstery' : parts.some((p) => !p.fabric && p.cloth === 'garment') ? 'clothes' : undefined;
/** The textiles a piece has: a platform bed's upholstered headboard as well as its bedding. */
export const fabricPartsOf = (f: { shape: Shape; variant?: Variant }): FabricPart[] =>
  f.shape === 'bed' && f.variant === 'platform' ? ['headboard', 'duvet', 'pillows'] : FABRIC_PARTS[f.shape] ?? [];

export type PlantKind = 'bush' | 'fiddle' | 'monstera' | 'snake' | 'cactus' | 'olive' | 'palm' | 'trailing' | 'succulent' | 'peperomia' | 'fern' | 'umbrella' | 'hoya';
export const PLANTS: Record<PlantKind, string> = {
  bush: 'Leafy bush', fiddle: 'Fiddle-leaf fig', monstera: 'Monstera', snake: 'Snake plant', cactus: 'Cactus',
  olive: 'Olive tree', palm: 'Palm', trailing: 'Trailing pothos', succulent: 'Succulent',
  peperomia: 'Peperomia', fern: 'Fern', umbrella: 'Umbrella plant', hoya: 'Hoya australis',
};

/** A catalogue entry: what a new piece starts as. Built in, or saved by the user. */
export interface FurnitureType {
  id: string;
  name: string;
  shape: Shape;
  size: [number, number, number];
  color: string;
  builtIn?: boolean;
  /** Tipped forward or back, degrees (see Furniture.pitch). */
  pitch?: number;
  /** A countertop of its own (see Furniture.top). */
  top?: { color?: string; finish?: Finish };
  /** A cabinet's rows of fronts, how its doors hang and how its inside is divided (see Furniture). */
  frontRows?: FrontRow[];
  hinges?: (Hinge | null)[];
  shelves?: ShelfLayout;
  /** Where it came from (a product page), and its picture. */
  url?: string;
  image?: string;
  lift?: number;
  finish?: Finish;
  variant?: Variant;
  pot?: string;
  frame?: number;
  art?: string;
  books?: number;
  surface?: WallLook;
  screenOn?: boolean;
  fringe?: boolean;
  glow?: string;
  /** A 3D model's parts (material names) that glow while it's on: its bulb, LEDs or shade. The light comes from them. */
  glowParts?: string[];
  /** The colour of the light it gives (#rrggbb), instead of its own or warm white. */
  lightColor?: string;
  /** One of your own models kept in your private library (see modelLibrary), not just in this browser. */
  library?: boolean;
  light?: PieceLight;
  media?: string;
  seats?: number;
  faucet?: FaucetStyle;
  handle?: HandleStyle;
  hang?: HangStyle;
  fabrics?: Fabrics;
  mask?: string;
  pile?: Pile;
  doors?: number;
  rows?: number;
  ikea?: string;
  tinted?: boolean;
  lie?: Lie;
  roll?: number;
  hinge?: Hinge;
}

export const CATALOG: FurnitureType[] = [
  { id: 'sofa3', name: '3-seat sofa', shape: 'sofa', size: [2.1, 0.85, 0.92], color: '#7d8590', seats: 3 },
  { id: 'sofa2', name: '2-seat sofa', shape: 'sofa', size: [1.6, 0.85, 0.9], color: '#7d8590', seats: 2 },
  { id: 'armchair', name: 'Armchair', shape: 'armchair', size: [0.85, 0.85, 0.85], color: '#8f8a82' },
  { id: 'bedq', name: 'Queen bed', shape: 'bed', size: [1.6, 0.55, 2.1], color: '#d9d6cf' },
  { id: 'bedplatform', name: 'Platform bed, upholstered headboard', shape: 'bed', variant: 'platform', size: [1.72, 0.52, 2.2], color: '#7b4a2d', finish: 'acacia' },
  { id: 'bedd', name: 'Double bed', shape: 'bed', size: [1.4, 0.55, 2.0], color: '#d9d6cf' },
  { id: 'throwknit', name: 'Throw blanket, chunky knit (over the back)', shape: 'throw', variant: 'back', size: [1.3, 0.012, 1.6], color: '#d9cbb8', fabrics: { throw: { weave: 'knit' } } },
  { id: 'throwfringe', name: 'Throw blanket with fringe (over an arm)', shape: 'throw', variant: 'arm', size: [1.3, 0.006, 1.7], color: '#8a5a44', fabrics: { throw: { weave: 'cotton', motif: 'stripes', ink: '#e9dcc6' } }, fringe: true },
  { id: 'throwminky', name: 'Throw blanket, soft plush (tossed)', shape: 'throw', variant: 'corner', size: [1.3, 0.008, 1.5], color: '#b9c4cf', fabrics: { throw: { weave: 'minky' } } },
  { id: 'throwfolded', name: 'Throw blanket, folded', shape: 'throw', variant: 'seat', size: [1.3, 0.008, 1.6], color: '#c7b299', fabrics: { throw: { weave: 'cotton' } } },
  { id: 'cushion', name: 'Throw pillow', shape: 'cushion', size: [0.45, 0.45, 0.16], color: '#c9a27a' },
  { id: 'lumbar', name: 'Lumbar pillow', shape: 'cushion', size: [0.55, 0.32, 0.14], color: '#8e9a84', fabrics: { cushion: { color: '#8e9a84', motif: 'stripes', ink: '#f1efe9' } } },
  { id: 'standdeskoak', name: 'Standing desk, oak top', shape: 'standdesk', size: [1.4, 0.75, 0.7], color: '#2b2d31', finish: 'oak' },
  { id: 'beds', name: 'Single bed', shape: 'bed', size: [0.95, 0.5, 2.0], color: '#d9d6cf' },
  { id: 'dining', name: 'Dining table', shape: 'table', size: [1.8, 0.75, 0.9], color: '#9b7b5c' },
  { id: 'coffee', name: 'Coffee table', shape: 'table', size: [1.1, 0.42, 0.6], color: '#9b7b5c' },
  { id: 'chair', name: 'Chair', shape: 'chair', size: [0.45, 0.85, 0.5], color: '#5b5f66' },
  { id: 'desk', name: 'Desk', shape: 'desk', size: [1.4, 0.75, 0.7], color: '#b9a58a' },
  { id: 'wardrobe', name: 'Wardrobe', shape: 'cabinet', size: [1.2, 2.1, 0.6], color: '#cfcac1' },
  { id: 'dresser', name: 'Dresser', shape: 'drawers', size: [1.2, 0.8, 0.5], color: '#cfcac1' },
  { id: 'chest', name: 'Chest of drawers', shape: 'drawers', size: [0.8, 1.15, 0.48], color: '#a8916f' },
  { id: 'shelf', name: 'Bookshelf', shape: 'shelf', size: [0.9, 1.9, 0.32], color: '#a8916f' },
  { id: 'tv', name: 'TV unit', shape: 'tv', size: [1.8, 0.5, 0.42], color: '#3c3f45' },
  { id: 'counter', name: 'Kitchen counter', shape: 'counter', size: [2.4, 0.9, 0.62], color: '#e4e1da' },
  { id: 'island', name: 'Kitchen island', shape: 'counter', size: [1.8, 0.92, 0.9], color: '#e4e1da' },
  { id: 'rug', name: 'Rug', shape: 'rug', variant: 'rect', size: [2.4, 0.012, 1.7], color: '#b8ab96' },
  { id: 'ruground', name: 'Round rug', shape: 'rug', variant: 'circle', size: [1.6, 0.012, 1.6], color: '#a99b86' },
  { id: 'runner', name: 'Runner', shape: 'rug', variant: 'rect', size: [0.75, 0.01, 2.4], color: '#8f7e6a' },
  { id: 'shag', name: 'Shag rug', shape: 'rug', variant: 'rect', size: [2.0, 0.04, 1.4], color: '#e6dfd2', pile: 'high' },
  { id: 'bathmat', name: 'Teak bath mat', shape: 'bathmat', size: [0.8, 0.035, 0.5], color: '#a8733c', finish: 'teak' },
  { id: 'outlet', name: 'Wall outlet', shape: 'outlet', variant: 'us', size: [0.07, 0.115, 0.012], color: '#f3f1ea', lift: 0.25 },
  { id: 'outletuk', name: 'Wall socket (British)', shape: 'outlet', variant: 'uk', size: [0.086, 0.086, 0.012], color: '#f3f2ee', lift: 0.25 },
  { id: 'outleteu', name: 'Wall socket (European)', shape: 'outlet', variant: 'eu', size: [0.08, 0.08, 0.012], color: '#f3f2ee', lift: 0.25 },
  { id: 'switch', name: 'Light switch', shape: 'switch', variant: 'rocker', size: [0.07, 0.115, 0.012], color: '#f3f1ea', lift: 1.15 },
  { id: 'switch2', name: 'Light switches (two)', shape: 'switch', variant: 'rocker', doors: 2, size: [0.116, 0.115, 0.012], color: '#f3f1ea', lift: 1.15 },
  { id: 'robovac', name: 'Robot vacuum with self-emptying dock', shape: 'robovac', size: [0.432, 0.66, 0.457], color: '#1f2124' },
  { id: 'queenbed', name: 'Queen bed, made, acacia frame with upholstered headboard', shape: 'bed', size: [2.099, 0.92, 2.539], color: '#6a3613', ikea: 'own:queen-bed', image: 'models/queen-bed.png' },
  { id: 'smartgarden', name: 'Smart garden, 9 pods, with grow light (tomatoes, basil, lettuce)', shape: 'plant', size: [0.716, 0.4, 0.418], color: '#ffffff', ikea: 'own:smart-garden', image: 'models/smart-garden.png', light: 'grow' as PieceLight, screenOn: true },
  { id: 'smartplanter', name: 'Smart planter on an oak stand, 3 pods, with grow-light bar (basil, parsley, rosemary)', shape: 'plant', size: [0.456, 0.37, 0.241], color: '#ffffff', ikea: 'own:auk-mini', image: 'models/auk-mini.png', light: 'grow' as PieceLight, screenOn: true, glowParts: ['Grow Light'], lightColor: '#fff1d6' },
  { id: 'metalbench', name: 'Metal bench with frame, grey perforated steel', shape: 'bench', size: [1.191, 1.79, 0.48], color: '#5a5a58', ikea: 'own:metal-bench', image: 'models/metal-bench.png' },
  { id: 'neonsign', name: 'Neon sign, GIRLS GIRLS GIRLS', shape: 'sign', size: [0.388, 0.709, 0.037], color: '#ff6fcf', ikea: 'own:neon-sign', image: 'models/neon-sign.png', light: 'neon' as PieceLight, lift: 1.2 },
  { id: 'milkcrate', name: 'Milk crate', shape: 'box', size: [0.43, 0.28, 0.35], color: '#1a1a1a', ikea: 'own:milk-crate', image: 'models/milk-crate.png', tinted: true },
  { id: 'picturelight', name: 'Picture light, black', shape: 'sign', size: [0.178, 0.037, 0.16], color: '#111111', ikea: 'own:picture-light', image: 'models/picture-light.png', light: 'picture' as PieceLight, lift: 1.75 },
  { id: 'decklight', name: 'Solar deck light', shape: 'box', size: [0.2, 0.027, 0.049], color: '#cbbfa8', ikea: 'own:solar-deck-light', image: 'models/solar-deck-light.png', light: 'deck' as PieceLight },
  { id: 'crate', name: 'Folding crate', shape: 'box', size: [0.27, 0.11, 0.17], color: '#ed9e0b', ikea: 'own:folding-crate', image: 'models/folding-crate.png', tinted: true },
  { id: 'receiver', name: 'AV receiver', shape: 'receiver', size: [0.434, 0.167, 0.389], color: '#1b1c1e', lift: 0.5 },
  { id: 'framebench', name: 'Outdoor bench with frame, grey steel', shape: 'framebench', size: [1.22, 1.55, 0.46], color: '#8a8f94' },
  { id: 'ledsign', name: 'LED matrix sign', shape: 'ledsign', size: [0.595, 0.12, 0.006], color: '#111214', screenOn: true },
  { id: 'tpholder', name: 'Toilet paper holder', shape: 'tpholder', size: [0.17, 0.17, 0.14], color: '#c9cbce', lift: 0.58 },
  { id: 'router', name: 'Wi-Fi router', shape: 'router', variant: 'antennas', size: [0.26, 0.2, 0.17], color: '#1d1f22', lift: 0.75 },
  { id: 'mesh', name: 'Mesh Wi-Fi point', shape: 'router', variant: 'mesh', size: [0.11, 0.17, 0.11], color: '#f2f2f0', lift: 0.75 },
  { id: 'nightlight', name: 'Plug-in night light', shape: 'nightlight', size: [0.06, 0.075, 0.04], color: '#f6f5f0', lift: 0.27 },
  { id: 'poster', name: 'Poster', shape: 'picture', size: [0.6, 0.9, 0.003], color: '#f4f2ec', frame: 0, lift: 1.1 },
  { id: 'booksingle', name: 'Coffee table book (add a print as its dust jacket)', shape: 'book', variant: 'single', size: [0.3, 0.035, 0.37], color: '#2f3a4a' },
  { id: 'bookstack', name: 'Stack of books, lying flat (the top one takes a print)', shape: 'book', variant: 'stack', books: 4, size: [0.28, 0.14, 0.34], color: '#d9b26f' },
  { id: 'bookrow', name: 'Row of books standing upright, for a shelf', shape: 'book', variant: 'row', books: 10, size: [0.4, 0.24, 0.17], color: '#c8553d' },
  { id: 'corkboard', name: 'Cork bulletin board, wood frame', shape: 'board', size: [0.9, 0.6, 0.02], color: '#b08a62', frame: 0.02, surface: { kind: 'cork' as const }, lift: 1.2 },
  { id: 'pegboard', name: 'Pegboard', shape: 'board', size: [0.6, 0.6, 0.02], color: '#c9a77c', frame: 0, surface: { kind: 'pegboard' as const }, lift: 1.1 },
  { id: 'brickpanel', name: 'Brick panel (faux brick board for a feature wall)', shape: 'board', size: [1.2, 0.6, 0.015], color: '#9c4f3a', frame: 0, surface: { kind: 'brick' as const }, lift: 0.9 },
  { id: 'tabletstand', name: 'Tablet, 12.9-inch, on a stand', shape: 'tablet', variant: 'stand', size: [0.281, 0.207, 0.13], color: '#8d9096', screenOn: true },
  { id: 'tabletflat', name: 'Tablet, 12.9-inch, lying flat', shape: 'tablet', variant: 'flat', size: [0.281, 0.0064, 0.215], color: '#8d9096', screenOn: true },
  { id: 'pixelframe', name: 'Pixel art display, 16 × 16 LED pixels', shape: 'pixelframe', size: [0.64, 0.64, 0.0251], color: '#1b1b1d', screenOn: true },
  { id: 'handhelddock', name: 'Handheld game console in its TV dock', shape: 'handheld', variant: 'dock', size: [0.239, 0.125, 0.054], color: '#5f6368' },
  { id: 'handheldflat', name: 'Handheld game console, lying flat', shape: 'handheld', variant: 'flat', size: [0.239, 0.014, 0.102], color: '#5f6368', screenOn: true },
  { id: 'sticker', name: 'Die-cut sticker', shape: 'sticker', size: [0.15, 0.15, 0.0015], color: '#ffffff', lift: 1.4 },
  { id: 'signyield', name: 'Yield sign', shape: 'sign', variant: 'yield', size: [0.75, 0.65, 0.004], color: '#b8bcc0', lift: 1.3 },
  { id: 'signoneway', name: 'One way sign', shape: 'sign', variant: 'onewayright', size: [0.9, 0.3, 0.004], color: '#b8bcc0', lift: 1.5 },
  { id: 'signarrow', name: 'Arrow sign', shape: 'sign', variant: 'ahead', size: [0.6, 0.6, 0.004], color: '#b8bcc0', lift: 1.3 },
  { id: 'speaker', name: 'Wall speaker on a bracket', shape: 'speaker', size: [0.17, 0.35, 0.36], color: '#1c1d20', lift: 1.7, pitch: 10 },
  { id: 'keyboard', name: 'Mechanical keyboard (clear case, lights up)', shape: 'keyboard', size: [0.38, 0.042, 0.125], color: '#1c1d20', lift: 0.75 },
  { id: 'trackpad', name: 'Trackpad', shape: 'trackpad', size: [0.16, 0.011, 0.115], color: '#d4d6d9', lift: 0.75 },
  { id: 'printer3d', name: '3D printer with filament box (combo)', shape: 'printer3d', size: [0.4, 0.66, 0.48], color: '#3b3d41' },
  { id: 'guitar', name: 'Classical guitar (on a stand)', shape: 'guitar', size: [0.4, 1.07, 0.34], color: '#dda45c' },
  { id: 'guitarwall', name: 'Classical guitar (wall hanger)', shape: 'guitarwall', size: [0.37, 1.02, 0.15], color: '#dda45c', lift: 0.9 },
  { id: 'surround', name: 'Rear speaker (wall mount)', shape: 'surround', size: [0.15, 0.24, 0.15], color: '#2f3034', lift: 1.75 },
  { id: 'centerspeaker', name: 'Centre speaker', shape: 'centerspeaker', size: [0.56, 0.15, 0.2], color: '#2f3034' },
  { id: 'subwoofer', name: 'Subwoofer (down-firing)', shape: 'subwoofer', size: [0.36, 0.38, 0.36], color: '#2f3034' },
  { id: 'cooktop', name: 'Glass cooktop (on a counter)', shape: 'cooktop', size: [0.6, 0.012, 0.52], color: '#1b1d21', lift: 0.9 },
  { id: 'hvac', name: 'HVAC unit (with grille)', shape: 'hvac', variant: 'grille', size: [0.46, 1.4, 0.03], color: '#eceae4', lift: 0.03 },
  { id: 'ventlouvre', name: 'Wall vent, supply register with louvres', shape: 'vent', variant: 'louvre', size: [0.3, 0.15, 0.02], color: '#f2f1ed' },
  { id: 'ventreturn', name: 'Return air grille', shape: 'vent', variant: 'return', size: [0.5, 0.5, 0.02], color: '#f2f1ed' },
  { id: 'ventslot', name: 'Wall vent, linear slot', shape: 'vent', variant: 'slot', size: [1, 0.08, 0.02], color: '#f2f1ed' },
  { id: 'minisplit', name: 'Air conditioner, wall-mounted mini-split', shape: 'vent', variant: 'minisplit', size: [0.8, 0.28, 0.2], color: '#f4f4f1', lift: 2 },
  { id: 'floorregister', name: 'Floor register vent', shape: 'floorvent', variant: 'register', size: [0.3, 0.015, 0.12], color: '#d9d7d2' },
  { id: 'baseboardheater', name: 'Baseboard heater', shape: 'floorvent', variant: 'baseboard', size: [1.2, 0.2, 0.08], color: '#f2f1ed' },
  { id: 'radiator', name: 'Column radiator', shape: 'floorvent', variant: 'radiator', size: [0.8, 0.6, 0.1], color: '#f4f3ef' },
  { id: 'ceilsquare', name: 'Ceiling vent, square four-way diffuser', shape: 'ceilingvent', variant: 'square', size: [0.6, 0.04, 0.6], color: '#f2f1ed' },
  { id: 'ceilround', name: 'Ceiling vent, round diffuser', shape: 'ceilingvent', variant: 'round', size: [0.4, 0.05, 0.4], color: '#f2f1ed' },
  { id: 'ceillinear', name: 'Ceiling vent, linear slot', shape: 'ceilingvent', variant: 'linear', size: [1.2, 0.03, 0.1], color: '#f2f1ed' },
  { id: 'hvacplain', name: 'HVAC unit (door only)', shape: 'hvac', variant: 'plain', size: [0.46, 1.4, 0.03], color: '#eceae4', lift: 0.03 },
  { id: 'deskchair', name: 'Desk chair', shape: 'deskchair', size: [0.66, 1.08, 0.64], color: '#2c2e33' },
  { id: 'crosschair', name: 'Wide armless desk chair (criss-cross)', shape: 'deskchair', variant: 'crossleg', size: [0.66, 0.86, 0.6], color: '#bd7843' },
  { id: 'tako', name: 'Octopus plush (Tako)', shape: 'plush', variant: 'tako', size: [0.36, 0.4, 0.32], color: '#f2322f' },
  { id: 'starplush', name: 'Starfish plush', shape: 'plush', variant: 'star', size: [0.38, 0.38, 0.14], color: '#f6a35a' },
  { id: 'flameplush', name: 'Flame plush', shape: 'plush', variant: 'flame', size: [0.3, 0.36, 0.22], color: '#e8505b' },
  { id: 'breaker', name: 'Breaker box', shape: 'breaker', size: [0.4, 0.6, 0.1], color: '#d4d6d8', lift: 1.25 },
  { id: 'breakeropen', name: 'Breaker box (open)', shape: 'breaker', variant: 'open', size: [0.4, 0.6, 0.1], color: '#d4d6d8', lift: 1.25 },
  { id: 'glasspanel', name: 'Glass panel', shape: 'glasspanel', variant: 'clear', size: [0.9, 1.9, 0.03], color: '#2f3237', frame: 0.025 },
  { id: 'bathscreen', name: 'Glass bath screen', shape: 'glasspanel', variant: 'clear', size: [0.8, 1.4, 0.03], color: '#c9cbce', frame: 0.02, lift: 0.58 },
  { id: 'plant', name: 'Plant', shape: 'plant', size: [0.5, 1.2, 0.5], color: '#56724f' },
  { id: 'fiddle', name: 'Fiddle-leaf fig', shape: 'plant', variant: 'fiddle', size: [0.6, 1.7, 0.6], color: '#4c6b3c', pot: '#efede8' },
  { id: 'monstera', name: 'Monstera', shape: 'plant', variant: 'monstera', size: [0.9, 1.0, 0.9], color: '#3f6b45', pot: '#34363a' },
  { id: 'snake', name: 'Snake plant', shape: 'plant', variant: 'snake', size: [0.35, 0.9, 0.35], color: '#5d7a48', pot: '#b9b3a7' },
  { id: 'cactus', name: 'Cactus', shape: 'plant', variant: 'cactus', size: [0.4, 1.2, 0.4], color: '#6c8a55', pot: '#b8664a' },
  { id: 'olive', name: 'Olive tree', shape: 'plant', variant: 'olive', size: [0.8, 1.8, 0.8], color: '#7f8f6a', pot: '#b9b3a7' },
  { id: 'palm', name: 'Palm', shape: 'plant', variant: 'palm', size: [1.1, 2.0, 1.1], color: '#4f7a46', pot: '#b69a6c' },
  { id: 'pothos', name: 'Trailing pothos', shape: 'plant', variant: 'trailing', size: [0.5, 0.55, 0.5], color: '#5c8a4a', pot: '#efede8' },
  { id: 'peperomia', name: 'Peperomia', shape: 'plant', variant: 'peperomia', size: [0.3, 0.3, 0.3], color: '#3f6a3c', pot: '#efede8' },
  { id: 'fern', name: 'Fern', shape: 'plant', variant: 'fern', size: [0.75, 0.6, 0.75], color: '#5f8f45', pot: '#b9b3a7' },
  { id: 'umbrella', name: 'Umbrella plant', shape: 'plant', variant: 'umbrella', size: [0.7, 1.4, 0.7], color: '#4b7a3e', pot: '#34363a' },
  { id: 'hoya', name: 'Hoya australis', shape: 'plant', variant: 'hoya', size: [0.35, 0.6, 0.35], color: '#4f7f45', pot: '#b8664a' },
  { id: 'succulent', name: 'Succulent', shape: 'plant', variant: 'succulent', size: [0.18, 0.16, 0.18], color: '#8aa58a', pot: '#b8664a' },
  { id: 'standdesk', name: 'Standing desk', shape: 'standdesk', size: [1.4, 0.75, 0.7], color: '#c9b79c' },
  { id: 'console', name: 'Low console', shape: 'console', size: [1.6, 0.5, 0.4], color: '#8a6a4f' },
  { id: 'record', name: 'Record player & vinyl', shape: 'record', size: [0.6, 0.62, 0.42], color: '#a07f5f' },
  { id: 'wallshelf', name: 'Wall shelf', shape: 'wallshelf', size: [0.8, 0.04, 0.22], color: '#b39572', lift: 1.4 },
  { id: 'floatshelf', name: 'Floating wall shelf', shape: 'wallshelf', variant: 'floating', size: [0.8, 0.04, 0.22], color: '#b39572', lift: 1.4 },
  { id: 'cshelf', name: 'C-shaped wall shelf', shape: 'wallshelf', variant: 'channel', size: [0.6, 0.18, 0.15], color: '#1e1f22', lift: 1.3 },
  { id: 'wallshelves', name: 'Wall shelves (3)', shape: 'wallshelf', size: [0.9, 0.74, 0.24], color: '#b39572', lift: 1.0 },
  { id: 'wallcab', name: 'Wall cabinet', shape: 'wallcab', size: [0.8, 0.7, 0.35], color: '#e4e1da', lift: 1.45 },
  { id: 'rail', name: 'Clothes rail', shape: 'rail', size: [1.2, 1.6, 0.5], color: '#2f3237' },
  { id: 'railbare', name: 'Clothes rail (empty)', shape: 'rail', variant: 'bare', size: [1.2, 1.6, 0.5], color: '#2f3237' },
  { id: 'mirror', name: 'Mirror', shape: 'mirror', variant: 'rect', size: [0.6, 0.9, 0.03], color: '#2f3237', frame: FRAME, lift: 1.1 },
  { id: 'mirrorround', name: 'Round mirror', shape: 'mirror', variant: 'circle', size: [0.7, 0.7, 0.03], color: '#b0893f', frame: FRAME, lift: 1.2 },
  { id: 'mirrorarch', name: 'Rounded mirror', shape: 'mirror', variant: 'rounded', size: [0.5, 0.8, 0.03], color: '#efede8', frame: FRAME, lift: 1.15 },
  { id: 'mirrorfloor', name: 'Floor mirror', shape: 'mirror', variant: 'rect', size: [0.5, 1.6, 0.03], color: '#2f3237', frame: 0, lift: 0.02 },
  { id: 'picture', name: 'Picture frame', shape: 'picture', size: [0.5, 0.7, 0.03], color: '#2f3237', frame: FRAME, lift: 1.3 },
  { id: 'painting', name: 'Large painting', shape: 'picture', size: [1.2, 0.8, 0.04], color: '#b39572', frame: 0.05, lift: 1.2 },
  { id: 'stove', name: 'Stove with oven', shape: 'stove', size: [0.6, 0.9, 0.62], color: '#c9cbce' },
  { id: 'oven', name: 'Wall oven', shape: 'oven', size: [0.6, 2.1, 0.6], color: '#e4e1da' },
  { id: 'walloven30', name: 'Wall oven, 30″ stainless', shape: 'oven', size: [0.746, 0.591, 0.623], color: '#c9c9c6', ikea: 'own:wall-oven', image: 'models/wall-oven.png' },
  { id: 'microwave', name: 'Microwave', shape: 'microwave', size: [0.5, 0.3, 0.38], color: '#2b2d31', lift: 0.92 },
  { id: 'ricecooker', name: 'Rice cooker', shape: 'ricecooker', size: [0.28, 0.26, 0.3], color: '#f1f1ef', lift: 0.92 },
  // an all-in-one photo printer: scanner lid on top, a tilting touch screen, ink tanks you can see, a print coming out
  { id: 'printer', name: 'Photo printer', shape: 'printer', size: [0.52, 0.17, 0.38], color: '#eceeef', lift: 0.75 },
  // a single-boiler espresso machine: a squared-off head over a narrower body, gauge, portafilter and steam wand
  { id: 'espresso', name: 'Espresso machine', shape: 'espresso', size: [0.26, 0.37, 0.4], color: '#1e1f22', lift: 0.92 },
  // a filter coffee maker: water tank on a column, the filter cone on its arm, a glass jug on the hotplate
  { id: 'coffeemaker', name: 'Filter coffee maker', shape: 'coffeemaker', size: [0.32, 0.36, 0.17], color: '#a9d3b0', lift: 0.92 },
  { id: 'dishwasher', name: 'Dishwasher', shape: 'dishwasher', size: [0.6, 0.85, 0.58], color: '#cfd1d4' },
  { id: 'dishwasher24', name: 'Dishwasher, 24″ stainless', shape: 'dishwasher', size: [0.603, 0.854, 0.625], color: '#c9c9c6', ikea: 'own:dishwasher', image: 'models/dishwasher.png' },
  { id: 'monitor', name: 'Computer monitor', shape: 'monitor', size: [0.62, 0.46, 0.2], color: '#26282c', lift: 0.75 },
  // Apple Studio Display (27-inch) on its tilt-adjustable stand: 62.3 × 47.8 cm, stand 16.8 cm deep
  { id: 'studiodisplay', name: 'Studio Display (27-inch)', shape: 'monitor', variant: 'studio', size: [0.623, 0.478, 0.168], color: '#c9cbce', lift: 0.75 },
  { id: 'monitorwide', name: 'Wide monitor', shape: 'monitor', size: [0.86, 0.48, 0.24], color: '#26282c', lift: 0.75 },
  { id: 'laptop', name: 'Laptop', shape: 'laptop', size: [0.34, 0.23, 0.24], color: '#b9bcc0', lift: 0.75 },
  // a TV standing on its own two V-shaped feet, without a unit under it: tap a console or table to stand it there
  { id: 'standtv', name: 'TV on legs', shape: 'standtv', size: [1.455, 0.925, 0.3], color: '#1f2124' },
  { id: 'walltv', name: 'Wall-mounted TV', shape: 'walltv', size: [1.45, 0.84, 0.05], color: '#1f2124', lift: 1.0 },
  { id: 'bin', name: 'Trash bin', shape: 'bin', size: [0.3, 0.65, 0.3], color: '#b9bcc0' },
  { id: 'binopen', name: 'Open bin', shape: 'bin', variant: 'open', size: [0.28, 0.36, 0.28], color: '#2f3237' },
  { id: 'humidifier', name: 'Humidifier', shape: 'humidifier', size: [0.22, 0.32, 0.22], color: '#f1f1ef', screenOn: true },
  { id: 'aromadiffuser', name: 'Aroma diffuser, frosted cylinder with a warm light', shape: 'humidifier', variant: 'diffuser', size: [0.08, 0.135, 0.08], color: '#f3f2ee', screenOn: true, glow: '#ffcf8a' },
  { id: 'humidglow', name: 'Humidifier with night light (cylinder)', shape: 'humidifier', variant: 'glow', size: [0.2, 0.3, 0.2], color: '#f1f0ec', screenOn: true, glow: '#4fe0bc' },
  { id: 'wallrail', name: 'Wall rail', shape: 'wallrail', size: [0.9, 1.0, 0.3], color: '#2f3237', lift: 0.95, hang: 'clothes' },
  { id: 'towelrail', name: 'Towel rail', shape: 'wallrail', size: [0.6, 0.55, 0.14], color: '#c9cbce', lift: 0.75, hang: 'towels' },
  { id: 'plantrail', name: 'Rail of hanging plants', shape: 'wallrail', size: [1.05, 0.75, 0.3], color: '#2f3237', lift: 1.35, hang: 'plants', variant: 'mixed' },
  { id: 'sink', name: 'Kitchen sink', shape: 'sink', size: [0.8, 0.9, 0.62], color: '#e4e1da', faucet: 'curved' },
  { id: 'fridge', name: 'Fridge', shape: 'fridge', size: [0.7, 1.85, 0.7], color: '#cfd1d4' },
  { id: 'fridgepanel', name: 'Fridge and freezer, behind cabinet doors', shape: 'fridge', variant: 'panel', size: [0.6, 2.1, 0.6], color: '#e4e1da' },
  { id: 'minifridge', name: 'Mini fridge, glass door, stocked', shape: 'fridge', variant: 'beverage', size: [0.48, 0.84, 0.5], color: '#202124', screenOn: true },
  { id: 'washer', name: 'Washing machine', shape: 'washer', size: [0.6, 0.85, 0.6], color: '#f1f1ef' },
  { id: 'dryer', name: 'Dryer', shape: 'dryer', size: [0.6, 0.85, 0.6], color: '#f1f1ef' },
  { id: 'toilet', name: 'Toilet', shape: 'toilet', size: [0.38, 0.78, 0.68], color: '#f4f4f2' },
  { id: 'vanity', name: 'Bathroom sink', shape: 'vanity', size: [0.6, 0.85, 0.46], color: '#d9d4cb' },
  { id: 'basin', name: 'Countertop sink', shape: 'basin', size: [0.5, 0.3, 0.42], color: '#f3f2ef', lift: 0.9 },
  { id: 'projector', name: 'Projector', shape: 'projector', size: [0.14, 0.2, 0.2], color: '#dcdddf' },
  { id: 'vanitycurved', name: 'Bathroom sink, curved tap', shape: 'vanity', size: [0.6, 0.85, 0.46], color: '#d9d4cb', faucet: 'curved' },
  { id: 'bathtub', name: 'Bathtub', shape: 'bathtub', size: [1.7, 0.58, 0.75], color: '#f4f4f2' },
  { id: 'box', name: 'Box', shape: 'box', size: [0.6, 0.6, 0.6], color: '#a0a4ab' },
].map((t) => ({ ...t, shape: t.shape as Shape, size: t.size as [number, number, number], variant: (t as { variant?: Variant }).variant, hang: (t as { hang?: HangStyle }).hang, faucet: (t as { faucet?: FaucetStyle }).faucet, finish: (t as { finish?: Finish }).finish, fabrics: (t as { fabrics?: Fabrics }).fabrics, pile: (t as { pile?: Pile }).pile, frame: (t as { frame?: number }).frame, builtIn: true }));

/** Catalogue entries that put stairs in rather than furniture. */
export const STAIR_ENTRIES: { id: string; name: string; turn?: 'left' | 'right' }[] = [
  { id: 'stairs:straight', name: 'Stairs' },
  { id: 'stairs:right', name: 'Stairs, corner landing (turn right)', turn: 'right' },
  { id: 'stairs:left', name: 'Stairs, corner landing (turn left)', turn: 'left' },
];

let seq = 0;
export const newFurnitureId = () => `f${Date.now().toString(36)}${(seq++).toString(36)}`;

export function placeFurniture(type: FurnitureType, level: number, at: Pt, angle = 0): Furniture {
  const lift = type.lift ?? (MOUNTED.includes(type.shape) ? 1.4 : undefined);
  return {
    id: newFurnitureId(), name: type.name, shape: type.shape, level, at, angle, size: [...type.size], color: type.color,
    ...(type.url ? { url: type.url } : {}), ...(lift ? { lift } : {}),
    ...(type.finish ? { finish: type.finish } : {}), ...(type.top ? { top: { ...type.top } } : {}), ...(type.frontRows ? { frontRows: type.frontRows.map((r) => ({ ...r })) } : {}), ...(type.hinges ? { hinges: [...type.hinges] } : {}), ...(type.shelves ? { shelves: { ...type.shelves } } : {}), ...(type.variant ? { variant: type.variant } : {}), ...(type.seats ? { seats: type.seats } : {}), ...(type.faucet ? { faucet: type.faucet } : {}), ...(type.handle ? { handle: type.handle } : {}), ...(type.hang ? { hang: type.hang } : {}), ...(type.fabrics ? { fabrics: type.fabrics } : {}), ...(type.pot ? { pot: type.pot } : {}), ...(type.pile ? { pile: type.pile } : {}), ...(type.mask ? { mask: type.mask } : {}), ...(type.doors ? { doors: type.doors } : {}), ...(type.rows ? { rows: type.rows } : {}), ...(type.ikea ? { ikea: type.ikea } : {}), ...(type.tinted ? { tinted: true } : {}), ...(type.lie ? { lie: type.lie } : {}), ...(type.roll ? { roll: type.roll } : {}), ...(type.pitch ? { pitch: type.pitch } : {}), ...(type.hinge ? { hinge: type.hinge } : {}),
    ...(type.glow ? { glow: type.glow } : {}), ...(type.fringe ? { fringe: true } : {}), ...(type.frame !== undefined ? { frame: type.frame } : {}), ...(type.art ? { art: type.art } : {}),
    ...(type.screenOn || pieceLight(type) ? { screenOn: true } : {}), ...(type.media ? { media: type.media } : {}), ...(type.light ? { light: type.light } : {}),
    ...(type.glowParts ? { glowParts: [...type.glowParts] } : {}), ...(type.lightColor ? { lightColor: type.lightColor } : {}),
    ...(type.books ? { books: type.books } : {}), ...(type.surface ? { surface: { ...type.surface } } : {}),
    ...(type.shape === 'projector' ? { tilt: PROJECTOR_TILT } : {}),
  };
}

/** Half-extents of a part's own shape before it's turned: [x, y, z]. */
function partHalf(p: Part): [number, number, number] {
  switch (p.kind) {
    case 'box': case 'plate': return [p.s[0] / 2, p.s[1] / 2, p.s[2] / 2];
    case 'ball': return [p.s[0], p.s[1], p.s[2]];
    case 'cyl': return [p.s[0], p.s[1] / 2, p.s[0]];
    case 'lathe': return [p.s[0], p.s[1] / 2, p.s[2]];
    case 'torus': return [p.s[0] + p.s[1], p.s[0] + p.s[1], p.s[1]];
  }
}

const extents = new Map<string, { min: [number, number, number]; max: [number, number, number] }>();
/**
 * The space a piece really takes, in its own frame (front +z, floor y = 0): the box round its parts, which can be
 * well inside its size (a plant's canopy, a rail's clothes, a lamp's shade). Falls back to the size when it has no parts.
 */
export function extent(f: Parameters<typeof furnitureParts>[0] & { lie?: Lie; roll?: number }): Box {
  const laid = f.lie ? layBox(f.lie, uprightExtent(f)) : uprightExtent(f);
  if (!rollOf(f) || f.shape === 'rug') return laid;
  const r = rollBox(f.roll, laid);
  return { min: r.min, max: r.max };
}

/** The space a piece takes standing upright, as made. */
export function uprightExtent(f: Parameters<typeof furnitureParts>[0]): Box {
  const key = JSON.stringify([f.ikea, f.shape, f.size, f.variant, f.frame, f.seats, f.faucet, f.handle, f.hang, f.inches, f.shape === 'plant' ? f.id : 0, f.tilt, f.doors, f.rows, f.hinge, f.opened, f.shape === 'speaker' ? f.pitch : 0, f.shape === 'speaker' || f.shape === 'surround' ? f.swivel : 0, f.fronts, f.shelves, f.frontRows, f.hinges]);
  const hit = extents.get(key);
  if (hit) return hit;
  const [w, h, d] = f.size, min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const p of furnitureParts(f)) {
    const [hx, hy, hz] = partHalf(p), [a, b, c] = p.rot ?? [p.rx ?? 0, 0, 0];
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      // turned as three does (Euler XYZ: x' = Rx·Ry·Rz·x)
      let x = sx * hx, y = sy * hy, z = sz * hz;
      [x, y] = [x * cc - y * sc, x * sc + y * cc];
      [x, z] = [x * cb + z * sb, -x * sb + z * cb];
      [y, z] = [y * ca - z * sa, y * sa + z * ca];
      const q = [p.c[0] + x, p.c[1] + y, p.c[2] + z];
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], q[k]); max[k] = Math.max(max[k], q[k]); }
    }
  }
  const out = min[0] === Infinity
    ? { min: [-w / 2, 0, -d / 2] as [number, number, number], max: [w / 2, h, d / 2] as [number, number, number] }
    // never wider than its size says (a part's own rounding can stick out a hair)
    : { min: [Math.max(min[0], -w / 2 - 0.05), Math.max(0, min[1]), Math.max(min[2], -d / 2 - 0.05)] as [number, number, number], max: [Math.min(max[0], w / 2 + 0.05), max[1], Math.min(max[2], d / 2 + 0.05)] as [number, number, number] };
  if (extents.size > 2000) extents.clear();
  extents.set(key, out);
  return out;
}

/** Footprint corners (world x/z) of the space a piece really takes, pulled in by `inset`, for the plan, hit tests and walls. */
export function footprint(f: Furniture, inset = 0): Pt[] {
  const c = Math.cos(f.angle), s = Math.sin(f.angle), e = extent(f);
  const x0 = Math.min(e.min[0] + inset, -0.005), x1 = Math.max(e.max[0] - inset, 0.005), z0 = Math.min(e.min[2] + inset, -0.005), z1 = Math.max(e.max[2] - inset, 0.005);
  // three's rotation.y: local (x, z) → world (c x + s z, −s x + c z)
  return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [f.at[0] + c * x + s * z, f.at[1] - s * x + c * z] as Pt);
}

export function hitsFurniture(f: Furniture, p: Pt): boolean {
  const c = Math.cos(f.angle), s = Math.sin(f.angle), dx = p[0] - f.at[0], dz = p[1] - f.at[1];
  const x = c * dx - s * dz, z = s * dx + c * dz, e = extent(f);
  return x >= e.min[0] && x <= e.max[0] && z >= e.min[2] && z <= e.max[2];
}

/** A part of a piece, in its own frame (front faces +z, floor at y = 0): a box or a cylinder. */
export interface Part {
  /** a plate is a flat slab with rounded corners (`corner`), drawn face-on to the front */
  kind: 'box' | 'cyl' | 'ball' | 'plate' | 'lathe' | 'torus';
  /** lathes: [radius 0..1, height 0..1] from the bottom up, spun round; `s` is [half-width, height, half-depth] */
  profile?: [number, number][];
  /** lathes and plate holes: how square the outline is (2 = round, 4+ = a rounded square) */
  sq?: number;
  /** plates: a hole through it, [half-width, half-height, squareness], centred at `holeAt` on its face */
  hole?: [number, number, number];
  holeAt?: [number, number];
  /** chrome (taps, handles) */
  metal?: boolean;
  /** where a humidifier's mist comes out */
  fog?: boolean;
  /** frosted, lit from inside in the piece's `glow` colour (a glowing humidifier's tank) */
  shine?: boolean;
  /** keeps the piece's colour when it has a finish (a standing desk's frame under a wooden top) */
  base?: boolean;
  /** a textile (duvet, pillows, a cushion's cover): takes that textile's colour and pattern; `face` is where a picture goes */
  fabric?: FabricPart;
  face?: 'top' | 'front';
  /** a colour of its own (towels, leaves on a rail), unless the piece's second colour (`pot`) is set */
  color?: string;
  c: [number, number, number];
  s: [number, number, number];
  tone: number;
  /** turn about x (a cylinder facing front) */
  rx?: number;
  /** turned about x, y and z (leaves, fronds) */
  rot?: [number, number, number];
  /** a box with its edges rounded off this much (cushions, mattresses) */
  round?: number;
  /** upholstery or leaves: keeps the piece's colour whatever its finish */
  soft?: boolean;
  /** a plant's pot: takes the pot colour */
  pot?: boolean;
  /** plates: corner radius, m (half the shorter side makes it round) */
  corner?: number;
  /** mirror glass */
  mirror?: boolean;
  /** the picture in a frame */
  art?: boolean;
  /** a board's face: takes the board's surface (cork, pegboard, brick…) */
  surface?: boolean;
  /** glass, a cooktop or a display: dark and glossy whatever the piece's colour */
  dark?: boolean;
  /** a device's screen (a plate facing front): dark glass when off, lit with its picture when on */
  screen?: boolean;
  /** a pane of glass, clear or frosted */
  glass?: GlassKind;
  /** cloth, for its fine detail: woven upholstery, a garment (folds, creases, seams), a terry towel, or a stuffed
   *  toy's (soft minky pile unless another fabric is picked) */
  cloth?: 'weave' | 'garment' | 'towel' | 'plush';
  /** balls: drawn as this soft shape instead (shapes melted together, see blob.ts), `c` and `s` being the box it fits in */
  blob?: BlobSpec;
  /** a pillow, puffed unevenly with creases to its corners (lathes) */
  plush?: boolean;
  /** a pillow drawn with the sculpted pillow model (when it has loaded) instead of its lathe */
  model?: 'pillow';
  /** a pillow's piped seam: left out when the sculpted pillow (which has its own seam) is drawn */
  seam?: boolean;
  /** a projector's lens: glows when it's on */
  lens?: boolean;
  /** an LED strip (a drinks fridge's light): glows, and lights round it, when the piece is on */
  led?: boolean;
  /** a lamp's shade: glows when the lamp is on */
  shade?: boolean;
  /** plates: cut to this outline ([x, y], m, round `c`) instead of a rounded rectangle; `s` is its box */
  outline?: [number, number][];
  /** plates cut to an outline: round holes through them, [x, y, radius] */
  holes?: [number, number, number][];
  /** the picture: cut to the see-through parts of it (a die-cut sticker) */
  cut?: boolean;
  /** a small light that's always on (a router's status lights), this colour */
  lit?: string;
  /** a cooktop's burner: glows red while the piece is on, dark glass when it's off */
  heat?: boolean;
  /** cabinets: part of door `door` (left to right), which can open or come off */
  door?: number;
  /** cabinets: door `door` is a drawer, which pulls out */
  drawer?: boolean;
  /** cabinets: the solid carcass behind the doors, drawn hollow with shelves when a door isn't shut */
  body?: boolean;
  /** the countertop, which can have its own colour and finish (Furniture.top) */
  worktop?: boolean;
}

/** Taps: a straight spout, or a gooseneck curving over. */
export type FaucetStyle = 'straight' | 'curved';
/** Cabinet and appliance doors: round knobs, bar pulls, or nothing (push to open). */
export type HandleStyle = 'knob' | 'pull' | 'none';
/** What hangs from a wall rail. */
export type HangStyle = 'clothes' | 'towels' | 'plants' | 'none';
export const FAUCETS: Record<FaucetStyle, string> = { straight: 'Straight', curved: 'Curved' };
export const HANDLES: Record<HandleStyle, string> = { knob: 'Knobs', pull: 'Pulls', none: 'None' };
export const HANGS: Record<HangStyle, string> = { clothes: 'Clothes', towels: 'Towels', plants: 'Plants', none: 'Nothing' };

/** How far a wall rail's depth goes past its bar: clothes hang across the bar, so it sits in the middle. */
const RAIL_BACK: Record<HangStyle, number> = { clothes: 0, towels: 0.04, plants: 0.08, none: 0.015 };
export const RAIL_REACH = { min: 0.03, max: 0.6 };
/** How far a wall rail's bar stands out from the wall, m (to its middle). */
export function railReach(f: Pick<Furniture, 'hang' | 'size' | 'reach'>): number {
  const d = f.size[2];
  if (f.reach !== undefined) return Math.max(0.01, Math.min(f.reach, d - 0.005));
  return (f.hang ?? 'clothes') === 'clothes' ? d / 2 : Math.min(0.07, d * 0.6);
}
/**
 * A wall rail with its bar `reach` out from the wall: its depth grows or shrinks to fit what hangs on it (clothes
 * across the bar both ways), and it moves so its back stays on the wall.
 */
export function railAt(f: Pick<Furniture, 'hang' | 'size' | 'at' | 'angle'>, reach: number): Pick<Furniture, 'reach' | 'size' | 'at'> {
  const r = Math.round(Math.max(RAIL_REACH.min, Math.min(RAIL_REACH.max, reach)) * 1000) / 1000;
  const hang = f.hang ?? 'clothes', [w, h, d] = f.size;
  const nd = Math.round((hang === 'clothes' ? 2 * r : r + RAIL_BACK[hang]) * 1000) / 1000, half = (nd - d) / 2;
  // the front faces local +z, which is world (sin a, cos a)
  return { reach: r, size: [w, h, nd], at: [f.at[0] + Math.sin(f.angle) * half, f.at[1] + Math.cos(f.angle) * half] };
}
/** Which plants hang from a wall rail (kept as the rail's variant): one kind in every pot, or a different one in each. */
export type HangPlant = 'trailing' | 'pearls' | 'fern' | 'spider' | 'hoya' | 'mixed';
export const HANG_PLANTS: Record<HangPlant, string> = { mixed: 'Mixed', trailing: 'Pothos', pearls: 'String of pearls', fern: 'Boston fern', spider: 'Spider plant', hoya: 'Hoya' };
const MIX: Exclude<HangPlant, 'mixed'>[] = ['trailing', 'fern', 'pearls', 'hoya', 'spider'];
/** Pieces with a tap, and pieces with doors or drawers (and the handle they come with). */
export const TAPPED: Shape[] = ['sink', 'vanity', 'basin'];
export const HANDLED: Partial<Record<Shape, HandleStyle>> = {
  cabinet: 'pull', wallcab: 'pull', drawers: 'knob', console: 'knob', sink: 'pull', vanity: 'pull', counter: 'pull',
  fridge: 'pull', dishwasher: 'pull', oven: 'pull', stove: 'pull', microwave: 'pull', tv: 'pull', glasspanel: 'none',
};
/** Pieces that switch on: screens and lamps light up, a humidifier mists. */
export const powered = (f: Pick<Furniture, 'shape' | 'size'> & { variant?: Variant; light?: PieceLight; ikea?: string }) => f.shape === 'humidifier' || !!pieceLight(f) || furnitureParts(f).some((p) => p.screen || p.led || p.heat);

/** Simple parts that read as the piece; `tone` darkens (<1) or lightens (>1) its colour. */
type PartsOf = Pick<Furniture, 'shape' | 'size'> & { surface?: WallLook; books?: number; wedge?: [number, number]; corner?: number; variant?: Variant; frame?: number; seats?: number; name?: string; faucet?: FaucetStyle; handle?: HandleStyle; hang?: HangStyle; inches?: string; id?: string; pile?: Pile; tilt?: number; doors?: number; rows?: number; ikea?: string; hinge?: Hinge; opened?: FridgeDoor[]; art?: string; pitch?: number; swivel?: number; fronts?: Front[]; shelves?: ShelfLayout; frontRows?: FrontRow[]; hinges?: (Hinge | null)[] };
export function furnitureParts(f: PartsOf): Part[] {
  // an IKEA product is drawn with its own model, filling its size
  if (f.ikea) return [];
  const laid = laidFronts(shapeParts(f), f);
  const parts = anyFrontAjar(f) && TOP_HUNG.includes(f.shape) ? withFronts(laid, f.fronts!, hungOf(f), shelved(f.shape), f.shelves) : laid;
  // covered in a material (plywood, wallpaper, shiplap…): every plain part takes it; a board only on its face
  return f.surface && f.shape !== 'board' ? parts.map((p) => (coverable(p) ? { ...p, surface: true } : p)) : parts;
}

/**
 * Whether a part takes the material a piece is covered in: its body, not its textiles, screens, pictures, glass,
 * chrome, lights, leaves, pots or the frame kept in the piece's colour, nor curved shells (bowls, basins).
 */
export function coverable(p: Part): boolean {
  return !(p.fabric || p.screen || p.art || p.mirror || p.glass || p.metal || p.lit || p.led || p.shine || p.heat || p.dark || p.lens
    || p.cloth || p.soft || p.pot || p.color || p.base || p.blob || p.kind === 'lathe' || p.kind === 'torus');
}

/** The rows of a cabinet's fronts, as drawn: its own, or one row of its doors. */
export function frontRowsOf(f: { shape: Shape; size: [number, number, number]; doors?: number; frontRows?: FrontRow[] }): FrontRow[] {
  return f.frontRows?.length ? f.frontRows : [{ kind: 'doors', n: doorsOf(f) }];
}

/** Each front, numbered row by row from the top and left to right: a door or a drawer, its row and its place in it. */
export function frontList(f: { shape: Shape; size: [number, number, number]; doors?: number; frontRows?: FrontRow[] }): { kind: 'door' | 'drawer'; row: number; col: number; n: number }[] {
  return frontRowsOf(f).flatMap((r, row) => Array.from({ length: r.n }, (_, col) => ({ kind: r.kind === 'drawers' ? 'drawer' as const : 'door' as const, row, col, n: r.n })));
}

/** Where door `k` of a row of `n` hangs unless set: away from its handle (pairs meet in the middle), or from the top. */
export const defaultHinge = (n: number, k: number, top: boolean): Hinge => (top ? 'top' : handleSide(n, k) > 0 ? 'left' : 'right');

/** How each door hangs, by its number (a drawer: none). */
function hungOf(f: PartsOf): (k: number, left: boolean) => Hinge {
  return (k, left) => f.hinges?.[k] ?? (f.hinge === 'top' ? 'top' : left ? 'left' : 'right');
}

/** How each front hangs as drawn, by its number: a door's hinge (its own, or away from its handle), or 'drawer'. */
export function frontKinds(f: PartsOf): (Hinge | 'drawer')[] {
  const parts = laidFronts(shapeParts(f), f), { ks, hingeLeft } = doorHinges(parts), hung = hungOf(f), drawers = new Set(parts.filter((p) => p.drawer).map((p) => p.door!));
  return ks.map((k) => (drawers.has(k) ? 'drawer' : hung(k, hingeLeft.get(k)!)));
}

/** Door `k` of `n` hung `to` (null: as it would be), the rest as they were (unset when none is set). */
export function setHinge(hinges: (Hinge | null)[] | undefined, n: number, k: number, to: Hinge | null): (Hinge | null)[] | undefined {
  const next = Array.from({ length: n }, (_, i) => (i === k ? to : hinges?.[i] ?? null));
  return next.some(Boolean) ? next : undefined;
}

/** A gap between fronts, m. */
const FRONT_GAP = 0.006;

/**
 * A cabinet's fronts laid out afresh, in the space its own doors took: rows of doors or drawers, each door with its
 * handle by its free edge (away from its hinge), each drawer with its pull across its top. Unchanged unless the
 * cabinet has rows of its own or a door hung its own way.
 */
function laidFronts(parts: Part[], f: PartsOf): Part[] {
  if (!TOP_HUNG.includes(f.shape) || (!f.frontRows?.length && !f.hinges?.some(Boolean))) return parts;
  const slabs = [...doorHinges(parts).slab.values()];
  if (!slabs.length) return parts;
  const g = FRONT_GAP, ref = slabs[0];
  const x0 = Math.min(...slabs.map((p) => p.c[0] - p.s[0] / 2)) - g / 2, x1 = Math.max(...slabs.map((p) => p.c[0] + p.s[0] / 2)) + g / 2;
  const y0 = Math.min(...slabs.map((p) => p.c[1] - p.s[1] / 2)), y1 = Math.max(...slabs.map((p) => p.c[1] + p.s[1] / 2));
  const zc = ref.c[2], t = ref.s[2], face = zc + t / 2, hs = f.handle ?? HANDLED[f.shape] ?? 'pull';
  const rows = frontRowsOf(f), total = rows.reduce((a, r) => a + rowSize(r), 0), H = y1 - y0;
  const out = parts.filter((p) => p.door === undefined);
  let top = y1, k = 0;
  rows.forEach((r, ri) => {
    const rh = (H * rowSize(r)) / total, ra = top - rh, rb = top;
    // a gap between rows, none at the outer edges (the doors' own space already allows for them)
    const ya = ra + (ri === rows.length - 1 ? 0 : g / 2), yb = rb - (ri === 0 ? 0 : g / 2), cy = (ya + yb) / 2, fh = yb - ya;
    const cw = (x1 - x0) / r.n;
    for (let i = 0; i < r.n; i++, k++) {
      const cx = x0 + cw * (i + 0.5), fw = cw - g;
      const slab: Part = { ...ref, c: [cx, cy, zc], s: [fw, fh, t], door: undefined };
      if (r.kind === 'drawers') {
        const pull = grip(hs, cx, yb - Math.min(0.05, fh * 0.3), face, false, Math.min(0.3, fw * 0.5));
        out.push(...[slab, ...pull].map((p) => ({ ...p, door: k, drawer: true })));
        continue;
      }
      const hinge = f.hinges?.[k] ?? defaultHinge(r.n, i, f.hinge === 'top');
      let handle: Part[];
      if (hinge === 'top') handle = grip(hs, cx, ya + Math.min(0.05, fh * 0.3), face, false, Math.min(0.3, fw * 0.6));
      else {
        const hx = cx + (hinge === 'left' ? 1 : -1) * (fw / 2 - Math.min(0.045, fw * 0.25)), len = Math.min(0.3, fh * 0.3);
        // a base unit's handle near its top, a wall unit's near its bottom, a tall one's at about hand height
        const low = f.shape === 'wallcab', base = f.shape === 'counter' || f.shape === 'sink' || f.shape === 'vanity';
        const gy = low ? ya + len / 2 + 0.04 : base ? yb - len / 2 - 0.04 : Math.min(cy, Math.max(ya + len / 2 + 0.04, 1.05));
        handle = grip(hs, hx, gy, face, true, len);
      }
      out.push(...[slab, ...handle].map((p) => ({ ...p, door: k })));
    }
    top = ra;
  });
  return out;
}

/** Part of door `k`: its front and its handle. */
const ofDoor = (k: number, ps: Part[]): Part[] => ps.map((p) => ({ ...p, door: k }));

/**
 * A cabinet with some doors open or off: those doors swung out on their hinges (or up, hung from the top) or gone,
 * and the carcass drawn hollow, with a divider between each pair of doors and shelves inside.
 */
export function withFronts(parts: Part[], fronts: Front[], hung: boolean | ((k: number, left: boolean) => Hinge), shelves: boolean, layout?: ShelfLayout): Part[] {
  const { slab, ks, hingeLeft } = doorHinges(parts);
  const hingeOf = typeof hung === 'function' ? hung : (_k: number, left: boolean): Hinge => (hung ? 'top' : left ? 'left' : 'right');
  const drawers = new Set(parts.filter((p) => p.drawer).map((p) => p.door!));
  const kinds = ks.map((k) => (drawers.has(k) ? 'drawer' as const : hingeOf(k, hingeLeft.get(k)!)));
  const body = parts.find((p) => p.body), out: Part[] = [];
  // how far a drawer pulls out, and how deep its box is
  const deep = body ? body.s[2] - 0.05 : 0.4, pull = deep * 0.7;
  for (const p of parts) {
    if (p.body) { out.push(...hollowCarcass(p, ks.map((k) => slab.get(k)!), kinds, shelves, layout)); continue; }
    if (p.door === undefined) { out.push(p); continue; }
    const st = fronts[p.door] ?? 'shut', d = slab.get(p.door)!, kind = kinds[ks.indexOf(p.door)];
    if (st === 'off') continue;
    if (st === 'shut') { out.push(p); continue; }
    const zb = d.c[2] - d.s[2] / 2;
    if (kind === 'drawer') {
      out.push({ ...p, c: [p.c[0], p.c[1], p.c[2] + pull] });
      // its box behind the front: a bottom, two sides and a back
      if (p === d) {
        const bt = 0.012, hh = d.s[1] * 0.7, w = d.s[0] - 0.05, z1 = zb + pull, z0 = z1 - deep, zm = (z0 + z1) / 2, yb = d.c[1] - d.s[1] / 2 + 0.02;
        const side = (c: [number, number, number], sz: [number, number, number]): Part => ({ kind: 'box', c, s: sz, tone: (body?.tone ?? 1) * 0.95, door: p.door, drawer: true });
        out.push(side([d.c[0], yb + bt / 2, zm], [w, bt, deep]), side([d.c[0] - w / 2 + bt / 2, yb + hh / 2, zm], [bt, hh, deep]), side([d.c[0] + w / 2 - bt / 2, yb + hh / 2, zm], [bt, hh, deep]), side([d.c[0], yb + hh / 2, z0 + bt / 2], [w, hh, bt]));
      }
    } else if (kind === 'top') out.push(turnAbout(p, [d.c[0], d.c[1] + d.s[1] / 2, zb], -FLAP_LIFT, 0));
    else {
      const left = kind === 'left';
      out.push(turnAbout(p, [d.c[0] + (left ? -1 : 1) * d.s[0] / 2, d.c[1], zb], 0, left ? -FRONT_SWING : FRONT_SWING));
    }
  }
  return out;
}

/** Each door's front (its biggest slab) and which side it's hinged on: the edge away from its handle (none: the outer edge). */
function doorHinges(parts: Part[]) {
  const slab = new Map<number, Part>(), grips = new Map<number, number[]>();
  for (const p of parts) {
    if (p.door === undefined) continue;
    const s = slab.get(p.door);
    if (p.kind === 'box' && (!s || p.s[0] * p.s[1] > s.s[0] * s.s[1])) { if (s) grips.set(p.door, [...(grips.get(p.door) ?? []), s.c[0]]); slab.set(p.door, p); }
    else grips.set(p.door, [...(grips.get(p.door) ?? []), p.c[0]]);
  }
  const ks = [...slab.keys()].sort((a, b) => a - b);
  // the hinge is on the edge away from the handle (no handle: the outer edge)
  const hingeLeft = new Map(ks.map((k) => {
    const d = slab.get(k)!, g = grips.get(k);
    const at = g?.length ? g.reduce((a, b) => a + b, 0) / g.length - d.c[0] : -d.c[0];
    return [k, Math.abs(at) < 1e-4 ? d.c[0] <= 0 : at > 0] as const;
  }));
  return { slab, ks, hingeLeft };
}

type FrontKind = Hinge | 'drawer';
/** Is there a divider where fronts i and i + 1 meet? Not between a pair of doors opening from the middle, unless asked. */
const dividedAt = (kinds: FrontKind[], i: number, split?: boolean) => !!split || !(kinds[i] === 'left' && kinds[i + 1] === 'right');

/** Shelves a cabinet's inside height takes unless set: about one every 35 cm. */
const autoShelves = (inner: number) => (inner < 0.3 ? 0 : Math.max(1, Math.round(inner / 0.35) - 1));

/** The rows and columns a cabinet's inside is divided into, as drawn (its own layout, or by its height and doors). */
export function shelfGrid(f: PartsOf & { shelves?: ShelfLayout }): { rows: number; cols: number; pairs: number } {
  const parts = laidFronts(shapeParts(f), f), body = parts.find((p) => p.body);
  const { slab, ks, hingeLeft } = doorHinges(parts), hung = hungOf(f), drawers = new Set(parts.filter((p) => p.drawer).map((p) => p.door!));
  const kinds = ks.map((k): FrontKind => (drawers.has(k) ? 'drawer' : hung(k, hingeLeft.get(k)!)));
  // the tallest row of doors sets the shelves it gets unless asked
  const rows = rowsOf(ks.map((k) => slab.get(k)!)), doorRows = rows.filter((r) => r.some((i) => kinds[i] !== 'drawer'));
  const inner = doorRows.length ? Math.max(...doorRows.map((r) => slab.get(ks[r[0]])!.s[1])) - 0.016 : (body?.s[1] ?? f.size[1]) - 2 * 0.016;
  let pairs = 0, cuts = 0;
  for (const r of rows) for (let j = 0; j < r.length - 1; j++) { const sub = r.map((i) => kinds[i]); if (!dividedAt(sub, j)) pairs++; if (dividedAt(sub, j, f.shelves?.split)) cuts++; }
  return { rows: f.shelves?.rows ?? autoShelves(inner) + 1, cols: f.shelves?.cols ?? (rows.length > 1 ? 1 : cuts + 1), pairs };
}

/** Fronts grouped into rows (by their height), each row's indexes left to right, top row first. */
function rowsOf(doors: Part[]): number[][] {
  const rows: number[][] = [];
  doors.map((_, i) => i).sort((a, b) => doors[b].c[1] - doors[a].c[1] || doors[a].c[0] - doors[b].c[0]).forEach((i) => {
    const r = rows.find((x) => Math.abs(doors[x[0]].c[1] - doors[i].c[1]) < 1e-3);
    if (r) r.push(i); else rows.push([i]);
  });
  for (const r of rows) r.sort((a, b) => doors[a].c[0] - doors[b].c[0]);
  return rows;
}

/** A solid carcass box as panels (back, sides, top and bottom), a shelf between rows of fronts, dividers between bays and shelves in them. */
function hollowCarcass(b: Part, doors: Part[], kinds: FrontKind[], shelves: boolean, layout?: ShelfLayout): Part[] {
  const t = 0.016, [cx, cy, cz] = b.c, [sx, sy, sz] = b.s, x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2;
  const panel = (c: [number, number, number], s: [number, number, number], tone = b.tone): Part => ({ ...b, c, s, tone, round: undefined, body: undefined });
  const out: Part[] = [
    panel([cx, cy, z0 + t / 2], [sx, sy, t], b.tone * 0.9),
    panel([x0 + t / 2, cy, cz], [t, sy, sz]), panel([x1 - t / 2, cy, cz], [t, sy, sz]),
    panel([cx, y0 + t / 2, cz], [sx, t, sz]), panel([cx, y1 - t / 2, cz], [sx, t, sz]),
  ];
  const rows = rowsOf(doors), wide = sx - 2 * t;
  // each row's span: between the shelves at the joins of rows (the carcass's top and bottom at the ends)
  const joins = rows.slice(1).map((r, i) => (doors[r[0]].c[1] + doors[r[0]].s[1] / 2 + doors[rows[i][0]].c[1] - doors[rows[i][0]].s[1] / 2) / 2);
  for (const y of joins) if (y > y0 + t && y < y1 - t) out.push(panel([cx, y, cz], [wide, t, sz - t]));
  rows.forEach((r, ri) => {
    const top = ri === 0 ? y1 - t : joins[ri - 1] - t / 2, bot = ri === rows.length - 1 ? y0 + t : joins[ri] + t / 2, rh = top - bot, my = (top + bot) / 2;
    const drawerRow = r.every((i) => kinds[i] === 'drawer');
    // dividers: evenly spaced for the columns asked for (one row only); else where two fronts meet, unless they're
    // a pair of doors opening from the middle and no divider is asked for between them
    if (layout?.cols && rows.length === 1) for (let i = 1; i < layout.cols; i++) out.push(panel([x0 + t + (wide * i) / layout.cols, my, cz], [t, rh, sz - t]));
    else for (let j = 0; j < r.length - 1; j++) {
      if (!dividedAt(r.map((i) => kinds[i]), j, layout?.split)) continue;
      const a = doors[r[j]], c = doors[r[j + 1]], x = (a.c[0] + a.s[0] / 2 + c.c[0] - c.s[0] / 2) / 2;
      if (x > x0 + t && x < x1 - t) out.push(panel([x, my, cz], [t, rh, sz - t]));
    }
    if (drawerRow || !shelves) return;
    const n = layout?.rows ? layout.rows - 1 : autoShelves(rh);
    for (let i = 1; i <= n; i++) out.push(panel([cx, bot + (rh * i) / (n + 1), cz + 0.005], [wide, t, sz - t - 0.02], b.tone * 0.97));
  });
  return out;
}

function shapeParts(f: PartsOf): Part[] {
  const [w, h, d] = f.size, box = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, tone = 1): Part => ({ kind: 'box', c: [cx, cy, cz], s: [sx, sy, sz], tone });
  /** a soft, rounded box */
  const pad = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, tone = 1, round = 0.05): Part => ({ ...box(cx, cy, cz, sx, sy, sz, tone), round, soft: true, cloth: 'weave' });
  const legs = (top: number, inset = 0.05, t = 0.05, tone = 0.7) =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => box(sx * (w / 2 - inset - t / 2), top / 2, sz * (d / 2 - inset - t / 2), t, top, t, tone));
  const hs = f.handle ?? HANDLED[f.shape] ?? 'pull';
  /** A door's grip: by its free edge as given, or, on a door hung from the top, across its bottom edge (`bottom` up, `dw` wide). */
  const doorGrip = (x: number, y: number, z: number, vertical: boolean, len: number, bottom: number, cx: number, dw: number) =>
    f.hinge === 'top' && TOP_HUNG.includes(f.shape) ? grip(hs, cx, bottom + 0.05, z, false, Math.min(0.3, dw * 0.6)) : grip(hs, x, y, z, vertical, len);
  switch (f.shape) {
    case 'sofa':
    case 'armchair': {
      const arm = Math.min(0.2, w * 0.15), seat = h * 0.5, back = Math.min(0.25, d * 0.28), leg = 0.08;
      const n = f.shape === 'armchair' ? 1 : sofaSeats(f), cw = (w - 2 * arm - 0.02) / n;
      const parts: Part[] = [
        ...legs(leg, 0.06, 0.04, 0.5),
        pad(0, leg + (seat - leg) / 2, 0, w, seat - leg, d, 0.9, 0.04),
        pad(0, h / 2 + seat / 4, -d / 2 + back / 2, w, h - seat / 2, back, 1, 0.08),
        pad(-w / 2 + arm / 2, (h * 0.7 + leg) / 2, 0, arm, h * 0.7 - leg, d, 1, 0.07),
        pad(w / 2 - arm / 2, (h * 0.7 + leg) / 2, 0, arm, h * 0.7 - leg, d, 1, 0.07),
      ];
      for (let k = 0; k < n; k++) {
        const x = -w / 2 + arm + 0.01 + cw * (k + 0.5);
        parts.push(pad(x, seat + 0.065, back / 2, cw - 0.015, 0.13, d - back - 0.04, 1.1, 0.06));
        parts.push(pad(x, seat + 0.13 + (h - seat - 0.13) / 2, -d / 2 + back + 0.07, cw - 0.03, h - seat - 0.15, 0.14, 1.12, 0.07));
      }
      return parts;
    }
    case 'sectional': {
      // a sofa across the back with a chaise running forward on the right
      const arm = Math.min(0.2, w * 0.08), seat = h * 0.5, back = Math.min(0.25, d * 0.18), mainD = Math.min(1.0, d * 0.6), chaise = Math.min(0.95, w * 0.35), leg = 0.08;
      const mz = -d / 2 + mainD / 2;
      return [
        box(-w / 2 + 0.1, leg / 2, -d / 2 + 0.1, 0.04, leg, 0.04, 0.5), box(w / 2 - 0.1, leg / 2, -d / 2 + 0.1, 0.04, leg, 0.04, 0.5),
        box(-w / 2 + 0.1, leg / 2, mz + mainD / 2 - 0.1, 0.04, leg, 0.04, 0.5), box(w / 2 - 0.1, leg / 2, d / 2 - 0.1, 0.04, leg, 0.04, 0.5),
        pad(-chaise / 2, leg + (seat - leg) / 2, mz, w - chaise, seat - leg, mainD, 0.9, 0.04),
        pad(w / 2 - chaise / 2, leg + (seat - leg) / 2, 0, chaise, seat - leg, d, 0.9, 0.04),
        pad(0, h / 2 + seat / 4, -d / 2 + back / 2, w, h - seat / 2, back, 1, 0.08),
        pad(-w / 2 + arm / 2, (h * 0.7 + leg) / 2, mz, arm, h * 0.7 - leg, mainD, 1, 0.07),
        pad(w / 2 - arm / 2, (h * 0.7 + leg) / 2, 0, arm, h * 0.7 - leg, d, 1, 0.07),
        pad(-chaise / 2, seat + 0.065, mz + back / 2, w - chaise - arm - 0.02, 0.13, mainD - back - 0.04, 1.1, 0.06),
        pad(w / 2 - chaise / 2 - arm / 2, seat + 0.065, back / 2, chaise - arm - 0.02, 0.13, d - back - 0.04, 1.1, 0.06),
      ];
    }
    case 'stool':
      return [box(0, h - 0.04, 0, w, 0.08, d, 1.05), ...legs(h - 0.08, 0.03, 0.035)];
    case 'bench':
      return [box(0, h - 0.03, 0, w, 0.06, d), ...legs(h - 0.06, 0.06, 0.05)];
    case 'lamp': {
      const shade = Math.min(0.4, h * 0.3), r = Math.max(w, d) / 2;
      return [
        { kind: 'cyl', c: [0, 0.015, 0], s: [r * 0.6, 0.03, r * 0.6], tone: 0.5 },
        { kind: 'cyl', c: [0, (h - shade) / 2, 0], s: [0.012, h - shade, 0.012], tone: 0.5 },
        { kind: 'cyl', c: [0, h - shade / 2, 0], s: [r, shade, r], tone: 1.3, shade: true },
      ];
    }
    case 'bed': {
      // the frame and headboard take the piece's colour and finish; the mattress is white; the duvet and the
      // pillows are textiles of their own (each its own colour, pattern or picture)
      const platform = f.variant === 'platform', frame = platform ? platformBed(w, h, d) : undefined;
      const base = frame ? frame.top : h * 0.55, z0 = -d / 2 + (frame ? 0.1 : 0.06), n = w < 1.2 ? 1 : 2, pw = Math.min(0.68, (w - 0.16) / n - 0.04);
      const mw = frame ? w - 0.09 : w - 0.04, md = frame ? d - 0.2 : d - 0.08, mz = frame ? 0.02 : 0.02;
      const dz = -d / 2 + (frame ? 0.6 : 0.55), dd = (frame ? mz + md / 2 + 0.03 : d / 2 + 0.03) - dz;
      const parts: Part[] = [
        ...(frame ? frame.parts : [
          box(0, base / 2, 0, w, base, d, 0.8),
          // headboard: about 40 cm above the mattress
          box(0, (h + 0.4) / 2, -d / 2 + 0.03, w + 0.04, h + 0.4, 0.06, 0.7),
        ]),
        { ...pad(0, base + (h - base) / 2, mz, mw, h - base, md, 1, 0.07), color: '#f1efe9' },
        // the duvet: over the mattress from below the pillows to the foot, hanging a little down the sides, its top turned back
        { ...pad(0, (h + 0.045 + base * 0.95) / 2, dz + dd / 2, mw + 0.07, h + 0.045 - base * 0.95, dd, 1, 0.05), fabric: 'duvet', face: 'top' },
        { ...pad(0, h + 0.05, dz + 0.06, mw + 0.06, 0.05, 0.16, 0.94, 0.025), fabric: 'duvet' },
      ];
      for (let k = 0; k < n; k++) {
        const x = n === 1 ? 0 : (k ? 1 : -1) * (pw / 2 + 0.03);
        // propped a little against the headboard: the back edge raised, the front edge resting on the mattress
        const pl: Part = { ...pillow(x, h + 0.08, z0 + 0.2, pw, 0.15, 0.4), rot: [PILLOW_PROP, 0, 0], fabric: 'pillows', face: 'top' };
        parts.push(pl, { ...piping(pl), face: undefined });
      }
      return parts;
    }
    case 'cushion': {
      // a throw pillow standing up: plump in the middle, pinched thin at its seam all round
      const pl: Part = { ...pillow(0, h / 2, 0, w, Math.min(d, 0.2), h), rot: [Math.PI / 2, 0, 0], fabric: 'cushion', face: 'top' };
      return [pl, { ...piping(pl), face: undefined }];
    }
    case 'table':
    case 'desk':
      return [box(0, h - 0.02, 0, w, 0.04, d), ...legs(h - 0.04)];
    case 'chair':
      return [box(0, h * 0.53, 0, w, 0.04, d), ...legs(h * 0.51, 0.02, 0.035), box(0, h * 0.78, -d / 2 + 0.03, w, h * 0.45, 0.04)];
    case 'cabinet': {
      // a plinth, the carcass, and one or two doors with their handles where they meet
      const doors = doorsOf(f), dw = w / doors, base = 0.08, gy = Math.min(base + (h - base) * 0.5, 1.05);
      const parts: Part[] = [box(0, base / 2, 0, w - 0.04, base, d - 0.04, 0.6), { ...box(0, base + (h - base) / 2, -0.01, w, h - base, d - 0.02), round: 0.008, body: true }];
      for (let k = 0; k < doors; k++) {
        const cx = -w / 2 + dw * (k + 0.5), hx = handleSide(doors, k) * (dw / 2 - Math.min(0.05, dw * 0.25));
        parts.push(...ofDoor(k, [box(cx, base + (h - base) / 2, d / 2 - 0.007, dw - 0.006, h - base - 0.006, 0.014, 1.04), ...doorGrip(cx + hx, gy, d / 2, true, Math.min(0.3, h * 0.2), base, cx, dw)]));
      }
      return parts;
    }
    case 'shelf': {
      const n = Math.max(2, Math.round(h / 0.35)), parts = [box(-w / 2 + 0.01, h / 2, 0, 0.02, h, d), box(w / 2 - 0.01, h / 2, 0, 0.02, h, d), box(0, h / 2, -d / 2 + 0.005, w, h, 0.01, 0.85)];
      for (let k = 0; k <= n; k++) parts.push(box(0, Math.min(h - 0.01, (h * k) / n + 0.01), 0, w, 0.02, d));
      return parts;
    }
    case 'tv': {
      // a stand with a TV on it
      // the TV is a picked size, or fits the stand (up to a 65″)
      const zs = SCREEN_SIZES.tv!.find((x) => x.key === f.inches), area = zs && screenArea(zs);
      const tw = area ? area[0] + 0.02 : Math.min(w * 0.85, 1.45), th = area ? area[1] + 0.02 : 0.84, z = -d / 2 + 0.1;
      return [
        { ...box(0, h / 2, 0, w, h, d), body: true },
        // its doors, each a little proud with its handle near where it meets its neighbour
        ...Array.from({ length: doorsOf(f) }, (_, k) => {
          const n = doorsOf(f), dw = w / n, cx = -w / 2 + dw * (k + 0.5), hx = handleSide(n, k) * (dw / 2 - Math.min(0.05, dw * 0.25));
          return ofDoor(k, [box(cx, h / 2, d / 2 + 0.003, dw - 0.006, h - 0.04, 0.006, 1.03), ...doorGrip(cx + hx, h / 2, d / 2 + 0.006, true, Math.min(0.2, h * 0.4), 0.02, cx, dw)]);
        }).flat(),
        // two feet near the ends: a short post into the TV's bottom edge, splitting into a V of legs that
        // splay out sideways, one forward and one back
        ...[-1, 1].flatMap((sx) => {
          const x = sx * (tw / 2 - 0.09), top = h + 0.1, knee = h + 0.06;
          return [
            box(x, (top + knee) / 2 + 0.01, z, 0.026, top - knee + 0.02, 0.018, 0.2),
            seg([x, knee, z], [x + sx * 0.11, h + 0.008, z + 0.12], 0.011, 0.2),
            seg([x, knee, z], [x + sx * 0.08, h + 0.008, z - 0.09], 0.011, 0.2),
          ];
        }),
        box(0, h + 0.1 + th / 2, z, tw, th, 0.04, 0.15),
        { kind: 'plate', c: [0, h + 0.1 + th / 2, z + 0.021], s: [tw - 0.02, th - 0.02, 0.002], tone: 1, screen: true },
      ];
    }
    case 'standtv': {
      // the TV on its two feet: a short post up into its bottom edge near each end, splitting into a V of legs
      const z = -d / 2 + Math.min(0.1, d * 0.35), th = Math.max(0.1, h - TV_FEET);
      return [
        ...[-1, 1].flatMap((sx) => {
          const x = sx * (w / 2 - 0.09), top = TV_FEET, knee = TV_FEET - 0.04;
          return [
            box(x, (top + knee) / 2 + 0.01, z, 0.026, top - knee + 0.02, 0.018, 0.2),
            seg([x, knee, z], [x + sx * 0.11, 0.008, Math.min(d / 2 - 0.01, z + 0.12)], 0.011, 0.2),
            seg([x, knee, z], [x + sx * 0.08, 0.008, Math.max(-d / 2 + 0.01, z - 0.09)], 0.011, 0.2),
          ];
        }),
        box(0, TV_FEET + th / 2, z, w, th, 0.04, 0.15),
        { kind: 'plate', c: [0, TV_FEET + th / 2, z + 0.021], s: [w - 0.02, th - 0.02, 0.002], tone: 1, screen: true },
      ];
    }
    case 'walltv':
      return [
        box(0, h / 2, -0.005, w, h, d - 0.01, 0.6),
        { kind: 'plate', c: [0, h / 2, d / 2 - 0.004], s: [w - 0.016, h - 0.016, 0.002], tone: 1, screen: true },
      ];
    case 'monitor': {
      if (f.variant === 'studio') return studioDisplay(w, h, d);
      // a stand, its neck, and the panel at the back with the screen facing front
      const ph = Math.min(h * 0.78, w * 0.62), py = h - ph / 2, pz = -d / 2 + 0.06, depth = 0.03;
      return [
        box(0, 0.006, -d / 2 + d * 0.45, Math.min(0.26, w * 0.4), 0.012, d * 0.8, 0.9),
        box(0, (py - ph / 4) / 2 + 0.012, pz - 0.025, 0.05, py - ph / 4, 0.025, 0.9),
        box(0, py, pz, w, ph, depth),
        { kind: 'plate', c: [0, py + 0.006, pz + depth / 2 + 0.001], s: [w - 0.02, ph - 0.032, 0.002], tone: 1, screen: true },
      ];
    }
    case 'laptop': {
      // the base, and the lid leaning back from a hinge at the back
      const t = 0.016, a = 0.3, lid = Math.max(0.05, (h - t) / Math.cos(a)), hz = -d / 2 + 0.008;
      const cy = t + (lid / 2) * Math.cos(a), cz = hz - (lid / 2) * Math.sin(a);
      const n: [number, number] = [Math.sin(a), Math.cos(a)]; // the screen's facing: forward and up
      return [
        box(0, t / 2, 0, w, t, d),
        { ...box(0, t + 0.0005, 0.02, w * 0.86, 0.001, d * 0.45, 0.35) },
        box(0, t + 0.0005, d / 2 - 0.05, w * 0.3, 0.001, 0.06, 0.8),
        { kind: 'box', c: [0, cy, cz], s: [w, lid, 0.008], tone: 1, rot: [-a, 0, 0] },
        { kind: 'plate', c: [0, cy + n[0] * 0 + 0.0045 * n[0], cz + 0.0045 * n[1]], s: [w - 0.03, lid - 0.03, 0.002], tone: 1, screen: true, rot: [-a, 0, 0] },
      ];
    }
    case 'dishwasher':
      return [
        box(0, h / 2, -0.01, w, h, d - 0.02, 0.95),
        box(0, (h - 0.1) / 2 + 0.05, d / 2 - 0.01, w - 0.01, h - 0.14, 0.02, 1.04),
        box(0, h - 0.045, d / 2 - 0.01, w - 0.01, 0.07, 0.02, 0.75),
        ...grip(hs, 0, h - 0.13, d / 2, false, w * 0.7),
        box(0, 0.025, d / 2 - 0.03, w - 0.02, 0.05, 0.02, 0.4),
      ];
    case 'counter': {
      // cupboards under the worktop, about 60 cm a door, each with its handle near the top
      const n = doorsOf(f), dw = (w - 0.04) / n;
      const parts: Part[] = [{ ...box(0, (h - 0.04) / 2, 0, w - 0.04, h - 0.04, d - 0.04, 0.85), body: true }, { ...box(0, h - 0.02, 0, w, 0.04, d, 1.15), round: 0.006, worktop: true }];
      for (let k = 0; k < n; k++) {
        const cx = -w / 2 + 0.02 + dw * (k + 0.5);
        parts.push(...ofDoor(k, [box(cx, (h - 0.04) / 2 + 0.03, d / 2 - 0.012, dw - 0.006, h - 0.04 - 0.07, 0.016, 1.04), ...doorGrip(cx, h - 0.04 - 0.09, d / 2 - 0.004, false, Math.min(0.2, dw * 0.4), 0.065, cx, dw)]));
      }
      return parts;
    }
    case 'rug':
      // drawn with its pile in 3D (see RugModel); these stand for it in pictures and elevations
      return f.variant === 'circle'
        ? [{ kind: 'cyl', c: [0, Math.max(0.003, h / 2), 0], s: [w / 2, Math.max(0.006, h), d / 2], tone: 1, soft: true }]
        : [{ ...box(0, Math.max(0.003, h / 2), 0, w, Math.max(0.006, h), d), soft: true }];
    case 'plant':
      return plantParts((f.variant as PlantKind | undefined) ?? 'bush', w, h, d, seedOf(f.id));
    case 'bathmat': {
      // two end rails across the depth, slats between them along the width with gaps to drain, on little rubber feet
      const rail = Math.min(0.075, w * 0.1), foot = 0.006, n = Math.max(3, Math.round((d - 0.01) / 0.052)), pitch = d / n, gap = Math.min(0.01, pitch * 0.2);
      const parts: Part[] = [
        { ...box(-w / 2 + rail / 2, foot + (h - foot) / 2, 0, rail, h - foot, d), round: 0.004 },
        { ...box(w / 2 - rail / 2, foot + (h - foot) / 2, 0, rail, h - foot, d), round: 0.004 },
      ];
      for (let k = 0; k < n; k++) {
        const z = -d / 2 + pitch * (k + 0.5), t = Math.min(0.018, (h - foot) * 0.6);
        parts.push({ ...box(0, h - t / 2, z, w - 2 * rail + 0.004, t, pitch - gap, k % 2 ? 0.96 : 1.03), round: 0.002 });
      }
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) parts.push({ kind: 'cyl', c: [sx * (w / 2 - rail / 2), foot / 2, sz * (d / 2 - 0.04)], s: [0.012, foot, 0.012], tone: 1, color: '#2b2d31' });
      return parts;
    }
    case 'sign': return signParts((f.variant as SignKind | undefined) ?? 'yield', w, h, d);
    case 'outlet': return outletParts((f.variant as OutletKind | undefined) ?? 'us', f.doors ?? 1, w, h, d);
    case 'switch': return switchParts((f.variant as SwitchKind | undefined) ?? 'rocker', f.doors ?? 1, w, h, d);
    case 'speaker': return speakerParts(w, h, d, f.pitch ?? 0, f.swivel ?? 0);
    case 'guitar': return guitarParts(false, w, h, d);
    case 'guitarwall': return guitarParts(true, w, h, d);
    case 'keyboard': return keyboardParts(w, h, d);
    case 'trackpad': {
      // a thin wedge, thicker at the back, its glass top a shade lighter
      const a = Math.atan2(Math.max(0, h - 0.005), d) * 0.9, t = Math.max(0.004, h * 0.55);
      return [{ ...box(0, h / 2, 0, w, t, d), round: 0.003, rot: [a, 0, 0] }, { ...box(0, h / 2 + t / 2, 0, w - 0.004, 0.0006, d - 0.004, 1.06), rot: [a, 0, 0] }];
    }
    case 'printer3d': return printer3dParts(w, h, d);
    case 'surround': return surroundParts(w, h, d, f.swivel ?? 0);
    case 'centerspeaker': return centerSpeakerParts(w, h, d);
    case 'subwoofer': return subwooferParts(w, h, d);
    case 'cooktop': return cooktopParts(w, h, d);
    case 'hvac': return hvacParts(f.variant !== 'plain', w, h, d);
    // a throw blanket as it's shown on its own (in the catalogue, or with nothing under it): folded in a neat stack
    case 'book': return bookParts(f);
    case 'board': {
      // a backing board, its face in the board's material, and a frame round it if it has one
      const fw = Math.min(f.frame ?? 0, w / 3, h / 3), face = d * 0.4;
      const parts: Part[] = [
        { ...box(0, h / 2, -d / 2 + (d - face) / 2, w, h, d - face, 0.8), base: true },
        { kind: 'plate', c: [0, h / 2, d / 2 - face], s: [w - 2 * fw, h - 2 * fw, face], tone: 1, surface: true },
      ];
      if (fw > 0) parts.push(
        box(0, h - fw / 2, 0, w, fw, d), box(0, fw / 2, 0, w, fw, d),
        box(-w / 2 + fw / 2, h / 2, 0, fw, h - 2 * fw, d), box(w / 2 - fw / 2, h / 2, 0, fw, h - 2 * fw, d),
      );
      return parts;
    }
    case 'tablet': {
      const t = 0.0064, bz = 0.009;
      if (f.variant === 'flat') return [
        { ...box(0, h / 2, 0, w, h, d), round: 0.003 },
        { kind: 'plate', c: [0, h + 0.0004, 0], s: [w - 2 * bz, d - 2 * bz, 0.0008], tone: 1, screen: true, rx: -Math.PI / 2 },
      ];
      // landscape, leaning back on a folding stand: its bottom edge in the stand's lip at the front
      const a = 0.44, lip = 0.012, L = Math.max(0.05, (h - lip) / Math.cos(a)), zb = d / 2 - 0.022;
      const cy = lip + (L / 2) * Math.cos(a), cz = zb - (L / 2) * Math.sin(a);
      const n: [number, number] = [Math.sin(a), Math.cos(a)];
      const sw = Math.min(w * 0.55, 0.16);
      return [
        { ...box(0, 0.003, 0, sw, 0.006, d), tone: 0.45, base: true },
        { ...box(0, lip / 2, zb + 0.006, sw, lip, 0.008), tone: 0.45, base: true },
        // the stand's back leg, from the base up to the middle of the tablet's back
        { kind: 'box', c: [0, cy * 0.55, cz - (t / 2 + 0.004) * Math.cos(a) - 0.012], s: [sw * 0.6, cy * 1.1, 0.005], tone: 0.45, base: true, rot: [-0.18, 0, 0] },
        { kind: 'box', c: [0, cy, cz], s: [w, L, t], tone: 1, round: 0.003, rot: [-a, 0, 0] },
        { kind: 'plate', c: [0, cy + (t / 2 + 0.0004) * n[0], cz + (t / 2 + 0.0004) * n[1]], s: [w - 2 * bz, L - 2 * bz, 0.0008], tone: 1, screen: true, rot: [-a, 0, 0] },
      ];
    }
    case 'pixelframe': {
      // a deep square frame, its sides sloping in to a grid of pixels; three mic holes on top and a button under it
      const fw = Math.min(w, h) * 0.1, lipw = fw * 0.35, sc = d * 0.35;
      const back = d - sc - 0.002; // the body behind the pixels
      const parts: Part[] = [
        box(0, h / 2, -d / 2 + back / 2, w, h, back),
        box(0, h - fw / 2, 0, w, fw, d), box(0, fw / 2, 0, w, fw, d),
        box(-w / 2 + fw / 2, h / 2, 0, fw, h - 2 * fw, d), box(w / 2 - fw / 2, h / 2, 0, fw, h - 2 * fw, d),
        // the inner lip, a shade darker: where the bevel meets the pixels
        box(0, h - fw - lipw / 2, d / 2 - sc / 2, w - 2 * fw, lipw, sc, 0.7), box(0, fw + lipw / 2, d / 2 - sc / 2, w - 2 * fw, lipw, sc, 0.7),
        box(-w / 2 + fw + lipw / 2, h / 2, d / 2 - sc / 2, lipw, h - 2 * fw - 2 * lipw, sc, 0.7), box(w / 2 - fw - lipw / 2, h / 2, d / 2 - sc / 2, lipw, h - 2 * fw - 2 * lipw, sc, 0.7),
        { kind: 'plate', c: [0, h / 2, d / 2 - sc], s: [w - 2 * fw - 2 * lipw, h - 2 * fw - 2 * lipw, 0.002], tone: 1, screen: true },
        { kind: 'cyl', c: [0, fw * 0.45, d / 2 + 0.001], s: [fw * 0.18, 0.004, fw * 0.18], tone: 0.8, rx: Math.PI / 2 },
      ];
      for (const k of [-1, 0, 1]) parts.push({ kind: 'cyl', c: [k * fw * 0.3, h + 0.0005, 0], s: [0.0025, 0.002, 0.0025], tone: 0.3, dark: true });
      return parts;
    }
    case 'handheld': {
      // the screen in the middle, a controller down each side (in the piece's colour) with a stick and buttons
      const docked = f.variant !== 'flat';
      const W = docked ? w : w, cw = W * 0.149, mw = W - 2 * cw;
      if (!docked) {
        const parts: Part[] = [
          { ...box(0, h / 2, 0, mw, h, d, 0.25), base: true },
          { kind: 'plate', c: [0, h + 0.0004, 0], s: [mw * 0.9, d * 0.86, 0.0008], tone: 1, screen: true, rx: -Math.PI / 2 },
        ];
        for (const sx of [-1, 1]) {
          parts.push({ ...box(sx * (mw / 2 + cw / 2), h / 2, 0, cw, h, d), round: Math.min(cw, h) * 0.45 });
          parts.push({ kind: 'cyl', c: [sx * (mw / 2 + cw / 2), h + 0.003, sx < 0 ? -d * 0.2 : d * 0.15], s: [cw * 0.28, 0.006, cw * 0.28], tone: 0.3, dark: true });
          for (const [bx, bz] of [[0, -0.22], [0, 0.02], [-0.22, -0.1], [0.22, -0.1]]) parts.push({ kind: 'cyl', c: [sx * (mw / 2 + cw / 2) + bx * cw, h + 0.0015, (sx < 0 ? d * 0.25 : -d * 0.12) + bz * cw], s: [cw * 0.1, 0.003, cw * 0.1], tone: 0.3, dark: true });
        }
        return parts;
      }
      // in its dock: the console slid in between the dock's front and back, its top half showing
      const dw = mw, dh = h * 0.82, ct = Math.min(0.016, d * 0.28), cz = d / 2 - 0.011 - ct / 2, ch = h * 0.8, cy = h - ch / 2;
      const parts: Part[] = [
        { ...box(0, dh / 2, -d / 2 + (d - 0.011 - ct - 0.003) / 2, dw, dh, d - 0.011 - ct - 0.003, 0.25), round: 0.006, base: true },
        { ...box(0, dh / 2, d / 2 - 0.005, dw, dh, 0.01, 0.25), round: 0.004, base: true },
        { ...box(0, cy, cz, mw, ch, ct, 0.25), base: true },
        { kind: 'plate', c: [0, cy, cz + ct / 2 + 0.0004], s: [mw * 0.9, ch * 0.86, 0.0008], tone: 1, screen: true },
      ];
      for (const sx of [-1, 1]) {
        parts.push({ ...box(sx * (mw / 2 + cw / 2), cy, cz, cw, ch, ct), round: Math.min(cw, ct) * 0.45 });
        parts.push({ kind: 'cyl', c: [sx * (mw / 2 + cw / 2), cy + (sx < 0 ? ch * 0.2 : -ch * 0.15), cz + ct / 2 + 0.003], s: [cw * 0.28, 0.006, cw * 0.28], tone: 0.3, dark: true, rx: Math.PI / 2 });
      }
      return parts;
    }
    case 'throw': return [{ kind: 'box', c: [0, h * 3, 0], s: [w / 3, h * 6, d / 4], tone: 1, round: Math.min(0.012, h * 2.5), fabric: 'throw', face: 'top' }];
    case 'vent': case 'floorvent': case 'ceilingvent': return ventParts(f.shape, f.variant as VentKind | undefined, w, h, d);
    case 'deskchair': return f.variant === 'crossleg' ? crossLegChairParts(w, h, d) : deskChairParts(w, h, d);
    case 'plush': return plushParts((f.variant as PlushKind | undefined) ?? 'tako', w, h, d);
    case 'robovac': return robovacParts(w, h, d);
    case 'receiver': return receiverParts(w, h, d);
    case 'framebench': return frameBenchParts(w, h, d);
    case 'tpholder': return tpHolderParts(w, h, d);
    case 'ledsign': {
      // a thin black panel; the grid of lights takes the middle, with the driver boards at each end
      const gw = w * 0.82, gh = h * 0.8, t = Math.min(d, 0.004);
      return [
        box(0, h / 2, -d / 2 + t / 2, w, h, t, 0.35),
        { kind: 'plate', c: [0, h / 2, -d / 2 + t + 0.0006], s: [gw, gh, 0.001], tone: 1, screen: true },
        box(-w / 2 + (w - gw) / 4, h / 2, -d / 2 + t + 0.0008, (w - gw) / 2 - 0.006, h * 0.86, 0.0016, 0.55),
        box(w / 2 - (w - gw) / 4, h / 2, -d / 2 + t + 0.0008, (w - gw) / 2 - 0.006, h * 0.86, 0.0016, 0.55),
      ];
    }
    case 'router': return routerParts((f.variant as RouterKind | undefined) ?? 'antennas', w, h, d);
    case 'nightlight': {
      // a small body plugged into the wall, a round lens on its front that glows when it's on, and its light sensor
      const bd = d * 0.75, r = Math.min(w, h) * 0.4;
      return [
        { ...box(0, h / 2, -d / 2 + bd / 2, w, h, bd), round: Math.min(w, h) * 0.18 },
        { kind: 'cyl', c: [0, h * 0.54, -d / 2 + bd + (d - bd) / 2], s: [r, d - bd, r], tone: 1, rx: Math.PI / 2, shade: true },
        { kind: 'cyl', c: [0, h * 0.12, -d / 2 + bd + 0.0005], s: [0.0035, 0.002, 0.0035], tone: 0.3, rx: Math.PI / 2, dark: true },
      ];
    }
    case 'sticker': {
      // its picture, cut to the shape in it with a white edge round it; before one's added, the sample on a rounded white sticker
      if (f.art) return [{ kind: 'plate', c: [0, h / 2, 0], s: [w, h, d], tone: 1, art: true, cut: true }];
      const m = Math.min(w, h) * 0.06, r = Math.min(w, h) * 0.2;
      return [
        { kind: 'plate', c: [0, h / 2, -d / 4], s: [w, h, d / 2], tone: 1, corner: r, color: '#f7f7f4' },
        { kind: 'plate', c: [0, h / 2, d / 4], s: [w - 2 * m, h - 2 * m, d / 2], tone: 1, corner: r - m, art: true },
      ];
    }
    case 'breaker': {
      // a steel cabinet on the wall: a door with a latch and a label, or the door open on the rows of breakers
      const lip = 0.012, open = f.variant === 'open';
      const parts: Part[] = [{ ...box(0, h / 2, -0.004, w, h, d - 0.008, 0.95), round: 0.004 }];
      if (!open) {
        parts.push(
          { ...box(0, h / 2, d / 2 - 0.004, w - 2 * lip, h - 2 * lip, 0.008, 1.03), round: 0.003 },
          { kind: 'cyl', c: [w / 2 - lip - 0.03, h / 2, d / 2 + 0.004], s: [0.01, 0.012, 0.01], tone: 1, rx: Math.PI / 2, metal: true },
          { ...box(0, h - lip - 0.05, d / 2 + 0.0005, w * 0.32, 0.035, 0.002, 1.25), color: '#f4f2ea' },
          ...[0, 1, 2, 3].map((k): Part => box(-w / 2 + lip + 0.05, lip + 0.04 + k * 0.012, d / 2 + 0.0005, 0.06, 0.004, 0.002, 0.7)),
        );
      } else {
        // the door swung open to the left, the dead-front panel and two columns of breakers
        parts.push(
          { ...box(-w / 2 - 0.004, h / 2, d / 2 + (w - 2 * lip) / 2 * 0.7, 0.008, h - 2 * lip, (w - 2 * lip) * 0.7, 1.03), rot: [0, 0, 0] },
          box(0, h / 2, d / 2 - 0.006, w - 2 * lip - 0.02, h - 2 * lip - 0.02, 0.004, 0.75),
        );
        const rows = Math.max(4, Math.floor((h - 0.16) / 0.032)), top = h - 0.07;
        for (const side of [-1, 1]) {
          for (let k = 0; k < rows; k++) {
            const y = top - k * 0.032, x = side * 0.045;
            parts.push({ ...box(x, y, d / 2 - 0.002, 0.06, 0.026, 0.01, 0.2), color: '#2b2d31' });
            parts.push({ ...box(x + side * 0.008, y, d / 2 + 0.005, 0.012, 0.014, 0.008, 1), color: k % 5 === 0 ? '#c0392b' : '#efede8' });
          }
        }
        parts.push({ ...box(0, h / 2 - 0.01, d / 2 - 0.002, 0.012, h - 0.18, 0.006, 0.6), metal: true });
      }
      return parts;
    }
    case 'glasspanel': {
      // a pane of glass, clear or frosted, in a slim frame (or frameless with small clamps), and a handle if asked
      const fw = Math.max(0, Math.min(f.frame ?? FRAME, Math.min(w, h) / 2 - 0.02)), kind = (f.variant as GlassKind | undefined) === 'frosted' ? 'frosted' : 'clear';
      const pane = 0.008, parts: Part[] = [{ kind: 'box', c: [0, h / 2, 0], s: [w - 2 * fw + (fw ? 0.004 : 0), h - 2 * fw + (fw ? 0.004 : 0), pane], tone: 1, glass: kind }];
      if (fw > 0) {
        const t = Math.max(d, 0.02);
        parts.push(box(0, h - fw / 2, 0, w, fw, t), box(0, fw / 2, 0, w, fw, t), box(-w / 2 + fw / 2, h / 2, 0, fw, h - 2 * fw, t), box(w / 2 - fw / 2, h / 2, 0, fw, h - 2 * fw, t));
      } else {
        // frameless: a clamp near each end of the bottom edge and one wall bracket up the side
        for (const sx of [-1, 1]) parts.push({ ...box(sx * (w / 2 - 0.1), 0.02, 0, 0.05, 0.04, 0.03), metal: true });
        parts.push({ ...box(-w / 2 + 0.012, h * 0.6, 0, 0.024, 0.05, 0.03), metal: true });
      }
      if (hs !== 'none') parts.push(...grip(hs, w / 2 - fw - 0.06, Math.min(h * 0.55, 1.05), pane / 2, true, Math.min(0.3, h * 0.2)));
      return parts;
    }
    case 'toilet': {
      // a rounded tank against the wall, the bowl on its pedestal (open, curving down inside), the seat ring and the lid up
      const seat = Math.min(0.42, h * 0.55), tankD = Math.min(0.18, d * 0.28), rx = (w / 2) * 0.95, rz = Math.max(0.1, (d - tankD - 0.02) / 2), bz = -d / 2 + tankD + rz - 0.01;
      const lidH = Math.max(0.1, Math.min(rz * 1.8, h - seat - 0.03));
      return [
        { ...box(0, seat * 0.85 + (h - seat * 0.85) / 2, -d / 2 + tankD / 2, w * 0.95, h - seat * 0.85, tankD), round: 0.03 },
        { ...box(0, h - 0.012, -d / 2 + tankD / 2, w * 0.97, 0.025, tankD + 0.01, 1.04), round: 0.01 },
        { kind: 'cyl', c: [0, h + 0.004, -d / 2 + tankD / 2], s: [0.022, 0.01, 0.022], tone: 1, metal: true },
        { ...box(0, seat * 0.45, -d / 2 + tankD + 0.03, w * 0.42, seat * 0.9, 0.12, 0.97), round: 0.04 },
        { kind: 'lathe', c: [0, seat / 2, bz], s: [rx, seat, rz], tone: 1, sq: 2, profile: [[0.55, 0], [0.56, 0.2], [0.62, 0.45], [0.8, 0.68], [0.94, 0.85], [1, 0.96], [0.99, 1], [0.88, 1], [0.84, 0.92], [0.66, 0.76], [0.4, 0.62], [0.2, 0.55], [0, 0.53]] },
        { kind: 'lathe', c: [0, seat + 0.012, bz], s: [rx * 1.01, 0.024, rz * 1.01], tone: 1.06, sq: 2, profile: [[0.74, 0], [1, 0], [1.01, 0.5], [0.98, 1], [0.76, 1], [0.72, 0.5], [0.74, 0]] },
        { kind: 'plate', c: [0, seat + 0.02 + lidH / 2, -d / 2 + tankD + 0.015], s: [rx * 1.9, lidH, 0.022], tone: 1.06, corner: Math.min(rx, lidH / 2) * 0.95, rot: [-0.12, 0, 0] },
      ];
    }
    case 'bathtub': {
      // an apron round the sides, the deck with an oval cut out, the basin curving down inside it, and the fittings on the wall at one end
      const t = 0.08, deck = 0.03, base = 0.06, rx = (w - 2 * t) / 2, rz = (d - 2 * t) / 2, deep = h - 0.002 - base;
      return [
        { ...box(0, (h - deck) / 2, d / 2 - t / 2, w, h - deck, t), round: 0.03 },
        { ...box(0, (h - deck) / 2, -d / 2 + t / 2, w, h - deck, t), round: 0.03 },
        { ...box(-w / 2 + t / 2, (h - deck) / 2, 0, t, h - deck, d - 0.02), round: 0.03 },
        { ...box(w / 2 - t / 2, (h - deck) / 2, 0, t, h - deck, d - 0.02), round: 0.03 },
        { kind: 'plate', c: [0, h - deck / 2, 0], s: [w, d, deck], tone: 1.03, corner: 0.05, hole: [rx, rz, 3], rot: [-Math.PI / 2, 0, 0] },
        { kind: 'lathe', c: [0, base + deep / 2, 0], s: [rx, deep, rz], tone: 0.98, sq: 3, profile: [[0, 0], [0.72, 0], [0.86, 0.03], [0.94, 0.12], [0.98, 0.35], [0.995, 0.7], [1, 1]] },
        { kind: 'cyl', c: [rx * 0.78, base + 0.003, 0], s: [0.025, 0.006, 0.025], tone: 1, metal: true },
        // the spout, mixer and shower on the wall at the drain end
        ...wallTap(w / 2, h, w),
      ];
    }
    case 'sink': {
      // a base cabinet open at the top, the counter with the basin's opening, a steel basin with rounded corners, and the tap behind it
      const top = 0.04, base = 0.1, deep = 0.2, bw = Math.min(w - 0.16, 0.6), bd = Math.min(d * 0.6, 0.42), bz = 0.03;
      const low = Math.max(base + 0.1, h - top - deep - 0.03), doors = doorsOf(f), dw = (w - 0.04) / doors;
      const parts: Part[] = [
        box(0, base / 2, -0.03, w - 0.08, base, d - 0.1, 0.45),
        { ...box(0, base + (low - base) / 2, 0, w - 0.04, low - base, d - 0.04, 0.85), body: true },
        box(-w / 2 + 0.03, (low + h - top) / 2, 0, 0.02, h - top - low, d - 0.04, 0.85),
        box(w / 2 - 0.03, (low + h - top) / 2, 0, 0.02, h - top - low, d - 0.04, 0.85),
        box(0, (low + h - top) / 2, -d / 2 + 0.03, w - 0.04, h - top - low, 0.02, 0.85),
        { kind: 'plate', c: [0, h - top / 2, 0], s: [w, d, top], tone: 1.15, corner: 0.01, hole: [bw / 2, bd / 2, 6], holeAt: [0, -bz], rot: [-Math.PI / 2, 0, 0], worktop: true },
        { kind: 'lathe', c: [0, h - 0.004 - deep / 2, bz], s: [bw / 2, deep, bd / 2], tone: 1, sq: 6, metal: true, profile: [[0, 0], [0.86, 0], [0.95, 0.05], [0.99, 0.25], [1, 1]] },
        { kind: 'cyl', c: [0, h - deep - 0.002, bz], s: [0.035, 0.006, 0.035], tone: 0.3 },
        ...tap(f.faucet ?? 'straight', 0, h, bz - bd / 2 - 0.045, 0, f.faucet === 'curved' ? 0.13 : 0.2, 0.06 + bd * 0.4),
      ];
      for (let k = 0; k < doors; k++) {
        const cx = -w / 2 + 0.02 + dw * (k + 0.5), hx = handleSide(doors, k) * (dw / 2 - Math.min(0.05, dw * 0.25));
        parts.push(...ofDoor(k, [box(cx, base + (h - top - base) / 2, d / 2 - 0.012, dw - 0.006, h - top - base - 0.01, 0.016, 1.04), ...doorGrip(cx + hx, h - top - 0.12, d / 2 - 0.004, true, 0.14, base + 0.005, cx, dw)]));
      }
      return parts;
    }
    case 'basin': {
      // a boxy basin standing on the counter: straight sides, a flat rim, a flat floor with the drain, and a tall tap behind it
      const bh = Math.min(0.16, h * 0.5), bd = d - 0.09, z0 = 0.045, inner = 0.13;
      return [
        { kind: 'lathe', c: [0, bh / 2, z0], s: [w / 2, bh, bd / 2], tone: 1.25, sq: 12, profile: [[0.95, 0], [0.985, 0.015], [1, 0.07], [1, 1], [0.955, 1], [0.95, 0.94], [0.945, inner + 0.06], [0.92, inner], [0, inner]] },
        { kind: 'cyl', c: [0, bh * inner + 0.003, z0], s: [0.02, 0.004, 0.02], tone: 1, metal: true },
        ...tap(f.faucet ?? 'straight', 0, 0, -d / 2 + 0.03, 0, Math.max(bh + 0.06, h - 0.02), 0.04 + bd * 0.3),
      ];
    }
    case 'projector': return projectorParts(f);
    case 'vanity': {
      // a cabinet with doors, the counter, a basin bowl standing on it (hollow, curving down to the drain) and a low tap
      const top = 0.04, r = Math.min(w, d) * 0.34, rz = r * 0.82, bz = 0.03, doors = doorsOf(f), dw = w / doors;
      const parts: Part[] = [
        { ...box(0, (h - top) / 2, -0.01, w, h - top, d - 0.02, 0.9), round: 0.01, body: true },
        { ...box(0, h - top / 2, 0, w, top, d, 1.15), round: 0.008, worktop: true },
        { kind: 'lathe', c: [0, h + 0.065, bz], s: [r, 0.13, rz], tone: 1.3, sq: 2, profile: [[0.55, 0], [0.8, 0.15], [0.96, 0.5], [1, 0.95], [0.99, 1], [0.93, 1], [0.91, 0.6], [0.76, 0.3], [0.45, 0.13], [0, 0.11]] },
        { kind: 'cyl', c: [0, h + 0.016, bz], s: [0.02, 0.004, 0.02], tone: 1, metal: true },
        ...tap(f.faucet ?? 'straight', 0, h, bz - rz - 0.035, 0, f.faucet === 'curved' ? 0.1 : 0.17, rz + 0.02),
      ];
      for (let k = 0; k < doors; k++) {
        const cx = -w / 2 + dw * (k + 0.5), hx = handleSide(doors, k) * (dw / 2 - Math.min(0.05, dw * 0.25));
        parts.push(...ofDoor(k, [box(cx, (h - top) / 2 + 0.02, d / 2 - 0.007, dw - 0.006, h - top - 0.05, 0.014, 1.04), ...doorGrip(cx + hx, h - top - 0.1, d / 2, true, 0.12, 0.025, cx, dw)]));
      }
      return parts;
    }
    case 'standdesk': {
      const x = w / 2 - Math.min(0.15, w * 0.12), top = 0.025;
      return [
        // the top takes the finish; the frame (legs, feet, crossbar) keeps the piece's colour
        box(0, h - top / 2, 0, w, top, d),
        ...[
          box(-x, (h - top) / 2, 0, 0.07, h - top, 0.07, 1), box(x, (h - top) / 2, 0, 0.07, h - top, 0.07, 1),
          box(-x, 0.015, 0, 0.07, 0.03, d - 0.06, 1), box(x, 0.015, 0, 0.07, 0.03, d - 0.06, 1),
          box(0, h - top - 0.03, 0, 2 * x, 0.04, 0.05, 0.9),
        ].map((p) => ({ ...p, base: true })),
        { ...box(w / 2 - 0.2, h - top - 0.015, d / 2 - 0.04, 0.12, 0.02, 0.05, 0.3), color: '#2b2d31' },
      ];
    }
    case 'wallshelf': {
      // a plain board on the wall, its fixings hidden inside it
      if (f.variant === 'floating') return [{ ...box(0, h / 2, 0, w, h, d), round: Math.min(0.004, h / 4) }];
      if (f.variant === 'channel') {
        // one bent steel sheet: a back screwed to the wall, and a shelf along the bottom and a lip along the top
        const t = 0.003, holes: Part[] = [];
        for (const x of [-w / 2 + 0.06, 0, w / 2 - 0.06]) for (const y of [0.025, h - 0.025]) {
          holes.push({ kind: 'cyl', c: [x, y, -d / 2 + t + 0.0005], s: [0.004, 0.001, 0.004], tone: 1, color: '#d8d8d4', rot: [Math.PI / 2, 0, 0] });
        }
        return [
          box(0, h / 2, -d / 2 + t / 2, w, h, t),
          box(0, t / 2, 0, w, t, d),
          box(0, h - t / 2, 0, w, t, d),
          ...holes,
        ];
      }
      const n = Math.max(1, Math.round(h / 0.3) + 1), parts: Part[] = [];
      for (let k = 0; k < n; k++) parts.push(box(0, n > 1 ? 0.015 + ((h - 0.03) * k) / (n - 1) : h / 2, 0, w, n > 1 ? 0.03 : h, d));
      const x = w / 2 - Math.min(0.12, w * 0.15), tall = Math.max(h, 0.12);
      parts.push(box(-x, h - tall / 2, -d / 2 + 0.008, 0.025, tall, 0.016, 0.5), box(x, h - tall / 2, -d / 2 + 0.008, 0.025, tall, 0.016, 0.5));
      return parts;
    }
    case 'wallcab': {
      const doors = doorsOf(f), dw = w / doors, parts: Part[] = [{ ...box(0, h / 2, 0, w, h, d, 0.95), round: 0.006, body: true }];
      for (let k = 0; k < doors; k++) {
        const cx = -w / 2 + dw * (k + 0.5), hx = handleSide(doors, k) * (dw / 2 - Math.min(0.05, dw * 0.25));
        parts.push(...ofDoor(k, [box(cx, h / 2, d / 2 + 0.006, dw - 0.008, h - 0.01, 0.012, 1.05), ...doorGrip(cx + hx, Math.min(0.12, h / 2), d / 2 + 0.012, true, 0.12, 0.005, cx, dw)]));
      }
      return parts;
    }
    case 'fridge': {
      if (f.variant === 'beverage') return miniFridge(w, h, d);
      if (f.variant === 'panel') return panelFridge(w, h, d, hs, f.hinge === 'left' ? 'left' : 'right', f.opened ?? []);
      const split = h * 0.62;
      return [
        { ...box(0, h / 2, -0.02, w, h, d - 0.04, 0.9), round: 0.02 },
        { ...box(0, split / 2, d / 2 - 0.02, w - 0.01, split - 0.01, 0.04), round: 0.012 },
        { ...box(0, split + (h - split) / 2, d / 2 - 0.02, w - 0.01, h - split - 0.01, 0.04), round: 0.012 },
        ...grip(hs, -w / 2 + 0.06, split - 0.25, d / 2, true, 0.35),
        ...grip(hs, -w / 2 + 0.06, split + 0.2, d / 2, true, 0.25),
      ];
    }
    case 'record': {
      // a low stand with LPs on its shelf, and the turntable on top
      const t = 0.02, parts: Part[] = [
        box(-w / 2 + t / 2, h / 2, 0, t, h, d), box(w / 2 - t / 2, h / 2, 0, t, h, d),
        box(0, h - t / 2, 0, w, t, d), box(0, 0.06, 0, w, t, d), box(0, h / 2, -d / 2 + 0.005, w, h, 0.01, 0.85),
        ...legs(0.05, 0.03, 0.03),
      ];
      const lp = 0.32, n = Math.max(4, Math.floor((w - 0.06) / 0.012));
      for (let k = 0; k < n; k++) parts.push(box(-w / 2 + 0.03 + 0.012 * (k + 0.5), 0.07 + lp / 2, 0, 0.008, lp, Math.min(lp, d - 0.04), [0.35, 1.3, 0.6, 1.15, 0.25][k % 5]));
      const pw = Math.min(0.46, w - 0.04), pd = Math.min(0.36, d - 0.02);
      parts.push(
        box(0, h + 0.04, 0, pw, 0.08, pd, 0.35),
        { kind: 'cyl', c: [-pw * 0.12, h + 0.088, 0], s: [Math.min(0.15, pd * 0.42), 0.012, Math.min(0.15, pd * 0.42)], tone: 0.15 },
        { kind: 'cyl', c: [-pw * 0.12, h + 0.096, 0], s: [0.045, 0.004, 0.045], tone: 1.4 },
        box(pw / 2 - 0.07, h + 0.095, -0.03, 0.012, 0.012, pd * 0.6, 0.7),
      );
      return parts;
    }
    case 'console': {
      const parts: Part[] = [...legs(0.12, 0.04, 0.035, 0.5), { ...box(0, (h + 0.12) / 2, 0, w, h - 0.12, d), round: 0.006, body: true }];
      const n = doorsOf(f), dw = w / n;
      for (let k = 0; k < n; k++) {
        const cx = -w / 2 + dw * (k + 0.5);
        parts.push(...ofDoor(k, [box(cx, (h + 0.12) / 2, d / 2 + 0.003, dw - 0.008, h - 0.15, 0.006, 1.03), ...doorGrip(cx, h - 0.08, d / 2 + 0.006, false, Math.min(0.16, dw / 2), 0.135, cx, dw)]));
      }
      return parts;
    }
    case 'rail': {
      const parts: Part[] = [
        box(-w / 2 + 0.02, h / 2, 0, 0.03, h, 0.03, 0.9), box(w / 2 - 0.02, h / 2, 0, 0.03, h, 0.03, 0.9),
        box(0, h - 0.015, 0, w, 0.03, 0.03, 0.9),
        box(-w / 2 + 0.02, 0.02, 0, 0.04, 0.04, d, 0.9), box(w / 2 - 0.02, 0.02, 0, 0.04, 0.04, d, 0.9),
        box(0, 0.22, 0, w - 0.06, 0.02, d * 0.8, 1.2),
      ];
      if (f.variant === 'bare') return parts;
      // some clothes on hangers
      const n = Math.max(3, Math.floor((w - 0.2) / 0.09)), tones = [1.6, 1.25, 1.75, 1.4, 1.55];
      for (let k = 0; k < n; k++) {
        const len = [0.75, 0.6, 0.95, 0.7][k % 4];
        parts.push({ ...box(-w / 2 + 0.1 + ((w - 0.2) * (k + 0.5)) / n, h - 0.08 - len / 2, 0, 0.05, len, Math.min(0.46, d - 0.02), tones[k % 5]), round: 0.015, soft: true, cloth: 'garment' });
      }
      return parts;
    }
    case 'washer':
    case 'dryer': {
      // a rounded cabinet, the control strip, and the round door: a chrome-ish rim round a domed window
      const r = Math.min(w, h) * 0.3, cy = h * 0.45, wash = f.shape === 'washer';
      return [
        { ...box(0, h / 2, 0, w, h, d), round: 0.025 },
        { ...box(0, h - 0.06, d / 2 + 0.002, w - 0.04, 0.1, 0.006, 0.88), round: 0.003 },
        { kind: 'cyl', c: [w / 2 - 0.1, h - 0.06, d / 2 + 0.012], s: [0.025, 0.02, 0.025], tone: 0.55, rx: Math.PI / 2 },
        ...(wash ? [{ ...box(-w / 2 + 0.1, h - 0.06, d / 2 + 0.008, 0.1, 0.05, 0.006, 0.7), round: 0.004 }] : [{ ...box(0, 0.06, d / 2 + 0.003, w - 0.06, 0.04, 0.006, 0.8), round: 0.004 }]),
        { kind: 'lathe', c: [0, cy, d / 2 + 0.004], s: [r * 1.18, 0.012, r * 1.18], tone: 0.86, sq: 2, rot: [Math.PI / 2, 0, 0], profile: [[1, 0], [1, 0.5], [0.9, 1], [0, 1]] },
        { kind: 'torus', c: [0, cy, d / 2 + 0.014], s: [r * 1.04, 0.022, Math.PI * 2], tone: 1, metal: true },
        { kind: 'lathe', c: [0, cy, d / 2 + 0.02], s: [r, 0.035, r], tone: 0.95, sq: 2, rot: [Math.PI / 2, 0, 0], profile: [[1, 0], [0.92, 0.45], [0.65, 0.85], [0, 1]], ...(wash ? { dark: true } : {}) },
      ];
    }
    case 'mirror':
    case 'picture': {
      // a frame (or none) round the glass or the picture, hung with its back to the wall (−z)
      const fw = Math.max(0, Math.min(f.frame ?? FRAME, Math.min(w, h) / 2 - 0.02));
      const outline = f.shape === 'mirror' ? (f.variant as MirrorShape | undefined) ?? 'rect' : 'rect';
      const r = outline === 'circle' ? Math.min(w, h) / 2 : outline === 'rounded' ? Math.min(w, h) * 0.22 : 0;
      const plate = (pw: number, ph: number, pd: number, z: number, corner: number, extra: Partial<Part>): Part => ({ kind: 'plate', c: [0, h / 2, z], s: [pw, ph, pd], tone: 1, corner: Math.max(0, corner), ...extra });
      const face = 0.006, iw = w - 2 * fw, ih = h - 2 * fw;
      if (f.shape === 'picture') {
        // no frame: a canvas, the picture wrapped round its edges
        if (fw <= 0) return [plate(w, h, d, 0, 0, { art: true })];
        // a backing board, a white mount with the picture on it, and the frame's four sides standing proud
        const m = Math.min(iw, ih) * 0.08, back = Math.max(-d / 2 + 0.002, d / 2 - 0.012), board = back + d / 2;
        return [
          plate(w, h, board, back - board / 2, 0, {}),
          plate(iw, ih, 0.002, back + 0.001, 0, { tone: 1.9, soft: true }),
          plate(iw - 2 * m, ih - 2 * m, 0.002, back + 0.003, 0, { art: true }),
          box(0, h - fw / 2, 0, w, fw, d), box(0, fw / 2, 0, w, fw, d),
          box(-w / 2 + fw / 2, h / 2, 0, fw, ih, d), box(w / 2 - fw / 2, h / 2, 0, fw, ih, d),
        ];
      }
      return fw > 0
        ? [plate(w, h, d - face, -face / 2, r, {}), plate(iw, ih, face, d / 2 - face / 2 - 0.004, r - fw, { mirror: true })]
        : [plate(w - 0.02, h - 0.02, d - face, -face / 2, r - 0.01, { tone: 0.3 }), plate(w, h, face, d / 2 - face / 2, r, { mirror: true })];
    }
    case 'stove': {
      const top = 0.03, burner = Math.min(w, d) * 0.12;
      const parts: Part[] = [
        box(0, (h - top) / 2, 0, w, h - top, d, 0.95),
        { ...box(0, h - top / 2, 0, w, top, d), dark: true },
        // the oven door with its window and handle, and knobs along the top
        box(0, h * 0.42, d / 2 + 0.01, w - 0.04, h * 0.55, 0.02, 1.05),
        { ...box(0, h * 0.42, d / 2 + 0.021, w - 0.16, h * 0.3, 0.004), dark: true },
        ...grip(hs, 0, h * 0.73, d / 2 + 0.02, false, w - 0.12),
        box(0, h * 0.86, d / 2 + 0.003, w - 0.02, h * 0.08, 0.006, 0.8),
        box(0, 0.05, d / 2 - 0.02, w - 0.02, 0.1, 0.04, 0.45),
      ];
      for (let k = 0; k < 4; k++) parts.push({ kind: 'cyl', c: [-w / 2 + 0.07 + ((w - 0.14) * k) / 3, h * 0.86, d / 2 + 0.015], s: [0.018, 0.025, 0.018], tone: 0.5, rx: Math.PI / 2 });
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        parts.push({ kind: 'cyl', c: [(x * w) / 4.4, h + 0.003, (z * d) / 4.4], s: [burner, 0.006, burner], tone: 0.35 });
        parts.push({ kind: 'cyl', c: [(x * w) / 4.4, h + 0.008, (z * d) / 4.4], s: [burner * 0.45, 0.01, burner * 0.45], tone: 0.25 });
      }
      return parts;
    }
    case 'oven': {
      // a tall unit with the oven at about chest height
      const o0 = Math.min(h - 0.7, 0.85), oh = Math.min(0.6, h - o0 - 0.1);
      return [
        box(0, 0.05, -0.02, w - 0.04, 0.1, d - 0.08, 0.6),
        box(0, (h + 0.1) / 2, 0, w, h - 0.1, d),
        box(0, (o0 + 0.1) / 2, d / 2 + 0.006, w - 0.01, o0 - 0.12, 0.012, 1.03),
        box(0, o0 + oh / 2, d / 2 + 0.008, w - 0.03, oh, 0.016, 0.45),
        { ...box(0, o0 + oh * 0.42, d / 2 + 0.017, w - 0.15, oh * 0.5, 0.004), dark: true },
        ...grip(hs, 0, o0 + oh * 0.82, d / 2 + 0.016, false, w - 0.14),
        box(0, (o0 + oh + h) / 2 + 0.01, d / 2 + 0.006, w - 0.01, h - o0 - oh - 0.03, 0.012, 1.03),
      ];
    }
    case 'microwave':
      return [
        box(0, h / 2, 0, w, h, d),
        { ...box(-w * 0.1, h / 2, d / 2 + 0.003, w * 0.62, h * 0.7, 0.006), dark: true },
        box(w / 2 - w * 0.13, h / 2, d / 2 + 0.003, w * 0.2, h * 0.8, 0.006, 0.7),
        ...grip(hs, w / 2 - w * 0.25, h / 2, d / 2 + 0.006, true, h * 0.6),
        ...legs(0.012, 0.03, 0.03, 0.4).map((p) => ({ ...p, c: [p.c[0], -0.006, p.c[2]] as [number, number, number] })),
      ];
    case 'ricecooker': {
      const r = Math.min(w, d) / 2;
      return [
        { kind: 'cyl', c: [0, h * 0.36, 0], s: [r, h * 0.72, r], tone: 1 },
        { kind: 'ball', c: [0, h * 0.72, 0], s: [r * 0.98, h * 0.26, r * 0.98], tone: 1.05 },
        box(0, h * 0.98, 0, r * 0.7, 0.025, 0.04, 0.5),
        { ...box(0, h * 0.4, r * 0.96, r * 0.7, h * 0.25, 0.02), dark: true },
        { kind: 'cyl', c: [0, 0.01, 0], s: [r * 0.9, 0.02, r * 0.9], tone: 0.4 },
      ];
    }
    case 'bin': {
      const r = Math.min(w, d) / 2;
      // an open bin: a hollow, slightly tapering tub with a rolled rim
      if (f.variant === 'open') return [{ kind: 'lathe', c: [0, h / 2, 0], s: [r, h, r], tone: 1, sq: 2, profile: [[0, 0], [0.86, 0], [0.89, 0.012], [0.99, 0.965], [1.01, 0.985], [1, 1], [0.95, 1], [0.95, 0.97], [0.85, 0.035], [0, 0.035]] }];
      return [
        { kind: 'lathe', c: [0, (h - 0.04) / 2, 0], s: [r, h - 0.04, r], tone: 1, sq: 2, profile: [[0, 0], [0.9, 0], [0.94, 0.02], [1, 0.98], [1, 1], [0, 1]] },
        { kind: 'lathe', c: [0, h - 0.02, 0], s: [r * 1.03, 0.04, r * 1.03], tone: 1.1, sq: 2, profile: [[0, 0], [1, 0], [1, 0.4], [0.9, 0.9], [0, 1]] },
        box(0, h - 0.035, -r * 0.95, r * 0.6, 0.03, 0.03, 0.5),
        box(0, 0.03, r * 0.95, r * 0.7, 0.02, 0.08, 0.35),
      ];
    }
    case 'drawers': {
      // rows of drawers (two across on a wide dresser), each with a knob
      const leg = 0.08, rows = drawerRows(f), cols = doorsOf(f), rh = (h - leg - 0.04) / rows, cw = (w - 0.04) / cols;
      const parts: Part[] = [...legs(leg, 0.03, 0.04, 0.6), box(0, leg + (h - leg) / 2, -0.01, w, h - leg, d - 0.02)];
      for (let rI = 0; rI < rows; rI++) {
        for (let c = 0; c < cols; c++) {
          const cx = -w / 2 + 0.02 + cw * (c + 0.5), cy = leg + 0.02 + rh * (rI + 0.5);
          parts.push(box(cx, cy, d / 2 - 0.01, cw - 0.012, rh - 0.012, 0.02, 1.06));
          parts.push(...grip(hs, cx, cy, d / 2, false, Math.min(0.16, cw * 0.4)));
        }
      }
      return parts;
    }
    case 'wallrail':
      return wallRail(f.hang ?? 'clothes', w, h, d, f.variant as HangPlant | undefined, railReach(f));
    case 'printer': {
      // the body set back, with the paper tray and a fresh print sliding out of the front
      const bd = d * 0.72, zc = -d / 2 + bd / 2, zf = zc + bd / 2, top = h - 0.024;
      const tray = d / 2 - (zf - 0.03), tz = zf - 0.03 + tray / 2;
      const parts: Part[] = [
        ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ kind: 'cyl', c: [sx * (w / 2 - 0.04), 0.004, zc + sz * (bd / 2 - 0.04)], s: [0.012, 0.008, 0.012], tone: 0.3 } as Part))),
        { ...box(0, 0.008 + (top - 0.008) / 2, zc, w, top - 0.008, bd), round: 0.012 },
        // the scanner lid, a hair lighter, with its seam
        { ...box(0, top + 0.012, zc, w - 0.004, 0.024, bd - 0.006, 1.04), round: 0.006 },
        box(0, top - 0.001, zc, w + 0.002, 0.003, bd + 0.002, 0.78),
        // the paper slot, the output tray and the print on it (a warm sky over a purple dusk)
        { ...box(-w * 0.08, 0.05, zf + 0.001, w * 0.62, 0.02, 0.004), dark: true },
        box(-w * 0.08, 0.036, tz, w * 0.6, 0.005, tray, 0.92),
        { ...box(-w * 0.08, 0.04, tz + tray * 0.03 - tray * 0.22, w * 0.52, 0.002, tray * 0.5), color: '#ffab4a' },
        { ...box(-w * 0.08, 0.04, tz + tray * 0.03 + tray * 0.23, w * 0.52, 0.002, tray * 0.44), color: '#7a3fc4' },
        // the touch screen on its tilting panel, front right
        { ...box(w * 0.3, h * 0.62, zf + 0.012, w * 0.26, h * 0.42, 0.014, 0.85), rot: [-0.45, 0, 0], round: 0.004 },
        { ...box(w * 0.3, h * 0.62 + 0.0035, zf + 0.0195, w * 0.21, h * 0.32, 0.003), rot: [-0.45, 0, 0], screen: true },
        // the ink tanks seen through a window under it
        { ...box(w * 0.3, 0.045, zf + 0.001, w * 0.3, 0.04, 0.004), dark: true },
      ];
      ['#1b1b1d', '#2f3034', '#22b5e8', '#e2338f', '#f3d23b', '#8a8d91'].forEach((col, k) => {
        parts.push({ ...box(w * 0.3 - w * 0.125 + (k * w * 0.25) / 5, 0.042, zf + 0.004, w * 0.03, 0.026, 0.003), color: col });
      });
      return parts;
    }
    case 'espresso': {
      // a squared-off head (buttons, steam knob) over a narrower body (gauge, display), the group head between them
      const split = h * 0.6, zU = d / 2 - 0.08, zL = zU - 0.035, dU = zU + d / 2, dL = zL + d / 2, black = '#151517';
      const chrome = (q: Part): Part => ({ ...q, metal: true });
      const parts: Part[] = [
        ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ kind: 'cyl', c: [sx * (w / 2 - 0.03), 0.006, sz * (d / 2 - 0.04)], s: [0.012, 0.012, 0.012], tone: 1, color: black } as Part))),
        // the drip tray: a brushed front, a dark grate on top
        chrome(box(0, 0.037, d / 2 - 0.065, w * 0.98, 0.05, 0.13)),
        { ...box(0, 0.064, d / 2 - 0.068, w * 0.9, 0.004, 0.115), dark: true },
        box(0, 0.012 + (split - 0.012) / 2, -d / 2 + dL / 2, w * 0.96, split - 0.012, dL),
        { ...box(0, split + (h - split) / 2, -d / 2 + dU / 2, w, h - split, dU), round: 0.006 },
        // three push buttons down the left with their lights, the steam knob on the right, the name plate
        ...[0.9, 0.79, 0.68].map((t) => chrome({ kind: 'cyl', c: [-w * 0.3, h * t, zU + 0.006], s: [0.014, 0.012, 0.014], tone: 1, rx: Math.PI / 2 })),
        ...[0.9, 0.79, 0.68].map((t, k) => ({ kind: 'ball', c: [-w * 0.17, h * t, zU + 0.002], s: [0.005, 0.005, 0.003], tone: 1, color: k < 2 ? '#c2521d' : '#1e9a62' } as Part)),
        { kind: 'cyl', c: [w * 0.3, h * 0.86, zU + 0.012], s: [0.016, 0.024, 0.016], tone: 1, rx: Math.PI / 2, color: black },
        { kind: 'ball', c: [w * 0.3, h * 0.86, zU + 0.028], s: [0.018, 0.018, 0.012], tone: 1, color: black },
        chrome(box(w * 0.2, split + (h - split) * 0.16, zU + 0.002, w * 0.36, 0.022, 0.004)),
        // the group head and the portafilter locked in under it, its handle pointing out
        chrome({ kind: 'cyl', c: [0, split - 0.018, zL - 0.02 + 0.045], s: [0.034, 0.036, 0.034], tone: 1 }),
        chrome({ kind: 'cyl', c: [0, split - 0.052, zL + 0.025], s: [0.036, 0.03, 0.036], tone: 1 }),
        chrome({ kind: 'cyl', c: [0, split - 0.074, zL + 0.025], s: [0.012, 0.016, 0.012], tone: 1 }),
        { kind: 'cyl', c: [0, split - 0.05, zL + 0.025 + 0.095], s: [0.012, 0.12, 0.012], tone: 1, rx: Math.PI / 2, color: black },
        { kind: 'ball', c: [0, split - 0.05, zL + 0.025 + 0.16], s: [0.017, 0.017, 0.017], tone: 1, color: black },
        // the steam wand: out of the head on the right, then straight down, with a rubber grip
        chrome({ kind: 'cyl', c: [w / 2 - 0.03, split + 0.008, zU + 0.02], s: [0.005, 0.04, 0.005], tone: 1, rx: Math.PI / 2 }),
        chrome({ kind: 'cyl', c: [w / 2 - 0.03, (split + 0.008 + 0.12) / 2, zU + 0.04], s: [0.005, split + 0.008 - 0.12, 0.005], tone: 1 }),
        { kind: 'cyl', c: [w / 2 - 0.03, split - 0.03, zU + 0.04], s: [0.008, 0.045, 0.008], tone: 1, color: black },
        chrome({ kind: 'cyl', c: [w / 2 - 0.03, 0.11, zU + 0.04], s: [0.007, 0.03, 0.007], tone: 1 }),
        // the pressure gauge (pale blue face in a chrome bezel) and the temperature display
        { kind: 'cyl', c: [-w * 0.22, h * 0.32, zL + 0.007], s: [0.036, 0.012, 0.036], tone: 1, rx: Math.PI / 2, color: '#a9cbe4' },
        chrome({ kind: 'torus', c: [-w * 0.22, h * 0.32, zL + 0.013], s: [0.037, 0.005, Math.PI * 2], tone: 1 }),
        { ...box(w * 0.2, h * 0.3, zL + 0.004, 0.06, 0.03, 0.006), dark: true },
        { ...box(w * 0.2, h * 0.3, zL + 0.0075, 0.03, 0.012, 0.002), screen: true },
      ];
      return parts;
    }
    case 'coffeemaker': {
      // a long base with dark end caps, the column on the left with the water tank on top, an arm across holding the
      // filter cone over the glass jug on its hotplate
      const black = '#18181a', cx = -w * 0.26, jx = w * 0.17, r = Math.min(0.07, d * 0.42), top = h * 0.58;
      return [
        box(0, 0.024, 0, w - 0.024, 0.038, d),
        ...[-1, 1].map((sx) => ({ ...box(sx * (w / 2 - 0.007), 0.024, 0, 0.014, 0.046, d + 0.004), color: black })),
        // power switch (a red light in it) and the jug switch
        { ...box(-w * 0.33, 0.024, d / 2 + 0.002, 0.04, 0.024, 0.004), color: black },
        { ...box(-w * 0.34, 0.024, d / 2 + 0.005, 0.006, 0.01, 0.003), color: '#e0301e' },
        { ...box(-w * 0.17, 0.024, d / 2 + 0.002, 0.04, 0.024, 0.004), color: black },
        { ...box(cx, 0.043 + (top - 0.043) / 2, -d * 0.08, 0.1, top - 0.043, d * 0.62), round: 0.006 },
        // the water tank: clear, with a scale, and its black lid
        { ...box(cx, top + (h * 0.95 - top) / 2, -d * 0.04, 0.14, h * 0.95 - top, d * 0.86), glass: 'clear' },
        { ...box(cx, top + 0.004, -d * 0.04, 0.138, 0.008, d * 0.84), color: '#eef1f2' },
        { ...box(cx, h * 0.975, -d * 0.04, 0.15, h * 0.05, d * 0.9), color: black, round: 0.006 },
        // the arm and the filter cone with its lid and handle
        { ...box((cx + jx) / 2 + 0.03, top + 0.01, 0, jx - cx, 0.014, 0.05), color: black },
        { kind: 'lathe', c: [jx, top + 0.02 + (h * 0.92 - top - 0.02) / 2, 0], s: [r * 1.15, h * 0.92 - top - 0.02, r * 1.15], tone: 1, color: black, profile: [[0, 0], [0.3, 0], [0.36, 0.12], [0.95, 0.88], [1, 1], [0, 1]] },
        { kind: 'cyl', c: [jx, h * 0.935, 0], s: [r * 1.05, 0.012, r * 1.05], tone: 1, color: black },
        { ...box(jx + r * 1.15 + 0.012, h * 0.8, 0, 0.012, 0.08, 0.025), color: black },
        { ...box(jx + r * 1.05 + 0.006, h * 0.835, 0, 0.03, 0.012, 0.025), color: black },
        // the hotplate and the jug: glass, coffee in it, a black lid and handle
        { kind: 'cyl', c: [jx, 0.046, 0], s: [r * 1.05, 0.008, r * 1.05], tone: 1, color: black },
        { kind: 'lathe', c: [jx, 0.05 + (h * 0.5 - 0.05) / 2, 0], s: [r, h * 0.5 - 0.05, r], tone: 1, glass: 'clear', profile: [[0, 0], [0.9, 0], [0.99, 0.06], [1, 0.55], [0.86, 0.82], [0.8, 1], [0, 1]] },
        { kind: 'lathe', c: [jx, 0.055 + (h * 0.3 - 0.055) / 2, 0], s: [r * 0.94, h * 0.3 - 0.055, r * 0.94], tone: 1, color: '#2a1609', profile: [[0, 0], [0.92, 0], [1, 0.1], [1, 1], [0, 1]] },
        { kind: 'cyl', c: [jx, h * 0.5 + 0.008, 0], s: [r * 0.82, 0.02, r * 0.82], tone: 1, color: black },
        { ...box(jx + r + 0.02, h * 0.3, 0, 0.012, h * 0.3, 0.025), color: black },
        { ...box(jx + r + 0.008, h * 0.44, 0, 0.03, 0.012, 0.025), color: black },
        { ...box(jx + r + 0.008, h * 0.16, 0, 0.03, 0.012, 0.025), color: black },
      ];
    }
    case 'humidifier':
      if (f.variant === 'diffuser') {
        // a small aroma diffuser: a white base band with its LIGHT and MIST buttons and a status light, on four little
        // feet; above it a frosted shade rounded over the top, lit from inside; the mist hole near the back of the top
        const r = Math.min(w, d) / 2, base = h * 0.17, can: [number, number][] = [[0, 0], [1, 0], [1, 0.9], [0.975, 0.965], [0.92, 0.995], [0.85, 1], [0, 1]];
        return [
          { kind: 'lathe', c: [0, base / 2 + 0.003, 0], s: [r * 0.99, base - 0.006, r * 0.99], tone: 1, sq: 2, profile: [[0, 0], [0.96, 0], [1, 0.08], [1, 1], [0, 1]] },
          ...[0.785, 2.356, 3.927, 5.498].map((a): Part => box(Math.cos(a) * r * 0.75, 0.0015, Math.sin(a) * r * 0.75, 0.008, 0.003, 0.006, 0.9)),
          { kind: 'lathe', c: [0, (base + h) / 2, 0], s: [r, h - base, r], tone: 1, sq: 2, profile: can, shine: true },
          { ...box(-r * 0.62, base * 0.55, r * 0.8, r * 0.28, base * 0.4, 0.004, 0.97), round: 0.001, rot: [0, -0.68, 0] },
          { ...box(r * 0.05, base * 0.55, r * 0.99, r * 0.5, base * 0.4, 0.004, 0.97), round: 0.001 },
          { kind: 'cyl', c: [-r * 0.12, base + h * 0.06, r * 0.995], s: [0.0012, 0.001, 0.0012], tone: 1, rx: Math.PI / 2, lit: '#3ddc6a' },
          { kind: 'cyl', c: [-r * 0.35, h + 0.0005, -r * 0.35], s: [r * 0.07, 0.002, r * 0.07], tone: 0.3, fog: true },
        ];
      }
      if (f.variant === 'glow') {
        // a tall cylinder: a white base with its buttons, a frosted tank above it that a light inside colours, a white
        // collar on top round the raised cap, and the mist hole in the middle of the cap
        const r = Math.min(w, d) / 2, base = h * 0.24, collar = h * 0.1, can: [number, number][] = [[0, 0], [0.97, 0], [1, 0.02], [1, 0.98], [0.97, 1], [0, 1]];
        const tube = (y0: number, y1: number, rr: number, extra: Partial<Part> = {}): Part => ({ kind: 'lathe', c: [0, (y0 + y1) / 2, 0], s: [rr, y1 - y0, rr], tone: 1, sq: 2, profile: can, ...extra });
        return [
          tube(0, base, r * 0.97),
          tube(base, h - collar, r * 0.98, { shine: true }),
          tube(h - collar, h, r, { tone: 1.02 }),
          tube(h - 0.002, h + 0.001, r * 0.84, { tone: 0.9 }),
          tube(h, h + 0.02, r * 0.58, { tone: 1.02 }),
          { kind: 'cyl', c: [0, h + 0.0205, 0], s: [r * 0.05, 0.002, r * 0.05], tone: 0.25, fog: true },
          // the round control pad and three buttons on the base's front
          { kind: 'cyl', c: [0, base * 0.42, r * 0.97], s: [r * 0.17, 0.004, r * 0.17], tone: 0.95, rx: Math.PI / 2 },
          { kind: 'cyl', c: [0, base * 0.42, r * 0.975], s: [r * 0.03, 0.003, r * 0.03], tone: 1, rx: Math.PI / 2, lit: '#5ab8ff' },
          ...[-1, 0, 1].map((k): Part => ({ kind: 'cyl', c: [k * r * 0.24, base * 0.78, r * 0.97 - Math.abs(k) * r * 0.03], s: [r * 0.05, 0.003, r * 0.05], tone: 0.8, rx: Math.PI / 2, rot: [Math.PI / 2, k * 0.25, 0] })),
        ];
      }
      // a rounded body, a darker base ring, and the nozzle the mist comes out of
      return [
        { kind: 'lathe', c: [0, h * 0.46, 0], s: [w / 2, h * 0.92, d / 2], tone: 1, sq: 2, profile: [[0, 0], [0.85, 0], [0.95, 0.05], [1, 0.3], [0.98, 0.6], [0.88, 0.85], [0.7, 0.95], [0.3, 1], [0, 1]] },
        { kind: 'cyl', c: [0, 0.012, 0], s: [w * 0.44, 0.024, w * 0.44], tone: 0.55 },
        { kind: 'torus', c: [0, h * 0.42, 0], s: [w * 0.5, 0.006, Math.PI * 2], tone: 0.75, rot: [Math.PI / 2, 0, 0] },
        { kind: 'cyl', c: [0, h * 0.93, 0], s: [w * 0.12, h * 0.07, w * 0.12], tone: 0.7 },
        { kind: 'cyl', c: [0, h * 0.965, 0], s: [w * 0.06, 0.004, w * 0.06], tone: 0.3, fog: true },
      ];
    case 'box': return boxParts(f);
    default:
      return [box(0, h / 2, 0, w, h, d)];
  }
}

/** How many seat cushions a sofa shows. */
export const sofaSeats = (f: { seats?: number; name?: string; size: [number, number, number] }) => seatsOf(f) ?? (f.size[0] > 1.9 ? 3 : 2);

/** A door or drawer handle on a front at depth z: a round knob, a bar pull on two stand-offs, or nothing. */
function grip(style: HandleStyle, x: number, y: number, z: number, vertical: boolean, len = 0.12): Part[] {
  if (style === 'none') return [];
  if (style === 'knob') {
    return [
      { kind: 'cyl', c: [x, y, z + 0.011], s: [0.007, 0.022, 0.007], tone: 1, rx: Math.PI / 2, metal: true },
      { kind: 'ball', c: [x, y, z + 0.024], s: [0.016, 0.016, 0.011], tone: 1, metal: true },
    ];
  }
  const off = 0.028, e = len / 2 - 0.012;
  return [
    { kind: 'box', c: [x, y, z + off], s: vertical ? [0.012, len, 0.012] : [len, 0.012, 0.012], tone: 1, round: 0.005, metal: true },
    { kind: 'cyl', c: [x - (vertical ? 0 : e), y - (vertical ? e : 0), z + off / 2], s: [0.005, off, 0.005], tone: 1, rx: Math.PI / 2, metal: true },
    { kind: 'cyl', c: [x + (vertical ? 0 : e), y + (vertical ? e : 0), z + off / 2], s: [0.005, off, 0.005], tone: 1, rx: Math.PI / 2, metal: true },
  ];
}

/**
 * A bath's fittings on the wall at its end, the short side at `wallX` (they reach in towards the middle), centred
 * across its width: a plain spout reaching out over the tub, one round mixer dial above, and a shower arm high up
 * with a round head tipped down over the bath.
 */
function wallTap(wallX: number, rim: number, w: number): Part[] {
  const chrome = (p: Part): Part => ({ ...p, soft: false, metal: true, tone: 1 });
  const k = -Math.sign(wallX) || -1, out = (n: number) => wallX + k * n; // n metres out from the wall, into the tub
  const along: [number, number, number] = [0, 0, Math.PI / 2]; // a cylinder's axis turned to run out of the wall
  const sy = rim + 0.16, my = rim + 0.38, hy = Math.max(rim + 1.25, 1.95), reach = Math.min(0.32, w * 0.2);
  return [
    // the spout: a round plate on the wall, a short straight tube out, its mouth turned down
    chrome({ kind: 'cyl', c: [out(0.004), sy, 0], s: [0.032, 0.008, 0.032], tone: 1, rot: along }),
    chrome({ kind: 'cyl', c: [out(0.085), sy, 0], s: [0.016, 0.16, 0.016], tone: 1, rot: along }),
    chrome({ kind: 'cyl', c: [out(0.16), sy - 0.012, 0], s: [0.016, 0.026, 0.016], tone: 1 }),
    // the mixer: a dial on a round plate, its lever across
    chrome({ kind: 'cyl', c: [out(0.004), my, 0], s: [0.06, 0.008, 0.06], tone: 1, rot: along }),
    chrome({ kind: 'cyl', c: [out(0.025), my, 0], s: [0.025, 0.035, 0.025], tone: 1, rot: along }),
    chrome({ kind: 'box', c: [out(0.045), my, 0.03], s: [0.012, 0.012, 0.07], tone: 1, round: 0.004 }),
    // the shower: an arm out of the wall, dropping a little, and a wide round head facing down
    chrome({ kind: 'cyl', c: [out(0.004), hy, 0], s: [0.028, 0.008, 0.028], tone: 1, rot: along }),
    { ...seg([wallX, hy, 0], [out(reach), hy - 0.06, 0], 0.01, 1), soft: false, metal: true },
    chrome({ kind: 'cyl', c: [out(reach), hy - 0.075, 0], s: [0.1, 0.018, 0.1], tone: 1 }),
    { kind: 'cyl', c: [out(reach), hy - 0.085, 0], s: [0.088, 0.002, 0.088], tone: 0.55, dark: true },
  ];
}

/**
 * A tap standing at (x, y, z), its spout reaching `reach` towards `yaw` (0 = the front, +z):
 * straight (a riser, a spout and a lever on top) or curved (a gooseneck arcing over, a lever at the side).
 */
function tap(style: FaucetStyle, x: number, y: number, z: number, yaw: number, riser: number, reach: number): Part[] {
  const dx = Math.sin(yaw), dz = Math.cos(yaw), r = 0.012, chrome = (p: Part): Part => ({ ...p, soft: false, metal: true, tone: 1 });
  const parts: Part[] = [
    { kind: 'cyl', c: [x, y + 0.006, z], s: [0.026, 0.012, 0.026], tone: 1, metal: true },
    { kind: 'cyl', c: [x, y + riser / 2, z], s: [r, riser, r], tone: 1, metal: true },
  ];
  if (style === 'curved') {
    const R = reach / 2, top = y + riser;
    parts.push(
      { kind: 'torus', c: [x + dx * R, top, z + dz * R], s: [R, r * 0.85, Math.PI], tone: 1, metal: true, rot: [0, Math.atan2(-dz, dx), 0] },
      { kind: 'cyl', c: [x + dx * reach, top - 0.016, z + dz * reach], s: [r * 1.05, 0.032, r * 1.05], tone: 1, metal: true },
      chrome(seg([x + dz * 0.012, y + riser * 0.45, z - dx * 0.012], [x + dz * 0.06, y + riser * 0.45 + 0.025, z - dx * 0.06], 0.006, 1)),
    );
  } else {
    const tip: [number, number, number] = [x + dx * reach, y + riser - 0.02, z + dz * reach];
    parts.push(
      chrome(seg([x, y + riser - 0.008, z], tip, r * 0.85, 1)),
      { kind: 'cyl', c: [tip[0], tip[1] - 0.012, tip[2]], s: [r, 0.02, r], tone: 1, metal: true },
      chrome(seg([x, y + riser, z], [x - dx * 0.055, y + riser + 0.025, z - dz * 0.055], 0.006, 1)),
    );
  }
  return parts;
}

/** A rail on two brackets off the wall (its back at −z), and what hangs on it. */
function wallRail(hang: HangStyle, w: number, h: number, d: number, plants: HangPlant | undefined, reach: number): Part[] {
  const by = h - 0.03, bz = -d / 2 + reach, x0 = w / 2 - 0.03;
  const parts: Part[] = [
    { kind: 'cyl', c: [0, by, bz], s: [0.012, w, 0.012], tone: 1, rot: [0, 0, Math.PI / 2] },
    ...[-1, 1].flatMap((sx) => [
      { ...seg([sx * x0, by, -d / 2 + 0.004], [sx * x0, by, bz], 0.01, 1), soft: false },
      { kind: 'cyl', c: [sx * x0, by, -d / 2 + 0.004], s: [0.025, 0.008, 0.025], tone: 1, rx: Math.PI / 2 } as Part,
    ]),
  ];
  const shades = ['#c9b8a3', '#5a6b7d', '#e8e4dc', '#8c4a3c', '#3c4a3a', '#d7c3b0'];
  if (hang === 'clothes') {
    // on hangers, side on to the wall like a wardrobe rail
    // the clothes hang across the bar, clear of the wall
    const n = Math.max(2, Math.floor((w - 0.12) / 0.08)), gd = Math.max(0.06, Math.min(0.44, d - 0.02, 2 * reach - 0.02));
    for (let k = 0; k < n; k++) {
      const x = -w / 2 + 0.06 + ((w - 0.12) * (k + 0.5)) / n, len = Math.min(h - 0.12, [0.75, 0.6, 0.95, 0.7][k % 4] * Math.min(1, h));
      parts.push(
        { kind: 'torus', c: [x, by + 0.012, bz], s: [0.014, 0.0025, Math.PI * 1.3], tone: 1, metal: true, rot: [0, Math.PI / 2, -0.4] },
        { kind: 'box', c: [x, by - 0.045, bz], s: [0.01, 0.012, gd * 0.92], tone: 1, color: '#8a6a4f' },
        { kind: 'box', c: [x, by - 0.06 - len / 2, bz], s: [0.045, len, gd], tone: 1, round: 0.02, soft: true, pot: true, color: shades[k % shades.length], cloth: 'garment' },
      );
    }
  } else if (hang === 'towels') {
    // folded over the bar: longer in front, shorter behind
    const n = Math.max(1, Math.round(w / 0.45)), tw = w / n - 0.05;
    for (let k = 0; k < n; k++) {
      const x = -w / 2 + (w * (k + 0.5)) / n, front = Math.min(h - 0.05, 0.5), back = front * 0.7, c = ['#e9e4da', '#c9d3d6', '#d9c7b4'][k % 3];
      parts.push(
        { kind: 'cyl', c: [x, by, bz], s: [0.022, tw, 0.022], tone: 1, rot: [0, 0, Math.PI / 2], soft: true, pot: true, color: c, cloth: 'towel' },
        { kind: 'box', c: [x, by - front / 2, bz + 0.016], s: [tw, front, 0.012], tone: 1, round: 0.005, soft: true, pot: true, color: c, cloth: 'towel' },
        { kind: 'box', c: [x, by - back / 2, bz - 0.016], s: [tw, back, 0.012], tone: 0.92, round: 0.005, soft: true, pot: true, color: c, cloth: 'towel' },
      );
    }
  } else if (hang === 'plants') {
    // small pots on three strings each, and in each a plant spilling over: one kind, or a different one in each pot
    const n = Math.max(1, Math.round(w / 0.35)), drop = Math.min(0.3, h * 0.45), room = Math.max(0.1, h - drop - 0.05);
    for (let k = 0; k < n; k++) {
      const x = -w / 2 + (w * (k + 0.5)) / n, py = by - drop, pr = 0.065;
      for (let j = 0; j < 3; j++) {
        const a = (j / 3) * Math.PI * 2;
        parts.push({ ...seg([x, by - 0.01, bz], [x + Math.cos(a) * pr * 0.9, py + 0.07, bz + Math.sin(a) * pr * 0.9], 0.0015, 1), color: '#c2a878' });
      }
      parts.push({ kind: 'lathe', c: [x, py + 0.035, bz], s: [pr, 0.07, pr], tone: 1, sq: 2, pot: true, color: '#efede8', profile: [[0, 0], [0.7, 0], [0.9, 0.3], [1, 1], [0.92, 1], [0.86, 0.5], [0, 0.4]] });
      const kind = !plants || plants === 'mixed' ? MIX[k % MIX.length] : plants;
      parts.push(...hangingPlant(kind, [x, py + 0.07, bz], pr, room, k));
    }
  }
  return parts;
}

/** A flat leaf (or a fern's frond, its leaflets run together) from a to b, `wide` across, lying face-up along its length. */
function blade(a: [number, number, number], b: [number, number, number], wide: number, color: string, tone = 1): Part {
  const s0 = seg(a, b, 0.002, tone);
  // a cylinder's turn stands its length along a→b; its x stays in the upright plane through a→b, its z lies level across it
  return { kind: 'box', c: s0.c, s: [0.0025, s0.s[1], wide], tone, soft: true, color, rot: s0.rot };
}

/**
 * A plant in a hanging pot, its soil at `top`: pothos vines with heart-shaped leaves, strings of pearls, the arching
 * fronds of a Boston fern, a spider plant's striped leaves with babies on runners, or hoya's waxy leaves and pink
 * flowers. Hangs no further than `room` below the pot's rim.
 */
function hangingPlant(kind: Exclude<HangPlant, 'mixed'>, [x, top, z]: [number, number, number], pr: number, room: number, k: number): Part[] {
  const out: Part[] = [], leaf = (c: [number, number, number], s: [number, number, number], color: string, tone = 1, ry = 0, rx = 0): Part => ({ kind: 'ball', c, s, tone, soft: true, color, rot: [rx, ry, 0] });
  const rand = (i: number) => { const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  if (kind === 'trailing' || kind === 'hoya') {
    // vines over the rim and down, leaves in pairs along them (hoya's thicker, darker and glossy, with a few flowers)
    const green = kind === 'hoya' ? '#3e6a3a' : '#4f7a46', ls: [number, number, number] = kind === 'hoya' ? [0.02, 0.012, 0.009] : [0.018, 0.016, 0.008];
    out.push(leaf([x, top + 0.01, z], [pr * 1.05, 0.04, pr * 1.05], green));
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * Math.PI * 2 + k, vine = Math.min(room, 0.14 + 0.22 * rand(j)), steps = Math.max(3, Math.round(vine / 0.035));
      for (let q = 0; q < steps; q++) {
        const f = q / (steps - 1), r = pr * (1.05 + 0.15 * Math.sin(f * 3));
        out.push(leaf([x + Math.cos(a) * r, top - vine * f, z + Math.sin(a) * r], ls, green, q % 2 ? 0.85 : 1.1, -a + Math.PI / 2 + (q % 2 ? 0.5 : -0.5)));
      }
      if (kind === 'hoya' && j % 2 === 0) {
        // a round head of small pale pink star flowers, each with a red eye, standing out from the vine
        const fy = top - vine * 0.55, fx = x + Math.cos(a) * pr * 1.55, fz = z + Math.sin(a) * pr * 1.55;
        for (let q = 0; q < 12; q++) {
          const b = (q / 12) * Math.PI * 2, r = q % 2 ? 0.02 : 0.012, p: [number, number, number] = [fx + Math.cos(b) * r * Math.cos(a + Math.PI / 2), fy + Math.sin(b) * r, fz + Math.cos(b) * r * Math.sin(a + Math.PI / 2)];
          out.push(leaf(p, [0.008, 0.008, 0.006], '#f3d2da'));
          out.push(leaf([p[0] + Math.cos(a) * 0.005, p[1], p[2] + Math.sin(a) * 0.005], [0.0028, 0.0028, 0.0028], '#a8253f'));
        }
      }
    }
  } else if (kind === 'pearls') {
    // strands of small round beads hanging straight down over the rim, swaying a little
    out.push(leaf([x, top + 0.005, z], [pr * 0.95, 0.02, pr * 0.95], '#7da463'));
    for (let j = 0; j < 12; j++) {
      const a = (j / 12) * Math.PI * 2 + rand(j), r = pr * (0.7 + 0.35 * rand(j + 20)), len = Math.min(room, 0.12 + 0.3 * rand(j + 40)), beads = Math.round(len / 0.016);
      for (let q = 0; q < beads; q++) {
        const f = q / beads, sway = Math.sin(f * 4 + j) * 0.01, out1 = q < 2 ? 0.01 * (2 - q) : 0;
        out.push(leaf([x + Math.cos(a) * (r + out1) + sway, top - len * f, z + Math.sin(a) * (r + out1)], [0.0065, 0.0065, 0.0065], '#86ad6b', q % 3 ? 1 : 1.12));
      }
    }
  } else if (kind === 'fern') {
    // a crown of fronds arching up and out of the pot and falling over its edge, thick with leaflets down both sides
    out.push(leaf([x, top + 0.01, z], [pr * 0.95, 0.035, pr * 0.95], '#557d36'));
    for (let j = 0; j < 16; j++) {
      const a = (j / 16) * Math.PI * 2 + rand(j) * 0.4, reach = 0.13 + 0.07 * rand(j + 9), fall = Math.min(room, 0.08 + 0.16 * rand(j + 3)), up = j % 2 ? 0.08 : 0.04;
      const at = (f: number): [number, number, number] => [x + Math.cos(a) * reach * Math.min(1, f * 1.4), top + up * Math.sin(Math.PI * Math.min(1, f * 1.6)) - fall * Math.max(0, f - 0.45) / 0.55, z + Math.sin(a) * reach * Math.min(1, f * 1.4)];
      for (let q = 0; q < 8; q++) {
        // the stem, and a leaflet out to each side of it, shorter towards the tip, drooping a little
        const p0 = at(q / 8), p1 = at((q + 1) / 8), len = 0.055 * (1 - q / 10), m: [number, number, number] = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2];
        out.push(blade(p0, p1, 0.004, '#4f7432'));
        for (const side of [-1, 1]) out.push(blade(m, [m[0] - Math.sin(a) * side * len + Math.cos(a) * len * 0.3, m[1] - len * 0.25, m[2] + Math.cos(a) * side * len + Math.sin(a) * len * 0.3], 0.014, '#5e8c3f', (q + (side > 0 ? 1 : 0)) % 2 ? 0.9 : 1.1));
      }
    }
  } else {
    // spider plant: long arching leaves, green edged with cream, and runners with small plantlets dangling below
    for (let j = 0; j < 18; j++) {
      // up out of the pot and over in a smooth arch, the tip falling a little below the rim
      const a = (j / 18) * Math.PI * 2 + rand(j) * 0.5, reach = 0.13 + 0.08 * rand(j + 5), rise = 0.05 + 0.06 * rand(j + 2), fall = Math.min(room * 0.5, 0.04 + 0.1 * rand(j + 7));
      const at = (f: number): [number, number, number] => [x + Math.cos(a) * (pr * 0.5 + reach * f), top + (rise + fall) * Math.sin(Math.PI * 0.75 * f) / Math.sin(Math.PI * 0.75 * 0.66) - fall * f * f * 1.6, z + Math.sin(a) * (pr * 0.5 + reach * f)];
      for (let q = 0; q < 6; q++) {
        const p0 = at(q / 6), p1 = at((q + 1) / 6), wide = 0.018 * (1 - q / 7);
        // green edges, a cream stripe down the middle
        out.push(blade(p0, p1, wide, '#5f8f3e'));
        out.push(blade([p0[0], p0[1] + 0.0015, p0[2]], [p1[0], p1[1] + 0.0015, p1[2]], wide * 0.4, '#e4e6c2'));
      }
    }
    for (let j = 0; j < 2; j++) {
      // a runner arching out over the rim and down, a small rosette of leaves at its end
      const a = k + j * Math.PI + 0.6, len = Math.min(room, 0.25 + 0.1 * j), out0 = pr * 1.1, out1 = pr * 1.9;
      const run = (f: number): [number, number, number] => { const r = out0 + (out1 - out0) * Math.min(1, f * 2); return [x + Math.cos(a) * r, top + 0.03 * Math.sin(Math.PI * Math.min(1, f * 2)) - len * Math.max(0, f - 0.3) / 0.7, z + Math.sin(a) * r]; };
      for (let q = 0; q < 5; q++) out.push({ ...seg(run(q / 5), run((q + 1) / 5), 0.0015, 1), color: '#c9c9a0' });
      const end = run(1);
      for (let q = 0; q < 8; q++) {
        // each leaf up and out, then over and down
        const b = (q / 8) * Math.PI * 2 + 0.3, l = 0.04 + 0.012 * (q % 3), c = Math.cos(b), d = Math.sin(b);
        const mid: [number, number, number] = [end[0] + c * l * 0.55, end[1] + l * 0.45, end[2] + d * l * 0.55];
        out.push(blade(end, mid, 0.011, '#6a9a45'));
        out.push(blade(mid, [end[0] + c * l, end[1] + l * 0.15, end[2] + d * l], 0.008, '#6a9a45', 1.1));
      }
    }
  }
  return out;
}

/** A sofa's seat count: set on it, or read from a name like '2-seat sofa' (pieces placed before seats were kept). */
function seatsOf(f: { seats?: number; name?: string }): number | undefined {
  if (f.seats) return Math.max(1, Math.min(6, Math.round(f.seats)));
  const m = f.name?.match(/(\d)[- ]seat/i);
  return m ? +m[1] : undefined;
}

/** A cylinder from a to b (stems, branches, cactus arms). */
/**
 * A stocked drinks fridge: a dark cabinet on a vented plinth, a pale liner, wire shelves of cans with bottles
 * standing on the floor below, an LED strip across the top inside, and a framed glass door with a bar handle.
 */
function miniFridge(w: number, h: number, d: number): Part[] {
  const t = 0.03, base = 0.05, door = 0.04, fw = 0.04;
  const y0 = base + t, y1 = h - t, iw = w - 2 * t, zb = -d / 2 + t, zf = d / 2 - door - 0.005, id = zf - zb;
  const liner = '#d9dcdf', wire = '#e4e6e8';
  const parts: Part[] = [
    // the cabinet and its plinth, with a dark vent along the front
    { kind: 'box', c: [0, base / 2, -0.01], s: [w - 0.02, base, d - 0.04], tone: 0.8 },
    { kind: 'box', c: [0, base / 2, d / 2 - 0.03], s: [w - 0.1, base * 0.5, 0.01], tone: 1, dark: true },
    { kind: 'box', c: [-w / 2 + t / 2, (base + h) / 2, -door / 2], s: [t, h - base, d - door], tone: 1, round: 0.006 },
    { kind: 'box', c: [w / 2 - t / 2, (base + h) / 2, -door / 2], s: [t, h - base, d - door], tone: 1, round: 0.006 },
    { kind: 'box', c: [0, h - t / 2, -door / 2], s: [w, t, d - door], tone: 1.05, round: 0.006 },
    { kind: 'box', c: [0, base + t / 2, -door / 2], s: [w, t, d - door], tone: 1 },
    { kind: 'box', c: [0, (base + h) / 2, -d / 2 + t / 2], s: [w, h - base, t], tone: 1 },
    // the liner: back and sides inside, pale so the light shows
    { kind: 'box', c: [0, (y0 + y1) / 2, zb + 0.003], s: [iw, y1 - y0, 0.006], tone: 1, color: liner },
    { kind: 'box', c: [-iw / 2 + 0.003, (y0 + y1) / 2, (zb + zf) / 2], s: [0.006, y1 - y0, id], tone: 0.96, color: liner },
    { kind: 'box', c: [iw / 2 - 0.003, (y0 + y1) / 2, (zb + zf) / 2], s: [0.006, y1 - y0, id], tone: 0.96, color: liner },
    // LED strips: across the top and down both sides, just behind the door, where they show through the glass
    { kind: 'box', c: [0, y1 - 0.006, zf - 0.03], s: [iw - 0.03, 0.008, 0.014], tone: 1, led: true },
    { kind: 'box', c: [-iw / 2 + 0.008, (y0 + y1) / 2, zf - 0.012], s: [0.008, y1 - y0 - 0.04, 0.01], tone: 1, led: true },
    { kind: 'box', c: [iw / 2 - 0.008, (y0 + y1) / 2, zf - 0.012], s: [0.008, y1 - y0 - 0.04, 0.01], tone: 1, led: true },
  ];
  // bottles stand on the floor (the tallest gap); the shelves above carry cans
  const ih = y1 - y0, low = Math.min(0.27, ih * 0.4), above = ih - low - 0.03, n = Math.max(1, Math.floor(above / 0.16));
  const gap = above / n;
  const levels = [y0 + 0.004, ...Array.from({ length: n }, (_, k) => y0 + low + k * gap)];
  const CANS = ['#c8102e', '#f2f2f2', '#1f5fae', '#e8b425', '#2f8f46', '#111111', '#f08a24'];
  const GLASS = ['#3d6b2f', '#8a5a2b', '#e9eef0', '#2b4c7e'];
  levels.forEach((y, li) => {
    if (li > 0) {
      // a wire shelf: a thin pale slab with a raised front bar
      parts.push({ kind: 'box', c: [0, y - 0.004, (zb + zf) / 2], s: [iw - 0.012, 0.006, id - 0.01], tone: 1, color: wire });
      parts.push({ kind: 'box', c: [0, y + 0.008, zf - 0.008], s: [iw - 0.012, 0.012, 0.006], tone: 1, color: wire });
    }
    const bottles = li === 0, r = bottles ? 0.032 : 0.033, pitch = 2 * r + 0.008;
    const across = Math.max(1, Math.floor((iw - 0.02) / pitch)), rows = Math.max(1, Math.min(3, Math.floor((id - 0.02) / pitch)));
    for (let row = 0; row < rows; row++) {
      const z = zf - 0.02 - r - row * pitch;
      for (let k = 0; k < across; k++) {
        const x = -((across - 1) * pitch) / 2 + k * pitch, seed = li * 7 + row * 3 + k;
        if (bottles) {
          const color = GLASS[seed % GLASS.length], body = 0.16, neck = 0.07;
          parts.push(
            { kind: 'cyl', c: [x, y + body / 2, z], s: [r, body, r], tone: 1, color },
            { kind: 'lathe', c: [x, y + body + 0.015, z], s: [r, 0.03, r], tone: 1, color, profile: [[1, 0], [0.8, 0.5], [0.4, 1]] },
            { kind: 'cyl', c: [x, y + body + 0.03 + neck / 2, z], s: [0.012, neck, 0.012], tone: 1, color },
            { kind: 'cyl', c: [x, y + body + 0.03 + neck + 0.006, z], s: [0.014, 0.012, 0.014], tone: 1, color: '#c9a646', metal: seed % 2 === 0 },
            // a label round its middle
            { kind: 'cyl', c: [x, y + body * 0.5, z], s: [r + 0.001, 0.07, r + 0.001], tone: 1, color: seed % 3 ? '#efe6d2' : '#d8c27a' },
          );
        } else {
          const ch = Math.min(0.122, gap - 0.03), color = CANS[seed % CANS.length];
          parts.push(
            { kind: 'cyl', c: [x, y + ch / 2, z], s: [r, ch, r], tone: 1, color },
            { kind: 'cyl', c: [x, y + ch + 0.003, z], s: [r * 0.85, 0.006, r * 0.85], tone: 1, metal: true },
          );
        }
      }
    }
  });
  // the door: a black frame round a clear pane, and a bar handle down the opening side
  const dz = d / 2 - door / 2, dh = h - base - 0.004, dy = base + 0.002 + dh / 2;
  parts.push(
    { kind: 'box', c: [-w / 2 + fw / 2, dy, dz], s: [fw, dh, door], tone: 0.9, round: 0.004 },
    { kind: 'box', c: [w / 2 - fw / 2, dy, dz], s: [fw, dh, door], tone: 0.9, round: 0.004 },
    { kind: 'box', c: [0, h - 0.002 - fw / 2, dz], s: [w - 2 * fw, fw, door], tone: 0.9 },
    { kind: 'box', c: [0, base + 0.002 + fw * 0.75, dz], s: [w - 2 * fw, fw * 1.5, door], tone: 0.9 },
    { kind: 'box', c: [0, dy + fw * 0.25, dz], s: [w - 2 * fw + 0.01, dh - fw * 2.5 + 0.01, 0.006], tone: 1, glass: 'clear', color: '#5d676e' },
    { kind: 'box', c: [w / 2 - fw / 2, dy, d / 2 + 0.022], s: [0.014, Math.min(0.5, dh * 0.6), 0.014], tone: 1, metal: true, round: 0.005 },
    { kind: 'box', c: [w / 2 - fw / 2, dy + Math.min(0.25, dh * 0.3) - 0.01, d / 2 + 0.01], s: [0.012, 0.012, 0.024], tone: 1, metal: true },
    { kind: 'box', c: [w / 2 - fw / 2, dy - Math.min(0.25, dh * 0.3) + 0.01, d / 2 + 0.01], s: [0.012, 0.012, 0.024], tone: 1, metal: true },
  );
  return parts;
}

/**
 * A mid-century platform bed: a thin wooden deck with rounded front corners, wider and longer than the mattress,
 * on four square legs that splay out; behind the mattress two wooden arms lean back and hold an upholstered
 * headboard cushion. Its wood takes the piece's finish; the cushion is the 'headboard' textile.
 */
function platformBed(w: number, h: number, d: number): { top: number; parts: Part[] } {
  const slab = 0.03, deck = Math.max(0.14, Math.min(0.26, h - 0.22)), top = deck + slab;
  const wood = (p: Part): Part => p;
  const parts: Part[] = [
    // the deck, its front corners rounded off, and a rail under its edge all round
    { kind: 'plate', c: [0, deck + slab / 2, 0], s: [w, d, slab], tone: 1, corner: 0.05, rot: [-Math.PI / 2, 0, 0] },
    { kind: 'box', c: [0, deck - 0.03, 0], s: [w - 0.2, 0.06, d - 0.2], tone: 0.82 },
    // a centre rail and slats under the mattress, seen only from low down
    { kind: 'box', c: [0, deck - 0.03, 0], s: [0.05, 0.06, d - 0.24], tone: 0.78 },
  ];
  // four square legs, set in from the corners and splayed out (and a little forward and back)
  const lt = 0.045, tz = 0.12, tx = 0.16;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const az = sx * 0.16, ax = -sz * 0.1, up = [-Math.sin(az), Math.cos(az) * Math.cos(ax), Math.cos(az) * Math.sin(ax)];
    const L = deck / up[1], tp = [sx * (w / 2 - tx), deck, sz * (d / 2 - tz)];
    parts.push(wood({ kind: 'box', c: [tp[0] - (up[0] * L) / 2, deck / 2, tp[2] - (up[2] * L) / 2], s: [lt, L, lt], tone: 0.95, rot: [ax, 0, az] }));
  }
  // the headboard: two arms from the deck's back corners leaning back, and the cushion held between them
  const lean = -0.2, cw = w - 0.12, cushH = 0.42, cushT = 0.1;
  const rise = Math.cos(lean), back = Math.sin(lean);
  // the arms stop a little under the cushion's top edge, broad where they meet the deck and narrowing up
  const armH = (h - 0.04 + cushH * rise - 0.07 - top) / rise;
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - 0.035), z = -d / 2 + 0.07;
    parts.push({ kind: 'box', c: [x, top + (armH * rise) / 2, z + (armH * back) / 2], s: [0.035, armH, 0.06], tone: 1, round: 0.008, rot: [lean, 0, 0] });
    parts.push({ kind: 'box', c: [x, top + (armH * 0.3 * rise) / 2, z + (armH * 0.3 * back) / 2 + 0.03], s: [0.035, armH * 0.3, 0.06], tone: 1, round: 0.008, rot: [lean - 0.25, 0, 0] });
  }
  // the cushion sits from just above the mattress to the arms' tops, leaning with them
  const cy = h - 0.04 + (cushH * rise) / 2, along = (cy - top) / rise, cz = -d / 2 + 0.06 + along * back + 0.015;
  parts.push({ kind: 'box', c: [0, cy, cz], s: [cw, cushH, cushT], tone: 1, round: 0.045, soft: true, cloth: 'weave', fabric: 'headboard', face: 'front', rot: [lean, 0, 0] });
  // a board behind the cushion between the arms
  parts.push({ kind: 'box', c: [0, cy - 0.02, cz - cushT / 2 - 0.012], s: [cw, cushH - 0.04, 0.018], tone: 0.88, rot: [lean, 0, 0] });
  return { top, parts };
}

/**
 * Parts swung about a vertical hinge line at (px, pz) by `theta` (three's turn about y). A handle's round
 * stand-offs, turned to face front, become square posts so they can turn with the door.
 */
function swing(parts: Part[], px: number, pz: number, theta: number): Part[] {
  const c = Math.cos(theta), s = Math.sin(theta);
  return parts.map((p) => {
    const q: Part = p.kind === 'cyl' && p.rx && !p.rot ? { ...p, kind: 'box', s: [p.s[0] * 2, p.s[0] * 2, p.s[1]], rx: undefined } : p;
    const dx = q.c[0] - px, dz = q.c[2] - pz;
    return { ...q, c: [px + dx * c + dz * s, q.c[1], pz - dx * s + dz * c], rot: [0, theta, 0] };
  });
}

const LINER = '#eef0f1';

/**
 * A fridge built into a tall kitchen cabinet: a carcass and plinth like the cabinets beside it and two flat cabinet
 * doors that take its colour and finish, the fridge behind the upper one and the freezer behind the lower. An open
 * door swings out from its hinges, showing the white inside: glass shelves, a crisper and some food in the
 * fridge, bins on the inside of its door, and drawers in the freezer.
 */
function panelFridge(w: number, h: number, d: number, hs: HandleStyle, hinge: 'left' | 'right', opened: FridgeDoor[]): Part[] {
  const box = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, tone = 1): Part => ({ kind: 'box', c: [cx, cy, cz], s: [sx, sy, sz], tone });
  const white = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, tone = 1): Part => ({ ...box(cx, cy, cz, sx, sy, sz, tone), color: LINER });
  const base = 0.08, t = 0.018, ft = 0.02, gap = 0.004;
  const zc = d / 2 - ft, cd = zc + d / 2, cz = (zc - d / 2) / 2; // the carcass, behind the doors
  const split = base + Math.min(0.85, (h - base) * 0.42); // the freezer below, the fridge above
  const ix = w / 2 - t - 0.012, iw = 2 * ix; // inside the insulated walls
  const back = -d / 2 + t + 0.03, id = zc - back; // inside depth
  const parts: Part[] = [
    box(0, base / 2, -0.03, w - 0.04, base, d - 0.1, 0.6),
    box(-w / 2 + t / 2, base + (h - base) / 2, cz, t, h - base, cd),
    box(w / 2 - t / 2, base + (h - base) / 2, cz, t, h - base, cd),
    box(0, h - t / 2, cz, w - 2 * t, t, cd),
    box(0, base + t / 2, cz, w - 2 * t, t, cd),
    box(0, base + (h - base) / 2, -d / 2 + t / 2, w - 2 * t, h - base, t),
    box(0, split, cz, w - 2 * t, 0.05, cd),
  ];
  // the white inside of a compartment from y0 to y1: back, sides, floor and ceiling
  const cavity = (y0: number, y1: number): Part[] => {
    const m = (y0 + y1) / 2, ch = y1 - y0, z = back + id / 2;
    return [
      white(0, m, back - 0.004, iw, ch, 0.008, 0.98),
      white(-ix - 0.004, m, z, 0.008, ch, id), white(ix + 0.004, m, z, 0.008, ch, id),
      white(0, y0 - 0.004, z, iw + 0.016, 0.008, id), white(0, y1 + 0.004, z, iw + 0.016, 0.008, id),
    ];
  };
  const fy0 = split + 0.025 + 0.012, fy1 = h - t - 0.012, zy0 = base + t + 0.012, zy1 = split - 0.025 - 0.012;
  if (opened.includes('fridge')) {
    const fh = fy1 - fy0, shelves = 3, crisp = Math.min(0.2, fh * 0.18);
    parts.push(...cavity(fy0, fy1));
    // the crisper drawer along the bottom, glass shelves above, and a light at the top
    parts.push(white(0, fy0 + crisp / 2, back + id / 2 + 0.01, iw - 0.01, crisp, id - 0.03, 0.94), { ...box(0, fy0 + crisp + 0.004, back + id / 2, iw, 0.006, id - 0.01), glass: 'frosted' });
    const sy = (k: number) => fy0 + crisp + ((fh - crisp) * (k + 1)) / (shelves + 1);
    for (let k = 0; k < shelves; k++) parts.push({ ...box(0, sy(k), back + id / 2, iw, 0.006, id - 0.02), glass: 'clear' });
    parts.push({ ...box(0, fy1 - 0.01, back + 0.08, Math.min(0.2, iw * 0.4), 0.012, 0.03), color: '#ffffff', tone: 1.25 });
    // a little food: a carton, bottles, jars and a dish
    const floor = (k: number) => (k < 0 ? fy0 + crisp + 0.007 : sy(k) + 0.003);
    const food: Part[] = [
      { ...box(-ix * 0.55, floor(0) + 0.11, back + 0.12, 0.07, 0.22, 0.07), color: '#f4f1e8' },
      { kind: 'cyl', c: [-ix * 0.1, floor(0) + 0.1, back + 0.1], s: [0.035, 0.2, 0.035], tone: 1, color: '#6f9a5a' },
      { kind: 'cyl', c: [ix * 0.45, floor(1) + 0.05, back + 0.14], s: [0.04, 0.1, 0.04], tone: 1, color: '#c8553d' },
      { kind: 'cyl', c: [ix * 0.1, floor(1) + 0.045, back + 0.1], s: [0.035, 0.09, 0.035], tone: 1, color: '#e3b448' },
      { ...box(-ix * 0.35, floor(-1) + 0.03, back + 0.16, 0.2, 0.06, 0.15), color: '#d9dde0' },
      { kind: 'cyl', c: [ix * 0.4, floor(2) + 0.04, back + 0.12], s: [0.06, 0.08, 0.06], tone: 1, color: '#b9c9d6' },
    ];
    parts.push(...food.filter((p) => p.c[1] + p.s[1] / 2 < fy1 - 0.02));
  }
  if (opened.includes('freezer')) {
    const zh = zy1 - zy0, n = zh > 0.45 ? 3 : 2, dh = zh / n;
    parts.push(...cavity(zy0, zy1));
    // white drawers, each with a front lip to pull it by
    for (let k = 0; k < n; k++) {
      const y = zy0 + dh * (k + 0.5);
      parts.push(white(0, y - 0.005, back + id / 2, iw - 0.01, dh - 0.03, id - 0.02, 0.95), white(0, y + dh / 2 - 0.03, zc - 0.015, iw - 0.01, 0.03, 0.012, 1.05));
    }
  }
  // the doors: flat cabinet fronts with their handles by the free edge, the fridge's low and the freezer's high
  const sx = hinge === 'right' ? -1 : 1, gx = sx * (w / 2 - 0.05), px = -sx * (w / 2), zf = d / 2 - ft / 2;
  const door = (y0: number, y1: number, gy: number, len: number, which: FridgeDoor): Part[] => {
    const m = (y0 + y1) / 2, dh = y1 - y0, open = opened.includes(which);
    const front: Part[] = [box(0, m, zf, w - 2 * gap, dh, ft, 1.04), ...grip(hs, gx, gy, d / 2, true, len)];
    if (!open) return front;
    // its inside: a white lining and, on the fridge door, bins for bottles and jars
    const inside: Part[] = [white(0, m, zc - 0.006, w - 0.08, dh - 0.06, 0.012, 0.97)];
    if (which === 'fridge') for (let k = 0; k < 3; k++) inside.push(white(0, y0 + 0.12 + (dh - 0.2) * (k / 2.4), zc - 0.05, w - 0.12, 0.07, 0.08, 0.93));
    return swing([...front, ...inside], px, zc, sx > 0 ? -DOOR_SWING : DOOR_SWING);
  };
  parts.push(...door(split + gap / 2, h - gap, split + 0.32, 0.36, 'fridge'), ...door(base + gap, split - gap / 2, split - 0.16, 0.24, 'freezer'));
  return parts;
}

/** Pieces whose doors (or drawers) can be counted, and how many they get from their width when not set. */
export const DOORED: Partial<Record<Shape, (w: number) => number>> = {
  cabinet: (w) => (w > 0.7 ? 2 : 1), wallcab: (w) => (w < 0.5 ? 1 : 2), sink: (w) => (w > 0.6 ? 2 : 1), vanity: (w) => (w > 0.5 ? 2 : 1),
  counter: (w) => Math.max(1, Math.round(w / 0.6)), console: () => 3, tv: () => 2, drawers: (w) => (w > 1 ? 2 : 1),
};
/** The most doors a piece can take: none narrower than 12 cm. */
export const maxDoors = (w: number) => Math.max(1, Math.min(12, Math.floor(w / 0.12)));
/** How many doors (dressers: drawers) across a piece has. */
export function doorsOf(f: { shape: Shape; size: [number, number, number]; doors?: number }): number {
  const auto = DOORED[f.shape]?.(f.size[0]) ?? 1;
  return Math.max(1, Math.min(maxDoors(f.size[0]), Math.round(f.doors ?? auto)));
}
/** A dresser's rows of drawers. */
export function drawerRows(f: { size: [number, number, number]; rows?: number }): number {
  const h = f.size[1], most = Math.max(1, Math.floor((h - 0.08) / 0.1));
  return Math.max(1, Math.min(most, Math.round(f.rows ?? Math.max(2, Math.round((h - 0.08) / 0.24)))));
}
/** Which edge of door `k` of `n` its handle goes near: doors pair up and meet in the middle; an odd one out at the end is hinged on the outside, its handle on its inner edge. */
const handleSide = (n: number, k: number) => (n === 1 ? 1 : k === n - 1 && n % 2 ? -1 : k % 2 ? -1 : 1);

/** How far a projector's lens points up unless set, degrees. */
export const PROJECTOR_TILT = 10;
/** Projector tilts to pick from, degrees. */
export const PROJECTOR_TILTS = [0, 10, 20, 30, 45];
/** How wide the picture is for each metre it's thrown (a throw ratio of 1.2). */
export const THROW = 1 / 1.2;
const PROJ = { r: 0.048, L: 0.17 };

/** Where a projector's beam leaves its lens and which way it goes, in the piece's own frame (front +z). */
export function projectorBeam(f: Pick<Furniture, 'tilt'>): { from: [number, number, number]; dir: [number, number, number]; centre: [number, number, number] } {
  const t = ((f.tilt ?? PROJECTOR_TILT) * Math.PI) / 180, dir: [number, number, number] = [0, Math.sin(t), Math.cos(t)];
  // the body pivots on its stand high enough that its back end clears the foot
  const py = 0.03 + Math.sin(t) * PROJ.L / 2 + PROJ.r * Math.cos(t);
  const centre: [number, number, number] = [0, py, 0];
  return { from: [dir[0] * (PROJ.L / 2 + 0.002), py + dir[1] * (PROJ.L / 2 + 0.002), dir[2] * (PROJ.L / 2 + 0.002)], dir, centre };
}

/** A small round projector tipped up on a stand: a frosted foot, an upright strap holding the body on a pivot
 *  with an orange knob, the body wrapped in speaker mesh, and the lens at its front end. */
function projectorParts(f: { tilt?: number }): Part[] {
  const { dir, centre: c } = projectorBeam(f), { r, L } = PROJ;
  const end = (k: number): [number, number, number] => [c[0] + dir[0] * k, c[1] + dir[1] * k, c[2] + dir[2] * k];
  const orange = '#f0652d';
  return [
    { kind: 'cyl', c: [0, 0.007, -0.01], s: [0.062, 0.014, 0.062], tone: 1.05, glass: 'frosted' },
    { kind: 'cyl', c: [0, 0.004, -0.01], s: [0.058, 0.008, 0.058], tone: 1 },
    { kind: 'box', c: [-r - 0.01, c[1] / 2 + 0.006, 0], s: [0.012, c[1] + 0.012, 0.032], tone: 1.02, round: 0.005 },
    { kind: 'cyl', c: [-r - 0.018, c[1], 0], s: [0.017, 0.012, 0.017], tone: 1, color: orange, rot: [0, 0, Math.PI / 2] },
    { kind: 'cyl', c: [-r - 0.018, c[1] * 0.45, 0.002], s: [0.011, 0.01, 0.011], tone: 1, color: orange, rot: [0, 0, Math.PI / 2] },
    seg(end(-L / 2), end(L / 2), r, 1),
    // speaker mesh round the middle, a little proud and darker
    seg(end(-L * 0.32), end(L * 0.18), r + 0.0015, 0.82),
    // the front rim and the lens set into it
    seg(end(L / 2 - 0.012), end(L / 2 + 0.001), r + 0.002, 1.08),
    { ...seg(end(L / 2), end(L / 2 + 0.0015), r * 0.72, 1), dark: true, lens: true },
  ];
}

/** A pillow lying flat: `w` wide, `t` thick, `l` long, plump in the middle and pinched to a seam at its edge. */
function pillow(x: number, y: number, z: number, w: number, t: number, l: number): Part {
  return { kind: 'lathe', c: [x, y, z], s: [w / 2, t, l / 2], tone: 1, sq: 5, soft: true, profile: PILLOW, plush: true, cloth: 'weave', model: 'pillow' };
}
/** The piped seam round a pillow's edge, matching `pillow` (same place, size and turn). */
function piping(p: Part): Part {
  return { ...p, tone: p.tone * 0.86, plush: true, model: undefined, seam: true, profile: [[0.975, 0.44], [1.012, 0.47], [1.02, 0.5], [1.012, 0.53], [0.975, 0.56]] };
}

const GRILLE = '#141518';

/** A rear (surround) speaker held off the wall by a small flat bracket: a rounded cabinet, a cloth grille over its front. */
function surroundParts(w: number, h: number, d: number, swivel = 0): Part[] {
  const sd = Math.max(0.04, d - 0.03), zc = d / 2 - sd / 2, back = -d / 2;
  const parts: Part[] = [
    { kind: 'box', c: [0, h * 0.55, back + 0.004], s: [0.05, 0.08, 0.008], tone: 0.8, round: 0.003 },
    { kind: 'box', c: [0, h * 0.55, (back + zc - sd / 2) / 2 + 0.004], s: [0.022, 0.022, zc - sd / 2 - back], tone: 0.8, round: 0.003 },
    { kind: 'box', c: [0, h / 2, zc], s: [w, h, sd], tone: 1, round: Math.min(0.012, w / 5) },
    { kind: 'box', c: [0, h / 2, d / 2 - 0.002], s: [w - 0.012, h - 0.012, 0.006], tone: 1, round: 0.004, color: GRILLE },
    { kind: 'box', c: [0, 0.018, d / 2 + 0.0015], s: [0.026, 0.005, 0.001], tone: 1, color: '#a7a9ad' },
  ];
  // turned on the bracket's hinge, where the arm meets the cabinet's back: the cabinet and its front go round
  const sw = (Math.max(-SPEAKER_SWIVEL, Math.min(SPEAKER_SWIVEL, swivel)) * Math.PI) / 180;
  return sw ? parts.map((p, i) => (i < 2 ? p : turnAbout(p, [0, h * 0.55, zc - sd / 2], 0, sw))) : parts;
}

/** A centre-channel speaker: long and low, rounded, a cloth grille across its front, on two rubber feet. */
function centerSpeakerParts(w: number, h: number, d: number): Part[] {
  const foot = 0.008;
  return [
    { kind: 'box', c: [-w * 0.32, foot / 2, 0], s: [0.05, foot, d * 0.6], tone: 0.5 },
    { kind: 'box', c: [w * 0.32, foot / 2, 0], s: [0.05, foot, d * 0.6], tone: 0.5 },
    { kind: 'box', c: [0, foot + (h - foot) / 2, -0.003], s: [w, h - foot, d - 0.006], tone: 1, round: Math.min(0.025, (h - foot) / 3) },
    { kind: 'box', c: [0, foot + (h - foot) / 2, d / 2 - 0.004], s: [w - 0.02, h - foot - 0.014, 0.008], tone: 1, round: 0.006, color: GRILLE },
    { kind: 'box', c: [0, foot + 0.014, d / 2 + 0.0005], s: [0.03, 0.005, 0.001], tone: 1, color: '#a7a9ad' },
  ];
}

/**
 * A down-firing subwoofer: a rounded cube on four feet, its driver in its underside facing the floor (seen in the gap
 * under it), a small status light on its front.
 */
function subwooferParts(w: number, h: number, d: number): Part[] {
  const feet = 0.05, r = Math.min(w, d) * 0.36;
  const parts: Part[] = [
    { kind: 'box', c: [0, feet + (h - feet) / 2, 0], s: [w, h - feet, d], tone: 1, round: 0.018 },
    // the driver: its cone and rubber surround in the cabinet's floor
    { kind: 'cyl', c: [0, feet - 0.004, 0], s: [r, 0.01, r], tone: 1, color: '#111214' },
    { kind: 'torus', c: [0, feet - 0.008, 0], s: [r * 0.88, 0.008, Math.PI * 2], tone: 1, color: '#1a1b1e', rot: [Math.PI / 2, 0, 0] },
    { kind: 'cyl', c: [0, feet - 0.012, 0], s: [r * 0.3, 0.012, r * 0.3], tone: 1, color: '#2b2d31' },
    { kind: 'box', c: [0, feet + 0.03, d / 2 + 0.001], s: [0.04, 0.006, 0.002], tone: 1, color: '#a7a9ad' },
    { kind: 'cyl', c: [w / 2 - 0.03, h - 0.03, d / 2 + 0.001], s: [0.003, 0.002, 0.003], tone: 1, rx: Math.PI / 2, lit: '#46d36a' },
  ];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push({ kind: 'cyl', c: [x * (w / 2 - 0.045), feet / 2, z * (d / 2 - 0.045)], s: [0.022, feet, 0.022], tone: 0.5 });
  return parts;
}

/**
 * A glass cooktop set on a counter: a thin black glass slab, four burner rings printed on it (they glow red when
 * on: `heat` parts), and touch controls along the front.
 */
function cooktopParts(w: number, h: number, d: number): Part[] {
  const t = Math.max(0.004, h), parts: Part[] = [{ kind: 'box', c: [0, t / 2, 0], s: [w, t, d], tone: 1, round: 0.002, dark: true }];
  const m = Math.min(w, d), zb = -d * 0.2, zf = d * 0.16;
  const burners: [number, number, number][] = [[-w * 0.25, zf, m * 0.17], [-w * 0.25, zb, m * 0.12], [w * 0.25, zf, m * 0.14], [w * 0.25, zb, m * 0.155]];
  for (const [x, z, R] of burners) {
    parts.push({ kind: 'torus', c: [x, t + 0.0004, z], s: [R, 0.0012, Math.PI * 2], tone: 1, color: '#8d9095', rot: [Math.PI / 2, 0, 0] });
    parts.push({ kind: 'cyl', c: [x, t + 0.0003, z], s: [R * 0.92, 0.0006, R * 0.92], tone: 1, heat: true });
  }
  for (let k = 0; k < 4; k++) parts.push({ kind: 'box', c: [-w * 0.12 + (w * 0.24 * k) / 3, t + 0.0003, d / 2 - 0.035], s: [0.018, 0.0006, 0.004], tone: 1, color: '#c9cbce' });
  parts.push({ kind: 'torus', c: [w * 0.32, t + 0.0004, d / 2 - 0.035], s: [0.008, 0.0012, Math.PI * 1.6], tone: 1, color: '#c9cbce', rot: [Math.PI / 2, 0, Math.PI * 0.7] });
  return parts;
}

/** How far a wall speaker tips on its bracket's hinge, degrees. */
export const SPEAKER_TILT = 30;
/** How far a wall speaker turns either way on its bracket's swivel, degrees. */
export const SPEAKER_SWIVEL = 45;
/**
 * A bookshelf speaker on a wall bracket: a plate on the wall, an arm out from it and a hinged plate under the speaker,
 * which tips forward (+, facing down into the room) or back on the hinge by `pitch` degrees.
 */
function speakerParts(w: number, h: number, d: number, pitch: number, swivel = 0): Part[] {
  const DARK = '#202226', bracket = 0.07, sh = h - bracket, sd = Math.min(d - 0.1, w * 1.35), zc = d / 2 - sd / 2, hy = bracket - 0.012;
  const t = (Math.max(-SPEAKER_TILT, Math.min(SPEAKER_TILT, pitch)) * Math.PI) / 180, ct = Math.cos(t), st = Math.sin(t);
  // a point on the speaker (its frame: x across, y up from the hinge, z forward from its middle), tipped about the hinge
  const on = (x: number, y: number, z: number): [number, number, number] => [x, hy + y * ct - z * st, zc + y * st + z * ct];
  const part = (p: Part, y: number, z: number): Part => ({ ...p, c: on(p.c[0], y, z), rot: [(p.rot?.[0] ?? p.rx ?? 0) + t, p.rot?.[1] ?? 0, p.rot?.[2] ?? 0], rx: undefined });
  const parts: Part[] = [
    // the wall plate, the arm out to under the speaker, and the hinge knuckle with its knob below
    { kind: 'plate', c: [0, hy - 0.01, -d / 2 + 0.005], s: [0.06, 0.1, 0.01], tone: 1, corner: 0.008, color: DARK },
    { kind: 'box', c: [0, hy - 0.03, (-d / 2 + 0.01 + zc) / 2], s: [0.035, 0.025, zc + d / 2 - 0.01], tone: 1, round: 0.004, color: DARK },
    { kind: 'cyl', c: [0, hy - 0.02, zc], s: [0.016, 0.03, 0.016], tone: 1, color: DARK },
    { kind: 'cyl', c: [0, hy - 0.05, zc], s: [0.006, 0.03, 0.006], tone: 1, color: DARK },
    { kind: 'box', c: [0, hy - 0.07, zc], s: [0.03, 0.01, 0.012], tone: 1, color: DARK },
    { kind: 'cyl', c: [0, hy, zc], s: [0.008, 0.05, 0.008], tone: 1, rot: [0, 0, Math.PI / 2], color: DARK },
  ];
  // the plate under the speaker, and the speaker on it, tipped together
  parts.push(part({ kind: 'box', c: [0, 0, 0], s: [Math.min(w, 0.09), 0.008, Math.min(sd, 0.12)], tone: 1, color: DARK }, 0.006, 0));
  parts.push(part({ kind: 'box', c: [0, 0, 0], s: [w, sh, sd], tone: 1, round: 0.004 }, 0.01 + sh / 2, 0));
  const fz = sd / 2 + 0.001;
  // the black front: a horn tweeter above, the copper woofer below, gold screws round each
  parts.push(part({ kind: 'box', c: [0, 0, 0], s: [w - 0.012, sh - 0.012, 0.002], tone: 1, color: '#151618' }, 0.01 + sh / 2, fz));
  const ty = 0.01 + sh * 0.76, tw = Math.min(w * 0.55, sh * 0.3);
  parts.push(part({ kind: 'box', c: [0, 0, 0], s: [tw, tw, 0.012], tone: 1, color: '#2a2c30' }, ty, fz));
  parts.push(part({ kind: 'box', c: [0, 0, 0], s: [tw * 0.35, tw * 0.35, 0.004], tone: 1, color: '#000000' }, ty, fz - 0.006));
  const wy = 0.01 + sh * 0.32, wr = Math.min(w * 0.4, sh * 0.22);
  parts.push(part({ kind: 'cyl', c: [0, 0, 0], s: [wr, 0.008, wr], tone: 1, rx: Math.PI / 2, color: '#121315' }, wy, fz + 0.002));
  parts.push(part({ kind: 'cyl', c: [0, 0, 0], s: [wr * 0.8, 0.004, wr * 0.8], tone: 1, rx: Math.PI / 2, color: '#b8693a' }, wy, fz + 0.005));
  parts.push(part({ kind: 'ball', c: [0, 0, 0], s: [wr * 0.25, wr * 0.25, wr * 0.12], tone: 1, color: '#c77b45' }, wy, fz + 0.007));
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) parts.push(part({ kind: 'cyl', c: [x * (tw / 2 - 0.006), 0, 0], s: [0.0025, 0.003, 0.0025], tone: 1, rx: Math.PI / 2, color: '#c9a14a' }, ty + y * (tw / 2 - 0.006), fz + 0.006));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    parts.push(part({ kind: 'cyl', c: [Math.cos(a) * wr * 1.12, 0, 0], s: [0.0025, 0.003, 0.0025], tone: 1, rx: Math.PI / 2, color: '#c9a14a' }, wy + Math.sin(a) * wr * 1.12, fz + 0.003));
  }
  // turned on the swivel under the hinge: the hinge, the plate and the speaker go round together
  const sw = (Math.max(-SPEAKER_SWIVEL, Math.min(SPEAKER_SWIVEL, swivel)) * Math.PI) / 180;
  if (!sw) return parts;
  return parts.map((p, i) => (i < 5 ? p : turnAbout(p, [0, 0, zc], 0, sw)));
}

/** Euler angles (three's XYZ order) as a rotation matrix, row by row, and back. */
function eulerM([x, y, z]: [number, number, number]): number[] {
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  return [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c];
}
function mEuler(m: number[]): [number, number, number] {
  const y = Math.asin(Math.max(-1, Math.min(1, m[2])));
  return Math.abs(m[2]) < 0.9999999 ? [Math.atan2(-m[5], m[8]), y, Math.atan2(-m[1], m[0])] : [Math.atan2(m[7], m[4]), y, 0];
}
const mul3 = (a: number[], b: number[]) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));

/** A part turned about a point: tipped about x by `ax`, then turned about the up axis by `ay` (radians). */
export function turnAbout(p: Part, at: [number, number, number], ax: number, ay: number): Part {
  const R = mul3(eulerM([0, ay, 0]), eulerM([ax, 0, 0]));
  const v = [p.c[0] - at[0], p.c[1] - at[1], p.c[2] - at[2]];
  const c: [number, number, number] = [0, 1, 2].map((r) => at[r] + R[r * 3] * v[0] + R[r * 3 + 1] * v[1] + R[r * 3 + 2] * v[2]) as [number, number, number];
  const own = p.rot ?? [p.rx ?? 0, 0, 0];
  return { ...p, c, rot: mEuler(mul3(R, eulerM(own))), rx: undefined };
}

/** Keycaps (key units wide) in each row of a 65% keyboard, back row first; `y`: yellow, 0 wide: a gap. */
const KEY_ROWS: [number, boolean?][][] = [
  [[1, true], ...Array.from({ length: 12 }, (): [number] => [1]), [2], [1]],
  [[1.5], ...Array.from({ length: 12 }, (): [number] => [1]), [1.5], [1]],
  [[1.75], ...Array.from({ length: 11 }, (): [number] => [1]), [2.25, true], [1]],
  [[2.25], ...Array.from({ length: 10 }, (): [number] => [1]), [1.75], [1], [1]],
  [[1.25], [1.25], [1.25], [6.25], [1.5], [1.5], [1], [1], [1]],
];

/**
 * A 65% mechanical keyboard in a clear acrylic case: the keys on a dark plate, a knob and a little screen in a
 * column at the right, and light strips in the case's ends and front edge that glow when it's on.
 */
function keyboardParts(w: number, h: number, d: number): Part[] {
  const m = 0.012, col = Math.min(0.05, w * 0.13), u = (w - 2 * m - col - 0.006) / 16, pitch = (d - 0.03) / 5, wall = 0.005, cy = Math.max(0.02, h - 0.014);
  const x0 = -w / 2 + m, z0 = -d / 2 + 0.015, acrylic: Part = { kind: 'box', c: [0, 0, 0], s: [0, 0, 0], tone: 1, glass: 'frosted', color: '#e8eef3' };
  const parts: Part[] = [
    // the clear case: a floor and four walls round the well the keys sit in
    { ...acrylic, c: [0, 0.004, 0], s: [w, 0.008, d] },
    { ...acrylic, c: [0, cy / 2, -d / 2 + wall / 2], s: [w, cy, wall] }, { ...acrylic, c: [0, cy / 2, d / 2 - wall / 2], s: [w, cy, wall] },
    { ...acrylic, c: [-w / 2 + wall / 2, cy / 2, 0], s: [wall, cy, d - 2 * wall] }, { ...acrylic, c: [w / 2 - wall / 2, cy / 2, 0], s: [wall, cy, d - 2 * wall] },
    // the dark plate and board inside
    { kind: 'box', c: [-col / 2, cy - 0.006, 0], s: [w - col - 2 * wall, 0.004, d - 2 * wall], tone: 1, color: '#141518' },
    // light strips: down the right end, and along the front and back edges low in the case
    { kind: 'box', c: [w / 2 - wall - 0.002, cy / 2, 0], s: [0.003, cy * 0.7, d - 0.02], tone: 1, led: true },
    { kind: 'box', c: [0, 0.009, d / 2 - wall - 0.002], s: [w - 0.02, 0.003, 0.003], tone: 1, led: true },
    { kind: 'box', c: [0, 0.009, -d / 2 + wall + 0.002], s: [w - 0.02, 0.003, 0.003], tone: 1, led: true },
  ];
  KEY_ROWS.forEach((row, r) => {
    let x = x0;
    const z = z0 + pitch * (r + 0.5), top = cy + 0.012 - Math.abs(r - 2.5) * 0.0008;
    for (const [n, yellow] of row) {
      const kw = n * u;
      parts.push({ kind: 'box', c: [x + kw / 2, top - 0.006, z], s: [kw - 0.0024, 0.012, pitch - 0.0024], tone: 1, round: 0.0015, ...(yellow ? { color: '#f0b429' } : {}) });
      x += kw;
    }
  });
  // the column at the right: a knurled knob, a round button, and a little screen facing up
  const xc = w / 2 - m - col / 2;
  parts.push(
    { kind: 'box', c: [xc, cy - 0.004, 0], s: [col, 0.006, d - 2 * wall], tone: 1, color: '#141518' },
    bar([xc, cy - 0.002, -d / 2 + 0.03], [xc, cy + 0.02, -d / 2 + 0.03], Math.min(0.017, col * 0.36), '#1a1b1e'),
    bar([xc, cy - 0.002, -d / 2 + 0.058], [xc, cy + 0.006, -d / 2 + 0.058], 0.006, '#222327'),
    { kind: 'plate', c: [xc, cy + 0.0015, 0.022], s: [col - 0.012, Math.min(0.06, d * 0.45), 0.002], tone: 1, screen: true, rot: [-Math.PI / 2, 0, 0] },
  );
  return parts;
}

/**
 * A 3D printer with a filament box on top: a dark cabinet with a glass door onto the bed, the gantry and the print
 * head, a light inside, a small touch screen on an arm at the front, a window in its side, and above it the box of
 * four spools under a clear dome, each feeding into its own port along the front.
 */
function printer3dParts(w: number, h: number, d: number): Part[] {
  const hb = Math.min(h - 0.12, h * 0.71), ah = Math.min(0.12, (h - hb) * 0.62), t = 0.02, fr = 0.022;
  const inside = '#151619', zf = d / 2 - 0.012;
  const parts: Part[] = [
    // feet, base, sides, back and top
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]): Part => ({ kind: 'box', c: [sx * (w / 2 - 0.04), 0.004, sz * (d / 2 - 0.04)], s: [0.04, 0.008, 0.04], tone: 0.5 })),
    { kind: 'box', c: [0, 0.008 + 0.03, 0], s: [w, 0.06, d], tone: 1, round: 0.008 },
    { kind: 'box', c: [-w / 2 + t / 2, hb / 2 + 0.03, 0], s: [t, hb - 0.044, d], tone: 1, round: 0.006 },
    { kind: 'box', c: [w / 2 - t / 2, hb / 2 + 0.03, 0], s: [t, hb - 0.044, d], tone: 1, round: 0.006 },
    { kind: 'box', c: [0, hb / 2 + 0.03, -d / 2 + t / 2], s: [w, hb - 0.044, t], tone: 0.9 },
    { kind: 'box', c: [0, hb - 0.02, 0], s: [w, 0.04, d], tone: 1, round: 0.008 },
    // the chamber's dark inside, the bed and its plate, the gantry rods and the print head
    { kind: 'box', c: [0, hb / 2 + 0.03, -d / 2 + t + 0.002], s: [w - 2 * t, hb - 0.1, 0.004], tone: 1, color: inside },
    { kind: 'box', c: [0, hb * 0.36, -0.01], s: [w - 2 * t - 0.03, 0.012, d - 0.09], tone: 1, color: '#26272a' },
    { kind: 'box', c: [0, hb * 0.36 + 0.0075, -0.01], s: [w - 2 * t - 0.05, 0.003, d - 0.11], tone: 1, color: '#3d3a33' },
    bar([-w / 2 + t, hb - 0.1, -0.05], [w / 2 - t, hb - 0.1, -0.05], 0.005, '#9a9ea4'),
    bar([-w / 2 + t, hb - 0.1, -0.01], [w / 2 - t, hb - 0.1, -0.01], 0.005, '#9a9ea4'),
    { kind: 'box', c: [0.03, hb - 0.11, -0.025], s: [0.07, 0.085, 0.07], tone: 1, color: '#2a2b2e', round: 0.008 },
    bar([0.03, hb - 0.1, 0.011], [0.03, hb - 0.1, 0.013], 0.022, '#1b1c1f'),
    { kind: 'box', c: [0, hb - 0.05, zf - 0.03], s: [w - 2 * t - 0.02, 0.006, 0.01], tone: 1, led: true },
    // the door: a frame round tinted glass, and its small catch
    { kind: 'box', c: [0, 0.06 + fr / 2, zf], s: [w, fr, 0.012], tone: 0.85 },
    { kind: 'box', c: [0, hb - 0.04 - fr / 2, zf], s: [w, fr, 0.012], tone: 0.85 },
    { kind: 'box', c: [-w / 2 + fr / 2, hb / 2 + 0.01, zf], s: [fr, hb - 0.1, 0.012], tone: 0.85 },
    { kind: 'box', c: [w / 2 - fr / 2, hb / 2 + 0.01, zf], s: [fr, hb - 0.1, 0.012], tone: 0.85 },
    { kind: 'box', c: [0, hb / 2 + 0.01, zf], s: [w - 2 * fr, hb - 0.1 - 2 * fr, 0.004], tone: 1, glass: 'clear', color: '#2a3036' },
    { kind: 'box', c: [w / 2 - fr - 0.01, hb * 0.55, zf + 0.008], s: [0.02, 0.012, 0.006], tone: 1, color: '#d8dadc', round: 0.003 },
    // the window in its right side
    { kind: 'box', c: [w / 2 + 0.0008, hb * 0.72, 0], s: [0.002, hb * 0.24, d * 0.62], tone: 1, dark: true },
    // the touch screen on its arm, front left, leaning back
    { kind: 'box', c: [-w / 2 + 0.06, hb + 0.012, zf - 0.02], s: [0.02, 0.024, 0.02], tone: 0.6 },
    { kind: 'box', c: [-w / 2 + 0.06, hb + 0.05, zf + 0.004], s: [0.13, 0.078, 0.012], tone: 0.4, round: 0.006, rot: [-0.35, 0, 0] },
    { kind: 'plate', c: [-w / 2 + 0.06, hb + 0.052, zf + 0.0105], s: [0.12, 0.068, 0.002], tone: 1, screen: true, rot: [-0.35, 0, 0] },
  ];
  // the filament box: its body, four ports along the front, the spools and the clear dome over them
  const ad = Math.min(d - 0.06, 0.3), az = -0.02, aw = w - 0.02, top = hb + ah, r = Math.min(0.1, ah * 0.85), cy = top - r * 0.38;
  parts.push({ kind: 'box', c: [0, hb + ah / 2, az], s: [aw, ah, ad], tone: 0.82, round: 0.01 });
  const colors = ['#232427', '#2f56b0', '#3f9d4a', '#c0392b'], bay = (aw - 0.04) / 4;
  colors.forEach((c, i) => {
    const x = -aw / 2 + 0.02 + bay * (i + 0.5);
    parts.push(
      { kind: 'box', c: [x, hb + ah * 0.45, az + ad / 2 + 0.012], s: [bay * 0.62, ah * 0.6, 0.03], tone: 0.55, round: 0.012 },
      { kind: 'box', c: [x, hb + ah * 0.4, az + ad / 2 + 0.028], s: [bay * 0.22, ah * 0.22, 0.003], tone: 1, color: '#e2671c' },
      bar([x - bay * 0.4, cy, az], [x + bay * 0.4, cy, az], r * 0.96, c),
      bar([x - bay * 0.42, cy, az], [x - bay * 0.38, cy, az], r, '#2b2c30'),
      bar([x + bay * 0.38, cy, az], [x + bay * 0.42, cy, az], r, '#2b2c30'),
    );
  });
  parts.push({ ...bar([-aw / 2 + 0.01, cy, az], [aw / 2 - 0.01, cy, az], r + 0.012, '#d6e4ea'), glass: 'clear' });
  return parts;
}

/** A straight round bar from `a` to `b`. */
function bar(a: [number, number, number], b: [number, number, number], r: number, color: string): Part {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  return { kind: 'lathe', profile: [[0, 0], [1, 0], [1, 1], [0, 1]], c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [r, L, r], tone: 1, color, rot: [Math.atan2(dz, dy), 0, -Math.asin(dx / L)] };
}

/**
 * A classical guitar body's outline (m, bottom at `y0`), from its half-width along its length: the round lower bout
 * (37 cm across), drawing in to the waist (24 cm), out again to the upper bout (28 cm) and its rounded shoulders.
 */
function guitarOutline(sc: number, y0: number): [number, number][] {
  // [up the body, half-width], m
  const k: [number, number][] = [[0, 0], [0.003, 0.055], [0.013, 0.1], [0.04, 0.146], [0.09, 0.177], [0.15, 0.185], [0.205, 0.178], [0.25, 0.158], [0.285, 0.133],
    [0.315, 0.119], [0.34, 0.121], [0.375, 0.132], [0.41, 0.14], [0.44, 0.137], [0.464, 0.122], [0.479, 0.095], [0.487, 0.055], [0.49, 0]];
  const right: [number, number][] = [];
  for (let i = 0; i < k.length - 1; i++) {
    const p0 = k[Math.max(0, i - 1)], p1 = k[i], p2 = k[i + 1], p3 = k[Math.min(k.length - 1, i + 2)];
    for (let n = 0; n < 6; n++) {
      // Catmull-Rom between the points, so the curve runs smoothly through each
      const t = n / 6, t2 = t * t, t3 = t2 * t;
      const c = (a: number, b: number, e: number, f: number) => 0.5 * (2 * b + (e - a) * t + (2 * a - 5 * b + 4 * e - f) * t2 + (3 * b - a - 3 * e + f) * t3);
      right.push([Math.max(0, c(p0[1], p1[1], p2[1], p3[1])) * sc, y0 + c(p0[0], p1[0], p2[0], p3[0]) * sc]);
    }
  }
  right.push([0, y0 + 0.49 * sc]);
  return [...right, ...right.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
}

const ROSEWOOD = '#4a2a1c', EBONY = '#1d1512', NYLON = '#ece6d6', WOUND = '#c8c3b8', IVORY = '#efe4c8', BRASS = '#c9a14a', STAND = '#1f2023';
/**
 * A classical guitar: a cedar top (the piece's colour) on a rosewood body, its outline a bigger lower bout and a smaller
 * upper one melting into the waist, a rosette round the sound hole, the bridge with its saddle, an ebony fingerboard
 * with its frets over a 12-fret neck, six strings, and a slotted headstock tipped back with three ivory tuner
 * buttons a side. On a floor stand (a tripod with a padded cradle under it and a yoke behind its neck), or hung by
 * the neck from a hanger arm out of the wall.
 */
function guitarParts(wall: boolean, w: number, h: number, d: number): Part[] {
  const L = 1.0, sc = Math.min(w / 0.37, h / (wall ? 1.02 : 1.07)), D = 0.1 * sc;
  const y0 = wall ? (h - L * sc) : 0.07 * sc, zb = wall ? -d / 2 + 0.015 : -0.035 * sc, zt = zb + D;
  const Y = (v: number) => y0 + v * sc;
  const parts: Part[] = [];
  // the body: two bouts melted into one, the cedar top on its front; the sides and back rosewood
  const body: BlobSpec = {
    prims: [{ t: 'outline', pts: guitarOutline(sc, y0), z: zb + D / 2, hz: D / 2, re: 0.004 }],
    paints: [{ t: 'ell', c: [0, Y(0.25), zt - 0.003 - 1], r: [3, 3, 1], color: ROSEWOOD, edge: 0.0015 }],
    k: 0, cell: 0.0045,
  };
  parts.push({ kind: 'ball', c: [0, Y(0.25), zb + D / 2], s: [0.19 * sc, 0.25 * sc, D / 2], tone: 1, blob: body });
  // the sound hole, and the inlaid rosette round it
  const hy = Y(0.36), hr = 0.043 * sc;
  parts.push({ kind: 'plate', c: [0, hy, zt + 0.0004], s: [2 * hr, 2 * hr, 0.0008], tone: 1, corner: hr, color: '#0d0907' });
  parts.push({ kind: 'torus', c: [0, hy, zt + 0.0003], s: [hr + 0.008 * sc, 0.0035 * sc, Math.PI * 2], tone: 1, color: '#5a3a22' });
  parts.push({ kind: 'torus', c: [0, hy, zt + 0.0004], s: [hr + 0.008 * sc, 0.0012 * sc, Math.PI * 2], tone: 1, color: '#d9c08a' });
  // the bridge, its tie block, and the bone saddle
  parts.push({ kind: 'box', c: [0, Y(0.152), zt + 0.004], s: [0.18 * sc, 0.026 * sc, 0.008], tone: 1, round: 0.002, color: ROSEWOOD });
  parts.push({ kind: 'box', c: [0, Y(0.145), zt + 0.0095], s: [0.08 * sc, 0.012 * sc, 0.004], tone: 1, round: 0.001, color: ROSEWOOD });
  parts.push({ kind: 'box', c: [0, Y(0.165), zt + 0.011], s: [0.078 * sc, 0.003, 0.006], tone: 1, color: IVORY });
  // the neck behind the fingerboard, its heel on the body
  const nut = Y(0.815), joint = Y(0.49), nz = zt - 0.011;
  parts.push({ kind: 'box', c: [0, (joint + nut) / 2, nz], s: [0.054 * sc, nut - joint, 0.022], tone: 0.92, round: 0.008, color: '#8a5a32' });
  parts.push({ kind: 'box', c: [0, joint + 0.02, zt - 0.03], s: [0.05 * sc, 0.06, 0.06], tone: 0.92, round: 0.012, color: '#8a5a32' });
  // the fingerboard, from the nut over the top to the sound hole, and its frets
  const fb = Y(0.403), fz = zt + 0.003;
  parts.push({ kind: 'box', c: [0, (fb + nut) / 2, fz], s: [0.058 * sc, nut - fb, 0.006], tone: 1, color: EBONY });
  for (let n = 1; n <= 19; n++) {
    const y = nut - 0.65 * sc * (1 - 2 ** (-n / 12));
    parts.push({ kind: 'box', c: [0, y, fz + 0.0035], s: [0.058 * sc, 0.0022, 0.0015], tone: 1, metal: true, color: '#d8d5cc' });
  }
  parts.push({ kind: 'box', c: [0, nut + 0.004, fz + 0.004], s: [0.054 * sc, 0.008, 0.007], tone: 1, color: IVORY });
  // the strings, nut to saddle, trebles clear nylon, basses wound
  const sz0 = zt + 0.014, sz1 = fz + 0.008;
  for (let k = 0; k < 6; k++) {
    const t = (k - 2.5) / 2.5, a: [number, number, number] = [t * 0.029 * sc, Y(0.165), sz0], b: [number, number, number] = [t * 0.022 * sc, nut + 0.004, sz1];
    parts.push(bar(a, b, 0.0004 + (k < 3 ? 0.0003 : 0), k < 3 ? WOUND : NYLON));
  }
  // the headstock, tipped back, its two slots, the tuner plates and buttons
  const tip = (12 * Math.PI) / 180, along = (s: number, z = 0): [number, number, number] => [0, nut + s * Math.cos(tip) - z * Math.sin(tip), nz + 0.004 - s * Math.sin(tip) - z * Math.cos(tip)];
  const hl = 0.19 * sc, hw = 0.074 * sc;
  parts.push({ kind: 'box', c: along(hl / 2), s: [hw, hl, 0.02], tone: 0.95, round: 0.003, color: ROSEWOOD, rot: [-tip, 0, 0] });
  for (const sx of [-1, 1]) {
    const c = along(0.088 * sc);
    parts.push({ kind: 'box', c: [sx * 0.016 * sc, c[1], c[2] + 0.0003], s: [0.015 * sc, 0.12 * sc, 0.0205], tone: 1, color: '#120c08', rot: [-tip, 0, 0] });
    const p = along(0.088 * sc);
    parts.push({ kind: 'box', c: [sx * (hw / 2 + 0.0012), p[1], p[2]], s: [0.0025, 0.13 * sc, 0.014], tone: 1, metal: true, color: BRASS, rot: [-tip, 0, 0] });
    for (const s of [0.045, 0.088, 0.131]) {
      const q = along(s * sc);
      parts.push({ kind: 'box', c: [sx * (hw / 2 + 0.009), q[1], q[2]], s: [0.014, 0.004, 0.004], tone: 1, metal: true, color: BRASS, rot: [-tip, 0, 0] });
      parts.push({ kind: 'ball', c: [sx * (hw / 2 + 0.022), q[1], q[2]], s: [0.0075, 0.012, 0.0055], tone: 1, color: IVORY, rot: [-tip, 0, 0] });
    }
  }
  if (wall) {
    // the hanger: a plate on the wall, an arm out to under the headstock, and a padded yoke the neck hangs in
    const yy = nut - 0.012, back = -d / 2;
    parts.push({ kind: 'plate', c: [0, yy - 0.01, back + 0.006], s: [0.05, 0.09, 0.012], tone: 1, corner: 0.01, color: STAND });
    parts.push(bar([0, yy - 0.025, back + 0.01], [0, yy - 0.012, nz], 0.008, STAND));
    parts.push({ kind: 'box', c: [0, yy - 0.012, nz], s: [0.075 * sc, 0.012, 0.016], tone: 1, round: 0.005, color: STAND });
    for (const sx of [-1, 1]) parts.push({ kind: 'box', c: [sx * 0.034 * sc, yy, nz], s: [0.012, 0.03, 0.02], tone: 1, round: 0.005, color: '#3a3b3f' });
    return parts;
  }
  // the stand: three legs out from a hub behind the body, a post up to a yoke behind the neck, a padded cradle under it
  const hub: [number, number, number] = [0, 0.3 * sc, zb - 0.045];
  parts.push(bar(hub, [0, 0.012, -d / 2 + 0.02], 0.009, STAND));
  for (const sx of [-1, 1]) {
    parts.push(bar(hub, [sx * (w / 2 - 0.02), 0.012, d / 2 - 0.04], 0.009, STAND));
    parts.push({ kind: 'ball', c: [sx * (w / 2 - 0.02), 0.012, d / 2 - 0.04], s: [0.014, 0.012, 0.014], tone: 1, color: '#2c2d31' });
  }
  parts.push({ kind: 'ball', c: [0, 0.012, -d / 2 + 0.02], s: [0.014, 0.012, 0.014], tone: 1, color: '#2c2d31' });
  const ytop = Y(0.7), arm = zb - 0.045;
  parts.push(bar(hub, [0, ytop, arm], 0.009, STAND));
  parts.push(bar([0, ytop, arm], [0, ytop, nz - 0.015], 0.008, STAND));
  for (const sx of [-1, 1]) parts.push({ kind: 'box', c: [sx * 0.035 * sc, ytop + 0.012, nz - 0.005], s: [0.012, 0.035, 0.03], tone: 1, round: 0.005, color: '#3a3b3f' });
  // the cradle: a bar across from the front legs, its two padded hooks the body sits in
  const cy = y0 - 0.012;
  parts.push(bar([-0.13 * sc, cy, zb + D / 2], [0.13 * sc, cy, zb + D / 2], 0.008, STAND));
  parts.push(bar([0, cy, zb + D / 2], [0, 0.2 * sc, zb - 0.045], 0.008, STAND));
  for (const sx of [-1, 1]) parts.push({ kind: 'box', c: [sx * 0.11 * sc, cy + 0.008, zb + D / 2 + 0.01], s: [0.04, 0.02, D + 0.03], tone: 1, round: 0.008, color: '#3a3b3f' });
  return parts;
}

/**
 * A heating unit set into the wall (an air handler's cabinet): a moulded frame round an access door, and below it,
 * unless left out, the return grille's rows of slats.
 */
function hvacParts(grille: boolean, w: number, h: number, d: number): Part[] {
  const f = 0.035, z = -d / 2, parts: Part[] = [
    // the frame, standing proud of the wall, and the recess behind the door and grille
    { kind: 'box', c: [0, h - f / 2, 0], s: [w, f, d], tone: 1.02 }, { kind: 'box', c: [0, f / 2, 0], s: [w, f, d], tone: 1.02 },
    { kind: 'box', c: [-w / 2 + f / 2, h / 2, 0], s: [f, h, d], tone: 1.02 }, { kind: 'box', c: [w / 2 - f / 2, h / 2, 0], s: [f, h, d], tone: 1.02 },
    { kind: 'box', c: [0, h / 2, z + 0.002], s: [w - 2 * f, h - 2 * f, 0.004], tone: 0.8 },
  ];
  const iw = w - 2 * f - 0.012, gh = grille ? (h - 2 * f) * 0.38 : 0, doorH = h - 2 * f - gh - (grille ? 0.012 : 0.006) - 0.006;
  // the door, with a shadow line round it
  parts.push({ kind: 'box', c: [0, h - f - 0.003 - doorH / 2, z + d * 0.45], s: [iw, doorH, 0.012], tone: 1.04 });
  if (grille) {
    // the grille's frame and its slats, each tipped down, dark behind
    const gy = f + 0.003 + gh / 2;
    parts.push({ kind: 'box', c: [0, gy, z + 0.006], s: [iw, gh, 0.004], tone: 0.15, color: '#2a2b2d' });
    const n = Math.max(4, Math.floor(gh / 0.022));
    for (let k = 0; k < n; k++) {
      const y = f + 0.006 + ((gh - 0.006) * (k + 0.5)) / n;
      parts.push({ kind: 'box', c: [0, y, z + d * 0.45], s: [iw - 0.004, 0.003, 0.016], tone: 1.03, rot: [0.65, 0, 0] });
    }
    parts.push({ kind: 'box', c: [-iw / 2 + 0.004, gy, z + d * 0.45], s: [0.008, gh, 0.014], tone: 1.03 }, { kind: 'box', c: [iw / 2 - 0.004, gy, z + d * 0.45], s: [0.008, gh, 0.014], tone: 1.03 });
  }
  return parts;
}

/** A desk chair: five spokes on casters, the gas lift, a padded seat and back on a spine, and arms. */
function deskChairParts(w: number, h: number, d: number): Part[] {
  const DARK = '#1e2023', R = Math.min(w, d) / 2 - 0.03, hub = 0.1, seatY = Math.min(0.5, h * 0.44), parts: Part[] = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + Math.PI / 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
    parts.push({ ...seg([0, hub, 0], [x, 0.075, z], 0.018, 1), color: DARK });
    // the caster: a fork and a twin wheel
    parts.push({ kind: 'cyl', c: [x, 0.06, z], s: [0.008, 0.03, 0.008], tone: 1, color: DARK });
    parts.push({ kind: 'cyl', c: [x, 0.028, z], s: [0.028, 0.03, 0.028], tone: 1, rot: [Math.PI / 2, -a, 0], color: '#2a2c30' });
  }
  // the gas lift, the mechanism under the seat, the seat
  parts.push({ kind: 'cyl', c: [0, hub + 0.03, 0], s: [0.03, 0.08, 0.03], tone: 1, color: DARK });
  parts.push({ kind: 'cyl', c: [0, (hub + seatY) / 2 + 0.02, 0], s: [0.016, seatY - hub - 0.04, 0.016], tone: 1, metal: true });
  parts.push({ kind: 'box', c: [0, seatY - 0.03, 0], s: [0.2, 0.04, 0.22], tone: 1, round: 0.01, color: DARK });
  const sw = w * 0.72, sd = d * 0.72;
  parts.push({ kind: 'box', c: [0, seatY + 0.035, 0.02], s: [sw, 0.08, sd], tone: 1, round: 0.035, soft: true, cloth: 'weave' });
  // the spine from under the seat up the back, and the back itself, leaning back a little
  const by = seatY + 0.1, top = h, bz = -sd / 2 + 0.01, lean = 0.12;
  parts.push({ ...seg([0, seatY - 0.02, -0.08], [0, by + 0.08, bz - 0.06], 0.02, 1), color: DARK });
  const bh = top - by, bc = by + bh / 2;
  parts.push({ kind: 'box', c: [0, bc, bz - 0.04 - Math.sin(lean) * bh / 2], s: [w * 0.66, bh, 0.07], tone: 1, round: 0.03, soft: true, cloth: 'weave', rot: [-lean, 0, 0] });
  // arms: a post from under the seat and a pad on top
  for (const sx of [-1, 1]) {
    const x = sx * (sw / 2 + 0.035);
    parts.push({ kind: 'box', c: [sx * (sw / 2 - 0.01), seatY - 0.02, -0.02], s: [0.1, 0.02, 0.05], tone: 1, color: DARK });
    parts.push({ kind: 'box', c: [x, seatY + 0.11, -0.02], s: [0.025, 0.25, 0.04], tone: 1, round: 0.008, color: DARK });
    parts.push({ kind: 'box', c: [x, seatY + 0.245, 0], s: [0.06, 0.025, 0.24], tone: 1, round: 0.01, color: DARK });
  }
  return parts;
}

/**
 * A wide armless desk chair to sit cross-legged on: a broad seat and a low back that wraps round a little, both
 * channel-stitched (rows of padded channels), on a gas lift with its lever, over a black four-legged base on glides.
 */
function crossLegChairParts(w: number, h: number, d: number): Part[] {
  const DARK = '#1b1c1f', seatY = Math.min(0.48, h * 0.55), R = Math.min(w, d) / 2 - 0.02, hub = 0.08, parts: Part[] = [];
  // the base: four flat legs in an X, a glide under each foot
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
    parts.push({ ...seg([0, hub, 0], [x, 0.03, z], 0.02, 1), color: DARK });
    parts.push({ kind: 'box', c: [x, 0.012, z], s: [0.05, 0.024, 0.05], tone: 1, round: 0.006, color: DARK, rot: [0, -a, 0] });
  }
  // the lift: a black sleeve, the chrome column, the plate under the seat, and the lever out to its right
  parts.push({ kind: 'cyl', c: [0, hub + 0.02, 0], s: [0.04, 0.06, 0.04], tone: 1, color: DARK });
  const sleeve = Math.min(0.2, (seatY - hub) * 0.45);
  parts.push({ kind: 'cyl', c: [0, hub + sleeve / 2, 0], s: [0.028, sleeve, 0.028], tone: 1, color: DARK });
  parts.push({ kind: 'cyl', c: [0, (hub + sleeve + seatY - 0.06) / 2, 0], s: [0.018, seatY - 0.06 - hub - sleeve, 0.018], tone: 1, metal: true });
  parts.push({ kind: 'cyl', c: [0, seatY - 0.075, 0], s: [0.035, 0.04, 0.035], tone: 1, color: DARK });
  parts.push({ kind: 'box', c: [0, seatY - 0.045, -0.02], s: [0.2, 0.025, 0.24], tone: 1, round: 0.006, color: DARK });
  parts.push({ ...seg([0.08, seatY - 0.05, 0], [0.2, seatY - 0.07, 0.05], 0.006, 1), color: DARK });
  parts.push({ kind: 'box', c: [0.23, seatY - 0.07, 0.06], s: [0.06, 0.014, 0.025], tone: 1, round: 0.005, color: DARK, rot: [0, -0.4, 0] });
  // the seat: padded channels running front to back, side by side
  const sw = w * 0.98, sd = d * 0.84, st = 0.085, sz = (d / 2) - sd / 2, n = 11, cw = sw / n;
  parts.push({ kind: 'box', c: [0, seatY - 0.015, sz], s: [sw * 0.98, 0.035, sd * 0.98], tone: 0.9, round: 0.015, soft: true });
  for (let k = 0; k < n; k++) {
    const x = -sw / 2 + cw * (k + 0.5), edge = k === 0 || k === n - 1;
    parts.push({ kind: 'box', c: [x, seatY + st / 2 - 0.01, sz], s: [cw + 0.006, edge ? st * 0.9 : st, sd], tone: 1, round: Math.min(0.016, cw / 2 - 0.002), soft: true });
  }
  // the back: a low wide back leaning back a little, curving forward at its sides, in upright channels
  const bw = w * 0.94, by = seatY + 0.06, bh = h - by, lean = 0.1, nb = 10, bcw = bw / nb, bz0 = -d / 2 + 0.06;
  for (let k = 0; k < nb; k++) {
    const u = (k + 0.5) / nb * 2 - 1, x = u * bw / 2, curl = 0.07 * u * u, yaw = -Math.atan(2 * 0.07 * u / (bw / 2));
    parts.push({ kind: 'box', c: [x, by + bh / 2, bz0 + curl - Math.sin(lean) * bh / 2], s: [bcw + 0.008, bh, 0.065], tone: 1, round: Math.min(0.016, bcw / 2 - 0.002), soft: true, rot: [-lean, yaw, 0] });
  }
  // where the back meets the seat, tucked down behind it
  parts.push({ kind: 'box', c: [0, seatY + 0.03, bz0 + 0.02], s: [bw * 0.92, 0.08, 0.05], tone: 0.85, round: 0.02, soft: true });
  return parts;
}

type P2 = [number, number];
/** A convex outline moved in by `d` all round (a sign's border). */
function inset(poly: P2[], d: number): P2[] {
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const ccw = area > 0 ? poly : [...poly].reverse(), n = ccw.length;
  // each edge pushed inwards (to its left), and the corners where neighbouring edges meet
  const lines = ccw.map((a, i) => {
    const b = ccw[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    return { p: [a[0] + nx * d, a[1] + ny * d] as P2, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] as P2 };
  });
  return lines.map((l, i) => {
    const m = lines[(i + n - 1) % n], den = m.u[0] * l.u[1] - m.u[1] * l.u[0];
    if (Math.abs(den) < 1e-9) return l.p;
    const t = ((l.p[0] - m.p[0]) * l.u[1] - (l.p[1] - m.p[1]) * l.u[0]) / den;
    return [m.p[0] + m.u[0] * t, m.p[1] + m.u[1] * t];
  });
}

/** Whether a hole of radius r at (x, y) lies wholly inside an outline. */
function holeIn(poly: P2[], x: number, y: number, r: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    const dx = xj - xi, dy = yj - yi, t = Math.max(0, Math.min(1, ((x - xi) * dx + (y - yi) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - xi - dx * t, y - yi - dy * t) < r * 1.3) return false;
  }
  return inside;
}

const circle = (r: number, n = 64): P2[] => Array.from({ length: n }, (_, k) => [Math.cos((k / n) * Math.PI * 2) * r, Math.sin((k / n) * Math.PI * 2) * r]);
const turned = (pts: P2[], a: number): P2[] => pts.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
/** A straight arrow pointing along +x, `L` long: its shaft `sw` wide, its head `hw` wide and `hl` long. */
const arrow = (L: number, sw: number, hw: number, hl: number): P2[] =>
  [[-L / 2, -sw / 2], [L / 2 - hl, -sw / 2], [L / 2 - hl, -hw / 2], [L / 2, 0], [L / 2 - hl, hw / 2], [L / 2 - hl, sw / 2], [-L / 2, sw / 2]];

/**
 * A traffic sign: an aluminium blank cut to its shape, its faces in reflective film (a border, the field, the arrow),
 * with a screw hole near its top and bottom (near each end on a long one-way sign), a screw in each.
 */
function signParts(kind: SignKind, w: number, h: number, d: number): Part[] {
  const t = Math.max(0.001, d - 0.0012), film = 0.0003, front = -d / 2 + t, cy = h / 2;
  const RED = '#c8102e', WHITE = '#f6f6f2', BLUE = '#1d5bb0', BLACK = '#141518';
  let blank: P2[], holes: [number, number, number][];
  const layers: { o: P2[]; color: string }[] = [];
  const hr = Math.max(0.005, Math.min(w, h) * 0.011);
  if (kind === 'yield') {
    // point down: a red band round a white middle
    blank = [[-w / 2, h / 2], [0, -h / 2], [w / 2, h / 2]];
    const b = Math.min(w, h) * 0.13;
    layers.push({ o: blank, color: RED }, { o: inset(blank, b), color: WHITE });
    holes = [[0, h / 2 - b / 2, hr], [0, -h / 2 + b * 1.25, hr]];
  } else if (kind === 'onewayleft' || kind === 'onewayright') {
    // black with a thin white edge and a long white arrow
    blank = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    const e = Math.min(w, h) * 0.04, a = arrow(w - 0.24 * h - 2 * e - 0.1, h * 0.2, h * 0.62, h * 0.36).map(([x, y]): P2 => [kind === 'onewayleft' ? -x : x, y]);
    layers.push({ o: blank, color: WHITE }, { o: inset(blank, e), color: BLACK }, { o: a, color: WHITE });
    holes = [[-w / 2 + 0.035, 0, hr], [w / 2 - 0.035, 0, hr]];
  } else {
    // round, blue with a thin white edge, a white arrow
    const R = Math.min(w, h) / 2, s = R * 0.2, hw = R * 0.56, hl = R * 0.34;
    blank = circle(R);
    let a: P2[];
    if (kind === 'ahead') a = turned(arrow(R * 1.3, s, hw, hl), Math.PI / 2);
    else if (kind === 'keepright') a = turned(arrow(R * 1.3, s, hw, hl), -Math.PI / 4);
    else {
      // up, then round to the side: an arrow bent at a right angle
      const x0 = -R * 0.3, yb = R * 0.1, tip = R * 0.62, xh = tip - hl;
      a = [[x0 - s / 2, -R * 0.62], [x0 + s / 2, -R * 0.62], [x0 + s / 2, yb - s / 2], [xh, yb - s / 2], [xh, yb - hw / 2], [tip, yb], [xh, yb + hw / 2], [xh, yb + s / 2], [x0 - s / 2, yb + s / 2]];
      if (kind === 'left') a = a.map(([x, y]): P2 => [-x, y]);
    }
    layers.push({ o: blank, color: WHITE }, { o: circle(R * 0.95), color: BLUE }, { o: a, color: WHITE });
    holes = [[0, R * 0.86, hr], [0, -R * 0.86, hr]];
  }
  const box = (o: P2[]): [number, number] => {
    const xs = o.map((p) => p[0]), ys = o.map((p) => p[1]);
    return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  };
  const plate = (o: P2[], z: number, depth: number, extra: Partial<Part>): Part =>
    ({ kind: 'plate', c: [0, cy, z], s: [...box(o), depth], tone: 1, outline: o, holes: holes.filter(([x, y, r]) => holeIn(o, x, y, r)), ...extra });
  const parts: Part[] = [plate(blank, -d / 2 + t / 2, t, {})];
  layers.forEach((l, k) => parts.push(plate(l.o, front + film * (k + 0.5), film, { color: l.color, soft: true })));
  // a screw in each hole, its head a little smaller than the hole so the hole shows round it
  for (const [x, y, r] of holes) parts.push({ kind: 'cyl', c: [x, cy + y, front + film * layers.length + 0.0012], s: [r * 0.55, 0.0024, r * 0.55], tone: 1, rx: Math.PI / 2, metal: true });
  return parts;
}

/** Where each of `n` outlets or switches sits across a plate `w` wide. */
function gangs(n: number, w: number, edge: number): number[] {
  const k = Math.max(1, Math.min(4, Math.round(n))), sp = (w - 2 * edge) / k;
  return Array.from({ length: k }, (_, i) => -w / 2 + edge + sp * (i + 0.5));
}

/** A wall plate's slab, `pd` thick, with its edges eased. */
const wallPlate = (w: number, h: number, d: number, pd: number): Part => ({ kind: 'plate', c: [0, h / 2, -d / 2 + pd / 2], s: [w, h, pd], tone: 1, corner: Math.min(w, h) * 0.06 });
const hole = (x: number, y: number, z: number, sx: number, sy: number): Part => ({ kind: 'box', c: [x, y, z], s: [sx, sy, 0.002], tone: 0.2, color: '#1a1a1a' });
const screw = (x: number, y: number, z: number, r = 0.0032): Part[] => [
  { kind: 'cyl', c: [x, y, z], s: [r, 0.0016, r], tone: 1.02, rx: Math.PI / 2 },
  hole(x, y, z + 0.0008, r * 1.4, 0.0007),
];

/** Wall sockets on their plate: `n` side by side (a North American plate's each has two outlets). */
function outletParts(kind: OutletKind, n: number, w: number, h: number, d: number): Part[] {
  const pd = Math.min(d, 0.008), z = -d / 2 + pd, cy = h / 2;
  const parts: Part[] = [wallPlate(w, h, d, pd)];
  if (kind === 'us') {
    for (const x of gangs(n, w, 0.012)) {
      for (const dy of [0.0195, -0.0195]) {
        // the outlet's face, standing proud of the plate: two flat slots (the left one taller) and the round ground hole
        const fz = z + 0.003, y = cy + dy;
        parts.push({ kind: 'plate', c: [x, y, z + 0.0015], s: [0.034, 0.028, 0.003], tone: 1.03, corner: 0.009 });
        parts.push(hole(x - 0.0063, y + 0.003, fz, 0.0022, 0.0095), hole(x + 0.0063, y + 0.003, fz, 0.0022, 0.0078));
        parts.push({ kind: 'cyl', c: [x, y - 0.0075, fz], s: [0.0024, 0.002, 0.0024], tone: 0.2, rx: Math.PI / 2, color: '#1a1a1a' });
      }
      parts.push(...screw(x, cy, z + 0.0008));
    }
  } else if (kind === 'uk') {
    // three flat pin holes (earth above), and a rocker switch beside them
    for (const x of gangs(n, w, 0.013)) {
      const fz = z + 0.0008, sx = x - 0.007;
      parts.push(hole(sx, cy + 0.013, fz, 0.004, 0.008), hole(sx - 0.011, cy - 0.006, fz, 0.0075, 0.004), hole(sx + 0.011, cy - 0.006, fz, 0.0075, 0.004));
      parts.push({ ...{ kind: 'box', c: [x + 0.021, cy + 0.006, z + 0.003], s: [0.009, 0.016, 0.005], tone: 1.04 } as Part, round: 0.0015, rot: [-0.12, 0, 0] });
      parts.push({ kind: 'box', c: [x + 0.021, cy - 0.011, fz], s: [0.005, 0.0025, 0.001], tone: 1, color: '#d64532' });
    }
    parts.push(...screw(-w / 2 + 0.008, cy, z + 0.0008, 0.0026), ...screw(w / 2 - 0.008, cy, z + 0.0008, 0.0026));
  } else {
    // a round recess with two round pin holes, and the earthing clips top and bottom
    for (const x of gangs(n, w, 0.0045)) {
      const fz = z - 0.0004;
      parts.push({ kind: 'cyl', c: [x, cy, fz], s: [0.0195, 0.001, 0.0195], tone: 0.86, rx: Math.PI / 2 });
      for (const sx of [-0.0095, 0.0095]) parts.push({ kind: 'cyl', c: [x + sx, cy, fz + 0.0006], s: [0.0026, 0.0008, 0.0026], tone: 0.2, rx: Math.PI / 2, color: '#1a1a1a' });
      for (const sy of [-0.0172, 0.0172]) parts.push({ kind: 'box', c: [x, cy + sy, fz + 0.0008], s: [0.008, 0.0025, 0.0012], tone: 1, metal: true });
    }
  }
  return parts;
}

/** Light switches on their plate, `n` side by side. */
function switchParts(kind: SwitchKind, n: number, w: number, h: number, d: number): Part[] {
  const pd = Math.min(d, 0.008), z = -d / 2 + pd, cy = h / 2;
  const parts: Part[] = [wallPlate(w, h, d, pd)];
  for (const x of gangs(n, w, kind === 'square' ? 0.0045 : 0.012)) {
    if (kind === 'rocker') {
      // a wide paddle, rocked: its top pressed in
      parts.push({ kind: 'box', c: [x, cy, z + 0.003], s: [0.033, 0.066, 0.005], tone: 1.03, round: 0.0015, rot: [0.045, 0, 0] });
    } else if (kind === 'toggle') {
      // a small lever flicked up out of its slot, a screw above and below
      parts.push({ kind: 'box', c: [x, cy, z + 0.0006], s: [0.008, 0.02, 0.0012], tone: 0.9 });
      parts.push({ kind: 'box', c: [x, cy + 0.004, z + 0.007], s: [0.0055, 0.0045, 0.016], tone: 1.03, round: 0.0015, rot: [-0.55, 0, 0] });
      parts.push(...screw(x, cy + 0.03, z + 0.0008), ...screw(x, cy - 0.03, z + 0.0008));
    } else {
      // a big square rocker filling most of the frame
      parts.push({ kind: 'box', c: [x, cy, z + 0.004], s: [0.054, 0.054, 0.006], tone: 1.03, round: 0.003, rot: [0.03, 0, 0] });
    }
  }
  return parts;
}

/** A Wi-Fi router: a flat box with antennas up its back, or a mesh point (a small rounded tower); status lights on the front. */
function routerParts(kind: RouterKind, w: number, h: number, d: number): Part[] {
  const GREEN = '#46e07a';
  if (kind === 'mesh') {
    return [
      { kind: 'lathe', c: [0, h / 2, 0], s: [w / 2, h, d / 2], tone: 1, profile: [[0.86, 0], [0.97, 0.025], [1, 0.08], [1, 0.9], [0.96, 0.965], [0.85, 1], [0, 1]], sq: 2.6 },
      { kind: 'box', c: [0, h * 0.12, d / 2 + 0.0005], s: [0.008, 0.0025, 0.002], tone: 1, lit: '#7fd0ff' },
    ];
  }
  const body = Math.min(0.045, h * 0.25), foot = 0.006, top = foot + body, bz = -d / 2 + 0.012;
  const parts: Part[] = [
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz): Part => ({ kind: 'cyl', c: [sx * (w / 2 - 0.03), foot / 2, sz * (d / 2 - 0.03)], s: [0.008, foot, 0.008], tone: 0.4 }))),
    { kind: 'box', c: [0, foot + body / 2, 0], s: [w, body, d], tone: 1, round: 0.008 },
    // vents across the top, and a row of status lights along the front
    ...Array.from({ length: 6 }, (_, k): Part => ({ kind: 'box', c: [0, top + 0.0005, -d * 0.25 + k * d * 0.09], s: [w * 0.6, 0.001, 0.004], tone: 0.6 })),
    ...Array.from({ length: 5 }, (_, k): Part => ({ kind: 'box', c: [-w * 0.2 + k * w * 0.1, foot + body * 0.55, d / 2 + 0.0005], s: [0.005, 0.0025, 0.002], tone: 1, lit: k === 4 ? '#ffb347' : GREEN })),
  ];
  // the antennas, hinged at the back and splayed a little
  const n = w > 0.22 ? 4 : 3, L = h - top - 0.01;
  for (let k = 0; k < n; k++) {
    const x = -w / 2 + 0.025 + (k * (w - 0.05)) / (n - 1), lean = (k - (n - 1) / 2) * 0.12;
    parts.push({ kind: 'cyl', c: [x, top + 0.006, bz], s: [0.007, 0.012, 0.007], tone: 0.8 });
    parts.push({ kind: 'box', c: [x - Math.sin(lean) * L / 2, top + 0.012 + Math.cos(lean) * L / 2, bz], s: [0.014, L, 0.006], tone: 1, round: 0.0025, rot: [0, 0, lean] });
  }
  return parts;
}

/**
 * An AV receiver: a black box on four feet, vents on top; on its face a display across the middle, a big input knob
 * at the left and a bigger volume knob at the right, and a row of small buttons under the display.
 */
function receiverParts(w: number, h: number, d: number): Part[] {
  const foot = Math.min(0.018, h * 0.1), body = h - foot, fz = d / 2, mid = foot + body * 0.55;
  const big = Math.min(0.045, body * 0.32), small = big * 0.72;
  return [
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz): Part => ({ kind: 'cyl', c: [sx * (w / 2 - 0.05), foot / 2, sz * (d / 2 - 0.05)], s: [0.022, foot, 0.022], tone: 0.5 }))),
    { kind: 'box', c: [0, foot + body / 2, -0.004], s: [w, body, d - 0.008], tone: 1, round: 0.003 },
    // the front panel, a shade lighter, and the slots across the top
    { kind: 'box', c: [0, foot + body / 2, fz - 0.005], s: [w - 0.002, body - 0.002, 0.01], tone: 1.18, round: 0.003 },
    ...Array.from({ length: 9 }, (_, k): Part => ({ kind: 'box', c: [0, h + 0.0004, -d * 0.36 + k * d * 0.06], s: [w * 0.55, 0.0008, 0.006], tone: 0.55 })),
    // the display, glowing faintly, and its window
    { kind: 'box', c: [0, mid, fz + 0.0008], s: [w * 0.42, body * 0.17, 0.002], tone: 1, dark: true },
    { kind: 'box', c: [-w * 0.05, mid, fz + 0.0022], s: [w * 0.22, body * 0.045, 0.001], tone: 1, lit: '#7fd8ff' },
    { kind: 'box', c: [w * 0.13, mid, fz + 0.0022], s: [w * 0.05, body * 0.045, 0.001], tone: 1, lit: '#7fd8ff' },
    // the knobs: a skirt, the knob, its ridged rim
    ...([[-w * 0.36, small], [w * 0.35, big]] as [number, number][]).flatMap(([x, r]): Part[] => [
      { kind: 'cyl', c: [x, mid, fz + 0.004], s: [r * 1.08, 0.006, r * 1.08], tone: 0.6, rx: Math.PI / 2 },
      { kind: 'cyl', c: [x, mid, fz + 0.016], s: [r, 0.024, r], tone: 1.35, rx: Math.PI / 2, metal: true },
      { kind: 'cyl', c: [x, mid, fz + 0.0285], s: [r * 0.82, 0.002, r * 0.82], tone: 1.1, rx: Math.PI / 2 },
    ]),
    // buttons under the display, a power button and its light, a headphone socket
    ...Array.from({ length: 7 }, (_, k): Part => ({ kind: 'box', c: [-w * 0.18 + k * w * 0.06, foot + body * 0.22, fz + 0.002], s: [0.016, 0.006, 0.004], tone: 1.5, round: 0.001 })),
    { kind: 'cyl', c: [-w * 0.43, foot + body * 0.22, fz + 0.003], s: [0.006, 0.006, 0.006], tone: 1.5, rx: Math.PI / 2 },
    { kind: 'box', c: [-w * 0.43, foot + body * 0.36, fz + 0.0015], s: [0.003, 0.003, 0.001], tone: 1, lit: '#ff5a4a' },
    { kind: 'cyl', c: [w * 0.2, foot + body * 0.22, fz + 0.0015], s: [0.004, 0.003, 0.004], tone: 0.3, rx: Math.PI / 2 },
  ];
}

/** A perforated sheet, w by h, its round holes on a grid about `pitch` apart. */
function perforated(w: number, h: number, pitch = 0.055): Pick<Part, 'outline' | 'holes'> {
  const nx = Math.max(1, Math.floor((w - pitch * 0.6) / pitch)), ny = Math.max(1, Math.floor((h - pitch * 0.6) / pitch)), r = pitch * 0.3;
  const holes: [number, number, number][] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) holes.push([(i - (nx - 1) / 2) * pitch, (j - (ny - 1) / 2) * pitch, r]);
  return { outline: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], holes };
}

/**
 * An outdoor bench in a tall steel frame: square posts at the four corners up to a bar across the top, ladder rails up
 * each side above the arms, a seat of folded sheet like a shelf, and perforated sheet for the back and the sides.
 */
function frameBenchParts(w: number, h: number, d: number): Part[] {
  const t = 0.025, seat = Math.min(0.45, h * 0.3), arm = seat + 0.25, back = Math.min(h - 0.15, seat + 0.5);
  const px = w / 2 - t / 2, pz = d / 2 - t / 2, iw = w - 2 * t, id = d - 2 * t;
  const parts: Part[] = [
    // the posts, and rails joining them: low down, under the arms, at the top
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz): Part => ({ kind: 'box', c: [sx * px, h / 2, sz * pz], s: [t, h, t], tone: 1 }))),
    ...[-1, 1].flatMap((sx): Part[] => [0.12, arm, h - t / 2].map((y): Part => ({ kind: 'box', c: [sx * px, y, 0], s: [t, t, id], tone: 0.95 }))),
    { kind: 'box', c: [0, h - t / 2, -pz], s: [iw, t, t], tone: 0.95 },
    { kind: 'box', c: [0, h - t / 2, pz], s: [iw, t, t], tone: 0.95 },
    { kind: 'box', c: [0, back + t / 2, -pz], s: [iw, t, t], tone: 0.95 },
    { kind: 'box', c: [0, 0.12, -pz], s: [iw, t, t], tone: 0.95 },
    // the seat: a sheet with its front edge turned down, on rails
    { kind: 'box', c: [0, seat - 0.0015, 0.01], s: [iw, 0.003, id - 0.01], tone: 1.08 },
    { kind: 'box', c: [0, seat - 0.02, pz - 0.006], s: [iw, 0.04, 0.003], tone: 1.04 },
    { kind: 'box', c: [0, seat - 0.035, -pz + 0.01], s: [iw, 0.03, 0.02], tone: 0.9 },
    // the back and the sides, perforated
    { kind: 'plate', c: [0, (seat + back) / 2, -pz], s: [iw, back - seat, 0.002], tone: 1.05, ...perforated(iw, back - seat - 0.01) },
    ...[-1, 1].map((sx): Part => ({ kind: 'plate', c: [sx * px, (seat + arm) / 2, 0], s: [id, arm - seat, 0.002], tone: 1.05, rot: [0, Math.PI / 2, 0], ...perforated(id, arm - seat - 0.01) })),
  ];
  // ladder rungs up each side, from the arms to the top
  const n = Math.max(2, Math.round((h - arm) / 0.2));
  for (let k = 1; k < n; k++) for (const sx of [-1, 1]) parts.push({ kind: 'cyl', c: [sx * px, arm + ((h - t - arm) * k) / n, 0], s: [0.008, id, 0.008], tone: 1.1, rx: Math.PI / 2 });
  return parts;
}

/**
 * A toilet paper holder: a round plate on the wall, an arm out from it and a bar running sideways from the arm's end,
 * open at the far end (no flap), with a roll on it and its end hanging down the front.
 */
function tpHolderParts(w: number, h: number, d: number): Part[] {
  const back = -d / 2, R = Math.min(h * 0.75, d - 0.02) / 2 - 0.002, cy = h - R - 0.004, cz = d / 2 - R - 0.002, x0 = -w / 2 + 0.012;
  const PAPER = '#f6f5f1', rollL = Math.min(0.1, w - 0.05), rx = x0 + 0.018 + rollL / 2;
  return [
    { kind: 'cyl', c: [x0, cy, back + 0.004], s: [0.026, 0.008, 0.026], tone: 1, rx: Math.PI / 2, metal: true },
    { kind: 'cyl', c: [x0, cy, (back + 0.008 + cz) / 2], s: [0.008, cz - back - 0.008, 0.008], tone: 1, rx: Math.PI / 2, metal: true },
    { kind: 'ball', c: [x0, cy, cz], s: [0.017, 0.017, 0.017], tone: 1, metal: true },
    { kind: 'cyl', c: [x0 + (w - 0.016) / 2, cy, cz], s: [0.0075, w - 0.024, 0.0075], tone: 1, rot: [0, 0, Math.PI / 2], metal: true },
    // the roll, its cardboard core showing at the ends, and the sheet hanging off the front
    { kind: 'cyl', c: [rx, cy, cz], s: [R, rollL, R], tone: 1, rot: [0, 0, Math.PI / 2], color: PAPER, soft: true },
    ...[-1, 1].map((sx): Part => ({ kind: 'cyl', c: [rx + sx * (rollL / 2 + 0.0005), cy, cz], s: [0.021, 0.0015, 0.021], tone: 1, rot: [0, 0, Math.PI / 2], color: '#b88f5e', soft: true })),
    { kind: 'box', c: [rx, cy - 0.045, cz + R - 0.0008], s: [rollL - 0.002, 0.09, 0.0012], tone: 1, color: PAPER, soft: true },
  ];
}

/**
 * A robot vacuum in its dock: a tall tower at the back, its dust bin on top with a ribbed metal band below it, over
 * the round robot (a turret on top, a camera and lights on its front), parked on a slatted ramp that runs out front.
 */
function robovacParts(w: number, h: number, d: number): Part[] {
  const back = -d / 2, spine = Math.min(0.13, d * 0.3), block = Math.min(0.3, d * 0.66), under = Math.min(h * 0.3, 0.2);
  const band = Math.min(0.16, (h - under) * 0.35), r = Math.min(w * 0.41, d * 0.39), rh = Math.min(0.09, under * 0.45), plate = 0.012;
  const rz = d / 2 - r - 0.03, front = back + block;
  const parts: Part[] = [
    // the tower: its spine down to the floor, and the block over the robot (the bin above, the ribbed band below)
    { kind: 'box', c: [0, h / 2, back + spine / 2], s: [w, h, spine], tone: 1, round: 0.008 },
    { kind: 'box', c: [0, under + band + (h - under - band) / 2, back + block / 2], s: [w, h - under - band, block], tone: 1.05, round: 0.01 },
    { kind: 'box', c: [0, under + band / 2, back + block / 2 - 0.004], s: [w - 0.012, band, block - 0.008], tone: 1, color: '#4d5156', metal: true, round: 0.012 },
    ...Array.from({ length: 28 }, (_, k): Part => ({ kind: 'box', c: [-w / 2 + 0.03 + (k * (w - 0.06)) / 27, under + band / 2, front - 0.003], s: [0.002, band * 0.86, 0.002], tone: 0.55 })),
    // its status light, a short line near the top of the front
    { kind: 'box', c: [0, h - 0.035, front + 0.0005], s: [0.016, 0.003, 0.002], tone: 1, lit: '#f4f6ff' },
    // the ramp, with slats across it
    { kind: 'box', c: [0, plate / 2, (back + spine + d / 2) / 2], s: [w * 0.92, plate, d - spine], tone: 0.8, round: 0.003 },
    ...Array.from({ length: 6 }, (_, k): Part => ({ kind: 'box', c: [0, plate + 0.0005, d / 2 - 0.02 - k * 0.012], s: [w * 0.8, 0.001, 0.005], tone: 0.55 })),
    // the robot: a round body, a turret on top a little back, a bumper band round it, its camera window and two lights
    { kind: 'cyl', c: [0, plate + rh / 2, rz], s: [r, rh, r], tone: 1.1 },
    { kind: 'cyl', c: [0, plate + rh * 0.42, rz], s: [r + 0.003, rh * 0.5, r + 0.003], tone: 0.75 },
    { kind: 'cyl', c: [0, plate + rh + 0.01, rz - r * 0.15], s: [r * 0.26, 0.02, r * 0.26], tone: 1.15 },
    { kind: 'box', c: [0, plate + rh * 0.45, rz + r + 0.002], s: [r * 0.5, rh * 0.36, 0.006], tone: 1, dark: true, round: 0.004 },
    ...[-1, 1].map((sx): Part => ({ kind: 'box', c: [sx * r * 0.34, plate + rh * 0.45, rz + r * 0.97], s: [0.006, rh * 0.28, 0.004], tone: 1, lit: '#ffffff' })),
  ];
  return parts;
}

/** How far a bed pillow leans back on the headboard (radians about x: positive lifts its back edge). */
export const PILLOW_PROP = 0.3;
const PILLOW: [number, number][] = [[0, 0], [0.5, 0.012], [0.75, 0.05], [0.9, 0.18], [0.97, 0.35], [1, 0.5], [0.97, 0.65], [0.9, 0.82], [0.75, 0.95], [0.5, 0.988], [0, 1]];

function seg(a: [number, number, number], b: [number, number, number], r: number, tone: number): Part {
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(v[0], v[1], v[2]) || 1e-6;
  const t = Math.acos(Math.max(-1, Math.min(1, v[1] / L))), phi = Math.atan2(v[2], v[0]);
  return { kind: 'cyl', c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [r, L, r], tone, soft: true, rot: [0, Math.PI - phi, t] };
}

/** Apple's Studio Display on the tilt-adjustable stand: a flat aluminium foot, one bent arm rising to the
 *  back of the panel, a thin silver panel and black glass with the 27-inch screen in it. */
function studioDisplay(w: number, h: number, d: number): Part[] {
  const k = w / 0.623, ph = 0.362 * k, py = h - ph / 2, depth = 0.025 * k, pz = -d / 2 + 0.085 * k;
  const foot = 0.008, fw = 0.19 * k, sw = 0.5966 * k, sh = 0.3356 * k;
  const a: [number, number, number] = [0, foot, -d / 2 + 0.02 * k], b: [number, number, number] = [0, py - 0.02 * k, pz - depth / 2 - 0.006];
  const L = Math.hypot(b[1] - a[1], b[2] - a[2]), tilt = Math.atan2(b[2] - a[2], b[1] - a[1]);
  return [
    { kind: 'box', c: [0, foot / 2, 0], s: [fw, foot, d], tone: 1, round: 0.004 },
    { kind: 'box', c: [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [fw, L, 0.01], tone: 0.97, rot: [tilt, 0, 0] },
    { kind: 'cyl', c: [0, b[1], b[2] - 0.004], s: [0.012, fw, 0.012], tone: 0.9, rot: [0, 0, Math.PI / 2] },
    { kind: 'box', c: [0, py, pz], s: [w, ph, depth], tone: 1.04, round: 0.006 },
    { kind: 'plate', c: [0, py, pz + depth / 2 + 0.0005], s: [w - 0.002, ph - 0.002, 0.001], tone: 1, dark: true, corner: 0.006 },
    { kind: 'plate', c: [0, py, pz + depth / 2 + 0.0016], s: [sw, sh, 0.001], tone: 1, screen: true },
  ];
}

/** A plant in its pot: the pot first (tagged, for its own colour), then the plant. Leaf tones vary so the
 *  foliage reads as many leaves catching the light, not one green lump. */
/** A steady number from a piece's id, so each plant grows its own way but always the same way. */
export function seedOf(id?: string): number {
  if (!id) return 0;
  let x = 0;
  for (let i = 0; i < id.length; i++) x = (x * 31 + id.charCodeAt(i)) % 9973;
  return x;
}

function plantParts(kind: PlantKind, w: number, h: number, d: number, seed = 0): Part[] {
  type V = [number, number, number];
  const leaf = (c: V, s: V, tone = 1, rot?: V): Part => ({ kind: 'ball', c, s, tone, soft: true, ...(rot ? { rot } : {}) });
  const stem = (x: number, y0: number, y1: number, z: number, r: number, tone = 0.45): Part => ({ kind: 'cyl', c: [x, (y0 + y1) / 2, z], s: [r, y1 - y0, r], tone, soft: true });
  // a steady pseudo-random number per leaf, so the same plant always looks the same
  const rnd = (k: number) => { const x = Math.sin((k + seed * 0.618) * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const r = Math.min(w, d) / 2;
  const potH = kind === 'succulent' || kind === 'trailing' ? h * 0.45 : kind === 'peperomia' ? h * 0.42 : kind === 'fern' ? h * 0.36 : kind === 'hoya' ? h * 0.24 : Math.min(0.38, h * (kind === 'palm' || kind === 'olive' || kind === 'fiddle' || kind === 'umbrella' ? 0.2 : 0.3));
  const potR = kind === 'succulent' ? r * 0.85 : kind === 'snake' || kind === 'cactus' ? r * 0.8 : kind === 'trailing' || kind === 'peperomia' ? r * 0.7 : kind === 'fern' ? r * 0.45 : kind === 'hoya' ? r * 0.62 : r * 0.55;
  const lip = Math.min(0.025, potH * 0.14);
  const out: Part[] = [
    // the pot: a slimmer foot, the body, a rolled lip, then soil just below the rim
    { kind: 'cyl', c: [0, potH * 0.04, 0], s: [potR * 0.82, potH * 0.08, potR * 0.82], tone: 0.88, pot: true },
    { kind: 'cyl', c: [0, potH * 0.08 + (potH * 0.92 - lip) / 2, 0], s: [potR * 0.94, potH * 0.92 - lip, potR * 0.94], tone: 1, pot: true },
    { kind: 'cyl', c: [0, potH - lip / 2, 0], s: [potR, lip, potR], tone: 1.06, pot: true },
    { kind: 'cyl', c: [0, potH - lip * 0.6, 0], s: [potR * 0.9, 0.01, potR * 0.9], tone: 0.3, pot: true },
  ];
  const top = potH, around = (k: number, n: number, a0 = 0) => a0 + (k / n) * Math.PI * 2;
  switch (kind) {
    case 'bush': {
      // a lopsided, lumpy mound: clumps of leaves scattered through it, bigger low down, with sprigs poking out
      const ch = h - top, lean = (rnd(1) - 0.5) * 0.3;
      out.push(leaf([lean * r, top + ch * 0.4, 0], [w * 0.3, ch * 0.34, d * 0.3], 0.7));
      for (let k = 0; k < 34; k++) {
        const a = rnd(k + 40) * Math.PI * 2, f = Math.sqrt(rnd(k + 41)), y = top + ch * (0.12 + 0.78 * rnd(k + 42) * (1 - 0.35 * f));
        const o = r * f * (0.85 - 0.45 * ((y - top) / ch)), sz = 0.55 + 0.6 * rnd(k + 43);
        out.push(leaf([lean * r * ((y - top) / ch) + Math.cos(a) * o, y, Math.sin(a) * o], [r * 0.3 * sz, ch * 0.2 * sz, r * 0.27 * sz], 0.72 + 0.5 * rnd(k + 44), [rnd(k + 45) - 0.5, a, rnd(k + 46) - 0.5]));
      }
      for (let k = 0; k < 26; k++) {
        const a = rnd(k + 90) * Math.PI * 2, y = top + ch * (0.2 + 0.75 * rnd(k + 91)), o = r * (0.6 + 0.4 * rnd(k + 92)) * (1 - 0.5 * (y - top) / ch);
        out.push(leaf([Math.cos(a) * o, y, Math.sin(a) * o], [0.05, 0.008, 0.028], 0.85 + 0.4 * rnd(k + 93), [0, -a, 0.3 + 0.8 * rnd(k + 94)]));
      }
      break;
    }
    case 'fiddle': {
      // a slim trunk with a side branch, broad leaves on short stalks up the top half
      out.push(stem(0, top, h * 0.9, 0, 0.016, 0.42));
      out.push(seg([0, top + (h - top) * 0.5, 0], [r * 0.35, top + (h - top) * 0.72, r * 0.1], 0.01, 0.42));
      const n = 22;
      for (let k = 0; k < n; k++) {
        const f = k / (n - 1), a = around(k, n, k * 1.7), y = top + (h - top) * (0.36 + 0.6 * f), o = r * (0.18 + 0.32 * (1 - f) + 0.1 * rnd(k));
        const sz = 0.75 + 0.35 * (1 - f) * rnd(k + 4);
        out.push(seg([Math.cos(a) * 0.015, y - 0.03, Math.sin(a) * 0.015], [Math.cos(a) * o * 0.6, y, Math.sin(a) * o * 0.6], 0.004, 0.55));
        out.push(leaf([Math.cos(a) * o, y + 0.01, Math.sin(a) * o], [0.15 * sz, 0.018, 0.11 * sz], 0.82 + 0.35 * rnd(k + 7), [0, -a, 0.25 + 0.35 * rnd(k + 2)]));
      }
      break;
    }
    case 'monstera': {
      // long stalks arching out, each ending in a broad leaf split down the middle
      const n = 13;
      for (let k = 0; k < n; k++) {
        const a = around(k, n, 0.3) + 0.2 * rnd(k), f = rnd(k + 5), y = top + (h - top) * (0.35 + 0.6 * f), o = r * (0.45 + 0.4 * (1 - f));
        const lean = 0.35 + 0.5 * (1 - f), sz = 0.8 + 0.3 * rnd(k + 11), tone = 0.85 + 0.3 * rnd(k + 13);
        const cx = Math.cos(a) * o, cz = Math.sin(a) * o;
        out.push(seg([Math.cos(a) * 0.02, top, Math.sin(a) * 0.02], [cx * 0.75, y - 0.02, cz * 0.75], 0.008, 0.62));
        // two halves either side of the midrib, a little apart, read as the split leaf
        const px = -Math.sin(a) * r * 0.1 * sz, pz = Math.cos(a) * r * 0.1 * sz;
        out.push(leaf([cx + px, y, cz + pz], [r * 0.3 * sz, 0.016, r * 0.16 * sz], tone, [0, -a, -lean]));
        out.push(leaf([cx - px, y, cz - pz], [r * 0.3 * sz, 0.016, r * 0.16 * sz], tone * 0.95, [0, -a, -lean]));
      }
      break;
    }
    case 'snake': {
      // stiff upright blades in a clump: tall ones with lighter edges, short ones round them
      const n = 12;
      for (let k = 0; k < n; k++) {
        const inner = k < 5, a = around(k, inner ? 5 : 7, inner ? 0.2 : 0.7), o = potR * (inner ? 0.2 : 0.55);
        const lh = (h - top) * (inner ? 0.75 + 0.25 * rnd(k) : 0.45 + 0.3 * rnd(k)), bw = inner ? 0.04 : 0.034;
        const tilt: V = [Math.sin(a) * (inner ? 0.06 : 0.18), -a + 0.6 * rnd(k + 3), Math.cos(a) * (inner ? 0.06 : 0.18)];
        out.push({ kind: 'ball', c: [Math.cos(a) * o, top + lh / 2, Math.sin(a) * o], s: [bw, lh / 2, 0.01], tone: k % 3 === 0 ? 0.75 : k % 3 === 1 ? 1 : 1.15, soft: true, rot: tilt });
      }
      break;
    }
    case 'cactus': {
      // a ribbed column with two arms, each rib a slightly darker strip round the body
      const cr = Math.min(r * 0.4, 0.09), ch = h - top;
      out.push({ kind: 'cyl', c: [0, top + ch / 2, 0], s: [cr, ch, cr], tone: 1, soft: true }, leaf([0, h - 0.005, 0], [cr, cr * 0.6, cr], 1));
      for (let k = 0; k < 8; k++) {
        const a = around(k, 8);
        out.push({ kind: 'cyl', c: [Math.cos(a) * cr * 0.93, top + ch / 2, Math.sin(a) * cr * 0.93], s: [cr * 0.16, ch * 0.97, cr * 0.16], tone: 0.82, soft: true });
      }
      for (const [side, y, len] of [[1, 0.45, 0.3], [-1, 0.6, 0.22]] as const) {
        const ay = top + ch * y, ax = side * (cr + 0.06), ar = cr * 0.6;
        out.push(seg([side * cr * 0.6, ay - 0.02, 0], [ax + side * 0.03, ay + 0.03, 0], ar, 0.95));
        out.push({ kind: 'cyl', c: [ax + side * 0.03, ay + 0.03 + (ch * len) / 2, 0], s: [ar, ch * len, ar], tone: 0.95, soft: true });
        out.push(leaf([ax + side * 0.03, ay + 0.03 + ch * len, 0], [ar, ar * 0.6, ar], 0.95));
        for (let k = 0; k < 6; k++) {
          const a = around(k, 6);
          out.push({ kind: 'cyl', c: [ax + side * 0.03 + Math.cos(a) * ar * 0.9, ay + 0.03 + (ch * len) / 2, Math.sin(a) * ar * 0.9], s: [ar * 0.18, ch * len * 0.95, ar * 0.18], tone: 0.8, soft: true });
        }
      }
      break;
    }
    case 'olive': {
      // a twisting trunk that forks into branches, each with a loose cloud of small grey-green clumps
      const fork = h * 0.55;
      out.push(seg([0, top, 0], [0.015, fork, -0.01], 0.024, 0.38));
      const tips: V[] = [];
      for (let k = 0; k < 4; k++) {
        const a = around(k, 4, 0.5), o = r * 0.4, tip: V = [Math.cos(a) * o, fork + (h - fork) * (0.35 + 0.15 * rnd(k)), Math.sin(a) * o];
        out.push(seg([0.015, fork, -0.01], tip, 0.012, 0.4));
        tips.push(tip);
      }
      for (let k = 0; k < 32; k++) {
        const t = tips[k % 4], a = rnd(k) * Math.PI * 2, o = r * 0.36 * rnd(k + 1), y = t[1] + (h - t[1]) * (0.1 + 0.65 * rnd(k + 2));
        out.push(leaf([t[0] + Math.cos(a) * o, Math.min(y, h - r * 0.12), t[2] + Math.sin(a) * o], [r * 0.26, (h - top) * 0.05, r * 0.2], 0.85 + 0.3 * rnd(k + 3), [0, a, 0.25 * (rnd(k + 4) - 0.5)]));
      }
      break;
    }
    case 'palm': {
      // a ringed trunk, then fronds arching out: each a stalk with leaflets along both sides, drooping at the tip
      const crown = h * 0.48;
      out.push(stem(0, top, crown, 0, 0.03, 0.5));
      for (let k = 0; k < 5; k++) out.push(stem(0, top + (crown - top) * (0.15 + 0.18 * k), top + (crown - top) * (0.15 + 0.18 * k) + 0.015, 0, 0.034, 0.38));
      const n = 12, len = r * 0.95, steps = 5;
      for (let k = 0; k < n; k++) {
        const a = around(k, n, 0.2) + 0.15 * rnd(k), rise = (h - crown) * (k % 2 ? 0.55 : 0.85), ca = Math.cos(a), sa = Math.sin(a);
        let prev: V = [0, crown, 0];
        for (let j = 1; j <= steps; j++) {
          const f = j / steps, y = crown + rise * Math.sin(f * Math.PI * 0.85) * (1 - 0.25 * f), cur: V = [ca * len * f, y, sa * len * f];
          out.push(seg(prev, cur, 0.006, 0.6));
          if (j > 1) {
            const lw = 0.11 * (1 - 0.45 * f), drop = 0.35 + 0.5 * f;
            for (const side of [1, -1]) out.push(leaf([cur[0] - sa * side * lw * 0.55, cur[1] - 0.01, cur[2] + ca * side * lw * 0.55], [lw * 0.55, 0.006, 0.022], 0.85 + 0.3 * rnd(k * 9 + j + side), [0, -a + side * 1.1, side * drop]));
          }
          prev = cur;
        }
      }
      break;
    }
    case 'trailing': {
      // a leafy crown spilling over the rim, with vines of small heart leaves hanging down the pot
      out.push(leaf([0, top + 0.05, 0], [potR * 1.05, 0.07, potR * 1.05], 0.9));
      for (let k = 0; k < 7; k++) {
        const a = around(k, 7, 0.4);
        out.push(leaf([Math.cos(a) * potR * 0.7, top + 0.07 + 0.03 * rnd(k), Math.sin(a) * potR * 0.7], [0.045, 0.02, 0.035], 0.95 + 0.25 * rnd(k + 2), [0, -a, 0.3]));
      }
      const n = 9;
      for (let k = 0; k < n; k++) {
        const a = around(k, n, 0.5) + 0.2 * rnd(k), drop = top * (0.5 + 0.8 * rnd(k + 4)), leaves = 4 + Math.round(3 * rnd(k + 6));
        for (let j = 0; j < leaves; j++) {
          const f = j / leaves, o = potR * (1.02 + 0.12 * f), y = top + 0.02 - drop * f;
          out.push(leaf([Math.cos(a + 0.1 * (j % 2 ? 1 : -1)) * o, y, Math.sin(a + 0.1 * (j % 2 ? 1 : -1)) * o], [0.028, 0.026, 0.012], j % 2 ? 0.88 : 1.12, [0, -a + Math.PI / 2, 0]));
        }
      }
      break;
    }
    case 'peperomia': {
      // a dome of round, thick, glossy leaves on short stalks, the outer ones leaning out over the rim
      const ch = h - top;
      for (let k = 0; k < 30; k++) {
        const f = k / 29, a = k * 2.399, o = potR * (0.15 + 1.05 * Math.sqrt(f)), y = top + ch * (0.9 - 0.65 * f), sz = 0.032 + 0.012 * rnd(k);
        out.push(seg([Math.cos(a) * o * 0.2, top, Math.sin(a) * o * 0.2], [Math.cos(a) * o * 0.85, y - 0.01, Math.sin(a) * o * 0.85], 0.003, 0.7));
        out.push(leaf([Math.cos(a) * o, y, Math.sin(a) * o], [sz, 0.008, sz * 0.85], 0.8 + 0.35 * rnd(k + 3), [0, -a, 0.2 + 0.9 * f]));
      }
      break;
    }
    case 'fern': {
      // arching fronds from the crown, each a stalk with leaflets down both sides, spilling over the pot
      const n = 18, len = r * 0.95, steps = 7, rise = (h - top) * 0.85;
      for (let k = 0; k < n; k++) {
        const a = (k * 2.399) % (Math.PI * 2), lean = 0.55 + 0.4 * rnd(k), ca = Math.cos(a), sa = Math.sin(a), L = len * (0.7 + 0.3 * rnd(k + 2));
        let prev: V = [ca * 0.01, top, sa * 0.01];
        for (let j = 1; j <= steps; j++) {
          const f = j / steps, cur: V = [ca * L * f, top + rise * lean * Math.sin(f * Math.PI * 0.75) - rise * 0.55 * f * f * (1 - lean * 0.4), sa * L * f];
          out.push(seg(prev, cur, 0.0035, 0.7));
          const lw = 0.09 * (1 - 0.7 * f) + 0.015;
          for (const side of [1, -1]) out.push(leaf([cur[0] - sa * side * lw * 0.5, cur[1], cur[2] + ca * side * lw * 0.5], [lw * 0.55, 0.004, 0.02], 0.85 + 0.3 * rnd(k * 11 + j + side), [0, -a + side * 1.25, side * 0.35]));
          prev = cur;
        }
      }
      break;
    }
    case 'umbrella': {
      // a few woody stems, each crowned (and some ringed lower down) with a whorl of leaflets spread like an umbrella
      const stems = 4, ch = h - top;
      for (let k = 0; k < stems; k++) {
        const a = k * 1.9 + 0.4, lean = r * (0.08 + 0.1 * rnd(k)), tipY = top + ch * (0.6 + 0.35 * rnd(k + 1)) - 0.06;
        const tip: V = [Math.cos(a) * lean, tipY, Math.sin(a) * lean];
        out.push(seg([Math.cos(a) * 0.015, top, Math.sin(a) * 0.015], tip, 0.012, 0.45));
        const whorls = 2 + (k % 2);
        for (let q = 0; q < whorls; q++) {
          const f = 1 - q * 0.3, at: V = [tip[0] * f, top + (tipY - top) * f, tip[2] * f], spread = r * (0.38 - q * 0.05), turn = rnd(k * 5 + q) * Math.PI;
          for (let j = 0; j < 7; j++) {
            const b = turn + (j / 7) * Math.PI * 2, o = spread * 0.55;
            out.push(seg(at, [at[0] + Math.cos(b) * o * 0.35, at[1] + 0.03, at[2] + Math.sin(b) * o * 0.35], 0.003, 0.6));
            out.push(leaf([at[0] + Math.cos(b) * o, at[1] + 0.02 - 0.02 * rnd(j + k), at[2] + Math.sin(b) * o], [spread * 0.42, 0.006, spread * 0.14], 0.82 + 0.35 * rnd(k * 7 + j + q), [0, -b, 0.18]));
          }
        }
      }
      break;
    }
    case 'hoya': {
      // a vine trained round a wire hoop, with pairs of waxy oval leaves along it, and a few strands trailing from the pot
      const R = Math.max(0.05, Math.min(potR * 1.15, (h - top) / 2 - 0.02)), cy = top + 0.03 + R;
      out.push({ kind: 'torus', c: [0, cy, 0], s: [R, 0.0025, Math.PI * 2], tone: 1, color: '#8a6a4f' });
      out.push({ ...seg([0, top - 0.01, 0], [0, cy - R, 0], 0.0025, 1), color: '#8a6a4f' });
      const n = 26;
      for (let k = 0; k < n; k++) {
        const t = -Math.PI / 2 + (k / n) * Math.PI * 2 + 0.12, x = Math.cos(t) * R, y = cy + Math.sin(t) * R, sz = 0.026 + 0.008 * rnd(k);
        for (const side of [1, -1]) out.push(leaf([x + Math.cos(t) * 0.012 * side, y + Math.sin(t) * 0.012 * side, side * 0.018], [sz, sz * 0.62, 0.007], k % 2 ? 0.85 : 1.12, [0.5 * side, 0, t]));
      }
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + 0.5, drop = top * (0.5 + 0.5 * rnd(k));
        for (let j = 0; j < 5; j++) {
          const f = j / 5;
          out.push(leaf([Math.cos(a) * potR * 1.05, top + 0.02 - drop * f, Math.sin(a) * potR * 1.05], [0.024, 0.016, 0.007], j % 2 ? 0.88 : 1.1, [0, -a + Math.PI / 2, 0]));
        }
      }
      break;
    }
    case 'succulent': {
      // a rosette: rings of fat leaves, wider and flatter outside, tighter and lighter at the heart
      const ch = h - top;
      out.push(leaf([0, top + ch * 0.45, 0], [potR * 0.22, ch * 0.4, potR * 0.22], 1.2));
      for (const [ring, n, o, lift, tilt, tone] of [[0, 10, 0.62, 0.22, 1.1, 0.9], [1, 8, 0.42, 0.38, 0.75, 1.02], [2, 6, 0.22, 0.55, 0.4, 1.15]] as const) {
        for (let k = 0; k < n; k++) {
          const a = around(k, n, ring * 0.35);
          out.push(leaf([Math.cos(a) * potR * o, top + ch * lift, Math.sin(a) * potR * o], [potR * (0.42 - ring * 0.08), ch * 0.16, potR * 0.17], tone + 0.08 * rnd(k + ring * 10), [0, -a, tilt]));
        }
      }
      break;
    }
  }
  return bushier(out, kind, 4, { w, h, d, top: potH, rnd });
}

/** How much fuller and how much more uneven each plant grows: extra leaves (a share of those it has) and jitter. */
const BUSH: Record<PlantKind, [number, number]> = {
  bush: [0.4, 1], fiddle: [0.9, 0.6], monstera: [0.7, 0.5], snake: [0, 0.25], cactus: [0, 0], olive: [0.9, 0.9], palm: [0.25, 0.35],
  trailing: [0.7, 0.6], succulent: [0, 0.2], peperomia: [0.6, 0.6], fern: [0.8, 0.5], umbrella: [0.5, 0.6], hoya: [0.35, 0.4],
};

/** Ruffles a plant's leaves (a little off where they were, bigger or smaller, turned) and adds more leaves near them, so it
 *  grows bushy and uneven rather than neat. Everything stays inside the piece's size and above its soil. */
function bushier(out: Part[], kind: PlantKind, pots: number, o: { w: number; h: number; d: number; top: number; rnd: (k: number) => number }): Part[] {
  const [extra, jit] = BUSH[kind], { w, h, d, top, rnd } = o;
  if (!extra && !jit) return out;
  // leaves hanging below the rim (trailing vines) may stay there; the rest stay above the soil
  const clamp = (c: [number, number, number], s: [number, number, number], y0 = top): [number, number, number] => [
    Math.max(-w / 2 + s[0] * 0.5, Math.min(w / 2 - s[0] * 0.5, c[0])), Math.max(Math.min(top + 0.005, y0), 0.01, Math.min(h - s[1] * 0.5, c[1])), Math.max(-d / 2 + s[2] * 0.5, Math.min(d / 2 - s[2] * 0.5, c[2])),
  ];
  const res = out.slice(0, pots), added: Part[] = [];
  out.slice(pots).forEach((p, i) => {
    const isLeaf = p.kind === 'ball' && p.soft && !p.color;
    if (!isLeaf) return res.push(p);
    const L = Math.max(p.s[0], p.s[2]), k = i * 7 + 1000;
    const sz = 1 + jit * 0.35 * (rnd(k) - 0.4), rot = p.rot ?? [0, 0, 0];
    const s: [number, number, number] = [p.s[0] * sz, p.s[1] * sz, p.s[2] * sz];
    const c: [number, number, number] = [p.c[0] + (rnd(k + 1) - 0.5) * L * jit * 0.7, p.c[1] + (rnd(k + 2) - 0.5) * L * jit * 0.5, p.c[2] + (rnd(k + 3) - 0.5) * L * jit * 0.7];
    res.push({ ...p, c: clamp(c, s, p.c[1]), s, tone: p.tone * (1 + jit * 0.2 * (rnd(k + 4) - 0.5)), rot: [rot[0] + (rnd(k + 5) - 0.5) * jit * 0.5, rot[1] + (rnd(k + 6) - 0.5) * jit, rot[2] + (rnd(k + 7) - 0.5) * jit * 0.5] });
    if (rnd(k + 8) < extra) {
      // a new leaf beside this one, turned another way, a little smaller
      const a = rnd(k + 9) * Math.PI * 2, step = L * (0.9 + 0.6 * rnd(k + 10)), s2: [number, number, number] = [s[0] * 0.85, s[1] * 0.85, s[2] * 0.85];
      added.push({ ...p, c: clamp([c[0] + Math.cos(a) * step, c[1] + (rnd(k + 11) - 0.5) * L, c[2] + Math.sin(a) * step], s2, p.c[1]), s: s2, tone: p.tone * (0.85 + 0.3 * rnd(k + 12)), rot: [rot[0] + (rnd(k + 13) - 0.5) * 0.8, rot[1] + a, rot[2] + (rnd(k + 14) - 0.5) * 0.8] });
    }
  });
  return [...res, ...added];
}

/**
 * The plan with every throw blanket standing where the piece it lies on stands (that piece moved, turned, lifted or
 * taken to another floor since); unchanged, the same object.
 */
export function followHosts<T extends { furniture?: Furniture[] }>(h: T): T {
  const list = h.furniture;
  if (!list?.some((f) => f.on)) return h;
  let changed = false;
  const byId = new Map(list.map((f) => [f.id, f]));
  const next = list.map((f) => {
    const host = f.on ? byId.get(f.on) : undefined;
    if (!host || (host.at[0] === f.at[0] && host.at[1] === f.at[1] && host.angle === f.angle && host.level === f.level && host.lift === f.lift)) return f;
    changed = true;
    return { ...f, at: [host.at[0], host.at[1]] as Pt, angle: host.angle, level: host.level, lift: host.lift };
  });
  return changed ? { ...h, furniture: next } : h;
}

/** Seeded random numbers from a piece's id, so its books keep their sizes and colours. */
function seeded(key: string | undefined): () => number {
  let h = 2166136261;
  for (const c of key ?? 'books') h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let x = (h >>> 0) || 1;
  return () => ((x = Math.imul(x ^ (x >>> 15), 2246822507) ^ Math.imul(x ^ (x >>> 13), 3266489909)) >>> 0) / 4294967296;
}
/** Book jackets for a stack or a row, after the piece's own colour. */
export const BOOK_COLOURS = ['#e9e4d8', '#2f3a4a', '#c8553d', '#d9b26f', '#5b7c6a', '#1f1f22', '#b9a48a', '#8fa3b5', '#a8443f', '#f2efe8'];
const PAGES = '#efe7d4';

/**
 * One book lying flat (`w` wide, `d` deep, `t` thick), turned `yaw` about its middle: its boards and spine in the
 * jacket's colour, the pages showing round three sides, and its dust jacket's print on top (or a plain cover with a
 * title band).
 */
function lyingBook(x: number, y0: number, z: number, w: number, t: number, d: number, yaw: number, color: string | undefined, print: boolean): Part[] {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), b = Math.min(0.003, t * 0.2);
  const at = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * cs + lz * sn, y0 + ly, z - lx * sn + lz * cs];
  const part = (lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, extra: Partial<Part> = {}): Part =>
    ({ kind: 'box', c: at(lx, ly, lz), s: [sx, sy, sz], tone: 1, rot: [0, yaw, 0], ...(color ? { color } : {}), ...extra });
  const parts: Part[] = [
    part(0, b / 2, 0, w, b, d), part(0, t - b / 2, 0, w, b, d), part(-w / 2 + b / 2, t / 2, 0, b, t, d),
    { ...part(b / 2, t / 2, 0, w - b - 0.002, t - 2 * b, d - 0.004), color: PAGES },
  ];
  if (print) parts.push({ kind: 'plate', c: at(0, t + 0.0004, 0), s: [w, d, 0.0008], tone: 1, art: true, rot: [-Math.PI / 2, 0, yaw] });
  else parts.push({ ...part(w * 0.04, t + 0.0003, -d * 0.18, w * 0.62, 0.0006, d * 0.1), color: '#f4f1ea' });
  return parts;
}

/** A coffee table book, a stack of them (biggest at the bottom, a little askew) or a row standing upright. */
function bookParts(f: PartsOf & { color?: string }): Part[] {
  const [w, h, d] = f.size, style = (f.variant as BookStyle | undefined) ?? 'single', rnd = seeded(f.id ?? f.name);
  const jacket = (i: number) => (i === 0 ? undefined : BOOK_COLOURS[(i * 3 + Math.floor(rnd() * 10)) % BOOK_COLOURS.length]);
  if (style === 'single') return lyingBook(0, 0, 0, w, h, d, 0, undefined, !!f.art);
  if (style === 'stack') {
    const n = Math.max(2, Math.min(8, f.books ?? 4));
    const ts = Array.from({ length: n }, () => 0.7 + rnd() * 0.6), sum = ts.reduce((a, b) => a + b, 0);
    const sizes = Array.from({ length: n }, (_, i) => 1 - (i / n) * 0.22 - rnd() * 0.05);
    let y = 0;
    return ts.flatMap((t, i) => {
      const k = sizes[i], th = (t / sum) * h, top = i === n - 1;
      const yaw = i === 0 ? 0 : (rnd() - 0.5) * 0.12, bw = w * k * 0.96, bd = d * k * 0.96;
      const parts = lyingBook((rnd() - 0.5) * (w - bw) * 0.5, y, (rnd() - 0.5) * (d - bd) * 0.5, bw, th, bd, yaw, jacket(top ? 0 : i + 1), top && !!f.art);
      y += th;
      return parts;
    });
  }
  // a row standing on a shelf, spines out; with a print, the last one stands face out showing its cover
  const n = Math.max(2, Math.min(30, f.books ?? 8)), face = !!f.art, gap = 0.001;
  const fw = face ? Math.min(w * 0.45, h * 0.75) : 0, fh = face ? Math.min(h, fw * 1.3) : 0;
  const run = w - fw - (face ? 0.004 : 0);
  const ts = Array.from({ length: n }, () => 0.6 + rnd() * 0.9), sum = ts.reduce((a, b) => a + b, 0);
  const parts: Part[] = [];
  let x = -w / 2;
  ts.forEach((t, i) => {
    const bt = (t / sum) * (run - gap * (n - 1)), bh = h * (0.76 + rnd() * 0.24), bd = d * (0.82 + rnd() * 0.18), cx = x + bt / 2, cz = d / 2 - bd / 2;
    const color = jacket(i), cover = Math.min(0.0025, bt * 0.2);
    parts.push({ kind: 'box', c: [cx, bh / 2, cz], s: [bt, bh, bd], tone: 1, ...(color ? { color } : {}) });
    // the pages, seen over the top between its covers, and a band on its spine for the title
    parts.push({ kind: 'box', c: [cx, bh - 0.0012, cz - cover / 2], s: [bt - 2 * cover, 0.003, bd - cover - 0.001], tone: 1, color: PAGES });
    if (bt > 0.012) parts.push({ kind: 'box', c: [cx, bh * (0.62 + rnd() * 0.2), d / 2 + 0.0003], s: [bt * 0.62, bh * 0.07, 0.0008], tone: 1, color: rnd() < 0.5 ? '#f4f1ea' : '#1d1d1f' });
    x += bt + gap;
  });
  if (face) {
    const ft = Math.min(0.03, d * 0.15), cx = w / 2 - fw / 2;
    parts.push({ kind: 'box', c: [cx, fh / 2, d / 2 - ft / 2 - 0.0006], s: [fw, fh, ft], tone: 1 });
    parts.push({ kind: 'box', c: [cx + 0.001, fh / 2, d / 2 - ft / 2 - 0.0006], s: [fw - 0.004, fh - 0.004, ft - 0.004], tone: 1, color: PAGES });
    parts.push({ kind: 'plate', c: [cx, fh / 2, d / 2], s: [fw, fh, 0.0008], tone: 1, art: true });
  }
  return parts;
}

/**
 * A plain box, as shaped on its card: its left and right ends cut on a slant (a wedge, a ramp, a trapezoid seen
 * from the front) and its corners rounded. Square ends with rounded corners are a box with every edge rounded;
 * cut ends make it an outline seen from the front, carried back through its depth, with that outline's corners rounded.
 */
export function boxParts(f: Pick<PartsOf, 'size' | 'wedge' | 'corner'>): Part[] {
  const [w, h, d] = f.size, [L, R] = cuts(f), corner = Math.max(0, f.corner ?? 0);
  if (!L && !R) return [{ kind: 'box', c: [0, h / 2, 0], s: [w, h, d], tone: 1, ...(corner > 0 ? { round: Math.min(corner, Math.min(w, h, d) / 2) } : {}) }];
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  let pts: [number, number][] = [
    [x0 + Math.max(0, -L), y0], [x1 - Math.max(0, -R), y0], [x1 - Math.max(0, R), y1], [x0 + Math.max(0, L), y1],
  ];
  // two corners cut to meet make a point (a wedge): keep one of them
  pts = pts.filter((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-4; });
  if (corner > 0) pts = fillet(pts, corner);
  return [{ kind: 'plate', c: [0, h / 2, 0], s: [w, h, d], tone: 1, outline: pts }];
}

/** A box's end cuts, each kept short of the other end (so the top or bottom never goes below nothing). */
export function cuts(f: Pick<PartsOf, 'size' | 'wedge'>): [number, number] {
  const w = f.size[0];
  let [L, R] = f.wedge ?? [0, 0];
  L = Math.max(-w, Math.min(w, L || 0)); R = Math.max(-w, Math.min(w, R || 0));
  // the top (cut by positive ends) and the bottom (by negative ones) each keep a width of 0 or more
  for (const sign of [1, -1]) {
    const a = Math.max(0, sign * L), b = Math.max(0, sign * R);
    if (a + b > w) { const k = w / (a + b); L = sign * L > 0 ? L * k : L; R = sign * R > 0 ? R * k : R; }
  }
  return [Math.round(L * 1e4) / 1e4, Math.round(R * 1e4) / 1e4];
}

/** A polygon with each corner rounded to radius `r` (less where its sides are too short for it). */
export function fillet(pts: [number, number][], r: number, steps = 6): [number, number][] {
  const n = pts.length, out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const u = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], v = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    const th = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    if (th < 1e-3 || th > Math.PI - 1e-3) { out.push(p); continue; }
    const half = Math.tan(th / 2), t = Math.min(r / half, la / 2, lb / 2), rr = t * half;
    const bis = [u[0] + v[0], u[1] + v[1]], bl = Math.hypot(bis[0], bis[1]);
    const cx = p[0] + (bis[0] / bl) * (rr / Math.sin(th / 2)), cy = p[1] + (bis[1] / bl) * (rr / Math.sin(th / 2));
    const s0 = [p[0] + u[0] * t, p[1] + u[1] * t], s1 = [p[0] + v[0] * t, p[1] + v[1] * t];
    let a0 = Math.atan2(s0[1] - cy, s0[0] - cx), a1 = Math.atan2(s1[1] - cy, s1[0] - cx);
    // the short way round
    while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI;
    while (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
    for (let k = 0; k <= steps; k++) { const ang = a0 + ((a1 - a0) * k) / steps; out.push([cx + rr * Math.cos(ang), cy + rr * Math.sin(ang)]); }
  }
  return out;
}
