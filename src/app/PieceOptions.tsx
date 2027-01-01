import { usePlan } from '../store/usePlan';
import { Tip } from './Tips';
import { modelParts, WOODS, type WoodPart } from '../lib/modelParts';
import { SEATS, THROW_STYLES, type ThrowStyle } from '../lib/drape';
import { VENT_DEFAULT, VENTS, type VentKind } from '../lib/vents';
import { isOwn } from '../lib/ownModels';
import { useIkeaModel } from '../scene/ikeaModel';
import { lightParts, modelMaterials } from '../scene/PieceLightRig';
import { LIGHT_COLORS } from '../lib/lamps';
import { Fragment, useMemo, useState } from 'react';
import { PLUSHES, type PlushKind } from '../lib/plushies';
import {
  LIES, SCREEN_SIZES, sizedScreen, RUG_SHAPES, PILES, PILE_HEIGHT, pileOf, GLASS_KINDS, type RugShape, type Pile, type GlassKind, fabricPartsOf, FABRICS, DOORED, doorsOf, drawerRows, maxDoors, PROJECTOR_TILT, PROJECTOR_TILTS, MOTIFS, WEAVES, clothOf, railAt, railReach, RAIL_REACH, type Weave, fabricColor, FAUCETS, FRAME, HANDLED, TOP_HUNG, toggleDoor, type FridgeDoor, FRONTS, setFront, type Front, shelfGrid, shelved, MAX_SHELF_ROWS, MAX_SHELF_COLS, type ShelfLayout, ikeaDrawn, ikeaDoored, HANDLES, HANGS, HANG_PLANTS, type HangPlant, MIRROR_SHAPES, PLANTS, TAPPED, furnitureParts, sofaSeats,
  OUTLETS, ROUTERS, SIGNS, SIGN_SIZE, SWITCHES, plateSize, type OutletKind, type RouterKind, type SignKind, type SwitchKind,
  type FabricPart, type Motif, type Textile, type FaucetStyle, type Furniture, type HandleStyle, type HangStyle, type MirrorShape, type PlantKind,
} from '../lib/furniture';
import { FINISHES, POTS, type Finish } from '../lib/finishes';
import { byName } from '../lib/catalogSearch';
import { PAINTS } from '../lib/paints';
import { NumberField } from './NumberField';
import { rugOutline } from '../lib/rugMask';
import { stickerCut } from '../lib/stickerCut';
import { BOOK_STYLES, type BookStyle } from '../lib/furniture';
import { COLOURS, SurfacePicker } from './WallSurfaceOptions';
import { WALL_LOOKS, type FacedKind } from '../scene/wallTextures';
import { CATALOG, WORKTOPS, frontRowsOf, frontList, frontKinds, setHinge, rowSize, MAX_FRONT_ROWS, MAX_ROW_SIZE, type FrontRow, type Hinge, MAX_PITCH, MAX_ROLL, SPEAKER_SWIVEL, SPEAKER_TILT } from '../lib/furniture';
import { PIECE_LIGHTS, pieceLight, type PieceLight } from '../lib/pieceLight';

type Edit = (patch: Partial<Furniture>) => void;

/** Shrink a picture to at most `max` pixels across, as a JPEG data URL small enough to keep with the plan. */
export async function smallImage(file: File, max = 1024): Promise<{ url: string; aspect: number }> {
  // decode with an <img> (it reads whatever the browser can show), then shrink on a canvas
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = cv.getContext('2d')!;
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); // transparent parts show white, not black
    g.drawImage(img, 0, 0, cv.width, cv.height);
    return { url: cv.toDataURL('image/jpeg', 0.85), aspect: img.naturalHeight / img.naturalWidth };
  } finally {
    URL.revokeObjectURL(src);
  }
}

/** Read a file as a data URL. */
export const dataUrl = (file: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(file); });
/** Biggest GIF kept with the plan, bytes (they're stored as they are, so they keep playing). */
const MAX_GIF = 8 * 1024 * 1024;

/** TVs, monitors and laptops: the screen on or off, and what it shows (a picture, or a GIF that plays). */
function ScreenOptions({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const [busy, setBusy] = useState('');
  const sizes = piece.variant === 'studio' ? undefined : SCREEN_SIZES[piece.shape];
  return (
    <>
      {sizes && (
        <div className="sizes" role="group" aria-label="Screen size">
          {sizes.map((z) => <button key={z.key} className={piece.inches === z.key ? 'active' : ''} aria-pressed={piece.inches === z.key} onClick={() => edit(sizedScreen(piece, z.key))}>{z.label}</button>)}
          {piece.shape === 'tv' && piece.inches && <button onClick={() => edit({ inches: undefined })}>Fit stand</button>}
        </div>
      )}
      <div className="seg seg2" role="group" aria-label="Screen">
        <button className={!piece.screenOn ? 'active' : ''} onClick={() => edit({ screenOn: false })}>Off</button>
        <button className={piece.screenOn ? 'active' : ''} onClick={() => edit({ screenOn: true })}>On</button>
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <label className="pill filepick">
          {piece.media ? 'Change what it shows' : 'Show a GIF or picture'}
          <input type="file" accept="image/gif,image/*" hidden onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try {
              if (file.type === 'image/gif') {
                if (file.size > MAX_GIF) return setBusy(`That GIF is ${(file.size / 1048576).toFixed(1)} MB: choose one under 8 MB.`);
                edit({ media: await dataUrl(file), screenOn: true });
              } else {
                edit({ media: (await smallImage(file, 1280)).url, screenOn: true });
              }
              setBusy('');
            } catch {
              setBusy('Could not read that file. Try a GIF, JPEG or PNG.');
            }
          }} />
        </label>
        {piece.media && <button className="link" onClick={() => edit({ media: undefined })}>Plain screen</button>}
      </div>
      {busy && <p className="note">{busy}</p>}
      <Tip>{piece.shape === 'projector' ? 'The picture is thrown onto the wall.' : 'A lit screen glows and lights what\'s in front of it.'} GIFs play.</Tip>
    </>
  );
}

/** Mirrors and pictures: outline, frame width (or none), and the picture itself. */
function FrameOptions({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const [busy, setBusy] = useState('');
  const fw = piece.frame ?? FRAME;
  return (
    <>
      {piece.shape === 'mirror' && (
        <div className="seg seg3" role="group" aria-label="Mirror shape" style={{ marginTop: 8 }}>
          {(Object.keys(MIRROR_SHAPES) as MirrorShape[]).map((k) => (
            <button key={k} className={(piece.variant ?? 'rect') === k ? 'active' : ''} onClick={() => edit(k === 'circle' ? { variant: k, size: [Math.min(piece.size[0], piece.size[1]), Math.min(piece.size[0], piece.size[1]), piece.size[2]] } : { variant: k })}>{MIRROR_SHAPES[k]}</button>
          ))}
        </div>
      )}
      <div className="row" style={{ marginTop: 8, alignItems: 'flex-end' }}>
        <NumberField label="Frame" value={fw} min={0} onCommit={(v) => edit({ frame: Math.max(0, Math.min(0.2, v)) })} />
        <label className="row" style={{ gap: 4 }}>
          <input type="checkbox" checked={fw === 0} onChange={(e) => edit({ frame: e.target.checked ? 0 : FRAME })} /> {piece.shape === 'mirror' ? 'Frameless' : 'No frame (canvas or poster)'}
        </label>
      </div>
      {piece.shape === 'picture' && (
        <div className="row" style={{ marginTop: 8 }}>
          <label className="pill filepick">
            {piece.art ? 'Change picture' : 'Upload a picture'}
            <input type="file" accept="image/*" hidden onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setBusy('Reading…');
              try {
                const { url: art, aspect } = await smallImage(file);
                // keep the frame's width; its height follows the picture's shape
                const fwm = piece.frame ?? FRAME, inner = piece.size[0] - 2 * fwm;
                const h = Math.round((inner * aspect + 2 * fwm) * 100) / 100;
                edit({ art, size: [piece.size[0], Math.max(0.1, h), piece.size[2]] });
                setBusy('');
              } catch {
                setBusy('Could not read that picture. Try a JPEG or PNG.');
              }
            }} />
          </label>
          {piece.art && <button className="link" onClick={() => edit({ art: undefined })}>Use the sample painting</button>}
        </div>
      )}
      {busy && <p className="note">{busy}</p>}
      <Tip>The colour and finish above are the frame's{piece.shape === 'mirror' ? ' (wood, metal, brass…)' : ''}. Width and height are in Size.</Tip>
    </>
  );
}

/**
 * A die-cut sticker from a picture, at most 640 px: cut round the shape in it (a see-through or plain background is
 * left out) with a white edge, as a PNG that's see-through outside it. `aspect` is its height over its width.
 */
export function cutSticker(img: HTMLImageElement): { art: string; aspect: number } {
  const k = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight));
  const W = Math.max(1, Math.round(img.naturalWidth * k)), H = Math.max(1, Math.round(img.naturalHeight * k));
  const m = Math.max(4, Math.round(Math.max(W, H) * 0.035)), pw = W + 4 * m, ph = H + 4 * m;
  const cv = document.createElement('canvas');
  cv.width = pw; cv.height = ph;
  const g = cv.getContext('2d')!;
  g.drawImage(img, 2 * m, 2 * m, W, H);
  // pad with the picture's own edge colour when it has no see-through parts, so its background is still found
  const px = g.getImageData(0, 0, pw, ph).data;
  let clear = 0;
  for (let y = 2 * m; y < 2 * m + H; y++) for (let x = 2 * m; x < 2 * m + W; x++) if (px[(y * pw + x) * 4 + 3] < 128) clear++;
  if (clear < W * H * 0.02) {
    g.fillStyle = `rgb(${px[((2 * m) * pw + 2 * m) * 4]},${px[((2 * m) * pw + 2 * m) * 4 + 1]},${px[((2 * m) * pw + 2 * m) * 4 + 2]})`;
    g.fillRect(0, 0, pw, ph);
    g.drawImage(img, 2 * m, 2 * m, W, H);
  }
  const cut = stickerCut(g.getImageData(0, 0, pw, ph).data, pw, ph, m);
  const out = document.createElement('canvas');
  out.width = cut.w; out.height = cut.h;
  out.getContext('2d')!.putImageData(new ImageData(cut.px, cut.w, cut.h), 0, 0);
  return { art: out.toDataURL('image/png'), aspect: cut.h / cut.w };
}

/** Die-cut stickers: the picture, cut round its shape with a white edge. */
function StickerOptions({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const [busy, setBusy] = useState('');
  return (
    <>
      <div className="row" style={{ marginTop: 8 }}>
        <label className="pill filepick">
          {piece.art ? 'Change picture' : 'Upload a picture'}
          <input type="file" accept="image/*" hidden onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setBusy('Cutting it out…');
            const url = URL.createObjectURL(file);
            try {
              const { art, aspect } = cutSticker(await loadImage(url));
              // keep its width; its height follows the shape
              edit({ art, size: [piece.size[0], Math.max(0.02, Math.round(piece.size[0] * aspect * 1000) / 1000), piece.size[2]] });
              setBusy('');
            } catch {
              setBusy('Could not read that picture. Try a PNG or JPEG.');
            } finally {
              URL.revokeObjectURL(url);
            }
          }} />
        </label>
        {piece.art && <button className="link" onClick={() => edit({ art: undefined })}>Use the sample</button>}
      </div>
      {busy ? <p className="note">{busy}</p> : <Tip>It’s cut round the shape in the picture, with a white edge: a PNG with a see-through background works best; on a plain background, the background is cut away. Its width is in Size.</Tip>}
    </>
  );
}

/** Books: one, a stack or a row, how many, and a print for the dust jacket. */
function BookOptions({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const [busy, setBusy] = useState('');
  const style = (piece.variant as BookStyle | undefined) ?? 'single';
  const like = (k: BookStyle) => CATALOG.find((c) => c.shape === 'book' && c.variant === k);
  return (
    <>
      <Seg<BookStyle> label="Books" value={style} options={BOOK_STYLES} onPick={(k) => {
        const c = like(k);
        edit({ variant: k, ...(c ? { size: [...c.size] as [number, number, number], books: c.books } : {}) });
      }} />
      {style !== 'single' && (
        <div className="row" style={{ marginTop: 6, alignItems: 'flex-end' }}>
          <NumberField label="How many" value={piece.books ?? (style === 'row' ? 8 : 4)} kind="plain" unit="books" decimals={0} min={2} max={style === 'row' ? 30 : 8} step={1} onCommit={(v) => edit({ books: Math.round(Math.max(2, Math.min(style === 'row' ? 30 : 8, v))) })} />
        </div>
      )}
      <div className="row" style={{ marginTop: 8 }}>
        <label className="pill filepick">
          {piece.art ? 'Change dust jacket' : 'Add a dust jacket print'}
          <input type="file" accept="image/*" hidden onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setBusy('Reading…');
            try {
              const { url: art, aspect } = await smallImage(file);
              // one book lying flat takes the cover's shape (its width kept); stacks and rows keep their size
              edit(style === 'single' ? { art, size: [piece.size[0], piece.size[1], Math.max(0.08, Math.round(piece.size[0] * aspect * 1000) / 1000)] } : { art });
              setBusy('');
            } catch {
              setBusy('Could not read that picture. Try a JPEG or PNG.');
            }
          }} />
        </label>
        {piece.art && <button className="link" onClick={() => edit({ art: undefined })}>Plain jacket</button>}
      </div>
      {busy ? <p className="note">{busy}</p> : <Tip>{style === 'single' ? 'The print wraps its cover (a photo of the book\'s front works well); the colour above is its spine and edges.' : style === 'stack' ? 'The print goes on the top book; the colour above is the top book\'s. The others get colours of their own.' : 'With a print, the last book stands face out, showing it. The colour above is the first book\'s.'}</Tip>}
    </>
  );
}

/** A board on the wall: what it's faced with, and its frame (the colour above). */
function BoardOptions({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const look = piece.surface ?? { kind: 'cork' as const };
  return (
    <>
      <div className="seglabel">Faced with</div>
      <SurfacePicker colour={false} look={look} onChange={(l) => edit({ surface: l.kind === 'paint' ? { kind: 'concrete', color: '#f2f1ec', pattern: 'smooth' } : l })} />
      <div className="row" style={{ marginTop: 8, alignItems: 'flex-end' }}>
        <NumberField label="Frame" value={piece.frame ?? 0} min={0} onCommit={(v) => edit({ frame: Math.max(0, Math.min(0.1, v)) })} />
      </div>
      {(piece.frame ?? 0) > 0 && <TrimColour label="Frame colour" piece={piece} edit={edit} />}
      <Tip>A flat board for the wall: cork for a bulletin board, pegboard, brick, tile or wood for a feature panel. The colour above is its face.</Tip>
    </>
  );
}

/**
 * A piece covered in a material, as a wall can be: plywood, shiplap, wallpaper (a picture tiled over it), stone,
 * brick, tile, concrete, wood, pegboard or cork, at its real size over every face. Its textiles, glass, screens
 * and chrome stay as they are.
 */
function CoverOptions({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const on = !!piece.surface;
  return (
    <>
      <Seg<string> label="Covered in" value={on ? 'yes' : 'no'} options={{ no: 'Its finish', yes: 'A material' }}
        onPick={(k) => edit({ surface: k === 'yes' ? piece.surface ?? { kind: 'plywood' } : undefined })} />
      {on && (
        <>
          <SurfacePicker colour={false} look={piece.surface!} onChange={(l) => edit({ surface: l.kind === 'paint' ? undefined : l })} />
          {furnitureParts(piece).some((q) => !q.surface) && <TrimColour label="Cushions and trim" piece={piece} edit={edit} />}
          <Tip>Covers the whole piece, at the material’s real size: plywood, shiplap, wallpaper (a picture you upload, tiled), stone, brick and the rest. Cushions, glass, screens and chrome keep their own look. Paint takes it off again.</Tip>
        </>
      )}
    </>
  );
}

type EndCut = 'square' | 'top' | 'bottom';
/**
 * A plain box's shape: each end square or cut on a slant (from the top or the bottom corner, as far in as asked),
 * and its corners square or rounded.
 */
function BoxShapeOptions({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const [L, R] = piece.wedge ?? [0, 0], w = piece.size[0], h = piece.size[1];
  const kindOf = (v: number): EndCut => (v > 0 ? 'top' : v < 0 ? 'bottom' : 'square');
  const setEnd = (i: 0 | 1, v: number) => {
    const next: [number, number] = i ? [L, v] : [v, R];
    edit({ wedge: next[0] || next[1] ? next : undefined });
  };
  const end = (i: 0 | 1, label: string) => {
    const v = i ? R : L, k = kindOf(v), run = Math.abs(v) || Math.min(h, w / 2);
    return (
      <>
        <Seg<EndCut> label={label} value={k} options={{ square: 'Square', top: 'Cut at top', bottom: 'Cut at bottom' }}
          onPick={(x) => setEnd(i, x === 'square' ? 0 : (x === 'top' ? 1 : -1) * run)} />
        {k !== 'square' && (
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <NumberField label="Cut in" value={Math.abs(v)} min={0.01} onCommit={(x) => setEnd(i, Math.sign(v) * Math.max(0.01, Math.min(w, x)))} />
          </div>
        )}
      </>
    );
  };
  const corner = piece.corner ?? 0;
  return (
    <>
      {end(0, 'Left end')}
      {end(1, 'Right end')}
      <Seg<string> label="Corners" value={corner > 0 ? 'round' : 'square'} options={{ square: 'Square', round: 'Rounded' }}
        onPick={(x) => edit({ corner: x === 'round' ? Math.round(Math.min(0.05, Math.min(...piece.size) / 4) * 1000) / 1000 || 0.01 : undefined })} />
      {corner > 0 && (
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <NumberField label="Corner radius" value={corner} min={0.002} onCommit={(x) => edit({ corner: Math.max(0.002, Math.min(Math.min(...piece.size) / 2, x)) })} />
        </div>
      )}
      <Tip>Cut an end on a slant for a wedge, a ramp or a mitred end: from the top corner or the bottom one, as far in as you like. Cut one end all the way across for a wedge. Rounded corners soften every edge (with cut ends, the corners of the shape seen from the front).</Tip>
    </>
  );
}

/** Tip a piece forward or back: a slider like Turn's, right under how it stands. A wall speaker tips on its bracket. */
function Tilt({ piece, edit }: { piece: Furniture; edit: Edit; compact?: boolean }) {
  const own = piece.shape === 'speaker', max = own ? SPEAKER_TILT : MAX_PITCH, deg = Math.round(piece.pitch ?? 0);
  const to = (v: number) => { const d = Math.max(-max, Math.min(max, Math.round(v))); edit({ pitch: d || undefined }); };
  return (
    <>
      <div className="row" style={{ marginTop: 10 }}>
        <label htmlFor={'tilt' + piece.id}>Tilt</label>
        <input id={'tilt' + piece.id} type="range" min={-max} max={max} step={1} value={deg} onChange={(e) => to(+e.target.value)} />
        <input type="number" className="deg" aria-label="Tilt, degrees" min={-max} max={max} value={deg} onChange={(e) => to(+e.target.value)} />
      </div>
      <div className="btnrow">
        <button className="pill" onClick={() => to(deg - 5)}>Back 5°</button>
        <button className="pill" onClick={() => to(deg + 5)}>Forward 5°</button>
        <button className="pill" onClick={() => to(0)}>Level</button>
      </div>
      <Tip>{own ? 'The speaker tips on its bracket’s hinge: forward to face down into the room, back to face up.' : 'Forward tips its top towards its front, back the other way. On the floor it rocks on the bottom edge it tips onto; on a wall, the edge against the wall stays put.'}</Tip>
      {own && <Swivel piece={piece} edit={edit} />}
    </>
  );
}

/** A wall speaker turned left or right on its bracket's swivel, to aim it at where you sit. */
function Swivel({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const deg = Math.round(piece.swivel ?? 0);
  const to = (v: number) => { const d = Math.max(-SPEAKER_SWIVEL, Math.min(SPEAKER_SWIVEL, Math.round(v))); edit({ swivel: d || undefined }); };
  return (
    <>
      <div className="row" style={{ marginTop: 10 }}>
        <label htmlFor={'swivel' + piece.id}>Swivel</label>
        <input id={'swivel' + piece.id} type="range" min={-SPEAKER_SWIVEL} max={SPEAKER_SWIVEL} step={1} value={-deg} onChange={(e) => to(-e.target.value)} />
        <input type="number" className="deg" aria-label="Swivel, degrees" min={-SPEAKER_SWIVEL} max={SPEAKER_SWIVEL} value={deg} onChange={(e) => to(+e.target.value)} />
      </div>
      <div className="btnrow">
        <button className="pill" onClick={() => to(deg + 5)}>Left 5°</button>
        <button className="pill" onClick={() => to(deg - 5)}>Right 5°</button>
        <button className="pill" onClick={() => to(0)}>Straight</button>
      </div>
      <Tip>The speaker turns on its bracket, side to side, up to {SPEAKER_SWIVEL}° either way (left and right as you face it).</Tip>
    </>
  );
}

/** Rolled about its front-to-back axis: on its left or right side at a quarter turn, upside down at a half. */
function Roll({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const deg = Math.round(piece.roll ?? 0);
  const to = (v: number) => { const d = ((((Math.round(v) + 180) % 360) + 360) % 360) - 180; edit({ roll: d || undefined }); };
  return (
    <>
      <div className="row" style={{ marginTop: 10 }}>
        <label htmlFor={'roll' + piece.id}>Roll</label>
        <input id={'roll' + piece.id} type="range" min={-MAX_ROLL} max={MAX_ROLL} step={1} value={deg} onChange={(e) => to(+e.target.value)} />
        <input type="number" className="deg" aria-label="Roll, degrees" min={-MAX_ROLL} max={MAX_ROLL} value={deg} onChange={(e) => to(+e.target.value)} />
      </div>
      <div className="btnrow">
        <button className="pill" onClick={() => to(deg - 90)}>↺ 90°</button>
        <button className="pill" onClick={() => to(deg + 90)}>↻ 90°</button>
        <button className={'pill' + (Math.abs(deg) === 180 ? ' active' : '')} onClick={() => to(Math.abs(deg) === 180 ? 0 : 180)}>Upside down</button>
        {deg !== 0 && <button className="pill" onClick={() => to(0)}>Upright</button>}
      </div>
      <Tip>Turns it about the line from its front to its back: ↻ tips its top to its right as you face it, 180° stands it on its head. With Turn (round the floor) and Tilt (forward and back), it can face any way. It stays on the floor, or on what it's set on.</Tip>
    </>
  );
}

/** How far a wall rail's bar stands out from the wall: its brackets lengthen, and its back stays on the wall. */
function RailReach({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const cm = Math.round(railReach(piece) * 100);
  const to = (v: number) => edit(railAt(piece, v / 100));
  return (
    <>
      <div className="row" style={{ marginTop: 10 }}>
        <label htmlFor={'reach' + piece.id}>Out from wall</label>
        <input id={'reach' + piece.id} type="range" min={RAIL_REACH.min * 100} max={RAIL_REACH.max * 100} step={1} value={cm} onChange={(e) => to(+e.target.value)} />
        <input type="number" className="deg" aria-label="Rail out from the wall, cm" min={RAIL_REACH.min * 100} max={RAIL_REACH.max * 100} value={cm} onChange={(e) => to(+e.target.value)} />
      </div>
      <Tip>How far the bar stands out from the wall, in cm, to its middle. The brackets lengthen to reach it.</Tip>
    </>
  );
}

/** Load a picture (a file or a data URL) as an image. */
async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/**
 * A rug's picture, at most 1024 px: the picture itself (on white), and when `cut`, cropped to the rug's outline
 * in it with that outline as a mask. `aspect` is the kept picture's height over its width.
 */
export function cutRug(img: HTMLImageElement, cut: boolean): { art: string; mask?: string; aspect: number } {
  const k = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
  const W = Math.max(1, Math.round(img.naturalWidth * k)), H = Math.max(1, Math.round(img.naturalHeight * k));
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  g.drawImage(img, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H).data;
  const found = cut ? rugOutline(px, W, H) : undefined, mask = found?.mask;
  const [x0, y0, x1, y1] = found?.box ?? [0, 0, W, H];
  const cw = x1 - x0, chh = y1 - y0;
  const out = document.createElement('canvas');
  out.width = cw; out.height = chh;
  const o = out.getContext('2d')!;
  o.fillStyle = '#ffffff'; o.fillRect(0, 0, cw, chh);
  o.drawImage(cv, x0, y0, cw, chh, 0, 0, cw, chh);
  const art = out.toDataURL('image/jpeg', 0.85);
  let maskUrl: string | undefined;
  if (mask) {
    const m = document.createElement('canvas');
    m.width = cw; m.height = chh;
    const mg = m.getContext('2d')!, im = mg.createImageData(cw, chh);
    for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) {
      const i = (y * cw + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
      im.data[i + 3] = mask[(y + y0) * W + x + x0] ? 255 : 0;
    }
    mg.putImageData(im, 0, 0);
    maskUrl = m.toDataURL('image/png');
  }
  return { art, mask: maskUrl, aspect: chh / cw };
}

/** Rugs: shape (rectangle, round, or cut to a picture's outline), the pile, and a picture woven through it. */
function RugOptions({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const [busy, setBusy] = useState('');
  const shape = (piece.variant as RugShape | undefined) ?? 'rect', pile = pileOf(piece);
  const r2 = (x: number) => Math.round(x * 100) / 100;
  /** take a picture (cut to its outline when the rug is custom), the rug's depth following the picture's shape */
  const usePicture = async (src: string, cut: boolean, then: Partial<Furniture> = {}) => {
    setBusy('Reading…');
    try {
      const { art, mask, aspect } = cutRug(await loadImage(src), cut);
      edit({ art, mask, size: [piece.size[0], piece.size[1], r2(Math.max(0.2, piece.size[0] * aspect))], ...then });
      setBusy('');
    } catch {
      setBusy('Could not read that picture. Try a JPEG or PNG.');
    }
  };
  return (
    <>
      <Seg<RugShape> label="Shape" value={shape} options={RUG_SHAPES} onPick={(k) => {
        if (k === 'circle') return edit({ variant: k, size: [piece.size[0], piece.size[1], piece.size[0]] });
        if (k === 'custom') {
          if (!piece.art) return setBusy('Add a picture first: the rug takes the outline of what’s in it.');
          return void usePicture(piece.art, true, { variant: 'custom' });
        }
        edit({ variant: k, mask: undefined });
      }} />
      <Seg<Pile> label="Pile" value={pile} options={PILES} onPick={(k) => edit({ pile: k, size: [piece.size[0], PILE_HEIGHT[k], piece.size[2]] })} />
      <div className="row" style={{ marginTop: 8 }}>
        <label className="pill filepick">
          {piece.art ? 'Change picture' : 'Weave in a picture'}
          <input type="file" accept="image/*" hidden onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            const url = URL.createObjectURL(file);
            try { await usePicture(url, shape === 'custom'); } finally { URL.revokeObjectURL(url); }
          }} />
        </label>
        {piece.art && <button className="link" onClick={() => edit({ art: undefined, mask: undefined, ...(shape === 'custom' ? { variant: 'rect' as const } : {}) })}>Plain rug</button>}
      </div>
      {busy ? <p className="note">{busy}</p> : <Tip>The picture runs through the yarn{pile === 'high' ? ', as a deep shag' : ''}. <b>From picture</b> cuts the rug to the shape in the picture (a see-through or plain background is left out). Use <b>Runner</b> in the catalogue for a long narrow one.</Tip>}
    </>
  );
}

/** Glass panels: clear or frosted, a frame (or frameless with clamps). */
function GlassOptions({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const fw = piece.frame ?? FRAME;
  return (
    <>
      <Seg<GlassKind> label="Glass" value={(piece.variant as GlassKind | undefined) ?? 'clear'} options={GLASS_KINDS} onPick={(k) => edit({ variant: k })} />
      <div className="row" style={{ marginTop: 8, alignItems: 'flex-end' }}>
        <NumberField label="Frame" value={fw} min={0} onCommit={(v) => edit({ frame: Math.max(0, Math.min(0.1, v)) })} />
        <label className="row" style={{ gap: 4 }}>
          <input type="checkbox" checked={fw === 0} onChange={(e) => edit({ frame: e.target.checked ? 0 : 0.025 })} /> Frameless
        </label>
      </div>
    </>
  );
}

/** Buttons for one choice among a few, with the chosen one lit. */
/** A count to step up or down, with Auto (unset) to go back to what the piece's size gives. */
function Stepper({ label, value, min, max, auto, onSet }: { label: string; value: number; min: number; max: number; auto?: boolean; onSet: (n: number | undefined) => void }) {
  return (
    <>
      <div className="seglabel">{label}</div>
      <div className="row stepper" role="group" aria-label={label}>
        <button className="pill" aria-label={`Fewer: ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onSet(value - 1)}>−</button>
        <output aria-live="polite" style={{ minWidth: '2.2em', textAlign: 'center' }}>{value}</output>
        <button className="pill" aria-label={`More: ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onSet(value + 1)}>+</button>
        {auto !== undefined && <button className={'pill' + (auto ? ' active' : '')} aria-pressed={auto} onClick={() => onSet(undefined)} title="As many as its width gives">Auto</button>}
      </div>
    </>
  );
}

export function Seg<K extends string>({ label, value, options, onPick }: { label: string; value: K; options: Record<K, string>; onPick: (k: K) => void }) {
  const keys = Object.keys(options) as K[];
  return (
    <>
      <div className="seglabel">{label}</div>
      <div className={'seg seg' + keys.length} role="group" aria-label={label}>
        {keys.map((k) => <button key={k} className={value === k ? 'active' : ''} aria-pressed={value === k} onClick={() => onPick(k)}>{options[k]}</button>)}
      </div>
    </>
  );
}

/**
 * Everything about a piece that can be changed, for the Furniture panel and for the card beside a piece in 3D:
 * its size and height off the floor, colour and finish, and what its kind offers (the plant and its pot, a
 * mirror's shape and frame, a screen or a humidifier switched on, seats, the tap, the handles, what hangs on a rail).
 * `compact` leaves out the longer notes.
 */
/** A lamp's switch, and (IKEA's lamps) what kind of light it throws, in case its product name misleads. */
function LightOptions({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const kind = pieceLight(piece);
  const m = useIkeaModel(piece.ikea);
  // any 3D model can be made to give light: a lamp, a grow light, a sign, a lit-up toy
  if (!kind && !piece.ikea) return null;
  const parts = m ? modelMaterials(m) : [], glowing = piece.glowParts ?? [];
  return (
    <>
      {piece.ikea && (
        <>
          <div className="seglabel">Gives light</div>
          <select aria-label="Gives light" value={kind ?? ''} onChange={(e) => {
            const k = e.target.value as PieceLight | '';
            if (!k) return edit({ light: undefined, screenOn: undefined, glowParts: undefined, lightColor: undefined });
            // made a light: on, glowing from the parts that look like they give it (picked below to change)
            edit({ light: k, screenOn: true, ...(!piece.glowParts && m ? { glowParts: lightParts(m).length ? lightParts(m) : undefined } : {}) });
          }}>
            {(piece.shape !== 'lamp' || isOwn(piece.ikea)) && <option value="">No light</option>}
            {(Object.keys(PIECE_LIGHTS) as PieceLight[]).map((k) => <option key={k} value={k}>{PIECE_LIGHTS[k].label.split(':')[0]}</option>)}
          </select>
        </>
      )}
      {kind && <Seg label="Light" value={piece.screenOn ? 'on' : 'off'} options={{ off: 'Off', on: 'On' }} onPick={(k) => edit({ screenOn: k === 'on' })} />}
      {kind && piece.ikea && parts.length > 1 && (
        <>
          <div className="seglabel">Glows from</div>
          <div className="chips">
            {parts.map((n) => {
              const on = glowing.includes(n);
              return <button key={n} className="chip" aria-pressed={on} title={on ? 'Glows while it\'s on: tap to stop' : 'Tap to make it glow and give the light'} onClick={() => {
                const next = on ? glowing.filter((x) => x !== n) : [...glowing, n];
                edit({ glowParts: next.length ? next : undefined });
              }}>{n}</button>;
            })}
          </div>
        </>
      )}
      {kind && piece.ikea && (
        <>
          <div className="seglabel">Light colour</div>
          <div className="swatches">
            <button className={'sw' + (!piece.lightColor ? ' active' : '')} style={{ background: '#ffe2b8' }} title="Warm white (or its own)" aria-label="Warm white light" onClick={() => edit({ lightColor: undefined })} />
            {[['Daylight', '#f4f7ff'], ...LIGHT_COLORS].map(([name, c]) => (
              <button key={c} className={'sw' + (piece.lightColor === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={`${name} light`} onClick={() => edit({ lightColor: c })} />
            ))}
            <label className="sw custom" title="Any colour"><input type="color" aria-label="Light colour" value={piece.lightColor ?? '#ffe2b8'} onChange={(e) => edit({ lightColor: e.target.value })} /></label>
          </div>
        </>
      )}
      {kind && <Tip>{PIECE_LIGHTS[kind].label}.{piece.ikea ? ' The light comes from the parts picked under Glows from (none: from where its kind puts it).' : ''} Pick it to see its beams.</Tip>}
    </>
  );
}

/** An LED matrix sign: on or off, what it says, in what colours, and whether it scrolls. */
function LedSignOptions({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const rainbow = !piece.ledColor || piece.ledColor === 'rainbow';
  return (
    <>
      <Seg label="Sign" value={piece.screenOn ? 'on' : 'off'} options={{ off: 'Off', on: 'On' }} onPick={(k) => edit({ screenOn: k === 'on' })} />
      <div className="seglabel">Says</div>
      <input type="text" aria-label="What the sign says" maxLength={80} defaultValue={piece.ledText ?? 'HELLO'} key={piece.id}
        onChange={(e) => edit({ ledText: e.target.value })} />
      <div className="row" style={{ marginTop: 6, alignItems: 'flex-end' }}>
        <Seg label="Colours" value={rainbow ? 'rainbow' : 'one'} options={{ rainbow: 'Rainbow', one: 'One colour' }} onPick={(k) => edit({ ledColor: k === 'rainbow' ? undefined : piece.ledColor && piece.ledColor !== 'rainbow' ? piece.ledColor : '#ff3b30' })} />
        {!rainbow && <input type="color" aria-label="Sign colour" value={piece.ledColor} onChange={(e) => edit({ ledColor: e.target.value })} />}
      </div>
      <Seg label="Text" value={piece.ledScroll ? 'scroll' : 'still'} options={{ still: 'Still', scroll: 'Scrolls' }} onPick={(k) => edit({ ledScroll: k === 'scroll' })} />
      <Tip>96 × 16 lights. Words too long to fit scroll by themselves.</Tip>
    </>
  );
}

export function PieceOptions({ piece, edit, compact }: { piece: Furniture; edit: Edit; compact?: boolean }) {
  // a throw blanket on a bed lies across its foot (there's no back or arm to put it over)
  const onSeat = usePlan((st) => !!piece.on && SEATS.includes(st.plan?.furniture?.find((x) => x.id === piece.on)?.shape ?? ''));
  const onBed = usePlan((st) => !!piece.on && st.plan?.furniture?.find((x) => x.id === piece.on)?.shape === 'bed');
  const screen = piece.shape !== 'ledsign' && furnitureParts(piece).some((p) => p.screen), handles = piece.variant === 'beverage' ? undefined : HANDLED[piece.shape];
  // a faced board or covered piece: the Colour section colours its material, the rest gets its own row
  const facing = piece.surface ?? (piece.shape === 'board' ? { kind: 'cork' as const } : undefined);
  const faced = facing && facing.kind !== 'paint' && piece.shape !== 'rug' && piece.shape !== 'throw' ? (facing.kind as FacedKind) : undefined;
  // an IKEA product is IKEA's own model in its own colours and materials: only its size and place change
  if (piece.ikea) return (
    <div className="pieceopts">
      <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
        {(['Width', 'Height', 'Depth'] as const).map((l, i) => (
          <NumberField key={l} label={l} value={piece.size[i]} min={0.01} onCommit={(v) => edit({ size: piece.size.map((x, k) => (k === i ? v : x)) as Furniture['size'], ...(piece.shape !== 'tv' ? { inches: undefined } : {}) })} />
        ))}
        <NumberField label="Off floor" value={piece.lift ?? 0} min={0} onCommit={(v) => edit({ lift: v || undefined })} />
        {piece.tinted && <label className="num">Colour<input type="color" aria-label="Colour" value={piece.color} onChange={(e) => edit({ color: e.target.value })} /></label>}
      </div>
      <LightOptions piece={piece} edit={edit} />
      {modelParts(piece.ikea) && <ModelPartOptions piece={piece} edit={edit} compact={compact} />}
      {!isOwn(piece.ikea) && ikeaDoored(piece) && (
        <>
          <Seg<"model" | "drawn"> label="Doors" value="model" options={{ model: "IKEA's model", drawn: 'Drawn, doors open' }} onPick={(k) => k === 'drawn' && edit(ikeaDrawn(piece, true))} />
          <Tip>IKEA's model has its doors built in. Drawn simply, at the same size, each door can stand open or come off to show the shelves.</Tip>
        </>
      )}
      {piece.shape !== 'rug' && (
        <>
          <div className="seglabel">Stands</div>
          <div className="seg seg3" role="group" aria-label="Stands">
            {LIES.map(([k, l]) => <button key={l} className={piece.lie === k ? 'active' : ''} aria-pressed={piece.lie === k} onClick={() => edit({ lie: k })}>{l}</button>)}
          </div>
          {piece.lie && <Tip>Width, height and depth stay as it's made: {piece.lie === 'side' ? 'its height now runs along the floor' : 'its height now runs back from its front, which faces up'}.</Tip>}
          <Tilt piece={piece} edit={edit} compact={compact} />
          <Roll piece={piece} edit={edit} />
        </>
      )}
      <Tip>{piece.tinted ? 'A model in one colour: pick any. A different size stretches it.' : isOwn(piece.ikea) ? 'Your own model, in its own colours and materials. A different size stretches it; if it lies the wrong way, use Stands.' : "IKEA's own model, in its own colours and materials. A different size stretches it."}</Tip>
      {piece.url && <p className="note"><a href={piece.url} target="_blank" rel="noreferrer noopener">Product page ↗</a></p>}
    </div>
  );
  return (
    <div className="pieceopts">
      <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
        {(['Width', 'Height', 'Depth'] as const).map((l, i) => (
          <NumberField key={l} label={l} value={piece.size[i]} min={0.01} onCommit={(v) => edit({ size: piece.size.map((x, k) => (k === i ? v : x)) as Furniture['size'], ...(piece.shape !== 'tv' ? { inches: undefined } : {}) })} />
        ))}
        <NumberField label="Off floor" value={piece.lift ?? 0} min={0} onCommit={(v) => edit({ lift: v || undefined })} />
      </div>
      {piece.shape !== 'rug' && (
        <>
          <div className="seglabel">Stands</div>
          <div className="seg seg3" role="group" aria-label="Stands">
            {LIES.map(([k, l]) => <button key={l} className={piece.lie === k ? 'active' : ''} aria-pressed={piece.lie === k} onClick={() => edit({ lie: k })}>{l}</button>)}
          </div>
          {piece.lie && <Tip>Width, height and depth stay as it's made: {piece.lie === 'side' ? 'its height now runs along the floor' : 'its height now runs back from its front, which faces up'}.</Tip>}
          <Tilt piece={piece} edit={edit} compact={compact} />
          <Roll piece={piece} edit={edit} />
        </>
      )}
      {faced ? (
        COLOURS[faced].length > 0 && (
          <>
            <div className="seglabel">Colour</div>
            <div className="swatches">
              {COLOURS[faced].map(([name, c]) => <button key={c} className={'sw' + ((facing!.color ?? WALL_LOOKS[faced].color) === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={`${name} (furniture)`} onClick={() => edit({ surface: { ...facing!, color: c } })} />)}
              <label className="sw custom" title="Any colour"><input type="color" aria-label="Furniture colour" value={facing!.color ?? WALL_LOOKS[faced].color} onChange={(e) => edit({ surface: { ...facing!, color: e.target.value } })} /></label>
            </div>
          </>
        )
      ) : (
        <>
          <div className="seglabel">Colour</div>
          <div className="swatches">
            {PAINTS.map(([name, c]) => (
              <button key={c} className={'sw' + (piece.color === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={`${name} (furniture)`} onClick={() => edit({ color: c })} />
            ))}
            <label className="sw custom" title="Any colour"><input type="color" aria-label="Furniture colour" value={piece.color} onChange={(e) => edit({ color: e.target.value })} /></label>
          </div>
        </>
      )}
      {!faced && <>
      <div className="seglabel">Finish{piece.finish || compact ? '' : ' (frame, legs, tops and doors)'}</div>
      <div className="swatches">
        <button className={'sw fin' + (!piece.finish ? ' active' : '')} style={{ background: piece.color }} title="Its colour" aria-label="No finish: its colour" onClick={() => edit({ finish: undefined })}>∅</button>
        {(Object.keys(FINISHES) as Finish[]).map((k) => (
          <button key={k} className={'sw fin fin-' + k + (piece.finish === k ? ' active' : '')} style={{ background: FINISHES[k].base }} title={FINISHES[k].label} aria-label={`${FINISHES[k].label} finish`} onClick={() => edit({ finish: k })} />
        ))}
      </div>
      {piece.finish && <Tip>{FINISHES[piece.finish].label}. Cushions and upholstery keep the colour above.</Tip>}
      </>}
      {piece.shape !== 'board' && piece.shape !== 'rug' && piece.shape !== 'throw' && <CoverOptions piece={piece} edit={edit} />}
      {WORKTOPS.includes(piece.shape) && <Countertop piece={piece} edit={edit} />}
      {piece.shape === 'plant' && (
        <>
          <div className="seglabel">Plant</div>
          <select aria-label="Plant" value={piece.variant ?? 'bush'} onChange={(e) => edit({ variant: e.target.value as PlantKind })}>
            {(Object.keys(PLANTS) as PlantKind[]).sort((a, b) => byName(PLANTS[a], PLANTS[b])).map((k) => <option key={k} value={k}>{PLANTS[k]}</option>)}
          </select>
          <SecondColour label="Pot" piece={piece} edit={edit} />
        </>
      )}
      {(piece.shape === 'mirror' || piece.shape === 'picture') && <FrameOptions piece={piece} edit={edit} />}
      {piece.shape === 'rug' && <RugOptions piece={piece} edit={edit} />}
      {piece.shape === 'glasspanel' && <GlassOptions piece={piece} edit={edit} />}
      {piece.shape === 'wallshelf' && (
        <Seg label="Style" value={piece.variant === 'floating' ? 'floating' : piece.variant === 'channel' ? 'channel' : 'brackets'} options={{ brackets: 'Brackets', floating: 'Floating', channel: 'C-shaped' }}
          onPick={(k) => edit({ variant: k === 'brackets' ? undefined : k })} />
      )}
      {piece.shape === 'sign' && (
        <>
          <div className="seglabel">Sign</div>
          <select aria-label="Sign" value={piece.variant ?? 'yield'} onChange={(e) => {
            const k = e.target.value as SignKind, [sw, sh] = SIGN_SIZE[k];
            edit({ variant: k, size: [sw, sh, piece.size[2]] });
          }}>
            {(Object.keys(SIGNS) as SignKind[]).map((k) => <option key={k} value={k}>{SIGNS[k]}</option>)}
          </select>
          <Tip>Screwed to the wall through its two holes. Its size is in Size.</Tip>
        </>
      )}
      {piece.shape === 'sticker' && <StickerOptions piece={piece} edit={edit} />}
      {piece.shape === 'book' && <BookOptions piece={piece} edit={edit} />}
      {piece.shape === 'board' && <BoardOptions piece={piece} edit={edit} />}
      {piece.shape === 'box' && <BoxShapeOptions piece={piece} edit={edit} />}
      {(piece.shape === 'tablet' || piece.shape === 'handheld') && (
        <Seg<string> label={piece.shape === 'tablet' ? 'Sits' : 'Where'} value={piece.variant === 'flat' ? 'flat' : piece.shape === 'tablet' ? 'stand' : 'dock'}
          options={piece.shape === 'tablet' ? { stand: 'On a stand', flat: 'Lying flat' } : { dock: 'In its dock', flat: 'Lying flat' }}
          onPick={(k) => { const c = CATALOG.find((x) => x.shape === piece.shape && x.variant === k); edit({ variant: k as 'flat', ...(c ? { size: [...c.size] as [number, number, number] } : {}) }); }} />
      )}
      {(piece.shape === 'outlet' || piece.shape === 'switch') && (() => {
        const kinds: Record<string, string> = piece.shape === 'outlet' ? OUTLETS : SWITCHES;
        const kind = (piece.variant ?? (piece.shape === 'outlet' ? 'us' : 'rocker')) as OutletKind | SwitchKind, n = piece.doors ?? 1;
        const sized = (k: OutletKind | SwitchKind, c: number) => { const [pw, ph] = plateSize(k, c); return { variant: k, doors: c, size: [pw, ph, piece.size[2]] as [number, number, number] }; };
        return (
          <>
            <Seg label={piece.shape === 'outlet' ? 'Style' : 'Switch'} value={kind} options={kinds} onPick={(k) => edit(sized(k as OutletKind | SwitchKind, n))} />
            <Seg label={piece.shape === 'outlet' ? 'Side by side' : 'Switches'} value={String(n) as '1'} options={{ 1: '1', 2: '2', 3: '3' } as Record<'1', string>} onPick={(k) => edit(sized(kind, +k))} />
          </>
        );
      })()}
      {piece.shape === 'router' && (
        <Seg<RouterKind> label="Router" value={(piece.variant as RouterKind | undefined) ?? 'antennas'} options={ROUTERS} onPick={(k) => {
          const like = CATALOG.find((c) => c.shape === 'router' && c.variant === k);
          edit({ variant: k, ...(like ? { size: [...like.size] as [number, number, number] } : {}) });
        }} />
      )}
      {piece.shape === 'nightlight' && <Seg label="Light" value={piece.screenOn ? 'on' : 'off'} options={{ off: 'Off', on: 'On' }} onPick={(k) => edit({ screenOn: k === 'on' })} />}
      {piece.shape === 'cooktop' && <Seg label="Burners" value={piece.screenOn ? 'on' : 'off'} options={{ off: 'Off', on: 'On' }} onPick={(k) => edit({ screenOn: k === 'on' })} />}
      {piece.shape === 'throw' && (
        <>
          <Seg label="Lies" value={(piece.variant ?? 'back') as ThrowStyle} options={onBed ? { back: 'Across the foot', corner: THROW_STYLES.corner, seat: 'Folded on top' } as Record<ThrowStyle, string> : onSeat ? THROW_STYLES : { back: 'Over the back or top', arm: THROW_STYLES.arm, seat: 'Folded on top', corner: 'Tossed on top' }} onPick={(k) => edit({ variant: k })} />
          <Seg label="Side" value={piece.left ? 'left' : 'right'} options={{ left: 'Left', right: 'Right' }} onPick={(k) => edit({ left: k === 'left' || undefined })} />
          <Seg label="Ends" value={piece.fringe ? 'fringe' : 'plain'} options={{ plain: 'Plain', fringe: 'Fringe' }} onPick={(k) => edit({ fringe: k === 'fringe' || undefined })} />
          {!piece.on && <p className="note">Not on anything: put it on a sofa, chair or bed by picking it in Furniture and tapping one.</p>}
        </>
      )}
      {piece.shape === 'hvac' && <Seg label="Grille" value={piece.variant === 'plain' ? 'plain' : 'grille'} options={{ grille: 'With grille', plain: 'Door only' }} onPick={(k) => edit({ variant: k })} />}
      {piece.shape === 'breaker' && <Seg label="Door" value={piece.variant === 'open' ? 'open' : 'shut'} options={{ shut: 'Shut', open: 'Open' }} onPick={(k) => edit({ variant: k === 'open' ? 'open' : undefined })} />}
      {screen && <><div className="seglabel">Screen</div><ScreenOptions piece={piece} edit={edit} /></>}
      {piece.shape === 'ledsign' && <LedSignOptions piece={piece} edit={edit} />}
      {piece.shape === 'projector' && (
        <>
          <div className="seglabel">Projector</div>
          <ScreenOptions piece={piece} edit={edit} />
          <Seg label="Tilt" value={String(piece.tilt ?? PROJECTOR_TILT)} options={Object.fromEntries(PROJECTOR_TILTS.map((t) => [String(t), `${t}°`]))} onPick={(k) => edit({ tilt: +k })} />
          <Tip>On, it throws its picture onto the wall it faces, 83 cm wide for every metre away. Turn it (R) to aim it.</Tip>
        </>
      )}
      {piece.shape === 'fridge' && piece.variant === 'panel' && (
        <>
          {(['fridge', 'freezer'] as FridgeDoor[]).map((d) => {
            const open = (piece.opened ?? []).includes(d);
            return <Seg key={d} label={d === 'fridge' ? 'Fridge door' : 'Freezer door'} value={open ? 'open' : 'shut'} options={{ shut: 'Shut', open: 'Open' }}
              onPick={(k) => edit({ opened: toggleDoor(piece.opened, d, k === 'open') })} />;
          })}
          <Seg label="Hinges" value={piece.hinge === 'left' ? 'left' : 'right'} options={{ left: 'Left', right: 'Right' }} onPick={(k) => edit({ hinge: k === 'right' ? undefined : k })} />
          <Tip>The doors are cabinet fronts: give it the same colour and finish as your cabinets, and None for handles if they push to open.</Tip>
        </>
      )}
      {piece.shape === 'fridge' && piece.variant === 'beverage' && (
        <Seg label="Light" value={piece.screenOn ? 'on' : 'off'} options={{ off: 'Off', on: 'On' }} onPick={(k) => edit({ screenOn: k === 'on' })} />
      )}
      {piece.shape === 'lamp' && <LightOptions piece={piece} edit={edit} />}
      {piece.shape === 'humidifier' && (
        <Seg label="Mist" value={piece.screenOn ? 'on' : 'off'} options={{ off: 'Off', on: 'On' }} onPick={(k) => edit({ screenOn: k === 'on' })} />
      )}
      {piece.shape === 'humidifier' && (piece.variant === 'glow' || piece.variant === 'diffuser') && <NightLight piece={piece} edit={edit} />}
      {(piece.shape === 'vent' || piece.shape === 'floorvent' || piece.shape === 'ceilingvent') && (
        <Seg<string> label="Style" value={piece.variant ?? VENT_DEFAULT[piece.shape]} options={VENTS[piece.shape]} onPick={(k) => {
          const like = CATALOG.find((c) => c.shape === piece.shape && c.variant === k);
          edit({ variant: k as VentKind, ...(like ? { size: [...like.size] as [number, number, number], ...(like.lift !== undefined ? { lift: like.lift } : {}) } : {}) });
        }} />
      )}
      {piece.shape === 'sofa' && (
        <>
          <Seg label="Seats" value={String(sofaSeats(piece)) as '1'} options={{ 1: '1', 2: '2', 3: '3', 4: '4' } as Record<'1', string>} onPick={(k) => edit({ seats: +k })} />
          <Tip>Cushions stay this many wide however long the sofa is.</Tip>
        </>
      )}
      {piece.shape === 'surround' && <Swivel piece={piece} edit={edit} />}
      {(piece.shape === 'guitar' || piece.shape === 'guitarwall') && (
        <Seg label="Guitar" value={piece.shape} options={{ guitar: 'On a stand', guitarwall: 'On the wall' }} onPick={(k) => {
          // takes the other one's size and height; on the wall it hangs from the wall it's dragged onto
          const t = CATALOG.find((c) => c.id === k)!;
          edit({ shape: k, size: [piece.size[0], t.size[1], t.size[2]], lift: t.lift });
        }} />
      )}
      {piece.shape === 'plush' && <Seg<PlushKind> label="Plush" value={(piece.variant as PlushKind | undefined) ?? 'tako'} options={PLUSHES} onPick={(k) => edit({ variant: k })} />}
      {piece.shape === 'rail' && (
        <Seg label="Clothes" value={piece.variant === 'bare' ? 'bare' : 'with'} options={{ with: 'With clothes', bare: 'Empty' }} onPick={(k) => edit({ variant: k === 'bare' ? 'bare' : undefined })} />
      )}
      {piece.shape === 'wallrail' && (
        <>
          <Seg<HangStyle> label="Hanging on it" value={piece.hang ?? 'clothes'} options={HANGS} onPick={(k) => edit({ hang: k })} />
          {piece.hang === 'plants' && <Seg<HangPlant> label="Plants" value={(piece.variant as HangPlant | undefined) ?? 'mixed'} options={HANG_PLANTS} onPick={(k) => edit({ variant: k })} />}
          <RailReach piece={piece} edit={edit} />
          {(piece.hang ?? 'clothes') !== 'none' && <SecondColour label={(piece.hang ?? 'clothes') === 'plants' ? 'Pots' : 'Their colour'} piece={piece} edit={edit} clear />}
        </>
      )}
      {fabricPartsOf(piece).map((k) => <FabricOptions key={k} part={k} piece={piece} edit={edit} compact={compact} />)}
      <ClothOptions piece={piece} edit={edit} compact={compact} />
      {TAPPED.includes(piece.shape) && <Seg<FaucetStyle> label="Tap" value={piece.faucet ?? 'straight'} options={FAUCETS} onPick={(k) => edit({ faucet: k })} />}
      {DOORED[piece.shape] && !TOP_HUNG.includes(piece.shape) && (
        <>
          <Stepper label={piece.shape === 'drawers' ? 'Drawers across' : 'Doors'} value={doorsOf(piece)} min={1} max={maxDoors(piece.size[0])} auto={piece.doors === undefined}
            onSet={(n) => edit({ doors: n })} />
          {piece.shape === 'drawers' && <Stepper label="Rows of drawers" value={drawerRows(piece)} min={1} max={Math.max(1, Math.floor((piece.size[1] - 0.08) / 0.1))} auto={piece.rows === undefined} onSet={(n) => edit({ rows: n })} />}
        </>
      )}
      {TOP_HUNG.includes(piece.shape) && <Fronts piece={piece} edit={edit} compact={compact} />}
      {TOP_HUNG.includes(piece.shape) && (
        <Seg label={compact ? 'All hinges' : 'All doors hang from'} value={piece.hinge === 'top' ? 'top' : 'side'} options={{ side: 'Side', top: 'Top' }} onPick={(k) => edit({ hinge: k === 'top' ? 'top' : undefined, hinges: undefined })} />
      )}
      {handles && <Seg<HandleStyle> label="Handles" value={piece.handle ?? handles} options={HANDLES} onPick={(k) => edit({ handle: k })} />}
    </div>
  );
}

const ROW_KINDS: Record<FrontRow['kind'], string> = { doors: 'Doors', drawers: 'Drawers' };
const HINGES: Record<Hinge, string> = { left: 'Left', right: 'Right', top: 'Top' };
const DRAWER_STATES: Record<Front, string> = { shut: 'Shut', open: 'Pulled out', off: 'Off' };
const rowName = (i: number, n: number) => (i === 0 ? 'Top row' : i === n - 1 ? 'Bottom row' : `Row ${i + 1}`);

/** A cabinet's fronts: rows of doors or drawers, then each one shut, open (or pulled out) or off, and how each door hangs. */
function Fronts({ piece, edit, compact }: { piece: Furniture; edit: Edit; compact?: boolean }) {
  const rows = frontRowsOf(piece), list = frontList(piece), kinds = frontKinds(piece), n = list.length, most = maxDoors(piece.size[0]);
  // a new layout starts with every front shut and hung as usual; one plain row of doors is just `doors` across
  const setRows = (next: FrontRow[]) => edit(next.length === 1 && next[0].kind === 'doors' && next[0].size === undefined
    ? { frontRows: undefined, doors: next[0].n, fronts: undefined, hinges: undefined }
    : { frontRows: next, fronts: undefined, hinges: undefined });
  const change = (i: number, patch: Partial<FrontRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <>
      {piece.ikeaWas && <Seg<"model" | "drawn"> label="Drawn as" value="drawn" options={{ model: "IKEA's model", drawn: 'Drawn, doors open' }} onPick={(k) => k === 'model' && edit(ikeaDrawn(piece, false))} />}
      {rows.map((r, i) => (
        <div key={i} className="frontrow">
          <Seg<FrontRow['kind']> label={rows.length > 1 ? rowName(i, rows.length) : 'Fronts'} value={r.kind} options={ROW_KINDS} onPick={(k) => change(i, { kind: k, size: undefined })} />
          {rows.length === 1 && r.kind === 'doors' && r.size === undefined
            ? <Stepper label="Doors across" value={r.n} min={1} max={most} auto={piece.doors === undefined} onSet={(v) => edit({ doors: v, frontRows: undefined, fronts: undefined, hinges: undefined })} />
            : <Stepper label={r.kind === 'drawers' ? 'Drawers across' : 'Doors across'} value={r.n} min={1} max={most} onSet={(v) => v && change(i, { n: v })} />}
          {rows.length > 1 && (
            <>
              <Stepper label="Height (its share)" value={rowSize(r)} min={1} max={MAX_ROW_SIZE} auto={r.size === undefined} onSet={(v) => change(i, { size: v })} />
              <button className="pill" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove this row</button>
            </>
          )}
        </div>
      ))}
      {rows.length < MAX_FRONT_ROWS && (
        <div className="row">
          <button className="pill" onClick={() => setRows([{ kind: 'drawers', n: rows[0].n }, ...rows])}>+ Row above</button>
          <button className="pill" onClick={() => setRows([...rows, { kind: 'doors', n: rows[rows.length - 1].n }])}>+ Row below</button>
        </div>
      )}
      <Tip>Rows share the height by their Height: drawers start at 1, doors at 2. Change a row to Drawers for pull-out drawers.</Tip>
      {list.map((x, k) => {
        const what = x.kind === 'drawer' ? 'Drawer' : 'Door', single = rows.length === 1;
        const label = single ? (x.n === 1 ? what : `${what} ${x.col + 1}${x.col === 0 ? ' (left)' : x.col === x.n - 1 ? ' (right)' : ''}`) : `${rowName(x.row, rows.length)}, ${what.toLowerCase()}${x.n > 1 ? ` ${x.col + 1}` : ''}`;
        return (
          <Fragment key={k}>
            <Seg<Front> label={label} value={piece.fronts?.[k] ?? 'shut'} options={x.kind === 'drawer' ? DRAWER_STATES : FRONTS} onPick={(v) => edit({ fronts: setFront(piece.fronts, n, k, v) })} />
            {x.kind === 'door' && kinds[k] && kinds[k] !== 'drawer' && (
              <Seg<Hinge> label={compact ? 'Hinge' : `Hinge (${label.toLowerCase()})`} value={kinds[k] as Hinge} options={HINGES} onPick={(h) => edit({ hinges: setHinge(piece.hinges, n, k, h) })} />
            )}
          </Fragment>
        );
      })}
      <Tip>Off takes a door or drawer away (as when you've left some off), to show the shelves inside. A door's handle sits by its free edge, away from its hinge.</Tip>
      <Inside piece={piece} edit={edit} compact={compact} />
    </>
  );
}

/** How a cabinet's inside is divided: rows of shelves, columns, and a divider between a pair of doors that meet. */
function Inside({ piece, edit, compact }: { piece: Furniture; edit: Edit; compact?: boolean }) {
  const g = shelfGrid(piece), lay = piece.shelves ?? {};
  const set = (patch: Partial<ShelfLayout>) => {
    const next: ShelfLayout = { ...lay, ...patch };
    for (const k of Object.keys(next) as (keyof ShelfLayout)[]) if (next[k] === undefined || next[k] === false) delete next[k];
    edit({ shelves: Object.keys(next).length ? next : undefined });
  };
  const rows = shelved(piece.shape);
  return (
    <>
      <div className="seglabel">Inside{compact ? '' : ' (seen with a door open or off)'}</div>
      {rows && <Stepper label={frontRowsOf(piece).length > 1 ? 'Rows behind each door (a shelf between each)' : 'Rows (a shelf between each)'} value={g.rows} min={1} max={MAX_SHELF_ROWS} auto={lay.rows === undefined} onSet={(n) => set({ rows: n })} />}
      {frontRowsOf(piece).length === 1 && <Stepper label="Columns (a divider between each)" value={g.cols} min={1} max={MAX_SHELF_COLS} auto={lay.cols === undefined} onSet={(n) => set({ cols: n })} />}
      {lay.cols === undefined && g.pairs > 0 && (
        <Seg<'open' | 'split'> label={g.pairs > 1 ? 'Between doors that meet in the middle' : 'Between the two doors that meet'} value={lay.split ? 'split' : 'open'}
          options={{ open: 'One space', split: 'A divider' }} onPick={(k) => set({ split: k === 'split' || undefined })} />
      )}
      <Tip>Auto: shelves about every 35 cm, and a divider where doors meet (not between a pair that open from the middle).</Tip>
    </>
  );
}

const NIGHT_LIGHTS: [string, string][] = [['Teal', '#4fe0bc'], ['Blue', '#3d8bff'], ['Purple', '#a463ff'], ['Pink', '#ff5fb0'], ['Red', '#ff3b30'], ['Orange', '#ff8a1f'], ['Yellow', '#ffd23a'], ['Green', '#3ddc5a'], ['Warm white', '#ffd9a8']];

/** A glowing humidifier's night light: off, or any colour. */
function NightLight({ piece, edit }: { piece: Furniture; edit: Edit }) {
  return (
    <>
      <div className="seglabel">Night light</div>
      <div className="swatches">
        <button className={'sw' + (!piece.glow ? ' active' : '')} title="Off" aria-label="Night light off" onClick={() => edit({ glow: undefined })}>∅</button>
        {NIGHT_LIGHTS.map(([name, c]) => (
          <button key={c} className={'sw' + (piece.glow === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={`${name} night light`} onClick={() => edit({ glow: c })} />
        ))}
        <label className="sw custom" title="Any colour"><input type="color" aria-label="Night light colour" value={piece.glow ?? '#4fe0bc'} onChange={(e) => edit({ glow: e.target.value })} /></label>
      </div>
    </>
  );
}

/** A second colour: a plant's pot, or what hangs on a rail (cleared, they go back to their own mixed colours). */
/** The colour of what a faced or covered piece's material doesn't cover: a board's frame, a covered sofa's cushions. */
function TrimColour({ label, piece, edit }: { label: string; piece: Furniture; edit: Edit }) {
  return (
    <>
      <div className="seglabel">{label}</div>
      <div className="swatches">
        {PAINTS.map(([name, c]) => <button key={c} className={'sw' + (piece.color === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={`${name} (${label.toLowerCase()})`} onClick={() => edit({ color: c })} />)}
        <label className="sw custom" title="Any colour"><input type="color" aria-label={label} value={piece.color} onChange={(e) => edit({ color: e.target.value })} /></label>
      </div>
    </>
  );
}

function SecondColour({ label, piece, edit, clear }: { label: string; piece: Furniture; edit: Edit; clear?: boolean }) {
  return (
    <>
      <div className="seglabel">{label}</div>
      <div className="swatches">
        {clear && <button className={'sw' + (!piece.pot ? ' active' : '')} title="Mixed" aria-label={`${label}: mixed`} onClick={() => edit({ pot: undefined })}>∅</button>}
        {POTS.map(([name, c]) => (
          <button key={c} className={'sw' + (piece.pot === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={`${name} ${label.toLowerCase()}`} onClick={() => edit({ pot: c })} />
        ))}
        <label className="sw custom" title="Any colour"><input type="color" aria-label={`${label} colour`} value={piece.pot ?? '#b8664a'} onChange={(e) => edit({ pot: e.target.value })} /></label>
      </div>
    </>
  );
}

const TEXTILES: [string, string][] = [
  ['White', '#f3f1ec'], ['Linen', '#e2d8c6'], ['Sand', '#c9a27a'], ['Rust', '#b0563a'], ['Blush', '#e2b8ae'], ['Sage', '#a3b18f'],
  ['Forest', '#3f5a45'], ['Sky', '#a9c2d6'], ['Navy', '#2f3d58'], ['Mustard', '#d2a23a'], ['Charcoal', '#45474c'],
];

const SHEER = 'Organza is sheer: light, and what\'s behind it, show through.';

/** A piece's upholstery or the clothes hanging on it: what the cloth is woven like. */
function ClothOptions({ piece, edit }: { piece: Furniture; edit: Edit; compact?: boolean }) {
  const kind = useMemo(() => clothOf(furnitureParts(piece)), [piece]);
  if (!kind) return null;
  // a plush toy is minky unless another is picked, and isn't sewn from sheer organza
  const base: Weave = kind === 'plush' ? 'minky' : 'cotton', weave: Weave = piece.textile ?? base;
  const options = kind === 'plush' ? (Object.fromEntries(Object.entries(WEAVES).filter(([k]) => k !== 'organza')) as Record<Weave, string>) : WEAVES;
  const label = kind === 'clothes' ? 'Clothes fabric' : kind === 'plush' ? 'Plush fabric' : 'Upholstery fabric';
  return (
    <>
      <Seg<Weave> label={label} value={weave} options={options} onPick={(k) => edit({ textile: k === base ? undefined : k })} />
      {weave === 'organza' && <Tip>{SHEER}</Tip>}
    </>
  );
}

/** One textile (a duvet, the pillows, a cushion cover): its colour, a pattern in a second colour, or a picture on its face. */
/**
 * A model whose parts each take their own look (a made bed): each wooden part's finish or paint, and each cloth
 * part's colour, weave and pattern.
 */
function ModelPartOptions({ piece, edit, compact }: { piece: Furniture; edit: Edit; compact?: boolean }) {
  const parts = modelParts(piece.ikea)!;
  return (
    <>
      {(Object.keys(parts.wood) as WoodPart[]).map((k) => {
        const w = piece.woods?.[k] ?? {}, own = parts.wood[k]!.color, name = WOODS[k];
        const set = (v: { finish?: Finish; color?: string } | undefined) => edit({ woods: { ...(piece.woods ?? {}), [k]: v } });
        return (
          <div key={k}>
            <div className="seglabel">{name}</div>
            <div className="swatches">
              <button className={'sw' + (!w.finish && !w.color ? ' active' : '')} style={{ background: own }} title="As it comes" aria-label={`${name}: as it comes`} onClick={() => set(undefined)}>∅</button>
              {(Object.keys(FINISHES) as Finish[]).filter((f) => FINISHES[f].kind === 'wood').map((f) => (
                <button key={f} className={'sw fin fin-' + f + (w.finish === f ? ' active' : '')} style={{ background: FINISHES[f].base }} title={FINISHES[f].label} aria-label={`${name}: ${FINISHES[f].label}`} onClick={() => set({ finish: f })} />
              ))}
              {PAINTS.slice(0, 6).map(([n, c]) => <button key={c} className={'sw' + (!w.finish && w.color === c ? ' active' : '')} style={{ background: c }} title={`Painted ${n.toLowerCase()}`} aria-label={`${name}: painted ${n}`} onClick={() => set({ color: c })} />)}
              <label className="sw custom" title="Painted any colour"><input type="color" aria-label={`${name} paint colour`} value={w.color ?? own} onChange={(e) => set({ color: e.target.value })} /></label>
            </div>
            <Tip>{w.finish ? `${FINISHES[w.finish].label}.` : w.color ? 'Painted.' : 'Its own wood, as it comes.'}</Tip>
          </div>
        );
      })}
      {parts.fabric.map((p) => <FabricOptions key={p.part} part={p.part} piece={piece} edit={edit} compact={compact} label={p.label} own={p.color} />)}
    </>
  );
}

/** `label`: what this piece calls the textile; `own`: it's a model's, in its own colour until one is picked (no picture on it). */
function FabricOptions({ part, piece, edit, label, own }: { part: FabricPart; piece: Furniture; edit: Edit; compact?: boolean; label?: string; own?: string }) {
  const [busy, setBusy] = useState('');
  const tx: Textile = piece.fabrics?.[part] ?? {}, color = own ? tx.color ?? own : fabricColor(piece, part), motif = tx.motif ?? 'plain';
  const set = (patch: Partial<Textile>) => edit({ fabrics: { ...(piece.fabrics ?? {}), [part]: { ...tx, ...patch } } });
  const name = label ?? FABRICS[part].label;
  return (
    <>
      <div className="seglabel">{name}</div>
      <div className="swatches">
        {own && <button className={'sw' + (!tx.color && !tx.weave && motif === 'plain' ? ' active' : '')} style={{ background: own }} title="As it comes" aria-label={`${name}: as it comes`} onClick={() => edit({ fabrics: { ...(piece.fabrics ?? {}), [part]: undefined } })}>∅</button>}
        {TEXTILES.map(([n, c]) => <button key={c} className={'sw' + (color === c ? ' active' : '')} style={{ background: c }} title={n} aria-label={`${n} ${name.toLowerCase()}`} onClick={() => set({ color: c })} />)}
        <label className="sw custom" title="Any colour"><input type="color" aria-label={`${name} colour`} value={color} onChange={(e) => set({ color: e.target.value })} /></label>
      </div>
      <div className="row" style={{ marginTop: 6, gap: 6 }}>
        <select aria-label={`${name} pattern`} value={motif} onChange={(e) => set({ motif: e.target.value as Motif })}>
          {(Object.keys(MOTIFS) as Motif[]).sort((a, b) => byName(MOTIFS[a], MOTIFS[b])).map((m) => <option key={m} value={m}>{MOTIFS[m]}</option>)}
        </select>
        <select aria-label={`${name} fabric`} value={tx.weave ?? 'cotton'} onChange={(e) => set({ weave: e.target.value === 'cotton' ? undefined : e.target.value as Weave })}>
          {(Object.keys(WEAVES) as Weave[]).map((w) => <option key={w} value={w}>{WEAVES[w]}</option>)}
        </select>
        {motif !== 'plain' && <label className="sw custom" title="Pattern colour" style={{ background: tx.ink ?? '#2b2d31' }}><input type="color" aria-label={`${name} pattern colour`} value={tx.ink ?? '#2b2d31'} onChange={(e) => set({ ink: e.target.value })} /></label>}
      </div>
      {!own && <div className="row" style={{ marginTop: 6 }}>
        <label className="pill filepick">
          {tx.image ? 'Change picture' : 'Add a picture'}
          <input type="file" accept="image/*" hidden onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setBusy('Reading…');
            try {
              set({ image: (await smallImage(file, 768)).url });
              setBusy('');
            } catch {
              setBusy('Could not read that picture. Try a JPEG or PNG.');
            }
          }} />
        </label>
        {tx.image && <button className="link" onClick={() => set({ image: undefined })}>Remove picture</button>}
      </div>}
      {!busy && tx.weave === 'organza' && <Tip>{SHEER}</Tip>}
      {busy ? <p className="note">{busy}</p> : tx.image && <Tip>The picture is printed on the {part === 'duvet' ? 'top of the duvet' : 'front'}.</Tip>}
    </>
  );
}

/** The countertop: like the rest of the piece, or its own colour and finish (stone over painted doors, say). */
function Countertop({ piece, edit }: { piece: Furniture; edit: Edit }) {
  const top = piece.top, own = !!top;
  const set = (t: NonNullable<Furniture['top']>) => edit({ top: t });
  return (
    <>
      <Seg label="Countertop" value={own ? 'own' : 'same'} options={{ same: 'Same as the rest', own: 'Its own' }}
        onPick={(k) => (k === 'same' ? edit({ top: undefined }) : !own && set({ finish: 'quartz' }))} />
      {own && (
        <>
          <div className="swatches">
            {PAINTS.map(([name, c]) => (
              <button key={c} className={'sw' + (!top.finish && top.color === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={`${name} (countertop)`} onClick={() => set({ color: c })} />
            ))}
            <label className="sw custom" title="Any colour"><input type="color" aria-label="Countertop colour" value={top.color ?? piece.color} onChange={(e) => set({ color: e.target.value })} /></label>
          </div>
          <div className="swatches">
            {(Object.keys(FINISHES) as Finish[]).filter((k) => FINISHES[k].kind !== 'glass').map((k) => (
              <button key={k} className={'sw fin fin-' + k + (top.finish === k ? ' active' : '')} style={{ background: FINISHES[k].base }} title={FINISHES[k].label} aria-label={`${FINISHES[k].label} countertop`} onClick={() => set({ ...top, finish: k })} />
            ))}
          </div>
          <Tip>{top.finish ? `${FINISHES[top.finish].label} countertop. Pick a colour above for a painted or laminate one.` : 'A plain countertop in this colour. Pick a finish for stone, wood or steel.'}</Tip>
        </>
      )}
    </>
  );
}
