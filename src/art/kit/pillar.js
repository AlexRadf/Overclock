// PLACEHOLDER: replace with final mesh
// Kit piece "pillar". Built from boxes and cylinders so the arena reads on screen.
export const KIT_ID = 'pillar';
export function build(THREE, opts = {}) {
  const g = new THREE.CylinderGeometry(opts.radius ?? 0.5, opts.radius ?? 0.5, opts.height ?? 4, 10); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0x596779 }));
}
