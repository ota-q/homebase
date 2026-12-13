import { create } from 'zustand';
import type { Pose } from '../lib/align';
import type { StitchResult } from '../lib/stitch';
import { refineInWorker, stitchInWorker } from '../scene/geometryClient';
import { sampleScan } from '../scene/scanSampling';
import { useScans } from './useScans';

interface StitchState {
  busy: boolean;
  progress?: string;
  error?: string;
  results: StitchResult[];
  /** Poses before the last stitch, for Undo. */
  before?: Record<string, Pose>;
  stitchAll: (anchorId: string) => Promise<void>;
  refine: (id: string) => Promise<void>;
  undo: () => void;
  dismiss: () => void;
}

const inputs = (ids: string[]) => {
  const { scans } = useScans.getState();
  return ids.map((id) => {
    const s = scans.find((x) => x.id === id)!;
    return { id, samples: sampleScan(id, s.tilt), pose: s.align };
  });
};

const snapshot = () => Object.fromEntries(useScans.getState().scans.map((s) => [s.id, s.align]));

/** Let the browser paint the "working" message before the main-thread sampling starts. */
const frame = () => new Promise((r) => setTimeout(r, 30));

export const useStitch = create<StitchState>((set, get) => ({
  busy: false,
  results: [],
  async stitchAll(anchorId) {
    const ids = useScans.getState().scans.filter((s) => s.visible).map((s) => s.id);
    if (ids.length < 2) return;
    set({ busy: true, error: undefined, results: [], progress: 'Reading the scans…' });
    try {
      await frame();
      const scans = inputs(ids);
      set({ progress: `Matching ${ids.length - 1} scan${ids.length > 2 ? 's' : ''}…` });
      const before = snapshot();
      const results = await stitchInWorker(scans, anchorId, (d, t) => set({ progress: `Placed ${d} of ${t}…` }));
      useScans.getState().setPoses(results.filter((r) => r.quality !== 'anchor' && r.quality !== 'failed').map((r) => ({ id: r.id, align: r.pose, fitErrorCm: r.errorCm })));
      set({ results, before, busy: false, progress: undefined });
    } catch (e) {
      set({ busy: false, progress: undefined, error: e instanceof Error ? e.message : String(e) });
    }
  },
  async refine(id) {
    const ids = useScans.getState().scans.filter((s) => s.visible && s.id !== id).map((s) => s.id);
    if (!ids.length) return;
    set({ busy: true, error: undefined, progress: 'Snapping into place…' });
    try {
      await frame();
      const before = snapshot();
      const [target] = inputs([id]);
      const r = await refineInWorker(target, inputs(ids));
      if (r.quality !== 'failed') useScans.getState().setPoses([{ id, align: r.pose, fitErrorCm: r.errorCm }]);
      set({ results: [r], before, busy: false, progress: undefined });
    } catch (e) {
      set({ busy: false, progress: undefined, error: e instanceof Error ? e.message : String(e) });
    }
  },
  undo() {
    const { before } = get();
    if (!before) return;
    const { scans, setPoses } = useScans.getState();
    setPoses(scans.filter((s) => before[s.id]).map((s) => ({ id: s.id, align: before[s.id] })));
    set({ before: undefined, results: [] });
  },
  dismiss: () => set({ results: [], before: undefined, error: undefined }),
}));
