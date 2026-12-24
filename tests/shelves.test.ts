import { describe, expect, it } from 'vitest';
import { furnitureParts, shelfGrid, type Furniture } from '../src/lib/furniture';

// a two-door wardrobe, both doors off so the inside shows
const ward: Furniture = { id: 'w', name: 'Wardrobe', shape: 'cabinet', level: 0, at: [0, 0], angle: 0, size: [1.2, 1.8, 0.55], color: '#fff', doors: 2, fronts: ['off', 'off'] };
// panels inside the carcass: shelves (flat, wide) and dividers (thin, tall), not the outer walls
const inside = (f: Furniture) => {
  const ps = furnitureParts(f), [w, h] = f.size;
  return {
    shelves: ps.filter((p) => p.kind === 'box' && p.s[1] < 0.02 && p.s[0] > 0.1 && p.c[1] > 0.12 && p.c[1] < h - 0.05).length,
    dividers: ps.filter((p) => p.kind === 'box' && p.s[0] < 0.02 && p.s[1] > 0.3 && Math.abs(p.c[0]) < w / 2 - 0.03).length,
  };
};

describe('shelves inside cabinets', () => {
  it('by default: a shelf about every 35 cm, and one space behind a pair of doors that meet', () => {
    const g = shelfGrid(ward);
    expect(g.cols).toBe(1);
    expect(g.pairs).toBe(1);
    expect(inside(ward).dividers).toBe(0);
    expect(inside(ward).shelves).toBe(g.rows - 1);
  });
  it('rows and columns as set', () => {
    const f = { ...ward, shelves: { rows: 3, cols: 3 } };
    expect(shelfGrid(f)).toMatchObject({ rows: 3, cols: 3 });
    expect(inside(f)).toEqual({ shelves: 2, dividers: 2 });
  });
  it('a divider between the two doors when asked', () => {
    const f = { ...ward, shelves: { split: true } };
    expect(shelfGrid(f).cols).toBe(2);
    expect(inside(f).dividers).toBe(1);
  });
  it('one row: no shelves', () => {
    expect(inside({ ...ward, shelves: { rows: 1 } }).shelves).toBe(0);
  });
});
