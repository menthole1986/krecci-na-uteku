// Děti a lidé v pohybu: házení frisbee, švihadlo, koloběžka, maminka s kočárkem a cestující, kteří v tramvaji chodí a sedají si.
import * as THREE from 'three';
import * as P from './hdpeople.js';

const V3 = THREE.Vector3, PI = Math.PI, T = new V3(), Q = new V3(), B = P.BONE;
const mat = (color, rough = 0.6, metal = 0) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); m.name = 'Dark'; return m; };
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const idle = (p) => (p.female ? 'f_idle_breathe_01' : 'm_idle_breathe_01'), walk = (p) => (p.female ? 'f_walk_neutral' : 'm_walk_neutral');
const turnTo = (o, yaw, k) => { const d = yaw - o.rotation.y; o.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };
const tube = (a, b, r, m) => { const A = new V3(...a), C = new V3(...b), q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(C), 9), m); q.position.copy(A).add(C).multiplyScalar(0.5); q.quaternion.setFromUnitVectors(new V3(0, 1, 0), C.sub(A).normalize()); q.castShadow = true; return q; };

// ---------- frisbee: dvě děti si házejí, talíř letí obloukem a točí se
export function frisbee(L, a, b, { color = 0xe8481c, h = 7.6 } = {}) {
  const ks = [a, b].map(([x, z], i) => { const p = new P.Person(P.KIDS[i ? 2 : 0], { h: h * (i ? 1 : 0.94), hue: i ? 1.4 : 4 }), o = i ? a : b; p.o.position.set(x, 0, z); p.o.rotation.y = Math.atan2(o[0] - x, o[1] - z); L.raw(p.o); return p; });
  const R = h * 0.1, disc = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.16], [0.7, 0.15], [0.93, 0.08], [1, -0.08], [0.95, -0.1], [0.88, 0.02], [0, 0.09]].map((v) => new THREE.Vector2(v[0] * R, v[1] * R)), 30), mat(color, 0.4)); disc.material.side = THREE.DoubleSide; disc.castShadow = true;
  const mark = new THREE.Mesh(new THREE.TorusGeometry(R * 0.5, R * 0.05, 5, 24).rotateX(PI / 2).translate(0, R * 0.155, 0), mat(0xf4f1e6)); disc.add(mark); L.raw(disc);
  const hold = 1.5, len = Math.hypot(b[0] - a[0], b[1] - a[1]), fly = 0.6 + len / 19; let who = 0, t0 = 0; const from = new V3(), to = new V3(), spot = new V3((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
  const hand = (p, s, out) => { const v = p.p[B[s + 'Finger1']], c = Math.cos(p.o.rotation.y), n = Math.sin(p.o.rotation.y); return out.set(p.o.position.x + (v.x * c + v.z * n) * p.h, v.y * p.h, p.o.position.z + (v.z * c - v.x * n) * p.h); };
  P.actor((dt, t) => {
    if (!ks[0].m || !ks[1].m) return; t0 += dt; const u = t0 - hold;
    ks.forEach((p, i) => {
      p.clip(idle(p), t + i * 2); const wait = ease((u - fly * 0.35) / 0.3) * (i !== who ? 1 : 0), mine = i === who;
      p.pel.y -= 0.018 * (mine ? 1 : wait); p.fk(); for (const [s, k] of [['L', 1], ['R', -1]]) p.leg(s, T.set(k * 0.075, 0.046, k * (mine ? -0.05 : 0.02)));
      if (mine) { // nápřah přes tělo a švih ven
        const w = ease((t0 - 0.35) / 0.7), f = ease((t0 - hold + 0.12) / 0.2), r = ease(u / 0.6); p.turn(P.UP_BODY, P.Y, 0.5 * w * (1 - f) - 0.35 * f * (1 - r)); p.fk();
        p.arm('R', T.set(-0.02 + 0.16 * w - 0.44 * f + 0.12 * r, 0.56 + 0.06 * w - 0.16 * r, 0.2 + 0.06 * f - 0.16 * r), Q.set(-1, -0.6, -0.1));
      } else if (wait > 0) for (const [s, k] of [['L', 1], ['R', -1]]) { Q.copy(p.p[B[s + 'Hand']]); p.arm(s, T.set(k * 0.05, 0.6, 0.27).lerp(Q, 1 - wait), new V3(k, -0.8, -0.2)); }
      p.apply();
    });
    if (u < 0) { hand(ks[who], 'R', disc.position); disc.rotation.set(0.15, disc.rotation.y, 0); from.copy(disc.position); }
    else {
      if (to.y === 0) { const q = ks[1 - who]; to.set(q.o.position.x + Math.sin(q.o.rotation.y) * 0.3 * q.h, 0.61 * q.h, q.o.position.z + Math.cos(q.o.rotation.y) * 0.3 * q.h); }
      const k = Math.min(1, u / fly), arc = Math.sin(PI * k); disc.position.lerpVectors(from, to, k); disc.position.y += arc * len * 0.09; disc.position.x += arc * ((b[1] - a[1]) / len) * 1.6; disc.position.z -= arc * ((b[0] - a[0]) / len) * 1.6; disc.rotation.set(0.12 * arc, disc.rotation.y + dt * 17, 0.18 * arc);
      if (k >= 1) { who = 1 - who; t0 = 0; to.y = 0; }
    }
  }, spot, 110); return ks;
}
// ---------- švihadlo: ruce točí v bocích, při každém průchodu provazu dítě povyskočí
export function skipper(L, { x, z, yaw = 0, h = 7.2, name = 'Male_Child_02', hue = 2.6, y = 0 }) {
  const p = new P.Person(name, { h, hue }), g = new THREE.Group(), pts = []; p.o.position.set(x, y, z); p.o.rotation.y = yaw; L.raw(p.o);
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * PI; pts.push(new V3(Math.cos(a) * (0.23 + 0.07 * Math.sin(a)), -0.5 * Math.sin(a) ** 0.75, 0)); }
  const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 44, 0.006, 6), mat(0xd23a2e, 0.7)); rope.castShadow = true; g.add(rope); for (const s of [-1, 1]) g.add(tube([s * 0.225, 0, 0], [s * 0.2, 0.0, 0.05], 0.011, mat(0xe9e2cf))); g.scale.setScalar(h); p.o.add(g); g.visible = false; let a = 0;
  P.actor((dt, t) => { if (!p.m) return; g.visible = true; a += dt * 9.4; const up = Math.max(0, Math.cos(a)), down = Math.max(0, -Math.cos(a)), hy = 0.5 + down * 0.075;
    p.clip(idle(p), t); p.pel.y -= 0.014 + down * 0.026; p.pel.x = 0; p.fk(); for (const [s, k] of [['L', 1], ['R', -1]]) { p.leg(s, T.set(k * 0.038, 0.05 + up * 0.012, 0.0)); p.arm(s, T.set(k * 0.205, hy + Math.sin(a) * 0.012, 0.075 + Math.cos(a) * 0.012), Q.set(k * 0.7, -0.6, -0.9)); } p.apply();
    p.o.position.y = y + up ** 0.8 * 0.085 * h; g.position.set(0, hy * h, 0.075 * h); rope.rotation.x = -a; rope.scale.y = 1 + up * 0.26 + Math.abs(Math.sin(a)) * 0.08; }, p.o.position, 90); return p;
}
// ---------- koloběžka: jedna noha na desce, druhá se odráží; jezdí po dráze přes P.ride
export function scooter(L, { name = 'Male_Child_01', h = 7.4, hue = 0, color = 0x1f8fa8 } = {}) {
  const p = new P.Person(name, { h, hue }), o = new THREE.Group(), g = new THREE.Group(), al = mat(0xb9bdc2, 0.3, 0.8), dk = mat(0x17181a, 0.85), cl = mat(color, 0.4, 0.2), ws = []; L.raw(o); o.add(p.o, g);
  const deck = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.24, 4, 12).rotateX(PI / 2).scale(1, 0.18, 1), cl), grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.039, 0.24, 4, 12).rotateX(PI / 2).scale(1, 0.08, 1), dk); deck.position.set(0, 0.062, -0.02); grip.position.set(0, 0.069, -0.02); g.add(deck, grip, tube([0, 0.062, 0.12], [0, 0.11, 0.21], 0.012, al), tube([0, 0.05, 0.245], [0, 0.6, 0.185], 0.011, al), tube([-0.13, 0.6, 0.185], [0.13, 0.6, 0.185], 0.009, al));
  for (const s of [-1, 1]) g.add(tube([s * 0.085, 0.6, 0.185], [s * 0.14, 0.6, 0.185], 0.014, dk)); for (const z of [0.25, -0.2]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.013, 8, 20).rotateY(PI / 2), dk), r = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 6).rotateZ(PI / 2), cl); w.add(r); w.position.set(0, 0.047, z); g.add(w); ws.push(w); }
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 5, 12, 1.6).rotateY(PI / 2), cl); guard.position.set(0, 0.045, -0.2); guard.rotation.x = -0.4; g.add(guard); g.traverse((q) => { q.castShadow = true; }); g.scale.setScalar(h); let t = Math.random() * 9;
  const r = { o, p, v: 0, pos: o.position, step(dt) { t += dt; for (const w of ws) w.rotation.x += (r.v * dt) / (0.047 * h); if (!p.m) return; const c = t % 3.6, k = c < 2 ? (c % 1) : 1, push = k < 0.55 ? k / 0.55 : 0, back = push ? 0 : ease((k - 0.55) / 0.35);
    p.rest(); const low = push ? Math.sin(push * PI) * 0.035 : 0; p.pel.set(-0.012, 0.545 - low, -0.05); p.turn(P.UP_BODY, P.X, 0.16 + low * 2); p.turn([B.Head], P.X, -0.14); p.fk(); p.leg('L', T.set(0.006, 0.115, 0.01));
    if (push) p.leg('R', T.set(-0.085, 0.052 + Math.max(0, push - 0.8) * 0.25, 0.14 - push * 0.42)); else p.leg('R', T.set(-0.085 + 0.075 * back, 0.1 + Math.sin(back * PI) * 0.05 + 0.02 * back, -0.28 + 0.13 * back));
    for (const [s, q] of [['L', 1], ['R', -1]]) p.arm(s, T.set(q * 0.115, 0.625, 0.16), Q.set(q, -0.9, -0.5)); p.apply(); } }; return r;
}
// ---------- kočárek: korba s boudou, pérovaný rám, čtyři kola a madlo; rozměry jsou v násobcích výšky maminky
function pram(color) {
  const g = new THREE.Group(), cl = mat(color, 0.85), dk = mat(0x1b1c1f, 0.8), al = mat(0xb9bdc2, 0.3, 0.8), li = mat(0xe9e4d8, 0.95), add = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; }; cl.side = THREE.DoubleSide; const wheels = [];
  add(new THREE.SphereGeometry(1, 28, 12, 0, PI * 2, PI * 0.5, PI * 0.5).scale(0.105, 0.125, 0.235), cl, 0, 0.45, 0.5); add(new THREE.TorusGeometry(1, 0.045, 7, 32).rotateX(PI / 2).scale(0.105, 0.12, 0.235), dk, 0, 0.45, 0.5);
  add(new THREE.SphereGeometry(1, 24, 10, 0, PI * 2, 0, PI * 0.5).scale(0.096, 0.045, 0.2), li, 0, 0.447, 0.53);
  const hood = add(new THREE.SphereGeometry(1, 24, 14, PI, PI, 0, PI).rotateX(-0.12).scale(0.108, 0.145, 0.14), cl, 0, 0.455, 0.6); hood.rotation.y = PI; for (const a of [0.05, 0.75, 1.4]) { const r = add(new THREE.TorusGeometry(1, 0.03, 5, 24, PI).scale(0.109, 0.146, 0.14), dk, 0, 0.455, 0.6); r.rotation.x = a; }
  for (const s of [-1, 1]) { const x = s * 0.095; for (const [a, b, r] of [[[x, 0.62, 0.23], [x, 0.09, 0.67], 0.008], [[x, 0.36, 0.67], [x, 0.09, 0.33], 0.008], [[x, 0.09, 0.33], [x, 0.09, 0.67], 0.006]]) g.add(tube(a, b, r, al)); for (const z of [0.33, 0.67]) { const w = new THREE.Group(), R = z < 0.5 ? 0.085 : 0.07; w.position.set(s * 0.115, R + 0.008, z); w.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.013, 8, 28).rotateY(PI / 2), dk), new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.024, 12).rotateZ(PI / 2), al)); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI; w.add(tube([0, Math.cos(a) * R, Math.sin(a) * R], [0, -Math.cos(a) * R, -Math.sin(a) * R], 0.0035, al)); } w.userData.r = R; g.add(w); wheels.push(w); } }
  g.add(tube([-0.1, 0.62, 0.23], [0.1, 0.62, 0.23], 0.011, dk), tube([-0.115, 0.09, 0.33], [0.115, 0.09, 0.33], 0.006, al), tube([-0.115, 0.078, 0.67], [0.115, 0.078, 0.67], 0.006, al)); add(new THREE.BoxGeometry(0.17, 0.045, 0.26), dk, 0, 0.15, 0.5); g.traverse((o) => { o.castShadow = true; }); g.userData.wheels = wheels; return g;
}
export function mum(L, o) {
  const s = P.stroller(L, { k: 0.5, name: 'Female_Adult_05', wait: 1.6, ...o }), g = pram(o.color || 0x3f5f7a), h = s.p.h; g.scale.setScalar(h); s.p.o.add(g);
  s.after = (p, dt) => { for (const [q, k] of [['L', 1], ['R', -1]]) p.arm(q, T.set(k * 0.075, 0.625, 0.205), Q.set(k, -1, -0.35)); for (const w of g.userData.wheels) w.rotation.x += (p.speed(walk(p)) * 0.5 * s.mix * dt) / (w.userData.r * h); }; return s;
}

// ---------- cestující v tramvaji: projdou uličkou, najdou volné místo, sednou si, zase vstanou a jdou jinam
export function passengers(L, { seats, ranges, H = 36, seatY = 9.6, solids, k = 0.42, side = 3.5, aim = false }) {
  const list = [], free = seats.filter((s) => !s.sitter), LANES = [-6.6, -3.3, 0, 3.3, 6.6];
  ranges.forEach(([a, b], i) => {
    const p = new P.Person(P.nextAdult(), { h: H, hue: (i * 1.9) % 6 }), w = { p, a, b, x: a + (b - a) * (0.15 + 0.7 * ((i * 0.618) % 1)), z: LANES[(i * 2) % 5], mode: 'stand', t: 0.4 + (i % 3) * 1.1, mix: 0, sit: 0, seat: null, goal: null, wt: Math.random() * 5 }; p.o.rotation.y = i % 2 ? PI / 2 : -PI / 2; L.raw(p.o); list.push(w);
  });
  const blocked = (w, z, dir) => { const x0 = Math.min(w.x, w.x + dir * 20) - 2, x1 = Math.max(w.x, w.x + dir * 20) + 2;
    for (const s of api.solids) if (s.y0 < 12 && s.y1 > 1 && s.x1 > x0 && s.x0 < x1 && s.z1 > z - 4 && s.z0 < z + 4 && (s.x1 - w.x) * dir > 0) return true;
    return list.some((o) => o !== w && o.mode !== 'seated' && Math.abs(o.z - z) < 6 && (o.x - w.x) * dir > 0 && Math.abs(o.x - w.x) < 26); };
  const pick = (w) => { const c = free.filter((s) => !s.taken && s.x > w.a && s.x + 10 < w.b && Math.abs(s.x + 10 - w.x) > 20); if (c.length) return c[Math.floor(Math.random() * c.length)]; return null; };
  const seatFoot = new V3(), D = PI / 2;
  const api = { list, solids, step(dt, pl) {
    for (const w of list) {
      const p = w.p, o = p.o; if (!p.m) { o.position.set(w.x, 0, w.z); continue; } w.t -= dt; const v = p.speed(walk(p)) * k; let yaw = o.rotation.y, go = false;
      if (w.mode === 'stand') { if (w.t <= 0) { const s = pick(w); if (s) { s.taken = true; w.seat = s; w.goal = s.x + 10.4; } else { w.seat = null; w.goal = w.x > (w.a + w.b) / 2 ? w.a + 8 : w.b - 8; } w.mode = 'walk'; } }
      else if (w.mode === 'walk') {
        const dx = w.goal - w.x, dir = Math.sign(dx); let near = w.seat ? w.seat.side * 4 : pl.z; if (Math.abs(dx) > 26) near = (pl.x - w.x) * dir > 0 && Math.abs(pl.x - w.x) < 60 && aim ? pl.z : w.z;
        if (Math.abs(dx) < 1.2) { if (w.seat) { w.mode = 'down'; w.t = 0; w.fx = w.x; w.fz = w.z; } else { w.mode = 'stand'; w.t = 1.5 + Math.random() * 2; } }
        else { const opts = LANES.slice().sort((q, r) => Math.abs(q - near) - Math.abs(r - near)), ln = opts.find((z) => !blocked(w, z, dir)); const tight = L.narrow && L.narrow(w.x); go = ln !== undefined || Math.abs(dx) < 6; const want = ln === undefined ? w.z : tight ? Math.max(-4.5, Math.min(4.5, ln)) : ln; const dz = Math.max(-side * dt * 2, Math.min(side * dt * 2, want - w.z)); if (go || Math.abs(dz) > 0.001) w.z += dz; if (go) w.x += dir * Math.min(Math.abs(dx), v * w.mix * dt); yaw = Math.atan2(dir, (dz / dt / v) * 0.6 || 0); if (!go) { w.stuck = (w.stuck || 0) + dt; if (w.stuck > 2.5) { w.stuck = 0; if (w.seat) w.seat.taken = false; w.seat = null; w.goal = dir > 0 ? w.a + 8 : w.b - 8; } } }
      } else if (w.mode === 'down') { w.t += dt * 2; w.sit = Math.min(1, w.t / 1.7); if (w.sit >= 1) { w.mode = 'seated'; w.t = 5 + Math.random() * 6; } yaw = D; }
      else if (w.mode === 'seated') { yaw = D; if (w.t <= 0) { w.mode = 'up'; w.t = 0; w.fx = w.seat.x + 10.4; w.fz = w.seat.side * 7; } }
      else { w.t += dt * 2; w.sit = Math.max(0, 1 - w.t / 1.5); yaw = D; if (w.sit <= 0) { w.x = w.fx; w.z = w.fz; w.seat.taken = false; w.seat = null; w.mode = 'stand'; w.t = 0.3 + Math.random() * 1.2; } }
      w.mix += ((go ? 1 : 0) - w.mix) * Math.min(1, dt * 5); w.yaw = yaw; const e = ease(w.sit);
      if (w.sit > 0) { o.position.set(w.fx + (w.seat.x + 5.6 - w.fx) * e, 0, w.fz + (w.seat.side * 17 - w.fz) * ease(w.sit * 1.25)); } else o.position.set(w.x, 0, w.z);
      turnTo(o, yaw, dt * 6); w.wt += dt * k * w.mix; w.tt = (w.tt || Math.random() * 9) + dt; p.clip(idle(p), w.tt); if (w.mix > 0.01) p.clip(walk(p), w.wt, w.mix);
      if (w.sit > 0) { p.clip(p.female ? 'f_sit_chair_breathe_01' : 'm_sit_chair_breathe_01', w.tt, e); p.pel.lerp(T.set(0, seatY / H + 0.056, 0), e); p.fk(); for (const [s, q] of [['L', 1], ['R', -1]]) p.leg(s, Q.copy(p.p[B[s + 'Foot']]).lerp(seatFoot.set(q * 0.062, 0.046, 0.14), e)); p.apply(); } else p.show();
    }
  } }; return api;
}
