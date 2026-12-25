import * as THREE from 'three';
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';

/** The sign's grid of lights: 96 across, 16 down. */
export const LED_COLS = 96, LED_ROWS = 16;
const CELL = 8;

/** Which of the 16 rows a line of text lights, column by column (true: lit), and each column's letter index. */
export function ledColumns(text: string): { on: boolean[][]; letter: number[] } {
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  const font = `bold ${LED_ROWS - 2}px Arial, Helvetica, sans-serif`;
  ctx.font = font;
  const chars = [...(text || ' ')];
  const widths = chars.map((c) => Math.ceil(ctx.measureText(c).width) + 1);
  const W = Math.max(1, widths.reduce((a, b) => a + b, 0));
  cv.width = W; cv.height = LED_ROWS;
  ctx.font = font; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  const letter: number[] = [];
  let x = 0;
  chars.forEach((c, i) => { ctx.fillText(c, x, LED_ROWS / 2 + 1); for (let k = 0; k < widths[i]; k++) letter.push(i); x += widths[i]; });
  const px = ctx.getImageData(0, 0, W, LED_ROWS).data;
  const on = Array.from({ length: W }, (_, cx) => Array.from({ length: LED_ROWS }, (_, cy) => px[(cy * W + cx) * 4 + 3] > 110));
  return { on, letter };
}

/** A letter's colour: rainbow letters go round the colour wheel; otherwise the one colour. */
export function ledColor(color: string | undefined, i: number): string {
  if (color && color !== 'rainbow') return color;
  return `hsl(${(i * 47 + 8) % 360}, 100%, 58%)`;
}

/** Draws the sign's lights, `shift` columns into the text, onto `cv`. */
export function drawLeds(cv: HTMLCanvasElement, cols: boolean[][], letter: number[], color: string | undefined, shift: number) {
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#050506';
  ctx.fillRect(0, 0, cv.width, cv.height);
  for (let x = 0; x < LED_COLS; x++) {
    const k = x + shift, col = cols[k];
    for (let y = 0; y < LED_ROWS; y++) {
      const lit = !!col?.[y];
      ctx.fillStyle = lit ? ledColor(color, letter[k]) : '#1c1c21';
      ctx.beginPath();
      ctx.arc(x * CELL + CELL / 2, y * CELL + CELL / 2, CELL * (lit ? 0.38 : 0.3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Columns a second, scrolling. */
const SPEED = 22;

/**
 * The texture of a lit LED matrix sign showing `text`: round dots on black, the lit ones in colour, the rest faintly
 * there. Scrolling text moves a dot at a time, right to left; still text sits in the middle. Each text gets a new
 * texture, drawn before it's first shown (so it's never put up blank).
 */
export function useLedSign(text: string | undefined, color: string | undefined, scroll: boolean, on: boolean): THREE.Texture | null {
  const sign = useMemo(() => {
    if (!on) return null;
    const { on: cols, letter } = ledColumns(text ?? '');
    const moving = scroll || cols.length > LED_COLS;
    const cv = document.createElement('canvas');
    cv.width = LED_COLS * CELL; cv.height = LED_ROWS * CELL;
    const start = moving ? -LED_COLS : -Math.floor((LED_COLS - cols.length) / 2);
    drawLeds(cv, cols, letter, color, start);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { tex, cv, cols, letter, moving, start, shown: start, t0: performance.now() };
  }, [text, color, scroll, on]);
  useFrame(() => {
    if (!sign?.moving) return;
    const span = sign.cols.length + LED_COLS;
    const shift = -LED_COLS + (Math.floor(((performance.now() - sign.t0) / 1000) * SPEED) % span);
    if (shift === sign.shown) return;
    sign.shown = shift;
    drawLeds(sign.cv, sign.cols, sign.letter, color, shift);
    sign.tex.needsUpdate = true;
  });
  useEffect(() => () => sign?.tex.dispose(), [sign]);
  return sign?.tex ?? null;
}
