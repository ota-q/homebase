/** Placeholder room shown until the first scan is added. */
const parts: [w: number, h: number, d: number, x: number, y: number, z: number, color: string][] = [
  [4.2, 0.1, 3.6, 0, -0.05, 0, '#a9845c'],
  [4.2, 2.5, 0.1, 0, 1.25, -1.85, '#e8e2d8'],
  [0.1, 2.5, 3.6, -2.15, 1.25, 0, '#d9d2c6'],
  [2, 0.4, 0.85, -0.6, 0.2, -1.3, '#5f7a6b'],
  [2, 0.45, 0.2, -0.6, 0.6, -1.62, '#5f7a6b'],
  [1, 0.05, 0.55, -0.6, 0.4, -0.2, '#7a5638'],
  [0.9, 0.05, 0.5, 1.5, 0.75, -1.5, '#7a5638'],
  [0.05, 0.75, 0.45, 1.1, 0.37, -1.5, '#333333'],
  [0.05, 0.75, 0.45, 1.9, 0.37, -1.5, '#333333'],
];

export function SampleRoom() {
  return (
    <group>
      {parts.map(([w, h, d, x, y, z, color], i) => (
        <mesh key={i} position={[x, y, z]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={color} roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}
