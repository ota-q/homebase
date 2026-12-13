import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { newId, type Lamp, type LightingLook } from '../db/schema';
import type { ItemSizes } from '../lib/planEdit';
import type { WallItemKind } from '../lib/openings';

type Settable = 'cutaway' | 'timeOfDay' | 'sunAzimuth' | 'selectedLamp' | 'display' | 'trimScans';

/** What the 3D view shows: the raw scans, the clean floor-plan model, or both (scans faded). */
export type Display = 'scans' | 'plan' | 'both';

interface ViewState {
  display: Display;
  /** Hide the parts of the scans outside the floor plan (reflections, the street…). */
  trimScans: boolean;
  /** Sizes new doors, windows… start at (yours, saved; built-in ones otherwise). */
  itemSizes: ItemSizes;
  setItemSize: (kind: WallItemKind, size: { width: number; height: number; sill: number } | undefined) => void;
  cutaway: number;
  timeOfDay: number;
  sunAzimuth: number;
  lamps: Lamp[];
  selectedLamp?: string;
  looks: LightingLook[];
  set: (patch: Partial<Pick<ViewState, Settable>>) => void;
  addLamp: (position: [number, number, number]) => void;
  updateLamp: (id: string, patch: Partial<Lamp>) => void;
  removeLamp: (id: string) => void;
  saveLook: () => void;
  applyLook: (id: string) => void;
  deleteLook: (id: string) => void;
}

/** Shadow-casting point lights are expensive (6 shadow maps each), so only the first few cast. */
const MAX_SHADOW_LAMPS = 3;

const makeLamp = (position: [number, number, number], n: number, castShadow: boolean): Lamp => ({
  id: newId(), name: `Lamp ${n}`, kind: 'point', position, intensity: 4, kelvin: 2700, castShadow,
});

export const useView = create<ViewState>()(
  persist(
    (set, get) => ({
      display: 'scans',
      trimScans: true,
      itemSizes: {},
      setItemSize: (kind, size) => set((s) => {
        const itemSizes = { ...s.itemSizes };
        if (size) itemSizes[kind] = size;
        else delete itemSizes[kind];
        return { itemSizes };
      }),
      cutaway: 4,
      timeOfDay: 15,
      sunAzimuth: 40,
      lamps: [makeLamp([1.5, 1.2, -1.4], 1, true)],
      looks: [],
      set: (patch) => set(patch),
      addLamp: (position) =>
        set((s) => {
          const shadows = s.lamps.filter((x) => x.castShadow).length < MAX_SHADOW_LAMPS;
          const l = makeLamp(position, s.lamps.length + 1, shadows);
          return { lamps: [...s.lamps, l], selectedLamp: l.id };
        }),
      updateLamp: (id, patch) => set((s) => ({ lamps: s.lamps.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
      removeLamp: (id) => set((s) => ({ lamps: s.lamps.filter((l) => l.id !== id), selectedLamp: undefined })),
      saveLook: () => {
        const { timeOfDay, sunAzimuth, lamps, looks } = get();
        const look = { id: newId(), name: `Look ${looks.length + 1}`, timeOfDay, sunAzimuth, lamps };
        set({ looks: [...looks, look] });
      },
      applyLook: (id) => {
        const l = get().looks.find((x) => x.id === id);
        if (l) set({ timeOfDay: l.timeOfDay, sunAzimuth: l.sunAzimuth, lamps: l.lamps, selectedLamp: l.lamps[0]?.id });
      },
      deleteLook: (id) => set((s) => ({ looks: s.looks.filter((l) => l.id !== id) })),
    }),
    { name: 'rp-view', version: 1 },
  ),
);
