import { describe, expect, it } from 'vitest';
import { CATALOG, furnitureParts, placeFurniture } from '../src/lib/furniture';

const chair = () => placeFurniture(CATALOG.find((c) => c.id === 'crosschair')!, 0, [0, 0]);

describe('wide armless criss-cross desk chair', () => {
  it('is in the catalogue as a desk chair', () => {
    const f = chair();
    expect(f.shape).toBe('deskchair');
    expect(f.variant).toBe('crossleg');
  });

  it('keeps every part inside its size, on the floor', () => {
    const f = chair(), [w, h, d] = f.size;
    for (const p of furnitureParts(f)) {
      expect(Math.abs(p.c[0])).toBeLessThanOrEqual(w / 2 + 1e-6);
      expect(Math.abs(p.c[2])).toBeLessThanOrEqual(d / 2 + 1e-6);
      expect(p.c[1]).toBeGreaterThanOrEqual(0);
      expect(p.c[1]).toBeLessThanOrEqual(h);
    }
  });

  it('stands on four feet in an X, with a chrome lift and channelled seat and back', () => {
    const parts = furnitureParts(chair());
    const feet = parts.filter((p) => p.kind === 'box' && p.c[1] < 0.03);
    expect(feet).toHaveLength(4);
    for (const p of feet) expect(Math.abs(Math.abs(p.c[0]) - Math.abs(p.c[2]))).toBeLessThan(1e-6);
    expect(parts.some((p) => p.metal)).toBe(true);
    expect(parts.filter((p) => p.soft).length).toBeGreaterThan(15);
  });

  it('leaves the usual desk chair as it was', () => {
    const plain = placeFurniture(CATALOG.find((c) => c.shape === 'deskchair' && !c.variant)!, 0, [0, 0]);
    expect(furnitureParts(plain).some((p) => p.c[1] < 0.03 && p.kind === 'box' && Math.abs(Math.abs(p.c[0]) - Math.abs(p.c[2])) < 1e-6 && p.c[0] !== 0)).toBe(false);
  });
});
