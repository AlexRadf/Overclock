// PLACEHOLDER: replace with final mesh
// Kit piece "crowd_stand". Tiered tournament seating with a holo crowd. The crowd is one instanced mesh
// (returned as userData.crowd) so the scene can make it bob; userData.base keeps each seat's resting height.
export const KIT_ID = 'crowd_stand';
export function build(THREE, opts = {}) {
  const length = opts.length ?? 20, tiers = opts.tiers ?? 3;
  const colors = opts.crowd ?? [0x4aa3ff, 0xff6b4a, 0xffd166];
  const g = new THREE.Group();
  const standMat = new THREE.MeshStandardMaterial({ color: opts.color ?? 0x141c28, roughness: 0.9 });
  for (let t = 0; t < tiers; t++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(length, 1 + t * 1.2, 1.6), standMat);
    step.position.set(0, (1 + t * 1.2) / 2, t * 1.6);
    g.add(step);
  }
  const perTier = Math.max(1, Math.floor(length / 1.1));
  const n = perTier * tiers;
  // opts.figure: a final crowd figure's geometry (assets/models/kit/crowd_figure.glb), standing on y = 0.
  const lift = opts.figure ? 0 : 0.45;
  const crowd = new THREE.InstancedMesh(opts.figure ?? new THREE.CapsuleGeometry(0.22, 0.35, 2, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, emissiveIntensity: 0.35 }), n);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  const base = [];
  let k = 0;
  for (let t = 0; t < tiers; t++) {
    for (let i = 0; i < perTier; i++) {
      const x = -length / 2 + 0.55 + i * 1.1, y = 1 + t * 1.2 + lift, z = t * 1.6;
      m.makeTranslation(x, y, z);
      crowd.setMatrixAt(k, m);
      crowd.setColorAt(k, c.setHex(colors[(i * 7 + t * 3) % colors.length]));
      base.push({ x, y, z, phase: (i * 1.7 + t * 2.3) % (Math.PI * 2) });
      k++;
    }
  }
  crowd.material.emissive = new THREE.Color(0xffffff);
  g.add(crowd);
  g.userData.crowd = crowd;
  g.userData.base = base;
  return g;
}
