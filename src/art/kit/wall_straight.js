// PLACEHOLDER: replace with final mesh
// Kit piece "wall_straight". Built from boxes and cylinders so the arena reads on screen.
export const KIT_ID = 'wall_straight';
export function build(THREE, opts = {}) {
  const g = new THREE.BoxGeometry(opts.length ?? 4, opts.height ?? 3, opts.thickness ?? 0.6); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0x3b4656, roughness: 0.8 }));
}
