// PLACEHOLDER: replace with final mesh
// Kit piece "terminal". Built from boxes and cylinders so the arena reads on screen.
export const KIT_ID = 'terminal';
export function build(THREE, opts = {}) {
  const g = new THREE.BoxGeometry(1, 1.4, 0.6); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0x2a3442, emissive: 0x03202a }));
}
