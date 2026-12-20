import type { HomeStyle } from './floorplan';

/** Paint colours to start from: whites, neutrals, then colour. */
export const PAINTS: [string, string][] = [
  ['Chalk white', '#f4f2ec'], ['Warm white', '#efe8da'], ['Greige', '#d9d2c5'], ['Mushroom', '#b9ad9b'],
  ['Pale grey', '#d7d9db'], ['Slate', '#7b838b'], ['Charcoal', '#3b3e43'], ['Ink', '#1f2329'],
  ['Sage', '#a9b59c'], ['Olive', '#727a52'], ['Mist blue', '#b7c7d1'], ['Navy', '#2f3e57'],
  ['Terracotta', '#c0785a'], ['Clay pink', '#d8b2a4'], ['Ochre', '#c89b45'], ['Oak', '#b48a5c'],
];

/** The home's paintable parts, with the colour each has until painted. */
export const PARTS: [Exclude<keyof HomeStyle, 'ceilingLook'>, string, string][] = [
  ['wall', 'Walls', '#e9e9ea'], ['ceiling', 'Ceilings', '#f3f3f4'], ['trim', 'Trim & skirting', '#f4f4f2'],
  ['frame', 'Window & door frames', '#d6d8dc'], ['door', 'Doors', '#b9b3aa'], ['rail', 'Railings & handrails', '#2c2f34'],
];
