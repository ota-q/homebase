import { useEffect, useState } from 'react';
import * as THREE from 'three';
import pillowUrl from '../assets/pillow.bin?url';

/**
 * A real pillow, sculpted (a modelled, cloth-simulated cushion, simplified to 9 000 triangles): plump, its corners
 * drawn in, creased where the cover gathers. Stored as [vertex count, triangle count] then int16 positions
 * (x and z −1..1 across its face, y −0.5..0.5 through it, the frame a pillow lathe uses) and uint16 triangles.
 */
let geometry: THREE.BufferGeometry | null = null;
let loading: Promise<THREE.BufferGeometry | null> | null = null;

export function parsePillow(buf: ArrayBuffer): THREE.BufferGeometry {
  const head = new Uint32Array(buf, 0, 2), nv = head[0], nt = head[1];
  const q = new Int16Array(buf, 8, nv * 3), idx = new Uint16Array(buf, 8 + nv * 6, nt * 3);
  const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  for (let i = 0; i < nv * 3; i++) pos[i] = q[i] / 32767;
  // the same face-on UVs as a pillow lathe: a picture or pattern lies flat across its face
  for (let i = 0; i < nv; i++) { uv[i * 2] = (pos[i * 3] + 1) / 2; uv[i * 2 + 1] = (1 - pos[i * 3 + 2]) / 2; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function load() {
  loading ??= fetch(pillowUrl)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((b) => (geometry = parsePillow(b)))
    .catch(() => null);
  return loading;
}

/** The sculpted pillow, once it has loaded (until then, null: pillows are drawn the simple way). */
export function usePillow(wanted: boolean): THREE.BufferGeometry | null {
  const [g, setG] = useState(geometry);
  useEffect(() => {
    if (!wanted || g) return;
    let live = true;
    void load().then((x) => { if (live && x) setG(x); });
    return () => { live = false; };
  }, [wanted, g]);
  return wanted ? g : null;
}
