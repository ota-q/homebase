import { rot } from './floorplan';
import type { SunState } from './sun';

/** Where the home is, so the sun comes from the right side at the right height. */
export interface Site {
  lat: number;
  lon: number;
  /** IANA time zone, for clock time (e.g. "America/Toronto"); the device's own when unset. */
  tz?: string;
  name?: string;
  /** Compass bearing of the top of the plan (as the plan editor shows it), degrees clockwise from north. */
  north: number;
}

const rad = Math.PI / 180;

/** Sun direction for a moment (UTC) and place: azimuth clockwise from north and elevation above the horizon, degrees. */
export function solarPosition(t: Date, lat: number, lon: number): { azimuth: number; elevation: number } {
  const n = t.getTime() / 86400000 + 2440587.5 - 2451545.0;
  const L = (((280.46 + 0.9856474 * n) % 360) + 360) % 360;
  const g = (357.528 + 0.9856003 * n) * rad;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const eps = (23.439 - 0.0000004 * n) * rad;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst = (((18.697374558 + 24.06570982441908 * n) % 24) + 24) % 24;
  const H = (gmst * 15 + lon) * rad - ra;
  const phi = lat * rad;
  const elevation = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const azimuth = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
  return { azimuth: ((azimuth / rad) % 360 + 360) % 360, elevation: elevation / rad };
}

/** Minutes a time zone is ahead of UTC at a moment. */
export function zoneOffset(tz: string, at: Date): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
      .formatToParts(at).map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute);
  return Math.round((asUtc - Math.floor(at.getTime() / 60000) * 60000) / 60000);
}

/** The UTC moment of a clock time (hours, 0–24) on a date ("YYYY-MM-DD") at the site. */
export function siteMoment(site: Pick<Site, 'tz' | 'lon'>, date: string, hour: number): Date {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, (m || 1) - 1, d || 1, 0, Math.round(hour * 60));
  let tz = site.tz;
  if (!tz) try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { tz = undefined; }
  let off: number;
  try {
    off = tz ? zoneOffset(tz, new Date(guess)) : Math.round(site.lon / 15) * 60;
    if (tz) off = zoneOffset(tz, new Date(guess - off * 60000)); // settle across a clock change
  } catch {
    off = Math.round(site.lon / 15) * 60;
  }
  return new Date(guess - off * 60000);
}

/** The world direction (x, z) of a compass bearing, given the site's north and the plan's turn. */
export function bearingToWorld(site: Pick<Site, 'north'>, bearing: number, planAngle: number): [number, number] {
  // in the plan's turned frame (as the editor draws it) the top is −z and faces bearing `north`,
  // so bearing b lies (b − north)° clockwise of the top
  const t = (bearing - site.north) * rad;
  return rot(Math.sin(t), -Math.cos(t), planAngle);
}

/** The sun at the site for a date and clock time, in the form the 3D lights use. */
export function sunAt(site: Site, date: string, hour: number, planAngle: number): SunState & { azimuth: number; altitude: number } {
  const { azimuth, elevation } = solarPosition(siteMoment(site, date, hour), site.lat, site.lon);
  const [hx, hz] = bearingToWorld(site, azimuth, planAngle);
  const e = elevation * rad, D = 12, up = Math.max(0, Math.sin(e));
  // a low sun is weak and warm; below the horizon only the sky glows for a little while
  const strength = Math.min(1, up * 1.6);
  const twilight = Math.max(0, Math.min(1, (elevation + 6) / 6));
  return {
    elevation: Math.max(strength, twilight * 0.15),
    offset: [hx * Math.cos(e) * D, Math.max(0.5, Math.sin(e) * D), hz * Math.cos(e) * D],
    intensity: 2.5 * strength,
    kelvin: 2400 + 3600 * Math.min(1, up * 2),
    azimuth,
    altitude: elevation,
  };
}

export const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const compassName = (b: number) => COMPASS[Math.round((((b % 360) + 360) % 360) / 45) % 8];

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
