// Lidé verze HD: skutečné postavy (Microsoft Rocketbox, licence MIT) s vlastní kostrou a pohybem.
// Model se dívá k +z, chodidla má na y = 0, výška postavy je 1 a na velikost světa se jen zvětší.
import * as SND from './hdsound.js';
import * as THREE from 'three';
import { HD, qualityName } from './hdset.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const DIR = new URL('../people/', import.meta.url).href, TAG = new URL(import.meta.url).search;
let DATA = null, ready = null; const models = {}, actors = [];
export const ADULTS = ['Female_Adult_01', 'Male_Adult_02', 'Female_Adult_05', 'Male_Adult_06', 'Female_Adult_14', 'Male_Adult_03', 'Female_Adult_09', 'Male_Adult_17', 'Female_Adult_04', 'Male_Adult_14', 'Business_Female_02', 'Male_Adult_04'];
export const KIDS = ['Male_Child_01', 'Female_Child_01', 'Male_Child_02'];
export const on = () => HD.pbr;
export const load = () => ready || (ready = fetch(`${DIR}people.json${TAG}`).then((r) => r.json()).then((d) => { DATA = d; }).catch((e) => { ready = null; console.warn('postavy se nenačetly', e); }));

const B = {}; ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['L', 'R'].flatMap((s) => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Finger1', 'Finger11', 'Thigh', 'Calf', 'Foot', 'Toe0'].map((b) => s + b))].forEach((n, i) => { B[n] = i; });
const NB = 26, UPPER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 16, 17, 18, 19, 20, 21];

// podoba navíc: stejné tělo s přebarvenou texturou a bez některých částí (rodina v hdfamily.js)
const VAR = {}; export const variant = (name, o) => { VAR[name] = o; };
async function model(alias) {
  await load(); if (!DATA) return null; const look = VAR[alias], name = look ? look.base : alias;
  const d = DATA.people[name], buf = await fetch(`${DIR}${name}.bin${TAG}`).then((r) => r.arrayBuffer());
  const ST = 22, dv = new DataView(buf), pos = new Float32Array(d.n * 3), uv = new Float32Array(d.n * 2), nor = new Int8Array(d.n * 3), si = new Uint8Array(d.n * 4), sw = new Uint8Array(d.n * 4);
  for (let i = 0; i < d.n; i++) {
    const o = i * ST;
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = dv.getInt16(o + k * 2, true) / 24000; nor[i * 3 + k] = dv.getInt8(o + 10 + k); }
    uv[i * 2] = dv.getUint16(o + 6, true) / 65535; uv[i * 2 + 1] = dv.getUint16(o + 8, true) / 65535;
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = dv.getUint8(o + 14 + k); sw[i * 4 + k] = dv.getUint8(o + 18 + k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  let ix = new Uint16Array(buf.slice(d.n * ST)), ni = d.i; if (look && look.drop) { const a = []; ni = 0; for (let i = 0; i < ix.length; i += 3) { if ([0, 1, 2].every((k) => look.drop(uv[ix[i + k] * 2], uv[ix[i + k] * 2 + 1]))) continue; a.push(ix[i], ix[i + 1], ix[i + 2]); if (i < d.i) ni += 3; } ix = new Uint16Array(a); }
  g.setIndex(new THREE.BufferAttribute(ix, 1)); g.addGroup(0, ni, 0); if (d.j) g.addGroup(ni, ix.length - ni, 1); if (look && look.shape) look.shape(g);
  const rp = d.bones.map((b) => new V3(...b[2])), rq = d.bones.map((b) => new Q4(...b[3]).normalize()), par = d.bones.map((b) => b[1]);
  const off = d.bones.map((b, i) => (par[i] < 0 ? rp[i].clone() : rp[i].clone().sub(rp[par[i]]).applyQuaternion(rq[par[i]].clone().invert())));
  const inv = d.bones.map((b, i) => new THREE.Matrix4().compose(rp[i], rq[i], new V3(1, 1, 1)).invert());
  const img = await new THREE.ImageLoader().loadAsync(`${DIR}${name}.webp${TAG}`), k = /high|ultra/.test(qualityName()) || look ? 1 : 0.5;
  const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; const c2 = c.getContext('2d', { willReadFrequently: !!look }); c2.drawImage(img, 0, 0, c.width, c.height); if (look) look.paint(c2, c.width, c.height);
  const map = new THREE.CanvasTexture(c); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.userData.kind = 'steel';
  const leg = rp[B.LThigh].distanceTo(rp[B.LCalf]) + rp[B.LCalf].distanceTo(rp[B.LFoot]);
  return { d, g, map, rp, rq, par, off, inv, leg, toeY: rp[B.LToe0].y, sphere: new THREE.Sphere(new V3(0, 0.5, 0), 0.85) };
}
const getModel = (n) => models[n] || (models[n] = model(n).catch((e) => { console.warn(n, e); delete models[n]; return null; }));

// barva svršku se dá pootočit, aby dva stejní lidé nevypadali stejně; kůže a vlasy zůstanou
const HUE = `#include <map_fragment>
 if (uHue != 0.0 && vMapUv.x < 0.666 && vRest > 0.5 && vRest < 0.9) { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), s = (mx - mn) / max(mx, 0.001);
  float skin = step(c.b, c.g) * step(c.g, c.r) * step(0.12, c.r) * step(s, 0.86); float a = uHue * (1.0 - skin) * smoothstep(0.12, 0.3, s); vec3 k = vec3(0.57735); diffuseColor.rgb = max(vec3(0.0), c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a))); }`;
function material(map, hair, hue) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: hair ? 0.62 : 0.8, metalness: 0, alphaTest: hair ? 0.42 : 0, side: hair ? THREE.DoubleSide : THREE.FrontSide }); m.name = 'Skin'; if (!hair) m.defines.HD_SSS = 1; const base = m.onBeforeCompile;
  m.onBeforeCompile = function (sh, r) { base.call(m, sh, r); sh.uniforms.uHue = { value: hue }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position.y;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRest; uniform float uHue;').replace('#include <map_fragment>', HUE); };
  m.customProgramCacheKey = () => 'person'; return m;
}

const qa = new Q4(), qb = new Q4(), va = new V3(), vb = new V3(), vc = new V3(), vd = new V3(), ve = new V3(), ONE = new V3(1, 1, 1);
export class Person {
  constructor(name, { h = 10, hue = 0 } = {}) {
    this.name = name; this.h = h; this.o = new THREE.Group(); this.o.userData.hdPerson = this; this.m = null; this.t = Math.random() * 10; this.female = /Female/.test(name);
    this.q = Array.from({ length: NB }, () => new Q4()); this.p = Array.from({ length: NB }, () => new V3()); this.pel = new V3(); this.bones = Array.from({ length: NB }, () => ({ matrixWorld: new THREE.Matrix4() }));
    getModel(name).then((m) => {
      if (!m || this.dead) return;
      const mats = [material(m.map, false, hue), material(m.map, true, 0)], s = this.mesh = new THREE.SkinnedMesh(m.g, mats);
      s.bindMode = 'detached'; s.bind(new THREE.Skeleton(this.bones, m.inv), new THREE.Matrix4()); s.boundingSphere = m.sphere; s.boundingBox = new THREE.Box3(new V3(-0.6, 0, -0.6), new V3(0.6, 1.1, 0.6));
      s.castShadow = s.receiveShadow = true; s.userData.hdSkip = true; s.scale.setScalar(h); this.m = m; this.o.add(s); this.rest(); this.show(); if (this.onload) this.onload();
    });
  }
  rest() { const m = this.m; for (let i = 0; i < NB; i++) this.q[i].copy(m.rq[i]); this.pel.copy(m.rp[0]); return this; }
  // vzorek animace v čase t; w < 1 ho přimíchá k tomu, co už v póze je
  clip(name, t, w = 1, only = null) {
    const a = DATA.anims[name], n = a.q.length - 1, f = (((t * a.fps) % n) + n) % n, i = Math.floor(f), u = f - i, A = a.q[i], C = a.q[i + 1], L = this.m.leg;
    for (let b = 0; b < NB; b++) { if (only && !only.includes(b)) continue; const k = b * 4; qa.set(A[k], A[k + 1], A[k + 2], A[k + 3]); qb.set(C[k], C[k + 1], C[k + 2], C[k + 3]); if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w); qa.slerp(qb, u).normalize(); if (w >= 1) this.q[b].copy(qa); else this.q[b].slerp(qa, w); }
    if (!only) { const P = a.p[i], R = a.p[i + 1]; va.set((P[0] + (R[0] - P[0]) * u) * L, (P[1] + (R[1] - P[1]) * u) * L + this.m.toeY, (P[2] + (R[2] - P[2]) * u) * L); if (w >= 1) this.pel.copy(va); else this.pel.lerp(va, w); }
    return this;
  }
  // rychlost animace ve světových jednotkách za sekundu
  speed(name) { return DATA && this.m ? DATA.anims[name].v * this.m.leg * this.h : 5; }
  turn(ids, axis, ang) { qa.setFromAxisAngle(axis, ang); for (const i of ids) this.q[i].premultiply(qa); return this; }
  fk() { const m = this.m; this.p[0].copy(this.pel); for (let i = 1; i < NB; i++) { const r = m.par[i]; this.p[i].copy(m.off[i]).applyQuaternion(this.q[r]).add(this.p[r]); } return this; }
  // dvoukloubové dotažení: konec končetiny (kotník, zápěstí) na místo T, kloub se ohne směrem pole
  ik(a, b, c, T, pole) {
    const P = this.p, l1 = va.subVectors(P[b], P[a]).length(), l2 = vb.subVectors(P[c], P[b]).length(); vc.subVectors(T, P[a]); const d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, vc.length())); vc.normalize();
    vd.copy(pole).addScaledVector(vc, -vc.dot(pole)).normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    ve.copy(P[a]).addScaledVector(vc, x).addScaledVector(vd, y); const end = vc.multiplyScalar(d).add(P[a]);
    qa.setFromUnitVectors(va.normalize(), vb.subVectors(ve, P[a]).normalize()); const old = vd.subVectors(P[c], P[b]).normalize().clone();
    this.q[a].premultiply(qa); P[b].copy(ve); qb.setFromUnitVectors(old, vb.subVectors(end, ve).normalize()); this.q[b].premultiply(qb); P[c].copy(end); return this;
  }
  // nohy a ruce v póze: cíl je kotník nebo zápěstí v prostoru modelu
  leg(s, T, pole = FWD) { this.ik(B[s + 'Thigh'], B[s + 'Calf'], B[s + 'Foot'], T, pole); this.p[B[s + 'Toe0']].copy(this.m.off[B[s + 'Toe0']]).applyQuaternion(this.q[B[s + 'Foot']]).add(this.p[B[s + 'Foot']]); return this; }
  arm(s, T, pole = DOWN) { this.ik(B[s + 'UpperArm'], B[s + 'Forearm'], B[s + 'Hand'], T, pole); for (const f of ['Finger1', 'Finger11']) { const i = B[s + f], r = this.m.par[i]; this.p[i].copy(this.m.off[i]).applyQuaternion(this.q[r]).add(this.p[r]); } return this; }
  grip(s) { qa.copy(this.q[B[s + 'Forearm']]); for (const f of ['Finger1', 'Finger11']) this.p[B[s + f]].copy(this.p[B[s + 'Hand']]).addScaledVector(va.subVectors(this.p[B[s + f]], this.p[B[s + 'Hand']]), 0.9); return this; }
  apply() { for (let i = 0; i < NB; i++) this.bones[i].matrixWorld.compose(this.p[i], this.q[i], ONE); if (this.gear) for (const [b, o] of this.gear) { o.position.copy(this.p[b]).multiplyScalar(this.h); o.quaternion.copy(this.q[b]).multiply(qa.copy(this.m.rq[b]).invert()); o.scale.setScalar(this.h); } return this; }
  show() { this.fk(); return this.apply(); }
  // chodidlo ve světě: špička a kotník
  foot(s, out) { const a = this.p[B[s + 'Foot']], t = this.p[B[s + 'Toe0']], c = Math.cos(this.o.rotation.y), n = Math.sin(this.o.rotation.y), h = this.h, o = this.o.position; const W = (v) => [o.x + (v.x * c + v.z * n) * h, o.y + v.y * h, o.z + (-v.x * n + v.z * c) * h]; out.a = W(a); out.t = W(t); return out; }
}
export const FWD = new V3(0, 0, 1), DOWN = new V3(0, -1, 0), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
export const BONE = B, UP_BODY = UPPER;

// ---------- herci: kdo se hýbe, má funkci step(dt, čas); volá se při každém snímku
export function actor(step, pos, far = 110) { const a = { step, pos, far, t: Math.random() * 20, n: 0 }; actors.push(a); return a; }
export function clear() { actors.length = 0; }
export function update(dt, G, cam) {
  if (!G || G.state === 'pause') return; dt = Math.min(dt, 0.1);
  for (const a of actors) { a.t += dt; const d = a.pos ? Math.hypot(a.pos.x - cam.x, a.pos.z - cam.z) : 0; a.acc = (a.acc || 0) + dt; if (d > a.far && ++a.n % 6) continue; if (d > a.far * 0.5 && ++a.n % 2) continue; a.step(a.acc, a.t, G); a.acc = 0; }
}
let who = 0;
export const nextAdult = () => ADULTS[who++ % ADULTS.length];
export const reset = () => { who = 0; };

const walkClip = (p) => (p.female ? 'f_walk_neutral' : 'm_walk_neutral'), idleClip = (p) => (p.female ? 'f_idle_breathe_01' : 'm_idle_breathe_01');
const angTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Chodec, který chodí po cestě tam a zpátky. axis 'x' nebo 'z', c = pevná souřadnice s mezemi, kam smí uhnout.
export function stroller(L, { name = nextAdult(), axis, from, to, c, min = c, max = c, y = 0, h = 10, k = 0.62, hue = 0, at = Math.random(), wait = 1.2, aim = false }) {
  const p = new Person(name, { h, hue }), s = { p, u: from + (to - from) * at, c, dir: Math.random() < 0.5 ? 1 : -1, hold: 0, mix: 1, run: false }; const base = c;
  L.raw(p.o); p.o.position.y = y; const yaw = () => (axis === 'x' ? s.dir * Math.PI / 2 : s.dir > 0 ? 0 : Math.PI); p.o.rotation.y = yaw(); p.o.position.x = axis === 'x' ? s.u : c; p.o.position.z = axis === 'x' ? c : s.u;
  actor((dt, t, G) => {
    if (!p.m) return; const cl = walkClip(p), v = p.speed(cl) * k;
    if (s.hold > 0) { s.hold -= dt; s.mix = Math.max(0, s.mix - dt * 3.5); if (s.hold <= 0) s.dir *= -1; }
    else { s.mix = Math.min(1, s.mix + dt * 2.5); s.u += s.dir * v * s.mix * dt; if ((s.dir > 0 && s.u > to) || (s.dir < 0 && s.u < from)) s.hold = wait; }
    if (aim) { const pu = axis === 'x' ? G.player.x : G.player.z, pc = axis === 'x' ? G.player.z : G.player.x, ah = (pu - s.u) * s.dir; const T = ah > 5 && ah < 30 ? Math.min(max, Math.max(min, pc)) : base; s.c += Math.max(-1.6 * dt, Math.min(1.6 * dt, T - s.c)) * s.mix; }
    p.o.position.x = axis === 'x' ? s.u : s.c; p.o.position.z = axis === 'x' ? s.c : s.u; p.o.rotation.y += angTo(p.o.rotation.y, yaw()) * Math.min(1, dt * 5);
    p.t += dt * k * s.mix; p.clip(idleClip(p), t); if (s.mix > 0.01) p.clip(cl, p.t, s.mix); if (s.after) { p.fk(); s.after(p, dt); p.apply(); } else p.show();
  }, p.o.position);
  return s;
}
// Stojící člověk: čeká, píše na telefonu, povídá si.
export function stander(L, { name = nextAdult(), x, y = 0, z, yaw = 0, h = 10, clip, hue = 0, pos }) {
  const p = new Person(name, { h, hue }); p.o.position.set(x, y, z); p.o.rotation.y = yaw; L.raw(p.o);
  actor((dt, t) => { if (p.m) p.clip(clip || idleClip(p), t).show(); }, pos || p.o.position, 70); return p;
}
export function sitter(L, { name = nextAdult(), x, y = 0, z, yaw = 0, h = 10, hue = 0, seat }) {
  const p = new Person(name, { h, hue }); p.o.position.set(x, y, z); p.o.rotation.y = yaw; L.raw(p.o);
  actor((dt, t) => { if (!p.m) return; p.clip(p.female ? 'f_sit_chair_breathe_01' : 'm_sit_chair_breathe_01', t); if (seat) p.pel.y = seat / h; p.fk(); p.apply(); }, p.o.position, 80); return p;
}

// Sedící s pevným sedákem: x, z je místo pod pánví, seat výška sedáku. Chodidla dosáhnou na podlahu.
export function seated(L, { name = nextAdult(), x, y = 0, z, yaw = 0, h = 10, hue = 0, seat, wheel }) {
  const p = new Person(name, { h, hue }); p.o.position.set(x, y, z); p.o.rotation.y = yaw; L.raw(p.o); const T = new V3();
  actor((dt, t) => { if (!p.m) return; p.clip(p.female ? 'f_sit_chair_breathe_01' : 'm_sit_chair_breathe_01', t); p.pel.set(0, seat / h + 0.056, 0); p.fk(); const reach = Math.min(0.27, 0.13 + Math.max(0, 0.28 - seat / h) * 0.9);
    for (const [s, k] of [['L', 1], ['R', -1]]) { p.leg(s, T.set(k * 0.062, 0.046, reach)); if (wheel) p.arm(s, T.set(k * 0.09, seat / h + 0.24 + Math.sin(t * 0.8) * 0.01 * k, 0.24)); } p.apply(); }, p.o.position, 120); return p;
}
// ---------- chodci jako nástraha: ublíží jen noha, která se zrovna hýbe
const F = {};
export function stepHurts(p, w, G, pb, dt, sfx, hurt) {
  if (!w.p.m || dt <= 0) return; const prev = w.prev || (w.prev = {});
  for (const s of ['L', 'R']) {
    w.p.foot(s, F); const r = w.p.h * 0.036, y0 = Math.min(F.a[1], F.t[1]) - w.p.h * 0.035, o = prev[s], y = F.t[1];
    if (o) { const v = Math.hypot(F.t[0] - o[0], F.t[2] - o[2], y - o[1]) / dt, moving = v > w.p.h * 0.18;
      if (moving && !o[3]) o[3] = true; if (!moving && o[3]) { o[3] = false; if (Math.hypot(F.a[0] - p.x, F.a[2] - p.z) < 7 && Math.abs(F.a[1] - p.y) < 5) sfx.stomp(); }
      if (moving && y0 < pb[4] && y0 + w.p.h * 0.075 > pb[1] && Math.max(F.a[0], F.t[0]) + r > pb[0] && Math.min(F.a[0], F.t[0]) - r < pb[3] && Math.max(F.a[2], F.t[2]) + r > pb[2] && Math.min(F.a[2], F.t[2]) - r < pb[5]) hurt();
      o[0] = F.t[0]; o[1] = y; o[2] = F.t[2];
    } else prev[s] = [F.t[0], y, F.t[2], false];
  }
}
// ---------- cestující v tramvaji: stojí a přešlapují, pravá noha dopadne přesně tam, kde byla dřív obří bota
const T1 = new V3();
export function stomper(L, f, h, alongX) {
  const p = new Person(nextAdult(), { h, hue: Math.random() * 6 }); L.raw(p.o); p.o.rotation.y = alongX ? Math.PI / 2 : 0; f.person = p; f.look = p.o.rotation.y;
  actor((dt, t) => {
    if (!p.m) return; p.clip(idleClip(p), t); p.fk(); const lift = f.fy / h, foot = p.p[B.RFoot].clone(), c = Math.cos(p.o.rotation.y), n = Math.sin(p.o.rotation.y);
    const ox = (foot.x * c + (foot.z + 0.045) * n) * h, oz = (-foot.x * n + (foot.z + 0.045) * c) * h, mv = Math.hypot(f.x - (f.lx ?? f.x), f.z - (f.lz ?? f.z)) / Math.max(dt, 1e-3); f.lx = f.x; f.lz = f.z;
    p.o.position.set(f.x - ox, f.y, f.z - oz); const up = Math.min(lift, 0.26);
    if (up > 0.002) { p.turn(UPPER, Z, Math.min(1, up * 5) * 0.05); p.fk(); T1.copy(p.p[B.RFoot]); T1.y += up; T1.z += up * 0.35; p.leg('R', T1); }
    if (mv > 1.5) { T1.copy(p.p[B.LFoot]); T1.y += Math.abs(Math.sin(t * 7)) * 0.03; p.leg('L', T1); }
    p.apply();
  }, p.o.position, 90); return p;
}

// ---------- kolo a skateboard
const steel = (color, m = 0.6, r = 0.35) => { const x = new THREE.MeshStandardMaterial({ color, metalness: m, roughness: r }); x.name = 'Dark'; return x; };
const tube = (a, b, r, mat) => { const A = new V3(...a), C = new V3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(C), 7), m = new THREE.Mesh(g, mat); m.position.copy(A).add(C).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(Y, C.sub(A).normalize()); m.castShadow = true; return m; };
// rozměry kola jsou v násobcích výšky jezdce, předek míří k +z
export function bikeModel(color, h) {
  const g = new THREE.Group(), fr = steel(color, 0.35, 0.3), dk = steel(0x17181a, 0.1, 0.85), ch = steel(0xb9bdc2, 0.9, 0.25), W = 0.19, zF = 0.34, zB = -0.27; g.userData.wheels = [];
  for (const z of [zF, zB]) { const w = new THREE.Group(); w.position.set(0, W, z); const ty = new THREE.Mesh(new THREE.TorusGeometry(W - 0.012, 0.012, 7, 30).rotateY(Math.PI / 2), dk), rm = new THREE.Mesh(new THREE.TorusGeometry(W - 0.028, 0.006, 5, 30).rotateY(Math.PI / 2), ch); ty.castShadow = true; w.add(ty, rm); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI; w.add(tube([0.008 * (i % 2 ? 1 : -1), Math.cos(a) * 0.165, Math.sin(a) * 0.165], [0.008 * (i % 2 ? -1 : 1), -Math.cos(a) * 0.165, -Math.sin(a) * 0.165], 0.0013, ch)); } g.add(w); g.userData.wheels.push(w); }
  const bb = [0, 0.165, -0.03], seat = [0, 0.47, -0.13], head = [0, 0.45, 0.235], hb = [0, 0.38, 0.262];
  for (const [a, b, r] of [[bb, seat, 0.011], [[0, 0.44, -0.12], head, 0.012], [bb, hb, 0.014], [head, hb, 0.013]]) g.add(tube(a, b, r, fr));
  for (const s of [-1, 1]) { g.add(tube([s * 0.014, 0.165, -0.03], [s * 0.022, W, zB], 0.007, fr), tube([s * 0.012, 0.43, -0.115], [s * 0.022, W, zB], 0.006, fr), tube([s * 0.016, 0.39, 0.258], [s * 0.02, W, zF], 0.008, ch), tube([0, 0.54, 0.235], [s * 0.15, 0.555, 0.2], 0.008, ch), tube([s * 0.105, 0.551, 0.21], [s * 0.155, 0.556, 0.198], 0.012, dk)); }
  g.add(tube(head, [0, 0.54, 0.235], 0.009, ch), tube(seat, [0, 0.5, -0.137], 0.009, ch)); const sd = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8).scale(0.045, 0.014, 0.085), dk); sd.position.set(0, 0.508, -0.135); g.add(sd);
  const cr = g.userData.crank = new THREE.Group(); cr.position.set(...bb); cr.add(new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.004, 5, 20).rotateY(Math.PI / 2), ch)); for (const s of [-1, 1]) { cr.add(tube([s * 0.02, 0, 0], [s * 0.026, s * 0.088, 0], 0.006, ch)); const pd = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.012, 0.045), dk); pd.position.set(s * 0.05, s * 0.088, 0); cr.add(pd); } g.add(cr); g.scale.setScalar(h); return g;
}
export function helmet(p, color) { // skořepina s větracími otvory a kšiltem
  const g = new THREE.Group(), m = steel(color, 0.05, 0.35), dk = steel(0x17181a, 0, 0.8), a = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 12, 0, 6.3, 0, 1.65), m); a.scale.set(0.062, 0.052, 0.078); g.add(a);
  for (const x of [-0.5, 0, 0.5]) for (const t of [-0.55, 0.05, 0.6]) { const c = Math.sqrt(1 - x * x * 0.8), v = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), dk); v.scale.set(0.007, 0.004, 0.017); v.position.set(x * 0.062, Math.cos(t) * c * 0.052, Math.sin(t) * c * 0.078); v.rotation.x = t; g.add(v); }
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.005, 16, 1, false, -1, 2), dk); k.position.set(0, 0.002, 0.034); k.rotation.x = 0.12; g.add(k);
  g.traverse((o) => { o.castShadow = true; }); g.scale.setScalar(p.h); return g; }
export function rider(L, { name, h = 10, color = 0x2f6fb5, hue = 0, hat = 0xd9382c }) {
  const p = new Person(name || nextAdult(), { h, hue }), o = new THREE.Group(), bike = bikeModel(color, h), hm = helmet(p, hat); o.add(bike, p.o, hm); L.raw(o); let a = Math.random() * 6; const T = new V3();
  const r = { o, p, v: 0, pos: o.position, step(dt) {
    a += (r.v / (0.19 * h)) * dt * 0.42; for (const w of bike.userData.wheels) w.rotation.x += (r.v / (0.19 * h)) * dt; bike.userData.crank.rotation.x = a; if (!p.m) return;
    p.rest(); p.pel.set(0, 0.535, -0.125); p.turn(UPPER, X, 0.52); p.turn([B.Head], X, -0.42); p.fk();
    for (const [s, k] of [['L', 1], ['R', -1]]) { T.set(k * 0.052, 0.165 + 0.05 + Math.cos(a) * 0.088 * k, -0.03 - 0.045 + Math.sin(a) * 0.088 * k); p.q[B[s + 'Foot']].copy(p.m.rq[B[s + 'Foot']]); p.leg(s, T); T.set(k * 0.135, 0.585, 0.165); p.arm(s, T, va.set(k * 0.6, -1, -0.3).normalize().clone()); }
    p.apply(); hm.position.copy(p.p[B.Head]).add(T1.set(0, 0.068, 0.012)).multiplyScalar(h); hm.rotation.x = 0.1;
  } }; return r;
}
export function skater(L, { name, h = 7.5, hue = 0, color = 0xe8590c }) {
  const p = new Person(name || KIDS[0], { h, hue }), o = new THREE.Group(), bd = new THREE.Group(), wood = steel(color, 0, 0.6), dk = steel(0x1a1a1c, 0, 0.9), wh = steel(0xf0ead8, 0, 0.5); L.raw(o); o.add(p.o, bd);
  const deck = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.38, 4, 14).rotateX(Math.PI / 2).scale(1, 0.09, 1), wood), grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.073, 0.38, 4, 14).rotateX(Math.PI / 2).scale(1, 0.05, 1), dk); deck.position.y = 0.072; grip.position.y = 0.0765; bd.add(deck, grip); const ws = [];
  for (const z of [-0.16, 0.16]) { bd.add(tube([-0.05, 0.034, z], [0.05, 0.034, z], 0.008, steel(0xb9bdc2, 0.9, 0.3))); for (const x of [-0.055, 0.055]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 12).rotateZ(Math.PI / 2), wh); w.position.set(x, 0.027, z); bd.add(w); ws.push(w); } }
  bd.traverse((q) => { q.castShadow = true; }); bd.scale.setScalar(h); let t = Math.random() * 9; const T = new V3();
  const r = { o, p, v: 0, pos: o.position, step(dt) {
    t += dt; if (!p.m) return; p.rest(); const push = Math.max(0, Math.sin(t * 1.5)) > 0.2 ? Math.max(0, Math.sin(t * 6)) : 0, b = Math.sin(t * 2.1); p.pel.set(0.0, 0.5 - 0.02 * b - push * 0.012, 0.02);
    p.turn(Object.values(B), Y, -0.85); p.turn(UPPER, X, 0.16); p.turn([B.LUpperArm, B.LForearm, B.LHand, B.LFinger1, B.LFinger11], Z, 0.28 + b * 0.12); p.turn([B.RUpperArm, B.RForearm, B.RHand, B.RFinger1, B.RFinger11], Z, -0.28 + b * 0.12); p.turn([B.Head], Y, 0.7); p.fk();
    p.leg('L', T.set(0.012, 0.125, 0.12)); p.leg('R', push > 0 ? T.set(-0.13, 0.05 + Math.max(0, Math.cos(t * 6)) * 0.05, 0.12 - (0.5 - Math.cos(t * 6) * 0.5) * 0.36) : T.set(0.0, 0.125, -0.16)); p.apply();
  } }; return r;
}
// jezdec po dráze: body tvoří uzavřenou smyčku, nebo jezdí po úsečce tam a zpátky
export function ride(r, pts, v, y = 0, closed = true) {
  const P = pts.map(([x, z]) => new V3(x, y, z)), cv = new THREE.CatmullRomCurve3(P, closed, 'catmullrom', 0.5), len = cv.getLength(); let s = Math.random(); r.v = v; const a = new V3(), b = new V3();
  actor((dt) => { s = (s + (v * dt) / len) % 1; cv.getPointAt(s, a); cv.getPointAt((s + 0.004) % 1, b); r.o.position.copy(a); const w = Math.atan2(b.x - a.x, b.z - a.z), d = angTo(r.o.rotation.y, w); r.o.rotation.y = w; r.o.rotation.z = THREE.MathUtils.lerp(r.o.rotation.z, Math.max(-0.22, Math.min(0.22, -d * 3)), 0.1); r.step(dt); }, r.o.position); return r;
}
// Běžící dítě; pohyb řídí volající přes pos a yaw, tady se jen rozhýbe.
export function runner(L, { name, h = 7.5, hue = 0 }) { const p = new Person(name, { h, hue }); L.raw(p.o); let t = Math.random() * 5; const cl = p.female ? 'f_run_neutral' : 'm_run_neutral'; p.run = (dt, v) => { if (!p.m) return; const k = v / p.speed(cl); t += dt * Math.min(1.3, Math.max(0.5, k)); if (v < 0.6) p.clip(idleClip(p), t); else p.clip(cl, t); p.show(); }; return p; }
// Školák do závěrečné scény: scéna ho sama posouvá a zapíná, tady jen běží. Holky mezi dětmi nejsou.
export function schoolKid(L, i) { const p = runner(L, { name: ['Male_Child_01', 'Male_Child_02'][i % 2], h: 6.6 + (i % 4) * 0.4, hue: (i * 1.37) % 6.28 }); p.o.userData.legs = [new THREE.Object3D(), new THREE.Object3D()]; p.o.visible = false; actor((dt) => { if (p.o.visible) p.run(dt, 13); }, null); return p.o; }
export function ballMesh(R, ballColor = 0xf2f2ee) { const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(R, 3), (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#' + ballColor.toString(16).padStart(6, '0'); g.fillRect(0, 0, 128, 64); g.fillStyle = '#1b1c1f'; for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(i * 22 + (j % 2) * 11 + 6, j * 18 + 5, 4.6, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }); })()); ball.userData.hdSkip = true; ball.castShadow = true; return ball; }
// Děti s míčem na hřišti: jedno vede míč, ostatní ho honí, pak si ho předají.
export function ballGame(L, { x0, x1, z0, z1, y = 0, h = 7.4, kids = 4, ballColor = 0xf2f2ee }) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ax = (x1 - x0) / 2 - 3, az = (z1 - z0) / 2 - 3, ks = []; SND.place('deti', { x: cx, z: cz }, 0.55, 80); const R = h * 0.062;
  const ball = ballMesh(R, ballColor); L.raw(ball);
  for (let i = 0; i < kids; i++) { const p = runner(L, { name: KIDS[i % 3], h: h * (0.92 + (i % 3) * 0.07), hue: i > 2 ? 2.2 : 0 }); p.o.position.set(cx + Math.cos(i * 1.7) * ax * 0.6, y, cz + Math.sin(i * 1.7) * az * 0.6); p.v = 0; ks.push(p); }
  const b = { x: cx, z: cz, vx: 6, vz: 3, y: 0, vy: 0 }; let last = 0, lock = 0;
  actor((dt) => {
    dt = Math.min(dt, 0.05); lock -= dt; b.x += b.vx * dt; b.z += b.vz * dt; b.vx *= 1 - dt * 0.55; b.vz *= 1 - dt * 0.55; b.vy -= 22 * dt; b.y += b.vy * dt; if (b.y < 0) { b.y = 0; b.vy = b.vy < -3 ? -b.vy * 0.55 : 0; }
    if (Math.abs(b.x - cx) > ax + 2) { b.x = cx + Math.sign(b.x - cx) * (ax + 2); b.vx *= -0.7; } if (Math.abs(b.z - cz) > az + 2) { b.z = cz + Math.sign(b.z - cz) * (az + 2); b.vz *= -0.7; }
    ball.position.set(b.x, y + R + b.y, b.z); ball.rotation.x += (b.vz * dt) / R; ball.rotation.z -= (b.vx * dt) / R;
    let best = 0, bd = 1e9; ks.forEach((p, i) => { const d = Math.hypot(p.o.position.x - b.x, p.o.position.z - b.z); if (d < bd) { bd = d; best = i; } });
    ks.forEach((p, i) => { const q = p.o.position, spot = i * 1.57 + 0.6; const tx = i === best || i === (best + 1) % kids ? b.x + b.vx * 0.25 : cx + Math.cos(spot) * ax * 0.62, tz = i === best || i === (best + 1) % kids ? b.z + b.vz * 0.25 : cz + Math.sin(spot) * az * 0.62; const dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz), want = d > 1.2 ? Math.min(i === best ? 11 : 8.5, d * 2.5) : 0; p.v += (want - p.v) * Math.min(1, dt * 4);
      for (const o of ks) if (o !== p) { const ex = q.x - o.o.position.x, ez = q.z - o.o.position.z, e = Math.hypot(ex, ez); if (e < 2.6 && e > 0.01) { q.x += (ex / e) * (2.6 - e) * dt * 4; q.z += (ez / e) * (2.6 - e) * dt * 4; } }
      p.o.rotation.y += angTo(p.o.rotation.y, d > 0.8 ? Math.atan2(dx, dz) : Math.atan2(b.x - q.x, b.z - q.z)) * Math.min(1, dt * 7); q.x += Math.sin(p.o.rotation.y) * p.v * dt; q.z += Math.cos(p.o.rotation.y) * p.v * dt; p.run(dt, p.v); });
    if (bd < 1.5 && lock <= 0) { last = best; lock = 0.55; const m = ks[(best + 1 + Math.floor(Math.random() * (kids - 1))) % kids].o.position, a = Math.atan2(m.z - b.z, m.x - b.x) + (Math.random() - 0.5) * 0.7, f = 9 + Math.random() * 7; b.vx = Math.cos(a) * f; b.vz = Math.sin(a) * f; b.vy = Math.random() < 0.5 ? 5 + Math.random() * 4 : 0; }
  }, new V3(cx, 0, cz), 130); return { kids: ks, b };
}
export const debug = { models, actors, get data() { return DATA; } };
