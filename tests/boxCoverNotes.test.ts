import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { boxParts, coverable, cuts, fillet, furnitureParts, placeFurniture, CATALOG } from '../src/lib/furniture';
import { WALL_LOOKS } from '../src/scene/wallTextures';
import { TOOLS } from '../src/store/useTool';

const box = (extra = {}) => ({ ...placeFurniture(CATALOG.find((c) => c.id === 'box')!, 0, [0, 0]), ...extra });

describe('the plain box: wedge ends and rounded corners', () => {
  it('square ends stay a box; rounded corners round its edges', () => {
    expect(boxParts(box())).toEqual([{ kind: 'box', c: [0, 0.3, 0], s: [0.6, 0.6, 0.6], tone: 1 }]);
    expect(boxParts(box({ corner: 0.05 }))[0].round).toBe(0.05);
    expect(boxParts(box({ corner: 5 }))[0].round).toBe(0.3); // never more than half its smallest side
  });

  it('a cut end makes an outline seen from the front, within the box', () => {
    const [p] = boxParts(box({ wedge: [0.2, -0.1] }));
    expect(p.kind).toBe('plate');
    expect(p.s).toEqual([0.6, 0.6, 0.6]);
    [[-0.3, -0.3], [0.2, -0.3], [0.3, 0.3], [-0.1, 0.3]].forEach(([x, y], i) => { expect(p.outline![i][0]).toBeCloseTo(x, 9); expect(p.outline![i][1]).toBeCloseTo(y, 9); });
  });

  it('an end cut all the way across makes a wedge (a triangle), and cuts never cross', () => {
    const [p] = boxParts(box({ wedge: [0, 0.6] }));
    expect(p.outline).toHaveLength(3);
    expect(cuts({ size: [1, 1, 1], wedge: [0.8, 0.8] })).toEqual([0.5, 0.5]);
    expect(cuts({ size: [1, 1, 1], wedge: [0.8, -0.8] })).toEqual([0.8, -0.8]);
  });

  it('rounding an outline keeps it inside the corners it rounds', () => {
    const sq: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const r = fillet(sq, 0.1);
    expect(r.length).toBe(4 * 7);
    for (const [x, y] of r) { expect(x).toBeGreaterThanOrEqual(-1e-9); expect(x).toBeLessThanOrEqual(1 + 1e-9); expect(y).toBeGreaterThanOrEqual(-1e-9); expect(y).toBeLessThanOrEqual(1 + 1e-9); }
    expect(r.some(([x, y]) => x === 0 && y === 0)).toBe(false);
  });
});

describe('pieces covered in a material', () => {
  it('plywood, shiplap and stone are looks, with wallpaper for pictures', () => {
    for (const k of ['plywood', 'shiplap', 'stone', 'wallpaper'] as const) expect(WALL_LOOKS[k].label).toBeTruthy();
  });

  it('a covered piece takes the material on its body, not its glass, screen or cushions', () => {
    const plain = furnitureParts(box());
    expect(plain.some((p) => p.surface)).toBe(false);
    const covered = furnitureParts(box({ surface: { kind: 'plywood' } }));
    expect(covered.every((p) => p.surface)).toBe(true);
    expect(coverable({ kind: 'box', c: [0, 0, 0], s: [1, 1, 1], tone: 1, screen: true })).toBe(false);
    expect(coverable({ kind: 'box', c: [0, 0, 0], s: [1, 1, 1], tone: 1, soft: true })).toBe(false);
    const sofa = placeFurniture(CATALOG.find((c) => c.id === 'sofa') ?? CATALOG.find((c) => c.shape === 'sofa')!, 0, [0, 0]);
    const parts = furnitureParts({ ...sofa, surface: { kind: 'shiplap' } });
    expect(parts.filter((p) => p.soft || p.fabric).every((p) => !p.surface)).toBe(true);
  });

  it('a board still takes it on its face alone', () => {
    const b = placeFurniture(CATALOG.find((c) => c.id === 'corkboard')!, 0, [0, 0]);
    expect(furnitureParts(b).filter((p) => p.surface)).toHaveLength(1);
  });
});

describe('projects and private notes', () => {
  it('Projects is a tab', () => expect(TOOLS).toContain('projects'));
  it('notes are their own table, not part of the plan, a preset or the published house', () => {
    const db = readFileSync('src/db/db.ts', 'utf8'), share = readFileSync('src/lib/shareHouse.ts', 'utf8'), presets = readFileSync('src/store/usePresets.ts', 'utf8');
    expect(db).toMatch(/notes: 'id, createdAt'/);
    expect(share + presets).not.toMatch(/notes/);
    // and the shared view never reads them
    expect(readFileSync('src/store/useNotes.ts', 'utf8')).toMatch(/if \(VIEW_ONLY/);
  });
});
