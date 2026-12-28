import * as THREE from 'three';
import { useEffect, useMemo, useState } from 'react';

/** The display's pixels: 16 across, 16 down. */
export const PIXELS = 16;
const CELL = 32;

/** A made-up 16 × 16 picture it shows before one is picked: a potted plant on a night sky. */
const SAMPLE = [
  '................',
  '..*.........*...',
  '.......*........',
  '...........**...',
  '.....GG....**...',
  '....GGGG........',
  '...GGgGGG.......',
  '..GGgGGgGG..*...',
  '...GGgGgG.......',
  '....GGgG........',
  '......g.........',
  '....TTTTTT......',
  '....tTTTTT......',
  '.....TTTT.......',
  '.....tTTT.......',
  'wwwwwwwwwwwwwwww',
];
const SAMPLE_COLOURS: Record<string, string> = {
  '.': '#16264a', '*': '#ffe9a8', G: '#4fbf6a', g: '#2f8a4a', T: '#d0704a', t: '#a8553a', w: '#7a5a40',
};

/** The sample picture's colours, row by row from the top. */
function sample(): string[][] {
  return SAMPLE.map((row) => [...row].map((c) => SAMPLE_COLOURS[c] ?? '#000000'));
}

/** A picture brought down to 16 × 16 colours (each pixel the average of its patch), cropped square from the middle. */
export function pixelate(img: CanvasImageSource & { width: number; height: number }): string[][] {
  const side = Math.min(img.width, img.height), sx = (img.width - side) / 2, sy = (img.height - side) / 2;
  const cv = document.createElement('canvas');
  cv.width = cv.height = PIXELS;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, sx, sy, side, side, 0, 0, PIXELS, PIXELS);
  const px = g.getImageData(0, 0, PIXELS, PIXELS).data;
  return Array.from({ length: PIXELS }, (_, y) => Array.from({ length: PIXELS }, (_, x) => {
    const i = (y * PIXELS + x) * 4;
    return `rgb(${px[i]},${px[i + 1]},${px[i + 2]})`;
  }));
}

/** Draws the grid: each pixel a softly glowing square behind a diffuser, with thin dark walls between them. */
export function drawPixels(cv: HTMLCanvasElement, colours: string[][]) {
  cv.width = cv.height = PIXELS * CELL;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#050506';
  g.fillRect(0, 0, cv.width, cv.height);
  const m = CELL * 0.08;
  colours.forEach((row, y) => row.forEach((c, x) => {
    const x0 = x * CELL + m, y0 = y * CELL + m, s = CELL - 2 * m;
    g.fillStyle = c;
    g.fillRect(x0, y0, s, s);
    // brighter in the middle, as an LED behind frosted plastic
    const gr = g.createRadialGradient(x0 + s / 2, y0 + s / 2, 0, x0 + s / 2, y0 + s / 2, s * 0.7);
    gr.addColorStop(0, 'rgba(255,255,255,0.22)');
    gr.addColorStop(1, 'rgba(0,0,0,0.18)');
    g.fillStyle = gr;
    g.fillRect(x0, y0, s, s);
  }));
}

/**
 * The texture of the lit pixel display: the picture in `url` (or the sample) as 16 × 16 glowing pixels.
 * A GIF shows its first frame.
 */
export function usePixelFrame(url: string | undefined, on: boolean): THREE.Texture | null {
  const [colours, setColours] = useState<string[][] | null>(null);
  useEffect(() => {
    if (!on) return;
    if (!url) { setColours(sample()); return; }
    let live = true;
    const img = new Image();
    img.onload = () => { if (live) setColours(pixelate(img)); };
    img.onerror = () => { if (live) setColours(sample()); };
    img.src = url;
    return () => { live = false; };
  }, [url, on]);
  const tex = useMemo(() => {
    if (!on || !colours) return null;
    const cv = document.createElement('canvas');
    drawPixels(cv, colours);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [colours, on]);
  useEffect(() => () => tex?.dispose(), [tex]);
  return tex;
}

/** The sample picture as a texture (for the catalogue's picture of the display). */
export function samplePixels(): THREE.Texture {
  const cv = document.createElement('canvas');
  drawPixels(cv, sample());
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
