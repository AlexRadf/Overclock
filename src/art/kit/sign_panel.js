// PLACEHOLDER: replace with final mesh
// Kit piece "sign_panel". Built from boxes and cylinders so the arena reads on screen.
export const KIT_ID = 'sign_panel';
export function build(THREE, opts = {}) {
  const g = new THREE.BoxGeometry(opts.width ?? 3, opts.height ?? 1.6, 0.1); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0x1c2630, emissive: 0x0a2230 }));
}
