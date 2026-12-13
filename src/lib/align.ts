import type { Vec3 } from './types';

/** Where a scan sits in the world: metres, and yaw in radians (three.js rotation.y). */
export interface Pose { x: number; y: number; z: number; yaw: number }

export interface AlignResult {
  /** The scan's new pose. */
  pose: Pose;
  /** Turn added around the vertical axis, radians. */
  turn: number;
  /** Root-mean-square mismatch of the matched points after aligning, cm. */
  errorCm: number;
}

const mean = (p: Vec3[]): Vec3 => {
  const s = p.reduce((m, v) => ({ x: m.x + v.x, y: m.y + v.y, z: m.z + v.z }), { x: 0, y: 0, z: 0 });
  return { x: s.x / p.length, y: s.y / p.length, z: s.z / p.length };
};

/** Rotate around Y by `a` the way three.js does (Matrix4.makeRotationY). */
export const rotateY = (p: Vec3, a: number): Vec3 => {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: c * p.x + s * p.z, y: p.y, z: -s * p.x + c * p.z };
};

/**
 * Level point-pair alignment. LiDAR scans are already level, so only a yaw plus a move is solved
 * (2D Procrustes on x/z about the centroids; height from the centroid difference). This is more
 * forgiving of slightly-off taps than a full 3D fit.
 *
 * @param a points tapped on the moving scan (world space, current pose)
 * @param b the same spots, same order, on the reference scans (world space)
 * @param pose the moving scan's current pose
 */
export function alignLevel(a: Vec3[], b: Vec3[], pose: Pose): AlignResult {
  if (a.length !== b.length || a.length < 2) throw new Error('alignLevel needs matching lists of at least 2 points');
  const ca = mean(a), cb = mean(b);
  let num = 0, den = 0;
  a.forEach((p, i) => {
    const ax = p.x - ca.x, az = p.z - ca.z, bx = b[i].x - cb.x, bz = b[i].z - cb.z;
    num += ax * bz - az * bx;
    den += ax * bx + az * bz;
  });
  const turn = -Math.atan2(num, den);
  const move = (p: Vec3): Vec3 => {
    const r = rotateY({ x: p.x - ca.x, y: p.y - ca.y, z: p.z - ca.z }, turn);
    return { x: r.x + cb.x, y: r.y + cb.y, z: r.z + cb.z };
  };
  const pos = move(pose);
  let e = 0;
  a.forEach((p, i) => {
    const q = move(p);
    e += (q.x - b[i].x) ** 2 + (q.y - b[i].y) ** 2 + (q.z - b[i].z) ** 2;
  });
  return { pose: { x: pos.x, y: pos.y, z: pos.z, yaw: pose.yaw + turn }, turn, errorCm: Math.sqrt(e / a.length) * 100 };
}

/** How tight an alignment is, for the fit report. */
export const fitQuality = (errorCm: number): 'tight' | 'close' | 'loose' =>
  errorCm < 3 ? 'tight' : errorCm < 8 ? 'close' : 'loose';
