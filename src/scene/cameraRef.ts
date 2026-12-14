import type * as THREE from 'three';

/** The 3D view's camera, for controls outside the canvas . */
export const cameraRef: { current?: THREE.Camera } = {};
