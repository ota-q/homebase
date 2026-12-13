import { describe, expect, it } from 'vitest';
import { buildFloorplan } from '../src/lib/floorplan';
import { quadH, quadV, roughen, samplesFromTris, stairTris, wallWithHoles, type Tri } from './synthetic';

/**
 * A 5×4 m room, 2.5 m high, with: a window in the z=0 wall over a courtyard 3 m below; a door in
 * the z=4 wall to a hall; a mirror on the x=5 wall (its reflection seen "behind" it); a sliding
 * glass door in the x=0 wall onto a balcony with a 1 m railing and no roof.
 */
function flat(): Tri[] {
  const H = 2.5, t: Tri[] = [...quadH(0, 5, 0, 4, 0, true), ...quadH(0, 5, 0, 4, H, false)];
  t.push(...wallWithHoles(0, 0, 5, 0, H, [{ t0: 2, t1: 3.2, y0: 0.9, y1: 2.1 }])); // window
  t.push(...wallWithHoles(5, 0, 5, 4, H, [{ t0: 1, t1: 2, y0: 0.6, y1: 2.0 }])); // mirror
  t.push(...wallWithHoles(5, 4, 0, 4, H, [{ t0: 3, t1: 3.9, y0: 0, y1: 2.05 }])); // door at x 1.1..2
  t.push(...wallWithHoles(0, 4, 0, 0, H, [{ t0: 0.8, t1: 3.2, y0: 0, y1: 2.1 }])); // sliding door at z 0.8..3.2
  // the courtyard, seen through the window
  t.push(...quadH(1, 4.5, -6, -1, -3, true));
  // the reflection: the room's floor and ceiling carry on behind the mirror
  t.push(...quadH(5.1, 7.5, 0.6, 2.4, 0, true), ...quadH(5.1, 7.5, 0.6, 2.4, H, false), ...quadV(9.9, 0.6, 9.9, 2.4, 0.6, 2.0));
  // the hall behind the door
  t.push(...quadH(0.5, 3.5, 4.15, 6, 0, true), ...quadH(0.5, 3.5, 4.15, 6, H, false), ...quadV(0.5, 6, 3.5, 6, 0, H));
  // the balcony: outside face of the wall, deck, railing; no roof
  t.push(...wallWithHoles(-0.15, 4.2, -0.15, -0.2, 3, [{ t0: 1, t1: 3.4, y0: 0, y1: 2.1 }]));
  t.push(...quadH(-2.6, -0.15, -0.2, 4.2, 0, true));
  t.push(...quadV(-2.6, -0.2, -2.6, 4.2, 0, 1), ...quadV(-2.6, -0.2, -0.15, -0.2, 0, 1), ...quadV(-2.6, 4.2, -0.15, 4.2, 0, 1));
  return t;
}

describe('doors, windows, mirrors, balconies', () => {
  const plan = buildFloorplan(roughen(samplesFromTris(flat(), 31), 32));
  const rooms = plan.levels[0].rooms;
  const room = rooms.find((r) => r.kind === 'room')!;
  const items = room.items ?? [];
  const find = (kind: string) => items.filter((i) => i.kind === kind);

  it('finds the window, with its sill and size', () => {
    const [w] = find('window');
    expect(find('window')).toHaveLength(1);
    expect(w.width).toBeCloseTo(1.2, 1);
    expect(w.sill).toBeCloseTo(0.9, 1);
    expect(w.height).toBeCloseTo(1.2, 1);
  });

  it('tells a mirror from a window', () => {
    expect(find('mirror')).toHaveLength(1);
    expect(find('mirror')[0].width).toBeCloseTo(1, 0);
  });

  it('finds the door and the sliding door', () => {
    expect(find('door')).toHaveLength(1);
    expect(find('door')[0].width).toBeCloseTo(0.9, 1);
    expect(find('door')[0].height).toBeGreaterThan(1.9);
    expect(find('sliding')).toHaveLength(1);
    expect(find('sliding')[0].width).toBeCloseTo(2.4, 1);
  });

  it('keeps the balcony as outdoor space with railings, and drops the reflection', () => {
    const balcony = rooms.filter((r) => r.kind === 'balcony');
    expect(balcony).toHaveLength(1);
    expect(balcony[0].area).toBeCloseTo(2.45 * 4.4, 0);
    expect((balcony[0].items ?? []).filter((i) => i.kind === 'railing').length).toBeGreaterThanOrEqual(2);
    expect(Math.max(...rooms.flatMap((r) => r.outline.map((p) => p[0])))).toBeLessThan(5.1);
  });
});

describe('stairs', () => {
  it('finds a flight of stairs and where it goes', () => {
    const H = 2.8, t: Tri[] = [...quadH(0, 6, 0, 4, 0, true)];
    [[0, 0, 6, 0], [6, 0, 6, 4], [6, 4, 0, 4], [0, 4, 0, 0]].forEach(([ax, az, bx, bz]) => t.push(...quadV(ax, az, bx, bz, 0, 5.6)));
    t.push(...stairTris(1, 3, 0.9, 15, H / 16, 0.26)); // 16 risers to the floor above
    t.push(...quadH(0, 6, 0, 2.9, H, true), ...quadH(0, 6, 0, 2.9, H - 0.2, false)); // upper floor
    const plan = buildFloorplan(roughen(samplesFromTris(t, 41), 42));
    const st = plan.levels[0].stairs ?? [];
    expect(st).toHaveLength(1);
    const s = st[0];
    expect(Math.cos(s.angle)).toBeGreaterThan(0.99); // climbs along +x
    expect(s.width).toBeCloseTo(0.9, 0);
    expect(s.at[1]).toBeCloseTo(3.45, 0);
    expect(s.length).toBeGreaterThan(3.3);
    expect(s.rise).toBeCloseTo(H, 0);
  });
});
