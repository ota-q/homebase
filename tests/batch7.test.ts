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

import { addItem } from '../src/lib/planEdit';
import { updateItem } from '../src/lib/planEdit';

describe('a window over a door (a transom)', () => {
  const ref = { level: 0, room: 0, loop: -1 };
  it('stays in line with the door after the door moves, and sits in the door frame, not behind it', () => {
    const d = addItem(plan(), ref, 0, 1.2, 'door');
    let p = addItem(d.plan, ref, 0, 1.25, 'window').plan;
    const door = p.levels[0].rooms[0].items!.find((x) => x.kind === 'door')!;
    p = updateItem(p, 0, door.id, { d: 1.5, width: 1 });
    const s = houseModel(p).solids;
    const glass = s.filter((x) => x.m === 'glass' && x.c[1] > 2.04);
    expect(glass).toHaveLength(1);
    expect(glass[0].c[0]).toBeCloseTo(1.5, 2);
    expect(glass[0].s[0]).toBeCloseTo(1, 2);
    // no window frame set back in the wall's middle: the bars round it are the door's, the wall's full depth
    expect(s.some((x) => x.m === 'frame' && x.c[1] > 2.04 && x.s[2] < 0.1)).toBe(false);
    // nothing pokes out above the wall
    expect(Math.max(...s.map((x) => x.c[1] + x.s[1] / 2))).toBeLessThanOrEqual(2.6 + 1e-6);
  });
});

describe('standing desk', () => {
  it('a finish goes on the top; the frame keeps the colour', () => {
    const parts = furnitureParts(piece('Standing desk, oak top'));
    expect(parts.filter((p) => p.base).length).toBeGreaterThanOrEqual(4);
    expect(parts.filter((p) => !p.base && !p.color)).toHaveLength(1);
  });
});

import { SCREEN_SIZES, screenArea, sizedScreen } from '../src/lib/furniture';

describe('screen sizes', () => {
  it('a 65-inch TV is about 1.44 m by 0.81 m of picture', () => {
    const [w, h] = screenArea(SCREEN_SIZES.walltv!.find((z) => z.key === '65')!);
    expect(w).toBeCloseTo(1.439, 2);
    expect(h).toBeCloseTo(0.809, 2);
  });
  it('picking a size resizes a wall TV, monitor or laptop so its screen is that size', () => {
    for (const [name, key] of [['Wall-mounted TV', '75'], ['Computer monitor', '34w'], ['Laptop', '14']] as const) {
      const f = { ...piece(name), ...sizedScreen(piece(name), key) };
      const scr = furnitureParts(f).find((p) => p.screen)!;
      const z = SCREEN_SIZES[f.shape]!.find((x) => x.key === key)!;
      const diag = Math.hypot(scr.s[0], scr.s[1]) / 0.0254;
      expect(Math.abs(diag - z.inches)).toBeLessThan(1);
    }
  });
  it('a TV unit keeps its stand and changes its TV', () => {
    const t = piece('TV unit'), f = { ...t, ...sizedScreen(t, '85') };
    expect(f.size).toEqual(t.size);
    const scr = furnitureParts(f).find((p) => p.screen)!;
    expect(Math.hypot(scr.s[0], scr.s[1]) / 0.0254).toBeGreaterThan(84);
  });
});
