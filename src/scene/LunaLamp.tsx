import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Lamp, LunaMode } from '../db/schema';
import { LUNA_SIZE, lunaColors, lunaMode } from '../lib/lamps';
import { levelAt } from '../lib/planEdit';
import { usePlan } from '../store/usePlan';

/** A rounded rectangle, w × h, centred on the origin. */
function rounded(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

const D = LUNA_SIZE[2], BEVEL = 0.006, RIM = 0.012;
const geoms = new Map<string, { body: THREE.BufferGeometry; face: THREE.BufferGeometry }>();
/**
 * A pill-shaped panel w × h: its white body, a slim rim with its edges rounded over, and its frosted face inset in
 * the rim, the picture stretched over it (so a gradient runs top to bottom whichever way it hangs).
 */
function lunaGeometry(w: number, h: number) {
  const key = `${w}x${h}`, hit = geoms.get(key);
  if (hit) return hit;
  const r = Math.min(w, h) / 2;
  const body = new THREE.ExtrudeGeometry(rounded(w - 2 * BEVEL, h - 2 * BEVEL, r - BEVEL), { depth: D - 2 * BEVEL, bevelEnabled: true, bevelSize: BEVEL, bevelThickness: BEVEL, bevelSegments: 4, curveSegments: 24 });
  body.translate(0, 0, -(D - 2 * BEVEL) / 2);
  const fw = w - 2 * RIM, fh = h - 2 * RIM, face = new THREE.ShapeGeometry(rounded(fw, fh, Math.min(fw, fh) / 2 - 0.0005), 24), p = face.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / fw + 0.5; uv[i * 2 + 1] = p.getY(i) / fh + 0.5; }
  face.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const g = { body, face };
  geoms.set(key, g);
  return g;
}

let halo: THREE.Texture | null = null;
/** A soft round glow, white in the middle and fading out, tinted by the light it's drawn in. */
function haloTexture() {
  if (halo) return halo;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d')!, rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.45, 'rgba(255,255,255,0.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  halo = new THREE.CanvasTexture(cv);
  return halo;
}

const CW = 60, CH = 72;
const wave = (t: number, k: number) => 0.5 + 0.28 * Math.sin(t * 5.3 + k * 1.7) + 0.22 * Math.sin(t * 8.9 + k * 0.63);

/** Paints the face for a moment `t` (s): one colour, a gradient top to bottom, drifting clouds, or flames. */
export function paintLuna(g: CanvasRenderingContext2D, mode: LunaMode, cols: [string, string, string], t: number) {
  g.globalCompositeOperation = 'source-over';
  if (mode === 'colour') {
    g.fillStyle = cols[0]; g.fillRect(0, 0, CW, CH);
    const r = g.createRadialGradient(CW / 2, CH / 2, 0, CW / 2, CH / 2, CH * 0.6);
    r.addColorStop(0, 'rgba(255,255,255,0.22)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, CW, CH);
  } else if (mode === 'gradient') {
    const l = g.createLinearGradient(0, 0, 0, CH);
    l.addColorStop(0.05, cols[0]); l.addColorStop(0.5, cols[1]); l.addColorStop(0.95, cols[2]);
    g.fillStyle = l; g.fillRect(0, 0, CW, CH);
  } else if (mode === 'cloud') {
    // soft blobs of the three colours drifting slowly over each other
    g.fillStyle = cols[1]; g.fillRect(0, 0, CW, CH);
    for (let i = 0; i < 7; i++) {
      const c = new THREE.Color(cols[i % 3]), s = 0.11 + i * 0.023;
      const x = CW * (0.5 + 0.48 * Math.sin(t * s + i * 2.1)), y = CH * (0.5 + 0.46 * Math.cos(t * s * 0.8 + i * 1.3)), r = CW * (0.42 + 0.12 * Math.sin(t * 0.2 + i));
      const rg = g.createRadialGradient(x, y, 0, x, y, r), rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
      rg.addColorStop(0, `rgba(${rgb},0.85)`); rg.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = rg; g.fillRect(0, 0, CW, CH);
    }
  } else {
    // embers glowing at the foot, dark above, and tongues of flame licking up and flickering
    const l = g.createLinearGradient(0, CH, 0, 0);
    l.addColorStop(0, cols[2]); l.addColorStop(0.45, '#3a0700'); l.addColorStop(1, '#0d0200');
    g.fillStyle = l; g.fillRect(0, 0, CW, CH);
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 9; k++) {
      const x = ((k + 0.5) / 9) * CW + Math.sin(t * 3.1 + k) * 2.5, h = CH * (0.3 + 0.45 * wave(t, k)), w = CW * 0.16;
      const fl = g.createRadialGradient(x, CH, 0, x, CH, h);
      fl.addColorStop(0, cols[0]); fl.addColorStop(0.35, cols[1]); fl.addColorStop(0.8, 'rgba(200,30,5,0.25)'); fl.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(x, CH); g.scale(w / h, 1); g.translate(-x, -CH);
      g.fillStyle = fl; g.fillRect(x - h, CH - h, 2 * h, h);
      g.restore();
    }
  }
}

/**
 * A LIFX Luna: a pill-shaped panel fixed flat to a wall, upright or across, with a slim white rim round a frosted
 * face that shows one colour, a gradient (top to bottom), drifting clouds or a fire. It glows on the wall round it,
 * lights the room in the face's colours (the top's from above, the bottom's from below; a fire flickers), and its
 * white cord hangs straight down to the floor.
 */
export function LunaLamp({ l, white, selected }: { l: Lamp; white: string; selected: boolean }) {
  const plan = usePlan((s) => s.plan);
  const mode = lunaMode(l), cols = lunaColors(l, white);
  const [w, h] = l.across ? [LUNA_SIZE[1], LUNA_SIZE[0]] : [LUNA_SIZE[0], LUNA_SIZE[1]], { body, face } = lunaGeometry(w, h);
  const canvas = useMemo(() => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return c; }, []);
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; return t; }, [canvas]);
  useEffect(() => () => tex.dispose(), [tex]);
  const top = useRef<THREE.PointLight>(null), low = useRef<THREE.PointLight>(null), last = useRef(-1);
  const moving = mode === 'cloud' || mode === 'fire', key = mode + cols.join();
  // a still face is painted once; clouds and fire about 15 times a second
  useEffect(() => { paintLuna(canvas.getContext('2d')!, mode, cols, 0); tex.needsUpdate = true; last.current = 0; }, [key]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (mode === 'fire' && top.current && low.current) {
      const f = 0.8 + 0.2 * wave(t * 1.4, 3);
      top.current.intensity = l.intensity * 0.35 * f; low.current.intensity = l.intensity * 0.65 * f;
    }
    if (!moving || t - last.current < 1 / 15) return;
    last.current = t;
    paintLuna(canvas.getContext('2d')!, mode, cols, t);
    tex.needsUpdate = true;
  });
  const fire = mode === 'fire', mid = new THREE.Color(cols[1]);
  // the cord, from under the panel down to the floor
  const floorY = plan ? plan.levels[levelAt(plan, l.position[1] - 0.3)]?.y ?? 0 : 0, cord = Math.max(0, l.position[1] - h / 2 - floorY);
  return (
    <group position={l.position} rotation={[0, l.yaw ?? 0, 0]}>
      <mesh geometry={body} castShadow receiveShadow>
        <meshStandardMaterial color="#f4f3ef" roughness={0.45} emissive={mid} emissiveIntensity={0.12} />
      </mesh>
      <mesh geometry={face} position={[0, 0, D / 2 + 0.0015]}>
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {/* its glow on the wall behind, spilling out round the panel */}
      <mesh position={[0, 0, -D / 2 - 0.0005]} raycast={() => null} renderOrder={2}>
        <planeGeometry args={[w * 2.4, h * 1.9]} />
        <meshBasicMaterial map={haloTexture()} color={mid} transparent opacity={Math.min(0.9, 0.35 + l.intensity * 0.08)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {cord > 0.02 && (
        <mesh position={[0, -h / 2 - cord / 2, -D / 2 + 0.008]}><cylinderGeometry args={[0.0022, 0.0022, cord, 6]} /><meshStandardMaterial color="#efefec" roughness={0.6} /></mesh>
      )}
      {/* its light, out of the face: the top colour from high up, the bottom's from low down */}
      <pointLight ref={top} position={[0, h * 0.25, D / 2 + 0.08]} intensity={l.intensity * (fire ? 0.35 : 0.5)} color={cols[0]} decay={2} castShadow={false} userData={{ wantsShadow: l.castShadow }} shadow-bias={-0.003} shadow-normalBias={0.03} />
      <pointLight ref={low} position={[0, -h * 0.25, D / 2 + 0.08]} intensity={l.intensity * (fire ? 0.65 : 0.5)} color={cols[2]} decay={2} />
      {selected && <mesh position={[0, 0, D / 2 + 0.02]}><ringGeometry args={[0.2, 0.22, 32]} /><meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} transparent opacity={0.7} /></mesh>}
    </group>
  );
}
