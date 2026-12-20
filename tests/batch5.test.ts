import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { CATALOG, furnitureParts, placeFurniture, PLANTS, type PlantKind } from '../src/lib/furniture';
import { addStair, deleteVertex, insertVertex, paintWall } from '../src/lib/planEdit';
import { houseModel } from '../src/lib/houseModel';
import { paneCounts, type Stair } from '../src/lib/openings';
import { onStair, stairShape, stepCount } from '../src/lib/stairs';

const room = { outline: [[0, 0], [4, 0], [4, 3], [0, 3]] as [number, number][], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 12, perimeter: 14 };
const plan = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ ...room }] }, { y: 2.8, height: 2.6, rooms: [] }] });
const ref = { level: 0, room: 0, loop: -1 };
const area = (pts: [number, number][]) => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

describe('window panes', () => {
  it('can be split down as well as across', () => {
    expect(paneCounts({ panes: 'custom', cols: 2, rows: 5, width: 1, height: 2.4 })).toEqual({ cols: 2, rows: 5 });
    expect(paneCounts({ panes: 'custom', cols: 40, rows: 0, width: 1, height: 1 })).toEqual({ cols: 12, rows: 1 });
  });
  it('draws a bar between each pane', () => {
    const p = plan();
    p.levels[0].rooms[0].items = [{ id: 'w', kind: 'window', loop: -1, edge: 0, d: 2, width: 1, height: 2.2, sill: 0.2, panes: 'custom', cols: 1, rows: 4 }];
    const frames = houseModel(p).solids.filter((s) => s.m === 'frame');
    const one = { ...p, levels: [{ ...p.levels[0], rooms: [{ ...p.levels[0].rooms[0], items: [{ ...p.levels[0].rooms[0].items![0], rows: 1 }] }] }, p.levels[1]] };
    expect(frames.length - houseModel(one).solids.filter((s) => s.m === 'frame').length).toBe(3);
  });
});

describe('corner stairs', () => {
  const base = (turn?: Stair['turn']) => addStair(plan(), 0, [2, 1.5], turn);
  it('a straight flight is one rectangle', () => {
    const r = base(), st = r.plan.levels[0].stairs![0], sh = stairShape(st);
    expect(sh.flights).toHaveLength(1);
    expect(sh.outline).toHaveLength(4);
  });
  it('turning right makes two flights round a landing, with every step', () => {
    for (const turn of ['left', 'right'] as const) {
      const st = base(turn).plan.levels[0].stairs![0], sh = stairShape(st), n = stepCount(st.rise);
      expect(sh.flights).toHaveLength(2);
      expect(sh.flights[0].steps + sh.flights[1].steps + 1).toBe(n);
      expect(sh.outline).toHaveLength(6);
      expect(area(sh.outline)).toBeGreaterThan(0); // counter-clockwise either way
      // the second flight goes off sideways, to the turn's side
      const f = sh.flights, d = [f[1].at[0] - f[0].at[0], f[1].at[1] - f[0].at[1]];
      const across = -Math.sin(st.angle) * d[0] + Math.cos(st.angle) * d[1];
      expect(Math.sign(across)).toBe(turn === 'right' ? 1 : -1);
      expect(onStair(st, sh.landing!.at)).toBe(true);
      expect(Math.abs(sh.flights[1].angle - sh.flights[0].angle)).toBeCloseTo(Math.PI / 2, 5);
    }
  });
  it('builds railings with bars at the spacing chosen', () => {
    const r = base('right'), st = r.plan.levels[0].stairs![0];
    const at = (gap: number) => {
      const p = { ...r.plan, levels: r.plan.levels.map((l, i) => (i ? l : { ...l, stairs: [{ ...st, railing: 'bars' as const, barGap: gap, wall: 'none' as const }] })) };
      return houseModel(p).solids.filter((s) => s.m === 'rail').length;
    };
    expect(at(0.06)).toBeGreaterThan(at(0.2));
  });
});

describe('painting one wall', () => {
  it('colours just that wall', () => {
    const p = paintWall(plan(), 0, 0, -1, 1, '#ff0000');
    const red = houseModel(p).solids.filter((s) => s.m === 'wall' && s.color === '#ff0000');
    expect(red.length).toBeGreaterThan(0);
    expect(red.every((s) => Math.abs(s.c[0] - 4) < 0.2)).toBe(true);
  });
  it('keeps its paint when corners are added or taken away', () => {
    let p = paintWall(plan(), 0, 0, -1, 2, '#00ff00');
    p = insertVertex(p, ref, 0);
    expect(p.levels[0].rooms[0].wallPaint).toEqual({ '-1:3': '#00ff00' });
    p = deleteVertex(p, ref, 1);
    expect(p.levels[0].rooms[0].wallPaint).toEqual({ '-1:2': '#00ff00' });
  });
});

describe('furniture', () => {
  it('every plant kind has a pot and some plant, all finite', () => {
    for (const k of Object.keys(PLANTS) as PlantKind[]) {
      const parts = furnitureParts({ shape: 'plant', size: [0.6, 1.4, 0.6], variant: k });
      expect(parts.some((p) => p.pot)).toBe(true);
      expect(parts.some((p) => !p.pot)).toBe(true);
      for (const p of parts) expect([...p.c, ...p.s, ...(p.rot ?? [])].every(Number.isFinite)).toBe(true);
    }
  });
  it('sofas, beds and pillows are rounded and soft; legs and frames are not', () => {
    const sofa = furnitureParts({ shape: 'sofa', size: [2.1, 0.85, 0.92] });
    expect(sofa.filter((p) => p.round).length).toBeGreaterThan(4);
    expect(sofa.some((p) => !p.soft)).toBe(true);
    const bed = furnitureParts({ shape: 'bed', size: [1.6, 0.55, 2.1] });
    // mattress, duvet and its turned-back top are rounded boxes; the two pillows are plump, pinched at a piped seam
    expect(bed.filter((p) => p.soft && p.round)).toHaveLength(3);
    expect(bed.filter((p) => p.soft && p.kind === 'lathe')).toHaveLength(4);
    expect(bed.filter((p) => p.fabric === 'pillows' && p.face)).toHaveLength(2);
  });
  it('a new piece keeps its catalogue finish, plant and pot', () => {
    const t = CATALOG.find((c) => c.id === 'monstera')!;
    const f = placeFurniture({ ...t, finish: 'walnut' }, 0, [1, 1]);
    expect(f).toMatchObject({ variant: 'monstera', pot: t.pot, finish: 'walnut' });
  });
});
