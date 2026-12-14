import type { StitchResult } from '../lib/stitch';
import { useScans } from '../store/useScans';
import { useStitch } from '../store/useStitch';

const describe = (r: StitchResult) => {
  if (r.quality === 'anchor') return 'Stayed put (anchor).';
  if (r.quality === 'failed')
    return r.overlap && r.overlap > 0.06
      ? "Not moved: the only matches put a wall across open floor. Add a scan that overlaps both, or rescan with more of the shared room in view."
      : "Not moved: couldn't find enough shared walls. Scans need about 1 m of overlap with something distinct in it.";
  const fit = `Walls line up within ${r.errorCm!.toFixed(1)} cm, ${Math.round(r.overlap! * 100)}% shared.`;
  if (r.quality === 'good') return `Placed. ${fit}`;
  const why = r.slides ? ' The shared walls all run one way, so it could be off along them.' : r.ambiguous ? ' Another spot fit almost as well.' : '';
  return `Placed, please check. ${fit}${why}`;
};

const badge: Record<StitchResult['quality'], string> = { anchor: '•', good: '✓', check: '?', failed: '✕' };

export function StitchControls() {
  const { scans, selected } = useScans();
  const { busy, progress, error, results, before, stitchAll, undo, dismiss } = useStitch();
  const visible = scans.filter((s) => s.visible);
  if (visible.length < 2) return null;
  const anchor = visible.find((s) => s.id === selected) ?? visible[0];
  const name = (id: string) => scans.find((s) => s.id === id)?.name ?? 'Scan';

  return (
    <div className="stitch">
      <div className="row">
        <button className="on" disabled={busy} onClick={() => stitchAll(anchor.id)}>
          {busy ? progress ?? 'Working…' : 'Auto-stitch scans'}
        </button>
      </div>
      <small>
        Lines up the {visible.length} shown scans by their walls and floor. <b>{anchor.name}</b> stays put (tap a scan to choose).
      </small>
      {error && <p className="warn">{error}</p>}
      {results.length > 0 && (
        <ul className="results">
          {results.map((r) => (
            <li key={r.id} className={r.quality}>
              <span className="badge">{badge[r.quality]}</span> <b>{name(r.id)}</b>: {describe(r)}
            </li>
          ))}
        </ul>
      )}
      {results.length > 0 && (
        <div className="row">
          <button onClick={dismiss}>Keep</button>
          {before && <button onClick={undo}>Undo</button>}
        </div>
      )}
    </div>
  );
}
