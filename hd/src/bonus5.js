// Bonus 5: Školní jídelna. Křeček jede na tácu kuchyní, přeskakuje talíře a naběračky
// a cestou staví hamburger ve správném pořadí. Nakonec si z něj ustele.
import { HD } from './hdset.js';
import * as PPL from './hdpeople.js';
import { person } from './bonus1.js';
import * as BK from './bonuskit.js';
import { jidelna } from './hdb5.js';

const TOP = 5.2, LEN = 84, WHO = ['Male_Adult_02', 'Female_Adult_05', 'Male_Adult_06', 'Female_Adult_01', 'Male_Adult_14', 'Female_Adult_04'];
const ACC = { bunB: 'spodní houska', leaf: 'salát', patty: 'maso', cheese: 'sýr', tomato: 'rajče', onion: 'cibule', pickle: 'okurka', bunT: 'vrchní houska' };

export function buildBonus5(L) {
  const { THREE, M, hard } = L, { std, smooth, clamp } = BK, rnd = BK.random(57), real = HD.pbr, name = BK.NAMES[hard ? 'faflik' : 'lili'];
  const ORDER = hard ? ['bunB', 'leaf', 'patty', 'cheese', 'tomato', 'onion', 'pickle', 'bunT'] : ['bunB', 'patty', 'cheese', 'tomato', 'leaf', 'bunT'], V = hard ? 12 : 9.6;
  L.bounds(-40); L.noShoot(); L.tow(); L.fullJump(); L.bg(0xe9ede8); L.flag({ winTitle: 'Dobrou noc, hamburgere!' });
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; o.userData.hdSkip = true; return o; };
  const box = (x0, y0, z0, x1, y1, z1, m) => mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), cyl = (a, b, h, m, x, y, z, n = 32) => mesh(new THREE.CylinderGeometry(a, b, h, n), m, x, y, z);
  const tiles = (n, base, line, rx, ry) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), s = 256 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = Math.round((rnd() - 0.5) * 9); g.fillStyle = `rgb(${base.map((q) => q + v).join()})`; g.fillRect(i * s, j * s, s, s); } g.strokeStyle = line; g.lineWidth = 2.4; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 256); g.moveTo(0, i * s); g.lineTo(256, i * s); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
  const prazdne = (n) => { for (let i = 0; i < n; i++) rnd(); return null; };   // vzhled z hdb5.js, ale stejná řada náhody: přísady a překážky zůstanou na svých místech
  const STEEL = std(0xd9dee2, { metalness: 0.6, roughness: 0.34 }), DARK = std(0x3a3f45, { metalness: 0.5, roughness: 0.5 }), WHITE = std(0xf6f5f0, { roughness: 0.25 }), SOUP = HD.waves ? BK.liquid({ deep: 0xc8321b, k: 1.7, amp: 0.45, room: 0xffe2b8 }) : std(0xc8321b, { roughness: 0.12 }), RAIL = std(0xd8dde1, { metalness: 0.95, roughness: 0.18 }), FLOOR = std(0xffffff, { map: real ? prazdne(16) : tiles(4, [196, 176, 160], '#a3917f', 14, 10), roughness: 0.35 }), WALL = std(0xffffff, { map: real ? prazdne(64) : tiles(8, [240, 243, 240], '#ccd4d0', 7, 1.6), roughness: 0.22 }), HALL = std(0xf0d9a4, { roughness: 0.95 }), WOOD = std(0xb98a58, { roughness: 0.6 }), LAMP = new THREE.MeshBasicMaterial({ color: 0xffffff }), PANE = HD.sky ? BK.skyWindow({ yaw: 2.6, hills: 0.9 }) : new THREE.MeshBasicMaterial({ color: 0xbfe0f5 });

  const K = real ? jidelna(L, { LEN, TOP, SOUP, PANE, BK }) : null;

  // ---------- kuchyň se skládá ze tří stejně dlouhých dílů, které se přesouvají dopředu
  const chunks = [], chef = (p, o, h) => { if (!p) { const hat = cyl(1.05 * h / 8, 0.95 * h / 8, 1.5 * h / 8, WHITE, 0, 8.4 * h / 8, 0); o.add(hat); return; }
    const g = new THREE.Group(), cl = std(0xfbfbf8, { roughness: 0.95 }); g.add(mesh(new THREE.CylinderGeometry(0.063, 0.061, 0.045, 26), cl, 0, 0.098, 0.006)); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g.add(mesh(new THREE.SphereGeometry(0.032, 12, 10), cl, Math.cos(a) * 0.043, 0.138, 0.006 + Math.sin(a) * 0.043)); } g.add(mesh(new THREE.SphereGeometry(0.05, 14, 10), cl, 0, 0.145, 0.006));
    const ap = new THREE.Group(), pl = new THREE.CylinderGeometry(0.105, 0.125, 0.34, 26, 1, true, -1.15, 2.3).scale(1, 1, 0.74); ap.add(mesh(pl, std(0xfbfbf8, { side: THREE.DoubleSide, roughness: 0.95 }), 0, -0.06, 0.018)); p.gear = [[PPL.BONE.Head, g], [PPL.BONE.Spine1, ap]]; p.o.add(g, ap); };
  function someone(g, i, x, z, yaw, h, cook) {
    if (!HD.pbr) { const o = person(L, { h, top: cook ? 0xf4f4f0 : [0x2f8f4e, 0xd9480f, 0x1971c2][i % 3], legs: 0x34506e, hair: 0x4a3424, style: 'short' }); o.position.set(x, 0, z); o.rotation.y = yaw; if (cook) chef(null, o, h); g.add(o); return; }
    const p = PPL.stander(L, { name: cook ? WHO[i % WHO.length] : ['Male_Child_01', 'Male_Child_02'][i % 2], x, z, yaw, h, hue: i * 1.3, pos: { get x() { return g.position.x + x; }, z } }); if (cook) chef(p, p.o, h);
    g.add(p.o);
  }
  const potOf = (g, x, z, r, h, what) => { g.add(cyl(r, r, h, STEEL, x, TOP + 0.4 + h / 2, z)); g.add(cyl(r * 0.93, r * 0.93, 0.1, what, x, TOP + 0.42 + h, z)); for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.42, 0.1, 8, 16), STEEL, x + s * (r + 0.2), TOP + 0.4 + h * 0.75, z)); };
  const steam = [];
  function chunk(i) {
    const g = new THREE.Group(); if (real) { g.add(K.dil()); prazdne(1260); } else {
    g.add(box(0, -0.4, -26, LEN, 0, 44, FLOOR), box(0, 0, -26.6, LEN, 21, -26, WALL), box(0, 0, 44, LEN, 21, 44.6, HALL), box(0, 21, -26, LEN, 21.4, 44, std(0xf7f7f4)));
    g.add(box(0, 4.2, -4.4, LEN, 5, 4.4, STEEL), box(0, 5, -4.7, LEN, 5.75, -4.35, RAIL), box(0, 5, 4.35, LEN, 5.45, 4.7, RAIL)); for (const z of [-2.7, -0.9, 0.9, 2.7]) g.add(box(0, 5, z - 0.12, LEN, 5.06, z + 0.12, RAIL)); for (let x = 6; x < LEN; x += 12) for (const z of [-3.9, 3.9]) g.add(box(x, 0, z - 0.25, x + 0.5, 4.2, z + 0.25, DARK));
    // sporáky, hrnce s rajskou, pánve s šunkofleky a digestoř
    g.add(box(4, 0, -21, LEN - 6, TOP + 0.2, -14, STEEL), box(4, TOP + 0.2, -21, LEN - 6, TOP + 0.4, -14, DARK)); for (let x = 9; x < LEN - 10; x += 13) { g.add(box(x - 3.6, 1, -13.98, x + 3.6, 4.2, -13.9, DARK)); g.add(box(x - 3, 4.4, -13.9, x + 3, 4.6, -13.5, RAIL)); }
    potOf(g, 12, -17.4, 2.5, 4, SOUP); potOf(g, 20, -17.4, 2, 3, SOUP); potOf(g, 56, -17.4, 2.6, 4.2, SOUP);
    for (const x of [33, 45, 69]) { g.add(cyl(3.1, 2.8, 0.8, DARK, x, TOP + 0.8, -17.4)); const n = 70, m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.07, 0.55), std(0xf0d488, { roughness: 0.6 }), n), o = new THREE.Object3D(), c = new THREE.Color(); for (let j = 0; j < n; j++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 2.5; o.position.set(x + Math.cos(a) * r, TOP + 1.2 + rnd() * 0.5 * (1 - r / 3), -17.4 + Math.sin(a) * r); o.rotation.set(rnd() * 0.8, rnd() * 6, rnd() * 0.8); o.updateMatrix(); m.setMatrixAt(j, o.matrix); m.setColorAt(j, c.setHex(j % 4 ? 0xffffff : 0xe08a86)); } m.userData.hdSkip = true; g.add(m); }
    { const h = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 6, 3.4, 4, 1).rotateY(Math.PI / 4).scale(8.4, 1, 1), STEEL); h.position.set(41, 16.6, -18); h.userData.hdSkip = true; h.castShadow = true; g.add(h); }
    }
    for (const x of [12, 56]) for (let j = 0; j < 4; j++) { const s = BK.glow(L, 0xffffff, 4, 0.12); g.add(s); steam.push([s, x, j]); }
    // police s talíři, vývěsky, lustry
    if (!real) g.add(box(24, 11, -25.9, 58, 11.3, -23.6, STEEL)); if (!real) for (let j = 0; j < 9; j++) for (let k = 0; k < 4; k++) g.add(cyl(1.2, 0.8, 0.14, WHITE, 26 + j * 3.6, 11.45 + k * 0.17, -24.7, 22));
    const sg = (text, x, y, z, ry, size, color) => { const m = M.makeLabel(text, { size, color }); m.position.set(x, y, z); m.rotation.y = ry; m.userData.hdSkip = true; g.add(m); };
    if (!real) { g.add(box(39.8, 13.4, -8, 40.2, 17.4, 8, std(0x2c4a3a, { roughness: 0.9 }))); for (const z of [-6, 6]) g.add(box(39.95, 17.4, z - 0.05, 40.05, 21, z + 0.05, DARK)); } sg(['Dnes: rajská', 'Dnes: šunkofleky', 'Dnes: hamburger'][i % 3], 39.7, 15.4, 0, -Math.PI / 2, 1.9, '#ffffff');
    if (!real) for (let x = 10; x < LEN; x += 21) g.add(box(x, 20.5, -9, x + 7, 20.9, -6, LAMP), box(x, 20.5, 14, x + 7, 20.9, 17, LAMP));
    // jídelna: stoly, židle, okna
    if (!real) for (let x = 12; x < LEN; x += 24) { g.add(box(x - 5, 4, 26, x + 5, 4.4, 34, WOOD)); for (const [a, b] of [[-4.4, 27], [4, 27], [-4.4, 33], [4, 33]]) g.add(box(x + a, 0, b, x + a + 0.4, 4, b + 0.4, DARK)); for (const [a, s] of [[-2.5, 1], [2.5, 1], [-2.5, -1], [2.5, -1]]) { const z = 30 + s * 6; g.add(box(x + a - 1.1, 2.4, z - 1.1, x + a + 1.1, 2.65, z + 1.1, WOOD), box(x + a - 1.1, 2.65, z + s * 1 - 0.1, x + a + 1.1, 5, z + s * 1 + 0.1, WOOD)); for (const q of [-0.9, 0.7]) for (const w of [-0.9, 0.7]) g.add(box(x + a + q, 0, z + w, x + a + q + 0.2, 2.4, z + w + 0.2, DARK)); } g.add(cyl(1, 0.7, 0.14, WHITE, x - 2, 4.5, 28.4), cyl(1, 0.7, 0.14, WHITE, x + 2, 4.5, 31.6)); g.add(box(x - 6, 7.5, 43.8, x + 6, 17, 44, PANE), box(x - 6.4, 7, 43.6, x + 6.4, 7.5, 44, WHITE), box(x - 0.2, 7.5, 43.6, x + 0.2, 17, 43.8, WHITE)); }
    if (!real) BK.bake(g); someone(g, i * 2, 27, -10.6, 0.25, 10.2, true); someone(g, i * 2 + 1, 62, -10.6, -0.3, 10, true); someone(g, i, 48, 10.5, Math.PI + 0.2, 7.6, false); if (!L.touch) someone(g, i + 1, 74, 10.8, Math.PI - 0.3, 7.2, false);
    g.position.x = (i - 1) * LEN; L.raw(g); chunks.push(g);
  }
  for (let i = 0; i < 3; i++) chunk(i);
  L.block(-300, 3, -4.4, 6000, TOP, 4.4, 0, { hide: true }); L.spawn(0, TOP, 0, 0);
  const sun = new THREE.HemisphereLight(0xffffff, 0xd8c8b8, real ? 0.05 : 0.55); L.raw(sun);

  // ---------- tác pod křečkem
  const tray = real ? K.tac() : new THREE.Group(); if (!real) { const m = std(0xb5402c, { roughness: 0.42 }), sh = new THREE.Shape(), w = 1.7, d = 1.25, r = 0.35; sh.moveTo(-w + r, -d); sh.lineTo(w - r, -d); sh.quadraticCurveTo(w, -d, w, -d + r); sh.lineTo(w, d - r); sh.quadraticCurveTo(w, d, w - r, d); sh.lineTo(-w + r, d); sh.quadraticCurveTo(-w, d, -w, d - r); sh.lineTo(-w, -d + r); sh.quadraticCurveTo(-w, -d, -w + r, -d); tray.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04 }).rotateX(-Math.PI / 2), m, 0, -0.14, 0)); const pts = sh.getPoints(8).map((q) => new THREE.Vector3(q.x, 0, q.y)); tray.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1), 90, 0.085, 8, true), m, 0, 0.06, 0)); } L.put(tray, 0, TOP, 0);

  // ---------- co patří do hamburgeru
  const BUN = std(0xd08a3c, { roughness: 0.45 }), CRUMB = std(0xf2ddb0, { roughness: 0.95 }), THICK = { bunB: 0.42, patty: 0.36, cheese: 0.1, tomato: 0.16, leaf: 0.16, onion: 0.14, pickle: 0.13, bunT: 0.8 };
  function food(k) {
    if (real) return K.jidlo(k);
    const g = new THREE.Group(), add = (...a) => { const m = mesh(...a); g.add(m); return m; };
    if (k === 'bunB') { add(new THREE.LatheGeometry([[0, 0], [0.86, 0], [1.08, 0.12], [1.12, 0.26], [1.06, 0.38], [0, 0.4]].map((q) => new THREE.Vector2(...q)), 40), BUN); add(new THREE.CylinderGeometry(1.05, 1.05, 0.03, 40), CRUMB, 0, 0.405, 0); }
    if (k === 'bunT') { add(new THREE.SphereGeometry(1.14, 40, 20, 0, 6.283, 0, Math.PI / 2).scale(1, 0.66, 1), BUN, 0, 0.06, 0); add(new THREE.CylinderGeometry(1.13, 1.05, 0.08, 40), CRUMB, 0, 0.03, 0); const n = 60, m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6).scale(0.7, 0.5, 1.2), std(0xfbeec8), n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / n) * 0.92; o.position.set(Math.cos(a) * r, 0.06 + 0.66 * Math.sqrt(1.3 - r * r) + 0.005, Math.sin(a) * r); o.rotation.y = i; o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.userData.hdSkip = true; g.add(m); }
    if (k === 'patty') { const q = new THREE.CylinderGeometry(1.1, 1.08, 0.34, 40, 4), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const n = Math.sin(p.getX(i) * 17) * Math.cos(p.getZ(i) * 15 + p.getY(i) * 9) * 0.03; p.setXYZ(i, p.getX(i) * (1 + n), p.getY(i) + n, p.getZ(i) * (1 + n)); } q.computeVertexNormals(); add(q, std(0x5e3520, { roughness: 0.85 }), 0, 0.17, 0); }
    if (k === 'cheese') { const q = new THREE.BoxGeometry(1.95, 0.07, 1.95, 14, 1, 14), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) - Math.max(0, r - 1.02) * 0.62); } q.computeVertexNormals(); add(q, std(0xffb52a, { roughness: 0.35 }), 0, 0.05, 0); }
    if (k === 'tomato') for (const [x, z] of [[-0.42, 0.2], [0.42, 0.2], [0, -0.45]]) { add(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 28), std(0xd22a1c, { roughness: 0.2 }), x, 0.07 + (z < 0 ? 0.03 : 0), z); add(new THREE.TorusGeometry(0.33, 0.07, 6, 24).rotateX(Math.PI / 2).scale(1, 0.4, 1), std(0xf28a6a, { roughness: 0.3 }), x, 0.13 + (z < 0 ? 0.03 : 0), z); }
    if (k === 'leaf') { const h = new THREE.RingGeometry(0.05, 1.34, 72, 7).rotateX(-Math.PI / 2), p = h.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x); p.setY(i, Math.sin(a * 13) * 0.13 * Math.max(0, r - 0.6) * 1.4 + Math.sin(a * 5 + r * 6) * 0.03 - Math.max(0, r - 1) * 0.3); } h.computeVertexNormals(); add(h, std(0x79b94a, { side: THREE.DoubleSide, roughness: 0.55 }), 0, 0.09, 0); }
    if (k === 'onion') for (const [x, z, r] of [[-0.35, 0.1, 0.6], [0.38, 0.25, 0.5], [0.05, -0.42, 0.55], [0, 0.1, 0.32]]) add(new THREE.TorusGeometry(r, 0.055, 8, 34).rotateX(Math.PI / 2), std(0xe9d3ec, { roughness: 0.25 }), x, 0.07, z);
    if (k === 'pickle') for (const [x, z] of [[-0.5, 0.32], [0.5, 0.36], [0, -0.52], [0, 0.1]]) { add(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 26), std(0x5f7d24, { roughness: 0.3 }), x, 0.07, z); add(new THREE.CylinderGeometry(0.36, 0.36, 0.104, 26), std(0xb2c668, { roughness: 0.3 }), x, 0.07, z); }
    return BK.bake(g);
  }
  // stavěný hamburger jede na vedlejším talíři
  const build = new THREE.Group(); build.add(real ? K.velky(1.9) : cyl(1.75, 1.1, 0.2, WHITE, 0, 0.1, 0)); L.put(build, 8, TOP + 0.2, 7); const shelf = real ? new THREE.Group() : mesh(new THREE.BoxGeometry(240, 0.3, 3.4), STEEL, 0, TOP - 0.05, 7); L.raw(shelf); const ends = [-70, 128].map((d) => { const w = new THREE.Group(); if (real) w.add(K.konec(d)); else w.add(box(-0.5, 0, -26, 0.5, 21, 44, HALL), box(d < 0 ? 0.5 : -0.8, 0, 22, d < 0 ? 0.8 : -0.5, 13, 32, WOOD)); w.userData.d = d; L.raw(w); return w; }); let layer = 0.2;
  const put = (k) => { const m = food(k); m.position.y = layer; m.userData.drop = 1.6; layer += THICK[k]; build.add(m); m.userData.base = m.position.y; return m; };

  // ---------- překážky a nabídka přísad před křečkem
  const things = [], GAP = 44, BLUE = std(0x2f6fb5);
  const plates = (x, z) => { const g = real ? K.talire() : new THREE.Group(), n = real ? 0 : 5; for (let i = 0; i < n; i++) g.add(cyl(1.35, 0.85, 0.16, WHITE, 0, 0.1 + i * 0.2, 0), mesh(new THREE.TorusGeometry(1.33, 0.035, 6, 36).rotateX(Math.PI / 2), BLUE, 0, 0.18 + i * 0.2, 0)); if (!real) BK.bake(g); L.put(g, x, TOP - 0.14, z); things.push({ g, x, z, r: 1.75, h: 1.05, say: 'Přeskoč talíře!' }); };
  const ladle = (x, dir) => { const g = real ? K.naberacka() : new THREE.Group(); if (!real) g.add(mesh(new THREE.SphereGeometry(1.05, 28, 14, 0, 6.283, Math.PI / 2, Math.PI / 2), std(0xc3c9ce, { metalness: 0.9, roughness: 0.22, side: THREE.DoubleSide }), 0, 1.05, -2.6), mesh(new THREE.CircleGeometry(0.98, 28).rotateX(-Math.PI / 2), SOUP, 0, 0.86, -2.6), mesh(new THREE.CapsuleGeometry(0.17, 5.6, 4, 12).rotateX(Math.PI / 2), RAIL, 0, 0.75, 1.1)); g.rotation.y = dir > 0 ? 0 : Math.PI; L.put(g, x, TOP - 0.1, 0); things.push({ g, x, z: 0, wide: true, r: 1.05, h: 0.95, say: 'Přeskoč naběračku!' }); };
  const glass = (x, z) => { const g = real ? K.sklenice() : new THREE.Group(); if (!real) g.add(cyl(0.85, 0.68, 3.2, new THREE.MeshStandardMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.32, roughness: 0.05 }), 0, 1.6, 0), cyl(0.76, 0.64, 2.3, std(0xf0952a, { roughness: 0.2 }), 0, 1.25, 0)); L.put(g, x, TOP - 0.14, z); things.push({ g, x, z, r: 1.35, h: 3.2, say: 'Sklenici musíš objet!' }); };
  const spill = (x, z) => { const q = new THREE.CircleGeometry(1.9, 40).rotateX(-Math.PI / 2), p = q.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(a * 3 + x) * 0.16 + Math.sin(a * 5) * 0.09; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } const m = mesh(q, SOUP, x, TOP + 0.03, z); L.raw(m); things.push({ g: m, x, z, r: 1.7, h: 0.35, slip: true }); };
  const LANE = [-2.6, 0, 2.6], rows = []; let nextOb = 34, nextRow = 56, idx = 0, kind = 0;
  const mark = () => { const s = BK.glow(L, 0xffd23f, 4.6, 0.8); if (real) { s.material.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <logdepthbuf_vertex>', 'gl_Position = projectionMatrix * (mvPosition - vec4(0.0, 0.0, 1.7, 0.0));\n#include <logdepthbuf_vertex>'); }; s.material.customProgramCacheKey = () => 'b5-zare'; } return s; };
  function spawnRow(x) { const want = ORDER[idx]; if (!want) return; const rest = ORDER.filter((k) => k !== want).sort(() => rnd() - 0.5).slice(0, 2), list = [want, ...rest].sort(() => rnd() - 0.5), row = { x, items: list.map((k, i) => { const g = food(k); g.scale.setScalar(0.85); L.put(g, x, TOP + 0.75, LANE[i]); const s = mark(); s.visible = !hard && k === want; s.position.y = 0.3; g.add(s); return { k, g, z: LANE[i], s }; }) }; rows.push(row); }
  function spawnOb(x) { const z = LANE[Math.floor(rnd() * 3)], o = LANE.filter((q) => q !== z)[Math.floor(rnd() * 2)]; [() => plates(x, z), () => ladle(x, 1), () => { plates(x, z); spill(x + 3, o); }, () => { glass(x, z); if (hard) plates(x, o); }, () => ladle(x, -1), () => { plates(x, -1.6); plates(x, 1.6); }][kind++ % 6](); }
  const nSeed = ORDER.length * 2; for (let i = 0; i < nSeed; i++) L.seed(20 + i * 22 + 2, TOP + 0.75 + (i % 3 === 2 ? 1.5 : 0), LANE[(i * 2 + (i >> 1)) % 3]); for (const x of hard ? [178] : [112, 222]) L.carrot(x, TOP + 0.1, 0);

  let clock = 0, slip = 0, slipV = 0, done = 0, vz = 0; const boss = HD.pbr ? new PPL.Person('Female_Adult_09', { h: 10 }) : null, bossO = boss ? boss.o : person(L, { h: 10, top: 0xf4f4f0, legs: 0x34506e, hair: 0x4a3424, style: 'bun' }); chef(boss, bossO, 10); bossO.position.set(0, -300, 0); L.raw(bossO);
  const scroll = (x) => { for (const g of chunks) while (g.position.x + LEN < x - 40) g.position.x += LEN * 3; shelf.position.x = x; for (const w of ends) w.position.x = Math.round(x / 6) * 6 + w.userData.d; steam.forEach(([s, sx, j]) => { const a = (clock * 0.45 + j / 4) % 1; s.position.set(sx + Math.sin(j * 2 + clock) * 0.8, TOP + 4.6 + a * 6, -17.4); s.scale.setScalar(2.4 + a * 4); s.material.opacity = 0.17 * (1 - a); }); };
  const settle = (dt) => { for (const m of build.children) if (m.userData.drop > 0) { m.userData.drop = Math.max(0, m.userData.drop - dt * 6); m.position.y = m.userData.base + m.userData.drop; } };

  L.flag({ belt: () => ({ things, rows, order: ORDER[idx] }) });
  L.tick((dt, { p, G, hurt, toast, sfx, burst }) => {
    clock += dt; const go = V * (1 + Math.min(0.18, idx * 0.025)); p.vx = 0; p.x += go * dt; G.cam.yaw = 0;
    slip -= dt; const steer = clamp(G.towSide || 0, -1, 1) * 9.5; vz += ((slip > 0 ? slipV : steer) - vz) * Math.min(1, dt * (slip > 0 ? 4 : 11)); p.vz = 0; p.z = clamp(p.z + vz * dt, -3.35, 3.35); p.hx = 1; p.hz = vz * 0.05; if (slip > 0) p.hz = Math.sin(clock * 16) * 1.4;
    tray.position.set(p.x, TOP + (p.y > TOP + 0.02 ? 0 : 0.02), p.z); tray.rotation.z = 0; tray.rotation.x = vz * 0.012; tray.rotation.y = slip > 0 ? Math.sin(clock * 14) * 0.4 : 0;
    build.position.x = p.x + 8.5; build.rotation.y += dt * 0.5; settle(dt); scroll(p.x); G.cp = { x: p.x, y: TOP, z: 0, yaw: 0 };
    while (!done && nextOb < p.x + 95) { spawnOb(nextOb); nextOb += hard && kind % 2 ? 13 : hard ? GAP - 13 : GAP; } while (!done && nextRow < p.x + 92) { spawnRow(nextRow); nextRow += GAP; }
    for (let i = things.length - 1; i >= 0; i--) { const o = things[i]; if (o.x < p.x - 16) { L.drop(o.g); things.splice(i, 1); continue; } if (o.hit) continue; if (Math.abs(p.x - o.x) < (o.wide ? o.r : o.r * 0.8) && (o.wide || Math.abs(p.z - o.z) < o.r) && p.y < TOP + o.h) { o.hit = true; if (o.slip) { slip = 0.75; slipV = p.z > 0 ? -7 : 7; toast('Rajská klouže!', 900); sfx.bounce(); } else if (p.inv <= 0) { hurt(); p.vx = p.vz = 0; toast(o.say, 1100); } } }
    for (let i = rows.length - 1; i >= 0; i--) { const r = rows[i]; for (const q of r.items) if (q.g) { q.g.rotation.y += dt * 1.6; q.g.position.y = TOP + 0.75 + Math.sin(clock * 3 + q.z) * 0.12; q.s.visible = !hard && q.k === ORDER[idx]; }
      if (!r.done && p.x > r.x - 0.6) { r.done = true; const q = r.items.find((e) => Math.abs(e.z - p.z) < 1.35 && p.y < TOP + 2.2); if (q && q.k === ORDER[idx]) { idx++; put(q.k); L.drop(q.g); q.g = null; sfx.ding(); burst(r.x + 1, TOP + 1.2, q.z, 0xffd23f, 10); toast(idx < ORDER.length ? `Mňam! Teď ${ACC[ORDER[idx]]}.` : 'Hamburger je hotový!', 1300); rows.forEach((o) => { if (o !== r && ORDER[idx] && !o.items.some((e) => e.k === ORDER[idx])) { const e = o.items[Math.floor(rnd() * 3)]; const g = food(ORDER[idx]); g.scale.setScalar(0.85); g.position.copy(e.g.position); const s = mark(); s.position.y = 0.3; g.add(s); L.drop(e.g); L.raw(g); e.g = g; e.k = ORDER[idx]; e.s = s; } }); } else if (q) { sfx.squeak(); toast(`Ještě ne. Teď patří ${ACC[ORDER[idx]]}.`, 1300); } }
      if (r.x < p.x - 14) { for (const q of r.items) if (q.g) L.drop(q.g); rows.splice(i, 1); } }
    G.status = idx < ORDER.length ? `Hamburger ${idx}/${ORDER.length} · teď ${ACC[ORDER[idx]]}` : 'Hotovo!';
    if (idx >= ORDER.length && !done) { done = p.x + 16; for (const r of rows) for (const q of r.items) if (q.g) q.g.visible = false; for (const o of things) if (o.x > p.x + 2) { o.g.visible = false; o.hit = true; } L.goal([done, 0, -6, done + 30, 14, 6], end); }
    G.hints = clock < 9 ? [{ x0: -1e6, x1: 1e6, text: 'Tác jede sám. Uhýbej do stran, skákej a ber přísady ve správném pořadí.' }] : [];
  });

  // ---------- konec: postýlka z hamburgeru
  const Z = BK.badge(L, 'z', '#7a6ff0', 1), fly = BK.hearts(L, 8, 0.36), say = BK.lines([[0.5, 'Houska je měkká jako peřina.'], [4.6, '„Kdo nám to spí v hamburgeru?“'], [8, '„Pšt. Dneska ho nikdo jíst nebude.“']], 2500); let E = 0, bed = null, lid = null, blanket = null;
  const end = {
    cam: [0, 9, 9, 0, 6, 0],
    begin({ p, G }) { G.hints = []; E = p.x + 6; tray.visible = false; build.visible = false; bed = new THREE.Group(); let y = 0.35; bed.add(real ? K.velky(4) : cyl(4, 2.6, 0.35, WHITE, 0, 0.17, 0)); for (const k of ORDER) { if (k === 'bunT' || k === 'cheese') continue; const m = food(k); m.scale.setScalar(2); m.position.y = y; y += THICK[k] * 2; bed.add(m); } bed.userData.top = y; lid = food('bunT'); lid.scale.setScalar(2); bed.add(lid); blanket = food('cheese'); blanket.scale.setScalar(1.05); bed.add(blanket); L.put(bed, E, TOP - 0.1, 0); bossO.position.set(E + 3, 0, -9); bossO.rotation.y = -0.25; },
    step(dt, { p, t, sfx, toast, cam }) {
      clock += dt; scroll(E); say(t, toast); const top = TOP - 0.1 + bed.userData.top, j = smooth((t - 0.5) / 0.9), x0 = E - 6; p.x = x0 + (E - x0) * j; p.z *= 0.95; p.y = TOP + (top - TOP) * j + Math.sin(j * Math.PI) * 2.6; p.hx = 1 - smooth((t - 1.6) / 0.6) * 0.6; p.hz = smooth((t - 1.6) / 0.6); p.vx = p.vz = 0;
      const b = smooth((t - 2) / 0.7); blanket.position.set(-0.55 * b - 3 * (1 - b), bed.userData.top + 0.62 + (1 - b) * 3, -0.25); blanket.rotation.z = 0.1; const l = smooth((t - 2.9) / 0.8); lid.position.set(-2.1, bed.userData.top + 0.1 + (1 - l) * 7, -0.9); lid.rotation.z = 0.95; lid.rotation.y = -0.4; if (l > 0.98 && !lid.userData.s) { lid.userData.s = 1; sfx.pop(); }
      if (boss && boss.m) { boss.clip('f_idle_breathe_01', t); boss.turn([PPL.BONE.Head], PPL.X, 0.28 * smooth((t - 3.6) / 0.8)); boss.show(); } if (t > 3.8) { Z.visible = true; Z.position.set(E + 1.3 + Math.sin(t * 2) * 0.2, top + 1.6 + ((t * 0.7) % 1.7), 0); } fly(t - 5, E, top + 1.4, 0, 2.6);
      const u = smooth(t / 8); cam([E - 2 + u * 2.6, 10.4 - u * 0.6, 12.5 - u * 2, E + 0.4, 7.2, -1.6]); return t > 11.6;
    },
  };
  L.winText(`${name} ${hard ? 'postavil' : 'postavila'} hamburger přesně podle receptu a usnul${hard ? '' : 'a'} v něm. Kuchařky pro jistotu uvařily další.`);
  L.cam({ back: 1.75, pitch: 0.42, lookUp: 0.4 });
  BK.opening(L, { from: [-14, 13, 16, 14, 6, -12], to: [-11, 9, 4, 10, 5.4, 0], time: 6, says: [[0.2, 'Školní jídelna, půl dvanácté'], [2.6, `${name} ${hard ? 'skočil' : 'skočila'} na tác a má hlad.`], [4.4, `Recept: první je ${ACC[ORDER[0]]}.`]], step(dt) { clock += dt; scroll(0); } });
}
