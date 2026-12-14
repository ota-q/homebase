import { describe, expect, it } from 'vitest';
import type { Floorplan, Pt } from '../src/lib/floorplan';
import { houseModel } from '../src/lib/houseModel';
import { addItem, addLevel, addStair, updateStair } from '../src/lib/planEdit';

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
    expect(steps.length).toBe(15);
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
