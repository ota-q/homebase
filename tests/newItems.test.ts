import { describe, expect, it } from 'vitest';
import { CATALOG, MOUNTED, extent, furnitureParts, placeFurniture, powered } from '../src/lib/furniture';
import { CANDLE_FLAME, FIXTURES, GLOW_START, placeLamp, SALT_LIGHT } from '../src/lib/lamps';

const piece = (id: string) => placeFurniture(CATALOG.find((c) => c.id === id)!, 0, [0, 0]);

describe('speakers, cooktop and the glowing humidifier', () => {
  for (const id of ['surround', 'centerspeaker', 'subwoofer', 'cooktop', 'humidglow']) {
    it(`${id} is in the catalogue and stays about its size`, () => {
      const f = piece(id), e = extent(f);
      for (const i of [0, 2]) expect(e.max[i] - e.min[i]).toBeLessThan(f.size[i] * 1.15);
      expect(e.min[1]).toBeGreaterThan(-0.005);
    });
  }
  it('hangs rear speakers on the wall, up high', () => {
    expect(MOUNTED).toContain('surround');
    expect(piece('surround').lift).toBeGreaterThan(1.5);
  });
  it('fires the subwoofer down: its driver is under the cabinet, in the gap above the floor', () => {
    const parts = furnitureParts(piece('subwoofer')), cab = parts[0];
    const driver = parts.find((p) => p.kind === 'cyl' && p.s[0] > 0.1)!;
    expect(driver.c[1]).toBeLessThan(cab.c[1] - cab.s[1] / 2);
    expect(driver.c[1]).toBeGreaterThan(0);
  });
  it('sits the cooktop on a counter, with four burners that can be switched on', () => {
    const f = piece('cooktop');
    expect(f.lift).toBeCloseTo(0.9);
    expect(furnitureParts(f).filter((p) => p.heat)).toHaveLength(4);
    expect(powered(f)).toBe(true);
  });
  it('gives the humidifier a lit tank, a mist hole on top and a night light colour', () => {
    const f = piece('humidglow'), parts = furnitureParts(f);
    expect(parts.some((p) => p.shine)).toBe(true);
    const hole = parts.find((p) => p.fog)!;
    expect(hole.c[1]).toBeGreaterThan(f.size[1]);
    expect(f.glow).toMatch(/^#/);
    expect(f.screenOn).toBe(true);
  });
});

describe('candles and salt lamps', () => {
  it('are lamp kinds that stand on what you tap, their light at the flame or in the rock', () => {
    expect(FIXTURES.candle.label).toBe('Candle');
    expect(FIXTURES.salt.label).toBe('Salt lamp');
    const c = placeLamp('candle', undefined, [1, 0.75, 2], [0, 1, 0]);
    expect(c.mount).toBe(0.75);
    expect(c.position[1]).toBeCloseTo(0.75 + CANDLE_FLAME.pillar);
    const s = placeLamp('salt', undefined, [1, 0.75, 2], [0, 1, 0]);
    expect(s.position[1]).toBeCloseTo(0.75 + SALT_LIGHT);
  });
  it('start dim and very warm, a tea light lowest and a taper highest', () => {
    expect(GLOW_START.candle!.intensity).toBeLessThan(1);
    expect(GLOW_START.candle!.kelvin).toBeLessThan(2000);
    expect(CANDLE_FLAME.tea).toBeLessThan(CANDLE_FLAME.pillar);
    expect(CANDLE_FLAME.pillar).toBeLessThan(CANDLE_FLAME.taper);
  });
});
