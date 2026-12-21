import { describe, expect, it } from 'vitest';
import { defaultName, lampGroups } from '../src/app/LightingPanel';
import type { Lamp } from '../src/db/schema';

const lamp = (name: string, group?: string) => ({ id: name, name, group, kind: 'point', position: [0, 0, 0], intensity: 1, kelvin: 2700, castShadow: false }) as Lamp;

describe('lamp names and groups', () => {
  it("tells the app's own names from typed ones", () => {
    expect(defaultName('Pot light 3')).toBe(true);
    expect(defaultName('Lamp 12')).toBe(true);
    expect(defaultName('Pot light over the sink')).toBe(false);
    expect(defaultName('Kitchen 1')).toBe(false);
  });

  it('lists each group once, A–Z', () => {
    expect(lampGroups([lamp('a', 'Living room ceiling'), lamp('b'), lamp('c', 'Kitchen'), lamp('d', 'Living room ceiling')])).toEqual(['Kitchen', 'Living room ceiling']);
  });
});
