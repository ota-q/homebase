import { useTool } from './useTool';
import { loadShared, VIEW_ONLY } from '../lib/shareHouse';
import { create } from 'zustand';
import { db } from '../db/db';
import { newId, type Lamp, type Plan } from '../db/schema';
import type { Floorplan, PlanRoom } from '../lib/floorplan';
import { followHosts, type Furniture } from '../lib/furniture';
import { floorplanInWorker } from '../scene/geometryClient';
import { sampleScan } from '../scene/scanSampling';
import { useScans } from './useScans';
import { lampSink, useView } from './useView';

/** Undo remembers this many steps. */
export const HISTORY = 30;

/** The plan plus what's placed in it. */
export type House = Floorplan & { furniture?: Furniture[]; lamps?: Lamp[] };

interface PlanState {
  plan?: Plan;
  /** The saved plan has been looked for (found or not), so the house can be drawn. */
  ready: boolean;
  /** Level shown in the panel and the editor. */
  level: number;
  busy: boolean;
  error?: string;
  /** Looking at the published house (`?house`): its name. */
  shared?: string;
  editing: boolean;
  /** Earlier and undone versions while editing. */
  past: Plan[];
  future: Plan[];
  load: () => Promise<void>;
  make: () => Promise<void>;
  clear: () => Promise<void>;
  setLevel: (level: number) => void;
  setEditing: (editing: boolean) => void;
  /** Replace the plan with an edited version (undoable, saved). */
  change: (next: House) => void;
  /** Change the plan as part of the last undo step (a slider sweep, a drag), saved. */
  amend: (next: House) => void;
  /** Start over from a saved house (a preset), or from nothing. */
  adopt: (house: House) => Promise<void>;
  startBlank: () => Promise<void>;
  undo: () => void;
  redo: () => void;
}

/** Plans saved before levels existed had one flat list of rooms with one height. */
type OldPlan = Omit<Plan, 'levels' | 'angle'> & { rooms?: (Omit<PlanRoom, 'heights' | 'holeHeights'> & Partial<PlanRoom>)[]; floorY?: number; height?: number; angle?: number; levels?: Plan['levels'] };

export function upgradePlan(p: OldPlan): Plan {
  if (p.levels) return p as Plan;
  const h = p.height ?? 2.5;
  const rooms = (p.rooms ?? []).map((r) => ({ ...r, heights: r.heights ?? r.outline.map(() => h), holeHeights: r.holeHeights ?? r.holes.map((x) => x.map(() => h)) }));
  const { rooms: _r, floorY, height: _h, ...rest } = p;
  return { ...rest, angle: p.angle ?? 0, levels: [{ y: floorY ?? 0, height: h, rooms }] };
}

/** Cutaway just under the top level's ceiling, so you look into every floor. */
function lookInside(plan: Floorplan) {
  const top = plan.levels[plan.levels.length - 1];
  if (!top) return;
  const view = useView.getState();
  view.set({ cutaway: Math.min(8, +(top.y + top.height - 0.15).toFixed(2)), display: view.display === 'scans' ? 'both' : view.display });
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
const saveSoon = (plan: Plan) => {
  // the shared house is looked at, not kept: nothing a visitor does is saved
  if (VIEW_ONLY) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void db.plans.put(plan), 400);
};

export const usePlan = create<PlanState>((set, get) => ({
  ready: false,
  level: 0,
  busy: false,
  editing: false,
  past: [],
  future: [],
  async load() {
    if (VIEW_ONLY) {
      try {
        const h = await loadShared();
        if (!h) return set({ error: 'No house has been published yet.' });
        const plan: Plan = { ...structuredClone(h.plan), lamps: structuredClone(h.lamps), id: 'shared', createdAt: 0, scanIds: [] };
        set({ plan, level: 0, past: [], future: [], shared: h.name });
        useView.setState({ looks: h.looks ?? [], selectedLamp: undefined, timeOfDay: h.timeOfDay, sunAzimuth: h.sunAzimuth, site: h.site, display: 'plan' });
        lookInside(plan);
      } finally {
        set({ ready: true });
      }
      return;
    }
    try {
      const old = (await db.plans.orderBy('createdAt').last()) as OldPlan | undefined;
      if (!old) return;
      const plan = upgradePlan(old);
      if (plan !== (old as unknown)) await db.plans.put(plan);
      set({ plan, level: 0 });
    } finally {
      set({ ready: true });
    }
  },
  async make() {
    const scans = useScans.getState().scans.filter((s) => s.visible);
    if (!scans.length) return;
    set({ busy: true, error: undefined });
    try {
      await new Promise((r) => setTimeout(r, 30));
      const inputs = scans.map((s) => ({ id: s.id, samples: sampleScan(s.id, s.tilt), pose: s.align }));
      const home = useView.getState().home;
      const fp = await floorplanInWorker(inputs, { home: home.type, outside: home.outside });
      if (!fp.levels.length) throw new Error('No floor found. Check the scans are upright.');
      const old = get().plan;
      // furniture stays where it was
      const plan: Plan = { ...fp, id: newId(), createdAt: Date.now(), scanIds: scans.map((s) => s.id), furniture: old?.furniture, lamps: old?.lamps };
      await db.transaction('rw', db.plans, async () => {
        if (old) await db.plans.delete(old.id);
        await db.plans.put(plan);
      });
      set({ plan, busy: false, level: 0, past: [], future: [] });
      lookInside(plan);
    } catch (e) {
      set({ busy: false, error: e instanceof Error ? e.message : String(e) });
    }
  },
  async clear() {
    const old = get().plan;
    if (old) await db.plans.delete(old.id);
    set({ plan: undefined, past: [], future: [], level: 0 });
    get().setEditing(false);
    useView.getState().set({ display: 'scans' });
  },
  async adopt(house) {
    const old = get().plan;
    const plan: Plan = { ...house, id: newId(), createdAt: Date.now(), scanIds: [], editedAt: Date.now() };
    await db.transaction('rw', db.plans, async () => {
      if (old) await db.plans.delete(old.id);
      await db.plans.put(plan);
    });
    set({ plan, level: 0, past: [], future: [], error: undefined });
    lookInside(plan);
    useView.getState().set({ display: 'plan' });
  },
  async startBlank() {
    await get().adopt({ angle: 0, levels: [{ y: 0, height: 2.6, rooms: [] }], furniture: [] });
    get().setEditing(true);
  },
  setLevel: (level) => set({ level }),
  // the plan editor is the View tab's Plan mode
  setEditing: (editing) => {
    set({ editing });
    const v = useView.getState();
    if (editing && v.mode !== 'plan') v.set({ mode: 'plan' });
    if (!editing && v.mode === 'plan') v.set({ mode: '3d' });
  },
  change(next) {
    // the shared house is only to look at: nothing in it changes
    if (VIEW_ONLY) return;
    const cur = get().plan;
    if (!cur || next === cur) return;
    // a throw blanket stays on the piece it lies on, wherever that goes
    const plan: Plan = followHosts({ ...cur, ...next, editedAt: Date.now() });
    set({ plan, past: [...get().past, cur].slice(-HISTORY), future: [], level: Math.min(get().level, Math.max(0, plan.levels.length - 1)) });
    saveSoon(plan);
  },
  amend(next) {
    if (VIEW_ONLY) return;
    const cur = get().plan;
    if (!cur || next === cur) return;
    // a throw blanket stays on the piece it lies on, wherever that goes
    const plan: Plan = followHosts({ ...cur, ...next, editedAt: Date.now() });
    set({ plan });
    saveSoon(plan);
  },
  undo() {
    if (VIEW_ONLY) return;
    const { past, plan, future } = get();
    if (!past.length || !plan) return;
    const prev = past[past.length - 1];
    set({ plan: prev, past: past.slice(0, -1), future: [plan, ...future], level: Math.min(get().level, Math.max(0, prev.levels.length - 1)) });
    saveSoon(prev);
  },
  redo() {
    if (VIEW_ONLY) return;
    const { past, plan, future } = get();
    if (!future.length || !plan) return;
    const next = future[0];
    set({ plan: next, past: [...past, plan], future: future.slice(1), level: Math.min(get().level, Math.max(0, next.levels.length - 1)) });
    saveSoon(next);
  },
}));

// The lamps live in the plan, so they're saved with the house and undone along with the furniture. The Lighting
// store keeps a copy to draw from: lamp changes made there are written into the plan, and the plan's lamps
// (after an undo, or another house) are copied back.
lampSink.write = (lamps, merge) => {
  const s = usePlan.getState(), p = s.plan;
  if (!p) return false;
  if (merge) s.amend({ ...p, lamps }); else s.change({ ...p, lamps });
  return true;
};
usePlan.subscribe((s, prev) => {
  const p = s.plan;
  if (!p || p === prev.plan) return;
  // a plan from before lamps were kept in it takes the lamps there were
  if (!p.lamps) { queueMicrotask(() => { const now = usePlan.getState().plan; if (now && !now.lamps) usePlan.getState().amend({ ...now, lamps: useView.getState().lamps }); }); return; }
  if (p.lamps !== useView.getState().lamps) {
    const lamps: Lamp[] = p.lamps, sel = useView.getState().selectedLamp;
    useView.setState({ lamps, selectedLamp: sel && lamps.some((l) => l.id === sel) ? sel : undefined });
  }
});

// one thing is picked at a time: picking a piece or stairs (or arming a new one) lets go of the light
useTool.subscribe((s, p) => {
  if ((s.selected && s.selected !== p.selected) || (s.stair && s.stair !== p.stair) || (s.armed && s.armed !== p.armed)) {
    if (useView.getState().selectedLamp) useView.setState({ selectedLamp: undefined });
    if (s.lampPlacing) useTool.setState({ lampPlacing: false });
  }
});
