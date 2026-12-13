import { create } from 'zustand';
import { db } from '../db/db';
import { newId, type Scan } from '../db/schema';
import { forgetSamples } from '../scene/scanSampling';

interface ScanState {
  scans: Scan[];
  /** Raw GLB bytes per scan id, loaded once. */
  data: Record<string, ArrayBuffer>;
  selected?: string;
  loaded: boolean;
  load: () => Promise<void>;
  addFiles: (files: File[]) => Promise<void>;
  update: (id: string, patch: Partial<Scan>) => void;
  /** Move several scans at once (stitching), saved together. */
  setPoses: (changes: { id: string; align: Scan['align']; fitErrorCm?: number }[]) => void;
  remove: (id: string) => Promise<void>;
  select: (id?: string) => void;
}

export const useScans = create<ScanState>((set, get) => ({
  scans: [],
  data: {},
  loaded: false,
  async load() {
    const scans = await db.scans.orderBy('createdAt').toArray();
    const blobs = await db.blobs.bulkGet(scans.map((s) => s.blobId));
    const data: Record<string, ArrayBuffer> = {};
    blobs.forEach((b, i) => {
      if (b) data[scans[i].id] = b.data;
    });
    set({ scans, data, loaded: true, selected: scans[0]?.id });
  },
  async addFiles(files) {
    for (const f of files) {
      const buf = await f.arrayBuffer();
      const id = newId();
      const scan: Scan = {
        id,
        name: f.name.replace(/\.glb$/i, ''),
        blobId: id,
        visible: true,
        tilt: 0,
        align: { x: 0, y: 0, z: 0, yaw: 0 },
        createdAt: Date.now(),
      };
      await db.transaction('rw', db.scans, db.blobs, async () => {
        await db.blobs.put({ id, data: buf });
        await db.scans.put(scan);
      });
      set((s) => ({ scans: [...s.scans, scan], data: { ...s.data, [id]: buf }, selected: id }));
    }
  },
  update(id, patch) {
    set((s) => ({ scans: s.scans.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
    void db.scans.update(id, patch);
  },
  setPoses(changes) {
    const by = new Map(changes.map((c) => [c.id, c]));
    set((s) => ({ scans: s.scans.map((x) => (by.has(x.id) ? { ...x, align: by.get(x.id)!.align, fitErrorCm: by.get(x.id)!.fitErrorCm } : x)) }));
    void db.transaction('rw', db.scans, () => Promise.all(changes.map((c) => db.scans.update(c.id, { align: c.align, fitErrorCm: c.fitErrorCm }))));
  },
  async remove(id) {
    const scan = get().scans.find((s) => s.id === id);
    forgetSamples(id);
    await db.transaction('rw', db.scans, db.blobs, async () => {
      await db.scans.delete(id);
      if (scan) await db.blobs.delete(scan.blobId);
    });
    set((s) => {
      const data = { ...s.data };
      delete data[id];
      const scans = s.scans.filter((x) => x.id !== id);
      return { scans, data, selected: s.selected === id ? scans[0]?.id : s.selected };
    });
  },
  select: (selected) => set({ selected }),
}));
