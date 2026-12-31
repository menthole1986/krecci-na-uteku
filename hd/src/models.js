// Postavy a předměty poskládané z jednoduchých tvarů, žádné stahované modely.
import * as THREE from 'three';

const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0 });
const SPHERE = new THREE.SphereGeometry(1, 20, 14);

export function sph(r, color, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(SPHERE, mat(color));
  m.scale.set(r * sx, r * sy, r * sz);
  return m;
}
export function box(w, h, d, color) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
}
export function cyl(r, h, color, r2 = r) {
  return new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, 16), mat(color));
}
function at(mesh, x, y, z) { mesh.position.set(x, y, z); return mesh; }

export const HAMSTERS = {
  // Roborovského křečík: pískový, bílé bříško a bílé "obočí"
  lili: { fur: 0xe3b574, belly: 0xffffff, stripe: null, brows: true, scale: 0.85 },
  // Džungarský křečík: šedohnědý s tmavým pruhem na zádech
  faflik: { fur: 0x8d8176, belly: 0xf4f1ec, stripe: 0x3d3530, brows: false, scale: 1 },
};

// Křeček stojí na y = 0 a dívá se směrem +z (ke kameře).
export function makeHamster(kind) {
  const c = HAMSTERS[kind];
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  inner.add(at(sph(0.45, c.fur, 1, 0.9, 1.1), 0, 0.42, 0));
  inner.add(at(sph(0.4, c.belly, 0.92, 0.8, 1), 0, 0.34, 0.14));
  if (c.stripe) inner.add(at(sph(0.45, c.stripe, 0.2, 0.93, 1), 0, 0.42, -0.07));
  for (const s of [-1, 1]) {
    inner.add(at(sph(0.13, c.fur), s * 0.25, 0.8, 0.1));
    inner.add(at(sph(0.08, 0xf5a9b8), s * 0.25, 0.8, 0.17));
    inner.add(at(sph(0.075, 0x1a1a1a), s * 0.17, 0.56, 0.43));
    inner.add(at(sph(0.027, 0xffffff), s * 0.15, 0.59, 0.495));
    inner.add(at(sph(0.16, c.belly), s * 0.2, 0.38, 0.36));
    if (c.brows) inner.add(at(sph(0.06, 0xffffff), s * 0.17, 0.69, 0.4));
  }
  inner.add(at(sph(0.05, 0xf28ca0), 0, 0.46, 0.52));
  inner.add(at(sph(0.07, c.fur), 0, 0.3, -0.5));
  const feet = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = at(sph(0.09, 0xf5b7a6), sx * 0.2, 0.07, sz * 0.22);
    feet.push(f);
    inner.add(f);
  }
  inner.scale.setScalar(c.scale);
  g.userData = { inner, feet };
  return g;
}

// Pavouk se dívá ke kameře, nohy má do stran.
export function makeSpider(big = false) {
  const g = new THREE.Group();
  const col = big ? 0x6b3f2a : 0x3b3340;
  g.add(at(sph(0.42, col, 1, 0.85, 1), 0, 0.5, 0));
  g.add(at(sph(0.26, col), 0, 0.42, 0.36));
  for (const s of [-1, 1]) {
    g.add(at(sph(0.11, 0xffffff), s * 0.12, 0.52, 0.56));
    g.add(at(sph(0.055, 0xd21f3c), s * 0.12, 0.52, 0.65));
  }
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.28, 0.55, (i - 1.5) * 0.2);
    const leg = cyl(0.045, 0.85, col);
    leg.position.set(s * 0.32, -0.22, 0);
    leg.rotation.z = s * 0.95;
    pivot.add(leg);
    legs.push(pivot);
    g.add(pivot);
  }
  if (big) g.scale.setScalar(1.5);
  g.userData = { legs };
  return g;
}

// Obří lidská noha. Počátek je uprostřed podrážky.
export function makeFoot(color = 0x2f6fb5) {
  const g = new THREE.Group();
  g.add(at(box(4.2, 1.4, 2.2, color), 0, 0.7, 0));
  g.add(at(sph(1.1, color, 1.1, 0.64, 1), 2.0, 0.7, 0));
  g.add(at(box(5.4, 0.3, 2.3, 0xf4f4f4), 0.3, 0.15, 0));
  g.add(at(cyl(0.95, 30, 0x34506e), -1.1, 16.2, 0));
  return g;
}

export function makeSeed() {
  const g = new THREE.Group();
  g.add(sph(0.2, 0x2b2b2b, 0.62, 1, 0.38));
  g.add(at(sph(0.2, 0xe9e2cf, 0.14, 0.9, 0.4), 0, 0, 0.01));
  return g;
}

export function makeShot() {
  return sph(0.12, 0xf0dfa6, 1.6, 0.75, 0.75);
}

export function makeCarrot() {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 12), mat(0xff8a2a));
  c.rotation.z = Math.PI;
  g.add(c);
  g.add(at(sph(0.14, 0x4caf50, 1, 0.7, 1), 0, 0.42, 0));
  return g;
}

export function makeHeart() {
  const g = new THREE.Group();
  g.add(at(sph(0.2, 0xff4f7b), -0.13, 0.08, 0));
  g.add(at(sph(0.2, 0xff4f7b), 0.13, 0.08, 0));
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.42, 4), mat(0xff4f7b));
  c.rotation.z = Math.PI;
  c.position.y = -0.2;
  g.add(c);
  return g;
}

// Nápis jako obrázek na ploše.
export function makeLabel(text, { size = 1, color = '#3a2a35', bg = null } = {}) {
  const c = document.createElement('canvas');
  const fs = 64;
  let ctx = c.getContext('2d');
  ctx.font = `800 ${fs}px "Avenir Next", "Trebuchet MS", sans-serif`;
  c.width = Math.ceil(ctx.measureText(text).width) + 48;
  c.height = fs + 40;
  ctx = c.getContext('2d');
  ctx.font = `800 ${fs}px "Avenir Next", "Trebuchet MS", sans-serif`;
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(size * c.width / c.height, size),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
}
