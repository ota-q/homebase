import { useState } from 'react';
import type { Furniture } from '../../lib/furniture';
import { newFurnitureId } from '../../lib/furniture';
import { usePlan } from '../../store/usePlan';
import { usePresets } from '../../store/usePresets';
import { useTool } from '../../store/useTool';
import { ProductImport } from '../ProductImport';
import { useView } from '../../store/useView';
import { angleFor, turnOf } from '../../lib/furnitureMove';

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
      <p className="note">0° faces the plan's main walls. R turns the selected piece; Delete removes it. With Move, press the middle of a piece to drag it.</p>
    </>
  );
}

/** Furniture tool: pick a piece, tap the floor to place it, drag pieces to move them. */
export function FurniturePanel() {
  const plan = usePlan((s) => s.plan), change = usePlan((s) => s.change);
  const { catalog, addToCatalog, removeFromCatalog } = usePresets();
  const { armed, selected, set } = useTool();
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
        <p className="note">Furniture stands on the floor plan. Make one from your scans, or start a blank one under Plan.</p>
      ) : (
        <p className="note">{armed ? 'Now tap the floor where it goes.' : 'Pick a piece, then tap the floor. Drag a placed piece to move it.'}</p>
      )}
      <ProductImport />
      <div className="tiles">
        {catalog.map((c) => (
          <button key={c.id} className={'tile' + (armed === c.id ? ' active' : '')} disabled={!plan} onClick={() => set({ armed: armed === c.id ? undefined : c.id, selected: undefined })}>
            <span className="swatch" style={{ background: c.color }} />
            <span>{c.name}</span>
            <small>{c.size.map((v) => v.toFixed(2)).join(' × ')}</small>
            {c.url && <a className="src" href={c.url} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} aria-label={`Open the ${c.name} product page`}>↗</a>}
            {!c.builtIn && (
              <span className="del" role="button" aria-label={`Remove ${c.name} from the catalogue`} onClick={(e) => { e.stopPropagation(); void removeFromCatalog(c.id); }}>×</span>
            )}
          </button>
        ))}
      </div>
      {piece && plan && (
        <>
          <div className="seglabel" style={{ marginTop: 14 }}>Selected</div>
          <input type="text" aria-label="Name" value={piece.name} onChange={(e) => edit({ name: e.target.value })} />
          <div className="row" style={{ marginTop: 8 }}>
            {(['Width', 'Height', 'Depth'] as const).map((l, i) => (
              <label key={l} className="num">
                {l}
                <input
                  type="text" inputMode="decimal" defaultValue={piece.size[i].toFixed(2)} key={piece.id + l + piece.size[i]}
                  onBlur={(e) => {
                    const v = parseFloat(e.target.value.replace(',', '.'));
                    if (v > 0) edit({ size: piece.size.map((s, k) => (k === i ? v : s)) as Furniture['size'] });
                  }}
                />
              </label>
            ))}
            <label className="num">Colour<input type="color" value={piece.color} onChange={(e) => edit({ color: e.target.value })} /></label>
          </div>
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
              await addToCatalog({ name: piece.name, shape: piece.shape, size: piece.size, color: piece.color });
              setSaved(`${piece.name} saved to the catalogue.`);
            }}>Save to catalogue</button>
          </div>
          {saved && <p className="note">{saved}</p>}
        </>
      )}
      {plan?.furniture?.length ? <p className="note">{plan.furniture.length} pieces placed. Undo in the plan editor (Plan → Edit plan) or Ctrl+Z there.</p> : null}
    </section>
  );
}
