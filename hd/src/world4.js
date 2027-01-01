// Level 4: od zastávky Vysočanská přes park na náměstí OSN ke škole Bumbálek.
// Souřadnice: x na východ, z na jih, y nahoru. Freyova vede podél západního okraje,
// zastávka je na jihozápadě, škola na severovýchodě. Podle leteckých snímků, vzdálenosti jsou zkrácené.
import { makeKit } from './kit.js';
import { HD } from './hdset.js';
import { grow, towbar } from './hdcar.js';
import { rider, schoolKid } from './hdpeople.js';
import { flock } from './hdlife.js';
import { makePark } from './hdpark.js';

export function buildWorld4(L) {
  const { THREE, M, hard } = L;
  const K = makeKit(L);
  const { deco, pad, bush, slab, bin, unseen, label, rnd, house, fence, carMesh, hatchback, nextColor, parked, traffic, tree } = K;
  const N = -Math.PI / 2, E = 0;
  const GRASS = 0x86c97a, ROAD = 0x5d6168, COBBLE = 0xa8a39b, PATH = 0xcfc6b4, BEIGE = 0xdccbab, BRICK = 0xb07f68;
  const BLUE = 0xbcd0ec, ORANGE = 0xe0502f;
  const park = HD.pbr && new URLSearchParams(location.search).get('park') !== '0' ? makePark(L) : null;   // realistický vzhled: škola, zastávka, metro a mobiliář z hdpark.js (park=0 jen pro měření)
  const hidden = (...b) => L.block(...b, 0, { hide: true });
  const bare = (x, z, w, d = w) => deco(x - w / 2, 0, z - d / 2, x + w / 2, 0.03, z + d / 2, 0x9a9790, { cast: false });   // pod předměty neroste tráva
  const seat = (x0, z0, x1, z1) => { if (!park) { slab(x0, z0, x1, z1); return; } bare((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0); park.bench(x0, z0, x1, z1); hidden(x0, 0, z0, x1, 1.5, z1); hidden(x0, 1.5, z0, x1, 1.75, z1); };

  L.sky(0xa9d4f2, 130, 290);
  L.clock(12 * 60 + 20);
  L.bounds(-20);
  L.spawn(-8, 0, 150, E);
  L.block(-130, -1, -210, 390, 0, 240, GRASS, { cast: false });

  // ================= Freyova a zastávka Vysočanská
  pad(-60, -210, -22, 240, ROAD);
  for (let z = -200; z < 236; z += 12) pad(-41.2, z, -40.8, z + 6, 0xf4f4f0, 0.05);
  traffic(-30, -1, 6, -210, 240, 1);
  traffic(-50, 1, 6, -210, 240, 0.9);
  // nákupní centrum Fénix naproti zastávce: cihlová křídla, tmavé prosklené nároží s šedým válcem nahoře
  house(-125, -210, -64, 118, 62, 0xb5503c, { far: true });
  house(-125, 196, -64, 240, 62, 0xb5503c, { far: true });
  deco(-125, 0, 118, -78, 62, 196, 0xb5503c);
  deco(-64.2, 0, -210, -63.9, 9, 118, 0x1f2a33, { cast: false });     // výlohy v přízemí
  if (park) park.shops();
  {
    const DARK = 0x1f2a33;
    L.put(M.cyl(40, 66, DARK), -104, 33, 157);
    for (const y of [14, 25, 36, 47, 58]) L.put(M.cyl(40.25, 3.4, 0x5fa39a), -104, y, 157, false);   // pásy oken
    L.put(M.cyl(40.5, 2, 0x2b3640), -104, 8, 157, false);
    L.put(M.cyl(22, 16, 0xaab0b6), -104, 74, 157);
    L.put(M.cyl(23, 1.2, 0x8c9399), -104, 82.6, 157, false);
    label('Fénix', -63.4, 49, 157, 'w', { size: 7, color: '#e03131' });
    label('nákupní centrum', -80.6, 75, 157, 'w', { size: 2.6, color: '#3a3f45' });
    for (const [z, y] of [[100, 40], [214, 40]]) {
      deco(-64.3, y - 3, z - 8, -63.8, y + 3, z + 8, 0xf2c230, { cast: false });
      label('BILLA', -63.7, y, z, 'w', { size: 3.4, color: '#c92a2a' });
    }
    for (const [z, c] of [[60, 0xe03131], [30, 0x2f6fb5], [0, 0xf08c00]]) deco(-64.3, 12, z - 6, -63.8, 17, z + 6, c, { cast: false });
  }
  unseen(-22.5, -14, -22, 194);
  pad(-22, 96, 4, 192, COBBLE, 0.04, 'tile');
  deco(-22.6, 0, 96, -22, 0.5, 192, 0xb9b4aa, { cast: false });       // obrubník
  // označník: červený rám, modrá cedulka a název
  if (!park) {
    for (const z of [168, 170.6]) L.put(M.cyl(0.3, 14, 0xd9382c), -17, 7, z);
    deco(-17.25, 2, 168, -16.75, 2.5, 170.6, 0xd9382c); deco(-17.25, 13.4, 168, -16.75, 13.9, 170.6, 0xd9382c);
    deco(-17.2, 10.8, 168.2, -16.8, 13.3, 170.4, 0x2f6fb5);
    deco(-16.78, 11.5, 168.7, -16.7, 12.6, 169.9, 0xf4f4f0);
    label('Vysočanská', -16.6, 9.7, 169.3, 'w', { size: 0.8, color: '#1f2a44', bg: '#ffffff' });
    deco(-17.2, 5, 168.3, -16.8, 8, 170.3, 0xe9d36a);                  // jízdní řád
  }
  L.block(-17.4, 0, 167.6, -16.6, 14, 171, 0, { hide: true });
  // přístřešek s lavičkou, reklamou a modrou taškou
  if (park) {
    park.stop();
    for (const z of [107, 129]) hidden(-1.4, 0, z - 0.4, -0.6, 10, z + 0.4);
    hidden(0.5, 0, 107, 1, 10, 129); hidden(-5.5, 0.4, 105.6, 0.4, 9.6, 106.4);
    hidden(-4, 0, 114, -1, 1.5, 124); hidden(-4, 1.5, 114, -1, 1.75, 124); hidden(-4.5, 0, 108.5, -1.5, 2.4, 111.5);
  } else {
    const SH = 10.4;
    for (const z of [107, 129]) { L.put(M.cyl(0.3, SH, 0x8c97a1), -1, SH / 2, z); L.block(-1.4, 0, z - 0.4, -0.6, 10, z + 0.4, 0, { hide: true }); }
    deco(-7, SH, 105, 1.5, SH + 0.5, 131, 0x8c97a1);
    deco(0.6, 0.6, 107, 0.9, SH - 0.4, 129, 0, { mat: L.glass(0.25), cast: false });
    L.block(0.5, 0, 107, 1, 10, 129, 0, { hide: true });
    L.block(-5.5, 0.4, 105.6, 0.4, 9.6, 106.4, 0xe9e4d8);
    deco(-4.8, 2, 106.42, -0.3, 8.8, 106.5, 0x2f4f8f);
    slab(-4, 114, -1, 124);
    L.block(-4.5, 0, 108.5, -1.5, 2.4, 111.5, 0x2f5fd0);
  }
  bin(-12, 134, 0x6b5a4a);
  L.put(M.cyl(1.05, 0.25, 0x4a3e33), -12, 2.7, 134, false);

  // vstup do metra: skleněná pilová střecha na sloupech, pod ní stánky
  pad(-22, 54, 22, 96, COBBLE, 0.04, 'tile');
  if (park) {
    park.metro();
    for (const x of [-18, 18]) for (const z of [58, 75, 92]) hidden(x - 0.5, 0, z - 0.5, x + 0.5, 12, z + 0.5);
    hidden(4, 0, 60, 16, 11.7, 70); hidden(4, 0, 78, 16, 11.7, 88); hidden(-14, 0, 62, -6, 3.2, 90);
  } else {
    for (const x of [-18, 18]) for (const z of [58, 75, 92]) { L.put(M.cyl(0.45, 12, 0x8c97a1), x, 6, z); L.block(x - 0.5, 0, z - 0.5, x + 0.5, 12, z + 0.5, 0, { hide: true }); }
    for (let z = 57; z < 93; z += 6) {
      const a = L.put(new THREE.Mesh(new THREE.BoxGeometry(40, 0.25, 4.4), L.glass(0.4)), 0, 13.4, z + 1.6, false); a.rotation.x = 0.5;
      const b = L.put(M.box(40, 0.25, 2.6, 0x9aa4ad), 0, 13.6, z + 4.6, false); b.rotation.x = -0.9;
    }
    for (const [x0, z0, x1, z1, c, t] of [[4, 60, 16, 70, 0xf08c00, 'Pizza'], [4, 78, 16, 88, 0xd9480f, 'Gyros']]) {
      const q = 1;
      L.block(x0, 0, z0, x1, 9 * q, z1, 0xe9e4d8);
      deco(x0 - 0.2, 6.6 * q + (q - 1) * 4, z0 - 0.2, x1 + 0.2, 9.2 * q, z1 + 0.2, c);
      deco(x0 - 0.15, 2.6, z0 + 1.5, x0, 6, z1 - 1.5, 0x26323d, { cast: false });
      label(t, x0 - 0.3, 7.9, (z0 + z1) / 2, 'e', { size: 1.5, color: '#ffffff' });
    }
    L.block(-14, 0, 62, -6, 3.2, 90, 0x8c97a1);                          // zábradlí schodů do metra
    deco(-13, 0.05, 63, -7, 0.1, 89, 0x1d1f22, { cast: false });
    L.put(M.cyl(0.3, 16, 0x59626b), -19, 8, 98);
    label('M', -19, 17.5, 98, 'w', { size: 3.4, color: '#ffffff', bg: '#d6336c' });
    label('Vysočanská', -19, 13.6, 98, 'w', { size: 1.3, color: '#ffffff', bg: '#d6336c' });
  }

  // ================= park na náměstí OSN: cesty
  pad(4, 146, 120, 154, PATH, 0.04, 'tile');                         // od zastávky na východ
  pad(112, 40, 120, 146, PATH, 0.04, 'tile');                        // na sever
  pad(120, 40, 250, 48, PATH, 0.04, 'tile');                         // na východ
  pad(242, -24, 250, 40, PATH, 0.04, 'tile');                        // na sever k ulici
  pad(4, 96, 12, 146, PATH, 0.04, 'tile');
  const onPath = (x, z, m = 5) => (z > 146 - m && z < 154 + m && x < 120 + m) || (x > 112 - m && x < 120 + m && z > 40 - m && z < 154 + m)
    || (z > 40 - m && z < 48 + m && x > 112 - m && x < 250 + m) || (x > 242 - m && x < 250 + m && z < 48 + m) || (x < 12 + m && z > 96 - m);
  // kulatý záhon s keřem jako na fotce ze zastávky
  if (park) park.bed(22, 134); else L.put(M.cyl(5.2, 1.6, 0x9a9790), 22, 0.8, 134);
  L.block(17.5, 0, 129.5, 26.5, 1.6, 138.5, 0, { hide: true });
  L.put(M.sph(4.6, 0x3f8f45, 1, 0.9, 1), 22, 4.6, 134);
  // historická zvonička a křížek
  if (park) { park.belfry(44, 172); bare(44, 172, 4.6); bare(52, 175, 3); hidden(42, 0, 170, 46, 9, 174); hidden(51, 0, 174, 53, 2.4, 176); } else {
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) L.put(M.cyl(0.3, 9, 0x7a5236), 44 + dx, 4.5, 172 + dz);
    const roof = L.put(M.cyl(0.2, 3.4, 0x8b3a2e, 3.6), 44, 10.7, 172); roof.rotation.y = Math.PI / 4;
    L.put(M.sph(1, 0xc9a23a, 1, 1.1, 1), 44, 7.6, 172);
    L.block(42, 0, 170, 46, 9, 174, 0, { hide: true });
    L.block(51, 0, 174, 53, 2.4, 176, 0x9a9790);
    deco(51.7, 2.4, 174.7, 52.3, 7.4, 175.3, 0x8f9194); deco(50.6, 5.4, 174.75, 53.4, 6, 175.25, 0x8f9194);
  }
  // modrá plastika u křižovatky cest
  if (park) { park.statue(104, 32); bare(104, 32, 5.6); hidden(101.5, 0, 29.5, 106.5, 9, 34.5); } else {
    const g = new THREE.Group(), B = 0x2f6fd6;
    const part = (m, x, y, z, rz = 0) => { m.position.set(x, y, z); m.rotation.z = rz; g.add(m); };
    part(M.cyl(1.1, 9, B, 1.5), 0, 4.5, 0);
    part(M.sph(2.2, B, 1, 1.25, 0.8), 0, 10.5, 0);
    part(M.cyl(0.5, 6, B), 2.6, 9.5, 0, -0.9); part(M.cyl(0.5, 6, B), -2.6, 10.5, 0, 0.6);
    part(M.sph(1.3, B), 0, 14.2, 0);
    L.put(g, 104, 0, 32);
    L.put(M.cyl(3, 0.8, 0x9a9790), 104, 0.4, 32);
    L.block(101.5, 0, 29.5, 106.5, 9, 34.5, 0, { hide: true });
  }
  // lavičky podél cest, na dvou leží mrkev
  for (const [x0, z0, x1, z1] of [[60, 156, 68, 158.5], [96, 141.5, 104, 144], [108, 84, 110.5, 92], [160, 36, 168, 38.5], [210, 50, 218, 52.5], [252, 6, 254.5, 14]]) seat(x0, z0, x1, z1);
  for (const [x, z] of [[64, 139], [122, 100], [150, 51], [200, 37], [239, 20]]) bin(x, z, 0x4d5257);
  for (const [x, z] of [[30, 158], [90, 158], [122, 120], [122, 70], [180, 51], [230, 51], [253, 30], [253, -8]]) {
    if (park) { park.lamp(x, z, 18); bare(x, z, 1.3); continue; }
    const H = 11;
    L.put(M.cyl(0.22, H, 0x3a3f45), x, H / 2, z, false);
    L.put(M.sph(0.7, 0xfff3c4), x, H + 0.2, z, false);
  }
  if (park) park.B.done();
  // v realistickém vzhledu je v parku hřiště a louka, kde si děti kopou; tam stromy nerostou
  const meadow = (x, z, m) => HD.pbr && ((x > 60 - m && x < 108 + m && z > 92 - m && z < 128 + m) || (x > 142 - m && x < 200 + m && z > 70 - m && z < 98 + m) || (x > 126 - m && x < 158 + m && z > 58 - m && z < 70 + m));
  // stromy a keře po trávnících, mimo cesty
  for (let i = 0, n = 0; n < 46 && i < 400; i++) {
    const x = -10 + rnd() * 280, z = -8 + rnd() * 194;
    if (onPath(x, z, 7) || (x < 30 && z > 48) || Math.hypot(x - 104, z - 32) < 9 || Math.hypot(x - 44, z - 172) < 9 || Math.hypot(x - 22, z - 134) < 9) continue;
    if (meadow(x, z, 5)) { rnd(); n++; continue; }
    tree(x, z, 0.8 + rnd() * 0.5, rnd() < 0.5 ? 0x4f9d4a : 0x3f8f45, rnd() < 0.5 ? 0x5fb558 : 0x7aa84a);
    n++;
  }
  for (let i = 0; i < 26; i++) {
    const x = -10 + rnd() * 280, z = -8 + rnd() * 194;
    if (!onPath(x, z, 3) && !(x < 26 && z > 50) && !meadow(x, z, 2)) bush(x, z, 0.8 + rnd() * 0.6, rnd() < 0.5 ? 0x2f7a3a : 0x4f9d4a);
  }
  if (park) park.flowers((x, z) => !onPath(x, z, 1.2) && !(x < 30 && z > 48) && !(x > 144 && x < 192 && z > 72 && z < 96) && Math.hypot(x - 104, z - 32) > 5 && Math.hypot(x - 44, z - 172) > 4);
  // hranice parku
  L.block(-22, 0, 192, 276, 4, 194, 0x3f8f45); unseen(-22, 192, 276, 194);
  L.block(-22, 0, -14, 60, 4, -12, 0x3f8f45); unseen(-22, -14, 60, -12);
  L.block(276, 0, -24, 278, 4, 194, 0x3f8f45); unseen(276, -24, 278, 194);
  house(284, 0, 380, 170, 44, 0xe6a6c4, { far: true });               // růžová budova na východě
  house(-22, 200, 276, 236, 50, 0xe8d9c4, { far: true });

  // ================= ulice před školou: přechod, auta
  pad(60, -44, 330, -24, ROAD);
  for (let x = 66; x < 326; x += 12) pad(x, -34.2, x + 6, -33.8, 0xf4f4f0, 0.05);
  for (let z = -43; z < -25; z += 3.2) pad(241, z, 251, z + 1.7, 0xf4f4f0, 0.06);
  pad(60, -52, 330, -44, BRICK, 0.045, 'tile');
  house(24, -64, 60, -14, 48, 0xd9cfc0);
  house(330, -64, 372, -14, 48, 0xd9cfc0);
  for (const x of [60, 328.6]) deco(x, 0, -44, x + 1.4, HD.pbr ? 12.5 : 9, -24, 0x26292d, { cast: false });   // tmavý průjezd, ze kterého auta vyjíždějí
  if (park) park.street();
  unseen(276, -24.5, 330, -24); unseen(60, -64, 60.5, -44); unseen(329.5, -64, 330, -24);
  if (HD.pbr) [138, 162.5, 187, 211.5].forEach((x, i) => parked(x, -18.2, i % 2 ? Math.PI / 2 : -Math.PI / 2)); else for (const x of [132, 142, 152, 172, 182, 204, 214]) parked(x, -17.5, 0);
  pad(126, -23.9, 222, -11, 0x9a9da1, 0.035);
  for (const [z, dir, n] of [[HD.pbr ? -28.8 : -29, 1, hard ? 3 : 2], [HD.pbr ? -39.2 : -39, -1, hard ? 3 : 2]]) {
    for (let i = 0; i < n; i++) {
      const mesh = L.put(carMesh(nextColor()), 0, 0, z);
      mesh.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      L.mover({ mesh, x: 62 + (266 * (i + rnd() * 0.3)) / n, y: 0, z, axis: 'x', min: 62, max: 328, speed: dir * 5 * L.speed, w: HD.pbr ? 22 : 10.2, h: HD.pbr ? 8.4 : 4, d: HD.pbr ? 9 : 4.2 });
    }
  }
  house(64, -180, 186, -53, 48, 0xd9cfc0);                            // gymnázium vedle školy
  unseen(186, -100, 196.5, -52); unseen(310, -110, 330, -52);

  // ================= škola Bumbálek: modrá budova, oranžový vchod
  pad(196, -100, 310, -52, BEIGE, 0.045, 'tile');
  house(200, -180, 262, -100, 40, BLUE);
  house(262, -160, 288, -96, 50, ORANGE);
  house(288, -180, 318, -110, 40, BLUE);
  let leaves;
  if (park) {
    leaves = park.school();
    hidden(262, 0, -96, 284, 14, -84); hidden(284, 0, -84.2, 310, 6, -83.8);
  } else {
    L.block(262, 0, -96, 284, 14, -84, ORANGE);
    deco(261.8, 0, -96.2, 284.2, 1.4, -83.8, 0xe9e4d8, { cast: false });
    deco(266, 0, -83.99, 278, 10.4, -83.96, 0x3a3f45);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xa9cbe0, roughness: 0.3, transparent: true, opacity: 0.75 });
    leaves = [0, 1].map((i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(5.6, 9.6, 0.3), doorMat);
      return L.put(m, 269.1 + i * 5.8, 4.9, -83.8, false);
    });
    { const badge = L.put(M.cyl(1.5, 0.2, 0xf4f4f0), 272, 12, -83.9, false); badge.rotation.x = Math.PI / 2; }
    L.put(M.sph(0.7, 0x2f6fb5, 1, 1, 0.3), 272, 12, -83.75, false);
    label('Základní škola', 275, 18.5, -95.9, 'n', { size: 1.9, color: '#ffffff' });
    deco(266, 0, -84, 278, 0.12, -78, 0x2f3338, { cast: false });
    fence(284, -84, 310, -84, 6);
  }
  bin(287, -80, 0x26292d);
  for (const x of [206, 222, 238]) bush(x, -97, 1.2, 0x7a8f3a);
  tree(203, -62, 0.9); tree(302, -64, 1);

  // tátova zelená Mazda s lanem vzadu, stojí před školou čumákem na západ
  const mazda = hatchback(0x2f9e44), MK = HD.pbr ? 2.1 : 1, MX = 228 - (HD.pbr ? grow(mazda, MK) : 0), tow = HD.pbr ? towbar(mazda, MK) : mazda;
  {
    const rope = M.cyl(0.14, 3.6, 0xd9c49a); rope.rotation.x = HD.pbr ? -1.2 : 1.2; rope.position.set(0, 0.8, 6.85); tow.add(rope);
    const knot = M.sph(0.3, 0xd9c49a); knot.position.set(0, 0.2, 8.5); tow.add(knot);
    const hook = M.box(0.5, 0.3, 0.5, 0x26292d); hook.position.set(0, 1.3, 5.4); tow.add(hook);
  }
  L.put(mazda, MX, 0, -62).rotation.y = Math.PI / 2;
  L.block(MX - 5.2 * MK, 1, -62 - 2.2 * MK, 233.2, 4.05 * MK, -62 + 2.2 * MK, 0, { hide: true });

  // ================= semínka a mrkve
  for (let x = 2; x < 112; x += 5) L.seed(x, 1, 150 + Math.sin(x * 0.2) * 2);
  for (let z = 142; z > 50; z -= 5) L.seed(116 + Math.sin(z * 0.2) * 2, 1, z);
  for (let x = 124; x < 244; x += 5) L.seed(x, 1, 44 + Math.sin(x * 0.2) * 2);
  for (let z = 36; z > -52; z -= 5) L.seed(246, 1, z);
  for (let x = 250; x < 270; x += 5) L.seed(x, 1, -62);
  for (let i = 0; i < 8; i++) L.seed(104 + Math.cos(i * 0.785) * 6, 1, 32 + Math.sin(i * 0.785) * 6);
  for (let i = 0; i < 8; i++) L.seed(22 + Math.cos(i * 0.785) * 7.5, 1, 134 + Math.sin(i * 0.785) * 7.5);
  for (const x of [176, 186, 196]) L.seed(x, 1, 96);
  L.carrot(-2.5, 3, 119); L.carrot(164, 3, 37.2); L.carrot(253.2, 3, 10);
  if (!hard) L.carrot(64, 3, 157.2);

  // ================= nohy lidí na cestách a pavouci v trávě
  (hard ? [34, 62, 92] : [40, 84]).forEach((x, i) => L.walker(x, 0, 150, i * 0.4, 147, 153));
  (hard ? [118, 88, 60] : [104, 66]).forEach((z, i) => L.stomp(116, 0, z, 0.2 + i * 0.37, 113, 119));
  (hard ? [146, 184, 222] : [158, 214]).forEach((x, i) => L.walker(x, 0, 44, 0.5 + i * 0.4, 41, 47));
  L.stomp(246, 0, 12, 0.3, 243, 249);
  L.roamer(60, 0, 105, [20, 60, 105, 140], false);
  L.roamer(180, 0, 96, [130, 56, 235, 140], hard);
  L.roamer(180, 0, 10, [126, -6, 236, 34], false);
  if (hard) L.roamer(60, 0, 40, [10, 0, 100, 90], false);

  // ================= cyklisté jezdí po cestě tam a zpátky, holubi uletí
  function bikeMesh(color) {
    const g = new THREE.Group();
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    for (const x of [-2.2, 2.2]) add(new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.18, 8, 20), new THREE.MeshStandardMaterial({ color: 0x1d1f22 })), x, 1.6, 0);
    add(M.box(4.4, 0.25, 0.25, color), 0, 2.6, 0); add(M.box(0.25, 2, 0.25, color), -0.6, 3.2, 0); add(M.box(0.25, 2.4, 0.25, color), 2, 3, 0);
    add(M.box(1.2, 0.3, 0.6, 0x26292d), -0.7, 4.2, 0); add(M.box(0.25, 0.25, 2, 0x26292d), 2, 4.3, 0);
    add(M.box(1.4, 2.6, 1.6, 0xf2c230), -0.2, 5.8, 0).rotation.z = -0.35;
    add(M.sph(0.9, 0xf0c8a0), 0.7, 7.6, 0); add(M.sph(1, 0xd9382c, 1, 0.6, 1), 0.7, 8, 0);
    for (const z of [-0.5, 0.5]) add(M.box(0.5, 2.4, 0.5, 0x34506e), 0, 3.6, z);
    return g;
  }
  const bikes = (hard ? [['x', 44, 126, 238, 0x2f6fb5], ['z', 116, 54, 140, 0x2b8a3e]] : [['x', 44, 126, 238, 0x2f6fb5]]).map(([axis, fixed, min, max, color], i) => {
    let mesh, man = null;
    if (HD.pbr) { man = rider(L, { name: i ? 'Female_Adult_04' : 'Male_Adult_17', color }); mesh = new THREE.Group(); man.o.rotation.y = Math.PI / 2; mesh.add(man.o); L.raw(mesh); man.v = hard ? 15 : 12; } else mesh = L.put(bikeMesh(color), 0, 0, 0);
    return { axis, fixed, min, max, mesh, man, pos: min + (max - min) * (0.3 + i * 0.4), dir: 1, off: i ? -2.4 : 2.4 };
  });
  const FL = [[72, 149], [117, 66], [205, 45]];
  if (HD.pbr) for (const [x, z] of FL) flock(L, x, z, 6);
  const flocks = (HD.pbr ? [] : FL).map(([fx, fz]) => {
    const birds = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      g.add(M.sph(0.55, 0x8d949c, 1.3, 0.9, 0.8));
      const head = M.sph(0.3, 0x6c737b); head.position.set(0.6, 0.45, 0); g.add(head);
      const b = { g, x: fx + (rnd() - 0.5) * 7, z: fz + (rnd() - 0.5) * 5, y: 0.5, vx: 0, vy: 0, vz: 0, ph: rnd() * 6 };
      L.put(g, b.x, b.y, b.z);
      g.rotation.y = rnd() * 6;
      birds.push(b);
    }
    return { fx, fz, birds, gone: false };
  });
  L.tick((dt, { p, hurt, G }) => {
    if (G.state !== 'play') return;
    for (const b of bikes) {
      b.pos += b.dir * (hard ? 15 : 12) * dt; if (b.man) b.man.step(dt);
      if (b.pos > b.max) { b.pos = b.max; b.dir = -1; }
      if (b.pos < b.min) { b.pos = b.min; b.dir = 1; }
      const x = b.axis === 'x' ? b.pos : b.fixed + b.off, z = b.axis === 'x' ? b.fixed + b.off : b.pos;
      b.mesh.position.set(x, 0, z);
      b.mesh.rotation.y = b.axis === 'x' ? (b.dir > 0 ? 0 : Math.PI) : (b.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
      const lx = b.axis === 'x' ? 3.4 : 0.9, lz = b.axis === 'x' ? 0.9 : 3.4;
      if (p.y < 3 && Math.abs(p.x - x) < lx && Math.abs(p.z - z) < lz) hurt();
    }
    for (const f of flocks) {
      if (!f.gone && Math.hypot(p.x - f.fx, p.z - f.fz) < 9) {
        f.gone = true;
        for (const b of f.birds) { const a = Math.atan2(b.z - p.z, b.x - p.x) + (rnd() - 0.5); b.vx = Math.cos(a) * 9; b.vz = Math.sin(a) * 9; b.vy = 7 + rnd() * 4; }
      }
      for (const b of f.birds) {
        if (f.gone) {
          if (!b.g.visible) continue;
          b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
          b.g.rotation.y = Math.atan2(-b.vz, b.vx);
          b.g.rotation.z = Math.sin(G.time * 30 + b.ph) * 0.4;
          if (b.y > 40) b.g.visible = false;
        } else b.y = 0.5 + Math.max(0, Math.sin(G.time * 5 + b.ph)) * 0.12;
        b.g.position.set(b.x, b.y, b.z);
      }
    }
  });

  // ================= cíl: zazvoní, dveře se otevřou a děti se vyhrnou ven
  function kidMesh() {
    const g = new THREE.Group();
    const coat = [0x2f6fb5, 0xd9382c, 0x2b8a3e, 0xf2c230, 0x7a4fa3, 0x1f6f78, 0xe8590c][Math.floor(rnd() * 7)];
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    g.userData.legs = [-0.5, 0.5].map((x) => { const leg = new THREE.Group(); const m = M.box(0.7, 2.2, 0.8, 0x34506e); m.position.y = -1.1; leg.add(m); leg.position.set(x, 2.2, 0); g.add(leg); return leg; });
    add(M.box(2.1, 2.4, 1.3, coat), 0, 3.4, 0);
    add(M.sph(0.95, [0xf0c8a0, 0xe0ac7e, 0xc68e63][Math.floor(rnd() * 3)]), 0, 5.4, 0);
    add(M.sph(1, [0xd8b25a, 0x6b4a2e, 0x26201c, 0x8a6a45][Math.floor(rnd() * 4)], 1, 0.7, 1), 0, 5.75, -0.15);
    add(M.box(1.6, 1.9, 0.8, [0xc2255c, 0x2f5fd0, 0x3a3f45, 0x2b8a3e][Math.floor(rnd() * 4)]), 0, 3.5, -1.05);
    g.visible = false;
    return g;
  }
  const kids = [];
  for (let i = 0; i < (HD.pbr ? 12 : 16); i++) {
    const g = HD.pbr ? schoolKid(L, i) : L.put(kidMesh(), 272, 0, -88);
    const tx = 250 + rnd() * 56, tz = -18;
    kids.push({ g, t0: 1.1 + i * 0.2 + rnd() * 0.1, sx: 269 + rnd() * 6, tx: Math.abs(tx - 252) < 5 ? tx + 12 : tx, tz, sp: 14 + rnd() * 6, ph: rnd() * 6 });
  }
  {
    let ph = 0, t0 = 0;
    L.goal([258, 0, -84, 286, 8, -72], {
      cam: [249, 3.4, -60, 270, 4, -84],
      step(dt, { p, G, t, walkTo, sfx, toast }) {
        if (ph === 0 && walkTo(253.5, -68, dt, 6)) { ph = 1; p.hx = 0.75; p.hz = -0.66; sfx.ding(); }
        if (ph === 1 && t > 0.9) { ph = 2; sfx.ding(); }
        const k = Math.min(1, Math.max(0, (t - 0.7) / 0.5));
        leaves[0].position.x = 269.1 - k * 5.4; leaves[1].position.x = 274.9 + k * 5.4;
        for (const c of kids) {
          const u = t - c.t0;
          if (u < 0) continue;
          const len = Math.hypot(c.tx - c.sx, c.tz + 88), d = u * c.sp;
          if (d >= len) { c.g.visible = false; continue; }
          const q = d / len;
          c.g.visible = true;
          c.g.position.set(c.sx + (c.tx - c.sx) * q, Math.abs(Math.sin(u * 11 + c.ph)) * 0.35, -88 + (c.tz + 88) * q);
          c.g.rotation.y = Math.atan2(c.tx - c.sx, c.tz + 88);
          c.g.userData.legs[0].rotation.x = Math.sin(u * 11 + c.ph) * 0.9;
          c.g.userData.legs[1].rotation.x = -Math.sin(u * 11 + c.ph) * 0.9;
        }
        if (ph === 2 && t > 3.2 && t < 4.6) p.hx = Math.sin((t - 3.2) * 4) > 0 ? 1 : -0.2;      // rozhlíží se, kde jsou holky
        // holky nikde, ale opodál stojí tátova Mazda a visí z ní lano
        if (ph === 2 && t > 4.8) { ph = 3; G.sceneCam = [247, 3.2, -53, 234, 1.4, -62.5]; toast('Holky nikde. Ale to je přece tátova zelená Mazda! A visí z ní lano.'); }
        if (ph === 3 && t > 6.4 && walkTo(238.2, -62, dt, 7)) { ph = 4; t0 = t; }
        if (ph === 4) {
          const u = (t - t0) / 0.45;
          p.hx = -1; p.hz = 0;
          p.x = 238.2 - Math.min(1, u) * 1.4; p.y = Math.sin(Math.min(1, u) * Math.PI) * 1.6 + Math.min(1, u) * 0.3;
          if (u >= 1) { ph = 5; t0 = t; sfx.ding(); }
        }
        if (ph === 5) {
          const u = t - t0, d = u < 0.5 ? 0 : 5 * (u - 0.5) * (u - 0.5);
          mazda.position.x = MX - d;
          p.x = 236.8 - d; p.z = -62 + Math.sin(u * 5) * Math.min(1, d / 6) * 1.2;
          p.y = 0.3 + (d > 0 ? Math.abs(Math.sin(u * 10)) * 0.5 : 0);
          p.hx = -1; p.hz = 0;
          G.sceneCam = [247, 3.2, -53, 234 - d * 0.8, 1.4, -62.5];
          return u > 3.2;
        }
        return false;
      },
    });
  }

  // ================= záchytné body a nápovědy
  L.zone(110, 0, 150, 6, N);
  L.zone(116, 0, 50, 6, E);
  L.zone(240, 0, 44, 6, N);
  L.zone(246, 0, -48, 5, N);
  L.tip(-22, 96, 30, 192, 0, 'Na lavičce přišlo zdřímnutí a už je po poledni! Rychle přes park ke škole.');
  L.tip(30, 140, 112, 160, 0, 'Semínka vedou parkem. Pozor na nohy a na pavouky v trávě.');
  L.tip(112, 36, 240, 52, 0, 'Cyklista! Uhni mu z cesty.');
  L.tip(238, -24, 254, 8, 0, 'Za přechodem je škola. Počkej na mezeru mezi auty.');
  L.tip(196, -100, 310, -52, 0, 'Modrá budova s oranžovým vchodem je škola. Běž ke dveřím!');
}
