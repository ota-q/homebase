import { describe, expect, it } from 'vitest';
import type { Floorplan, Pt } from '../src/lib/floorplan';
import { houseModel } from '../src/lib/houseModel';
import { addItem, addLevel, addMezzanine, addRoom, addStair, makeMezzanine, updateItem, updateStair } from '../src/lib/planEdit';

const sq: Pt[] = [[0, 0], [4, 0], [4, 3], [0, 3]];
const base = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.5, rooms: [{ outline: sq, holes: [], heights: [2.5, 2.5, 2.5, 2.5], holeHeights: [], area: 12, perimeter: 14 }] }] });
const R = { level: 0, room: 0, loop: -1 };

describe('clean house model', () => {
  it('builds a closed box of walls with floor and ceiling', () => {
    const { solids, surfaces } = houseModel(base());
    expect(solids.filter((s) => s.m === 'wall')).toHaveLength(4);
    expect(surfaces.map((s) => s.kind).sort()).toEqual(['ceiling', 'floor']);
  });

  it('cuts a window into its wall: wall below and above, glass between', () => {
    const p = addItem(base(), R, 0, 2, 'window').plan; // 1.2 wide, sill 0.9, 1.2 high, centred at x = 2
    const walls = houseModel(p).solids.filter((s) => s.m === 'wall' && Math.abs(s.c[2] + 0.05) < 1e-6);
    // left of it, right of it, under the sill, over the head
    expect(walls).toHaveLength(4);
    const under = walls.find((w) => Math.abs(w.c[1] - 0.45) < 1e-6)!;
    expect(under.s[0]).toBeCloseTo(1.2, 6);
    const glass = houseModel(p).solids.filter((s) => s.m === 'glass');
    expect(glass).toHaveLength(1);
    expect(glass[0].c[1]).toBeCloseTo(1.5, 6);
  });

  it('a door goes to the floor; a mirror leaves the wall whole', () => {
    let p = addItem(base(), R, 1, 1.5, 'door').plan;
    p = addItem(p, R, 2, 2, 'mirror').plan;
    const s = houseModel(p).solids;
    const right = s.filter((w) => w.m === 'wall' && Math.abs(w.c[0] - 4.05) < 1e-6);
    expect(right.some((w) => w.c[1] - w.s[1] / 2 < 0.01 && Math.abs(w.c[2] - 1.5) < 0.3)).toBe(false); // nothing at the floor in the doorway
    expect(s.filter((w) => w.m === 'door')).toHaveLength(1);
    expect(s.filter((w) => w.m === 'wall' && Math.abs(w.c[2] - 3.05) < 1e-6)).toHaveLength(1);
    expect(s.filter((w) => w.m === 'mirror')).toHaveLength(1);
  });

  it('stairs climb to the floor above in steps', () => {
    let p = addLevel(base(), 2.7);
    p = addStair(p, 0, [2, 1.5]).plan;
    const steps = houseModel(p).solids.filter((s) => s.m === 'stair');
    // each step: the block down to the floor, and a tread on it with rounded edges
    expect(steps.length).toBe(30);
    expect(steps.filter((s) => s.round).length).toBe(15);
    expect(Math.max(...steps.map((s) => s.c[1] + s.s[1] / 2))).toBeCloseTo(2.7, 6);
  });

  it('floating stairs are thick treads with open space under them, railed on the open side', () => {
    let p = addLevel(base(), 2.7);
    const r = addStair(p, 0, [2, 1.5]);
    p = updateStair(r.plan, 0, r.id, { style: 'floating', wall: 'left' });
    const solids = houseModel(p).solids;
    const treads = solids.filter((s) => s.m === 'stair');
    expect(treads).toHaveLength(15);
    for (const t of treads) expect(t.s[1]).toBeCloseTo(0.07, 6);
    expect(Math.min(...treads.map((t) => t.c[1] - t.s[1] / 2))).toBeGreaterThan(0.1);
    // one glass panel and one handrail, on the right only
    expect(solids.filter((s) => s.m === 'glass')).toHaveLength(1);
    expect(solids.filter((s) => s.m === 'rail' && s.rz)).toHaveLength(1);
  });

  it('open stairs sit on two stringers', () => {
    let p = addLevel(base(), 2.7);
    const r = addStair(p, 0, [2, 1.5]);
    p = updateStair(r.plan, 0, r.id, { style: 'open', finish: 'black', railing: 'none' });
    const solids = houseModel(p).solids;
    expect(solids.filter((s) => s.m === 'stairBlack')).toHaveLength(15);
    expect(solids.filter((s) => s.m === 'rail' && s.rz)).toHaveLength(2);
  });
});

describe('walls with depth, flips and stacking', () => {
  it('stacks a window above a door on the same stretch of wall', () => {
    let p = addItem(base(), R, 0, 2, 'door').plan; // 0.82 wide, 2.04 high
    p = addItem(p, R, 0, 2, 'window').plan;
    const win = p.levels[0].rooms[0].items![1];
    p = updateItem(p, 0, win.id, { sill: 2.1, height: 0.3, width: 0.82 });
    const s = houseModel(p).solids;
    const front = s.filter((w) => w.m === 'wall' && Math.abs(w.c[2] + 0.05) < 1e-6 && Math.abs(w.c[0] - 2) < 0.3);
    // between door head and window sill, and over the window (kept under the door's top trim, below the ceiling): wall; nothing at the floor
    expect(front.map((w) => +(w.c[1] - w.s[1] / 2).toFixed(2)).sort()).toEqual([2.04, 2.37]);
    expect(s.filter((w) => w.m === 'glass')).toHaveLength(1);
    expect(s.filter((w) => w.m === 'door')).toHaveLength(1);
  });

  it('swings a door the other way when flipped', () => {
    const p = addItem(base(), R, 0, 2, 'door').plan;
    const id = p.levels[0].rooms[0].items![0].id;
    const leaf = (q: Floorplan) => houseModel(q).solids.find((x) => x.m === 'door')!;
    const a = leaf(p), b = leaf(updateItem(p, 0, id, { hingeEnd: true })), c = leaf(updateItem(p, 0, id, { outward: true }));
    expect(a.c[2]).toBeGreaterThan(0); // into the room (+z)
    expect(c.c[2]).toBeLessThan(-0.05); // out of it
    expect(Math.sign(a.c[0] - 2)).toBe(-Math.sign(b.c[0] - 2)); // hinge on the other side
  });

  it('divides window panes and adds skirting', () => {
    let p = addItem(base(), R, 0, 2, 'window').plan;
    const id = p.levels[0].rooms[0].items![0].id;
    const frames = (q: Floorplan) => houseModel(q).solids.filter((x) => x.m === 'frame').length;
    const one = frames(p);
    p = updateItem(p, 0, id, { panes: 'double' });
    expect(frames(p)).toBe(one + 1);
    expect(houseModel(base()).solids.filter((x) => x.m === 'trim').length).toBe(4);
  });

  it('runs floors and ceilings in under the walls', () => {
    const f = houseModel(base()).surfaces.find((x) => x.kind === 'floor')!;
    expect(Math.min(...f.outline.map((q) => q[0]))).toBeCloseTo(-0.095, 3);
  });
});

describe('mezzanine', () => {
  it('rails the open edges over a double-height room and keeps the backed one a wall', () => {
    // a 6 × 4 m room, 5 m high; a mezzanine 2 m deep along its back wall (z = 4)
    let p: Floorplan = { angle: 0, levels: [{ y: 0, height: 5, rooms: [{ outline: [[0, 0], [6, 0], [6, 4], [0, 4]], holes: [], heights: [5, 5, 5, 5], holeHeights: [], area: 24, perimeter: 20 }] }] };
    p = addLevel(p, 2.6, 2.4);
    p = addRoom(p, 1, [3, 3], 6, 2);
    p = makeMezzanine(p, 1, 0);
    const r = p.levels[1].rooms[0];
    expect(r.kind).toBe('mezzanine');
    const rails = (r.items ?? []).filter((it) => it.kind === 'railing');
    // only the front edge (z = 2) is open: the sides and back stand on the tall walls below
    expect(rails).toHaveLength(1);
    expect(r.heights.filter((h) => h === 1)).toHaveLength(1);
    const m = houseModel(p);
    expect(m.solids.filter((s) => s.m === 'glass' && s.c[1] > 2.6)).toHaveLength(1);
  });

  it('adds a mezzanine above a tap, making the floor if needed', () => {
    const p = { ...base(), levels: [{ ...base().levels[0], height: 5, rooms: [{ ...base().levels[0].rooms[0], heights: [5, 5, 5, 5] }] }] };
    const r = addMezzanine(p, 0, [2, 1.5]);
    expect(r.plan.levels).toHaveLength(2);
    expect(r.plan.levels[1].rooms[0].kind).toBe('mezzanine');
  });
});
