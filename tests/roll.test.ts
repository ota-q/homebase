import { describe, expect, it } from 'vitest';
import { CATALOG, extent, laidSize, placeFurniture, rollBox, tiltPivot, uprightExtent, MAX_PITCH } from '../src/lib/furniture';

const piece = (id: string, set = {}) => ({ ...placeFurniture(CATALOG.find((c) => c.id === id)!, 0, [0, 0]), ...set });
const close = (a: number[], b: number[], d = 6) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], d));

describe('roll', () => {
  it('upside down keeps its size and stands on the floor, centred', () => {
    const f = piece('armchair'), up = uprightExtent(f), e = extent({ ...f, roll: 180 });
    expect(e.min[1]).toBeCloseTo(0);
    expect(e.max[1]).toBeCloseTo(up.max[1] - up.min[1]);
    expect(e.max[0] - e.min[0]).toBeCloseTo(up.max[0] - up.min[0]);
    expect((e.min[0] + e.max[0]) / 2).toBeCloseTo(0);
    close(laidSize({ ...f, roll: 180 }), f.size);
  });

  it('a quarter turn swaps width and height, either way', () => {
    const f = piece('deskchair');
    for (const roll of [90, -90]) {
      const [w, h, d] = laidSize({ ...f, roll });
      close([w, h, d], [f.size[1], f.size[0], f.size[2]]);
      const e = extent({ ...f, roll });
      expect(e.min[1]).toBeCloseTo(0);
    }
  });

  it('turns the right way: + takes the top to its right (+x)', () => {
    const b = { min: [-0.1, 0, -0.1] as [number, number, number], max: [0.1, 1, 0.1] as [number, number, number] };
    const r = rollBox(30, b);
    // the top (0, 1) turned by the angle three uses lands right of centre, before the shift
    const x = -Math.sin(r.angle) * 1;
    expect(x).toBeGreaterThan(0);
    expect(r.min[1]).toBe(0);
  });

  it('wraps round: 270 is −90, and none is the same as upright', () => {
    const f = piece('armchair');
    close(laidSize({ ...f, roll: 270 }), laidSize({ ...f, roll: -90 }));
    expect(extent({ ...f, roll: 360 })).toEqual(extent(f));
  });

  it('tilts as far as onto its front or back', () => {
    expect(MAX_PITCH).toBe(90);
    const f = piece('armchair', { pitch: 90 });
    expect(tiltPivot(f, extent(f)).angle).toBeCloseTo(Math.PI / 2);
  });
});
