import { describe, expect, it } from 'vitest';
import { covered, type Cover } from '../src/lib/tagCover';

// a 4 × 4 room whose ceiling (or the floor above) is at 2.6 m, with a 1 × 1 stairwell hole in it
const ceiling: Cover = { y: 2.6, outline: [[0, 0], [4, 0], [4, 4], [0, 4]], holes: [[[3, 3], [4, 3], [4, 4], [3, 4]]] };

describe('room tags behind floors and ceilings', () => {
  it('a tag downstairs is hidden from above by the ceiling over it', () => {
    expect(covered([2, 12, 2], [2, 0.15, 2], [ceiling])).toBe(true);
  });
  it('but shows through a hole in it (a stairwell), and from beside the house', () => {
    expect(covered([3.5, 12, 3.5], [3.5, 0.15, 3.5], [ceiling])).toBe(false);
    expect(covered([-8, 1.5, 2], [2, 0.15, 2], [ceiling])).toBe(false);
  });
  it('a tag upstairs, on that floor, is not hidden by it from above', () => {
    expect(covered([2, 12, 2], [2, 2.75, 2], [ceiling])).toBe(false);
  });
  it('an upstairs tag is hidden from below by the floor it stands on', () => {
    expect(covered([2, 1, 2], [2, 2.75, 2], [{ ...ceiling, y: 2.6 }])).toBe(true);
  });
  it('with nothing in the way, every tag shows', () => {
    expect(covered([2, 12, 2], [2, 0.15, 2], [])).toBe(false);
  });
});

describe('corner landings and pie-slice steps have rounded treads', async () => {
  const { houseModel } = await import('../src/lib/houseModel');
  const room = { outline: [[0, 0], [5, 0], [5, 5], [0, 5]] as [number, number][], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 25, perimeter: 20 };
  const plan = (style: 'solid' | 'open' | 'floating', winders: boolean) => ({ angle: 0, levels: [
    { y: 0, height: 2.7, rooms: [room], stairs: [{ id: 's', at: [2.5, 2.5], width: 0.9, length: 3, angle: 0, rise: 2.7, style, turn: 'right', winders, railing: 'none', wall: 'none' }] },
    { y: 2.7, height: 2.6, rooms: [room] },
  ] }) as never;
  it.each([['solid', true], ['open', true], ['floating', true], ['solid', false], ['open', false]] as const)('%s, winders %s', (style, winders) => {
    const stair = houseModel(plan(style, winders)).solids.filter((s) => s.m === 'stair');
    // every slice (a prism) or the landing square has a rounded tread on top
    const turn = winders ? stair.filter((s) => s.poly) : stair.filter((s) => Math.abs(s.s[0] - s.s[2]) < 1e-6 && s.s[0] > 0.8);
    const treads = turn.filter((s) => s.round);
    expect(treads).toHaveLength(winders ? 3 : 1);
    treads.forEach((t) => expect(t.s[1]).toBeLessThan(0.08));
  });
});
