import type { TileLayout, WallLook } from '../lib/floorplan';
import { WALL_LOOKS } from '../scene/wallTextures';
import { NumberField } from './NumberField';

/** Common tile sizes on walls and ceilings, m: an edge (or width), or width × height for rectangles. */
export const WALL_TILE_SIZES: Record<string, (number | [number, number])[]> = {
  square: [0.05, 0.1, 0.15, 0.2, 0.3, 0.6],
  // mosaic minis (1 × 2 inch, 2 × 4 inch) up to large format, and one stood on end
  subway: [[0.0508, 0.0254], [0.05, 0.025], [0.1016, 0.0508], [0.15, 0.075], [0.2, 0.1], [0.3, 0.075], [0.3, 0.1], [0.6, 0.3], [0.075, 0.3]],
  hex: [0.1, 0.15, 0.2, 0.3],
  herringbone: [0.05, 0.075, 0.1, 0.15],
  fish: [0.075, 0.1, 0.15, 0.2],
};

export const cm = (v: number) => `${+(v * 100).toFixed(1)}`;
/** A size in whole inches (a 2 × 1 inch mosaic), shown in inches; others in cm. */
const inch = (v: number) => Math.abs(v / 0.0254 - Math.round(v / 0.0254)) < 1e-3;
const sizeLabel = (pw: number, ph: number) => (inch(pw) && inch(ph) ? `${Math.round(pw / 0.0254)} × ${Math.round(ph / 0.0254)}″` : `${cm(pw)} × ${cm(ph)}`);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-4;

/** A tile look's size: a row of common sizes, the exact width (and height), and for rectangles how they're laid. */
export function TileSize({ look, onChange, label = 'Tile' }: { look: WallLook; onChange: (patch: Partial<WallLook>) => void; label?: string }) {
  const pattern = look.pattern ?? 'square', rect = pattern === 'subway';
  const w = look.size ?? WALL_LOOKS.tile.size, ratio = rect ? look.ratio ?? 2 : 1, h = w / ratio;
  const presets = WALL_TILE_SIZES[pattern] ?? [];
  const layout: TileLayout = look.layout ?? 'brick';
  return (
    <>
      {rect && (
        <>
          <div className="seglabel">{label} layout</div>
          <div className="seg" role="group" aria-label={`${label} layout`}>
            <button className={layout === 'brick' ? 'active' : ''} aria-pressed={layout === 'brick'} onClick={() => onChange({ layout: undefined })}>Offset (subway)</button>
            <button className={layout === 'grid' ? 'active' : ''} aria-pressed={layout === 'grid'} onClick={() => onChange({ layout: 'grid' })}>Straight grid</button>
          </div>
        </>
      )}
      <div className="seglabel">{label} size{rect ? '' : ', cm'}</div>
      <div className="seg seg3" role="group" aria-label={`${label} size`}>
        {presets.map((p) => {
          const [pw, ph] = Array.isArray(p) ? p : [p, p], on = near(pw, w) && (!rect || near(ph, h));
          return (
            <button key={`${pw}x${ph}`} className={on ? 'active' : ''} aria-pressed={on} onClick={() => onChange(rect ? { size: pw, ratio: pw / ph } : { size: pw })}>
              {rect ? sizeLabel(pw, ph) : cm(pw)}
            </button>
          );
        })}
      </div>
      <div className="row" style={{ marginTop: 6, alignItems: 'flex-end' }}>
        <NumberField label={rect ? 'Width' : pattern === 'herringbone' ? 'Plank width' : pattern === 'square' ? 'Edge' : 'Width'} value={w} min={0.01} max={2} onCommit={(v) => onChange(rect ? { size: v, ratio: v / h } : { size: v })} />
        {rect && <NumberField label="Height" value={h} min={0.01} max={2} onCommit={(v) => onChange({ ratio: w / v })} />}
      </div>
    </>
  );
}
