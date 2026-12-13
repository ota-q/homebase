import { describe, expect, it } from 'vitest';
import { CATALOG, footprint, hitsFurniture, placeFurniture } from '../src/lib/furniture';

describe('furniture', () => {
  it('footprints turn with the piece, and hit tests match them', () => {
    const f = placeFurniture(CATALOG[0], 0, [1, 2], Math.PI / 2);
    const fp = footprint(f);
    const xs = fp.map((p) => p[0]), zs = fp.map((p) => p[1]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(0.92, 6); // depth now runs along x
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(2.1, 6);
    expect(hitsFurniture(f, [1.4, 2.9])).toBe(true);
    expect(hitsFurniture(f, [1.6, 2])).toBe(false);
  });
});
