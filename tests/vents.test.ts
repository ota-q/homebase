import { describe, expect, it } from 'vitest';
import { CATALOG, furnitureParts, MOUNTED, powered } from '../src/lib/furniture';
import { VENTS } from '../src/lib/vents';

describe('vents and heaters', () => {
  it('has every style in the catalogue, drawn inside its own size', () => {
    for (const shape of ['vent', 'floorvent', 'ceilingvent'] as const) {
      for (const kind of Object.keys(VENTS[shape])) {
        const t = CATALOG.find((x) => x.shape === shape && x.variant === kind)!;
        expect(t, `${shape} ${kind}`).toBeTruthy();
        const parts = furnitureParts(t as never);
        expect(parts.length).toBeGreaterThan(3);
        for (const p of parts) expect([...p.c, ...p.s].every(Number.isFinite)).toBe(true);
        // nothing far outside its box (a radiator's valve pokes out a little at the side)
        for (const p of parts) expect(Math.abs(p.c[0])).toBeLessThan(t.size[0] / 2 + 0.05);
      }
    }
  });
  it('wall vents go on the wall, floor ones on the floor; none of them switch on', () => {
    expect(MOUNTED).toContain('vent');
    expect(MOUNTED).not.toContain('floorvent');
    expect(CATALOG.find((x) => x.id === 'minisplit')!.lift).toBe(2);
    expect(powered(CATALOG.find((x) => x.id === 'radiator')! as never)).toBe(false);
  });
});

describe('aroma diffuser', () => {
  it('a frosted shade lit in its warm colour, mist from the top, switched on', () => {
    const t = CATALOG.find((x) => x.id === 'aromadiffuser')!;
    expect(t.glow).toBeTruthy();
    expect(t.screenOn).toBe(true);
    const parts = furnitureParts(t as never);
    expect(parts.some((p) => p.shine)).toBe(true);
    const fog = parts.find((p) => p.fog)!;
    expect(fog.c[1]).toBeGreaterThan(t.size[1] - 0.005);
    expect(powered(t as never)).toBe(true);
  });
});
