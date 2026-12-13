/**
 * Colour temperature to sRGB (0..1), Tanner Helland approximation.
 * Valid for about 1000 to 40000 K; the app uses 2200 to 6500 K.
 */
export function kelvinToRGB(k: number): [number, number, number] {
  const t = k / 100;
  const c = (v: number) => Math.min(255, Math.max(0, v)) / 255;
  const r = t <= 66 ? 1 : c(329.698727446 * Math.pow(t - 60, -0.1332047592));
  const g = t <= 66 ? c(99.4708025861 * Math.log(t) - 161.1195681661) : c(288.1221695283 * Math.pow(t - 60, -0.0755148492));
  const b = t >= 66 ? 1 : t <= 19 ? 0 : c(138.5177312231 * Math.log(t - 10) - 305.0447927307);
  return [r, g, b];
}
