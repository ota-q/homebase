import type { WallLook } from '../lib/floorplan';
import { keep } from '../lib/keepStorage';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_FLOOR, type FloorFinish } from '../lib/floors';
import type { WallItemKind } from '../lib/openings';

/**
 * The tab picked on the rail. In View, dragging turns the 3D view; with the others, one finger (or the
 * left button) does the tab's job and two fingers (or the right button and wheel) still pan and zoom.
 */
export type Tool = 'view' | 'walls' | 'floors' | 'furniture' | 'projects' | 'settings';
export const TOOLS: Tool[] = ['view', 'walls', 'floors', 'furniture', 'projects', 'settings'];

/** A wall picked in the Walls tab: one room's wall (edge of its outline, or of a hole), and where on it. */
export interface WallSel { level: number; room: number; loop: number; edge: number; d: number }

/** Tabs whose tap does a job (place, lay a floor, light); a drag still moves the view. */
export const ACTION_TOOLS: Tool[] = ['furniture', 'floors'];

interface ToolState {
  tool: Tool;
  /** Is the tool's card open beside the rail? */
  panel: boolean;
  /** Furniture: the catalogue entry waiting to be placed with the next tap. */
  armed?: string;
  /** Furniture: the piece selected in the scene. */
  selected?: string;
  /** Stairs selected in the scene (they're moved and turned like furniture). */
  stair?: { level: number; id: string };
  /** Stairs being dragged: where they are now, before letting go. */
  stairDraft?: { level: number; id: string; at: [number, number] };
  /** Walls tab: the wall picked in the scene. */
  wall?: WallSel;
  /** Walls tab: a door, window… waiting to go in the next wall tapped in the 3D view. */
  wallKind?: WallItemKind;
  /** A door, window, opening, mirror or railing picked in the scene (any tab that picks). */
  item?: { level: number; id: string };
  /** Furniture: the next tap on a surface puts the selected lamp there (after + Add lamp, or Move on its card). */
  lampPlacing?: boolean;
  /** Floors: the finish a tap puts down. */
  floor: FloorFinish;
  /** Walls tab: the paint a tap puts on. */
  paint: string;
  /** Walls tab: what a tap puts on a wall: paint (the paint above), or concrete, tile, wallpaper or wood. */
  surface?: WallLook;
  /** Walls tab: taps in 3D paint (instead of picking walls, doors and windows). */
  painting?: boolean;
  /** Walls tab: a tap on a wall paints just that wall, or all the room's walls. */
  paintScope: 'wall' | 'room';
  pick: (t: Tool) => void;
  set: (patch: Partial<Pick<ToolState, 'armed' | 'selected' | 'stair' | 'stairDraft' | 'panel' | 'floor' | 'paint' | 'paintScope' | 'wall' | 'item' | 'lampPlacing' | 'wallKind' | 'painting' | 'surface'>>) => void;
}

export const useTool = create<ToolState>()(
  persist(
    (set, get) => ({
      tool: 'view',
      panel: true,
      floor: DEFAULT_FLOOR,
      paint: '#d9d2c5',
      paintScope: 'wall',
      pick: (t) => set(get().tool === t ? { panel: !get().panel } : { tool: t, panel: true, armed: undefined, wallKind: undefined }),
      // one thing is picked at a time: a piece, some stairs, or a door or window
      set: (patch) => set(
        patch.selected || patch.stair ? { item: undefined, ...patch }
          : patch.item ? { selected: undefined, stair: undefined, ...patch }
            : patch),
    }),
    {
      name: 'rp-tool', version: 4, ...keep(),
      partialize: (s) => ({ tool: s.tool, panel: s.panel, floor: s.floor, paint: s.paint, paintScope: s.paintScope }),
      // tabs from before (Move, Label, Paint, Plan, Presets, and Upload, now in View) open View; Lighting is part of Furniture now
      migrate: (old) => {
        const o = (old ?? {}) as Partial<ToolState>;
        const tool = (o.tool as string) === 'lighting' ? 'furniture' : TOOLS.includes(o.tool as Tool) ? o.tool : 'view';
        return { ...o, tool } as ToolState;
      },
    },
  ),
);
