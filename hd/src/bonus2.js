// Bonus 2: Sheldon na zahradě. Navazuje na Bonus 1: u babičky v Lemešanech zůstala klec otevřená.
// Křeček sbírá zeleninu do polévky, čivava Sheldon jde po čichu a křeček se před ní schovává.
import { makeKit } from './kit.js';
import { HD } from './hdset.js';
import { hdCage } from './hdfamily.js';
import * as BK from './bonuskit.js';
import * as SCAN from './hdscan.js';
import { makeGarden } from './hdb2.js';

const VEG = ['mrkev', 'rajče', 'zelí', 'cibule', 'paprika', 'brambora'];

export function buildBonus2(L) {
  const { THREE, M, hard } = L, K = makeKit(L), { deco, pad, bush, tree, label } = K, rnd = BK.random(41), name = BK.NAMES[hard ? 'faflik' : 'lili'];
  const { std, clamp, smooth } = BK, WOOD = 0x8a6239, GRASS = 0x86c97a;
  L.sky(0xa9d4f2, 150, 330); L.outdoor(); L.bounds(-60); L.noShoot();
  L.flag({ lawn: true, winTitle: 'Kamarádi!' });
  // v Realismu kreslí zahradu hdb2.js; tady zůstávají překážky a rozmístění
  const BEDS = [[-34, -12], [-20, -12], [6, -12], [22, -12], [-34, 12], [-20, 12], [6, 12], [22, 12]], BW = 11, BD = 8, BH = 0.7;
  if (HD.pbr) SCAN.use(102); const Z = HD.pbr ? makeGarden(L, { BEDS, BW, BD, BH }) : null;

  // ---------- zem, plot a okolí
  L.block(-160, -1, -130, 160, 0, 130, GRASS, { cast: false });
  pad(-6, -20, -2.4, 30, 0xb9b3ad, 0.05, 'tile'); pad(-38, 4.2, 38, 7.4, 0xb9b3ad, 0.045, 'tile');
  const planks = [], P = (x, z, alongX) => planks.push([x, z, alongX]);
  for (let x = -42; x <= 42; x += 1.15) P(x, 34, true);
  for (let z = -27; z <= 34; z += 1.15) { P(-42, z, false); P(42, z, false); }
  if (Z) Z.fence(planks, planks.map(() => { const h = rnd(); rnd(); return h; }));
  else { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 7.4, 0.2), std(0xa9754a, { roughness: 0.9 }), planks.length), o = new THREE.Object3D(), c = new THREE.Color(); planks.forEach(([x, z, a], i) => { o.position.set(x, 3.7 + rnd() * 0.25, z); o.rotation.set(0, a ? 0 : Math.PI / 2, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(0.72 + rnd() * 0.4)); }); m.castShadow = m.receiveShadow = true; m.userData.hdSkip = true; L.raw(m); }
  if (!Z) for (const y of [1.6, 5.6]) { deco(-42, y, 34.1, 42, y + 0.45, 34.4, WOOD); for (const x of [-42.35, 42.05]) deco(x, y, -27, x + 0.3, y + 0.45, 34, WOOD); }
  L.block(-43, 0, 34, 43, 16, 35, 0, { hide: true }); L.block(-43, 0, -40, -42, 16, 35, 0, { hide: true }); L.block(42, 0, -40, 43, 16, 35, 0, { hide: true });
  for (const [x, z, s] of [[-52, 44, 1.1], [-24, 48, 1], [8, 46, 1.2], [38, 47, 1], [58, 20, 1.1], [56, -14, 1], [-57, 12, 1.2], [-55, -20, 1]]) tree(x, z, s);
  tree(34, 27, 0.75); tree(-35, 28, 0.7);

  // ---------- dům babičky a dědy ze strany zahrady
  const BEIGE = 0xe6c08f, WHITE = 0xf7f3ea, BROWN = 0x6b4a3a;
  L.block(-24, 0, -54, 26, 22, -28, BEIGE);
  { const sh = new THREE.Shape(); sh.moveTo(-27, 21.6); sh.lineTo(29, 21.6); sh.lineTo(1, 35); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 28, bevelEnabled: false }), std(BROWN, { roughness: 0.9 })); m.position.set(0, 0, -55); m.castShadow = true; L.raw(m); const s2 = new THREE.Shape(); s2.moveTo(-24, 22); s2.lineTo(26, 22); s2.lineTo(1, 33.8); const m2 = new THREE.Mesh(new THREE.ExtrudeGeometry(s2, { depth: 0.3, bevelEnabled: false }), std(BEIGE, { roughness: 0.95 })); m2.position.set(0, 0, -27.1); L.raw(m2); }
  if (Z) Z.house(); else {
  const win = (x0, y0, x1, y1) => { deco(x0 - 0.35, y0 - 0.35, -28, x1 + 0.35, y1 + 0.35, -27.75, WHITE, { cast: false }); deco(x0, y0, -27.75, x1, y1, -27.65, 0x9fc4dd, { cast: false }); deco((x0 + x1) / 2 - 0.1, y0, -27.65, (x0 + x1) / 2 + 0.1, y1, -27.58, WHITE, { cast: false }); deco(x0 - 0.6, y0 - 0.65, -28, x1 + 0.6, y0 - 0.35, -27.1, 0xcfc9bd); };
  win(-20, 5, -14, 11); win(12, 5, 20, 11); win(-18, 15, -13, 20); win(-2, 15, 4, 20); win(13, 15, 18, 20);
  for (const x of [-20, -17.8, -15.6]) L.put(M.sph(0.75, 0xe0436a, 1, 0.8, 0.8), x + 0.8, 4.9, -27.2);           // muškáty na okně
  deco(-1.4, 0.6, -28, 4.4, 10.2, -27.72, WHITE, { cast: false }); deco(-0.9, 0.6, -27.72, 3.9, 9.7, -27.6, 0x5a3d30, { cast: false }); deco(0, 5, -27.6, 3, 8.8, -27.52, 0x9fc4dd, { cast: false });
  }
  L.block(-24, 0, -28, 26, 0.6, -20, 0xc9bfae, { tex: 'tile' });                                                   // terasa
  if (Z) { Z.around(); Z.bench(); Z.hose(); Z.pond(33, -21); Z.pot(9, 0.6, -22.6); Z.cushion(-3, -23); } else label('U babičky', 1.5, 11.4, -27.5, 'n', { size: 1.3, color: '#6b4a3a' });

  // jezírko s kameny a kamenné pítko pro ptáky
  { const PX = 33, PZ = -21, sh = (k) => { const s = new THREE.Shape(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, r = k * (1 + Math.sin(a * 3) * 0.08 + Math.sin(a * 2 + 1) * 0.07); if (i) s.lineTo(Math.cos(a) * 6 * r, Math.sin(a) * 4 * r); else s.moveTo(Math.cos(a) * 6 * r, Math.sin(a) * 4 * r); } return s; };
    const w = new THREE.Mesh(new THREE.ShapeGeometry(sh(1), 24).rotateX(-Math.PI / 2), HD.waves ? BK.liquid({ deep: 0x123a38, k: 1.6, amp: 0.7 }) : std(0x3f9fbe, { roughness: 0.15 })); w.userData.hdSkip = w.userData.noGrass = true; L.put(w, PX, 0.14, PZ, false);
    const sm = std(0x9a958c, { roughness: 0.95 }); sm.userData.surf = 'rock'; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = 1.03 * (1 + Math.sin(-a * 3) * 0.08 + Math.sin(-a * 2 + 1) * 0.07), g = new THREE.IcosahedronGeometry(0.85 + (i * 7 % 5) * 0.08, 2), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const k = 1 + Math.sin(p.getX(j) * 3 + i) * 0.1 + Math.cos(p.getZ(j) * 4 + i * 2) * 0.08; p.setXYZ(j, p.getX(j) * k, p.getY(j) * k * 0.62, p.getZ(j) * k); } g.computeVertexNormals(); const m = new THREE.Mesh(g, sm); m.userData.hdSkip = true; m.rotation.y = i; L.put(m, PX + Math.cos(a) * 6 * r, 0.15, PZ + Math.sin(a) * 4 * r); }
    L.block(PX - 6.2, 0, PZ - 4, PX + 6.2, 0.9, PZ + 4, 0, { hide: true }); }

  // ---------- záhony: rám z prken, hlína a zelenina
  const soil = 0x4a3222;
  const crops = { cabbage: [], leaf: [], tomato: [] };
  BEDS.forEach(([x, z], i) => {
    L.block(x, 0, z, x + BW, BH, z + BD, 0, { hide: true }); deco(x + 0.25, 0, z + 0.25, x + BW - 0.25, Z ? BH - 0.22 : BH, z + BD - 0.25, soil, { cast: false });
    if (!Z) for (const q of [z, z + BD - 0.3]) deco(x, 0, q, x + BW, BH + 0.12, q + 0.3, WOOD); if (!Z) for (const q of [x, x + BW - 0.3]) deco(q, 0, z, q + 0.3, BH + 0.12, z + BD, WOOD);
    const kind = ['leaf', 'cabbage', 'tomato', 'leaf', 'cabbage', 'tomato', 'leaf', 'cabbage'][i]; if (Z) Z.bed(x, z, kind, i);
    for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) { if ((a + b * 2 + i) % 5 === 0) continue; if (kind === 'tomato' && (b !== (z < 0 ? 0 : 2) || a % 2)) continue;   // rajčata jen u zadního kraje, ať je mezi nimi vidět
      crops[kind].push([x + 1.6 + a * 1.95, BH, z + 1.6 + b * 2.4]); }
  });
  const o = new THREE.Object3D(), inst = (geo, mat, list, f) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => { o.position.set(...p); o.rotation.set(0, rnd() * 6, 0); o.scale.setScalar(1); f(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; m.userData.hdSkip = true; L.raw(m); };
  // list jako ohnutý lístek, z listů je mrkvová nať i hlávka zelí
  const leafGeo = (w, h, bend) => { const g = new THREE.PlaneGeometry(w, h, 4, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / h + 0.5, u = p.getX(i) / w * 2; p.setXYZ(i, p.getX(i) * Math.sin(Math.min(1, v * 0.9 + 0.12) * Math.PI) * (1 + Math.sin(v * 22) * 0.06), v * h * Math.cos(v * bend * 0.5), v * v * bend * h * 0.6 + u * u * w * 0.16); } g.computeVertexNormals(); return g; };
  const ring = (n, geo, tilt, r) => Array.from({ length: n }, (_, i) => geo.clone().rotateX(tilt).translate(0, 0, r).rotateY(i / n * 6.283 + tilt));
  const cabbage = BK.mergeGeometries([...ring(7, leafGeo(0.95, 1.05, 1.1), 0.75, 0.12), ...ring(6, leafGeo(0.8, 0.95, 0.2), 0.32, 0.2), new THREE.SphereGeometry(0.42, 14, 10).translate(0, 0.5, 0)].map((g) => g.toNonIndexed()));
  if (Z) { Z.crops(crops); for (let i = 0; i < (crops.cabbage.length + crops.leaf.length) * 2; i++) rnd(); } else {
  inst(cabbage, std(0x8fbf6a, { side: THREE.DoubleSide, roughness: 0.6 }), crops.cabbage, (q) => q.scale.setScalar(0.85 + rnd() * 0.4));
  const tops = BK.mergeGeometries([...ring(6, leafGeo(0.3, 1.25, 0.9), 0.35, 0.05), ...ring(5, leafGeo(0.26, 1.0, 0.5), 0.12, 0.03)].map((g) => g.toNonIndexed()));
  inst(tops, std(0x4e9440, { side: THREE.DoubleSide, roughness: 0.7 }), crops.leaf, (q) => q.scale.setScalar(0.8 + rnd() * 0.45));
  for (const [x, y, z] of crops.tomato) { L.put(M.cyl(0.07, 3, 0xb08a5a), x, y + 1.5, z); L.put(M.sph(0.95, 0x4f9d4a, 0.7, 1.15, 0.7), x, y + 1.4, z); for (let i = 0; i < 4; i++) L.put(M.sph(0.27, i % 3 ? 0xd9301f : 0xe58a2b), x + Math.cos(i * 1.7) * 0.65, y + 0.8 + i * 0.4, z + Math.sin(i * 1.7) * 0.65); }
  }

  // ---------- skrýše: ležící kbelík, květináč, konev a rybízové keře
  const HIDES = [], seeThrough = [];
  // ležící nádoba otevřená k východu (dir 1) nebo k západu (-1)
  function vessel(x, z, dir, kind) {
    const R = 1.55, LEN = 3.7, [zg, zm] = Z ? Z.vessel(kind, R, LEN) : [], col = { bucket: 0x3f74b8, pot: 0xc06a3e, can: 0x5f8f6a }[kind], mat = zm || std(col, { side: THREE.DoubleSide, roughness: kind === 'pot' ? 0.95 : 0.35, metalness: kind === 'can' ? 0.45 : 0.05 }), g = new THREE.Group();
    const add = (m, px, py, pz) => { m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; g.add(m); return m; }, r0 = kind === 'can' ? R : R * 0.78;
    if (Z) add(new THREE.Mesh(zg, mat), 0, 0, 0); else {
    add(new THREE.Mesh(new THREE.CylinderGeometry(r0, R, LEN, 40, 1, true).rotateZ(Math.PI / 2), mat), 0, 0, 0); add(new THREE.Mesh(new THREE.CircleGeometry(r0, 40).rotateY(Math.PI / 2), mat), -LEN / 2, 0, 0); add(new THREE.Mesh(new THREE.TorusGeometry(R, kind === 'pot' ? 0.24 : 0.1, 10, 44).rotateY(Math.PI / 2), mat), LEN / 2, 0, 0);
    if (kind === 'bucket') { const h = add(new THREE.Mesh(new THREE.TorusGeometry(R * 1.02, 0.05, 6, 30, Math.PI).rotateY(Math.PI / 2), std(0xc8ccd0, { metalness: 0.9, roughness: 0.3 })), LEN / 2 - 0.2, 0, 0); h.rotation.x = Math.PI; h.rotation.z = -0.7; }
    if (kind === 'can') { const s = add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 3.4, 14), mat), -0.6, R + 0.7, 0); s.rotation.z = -0.75; add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.2, 0.5, 18), mat), 0.7, R + 2, 0).rotation.z = -0.75; add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 8, 24, Math.PI), mat), -0.2, -0.2, R - 0.1).rotation.x = 1.3; }
    }
    BK.skip(g); g.rotation.y = dir > 0 ? 0 : Math.PI; L.put(g, x, R - 0.05, z); seeThrough.push(mat);
    for (const s of [-1, 1]) L.block(x - LEN / 2, 0, z + s * 1.5 - 0.12, x + LEN / 2, 1.9, z + s * 1.5 + 0.12, 0, { hide: true });
    L.block(x - dir * LEN / 2 - 0.12, 0, z - 1.5, x - dir * LEN / 2 + 0.12, 1.9, z + 1.5, 0, { hide: true });
    HIDES.push({ x, z, r: 1.75, ex: x + dir * 3.6, ez: z, mat });
  }
  vessel(-38, 1.6, 1, 'bucket'); vessel(0.8, -3, -1, 'pot'); vessel(37.4, 0.8, -1, 'can'); vessel(0.6, 17, 1, 'bucket'); vessel(38, 22, -1, 'pot');
  function currant(x, z) { for (const [dx, dz, s] of [[0, 0, 1.15], [1.1, 0.5, 0.95], [-1, -0.5, 1]]) L.put(M.sph(1.5 * s, 0x3f8f45, 1.15, 0.95, 1.1), x + dx, 1.35 * s, z + dz); const zb = []; for (let i = 0; i < 22; i++) { const a = rnd() * 6.28, y = 0.7 + rnd() * 1.6; if (Z) zb.push([a, y]); else L.put(M.sph(0.13, 0xd0202c), x + Math.cos(a) * 2.1, y, z + Math.sin(a) * 2, false); } if (Z) Z.berries(x, z, zb); HIDES.push({ x, z, r: 1.9, ex: x + 3.4, ez: z }); }
  currant(-37.5, 25); currant(-13.5, 26); currant(19, 25.5); currant(-28, -17); currant(17.5, -17.2);
  // zahradní lavice, hadice a rýč
  L.block(-16, 2.6, -26.6, -8, 3, -24, 0xa9754a, Z ? { hide: true } : {}); if (!Z) for (const x of [-15.4, -8.9]) deco(x, 0.6, -26.4, x + 0.5, 2.6, -24.2, WOOD); if (!Z) deco(-16, 4, -26.9, -8, 5.6, -26.6, 0xa9754a); L.block(-16, 2.6, -26.9, -8, 5.6, -26.6, 0, { hide: true });   // opěradlo drží kameru před sebou, jinak by v něm na startu zůstala
  if (!Z) for (let i = 0; i < 4; i++) { const t = L.put(new THREE.Mesh(new THREE.TorusGeometry(1.3 - i * 0.05, 0.14, 8, 34), std(0x2e8f57, { roughness: 0.4 })), 21, 0.75 + i * 0.24, -22.4); t.rotation.x = Math.PI / 2; }

  // ---------- hrnec na terase, u něj babička
  const POT = [9, -22.6], pot = new THREE.Group(), en = std(0xc23b34, { roughness: 0.25 }), pm = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; pot.add(m); return m; };
  pm(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.6, 2, 36, 1, true), std(0xc23b34, { roughness: 0.25, side: THREE.DoubleSide })), 0, 1, 0); pm(new THREE.Mesh(new THREE.CircleGeometry(1.6, 36), en), 0, 0.02, 0).rotation.x = Math.PI / 2; pm(new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.1, 8, 40), std(0x26262a)), 0, 2, 0).rotation.x = Math.PI / 2; pm(new THREE.Mesh(new THREE.CircleGeometry(1.62, 36), std(0xd98a35, { roughness: 0.15 })), 0, 1.65, 0).rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) pm(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 8, 18), std(0x26262a)), s * 1.95, 1.45, 0);
  BK.skip(pot); if (!Z) L.put(pot, POT[0], 0.6, POT[1]); L.block(POT[0] - 1.6, 0.6, POT[1] - 1.6, POT[0] + 1.6, 2.5, POT[1] + 1.6, 0, { hide: true });
  const marika = BK.kin(L, 'marika', 12.4, -23.6, { yaw: -0.5, y: 0.6 }), potGlow = L.put(BK.glow(L, 0xffd27a, 9, 0.8), POT[0], 2.5, POT[1], false); potGlow.visible = false;
  const steam = Array.from({ length: 6 }, () => L.put(BK.glow(L, 0xffffff, 2, 0.12), POT[0], 3, POT[1], false));

  // ---------- klec s otevřenými dvířky, tady to začíná
  if (HD.pbr) { const c = hdCage(L, 'lili', { open: true, hamster: false }); c.scale.setScalar(1.25); c.position.set(-20, 0.6, -23.6); L.raw(c); } else { deco(-22, 0.6, -25, -18, 1.1, -22, 0xff8fb8); deco(-22, 3.4, -25, -18, 3.6, -22, 0xff8fb8); }
  L.block(-22.2, 0.6, -25.1, -17.8, 4, -22.2, 0, { hide: true });
  L.spawn(-14.4, 0, -18.4, Math.PI / 2);

  // ---------- zelenina ke sbírání
  function veg(kind) {
    if (Z) { const g = Z.veg(kind); g.add(BK.glow(L, 0xfff0a0, 2.2, 0.42)); return g; }
    const g = new THREE.Group(), add = (geo, color, x = 0, y = 0, z = 0, op = {}) => { const m = new THREE.Mesh(geo, std(color, { roughness: 0.45, ...op })); m.position.set(x, y, z); g.add(m); return m; }, green = 0x3f8f45, S = (r, a = 1, b = 1, c = 1) => new THREE.SphereGeometry(r, 20, 14).scale(a, b, c);
    if (kind === 'mrkev') { add(new THREE.ConeGeometry(0.3, 1.25, 16).rotateX(Math.PI), 0xf07f1f, 0, 0, 0); for (let i = 0; i < 5; i++) add(leafGeo(0.2, 0.7, 0.6).rotateX(0.3).rotateY(i * 1.26), green, 0, 0.6, 0, { side: THREE.DoubleSide }); }
    if (kind === 'rajče') { add(S(0.55, 1.05, 0.86, 1.05), 0xd9301f, 0, 0, 0, { roughness: 0.18 }); for (let i = 0; i < 5; i++) add(leafGeo(0.14, 0.42, 1.2).rotateX(1.2).rotateY(i * 1.26), green, 0, 0.46, 0, { side: THREE.DoubleSide }); }
    if (kind === 'zelí') g.add(new THREE.Mesh(cabbage.clone().translate(0, -0.5, 0), std(0xa5cf7a, { side: THREE.DoubleSide, roughness: 0.55 })));
    if (kind === 'cibule') { add(S(0.5, 1, 0.92, 1), 0xc98a3a, 0, 0, 0, { roughness: 0.3 }); add(new THREE.ConeGeometry(0.14, 0.5, 10), 0xd9a85a, 0, 0.62, 0); }
    if (kind === 'paprika') { for (let i = 0; i < 4; i++) add(S(0.34, 1, 1.6, 1), 0xe9b41a, Math.cos(i * 1.57) * 0.19, 0, Math.sin(i * 1.57) * 0.19, { roughness: 0.16 }); add(new THREE.CylinderGeometry(0.06, 0.09, 0.4, 8), green, 0, 0.62, 0); }
    if (kind === 'brambora') add(S(0.52, 1.25, 0.8, 0.9), 0xb58a55, 0, 0, 0, { roughness: 0.9 });
    g.traverse((m) => { m.castShadow = true; }); BK.skip(g); g.add(BK.glow(L, 0xfff0a0, 2.5, 0.75)); return g;
  }
  const spots = [[-30, -7], [-13, -9], [12, -6.5], [28, -9], [-27, 17], [-12.4, 15], [9, 18], [30, 15], [-35, 8.8], [36, 9], [1, 28], [-24, 30], [-9.5, -5], [38, -8], ...(hard ? [[28, 28], [-37, -14], [15, 9], [-31, 14.5]] : [])], find = [];
  for (const [i, [x, z]] of spots.entries()) { const inBed = BEDS.some(([bx, bz]) => x > bx && x < bx + BW && z > bz && z < bz + BD), m = veg(VEG[i % 6]); L.pickup('seed', m, x, (inBed ? BH : 0) + 0.7, z); find.push({ x, z, m }); }
  L.carrot(-4, 0.05, 29); L.carrot(38, 0.05, -14); if (!hard) L.carrot(-38, 0.05, -4);

  // ---------- Sheldon
  const dog = BK.dog(L), D = { x: 24, z: 2, yaw: Math.PI, mode: 'walk', t: 0, way: 0, lost: 0, calm: 5, v: 0 }, WAYS = [[24, 2], [-1, 9.5], [-38, 9.4], [-22, 2], [-4, -4], [2, 1.5], [20, 9.4], [38, 12], [20, 1.6], [-4, 24], [-25, 24.4], [-6, 9.4], [36, 4]];
  const SEE = hard ? 19 : 14, RUN = hard ? 7.9 : 6.7, bang = BK.badge(L, '!', '#e03131', 1.7), huh = BK.badge(L, '?', '#f08c00', 1.5), crumbs = []; let crumbT = 0, hidden = null, said = 0, clock = 0, done = false; L.flag({ dog: D });
  function walkDog(tx, tz, v, dt, G) {
    const dx = tx - D.x, dz = tz - D.z, d = Math.hypot(dx, dz); D.v = 0; if (d < 0.6) return true; const want = Math.atan2(dx, dz), a = want - D.yaw; D.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 7);
    const s = Math.min(d, v * dt); D.v = v; const old = [D.x, D.z]; D.x += dx / d * s; D.z += dz / d * s;
    for (const b of G.solids) { if (b.y0 > 1.5 || b.y1 < 1 || D.x + 0.9 < b.x0 || D.x - 0.9 > b.x1 || D.z + 0.9 < b.z0 || D.z - 0.9 > b.z1) continue; const px = Math.min(D.x + 0.9 - b.x0, b.x1 - D.x + 0.9), pz = Math.min(D.z + 0.9 - b.z0, b.z1 - D.z + 0.9); if (px < pz) { D.x += D.x < (b.x0 + b.x1) / 2 ? -px : px; D.z += Math.sign(dz || 1) * s * 0.7; } else { D.z += D.z < (b.z0 + b.z1) / 2 ? -pz : pz; D.x += Math.sign(dx || 1) * s * 0.7; } }
    D.stuck = Math.hypot(D.x - old[0], D.z - old[1]) < s * 0.25 ? (D.stuck || 0) + dt : 0; return D.stuck > 1.2 ? (D.stuck = 0, true) : false;
  }
  const poseDog = (t, dt) => { let y = 0; for (const [bx, bz] of BEDS) if (D.x > bx - 0.4 && D.x < bx + BW + 0.4 && D.z > bz - 0.4 && D.z < bz + BD + 0.4) y = BH; if (D.z < -20) y = 0.6; D.y = (D.y || 0) + (y - (D.y || 0)) * Math.min(1, dt * 10); const run = D.v > 5; dog.position.set(D.x, D.y + (run ? Math.abs(Math.sin(t * 11)) * 0.22 : 0), D.z); dog.rotation.y = D.yaw; const u = dog.userData; u.legs.forEach((l, i) => { l.rotation.x = D.v ? Math.sin(t * (run ? 20 : 10) + (i % 3 ? Math.PI : 0)) * (run ? 0.65 : 0.35) : 0; }); u.tail.rotation.z = Math.sin(t * (D.mode === 'chase' || D.mode === 'happy' ? 24 : 8)) * 0.5; u.head.rotation.x = D.mode === 'sniff' || D.mode === 'lost' ? 0.55 + Math.sin(t * 9) * 0.08 : 0; };
  const point = BK.pointer(L); if (Z) Z.done();

  L.tick((dt, { p, G, hurt, toast, sfx }) => {
    clock += dt; crumbT -= dt; const total = G.seedsTotal, left = total - G.seeds;
    const was = hidden; hidden = HIDES.find((h) => Math.hypot(p.x - h.x, p.z - h.z) < h.r && p.y < 1.6) || null;
    for (const m of seeThrough) { const on = hidden && hidden.mat === m; if (m.transparent !== !!on) { m.transparent = !!on; m.opacity = on ? 0.38 : 1; m.needsUpdate = true; } }
    if (hidden && !was && said < 2) { said++; toast('Tady tě Sheldon nenajde. Počkej, až odejde.', 1800); }
    G.status = hidden ? `Schovaný · zelenina ${G.seeds}/${total}` : left ? `Zelenina do polévky ${G.seeds}/${total}` : 'Běž k hrnci na terase!';
    if (crumbT <= 0) { crumbT = 0.35; if (!hidden) crumbs.push({ x: p.x, z: p.z, t: clock }); while (crumbs.length && clock - crumbs[0].t > (hard ? 10 : 6.5)) crumbs.shift(); }
    // ---- co dělá pes
    const dx = p.x - D.x, dz = p.z - D.z, dist = Math.hypot(dx, dz), ang = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - D.yaw), Math.cos(Math.atan2(dx, dz) - D.yaw))), high = p.y > 2.3; D.t += dt; D.calm -= dt; D.v = 0;
    const sees = !hidden && !high && D.calm <= 0 && dist < SEE && (ang < 1.05 || dist < 3.2);
    if (D.mode === 'happy') { if (D.t > 2.8) { D.mode = 'walk'; D.t = 0; D.calm = 3.5; } }
    else if (D.mode === 'chase') {
      if (hidden) { D.mode = 'lost'; D.t = 0; D.at = hidden; }
      else if (dist > SEE * 1.6 || high) { D.mode = 'walk'; D.calm = 1.5; D.t = 0; }
      else { walkDog(p.x, p.z, RUN, dt, G); if (dist < 1.75 && p.y < D.y + 1.8 && p.inv <= 0) { hurt(); toast('Sheldon tě olízl! Schovej se do keře nebo pod kbelík.', 1900); D.mode = 'happy'; D.t = 0; } }
    } else if (D.mode === 'lost') { const there = walkDog(D.at.ex, D.at.ez, 4.2, dt, G); if (there) { D.v = 0; const a = Math.atan2(D.at.x - D.x, D.at.z - D.z) - D.yaw; D.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 5); D.wait = (D.wait || 0) + dt; } if ((D.wait || 0) > 2 || D.t > 7) { D.mode = 'walk'; D.t = 0; D.wait = 0; D.calm = 5; let far = 0; WAYS.forEach(([x, z], i) => { if (Math.hypot(x - D.x, z - D.z) > Math.hypot(WAYS[far][0] - D.x, WAYS[far][1] - D.z)) far = i; }); D.way = far; crumbs.length = 0; } }
    else {
      if (sees) { D.mode = 'chase'; D.t = 0; sfx.bounce(); toast('Haf! Sheldon tě vidí, rychle se schovej!', 1500); }
      else {
        const near = D.calm <= 0 ? crumbs.filter((c) => Math.hypot(c.x - D.x, c.z - D.z) < 3.6).pop() : null, next = near && (crumbs.find((c) => c.t > near.t) || near);
        if (next) { D.mode = 'sniff'; walkDog(next.x, next.z, hard ? 4.6 : 3.7, dt, G); } else { D.mode = 'walk'; const w = WAYS[D.way]; if (walkDog(w[0], w[1], hard ? 5 : 4, dt, G)) { const close = WAYS.map((q, i) => [Math.hypot(q[0] - p.x, q[1] - p.z), i]).sort((a, b) => a[0] - b[0]).slice(0, 5).filter((q) => q[1] !== D.way); D.way = close[Math.floor(rnd() * close.length)][1]; } }
      }
    }
    poseDog(clock, dt); bang.visible = D.mode === 'chase'; huh.visible = D.mode === 'sniff' || D.mode === 'lost'; for (const b of [bang, huh]) b.position.set(D.x, D.y + 4.1 + Math.sin(clock * 8) * 0.12, D.z);
    steam.forEach((s, i) => { const a = (clock * 0.5 + i / 6) % 1; s.position.set(POT[0] + Math.sin(i * 2 + clock) * 0.5, 2.6 + a * 4, POT[1]); s.scale.setScalar(1.4 + a * 2.6); s.material.opacity = 0.16 * (1 - a); });
    for (const f of find) if (f.m.parent) f.live = true; else f.live = false;
    const rest = find.filter((f) => f.live); let best = null; if (left && left <= 3) best = rest.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!left) best = { x: POT[0], z: POT[1] }; point(p, best);
    if (!left && !done) { done = true; potGlow.visible = true; toast('Máš všechno! Teď honem k babiččinu hrnci.', 2300); sfx.ding(); L.goal([POT[0] - 3.4, 0, POT[1] - 3.4, POT[0] + 3.4, 5, POT[1] + 3.4], end); }
    G.hints = clock < 9 ? [{ x0: -99, x1: 99, text: 'Posbírej na záhonech svítící zeleninu. Když tě Sheldon ucítí, vlez do keře, kbelíku nebo květináče.' }] : [];
  });

  // ---------- pelíšek a konec: Sheldon křečka najde, olízne a usnou spolu
  const BED = [-3, -23]; if (!Z) { const ringG = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.62, 14, 40), std(0x7a5a8c, { roughness: 1 })), cu = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.4, 36), std(0xe9dcc8, { roughness: 1 })); ringG.rotation.x = Math.PI / 2; BK.skip(ringG); BK.skip(cu); L.put(ringG, BED[0], 1.05, BED[1]); L.put(cu, BED[0], 0.8, BED[1]); }
  const fly = BK.hearts(L, 9, 0.34), z1 = BK.badge(L, 'z', '#7a6ff0', 0.9), say = BK.lines([[0.3, '„To je zeleniny! Ty jsi šikulka.“'], [2.6, '„Haf!“'], [4.2, 'Sheldon tě našel. A olízl.'], [8.4, '„Pšššt, oni spolu spí!“']], 2200); let girls = null, slept = false, girlsIn = false;
  const end = {
    cam: [0, 7, -5.5, 8, 4.2, -22],
    begin({ p, G }) { G.hints = []; point(p, null); bang.visible = huh.visible = false; for (const m of seeThrough) { m.transparent = false; m.opacity = 1; } p.x = 5.6; p.z = -20.8; p.y = 0.6; p.hx = 0.5; p.hz = 0.85; D.x = -8; D.z = -17; D.mode = 'happy'; D.calm = 99; girls = [BK.kin(L, 'natalka', -9.5, -19.5, { yaw: 1.6, y: -200 }), BK.kin(L, 'terezka', 3.5, -19.6, { yaw: -1.6, y: -200 })]; },
    step(dt, { p, t, sfx, toast, cam, fade, G }) {
      say(t, toast); D.t += dt;
      if (t < 6) { D.v = 0; if (t > 1.4) walkDog(3.3, -19.6, 8, dt, G); if (t > 2.8) { const a = Math.atan2(p.x - D.x, p.z - D.z) - D.yaw; D.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * 0.2; p.hx = D.x - p.x; p.hz = D.z - p.z; } poseDog(t, dt); if (t > 3.6) { dog.userData.head.rotation.x = 0.35 + Math.sin(t * 13) * 0.16; fly(t - 3.6, 5, 2, -20.4, 1.6); } BK.cheer(marika, smooth(t) * (1 - smooth((t - 2.4) / 0.6)), t); }
      else if (t < 7.2) fade('Po obědě...');
      else {
        if (!slept) { slept = true; fade(null); G.cam.sb = 1; if (girls) { girls[0].position.y = girls[1].position.y = 0.6; } }
        cam([BED[0] + 1 + (t - 7) * 0.12, 5.6, BED[1] + 11.5, BED[0], 1.9, BED[1]]);
        dog.position.set(BED[0] - 0.2, 0.22 + Math.sin(t * 2) * 0.03, BED[1] - 0.2); dog.rotation.y = 1.1; const u = dog.userData; u.legs.forEach((l, i) => { l.rotation.x = i % 2 ? 1.35 : -1.45; }); u.head.rotation.x = 0.42; u.tail.rotation.z = Math.sin(t * 2) * 0.15;
        p.x = BED[0] + 0.7; p.z = BED[1] + 1.35; p.y = 0.98; p.hx = 0.9; p.hz = 0.4; z1.visible = true; z1.position.set(BED[0] + 1.5 + Math.sin(t * 2) * 0.2, 3 + ((t * 0.7) % 1.6), BED[1]);
        girls.forEach((g, i) => { const f = g.userData.fam; f.crouch = smooth((t - 7.4) / 1); f.nod = 0.15; f.wave = 0; if (i && t > 9) f.wave = 0; }); fly(t - 8.6, BED[0], 2.6, BED[1], 2.2);
      }
      return t > 13;
    },
  };
  L.winText(`Polévka voní po celé zahradě a ${name} má nového kamaráda. Sheldon si chtěl celou dobu jenom hrát!`);
  L.cam({ back: 1.45, pitch: 0.42 });
  BK.opening(L, { from: [34, 15, 26, 4, 2, -4], to: [-13, 5, -13, -18, 1.4, -23], time: 6.6, says: [[0.2, 'Lemešany, babiččina zahrada'], [2.6, `Klec zůstala otevřená a ${name} jde na průzkum.`], [4.9, 'Babička potřebuje zeleninu do polévky.']], step(dt, { G, t }) { walkDog(-2, 2, 3, dt, G); poseDog(t, dt); } });
}
