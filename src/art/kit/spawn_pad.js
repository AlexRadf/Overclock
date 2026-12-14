// PLACEHOLDER: replace with final mesh
// Kit piece "spawn_pad". Built from boxes and cylinders so the arena reads on screen.
export const KIT_ID = 'spawn_pad';
export function build(THREE, opts = {}) {
  const g = new THREE.CylinderGeometry(1.1, 1.1, 0.1, 20); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0x2b3a4a, emissive: 0x06141e }));
}
