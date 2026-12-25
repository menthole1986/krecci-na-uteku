// Level 5 (poslední): křeček visí na laně za tátovou zelenou Mazdou a jede domů.
// Trasa je cesta tramvaje opačně: Kolbenova na západ, Freyova na jih, Poděbradská na východ, sídlištěm domů.
// Auto jede samo. Hráč se na laně houpe doleva a doprava a skáče. Souřadnice: x na východ, z na jih.
import { makeKit } from './kit.js';

export function buildWorld5(L) {
  const { THREE, M, hard } = L;
  const K = makeKit(L);
  const { deco, pad, bush, label, rnd, house, fence, carMesh, hatchback, nextColor, tree } = K;
  const GRASS = 0x86c97a, ROAD = 0x5d6168, BRICK = 0xb07f68, CREAM = 0xe8d9c4;

  // ================= trasa: lomená čára se zaoblenými rohy, převzorkovaná po půl jednotce
  const WP = [[0, 0], [-200, 0], [-200, 460], [220, 460], [220, 376]];
  const RAD = 26, STEP = 0.5, HALF = 11;
  const dirs = WP.slice(1).map(([x, z], i) => { const dx = x - WP[i][0], dz = z - WP[i][1], d = Math.hypot(dx, dz); return [dx / d, dz / d]; });
  const raw = [], segRaw = [];
  for (let i = 0; i < dirs.length; i++) {
    const [dx, dz] = dirs[i], last = i === dirs.length - 1;
    const a = i === 0 ? WP[0] : [WP[i][0] + dx * RAD, WP[i][1] + dz * RAD];
    const b = last ? WP[i + 1] : [WP[i + 1][0] - dx * RAD, WP[i + 1][1] - dz * RAD];
    segRaw.push(raw.length);
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (let k = 0; k < n; k++) raw.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    if (last) { raw.push(b); break; }
    const c = WP[i + 1], e = [c[0] + dirs[i + 1][0] * RAD, c[1] + dirs[i + 1][1] * RAD];
    for (let k = 0; k < 28; k++) {
      const u = k / 28, q = 1 - u;
      raw.push([q * q * b[0] + 2 * q * u * c[0] + u * u * e[0], q * q * b[1] + 2 * q * u * c[1] + u * u * e[1]]);
    }
  }
  const cum = [0];
  for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const TOTAL = cum[cum.length - 1];
  const segS = segRaw.map((i) => cum[i]);          // kde na trase začíná rovný kus každé ulice
  const pts = [];
  for (let s = 0, j = 0; s <= TOTAL; s += STEP) {
    while (j < raw.length - 2 && cum[j + 1] < s) j++;
    const u = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    pts.push([raw[j][0] + (raw[j + 1][0] - raw[j][0]) * u, raw[j][1] + (raw[j + 1][1] - raw[j][1]) * u]);
  }
  // bod na trase: s je vzdálenost od začátku, off posun doprava od osy
  function at(s, off = 0) {
    const f = Math.min(pts.length - 1.001, Math.max(0, s / STEP)), i = Math.floor(f), u = f - i;
    const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 3)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const d = Math.hypot(tx, tz) || 1; tx /= d; tz /= d;
    return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u - tz * off, z: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u + tx * off, tx, tz };
  }
  const S = (seg, d) => segS[seg] + d;
  const yawOf = (q) => Math.atan2(-q.tx, -q.tz);     // natočení modelu, který má předek k -z

  L.sky(0xa9d4f2, 150, 330);
  L.clock(13 * 60);
  L.bounds(-20);
  L.tow();
  L.cam({ back: 2.3, pitch: 0.42 });
  L.block(-420, -1, -160, 420, 0, 640, GRASS, { cast: false });

  // ================= silnice, chodníky, čáry
  pad(-211, -HALF, 30, HALF, ROAD); pad(-211, -HALF, -189, 471, ROAD); pad(-211, 449, 231, 471, ROAD); pad(209, 358, 231, 471, ROAD);
  pad(-189, -16.5, 30, -HALF, BRICK, 0.045, 'tile'); pad(-189, HALF, 30, 16.5, BRICK, 0.045, 'tile');
  pad(-216.5, -16.5, -211, 476.5, BRICK, 0.045, 'tile'); pad(-189, 16.5, -183.5, 443.5, BRICK, 0.045, 'tile');
  pad(-189, 443.5, 209, 449, BRICK, 0.045, 'tile'); pad(-216.5, 471, 236.5, 476.5, BRICK, 0.045, 'tile');
  pad(203.5, 358, 209, 443.5, BRICK, 0.045, 'tile'); pad(231, 358, 236.5, 471, BRICK, 0.045, 'tile');
  pad(-216.5, -16.5, -189, -HALF, BRICK, 0.045, 'tile');
  for (let x = -170; x < 0; x += 12) pad(x, 2.9, x + 6, 3.3, 0xf4f4f0, 0.05);                 // dělicí čára vlevo od auta
  for (let z = 34; z < 430; z += 12) pad(-197.3, z, -196.9, z + 6, 0xf4f4f0, 0.05);
  for (let z = 400; z < 440; z += 12) pad(216.7, z, 217.1, z + 6, 0xf4f4f0, 0.05);
  // koleje na Poděbradské, v levé půlce silnice
  for (const z of [452.6, 454.1, 455.9, 457.4]) pad(-185, z, 205, z + 0.28, 0x3a3f45, 0.055);

  // ================= kulisy
  // škola za zády, odkud se vyjíždí
  house(24, -74, 80, -22, 40, 0xbcd0ec); house(40, -22, 62, -17, 50, 0xe0502f);
  // Kolbenova: domy na severu, park na jihu
  house(-178, -78, -96, -20, 46, CREAM, { far: true }); house(-90, -70, -10, -20, 52, 0xd9cfc0, { far: true });
  for (let i = 0; i < 16; i++) tree(-176 + rnd() * 168, 26 + rnd() * 90, 0.8 + rnd() * 0.5, rnd() < 0.5 ? 0x4f9d4a : 0x3f8f45);
  for (let i = 0; i < 8; i++) bush(-176 + rnd() * 168, 22 + rnd() * 90, 0.8 + rnd() * 0.5);
  house(-330, -80, -222, -22, 50, 0xd9cfc0, { far: true });
  // Fénix na rohu u metra Vysočanská
  {
    house(-330, 78, -221, 176, 62, 0xb5503c, { far: true });
    L.put(M.cyl(34, 66, 0x1f2a33), -256, 33, 44);
    for (const y of [14, 25, 36, 47, 58]) L.put(M.cyl(34.25, 3.4, 0x5fa39a), -256, y, 44, false);
    L.put(M.cyl(19, 16, 0xaab0b6), -256, 74, 44);
    label('Fénix', -221.4, 47, 44, 'w', { size: 6, color: '#e03131' });
    deco(-220.9, 34, 104, -220.5, 40, 122, 0xf2c230, { cast: false });
    label('BILLA', -220.4, 37, 113, 'w', { size: 3.2, color: '#c92a2a' });
    L.put(M.cyl(0.3, 16, 0x59626b), -181, 8, 34);
    label('M', -181, 17.5, 34, 'e', { size: 3.4, color: '#ffffff', bg: '#d6336c' });
    label('Vysočanská', -181, 13.6, 34, 'e', { size: 1.3, color: '#ffffff', bg: '#d6336c' });
    // přístřešek zastávky u parku
    for (const z of [52, 70]) L.put(M.cyl(0.3, 10.4, 0x8c97a1), -178, 5.2, z);
    deco(-181, 10.4, 50, -173, 10.9, 72, 0x8c97a1);
    deco(-175.2, 0.6, 52, -174.9, 10, 70, 0, { mat: L.glass(0.25), cast: false });
  }
  // Freyova: domy po obou stranách, most přes Rokytku
  house(-330, 184, -222, 232, 44, 0xcfd3d6, { far: true });
  house(-176, 150, -96, 228, 48, CREAM, { far: true });
  pad(-330, 240, -211, 254, 0x4d9ad6, 0.03); pad(-189, 240, -60, 254, 0x4d9ad6, 0.03);
  for (const x of [-211.6, -189]) { deco(x, 0, 236, x + 0.6, 3.2, 258, 0x8c97a1); deco(x - 0.1, 3.2, 236, x + 0.7, 3.6, 258, 0x59626b); }
  for (const [x, z] of [[-240, 262], [-262, 236], [-170, 262], [-150, 234], [-120, 262]]) tree(x, z, 0.9);
  house(-330, 268, -222, 356, 56, 0xd9cfc0, { far: true }); house(-330, 364, -222, 440, 40, 0xb7c4cf, { far: true });
  house(-176, 268, -90, 330, 40, 0xd5e3ee, { far: true }); house(-176, 338, -100, 400, 52, CREAM, { far: true });
  house(-330, 484, -120, 560, 44, 0xcfd3d6, { far: true });
  // Poděbradská: podélné domy s podchodem na severu, zastávka, na jihu plot a stromy
  house(-150, 402, -40, 438, 50, 0xe8d9c4); house(-22, 402, 70, 438, 50, 0xe3c9a8); house(88, 402, 190, 438, 50, 0xd9cfc0);
  deco(-40, 12, 402, -22, 50, 438, 0xe8d9c4); deco(-40, 11, 401.8, -22, 12.4, 438.2, 0xb5392f);
  deco(70, 0, 404, 88, 50, 436, 0xcfc3ad);
  for (const x of [20, 44]) L.put(M.cyl(0.3, 10.4, 0x8c97a1), x, 5.2, 445);
  deco(16, 10.4, 443.6, 48, 10.9, 448.6, 0x8c97a1);
  label('Poděbradská', 32, 12.4, 446, 'n', { size: 1.5, color: '#ffffff', bg: '#c92a2a' });
  fence(-110, 480, 200, 480, 6);
  for (let x = -100; x < 200; x += 34) tree(x + rnd() * 10, 492 + rnd() * 20, 0.9 + rnd() * 0.4);
  house(-100, 520, 60, 580, 40, 0xd5e3ee, { far: true }); house(80, 520, 300, 580, 52, 0xcfd3d6, { far: true });
  // sídliště: tátův oranžový dům v dálce, vpravo sousední domy
  house(246, 380, 320, 444, 56, 0xd5e3ee); house(246, 236, 310, 330, 120, 0xe58a2b, { far: true }); house(296, 316, 312, 336, 132, 0xb5392f, { far: true });
  house(120, 280, 200, 344, 62, 0xf4f1ea, { far: true });
  for (const [x, z] of [[242, 350], [198, 352], [240, 458], [196, 440]]) tree(x, z, 0.9);
  deco(205, 0, 352, 236, 4, 355, 0x3f8f45);
  // dům Natálky a Terezky: bílý, nahoře červený, prosklené dveře k ulici
  house(166, 364, 203, 414, 50, 0xf4f1ea);
  deco(165.75, 37, 363.75, 203.25, 50.3, 414.25, 0xb4513e);
  deco(203, 0, 386.6, 203.35, 9.6, 395.4, 0x4a4f55);
  deco(203.3, 0.3, 387.2, 203.42, 9, 394.8, 0x15181c, { cast: false });
  deco(203, 9.9, 385.6, 206.5, 10.3, 396.4, 0x6c7680);
  deco(201.2, 4.2, 397, 203.5, 6.6, 399, 0xc92a2a);
  label('317', 203.6, 5.4, 398, 'w', { size: 1.1, color: '#ffffff' });
  label('Náš dům', 203.5, 11.8, 391, 'w', { size: 1.6, color: '#d6336c' });
  deco(203.5, 0, 387, 208.6, 0.12, 395, 0x2f3338, { cast: false });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xa9cbe0, roughness: 0.3, transparent: true, opacity: 0.7 });
  const leaves = [0, 1].map((i) => L.put(new THREE.Mesh(new THREE.BoxGeometry(0.2, 8.6, 3.8), doorMat), 203.55, 4.6, 389.1 + i * 3.8, false));

  // ================= Mazda, lano, semafory
  const car = L.put(hatchback(0x2f9e44), 0, 0, 0);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 6).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.9 }));
  L.raw(rope);
  const HITCH = 5.4, ROPE = hard ? 8 : 9, VMAX = hard ? 27 : 22;
  const stops = [{ s: S(0, 150), wait: 3 }, { s: S(1, 392), wait: 3 }, { s: TOTAL - 6, final: true }];
  for (const st of stops) {
    if (st.final) continue;
    const q = at(st.s + 7, HALF + 2.5);
    L.put(M.cyl(0.25, 13, 0x3a3f45), q.x, 6.5, q.z);
    L.put(M.box(1.3, 3.6, 1.3, 0x1d1f22), q.x, 11.6, q.z);
    st.red = L.put(M.sph(0.55, 0xff3b30), q.x - q.tx * 0.6, 12.5, q.z - q.tz * 0.6, false);
    st.green = L.put(M.sph(0.55, 0x2f9e44), q.x - q.tx * 0.6, 10.7, q.z - q.tz * 0.6, false);
    st.green.visible = false;
    const a = at(st.s + 5.5, -HALF), b = at(st.s + 5.5, HALF);           // stopčára
    pad(Math.min(a.x, b.x) - 0.25, Math.min(a.z, b.z) - 0.25, Math.max(a.x, b.x) + 0.25, Math.max(a.z, b.z) + 0.25, 0xf4f4f0, 0.055);
  }

  // ================= nástrahy na silnici
  const haz = [];
  const cone = (s, off) => {
    const q = at(s, off), g = new THREE.Group();
    const b = M.box(1.3, 0.14, 1.3, 0x26292d); b.position.y = 0.07; g.add(b);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.7, 12), new THREE.MeshStandardMaterial({ color: 0xf76707, roughness: 0.6 })); c.position.y = 0.95; c.castShadow = true; g.add(c);
    const w = M.cyl(0.36, 0.3, 0xf4f4f0); w.position.y = 0.95; g.add(w);
    L.put(g, q.x, 0, q.z);
    haz.push({ type: 'cone', s, off });
  };
  const cones = (s, offs, slant = 0) => offs.forEach((o, i) => cone(s + i * slant, o));
  // otevřený kanál: auto ho přejede mezi koly, křeček musí uhnout nebo přeskočit. Po stranách výstražné značky.
  const hole = (s, off = 0) => {
    const q = at(s, off);
    L.put(M.cyl(1.75, 0.05, 0x8f9194), q.x, 0.05, q.z, false);
    L.put(M.cyl(1.4, 0.06, 0x0b0c0d), q.x, 0.07, q.z, false);
    const lid = at(s + 1.5, off + 2.6); L.put(M.cyl(1.3, 0.2, 0x4a4f55), lid.x, 0.12, lid.z, false);
    for (const side of [-1, 1]) {
      const w = at(s, side * (HALF + 1.2));
      L.put(M.cyl(0.14, 9, 0x8c97a1), w.x, 4.5, w.z, false);
      const d = L.put(M.box(2.4, 2.4, 0.14, 0xf2c230), w.x, 9.6, w.z, false);
      d.rotation.set(0, yawOf(w), Math.PI / 4, 'YXZ');
      const e = L.put(M.box(0.3, 1.2, 0.2, 0x1d1f22), w.x - w.tx * 0.1, 9.75, w.z - w.tz * 0.1, false); e.rotation.y = yawOf(w);
    }
    haz.push({ type: 'hole', s, off });
  };
  const parkedCar = (s, off = 7.6) => {
    const q = at(s, off), m = L.put(carMesh(nextColor()), q.x, 0, q.z);
    m.rotation.y = yawOf(q);
    haz.push({ type: 'box', s, off, len: 5.4, wid: 2.5 });
  };
  // protijedoucí auto nebo tramvaj v levém pruhu; rozjede se, až se Mazda přiblíží
  const oncoming = (s0, kind = 'car') => {
    let mesh;
    if (kind === 'tram') {
      mesh = new THREE.Group();
      const add = (m, y, z = 0) => { m.position.set(0, y, z); mesh.add(m); };
      add(M.box(5, 3.4, 34, 0xc92a2a), 2.9); add(M.box(5.04, 2.6, 34, 0xf1e3c4), 5.9); add(M.box(5.1, 1.9, 31, 0x26323d), 5.9);
      add(M.box(4.6, 0.5, 33, 0x8c9399), 7.5); add(M.box(4.2, 1.2, 30, 0x1d1f22), 0.7);
      add(M.box(3.6, 1.6, 0.2, 0x26323d), 5.6, -17.05); add(M.box(1.4, 0.5, 0.2, 0xfff3b0), 2.2, -17.05);
    } else mesh = carMesh(nextColor());
    L.put(mesh, 0, -50, 0);
    haz.push({ type: 'move', s0, s: s0, off: kind === 'tram' ? -6 : -6.6, len: kind === 'tram' ? 17.4 : 5.4, wid: kind === 'tram' ? 2.9 : 2.5, speed: kind === 'tram' ? 11 : 14, mesh, on: false, end: kind === 'tram' ? segS[2] + 8 : 0 });
  };

  // Kolbenova
  cones(S(0, 62), [4, 5.6, 7.2, 8.6], 1.4);
  hole(S(0, 100));
  oncoming(S(0, 172));
  if (hard) cone(S(0, 124), -4.5);
  // Freyova
  parkedCar(S(1, 26)); parkedCar(S(1, 40));
  hole(S(1, 72));
  cones(S(1, 104), [-8.6, -7, -5.4, -3.8], 1.4);
  oncoming(S(1, 250));
  parkedCar(S(1, 150)); cones(S(1, 164), [3.6, 5.2]);
  hole(S(1, 196)); if (hard) hole(S(1, 206), 4);
  cones(S(1, 262), [8.6, 7, 5.4, 3.8], 1.4);
  hole(S(1, 298)); parkedCar(S(1, 304));
  oncoming(S(1, 400));
  cones(S(1, 340), [-3.4, -5, -6.6], 1.4);
  if (hard) { hole(S(1, 232), -3.5); cone(S(1, 356), 3.2); }
  // Poděbradská
  parkedCar(S(2, 28)); parkedCar(S(2, 44));
  oncoming(S(2, 210), 'tram');
  hole(S(2, 92));
  cones(S(2, 132), [8.6, 7, 5.4, 3.8], 1.4);
  hole(S(2, 176), 3.4); hole(S(2, 176), -3.4);
  oncoming(S(2, 350), 'tram');
  cones(S(2, 246), [3.4, 5, 6.6, 8.2]);
  hole(S(2, 290)); parkedCar(S(2, 318));
  if (hard) { hole(S(2, 226)); cone(S(2, 336), 2.8); }

  // semínka se vlní po silnici a vyhýbají se nástrahám; mrkve na třech místech
  for (let s = 34; s < TOTAL - 46; s += 6) {
    const off = Math.sin(s / 34) * 6.4;
    if (haz.some((h) => h.type !== 'move' && Math.abs(h.s - s) < 9 && Math.abs(h.off - off) < 3.4)) continue;
    if (stops.some((st) => !st.final && Math.abs(st.s - 14 - s) < 5)) continue;
    const q = at(s, off); L.seed(q.x, 1, q.z);
  }
  for (const [s, off] of [[S(1, 128), -2], [S(2, 70), 3], [S(2, 270), -1]]) { const q = at(s, off); L.carrot(q.x, 1, q.z); }

  // ================= jízda
  let s = 20, v = 0, off = 0, voff = 0, wait = 1.4, cpS = 20, stopI = 0, lastTh = null, told = 0, redo = false, ended = false;
  const start = at(s - HITCH - ROPE);
  L.spawn(start.x, 0, start.z, Math.atan2(start.tz, start.tx));
  const place = () => {
    const c = at(s);
    car.position.set(c.x, 0, c.z); car.rotation.y = yawOf(c);
    return c;
  };
  place();
  const dbg = { haz, total: TOTAL };          // pro zkoušení z konzole
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  L.tick((dt, { p, G, hurt, toast, sfx }) => {
    if (G.state !== 'play') return;
    if (redo) {                                  // po pádu zpátky k poslednímu semaforu
      redo = false; s = cpS; v = 0; off = 0; voff = 0; wait = 1.2; lastTh = null;
      for (const h of haz) if (h.type === 'move' && h.s0 > cpS) { h.on = false; h.s = h.s0; h.mesh.position.y = -50; }
    }
    told += dt;
    if (told > 2.2 && told - dt <= 2.2) toast('Drž se lana! Houpej se doleva a doprava, kanál přeskoč.', 3200);

    // auto: jede samo, na červené zastaví, na konci zaparkuje před domem
    const st = stops[stopI], dist = st.s - s;
    if (wait > 0) {
      wait -= dt;
      if (wait <= 0 && st.red && dist < 1) { st.red.visible = false; st.green.visible = true; stopI++; sfx.ding(); }
    } else {
      const want = Math.min(VMAX, Math.sqrt(2 * 13 * Math.max(0, dist)) + 0.5);
      v += Math.max(-34 * dt, Math.min(9 * dt, want - v));
      s += v * dt;
      if (dist < 0.4) {
        v = 0;
        if (st.final) ended = true;
        else { wait = st.wait; cpS = st.s; toast('Červená. Chvilka na nadechnutí.', 1800); }
      }
    }
    const c = place();

    // křeček na konci lana
    const side = G.towSide || 0;
    voff += (side * 14 - (side ? 0 : off * 0.8) - voff) * Math.min(1, dt * 7);   // bez řízení se lano pomalu srovná za auto
    const sp = Math.max(0, s - HITCH - ROPE), q0 = at(sp);
    const th = Math.atan2(q0.tz, q0.tx);
    if (lastTh !== null) off -= wrap(th - lastTh) * (hard ? 4.6 : 3.2);       // v zatáčce to táhne ven
    lastTh = th;
    off += voff * dt;
    if (Math.abs(off) > 8.8) { off = Math.sign(off) * 8.8; voff = 0; }
    dbg.s = s; dbg.sp = sp; dbg.off = off; dbg.v = v; G.l5 = dbg;
    const q = at(sp, off);
    p.x = q.x; p.z = q.z; p.vx = p.vz = 0; p.hx = q.tx; p.hz = q.tz;
    p.walking = v > 1.5;
    G.cam.yaw += wrap(th - G.cam.yaw) * Math.min(1, dt * 4);

    const hx = c.x - c.tx * HITCH, hz = c.z - c.tz * HITCH, hy = 1.3, py = p.y + 0.55;
    const len = Math.hypot(p.x - hx, py - hy, p.z - hz);
    rope.position.set((hx + p.x) / 2, (hy + py) / 2, (hz + p.z) / 2);
    rope.lookAt(p.x, py, p.z); rope.scale.set(1, 1, len);

    // nástrahy
    for (const h of haz) {
      if (h.type === 'move') {
        if (!h.on && s > h.s0 - 175 && s < h.s0) { h.on = true; h.s = h.s0; }
        if (!h.on) continue;
        h.s -= h.speed * dt;
        if (h.s < sp - 40 || h.s < h.end) { h.on = false; h.mesh.position.y = -50; continue; }
        const m = at(h.s, h.off);
        h.mesh.position.set(m.x, 0, m.z); h.mesh.rotation.y = yawOf(m) + Math.PI;
      }
      const ds = Math.abs(h.s - sp), dof = Math.abs(h.off - off);
      const hit = h.type === 'cone' ? ds < 0.95 && dof < 1.05 && p.y < 1.5
        : h.type === 'hole' ? ds < 1.25 && dof < 1.45 && p.y < 0.25
        : ds < h.len + 0.5 && dof < h.wid + 0.5 && p.y < 4;
      if (hit) { hurt(); if (G.state === 'dead') redo = true; }
    }

    if (ended && !G.finishBox) L.goal([p.x - 14, -1, p.z - 14, p.x + 14, 12, p.z + 14], homeScene);
  });

  // ================= konec: holky jsou doma
  function girl(h, hair, curly, top) {
    const g = new THREE.Group(), k = h / 8;
    const add = (m, x, y, z) => { m.position.set(x * k, y * k, z * k); m.scale.multiplyScalar(k); g.add(m); return m; };
    for (const x of [-0.55, 0.55]) add(M.box(0.8, 3, 0.9, 0x34506e), x, 1.5, 0);
    add(M.box(2.3, 2.8, 1.4, top), 0, 4.4, 0);
    g.userData.arms = [-1, 1].map((sx) => { const a = new THREE.Group(); const m = M.box(0.6, 2.4, 0.7, top); m.position.y = -1.1; a.add(m); a.position.set(sx * 1.45 * k, 5.6 * k, 0); a.scale.setScalar(k); g.add(a); return a; });
    add(M.sph(1.1, 0xf3cdb0), 0, 6.9, 0);
    for (const x of [-0.42, 0.42]) add(M.sph(0.13, 0x26201c), x, 7, 1.02);
    add(M.box(0.5, 0.1, 0.1, 0xc2255c), 0, 6.5, 1.06);
    if (curly) {
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; add(M.sph(0.5, hair), Math.cos(a) * 1.05, 7.2 + Math.sin(i * 2.4) * 0.5, Math.sin(a) * 1.0 - 0.15); }
      add(M.sph(1.05, hair, 1.05, 0.7, 1.05), 0, 7.6, -0.1);
    } else {
      add(M.sph(1.16, hair, 1, 0.75, 1), 0, 7.35, -0.12);
      add(M.box(2.2, 3.6, 0.5, hair), 0, 5.6, -0.95);
      for (const x of [-1.05, 1.05]) add(M.box(0.3, 2.6, 0.9, hair), x, 6, -0.3);
    }
    g.rotation.y = Math.PI / 2; g.visible = false;
    return g;
  }
  const natalka = L.put(girl(8.4, 0xd9662b, false, 0x2b8a3e), 201, 0, 389.4);
  const terezka = L.put(girl(6.8, 0x2a1c14, true, 0xf2c230), 201, 0, 393);
  const hearts = [];
  for (let i = 0; i < 10; i++) { const m = L.put(M.sph(0.28, 0xff4f7b, 1, 1, 0.5), 0, -50, 0, false); hearts.push({ m, t0: 3.2 + i * 0.28, x: 207.5 + rnd() * 3.5, z: 389 + rnd() * 5 }); }
  let ph = 0, t0 = 0;
  const homeScene = {
    cam: [223, 3.6, 402, 206, 3.6, 390.5],
    begin({ p }) { p.walking = false; rope.visible = false; },
    step(dt, { p, G, t, walkTo, sfx, toast }) {
      if (ph === 0 && walkTo(210.5, 391.4, dt, 7)) { ph = 1; t0 = t; p.hx = -1; p.hz = 0; sfx.ding(); }
      if (ph === 0) return false;
      const u = t - t0;
      const k = Math.min(1, u / 0.5);
      leaves[0].position.z = 389.1 - k * 3.6; leaves[1].position.z = 392.9 + k * 3.6;
      const w = Math.min(1, Math.max(0, (u - 0.5) / 1.1));
      natalka.visible = terezka.visible = u > 0.45;
      natalka.position.x = 201 + w * 6.2; terezka.position.x = 201 + w * 6.6;
      const bob = w >= 1 ? Math.abs(Math.sin(u * 5)) * 0.25 : Math.abs(Math.sin(u * 12)) * 0.2;
      natalka.position.y = bob; terezka.position.y = w >= 1 ? Math.abs(Math.sin(u * 5 + 1)) * 0.3 : bob;
      if (ph === 1 && u > 1.5) { ph = 2; toast(G.kind === 'lili' ? '„Lili! Kde ses tu vzala?“' : '„Faflíku! Kde ses tu vzal?“', 2600); }
      if (ph >= 2) {
        const lift = Math.min(1, (u - 1.5) / 0.6);
        for (const g of [natalka, terezka]) g.userData.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * lift * 2.5; });
        p.y = Math.abs(Math.sin((u - 1.5) * 7)) * 1.1;
      }
      if (ph === 2 && u > 4.4) { ph = 3; toast('Konečně doma. A všichni spolu.', 2600); sfx.ding(); }
      for (const h of hearts) {
        const a = u - h.t0;
        if (a < 0 || a > 2.2) { h.m.position.y = -50; continue; }
        h.m.position.set(h.x + Math.sin(a * 4 + h.z) * 0.3, 1 + a * 2.6, h.z);
      }
      return u > 7.2;
    },
  };
}
