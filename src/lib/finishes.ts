/** What a piece's hard parts (frames, legs, tops, doors) are made of. Upholstery keeps the piece's colour. */
export type Finish = 'ebony' | 'walnut' | 'acacia' | 'teak' | 'oak' | 'maple' | 'birch' | 'glass' | 'marble' | 'granite' | 'quartz' | 'concrete' | 'metal' | 'brushed' | 'brass';

export interface FinishLook {
  label: string;
  kind: 'wood' | 'glass' | 'stone' | 'metal';
  /** main colour, and the colour of its grain or veins */
  base: string;
  grain?: string;
  /** stone: speckled all over (granite, quartz) rather than veined */
  fleck?: boolean;
}

export const FINISHES: Record<Finish, FinishLook> = {
  ebony: { label: 'Ebony', kind: 'wood', base: '#2e2420', grain: '#140f0c' },
  walnut: { label: 'Walnut', kind: 'wood', base: '#6a4a36', grain: '#3f2a1f' },
  acacia: { label: 'Acacia', kind: 'wood', base: '#7b4a2d', grain: '#4b2a17' },
  teak: { label: 'Teak', kind: 'wood', base: '#a8733c', grain: '#6e4520' },
  oak: { label: 'Oak', kind: 'wood', base: '#b98e5e', grain: '#8e6640' },
  maple: { label: 'Maple', kind: 'wood', base: '#dcbf93', grain: '#c39f70' },
  birch: { label: 'Birch', kind: 'wood', base: '#eadbbd', grain: '#d2bb94' },
  glass: { label: 'Glass', kind: 'glass', base: '#dbe8ec' },
  marble: { label: 'Marble', kind: 'stone', base: '#efefec', grain: '#9b9b98' },
  /** speckled stones, flecked rather than veined */
  granite: { label: 'Granite', kind: 'stone', base: '#4a4846', grain: '#d8d4cc', fleck: true },
  quartz: { label: 'Quartz', kind: 'stone', base: '#f2f0eb', grain: '#b9b4aa', fleck: true },
  concrete: { label: 'Concrete', kind: 'stone', base: '#a9a7a2', grain: '#8a8883', fleck: true },
  metal: { label: 'Steel', kind: 'metal', base: '#a3a8ad' },
  /** stainless steel with a fine satin grain running one way, as on appliances, sinks and steel furniture */
  brushed: { label: 'Brushed steel', kind: 'metal', base: '#b3b7bb', grain: '#8d9196' },
  brass: { label: 'Brass', kind: 'metal', base: '#c2a160' },
};

/** Pot colours for plants. */
export const POTS: [string, string][] = [
  ['Terracotta', '#b8664a'], ['White', '#efede8'], ['Charcoal', '#34363a'], ['Stone', '#b9b3a7'], ['Sage', '#9aa98d'], ['Blush', '#d9a79a'], ['Navy', '#2f3d57'], ['Woven', '#b69a6c'],
];
