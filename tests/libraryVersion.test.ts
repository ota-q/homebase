import { describe, expect, it, vi } from 'vitest';
import type { Floorplan } from '../src/lib/floorplan';
import type { Furniture } from '../src/lib/furniture';
import { fits, moveWithin, outside } from '../src/lib/furnitureMove';
import { releases } from '../src/app/VersionTag';
import { addToLibrary, entryOf, fetchIndex, LIBRARY_FORMAT, modelOf, modelPath, removeFromLibrary } from '../src/lib/modelLibrary';
import { stileOf, STILE, STILE_MAX } from '../src/lib/openings';
import { houseModel } from '../src/lib/houseModel';
import { readFileSync } from 'node:fs';

const room = (x0: number, x1: number) => ({ outline: [[x0, 0], [x1, 0], [x1, 3], [x0, 3]] as [number, number][], holes: [], heights: [2.6, 2.6, 2.6, 2.6], holeHeights: [], area: 3 * (x1 - x0), perimeter: 2 * (x1 - x0) + 6 });
const two: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [room(0, 4), room(4, 8)] }] };
const sofa: Furniture = { id: 'f', name: 'Sofa', shape: 'sofa', level: 0, at: [3.9, 1.5], angle: 0, size: [2, 0.8, 0.9], color: '#888' };

describe('pieces poking through an inside wall', () => {
  it('measures how far it pokes out', () => {
    expect(fits(two, sofa, 0)).toBe(false);
    expect(outside(two, sofa, 0)).toBeGreaterThan(0);
    expect(outside(two, { ...sofa, at: [2, 1.5] }, 0)).toBe(0);
  });
  it('can still be dragged back in, or along the wall', () => {
    const back = moveWithin(two, sofa, [2, 1.5], 0);
    expect(back).toEqual([2, 1.5]);
    const along = moveWithin(two, sofa, [3.9, 1.2], 0);
    expect(along[1]).toBeCloseTo(1.2, 6);
  });
  it('and nudged a step either way by the arrow keys', () => {
    const left = moveWithin(two, sofa, [3.85, 1.5], 0);
    expect(left[0]).toBeCloseTo(3.85, 6);
    // fully into the next room: it fits there, so it goes
    const over = moveWithin(two, sofa, [6, 1.5], 0);
    expect(over).toEqual([6, 1.5]);
  });
  it('but not pushed further out through the outside of the house', () => {
    const out = moveWithin(two, { ...sofa, at: [3.9, 2.9] }, [3.9, 3.6], 0);
    expect(out[1]).toBeLessThan(3.6);
  });
});

describe('the version under the view pad', () => {
  it('reads the changelog into releases, each with its version', () => {
    const r = releases(readFileSync('CHANGELOG.md', 'utf8'));
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
    expect(r[0].version).toBe(pkg.version);
    expect(r.at(-1)!.title).toContain('First version');
    expect(r.filter((x) => x.body.some((b) => b.points.length)).length).toBeGreaterThan(8);
  });
  it('carries a point onto its next line', () => {
    const r = releases('## 1.2.0 · today: x\n\n### Added\n\n- one\n  more\n- two\n');
    expect(r[0].body[0]).toEqual({ head: 'Added', points: ['one more', 'two'] });
  });
});

describe('a private model library', () => {
  const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  const b64 = (s: string) => Buffer.from(s).toString('base64');
  it('is empty when the repository has no list yet, and says so when there is no repository', async () => {
    const f = vi.fn(async (url: string) => (url.endsWith('library.json') ? ok({}, 404) : ok({})));
    expect((await fetchIndex('t', 'me/lib', f as unknown as typeof fetch)).models).toEqual([]);
    const g = vi.fn(async () => ok({}, 404));
    await expect(fetchIndex('t', 'me/lib', g as unknown as typeof fetch)).rejects.toThrow(/make the repository/);
  });
  it('sends the file then the list, with the token, only to GitHub', async () => {
    const calls: [string, RequestInit | undefined][] = [];
    const f = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push([url, init]);
      if (url.endsWith('library.json') && !init?.method) return ok({ sha: 's1', content: b64(JSON.stringify({ format: LIBRARY_FORMAT, models: [] })) });
      return ok({}, 201);
    });
    const m = modelOf({ name: 'Lamp', shape: 'box', size: [0.2, 0.5, 0.2], color: '#999', ikea: 'own:b1' }, 'b1');
    await addToLibrary(m, new Uint8Array([103, 108, 84, 70]).buffer, 't', 'me/lib', f as unknown as typeof fetch);
    expect(calls.every(([u]) => u.startsWith('https://api.github.com/repos/me/lib/'))).toBe(true);
    expect(calls[0][0]).toContain(modelPath('b1'));
    const put = calls.at(-1)!;
    expect(put[1]?.method).toBe('PUT');
    const sent = JSON.parse(Buffer.from(JSON.parse(put[1]!.body as string).content, 'base64').toString());
    expect(sent.models[0]).toMatchObject({ name: 'Lamp', blob: 'b1' });
    expect(sent.models[0].ikea).toBeUndefined();
    expect((put[1]!.headers as Record<string, string>).Authorization).toBe('Bearer t');
  });
  it('gives catalogue entries that point at the model', () => {
    const e = entryOf({ name: 'Lamp', shape: 'box', size: [1, 1, 1], color: '#999', blob: 'b1', addedAt: 1 });
    expect(e).toMatchObject({ id: 'lib:b1', ikea: 'own:b1', library: true });
  });
  it('takes a model out: the list first, then the file', async () => {
    const calls: [string, string][] = [];
    const f = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push([init?.method ?? 'GET', url]);
      if (url.endsWith('library.json') && !init?.method) return ok({ sha: 's1', content: b64(JSON.stringify({ format: LIBRARY_FORMAT, models: [{ name: 'Lamp', blob: 'b1' }] })) });
      if (url.endsWith('.glb') && !init?.method) return ok({ sha: 'g1' });
      return ok({});
    });
    await removeFromLibrary('b1', 't', 'me/lib', f as unknown as typeof fetch);
    expect(calls.map((c) => c[0])).toEqual(['GET', 'PUT', 'GET', 'DELETE']);
  });
});

describe('a glass door frame', () => {
  const door = { id: 'd', kind: 'door' as const, loop: -1, edge: 0, d: 2, width: 0.9, height: 2.05, sill: 0, make: 'glass' as const };
  it('is 6 cm unless set, and kept to what fits the leaf', () => {
    expect(stileOf(door)).toBe(STILE);
    expect(stileOf({ ...door, stile: 0.12 })).toBe(0.12);
    expect(stileOf({ ...door, stile: 1 })).toBe(STILE_MAX);
    expect(stileOf({ ...door, width: 0.4, stile: 0.25 })).toBeCloseTo(0.145, 6);
  });
  it('makes the pane narrower as it widens', () => {
    const glassW = (stile?: number) => {
      const it = { ...door, swing: 0, ...(stile ? { stile } : {}) };
      const p: Floorplan = { angle: 0, levels: [{ y: 0, height: 2.6, rooms: [{ ...room(0, 4), items: [it] }] }] };
      const g = houseModel(p).solids.filter((s) => s.m === 'glass');
      return Math.max(...g.map((s) => Math.max(s.s[0], s.s[2])));
    };
    expect(glassW(0.15)).toBeCloseTo(glassW() - 0.18, 2);
  });
});

describe('stair railings', () => {
  const stairPlan = (style: 'solid' | 'open', railing: 'bars' | 'woodbars'): Floorplan => ({ angle: 0, levels: [
    { y: 0, height: 2.7, rooms: [room(0, 4)], stairs: [{ id: 's', at: [2, 1.5], width: 0.9, length: 3, angle: 0, rise: 2.7, style, railing, wall: 'none' }] },
    { y: 2.7, height: 2.6, rooms: [room(0, 4)] },
  ] } as Floorplan);
  it('stand on a board up the side of solid stairs, every bar the same length', () => {
    const solids = houseModel(stairPlan('solid', 'woodbars')).solids;
    const bars = solids.filter((s) => s.m === 'rail' && s.s[0] < 0.02);
    const lengths = new Set(bars.map((b) => b.s[1].toFixed(3)));
    expect(bars.length).toBeGreaterThan(20);
    expect(lengths.size).toBe(1);
    // the board: one per side, sloping, in the stairs' own finish
    expect(solids.filter((s) => s.m === 'stair' && s.rz && s.s[2] === 0.04)).toHaveLength(2);
  });
  it('have a rounded handrail, and rounded treads', () => {
    const solids = houseModel(stairPlan('open', 'woodbars')).solids;
    expect(solids.find((s) => s.m === 'doorWood')?.round).toBeGreaterThan(0);
    expect(solids.filter((s) => s.m === 'stair' && !s.rz).every((s) => s.round)).toBe(true);
    const metal = houseModel(stairPlan('open', 'bars')).solids.find((s) => s.m === 'rail' && s.s[0] > 1);
    expect(metal?.cyl).toBe('x');
  });
});
