// Hvězdy a šatník. Za každý level jsou tři hvězdy: za dokončení, za semínka a za jízdu bez ztráty srdíčka.
// Hvězdy se sčítají z více pokusů a odemykají čepice, šály a brýle, které pak křeček nosí ve hře.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const KEY = 'krecci-hd-hvezdy', PI = Math.PI;
const data = { stars: {}, wear: { lili: {}, faflik: {} }, seen: 0 };
try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.assign(data.stars, d.stars); Object.assign(data.wear.lili, d.wear && d.wear.lili); Object.assign(data.wear.faflik, d.wear && d.wear.faflik); data.seen = d.seen || 0; } catch { /* bez paměti se začíná od nuly */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* nevadí */ } };

export const SEED_PART = 0.6;
const bits = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
export const mask = (level) => data.stars[level] || 0;
export const starsOf = (level) => bits(mask(level));
export const total = () => Object.values(data.stars).reduce((a, m) => a + bits(m), 0);
// zapíše výsledek; vrátí, co přibylo
export function award(level, { seeds, seedsTotal, hits }) {
  const before = mask(level), t0 = total(), now = 1 | (seeds >= seedsTotal * SEED_PART ? 2 : 0) | (hits === 0 ? 4 : 0);
  data.stars[level] = before | now; store();
  const t1 = total();
  return { mask: before | now, now, fresh: (before | now) & ~before, total: t1, unlocked: ITEMS.filter((i) => i.need > t0 && i.need <= t1), next: ITEMS.find((i) => i.need > t1) };
}
export const worn = (kind) => data.wear[kind];
export function wear(kind, item) { const w = data.wear[kind]; if (w[item.slot] === item.id) delete w[item.slot]; else w[item.slot] = item.id; store(); }
export const open = (i) => total() >= i.need;
export const news = () => ITEMS.filter((i) => open(i) && i.need > data.seen).length;
export const markSeen = () => { data.seen = total(); store(); };

// ---------- modely; souřadnice jsou v míře Lili, Faflík je o kousek větší
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...o }), M4 = new THREE.Matrix4(), EU = new THREE.Euler(), QU = new THREE.Quaternion();
function kit() {
  const by = new Map();
  const add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { const k = Array.isArray(s) ? s : [s, s, s]; M4.compose(new THREE.Vector3(x, y, z), QU.setFromEuler(EU.set(rx, ry, rz)), new THREE.Vector3(...k)); let q = g.index ? g.toNonIndexed() : g; q.applyMatrix4(M4); for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); if (!by.has(m)) by.set(m, []); by.get(m).push(q); };
  const done = () => { const g = new THREE.Group(); for (const [m, l] of by) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = true; o.userData.hdSkip = true; g.add(o); } return g; };
  return [add, done];
}
const sph = (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b), cyl = (r, h, r2 = r, n = 28) => new THREE.CylinderGeometry(r2, r, h, n), tor = (r, t, arc = PI * 2, n = 36) => new THREE.TorusGeometry(r, t, 10, n, arc), dome = (r) => new THREE.SphereGeometry(r, 26, 12, 0, PI * 2, 0, PI / 2);
const starShape = (r, r2) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, k = i % 2 ? r2 : r; if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k); else s.moveTo(Math.cos(a) * k, Math.sin(a) * k); } s.closePath(); return s; };
const heartShape = (r) => { const s = new THREE.Shape(); s.moveTo(0, -r); s.bezierCurveTo(-r * 1.5, 0, -r * 0.9, r * 1.15, 0, r * 0.45); s.bezierCurveTo(r * 0.9, r * 1.15, r * 1.5, 0, 0, -r); return s; };

// brýle: dvě očnice před očima, můstek a nožičky podél hlavy
const glasses = (frame, lens, rim, glass) => () => { const [add, done] = kit(), f = std(frame, { roughness: 0.3, metalness: 0.15 }), l = std(lens[0], { roughness: 0.08, metalness: 0.2, transparent: lens[1] < 1, opacity: lens[1] }); for (const s of [-1, 1]) { const x = s * 0.17, y = 0.55, z = 0.615, ry = s * 0.3; add(rim(s), f, x, y, z, 0, ry, 0); add(glass(s), l, x, y, z, 0, ry, 0); add(cyl(0.012, 0.3, 0.012, 8), f, s * 0.3, 0.565, 0.45, PI / 2, 0, s * 0.21); } add(cyl(0.014, 0.1, 0.014, 8), f, 0, 0.565, 0.655, 0, 0, PI / 2); return done(); };
const flat = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -depth / 2);
const holed = (fn, r, r2) => { const s = fn(r), h = fn(r2); s.holes.push(new THREE.Path(h.getPoints(14).reverse())); return flat(s, 0.02); };

// šála: kroužek kolem krku a dva konce na boku
const scarf = (colors) => () => { const [add, done] = kit(), ms = colors.map((c) => std(c, { roughness: 0.95 })), n = ms.length > 1 ? 18 : 1; for (let i = 0; i < n; i++) add(tor(0.375, 0.062, PI * 2 / n + 0.02, n > 1 ? 4 : 40), ms[i % ms.length], 0, 0.39, 0.13, -0.12, 0, i * PI * 2 / n, [1.04, 0.93, 1.5]); for (let i = 0; i < 4; i++) for (const s of [0, 1]) add(new THREE.BoxGeometry(0.11, 0.075, 0.035), ms[(i + s) % ms.length], 0.375 + i * 0.012 + s * 0.03, 0.32 - i * 0.066, 0.24 - s * 0.13, 0, 0.9, 0.2); return done(); };
const hatAt = (g, y = 0.705, z = 0.2, t = -0.1) => { const o = new THREE.Group(); g.position.set(0, y, z); g.rotation.x = t; o.add(g); return o; };

export const ITEMS = [
  { id: 'bambule', slot: 'hat', need: 1, name: 'Čepice s bambulí', make() { const [add, done] = kit(), r = std(0xe23b4e, { roughness: 0.95 }), w = std(0xfff6ea, { roughness: 1 }); add(dome(0.2), r, 0, 0.02, 0, 0, 0, 0, [1, 1.05, 1]); add(tor(0.195, 0.045), w, 0, 0.02, 0, PI / 2); for (let i = 0; i < 14; i++) { const a = i * 2.4, b = Math.acos(1 - 2 * (i + 0.5) / 14); add(sph(0.045, 8, 6), w, Math.sin(b) * Math.cos(a) * 0.05, 0.27 + Math.cos(b) * 0.05, Math.sin(b) * Math.sin(a) * 0.05); } return hatAt(done()); } },
  { id: 'salac', slot: 'neck', need: 3, name: 'Červená šála', make: scarf([0xd8303f]) },
  { id: 'slunecni', slot: 'eyes', need: 5, name: 'Sluneční brýle', make: glasses(0x17181c, [0x1b2330, 0.96], () => new THREE.BoxGeometry(0.235, 0.035, 0.03).translate(0, 0.07, 0), () => { const s = new THREE.Shape(); s.moveTo(-0.11, 0.07); s.lineTo(0.11, 0.07); s.quadraticCurveTo(0.11, -0.085, 0, -0.085); s.quadraticCurveTo(-0.11, -0.085, -0.11, 0.07); return flat(s, 0.02); }) },
  { id: 'ksiltovka', slot: 'hat', need: 8, name: 'Kšiltovka', make() { const [add, done] = kit(), b = std(0x2f6fd6, { roughness: 0.8 }), y = std(0xffcf3a, { roughness: 0.7 }); add(dome(0.2), b, 0, 0, 0, 0, 0, 0, [1, 0.9, 1]); add(cyl(0.2, 0.022), b, 0, 0.012, 0.17, 0.12, 0, 0, [0.9, 1, 0.95]); add(sph(0.028), y, 0, 0.185, 0); add(flat(starShape(0.07, 0.03), 0.01), y, 0, 0.1, 0.185, -0.42); return hatAt(done()); } },
  { id: 'motylek', slot: 'neck', need: 11, name: 'Motýlek', make() { const [add, done] = kit(), p = std(0x7a3fd0, { roughness: 0.6 }), d = std(0xffe27a); for (const s of [-1, 1]) { add(new THREE.ConeGeometry(0.1, 0.17, 20), p, s * 0.1, 0.27, 0.6, 0, 0, s * PI / 2, [1, 1, 0.5]); add(sph(0.02, 8, 6), d, s * 0.12, 0.29, 0.64); add(sph(0.02, 8, 6), d, s * 0.14, 0.24, 0.635); } add(sph(0.045), p, 0, 0.27, 0.615); return done(); } },
  { id: 'kulate', slot: 'eyes', need: 14, name: 'Kulaté brýle', make: glasses(0xc98a2e, [0xdff3ff, 0.25], () => tor(0.1, 0.016), () => cyl(0.095, 0.008).rotateX(PI / 2)) },
  { id: 'piratsky', slot: 'hat', need: 18, name: 'Pirátský klobouk', make() { const [add, done] = kit(), k = std(0x201d24, { roughness: 0.8 }), g = std(0xe8b93c, { metalness: 0.6, roughness: 0.35 }), w = std(0xffffff), s = new THREE.Shape(); s.moveTo(-0.33, 0); s.quadraticCurveTo(-0.24, 0.1, -0.15, 0.18); s.quadraticCurveTo(0, 0.31, 0.15, 0.18); s.quadraticCurveTo(0.24, 0.1, 0.33, 0); s.quadraticCurveTo(0, -0.07, -0.33, 0); add(dome(0.19), k, 0, 0, 0); add(flat(s, 0.02), k, 0, 0.02, 0.15, -0.12); add(flat(s, 0.02), k, 0, 0.02, -0.14, 0.12); add(sph(0.05), w, 0, 0.14, 0.17, 0, 0, 0, [1, 0.95, 0.5]); add(new THREE.BoxGeometry(0.05, 0.03, 0.03), w, 0, 0.095, 0.18); for (const q of [-1, 1]) { add(sph(0.014, 8, 6), k, q * 0.02, 0.145, 0.195); add(cyl(0.01, 0.18, 0.01, 8), w, 0, 0.09, 0.17, 0, 0, q * 1.1); } add(tor(0.3, 0.012, PI, 30), g, 0, 0.0, 0.165, -0.12, 0, 0, [1.05, 0.9, 1]); return hatAt(done(), 0.72); } },
  { id: 'duhova', slot: 'neck', need: 22, name: 'Duhová šála', make: scarf([0xe8504a, 0xf59a2e, 0xffd23f, 0x4fb35a, 0x3f8fe0, 0x9a5fd8]) },
  { id: 'srdickove', slot: 'eyes', need: 26, name: 'Srdíčkové brýle', make: glasses(0xff3f78, [0xff9cc0, 0.55], () => holed(heartShape, 0.125, 0.094), () => flat(heartShape(0.098), 0.006)) },
  { id: 'kouzelnik', slot: 'hat', need: 31, name: 'Kouzelnický klobouk', make() { const [add, done] = kit(), p = std(0x3d2f9e, { roughness: 0.75 }), g = std(0xffd34d, { emissive: 0x7a5200, emissiveIntensity: 0.5, roughness: 0.4 }); add(cyl(0.3, 0.02, 0.3, 36), p, 0, 0.02, 0); add(cyl(0.185, 0.26, 0.1), p, 0, 0.15, 0); add(cyl(0.1, 0.2, 0.012), p, 0.02, 0.36, -0.035, -0.3, 0, -0.15); add(tor(0.18, 0.018), g, 0, 0.055, 0, PI / 2); for (const [a, y] of [[0, 0.15], [1.3, 0.2], [-1.2, 0.13], [2.6, 0.16], [0.5, 0.27]]) { const r = 0.185 - (y - 0.02) * 0.33 + 0.004; add(flat(starShape(0.04, 0.017), 0.006), g, Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0); } return hatAt(done()); } },
  { id: 'medaile', slot: 'neck', need: 36, name: 'Zlatá medaile', make() { const [add, done] = kit(), b = std(0x2f6fd6, { roughness: 0.8 }), g = std(0xffc93a, { metalness: 0.3, roughness: 0.25, emissive: 0x6a4300, emissiveIntensity: 0.4 }); add(tor(0.385, 0.026), b, 0, 0.39, 0.2, 0.12, 0, 0, [1.02, 0.93, 1.5]); add(cyl(0.1, 0.03), g, 0, 0.16, 0.63, PI / 2 - 0.25); add(tor(0.1, 0.014), g, 0, 0.16, 0.635, -0.25); add(flat(starShape(0.062, 0.027), 0.02), std(0xfff3c0, { metalness: 0.4, roughness: 0.3 }), 0, 0.162, 0.652, -0.25); return done(); } },
  { id: 'hvezdne', slot: 'eyes', need: 42, name: 'Hvězdné brýle', make: glasses(0xffc22e, [0x7fd4ff, 0.5], () => holed((r) => starShape(r, r * 0.55), 0.145, 0.108), () => flat(starShape(0.11, 0.06), 0.006)) },
  { id: 'koruna', slot: 'hat', need: 50, name: 'Zlatá koruna', make() { const [add, done] = kit(), g = std(0xffc832, { metalness: 0.35, roughness: 0.25, emissive: 0x6a4300, emissiveIntensity: 0.5, side: THREE.DoubleSide }), c = [0xe8304a, 0x2f8fe0, 0x35b56a]; add(new THREE.CylinderGeometry(0.19, 0.175, 0.1, 32, 1, true), g, 0, 0.05, 0); add(tor(0.177, 0.018), g, 0, 0.005, 0, PI / 2); for (let i = 0; i < 8; i++) { const a = i * PI / 4, x = Math.sin(a), z = Math.cos(a); add(new THREE.ConeGeometry(0.066, 0.13, 4), g, x * 0.19, 0.155, z * 0.19, 0, a + PI / 4, 0, [1, 1, 1]); add(sph(0.024, 10, 8), g, x * 0.19, 0.228, z * 0.19); add(sph(0.026, 10, 8), std(c[i % 3], { roughness: 0.1, metalness: 0.2 }), x * 0.187, 0.05, z * 0.187, 0, 0, 0, [1, 1, 1]); } return hatAt(done(), 0.72); } },
];
export const SLOTS = { hat: 'Na hlavu', neck: 'Na krk', eyes: 'Na oči' };
const byId = (id) => ITEMS.find((i) => i.id === id);

// oblékne křečka; skipHat: level mu dává vlastní helmu nebo klobouk
export function dress(mesh, kind, { skipHat = false, only = null } = {}) {
  const u = mesh.userData, to = u.inner || mesh; if (u.outfit) u.outfit.removeFromParent();
  const g = u.outfit = new THREE.Group(), w = only || worn(kind); g.scale.setScalar(kind === 'faflik' ? 1.14 : 1);
  for (const slot of Object.keys(SLOTS)) { const it = byId(w[slot]); if (it && (only || open(it)) && !(skipHat && slot === 'hat')) g.add(it.make()); }
  to.add(g); return g;
}

// ---------- obrázky do šatníku: malá scéna vykreslená hlavním vykreslovačem do 2D plátna
let room = null;
const LUT = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { const c = i / 255; LUT[i] = 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055); }
export function paint(renderer, canvas, obj, { at = [0, 0.5, 0.1], from = [1.15, 1.0, 2.75], env = null } = {}) {
  if (!room) { room = { s: new THREE.Scene(), c: new THREE.PerspectiveCamera(30, 1, 0.05, 30) }; room.s.add(new THREE.HemisphereLight(0xffffff, 0xd9b8a8, 1.5)); const a = new THREE.DirectionalLight(0xfff2dc, 2.1); a.position.set(2, 4, 4); const b = new THREE.DirectionalLight(0xcfe0ff, 0.8); b.position.set(-4, 2, -1); room.s.add(a, b); }
  const w = canvas.width, h = canvas.height, { s, c } = room, rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }), px = new Uint8Array(w * h * 4);
  s.environment = env; s.environmentIntensity = 0.4; c.aspect = w / h; c.position.set(...from); c.lookAt(...at); c.updateProjectionMatrix(); s.add(obj);
  const col = new THREE.Color(), al = renderer.getClearAlpha(), tm = renderer.toneMapping, sh = renderer.shadowMap.enabled, ac = renderer.autoClear; renderer.getClearColor(col);
  renderer.setClearColor(0, 0); renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, c); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null);
  renderer.setClearColor(col, al); renderer.toneMapping = tm; renderer.shadowMap.enabled = sh; renderer.autoClear = ac; s.remove(obj); rt.dispose();
  const g = canvas.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, b = (y * w + x) * 4; im.data[b] = LUT[px[a]]; im.data[b + 1] = LUT[px[a + 1]]; im.data[b + 2] = LUT[px[a + 2]]; im.data[b + 3] = px[a + 3]; } g.putImageData(im, 0, 0);
}
export const paintItem = (renderer, canvas, item, env) => { const o = new THREE.Group(); o.add(item.make()); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() * 0.5; paint(renderer, canvas, o, { at: c.toArray(), from: [c.x + r * 1.5, c.y + r * 1.1, c.z + r * 3.4], env }); };
