import { create } from 'zustand';
import { db } from '../db/db';
import { newId, type HomeNote } from '../db/schema';
import { VIEW_ONLY } from '../lib/shareHouse';

/** The paper colours a note comes in. */
export const NOTE_COLOURS: [string, string][] = [['Yellow', '#ffe680'], ['Pink', '#ffb3c7'], ['Blue', '#a8d8ff'], ['Green', '#b8e986'], ['Orange', '#ffc48a']];

interface NotesState {
  notes: HomeNote[];
  loaded: boolean;
  /** the note open on its card in 3D */
  open?: string;
  /** the next tap in 3D sticks a new note there */
  noting: boolean;
  /** notes show in every tab (otherwise only in Projects) */
  everywhere: boolean;
  load: () => Promise<void>;
  add: (n: Pick<HomeNote, 'at' | 'normal' | 'level'> & Partial<Pick<HomeNote, 'text' | 'color' | 'on'>>) => string;
  update: (id: string, patch: Partial<Omit<HomeNote, 'id' | 'createdAt'>>) => void;
  remove: (id: string) => void;
  set: (patch: Partial<Pick<NotesState, 'open' | 'noting' | 'everywhere'>>) => void;
}

const EVERYWHERE = 'rp-notes-everywhere';

/**
 * Sticky notes for home projects. They live in this browser's own database (IndexedDB), apart from the plan:
 * publishing the house, saving a preset or exporting one never takes them along. The shared view (?house)
 * doesn't read them at all.
 */
export const useNotes = create<NotesState>()((set, get) => ({
  notes: [],
  loaded: false,
  noting: false,
  everywhere: typeof localStorage !== 'undefined' && localStorage.getItem(EVERYWHERE) === '1',
  load: async () => {
    if (VIEW_ONLY || get().loaded) return;
    const notes = await db.notes.orderBy('createdAt').toArray();
    set({ notes, loaded: true });
  },
  add: (n) => {
    const now = Date.now();
    const note: HomeNote = { id: newId(), text: n.text ?? '', color: n.color ?? NOTE_COLOURS[0][1], at: n.at, normal: n.normal, level: n.level, ...(n.on ? { on: n.on } : {}), createdAt: now, updatedAt: now };
    set({ notes: [...get().notes, note], open: note.id, noting: false });
    void db.notes.put(note);
    return note.id;
  },
  update: (id, patch) => {
    const notes = get().notes.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: Date.now() } : x));
    set({ notes });
    const n = notes.find((x) => x.id === id);
    if (n) void db.notes.put(n);
  },
  remove: (id) => {
    set({ notes: get().notes.filter((x) => x.id !== id), open: get().open === id ? undefined : get().open });
    void db.notes.delete(id);
  },
  set: (patch) => {
    if (patch.everywhere !== undefined) localStorage.setItem(EVERYWHERE, patch.everywhere ? '1' : '0');
    set(patch);
  },
}));
