// PLACEHOLDER: replace with final mesh
// Kit piece "portal". Built from boxes and cylinders so the arena reads on screen.
export const KIT_ID = 'portal';
export function build(THREE, opts = {}) {
  const g = new THREE.TorusGeometry(1.6, 0.18, 8, 32); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0xffb35c, emissive: 0x552a00 }));
}
