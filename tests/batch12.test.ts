import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Floorplan } from '../src/lib/floorplan';
import type { Furniture } from '../src/lib/furniture';
import { againstWall } from '../src/lib/furnitureMove';
import { lampAgainstWall, lampTurn, placeLamp, SUNSET_PRESETS, SUNSET_STAND, SUNSET_TILT, sunsetColors, sunsetDir, turnLamp } from '../src/lib/lamps';
import { applyGhost, GHOST_OPACITY } from '../src/scene/ghost';

const plan: Floorplan = { angle: 0.3, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [4, 0], [4, 3], [0, 3]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 12, perimeter: 14 }] }] };
const flat: Floorplan = { ...plan, angle: 0 };

describe('turning lamps', () => {
  it('turns to any angle from the main walls, or snapped', () => {
    const l = { position: [1, 1, 1] as [number, number, number], yaw: -plan.angle };
    expect(lampTurn(l, plan.angle)).toBe(0);
    expect(lampTurn({ ...l, ...turnLamp(l, 37, plan.angle) }, plan.angle)).toBe(37);
    expect(lampTurn({ ...l, ...turnLamp(l, 37, plan.angle, 15) }, plan.angle)).toBe(30);
    expect(lampTurn({ ...l, ...turnLamp(l, -10, plan.angle) }, plan.angle)).toBe(350);
  });
  it('swings an aimed light round with it', () => {
    const l = { position: [0, 2, 0] as [number, number, number], yaw: 0, target: [1, 0, 0] as [number, number, number] };
    const t = turnLamp(l, -90, 0).target!; // three's +90° about y takes +x to −z
    expect(t[0]).toBeCloseTo(0); expect(t[1]).toBe(0); expect(t[2]).toBeCloseTo(-1);
  });
});

describe('against the wall', () => {
  const desk: Furniture = { id: 'd', name: 'Desk', shape: 'desk', level: 0, at: [2, 0.31], angle: 0, size: [1.2, 0.75, 0.6], color: '#888' };
  it('finds pieces touching a wall, not ones out in the room', () => {
    expect(againstWall(flat, desk)).toBe(true);
    expect(againstWall(flat, { ...desk, at: [2, 1.5] })).toBe(false);
    expect(againstWall(flat, { ...desk, at: [20, 20] })).toBe(false);
  });
  it('finds lamps on or by a wall', () => {
    expect(lampAgainstWall(flat, { position: [2, 1.6, 0.12] })).toBe(true);
    expect(lampAgainstWall(flat, { position: [2, 1.6, 1.5], mount: 0 })).toBe(false);
  });
});

describe('ghosting', () => {
  it('fades every material and puts each back as it was', () => {
    const g = new THREE.Group();
    const a = new THREE.MeshStandardMaterial(), b = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5, depthWrite: false });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(), a), new THREE.Mesh(new THREE.BoxGeometry(), b));
    applyGhost(g, true); applyGhost(g, true);
    expect(a.transparent).toBe(true); expect(a.opacity).toBeCloseTo(GHOST_OPACITY); expect(a.depthWrite).toBe(false);
    expect(b.opacity).toBeCloseTo(0.5 * GHOST_OPACITY);
    applyGhost(g, false);
    expect(a.transparent).toBe(false); expect(a.opacity).toBe(1); expect(a.depthWrite).toBe(true);
    expect(b.transparent).toBe(true); expect(b.opacity).toBe(0.5); expect(b.depthWrite).toBe(false);
  });
});

describe('bed pillows', () => {
  it('lean back on the headboard: back edge up, front edge down on the mattress', async () => {
    const { CATALOG, furnitureParts, placeFurniture } = await import('../src/lib/furniture');
    for (const id of ['bedq', 'bedplatform', 'beds']) {
      const f = placeFurniture(CATALOG.find((c) => c.id === id)!, 0, [0, 0], 0);
      const pillows = furnitureParts(f).filter((p) => p.fabric === 'pillows' && !p.seam);
      expect(pillows.length).toBeGreaterThan(0);
      for (const p of pillows) {
        // the pillow's back edge (local z = −half length) after its turn about x
        const a = p.rot![0], half = p.s[2];
        const back = p.c[1] + half * Math.sin(a), front = p.c[1] - half * Math.sin(a);
        expect(back).toBeGreaterThan(front);
        expect(front).toBeGreaterThan(f.size[1] - 0.01); // resting on, not sunk in, the mattress top
      }
    }
  });
});

describe('stocked mini fridge', () => {
  it('has a glass door, LED strips, and drinks inside the cabinet; it starts lit and can be switched', async () => {
    const { CATALOG, furnitureParts, placeFurniture, powered } = await import('../src/lib/furniture');
    const f = placeFurniture(CATALOG.find((c) => c.id === 'minifridge')!, 0, [0, 0], 0);
    expect(f.screenOn).toBe(true);
    expect(powered(f)).toBe(true);
    const parts = furnitureParts(f), [w, h, d] = f.size;
    expect(parts.filter((p) => p.led).length).toBeGreaterThan(0);
    expect(parts.some((p) => p.glass === 'clear')).toBe(true);
    // the drinks: coloured cans and bottles, all inside the cabinet behind the glass
    const glass = parts.find((p) => p.glass)!, drinks = parts.filter((p) => p.kind === 'cyl' && p.color && !p.metal);
    expect(drinks.length).toBeGreaterThan(20);
    for (const p of drinks) {
      expect(Math.abs(p.c[0]) + p.s[0]).toBeLessThan(w / 2);
      expect(p.c[2] + p.s[0]).toBeLessThan(glass.c[2]);
      expect(p.c[1] + p.s[1] / 2).toBeLessThan(h);
    }
    expect(d).toBeGreaterThan(0);
    // a plain fridge has no light to switch
    expect(powered(placeFurniture(CATALOG.find((c) => c.id === 'fridge')!, 0, [0, 0], 0))).toBe(false);
  });
});

describe('sunset lamp', () => {
  it('stands on a floor or table, tipped up towards the nearest wall', () => {
    const r = placeLamp('sunset', flat, [2, 0, 0.5], [0, 1, 0]);
    expect(r.position[1]).toBeCloseTo(SUNSET_STAND, 6);
    expect(r.mount).toBe(0);
    expect(r.sideways).toBe(false);
    expect(r.tilt).toBe(SUNSET_TILT);
    // nearest wall is z = 0: it faces -z
    const d = sunsetDir(r);
    const fz = Math.cos(r.yaw!) * d[2];
    expect(fz).toBeLessThan(0);
    expect(d[1]).toBeCloseTo(Math.cos((SUNSET_TILT * Math.PI) / 180), 6);
  });
  it('fixes to a wall sideways, shining straight out of it', () => {
    const r = placeLamp('sunset', flat, [4, 1.2, 1.5], [-1, 0, 0]);
    expect(r.sideways).toBe(true);
    expect(r.position[0]).toBeCloseTo(3.9, 6);
    expect(r.yaw).toBeCloseTo(Math.atan2(-1, 0), 6);
    expect(sunsetDir(r)).toEqual([0, 0, 1]);
    // kept clear of the floor and ceiling
    expect(placeLamp('sunset', flat, [4, 0.05, 1.5], [-1, 0, 0]).position[1]).toBeCloseTo(0.3, 6);
  });
  it('has three colours, from a preset to start', () => {
    expect(sunsetColors({})).toEqual(SUNSET_PRESETS[0].colors);
    const own: [string, string, string] = ['#ffffff', '#00ff00', '#0000ff'];
    expect(sunsetColors({ gradient: own })).toEqual(own);
    for (const p of SUNSET_PRESETS) expect(p.colors).toHaveLength(3);
  });
});
