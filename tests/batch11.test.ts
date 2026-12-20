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
  it('sits at counter height with a basin and a tap, and the tap can change', () => {
    const f = piece('Countertop sink');
    expect(f.lift).toBeCloseTo(0.9);
    expect(TAPPED).toContain('basin');
    const parts = furnitureParts(f);
    expect(parts.filter((p) => p.kind === 'lathe')).toHaveLength(1);
    expect(parts.filter((p) => p.metal).length).toBeGreaterThan(2);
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
