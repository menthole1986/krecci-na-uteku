// Levely 2 až 5 při pohledu z boku (2D). Křeček běží zleva doprava, x doprava, y nahoru, zem je y = 0.
// Kulisy stojí za dráhou (z záporné), dráha sama je z = 0. Příběh je stejný jako ve 3D verzi.
import { makeKit } from './kit.js';
import { HD } from './hdset.js';
import { grow, towbar, empty } from './hdcar.js';
import { flatFacade, pigeon, bench2 } from './hdlife.js';
import { bikeModel, schoolKid } from './hdpeople.js';
import { relative, heart, reunion } from './hdfamily.js';
import * as SND from './hdsound.js';

const SKY = 0xa9d4f2, GRASS = 0x86c97a, ROAD = 0x5d6168, BRICK = 0xb07f68, PAVE = 0xcdb184, COBBLE = 0xa8a39b, CREAM = 0xe8d9c4;

// Vloží do hotového levelu mezeru: všechno od x = cut dál se posune o add. Co končí přesně na cut, zůstane,
// co tam začíná, se posune; co mezeru překlene (zem, stěna), se natáhne. Do mezery se staví přes původní L.
function stretched(L, cut, add) {
  const m = (x) => (x >= cut ? x + add : x), me = (x) => (x > cut ? x + add : x);
  return {
    ...L, base: L, m, me,
    solid: (x0, y0, x1, y1, c, o) => L.solid(m(x0), y0, me(x1), y1, c, o),
    decor: (mesh, x, y, z, sh) => L.decor(mesh, m(x), y, z, sh),
    wall: (x0, x1, ...r) => L.wall(m(x0), me(x1), ...r),
    label: (t, x, ...r) => L.label(t, m(x), ...r),
    glow: (x, ...r) => L.glow(m(x), ...r),
    seed: (x, ...r) => L.seed(m(x), ...r),
    carrot: (x, ...r) => L.carrot(m(x), ...r),
    pickup: (type, mesh, x, ...r) => L.pickup(type, mesh, m(x), ...r),
    spider: (x, y, a, b, big) => L.spider(m(x), y, m(a), me(b), big),
    dangler: (x, ...r) => L.dangler(m(x), ...r),
    foot: (x, ...r) => L.foot(m(x), ...r),
    start: (x, y) => L.start(m(x), y),
    checkpoint: (x, y) => L.checkpoint(m(x), y),
    hint: (a, b, t) => L.hint(m(a), me(b), t),
    mover: (d) => L.mover(d.axis === 'x' ? { ...d, x: m(d.x), min: m(d.min), max: me(d.max) } : { ...d, x: m(d.x) }),
    goal: (box, scene) => L.goal([m(box[0]), box[1], box[2], me(box[3]), box[4], box[5]], scene),
  };
}

function tools(L) {
  const { THREE, M } = L;
  const K = makeKit(L);
  const base = L.base || L, mx = L.m || ((x) => x), mxe = L.me || mx;
  let seedNo = 7;
  const rnd = () => { seedNo = (seedNo * 16807) % 2147483647; return seedNo / 2147483647; };
  // kvádr bez kolize; kulisy se nezapisují mezi věci, které před křečkem průhlední
  const bx = (x0, y0, x1, y1, depth, color, z = 0, shadow = true) => { const a = mx(x0), b = mxe(x1); return base.decor(M.box(b - a, y1 - y0, depth, color), (a + b) / 2, (y0 + y1) / 2, z, shadow); };
  const outdoors = (back = 1.7, up = 4) => { L.sky(SKY, 90, 260); L.outdoor(); L.cam({ back, up }); };
  // zem: pruh, po kterém se běhá, a plocha dozadu i dopředu
  const ground = (x0, x1, color, tex, far = GRASS) => {
    L.solid(x0, -1, x1, 0, color, { d: 8, tex });
    bx(x0, -1.2, x1, -0.03, 110, far, -30, false);
  };
  const facade = (x0, x1, h, color, z = -10, win = 0x34495e) => {
    bx(x0, 0, x1, h, 3, color, z);
    const R = HD.pbr, n = Math.max(1, Math.floor((x1 - x0 - 3) / (R ? 9 : 7))), gap = (x1 - x0) / n, ww = R ? 2.16 : 1.8;
    for (let y = R ? 6.6 : 5; y + (R ? 6.4 : 5) < h; y += R ? 12 : 9) for (let i = 0; i < n; i++) bx(x0 + gap * i + gap / 2 - ww, y, x0 + gap * i + gap / 2 + ww, y + (R ? 5.94 : 4.4), 0.2, (i * 7 + y) % 5 === 0 ? 0xd9b24c : win, z + 1.56, false);
    if (HD.pbr) flatFacade((o) => base.raw(o), mx, mxe, x0, x1, h, color, z);
  };
  const tree = (x, z = -7, s = 1) => {
    if (HD.pbr) s *= 1.3;
    L.decor(M.cyl(0.5 * s, 5 * s, 0x7a5236), x, 2.5 * s, z);
    L.decor(M.sph(2.8 * s, 0x4f9d4a, 1, 1.1, 1), x, 6.6 * s, z);
    L.decor(M.sph(1.9 * s, 0x5fb558), x + 1.4 * s, 8.3 * s, z + 0.6);
    L.decor(M.sph(1.7 * s, 0x3f8f45), x - 1.5 * s, 7.4 * s, z - 0.5);
  };
  const bush = (x, z = -5, s = 1, color = 0x3f8f45) => L.decor(M.sph(1.3 * s, color, 1.2, 0.8, 1.1), x, 0.9 * s, z);
  const LH = HD.pbr ? 14 : 8, lamp = (x, z = -4.6) => { L.decor(M.cyl(0.14, LH, 0x3a3f45), x, LH / 2, z, false); L.decor(M.sph(HD.pbr ? 0.7 : 0.5, 0xfff3c4), x, LH + 0.2, z, false); };
  // lavička, na kterou se dá vyskočit
  const bench = (x) => {
    if (HD.pbr) { bench2(L, x); return; }
    L.solid(x, 0, x + 5, 1.5, 0x9a9790, { d: 2.2 });
    bx(x - 0.1, 1.5, x + 5.1, 1.72, 2.4, 0x7a4a2c);
    L.solid(x, 1.5, x + 5, 1.72, 0, { d: 2.2, hide: true });
  };
  const crate = (x, w = 2, h = 1.5, color = 0xc9a26b) => L.solid(x, 0, x + w, h, color, { d: 2 });
  // silnice napříč: auta jedou z dálky ke kameře a zpátky, křeček musí proběhnout v mezeře
  // velká auta: druhý pruh se uvolní přesně, když k němu křeček doběhne, takže na přechodu vzniká pravidelná mezera
  const wrap2 = (z) => -88 + ((((z + 88) % 112) + 112) % 112);
  const road = (x0, n = 2) => {
    ground(x0, x0 + 16, ROAD, null, ROAD);
    for (const z of [-3, -1, 1, 3]) bx(x0 + 1.5, 0, x0 + 14.5, 0.03, 1.1, 0xf4f4f0, z, false);
    bx(x0 + 7.9, -0.02, x0 + 8.1, 0.02, 60, 0xf4f4f0, -36, false);
    const R = HD.pbr;   // skutečně velká auta: vozovka je o dvě jednotky širší na každou stranu
    if (R) { const c = mx(x0) + 8, slab = (w, h, d, x, y, z, col) => base.decor(M.box(w, h, d, col), x, y, z, false); slab(20, 0.042, 100, c, -0.009, -32, ROAD); for (const z of [-3, -1, 1, 3]) for (const x of [c - 7.95, c + 7.95]) slab(2.9, 0.03, 1.1, x, 0.015, z, 0xf4f4f0); }
    [[x0 + (R ? 3.2 : 4.2), 1], [x0 + (R ? 12.8 : 11.8), -1]].forEach(([x, dir], lane) => {
      for (let i = 0; i < n; i++) {
        const mesh = L.decor(K.carMesh(K.nextColor()), x, 0, 0);
        if (dir > 0) mesh.rotation.y = Math.PI;
        const mats = [];
        mesh.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; mats.push(o.material); } });
        const m = L.mover({ mesh, x, y: 0, z: R ? wrap2(lane ? -11.6 + 1.39 * 5.5 * L.speed + (112 / n) * i : 11.6 + (112 / n) * i) : -70 + (86 * (i + lane * 0.5 + rnd() * 0.2)) / n, axis: 'z', min: R ? -88 : -70, max: R ? 24 : 16, speed: dir * 5.5 * L.speed, w: R ? 9 : 4.2, h: R ? 8.4 : 4, d: R ? 22 : 10.2 });
        cars.push({ m, mats });
      }
    });
  };
  // auto, které dojede ke kameře, zprůhlední a zmizí, aby nezakrylo obraz
  const cars = [];
  L.tick(() => { for (const c of cars) { const z = c.m.z, o = HD.pbr ? (z < 4 ? 1 : z < 14 ? 1 - (z - 4) * 0.065 : Math.max(0, (22 - z) / 8 * 0.35)) : Math.max(0, Math.min(1, (15 - z) / 8)); for (const mt of c.mats) mt.opacity = o; c.m.mesh.visible = o > 0.02; } });
  // věc, která se kutálí po zemi proti křečkovi a dá se přeskočit
  const roller = (mesh, x0, x1, speed, w = 1.1, h = 0.9) => {
    L.decor(mesh, x1, 0, 0);
    return L.mover({ mesh, x: x0 + (x1 - x0) * rnd(), y: 0, z: 0, axis: 'x', min: x0, max: x1, speed: -speed, w, h, d: 0.9 });
  };
  const kid = () => {
    const g = new THREE.Group();
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const coat = [0x2f6fb5, 0xd9382c, 0x2b8a3e, 0xf2c230, 0x7a4fa3, 0x1f6f78, 0xe8590c][Math.floor(rnd() * 7)];
    g.userData.legs = [-0.5, 0.5].map((x) => { const leg = new THREE.Group(); const m = M.box(0.7, 2.2, 0.8, 0x34506e); m.position.y = -1.1; leg.add(m); leg.position.set(x, 2.2, 0); g.add(leg); return leg; });
    add(M.box(2.1, 2.4, 1.3, coat), 0, 3.4, 0);
    add(M.sph(0.95, [0xf0c8a0, 0xe0ac7e, 0xc68e63][Math.floor(rnd() * 3)]), 0, 5.4, 0);
    add(M.sph(1, [0xd8b25a, 0x6b4a2e, 0x26201c, 0x8a6a45][Math.floor(rnd() * 4)], 1, 0.7, 1), 0, 5.75, -0.15);
    add(M.box(1.6, 1.9, 0.8, [0xc2255c, 0x2f5fd0, 0x3a3f45, 0x2b8a3e][Math.floor(rnd() * 4)]), 0, 3.5, -1.05);
    g.visible = false;
    return g;
  };
  // tramvaj z boku; dveře jsou na straně ke kameře
  const tram = (x, z = -4.3) => {
    const g = new THREE.Group();
    const add = (m, px, y, pz = 0) => { m.position.set(px, y, pz); g.add(m); return m; };
    add(M.box(42, 3.6, 4.4, 0xc92a2a), 0, 2.9); add(M.box(42.04, 3.2, 4.4, 0xf1e3c4), 0, 6.3); add(M.box(41.5, 2.2, 4.46, 0x26323d), 0, 6.4);
    add(M.box(41, 0.6, 4.2, 0x8c9399), 0, 8.2); add(M.box(38, 1.1, 3.8, 0x1d1f22), 0, 0.6);
    add(M.box(0.3, 3, 0.3, 0x3a3f45), 4, 10); add(M.box(7, 0.2, 0.2, 0x3a3f45), 4, 11.5);
    g.userData.doors = [-13, 0, 13].map((dx) => {
      add(M.box(3.4, 6.2, 0.1, 0x15181c), dx, 4.3, 2.21);
      return [-0.85, 0.85].map((o) => add(M.box(1.7, 6.2, 0.16, 0xe9b824), dx + o, 4.3, 2.3));
    });
    if (HD.pbr) { g.scale.set(1.15, 1.6, 1.4); for (const q of g.children) q.userData.bevel = 0.22; z -= 0.9; }   // dveřmi projde dospělý
    return L.decor(g, x, 0, z);
  };
  return { ...K, K, rnd, bx, outdoors, ground, facade, tree, bush, lamp, bench, crate, road, roller, kid, tram };
}

// ======================================================================= Level 2: Sídliště
export function buildSide2(L0) {
  const L = stretched(L0, 180, 200);                         // mezi náměstíčko a hřiště je vložený trávník, přechod a parkoviště
  const { M, hard, touch } = L;
  const T = tools(L), N = tools(L0), { bx, ground, facade, tree, bush, lamp, bench, crate, road, roller } = T;
  T.outdoors();
  L.bounds(-14);
  L.start(4, 0);

  ground(-12, 60, PAVE, 'tile');
  road(60);
  ground(76, 180, BRICK, 'tile');
  ground(180, 232, 0xc8b79a, 'tile');
  ground(232, 262, 0x9a9da1, 'tile');
  road(262);
  ground(278, 350, COBBLE, 'tile');
  L.solid(-13, 0, -12, 30, 0xf4f1ea, { d: 8 });
  L.solid(350, 0, 351, 30, 0xcfd3d6, { d: 8, hide: true });

  // dům holek: bílá fasáda, nahoře červená, prosklené dveře
  facade(-12, 36, 46, 0xf4f1ea); bx(-12.2, 36, 36.2, 46.3, 3.2, 0xb4513e, -10);
  const DH = HD.pbr ? 11.6 : 9.6;
  bx(0, 0, 8, DH, 0.3, 0x4a4f55, -8.35); bx(0.6, 0.3, 7.4, DH - 0.6, 0.2, 0xa9cbe0, -8.2, false); bx(3.9, 0.3, 4.1, DH - 0.6, 0.24, 0x4a4f55, -8.18, false);
  L.label('Náš dům', 4, DH + 1.8, -8.2, { size: 1.5, color: '#d6336c' });
  bx(9.5, 4.2, 12, 6.6, 0.3, 0xc92a2a, -8.3); L.label('317', 10.75, 5.4, -8.1, { size: 1.1, color: '#ffffff' });
  for (const x of [40, 48, HD.pbr ? 54 : 56]) tree(x, -8, 0.9 + (x % 3) * 0.1);
  for (const x of [14, 20, 26, 32]) bush(x, -5.5, 0.9, 0x2f7a3a);
  for (const x of [12, 30, 50]) lamp(x);
  // za silnicí: náměstíčko s červenou sochou
  facade(80, 122, 52, 0xd5e3ee, -18); facade(146, 178, 44, CREAM, -16);
  {
    const R = 0xc2332d;
    const col = L.decor(M.box(1.6, 15, 1.6, R), 132, 7.2, -8); col.rotation.z = -0.22;
    const a = L.decor(M.box(11, 1.1, 1.1, R), 132.5, 11, -8); a.rotation.z = 0.5;
    const b = L.decor(M.box(9, 1, 1, R), 131, 8.2, -7.4); b.rotation.z = -0.7;
    const c = L.decor(M.box(1, 1, 8, R), 133.4, 12.6, -8); c.rotation.x = 0.4;
    bx(128.5, 0, 136, 0.4, 5, 0x8f9194, -8);
  }
  for (const [x, s] of [[122, 1.1], [141, 0.8], [144, 1.3]]) L.decor(M.sph(s, 0x8f9194, 1.25, 0.75, 1), x, s * 0.55, -6);
  for (const x of [92, 108, 160]) tree(x, -9);
  for (const x of [86, 116, 150, 172]) lamp(x);
  // hřiště za plotem
  bx(182, -0.02, 230, 0.02, 26, 0x4c9a5d, -20, false);
  for (let x = 182; x <= 230; x += 6) L.decor(M.cyl(0.16, 7, 0x59626b), x, 3.5, -6.5, false);
  bx(182, 6.8, 230, 7, 0.2, 0x59626b, -6.5, false);
  for (let y = 1; y < 7; y += 1.2) bx(182, y, 230, y + 0.06, 0.06, 0x9aa4ad, -6.5, false);
  for (const x of [200, 212]) L.decor(M.cyl(0.12, 4.4, 0xf4f4f0), x, 2.2, -18, false);
  bx(200, 4.3, 212, 4.5, 0.2, 0xf4f4f0, -18, false);
  facade(184, 228, 60, 0xe58a2b, -40);                      // tátův oranžový dům v dálce
  // podchod pod podélnými domy
  const PX = HD.pbr ? 258 : 268, PE = HD.pbr ? 258 : 262, PY = HD.pbr ? 12 : 9;   // podchod končí před širší silnicí
  bx(226, PY, PX, 52, 8, 0xe3c9a8, -8); bx(226, PY - 0.6, PX, PY, 8.4, 0xb5392f, -8);
  bx(232, 0, PE, PY, 0.4, 0x4a4540, -4.4, false);
  bx(232, PY - 0.4, PE, PY, 8, 0x6c6258, 0);
  for (const x of [232, PE - 1]) bx(x, 0, x + 1, PY, 1, 0xcfc3ad, -3.5);
  for (const x of HD.pbr ? [239, 251] : [240, 254]) { bx(x - 1, PY - 0.7, x + 1, PY - 0.4, 0.8, 0xfff3c4, -2, false); L.glow(x, 6.5, 7, 0xffd9a0, -4.1); }
  // zastávka a tramvaj
  facade(286, 350, 40, 0xcfd3d6, -22);
  const SH = HD.pbr ? 12 : 7.6;
  for (const x of [282, 292]) L.decor(M.cyl(0.2, SH, 0x8c97a1), x, SH / 2, -3, false);
  bx(280, SH, 294, SH + 0.4, 3, 0x8c97a1, -3); bx(282, 0.6, 292, SH - 0.4, 0.1, 0xbfe3f2, -3.9, false);
  L.label('Poděbradská', 287, SH + 1.6, -2.6, { size: 1, color: '#ffffff', bg: '#c92a2a' });
  const tram = T.tram(320);

  // nástrahy
  (hard ? [20, 33, 46] : [24, 44]).forEach((x, i) => L.foot(x, 0, i * 0.37));
  bench(84); crate(98, 2, 1.5);
  L.spider(110, 0, 102, 126);
  bench(138);
  L.spider(160, 0, 146, 176, hard);
  crate(170, 2.2, 1.7, 0x6b5a4a);
  const ball = () => { const m = M.sph(0.55, 0xf4f4f0); m.position.y = 0.55; const g = new L.THREE.Group(); g.add(m); return g; };
  roller(ball(), 184, 230, hard ? 7 : 5);
  if (hard) roller(ball(), 184, 230, 9);
  L.foot(247, 0, 0.5);
  if (hard) L.dangler(240, 8.6, 2.6);
  bench(282);

  for (let x = 12; x < 58; x += 4) L.seed(x, 1);
  for (const x of [85, 86.5, 88]) L.seed(x, 2.7);
  for (let x = 102; x < 134; x += 4) L.seed(x, 1);
  for (const x of [139, 140.5, 142]) L.seed(x, 2.7);
  L.carrot(171, 3);
  for (let x = 186; x < 228; x += 5) L.seed(x, x % 2 ? 1 : 2.6);
  for (let x = 236; x < 260; x += 4) L.seed(x, 1);
  for (let x = 296; x < 314; x += 4) L.seed(x, 1);
  L.carrot(284.5, 2.8);
  [56, 78, 180, 232, 280].forEach((x) => L.checkpoint(x, 0));
  L.hint(2, 14, touch ? 'Páčkou běž doprava, tlačítkem ↟ skoč. Tramvaj je až na konci sídliště.' : 'Šipkami běž doprava, mezerníkem skoč. Tramvaj je až na konci sídliště.');
  L.hint(50, 60, 'Silnice! Auta jedou z dálky k tobě. Počkej na mezeru a proběhni.');
  L.hint(180, 190, 'Z hřiště se kutálí míč. Přeskoč ho.');
  L.hint(232, 240, 'Podchod pod domy. Za ním je už zastávka.');
  L.hint(296, 312, 'Tramvaj! Rychle ke dveřím.');

  // ---- vložený kus (x 180 až 380): trávník se sakurami a jezírkem, druhý přechod, parkoviště a popelnice
  {
    N.ground(180, 230, 0xd8c8a8, 'tile');
    N.road(230);
    N.ground(246, 380, 0x7d8288, null, 0x7d8288);
    N.facade(182, 228, 40, CREAM, -22); N.facade(250, 322, 48, 0xd5e3ee, -20); N.facade(330, 378, 42, 0xe8d9c4, -18);
    const sakura = (x, z = -8, k = 1) => {
      L0.decor(M.cyl(0.45 * k, 4.6 * k, 0x6b4a3a), x, 2.3 * k, z);
      L0.decor(M.sph(2.7 * k, 0xf7b6d2, 1, 1, 1), x, 6.2 * k, z); L0.decor(M.sph(1.9 * k, 0xfbd0e2), x + 1.5 * k, 7.6 * k, z + 0.5); L0.decor(M.sph(1.7 * k, 0xf29cc0), x - 1.5 * k, 7 * k, z - 0.4);
    };
    for (const [x, k] of [[186, 1], [199, 1.15], [213, 0.9], [HD.pbr ? 222.5 : 226, 1.05]]) sakura(x, -8, k);
    L0.decor(M.cyl(5.5, 0.06, 0x6fb2e0, 1.7), 206, 0.04, -11, false); L0.decor(M.cyl(5.9, 0.04, 0x9a9790, 1.7), 206, 0.02, -11, false);
    for (const x of [184, 208, HD.pbr ? 226 : 228]) N.lamp(x);
    N.bench(190); N.bench(218);
    L0.spider(204, 0, 197, 215);
    (hard ? [200, 226] : [226]).forEach((x, i) => L0.foot(x, 0, 0.2 + i * 0.4));
    for (const x of [191, 192.5, 194, 219, 220.5, 222]) L0.seed(x, 2.7);
    for (let x = 198; x < 216; x += 4) L0.seed(x, 1);
    // parkoviště: auta stojí vzadu, vpředu bedny a popelnice
    for (const x of HD.pbr ? [270, 308, 346] : [258, 272, 300, 314, 352]) { const c = L0.decor(empty(N.carMesh(N.nextColor())), x, 0, HD.pbr ? -9.6 : -7); c.rotation.y = Math.PI / 2; }
    if (HD.pbr) for (const x of [256, 284, 294, 322, 332, 360]) N.bx(x, 0, x + 0.4, 0.03, 10, 0xf4f4f0, -9.6, false);
    else for (let x = 251; x < 330; x += 14) N.bx(x, 0, x + 0.3, 0.03, 7, 0xf4f4f0, -7, false);
    for (const x of [250, 290, 326, 366]) N.lamp(x);
    N.crate(262, 2, 1.5); N.crate(280, 2, 1.5); N.crate(282, 2.4, 3, 0x6b5a4a);
    if (!hard) L0.carrot(283.2, 4.3);
    L0.spider(298, 0, 288, 312, hard);
    (hard ? [270, 306, 322] : [270, 322]).forEach((x, i) => L0.foot(x, 0, 0.1 + i * 0.33));
    [[340, 0xf2c230, 1.8], [342.2, 0x2f6fb5, 2.3], [344.4, 0x2b8a3e, 1.8]].forEach(([x, c, h]) => { N.crate(x, 2.2, h, c); N.bx(x - 0.05, h, x + 2.25, h + 0.2, 2.2, 0x3a3f45); });
    L0.spider(360, 0, 350, 372);
    if (hard) L0.foot(372, 0, 0.6);
    for (let x = 248; x < 378; x += 4) if (!(x > 260 && x < 266) && !(x > 278 && x < 286) && !(x > 338 && x < 348)) L0.seed(x, 1);
    for (const x of [341, 343.2, 345.4]) L0.seed(x, 3.6);
    [182, 228, 248, 292, 334].forEach((x) => L0.checkpoint(x, 0));
    L0.hint(182, 194, 'Trávník se sakurami. Na lavičkách leží semínka.');
    L0.hint(220, 230, 'Další silnice. Zase počkej na mezeru mezi auty.');
    L0.hint(248, 260, 'Parkoviště. Po bednách se dá vyskákat nahoru.');
  }

  // nástup: dveře se rozjedou, křeček skočí dovnitř a tramvaj odjede
  let ph = 0, t0 = 0;
  const TX = L.m(320);
  const door = tram.userData.doors[1];
  L.goal([316, -1, -5, 324, 9, 5], {
    step(dt, { p, t, walkTo, sfx }) {
      if (ph === 0 && walkTo(TX, -0.9, dt, 6)) { ph = 1; t0 = t; }
      if (ph === 1) {
        const k = Math.min(1, (t - t0) / 0.45);
        door[0].position.x = -0.85 - k * 1.6; door[1].position.x = 0.85 + k * 1.6;
        if (k >= 1) { ph = 2; t0 = t; }
      }
      if (ph === 2) {
        const k = Math.min(1, (t - t0) / 0.4);
        p.z = -0.9 - k * 2.4; p.y = Math.sin(k * Math.PI) * 1.2 + k * 1.2;
        if (k >= 1) { ph = 3; t0 = t; p.hidden = true; }
      }
      if (ph === 3) {
        const k = Math.min(1, (t - t0) / 0.45);
        door[0].position.x = -2.45 + k * 1.6; door[1].position.x = 2.45 - k * 1.6;
        if (k >= 1) { ph = 4; t0 = t; SND.once('prujezd', p, 0.7, 60, 7); sfx.ding(); }
      }
      if (ph === 4) { const u = t - t0; tram.position.x = TX + 7 * u * u; return u > 2.2; }
      return false;
    },
  });
}

// ======================================================================= Level 3: Tramvaj
export function buildSide3(L0) {
  const L = stretched(L0, 173, 172);                         // před poslední vůz jsou vložené dva další
  const { M, hard, touch } = L;
  const T = tools(L), N = tools(L0), { bx, crate, roller } = T;
  const END = 250;
  L.clock(8 * 60 + 10);
  L.bounds(-14);
  L.start(4, 0);
  L.sky(0x8fb7d6, 80, 260);
  L.cam({ back: 1.25, up: 2.2 });

  L.solid(0, -1, END, 0, 0x4a4f55, { d: 8 });
  L.solid(-1, 0, 0, 14, 0xc92a2a, { d: 8 });
  L.solid(END, 0, END + 1, 14, 0xc92a2a, { d: 8 });
  L.wall(0, END, 0, 13, 0xe9e4d8);
  bx(0, 0, END, 2.6, 0.2, 0xc92a2a, -3.9, false);
  bx(0, 12.4, END, 13.2, 8, 0xdfe3e6, 0);
  for (let x = 4; x < END - 12; x += 12) {
    if ((x > 70 && x < 90) || (x > 156 && x < 176)) continue;
    bx(x, 4.2, x + 8, 9.6, 0.16, 0xbfe3f2, -3.86, false); bx(x + 3.9, 4.2, x + 4.1, 9.6, 0.2, 0x8c9399, -3.82, false);
  }
  // klouby mezi vozy: tmavá harmonika
  for (const x of [76, 162]) { bx(x, 0, x + 10, 13, 0.3, 0x2b2f36, -3.8, false); for (let i = 1; i < 10; i += 2) bx(x + i, 0, x + i + 0.3, 13, 0.4, 0x15181c, -3.7, false); }
  // tyče a madla
  for (let x = 10; x < END - 8; x += 14) { L.decor(M.cyl(0.12, 12.4, 0xe9b824), x, 6.2, -2.4, false); }
  bx(2, 10.8, END - 14, 10.95, 0.15, 0xe9b824, -1.2, false);
  const straps = [];
  for (let x = 6; x < END - 16; x += 5) { const s = L.decor(M.box(0.12, 1.4, 0.12, 0x26292d), x, 10, -1.2, false); straps.push(s); }
  // kabina řidiče a přední dveře, kterými se vystupuje
  bx(238, 0, END, 12.4, 0.3, 0x8c9399, -3.7, false); bx(240, 4.6, 248, 9.6, 0.2, 0x26323d, -3.6, false);
  bx(226, 0, 234, 10.2, 0.2, 0x15181c, -3.85, false);
  const leaves = [228, 232].map((x) => bx(x - 2, 0.3, x + 2, 9.9, 0.2, 0xe9b824, -3.7, false));
  L.label('Vysočanská', 230, 11.4, -3.6, { size: 0.9, color: '#ffffff', bg: '#c92a2a' });

  // sedačky: dá se po nich skákat, na některých leží drobky a hamburger
  // sedačky stojí opěradlem ke stěně, takže se přes ně dá přeběhnout po sedáku
  const seat = (x) => {
    L.solid(x, 0, x + 3, 2, 0x2f6fb5, { d: 2.6 });
    bx(x, 2, x + 3, 4.8, 0.4, 0x255a94, -1.5);
    bx(x + 0.3, 0, x + 0.6, 2, 2.7, 0x8c9399, 0); bx(x + 2.4, 0, x + 2.7, 2, 2.7, 0x8c9399, 0);
  };
  for (const x of [16, 40, 60, 98, 122, 146, 184, 208]) { seat(x); seat(x + 6.5); }
  const burgerMesh = () => {
    const g = new L.THREE.Group();
    const add = (m, yy) => { m.position.y = yy; g.add(m); };
    add(M.cyl(0.42, 0.2, 0xd9a05b), -0.2); add(M.cyl(0.46, 0.14, 0x7a4a2c), 0); add(M.cyl(0.47, 0.06, 0x6ab04c), 0.1); add(M.sph(0.42, 0xe0a85e, 1, 0.55, 1), 0.2);
    return g;
  };
  const burger = (x, y) => L.pickup('carrot', burgerMesh(), x, y, 0);
  const burgerAt = (x, y) => L0.pickup('carrot', burgerMesh(), x, y, 0);
  burger(23, 3.2); burger(128.5, 3.2); if (!hard) burger(190.5, 3.2);
  crate(31, 2.4, 1.6, 0x7a4fa3); crate(110, 2, 1.4, 0x2b8a3e); crate(170, 2.6, 1.7, 0x6b4a2e);
  if (hard) { crate(54, 2, 1.5, 0xc92a2a); crate(200, 2, 1.5, 0x34506e); }

  (hard ? [12, 52, 81, 116, 140, 167, 198] : [52, 81, 140, 167]).forEach((x, i) => L.foot(x, 0, i * 0.31));
  const bottle = () => { const g = new L.THREE.Group(); const m = M.cyl(0.35, 1.1, 0x2b8a3e); m.rotation.z = Math.PI / 2; m.position.y = 0.36; g.add(m); g.userData.roll = m; return g; };
  const bottles = [roller(bottle(), 26, 74, hard ? 7 : 5, 1.1, 0.7), roller(bottle(), 92, 160, hard ? 8 : 5.5, 1.1, 0.7), roller(bottle(), 178, 224, hard ? 8 : 6, 1.1, 0.7)];
  L.tick((dt, { G }) => {
    for (const b of bottles) b.mesh.userData.roll.rotation.x -= dt * 9;
    straps.forEach((s, i) => { s.rotation.z = Math.sin(G.time * 2.2 + i) * 0.22; });
  });

  // ---- dva vložené vozy (x 173 až 345), každý 76 dlouhý a za ním kloub
  [173, 259].forEach((b, n) => {
    for (let x = b + 3; x < b + 70; x += 12) { N.bx(x, 4.2, x + 8, 9.6, 0.16, 0xbfe3f2, -3.86, false); N.bx(x + 3.9, 4.2, x + 4.1, 9.6, 0.2, 0x8c9399, -3.82, false); }
    N.bx(b + 76, 0, b + 86, 13, 0.3, 0x2b2f36, -3.8, false);
    for (let i = 1; i < 10; i += 2) N.bx(b + 76 + i, 0, b + 76 + i + 0.3, 13, 0.4, 0x15181c, -3.7, false);
    for (let x = b + 5; x < b + 76; x += 14) L0.decor(M.cyl(0.12, 12.4, 0xe9b824), x, 6.2, -2.4, false);
    for (let x = b + 2; x < b + 86; x += 5) straps.push(L0.decor(M.box(0.12, 1.4, 0.12, 0x26292d), x, 10, -1.2, false));
    const seats = n ? [b + 30, b + 56] : [b + 10, b + 34, b + 58];
    const seatN = (x) => {
      L0.solid(x, 0, x + 3, 2, n ? 0x2b8a3e : 0xd9480f, { d: 2.6 });
      N.bx(x, 2, x + 3, 4.8, 0.4, n ? 0x1f6a30 : 0xb23c0c, -1.5);
      N.bx(x + 0.3, 0, x + 0.6, 2, 2.7, 0x8c9399, 0); N.bx(x + 2.4, 0, x + 2.7, 2, 2.7, 0x8c9399, 0);
    };
    for (const x of seats) { seatN(x); seatN(x + 6.5); for (const dx of [1, 2.5, 7.5]) L0.seed(x + dx, 3); }
    const blocked = (x) => seats.some((sx) => x > sx - 2 && x < sx + 11);
    if (n) {
      // hromada kufrů, přes kterou se musí vyskákat
      N.crate(b + 10, 2.6, 1.7, 0x6b4a2e); N.crate(b + 12.6, 2.2, 3.1, 0x34506e); N.crate(b + 14.8, 2.4, 1.5, 0xf2c230);
      for (const x of [b + 11.3, b + 13.7, b + 16]) L0.seed(x, x === b + 13.7 ? 4.4 : 3);
      if (!hard) burgerAt(b + 13.7, 5.6);
    } else {
      N.crate(b + 24, 2.4, 1.6, 0x7a4fa3); N.crate(b + 50, 2, 1.5, 0x2b8a3e);
      burgerAt(b + 41.75, 3.2);
    }
    (n ? (hard ? [b + 4, b + 24, b + 48, b + 70] : [b + 24, b + 48, b + 70]) : (hard ? [b + 6, b + 30, b + 54, b + 72] : [b + 30, b + 72])).forEach((x, i) => L0.foot(x, 0, 0.15 + i * 0.29 + n * 0.2));
    bottles.push(N.roller(bottle(), b + 4, b + 74, (hard ? 8 : 5.5) + n, 1.1, 0.7));
    for (let x = b + 2; x < b + 86; x += 4) if (!blocked(x) && !(n ? x > b + 8 && x < b + 19 : (x > b + 22 && x < b + 28) || (x > b + 48 && x < b + 54))) L0.seed(x, 1);
    L0.checkpoint(b + 2, 0);
  });
  L0.hint(175, 189, 'Další vůz. Tramvaj je dlouhá, vydrž!');
  L0.hint(261, 275, 'Někdo tu nechal hromadu kufrů. Vyskákej přes ně.');

  for (let x = 8; x < 226; x += 4) {
    if ((x > 14 && x < 28) || (x > 96 && x < 134) || (x > 182 && x < 220) || (x > 38 && x < 72) || (x > 144 && x < 158)) continue;
    L.seed(x, 1);
  }
  for (const x of [17, 18.5, 41, 42.5, 47.5, 61, 67.5, 99, 100.5, 105.5, 123, 147, 153.5, 185, 186.5, 209, 215.5]) L.seed(x, 3);
  [2, 88, 174].forEach((x) => L.checkpoint(x, 0));
  L.hint(2, 12, touch ? 'Jsi v tramvaji. Proběhni všech pět vozů až dopředu k řidiči.' : 'Jsi v tramvaji. Proběhni všech pět vozů až dopředu k řidiči.');
  L.hint(22, 34, 'Po sedačkách se dá skákat. Pozor na nohy a kutálející se lahve.');
  L.hint(214, 226, 'Přední dveře! Tady holky vystupují.');

  let ph = 0, t0 = 0;
  const DX = L.m(230);
  L.goal([226, -1, -5, 236, 9, 5], {
    step(dt, { p, t, walkTo, sfx }) {
      if (ph === 0 && walkTo(DX, -1.2, dt, 6)) { ph = 1; t0 = t; sfx.ding(); }
      if (ph === 1) {
        const k = Math.min(1, (t - t0) / 0.5);
        leaves[0].position.x = DX - 2 - k * 3.6; leaves[1].position.x = DX + 2 + k * 3.6;
        if (k >= 1) { ph = 2; t0 = t; }
      }
      if (ph === 2) {
        const k = Math.min(1, (t - t0) / 0.5);
        p.z = -1.2 - k * 2.4; p.y = Math.sin(k * Math.PI) * 1.1;
        if (k >= 1) { p.hidden = true; return true; }
      }
      return false;
    },
  });
}

// ======================================================================= Level 4: Park a škola
export function buildSide4(L0) {
  const L = stretched(L0, 200, 160);                         // park je o kus delší: záhon, kašna a cyklista
  const { THREE, M, hard } = L;
  const T = tools(L), N = tools(L0), { bx, ground, facade, tree, bush, lamp, bench, road, roller, kid, rnd } = T;
  T.outdoors();
  L.clock(12 * 60 + 20);
  L.bounds(-14);
  L.start(4, 0);

  ground(-12, 70, COBBLE, 'tile');
  ground(70, 200, 0xcfc6b4, 'tile');
  road(200);
  ground(216, 236, BRICK, 'tile');
  ground(236, 400, 0xdccbab, 'tile');
  L.solid(-13, 0, -12, 30, 0, { d: 8, hide: true });

  // zastávka Vysočanská: označník, přístřešek s lavičkou, za silnicí Fénix
  bx(-40, -0.02, 76, 0.03, 26, ROAD, -34, false);
  for (const x of [1, 3]) L.decor(M.cyl(0.25, 12, 0xd9382c), x, 6, -4.4, false);
  bx(0.8, 9.4, 3.2, 11.6, 0.3, 0x2f6fb5, -4.3, false);
  L.label('Vysočanská', 2, 8.4, -4.1, { size: 0.7, color: '#1f2a44', bg: '#ffffff' });
  const SH = HD.pbr ? 12 : 8;
  for (const x of [9, 23]) L.decor(M.cyl(0.2, SH, 0x8c97a1), x, SH / 2, -3.6, false);
  bx(7, SH, 25, SH + 0.4, 3.4, 0x8c97a1, -3); bx(9, 0.6, 23, SH - 0.4, 0.1, 0xbfe3f2, -4.1, false);
  bench(13);
  L.decor(M.box(2.4, 2, 1.8, 0x2f5fd0), 21, 1, -3);
  {
    facade(-40, 4, 58, 0xb5503c, -58); facade(46, 110, 58, 0xb5503c, -58);
    L.decor(M.cyl(22, 62, 0x1f2a33), 25, 31, -62);
    for (const y of [14, 25, 36, 47, 56]) L.decor(M.cyl(22.2, 3, 0x5fa39a), 25, y, -62, false);
    L.decor(M.cyl(12, 14, 0xaab0b6), 25, 68, -62);
    L.label('Fénix', 25, 44, -39.6, { size: 6, color: '#e03131' });
    bx(60, 34, 74, 40, 0.3, 0xf2c230, -56.3, false); L.label('BILLA', 67, 37, -56.1, { size: 3, color: '#c92a2a' });
  }
  // vstup do metra se stánky
  for (const x of [34, 50, 66]) L.decor(M.cyl(0.3, 9, 0x8c97a1), x, 4.5, -5, false);
  for (let x = 33; x < 67; x += 5.6) { const a = L.decor(M.box(3.6, 0.2, 7, 0x9aa4ad), x + 1.4, 9.8, -7, false); a.rotation.z = 0.5; const b = L.decor(M.box(2.4, 0.2, 7, 0xbfe3f2), x + 4.2, 9.9, -7, false); b.rotation.z = -0.8; }
  for (const [x, c, t] of [[38, 0xf08c00, 'Pizza'], [54, 0xd9480f, 'Gyros']]) { bx(x, 0, x + 9, 6.4, 4, 0xe9e4d8, -8); bx(x - 0.2, 5, x + 9.2, 7, 4.2, c, -8); L.label(t, x + 4.5, 6, -5.8, { size: 1.2, color: '#ffffff' }); }
  L.decor(M.cyl(0.2, 11, 0x59626b), 30, 5.5, -4.6, false);
  L.label('M', 30, 11.6, -4.5, { size: 2.2, color: '#ffffff', bg: '#d6336c' });
  // park: zvonička, modrá plastika, stromy
  {
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) L.decor(M.cyl(0.2, 6, 0x7a5236), 84 + dx, 3, -7 + dz);
    const roof = L.decor(M.cyl(0.15, 2.4, 0x8b3a2e, 2.6), 84, 7.2, -7); roof.rotation.y = Math.PI / 4;
    L.decor(M.sph(0.7, 0xc9a23a), 84, 5, -7);
    const B = 0x2f6fd6;
    L.decor(M.cyl(0.8, 6.5, B, 1.1), 136, 3.3, -8); L.decor(M.sph(1.6, B, 1, 1.25, 0.8), 136, 7.6, -8); L.decor(M.sph(0.95, B), 136, 10.3, -8);
    const a1 = L.decor(M.cyl(0.36, 4.4, B), 138, 7.2, -8); a1.rotation.z = -0.9; const a2 = L.decor(M.cyl(0.36, 4.4, B), 134, 7.8, -8); a2.rotation.z = 0.6;
    L.decor(M.cyl(2.2, 0.6, 0x9a9790), 136, 0.3, -8);
  }
  for (let x = 74; x < (HD.pbr ? 187 : 198); x += 9) tree(x + rnd() * 4, -9 - rnd() * 16, 0.9 + rnd() * 0.5);
  for (let x = 78; x < 198; x += 13) bush(x + rnd() * 5, -5 - rnd() * 2, 0.8 + rnd() * 0.4);
  for (const x of [72, 100, 128, 156, 184]) lamp(x);
  facade(110, 200, 44, CREAM, -58); facade(240, 400, 46, 0xd9cfc0, -60);
  // škola Bumbálek: modrá budova, oranžová věž, nízký oranžový vchod
  facade(240, 282, 36, 0xbcd0ec, -9); facade(306, 344, 36, 0xbcd0ec, -9);
  facade(282, 306, 46, 0xe0502f, -8, 0x5a2416);
  bx(283, 0, 301, 11, 3, 0xe0502f, -5.6); bx(282.8, 0, 301.2, 1, 3.2, 0xe9e4d8, -5.6);
  bx(287, 0, 297, 8.6, 0.2, 0x26292d, -4.05, false);
  const leaves = [289.5, 294.5].map((x) => bx(x - 2.4, 0.3, x + 2.4, 8.3, 0.16, 0xa9cbe0, -3.95, false));
  const badge = L.decor(M.cyl(1.1, 0.2, 0xf4f4f0), 292, 9.7, -4.05, false); badge.rotation.x = Math.PI / 2;
  L.label('Základní škola', 292, 12.6, -6.3, { size: 1.2, color: '#ffffff' });
  for (const x of [246, 258, 270]) bush(x, -6.5, 1, 0x7a8f3a);
  tree(348, -8); lamp(240); lamp(HD.pbr ? 345 : 336);
  // tátova zelená Mazda s lanem, stojí kus za vchodem čumákem doprava
  const mazda = T.hatchback(0x2f9e44), MK = HD.pbr ? 1.9 : 1, AHEAD = HD.pbr ? grow(mazda, MK) : 0, tow = HD.pbr ? towbar(mazda, MK) : mazda;
  {
    const rope = M.cyl(0.12, 3.4, 0xd9c49a); rope.rotation.x = HD.pbr ? -1.25 : 1.25; rope.position.set(0, 0.75, 6.8); tow.add(rope);
    const knot = M.sph(0.28, 0xd9c49a); knot.position.set(0, 0.2, 8.4); tow.add(knot);
  }
  L.decor(mazda, 322 + AHEAD, 0, HD.pbr ? -2.4 : -1.6).rotation.y = -Math.PI / 2;

  // nástrahy
  (hard ? [30, 92, 116, 150, 178] : [92, 150]).forEach((x, i) => L.foot(x, 0, i * 0.37));
  bench(104); bench(162);
  L.spider(126, 0, 112, 144);
  L.spider(176, 0, 170, 196, hard);
  if (hard) L.spider(84, 0, 74, 90);
  const board = () => { const g = new THREE.Group(); const d = M.box(2.2, 0.16, 0.7, 0xd9480f); d.position.y = 0.5; g.add(d); for (const x of [-0.7, 0.7]) { const w = M.cyl(0.2, 0.8, 0x26292d); w.rotation.x = Math.PI / 2; w.position.set(x, 0.2, 0); g.add(w); } return g; };
  roller(board(), 112, 198, hard ? 9 : 6.5, 2, 0.7);
  if (hard) roller(board(), 40, 100, 8, 2, 0.7);
  // holubi: uletí, když se křeček přiblíží
  const flocks = [48, 146, 262, L.m(250)].map((fx) => {
    const birds = [];
    for (let i = 0; i < 5; i++) {
      const g = HD.pbr ? pigeon(1.2) : new THREE.Group(); if (!HD.pbr) { g.add(M.sph(0.4, 0x8d949c, 1.3, 0.9, 0.8)); const h = M.sph(0.22, 0x6c737b); h.position.set(0.45, 0.32, 0); g.add(h); }
      const b = { g: L0.decor(g, fx + (rnd() - 0.5) * 6, HD.pbr ? 0 : 0.4, -1.6 - rnd() * 1.6), vx: 0, vy: 0, ph: rnd() * 6 };
      birds.push(b);
    }
    return { fx, birds, gone: false };
  });
  L.tick((dt, { p, G }) => {
    for (const f of flocks) {
      if (!f.gone && Math.abs(p.x - f.fx) < 6) { f.gone = true; for (const b of f.birds) { b.vx = 4 + rnd() * 6; b.vy = 6 + rnd() * 4; } }
      if (HD.pbr) for (const b of f.birds) b.g.userData.pose(G.time, f.gone);
      if (f.gone) for (const b of f.birds) { if (!b.g.visible) continue; b.g.position.x += b.vx * dt; b.g.position.y += b.vy * dt; b.g.rotation.z = Math.sin(G.time * 30 + b.ph) * 0.4; if (b.g.position.y > 22) b.g.visible = false; }
    }
  });

  for (let x = 28; x < 68; x += 4) L.seed(x, 1);
  for (let x = 74; x < 100; x += 4) L.seed(x, 1);
  for (const x of [105, 106.5, 108, 163, 164.5, 166]) L.seed(x, 2.7);
  for (let x = 114; x < 158; x += 4) L.seed(x, x % 8 ? 1 : 2.4);
  for (let x = 172; x < 198; x += 4) L.seed(x, 1);
  for (let x = 240; x < 284; x += 4) L.seed(x, 1);
  L.carrot(15.5, 2.8); L.carrot(107, 4); if (!hard) L.carrot(220, 1.2);
  [68, 110, 160, 196, 218, 238].forEach((x) => L.checkpoint(x, 0));
  L.hint(2, 12, 'Na lavičce přišlo zdřímnutí a už je po poledni! Rychle přes park ke škole.');
  L.hint(70, 84, 'Park. Pozor na nohy, pavouky a na skateboard, ten přeskoč.');
  L0.hint(350, 360, 'Za přechodem je škola. Počkej na mezeru mezi auty.');
  L.hint(240, 270, 'Modrá budova s oranžovým vchodem je škola. Běž ke dveřím!');

  // ---- vložený kus parku (x 200 až 360): kulatý záhon, kašna, lavičky, cyklista
  {
    N.ground(200, 360, 0xcfc6b4, 'tile');
    N.facade(204, 356, 44, 0xd9cfc0, -58);
    for (let x = 204; x < (HD.pbr ? 346 : 358); x += 9) N.tree(x + N.rnd() * 4, -10 - N.rnd() * 16, 0.9 + N.rnd() * 0.5);
    for (let x = 208; x < (HD.pbr ? 346 : 358); x += 13) N.bush(x + N.rnd() * 5, -5 - N.rnd() * 2, 0.8 + N.rnd() * 0.4);
    for (const x of [212, 240, 268, 296, 324, 352]) N.lamp(x);
    // kulatý záhon s kytkami
    L0.decor(M.cyl(4.4, 0.7, 0x9a9790), 228, 0.35, -8.5); L0.decor(M.cyl(4, 0.2, 0x6b4a2e), 228, 0.75, -8.5, false);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.8 + (i % 4) * 0.85; L0.decor(M.sph(0.42, [0xff6b6b, 0xffd43b, 0xf783ac, 0xffffff][i % 4]), 228 + Math.cos(a) * r, 1.15, -8.5 + Math.sin(a) * r, false); }
    // kašna
    L0.decor(M.cyl(4.2, 1.2, 0xb9b4aa), 300, 0.6, -9); L0.decor(M.cyl(3.7, 0.12, 0x6fb2e0), 300, 1.22, -9, false);
    L0.decor(M.cyl(0.5, 3.4, 0xb9b4aa), 300, 2.3, -9); L0.decor(M.cyl(1.5, 0.3, 0xb9b4aa), 300, 4, -9); L0.decor(M.sph(0.6, 0x9fd8ff, 1, 1.6, 1), 300, 4.9, -9, false);
    N.bench(214); N.bench(280); N.bench(334);
    for (const x of [215, 216.5, 218, 335, 336.5, 338]) L0.seed(x, 2.7);
    L0.carrot(282.5, 2.8);
    (hard ? [208, 238, 266, 296, 322, 348] : [238, 296, 348]).forEach((x, i) => L0.foot(x, 0, 0.12 + i * 0.31));
    L0.spider(252, 0, 244, 264);
    L0.spider(314, 0, 304, 326, hard);
    const bike = () => {
      if (HD.pbr) { const o = new THREE.Group(), b = bikeModel(0xb5322c, 2.7); b.rotation.y = -Math.PI / 2; o.add(b); return o; }
      const g = new THREE.Group();
      for (const x of [-0.85, 0.85]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.09, 6, 16), new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.7 })); w.position.set(x, 0.55, 0); g.add(w); }
      const f = M.box(1.7, 0.1, 0.1, 0xe03131); f.position.y = 0.75; g.add(f);
      const st = M.box(0.1, 0.6, 0.1, 0xe03131); st.position.set(-0.3, 1, 0); g.add(st);
      const sd = M.box(0.5, 0.1, 0.22, 0x26292d); sd.position.set(-0.3, 1.32, 0); g.add(sd);
      return g;
    };
    N.roller(bike(), 204, 356, hard ? 10 : 7, 2.2, 1.05);
    if (hard) N.roller(bike(), 204, 356, 8, 2.2, 1.05);
    for (let x = 204; x < 356; x += 4) if (!(x > 212 && x < 221) && !(x > 278 && x < 287) && !(x > 332 && x < 341)) L0.seed(x, x % 8 ? 1 : 2.4);
    [202, 246, 290, 330].forEach((x) => L0.checkpoint(x, 0));
    L0.hint(202, 216, 'Park je větší, než vypadal. Kolo přeskoč jako skateboard.');
    L0.hint(288, 300, 'Kašna! Škola už je kousek, za dalším přechodem.');
  }

  // konec: zazvoní, děti se vyhrnou ven, holky mezi nimi nejsou. Křeček se chytne lana za Mazdou.
  const SX = L.m(292);
  const kids = [];
  for (let i = 0; i < 14; i++) kids.push({ g: HD.pbr ? schoolKid(L, i) : L.decor(kid(), 292, 0, -3.4), t0: 1 + i * 0.22 + rnd() * 0.1, dir: i % 3 === 0 ? 1 : -1, zz: -2.6 + rnd() * 4.4, sp: 9 + rnd() * 5, ph: rnd() * 6 });
  let ph = 0, t0 = 0;
  L.goal([284, -1, -5, 292, 9, 5], {
    step(dt, { p, t, walkTo, sfx, toast }) {
      if (ph === 0 && walkTo(SX - 8, 0, dt, 6)) { ph = 1; sfx.ding(); }
      if (ph === 1 && t > 0.9) { ph = 2; sfx.ding(); }
      const k = Math.min(1, Math.max(0, (t - 0.7) / 0.5));
      leaves[0].position.x = SX - 2.5 - k * 4.6; leaves[1].position.x = SX + 2.5 + k * 4.6;
      for (const c of kids) {
        const u = t - c.t0;
        if (u < 0) continue;
        const out = Math.min(1, u / 0.5), run = Math.max(0, u - 0.5) * c.sp;
        if (run > 60) { c.g.visible = false; continue; }
        c.g.visible = true;
        c.g.position.set(SX + (c.dir > 0 ? run : -run), Math.abs(Math.sin(u * 11 + c.ph)) * 0.3, -3.4 + (c.zz + 3.4) * out);
        c.g.rotation.y = out < 1 ? 0 : c.dir * Math.PI / 2;
        c.g.userData.legs[0].rotation.x = Math.sin(u * 11 + c.ph) * 0.9; c.g.userData.legs[1].rotation.x = -Math.sin(u * 11 + c.ph) * 0.9;
      }
      if (ph === 2 && t > 3.4 && t < 4.8) p.face = Math.sin((t - 3.4) * 4) > 0 ? 1 : -1;
      if (ph === 2 && t > 5) { ph = 3; p.face = 1; toast('Holky nikde. Ale to je přece tátova zelená Mazda! A visí z ní lano.'); }
      if (ph === 3 && t > 6.4 && walkTo(SX + 20.6, -1.6, dt, 7)) { ph = 4; t0 = t; }
      if (ph === 4) {
        const u = Math.min(1, (t - t0) / 0.45);
        p.x = SX + 20.6 + u * 1; p.y = Math.sin(u * Math.PI) * 1.5 + u * 0.3;
        if (u >= 1) { ph = 5; t0 = t; sfx.ding(); }
      }
      if (ph === 5) {
        const u = t - t0, d = u < 0.5 ? 0 : 5 * (u - 0.5) * (u - 0.5);
        mazda.position.x = SX + 30 + AHEAD + d; p.x = SX + 21.6 + d; p.y = 0.3 + (d > 0 ? Math.abs(Math.sin(u * 10)) * 0.5 : 0);
        return u > 3;
      }
      return false;
    },
  });
}

// ======================================================================= Level 5: Cesta domů na laně
export function buildSide5(L0) {
  const L = stretched(L0, 400, 480);                         // za mostem je vložený dlouhý kus Freyovy se třetím semaforem
  const { THREE, M, hard } = L, m = L.m;
  const T = tools(L), N = tools(L0), { bx, ground, tree, lamp, rnd } = T;
  // vedle velké Mazdy je širší silnice i chodník, domy stojí o kus dál
  const back5 = (f) => (x0, x1, h, c, z = -10, ...r) => f(x0, x1, h, c, z - (HD.pbr ? 3.5 : 0), ...r), facade = back5(T.facade); N.facade = back5(N.facade);
  const END = 836, LANE = HD.pbr ? -5.4 : -2.7, BACK = HD.pbr ? -4.8 : 0, HZ = HD.pbr ? -4.2 : 0;     // větší Mazda potřebuje širší silnici, chodník ustoupí
  T.outdoors();
  L.clock(13 * 60);
  L.bounds(-14);
  L.tow();
  L.cam({ back: HD.pbr ? 2.2 : 1.9, up: HD.pbr ? 5 : 4.5 });
  L.lead(HD.pbr ? 9.5 : 8.5);

  ground(-30, END + 40, ROAD, null, ROAD);
  bx(-30, -0.01, END + 40, 0.04, 4, BRICK, -7.6 + BACK, false);                       // chodník za silnicí
  bx(-30, 0, END + 40, 0.5, 0.5, 0xb9b4aa, -5.4 + BACK, false);
  for (let x = -20; x < END; x += 12) bx(x, 0, x + 6, 0.03, 0.4, 0xf4f4f0, -4.4, false);
  bx(-30, -0.01, END + 40, 0.03, 60, GRASS, -40, false);

  // kulisy podle trasy: Kolbenova s Fénixem, Freyova s mostem, Poděbradská s kolejemi, sídliště a domov
  facade(-30, 22, 36, 0xbcd0ec, -12); facade(4, 20, 46, 0xe0502f, -11.5, 0x5a2416);          // škola za zády
  facade(40, 110, 46, CREAM, -16); facade(118, 170, 52, 0xd9cfc0, -18);
  {
    facade(236, 300, 58, 0xb5503c, -30);
    L.decor(M.cyl(22, 62, 0x1f2a33), 208, 31, -34);
    for (const y of [14, 25, 36, 47, 56]) L.decor(M.cyl(22.2, 3, 0x5fa39a), 208, y, -34, false);
    L.decor(M.cyl(12, 14, 0xaab0b6), 208, 68, -34);
    L.label('Fénix', 208, 44, -11.6, { size: 6, color: '#e03131' });
    bx(250, 34, 264, 40, 0.3, 0xf2c230, -28.3, false); L.label('BILLA', 257, 37, -28.1, { size: 3, color: '#c92a2a' });
    L.decor(M.cyl(0.2, 11, 0x59626b), 182, 5.5, -7.4 + BACK, false);
    L.label('M', 182, 11.6, -7.3 + BACK, { size: 2.2, color: '#ffffff', bg: '#d6336c' });
    L.label('Vysočanská', 182, 9.2, -7.3 + BACK, { size: 0.9, color: '#ffffff', bg: '#d6336c' });
  }
  facade(308, 356, 44, 0xcfd3d6, -16);
  bx(362, -0.02, 392, 0.05, 60, 0x4d9ad6, -40, false);                          // Rokytka
  bx(360, 0, 394, 2.6, 0.3, 0x8c97a1, -5.7 + BACK); bx(360, 2.6, 394, 2.9, 0.5, 0x59626b, -5.7 + BACK);
  for (const x of [366, 388]) tree(x, HD.pbr ? -17 : -14, 1.1);
  facade(400, 470, 56, 0xd9cfc0, -16); facade(476, 520, 40, 0xb7c4cf, -18);
  facade(534, 600, 50, 0xe8d9c4, -14); facade(618, 690, 50, 0xe3c9a8, -14); facade(696, 760, 50, 0xd9cfc0, -14);
  bx(600, 12, 618, 50, 3, 0xe8d9c4, -14); bx(600, 11, 618, 12.2, 3.2, 0xb5392f, -14); bx(600, 0, 618, 11, 0.3, 0x4a4540, -15.2, false);
  for (const z of [-5.0, -3.9]) bx(528, 0, 770, 0.05, 0.22, 0x3a3f45, z, false);     // koleje v zadním pruhu
  const SH = HD.pbr ? 12 : 7.6;
  for (const x of [640, 654]) L.decor(M.cyl(0.2, SH, 0x8c97a1), x, SH / 2, -8 + HZ, false);
  bx(638, SH, 656, SH + 0.4, 3, 0x8c97a1, -8 + HZ); L.label('Poděbradská', 647, SH + 1.6, -7.6 + HZ, { size: 1, color: '#ffffff', bg: '#c92a2a' });
  facade(770, 800, 62, 0xd5e3ee, -24); facade(850, 890, 110, 0xe58a2b, -50);
  for (let x = 40; x < END; x += 22) lamp(x, -6.6 + BACK);
  for (const x of [112, 174, 302, 472, 526, 764]) tree(x, HD.pbr ? -14.5 : -10, 1);
  // dům Natálky a Terezky na konci
  T.facade(804, 846, 46, 0xf4f1ea, -8 + HZ); bx(803.8, 36, 846.2, 46.3, 3.2, 0xb4513e, -8 + HZ);
  bx(814, 0, 822, HD.pbr ? 11.6 : 9.6, 0.3, 0x15181c, -6.4 + HZ, false);
  const leaves = [816, 820].map((x) => bx(x - 2, 0.3, x + 2, HD.pbr ? 11.2 : 9.2, 0.16, 0xa9cbe0, -6.25 + HZ, false));
  bx(813, HD.pbr ? 11.8 : 9.8, 823, HD.pbr ? 12.2 : 10.2, 2.4, 0x6c7680, -5.6 + HZ);
  L.label('Náš dům', 818, HD.pbr ? 13.8 : 11.6, -6.2 + HZ, { size: 1.5, color: '#d6336c' });
  bx(825, 4.2, 827.5, 6.6, 0.3, 0xc92a2a, -6.4 + HZ); L.label('317', 826.25, 5.4, -6.2 + HZ, { size: 1.1, color: '#ffffff' });

  // Mazda jede v zadním pruhu, křeček na laně v předním
  const car = L.decor(T.hatchback(0x2f9e44), 0, 0, LANE), MK = HD.pbr ? 2 : 1, AHEAD = HD.pbr ? grow(car, MK) : 0, NOSE = AHEAD + 5.8 * (MK - 1);
  car.rotation.y = -Math.PI / 2;
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 6).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.9 }));
  L.raw(rope);
  const HITCH = 5.4, ROPE = 4.2, VMAX = hard ? 17.5 : 14.5;
  // ---- vložený kus (x 400 až 880): domy, stromy, čáry a lampy; nástrahy a semafor jsou níž u ostatních
  {
    for (let x = 400; x < 880; x += 12) N.bx(x, 0, x + 6, 0.03, 0.4, 0xf4f4f0, -4.4, false);
    for (let x = 414; x < 880; x += 22) N.lamp(x, -6.6 + BACK);
    [[404, 468, 50, CREAM], [476, 540, 42, 0xb7c4cf], [548, 604, 56, 0xe3c9a8], [612, 676, 46, 0xd5e3ee], [684, 750, 52, 0xd9cfc0], [758, 812, 40, 0xe8d9c4], [820, 876, 48, 0xcfd3d6]]
      .forEach(([a, b, h, c], i) => N.facade(a, b, h, c, -14 - (i % 3) * 2));
    for (const x of [472, 544, 608, 680, 754, 816]) N.tree(x, HD.pbr ? -14.5 : -10, 1);
    N.bx(700, 0, 716, 5, 3, 0xd9480f, -9 + BACK); L0.label('Pekárna', 708, 6.4, -7.4 + BACK, { size: 1.2, color: '#ffffff', bg: '#d9480f' });
  }
  const stops = [{ x: 196, wait: 3 }, { x: 640, wait: 3 }, { x: m(512), wait: 3 }, { x: m(805), final: true }];
  for (const st of stops) {
    if (st.final) continue;
    L0.decor(M.cyl(0.2, 11, 0x3a3f45), st.x + 8 + NOSE, 5.5, -5.8 + BACK, false);
    L0.decor(M.box(1.1, 3.2, 1.1, 0x1d1f22), st.x + 8 + NOSE, 10, -5.8 + BACK, false);
    st.red = L0.decor(M.sph(0.48, 0xff3b30), st.x + 8 + NOSE, 10.8, -5.2 + BACK, false);
    st.green = L0.decor(M.sph(0.48, 0x2f9e44), st.x + 8 + NOSE, 9.2, -5.2 + BACK, false); st.green.visible = false;
    N.bx(st.x + 6.2 + NOSE, 0, st.x + 6.7 + NOSE, 0.04, 8, 0xf4f4f0, 0, false);
  }

  // nástrahy v předním pruhu: kužely a otevřené kanály, všechno se přeskakuje
  const haz = [];
  const cone = (x) => {
    const g = new THREE.Group();
    const b = M.box(1.2, 0.14, 1.2, 0x26292d); b.position.y = 0.07; g.add(b);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 12), new THREE.MeshStandardMaterial({ color: 0xf76707, roughness: 0.6 })); c.position.y = 0.9; g.add(c);
    const w = M.cyl(0.33, 0.28, 0xf4f4f0); w.position.y = 0.9; g.add(w);
    L0.decor(g, x, 0, 0); haz.push({ type: 'cone', x });
  };
  const hole = (x) => {
    L0.decor(M.cyl(2.1, 0.05, 0xffc21a), x, 0.02, 0, false); L0.decor(M.cyl(1.5, 0.05, 0x8f9194), x, 0.04, 0, false); L0.decor(M.cyl(1.2, 0.06, 0x0b0c0d), x, 0.06, 0, false);
    L0.decor(M.cyl(1.1, 0.18, 0x4a4f55), x + 1.2, 0.1, 2.4, false);
    haz.push({ type: 'hole', x });
  };
  const puddle = (x) => { L0.decor(M.cyl(1.6, 0.04, 0x6fb2e0), x, 0.03, 0.4, false); };
  // původní nástrahy (souřadnice před vložením mezery) a nové ve vloženém kusu
  [70, 150, 262, 318, 440, 566, 668, 742].map(m).forEach(cone);
  [300, 468, 620].forEach((x) => cone(m(x + 1.5)));
  [110, 410, 596].map(m).forEach(hole);          // jen pár kanálů, ať je na každý čas
  if (hard) { [92, 386, 642].map(m).forEach(cone); hole(m(706)); }
  [56, 244, 430, 610].map(m).forEach(puddle);
  [430, 500, 560, 700, 770, 840].forEach(cone);
  [530, 735].forEach(hole);
  if (hard) { [482, 720].forEach(cone); hole(860); }
  [450, 575, 750].forEach(puddle);
  haz.sort((a, b) => a.x - b.x);
  // protijedoucí auta a tramvaj v zadním pruhu jsou jen kulisa, Mazda je objíždí
  const traffic = [[120, 0], [330, 0], [450, 0], [600, 1], [720, 1]].map(([x, isTram]) => {
    let mesh;
    if (isTram) { mesh = new THREE.Group(); const a = M.box(30, 3.4, 3.6, 0xc92a2a); a.position.y = 2.9; const b = M.box(30, 3, 3.6, 0xf1e3c4); b.position.y = 6.1; const c = M.box(29.4, 2, 3.66, 0x26323d); c.position.y = 6.2; mesh.add(a, b, c); }
    else { mesh = T.carMesh(T.nextColor()); mesh.rotation.y = Math.PI / 2; }
    return { mesh: L.decor(mesh, x, 0, isTram ? -4.45 : -8.6 + 2), x0: x, x, isTram };
  });
  for (const t of traffic) { if (!t.isTram) t.mesh.position.z = -6.6; else if (!HD.pbr) SND.tram(t.mesh); if (HD.pbr) t.mesh.position.z = -50; }

  // semínka v obloucích nad nástrahami a po zemi mezi nimi
  for (const h of haz) for (const [dx, y] of [[-2.2, 2.2], [0, 3.1], [2.2, 2.2]]) L0.seed(h.x + dx, y);
  for (let x = 40; x < m(END) - 60; x += 7) if (!haz.some((h) => Math.abs(h.x - x) < 6) && !stops.some((s) => Math.abs(s.x - 12 - x) < 6)) L0.seed(x, 1);
  for (const x of [200, 644, m(520), m(660)]) L0.carrot(x - 14, 1.1);

  const dbg = { haz };
  let cx = 22, v = 0, shift = 0, vs = 0, wait = 1.4, cpX = 22, stopI = 0, told = 0, redo = false, ended = false;
  L.start(cx - HITCH - ROPE, 0);
  car.position.x = cx + AHEAD;
  L.tick((dt, { p, G, hurt, toast, sfx }) => {
    G.l5 = dbg; dbg.cx = cx; dbg.v = v; dbg.shift = shift;
    if (G.state !== 'play') return;
    if (redo) { redo = false; cx = cpX; v = 0; shift = 0; vs = 0; wait = 1.2; }
    told += dt;
    if (told > 2.2 && told - dt <= 2.2) toast('Drž se lana! Kužely a kanály přeskakuj. Doleva a doprava si lano povolíš nebo přitáhneš.', 3600);

    const st = stops[stopI], dist = st.x - cx;
    if (wait > 0) {
      wait -= dt;
      if (wait <= 0 && st.red && dist < 1) { st.red.visible = false; st.green.visible = true; stopI++; sfx.ding(); }
    } else {
      const want = Math.min(VMAX, Math.sqrt(2 * 11 * Math.max(0, dist)) + 0.5);
      v += Math.max(-30 * dt, Math.min(8 * dt, want - v));
      cx += v * dt;
      if (dist < 0.4) {
        v = 0;
        if (st.final) ended = true; else { wait = st.wait; cpX = st.x; toast('Červená. Chvilka na nadechnutí.', 1800); }
      }
    }
    car.position.x = cx + AHEAD;
    for (const t of traffic) { t.x -= (t.isTram ? 8 : 11) * dt; if (t.x < cx - 60) t.x = cx + 70 + rnd() * 60; if (t.isTram && (t.x < m(534) || t.x > m(764))) { t.mesh.visible = false; if (t.x < m(534)) t.x = m(764); } else t.mesh.visible = true; t.mesh.position.x = t.x; }

    const side = G.towSide || 0;
    vs += (side * 7 - (side ? 0 : shift * 1.2) - vs) * Math.min(1, dt * 7);
    shift = Math.max(-3.2, Math.min(2.2, shift + vs * dt));
    p.x = cx - HITCH - ROPE + shift; p.z = 0; p.vx = 0; p.face = 1;
    p.walking = v > 1.5;

    const hx = cx - HITCH, hy = 1.3, py = p.y + 0.5, len = Math.hypot(p.x - hx, py - hy, LANE);
    rope.position.set((hx + p.x) / 2, (hy + py) / 2, LANE / 2);
    rope.lookAt(p.x, py, 0); rope.scale.set(1, 1, len);

    for (const h of haz) {
      const d = Math.abs(h.x - p.x);
      if (h.type === 'cone' ? d < 0.85 && p.y < 1.4 : d < 1.1 && p.y < 0.25) { hurt(); if (G.state === 'dead') redo = true; }
    }
    if (ended && !G.finishBox) L0.goal([p.x - 10, -1, -6, p.x + 10, 12, 6], homeScene);   // p.x už je ve výsledných souřadnicích
  });

  // konec: holky jsou doma
  const sis = (who, x) => { const o = relative(L0, who); o.position.set(m(x), 0, -7.6 + HZ); o.visible = false; return o; };
  const natalka = HD.pbr ? sis('natalka', 816.2) : L.decor(T.girl(8.4, 0xd9662b, false, 0xc9a8ef, 0, 0x9cc9ee), 816.2, 0, -7.6);
  const terezka = HD.pbr ? sis('terezka', 819.8) : L.decor(T.girl(6.8, 0x2a1c14, true, 0xf2c230, 0), 819.8, 0, -7.6);
  const hearts = [];
  for (let i = 0; i < 10; i++) hearts.push({ m: L0.decor(HD.pbr ? heart(0.32) : M.sph(0.26, 0xff4f7b, 1, 1, 0.5), 0, -50, 0, false), t0: 3.2 + i * 0.28, x: m(814) + rnd() * 8, z: -3 + HZ + rnd() * 2 });
  let ph = 0, t0 = 0;
  const homeScene = {
    begin({ p }) { p.walking = false; rope.visible = false; },
    step(dt, { p, G, t, walkTo, sfx, toast }) {
      if (HD.pbr) { const q = Math.min(1, t / 3.2); car.position.x = cx + AHEAD + 46 * q * q * (3 - 2 * q); }   // táta popojede, ať je vidět na dveře
      if (ph === 0 && walkTo(m(818), -2.2 + HZ, dt, 7)) { ph = 1; t0 = t; sfx.ding(); }
      if (ph === 0) return false;
      const u = t - t0, k = Math.min(1, u / 0.5);
      leaves[0].position.x = m(816) - k * 3.8; leaves[1].position.x = m(820) + k * 3.8;
      const w = Math.min(1, Math.max(0, (u - 0.5) / 1.1));
      natalka.visible = terezka.visible = u > 0.45;
      natalka.position.z = -7.6 + HZ + w * 3; terezka.position.z = -7.6 + HZ + w * 3.4;
      if (HD.pbr) reunion([natalka, terezka], u, p);
      const bob = HD.pbr ? 0 : w >= 1 ? Math.abs(Math.sin(u * 5)) * 0.25 : Math.abs(Math.sin(u * 12)) * 0.2;
      natalka.position.y = bob; terezka.position.y = w >= 1 && !HD.pbr ? Math.abs(Math.sin(u * 5 + 1)) * 0.3 : bob;
      if (ph === 1 && u > 1.5) { ph = 2; toast(G.kind === 'lili' ? '„Lili! Kde ses tu vzala?“' : '„Faflíku! Kde ses tu vzal?“', 2600); }
      if (ph >= 2) {
        const lift = Math.min(1, (u - 1.5) / 0.6);
        if (!HD.pbr) for (const g of [natalka, terezka]) g.userData.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * lift * 2.5; });
        p.y = Math.abs(Math.sin((u - 1.5) * 7)) * (HD.pbr ? 0.5 : 1.1);
      }
      if (ph === 2 && u > 4.4) { ph = 3; toast('Konečně doma. A všichni spolu.', 2600); sfx.ding(); }
      for (const h of hearts) {
        const a = u - h.t0;
        if (a < 0 || a > 2.2) { h.m.position.y = -50; continue; }
        h.m.position.set(h.x + Math.sin(a * 4 + h.z) * 0.3, 1 + a * 2.6, h.z);
      }
      return u > (HD.pbr ? 9 : 7.2);
    },
  };
}
