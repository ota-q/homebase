import { describe, expect, it } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import { CATALOG, extent, furnitureParts, placeFurniture, powered } from '../src/lib/furniture';
import { ikeaShape, ikeaType, type IkeaItem } from '../src/lib/ikea';
import { ceilingLift, FIXTURES, LUNA_CLOUD, LUNA_FIRE, LUNA_SIZE, lunaColors, lunaMode, placeLamp } from '../src/lib/lamps';
import { ikeaLight, ikeaPose, lampHeads, lightRig, pieceLight, posed, snapRig, spotHeads, upsideDown, type Surface } from '../src/lib/pieceLight';

const plan: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [4, 0], [4, 3], [0, 3]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 12, perimeter: 14 }] }] };
const L = ['li001'];
const item = (type: string, cats = L): IkeaItem => ({ id: '10311488', name: 'TEST', type, cats, variant: 'white', bytes: 1, hash: 'h', dims: {}, colors: [] });

describe('IKEA lighting', () => {
  it('knows what kind of light each product is', () => {
    expect(ikeaLight({ type: 'Pendant lamp', cats: L })).toBe('pendant');
    expect(ikeaLight({ type: 'Pendant lamp shade', cats: L })).toBe('pendant');
    expect(ikeaLight({ type: 'Pendant lamp with 3 lamps', cats: L })).toBe('chandelier');
    expect(ikeaLight({ type: 'LED chandelier, 8-armed', cats: L })).toBe('chandelier');
    expect(ikeaLight({ type: 'Ceiling lamp', cats: L })).toBe('ceiling');
    expect(ikeaLight({ type: 'Ceiling spotlight with 3 spots', cats: L })).toBe('track');
    expect(ikeaLight({ type: 'Floor lamp with 3-spot', cats: L })).toBe('spots');
    expect(ikeaLight({ type: 'Ceiling track, 5-spots', cats: L })).toBe('track');
    expect(ikeaLight({ type: 'LED clamp spotlight', cats: L })).toBe('spot');
    expect(ikeaLight({ type: 'Table lamp', cats: L })).toBe('table');
    expect(ikeaLight({ type: 'Floor lamp, arched', cats: L })).toBe('floor');
    expect(ikeaLight({ type: 'Floor uplighter/reading lamp', cats: L })).toBe('uplight');
    expect(ikeaLight({ type: 'Work lamp', cats: L })).toBe('work');
    expect(ikeaLight({ type: 'Wall lamp, wired-in installation', cats: L })).toBe('wall');
    expect(ikeaLight({ type: 'Wall up/downlighter, wired-in', cats: L })).toBe('updown');
    expect(ikeaLight({ type: 'LED kitchen worktop lighting strip', cats: L })).toBe('strip');
    expect(ikeaLight({ type: 'LED bulb E27 806 lumen', cats: L })).toBe('bulb');
    expect(ikeaLight({ type: 'Lámpara de pie', cats: L })).toBe('floor');
    expect(ikeaLight({ type: 'Mirror cabinet w built-in lighting', cats: ['ba001'] })).toBe('builtin');
  });
  it('leaves out what gives no light, and things that only say "light"', () => {
    for (const t of ['Cord set', 'Lamp shade', 'Floor lamp base', 'Power supply cord', 'Extension downrod for ceiling fan']) expect(ikeaLight({ type: t, cats: L })).toBeUndefined();
    for (const t of ['Duvet, light warm', 'Wall cabinet with door', 'Countertop', 'Floor mirror', 'Ceiling-mounted range hood']) expect(ikeaLight({ type: t, cats: ['st001'] })).toBeUndefined();
    expect(ikeaShape({ type: 'Duvet, light warm', cats: ['tl001'] })).not.toBe('lamp');
    expect(ikeaShape({ type: 'Mirror with built-in lighting', cats: ['de001'] })).not.toBe('lamp');
  });
  it('places lamps lit, wall lamps on the wall and strips under a cabinet', () => {
    const pend = ikeaType(item('Pendant lamp'), [0.35, 2.07, 0.35]);
    expect(pend.light).toBe('pendant'); expect(pend.lift).toBeUndefined();
    expect(placeFurniture(pend, 0, [1, 1]).screenOn).toBe(true);
    expect(ikeaType(item('Wall lamp'), [0.2, 0.3, 0.15]).lift).toBe(1.7);
    expect(ikeaType(item('LED kitchen worktop lighting strip'), [0.4, 0.014, 0.02]).lift).toBe(1.4);
    expect(powered(placeFurniture(pend, 0, [1, 1]))).toBe(true);
  });
  it('hangs a ceiling lamp from the ceiling, a long pendant 1 m down at most', () => {
    expect(ceilingLift(plan, 0, [2, 1.5], 0.25)).toBeCloseTo(2.35);
    expect(ceilingLift(plan, 0, [2, 1.5], 2.07)).toBeCloseTo(1.6);
  });
  it('reads older IKEA lamps (placed before they lit up) from their name', () => {
    expect(pieceLight({ shape: 'lamp', size: [0.1, 0.2, 0.1], ikea: '1', name: 'NYMÅNE wall up/downlighter, white' })).toBe('updown');
    expect(pieceLight({ shape: 'lamp', size: [0.4, 1.6, 0.4] })).toBe('floor');
    expect(pieceLight({ shape: 'sofa', size: [2, 0.8, 0.9] })).toBeUndefined();
  });
});

describe('light rigs', () => {
  it('throws a pendant light down from the bottom of its fitting, cone and all', () => {
    const r = lightRig('pendant', [0.35, 2.07, 0.35]);
    const beam = r.find((e) => e.dir)!;
    expect(beam.dir).toEqual([0, -1, 0]); expect(beam.at[1]).toBeLessThan(0.2); expect(beam.angle).toBeGreaterThan(0.8);
  });
  it('aims an uplighter up and spreads spot heads along the fitting', () => {
    expect(lightRig('uplight', [0.3, 1.8, 0.3])[0].dir).toEqual([0, 1, 0]);
    const spots = lightRig('track', [1.3, 0.2, 0.57], spotHeads({ name: 'RÖKFRI ceiling spotlight with 3 spots', size: [1.3, 0.2, 0.57] }));
    expect(spots).toHaveLength(3);
    expect(spots[0].at[0]).toBeLessThan(0); expect(spots[2].at[0]).toBeGreaterThan(0);
    expect(spots.every((e) => e.angle! < 0.5)).toBe(true);
  });
  it('keeps every source inside (or just in front of) the piece', () => {
    for (const k of ['pendant', 'chandelier', 'ceiling', 'table', 'floor', 'work', 'wall', 'updown', 'spot', 'strip', 'bulb'] as const) {
      for (const e of lightRig(k, [0.4, 0.5, 0.3])) { expect(Math.abs(e.at[0])).toBeLessThanOrEqual(0.2); expect(e.at[1]).toBeGreaterThanOrEqual(0); expect(e.at[1]).toBeLessThanOrEqual(0.5); }
    }
  });
});

describe('machines', () => {
  for (const id of ['printer', 'espresso', 'coffeemaker']) {
    it(`draws the ${id} within its size`, () => {
      const t = CATALOG.find((c) => c.id === id)!;
      const f = placeFurniture(t, 0, [0, 0]);
      expect(furnitureParts(f).length).toBeGreaterThan(15);
      const e = extent(f);
      expect(e.max[0] - e.min[0]).toBeLessThanOrEqual(t.size[0] + 0.02);
      expect(e.max[1]).toBeLessThanOrEqual(t.size[1] + 0.02);
      expect(e.max[2] - e.min[2]).toBeLessThanOrEqual(t.size[2] + 0.06);
    });
  }
  it('lights the printer and espresso machine screens', () => {
    expect(powered(placeFurniture(CATALOG.find((c) => c.id === 'printer')!, 0, [0, 0]))).toBe(true);
    expect(powered(placeFurniture(CATALOG.find((c) => c.id === 'espresso')!, 0, [0, 0]))).toBe(true);
  });
});

describe('LIFX Luna', () => {
  const room: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ outline: [[0, 0], [4, 0], [4, 3], [0, 3]], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 12, perimeter: 14 }] }] };
  it('is fixed flat to the wall tapped, on the room side, facing into the room', () => {
    expect(FIXTURES.luna.label).toBe('LIFX Luna');
    // tapped on the outside face of the wall along z = 0 (from outside the house)
    const p = placeLamp('luna', room, [2, 1.5, -0.1], [0, 0, -1]);
    expect(p.sideways).toBe(true);
    expect(p.position[1]).toBe(1.5);
    expect(p.position[2]).toBeCloseTo(LUNA_SIZE[2] / 2 + 0.004);
    expect(Math.cos(p.yaw!)).toBeCloseTo(1);
  });
  it('goes on the nearest wall, 1.3 m up, when a floor is tapped', () => {
    const p = placeLamp('luna', room, [3.7, 0, 1.5], [0, 1, 0]);
    expect(p.position[0]).toBeCloseTo(4 - LUNA_SIZE[2] / 2 - 0.004);
    expect(p.position[1]).toBe(1.3);
  });
  it('shows a gradient to start, one colour, clouds or fire', () => {
    expect(lunaMode({})).toBe('gradient');
    const g: [string, string, string] = ['#111111', '#222222', '#333333'];
    expect(lunaColors({ gradient: g })).toEqual(g);
    expect(lunaColors({ lunaMode: 'cloud' })).toEqual(LUNA_CLOUD);
    expect(lunaColors({ lunaMode: 'fire', gradient: g })).toEqual(LUNA_FIRE);
    expect(lunaColors({ lunaMode: 'colour', color: '#ff0000' })).toEqual(['#ff0000', '#ff0000', '#ff0000']);
    expect(lunaColors({ lunaMode: 'colour' }, '#fff1dc')).toEqual(['#fff1dc', '#fff1dc', '#fff1dc']);
  });
});

/** A model's surface made of square patches of tiny triangles: each patch is [x, y, z, half-size]. */
function surface(patches: [number, number, number, number][]): Surface {
  const c: number[] = [], a: number[] = [];
  for (const [x, y, z, r] of patches) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { c.push(x + (i * r) / 2, y, z + (j * r) / 2); a.push((r * r) / 6); }
  return { c: new Float32Array(c), a: new Float32Array(a) };
}

describe('lights sit in their lamp', () => {
  it('moves an arc floor lamp’s light to where its shade hangs, not the middle of its box', () => {
    // base at one end, shade out at the other, at the top
    const s = surface([[-0.6, 0.01, 0, 0.15], [0.6, 1.8, 0, 0.18], [0.6, 1.7, 0, 0.18]]);
    const rig = snapRig('floor', lightRig('floor', [1.6, 2, 0.4]), [1.6, 2, 0.4], s);
    for (const e of rig) { expect(e.at[0]).toBeGreaterThan(0.45); expect(e.at[1]).toBeGreaterThan(1.5); }
  });
  it('keeps a pendant’s light down in its shade, not up its cord', () => {
    const s = surface([[0, 0.1, 0, 0.15], [0.3, 0.05, 0, 0.15], [0, 1.2, 0, 0.05]]);
    const rig = snapRig('pendant', lightRig('pendant', [0.7, 1.3, 0.3]), [0.7, 1.3, 0.3], s);
    for (const e of rig) expect(e.at[1]).toBeLessThan(0.3);
  });
  it('gives each spot of a track its own head', () => {
    const heads = [-0.45, -0.15, 0.15, 0.45];
    const s = surface([[0, 0.17, 0, 0.6], ...heads.map((x) => [x + 0.05, 0.05, 0.02, 0.04] as [number, number, number, number])]);
    const rig = snapRig('track', lightRig('track', [1.3, 0.2, 0.15], 4), [1.3, 0.2, 0.15], s);
    rig.forEach((e, k) => { expect(e.at[0]).toBeCloseTo(heads[k] + 0.05, 1); expect(e.at[1]).toBeLessThan(0.1); });
  });
  it('puts a light in a pendant’s shade in its middle, not against one side', () => {
    // a wide shade: a ring of wall, its top closed over
    const ring: [number, number, number, number][] = [];
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; ring.push([Math.cos(a) * 0.18, 0.1, Math.sin(a) * 0.18, 0.04]); }
    const s = surface([...ring, [0, 0.2, 0, 0.1], [0, 1, 0, 0.01]]);
    const [e] = snapRig('pendant', lightRig('pendant', [0.4, 1.1, 0.4]), [0.4, 1.1, 0.4], s);
    expect(Math.hypot(e.at[0], e.at[2])).toBeLessThan(0.05);
  });
  it('gives each lamp of a three-lamp pendant its own light', () => {
    const at: [number, number, number][] = [[-0.3, 0.2, 0], [0.05, 0.45, 0.05], [0.3, 0.3, -0.05]];
    const s = surface([...at.map(([x, y, z]) => [x, y, z, 0.06] as [number, number, number, number]), [0, 0.9, 0, 0.1]]);
    const name = 'TEST Pendant lamp with 3 lamps', size: [number, number, number] = [0.9, 1, 0.4];
    expect(lampHeads('chandelier', { name, size })).toBe(3);
    const rig = snapRig('chandelier', lightRig('chandelier', size, 3), size, s);
    for (const p of at) expect(rig.some((e) => Math.hypot(e.at[0] - p[0], e.at[1] - p[1], e.at[2] - p[2]) < 0.05)).toBe(true);
  });
  it('turns IKEA’s ceiling lamps the right way up, and nothing else', () => {
    const lamp = (name: string) => ({ shape: 'lamp', size: [0.3, 1, 0.3] as [number, number, number], ikea: '1', name });
    expect(upsideDown(lamp('MELODI Pendant lamp, white'))).toBe(true);
    expect(upsideDown(lamp('STORSLINGA LED chandelier, 8-armed'))).toBe(true);
    expect(upsideDown(lamp('KABOMBA Ceiling lamp'))).toBe(true);
    expect(upsideDown(lamp('NYMÅNE Floor/reading lamp, white'))).toBe(false);
    expect(upsideDown({ ...lamp('MELODI Pendant lamp'), ikea: undefined })).toBe(false);
  });
  it('stands up a wall lamp stored lying on its back, its back to the wall', () => {
    const lamp = { shape: 'lamp', ikea: '1', name: 'RORKULT Wall lamp', size: [0.35, 0.35, 0.15] as [number, number, number] };
    expect(ikeaPose(lamp, true)).toBe('stood');
    expect(ikeaPose(lamp, false)).toBeUndefined();
    // placed lying down before this: left as it was
    expect(ikeaPose({ ...lamp, size: [0.35, 0.15, 0.35] }, true)).toBeUndefined();
    // the model's plate (its bottom) goes to the back, its face (its top) to the front, and it fills the piece's height
    const model: [number, number, number] = [0.35, 0.15, 0.35], size: [number, number, number] = [0.35, 0.35, 0.15];
    expect(posed([0, 0, 0], model, size, 'stood')).toEqual([0, 0.175, -0.075]);
    expect(posed([0, 0.15, 0], model, size, 'stood')[2]).toBeCloseTo(0.075);
    expect(posed([0, 0, 0.175], model, size, 'stood')[1]).toBeCloseTo(0);
    // a ceiling lamp's plate goes to the top
    expect(posed([0, 0, 0], [0.4, 1, 0.4], [0.4, 1, 0.4], 'over')[1]).toBe(1);
  });
  it('leaves strips and lamps with nothing to go on as they are', () => {
    const rig = lightRig('strip', [1, 0.1, 0.3]);
    expect(snapRig('strip', rig, [1, 0.1, 0.3], surface([[0.4, 0.05, 0, 0.1]]))).toBe(rig);
    const t = lightRig('table', [0.3, 0.5, 0.3]);
    expect(snapRig('table', t, [0.3, 0.5, 0.3], { c: new Float32Array(), a: new Float32Array() })).toBe(t);
  });
});
