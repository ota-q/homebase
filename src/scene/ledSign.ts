import * as THREE from 'three';
import { useEffect, useMemo, useState } from 'react';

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

/**
 * The texture of a lit LED matrix sign showing `text`: round dots on black, the lit ones in colour, the rest faintly
 * there. Scrolling text moves a dot at a time, right to left; still text sits in the middle.
 */
export function useLedSign(text: string | undefined, color: string | undefined, scroll: boolean, on: boolean): THREE.Texture | null {
  const { cv, tex } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = LED_COLS * CELL; c.height = LED_ROWS * CELL;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { cv: c, tex: t };
  }, []);
  const [, bump] = useState(0);
  useEffect(() => {
    if (!on) return;
    const { on: cols, letter } = ledColumns(text ?? '');
    const ctx = cv.getContext('2d')!;
    const moving = scroll || cols.length > LED_COLS;
    let shift = moving ? -LED_COLS : -Math.floor((LED_COLS - cols.length) / 2);
    const draw = () => {
      ctx.fillStyle = '#050506';
      ctx.fillRect(0, 0, cv.width, cv.height);
      for (let x = 0; x < LED_COLS; x++) {
        const k = x + shift, col = cols[k];
        for (let y = 0; y < LED_ROWS; y++) {
          const lit = !!col?.[y];
          ctx.fillStyle = lit ? ledColor(color, letter[k]) : '#16161a';
          ctx.beginPath();
          ctx.arc(x * CELL + CELL / 2, y * CELL + CELL / 2, CELL * (lit ? 0.36 : 0.3), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      tex.needsUpdate = true;
    };
    draw();
    bump((n) => n + 1);
    if (!moving) return;
    const timer = setInterval(() => { shift = shift + 1 >= cols.length ? -LED_COLS : shift + 1; draw(); }, 45);
    return () => clearInterval(timer);
  }, [text, color, scroll, on, cv, tex]);
  useEffect(() => () => tex.dispose(), [tex]);
  return on ? tex : null;
}
