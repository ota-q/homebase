import { describe, expect, it } from 'vitest';
import { CATALOG, furnitureParts, ikeaDrawn, placeFurniture, setFront, uprightExtent, type Furniture } from '../src/lib/furniture';

const piece = (id: string, set: Partial<Furniture> = {}) => ({ ...placeFurniture(CATALOG.find((c) => c.id === id)!, 0, [0, 0]), ...set });
const doorParts = (f: Furniture, k: number) => furnitureParts(f).filter((p) => p.door === k);

describe('cabinet doors', () => {
  it('takes a door off, leaving the others', () => {
    const f = piece('wardrobe');
    expect(doorParts({ ...f, fronts: ['off', 'shut'] }, 0)).toHaveLength(0);
    expect(doorParts({ ...f, fronts: ['off', 'shut'] }, 1).length).toBeGreaterThan(0);
  });
  it('swings an open door out from its hinge', () => {
    const f = piece('wardrobe'), shut = doorParts(f, 0)[0], open = doorParts({ ...f, fronts: ['open', 'shut'] }, 0)[0];
    expect(open.c[2]).toBeGreaterThan(shut.c[2] + 0.2);
    // hinged on the outside (the left): it swings out on that side
    expect(open.c[0]).toBeLessThan(shut.c[0]);
  });
  it('shows shelves inside once a door is open or off', () => {
    const f = piece('wardrobe'), n = (x: Furniture) => furnitureParts(x).filter((p) => p.kind === 'box' && p.s[1] < 0.02 && p.s[0] > 0.5).length;
    expect(n({ ...f, fronts: ['off', 'off'] })).toBeGreaterThan(n(f) + 2);
  });
  it('lifts a flap hung from the top', () => {
    const f = piece('wallcab', { hinge: 'top' }), shut = doorParts(f, 0)[0], open = doorParts({ ...f, fronts: ['open', 'open'] }, 0)[0];
    expect(open.c[1]).toBeGreaterThan(shut.c[1]);
  });
  it('keeps each door as set, forgetting it all once every door is shut', () => {
    expect(setFront(undefined, 3, 1, 'off')).toEqual(['shut', 'off', 'shut']);
    expect(setFront(['shut', 'off', 'shut'], 3, 1, 'shut')).toBeUndefined();
  });
  it('draws an IKEA piece simply and puts its model back', () => {
    const f = { ...piece('tv'), ikea: 'abc', size: [1.8, 0.4, 0.42] as [number, number, number] };
    const drawn = { ...f, ...ikeaDrawn(f, true) };
    expect(drawn.ikea).toBeUndefined();
    expect(drawn.shape).toBe('cabinet');
    expect(drawn.doors).toBe(3);
    expect(furnitureParts(drawn).length).toBeGreaterThan(0);
    const back = { ...drawn, ...ikeaDrawn(drawn, false) };
    expect(back.ikea).toBe('abc');
    expect(back.shape).toBe('tv');
  });
});

describe('desk and maker pieces', () => {
  for (const id of ['keyboard', 'trackpad', 'printer3d']) {
    it(`${id} fits its size`, () => {
      const f = piece(id), e = uprightExtent(f);
      expect(e.max[1]).toBeLessThan(f.size[1] + 0.02);
      expect(e.max[0] - e.min[0]).toBeLessThan(f.size[0] + 0.03);
    });
  }
  it('the keyboard lights up and has a yellow Esc and Enter', () => {
    const p = furnitureParts(piece('keyboard'));
    expect(p.some((x) => x.led)).toBe(true);
    expect(p.filter((x) => x.color === '#f0b429')).toHaveLength(2);
  });
});
