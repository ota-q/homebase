import { create } from 'zustand';

/** The tag menu opened by a tap with the Label tool: where on screen, and what was tapped. */
export interface LabelTarget { x: number; y: number; point: [number, number, number] }

export const useLabel = create<{ target?: LabelTarget; open: (t: LabelTarget) => void; close: () => void }>((set) => ({
  open: (target) => set({ target }),
  close: () => set({ target: undefined }),
}));
