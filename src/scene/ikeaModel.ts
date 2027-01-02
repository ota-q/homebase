import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { ikeaUrl, modelPath } from '../lib/ikea';
import { loader } from './loadGlb';
import { blobOf, isOwn, sharedModelPath } from '../lib/ownModels';
import { canUseLibrary, downloadModel } from '../lib/modelLibrary';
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

/**
 * Uploaded models are read and unpacked a few at a time: a shared house can have dozens, each with big pictures,
 * and all at once is more than a phone's memory (or the site's host) takes, and they'd fail to boxes.
 */
const OWN_AT_ONCE = 3;
let ownBusy = 0;
const ownWaiting: (() => void)[] = [];
async function oneAtATime<T>(job: () => Promise<T>): Promise<T> {
  if (ownBusy >= OWN_AT_ONCE) await new Promise<void>((go) => ownWaiting.push(go));
  ownBusy++;
  try {
    return await job();
  } finally {
    ownBusy--;
    ownWaiting.shift()?.();
  }
}

/** An uploaded model's file: from this browser, or (on a shared house's page) from beside the site. */
async function ownModelBytes(blobId: string): Promise<ArrayBuffer> {
  if (!VIEW_ONLY) {
    const kept = await db.blobs.get(blobId);
    if (kept) return kept.data;
    // one of your models from your private library, not in this browser yet: fetched once, then kept here
    if (canUseLibrary()) {
      try {
        const data = await downloadModel(blobId);
        await db.blobs.put({ id: blobId, data });
        return data;
      } catch { /* not in the library: try the published copy */ }
    }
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

/** The largest side a model's picture keeps, px: a piece of furniture never fills enough of the screen to need more. */
export const MAX_TEXTURE = 1024;
const TEXTURE_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap'] as const;
const shrunk = new WeakSet<THREE.Texture>();

/**
 * A model's picture drawn down to at most MAX_TEXTURE a side. Models from scanning apps and model sites often come
 * with 4096 px pictures: 64 MB each on the graphics card, and a long stall as each one is sent to it.
 */
function shrink(t: THREE.Texture | null | undefined) {
  const img = t?.image as (CanvasImageSource & { width: number; height: number; close?: () => void }) | undefined;
  if (!t || !img || shrunk.has(t) || !(img.width > MAX_TEXTURE || img.height > MAX_TEXTURE) || typeof document === 'undefined') return;
  const k = MAX_TEXTURE / Math.max(img.width, img.height), cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
  cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
  img.close?.();
  t.image = cv;
  t.needsUpdate = true;
  shrunk.add(t);
}

/** An IKEA product's model (loaded once, then shared). */
export function loadIkeaModel(id: string): Promise<IkeaModel> {
  let p = models.get(id);
  if (!p) {
    const parse = async () => {
      const buf = isOwn(id) ? await ownModelBytes(blobOf(id)) : await (await fetchIkea(modelPath(id))).arrayBuffer();
      return loader.parseAsync(buf, '');
    };
    p = (async () => {
      const gltf = isOwn(id) ? await oneAtATime(parse) : await parse();
      const inner = gltf.scene;
      inner.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.castShadow = o.receiveShadow = true;
        const mats = (Array.isArray(o.material) ? o.material : [o.material]) as THREE.MeshStandardMaterial[];
        for (const m of mats) {
          if (m.map) m.map.anisotropy = 4;
          for (const k of TEXTURE_SLOTS) shrink(m[k] as THREE.Texture | null | undefined);
        }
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
    let live = true, timer: ReturnType<typeof setTimeout> | undefined;
    setM(undefined);
    // a load that fails (the site busy, the network dropping, memory short) is tried twice more before it shows as a box
    const tryLoad = (left: number) => loadIkeaModel(id).then((x) => live && setM(x), () => {
      if (!live) return;
      if (left > 0) timer = setTimeout(() => tryLoad(left - 1), (3 - left) * 3000 + 2000);
      else setM(null);
    });
    tryLoad(2);
    return () => { live = false; clearTimeout(timer); };
  }, [id]);
  return m;
}
