import { describe, expect, it } from 'vitest';
import { roundSteps, SHADOW_MIN } from '../src/scene/batchParts';
import { frontZ, type BlobSpec } from '../src/lib/blob';

describe('lighter detail', () => {
  it('small parts get fewer rounding steps than big ones', () => {
    expect(roundSteps([0.01, 0.01, 0.01])).toBe(1);
    expect(roundSteps([0.05, 0.02, 0.02])).toBe(2);
    expect(roundSteps([0.3, 0.1, 0.1])).toBe(3);
    expect(roundSteps([1, 0.5, 0.5])).toBe(4);
    expect(SHADOW_MIN).toBeGreaterThan(0);
  });
  it('an outline shape keeps its exact surface', () => {
    // a 20 cm square slab, 4 cm thick, its edges rounded 1 cm: the front face is at z = 0.02 well inside it
    const s: BlobSpec = { prims: [{ t: 'outline', pts: [[-0.1, -0.1], [0.1, -0.1], [0.1, 0.1], [-0.1, 0.1]], z: 0, hz: 0.02, re: 0.01 }], k: 0, cell: 0.004 };
    expect(frontZ(s, 0, 0)).toBeCloseTo(0.02, 3);
    expect(frontZ(s, 0.05, -0.03)).toBeCloseTo(0.02, 3);
    expect(frontZ(s, 0.2, 0)).toBeUndefined();
  });
});

describe('shadows split by kind', async () => {
  const { shadowSplit, PIECE_SHADOWS } = await import('../src/scene/ShadowBudget');
  it('two in all, one a spotlight when both kinds ask, whatever the view', () => {
    expect(PIECE_SHADOWS).toBe(2);
    expect(shadowSplit(0, 0)).toEqual([0, 0]);
    expect(shadowSplit(5, 0)).toEqual([2, 0]);
    expect(shadowSplit(0, 3)).toEqual([0, 2]);
    expect(shadowSplit(4, 3)).toEqual([1, 1]);
    expect(shadowSplit(1, 0)).toEqual([1, 0]);
  });
});
