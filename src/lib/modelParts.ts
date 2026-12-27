import type { FabricPart } from './furniture';

/** The wooden parts of a model whose wood (or paint) can be chosen on its own. */
export type WoodPart = 'frame' | 'headboard';
export const WOODS: Record<WoodPart, string> = { frame: 'Frame', headboard: 'Headboard' };

/**
 * The parts of a 3D model that can each be given their own colour and material, by the name of the model's
 * material they're drawn in: wood (a finish, or painted any colour) and cloth (a colour, weave and pattern, like a
 * drawn bed's bedding). Each says how it looks as the model comes, for the card to start from.
 */
export interface ModelParts {
  wood: Partial<Record<WoodPart, { material: string; color: string }>>;
  /** in the order the card lists them, each with the name it goes by on this model */
  fabric: { part: FabricPart; label: string; materials: string[]; color: string }[];
}

export const MODEL_PARTS: Record<string, ModelParts> = {
  'own:queen-bed': {
    wood: { frame: { material: 'Acacia Wood', color: '#6a3613' }, headboard: { material: 'Headboard Wood', color: '#6a3613' } },
    fabric: [
      { part: 'headboard', label: 'Upholstery', materials: ['Oatmeal Linen'], color: '#ccc4b4' },
      { part: 'sheet', label: 'Fitted sheet', materials: ['Sheet Fabric'], color: '#c5c2cb' },
      { part: 'pillows', label: 'Pillows', materials: ['Pillowcase Fabric'], color: '#d5d3d8' },
      { part: 'duvet', label: 'Duvet', materials: ['Duvet Fabric'], color: '#f1f0ee' },
    ],
  },
};

export const modelParts = (ikea: string | undefined): ModelParts | undefined => (ikea ? MODEL_PARTS[ikea] : undefined);

/** Which wood or cloth part of a model a material of it is, if it's one that can be changed. */
export function partOf(parts: ModelParts, material: string): { wood: WoodPart } | { fabric: FabricPart } | undefined {
  for (const [k, w] of Object.entries(parts.wood)) if (w.material === material) return { wood: k as WoodPart };
  const f = parts.fabric.find((x) => x.materials.includes(material));
  return f ? { fabric: f.part } : undefined;
}
