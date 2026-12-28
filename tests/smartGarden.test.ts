import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATALOG, placeFurniture } from '../src/lib/furniture';
import { GROW, lightRig, pieceLight } from '../src/lib/pieceLight';

const garden = CATALOG.find((c) => c.id === 'smartgarden')!;

describe('smart garden', () => {
  it('is a grow light, on to start with, shining down from under its arch onto the plants', () => {
    expect(pieceLight(garden)).toBe('grow');
    expect(garden.screenOn).toBe(true);
    const rig = lightRig('grow', garden.size, 0);
    expect(rig).toHaveLength(2);
    for (const e of rig) {
      expect(e.dir).toEqual([0, -1, 0]);
      expect(e.color).toBe(GROW);
      expect(e.at[1]).toBeGreaterThan(garden.size[1] * 0.85);
    }
  });

  it("its model's water tank has no maker's wordmark on it", () => {
    const b = readFileSync('public/models/smart-garden.glb'), len = b.readUInt32LE(12);
    const j = JSON.parse(b.subarray(20, 20 + len).toString('utf8')) as { meshes: { name: string; primitives: { material: number }[] }[]; materials: { name: string }[] };
    const tank = j.meshes.find((m) => m.name === 'Water_Tank')!;
    expect(tank.primitives.map((p) => j.materials[p.material].name)).toEqual(['White Plastic']);
  });
});

describe('smart planter on an oak stand', () => {
  const planter = CATALOG.find((c) => c.id === 'smartplanter')!;
  const glb = () => {
    const b = readFileSync('public/models/auk-mini.glb'), len = b.readUInt32LE(12);
    return JSON.parse(b.subarray(20, 20 + len).toString('utf8')) as { nodes: { name: string }[]; materials: { name: string; emissiveFactor?: number[] }[] };
  };

  it('is a grow light, on to start with, glowing warm white from its lamp bar', () => {
    expect(pieceLight(planter)).toBe('grow');
    const f = placeFurniture(planter, 0, [0, 0]);
    expect(f).toMatchObject({ screenOn: true, light: 'grow', glowParts: ['Grow Light'], lightColor: '#fff1d6' });
    // the part it glows from is in its model
    expect(glb().materials.map((m) => m.name)).toContain('Grow Light');
  });

  it("its model's lamp has no maker's logo on it", () => {
    expect(glb().nodes.map((n) => n.name)).not.toContain('Lamp_Logo');
    expect(glb().materials.map((m) => m.name)).not.toContain('Logo Grey');
  });
});
