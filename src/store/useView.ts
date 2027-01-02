import { keep } from '../lib/keepStorage';
import { VIEW_ONLY } from '../lib/shareHouse';
import type { Units } from '../lib/units';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { newId, type Lamp, type LightingLook } from '../db/schema';
import type { ItemSizes } from '../lib/planEdit';
import type { WallItemKind } from '../lib/openings';
import type { Site } from '../lib/site';
import type { Side } from '../lib/floorplan';

type Settable = 'units' | 'mode' | 'elevSide' | 'elevRoom' | 'walls' | 'ceilings' | 'ceilingOpacity' | 'grid' | 'roomTags' | 'snap' | 'cutaway' | 'timeOfDay' | 'sunAzimuth' | 'selectedLamp' | 'display' | 'trimScans' | 'site' | 'date' | 'home' | 'autoHide';

/** What the 3D view shows: the raw scans, the clean floor-plan model, or both (scans faded). */
export type Display = 'scans' | 'plan' | 'both';

/** The View tab's modes: the plan from above (and its editor), a side elevation, or the 3D model. */
export type ViewMode = 'plan' | 'elevation' | '3d';

interface ViewState {
  mode: ViewMode;
  /** Elevation: which side of the plan (as the plan view shows it) you look at. */
  elevSide: Side;
  /** Elevation: one room from inside (its index on the current floor), or the whole home from outside (-1). */
  elevRoom: number;
  display: Display;
  /** Hide the parts of the scans outside the floor plan (reflections, the street…). */
  trimScans: boolean;
  /** Sizes new doors, windows… start at (yours, saved; built-in ones otherwise). */
  itemSizes: ItemSizes;
  setItemSize: (kind: WallItemKind, size: { width: number; height: number; sill: number } | undefined) => void;
  cutaway: number;
  /** Main walls solid, see-through (they still shade the light), or only the side of the house nearest the camera see-through. */
  walls: 'solid' | 'see' | 'near';
  /** Ceilings solid, or translucent (`ceilingOpacity` of them shows, 0.1–0.9) so you see the rooms from above through them. */
  ceilings: 'solid' | 'see';
  ceilingOpacity: number;
  /** Show the baseline grid (it follows the plan's walls). */
  grid: boolean;
  /** Show rooms' name tags in 3D. */
  roomTags: boolean;
  /** Angle snap for turning furniture, degrees (0 = free). */
  snap: number;
  /** Units lengths are shown and typed in. */
  units: Units;
  /** In 3D, with a mouse: the panel fades, then tucks away, while the mouse is off the sidebar. */
  autoHide: boolean;
  timeOfDay: number;
  sunAzimuth: number;
  /** Where the home is: when set, the sun follows the real sky there instead of `sunAzimuth`. */
  site?: Site;
  /** "YYYY-MM-DD"; today when unset. */
  date?: string;
  /** House, or condo / apartment (windows only on its outside walls). */
  home: { type: 'house' | 'condo'; outside?: Side[] };
  lamps: Lamp[];
  selectedLamp?: string;
  looks: LightingLook[];
  set: (patch: Partial<Pick<ViewState, Settable>>) => void;
  addLamp: (position: [number, number, number]) => void;
  /** Put in a light made elsewhere (a pasted copy) and pick it. */
  putLamp: (l: Lamp) => void;
  updateLamp: (id: string, patch: Partial<Lamp>) => void;
  removeLamp: (id: string) => void;
  saveLook: () => void;
  applyLook: (id: string) => void;
  deleteLook: (id: string) => void;
  /** Earlier and undone lamp line-ups (not saved), newest last / first. */
  lampPast: Lamp[][];
  lampFuture: Lamp[][];
  undoLamps: () => void;
  redoLamps: () => void;
  /** Start one undo step that lasts until `releaseLamps` (a drag): the changes in between undo together. */
  holdLamps: () => void;
  releaseLamps: () => void;
}

/**
 * Where lamp changes go when there's a house: written into its plan (see usePlan), so they're saved and undone with
 * it. `merge`: part of the last undo step. Answers false when there's no plan, and the lamps stay here.
 */
export const lampSink: { write?: (lamps: Lamp[], merge: boolean) => boolean } = {};

/** Lamp changes kept for undo, like the plan's (only while there's no plan). */
export const LAMP_HISTORY = 30;
/** Lamp changes this close together (ms) undo as one step: a slider sweep, a run of arrow-key nudges. */
const LAMP_MERGE_MS = 600;
let lampEditAt = 0, lampHeld = false, holdStart = false;
/** Change the lamps: into the plan, or here with an undo step (none while merging into the last one). */
function withLamps(s: Pick<ViewState, 'lamps' | 'lampPast'>, lamps: Lamp[], force = false): Partial<ViewState> {
  // the shared house's lights are only to look at: no light is added, moved, changed or taken out
  if (VIEW_ONLY) return { lamps: s.lamps };
  const now = Date.now(), merge = lampHeld ? !holdStart : !force && now - lampEditAt < LAMP_MERGE_MS;
  lampEditAt = now; holdStart = false;
  if (lampSink.write?.(lamps, merge)) return { lamps };
  return merge ? { lamps } : { lamps, lampPast: [...s.lampPast, s.lamps].slice(-LAMP_HISTORY), lampFuture: [] };
}
/** The next lamp change belongs to the last undo step (a light put down where it was just added). */
export const joinLampEdit = () => { lampEditAt = Date.now(); };
/** The lamp added last, until it's put down. */
export const freshLamp: { id?: string } = {};
const stillThere = (lamps: Lamp[], id?: string) => (id && lamps.some((l) => l.id === id) ? id : undefined);

/** Shadow-casting point lights are expensive (6 shadow maps each), so only the first few cast. */
const MAX_SHADOW_LAMPS = 3;

const makeLamp = (position: [number, number, number], n: number, castShadow: boolean): Lamp => ({
  id: newId(), name: `Lamp ${n}`, kind: 'point', position, intensity: 4, kelvin: 2700, castShadow,
});

export const useView = create<ViewState>()(
  persist(
    (set, get) => ({
      mode: '3d',
      elevSide: 'bottom',
      elevRoom: -1,
      display: 'scans',
      trimScans: true,
      home: { type: 'house' },
      itemSizes: {},
      setItemSize: (kind, size) => set((s) => {
        const itemSizes = { ...s.itemSizes };
        if (size) itemSizes[kind] = size;
        else delete itemSizes[kind];
        return { itemSizes };
      }),
      cutaway: 4,
      walls: 'solid',
      ceilings: 'solid',
      ceilingOpacity: 0.35,
      grid: false,
      roomTags: true,
      snap: 15,
      units: 'm',
      autoHide: true,
      timeOfDay: 15,
      sunAzimuth: 40,
      lamps: [makeLamp([1.5, 1.2, -1.4], 1, true)],
      looks: [],
      set: (patch) => set(patch),
      putLamp: (l) => set((s) => ({ ...withLamps(s, [...s.lamps, l], true), selectedLamp: l.id })),
      addLamp: (position) =>
        set((s) => {
          const shadows = s.lamps.filter((x) => x.castShadow).length < MAX_SHADOW_LAMPS;
          const l = makeLamp(position, s.lamps.length + 1, shadows);
          freshLamp.id = l.id;
          return { ...withLamps(s, [...s.lamps, l], true), selectedLamp: l.id };
        }),
      updateLamp: (id, patch) => set((s) => withLamps(s, s.lamps.map((l) => (l.id === id ? { ...l, ...patch } : l)))),
      removeLamp: (id) => set((s) => ({ ...withLamps(s, s.lamps.filter((l) => l.id !== id), true), selectedLamp: undefined })),
      saveLook: () => {
        const { timeOfDay, sunAzimuth, lamps, looks } = get();
        const look = { id: newId(), name: `Look ${looks.length + 1}`, timeOfDay, sunAzimuth, lamps };
        set({ looks: [...looks, look] });
      },
      applyLook: (id) => {
        const l = get().looks.find((x) => x.id === id);
        if (l) set((s) => ({ ...withLamps(s, l.lamps, true), timeOfDay: l.timeOfDay, sunAzimuth: l.sunAzimuth, selectedLamp: l.lamps[0]?.id }));
      },
      deleteLook: (id) => set((s) => ({ looks: s.looks.filter((l) => l.id !== id) })),
      lampPast: [],
      lampFuture: [],
      undoLamps: () => set((s) => {
        if (VIEW_ONLY) return {};
        const prev = s.lampPast.at(-1);
        if (!prev) return {};
        lampEditAt = 0;
        return { lamps: prev, lampPast: s.lampPast.slice(0, -1), lampFuture: [s.lamps, ...s.lampFuture], selectedLamp: stillThere(prev, s.selectedLamp) };
      }),
      redoLamps: () => set((s) => {
        if (VIEW_ONLY) return {};
        const next = s.lampFuture[0];
        if (!next) return {};
        lampEditAt = 0;
        return { lamps: next, lampPast: [...s.lampPast, s.lamps], lampFuture: s.lampFuture.slice(1), selectedLamp: stillThere(next, s.selectedLamp) };
      }),
      holdLamps: () => { lampHeld = true; holdStart = true; },
      releaseLamps: () => { lampHeld = false; holdStart = false; lampEditAt = 0; },
    }),
    // the picked lamp isn't kept (like a picked piece): its card mounting with the page breaks the next tab switch
    { name: 'rp-view', version: 1, ...keep(), partialize: ({ mode, lampPast: _p, lampFuture: _f, selectedLamp: _s, ...rest }) => ({ ...rest, mode: mode === 'plan' ? '3d' : mode }) },
  ),
);
