// Auta verze HD: zaoblená karoserie s blatníky, prosklená kabina, kola s ráfky a světla. Předek míří k -z jako u původních.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const cache = {}, PI2 = Math.PI * 2;
function extr(pts, width, bevel, shape) {
  const sh = shape || new THREE.Shape(); if (!shape) pts.forEach(([u, v], i) => (i ? sh.lineTo(u, v) : sh.moveTo(u, v)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(Math.PI / 2); return g;
}
const shape = (g, fn) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = fn(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, x, y, z); } return g; };
function smooth(g) { // hladké normály jen tam, kde se plochy lámou málo
  const s = g.toNonIndexed(); s.computeVertexNormals(); const p = s.attributes.position, n = s.attributes.normal, m = new Map(), key = (i) => `${Math.round(p.getX(i) * 200)},${Math.round(p.getY(i) * 200)},${Math.round(p.getZ(i) * 200)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); if (!m.has(k)) m.set(k, []); m.get(k).push(i); }
  const src = n.array.slice(), a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3();
  for (const l of m.values()) for (const i of l) { a.fromArray(src, i * 3); o.set(0, 0, 0); for (const j of l) { b.fromArray(src, j * 3); if (a.dot(b) > 0.72) o.add(b); } o.normalize(); n.setXYZ(i, o.x, o.y, o.z); }
  return s;
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
const strip = (l) => mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }));

function build(kind) {
  const hatch = kind !== 'sedan', suv = kind === 'suv', van = kind === 'van', tall = suv ? 1.13 : van ? 1.22 : 1;
  const WR = 1.0, wz = hatch ? [3.4, -3.3] : [3.3, -3.3], sh = new THREE.Shape();
  const bot = 0.62, arch = 1.22;
  sh.moveTo(-5.05, bot + 0.1);
  for (const u of [wz[1], wz[0]]) { sh.lineTo(u - arch, bot); sh.absarc(u, 0.98, arch, Math.PI + 0.3, -0.3, true); sh.lineTo(u + arch, bot); }
  const top = hatch ? [[4.95, bot + 0.1], [5.25, 1.2], [5.2, 2.0], [4.75, 2.45], [2.5, 2.98], [-4.6, 3.12], [-5.15, 2.85], [-5.28, 1.9], [-5.22, 1.1]] : [[4.95, bot + 0.1], [5.25, 1.2], [5.2, 1.95], [4.8, 2.35], [2.4, 2.78], [-3.4, 2.95], [-5.0, 2.8], [-5.25, 2.3], [-5.22, 1.1]];
  for (const [u, v] of top) sh.lineTo(u, v);
  const form = (x, y, z) => { const e = Math.max(0, Math.abs(z) - 3.6), s = 1 - e * e * 0.055 - Math.max(0, y - 2.2) * 0.075 - Math.max(0, 1.2 - y) * 0.06; const cr = y > 2.2 ? (1 - (x * x) / 5.2) * 0.1 : 0; return [x * s, y + cr, z]; };
  const body = smooth(shape(extr(null, 4.4, 0.2, sh), form));
  const gl = hatch ? [[2.55, 2.9], [0.35, 4.5], [-0.9, 4.72], [-3.6, 4.6], [-4.35, 4.25], [-4.95, 3.0]] : [[2.4, 2.72], [0.4, 4.2], [-0.7, 4.42], [-2.7, 4.35], [-4.35, 2.9]];
  const cab = (x, y, z) => { const s = 1 - Math.max(0, y - 2.8) * 0.13; return [x * s, y + (1 - (x * x) / 4) * 0.08, z - Math.sign(z) * 0 + (z < 0 ? (x * x) * 0.05 : 0)]; };
  const glass = smooth(shape(extr(gl, 3.95, 0.12), cab));
  const roofP = hatch ? [[0.2, 4.42], [-0.9, 4.66], [-3.6, 4.56], [-4.85, 4.35], [-4.8, 4.5], [-3.6, 4.78], [-0.9, 4.86], [0.55, 4.5]] : [[0.25, 4.12], [-0.7, 4.36], [-2.7, 4.28], [-2.95, 4.2], [-2.8, 4.45], [-0.7, 4.56], [0.6, 4.2]];
  const roof = smooth(shape(extr(roofP, 4.02, 0.06), cab));
  // sloupky jen po stranách, čelní a zadní sklo zůstanou volné
  const pil = (a, b, w) => mergeGeometries([-1, 1].map((s) => shape(extr([[a[0] - w, a[1]], [a[0] + w, a[1]], [b[0] + w, b[1]], [b[0] - w, b[1]]], 0.24, 0).translate(s * 1.9, 0, 0), cab).toNonIndexed()));
  const T = hatch ? 4.66 : 4.38, pillars = [pil([-1.35, 2.8], [-1.25, T], 0.11), hatch ? pil([-4.55, 2.9], [-4.0, 4.5], 0.34) : pil([-3.95, 2.8], [-2.85, 4.3], 0.3), pil([2.35, 2.72], [0.42, hatch ? 4.5 : 4.22], 0.12)].map((g) => { g.computeVertexNormals(); return g; });
  const mir = [-1, 1].map((s) => smooth(new THREE.SphereGeometry(0.3, 12, 8).scale(0.9, 0.7, 0.75).translate(s * 2.22, 3.05, -1.75)));
  const paint = strip([body, roof, ...pillars, ...mir]);
  const lines = []; for (const s of [-1, 1]) { for (const z of [-1.55, 1.3]) lines.push(box(0.02, 1.7, 0.035, s * 2.2, 1.95, z)); lines.push(box(0.05, 0.09, 0.42, s * 2.16, 2.5, 0.85), box(0.05, 0.09, 0.42, s * 2.12, 2.5, -1.15 + 4.0)); }
  const dark = [box(3.5, 0.5, 9.4, 0, 0.7, 0), box(2.9, 0.42, 0.12, 0, 1.25, -5.2), box(3.4, 0.3, 0.12, 0, 0.98, 5.22), box(1.9, 0.26, 0.1, 0, 1.92, -5.2), ...lines];
  const ty = [], rim = []; for (const s of [-1, 1]) for (const u of wz) {
    const prof = [[0.62, -0.34], [0.9, -0.36], [1.0, -0.26], [1.0, 0.26], [0.9, 0.36], [0.62, 0.34]].map(([a, b]) => new THREE.Vector2(a * WR, b));
    ty.push(smooth(new THREE.LatheGeometry(prof, 26).rotateZ(Math.PI / 2).translate(s * 1.86, 1.0, -u)));
    rim.push(smooth(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10).rotateZ(Math.PI / 2).translate(s * 2.16, 1.0, -u)));
    rim.push(smooth(new THREE.TorusGeometry(0.6, 0.055, 6, 26).rotateY(Math.PI / 2).translate(s * 2.18, 1.0, -u)));
    for (let k = 0; k < 5; k++) rim.push(new THREE.BoxGeometry(0.08, 0.56, 0.17).translate(0, 0.32, 0).rotateX((k / 5) * Math.PI * 2).translate(s * 2.15, 1.0, -u).toNonIndexed());
    dark.push(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 18).rotateZ(Math.PI / 2).translate(s * 1.82, 1.0, -u).toNonIndexed());
  }
  const lamp = (w, h, d, x, y, z) => smooth(new THREE.SphereGeometry(0.5, 14, 10).scale(w, h, d).translate(x, y, z));
  const front = [-1, 1].map((s) => lamp(1.0, 0.42, 0.7, s * 1.5, 1.98, -4.85)), back = [-1, 1].map((s) => (hatch ? lamp(0.95, 0.55, 0.6, s * 1.5, 2.45, 5.0) : lamp(1.0, 0.5, 0.6, s * 1.45, 2.2, 5.0)));
  // spáry kapoty a kufru, kliky, stěrače, maska, znak, mlhovky, výfuk, lemy blatníků
  const hood = (z) => (hatch ? 2.98 - (z > -2.5 ? 0 : (-2.5 - z) * 0.235) : 2.78 - (z > -2.4 ? 0 : (-2.4 - z) * 0.18)) + 0.09;
  for (const s of [-1, 1]) { const a = new THREE.BoxGeometry(0.03, 0.03, 2.1).rotateX(hatch ? -0.23 : -0.177).translate(s * 1.62, hood(-3.6), -3.6).toNonIndexed(); dark.push(a, new THREE.BoxGeometry(1.5, 0.05, 0.07).rotateZ(s * 0.05).rotateY(-0.12).translate(s * 0.75, hatch ? 3.12 : 2.93, -2.32).toNonIndexed()); dark.push(box(0.12, 0.34, 8.2, s * 2.12, 0.78, 0)); rim.push(box(0.05, 0.09, 0.42, s * 2.19, 2.52, -0.28), box(0.05, 0.09, 0.42, s * 2.17, 2.52, 2.1)); }
  for (let i = 0; i < 5; i++) rim.push(box(1.75 - i * 0.05, 0.035, 0.05, 0, 1.82 + i * 0.085, -5.27 + i * 0.012)); rim.push(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 16).rotateX(PI2 / 4).translate(0, 2.02, -5.3).toNonIndexed(), new THREE.CylinderGeometry(0.15, 0.15, 0.05, 16).rotateX(PI2 / 4).translate(0, 2.32, 5.33).toNonIndexed(), new THREE.CylinderGeometry(0.11, 0.11, 0.3, 10).rotateX(PI2 / 4).translate(-1.45, 0.72, 5.2).toNonIndexed());
  if (suv) for (const s of [-1, 1]) { rim.push(box(0.09, 0.09, 4.3, s * 1.42, 5.0, 1.6)); for (const u of wz) dark.push(new THREE.TorusGeometry(1.23, 0.1, 6, 20, Math.PI).rotateY(PI2 / 4).translate(s * 2.2, 0.98, -u).toNonIndexed()); }
  dark.push(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5).rotateX(0.9).translate(0, hatch ? 5.02 : 4.7, 2.2).toNonIndexed());
  // vnitřek: sedadla s opěrkami, palubní deska, volant, řidič
  const seat = (x, z) => [box(1.3, 0.4, 1.3, x, 2.35, z), new THREE.BoxGeometry(1.25, 1.6, 0.34).rotateX(0.2).translate(x, 3.1, z + 0.72).toNonIndexed(), box(0.6, 0.42, 0.24, x, 3.98, z + 0.92)];
  const inside = [...seat(-0.85, -0.35), ...seat(0.85, -0.35), box(3.1, 0.4, 1.3, 0, 2.35, 2.2), new THREE.BoxGeometry(3.1, 1.4, 0.34).rotateX(0.2).translate(0, 3.05, 2.95).toNonIndexed(), box(3.5, 0.5, 0.8, 0, 2.75, -1.95), new THREE.TorusGeometry(0.36, 0.045, 6, 18).rotateX(-0.45).translate(-0.85, 3.15, -1.35).toNonIndexed()];
  const man = [new THREE.SphereGeometry(0.33, 12, 10).scale(0.85, 1.1, 1).translate(-0.85, 3.85, -0.05).toNonIndexed()], coat = [new THREE.CapsuleGeometry(0.42, 0.55, 4, 10).scale(1.15, 1, 0.75).translate(-0.85, 2.98, 0.1).toNonIndexed(), ...[-1.2, -0.5].map((x) => new THREE.CapsuleGeometry(0.11, 0.85, 3, 8).rotateX(1.25).translate(x, 3.05, -0.75).toNonIndexed())];
  const plate = [box(1.35, 0.32, 0.05, 0, 1.5, 5.32), box(1.35, 0.32, 0.05, 0, 1.2, -5.3)];
  const out = { paint, glass: strip([glass]), dark: strip(dark), tyre: strip(ty), rim: strip(rim), front: strip(front), back: strip(back), plate: strip(plate), inside: strip(inside), man: strip(man), coat: strip(coat) };
  // vyšší stavba: nad koly se karoserie natáhne, kola a podvozek zůstanou
  if (tall !== 1) for (const k of ['paint', 'glass', 'rim', 'dark', 'front', 'back', 'inside', 'man', 'coat']) { const p = out[k].attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 2.02) p.setY(i, 2.02 + (y - 2.02) * tall + (van && y > 3 && p.getZ(i) > 0 ? 0.12 : 0)); } }
  return out;
}
// Skutečný poměr k lidem: dospělý měří 10 jednotek, osobní auto 22 na délku, 9 na šířku a necelých 9 na výšku.
// Karoserie se o něco protáhne, kola zůstanou kulatá.
export const CAR = { k: 1.76, len: 22.2, wid: 9, h: 8.4 };
function real(out, wz) {
  const ZS = 1.2, XS = 1.16;
  for (const [k, g] of Object.entries(out)) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const y = p.getY(i), c = Math.abs(x) > 1.4 && (k === 'tyre' || k === 'rim' || k === 'dark') ? wz.map((u) => -u).find((q) => Math.hypot(z - q, y - 1) < 1.03) : undefined;
    if (c !== undefined) { z = c * ZS + (z - c); x += Math.sign(x) * 0.2; } else { z *= ZS; x *= XS; } p.setXYZ(i, x * CAR.k, y * CAR.k, z * CAR.k); } g.computeBoundingSphere(); }
  return out;
}
const S = (o, hd) => { const m = new THREE.MeshStandardMaterial(o); m.userData.hd = hd; return m; };
const KIND = ['sedan', 'suv', 'hatch', 'sedan', 'van', 'hatch', 'suv']; let no = 0;
// tátova Mazda z Blenderu (tools/mazda.py): model se načte jednou, kola se otáčejí podle ujeté dráhy, řidič se zapíná zvlášť
let src = null; const mazdaLoad = () => src || (src = new GLTFLoader().loadAsync(new URL('../models/mazda.glb', import.meta.url).href).then((g) => {
  g.scene.traverse((o) => { if (!o.isMesh) return; const m = o.material, n = m.name; o.castShadow = n !== 'Lens' && n !== 'Plate'; o.receiveShadow = n !== 'Glass' && n !== 'Lens'; o.userData.hdSkip = true; if (n === 'Glass' || n === 'Lens') { m.transparent = true; m.depthWrite = false; m.side = THREE.FrontSide; o.renderOrder = n === 'Lens' ? 3 : 2; } }); return g.scene;
}));
// Mazda ve skutečné velikosti k lidem. Zadní nárazník zůstává na místě a auto roste dopředu,
// takže lano, závěs i místo křečka platí beze změny. grow() vrací, o kolik se střed posunul.
export const TAIL = 5.73;
export function grow(car, k) { car.scale.setScalar(k); return TAIL * (k - 1); }
// skupina pro lano a uzel: má původní měřítko a sedí u zadního nárazníku
export function towbar(car, k) { const o = new THREE.Group(); o.scale.setScalar(1 / k); o.position.z = TAIL * (k - 1) / k; car.add(o); return o; }
function mazda() {
  const g = new THREE.Group(), driver = new THREE.Group(); g.userData.hdCar = true; g.userData.driver = [driver]; g.add(driver);
  mazdaLoad().then((s) => {
    const m = s.clone(true), wheels = {}, last = new THREE.Vector3(), p = new THREE.Vector3(), f = new THREE.Vector3(); let first = true, turn = 0;
    for (const o of [...m.children]) { const k = o.name.split('_')[0]; if (k === 'Driver') driver.add(o); else { g.add(o); if (k.startsWith('Wheel')) (wheels[k] = wheels[k] || []).push(o); } }
    const body = g.children.find((o) => o.name === 'Body_Paint'); if (!body) return;
    body.onBeforeRender = () => { p.setFromMatrixPosition(g.matrixWorld); f.setFromMatrixColumn(g.matrixWorld, 2); const d = first ? 0 : p.clone().sub(last).dot(f); first = false; last.copy(p); if (Math.abs(d) < 1e-5 || Math.abs(d) > 6) return; turn += d / f.lengthSq() / (0.318 * 2.6); for (const l of Object.values(wheels)) for (const w of l) w.rotation.x = turn; };
  }).catch((e) => console.warn('Mazda se nenačetla', e));
  return g;
}
export function hdCar(color, hatch = false) {
  if (hatch) return mazda();
  const kind = KIND[no++ % KIND.length], G = cache[kind] || (cache[kind] = real(build(kind), kind === 'sedan' ? [3.3, -3.3] : [3.4, -3.3])), g = new THREE.Group(); g.userData.hdCar = true;
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; g.add(m); return m; };
  add(G.paint, S({ color }, ['car'])); add(G.dark, S({ color: 0x141518, roughness: 0.8 }, ['raw'])); add(G.tyre, S({ color: 0x18191a, roughness: 0.92 }, ['raw']));
  add(G.rim, S({ color: 0xa9adb2, metalness: 0.85, roughness: 0.32 }, ['raw'])); add(G.front, S({ color: 0xe8eef2, roughness: 0.08, metalness: 0.3, emissive: 0x333333 }, ['raw'])); add(G.back, S({ color: 0x9c0f14, roughness: 0.15, emissive: 0x2a0204 }, ['raw'])); add(G.plate, S({ color: 0xe8e8e4, roughness: 0.6 }, ['raw']));
  add(G.inside, S({ color: 0x2c2d30, roughness: 0.9 }, ['raw']), false); g.userData.driver = [add(G.man, S({ color: 0xb98a6c, roughness: 0.7 }, ['raw']), false), add(G.coat, S({ color: [0x35506e, 0x6b4a3a, 0x4a5a48][no % 3], roughness: 0.9 }, ['raw']), false)];
  const gl = S({ color: 0x27333a, roughness: 0.03, metalness: 0.75, transparent: true, opacity: 0.72 }, ['raw']); add(G.glass, gl).renderOrder = 2;
  return g;
}
// v zaparkovaném autě nikdo nesedí
export const empty = (g) => { for (const m of g.userData.driver || []) m.visible = false; return g; };
