// Bonus 3: Vánoční noc. Byt 317 na Štědrý večer, všichni spí a křeček šplhá po stromečku až ke hvězdě.
// Místnost je 2,2krát větší než v levelu 1, aby byl stromeček pro křečka opravdová hora.
import { HD } from './hdset.js';
import { hdCage } from './hdfamily.js';
import * as BK from './bonuskit.js';
import { pokoj, sada3, darek, banka } from './hdb3.js';

const S = 2.2, H = 36, R0 = 14;                 // zvětšení světa, výška a poloměr stromečku

let OBRAZY = [];   // obrázky za oknem, při dalším spuštění se uvolní
export function buildBonus3(L) {
  const { THREE, M, hard } = L, { std, smooth, clamp } = BK, rnd = BK.random(19), real = HD.pbr, kind = hard ? 'faflik' : 'lili', name = BK.NAMES[kind];
  const deco = (x0, y0, z0, x1, y1, z1, c, o = {}) => L.block(x0, y0, z0, x1, y1, z1, c, { ghost: true, ...o });
  L.bounds(-40); L.noShoot(); L.fullJump(); L.bg(0x0b1020); L.flag({ winTitle: 'Veselé Vánoce!' });
  let day = 0;                                   // 0 noc, 1 ráno

  // ---------- pokoj
  const X0 = -46, X1 = 46, Z0 = -40, Z1 = 40, TOP = 46;
  const pevne = (...a) => L.block(...a, 0, { hide: true });   // v Realismu kreslí pokoj hdb3.js, tady zůstanou jen překážky
  if (real) { pevne(X0, -1, Z0, X1, 0, Z1); pevne(X0, 0, Z0 - 1, X1, TOP, Z0); pevne(X0, 0, Z1, X1, TOP, Z1 + 1); pevne(X0 - 1, 0, Z0, X0, TOP, Z1); pevne(X1, 0, Z0, X1 + 1, TOP, Z1); } else {
  L.block(X0, -1, Z0, X1, 0, Z1, 0xc99a66, { tex: 'wood', cast: false });
  deco(X0, TOP, Z0, X1, TOP + 1, Z1, 0xf4f1ec, { cast: false });
  const wall = (x0, z0, x1, z1) => L.block(x0, 0, z0, x1, TOP, z1, 0xf1dfc4, { tex: 'plaster', cast: false });
  wall(X0, Z0 - 1, X1, Z0); wall(X0, Z1, X1, Z1 + 1); wall(X0 - 1, Z0, X0, Z1); wall(X1, Z0, X1 + 1, Z1);
  for (const [a, b, c, d] of [[X0, Z0, X1, Z0 + 0.3], [X0, Z1 - 0.3, X1, Z1], [X0, Z0, X0 + 0.3, Z1], [X1 - 0.3, Z0, X1, Z1]]) deco(a, 0, b, c, 1.2, d, 0xffffff, { cast: false });
  }
  // okno: v noci měsíc a sníh, ráno světlá obloha
  const view = (night) => { const c = document.createElement('canvas'); c.width = 512; c.height = 384; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 384); if (!HD.sky) { (night ? [[0, '#0a1330'], [0.7, '#24386b'], [1, '#4c6296']] : [[0, '#8fc3f0'], [0.7, '#f6dcc0'], [1, '#fff1dc']]).forEach(([p, q]) => k.addColorStop(p, q)); g.fillStyle = k; g.fillRect(0, 0, 512, 384); }
    if (night) { for (let i = 0; i < 90; i++) { const a = rnd(), x = rnd(), y = rnd(); if (HD.sky) continue; g.fillStyle = `rgba(255,255,255,${0.3 + a * 0.7})`; g.fillRect(x * 512, y * 230, 2, 2); } if (!HD.sky) { g.shadowColor = '#fff'; g.shadowBlur = 36; g.fillStyle = '#fdf6da'; g.beginPath(); g.arc(388, 86, 30, 0, 7); g.fill(); g.shadowBlur = 0; } }
    for (let i = 0; i < 6; i++) { const x = i * 92 - 14, h = 90 + ((i * 53) % 90); g.fillStyle = night ? '#131b33' : '#c5b6b0'; g.fillRect(x, 384 - h, 78, h); g.fillStyle = night ? '#dfe8f7' : '#ffffff'; g.fillRect(x - 3, 380 - h, 84, 8); for (let a = 0; a < 4; a++) for (let b = 0; b < 6; b++) { g.fillStyle = night ? (rnd() < 0.3 ? '#ffd98a' : '#24304f') : '#8ea3b5'; g.fillRect(x + 8 + a * 18, 396 - h + b * 22, 10, 13); } }
    g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 130; i++) { g.beginPath(); g.arc(rnd() * 512, rnd() * 384, 1 + rnd() * 2.2, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  OBRAZY.forEach((t) => t.dispose()); OBRAZY = [view(true), view(false)]; const [nightT, dayT] = OBRAZY, pane = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), HD.sky ? BK.skyWindow({ night: 1, yaw: 0.9, hills: 1, snow: 1, art: nightT }) : new THREE.MeshBasicMaterial({ map: nightT })); pane.userData.hdSkip = true; L.put(pane, 20, 22, Z0 + (real ? -0.25 : 0.12), false);
  if (real) for (const q of [[-44, 0, 12, -14, 11, 38], [-30, 0, -2, -18, 5.2, 7], [22, 0, 32, 44, 6, 39], [-44, 0, -39, -30, 26, -33], [-29, 0, -39, -17, 18, -33], [26, 0, 20, 33, 9, 27]]) pevne(...q); else {
  for (const x of [7, 20, 33]) deco(x - 0.5, 11.5, Z0, x + 0.5, 32.5, Z0 + 0.7, 0xf7f7f4, { cast: false }); for (const y of [11.8, 22, 32.2]) deco(6.6, y - 0.4, Z0, 33.4, y + 0.4, Z0 + 0.7, 0xf7f7f4, { cast: false }); deco(5, 10.4, Z0, 35, 11.3, Z0 + 2.4, 0xf7f7f4);
  for (const [a, b] of [[2, 7.5], [32.5, 38]]) for (let i = 0; i < 5; i++) { const x = a + (b - a) * (i + 0.5) / 5; L.put(M.cyl(0.75, 30, 0xa8303a), x, 19, Z0 + 1.6); } deco(0, 34, Z0 + 1, 40, 34.6, Z0 + 1.6, 0xb58a4a);
  // nábytek ve zvětšeném pokoji
  L.item('loungeSofaCorner', -44, 0, 12, -14, 11, 38, { tint: 0x8a6fa8, rot: Math.PI / 2 }); L.item('tableCoffee', -30, 0, -2, -18, 5.2, 7); L.item('cabinetTelevision', 22, 0, 32, 44, 6, 39, { rot: Math.PI }); L.item('televisionModern', 25, 6, 33, 41, 17, 37, { rot: Math.PI, solid: false });
  L.item('bookcaseOpen', -44, 0, -39, -30, 26, -33); L.item('bookcaseClosedDoors', -29, 0, -39, -17, 18, -33); L.item('lampRoundFloor', 38, 0, -36, 43, 20, -31, { solid: false, uniform: true }); L.item('pottedPlant', 37, 0, 14, 43, 13, 20, { uniform: true, solid: false });
  }
  BK.bowl(L, 30, 0, -30, 3.2, 0x3f7fb0, { h: 1.6 }); L.block(27, 0, -33, 33, 1.5, -27, 0, { hide: true });       // Sheldonova miska s vodou
  if (!real) L.item('rugRound', -22, 0, -22, 22, 0.12, 22, { solid: false }); if (!real) L.item('bear', 26, 0, 20, 33, 9, 27, { rot: -2.4, uniform: true });
  for (const [x, i] of [[-34, 'hamster'], [-20, 'skates'], [-6, 'dog']]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), std(0xffffff, { map: L.art(i) })); q.userData.hdSkip = true; if (!real) deco(x - 4.4, 23.6, Z1 - 0.3, x + 4.4, 32.4, Z1, 0x6b4a30, { cast: false }); L.put(q, x, 28, Z1 - 0.34, false).rotation.y = Math.PI; }
  L.label('Byt 317', 0, 38, Z1 - 0.4, { size: 2.6, color: '#a8303a' }).rotation.y = Math.PI;
  // klec v rohu koberce, dvířka dokořán
  if (HD.pbr) { const c = hdCage(L, kind, { open: true, hamster: false }); c.scale.setScalar(2.1); c.position.set(23, 0, -20); L.raw(c); } else deco(19.4, 0, -22.4, 26.6, 5.5, -17.6, 0xff8fb8);
  L.block(19.2, 0, -22.6, 26.8, 5.8, -17.4, 0, { hide: true });
  L.spawn(24.5, 0, -9.5, 2.59);

  // ---------- stromeček ve stojanu
  const tree = real ? { radius: (v) => Math.max(0.05, R0 * Math.pow(1 - clamp((v - H * 0.07) / (H * 0.93)), 0.86)) } : (L.put(M.cyl(4.2, 1, 0x7d2430, 3), 0, 0.5, 0), BK.fir(L, 0, 1, 0, H, R0, { dense: 1.5 }));
  L.block(-1, 0, -1, 1, H - 2, 1, 0, { hide: true });
  const lamp = new THREE.PointLight(0xffc27a, 260, 70, 1.7); L.raw(lamp); lamp.position.set(0, 14, 0); const lamp2 = new THREE.PointLight(0xffd9a0, 90, 46, 1.6); L.raw(lamp2);
  const moon = new THREE.SpotLight(0x9db8ff, 1500, 110, 0.55, 0.7, 1.4); moon.position.set(24, 30, Z0 + 3); moon.target.position.set(0, 4, 6); L.raw(moon); L.raw(moon.target);
  // světýlka a řetěz ve spirále
  let bulbs, star, starMat; const kroky = [];
  if (real) for (let i = 0; i < 46; i++) kroky.push(0.55 + rnd() * 0.35); else {
  const COL = [0xffd27a, 0xff5a4a, 0x6fd3ff, 0x8dff9a, 0xff9ae0]; bulbs = COL.map((c) => ({ mat: new THREE.MeshBasicMaterial({ color: c }), pos: [], c: new THREE.Color(c) }));
  for (let i = 0; i < 230; i++) { const u = i / 230, y = 3 + u * (H - 4), a = u * 44, r = tree.radius(y) * 0.98; bulbs[i % 5].pos.push([Math.cos(a) * r, y + 0.8, Math.sin(a) * r]); }
  const o3 = new THREE.Object3D(); for (const b of bulbs) { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), b.mat, b.pos.length); b.pos.forEach((p, i) => { o3.position.set(...p); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); }); m.userData.hdSkip = true; L.raw(m); }
  const chainPts = []; for (let i = 0; i <= 170; i++) { const u = i / 170, y = 4.6 + u * (H - 7), a = -u * 30 + 1; chainPts.push(new THREE.Vector3(Math.cos(a) * (tree.radius(y) + 0.1), y + 0.6 - Math.abs(Math.sin(i * 0.52)) * 0.7, Math.sin(a) * (tree.radius(y) + 0.1))); }
  const chain = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chainPts), 520, 0.11, 6), std(0xe7bd4d, { metalness: 0.85, roughness: 0.28 })); chain.userData.hdSkip = true; L.raw(chain);
  for (let i = 0; i < 46; i++) { const u = (i + 0.5) / 46, y = 3 + u * (H - 8), a = i * 2.4, r = tree.radius(y) * 0.93; L.put(BK.bauble(L, 0.55 + rnd() * 0.35, [0xc9202f, 0xe0b03a, 0x2f6fb5, 0xd9dde2, 0x8a2f7a][i % 5]), Math.cos(a) * r, y - 0.2, Math.sin(a) * r); }
  // hvězda
  star = new THREE.Group(); const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.95 : 2.2; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  starMat = std(0xe9b93c, { metalness: 0.7, roughness: 0.28, emissive: 0xffb52e, emissiveIntensity: 0.12 }); star.add(new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.35, bevelSegments: 2 }).translate(0, 0, -0.15), starMat)); BK.skip(star); L.put(star, 0, H + 2.6, 0);
  }
  const starGlow = L.put(BK.glow(L, 0xffe2a0, 7, 0.35), 0, H + 2.6, 0, false);

  // ---------- cesta nahoru: dárky a perníčky ve spirále kolem stromečku
  const A0 = 0.62, steps = []; let a = A0, y = 5.1;
  for (let i = 0; y < H - 0.6; i++) { const r = Math.max(3.7, tree.radius(y - 1) + 2), prev = steps[i - 1]; if (prev) a += 2 * Math.asin(Math.min(0.98, (hard ? 4.75 : 4.35) / (r + prev.r))); steps.push({ i, a, y, r, x: Math.cos(a) * r, z: Math.sin(a) * r }); y += [1.15, 1.55, 0.9, 1.6][i % 4]; }
  const isSwing = (i) => i > 3 && i % 6 === 5 && i < steps.length - 2, svet = real ? pokoj(L, { H, R0, steps, isSwing, kroky }) : null, S3 = real ? sada3() : null; if (real) { ({ bulbs, star, starMat } = svet); L.put(star, 0, H + 2.6, 0); }
  let vz = 0; const darecek = (...q) => { if (!real) return BK.gift(L, ...q); pevne(...q.slice(0, 6)); darek(S3, ...q, (vz = (vz + 1) % 4) + 1); };
  const at = (r, da, yy) => ({ x: Math.cos(A0 + da) * r, z: Math.sin(A0 + da) * r, y: yy }), R1 = steps[0].r;
  // schody z dárků k prvnímu perníčku
  [[R1 + 1.5, -0.92, 1.5, 2.3, 0xb3202c, 0xf3d37a], [R1 + 0.6, -0.62, 2.8, 2.4, 0x2d6a45, 0xe9e4da], [R1, -0.31, 4.0, 2.2, 0x2b4f8f, 0xf3d37a]].forEach(([r, da, h, w, c, rb]) => { const q = at(r, da, 0); darecek(q.x - w, 0, q.z - w, q.x + w, h, q.z + w, c, rb); });
  for (const [r, da, w, h, c, rb] of [[8.5, 2.2, 2.4, 3, 0x7a3f8f, 0xffffff], [12, 2.75, 3, 2, 0xd9a02c, 0xa8202c], [10, 3.4, 2, 4, 0x3f8f7a, 0xffd9e0], [13, 4.1, 2.4, 2.6, 0xc9202f, 0xffffff]]) { const q = at(r, da, 0); darecek(q.x - w, 0, q.z - w, q.x + w, h, q.z + w, c, rb); }
  if (real) L.raw(S3.hotovo());
  const icing = std(0xfffaf0, { roughness: 0.5 }), dough = std(0x9a5a2c, { roughness: 0.85 }), cookieG = new THREE.CylinderGeometry(2, 2.05, 0.36, 40), ringG = new THREE.TorusGeometry(1.72, 0.08, 8, 48).rotateX(Math.PI / 2);
  const cookie = (n) => { const g = new THREE.Group(), add = (geo, m, q = 0.19) => { const e = new THREE.Mesh(geo, m); e.position.y = q; e.castShadow = e.receiveShadow = true; g.add(e); return e; }; add(cookieG.clone(), dough, 0); add(ringG.clone(), icing); const k = n % 3; for (let j = 0; j < (k ? 6 : 8); j++) { const t = j / (k ? 6 : 8) * 6.283; if (k === 0) add(new THREE.SphereGeometry(0.13, 10, 6).scale(1, 0.5, 1).translate(Math.cos(t) * 1.15, 0, Math.sin(t) * 1.15), icing); else add(new THREE.CapsuleGeometry(0.06, k === 1 ? 1.1 : 0.7, 3, 8).rotateZ(Math.PI / 2).translate(k === 1 ? 0.62 : 0.85, 0, 0).rotateY(t), icing); } add(new THREE.SphereGeometry(0.2, 12, 8).scale(1, 0.5, 1), std([0xd0202c, 0xf2b632, 0x3b7fd0][k], { roughness: 0.3 })); return BK.skip(g); };
  const swings = [], drops = [];
  for (const s of steps) {
    const g = real ? svet.perniky.get(s.i) : cookie(s.i); L.put(g, s.x, s.y - 0.18, s.z); s.mesh = g; s.solid = L.block(s.x - 1.75, s.y - 0.36, s.z - 1.75, s.x + 1.75, s.y, s.z + 1.75, 0, { hide: true });
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), std(0xd9b24a, { metalness: 0.9, roughness: 0.3 })); wire.userData.hdSkip = true;
    if (isSwing(s.i)) { s.top = s.y + 9; s.ropes = [-1.5, 1.5].map(() => L.put(wire.clone(), 0, 0, 0, false)); swings.push(s); }
    else if (!real) { const len = Math.hypot(s.r, 0) - 0.6, b = L.put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, len, 8), std(0x4c3524)), Math.cos(s.a) * len / 2, s.y - 0.75, Math.sin(s.a) * len / 2); b.rotation.set(0, -s.a, Math.PI / 2 - 0.06, 'YXZ'); b.rotation.order = 'YXZ'; }   // silná větev, na které perníček leží
    if (s.i % 2 === 0 && s.i) L.seed(s.x, s.y + 0.75, s.z); if (s.i % 9 === 7 || (!hard && s.i % 9 === 3)) L.carrot(s.x, s.y, s.z);
  }
  for (const s of steps) if (s.i > 2 && !isSwing(s.i) && !isSwing(s.i - 1) && s.i % (hard ? 3 : 4) === 0) {   // nad některým perníčkem visí uvolněná baňka, dole ji hlásí červený kruh
    const b = L.put(real ? banka(sada3(), 0, 0, 0, 0.95, 0xa00c18, 1).hotovo() : BK.bauble(L, 0.95, 0xd0202c), s.x, s.y + 8.5, s.z), ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.35, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.2, depthWrite: false })); ring.userData.hdSkip = true; L.put(ring, s.x, s.y + 0.06, s.z, false); drops.push({ s, b, ring, t: s.i * 0.7, y: 0, v: 0 });
  }
  for (const [x, z] of [[21, -7.6], [18, 12], [8, 19]]) L.seed(x, 0.7, z);
  let cp = -1, high = 0, clock = 0, lit = 0;
  L.flag({ xmas: { steps, swings, drops } });

  // perníčky pustí křečka zespodu skrz, jinak by si o ně při výskoku tloukl hlavu
  const through = (p) => { for (const s of steps) { const on = p.y > s.y - 0.12; s.solid.y1 = on ? s.y : -900; s.solid.y0 = on ? s.y - 0.36 : -901; } };
  function lights(dt) { clock += dt; L.dim(0.34 + 0.6 * day); lamp.intensity = (150 + lit * 420) * (1 - day * 0.75); lamp2.intensity = (70 + lit * 160) * (1 - day * 0.8); moon.intensity = 1500 * (1 - day); if (real) svet.svetla(day, lit, clock); else bulbs.forEach((b, i) => { const k = lit ? 1.7 + Math.sin(clock * 6 + i * 1.3) * 0.5 : 0.75 + 0.45 * Math.sin(clock * 1.7 + i * 1.26); b.mat.color.copy(b.c).multiplyScalar(k); }); if (!real) starMat.emissiveIntensity = 0.12 + lit * 2.2; starGlow.scale.setScalar(7 + lit * 17 + Math.sin(clock * 3) * 0.5); starGlow.material.opacity = 0.35 + lit * 0.5; star.rotation.y += dt * (0.4 + lit); }
  function sway(dt, p) { for (const s of swings) { const w = Math.sin(clock * (hard ? 1.35 : 1.05) + s.i), nx = s.x - Math.sin(s.a) * w * 1.7, nz = s.z + Math.cos(s.a) * w * 1.7, q = s.solid, dx = nx - (q.x0 + 1.75), dz = nz - (q.z0 + 1.75); if (p && p.onGround && Math.abs(p.y - s.y) < 0.05 && p.x + 0.4 > q.x0 && p.x - 0.4 < q.x1 && p.z + 0.4 > q.z0 && p.z - 0.4 < q.z1) { p.x += dx; p.z += dz; } q.x0 += dx; q.x1 += dx; q.z0 += dz; q.z1 += dz; s.mesh.position.set(nx, s.y - 0.18, nz); s.ropes.forEach((r, i) => { const e = i ? 1.6 : -1.6, ex = nx + Math.cos(s.a) * e, ez = nz + Math.sin(s.a) * e, tx = s.x * 0.8, tz = s.z * 0.8, d = new THREE.Vector3(tx - ex, s.top - s.y, tz - ez), len = d.length(); r.position.set((ex + tx) / 2, (s.top + s.y) / 2, (ez + tz) / 2); r.scale.y = len; r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }); } }

  L.tick((dt, { p, G, hurt, toast, sfx, burst }) => {
    lights(dt); sway(dt, p); through(p); lamp2.position.set(p.x * 1.25, p.y + 4, p.z * 1.25);
    const on = p.onGround && steps.find((s) => Math.abs(p.y - s.y) < 0.06 && Math.abs(p.x - (s.solid.x0 + 1.75)) < 2.2 && Math.abs(p.z - (s.solid.z0 + 1.75)) < 2.2); if (on) high = Math.max(high, on.i);
    if (on && on.i > cp && (on.i === 0 || on.i % 4 === 0) && !isSwing(on.i)) { cp = on.i; G.cp = { x: on.x, y: on.y, z: on.z, yaw: on.a + Math.PI / 2 }; if (on.i) toast('Uloženo! Když spadneš, vrátíš se sem.', 1300); }
    if (cp >= 0 && p.y < G.cp.y - 5 && G.state === 'play') { p.x = G.cp.x; p.y = G.cp.y + 0.5; p.z = G.cp.z; p.vx = p.vy = p.vz = 0; G.cam.yaw = G.cp.yaw; if (hard) { p.inv = 0; hurt(); p.vx = p.vz = 0; p.vy = 3; } toast('Hop, zpátky na větev!', 1200); sfx.bounce(); }
    for (const d of drops) { d.t += dt; const per = hard ? 4 : 5.2, q = d.t % per, near = Math.abs(high - d.s.i) < 7;
      if (q < per * 0.5) { d.b.visible = q > 0.5; d.b.position.y = d.s.y + 8.5; d.b.rotation.z = 0; d.v = 0; d.hit = false; d.ring.material.opacity = 0.22; }
      else if (q < per * 0.5 + 1.1) { d.b.rotation.z = Math.sin(d.t * 34) * 0.28; d.ring.material.opacity = 0.5 + Math.sin(d.t * 20) * 0.4; if (!d.rang) { d.rang = true; if (near && Math.abs(p.y - d.s.y) < 6) sfx.squeak(); } }
      else if (!d.hit) { d.rang = false; d.v += 26 * dt; d.b.position.y -= d.v * dt; if (Math.hypot(p.x - d.s.x, p.z - d.s.z) < 1.35 && d.b.position.y - 0.95 < p.y + 0.8 && d.b.position.y > p.y) { hurt(); d.hit = true; } if (d.b.position.y < d.s.y + 0.9) d.hit = true; if (d.hit) { d.b.visible = false; if (near) { burst(d.s.x, d.s.y + 0.6, d.s.z, 0xe04a50, 9); sfx.pop(); } } } else d.ring.material.opacity = 0.12; }
    G.status = `Ke hvězdě ${Math.round(clamp(p.y / (H + 1)) * 100)} %`;
    G.hints = clock < 20 && p.y < 3 ? [{ x0: -99, x1: 99, text: 'Vyskoč po dárcích na první perníček a šplhej kolem stromečku až ke hvězdě.' }] : cp >= 0 && high < 6 ? [{ x0: -99, x1: 99, text: 'Kde bliká červený kruh, tam spadne baňka. Počkej, až se rozbije.' }] : [];
  });

  // ---------- konec: hvězda se rozsvítí, ráno přiběhnou holky
  const fly = BK.hearts(L, 10, 0.7), say = BK.lines([[0.4, 'Hvězda svítí!'], [6.4, '„Podívej, stromeček svítí!“'], [8.9, `„A tady je dárek pro ${hard ? 'Faflíka' : 'Lili'}!“`], [11.4, '„Veselé Vánoce!“']], 2200); let girls = null, box = null;
  L.goal([-2.6, H - 0.4, -2.6, 2.6, H + 6, 2.6], {
    cam: [27, 26, 27, 0, 21, 0],
    begin({ p, G }) { G.hints = []; p.x = 1.4; p.z = 1.4; p.y = H + 0.1; p.hx = p.hz = 0.7; for (const d of drops) { d.b.visible = false; d.ring.visible = false; } },
    step(dt, { p, t, sfx, toast, cam, fade, G }) {
      lights(dt); sway(dt, null); say(t, toast); lamp2.position.set(6, 14, 24);
      if (t < 4.6) { const was = lit; lit = smooth((t - 0.3) / 1.6); if (was < 0.5 && lit >= 0.5) sfx.ding(); cam([27 + t * 1.6, 24 - t, 27 + t * 0.6, 0, 21, 0]); }
      else if (t < 5.8) fade('Ráno...');
      else {
        if (!girls) { fade(null); day = 1; if (pane.material.uniforms) { pane.material.uniforms.uNight.value = 0; pane.material.uniforms.uArt.value = dayT; } else pane.material.map = dayT; girls = [BK.kin(L, 'natalka', -13, 38, { k: S }), BK.kin(L, 'terezka', -5, 39, { k: S })]; box = real ? L.raw(darek(sada3(), 14.6, 0, 21, 17.4, 2.2, 23.8, 0xa81c48, 0xe9ddb4, 2).hotovo()) : BK.gift(L, 14.6, 0, 21, 17.4, 2.2, 23.8, 0xd6336c, 0xfff2c4, false); p.x = 13; p.y = 0; p.z = 23.6; G.cam.sb = 1; }
        cam([24.5 - (t - 6) * 0.35, 12.5, 40, 5, 7.6, 20]); const n = go2(girls[0], 5, 19.5, dt), z = go2(girls[1], 14.6, 12.4, dt); p.hx = -0.6; p.hz = 0.8;
        girls.forEach((g, i) => { if (!(i ? z : n)) return; BK.turnTo(g, Math.atan2(p.x - g.position.x, p.z - g.position.z), dt * 6); const c = smooth((t - 10 - i * 0.2) / 0.8), up = smooth((t - 8.2) / 0.4) * (1 - smooth((t - 9.4) / 0.4)); BK.cheer(g, up, t); if (HD.pbr) { g.userData.fam.crouch = c * 0.9; g.userData.fam.nod = c * 0.15; } }); fly(t - 9.4, 13.5, 2.6, 22.4, 3.4);
      }
      return t > 14.6;
    },
  });
  const go2 = (g, x, z, dt) => BK.go(g, x, z, 15, dt);
  L.winText(`Hvězda svítí a pod stromečkem čeká dárek i pro ${hard ? 'Faflíka' : 'Lili'}. Veselé Vánoce, Natálko a Terezko!`);
  L.cam({ back: 1.5, pitch: 0.44 });
  BK.opening(L, { from: [30, 30, 32, 0, 24, 0], to: [31, 7, -4, 22, 2.4, -15], time: 7, says: [[0.2, 'Štědrý večer, byt 317'], [2.5, 'Všichni spí. Jenom hvězda na stromečku nesvítí.'], [5, `${name} to nenechá být!`]], step(dt) { lights(dt); sway(dt, null); } });
}
