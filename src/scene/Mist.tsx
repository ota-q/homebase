import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

/** A soft round puff, shared by every mist. */
let puff: THREE.Texture | null = null;
function puffTexture() {
  if (puff) return puff;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!, grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  puff = new THREE.CanvasTexture(cv);
  puff.colorSpace = THREE.SRGBColorSpace;
  return puff;
}

const N = 16;
const noHit = () => null;

/**
 * A humidifier's mist: soft puffs rising from `at`, spreading and drifting as they climb, then fading away.
 * Each puff loops on its own phase, so the plume never pulses all at once.
 */
export function Mist({ at, tint }: { at: [number, number, number]; tint?: string }) {
  const group = useRef<THREE.Group>(null);
  const puffs = useMemo(() => Array.from({ length: N }, (_, k) => ({
    phase: k / N,
    swirl: (k * 2.399) % (Math.PI * 2),
    material: new THREE.SpriteMaterial({ map: puffTexture(), color: '#f4f7fa', transparent: true, depthWrite: false, opacity: 0 }),
  })), []);
  // lit from below by a night light, the mist takes on a little of its colour
  useMemo(() => { const c = new THREE.Color('#f4f7fa'); if (tint) c.lerp(new THREE.Color(tint), 0.3); puffs.forEach((p) => p.material.color.copy(c)); }, [tint, puffs]);
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const t0 = clock.elapsedTime * 0.28;
    g.children.forEach((o, k) => {
      const p = puffs[k], t = (t0 + p.phase) % 1;
      const drift = 0.05 * t;
      o.position.set(Math.cos(p.swirl + t * 2.5) * drift, t * 0.5, Math.sin(p.swirl + t * 2.5) * drift);
      o.scale.setScalar(0.04 + t * 0.22);
      p.material.opacity = 0.32 * Math.sin(Math.PI * t) * (1 - t * 0.4);
    });
  });
  return (
    <group ref={group} position={at}>
      {puffs.map((p, k) => <sprite key={k} material={p.material} raycast={noHit} renderOrder={10} />)}
    </group>
  );
}
