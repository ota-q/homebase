import type { HousePreset } from '../db/schema';
import { DEV_REPO } from './devNotes';
import { sharedModelPath } from './ownModels';

/**
 * One house anyone can look at: published as a file with the site (`house.json` beside the app), and opened
 * read-only with `?house` at the end of the address. Nothing a visitor does is saved, in their browser or here.
 */
export const SHARE_PATH = 'public/house.json';
export const SHARE_FORMAT = 'room-planner-house';

/** Opened with `?house`: show the published house, change nothing that's kept. */
export const VIEW_ONLY = typeof location !== 'undefined' && new URLSearchParams(location.search).has('house');

/** The address to send people: this app, with `?house`. */
export const shareLink = (href = typeof location === 'undefined' ? '' : location.href) => {
  const u = new URL(href);
  return `${u.origin}${u.pathname}?house`;
};

export type SharedHouse = Omit<HousePreset, 'id' | 'createdAt'>;

/** Bytes as base64, in pieces so a big file doesn't overflow. */
export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * Put uploaded 3D models beside the published house (public/models/<id>.glb), so its page can show them.
 * A model already there is left as it is (a model's file never changes). Gives back how many were sent.
 */
export async function publishModels(models: { id: string; data: ArrayBuffer }[], token: string, fetcher: typeof fetch = fetch): Promise<number> {
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' };
  let sent = 0;
  for (const m of models) {
    const url = `https://api.github.com/repos/${DEV_REPO}/contents/public/${sharedModelPath(m.id)}`;
    const old = await fetcher(`${url}?ref=main`, { method: 'HEAD', headers });
    if (old.ok) continue;
    const res = await fetcher(url, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Publish a 3D model for the shared house', content: bytesToBase64(new Uint8Array(m.data)), branch: 'main' }),
    });
    if (!res.ok) throw new Error(res.status === 401 || res.status === 403 || res.status === 404 ? 'GitHub turned the token down: it needs Contents: Read and write on this repository.' : res.status === 413 || res.status === 422 ? 'A 3D model is too big for GitHub to take (over 100 MB).' : `GitHub said ${res.status}.`);
    sent++;
  }
  return sent;
}

/** Text as base64, UTF-8 and all (names with accents, emoji), in pieces so a big house doesn't overflow. */
export function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * The house without the wishlist: which pieces, lights and doors aren't bought yet stays in the owner's browser,
 * so in the shared house they're just there, like everything else.
 */
export function withoutWishes(house: SharedHouse): SharedHouse {
  const plan = house.plan as SharedHouse['plan'] & { furniture?: { wish?: boolean }[] };
  const drop = <T extends { wish?: boolean }>(x: T): T => { if (!x.wish) return x; const { wish: _w, ...rest } = x; return rest as T; };
  return {
    ...house,
    plan: {
      ...plan,
      levels: plan.levels.map((l) => ({ ...l, rooms: l.rooms.map((r) => (r.items ? { ...r, items: r.items.map(drop) } : r)) })),
      ...(plan.furniture ? { furniture: plan.furniture.map(drop) } : {}),
    },
    ...(house.lamps ? { lamps: house.lamps.map(drop) } : {}),
  };
}

/** What goes in the file: the house, with where it is on the map only if asked (and never the wishlist). */
export function sharedFile(house: SharedHouse, withSite: boolean): string {
  const { site, ...rest } = withoutWishes(house);
  return JSON.stringify({ format: SHARE_FORMAT, version: 1, preset: withSite && site ? { ...rest, site } : rest });
}

/**
 * Put the house in the repository with the owner's token (Contents: read and write), replacing the one there.
 * The site is built again from it, so the link shows it a minute or two later. Gives back the commit's address.
 */
export async function publishHouse(file: string, token: string, fetcher: typeof fetch = fetch): Promise<string> {
  const url = `https://api.github.com/repos/${DEV_REPO}/contents/${SHARE_PATH}`;
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' };
  // the file there now, if any: replacing it needs its id
  const old = await fetcher(`${url}?ref=main`, { headers });
  if (!old.ok && old.status !== 404) throw new Error(old.status === 401 || old.status === 403 ? 'GitHub turned the token down: it needs Contents: Read and write on this repository.' : `GitHub said ${old.status}.`);
  const sha = old.ok ? ((await old.json()) as { sha?: string }).sha : undefined;
  const res = await fetcher(url, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Publish the shared house', content: toBase64(file), branch: 'main', ...(sha ? { sha } : {}) }),
  });
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 || res.status === 404 ? 'GitHub turned the token down: it needs Contents: Read and write on this repository.' : `GitHub said ${res.status}.`);
  const out = (await res.json()) as { commit?: { html_url?: string } };
  return out.commit?.html_url ?? '';
}

/** The published house, fetched fresh (not from any cache), or undefined if none is published. */
export async function loadShared(fetcher: typeof fetch = fetch): Promise<SharedHouse | undefined> {
  const res = await fetcher(`./house.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return undefined;
  const data = (await res.json()) as { format?: string; preset?: SharedHouse };
  // (a file published before the wishlist was left out still has it: dropped here too)
  return data.format === SHARE_FORMAT && data.preset?.plan?.levels ? withoutWishes(data.preset) : undefined;
}
