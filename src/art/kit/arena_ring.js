// PLACEHOLDER: replace with final mesh
// Kit piece "arena_ring". Built from boxes and cylinders so the arena reads on screen.
export const KIT_ID = 'arena_ring';
export function build(THREE, opts = {}) {
  const g = new THREE.TorusGeometry(opts.radius ?? 30, 0.25, 6, 64); g.rotateX(Math.PI / 2); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0x00d1ff, emissive: 0x003a4a }));
}
