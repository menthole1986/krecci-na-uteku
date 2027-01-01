// Život a detaily verze HD: členité fasády, koše, kontejnery, zvířata, hřiště, lidé v okolí a drobnosti v bytě.
import * as SND from './hdsound.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W5, HD, quality, qualityName } from './hdset.js';
import * as P from './hdpeople.js';
import { bevelBox, unitBox, bevelInstances } from './hdround.js';

const PI = Math.PI, V3 = THREE.Vector3;
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const level01 = () => ({ low: 0, med: 1, high: 2, ultra: 2 })[qualityName()];

// ---------- sběrač drobných dílů: stovky kvádrů, válců a koulí v jednom vykreslení
const UNIT = {};
const unit = (k) => UNIT[k] || (UNIT[k] = k === 'box' ? unitBox() : k === 'cyl' ? new THREE.CylinderGeometry(1, 1, 1, 18) : new THREE.SphereGeometry(1, 14, 10));
export function parts(raw) {
  const list = { box: [], cyl: [], sph: [] }, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const put = (k, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) => { list[k].push([new THREE.Matrix4().compose(new V3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new V3(w, h, d)), color]); };
  const T = {
    b: (x, y, z, w, h, d, c, rx, ry, rz) => put('box', x, y, z, w, h, d, c, rx, ry, rz),
    box: (x0, y0, z0, x1, y1, z1, c) => put('box', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), c),
    cyl: (x, y, z, r, h, c, rx, ry, rz) => put('cyl', x, y, z, r, h, r, c, rx, ry, rz),
    sph: (x, y, z, a, b, d, c, rx, ry, rz) => put('sph', x, y, z, a, b, d, c, rx, ry, rz),
    done({ cast = true, rough = 0.82, metal = 0 } = {}) {
      const out = [];
      for (const k in list) { const l = list[k]; if (!l.length) continue; const mat = new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal }), im = new THREE.InstancedMesh(unit(k), mat, l.length), c = new THREE.Color(); mat.name = 'Dark'; if (k === 'box') bevelInstances(mat);
        l.forEach(([mx, col], i) => { im.setMatrixAt(i, mx); im.setColorAt(i, c.set(col).multiplyScalar(0.93 + hash(i, l.length) * 0.12)); });
        im.castShadow = cast; im.receiveShadow = true; im.userData.hdSkip = true; raw(im); out.push(im); list[k] = []; }
      return out;
    },
  }; return T;
}
const dull = (hex, s = 0.8, l = 1) => { const c = new THREE.Color(hex), h = {}; c.getHSL(h, THREE.SRGBColorSpace); return c.setHSL(h.h, h.s * s, Math.min(1, h.l * l), THREE.SRGBColorSpace).getHex(THREE.SRGBColorSpace); };

// ---------- fasády: parapety, balkony, okapy, římsy, vchody a střechy
const BAL = [0x8a9aa6, 0xb8683e, 0x5f7f68, 0xc9b27a, 0x8c4a40, 0x5d7690];
export function faceUV(mesh, x0, z0, x1, z1, h) { // okna mají na všech stranách domu stejnou šířku
  const uv = mesh.geometry.attributes.uv, rows = Math.max(1, Math.round(h / 16)), cols = [z1 - z0, z1 - z0, 1, 1, x1 - x0, x1 - x0].map((w) => Math.max(1, Math.round(w / 14)));
  for (let i = 0; i < uv.count; i++) { const f = i >> 2; if (f === 2 || f === 3) continue; uv.setXY(i, uv.getX(i) * cols[f] / 4, uv.getY(i) * rows / 4); }
  mesh.material.map.repeat.set(1, 1);
}
export function facade(L, x0, z0, x1, z1, h, color, o = {}) {
  if (!HD.pbr) return; const K = parts(L.raw), Q = level01(), rows = Math.max(1, Math.round(h / 16)), ch = h / rows, seed = Math.abs(x0 * 0.37 + z0 * 0.73 + h);
  const tone = dull(color, 0.6, 0.78), light = dull(color, 0.5, 1.06), trim = 0xb9b7b0, dark = 0x34383c, bal = o.bal || BAL[Math.floor(hash(seed) * BAL.length)], plain = o.plain;
  const sides = [[x0, z1, 1, 0, 0, 1, x1 - x0], [x1, z0, -1, 0, 0, -1, x1 - x0], [x1, z1, 0, -1, 1, 0, z1 - z0], [x0, z0, 0, 1, -1, 0, z1 - z0]];
  sides.forEach(([ox, oz, ux, uz, nx, nz, W], si) => {
    if (o.skip && o.skip.includes(si)) return;
    const cols = Math.max(1, Math.round(W / 14)), cw = W / cols;
    // kvádr v souřadnicích stěny: u podél, v nahoru, d ven
    const at = (u0, u1, v0, v1, d0, d1, c) => K.box(ox + ux * u0 + nx * d0, v0, oz + uz * u0 + nz * d0, ox + ux * u1 + nx * d1, v1, oz + uz * u1 + nz * d1, c);
    const isBal = (c) => !plain && cols >= 3 && c % 3 === 1; const door = !plain && !o.far && cols >= 3 && si !== 1 && !o.noDoor ? Math.floor(cols / 2 - 0.5) - (Math.floor(cols / 2 - 0.5) % 3 === 1 ? 1 : 0) : -1;
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const a = c * cw, y = r * ch, w0 = a + cw * 0.2, w1 = a + cw * 0.8, yb = y + ch * 0.265, yt = y + ch * 0.775;
      if (o.avoid && o.avoid(si, a, a + cw, y, y + ch)) continue;
      const A = (u0, u1, v0, v1, d0, d1, c2) => at(u0, u1, y + (v0 - y) * 1.35, y + (v1 - y) * 1.35, d0 * 1.2, d1 * 1.2, c2), E = (u0, u1, v0, v1, d0, d1, c2) => { const q = a + cw / 2; at(q + (u0 - q) * 1.12, q + (u1 - q) * 1.12, v0 * 1.33, v1 * 1.33, d0, d1, c2); };   // zábradlí a vchody podle výšky lidí
      if (isBal(c) && r > 0) {
        const b0 = a + cw * 0.09, b1 = a + cw * 0.91, D = 2.9;
        at(b0, b1, y - 0.1, y + 0.32, 0, D, trim); at(b0, b1, y + 0.32, y + 3.3, D - 0.16, D, bal); at(b0, b0 + 0.16, y + 0.32, y + 3.3, 0, D, bal); at(b1 - 0.16, b1, y + 0.32, y + 3.3, 0, D, bal);
        A(b0 - 0.06, b1 + 0.06, y + 3.3, y + 3.5, D - 0.24, D + 0.06, dark); A(a + cw * 0.24, a + cw * 0.5, y + 0.32, yb, 0, 0.1, 0x2a3036);
        if (Q) { const k = hash(seed + c, r + si); if (k < 0.3) { A(b0 + 0.6, b1 - 0.6, y + 3.0, y + 3.7, D, D + 0.6, 0x7a4a34); for (let i = 0; i < 7; i++) A(b0 + 0.7 + i * ((b1 - b0 - 1.8) / 6), b0 + 1.2 + i * ((b1 - b0 - 1.8) / 6), y + 3.65, y + 4.15 + hash(i, c) * 0.4, D - 0.02, D + 0.6, i % 2 ? 0xb8293a : 0x4d7a35); }
          else if (k < 0.45) for (let i = 0; i < 4; i++) A(b0 + 1 + i * 1.7, b0 + 2.2 + i * 1.7, y + 4.2, y + 6.4, D - 0.6, D - 0.54, [0xe9e6df, 0x6f8fb0, 0xc97a6a, 0xd9c27a][i]); else if (k < 0.58) { A(b1 - 1.9, b1 - 0.5, y + 3.7, y + 5.1, D + 0.05, D + 0.25, 0xd4d6d6); A(b1 - 1.3, b1 - 1.1, y + 3.4, y + 4.4, D - 0.1, D + 0.1, dark); } }
        continue;
      }
      if (c === door && r === 0) {
        const m = a + cw / 2; E(m - 3.4, m + 3.4, 0, 9.3, 0, 0.35, dull(color, 0.8, 0.6)); E(m - 2.6, m + 2.6, 0.3, 8.4, 0.35, 0.5, 0x15191c); E(m - 0.1, m + 0.1, 0.3, 8.4, 0.5, 0.62, 0x8d9499); for (const s of [-1, 1]) { E(m + s * 2.6 - 0.15, m + s * 2.6 + 0.15, 0.3, 8.6, 0.35, 0.65, 0x8d9499); E(m + s * 0.5 - 0.08, m + s * 0.5 + 0.08, 3.4, 5.4, 0.55, 0.85, 0xc3c8cc); }
        E(m - 2.6, m + 2.6, 6.7, 6.9, 0.5, 0.62, 0x8d9499); E(m - 4, m + 4, 9.5, 9.95, 0, 3.6, 0x747a7f); E(m - 3.4, m + 3.4, 0, 0.28, 0, 2.2, 0x8f8d88); E(m + 3.6, m + 4.7, 4, 6, 0, 0.25, 0xa8aeb3); E(m - 0.7, m + 0.7, 9.0, 9.4, 1.2, 2.2, 0xfff0cf); continue;
      }
      if (!Q && o.far) continue;
      at(w0, w1, yb - 0.32, yb - 0.05, 0, 0.5, trim); if (Q || !o.far) { at(w0 - 0.1, w1 + 0.1, yt + 0.05, yt + 0.4, 0, 0.28, light); if (!o.far) for (const u of [w0 - 0.28, w1 + 0.03]) at(u, u + 0.25, yb - 0.05, yt + 0.05, 0, 0.2, light); }
      if (r === 0 && !o.far && Q && hash(seed, c) > 0.45) for (let i = 1; i < 6; i++) at(w0 + (w1 - w0) * i / 6 - 0.05, w0 + (w1 - w0) * i / 6 + 0.05, yb, yt, 0.25, 0.36, dark);   // mříž v přízemí
    }
    at(-0.3, W + 0.3, ch - 0.25, ch + 0.15, 0, 0.42, tone); at(-0.5, W + 0.5, h - 0.5, h + 1.3, -0.5, 0.5, tone); at(-0.65, W + 0.65, h + 1.3, h + 1.55, -0.65, 0.65, 0x6d7175);
    for (const u of W > 60 ? [0.7, W / 2, W - 0.7] : [0.7, W - 0.7]) { at(u - 0.22, u + 0.22, 0.6, h, 0.16, 0.6, 0x7f868b); for (let v = 6; v < h; v += 12) at(u - 0.32, u + 0.32, v, v + 0.3, 0, 0.66, 0x666c71); }
  });
  // střecha: strojovna výtahu, větráky, antény
  if (!o.noRoof) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, n = Math.max(1, Math.round(Math.max(x1 - x0, z1 - z0) / 46)), al = x1 - x0 > z1 - z0;
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5, x = cx + (al ? u * (x1 - x0) : 0), z = cz + (al ? 0 : u * (z1 - z0)); K.box(x - 4.5, h, z - 4, x + 4.5, h + 6.5, z + 4, tone); K.box(x - 4.9, h + 6.5, z - 4.4, x + 4.9, h + 7, z + 4.4, 0x5d6165); K.cyl(x + 3, h + 11, z, 0.12, 9, 0x8d9499); for (let k = 0; k < 4; k++) K.b(x + 3, h + 12.5 + k * 0.8, z, 3 - k * 0.5, 0.08, 0.08, 0x8d9499); for (const s of [-1, 1]) { K.cyl(x + s * 9, h + 1.4, z + s * 2, 0.7, 3, 0x9aa0a4); K.cyl(x + s * 9, h + 3, z + s * 2, 1, 0.35, 0x777d82); } } }
  for (const m of K.done({ cast: !o.far })) if (o.far) m.receiveShadow = false;
}
// fasáda v pohledu z boku (2D): okna už stojí, přidá se k nim všechno, co vystupuje
export function flatFacade(raw, mx, mxe, x0, x1, h, color, z) {
  if (!HD.pbr) return; const K = parts(raw), n = Math.max(1, Math.floor((x1 - x0 - 3) / 9)), gap = (x1 - x0) / n, seed = Math.abs(x0 + h * 3 + z), bal = BAL[Math.floor(hash(seed) * BAL.length)], far = z < -25, F = z + 1.5, tone = dull(color, 0.6, 0.78), light = dull(color, 0.5, 1.06);
  const at = (a, b, v0, v1, d0, d1, c) => K.box(mx(a), v0, F + d0, mxe(b), v1, F + d1, c); let r = 0; const quiet = [0xbcd0ec, 0xe0502f, 0xb5503c].includes(color), door = color === 0xf4f1ea ? (x0 < 0 ? 4 : 818) : 1e9;
  for (let y = 6.6; y + 6.4 < h; y += 12, r++) for (let i = 0; i < n; i++) {
    const m = x0 + gap * i + gap / 2, isB = !quiet && r > 0 && n > 3 && i % 3 === 1 && h > 24; const A = (a, b, v0, v1, d0, d1, c) => at(m + (a - m) * 1.2, m + (b - m) * 1.2, y + (v0 - y) * 1.35, y + (v1 - y) * 1.35, d0, d1, c);
    if (r === 0 && Math.abs(m - door) < 8) continue;   // tady je domovní vchod
    if (isB) { A(m - 3, m + 3, y - 1.7, y - 1.35, 0, far ? 1.6 : 2.3, 0xb9b7b0); A(m - 3, m + 3, y - 1.35, y + 1.1, far ? 1.5 : 2.15, far ? 1.6 : 2.3, bal); for (const s of [-1, 1]) A(m + s * 2.94 - 0.06, m + s * 2.94 + 0.06, y - 1.35, y + 1.1, 0, far ? 1.6 : 2.3, bal); A(m - 3.06, m + 3.06, y + 1.1, y + 1.26, far ? 1.45 : 2.08, far ? 1.66 : 2.36, 0x34383c); A(m - 1.8, m, y - 1.35, y, 0, 0.12, 0x2a3036); if (hash(seed + i, r) < 0.4) for (let k = 0; k < 6; k++) A(m - 2.4 + k * 0.8, m - 1.9 + k * 0.8, y + 1.2, y + 1.7, far ? 1.5 : 2.1, far ? 1.9 : 2.6, k % 2 ? 0xb8293a : 0x4d7a35); }
    else { A(m - 2.1, m + 2.1, y - 0.3, y - 0.05, 0, 0.5, 0xb9b7b0); A(m - 2.1, m + 2.1, y + 4.42, y + 4.75, 0, 0.35, light); }
    A(m - 1.85, m - 1.7, y, y + 4.4, 0.1, 0.32, 0xe6e6e2); A(m + 1.7, m + 1.85, y, y + 4.4, 0.1, 0.32, 0xe6e6e2); A(m - 1.8, m + 1.8, y + 4.24, y + 4.4, 0.1, 0.32, 0xe6e6e2); A(m - 1.8, m + 1.8, y, y + 0.16, 0.1, 0.32, 0xe6e6e2); A(m - 0.45, m - 0.33, y, y + 4.4, 0.1, 0.3, 0xe6e6e2);
  }
  at(x0 - 0.1, x1 + 0.1, 0, 1.5, 0, 0.2, 0x8f8a84); at(x0 - 0.4, x1 + 0.4, h - 0.4, h + 1.2, -0.4, 0.5, tone); at(x0 - 0.5, x1 + 0.5, h + 1.2, h + 1.45, -0.5, 0.65, 0x6d7175); if (h > 20) at(x0, x1, 12.85, 13.15, 0, 0.3, tone);
  for (const u of [x0 + 0.6, x1 - 0.6]) at(u - 0.2, u + 0.2, 0.5, h, 0.1, 0.5, 0x7f868b);
  K.done({ cast: !far });
}

// ---------- koše a kontejnery
const smat = (color, rough = 0.6, metal = 0) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); m.name = 'Dark'; return m; };
let binGeo = null;
export function binMesh(color = 0x4d5257) { // pouliční koš: plášť z lamel, vnitřní nádoba, stříška na sloupku
  if (!binGeo) { const sl = []; for (let i = 0; i < 22; i++) sl.push(new THREE.BoxGeometry(0.2, 2.9, 0.07).translate(0, 1.95, 0.92).rotateY((i / 22) * PI * 2)); binGeo = { slats: mergeGeometries(sl), inner: new THREE.CylinderGeometry(0.84, 0.8, 2.9, 20, 1, true).translate(0, 1.95, 0), rings: mergeGeometries([0.55, 3.35].map((y) => new THREE.TorusGeometry(0.94, 0.07, 6, 28).rotateX(PI / 2).translate(0, y, 0))), lid: new THREE.SphereGeometry(1.12, 22, 8, 0, 7, 0, 1.2).scale(1, 0.55, 1).translate(0, 4.05, 0), legs: mergeGeometries([0, 1, 2].map((i) => new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6).translate(0.86, 3.95, 0).rotateY((i / 3) * PI * 2)).concat([new THREE.CylinderGeometry(0.5, 0.6, 0.5, 16).translate(0, 0.25, 0)])) }; for (const k in binGeo) binGeo[k].userData.keep = true; }
  const g = new THREE.Group(), dk = smat(0x24272a, 0.7, 0.3), add = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; g.add(q); };
  add(binGeo.slats, smat(dull(color, 0.8, 0.85), 0.65)); add(binGeo.inner, Object.assign(smat(0x1a1c1e, 0.9), { side: THREE.DoubleSide })); add(binGeo.rings, dk); add(binGeo.lid, Object.assign(smat(0x3a3f43, 0.4, 0.5), { side: THREE.DoubleSide })); add(binGeo.legs, dk);
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 7).scale(1, 0.4, 1).translate(0, 3.2, 0), smat(0xd9d7cf, 0.9)); g.add(bag); return g;
}
const text = (s, w = 256, h = 96, fg = '#fff') => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = fg; g.font = `bold ${h * 0.62}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w / 2, h / 2, w - 10); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export function container(color, name, k = 1) { // třídicí kontejner se zaobleným víkem
  const g = new THREE.Group(), m = smat(color, 0.5), dk = smat(0x1b1d1f, 0.85), sh = new THREE.Shape([[-3.3, 1], [3.3, 1], [3.7, 5.6], [-3.7, 5.6]].map((p) => new THREE.Vector2(...p)));
  const add = (geo, mt, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, mt); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  add(new THREE.ExtrudeGeometry(sh, { depth: 4.4, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2 }).translate(0, 0, -2.2), m); add(new THREE.CylinderGeometry(2.4, 2.4, 7.7, 24).rotateZ(PI / 2).scale(1, 0.5, 1), m, 0, 5.75, 0); add(new THREE.BoxGeometry(8, 0.25, 5), m, 0, 5.72, 0);
  for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) add(new THREE.BoxGeometry(0.22, 3.9, 0.16), m, x, 3.2, 2.38); for (const x of [-2.8, 2.8]) for (const z of [-1.6, 1.6]) { add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14).rotateZ(PI / 2), dk, x, 0.5, z); add(new THREE.BoxGeometry(0.3, 0.6, 0.5), dk, x, 0.95, z); } for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.14, 0.14, 1.2, 8).rotateZ(PI / 2), dk, s * 4.1, 4.9, 0);
  const lb = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.35), new THREE.MeshStandardMaterial({ map: text(name), transparent: true, roughness: 0.7 })); lb.position.set(0, 4.2, 2.5); g.add(lb); g.scale.setScalar(k); return g;
}
const SORT = [[0xc99a1a, 'PLASTY'], [0x2b5c9c, 'PAPÍR'], [0x2f6b3c, 'SKLO'], [0x45494c, 'SMĚS']];

// ---------- zvířata
let wingTex = null;
function butterfly(color) {
  if (!wingTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.clearRect(0, 0, 128, 128); const sh = () => { g.beginPath(); g.moveTo(4, 70); g.bezierCurveTo(20, 20, 80, -8, 118, 8); g.bezierCurveTo(128, 30, 100, 62, 66, 68); g.bezierCurveTo(100, 74, 96, 122, 62, 122); g.bezierCurveTo(34, 122, 14, 92, 4, 70); }; sh(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 11; g.strokeStyle = '#17120e'; sh(); g.save(); g.clip(); g.stroke(); g.lineWidth = 1.6; for (const [x, y] of [[104, 14], [112, 26], [90, 50], [60, 10], [84, 84], [70, 112], [40, 104]]) { g.beginPath(); g.moveTo(5, 70); g.lineTo(x, y); g.stroke(); } g.fillStyle = '#17120e'; for (const [x, y, r] of [[60, 34, 7], [84, 28, 6], [64, 94, 6]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = '#fff'; for (const [x, y] of [[110, 16], [104, 32], [92, 52], [84, 100], [66, 116]]) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); } g.restore(); wingTex = new THREE.CanvasTexture(c); wingTex.colorSpace = THREE.SRGBColorSpace; wingTex.userData.kind = 'steel'; }
  const g = new THREE.Group(), wm = new THREE.MeshStandardMaterial({ map: wingTex, color, side: THREE.DoubleSide, alphaTest: 0.4, roughness: 0.7, emissive: color, emissiveIntensity: 0.12 }), dk = smat(0x1c1613, 0.9); wm.name = 'Dark';
  const w = [1, -1].map((s) => { const h = new THREE.Group(), q = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.74).translate(0.31, 0, 0).rotateX(-PI / 2), wm); q.castShadow = true; h.scale.x = s; h.add(q); g.add(h); return h; });
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.34, 3, 8).rotateX(PI / 2), dk); g.add(b); for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 4), dk); a.position.set(s * 0.05, 0.06, 0.27); a.rotation.set(1, 0, -s * 0.4); g.add(a); }
  g.userData.flap = (t) => { const a = 0.35 + Math.sin(t * 17) * 0.85; w[0].rotation.z = a; w[1].rotation.z = -a; }; return g;
}
function fly() {
  const g = new THREE.Group(), body = smat(0x20262a, 0.3, 0.5), eye = smat(0x6e1712, 0.25), wm = new THREE.MeshStandardMaterial({ color: 0xcfd8dc, transparent: true, opacity: 0.38, side: THREE.DoubleSide, roughness: 0.2, depthWrite: false });
  const s = (r, x, y, z, m, sx = 1, sy = 1, sz = 1) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m); q.position.set(x, y, z); q.scale.set(sx, sy, sz); g.add(q); return q; };
  s(0.07, 0, 0, 0, body, 1, 0.95, 1.2); s(0.08, 0, -0.01, -0.13, body, 1, 0.9, 1.45); s(0.05, 0, 0, 0.11, body); s(0.036, 0.034, 0.012, 0.125, eye); s(0.036, -0.034, 0.012, 0.125, eye);
  for (const k of [-1, 1]) for (const z of [0.04, 0, -0.05]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.004, 0.14, 4), body); l.position.set(k * 0.08, -0.06, z); l.rotation.z = k * 0.8; g.add(l); }
  const w = [1, -1].map((k) => { const h = new THREE.Group(), q = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12).scale(0.55, 1.3, 1).rotateX(-PI / 2).translate(0.05, 0.05, -0.12), wm); h.scale.x = k; h.rotation.y = k * -0.5; h.add(q); g.add(h); return h; });
  g.userData.flap = (t) => { w[0].rotation.z = Math.sin(t * 90) * 0.7; w[1].rotation.z = -Math.sin(t * 90) * 0.7; }; return g;
}
let pg = null;
export function pigeon(k = 1) { // předek míří k +x
  if (!pg) {
    const col = (g, fn) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, c = new Float32Array(p.count * 3), C = new THREE.Color(); for (let i = 0; i < p.count; i++) { C.set(fn(p.getX(i), p.getY(i), p.getZ(i))); c.set([C.r, C.g, C.b], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.deleteAttribute('uv'); return q; };
    const prof = [[-0.62, 0.02], [-0.5, 0.13], [-0.3, 0.24], [-0.05, 0.31], [0.2, 0.3], [0.38, 0.23], [0.5, 0.13], [0.56, 0.02]].map(([y, r]) => new THREE.Vector2(r, y));
    const body = col(new THREE.LatheGeometry(prof, 16).rotateZ(-PI / 2).rotateZ(0.32).translate(0, 0.62, 0), (x, y) => (x > 0.25 ? 0x5a6f6a : y < 0.5 ? 0x9aa0a8 : 0x858c95));
    const neck = col(new THREE.CylinderGeometry(0.115, 0.23, 0.46, 14, 8).rotateZ(-0.36).translate(0.43, 0.89, 0), (x, y) => (y > 1.0 ? 0x4c5560 : y > 0.92 ? 0x47705f : y > 0.84 ? 0x62586e : 0x6a767a)), head = col(new THREE.SphereGeometry(0.135, 14, 10).scale(1.15, 1, 0.92).translate(0.55, 1.14, 0), () => 0x4c5560), beak = col(new THREE.ConeGeometry(0.035, 0.17, 7).rotateZ(-PI / 2 - 0.15).translate(0.75, 1.11, 0), () => 0x2e2c2a), cere = col(new THREE.SphereGeometry(0.035, 7, 5).translate(0.68, 1.145, 0), () => 0xe4e2dc);
    const eyes = [-1, 1].map((s) => col(new THREE.SphereGeometry(0.028, 8, 6).translate(0.6, 1.165, s * 0.105), () => 0xc2591c)), tail = col(new THREE.BoxGeometry(0.46, 0.035, 0.24).rotateZ(0.2).translate(-0.72, 0.42, 0), (x) => (x < -0.86 ? 0x30353b : 0x7f8790));
    const legs = [-1, 1].flatMap((s) => [new THREE.CylinderGeometry(0.022, 0.022, 0.34, 6).translate(0.06, 0.18, s * 0.11), new THREE.BoxGeometry(0.2, 0.02, 0.03).translate(0.11, 0.012, s * 0.11), new THREE.BoxGeometry(0.16, 0.02, 0.03).rotateY(0.6).translate(0.1, 0.012, s * 0.15), new THREE.BoxGeometry(0.16, 0.02, 0.03).rotateY(-0.6).translate(0.1, 0.012, s * 0.07)].map((g) => col(g, () => 0xb8483e)));
    const ws = new THREE.Shape(); ws.moveTo(0.3, 0); ws.quadraticCurveTo(0.34, 0.5, 0.02, 1.02); ws.quadraticCurveTo(-0.22, 0.75, -0.34, 0.3); ws.lineTo(-0.36, 0); const wing = col(new THREE.ShapeGeometry(ws, 10).rotateX(PI / 2), (x, y, z) => (z > 0.82 ? 0x3a4046 : (x < -0.12 && x > -0.2) || x < -0.27 ? 0x3a4046 : 0xa3a9b0));
    const fold = [-1, 1].map((s) => col(new THREE.SphereGeometry(0.3, 12, 8).scale(1.65, 0.62, 0.3).rotateZ(0.32).translate(-0.12, 0.66, s * 0.255), (x) => (x < -0.42 ? 0x3a4046 : (x < -0.16 && x > -0.25) || (x < -0.3 && x > -0.37) ? 0x3d434a : 0xa3a9b0)));
    pg = { body: mergeGeometries([body, neck, head, beak, cere, ...eyes, tail]), legs: mergeGeometries(legs), wing, fold: mergeGeometries(fold), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }) }; pg.mat.name = 'Dark';
  }
  const g = new THREE.Group(), i = new THREE.Group(), add = (geo, pa = i) => { const m = new THREE.Mesh(geo, pg.mat); m.castShadow = true; m.userData.hdSkip = true; pa.add(m); return m; }; g.add(i); i.scale.setScalar(k); add(pg.body); const legs = add(pg.legs), fold = add(pg.fold), w = [1, -1].map((s) => { const h = new THREE.Group(); h.position.set(0.12, 0.8, s * 0.14); h.scale.z = s; add(pg.wing, h); i.add(h); return h; }), ph = Math.random() * 9;
  g.userData.pose = (t, air) => { legs.visible = fold.visible = !air; w[0].visible = w[1].visible = air; if (air) { const a = Math.sin((t + ph) * 26) * 0.95; w[0].rotation.x = -a; w[1].rotation.x = a; i.rotation.z = 0.12; } else { const c = (t * 0.6 + ph) % 3; i.rotation.z = c < 1 ? -Math.max(0, Math.sin(c * 9.4)) * 0.75 : 0; } }; g.userData.pose(0, false); return g;
}
const PIG = 1.55;
export function flock(L, fx, fz, n = 6, y = 0) { // holubi zobou, a když křeček přiběhne, vzlétnou; po chvíli se vrátí
  const birds = []; for (let i = 0; i < n; i++) { const g = pigeon(PIG); const b = { g, hx: fx + (hash(i, fx) - 0.5) * 8, hz: fz + (hash(fz, i) - 0.5) * 6, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; b.x = b.hx; b.z = b.hz; g.position.set(b.x, y, b.z); g.rotation.y = hash(i) * 6; L.raw(g); birds.push(b); }
  let gone = 0; P.actor((dt, t, G) => { const p = G.player; if (!gone && Math.hypot(p.x - fx, p.z - fz) < 9 && Math.abs(p.y - y) < 8) { gone = 0.01; SND.once('holubi', { x: fx, z: fz }, 1.2); for (const b of birds) { const a = Math.atan2(b.z - p.z, b.x - p.x) + (Math.random() - 0.5); b.vx = Math.cos(a) * 10; b.vz = Math.sin(a) * 10; b.vy = 7 + Math.random() * 4; } }
    if (gone) gone += dt; for (const b of birds) { if (gone) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.g.rotation.y = Math.atan2(-b.vz, b.vx); b.g.visible = b.y < 45; } b.g.userData.pose(t, !!gone); b.g.position.set(b.x, y + b.y, b.z); } if (gone > 24 && Math.hypot(p.x - fx, p.z - fz) > 22) { gone = 0; for (const b of birds) { b.x = b.hx; b.y = 0; b.z = b.hz; b.g.visible = true; } } }, new V3(fx, 0, fz), 80);
}
// jednou za čas proletí kolem motýl, moucha nebo holub
export function visitors(raw, outside, flat, S = 1) {
  const colors = [0xf08a1c, 0xf2e36a, 0xf6f4ec, 0x5b8fd6], mk = { m: butterfly(colors[0]), f: fly(), h: pigeon(PIG) }; for (const k in mk) { mk[k].visible = false; raw(mk[k]); } mk.m.scale.setScalar(1.25 * S); mk.f.scale.setScalar(1.5 * S); mk.h.scale.setScalar(S);
  let cur = null, next = 5 + Math.random() * 5, n = 0; const d = new V3(), from = new V3(), to = new V3(), pos = new V3(), old = new V3();
  const api = { go(kind) { next = 0; api.want = kind; }, get cur() { return cur; } };
  P.actor((dt, t, G) => { if (G.state !== 'play') { if (cur) cur.o.visible = false; return; } next -= dt; const p = G.player;
    if (!cur && next <= 0) { const kind = api.want || (outside ? 'mhmf'[n % 4] : 'f'); api.want = null; n++; const o = mk[kind], sd = Math.random() < 0.5 ? 1 : -1, yaw = flat ? -PI / 2 : G.cam.yaw; d.set(Math.cos(yaw), 0, Math.sin(yaw)); const rx = -d.z, rz = d.x, far = kind === 'h' ? 11 : kind === 'm' ? 4.5 : 2.6, wide = kind === 'h' ? 26 : kind === 'm' ? 13 : 7, up = kind === 'h' ? 6 : kind === 'm' ? 2 : 1.7;
      const A = flat ? 1 : 0, zz = flat ? (kind === 'h' ? -2.6 : 1.1) : 0; from.set(p.x + (flat ? sd * wide : d.x * far * S + rx * wide * sd * S), p.y + (up + Math.random()) * S, flat ? zz : p.z + d.z * far * S + rz * wide * sd * S); to.set(p.x - (flat ? sd * wide - 6 : -d.x * far * 1.5 * S + rx * wide * sd * S), p.y + (up + 0.6 + Math.random() * (kind === 'h' ? 4 : 1)) * S, flat ? zz : p.z + d.z * far * 1.5 * S - rz * wide * sd * S);
      if (kind === 'm') for (const h of o.children) for (const q of h.children) if (q.material) { q.material.color.set(colors[n % 4]); q.material.emissive.set(colors[n % 4]); } cur = { o, kind, u: 0, T: kind === 'h' ? 4.2 : kind === 'm' ? 9 : 5, s: Math.random() * 9 }; o.visible = true; pos.copy(from); }
    if (cur) { cur.u += dt / cur.T; const o = cur.o, k = cur.kind, w = t + cur.s; old.copy(pos); pos.lerpVectors(from, to, cur.u); if (k === 'm') { pos.y += (Math.sin(w * 3.1) * 0.5 + Math.sin(w * 7.7) * 0.16) * S; pos.z += Math.sin(w * 1.9) * (flat ? 0.3 : 0.9) * S; } else if (k === 'f') { pos.x += Math.sin(w * 5.3) * 0.6 * S; pos.y += Math.sin(w * 7.1) * 0.35 * S; pos.z += Math.sin(w * 6.1) * (flat ? 0.3 : 0.6) * S; }
      o.position.copy(pos); const vx = pos.x - old.x, vz = pos.z - old.z; if (Math.hypot(vx, vz) > 1e-4) o.rotation.y = k === 'h' ? Math.atan2(-vz, vx) : Math.atan2(vx, vz); if (k === 'h') o.userData.pose(t, true); else o.userData.flap(t); if (cur.u >= 1) { o.visible = false; cur = null; next = 9 + Math.random() * 14; } }
  }, null); return api;
}

// ---------- hřiště: houpačka s dítětem, skluzavka, pískoviště, prolézačka
export function playground(L, x, z, k = 1, kids = true) {
  const g = new THREE.Group(), red = smat(0xb5322c, 0.45, 0.2), yel = smat(0xd9a520, 0.45, 0.2), blu = smat(0x2f62a8, 0.45, 0.2), st = smat(0xb4b9bd, 0.3, 0.8), wd = smat(0x8d6a45, 0.85), sand = smat(0xcdb07a, 1), dk = smat(0x1d1f21, 0.8); g.position.set(x, 0, z); g.scale.setScalar(k); L.raw(g); if (kids) SND.place('deti', g.position, 0.5, 75);
  const add = (geo, m, px, py, pz, pa = g) => { const q = new THREE.Mesh(geo, m); q.position.set(px, py, pz); q.castShadow = q.receiveShadow = true; pa.add(q); return q; }, bar = (a, b, r, m, pa = g) => { const A = new V3(...a), B = new V3(...b), q = add(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), m, 0, 0, 0, pa); q.position.copy(A).add(B).multiplyScalar(0.5); q.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.sub(A).normalize()); return q; };
  { const q = new THREE.Mesh(new THREE.BoxGeometry(46 * k, 0.08, 22 * k), smat(0x8a4a3c, 1)); q.position.set(x, 0.04, z); q.receiveShadow = true; L.raw(q); }   // pryžová plocha, tráva na ní neroste
  for (const s of [-1, 1]) for (const f of [-1, 1]) bar([-14 + s * 6.5, 12, 0], [-14 + s * 7, 0, f * 4], 0.22, blu); bar([-20.6, 12, 0], [-7.4, 12, 0], 0.22, blu);
  [-17, -11].forEach((sx, i) => { const w = new THREE.Group(); w.position.set(sx, 12, 0); g.add(w); for (const s of [-1, 1]) bar([s * 0.95, 0, 0], [s * 0.95, -9.4, 0], 0.045, st, w); add(new THREE.BoxGeometry(2.3, 0.18, 0.9), dk, 0, -9.4, 0, w); let c = null; if (kids && i === 0) { c = new P.Person('Male_Child_01', { h: 7.2, hue: 0 }); c.o.position.set(0, -9.3, 0); w.add(c.o); } const T = new V3();
    P.actor((dt, t) => { const a = Math.sin(t * 1.75 + i) * (i === 0 ? 0.62 : 0.05); w.rotation.x = -a; if (c && c.m) { const f = Math.cos(t * 1.75), lg = 0.5 + f * 0.5; c.rest(); c.pel.set(0, 0.062, 0); c.turn(P.UP_BODY, P.X, -0.14 * f); c.fk(); for (const [s, q] of [['L', 1], ['R', -1]]) { c.leg(s, T.set(q * 0.055, 0.05 - 0.2 * (1 - lg), 0.24 + lg * 0.14)); c.arm(s, T.set(q * 0.135, 0.42, 0.02), new V3(q, -0.6, -0.4)); } c.apply(); } }, new V3(x, 0, z), 110); });
  // skluzavka
  for (const sx of [0.4, 3.6]) for (const sz of [-3, 0]) bar([sx, 0, sz], [sx, 9.4, sz], 0.18, yel); add(new THREE.BoxGeometry(3.4, 0.25, 3.2), wd, 2, 6, -1.5); for (let i = 1; i < 6; i++) bar([0.5, i, -3.2], [3.5, i, -3.2], 0.1, st); add(new THREE.ConeGeometry(3.1, 2.2, 4).rotateY(PI / 4), red, 2, 10.4, -1.5); const chute = new THREE.Shape([[-1.2, 0.9], [-1.2, 0], [1.2, 0], [1.2, 0.9], [1.05, 0.9], [1.05, 0.15], [-1.05, 0.15], [-1.05, 0.9]].map((p) => new THREE.Vector2(...p))), cv = new THREE.CatmullRomCurve3([[2, 6, 0], [2, 4.6, 2.2], [2, 2, 5.4], [2, 0.7, 7.6], [2, 0.6, 9]].map((p) => new V3(...p))); add(new THREE.ExtrudeGeometry(chute, { extrudePath: cv, steps: 20, bevelEnabled: false }), red, 0, 0, 0);
  // pískoviště a kopule
  for (const [w, d, px, pz] of [[8.6, 0.5, 11, -4], [8.6, 0.5, 11, 4], [0.5, 8.6, 7, 0], [0.5, 8.6, 15, 0]]) add(new THREE.BoxGeometry(w, 0.9, d), wd, px, 0.45, pz); add(new THREE.BoxGeometry(8, 0.5, 8), sand, 11, 0.25, 0); add(new THREE.ConeGeometry(1, 0.8, 14), sand, 10, 0.85, 1.6); add(new THREE.CylinderGeometry(0.45, 0.35, 0.8, 12), blu, 12.4, 0.9, 1.2);
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(4.4, 1), new THREE.MeshStandardMaterial({ color: 0x2f62a8, wireframe: true })); dome.visible = false; const eg = new THREE.EdgesGeometry(dome.geometry), ep = eg.attributes.position; for (let i = 0; i < ep.count; i += 2) { const a = [ep.getX(i) + 19.6, ep.getY(i), ep.getZ(i)], b = [ep.getX(i + 1) + 19.6, ep.getY(i + 1), ep.getZ(i + 1)]; if (a[1] > -0.4 && b[1] > -0.4) bar(a, b, 0.11, i % 4 ? yel : blu); }
  if (kids) { P.stander({ raw: (o) => g.add(o) }, { name: 'Male_Child_02', x: 13, z: 2.4, y: 0.4, yaw: -2.4, h: 6.8, clip: 'm_cheer_02', pos: g.position }); P.stander({ raw: (o) => g.add(o) }, { name: 'Female_Adult_09', x: 5.6, z: -6, yaw: 0.4, h: 10, clip: 'm_cell_phone_textmessage', pos: g.position }); } return g;
}
const BG = {};
function benchGeo() { // lavička: prkna se zaoblenými hranami a litinové bočnice s opěrkou, dvě vykreslení na kus
  if (BG.wood) return BG; const w = [], ir = [], bx = (l, a, b, c, x, y, z, rx = 0) => l.push(bevelBox(a, b, c).rotateX(rx).translate(x, y, z));
  for (let i = 0; i < 5; i++) bx(w, 9, 0.2, 0.46, 0, 2.72 - (i === 0 ? 0.05 : 0), 1.0 - i * 0.52); for (let i = 0; i < 4; i++) bx(w, 9, 0.5, 0.17, 0, 3.35 + i * 0.62, -1.33 - i * 0.12, -0.17);
  const tb = (pts, r) => ir.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), 26, r, 7));
  for (const s of [-3.7, 3.7]) { tb([[s, 0, 1.25], [s, 1.2, 0.85], [s, 2.55, 0.95]], 0.13); tb([[s, 0, -1.6], [s, 1.3, -1.05], [s, 2.6, -1.2], [s, 5.5, -1.78]], 0.13); tb([[s, 2.55, 0.95], [s, 2.45, 0], [s, 2.55, -1.2]], 0.11); tb([[s, 2.6, 0.9], [s, 3.7, 0.95], [s, 3.95, 0.4], [s, 3.85, -1.4]], 0.1); for (const z of [1.25, -1.6]) ir.push(new THREE.CylinderGeometry(0.24, 0.27, 0.1, 12).translate(s, 0.05, z)); }
  BG.wood = mergeGeometries(w.map((g) => { g.type = 'BufferGeometry'; return g; })); BG.iron = mergeGeometries(ir); return BG;
}
export function bench(raw, x, z, yaw, G = null, k = 1) {
  const g = new THREE.Group(), q = benchGeo(); for (const [geo, m] of [[q.wood, smat(0x7d5533, 0.78)], [q.iron, smat(0x222528, 0.5, 0.5)]]) { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.userData.hdSkip = true; g.add(o); } g.position.set(x, 0, z); g.rotation.y = yaw; g.scale.setScalar(k); raw(g);
  // pod sedákem se dá proběhnout a schovat, na sedák vyskočit
  if (G) { const a = Math.abs(Math.cos(yaw)) > 0.5, w = a ? 4.5 : 1.25, d = a ? 1.25 : 4.5; G.solids.push({ x0: x - w, x1: x + w, y0: 2.5, y1: 2.82, z0: z - d, z1: z + d }); (G.shelters || (G.shelters = [])).push({ x0: x - w - 0.4, x1: x + w + 0.4, z0: z - d - 0.4, z1: z + d + 0.4, y: 2.4 }); }
  return g;
}
// lavička pro pohled z boku: sedák ve výšce, na kterou křeček vyskočí, a pod ním místo na schování
export function bench2(L, x) { const c = (L.m ? L.m(x) : x) + 2.5; bench(L.raw, c, 0, 0, null, 0.556); L.solid(x, 1.4, x + 5, 1.58, 0, { d: 2.2, hide: true }); }

// ---------- osazení levelů
export function populate(L, G, level, is3d) {
  if (!HD.pbr) return null; const Q = level01(), raw = L.raw, some = (l) => l.slice(0, Math.ceil(l.length * [0.45, 0.75, 1][Q])); let v = null;
  const free = (x, z, r) => !G.solids.some((s) => s.x1 > x - r && s.x0 < x + r && s.z1 > z - r && s.z0 < z + r && s.y1 > 0.3 && s.y0 < 6);
  const w5 = (x, z) => (level === 5 && is3d ? W5(x, z) : [x, z]), P5 = (pts) => pts.map(([x, z]) => w5(x, z));
  const bin = (x, z, c = 0x4d5257) => { [x, z] = w5(x, z); if (!free(x, z, 1.2)) return; const b = binMesh(c); b.position.set(x, 0, z); raw(b); G.solids.push({ x0: x - 0.9, x1: x + 0.9, y0: 0, y1: 4.4, z0: z - 0.9, z1: z + 0.9 }); };
  const sorted = (x, z, yaw, list = SORT) => list.forEach(([c, n], i) => { const u = (i - (list.length - 1) / 2) * 9.4, px = x + Math.cos(yaw) * u, pz = z - Math.sin(yaw) * u, m = container(c, n); m.position.set(px, 0, pz); m.rotation.y = yaw; raw(m); const a = Math.abs(Math.cos(yaw)) > 0.5; if (is3d) G.solids.push({ x0: px - (a ? 3.9 : 2.5), x1: px + (a ? 3.9 : 2.5), y0: 0.8, y1: 7, z0: pz - (a ? 2.5 : 3.9), z1: pz + (a ? 2.5 : 3.9) }); });
  const walk = (axis, from, to, c, o = {}) => P.stroller(L, { axis, from, to, c: axis === 'x' ? w5((from + to) / 2, c)[1] : w5(c, (from + to) / 2)[0], k: 0.72 + Math.random() * 0.2, hue: Math.random() * 6.2, ...o });
  if (is3d) {
    if (level === 1) flat3d(L);
    if (level === 2) {
      some([['z', 46, 116, 25, {}], ['x', -26, 100, 120, {}], ['z', -60, 40, -81, {}], ['z', 20, 112, -40, {}], ['x', -100, 90, -98.6, {}], ['z', -170, -60, -374.6, {}], ['x', -250, -120, -163, {}]]).forEach((a) => walk(...a));
      P.ride(P.skater(L, { name: 'Male_Child_01', hue: 3 }), [[24, 48], [24, 80], [24.5, 112], [28, 114], [28.5, 80], [28, 48]], 11);
      P.ride(P.rider(L, { name: 'Male_Adult_17' }), [[-80.4, 56], [-80.4, 100], [-80.4, 138], [-82, 142], [-84, 138], [-84, 100], [-84, 56], [-82, 52]], 12); if (Q) P.ride(P.rider(L, { name: 'Female_Adult_01', color: 0xb5322c, hat: 0xf2f2f0 }), [[-250, -149.3], [-170, -149.3], [-95, -149.3], [-92, -148.3], [-95, -147.3], [-170, -147.3], [-250, -147.3], [-253, -148.3]], 12);
      P.ballGame(L, { x0: -302, x1: -264, z0: -126, z1: -92, kids: [3, 4, 5][Q] });
      flock(L, 25.5, 58, 6); flock(L, -103, -74, 7); flock(L, -300, -143, 5);
      sorted(-92.5, -18, PI / 2); for (const [x, z] of [[20.4, 35], [32, 92], [-32, 34], [-44.6, 8], [-44.6, -60], [-80, -104], [-87.5, -100], [-88, -139], [-160, -138.6], [-230, -138.6], [-275.5, -137], [-318, -140.4], [-371.2, -166], [-402, -181]]) bin(x, z); bench(raw, 60, 55, -PI / 2, G); bench(raw, -106, -64, PI, G);
      P.stander(L, { name: 'Male_Adult_06', x: -403, z: -221, y: 0.6, yaw: PI / 2, clip: 'm_cell_phone_textmessage' }); P.stander(L, { name: 'Female_Adult_14', x: -402.6, z: -212, y: 0.6, yaw: 0.7 }); P.stander(L, { name: 'Female_Adult_05', x: -92, z: -68, yaw: 1.2, clip: 'f_gestic_talk_neutral_01' }); P.stander(L, { name: 'Male_Adult_14', x: -88.8, z: -67, yaw: -1.9 });
    }
    if (level === 3) tramPeople(L);
    if (level === 4) {
      some([['z', 60, 186, -14, {}], ['x', 66, 322, -48, {}], ['x', 126, 238, 44, {}], ['x', 14, 108, 147.6, {}], ['z', 56, 140, 116, {}], ['z', 100, 142, 8, {}]]).forEach((a) => walk(...a));
      playground(L, 168, 84); P.ballGame(L, { x0: 62, x1: 104, z0: 94, z1: 126, kids: [3, 4, 5][Q] }); P.ride(P.skater(L, { name: 'Male_Child_02', color: 0x2f62a8 }), [[-16, 66], [-2, 60], [1, 74], [-1, 88], [-3, 94], [-17, 94], [-16, 80]], 8);
      sorted(218, -7.5, 0); for (const [x, z] of [[14, 144], [40, 155.6], [88, 144.4], [110.5, 128], [121.6, 84], [136, 49.6], [180, 38.4], [228, 38.6], [251.6, 30], [240.4, -4], [240, -50], [200, -55], [-20, 100], [2, 56]]) bin(x, z); bench(raw, 60, 118, PI / 2, G); bench(raw, 108, 104, -PI / 2, G);
      flock(L, 236, 52, 6); flock(L, 6, 160, 6); P.stander(L, { name: 'Female_Adult_04', x: -6, z: 120, yaw: -PI / 2, clip: 'm_cell_phone_textmessage' }); P.stander(L, { name: 'Male_Adult_03', x: -11, z: 111, yaw: -1 }); P.stander(L, { name: 'Male_Adult_04', x: 1, z: 66, yaw: PI / 2 });
    }
    if (level === 5) {
      some([['x', -180, -92, -12.6, {}], ['x', -180, -92, 12.6, {}], ['z', 0, 108, -212.6, {}], ['z', 24, 230, -183.4, {}], ['z', 204, 440, -212.6, {}], ['z', 260, 436, -183.4, {}], ['x', -180, 10, 446, {}], ['x', 10, 200, 446.6, {}], ['x', -210, 230, 472.6, {}], ['z', 364, 440, 232.6, {}]]).forEach((a) => walk(...a));
      P.ballGame(L, { x0: -150, x1: -106, z0: 26, z1: 60, kids: [3, 4, 5][Q] }); playground(L, -60, 38); P.ride(P.rider(L, { name: 'Male_Adult_17' }), P5([[-185.4, 40], [-185.4, 200], [-185.4, 420], [-187, 426], [-188.4, 420], [-188.4, 200], [-188.4, 40], [-187, 34]]), 13); P.ride(P.skater(L, { name: 'Male_Child_01' }), P5([[-160, 445], [0, 445], [140, 445], [144, 447], [140, 448.4], [0, 448.4], [-160, 448.4], [-166, 447]]), 11);
      sorted(-165, 88, PI / 2); sorted(236, 346, 0, SORT.slice(0, 3)); for (const [x, z] of [[-150, -15.6], [-70, 15.6], [-20, -15.6], [-215.6, 60], [-184.4, 76], [-215.6, 180], [-184.4, 290], [-215.6, 380], [-120, 444.4], [14, 444.4], [110, 444.4], [180, 475.6], [205, 380]]) bin(x, z); flock(L, ...w5(-60, 13.8), 6); flock(L, ...w5(60, 446), 6);
      for (const [x, z, y] of [[24, 444, 0], [40, 445, 0], [-179, 62, -PI / 2]]) { const [px, pz] = w5(x, z); P.stander(L, { x: px, z: pz, yaw: y }); }
    }
  } else {
    const rng = { 1: [], 2: [[4, 56, 'n'], [80, 178, 'n'], [186, 300, 'n'], [385, 428, 'n']], 4: [[4, 60, 'n'], [74, 198, 'n'], [204, 356, 'n'], [402, 500, 'n']], 5: [] }[level] || [];
    rng.forEach(([a, b], i) => { if ((i % 3 !== 2 || Q) && !(level === 2 && i === 1) && !(level === 4 && i === 2)) walk('x', a, b, -3.6 - (i % 2) * 0.6, { k: 0.8 }); bin(a + (b - a) * 0.3, -5.9); });
    if (level === 2) { P.ballGame(L, { x0: 382, x1: 430, z0: -32, z1: -9, kids: [3, 4, 5][Q] }); P.ride(P.skater(L, { name: 'Male_Child_01' }), [[84, -5], [130, -5], [174, -5], [177, -6.4], [174, -7.6], [130, -7.6], [84, -7.6], [81, -6.4]], 8); sorted(134, -13, 0); flock2(L, 104, -3); }
    if (level === 3) for (const [x, n] of [[17.6, 'Female_Adult_05'], [61.6, 'Male_Adult_03'], [99.6, 'Male_Adult_06'], [147.6, 'Female_Adult_09'], [185.6, 'Male_Adult_17'], [209.6, 'Business_Female_02']]) { const p = P.seated(L, { name: n, x, y: 0, z: -0.9, yaw: 0, h: 11.5, seat: 2.0 }); p.o.position.z = -1.0; }
    if (level === 4) { playground(L, 176, -18, 0.8); P.ballGame(L, { x0: 214, x1: 252, z0: -26, z1: -11, kids: 3 }); P.ride(P.rider(L, { name: 'Female_Adult_01', color: 0x2f6b3c }), [[208, -5], [280, -5], [350, -5], [354, -6.2], [350, -7.2], [280, -7.2], [208, -7.2], [204, -6.2]], 11); }
  }
  if (level === 3) return null;   // do tramvaje motýli ani holubi nelétají
  v = visitors(raw, G.outside, !is3d, level === 1 || !is3d ? 0.8 : 1); G.visitors = v; return v;
}
function flock2(L, x, z) { flock(L, x, z, 4); }

// ---------- tramvaj: řidič a sedící cestující
function tramPeople(L) { P.seated(L, { name: 'Male_Adult_08', x: 486 + 8, y: 0, z: 0, yaw: PI / 2, h: 36, seat: 10, wheel: true }); }

// ---------- zařízení bytu a domu v levelu 1 (3D)
// bunda: zúžená v ramenou, se záhyby, rukávy, límcem, zipem a kapsami; visí na stěně x = 0.6
function jacket(z, color, h) {
  const g = new THREE.Group(), m = smat(color, 0.92), dk = smat(0x1d1f22, 0.6, 0.3), pro = (pts, d, sq) => { const q = new THREE.LatheGeometry(pts.map((a) => new THREE.Vector2(...a)), 40), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), v = Math.max(0, -p.getY(i) / h), f = 1 + (Math.sin(a * 7 + v * 3) * 0.07 + Math.sin(a * 13 + 1) * 0.03) * v; p.setX(i, p.getX(i) * sq * f); p.setZ(i, p.getZ(i) * d * f); } q.computeVertexNormals(); return q; }, add = (geo, mt, x, y, zz) => { const q = new THREE.Mesh(geo, mt); q.position.set(x, y, zz); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  m.side = THREE.DoubleSide; add(pro([[0.24, 0.15], [0.3, -0.05], [0.62, -0.28], [0.74, -0.6], [0.74, -h * 0.5], [0.82, -h * 0.97], [0.78, -h], [0.7, -h * 0.98]], 1, 0.42), m, 0, 0, 0); add(new THREE.TorusGeometry(0.27, 0.11, 8, 18).rotateX(PI / 2).scale(0.7, 1.5, 1.05), m, 0, 0.12, 0);
  for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[0, -0.3, s * 0.56], [0.05, -h * 0.3, s * 0.86], [0.1, -h * 0.6, s * 0.92], [0.12, -h * 0.84, s * 0.84]].map((a) => new V3(...a))), t = new THREE.TubeGeometry(c, 22, 0.21, 12), p = t.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 + 0.12 * Math.sin(p.getY(i) * 7))); t.computeVertexNormals(); add(t, m, 0, 0, 0); add(new THREE.CylinderGeometry(0.2, 0.19, 0.3, 12, 1, true), dk, 0.12, -h * 0.87, s * 0.84); add(new THREE.BoxGeometry(0.05, 0.08, 0.42), dk, 0.33, -h * 0.68, s * 0.36); }
  add(new THREE.BoxGeometry(0.05, h * 0.86, 0.06), dk, 0.335, -h * 0.55, 0); g.position.set(1.05, 8.5, z); return g;
}
function shoe(x, y, z, color) { // špička míří do místnosti (+x)
  const g = new THREE.Group(), m = smat(color, 0.6), so = smat(0xdedad0, 0.8), dk = smat(0x17181a, 0.9), sole = new THREE.Shape(); sole.moveTo(-0.85, -0.24); sole.bezierCurveTo(-0.3, -0.3, 0.2, -0.2, 0.7, -0.34); sole.bezierCurveTo(1.15, -0.3, 1.15, 0.3, 0.7, 0.32); sole.bezierCurveTo(0.2, 0.22, -0.3, 0.28, -0.85, 0.24); sole.bezierCurveTo(-1.02, 0.2, -1.02, -0.2, -0.85, -0.24);
  const add = (geo, mt) => { const q = new THREE.Mesh(geo, mt); q.castShadow = q.receiveShadow = true; g.add(q); return q; }; add(new THREE.ExtrudeGeometry(sole, { depth: 0.12, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).rotateX(-PI / 2).translate(0, 0.03, 0), so);
  const up = new THREE.ExtrudeGeometry(sole, { depth: 0.8, steps: 10, bevelEnabled: false, curveSegments: 10 }).rotateX(-PI / 2).translate(0, 0.17, 0), p = up.attributes.position; for (let i = 0; i < p.count; i++) { const px = p.getX(i), v = (p.getY(i) - 0.17) / 0.8, top = px > 0.25 ? 0.36 + (1.1 - px) * 0.24 : 0.72 + (0.25 - px) * 0.14, k = 1 - v * v * (px > 0.1 ? 0.75 : 0.32); p.setY(i, 0.17 + v * top); p.setZ(i, p.getZ(i) * k * 0.96); p.setX(i, px - v * v * (px > 0.4 ? 0.28 : 0)); } up.computeVertexNormals(); add(up, m);
  add(new THREE.CylinderGeometry(0.3, 0.27, 0.05, 16).scale(1.15, 1, 0.55), dk).position.set(-0.45, 0.98, 0); for (let i = 0; i < 4; i++) { const l = add(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 6).rotateX(PI / 2), so); l.position.set(0.05 + i * 0.14, 0.87 - i * 0.075, 0); } g.position.set(x, y, z); return g;
}
function curtain(raw, x0, x1, y0, y1, z, color, axis = 'x') { const w = x1 - x0, g = new THREE.PlaneGeometry(w, y1 - y0, 48, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = (p.getY(i) + (y1 - y0) / 2) / (y1 - y0); p.setZ(i, Math.sin(u * 5.2 + Math.sin(u * 1.7) * 1.2) * 0.2 * (1.25 - v * 0.5)); } g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.95 }); m.name = 'Dark'; const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; if (axis === 'x') q.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); else { q.position.set(z, (y0 + y1) / 2, (x0 + x1) / 2); q.rotation.y = PI / 2; } raw(q); }
function flat3d(L) {
  const K = parts(L.raw), S = parts(L.raw), raw = L.raw, wood = 0x9a6d42, white = 0xeceae4, metal = 0xb9bec2, C = [0xa33b34, 0x2f5f8f, 0x3f7a4c, 0xd0a23a, 0x6b4a7d, 0xd9d3c3, 0x23343f, 0xb8693c];
  const books = (x, y, z, len, axis = 'x', dep = 1.1) => { let u = 0, i = 0; while (u < len - 0.2) { const w = 0.16 + hash(x + i, z) * 0.22, h = 1.25 + hash(i, x) * 0.6, c = C[Math.floor(hash(z + i, y) * 8)]; if (axis === 'x') K.box(x + u, y, z - dep / 2, x + u + w - 0.02, y + h, z + dep / 2, c); else K.box(x - dep / 2, y, z + u, x + dep / 2, y + h, z + u + w - 0.02, c); u += w; i++; } };
  const radiator = (x, z, len, axis = 'x') => { const n = Math.round(len / 0.55); for (let i = 0; i < n; i++) { const u = (i - n / 2 + 0.5) * 0.55; if (axis === 'x') K.b(x + u, 2.1, z, 0.42, 3, 0.55, white); else K.b(x, 2.1, z + u, 0.55, 3, 0.42, white); } if (axis === 'x') { K.b(x, 3.5, z, len, 0.22, 0.3, white); K.b(x, 0.75, z, len, 0.22, 0.3, white); S.cyl(x + len / 2 + 0.15, 0.9, z, 0.13, 1.6, metal); S.cyl(x + len / 2 + 0.3, 3.4, z, 0.22, 0.5, white, 0, 0, PI / 2); } else { K.b(x, 3.5, z, 0.3, 0.22, len, white); K.b(x, 0.75, z, 0.3, 0.22, len, white); S.cyl(x, 0.9, z + len / 2 + 0.15, 0.13, 1.6, metal); } };
  const socket = (x, y, z, n = 1, side = 'z') => { for (let i = 0; i < n; i++) { if (side === 'z') { K.b(x + i * 0.62, y, z, 0.56, 0.56, 0.07, 0xf6f5f1); K.b(x + i * 0.62, y, z, 0.3, 0.3, 0.11, 0xdcdad3); } else { K.b(x, y, z + i * 0.62, 0.07, 0.56, 0.56, 0xf6f5f1); K.b(x, y, z + i * 0.62, 0.11, 0.3, 0.3, 0xdcdad3); } } };
  const frameX = (x0, x1, z, h = 9, c = white) => { for (const d of [-0.42, 0.42]) { K.box(x0 - 0.75, 0, z + d - 0.08, x0 + 0.05, h + 0.75, z + d + 0.08, c); K.box(x1 - 0.05, 0, z + d - 0.08, x1 + 0.75, h + 0.75, z + d + 0.08, c); K.box(x0, h - 0.05, z + d - 0.08, x1, h + 0.75, z + d + 0.08, c); } }, frameZ = (z0, z1, x, h = 9, c = white) => { for (const d of [-0.42, 0.42]) { K.box(x + d - 0.08, 0, z0 - 0.75, x + d + 0.08, h + 0.75, z0 + 0.05, c); K.box(x + d - 0.08, 0, z1 - 0.05, x + d + 0.08, h + 0.75, z1 + 0.75, c); K.box(x + d - 0.08, h - 0.05, z0, x + d + 0.08, h + 0.75, z1, c); } };
  const cornice = (x0, z0, x1, z1) => { for (const [a, b, c, d] of [[x0, z0, x1, z0 + 0.35], [x0, z1 - 0.35, x1, z1], [x0, z0, x0 + 0.35, z1], [x1 - 0.35, z0, x1, z1]]) K.box(a, 15.5, b, c, 16, d, 0xf3f1ec); };
  const shelf = (x0, x1, y, z, dep, dir) => { K.box(x0, y - 0.18, z, x1, y, z + dir * dep, wood); };
  // dětský pokoj
  cornice(0.3, -5.7, 31.7, 27.7); frameX(7, 16, -6); curtain(raw, 5, 8.6, 1.2, 13, 27.1, 0xd98aa4); curtain(raw, 16.6, 20.2, 1.2, 13, 27.1, 0xd98aa4); S.cyl(12.6, 13.2, 27.1, 0.11, 16.5, 0x8c7350, 0, 0, PI / 2); for (const x of [4.3, 20.9]) S.sph(x, 13.2, 27.1, 0.24, 0.24, 0.24, 0x8c7350); radiator(9.6, 27.1, 3.6); socket(17.2, 3.8, -5.66); socket(22.8, 1.1, -5.66, 2); socket(31.66, 1.1, 18.4, 2, 'x');
  shelf(17.4, 27, 13.1, -5.66, 1.5, 1); books(17.8, 13.1, -4.95, 3.4); books(23.4, 13.1, -4.95, 2.2); S.sph(22, 13.55, -4.9, 0.45, 0.45, 0.45, 0x3f78a8); S.cyl(22, 13.12, -4.9, 0.25, 0.06, 0x2a2a2a);
  for (let i = 0; i < 16; i++) { const u = i / 15, y = 14.1 - Math.sin(u * PI * 3) ** 2 * 0.7; S.sph(31.5, y, -4 + u * 28, 0.13, 0.17, 0.13, [0xffd98a, 0xff9fb0, 0x9fd0ff][i % 3]); }
  for (const [x, z, c, r] of [[20, 9, 0xa33b34, 0.2], [20.6, 10.1, 0x2f5f8f, 0.9], [19.1, 10.4, 0xd0a23a, 1.4], [6.8, 3, 0x3f7a4c, 0.3], [24, 15, 0x2f5f8f, 2.1], [26, 21, 0xd0a23a, 0.6]]) { K.b(x, 0.18, z, 0.8, 0.36, 0.4, c, 0, r); for (const k of [-0.2, 0.2]) S.cyl(x + Math.cos(r) * k, 0.4, z - Math.sin(r) * k, 0.11, 0.1, c); }
  K.b(21.4, 0.07, 13.8, 1.9, 0.08, 2.6, 0xf3efe2, 0, 0.5); K.b(21.4, 0.12, 13.8, 1.2, 0.02, 1.4, 0xe7a8b8, 0, 0.5); for (let i = 0; i < 6; i++) S.cyl(23 + hash(i) * 1.8, 0.1, 13 + hash(i, 3) * 2, 0.08, 1.3, C[i], PI / 2, hash(i, 7) * 6, 0);
  for (const [x, z] of [[1.2, 11.4], [1.2, 23.4]]) { S.cyl(x, 6.55, z, 0.42, 1.1, 0x35566e); for (let i = 0; i < 6; i++) S.cyl(x + (hash(i) - 0.5) * 0.4, 7.3, z + (hash(i, 2) - 0.5) * 0.4, 0.05, 1.5, C[i], (hash(i, 4) - 0.5) * 0.4, 0, (hash(i, 5) - 0.5) * 0.4); } K.b(3.2, 6.05, 22.4, 1.6, 0.08, 2.2, 0xf6f3ea, 0, 0.2); K.b(3.3, 6.1, 22.5, 1.5, 0.06, 2.1, 0xcfdfe9, 0, -0.1);
  K.box(25.5, 2.55, 9.5, 31.3, 2.75, 16.9, 0xd3a7b8); K.box(25.35, 1.2, 9.5, 25.5, 2.75, 16.9, 0xd3a7b8); K.box(12.6, 2.55, 21.7, 21.6, 2.75, 27.5, 0x7fa3b8); K.box(12.6, 1.1, 21.55, 21.6, 2.75, 21.7, 0x7fa3b8); for (let i = 0; i < 5; i++) { K.box(25.6, 2.76, 10.2 + i * 1.35, 31.2, 2.78, 10.5 + i * 1.35, 0xeee3e6); K.box(13.4 + i * 1.7, 2.76, 21.8, 13.8 + i * 1.7, 2.78, 27.4, 0xe5edf0); }
  // obývák a kuchyně
  cornice(-31.7, -21.7, -0.3, 27.7); frameZ(-20, -11, 0); curtain(raw, -31, -28.2, 0.3, 14, 26.9, 0xc9bfa6); curtain(raw, -16.6, -14.2, 0.3, 14, 26.9, 0xc9bfa6); curtain(raw, -4.8, -2.4, 0.3, 14, 26.9, 0xc9bfa6); S.cyl(-16.6, 14.2, 26.9, 0.12, 29.5, 0x5a5d60, 0, 0, PI / 2); radiator(-22, 27.1, 8); socket(-1.2, 1.1, 27.66, 1); socket(-0.36, 3.9, -9.6, 2, 'x'); socket(-0.36, 1.1, 8.8, 3, 'x');
  K.box(-1.7, 6.4, -4.5, -0.35, 6.6, 7.6, wood); K.box(-1.7, 9.2, -4.5, -0.35, 9.4, 7.6, wood); books(-1.05, 6.6, -4.2, 4.4, 'z'); books(-1.05, 6.6, 3.2, 3.2, 'z'); books(-1.05, 9.4, -1, 5, 'z'); S.cyl(-1, 7.3, 1.4, 0.45, 1.4, 0x6b8f8a); S.sph(-1, 10, 6, 0.55, 0.6, 0.55, 0xb8693c); for (let i = 0; i < 7; i++) S.sph(-1 + (hash(i) - 0.5) * 0.9, 8.4 + hash(i, 1) * 0.5, 1.4 + (hash(i, 2) - 0.5) * 0.9, 0.25, 0.32, 0.25, 0x4f7a3a);
  for (const [x, z, c, r] of [[-29.6, 10, 0xd0a23a, 0.3], [-29.4, 19.5, 0xe9e3d2, -0.3], [-24, 22, 0x2f4a66, 0.2]]) K.b(x, 4, z, 0.7, 1.9, 1.9, c, 0.2, r, 0.35); K.b(-15.8, 2.28, 13.2, 0.5, 0.14, 1.5, 0x1d1f21, 0, 0.4); K.b(-12.7, 2.26, 16.7, 1.7, 0.1, 2.2, 0xb84a3c, 0, -0.3); K.b(-12.7, 2.36, 16.6, 1.6, 0.1, 2.1, 0x35566e, 0, -0.12); S.cyl(-12.4, 2.6, 13.3, 0.35, 0.75, 0xe9e3d2);
  S.cyl(-30.4, 0.12, 25.8, 0.9, 0.24, 0x26292c); S.cyl(-30.4, 5.6, 25.8, 0.08, 11, 0x26292c); S.cyl(-30.4, 11.6, 25.8, 1.2, 1.9, 0xf3e2b8);
  K.box(-31.68, 4.7, -21.7, -31.6, 8.4, -0.4, 0xdfe3e0); K.box(-31.7, 4.7, -21.68, -13.8, 8.4, -21.6, 0xdfe3e0); for (let x = -31; x < -14; x += 1.05) K.box(x, 4.7, -21.6, x + 0.05, 8.4, -21.57, 0xb4b9b6); for (let y = 5.6; y < 8.3; y += 0.9) K.box(-31.6, y, -21.6, -13.8, y + 0.05, -21.57, 0xb4b9b6); for (let z = -21; z < -0.6; z += 1.05) K.box(-31.6, 4.7, z, -31.57, 8.4, z + 0.05, 0xb4b9b6); for (let y = 5.6; y < 8.3; y += 0.9) K.box(-31.6, y, -21.6, -31.57, y + 0.05, -0.4, 0xb4b9b6);
  S.cyl(-29.3, 5.35, -16.3, 0.6, 1.5, 0xb9bec2); S.cyl(-29.3, 6.2, -16.3, 0.35, 0.25, 0x26292c); S.cyl(-28.65, 5.5, -16.3, 0.08, 0.8, 0x26292c, 0, 0, -0.9); S.cyl(-21.6, 5.05, -20.3, 0.75, 0.9, 0xa33b34); S.cyl(-21.6, 5.55, -20.3, 0.78, 0.1, 0xb9bec2); S.sph(-21.6, 5.72, -20.3, 0.14, 0.14, 0.14, 0x26292c); S.cyl(-19.4, 4.95, -19.4, 0.85, 0.28, 0x26292c); S.cyl(-18.1, 5.05, -18.7, 0.09, 1.6, 0x26292c, PI / 2, 0.8, 0);
  S.cyl(-29.6, 4.85, -7, 0.95, 0.4, 0xe9e3d2); for (let i = 0; i < 7; i++) S.sph(-29.6 + Math.cos(i * 0.9) * 0.5 * (i ? 1 : 0), 5.25 + (i ? 0 : 0.35), -7 + Math.sin(i * 0.9) * 0.5 * (i ? 1 : 0), 0.33, 0.33, 0.33, [0xb5322c, 0xd9822b, 0x7fa03a][i % 3]); K.b(-29.6, 4.72, -3, 1.6, 0.16, 2.6, 0xb08455); S.sph(-29.6, 5.15, -3, 0.62, 0.45, 1.05, 0xb8773c); for (let i = 0; i < 4; i++) S.cyl(-31, 5.3, -2.2 + i * 0.65, 0.24, 1.2, [0xd9d3c3, 0xb8693c, 0x6f4a30, 0xa33b34][i]); K.b(-16, 5.2, -20.4, 2.3, 1.3, 1.5, 0x9da2a6); K.b(-16.2, 5.2, -19.62, 1.5, 0.9, 0.06, 0x15181b);
  K.box(-27.75, 1.6, -7.7, -27.65, 4.2, -6.2, 0xb84a3c); for (const [x, y, c] of [[-12.4, 7.6, 0xa33b34], [-11.4, 8.2, 0xd0a23a], [-10.4, 7.3, 0x2f5f8f], [-11.8, 6.6, 0x3f7a4c]]) K.b(x, y, -17.52, 0.45, 0.45, 0.08, c, 0, 0, hash(x)); K.b(-10.4, 8.4, -17.53, 1.1, 1.5, 0.04, 0xf6f3ea, 0, 0, 0.06); S.cyl(-31.62, 12.8, 2.4, 1.15, 0.14, 0x26292c, 0, 0, PI / 2); S.cyl(-31.55, 12.8, 2.4, 1.02, 0.12, 0xf6f5f1, 0, 0, PI / 2); K.b(-31.46, 13.1, 2.4, 0.04, 0.7, 0.07, 0x15181b); K.b(-31.46, 12.75, 2.7, 0.04, 0.07, 0.6, 0x15181b); K.b(-24, 0.35, -1.8, 2.8, 0.7, 2, 0x8d6a45); K.b(-24, 0.8, -1.8, 2.4, 0.3, 1.6, 0xd9d3c3);
  // předsíň
  cornice(0.3, -43.7, 25.7, -6.3); frameX(5, 15, -44, 9.4, 0x5a3d26); K.box(0.32, 8.7, -21.4, 0.55, 9.1, -14.4, wood); [[-20.6, 0x35566e, 4.6], [-19, 0x7d2f2a, 4], [-17.4, 0xc79a34, 3.4], [-15.6, 0x4a4f55, 4.4]].forEach(([z, c, h]) => { S.cyl(0.85, 8.75, z, 0.07, 0.9, metal, 0, 0, PI / 2); raw(jacket(z, c, h)); });
  K.box(0.34, 5.2, -11.6, 0.6, 7, -10.4, 0xe9e7e1); K.box(0.6, 5.5, -11.4, 0.72, 6.8, -10.9, 0x2b2f33); socket(3, 4.6, -43.66, 2); socket(0.36, 1.1, -13, 1, 'x'); K.box(1, 0, -20.6, 3.4, 0.3, -14.6, 0x5b4636); for (const [z, c] of [[-19.9, 0x2b2f33], [-17.7, 0x7a4a2c], [-15.6, 0xd9d3c3]]) for (const k of [0, 0.85]) raw(shoe(2.2, 0.3, z + k, c));
  S.cyl(2.2, 1.4, -36.8, 0.7, 2.8, 0x6d747a); for (const [a, c] of [[0.12, 0x2f4a66], [-0.15, 0xa33b34]]) { S.cyl(2.2 + a * 2, 3, -36.8, 0.13, 5.2, c, a, 0, a); S.cyl(2.2 + a * 6, 5.8, -36.6, 0.09, 1, 0x5a3d26, a, 0, a); }
  // chodba domu: potrubí, nástěnka, schránky, topení, zvonky, šňůra kabelu, soklové dlaždice
  for (const x of [0.36, 21.64]) for (let z = -133; z < -45; z += 2.05) if (!(x > 9 && z > -123 && z < -109)) K.b(x, 0.45, z, 0.1, 0.9, 1.98, 0xb3a68c); for (const y of [14.9, 14.3]) S.cyl(0.8, y, -89, 0.17, 88, y > 14.5 ? 0xb9b4aa : 0xa8553c, PI / 2); for (let z = -128; z < -46; z += 10) K.b(0.7, 14.6, z, 0.7, 1.2, 0.14, 0x6d747a);
  K.box(0.33, 5, -66, 0.5, 9.6, -60, 0x8a6a45); K.box(0.5, 5.25, -65.7, 0.55, 9.35, -60.3, 0xb98d5a); [[-64.6, 8, 0xf6f3ea], [-63, 7.8, 0xf2dc8a], [-61.4, 8.2, 0xf6f3ea], [-64.4, 6.2, 0xcfe0ea], [-62.4, 6.1, 0xf6f3ea]].forEach(([z, y, c], i) => { K.b(0.57, y, z, 0.03, 1.5, 1.1, c, hash(i) * 0.12 - 0.06); S.sph(0.62, y + 0.62, z, 0.06, 0.07, 0.07, 0xb5322c); });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { const z = -76.6 + c * 1.55, y = 4.4 + r * 1.75; K.b(0.62, y, z, 0.6, 1.62, 1.44, 0x8d959b); K.b(0.94, y + 0.45, z, 0.05, 0.16, 1.0, 0x23272a); K.b(0.95, y - 0.1, z, 0.05, 0.34, 0.9, 0xf3f1ea); S.cyl(0.95, y - 0.5, z + 0.4, 0.08, 0.06, 0xd0c070, 0, 0, PI / 2); }
  radiator(21.2, -92, 6, 'z'); for (const [x, z, s] of [[0.36, -50.4, 1], [21.64, -50.4, -1], [0.36, -122.4, 1]]) { K.b(x, 4.7, z, 0.1, 0.8, 0.5, 0xe9e7e1); S.cyl(x + s * 0.08, 4.8, z, 0.11, 0.06, 0x2b2f33, 0, 0, PI / 2); }
  K.box(21.35, 7.5, -66, 21.7, 11.6, -62.4, 0xa9aeb2); K.box(21.3, 7.7, -65.8, 21.35, 11.4, -62.6, 0xc3c7ca); K.b(21.28, 10.3, -64.2, 0.04, 0.9, 0.9, 0xe3b92c); for (const z of [-56, -108]) { K.b(11, 15.75, z, 2.6, 0.3, 1, 0x2f8f4f); K.b(11, 15.5, z, 2.4, 0.12, 0.8, 0xd9f3dd); }
  K.done(); S.done({ rough: 0.5 });
}
export const debug = { parts, visitors };
