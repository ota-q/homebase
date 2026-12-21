import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Part } from '../lib/furniture';
import { drapeGeometry, latheGeometry, outlineGeometry, plateGeometry, torusGeometry } from './partGeometry';

/**
 * A piece's plain parts drawn together: every part that shares a look (one material, its own colour baked into
 * the mesh) becomes one mesh, so a plant with three hundred leaves is a handful of draws instead of three hundred.
 */

/** A part's shape where it sits in the piece (its own place, turn and scale applied). */
export function partGeometry(p: Part, pillow?: THREE.BufferGeometry | null): THREE.BufferGeometry {
  let g: THREE.BufferGeometry;
  let scale: [number, number, number] = [1, 1, 1];
  if (p.kind === 'plate') g = (p.outline ? outlineGeometry(p.outline, p.s[2], p.holes) : plateGeometry(p.s[0], p.s[1], p.s[2], p.corner ?? 0, p.hole, p.holeAt)).clone();
  else if (p.kind === 'lathe') { g = (p.model === 'pillow' && pillow ? pillow : latheGeometry(p.profile ?? [[1, 0], [1, 1]], p.sq, 48, p.plush)).clone(); scale = p.s; }
  else if (p.kind === 'torus') g = torusGeometry(p.s[0], p.s[1], p.s[2]).clone();
  else if (p.kind === 'cyl') g = new THREE.CylinderGeometry(p.s[0], p.s[0] * 0.8, p.s[1], 20);
  else if (p.kind === 'ball') { g = new THREE.SphereGeometry(1, 20, 14); scale = p.s; }
  else if (p.round && (p.cloth === 'garment' || p.cloth === 'towel')) g = drapeGeometry(p.s[0], p.s[1], p.s[2], p.s[0] < p.s[2] ? 'x' : 'z', Math.round((p.c[0] * 37 + p.c[2] * 11) * 100) / 100).clone();
  else if (p.round) g = new RoundedBoxGeometry(p.s[0], p.s[1], p.s[2], 4, Math.max(0.001, Math.min(p.round, Math.min(...p.s) / 2 - 1e-3)));
  else g = new THREE.BoxGeometry(p.s[0], p.s[1], p.s[2]);
  const r = p.rot ?? [p.rx ?? 0, 0, 0];
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p.c), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])), new THREE.Vector3(...scale)));
  return g;
}

/** Shapes of one look, each in its colour, as one mesh's geometry (position, normal, uv, colour; no index). */
export function mergeParts(list: { g: THREE.BufferGeometry; color: THREE.Color }[]): THREE.BufferGeometry {
  const ready = list.map(({ g, color }) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
    const count = n.attributes.position.count;
    if (!n.attributes.normal) n.computeVertexNormals();
    if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    const c = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { c[i * 3] = color.r; c[i * 3 + 1] = color.g; c[i * 3 + 2] = color.b; }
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
