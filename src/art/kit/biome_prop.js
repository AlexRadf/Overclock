// PLACEHOLDER: replace with final mesh
// Kit piece "biome_prop". Scenery for a biome, built from primitives: towers, trees, ice spires, dunes,
// basalt columns, coral, storm masts, asteroids, a skyline block or a meadow tree. size scales the piece.
export const KIT_ID = 'biome_prop';
export function build(THREE, opts = {}) {
  const kind = opts.kind ?? 'trees';
  const c1 = opts.color ?? 0x2f6b2a, c2 = opts.color2 ?? 0x6b4a2a;
  const s = opts.size ?? 1;
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
  const glow = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 });
  const g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); g.add(mesh); return mesh; };
  if (kind === 'towers' || kind === 'skyline') {
    const h = (kind === 'towers' ? 10 : 16) * s, w = 3 * s;
    add(new THREE.BoxGeometry(w, h, w), mat(c1), 0, h / 2, 0);
    for (let k = 1; k < 5; k++) add(new THREE.BoxGeometry(w * 1.02, 0.15 * s, w * 1.02), glow(c2), 0, (h * k) / 5, 0);
  } else if (kind === 'trees' || kind === 'forest') {
    const trunkColor = kind === 'forest' ? c2 : c1;
    add(new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 3 * s, 7), mat(trunkColor), 0, 1.5 * s, 0);
    if (kind === 'forest') {
      add(new THREE.ConeGeometry(1.8 * s, 3.2 * s, 8), mat(c1), 0, 4 * s, 0);
      add(new THREE.ConeGeometry(1.3 * s, 2.6 * s, 8), mat(c1), 0, 5.4 * s, 0);
    } else {
      add(new THREE.SphereGeometry(1.8 * s, 8, 6), mat(c2), 0, 4 * s, 0);
      add(new THREE.SphereGeometry(1.2 * s, 8, 6), mat(c2), 0.9 * s, 3.2 * s, 0.4 * s);
    }
  } else if (kind === 'spires') {
    add(new THREE.ConeGeometry(1.2 * s, 7 * s, 5), mat(c1, { transparent: true, opacity: 0.85, roughness: 0.2 }), 0, 3.5 * s, 0);
    add(new THREE.ConeGeometry(0.7 * s, 4 * s, 5), mat(c2, { roughness: 0.2 }), 1.1 * s, 2 * s, 0.3 * s);
  } else if (kind === 'dunes') {
    const d = add(new THREE.SphereGeometry(4 * s, 10, 6), mat(c1), 0, 0, 0);
    d.scale.set(1.6, 0.45, 1);
    add(new THREE.BoxGeometry(0.8 * s, 3 * s, 0.8 * s), mat(c2), 2.5 * s, 1.5 * s, 0);
  } else if (kind === 'columns') {
    for (let k = 0; k < 3; k++) {
      const h = (3 + k * 1.6) * s;
      add(new THREE.CylinderGeometry(0.7 * s, 0.7 * s, h, 6), mat(c1), (k - 1) * 1.3 * s, h / 2, (k % 2) * 0.8 * s);
    }
    add(new THREE.CylinderGeometry(1.6 * s, 1.6 * s, 0.1, 10), glow(c2), 0, 0.05, 0);
  } else if (kind === 'coral') {
    for (let k = 0; k < 4; k++) {
      const h = (1.5 + (k % 3)) * s;
      const x = (k - 1.5) * 0.7 * s;
      const stem = add(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, h, 6), mat(c1), x, h / 2, (k % 2) * 0.5 * s);
      stem.rotation.z = (k - 1.5) * 0.25;
      add(new THREE.SphereGeometry(0.3 * s, 6, 5), glow(c2), x - Math.sin(stem.rotation.z) * h / 2, h, (k % 2) * 0.5 * s);
    }
  } else if (kind === 'masts') {
    add(new THREE.CylinderGeometry(0.15 * s, 0.2 * s, 12 * s, 6), mat(c1), 0, 6 * s, 0);
    add(new THREE.BoxGeometry(4 * s, 0.15 * s, 0.15 * s), mat(c1), 0, 9 * s, 0);
    add(new THREE.SphereGeometry(0.3 * s, 6, 5), glow(c2), 0, 12 * s, 0);
  } else if (kind === 'planet') {
    add(new THREE.DodecahedronGeometry(1.2 * s, 0), mat(c1), 0, 2 * s, 0);
    add(new THREE.DodecahedronGeometry(0.6 * s, 0), mat(c2), 1.6 * s, 3.4 * s, 0.6 * s);
  } else if (kind === 'rock') {
    const r = add(new THREE.DodecahedronGeometry(0.9 * s, 0), mat(c1), 0, 0.4 * s, 0);
    r.scale.set(1.3, 0.7, 1);
  }
  return g;
}
