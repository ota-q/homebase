import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import type { Lamp } from '../src/db/schema';
import { aimDir, CANDLE_FLAME, FIXTURES, FLOOD_TILT, FLOOD_WALL_TILT, placeLamp, STAKE_HEAD, STAKE_TILT } from '../src/lib/lamps';
import { lampBounds } from '../src/scene/LampFixture';
import { CATALOG, furnitureParts, MOUNTED, placeFurniture } from '../src/lib/furniture';

const plan = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [4, 0], [4, 4], [0, 4]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 16, perimeter: 16 }] }] });
const lamp = (x: Partial<Lamp>) => ({ id: 'l', name: 'l', kind: 'point', position: [1, 0.2, 1], intensity: 3, kelvin: 3000, castShadow: false, ...x }) as Lamp;

describe('new pieces', () => {
  it.each(['receiver', 'framebench', 'tpholder'])('%s is in the catalogue, unbranded, its parts inside its box', (id) => {
    const t = CATALOG.find((x) => x.id === id)!;
    expect(t).toBeTruthy();
    expect(t.name.toLowerCase()).not.toMatch(/denon|ikea|marantz|yamaha/);
    const f = placeFurniture(t, 0, [0, 0], 0), [w, h, d] = f.size;
    const parts = furnitureParts(f);
    expect(parts.length).toBeGreaterThan(5);
    for (const p of parts) {
      expect(Math.abs(p.c[0])).toBeLessThanOrEqual(w / 2 + 0.02);
      expect(p.c[1]).toBeGreaterThanOrEqual(-0.15);
      expect(p.c[1]).toBeLessThanOrEqual(h + 0.02);
      expect(Math.abs(p.c[2])).toBeLessThanOrEqual(d / 2 + 0.03);
    }
  });
  it('the toilet paper holder hangs on the wall: a bar with a roll on it, and no flap over it', () => {
    expect(MOUNTED).toContain('tpholder');
    const parts = furnitureParts(placeFurniture(CATALOG.find((x) => x.id === 'tpholder')!, 0, [0, 0], 0));
    expect(parts.filter((p) => p.metal).length).toBeGreaterThanOrEqual(3);
    expect(parts.some((p) => p.kind === 'cyl' && p.color === '#f6f5f1')).toBe(true);
  });
  it('the bench has perforated sheet for its back and sides', () => {
    const parts = furnitureParts(placeFurniture(CATALOG.find((x) => x.id === 'framebench')!, 0, [0, 0], 0));
    const sheets = parts.filter((p) => p.kind === 'plate' && (p.holes?.length ?? 0) > 10);
    expect(sheets.length).toBe(3);
  });
});

describe('stake spotlights and flood lights', () => {
  it('are in the Lighting tab', () => {
    expect(FIXTURES.stake.label).toBe('Stake spotlight');
    expect(FIXTURES.flood.label).toBe('Flood light');
  });
  it('a stake goes into the ground where you tap, aimed up at the nearest wall', () => {
    const p = placeLamp('stake', plan(), [1, 0, 0.5], [0, 1, 0]);
    expect(p.mount).toBe(0);
    expect(p.position[1]).toBeCloseTo(STAKE_HEAD);
    expect(p.tilt).toBe(STAKE_TILT);
    // the nearest wall is at z = 0, so its front turns to −z
    expect(Math.cos(p.yaw!)).toBeLessThan(-0.9);
  });
  it('a flood light stands on the ground, or on a wall shines out and down', () => {
    expect(placeLamp('flood', plan(), [2, 0, 2], [0, 1, 0]).tilt).toBe(FLOOD_TILT);
    const w = placeLamp('flood', plan(), [2, 2.2, 0], [0, 0, 1]);
    expect(w.sideways).toBe(true);
    expect(w.tilt).toBe(FLOOD_WALL_TILT);
    const d = aimDir({ fixture: 'flood', tilt: w.tilt });
    expect(d[1]).toBeLessThan(0);
    expect(d[2]).toBeGreaterThan(0);
  });
  it('their boxes reach the ground', () => {
    const [c, s] = lampBounds(lamp({ fixture: 'stake', position: [1, STAKE_HEAD, 1], mount: 0 }));
    expect(c[1] - s[1] / 2).toBeLessThanOrEqual(-STAKE_HEAD + 0.001);
  });
});

describe('a candle', () => {
  it("its box runs from its base to over its flame, whatever its stored base", () => {
    const [c, s] = lampBounds(lamp({ fixture: 'candle', candle: 'pillar', position: [1, 1, 1], mount: 0.2 }));
    expect(c[1] - s[1] / 2).toBeCloseTo(-CANDLE_FLAME.pillar, 3);
    expect(c[1] + s[1] / 2).toBeGreaterThan(0.02);
  });
});
