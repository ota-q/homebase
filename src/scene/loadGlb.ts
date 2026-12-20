import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader, DRACO_GLTF_CONFIG } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';

// Fast tapping on big scan meshes: raycasts use a BVH instead of testing every triangle.
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree as unknown as THREE.BufferGeometry['computeBoundsTree'];
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

// three bundles the Draco decoder with the app (no CDN), so compressed scans also load offline.
const draco = new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG);
export const loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);

/** Parse a GLB and prepare it for the planner: lit materials, shadows, BVH for raycasting. */
export async function parseGlb(buf: ArrayBuffer): Promise<THREE.Group> {
  const gltf = await loader.parseAsync(buf, '');
  gltf.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    g.computeBoundsTree();
    // Scan apps often export unlit materials; swap for a lit one so lamps and the sun show up.
    const src = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.MeshStandardMaterial;
    o.material = new THREE.MeshStandardMaterial({
      map: src.map ?? null,
      color: src.color ?? new THREE.Color(0xffffff),
      vertexColors: src.vertexColors,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    o.castShadow = o.receiveShadow = true;
  });
  return gltf.scene;
}

/** A scan mesh's own geometry, before trimming to the plan. */
export const fullGeometry = (m: THREE.Mesh) => (m.userData.full as THREE.BufferGeometry | undefined) ?? (m.geometry as THREE.BufferGeometry);

export function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    (o.geometry as THREE.BufferGeometry).disposeBoundsTree?.();
    o.geometry.dispose();
    const full = o.userData.full as THREE.BufferGeometry | undefined;
    if (full) { full.disposeBoundsTree?.(); full.dispose(); }
    const m = o.material as THREE.MeshStandardMaterial;
    m.map?.dispose();
    m.dispose();
  });
}

/** Turn 90° steps around X, then centre on x/z with the floor at y = 0. Returns the size in metres. */
export function fitToFloor(model: THREE.Object3D, inner: THREE.Object3D, tilt: number): THREE.Vector3 {
  model.rotation.set((tilt * Math.PI) / 2, 0, 0);
  inner.position.set(0, 0, 0);
  inner.updateMatrixWorld(true);
  // measure in the inner group's frame, ignoring the outer alignment
  const box = new THREE.Box3();
  model.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.computeBoundingBox();
      const m = new THREE.Matrix4();
      for (let p: THREE.Object3D | null = o; p && p !== inner; p = p.parent) m.premultiply(p.matrix);
      box.union(o.geometry.boundingBox!.clone().applyMatrix4(m));
    }
  });
  const c = box.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, -box.min.y, -c.z);
  return box.getSize(new THREE.Vector3());
}
