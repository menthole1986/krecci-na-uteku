// Bonus 6: Závod Lili proti Faflíkovi. Dva křečci v průhledných koulích, tři kola kolem bytu.
// Hráč si vybere křečka, druhého řídí počítač. Oba dojedou do cíle a oba dostanou mrkev.
import { HD } from './hdset.js';
import * as BK from './bonuskit.js';
import { byt } from './hdb6.js';

const LAPS = 3, CX = 43, CZ = 27, CR = 12, H = 17, BR = 1.12;   // střed dráhy, zaoblení rohů, výška stropu, poloměr koule

export function buildBonus6(L) {
  const { THREE, M, hard: faf } = L, hard = faf && !L.net, { std, smooth, clamp } = BK, rnd = BK.random(91), me = faf ? 'faflik' : 'lili', foe = faf ? 'lili' : 'faflik', ME = BK.NAMES[me], FOE = BK.NAMES[foe], COL = { lili: 0xff5fa2, faflik: 0x2f8fe5 };
  L.bounds(-40); L.noShoot(); L.fullJump(); L.bg(0xf1ece4); L.flag({ pace: 0.0001, grip: () => 2.5, winTitle: 'Cíl!' });
  const own = (g, m, x, y, z, sh = true) => { const o = new THREE.Mesh(g, m); o.userData.hdSkip = true; return L.put(o, x, y, z, sh); }, deco = (a, b, c, d, e, f, col, o = {}) => L.block(a, b, c, d, e, f, col, { ghost: true, ...o });

  // ---------- byt: čtyři pokoje kolem středu
  const X = 56, Z = 40, V = byt(L), n0 = V.znacka();        // V = vzhled pro Realismus; kusy mezi značkami vidí jen Hračka
  const floor = (x0, z0, x1, z1, col, tex) => L.block(x0, -1, z0, x1, 0, z1, col, { tex, cast: false });
  floor(-X, 14, X, Z, 0xc99a66, 'wood'); floor(-X, -Z, X, -14, 0xd9d4cb, 'tile'); floor(30, -14, X, 14, 0xe3c39a, 'wood'); floor(-X, -14, -30, 14, 0xb98a5e, 'wood');
  deco(-X, H, -Z, X, H + 1, Z, 0xf6f3ee, { cast: false }); const wall = (a, c, d, f, col) => L.block(a, 0, c, d, H, f, col, { tex: 'plaster', cast: false });
  wall(-X, Z, X, Z + 1, 0xf1dfc4); wall(-X, -Z - 1, X, -Z, 0xdfeadf); wall(X, -Z, X + 1, Z, 0xf7d9e3); wall(-X - 1, -Z, -X, Z, 0xdbe6f0);
  // střed bytu: každá strana má barvu svého pokoje
  wall(-29.6, -13.6, 29.6, 13.6, 0xf4efe6); wall(-30, 13.6, 30, 14, 0xf1dfc4); wall(-30, -14, 30, -13.6, 0xdfeadf); wall(29.6, -14, 30, 14, 0xf7d9e3); wall(-30, -14, -29.6, 14, 0xdbe6f0);
  for (const [a, b, c, d] of [[-X, Z - 0.25, X, Z], [-X, -Z, X, -Z + 0.25], [X - 0.25, -Z, X, Z], [-X, -Z, -X + 0.25, Z], [-30.2, 14, 30.2, 14.2], [-30.2, -14.2, 30.2, -14], [30, -14, 30.2, 14], [-30.2, -14, -30, 14]]) deco(a, 0, b, c, 0.9, d, 0xffffff, { cast: false });
  // průchody mezi pokoji s nápisem, kam se vjíždí
  V.stareOd(n0);
  const arch = (x0, x1, z, near, far) => { const n = V.znacka(); L.block(x0, 0, z - 0.4, x0 + 3, H, z + 0.4, 0xfaf6ef); L.block(x1 - 3, 0, z - 0.4, x1, H, z + 0.4, 0xfaf6ef); L.block(x0 + 3, 10.4, z - 0.4, x1 - 3, H, z + 0.4, 0xfaf6ef); for (const x of [x0 + 2.8, x1 - 3.2]) deco(x, 0, z - 0.7, x + 0.4, 10.4, z + 0.7, 0xb98a58); deco(x0 + 2.8, 10.2, z - 0.7, x1 - 2.8, 10.7, z + 0.7, 0xb98a58); V.stareOd(n); L.label(near, (x0 + x1) / 2, 13, z + 0.5, { size: 2, color: '#6b4a3a' }); L.label(far, (x0 + x1) / 2, 13, z - 0.5, { size: 2, color: '#6b4a3a' }).rotation.y = Math.PI; };
  arch(30, X, 14, 'Dětský pokoj', 'Obývák'); arch(30, X, -14, 'Kuchyň', 'Dětský pokoj'); arch(-X, -30, -14, 'Předsíň', 'Kuchyň'); arch(-X, -30, 14, 'Obývák', 'Předsíň');
  const window2 = (x, z, ry) => { const g = new THREE.Group(), p = new THREE.Mesh(new THREE.PlaneGeometry(11, 7.6), HD.sky ? BK.skyWindow({ yaw: 1.2 + ry, hills: 0.9 }) : new THREE.MeshBasicMaterial({ color: 0xcfe6f7 })); g.add(p); for (const [w, h, a, b] of [[11.8, 0.4, 0, 3.9], [11.8, 0.4, 0, -3.9], [0.4, 8, -5.7, 0], [0.4, 8, 5.7, 0], [0.3, 7.8, 0, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), std(0xffffff)); m.position.set(a, b, 0.1); g.add(m); } V.stare(...g.children.slice(1)); BK.skip(g); g.rotation.y = ry; L.put(g, x, 10, z, false); };
  window2(-14, Z - 0.1, Math.PI); window2(16, Z - 0.1, Math.PI); window2(-10, -Z + 0.1, 0); window2(X - 0.1, 0, -Math.PI / 2);
  BK.bowl(L, 20, 0, 17, 2.1, 0x3f7fb0, { h: 1.1 }); L.block(18, 0, 15, 22, 1, 19, 0, { hide: true });   // Sheldonova miska u zdi vedle dráhy
  const n1 = V.znacka();
  // obývák
  L.item('loungeSofaCorner', -30, 0, 34, -8, 5, 40, { tint: 0x8a6fa8 }); L.item('bookcaseOpen', 2, 0, 37.4, 8, 11, 39.8, { rot: Math.PI }); L.item('bookcaseClosedDoors', 24, 0, 37.2, 31, 10.5, 39.8, { rot: Math.PI }); L.item('lampRoundFloor', -36, 0, 35.5, -32.5, 10.5, 39, { uniform: true }); L.item('cabinetTelevision', -9, 0, 14.2, 9, 3, 17.4); L.item('televisionModern', -5, 3, 14.6, 5, 9, 16.6, { solid: false }); L.item('pottedPlant', -27, 0, 14.6, -23.6, 7, 18, { uniform: true });
  V.stareOd(n1);
  BK.fir(L, 50, 0, 34.4, 14.5, 5, { dense: 1, seed: 8 }); L.block(47, 0, 31.4, 53, 3, 37.4, 0, { hide: true }); for (let i = 0; i < 26; i++) { const v = 2 + i / 26 * 10.5, r = 5 * Math.pow(1 - (v - 1) / 13.5, 0.86) * 0.95, a = i * 2.4; L.put(BK.bauble(L, 0.32, [0xc9202f, 0xe0b03a, 0x2f6fb5, 0xd9dde2][i % 4]), 50 + Math.cos(a) * r, v, 34.4 + Math.sin(a) * r); } own(new THREE.OctahedronGeometry(0.9), std(0xffcf4a, { emissive: 0xffa82e, emissiveIntensity: 0.8 }), 50, 14.9, 34.4);
  // dětský pokoj
  const n2 = V.znacka(); L.item('bedSingle', 49.6, 0, -11, 55.6, 3.6, 0, { rot: 0 }); L.item('pillowBlue', 50.8, 2.7, -10.6, 54.4, 3.7, -8.2, { solid: false }); L.item('bookcaseOpen', 53.4, 0, 3, 55.8, 11, 11, { rot: -Math.PI / 2 }); L.item('desk', 30.3, 0, -10, 35, 5.6, 0, { rot: Math.PI / 2 }); V.stareOd(n2); L.item('laptop', 31.4, 5.6, -6.6, 33.8, 7.4, -4.2, { rot: Math.PI / 2, solid: false }); V.stare(L.item('bear', 30.6, 0, 6, 34, 4.4, 9.4, { rot: Math.PI / 2, uniform: true }));
  // kuchyň
  const n3 = V.znacka(); for (let i = 0; i < 9; i++) { const x = 34 - i * 5, m = i === 2 ? 'kitchenSink' : i === 5 ? 'kitchenStove' : 'kitchenCabinet'; L.item(m, x, 0, -Z + 0.1, x + 5, 5, -35.4); if (i !== 3 && i !== 4) L.item('kitchenCabinetUpper', x, 9, -Z + 0.1, x + 5, 13, -37.4, { solid: false }); } L.item('kitchenFridge', 39.4, 0, -Z + 0.1, 45, 11, -35); L.item('sideTable', -14, 0, -18.4, -6, 5, -14.4); V.stareOd(n3); L.item('burger', -11.4, 5, -17.6, -8.6, 7, -15, { solid: false, uniform: true }); V.stare(L.item('trashcan', 24, 0, -17.4, 26.8, 4.4, -14.6));
  // předsíň
  const n4 = V.znacka(); L.item('coatRackStanding', -55, 0, 4, -51.4, 10, 7.6); V.stareOd(n4); L.item('sneaker', -55, 0, -4, -52.4, 2, 1.4, { rot: Math.PI / 2, tint: 0xff6b6b }); L.item('sneaker', -55, 0, -10.6, -52.4, 2, -5.4, { rot: Math.PI / 2, tint: 0x4dabf7 }); const n5 = V.znacka(); L.item('bookcaseClosedDoors', -32.6, 0, -8, -30.2, 9, 0, { rot: Math.PI / 2 }); L.item('pottedPlant', -54, 0, -38, -50, 8, -34, { uniform: true }); L.item('cardboardBoxClosed', -55, 0, 33, -49, 5, 39);
  for (const [x, z] of [[-20, 27], [20, 27], [-20, -27], [20, -27], [43, 0], [-43, 0]]) L.item('lampSquareCeiling', x - 1.5, H - 2.4, z - 1.5, x + 1.5, H, z + 1.5, { solid: false });

  V.stareOd(n5);
  // ---------- dráha: zaoblený obdélník; s je vzdálenost od startu
  const path = new THREE.CurvePath(), P = (x, z) => new THREE.Vector3(x, 0, z), seg = (a, b) => path.add(new THREE.LineCurve3(a, b)), arc = (a, c, b) => path.add(new THREE.QuadraticBezierCurve3(a, c, b));
  seg(P(0, CZ), P(CX - CR, CZ)); arc(P(CX - CR, CZ), P(CX, CZ), P(CX, CZ - CR)); seg(P(CX, CZ - CR), P(CX, -CZ + CR)); arc(P(CX, -CZ + CR), P(CX, -CZ), P(CX - CR, -CZ)); seg(P(CX - CR, -CZ), P(-CX + CR, -CZ)); arc(P(-CX + CR, -CZ), P(-CX, -CZ), P(-CX, -CZ + CR)); seg(P(-CX, -CZ + CR), P(-CX, CZ - CR)); arc(P(-CX, CZ - CR), P(-CX, CZ), P(-CX + CR, CZ)); seg(P(-CX + CR, CZ), P(0, CZ));
  const N = 480, LEN = path.getLength(), PT = Array.from({ length: N }, (_, i) => path.getPointAt(i / N)), at = (s, off = 0) => { const u = ((s / LEN) % 1 + 1) % 1 * N, i = Math.floor(u), a = PT[i % N], b = PT[(i + 1) % N], k = u - i, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return { x: a.x + dx * k - dz / l * off, z: a.z + dz * k + dx / l * off, dx: dx / l, dz: dz / l }; };
  const nearS = (x, z, hint) => { let best = 1e9, bi = 0; const c = Math.round(hint / LEN * N); for (let j = -26; j <= 26; j++) { const i = ((c + j) % N + N) % N, d = (PT[i].x - x) ** 2 + (PT[i].z - z) ** 2; if (d < best) { best = d; bi = c + j; } } return bi / N * LEN; };
  let okraj;
  // okraje dráhy z barevných kostek a šipky na zemi
  { const n = 124, geo = new THREE.BoxGeometry(1.5, 0.5, 0.5), m = new THREE.InstancedMesh(geo, std(0xffffff, { roughness: 0.45 }), n * 2), o = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < n * 2; i++) { const q = at((i >> 1) / n * LEN, i % 2 ? 6.4 : -6.4); o.position.set(q.x, 0.25, q.z); o.rotation.y = -Math.atan2(q.dz, q.dx); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHex([0xe03131, 0xffd43b, 0x2f9e44, 0x1c7ed6][(i >> 1) % 4])); } m.castShadow = m.receiveShadow = true; m.userData.hdSkip = true; L.raw(m); V.stare(m); okraj = m; }
  { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 16, j * 16, 16, 16); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const f = own(new THREE.PlaneGeometry(12.4, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), std(0xffffff, { map: t }), 0, 0.04, CZ, false); f.receiveShadow = true; for (const s of [-1, 1]) L.put(M.cyl(0.22, 9, 0xe03131), 0, 4.5, CZ + s * 6.7); const b = own(new THREE.PlaneGeometry(13.4, 2.6).rotateY(-Math.PI / 2), std(0xffffff, { map: t, side: THREE.DoubleSide }), 0, 8.4, CZ); b.castShadow = true; }
  const BOOST = [0.13, 0.4, 0.62, 0.88].map((u) => u * LEN), pads = BOOST.map((s) => { const sh = new THREE.Shape(); for (const k of [0, 1.7]) { sh.moveTo(k, -1.5); sh.lineTo(k + 1.3, 0); sh.lineTo(k, 1.5); sh.lineTo(k + 0.8, 1.5); sh.lineTo(k + 2.1, 0); sh.lineTo(k + 0.8, -1.5); } const q = at(s), m = own(new THREE.ShapeGeometry(sh).translate(-1.9, 0, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x35e07a, side: THREE.DoubleSide, transparent: true }), q.x, 0.06, q.z, false); m.rotation.y = -Math.atan2(q.dz, q.dx); return m; });

  // ---------- koule: sklo a dva barevné pruhy, aby bylo vidět, že se kutálí
  function ball(kind) { const g = new THREE.Group(), roll = new THREE.Group(), c = COL[kind]; const shell = new THREE.Mesh(new THREE.SphereGeometry(BR, 40, 26), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.26, roughness: 0.03, metalness: 0.15, envMapIntensity: 2.6, depthWrite: false })), seam = new THREE.Mesh(new THREE.TorusGeometry(BR, 0.05, 8, 60), std(c, { roughness: 0.3 })), caps = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 30), std(c, { roughness: 0.3 })); m.position.z = s * BR * 0.925; return m; }), dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.075, 10), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), 26), o = new THREE.Object3D(); for (let i = 0; i < 26; i++) { const y = 1 - (i + 0.5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.4; o.position.set(Math.cos(a) * r * BR, y * BR, Math.sin(a) * r * BR); o.lookAt(0, 0, 0); o.updateMatrix(); dots.setMatrixAt(i, o.matrix); } seam.castShadow = true; roll.add(shell, seam, ...caps, dots); V.stare(shell); g.add(roll); BK.skip(g); g.userData.roll = roll; return L.put(g, 0, 0, 0, false); }
  const axis = new THREE.Vector3(), quat = new THREE.Quaternion(), rollBy = (b, dx, dz) => { const d = Math.hypot(dx, dz); if (d < 1e-5) return; axis.set(dz / d, 0, -dx / d); quat.setFromAxisAngle(axis, d / BR); b.userData.roll.quaternion.premultiply(quat); };
  const mine = ball(me), his = ball(foe), rival = L.put(L.hamster(foe, L.touch ? 6 : 8), 0, 0, 0); const tag = L.label(FOE, 0, 0, 0, { size: 0.9, color: '#' + COL[foe].toString(16).padStart(6, '0') });

  V.hotovo({ okraj, koule: [[me, mine.userData.roll, BR, COL[me]], [foe, his.userData.roll, BR, COL[foe]]] });

  // ---------- co se plete do cesty
  const vac = new THREE.Group(); { const b = std(0x2a2c30, { roughness: 0.35 }), w = std(0xe9ecef, { roughness: 0.4 }), add = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = true; vac.add(o); return o; }; add(new THREE.CylinderGeometry(1.9, 1.95, 0.75, 40), b, 0.5); add(new THREE.CylinderGeometry(1.55, 1.6, 0.12, 40), w, 0.92); add(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 24), b, 1.1); vac.userData.led = add(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3020 }), 1.34); const r = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.7, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.6, depthWrite: false })); r.position.y = 0.07; vac.add(r); vac.userData.ring = r; BK.skip(vac); }
  const vacs = [[0.5, 0]].concat(hard ? [[0.94, 2]] : []).map(([u, ph]) => { const v = vac.clone(); L.raw(v); return { v, s: u * LEN, ph, x: 0, z: 0 }; });
  const cube = (s, off, k, text, col) => { const q = at(s, off), c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f3dfb8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = col; g.lineWidth = 12; g.strokeRect(10, 10, 108, 108); g.fillStyle = col; g.font = '900 78px "Avenir Next", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; own(new THREE.BoxGeometry(k, k, k), std(0xffffff, { map: t, roughness: 0.6 }), q.x, k / 2, q.z); L.block(q.x - k / 2, 0, q.z - k / 2, q.x + k / 2, k, q.z + k / 2, 0, { hide: true }); };
  cube(0.27 * LEN, -3.4, 2, 'N', '#d6336c'); cube(0.3 * LEN, 3.6, 2, 'T', '#1c7ed6'); cube(0.72 * LEN, -3.8, 1.8, 'A', '#2f9e44'); if (hard) cube(0.2 * LEN, 3.4, 2, 'B', '#e8590c');
  for (let i = 0; i < 18; i++) { const q = at((i + 0.7) / 18 * LEN, [3, 0, -3, 1.6, -1.6][i % 5]); L.seed(q.x, 0.8, q.z); } if (!hard && !L.duo && !L.net) { const q = at(0.8 * LEN, 0); L.carrot(q.x, 0.05, q.z); }

  // ---------- závod
  const side = L.duo || (L.net && !faf) ? -2.6 : 2.6, my0 = at(-4, side), R = { s: -4, off: -side, v: 0, x: 0, z: 0, done: 0, hit: 0, skid: 0 }; L.spawn(my0.x, 0, my0.z, 0); { const q = at(-4, -side); L.flag({ cp2: { x: q.x, y: 0, z: q.z } }); }
  let my = -4, clock = 0, boost = 0, seeds = 0, state = 0, place = 0, lap = 0, bang = 0, last = null, yaw = 0; const BASE = hard ? 12 : 10.6;
  const showRival = () => { const q = at(R.s, R.off); rollBy(his, q.x - R.x, q.z - R.z); R.x = q.x; R.z = q.z; his.position.set(R.x, BR, R.z); rival.position.set(R.x, 0.14 + (R.v > 1 ? Math.abs(Math.sin(clock * 18)) * 0.06 : 0), R.z); rival.rotation.y = Math.atan2(q.dx, q.dz); tag.position.set(R.x, 3.1, R.z); tag.rotation.y = Math.atan2(-Math.cos(yaw), -Math.sin(yaw)); };
  const myBall = (p) => { if (last) rollBy(mine, p.x - last[0], p.z - last[1]); last = [p.x, p.z]; mine.position.set(p.x, p.y + BR - 0.1, p.z); };
  const race = (dt) => { const gap = R.s - my, want = R.done ? 0 : BASE * (gap > 16 ? 0.8 : gap > 6 ? 0.93 : gap < -22 ? 1.16 : gap < -8 ? 1.06 : 1) * (R.skid > 0 ? 0.35 : 1); R.skid -= dt; R.v += (want - R.v) * Math.min(1, dt * 1.8); R.s += R.v * dt; let off = Math.sin(R.s * 0.045) * 2.6; for (const v of vacs) { const d = ((v.s - R.s) % LEN + LEN) % LEN; if (d < 15) off = v.o > 0 ? -3.6 : 3.6; } for (const [u, o] of [[0.27, 3], [0.3, -3], [0.72, 2.6], [0.2, -2]]) { const d = ((u * LEN - R.s) % LEN + LEN) % LEN; if (d < 11) off = o; } R.off += clamp(off - R.off, -4 * dt, 4 * dt); };

  const result = () => place === 1 ? `${ME} ${faf ? 'dokutálel' : 'dokutálela'} kouli do cíle jako první. ${FOE} ${faf ? 'gratulovala' : 'gratuloval'} a mrkev dostali oba.` : `${FOE} ${faf ? 'byla' : 'byl'} o fous rychlejší. Mrkev ale dostali oba a odveta může začít hned!`;
  if (L.duo) two(); else if (L.net) online(); else L.tick((dt, { p, G, hurt, toast, sfx }) => {
    clock += dt; boost -= dt; bang -= dt; yaw = G.cam.yaw; G.scale = 0.92;
    // odpočet
    if (state < 4) { G.pace = 0.0001; const n = Math.floor(clock / 0.9); if (n >= state && state < 3) { toast(String(3 - state), 800); sfx.pop(); state++; } else if (n >= 3 && state === 3) { state = 4; toast('Start!', 900); sfx.ding(); } G.status = 'Připravit...'; my = nearS(p.x, p.z, my); showRival(); myBall(p); return; }
    if (G.seeds > seeds) { seeds = G.seeds; boost = Math.max(boost, 0.9); }
    const here = ((my % LEN) + LEN) % LEN; pads.forEach((m, i) => { m.material.opacity = 0.65 + Math.sin(clock * 7 + i) * 0.3; const d = Math.hypot(p.x - m.position.x, p.z - m.position.z); if (d < 2.2 && boost < 0.9) { boost = 1.5; sfx.bounce(); toast('Turbo!', 700); } });
    G.pace = (hard ? 1.72 : 1.66) * (boost > 0 ? 1.32 : 1); G.grip = () => (boost > 0 ? 3.2 : 2.5);
    const q = at(my), off = (p.x - q.x) * -q.dz + (p.z - q.z) * q.dx; if (Math.abs(off) > 5.4) { const k = Math.sign(off), nx = -q.dz * k, nz = q.dx * k, d = p.vx * nx + p.vz * nz, over = Math.abs(off) - 5.4; p.x -= nx * over; p.z -= nz * over; if (d > 0) { p.vx -= nx * d * 1.35; p.vz -= nz * d * 1.35; if (d > 5 && bang <= 0) { bang = 0.5; sfx.bounce(); } } }
    my = nearS(p.x, p.z, my); race(dt); showRival();
    // srážka koulí: jen je odstrčí
    { const dx = p.x - R.x, dz = p.z - R.z, d = Math.hypot(dx, dz); if (d < BR * 2 && p.y < 1.8) { const nx = dx / (d || 1), nz = dz / (d || 1); p.x += nx * (BR * 2 - d); p.z += nz * (BR * 2 - d); const v = p.vx * nx + p.vz * nz; if (v < 3) { p.vx += nx * (4 - v); p.vz += nz * (4 - v); } R.off = clamp(R.off + (nx * -q.dz + nz * q.dx > 0 ? -1 : 1) * dt * 9, -4.6, 4.6); if (R.hit <= 0) { R.hit = 0.6; sfx.pop(); } } R.hit -= dt; }
    for (const v of vacs) { v.o = Math.sin(clock * (hard ? 0.95 : 0.7) + v.ph) * 4; const e = at(v.s, v.o); v.v.position.set(e.x, 0, e.z); v.v.rotation.y += dt * 1.2; const g = v.v.children; g[g.length - 1].material.opacity = 0.4 + Math.sin(clock * 8) * 0.3; if (Math.hypot(p.x - e.x, p.z - e.z) < 2.6 && p.y < 1 && p.inv <= 0) { hurt(); const a = Math.atan2(p.z - e.z, p.x - e.x); p.vx = Math.cos(a) * 9; p.vz = Math.sin(a) * 9; toast('Pozor na vysavač!', 1000); } if (Math.hypot(R.x - e.x, R.z - e.z) < 2.7) R.skid = 0.5; }
    myBall(p); const l = clamp(Math.floor(my / LEN) + 1, 1, LAPS); if (l > lap) { if (lap) { toast(l === LAPS ? 'Poslední kolo!' : `Kolo ${l}`, 1300); sfx.ding(); } lap = l; }
    if (!R.done && R.s >= LAPS * LEN) { R.done = 1; if (!place) { place = 2; toast(`${FOE} už je v cíli. Dojeď taky!`, 1700); } }
    const c = at(my); G.cp = { x: c.x, y: 0, z: c.z, yaw: Math.atan2(c.dz, c.dx) }; G.status = `Kolo ${l}/${LAPS} · ${place === 2 || R.s > my ? '2.' : '1.'} místo`; G.race = { my, his: R.s, at, len: LEN, vacs, here };
    if (my >= LAPS * LEN && G.state === 'play' && !G.finishBox) { if (!place) place = 1; G.winTitle = place === 1 ? 'Zlato!' : 'Stříbro!'; G.winStats = `${place}. místo`; L.winText(result()); L.goal([-99, -9, -99, 99, 30, 99], end); }
    G.hints = clock < 9 ? [{ x0: -99, x1: 99, text: 'Koule se rozjíždí a brzdí pomalu. Semínka a zelené šipky přidají rychlost.' }] : [];
  });

  // ---------- závod pro dvě hráčky: obě jedou podle stejných pravidel, srdíčka se neztrácejí a té vzadu hra trochu pomůže
  function two() {
    const S = [0, 1].map(() => ({ my: -4, boost: 0, bang: 0, slow: 0, lap: 0, done: 0, seeds: 0, last: null })), who = [ME, FOE], balls = [mine, his]; let wait = 0;
    const tag2 = L.label(ME, 0, -50, 0, { size: 0.9, color: '#ff5fa2' }), face = (t, q, yw) => { t.position.set(q.x, q.y + 3.1, q.z); t.rotation.y = Math.atan2(-Math.cos(yw), -Math.sin(yw)); };
    L.tick((dt, { p, G, toast, sfx }) => {
      const D = G.duo, P = [p, D.player]; clock += dt; G.scale = 0.92; G.hints = [];
      D.onView = (i) => { tag.visible = i === 0; tag2.visible = i === 1; };   // vlastní jmenovka by hráčce překážela
      const go = state >= 4;
      if (!go) { const n = Math.floor(clock / 0.9); if (n >= state && state < 3) { toast(String(3 - state), 800); sfx.pop(); state++; } else if (n >= 3 && state === 3) { state = 4; toast('Start!', 900); sfx.ding(); } }
      for (const v of vacs) { v.o = Math.sin(clock * 0.7 + v.ph) * 4; const e = at(v.s, v.o); v.x = e.x; v.z = e.z; v.v.position.set(e.x, 0, e.z); v.v.rotation.y += dt * 1.2; const g = v.v.children; g[g.length - 1].material.opacity = 0.4 + Math.sin(clock * 8) * 0.3; }
      pads.forEach((m, i) => { m.material.opacity = 0.65 + Math.sin(clock * 7 + i) * 0.3; });
      const pace = S.map((s, i) => {
        const q = P[i], gap = S[1 - i].done ? 0 : S[1 - i].my - s.my; s.boost -= dt; s.bang -= dt; s.slow -= dt;
        s.my = nearS(q.x, q.z, s.my); if (!go || s.done) return 0.0001;
        for (const m of pads) if (Math.hypot(q.x - m.position.x, q.z - m.position.z) < 2.2 && s.boost < 0.9) { s.boost = 1.5; sfx.bounce(); D.say(i, 'Turbo!', 700); }
        for (const k of G.pickups) if (!k.got && Math.hypot(k.x - q.x, k.z - q.z) < 1.3 && Math.abs(k.y - q.y) < 1.6) { k.got = true; L.drop(k.mesh); s.seeds++; s.boost = Math.max(s.boost, 0.9); sfx.seed(); }
        const c = at(s.my), off = (q.x - c.x) * -c.dz + (q.z - c.z) * c.dx; if (Math.abs(off) > 5.4) { const k = Math.sign(off), nx = -c.dz * k, nz = c.dx * k, d = q.vx * nx + q.vz * nz, over = Math.abs(off) - 5.4; q.x -= nx * over; q.z -= nz * over; if (d > 0) { q.vx -= nx * d * 1.35; q.vz -= nz * d * 1.35; if (d > 5 && s.bang <= 0) { s.bang = 0.5; sfx.bounce(); } } }
        for (const v of vacs) if (s.slow <= 0 && q.y < 1 && Math.hypot(q.x - v.x, q.z - v.z) < 2.6) { const a = Math.atan2(q.z - v.z, q.x - v.x); q.vx = Math.cos(a) * 9; q.vz = Math.sin(a) * 9; s.slow = 1; sfx.hit(); D.say(i, 'Pozor na vysavač!', 1000); }
        const l = clamp(Math.floor(s.my / LEN) + 1, 1, LAPS); if (l > s.lap) { if (s.lap) { D.say(i, l === LAPS ? 'Poslední kolo!' : `Kolo ${l}`, 1300); sfx.ding(); } s.lap = l; }
        if (s.my >= LAPS * LEN) { s.done = clock; if (!place) place = i + 1; sfx.win(); D.say(i, place === i + 1 ? 'Vítězství!' : 'V cíli!', 60000); return 0.0001; }
        return 1.66 * (s.boost > 0 ? 1.32 : 1) * (s.slow > 0 ? 0.6 : 1) * (gap > 22 ? 1.14 : gap > 9 ? 1.07 : 1);
      });
      G.pace = pace[0]; D.pace = pace[1]; G.grip = () => (S[0].boost > 0 ? 3.2 : 2.5); D.grip = () => (S[1].boost > 0 ? 3.2 : 2.5);
      // srážka koulí odstrčí obě stejně
      { const dx = P[0].x - P[1].x, dz = P[0].z - P[1].z, d = Math.hypot(dx, dz) || 1e-3; if (d < BR * 2 && Math.abs(P[0].y - P[1].y) < 1.8) { const nx = dx / d, nz = dz / d, o = (BR * 2 - d) / 2, rel = (P[0].vx - P[1].vx) * nx + (P[0].vz - P[1].vz) * nz, k = Math.max(0, 3 - rel) / 2; P[0].x += nx * o; P[0].z += nz * o; P[1].x -= nx * o; P[1].z -= nz * o; P[0].vx += nx * k; P[0].vz += nz * k; P[1].vx -= nx * k; P[1].vz -= nz * k; if (R.hit <= 0) { R.hit = 0.6; sfx.pop(); } } R.hit -= dt; }
      S.forEach((s, i) => { const q = P[i]; if (s.last) rollBy(balls[i], q.x - s.last[0], q.z - s.last[1]); s.last = [q.x, q.z]; balls[i].position.set(q.x, q.y + BR - 0.1, q.z); const first = place ? place === i + 1 : s.my >= S[1 - i].my; D.status[i] = !go ? 'Připravit...' : s.done ? (place === i + 1 ? '1. místo' : '2. místo') : `${first ? '1.' : '2.'} místo · kolo ${s.lap || 1}/${LAPS}`; });
      const q = P[1]; rival.position.set(q.x, q.y + (q.onGround && Math.hypot(q.vx, q.vz) > 1 ? Math.abs(Math.sin(clock * 18)) * 0.06 : 0), q.z); const turn = Math.atan2(q.hx, q.hz) - rival.rotation.y; rival.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 14);
      face(tag, P[1], G.cam.yaw); face(tag2, P[0], D.cam.yaw);
      G.race = { my: S[0].my, his: S[1].my, at, len: LEN, vacs, S };
      // druhá dojede taky; když to trvá moc dlouho, závod skončí sám
      if (place) { wait += dt; const both = S[0].done && S[1].done; if (wait > 3 && wait < 3 + dt && !both) D.say(2 - place, 'Dojeď do cíle!', 2500); if ((both && wait > 1.5 && clock - Math.max(S[0].done, S[1].done) > 1.5 || wait > 40) && !G.finishBox) {
        const t = (x) => `${(x - 2.7).toFixed(1).replace('.', ',')} s`; tag2.visible = false; G.winTitle = place === 1 ? 'Vyhrála Lili!' : 'Vyhrál Faflík!'; G.winStats = `Lili: ${S[0].done ? t(S[0].done) : 'nedojela'} · Faflík: ${S[1].done ? t(S[1].done) : 'nedojel'}`; L.winText('Mrkev dostali oba. Dáte si odvetu?'); L.goal([-99, -9, -99, 99, 30, 99], end); } }
    });
  }

  // ---------- závod na dvou telefonech: každý telefon počítá svou kouli, cizí dokresluje z toho, co přišlo po síti
  function online() {
    const N = L.net, S = { my: -4, boost: 0, bang: 0, slow: 0, lap: 0, done: 0, last: null }, F = { x: 0, y: 0, z: 0, my: -4, last: null, told: false }; let pick = null;
    { const q = at(-4, -side); F.x = q.x; F.z = q.z; }
    L.tick((dt, { p, G, toast, sfx }) => {
      yaw = G.cam.yaw; G.scale = 0.92; G.hints = []; N.ready(); if (!pick) { pick = [...G.pickups]; }
      clock = N.t0 == null ? 0 : Math.max(0, (N.now() - N.t0) / 1000);   // hodiny mají oba telefony stejné
      if (N.t0 != null && state < 4) { const n = Math.floor(clock / 0.9); if (n >= 3) { state = 4; toast('Start!', 900); sfx.ding(); } else if (n >= state) { toast(String(3 - n), 800); sfx.pop(); state = n + 1; } }
      const go = state >= 4;
      for (const v of vacs) { v.o = Math.sin(clock * 0.7 + v.ph) * 4; const e = at(v.s, v.o); v.x = e.x; v.z = e.z; v.v.position.set(e.x, 0, e.z); v.v.rotation.y += dt * 1.2; const g = v.v.children; g[g.length - 1].material.opacity = 0.4 + Math.sin(clock * 8) * 0.3; }
      // cizí koule: poslední známé místo se posune o dobu, kterou zpráva letěla, a dojede se tam plynule
      const q = N.peer; let fv = [0, 0, 0];
      if (q) {
        const age = clamp((N.now() - q.t) / 1000, 0, 0.3), live = N.now() - q.t < 400; if (live) fv = [q.vx, q.vy, q.vz];
        const tx = q.x + q.vx * age, tz = q.z + q.vz * age, ty = q.y > 0.02 ? Math.max(0, q.y + q.vy * age - 17 * age * age) : q.y, k = Math.hypot(tx - F.x, tz - F.z) > 7 ? 1 : 1 - Math.exp(-dt * 11);
        F.x += fv[0] * dt; F.z += fv[2] * dt; F.x += (tx - F.x) * k; F.z += (tz - F.z) * k; F.y += (ty - F.y) * Math.min(1, dt * 20); F.my = q.my;
      }
      for (const i of N.seeds.splice(0)) { const k = pick[i]; if (k && !k.got) { k.got = true; L.drop(k.mesh); } }
      if (pick.sent === undefined) pick.sent = new Set();
      if (G.seeds > seeds) { seeds = G.seeds; S.boost = Math.max(S.boost, 0.9); pick.forEach((k, i) => { if (k.got && !pick.sent.has(i) && Math.hypot(k.x - p.x, k.z - p.z) < 3) { pick.sent.add(i); N.seed(i); } }); }
      S.boost -= dt; S.bang -= dt; S.slow -= dt; S.my = nearS(p.x, p.z, S.my);
      pads.forEach((m, i) => { m.material.opacity = 0.65 + Math.sin(clock * 7 + i) * 0.3; if (go && !S.done && S.boost < 0.9 && Math.hypot(p.x - m.position.x, p.z - m.position.z) < 2.2) { S.boost = 1.5; sfx.bounce(); toast('Turbo!', 700); } });
      const c = at(S.my), off = (p.x - c.x) * -c.dz + (p.z - c.z) * c.dx; if (Math.abs(off) > 5.4) { const k = Math.sign(off), nx = -c.dz * k, nz = c.dx * k, d = p.vx * nx + p.vz * nz, over = Math.abs(off) - 5.4; p.x -= nx * over; p.z -= nz * over; if (d > 0) { p.vx -= nx * d * 1.35; p.vz -= nz * d * 1.35; if (d > 5 && S.bang <= 0) { S.bang = 0.5; sfx.bounce(); } } }
      if (go && !S.done) for (const v of vacs) if (S.slow <= 0 && p.y < 1 && Math.hypot(p.x - v.x, p.z - v.z) < 2.6) { const a = Math.atan2(p.z - v.z, p.x - v.x); p.vx = Math.cos(a) * 9; p.vz = Math.sin(a) * 9; S.slow = 1; sfx.hit(); toast('Pozor na vysavač!', 1000); }
      // srážka: každý telefon odstrčí jen svou kouli, druhou odstrčí ten druhý
      { const dx = p.x - F.x, dz = p.z - F.z, d = Math.hypot(dx, dz) || 1e-3; if (q && d < BR * 2 && Math.abs(p.y - F.y) < 1.8) { const nx = dx / d, nz = dz / d, o = (BR * 2 - d) / 2, k = Math.max(0, 3 - (p.vx - fv[0]) * nx - (p.vz - fv[2]) * nz) / 2; p.x += nx * o; p.z += nz * o; p.vx += nx * k; p.vz += nz * k; if (S.bang <= 0) { S.bang = 0.5; sfx.pop(); } } }
      if (go && !S.done) {
        const l = clamp(Math.floor(S.my / LEN) + 1, 1, LAPS); if (l > S.lap) { if (S.lap) { toast(l === LAPS ? 'Poslední kolo!' : `Kolo ${l}`, 1300); sfx.ding(); } S.lap = l; }
        if (S.my >= LAPS * LEN) { S.done = Math.round(clock * 1000) / 1000; N.done(S.done); sfx.win(); toast('V cíli!', 1800); }
      }
      if (N.peerDone && !S.done && !F.told) { F.told = true; toast(`${FOE} už je v cíli. Dojeď taky!`, 1900); }
      const gap = N.peerDone ? 0 : F.my - S.my;
      G.pace = !go || S.done ? 0.0001 : 1.66 * (S.boost > 0 ? 1.32 : 1) * (S.slow > 0 ? 0.6 : 1) * (gap > 22 ? 1.14 : gap > 9 ? 1.07 : 1); G.grip = () => (S.boost > 0 ? 3.2 : 2.5);
      N.send(p, S.my);
      if (S.last) rollBy(mine, p.x - S.last[0], p.z - S.last[1]); S.last = [p.x, p.z]; mine.position.set(p.x, p.y + BR - 0.1, p.z);
      if (F.last) rollBy(his, F.x - F.last[0], F.z - F.last[1]); F.last = [F.x, F.z]; his.position.set(F.x, F.y + BR - 0.1, F.z);
      const sp = Math.hypot(fv[0], fv[2]); rival.position.set(F.x, F.y + (F.y < 0.1 && sp > 1 ? Math.abs(Math.sin(clock * 18)) * 0.06 : 0), F.z);
      const fc = at(F.my), turn = (sp > 1 ? Math.atan2(fv[0], fv[2]) : Math.atan2(fc.dx, fc.dz)) - rival.rotation.y; rival.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
      tag.position.set(F.x, F.y + 3.1, F.z); tag.visible = (F.x - p.x) * Math.cos(yaw) + (F.z - p.z) * Math.sin(yaw) > 0.5;   // těsně u kamery by jmenovka zakryla obraz
      tag.rotation.y = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
      // kdo byl první, rozhodují časy ze společných hodin, takže oba telefony dojdou ke stejnému výsledku
      const A = S.done, B = N.peerDone, first = A && B ? A < B || (A === B && !faf) : A ? true : B ? false : S.my >= F.my, lead = A && B ? Math.min(A, B) : A || B;
      if (A && B) G.netOver = true;
      G.status = N.t0 == null ? `Čekám na ${faf ? 'Lili' : 'Faflíka'}` : !go ? 'Připravit...' : N.quiet && !B ? 'Slabé spojení...' : A && !B ? 'V cíli!' : `${first ? 1 : 2}. místo` + (A ? '' : ` · kolo ${S.lap || 1}/${LAPS}`);
      G.race = { my: S.my, his: F.my, at, len: LEN, vacs, S, F };
      if (!G.finishBox && lead && ((A && B && clock - Math.max(A, B) > 1.8) || clock - lead > 45)) {
        G.netOver = true; place = first ? 1 : 2; const t = (x, w) => (x ? `${(x - 2.7).toFixed(1).replace('.', ',')} s` : w === 'lili' ? 'nedojela' : 'nedojel');
        G.winTitle = first ? 'Zlato!' : 'Stříbro!'; G.winStats = `${ME}: ${t(A, me)} · ${FOE}: ${t(B, foe)}`; L.winText(result()); L.goal([-99, -9, -99, 99, 30, 99], end);
      }
    });
  }

  // ---------- stupně vítězů z kostek, medaile v podobě mrkve pro oba
  const fly = BK.hearts(L, 10, 0.34), conf = Array.from({ length: 70 }, (_, i) => own(new THREE.PlaneGeometry(0.22, 0.34), new THREE.MeshBasicMaterial({ color: [0xe03131, 0xffd43b, 0x2f9e44, 0x1c7ed6, 0xd6336c][i % 5], side: THREE.DoubleSide }), 0, -60, 0, false)); let girls = null, say = null, prize = null; const PX = -14, PZ = 27;
  const block = (x, h, text, col) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 14; g.strokeRect(20, 20, 216, 216); g.fillStyle = '#fff'; g.font = '900 170px "Avenir Next", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 140); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; own(new THREE.BoxGeometry(3.6, h, 3.6), std(0xffffff, { map: t, roughness: 0.5 }), x, h / 2, PZ); };
  const end = {
    cam: [PX, 6, PZ - 12, PX, 3, PZ],
    begin({ p, G }) {
      G.hints = []; G.scale = 1; const first = place === 1, fx = PX + 1.9, sx = PX - 1.9; block(fx, 3.4, '1', '#d9a520'); block(sx, 2.1, '2', '#8f9aa5'); mine.visible = his.visible = tag.visible = false; for (const v of vacs) v.v.visible = false;
      const put = (x, y, o) => { if (o.position) { o.position.set(x, y, PZ); o.rotation.y = Math.PI; } else { o.x = x; o.y = y; o.z = PZ; o.hx = 0; o.hz = -1; o.vx = o.vz = 0; } }; put(first ? fx : sx, first ? 3.4 : 2.1, p); put(first ? sx : fx, first ? 2.1 : 3.4, rival); p.y0 = p.y; rival.userData.y0 = rival.position.y;
      prize = [fx, sx].map((x, i) => { const c = M.makeCarrot(); c.scale.setScalar(0.85); return L.put(c, x + 1, (i ? 2.1 : 3.4) + 0.75, PZ - 1.1); });
      girls = [['natalka', PX + 6.6], ['terezka', PX - 6.4]].map(([w, x]) => BK.kin(L, w, x, PZ + 1.6, { yaw: Math.PI })); say = BK.lines([[0.5, `První je ${first ? ME : FOE}!`], [3.2, '„A mrkev dostanou oba!“'], [6.4, first ? '„To byla jízda!“' : '„Příště to bude naopak!“']], 2300);
    },
    step(dt, { p, t, sfx, toast, cam }) {
      say(t, toast); conf.forEach((m, i) => { const a = (t * 0.32 + i * 0.137) % 1; m.position.set(PX + Math.sin(i * 12.9) * 9, 11 - a * 11, PZ - 1 + Math.cos(i * 7.7) * 4); m.rotation.set(t * 3 + i, t * 2 + i, 0); });
      const hop = (k) => Math.max(0, Math.sin(t * 5 + k)) * 0.5 * (t > 0.8 && t < 6 ? 1 : 0); p.y = p.y0 + hop(0); rival.position.y = rival.userData.y0 + hop(2); prize.forEach((c, i) => { const k = smooth((t - 3 - i * 0.2) / 0.7); c.position.y = (i ? 2.1 : 3.4) + 0.75 + (1 - k) * 9; c.rotation.y = t; }); fly(t - 4, PX, 5, PZ, 3);
      girls.forEach((g, i) => { BK.turnTo(g, Math.PI + (i ? -0.35 : 0.35) * smooth(t - 1), dt * 4); BK.cheer(g, smooth((t - 0.4) / 0.4) * (0.65 + 0.35 * Math.sin(t * 2.4 + i * 2)), t); }); cam([PX + Math.sin(t * 0.18) * 4, 6.6, PZ - 14 + t * 0.12, PX, 4.4, PZ]); return t > 10.5;
    },
  };
  L.cam({ back: 1.7, pitch: 0.36, lookUp: 0.6 });
  BK.opening(L, { from: [-24, 13, 36, 20, 2, 22], to: [-13, 5, CZ + 0.5, 4, 1.4, CZ], time: 6.6, says: [[0.2, 'Velký závod kolem bytu'], [2.4, `${ME} proti ${faf ? 'Lili' : 'Faflíkovi'}, tři kola.`], [4.7, 'Na místa!']], step(dt, { G }) { showRival(); mine.position.set(my0.x, BR - 0.1, my0.z); if (G) G.scale = 0.92; } });
}
