import { create } from 'zustand';
import { db } from '../db/db';
import { newId, type CatalogEntry, type HousePreset } from '../db/schema';
import { CATALOG, type FurnitureType } from '../lib/furniture';
import { usePlan } from './usePlan';
import { useView } from './useView';

interface PresetState {
  presets: HousePreset[];
  catalog: FurnitureType[];
  load: () => Promise<void>;
  /** Save the current house (plan, furniture, lighting) under a name. */
  save: (name: string) => Promise<void>;
  /** Overwrite a saved preset with the current house. */
  overwrite: (id: string) => Promise<void>;
  apply: (id: string) => Promise<void>;
  rename: (id: string, name: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  exportFile: (id: string) => void;
  importFile: (file: File) => Promise<string>;
  /** Adds a piece and gives back its id. */
  addToCatalog: (t: Omit<FurnitureType, 'id' | 'builtIn'>) => Promise<string>;
  removeFromCatalog: (id: string) => Promise<void>;
}

/** The current house as a preset (without id, name and date). */
export function snapshot(): Omit<HousePreset, 'id' | 'name' | 'createdAt'> | undefined {
  const plan = usePlan.getState().plan;
  if (!plan) return undefined;
  const { levels, angle, furniture } = plan;
  // the "what the scans saw" pictures are for editing against the scans only: leave them out
  const clean = { angle, furniture: furniture ?? [], levels: levels.map(({ evidence: _e, ...l }) => l) };
  const v = useView.getState();
  return { plan: structuredClone(clean), lamps: v.lamps, looks: v.looks, timeOfDay: v.timeOfDay, sunAzimuth: v.sunAzimuth, site: v.site };
}

const FORMAT = 'room-planner-house';

export const usePresets = create<PresetState>((set, get) => ({
  presets: [],
  catalog: CATALOG,
  async load() {
    const [presets, custom] = await Promise.all([db.presets.orderBy('createdAt').reverse().toArray(), db.catalog.toArray()]);
    set({ presets, catalog: [...CATALOG, ...custom] });
  },
  async save(name) {
    const snap = snapshot();
    if (!snap) throw new Error('Make or draw a floor plan first.');
    await db.presets.put({ ...snap, id: newId(), name: name.trim() || 'My house', createdAt: Date.now() });
    await get().load();
  },
  async overwrite(id) {
    const old = get().presets.find((p) => p.id === id), snap = snapshot();
    if (!old || !snap) return;
    await db.presets.put({ ...old, ...snap, createdAt: Date.now() });
    await get().load();
  },
  async apply(id) {
    const p = get().presets.find((x) => x.id === id);
    if (!p) return;
    await usePlan.getState().adopt({ ...structuredClone(p.plan), lamps: structuredClone(p.lamps) });
    useView.getState().set({ timeOfDay: p.timeOfDay, sunAzimuth: p.sunAzimuth, ...(p.site ? { site: p.site } : {}) });
    useView.setState({ looks: p.looks, selectedLamp: undefined });
  },
  async rename(id, name) {
    await db.presets.update(id, { name });
    await get().load();
  },
  async remove(id) {
    await db.presets.delete(id);
    await get().load();
  },
  exportFile(id) {
    const p = get().presets.find((x) => x.id === id);
    if (!p) return;
    const blob = new Blob([JSON.stringify({ format: FORMAT, version: 1, preset: p })], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `${p.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'house'}.house.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  async importFile(file) {
    const data = JSON.parse(await file.text());
    const p = data?.preset as HousePreset | undefined;
    if (data?.format !== FORMAT || !p?.plan?.levels) throw new Error('That file is not a saved house.');
    await db.presets.put({ ...p, id: newId(), createdAt: Date.now() });
    await get().load();
    return p.name;
  },
  async addToCatalog(t) {
    const entry: CatalogEntry = { ...t, id: newId() };
    await db.catalog.put(entry);
    await get().load();
    return entry.id;
  },
  async removeFromCatalog(id) {
    await db.catalog.delete(id);
    await get().load();
  },
}));
