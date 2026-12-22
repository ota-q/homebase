import { keep } from '../lib/keepStorage';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { closedIssues, getGithubToken, sendNote, type DevNote } from '../lib/devNotes';

let sending = false;

interface DevState {
  /** Dev mode: the tag button and note pins show */
  on: boolean;
  /** waiting for a tap on the spot to tag */
  picking: boolean;
  /** the notes list is open */
  list: boolean;
  /** send each note to GitHub as soon as it's saved (when there's a token) */
  autoSend: boolean;
  /** what happened to the last send */
  sendState?: string;
  notes: DevNote[];
  set: (patch: Partial<Pick<DevState, 'on' | 'picking' | 'list' | 'autoSend' | 'sendState'>>) => void;
  add: (n: Omit<DevNote, 'id' | 'n' | 'createdAt' | 'status'>) => DevNote;
  update: (id: string, patch: Partial<Pick<DevNote, 'text' | 'status' | 'issue'>>) => void;
  /** send every open note that hasn't gone yet; then mark notes whose issues were closed as done */
  sync: () => Promise<void>;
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
      autoSend: true,
      set: (patch) => set(patch),
      add: (n) => {
        const num = Math.max(0, ...get().notes.map((x) => x.n)) + 1;
        const note: DevNote = { ...n, id: `d${Date.now().toString(36)}`, n: num, createdAt: Date.now(), status: 'open' };
        set({ notes: [...get().notes, note] });
        if (get().autoSend && getGithubToken()) void get().sync();
        return note;
      },
      async sync() {
        const token = getGithubToken();
        if (!token || sending) return;
        sending = true;
        try {
          let sent = 0;
          for (const n of get().notes.filter((x) => x.status === 'open' && !x.issue)) {
            const issue = await sendNote(n, token);
            get().update(n.id, { issue });
            sent++;
          }
          const done = await closedIssues(get().notes.filter((x) => x.issue && x.status === 'open').map((x) => x.issue!), token);
          for (const n of get().notes) if (n.issue && done.includes(n.issue)) get().update(n.id, { status: 'done' });
          set({ sendState: sent ? `Sent ${sent} note${sent === 1 ? '' : 's'} to GitHub.` : done.length ? `${done.length} note${done.length === 1 ? '' : 's'} done on GitHub.` : 'Up to date.' });
        } catch (e) {
          set({ sendState: `Not sent: ${(e as Error).message}. The notes are kept here.` });
        } finally {
          sending = false;
        }
      },
      update: (id, patch) => set({ notes: get().notes.map((x) => (x.id === id ? { ...x, ...patch } : x)) }),
      remove: (id) => set({ notes: get().notes.filter((x) => x.id !== id) }),
      clearDone: () => set({ notes: get().notes.filter((x) => x.status !== 'done') }),
    }),
    // dev mode itself isn't kept: it's on only while the address has ?dev
    { name: 'rp-dev', ...keep(), partialize: (s) => ({ notes: s.notes, autoSend: s.autoSend }), merge: (kept, cur) => ({ ...cur, ...(kept as object), on: cur.on }) },
  ),
);

/** Is dev mode asked for in the address (?dev, but not ?dev=0)? */
export function devInAddress(search = typeof location !== 'undefined' ? location.search : ''): boolean {
  const v = new URLSearchParams(search).get('dev');
  return v !== null && v !== '0' && v !== 'off';
}

// dev mode is on exactly when the address asks for it
useDev.setState({ on: devInAddress() });
