// Společné pomůcky bonusů 2 až 14: rodina, úvodní scéna s replikami, srdíčka, jehličnan, sníh, ukazatele.
import * as PEOPLE from './hdpeople.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HD } from './hdset.js';
import { relative, heart, hdDog } from './hdfamily.js';
import { person, FAMILY, sheldon } from './bonus1.js';
import { skyWindow } from './hdbonus.js';
export * from './hdbonus.js';

export const NAMES = { lili: 'Lili', faflik: 'Faflík' };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (v) => { const u = clamp(v); return u * u * (3 - 2 * u); };
export const turnTo = (o, yaw, k) => { const d = yaw - o.rotation.y; o.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };
// surf: povrch pro drobnou kresbu (snow, sand, moon, rock, soil, stone...)
// lesklá plocha, ve které se zrcadlí skutečné věci (led)
export const glossy = (m, k) => { m.userData.glossy = k; return m; };
export const std = (color, o = {}, surf = null) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o }); if (surf) m.userData.surf = surf; return m; };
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
export function sprayer(L, n, color, size = 0.1, g = 16, geo = null) {
  const m = new THREE.InstancedMesh(geo || new THREE.IcosahedronGeometry(size, 0), std(color, { roughness: 1 }), n), o = new THREE.Object3D(), P = Array.from({ length: n }, () => ({ t: 9, l: 1, x: 0, y: -999, z: 0, a: 0, b: 0, c: 0 })); m.frustumCulled = false; m.userData.hdSkip = true; L.raw(m); let k = 0;
  return { add(x, y, z, vx, vy, vz, l = 0.7) { const s = P[k = (k + 1) % n]; s.t = 0; s.l = l; s.x = x; s.y = y; s.z = z; s.a = vx; s.b = vy; s.c = vz; },
    step(dt) { P.forEach((s, i) => { s.t += dt; if (s.t > s.l) o.scale.setScalar(0); else { s.b -= g * dt; s.x += s.a * dt; s.y += s.b * dt; s.z += s.c * dt; o.scale.setScalar(1.3 - s.t / s.l); } o.position.set(s.x, s.y, s.z); o.rotation.set(i, s.t * 5, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; } };
}
// ve vysoké rychlosti stačí projet těsně kolem semínka
export function magnet(G, p, r) { for (const k of G.pickups) if (Math.hypot(k.x - p.x, k.z - p.z) < r && Math.abs(k.y - p.y - 0.4) < r) { k.x = p.x; k.y = p.y + 0.4; k.z = p.z; } }
export function canvasTex(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export function banner(text, w, h, bg, fg = '#fff') { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), std(0xffffff, { side: THREE.DoubleSide, map: canvasTex(1024, Math.round(1024 * h / w), (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); for (let i = 0; i < 2; i++) for (let j = 0; j < W / 24; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(j * 24, i ? H - 14 : 0, 24, 14); } g.fillStyle = fg; g.font = `900 ${Math.round(H * 0.62)}px "Avenir Next", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H * 0.53, W * 0.92); }) })); }

// ---------- pomůcky bonusů 9 až 14
// own: kus přímo do levelu, mesh: kus do skupiny, kit(skupina): krátké přidávání dílů
export function maker(L) {
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; o.userData.hdSkip = true; return o; };
  return { mesh, own: (g, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(g, m); o.userData.hdSkip = true; return L.put(o, x, y, z, sh); }, kit: (parent) => (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = mesh(g, m, x, y, z); o.rotation.set(rx, ry, rz); parent.add(o); return o; } };
}
export const sphere = (r, a = 22, b = 16) => new THREE.SphereGeometry(r, a, b);
export const cyl = (r, h, r2 = r, n = 22) => new THREE.CylinderGeometry(r2, r, h, n);
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const light = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
// hvězdy na kouli kolem kamery
export function stars(L, n = 900, R = 900, size = 3) {
  const r = random(43), p = [], c = []; for (let i = 0; i < n; i++) { const y = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - y * y), k = 0.35 + r() * 0.65; p.push(Math.cos(a) * q * R, y * R, Math.sin(a) * q * R); c.push(k, k, k * (0.85 + r() * 0.3)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size, map: L.glowTexture(), vertexColors: true, transparent: true, depthWrite: false, fog: false })); m.frustumCulled = false; m.userData.hdSkip = true; m.renderOrder = -2; return L.raw(m);
}
// mnoho stejných kusů najednou: list [x, y, z, měřítko, otočení y, barva]
export function many(L, geo, mat, list, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color(); list.forEach(([x, y, z, s = 1, ry = 0, col], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (col !== undefined) m.setColorAt(i, c.set(col)); });
  m.computeBoundingSphere(); m.castShadow = shadow; m.receiveShadow = true; m.userData.hdSkip = true; return L.raw(m);
}
// ohňostroj: fire(x, y, z, barva) vypustí kouli jisker
export function fireworks(L, bursts = 7, per = 70) {
  const n = bursts * per, r = random(12), p = new Float32Array(n * 3).fill(-9999), c = new Float32Array(n * 3), v = new Float32Array(n * 3), B = Array.from({ length: bursts }, () => ({ t: 9 })), g = new THREE.BufferGeometry(), col = new THREE.Color(); let k = 0;
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5, map: L.glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.frustumCulled = false; m.userData.hdSkip = true; L.raw(m);
  return { fire(x, y, z, color, power = 13) { const b = B[k = (k + 1) % bursts]; b.t = 0; b.c = color; for (let i = k * per; i < (k + 1) * per; i++) { const yy = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - yy * yy), s = power * (0.85 + r() * 0.2); p.set([x, y, z], i * 3); v.set([Math.cos(a) * q * s, yy * s, Math.sin(a) * q * s], i * 3); } },
    step(dt) { B.forEach((b, j) => { b.t += dt; if (b.t > 3) return; const f = Math.max(0, 1 - b.t / 2.4); col.set(b.c || 0xffffff).multiplyScalar(f * 1.6); for (let i = j * per; i < (j + 1) * per; i++) { const a = i * 3, d = Math.exp(-dt * 1.3); v[a] *= d; v[a + 1] = v[a + 1] * d - 3.5 * dt; v[a + 2] *= d; p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt; c[a] = col.r; c[a + 1] = col.g; c[a + 2] = col.b; } }); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; } };
}
// dětský pokoj v noci pro závěrečné scény; s holčičími postelemi, oknem a kobercem. Podlaha je v y = 0, postel míří čelem k -z
export function bedroom(L, X, Z, { wall = 0x8fa6d8 } = {}) {
  const { own } = maker(L), W = 23, D = 18, H = 19, flat = (w, h, m, x, y, z, rx, ry) => { const o = own(new THREE.PlaneGeometry(w, h), m, X + x, y, Z + z, false); o.rotation.set(rx, ry, 0); o.receiveShadow = true; return o; };
  const wood = canvasTex(512, 512, (g) => { g.fillStyle = '#b98757'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(90,52,24,${0.05 + (i % 3) * 0.06})`; g.fillRect(i * 64, 0, 64, 512); g.fillStyle = 'rgba(50,28,12,.5)'; g.fillRect(i * 64, 0, 2, 512); } }, true); wood.repeat.set(4, 3);
  const dots = canvasTex(256, 256, (g) => { g.fillStyle = '#' + wall.toString(16).padStart(6, '0'); g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(255,255,255,.5)'; for (const [x, y] of [[40, 50], [170, 120], [90, 200]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 14, a = i * 0.628; g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); } g.fill(); } }, true); dots.repeat.set(6, 3);
  flat(W * 2, D * 2, std(0xffffff, { map: wood, roughness: 0.6 }), 0, 0, 0, -Math.PI / 2, 0); const wm = std(0xffffff, { map: dots, roughness: 0.95 }); flat(W * 2, H, wm, 0, H / 2, -D, 0, 0); flat(D * 2, H, wm, -W, H / 2, 0, 0, Math.PI / 2); flat(D * 2, H, wm, W, H / 2, 0, 0, -Math.PI / 2);
  const view = canvasTex(512, 512, (g) => { const k = g.createLinearGradient(0, 0, 0, 512); k.addColorStop(0, '#0b1638'); k.addColorStop(1, '#3d5591'); g.fillStyle = k; g.fillRect(0, 0, 512, 512); const r = random(5); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; g.fillRect(r() * 512, r() * 400, 2.5, 2.5); } g.shadowColor = '#fff'; g.shadowBlur = 46; g.fillStyle = '#fdf6da'; g.beginPath(); g.arc(350, 150, 62, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = 'rgba(190,180,150,.5)'; for (const [x, y, q] of [[330, 130, 12], [372, 160, 16], [345, 180, 8]]) { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); } });
  const pane = own(new THREE.PlaneGeometry(10, 9), HD.sky ? skyWindow({ night: 1, hills: 0.9, yaw: 3.6 }) : new THREE.MeshBasicMaterial({ map: view }), X + 9, 11, Z - D + 0.06, false), fr = std(0xf6f4ee, { roughness: 0.5 }); void pane; for (const [w, h, x, y] of [[11, 0.5, 9, 15.6], [11.6, 0.7, 9, 6.4], [0.5, 9.4, 4, 11], [0.5, 9.4, 14, 11], [0.35, 9, 9, 11], [10, 0.35, 9, 11]]) own(box(w, h, 0.5), fr, X + x, y, Z - D + 0.2);
  for (const [s, c] of [[-1, 0xe2739b], [1, 0xe2739b]]) for (let i = 0; i < 4; i++) own(cyl(0.45, 12, 0.35, 10), std(c, { roughness: 1 }), X + 9 + s * (5.4 + i * 0.62), 10.4, Z - D + 0.9);
  own(new THREE.CircleGeometry(8.5, 48).rotateX(-Math.PI / 2), std(0xf0c24e, { roughness: 1 }), X + 3, 0.03, Z + 6, false).receiveShadow = true; own(new THREE.RingGeometry(6.4, 7.4, 48).rotateX(-Math.PI / 2), std(0xffffff, { roughness: 1 }), X + 3, 0.05, Z + 6, false).receiveShadow = true;
  // dvě postele vedle sebe
  const beds = [[-13.6, 0x6fb7a8], [-3.4, 0xd98bb4]].map(([x, c]) => { const wd = std(0xd9b382, { roughness: 0.6 }), x0 = X + x, z0 = Z - 9; own(box(8, 1.2, 15), wd, x0, 1.8, z0); own(box(8.4, 5.4, 0.7), wd, x0, 2.9, z0 - 7.6); own(box(8.4, 3, 0.7), wd, x0, 1.9, z0 + 7.6); for (const q of [-3.6, 3.6]) own(box(0.7, 1.4, 0.7), wd, x0 + q, 0.7, z0 + 7.2); own(box(7.4, 1.1, 14.4), std(0xfaf7f0, { roughness: 1 }), x0, 2.9, z0); const pl = own(new THREE.SphereGeometry(1, 26, 16), std(0xffffff, { roughness: 1 }), x0, 3.75, z0 - 5.3); pl.scale.set(3, 0.75, 1.7); return { x: x0, z: z0, c }; });
  // noční lampička
  const lamp = new THREE.PointLight(0xffc98a, 170, 46, 1.7); lamp.position.set(X + 3.6, 8, Z - 12); L.raw(lamp); own(box(3.2, 4, 3.2), std(0xf3ead8), X + 3.7, 2, Z - 15); own(cyl(0.7, 0.3), std(0xc9a24a, { metalness: 0.7, roughness: 0.3 }), X + 3.7, 4.15, Z - 15); own(cyl(0.12, 1.6), std(0xc9a24a), X + 3.7, 5, Z - 15); own(cyl(1.3, 1.5, 0.8), light(0xffe0a8), X + 3.7, 6.3, Z - 15, false);
  return { beds, lamp };
}
