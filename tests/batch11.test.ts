import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CATALOG, extent, furnitureParts, placeFurniture, projectorBeam, PROJECTOR_TILT, TAPPED } from '../src/lib/furniture';
import { parsePillow } from '../src/scene/pillowModel';

const piece = (name: string) => {
  const c = CATALOG.find((x) => x.name === name);
  if (!c) throw new Error('no ' + name);
  return placeFurniture(c, 0, [0, 0], 0);
};

describe('countertop sink', () => {
  it('sits at counter height with a basin and its drain (no tap: you add your own)', () => {
    const f = piece('Countertop sink');
    expect(f.lift).toBeCloseTo(0.9);
    expect(TAPPED).toContain('basin');
    const parts = furnitureParts(f);
    expect(parts.filter((p) => p.kind === 'lathe')).toHaveLength(1);
    // only the drain is metal: no tap
    expect(parts.filter((p) => p.metal)).toHaveLength(1);
    const e = extent(f);
    expect(e.min[1]).toBeGreaterThanOrEqual(-0.01);
  });
});

describe('projector', () => {
  it('points its beam out of the front, tipped up as set', () => {
    const f = piece('Projector');
    expect(f.tilt).toBe(PROJECTOR_TILT);
    const flat = projectorBeam({ tilt: 0 }), up = projectorBeam({ tilt: 30 });
    expect(flat.dir[1]).toBeCloseTo(0);
    expect(flat.dir[2]).toBeCloseTo(1);
    expect(up.dir[1]).toBeCloseTo(0.5);
    expect(up.from[2]).toBeGreaterThan(0);
    // the lens is part of the piece and the body stays off the floor
    const parts = furnitureParts({ ...f, tilt: 45 });
    expect(parts.some((p) => p.lens)).toBe(true);
    expect(extent({ ...f, tilt: 45 }).min[1]).toBeGreaterThanOrEqual(-0.005);
  });
});

describe('sculpted pillow', () => {
  it('loads into the pillow lathe\u2019s frame', () => {
    const b = readFileSync('src/assets/pillow.bin');
    const g = parsePillow(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    expect(bb.min.x).toBeCloseTo(-1, 1); expect(bb.max.x).toBeCloseTo(1, 1);
    expect(bb.min.y).toBeCloseTo(-0.5, 1); expect(bb.max.y).toBeCloseTo(0.5, 1);
    expect(g.index!.count).toBe(27000);
  });
  it('is used for pillows, whose piped seam steps aside for it', () => {
    const parts = furnitureParts(piece('Throw pillow'));
    expect(parts.some((p) => p.model === 'pillow')).toBe(true);
    expect(parts.filter((p) => p.seam).every((p) => !p.model)).toBe(true);
  });
});

import { DOORED, doorsOf, drawerRows, maxDoors } from '../src/lib/furniture';

describe('door counts', () => {
  const fronts = (f: Parameters<typeof furnitureParts>[0]) => furnitureParts(f).filter((p) => p.kind === 'box' && p.tone >= 1.03 && p.s[2] <= 0.02 && p.s[0] > 0.05).length;
  it('every piece with doors keeps what it had, unless set', () => {
    expect(doorsOf(piece('Kitchen counter'))).toBe(4);
    expect(doorsOf(piece('TV unit'))).toBe(2);
    for (const shape of Object.keys(DOORED)) {
      const c = CATALOG.find((x) => x.shape === shape);
      if (c) expect(doorsOf(placeFurniture(c, 0, [0, 0]))).toBeGreaterThanOrEqual(1);
    }
  });
  it('draws as many doors as asked, within what fits', () => {
    for (const name of ['Kitchen counter', 'TV unit']) {
      const f = piece(name);
      for (const n of [1, 3, 5]) expect(fronts({ ...f, doors: n })).toBe(n);
    }
    const narrow = { ...piece('TV unit'), size: [0.3, 0.5, 0.4] as [number, number, number], doors: 9 };
    expect(doorsOf(narrow)).toBe(maxDoors(0.3));
  });
  it('a dresser takes drawers across and rows', () => {
    const f = { ...piece('Dresser'), doors: 3, rows: 4 };
    expect(doorsOf(f)).toBe(3);
    expect(drawerRows(f)).toBe(4);
  });
});

import { fabricPartsOf } from '../src/lib/furniture';

describe('platform bed', () => {
  it('has an acacia frame, splayed legs, and an upholstered headboard of its own colour', () => {
    const f = piece('Platform bed, upholstered headboard');
    expect(f.finish).toBe('acacia');
    expect(fabricPartsOf(f)).toEqual(['headboard', 'duvet', 'pillows']);
    expect(fabricPartsOf(piece('Queen bed'))).toEqual(['duvet', 'pillows']);
    const parts = furnitureParts(f);
    const head = parts.find((p) => p.fabric === 'headboard')!;
    expect(head.c[1]).toBeGreaterThan(f.size[1]);
    // four legs, each turned out
    expect(parts.filter((p) => p.kind === 'box' && p.rot && Math.abs(p.rot[2]) > 0.1).length).toBe(4);
    // nothing reaches past the deck across the floor
    const e = extent(f);
    expect(e.min[0]).toBeGreaterThanOrEqual(-f.size[0] / 2 - 0.06);
    expect(e.max[2]).toBeLessThanOrEqual(f.size[2] / 2 + 0.06);
  });
});

describe('wall shelves', () => {
  it('come plain (no brackets) and C-shaped (a back, a shelf and a lip)', () => {
    const plain = furnitureParts(piece('Floating wall shelf'));
    expect(plain).toHaveLength(1);
    const c = piece('C-shaped wall shelf'), parts = furnitureParts(c).filter((p) => p.kind === 'box');
    expect(parts).toHaveLength(3);
    expect(parts.some((p) => p.s[1] === c.size[1] && p.s[2] < 0.01)).toBe(true);
    expect(furnitureParts(piece('Wall shelf')).length).toBeGreaterThan(1);
  });
});
