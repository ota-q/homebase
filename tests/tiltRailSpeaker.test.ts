import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { CATALOG, extent, furnitureParts, tiltPivot } from '../src/lib/furniture';
import { addStair } from '../src/lib/planEdit';
import { houseModel } from '../src/lib/houseModel';
import { placeLamp } from '../src/lib/lamps';
import { arrowStep } from '../src/lib/units';

const room = { outline: [[0, 0], [4, 0], [4, 3], [0, 3]] as [number, number][], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 12, perimeter: 14 };
const plan = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ ...room }] }, { y: 2.8, height: 2.6, rooms: [] }] });
const type = (id: string) => CATALOG.find((c) => c.id === id)!;

describe('tilt', () => {
  const box = { min: [-0.5, 0, -0.2] as [number, number, number], max: [0.5, 1, 0.2] as [number, number, number] };
  it('a piece on the floor rocks on the bottom edge it tips onto', () => {
    expect(tiltPivot({ shape: 'shelf', pitch: 10 }, box)).toEqual({ pivot: [0, 0, 0.2], angle: (10 * Math.PI) / 180 });
    expect(tiltPivot({ shape: 'shelf', pitch: -10 }, box).pivot).toEqual([0, 0, -0.2]);
  });
  it('on a wall, the edge against the wall stays put', () => {
    expect(tiltPivot({ shape: 'picture', pitch: 10 }, box).pivot).toEqual([0, 0, -0.2]);
    expect(tiltPivot({ shape: 'picture', pitch: -10 }, box).pivot).toEqual([0, 1, -0.2]);
  });
  it('untilted, or a speaker (which tips on its own hinge), stays as it is', () => {
    expect(tiltPivot({ shape: 'shelf' }, box).angle).toBe(0);
    expect(tiltPivot({ shape: 'speaker', pitch: 20 }, box).angle).toBe(0);
  });
  it('a wall speaker tips on its bracket, its front turning down when tipped forward', () => {
    const t = type('speaker'), level = extent({ ...t, pitch: 0 }), down = extent({ ...t, pitch: 25 });
    const front = (pitch: number) => furnitureParts({ ...t, pitch }).find((p) => p.color === '#b8693a')!;
    expect(front(25).c[1]).toBeLessThan(front(0).c[1]);
    expect(front(25).c[2]).toBeGreaterThan(front(0).c[2]);
    expect(down.max[2]).not.toBeCloseTo(level.max[2], 3);
    // the bracket stays on the wall
    const plate = furnitureParts({ ...t, pitch: 25 })[0];
    expect(plate.c[2]).toBeCloseTo(-t.size[2] / 2 + 0.005, 6);
  });
});

describe('arrow keys', () => {
  it('move 5 mm (a quarter inch), ten times that with Shift, 1 mm with Alt', () => {
    expect(arrowStep('cm', {})).toBeCloseTo(0.005, 9);
    expect(arrowStep('m', { shiftKey: true })).toBeCloseTo(0.05, 9);
    expect(arrowStep('cm', { altKey: true })).toBeCloseTo(0.001, 9);
    expect(arrowStep('in', {})).toBeCloseTo(0.0254 / 4, 9);
  });
});

describe('wooden handrail on black bars', () => {
  it('a railing runs bars all the way down under a wooden rail, no posts', () => {
    const p = plan();
    p.levels[0].rooms[0].items = [{ id: 'r', kind: 'railing', loop: -1, edge: 0, d: 2, width: 2, height: 1, sill: 0, rail: 'woodbars', barGap: 0.1 }];
    const s = houseModel(p).solids, bars = s.filter((x) => x.m === 'rail');
    expect(bars.length).toBe(21);
    expect(new Set(bars.map((b) => b.s.map((v) => v.toFixed(4)).join(','))).size).toBe(1); // all the same
    expect(bars.every((b) => b.color === '#1c1d20' && b.c[1] - b.s[1] / 2 < 0.001)).toBe(true);
    expect(s.filter((x) => x.m === 'doorWood')).toHaveLength(1);
  });
  it('stairs take it too, in black and wood whatever the stairs are painted', () => {
    const r = addStair(plan(), 0, [2, 1.5]), st = r.plan.levels[0].stairs![0];
    const p = { ...r.plan, levels: r.plan.levels.map((l, i) => (i ? l : { ...l, stairs: [{ ...st, railing: 'woodbars' as const, wall: 'none' as const, color: '#ff0000' }] })) };
    const s = houseModel(p).solids;
    expect(s.filter((x) => x.m === 'rail').every((b) => b.color === '#1c1d20')).toBe(true);
    expect(s.filter((x) => x.m === 'doorWood')).toHaveLength(2);
  });
});

describe('new pieces', () => {
  it('an HVAC unit has its grille of slats, or a door only', () => {
    const slats = (id: string) => furnitureParts(type(id)).filter((p) => p.rot && Math.abs(p.rot[0] - 0.65) < 1e-6).length;
    expect(slats('hvac')).toBeGreaterThan(10);
    expect(slats('hvacplain')).toBe(0);
  });
  it('a desk chair stands on five casters', () => {
    const parts = furnitureParts(type('deskchair')), ext = extent(type('deskchair'));
    expect(parts.filter((p) => p.kind === 'cyl' && p.s[0] === 0.028)).toHaveLength(5);
    expect(ext.min[1]).toBeGreaterThanOrEqual(-0.001);
  });
  it('a concrete pendant hangs from the ceiling', () => {
    const at = placeLamp('concrete', plan(), [2, 0, 1.5], [0, 1, 0]);
    expect(at.mount).toBeCloseTo(2.6, 6);
    expect(at.position[1]).toBeCloseTo(1.85, 6);
  });
});
