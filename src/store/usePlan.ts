import { create } from 'zustand';
import { db } from '../db/db';
import { newId, type Plan } from '../db/schema';
import { floorplanInWorker } from '../scene/geometryClient';
import { sampleScan } from '../scene/scanSampling';
import { useScans } from './useScans';
import { useView } from './useView';

interface PlanState {
  plan?: Plan;
  busy: boolean;
  error?: string;
  load: () => Promise<void>;
  make: () => Promise<void>;
  clear: () => Promise<void>;
}

export const usePlan = create<PlanState>((set, get) => ({
  busy: false,
  async load() {
    const plan = await db.plans.orderBy('createdAt').last();
    set({ plan });
  },
  async make() {
    const scans = useScans.getState().scans.filter((s) => s.visible);
    if (!scans.length) return;
    set({ busy: true, error: undefined });
    try {
      await new Promise((r) => setTimeout(r, 30));
      const inputs = scans.map((s) => ({ id: s.id, samples: sampleScan(s.id, s.tilt), pose: s.align }));
      const fp = await floorplanInWorker(inputs);
      if (!fp.rooms.length) throw new Error('No floor found. Check the scans are upright.');
      const plan: Plan = { ...fp, id: newId(), createdAt: Date.now(), scanIds: scans.map((s) => s.id) };
      const old = get().plan;
      await db.transaction('rw', db.plans, async () => {
        if (old) await db.plans.delete(old.id);
        await db.plans.put(plan);
      });
      set({ plan, busy: false });
      // look into the rooms: hide the scanned ceiling just below its measured height
      const view = useView.getState();
      view.set({ cutaway: Math.min(4, +(plan.floorY + plan.height - 0.15).toFixed(2)), display: view.display === 'scans' ? 'both' : view.display });
    } catch (e) {
      set({ busy: false, error: e instanceof Error ? e.message : String(e) });
    }
  },
  async clear() {
    const old = get().plan;
    if (old) await db.plans.delete(old.id);
    set({ plan: undefined });
    useView.getState().set({ display: 'scans' });
  },
}));
