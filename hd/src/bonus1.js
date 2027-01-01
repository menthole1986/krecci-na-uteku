// Bonus 1: cesta na Slovensko. S hlavním příběhem nesouvisí.
// Rodina jede zelenou Mazdou z Prahy do Lemešan za babičkou a dědou. Křeček má klec na zadním sedadle
// a celou cestu běží v kolečku. Kolečko se točí samo, hráč uhýbá doleva a doprava a skáče.
// Souřadnice v kolečku: křeček běží k +x, dráhy jsou vedle sebe podél osy z, střed kolečka je v [0, R, 0].
import { makeKit } from './kit.js';
import { HD } from './hdset.js';
import { bowl } from './hdbonus.js';
import { cesta, odjezd } from './hdb1.js';
import { relative, hdCage, carryCage, hdDog, heart, sawdust, toyFace } from './hdfamily.js';

export const TRIP_KM = 610;
export const STOPS = [
  { name: 'Praha', km: 0 },
  { name: 'Hradec Králové', km: 110 },
  { name: 'Olomouc', km: 245 },
  { name: 'Žilina', km: 395 },
  { name: 'Poprad', km: 520 },
  { name: 'Prešov', km: 595 },
  { name: 'Lemešany', km: 610 },
];
const NAMES = { lili: 'Lili', faflik: 'Faflík' };

// ---------- postavy a rekvizity společné pro úvod i závěr

// Člověk z kvádrů a koulí. yaw 0 se dívá k +z. style: long, curly, short, bun, bald.
export function person(L, o) {
  const { THREE, M } = L;
  const g = new THREE.Group(), k = o.h / 8, skin = o.skin ?? 0xf3cdb0;
  const add = (m, x, y, z) => { m.position.set(x * k, y * k, z * k); m.scale.multiplyScalar(k); g.add(m); return m; };
  for (const x of [-0.55, 0.55]) {
    add(M.box(0.8, 3, 0.9, o.legs), x, 1.5, 0);
    add(M.box(0.9, 0.45, 1.4, o.shoes ?? 0xf4f4f0), x, 0.22, 0.2);
  }
  add(M.box(2.3, 2.8, 1.4, o.top), 0, 4.4, 0);
  g.userData.arms = [-1, 1].map((sx) => {
    const a = new THREE.Group();
    const m = M.box(0.6, 2.4, 0.7, o.bare ? skin : o.top); m.position.y = -1.1; a.add(m);
    a.position.set(sx * 1.45 * k, 5.6 * k, 0); a.scale.setScalar(k); g.add(a);
    return a;
  });
  add(M.sph(1.1, skin), 0, 6.9, 0);
  if (o.girl) toyFace(add, o.style === 'curly');
  else { for (const x of [-0.42, 0.42]) add(M.sph(0.13, 0x26201c), x, 7, 1.02); add(M.box(0.5, 0.1, 0.1, 0xc2255c), 0, 6.5, 1.06); }
  const hair = o.hair;
  if (o.style === 'curly') {
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; add(M.sph(0.5, hair), Math.cos(a) * 1.05, Math.sin(a) > 0.4 ? 7.85 : 7.2 + Math.sin(i * 2.4) * 0.5, Math.sin(a) * (Math.sin(a) > 0.4 ? 0.8 : 1) - 0.15); }
    add(M.sph(1.05, hair, 1.05, 0.7, 1.05), 0, 7.6, -0.1);
  } else if (o.style === 'long') {
    add(M.sph(1.16, hair, 1, 0.75, 1), 0, 7.35, -0.12);
    add(M.box(2.2, 3.6, 0.5, hair), 0, 5.6, -0.95);
    for (const x of [-1.05, 1.05]) add(M.box(0.3, 2.6, 0.9, hair), x, 6, -0.3);
  } else if (o.style === 'bald') {
    for (const x of [-1, 1]) add(M.sph(0.5, hair, 0.5, 0.8, 1), x, 7, -0.25);
    add(M.sph(0.9, hair, 1.1, 0.6, 0.5), 0, 6.9, -0.85);
  } else {
    add(M.sph(1.16, hair, 1, 0.72, 1), 0, 7.42, -0.14);
    if (o.style === 'bun') add(M.sph(0.5, hair), 0, 8.25, -0.55);
  }
  if (o.mustache) add(M.box(0.9, 0.22, 0.2, o.mustache), 0, 6.68, 1.06);
  return g;
}
export const FAMILY = {
  dad: { h: 11.6, hair: 0x3a2a20, style: 'short', top: 0x2f6fb5, legs: 0x34506e, shoes: 0x3a3f45 },
  deny: { h: 10.8, hair: 0xf2d77e, style: 'long', top: 0xd6303a, legs: 0x1b1b1f, shoes: 0xf4f4f0 },   // teta: blondýna, červené tričko, černé legíny
  natalka: { h: 8.4, hair: 0xd9662b, style: 'long', top: 0xc9a8ef, legs: 0x9cc9ee, bare: true, girl: true },      // světle fialový top, světle modré džíny
  terezka: { h: 6.8, hair: 0x2a1c14, style: 'curly', top: 0xf2c230, legs: 0x34506e, girl: true },
  marika: { h: 10, hair: 0xb9b3ad, style: 'bun', top: 0xb565a7, legs: 0x5a5a66, shoes: 0x6b4a3a },   // babička
  marian: { h: 11, hair: 0xc9c5c0, style: 'bald', top: 0x7d9a5b, legs: 0x6b5a48, shoes: 0x3a3f45, mustache: 0xc9c5c0 },   // dědeček
};

// Přenosná klec: uvnitř kolečko, domeček, pití, jídlo a křeček.
function cage(L, kind) {
  const { THREE, M, A } = L;
  const g = new THREE.Group();
  const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  add(M.box(3.4, 0.5, 2.3, 0xff8fb8), 0, 0.25, 0);
  add(M.box(3.2, 0.12, 2.1, 0xe8cf9a), 0, 0.52, 0);
  add(M.box(3.4, 0.14, 2.3, 0xff8fb8), 0, 2.5, 0);
  for (let x = -1.6; x <= 1.61; x += 0.4) for (const z of [-1.08, 1.08]) add(M.box(0.05, 2, 0.05, 0xdfe5ea), x, 1.5, z);
  for (let z = -0.72; z <= 0.73; z += 0.36) for (const x of [-1.63, 1.63]) add(M.box(0.05, 2, 0.05, 0xdfe5ea), x, 1.5, z);
  for (const x of [-0.55, 0.55]) add(M.box(0.1, 0.4, 0.1, 0xff8fb8), x, 2.75, 0);
  add(M.box(1.2, 0.12, 0.14, 0xff8fb8), 0, 2.95, 0);
  add(new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.07, 6, 18), new THREE.MeshStandardMaterial({ color: 0x74c0fc, roughness: 0.6 })), -0.85, 1.25, -0.55);
  add(M.box(0.9, 0.7, 0.8, 0xc98b52), 1.0, 0.92, -0.45);                 // domeček
  add(M.cyl(0.3, 0.16, 0x74c0fc), 1.1, 0.66, 0.6);                        // miska
  add(M.sph(0.22, 0xe9c46a, 1, 0.5, 1), 1.1, 0.76, 0.6);
  add(M.cyl(0.13, 0.9, 0x9fd8ff), -1.45, 1.6, 0.6);                       // napáječka
  const h = A.instance(kind) || M.makeHamster(kind);
  h.rotation.y = 0.5;
  add(h, 0.05, 0.58, 0.35);
  g.userData.hamster = h;
  return g;
}
// holka nese klec před sebou
function carry(girl, cageMesh, h) {
  cageMesh.position.set(0, h * 0.36, h * 0.2);
  girl.add(cageMesh);
  girl.userData.arms.forEach((a) => { a.rotation.x = -1.15; });
}

// v realismu hrají skutečné postavy, v hračkovém režimu původní panáčci
const human = (L, who, x, z) => { if (!HD.pbr) return L.put(person(L, FAMILY[who]), x, 0, z); const o = relative(L, who); o.position.set(x, 0, z); return o; };
const giveCage = (L, girl, kind, h) => { if (HD.pbr) { const c = hdCage(L, kind); carryCage(girl, c, h); girl.userData.cage = c; } else carry(girl, cage(L, kind), h); };
const driver = (car, on) => { for (const m of car.userData.driver || []) m.visible = on; };

// Čivava Sheldon: béžová, bílý čumák a náprsenka, velké uši s třásněmi. Dívá se k +z.
export function sheldon(L) {
  const { THREE, M } = L;
  const TAN = 0xd9a56c, WHITE = 0xfff6ea;
  const g = new THREE.Group();
  const add = (m, x, y, z, to = g) => { m.position.set(x, y, z); to.add(m); return m; };
  add(M.sph(0.75, TAN, 0.72, 0.7, 1.2), 0, 1.1, 0);
  add(M.sph(0.5, WHITE, 0.85, 0.95, 0.7), 0, 1.02, 0.72);
  const legs = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push(add(M.cyl(0.13, 0.95, sz > 0 ? WHITE : TAN), sx * 0.3, 0.47, sz * 0.6));
  const head = new THREE.Group();
  head.position.set(0, 1.85, 1.05); g.add(head);
  add(M.sph(0.55, WHITE), 0, 0, 0, head);
  for (const sx of [-1, 1]) {
    add(M.sph(0.3, TAN, 1, 1.1, 0.7), sx * 0.3, 0.2, 0.12, head);
    add(M.sph(0.1, 0x1a1410), sx * 0.22, 0.1, 0.46, head);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 8), new THREE.MeshStandardMaterial({ color: TAN, roughness: 0.85 }));
    ear.rotation.z = -sx * 0.55; add(ear, sx * 0.5, 0.62, -0.05, head);
    add(M.sph(0.2, 0xf0cfa0, 1.3, 0.7, 0.6), sx * 0.62, 0.34, -0.12, head);
  }
  add(M.sph(0.26, WHITE, 1, 0.8, 1.2), 0, -0.14, 0.42, head);
  add(M.sph(0.09, 0x1a1410), 0, -0.08, 0.72, head);
  const tail = add(M.sph(0.15, TAN, 1, 2.4, 1), 0, 1.65, -0.95);
  tail.rotation.x = -0.6;
  g.scale.setScalar(0.85);
  g.userData = { legs, tail, head };
  return g;
}

// Herec v animaci: od času t0 jde po lomené čáře, yOf dává výšku (schody).
function actor(g, t0, path, speed = 6, yOf = null) {
  g.visible = false;
  return { g, t0, path, speed, yOf, i: 0, x: path[0][0], z: path[0][1], done: false };
}
// vrátí true ve chvíli, kdy herec dojde na konec
function stepActor(a, t, dt, bobSpeed = 9) {
  if (t < a.t0) return false;
  if (!a.shown) { a.shown = true; a.g.visible = true; }
  let arrived = false;
  if (!a.done) {
    const [tx, tz] = a.path[a.i + 1], dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
    const step = Math.min(d, a.speed * dt);
    if (d > 1e-4) { a.x += dx / d * step; a.z += dz / d * step; a.yaw = Math.atan2(dx, dz); }
    if (d - step < 0.05 && ++a.i >= a.path.length - 1) { a.done = true; arrived = true; }
  }
  const base = a.yOf ? a.yOf(a.x, a.z) : 0;
  if (a.yaw !== undefined) { if (!HD.pbr || !a.turned) a.g.rotation.y = a.yaw; else { const d = a.yaw - a.g.rotation.y; a.g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 6); } a.turned = true; }
  a.y = HD.pbr && a.y !== undefined ? a.y + (base - a.y) * Math.min(1, dt * 9) : base;
  a.g.position.set(a.x, a.y + (a.done || (HD.pbr && bobSpeed < 12) ? 0 : Math.abs(Math.sin(t * bobSpeed)) * 0.22), a.z);
  return arrived;
}
const BIG = 2.3;                                           // Mazda vedle dospělých: dva a půl táty na délku, jako doopravdy
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => { const u = clamp01(v); return u * u * (3 - 2 * u); };

// =====================================================================
// Úvodní animace: všichni nastupují před domem do Mazdy a odjíždějí.
// =====================================================================
export function buildBonus1Intro(L) {
  const { THREE, M } = L;
  const K = makeKit(L);
  const { deco, pad, bush, label, tree, hatchback, carMesh, house } = K;

  L.sky(0xa9d4f2, 150, 330);
  L.outdoor();
  L.bounds(-60);
  L.spawn(0, 0, 8, 0);
  const V = odjezd(L);                                     // vzhled pro Realismus; co je ve V.stary, vidí jen Hračka
  V.stary(() => deco(-220, -1, -170, 220, 0, 130, 0x86c97a, { cast: false }));
  pad(-220, -8, 220, 6, 0xb07f68, 0.045, 'tile');
  pad(-220, 6, 220, 34, 0x5d6168);
  for (let x = -200; x < 200; x += 14) pad(x, 19.8, x + 7, 20.2, 0xf4f4f0, 0.05);

  // dům holek: bílý, nahoře červený, prosklené dveře
  V.stary(() => {
  house(-28, -46, 22, -8, 50, 0xf4f1ea, { far: true });
  deco(-28.25, 37, -46.25, 22.25, 50.3, -7.75, 0xb4513e);
  deco(-12.4, 0, -8, -3.6, 9.6, -7.65, 0x4a4f55);
  deco(-11.8, 0.3, -7.66, -4.2, 9, -7.58, 0x15181c, { cast: false });
  deco(-13.4, 9.9, -8, -2.6, 10.3, -4.4, 0x6c7680);
  house(-110, -60, -44, -14, 62, 0xd5e3ee, { far: true });
  house(40, -70, 110, -16, 120, 0xe58a2b, { far: true });
  });
  label('Náš dům', -8, 11.8, -7.5, 'n', { size: 1.6, color: '#d6336c' });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xa9cbe0, roughness: 0.3, transparent: true, opacity: 0.7 });
  const leaves = [0, 1].map((i) => L.put(new THREE.Mesh(new THREE.BoxGeometry(3.8, 8.6, 0.2), doorMat), -9.9 + i * 3.8, 4.6, -7.45, false));
  for (const [x, z] of [[-36, -4], [30, -3], [-70, 46], [-20, 50], [36, 48], [84, 44]]) tree(x, z, 0.9);
  for (const [x, z] of [[-20, -5], [-16, -5.5], [12, -5], [16, -5.4]]) bush(x, z, 0.8);

  const CX = HD.pbr ? 13 : 4;                         // ať rodinu při odchodu z domu nezakrývá
  const car = L.put(hatchback(0x2f9e44), CX, 0, HD.pbr ? 13 : 10); if (HD.pbr) car.scale.setScalar(BIG);
  car.rotation.y = -Math.PI / 2;                      // předek k +x
  for (const [x, c] of [[HD.pbr ? -42 : -34, 0x9aa4ad], [HD.pbr ? 88 : 40, 0x2f6fb5]]) { const m = L.put(carMesh(c), x, 0, HD.pbr ? 12.6 : 10); m.rotation.y = -Math.PI / 2; if (HD.pbr) m.scale.setScalar(1.12); }

  const mk = (who) => human(L, who, -8, -9); driver(car, false);
  const dad = mk('dad'), deny = mk('deny'), natalka = mk('natalka'), terezka = mk('terezka');
  giveCage(L, natalka, 'faflik', FAMILY.natalka.h);   // Natálka nese Faflíka
  giveCage(L, terezka, 'lili', FAMILY.terezka.h);     // Terezka nese Lili
  const actors = [
    actor(dad, 0.5, HD.pbr ? [[-8, -9], [-8, 1], [14.4, 6]] : [[-8, -9], [-8, 1], [4.6, 6.6]]),
    actor(natalka, 1.6, HD.pbr ? [[-8, -9], [-8, 1], [8, 5.8]] : [[-8, -9], [-9, 2], [1.4, 6.5]], 5.4),
    actor(deny, 2.7, HD.pbr ? [[-8, -9], [-8, 1], [-4, 7], [-3.4, 20], [14.4, 20.2]] : [[-8, -9], [-8, 2], [-3.8, 6], [-3.8, 14.2], [4.6, 13.7]], HD.pbr ? 8 : 6),
    actor(terezka, 3.8, HD.pbr ? [[-8, -9], [-8, 1], [-4.6, 7], [-4, 20.4], [8, 20.2]] : [[-8, -9], [-7, 2], [-4.6, 6], [-4.6, 14.6], [1.4, 13.8]], HD.pbr ? 7.4 : 5.2),
  ];
  V.hotovo({ leaves });
  const says = [[0.7, '„Všichni do auta, jedeme za babičkou!“'], [3.4, '„Faflík jede se mnou.“'], [6.6, '„A Lili se mnou!“']];
  let inCar = 0, leave = null, sayI = 0;

  L.intro({
    cam: HD.pbr ? [8, 10, 49, 5, 5, 3] : [4, 9, 41, 0, 5, 1],
    begin({ p }) { p.hidden = true; },
    step(dt, { t, sfx, toast }) {
      const open = t < 6.2 ? smooth((t - 0.15) / 0.5) : 1 - smooth((t - 6.2) / 0.6);
      leaves[0].position.x = -9.9 - open * 3.6; leaves[1].position.x = -6.1 + open * 3.6;
      while (sayI < says.length && t > says[sayI][0]) toast(says[sayI++][1], 2300);
      for (const a of actors) if (!a.g.userData.in && stepActor(a, t, dt)) { a.g.userData.in = true; a.g.visible = false; inCar++; sfx.stomp(); if (a.g === dad) driver(car, true); }
      if (inCar === actors.length && leave === null) { leave = t + 0.7; }
      if (leave !== null && t > leave) {
        const u = t - leave;
        if (!car.userData.go) { car.userData.go = true; sfx.ding(); toast('Směr Slovensko!', 2200); }
        car.position.x = CX + 5.5 * u * u;
      }
      return leave !== null && t > leave + 3;
    },
  });
}

// =====================================================================
// Level: běh v kolečku z Prahy do Lemešan.
// =====================================================================
export function buildBonus1(L) {
  const { THREE, M, A, hard } = L;
  const K = makeKit(L);
  const { deco, pad, bush, label, hatchback } = K;

  const R = 12, HALFW = 4.3, LANES = [-2.6, 0, 2.6], MAXZ = 3.2, SIZE = 2;
  const TOTAL = 3300, U = TOTAL / TRIP_KM;                 // délka trati v jednotkách a kolik jich je na kilometr
  const V0 = hard ? 10.5 : 9, V1 = hard ? 16.5 : 14;       // kolečko postupně zrychluje
  const DAY = new THREE.Color(0xbfe0f5), DARK = new THREE.Color(0x0b0907), tmpC = new THREE.Color();
  const other = L.hard ? 'lili' : 'faflik';

  L.sky(0xbfe0f5, 140, 330);
  L.outdoor();
  L.bounds(-60);
  L.spawn(0, 0, 0, 0);
  L.tow();
  L.noShoot();
  L.fullJump();
  L.size(SIZE);
  L.autoRun();
  const PITCH = 0.36;
  L.cam({ back: 1.4, pitch: PITCH, lookUp: 2.3, fixed: true });
  L.block(-5, -1, -4.6, 5, 0, 4.6, 0, { hide: true });     // neviditelná podlaha pod křečkem v kolečku
  L.trip(STOPS.map((s) => ({ k: s.km / TRIP_KM, name: s.name })));

  let seedN = 4711;
  const rnd = () => (seedN = (seedN * 16807) % 2147483647) / 2147483647;
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });

  const V = cesta(L);                                      // vzhled pro Realismus; co je ve V.stary, vidí jen Hračka

  // ---------- kolečko
  const wheel = new THREE.Group();
  wheel.position.set(0, R, 0);
  L.raw(wheel);
  {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#9fd8f6'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#74b9e6'; g.fillRect(0, 0, 10, 64);
    g.fillStyle = '#c4e9fb'; g.fillRect(10, 0, 4, 64);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(60, 1);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(R + 0.06, R + 0.06, HALFW * 2, 96, 1, true).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, roughness: 0.6 }));
    band.receiveShadow = true;
    wheel.add(band);
    const rimGeo = new THREE.TorusGeometry(R + 0.06, 0.32, 8, 72), rimMat = std(0xff7fb0, { roughness: 0.5 });
    for (const z of [-HALFW, HALFW]) { const m = new THREE.Mesh(rimGeo, rimMat); m.position.z = z; wheel.add(m); }
    const rungGeo = new THREE.CylinderGeometry(0.11, 0.11, HALFW * 2, 6).rotateX(Math.PI / 2), rungMat = std(0xf2f8fc);
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, m = new THREE.Mesh(rungGeo, rungMat);
      m.position.set(Math.sin(a) * (R - 0.02), -Math.cos(a) * (R - 0.02), 0);
      wheel.add(m);
    }
    // paprsky a náboj jen na levé straně, pravá je otevřená
    const spokeMat = std(0xff7fb0, { roughness: 0.5 });
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, R * 2, 0.25), spokeMat);
      m.rotation.z = (i / 3) * Math.PI; m.position.z = -HALFW - 0.1; wheel.add(m);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.2, 16).rotateX(Math.PI / 2), std(0xffd0e1));
    hub.position.z = -HALFW - 0.4; wheel.add(hub);
  }
  V.stare(...wheel.children);
  // stojan kolečka
  V.stary(() => { for (const sx of [1, 2.4]) {
    const leg = L.put(new THREE.Mesh(new THREE.BoxGeometry(0.6, R + 2.2, 0.5), std(0xb8c0c8)), sx * 3.2, R / 2 - 0.4, -HALFW - 1.1, false);
    leg.rotation.z = sx * 0.26;
    leg.scale.y = 1 + (sx - 1) * 0.16;
  } });

  // ---------- klec kolem: piliny, mříže, domeček, miska, napáječka, druhý křeček
  const FLOOR = -0.6;
  V.stary(() => {
  L.block(-24, FLOOR - 1, -17, 46, FLOOR, 17, 0xe8cf9a, { tex: 'plaster', cast: false });   // po pilinách se v Olomouci běhá
  {
    const barGeo = new THREE.CylinderGeometry(0.15, 0.15, 36, 6), barMat = std(0xd0d7de, { metalness: 0.5, roughness: 0.35 });
    const bar = (x, z) => { const m = new THREE.Mesh(barGeo, barMat); m.position.set(x, FLOOR + 18, z); L.raw(m); };
    for (let x = -24; x <= 46; x += 3.5) { bar(x, -17); bar(x, 17); }
    for (let z = -13.5; z <= 13.6; z += 3.375) bar(46, z);
    for (const y of [9, 24]) {
      for (const z of [-17, 17]) L.raw(new THREE.Mesh(new THREE.BoxGeometry(70, 0.3, 0.3), barMat)).position.set(11, y, z);
      L.raw(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 34), barMat)).position.set(46, y, 0);
    }
    for (const z of [-17.3, 17.3]) deco(-24.5, FLOOR - 1, z - 0.5, 46.5, FLOOR + 2, z + 0.5, 0xff8fb8, { cast: false });
    deco(45.8, FLOOR - 1, -17.5, 46.8, FLOOR + 2, 17.5, 0xff8fb8, { cast: false });
    // zadní stěna a strop klece
    for (let z = -13.5; z <= 13.6; z += 3.375) bar(-24, z);
    for (const y of [9, 24]) L.raw(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 34), barMat)).position.set(-24, y, 0);
    deco(-24.8, FLOOR - 1, -17.5, -23.8, FLOOR + 2, 17.5, 0xff8fb8, { cast: false });
    for (let x = -24; x <= 46; x += 7) L.raw(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 34), barMat)).position.set(x, FLOOR + 36, 0);
    for (const z of [-17, 0, 17]) L.raw(new THREE.Mesh(new THREE.BoxGeometry(70, 0.3, 0.3), barMat)).position.set(11, FLOOR + 36, z);
  }
  // rozházené piliny po podlaze, ať není hladká
  {
    const flakes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.05, 0.16), std(0xd6b877), 420);
    const o = new THREE.Object3D();
    for (let i = 0; i < 420; i++) {
      o.position.set(-23 + rnd() * 68, FLOOR + 0.05, -16 + rnd() * 32);
      o.rotation.set(0, rnd() * Math.PI, 0); o.scale.set(0.5 + rnd() * 0.9, 1, 0.6 + rnd());
      o.updateMatrix(); flakes.setMatrixAt(i, o.matrix);
    }
    L.raw(flakes);
  }
  // hračky v kleci: dřevěný tunel, kostky, hromádka sena, míček a žebřík
  {
    const wood = std(0xb98350, { roughness: 0.9 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 7, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xb98350, roughness: 0.9, side: THREE.DoubleSide }));
    tube.rotation.x = Math.PI / 2; L.put(tube, -11, FLOOR + 2.2, 0);
    for (const z of [-3.5, 3.5]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.28, 8, 20), std(0x8a5a34)); L.put(ring, -11, FLOOR + 2.2, z, false); }
    const cubes = [[0, 0, -14.2, 0xff6b6b], [2.6, 0, -13.6, 0x4dabf7], [1.2, 2.4, -13.9, 0xffd43b]];
    for (const [x, y, z, c] of cubes) { const m = L.put(M.box(2.4, 2.4, 2.4, c), x, FLOOR + 1.2 + y, z); m.rotation.y = (x * 7) % 0.6; }
    for (let i = 0; i < 9; i++) L.put(M.sph(1.1 + rnd() * 0.8, i % 2 ? 0xe9d48a : 0xd9bd62, 1.2, 0.6, 1), -18 + (rnd() - 0.5) * 3.4, FLOOR + 0.5 + rnd() * 1.1, 7 + (rnd() - 0.5) * 3.4, false);
    L.put(M.sph(1.5, 0x9775fa), 37, FLOOR + 1.5, -9);
    const lad = new THREE.Group();
    for (const z of [-1.4, 1.4]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.35, 12, 0.35), wood); r.position.z = z; lad.add(r); }
    for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 2.8), wood); r.position.y = -5 + i * 2; lad.add(r); }
    lad.rotation.z = -0.5; lad.position.set(42.6, FLOOR + 5.2, -8); L.raw(lad);
  }
  // domeček
  deco(21, FLOOR, -14.5, 31, FLOOR + 6, -6, 0xc98b52);
  deco(20.9, FLOOR, -11.6, 21.05, FLOOR + 3.6, -8.6, 0x4a2c20, { cast: false });
  });
  {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 4.4, 4), std(0xd6303a));
    roof.rotation.y = Math.PI / 4; V.stare(L.put(roof, 26, FLOOR + 8.2, -10.25));
    const tag = L.label(NAMES[other], 20.85, FLOOR + 5, -10.1, { size: 1.3, color: '#ffffff', bg: '#d6336c' });
    tag.rotation.y = -Math.PI / 2;
  }
  bowl(L, 15, FLOOR, 8.6, 2.5, 0xff8fb8, { h: 1.2 });                // miska s vodou, za jízdy se v ní dělají kroužky
  // druhý křeček sedí u domečku a fandí
  const buddy = A.instance(other) || M.makeHamster(other);
  buddy.scale.setScalar(SIZE);
  buddy.rotation.y = -Math.PI / 2 + 0.45;
  L.put(buddy, 16.5, FLOOR, -9.4);
  // miska s jídlem
  V.stare(L.put(M.cyl(2.6, 1.3, 0x74c0fc, 2.9), 23, FLOOR + 0.65, 10.5),
    L.put(M.sph(2.3, 0xe9c46a, 1, 0.35, 1), 23, FLOOR + 1.3, 10.5, false));
  const bowlSeeds = [];
  for (let i = 0; i < 7; i++) { const m = L.put(M.makeSeed(), 21.8 + rnd() * 2.4, FLOOR + 2.1, 9.4 + rnd() * 2.2, false); m.scale.setScalar(2.4); bowlSeeds.push(m); }
  {
    const src = A.instance('carrot');
    if (src) { const c = A.fitTo(src, -1.2, 0, -0.8, 1.2, 3.4, 0.8, 0, true); c.rotation.z = 0.9; c.position.set(24.4, FLOOR + 1.4, 11.2); L.raw(c); }
  }
  // napáječka na pravé stěně
  V.stary(() => {
    const b = L.put(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 8, 14), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.6, roughness: 0.1 })), 9, 12, 15.6, false);
    b.rotation.x = -0.25;
    L.put(M.cyl(1.55, 1.2, 0x2f6fb5), 9, 7.6, 14.5, false).rotation.x = -0.25;
    const sp = L.put(M.cyl(0.22, 3.4, 0xc9d1d8), 9, 6.2, 13.4, false); sp.rotation.x = -0.9;
  });

  // ---------- auto kolem klece: opěradla předních sedadel, dveře, za okny ubíhá krajina
  V.stary(() => {
  for (const z of [-12, 12]) {
    deco(64, -14, z - 9, 69, 30, z + 9, 0x3a3f45, { cast: false });
    deco(64.5, 31, z - 4, 68.5, 39, z + 4, 0x30343a, { cast: false });
  }
  for (const z of [-27, 27]) deco(-60, -14, z - 1, 110, 7, z + 1, 0x4a4f55, { cast: false });
  // zadní sedadlo, na kterém klec stojí, opěradlo s opěrkami hlavy a sloupky oken
  deco(-36, -14, -26, 63, FLOOR - 1.05, 26, 0x50565e, { cast: false });
  deco(-48, -14, -26, -36, 36, 26, 0x444a52, { cast: false });
  for (const z of [-13, 13]) deco(-46.5, 37, z - 5.5, -38.5, 46, z + 5.5, 0x3a3f45, { cast: false });
  for (const z of [-27, 27]) {
    for (const x of [-46, 58]) deco(x, 7, z - 1, x + 4, 50, z + 1, 0x33373d, { cast: false });
    deco(-60, 48, z - 1, 110, 51, z + 1, 0x33373d, { cast: false });
  }
  });
  // benzínka za oknem, je vidět jen při zastávce v Olomouci
  const station = new THREE.Group();
  {
    const add = (m, x, y, z) => { m.position.set(x, y, z); station.add(m); return m; };
    add(M.box(64, 3, 22, 0xe03131), 0, 38, 0); add(M.box(64, 1, 22, 0xffffff), 0, 36, 0);
    for (const x of [-26, 26]) add(M.box(2.4, 52, 2.4, 0xdfe3e8), x, 10, 4);
    for (const x of [-12, 12]) { add(M.box(5, 22, 3.4, 0xf1f3f5), x, -3, 0); add(M.box(4, 5, 0.4, 0x1d1f22), x, 4, -1.8); add(M.box(5.4, 2.4, 3.8, 0xe03131), x, 9, 0); }
    add(M.box(120, 30, 3, 0xd9dde2), 0, 1, 16); add(M.box(120, 5, 3.4, 0xe03131), 0, 18.5, 16);
    V.stare(...station.children);
    const t = add(M.makeLabel('BENZÍNKA', { size: 5, color: '#ffffff', bg: '#e03131' }), 0, 38, -11.3); t.rotation.y = Math.PI;
    station.position.set(12, 0, 46); station.visible = false; L.raw(station);
  }
  const outside = [];                                   // co je vidět jen venku, ne v tunelu
  for (const z of [-70, 70]) { const m = L.block(-140, -14, z - 2, 260, 12, z + 2, 0x7dbb6e, { ghost: true, cast: false }); outside.push(m); }
  const trees = [];
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group(), s = 0.8 + rnd() * 0.6, fir = rnd() < 0.5;
    const trunk = M.cyl(0.9 * s, 10 * s, 0x7a5236); trunk.position.y = 5 * s; g.add(trunk);
    if (fir) { const c = new THREE.Mesh(new THREE.ConeGeometry(5 * s, 20 * s, 8), std(0x3f8f45)); c.position.y = 18 * s; g.add(c); }
    else { const c = M.sph(6.5 * s, 0x5fb558, 1, 1.1, 1); c.position.y = 15 * s; g.add(c); }
    const z = (i % 2 ? 1 : -1) * (38 + rnd() * 16);
    g.position.set(-80 + (i / 14) * 300, -14, z);
    L.raw(g); trees.push(g); outside.push(g);
  }
  V.stare(...outside);
  // cedule s názvem města, která projede kolem
  const signs = STOPS.slice(1).map((st) => {
    const g = new THREE.Group();
    for (const x of [-6, 6]) { const p = M.cyl(0.3, 26, 0x8c97a1); p.position.set(x, 13, 0); g.add(p); }
    const b = M.box(22, 6.5, 0.4, 0xffffff); b.position.y = 24; g.add(b);
    const t = M.makeLabel(st.name, { size: 4.2, color: '#1d1f22' }); t.position.set(0, 24, -0.25); t.rotation.y = Math.PI; g.add(t);
    g.rotation.y = Math.PI / 2 - 0.5;                    // čelem k přijíždějícímu autu, lehce natočená dovnitř
    g.position.set(0, -200, 40); g.visible = false;
    L.raw(g);
    return g;
  });
  // tunel: dvě řady žlutých lamp nad hlavou
  const lamps = [];
  {
    const sm = new THREE.SpriteMaterial({ map: L.glowTexture(), color: 0xffb03a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 16; i++) {
      const g = new THREE.Group();
      const s = new THREE.Sprite(sm); s.scale.setScalar(20); g.add(s);
      const b = new THREE.Mesh(new THREE.BoxGeometry(3, 0.8, 1.6), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); g.add(b);
      g.position.set(-70 + Math.floor(i / 2) * 36, 23, i % 2 ? 21 : -21);
      g.visible = false;
      L.raw(g); lamps.push(g);
    }
  }
  const tunnelLight = new THREE.PointLight(0xffa640, 0, 90, 1.6);
  tunnelLight.position.set(4, 22, 0);
  L.raw(tunnelLight);
  const tunnels = [[425, 446, 'Tunel Višňové'], [558, 574, 'Tunel Branisko']].map(([a, b, name]) => ({ a: a * U, b: b * U, name }));

  // ---------- trať: řady chuchvalců pilin, semínka ve volné dráze, občas mrkev
  const items = [];
  const pileMesh = () => {
    if (HD.pbr) { const q = sawdust(); q.rotation.y = rnd() * 6; const g = new THREE.Group(); g.add(q); return g; }
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const m = M.sph(0.55 + rnd() * 0.28, i % 2 ? 0xf2deaa : 0xdcc081, 1.1, 0.8, 1);
      m.position.set((rnd() - 0.5) * 1.1, 0.32 + rnd() * 0.55, (rnd() - 0.5) * 1.5);
      g.add(m);
    }
    for (let i = 0; i < 5; i++) {
      const m = M.box(0.9, 0.07, 0.16, 0xc9a85c);
      m.position.set((rnd() - 0.5) * 1.6, 0.25 + rnd() * 0.9, (rnd() - 0.5) * 1.9); m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      g.add(m);
    }
    return g;
  };
  const put = (type, s, z, h, mesh) => { mesh.visible = false; L.raw(mesh); items.push({ type, s, z, h, mesh, got: false }); };
  const pile = (s, z) => put('pile', s, z, 0, pileMesh());
  const seed = (s, z, h = 0.9) => { const m = M.makeSeed(); m.scale.setScalar(2.3); G_total++; put('seed', s, z, h, m); };
  const carrot = (s, z) => {
    let m = M.makeCarrot(); m.scale.setScalar(2.3);
    const src = A.instance('carrot');
    if (src) { m = new THREE.Group(); const f = A.fitTo(src, -0.7, -1, -0.7, 0.7, 1, 0.7, 0, true); f.rotation.z = 0.5; m.add(f); }
    put('carrot', s, z, 1.3, m);
  };
  let G_total = 0;
  const stopS = STOPS.map((st) => ({ ...st, s: st.km * U }));
  {
    let s = 80, nextCarrot = hard ? 620 : 430;
    while (s < TOTAL - 60) {
      const k = s / TOTAL, gap = (hard ? 25 : 28) - k * 8 + rnd() * 6;
      const calm = stopS.some((st) => st.km > 0 && s > st.s - 16 && s < st.s + 50);
      if (!calm) {
        const r = rnd(), free = Math.floor(rnd() * 3), rest = [0, 1, 2].filter((i) => i !== free);
        const blocked = r < (hard ? 0.16 : 0.1) + k * 0.08 ? [0, 1, 2]
          : r < (hard ? 0.58 : 0.42) + k * 0.16 ? rest
          : r < 0.93 ? [rest[Math.floor(rnd() * 2)]] : [];
        for (const i of blocked) pile(s, LANES[i]);
        if (blocked.length === 3) { seed(s - 7, LANES[free]); seed(s, LANES[free], 3.1); seed(s + 7, LANES[free]); }
        else for (const ds of [-5, 0, 5]) seed(s + ds, LANES[free]);
        if (s > nextCarrot) { carrot(s + gap / 2, LANES[Math.floor(rnd() * 3)]); nextCarrot = s + (hard ? 720 : 520); }
      }
      s += gap;
    }
    items.sort((a, b) => a.s - b.s);
  }
  // ---------- zastávka v Olomouci: křeček vyleze z kolečka a posbírá semínka po kleci
  const cageSeeds = [
    [-20, -13], [-20, 0], [-20, 13], [-12, -10], [-12, 10], [-4, -13], [-4, 13], [6, -13], [6, 13], [12, 0], [14, -14], [14, 13],
    [18, -3], [20, 3], [26, -3], [34, -13], [34, -4], [34, 5], [42, -13], [42, 0], [42, 13], [30, 13], [38, 9], [28, 3],
    [22, 10, 1.6], [23.6, 11.6, 1.6], [24.2, 9.4, 1.6],                  // tři leží v misce, pro ty se musí vyskočit
  ].map(([x, zz, up = 0]) => {
    const m = M.makeSeed(); m.scale.setScalar(2.3); m.visible = false;
    L.put(m, x, FLOOR + 1 + up, zz, false);
    // růžová šipka nad semínkem, ukáže se až u posledních pár kusů
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2, 10), new THREE.MeshBasicMaterial({ color: 0xff4d94 }));
    tip.rotation.x = Math.PI; tip.visible = false; L.put(tip, x, FLOOR + 6 + up, zz, false);
    return { x, y: FLOOR + 1 + up, z: zz, m, tip, got: false, high: up > 0 };
  });
  // zdi klece, domeček, miska a spodek kolečka; platí jen při pauze, za jízdy by křečkovi překážely
  const cageSolids = [
    [-25, FLOOR, -18, -24, 40, 18], [46, FLOOR, -18, 47, 40, 18], [-25, FLOOR, -18, 47, 40, -17], [-25, FLOOR, 17, 47, 40, 18],
    [21, FLOOR, -14.5, 31, FLOOR + 6, -6], [20.6, FLOOR, 8.1, 25.4, FLOOR + 1.9, 12.9], [12.6, FLOOR, 6.2, 17.4, FLOOR + 1.1, 11], [-6, FLOOR, -4.9, 6, 4, 4.9],
    [-13.6, FLOOR, -3.6, -8.4, FLOOR + 4.8, 3.6], [-1.4, FLOOR, -15.6, 4, FLOOR + 2.4, -12.2], [35.5, FLOOR, -10.5, 38.5, FLOOR + 3, -7.5], [-20, FLOOR, 5, -16, FLOOR + 1.2, 9],
  ].map(([x0, y0, z0, x1, y1, z1]) => ({ x0, y0, z0, x1, y1, z1, bouncy: false }));
  L.seedsTotal(G_total + cageSeeds.length);
  // zatáčky a brzdění: kolečko se nakloní a křečka to táhne ke kraji
  const events = [];
  for (let s = 230; s < TOTAL - 120; s += 190 + rnd() * 110) {
    if (stopS.some((st) => Math.abs(s - st.s) < 70)) continue;
    const brake = rnd() < 0.3, dir = rnd() < 0.5 ? -1 : 1;
    events.push({ s, dir, brake, dur: brake ? 1.3 : 2.9, pull: (brake ? 6 : 3.8) * (hard ? 1.25 : 1), done: false });
  }

  // ---------- běh
  let d = 0, z = 0, vz = 0, cpD = 0, redo = false, ended = false, slow = 0, stopI = 1, tk = 0, lampX = 0;
  let i0 = 0, ev = null, evT = 0, hintT = 0, hintText = '', border = false, tun = null, clock = 0;
  const say = (text, secs = 2.6) => { hintText = text; hintT = secs; };
  let mode = 'run', cageDone = false, wOff = 0, wVel = 0, lastV = V0, cageLeft = cageSeeds.length;
  const SIDE_CAM = [-15, 9, 29, 3, 2.4, 2], LAND = [3, 10.5];
  const spin = (dt) => { wOff -= (wVel * dt) / R; wheel.rotation.z = -d / R + wOff; };
  // animace: kolečko dojede, křeček vyskočí otevřenou stranou ven na piliny
  let from = null, step1 = 0, cfg0 = 0, smashed = 0;
  const outScene = {
    cam: SIDE_CAM,
    begin({ p, G }) { from = [p.x, p.y, p.z]; G.camRoll = 0; G.hints = []; wVel = lastV; step1 = 0; station.visible = true; for (const g of trees) g.visible = g.position.z < 0; ven(0, 0); },
    step(dt, { p, G, t, toast, sfx }) {
      wVel = Math.max(0, wVel - dt * 9); spin(dt);
      if (step1 === 0) { step1 = 1; toast('Olomouc! Pauza na benzínce.', 2200); sfx.ding(); }
      const u = clamp01((t - 1.5) / 0.8);
      if (step1 === 1 && u > 0) { step1 = 2; sfx.jump(); }
      p.x = from[0] + (LAND[0] - from[0]) * u; p.z = from[2] + (LAND[1] - from[2]) * u;
      p.y = from[1] + (FLOOR - from[1]) * u + Math.sin(u * Math.PI) * 3.4;
      if (u > 0 && u < 1) { p.hx = 0.3; p.hz = 0.95; }
      p.walking = wVel > 1;
      if (step1 === 2 && t > 2.7) { step1 = 3; toast('Posbírej všechna semínka v kleci!', 2400); }
      if (t < 3.6) return false;
      // od teď se po kleci běhá volně
      mode = 'cage'; G.tow = false; G.autoRun = false; G.camLookUp = 0;
      for (const sd of cageSolids) G.solids.push(sd);
      for (const sd of cageSeeds) sd.m.visible = !sd.got;
      for (const m of bowlSeeds) m.visible = false;           // v misce zůstanou jen ta, která se dají sebrat
      cfg0 = G.cfg; G.cfg = { ...cfg0, speed: cfg0.speed * 1.45 };      // klec je velká, ať se po ní běhá svižně; kopie, aby zrychlení nezůstalo v dalších levelech
      p.vx = p.vy = p.vz = 0; p.y = FLOOR; p.hx = 1; p.hz = 0; G.cam.yaw = 0; G.cam.pitch = 0.34;
      G.cp = { x: LAND[0], y: FLOOR, z: LAND[1], yaw: 0 };
      return true;
    },
  };
  // animace: křeček doběhne ke kolečku, skočí dovnitř, kolečko se roztočí a jede se dál
  let step2 = 0, t2 = 0;
  const inScene = {
    cam: SIDE_CAM,
    begin({ p, G }) {
      for (const sd of cageSolids) { const i = G.solids.indexOf(sd); if (i >= 0) G.solids.splice(i, 1); }
      for (const sd of cageSeeds) sd.tip.visible = false;
      G.hints = []; p.y = FLOOR; step2 = 0; wVel = 0; G.cfg = cfg0;
    },
    step(dt, { p, G, t, walkTo, toast, sfx }) {
      if (step2 === 0) {
        if (walkTo(LAND[0], LAND[1], dt, 12)) { step2 = 1; t2 = t; sfx.jump(); }
        return false;
      }
      const u = clamp01((t - t2) / 0.8);
      p.x = LAND[0] * (1 - u); p.z = LAND[1] * (1 - u);
      p.y = FLOOR * (1 - u) + Math.sin(u * Math.PI) * 3.4;
      if (u < 1) { p.hx = -0.3; p.hz = -0.95; }
      else { p.hx = 1; p.hz = 0; p.walking = true; wVel = Math.min(lastV, wVel + dt * 9); spin(dt); }
      if (step2 === 1 && u >= 1) { step2 = 2; toast('Jedeme dál! Další zastávka Žilina.', 2300); sfx.ding(); }
      if (t - t2 < 2.4) return false;
      station.visible = false; for (const g of trees) g.visible = true; ven(0, 0);
      mode = 'run'; G.tow = true; G.autoRun = true; G.camLookUp = 2.3; z = 0; vz = 0; slow = 1.6;
      G.cam.yaw = 0; G.cam.pitch = PITCH; G.cp = { x: 0, y: 0, z: 0, yaw: 0 };
      return true;
    },
  };
  const dbg = { items, events, total: TOTAL };
  // krajina za okny: kolik auto ujelo, tunel, benzínka a město u cedule
  const ven = (dt, ujede) => { V.stav.s += ujede * 3; V.stav.tk = tk; V.stav.lampX = -lampX; V.stav.stanice = station.visible; const q = stopS.slice(1).find((s) => s.s - d > -140 && s.s - d < 140); V.stav.mestoX = q ? (q.s - d) * 3 + 60 : 1e9; V.kam(); V.kazdy(dt); };

  L.tick((dt, { p, G, hurt, toast, sfx, hud, scene, burst }) => {
    if (G.state !== 'play') return;
    if (mode === 'cage') {
      // pauza v Olomouci: auto stojí, křeček běhá po kleci a sbírá semínka
      clock += dt;
      for (const sd of cageSeeds) {
        if (sd.got) continue;
        sd.m.rotation.y += dt * 3; sd.m.position.y = sd.y + Math.sin(clock * 3 + sd.x) * 0.15;
        if (Math.hypot(sd.x - p.x, sd.z - p.z) > 1.7 || Math.abs(sd.y - (p.y + 0.8)) > 1.7) continue;
        sd.got = true; sd.m.visible = false; cageLeft--; G.seeds++; sfx.seed(); hud();
      }
      const few = cageLeft <= 6;
      for (const sd of cageSeeds) {
        sd.tip.visible = few && !sd.got;
        if (sd.tip.visible) sd.tip.position.y = sd.y + 2.9 + Math.abs(Math.sin(clock * 4)) * 0.9;
      }
      const onlyBowl = cageLeft > 0 && cageSeeds.every((sd) => sd.got || sd.high);
      buddy.position.y = FLOOR + Math.abs(Math.sin(clock * 5)) * 0.7;
      G.camRoll = 0;
      G.hints = [{ x0: -999, x1: 999, text: !few ? `Posbírej semínka v kleci. Zbývá ${cageLeft}.` : onlyBowl ? `Ještě ${cageLeft}! Vyskoč do misky s jídlem.` : cageLeft > 0 ? `Ještě ${cageLeft}! Hledej růžové šipky.` : 'Hotovo!' }];
      L.tripAt(d / TOTAL, 'Olomouc · pauza', `${Math.round(d / U)} km`);
      dbg.mode = mode; dbg.cage = cageSeeds; G.b1 = dbg;
      if (cageLeft === 0) { toast('Všechna semínka! Zpátky do kolečka.', 1800); scene(inScene); }
      return;
    }
    if (redo) {                                           // po ztrátě všech srdíček zpátky do posledního města
      redo = false; d = cpD; z = 0; vz = 0; ev = null; slow = 1.2; i0 = 0;
      for (const it of items) it.mesh.visible = false;
      for (const e of events) e.done = e.s < cpD + 30;
    }
    clock += dt;
    if (clock > 1 && clock - dt <= 1) say(L.touch ? 'Pozor na chuchvalce pilin! Uhni, přeskoč je, nebo je rozbij otočkou.' : 'Pozor na piliny! Šipkami uhni, mezerníkem přeskoč, nebo je rozbij otočkou (C).', 6);

    // rychlost kolečka
    const k = d / TOTAL;
    slow = Math.max(0, slow - dt);
    const v = (V0 + (V1 - V0) * k) * (slow > 0 ? 0.55 : 1);
    lastV = v;
    d = Math.min(TOTAL, d + v * dt);
    wheel.rotation.z = -d / R + wOff;

    // města po cestě: cedule, krátké zvolnění a místo, odkud se pokračuje po pádu
    const next = stopS[stopI];
    if (next && d >= next.s && stopI < stopS.length - 1) {
      cpD = next.s; slow = 2.4; stopI++;
      if (next.name === 'Olomouc' && !cageDone) { cageDone = true; scene(outScene); return; }   // v půlce cesty ven z kolečka
      toast(`${next.name}!`, 1700); sfx.ding();
    }
    if (!border && d > 352 * U) { border = true; say('Jsme na Slovensku!', 3); sfx.ding(); }
    const prev = stopS[stopI - 1], to = stopS[Math.min(stopI, stopS.length - 1)];
    L.tripAt(k, `${prev.name} → ${to.name}`, `${Math.round(d / U)} km`);
    signs.forEach((g, i) => {
      const ds = stopS[i + 1].s - d;
      g.visible = ds < 120 && ds > -40;
      if (g.visible) g.position.set(ds * 2.4 - 4, -14, 36);
    });

    // tunel: setmí se a nad hlavou běží lampy
    const inTun = tunnels.find((t) => d > t.a && d < t.b) || null;
    if (inTun && tun !== inTun) say(inTun.name, 2.6);
    tun = inTun;
    tk = Math.min(1, Math.max(0, tk + (tun ? 1.6 : -1.6) * dt));
    if (tk > 0 || G.b1lit !== 0) {
      G.b1lit = tk;
      L.bg(tmpC.lerpColors(DAY, DARK, tk));
      L.dim(1 - tk * 0.74);
      for (const o of outside) o.visible = tk < 0.5;
    }
    lampX = (lampX + v * 3 * dt) % 36;
    let nearest = 99;
    lamps.forEach((g, i) => {
      g.visible = tk > 0.05;
      g.position.x = -70 + Math.floor(i / 2) * 36 - lampX + 36;
      nearest = Math.min(nearest, Math.abs(g.position.x - 4));
    });
    tunnelLight.intensity = tk * (120 + 260 * Math.max(0, 1 - nearest / 18));
    for (const g of trees) { g.position.x -= v * 3 * dt; if (g.position.x < -110) g.position.x += 300; }
    ven(dt, v * dt);

    // zatáčka nebo brzdění
    for (const e of events) if (!e.done && d >= e.s) {
      e.done = true; ev = e; evT = 0;
      say(e.brake ? `Táta brzdí! Táhne to ${e.dir > 0 ? 'doprava →' : '← doleva'}` : `Zatáčka! Táhne to ${e.dir > 0 ? 'doprava →' : '← doleva'}`, e.dur + 0.4);
      if (e.brake) sfx.stomp();
    }
    let pull = 0, roll = 0;
    if (ev) {
      evT += dt;
      const lead = 0.55, u = (evT - lead) / ev.dur;
      const e = evT < lead ? 0 : Math.sin(Math.min(1, u) * Math.PI) ** 0.6;
      pull = ev.dir * ev.pull * e;
      roll = ev.dir * (ev.brake ? 0.07 : 0.11) * (evT < lead ? smooth(evT / lead) * 0.35 : 0.35 + 0.65 * e) + (ev.brake ? Math.sin(evT * 40) * 0.012 : 0);
      if (u >= 1) ev = null;
    }
    G.camRoll = (G.camRoll || 0) + (roll - (G.camRoll || 0)) * Math.min(1, dt * 8);

    // křeček: do stran podle hráče, dopředu běží sám
    const side = Math.max(-1, Math.min(1, G.towSide || 0));
    vz += (side * 10.5 - vz) * Math.min(1, dt * 11);
    z += (vz + pull) * dt;
    if (Math.abs(z) > MAXZ) { z = Math.sign(z) * MAXZ; vz = 0; }
    p.x = 0; p.z = z; p.vx = p.vz = 0; p.hx = 1; p.hz = 0;
    G.cam.yaw = 0; G.cam.pitch = PITCH;
    buddy.position.y = FLOOR + Math.abs(Math.sin(clock * 3)) * (Math.sin(clock * 0.7) > 0.5 ? 0.9 : 0);

    // věci na kolečku přijíždějí shora zepředu a odjíždějí pod křečkem dozadu
    while (i0 < items.length && items[i0].s < d - 5) { items[i0].mesh.visible = false; i0++; }
    for (let i = i0; i < items.length; i++) {
      const it = items[i], ds = it.s - d;
      if (ds > 27) break;
      if (it.got) continue;
      const phi = ds / R, rr = R - it.h;
      it.mesh.visible = true;
      it.mesh.position.set(rr * Math.sin(phi), R - rr * Math.cos(phi), it.z);
      it.mesh.rotation.z = phi;
      if (it.type !== 'pile') it.mesh.rotation.y = clock * 3 + it.s;
      if (Math.abs(ds) > 1.35) continue;
      const dz = Math.abs(it.z - z);
      if (it.type === 'pile') {
        if (dz < 1.75 && p.spin > 0) {
          // otočka chuchvalec rozmetá a křeček proběhne skrz, stejně jako když otočkou srazí pavouka
          it.got = true; it.mesh.visible = false; smashed++;
          burst(it.mesh.position.x, it.mesh.position.y + 0.8, it.z, 0xe8cf9a, 16); sfx.pop();
        } else if (dz < 1.75 && p.y < 1.0) { hurt(); if (G.state === 'dead') redo = true; }
      } else if (dz < 1.6 && Math.abs(it.h - (p.y + 0.8)) < 1.4) {
        it.got = true; it.mesh.visible = false;
        if (it.type === 'seed') { G.seeds++; sfx.seed(); }
        else { G.hearts = Math.min(G.cfg.hearts, G.hearts + 1); sfx.heal(); }
        hud();
      }
    }

    hintT -= dt;
    G.hints = hintT > 0 ? [{ x0: -99, x1: 99, text: hintText }] : [];
    dbg.smashed = smashed; dbg.mode = mode; dbg.d = d; dbg.z = z; dbg.v = v; dbg.tk = tk; dbg.jump = (to) => { d = to; i0 = 0; }; G.b1 = dbg;

    if (d >= TOTAL && !ended) { ended = true; L.goal([-6, -2, -9, 6, 14, 9], arrive); }
  });

  // =====================================================================
  // Závěr: Lemešany. Před domem čeká babička Marika, dědeček Marian a Sheldon.
  // =====================================================================
  const X0 = 700, ax = (x) => X0 + x;
  const BEIGE = 0xe6c08f, BROWN = 0x6b4a3a, WHITE = 0xf7f3ea;
  V.stary(() => deco(ax(-140), -1, -100, ax(140), 0, 80, 0x86c97a, { cast: false }));
  pad(ax(-140), 30, ax(140), 80, 0x5d6168);
  pad(ax(1.5), 2, ax(12.5), 30, 0xb9b3ad, 0.045, 'tile');                // chodníček od branky ke schodům
  pad(ax(-13), -6, ax(-4.5), 30, 0xa9a59c, 0.04, 'tile');               // vjezd do garáže
  const nove = V.znacka();
  // dům: béžový, hnědá sedlová střecha štítem do ulice
  deco(ax(-14), 0, -30, ax(12), 22, -6, BEIGE);
  {
    const tri = (pts, depth, color, zFront) => {
      const sh = new THREE.Shape();
      pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }), std(color, { roughness: 0.9 }));
      m.position.set(X0, 0, zFront - depth); m.castShadow = true;
      L.raw(m);
    };
    tri([[-16, 21.4], [14, 21.4], [-1, 31.4]], 26.5, BROWN, -5);
    tri([[-13.6, 22], [11.6, 22], [-1, 30.2]], 0.3, BEIGE, -4.75);
  }
  const win = (x0, y0, x1, y1, frame = WHITE) => {
    deco(ax(x0) - 0.3, y0 - 0.3, -6, ax(x1) + 0.3, y1 + 0.3, -5.8, frame, { cast: false });
    deco(ax(x0), y0, -5.8, ax(x1), y1, -5.72, 0x9fc4dd, { cast: false });
    deco(ax((x0 + x1) / 2) - 0.1, y0, -5.72, ax((x0 + x1) / 2) + 0.1, y1, -5.68, frame, { cast: false });
  };
  win(-10.5, 9, -6, 13.6); win(-1.5, 9, 3.5, 13.6);
  win(-10, 17.2, -7, 21); win(-0.6, 16.3, 2.4, 21.8, 0x5a3d30);
  deco(ax(-4), 15.7, -6, ax(6.6), 16.1, -3.2, 0xd9d4cb);                 // balkon
  deco(ax(-4), 18.7, -3.45, ax(6.6), 18.95, -3.2, WHITE, { cast: false });
  for (let x = -4; x <= 6.6; x += 0.66) deco(ax(x) - 0.09, 16.1, -3.42, ax(x) + 0.09, 18.7, -3.24, WHITE, { cast: false });
  deco(ax(-12.6), 0, -6, ax(-5), 5.4, -5.84, 0xf1ede4, { cast: false }); // garážová vrata
  for (let y = 1.3; y < 5.3; y += 1.3) deco(ax(-12.6), y, -5.84, ax(-5), y + 0.07, -5.8, 0xcfc9bd, { cast: false });
  // schody ke dveřím vpravo, nad nimi stříška
  const STEP_H = 0.85, STEP_D = 1.33;
  for (let i = 0; i < 6; i++) deco(ax(8), 0, -6, ax(12), (i + 1) * STEP_H, 2 - i * STEP_D, 0xb9b3ad);
  const stairY = (x, z) => (x < X0 + 7.6 || x > X0 + 12.4 || z > 2 ? 0 : Math.min(6, Math.floor((2 - z) / STEP_D) + 1) * STEP_H);
  deco(ax(8.5), 5.1, -6.04, ax(11.5), 12.4, -5.9, 0x2a2420, { cast: false });
  V.stareOd(nove);
  const door = L.put(M.box(3, 7.3, 0.14, WHITE), ax(10), 8.75, -5.8);
  const nove2 = V.znacka();
  deco(ax(9.4), 9.6, -5.74, ax(10.6), 11.2, -5.7, 0x9fc4dd, { cast: false });
  deco(ax(7.9), 13, -6, ax(12.6), 13.3, -3.4, BROWN);
  V.stareOd(nove2);
  label('218', ax(6.9), 9.6, -5.78, 'n', { size: 1.1, color: '#3a2a35' });
  const nove3 = V.znacka();
  // plot: kamenné sloupky, mezi nimi růžovohnědé laťky prohnuté do oblouku, branka je otevřená
  {
    const POSTS = [-43, -34, -25, -16, -7, 2, 8, 17, 26, 35, 44];
    for (const x of POSTS) {
      deco(ax(x) - 0.8, 0, 19.2, ax(x) + 0.8, 4.7, 20.8, 0xa9a59c);
      deco(ax(x) - 0.95, 4.7, 19.05, ax(x) + 0.95, 5, 20.95, 0x8f8b82, { cast: false });
    }
    for (let i = 0; i < POSTS.length - 1; i++) {
      const a = POSTS[i] + 0.8, b = POSTS[i + 1] - 0.8;
      if (POSTS[i] === 2) continue;                                       // branka
      if (POSTS[i] === -16) continue;                                     // otevřená vrata k garáži
      deco(ax(a), 0, 19.6, ax(b), 0.9, 20.4, 0x9a968d);
      const n = Math.round((b - a) / 0.85);
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5) / n, x = a + (b - a) * u;
        deco(ax(x) - 0.28, 0.9, 19.9, ax(x) + 0.28, 4.6 - Math.sin(u * Math.PI) * 0.8, 20.1, 0xc98f84, { cast: false });
      }
    }
  }
  // sousedé: vlevo krémový domek s tmavou střechou, vpravo světle zelený dům s balkonem
  deco(ax(-54), 0, -34, ax(-24), 11, -10, 0xf0e2b8);
  { const r = new THREE.Mesh(new THREE.ConeGeometry(24, 8, 4), std(0x5a3d3a)); r.rotation.y = Math.PI / 4; r.scale.z = 0.8; L.put(r, ax(-39), 15, -22); }
  deco(ax(-100), 0, -44, ax(-66), 20, -16, 0xf2d98a);
  deco(ax(22), 0, -40, ax(60), 25, -9, 0xbfe3a0);
  deco(ax(21.6), 25, -40.4, ax(60.4), 26, -8.6, 0xd9ead0);
  deco(ax(26), 13.4, -9, ax(60), 13.8, -5.5, 0xe9eee4);
  for (let x = 26; x <= 60; x += 1) deco(ax(x) - 0.1, 13.8, -5.8, ax(x) + 0.1, 16.4, -5.6, 0xffffff, { cast: false });
  deco(ax(26), 16.4, -5.85, ax(60), 16.65, -5.55, 0xffffff, { cast: false });
  for (const x of [30, 40, 50]) { deco(ax(x), 3, -9, ax(x + 5), 9, -8.8, 0x9fc4dd, { cast: false }); deco(ax(x), 16, -9, ax(x + 5), 22, -8.8, 0x9fc4dd, { cast: false }); }
  V.stareOd(nove3);
  // zahrádka
  for (const [x, z, s] of [[-2.5, -2, 0.9], [2, -3, 1.1], [5.5, -2.5, 0.8], [-20, 6, 1], [18, 8, 0.9]]) bush(ax(x), z, s);
  for (const [x, z, h] of [[-0.5, 1, 7], [3.6, 0.5, 5.5], [15, -1, 6.5]]) V.stare(L.put(new THREE.Mesh(new THREE.ConeGeometry(1.5, h, 8), std(0x2f6f3a)), ax(x), h / 2, z));
  V.stary(() => deco(ax(13), 0, 21.6, ax(15), 3.2, 23.6, 0x26262a));                    // popelnice
  label('218', ax(14), 2, 23.65, 'n', { size: 0.9, color: '#e03131' });

  const car2 = L.put(hatchback(0x2f9e44), ax(-90), 0, HD.pbr ? 41 : 38); if (HD.pbr) car2.scale.setScalar(BIG);
  car2.rotation.y = -Math.PI / 2;
  const mk = (who, x, z) => human(L, who, ax(x), z);
  const dad = mk('dad', -17.4, 34.6), deny = mk('deny', -17.4, 41.5), natalka = mk('natalka', -20.4, 34.6), terezka = mk('terezka', -20.4, 41.5), FAR = HD.pbr ? 64 : 72;
  const marika = mk('marika', 10, -6.6), marian = mk('marian', 10, -6.6), dog = HD.pbr ? hdDog(L) : L.put(sheldon(L), ax(10), 0, -6.6); dog.position.set(ax(10), 0, -6.6);
  giveCage(L, natalka, 'faflik', FAMILY.natalka.h);
  giveCage(L, terezka, 'lili', FAMILY.terezka.h);
  const P = (pts) => pts.map(([x, z]) => [ax(x), z]);
  const down = [[10, -6.6], [10, 3], [5, 12], [5, 19]];
  const cast = [
    actor(dad, 4.0, P(HD.pbr ? [[-24.6, 34], [-19, 31], [-9.5, 28.4]] : [[-17.4, 34.6], [-15, 31], [-9.5, 28.4]]), HD.pbr ? 6.6 : 6),
    actor(natalka, 4.6, P(HD.pbr ? [[-31, 34], [-26, 30], [-2, 26.4]] : [[-20.4, 34.6], [-18, 31.5], [-2, 26.4]]), HD.pbr ? 7.4 : 6.5),
    actor(deny, HD.pbr ? 4.4 : 5.2, P(HD.pbr ? [[-24.6, 48], [-11, 48], [-10, 34], [-6, 27.2]] : [[-17.4, 41.5], [-11, 41], [-10.5, 32], [-6, 27.2]]), HD.pbr ? 9 : 7),
    actor(terezka, HD.pbr ? 5.2 : 5.8, P(HD.pbr ? [[-31, 48], [-10, 49], [-9.4, 34], [1, 28.6]] : [[-20.4, 41.5], [-24.6, 40.5], [-24.6, 32.5], [1, 28.6]]), HD.pbr ? 9.5 : 7.5),
    actor(marika, 4.9, P([...down, [6.4, 25.6]]), 5.2, stairY),
    actor(marian, 5.7, P([...down, [11.4, 27]]), 5, stairY),
  ];
  const dogA = actor(dog, 4.1, P([...down, [4, 25], [7, 31.6]]), 15, stairY);
  const hearts = [];
  for (let i = 0; i < 12; i++) hearts.push({ m: L.put(HD.pbr ? heart(0.42) : M.sph(0.3, 0xff4f7b, 1, 1, 0.5), 0, -80, 0, false), t0: 10.6 + i * 0.26, x: ax(-6 + rnd() * 16), z: 25 + rnd() * 4 });
  const CAM_A = [X0 - 6, 10, 70, X0 - 5, 5, 18], CAM_B = [X0 - 2, 9, 61, X0 - 3, 5.6, 20];
  const says = [[6.9, '„Haf! Haf! Haf!“'], [8.6, '„Babi! Dědo!“'], [10.6, '„Vítejte v Lemešanech!“']];
  let sayI = 0, honk = false, faded = true;
  const name = NAMES[hard ? 'faflik' : 'lili'];

  const arrive = {
    cam: CAM_A,
    begin({ p, G }) {
      p.hidden = true; p.x = X0; p.y = 0; p.z = 22; G.cam.x = X0; G.cam.z = 22; G.cam.y = 0;
      G.camRoll = 0; G.hints = [];
      L.bg(DAY); L.dim(1);
      tunnelLight.intensity = 0;
      for (const g of lamps) g.visible = false;
      V.stav.konec = true; V.kam();
      L.tripAt(1, 'Lemešany', `${TRIP_KM} km`);
    },
    step(dt, { t, sfx, toast, cam, fade }) {
      if (faded && t < 1.2) fade('Lemešany. Jsme tady!');
      else if (faded) { faded = false; fade(null); }
      // Mazda přijede a zastaví u plotu
      const u = smooth((t - 0.9) / 2.8);
      car2.position.x = ax(-90 + FAR * (1 - (1 - clamp01((t - 0.9) / 2.8)) ** 2));
      if (!honk && u >= 1) { honk = true; sfx.ding(); }
      door.visible = t < 3.9;
      const e = smooth((t - 6.4) / 2.2);
      cam(CAM_A.map((a, i) => a + (CAM_B[i] - a) * e));
      while (sayI < says.length && t > says[sayI][0]) { toast(says[sayI++][1], 1700); sfx.ding(); }

      for (const a of cast) {
        if (!a.shown && t >= a.t0 && a.path[0][1] > 30) sfx.stomp();   // bouchnutí dveří auta
        if (stepActor(a, t, dt)) a.yaw = a.g === marika || a.g === marian ? -1.05 : HD.pbr ? 0.75 : 1.15;
        if (a.g === dad && a.shown) driver(car2, false);
      }
      // dospělí mávají, holky zvedají klece
      const wave = clamp01((t - 8.6) / 0.5);
      if (HD.pbr) {
        dad.userData.fam.wave = wave; deny.userData.fam.wave = clamp01(wave * 2 - 0.6); marika.userData.fam.up = wave; marian.userData.fam.wave = wave;
        for (const [g, h, q] of [[natalka, 8.4, 0], [terezka, 6.8, 2]]) { const y = wave * (0.05 + Math.sin(t * 5 + q) * 0.02); g.userData.cage.position.y = h * (0.36 + y); g.userData.fam.carry.y = 0.36 + 0.45 / h + y; }
      } else for (const g of [dad, deny, marika, marian]) g.userData.arms.forEach((arm, i) => { arm.rotation.z = (i ? 1 : -1) * wave * (2.3 + Math.sin(t * 9 + i) * 0.35); });
      if (!HD.pbr) for (const g of [natalka, terezka]) if (cast.find((a) => a.g === g).done) g.position.y = Math.abs(Math.sin(t * 6 + g.position.x)) * 0.25 * wave;
      // Sheldon vyletí první a pak skáče kolem holek
      if (!dogA.done) stepActor(dogA, t, dt, 16);
      else {
        dog.visible = true;
        const a = t * 2.6;
        dog.position.set(ax(2 + Math.cos(a) * 5), Math.abs(Math.sin(t * 9)) * 0.9, 31.6 + Math.sin(a) * 1.5);
        dog.rotation.y = Math.atan2(-Math.sin(a) * 5, Math.cos(a) * 1.5);
      }
      dog.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 22 + i * 1.6) * 0.6; });
      dog.userData.tail.rotation.z = Math.sin(t * 26) * 0.6;
      for (const h of hearts) {
        const a = t - h.t0;
        if (a < 0 || a > 2.4) { h.m.position.y = -80; continue; }
        h.m.position.set(h.x + Math.sin(a * 4 + h.z) * 0.3, 2 + a * 3, h.z);
      }
      return t > 13.8;
    },
  };
  V.hotovo({ wheel, signs, door });
  L.winText(`Po ${TRIP_KM} kilometrech jsou všichni v Lemešanech u babičky Mariky a dědečka Mariana. Sheldon štěká radostí a ${name} má za sebou pořádný běh v kolečku!`);
}
