import { useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { kelvinToRGB } from '../lib/kelvin';
import { sunFor } from '../lib/sun';
import { sunAt, today } from '../lib/site';
import { usePlan } from '../store/usePlan';
import { useView } from '../store/useView';

const kColor = (k: number) => new THREE.Color().setRGB(...kelvinToRGB(k), THREE.SRGBColorSpace);
// a neutral, cool dark backdrop that lifts a little by day
const NIGHT = new THREE.Color(0x07080a), DAY = new THREE.Color(0x1b1e23);

export function Lighting({ target }: { target: [number, number, number] }) {
  const { timeOfDay, sunAzimuth, lamps, selectedLamp, site, date } = useView();
  const planAngle = usePlan((s) => s.plan?.angle ?? 0);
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
      {lamps.map((l) => {
        const c = kColor(l.kelvin);
        return (
          <pointLight
            key={l.id + l.castShadow}
            position={l.position}
            intensity={l.intensity}
            color={c}
            decay={2}
            castShadow={l.castShadow}
            shadow-bias={-0.003}
            shadow-normalBias={0.03}
          >
            <mesh>
              <sphereGeometry args={[l.id === selectedLamp ? 0.09 : 0.07, 16, 12]} />
              <meshBasicMaterial color={c} />
            </mesh>
          </pointLight>
        );
      })}
    </>
  );
}
