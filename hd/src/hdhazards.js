// Nástrahy verze HD: ostrá plechovka a míč v trávě, havran, před kterým chrání lavička, a velká krysa.
// Jsou jen v realistickém vzhledu; hračkový režim zůstává, jaký byl.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { W5, HD, qualityName } from './hdset.js';
import * as P from './hdpeople.js';
import * as PLAY from './hdplay.js';
import { bench, bench2 } from './hdlife.js';

const PI = Math.PI, V3 = THREE.Vector3, V2 = THREE.Vector2;
const mat = (color, rough = 0.6, metal = 0) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); m.name = 'Dark'; return m; };
const src = {}, load = (n) => src[n] || (src[n] = new GLTFLoader().loadAsync(new URL(`../models/${n}.glb`, import.meta.url).href).then((g) => g.scene).catch((e) => { delete src[n]; throw e; }));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
function animal(L, name, fur) { const g = new THREE.Group(), part = {}; g.userData.part = part; load(name).then((s) => { const m = s.clone(true); m.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); }); if (fur) L.fur(m, ...fur); g.add(m); m.traverse((o) => { if (o.name) part[o.name] = o; if (o.isMesh) { o.castShadow = o.material.name !== 'FurShell'; o.receiveShadow = true; o.userData.hdSkip = true; } }); }).catch((e) => console.warn(name, 'se nenačetl', e)); L.raw(g); return g; }

// ---------- schová se tu křeček před havranem? Stačí cokoli nad hlavou: lavička, přístřešek, auto, podchod
export const covered = (G, p) => (G.shelters || []).some((s) => p.y < s.y && p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1) || G.solids.some((s) => s.y0 >= p.y + 0.7 && s.y0 < p.y + 16 && s.x0 < p.x && s.x1 > p.x && s.z0 < p.z && s.z1 > p.z) || (G.movers || []).some((c) => c.y > 0.6 && Math.abs(c.x - p.x) < c.w / 2 && Math.abs(c.z - p.z) < c.d / 2);

// ---------- plechovka: otevřená konzerva se zubatým víčkem, vítr ji válí po trávě sem a tam
let label = null;
function canMesh(r = 0.56) {
  if (!label) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#b3261e'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#f1e7cf'; g.fillRect(0, 14, 512, 8); g.fillRect(0, 106, 512, 8); g.font = 'bold 50px Arial'; g.textAlign = 'center'; for (const x of [128, 384]) g.fillText('FAZOLE', x, 82); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(70,45,30,${Math.random() * 0.35})`; g.fillRect(Math.random() * 512, Math.random() * 128, 2 + Math.random() * 14, 1 + Math.random() * 3); } label = new THREE.CanvasTexture(c); label.colorSpace = THREE.SRGBColorSpace; label.userData.kind = 'steel'; }
  const g = new THREE.Group(), L = r * 2.5, st = mat(0xb4b7b8, 0.32, 0.85), rust = mat(0x7d5c48, 0.7, 0.4), dark = mat(0x5a5c5e, 0.5, 0.7); dark.side = THREE.BackSide; const add = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  const pro = []; for (let i = 0; i <= 40; i++) { const u = i / 40; pro.push(new V2(r * (u < 0.04 || u > 0.96 ? 1.04 : 1 + Math.sin(u * PI * 18) * 0.012), (u - 0.5) * L)); }
  add(new THREE.LatheGeometry(pro, 34), st); add(new THREE.CylinderGeometry(r * 1.018, r * 1.018, L * 0.66, 34, 1, true), Object.assign(mat(0xffffff, 0.7), { map: label })); add(new THREE.CylinderGeometry(r * 0.96, r * 0.96, L * 0.98, 30, 1, true), dark); add(new THREE.CircleGeometry(r, 30).rotateX(PI / 2).translate(0, -L * 0.48, 0), st).material.side = THREE.DoubleSide;
  const n = 26, v = [], ix = []; for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, k = i % 2 ? 1.0 : 0.78 + 0.1 * Math.sin(i * 5); v.push(Math.cos(a) * r * k, i % 2 ? 0.07 * Math.sin(i * 3) : 0, Math.sin(a) * r * k); ix.push(n, (i + 1) % n, i); } v.push(0, 0.03, 0); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); lg.setIndex(ix); lg.computeVertexNormals(); const lid = add(lg, st); lid.position.set(r * 1.25, L * 0.62, 0); lid.rotation.z = -1.05;   // víčko drží jen na jednom místě
  for (let i = 0; i < 30; i++) { const a = (i / 30) * PI * 2, h = 0.07 + 0.09 * Math.abs(Math.sin(i * 7.3)), t = add(new THREE.ConeGeometry(r * 0.1, h, 3), i % 4 ? st : rust); t.position.set(Math.cos(a) * r, L / 2 + h * 0.4, Math.sin(a) * r); }
  g.rotation.z = PI / 2; const o = new THREE.Group(); o.add(g); o.userData.r = r; return o;
}
function rolling(L, G, mesh, a, b, { r, kind, flat }) {
  const A = new V3(a[0], 0, a[1]), D = new V3(b[0] - a[0], 0, b[1] - a[1]), len = D.length(); D.divideScalar(len); const out = new THREE.Group(), spin = new THREE.Group(); out.add(spin); spin.add(mesh); out.rotation.y = Math.atan2(D.x, D.z); L.raw(out);
  const h = { kind, x: a[0], z: a[1], u: Math.random() * len, v: 0, t: Math.random() * 20, dir: 1, wait: 0, y: 0, vy: 0 }; (G.hdHaz || (G.hdHaz = [])).push(h); const lili = G.kind === 'lili', W = kind === 'can' ? r * 2.3 : r;
  G.tickers.push((dt, { p, hurt }) => {
    h.t += dt;
    if (kind === 'can') { const gust = Math.sin(h.t * 0.55) + Math.sin(h.t * 1.31 + 1) * 0.55; h.v += (gust * (lili ? 2.6 : 3.8) - h.v) * Math.min(1, dt * 1.6); if ((h.u <= 0 && h.v < 0) || (h.u >= len && h.v > 0)) h.v *= -0.4; h.u = clamp(h.u + h.v * dt, 0, len); }
    else if (h.wait > 0) { h.wait -= dt; h.v = 0; }
    else { h.v += (h.dir * (lili ? 6 : 8.5) - h.v) * Math.min(1, dt * 5); h.u += h.v * dt; h.vy -= 26 * dt; h.y = Math.max(0, h.y + h.vy * dt); if (h.y === 0 && h.vy < 0) h.vy = h.vy < -2.5 ? -h.vy * 0.55 : 0; if ((h.dir > 0 && h.u >= len) || (h.dir < 0 && h.u <= 0)) { h.dir *= -1; h.wait = lili ? 2.6 : 1.5; h.vy = 5 + Math.random() * 3; h.u = clamp(h.u, 0, len); } }
    h.x = A.x + D.x * h.u; h.z = A.z + D.z * h.u; out.position.set(h.x, r + h.y, h.z); spin.rotation.x += (h.v * dt) / r;
    const dx = p.x - h.x, dz = p.z - h.z, al = Math.abs(dx * D.x + dz * D.z), si = Math.abs(dx * D.z - dz * D.x); if (al < r + 0.3 && (flat || si < W / 2 + 0.3) && p.y < h.y + r * 1.7 && p.y + p.h > h.y && (kind === 'can' || Math.abs(h.v) > 1.5)) hurt();
  }); return h;
}
export const can = (L, G, a, b, flat) => rolling(L, G, canMesh(flat ? 0.45 : 0.56), a, b, { r: flat ? 0.45 : 0.56, kind: 'can', flat });
export const ball = (L, G, a, b, flat) => rolling(L, G, P.ballMesh(flat ? 0.6 : 0.8), a, b, { r: flat ? 0.6 : 0.8, kind: 'ball', flat });

// ---------- havran: nejdřív po zemi klouže jeho stín a míří na křečka, pak se zastaví a havran střemhlav zaútočí
function birdShadow() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.filter = 'blur(3px)'; g.fillStyle = '#000'; g.beginPath(); g.moveTo(128, 18); g.quadraticCurveTo(140, 24, 140, 42); g.quadraticCurveTo(190, 22, 250, 46); g.lineTo(226, 58); g.lineTo(236, 66); g.lineTo(206, 68); g.lineTo(212, 78); g.lineTo(176, 74); g.quadraticCurveTo(150, 80, 142, 84); g.lineTo(150, 116); g.lineTo(106, 116); g.lineTo(114, 84); g.quadraticCurveTo(106, 80, 80, 74); g.lineTo(44, 78); g.lineTo(50, 68); g.lineTo(20, 66); g.lineTo(30, 58); g.lineTo(6, 46); g.quadraticCurveTo(66, 22, 116, 42); g.quadraticCurveTo(116, 24, 128, 18); g.fill(); return new THREE.CanvasTexture(c); }
export function raven(L, G, { flat = false, tow = false, first = 16 } = {}) {
  const o = animal(L, 'havran'), lili = G.kind === 'lili', K = flat ? 0.8 : 1.15, sh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: birdShadow(), color: 0, transparent: true, opacity: 0, depthWrite: false })); sh.renderOrder = 3; sh.userData.hdSkip = true; sh.frustumCulled = false; L.raw(sh); o.scale.setScalar(K); o.visible = sh.visible = false;
  const R = { mode: 'away', t: first, x: 0, z: 0, o, sh, lat: 0, n: 0, hits: 0, saved: 0 }, old = new V3(), from = new V3(), off = new V3(); G.hdRaven = R; let hid = 0, flap = 0, shown = {};
  const say = (k, text, toast, ms) => { shown[k] = (shown[k] || 0) + 1; if (shown[k] < 3) toast(text, ms); };
  const AIM = lili ? 2.5 : 1.9, LOCK = tow ? 0.9 : lili ? 0.8 : 0.65, RAD = lili ? 1.35 : 1.6;
  const lateral = (p) => (tow ? (flat ? G.l5.shift || 0 : G.l5.off || 0) : 0);
  const place = (p) => { if (!tow) return; const d = R.lat - lateral(p); if (flat) { R.x = p.x + d; R.z = 0; } else { R.x = p.x - p.hz * d; R.z = p.z + p.hx * d; } };
  const pose = (dt, speed, glide, t) => { const q = o.userData.part; flap += dt * speed; const a = glide ? 0.12 + Math.sin(t * 2.3) * 0.05 : Math.sin(flap) * 0.62 + 0.12, b = glide ? 0.1 : Math.sin(flap - 0.9) * 0.5; if (q.WingL) { q.WingL.rotation.z = a; q.WingR.rotation.z = -a; q.HandL.rotation.z = b; q.HandR.rotation.z = -b; } if (q.Jaw) q.Jaw.rotation.x = R.caw > 0 ? 0.35 : 0; if (q.Legs) q.Legs.rotation.x = R.mode === 'dive' ? -0.5 : 1.2; };
  const face = (dt, pitch) => { const vx = o.position.x - old.x, vz = o.position.z - old.z; if (Math.hypot(vx, vz) > 1e-4) o.rotation.set(pitch, Math.atan2(vx, vz), 0, 'YXZ'); old.copy(o.position); };
  G.tickers.push((dt, { p, hurt, toast, sfx }) => {
    if (tow && !G.l5) return; R.t -= dt; R.caw = Math.max(0, (R.caw || 0) - dt); const hide = !tow && covered(G, p), gy = 0;
    if (R.mode === 'away') {
      if (R.t > 0) return; const road = !tow && G.movers.some((c) => Math.abs(c.axis === 'x' ? c.z - p.z : c.x - p.x) < 9 && Math.abs(c.axis === 'x' ? c.d : c.w) < 12 && c.h > 2.5), busy = G.enemies.some((e) => e.type === 'rat' && e.mode === 'chase');
      if (hide || road || busy || p.y > 3 || (tow && G.l5.v < 6)) { R.t = 1.5; return; }
      R.mode = 'aim'; R.t = AIM + LOCK; R.n++; hid = 0; R.lat = lateral(p) + (Math.random() < 0.5 ? 2.5 : -2.5); R.x = p.x - p.hx * 5; R.z = flat ? 0 : p.z - p.hz * 5; place(p); R.a = Math.random() * 6; R.caw = 0.8; sfx.caw(); o.visible = sh.visible = true;
      say('warn', tow ? 'Havran! Uhni na laně ze stínu.' : 'Havran! Uteč ze stínu, nebo se schovej pod lavičku.', toast, 2600);
    }
    if (R.mode === 'aim') {
      const u = 1 - R.t / (AIM + LOCK), lock = R.t < LOCK;
      if (!lock) { if (tow) R.lat += clamp(lateral(p) - R.lat, -9 * dt, 9 * dt); else { const dx = p.x - R.x, dz = flat ? 0 : p.z - R.z, d = Math.hypot(dx, dz) || 1, st = Math.min(d, 11 * dt); R.x += (dx / d) * st; R.z += (dz / d) * st; } } place(p);
      const r = 8 * (1 - ease(u)) + 0.4, a = R.a + u * 7; o.position.set(R.x + Math.cos(a) * r, 19 - 8 * ease(u), (flat ? -1 : R.z) + Math.sin(a) * r * (flat ? 0.3 : 1)); pose(dt, 11, u > 0.55, G.time); face(dt, lock ? 0.35 : 0.05);
      hid = hide ? hid + dt : 0; if (hid > 0.45) { R.mode = 'leave'; R.t = 2; R.saved++; from.copy(o.position); off.set(p.hx * 26 + 8, 16, flat ? -14 : p.hz * 26 - 8); say('hid', 'Dobrá schovka! Pod střechu na tebe havran nemůže.', toast, 1900); }
      else if (R.t <= 0) { R.mode = 'dive'; R.t = 0.34; from.copy(o.position); sfx.swoop(); }
    } else if (R.mode === 'dive') {
      place(p); const k = 1 - Math.max(0, R.t) / 0.34; o.position.set(from.x + (R.x - from.x) * k, from.y + (1.1 - from.y) * k * k, from.z + (R.z - from.z) * k); if (tow) from.addScaledVector(off.set(p.hx, 0, flat ? 0 : p.hz), G.l5.v * dt); pose(dt, 4, true, G.time); face(dt, 0.9);
      if (R.t <= 0) { const d = Math.hypot(p.x - R.x, p.z - R.z); if (d < RAD && p.y < 2.2 && !hide) { if (p.inv <= 0) R.hits++; hurt(); } R.mode = 'leave'; R.t = 2; from.copy(o.position); off.set(p.hx * 30, 20, flat ? -12 : p.hz * 30); }
    } else if (R.mode === 'leave') { const k = 1 - Math.max(0, R.t) / 2; if (tow) from.addScaledVector(old.set(p.hx, 0, flat ? 0 : p.hz), G.l5.v * dt); old.copy(o.position); o.position.copy(from).addScaledVector(off, k * k * 0.6 + k * 0.4); pose(dt, 15, false, G.time); face(dt, -0.4); if (R.t <= 0) { R.mode = 'away'; R.t = (lili ? 17 : 11) + Math.random() * 8; o.visible = sh.visible = false; } }
    // stín: nejdřív velký a slabý, při útoku malý a tmavý
    const dk = R.mode === 'aim' ? ease((1 - R.t / (AIM + LOCK)) * 1.25) : R.mode === 'dive' ? 1 : 0; sh.material.opacity += ((R.mode === 'leave' ? 0 : 0.28 + 0.5 * dk) - sh.material.opacity) * Math.min(1, dt * 7); const s = (6.4 - 2.6 * dk) * (flat ? 0.7 : 1); sh.scale.set(s, 1, s); sh.position.set(R.x, gy + 0.13, R.z); sh.rotation.y = o.rotation.y + PI;
  });
  P.actor((dt, t, g) => { if (g.state !== 'play' && g.state !== 'dead' && o.visible) { o.visible = sh.visible = false; R.mode = 'away'; R.t = 12; } }, null); return R;
}

// ---------- velká krysa: hlídá svůj kus trávy, křečka honí a kouše. Nevyleze na nic vysokého, semínka ji zaženou.
export function rat(L, G, home, area, flat = false) {
  const g = animal(L, 'krysa', [0.03, { low: 6, med: 9, high: 12, ultra: 16 }[qualityName()], 90]), lili = G.kind === 'lili', K = flat ? 1.15 : 1.5; g.scale.setScalar(K); const [x0, z0, x1, z1] = area, stuck = { t: 0 };
  const e = { type: 'rat', x: home[0], y: 0, z: home[1], w: 1.3 * K, h: 0.95 * K, hp: 3, big: true, mesh: g, t: Math.random() * 6, mode: 'idle', yaw: Math.random() * 6, v: 0, cool: 0, run: 0, bites: 0 };
  const free = (x, z) => x > x0 && x < x1 && z >= z0 && z <= z1 && !G.solids.some((s) => s.y0 < 1.1 && s.y1 > 0.5 && x + 0.8 > s.x0 && x - 0.8 < s.x1 && z + 0.8 > s.z0 && z - 0.8 < s.z1);
  const go = (tx, tz, sp, dt, turn) => { const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz); if (d < 0.3) { e.v = 0; return d; } const want = Math.atan2(dx, dz); e.yaw += clamp(wrap(want - e.yaw), -turn * dt, turn * dt); e.v += (sp - e.v) * Math.min(1, dt * 5); const st = Math.min(d, e.v * dt), nx = e.x + (flat ? Math.sign(dx) : Math.sin(e.yaw)) * st, nz = flat ? e.z : e.z + Math.cos(e.yaw) * st; let ok = false; if (free(nx, e.z)) { e.x = nx; ok = true; } if (!flat && free(e.x, nz)) { e.z = nz; ok = true; } stuck.t = ok ? 0 : stuck.t + dt; return d; };
  e.step = (dt, p, c) => {
    e.t += dt; e.cool -= dt; e.stun = Math.max(0, (e.stun || 0) - dt); const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), inA = p.x > x0 - 2 && p.x < x1 + 2 && p.z > z0 - 2 && p.z < z1 + 2, low = p.y < 1.1, S = G.cfg.speed;
    if (e.stun > 0) e.v *= 1 - Math.min(1, dt * 8);
    else if (e.mode === 'idle') { e.v = 0; if (e.cool <= 0 && inA && low && d < (flat ? 13 : 17)) { e.mode = 'spot'; e.run = 0.75; c.sfx.squeak(); if ((G.hdRatTold = (G.hdRatTold || 0) + 1) < 3) c.toast('Velká krysa! Vyskoč na lavičku, nebo ji zažeň semínky.', 2600); } }
    else if (e.mode === 'spot') { e.v = 0; e.yaw += clamp(wrap(Math.atan2(dx, dz) - e.yaw), -7 * dt, 7 * dt); if ((e.run -= dt) <= 0) { e.mode = 'chase'; e.run = lili ? 6 : 9; } }
    else if (e.mode === 'chase') { go(clamp(p.x, x0, x1), flat ? 0 : clamp(p.z, z0, z1), S * (lili ? 0.76 : 0.92), dt, lili ? 2.6 : 3.6); if (!low) e.run -= dt * 2.5; if ((e.run -= dt) <= 0 || !inA || stuck.t > 1.2) { e.mode = 'home'; e.cool = lili ? 5 : 3; } }
    else if (e.mode === 'flee') { go(home[0], home[1], S * 1.25, dt, 9); if (Math.hypot(home[0] - e.x, home[1] - e.z) < 1 || stuck.t > 1) { e.mode = 'idle'; e.cool = lili ? 22 : 13; e.hp = 3; } }
    else { if (go(home[0], home[1], S * 0.45, dt, 4) < 0.8 || stuck.t > 2) { e.mode = 'idle'; stuck.t = 0; } else if (e.cool <= 0 && inA && low && d < 9) e.mode = 'idle'; }
    const q = g.userData.part, ph = (e.ph = (e.ph || 0) + e.v * dt * 1.9), run = Math.min(1, e.v / 5); if (flat) e.vis = (e.vis ?? e.yaw) + wrap((e.v > 0.3 || e.mode === 'spot' ? Math.sign(Math.sin(e.yaw)) * PI / 2 : e.vis ?? PI / 2) - (e.vis ?? 0)) * Math.min(1, dt * 9); g.rotation.y = flat ? e.vis : e.yaw; g.position.y = Math.abs(Math.sin(ph)) * 0.1 * run * K; g.rotation.x = Math.sin(ph * 1) * 0.07 * run;
    if (q.LegFL) { const a = run * 0.75; q.LegFL.rotation.x = Math.sin(ph) * a; q.LegFR.rotation.x = Math.sin(ph + 0.7) * a; q.LegBL.rotation.x = Math.sin(ph + PI) * a; q.LegBR.rotation.x = Math.sin(ph + PI + 0.7) * a; for (let i = 1; i < 8; i++) if (q['Tail' + i]) q['Tail' + i].rotation.y = Math.sin(e.t * (2 + run * 7) - i * 0.7) * (0.1 + 0.08 * run); q.Head.rotation.set(e.mode === 'idle' ? 0.25 + Math.sin(e.t * 9) * 0.04 : -0.08, e.mode === 'idle' ? Math.sin(e.t * 0.9) * 0.4 : 0, 0); }
    e.lift = g.position.y;
  };
  // kousnutí: Lili přijde o jedno srdíčko, Faflík o dvě; když bylo poslední, krysa si křečka dala k svačině
  e.touch = (p, c) => {
    if (e.stun > 0 || e.mode === 'flee') return; if (p.spin > 0 || (p.vy < -2 && p.y > e.h * 0.5)) { if (p.spin <= 0) p.vy = 9; e.stun = 1.1; c.sfx.squeak(); if (--e.hp <= 0) e.flee(c); return; }
    if (p.inv > 0) return; e.bites++; if (!lili && G.hearts > 1) G.hearts--; c.hurt(); c.sfx.squeak(); e.mode = 'home'; e.cool = lili ? 6 : 4; if (G.hearts <= 0) c.toast('Krysa křečka snědla! Zkusíme to znovu.', 1700);
  };
  e.hit = (c) => { e.stun = 0.45; if (e.mode === 'idle' || e.mode === 'home') { e.mode = 'chase'; e.run = 4; } c.sfx.squeak(); };
  e.flee = (c) => { e.mode = 'flee'; e.stun = 0; stuck.t = 0; c.sfx.squeak(); if ((G.hdRatOut = (G.hdRatOut || 0) + 1) < 3) c.toast('Krysa utíká!', 1300); };
  g.position.set(e.x, 0, e.z); G.enemies.push(e); return e;
}

// ---------- rozmístění
export function hazards(L, G, level, is3d) {
  if (!HD.pbr || level === 3) return; const hard = G.kind === 'faflik', lots = qualityName() !== 'low', skipped = (G.hdSkipped = []); G.shelters = G.shelters || [];
  const blocked = (x0, x1, z0, z1) => G.solids.some((s) => s.x1 > x0 && s.x0 < x1 && s.z1 > z0 && s.z0 < z1 && s.y1 > 0.3 && s.y0 < 5);
  const w5 = (x, z) => (level === 5 ? W5(x, z) : [x, z]), P5 = (l) => l.map(([x, z]) => w5(x, z));
  const seat = (x, z, yaw) => { [x, z] = w5(x, z); const lx = Math.abs(Math.cos(yaw)) > 0.5, w = lx ? 4.7 : 1.7, d = lx ? 1.7 : 4.7; if (blocked(x - w, x + w, z - d, z + d)) { skipped.push([x, z]); return; } bench(L.raw, x, z, yaw, G); };
  const S = 0, N = PI, E = PI / 2, W = -PI / 2;   // kam se lavička dívá
  if (is3d && level === 2) {
    for (const a of [[-35, 24, W], [-35, -8, W], [-35, -48, W], [-35, -76, W], [32.6, 58, W], [32.6, 78, W], [-84.6, -128, E], [-108, -138.2, N], [-142, -138.2, N], [-178, -138.2, N], [-214, -138.2, N], [-248, -138.2, N], [-276, -147.6, S], [-300, -138.4, N], [-368, -172, W], [-368, -190, W]]) seat(...a);
    can(L, G, [36, 70], [58, 82]); can(L, G, [-268, -152], [-262, -134]); if (hard) can(L, G, [-306, -150], [-300, -134]); ball(L, G, [-285, -128], [-287, -158]); ball(L, G, [36, 56], [60, 60]);
    rat(L, G, [-312, -134], [-320, -160, -264, -126]); L.roamer(-280, 0, -134, [-300, -141, -262, -128], false); raven(L, G, { first: hard ? 14 : 20 });
    PLAY.mum(L, { axis: 'x', from: -250, to: -110, c: -144.6, color: 0x6b3f55 }); PLAY.frisbee(L, [38, 84], [60, 90]); PLAY.skipper(L, { x: -262, z: -112, yaw: 2.4 }); if (lots) { P.ride(PLAY.scooter(L, { color: 0xc2452d }), [[-41.5, 12], [-41.5, -30], [-41.5, -70], [-40, -74], [-38.6, -70], [-38.6, -30], [-38.6, 12], [-40, 16]], 11); }
  }
  if (is3d && level === 4) {
    for (const a of [[22, 145, S], [50, 145, S], [76, 145, S], [34, 155.4, N], [106, 155.4, N], [111.2, 136, E], [121.2, 112, W], [121.2, 90, W], [111.2, 66, E], [134, 38.8, S], [150, 49.4, N], [186, 38.8, S], [200, 49.4, N], [226, 38.8, S], [240.8, 14, E], [266, -50.4, S], [240.8, 32, E]]) seat(...a);
    can(L, G, [56, 142], [62, 158]); can(L, G, [204, 36], [198, 52]); if (hard) { can(L, G, [110, 78], [124, 82]); can(L, G, [140, 36], [146, 52]); } ball(L, G, [106, 108], [128, 104]); ball(L, G, [172, 34], [176, 54]);
    rat(L, G, [212, 30], [152, 8, 238, 58]); if (hard) rat(L, G, [84, 130], [22, 112, 110, 160]); L.roamer(80, 0, 138, [60, 128, 108, 147], false); raven(L, G, { first: hard ? 12 : 18 });
    PLAY.mum(L, { axis: 'x', from: 14, to: 108, c: 152.8, color: 0x3f5f7a }); PLAY.frisbee(L, [128, 62], [156, 66]); PLAY.skipper(L, { x: 197, z: 78, yaw: -1.2 }); if (lots) { PLAY.skipper(L, { x: 60, z: 134, yaw: 1.1, name: 'Male_Child_01', hue: 0 }); P.ride(PLAY.scooter(L), [[10, 150.8], [50, 150.8], [100, 150.8], [104, 150.1], [100, 149.4], [50, 149.4], [10, 149.4], [6, 150.1]], 11); }
  }
  if (is3d && level === 5) {
    for (const x of [-160, -128, -92, -44]) { seat(x, -15.4, S); seat(x + 10, 15.4, N); } for (const z of [96, 140, 210, 310, 350, 410]) seat(-215.4, z, E); for (const x of [-140, -96, -30, 80, 140, 200]) seat(x, 475.4, N); seat(235.4, 420, W); seat(235.4, 440, W);
    ball(L, G, w5(-126, 13), w5(-128, -13)); ball(L, G, w5(-60, 447), w5(-62, 473)); raven(L, G, { tow: true, first: hard ? 11 : 15 });
    PLAY.mum(L, { axis: 'x', from: -84, to: 14, c: -17.1, color: 0x6b3f55 }); PLAY.frisbee(L, [-34, 32], [-12, 38]); PLAY.skipper(L, { x: -96, z: 32, yaw: 2.9 }); if (lots) { PLAY.mum(L, { axis: 'z', from: 116, to: 196, c: -217.2, color: 0x3f5f7a, name: 'Female_Adult_09' }); P.ride(PLAY.scooter(L, { color: 0x2f9e44 }), P5([[-80, 12], [-50, 12], [-20, 12], [-16, 12.6], [-20, 13.2], [-50, 13.2], [-80, 13.2], [-84, 12.6]]), 11); }
  }
  if (is3d) return;
  // pohled z boku: po trati, děti a kočárky za ní
  const seat2 = (x) => { if (blocked(x - 1.5, x + 6.5, -1, 1)) skipped.push([x]); else bench2(L, x); }, B = (f) => PLAY[f];
  if (level === 2) {
    [30, 112, 126, 164, 250, 316, 392, 414, 440, 486].forEach(seat2); can(L, G, [146, 0], [172, 0], true); if (hard) can(L, G, [20, 0], [54, 0], true); ball(L, G, [100, 0], [134, 0], true); rat(L, G, [332, 0], [312, -1, 338, 1], true); raven(L, G, { flat: true, first: hard ? 12 : 17 });
    B('mum')(L, { axis: 'x', from: 80, to: 172, c: -3.4, h: 9, color: 0x6b3f55 }); B('frisbee')(L, [150, -8], [168, -8.6]); B('skipper')(L, { x: 394, z: -5.4, yaw: 0.4 }); if (lots) P.ride(PLAY.scooter(L), [[187, -5.3], [206, -5.3], [224, -5.3], [227, -5.9], [224, -6.4], [206, -6.4], [187, -6.4], [184, -5.9]], 9);
  }
  if (level === 4) {
    [36, 84, 122, 138, 178, 234, 258, 308, 388, 412].forEach(seat2); can(L, G, [20, 0], [54, 0], true); if (hard) can(L, G, [228, 0], [250, 0], true); ball(L, G, [130, 0], [160, 0], true); rat(L, G, [294, 0], [264, -1, 302, 1], true); raven(L, G, { flat: true, first: hard ? 12 : 17 });
    B('mum')(L, { axis: 'x', from: 206, to: 352, c: -3.4, h: 9, color: 0x3f5f7a }); B('frisbee')(L, [118, -7.6], [138, -8.4]); B('skipper')(L, { x: 266, z: -5.6, yaw: -0.5 }); if (lots) P.ride(PLAY.scooter(L, { color: 0xc2452d }), [[78, -5.8], [130, -5.8], [192, -5.8], [195, -6.4], [192, -7], [130, -7], [78, -7], [75, -6.4]], 10);
  }
  if (level === 5) { for (const x of [60, 118, 160, 214, 262, 330, 424, 500, 566, 650, 730, 800, 900, 990, 1080, 1150]) bench(L.raw, x, -14, 0, null, 0.8); raven(L, G, { flat: true, tow: true, first: hard ? 12 : 16 }); B('mum')(L, { axis: 'x', from: 40, to: 170, c: -12, h: 9, color: 0x6b3f55 }); B('mum')(L, { axis: 'x', from: 560, to: 760, c: -12, h: 9, color: 0x3f5f7a, name: 'Female_Adult_09' }); P.ride(PLAY.scooter(L), [[240, -11.8], [300, -11.8], [350, -11.8], [353, -12.4], [350, -13], [300, -13], [240, -13], [237, -12.4]], 11); }
}
