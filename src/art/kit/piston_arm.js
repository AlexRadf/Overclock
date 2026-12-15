// PLACEHOLDER: replace with final mesh
// Kit piece "piston_arm". A telescoping piston hanging from a gantry: a carriage, an outer sleeve, an inner
// ram and a glowing claw. Set userData.extend(0..1) to drive the ram down; length is the full reach.
export const KIT_ID = 'piston_arm';
export function build(THREE, opts = {}) {
  const reach = opts.length ?? 12;
  const metal = new THREE.MeshStandardMaterial({ color: opts.color ?? 0x59606b, metalness: 0.6, roughness: 0.4 });
  const glow = new THREE.MeshStandardMaterial({ color: opts.accent ?? 0x00d1ff, emissive: opts.accent ?? 0x00d1ff, emissiveIntensity: 0.9 });
  const g = new THREE.Group();
  const carriage = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1.4), metal);
  g.add(carriage);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, reach * 0.45, 10), metal);
  sleeve.position.y = -reach * 0.225 - 0.4;
  g.add(sleeve);
  const ram = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, reach * 0.55, 10), metal);
  rod.position.y = -reach * 0.275;
  ram.add(rod);
  const claw = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 0.5, 8), glow);
  claw.position.y = -reach * 0.55 - 0.25;
  ram.add(claw);
  ram.position.y = -0.4;
  g.add(ram);
  g.userData.extend = (k) => { ram.position.y = -0.4 - Math.max(0, Math.min(1, k)) * reach * 0.45; };
  g.userData.extend(0);
  return g;
}
