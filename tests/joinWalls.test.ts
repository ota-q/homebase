import { describe, expect, it } from 'vitest';
import type { Floorplan, PlanRoom, Pt } from '../src/lib/floorplan';
import { houseModel, offsetLoop } from '../src/lib/houseModel';
import { itemCentre, joinWalls, sharedWalls } from '../src/lib/planEdit';
import type { WallItem } from '../src/lib/openings';

const room = (outline: Pt[], h: number, extra: Partial<PlanRoom> = {}): PlanRoom => ({ outline, holes: [], heights: outline.map(() => h), holeHeights: [], area: 0, perimeter: 0, ...extra });
const win = (id: string, edge: number, d: number, sill = 0.9, height = 1.2): WallItem => ({ id, kind: 'window', loop: -1, edge, d, width: 0.8, sill, height });

// a living room 5 × 4 and, south of it, a balcony 3 × 1.5 along part of its bottom wall
// living: bottom wall is edge 0, (0,0)→(5,0); balcony: top wall is edge 2, (4,0)→(1,0)
const plan = (): Floorplan => ({
  angle: 0,
  levels: [{
    y: 0, height: 2.6, rooms: [
      room([[0, 0], [5, 0], [5, 4], [0, 4]], 2.6, { area: 20, items: [win('l1', 0, 0.6)] }),
      room([[1, -1.5], [4, -1.5], [4, 0], [1, 0]], 2.6, { kind: 'balcony', area: 4.5, items: [win('b1', 2, 0.7), { id: 'dr', kind: 'door', loop: -1, edge: 2, d: 2.2, width: 0.8, sill: 0, height: 2.1 }] }),
    ],
  }],
});

describe('joining walls', () => {
  it('finds the stretch two rooms share, kept by the indoor room', () => {
    const s = sharedWalls(plan(), 0);
    expect(s).toHaveLength(1);
    expect(s[0].keep).toEqual({ room: 0, edge: 0 });
    expect(s[0].drop).toEqual({ room: 1, edge: 2 });
    expect(s[0].t0).toBeCloseTo(0);
    expect(s[0].t1).toBeCloseTo(3);
  });

  it('opens the balcony side and moves its windows and door onto the kept wall, where they were', () => {
    const before = plan(), bal = before.levels[0].rooms[1];
    const where = Object.fromEntries((bal.items ?? []).map((it) => [it.id, itemCentre(bal.outline, it)]));
    const { plan: p, joined } = joinWalls(before, 0);
    expect(joined).toBe(1);
    const [liv, b] = p.levels[0].rooms;
    expect(b.heights[2]).toBe(0);
    expect(b.items ?? []).toHaveLength(0);
    expect(liv.items!.map((it) => it.id).sort()).toEqual(['b1', 'dr', 'l1']);
    for (const it of liv.items!.filter((x) => x.id !== 'l1')) {
      expect(it.edge).toBe(0);
      const c = itemCentre(liv.outline, it);
      expect(c[0]).toBeCloseTo(where[it.id][0]);
      expect(c[1]).toBeCloseTo(where[it.id][1]);
    }
    // the door still swings onto the balcony, now the far side of the living room's wall
    const door = liv.items!.find((x) => x.id === 'dr')!;
    expect(door.outward).toBe(true);
    expect(sharedWalls(p, 0)).toHaveLength(0);
  });

  it('splits off only the shared stretch when the other wall runs on past it', () => {
    // a balcony wider than the room: its top wall (6,0)→(−1,0) runs a metre past each end
    const p0: Floorplan = { ...plan(), levels: [{ ...plan().levels[0], rooms: [plan().levels[0].rooms[0], room([[-1, -1.5], [6, -1.5], [6, 0], [-1, 0]], 2.6, { kind: 'balcony', area: 10.5, items: [win('far', 2, 0.5)] })] }] };
    const { plan: p } = joinWalls(p0, 0);
    const b = p.levels[0].rooms[1];
    expect(b.outline).toHaveLength(6);
    expect(b.heights.filter((h) => h === 0)).toHaveLength(1);
    // the window past the room's end stays on the balcony's own wall
    expect(b.items!.map((it) => it.id)).toEqual(['far']);
    expect(b.heights[b.items![0].edge]).toBeGreaterThan(1);
  });

  it('draws one wall there, so a window on each room ends up in the same wall', () => {
    const solids = (p: Floorplan) => houseModel(p).solids.filter((s) => s.m === 'glass');
    const { plan: p } = joinWalls(plan(), 0);
    const glass = solids(p);
    // every pane sits in the middle of the living room's wall, just south of the line z = 0
    for (const g of glass) expect(g.c[2]).toBeLessThan(0);
    expect(new Set(glass.map((g) => g.c[2].toFixed(3))).size).toBe(1);
  });

  it('leaves rooms that only touch at a corner, or face the same way, alone', () => {
    const p: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [room([[0, 0], [2, 0], [2, 2], [0, 2]], 2.6), room([[2, 2], [4, 2], [4, 4], [2, 4]], 2.6)] }] };
    expect(sharedWalls(p, 0)).toHaveLength(0);
  });

  it("stops a room's floor at an opened wall, so it doesn't show past it into the next room", () => {
    const sq: Pt[] = [[0, 0], [2, 0], [2, 2], [0, 2]];
    const out = offsetLoop(sq, [0, 0.1, 0.1, 0.1]);
    expect(out[0][0]).toBeCloseTo(-0.1); expect(out[0][1]).toBeCloseTo(0);
    expect(out[1][0]).toBeCloseTo(2.1); expect(out[1][1]).toBeCloseTo(0);
    expect(out[2][0]).toBeCloseTo(2.1); expect(out[2][1]).toBeCloseTo(2.1);
    const same = offsetLoop(sq, 0.1);
    expect(same[0][0]).toBeCloseTo(-0.1); expect(same[0][1]).toBeCloseTo(-0.1);
  });
});

describe('joining a wall that only holds windows', () => {
  // the balcony's side already opened up (height 0) but its windows left in it, a wall's thickness off the room's
  const opened = (): Floorplan => {
    const p = plan(), b = p.levels[0].rooms[1];
    b.heights = b.heights.map((h, i) => (i === 2 ? 0 : h));
    return p;
  };
  it('is still found, and the standing wall is the one kept', () => {
    const s = sharedWalls(opened(), 0);
    expect(s).toHaveLength(1);
    expect(s[0].keep).toEqual({ room: 0, edge: 0 });
  });
  it('joined, its windows move into the standing wall', () => {
    const { plan: p, joined } = joinWalls(opened(), 0);
    expect(joined).toBe(1);
    expect(p.levels[0].rooms[1].items ?? []).toHaveLength(0);
    expect(p.levels[0].rooms[0].items!.map((it) => it.id).sort()).toEqual(['b1', 'dr', 'l1']);
    expect(sharedWalls(p, 0)).toHaveLength(0);
  });
  it('a bare opening with nothing in it is left alone', () => {
    const p = opened();
    p.levels[0].rooms[1].items = [];
    expect(sharedWalls(p, 0)).toHaveLength(0);
  });
});
