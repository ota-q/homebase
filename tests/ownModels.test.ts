import { describe, expect, it } from 'vitest';
import { blobOf, isGlb, isOwn, metres, nameFromFile, ownId } from '../src/lib/ownModels';

describe('your own 3D models', () => {
  it('reads a model in metres, centimetres or millimetres as metres', () => {
    expect(metres([0.8, 0.9, 0.8])).toEqual([0.8, 0.9, 0.8]);
    expect(metres([80, 90, 80])).toEqual([0.8, 0.9, 0.8]);
    expect(metres([800, 900, 800])).toEqual([0.8, 0.9, 0.8]);
    expect(metres([2.4, 0.7, 1])).toEqual([2.4, 0.7, 1]);
  });
  it('names it from the file', () => {
    expect(nameFromFile('blue_armchair.glb')).toBe('Blue armchair');
    expect(nameFromFile('.glb')).toBe('My model');
  });
  it('tells its models from IKEA articles', () => {
    expect(isOwn(ownId('abc'))).toBe(true);
    expect(isOwn('40275883')).toBe(false);
    expect(blobOf(ownId('abc'))).toBe('abc');
  });
  it('takes only binary glTF', () => {
    const glb = new Uint8Array(20); glb.set([0x67, 0x6c, 0x54, 0x46]);
    expect(isGlb(glb.buffer)).toBe(true);
    expect(isGlb(new TextEncoder().encode('{"asset":{}} not a glb').buffer)).toBe(false);
  });
});
