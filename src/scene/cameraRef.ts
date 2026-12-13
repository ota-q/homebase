import type * as THREE from 'three';

/** The 3D view's camera, for controls outside the canvas (the fine-tune arrows move relative to it). */
export const cameraRef: { current?: THREE.Camera } = {};
