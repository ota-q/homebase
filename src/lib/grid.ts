import type { Points2 } from './features';

/** A top-down raster over x/z. Cell (i, j) covers x0 + i·cell … and z0 + j·cell …. */
export class Grid {
  readonly v: Float32Array;
  constructor(readonly x0: number, readonly z0: number, readonly cell: number, readonly nx: number, readonly nz: number) {
    this.v = new Float32Array(nx * nz);
  }

  /** A grid covering all points plus a margin. */
  static around(pts: Points2[], cell: number, margin: number): Grid {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of pts)
      for (let i = 0; i < p.count; i++) {
        if (p.x[i] < x0) x0 = p.x[i];
        if (p.x[i] > x1) x1 = p.x[i];
        if (p.z[i] < z0) z0 = p.z[i];
        if (p.z[i] > z1) z1 = p.z[i];
      }
    if (!(x1 >= x0)) { x0 = z0 = 0; x1 = z1 = 1; }
    x0 -= margin; z0 -= margin;
    return new Grid(x0, z0, cell, Math.ceil((x1 + margin - x0) / cell) + 1, Math.ceil((z1 + margin - z0) / cell) + 1);
  }

  like(): Grid { return new Grid(this.x0, this.z0, this.cell, this.nx, this.nz); }
  ix(x: number) { return Math.floor((x - this.x0) / this.cell); }
  jz(z: number) { return Math.floor((z - this.z0) / this.cell); }
  cx(i: number) { return this.x0 + (i + 0.5) * this.cell; }
  cz(j: number) { return this.z0 + (j + 0.5) * this.cell; }

  add(x: number, z: number, w: number) {
    const i = this.ix(x), j = this.jz(z);
    if (i >= 0 && j >= 0 && i < this.nx && j < this.nz) this.v[j * this.nx + i] += w;
  }
  addAll(p: Points2, scale = 1) {
    for (let k = 0; k < p.count; k++) this.add(p.x[k], p.z[k], p.w[k] * scale);
  }
  at(i: number, j: number) {
    return i >= 0 && j >= 0 && i < this.nx && j < this.nz ? this.v[j * this.nx + i] : 0;
  }
  map(f: (v: number) => number): Grid {
    const g = this.like();
    for (let k = 0; k < this.v.length; k++) g.v[k] = f(this.v[k]);
    return g;
  }

  /** Max over a (2r+1)² square: grows occupied areas by r cells. */
  dilate(r: number): Grid { return this.sweep(r, Math.max, -Infinity); }
  /** Min over a (2r+1)² square: shrinks occupied areas by r cells. Outside counts as empty. */
  erode(r: number): Grid { return this.sweep(r, Math.min, Infinity, 0); }

  private sweep(r: number, f: (a: number, b: number) => number, init: number, outside?: number): Grid {
    const { nx, nz } = this, tmp = new Float32Array(nx * nz), out = this.like();
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        let m = init;
        for (let d = -r; d <= r; d++) {
          const ii = i + d;
          m = ii < 0 || ii >= nx ? (outside === undefined ? m : f(m, outside)) : f(m, this.v[j * nx + ii]);
        }
        tmp[j * nx + i] = m;
      }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        let m = init;
        for (let d = -r; d <= r; d++) {
          const jj = j + d;
          m = jj < 0 || jj >= nz ? (outside === undefined ? m : f(m, outside)) : f(m, tmp[jj * nx + i]);
        }
        out.v[j * nx + i] = m;
      }
    return out;
  }
}

/** Nearest-neighbour lookup for 2D points, bucketed by cell. */
export class PointIndex {
  private readonly grid: Grid;
  private readonly start: Int32Array;
  private readonly order: Int32Array;
  constructor(readonly pts: Points2, readonly cell = 0.1) {
    this.grid = Grid.around([pts], cell, cell);
    const { nx, nz } = this.grid, counts = new Int32Array(nx * nz + 1);
    const cellOf = new Int32Array(pts.count);
    for (let k = 0; k < pts.count; k++) {
      const c = this.grid.jz(pts.z[k]) * nx + this.grid.ix(pts.x[k]);
      cellOf[k] = c;
      counts[c + 1]++;
    }
    for (let c = 0; c < nx * nz; c++) counts[c + 1] += counts[c];
    this.start = counts.slice();
    const fill = counts.slice(0, nx * nz);
    this.order = new Int32Array(pts.count);
    for (let k = 0; k < pts.count; k++) this.order[fill[cellOf[k]]++] = k;
  }

  /** Index of the nearest point within `maxD` whose normal agrees (|dot| ≥ minDot), or −1. */
  nearest(x: number, z: number, nx: number, nz: number, maxD: number, minDot = 0.8): number {
    const g = this.grid, i0 = g.ix(x), j0 = g.jz(z), r = Math.ceil(maxD / this.cell);
    let best = -1, bd = maxD * maxD;
    for (let j = j0 - r; j <= j0 + r; j++) {
      if (j < 0 || j >= g.nz) continue;
      for (let i = i0 - r; i <= i0 + r; i++) {
        if (i < 0 || i >= g.nx) continue;
        const c = j * g.nx + i;
        for (let q = this.start[c]; q < this.start[c + 1]; q++) {
          const k = this.order[q], p = this.pts;
          const d = (p.x[k] - x) ** 2 + (p.z[k] - z) ** 2;
          if (d < bd && Math.abs(p.nx[k] * nx + p.nz[k] * nz) >= minDot) { bd = d; best = k; }
        }
      }
    }
    return best;
  }

  /**
   * The local wall surface near (x, z): mean position and normal of nearby points facing the same
   * way, within `along` sideways and `maxD` across. Averaging removes the bias of picking the single
   * nearest noisy point. Returns undefined when there's nothing there.
   */
  plane(x: number, z: number, nx: number, nz: number, maxD: number, along = 0.1, minDot = 0.8) {
    const g = this.grid, r = Math.ceil(Math.max(maxD, along) / this.cell), i0 = g.ix(x), j0 = g.jz(z), p = this.pts;
    let sw = 0, sx = 0, sz = 0, snx = 0, snz = 0;
    for (let j = j0 - r; j <= j0 + r; j++) {
      if (j < 0 || j >= g.nz) continue;
      for (let i = i0 - r; i <= i0 + r; i++) {
        if (i < 0 || i >= g.nx) continue;
        const c = j * g.nx + i;
        for (let q = this.start[c]; q < this.start[c + 1]; q++) {
          const k = this.order[q], dot = p.nx[k] * nx + p.nz[k] * nz;
          if (dot < minDot) continue; // walls must face the same way
          const dx = p.x[k] - x, dz = p.z[k] - z, across = dx * nx + dz * nz, side = -dx * nz + dz * nx;
          if (Math.abs(across) > maxD || Math.abs(side) > along) continue;
          const w = p.w[k];
          sw += w; sx += w * p.x[k]; sz += w * p.z[k]; snx += w * p.nx[k]; snz += w * p.nz[k];
        }
      }
    }
    if (!(sw > 0)) return undefined;
    const l = Math.hypot(snx, snz) || 1;
    return { x: sx / sw, z: sz / sw, nx: snx / l, nz: snz / l, w: sw };
  }
}
