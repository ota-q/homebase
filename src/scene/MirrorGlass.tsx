import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { useThree } from '@react-three/fiber';

/** A mirror's glass is a little grey: what it shows is darker than the room itself. */
const TINT = '#a3a6aa';

/** A flat outline w × h with corners rounded to `r` (r = half the shorter side makes it round). */
function outline(w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4)), x = -w / 2, y = -h / 2, sh = new THREE.Shape();
  sh.moveTo(x + rr, y);
  sh.lineTo(x + w - rr, y); if (rr) sh.quadraticCurveTo(x + w, y, x + w, y + rr);
  sh.lineTo(x + w, y + h - rr); if (rr) sh.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  sh.lineTo(x + rr, y + h); if (rr) sh.quadraticCurveTo(x, y + h, x, y + h - rr);
  sh.lineTo(x, y + rr); if (rr) sh.quadraticCurveTo(x, y, x + rr, y);
  return new THREE.ShapeGeometry(sh, rr > 0.05 ? 32 : 8);
}

/**
 * Mirror glass that really reflects: the room is drawn again from behind the mirror, flipped, onto its face, so
 * the furniture, walls, lamps and light round it show in it (a little darker, as through real mirror glass).
 * Faces +z in its own frame; place it just in front of the mirror's backing.
 */
export function MirrorGlass({ w, h, corner = 0, position, rotation }: { w: number; h: number; corner?: number; position: THREE.Vector3Tuple; rotation?: THREE.Vector3Tuple }) {
  const dpr = useThree((t) => t.viewport.dpr);
  const mirror = useMemo(() => {
    // enough pixels for the mirror's size on screen, within reason
    const k = Math.min(1024, Math.max(256, Math.round(Math.max(w, h) * 700 * Math.min(dpr, 2))));
    const r = new Reflector(outline(w, h, corner), { textureWidth: w >= h ? k : Math.round((k * w) / h), textureHeight: h >= w ? k : Math.round((k * h) / w), color: new THREE.Color(TINT), clipBias: 0.0004 });
    r.raycast = () => {}; // taps go to the piece behind it
    return r;
  }, [w, h, corner, dpr]);
  useEffect(() => () => { mirror.geometry.dispose(); mirror.dispose(); }, [mirror]);
  return <primitive object={mirror} position={position} rotation={rotation ?? [0, 0, 0]} />;
}
