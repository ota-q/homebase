import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

/** How much of a wishlist piece shows: enough to judge it in the room, faint enough to read as not bought yet. */
export const WISH_OPACITY = 0.45;
const GOLD = '#ffd45e';
const noHit = () => null;

let sparkleTex: THREE.Texture | null = null;
/** A four-pointed twinkle, white at its heart. */
function sparkle(): THREE.Texture {
  if (sparkleTex) return sparkleTex;
  const S = 64, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  const glow = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(0.18, 'rgba(255,236,170,0.85)'); glow.addColorStop(0.5, 'rgba(255,210,90,0.15)'); glow.addColorStop(1, 'rgba(255,210,90,0)');
  g.fillStyle = glow; g.fillRect(0, 0, S, S);
  // its four points: thin spindles, widest at the middle
  g.fillStyle = 'rgba(255,248,220,0.95)';
  const c = S / 2, L = S * 0.46, w = 3.2;
  g.beginPath();
  g.moveTo(c, c - L); g.quadraticCurveTo(c + w, c, c, c + L); g.quadraticCurveTo(c - w, c, c, c - L);
  g.moveTo(c - L, c); g.quadraticCurveTo(c, c + w, c + L, c); g.quadraticCurveTo(c, c - w, c - L, c);
  g.fill();
  sparkleTex = new THREE.CanvasTexture(cv);
  sparkleTex.colorSpace = THREE.SRGBColorSpace;
  return sparkleTex;
}

let labelTex: THREE.Texture | null = null;
/** The tag: a soft rounded pill that says Wishlist. */
function label(): THREE.Texture {
  if (labelTex) return labelTex;
  const W = 256, H = 72, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(24,20,30,0.86)';
  g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, (H - 4) / 2); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#fff4d6'; g.font = '600 34px "Space Grotesk", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Wishlist', W / 2 + 22, H / 2 + 2);
  labelTex = new THREE.CanvasTexture(cv);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  labelTex.anisotropy = 4;
  return labelTex;
}

let starGeo: THREE.BufferGeometry | null = null;
/** A puffy five-pointed star: extruded with a deep round bevel, like a stuffed one. */
function star(): THREE.BufferGeometry {
  if (starGeo) return starGeo;
  const sh = new THREE.Shape(), R = 0.034, r = 0.016;
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r : R;
    if (i === 0) sh.moveTo(Math.cos(a) * k, Math.sin(a) * k); else sh.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  sh.closePath();
  starGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.011, bevelSize: 0.008, bevelSegments: 8, curveSegments: 4 });
  starGeo.center();
  starGeo.computeVertexNormals();
  return starGeo;
}

/** Points spread along the edges of a box (its top and bottom outlines and its four uprights), each with a phase. */
function edgePoints(min: number[], max: number[], n: number): { at: [number, number, number]; phase: number; size: number }[] {
  const [x0, y0, z0] = min, [x1, y1, z1] = max;
  const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const edges: [number[], number[]][] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    edges.push([[a[0], y0, a[1]], [b[0], y0, b[1]]], [[a[0], y1, a[1]], [b[0], y1, b[1]]], [[a[0], y0, a[1]], [a[0], y1, a[1]]]);
  }
  const len = edges.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])), total = len.reduce((s, l) => s + l, 0) || 1;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: n }, (_, i) => {
    let t = ((i + rnd() * 0.8) / n) * total, e = 0;
    while (e < edges.length - 1 && t > len[e]) { t -= len[e]; e++; }
    const [a, b] = edges[e], k = len[e] ? t / len[e] : 0;
    return { at: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], phase: rnd() * Math.PI * 2, size: 0.6 + rnd() * 0.6 };
  });
}

/**
 * Marks a piece on the wishlist (not bought yet): a gold outline twinkling with sparkles round it, and a tag
 * floating over it with a small puffy star that slowly turns. `min` and `max` are its box, in its own frame.
 */
export function WishMark({ min, max }: { min: number[]; max: number[] }) {
  const pad = 0.015, lo = [min[0] - pad, min[1], min[2] - pad], hi = [max[0] + pad, max[1] + pad, max[2] + pad];
  const span = Math.max(hi[0] - lo[0], hi[2] - lo[2], hi[1] - lo[1]);
  const pts = useMemo(() => edgePoints(lo, hi, Math.round(Math.min(60, Math.max(14, span * 30)))), [lo.join(), hi.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const spark = useMemo(() => new THREE.SpriteMaterial({ map: sparkle(), color: '#fff6dc', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), []);
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  const starRef = useRef<THREE.Mesh>(null);
  const edgeGeo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])), [lo.join(), hi.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const base = Math.min(0.06, Math.max(0.025, span * 0.04));
  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    pts.forEach((p, i) => {
      const s = sprites.current[i];
      if (!s) return;
      // each one flares and fades on its own beat
      const k = Math.max(0, Math.sin(t * 2.2 + p.phase)) ** 3;
      s.scale.setScalar(base * p.size * (0.25 + 0.95 * k));
    });
    if (starRef.current) starRef.current.rotation.y += dt * 0.9;
  });
  const top = hi[1] + 0.1;
  return (
    <group userData={{ noGhost: true }}>
      <lineSegments geometry={edgeGeo} position={[(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]} raycast={noHit}>
        <lineBasicMaterial color={GOLD} transparent opacity={0.75} toneMapped={false} />
      </lineSegments>
      {pts.map((p, i) => <sprite key={i} ref={(s) => { sprites.current[i] = s; }} position={p.at} material={spark} raycast={noHit} />)}
      <Billboard position={[(lo[0] + hi[0]) / 2, top, (lo[2] + hi[2]) / 2]}>
        <mesh raycast={noHit} renderOrder={2}>
          <planeGeometry args={[0.2, 0.056]} />
          <meshBasicMaterial map={label()} transparent depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh ref={starRef} geometry={star()} position={[-0.068, 0.002, 0.02]} raycast={noHit} renderOrder={3}>
          <meshStandardMaterial color={GOLD} emissive="#ffae00" emissiveIntensity={0.55} roughness={0.35} metalness={0.1} />
        </mesh>
      </Billboard>
    </group>
  );
}
