import { describe, expect, it } from 'vitest';
import { orbit, slide, zoom, type V3 } from '../src/lib/viewMove';
import { pasteLamp } from '../src/lib/clipboard';
import { placeFurniture } from '../src/lib/furniture';
import type { Lamp } from '../src/db/schema';

const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('view pad', () => {
  const cam: V3 = [0, 4, 6], target: V3 = [0, 0, 0];

  it('slides the view and the point it turns round together, up the screen and to the right', () => {
    const up = slide(cam, target, 0, 0.1);
    expect(dist(up.cam, up.target)).toBeCloseTo(dist(cam, target), 6);
    expect(up.target[1]).toBeGreaterThan(0); // up the screen, looking down: up and away
    const right = slide(cam, target, 0.1, 0);
    expect(right.target[0]).toBeGreaterThan(0);
    expect(right.target[1]).toBeCloseTo(0, 6); // right stays level
  });

  it('turns round the point, tilts without going over the top or under the floor, and zooms within limits', () => {
    const turned = orbit(cam, target, Math.PI / 2, 0);
    expect(dist(turned, target)).toBeCloseTo(dist(cam, target), 6);
    expect(turned[1]).toBeCloseTo(4, 6);
    expect(Math.abs(turned[0])).toBeCloseTo(6, 6);
    const overhead = orbit(cam, target, 0, 10);
    expect(overhead[1]).toBeLessThan(dist(cam, target));
    expect(overhead[1]).toBeGreaterThan(dist(cam, target) * 0.99);
    expect(dist(zoom(cam, target, 0.5), target)).toBeCloseTo(dist(cam, target) / 2, 6);
    expect(dist(zoom(cam, target, 0.0001), target)).toBeCloseTo(0.3, 6);
  });
});

describe('copy and paste a light', () => {
  const lamp: Lamp = { id: 'a', name: 'Sconce', kind: 'point', position: [1, 1.6, 2], target: [1, 0, 2.5], intensity: 4, kelvin: 2700, castShadow: true, yaw: 0, fixture: 'puck', locked: true };

  it('pastes a copy with its own id and name, a step along its wall, its aim moved with it', () => {
    const p = pasteLamp(lamp, 1, 0, 'b');
    expect(p.id).toBe('b');
    expect(p.name).toBe('Sconce (copy)');
    expect(p.position).toEqual([1.3, 1.6, 2]);
    expect(p.target).toEqual([1.3, 0, 2.5]);
    expect(p.fixture).toBe('puck');
    expect(pasteLamp(lamp, 2, 0, 'c').position[0]).toBeCloseTo(1.6, 6);
    expect(pasteLamp(p, 1, 0, 'd').name).toBe('Sconce (copy)');
  });

  it('a light facing no way steps along the plan', () => {
    const p = pasteLamp({ ...lamp, yaw: undefined, target: undefined }, 1, 0, 'b');
    expect(p.position).toEqual([1.3, 1.6, 2.3]);
  });
});

describe('a 3D model that gives light', () => {
  it('keeps its glowing parts and light colour when placed from the catalogue', () => {
    const f = placeFurniture({ id: 'x', name: 'Lava lamp', shape: 'box', size: [0.2, 0.4, 0.2], color: '#999', ikea: 'own:abc', light: 'bulb', screenOn: true, glowParts: ['Wax'], lightColor: '#ff3b30' }, 0, [0, 0]);
    expect(f).toMatchObject({ light: 'bulb', screenOn: true, glowParts: ['Wax'], lightColor: '#ff3b30' });
  });
});
