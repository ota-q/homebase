import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { drape, drapeBox, heightBoxes, type Box, type Drape, type ThrowStyle } from '../lib/drape';
import { ikeaPose, posed } from '../lib/pieceLight';
import { useIkeaModel, type IkeaModel } from './ikeaModel';
import { onBack } from './PieceLightRig';
import { fabricColor, furnitureParts, weaveOf, type Furniture } from '../lib/furniture';
import { usePlan } from '../store/usePlan';
import { clothMaps, motifTexture, WEAVE_LOOK } from './fabricTextures';
import { useArt } from './finishTextures';

const solids = new WeakMap<IkeaModel, Map<string, Box[]>>();
/** A 3D model, as drawn at a piece's size, as solids a blanket settles on (its real shape, not a box round it). */
function modelSolids(m: IkeaModel, host: Furniture): Box[] {
  const key = JSON.stringify([host.size, host.shape, host.name]);
  let per = solids.get(m);
  const hit = per?.get(key);
  if (hit) return hit;
  m.root.updateMatrixWorld(true);
  const pose = ikeaPose(host, onBack(m)), tris: number[] = [], v = new THREE.Vector3();
  m.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const pos = mesh.isMesh ? mesh.geometry.getAttribute('position') : undefined;
    if (!pos) return;
    const idx = mesh.geometry.getIndex(), n = idx ? idx.count : pos.count;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mesh.matrixWorld);
      tris.push(...posed([v.x, v.y, v.z], m.size, host.size, pose));
    }
  });
  const boxes = heightBoxes(new Float32Array(tris), host.size);
  if (!per) solids.set(m, (per = new Map()));
  per.set(key, boxes);
  return boxes;
}

/** How a throw blanket has settled: over the piece it lies on, or, with nothing under it, folded on the floor. */
export function useThrowDrape(f: Furniture): { d: Drape; t: number } | null {
  const host = usePlan((s) => (f.shape === 'throw' && f.on ? s.plan?.furniture?.find((x) => x.id === f.on) : undefined));
  // its shape only (not where it stands): a sofa moved across the room drapes the same
  const hostShape = host && JSON.stringify({ ...host, at: 0, angle: 0, level: 0, lift: 0, name: '' });
  // a 3D model under it: the blanket settles on the model's own shape, once it's in
  const m = useIkeaModel(f.shape === 'throw' ? host?.ikea : undefined);
  return useMemo(() => {
    if (f.shape !== 'throw') return null;
    const h = hostShape ? (JSON.parse(hostShape) as Furniture) : undefined;
    if (h?.ikea && m === undefined) return null;
    const style = ((h ? f.variant : 'seat') ?? 'back') as ThrowStyle;
    const under = h ? (h.ikea && m ? modelSolids(m, h) : furnitureParts(h)) : [];
    const d = drape(under, h ? h.size : [f.size[0], 0, f.size[2]], f.size, style, !!f.left, h?.shape === 'bed');
    return { d, t: Math.max(0.003, f.size[1]) * d.layers };
  }, [f.shape, f.variant, f.left, f.size, hostShape, m]);
}

/** The box round a draped throw, in its frame. */
export const throwBox = (x: { d: Drape; t: number }) => drapeBox(x.d, x.t / 2);

/**
 * The cloth as a slab: its top and underside a thickness apart (a folded blanket thicker), edged all round;
 * UVs in metres across the flat cloth, so a weave or pattern keeps its size however it's draped.
 */
function slab(d: Drape, t: number): THREE.BufferGeometry {
  const { nx, nz, pos } = d, n = nx * nz, hx = d.w / (nx - 1), hz = d.l / (nz - 1);
  const P = (i: number, j: number) => new THREE.Vector3(pos[(j * nx + i) * 3], pos[(j * nx + i) * 3 + 1], pos[(j * nx + i) * 3 + 2]);
  // each point's normal, from its neighbours across and along
  const N: THREE.Vector3[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = P(Math.min(nx - 1, i + 1), j).sub(P(Math.max(0, i - 1), j)), b = P(i, Math.min(nz - 1, j + 1)).sub(P(i, Math.max(0, j - 1)));
    const nrm = new THREE.Vector3().crossVectors(b, a).normalize();
    N.push(nrm.y < 0 && Math.abs(nrm.y) > 0.9 ? nrm.negate() : nrm);
  }
  const v: number[] = [], uv: number[] = [], idx: number[] = [];
  const push = (p: THREE.Vector3, u: number, w: number) => { v.push(p.x, p.y, p.z); uv.push(u, w); return v.length / 3 - 1; };
  // top (along the normal) then underside
  for (const s of [1, -1]) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) push(P(i, j).addScaledVector(N[j * nx + i], (s * t) / 2), i * hx, j * hz);
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1;
    idx.push(a, c, b, b, c, e);
    idx.push(n + a, n + b, n + c, n + b, n + e, n + c);
  }
  // the edge all round: rolled, one soft roll for each layer it's folded in (so a folded stack shows its folds)
  const ring: [number, number][] = [];
  for (let i = 0; i < nx; i++) ring.push([i, 0]);
  for (let j = 1; j < nz; j++) ring.push([nx - 1, j]);
  for (let i = nx - 2; i >= 0; i--) ring.push([i, nz - 1]);
  for (let j = nz - 2; j > 0; j--) ring.push([0, j]);
  const layers = Math.max(1, Math.min(8, d.layers)), steps = 4, rows = layers * steps + 1;
  const profile = ring.map(([i, j]) => {
    const k = j * nx + i, top = new THREE.Vector3(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]), bot = new THREE.Vector3(v[(n + k) * 3], v[(n + k) * 3 + 1], v[(n + k) * 3 + 2]);
    const i2 = i === 0 ? 1 : i === nx - 1 ? nx - 2 : i, j2 = j === 0 ? 1 : j === nz - 1 ? nz - 2 : j;
    const out = P(i, j).sub(P(i2, j2)).normalize(), down = bot.clone().sub(top), r = down.length() / (2 * layers);
    const pts: THREE.Vector3[] = [];
    for (let L = 0; L < layers; L++) for (let a = L ? 1 : 0; a <= steps; a++) {
      const th = Math.PI / 2 - (a / steps) * Math.PI, c = top.clone().addScaledVector(down, (L + 0.5) / layers);
      pts.push(c.addScaledVector(down, -Math.sin(th) / (2 * layers)).addScaledVector(out, r * Math.cos(th)));
    }
    return pts;
  });
  const e0 = v.length / 3;
  profile.forEach((pts, r) => pts.forEach((q, a) => push(q, r * 0.05, (a / (rows - 1)) * t)));
  for (let r = 0; r < ring.length; r++) {
    const r2 = (r + 1) % ring.length;
    for (let a = 0; a + 1 < rows; a++) {
      const p0 = e0 + r * rows + a, p1 = e0 + r2 * rows + a;
      idx.push(p0, p0 + 1, p1, p1, p0 + 1, p1 + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Tassels along the blanket's two ends: short twists hanging off the edge, out and down. */
function fringe(d: Drape): THREE.BufferGeometry | null {
  const { nx, nz, pos } = d, parts: THREE.BufferGeometry[] = [];
  const P = (i: number, j: number) => new THREE.Vector3(pos[(j * nx + i) * 3], pos[(j * nx + i) * 3 + 1], pos[(j * nx + i) * 3 + 2]);
  const up = new THREE.Vector3(0, 1, 0);
  for (const [j, j2] of [[0, 1], [nz - 1, nz - 2]]) {
    for (let k = 0; k <= (nx - 1) * 3; k++) {
      // three tassels to every point along the end, in between them too
      const i = Math.min(nx - 2, Math.floor(k / 3)), f = k / 3 - i;
      const p = P(i, j).lerp(P(i + 1, j), f), q = P(i, j2).lerp(P(i + 1, j2), f);
      const out = p.clone().sub(q).normalize(), dir = out.multiplyScalar(0.45).add(new THREE.Vector3(0, -1, 0)).normalize();
      const len = Math.min(0.07, Math.max(0.01, p.y - 0.005));
      const c = new THREE.CylinderGeometry(0.0025, 0.0018, len, 4, 1);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
      c.translate(p.x + (dir.x * len) / 2, p.y + (dir.y * len) / 2, p.z + (dir.z * len) / 2);
      parts.push(c.index ? c.toNonIndexed() : c);
    }
  }
  if (!parts.length) return null;
  const g = mergeGeometries(parts);
  parts.forEach((x) => x.dispose());
  return g;
}

/** A throw blanket, draped: its cloth, in its fabric's colour, weave and pattern (or a picture over all of it). */
export function ThrowModel({ f, drape: dr, selected }: { f: Furniture; drape: { d: Drape; t: number }; selected?: boolean }) {
  const geometry = useMemo(() => slab(dr.d, dr.t), [dr]);
  const tassels = useMemo(() => (f.fringe ? fringe(dr.d) : null), [dr, f.fringe]);
  useEffect(() => () => { geometry.dispose(); tassels?.dispose(); }, [geometry, tassels]);
  const tx = f.fabrics?.throw, base = fabricColor(f, 'throw'), weave = weaveOf(f, { fabric: 'throw' }) ?? 'cotton', L = WEAVE_LOOK[weave];
  const cloth = useMemo(() => clothMaps(L.cloth, [L.per, L.per]), [L]);
  const motif = tx?.motif && tx.motif !== 'plain' ? tx.motif : undefined;
  const pattern = useMemo(() => (motif ? motifTexture(motif, base, tx?.ink ?? '#2b2d31') : null), [motif, base, tx?.ink]);
  const art = useArt(tx?.image || undefined);
  // a picture is printed over the whole blanket once (its UVs run in metres)
  const print = useMemo(() => {
    if (!art) return null;
    const c = art.clone();
    c.wrapS = c.wrapT = THREE.ClampToEdgeWrapping;
    c.repeat.set(1 / dr.d.w, 1 / dr.d.l);
    c.needsUpdate = true;
    return c;
  }, [art, dr]);
  const params = {
    color: print || pattern ? '#ffffff' : base, map: print ?? pattern ?? cloth.map, bumpMap: cloth.bump, bumpScale: L.bump, roughness: L.roughness,
    side: THREE.DoubleSide, emissive: selected ? '#ffb45c' : '#000000', emissiveIntensity: selected ? 0.35 : 0,
    ...(L.opacity < 1 ? { transparent: true, opacity: L.opacity, depthWrite: false } : {}),
  };
  const key = `${print?.uuid ?? ''}|${pattern?.uuid ?? ''}|${weave}`;
  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow dispose={null}>
        {L.sheen ? <meshPhysicalMaterial key={key} {...params} sheen={1} sheenRoughness={0.55} sheenColor="#ffffff" /> : <meshStandardMaterial key={key} {...params} />}
      </mesh>
      {tassels && (
        <mesh geometry={tassels} castShadow dispose={null}>
          <meshStandardMaterial color={motif ? tx?.ink ?? base : base} roughness={0.95} emissive={params.emissive} emissiveIntensity={params.emissiveIntensity} />
        </mesh>
      )}
    </>
  );
}
