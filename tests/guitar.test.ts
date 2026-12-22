import { describe, expect, it } from 'vitest';
import { CATALOG, extent, furnitureParts, MOUNTED, placeFurniture } from '../src/lib/furniture';
import { blobDist } from '../src/lib/blob';
import { WALL_TILE_SIZES } from '../src/app/TileSize';

describe('guitar', () => {
  for (const id of ['guitar', 'guitarwall']) {
    it(`${id} stays inside its size, its body one piece`, () => {
      const f = placeFurniture(CATALOG.find((c) => c.id === id)!, 0, [0, 0]), e = extent(f), parts = furnitureParts(f);
      for (let i = 0; i < 3; i++) expect(e.max[i] - e.min[i]).toBeLessThan(f.size[i] * 1.12);
      expect(e.min[1]).toBeGreaterThan(-0.01);
      const body = parts.filter((p) => p.blob);
      expect(body).toHaveLength(1);
      // the waist is narrower than either bout
      const spec = body[0].blob!, z = (spec.prims[0] as { z: number }).z;
      const width = (y: number) => { let x = 0; while (blobDist(spec, x, y, z) < 0) x += 0.002; return 2 * x; };
      const y0 = e.min[1] + (id === 'guitar' ? 0.07 : 0);
      // a guitar's waist: well in from the lower bout, and in from the upper one too
      expect(width(y0 + 0.32)).toBeLessThan(width(y0 + 0.15) - 0.12);
      expect(width(y0 + 0.32)).toBeLessThan(width(y0 + 0.41) - 0.035);
    });
  }
  it('hangs on the wall as the wall hanger, stands on the floor on its stand', () => {
    expect(MOUNTED).toContain('guitarwall');
    expect(MOUNTED).not.toContain('guitar');
  });
});

describe('wall speaker swivel', () => {
  it('turns the speaker side to side on its bracket, the wall plate staying put', () => {
    const t = CATALOG.find((c) => c.id === 'speaker')!, f = { ...placeFurniture(t, 0, [0, 0]), pitch: 0 };
    const a = furnitureParts(f), b = furnitureParts({ ...f, swivel: 30 });
    expect(b[0].c).toEqual(a[0].c);
    const cab = a.findIndex((p) => p.kind === 'box' && p.s[1] > 0.2), front = a.findIndex((p) => p.kind === 'box' && p.s[2] === 0.002);
    expect(b[cab].rot![1]).toBeCloseTo(Math.PI / 6, 3);
    // its front swings round to one side
    expect(b[front].c[0]).toBeGreaterThan(a[front].c[0] + 0.05);
  });
});

describe('rear speaker swivel', () => {
  it('turns the cabinet on its hinge, the bracket staying on the wall', () => {
    const f = placeFurniture(CATALOG.find((c) => c.id === 'surround')!, 0, [0, 0]);
    const a = furnitureParts(f), b = furnitureParts({ ...f, swivel: -40 });
    expect(b[0].c).toEqual(a[0].c);
    expect(b[1].c).toEqual(a[1].c);
    expect(b[2].rot![1]).toBeCloseTo((-40 * Math.PI) / 180, 3);
    // its front swings round to the other side
    expect(b[3].c[0]).toBeLessThan(a[3].c[0] - 0.03);
  });
});

describe('small rectangle tiles', () => {
  it('offers a 2 × 1 inch mosaic', () => {
    expect(WALL_TILE_SIZES.subway).toContainEqual([0.0508, 0.0254]);
  });
});
