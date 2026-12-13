import { signedArea, type Floorplan, type Pt } from './floorplan';
import { itemCentre, stairCorners } from './planEdit';

const WALL = 10; // drawn wall thickness, cm
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** A point well inside a room (away from walls), for its label. */
export function labelPoint(outline: Pt[], holes: Pt[][]): Pt {
  const loops = [outline, ...holes];
  const inside = (x: number, z: number) => {
    let c = false;
    for (const l of loops)
      for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
        const [xi, zi] = l[i], [xj, zj] = l[j];
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
      }
    return c;
  };
  const distToEdges = (x: number, z: number) => {
    let d = Infinity;
    for (const l of loops)
      for (let i = 0; i < l.length; i++) {
        const [ax, az] = l[i], [bx, bz] = l[(i + 1) % l.length], dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
      }
    return d;
  };
  const xs = outline.map((p) => p[0]), zs = outline.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  let best: Pt = [(x0 + x1) / 2, (z0 + z1) / 2], bd = -1;
  for (let i = 0; i <= 24; i++)
    for (let j = 0; j <= 24; j++) {
      const x = x0 + ((x1 - x0) * i) / 24, z = z0 + ((z1 - z0) * j) / 24;
      if (!inside(x, z)) continue;
      const d = distToEdges(x, z);
      if (d > bd) { bd = d; best = [x, z]; }
    }
  return best;
}

/** Name for a level: "Ground floor", "Level 2"…, with its height when it isn't the ground. */
export const levelName = (plan: Floorplan, i: number) =>
  i === 0 ? 'Ground floor' : `Level ${i + 1} (+${(plan.levels[i].y - plan.levels[0].y).toFixed(2)} m)`;

/**
 * Top-down floor plan of one level as SVG, in centimetres: rooms, walls, wall lengths and room areas.
 * Walls lower than 1.3 m (railings, half walls) are drawn lighter.
 */
export function planSvg(plan: Floorplan, levelIndex = 0, opts: { title?: string } = {}): string {
  const level = plan.levels[levelIndex];
  if (!level) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"/>';
  const all = level.rooms.flatMap((r) => [...r.outline, ...r.holes.flat()]);
  if (!all.length) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"/>';
  const cm = (v: number) => Math.round(v * 1000) / 10;
  const pad = 70;
  const minX = Math.min(...all.map((p) => p[0])) * 100 - pad, maxX = Math.max(...all.map((p) => p[0])) * 100 + pad;
  const minZ = Math.min(...all.map((p) => p[1])) * 100 - pad, maxZ = Math.max(...all.map((p) => p[1])) * 100 + pad + 40;
  const W = maxX - minX, H = maxZ - minZ;
  const font = Math.max(12, Math.min(22, W / 40));
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cm(minX / 100)} ${cm(minZ / 100)} ${cm(W / 100)} ${cm(H / 100)}" font-family="system-ui, sans-serif">`);
  if (opts.title) out.push(`<title>${esc(opts.title)}</title>`);
  out.push(`<rect x="${cm(minX / 100)}" y="${cm(minZ / 100)}" width="${cm(W / 100)}" height="${cm(H / 100)}" fill="#fff"/>`);

  level.rooms.forEach((room, ri) => {
    const loops = [room.outline, ...room.holes], heights = [room.heights, ...room.holeHeights];
    const d = loops.map((l) => 'M' + l.map(([x, z]) => `${cm(x)},${cm(z)}`).join('L') + 'Z').join('');
    out.push(`<path d="${d}" fill="#f4efe7" fill-rule="evenodd"/>`);
    loops.forEach((loop, li) => {
      const ccw = signedArea(loop) > 0, n = loop.length;
      loop.forEach((a, i) => {
        const b = loop[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, ox = ccw ? uz : -uz, oz = ccw ? -ux : ux;
        const t = WALL / 100;
        // wall band outside the measured surface, mitred at both ends
        const prev = loop[(i - 1 + n) % n], next = loop[(i + 2) % n];
        const miter = (p: Pt, q: Pt, r: Pt): Pt => {
          // outward offset point at corner q between edges p→q and q→r
          const u1 = norm(q[0] - p[0], q[1] - p[1]), u2 = norm(r[0] - q[0], r[1] - q[1]);
          const o1: Pt = ccw ? [u1[1], -u1[0]] : [-u1[1], u1[0]], o2: Pt = ccw ? [u2[1], -u2[0]] : [-u2[1], u2[0]];
          const s = o1[0] + o2[0], c = o1[1] + o2[1], dot = 1 + o1[0] * o2[0] + o1[1] * o2[1];
          return dot < 0.1 ? [q[0] + o1[0] * t, q[1] + o1[1] * t] : [q[0] + (s * t) / dot, q[1] + (c * t) / dot];
        };
        const pa = miter(prev, a, b), pb = miter(a, b, next);
        const low = (heights[li]?.[i] ?? 2.4) < 1.3;
        out.push(`<polygon points="${cm(a[0])},${cm(a[1])} ${cm(b[0])},${cm(b[1])} ${cm(pb[0])},${cm(pb[1])} ${cm(pa[0])},${cm(pa[1])}" fill="${low ? '#a59d93' : '#3a3530'}"/>`);
        // length label just outside the wall, reading along it and never upside down
        if (len < 0.25) return;
        const mx = (a[0] + b[0]) / 2 + ox * (t + font / 100), mz = (a[1] + b[1]) / 2 + oz * (t + font / 100);
        let ang = (Math.atan2(uz, ux) * 180) / Math.PI;
        if (ang > 90) ang -= 180;
        if (ang < -90) ang += 180;
        out.push(`<text x="${cm(mx)}" y="${cm(mz)}" font-size="${font}" fill="#6b665f" text-anchor="middle" dominant-baseline="middle" transform="rotate(${ang.toFixed(1)} ${cm(mx)} ${cm(mz)})">${len.toFixed(2)} m</text>`);
      });
    });
    // doors, windows…: a gap in the wall band with a plan symbol
    for (const it of room.items ?? []) {
      const loop = it.loop < 0 ? room.outline : room.holes[it.loop];
      if (!loop?.[it.edge]) continue;
      const a = loop[it.edge], b = loop[(it.edge + 1) % loop.length], u = norm(b[0] - a[0], b[1] - a[1]);
      const ccw = signedArea(loop) > 0, o: Pt = ccw === it.loop < 0 ? [u[1], -u[0]] : [-u[1], u[0]]; // away from the room
      const c = itemCentre(loop, it), hw = it.width / 2, t = WALL / 100;
      const P = (al: number, ac: number) => `${cm(c[0] + u[0] * al + o[0] * ac)},${cm(c[1] + u[1] * al + o[1] * ac)}`;
      const line = (p: string, q: string, w = 1.5, extra = '') => out.push(`<path d="M${p}L${q}" stroke="#3a3530" stroke-width="${w}" fill="none"${extra}/>`);
      if (it.kind !== 'mirror') out.push(`<path d="M${P(-hw, t / 2)}L${P(hw, t / 2)}" stroke="#fff" stroke-width="${WALL + 1}"/>`);
      if (it.kind === 'window') { line(P(-hw, t * 0.3), P(hw, t * 0.3)); line(P(-hw, t * 0.7), P(hw, t * 0.7)); line(P(-hw, 0), P(-hw, t)); line(P(hw, 0), P(hw, t)); }
      else if (it.kind === 'door') {
        const r = cm(it.width);
        line(P(-hw, 0), P(-hw, -it.width));
        out.push(`<path d="M${P(-hw, -it.width)}A${r},${r} 0 0 ${ccw === it.loop < 0 ? 1 : 0} ${P(hw, 0)}" stroke="#6b665f" stroke-width="1" fill="none" stroke-dasharray="4 4"/>`);
      } else if (it.kind === 'sliding') { line(P(-hw, t * 0.35), P(hw * 0.1, t * 0.35)); line(P(-hw * 0.1, t * 0.65), P(hw, t * 0.65)); }
      else if (it.kind === 'barn') { line(P(-hw - 0.05, -0.05), P(hw + 0.05, -0.05), 3); }
      else if (it.kind === 'mirror') line(P(-hw, -0.03), P(hw, -0.03), 3, ' stroke-opacity=".5"');
      else if (it.kind === 'railing') line(P(-hw, t / 2), P(hw, t / 2), 2, ' stroke-dasharray="3 5"');
    }
    const [lx, lz] = labelPoint(room.outline, room.holes);
    const name = room.name ?? (room.kind === 'balcony' ? 'Balcony' : level.rooms.length > 1 ? `Room ${ri + 1}` : 'Room');
    out.push(`<text x="${cm(lx)}" y="${cm(lz)}" font-size="${font * 1.15}" fill="#222" text-anchor="middle"><tspan x="${cm(lx)}" dy="-0.2em" font-weight="600">${esc(name)}</tspan><tspan x="${cm(lx)}" dy="1.3em">${room.area.toFixed(1)} m²</tspan></text>`);
  });

  for (const st of level.stairs ?? []) {
    const cs = stairCorners(st), steps = Math.max(3, Math.round(st.rise / 0.18));
    out.push(`<polygon points="${cs.map((p) => `${cm(p[0])},${cm(p[1])}`).join(' ')}" fill="#fff" stroke="#3a3530" stroke-width="2"/>`);
    const L = (t: number, i: number, j: number) => `${cm(cs[i][0] + (cs[j][0] - cs[i][0]) * t)},${cm(cs[i][1] + (cs[j][1] - cs[i][1]) * t)}`;
    for (let k = 1; k < steps; k++) out.push(`<path d="M${L(k / steps, 0, 1)}L${L(k / steps, 3, 2)}" stroke="#a59d93" stroke-width="1"/>`);
    const m = (t: number): Pt => [(cs[0][0] + cs[3][0]) / 2 + ((cs[1][0] + cs[2][0]) / 2 - (cs[0][0] + cs[3][0]) / 2) * t, (cs[0][1] + cs[3][1]) / 2 + ((cs[1][1] + cs[2][1]) / 2 - (cs[0][1] + cs[3][1]) / 2) * t];
    const [a, b] = [m(0.1), m(0.9)];
    out.push(`<path d="M${cm(a[0])},${cm(a[1])}L${cm(b[0])},${cm(b[1])}" stroke="#222" stroke-width="1.5" marker-end="url(#up)"/>`);
  }
  if (level.stairs?.length) out.splice(2, 0, '<defs><marker id="up" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0L10,5L0,10" fill="none" stroke="#222"/></marker></defs>');

  // scale bar and ceiling height
  const sy = maxZ - 30, sx = minX + 30;
  out.push(`<path d="M${sx},${sy}h100" stroke="#222" stroke-width="3"/><path d="M${sx},${sy - 8}v16M${sx + 100},${sy - 8}v16" stroke="#222" stroke-width="2"/>`);
  out.push(`<text x="${sx + 110}" y="${sy}" font-size="${font}" fill="#222" dominant-baseline="middle">1 m · ${esc(levelName(plan, levelIndex))} · walls ${level.height.toFixed(2)} m</text>`);
  out.push('</svg>');
  return out.join('');
}

function norm(x: number, z: number): Pt {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}
