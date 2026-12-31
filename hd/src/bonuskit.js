// Společné pomůcky bonusů 2 až 8: rodina, úvodní scéna s replikami, srdíčka, jehličnan, sníh, ukazatele.
import * as PEOPLE from './hdpeople.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HD } from './hdset.js';
import { relative, heart, hdDog } from './hdfamily.js';
import { person, FAMILY, sheldon } from './bonus1.js';

export const NAMES = { lili: 'Lili', faflik: 'Faflík' };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (v) => { const u = clamp(v); return u * u * (3 - 2 * u); };
export const turnTo = (o, yaw, k) => { const d = yaw - o.rotation.y; o.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
export const skip = (o) => { o.traverse((m) => { m.userData.hdSkip = true; }); return o; };
export function random(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// člen rodiny; k zvětší postavu pro levely, kde je svět větší než křeček
export function kin(L, who, x, z, { yaw = 0, k = 1, y = 0 } = {}) {
  let o;
  if (HD.pbr) o = relative(L, who, { h: FAMILY[who].h * k }); else { o = L.put(person(L, FAMILY[who]), 0, 0, 0); o.scale.setScalar(k); o.userData.fam = {}; }
  o.position.set(x, y, z); o.rotation.y = yaw; return o;
}
// ruce nahoru a mávání fungují v obou vzhledech
export function cheer(o, up, t) { if (HD.pbr) o.userData.fam.up = up; else o.userData.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * up * (2.3 + Math.sin(t * 9 + i) * 0.35); }); }
// postava jde k cíli; vrátí true, když došla
export function go(o, x, z, v, dt) { const dx = x - o.position.x, dz = z - o.position.z, d = Math.hypot(dx, dz); if (d < 0.1) return true; const s = Math.min(d, v * dt); o.position.x += dx / d * s; o.position.z += dz / d * s; turnTo(o, Math.atan2(dx, dz), dt * 8); return false; }
export const dog = (L) => (HD.pbr ? hdDog(L) : L.put(sheldon(L), 0, 0, 0));

// repliky: [čas, text]; vrací funkci, která je ve scéně postupně ukáže
export function lines(list, ms = 2400) { let i = 0; return (t, toast) => { while (i < list.length && t >= list[i][0]) toast(list[i++][1], ms); }; }
// úvodní záběr: kamera přejede od A k B a řekne, o co jde
export function opening(L, { from, to, says, time = 6, step }) {
  const say = lines(says);
  L.intro({ cam: from, step(dt, c) { const u = smooth(c.t / (time - 0.6)); c.cam(from.map((a, i) => a + (to[i] - a) * u)); say(c.t, c.toast); if (step) step(dt, c); return c.t > time; } });
}
// srdíčka stoupající kolem místa
export function hearts(L, n = 10, r = 0.4) {
  const list = Array.from({ length: n }, (_, i) => L.put(HD.pbr ? heart(r) : L.M.sph(r * 0.7, 0xff4f7b, 1, 1, 0.5), 0, -500 - i, 0, false));
  return (t, x, y, z, w = 3) => list.forEach((m, i) => { const a = (t - i * 0.23) % (n * 0.23 + 0.4); if (t < i * 0.23 || a > 2.2) { m.position.y = -500; return; } m.position.set(x + Math.sin(i * 2.4) * w + Math.sin(a * 4 + i) * 0.25, y + a * 2.4, z + Math.cos(i * 2.4) * w); m.rotation.y = a * 2; });
}
export function glow(L, color, size, opacity = 0.7) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: L.glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(size); s.raycast = () => {}; return s; }
// znak nad hlavou nebo ve vzduchu
export function badge(L, text, color, size = 1.4) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.font = '900 88px "Avenir Next", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 69);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.setScalar(size); s.renderOrder = 5; s.visible = false; return L.raw(s);
}
// šipka na zemi u křečka, která ukazuje k cíli, když zbývá málo věcí
export function pointer(L, color = 0xffd23f) {
  const sh = new THREE.Shape(); sh.moveTo(0, 0.55); sh.lineTo(0.42, -0.1); sh.lineTo(0.15, -0.1); sh.lineTo(0.15, -0.5); sh.lineTo(-0.15, -0.5); sh.lineTo(-0.15, -0.1); sh.lineTo(-0.42, -0.1);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })); m.visible = false; L.raw(m);
  return (p, target) => { m.visible = !!target; if (!target) return; const a = Math.atan2(target.x - p.x, target.z - p.z); m.position.set(p.x + Math.sin(a) * 1.9, p.y + 0.35, p.z + Math.cos(a) * 1.9); m.rotation.y = a; };
}

// ---------- jehličnan: větve jsou z tisíců jehliček, snow 0 až 1 je kolik na nich leží sněhu
const branchGeo = {};
function branch(snow) {
  const key = snow ? 's' : 'g'; if (branchGeo[key]) return branchGeo[key].clone();
  const r = random(snow ? 71 : 23), pos = [], nor = [], col = [], c = new THREE.Color(), d = new THREE.Vector3(), s = new THREE.Vector3(), a = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const tri = (p, q, w, n, k) => { s.crossVectors(d.subVectors(q, p), n).normalize().multiplyScalar(w); for (const [v, e] of [[p, 1], [p, -1], [q, 0]]) { pos.push(v.x + s.x * e, v.y + s.y * e, v.z + s.z * e); nor.push(n.x, n.y, n.z); col.push(k.r, k.g, k.b); } };
  const twig = (from, dir, len, n) => {
    if (snow) n = Math.ceil(n * 0.5);   // zasněžené smrky stojí dál, stačí jim míň a širších jehliček
    for (let i = 0; i < n; i++) {
      const u = (i + r()) / n, base = from.clone().addScaledVector(dir, u * len); a.set(r() - 0.5, r() * 0.7 - 0.25, r() - 0.5).normalize();
      const tip = base.clone().addScaledVector(dir, 0.055).addScaledVector(a, 0.075 + r() * 0.03);
      if (snow && r() < 0.42) c.setRGB(0.86, 0.9, 0.97); else c.setHSL(0.33 + r() * 0.05, 0.42 + r() * 0.15, 0.09 + r() * 0.1 + u * 0.03);
      tri(base, tip, snow ? 0.019 : 0.011, a.clone().add(up).normalize(), c);
    }
    c.setRGB(0.12, 0.075, 0.04); tri(from, from.clone().addScaledVector(dir, len), 0.012, up, c);
  };
  // hlavní větev podél +x se svěšeným koncem a postranní větvičky
  const at = (u) => new THREE.Vector3(u, 0.05 - u * u * 0.22, 0), dirAt = (u) => new THREE.Vector3(1, -u * 0.44, 0).normalize();
  for (let i = 0; i < 6; i++) twig(at(i / 6), dirAt(i / 6), 0.18, 16);
  for (let i = 1; i < 11; i++) for (const sg of [-1, 1]) { const u = i / 11.5, l = 0.42 * (1 - u * 0.72); twig(at(u), new THREE.Vector3(0.75, -0.12 - u * 0.25, sg * 0.85).normalize(), l, Math.round(16 + l * 34)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  branchGeo[key] = g; return g.clone();
}
// h výška, r poloměr dole; vrátí funkci poloměru podle výšky
export function fir(L, x, y, z, h, r, { snow = 0, dense = 1, seed = 5 } = {}) {
  const radius = (v) => Math.max(0.05, r * Math.pow(1 - clamp((v - h * 0.07) / (h * 0.93)), 0.86));
  const trunk = L.put(L.M.cyl(r * 0.085, h, 0x4c3524, r * 0.015), x, y + h / 2, z);
  if (!HD.pbr) { for (let i = 0; i < 5; i++) { const v = i / 5, m = new THREE.Mesh(new THREE.ConeGeometry(radius(h * (0.08 + v * 0.9)) * 0.92, h * 0.34, 14), std(snow && i % 2 ? 0xe8f1f7 : 0x2f7d43)); L.put(m, x, y + h * (0.2 + v * 0.17), z); } return { radius, trunk }; }
  const rnd = random(seed), rows = Math.round(13 * dense), items = [], o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < rows; i++) { const v = 0.08 + (i / rows) * 0.88, R = radius(h * v), n = Math.max(4, Math.round((6 + (1 - v) * 9) * dense)); for (let j = 0; j < n; j++) items.push([h * v + (rnd() - 0.5) * h * 0.04, (j + rnd() * 0.6) / n * 6.283 + i * 0.7, R * (0.88 + rnd() * 0.2), v]); }
  const m = new THREE.InstancedMesh(branch(snow > 0), std(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 }), items.length); m.userData.hdSkip = true; m.receiveShadow = true; m.castShadow = !snow || !L.touch;
  items.forEach(([v, a, R, q], i) => { o.position.set(x, y + v, z); o.rotation.set(0, -a, 0.28 * q + (rnd() - 0.5) * 0.12, 'YXZ'); const w = R * (0.75 + rnd() * 0.25); o.scale.set(R, w, Math.max(w, R * 0.9)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(0.8 + rnd() * 0.5)); });
  m.computeBoundingSphere(); L.raw(m); return { radius, trunk, mesh: m };
}

// ---------- padající sníh kolem kamery
export function snowfall(L, n = 700, R = 34, H = 26) {
  const r = random(9), p = new Float32Array(n * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) p.set([(r() - 0.5) * 2 * R, r() * H, (r() - 0.5) * 2 * R], i * 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map: L.glowTexture(), color: 0xffffff, size: 0.34, transparent: true, opacity: 0.85, depthWrite: false })); m.frustumCulled = false; m.userData.hdSkip = true; L.raw(m); let t = 0;
  const wrap = (v, w) => ((v + w) % (2 * w) + 2 * w) % (2 * w) - w;
  return (dt, x, z, y = 0) => { t += dt; for (let i = 0; i < n; i++) { p[i * 3 + 1] -= (1.6 + (i % 5) * 0.35) * dt; if (p[i * 3 + 1] < 0) p[i * 3 + 1] += H; p[i * 3] += Math.sin(t * 0.8 + i) * 0.4 * dt; const wx = wrap(p[i * 3] - x, R) + x, wz = wrap(p[i * 3 + 2] - z, R) + z; p[i * 3] = wx; p[i * 3 + 2] = wz; } g.attributes.position.needsUpdate = true; m.position.y = y; };
}
// barevná baňka s kovovou čepičkou
export function bauble(L, r, color) { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(r, 26, 18), std(color, { roughness: 0.16, metalness: 0.45 })), c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.24, r * 0.26, 14), std(0xe0b84c, { roughness: 0.3, metalness: 0.9 })); c.position.y = r * 1.05; g.add(m, c); g.traverse((o) => { o.castShadow = true; }); return skip(g); }
// dárek s mašlí
export function gift(L, x0, y0, z0, x1, y1, z1, color, ribbon, solid = true) {
  if (solid) L.block(x0, y0, z0, x1, y1, z1, 0, { hide: true });
  const g = new THREE.Group(), w = x1 - x0, h = y1 - y0, d = z1 - z0, add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }, rb = std(ribbon, { roughness: 0.35 }), t = Math.min(w, d) * 0.13;
  add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color, { roughness: 0.45 })), 0, h / 2, 0); add(new THREE.Mesh(new THREE.BoxGeometry(t, h + 0.03, d + 0.03), rb), 0, h / 2, 0); add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, t), rb), 0, h / 2, 0);
  for (const s of [-1, 1]) { const b = add(new THREE.Mesh(new THREE.TorusGeometry(t * 1.1, t * 0.3, 8, 18).scale(1, 0.7, 1.6), rb), s * t * 1.1, h + t * 0.6, 0); b.rotation.z = s * 0.45; }
  g.position.set((x0 + x1) / 2, y0, (z0 + z1) / 2); skip(g); return L.raw(g);
}
export { mergeGeometries };
// slije pevné díly skupiny podle materiálu do pár velkých kusů, telefon pak kreslí mnohem méně věcí
export function bake(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map(), gone = [];
  g.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || m.userData.keep || Array.isArray(m.material)) return; for (let q = m.parent; q && q !== g; q = q.parent) if (q.userData.hdPerson || q.userData.arms) return; const k = m.material.uuid + m.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(m); });
  for (const list of by.values()) { if (list.length < 2) continue; const geo = list.map((m) => { let q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); }); const o = new THREE.Mesh(mergeGeometries(geo), list[0].material); o.castShadow = list[0].castShadow; o.receiveShadow = true; o.userData.hdSkip = true; g.add(o); gone.push(...list); }
  for (const m of gone) m.parent.remove(m); return g;
}

// ---------- les: jeden tvar smrku v tisících kopií po kusech, aby se kreslilo jen to, co je vidět
const treeGeo = {};
export function treeGeometry(snow, fine = true) {
  const key = (snow ? 's' : 'g') + fine; if (treeGeo[key]) return treeGeo[key].clone();
  const r = random(snow ? 19 : 47), pos = [], nor = [], col = [], c = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0);
  const tri = (a, b, d, n, k) => k.forEach(([l, w], i) => { const v = [a, b, d][i]; pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); if (w) c.setRGB(0.80 + l * 0.12, 0.85 + l * 0.1, 0.93 + l * 0.06); else c.setHSL(0.31 + l * 0.05, 0.42, 0.045 + l * 0.13); col.push(c.r, c.g, c.b); });
  const N = fine === 'far' ? 9 : fine ? 21 : 15; for (let i = 0; i < N; i++) {
    const v = 0.09 + (i / N) * 0.87, R = Math.pow(1 - v, 0.82), n = Math.round((13 - v * 7) * (fine === 'far' ? 0.75 : fine ? 1.35 : 1));
    for (let j = 0; j < n; j++) {
      const a = (j + r() * 0.5) / n * 6.283 + i * 0.9, l = R * (0.84 + r() * 0.3), w = l * 2.5 / n + 0.05, dx = Math.cos(a), dz = Math.sin(a), drop = 0.035 + (1 - v) * 0.05, at = (s, q = 0) => V(dx * l * s - dz * q, v + 0.03 - drop * s * s * 1.5 - Math.abs(q) * 0.05, dz * l * s + dx * q), nn = V(dx * 0.55, 0.85, dz * 0.55).normalize();
      for (let s = 0; s < 3; s++) { const s0 = s / 3, s1 = (s + 1) / 3, wide = w * [0.75, 0.95, 0.55][s]; for (const g of [-1, 1]) { const white = snow && r() < 0.52, k = 0.15 + s * 0.2 + r() * 0.2; tri(at(s0), at(s1), at(s1 * 0.97 + 0.02, g * wide), nn, [[s0 * 0.4, false], [k, white], [k + 0.25, white]]); } }
    }
  }
  const core = new THREE.ConeGeometry(0.5, 0.86, 9, 1, true).translate(0, 0.52, 0).toNonIndexed(), q = core.attributes.position, m = core.attributes.normal; for (let i = 0; i < q.count; i++) { pos.push(q.getX(i), q.getY(i), q.getZ(i)); nor.push(m.getX(i), m.getY(i), m.getZ(i)); c.setRGB(0.018, 0.03, 0.016); col.push(c.r, c.g, c.b); }
  const t = new THREE.CylinderGeometry(0.035, 0.085, 0.2, 7, 1, true).translate(0, 0.08, 0).toNonIndexed(), tp = t.attributes.position, tn = t.attributes.normal; for (let i = 0; i < tp.count; i++) { pos.push(tp.getX(i), tp.getY(i), tp.getZ(i)); nor.push(tn.getX(i), tn.getY(i), tn.getZ(i)); col.push(0.09, 0.055, 0.035); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); treeGeo[key] = g; return g.clone();
}
// list: [x, y, z, výška, poloměr]
export function forest(L, list, { snow = false, chunk = 90, fine = !L.touch } = {}) {
  const by = new Map(), r = random(31), o = new THREE.Object3D(), c = new THREE.Color(), geo = treeGeometry(snow, fine), mat = std(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.6 });
  for (const t of list) { const k = Math.floor(t[0] / chunk) + (t[2] < 0 ? '-' : '+'); if (!by.has(k)) by.set(k, []); by.get(k).push(t); }
  for (const l of by.values()) { const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach(([x, y, z, h, w], i) => { o.position.set(x, y, z); o.rotation.set((r() - 0.5) * 0.05, r() * 6.28, (r() - 0.5) * 0.05); o.scale.set(w, h, w); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const s = 0.8 + r() * 0.45; m.setColorAt(i, snow ? c.setScalar(Math.min(1.05, s)) : c.setRGB(s * (0.92 + r() * 0.35), s, s * 0.9)); }); m.computeBoundingSphere(); m.castShadow = !L.touch; m.receiveShadow = true; m.userData.hdSkip = true; L.raw(m); }
}
// pletená šála kolem krku s volným koncem
export const scarf = (p, c) => { const g = new THREE.Group(), m = std(c, { roughness: 1 }), a = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.021, 10, 26).rotateX(Math.PI / 2).scale(1.05, 1.25, 1.1), m), b = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.15, 0.014), m); a.position.set(0, 0.006, 0.004); b.position.set(0.03, -0.075, 0.075); b.rotation.x = -0.12; g.add(a, b); skip(g); (p.gear = p.gear || []).push([PEOPLE.BONE.Neck ?? PEOPLE.BONE.Spine2, g]); p.o.add(g); };
// sníh nebo listí odletující od křečka
export function sprayer(L, n, color, size = 0.1, g = 16) {
  const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size, 0), std(color, { roughness: 1 }), n), o = new THREE.Object3D(), P = Array.from({ length: n }, () => ({ t: 9, l: 1, x: 0, y: -999, z: 0, a: 0, b: 0, c: 0 })); m.frustumCulled = false; m.userData.hdSkip = true; L.raw(m); let k = 0;
  return { add(x, y, z, vx, vy, vz, l = 0.7) { const s = P[k = (k + 1) % n]; s.t = 0; s.l = l; s.x = x; s.y = y; s.z = z; s.a = vx; s.b = vy; s.c = vz; },
    step(dt) { P.forEach((s, i) => { s.t += dt; if (s.t > s.l) o.scale.setScalar(0); else { s.b -= g * dt; s.x += s.a * dt; s.y += s.b * dt; s.z += s.c * dt; o.scale.setScalar(1.3 - s.t / s.l); } o.position.set(s.x, s.y, s.z); o.rotation.set(i, s.t * 5, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; } };
}
// ve vysoké rychlosti stačí projet těsně kolem semínka
export function magnet(G, p, r) { for (const k of G.pickups) if (Math.hypot(k.x - p.x, k.z - p.z) < r && Math.abs(k.y - p.y - 0.4) < r) { k.x = p.x; k.y = p.y + 0.4; k.z = p.z; } }
export function canvasTex(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export function banner(text, w, h, bg, fg = '#fff') { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), std(0xffffff, { side: THREE.DoubleSide, map: canvasTex(1024, Math.round(1024 * h / w), (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); for (let i = 0; i < 2; i++) for (let j = 0; j < W / 24; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(j * 24, i ? H - 14 : 0, 24, 14); } g.fillStyle = fg; g.font = `900 ${Math.round(H * 0.62)}px "Avenir Next", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H * 0.53, W * 0.92); }) })); }
