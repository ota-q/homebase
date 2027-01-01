import { describe, expect, it } from 'vitest';
import { hasWinders, landingSteps, stairShape, stepCount } from '../src/lib/stairs';
import { trackHeads } from '../src/lib/lamps';
import type { Stair } from '../src/lib/openings';

const stair = (extra: Partial<Stair> = {}): Stair => ({ id: 's', at: [0, 0], angle: 0, length: 3, width: 0.9, rise: 2.7, turn: 'right', ...extra } as Stair);
const area = (p: [number, number][]) => Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;

describe('corner stairs on pie-slice steps (winders)', () => {
  it('a square landing is one step; winders make it three, each a step up', () => {
    const n = stepCount(2.7);
    const plain = stairShape(stair()), w = stairShape(stair({ winders: true }));
    expect(plain.winders).toBeUndefined();
    expect(w.winders).toHaveLength(3);
    const k1 = landingSteps(stair({ winders: true }));
    expect(w.winders!.map((x) => x.top)).toEqual([1, 2, 3].map((k) => (k1 + k) * w.riser));
    // every step still there: first flight, three winders, second flight
    expect(w.flights[0].steps + 3 + w.flights[1].steps).toBe(n);
    expect(w.flights[1].y0).toBeCloseTo((k1 + 3) * w.riser, 9);
  });

  it('the three slices fan from the inner corner and fill the landing square', () => {
    const w = stairShape(stair({ winders: true }));
    const total = w.winders!.reduce((a, x) => a + area(x.poly), 0);
    expect(total).toBeCloseTo(0.9 * 0.9, 6);
    const pivot = w.winders![0].poly[0];
    for (const x of w.winders!) expect(x.poly[0]).toEqual(pivot);
  });

  it('too few steps for winders: a plain landing', () => {
    const s = stair({ winders: true, rise: 0.7 });
    expect(hasWinders(s)).toBe(false);
    expect(stairShape(s).winders).toBeUndefined();
  });
});

describe('track lights', () => {
  it('unset, a track is its spots spread evenly', () => {
    const h = trackHeads({ length: 2, heads: 4 });
    expect(h.map((x) => x.kind)).toEqual(['spot', 'spot', 'spot', 'spot']);
    expect(h.map((x) => x.at)).toEqual([-0.75, -0.25, 0.25, 0.75]);
  });
  it('set, it is whatever hangs on it, spots and pendants mixed', () => {
    const track = [{ kind: 'concrete' as const, at: -0.4, drop: 0.8 }, { kind: 'spot' as const, at: 0.3 }];
    expect(trackHeads({ length: 2, heads: 4, track })).toBe(track);
  });
});
