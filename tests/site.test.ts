import { describe, expect, it } from 'vitest';
import { bearingToWorld, siteMoment, solarPosition, sunAt } from '../src/lib/site';

describe('sun by location', () => {
  it('matches known sun positions', () => {
    // Toronto, summer solstice, solar noon is about 13:22 EDT (17:22 UTC): sun due south, ~69.8° up
    const p = solarPosition(new Date(Date.UTC(2026, 5, 21, 17, 22)), 43.65, -79.38);
    expect(p.elevation).toBeGreaterThan(69.3); // 90 − (43.65 − 23.44)
    expect(p.elevation).toBeLessThan(70.3);
    expect(Math.abs(p.azimuth - 180)).toBeLessThan(3);
    // Sydney, winter solstice noon: sun to the north, about 33° up
    const s = solarPosition(new Date(Date.UTC(2026, 5, 21, 1, 57)), -33.87, 151.21);
    expect(s.elevation).toBeGreaterThan(31.5);
    expect(s.elevation).toBeLessThan(34);
    expect(Math.min(s.azimuth, 360 - s.azimuth)).toBeLessThan(4);
    // morning sun is in the east
    expect(solarPosition(new Date(Date.UTC(2026, 2, 20, 12, 0)), 43.65, -79.38).azimuth).toBeLessThan(140);
  });

  it('reads clock time in the site time zone', () => {
    const t = siteMoment({ tz: 'America/Toronto', lon: -79.38 }, '2026-06-21', 13.5);
    expect(t.toISOString()).toBe('2026-06-21T17:30:00.000Z');
    const w = siteMoment({ tz: 'America/Toronto', lon: -79.38 }, '2026-01-10', 9);
    expect(w.toISOString()).toBe('2026-01-10T14:00:00.000Z');
  });

  it('turns compass bearings into plan directions', () => {
    // top of the plan faces north, plan not turned: north is −z, east is +x
    const [nx, nz] = bearingToWorld({ north: 0 }, 0, 0);
    expect(nx).toBeCloseTo(0, 6); expect(nz).toBeCloseTo(-1, 6);
    const [ex, ez] = bearingToWorld({ north: 0 }, 90, 0);
    expect(ex).toBeCloseTo(1, 6); expect(ez).toBeCloseTo(0, 6);
    // top of the plan faces east: north is to the left (−x)
    const [mx] = bearingToWorld({ north: 90 }, 0, 0);
    expect(mx).toBeCloseTo(-1, 6);
  });

  it('gives no sun at night and a strong one at noon', () => {
    const site = { lat: 43.65, lon: -79.38, tz: 'America/Toronto', north: 0 };
    expect(sunAt(site, '2026-06-21', 1, 0).intensity).toBe(0);
    const noon = sunAt(site, '2026-06-21', 13.3, 0);
    expect(noon.intensity).toBeGreaterThan(2);
    expect(noon.offset[2]).toBeGreaterThan(0); // from the south (+z when the top faces north)
  });
});
