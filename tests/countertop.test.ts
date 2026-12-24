import { describe, expect, it } from 'vitest';
import { CATALOG, WORKTOPS, furnitureParts, placeFurniture } from '../src/lib/furniture';
import { FINISHES } from '../src/lib/finishes';

describe('countertops', () => {
  it('counters, sinks and vanities each have one countertop part', () => {
    for (const shape of WORKTOPS) {
      const t = CATALOG.find((c) => c.shape === shape)!;
      expect(furnitureParts(placeFurniture(t, 0, [0, 0])).filter((p) => p.worktop).length, shape).toBe(1);
    }
  });
  it('a countertop keeps its own material when the piece is placed', () => {
    const t = { ...CATALOG.find((c) => c.shape === 'counter')!, finish: 'oak' as const, top: { finish: 'granite' as const } };
    const f = placeFurniture(t, 0, [0, 0]);
    expect(f.top).toEqual({ finish: 'granite' });
    expect(f.top).not.toBe(t.top);
  });
  it('speckled stones are stone', () => {
    for (const k of ['granite', 'quartz', 'concrete'] as const) expect(FINISHES[k]).toMatchObject({ kind: 'stone', fleck: true });
  });
});
