import { describe, expect, it } from 'vitest';
import { CATALOG, followHosts, furnitureParts, placeFurniture, type Furniture } from '../src/lib/furniture';
import { canDrapeOn, drape, drapeBox, heightBoxes, partBoxes } from '../src/lib/drape';

const sofa = placeFurniture(CATALOG.find((c) => c.id === 'sofa3')!, 0, [1, 2], 0.5);
const parts = furnitureParts(sofa);

/** How far the cloth's deepest point sinks into the sofa's solids. */
function sunk(pos: Float32Array) {
  let worst = 0;
  for (const b of partBoxes(parts)) for (let k = 0; k < pos.length; k += 3) {
    const d = Math.min(pos[k] - b.min[0], b.max[0] - pos[k], pos[k + 1] - b.min[1], b.max[1] - pos[k + 1], pos[k + 2] - b.min[2], b.max[2] - pos[k + 2]);
    worst = Math.max(worst, d);
  }
  return worst;
}

describe('throw blanket', () => {
  it('drapes over the back of a sofa: up over the top and down behind it, not through it', () => {
    const d = drape(parts, sofa.size, [1.3, 0.012, 1.6], 'back');
    const b = drapeBox(d, 0);
    expect(b.max[1]).toBeGreaterThan(0.84);
    expect(b.min[2]).toBeLessThan(-0.46);
    expect(sunk(d.pos)).toBeLessThan(0.02);
  });

  it('hangs over an arm, and goes to the left one when asked', () => {
    const right = drapeBox(drape(parts, sofa.size, [1.3, 0.006, 1.7], 'arm'), 0);
    const left = drapeBox(drape(parts, sofa.size, [1.3, 0.006, 1.7], 'arm', true), 0);
    expect(right.max[0]).toBeGreaterThan(1.06);
    expect(left.min[0]).toBeLessThan(-1.06);
  });

  it('folded on the seat sits on the cushions in a thick stack', () => {
    const d = drape(parts, sofa.size, [1.3, 0.008, 1.6], 'seat');
    expect(d.layers).toBeGreaterThan(2);
    expect(drapeBox(d, 0).min[1]).toBeGreaterThan(0.5);
  });

  it('moves, turns and changes floor with the piece it lies on', () => {
    const blanket: Furniture = { ...placeFurniture(CATALOG.find((c) => c.id === 'throwknit')!, 0, [1, 2], 0.5), on: sofa.id };
    const moved = { ...sofa, at: [3, 4] as [number, number], angle: 1.2 };
    const out = followHosts({ furniture: [moved, blanket] });
    expect(out.furniture![1]).toMatchObject({ at: [3, 4], angle: 1.2, level: 0 });
    const same = { furniture: [sofa, blanket] };
    expect(followHosts(same)).toBe(same);
  });
});

describe('throws on any piece', () => {
  it('go on 3D models and pieces of any kind, not on rugs, other throws or what hangs on a wall', () => {
    expect(canDrapeOn({ shape: 'box', size: [2.29, 0.93, 1.03] })).toBe(true); // an uploaded sofa
    expect(canDrapeOn({ shape: 'table', size: [0.51, 0.45, 0.51] })).toBe(true);
    expect(canDrapeOn({ shape: 'rug', size: [2, 0.01, 3] })).toBe(false);
    expect(canDrapeOn({ shape: 'throw', size: [1.3, 0.01, 1.6] })).toBe(false);
    expect(canDrapeOn({ shape: 'picture', size: [0.5, 0.6, 0.02] })).toBe(false);
    expect(canDrapeOn({ shape: 'box', size: [0.1, 0.1, 0.1] })).toBe(false); // too small to lie on
  });

  it("settle on a model's own shape: a sofa's seat, back and arms, from its triangles", () => {
    // a sofa as triangles: seat 0.45 high, back 0.9 at the rear, arms 0.65 at the sides (each a flat square, two triangles)
    const quad = (x0: number, x1: number, z0: number, z1: number, y: number) => [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1];
    const tris = new Float32Array([...quad(-1, 1, -0.45, 0.45, 0.45), ...quad(-1, 1, -0.45, -0.25, 0.9), ...quad(-1, -0.8, -0.45, 0.45, 0.65), ...quad(0.8, 1, -0.45, 0.45, 0.65)]);
    const boxes = heightBoxes(tris, [2, 0.9, 0.9]);
    const topAt = (x: number, z: number) => Math.max(0, ...boxes.filter((b) => x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2]).map((b) => b.max[1]));
    expect(topAt(0, 0.2)).toBeCloseTo(0.45, 2);
    expect(topAt(0, -0.4)).toBeCloseTo(0.9, 2);
    expect(topAt(-0.95, 0.2)).toBeCloseTo(0.65, 2);
    // over the back: it settles high at the back of the seat, as on a drawn sofa
    const d = drape(boxes, [2, 0.9, 0.9], [1.3, 0.01, 1.6], 'back');
    let top = 0;
    for (let k = 1; k < d.pos.length; k += 3) top = Math.max(top, d.pos[k]);
    expect(top).toBeGreaterThan(0.88);
  });

  it('spreads over the top of a table, hanging down its sides', () => {
    const d = drape([{ min: [-0.4, 0, -0.4], max: [0.4, 0.45, 0.4] }], [0.8, 0.45, 0.8], [1.3, 0.01, 1.6], 'back');
    let top = 0, low = 1;
    for (let k = 1; k < d.pos.length; k += 3) { top = Math.max(top, d.pos[k]); low = Math.min(low, d.pos[k]); }
    expect(top).toBeGreaterThan(0.44);
    expect(top).toBeLessThan(0.5);
    expect(low).toBeLessThan(0.3);
  });
});
