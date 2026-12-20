import { describe, expect, it } from 'vitest';
import { CATALOG, furnitureParts, pileOf, placeFurniture, seedOf } from '../src/lib/furniture';
import { rugOutline } from '../src/lib/rugMask';
import { placeLamp } from '../src/lib/lamps';

const piece = (name: string) => {
  const c = CATALOG.find((x) => x.name === name);
  if (!c) throw new Error('no ' + name);
  return placeFurniture(c, 0, [0, 0], 0);
};

describe('rugs', () => {
  it('come rectangular, round, as a runner and as a shag', () => {
    expect(piece('Round rug').variant).toBe('circle');
    expect(piece('Runner').size[2]).toBeGreaterThan(piece('Runner').size[0] * 2);
    expect(pileOf(piece('Shag rug'))).toBe('high');
    expect(pileOf(piece('Rug'))).toBe('low');
  });
  it('finds a rug\u2019s outline on a plain background and crops to it', () => {
    const w = 40, h = 30, px = new Uint8ClampedArray(w * h * 4).fill(255);
    // a dark blob from (10,5) to (29,24)
    for (let y = 5; y < 25; y++) for (let x = 10; x < 30; x++) { const i = (y * w + x) * 4; px[i] = 120; px[i + 1] = 40; px[i + 2] = 30; }
    const { mask, box } = rugOutline(px, w, h);
    expect(box).toEqual([10, 5, 30, 25]);
    expect(mask[0]).toBe(0);
    expect(mask[15 * w + 20]).toBe(1);
  });
  it('uses a see-through picture\u2019s own shape, and keeps the whole picture when nothing stands out', () => {
    const w = 20, h = 20, px = new Uint8ClampedArray(w * h * 4).fill(0);
    for (let y = 2; y < 12; y++) for (let x = 3; x < 18; x++) px[(y * w + x) * 4 + 3] = 255;
    expect(rugOutline(px, w, h).box).toEqual([3, 2, 18, 12]);
    const plain = new Uint8ClampedArray(w * h * 4).fill(255);
    expect(rugOutline(plain, w, h).box).toEqual([0, 0, w, h]);
  });
});

describe('new pieces', () => {
  it('a teak bath mat: two end rails and slats across with gaps, on feet', () => {
    const f = piece('Teak bath mat'), ps = furnitureParts(f);
    expect(f.finish).toBe('teak');
    const slats = ps.filter((p) => p.kind === 'box' && Math.abs(p.s[0] - (f.size[0] - 0.15 + 0.004)) < 0.02);
    expect(slats.length).toBeGreaterThanOrEqual(8);
    expect(ps.filter((p) => p.kind === 'cyl')).toHaveLength(4);
  });
  it('a breaker box hangs on the wall; opened it shows its breakers', () => {
    const shut = piece('Breaker box'), open = piece('Breaker box (open)');
    expect(shut.lift).toBeGreaterThan(1);
    expect(furnitureParts(open).length).toBeGreaterThan(furnitureParts(shut).length + 10);
  });
  it('a glass panel is a pane in a frame; frameless keeps only clamps; a pull handle can go on it', () => {
    const f = piece('Glass panel');
    const framed = furnitureParts(f);
    expect(framed.filter((p) => p.glass)).toHaveLength(1);
    expect(framed.filter((p) => !p.glass && p.kind === 'box')).toHaveLength(4);
    const bare = furnitureParts({ ...f, frame: 0 });
    expect(bare.filter((p) => !p.glass && !p.metal)).toHaveLength(0);
    expect(furnitureParts({ ...f, variant: 'frosted', handle: 'pull' }).some((p) => p.glass === 'frosted')).toBe(true);
    expect(furnitureParts({ ...f, handle: 'pull' }).filter((p) => p.metal).length).toBeGreaterThan(0);
    expect(piece('Glass bath screen').lift).toBeCloseTo(0.58);
  });
  it('a desk lamp stands on the desk with its head over where you tap', () => {
    const r = placeLamp('desk', undefined, [1, 0.75, 2], [0, 1, 0]);
    expect(r.mount).toBe(0.75);
    expect(r.position[1]).toBeGreaterThan(0.75);
  });
});

describe('plants and cloth', () => {
  const leaves = (f: Parameters<typeof furnitureParts>[0]) => furnitureParts(f).filter((p) => p.kind === 'ball' && p.soft && !p.color);
  it('each plant grows its own way, stays inside its size and is fuller than before', () => {
    const f = piece('Plant'), a = leaves({ ...f, id: 'one' }), b = leaves({ ...f, id: 'two' });
    expect(seedOf('one')).not.toBe(seedOf('two'));
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
    expect(a.length).toBeGreaterThan(50);
    for (const name of ['Plant', 'Olive tree', 'Fiddle-leaf fig', 'Fern', 'Monstera']) {
      const g = piece(name);
      for (const p of leaves({ ...g, id: 'x' })) {
        expect(Math.abs(p.c[0])).toBeLessThanOrEqual(g.size[0] / 2 + 1e-6);
        expect(p.c[1]).toBeLessThanOrEqual(g.size[1] + 1e-6);
      }
    }
  });
  it('throw pillows are plush with a piped seam; cloth on sofas, garments and towels', () => {
    const ps = furnitureParts(piece('Throw pillow'));
    expect(ps.filter((p) => p.plush)).toHaveLength(2);
    expect(furnitureParts(piece('3-seat sofa')).some((p) => p.cloth === 'weave')).toBe(true);
    expect(furnitureParts(piece('Clothes rail')).some((p) => p.cloth === 'garment')).toBe(true);
    expect(furnitureParts({ ...piece('Towel rail'), hang: 'towels' }).some((p) => p.cloth === 'towel')).toBe(true);
  });
});
