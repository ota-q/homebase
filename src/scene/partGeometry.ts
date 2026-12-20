import * as THREE from 'three';

/**
 * Shared, cached geometry for furniture parts beyond boxes, cylinders and balls: plates (with an
 * optional hole), lathes (a profile spun round a circle or a rounded square) and arcs of a tube.
 */
const cache = new Map<string, THREE.BufferGeometry>();
const keep = (key: string, make: () => THREE.BufferGeometry) => {
  let g = cache.get(key);
  if (!g) { g = make(); cache.set(key, g); }
  return g;
};

/** A point on a superellipse of "radius" 1: n = 2 is a circle, larger n squarer (a rounded square). */
export function squircle(t: number, n: number): [number, number] {
  const c = Math.cos(t), s = Math.sin(t), e = 2 / n;
  return [Math.sign(c) * Math.abs(c) ** e, Math.sign(s) * Math.abs(s) ** e];
}

/** The outline of a superellipse, half-sizes hw × hh, centred on (cx, cy). */
function squirclePath(path: THREE.Path, hw: number, hh: number, n: number, cx = 0, cy = 0, steps = 64) {
  for (let k = 0; k <= steps; k++) {
    const [x, y] = squircle((k / steps) * Math.PI * 2, n);
    if (k === 0) path.moveTo(cx + x * hw, cy + y * hh);
    else path.lineTo(cx + x * hw, cy + y * hh);
  }
}

/**
 * A flat slab, w × h × depth, corners rounded to radius r, centred and facing +z; UVs run 0..1 over its face.
 * `hole`: a superellipse cut through it, [half-width, half-height, squareness], centred at `holeAt`.
 */
export function plateGeometry(w: number, h: number, depth: number, r: number, hole?: [number, number, number], holeAt: [number, number] = [0, 0]) {
  const key = ['plate', w, h, depth, r, ...(hole ?? []), ...(hole ? holeAt : [])].map((v) => (typeof v === 'number' ? v.toFixed(4) : v)).join('|');
  return keep(key, () => {
    const rr = Math.max(0, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4)), x = -w / 2, y = -h / 2, sh = new THREE.Shape();
    sh.moveTo(x + rr, y);
    sh.lineTo(x + w - rr, y); if (rr) sh.quadraticCurveTo(x + w, y, x + w, y + rr);
    sh.lineTo(x + w, y + h - rr); if (rr) sh.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    sh.lineTo(x + rr, y + h); if (rr) sh.quadraticCurveTo(x, y + h, x, y + h - rr);
    sh.lineTo(x, y + rr); if (rr) sh.quadraticCurveTo(x, y, x + rr, y);
    if (hole) {
      const p = new THREE.Path();
      squirclePath(p, hole[0], hole[1], hole[2], holeAt[0], holeAt[1]);
      sh.holes.push(p);
    }
    // a round plate wants a smooth edge: quadratic corners are close enough with enough segments
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: rr > 0.05 ? 24 : 8 });
    g.translate(0, 0, -depth / 2);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
    uv.needsUpdate = true;
    return g;
  });
}

/**
 * A flat slab cut to an outline (a sign's triangle, an arrow), `depth` thick, centred in depth and facing +z; the
 * outline is [x, y] in metres round the part's centre. `holes` are round holes through it, [x, y, radius]. UVs run
 * 0..1 over the outline's box.
 */
export function outlineGeometry(outline: [number, number][], depth: number, holes: [number, number, number][] = []) {
  const key = 'outline|' + depth.toFixed(4) + '|' + outline.map((p) => p.map((v) => v.toFixed(4)).join(',')).join(';') + '|' + holes.map((p) => p.map((v) => v.toFixed(4)).join(',')).join(';');
  return keep(key, () => {
    // counter-clockwise, so the holes (drawn clockwise) cut through
    const pts = outline.map(([x, y]) => new THREE.Vector2(x, y));
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const sh = new THREE.Shape(pts);
    for (const [hx, hy, r] of holes) {
      const p = new THREE.Path();
      p.absarc(hx, hy, r, 0, Math.PI * 2, true);
      sh.holes.push(p);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 16 });
    g.translate(0, 0, -depth / 2);
    const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1;
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - x0) / w, (pos.getY(i) - y0) / h);
    uv.needsUpdate = true;
    return g;
  });
}

/**
 * A profile spun round the vertical: `profile` is [radius 0..1, height 0..1] from the bottom up (it may
 * come back down, for a wall with an inside), round a superellipse of squareness `n`. The result spans
 * −0.5..0.5 in y and −1..1 across, so the part's scale is [half-width, height, half-depth].
 */
export function latheGeometry(profile: [number, number][], n = 2, steps = 48, plush = false) {
  if (plush) {
    steps = Math.max(steps, 96);
    // a smooth profile: more rows between the given points (Catmull-Rom), so the puffed shape doesn't facet
    const P = profile, out: [number, number][] = [];
    for (let i = 0; i + 1 < P.length; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < 4; k++) {
        const t = k / 4, t2 = t * t, t3 = t2 * t;
        const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([Math.max(0, f(p0[0], p1[0], p2[0], p3[0])), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    out.push(P[P.length - 1]);
    profile = out;
  }
  const key = 'lathe|' + n + '|' + steps + '|' + (plush ? 'p|' : '') + profile.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(';');
  return keep(key, () => {
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    const ring = Array.from({ length: steps }, (_, k) => squircle((k / steps) * Math.PI * 2, n));
    profile.forEach(([r, y], j) => {
      ring.forEach(([cx, cz], k) => {
        if (plush) {
          // a pillow: corners pinched thin and drawn in a little, the filling puffed unevenly, a soft dip in the middle,
          // and shallow creases running in from the corners
          const t = (k / steps) * Math.PI * 2, corner = Math.abs(Math.sin(2 * t)), rim = Math.min(1, r);
          const crease = 0.5 + 0.5 * Math.cos(8 * t);
          const rr = r * (1 - 0.05 * corner ** 3 * rim + 0.012 * Math.sin(3 * t + 1.1) * rim);
          const half = (y - 0.5) * (1 - 0.42 * corner ** 2 * rim ** 2) * (1 + 0.07 * Math.sin(2 * t + 0.7) + 0.04 * Math.sin(5 * t + 2)) * (1 - 0.1 * (1 - rim) ** 2) * (1 - 0.05 * crease * corner * rim * (1 - rim) * 4);
          pos.push(cx * rr, half, cz * rr);
        } else pos.push(cx * r, y - 0.5, cz * r);
        // a pillow's cloth is laid flat over it: its UVs run across the face (in units of the part's half-size, 0..1 edge to edge)
        if (plush) { uv.push((cx * r + 1) / 2, (1 - cz * r) / 2); return; }
        uv.push(k / steps, j / Math.max(1, profile.length - 1));
      });
    });
    for (let j = 0; j + 1 < profile.length; j++) {
      for (let k = 0; k < steps; k++) {
        const a = j * steps + k, b = j * steps + ((k + 1) % steps), c = a + steps, d = b + steps;
        index.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  });
}

/** An arc of a tube: radius R, tube radius `tube`, through `arc` radians, in the x/y plane from +x round to +y. */
export function torusGeometry(R: number, tube: number, arc: number) {
  return keep(['torus', R, tube, arc].map((v) => (typeof v === 'number' ? v.toFixed(4) : v)).join('|'), () => new THREE.TorusGeometry(R, tube, 10, Math.max(8, Math.round(24 * (arc / Math.PI))), arc));
}


/**
 * Cloth hanging down: a box w × h × d (thin across `thin`) whose sheet ripples in soft vertical folds, deeper and a
 * little flared towards the hem, with a slight sway. `phase` varies the folds from one piece to the next. UVs run
 * 0..1 over each face, so a garment's seams and hem or a towel's bands sit where they belong.
 */
export function drapeGeometry(w: number, h: number, d: number, thin: 'x' | 'z', phase: number) {
  const key = ['drape', w, h, d, thin, phase].map((v) => (typeof v === 'number' ? v.toFixed(3) : v)).join('|');
  return keep(key, () => {
    const across = thin === 'x' ? d : w, segA = Math.max(8, Math.round(across / 0.012)), segY = Math.max(6, Math.round(h / 0.03));
    const g = new THREE.BoxGeometry(w, h, d, thin === 'z' ? segA : 1, segY, thin === 'x' ? segA : 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const fall = (h / 2 - y) / h; // 0 at the top, 1 at the hem
      const a = thin === 'x' ? z : x, amp = 0.0035 + 0.01 * fall * fall;
      const wave = Math.sin((a / 0.15) * Math.PI * 2 + phase) * 0.7 + Math.sin((a / 0.062) * Math.PI * 2 + phase * 2.3) * 0.3;
      const off = amp * wave + 0.004 * Math.sin(phase + fall * 2) * fall;
      const flare = 1 + 0.06 * fall * fall;
      if (thin === 'x') pos.setXYZ(i, x + off, y, z * flare);
      else pos.setXYZ(i, x * flare, y, z + off);
    }
    g.computeVertexNormals();
    return g;
  });
}
