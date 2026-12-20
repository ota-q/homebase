import { rugOutline } from './rugMask';

/**
 * A die-cut sticker from a picture: the shape in it (where the picture isn't see-through, or isn't its plain
 * background), with a white edge `margin` pixels wide all round, as cut by a sticker printer. `px` is the
 * picture's RGBA, already padded by at least `margin` on every side. Returns the sticker's RGBA (see-through
 * outside its edge) cropped to it, and its size.
 */
export function stickerCut(px: Uint8ClampedArray, w: number, h: number, margin: number): { px: Uint8ClampedArray<ArrayBuffer>; w: number; h: number } {
  const { mask } = rugOutline(px, w, h);
  // how far each pixel is from the shape (a two-pass chamfer distance, 3 across and 4 diagonally)
  const BIG = 1e9, dist = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) dist[i] = mask[i] ? 0 : BIG;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    let v = dist[i];
    if (x > 0) v = Math.min(v, dist[i - 1] + 3);
    if (y > 0) {
      v = Math.min(v, dist[i - w] + 3);
      if (x > 0) v = Math.min(v, dist[i - w - 1] + 4);
      if (x < w - 1) v = Math.min(v, dist[i - w + 1] + 4);
    }
    dist[i] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x;
    let v = dist[i];
    if (x < w - 1) v = Math.min(v, dist[i + 1] + 3);
    if (y < h - 1) {
      v = Math.min(v, dist[i + w] + 3);
      if (x < w - 1) v = Math.min(v, dist[i + w + 1] + 4);
      if (x > 0) v = Math.min(v, dist[i + w - 1] + 4);
    }
    dist[i] = v;
  }
  const edge = margin * 3;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (dist[y * w + x] <= edge) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
  if (x1 <= x0) { x0 = 0; y0 = 0; x1 = w; y1 = h; }
  const cw = x1 - x0, ch = y1 - y0, out = new Uint8ClampedArray(cw * ch * 4);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = (y + y0) * w + x + x0, o = (y * cw + x) * 4;
    if (dist[i] > edge) continue; // left see-through
    if (mask[i]) {
      // the picture, laid on white where it's partly see-through
      const a = px[i * 4 + 3] / 255;
      for (let c = 0; c < 3; c++) out[o + c] = Math.round(px[i * 4 + c] * a + 255 * (1 - a));
    } else out[o] = out[o + 1] = out[o + 2] = 255;
    out[o + 3] = 255;
  }
  return { px: out, w: cw, h: ch };
}
