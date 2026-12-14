// PLACEHOLDER: replace with final mesh
// Kit piece "dungeon_gate". Built from boxes and cylinders so the arena reads on screen.
export const KIT_ID = 'dungeon_gate';
export function build(THREE, opts = {}) {
  const g = new THREE.BoxGeometry(opts.width ?? 6, opts.height ?? 4, 0.5); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0x402020 }));
}
