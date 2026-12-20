/**
 * The outline of a rug in a picture: where the picture is see-through, or else everything that isn't the
 * plain background round its edges (a product photo on white, say). Returns 1 where the rug is, 0 elsewhere,
 * and the box round it [x0, y0, x1, y1) (the whole picture when no shape stands out).
 */
export function rugOutline(px: Uint8ClampedArray, w: number, h: number, tol = 42): { mask: Uint8Array; box: [number, number, number, number] } {
  const n = w * h, mask = new Uint8Array(n);
  let clear = 0;
  for (let i = 0; i < n; i++) if (px[i * 4 + 3] < 128) clear++;
  if (clear > n * 0.02) {
    for (let i = 0; i < n; i++) mask[i] = px[i * 4 + 3] >= 128 ? 1 : 0;
  } else {
    // the background: the usual colour along the picture's edges
    const edge: number[] = [];
    for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
    const ch = (k: number) => edge.map((i) => px[i * 4 + k]).sort((a, b) => a - b)[edge.length >> 1];
    const ref = [ch(0), ch(1), ch(2)];
    const bg = (i: number) => Math.hypot(px[i * 4] - ref[0], px[i * 4 + 1] - ref[1], px[i * 4 + 2] - ref[2]) < tol;
    // flood in from the edges through background-coloured pixels; whatever it can't reach is the rug
    const seen = new Uint8Array(n), stack: number[] = [];
    for (const i of edge) if (!seen[i] && bg(i)) { seen[i] = 1; stack.push(i); }
    while (stack.length) {
      const i = stack.pop()!, x = i % w, y = (i / w) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
        if (j >= 0 && !seen[j] && bg(j)) { seen[j] = 1; stack.push(j); }
      }
    }
    for (let i = 0; i < n; i++) mask[i] = seen[i] ? 0 : 1;
  }
  let x0 = w, y0 = h, x1 = 0, y1 = 0, on = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) { on++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
  if (on < n * 0.03) { mask.fill(1); return { mask, box: [0, 0, w, h] }; }
  return { mask, box: [x0, y0, x1, y1] };
}
