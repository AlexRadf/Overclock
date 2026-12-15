// PLACEHOLDER: replace with final mesh
// Kit piece "holo_wall". A hard-light holodeck wall: a translucent glowing slab with bright edges.
export const KIT_ID = 'holo_wall';
export function build(THREE, opts = {}) {
  const g = new THREE.BoxGeometry(opts.length ?? 4, opts.height ?? 3, opts.thickness ?? 0.6);
  const accent = opts.accent ?? 0x00d1ff;
  const slab = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0x1d2a3a, emissive: accent, emissiveIntensity: 0.18, transparent: true, opacity: 0.55, depthWrite: false }));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: accent }));
  slab.add(edges);
  return slab;
}
