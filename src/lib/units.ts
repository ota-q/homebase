/** Lengths are kept in metres; these show and read them in the units chosen in Settings. */
export type Units = 'm' | 'cm' | 'in' | 'ftin';
export const UNITS: Record<Units, string> = { m: 'Metres', cm: 'Centimetres', in: 'Inches', ftin: 'Feet and inches' };

const IN = 0.0254;

/** The step one arrow press moves a length, m (Shift for a finer one). */
export function unitStep(u: Units, fine = false): number {
  if (u === 'in' || u === 'ftin') return fine ? IN / 4 : IN;
  return fine ? 0.001 : 0.01;
}

/**
 * How far one press of an arrow key moves something: 5 mm (¼ in); with Shift ten times that, with Alt (Option)
 * the finest step, 1 mm (¹⁄₁₆ in).
 */
export function arrowStep(u: Units, keys: { shiftKey?: boolean; altKey?: boolean }): number {
  const imperial = u === 'in' || u === 'ftin';
  const one = keys.altKey ? (imperial ? IN / 16 : 0.001) : imperial ? IN / 4 : 0.005;
  return one * (keys.shiftKey ? 10 : 1);
}

/** A length for reading: "1.25 m", "125 cm", "49¼ in", "4′ 1¼″". */
export function fmtLen(m: number, u: Units): string {
  if (!Number.isFinite(m)) return '';
  if (u === 'm') return `${+m.toFixed(2)} m`;
  if (u === 'cm') return `${+(m * 100).toFixed(1)} cm`;
  const q = Math.round((m / IN) * 4) / 4, sign = q < 0 ? '−' : '', a = Math.abs(q);
  const whole = Math.floor(a), frac = ['', '¼', '½', '¾'][Math.round((a - whole) * 4)];
  if (u === 'in') return `${sign}${whole}${frac} in`;
  const ft = Math.floor(whole / 12), inch = whole % 12;
  return `${sign}${ft}′ ${inch}${frac}″`;
}

/** The number shown in a field (no unit), for typing over. */
export function toField(m: number, u: Units): string {
  if (u === 'm') return (+m.toFixed(3)).toString();
  if (u === 'cm') return (+(m * 100).toFixed(1)).toString();
  if (u === 'in') return (+(m / IN).toFixed(2)).toString();
  const a = Math.abs(m / IN), ft = Math.floor(a / 12), inch = +(a - ft * 12).toFixed(2);
  return `${m < 0 ? '-' : ''}${ft}' ${inch}"`;
}

/** Read what was typed, in the chosen units unless it says its own ("2.4m", "90 cm", "6' 2\"", "38in"). */
export function parseLen(text: string, u: Units): number | undefined {
  const t = text.trim().toLowerCase().replace(',', '.').replace(/[′’]/g, "'").replace(/[″”]/g, '"');
  if (!t) return undefined;
  const ftin = t.match(/^(-?\d+(?:\.\d+)?)\s*(?:'|ft)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in)?)?$/);
  if (ftin) return (parseFloat(ftin[1]) * 12 + (ftin[2] ? parseFloat(ftin[2]) : 0)) * IN;
  const m = t.match(/^(-?\d*\.?\d+)\s*(mm|cm|m|in|"|ft|')?$/);
  if (!m) return undefined;
  const v = parseFloat(m[1]);
  switch (m[2] ?? (u === 'ftin' ? 'in' : u)) {
    case 'mm': return v / 1000;
    case 'cm': return v / 100;
    case 'm': return v;
    case 'in': case '"': return v * IN;
    case 'ft': case "'": return v * 12 * IN;
  }
  return undefined;
}

/** The unit's short name, for beside a field. */
export const unitLabel = (u: Units) => (u === 'ftin' ? 'ft in' : u);

/** An area for reading: m² for metric units, ft² otherwise. */
export function fmtArea(m2: number, u: Units): string {
  return u === 'm' || u === 'cm' ? `${m2.toFixed(1)} m²` : `${Math.round(m2 / (0.3048 * 0.3048))} ft²`;
}
