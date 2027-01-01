// Level 2 ve 3D: sídliště podle půdorysu (Pudorysy levelu/Pudorys Level 2.png).
// Souřadnice: x na východ, z na jih, y nahoru, zem je y = 0. Start je u prosklených dveří domu,
// cíl na tramvajové zastávce v Poděbradské. Okolí domu drží měřítko mapy, cesta přes sídliště je zkrácená.
import { HD } from './hdset.js';
import { hdCar, empty } from './hdcar.js';
import { facade, faceUV, binMesh } from './hdlife.js';
import { makeWater } from './hdworld.js';
import * as SND from './hdsound.js';
export function buildWorld2(L) {
  const { THREE, M, hard, touch } = L;
  const N = -Math.PI / 2, E = 0, W = Math.PI;   // kam se dívá kamera
  const GRASS = 0x86c97a, ROAD = 0x5d6168, PAVE = 0xcdb184, BRICK = 0xb07f68, WOOD = 0x9c6b3f;   // žlutá dlažba dvorku, červenohnědá na ulici

  // ---------- pomůcky
  const deco = (x0, y0, z0, x1, y1, z1, color, o = {}) => L.block(x0, y0, z0, x1, y1, z1, color, { ghost: true, ...o });
  // plocha položená na zemi: silnice, chodník, čára
  const paverTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#8f8778'; g.fillRect(0, 0, 128, 128);
    let k = 3;
    for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) {
      k = (k * 16807) % 2147483647;
      const v = 215 + (k % 40);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x * 32 + (y % 2 ? 16 : 0) + 1, y * 16 + 1, 30, 14);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.kind = 'paver'; return t;
  })();
  // zámková dlažba: kostka 1 x 0,5 jednotky
  function pavers(x0, z0, x1, z1, color, h) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95, map: paverTex.clone() });
    mat.map.repeat.set((x1 - x0) / 4, (z1 - z0) / 4); mat.map.needsUpdate = true;
    return deco(x0, 0, z0, x1, h, z1, color, { mat, cast: false });
  }
  const pad = (x0, z0, x1, z1, color, h = 0.03, tex) => (tex ? pavers(x0, z0, x1, z1, color, h) : deco(x0, 0, z0, x1, h, z1, color, { cast: false }));
  // keř; křeček jím proběhne
  const bush = (x, z, s = 1, color = 0x3f8f45) => L.put(M.sph(1.6 * s, color, 1.2, 0.8, 1.1), x, 1.1 * s, z);
  // nízká černá lampa u cesty
  function bollard(x, z) {
    L.put(M.cyl(0.28, 2.4, 0x26292d), x, 1.2, z);
    L.put(M.cyl(0.3, 0.3, 0xfff3c4), x, 2.5, z, false);
  }
  // litinový sloupek s koulí
  function post(x, z) {
    L.put(M.cyl(0.26, 3, 0x26292d), x, 1.5, z);
    L.put(M.sph(0.42, 0x26292d), x, 3.2, z);
  }
  // betonová lavice s dřevěným sedákem, dá se na ni vyskočit
  function slab(x0, z0, x1, z1) {
    L.block(x0, 0, z0, x1, 1.5, z1, 0x9a9790);
    deco(x0 - 0.1, 1.5, z0 - 0.1, x1 + 0.1, 1.75, z1 + 0.1, 0x7a4a2c);
    L.block(x0, 1.5, z0, x1, 1.75, z1, 0, { hide: true });
  }
  function boulder(x, z, s) {
    const m = L.put(M.sph(s, 0x8f9194, 1.25, 0.75, 1), x, s * 0.55, z);
    m.rotation.y = x;
    L.block(x - s, 0, z - s * 0.8, x + s, s * 1.2, z + s * 0.8, 0, { hide: true });
  }
  function bin(x, z, color) {
    if (HD.pbr) { L.put(binMesh(color), x, 0, z); L.block(x - 0.9, 0, z - 0.9, x + 0.9, 4.4, z + 0.9, 0, { hide: true }); return; }
    L.put(M.cyl(0.9, 2.6, color, 1.05), x, 1.3, z);
    L.block(x - 0.8, 0, z - 0.8, x + 0.8, 2.6, z + 0.8, 0, { hide: true });
  }
  function sign(x, z, side, color) {
    const H = HD.pbr ? 13 : 8, W = HD.pbr ? 3.2 : 2.2;
    L.put(M.cyl(0.14, H, 0x8c97a1), x, H / 2, z, false);
    turn(L.put(M.box(W, W, 0.12, color), x, H, z, false), FACE[side]);
  }
  const unseen = (x0, z0, x1, z1, h = 30) => L.block(x0, 0, z0, x1, h, z1, 0, { hide: true });
  const turn = (mesh, rotY) => { mesh.rotation.y = rotY; return mesh; };
  const RED_POST = 0xc2332d;
  const FACE = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 };
  const label = (text, x, y, z, side, opts) => turn(L.label(text, x, y, z, opts), FACE[side]);
  let ts = 11;
  const rnd = () => (ts = (ts * 16807) % 2147483647) / 2147483647;

  const PLAIN = new Set([0xf4f1ea, 0xbcd0ec, 0xe0502f, 0xb5503c, 0xb5392f]);   // domy s vlastním vchodem nebo nápisy: bez balkonů
  const winTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x * 3 + y * 5) % 7 === 0 ? '#ffe9a8' : '#6f8fb0'; g.fillRect(x * 32 + 7, y * 32 + 8, 18, 16); }
    const t = new THREE.CanvasTexture(c); t.userData.kind = 'win'; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  // panelák: kvádr s okny, čtyři okna a čtyři patra na 48 jednotek
  function house(x0, z0, x1, z1, h, color, o = {}) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, map: winTex.clone() });
    mat.map.repeat.set(Math.max(x1 - x0, z1 - z0) / 48, h / 48);
    mat.map.needsUpdate = true;
    const wall = L.block(x0, 0, z0, x1, h, z1, color, { mat, ghost: !!o.far, cast: !o.far });
    if (HD.pbr) { faceUV(wall.mesh || wall, x0, z0, x1, z1, h); facade(L, x0, z0, x1, z1, h, color, { plain: PLAIN.has(color), ...o }); }
    deco(x0 - 0.15, 0, z0 - 0.15, x1 + 0.15, 1.6, z1 + 0.15, 0x8f8a84, { cast: false });   // sokl
  }

  const meshTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.strokeStyle = '#7d8790'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke();
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  // pletivo mezi dvěma body na jedné ose, se sloupky; křeček ani kamera skrz neprojdou
  function fence(x0, z0, x1, z1, h) {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), len = alongX ? x1 - x0 : z1 - z0;
    const mat = new THREE.MeshBasicMaterial({ map: meshTex.clone(), transparent: true, side: THREE.DoubleSide, alphaTest: 0.3 });
    mat.map.repeat.set(len / 1.2, h / 1.2); mat.map.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), mat);
    if (!alongX) m.rotation.y = Math.PI / 2;
    L.put(m, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, false);
    if (alongX) L.block(x0, 0, z0 - 0.2, x1, h, z0 + 0.2, 0, { hide: true });
    else L.block(x0 - 0.2, 0, z0, x0 + 0.2, h, z1, 0, { hide: true });
    for (let i = 0, n = Math.max(1, Math.round(len / 9)); i <= n; i++) {
      const k = i / n;
      L.put(M.cyl(0.22, h + 0.3, 0x59626b), x0 + (x1 - x0) * k, (h + 0.3) / 2, z0 + (z1 - z0) * k, false);
    }
  }

  // auto: předek míří k -z
  function carMesh(color) {
    if (HD.pbr) return hdCar(color);
    const g = new THREE.Group();
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    add(M.box(4.4, 1.6, 10.4, color), 0, 1.8, 0);
    add(M.box(4.0, 1.5, 5.6, color), 0, 3.3, 0.5);
    add(M.box(4.06, 1.0, 5.0, 0x26323d), 0, 3.35, 0.5);
    add(M.box(3.5, 1.0, 5.66, 0x26323d), 0, 3.35, 0.5);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(M.cyl(1.0, 0.8, 0x1d1f22), sx * 1.9, 1.0, sz * 3.3).rotation.z = Math.PI / 2;
    for (const sx of [-1, 1]) {
      add(M.box(0.9, 0.5, 0.2, 0xfff3b0), sx * 1.5, 2.0, -5.2);
      add(M.box(0.9, 0.5, 0.2, 0xd6303a), sx * 1.5, 2.0, 5.2);
    }
    return g;
  }
  // v realistickém vzhledu je zelená jenom tátova Mazda
  const CAR_COLORS = HD.pbr ? [0xf2c230, 0xd6303a, 0x2f6fb5, 0xf2f2f0, 0xf5b81c, 0x3a3f45, 0x9aa4ad, 0xe0662a, 0x7a4fb5] : [0xd6303a, 0x2f6fb5, 0xf2f2f0, 0x3a3f45, 0xf2c94c, 0x9aa4ad, 0x2b8a3e, 0x7a4fb5];
  let carNo = 0;
  const nextColor = () => CAR_COLORS[carNo++ % CAR_COLORS.length];
  // zaparkované auto; pod podvozkem křeček proběhne. rot 0 = předek k severu, Math.PI / 2 = k západu
  function parked(x, z, rot, color = nextColor(), solid = true) {
    const m = L.put(empty(carMesh(color)), x, 0, z);
    m.rotation.y = rot;
    const side = Math.abs(Math.sin(rot)) > 0.5, A = HD.pbr ? 11.1 : 5.2, B = HD.pbr ? 4.5 : 2.2, lx = side ? A : B, lz = side ? B : A;
    if (solid) L.block(x - lx, HD.pbr ? 1.7 : 1.0, z - lz, x + lx, HD.pbr ? 8.4 : 4.05, z + lz, 0, { hide: true });
  }
  // jedoucí auta v pruhu podél osy z; dir -1 jede na sever
  // cross: [z přechodu, za jak dlouho doběhne křeček k tomuto pruhu]; mezery v obou pruzích pak na sebe navazují
  function traffic(x, dir, n, z0, z1, k = 1, cross = null) {
    const speed = 5.5 * L.speed * k;
    for (let i = 0; i < n; i++) {
      const mesh = L.put(carMesh(nextColor()), x, 0, z0);
      if (dir > 0) mesh.rotation.y = Math.PI;
      L.mover({ mesh, x, y: 0, z: cross && HD.pbr ? z0 + ((((cross[0] + dir * (11.6 - speed * cross[1]) - z0 + ((z1 - z0) * i) / n) % (z1 - z0)) + (z1 - z0)) % (z1 - z0)) + (rnd() - 0.5) * 5 : z0 + (z1 - z0) * ((i + rnd() * 0.35) / n), axis: 'z', min: z0, max: z1, speed: speed * dir, w: HD.pbr ? 9 : 4.2, h: HD.pbr ? 8.4 : 4, d: HD.pbr ? 22 : 10.2 });
    }
  }

  function tree(x, z, s = 1, crown = 0x4f9d4a, crown2 = 0x5fb558) {
    if (HD.pbr) s *= 1.3;
    L.put(M.cyl(0.9 * s, 9 * s, 0x7a5236), x, 4.5 * s, z).userData.tree = { x, z, s, c: crown, c2: crown2 };   // v HD ho nahradí skutečný strom
    L.put(M.sph(5 * s, crown, 1, 1.1, 1), x, 12 * s, z).userData.ofTree = true;
    L.put(M.sph(3.4 * s, crown2, 1, 1, 1), x + 2.5 * s, 15 * s, z + 1.5 * s).userData.ofTree = true;
    L.put(M.sph(3 * s, crown2, 1, 1, 1), x - 2.6 * s, 13.5 * s, z - 1.8 * s).userData.ofTree = true;
    L.block(x - 0.8 * s, 0, z - 0.8 * s, x + 0.8 * s, 8 * s, z + 0.8 * s, 0, { hide: true });
  }
  // přechod přes silnici vedoucí podél osy z
  function zebra(x0, x1, z0, z1) {
    for (let x = x0 + 0.8; x < x1 - 1; x += 3.2) pad(x, z0, x + 1.7, z1, 0xf4f4f0, 0.06);
  }
  // garáž z pletiva s dřevěnou pergolou nahoře
  function pergola(x0, z0, x1, z1) {
    pad(x0, z0, x1, z1, 0x9a9da1, 0.04);
    const H = R ? 11.5 : 7;
    fence(x0, z0, x1, z0, H); fence(x0, z1, x1, z1, H); fence(x0, z0, x0, z1, H); fence(x1, z0, x1, z1, H);
    for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / Math.round((x1 - x0) / 6)) deco(x - 0.3, H + 0.3, z0 - 1, x + 0.3, H + 0.9, z1 + 1, WOOD);
    for (const z of [z0, (z0 + z1) / 2, z1]) deco(x0 - 1, H - 0.2, z - 0.35, x1 + 1, H + 0.3, z + 0.35, 0x7d5230);
  }

  // v realistickém vzhledu jsou auta, tramvaje, dveře a zastávky ve skutečném poměru k lidem, a tím i silnice
  const R = HD.pbr, DH = R ? 11.8 : 9.6, EX = R ? -56.5 : -61;
  L.sky(0xa9d4f2, 130, 290);
  L.bounds(-20);
  // tráva pod vším, na ni se pokládají cesty
  L.block(-470, -1, -300, 130, 0, 170, GRASS, { cast: false });

  // ================= u domu: dvorek, parčík, parkoviště
  house(-18, -8, 17, 36, 50, 0xf4f1ea, { avoid: (s, a, b, y) => s === 2 && y < 11 && b > 3 && a < 15 });                 // barák Natálky a Terezky: bílá fasáda, nahoře červená
  deco(-18.25, 37, -8.25, 17.25, 50.3, 36.25, 0xb4513e);
  deco(15.2, 4.2, 30.2, 17.6, 6.6, 32, 0xc92a2a);
  label('317', 17.66, 5.4, 31.1, 'w', { size: 1.1, color: '#ffffff' });
  deco(17, 0, 23, 21, 0.12, 31, 0x2f3338, { cast: false });   // rohož před dveřmi
  house(-27, -97, 100, -8, 62, 0xf4f1ea, { plain: false, bal: 0xd2a42a, noDoor: true });               // velký dům na severu
  if (!HD.pbr) for (let x = 28; x < 96; x += 18) for (const y of [14, 26, 38, 50]) deco(x, y, -8, x + 9, y + 3.2, -5.6, 0xe9b824);   // žluté balkony
  house(63, 33, 104, 101, 56, 0xd5e3ee);                // další baráky
  // prosklené dveře, kterými křeček v levelu 1 vyběhl
  deco(17, 0, 22.6, 17.35, DH, 31.4, 0x4a4f55);
  deco(17.3, 0.3, 23.2, 17.45, DH - 0.6, 30.8, 0, { mat: L.glass(0.45), cast: false });
  deco(17.3, 0.3, 26.9, 17.5, DH - 0.6, 27.1, 0x4a4f55);
  deco(17, DH + 0.3, 21.6, 20.5, DH + 0.7, 32.4, 0x6c7680);
  label('Náš dům', 17.5, DH + 2, 27, 'w', { size: 1.5, color: '#d6336c' });
  pad(17, 20, 30, 34, PAVE, 0.04, 'tile');
  pad(22, 34, 30, 123, PAVE, 0.04, 'tile');              // chodník dvorkem na jih
  pad(-33, 36, 22, 42, PAVE, 0.04, 'tile');              // průchod mezi domem a garáží
  pad(-44, -97, -33, 123, PAVE, 0.04, 'tile');           // chodník podél parkoviště
  pad(-33, 117, 110, 123, BRICK, 0.045, 'tile');          // chodník u jižní ulice
  pad(EX, 123, 110, 143, ROAD);
  pad(EX, -122, 110, -100, ROAD);                       // ulice na severu
  pad(-44, -100, 110, -97, BRICK, 0.04, 'tile');
  pergola(22, -8, 80, 6.4);
  pergola(-31, 42, 16, 97.5);
  for (const [x, z, r] of R ? [[36, -0.8, Math.PI / 2], [64, -0.8, -Math.PI / 2], [-19, 52, Math.PI / 2], [-19, 64, Math.PI / 2], [-19, 88, Math.PI / 2], [4, 58, -Math.PI / 2], [4, 78, -Math.PI / 2]] : [[32, -1, 0], [41, -1, 0], [62, -1, 0], [71, -1, 0], [-24, 52, Math.PI / 2], [-24, 60, Math.PI / 2], [-24, 76, Math.PI / 2], [8, 60, -Math.PI / 2], [8, 84, -Math.PI / 2]]) parked(x, z, r, nextColor(), false);

  // dvorek: keře podél cesty, lampičky, koš
  for (let z = 46; z < 96; z += 3.4) bush(19.2, z, 0.95 + (z % 2) * 0.1, 0x2f7a3a);
  for (const [x, z, s, c] of [[33, 12, 1.2, 0x2f7a3a], [36, 14, 0.9, 0x4f9d4a], [50, 12, 1.3, 0x3f8f45], [58, 14, 1, 0x7a8f3a], [60, 40, 1.1, 0x2f7a3a], [33, 60, 1, 0x4f9d4a], [34, 100, 1.2, 0x2f7a3a], [58, 100, 1, 0x7a8f3a], [-22, 39.5, 0, 0]]) if (s) bush(x, z, s, c);
  for (const z of [36, 52, 68, 84, 100, 116]) bollard(31, z);
  for (const x of [8, -8, -24]) bollard(x, 35.4);
  bin(32, 44, 0x4f8f4a);
  L.put(M.cyl(0.12, 4.4, 0x8c97a1), 32, 2.2, 47, false);
  deco(31.4, 3.2, 46.8, 32.6, 4.8, 47.2, 0x2b8a3e);
  // vjezd do garáží z ulice: tmavá vrata a značky
  deco(-18.3, 0, 8, -18, 8.4, 22, 0x3a4046);
  for (let i = 0; i < 9; i++) deco(-18.36, 0.6 + i * 0.85, 8, -18.3, 0.7 + i * 0.85, 22, 0x2b3035, { cast: false });
  for (const [z, c] of [[11, 0xd62828], [13.6, 0xf4f4f0], [16.2, 0xd62828]]) turn(L.put(M.cyl(1, 0.1, c), -18.4, 10, z, false), 0).rotation.z = Math.PI / 2;
  pad(-33, 8, -18, 22, 0xa4604e, 0.045, 'tile');
  // parčík: jezírko, lavička, sakury
  const water = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 0.12, 28), new THREE.MeshStandardMaterial({ color: 0x4aa3df, roughness: 0.15, metalness: 0.2 }));
  water.scale.set(1.15, 1, 0.8);
  if (HD.waves) L.put(makeWater(7.6, 5.4), 43, 0.1, 23, false); else L.put(water, 43, 0.06, 23, false);
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571 + 0.2, s = 0.6 + rnd() * 0.5;
    L.put(M.sph(s, 0x9a9d9f, 1, 0.6, 1), 43 + Math.cos(a) * 8, 0.2, 23 + Math.sin(a) * 5.7);
  }
  for (const [x, z] of [[41, 21.5], [45.5, 24.5]]) L.put(M.cyl(0.9, 0.06, 0x3f9b4b), x, 0.15, z, false);
  // lavička: sedák je pevný, dá se na něj vyskočit
  L.block(53, 1.7, 21, 56.4, 2.1, 34, WOOD);
  deco(56.2, 2.1, 21, 56.7, 4.4, 34, WOOD);
  for (const z of [22, 33]) { deco(53.2, 0, z - 0.25, 53.7, 1.7, z + 0.25, 0x4d5257); deco(55.9, 0, z - 0.25, 56.4, 1.7, z + 0.25, 0x4d5257); }
  L.carrot(54.7, 3, 27.5);
  tree(54, 45, 0.9, 0xf7a8c8, 0xffc4dc);
  tree(54, 63.6, 1, 0xf48fb8, 0xffc4dc);
  tree(40, 96, 1.1); tree(48, 110, 0.8); tree(92, 16, 1); tree(74, 22, 0.8); tree(90, 110, 1);
  // spadané okvětní lístky
  for (let i = 0; i < 26; i++) L.put(M.sph(0.22, 0xffc4dc, 1, 0.25, 1), 46 + rnd() * 16, 0.06, 38 + rnd() * 32, false);
  for (let i = 0; i < 8; i++) L.seed(43 + Math.cos(i * 0.785) * 10.5, 1, 23 + Math.sin(i * 0.785) * 8);
  for (const z of [50, 57, 70, 78]) L.seed(47, 1, z);
  L.roamer(44, 0, 88, [32, 74, 60, 116], false);

  // parkoviště kolmo k ulici Pod Harfou
  pad(EX, -80, R ? -45.4 : -49, 50, 0x74787e);
  if (R) [-60, -31.5, 2.5, 31].forEach((z, i) => parked(-51, z, i % 2 ? Math.PI : 0));   // skutečně velká auta stojí podélně
  else [-67.1, -61.3, -55.6, -49.9, -43.5, -37.8, -20.2, -14.7, -9, -3.2, 18.8, 24.2, 29.9, 35.8].forEach((z) => parked(-55, z, Math.PI / 2));
  for (const z of R ? [-75.5, -45.7, -14.5, 16.8, 45.6] : [-75, -29.6, 7.9, 45.5]) { const x = R ? -51 : -55; tree(x, z, 0.85); pad(x - 3, z - (R ? 1.8 : 2.6), x + 3, z + (R ? 1.8 : 2.6), GRASS, 0.05); }
  for (const z of R ? [-60, -31.5, 2.5] : [-55.6, -14.7, 24.2]) for (const x of R ? [-53.5, -51, -48.5] : [-58, -55, -52]) L.seed(x, 0.6, z);

  // ulice Pod Harfou
  pad(-78, -300, EX, 170, ROAD);
  for (let z = -296; z < 166; z += 12) pad(R ? -67.5 : -69.7, z, R ? -67 : -69.3, z + 6, 0xf4f4f0, 0.05);
  pad(-86, -210, -78, 150, BRICK, 0.04, 'tile');
  zebra(-78, EX, -95, -85);
  zebra(-78, EX, 126, 134);
  sign(EX + 1, -84, 'n', 0x1c6fd1); sign(-79, -96, 's', 0x1c6fd1);
  traffic(R ? -61.8 : -65.2, -1, 6, -290, 165, 1, [-90, 0]);
  traffic(R ? -72.7 : -73.8, 1, 6, -290, 165, 1, [-90, 1.5]);
  for (const [x, z, s] of [[-45.5, -97.5, 'n'], [-80, -83.5, 's']]) {
    L.put(M.cyl(0.2, 9, 0x59626b), x, 4.5, z, false);
    label('Pod Harfou', x, 9.6, z + (s === 'n' ? 0.3 : -0.3), s, { size: 1.3, color: '#ffffff', bg: '#c92a2a' });
  }

  // hranice dvorku
  unseen(106, -124, 106.5, 146);
  unseen(-86, 146, 106, 146.5);
  unseen(-61, -124.5, 106, -124);
  unseen(-61.5, -200, -61, -124);
  unseen(-110, -200.5, -61, -200);
  L.block(-98, 0, 50, -96, 5, 146, 0x3f8f45);           // živý plot za chodníkem
  unseen(-98, 50, -96, 146);
  unseen(-98, 146, -86, 146.5);

  // ================= sídliště: cesta kolem baráků k tátovu domu
  house(-250, -128, -120, 50, 62, 0xd9cfc0);
  house(-120, -60, -96, 50, 62, 0xd9cfc0);            // křídlo baráku, před ním je náměstíčko
  house(-250, 60, -100, 146, 62, 0xe4cfd0, { far: true });
  house(-250, -232, -110, -180, R ? 192 : 150, 0xe58a2b, { noDoor: true, bal: 0xe6e2d8, avoid: (s, a, b, y) => s === 0 && a < 88 && b > 52 && y < 20 });          // tátův barák, 12 pater, oranžová fasáda
  house(-110, -200, -96, -180, R ? 170 : 132, 0xb5392f);           // červená věž na rohu
  house(-128, -138, -116, -126, 104, 0xb5392f);          // červená věž u náměstíčka
  label('Tátův dům', -180, R ? 18.4 : 16, -179.6, 'n', { size: 4, color: '#1f4f82' });
  label('12 pater', -180, R ? 13.8 : 11.4, -179.6, 'n', { size: 2.2, color: '#1f4f82' });
  deco(-186, 0, -180.4, -174, DH, -179.9, 0x4a4f55);
  deco(-185, 0.3, -180, -175, DH - 0.6, -179.8, 0, { mat: L.glass(0.5), cast: false });
  deco(-172.6, 3.4, -180.3, -170.2, 6.2, -180, 0x9aa3ab);   // zvonky
  for (let i = 0; i < 5; i++) deco(-172.3, 3.7 + i * 0.5, -180.34, -170.5, 3.95 + i * 0.5, -180.3, 0xd9dde1, { cast: false });
  for (let i = 0; i < 4; i++) L.put(M.sph(0.9, 0xa9a69f, 0.45, 1, 1.2), -168 + i * 0.9, 0.2, -176);   // betonový stojan na kola
  fence(-150, -178, -141, -178, 5); fence(-150, -171, -141, -171, 5); fence(-150, -178, -150, -171, 5); fence(-141, -178, -141, -171, 5);
  deco(-150.6, 5, -178.6, -140.4, 5.4, -170.4, 0x7d5230);
  for (const x of [-148, -145.5, -143]) L.put(M.cyl(0.9, 2.6, 0x3a3f45), x, 1.3, -174.5, false);

  // náměstíčko mezi barákem a ulicí Pod Harfou: červená socha, balvany a lavice
  pad(-120, -128, -86, -60, BRICK, 0.045, 'tile');
  {
    const RED = 0xc2332d, DARK = 0x5e1814, g = new THREE.Group();
    const part = (parent, w, h, d, x, y, z, color = RED) => { const m = M.box(w, h, d, color); m.position.set(x, y, z); parent.add(m); return m; };
    // nakloněný sloup z ocelového profilu s oválnými otvory
    const col = new THREE.Group();
    part(col, 3, 18, 0.5, 0, 0, 0);
    part(col, 0.4, 18, 2, -1.5, 0, 0); part(col, 0.4, 18, 2, 1.5, 0, 0);
    for (const y of [-6.5, -1, 5]) part(col, 0.8, 2.6, 0.56, 0.2, y, 0, DARK);
    col.position.set(-0.6, 8.6, 0); col.rotation.z = -0.2;
    g.add(col);
    // nahoře zkřížené trámy a plech
    const top = new THREE.Group();
    const beam = (len, rz, ry, x, y, z) => {
      const b = new THREE.Group();
      part(b, len, 0.5, 2.8, 0, 0, 0);
      part(b, len, 1.6, 0.4, 0, 0.6, -1.4); part(b, len, 1.6, 0.4, 0, 0.6, 1.4);
      part(b, 2.4, 0.56, 0.9, len * 0.28, 0, 0, DARK);
      b.position.set(x, y, z); b.rotation.set(0, ry, rz);
      top.add(b);
    };
    beam(17, 0.72, 0.15, 0.5, 0.5, 0.6);
    beam(16, -0.3, -0.5, 0.8, -0.6, -0.4);
    beam(13, -1.05, 0.7, -1, 1.4, 0);
    part(top, 7, 0.5, 6, -2.4, 3.4, 0.5).rotation.set(0.5, 0.3, -0.35);
    top.position.set(1.4, 18.6, 0);
    g.add(top);
    L.put(g, -100, 0, -95).rotation.y = 0.5;
    L.block(-102.2, 0, -96.6, -98.2, 17, -93.6, 0, { hide: true });
  }
  boulder(-95, -90, 2.2); boulder(-106, -86, 1.6); boulder(-108, -102, 1.3); boulder(-92, -105, 1.5);
  slab(-113, -84, -105, -82); slab(-97, -113, -95, -106); slab(-111, -117, -105, -115);
  for (const z of [-124, -114, -104, -80, -70]) post(-86.8, z);
  bin(-90, -78, 0x4d5257);
  tree(-112, -72, 0.75); tree(-112, -123, 0.75);
  for (const [x, z] of [[-112, -72], [-112, -123]]) pad(x - 2.4, z - 2.4, x + 2.4, z + 2.4, 0x4d5257, 0.06);   // mříž u stromu
  for (const [x, z] of [[-97, -99], [-104, -92], [-99, -88], [-110, -108]]) L.put(M.cyl(0.55, 0.08, 0xdfeaf2), x, 0.08, z, false);   // světla v dlažbě
  // červený rozcestník
  L.put(M.cyl(0.3, 9, RED_POST), -89, 4.5, -65);
  for (const [y, dx] of [[8, 1.6], [6.8, -1.6], [5.6, 1.6]]) deco(-89 + Math.min(0, dx * 2), y, -65.15, -89 + Math.max(0, dx * 2), y + 0.9, -64.85, RED_POST);
  L.block(-90.2, 0, -66.2, -87.8, 1.2, -63.8, RED_POST);
  for (const [x, z, y] of [[-95, -90, 4], [-106, -86, 3.4]]) L.seed(x, y, z);
  for (const x of [-111, -109, -107]) L.seed(x, 2.8, -83);
  L.carrot(-96, 3, -109.5);

  pad(-320, -146, -86, -140, BRICK, 0.045, 'tile');       // chodník, po kterém se běží
  pad(-86, -160, -78, -146, ROAD, 0.05);
  pad(-262, -160, -86, -146, 0x9c5a4c, 0.05, 'tile');     // ulice do dvora je z červené dlažby
  pad(-262, -166, -86, -160, BRICK, 0.04, 'tile');
  pad(-186, -180, -174, -166, BRICK, 0.04, 'tile');
  for (const x of [-120, -160, -215]) parked(x, R ? -155.3 : -157, Math.PI / 2);
  parked(R ? -245 : -240, R ? -155.3 : -150, -Math.PI / 2);
  tree(-150, -134, 0.8); tree(-200, -134, 0.9); tree(-256, -172, 1); tree(-282, -176, 1.1); tree(-300, -190, 0.9); tree(-91, -40, 0.8); tree(-91, 10, 0.9);
  // lampy podél chodníku
  for (const x of [-110, -170, -230, -290]) {
    const H = R ? 20 : 11;
    L.put(M.cyl(0.22, H, 0x59626b), x, H / 2, -139, false);
    deco(x - 0.3, H - 0.2, -142, x + 0.3, H + 0.2, -138.6, 0x59626b);
    L.put(M.sph(0.5, 0xfff3c4), x, H - 0.4, -141.6, false);
  }

  // hřiště s pletivem: vlevo od cesty, na konci dvora (podle leteckého snímku)
  pad(-302, -126, -264, -92, 0x3fa56a, 0.05);
  pad(-283.2, -126, -282.8, -92, 0xf4f4f0, 0.07);
  pad(-302, -126, -264, -125.6, 0xf4f4f0, 0.07); pad(-302, -92.4, -264, -92, 0xf4f4f0, 0.07);
  pad(-302, -126, -301.6, -92, 0xf4f4f0, 0.07); pad(-264.4, -126, -264, -92, 0xf4f4f0, 0.07);
  fence(-302, -92, -264, -92, 9); fence(-302, -126, -302, -92, 9); fence(-264, -126, -264, -92, 9);
  fence(-302, -126, -289, -126, 9); fence(-277, -126, -264, -126, 9);   // uprostřed je branka
  for (const [x, dir] of [[-300.6, 1], [-265.4, -1]]) {
    L.put(M.cyl(0.3, 10, 0x59626b), x, 5, -109, false);
    deco(x + dir * 0.2, 8.4, -111.2, x + dir * 0.5, 11.6, -106.8, 0xf4f4f0);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.09, 8, 20), new THREE.MeshStandardMaterial({ color: 0xe8590c }));
    hoop.rotation.x = Math.PI / 2;
    L.put(hoop, x + dir * 1.5, 8.8, -109, false);
  }
  if (!HD.pbr) L.put(M.sph(1.1, 0xe8590c), -272, 1.1, -100);
  for (let i = 0; i < 8; i++) L.seed(-283 + Math.cos(i * 0.785) * 7, 1, -109 + Math.sin(i * 0.785) * 7);
  L.carrot(-283, 1.2, -109);
  label('Hřiště', -283, 10.4, -126.3, 's', { size: 1.6, color: '#2b6a3f' });
  pad(-289, -140, -277, -126, BRICK, 0.045, 'tile');      // cestička k brance
  tree(-308, -100, 0.9); tree(-258, -100, 0.9); tree(-308, -120, 0.8);

  // hranice sídliště
  unseen(-320, -206.5, -250, -206);
  for (const [x0, x1] of [[-320, -289], [-277, -250]]) { L.block(x0, 0, -130, x1, 5, -128, 0x3f8f45); unseen(x0, -130, x1, -128); }
  unseen(-320, -88.5, -250, -88);
  unseen(-289, -128, -288.5, -126); unseen(-277.5, -128, -277, -126);

  // ================= Poděbradská a tramvajová zastávka
  house(-370, -142, -320, 150, 48, 0xe8d9c4);            // řadová zástavba, čtyři patra s balkony
  house(-370, -290, -320, -160, 48, 0xe6dccb);
  // domy jsou spojené, cesta vede podchodem pod nimi
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0xe7dbc8, roughness: 0.9, map: winTex.clone() });
    mat.map.repeat.set(18 / 48, 36 / 48); mat.map.offset.set(0.02, 0.25); mat.map.needsUpdate = true;
    deco(-370, 12, -160, -320, 48, -142, 0xe7dbc8, { mat });
    deco(-370.2, 11.4, -160, -319.8, 12.6, -142, 0xb5392f);                      // červený překlad nad podchodem
    for (const z of [-160, -142.3]) deco(-370.2, 0, z, -319.8, 12, z + 0.3, 0xb9a48c, { cast: false });   // stěny podchodu
    for (const x of [-360, -345, -330]) deco(x - 2, 11.1, -152.2, x + 2, 11.4, -149.8, 0xfff3c4, { cast: false });   // světla
  }
  if (!HD.pbr) for (let z = -124; z < 0; z += 16) for (const y of [14, 26, 38]) deco(-372.2, y, z, -370, y + 3, z + 7, 0x8c97a1);
  if (!HD.pbr) for (let z = -280; z < -176; z += 16) for (const y of [14, 26, 38]) deco(-372.2, y, z, -370, y + 3, z + 7, 0x8c97a1);
  pad(-370, -160, -320, -142, BRICK, 0.045, 'tile');      // podchod
  pad(R ? -377.5 : -382, -300, -370, 20, BRICK, 0.04, 'tile');
  pad(-398, -300, R ? -377.5 : -382, 20, ROAD);
  for (let z = -296; z < 16; z += 12) pad(R ? -388 : -390.2, z, R ? -387.6 : -389.8, z + 6, 0xf4f4f0, 0.05);
  zebra(-398, R ? -377.5 : -382, -208, -198);
  pad(-432, -300, -398, 20, 0x8d8578, 0.035);            // kolejiště
  for (const x of R ? [-415.7, -408.3, -427.7, -420.3] : [-415.2, -408.8, -427.2, -420.8]) deco(x - 0.15, 0, -300, x + 0.15, 0.22, 20, 0x4d5257, { cast: false });
  pad(-452, -300, -432, 20, ROAD);
  // nástupiště; kdo na něj vyběhne, je v cíli
  L.block(-406, 0, -235, -398.4, 0.6, -170, 0xcfd3d6, { cast: false });
  deco(-399.2, 0.6, -235, -398.6, 0.63, -170, 0xf2c94c, { cast: false });
  // přístřešek a cedule
  for (const z of [-226, -214]) deco(-405.6, 0.6, z - 0.2, -405.2, R ? 13 : 8, z + 0.2, 0x59626b);
  deco(-405.8, R ? 13 : 8, -227, -401.6, R ? 13.3 : 8.3, -213, 0x59626b);
  deco(-405.7, 1, -226, -405.5, R ? 13 : 8, -214, 0, { mat: L.glass(0.3), cast: false });
  deco(-405, R ? 3.2 : 1.9, -224, -403.6, R ? 3.5 : 2.2, -216, WOOD);
  L.put(M.cyl(0.2, R ? 14 : 10, 0x59626b), -399.6, R ? 7.6 : 5.6, -190, false);
  label('Zastávka', -399.4, R ? 14.6 : 10.6, -190, 'w', { size: 1.5, color: '#ffffff', bg: '#c92a2a' });
  label('Zastávka', -399.8, R ? 14.6 : 10.6, -190, 'e', { size: 1.5, color: '#ffffff', bg: '#c92a2a' });

  // tramvaj: červený spodek, krémový vršek
  function tramMesh() {
    const g = new THREE.Group();
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    add(M.box(7.4, 3.6, 27, 0xc92a2a), 0, 2.9, 0);
    add(M.box(7.4, 4.6, 27, 0xf3e9d2), 0, 7, 0);
    add(M.box(7.5, 2.6, 24, 0x26323d), 0, 6.8, 0);
    add(M.box(6.6, 2.6, 27.1, 0x26323d), 0, 6.8, 0);
    add(M.box(6.8, 0.5, 26, 0x8c97a1), 0, 9.5, 0);
    add(M.box(0.2, 3, 0.2, 0x3a3f45), 0, 11, 3);
    add(M.box(3, 0.15, 0.2, 0x3a3f45), 0, 12.5, 3);
    g.userData.doors = [-8, 0, 8].map((z) => {
      add(M.box(7.5, 6.4, 3, 0x1b1e22), 0, 4.6, z);                               // tma za dveřmi
      const d = add(M.box(7.56, 6.4, 3, 0xe0b23a), 0, 4.6, z);                     // dveře
      d.userData.z = z;
      return d;
    });
    for (const z of [-9, 9]) add(M.box(6.4, 1.1, 5, 0x2b2f36), 0, 0.6, z);
    if (R) for (const q of g.children) { q.userData.bevel = 0.22; q.scale.x *= 1.4; q.scale.y *= 1.75; q.position.y *= 1.75; }   // dveřmi projde dospělý
    if (R) g.userData.doors.forEach((d, i) => { d.scale.z *= 1.45; g.children[g.children.indexOf(d) - 1].scale.z *= 1.45; });
    return g;
  }
  const trams = [-218.5, -190.5].map((z) => L.put(tramMesh(), -412, 0, z));
  // cíl: kdo vyběhne na nástupiště, nastoupí nejbližšími dveřmi a tramvaj odjede
  {
    let door = null, dz = 0, ph = 0, t0 = 0;
    L.goal([-406, 0.5, -235, -398.4, 9, -170], {
      cam: [-399.5, 3.6, -190, -411, 3.2, -202],
      begin({ p, G }) {
        let best = 1e9;
        for (const tr of trams) for (const d of tr.userData.doors) {
          const z = tr.position.z + d.userData.z;
          if (Math.abs(z - p.z) < best) { best = Math.abs(z - p.z); door = d; dz = z; }
        }
        G.sceneCam = [-399.2, 3.4, dz + 8, -411, 3.4, dz - 2.5];
      },
      step(dt, { p, t, walkTo, sfx }) {
        if (ph === 0) { if (walkTo(-404.9, dz, dt, 5)) { ph = 1; t0 = t; p.hx = -1; p.hz = 0; } }
        else if (ph === 1) {                                                        // dveře se odsunou
          const k = Math.min(1, (t - t0) / 0.5);
          door.position.z = door.userData.z + (R ? 4.3 : 3) * k;
          if (k >= 1) { ph = 2; t0 = t; }
        } else if (ph === 2) {                                                      // hop dovnitř
          const k = Math.min(1, (t - t0) / 0.55);
          p.x = -404.9 - 4.9 * k; p.y = 0.6 + 0.8 * k + Math.sin(Math.PI * k) * 1.4;
          p.hx = -1; p.hz = 0; p.walking = true;
          if (k >= 1) { ph = 3; t0 = t; p.hidden = true; }
        } else if (ph === 3) {                                                      // dveře se zavřou
          const k = Math.min(1, (t - t0) / 0.5);
          door.position.z = door.userData.z + (R ? 4.3 : 3) * (1 - k);
          if (k >= 1) { ph = 4; t0 = t; sfx.ding(); SND.once('prujezd', p, 0.7, 60, 7); }
        } else {                                                                    // tramvaj odjíždí
          const d = (t - t0) * 16 * dt;
          for (const tr of trams) tr.position.z -= d;
          p.z -= d;
          if (t - t0 > 2.3) return true;
        }
        return false;
      },
    });
  }
  L.block(R ? -417.2 : -415.8, 0, -232.2, R ? -406.8 : -408.2, R ? 17 : 9.8, -176.8, 0, { hide: true });
  // druhá tramvaj jezdí po vzdálenější koleji, tam se křeček nedostane
  for (const k of [0, 1]) {
    const mesh = L.put(tramMesh(), -424, 0, 0);
    L.mover({ mesh, x: -424, y: 0, z: -100 + k * 28, axis: 'z', min: -330, max: 60, speed: 16, w: R ? 10.4 : 7.4, h: R ? 17 : 9.8, d: 27 });
  }
  traffic(R ? -382.6 : -386, -1, 5, -330, 60, R ? 1 : 1.05, [-203, 0]);
  traffic(R ? -393 : -394, -1, 5, -330, 60, R ? 1 : 0.9, [-203, 1.45]);
  traffic(-442, 1, 5, -330, 60, 1);
  // zábradlí kolem kolejí mimo nástupiště
  for (const [z0, z1] of [[-270, -235], [-170, -60]]) {
    deco(-398.5, 2.6, z0, -398.2, 2.9, z1, 0x59626b, { cast: false });
    deco(-398.5, 1.3, z0, -398.2, 1.5, z1, 0x59626b, { cast: false });
    unseen(-398.6, z0, -398.1, z1);
  }
  unseen(-406.4, -235, -406, -170);
  unseen(-420, -270.5, -370, -270);
  unseen(-420, -60, -370, -59.5);
  label('Poděbradská', -370.4, 9.6, -160, 'w', { size: 1.3, color: '#ffffff', bg: '#c92a2a' });

  // domy v dálce, ať za hranicí není prázdno
  for (const [x0, z0, x1, z1, h, col] of [
    [-90, 175, 60, 215, 60, 0xe8d9c4], [130, -90, 170, 40, 70, 0xd5e3ee], [130, 60, 170, 150, 50, 0xf0e0b8],
    [-40, -190, 90, -150, 66, 0xe4cfd0], [-470, -300, -458, 20, 60, 0xd9cfc0], [-320, -290, -260, -250, 80, 0xcfe0cf],
    [-250, -300, -110, -262, 90, 0xe6dccb],
  ]) house(x0, z0, x1, z1, h, col, { far: true });
  for (const [x, y, z, s] of [[40, 70, -60, 12], [-120, 80, 90, 14], [-260, 75, -90, 12], [-400, 70, -200, 13], [80, 60, 120, 10]]) {
    const cloud = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    for (const [ox, oz, k] of [[0, 0, 1], [0.9, 0.4, 0.75], [-0.9, -0.3, 0.7]]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(s * k, 14, 10), cloud);
      m.scale.y = 0.55;
      L.put(m, x + ox * s, y, z + oz * s, false);
    }
  }

  // ================= cesta, nástrahy a nápovědy
  L.spawn(21, 0, 27, E);
  L.tip(17, 18, 31, 44, 0, 'Jsi venku! Semínka tě dovedou na tramvajovou zastávku.');
  for (const [x, z] of [[25, 27], [27, 32], [24, 37], [18, 39]]) L.seed(x, 1, z);
  for (let x = 12; x >= -30; x -= 6) L.seed(x, 1, 39);
  L.zone(-38.5, 0, 39, 5, N);
  for (let z = 30; z >= -84; z -= 8) L.seed(-38.5, 1, z);
  L.tip(-61, -82, -33, 50, 0, 'Pozor na nohy chodců! Pod zaparkovanými auty se dá proběhnout.');
  (hard ? [18, -12, -40, -66] : [8, -28, -62]).forEach((z, i) => L.stomp(-38.5, 0, z, i * 0.37, -43, -34));

  L.zone(-40, 0, -90, 4.5, W);
  L.tip(-61, -100, -33, -82.5, 0, 'Auta! Počkej na mezeru a přeběhni po přechodu.');
  for (let x = -48; x >= -76; x -= 7) L.seed(x, 1, -90);
  L.zone(-82, 0, -92, 3.5, N);
  for (let z = -100; z >= -136; z -= 9) L.seed(-82, 1, z);
  L.roamer(-82, 0, -118, [-85, -134, -79, -104], false);

  L.zone(-90, 0, -143, 4, W);
  L.tip(-262, -147, -90, -139, 0, 'Ten nejvyšší dům je tátův. Běž kolem něj dál na západ.');
  for (let x = -98; x >= -316; x -= 10) L.seed(x, 1, -143);
  (hard ? [-125, -165, -205, -240] : [-135, -195]).forEach((x, i) => L.walker(x, 0, -143, i * 0.41, -145.4, -140.6));
  L.zone(-262, 0, -143, 4, W);
  L.roamer(-290, 0, -155, [-318, -164, -256, -148], false);
  if (hard) L.roamer(-300, 0, -136, [-318, -139, -256, -131], false);

  L.tip(-370, -160, -320, -142, 0, 'Podchod pod domy. Za ním je Poděbradská a zastávka.');
  for (let x = -328; x >= -364; x -= 9) L.seed(x, 1, -151);
  L.roamer(-345, 0, -151, [-367, -158, -323, -144], hard);
  L.carrot(-362, 1.2, -140);
  L.zone(R ? -374 : -376, 0, -151, R ? 3.4 : 4, N);
  for (let z = -160; z >= -196; z -= 9) L.seed(R ? -374 : -376, 1, z);
  L.tip(-383, -260, -369.5, -70, 0, 'Zastávka je naproti. Pozor na auta a hop na nástupiště!');
  for (const x of [-385, -390, -395]) L.seed(x, 1, -203);
}
