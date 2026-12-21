import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Floorplan } from '../src/lib/floorplan';
import { FIXTURES, GALAXY_STAND, GALAXY_TILT, galaxyColors, GALAXY_PRESETS, placeLamp } from '../src/lib/lamps';
import { lampBounds } from '../src/scene/LampFixture';
import { CATALOG, furnitureParts, placeFurniture } from '../src/lib/furniture';
import { mergeParts, partGeometry } from '../src/scene/batchParts';
import type { Lamp } from '../src/db/schema';

const plan = (): Floorplan => ({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [4, 0], [4, 4], [0, 4]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 16, perimeter: 16 }] }] });

describe('galaxy projector', () => {
  it('is in the Lighting tab', () => expect(FIXTURES.galaxy.label).toBe('Galaxy projector'));
  it('stands on what it is put on, tipped up and away from the nearest wall', () => {
    const p = placeLamp('galaxy', plan(), [1, 0.75, 0.5], [0, 1, 0]);
    expect(p.position[1]).toBeCloseTo(0.75 + GALAXY_STAND);
    expect(p.mount).toBeCloseTo(0.75);
    expect(p.tilt).toBe(GALAXY_TILT);
    // the nearest wall is the one at z = 0: it tips towards +z, into the room
    expect(Math.cos(p.yaw!)).toBeGreaterThan(0.9);
  });
  it('put on a wall, it stands on the floor in front of it', () => {
    const p = placeLamp('galaxy', plan(), [2, 1.4, 0], [0, 0, 1]);
    expect(p.mount).toBe(0);
    expect(p.position[2]).toBeGreaterThan(0.2);
  });
  it('starts with the Aurora colours, and its box covers it from the floor up', () => {
    expect(galaxyColors({})).toEqual(GALAXY_PRESETS[0].colors);
    const l = { id: 'g', name: 'g', kind: 'point', position: [1, GALAXY_STAND, 1], mount: 0, intensity: 4, kelvin: 6500, castShadow: false, fixture: 'galaxy' } as Lamp;
    const [c, s] = lampBounds(l);
    expect(c[1] - s[1] / 2).toBeLessThanOrEqual(-GALAXY_STAND + 0.001);
  });
});

describe('a piece drawn in one go', () => {
  it('keeps every part, where it sits, in its own colour', () => {
    const f = placeFurniture(CATALOG.find((t) => t.id === 'shelf')!, 0, [0, 0], 0);
    const parts = furnitureParts(f).filter((p) => p.kind === 'box' && !p.round);
    const gs = parts.map((p) => partGeometry(p));
    const tris = gs.reduce((t, g) => t + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
    const colors = parts.map((_, i) => new THREE.Color(i % 2 ? '#ff0000' : '#0000ff'));
    const m = mergeParts(gs.map((g, i) => ({ g, color: colors[i] })));
    expect(m.attributes.position.count / 3).toBe(tris);
    expect(m.attributes.color.count).toBe(m.attributes.position.count);
    // the first part's corner lands where the part is
    m.computeBoundingBox();
    const lo = Math.min(...parts.map((p) => p.c[1] - p.s[1] / 2)), hi = Math.max(...parts.map((p) => p.c[1] + p.s[1] / 2));
    expect(m.boundingBox!.min.y).toBeCloseTo(lo, 3);
    expect(m.boundingBox!.max.y).toBeCloseTo(hi, 3);
  });
});
