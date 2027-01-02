import { useState } from 'react';
import { Tip, TipButton } from '../Tips';
import type { Furniture } from '../../lib/furniture';
import { newFurnitureId } from '../../lib/furniture';
import { usePlan } from '../../store/usePlan';
import { usePresets } from '../../store/usePresets';
import { useTool } from '../../store/useTool';
import { ProductImport } from '../ProductImport';
import { OwnModelUpload } from '../OwnModelUpload';
import { IkeaCatalog } from '../IkeaCatalog';
import { useIkea } from '../../store/useIkea';
import { useView } from '../../store/useView';
import { angleFor, turnOf } from '../../lib/furnitureMove';
import { MOUNTED, SHAPES, STAIR_ENTRIES, type FurnitureType } from '../../lib/furniture';
import { byName, matches, searchCatalog } from '../../lib/catalogSearch';
import { useThumbnail } from '../../scene/thumbnails';
import { FINISHES } from '../../lib/finishes';
import { deleteStair, updateStair } from '../../lib/planEdit';
import { levelName } from '../../lib/planSvg';
import { stepCount } from '../../lib/stairs';
import { StairOptions, StairSize } from '../StairOptions';
import { LockToggle } from '../LockToggle';
import { Marquee } from '../Marquee';
import { PieceOptions } from '../PieceOptions';
import { addLampKind, FIXTURE_KINDS, LightsList, SelectedLamp } from '../LightingPanel';
import { LampThumb } from '../LampThumb';
import { FIXTURES } from '../../lib/lamps';
import { pieceLight } from '../../lib/pieceLight';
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
      <Tip>0° faces the plan's main walls. R turns the selected piece; Delete removes it. Hold a piece a moment, then drag to move it, in 3D or on the plan; a quick drag moves the view.</Tip>
    </>
  );
}

/** A picture of the piece as it'll look in 3D (drawn the first time the catalogue shows it). */
function Thumb({ type }: { type: FurnitureType }) {
  const url = useThumbnail(type);
  if (type.ikea && type.image) return <img className="thumb ikea" src={type.image} alt="" loading="lazy" draggable={false} />;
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

/** Furniture tool: pick a piece, tap the floor to place it, drag pieces to move them. */
export function FurniturePanel() {
  const plan = usePlan((s) => s.plan), change = usePlan((s) => s.change);
  const { catalog, addToCatalog, removeFromCatalog } = usePresets();
  const { armed, selected, stair, set } = useTool();
  const st = stair && plan?.levels[stair.level]?.stairs?.find((x) => x.id === stair.id);
  const piece = plan?.furniture?.find((f) => f.id === selected);
  const [saved, setSaved] = useState('');
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<'ours' | 'lights' | 'ikea'>('ours');
  // lamps and anything else that gives light are on the Lighting tab; the rest on Furniture
  const lighting = source === 'lights';
  // a plant under its own grow light is furniture and a light: it's on both tabs
  const shown = searchCatalog(catalog, query).filter((t) => !!pieceLight(t) === lighting || (t.shape === 'plant' && !!pieceLight(t)));
  const stairs = lighting ? [] : STAIR_ENTRIES.filter((c) => matches(c.name + ' stairs', query));
  // lights are placed from the same list, in among the furniture by name
  const v = useView(), placing = useTool((s) => s.lampPlacing);
  const lamp = v.lamps.find((l) => l.id === v.selectedLamp);
  const lights = lighting ? FIXTURE_KINDS.filter((k) => matches(FIXTURES[k].label + ' light lamp', query)) : [];
  const tiles: ({ type: FurnitureType } | { light: (typeof FIXTURE_KINDS)[number] })[] = [...shown.map((type) => ({ type })), ...lights.map((light) => ({ light }))]
    .sort((a, b) => byName('type' in a ? a.type.name : FIXTURES[a.light].label, 'type' in b ? b.type.name : FIXTURES[b.light].label));

  const edit = (patch: Partial<Furniture>) => {
    if (!plan || !piece) return;
    change({ ...plan, furniture: (plan.furniture ?? []).map((f) => (f.id === piece.id ? { ...f, ...patch } : f)) });
  };

  return (
    <section>
      <h2>Furniture and lights<TipButton /></h2>
      {!plan ? (
        <p className="note">Furniture stands on the floor plan. Make one from your scans, or start a blank one, in Settings.</p>
      ) : (
        <p className="note">{armed && catalog.find((c) => c.id === armed)?.shape === 'throw' ? 'Now tap a sofa, armchair, bench or bed to put the blanket on it.' : armed ? 'Now tap the floor (or a wall, to back it onto the wall) where it goes.' : placing && lamp ? `${FIXTURES[lamp.fixture ?? 'bulb'].hint} to put it there.` : 'Pick a piece or a light, then tap where it goes. Hold a placed one a moment, then drag to move it.'}</p>
      )}
      <div className="seg seg3" role="group" aria-label="Catalogue" style={{ marginTop: 8 }}>
        <button className={source === 'ours' ? 'active' : ''} aria-pressed={source === 'ours'} onClick={() => setSource('ours')}>Furniture</button>
        <button className={lighting ? 'active' : ''} aria-pressed={lighting} onClick={() => setSource('lights')}>Lighting</button>
        <button className={source === 'ikea' ? 'active' : ''} aria-pressed={source === 'ikea'} onClick={() => setSource('ikea')}>IKEA</button>
      </div>
      {source === 'ikea' ? <IkeaCatalog disabled={!plan} /> : (<>
      {!lighting && <><ProductImport /><OwnModelUpload /></>}
      <input className="search" type="search" placeholder={lighting ? 'Search lights…' : 'Search furniture…'} aria-label={lighting ? 'Search lights' : 'Search furniture'} value={query}
        onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); e.stopPropagation(); }} />
      {query && !tiles.length && !stairs.length && <p className="note">Nothing called “{query}”.</p>}
      <div className="catalog" role="listbox" aria-label={lighting ? 'Lights to place' : 'Furniture to place'}>
        {stairs.map((c) => (
          <button key={c.id} role="option" aria-selected={armed === c.id} className={'tile' + (armed === c.id ? ' active' : '')} disabled={!plan} onClick={() => set({ armed: armed === c.id ? undefined : c.id, selected: undefined, stair: undefined })}>
            <StairIcon turn={c.turn} />
            <span>{c.name}</span>
            <small>to the floor above</small>
          </button>
        ))}
        {tiles.map((t) => {
          if ('light' in t) {
            const f = t.light, on = !!placing && lamp?.fixture === f;
            return (
              <button key={'light:' + f} role="option" aria-selected={on} className={'tile' + (on ? ' active' : '')} title={FIXTURES[f].hint} onClick={() => addLampKind(f)}>
                <LampThumb kind={f} />
                <span>{FIXTURES[f].label}</span>
                <small>light</small>
              </button>
            );
          }
          const c = t.type;
          return (
          <button key={c.id} role="option" aria-selected={armed === c.id} className={'tile' + (armed === c.id ? ' active' : '')} disabled={!plan} onClick={() => set({ armed: armed === c.id ? undefined : c.id, selected: undefined })} title={SHAPES[c.shape]}>
            <Thumb type={c} />
            <span>{c.name}</span>
            <small>{c.size.map((v) => Math.round(v * 100)).join(' × ')} cm{c.lift ? (MOUNTED.includes(c.shape) ? ' · on the wall' : ` · ${Math.round(c.lift * 100)} cm up`) : ''}</small>
            {c.url && <a className="src" href={c.url} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} aria-label={`Open the ${c.name} product page`}>↗</a>}
            {!c.builtIn && (
              <span className="del" role="button" aria-label={`Remove ${c.name} from the catalogue`} onClick={(e) => { e.stopPropagation(); if (c.library && !confirm(`Remove ${c.name} from your model library? It goes from every browser of yours (pieces already placed keep it here).`)) return; removeFromCatalog(c.id).catch((err) => alert(err instanceof Error ? err.message : String(err))); }}>×</span>
            )}
          </button>
        ); })}
      </div>
      </>)}
      {lamp && !piece && <SelectedLamp lamp={lamp} />}
      {st && stair && plan && <StairEditor plan={plan} level={stair.level} st={st} />}
      {piece && plan && (
        <>
          <div className="seglabel" style={{ marginTop: 14 }}>Selected</div>
          <input type="text" aria-label="Name" value={piece.name} onChange={(e) => edit({ name: e.target.value })} />
          <PieceOptions piece={piece} edit={edit} />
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
                ...(piece.finish ? { finish: piece.finish } : {}), ...(piece.top ? { top: piece.top } : {}), ...(piece.frontRows ? { frontRows: piece.frontRows } : {}), ...(piece.hinges ? { hinges: piece.hinges } : {}), ...(piece.shelves ? { shelves: piece.shelves } : {}), ...(piece.variant ? { variant: piece.variant } : {}), ...(piece.seats ? { seats: piece.seats } : {}), ...(piece.pot ? { pot: piece.pot } : {}),
                ...(piece.frame !== undefined ? { frame: piece.frame } : {}), ...(piece.art ? { art: piece.art } : {}),
                ...(piece.screenOn ? { screenOn: true } : {}), ...(piece.media ? { media: piece.media } : {}),
                ...(piece.faucet ? { faucet: piece.faucet } : {}), ...(piece.handle ? { handle: piece.handle } : {}), ...(piece.hang ? { hang: piece.hang } : {}), ...(piece.fabrics ? { fabrics: piece.fabrics } : {}), ...(piece.pile ? { pile: piece.pile } : {}), ...(piece.mask ? { mask: piece.mask } : {}), ...(piece.doors ? { doors: piece.doors } : {}), ...(piece.rows ? { rows: piece.rows } : {}),
                ...(piece.lie ? { lie: piece.lie } : {}), ...(piece.roll ? { roll: piece.roll } : {}), ...(piece.hinge ? { hinge: piece.hinge } : {}), ...(piece.light ? { light: piece.light } : {}), ...(piece.tinted ? { tinted: true } : {}), ...(piece.ikea ? { ikea: piece.ikea, ...(useIkea.getState().picked[`ikea:${piece.ikea}`]?.image ? { image: useIkea.getState().picked[`ikea:${piece.ikea}`]!.image } : {}) } : {}),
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
                <button className="link grow" onClick={() => set({ stair: { level: li, id: x.id }, selected: undefined, armed: undefined })}>
                  <Marquee>Stairs {k + 1}{plan.levels.length > 1 ? ` · ${levelName(plan, li).split(' (')[0]}` : ''}{x.turn ? ' · corner' : ''}{x.auto ? ' · from the scans' : ''}</Marquee>
                </button>
                <button className="link" aria-label={`Delete stairs ${k + 1}`} onClick={() => { change(deleteStair(plan, li, x.id) as Plan); if (stair?.id === x.id) set({ stair: undefined }); }}>Delete</button>
              </li>
            )))}
          </ul>
          <Tip>Every flight on the plan, even ones that are hard to tap in 3D.</Tip>
        </details>
      ) : null}
      {plan?.furniture?.length ? (
        <details className="fold" style={{ marginTop: 12 }}>
          <summary className="seglabel">Placed ({plan.furniture.length}): colours</summary>
          <ul className="list stylelist">
            {[...plan.furniture].sort((a, b) => byName(a.name, b.name)).map((f) => (
              <li key={f.id}>
                <button className="link grow" onClick={() => set({ selected: f.id, armed: undefined })}><Marquee>{f.name}</Marquee></button>
                <input type="color" aria-label={`${f.name} colour`} value={f.color} onChange={(e) => change({ ...plan, furniture: plan.furniture!.map((x) => (x.id === f.id ? { ...x, color: e.target.value } : x)) })} />
              </li>
            ))}
          </ul>
          <Tip>Undo with Ctrl+Z in View → Plan.</Tip>
        </details>
      ) : null}
      <LightsList />
    </section>
  );
}

/** The selected stairs: size, turn, shape and look, and a lock. */
function StairEditor({ plan, level, st }: { plan: Plan; level: number; st: Stair }) {
  const change = usePlan((s) => s.change), set = useTool((s) => s.set);
  const up = (patch: Partial<Stair>) => change(updateStair(plan, level, st.id, patch) as Plan);
  const n = stepCount(st.rise);
  return (
    <>
      <div className="seglabel" style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 6 }}><LockToggle locked={!!st.locked} name="the stairs" onToggle={() => up({ locked: st.locked ? undefined : true })} />Selected: stairs · {n} steps of {((st.rise / n) * 100).toFixed(0)} cm</div>
      <StairSize plan={plan} level={level} stair={st} onChange={(p) => change(p as Plan)} />
      <div className="btnrow">
        <button className="pill" disabled={!!st.locked} onClick={() => up({ angle: st.angle - Math.PI / 2 })}>⟲ 90°</button>
        <button className="pill" disabled={!!st.locked} onClick={() => up({ angle: st.angle + Math.PI / 2 })}>⟳ 90°</button>
        <button className="pill" disabled={!!st.locked} onClick={() => up(st.turn ? { turn: st.turn === 'left' ? 'right' : 'left' } : { angle: st.angle + Math.PI })}>Flip</button>
        <button className="pill" onClick={() => { change(deleteStair(plan, level, st.id) as Plan); set({ stair: undefined }); }}>Delete</button>
      </div>
      <StairOptions plan={plan} level={level} stair={st} onChange={(p) => change(p as Plan)} />
      <Tip>{st.locked ? 'Locked: it stays where it is. Unlock it (the padlock) to move it.' : 'Drag the stairs to move them, in 3D or on the plan. R turns them; Delete removes them.'}</Tip>
    </>
  );
}
