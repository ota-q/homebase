import type * as THREE from 'three';

/** The 3D view's camera, for controls outside the canvas . */
export const cameraRef: { current?: THREE.Camera } = {};

/** The 3D view's orbit controls (what it turns round: `target`), for the on-screen view pad. */
export const controlsRef: { current?: { target: THREE.Vector3; update: () => void } } = {};
