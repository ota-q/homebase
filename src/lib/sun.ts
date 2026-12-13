export interface SunState {
  /** 0 at night, 1 at noon. */
  elevation: number;
  /** Offset from the look-at target, metres. */
  offset: [number, number, number];
  intensity: number;
  /** Warmer near sunrise and sunset. */
  kelvin: number;
}

/** Simple sun from time of day (0..24 h) and compass direction (degrees). For mood, not physics. */
export function sunFor(hour: number, azimuthDeg: number): SunState {
  const elevation = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
  const az = (azimuthDeg * Math.PI) / 180;
  return {
    elevation,
    offset: [Math.cos(az) * 8, 1 + elevation * 9, Math.sin(az) * 8],
    intensity: elevation * 2.5,
    kelvin: 2500 + elevation * 3500,
  };
}

export const formatHour = (t: number) => `${Math.floor(t) % 24}:${String(Math.round((t % 1) * 60)).padStart(2, '0')}`;
