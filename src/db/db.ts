import Dexie, { type EntityTable } from 'dexie';
import type { LightingLook, Project, Room, Scan, StoredBlob, Tool } from './schema';

export const db = new Dexie('room-planner-app') as Dexie & {
  rooms: EntityTable<Room, 'id'>;
  scans: EntityTable<Scan, 'id'>;
  blobs: EntityTable<StoredBlob, 'id'>;
  looks: EntityTable<LightingLook, 'id'>;
  projects: EntityTable<Project, 'id'>;
  tools: EntityTable<Tool, 'id'>;
};

db.version(1).stores({
  rooms: 'id, name',
  scans: 'id, roomId, createdAt',
  blobs: 'id',
  looks: 'id, roomId',
  projects: 'id, roomId, status, *tags',
  tools: 'id, name, owned',
});
