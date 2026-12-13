import { ITEM_DEFAULTS } from '../../lib/openings';
import { usePlan } from '../../store/usePlan';
import { useView } from '../../store/useView';
import { WALL_KINDS } from '../LabelMenu';

/** Label tool: tap a wall, floor or stairs to tag it. Also the sizes new tags start at. */
export function LabelPanel() {
  const plan = usePlan((s) => s.plan), setEditing = usePlan((s) => s.setEditing);
  const { itemSizes, setItemSize } = useView();
  const level = usePlan((s) => s.level);
  const lvl = plan?.levels[level];
  const counts = new Map<string, number>();
  for (const r of lvl?.rooms ?? []) for (const it of r.items ?? []) counts.set(it.kind, (counts.get(it.kind) ?? 0) + 1);
  return (
    <section>
      <h2>Label</h2>
      <p className="note">
        Tap a wall to tag a window, door, sliding glass door, barn door, mirror, railing or opening. Tap a floor to name the room,
        mark it as a balcony, or add stairs. Found in the scans automatically where possible; fix anything here.
      </p>
      {lvl && (
        <p className="note">
          On this floor: {counts.size ? [...counts].map(([k, n]) => `${n} ${ITEM_DEFAULTS[k as keyof typeof ITEM_DEFAULTS].label.toLowerCase()}${n > 1 ? 's' : ''}`).join(', ') : 'no tags yet'}
          {lvl.stairs?.length ? `, ${lvl.stairs.length} stairs` : ''}.
        </p>
      )}
      {plan && <button className="pill" onClick={() => setEditing(true)}>Exact sizes: open the plan editor</button>}
      <div className="seglabel" style={{ marginTop: 14 }}>New tags start at (m)</div>
      <table className="sizes">
        <thead><tr><th /><th>Width</th><th>Height</th><th>Sill</th><th /></tr></thead>
        <tbody>
          {WALL_KINDS.filter((k) => k !== 'railing').map((k) => {
            const cur = itemSizes[k] ?? ITEM_DEFAULTS[k];
            const put = (patch: Partial<typeof cur>) => {
              const next = { width: cur.width, height: cur.height, sill: cur.sill, ...patch };
              if (Object.values(next).every((v) => Number.isFinite(v) && v >= 0)) setItemSize(k, next);
            };
            return (
              <tr key={k}>
                <td>{ITEM_DEFAULTS[k].label}</td>
                {(['width', 'height', 'sill'] as const).map((f) => (
                  <td key={f}>
                    <input
                      type="text" inputMode="decimal" aria-label={`${ITEM_DEFAULTS[k].label} ${f}`} defaultValue={cur[f].toFixed(2)} key={`${k}${f}${cur[f]}`}
                      onBlur={(e) => put({ [f]: parseFloat(e.target.value.replace(',', '.')) })}
                    />
                  </td>
                ))}
                <td>{itemSizes[k] && <button className="link" onClick={() => setItemSize(k, undefined)} aria-label={`Reset ${ITEM_DEFAULTS[k].label}`}>reset</button>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
