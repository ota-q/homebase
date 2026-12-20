import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { houseModel } from '../src/lib/houseModel';
import { setWallLook } from '../src/lib/planEdit';
import { CATALOG, HANDLED, furnitureParts, placeFurniture } from '../src/lib/furniture';

const sq = { outline: [[0, 0], [4, 0], [4, 3], [0, 3]] as [number, number][], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 12, perimeter: 14 };
const plan = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ ...sq }] }] });
const piece = (name: string) => {
  const c = CATALOG.find((x) => x.name === name);
  if (!c) throw new Error('no ' + name);
  return placeFurniture(c, 0, [0, 0], 0);
};
const finite = (ps: ReturnType<typeof furnitureParts>) => ps.every((p) => [...p.c, ...p.s].every(Number.isFinite));

describe('wall facings', () => {
  it('a whole room faced in tile gives its wall solids the look; one wall can go back to paint', () => {
    let p = setWallLook(plan(), 0, 0, -1, undefined, { kind: 'tile', pattern: 'hex' });
    const walls = houseModel(p).solids.filter((s) => s.m === 'wall');
    expect(walls.length).toBeGreaterThan(3);
    expect(walls.every((s) => s.look?.kind === 'tile')).toBe(true);
    p = setWallLook(p, 0, 0, -1, 0, { kind: 'paint' });
    const after = houseModel(p).solids.filter((s) => s.m === 'wall');
    expect(after.some((s) => !s.look)).toBe(true);
    expect(after.some((s) => s.look?.kind === 'tile')).toBe(true);
  });
  it('paint as the whole room clears the facing', () => {
    let p = setWallLook(plan(), 0, 0, -1, undefined, { kind: 'wood' });
    p = setWallLook(p, 0, 0, -1, undefined, undefined);
    expect(houseModel(p).solids.some((s) => s.look)).toBe(false);
  });
});

describe('new pieces and options', () => {
  it('curved pieces are made of finite parts', () => {
    for (const n of ['Humidifier', 'Open bin', 'TV unit']) expect(finite(furnitureParts(piece(n)))).toBe(true);
  });
  it('handles can be taken off', () => {
    const shapes = Object.keys(HANDLED);
    expect(shapes.length).toBeGreaterThan(5);
    for (const c of CATALOG.filter((x) => shapes.includes(x.shape)).slice(0, 8)) {
      const f = placeFurniture(c, 0, [0, 0], 0);
      const metal = (h: 'knob' | 'none') => furnitureParts({ ...f, handle: h }).filter((p) => p.metal).length;
      expect(metal('none')).toBeLessThanOrEqual(metal('knob'));
    }
  });
  it('the TV stands on two feet, not a pedestal', () => {
    const f = piece('TV unit'), legs = furnitureParts(f).filter((p) => p.kind === 'cyl' && p.c[1] > f.size[1]);
    expect(legs.length).toBe(4);
    expect(new Set(legs.map((p) => Math.sign(p.c[0]))).size).toBe(2);
  });
});
