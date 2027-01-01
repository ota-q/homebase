import Dexie, { type EntityTable } from 'dexie';
import type { CatalogEntry, HomeNote, HousePreset, LightingLook, Plan, Project, Room, Scan, StoredBlob, Tool } from './schema';

export const db = new Dexie('room-planner-app') as Dexie & {
  rooms: EntityTable<Room, 'id'>;
  scans: EntityTable<Scan, 'id'>;
  blobs: EntityTable<StoredBlob, 'id'>;
  looks: EntityTable<LightingLook, 'id'>;
  projects: EntityTable<Project, 'id'>;
  tools: EntityTable<Tool, 'id'>;
  plans: EntityTable<Plan, 'id'>;
  presets: EntityTable<HousePreset, 'id'>;
  catalog: EntityTable<CatalogEntry, 'id'>;
  notes: EntityTable<HomeNote, 'id'>;
};

db.version(1).stores({
  rooms: 'id, name',
  scans: 'id, roomId, createdAt',
  blobs: 'id',
  looks: 'id, roomId',
  projects: 'id, roomId, status, *tags',
  tools: 'id, name, owned',
});

db.version(2).stores({ plans: 'id, createdAt' });
db.version(3).stores({ presets: 'id, createdAt', catalog: 'id' });
// sticky notes for home projects: this browser only (see HomeNote)
db.version(4).stores({ notes: 'id, createdAt' });
