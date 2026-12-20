import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { houseModel, stairRailColor } from '../src/lib/houseModel';
import { addStair, stairFits, updateStair } from '../src/lib/planEdit';
import type { Stair } from '../src/lib/openings';

const room = (x0: number, z0: number, x1: number, z1: number) => ({
  outline: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as [number, number][], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: (x1 - x0) * (z1 - z0), perimeter: 2 * (x1 - x0 + z1 - z0),
});
const plan = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [room(0, 0, 5, 4)] }, { y: 2.8, height: 2.6, rooms: [room(0, 0, 5, 4)] }] });
const only = (p: Floorplan) => p.levels[0].stairs![0];

describe('stairs stay inside rooms', () => {
  it('a tap outside every room adds nothing', () => {
    const r = addStair(plan(), 0, [8, 8]);
    expect(r.id).toBe('');
    expect(r.plan.levels[0].stairs ?? []).toHaveLength(0);
  });
  it('a tap near a wall moves the flight in until it fits', () => {
    const r = addStair(plan(), 0, [0.3, 0.3]);
    expect(r.id).not.toBe('');
    expect(stairFits(r.plan, 0, only(r.plan))).toBe(true);
  });
  it('a move out of the room stops at the wall; a turn that would not fit is refused', () => {
    const r = addStair(plan(), 0, [2.5, 2]);
    const st = only(r.plan);
    const moved = updateStair(r.plan, 0, st.id, { at: [12, 2] });
    const at = only(moved).at;
    expect(stairFits(moved, 0, only(moved))).toBe(true);
    expect(at[0]).toBeGreaterThan(2.5);
    expect(at[0]).toBeLessThan(5);
    // a change of shape that no longer fits the room is refused
    const wide = updateStair(r.plan, 0, st.id, { angle: Math.PI / 2, width: 6 });
    expect(only(wide).angle).toBe(st.angle);
    expect(only(wide).width).toBe(st.width);
  });
  it('a level with no rooms takes stairs anywhere', () => {
    const p: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [] }] };
    expect(addStair(p, 0, [50, 50]).id).not.toBe('');
  });
});

describe('stair rails', () => {
  const corner = (landingAfter: number): Floorplan => {
    const p = addStair(plan(), 0, [2.5, 2], 'right').plan;
    p.levels[0].stairs = [{ ...only(p), landingAfter, railing: 'rail', wall: 'none' } as Stair];
    return p;
  };
  const rails = (p: Floorplan) => houseModel(p).solids.filter((s) => s.m === 'rail');
  it('a flight of fewer than 3 steps below the landing has no rail on either side', () => {
    const few = rails(corner(2)), more = rails(corner(4));
    // the short bottom flight loses its two handrails (and posts)
    expect(few.length).toBeLessThan(more.length);
    const hand = (ss: ReturnType<typeof rails>) => ss.filter((s) => s.s[0] > 0.2 && s.s[1] < 0.05).length;
    expect(hand(more) - hand(few)).toBe(2);
  });
  it('rails are coloured apart from the treads', () => {
    const base = { id: 's', at: [0, 0], width: 1, length: 3, angle: 0, rise: 2.8 } as Stair;
    expect(stairRailColor(base)).toBe('#2c2f34');
    expect(stairRailColor({ ...base, finish: 'black' })).not.toBe('#2c2f34');
    expect(stairRailColor({ ...base, color: '#2e3036' })).not.toBe('#2c2f34');
    expect(stairRailColor(base, '#a58c6f')).not.toBe('#a58c6f');
    expect(stairRailColor({ ...base, railColor: '#ff0000' })).toBe('#ff0000');
    const p = addStair(plan(), 0, [2.5, 2]).plan;
    p.levels[0].stairs = [{ ...only(p), finish: 'black', railing: 'rail' }];
    const rs = rails(p);
    expect(rs.length).toBeGreaterThan(0);
    expect(rs.every((s) => s.color && s.color !== '#26282c')).toBe(true);
  });
});
