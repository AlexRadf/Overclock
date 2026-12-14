// PLACEHOLDER: replace with final mesh
// Kit piece "control_point". Built from boxes and cylinders so the arena reads on screen.
export const KIT_ID = 'control_point';
export function build(THREE, opts = {}) {
  const g = new THREE.CylinderGeometry(opts.radius ?? 4.5, opts.radius ?? 4.5, 0.15, 32); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0x888888, transparent: true, opacity: 0.45 }));
}
