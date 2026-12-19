import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DevNote } from '../lib/devNotes';

interface DevState {
  /** Dev mode: the tag button and note pins show */
  on: boolean;
  /** waiting for a tap on the spot to tag */
  picking: boolean;
  /** the notes list is open */
  list: boolean;
  notes: DevNote[];
  set: (patch: Partial<Pick<DevState, 'on' | 'picking' | 'list'>>) => void;
  add: (n: Omit<DevNote, 'id' | 'n' | 'createdAt' | 'status'>) => void;
  update: (id: string, patch: Partial<Pick<DevNote, 'text' | 'status'>>) => void;
  remove: (id: string) => void;
  clearDone: () => void;
}

export const useDev = create<DevState>()(
  persist(
    (set, get) => ({
      on: false,
      picking: false,
      list: false,
      notes: [],
      set: (patch) => set(patch),
      add: (n) => {
        const num = Math.max(0, ...get().notes.map((x) => x.n)) + 1;
        set({ notes: [...get().notes, { ...n, id: `d${Date.now().toString(36)}`, n: num, createdAt: Date.now(), status: 'open' }] });
      },
      update: (id, patch) => set({ notes: get().notes.map((x) => (x.id === id ? { ...x, ...patch } : x)) }),
      remove: (id) => set({ notes: get().notes.filter((x) => x.id !== id) }),
      clearDone: () => set({ notes: get().notes.filter((x) => x.status !== 'done') }),
    }),
    { name: 'rp-dev', partialize: (s) => ({ on: s.on, notes: s.notes }) },
  ),
);

// ?dev in the address turns dev mode on (and ?dev=0 off)
if (typeof location !== 'undefined') {
  const v = new URLSearchParams(location.search).get('dev');
  if (v !== null) useDev.setState({ on: v !== '0' && v !== 'off' });
}
