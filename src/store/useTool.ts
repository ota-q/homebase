import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * The tool in hand, picked on the rail. Move is the only one where dragging turns the view;
 * with the others, one finger (or the left button) does the tool's job and two fingers (or the
 * right button and wheel) still pan and zoom.
 */
export type Tool = 'move' | 'label' | 'upload' | 'furniture' | 'lighting' | 'plan' | 'presets';

/** Tools whose drag is theirs, not the camera's. */
export const ACTION_TOOLS: Tool[] = ['label', 'furniture', 'lighting'];

interface ToolState {
  tool: Tool;
  /** Is the tool's card open beside the rail? */
  panel: boolean;
  /** Furniture: the catalogue entry waiting to be placed with the next tap. */
  armed?: string;
  /** Furniture: the piece selected in the scene. */
  selected?: string;
  pick: (t: Tool) => void;
  set: (patch: Partial<Pick<ToolState, 'armed' | 'selected' | 'panel'>>) => void;
}

export const useTool = create<ToolState>()(
  persist(
    (set, get) => ({
      tool: 'move',
      panel: true,
      pick: (t) => set(get().tool === t ? { panel: !get().panel } : { tool: t, panel: true, armed: undefined }),
      set: (patch) => set(patch),
    }),
    { name: 'rp-tool', partialize: (s) => ({ tool: s.tool, panel: s.panel }) },
  ),
);
