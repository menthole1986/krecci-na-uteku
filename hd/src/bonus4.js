// Bonus 4: Bruslení. Zamrzlý rybník: křeček klouže setrvačností, brzdí piruetou, sbírá semínka
// a vyhýbá se dírám v ledu a bruslařům. Nakonec si s ním přijdou zabruslit Natálka s Terezkou.
import { HD } from './hdset.js';
import * as PPL from './hdpeople.js';
import { person } from './bonus1.js';
import * as BK from './bonuskit.js';
import * as B4 from './hdb4.js';

const A = 44, B = 32;                            // poloosy rybníka

export function buildBonus4(L) {
  const { THREE, M, hard } = L, { std, smooth } = BK, rnd = BK.random(77), name = BK.NAMES[hard ? 'faflik' : 'lili'], PI2 = Math.PI * 2;
  L.sky(0xcfdff0, 110, 300); L.outdoor(); L.bounds(-40); L.noShoot(); L.flag({ snow: true, mirrorY: 0.03, winTitle: 'Krasobruslení!', points: 0, pace: 1.2 });
  const at = (a, k = 1) => [Math.cos(a) * A * k, Math.sin(a) * B * k];

  const HOLES = [[0.9, 0.5], [2.7, 0.74], [4.5, 0.5], ...(hard ? [[5.7, 0.74], [3.5, 0.5]] : [])].map(([a, k]) => at(a, k)), HR = 1.9;
  const N = B4.on() ? B4.pond(L, { A, B, HOLES, HR }) : null;   // realistický vzhled okolí, ledu a kuželů

  // ---------- led, sníh a okolí
  L.block(-170, -2, -150, 170, 0, 150, 0, { hide: true });
  const own = (g, m, x, y, z, sh = true) => { const o = new THREE.Mesh(g, m); o.userData.hdSkip = true; return L.put(o, x, y, z, sh); }, snowM = std(0xf3f7fc, { roughness: 0.95 }); snowM.userData.surf = 'snow';
  if (!N) { const g = new THREE.RingGeometry(1, 5.4, 120, 34), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), a = Math.atan2(y, x), e = r - 1; p.setXYZ(i, x * A, y * B, Math.min(1, e * 9) * 0.9 + Math.sin(a * 9 + r * 4) * 0.35 * Math.min(1, e * 3) + Math.sin(a * 4 - r * 7) * 0.5 * Math.min(1, e) + Math.max(0, r - 2.6) * 1.6); } g.rotateX(-Math.PI / 2); g.computeVertexNormals(); const m = own(g, snowM, 0, 0, 0, false); m.receiveShadow = true; m.material.side = THREE.DoubleSide; }
  if (!N) { const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), k = g.createRadialGradient(512, 512, 60, 512, 512, 720); k.addColorStop(0, '#5f9dbf'); k.addColorStop(0.62, '#86b9d3'); k.addColorStop(0.92, '#b5d6e6'); k.addColorStop(1, '#eaf4f9'); g.fillStyle = k; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.02 + rnd() * 0.045})`; g.beginPath(); g.ellipse(rnd() * 1024, rnd() * 1024, 20 + rnd() * 90, 10 + rnd() * 40, rnd() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 260; i++) { const x = rnd() * 1024, y = rnd() * 1024, r = 40 + rnd() * 260, q = rnd() * 6.3; g.strokeStyle = `rgba(255,255,255,${0.25 + rnd() * 0.5})`; g.lineWidth = 0.8 + rnd() * 1.4; g.beginPath(); g.arc(x, y, r, q, q + 0.2 + rnd() * 0.8); g.stroke(); }
    for (let i = 0; i < 9; i++) { let x = rnd() * 1024, y = rnd() * 1024, q = rnd() * 6.3; g.strokeStyle = 'rgba(70,120,150,.35)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) { q += (rnd() - 0.5) * 1.1; x += Math.cos(q) * 34; y += Math.sin(q) * 34; g.lineTo(x, y); } g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = own(new THREE.CircleGeometry(1.02, 96).rotateX(-Math.PI / 2).scale(A, 1, B), BK.glossy(std(0xffffff, { map: t, roughness: 0.16, metalness: 0.08, envMapIntensity: 1.3 }), 0.55), 0, 0.03, 0, false); m.receiveShadow = true; }
  if (!N) for (const [a, k, h] of [[0.2, 1.5, 19], [0.62, 1.42, 15], [0.95, 1.62, 22], [2.1, 1.6, 20], [2.55, 1.42, 16], [2.95, 1.55, 23], [3.6, 1.5, 17], [4.05, 1.55, 21], [5.2, 1.6, 22], [5.65, 1.45, 16], [6, 1.65, 20], [4.72, 1.85, 24]]) { const [x, z] = at(a, k); BK.fir(L, x, 0.6, z, h, h * 0.27, { snow: 1, dense: L.touch ? 0.85 : 1.15, seed: Math.round(h + a * 10) }); }
  // bouda s horkým čajem, lavičky a světýlka
  if (N) { L.block(-8, 0, 43, 8, 11, 53, 0, { hide: true }); L.label('Horký čaj', 0, 10.1, 42.55, { size: 1.8, color: '#fff3d6' }).rotation.y = Math.PI; } else { const wood = 0x8a5a36; L.block(-8, 0, 43, 8, 11, 53, wood); L.block(-5.4, 4, 42.7, 5.4, 8.8, 43.1, 0x3a2618, { ghost: true }); L.block(-6.4, 3.3, 41, 6.4, 3.8, 43, 0xb98a58, { ghost: true }); for (const s of [-1, 1]) { const r = own(new THREE.BoxGeometry(11, 0.7, 13), snowM, s * 4.4, 12.9, 48); r.rotation.z = -s * 0.42; } L.label('Horký čaj', 0, 10, 42.6, { size: 1.8, color: '#fff3d6' }).rotation.y = Math.PI; for (const x of [-3, -1, 1.4]) L.put(M.cyl(0.35, 0.7, 0xc9202f), x, 4.15, 41.8); }
  if (!N) for (const [x, r] of [[-20, 0.35], [20, -0.35]]) { const g = new THREE.Group(); for (const [y, z, h, d] of [[2.4, 0, 0.3, 2], [3.9, 1, 1.2, 0.3]]) { const b = M.box(8, h, d, 0x9a6a40); b.position.set(0, y, z); g.add(b); } for (const q of [-3.2, 3.2]) { const b = M.box(0.5, 2.4, 1.8, 0x4a4f55); b.position.set(q, 1.2, 0); g.add(b); } const z = Math.sqrt(1 - (x / A) ** 2) * B + 5; g.rotation.y = r; L.put(g, x, 0.6, z); }
  if (!N) { const pos = [], poles = 14; for (let i = 0; i < poles; i++) { const [x, z] = at(i / poles * PI2, 1.09); L.put(M.cyl(0.16, 9, 0x5a4634), x, 4.8, z); const [x2, z2] = at((i + 1) / poles * PI2, 1.09); for (let j = 0; j < 9; j++) { const u = j / 9; pos.push([x + (x2 - x) * u, 9.1 - Math.sin(u * Math.PI) * 1.7, z + (z2 - z) * u, i + j]); } } const o = new THREE.Object3D(), c = new THREE.Color(), m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial(), pos.length); pos.forEach(([x, y, z, i], k) => { o.position.set(x, y, z); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.setHex([0xffc95a, 0xff6a5a, 0x6fd3ff, 0x8dff9a][i % 4])); }); m.userData.hdSkip = true; L.raw(m); }
  if (!N) { const s = [[0, 1.7, 1.8], [0, 4.1, 1.35], [0, 6, 0.95]], [x, z] = at(5.95, 1.14); for (const [, y, r] of s) own(new THREE.SphereGeometry(r, 26, 18), snowM, x, y, z); const n = own(new THREE.ConeGeometry(0.17, 0.95, 12).rotateZ(Math.PI / 2), std(0xf07f1f), x - 1.2, 6, z); n.rotation.y = 0; for (const q of [-0.32, 0.32]) own(new THREE.SphereGeometry(0.12, 10, 8), std(0x1b1b1d), x - 0.86, 6.3, z + q); own(new THREE.CylinderGeometry(0.75, 0.75, 1, 22), std(0x23232a), x, 7.2, z); own(new THREE.CylinderGeometry(1.15, 1.15, 0.14, 22), std(0x23232a), x, 6.75, z); own(new THREE.TorusGeometry(0.95, 0.24, 8, 26).rotateX(Math.PI / 2), std(0xd0303c), x, 5.2, z); }
  const snow = BK.snowfall(L, L.touch ? 380 : 650, 34, 24);

  // ---------- díry v ledu: tmavá voda, okraj a páska na kuželech, ať jsou vidět zdaleka
  for (const [x, z] of HOLES) {
    const g = new THREE.CircleGeometry(HR, 22), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const k = 0.88 + ((i * 7) % 5) * 0.05; p.setXY(i, p.getX(i) * k, p.getY(i) * k); } p.setXY(p.count - 1, p.getX(1), p.getY(1)); g.rotateX(-Math.PI / 2); own(g, HD.waves ? BK.liquid({ deep: 0x0a2c40, k: 2.4, amp: 0.55 }) : std(0x0d2b3c, { roughness: 0.04, metalness: 0.3 }), x, 0.055, z, false); if (N) continue;
    for (let i = 0; i < 13; i++) { const a = i / 13 * PI2, b = own(new THREE.DodecahedronGeometry(0.34 + rnd() * 0.2, 0).scale(1.2, 0.35, 0.8), std(0xe6f3fa, { roughness: 0.25 }), x + Math.cos(a) * (HR + 0.1), 0.08, z + Math.sin(a) * (HR + 0.1)); b.rotation.y = a * 3; }
    const cs = [0, 1, 2, 3].map((i) => [x + Math.cos(i * 1.571 + 0.78) * 3.1, z + Math.sin(i * 1.571 + 0.78) * 3.1]); cs.forEach(([u, v], i) => { own(new THREE.ConeGeometry(0.42, 1.9, 18), std(0xff6a13, { roughness: 0.5 }), u, 0.98, v); own(new THREE.CylinderGeometry(0.24, 0.31, 0.32, 18), std(0xffffff), u, 0.98, v); own(new THREE.BoxGeometry(1, 0.1, 1), std(0xff6a13), u, 0.08, v); const [q, w] = cs[(i + 1) % 4], l = Math.hypot(q - u, w - v); for (let j = 0; j < 8; j++) { const t = (j + 0.5) / 8, b = own(new THREE.BoxGeometry(l / 8, 0.24, 0.03), std(j % 2 ? 0xffffff : 0xe03131), u + (q - u) * t, 1.75 - Math.sin(t * Math.PI) * 0.16, v + (w - v) * t, false); b.rotation.y = -Math.atan2(w - v, q - u); } });
  }

  // ---------- bruslaři
  const blade = () => { const g = new THREE.Group(), steel = std(0xcfd6dc, { metalness: 0.95, roughness: 0.2 }), boot = std(0xf4f4f2, { roughness: 0.4 }), a = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.02, 0.17), steel), b = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.075, 4, 12).rotateX(Math.PI / 2), boot), c = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.03, 0.07, 14), boot); a.position.set(0, -0.062, 0.035); b.position.set(0, -0.028, 0.035); c.position.set(0, 0.015, -0.004); g.add(a, b, c); g.traverse((m) => { m.castShadow = true; }); return BK.skip(g); };
  const skates = (p) => { p.gear = p.gear || []; for (const k of ['LFoot', 'RFoot']) { const b = blade(); p.gear.push([PPL.BONE[k], b]); p.o.add(b); } };
  // pletená šála kolem krku s volným koncem
  const scarf = (p, c) => { const g = new THREE.Group(), m = std(c, { roughness: 1 }), a = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.021, 10, 26).rotateX(Math.PI / 2).scale(1.05, 1.25, 1.1), m), b = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.15, 0.014), m); a.position.set(0, 0.006, 0.004); b.position.set(0.03, -0.075, 0.075); b.rotation.x = -0.12; g.add(a, b); BK.skip(g); p.gear.push([PPL.BONE.Neck ?? PPL.BONE.Spine2, g]); p.o.add(g); };
  const V = () => new THREE.Vector3(), T = V(), Q = V(), glide = (p, t) => { if (!p.m) return; const s = Math.sin(t * 2.6), w = Math.abs(s), side = s > 0 ? 1 : -1; p.rest(); p.pel.set(0.045 * s, 0.485 - 0.02 * (1 - w), -0.03); p.turn(PPL.UP_BODY, PPL.X, 0.38); p.turn([PPL.BONE.Head], PPL.X, -0.26); p.fk();
    for (const [k, sg] of [['L', 1], ['R', -1]]) { const push = side === sg ? 0 : w; p.leg(k, T.set(sg * (0.055 + push * 0.17), 0.066 + push * 0.05, 0.05 - push * 0.26)); p.arm(k, T.set(sg * 0.2, 0.6 + 0.05 * w, 0.07 + sg * s * -0.17), Q.set(sg * 0.7, -0.7, -0.4).normalize()); } p.apply(); };
  const LOOPS = [[0.36, 1, 7.4, 'Female_Adult_05', 10], [0.62, 1, 8.6, 'Male_Adult_03', 10.6], [0.62, 1, 8.6, 'Male_Child_01', 7.4], [0.87, 1, 9.6, 'Female_Adult_09', 9.8], ...(hard ? [[0.87, 1, 9.6, 'Male_Adult_17', 10.4], [0.36, 1, 7.4, 'Male_Child_02', 7.2]] : [])], TOY = [[0xd9480f, 0x34506e], [0x2b8a3e, 0x3a3f45], [0x1971c2, 0x34506e], [0x9c36b5, 0x26262a], [0xe0a800, 0x34506e], [0xc2255c, 0x34506e]];
  const hat = (i) => { const m = B4.stuff(), h = new THREE.Mesh(B4.hatGeo([0xb5342c, 0x27496b, 0xd99a2b, 0, 0x3c6e4a, 0x7a3d6b][i]).geo(), m); h.castShadow = true; return BK.skip(h); };
  const crew = LOOPS.map(([k, dir, v, who, h], i) => { let o, p = null; if (HD.pbr) { p = new PPL.Person(who, { h, hue: i * 1.1 }); o = p.o; skates(p); if (N && i !== 3) p.gear.push([PPL.BONE.Head, hat(i)]); L.raw(o); if (N && i !== 3) o.add(p.gear[p.gear.length - 1][1]); } else { o = L.put(person(L, { h, top: TOY[i][0], legs: TOY[i][1], hair: 0x4a3424, style: 'short' }), 0, 0, 0); } o.position.y = 0.08; return { k, dir, v, o, p, a: i * 2.3 + (i > 3 ? 1.2 : 0), t: i * 1.7 }; });
  const roll = (dt) => { for (const s of crew) { const sx = Math.sin(s.a) * A * s.k, cz = Math.cos(s.a) * B * s.k; s.a += s.dir * s.v * dt / Math.hypot(sx, cz); s.t += dt; const [x, z] = at(s.a, s.k); s.o.position.x = x; s.o.position.z = z; s.o.rotation.y = Math.atan2(-Math.sin(s.a) * A * s.dir, Math.cos(s.a) * B * s.dir); s.o.rotation.z = 0.08 * s.dir; if (s.p) glide(s.p, s.t); else s.o.userData.arms.forEach((m, i) => { m.rotation.x = Math.sin(s.t * 2.6 + i * Math.PI) * 0.6; }); } };

  // ---------- semínka a mrkve
  const halo = [];
  const spots = [[0.3, 0.75], [0.75, 0.75], [1.35, 0.5], [1.75, 0.76], [2.25, 0.5], [3.1, 0.52], [3.35, 0.78], [3.95, 0.75], [4.05, 0.48], [5.05, 0.75], [5.3, 0.48], [6, 0.5], ...(hard ? [[1.2, 0.93], [2.2, 0.94], [4.6, 0.93], [0, 0.94]] : [])].map(([a, k]) => at(a, k));
  for (const [x, z] of spots) { L.seed(x, 0.75, z); const g = L.put(BK.glow(L, 0xffc040, 2.1, 0.9), x, 0.8, z, false); halo.push({ x, z, g }); } for (const a of hard ? [3.14] : [3.14, 4.72]) { const [x, z] = at(a, 0.93); L.carrot(x, 0.05, z); }
  L.spawn(0, 0.05, B * 0.8, -Math.PI / 2);
  const ring = own(new THREE.RingGeometry(2.6, 3.2, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.8, depthWrite: false }), 0, 0.08, 0, false); ring.visible = false; const beam = L.put(BK.glow(L, 0xffe08a, 9, 0.6), 0, 2, 0, false); beam.visible = false;
  const point = BK.pointer(L, 0xff8a00), spray = []; for (let i = 0; i < 26; i++) { const m = own(new THREE.SphereGeometry(0.09, 6, 4), snowM, 0, -50, 0, false); spray.push({ m, t: 9, vx: 0, vy: 0, vz: 0 }); }
  let clock = 0, done = false, safe = [0, B * 0.8], si = 0, was = 0, chain = 0, bump = 0;
  const puff = (p, n) => { for (let i = 0; i < n; i++) { const s = spray[si = (si + 1) % spray.length]; s.t = 0; s.x = p.x; s.y = 0.15; s.z = p.z; s.vx = p.vx * 0.5 + (rnd() - 0.5) * 4; s.vz = p.vz * 0.5 + (rnd() - 0.5) * 4; s.vy = 1.5 + rnd() * 2; } };

  L.tick((dt, { p, G, hurt, toast, sfx }) => {
    if (N) N.check(); clock += dt; bump -= dt; roll(dt); snow(dt, p.x, p.z); const v = Math.hypot(p.vx, p.vz), left = G.seedsTotal - G.seeds;
    G.grip = (q) => (q.spin > 0 ? 5.5 : q.onGround ? (hard ? 1.35 : 1.7) : 0.8);
    // okraj rybníka: měkký náraz do sněhu
    const e = Math.hypot(p.x / (A - 0.8), p.z / (B - 0.8)); if (e > 1) { const nx = p.x / A / A, nz = p.z / B / B, n = Math.hypot(nx, nz), d = (p.vx * nx + p.vz * nz) / n; p.x /= e; p.z /= e; if (d > 0) { p.vx -= nx / n * d * 1.4; p.vz -= nz / n * d * 1.4; if (d > 4) { puff(p, 8); sfx.bounce(); } } }
    // pirueta: brzdí a je za ni bod navíc, když ji křeček udělá v jízdě
    if (p.spin > 0 && was <= 0) { puff(p, 6); if (v > 4) { chain = clock - (G.lastSpin || -9) < 2.6 ? chain + 1 : 1; G.lastSpin = clock; G.points += 10 * chain; toast(chain > 1 ? `Pirueta! +${10 * chain} (${chain} za sebou)` : 'Pirueta! +10', 900); } } was = p.spin;
    if (v > 5 && Math.abs(p.hx * p.vz - p.hz * p.vx) > v * 0.55 && p.onGround && rnd() < 0.5) puff(p, 1);
    for (const s of spray) { s.t += dt; if (s.t > 0.7) { s.m.position.y = -50; continue; } s.vy -= 11 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.m.position.set(s.x, Math.max(0.05, s.y), s.z); }
    // díry a bruslaři
    let near = 99; for (const [x, z] of HOLES) near = Math.min(near, Math.hypot(p.x - x, p.z - z)); if (near > 5 && p.onGround) safe = [p.x, p.z];
    if (near < HR - 0.35 && p.y < 0.4) { hurt(); sfx.pop(); puff(p, 14); toast('Žbluňk! Voda je ledová. Brzdi piruetou.', 1700); p.x = safe[0]; p.z = safe[1]; p.vx = p.vz = 0; p.vy = 4; p.inv = Math.max(p.inv, 1.6); }
    for (const s of crew) { const dx = p.x - s.o.position.x, dz = p.z - s.o.position.z, d = Math.hypot(dx, dz), cx = Math.cos(G.cam.yaw), cz = Math.sin(G.cam.yaw), beh = dx * cx + dz * cz; s.o.visible = !(beh > 3 && beh < 17 && Math.abs(dx * cz - dz * cx) < 3);   // kdo by stál těsně před kamerou, ten se na chvíli schová
      if (d < 1.45 && p.y < 3 && bump <= 0) { bump = 1.2; if (p.inv <= 0) { hurt(); toast('Pozor na bruslaře!', 1200); } p.vx = dx / (d || 1) * 8; p.vz = dz / (d || 1) * 8; } }
    G.cp = { x: safe[0], y: 0.05, z: safe[1], yaw: G.cam.yaw }; G.status = left ? `Semínka ${G.seeds}/${G.seedsTotal} · Body ${G.points}` : `Doprostřed! · Body ${G.points}`; G.winStats = `Body za piruety: ${G.points}`;
    const rest = G.pickups.filter((k) => k.type === 'seed'); for (const h of halo) h.g.visible = rest.some((q) => q.x === h.x && q.z === h.z); point(p, !left ? { x: 0, z: 0 } : left <= 4 ? rest.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] : null);
    if (!left && !done) { done = true; ring.visible = beam.visible = true; sfx.ding(); toast('Máš všechna semínka! Dojeď doprostřed rybníka.', 2200); L.goal([-3, -1, -3, 3, 4, 3], end); } if (done) { ring.rotation.y = clock; beam.material.opacity = 0.45 + Math.sin(clock * 4) * 0.2; }
    G.hints = clock < 9 ? [{ x0: -99, x1: 99, text: 'Led klouže. Zatoč včas a brzdi piruetou, za každou v jízdě máš body navíc.' }] : [];
  });

  // ---------- konec: holky přijedou na bruslích a tančí s křečkem dokola
  const fly = BK.hearts(L, 12, 0.36), say = BK.lines([[0.6, '„Koukej, umí piruety!“'], [3.4, '„Počkej na nás!“'], [7.4, 'A teď všichni spolu!']], 2400); let girls = null;
  const end = {
    cam: [0, 8, 21, 0, 3.4, 0],
    begin({ p, G }) { G.hints = []; for (const s of crew) s.o.visible = true; point(p, null); ring.visible = beam.visible = false; p.x = p.z = 0; p.y = 0.05; p.vx = p.vz = 0; girls = ['natalka', 'terezka'].map((w, i) => { const g = BK.kin(L, w, (i ? 1 : -1) * 30, -14, { y: 0.08 }); if (HD.pbr) { g.userData.fam.glide = true; skates(g.userData.person); scarf(g.userData.person, i ? 0xd0303c : 0x2f9e8f); } return g; }); },
    step(dt, { p, t, sfx, toast, cam }) {
      say(t, toast); snow(dt, 0, 0); for (const s of crew) s.k += (0.9 - s.k) * dt * 0.6; roll(dt);
      const spin = t * 1.15, inU = smooth(t / 5), R = 5 + 25 * (1 - inU);
      girls.forEach((g, i) => { const a = spin + i * Math.PI, x = Math.cos(a) * R, z = Math.sin(a) * R * (0.55 + 0.45 * inU), dx = x - g.position.x, dz = z - g.position.z; g.position.x = x; g.position.z = z; const dance = smooth((t - 6.6) / 1), face = Math.atan2(-x, -z), way = Math.atan2(dx, dz); BK.turnTo(g, dance > 0.5 ? face + Math.sin(t * 2) * 0.4 : way, dt * 6); BK.cheer(g, dance * (0.75 + 0.25 * Math.sin(t * 3 + i)), t); if (HD.pbr) { const f = g.userData.fam; f.lean = 0.2 * (1 - dance); f.crouch = 0.12 + Math.abs(Math.sin(t * 3 + i)) * 0.1; } });
      const w = t * (t > 6.6 ? 9 : 4); p.hx = Math.sin(w); p.hz = Math.cos(w); p.y = 0.05 + Math.max(0, Math.sin(t * 4)) * (t > 6.6 ? 0.9 : 0); if (t > 7) fly(t - 7, 0, 2, 0, 3);
      cam([Math.sin(t * 0.09) * 21, 8.4 - inU, Math.cos(t * 0.09) * 21, 0, 3.6, 0]); return t > 12.5;
    },
  };
  L.winText(`${name} bruslí jako mistr světa. Natálka s Terezkou se přidaly a tančily spolu, dokud nezačalo mrazit do tlapek.`);
  L.cam({ back: 1.9, pitch: 0.46, lookUp: 0.6 });
  BK.opening(L, { from: [38, 17, 40, 0, 1, -4], to: [9, 6, 34, 0, 1, 18], time: 6.2, says: [[0.2, 'Zamrzlý rybník za domem'], [2.6, `${name} ještě nikdy nebruslí${hard ? 'l' : 'la'}. Ale zkusí to!`]], step(dt) { roll(dt); snow(dt, 10, 20); } });
}
