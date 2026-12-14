// PLACEHOLDER: replace with final mesh
// Kit piece "flag_base". Built from boxes and cylinders so the arena reads on screen.
export const KIT_ID = 'flag_base';
export function build(THREE, opts = {}) {
  const g = new THREE.CylinderGeometry(1.5, 1.5, 0.3, 16); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0xffffff }));
}
