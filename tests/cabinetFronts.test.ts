import { describe, expect, it } from 'vitest';
import { CATALOG, frontKinds, frontList, furnitureParts, placeFurniture, setHinge, type Furniture } from '../src/lib/furniture';

const counter = (patch: Partial<Furniture> = {}): Furniture => ({ ...placeFurniture(CATALOG.find((c) => c.shape === 'counter' && c.size[0] > 1)!, 0, [0, 0]), doors: 2, ...patch });
const slabs = (f: Furniture) => {
  const m = new Map<number, ReturnType<typeof furnitureParts>[number]>();
  for (const p of furnitureParts(f)) if (p.door !== undefined && p.kind === 'box' && (!m.get(p.door) || p.s[0] * p.s[1] > m.get(p.door)!.s[0] * m.get(p.door)!.s[1])) m.set(p.door, p);
  return m;
};

describe('cabinet fronts', () => {
  it('without rows or hinges of its own, a cabinet is drawn as before', () => {
    const f = counter();
    expect(frontList(f).map((x) => x.kind)).toEqual(['door', 'door']);
    expect(furnitureParts({ ...f, hinges: undefined })).toEqual(furnitureParts(f));
  });
  it('a row of drawers above a row of doors: drawers on top, numbered first', () => {
    const f = counter({ frontRows: [{ kind: 'drawers', n: 2 }, { kind: 'doors', n: 2 }] });
    expect(frontList(f).map((x) => x.kind)).toEqual(['drawer', 'drawer', 'door', 'door']);
    const s = slabs(f);
    expect(s.size).toBe(4);
    expect(s.get(0)!.c[1]).toBeGreaterThan(s.get(2)!.c[1]);
    // doors take twice the drawers' height
    expect(s.get(2)!.s[1] / s.get(0)!.s[1]).toBeCloseTo(2, 1);
    expect(furnitureParts(f).filter((p) => p.drawer).length).toBeGreaterThan(2);
    expect(frontKinds(f).slice(0, 2)).toEqual(['drawer', 'drawer']);
  });
  it('a drawer pulls out with its box, and a shelf divides the rows inside', () => {
    const f = counter({ frontRows: [{ kind: 'drawers', n: 1 }, { kind: 'doors', n: 2 }] });
    const shut = slabs(f).get(0)!, out = { ...f, fronts: ['open' as const] };
    const parts = furnitureParts(out), front = slabs(out).get(0)!;
    expect(front.c[2]).toBeGreaterThan(shut.c[2] + 0.2);
    expect(parts.filter((p) => p.drawer && p.door === 0).length).toBeGreaterThan(4);
    // the shelf where the rows meet runs the width of the carcass
    const join = shut.c[1] - shut.s[1] / 2;
    expect(parts.some((p) => !p.door && p.s[1] < 0.02 && Math.abs(p.c[1] - join) < 0.01 && p.s[0] > 1)).toBe(true);
  });
  it('each door hangs its own way, its handle by its free edge', () => {
    const f = counter({ hinges: setHinge(undefined, 2, 0, 'right') });
    expect(frontKinds(f)).toEqual(['right', 'right']);
    const d = slabs(f).get(0)!, handle = furnitureParts(f).find((p) => p.door === 0 && p.metal)!;
    expect(handle.c[0]).toBeLessThan(d.c[0]);
    // opened, it swings about its right edge: its left edge comes forward
    const open = slabs({ ...f, fronts: ['open'] }).get(0)!;
    expect(open.rot?.[1]).toBeGreaterThan(0);
  });
  it('a door hung from the top lifts up, the others still swing', () => {
    const f = counter({ hinges: [null, 'top'], fronts: ['open', 'open'] });
    expect(frontKinds(f)).toEqual(['left', 'top']);
    const s = slabs(f);
    expect(s.get(1)!.rot?.[0]).toBeLessThan(0);
    expect(s.get(0)!.rot?.[1]).toBeLessThan(0);
  });
});
