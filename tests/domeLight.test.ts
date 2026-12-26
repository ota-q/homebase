import { describe, expect, it } from 'vitest';
import { DOME_SIZE, GLOW_START, placeLamp, puckFacing } from '../src/lib/lamps';
import { lampBounds } from '../src/scene/LampFixture';
import type { Lamp } from '../src/db/schema';

const lamp = (p: Partial<Lamp>): Lamp => ({ id: 'd', name: 'Dome', kind: 'point', intensity: 0.5, kelvin: 3000, castShadow: false, fixture: 'dome', position: [0, 0, 0], ...p });

describe('colour puck light', () => {
  it('sits on a desk shining up, under a shelf or ceiling shining down', () => {
    const up = lamp(placeLamp('dome', undefined, [1, 0.75, 1], [0, 1, 0]));
    expect(puckFacing(up)).toBe('up');
    const [c, s] = lampBounds(up);
    // its base on the desk, its dome 3.5 cm tall above it
    expect(up.position[1] + c[1] - s[1] / 2).toBeCloseTo(0.752, 3);
    expect(s[1]).toBeCloseTo(DOME_SIZE.h, 3);
    const down = lamp(placeLamp('dome', undefined, [1, 2.4, 1], [0, -1, 0]));
    expect(puckFacing(down)).toBe('down');
    expect(down.position[1] + lampBounds(down)[0][1] + DOME_SIZE.h / 2).toBeCloseTo(2.398, 3);
  });

  it('starts out fading round the colours', () => {
    expect(GLOW_START.dome).toMatchObject({ fade: true });
  });
});
