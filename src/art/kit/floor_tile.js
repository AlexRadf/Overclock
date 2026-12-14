// PLACEHOLDER: replace with final mesh
// Kit piece "floor_tile". Built from boxes and cylinders so the arena reads on screen.
export const KIT_ID = 'floor_tile';
export function build(THREE, opts = {}) {
  const g = new THREE.PlaneGeometry(opts.size ?? 2, opts.size ?? 2); g.rotateX(-Math.PI / 2); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0x222a33, roughness: 1 }));
}
