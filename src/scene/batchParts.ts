import * as THREE from 'three';
import { blobMesh, type BlobMesh, type BlobSpec } from '../lib/blob';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Part } from '../lib/furniture';
import { drapeGeometry, latheGeometry, outlineGeometry, plateGeometry, torusGeometry } from './partGeometry';

/**
 * A piece's plain parts drawn together: every part that shares a look (one material, its own colour baked into
 * the mesh) becomes one mesh, so a plant with three hundred leaves is a handful of draws instead of three hundred.
 */

/** A part's shape where it sits in the piece (its own place, turn and scale applied). */
/** A part's shape, placed in the piece. A soft shape (`blob`) comes coloured point by point, its own colours and
 *  `body` (the piece's colour) where it has none, in a `blobColor` attribute. */
/**
 * How finely a rounded box's edges are rounded: a key or a knob needs far fewer steps than a cushion to look
 * smooth (each step more costs a lot of triangles: 4 steps is nearly 1,000).
 */
export const roundSteps = (s: [number, number, number]) => { const m = Math.max(...s); return m < 0.03 ? 1 : m < 0.12 ? 2 : m < 0.4 ? 3 : 4; };

/** Parts smaller than this (m) don't cast shadows: a key's or a knob's shadow can't be seen, and costs as much to draw. */
export const SHADOW_MIN = 0.03;

export function partGeometry(p: Part, pillow?: THREE.BufferGeometry | null, body?: THREE.Color): THREE.BufferGeometry {
  if (p.blob) return blobGeometry(p.blob, body ?? new THREE.Color(1, 1, 1));
  let g: THREE.BufferGeometry;
  let scale: [number, number, number] = [1, 1, 1];
  if (p.kind === 'plate') g = (p.outline ? outlineGeometry(p.outline, p.s[2], p.holes) : plateGeometry(p.s[0], p.s[1], p.s[2], p.corner ?? 0, p.hole, p.holeAt)).clone();
  else if (p.kind === 'lathe') { g = (p.model === 'pillow' && pillow ? pillow : latheGeometry(p.profile ?? [[1, 0], [1, 1]], p.sq, 48, p.plush)).clone(); scale = p.s; }
  else if (p.kind === 'torus') g = torusGeometry(p.s[0], p.s[1], p.s[2]).clone();
  else if (p.kind === 'cyl') g = new THREE.CylinderGeometry(p.s[0], p.s[0] * 0.8, p.s[1], p.s[0] < 0.015 ? 10 : p.s[0] < 0.05 ? 14 : 20);
  else if (p.kind === 'ball') { const m = Math.max(...p.s); g = m < 0.03 ? new THREE.SphereGeometry(1, 10, 7) : m < 0.08 ? new THREE.SphereGeometry(1, 14, 9) : new THREE.SphereGeometry(1, 20, 14); scale = p.s; }
  else if (p.round && (p.cloth === 'garment' || p.cloth === 'towel')) g = drapeGeometry(p.s[0], p.s[1], p.s[2], p.s[0] < p.s[2] ? 'x' : 'z', Math.round((p.c[0] * 37 + p.c[2] * 11) * 100) / 100).clone();
  else if (p.round) g = new RoundedBoxGeometry(p.s[0], p.s[1], p.s[2], roundSteps(p.s), Math.max(0.001, Math.min(p.round, Math.min(...p.s) / 2 - 1e-3)));
  else g = new THREE.BoxGeometry(p.s[0], p.s[1], p.s[2]);
  const r = p.rot ?? [p.rx ?? 0, 0, 0];
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p.c), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])), new THREE.Vector3(...scale)));
  return g;
}

/**
 * Gives a part's shape texture coordinates in metres, each face's from the plane it mostly faces (a top from
 * above, a side from the side), so a material laid over it (shiplap, plywood, wallpaper) keeps its true size on
 * every face. Positions are the piece's own, so faces that meet carry on from one another.
 */
export function metreUVs(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  if (n !== g) g.dispose();
  if (!n.attributes.normal) n.computeVertexNormals();
  const pos = n.attributes.position, nor = n.attributes.normal, uv = new Float32Array(pos.count * 2);
  // each triangle goes by its corners' average facing, so a face isn't split between two projections
  for (let t = 0; t + 2 < pos.count; t += 3) {
    let ax = 0, ay = 0, az = 0;
    for (let k = 0; k < 3; k++) { ax += Math.abs(nor.getX(t + k)); ay += Math.abs(nor.getY(t + k)); az += Math.abs(nor.getZ(t + k)); }
    for (let k = t; k < t + 3; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      const [u, v] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y];
      uv[k * 2] = u; uv[k * 2 + 1] = v;
    }
  }
  n.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return n;
}

/** Shapes of one look, each in its colour, as one mesh's geometry (position, normal, uv, colour; no index). */
export function mergeParts(list: { g: THREE.BufferGeometry; color: THREE.Color }[]): THREE.BufferGeometry {
  const ready = list.map(({ g, color }) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    const own = n.attributes.blobColor as THREE.BufferAttribute | undefined;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
    const count = n.attributes.position.count;
    if (!n.attributes.normal) n.computeVertexNormals();
    if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    const c = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = own ? own.getX(i) : 1, gg = own ? own.getY(i) : 1, b = own ? own.getZ(i) : 1;
      c[i * 3] = color.r * r; c[i * 3 + 1] = color.g * gg; c[i * 3 + 2] = color.b * b;
    }
    n.setAttribute('color', new THREE.BufferAttribute(c, 3));
    n.morphAttributes = {};
    return n;
  });
  const merged = mergeGeometries(ready, false) ?? new THREE.BufferGeometry();
  ready.forEach((g) => g.dispose());
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

const blobCache = new Map<string, BlobMesh>();
/** A soft shape's mesh (worked out once for each shape), coloured: its own colours, and `body` where it has none. */
export function blobGeometry(spec: BlobSpec, body: THREE.Color): THREE.BufferGeometry {
  const key = JSON.stringify(spec);
  let m = blobCache.get(key);
  if (!m) {
    m = blobMesh(spec);
    blobCache.set(key, m);
    if (blobCache.size > 24) blobCache.delete(blobCache.keys().next().value!);
  }
  const K = m.keys.length, count = m.position.length / 3;
  // colours in the same linear terms three keeps the piece's colour in
  const cols = m.keys.map((k) => (k ? new THREE.Color(k) : body));
  const c = new Float32Array(count * 3);
  for (let p = 0; p < count; p++) for (let k = 0; k < K; k++) {
    const w = m.weights[p * K + k], col = cols[k];
    c[p * 3] += col.r * w; c[p * 3 + 1] += col.g * w; c[p * 3 + 2] += col.b * w;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.position.slice(), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normal.slice(), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(m.uv.slice(), 2));
  g.setAttribute('blobColor', new THREE.BufferAttribute(c, 3));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  return g;
}
