import type { Floorplan } from './floorplan';
import { deleteVertex, loopOf, type LoopRef } from './planEdit';

/**
 * The walls between some corners of a loop of `n` corners (wall k runs from corner k to k+1): the shortest stretch
 * round the loop that takes in every one of them, so two corners pick the walls between them the short way round.
 */
export function runBetween(n: number, corners: number[]): number[] {
  const cs = [...new Set(corners.map((c) => ((c % n) + n) % n))].sort((a, b) => a - b);
  if (cs.length < 2) return [];
  // leave out the biggest gap between neighbouring picked corners (round the loop); the rest is the stretch
  let gap = -1, at = 0;
  cs.forEach((c, k) => {
    const next = cs[(k + 1) % cs.length], g = (next - c + n) % n || n;
    if (g > gap) { gap = g; at = k; }
  });
  const start = cs[(at + 1) % cs.length], len = n - gap, out: number[] = [];
  for (let k = 0; k < len; k++) out.push((start + k) % n);
  return out;
}

/** Walls in one unbroken stretch round a loop of `n`, in order from its start; undefined when they're not. */
export function inOrder(n: number, edges: number[]): number[] | undefined {
  const es = [...new Set(edges)];
  if (!es.length || es.length >= n) return undefined;
  const start = es.find((e) => !es.includes((e - 1 + n) % n));
  if (start === undefined) return undefined;
  const out = Array.from({ length: es.length }, (_, k) => (start + k) % n);
  return out.every((e) => es.includes(e)) ? out : undefined;
}

/**
 * Makes a stretch of walls one straight wall from its first corner to its last: the corners between go, and doors
 * and windows on them move onto the new wall where they were. Returns the plan and the new wall's number.
 */
export function straighten(plan: Floorplan, ref: LoopRef, edges: number[]): { plan: Floorplan; edge: number } | undefined {
  const l = loopOf(plan, ref);
  if (!l) return undefined;
  const n = l.pts.length, run = inOrder(n, edges);
  if (!run || run.length < 2 || n - (run.length - 1) < 3) return undefined;
  const inner = run.slice(1).sort((a, b) => b - a);
  let next = plan;
  for (const v of inner) next = deleteVertex(next, ref, v);
  return { plan: next, edge: run[0] - inner.filter((v) => v < run[0]).length };
}
