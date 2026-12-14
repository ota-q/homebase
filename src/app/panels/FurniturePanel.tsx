import { useState } from 'react';
import type { Furniture } from '../../lib/furniture';
import { newFurnitureId } from '../../lib/furniture';
import { usePlan } from '../../store/usePlan';
import { usePresets } from '../../store/usePresets';
import { useTool } from '../../store/useTool';
import { ProductImport } from '../ProductImport';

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
          <div className="btnrow">
            <button className="pill" onClick={() => edit({ angle: piece.angle + Math.PI / 12 })}>⟲ 15°</button>
            <button className="pill" onClick={() => edit({ angle: piece.angle - Math.PI / 12 })}>⟳ 15°</button>
            <button className="pill" onClick={() => edit({ angle: piece.angle + Math.PI / 2 })}>Turn 90°</button>
          </div>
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
