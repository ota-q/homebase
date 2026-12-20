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
 * A profile spun round the vertical: `profile` is [radius 0..1, height 0..1] from the bottom up (it may
 * come back down, for a wall with an inside), round a superellipse of squareness `n`. The result spans
 * −0.5..0.5 in y and −1..1 across, so the part's scale is [half-width, height, half-depth].
 */
export function latheGeometry(profile: [number, number][], n = 2, steps = 48) {
  const key = 'lathe|' + n + '|' + steps + '|' + profile.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(';');
  return keep(key, () => {
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    const ring = Array.from({ length: steps }, (_, k) => squircle((k / steps) * Math.PI * 2, n));
    profile.forEach(([r, y], j) => {
      ring.forEach(([cx, cz], k) => {
        pos.push(cx * r, y - 0.5, cz * r);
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
