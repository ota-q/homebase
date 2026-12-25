import { describe, expect, it } from 'vitest';
import type { Lamp } from '../src/db/schema';
import { BLOB_LIGHT, LANTERN_LIGHT, FIXTURES, GLOW_START, MUSHROOM_LIGHT, placeLamp, UPDOWN_SIZE } from '../src/lib/lamps';
import { lampAgainstWall, lampBounds } from '../src/scene/LampFixture';
import type { Floorplan } from '../src/lib/floorplan';

const flat: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [4, 0], [4, 3], [0, 3]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 12, perimeter: 14 }] }] };
const lamp = (fixture: Lamp['fixture'], at: ReturnType<typeof placeLamp>): Lamp => ({ id: 'l', name: 'L', intensity: 1, kelvin: 2700, castShadow: false, kind: 'point', fixture, ...at });

describe('glass table lamp, up & down wall light, silicone night light', () => {
  it('are offered, named plainly', () => {
    expect(FIXTURES.mushroom.label).toBe('Glass table lamp');
    expect(FIXTURES.updown.label).toBe('Up & down wall light');
    expect(FIXTURES.blob.label).toBe('Silicone night light');
    expect(GLOW_START.blob?.color).toBe('#ff3b30');
  });

  it('stand on what is tapped, their box from it up', () => {
    for (const [f, k, h] of [['mushroom', MUSHROOM_LIGHT, 0.275], ['blob', BLOB_LIGHT, 0.14], ['lantern', LANTERN_LIGHT, 0.42]] as const) {
      const at = placeLamp(f, flat, [2, 0.75, 2], [0, 1, 0]);
      expect(at.mount).toBe(0.75);
      expect(at.position[1]).toBeCloseTo(0.75 + k);
      const [c, s] = lampBounds(lamp(f, at));
      expect(at.position[1] + c[1] - s[1] / 2).toBeCloseTo(0.75);
      expect(s[1]).toBeCloseTo(h);
    }
  });

  it('puts the wall light flat on the wall tapped, facing out of it, so it fades with the wall', () => {
    const at = placeLamp('updown', flat, [2, 1.5, 0], [0, 0, 1]);
    expect(at.position[2]).toBeCloseTo(UPDOWN_SIZE[2] / 2);
    expect(at.position[1]).toBeCloseTo(1.5);
    expect(at.yaw).toBeCloseTo(0);
    expect(lampAgainstWall(flat, lamp('updown', at))).toBe(true);
  });

  it('puts a wall light tapped on the floor onto the nearest wall', () => {
    const at = placeLamp('updown', flat, [2, 0, 0.6], [0, 1, 0]);
    expect(at.position[2]).toBeCloseTo(UPDOWN_SIZE[2] / 2);
    expect(at.position[1]).toBeCloseTo(1.6);
    expect(lampAgainstWall(flat, lamp('updown', at))).toBe(true);
  });
});

describe('robot vacuum in its dock', () => {
  it('fills its box (43.2 W × 66 H × 45.7 D cm), the robot parked under the tower on the ramp', async () => {
    const { CATALOG, furnitureParts } = await import('../src/lib/furniture');
    const t = CATALOG.find((c) => c.id === 'robovac')!;
    expect(t.size).toEqual([0.432, 0.66, 0.457]);
    expect(t.name).not.toMatch(/dreame/i);
    const parts = furnitureParts(t), [w, h, d] = t.size;
    for (const p of parts) {
      expect(Math.abs(p.c[0]) + p.s[0] / 2).toBeLessThanOrEqual(w / 2 + 1e-6);
      expect(p.c[1] + p.s[1] / 2).toBeLessThanOrEqual(h + 1e-6);
    }
    const robot = parts.find((p) => p.kind === 'cyl')!;
    expect(robot.c[2] + robot.s[0]).toBeLessThanOrEqual(d / 2);
  });
});

describe('wall oven model', () => {
  it('comes with the app: its model and picture are beside the site', async () => {
    const fs = await import('fs');
    const { CATALOG } = await import('../src/lib/furniture');
    const t = CATALOG.find((c) => c.id === 'walloven30')!;
    expect(t.ikea).toBe('own:wall-oven');
    expect(fs.existsSync('public/models/wall-oven.glb')).toBe(true);
    expect(fs.existsSync(`public/${t.image}`)).toBe(true);
    // no maker's name in the model
    expect(fs.readFileSync('public/models/wall-oven.glb').toString('latin1').toLowerCase()).not.toContain('fulgor');
  });
});

describe('dishwasher model', () => {
  it('comes with the app, with no maker\'s name in it', async () => {
    const fs = await import('fs');
    const { CATALOG } = await import('../src/lib/furniture');
    const t = CATALOG.find((c) => c.id === 'dishwasher24')!;
    expect(t.ikea).toBe('own:dishwasher');
    expect(fs.existsSync('public/models/dishwasher.glb')).toBe(true);
    expect(fs.existsSync(`public/${t.image}`)).toBe(true);
    expect(fs.readFileSync('public/models/dishwasher.glb').toString('latin1')).not.toMatch(/thinq/i);
  });
});

describe('folding crate', () => {
  it('comes with the app, unbranded, and takes any colour', async () => {
    const { CATALOG } = await import('../src/lib/furniture');
    const { existsSync } = await import('fs');
    const t = CATALOG.find((x) => x.id === 'crate')!;
    expect(t.ikea).toBe('own:folding-crate');
    expect(t.tinted).toBe(true);
    expect(existsSync('public/models/folding-crate.glb')).toBe(true);
    expect(existsSync('public/models/folding-crate.png')).toBe(true);
  });
});

describe('LED matrix sign', () => {
  it('is a thin wall panel with a grid of lights, on to start', async () => {
    const { CATALOG, MOUNTED, furnitureParts } = await import('../src/lib/furniture');
    const t = CATALOG.find((x) => x.id === 'ledsign')!;
    expect(MOUNTED).toContain('ledsign');
    expect(t.screenOn).toBe(true);
    const parts = furnitureParts({ shape: 'ledsign', size: t.size });
    const grid = parts.filter((p) => p.screen);
    expect(grid).toHaveLength(1);
    expect(grid[0].s[0] / grid[0].s[1]).toBeCloseTo(t.size[0] * 0.82 / (t.size[1] * 0.8), 3);
  });
  it('colours letters round the wheel, or all in one colour', async () => {
    const { ledColor } = await import('../src/scene/ledSign');
    expect(ledColor(undefined, 0)).not.toBe(ledColor(undefined, 1));
    expect(ledColor('#ff0000', 3)).toBe('#ff0000');
  });
});

describe('picture light, deck light, milk crate', () => {
  it('come with the app; the lights give light and start on, the crate takes any colour', async () => {
    const { CATALOG, placeFurniture } = await import('../src/lib/furniture');
    const { pieceLight, lightRig } = await import('../src/lib/pieceLight');
    const { existsSync } = await import('fs');
    for (const [id, file] of [['picturelight', 'picture-light'], ['decklight', 'solar-deck-light'], ['milkcrate', 'milk-crate']]) {
      const t = CATALOG.find((x) => x.id === id)!;
      expect(t.ikea).toBe(`own:${file}`);
      expect(existsSync(`public/models/${file}.glb`) && existsSync(`public/models/${file}.png`)).toBe(true);
    }
    for (const id of ['picturelight', 'decklight']) {
      const f = placeFurniture(CATALOG.find((x) => x.id === id)!, 0, [0, 0], 0);
      expect(f.screenOn).toBe(true);
      expect(lightRig(pieceLight(f)!, f.size, 1).length).toBeGreaterThan(0);
    }
    // the picture light's beam falls down and back onto the wall it hangs on
    const beam = lightRig('picture', [0.18, 0.04, 0.16], 1)[0];
    expect(beam.dir![1]).toBeLessThan(0);
    expect(beam.dir![2]).toBeLessThan(0);
    expect(CATALOG.find((x) => x.id === 'milkcrate')!.tinted).toBe(true);
  });
});

describe('neon sign and metal bench (own models)', () => {
  it('the neon sign is a light that hangs on the wall and glows pink; the bench is furniture', async () => {
    const { CATALOG: FURNITURE } = await import('../src/lib/furniture');
    const { lightRig, pieceLight, NEON } = await import('../src/lib/pieceLight');
    const neon = FURNITURE.find((t) => t.id === 'neonsign')!, bench = FURNITURE.find((t) => t.id === 'metalbench')!;
    expect(neon.ikea).toBe('own:neon-sign');
    expect(pieceLight(neon)).toBe('neon');
    const rig = lightRig('neon', neon.size, 1);
    expect(rig.length).toBeGreaterThan(0);
    expect(rig.every((e) => e.color === NEON)).toBe(true);
    expect(bench.ikea).toBe('own:metal-bench');
    expect(pieceLight(bench)).toBeFalsy();
  });
});
