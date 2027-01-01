// Level 3: Tramvaj. Křeček naskočil na Poděbradské do zadních dveří a musí proběhnout
// všechny tři vozy až dopředu k řidiči. Tramvaj jede k metru Vysočanská, kde holky vystupují.
// Osa x míří dopředu ve směru jízdy, dveře jsou vpravo (z kladné).
import { HD } from './hdset.js';
import { seated, stepHurts, actor } from './hdpeople.js';
import { passengers } from './hdplay.js';
import { tram, street } from './hdtram.js';
export function buildWorld3(L) {
  const { THREE, M, hard } = L;
  const W = 22, H = 46;                   // půlka šířky vozu a výška stropu
  const ARTS = [[150, 168], [318, 336]], X1 = 486;   // klouby mezi vozy a stěna kabiny řidiče
  const DOORS = [20, 68, 116, 188, 236, 284, 356, 404, 464], DW = 14;
  const LAST = DOORS.length - 1;
  const CREAM = 0xf1ead8, RED = 0xc92a2a, FLOOR = 0x50555c, YELLOW = 0xf2c230, SEAT = 0xb83232, SHELL = 0x8c97a1;

  // Realismus má vlastní vzhled vozu (hdtram.js): kvádry tu pak zůstávají jen jako překážky, nic nekreslí
  const POLES = [34, 62, 90, 118, 146, 172, 202, 230, 258, 286, 314, 340, 370, 398, 426, 454];
  const T = HD.pbr ? tram(L, { ARTS, X1, DOORS, DW, poles: POLES, handle: [126] }) : null;
  const deco = (x0, y0, z0, x1, y1, z1, color, o = {}) => T ? null : L.block(x0, y0, z0, x1, y1, z1, color, { ghost: true, cast: false, ...o });
  const solid = (x0, y0, z0, x1, y1, z1, color, o = {}) => L.block(x0, y0, z0, x1, y1, z1, color, { cast: false, ...o, hide: !!T });
  const unseen = (x0, y0, z0, x1, y1, z1) => L.block(x0, y0, z0, x1, y1, z1, 0, { hide: true });
  const glassMat = T ? T.glass : L.glass(0.16);
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6d8 });
  let ts = 7;
  const rnd = () => (ts = (ts * 16807) % 2147483647) / 2147483647;
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  L.sky(0xbfe0f5, 140, 300);
  L.clock(8 * 60 + 10);
  L.bounds(-20);
  L.spawn(6, 0, 0, 0);

  // ================= skořepina vozu
  solid(-2, -1, -W - 1, X1 + 18, 0, W + 1, FLOOR);
  deco(-2, H, -W - 1, X1 + 18, H + 1, W + 1, 0xf4f1ea);
  for (let x = 14; x < X1; x += 26) if (!ARTS.some(([a, b]) => x > a - 6 && x < b + 6)) deco(x - 5, H - 0.25, -1.6, x + 5, H - 0.05, 1.6, 0, { mat: lamp });
  // boční stěna: plný spodek, červený pruh, okno, horní pás
  function wallPart(x0, x1, side) {
    const za = side < 0 ? -W - 1 : W, zb = za + 1;
    unseen(x0, 0, za, x1, H, zb);
    deco(x0, 0, za, x1, 16, zb, CREAM);
    deco(x0, 16, za - 0.04, x1, 18, zb + 0.04, RED);
    deco(x0, 36, za, x1, H, zb, CREAM);
    deco(x0, 18, za + 0.35, x1, 36, zb - 0.35, 0, { mat: glassMat });
    for (let x = x0; x <= x1 + 0.01; x += Math.max(8, (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 26)))) deco(Math.min(x, x1 - 1.2), 18, za, Math.min(x, x1 - 1.2) + 1.2, 36, zb, CREAM);
  }
  wallPart(0, X1 + 18, -1);
  {
    let x = 0;
    for (const d of DOORS) { wallPart(x, d, 1); x = d + DW; }
    wallPart(x, X1 + 18, 1);
  }
  // zadní čelo a kabina řidiče
  unseen(-2, 0, -W, 0, H, W);
  deco(-1, 0, -W, 0, 18, W, CREAM); deco(-1, 36, -W, 0, H, W, CREAM); deco(-0.7, 18, -W, -0.3, 36, W, 0, { mat: glassMat });
  unseen(X1, 0, -W, X1 + 1, H, W);
  deco(X1, 0, -W, X1 + 1, 18, W, 0x59626b); deco(X1, 38, -W, X1 + 1, H, W, 0x59626b);
  deco(X1 + 0.3, 18, -W, X1 + 0.7, 38, W, 0, { mat: glassMat });
  deco(X1 + 17, 0, -W, X1 + 18, 16, W, RED); deco(X1 + 17.3, 16, -W, X1 + 17.7, H, W, 0, { mat: glassMat });
  deco(X1 + 4, 0, -7, X1 + 10, 10, 7, 0x3a3f45);                         // sedačka řidiče
  deco(X1 + 4, 10, -7, X1 + 5.6, 26, 7, 0x3a3f45);
  if (!HD.pbr) deco(X1 + 5.6, 10, -5.5, X1 + 10, 25, 5.5, 0x2f5fa8);                  // řidič v modré košili
  if (!HD.pbr) L.put(M.sph(3.4, 0xf0c8a0), X1 + 8, 29, 0, false);
  if (!HD.pbr) deco(X1 + 6.4, 30.6, -3.8, X1 + 10.4, 32.6, 3.8, 0x1f2a44);            // čepice
  deco(X1 + 12, 12, -14, X1 + 16, 18, 14, 0x2b2f36);                     // palubní deska
  if (!T) L.label('Nemluvte za jízdy s řidičem', X1 - 0.1, 41.5, 0, { size: 1.5, color: '#ffffff', bg: '#59626b' }).rotation.y = -Math.PI / 2;

  // kloub mezi vozy: úzký průchod s měchem
  for (const [a, b] of ARTS) {
    for (const s of [-1, 1]) {
      solid(a, 0, s < 0 ? -W : 10, b, H, s < 0 ? -10 : W, 0x3a3f45);
      for (let x = a + 1.5; x < b; x += 3) deco(x - 0.4, 0, s * 10 - 0.15, x + 0.4, H, s * 10 + 0.15, 0x565c63);
    }
    if (!T) L.put(M.cyl(9.6, 0.1, 0x3f444a), (a + b) / 2, 0.06, 0, false);
  }

  // ================= dveře: na zastávce se otevřou, přední jen na Vysočanské
  const doors = DOORS.map((d, n) => {
    deco(d, 38, W, d + DW, H, W + 1, CREAM);
    deco(d, 0.02, W - 3, d + DW, 0.08, W, YELLOW);
    const s = unseen(d, 0, W, d + DW, H, W + 1);
    const leaves = [0, 1].map((i) => {
      if (T) return T.leaf(n * 2 + i);
      const g = new THREE.Group();
      const low = M.box(DW / 2, 16, 0.4, RED); low.position.y = 8; g.add(low);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(DW / 2 - 0.6, 20, 0.3), glassMat); gl.position.y = 26; g.add(gl);
      const top = M.box(DW / 2, 2, 0.4, RED); top.position.y = 37; g.add(top);
      const edge = M.box(0.5, 38, 0.5, 0x2b2f36); edge.position.set(i ? -DW / 4 + 0.25 : DW / 4 - 0.25, 19, 0); g.add(edge);
      L.put(g, d + DW / 4 + i * DW / 2, 0, W + 0.5, false);
      return g;
    });
    return { d, s, leaves, k: 0, open: false };
  });
  const setDoor = (door, open, p) => {
    if (door.open === open) return;
    door.open = open;
    door.s.y0 = open ? -80 : 0; door.s.y1 = open ? -79 : H;
    if (!open && p && p.x > door.d - 1 && p.x < door.d + DW + 1 && p.z > W - 1.5) p.z = W - 1.5;
  };

  // ================= sedačky, cestující a tyče
  const COATS = [0x2f6fb5, 0x7a4fa3, 0x2b8a3e, 0xd9822b, 0x4d5257, 0xc2255c, 0x1f6f78];
  const seats = [], sitters = [];   // sitters: postavy, které sedí celou cestu
  function seat(x, side, sitter) {
    const za = side < 0 ? -W : 12, zb = side < 0 ? -12 : W;
    solid(x, 8, za, x + 8, 9.6, zb, SEAT);
    solid(x, 9.6, za, x + 1.2, 22, zb, SEAT);
    deco(x - 0.2, 21.6, za, x + 1.4, 22.6, zb, SHELL);
    solid(x + 3, 0, side * 21, x + 5, 8, side * 19, SHELL);
    if (T) T.seat(x, side);
    seats.push({ x, side, sitter });
    if (!sitter) return;
    if (HD.pbr) {   // skutečný cestující; nohy zůstávají překážkou na stejném místě
      sitters.push(seated(L, { x: x + 5.6, z: side * 17, yaw: Math.PI / 2, h: 36, seat: 9.6, hue: rnd() * 6 }));
      for (const z of [side * 14.8, side * 19]) unseen(x + 8, 0, z - 1.1, x + 12.6, 1.6, z + 1.1);
      return;
    }
    const coat = pick(COATS), trousers = pick([0x34506e, 0x3a3f45, 0x5b4636]);
    deco(x + 1.2, 9.6, side * 13.5, x + 6, 24, side * 20.5, coat);
    L.put(M.sph(3.2, pick([0xf0c8a0, 0xe0ac7e, 0xc68e63])), x + 3.6, 27.2, side * 17, false);
    deco(x + 3, 9.6, side * 13.6, x + 9.8, 12.4, side * 20.4, trousers);
    for (const z of [side * 14.8, side * 19]) {
      solid(x + 8, 0, z - 1.1, x + 9.8, 9.6, z + 1.1, trousers);
      solid(x + 8, 0, z - 1.2, x + 12.4, 1.6, z + 1.2, pick([0x2b2f36, 0x7d5230, 0xf4f4f0]));
    }
  }
  for (const x0 of [6, 174, 342]) {
    for (let i = 0; i < 10; i++) {
      const x = x0 + i * 14;
      seat(x, -1, rnd() < 0.45);
      if (!DOORS.some((d) => x < d + DW + 1 && x + 10 > d - 1) && x + 10 < X1 - 4) seat(x, 1, rnd() < 0.45);
    }
  }
  const straps = [];
  for (const [a, b] of T ? [] : [[4, 146], [172, 314], [340, X1 - 4]]) {
    for (const z of [-12, 12]) {
      deco(a, 40, z - 0.2, b, 40.5, z + 0.2, YELLOW);
      for (let x = a + 6; x < b; x += 9) {
        const g = new THREE.Group();
        const band = M.box(0.35, 5, 0.35, 0x3a3f45); band.position.y = -2.5; g.add(band);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.2, 6, 14), new THREE.MeshStandardMaterial({ color: 0xdfe3e6 }));
        ring.position.y = -6; g.add(ring);
        L.put(g, x, 40, z, false);
        straps.push(g);
      }
    }
  }
  for (const x of POLES) for (const z of [-12, 12]) {
    if (!T) L.put(M.cyl(0.45, H, YELLOW), x, H / 2, z, false);
    unseen(x - 0.5, 0, z - 0.5, x + 0.5, H, z + 0.5);
  }

  // ================= věci na podlaze, které se musí oběhnout
  const junk = [];
  const thing = (x0, z0, x1, z1, h, color, kind = 'batoh') => { if (T) T.luggage(kind, x0, z0, x1, z1, h, color); solid(x0, 0, z0, x1, h, z1, color, { cast: true }); junk.push([(x0 + x1) / 2, (z0 + z1) / 2]); };
  thing(54, 0, 59, 4.5, 6.5, T ? 0x24528c : 0x2f6fb5);                                   // batoh
  deco(55, 6.5, 1, 58, 7.6, 3.5, 0x1f4f82);
  thing(126, 2, 132, 6, 10, T ? 0x24566b : 0x7d5230, 'kufr');                                    // kufr
  deco(128, 10, 3.6, 130, 13, 4.4, 0x3a3f45);
  thing(206, -5, 210, -1, 5.5, 0xe9d8a6, 'nakup');                                 // nákupní taška
  if (!T) for (const [x, z] of [[207, -4], [208.6, -2.2]]) L.put(M.sph(0.9, 0xe8590c), x, 6, z);
  thing(268, -3, 273, 2, 7, T ? 0x8e2148 : 0xc2255c, 'sport');                                    // sportovní taška
  thing(372, 0, 377, 4.5, 7, T ? 0x2c6b52 : 0x2f6fb5);                                   // další batoh
  thing(430, -6, 435, -1.5, 9, T ? 0x8a3b24 : 0x7d5230, 'kufr');                                 // další kufr
  if (hard) { thing(96, 3, 100, 7, 6, 0x4d5257); thing(238, -9, 243, -4.5, 6.5, 0x2b8a3e); thing(404, -8, 408, -4, 6, 0xd9822b); }

  // ================= nohy stojících cestujících
  if (HD.pbr) {   // skuteční cestující: chodí uličkou, sedají si na volná místa a zase vstávají; ublíží jen noha v pohybu
    L.narrow = (x) => ARTS.some(([a, b]) => x > a - 3 && x < b + 3);
    const cars = [[4, 148], [170, 316], [338, X1 - 4]], rg = hard ? [0, 0, 0, 1, 1, 1, 2, 2, 2].map((i) => cars[i]).concat([[96, 222], [264, 390]]) : [0, 0, 1, 1, 2, 2].map((i) => cars[i]).concat([[110, 214]]);
    const pax = passengers(L, { seats, ranges: rg, solids: [], side: hard ? 4.5 : 3, aim: hard });
    actor((dt, t, g) => { pax.solids = g.solids; if (g.state === 'scene') pax.step(dt, g.player); }, null);
    L.tick((dt, { p, G, hurt, sfx }) => {
      G.hdPax = pax; pax.solids = G.solids; pax.step(dt, p);
      const pb = [p.x - p.w / 2, p.y, p.z - p.d / 2, p.x + p.w / 2, p.y + p.h, p.z + p.d / 2]; for (const w of pax.list) if (w.mode !== 'seated') stepHurts(p, w, G, pb, dt, sfx, hurt);
    });
  } else {
    (hard ? [44, 76, 108, 140, 222, 254, 290, 366, 398, 446] : [46, 108, 222, 276, 366, 430]).forEach((x, i) => L.walker(x, 0, 0, i * 0.37, -9, 9));
    ARTS.forEach(([a, b], i) => L.walker((a + b) / 2, 0, 0, 0.6 + i * 0.3, -7, 7));
  }

  // ================= drobky z rohlíku a zapomenuté hamburgery
  const crumbMat = new THREE.MeshStandardMaterial({ color: 0xe2b467, roughness: 0.9 });
  const crumbGeo = new THREE.DodecahedronGeometry(0.3);
  const crumb = (x, z) => {
    if (junk.some(([jx, jz]) => Math.abs(jx - x) < 5 && Math.abs(jz - z) < 5)) return;
    L.pickup('seed', T ? T.crumb() : new THREE.Mesh(crumbGeo, crumbMat), x, 0.5, z);
  };
  for (let x = 12; x < X1 - 26; x += 6) crumb(x, Math.sin(x * 0.09) * 7);
  for (const s of seats) if (s.side < 0 && Math.round((s.x - 6) / 14) % 2 === 0) { crumb(s.x + 4, -15.5); crumb(s.x + 6.5, -17.5); }
  for (const s of seats) if (s.side > 0) crumb(s.x + 5.5, 16);
  const burger = (x, z) => {
    const g = new THREE.Group();
    const add = (m, y) => { m.position.y = y; g.add(m); };
    add(M.cyl(0.5, 0.2, 0xd9953c), -0.25); add(M.cyl(0.54, 0.16, 0x6b3a1e), -0.06); add(M.cyl(0.58, 0.06, 0x5fb04a), 0.06);
    add(M.cyl(0.52, 0.06, 0xf2c230), 0.12); add(M.sph(0.5, 0xd9953c, 1, 0.55, 1), 0.2);
    g.scale.setScalar(1.25);
    L.pickup('carrot', g, x, 0.55, z);
  };
  burger(109, -16); burger(263.5, -16); burger(431, -16);
  if (!hard) burger(53, -16);

  // ================= kutálející se láhve a kabelky, které padají ze sedaček
  const bottles = (hard ? [[70, -7.5, 8, 146], [230, 7.5, 172, 314], [400, 7.5, 340, 456]] : [[70, -7.5, 8, 146], [400, 7.5, 340, 456]]).map(([x, z, min, max], i) => {
    const g = T ? T.bottle() : new THREE.Group();
    if (!T) {
      const body = M.cyl(1, 4.2, 0x3fa66a); body.rotation.x = Math.PI / 2; g.add(body);
      const neck = M.cyl(0.42, 1.6, 0x3fa66a); neck.rotation.x = Math.PI / 2; neck.position.z = 2.8; g.add(neck);
      const lbl = M.cyl(1.03, 1.6, 0xf4f4f0); lbl.rotation.x = Math.PI / 2; g.add(lbl);
      const dot = M.box(0.5, 0.2, 1.2, RED); dot.position.y = 1; g.add(dot);
    }
    L.put(g, x, 1, z);
    return { g, x, z, min, max, v: 0, i };
  });
  const bags = (hard ? [[76, -1], [244, -1], [412, -1], [132, 1]] : [[76, -1], [244, -1], [412, -1]]).map(([sx, side]) => {
    const g = T ? T.handbag() : new THREE.Group();
    if (!T) {
      g.add(M.box(3.4, 3, 2.2, 0x8e3b8c));
      const clasp = M.box(0.8, 0.5, 2.3, YELLOW); clasp.position.y = 1.1; g.add(clasp);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.16, 6, 14, Math.PI), new THREE.MeshStandardMaterial({ color: 0x5c255a }));
      handle.position.y = 1.5; g.add(handle);
    }
    const b = { g, x: sx + 5, side, y: 11.1, z: side * 13.4, t: -1, done: false };
    L.put(g, b.x, b.y, b.z);
    return b;
  });

  // ================= svět za okny: ubíhá dozadu podle rychlosti tramvaje
  if (T) T.finish(sitters);
  L.block(-300, -9, -300, 700, -8, 300, T ? 0x6d7278 : 0x7b8086, { ghost: true, cast: false });
  const scen = [], SPAN = 700, BACK = -160;
  const out = (mesh, x, y, z) => { L.put(mesh, x, y, z, false); scen.push(mesh); return mesh; };
  const S = T ? street(L, { rnd, pick, SPAN, BACK, keep: T.keep }) : null;
  const HOUSES = [0xe8d9c4, 0xd9cfc0, 0xe4cfd0, 0xcfd8e0, 0xe58a2b, 0xb5392f, 0xd8e0c8];
  for (const side of [-1, 1]) {
    for (let x = BACK; x < BACK + SPAN; x += 62 + rnd() * 30) {
      const w = 40 + rnd() * 26, h = 50 + rnd() * 90, g = new THREE.Group();
      if (S) { out(S.house(w, h, side), x, -8, side * (88 + rnd() * 24)); continue; }
      const b = M.box(w, h, 46, pick(HOUSES)); b.position.y = h / 2; g.add(b);
      for (let y = 10; y < h - 8; y += 12) { const row = M.box(w - 6, 5, 0.6, 0x5c7894); row.position.set(0, y, -side * 23.2); g.add(row); }
      out(g, x, -8, side * (88 + rnd() * 24));
    }
    for (let x = BACK + 20; x < BACK + SPAN; x += 44 + rnd() * 30) {
      const g = new THREE.Group();
      if (S) { out(S.tree(9 + rnd() * 3, pick([0x3f8f45, 0x57a04b, 0x2f7a3c])), x, -8, side * (46 + rnd() * 8)); continue; }
      const trunk = M.cyl(1.4, 16, 0x7d5230); trunk.position.y = 8; g.add(trunk);
      const crown = M.sph(9 + rnd() * 3, pick([0x3f8f45, 0x57a04b, 0x2f7a3c])); crown.position.y = 23; g.add(crown);
      out(g, x, -8, side * (46 + rnd() * 8));
    }
    if (!S) for (let x = BACK; x < BACK + SPAN; x += 35) out(M.box(14, 0.2, 1.2, 0xf4f4f0), x, -7.9, side * 34);
  }
  // nástupiště: přijede s brzděním, na Vysočanské má ceduli a značku metra
  const wires = S ? S.strip() : null;
  const plat = S ? S.platform() : new THREE.Group();
  if (!S) {
    const slab = M.box(540, 7, 40, 0xcfd3d6); slab.position.set(250, -4.5, W + 21.2); plat.add(slab);
    const line = M.box(540, 0.1, 1.4, YELLOW); line.position.set(250, -0.95, W + 3); plat.add(line);
    for (const x of [60, 220, 390]) {
      const roof = M.box(46, 1, 12, 0x59626b); roof.position.set(x, 30, W + 30); plat.add(roof);
      const back = new THREE.Mesh(new THREE.BoxGeometry(46, 26, 0.4), glassMat); back.position.set(x, 15, W + 35.6); plat.add(back);
      for (const dx of [-22, 22]) { const post = M.cyl(0.6, 31, 0x59626b); post.position.set(x + dx, 14.5, W + 35); plat.add(post); }
    }
  }
  L.raw(plat);
  plat.visible = false;
  const finalSign = new THREE.Group();
  {
    const turn = (m) => { m.rotation.y = Math.PI; return m; };
    const post = M.cyl(0.6, 30, 0x59626b); post.position.set(X1, 14, W + 12); finalSign.add(post);
    const name = turn(M.makeLabel('Vysočanská', { size: 3.2, color: '#ffffff', bg: '#c92a2a' })); name.position.set(X1, 31, W + 12); finalSign.add(name);
    const metro = turn(M.makeLabel('M', { size: 4.5, color: '#ffffff', bg: '#d6336c' })); metro.position.set(X1 + 16, 30, W + 16); finalSign.add(metro);
  }
  plat.add(finalSign);
  if (T) T.suitcase(finalSign, X1 - 0.5, -0.92, W + 5.6, -0.3);
  const platFloor = unseen(X1 - 40, -1, W, X1 + 14, 0, W + 40);
  platFloor.y0 = -80; platFloor.y1 = -79;

  // ================= jízda: jede, brzdí, stojí s otevřenými dveřmi, rozjíždí se
  const VMAX = 46, TT = { cruise: hard ? 5.5 : 7.5, brake: 2.5, stop: 4.5, go: 2.5 }, PUSH = hard ? 88 : 68;
  // začíná se na zastávce: tramvaj stojí, křeček nastoupil a rozjíždí se
  let phase = 'go', t = 0, v = 0, final = false, lean = 0, warned = 0;
  plat.visible = true;
  const animDoors = (dt) => {
    for (const d of doors) {
      d.k = dt ? d.k + ((d.open ? 1 : 0) - d.k) * Math.min(1, dt * 6) : (d.open ? 1 : 0);
      d.leaves[0].position.x = d.d + DW / 4 - d.k * (DW / 2 - 0.4);
      d.leaves[1].position.x = d.d + DW * 0.75 + d.k * (DW / 2 - 0.4);
    }
  };
  // nástup: křeček vyskočí z nástupiště zadními dveřmi do vozu a dveře se za ním zavřou
  {
    let ph = 0, t0 = 0;
    const dx = DOORS[0] + DW / 2;
    L.intro({
      cam: [dx - 7, 4.2, 9, dx + 0.5, 1.2, W + 2],
      begin({ p }) { setDoor(doors[0], true); animDoors(0); p.x = dx; p.z = W + 6.5; p.y = -1; p.hx = 0; p.hz = -1; },
      step(dt, { p, t, walkTo, sfx }) {
        animDoors(dt);
        if (ph === 0) { p.y = -1; if (walkTo(dx, W + 2.8, dt, 4.5)) { ph = 1; t0 = t; } }
        else if (ph === 1) {
          const k = Math.min(1, (t - t0) / 0.55);
          p.z = W + 2.8 - 7 * k; p.y = -1 + k + Math.sin(Math.PI * k) * 1.7;
          p.hx = 0; p.hz = -1; p.walking = true;
          if (k >= 1) { p.y = 0; ph = 2; }
        } else if (ph === 2) {
          if (walkTo(dx - 5, 9, dt, 5.5)) { ph = 3; t0 = t; setDoor(doors[0], false, p); p.hx = 1; p.hz = 0; }
        } else if (t - t0 > 0.7) { sfx.ding(); return true; }
        return false;
      },
    });
  }
  // výstup: křeček seskočí předními dveřmi na nástupiště a rozhlédne se
  const exitScene = (() => {
    let ph = 0, t0 = 0, from = null;
    const dx = DOORS[LAST] + DW / 2;
    return {
      cam: [dx - 9, 4.5, W + 20, dx + 6, 1.5, W + 6],
      step(dt, { p, t, walkTo, sfx }) {
        animDoors(dt);
        if (ph === 0) { from = [p.x, p.y, p.z]; ph = 1; t0 = t; }
        if (ph === 1) {
          const k = Math.min(1, (t - t0) / 0.55);
          p.x = from[0] + (dx - from[0]) * k; p.z = from[2] + (W + 8 - from[2]) * k;
          p.y = from[1] + (-1 - from[1]) * k + Math.sin(Math.PI * k) * 1.8;
          p.hx = 0; p.hz = 1; p.walking = true;
          if (k >= 1) ph = 2;
        } else if (ph === 2) {
          p.y = -1;
          if (walkTo(dx + 9, W + 12, dt, 5)) { ph = 3; t0 = t; setDoor(doors[LAST], false); p.hx = 1; p.hz = 0.15; }
        } else {
          const k = t - t0;
          p.y = -1 + (k < 1.05 ? Math.abs(Math.sin(k * 6)) * 1.3 : 0);      // radostné poskočení
          if (k > 1.4) { sfx.ding(); return true; }
        }
        return false;
      },
    };
  })();
  const openFinal = (p) => {
    final = true;
    finalSign.visible = true;
    doors.forEach((d, i) => setDoor(d, i === LAST, p));
    platFloor.y0 = -1; platFloor.y1 = 0;
    L.goal([DOORS[LAST], -0.5, W + 1.6, DOORS[LAST] + DW, 12, W + 14], exitScene);
  };
  finalSign.visible = false;
  L.tick((dt, { p, hurt, toast, sfx, G }) => {
    if (G.state !== 'play') return;
    t += dt;
    const want = p.x > X1 - 34;
    let a = 0;
    if (phase === 'cruise') {
      v = VMAX;
      if (t > TT.cruise || want) {
        phase = 'brake'; t = 0;
        plat.visible = true; plat.position.x = VMAX * TT.brake / 2;
        finalSign.visible = want;
        toast(want ? 'Příští zastávka: Vysočanská' : 'Brzdíme! Drž se!', 1300);
      }
    } else if (phase === 'brake') {
      a = 1;
      v = VMAX * Math.max(0, 1 - t / TT.brake);
      if (want) finalSign.visible = true;
      if (t >= TT.brake) {
        phase = 'stop'; t = 0; v = 0; plat.position.x = 0;
        sfx.ding();
        if (want) openFinal(p); else doors.forEach((d, i) => setDoor(d, i < LAST, p));
      }
    } else if (phase === 'stop') {
      if (!final && want) openFinal(p);
      if (!final && t > TT.stop) { phase = 'go'; t = 0; doors.forEach((d) => setDoor(d, false, p)); toast('Rozjíždíme se!', 1000); }
    } else {
      a = -1;
      v = VMAX * Math.min(1, t / TT.go);
      if (t >= TT.go) { phase = 'cruise'; t = 0; plat.visible = false; }
    }
    if (phase !== 'stop') plat.position.x -= v * dt;
    for (const m of scen) { m.position.x -= v * dt; if (m.position.x < BACK) m.position.x += SPAN; }

    // brzdění a rozjezd vezou křečka po podlaze a houpou madly
    if (a && p.onGround) p.vx += a * PUSH * dt;
    lean += (a * 0.5 - lean) * Math.min(1, dt * 4);
    for (const s of straps) s.rotation.z = -lean;
    if (T) { T.lean = -lean; wires.position.x = (wires.position.x - v * dt) % 87.5; }

    // dveře se rozjíždějí do stran; ven se smí jen předními na Vysočanské
    animDoors(dt);
    for (const d of doors) {
      if (d.open && !final && p.z > W + 0.1 && p.x > d.d - 1 && p.x < d.d + DW + 1) {
        hurt();
        p.z = W - 2.5; p.vz = -7;
        if (G.time - warned > 2) { warned = G.time; toast('To ještě není naše zastávka!', 1400); }
      }
    }

    for (const b of bottles) {
      const target = a ? a * (hard ? 17 : 13) : Math.sin(G.time * 0.8 + b.i * 2) * 6;
      b.v += (target - b.v) * Math.min(1, dt * 2.5);
      b.x += b.v * dt;
      if (b.x < b.min) { b.x = b.min; b.v = Math.abs(b.v) * 0.5; }
      if (b.x > b.max) { b.x = b.max; b.v = -Math.abs(b.v) * 0.5; }
      b.g.position.x = b.x;
      b.g.rotation.z -= b.v * dt;
      if (p.y < 2 && Math.abs(p.x - b.x) < 1.4 && Math.abs(p.z - b.z) < 3.2) hurt();
    }

    for (const b of bags) {
      if (b.done) continue;
      if (b.t < 0) { if (p.x > b.x - 11 && p.x < b.x + 4) b.t = 0; continue; }
      b.t += dt;
      if (b.t < 0.7) b.g.rotation.x = Math.sin(b.t * 30) * 0.18;      // nejdřív se zakymácí
      else {
        const k = Math.min(1, (b.t - 0.7) / 0.45);
        b.y = 11.1 - (11.1 - 1.5) * k * k;
        b.z = b.side * (13.4 - 5.6 * k);
        b.g.position.set(b.x, b.y, b.z);
        b.g.rotation.x = b.side * k * 1.2;
        if (k < 1 && Math.abs(p.x - b.x) < 2.1 && Math.abs(p.z - b.z) < 1.6 && p.y + 0.8 > b.y - 1.5) hurt();
        if (k >= 1) b.done = true;
      }
    }
  });

  // ================= záchytné body a nápovědy
  L.zone(84, 0, 0, 12, 0);
  L.zone(176, 0, 0, 12, 0);
  L.zone(256, 0, 0, 12, 0);
  L.zone(344, 0, 0, 12, 0);
  L.zone(420, 0, 0, 12, 0);
  L.tip(0, -W, 40, W, 0, 'Jsi v tramvaji! Proběhni ji celou až dopředu k řidiči.');
  L.tip(40, -W, 112, W, 0, 'Když tramvaj brzdí, klouže to dopředu. Na zastávce nevybíhej ze dveří!');
  for (const [a, b] of ARTS) L.tip(a - 6, -W, b + 6, W, 0, 'Kloub tramvaje je úzký. Pozor na nohy!');
  L.tip(180, -W, 240, W, 0, 'Pod sedačkami jsou drobky a je tam bezpečno.');
  L.tip(X1 - 36, -W, X1, W + 2, 0, 'Počkej u předních dveří. Na Vysočanské se otevřou.');
}
