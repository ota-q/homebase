import { describe, expect, it } from 'vitest';
import { addAnchor, alongPath, anchorsOf, cablePath, moveAnchor, removeAnchor, stringBulbs, stringLightSpots, MAX_STRING_LIGHTS } from '../src/lib/stringLights';

const lamp = (points: [number, number, number][], extra = {}) => ({ position: [1, 2, 3] as [number, number, number], points, ...extra });

describe('string lights', () => {
  it('hangs each span lowest in its middle, through every anchor', () => {
    const path = cablePath([[0, 2, 0], [2, 2, 0], [4, 2, 0]], 0.1, 10);
    expect(path[0]).toEqual([0, 2, 0]);
    expect(path[10][1]).toBeCloseTo(2);
    expect(path[20]).toEqual([4, 2, 0]);
    expect(path[5][1]).toBeCloseTo(2 - 0.1 * 2);
  });
  it('a pulled-tight string runs straight', () => {
    expect(cablePath([[0, 2, 0], [2, 2, 0]], 0, 8).every((p) => Math.abs(p[1] - 2) < 1e-9)).toBe(true);
  });
  it('spaces bulbs evenly along the whole string, past the anchors', () => {
    const pts = alongPath(cablePath([[0, 2, 0], [1, 2, 0], [3, 2, 0]], 0), 0.3);
    expect(pts).toHaveLength(10);
    for (let i = 1; i < pts.length; i++) expect(pts[i][0] - pts[i - 1][0]).toBeCloseTo(0.3);
  });
  it('closer bulbs for small frosted ones', () => {
    const globe = stringBulbs(lamp([[0, 0, 0], [3, 0, 0]], { sag: 0 })), frosted = stringBulbs(lamp([[0, 0, 0], [3, 0, 0]], { sag: 0, bulb: 'frosted' }));
    expect(frosted.length).toBe(2 * globe.length);
  });
  it('a few real lights stand in for the bulbs', () => {
    expect(stringLightSpots(lamp([[0, 0, 0], [3, 0, 0]]))).toHaveLength(2);
    expect(stringLightSpots(lamp([[0, 0, 0], [40, 0, 0]]))).toHaveLength(MAX_STRING_LIGHTS);
  });
  it('adds, moves and removes anchors, the lamp staying at the first', () => {
    let l = { position: [0, 0, 0] as [number, number, number], points: undefined as [number, number, number][] | undefined };
    l = { ...l, ...addAnchor(l, [1, 2, 3]) };
    l = { ...l, ...addAnchor(l, [2, 2, 3]) };
    expect(anchorsOf(l)).toEqual([[1, 2, 3], [2, 2, 3]]);
    l = { ...l, ...moveAnchor(l, 0, [0, 2.5, 3]) };
    expect(l.position).toEqual([0, 2.5, 3]);
    expect(anchorsOf(l)[1]).toEqual([2, 2, 3]);
    l = { ...l, ...removeAnchor(l, 0) };
    expect(anchorsOf(l)).toEqual([[2, 2, 3]]);
  });
});
