import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Floorplan, Pt } from '../src/lib/floorplan';
import { addItem, cornerLocked, insertVertex, itemLocked, lockWall, roomLocked, updateItem, wallLocked, type LoopRef } from '../src/lib/planEdit';
import { CATALOG, MOUNTED, furnitureParts, placeFurniture } from '../src/lib/furniture';
import { WALL_LOOKS } from '../src/scene/wallTextures';

const sq: Pt[] = [[0, 0], [4, 0], [4, 3], [0, 3]];
const plan = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ outline: sq, holes: [], heights: sq.map(() => 2.6), holeHeights: [], area: 12, perimeter: 14 }] }] });
const O: LoopRef = { level: 0, room: 0, loop: -1 };
const type = (id: string) => CATALOG.find((c) => c.id === id)!;

describe('locked walls, doors and windows', () => {
  it('a locked wall holds its corners and its room; unlocking frees them', () => {
    const p = lockWall(plan(), 0, 0, -1, 1, true);
    expect(wallLocked(p, O, 1)).toBe(true);
    expect(wallLocked(p, O, 0)).toBe(false);
    // wall 1 runs from corner 1 to corner 2: both are held, the others aren't
    expect([0, 1, 2, 3].map((i) => cornerLocked(p, O, i))).toEqual([false, true, true, false]);
    expect(roomLocked(p, 0, 0)).toBe(true);
    const q = lockWall(p, 0, 0, -1, 1, false);
    expect(wallLocked(q, O, 1)).toBe(false);
    expect(q.levels[0].rooms[0].wallLock).toBeUndefined();
    expect(roomLocked(q, 0, 0)).toBe(false);
  });

  it("a wall's lock stays with it when a corner is added before it", () => {
    const p = insertVertex(lockWall(plan(), 0, 0, -1, 2, true), O, 0);
    expect(wallLocked(p, O, 3)).toBe(true);
    expect(wallLocked(p, O, 2)).toBe(false);
  });

  it('a locked door holds its room in place', () => {
    const r = addItem(plan(), O, 0, 2, 'door');
    expect(itemLocked(r.plan, 0, r.id)).toBe(false);
    const p = updateItem(r.plan, 0, r.id, { locked: true });
    expect(itemLocked(p, 0, r.id)).toBe(true);
    expect(roomLocked(p, 0, 0)).toBe(true);
  });
});

describe('books', () => {
  it('a coffee table book wears its print on top only once it has one', () => {
    const book = placeFurniture(type('booksingle'), 0, [0, 0]);
    expect(furnitureParts(book).some((p) => p.art)).toBe(false);
    const printed = furnitureParts({ ...book, art: 'data:image/png;base64,x' });
    const art = printed.filter((p) => p.art);
    expect(art).toHaveLength(1);
    expect(art[0].c[1]).toBeGreaterThanOrEqual(book.size[1]); // on the cover, facing up
  });

  it('a stack is as many books as asked, the same each time, within its size', () => {
    const stack = { ...placeFurniture(type('bookstack'), 0, [0, 0]), id: 'st', books: 5 };
    const a = furnitureParts(stack), b = furnitureParts(stack);
    expect(a).toEqual(b);
    // each book has a board top and bottom, a spine, its pages and a title band
    expect(a.length).toBe(5 * 5);
    const top = Math.max(...a.map((p) => p.c[1] + p.s[1] / 2));
    expect(top).toBeLessThanOrEqual(stack.size[1] + 0.002);
  });

  it('a row stands its books upright across its width; with a print the last one faces out', () => {
    const row = { ...placeFurniture(type('bookrow'), 0, [0, 0]), id: 'rw' };
    const parts = furnitureParts(row);
    const xs = parts.flatMap((p) => [p.c[0] - p.s[0] / 2, p.c[0] + p.s[0] / 2]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-row.size[0] / 2 - 1e-6);
    expect(Math.max(...xs)).toBeLessThanOrEqual(row.size[0] / 2 + 1e-6);
    const faced = furnitureParts({ ...row, art: 'data:image/png;base64,x' }).filter((p) => p.art);
    expect(faced).toHaveLength(1);
    expect(faced[0].c[2]).toBeCloseTo(row.size[2] / 2, 3);
  });
});

describe('boards, devices and the pixel display', () => {
  it('boards hang on the wall, faced with cork, pegboard or brick', () => {
    expect(MOUNTED).toContain('board');
    for (const [id, kind] of [['corkboard', 'cork'], ['pegboard', 'pegboard'], ['brickpanel', 'brick']] as const) {
      const f = placeFurniture(type(id), 0, [0, 0]);
      expect(f.surface?.kind).toBe(kind);
      expect(furnitureParts(f).filter((p) => p.surface)).toHaveLength(1);
    }
    for (const k of ['brick', 'pegboard', 'cork'] as const) expect(WALL_LOOKS[k].label).toBeTruthy();
  });

  it('the tablet, pixel display and handheld have screens that start on', () => {
    for (const id of ['tabletstand', 'tabletflat', 'pixelframe', 'handheldflat']) {
      const f = placeFurniture(type(id), 0, [0, 0]);
      expect(f.screenOn).toBe(true);
      expect(furnitureParts(f).some((p) => p.screen)).toBe(true);
    }
    expect(type('pixelframe').size).toEqual([0.64, 0.64, 0.0251]);
    expect(type('tabletstand').name).toMatch(/12\.9-inch/);
  });

  it('their names carry no brand', () => {
    for (const id of ['tabletstand', 'tabletflat', 'pixelframe', 'handhelddock', 'handheldflat']) expect(type(id).name).not.toMatch(/ipad|apple|pixoo|divoom|nintendo|switch/i);
  });
});

describe('wishlist', () => {
  it('pieces and lights can be marked as wished for', () => {
    const src = readFileSync('src/lib/furniture.ts', 'utf8') + readFileSync('src/db/schema.ts', 'utf8');
    expect(src.match(/\bwish\?: boolean;/g)).toHaveLength(2);
  });
});
