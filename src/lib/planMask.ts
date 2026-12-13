import { rot, type Floorplan } from './floorplan';
import { inRoom } from './planEdit';

/**
 * Which points of space belong to the floor plan: inside a room (grown by `margin`, so the walls
 * themselves stay) and between that level's floor and the top of its walls. Used to hide what
 * the scans caught outside the flat: reflections in mirrors, the street through a window.
 */
export interface PlanMask { inside: (x: number, y: number, z: number) => boolean }

export function planMask(plan: Floorplan, margin = 0.3, cell = 0.1): PlanMask {
  const levels = plan.levels
    .filter((l) => l.rooms.length)
    .map((l) => {
      const pts = l.rooms.flatMap((r) => r.outline).map(([x, z]) => rot(x, z, -plan.angle));
      const x0 = Math.min(...pts.map((p) => p[0])) - margin - cell, z0 = Math.min(...pts.map((p) => p[1])) - margin - cell;
      const nx = Math.ceil((Math.max(...pts.map((p) => p[0])) + margin + cell - x0) / cell) + 1;
      const nz = Math.ceil((Math.max(...pts.map((p) => p[1])) + margin + cell - z0) / cell) + 1;
      const raw = new Uint8Array(nx * nz);
      // rooms ignoring their holes: a column's own surface is part of the flat
      const solid = l.rooms.map((r) => ({ ...r, holes: [] }));
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++) {
          const w = rot(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell, plan.angle);
          if (solid.some((r) => inRoom(r, w))) raw[j * nx + i] = 1;
        }
      // grow by the margin (square, which suits walls running along the grid)
      const r = Math.ceil(margin / cell), grid = new Uint8Array(nx * nz);
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++) {
          if (!raw[j * nx + i]) continue;
          for (let b = Math.max(0, j - r); b <= Math.min(nz - 1, j + r); b++)
            grid.fill(1, b * nx + Math.max(0, i - r), b * nx + Math.min(nx - 1, i + r) + 1);
        }
      const top = l.y + Math.max(l.height, ...l.rooms.flatMap((rm) => rm.heights)) + margin;
      return { x0, z0, nx, nz, grid, y0: l.y - margin, y1: top };
    });
  const c = Math.cos(-plan.angle), s = Math.sin(-plan.angle);
  return {
    inside(x, y, z) {
      const tx = c * x - s * z, tz = s * x + c * z;
      for (const l of levels) {
        if (y < l.y0 || y > l.y1) continue;
        const i = Math.floor((tx - l.x0) / cell), j = Math.floor((tz - l.z0) / cell);
        if (i >= 0 && j >= 0 && i < l.nx && j < l.nz && l.grid[j * l.nx + i]) return true;
      }
      return false;
    },
  };
}
