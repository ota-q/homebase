import { describe, expect, it } from 'vitest';
import { blobDist, blobMesh, frontZ, primDist, type BlobSpec } from '../src/lib/blob';

const sphere: BlobSpec = { prims: [{ t: 'ell', c: [0, 0.1, 0], r: [0.1, 0.1, 0.1] }], k: 0.02, cell: 0.008 };

/** Every edge of a closed surface is shared by exactly two triangles, running opposite ways. */
function closed(index: Uint32Array) {
  const seen = new Map<string, number>();
  for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = index[t + e], b = index[t + ((e + 1) % 3)], k = `${a},${b}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  for (const [k, n] of seen) { const [a, b] = k.split(','); if (n !== 1 || seen.get(`${b},${a}`) !== 1) return false; }
  return true;
}

describe('soft shapes', () => {
  it('meshes a ball onto its surface, closed, facing out', () => {
    const m = blobMesh(sphere);
    expect(m.index.length).toBeGreaterThan(1000);
    for (let p = 0; p < m.position.length / 3; p++) {
      const x = m.position[p * 3], y = m.position[p * 3 + 1] - 0.1, z = m.position[p * 3 + 2];
      expect(Math.hypot(x, y, z)).toBeCloseTo(0.1, 3);
      expect(m.normal[p * 3] * x + m.normal[p * 3 + 1] * y + m.normal[p * 3 + 2] * z).toBeGreaterThan(0);
    }
    expect(closed(m.index)).toBe(true);
    // triangles wind outwards
    const P = (i: number) => [m.position[i * 3], m.position[i * 3 + 1] - 0.1, m.position[i * 3 + 2]];
    let out = 0;
    for (let t = 0; t < m.index.length; t += 3) {
      const [a, b, c] = [P(m.index[t]), P(m.index[t + 1]), P(m.index[t + 2])];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (n[0] * a[0] + n[1] * a[1] + n[2] * a[2] > 0) out++;
    }
    expect(out).toBe(m.index.length / 3);
  });

  it('melts a rod into a body with no crease where they meet', () => {
    const s: BlobSpec = { prims: [{ t: 'ell', c: [0, 0, 0], r: [0.1, 0.1, 0.1] }, { t: 'rod', a: [0.05, 0, 0], b: [0.2, 0, 0], ra: 0.03, rb: 0.02 }], k: 0.04, cell: 0.01 };
    // in the crook where the rod leaves the ball, the shape swells out to fill it
    const plain = Math.min(...s.prims.map((p) => primDist(p, 0.11, 0.035, 0)));
    expect(blobDist(s, 0.11, 0.035, 0)).toBeLessThan(plain - 0.005);
    expect(closed(blobMesh(s).index)).toBe(true);
  });

  it('paints a region, softly, and finds the front', () => {
    const s: BlobSpec = { ...sphere, paints: [{ color: '#00ff00', t: 'band', y0: -1, y1: 0.08 }] };
    const m = blobMesh(s), K = m.keys.length;
    expect(m.keys).toEqual(['', '#00ff00']);
    for (let p = 0; p < m.position.length / 3; p++) {
      const y = m.position[p * 3 + 1];
      if (y < 0.07) expect(m.weights[p * K + 1]).toBeGreaterThan(0.95);
      if (y > 0.09) expect(m.weights[p * K + 0]).toBeGreaterThan(0.95);
    }
    expect(frontZ(sphere, 0, 0.1)).toBeCloseTo(0.1, 4);
    expect(frontZ(sphere, 0.5, 0.1)).toBeUndefined();
  });
});
