import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_FLOOR, type FloorFinish } from '../lib/floors';

/**
 * The tab picked on the rail. In View, dragging turns the 3D view; with the others, one finger (or the
 * left button) does the tab's job and two fingers (or the right button and wheel) still pan and zoom.
 */
export type Tool = 'upload' | 'view' | 'floors' | 'furniture' | 'lighting' | 'settings';
export const TOOLS: Tool[] = ['upload', 'view', 'floors', 'furniture', 'lighting', 'settings'];

/** Tabs whose drag is theirs, not the camera's. */
export const ACTION_TOOLS: Tool[] = ['furniture', 'floors', 'lighting'];

interface ToolState {
  tool: Tool;
  /** Is the tool's card open beside the rail? */
  panel: boolean;
  /** Furniture: the catalogue entry waiting to be placed with the next tap. */
  armed?: string;
  /** Furniture: the piece selected in the scene. */
  selected?: string;
  /** Floors: the finish a tap puts down. */
  floor: FloorFinish;
  /** Floors tab: the paint a tap on a wall puts on. */
  paint: string;
  pick: (t: Tool) => void;
  set: (patch: Partial<Pick<ToolState, 'armed' | 'selected' | 'panel' | 'floor' | 'paint'>>) => void;
}

export const useTool = create<ToolState>()(
  persist(
    (set, get) => ({
      tool: 'view',
      panel: true,
      floor: DEFAULT_FLOOR,
      paint: '#d9d2c5',
      pick: (t) => set(get().tool === t ? { panel: !get().panel } : { tool: t, panel: true, armed: undefined }),
      set: (patch) => set(patch),
    }),
    {
      name: 'rp-tool', version: 2,
      partialize: (s) => ({ tool: s.tool, panel: s.panel, floor: s.floor, paint: s.paint }),
      // tabs from before (Move, Label, Paint, Plan, Presets) open View
      migrate: (old) => {
        const o = (old ?? {}) as Partial<ToolState>;
        return { ...o, tool: TOOLS.includes(o.tool as Tool) ? o.tool : 'view' } as ToolState;
      },
    },
  ),
);
