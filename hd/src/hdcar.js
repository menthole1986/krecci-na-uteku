// Auta verze HD: zaoblená karoserie s blatníky, prosklená kabina, kola s ráfky a světla. Předek míří k -z jako u původních.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const cache = {};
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

function build(hatch) {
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
  const dark = [box(4.1, 0.5, 9.4, 0, 0.7, 0), box(2.9, 0.42, 0.12, 0, 1.25, -5.2), box(3.4, 0.3, 0.12, 0, 0.98, 5.22), box(1.9, 0.26, 0.1, 0, 1.92, -5.2), ...lines];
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
  const plate = [box(1.35, 0.32, 0.05, 0, 1.5, 5.32), box(1.35, 0.32, 0.05, 0, 1.2, -5.3)];
  return { paint, glass: strip([glass]), dark: strip(dark), tyre: strip(ty), rim: strip(rim), front: strip(front), back: strip(back), plate: strip(plate) };
}
const S = (o, hd) => { const m = new THREE.MeshStandardMaterial(o); m.userData.hd = hd; return m; };
export function hdCar(color, hatch = false) {
  const G = cache[hatch] || (cache[hatch] = build(hatch)), g = new THREE.Group(); g.userData.hdCar = true;
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); };
  add(G.paint, S({ color }, ['car'])); add(G.glass, S({ color: 0x0c1116 }, ['glass', 0x0c1116, 1])); add(G.dark, S({ color: 0x141518, roughness: 0.8 }, ['raw'])); add(G.tyre, S({ color: 0x18191a, roughness: 0.92 }, ['raw']));
  add(G.rim, S({ color: 0xa9adb2, metalness: 0.85, roughness: 0.32 }, ['raw'])); add(G.front, S({ color: 0xe8eef2, roughness: 0.08, metalness: 0.3, emissive: 0x333333 }, ['raw'])); add(G.back, S({ color: 0x9c0f14, roughness: 0.15, emissive: 0x2a0204 }, ['raw'])); add(G.plate, S({ color: 0xe8e8e4, roughness: 0.6 }, ['raw']));
  return g;
}
