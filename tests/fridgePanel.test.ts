import { describe, expect, it } from 'vitest';
import { CATALOG, extent, furnitureParts, placeFurniture, toggleDoor, type Furniture } from '../src/lib/furniture';

const type = CATALOG.find((t) => t.id === 'fridgepanel')!;
const fridge = (p: Partial<Furniture> = {}): Furniture => ({ ...placeFurniture(type, 0, [0, 0], 0), ...p });

describe('fridge behind cabinet doors', () => {
  it('is in the catalogue as a tall cabinet with two flat doors', () => {
    expect(type.variant).toBe('panel');
    const e = extent(fridge({ handle: 'none' }));
    expect(e.max[2]).toBeCloseTo(0.3, 2); // flush: nothing stands proud with push-to-open doors
    expect(e.max[1]).toBeCloseTo(2.1, 2);
  });
  it('swings a door open on its hinges and shows the inside', () => {
    const shut = furnitureParts(fridge()), open = furnitureParts(fridge({ opened: ['fridge'] }));
    expect(open.length).toBeGreaterThan(shut.length + 10);
    // hinged on the right: the open door (the biggest turned part) stands out in front, by the right side
    const door = (f: Furniture) => furnitureParts(f).filter((p) => p.rot).sort((a, b) => b.s[0] * b.s[1] - a.s[0] * a.s[1])[0];
    const r = door(fridge({ opened: ['fridge'] }));
    expect(r.c[2]).toBeGreaterThan(0.5); expect(r.c[0]).toBeGreaterThan(0.25);
    // hinged on the left it swings out on the left instead
    const l = door(fridge({ opened: ['fridge'], hinge: 'left' }));
    expect(l.c[2]).toBeGreaterThan(0.5); expect(l.c[0]).toBeLessThan(-0.25);
    // and the space it takes on the floor stays the fridge's own
    expect(extent(fridge({ opened: ['fridge'] })).max[2]).toBeLessThan(0.36);
  });
  it('opens the fridge and freezer apart', () => {
    expect(toggleDoor(undefined, 'freezer', true)).toEqual(['freezer']);
    expect(toggleDoor(['freezer'], 'fridge', true)).toEqual(['freezer', 'fridge']);
    expect(toggleDoor(['fridge'], 'fridge', false)).toBeUndefined();
  });
});

describe('doors hung from the top', () => {
  const cab = (hinge?: 'top'): Furniture => ({ id: 'c', name: 'Cabinet', shape: 'wallcab', level: 0, at: [0, 0], angle: 0, size: [0.8, 0.7, 0.35], color: '#eee', doors: 2, ...(hinge ? { hinge } : {}) });
  const pulls = (f: Furniture) => furnitureParts(f).filter((p) => p.metal && p.kind === 'box');
  it('puts each door\'s pull across its bottom edge, centred', () => {
    const side = pulls(cab()), top = pulls(cab('top'));
    expect(side.every((p) => p.s[1] > p.s[0])).toBe(true); // upright by the doors' edges
    expect(top).toHaveLength(2);
    for (const p of top) {
      expect(p.s[0]).toBeGreaterThan(p.s[1]); // lying across
      expect(p.c[1]).toBeLessThan(0.1);
      expect(Math.abs(Math.abs(p.c[0]) - 0.2)).toBeLessThan(1e-9); // the middle of each 40 cm door
    }
  });
});
