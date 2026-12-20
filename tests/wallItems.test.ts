import { describe, expect, it } from 'vitest';
import { CATALOG, furnitureParts, MOUNTED, plateSize, SIGNS, SIGN_SIZE, type SignKind } from '../src/lib/furniture';
import { lightRig, pieceLight } from '../src/lib/pieceLight';
import { stickerCut } from '../src/lib/stickerCut';

const type = (id: string) => CATALOG.find((c) => c.id === id)!;

describe('signs', () => {
  it('every sign is cut to its shape, with two screw holes and a screw in each', () => {
    for (const k of Object.keys(SIGNS) as SignKind[]) {
      const [w, h] = SIGN_SIZE[k];
      const parts = furnitureParts({ shape: 'sign', size: [w, h, 0.004], variant: k });
      const blank = parts[0];
      expect(blank.outline?.length).toBeGreaterThanOrEqual(3);
      expect(blank.holes).toHaveLength(2);
      expect(parts.filter((p) => p.metal)).toHaveLength(2);
      // every hole is inside the sign, clear of its edge, and all of it stays inside the piece
      for (const [x, y, r] of blank.holes!) {
        expect(Math.abs(x) + r).toBeLessThan(w / 2);
        expect(Math.abs(y) + r).toBeLessThan(h / 2);
      }
      for (const p of parts) {
        expect(p.c[1]).toBeGreaterThanOrEqual(0);
        expect(p.c[1]).toBeLessThanOrEqual(h);
        expect(Math.abs(p.c[2])).toBeLessThan(0.01);
      }
    }
  });

  it('a yield sign points down', () => {
    const o = furnitureParts({ shape: 'sign', size: [0.75, 0.65, 0.004], variant: 'yield' })[0].outline!;
    const low = o.reduce((a, b) => (b[1] < a[1] ? b : a));
    expect(low[0]).toBeCloseTo(0, 6);
    expect(o.filter((p) => p[1] > 0)).toHaveLength(2);
  });
});

describe('outlets, switches, routers and night lights', () => {
  it('hang on the wall, apart from the router', () => {
    for (const s of ['sign', 'sticker', 'outlet', 'switch', 'nightlight'] as const) expect(MOUNTED).toContain(s);
    expect(MOUNTED).not.toContain('router');
  });

  it('a plate widens for each outlet or switch side by side', () => {
    expect(plateSize('us', 1)).toEqual([0.07, 0.115]);
    expect(plateSize('us', 2)[0]).toBeCloseTo(0.116, 6);
    expect(plateSize('uk', 2)[0]).toBeCloseTo(0.146, 6);
    const two = furnitureParts({ ...type('switch2'), doors: 2 }), one = furnitureParts({ ...type('switch'), doors: 1 });
    expect(two.length).toBe(one.length + 1);
  });

  it('a router has its status lights on', () => {
    for (const id of ['router', 'mesh']) expect(furnitureParts(type(id)).some((p) => p.lit)).toBe(true);
  });

  it('a night light starts on, with a faint light in front of its glowing lens', () => {
    const t = type('nightlight');
    expect(pieceLight(t)).toBe('night');
    expect(furnitureParts(t).some((p) => p.shade)).toBe(true);
    const [e] = lightRig('night', t.size);
    expect(e.at[2]).toBeGreaterThan(t.size[2] / 2);
    expect(e.share).toBeLessThan(0.1);
  });
});

describe('die-cut stickers', () => {
  it('are cut round the shape with a white edge, see-through outside it', () => {
    // a red square in the middle of a plain white picture, 40 × 40
    const W = 40, px = new Uint8ClampedArray(W * W * 4).fill(255);
    for (let y = 15; y < 25; y++) for (let x = 15; x < 25; x++) { const i = (y * W + x) * 4; px[i + 1] = px[i + 2] = 0; }
    const cut = stickerCut(px, W, W, 3);
    // cropped to the square and its edge, 3 px all round
    expect(cut.w).toBe(16);
    expect(cut.h).toBe(16);
    const at = (x: number, y: number) => Array.from(cut.px.slice((y * cut.w + x) * 4, (y * cut.w + x) * 4 + 4));
    expect(at(8, 8)).toEqual([255, 0, 0, 255]); // the picture
    expect(at(1, 8)).toEqual([255, 255, 255, 255]); // its white edge
    expect(at(0, 0)[3]).toBe(0); // the corner, rounded off: see-through
  });

  it('the sample sticker stands in until a picture is added', () => {
    const t = type('sticker');
    expect(furnitureParts(t).some((p) => p.art && !p.cut)).toBe(true);
    expect(furnitureParts({ ...t, art: 'data:image/png;base64,' }).every((p) => p.cut)).toBe(true);
  });
});
