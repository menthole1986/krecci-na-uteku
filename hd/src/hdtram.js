// Vzhled tramvaje v levelu 3 (jen Realismus). world3.js drží rozvržení a pravidla hry, tady vznikají tvary, povrchy a světlo.
// Celý vůz je slepený do několika velkých kusů, takže se kreslí mnohem levněji než stovky samostatných kvádrů.
// Ultra (jen počítač) přidá fotografické povrchy ze složky tex/l3 a skutečný odraz v podlaze. Telefon z ní nic nestahuje.
import * as THREE from 'three';
import { quality, qualityName } from './hdset.js';
import { SURF, surfTexture, macroTexture } from './hdnoise.js';
import { shared } from './hdsky.js';
import { bevelBox } from './hdround.js';
import { actor } from './hdpeople.js';
import { debug } from './hdfx.js';

const V3 = THREE.Vector3, PI = Math.PI, V2 = THREE.Vector2;
const W = 22, H = 46;
const TEX = new URL('../tex/l3/', import.meta.url).href, TAG = new URL(import.meta.url).search;
// druhy povrchu: plast, lak, kov, guma, rýhovaný plech
const PLAST = 0, PAINT = 1, METAL = 2, RUBBER = 3, PLATE = 4;
const CREAM = 0xd9d5c9, GREY = 0x8d9397, DARK = 0x26292d, RED = 0xb0191f, SHELLRED = 0x9c171d, YEL = 0xe9ad12, STEEL = 0xb4b9bd, CEIL = 0xd6d5cf;

// ---------- podlaha: litá krytina s drobnými vločkami
SURF.l3podlaha = { tile: 9, bump: 0.12, glsl: `
  vec3 w = worley(uv * 46.0, 46, 1), q = worley(uv * 90.0, 90, 7); float gr = fbm(uv * 120.0, 120, 2, 3), st = fbm(uv * 4.0, 4, 4, 9);
  float fl = (1.0 - smoothstep(0.24, 0.34, w.x)) * step(0.45, w.z), f2 = (1.0 - smoothstep(0.2, 0.3, q.x)) * step(0.6, q.z);
  h = gr * 0.02 + fl * 0.004; a = 0.47 + fl * (fract(w.z * 7.0) - 0.42) * 0.55 + f2 * (fract(q.z * 9.0) - 0.5) * 0.34 + (gr - 0.5) * 0.1 + (st - 0.5) * 0.06; r = 0.5 + (gr - 0.5) * 0.25 + (st - 0.5) * 0.2;` };

// ================= stavebnice: kusy s barvou, drsností a kovem ve vrcholech
const col = new THREE.Color();
class Kit {
  constructor() { this.list = []; }
  add(g, color, rough = 0.5, metal = 0, kind = PLAST, uvOk = false) {
    const p = g.attributes.position, n = g.attributes.normal; col.set(color);
    this.list.push({ p: p.array, n: n.array, u: uvOk ? g.attributes.uv.array : null, i: g.index ? g.index.array : null, c: [col.r, col.g, col.b], m: [rough, metal, kind / 8], v: p.count }); return this;
  }
  box(x0, y0, z0, x1, y1, z1, color, rough, metal, kind, r) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, g = bevelBox(w, h, d, r === undefined ? Math.min(0.28, Math.min(w, h, d) * 0.3) : r);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return this.add(g, color, rough, metal, kind);
  }
  // krabice s opravdu oblými hranami, na velké poloměry
  round(x0, y0, z0, x1, y1, z1, r, color, rough, metal, kind, n = 5) {
    const S = 2 * n + 1, g = new THREE.BoxGeometry(2, 2, 2, S, S, S), p = g.attributes.position, N = g.attributes.normal, h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], d = [0, 0, 0], q = [0, 0, 0];
    for (let i = 0; i < p.count; i++) { let l = 0; for (let k = 0; k < 3; k++) { const v = p.array[i * 3 + k], j = Math.round((v + 1) / 2 * S), e = j <= n ? j / n - 1 : (j - n - 1) / n; d[k] = Math.tan(e * PI / 4); q[k] = (j <= n ? -1 : 1) * (h[k] - r); l += d[k] * d[k]; } l = Math.sqrt(l); for (let k = 0; k < 3; k++) { N.array[i * 3 + k] = d[k] / l; p.array[i * 3 + k] = c[k] + q[k] + d[k] / l * r; } }
    return this.add(g, color, rough, metal, kind);
  }
  tube(pts, r, color, rough, metal, kind, { seg = 8, closed = false, step = 1 } = {}) {
    const c = new THREE.CurvePath(), q = pts.map((a) => new V3(...a)); if (closed) q.push(q[0].clone()); for (let i = 1; i < q.length; i++) c.add(new THREE.LineCurve3(q[i - 1], q[i]));
    // pravidelné kroužky v každém bodě dráhy, kolmé na osu úhlu
    const n = pts.length, pos = [], nor = [], ix = [], t = new V3(), a = new V3(), b = new V3(), up = new V3(), T0 = new V3();
    for (let i = 0; i < n; i++) {
      const P = q[i], A = closed ? q[(i - 1 + n) % n] : q[Math.max(0, i - 1)], B = closed ? q[(i + 1) % n] : q[Math.min(n - 1, i + 1)];
      t.subVectors(B, A).normalize(); if (i === 0) { up.set(0, 1, 0); if (Math.abs(t.y) > 0.9) up.set(1, 0, 0); } else up.addScaledVector(t, -up.dot(t)).normalize(); a.crossVectors(t, up).normalize(); b.crossVectors(a, t).normalize(); up.copy(b); T0.copy(t);
      for (let k = 0; k < seg; k++) { const an = k / seg * 2 * PI, ca = Math.cos(an), sa = Math.sin(an), nx = a.x * ca + b.x * sa, ny = a.y * ca + b.y * sa, nz = a.z * ca + b.z * sa; pos.push(P.x + nx * r, P.y + ny * r, P.z + nz * r); nor.push(nx, ny, nz); }
    }
    const m = closed ? n : n - 1; for (let i = 0; i < m; i++) for (let k = 0; k < seg; k++) { const k1 = (k + 1) % seg, i1 = (i + 1) % n, A = i * seg + k, B = i * seg + k1, C = i1 * seg + k, D = i1 * seg + k1; ix.push(A, C, B, B, C, D); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); return this.add(g, color, rough, metal, kind);
  }
  lathe(pts, x, y, z, color, rough, metal, kind, seg = 14, rot = null) {
    if (!pts[0][0] && pts[0][1] > pts[pts.length - 1][1]) pts = [...pts].reverse();
    const g = new THREE.LatheGeometry(pts.map((a) => new V2(a[0], a[1])), seg); if (rot) g.rotateX(rot); g.translate(x, y, z); return this.add(g, color, rough, metal, kind);
  }
  // potažený tvar: uzavřené kroužky bodů za sebou, konce se zavřou
  loft(rings, color, rough, metal, kind) {
    const n = rings.length, m = rings[0].length, pos = [], ix = []; for (const r of rings) for (const p of r) pos.push(p[0], p[1], p[2]);
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < m; k++) { const k1 = (k + 1) % m, A = i * m + k, B = i * m + k1, C = (i + 1) * m + k, D = (i + 1) * m + k1; ix.push(A, C, B, B, C, D); }
    for (const [s, f] of [[0, 0], [n - 1, 1]]) { const c = [0, 0, 0]; for (const p of rings[s]) for (let j = 0; j < 3; j++) c[j] += p[j] / m; const o = pos.length / 3; pos.push(...c); for (let k = 0; k < m; k++) { const a = s * m + k, b = s * m + (k + 1) % m; if (f) ix.push(a, o, b); else ix.push(b, o, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    // ať jsou kroužky točené tak či tak, líc musí mířit ven
    const c = new V3(), q = new V3(), N = new V3(); let s = 0; g.computeBoundingBox(); g.boundingBox.getCenter(c); for (let i = 0; i < pos.length / 3; i += 3) { q.fromArray(pos, i * 3).sub(c); N.fromBufferAttribute(g.attributes.normal, i); s += q.dot(N); }
    if (s < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); }
    return this.add(g, color, rough, metal, kind);
  }
  quad(a, b, c, d, color, rough = 0.5, metal = 0, kind = PLAST, uv = null) { // proti směru hodin při pohledu na líc
    const g = new THREE.BufferGeometry(), A = new V3(...a), n = new V3(...b).sub(A).cross(new V3(...d).sub(A)).normalize(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [n.x, n.y, n.z]), 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute([uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return this.add(g, color, rough, metal, kind, !!uv);
  }
  build() {
    let nv = 0, ni = 0; const hasUv = this.list.some((e) => e.u); for (const e of this.list) { nv += e.v; ni += e.i ? e.i.length : e.v; }
    const p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), c = new Float32Array(nv * 3), m = new Float32Array(nv * 3), u = hasUv ? new Float32Array(nv * 2) : null, ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, k = 0;
    for (const e of this.list) { p.set(e.p, o * 3); if (u && e.u) u.set(e.u, o * 2); for (let i = 0; i < e.v; i++) { const j = o + i; for (let q = 0; q < 3; q++) { n[j * 4 + q] = Math.round(e.n[i * 3 + q] * 127); c[j * 3 + q] = e.c[q]; m[j * 3 + q] = e.m[q]; } } if (e.i) for (let i = 0; i < e.i.length; i++) ix[k++] = e.i[i] + o; else for (let i = 0; i < e.v; i++) ix[k++] = o + i; o += e.v; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const ib = new THREE.InterleavedBuffer(n, 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 0, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aM', new THREE.BufferAttribute(m, 3)); if (u) g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); this.list.length = 0; return g;
  }
}

// ================= světlo uvnitř vozu: okolí pro odlesky, zářivky ve stropě a stíny pod sedačkami
function bakeEnv(R) {
  const s = new THREE.Scene(), mats = [], b = (x0, y0, z0, x1, y1, z1, c, k = 1, side = THREE.FrontSide) => { const m = new THREE.MeshBasicMaterial({ side, toneMapped: false }); m.color.set(c).multiplyScalar(k); mats.push(m); const q = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); q.position.set((x0 + x1) / 2, (y0 + y1) / 2 - 14, (z0 + z1) / 2); s.add(q); };
  b(-90, 0, -W, 90, H, W, 0xb9b5a8, 0.62, THREE.BackSide); b(-90, -1, -W, 90, 0.05, W, 0x565b60, 0.6); b(-90, H - 0.1, -W, 90, H + 1, W, 0xd6d5cf, 0.75);
  for (const z of [-8, 8]) for (let x = -88; x < 88; x += 26) b(x, H - 0.5, z - 1.3, x + 22, H - 0.2, z + 1.3, 0xfff3dd, 15);
  for (const z of [-W, W]) { for (let x = -84; x < 84; x += 26) b(x, 18, z - 0.3, x + 23, 36, z + 0.3, 0xdfeaf5, 2.3); b(-90, 15.5, z - 0.5, 90, 18, z + 0.5, RED, 0.5); }
  for (const z of [-17, 17]) for (let x = -84; x < 84; x += 14) { b(x, 8, z - 5, x + 8, 9.6, z + 5, SHELLRED, 0.5); b(x, 9.6, z - 5, x + 1.2, 22, z + 5, SHELLRED, 0.6); }
  const P = new THREE.PMREMGenerator(R), rt = P.fromScene(s, 0.012, 0.1, 400); P.dispose(); s.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); mats.forEach((m) => m.dispose()); return rt;
}
// stíny na podlaze: R = kolik světla sem dopadne, G = mokro u dveří, B = vyšlapaná cesta
const AX0 = -4, AX = 512, AN = 1024, AM = 128;
function bakeFloor(occ, doors) {
  const a = new Float32Array(AN * AM).fill(1), d = new Uint8Array(AN * AM * 4), S = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); }, zw = 2 * (W + 1);
  for (const [x0, z0, x1, z1, r, k] of occ) {
    const i0 = Math.max(0, Math.floor((x0 - r - AX0) / AX * AN)), i1 = Math.min(AN - 1, Math.ceil((x1 + r - AX0) / AX * AN)), j0 = Math.max(0, Math.floor((z0 - r + W + 1) / zw * AM)), j1 = Math.min(AM - 1, Math.ceil((z1 + r + W + 1) / zw * AM));
    for (let j = j0; j <= j1; j++) { const z = (j + 0.5) / AM * zw - W - 1, fz = S((z - z0 + r) / (2 * r)) * S((z1 + r - z) / (2 * r)); if (fz <= 0) continue; for (let i = i0; i <= i1; i++) { const x = (i + 0.5) / AN * AX + AX0; a[j * AN + i] *= 1 - k * fz * S((x - x0 + r) / (2 * r)) * S((x1 + r - x) / (2 * r)); } }
  }
  for (let j = 0; j < AM; j++) for (let i = 0; i < AN; i++) { const x = (i + 0.5) / AN * AX + AX0, z = (j + 0.5) / AM * zw - W - 1, q = (j * AN + i) * 4; let w = 0; for (const c of doors) { const u = Math.hypot((x - c) * 0.8, (z - W) * 0.62); w = Math.max(w, 1 - u / 13); } d[q] = a[j * AN + i] * 255; d[q + 1] = Math.max(0, w) * 255; d[q + 2] = Math.exp(-z * z / 50) * 255; d[q + 3] = 255; }
  const t = new THREE.DataTexture(d, AN, AM); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

// ================= společný materiál vozu
const SST = 'float sst(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }';   // jako smoothstep, ale meze smí být i obráceně, což GLSL nezaručuje
const PARS = `${SST}
varying vec3 vTw, vTp, vTn, vM; uniform sampler2D tAo, tD, tMac; uniform vec4 uT; uniform vec3 uSunW;
#ifdef PHOTO
 precision highp sampler2DArray; uniform sampler2DArray tPh; // vrstvy: 0 podlaha, 1 látka, 2 lak, 3 plast, 4 plech; v každé sklon, světlost (1 = průměr) a drsnost
 vec4 ph(float k, vec2 u) { vec4 t = texture(tPh, vec3(u, k)); return vec4(t.xy * 2.0 - 1.0, t.z * 2.0, t.w); }
#endif
float tShade = 1.0;
// odraz se hledá na stěnách vozu, ne v nekonečnu, takže zářivky a okna leží tam, kde opravdu jsou
vec3 tBox(vec3 r) { vec3 p = vec3(0.0, clamp(vTw.y, 0.1, 45.8) - 14.0, clamp(vTw.z, -21.8, 21.8)), b = vec3(r.x > 0.0 ? 90.0 : -90.0, r.y > 0.0 ? 32.0 : -14.0, r.z > 0.0 ? 22.0 : -22.0), t = (b - p) / (sign(r) * max(abs(r), vec3(1e-4))); return normalize(p + r * min(t.x, min(t.y, t.z))); }
// slunce smí dovnitř jen okny na své straně
float tSun() { float t = (sign(uSunW.z) * 22.0 - vTw.z) / uSunW.z, y = vTw.y + uSunW.y * t; return sst(17.0, 20.0, y) * sst(37.0, 34.0, y); }
// dvě řady zářivek ve stropě jako nekonečné svítící čáry
float tLamp(vec3 n) { float e = 0.0; for (int i = 0; i < 2; i++) { vec2 d = vec2(45.5 - vTw.y, (i == 0 ? -8.0 : 8.0) - vTw.z); float l = length(d); e += max(0.0, dot(n.yz, d / l) * 0.85 + 0.15 * max(n.y, 0.0)) / (l + 9.0); } return e; }
vec2 tPlane(vec3 p, vec3 n) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy; }
void tBasis(vec3 n, out vec3 T, out vec3 B) { vec3 a = abs(n); if (a.y > a.x && a.y > a.z) { T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 0.0, 1.0); } else if (a.x > a.z) { T = vec3(0.0, 0.0, 1.0); B = vec3(0.0, 1.0, 0.0); } else { T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 1.0, 0.0); } }
`;
const ENVP = THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', 'reflectVec = tBox(inverseTransformDirection( reflectVec, viewMatrix ));');
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= tWinK;');
// uT: měřítko kresby, síla nerovností, síla kresby, volné
const BODY = {
  shell: `
    int K = int(vM.z * 8.0 + 0.5); vec2 tu = tPlane(vTp, vTn); vec3 tT, tB; tBasis(vTn, tT, tB);
    vec4 dd = texture2D(tD, tu * uT.x); vec3 mac = texture2D(tMac, (tu + vTp.zx * 0.37) * 0.017).rgb; tR = vM.x; tMt = vM.y; vec3 c = diffuseColor.rgb; vec2 nn = dd.xy * 2.0 - 1.0; float nk = uT.y;
    if (K == ${METAL}) { c *= 0.82 + dd.b * 0.4; tR = clamp(tR + (dd.a - 0.4) * 0.35, 0.08, 1.0); }
    else if (K == ${PAINT}) { c *= 0.97 + mac.b * 0.06; tR = clamp(tR + (mac.r - 0.5) * 0.3, 0.06, 1.0); nk = 0.0; }
    else if (K == ${RUBBER}) { c *= 0.75 + mac.g * 0.5; tR = clamp(tR + (mac.b - 0.5) * 0.3, 0.2, 1.0); nk = 0.0; }
    else if (K == ${PLATE}) { // slzičkový plech
      vec2 g = tu * 0.95, f = fract(g) - 0.5; float o = mod(floor(g.x) + floor(g.y), 2.0); vec2 q = o > 0.5 ? vec2(f.x + f.y, f.x - f.y) : vec2(f.x - f.y, f.x + f.y); float l = length(q * vec2(1.25, 4.4)), e = sst(0.62, 0.42, l), fa = sst(0.55, 0.12, fwidth(g.x) + fwidth(g.y));
      vec2 gr = q * vec2(1.25, 4.4) * (sst(0.4, 0.55, l) * sst(0.68, 0.55, l)) * 1.3 * fa; nn = nn * 0.5 + (o > 0.5 ? vec2(gr.x + gr.y, gr.x - gr.y) : vec2(gr.x + gr.y, gr.y - gr.x)) * 7.0; c *= mix(0.72, 1.18, e * fa + 0.5 * (1.0 - fa)) * (0.8 + mac.r * 0.4); tR = clamp(tR + 0.2 - e * 0.18 + (mac.g - 0.5) * 0.4, 0.15, 1.0); }
    else { c *= 0.95 + (mac.r - 0.5) * 0.12; tR = clamp(tR + (mac.b - 0.5) * 0.28, 0.08, 1.0); nk = 0.0; }
   #ifdef PHOTO
    if (K == ${PLAST} || K == ${RUBBER}) { vec3 w = pow(abs(vTn), vec3(6.0)); w /= w.x + w.y + w.z; float s = K == ${RUBBER} ? 0.14 : 0.2; vec4 a = ph(3.0, vTp.zy * s), b = ph(3.0, vTp.xz * s), d = ph(3.0, vTp.xy * s), m = a * w.x + b * w.y + d * w.z;
      tN = vec3(b.x * w.y + d.x * w.z, a.y * w.x + d.y * w.z, a.x * w.x + b.y * w.y) * (K == ${RUBBER} ? 3.0 : 1.6); tR = clamp(tR + (m.w - 0.616) * 1.6, 0.08, 1.0); c *= 0.6 + 0.4 * m.z; }
    else if (K == ${PAINT} || K == ${METAL}) { vec4 m = ph(2.0, tu * 0.06); tN = (tT * m.x + tB * m.y) * 1.2; nk *= 0.5; tR = clamp(tR + (m.w - 0.28) * 0.6, 0.06, 1.0); c *= 0.9 + 0.1 * min(m.z, 2.0); }
    else if (K == ${PLATE}) { vec4 m = ph(4.0, tu * 0.055); c = diffuseColor.rgb; nn = m.xy * 7.0; c *= 0.72 + 0.28 * min(m.z, 2.0); tR = clamp(vM.x + (m.w - 0.58) * 0.8, 0.14, 1.0); }
   #endif
    // špína u podlahy a ohmataná místa
    float low = sst(3.4, 0.2, vTw.y + (mac.g - 0.5) * 3.0); c *= 1.0 - low * 0.34; tR = mix(tR, 0.8, low * 0.5);
    tN += (tT * nn.x + tB * nn.y) * nk; diffuseColor.rgb = c; tShade = mix(texture2D(tAo, vec2((vTw.x - ${AX0.toFixed(1)}) / ${AX.toFixed(1)}, (vTw.z + 23.0) / 46.0)).r, 1.0, sst(0.0, 8.5, vTw.y));`,
  fabric: `
    vec2 tu = tPlane(vTp, vTn); vec3 tT, tB; tBasis(vTn, tT, tB); vec4 dd = texture2D(tD, tu * uT.x); vec3 mac = texture2D(tMac, tu * 0.03).rgb; vec3 c = texture2D(tPat, tu * 0.235).rgb; tR = 0.94; tMt = 0.0;
   #ifdef PHOTO
    vec4 m = ph(1.0, tu * 0.21); c *= 0.25 + 0.75 * m.z; tN += (tT * m.x + tB * m.y) * 1.5; tR = m.w;
   #else
    c *= 0.62 + dd.b * 1.05; tN += (tT * (dd.x * 2.0 - 1.0) + tB * (dd.y * 2.0 - 1.0)) * uT.y;
   #endif
    c *= 0.88 + mac.r * 0.24; diffuseColor.rgb = c; tShade = 1.0;`,
  floor: `
    vec2 tu = vTw.xz; vec3 tT = vec3(1.0, 0.0, 0.0), tB = vec3(0.0, 0.0, 1.0); vec4 dd = texture2D(tD, tu * uT.x), zo = texture2D(tAo, vec2((vTw.x - ${AX0.toFixed(1)}) / ${AX.toFixed(1)}, (vTw.z + 23.0) / 46.0)); vec3 mac = texture2D(tMac, tu * 0.021).rgb, m2 = texture2D(tMac, tu * 0.09 + 0.3).rgb;
    vec3 c = vec3(0.1, 0.117, 0.136); tMt = 0.0; tR = dd.a;
   #ifdef PHOTO
    vec4 m = ph(0.0, tu * 0.11); c *= (0.35 + 0.65 * m.z) * (0.78 + dd.b * 0.48); tN += (tT * m.x + tB * m.y) * 2.2; tR = 0.3 + (m.w - 0.648) * 2.0 + (dd.a - 0.5) * 0.25;
   #else
    c *= 0.72 + dd.b * 0.6; tR = 0.13 + dd.a * 0.5;
   #endif
    c = mix(c, c * vec3(1.14, 1.1, 1.02) + 0.006, zo.b * 0.5 * (0.5 + mac.r)); // vyšlapaná ulička je světlejší a matnější
    float scuff = sst(0.56, 0.72, m2.g) * zo.b; tR += zo.b * 0.06 + scuff * 0.12; c *= 1.0 + scuff * 0.1;
    // šmouhy od podrážek
    vec2 su = tu * vec2(0.09, 0.45) + mac.rg * 1.3; vec2 si = floor(su), sf = fract(su) - 0.5; float sh = fract(sin(dot(si, vec2(12.99, 78.23))) * 43758.55); float mk = step(0.86, sh) * sst(0.5, 0.2, abs(sf.x)) * sst(0.2 + 0.1 * m2.b, 0.0, abs(sf.y + sf.x * (sh - 0.93) * 4.0)); mk *= 0.5 + 0.5 * mac.b; c *= 1.0 - mk * 0.13; tR += mk * 0.08;
    // svary mezi pásy krytiny
    float sx = abs(fract(tu.x / 84.0 + 0.5) - 0.5) * 84.0, sz = abs(abs(tu.y) - 11.2), sm = max(sst(0.1, 0.04, sx), sst(0.1, 0.04, sz)); c *= 1.0 - sm * 0.5;
    // mokro natahané dovnitř: u dveří skoro zrcadlo, dál jen zbytky
    float wet = sst(0.5, 0.66, zo.g * 0.85 + (mac.g - 0.5) * 0.75 + (m2.r - 0.5) * 0.4 + 0.12) * step(0.001, uWet); c *= 1.0 - wet * 0.3; tR = mix(tR, 0.045, wet * 0.93); tN = tN * (1.0 - wet * 0.9) + vec3(m2.r - 0.5, 0.0, m2.g - 0.5) * 0.05 * wet; tWet = wet;
    tN += (tT * (dd.x * 2.0 - 1.0) + tB * (dd.y * 2.0 - 1.0)) * uT.y * (1.0 - wet); diffuseColor.rgb = c; tShade = zo.r;`,
};
const made = (o) => new THREE.MeshStandardMaterial({ fog: false, ...o });

export function tram(L, o) {
  const R = debug.R, q = quality(), ultra = !!q.ultra, lv = { low: 0, med: 1, high: 2, ultra: 3 }[qualityName()], SEG = [7, 9, 14, 20][lv];
  const { ARTS, X1, DOORS, DW } = o, END = X1 + 18, trash = [], mats = [], occ = [];
  let envRt = bakeEnv(R), dead = false, lean = 0;
  const U = { tAo: { value: null }, tMac: { value: null }, uSunW: shared.uHdSun, uWet: { value: 1 }, uLean: { value: 0 }, tRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefOn: { value: 0 } };
  const photo = {};   // fotografické povrchy, jen Ultra
  function skin(m, body, surf, scale, bump, extra = {}) {
    m.userData.hdInfo = { own: true }; m.envMap = envRt.texture; m.envMapIntensity = 1; mats.push(m);
    const u = { tD: { value: null }, uT: { value: new THREE.Vector4(1 / (scale || SURF[surf].tile), bump, 0, 0) }, ...extra };
    m.onBeforeCompile = (sh) => {
      u.tD.value = surfTexture(R, surf, q.tex); U.tMac.value = macroTexture(R); Object.assign(sh.uniforms, shared, U, u, m.userData.ph || {}); const inst = m.userData.sway;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n varying vec3 vTw, vTp, vTn, vM; attribute vec3 aM; uniform float uLean;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n ${inst ? 'float sa = uLean * (1.0 + 0.25 * sin(instanceMatrix[3].x * 1.7)); transformed.xy = mat2(cos(sa), sin(sa), -sin(sa), cos(sa)) * transformed.xy;' : ''}`)
        .replace('#include <project_vertex>', `#include <project_vertex>\n vM = aM; vTp = position; mat4 tm = modelMatrix;\n #ifdef USE_INSTANCING\n tm = modelMatrix * instanceMatrix;\n #endif\n vTw = (tm * vec4(transformed, 1.0)).xyz; vTn = normalize(mat3(tm) * objectNormal);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${PARS} float tR, tMt, tWet = 0.0; vec3 tN = vec3(0.0); uniform float uWet; ${body === 'fabric' ? 'uniform sampler2D tPat;' : ''} ${body === 'floor' ? 'uniform sampler2D tRef; uniform mat4 uRefM; uniform float uRefOn;' : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n ${BODY[body]}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(tR, 0.04, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = tMt;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(tN, 0.0)).xyz * faceDirection); float tWinK = tSun();')
        .replace('#include <envmap_physical_pars_fragment>', ENVP).replace('#include <lights_fragment_begin>', LIGHTS)
        .replace('#include <aomap_fragment>', `{ vec3 wn = inverseTransformDirection(normal, viewMatrix); float e = tLamp(wn) * 17.0; reflectedLight.directDiffuse += material.diffuseColor * vec3(1.0, 0.95, 0.86) * e * RECIPROCAL_PI * tShade * 1.35; reflectedLight.indirectDiffuse *= tShade * mix(0.62, 1.0, sst(0.0, 16.0, vTw.y)); reflectedLight.indirectSpecular *= mix(1.0, tShade, 0.75);
         ${body === 'floor' ? `if (uRefOn > 0.5) { vec4 rp = uRefM * vec4(vTw, 1.0); vec2 ru = rp.xy / rp.w * 0.5 + 0.5 + tN.xz * 0.035; float ro = clamp(tR, 0.04, 1.0); vec3 rc = textureLod(tRef, ru, ro * 6.5).rgb * 0.5 + textureLod(tRef, ru + vec2(0.0, 0.004 + ro * 0.02), ro * 7.5).rgb * 0.5; float nv = clamp(dot(normal, geometryViewDir), 0.0, 1.0), fr = 0.04 + 0.96 * pow(1.0 - nv, 5.0) * (1.0 - ro * 0.75); reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, rc * fr * 1.15, sst(0.75, 0.3, ro)); }` : ''} }`);
    };
    m.customProgramCacheKey = () => `l3-${body}-${m.userData.ph ? 1 : 0}-${m.userData.sway ? 1 : 0}`; return m;
  }
  const SH = skin(made({ vertexColors: true }), 'shell', 'metal', 6, 0.1), FA = skin(made({}), 'fabric', 'fabric', 2.2, 0.55, { tPat: { value: pattern(trash) } }), FL = skin(made({}), 'floor', 'l3podlaha', 9, 0.2);
  const PR = skin(made({ vertexColors: true, map: atlas(trash, lv) }), 'shell', 'metal', 6, 0.02);
  const SW = skin(made({ vertexColors: true }), 'shell', 'metal', 6, 0.05); SW.userData.sway = true;
  const LAMP = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff4e0).multiplyScalar(2.6), fog: false }), GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); LAMP.name = GLOW.name = 'lamp';
  const GL = glass(envRt, lv); mats.push(GL);
  const own = (m) => { m.userData.hdSkip = true; m.matrixAutoUpdate = m.matrixAutoUpdate; return m; };
  const put = (geo, mat, cast = false) => { const m = own(new THREE.Mesh(geo, mat)); m.castShadow = cast; m.receiveShadow = true; L.raw(m); return m; };

  // ---------- kusy po úsecích dlouhých 84 jednotek: co je za kamerou, se nekreslí
  const CH = 6, chunk = Array.from({ length: CH }, () => ({ s: new Kit(), f: new Kit(), p: new Kit(), g: new Kit(), l: new Kit(), e: new Kit(), j: new Kit() }));
  const at = (x) => chunk[Math.max(0, Math.min(CH - 1, Math.floor(x / 84)))];

  // ---------- stěny
  const rr = (x0, y0, x1, y1, r, z, n = lv > 1 ? 4 : 2) => { const a = []; for (const [cx, cy, s] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]]) for (let i = 0; i <= n; i++) { const t = (s + i / n) * PI / 2; a.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r, z]); } return a; };
  let bay = 0;
  function wall(x0, x1, side) {
    const s = side, Z = (d) => s * (W - d), len = x1 - x0, n = Math.max(1, Math.round(len / 26)), st = len / n;
    const bz = (c, a, y0, d0, b, y1, d1, color, ro, me, k, r) => c.box(a, y0, Math.min(Z(d0), Z(d1)), b, y1, Math.max(Z(d0), Z(d1)), color, ro, me, k, r);
    // vnější plech
    for (let i = 0; i < n; i++) { const a = x0 + i * st, b = a + st, c = at((a + b) / 2).s, zo = s * (W + 1); if (s > 0) { bz(c, a, -6, -0.7, b, 16, -1, 0xded9cc, 0.3, 0, PAINT, 0.02); bz(c, a, 15.8, -0.7, b, 18, -1.08, RED, 0.25, 0, PAINT, 0.05); bz(c, a, 36, -0.7, b, H, -1, 0xded9cc, 0.3, 0, PAINT, 0.02); } void zo; }
    for (let i = 0; i < n; i++, bay++) {
      const a = x0 + i * st, b = a + st, C = at((a + b) / 2), c = C.s;
      bz(c, a, 0, 0.9, b, 1.5, -0.4, 0x3b3f43, 0.7, 0, RUBBER, 0.3);                                         // sokl
      bz(c, a, 1.3, -0.15, b, 5.2, -0.4, 0x1b1d1f, 0.8, 0, RUBBER, 0);                                        // topení: tmavá dutina a lamely
      for (let y = 1.75; y < 5.1; y += 0.72) bz(c, a + 1, y, 0.28, b - 1, y + 0.26, -0.3, 0x9a9fa2, 0.35, 0.8, METAL, 0.06);
      bz(c, a, 5.1, 0.3, b, 15.9, -0.4, CREAM, 0.42, 0, PLAST, 0.22); if (st > 14) bz(c, a + 1.6, 6.6, 0.5, b - 1.6, 14.4, 0, 0xcfcabd, 0.4, 0, PLAST, 0.3);
      bz(c, a, 15.7, 0.85, b, 18, -0.5, RED, 0.28, 0, PAINT, 0.4);                                             // parapet
      bz(c, a, 35.8, 0.6, b, 37.4, -0.5, CREAM, 0.45, 0, PLAST, 0.3);
      // okno: gumový rám se zaoblenými rohy, příčka ventilačky, sklo
      const wa = a + (i ? 0.7 : 1.2), wb = b - (i < n - 1 ? 0.7 : 1.2), zg = Z(0.02); if (wb - wa > 4) { c.tube(rr(wa + 0.25, 18.2, wb - 0.25, 35.7, 1.7, zg), 0.42, DARK, 0.75, 0, RUBBER, { seg: lv > 1 ? 7 : 5, closed: true }); if (wb - wa > 16) { bz(c, wa + 0.3, 30.6, 0.35, wb - 0.3, 31.4, -0.5, DARK, 0.6, 0, RUBBER, 0.1); bz(c, (wa + wb) / 2 - 1.1, 31.5, 0.6, (wa + wb) / 2 + 1.1, 32.1, 0.1, STEEL, 0.3, 0.9, METAL, 0.1); } }
      const zs = s * (W + 0.5), G = C.g; if (s > 0) G.quad([b, 18, zs], [a, 18, zs], [a, 36, zs], [b, 36, zs], 0xffffff); else G.quad([a, 18, zs], [b, 18, zs], [b, 36, zs], [a, 36, zs], 0xffffff);
      // sloupek mezi okny
      for (const [px, on] of [[a, true], [b, i === n - 1]]) if (on) bz(c, px - (px === b ? 1.3 : px === x0 ? 0 : 0.75), 17.6, 0.55, px + (px === x0 ? 1.3 : px === b ? 0 : 0.75), 36.2, -0.9, CREAM, 0.42, 0, PLAST, 0.35);
      // zaoblený přechod do stropu s plakáty
      const K = lv > 1 ? 7 : 4; for (let k = 0; k < K; k++) { const t0 = k / K * PI / 2, t1 = (k + 1) / K * PI / 2, P = (t) => [37 + 9 * Math.sin(t), W - 0.3 - 7.5 * (1 - Math.cos(t))], [ya, za] = P(t0), [yb, zb] = P(t1); smoothQuad(c, a, b, ya, s * za, yb, s * zb, s, CEIL); }
      if (st > 17) { const k = bay % 6, m = (a + b) / 2, hw = 5.2, yb = 38.6, yt = 44.4, za = s * (W - 0.75), zt = s * (W - 2.9), u = [(k % 3) / 3 + 0.004, 1 - (Math.floor(k / 3) + 1) * 0.25 + 0.004, (k % 3 + 1) / 3 - 0.004, 1 - Math.floor(k / 3) * 0.25 - 0.004]; if (s > 0) C.p.quad([m + hw, yb, za], [m - hw, yb, za], [m - hw, yt, zt], [m + hw, yt, zt], 0xffffff, 0.32, 0, PLAST, u); else C.p.quad([m - hw, yb, za], [m + hw, yb, za], [m + hw, yt, zt], [m - hw, yt, zt], 0xffffff, 0.32, 0, PLAST, u); }
    }
    for (let x = x0; x < x1; x += 14) occ.push([x, s > 0 ? W - 0.4 : -W - 2, Math.min(x1, x + 14), s > 0 ? W + 2 : -W + 0.4, 3.2, 0.6]);
  }
  function smoothQuad(c, a, b, ya, za, yb, zb, s, color) { if (s > 0) c.quad([b, ya, za], [a, ya, za], [a, yb, zb], [b, yb, zb], color, 0.55); else c.quad([a, ya, za], [b, ya, za], [b, yb, zb], [a, yb, zb], color, 0.55); }
  const clip = (x0, x1, side) => { let a = x0; for (const [p, r] of ARTS) { if (p >= x1 || r <= a) continue; if (p > a) wall(a, p, side); a = r; } if (a < x1) wall(a, x1, side); };
  clip(0, END, -1); { let x = 0; for (const d of DOORS) { clip(x, d, 1); x = d + DW; } clip(x, END, 1); }

  // ---------- strop: světelné pásy, vzduchotechnika, reproduktory
  const CARS = [[-2, ARTS[0][0]], [ARTS[0][1], ARTS[1][0]], [ARTS[1][1], END]];
  for (const [a, b] of CARS) for (let x = a; x < b - 0.1; x += 28) {
    const e = Math.min(b, x + 28), C = at((x + e) / 2), c = C.s, m = (x + e) / 2; c.quad([x, H, -15], [e, H, -15], [e, H, 15], [x, H, 15], CEIL, 0.6); c.box(x, H, -W - 1, e, H + 1, W + 1, 0xb9b9b4, 0.6, 0, PAINT, 0);
    c.box(x + 0.1, H - 0.55, -4.4, e - 0.1, H + 0.1, 4.4, 0xc4c5c0, 0.45, 0, PLAST, 0.25); for (let i = 0; i < (lv > 1 ? 7 : 4); i++) { const z = -3 + i * (6 / (lv > 1 ? 6 : 3)); c.box(x + 2, H - 0.62, z - 0.22, e - 2, H - 0.5, z + 0.22, 0x2c2f32, 0.8, 0, RUBBER, 0); }
    for (const z of [-8, 8]) { c.box(x + 0.6, H - 0.5, z - 1.7, e - 0.6, H + 0.1, z + 1.7, STEEL, 0.35, 0.6, METAL, 0.12); C.l.box(x + 1.2, H - 0.72, z - 1.2, e - 1.2, H - 0.4, z + 1.2, 0xffffff, 1, 0, 0, 0.12); }
    c.lathe([[0, 0], [1.1, 0], [1.25, 0.15], [1.25, 0.4]], m, H - 0.75, 0, 0x44484c, 0.6, 0.3, METAL, 16);
  }
  // ---------- podlaha
  { const g = new THREE.PlaneGeometry(END + 2, 2 * W + 2, 1, 1).rotateX(-PI / 2).translate((END - 2) / 2, 0, 0); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(12), 3)); o.floor = put(g, FL); }

  // ---------- kloub: rám, měch a točna
  for (const [a, b] of ARTS) {
    const c = at((a + b) / 2).s, N = 7, st = (b - a - 3) / N, sub = lv > 1 ? 6 : 4; occ.push([a, -W, b, -10, 2.5, 0.6], [a, 10, b, W, 2.5, 0.6]);
    for (const x of [a, b - 1.5]) { for (const s of [-1, 1]) { const u = x === a ? x - 0.12 : x + 1.3; c.box(u, 2, Math.min(s * 12, s * 20.5), u + 0.32, 15, Math.max(s * 12, s * 20.5), 0x6c7276, 0.42, 0, PAINT, 0.14); c.box(u, 17, Math.min(s * 12, s * 20.5), u + 0.32, 38, Math.max(s * 12, s * 20.5), 0x6c7276, 0.42, 0, PAINT, 0.14); c.box(x, 0, Math.min(s * 10, s * W), x + 1.5, H, Math.max(s * 10, s * W), 0x80868a, 0.4, 0, PAINT, 0.4); c.box(x - 0.12, 0, s * 10 - 0.35, x + 1.62, 41, s * 10 + 0.35, YEL, 0.35, 0, PAINT, 0.3); } c.box(x, 40.5, -10.4, x + 1.5, H, 10.4, 0x80868a, 0.4, 0, PAINT, 0.4); }
    // záhyby: obrys průchodu se opakuje a střídavě nadechuje
    const ring = (x, d) => { const r = 3, y1 = 41 + d, z1 = 10.15 + d, p = [[x, 0, -z1]]; for (let i = 0; i <= 5; i++) { const t = i / 5 * PI / 2; p.push([x, y1 - r + Math.sin(t) * r, -z1 + r - Math.cos(t) * r]); } for (let i = 0; i <= 5; i++) { const t = i / 5 * PI / 2; p.push([x, y1 - r + Math.cos(t) * r, z1 - r + Math.sin(t) * r]); } p.push([x, 0, z1]); return p; };
    const rs = []; for (let i = 0; i <= N * sub; i++) { const u = i / sub, f = Math.abs((u % 1) - 0.5) * 2; rs.push(ring(a + 1.5 + u * st, 1.5 * (1 - Math.pow(f, 3)) * 1.0)); }
    const m = rs[0].length, pos = rs.flat(2), ix = []; for (let i = 0; i < rs.length - 1; i++) for (let k = 0; k < m - 1; k++) { const A = i * m + k, B = A + 1, D = A + m, E = D + 1; ix.push(A, D, B, B, D, E); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    { const t = new V3().fromBufferAttribute(g.attributes.normal, Math.floor(rs.length / 2) * m + Math.floor(m * 0.05)), I = g.index.array; if (t.z < 0) { for (let i = 0; i < I.length; i += 3) { const q0 = I[i]; I[i] = I[i + 1]; I[i + 1] = q0; } g.computeVertexNormals(); } } c.add(g, 0x34383c, 0.72, 0, RUBBER);
    c.lathe([[9.75, 0.01], [9.7, 0.12], [9.2, 0.14], [0, 0.14]], (a + b) / 2, 0, 0, 0x8b9195, 0.38, 0.75, PLATE, 48); c.tube(Array.from({ length: 48 }, (_, i) => [(a + b) / 2 + Math.cos(i / 48 * 2 * PI) * 9.75, 0.06, Math.sin(i / 48 * 2 * PI) * 9.75]), 0.12, 0x1d1f21, 0.8, 0, RUBBER, { seg: 5, closed: true });
    for (const x of [a, b - 2.4]) c.box(x, 0, -10, x + 2.4, 0.12, 10, 0x9da2a5, 0.4, 0.8, PLATE, 0.03);
  }

  // ---------- zadní čelo a kabina řidiče
  { const c = at(0).s, G = at(0).g; c.box(-1, 0, -W, 0, 18, W, CREAM, 0.45, 0, PLAST, 0.3); c.box(-1, 36, -W, 0, H, W, CREAM, 0.45, 0, PLAST, 0.3); for (const z of [-W, -7.5, 6.5, W - 1]) c.box(-1, 18, z, 0, 36, z + 1, CREAM, 0.45, 0, PLAST, 0.3); G.quad([-0.5, 18, W], [-0.5, 18, -W], [-0.5, 36, -W], [-0.5, 36, W], 0xffffff); occ.push([-4, -W, 0, W, 2.5, 0.6]); }
  {
    const C = at(X1), c = C.s, x = X1, g = 0x4a5157; occ.push([x, -W, x + 4, W, 2.5, 0.65]);
    for (const [z0, z1] of [[-W, -7.2], [-7, 7], [7.2, W]]) { c.box(x, 0.2, z0, x + 1, 18, z1, g, 0.38, 0, PAINT, 0.3); c.box(x - 0.12, 1.4, z0 + 1, x + 0.3, 16.6, z1 - 1, 0x59626b, 0.4, 0, PAINT, 0.2); c.box(x, 37.6, z0, x + 1, H, z1, g, 0.38, 0, PAINT, 0.3); c.box(x + 0.1, 18, z0, x + 0.9, 37.8, z0 + 0.9, g, 0.38, 0, PAINT, 0.2); c.box(x + 0.1, 18, z1 - 0.9, x + 0.9, 37.8, z1, g, 0.38, 0, PAINT, 0.2); }
    c.tube([[x - 0.1, 17, 5.2], [x - 0.9, 17, 5.2], [x - 0.9, 21.5, 5.2], [x - 0.1, 21.5, 5.2]], 0.28, STEEL, 0.25, 0.95, METAL, { seg: 8 }); C.g.quad([x + 0.5, 18, -W], [x + 0.5, 18, W], [x + 0.5, 37.8, W], [x + 0.5, 37.8, -W], 0xffffff);
    c.box(x + 17, 0, -W, x + 18, 16, W, RED, 0.3, 0, PAINT, 0.2); C.g.quad([x + 17.5, 16, -W], [x + 17.5, 16, W], [x + 17.5, H, W], [x + 17.5, H, -W], 0xffffff); c.box(x + 12, 11, -18, x + 16.6, 17, 18, 0x24272b, 0.6, 0, RUBBER, 0.8); c.box(x + 11.8, 16.4, -9, x + 13, 21, 2, 0x191b1e, 0.35, 0, PLAST, 0.4);
    c.box(x + 4, 7.6, -5.4, x + 10.6, 10, 5.4, 0x2e3237, 0.85, 0, RUBBER, 0.7); c.box(x + 3.6, 10, -5, x + 5.2, 27, 5, 0x2e3237, 0.85, 0, RUBBER, 0.7); c.lathe([[2.6, 0], [1.1, 0.6], [1.1, 7.6]], x + 7, 0, 0, 0x22252a, 0.5, 0.4, METAL, 14);
    const z = 9.6, u = [0.004, 0.253, 0.62, 0.309]; C.p.quad([x - 0.08, 39.4, -z], [x - 0.08, 39.4, z], [x - 0.08, 42.6, z], [x - 0.08, 42.6, -z], 0xffffff, 0.4, 0, PLAST, u);
  }

  // ---------- madla a tyče
  for (const [a, b] of [[4, 146], [172, 314], [340, X1 - 4]]) for (const z of [-12, 12]) for (let x = a; x < b; x += 24) { const e = Math.min(b, x + 24), c = at((x + e) / 2).s; c.tube([[x, 40.25, z], [e, 40.25, z]], 0.38, YEL, 0.27, 0, PAINT, { seg: SEG }); c.tube([[x + 6, 40.3, z], [x + 6, H, z]], 0.2, STEEL, 0.3, 0.9, METAL, { seg: 6 }); c.lathe([[0.55, -0.5], [0.55, 0.5]], x + 6, 40.25, z, DARK, 0.5, 0, PLAST, 10, PI / 2); }
  o.poles.forEach((x, i) => { for (const z of [-12, 12]) {
    const C = at(x), c = C.s; c.tube([[x, 0.3, z], [x, 15, z], [x, 30, z], [x, H, z]], 0.45, YEL, 0.25, 0, PAINT, { seg: SEG }); c.lathe([[1.25, 0], [1.25, 0.12], [0.95, 0.3], [0.56, 0.42], [0.52, 1.1], [0.45, 1.15]], x, 0, z, STEEL, 0.28, 0.92, METAL, SEG + 4); c.lathe([[0.45, -1], [0.56, -0.9], [0.95, -0.2], [1.2, 0]], x, H, z, STEEL, 0.3, 0.9, METAL, SEG);
    for (let k = 0; k < 3; k++) c.lathe([[0, 0.17], [0.13, 0.16], [0.15, 0.1]], x + Math.cos(k * 2.09 + 0.5) * 0.98, 0.1, z + Math.sin(k * 2.09 + 0.5) * 0.98, 0x6b7074, 0.35, 0.9, METAL, 6); occ.push([x - 0.5, z - 0.5, x + 0.5, z + 0.5, 1.3, 0.6]);
    const s = Math.sign(z), door = DOORS.some((d) => x > d - 4 && x < d + DW + 4);
    if (z > 0 && door && i % 2) { // označovač jízdenek
      c.box(x - 1.9, 15.5, z - 1.5, x + 1.5, 22.5, z + 1.5, 0xd8730f, 0.35, 0, PLAST, 0.5); c.box(x - 2.05, 18.6, z - 1, x - 1.8, 21.6, z + 1, 0x14171a, 0.12, 0, PLAST, 0.05); C.e.box(x - 2.1, 19.2, z - 0.7, x - 2.02, 21, z + 0.7, 0x2f7fd0, 1, 0, 0, 0); c.box(x - 2.1, 16.4, z - 0.9, x - 1.7, 16.8, z + 0.9, 0x111, 0.5, 0, PLAST, 0.05);
    } else if (i % 3 === 1) { c.box(x - 0.75, 20, z - 0.72, x + 0.75, 23.4, z + 0.72, 0x2a2d31, 0.4, 0, PLAST, 0.35); c.add(new THREE.SphereGeometry(0.5, 12, 8).scale(0.45, 1, 1).translate(x - 0.72, 21.9, z), 0xc81e1e, 0.2, 0, PLAST); void s; }
  } });
  // závěsná poutka: kmitají všechna jedním vzorcem v grafice
  { const k = new Kit(), pts = []; k.box(-0.32, -4.6, -0.14, 0.32, 0.5, 0.14, 0x2a2d31, 0.75, 0, RUBBER, 0.08); k.lathe([[0.62, -0.5], [0.62, 0.5]], 0, 0, 0, 0x2a2d31, 0.6, 0, RUBBER, 10, PI / 2); for (const [cx, cy, s] of [[0.85, -7.3, -1], [0, -4.9, 1], [-0.85, -7.3, 3]]) for (let i = 0; i <= 3; i++) { const t = (s * PI / 2) * 0 + (s === -1 ? -PI / 2 + i / 3 * PI * 0.62 : s === 1 ? 0.35 + i / 3 * (PI - 0.7) : PI - PI * 0.12 + i / 3 * PI * 0.62); pts.push([0, cy + Math.sin(t) * 0.4, cx + Math.cos(t) * 0.4]); } k.tube(pts, 0.19, 0xe8e6de, 0.35, 0, PLAST, { seg: lv > 1 ? 8 : 5, closed: true });
    const g = k.build(), xs = []; for (const [a, b] of [[4, 146], [172, 314], [340, X1 - 4]]) for (const z of [-12, 12]) for (let x = a + 6; x < b; x += 9) xs.push([x + 2, z]); const im = own(new THREE.InstancedMesh(g, SW, xs.length)), M4 = new THREE.Matrix4(); xs.forEach(([x, z], i) => im.setMatrixAt(i, M4.makeTranslation(x, 40.2, z))); im.frustumCulled = false; im.receiveShadow = true; L.raw(im); trash.push(im); }

  // ================= sedačka: lisovaná skořepina s polštáři
  const PROF = [[8.35, 7.9], [7.7, 8.85], [5.4, 9.0], [3.1, 8.75], [1.75, 9.1], [1.05, 10.3], [0.8, 12.6], [0.62, 16], [0.5, 19.4], [0.42, 21.9]];
  const curve = new THREE.CatmullRomCurve3(PROF.map((p) => new V3(p[0], p[1], 0)));
  function shellRings(u0, u1, n, half, th, off, round, dish, m) {
    const out = []; for (let i = 0; i <= n; i++) { const e = 0.5 - 0.5 * Math.cos(PI * (i / n * 0.72 + 0.14 * (1 - Math.cos(PI * i / n)))), u = u0 + (u1 - u0) * e, P = curve.getPoint(u), t = curve.getTangent(u), nx = t.y, ny = -t.x; // líc míří dopředu a nahoru
      const c = Math.min(1, Math.min(e, 1 - e) / round), w = half * (0.62 + 0.38 * Math.sqrt(1 - (1 - c) * (1 - c))), h = th * (i === 0 || i === n ? 0.35 : 1), ring = [];
      for (let j = 0; j < m; j++) { const a = j / m * 2 * PI, ca = Math.cos(a), sa = Math.sin(a), z = Math.sign(ca) * Math.pow(Math.abs(ca), 0.35) * w, d = Math.sign(sa) * Math.pow(Math.abs(sa), 0.6) * h * 0.5 + off + dish * (z * z) / (half * half); ring.push([P.x - nx * -d, P.y - ny * -d, z]); } out.push(ring); } return out;
  }
  const nU = [14, 16, 26, 40][lv], nM = [12, 14, 20, 28][lv];
  const sign0 = (() => { const t = curve.getTangent(0.7); return t.y; })(); void sign0;
  // body skořepiny se spočítají jednou, na každé místo se jen posunou
  const proto = (() => { const k = new Kit(); k.loft(shellRings(0, 1, nU, 4.75, 0.5, 0, 0.16, 0.5, nM), SHELLRED, 0.3, 0, PLAST); const f = new Kit(); f.loft(shellRings(0.05, 0.4, Math.round(nU * 0.45), 3.95, 0.75, 0.42, 0.28, 0.45, nM), 0xffffff, 0.9); f.loft(shellRings(0.5, 0.95, Math.round(nU * 0.45), 3.95, 0.75, 0.42, 0.28, 0.45, nM), 0xffffff, 0.9); return { s: k.list, f: f.list }; })();
  const stamp = (kit, src, x, y, z) => { for (const e of src) { const p = new Float32Array(e.p.length); for (let i = 0; i < p.length; i += 3) { p[i] = e.p[i] + x; p[i + 1] = e.p[i + 1] + y; p[i + 2] = e.p[i + 2] + z; } kit.list.push({ ...e, p }); } };
  function seat(x, side) {
    const C = at(x + 4), c = C.s, z = side * 17, w = side; stamp(c, proto.s, x, 0, z); stamp(C.f, proto.f, x, 0, z);
    c.box(x + 3.1, 0.3, Math.min(w * 19.2, w * 20.8), x + 4.9, 8.2, Math.max(w * 19.2, w * 20.8), 0x7f868b, 0.35, 0.75, METAL, 0.35); c.box(x + 2.2, 0, Math.min(w * 18.4, w * 21.6), x + 5.8, 0.35, Math.max(w * 18.4, w * 21.6), 0x6f767b, 0.35, 0.85, METAL, 0.1);
    for (const dx of [2.7, 5.3]) for (const dz of [18.9, 21.1]) c.lathe([[0, 0.24], [0.2, 0.22], [0.24, 0.1]], x + dx, 0.3, w * dz, 0xa5aaae, 0.3, 0.95, METAL, 6);
    for (const dx of [2.6, 6.2]) c.tube([[x + dx, 7.95, w * 13], [x + dx, 7.95, w * 21.9]], 0.34, 0x6a7075, 0.35, 0.85, METAL, { seg: 7 }); c.tube([[x + 2.6, 7.95, w * 13.4], [x + 6.2, 7.95, w * 13.4]], 0.34, 0x6a7075, 0.35, 0.85, METAL, { seg: 7 });
    // madlo na rohu opěradla u uličky
    c.tube([[x + 0.4, 17.6, w * 12.5], [x + 0.2, 18.1, w * 11.85], [x + 0.2, 21.8, w * 11.85], [x + 0.25, 23, w * 12.5], [x + 0.3, 23.1, w * 14.6], [x + 0.4, 21.6, w * 15.1]], 0.3, YEL, 0.27, 0, PAINT, { seg: lv > 1 ? 9 : 6 });
    // rámeček a číslo sedadla na zádech
    c.box(x - 0.12, 12.2, z - 2.6, x + 0.5, 12.5, z + 2.6, 0x7c1216, 0.4, 0, PLAST, 0.08);
    occ.push([x + 0.4, z - 4.8, x + 8, z + 4.8, 4.2, 0.74], [x + 3, w > 0 ? 19 : -21, x + 5, w > 0 ? 21 : -19, 0.9, 0.5]);
  }

  // ================= dveře: dvě křídla, kreslí se všechna naráz
  const leafs = [], leafK = [0, 1].map((i) => {
    const k = new Kit(), w = DW / 2, a = -w / 2, b = w / 2, s = i ? -1 : 1; // s: kterým směrem je spára uprostřed
    k.box(a, 0.3, -0.32, b, 1.6, 0.32, 0x2b2f33, 0.6, 0, RUBBER, 0.1); k.box(a, 1.5, -0.3, b, 16.6, 0.3, RED, 0.27, 0, PAINT, 0.16); k.box(a + 0.9, 3, -0.42, b - 0.9, 15.2, 0.1, 0xa3161c, 0.3, 0, PAINT, 0.2); k.box(a, 36.4, -0.3, b, 38, 0.3, RED, 0.27, 0, PAINT, 0.16); for (const x of [a, b - 0.62]) k.box(x, 16.4, -0.3, x + 0.62, 36.6, 0.3, RED, 0.27, 0, PAINT, 0.14);
    k.tube(rr(a + 0.72, 16.9, b - 0.72, 36.1, 1.2, -0.05, 3), 0.27, DARK, 0.75, 0, RUBBER, { seg: 6, closed: true }); k.box(s > 0 ? b - 0.24 : a - 0.16, 0.4, -0.42, s > 0 ? b + 0.16 : a + 0.24, 37.8, 0.42, 0x17191b, 0.8, 0, RUBBER, 0.15);
    const hx = s > 0 ? a + 1.15 : b - 1.15; k.tube([[hx, 9.5, -0.3], [hx, 9.9, -1.1], [hx, 29.6, -1.1], [hx, 30, -0.3]], 0.3, YEL, 0.27, 0, PAINT, { seg: lv > 1 ? 9 : 6 }); if (!i) { k.lathe([[0, 0.3], [0.62, 0.26], [0.75, 0], [0.9, -0.05]], b - 1.5, 13.6, -0.5, 0x24272a, 0.4, 0, PLAST, 16, -PI / 2); k.lathe([[0, 0.34], [0.42, 0.3]], b - 1.5, 13.6, -0.52, 0x2fbf5a, 0.3, 0, PLAST, 14, -PI / 2); }
    const im = own(new THREE.InstancedMesh(k.build(), SH, DOORS.length)); im.frustumCulled = false; im.receiveShadow = true; L.raw(im); trash.push(im); return im;
  });
  const gG = new Kit(); gG.quad([DW / 4 - 0.5, 16.8, 0], [-DW / 4 + 0.5, 16.8, 0], [-DW / 4 + 0.5, 36.2, 0], [DW / 4 - 0.5, 36.2, 0], 0xffffff); const leafG = own(new THREE.InstancedMesh(gG.build(), GL, DOORS.length * 2)); leafG.frustumCulled = false; leafG.renderOrder = 2; L.raw(leafG); trash.push(leafG);
  DOORS.forEach((d) => {
    const C = at(d + DW / 2), c = C.s; c.box(d, 38, W - 1.4, d + DW, 40.6, W + 1, 0xb9bdbd, 0.4, 0, PLAST, 0.5); c.box(d, 40.5, W - 0.6, d + DW, H, W + 1, CREAM, 0.45, 0, PLAST, 0.2); for (let k = 0; k < 5; k++) { const t0 = k / 5 * PI / 2, t1 = (k + 1) / 5 * PI / 2, P = (t) => [40.4 + 5.6 * Math.sin(t), W - 0.6 - 7.2 * (1 - Math.cos(t))], [ya, za] = P(t0), [yb, zb] = P(t1); smoothQuad(c, d, d + DW, ya, za, yb, zb, 1, CEIL); }
    for (const x of [d - 0.1, d + DW - 0.5]) c.box(x, 0, W - 0.5, x + 0.6, 38.4, W + 1, 0x3a3e42, 0.5, 0.2, PAINT, 0.15); C.e.box(d + DW / 2 - 0.9, 38.7, W - 1.6, d + DW / 2 + 0.9, 39.5, W - 1.3, 0xd8331f, 1, 0, 0, 0.1);
    // práh: hliníkový rýhovaný plech a žlutý protiskluzový pás
    c.box(d, 0, W - 0.9, d + DW, 0.14, W + 1, 0xa9aeb1, 0.38, 0.85, PLATE, 0.03); c.box(d, 0, W - 3, d + DW, 0.07, W - 0.95, YEL, 0.62, 0, PLAST, 0.02); const n = lv > 1 ? 6 : 4; for (let i = 0; i < n; i++) { const z = W - 2.75 + i * (1.6 / (n - 1)); c.box(d + 0.3, 0.05, z - 0.06, d + DW - 0.3, 0.13, z + 0.06, 0xcf940c, 0.7, 0, RUBBER, 0.02); }
    for (const i of [0, 1]) { const l = new THREE.Object3D(); l.position.set(d + DW / 4 + i * DW / 2, 0, W + 0.5); leafs.push(l); }
    // samolepky na skle a na sloupku
    const u = (i, j) => [i * 0.125 + 0.003, 0.003 + j * 0.125, i * 0.125 + 0.122, 0.122 + j * 0.125]; C.p.quad([d - 0.5, 22, W - 0.62], [d - 3.1, 22, W - 0.62], [d - 3.1, 24.6, W - 0.62], [d - 0.5, 24.6, W - 0.62], 0xffffff, 0.35, 0, PLAST, u(Math.round(d / 48) % 4, 0));
    occ.push([d, W - 0.2, d + DW, W + 3, 2, 0.5]);
  });

  // ================= zavazadla v uličce
  function luggage(kind, x0, z0, x1, z1, h, color) {
    const c = at((x0 + x1) / 2).j, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dk = '#' + col.set(color).multiplyScalar(0.55).getHexString(), N = [14, 18, 28, 36][lv];
    // oblý pytel: kroužek v každé výšce, f(v) = [šířka, hloubka, posun]
    const body = (y0, y1, f, k, ro, color2 = color, kind2 = RUBBER) => { const r = []; for (let i = 0; i <= k; i++) { const v = i / k, [a, b, ox = 0, p = 0.55] = f(v), ring = []; for (let j = 0; j < N; j++) { const t = j / N * 2 * PI, ca = Math.cos(t), sa = Math.sin(t); ring.push([cx + ox + Math.sign(ca) * Math.pow(Math.abs(ca), p) * a, y0 + (y1 - y0) * v, cz + Math.sign(sa) * Math.pow(Math.abs(sa), p) * b]); } r.push(ring); } c.loft(r, color2, ro, 0, kind2); };
    const cap = (v, e) => Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (v - 1 + e) / e), 2))) * (v < 0.06 ? 0.9 + v * 1.6 : 1);
    occ.push([x0, z0, x1, z1, 1.6, 0.8]);
    if (kind === 'batoh') { // záda ke směru jízdy, kapsa a zipy dozadu ke kameře
      body(0, h, (v) => { const k = cap(v, 0.34), q = 1 + 0.03 * Math.sin(v * 17); return [w * 0.4 * k * q, d * 0.5 * (0.35 + 0.65 * k) * q, w * 0.08]; }, 18, 0.82); const px = x0 + w * 0.02;
      { const r = []; for (let i = 0; i <= 10; i++) { const v = i / 10, k = Math.sqrt(1 - Math.pow(Math.abs(v * 2 - 1), 4)) * 0.94 + 0.06, ring = []; for (let j = 0; j < N; j++) { const t = j / N * 2 * PI, ca = Math.cos(t), sa = Math.sin(t); ring.push([px + 0.75 + Math.sign(ca) * Math.pow(Math.abs(ca), 0.7) * 0.7 * k, h * 0.07 + h * 0.46 * v, cz + Math.sign(sa) * Math.pow(Math.abs(sa), 0.45) * d * 0.38 * k]); } r.push(ring); } c.loft(r, dk, 0.84, 0, RUBBER); }
      c.tube(Array.from({ length: 11 }, (_, i) => { const t = i / 10 * PI; return [px + 0.5 - Math.sin(t) * 0.05, h * 0.44 + Math.sin(t) * h * 0.055, cz + Math.cos(t) * d * 0.33]; }), 0.07, 0x15171a, 0.4, 0.3, METAL, { seg: 5 });
      c.tube(Array.from({ length: 15 }, (_, i) => { const t = i / 14 * PI; return [x0 + w * 0.13 + Math.sin(t) * w * 0.12, h * 0.6 + Math.sin(t) * h * 0.29, cz + Math.cos(t) * d * 0.43]; }), 0.08, 0x15171a, 0.4, 0.3, METAL, { seg: 5 }); c.box(x0 + w * 0.1, h * 0.52, cz + d * 0.43, x0 + w * 0.1 + 0.1, h * 0.6, cz + d * 0.43 + 0.18, STEEL, 0.25, 0.95, METAL, 0.03);
      c.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8 * PI; return [cx + w * 0.1, h * 0.96 + Math.sin(t) * 0.95, cz + Math.cos(t) * d * 0.2]; }), 0.17, dk, 0.85, 0, RUBBER, { seg: 7 });
      for (const s of [-1, 1]) { c.tube([[cx + w * 0.3, h * 0.88, cz + s * d * 0.24], [cx + w * 0.49, h * 0.74, cz + s * d * 0.28], [cx + w * 0.5, h * 0.45, cz + s * d * 0.32], [cx + w * 0.42, h * 0.14, cz + s * d * 0.38]], 0.2, dk, 0.88, 0, RUBBER, { seg: 6 }); c.box(cx - w * 0.16, h * 0.1, cz + s * d * 0.5 - 0.2, cx + w * 0.24, h * 0.4, cz + s * d * 0.5 + 0.2, dk, 0.9, 0, RUBBER, 0.18); }
      c.box(px + 0.0, h * 0.2, cz - d * 0.16, px + 0.1, h * 0.28, cz + d * 0.16, 0xd9dcdc, 0.25, 0.2, PLAST, 0.03);
    } else if (kind === 'kufr') { // skořepinový kufr na kolečkách
      const y0 = 0.9; c.round(x0 + 0.1, y0, z0 + 0.1, x1 - 0.1, h, z1 - 0.1, Math.min(w, d) * 0.24, color, 0.36, 0, PAINT, lv > 1 ? 7 : 4); const nr = 6; for (let i = 0; i < nr; i++) { const z = z0 + d * (0.17 + 0.66 * i / (nr - 1)); for (const x of [x0 + 0.14, x1 - 0.14]) c.round(x - 0.2, y0 + 1.1, z - 0.19, x + 0.2, h - 1.1, z + 0.19, 0.18, color, 0.34, 0, PAINT, 3); }
      const mx = cx; c.box(mx - 0.17, y0 - 0.03, z0 + 0.04, mx + 0.17, h + 0.06, z1 - 0.04, 0x17191c, 0.5, 0.2, METAL, 0.16); for (const x of [x0 + 0.8, x1 - 0.8]) for (const z of [z0 + 0.7, z1 - 0.7]) { c.lathe([[0, -0.2], [0.42, -0.2], [0.45, -0.1], [0.45, 0.1], [0.42, 0.2], [0, 0.2]], x, 0.45, z, 0x141517, 0.7, 0, RUBBER, 14, PI / 2); c.box(x - 0.25, 0.5, z - 0.32, x + 0.25, 1, z + 0.32, 0x2a2d31, 0.5, 0, PLAST, 0.08); }
      const ht = o.handle && o.handle.includes(x0) ? 3.2 : 0.9; for (const z of [cz - 0.9, cz + 0.9]) c.tube([[cx + w * 0.24, h - 0.3, z], [cx + w * 0.24, h + ht - 0.35, z]], 0.13, STEEL, 0.22, 0.95, METAL, { seg: 7 }); c.box(cx + w * 0.24 - 0.26, h + ht - 0.5, cz - 1.2, cx + w * 0.24 + 0.26, h + ht, cz + 1.2, 0x1b1d20, 0.6, 0, RUBBER, 0.18); c.tube([[x0 + 0.05, h * 0.5, cz - 0.9], [x0 - 0.28, h * 0.5, cz - 0.7], [x0 - 0.28, h * 0.5, cz + 0.7], [x0 + 0.05, h * 0.5, cz + 0.9]], 0.15, 0x1b1d20, 0.6, 0, RUBBER, { seg: 6 });
      c.box(x0 - 0.14, h * 0.73, z0 + d * 0.16, x0 + 0.1, h * 0.81, z0 + d * 0.34, 0xe8c53a, 0.5, 0, PLAST, 0.03);
    } else if (kind === 'nakup') { // papírová taška s pomeranči
      const t = 0.09; for (const [a, b, e, f] of [[x0, z0, x0 + t, z1], [x1 - t, z0, x1, z1], [x0, z0, x1, z0 + t], [x0, z1 - t, x1, z1]]) c.box(a, 0, b, e, h, f, 0xb98f5c, 0.9, 0, RUBBER, 0.02); c.box(x0, 0, z0, x1, h * 0.8, z1, 0x8a6840, 0.95, 0, RUBBER, 0.02); c.box(x0 - 0.03, h * 0.3, z0 + 0.9, x0 + 0.05, h * 0.62, z1 - 0.9, 0x3e7a45, 0.8, 0, RUBBER, 0.01);
      let s = 3; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647; for (const [dx, dz, y] of [[-0.9, -0.9, 0], [0.95, -0.8, 0.05], [-0.8, 0.95, 0.1], [0.9, 1, 0], [0.05, 0.1, 0.55]]) { const g = new THREE.SphereGeometry(0.93, N, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.012 * Math.sin(p.getX(i) * 19) * Math.sin(p.getZ(i) * 17); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.96, p.getZ(i) * k); } c.add(g.translate(cx + dx, h - 0.15 + y + rn() * 0.1, cz + dz), 0xe2700f, 0.42, 0, PLAST); c.lathe([[0, 0.05], [0.12, 0]], cx + dx, h + 0.72 + y, cz + dz, 0x4d6a22, 0.8, 0, PLAST, 6); }
      for (const x of [x0 + 0.05, x1 - 0.05]) c.tube(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * PI; return [x, h - 0.1 + Math.sin(a) * 1.6, cz + Math.cos(a) * 0.9]; }), 0.09, 0x9c7443, 0.95, 0, RUBBER, { seg: 5 });
    } else { // sportovní taška: válec položený podél uličky
      const r = []; for (let i = 0; i <= 18; i++) { const v = i / 18, e = Math.abs(v * 2 - 1), k = 0.5 + 0.5 * Math.sqrt(1 - Math.pow(e, 6)), ring = []; for (let j = 0; j < N; j++) { const t = j / N * 2 * PI, ca = Math.cos(t), sa = Math.sin(t); ring.push([cx + Math.sign(ca) * Math.pow(Math.abs(ca), 0.75) * w * 0.5 * k * (1 + 0.02 * Math.sin(v * 23)), h * 0.43 + Math.sign(sa) * Math.pow(Math.abs(sa), 0.72) * h * 0.43 * k, z0 + d * v]); } r.push(ring); } c.loft(r, color, 0.85, 0, RUBBER);
      for (const z of [cz - d * 0.22, cz + d * 0.22]) c.tube(Array.from({ length: 19 }, (_, i) => { const a = -0.3 + i / 18 * (PI + 0.6); return [cx + Math.cos(a) * w * 0.515, Math.max(0.2, h * 0.43 + Math.sin(a) * h * 0.45), z]; }), 0.2, dk, 0.9, 0, RUBBER, { seg: 5 });
      c.tube([[cx - 0.02, h * 0.875, z0 + d * 0.1], [cx, h * 0.89, cz], [cx, h * 0.875, z1 - d * 0.1]], 0.1, 0x14161a, 0.4, 0.4, METAL, { seg: 5 }); c.tube(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * PI; return [cx - 0.3 + Math.sin(a) * 0.3, h * 0.84 + Math.sin(a) * h * 0.2, cz + Math.cos(a) * d * 0.22]; }), 0.2, dk, 0.9, 0, RUBBER, { seg: 7 }); c.box(x0 + w * 0.01, h * 0.24, cz - 0.9, x0 + w * 0.03 + 0.1, h * 0.56, cz + 0.9, dk, 0.8, 0, RUBBER, 0.04); c.box(x0, h * 0.36, cz - 0.55, x0 + 0.14, h * 0.44, cz + 0.55, 0xe6e6e0, 0.4, 0, PLAST, 0.02);
    }
  }

  // ================= pohyblivé drobnosti
  const single = (k) => { const m = own(new THREE.Mesh(k.build(), SH)); m.castShadow = m.receiveShadow = true; const g = new THREE.Group(); g.add(m); return g; };
  function bottle() {
    const k = new Kit(), n = [12, 16, 24, 32][lv]; const pr = [[0, -2.1], [0.75, -2.15], [0.98, -1.95], [1, -1.6], [0.95, -1.45], [1, -1.3], [1, 0.9], [0.97, 1.4], [0.78, 2], [0.5, 2.6], [0.41, 2.95], [0.41, 3.2]]; k.lathe(pr, 0, 0, 0, 0x1f7a45, 0.07, 0, PAINT, n, PI / 2); k.lathe([[1.015, -0.75], [1.025, -0.72], [1.025, 0.82], [1.015, 0.85]], 0, 0, 0, 0xe9e7de, 0.4, 0, PLAST, n, PI / 2); k.lathe([[1.03, -0.2], [1.03, 0.25]], 0, 0, 0, 0xb9242a, 0.35, 0, PLAST, n, PI / 2); k.lathe([[0.48, 3.1], [0.5, 3.15], [0.5, 3.55], [0.45, 3.62], [0, 3.62]], 0, 0, 0, 0xe8e6de, 0.4, 0, PLAST, n, PI / 2); return single(k);
  }
  function handbag() {
    const k = new Kit(), N = [14, 18, 28, 36][lv], r = []; for (let i = 0; i <= 12; i++) { const v = i / 12, a = 1.7 * (1 - v * 0.14) * (v < 0.1 ? 0.92 + v * 0.8 : 1), b = 1.1 * (1 - v * 0.5) * (v < 0.1 ? 0.85 + v * 1.5 : 1), ring = []; for (let j = 0; j < N; j++) { const t = j / N * 2 * PI, ca = Math.cos(t), sa = Math.sin(t); ring.push([Math.sign(ca) * Math.pow(Math.abs(ca), 0.4) * a, -1.5 + 2.9 * v, Math.sign(sa) * Math.pow(Math.abs(sa), 0.55) * b]); } r.push(ring); } k.loft(r, 0x5d2a63, 0.42, 0, RUBBER);
    for (const s of [-1, 1]) { k.box(-1.3, -0.1, s > 0 ? 0.55 : -0.98, 1.3, 1.35, s > 0 ? 0.98 : -0.55, 0x4d2053, 0.4, 0, RUBBER, 0.2); k.box(-0.32, -0.25, s > 0 ? 0.94 : -1.08, 0.32, 0.25, s > 0 ? 1.08 : -0.94, 0xd6a83a, 0.22, 0.95, METAL, 0.06); k.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * PI; return [Math.cos(a) * 0.95, 1.2 + Math.sin(a) * 1.65, s * 0.45]; }), 0.14, 0x47204c, 0.5, 0, RUBBER, { seg: 7 }); for (const x of [-0.95, 0.95]) k.lathe([[0.1, -0.06], [0.22, 0], [0.1, 0.06]], x, 1.15, s * 0.56, 0xd6a83a, 0.22, 0.95, METAL, 8, PI / 2); } return single(k);
  }
  // drobky: hra hýbe prázdnými body, kreslí se všechny naráz
  const crumbs = []; const crumb = () => { const d = new THREE.Object3D(); d.userData.s = 0.85 + ((crumbs.length * 0.618) % 1) * 0.4; d.userData.r = crumbs.length * 1.7; crumbs.push(d); return d; };
  let crumbMesh = null, blobs = null; const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E = new THREE.Euler(), A3 = new V3(), B3 = new V3(), F = {};
  function makeCrumbs() {
    const g = new THREE.IcosahedronGeometry(0.34, [1, 1, 2, 3][lv]), p = g.attributes.position, c = new Float32Array(p.count * 3), v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 13 + 1) * Math.sin(v.y * 15 + 2) * Math.sin(v.z * 14 + 0.5), n2 = Math.sin(v.x * 31) * Math.sin(v.y * 29 + 1) * Math.sin(v.z * 33), crust = THREE.MathUtils.smoothstep(v.y * 2.4 + v.x + n * 0.3, 0.25, 0.5); v.multiplyScalar(1 + n * 0.2 + n2 * 0.07 * (1 - crust)); if (v.y < -0.2) v.y = -0.2; p.setXYZ(i, v.x * 1.12, v.y * 0.92, v.z); col.set(0xf0d9a4).lerp(new THREE.Color(0xa8612a), crust).multiplyScalar(0.92 + n2 * 0.35); c.set([col.r, col.g, col.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); weld(g); const m = made({ vertexColors: true, roughness: 0.85, emissive: 0x6b4a1c, emissiveIntensity: 0.35, envMap: envRt.texture }); m.userData.hdInfo = { own: true }; mats.push(m);
    crumbMesh = own(new THREE.InstancedMesh(g, m, crumbs.length)); crumbMesh.frustumCulled = false; crumbMesh.castShadow = lv > 1; crumbMesh.receiveShadow = true; L.raw(crumbMesh); trash.push(crumbMesh);
  }
  const feet = [];   // kdo stojí nebo sedí na podlaze: [postava]
  function makeBlobs() {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, vertexShader: 'varying vec2 vU; varying float vA; void main() { vU = uv * 2.0 - 1.0; vA = instanceColor.r; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }'.replace('varying vec2', 'attribute vec3 instanceColor; varying vec2'), fragmentShader: SST + 'varying vec2 vU; varying float vA; void main() { float r = length(vU), a = sst(1.0, 0.3, r); gl_FragColor = vec4(0.01, 0.012, 0.015, a * vA); }' });
    blobs = own(new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), m, 80)); blobs.geometry.setAttribute('instanceColor', new THREE.InstancedBufferAttribute(new Float32Array(240), 3)); blobs.frustumCulled = false; blobs.count = 0; blobs.renderOrder = 1; blobs.userData.hdNoMirror = true; L.raw(blobs); trash.push(blobs, m);
  }

  // ================= zbytek se slepí najednou, až world3.js všechno rozestaví
  let G0 = null;
  function finish(people) {
    U.tAo.value = bakeFloor(occ, DOORS.map((d) => d + DW / 2)); trash.push(U.tAo.value); feet.push(...people); makeCrumbs(); makeBlobs();
    for (const C of chunk) for (const [k, m, cast] of [['s', SH], ['f', FA], ['j', SH, true], ['p', PR], ['g', GL], ['l', LAMP], ['e', GLOW]]) { if (!C[k].list.length) continue; const q0 = put(C[k].build(), m, !!cast); if (k === 'g') { q0.renderOrder = 2; q0.receiveShadow = false; } if (k === 'l' || k === 'e') q0.receiveShadow = false; }
    actor((dt, t, G) => { G0 = G; frame(G); }, null); if (ultra) { loadPhotos(); mirror(); }
    o.floor.geometry.addEventListener('dispose', free); R.domElement.addEventListener('webglcontextrestored', again);
  }
  const lit = new WeakSet();
  function frame(G) {
    G.hdGround = -8;   // ulice je pod úrovní podlahy; jinak by terén zakryl vozovku i nástupiště
    U.uLean.value = lean; U.uWet.value = shared.uHdWet.value.x; // suché počasí: podlaha bez mokra
    let n = 0; for (const d of crumbs) { if (d.parent) { const s = d.userData.s; M4.compose(d.position, Q4.setFromEuler(E.set(0, d.rotation.y + d.userData.r, 0)), A3.set(s, s, s)); } else M4.makeScale(0, 0, 0); crumbMesh.setMatrixAt(n++, M4); } crumbMesh.instanceMatrix.needsUpdate = true;
    leafs.forEach((l, i) => { M4.makeTranslation(l.position.x, 0, l.position.z); leafK[i % 2].setMatrixAt(i >> 1, M4); leafG.setMatrixAt(i, M4); }); leafK[0].instanceMatrix.needsUpdate = leafK[1].instanceMatrix.needsUpdate = leafG.instanceMatrix.needsUpdate = true;
    // stín pod chodidly; zvednutá noha ho zesvětlí
    let k = 0; const ca = blobs.geometry.attributes.instanceColor, all = G.hdPax ? feet.concat(G.hdPax.list.map((w) => w.p)) : feet; for (const p of all) { if (!p.m || k > 78) continue; for (const s of ['L', 'R']) { p.foot(s, F); const ax = F.a[0], az = F.a[2], tx = F.t[0], tz = F.t[2], y = Math.max(0, Math.min(F.a[1] - p.h * 0.045, F.t[1])); E.set(0, -Math.atan2(tz - az, tx - ax), 0); const g = 1 + y * 0.25; M4.compose(A3.set((ax + tx) / 2 + (tx - ax) * 0.12, 0.05, (az + tz) / 2), Q4.setFromEuler(E), B3.set(p.h * 0.125 * g, 1, p.h * 0.078 * g)); blobs.setMatrixAt(k, M4); ca.setX(k, 0.8 / (1 + y * 1.1)); k++; } } blobs.count = k; blobs.instanceMatrix.needsUpdate = ca.needsUpdate = true;
    // lidé a křeček dostanou stejné vnitřní světlo jako vůz
    const root = blobs.parent; if (root) for (const c of root.children) { const P = c.userData.hdPerson; if ((P && P.mesh || c === G.mesh) && !lit.has(c)) { lit.add(c); c.traverse((q0) => { if (q0.isMesh) for (const m of [].concat(q0.material)) if (m.isMeshStandardMaterial && !m.envMap) { m.envMap = envRt.texture; m.envMapIntensity = P ? 1.05 : 1.1; m.userData.l3 = true; mats.push(m); } }); } }
  }

  // ---------- Ultra: fotografické povrchy a zrcadlení podlahy
  const wait = () => new Promise((q0) => setTimeout(q0, 0));
  async function loadPhotos() {
    const NN = 1024, img = (n) => new THREE.ImageLoader().loadAsync(`${TEX}${n}.webp${TAG}`);
    try {
      const list = await Promise.all(['podlaha', 'latka', 'lak', 'plast', 'plech'].map(img)); if (dead) return;
      // soubor má čtyři čtverce: sklon do stran, sklon nahoru, světlost a drsnost; tady se složí do jedné textury
      const c = document.createElement('canvas'); c.width = c.height = NN * 2; const g = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(NN * NN * 4 * list.length);
      for (let k = 0; k < list.length; k++) { g.drawImage(list[k], 0, 0); const d = new Uint32Array(g.getImageData(0, 0, NN * 2, NN * 2).data.buffer), o32 = k * NN * NN; for (let y = 0; y < NN; y++) { const a = y * NN * 2, b = (y + NN) * NN * 2, e = (o32 + (NN - 1 - y) * NN) * 4; for (let x = 0; x < NN; x++) { const i = e + x * 4; out[i] = d[a + x] & 255; out[i + 1] = d[a + NN + x] & 255; out[i + 2] = d[b + x] & 255; out[i + 3] = d[b + NN + x] & 255; } } await wait(); if (dead) return; }
      const t = new THREE.DataArrayTexture(out, NN, NN, list.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; trash.push(t);
      const u = { tPh: { value: t } }; for (const m of [FL, FA, SH, PR, SW]) { m.userData.ph = u; m.defines.PHOTO = 1; m.needsUpdate = true; } photo.ok = 1;
    } catch (e) { console.warn('povrchy tramvaje se nenačetly, zůstává základní vzhled', e.message || e.type || ''); }
  }
  // starý kufr na nástupišti v závěrečné scéně, jen Ultra
  async function suitcase(parent, x, y, z, yaw) {
    if (!ultra) return;
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), tl = new THREE.TextureLoader(), tx = (n) => tl.loadAsync(`${TEX}kufr_${n}.webp${TAG}`);
      const [g, d, n, a] = await Promise.all([new GLTFLoader().loadAsync(`${TEX}kufr.glb${TAG}`), tx('d'), tx('n'), tx('a')]); for (const t of [d, n, a]) { t.flipY = false; t.anisotropy = 8; trash.push(t); } d.colorSpace = THREE.SRGBColorSpace; if (dead) { [d, n, a].forEach((t) => t.dispose()); return; }
      let geo = null; g.scene.traverse((q0) => { if (q0.isMesh) geo = q0.geometry; }); const m = made({ map: d, normalMap: n, roughnessMap: a, metalnessMap: a, aoMap: a, roughness: 1, metalness: 1 }); m.userData.hdInfo = { own: true }; mats.push(m);
      const k = own(new THREE.Mesh(geo, m)); k.scale.setScalar(1 / 0.049); k.position.set(x, y, z); k.rotation.y = yaw; k.castShadow = k.receiveShadow = true; parent.add(k);
      const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SST + 'varying vec2 vU; void main() { vec2 d = max(abs(vU) - vec2(0.7, 0.45), 0.0) / vec2(0.3, 0.55); float a = sst(1.0, 0.0, length(d)); gl_FragColor = vec4(0.01, 0.012, 0.015, a * 0.8); }' }); trash.push(sm);
      const sh = own(new THREE.Mesh(new THREE.PlaneGeometry(18, 9).rotateX(-PI / 2), sm)); sh.position.set(x, y + 0.13, z); sh.rotation.y = yaw; sh.renderOrder = 1; parent.add(sh); photo.kufr = 1;
    } catch (e) { console.warn('kufr na nástupišti se nenačetl', e.message || e.type || ''); }
  }
  let rt = null;
  function mirror() {
    const cam = new THREE.PerspectiveCamera(), S = new V2(), dir = new V3(), f = o.floor; let busy = false;
    f.onBeforeRender = (r, scene, camera) => {
      if (busy || !camera.isPerspectiveCamera || camera === cam) return; const e = camera.matrixWorld.elements; if (e[13] < 0.05) return;
      r.getDrawingBufferSize(S); const w = Math.round(S.x * 0.6), h = Math.round(S.y * 0.6); if (!rt || rt.width !== w || rt.height !== h) { if (rt) rt.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 2 }); }
      cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = camera.near; cam.far = camera.far; cam.position.set(e[12], -e[13], e[14]); dir.set(-e[8], e[9], -e[10]); cam.up.set(e[4], -e[5], e[6]); cam.lookAt(e[12] + dir.x, -e[13] + dir.y, e[14] + dir.z); cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      U.uRefM.value.multiplyMatrices(camera.projectionMatrix, cam.matrixWorldInverse);
      busy = true; U.uRefOn.value = 0; U.tRef.value = null; f.visible = blobs.visible = false; const old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, tm = r.toneMapping, sc = r.getScissorTest(); r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.setScissorTest(false);
      r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(old); r.setScissorTest(sc); r.shadowMap.autoUpdate = sh; r.toneMapping = tm; f.visible = blobs.visible = true; busy = false; U.tRef.value = rt.texture; U.uRefOn.value = 1;
    };
  }
  // grafika se ztratila a vrátila: vnitřní světlo se musí spočítat znovu
  function again() { if (dead) return; const old = envRt.texture; envRt = bakeEnv(R); for (const m of mats) if (m.envMap === old) { m.envMap = envRt.texture; m.needsUpdate = true; } }
  function free() { if (dead) return; dead = true; R.domElement.removeEventListener('webglcontextrestored', again); envRt.dispose(); if (rt) rt.dispose(); for (const t of trash) if (t.dispose) t.dispose(); for (const m of mats) if (!m.userData.l3) m.dispose(); LAMP.dispose(); GLOW.dispose(); U.tRef.value = null; }

  return { keep: (m) => mats.push(m), seat, luggage, bottle, handbag, crumb, finish, suitcase, glass: GL, leaf: (i) => leafs[i], set lean(v) { lean = v; }, info: () => ({ photo: photo.ok || 0, kufr: photo.kufr || 0, mirror: !!rt, dead }), Kit, SHELL: SH };
}

// hladké normály i u tvaru, který nemá společné vrcholy
function weld(g) {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, M = new Map(), K = (i) => [0, 1, 2].map((k) => Math.round(p.array[i * 3 + k] * 500)).join(); for (let i = 0; i < p.count; i++) { const k = K(i), e = M.get(k) || [0, 0, 0]; for (let j = 0; j < 3; j++) e[j] += n.array[i * 3 + j]; M.set(k, e); }
  for (let i = 0; i < p.count; i++) { const e = M.get(K(i)), l = Math.hypot(...e) || 1; n.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); }
}
// ================= sklo: slabý odraz vnitřku, kapky deště a šmouhy od prstů
function glass(envRt, lv) {
  const m = new THREE.MeshStandardMaterial({ color: 0x0c1012, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0, depthWrite: false, side: THREE.DoubleSide, envMap: envRt.texture, envMapIntensity: 1 }); m.userData.hdInfo = { own: true };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + SST).replace('#include <opaque_fragment>', `
      { vec3 w = cameraPosition + vHdFogDir; vec2 p = vec2(w.x + w.z * step(21.0, -abs(w.z) + 43.0) * 0.0 + (abs(w.z) < 21.0 ? w.z : 0.0), w.y); float nv = abs(dot(normal, normalize(vViewPosition))), fr = 0.04 + 0.96 * pow(1.0 - nv, 5.0); float rain = uHdWet.z;
        vec4 mc = texture2D(uHdMac, p * 0.05), m2 = texture2D(uHdMac, p * 0.011 + 0.4); float sm = sst(0.5, 0.75, mc.r) * 0.05 + sst(23.0, 18.0, p.y) * 0.09 * mc.g + sst(0.55, 0.7, m2.g) * 0.04;
        vec3 c = reflectedLight.indirectSpecular * 1.3 + vec3(0.55, 0.6, 0.64) * sm; float a = clamp(0.05 + fr * 0.55 + sm, 0.0, 0.85);
        if (rain > 0.0) for (int k = 0; k < ${lv > 1 ? 3 : 2}; k++) { float s = k == 0 ? 0.95 : k == 1 ? 1.9 : 3.6; vec2 u = p * s + float(k) * 7.7, i = floor(u); vec3 h = fract(sin(vec3(dot(i, vec2(12.99, 78.23)), dot(i, vec2(39.35, 11.14)), dot(i, vec2(73.16, 52.24)))) * 43758.55); vec2 q = fract(u) - 0.3 - h.xy * 0.4; q.y *= 0.8 + 0.2 * h.z; q.x += sin(q.y * 9.0 + h.x * 6.0) * 0.03; float r = (0.05 + 0.17 * h.z * h.z) * step(0.35, h.x + 0.2 * float(k)), l = length(q), d = sst(r, r * 0.72, l); if (d > 0.0) { vec2 n = q / max(r, 0.01); float rim = sst(0.55, 1.0, length(n)), up = n.y; vec3 dc = mix(vec3(0.62, 0.68, 0.74), vec3(0.16, 0.18, 0.2), sst(-0.5, 0.8, up)) * (1.0 - rim * 0.45); dc += vec3(1.6) * sst(0.3, 0.12, length(n - vec2(-0.3, 0.42))); float da = d * (0.34 + rim * 0.3); c = mix(c, dc, da); a = max(a, da * 0.9); } }
        // stružky stékají a strhávají se dozadu
        if (rain > 0.0) { float cl = floor(p.x * 0.42), k = fract(sin(cl * 91.7) * 4375.5), y = fract(p.y * 0.05 + uHdT0 * (0.05 + k * 0.1) + k * 7.0), x = abs(fract(p.x * 0.42) - 0.5 + sin(p.y * 0.9 + k * 9.0) * 0.09 + sin(p.y * 2.3) * 0.03), ru = step(0.5, k) * sst(0.05, 0.02, x) * sst(1.0, 0.25, y) * sst(0.0, 0.02, y); c = mix(c, vec3(0.66, 0.72, 0.78), ru * 0.5); a = max(a, ru * 0.34); }
        outgoingLight = c / max(a, 0.08) * min(1.0, a * 2.2 + 0.25); diffuseColor.a = a; }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'l3-sklo' + (lv > 1); return m;
}
// ================= potah: drobný geometrický vzor, jaký mívají tramvaje
function pattern(trash) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#6d1a22'; g.fillRect(0, 0, 256, 256); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = (x * 3 + y * 5) % 8, X = x * 32 + (y % 2) * 16, d = (fn) => { fn(X); if (X + 32 > 256) fn(X - 256); }; if (k === 0) { g.fillStyle = '#d8a028'; d((q) => g.fillRect(q + 11, y * 32 + 11, 9, 9)); } else if (k === 3) { g.fillStyle = '#29365c'; d((q) => g.fillRect(q + 6, y * 32 + 8, 18, 14)); } else if (k === 5) { g.fillStyle = '#8f2a31'; d((q) => g.fillRect(q + 4, y * 32 + 4, 22, 22)); } else if (k === 6) { g.fillStyle = '#3c4f7d'; d((q) => g.fillRect(q + 12, y * 32 + 4, 5, 22)); } else { g.fillStyle = r() > 0.5 ? '#55131a' : '#7c2129'; d((q) => g.fillRect(q + 9, y * 32 + 12, 14, 6)); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; trash.push(t); return t;
}
// ================= tisk: plakáty, schéma linky, cedule a samolepky na jednom archu
function atlas(trash, lv) {
  const S = lv > 1 ? 1536 : 768, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / 1536; g.scale(k, k); g.fillStyle = '#e9e6dd'; g.fillRect(0, 0, 1536, 1536); const F = (s, w = 700) => { g.font = `${w} ${s}px "Avenir Next", "Trebuchet MS", sans-serif`; }, T = (t, x, y, s, f, a = 'center', w) => { F(s, w); g.fillStyle = f; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(t, x, y); }, circle = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const P = (i, bg, fn) => { const x = (i % 3) * 512, y = Math.floor(i / 3) * 384; g.save(); g.beginPath(); g.rect(x, y, 512, 384); g.clip(); g.translate(x, y); g.fillStyle = bg; g.fillRect(0, 0, 512, 384); fn(); g.strokeStyle = '#9a9d9e'; g.lineWidth = 10; g.strokeRect(0, 0, 512, 384); g.restore(); };
  P(0, '#f3f1ea', () => { T('Linka k metru', 256, 62, 40, '#1f2a44'); g.fillStyle = '#b0191f'; g.fillRect(50, 186, 412, 12); ['Poděbradská', 'Freyova', 'Vysočanská'].forEach((n, i) => { const x = 62 + i * 194; circle(x, 192, 20, '#b0191f'); circle(x, 192, 11, '#fff'); T(n, [66, 256, 440][i], 246, 29, '#1f2a44', ['left', 'center', 'right'][i]); }); for (const x of [126, 190, 320, 384]) circle(x, 192, 8, '#fff'); T('Dobu jízdy najdete na zastávce', 256, 322, 24, '#5b6270', 'center', 500); });
  P(1, '#16324f', () => { for (let i = 0; i < 40; i++) circle((i * 97) % 512, (i * 61) % 384, 2 + i % 3, 'rgba(255,255,255,.8)'); g.fillStyle = '#2d7a4b'; for (const [y, w] of [[90, 60], [140, 86], [196, 112]]) { g.beginPath(); g.moveTo(130, y - 46); g.lineTo(130 - w, y + 50); g.lineTo(130 + w, y + 50); g.fill(); } g.fillStyle = '#6b452a'; g.fillRect(116, 246, 28, 40); [[130, 46], [100, 126], [164, 130], [84, 194], [140, 186], [186, 218]].forEach(([x, y], i) => circle(x, y, 9, ['#f6c445', '#d8393f', '#f6c445', '#d8393f', '#e8e6de', '#f6c445'][i])); T('Vánoční', 360, 120, 58, '#fff'); T('trhy', 360, 186, 58, '#f6c445'); T('každý den do osmi', 360, 260, 26, '#dfe8f2', 'center', 500); });
  P(2, '#f6d37a', () => { circle(150, 210, 92, '#c98f4e'); circle(84, 128, 30, '#c98f4e'); circle(216, 128, 30, '#c98f4e'); circle(150, 244, 56, '#fdf6e8'); circle(118, 190, 12, '#1d1a18'); circle(182, 190, 12, '#1d1a18'); circle(150, 218, 9, '#d9788a'); T('Neviděli jste', 372, 118, 38, '#5a3313'); T('křečka?', 372, 172, 52, '#b0191f'); T('Dívejte se pod nohy', 372, 250, 22, '#5a3313', 'center', 600); });
  P(3, '#2f6b57', () => { for (let i = 0; i < 7; i++) { g.fillStyle = ['#e9dfc7', '#d98b3a', '#b7c7d9', '#e9dfc7', '#c6494b', '#e7c65a', '#b7c7d9'][i]; g.fillRect(56 + i * 32, 120 + (i % 3) * 14, 26, 180 - (i % 3) * 14); } g.fillStyle = '#1c4437'; g.fillRect(40, 300, 250, 14); T('Kniha', 400, 140, 52, '#fff'); T('na cestu', 400, 200, 40, '#f3dfa6'); T('v každé knihovně', 400, 264, 22, '#dcebe4', 'center', 500); });
  P(4, '#f4f3ef', () => { T('Pusťte sednout', 256, 74, 46, '#1f2a44'); for (const [x, f] of [[120, '#1c6fb5'], [256, '#1c6fb5'], [392, '#1c6fb5']]) { g.fillStyle = f; g.fillRect(x - 56, 130, 112, 150); circle(x, 166, 17, '#fff'); g.fillStyle = '#fff'; g.fillRect(x - 15, 188, 30, 66); } g.fillRect(146, 200, 8, 58); circle(270, 220, 18, '#fff'); circle(414, 214, 13, '#fff'); T('Děkujeme', 256, 326, 30, '#5b6270', 'center', 600); });
  P(5, '#c9dfe8', () => { g.fillStyle = '#7fae5b'; g.fillRect(0, 250, 512, 134); for (const [x, y, r] of [[90, 210, 62], [170, 190, 74], [420, 210, 70]]) { g.fillStyle = '#6b4a2f'; g.fillRect(x - 7, y, 14, 90); circle(x, y, r, '#4f8a47'); } circle(300, 70, 34, '#f7dc7a'); T('V neděli do parku', 256, 334, 42, '#fff'); });
  // 3. pruh: cedule u řidiče, 4. pruh: samolepky 192 x 192
  g.fillStyle = '#4a5157'; g.fillRect(0, 1060, 960, 92); T('Za jízdy nemluvte s řidičem', 480, 1107, 52, '#f2f1ec');
  [[0, () => { circle(96, 96, 84, '#fff'); g.strokeStyle = '#c81e1e'; g.lineWidth = 16; g.beginPath(); g.arc(96, 96, 76, 0, 7); g.moveTo(42, 42); g.lineTo(150, 150); g.stroke(); g.fillStyle = '#22262b'; circle(84, 58, 14, '#22262b'); g.fillRect(74, 74, 20, 62); g.fillRect(120, 36, 8, 118); }], [1, () => { g.fillStyle = '#1c6fb5'; g.fillRect(8, 8, 176, 176); circle(74, 54, 15, '#fff'); g.fillStyle = '#fff'; g.fillRect(62, 74, 24, 70); g.beginPath(); g.arc(128, 112, 32, 0, PI); g.fill(); circle(110, 154, 10, '#fff'); circle(146, 154, 10, '#fff'); }], [2, () => { g.fillStyle = '#f2c11d'; g.beginPath(); g.moveTo(96, 14); g.lineTo(184, 176); g.lineTo(8, 176); g.fill(); T('!', 96, 124, 96, '#22262b'); }], [3, () => { g.fillStyle = '#22262b'; g.fillRect(8, 40, 176, 112); circle(84, 96, 36, '#f4f3ef'); circle(84, 96, 20, '#22262b'); g.fillStyle = '#f4f3ef'; g.fillRect(132, 74, 34, 44); }]].forEach(([i, f]) => { g.save(); g.translate(i * 192, 1536 - 192); f(); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; trash.push(t); return t;
}

// ================= svět za okny
export function street(L, o) {
  const { rnd, pick, out, SPAN, BACK } = o, lv = { low: 0, med: 1, high: 2, ultra: 3 }[qualityName()], K = new Kit();
  const M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }); M.userData.hdInfo = { own: true }; o.keep(M);
  const win = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#34404c'; g.fillRect(14, 14, 36, 36); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.userData.kind = 'win'; return t; })();
  const HOUSES = [0xcfc3ad, 0xbfb8ab, 0xc9b2ae, 0xb4bcc2, 0xc08a52, 0x9c4a40, 0xbdc3ae];
  const skip = (m) => { m.userData.hdSkip = true; return m; };
  function house(w, h, side) {
    const g = new THREE.Group(), rows = Math.max(2, Math.round(h / 14)), cols = Math.max(2, Math.round(w / 12)), geo = new THREE.BoxGeometry(w, h, 46), mat = new THREE.MeshStandardMaterial({ color: pick(HOUSES), roughness: 0.9, map: win.clone() }); mat.map.userData.kind = 'win'; mat.map.needsUpdate = true;
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) { const f = i >> 2; if (f === 2 || f === 3) continue; uv.setXY(i, uv.getX(i) * (f < 2 ? 4 : cols) / 4, uv.getY(i) * rows / 4); } const b = new THREE.Mesh(geo, mat); b.position.y = h / 2; g.add(b);
    const z = -side * 23, a = Math.min(z, z - side * 1), c = Math.max(z, z - side * 1); K.box(-w / 2 - 0.6, h - 0.8, -23.6, w / 2 + 0.6, h + 1.6, 23.6, 0x8d8f8e, 0.9); K.box(-w / 2, 0, a, w / 2, 3, c, 0x77736c, 0.9); const cw = w / cols, ch = h / rows;
    for (let i = 0; i < cols; i++) for (let r = 1; r < rows; r++) { if (i % 3 === 1 && w > 34) { const x = -w / 2 + i * cw + 1, y = r * ch; K.box(x, y, side > 0 ? z - 3.2 : z, x + cw - 2, y + 0.5, side > 0 ? z : z + 3.2, 0xa9a7a0, 0.9); K.box(x, y + 0.5, side > 0 ? z - 3.3 : z + 3, x + cw - 2, y + 4.2, side > 0 ? z - 3 : z + 3.3, [0x8a9aa6, 0x9c6a48, 0x6f8a72][i % 3], 0.8); } else if (lv) K.box(-w / 2 + (i + 0.22) * cw, (r + 0.24) * ch - 0.3, side > 0 ? z - 0.5 : z, -w / 2 + (i + 0.78) * cw, (r + 0.24) * ch, side > 0 ? z : z + 0.5, 0xb5b3ac, 0.9); }
    g.add(skip(new THREE.Mesh(K.build(), M))); return g;
  }
  function tree(r, hex) {
    const g = new THREE.Group(); if (lv > 1) { const t = L.M.cyl(1.4, 16, 0x7d5230); t.position.y = 8; g.add(t); const c = L.M.sph(r, hex); c.position.y = 23; g.add(c); return g; }
    K.tube([[0, 0, 0], [0.3, 9, 0], [0, 18, 0.4]], 1.1, 0x54412f, 0.95, 0, 0, { seg: 6 }); for (let i = 0; i < 5; i++) { const a = i * 2.4, q = new THREE.IcosahedronGeometry(r * (i ? 0.62 : 0.85), 2), p = q.attributes.position, v = new V3(); for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j); v.multiplyScalar(1 + 0.13 * Math.sin(v.x * 1.7 + i) * Math.sin(v.y * 1.9) + 0.07 * Math.sin(v.z * 4.1 + v.x * 3)); p.setXYZ(j, v.x, v.y * 0.9, v.z); } q.computeVertexNormals(); q.translate(i ? Math.cos(a) * r * 0.55 : 0, 23 + (i ? Math.sin(a * 1.7) * r * 0.4 : 0), i ? Math.sin(a) * r * 0.55 : 0); K.add(q, '#' + col.set(hex).multiplyScalar(0.34 + i * 0.035).lerp(new THREE.Color(0x26330f), 0.45).getHexString(), 0.95); }
    g.add(skip(new THREE.Mesh(K.build(), M))); return g;
  }
  // čáry, obrubník, sloupy trolejí a lampy se opakují po 87,5 jednotkách, stačí jeden kus, který se posouvá
  function strip() {
    for (let x = BACK - 90; x < BACK + SPAN; x += 87.5) for (const s of [-1, 1]) { const z = s * 60; K.lathe([[1.1, 0], [0.8, 4], [0.55, 92]], x, -8, z, 0x5d6468, 0.5, 0.5, 0, 9); K.tube([[x, 76, z], [x, 79, s * 34], [x, 78, s * 26]], 0.32, 0x5d6468, 0.5, 0.5, 0, { seg: 6 }); K.tube([[x, 84, z], [x, 80, s * 40]], 0.16, 0x3b4043, 0.6, 0.3, 0, { seg: 4 }); K.box(x + 2, 82, Math.min(z, z - s * 9), x + 3, 83, Math.max(z, z - s * 9), 0x5d6468, 0.5); K.box(x + 1.4, 81.4, Math.min(z - s * 9, z - s * 15), x + 3.6, 82.6, Math.max(z - s * 9, z - s * 15), 0x8c9296, 0.4); }
    for (const s of [-1, 1]) { for (let x = BACK - 90; x < BACK + SPAN; x += 35) K.box(x - 7, -8, s * 34 - 0.6, x + 7, -7.85, s * 34 + 0.6, 0xc9c9c4, 0.9, 0, 0, 0); K.tube([[BACK - 90, 76.5, s * 27], [BACK + SPAN, 76.5, s * 27]], 0.14, 0x26292c, 0.5, 0.6, 0, { seg: 4 }); K.box(BACK - 90, -8.2, s * 44 - 0.7, BACK + SPAN, -7.1, s * 44 + 0.7, 0x9b9a95, 0.9, 0, 0, 0.1); }
    const m = skip(new THREE.Mesh(K.build(), M)); m.frustumCulled = false; L.raw(m); return m;
  }
  function platform(turnLabel) {
    const g = new THREE.Group(), P = new THREE.MeshStandardMaterial({ color: 0xcfd3d6, roughness: 0.9 }); P.userData.hd = ['paver', 0x8f8d87, 0.8]; const slab = new THREE.Mesh(new THREE.BoxGeometry(540, 7, 40), P); slab.position.set(250, -4.5, W + 21.2); slab.receiveShadow = true; g.add(slab);
    K.box(-20, -1.6, W + 1.2, 520, -0.95, W + 2.3, 0xb3b2ac, 0.85, 0, 0, 0.1); K.box(-20, -1.05, W + 3, 520, -0.94, W + 4.4, 0xd9a91b, 0.8, 0, 0, 0); for (let x = -18; x < 518; x += 1.6) if (lv) K.box(x, -1, W + 4.8, x + 0.9, -0.9, W + 6.6, 0xc9c6bd, 0.9, 0, 0, 0);
    for (const x of [60, 220, 390]) { K.box(x - 24, 30, W + 23, x + 24, 31.4, W + 37, 0x40474c, 0.45, 0.4); for (const dx of [-22, 0, 22]) K.box(x + dx - 0.6, -1, W + 34.4, x + dx + 0.6, 30.4, W + 35.6, 0x50575c, 0.45, 0.5); K.box(x - 22, 25.6, W + 35, x + 22, 26.4, W + 35.6, 0x50575c, 0.45, 0.5); K.box(x - 22, 3.4, W + 35, x + 22, 4, W + 35.6, 0x50575c, 0.45, 0.5); for (let i = 0; i < 4; i++) K.box(x - 15, 7.4, W + 29 + i * 1.15, x + 8, 8, W + 29.9 + i * 1.15, 0x8a5b36, 0.7); for (const dx of [-13, 6]) K.box(x + dx - 0.5, -1, W + 29.4, x + dx + 0.5, 7.5, W + 33, 0x40474c, 0.5, 0.5); K.box(x + 12, 8, W + 34.2, x + 20, 20, W + 34.9, 0xe7e4da, 0.5); K.box(x + 12.8, 9, W + 34, x + 19.2, 19, W + 34.3, 0x35618c, 0.4); }
    const m = skip(new THREE.Mesh(K.build(), M)); m.receiveShadow = true; g.add(m); void turnLabel; return g;
  }
  return { house, tree, strip, platform };
}
