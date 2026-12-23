import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Lamp } from '../db/schema';
import { useTool } from '../store/useTool';
import { useView } from '../store/useView';
import { anchorsOf, BULB_RADIUS, bulbOf, cablePath, sagOf, stringBulbs, stringLightSpots, type Vec } from '../lib/stringLights';

/**
 * String lights: the cable hanging between its anchors, a bulb on a short socket every so often along it, and a few
 * soft lights spread along it standing in for all the bulbs. Picked, its anchors show as handles to drag.
 */
export function StringLights({ l, c, selected }: { l: Lamp; c: THREE.Color; selected: boolean }) {
  const anchors = useMemo(() => anchorsOf(l), [l]);
  const path = useMemo(() => cablePath(anchors, sagOf(l)), [anchors, l]);
  const bulbs = useMemo(() => stringBulbs(l), [l]);
  const spots = useMemo(() => (l.off ? [] : stringLightSpots(l)), [l]);
  const kind = bulbOf(l), r = BULB_RADIUS[kind], socket = kind === 'globe' ? 0.022 : 0.012, on = !l.off;
  const cable = l.cable ?? '#1d1e21';
  const tube = useMemo(() => {
    if (path.length < 2) return null;
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))), Math.min(600, path.length * 3), 0.0028, 5, false);
  }, [path]);
  useLayoutEffect(() => () => tube?.dispose(), [tube]);
  const glass = useRef<THREE.InstancedMesh>(null), sockets = useRef<THREE.InstancedMesh>(null), wires = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    bulbs.forEach((p, i) => {
      glass.current?.setMatrixAt(i, m.makeTranslation(p[0], p[1] - socket - r * 0.9, p[2]));
      sockets.current?.setMatrixAt(i, m.makeTranslation(p[0], p[1] - socket / 2, p[2]));
      wires.current?.setMatrixAt(i, m.makeTranslation(p[0], p[1] - socket - r * 0.9, p[2]));
    });
    for (const x of [glass, sockets, wires]) if (x.current) { x.current.count = bulbs.length; x.current.instanceMatrix.needsUpdate = true; }
  }, [bulbs, r, socket]);
  return (
    <group>
      {tube && <mesh geometry={tube} castShadow><meshStandardMaterial color={cable} roughness={0.6} /></mesh>}
      <instancedMesh ref={sockets} args={[undefined, undefined, Math.max(1, bulbs.length)]} frustumCulled={false}>
        <cylinderGeometry args={[r * 0.45, r * 0.4, socket, 8]} />
        <meshStandardMaterial color={cable} roughness={0.5} />
      </instancedMesh>
      {kind === 'globe' ? (
        <>
          {/* clear glass, and the filament glowing inside it */}
          <instancedMesh ref={glass} args={[undefined, undefined, Math.max(1, bulbs.length)]} frustumCulled={false}>
            <sphereGeometry args={[r, 16, 12]} />
            <meshStandardMaterial color="#fff8ec" transparent opacity={on ? 0.35 : 0.22} roughness={0.05} emissive={c} emissiveIntensity={on ? 0.6 : 0} depthWrite={false} />
          </instancedMesh>
          <instancedMesh ref={wires} args={[undefined, undefined, Math.max(1, bulbs.length)]} frustumCulled={false}>
            <torusGeometry args={[r * 0.32, r * 0.06, 4, 12]} />
            {on ? <meshBasicMaterial color={c.clone().multiplyScalar(2.2)} toneMapped={false} /> : <meshStandardMaterial color="#6d5a44" />}
          </instancedMesh>
        </>
      ) : (
        <instancedMesh ref={glass} args={[undefined, undefined, Math.max(1, bulbs.length)]} frustumCulled={false}>
          <sphereGeometry args={[r, 12, 10]} />
          {on ? <meshBasicMaterial color={c.clone().multiplyScalar(1.6)} toneMapped={false} /> : <meshStandardMaterial color="#f1eee8" roughness={0.6} />}
        </instancedMesh>
      )}
      {spots.map((p, i) => (
        <pointLight key={i} position={[p[0], p[1] - 0.06, p[2]]} color={c} intensity={(l.intensity * Math.min(1.6, bulbs.length * 0.06 + 0.4)) / spots.length} decay={2} distance={4} />
      ))}
      {selected && anchors.map((p, i) => <Anchor key={i} at={p} i={i} />)}
      {/* with one anchor so far, the first bulb shows where it starts */}
      {anchors.length === 1 && !bulbs.length && <mesh position={anchors[0]}><sphereGeometry args={[0.02, 10, 8]} /><meshBasicMaterial color={c} /></mesh>}
    </group>
  );
}

/** An anchor's handle: a small ring-marked ball, held and dragged to move that anchor. */
function Anchor({ at, i }: { at: Vec; i: number }) {
  return (
    <mesh position={at} userData={{ anchor: i }}>
      <sphereGeometry args={[0.03, 14, 10]} />
      <meshBasicMaterial color="#ffb45c" transparent opacity={0.85} depthTest={false} />
    </mesh>
  );
}

// string lights given up on before any anchor was tapped (Done, Escape, another tab) aren't kept
useTool.subscribe((s, prev) => {
  if (!prev.lampPlacing || s.lampPlacing) return;
  const v = useView.getState(), l = v.lamps.find((x) => x.id === v.selectedLamp);
  if (l?.fixture === 'string' && !l.points?.length) v.removeLamp(l.id);
});
