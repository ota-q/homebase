import { describe, expect, it } from 'vitest';
import { CATALOG, followHosts, furnitureParts, placeFurniture, type Furniture } from '../src/lib/furniture';
import { drape, drapeBox, partBoxes } from '../src/lib/drape';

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
