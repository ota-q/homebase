import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { kelvinToRGB } from '../lib/kelvin';
import { sunFor } from '../lib/sun';
import { sunAt, today } from '../lib/site';
import { usePlan } from '../store/usePlan';
import { againstWalls, useNearWalls } from './nearWalls';
import { useView } from '../store/useView';
import { LampFixture, lampOutline } from './LampFixture';
import { AGAINST } from '../lib/furnitureMove';
import { useTool } from '../store/useTool';

const kColor = (k: number) => new THREE.Color().setRGB(...kelvinToRGB(k), THREE.SRGBColorSpace);
// a neutral, cool dark backdrop that lifts a little by day
const NIGHT = new THREE.Color(0x07080a), DAY = new THREE.Color(0x1b1e23);

/** How strongly shiny things reflect the made-up studio room, by how light it is outside. */
export const envDim = (day: number) => 0.1 + 0.9 * Math.max(0, Math.min(1, day));

/**
 * Metal and glass (door handles, rails, chrome, faucets, glass) reflect a made-up bright room, which by itself
 * would make them glow in a dark house. Here every such material in the scene has that reflection turned down
 * with the daylight, whatever it was given (its own strength kept, and taken again if it's changed). Models
 * that already follow the daylight themselves (`userData.ownEnv`) are left as they are.
 */
export function EnvDaylight() {
  const dim = envDim(useDaylight()), scene = useThree((s) => s.scene);
  const last = useRef({ dim: -1, n: 0 });
  useFrame(() => {
    const l = last.current;
    // when the light changes at once; otherwise now and then, for pieces and parts added since
    if (l.dim === dim && ++l.n % 30) return;
    l.dim = dim;
    scene.traverse((o) => {
      const mats = (o as THREE.Mesh).material;
      if (!mats) return;
      for (const m of Array.isArray(mats) ? mats : [mats]) {
        const x = m as THREE.MeshStandardMaterial;
        if (!x.envMap || x.userData.ownEnv) continue;
        // a strength other than the one set here came from the material itself: that's its own
        if (x.userData.envSet !== x.envMapIntensity) x.userData.envBase = x.envMapIntensity;
        x.envMapIntensity = (x.userData.envBase as number) * dim;
        x.userData.envSet = x.envMapIntensity;
      }
    });
  });
  return null;
}

/** How light it is outside, 0 (night) to 1 (midday): what the sky fill and reflections follow. */
export function useDaylight(): number {
  const timeOfDay = useView((s) => s.timeOfDay), sunAzimuth = useView((s) => s.sunAzimuth), site = useView((s) => s.site), date = useView((s) => s.date);
  const planAngle = usePlan((s) => s.plan?.angle ?? 0);
  return (site ? sunAt(site, date ?? today(), timeOfDay, planAngle) : sunFor(timeOfDay, sunAzimuth)).elevation;
}

export function Lighting({ target }: { target: [number, number, number] }) {
  const { timeOfDay, sunAzimuth, lamps, selectedLamp, site, date } = useView();
  const tab = useTool((s) => s.tool);
  const planAngle = usePlan((s) => s.plan?.angle ?? 0);
  // lamps on or against see-through walls fade with them
  const walls = useView((s) => s.walls), near = useNearWalls();
  const sun = site ? sunAt(site, date ?? today(), timeOfDay, planAngle) : sunFor(timeOfDay, sunAzimuth);
  const scene = useThree((s) => s.scene); 
  scene.background = useMemo(() => NIGHT.clone().lerp(DAY, sun.elevation), [sun.elevation]);
  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  sunTarget.position.set(...target);

  return (
    <>
      {/* sky fill: enough that rooms under a roof stay readable when the walls above are cut away */}
      <hemisphereLight args={['#e4e9f0', '#5e5850', 0.3 + sun.elevation * 0.9]} />
      <primitive object={sunTarget} />
      <directionalLight
        position={[target[0] + sun.offset[0], sun.offset[1], target[2] + sun.offset[2]]}
        target={sunTarget}
        intensity={sun.intensity}
        color={kColor(sun.kelvin)}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.001}
        shadow-normalBias={0.03}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-camera-far={60}
      />
      {/* in the Furniture tab a tap on a lamp picks it (and stops there, so the surface behind it isn't tapped too) */}
      <group onClick={(e) => {
        if (tab !== 'furniture' || useTool.getState().lampPlacing || useTool.getState().armed) return;
        let o: THREE.Object3D | null = e.object;
        while (o && !o.userData.lampId) o = o.parent;
        if (!o) return;
        e.stopPropagation();
        useTool.getState().set({ selected: undefined, stair: undefined, item: undefined });
        useView.getState().set({ selectedLamp: o.userData.lampId as string });
      }}>
        {lamps.map((l) => <LampFixture key={l.id} l={l} selected={tab === 'furniture' && l.id === selectedLamp} ghost={walls !== 'solid' && againstWalls(near.facing, near.edges, lampOutline(l), l.position[1], AGAINST)} />)}
      </group>
    </>
  );
}

