/**
 * Furniture from a 3D model you upload (a .glb file): kept in this browser, and drawn like an IKEA piece, its
 * model filling the piece's size. A piece points at its model as `own:<id>` (in the `ikea` field IKEA's models use).
 */
export const OWN = 'own:';
export const isOwn = (id: string | undefined): id is string => !!id && id.startsWith(OWN);
export const ownId = (blobId: string) => OWN + blobId;
export const blobOf = (id: string) => id.slice(OWN.length);
/** Where a published house keeps an uploaded model, beside the site (and in the repository, under public/). */
export const sharedModelPath = (blobId: string) => `models/${blobId}.glb`;

/**
 * A model's size in metres. Files are meant to be in metres, but plenty are made in centimetres or millimetres:
 * anything bigger than a house is taken to be in those.
 */
export function metres(size: [number, number, number]): [number, number, number] {
  const big = Math.max(...size);
  const k = big > 300 ? 0.001 : big > 30 ? 0.01 : 1;
  return size.map((v) => Math.round(v * k * 1000) / 1000) as [number, number, number];
}

/** A name from the file's: no extension, words instead of dashes and underscores. */
export function nameFromFile(file: string): string {
  const n = file.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return n ? n[0].toUpperCase() + n.slice(1) : 'My model';
}

/** True if the bytes are a binary glTF (a .glb): it starts "glTF". */
export const isGlb = (buf: ArrayBuffer) => buf.byteLength > 12 && new TextDecoder().decode(new Uint8Array(buf, 0, 4)) === 'glTF';
