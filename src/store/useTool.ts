import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_FLOOR, type FloorFinish } from '../lib/floors';

/**
 * The tool in hand, picked on the rail. Move is the only one where dragging turns the view;
 * with the others, one finger (or the left button) does the tool's job and two fingers (or the
 * right button and wheel) still pan and zoom.
 */
export type Tool = 'move' | 'label' | 'upload' | 'furniture' | 'floors' | 'lighting' | 'plan' | 'presets';

/** Tools whose drag is theirs, not the camera's. */
export const ACTION_TOOLS: Tool[] = ['label', 'furniture', 'floors', 'lighting'];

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
  pick: (t: Tool) => void;
  set: (patch: Partial<Pick<ToolState, 'armed' | 'selected' | 'panel' | 'floor'>>) => void;
}

export const useTool = create<ToolState>()(
  persist(
    (set, get) => ({
      tool: 'move',
      panel: true,
      floor: DEFAULT_FLOOR,
      pick: (t) => set(get().tool === t ? { panel: !get().panel } : { tool: t, panel: true, armed: undefined }),
      set: (patch) => set(patch),
    }),
    { name: 'rp-tool', partialize: (s) => ({ tool: s.tool, panel: s.panel, floor: s.floor }) },
  ),
);
