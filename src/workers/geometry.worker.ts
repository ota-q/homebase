/// <reference lib="webworker" />
// Stitching and floor plans run here so the page stays responsive on the iPad.
import { buildFloorplan, type PlanOptions } from '../lib/floorplan';
import { mergeSamples, poseSamples } from '../lib/samples';
import { autoStitch, refineScan, type StitchInput } from '../lib/stitch';

export type Job =
  | { kind: 'stitch'; scans: StitchInput[]; anchorId: string }
  | { kind: 'refine'; target: StitchInput; others: StitchInput[] }
  | { kind: 'floorplan'; scans: StitchInput[]; opts?: PlanOptions };

self.onmessage = (e: MessageEvent<{ id: number; job: Job }>) => {
  const { id, job } = e.data;
  const progress = (done: number, total: number) => self.postMessage({ id, progress: { done, total } });
  try {
    let result: unknown;
    if (job.kind === 'stitch') result = autoStitch(job.scans, job.anchorId, progress);
    else if (job.kind === 'refine') result = refineScan(job.target, job.others);
    else result = buildFloorplan(mergeSamples(job.scans.map((s) => poseSamples(s.samples, s.pose))), job.opts);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
