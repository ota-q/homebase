import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { ikeaUrl, modelPath } from '../lib/ikea';
import { loader } from './loadGlb';
import { blobOf, isOwn, sharedModelPath } from '../lib/ownModels';
import { VIEW_ONLY } from '../lib/shareHouse';
import { db } from '../db/db';

const CACHE = 'rp-ikea';

/**
 * Fetches a file from the IKEA dataset, keeping it in the browser's cache: after the first time it comes from
 * there, so placed pieces and an opened catalogue still work offline.
 */
export async function fetchIkea(path: string): Promise<Response> {
  const url = ikeaUrl(path);
  const cache = typeof caches !== 'undefined' ? await caches.open(CACHE).catch(() => undefined) : undefined;
  const kept = await cache?.match(url);
  if (kept) return kept;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`IKEA dataset: ${res.status} for ${path}`);
  if (cache) await cache.put(url, res.clone()).catch(() => undefined);
  return res;
}

/** An uploaded model's file: from this browser, or (on a shared house's page) from beside the site. */
async function ownModelBytes(blobId: string): Promise<ArrayBuffer> {
  if (!VIEW_ONLY) {
    const kept = await db.blobs.get(blobId);
    if (kept) return kept.data;
  }
  const res = await fetch('./' + sharedModelPath(blobId));
  if (!res.ok) throw new Error(`No model ${blobId}`);
  return res.arrayBuffer();
}

export interface IkeaModel {
  /** The model with its floor at y = 0, centred on x and z, front towards +z. */
  root: THREE.Group;
  /** Its own size, metres: width (x), height, depth (z). */
  size: [number, number, number];
}

const models = new Map<string, Promise<IkeaModel>>();

/** An IKEA product's model (loaded once, then shared). */
export function loadIkeaModel(id: string): Promise<IkeaModel> {
  let p = models.get(id);
  if (!p) {
    p = (async () => {
      const buf = isOwn(id) ? await ownModelBytes(blobOf(id)) : await (await fetchIkea(modelPath(id))).arrayBuffer();
      const gltf = await loader.parseAsync(buf, '');
      const inner = gltf.scene;
      inner.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.castShadow = o.receiveShadow = true;
        const mats = (Array.isArray(o.material) ? o.material : [o.material]) as THREE.MeshStandardMaterial[];
        for (const m of mats) if (m.map) m.map.anisotropy = 4;
      });
      inner.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(inner), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
      inner.position.set(-c.x, -box.min.y, -c.z);
      const root = new THREE.Group();
      root.add(inner);
      return { root, size: [s.x, s.y, s.z] as [number, number, number] };
    })();
    // a failed load can be tried again later
    p.catch(() => models.delete(id));
    models.set(id, p);
  }
  return p;
}

/** The model, once it has loaded (undefined until then; null if it couldn't be loaded). */
export function useIkeaModel(id: string | undefined): IkeaModel | null | undefined {
  const [m, setM] = useState<IkeaModel | null | undefined>(undefined);
  useEffect(() => {
    if (!id) return setM(undefined);
    let live = true;
    setM(undefined);
    loadIkeaModel(id).then((x) => live && setM(x), () => live && setM(null));
    return () => { live = false; };
  }, [id]);
  return m;
}
