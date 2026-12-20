import { create } from 'zustand';
import { ikeaType, rowToItem, type IkeaCategory, type IkeaItem, type IkeaManifest } from '../lib/ikea';
import type { FurnitureType } from '../lib/furniture';
import { fetchIkea, loadIkeaModel } from '../scene/ikeaModel';
import { onBack } from '../scene/PieceLightRig';
import { ikeaLight } from '../lib/pieceLight';
import { usePresets } from './usePresets';
import { useTool } from './useTool';

interface IkeaState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  /** Chunks of the list loaded so far, of how many. */
  done: number;
  of: number;
  items: IkeaItem[];
  categories: IkeaCategory[];
  error?: string;
  /** Products picked to place (their model loaded and measured), by catalogue id. */
  picked: Record<string, FurnitureType>;
  /** The product whose model is loading after it was picked. */
  fetching?: string;
  load: () => Promise<void>;
  /** Loads a product's model, measures it, and gets it ready to place with the next tap. */
  pick: (it: IkeaItem) => Promise<void>;
}

export const useIkea = create<IkeaState>((set, get) => ({
  status: 'idle', done: 0, of: 0, items: [], categories: [], picked: {},
  load: async () => {
    if (get().status === 'loading' || get().status === 'ready') return;
    set({ status: 'loading', error: undefined, done: 0 });
    try {
      const m = (await (await fetchIkea('data/manifest.json')).json()) as IkeaManifest;
      set({ of: m.chunks.length, categories: m.categories });
      const parts = await Promise.all(m.chunks.map(async (c) => {
        const rows = (await (await fetchIkea(`data/${c}`)).json()) as unknown[][];
        set((s) => ({ done: s.done + 1 }));
        return rows.map((r) => rowToItem(m.columns, r));
      }));
      set({ status: 'ready', items: parts.flat() });
    } catch (e) {
      set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  },
  pick: async (it) => {
    const id = `ikea:${it.id}`, tool = useTool.getState();
    if (tool.armed === id) return tool.set({ armed: undefined });
    set({ fetching: it.id, error: undefined });
    try {
      const m = await loadIkeaModel(it.id);
      // a wall lamp whose model lies on its back is stood up: its depth is how tall it is
      const stood = ikeaLight(it) === 'wall' && onBack(m), size: [number, number, number] = stood ? [m.size[0], m.size[2], m.size[1]] : m.size;
      set((s) => ({ picked: { ...s.picked, [id]: ikeaType(it, size) } }));
      useTool.getState().set({ armed: id, selected: undefined, stair: undefined });
    } catch (e) {
      set({ error: `Couldn't load the ${it.name} model (${e instanceof Error ? e.message : e}).` });
    } finally {
      if (get().fetching === it.id) set({ fetching: undefined });
    }
  },
}));

/** The catalogue entry waiting to be placed: a piece from the catalogue, or an IKEA product just picked. */
export const armedType = (id: string | undefined): FurnitureType | undefined =>
  id ? usePresets.getState().catalog.find((c) => c.id === id) ?? useIkea.getState().picked[id] : undefined;
