import { describe, expect, it } from 'vitest';
import { checkProduct, guessShape, nameFromUrl, parseDimensions } from '../src/lib/productImport';

const close = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 2));

describe('parseDimensions', () => {
  it('reads inches with letters', () => {
    close(parseDimensions('Overall: 84" W x 38" D x 33" H')!.size, [2.13, 0.84, 0.97]);
  });
  it('reads labelled centimetres', () => {
    close(parseDimensions('Width: 213 cm\nDepth: 95 cm\nHeight: 85 cm')!.size, [2.13, 0.85, 0.95]);
  });
  it('reads a bare triple as W x D x H', () => {
    close(parseDimensions('Size 200 x 90 x 75 cm')!.size, [2, 0.75, 0.9]);
  });
  it('reads the unicode times sign and fractions', () => {
    close(parseDimensions('31 1/2 × 15 × 79 1/2 in')!.size, [0.8, 2.02, 0.38]);
  });
  it('gives up on text without dimensions', () => {
    expect(parseDimensions('A lovely chair in oak')).toBeUndefined();
  });
});

describe('checkProduct', () => {
  it('fixes centimetres given as metres and bad colours', () => {
    const p = checkProduct({ found: true, name: 'Sofa', shape: 'sofa', width_m: 213, height_m: 85, depth_m: 95, color_hex: 'grey', image_url: 'javascript:x' });
    close(p.size, [2.13, 0.85, 0.95]);
    expect(p.color).toMatch(/^#[0-9a-f]{6}$/);
    expect(p.image).toBeUndefined();
  });
  it('falls back to a box for an unknown shape', () => {
    expect(checkProduct({ shape: 'spaceship', width_m: 1, height_m: 1, depth_m: 1 }).shape).toBe('box');
  });
});

describe('guessing', () => {
  it('guesses shapes from names', () => {
    expect(guessShape('Harmony 3-piece sectional sofa')).toBe('sectional');
    expect(guessShape('Oak nightstand')).toBe('cabinet');
    expect(guessShape('Arc floor lamp')).toBe('lamp');
  });
  it('names from URLs', () => {
    expect(nameFromUrl('https://shop.example.com/products/harmony-velvet-sofa-12345678')).toBe('Harmony velvet sofa');
  });
});
