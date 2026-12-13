import { describe, expect, it } from 'vitest';
import { kelvinToRGB } from '../src/lib/kelvin';
import { fitsPrinter, missingTools } from '../src/lib/printerFit';
import { alignLevel, fitQuality, rotateY } from '../src/lib/align';
import { sunFor, formatHour } from '../src/lib/sun';
import type { Vec3 } from '../src/lib/types';

describe('kelvinToRGB', () => {
  it('is warm at 2700 K and neutral around 6500 K', () => {
    const [r, g, b] = kelvinToRGB(2700);
    expect(r).toBe(1);
    expect(g).toBeLessThan(0.75);
    expect(b).toBeLessThan(0.5);
    const d = kelvinToRGB(6500);
    d.forEach((c) => expect(c).toBeGreaterThan(0.9));
  });
  it('stays in range', () => {
    for (let k = 1000; k <= 40000; k += 500) 
      kelvinToRGB(k).forEach((c) => {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(1);
      });
  });
});

describe('fitsPrinter', () => {
  const bed = { w: 25, d: 21, h: 21 };
  it('allows a 90° turn on the bed', () => expect(fitsPrinter({ w: 20, d: 24, h: 10 }, bed)).toBe(true));
  it('rejects parts too tall', () => expect(fitsPrinter({ w: 5, d: 5, h: 22 }, bed)).toBe(false));
  it('rejects parts too wide either way', () => expect(fitsPrinter({ w: 22, d: 22, h: 5 }, bed)).toBe(false));
});

describe('missingTools', () => {
  it('ignores case and spaces', () => expect(missingTools(['Drill', 'jigsaw '], ['drill'])).toEqual(['jigsaw ']));
});

describe('alignLevel', () => {
  const turn = (35 * Math.PI) / 180;
  const shift = { x: 1.2, y: 0.05, z: -0.7 };
  // reference points, and the same spots seen on a scan that was turned and moved
  const b: Vec3[] = [{ x: 0, y: 0, z: 0 }, { x: 2, y: 1, z: 0.3 }, { x: 0.5, y: 2, z: 1.8 }];
  const a = b.map((p) => { const r = rotateY(p, -turn); return { x: r.x + shift.x, y: r.y + shift.y, z: r.z + shift.z }; });

  it('recovers a yaw + offset exactly', () => {
    const res = alignLevel(a, b, { x: shift.x, y: shift.y, z: shift.z, yaw: -turn });
    expect(res.turn).toBeCloseTo(turn, 6);
    expect(res.errorCm).toBeLessThan(1e-6);
    expect(res.pose.yaw).toBeCloseTo(0, 6);
    expect(res.pose.x).toBeCloseTo(0, 6);
    expect(res.pose.z).toBeCloseTo(0, 6);
  });

  it('reports error for sloppy taps', () => {
    const noisy = a.map((p, i) => ({ ...p, x: p.x + (i === 1 ? 0.2 : 0) }));
    const res = alignLevel(noisy, b, { x: 0, y: 0, z: 0, yaw: 0 });
    expect(res.errorCm).toBeGreaterThan(1);
    expect(fitQuality(res.errorCm)).not.toBe('tight');
  });
});

describe('sun', () => {
  it('is down at night and highest at noon', () => {
    expect(sunFor(2, 0).intensity).toBe(0);
    expect(sunFor(12, 0).elevation).toBeCloseTo(1);
  });
  it('formats time', () => expect(formatHour(15.25)).toBe('15:15'));
});
