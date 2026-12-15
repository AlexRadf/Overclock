// PLACEHOLDER: replace with final mesh
// Kit piece "robot_arm". A giant industrial arm hanging from a ceiling girder: a mount, a turret, an upper arm,
// a forearm and a glowing gripper. userData.reach(x, y, z) bends the arm (two-bone IK, in the arm's local
// space, the mount at the origin) so the gripper ends at that point.
export const KIT_ID = 'robot_arm';
export function build(THREE, opts = {}) {
  const L1 = opts.upper ?? 20, L2 = opts.fore ?? 20;
  const metal = new THREE.MeshStandardMaterial({ color: opts.color ?? 0x59606b, metalness: 0.55, roughness: 0.45 });
  const trim = new THREE.MeshStandardMaterial({ color: opts.accent ?? 0x00d1ff, emissive: opts.accent ?? 0x00d1ff, emissiveIntensity: 0.9 });
  const g = new THREE.Group();
  const mount = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 3), metal);
  g.add(mount);
  const turret = new THREE.Group();
  turret.position.y = -0.6;
  g.add(turret);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.6, 10), metal);
  hub.position.y = -0.8;
  turret.add(hub);
  const shoulder = new THREE.Group();
  shoulder.position.y = -1.6;
  turret.add(shoulder);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, L1), metal);
  upper.position.z = L1 / 2;
  shoulder.add(upper);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.2, L1 * 0.7), trim);
  stripe.position.set(0, 0.75, L1 / 2);
  shoulder.add(stripe);
  const elbow = new THREE.Group();
  elbow.position.z = L1;
  shoulder.add(elbow);
  elbow.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.6, 10).rotateZ(Math.PI / 2), metal));
  const fore = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1, L2), metal);
  fore.position.z = L2 / 2;
  elbow.add(fore);
  const wrist = new THREE.Group();
  wrist.position.z = L2;
  elbow.add(wrist);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.4, 2.2), trim);
  wrist.add(grip);
  // Two-bone IK: turret yaw toward the target, then shoulder and elbow from the law of cosines.
  g.userData.reach = (x, y, z) => {
    turret.rotation.y = Math.atan2(x, z);
    const r = Math.hypot(x, z);
    const h = y + 1.6 + 0.6;
    const d = Math.max(0.5, Math.min(L1 + L2 - 0.01, Math.hypot(r, h)));
    const a = Math.atan2(h, r) + Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const b = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
    shoulder.rotation.x = -a;
    elbow.rotation.x = Math.PI - b;
    wrist.rotation.x = -(shoulder.rotation.x + elbow.rotation.x); // the gripper stays level
  };
  g.userData.reach(4, -10, 0);
  return g;
}
