// PLACEHOLDER: replace with final mesh
// Kit piece "jumbotron". A floating broadcast screen on a frame; opts.texture is drawn on the front.
export const KIT_ID = 'jumbotron';
export function build(THREE, opts = {}) {
  const w = opts.width ?? 12, h = opts.height ?? 4;
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, h + 0.6, 0.4), new THREE.MeshStandardMaterial({ color: opts.frame ?? 0x141c28 }));
  g.add(frame);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: opts.texture ?? null, color: opts.texture ? 0xffffff : 0x05080d }));
  screen.position.z = 0.21;
  g.add(screen);
  return g;
}
