import { createJSONStorage } from 'zustand/middleware';
import { VIEW_ONLY } from './shareHouse';

const memory = new Map<string, string>();
/**
 * Where a store keeps its settings: this browser, or, looking at the shared house, only memory for the visit
 * (so a visitor's own settings and houses are left as they were).
 */
export const keep = () => (VIEW_ONLY ? { storage: createJSONStorage(() => ({ getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v), removeItem: (k: string) => void memory.delete(k) })) } : {});
