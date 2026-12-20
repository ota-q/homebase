import { useState } from 'react';
import type { Furniture } from '../../lib/furniture';
import { newFurnitureId } from '../../lib/furniture';
import { usePlan } from '../../store/usePlan';
import { usePresets } from '../../store/usePresets';
import { useTool } from '../../store/useTool';
import { ProductImport } from '../ProductImport';
import { useView } from '../../store/useView';
import { angleFor, turnOf } from '../../lib/furnitureMove';
import { PAINTS } from '../../lib/paints';
import { FRAME, MIRROR_SHAPES, MOUNTED, PLANTS, SHAPES, STAIR_ENTRIES, furnitureParts, sofaSeats, type FurnitureType, type MirrorShape, type PlantKind } from '../../lib/furniture';
import { useThumbnail } from '../../scene/thumbnails';
import { FINISHES, POTS, type Finish } from '../../lib/finishes';
import { deleteStair, updateStair } from '../../lib/planEdit';
import { levelName } from '../../lib/planSvg';
import { stepCount } from '../../lib/stairs';
import { StairOptions } from '../StairOptions';
import { NumberField } from '../NumberField';
import type { Plan } from '../../db/schema';
import type { Stair } from '../../lib/openings';

const SNAPS: [number, string][] = [[0, 'Free'], [15, '15°'], [45, '45°'], [90, '90°']];

/** Turn a piece all the way round: a dial-like slider from the main walls, snapping as chosen. */
function Turn({ piece, planAngle, onTurn }: { piece: Furniture; planAngle: number; onTurn: (angle: number) => void }) {
  const snap = useView((s) => s.snap), setView = useView((s) => s.set);
  const deg = turnOf(piece, planAngle), step = snap || 1;
  const to = (d: number) => onTurn(angleFor(((d % 360) + 360) % 360, planAngle, snap));
  return (
    <>
      <div className="row" style={{ marginTop: 10 }}>
        <label htmlFor="turn">Turn</label>
        <input id="turn" type="range" min={0} max={359} step={step} value={deg} onChange={(e) => to(+e.target.value)} />
        <input type="number" className="deg" aria-label="Turn, degrees" min={0} max={359} value={deg} onChange={(e) => to(+e.target.value)} />
      </div>
      <div className="row">
        <div className="seg seg4" role="group" aria-label="Snap turns to" style={{ flex: 1 }}>
          {SNAPS.map(([v, l]) => <button key={v} className={snap === v ? 'active' : ''} aria-pressed={snap === v} onClick={() => setView({ snap: v })}>{l}</button>)}
        </div>
      </div>
      <div className="btnrow">
        <button className="pill" onClick={() => to(deg + (snap || 15))}>⟲ {snap || 15}°</button>
        <button className="pill" onClick={() => to(deg - (snap || 15))}>⟳ {snap || 15}°</button>
        <button className="pill" onClick={() => to(Math.round(deg / 90) * 90)}>Square to walls</button>
      </div>
      <p className="note">0° faces the plan's main walls. R turns the selected piece; Delete removes it. Drag a piece to move it, in 3D or on the plan.</p>
    </>
  );
}

/** A picture of the piece as it'll look in 3D (drawn the first time the catalogue shows it). */
function Thumb({ type }: { type: FurnitureType }) {
  const url = useThumbnail(type);
  return url ? <img className="thumb" src={url} alt="" draggable={false} /> : <span className="thumb" style={{ background: type.finish ? FINISHES[type.finish].base : type.color, opacity: 0.35 }} />;
}

/** A little flight of stairs, turning at a landing if it does. */
function StairIcon({ turn }: { turn?: 'left' | 'right' }) {
  const steps = [0, 1, 2, 3, 4].map((k) => `M${12 + k * 12} ${84 - k * 12}h12v${12 + k * 12}`).join('');
  return (
    <svg className="thumb" viewBox="0 0 96 96" aria-hidden="true">
      <path d={`M12 84${steps}V96H12z`} fill="#a58c6f" stroke="#6b5843" strokeWidth="1.5" transform={turn === 'left' ? 'translate(96 0) scale(-1 1)' : undefined} />
      {turn && <path d="M70 18h18v18" fill="none" stroke="#c9b597" strokeWidth="4" transform={turn === 'left' ? 'translate(96 0) scale(-1 1)' : undefined} />}
    </svg>
  );
}

/** Shrink a picture to at most `max` pixels across, as a JPEG data URL small enough to keep with the plan. */
async function smallImage(file: File, max = 1024): Promise<{ url: string; aspect: number }> {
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
const dataUrl = (file: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(file); });
/** Biggest GIF kept with the plan, bytes (they're stored as they are, so they keep playing). */
const MAX_GIF = 8 * 1024 * 1024;

/** TVs, monitors and laptops: the screen on or off, and what it shows (a picture, or a GIF that plays). */
function ScreenOptions({ piece, edit }: { piece: Furniture; edit: (patch: Partial<Furniture>) => void }) {
  const [busy, setBusy] = useState('');
  return (
    <>
      <div className="seglabel">Screen</div>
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
      <p className="note">A lit screen glows and lights what's in front of it. GIFs play (in browsers that can decode them frame by frame; others show the first frame).</p>
    </>
  );
}

/** Mirrors and pictures: outline, frame width (or none), and the picture itself. */
function FrameOptions({ piece, edit }: { piece: Furniture; edit: (patch: Partial<Furniture>) => void }) {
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
          <input type="checkbox" checked={fw === 0} onChange={(e) => edit({ frame: e.target.checked ? 0 : FRAME })} /> {piece.shape === 'mirror' ? 'Frameless' : 'No frame (canvas)'}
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
      <p className="note">The colour and finish above are the frame's{piece.shape === 'mirror' ? ' (wood, metal, brass…)' : ''}. Width and height are in Size.</p>
    </>
  );
}

/** Furniture tool: pick a piece, tap the floor to place it, drag pieces to move them. */
export function FurniturePanel() {
  const plan = usePlan((s) => s.plan), change = usePlan((s) => s.change);
  const { catalog, addToCatalog, removeFromCatalog } = usePresets();
  const { armed, selected, stair, set } = useTool();
  const st = stair && plan?.levels[stair.level]?.stairs?.find((x) => x.id === stair.id);
  const piece = plan?.furniture?.find((f) => f.id === selected);
  const [saved, setSaved] = useState('');

  const edit = (patch: Partial<Furniture>) => {
    if (!plan || !piece) return;
    change({ ...plan, furniture: (plan.furniture ?? []).map((f) => (f.id === piece.id ? { ...f, ...patch } : f)) });
  };

  return (
    <section>
      <h2>Furniture</h2>
      {!plan ? (
        <p className="note">Furniture stands on the floor plan. Make one from your scans, or start a blank one, in Settings.</p>
      ) : (
        <p className="note">{armed ? 'Now tap the floor (or a wall, to back it onto the wall) where it goes.' : 'Pick a piece, then tap the floor. Drag a placed piece to move it.'}</p>
      )}
      <ProductImport />
      <div className="catalog" role="listbox" aria-label="Furniture to place">
        {STAIR_ENTRIES.map((c) => (
          <button key={c.id} role="option" aria-selected={armed === c.id} className={'tile' + (armed === c.id ? ' active' : '')} disabled={!plan} onClick={() => set({ armed: armed === c.id ? undefined : c.id, selected: undefined, stair: undefined })}>
            <StairIcon turn={c.turn} />
            <span>{c.name}</span>
            <small>to the floor above</small>
          </button>
        ))}
        {catalog.map((c) => (
          <button key={c.id} role="option" aria-selected={armed === c.id} className={'tile' + (armed === c.id ? ' active' : '')} disabled={!plan} onClick={() => set({ armed: armed === c.id ? undefined : c.id, selected: undefined })} title={SHAPES[c.shape]}>
            <Thumb type={c} />
            <span>{c.name}</span>
            <small>{c.size.map((v) => Math.round(v * 100)).join(' × ')} cm{c.lift ? (MOUNTED.includes(c.shape) ? ' · on the wall' : ` · ${Math.round(c.lift * 100)} cm up`) : ''}</small>
            {c.url && <a className="src" href={c.url} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} aria-label={`Open the ${c.name} product page`}>↗</a>}
            {!c.builtIn && (
              <span className="del" role="button" aria-label={`Remove ${c.name} from the catalogue`} onClick={(e) => { e.stopPropagation(); void removeFromCatalog(c.id); }}>×</span>
            )}
          </button>
        ))}
      </div>
      {st && stair && plan && <StairEditor plan={plan} level={stair.level} st={st} />}
      {piece && plan && (
        <>
          <div className="seglabel" style={{ marginTop: 14 }}>Selected</div>
          <input type="text" aria-label="Name" value={piece.name} onChange={(e) => edit({ name: e.target.value })} />
          <div className="row" style={{ marginTop: 8 }}>
            {(['Width', 'Height', 'Depth'] as const).map((l, i) => (
              <NumberField key={l} label={l} value={piece.size[i]} min={0.01} onCommit={(v) => edit({ size: piece.size.map((x, k) => (k === i ? v : x)) as Furniture['size'] })} />
            ))}
            <NumberField label="Off floor" value={piece.lift ?? 0} min={0} onCommit={(v) => edit({ lift: v || undefined })} />
          </div>
          <div className="seglabel">Colour</div>
          <div className="swatches">
            {PAINTS.map(([name, c]) => (
              <button key={c} className={'sw' + (piece.color === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={`${name} (furniture)`} onClick={() => edit({ color: c })} />
            ))}
            <label className="sw custom" title="Any colour"><input type="color" aria-label="Furniture colour" value={piece.color} onChange={(e) => edit({ color: e.target.value })} /></label>
          </div>
          <div className="seglabel">Finish{piece.finish ? '' : ' (frame, legs, tops and doors)'}</div>
          <div className="swatches">
            <button className={'sw fin' + (!piece.finish ? ' active' : '')} style={{ background: piece.color }} title="Its colour" aria-label="No finish: its colour" onClick={() => edit({ finish: undefined })}>∅</button>
            {(Object.keys(FINISHES) as Finish[]).map((k) => (
              <button key={k} className={'sw fin fin-' + k + (piece.finish === k ? ' active' : '')} style={{ background: FINISHES[k].base }} title={FINISHES[k].label} aria-label={`${FINISHES[k].label} finish`} onClick={() => edit({ finish: k })} />
            ))}
          </div>
          {piece.finish && <p className="note">{FINISHES[piece.finish].label}. Cushions and upholstery keep the colour above.</p>}
          {piece.shape === 'plant' && (
            <>
              <div className="seglabel">Plant</div>
              <select aria-label="Plant" value={piece.variant ?? 'bush'} onChange={(e) => edit({ variant: e.target.value as PlantKind })}>
                {(Object.keys(PLANTS) as PlantKind[]).map((k) => <option key={k} value={k}>{PLANTS[k]}</option>)}
              </select>
              <div className="seglabel">Pot</div>
              <div className="swatches">
                {POTS.map(([name, c]) => (
                  <button key={c} className={'sw' + (piece.pot === c ? ' active' : '')} style={{ background: c }} title={name} aria-label={`${name} pot`} onClick={() => edit({ pot: c })} />
                ))}
                <label className="sw custom" title="Any colour"><input type="color" aria-label="Pot colour" value={piece.pot ?? '#b8664a'} onChange={(e) => edit({ pot: e.target.value })} /></label>
              </div>
            </>
          )}
          {(piece.shape === 'mirror' || piece.shape === 'picture') && <FrameOptions piece={piece} edit={edit} />}
          {furnitureParts(piece).some((p) => p.screen) && <ScreenOptions piece={piece} edit={edit} />}
          {piece.shape === 'sofa' && (
            <>
              <div className="seglabel">Seats</div>
              <div className="seg" role="group" aria-label="Seats">
                {[1, 2, 3, 4].map((n) => <button key={n} className={sofaSeats(piece) === n ? 'active' : ''} onClick={() => edit({ seats: n })}>{n}</button>)}
              </div>
              <p className="note">Cushions stay this many wide however long the sofa is.</p>
            </>
          )}
          {piece.shape === 'rail' && (
            <div className="seg seg2" role="group" aria-label="Clothes" style={{ marginTop: 8 }}>
              <button className={piece.variant !== 'bare' ? 'active' : ''} onClick={() => edit({ variant: undefined })}>With clothes</button>
              <button className={piece.variant === 'bare' ? 'active' : ''} onClick={() => edit({ variant: 'bare' })}>Empty</button>
            </div>
          )}
          <Turn piece={piece} planAngle={plan.angle} onTurn={(angle) => edit({ angle })} />
          <div className="btnrow">
            <button className="pill" onClick={() => {
              const copy = { ...piece, id: newFurnitureId(), at: [piece.at[0] + 0.3, piece.at[1] + 0.3] as [number, number] };
              change({ ...plan, furniture: [...(plan.furniture ?? []), copy] });
              set({ selected: copy.id });
            }}>Duplicate</button>
            <button className="pill" onClick={() => {
              change({ ...plan, furniture: (plan.furniture ?? []).filter((f) => f.id !== piece.id) });
              set({ selected: undefined });
            }}>Delete</button>
            <button className="pill" onClick={async () => {
              await addToCatalog({
                name: piece.name, shape: piece.shape, size: piece.size, color: piece.color, ...(piece.lift ? { lift: piece.lift } : {}),
                ...(piece.finish ? { finish: piece.finish } : {}), ...(piece.variant ? { variant: piece.variant } : {}), ...(piece.seats ? { seats: piece.seats } : {}), ...(piece.pot ? { pot: piece.pot } : {}),
                ...(piece.frame !== undefined ? { frame: piece.frame } : {}), ...(piece.art ? { art: piece.art } : {}),
                ...(piece.screenOn ? { screenOn: true } : {}), ...(piece.media ? { media: piece.media } : {}),
              });
              setSaved(`${piece.name} saved to the catalogue.`);
            }}>Save to catalogue</button>
          </div>
          {saved && <p className="note">{saved}</p>}
        </>
      )}
      {plan && plan.levels.some((l) => l.stairs?.length) ? (
        <details className="fold" style={{ marginTop: 12 }}>
          <summary className="seglabel">Stairs ({plan.levels.reduce((n, l) => n + (l.stairs?.length ?? 0), 0)})</summary>
          <ul className="list stylelist">
            {plan.levels.flatMap((l, li) => (l.stairs ?? []).map((x, k) => (
              <li key={x.id}>
                <button className="link" onClick={() => set({ stair: { level: li, id: x.id }, selected: undefined, armed: undefined })}>
                  Stairs {k + 1}{plan.levels.length > 1 ? ` · ${levelName(plan, li).split(' (')[0]}` : ''}{x.turn ? ' · corner' : ''}{x.auto ? ' · from the scans' : ''}
                </button>
                <button className="link" aria-label={`Delete stairs ${k + 1}`} onClick={() => { change(deleteStair(plan, li, x.id) as Plan); if (stair?.id === x.id) set({ stair: undefined }); }}>Delete</button>
              </li>
            )))}
          </ul>
          <p className="note">Every flight on the plan, even ones that are hard to tap in 3D.</p>
        </details>
      ) : null}
      {plan?.furniture?.length ? (
        <details className="fold" style={{ marginTop: 12 }}>
          <summary className="seglabel">Placed ({plan.furniture.length}): colours</summary>
          <ul className="list stylelist">
            {plan.furniture.map((f) => (
              <li key={f.id}>
                <button className="link" onClick={() => set({ selected: f.id, armed: undefined })}>{f.name}</button>
                <input type="color" aria-label={`${f.name} colour`} value={f.color} onChange={(e) => change({ ...plan, furniture: plan.furniture!.map((x) => (x.id === f.id ? { ...x, color: e.target.value } : x)) })} />
              </li>
            ))}
          </ul>
          <p className="note">Undo with Ctrl+Z in View → Plan.</p>
        </details>
      ) : null}
    </section>
  );
}

/** The selected stairs: size, turn, shape and look. */
function StairEditor({ plan, level, st }: { plan: Plan; level: number; st: Stair }) {
  const change = usePlan((s) => s.change), set = useTool((s) => s.set);
  const up = (patch: Partial<Stair>) => change(updateStair(plan, level, st.id, patch) as Plan);
  const n = stepCount(st.rise);
  const field = (label: string, k: 'width' | 'length' | 'rise', min: number) => <NumberField label={label} value={st[k]} min={min} onCommit={(v) => up({ [k]: v })} />;
  return (
    <>
      <div className="seglabel" style={{ marginTop: 14 }}>Selected: stairs · {n} steps of {((st.rise / n) * 100).toFixed(0)} cm</div>
      <div className="row">{field('Width', 'width', 0.4)}{field('Length', 'length', 0.5)}{field('Climbs', 'rise', 0.2)}</div>
      <div className="btnrow">
        <button className="pill" onClick={() => up({ angle: st.angle - Math.PI / 2 })}>⟲ 90°</button>
        <button className="pill" onClick={() => up({ angle: st.angle + Math.PI / 2 })}>⟳ 90°</button>
        <button className="pill" onClick={() => up(st.turn ? { turn: st.turn === 'left' ? 'right' : 'left' } : { angle: st.angle + Math.PI })}>Flip</button>
        <button className="pill" onClick={() => { change(deleteStair(plan, level, st.id) as Plan); set({ stair: undefined }); }}>Delete</button>
      </div>
      <StairOptions plan={plan} level={level} stair={st} onChange={(p) => change(p as Plan)} />
      <p className="note">Drag the stairs to move them, in 3D or on the plan. R turns them; Delete removes them.</p>
    </>
  );
}
