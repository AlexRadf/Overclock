// PLACEHOLDER: replace with final mesh
// Kit piece "biome_prop". Scenery for a biome, built from primitives: towers, trees, ice spires, dunes,
// basalt columns, coral, storm masts, asteroids, a skyline block or a meadow tree; reactor machinery, snowy
// boulders, stalagmites, temple ruins, obelisks and gothic arches. Vista kinds are horizon-sized silhouettes
// (size 1 is roughly 40-60 m tall): mountains, cave walls, hangar towers, ziggurats, pyramids, a castle
// keep, a city block and a volcano. size scales the piece.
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
  } else if (kind === 'machinery') {
    add(new THREE.BoxGeometry(4 * s, 3 * s, 3 * s), mat(c1, { roughness: 0.4, metalness: 0.3 }), 0, 1.5 * s, 0);
    add(new THREE.BoxGeometry(4.05 * s, 0.35 * s, 3.05 * s), glow(c2), 0, 2.4 * s, 0);
    for (const dz of [-1, 0, 1]) { const pipe = add(new THREE.CylinderGeometry(0.3 * s, 0.3 * s, 6 * s, 8), mat(c1, { roughness: 0.3, metalness: 0.5 }), 2.6 * s, 3 * s, dz * 0.9 * s); pipe.rotation.z = 0.0; }
    add(new THREE.CylinderGeometry(1.1 * s, 1.1 * s, 0.6 * s, 12), mat(c1), -1 * s, 3.3 * s, 0);
  } else if (kind === 'boulders') {
    for (let k = 0; k < 3; k++) {
      const r = add(new THREE.DodecahedronGeometry((1.6 - k * 0.4) * s, 0), mat(c1), (k - 1) * 1.8 * s, (1 - k * 0.2) * s, (k % 2) * s);
      r.scale.set(1.2, 0.9, 1);
      add(new THREE.DodecahedronGeometry((1.1 - k * 0.3) * s, 0), mat(c2), (k - 1) * 1.8 * s, (1.8 - k * 0.3) * s, (k % 2) * s).scale.set(1.1, 0.35, 0.9);
    }
  } else if (kind === 'stalagmites') {
    for (let k = 0; k < 4; k++) {
      const h = (2.5 + (k % 3) * 2.2) * s;
      add(new THREE.ConeGeometry((0.6 + (k % 2) * 0.4) * s, h, 6), mat(c1), (k - 1.5) * 1.3 * s, h / 2, ((k * 5) % 3 - 1) * 0.8 * s);
    }
    for (let k = 0; k < 3; k++) { const c = add(new THREE.OctahedronGeometry(0.5 * s, 0), glow(c2), (k - 1) * 0.7 * s, 0.5 * s, 1.4 * s); c.scale.set(0.6, 1.8, 0.6); c.rotation.z = (k - 1) * 0.4; }
  } else if (kind === 'temple_ruins') {
    for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry((6 - k * 1.6) * s, 1.4 * s, (6 - k * 1.6) * s), mat(c1), 0, (0.7 + k * 1.4) * s, 0);
    add(new THREE.BoxGeometry(1.6 * s, 1.6 * s, 1.6 * s), mat(c1), 0, 5 * s, 0);
    add(new THREE.BoxGeometry(6.1 * s, 0.25 * s, 0.5 * s), glow(opts.accent ?? 0xffcc3d), 0, 1.45 * s, 3 * s);
    add(new THREE.SphereGeometry(1.4 * s, 7, 5), mat(c2), 2.6 * s, 1.2 * s, -2 * s).scale.set(1, 0.7, 1);
  } else if (kind === 'obelisks') {
    const ob = add(new THREE.CylinderGeometry(0.35 * s, 0.7 * s, 9 * s, 4), mat(c1), 0, 4.5 * s, 0);
    ob.rotation.y = Math.PI / 4;
    const cap = add(new THREE.ConeGeometry(0.5 * s, 1 * s, 4), mat(c2, { metalness: 0.6, roughness: 0.3 }), 0, 9.5 * s, 0);
    cap.rotation.y = Math.PI / 4;
    add(new THREE.BoxGeometry(2.2 * s, 0.8 * s, 2.2 * s), mat(c1), 0, 0.4 * s, 0);
    add(new THREE.BoxGeometry(1.4 * s, 2.2 * s, 2.6 * s), mat(c1), 3 * s, 1.1 * s, 0);
    add(new THREE.BoxGeometry(1 * s, 1.2 * s, 1.1 * s), mat(c1), 3 * s, 2.8 * s, 0.6 * s);
  } else if (kind === 'arches') {
    for (const dx of [-2, 2]) add(new THREE.BoxGeometry(1.2 * s, 7 * s, 1.2 * s), mat(c1), dx * s, 3.5 * s, 0);
    for (const dx of [-1, 1]) { const b = add(new THREE.BoxGeometry(3 * s, 0.9 * s, 1.1 * s), mat(c1), dx * 1.05 * s, 7.6 * s, 0); b.rotation.z = -dx * 0.6; }
    add(new THREE.ConeGeometry(0.5 * s, 2 * s, 4), mat(c1), 0, 9.2 * s, 0);
    add(new THREE.CircleGeometry(1.1 * s, 12), glow(c2), 0, 6.5 * s, -0.62 * s);
  } else if (kind === 'mountains') {
    const m = add(new THREE.ConeGeometry(30 * s, 55 * s, 7, 1), mat(c1, { flatShading: true }), 0, 27.5 * s, 0);
    m.rotation.y = s * 3;
    add(new THREE.ConeGeometry(12 * s, 22 * s, 7, 1), mat(c2, { flatShading: true }), 0, 44.5 * s, 0).rotation.y = s * 3;
    add(new THREE.ConeGeometry(18 * s, 32 * s, 6, 1), mat(c1, { flatShading: true }), 22 * s, 16 * s, 8 * s);
    add(new THREE.ConeGeometry(7 * s, 12 * s, 6, 1), mat(c2, { flatShading: true }), 22 * s, 27 * s, 8 * s);
  } else if (kind === 'cave') {
    for (let k = 0; k < 3; k++) { const r = add(new THREE.DodecahedronGeometry((14 - k * 3) * s, 0), mat(c1, { flatShading: true }), (k - 1) * 14 * s, (18 + k * 6) * s, k * 4 * s); r.scale.set(1, 2.2, 0.8); }
    add(new THREE.OctahedronGeometry(3 * s, 0), glow(c2), 4 * s, 3 * s, -10 * s).scale.set(0.5, 1.6, 0.5);
  } else if (kind === 'hangar') {
    add(new THREE.BoxGeometry(14 * s, 60 * s, 14 * s), mat(c1, { roughness: 0.4 }), 0, 30 * s, 0);
    for (let k = 1; k < 6; k++) add(new THREE.BoxGeometry(14.2 * s, 0.8 * s, 14.2 * s), glow(c2), 0, k * 10 * s, 0);
    const ring = add(new THREE.TorusGeometry(16 * s, 1.5 * s, 8, 32), glow(c2), 26 * s, 24 * s, 0);
    ring.rotation.y = Math.PI / 2;
    add(new THREE.CylinderGeometry(6 * s, 8 * s, 30 * s, 12), mat(c1), 26 * s, 15 * s, 0);
  } else if (kind === 'ziggurats') {
    for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry((40 - k * 6) * s, 6 * s, (40 - k * 6) * s), mat(c1, { flatShading: true }), 0, (3 + k * 6) * s, 0);
    add(new THREE.BoxGeometry(5 * s, 46 * s, 2 * s), mat(c1), 0, 18 * s, 21 * s); // the stair
    add(new THREE.BoxGeometry(8 * s, 6 * s, 8 * s), mat(c1), 0, 39 * s, 0);
    add(new THREE.BoxGeometry(3 * s, 4 * s, 0.3 * s), glow(opts.accent ?? 0xffcc3d), 0, 39 * s, 4.1 * s);
  } else if (kind === 'pyramids') {
    const py = add(new THREE.ConeGeometry(30 * s, 42 * s, 4, 1), mat(c1, { flatShading: true }), 0, 21 * s, 0);
    py.rotation.y = Math.PI / 4;
    const cap = add(new THREE.ConeGeometry(3.6 * s, 5 * s, 4, 1), mat(c2, { metalness: 0.6, roughness: 0.3 }), 0, 39.5 * s, 0);
    cap.rotation.y = Math.PI / 4;
    const p2 = add(new THREE.ConeGeometry(16 * s, 22 * s, 4, 1), mat(c1, { flatShading: true }), 34 * s, 11 * s, 14 * s);
    p2.rotation.y = Math.PI / 4;
  } else if (kind === 'castle') {
    for (const [x, h, r] of [[0, 52, 6], [-16, 36, 4.5], [15, 40, 5]]) {
      add(new THREE.CylinderGeometry(r * s, r * 1.1 * s, h * s, 10), mat(c1), x * s, (h / 2) * s, 0);
      add(new THREE.ConeGeometry(r * 1.3 * s, r * 2.4 * s, 10), mat(c1), x * s, (h + r * 1.2) * s, 0);
      for (let k = 1; k < 4; k++) add(new THREE.BoxGeometry(r * 0.5 * s, r * 0.9 * s, 0.4 * s), glow(c2), x * s, (h * k / 4) * s, r * 1.02 * s);
    }
    add(new THREE.BoxGeometry(32 * s, 20 * s, 5 * s), mat(c1), 0, 10 * s, -1 * s);
    add(new THREE.CircleGeometry(4 * s, 16), glow(c2), 0, 30 * s, 6.05 * s);
  } else if (kind === 'city') {
    for (let k = 0; k < 5; k++) {
      const h = (30 + ((k * 37) % 40)) * s, w = (8 + (k % 3) * 3) * s;
      add(new THREE.BoxGeometry(w, h, w), mat(c1), (k - 2) * 12 * s, h / 2, ((k * 7) % 5 - 2) * 5 * s);
      add(new THREE.BoxGeometry(w * 1.02, 0.6 * s, w * 1.02), glow(c2), (k - 2) * 12 * s, h * 0.8, ((k * 7) % 5 - 2) * 5 * s);
    }
  } else if (kind === 'volcano') {
    add(new THREE.CylinderGeometry(8 * s, 40 * s, 45 * s, 9, 1, true), mat(c1, { flatShading: true }), 0, 22.5 * s, 0);
    add(new THREE.CylinderGeometry(7.5 * s, 7.5 * s, 1 * s, 12), glow(c2), 0, 43 * s, 0);
  } else if (kind === 'vats') {
    for (const [x, z, r] of [[0, 0, 1.8], [3.6, 0.8, 1.3]]) {
      add(new THREE.CylinderGeometry(r * s, r * s, 3.2 * s, 14, 1, true), mat(c1, { metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide }), x * s, 1.6 * s, z * s);
      add(new THREE.CircleGeometry(r * 0.96 * s, 14), glow(c2), x * s, 2.9 * s, z * s).rotation.x = -Math.PI / 2;
      add(new THREE.TorusGeometry(r * s, 0.12 * s, 6, 16), mat(c1), x * s, 3.2 * s, z * s).rotation.x = Math.PI / 2;
    }
    const pipe = add(new THREE.TorusGeometry(2.4 * s, 0.25 * s, 8, 16, Math.PI), mat(c1, { metalness: 0.5, roughness: 0.3 }), 1.8 * s, 3 * s, 0);
    pipe.rotation.y = 0.2;
  } else if (kind === 'deadtrees') {
    for (let k = 0; k < 2; k++) {
      const x = k * 2.5 * s, h = (5 + k * 2) * s;
      const t = add(new THREE.CylinderGeometry(0.12 * s, 0.35 * s, h, 6), mat(c1), x, h / 2, 0);
      t.rotation.z = (k - 0.5) * 0.15;
      for (let b = 0; b < 3; b++) { const br = add(new THREE.CylinderGeometry(0.05 * s, 0.12 * s, 2.2 * s, 5), mat(c1), x + (b - 1) * 0.6 * s, h * (0.55 + b * 0.12), 0); br.rotation.z = (b - 1) * 0.9 + 0.3; }
    }
    for (let k = 0; k < 4; k++) { const st = add(new THREE.ConeGeometry(0.12 * s, 1.4 * s, 4), mat(c1), (k - 1.5) * 1.1 * s, 0.6 * s, 2 * s); st.rotation.z = (k - 1.5) * 0.2; }
    add(new THREE.SphereGeometry(2.2 * s, 8, 6), mat(c2), -1.5 * s, 0, -1 * s).scale.set(1.3, 0.4, 1);
  } else if (kind === 'refinery') {
    for (const [x, h, r] of [[0, 44, 7], [18, 30, 9], [-16, 36, 5]]) {
      add(new THREE.CylinderGeometry(r * s, r * s, h * s, 16), mat(c1, { metalness: 0.4, roughness: 0.5 }), x * s, (h / 2) * s, 0);
      add(new THREE.CylinderGeometry(r * 1.02 * s, r * 1.02 * s, 0.8 * s, 16), glow(c2), x * s, h * 0.7 * s, 0);
    }
    for (let k = 0; k < 3; k++) { const arc = add(new THREE.TorusGeometry((14 + k * 5) * s, 1.1 * s, 8, 24, Math.PI), mat(c1, { metalness: 0.5, roughness: 0.3 }), 0, 8 * s, (8 + k * 4) * s); arc.rotation.y = 0.3 * k; }
    add(new THREE.BoxGeometry(50 * s, 0.6 * s, 3 * s), mat(c1), 0, 22 * s, 10 * s);
    add(new THREE.CylinderGeometry(20 * s, 20 * s, 1 * s, 24), glow(c2), 0, 0.5 * s, -16 * s);
  } else if (kind === 'hills') {
    for (let k = 0; k < 3; k++) { const h = add(new THREE.SphereGeometry((26 - k * 6) * s, 10, 7), mat(k % 2 ? c2 : c1, { flatShading: true }), (k - 1) * 30 * s, -4 * s, k * 8 * s); h.scale.set(1.4, 0.45 + k * 0.08, 1); }
  } else if (kind === 'spire') {
    add(new THREE.SphereGeometry(30 * s, 10, 7), mat(c1, { flatShading: true }), 0, -6 * s, 0).scale.set(1.3, 0.55, 1);
    for (const [y, r, h] of [[16, 5, 18], [32, 4, 16], [46, 3, 14]]) add(new THREE.CylinderGeometry(r * 0.8 * s, r * s, h * s, 8), mat(c1, { metalness: 0.5, roughness: 0.35 }), 0, (y + h / 2) * s, 0);
    for (const dx of [-1, 1]) add(new THREE.BoxGeometry(1.4 * s, 34 * s, 1.4 * s), mat(c1, { metalness: 0.5 }), dx * 4.2 * s, 30 * s, 0);
    add(new THREE.BoxGeometry(2 * s, 4 * s, 0.5 * s), glow(opts.accent ?? 0xff2a2a), 0, 18 * s, 4.2 * s);
    add(new THREE.CylinderGeometry(0.6 * s, 0.6 * s, 400, 6), new THREE.MeshBasicMaterial({ color: opts.accent ?? 0xff2a2a, fog: false, transparent: true, opacity: 0.75 }), 0, 60 * s + 200, 0);
  } else if (kind === 'fortress') {
    const ring = add(new THREE.CylinderGeometry(38 * s, 40 * s, 12 * s, 32, 1, true), mat(c1, { side: THREE.DoubleSide, roughness: 0.7 }), 0, 6 * s, 0);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      add(new THREE.BoxGeometry(8 * s, 5 * s, 6 * s), mat(c1, { metalness: 0.3 }), Math.sin(a) * 39 * s, 14 * s, Math.cos(a) * 39 * s).rotation.y = a;
    }
    add(new THREE.SphereGeometry(10 * s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(c2, { transparent: true, opacity: 0.6, roughness: 0.1 }), 0, 0, 0);
    add(new THREE.CylinderGeometry(3 * s, 4 * s, 30 * s, 8), mat(c1), 24 * s, 15 * s, -10 * s);
  } else if (kind === 'rock') {
    const r = add(new THREE.DodecahedronGeometry(0.9 * s, 0), mat(c1), 0, 0.4 * s, 0);
    r.scale.set(1.3, 0.7, 1);
  }
  return g;
}
