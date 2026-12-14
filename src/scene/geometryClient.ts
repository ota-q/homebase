import type { Floorplan } from '../lib/floorplan';
import type { StitchResult } from '../lib/stitch';
import type { Job } from '../workers/geometry.worker';

let worker: Worker | undefined;
let next = 1;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void; onProgress?: (d: number, t: number) => void }>();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('../workers/geometry.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const { id, result, error, progress } = e.data;
    const p = pending.get(id);
    if (!p) return;
    if (progress) return p.onProgress?.(progress.done, progress.total);
    pending.delete(id);
    if (error) p.reject(new Error(error));
    else p.resolve(result);
  };
  return worker;
}

function run<T>(job: Job, onProgress?: (done: number, total: number) => void): Promise<T> {
  const id = next++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject, onProgress });
    getWorker().postMessage({ id, job });
  });
}

export const stitchInWorker = (scans: Extract<Job, { kind: 'stitch' }>['scans'], anchorId: string, onProgress?: (d: number, t: number) => void) =>
  run<StitchResult[]>({ kind: 'stitch', scans, anchorId }, onProgress);
export const refineInWorker = (target: Extract<Job, { kind: 'refine' }>['target'], others: Extract<Job, { kind: 'refine' }>['others']) =>
  run<StitchResult>({ kind: 'refine', target, others });
export const floorplanInWorker = (scans: Extract<Job, { kind: 'floorplan' }>['scans'], opts?: Extract<Job, { kind: 'floorplan' }>['opts']) => run<Floorplan>({ kind: 'floorplan', scans, opts });
