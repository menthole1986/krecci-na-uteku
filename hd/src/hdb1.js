// Realismus pro bonus 1 (cesta na Slovensko) a společná stavebnice, ze které staví i hdb6.js.
// bonus1.js drží pravidla, překážky a polohy. Tady vzniká jen vzhled: pár velkých slepených kusů místo stovek kvádrů.
// Původní kusy zůstávají pro Hračku, v Realismu je jen nevidí kamera.
import * as THREE from 'three';
import { HD, quality, qualityName } from './hdset.js';
import { SURF, surfTexture, macroTexture } from './hdnoise.js';
import { shared, SKY_FN } from './hdsky.js';
import { bevelBox } from './hdround.js';
import * as SCAN from './hdscan.js';
import { debug } from './hdfx.js';

const V3 = THREE.Vector3, V2 = THREE.Vector2, PI = Math.PI;
// druhy povrchu: plast s jemným dezénem, lak, kov, látka, dřevo podél x/y/z, plsť a koberec, guma, svítící plocha, hladký plast, omítka
export const PLAST = 0, LAK = 1, KOV = 2, LATKA = 3, DREVO = 4, PLST = 7, GUMA = 8, SVIT = 9, HLADKY = 10, OMITKA = 11, PILINY = 12, KURA = 13;

SURF.b1latka = { tile: 3, bump: 0.5, glsl: `
  vec2 g = uv * 40.0; float o = mod(floor(g.x) + floor(g.y), 2.0); vec2 f = fract(g) - 0.5; float th = o > 0.5 ? cos(f.x * 3.1416) * (0.75 + 0.25 * cos(f.y * 9.4)) : cos(f.y * 3.1416) * (0.75 + 0.25 * cos(f.x * 9.4)); vec3 rn = hash3(ivec2(floor(g)), 40, 5);
  float fz = fbm(uv * 150.0, 150, 2, 5), st = fbm(uv * 3.0, 3, 4, 7); h = th * 0.02 + fz * 0.012; a = 0.3 + th * 0.2 + (rn.x - 0.5) * 0.2 + (fz - 0.5) * 0.2 + (st - 0.5) * 0.1; r = 0.95;` };
SURF.b1dezen = { tile: 2.6, bump: 0.35, glsl: `
  vec3 w = worley(uv * 34.0, 34, 3), q = worley(uv * 70.0, 70, 9); float e = smoothstep(0.02, 0.3, w.y - w.x), e2 = smoothstep(0.0, 0.3, q.y - q.x), st = fbm(uv * 5.0, 5, 4, 7);
  h = e * 0.03 + e2 * 0.01; a = 0.42 + e * 0.08 + (st - 0.5) * 0.06; r = 0.62 - e * 0.1 + (st - 0.5) * 0.2;` };
SURF.b1piliny = { tile: 7, bump: 1.0, glsl: `
  float top = 0.0, al = 0.3; for (int i = 0; i < 4; i++) { float n = i < 2 ? 16.0 : 30.0; vec2 p = uv * n + float(i) * 3.7; ivec2 c = ivec2(floor(p));
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 rn = hash3(c + ivec2(x, y), int(n), 50 + i); vec2 d = p - vec2(c) - vec2(x, y) - rn.xy; float an = rn.z * 6.2832; d = mat2(cos(an), sin(an), -sin(an), cos(an)) * d; d.y += d.x * d.x * (rn.x - 0.5) * 1.4; float in1 = smoothstep(0.62, 0.52, abs(d.x)) * smoothstep(0.21, 0.13, abs(d.y)), z = in1 * (0.25 + rn.y * 0.75) + d.y * 0.5 * in1; if (z > top) { top = z; al = 0.3 + rn.x * 0.34 + sin(d.x * 30.0) * 0.02; } } }
  float gr = fbm(uv * 100.0, 100, 2, 4); h = top * 0.12 + gr * 0.01; a = mix(0.17, al, smoothstep(0.0, 0.22, top)) + (gr - 0.5) * 0.12; r = 0.95;` };

// ================= stavebnice: barva, drsnost, kov, druh a zastínění jsou ve vrcholech
const col = new THREE.Color(), tv = new V3();
export class Kit {
  static hrube = false;   // telefon: drobné kusy bez oblých hran
  constructor() { this.list = []; this.m(0xffffff); this.mx = null; }
  m(color, rough = 0.5, metal = 0, kind = PLAST, ao = 1) { col.set(color); this.c = [col.r, col.g, col.b]; this.a = [rough, metal, kind / 16, ao]; return this; }
  // posun a natočení pro další kusy; at() bez čísel ho zruší
  at(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { this.mx = x === undefined ? null : new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(s, s, s)); return this; }
  g(g, mat = null, cols = null) {
    if (mat) g.applyMatrix4(mat); if (this.mx) g.applyMatrix4(this.mx); const p = g.attributes.position, n = g.attributes.normal;
    this.list.push({ p: p.array, n: n.array, i: g.index ? g.index.array : null, c: cols, C: this.c, a: this.a, v: p.count, u: g.attributes.uv ? g.attributes.uv.array : null }); return this;
  }
  wood(w, h, d) { if (Math.round(this.a[2] * 16) === DREVO) return [this.a[0], this.a[1], (DREVO + (w >= h && w >= d ? 0 : h >= d ? 1 : 2)) / 16, this.a[3]]; return this.a; }
  b(x0, y0, z0, x1, y1, z1, r) { if (Kit.hrube && r <= 0.08) { const a = this.a; this.a = this.wood(x1 - x0, y1 - y0, z1 - z0); this.g(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); this.a = a; return this; } const w = x1 - x0, h = y1 - y0, d = z1 - z0, a = this.a; this.a = this.wood(w, h, d); this.g(bevelBox(w, h, d, r ?? Math.min(0.28, Math.min(w, h, d) * 0.28)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); this.a = a; return this; }
  // krabice s opravdu oblými hranami; f smí body ještě posunout (prohnutí, polštáře)
  r(x0, y0, z0, x1, y1, z1, r, n = 4, f = null) {
    if (Kit.hrube && !f && n <= 2) return this.b(x0, y0, z0, x1, y1, z1, Math.max(r * 0.6, 0.081));
    const S = 2 * n + 1, sg = f ? 9 : 0, N0 = S + sg, g = new THREE.BoxGeometry(2, 2, 2, N0, N0, N0), p = g.attributes.position, N = g.attributes.normal, h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], d = [0, 0, 0], q = [0, 0, 0]; r = Math.min(r, ...h.map((v) => v * 0.999));
    for (let i = 0; i < p.count; i++) { let l = 0; for (let k = 0; k < 3; k++) { const v = p.array[i * 3 + k], j = Math.round((v + 1) / 2 * N0), lo = j <= n, hi = j >= N0 - n, e = lo ? j / n - 1 : hi ? (j - (N0 - n)) / n : 0; d[k] = Math.tan(e * PI / 4); q[k] = lo ? r - h[k] : hi ? h[k] - r : (r - h[k]) + (j - n) / (N0 - 2 * n) * 2 * (h[k] - r); l += d[k] * d[k]; } l = Math.sqrt(l) || 1; for (let k = 0; k < 3; k++) { N.array[i * 3 + k] = d[k] / l; p.array[i * 3 + k] = q[k] + d[k] / l * r; } }
    if (f) { const ix = g.index; for (let i = 0; i < p.count; i++) { tv.fromBufferAttribute(p, i); f(tv, h); p.setXYZ(i, tv.x, tv.y, tv.z); } g.setIndex(ix); hladce(g); }
    const a = this.a; this.a = this.wood(x1 - x0, y1 - y0, z1 - z0); this.g(g.translate(...c)); this.a = a; return this;
  }
  t(pts, r, seg = 8, closed = false) {
    const q = pts.map((a) => new V3(...a)), n = q.length, pos = [], nor = [], ix = [], t = new V3(), a = new V3(), b = new V3(), up = new V3(); const rr = typeof r === 'function' ? r : () => r;
    for (let i = 0; i < n; i++) {
      const P = q[i], A = closed ? q[(i - 1 + n) % n] : q[Math.max(0, i - 1)], B = closed ? q[(i + 1) % n] : q[Math.min(n - 1, i + 1)]; t.subVectors(B, A).normalize(); if (!i) { up.set(0, 1, 0); if (Math.abs(t.y) > 0.9) up.set(1, 0, 0); } up.addScaledVector(t, -up.dot(t)).normalize(); a.crossVectors(t, up).normalize(); b.crossVectors(a, t).normalize(); up.copy(b);
      for (let k = 0; k < seg; k++) { const an = k / seg * 2 * PI, ca = Math.cos(an), sa = Math.sin(an), nx = a.x * ca + b.x * sa, ny = a.y * ca + b.y * sa, nz = a.z * ca + b.z * sa, R = rr(i / (n - 1)); pos.push(P.x + nx * R, P.y + ny * R, P.z + nz * R); nor.push(nx, ny, nz); }
    }
    const m = closed ? n : n - 1; for (let i = 0; i < m; i++) for (let k = 0; k < seg; k++) { const k1 = (k + 1) % seg, i1 = (i + 1) % n, A = i * seg + k, B = i * seg + k1, C = i1 * seg + k, D = i1 * seg + k1; ix.push(A, C, B, B, C, D); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix);
    return this.g(g);
  }
  // soustružený tvar; osa y, rx ho položí
  l(pts, x, y, z, seg = 24, rx = 0, rz = 0) { if (pts[0][1] > pts[pts.length - 1][1]) pts = [...pts].reverse(); const g = new THREE.LatheGeometry(pts.map((a) => new V2(Math.max(a[0], 0), a[1])), seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); return this.g(g.translate(x, y, z)); }
  s(x, y, z, r, sx = 1, sy = 1, sz = 1, seg = 16) { return this.g(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).scale(sx, sy, sz).translate(x, y, z)); }
  // průřez [y, z] tažený podél osy x; líc míří k bodu ref
  p(pts, x0, x1, ref, n = 1, f = null) {
    const pos = [], ix = [], m = pts.length; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; for (const [y, z] of pts) { const o = f ? f(i / n, y, z) : [0, 0]; pos.push(x, y + o[0], z + o[1]); } } for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) { const A = i * m + k, B = A + 1, C = A + m, D = C + 1; ix.push(A, B, C, B, D, C); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); let s = 0; const N = g.attributes.normal; for (let i = 0; i < N.count; i++) s += (ref[0] - pos[i * 3]) * N.getX(i) * 0 + (ref[1] - pos[i * 3 + 1]) * N.getY(i) + (ref[2] - pos[i * 3 + 2]) * N.getZ(i); if (s < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); } return this.g(g);
  }
  // vytažený obrys v rovině xy
  e(pts, z0, z1, bev = 0) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return this.g(new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * bev, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 }).translate(0, 0, z0 + bev)); }
  quad(a, b, c, d) { const g = new THREE.BufferGeometry(), A = new V3(...a), n = new V3(...b).sub(A).cross(new V3(...d).sub(A)).normalize(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [n.x, n.y, n.z]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return this.g(g); }
  build(uv = false) {
    let nv = 0, ni = 0; for (const e of this.list) { nv += e.v; ni += e.i ? e.i.length : e.v; }
    const p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), c = new Uint8Array(nv * 4), a = new Float32Array(nv * 4), u = uv ? new Float32Array(nv * 2) : null, ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, k = 0; const q8 = (v) => Math.round(Math.sqrt(Math.min(1, Math.max(0, v))) * 255);
    for (const e of this.list) { p.set(e.p, o * 3); if (u && e.u) u.set(e.u, o * 2); for (let i = 0; i < e.v; i++) { const j = o + i; for (let q = 0; q < 3; q++) { n[j * 4 + q] = Math.round(e.n[i * 3 + q] * 127); c[j * 4 + q] = q8(e.c ? e.c[i * 3 + q] : e.C[q]); } for (let q = 0; q < 4; q++) a[j * 4 + q] = e.a[q]; } if (e.i) for (let i = 0; i < e.i.length; i++) ix[k++] = e.i[i] + o; else for (let i = 0; i < e.v; i++) ix[k++] = o + i; o += e.v; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(n, 4), 3, 0, true)); g.setAttribute('aC', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(a, 4)); if (u) g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); this.list.length = 0; return g;
  }
}
// normály přes švy krabice: body na stejném místě dostanou společný sklon
export function hladce(g) { g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = new Map(), k = (i) => `${Math.round(p.getX(i) * 200)},${Math.round(p.getY(i) * 200)},${Math.round(p.getZ(i) * 200)}`; for (let i = 0; i < p.count; i++) { const q = k(i), v = m.get(q) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(q, v); } for (let i = 0; i < p.count; i++) { const v = m.get(k(i)), l = Math.hypot(...v) || 1; n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); } return g; }
export const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ================= společný materiál
// okoli: GLSL s funkcí float oSlunce() (kolik slunce sem pustí okna) a void oSvetlo(inout ReflectedLight l, vec3 n, vec3 v, vec3 alb, float r, float ao)
export const ZAKLAD = `
 float sst(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
 varying vec3 vBw, vBp, vBn; varying vec4 vBa; varying vec3 vBc; uniform sampler2D tLat, tDez, tGrn, tMac, tPil; uniform vec3 uSunW; uniform float uDim;
 float bR, bM, bAo; vec3 bN = vec3(0.0), bE = vec3(0.0);
 vec4 bTri(sampler2D t, vec3 p, vec3 an) { return an.y > an.x && an.y > an.z ? texture2D(t, p.xz) : an.x > an.z ? texture2D(t, p.zy) : texture2D(t, p.xy); }`;
const POVRCH = `
 { int K = int(vBa.z * 16.0 + 0.5); vec3 an = abs(vBn); bool fy = an.y > an.x && an.y > an.z, fx = !fy && an.x > an.z; vec2 tu = fy ? vBp.xz : fx ? vBp.zy : vBp.xy; vec3 tT = fx ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), tB = fy ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
   vec2 gu = K == 4 ? (fy ? tu : fx ? tu : tu) : K == 5 ? (fy ? tu : tu.yx) : K == 6 ? (fx ? tu : fy ? tu.yx : tu) : tu; bool sw = gu != tu;
   vec4 dL, dD, dG; vec3 mac = texture2D(tMac, (tu + vBp.yx * 0.31) * 0.021).rgb;
   vec3 c = vBc; bR = vBa.x; bM = vBa.y; bAo = vBa.w; vec2 nn = vec2(0.0);
   if (K == 9) { bE = c * vBa.x * 8.0; c *= 0.2; bR = 0.5; bM = 0.0; }
   else if (K == 2) { c *= 0.9 + mac.r * 0.2; bR = clamp(bR + (mac.b - 0.5) * 0.22, 0.05, 1.0); }
   else if (K == 3) { dL = texture2D(tLat, tu * 0.42); c *= 0.5 + dL.b * 1.25; c *= 0.9 + mac.r * 0.2; nn = (dL.xy * 2.0 - 1.0) * 0.6; bR = 0.94; }
   else if (K >= 4 && K <= 6) { dG = texture2D(tGrn, gu * 0.19 + floor(vBc.rg * 37.0) * 0.17); c *= 0.34 + dG.b * 1.42; c *= mix(vec3(1.06, 0.98, 0.9), vec3(0.96, 1.0, 1.04), mac.g); nn = dG.xy * 2.0 - 1.0; if (sw) nn = nn.yx; nn *= 0.35; bR = clamp(bR + (dG.a - 0.55) * 0.5, 0.1, 1.0); }
   else if (K == 7) { dL = texture2D(tLat, tu * 0.42); dD = texture2D(tDez, tu * 0.5); c *= 0.74 + mac.g * 0.22 + dL.a * 0.06 + (dD.b - 0.45) * 0.9; nn = (dL.xy + dD.xy - 1.0) * 0.5; bR = 1.0; }
   else if (K == 8) { dD = texture2D(tDez, tu * 0.5); c *= 0.85 + mac.g * 0.3; nn = (dD.xy * 2.0 - 1.0) * 0.12; bR = clamp(bR + (mac.b - 0.5) * 0.25, 0.2, 1.0); }
   else if (K == 11) { dD = texture2D(tDez, tu * 0.5); c *= 0.95 + mac.g * 0.1; nn = (dD.xy * 2.0 - 1.0) * 0.1; bR = 0.9; }
   else if (K == 12) { vec4 dP = texture2D(tPil, tu * 0.13), d2 = texture2D(tPil, tu.yx * 0.083 + 0.4); float k = sst(0.42, 0.62, mac.r); dP = mix(dP, d2, k); c *= 0.3 + dP.b * 1.7; nn = (dP.xy * 2.0 - 1.0) * (k > 0.5 ? 0.9 : 1.1); bR = 1.0; }
   else if (K == 13) { dG = texture2D(tGrn, gu * 0.19); c *= (0.2 + dG.b * 1.1) * (0.55 + mac.r * 0.9); nn = (dG.xy * 2.0 - 1.0) * 1.4; bR = 1.0; }
   else if (K == 0) { dD = texture2D(tDez, tu * 0.5); c *= 0.9 + (dD.b - 0.45) * 0.5 + (mac.g - 0.5) * 0.1; nn = (dD.xy * 2.0 - 1.0) * 0.38; bR = clamp(bR + (dD.a - 0.55) * 0.5 + (mac.b - 0.5) * 0.12, 0.1, 1.0); }
   else { c *= 0.97 + mac.g * 0.06; bR = clamp(bR + (mac.r - 0.5) * 0.14, 0.04, 1.0); }
   bN = (tT * nn.x + tB * nn.y); diffuseColor.rgb = c; }`;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= bSl; directLight.visible = directLight.visible && bSl > 0.01 && dot( geometryNormal, directLight.direction ) > 0.0;');
// telefon: matný povrch nečte odlesk z textury okolí, vezme si ho z rozptýleného světla (vypadá skoro stejně)
const ODLESK = (mez) => `#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
 iblIrradiance += getIBLIrradiance( geometryNormal ); ${mez ? `if ( material.roughness < ${mez.toFixed(2)} ) radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ); else` : ''} radiance += iblIrradiance * 0.3183;
 #endif`;
export const grafika = { get R() { return debug.R; } };
export const spolecne = { tMac: { value: null }, uSunW: shared.uHdSun, uDim: shared.uHdDim };
// vloží společný povrch do standardního materiálu. o: { klic, okoli, povrch (úpravy po základu), uni, vrchol }
export function povrch(mat, o) {
  const u = { tLat: { value: null }, tDez: { value: null }, tGrn: { value: null }, tPil: { value: null }, ...spolecne, ...(o.uni || {}) }; mat.userData.hdInfo = { own: true }; mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    const R = debug.R, T = quality().tex; u.tLat.value = surfTexture(R, 'b1latka', T); u.tDez.value = surfTexture(R, 'b1dezen', T); u.tGrn.value = surfTexture(R, 'grain', T); u.tPil.value = surfTexture(R, o.pil || 'b1piliny', T); spolecne.tMac.value = macroTexture(R); Object.assign(sh.uniforms, shared, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n varying vec3 vBw, vBp, vBn; varying vec4 vBa; varying vec3 vBc; attribute vec4 aM; attribute vec3 aC; ${o.vrcholPars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n ${o.vrchol || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n vBa = aM; vBc = aC * aC; vBp = position; mat4 tm = modelMatrix;\n #ifdef USE_INSTANCING\n tm = modelMatrix * instanceMatrix;\n #endif\n #ifdef USE_INSTANCING_COLOR\n vBc *= instanceColor;\n #endif\n vBw = (tm * vec4(transformed, 1.0)).xyz; vBn = ${o.mistni ? 'objectNormal' : 'normalize(mat3(tm) * objectNormal)'};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${ZAKLAD}\n ${o.okoli}`)
      .replace('#include <color_fragment>', `${o.holy ? 'bR = vBa.x; bM = vBa.y; bAo = vBa.w; diffuseColor.rgb = vBc;' : POVRCH}\n ${o.povrch || ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(bR, 0.04, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = bM;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(bN, 0.0)).xyz * faceDirection); float bSl = oSlunce();`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += bE;')
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <lights_fragment_maps>', uroven() < 2 ? ODLESK(o.odlesk ?? 0.6) : '#include <lights_fragment_maps>')
      .replace('#include <aomap_fragment>', `{ vec3 wn = inverseTransformDirection(normal, viewMatrix), wv = normalize(cameraPosition - vBw); oSvetlo(reflectedLight, wn, wv, material.diffuseColor, clamp(bR, 0.04, 1.0), bAo); }`)
      .replace('#include <opaque_fragment>', `${o.konec || ''}\n #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'hdb-' + o.klic + (uroven() < 2 ? '-t' : ''); return mat;
}
export const std = (o = {}) => new THREE.MeshStandardMaterial(o);

// ================= přepínání vzhledu: staré kusy vidí jen Hračka, nové jen Realismus
const DALEKO = 30;
export function vzhled(L, postav) {
  const sonda = L.raw(new THREE.Group()), root = sonda.parent; root.remove(sonda);
  const S = { stare: new Set(), nove: [], uklid: [], klic: '', tik: [], mrtvy: false, root };
  const api = {
    root, get real() { return S.klic !== '' && S.klic !== 'hracka'; }, S,
    stary(fn) { const n = root.children.length, r = fn(); for (let i = n; i < root.children.length; i++) S.stare.add(root.children[i]); return r; },
    znacka: () => root.children.length, stareOd(n) { for (let i = n; i < root.children.length; i++) S.stare.add(root.children[i]); },
    stare(...o) { for (const x of o) S.stare.add(x); },
    pridat(m) { m.userData.hdSkip = true; m.traverse((o) => { o.userData.hdSkip = true; }); S.nove.push(m); root.add(m); return m; },
    kus(k, mat, { stin = false, prijem = true, uv = false } = {}) { if (!k.list.length) return null; const m = new THREE.Mesh(k.build(uv), mat); m.castShadow = stin; m.receiveShadow = prijem; return api.pridat(m); },
    pryc(...x) { S.uklid.push(...x); return x[0]; }, tik(fn) { S.tik.push(fn); },
    prepni, kazdy(...a) { if (api.real) for (const f of S.tik) f(...a); },
  };
  function smaz() { for (const o of S.nove) { o.removeFromParent(); o.traverse((q) => { if (q.geometry) q.geometry.dispose(); if (q.isInstancedMesh) q.dispose(); }); } for (const x of S.uklid) { if (typeof x === 'function') x(); else x.dispose(); } S.nove.length = S.uklid.length = S.tik.length = 0; }
  function prepni() {
    if (S.mrtvy) return; const k = HD.pbr ? 'real' + qualityName() : 'hracka'; if (k === S.klic) return; smaz(); S.klic = k; Kit.hrube = uroven() < 2;
    for (const o of S.stare) o.traverse((q) => q.layers.set(HD.pbr ? DALEKO : 0)); if (HD.pbr) postav(api);
  }
  // hlídač: nic nekreslí, jen při každém snímku pozná změnu vzhledu; s levelem se uklidí i materiály a textury
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); const hm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }); hm.userData.hdInfo = { skip: true };
  const h = new THREE.Mesh(g, hm); h.frustumCulled = false; h.userData.hdSkip = true; let ceka = false; h.onBeforeRender = () => { const k = HD.pbr ? 'real' + qualityName() : 'hracka'; if (k !== S.klic && !ceka) { ceka = true; setTimeout(() => { ceka = false; prepni(); }); } };
  L.raw(h); g.addEventListener('dispose', () => { if (S.mrtvy) return; S.mrtvy = true; for (const x of S.uklid) { if (typeof x === 'function') x(); else x.dispose(); } S.uklid.length = S.tik.length = 0; hm.dispose(); });
  return api;
}
export const uroven = () => ({ low: 0, med: 1, high: 2, ultra: 3 }[qualityName()]);
export function platno(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// =====================================================================
// Bonus 1: uvnitř auta
// =====================================================================
const FLOOR = -0.6, WX0 = -41.5, WX1 = 57.5, WY0 = 7.3, WY1 = 47.6;
// slunce chodí dovnitř pravým oknem (z = 27); stíny stromů u silnice přes něj pomalu přejíždějí
const OKOLI_AUTO0 = (lv) => `
 uniform float uJede;
 float oSlunce() { float t = (27.0 - vBw.z) / max(uSunW.z, 0.05); if (t < 0.0) return 1.0; vec2 h = vBw.xy + uSunW.xy * t; float w = 0.25 + t * 0.02, k = sst(${WX0.toFixed(1)} - w, ${WX0.toFixed(1)} + w, h.x) * sst(${WX1.toFixed(1)} + w, ${WX1.toFixed(1)} - w, h.x) * sst(${WY0.toFixed(1)} - w, ${WY0.toFixed(1)} + w, h.y) * sst(${WY1.toFixed(1)} + w, ${WY1.toFixed(1)} - w, h.y); k *= 1.0 - sst(1.5 + w, 1.5 - w, abs(h.x + 26.0)) * 0.96; ${lv > 1 ? 'float s = texture2D(tMac, vec2((h.x + uJede) * 0.0032, h.y * 0.004)).g; k *= mix(1.0, 0.6, sst(0.5, 0.68, s));' : ''} return k; }
 void oSvetlo(inout ReflectedLight l, vec3 n, vec3 v, vec3 alb, float r, float ao) {
   // oblohu je vidět jen okny: odraz i rozptýlené světlo míří k nim
   vec3 rf = reflect(-v, n); float side = rf.z > 0.0 ? 27.0 : -27.0; float t = (side - vBw.z) / (abs(rf.z) < 1e-3 ? 1e-3 : rf.z); vec2 h = vBw.xy + rf.xy * t; float w = 1.0 + r * abs(t) * 0.55; float k = sst(${WX0.toFixed(1)} - w, ${WX0.toFixed(1)} + w, h.x) * sst(72.0 + w, 72.0 - w, h.x) * sst(${WY0.toFixed(1)} - w, ${WY0.toFixed(1)} + w, h.y) * sst(${WY1.toFixed(1)} + w, ${WY1.toFixed(1)} - w, h.y);
   float dz1 = 27.0 - vBw.z, dz2 = 27.0 + vBw.z; vec3 a = normalize(vec3(0.0, 24.0 - vBw.y, max(dz1, 2.0))), b = normalize(vec3(0.0, 24.0 - vBw.y, -max(dz2, 2.0))), c = normalize(vec3(70.0 - vBw.x, 28.0 - vBw.y, -vBw.z)); float e = max(dot(n, a), 0.0) * 30.0 / (dz1 + 24.0) + max(dot(n, b), 0.0) * 30.0 / (dz2 + 24.0) + max(dot(n, c), 0.0) * 0.45 + 0.16;
   l.indirectDiffuse *= e * ao * 0.92; l.indirectSpecular *= mix(0.16 + bM * 0.5, 1.0, k) * mix(ao, 1.0, 0.4); l.indirectDiffuse += alb * bM * 0.5; }`;
// venku: světlo jako všude, dálka se ztrácí v oparu
const OKOLI_VEN = `
 uniform sampler2D uHdSkyLut; ${SKY_FN}
 float oSlunce() { return 1.0; }
 void oSvetlo(inout ReflectedLight l, vec3 n, vec3 v, vec3 alb, float r, float ao) { l.indirectDiffuse *= ao; l.indirectSpecular *= ao * 0.8; }`;
const OPAR = '{ vec3 dv = vBw - cameraPosition; float dl = length(dv), kf = 1.0 - exp(-max(0.0, dl - 70.0) * 0.0021); outgoingLight = mix(outgoingLight, hdSky(normalize(vec3(dv.x, max(dv.y, 0.02) + 6.0, dv.z))) * 0.92 * uDim, kf); }';

const KREM = 0xb7b0a4, TMA = 0x1f2226, SEDA = 0x34383e, CHROM = 0xc9ced3, RUZ = 0xe56a9d;
const stinPred = { value: 0 };   // ujetá dráha, podle ní běží stíny

function interier(k, lv) { // dveře, sedačky, strop a přístrojová deska
  const ref = [0, 15, 0], n = lv > 1 ? 5 : 3;
  for (const s of [-1, 1]) {
    const Z = (a) => a.map(([y, z]) => [y, z * s]);
    // spodní díl dveří, loketní opěrka a měkký horní lem
    k.m(SEDA, 0.62, 0, PLAST, 0.8).p(Z([[-14, 26.2], [-6, 26.1], [-2.4, 25.9]]), -60, 104, ref);
    k.m(0x4a4f57, 0.95, 0, LATKA, 0.85).p(Z([[2.1, 25.9], [3, 26.05], [4.6, 26.1], [5.2, 26.0]]), -34, 54, ref);
    k.m(TMA, 0.55, 0, PLAST, 0.9).p(Z([[-2.4, 25.9], [-2.1, 24.6], [-1.2, 23.5], [0, 23.15], [1, 23.2], [1.55, 23.6], [1.8, 24.4], [1.85, 25.2], [2.1, 25.9]]), -34, 54, ref, 24, (u, y, z) => { const e = Math.pow(Math.abs(u * 2 - 1), 6); return [0, (26 * s - z) * e]; });
    k.m(TMA, 0.5, 0, PLAST, 1).p(Z([[5.2, 26.0], [5.5, 25.7], [6.2, 25.6], [6.9, 25.85], [7.25, 26.4], [7.3, 27]]), -60, 104, ref);
    k.m(0x0c0d0f, 0.8, 0, GUMA, 0.8).b(-60, 7.2, s > 0 ? 26.7 : -27.3, 104, 7.7, s > 0 ? 27.3 : -26.7, 0.1);
    for (const x of [-34.3, 57.6]) k.m(0x08090a, 1, 0, GUMA, 0.5).b(x - 0.12, -14, s > 0 ? 25.5 : -26.4, x + 0.12, 7.2, s > 0 ? 26.4 : -25.5, 0.02);
    // klika, ovládání okna, reproduktor
    k.m(CHROM, 0.18, 1, KOV).t([[34, 3.9, s * 25.9], [34.4, 3.9, s * 25.1], [38.6, 3.7, s * 25.0], [39.4, 3.6, s * 25.6]], (u) => 0.42 - Math.abs(u - 0.5) * 0.3, 8); k.m(0x121316, 0.4, 0, PLAST, 0.6).r(33, 2.7, s > 0 ? 25.75 : -26.1, 41, 4.9, s > 0 ? 26.1 : -25.75, 0.15, 2);
    k.m(0x0e0f11, 0.35, 0, HLADKY).r(24, 1.35, s * 24.2 - 0.6, 27.4, 1.95, s * 24.2 + 0.6, 0.2, 2); k.m(0x2b2f34, 0.4, 0, HLADKY).r(24.7, 1.8, s * 24.2 - 0.35, 26.6, 2.2, s * 24.2 + 0.35, 0.15, 2);
    k.m(0x101214, 0.5, 0.3, PLAST, 0.7).l([[0, 0.12], [3.6, 0.1], [3.9, 0]], -22, -0.9, s * 26, 28, -s * PI / 2); for (let i = 0; i < (lv > 1 ? 60 : 30); i++) { const a = i * 2.4, r = Math.sqrt(i / (lv > 1 ? 60 : 30)) * 3.3; k.m(0x50555b, 0.4, 0.6, KOV, 0.8).s(-22 + Math.cos(a) * r, -0.9 + Math.sin(a) * r, s * 25.88, 0.13, 1, 1, 0.5, 6); }
    // sloupky a rám oken
    for (const [a, b, c, d] of [[-47, -41.6, -52, -43.5], [57.5, 62, 55.5, 61], [-26.9, -25.1, -26.9, -25.1]]) { k.m(a === -26.9 ? 0x131416 : KREM, a === -26.9 ? 0.6 : 0.9, 0, a === -26.9 ? GUMA : PLST, 0.75); k.e([[a, 7.2], [b, 7.2], [d, 48], [c, 48]], s > 0 ? 25.9 : -27.4, s > 0 ? 27.4 : -25.9, 0.2); }
    k.m(0x131416, 0.6, 0, GUMA, 0.7).b(-60, 47.2, s * 26.9 - 0.4, 104, 48, s * 26.9 + 0.4, 0.15);
    // strop s oblým přechodem, madlo
    k.m(KREM, 0.95, 0, PLST, 0.95).p(Z([[47.6, 26.9], [48.6, 26.1], [49.9, 24.2], [51, 21], [51.8, 16], [52.3, 8], [52.5, 0]]), -60, 96, ref, 1);
    k.m(0x8f897f, 0.55, 0, PLAST, 0.9).t([[14, 48.9, s * 25.4], [14.4, 47.6, s * 24.3], [16, 46.7, s * 23.6], [24, 46.7, s * 23.6], [25.6, 47.6, s * 24.3], [26, 48.9, s * 25.4]], 0.55, 10);
    // pás přes sedadlo
    k.m(0x17181a, 0.85, 0, LATKA, 0.8).b(-35.6, 30, s * 22 - 1.1, -35.2, 46, s * 22 + 1.1, 0.05); k.m(0x17181a, 0.85, 0, LATKA, 0.8).b(-35.4, FLOOR - 1.02, s * 20.5 - 1.1, -30, FLOOR - 0.85, s * 20.5 + 1.1, 0.05);
    k.m(0xa71d22, 0.35, 0, HLADKY).r(-31, FLOOR - 1, s * 20.5 - 0.9, -28.4, FLOOR + 0.5, s * 20.5 + 0.9, 0.3, 2);
  }
  // lampička na stropě
  k.m(0x9b958b, 0.5, 0, PLAST).r(46, 51.2, -4.4, 54, 52.6, 4.4, 0.7, 3); k.m(0xfff1d8, 0.05, 0, SVIT).r(47.2, 50.95, -3.2, 52.8, 51.5, 3.2, 0.25, 2);
  // zadní sedadlo: prošité polstrování
  const sew = (v, h) => { const a = Math.cos(v.z / h[2] * PI * 3.5) ** 8, b = Math.cos(v.x / h[0] * PI * 4.5) ** 24; if (v.y > 0) v.y -= a * 0.28 + b * 0.2; };
  k.m(0x3b4047, 0.95, 0, LATKA, 0.85).r(-36, -9, -26, 63, FLOOR - 1.0, 26, 1.4, n, null); k.m(0x2b2f35, 0.95, 0, LATKA, 0.7); for (const z of [-17.6, 17.6]) k.t([[-35, FLOOR - 1.02, z * 1.16], [10, FLOOR - 1.02, z * 1.16], [62, FLOOR - 1.02, z * 1.16]], 0.13, 6);
  for (const z of [-18, 0, 18]) { const w = z ? 8.4 : 8.6; k.m(0x3b4047, 0.95, 0, LATKA, 0.8).r(-48, -6, z - w, -36.2, 36, z + w, 2.2, n, (v, h) => { if (v.x > 0) { v.x += 0.9 * Math.cos(v.z / h[2] * PI / 2) + Math.sin(v.y * 0.13) * 0.5; } void sew; }); k.m(0x1f2226, 0.9, 0, LATKA, 0.7).t([[-36.4, 0, z - w + 0.4], [-35.5, 18, z - w + 0.5], [-36.6, 34, z - w + 0.6]], 0.16, 6); }
  for (const z of [-13, 13]) { k.m(0x343940, 0.95, 0, LATKA, 0.9).r(-46.5, 37.5, z - 5.6, -38.3, 45.5, z + 5.6, 2, n, (v, h) => { v.x *= 1 - 0.22 * (v.y / h[1]) * (v.y > 0 ? 1 : 0); }); for (const d of [-2.4, 2.4]) k.m(CHROM, 0.15, 1, KOV).t([[-42.5, 34, z + d], [-42.5, 39, z + d]], 0.32, 8); }
  k.m(0x26292e, 0.9, 0, PLST, 0.6).b(-60, 34, -26, -47, 35.4, 26, 0.3); k.m(KREM, 0.9, 0, PLST, 0.7).r(-60, 46.5, -26.5, -49, 53, 26.5, 1.5, 2);
  // přední sedadla: tvarované záda s kapsou, chromové tyčky a opěrky hlavy
  for (const z of [-12, 12]) {
    k.m(0x2c3036, 0.7, 0, PLAST, 0.85).r(64.2, -14, z - 9, 70, 30, z + 9, 2.6, n, (v, h) => { const u = v.y / h[1]; v.z *= 1 - 0.16 * Math.max(0, u) ** 2 - 0.1 * Math.max(0, -u); if (v.x < 0) v.x -= 0.5 * Math.cos(v.z / h[2] * PI / 2) - 0.7 * u * u; });
    k.m(0x42474f, 0.95, 0, LATKA, 0.9).r(66.4, -12, z - 9.5, 71.6, 30.6, z + 9.5, 2.4, n, (v, h) => { const u = v.y / h[1]; v.z *= 1 - 0.14 * Math.max(0, u) ** 2; });
    k.m(0x22252a, 0.95, 0, LATKA, 0.8).r(62.9, -2, z - 7, 64.6, 13, z + 7, 0.7, n, (v, h) => { if (v.x < 0) v.x -= 0.7 * Math.cos(v.z / h[2] * 1.5) * (0.6 + 0.4 * v.y / h[1]); }); k.m(0x0f1012, 0.9, 0, LATKA).t([[62.4, 13, z - 6.8], [61.9, 12.7, z - 3], [61.8, 12.6, z], [61.9, 12.7, z + 3], [62.4, 13, z + 6.8]], 0.25, 6);
    for (const d of [-7.6, 7.6]) k.m(0x6b7077, 0.9, 0, LATKA).t([[64.2, -8, z + d], [63.9, 10, z + d * 0.98], [64.5, 24, z + d * 0.9], [66, 29.4, z + d * 0.74]], 0.14, 5);
    for (const d of [-1.9, 1.9]) k.m(CHROM, 0.14, 1, KOV).t([[67.4, 27, z + d], [67.1, 34, z + d]], 0.34, 8);
    k.m(0x3a3f46, 0.95, 0, LATKA, 0.95).r(64.3, 31.4, z - 4.6, 69.6, 39.4, z + 4.6, 1.9, n, (v, h) => { v.z *= 1 - 0.13 * (v.y / h[1]); v.x += (v.y / h[1]) * 0.5; });
  }
  // střední tunel, přístrojová deska, volant a čelní sklo
  k.m(TMA, 0.55, 0, PLAST, 0.6).r(66, -14, -3.1, 104, 3, 3.1, 1.2, 3); k.m(0x17191c, 0.3, 0, HLADKY, 0.8).r(65.6, -2, -2.6, 66.4, 2.2, 2.6, 0.4, 2); for (let i = 0; i < 4; i++) k.m(0x32363c, 0.4, 0, PLAST).b(65.4, -1.2 + i * 0.75, -2, 65.8, -0.8 + i * 0.75, 2, 0.08);
  k.m(0x24272c, 0.68, 0, PLAST, 0.85).r(98, -6, -26.5, 118, 15.4, 26.5, 3, n, (v) => { if (v.y > 0) v.y -= Math.abs(v.z) * 0.02; }); k.m(0x0d0f11, 0.2, 0, HLADKY).r(96.9, 10.8, -4.6, 98.4, 16.6, 4.6, 0.4, 2); k.m(0x2e6fa8, 0.05, 0, SVIT).b(96.8, 11.5, -3.9, 96.95, 16, 3.9, 0.02);
  k.m(0x17191c, 0.55, 0, PLAST).t(Array.from({ length: 30 }, (_, i) => { const a = i / 30 * 2 * PI; return [93 + Math.cos(a) * 2.2, 14 + Math.cos(a) * 7, -12 + Math.sin(a) * 7.4]; }), 0.62, 8, true); k.r(93.4, 12, -14.4, 96, 16, -9.6, 1, 3); k.b(92.9, 13.5, -19, 93.9, 14.6, -5, 0.3);
  for (const s of [-1, 1]) k.m(KREM, 0.9, 0, PLST, 0.7).t([[120, 8, s * 26.6], [108, 30, s * 26], [95, 49.4, s * 25]], 1.5, 8);
  k.m(KREM, 0.9, 0, PLST, 0.8).b(93, 48.6, -26, 97, 52.6, 26, 0.8); k.m(0x121316, 0.4, 0, PLAST).r(91, 42.4, -6.4, 92.6, 46.4, 6.4, 0.7, 3); k.m(0xaab9c6, 0.03, 1, KOV).b(90.9, 42.9, -5.8, 91.05, 45.9, 5.8, 0.02); k.m(0x121316, 0.5, 0, PLAST).t([[92.4, 46, 0], [95, 49, 0]], 0.4, 8);
  k.m(0x0f1012, 0.95, 0, PLST, 0.5).b(-60, -16, -27, 104, -14, 27, 0.1);
}

function klec(k, lv) { // vanička, hračky, domeček, misky; mříže jsou zvlášť
  const seg = [10, 16, 26, 40][lv];
  // vanička s oblým okrajem
  const rim = (ax, a, b, c) => { const P = [[-1.6, 0.1], [1.6, 0.35], [2.05, 0.55], [2.25, 0.25], [2.2, -0.25], [1.95, -0.5], [1.4, -0.42], [-0.9, -0.25]], pr = P.map(([y, z]) => [y, z]); k.m(RUZ, 0.26, 0, HLADKY, 0.95); const q = new Kit(); q.c = k.c; q.a = k.a; q.p(pr, a, b, [0, 0.5, 9], 1); q.p([...pr].map(([y, z]) => [y, z]), a, b, [0, 0.5, -9], 1); const e = q.list; for (const g0 of e) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(g0.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(g0.n), 3)); g.setIndex(Array.from(g0.i)); if (ax === 'x') g.translate(0, 0, c); else g.rotateY(PI / 2).translate(c, 0, 0); k.g(g); } };
  rim('x', -24.5, 46.5, -17.3); rim('x', -24.5, 46.5, 17.3); rim('z', -17.3, 17.3, 46.3); rim('z', -17.3, 17.3, -24.3);
  for (const [x, z] of [[-24.3, -17.3], [-24.3, 17.3], [46.3, -17.3], [46.3, 17.3]]) k.m(RUZ, 0.26, 0, HLADKY).l([[0.55, -1.6], [0.6, 1.5], [0.72, 2], [0.5, 2.3], [0, 2.32]], x, 0, z, 16);
  for (const x of [-4, 26]) for (const s of [-1, 1]) { k.m(0xf3eff0, 0.35, 0, HLADKY).r(x - 0.9, 0.3, s * 17.9 - 0.25, x + 0.9, 2.7, s * 17.9 + 0.25, 0.22, 2); k.r(x - 0.55, 2.4, s * 17.6 - 0.2, x + 0.55, 3, s * 17.6 + 0.35, 0.15, 2); }
  // dutá kůra: tunel
  { const N = seg + 8, out = [], inn = [], nz = 9; for (let j = 0; j <= nz; j++) { const z = -3.6 + 7.2 * j / nz, o = [], q = []; for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, w = 1 + 0.035 * Math.sin(a * 7 + j) + 0.03 * Math.sin(a * 13 + j * 2.3), e = Math.sin(a * 3 + 1) * 0.12 * (j % nz ? 1 : 2.4); o.push([Math.cos(a) * 2.75 * w, Math.sin(a) * 2.75 * w, z + (j === 0 || j === nz ? e : 0)]); q.push([Math.cos(a) * 2.3, Math.sin(a) * 2.3, z + (j === 0 || j === nz ? e : 0)]); } out.push(o); inn.push(q); }
    const tubeG = (rs, flip) => { const pos = rs.flat(2), ix = []; for (let i = 0; i < rs.length - 1; i++) for (let a = 0; a < N; a++) { const b = (a + 1) % N, A = i * N + a, B = i * N + b, C = A + N, D = B + N; if (flip) ix.push(A, C, B, B, C, D); else ix.push(A, B, C, B, D, C); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
    k.at(-11, FLOOR + 2.2, 0); k.m(0x8a5f3c, 1, 0, KURA, 0.9).g(tubeG(out, false)); k.m(0xd7a869, 0.8, 0, DREVO + 2, 0.6).g(tubeG(inn, true)); k.m(0xe0b87c, 0.8, 0, DREVO, 0.95); for (const j of [0, nz]) k.g(tubeG(j ? [out[j], inn[j]] : [inn[j], out[j]], false)); k.at(); }
  // dřevěné kostky
  for (const [x, y, z, c] of [[0, 0, -14.2, 0xc8433e], [2.6, 0, -13.6, 0x3b78b8], [1.2, 2.4, -13.9, 0xe0ab2c]]) { k.at(x, FLOOR + 1.2 + y, z, 0, (x * 7) % 0.6, 0); k.m(c, 0.42, 0, DREVO).r(-1.2, -1.2, -1.2, 1.2, 1.2, 1.2, 0.16, 2); k.m(0xf0dcb4, 0.6, 0, DREVO); for (const [a, b] of [[0, 1.21], [PI / 2, 0]]) { k.at(x, FLOOR + 1.2 + y, z, 0, (x * 7) % 0.6 + a, 0); k.r(-0.62, -0.62, 1.16, 0.62, 0.62, 1.24, 0.05, 1); k.r(-0.62, -0.62, -1.24, 0.62, 0.62, -1.16, 0.05, 1); } } k.at();
  // míček
  k.m(0x7e5bd0, 0.3, 0, HLADKY).s(37, FLOOR + 1.5, -9, 1.5, 1, 1, 1, seg + 8); for (let i = 0; i < 3; i++) k.m(0xf2eefc, 0.3, 0, HLADKY).g(new THREE.TorusGeometry(1.48, 0.07, 6, 48).rotateY(i * PI / 3 + 0.3).rotateZ(0.4).translate(37, FLOOR + 1.5, -9));
  // žebřík z větviček
  k.at(42.6, FLOOR + 5.2, -8, 0, 0, -0.5); k.m(0xa97a4a, 0.85, 0, DREVO + 1); for (const z of [-1.4, 1.4]) k.t(Array.from({ length: 9 }, (_, i) => [Math.sin(i * 1.3 + z) * 0.06, -6 + i * 1.5, z + Math.sin(i * 0.9) * 0.05]), 0.24, 8); k.m(0xc99a63, 0.85, 0, DREVO + 2); for (let i = 0; i < 6; i++) k.t([[0, -5 + i * 2, -1.75], [0, -5 + i * 2 + 0.03, 0], [0, -5 + i * 2, 1.75]], 0.19, 8); k.at();
  // domeček z prken se šindelovou stříškou
  for (let i = 0; i < 5; i++) { const y = FLOOR + i * 1.2, c = [0xc08a50, 0xb98049, 0xc8935a, 0xb57c46, 0xc28c54][i]; k.m(c, 0.72, 0, DREVO, 0.75 + i * 0.05); k.r(21.3, y, -14.5, 31, y + 1.17, -13.9, 0.12, 2).r(21.3, y, -6.6, 31, y + 1.17, -6, 0.12, 2).r(30.4, y, -14.3, 31, y + 1.17, -6.2, 0.12, 2); if (i < 3) { k.r(21, y, -14.4, 21.6, y + 1.17, -11.8, 0.12, 2).r(21, y, -8.4, 21.6, y + 1.17, -6.1, 0.12, 2); } else k.r(21, y, -14.4, 21.6, y + 1.17, -6.1, 0.12, 2); }
  k.m(0x150d08, 1, 0, GUMA, 0.3).b(21.5, FLOOR, -12, 21.7, FLOOR + 3.7, -8.2, 0.01); k.m(0x94653a, 0.7, 0, DREVO).t([[20.95, FLOOR, -11.9], [20.95, FLOOR + 2.4, -11.9], [20.95, FLOOR + 3.4, -11.2], [20.95, FLOOR + 3.7, -10.1], [20.95, FLOOR + 3.4, -9], [20.95, FLOOR + 2.4, -8.3], [20.95, FLOOR, -8.3]], 0.22, 8);
  { const top = new V3(26, FLOOR + 10.5, -10.25), B = 6.9, yb = FLOOR + 5.9; for (let s = 0; s < 4; s++) { const a = s * PI / 2, rows = 7; for (let r = 0; r < rows; r++) { const u0 = r / rows, u1 = (r + 1.35) / rows, h0 = B * (1 - u0), y0 = yb + (top.y - yb) * u0, h1 = B * (1 - Math.min(1, u1)), y1 = yb + (top.y - yb) * Math.min(1, u1), n = Math.max(1, Math.round(h0 * 1.1)); for (let j = 0; j < n; j++) { const t0 = -1 + 2 * j / n, t1 = -1 + 2 * (j + 1) / n, v = hash(s * 31 + r * 7, j), P = (t, h, y, o) => { const x = h + o, z = t * h; return [26 + Math.cos(a) * x - Math.sin(a) * z, y, -10.25 + Math.sin(a) * x + Math.cos(a) * z]; }; col.setHSL(0.008 + v * 0.02, 0.62, 0.27 + v * 0.09); k.m(col.getHex(), 0.55, 0, DREVO, 0.95); const e = 0.03, A = P(t0 + e, h0, y0, 0.26), C = P(t1 - e, h0, y0, 0.26), D = P(t1 - e, h1, y1, 0.06), E = P(t0 + e, h1, y1, 0.06); k.quad(C, A, E, D); const d = 0.24; k.quad(A, C, [C[0], C[1] - d, C[2]], [A[0], A[1] - d, A[2]]); k.quad([C[0], C[1] - d, C[2]], C, D, [D[0], D[1] - d, D[2]]); k.quad(A, [A[0], A[1] - d, A[2]], [E[0], E[1] - d, E[2]], E); } } } k.m(0x8c2420, 0.5, 0, HLADKY).s(26, FLOOR + 10.5, -10.25, 0.45); k.m(0x6e4526, 0.8, 0, DREVO, 0.5).b(20.4, FLOOR + 5.7, -15.1, 31.6, FLOOR + 6, -5.4, 0.1); }
  // miska s jídlem: keramika plná zrní
  k.m(0x5f9fd0, 0.14, 0, HLADKY).l([[0, 0], [2.3, 0], [2.5, 0.12], [2.85, 1.15], [2.95, 1.35], [2.85, 1.48], [2.66, 1.4], [2.5, 1.0], [0, 0.9]], 23, FLOOR, 10.5, seg + 16); k.m(0xf3f0e6, 0.16, 0, HLADKY).l([[2.83, 1.02], [2.89, 1.06], [2.95, 1.22]], 23, FLOOR, 10.5, seg + 16);
  { const C = [0xd9a441, 0x8a5a2c, 0xc8b06a, 0x7e8f45, 0xb96d33, 0xe3c98a]; for (let i = 0; i < [70, 130, 220, 420][lv]; i++) { const a = i * 2.4, u = Math.sqrt(hash(i, 1)), r = u * 2.5, y = FLOOR + 1.15 + (1 - u * u) * 0.95; k.at(23 + Math.cos(a) * r, y, 10.5 + Math.sin(a) * r, hash(i, 2) * 6, hash(i, 3) * 6, hash(i, 4) * 6); k.m(C[Math.floor(hash(i, 5) * 6)], 0.7, 0, HLADKY, 0.7 + hash(i, 6) * 0.3).s(0, 0, 0, 0.2 + hash(i, 7) * 0.1, 1.5, 0.8, 1, 6); } k.at(); k.m(0xb98a45, 0.9, 0, PILINY, 0.5).s(23, FLOOR + 1.0, 10.5, 2.5, 1, 0.38, 1, 18); }
  // napáječka: víčko, nerezová trubička s kuličkou a držák
  k.at(9, 12, 15.6, -0.25, 0, 0); k.m(0x2a62a3, 0.3, 0, HLADKY).l([[0, -5.7], [0.9, -5.6], [1.1, -5], [1.6, -4.9], [1.66, -4.2], [1.66, -3.9], [1.5, -3.8]], 0, 0, 0, seg); for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI; k.b(Math.cos(a) * 1.66 - 0.06, -4.85, Math.sin(a) * 1.66 - 0.06, Math.cos(a) * 1.66 + 0.06, -4, Math.sin(a) * 1.66 + 0.06, 0.02); } k.m(CHROM, 0.16, 1, KOV).t([[0, -5.4, 0], [0, -6.1, -0.4], [0, -7.6, -1.9]], 0.26, 10).s(0, -7.66, -1.96, 0.2); k.t(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 2 * PI; return [Math.cos(a) * 1.62, 1.2, Math.sin(a) * 1.62]; }), 0.13, 6, true); k.at();
}

// mříže: chromovaný drát, všechny svislé kusy jedním voláním
function mrize(k, lv) {
  const B = [], Y = FLOOR, seg = [6, 8, 12, 16][lv]; for (let x = -24; x <= 46; x += 3.5) B.push([x, -17], [x, 17]); for (let z = -13.5; z <= 13.6; z += 3.375) B.push([46, z], [-24, z]);
  k.m(CHROM, 0.17, 1, KOV); for (const [x, z] of B) k.t([[x, Y + 1.6, z], [x, Y + 18, z], [x, Y + 36, z]], 0.13, seg);
  const ring = (y, r) => { const c = 1.2, P = [], A = (cx, cz, a0) => { for (let i = 0; i <= 4; i++) { const a = a0 + i / 4 * PI / 2; P.push([cx + Math.cos(a) * c, y, cz + Math.sin(a) * c]); } }; A(46.1 - c, 17.1 - c, 0); A(-24.1 + c, 17.1 - c, PI / 2); A(-24.1 + c, -17.1 + c, PI); A(46.1 - c, -17.1 + c, PI * 1.5); k.t(P, r, seg, true); }; for (const y of [Y + 2.2, 9, 24, Y + 36]) ring(y, 0.2);
  for (let x = -24; x <= 46; x += 3.5) k.t([[x, Y + 36, -17], [x, Y + 36, 0], [x, Y + 36, 17]], 0.12, seg); k.t([[-24, Y + 36.2, 0], [46, Y + 36.2, 0]], 0.18, seg);
}

function kolecko(V, k, lv) { // všechno, co se točí, jsou dva kusy: plast a průhledný běhoun
  const R = 12, H = 4.3, big = [56, 80, 140, 200][lv], s2 = [6, 8, 14, 18][lv];
  k.m(RUZ, 0.24, 0, HLADKY); for (const z of [-H, H]) { k.g(new THREE.TorusGeometry(R + 0.06, 0.34, s2, big).translate(0, 0, z)); k.m(0xf6c3d6, 0.24, 0, HLADKY).g(new THREE.TorusGeometry(R + 0.4, 0.09, 6, big).translate(0, 0, z + Math.sign(z) * 0.06)); k.m(RUZ, 0.24, 0, HLADKY); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; k.at(0, 0, -H - 0.1, 0, 0, a); k.t([[0, 0.9, 0], [0, 4, -0.08], [0, 8, 0], [0, 11.9, 0.1]], (u) => 0.42 - u * 0.14, 10); } k.at();
  k.m(0xf3c6d6, 0.24, 0, HLADKY).l([[0, -0.75], [0.7, -0.72], [1.1, -0.5], [1.25, 0], [1.2, 0.5], [0.8, 0.62], [0, 0.65]], 0, 0, -H - 0.35, 28, PI / 2); k.m(CHROM, 0.15, 1, KOV).l([[0, -0.2], [0.35, -0.18], [0.42, 0], [0.35, 0.16]], 0, 0, -H + 0.35, 18, PI / 2);
  k.m(0xe9eef2, 0.3, 0, HLADKY); for (let i = 0; i < 60; i++) { const a = i / 60 * 2 * PI, x = Math.sin(a) * (R - 0.02), y = -Math.cos(a) * (R - 0.02); k.t([[x, y, -H], [x, y, 0], [x, y, H]], 0.12, lv > 1 ? 10 : 7); }
  void V;
}

// stromy: karty s opravdovým listím rozestavěné po koruně, osvětlené jako koule
function stromy(V, lv) {
  const list = V.pryc(new THREE.MeshStandardMaterial({ alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1 })); list.userData.hdInfo = { own: true }; list.fog = false; const lu = { tL: { value: null }, uMa: { value: 0 }, uDim: shared.uHdDim };
  list.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, shared, lu); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec2 vU; varying vec3 vC, vBw; attribute vec3 aC;').replace('#include <project_vertex>', '#include <project_vertex>\n vU = uv; vC = aC * aC * instanceColor; vBw = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n varying vec2 vU; varying vec3 vC, vBw; uniform sampler2D tL, uHdSkyLut; uniform float uMa, uDim; ${SKY_FN}`).replace('#include <color_fragment>', 'vec4 tl = uMa > 0.5 ? texture2D(tL, vU, -0.7) : vec4(vec3(0.3), step(length(fract(vU * 2.0) - 0.5) + 0.12 * sin(vU.x * 70.0) * sin(vU.y * 64.0), 0.36)); if (tl.a < 0.38) discard; diffuseColor = vec4(vC * (0.35 + tl.g * 3.0), 1.0);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <opaque_fragment>', 'outgoingLight += vC * 0.1 * uDim; ' + OPAR + '\n #include <opaque_fragment>'); }; list.customProgramCacheKey = () => 'hdb-list';
  const foto = () => { const S = SCAN.now(); if (S && S.leaf) { lu.tL.value = S.leaf; lu.uMa.value = 1; } };
  const strom = (jeh) => { const n = [26, 40, 64, 110][lv], pos2 = [], nor = [], uv = [], cs = [], ii = []; const A = new V3(), B = new V3(), E = new THREE.Euler(), Q = new THREE.Quaternion(); for (let i = 0; i < n; i++) { const a = i * 2.4, t = (i + 0.5) / n; let c, s; if (jeh) { const y = t; c = [Math.cos(a) * (1 - y) * 3.6 * (0.55 + 0.45 * hash(i)), 3 + y * 20, Math.sin(a) * (1 - y) * 3.6 * (0.55 + 0.45 * hash(i))]; s = 1.7 + (1 - y) * 3.2; } else { const y = 1 - 2 * t, r = Math.sqrt(1 - y * y) * (0.55 + 0.5 * hash(i, 3)); c = [Math.cos(a) * r * 6.2, 14 + y * 6.6, Math.sin(a) * r * 6.2]; s = 4.4 + hash(i, 4) * 1.6; } E.set((hash(i, 5) - 0.5) * 1.2 - (jeh ? 0.5 : 0), a + hash(i, 6), (hash(i, 7) - 0.5) * 1.2); Q.setFromEuler(E); const o = pos2.length / 3, qu = Math.floor(hash(i, 8) * 4), u0 = (qu % 2) * 0.5, v0 = Math.floor(qu / 2) * 0.5, sh = 0.72 + 0.28 * (jeh ? t : 1 - t) + (hash(i, 9) - 0.5) * 0.2;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { A.set(x * s, y * s * (jeh ? 0.7 : 1), 0).applyQuaternion(Q); pos2.push(c[0] + A.x, c[1] + A.y, c[2] + A.z); B.set(c[0] + A.x * 0.5, (c[1] - (jeh ? 9 : 12)) * 0.7 + A.y * 0.5 + 1.5, c[2] + A.z * 0.5).normalize(); nor.push(B.x, B.y, B.z); uv.push(u0 + (x + 1) * 0.25, v0 + (y + 1) * 0.25); cs.push(sh, sh, sh); } ii.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(ii); return g; };
  foto(); return { list, strom, foto };
}

// krajina se opakuje po P jednotkách; dva stejné kusy za sebou ujíždějí dozadu
const P = 480;
const vlna = (x, a, f) => Math.sin(x / P * 2 * PI * a + f);
function vyska(x, z) { const d = Math.max(0, Math.abs(z) - 66), s = z > 0 ? 1.7 : 0, k = Math.min(1, d / 170); return -14 + k * (13 + 7 * vlna(x, 2, s) + 6 * vlna(x, 3, 1 + s + z * 0.012) + 3 * vlna(x, 7, z * 0.03)) * (1 + k * 0.9) + (d > 0 ? Math.min(1, d / 30) * 1.2 * vlna(x, 11, z * 0.09) : 0); }
function krajina(V, lv) {
  const KR = povrch(std({}), { klic: 'zem' + lv, holy: true, okoli: OKOLI_VEN + 'uniform float uJede; uniform sampler2D tAsf, tTra; uniform float uFoto;', uni: { uJede: stinPred, tAsf: { value: null }, tTra: { value: null }, uFoto: { value: 0 }, uHdSkyLut: shared.uHdSkyLut }, konec: OPAR,
    povrch: `{ vec2 q = vec2(vBp.x, vBp.z); float az = abs(q.y); vec3 m1 = texture2D(tMac, q * 0.011).rgb, m2 = texture2D(tMac, q * 0.07).rgb, m3 = texture2D(tMac, q * 0.31).rgb; vec3 c;
      if (az < 62.0) { float y = q.y; c = vec3(0.062, 0.064, 0.068) * (0.75 + m3.r * 0.35 + m2.g * 0.3); float tr = sst(3.0, 1.0, abs(abs(y) - 5.0)) * 0.1; c *= 1.0 - tr; bR = 0.86; float ln = sst(0.55, 0.4, abs(az - 31.0)) + sst(0.5, 0.35, abs(y + 29.5)) * 0.0 + sst(0.45, 0.32, abs(y - 0.0)) * 0.0; float mid = sst(0.5, 0.38, abs(y + 28.6)) * step(0.42, fract(q.x / 30.0)); ln = max(sst(0.5, 0.38, abs(y - 32.5)), max(mid, sst(0.5, 0.38, abs(y + 57.5)))); c = mix(c, vec3(0.62) * (0.8 + m3.g * 0.3), ln * (0.75 + m2.b * 0.25)); float gr = max(sst(34.5, 36.5, y + (m2.r - 0.5) * 3.0), sst(59.0, 61.0, -y + (m2.r - 0.5) * 3.0)); c = mix(c, mix(vec3(0.16, 0.145, 0.12), vec3(0.085, 0.125, 0.035), sst(0.35, 0.6, m2.g + gr * 0.2)) * (0.6 + m3.b * 0.8), gr); }
      else { // pole a louky
        vec2 w = q + (m1.rg - 0.5) * 26.0; vec2 cell = vec2(w.x / 60.0, (az - 66.0) / 44.0); vec2 id = floor(cell); id.x = mod(id.x, 8.0); float h = fract(sin(dot(id + step(0.0, q.y) * 17.0, vec2(12.99, 78.23))) * 43758.5); vec3 g1 = vec3(0.095, 0.15, 0.035), g2 = vec3(0.16, 0.2, 0.06), wh = vec3(0.44, 0.34, 0.13), rp = vec3(0.5, 0.42, 0.05), br = vec3(0.2, 0.14, 0.085); c = h < 0.34 ? g1 : h < 0.58 ? g2 : h < 0.78 ? wh : h < 0.88 ? rp : br; float fu = sin((h > 0.5 ? q.x : q.y) * 1.9) * 0.5 + 0.5; c *= 0.72 + m2.g * 0.45 + m3.r * 0.2; c *= 1.0 - fu * 0.12 * sst(160.0, 50.0, length(vBw - cameraPosition)); vec2 ed = min(fract(cell), 1.0 - fract(cell)) * vec2(60.0, 44.0); c = mix(vec3(0.05, 0.085, 0.025), c, sst(0.6, 2.4, min(ed.x, ed.y) + (m2.r - 0.5) * 2.0)); bR = 1.0; }
      diffuseColor.rgb = c; bN = vec3(m3.r - 0.5, 0.0, m3.g - 0.5) * 0.35; bM = 0.0; }` });
  const BU = povrch(std({}), { klic: 'domy' + lv, okoli: OKOLI_VEN, uni: { uHdSkyLut: shared.uHdSkyLut }, konec: OPAR }); V.pryc(KR, BU);
  // zem
  const nx = [60, 80, 120, 160][lv], zs = [-62, -58, -28, 32, 36, 62].map((z) => z), far = [-290, -240, -195, -160, -132, -110, -92, -78, -68]; const rowZ = [...far, ...zs, ...far.map((z) => -z).reverse()]; const pos = [], ix = []; for (let i = 0; i <= nx; i++) for (const z of rowZ) { const x = i / nx * P; pos.push(x, vyska(x, z), z); } const m = rowZ.length; for (let i = 0; i < nx; i++) for (let j = 0; j < m - 1; j++) { const A = i * m + j, B = A + 1, C = A + m, D = C + 1; ix.push(A, B, C, B, D, C); }
  const zg = new THREE.BufferGeometry(); zg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); zg.setIndex(ix); zg.computeVertexNormals(); { const n = zg.attributes.normal; for (let j = 0; j < m; j++) { const a = j, b = nx * m + j; for (let q = 0; q < 3; q++) { const v = (n.array[a * 3 + q] + n.array[b * 3 + q]) / 2; n.array[a * 3 + q] = n.array[b * 3 + q] = v; } } }
  const k = new Kit(); k.m(0xffffff, 1, 0, HLADKY).g(zg); const geo = k.build();
  // domky, sloupky u silnice, svodidla, ploty a dráty
  const D = { l: new Kit(), r: new Kit() }, WALL = [0xe9dfc8, 0xf1ece0, 0xd9c49a, 0xcfd6d2, 0xe3b98f, 0xefe3a9], ROOF = [0x8f3e2b, 0x7a3527, 0x5b4038, 0xa04a30];
  const dum = (q, x, z, i, s) => { const w = 15 + hash(i) * 8, d = 12 + hash(i, 2) * 5, h = 9 + hash(i, 3) * 5, y = vyska(((x % P) + P) % P, z) - 1, rh = 6 + hash(i, 4) * 3, a = Math.round(hash(i, 5)) * PI / 2; q.at(x, y, z, 0, a, 0); q.m(WALL[Math.floor(hash(i, 6) * 6)], 0.95, 0, OMITKA).b(-w / 2, 0, -d / 2, w / 2, h, d / 2, 0.1); q.e([[-d / 2, h], [d / 2, h], [0, h + rh]], -w / 2, w / 2); const g = q.list.pop(); { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(g.p, 3)); gg.setAttribute('normal', new THREE.BufferAttribute(g.n, 3)); if (g.i) gg.setIndex(new THREE.BufferAttribute(g.i, 1)); const M = q.mx; gg.applyMatrix4(M.clone().invert()); gg.rotateY(PI / 2); q.g(gg); }
    q.m(ROOF[Math.floor(hash(i, 7) * 4)], 0.85, 0, OMITKA); const E = 1.1, sl = rh / (d / 2); for (const e of [-1, 1]) { const A = [-w / 2 - 0.8, h - E * sl, e * (d / 2 + E)], B = [w / 2 + 0.8, h - E * sl, e * (d / 2 + E)], C = [w / 2 + 0.8, h + rh + 0.3, 0], F = [-w / 2 - 0.8, h + rh + 0.3, 0]; if (e > 0) q.quad(A, B, C, F); else q.quad(B, A, F, C); } q.m(0x7b4a38, 0.9, 0, OMITKA).b(w * 0.2, h + rh * 0.5, -d * 0.18, w * 0.2 + 1.5, h + rh + 1.6, -d * 0.18 + 1.5, 0.05);
    for (const e of [-1, 1]) for (let j = -1; j <= 1; j++) for (const yy of h > 11 ? [2, 7.6] : [3]) { q.m(0xf4f2ec, 0.6, 0, HLADKY).b(j * w * 0.3 - 1.4, yy - 0.2, e * (d / 2 + 0.05) - 0.1, j * w * 0.3 + 1.4, yy + 3.2, e * (d / 2 + 0.05) + 0.1, 0.02); q.m(0x2b3a47, 0.06, 0.3, HLADKY).b(j * w * 0.3 - 1.15, yy, e * (d / 2 + 0.1) - 0.1, j * w * 0.3 + 1.15, yy + 3, e * (d / 2 + 0.1) + 0.1, 0.01); } q.at(); void s; };
  let id = 1; for (const s of [-1, 1]) for (const [cx, n] of [[70, 9], [255, 6], [390, 8]]) for (let j = 0; j < n; j++) { const x = cx + (hash(id, 11) - 0.5) * 110, z = s * (88 + hash(id, 12) * 70 + (cx === 255 ? 30 : 0)); dum(s < 0 ? D.l : D.r, x, z, id, s); id++; }
  // kostelík v jedné vsi
  { const q = D.l, x = 92, z = -150, y = vyska(x, z) - 1; q.m(0xf2ead6, 0.95, 0, OMITKA).b(x - 5, y, z - 5, x + 5, y + 30, z + 5, 0.1).b(x + 5, y, z - 7, x + 28, y + 15, z + 7, 0.1); q.m(0x4c6a5d, 0.6, 0.2, OMITKA).g(new THREE.ConeGeometry(7.4, 15, 4).rotateY(PI / 4).translate(x, y + 37.5, z)); q.m(0x8f3e2b, 0.85, 0, OMITKA); q.quad([x + 5, y + 15, z + 7.6], [x + 28.6, y + 15, z + 7.6], [x + 28.6, y + 22, z], [x + 5, y + 22, z]).quad([x + 28.6, y + 15, z - 7.6], [x + 5, y + 15, z - 7.6], [x + 5, y + 22, z], [x + 28.6, y + 22, z]); q.m(0xf2f0e8, 0.4, 0, HLADKY).l([[0, 0], [1.9, 0.05], [2, 0.2]], x, y + 23, z + 4.95, 24, PI / 2); }
  for (const q of [D.l, D.r]) { const s = q === D.l ? -1 : 1, zz = s < 0 ? -61.5 : 37.6; for (let x = 15; x < P; x += 30) { q.m(0xf1f1ee, 0.5, 0, HLADKY).r(x - 0.5, -14.2, zz - 0.25, x + 0.5, -8.6, zz + 0.25, 0.2, 2); q.m(0x141517, 0.5, 0, HLADKY).b(x - 0.52, -10.2, zz - 0.27, x + 0.52, -9.1, zz + 0.27, 0.05); q.m(s > 0 ? 0xe07a1c : 0xe9edf0, 0.3, 0, SVIT).b(x - 0.25, -9.95, zz - 0.3, x + 0.25, -9.35, zz + 0.3, 0.02); } }
  { const q = D.l; q.m(0xaab0b5, 0.4, 0.85, KOV); q.p([[-10.6, -63.6], [-10.2, -63.1], [-9.7, -63.5], [-9.2, -63.1], [-8.8, -63.6]], 0, P, [0, -9, 0]); for (let x = 5; x < P; x += 12) q.b(x - 0.2, -15, -64, x + 0.2, -9, -63.6, 0.03);
    for (let x = 40; x < P; x += 96) { const y = vyska(x, -84); q.m(0x6d5640, 0.95, 0, DREVO + 1).l([[0.55, 0], [0.38, 30]], x, y - 1, -84, 8).b(x - 0.25, y + 25, -87.6, x + 0.25, y + 25.7, -80.4, 0.05); q.m(0x22262a, 0.6, 0, HLADKY); for (const d of [-3.2, 3.2]) { const pts = []; for (let j = 0; j <= 8; j++) { const u = j / 8, X = x + u * 96, yb = vyska(x, -84) + (vyska((x + 96) % P, -84) - vyska(x, -84)) * u + 26; pts.push([X, yb - Math.sin(u * PI) * 3.2, -84 + d]); } q.t(pts, 0.09, 4); } } }
  const { list, strom, foto } = stromy(V, lv);
  const LG = [strom(false), strom(true)], TG = (() => { const q = new Kit(); q.m(0x5b4632, 1, 0, KURA, 0.8).l([[0.95, -1.5], [0.62, 2], [0.5, 9], [0.2, 15]], 0, 0, 0, 7); return q.build(); })();
  const mista = { l: [[], []], r: [[], []] }; const nT = [40, 54, 120, 200][lv]; for (let i = 0; i < nT; i++) { const s = i % 2 ? 1 : -1, blizko = i < nT * 0.3, les = hash(i, 20) < 0.5, x = les && !blizko ? [30, 190, 330, 440][Math.floor(hash(i, 21) * 4)] + (hash(i, 22) - 0.5) * 70 : hash(i, 22) * P, z = s * (blizko ? (s > 0 ? 50 : 72) + hash(i, 23) * 16 : 100 + hash(i, 23) * 150), jeh = hash(i, 24) < (blizko ? 0.15 : 0.45) ? 1 : 0; mista[s < 0 ? 'l' : 'r'][jeh].push([((x % P) + P) % P, z, 0.85 + hash(i, 25) * 0.55, hash(i, 26), i]); }
  // dva opakující se díly, zvlášť levá a pravá strana: u benzínky se pravá schová
  const dily = [0, 1].map(() => ({ g: new THREE.Group(), l: new THREE.Group(), r: new THREE.Group() })), geoL = D.l.build(), geoR = D.r.build();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new V3(0, 1, 0), C = new THREE.Color(), im = {}; for (const s of ['l', 'r']) im[s] = mista[s].flatMap((a, j) => { const o = new THREE.InstancedMesh(LG[j], list, a.length), t = new THREE.InstancedMesh(TG, BU, a.length); a.forEach(([x, z, sc, r, i], n) => { M.compose(new V3(x, vyska(x, z) - 0.6, z), Q.setFromAxisAngle(UP, r * 6.28), new V3(sc, sc * (0.9 + hash(i, 27) * 0.3), sc)); o.setMatrixAt(n, M); t.setMatrixAt(n, M); o.setColorAt(n, j ? C.setRGB(0.05 + r * 0.02, 0.085 + r * 0.025, 0.035) : C.setRGB(0.11 + r * 0.07, 0.17 + hash(i, 28) * 0.05, 0.035 + r * 0.02)); }); return [o, t]; });
  for (const [i, d] of dily.entries()) { const z = new THREE.Mesh(geo, KR); z.receiveShadow = true; d.g.add(z, d.l, d.r); d.l.add(new THREE.Mesh(geoL, BU)); d.r.add(new THREE.Mesh(geoR, BU)); for (const s of ['l', 'r']) for (const o of im[s]) { let q = o; if (i) { q = new THREE.InstancedMesh(o.geometry, o.material, o.count); q.instanceMatrix = o.instanceMatrix; q.instanceColor = o.instanceColor; } d[s].add(q); } d.g.traverse((o) => { o.renderOrder = o.material === list ? 3 : 2; if (o.isInstancedMesh) { o.computeBoundingSphere(); o.onBeforeRender = foto; } }); V.pridat(d.g); }
  return { dily, KR, BU };
}

// město za oknem: panelové domy a střechy, přijede s cedulí
function mesto(V, lv) {
  const fas = V.pryc(platno(256, 256, (g) => { g.fillStyle = '#d8d2c6'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = '#b9b3a8'; g.fillRect(x * 64, y * 64, 64, 2); g.fillRect(x * 64, y * 64, 2, 64); g.fillStyle = '#f2f0ea'; g.fillRect(x * 64 + 12, y * 64 + 14, 40, 34); const q = g.createLinearGradient(0, y * 64 + 16, 0, y * 64 + 46); q.addColorStop(0, '#51687c'); q.addColorStop(1, '#1f2b36'); g.fillStyle = q; g.fillRect(x * 64 + 14, y * 64 + 16, 17, 30); g.fillRect(x * 64 + 33, y * 64 + 16, 17, 30); if ((x * 3 + y * 5) % 4 === 0) { g.fillStyle = 'rgba(240,232,214,.75)'; g.fillRect(x * 64 + 14, y * 64 + 16, 36, 13); } if ((x + y) % 3 === 0) { g.fillStyle = '#8d8a84'; g.fillRect(x * 64 + 8, y * 64 + 46, 48, 12); } } })); fas.wrapS = fas.wrapT = THREE.RepeatWrapping;
  const mat = povrch(std({}), { klic: 'mesto', okoli: OKOLI_VEN + 'uniform sampler2D tFas; varying vec2 vUvB;', vrcholPars: 'varying vec2 vUvB;', vrchol: 'vUvB = uv;', uni: { tFas: { value: fas }, uHdSkyLut: shared.uHdSkyLut }, konec: OPAR, povrch: 'if (vBa.z > 0.62 && vBa.z < 0.64) { vec3 f = texture2D(tFas, vUvB).rgb; diffuseColor.rgb = vBc * f * 1.25; bR = mix(0.9, 0.1, step(f.r, 0.35)); }' }); V.pryc(mat);
  const k = new Kit(), C = [0xf0e4cb, 0xe6c8a4, 0xcfdbe2, 0xe9d9a8, 0xdce6d4, 0xe8c0b0]; for (let i = 0; i < (lv ? 14 : 9); i++) { const s = i % 2 ? 1 : -1, x = (i - 7) * 24, z = s * (78 + hash(i, 40) * 50), w = 34 + hash(i, 41) * 22, d = 16, h = 30 + Math.floor(hash(i, 42) * 5) * 9; k.m(C[i % 6], 0.9, 0, HLADKY); const g = new THREE.BoxGeometry(w, h, d).translate(x, h / 2 - 15, z), u = g.attributes.uv, n = g.attributes.normal; for (let j = 0; j < u.count; j++) { const a = Math.abs(n.getX(j)) > 0.5 ? d : w; if (Math.abs(n.getY(j)) > 0.5) u.setXY(j, 0.01, 0.01); else u.setXY(j, u.getX(j) * Math.round(a / 9) / 4, u.getY(j) * Math.round(h / 9) / 4); } k.g(g); k.m(0x70757a, 0.9, 0, OMITKA).b(x - w / 2 - 0.4, h - 15, z - d / 2 - 0.4, x + w / 2 + 0.4, h - 13.6, z + d / 2 + 0.4, 0.1).b(x - 3, h - 14, z - 3, x + 3, h - 9, z + 3, 0.1); }
  const m = V.kus(k, mat, { uv: true }); m.visible = false; return m;
}

function tunel(V) { // betonová klenba s obložením; pruhy světla od lamp běží s nimi
  const mat = V.pryc(new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uX: { value: 0 }, uK: { value: 0 }, tMac: spolecne.tMac, uJede: stinPred },
    vertexShader: 'varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
    fragmentShader: `varying vec3 vW; uniform float uX, uK, uJede; uniform sampler2D tMac; void main() { float sx = vW.x + uJede; vec3 m = texture2D(tMac, vec2(sx, vW.y + vW.z) * 0.012).rgb, m2 = texture2D(tMac, vec2(sx, vW.y) * 0.06).rgb; float px = mod(vW.x - uX + 18.0, 36.0) - 18.0, dy = vW.y - 24.0, l = exp(-abs(px) * 0.085) / (1.0 + dy * dy * 0.0035); vec3 c = mix(vec3(0.34, 0.33, 0.31), vec3(0.62, 0.62, 0.58), step(vW.y, 12.0)) * (0.6 + m.r * 0.5 + m2.g * 0.3);
      float j = abs(fract(sx / 24.0) - 0.5) * 24.0; c *= 0.45 + 0.55 * smoothstep(0.05, 0.3, j); if (vW.y < 12.0) { vec2 t = abs(fract(vec2(sx, vW.y) / 3.0) - 0.5); c *= 0.7 + 0.3 * smoothstep(0.5, 0.47, max(t.x, t.y)); } c *= vec3(1.0, 0.72, 0.38) * (0.05 + l * 1.5); if (vW.y < -12.0) c *= 0.35; gl_FragColor = vec4(c, uK);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`, transparent: true }));
  const pts = [[-62, -14], [-62, 6], [-56, 24], [-42, 38], [-22, 47], [0, 50], [22, 47], [38, 38], [47, 24], [50, 6], [50, -14], [-62, -14]], pos = [], ix = []; for (const x of [-170, 290]) for (const [z, y] of pts) pos.push(x, y + 14, z); const m = pts.length; for (let j = 0; j < m - 1; j++) ix.push(j, j + 1, j + m, j + 1, j + 1 + m, j + m); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 && v < 1 ? -14 : v)), 3)); g.setIndex(ix); mat.side = THREE.DoubleSide;
  const o = new THREE.Mesh(g, mat); o.visible = false; o.frustumCulled = false; V.pridat(o); return o;
}

function sklo(V) { // okna: odraz protějšího okna a klece, prach a pár otisků
  const mat = V.pryc(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tMac: spolecne.tMac, uSunW: shared.uHdSun, uDim: shared.uHdDim, uHdSkyLut: shared.uHdSkyLut, uJede: stinPred },
    vertexShader: 'varying vec3 vW, vN; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
    fragmentShader: `varying vec3 vW, vN; uniform sampler2D tMac, uHdSkyLut; uniform vec3 uSunW; uniform float uDim, uJede; ${SKY_FN} float S(float a, float b, float x) { return smoothstep(a, b, x); }
      void main() { vec3 v = normalize(vW - cameraPosition), n = normalize(vN); if (dot(n, v) > 0.0) n = -n; float c = -dot(n, v), f = 0.04 + 0.96 * pow(1.0 - c, 5.0); vec3 r = reflect(v, n); float t = 54.0 / max(abs(r.z), 0.05); vec2 h = vW.xy + r.xy * t; float k = abs(n.z) > 0.5 ? S(-44.0, -40.0, h.x) * S(74.0, 70.0, h.x) * S(6.0, 9.0, h.y) * S(49.0, 46.0, h.y) : 0.25; float tr = texture2D(tMac, vec2(h.x + uJede * 0.6, h.y) * 0.011).g; vec3 rc = mix(vec3(0.05, 0.05, 0.055), h.y < 17.0 ? vec3(0.13, 0.18, 0.07) * (0.6 + tr) : hdSky(vec3(r.x, abs(r.y) + 0.1, r.z)) * 0.8, k) * uDim;
        vec3 m = texture2D(tMac, vW.xy * 0.03).rgb, m2 = texture2D(tMac, vW.xy * vec2(0.19, 0.11)).rgb; float ed = min(min(vW.x + 41.5, 57.5 - vW.x), min(vW.y - 7.3, 47.6 - vW.y)); float du = (0.012 + 0.05 * S(0.5, 0.75, m.g) * m2.r + 0.05 * S(5.0, 0.0, ed) * m2.g) * (0.35 + 1.6 * pow(max(dot(v, uSunW), 0.0), 3.0)); float a = clamp(f * 1.25 + du, 0.0, 0.9); gl_FragColor = vec4((rc * f * 1.25 + vec3(0.95, 0.92, 0.86) * du * uDim) / a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  const g = new THREE.BufferGeometry(), p = [], n = [], q = (x0, x1, z, s) => { p.push(x0, 7.5, z, x1, 7.5, z, x1, 47.5, z, x0, 7.5, z, x1, 47.5, z, x0, 47.5, z); for (let i = 0; i < 6; i++) n.push(0, 0, s); }; for (const z of [-27, 27]) { q(-46, -26.5, z, -Math.sign(z)); q(-25.5, 58, z, -Math.sign(z)); q(61, 108, z, -Math.sign(z)); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); const o = new THREE.Mesh(g, mat); o.renderOrder = 1; return V.pridat(o);
}

function benzinka(V, mat) { // souřadnice stejné jako původní skupina, která stojí v [12, 0, 46]
  const k = new Kit(); k.at(12, 0, 46);
  k.m(0xf3f4f5, 0.35, 0, HLADKY).r(-34, 35.4, -12, 34, 40.5, 12, 0.5, 3); k.m(0xc8262c, 0.3, 0, HLADKY).b(-34.2, 36.6, -12.2, 34.2, 39.4, 12.2, 0.3); k.m(0xe9ebec, 0.7, 0, OMITKA, 0.9).b(-33, 35.1, -11, 33, 35.5, 11, 0.05); for (const x of [-22, -7, 7, 22]) for (const z of [-5, 5]) k.m(0xfff6e2, 0.45, 0, SVIT).b(x - 2.6, 34.95, z - 1.2, x + 2.6, 35.2, z + 1.2, 0.05);
  for (const x of [-26, 26]) { k.m(0xe4e7ea, 0.35, 0, HLADKY).r(x - 1.3, -14, 2.7, x + 1.3, 35.4, 5.3, 0.5, 3); k.m(0xc8262c, 0.3, 0, HLADKY).r(x - 1.35, 1, 2.65, x + 1.35, 4, 5.35, 0.5, 3); k.m(0xe7b71c, 0.5, 0, LAK).r(x - 2, -14, 2, x + 2, -9.5, 6, 0.4, 2); }
  for (const x of [-12, 12]) { k.m(0x8d9195, 0.9, 0, OMITKA, 0.8).r(x - 7, -14.3, -2.6, x + 7, -13.2, 2.6, 0.5, 2); k.m(0xf1f3f4, 0.3, 0, HLADKY).r(x - 2.7, -13.2, -1.7, x + 2.7, 8, 1.7, 0.5, 3); k.m(0xc8262c, 0.3, 0, HLADKY).r(x - 3, 7.4, -2, x + 3, 10.4, 2, 0.5, 3); k.m(0x11161b, 0.1, 0, HLADKY).r(x - 2, 1.6, -1.95, x + 2, 6.4, -1.6, 0.2, 2); k.m(0xbfe6c4, 0.16, 0, SVIT).b(x - 1.5, 4.4, -2.02, x + 1.5, 5.8, -1.9, 0.02).b(x - 1.5, 2.3, -2.02, x + 1.5, 3.6, -1.9, 0.02); k.m(0x2f5f9a, 0.3, 0, HLADKY).b(x - 2.4, -10, -1.9, x + 2.4, -1, -1.6, 0.1);
    for (let j = 0; j < 3; j++) { const X = x - 1.5 + j * 1.5, c = [0x1f8a46, 0x17191c, 0x2d6fc0][j]; k.m(c, 0.4, 0, HLADKY).r(X - 0.4, -0.8, -2.5, X + 0.4, 1.2, -1.7, 0.2, 2); k.m(0xaeb4b9, 0.3, 1, KOV).t([[X, -0.6, -2.3], [X, -1.6, -2.5], [X, -2.3, -2.1]], 0.12, 6); k.m(0x17191c, 0.6, 0, GUMA).t([[X, 1, -2.3], [X + 0.2, 2, -3.2], [X + 0.8, -5, -3.6], [X + 1, -9.5, -3.1], [X + 0.6, -10.2, -2.3], [X + 0.4, -7, -1.8]], 0.17, 7); } }
  // obchod s osvětlenou výlohou
  k.m(0xe2e4e5, 0.8, 0, OMITKA).b(-60, -14, 14.5, 60, -9, 17.5, 0.1).b(-60, 12, 14.5, 60, 16, 17.5, 0.1); for (let x = -60; x <= 60; x += 12) k.m(0x3a3f45, 0.35, 0.5, KOV).b(x - 0.3, -9, 14.6, x + 0.3, 12, 15.2, 0.05); k.m(0xc8262c, 0.35, 0, HLADKY).r(-60.5, 15.6, 13.9, 60.5, 21, 17.6, 0.4, 2); k.m(0xfff0d2, 0.07, 0, SVIT).b(-60, -9, 17, 60, 12, 17.2, 0.01);
  for (let x = -57; x < 58; x += 6) for (let r = 0; r < 4; r++) { k.m(0xb9b4aa, 0.7, 0, HLADKY, 0.7).b(x, -8 + r * 4.4, 16, x + 5.4, -7.7 + r * 4.4, 17, 0.02); for (let j = 0; j < (V.S.klic === 'realultra' ? 7 : 4); j++) { col.setHSL(hash(x, r * 9 + j), 0.55, 0.45); const w = V.S.klic === 'realultra' ? 0.72 : 1.25; k.m(col.getHex(), 0.5, 0, HLADKY, 0.9).b(x + 0.1 + j * w, -7.7 + r * 4.4, 16.1, x + w * 0.9 + j * w, -5.9 + r * 4.4 + hash(j, x + r) * 1.1, 16.9, 0.05); } }
  // totem s cenami
  k.m(0x33383d, 0.5, 0, LAK).r(40, -14, -7, 48, 26, -5, 0.5, 3); k.m(0xc8262c, 0.3, 0, HLADKY).b(40.4, 18, -7.15, 47.6, 25, -6.9, 0.1); k.m(0xffe2a0, 0.16, 0, SVIT); for (let j = 0; j < 3; j++) k.b(43, 11 - j * 5, -7.15, 47, 13.6 - j * 5, -6.95, 0.05);
  k.m(0x6f7377, 0.95, 0, OMITKA, 0.9).b(-90, -14.15, -11, 90, -13.9, 18, 0.02);
  k.at(); const o = V.kus(k, mat); o.visible = false; return o;
}

// bonus1.js předá: wheel (točí se samo), other (jméno v cedulce), signs, L
// bonus1.js: V = cesta(L); V.stary(() => ...) kolem původních kusů; nakonec V.hotovo({ wheel, signs })
export function cesta(L) {
  SCAN.use(101);
  let d = null; const stav = { s: 0, tk: 0, lampX: 0, mestoX: 1e9 };
  const V = vzhled(L, (V) => {
    const lv = uroven(), A = povrch(std({}), { klic: 'auto' + lv, okoli: OKOLI_AUTO0(lv), uni: { uJede: stinPred } }), W = povrch(std({}), { klic: 'auto' + lv, okoli: OKOLI_AUTO0(lv), uni: { uJede: stinPred }, mistni: false }), Ven = povrch(std({}), { klic: 'ven' + lv, okoli: OKOLI_VEN, uni: { uHdSkyLut: shared.uHdSkyLut }, konec: OPAR }); V.pryc(A, W, Ven);
    const k = new Kit(); interier(k, lv); const a = V.kus(k, A, { prijem: lv > 1 }); klec(k, lv); const b = V.kus(k, A, { stin: true }); mrize(k, lv); const c = V.kus(k, A, { stin: lv > 1, prijem: lv > 1 }); void a; void b; void c;
    // piliny: hustý podklad s hrbolky a stočené hobliny navrch
    { const nx = [40, 60, 90, 140][lv], nz = [20, 30, 46, 70][lv], g = new THREE.PlaneGeometry(70, 34, nx, nz).rotateX(-PI / 2).translate(11, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = Math.min(1, Math.min(Math.min(x + 24, 46 - x), 17 - Math.abs(z)) / 2.2); p.setY(i, FLOOR - 0.02 + (Math.sin(x * 0.7 + z * 0.4) * Math.sin(z * 0.9 - x * 0.2) * 0.1 - 0.08) * e + (1 - e) * 0.55); } g.computeVertexNormals(); k.m(0xe3bd7c, 1, 0, PILINY).g(g); V.kus(k, A); }
    { const n = [400, 800, 2400, 7000][lv], q = new Kit(); q.m(0xf6dcae, 0.9, 0, HLADKY); const C = []; for (let i = 0; i <= 6; i++) { const t = i / 6 * 4.2; C.push([Math.cos(t) * 0.2, Math.sin(t) * 0.2]); } const pos = [], ix = []; for (const [x, y] of C) pos.push(x, y, -0.16, x * 1.05, y, 0.16); for (let i = 0; i < 6; i++) { const o = i * 2; ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3, o, o + 1, o + 2, o + 1, o + 3, o + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const nn = []; for (const [x, y] of C) nn.push(...[0, 1].flatMap(() => { const q = new V3(x * 2.5, 1, 0).normalize(); return [q.x, q.y, 0]; })); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix); q.g(g); const curl = q.build(); q.m(0xe5bf82, 0.95, 0, DREVO).b(-0.42, -0.02, -0.1, 0.42, 0.02, 0.1, 0.005); const chip = q.build();
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), cc = new THREE.Color(); for (const [gg, cnt, up, sd] of [[curl, Math.round(n * 0.45), 0.08, 1], [chip, Math.round(n * 0.55), 0.03, 2]]) { const im = new THREE.InstancedMesh(gg, A, cnt); for (let i = 0; i < cnt; i++) { const x = -23.5 + hash(i, sd * 3) * 69, z = -16.5 + hash(i, sd * 5) * 33, s = (sd === 1 ? 0.3 : 0.5) + hash(i, sd * 7) * (sd === 1 ? 0.5 : 0.7); E.set((hash(i, 8) - 0.5) * (sd === 1 ? 1.1 : 0.7), hash(i, 9) * 6.28, (hash(i, 10) - 0.5) * (sd === 1 ? 1.1 : 0.7)); M.compose(new V3(x, FLOOR + up, z), Q.setFromEuler(E), new V3(s, s, s)); im.setMatrixAt(i, M); const v = 0.7 + hash(i, 11) * 0.5; im.setColorAt(i, cc.setRGB(v, v * (0.94 + hash(i, 12) * 0.06), v * (0.84 + hash(i, 13) * 0.16))); } im.receiveShadow = true; im.castShadow = false; im.computeBoundingSphere(); V.pridat(im); } }
    // seno: stébla
    { const n = [120, 240, 420, 900][lv], q = new Kit(); q.m(0xd9c065, 0.85, 0, HLADKY).t([[-1.1, 0, 0], [-0.3, 0.12, 0.05], [0.5, 0.08, -0.04], [1.2, -0.06, 0.04]], 0.035, 4); const im = new THREE.InstancedMesh(q.build(), A, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), cc = new THREE.Color(); for (let i = 0; i < n; i++) { const a = hash(i, 31) * 6.28, r = Math.sqrt(hash(i, 32)) * 2.5, y = (1 - (r / 2.6) ** 2) * 1.7 * hash(i, 33); E.set((hash(i, 34) - 0.5) * 1.2, hash(i, 35) * 6.28, (hash(i, 36) - 0.5) * 1.1); M.compose(new V3(-18 + Math.cos(a) * r, FLOOR + 0.1 + y, 7 + Math.sin(a) * r), Q.setFromEuler(E), new V3(1, 1, 1)); im.setMatrixAt(i, M); const v = 0.55 + hash(i, 37) * 0.6; im.setColorAt(i, cc.setRGB(v, v * (0.95 + hash(i, 38) * 0.15), v * 0.8)); } im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); V.pridat(im); }
    // kolečko
    kolecko(V, k, lv); const kolo = new THREE.Mesh(k.build(), W); kolo.castShadow = true; kolo.receiveShadow = true; kolo.userData.hdSkip = true; d.wheel.add(kolo); V.pryc(() => { kolo.removeFromParent(); kolo.geometry.dispose(); });
    { const m = V.pryc(povrch(std({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), { klic: 'pas' + lv, holy: true, okoli: OKOLI_AUTO0(lv), uni: { uJede: stinPred }, povrch: `{ float an = atan(vBp.x, -vBp.y) * 30.0 / 3.14159; vec2 q = vec2(an * 1.25, vBp.z); float f = abs(fract(an) - 0.5), rib = sst(0.34, 0.42, f); vec3 m = texture2D(tMac, q * 0.05).rgb, m2 = texture2D(tMac, q * vec2(0.35, 0.02)).rgb; diffuseColor.rgb = mix(vec3(0.42, 0.68, 0.82), vec3(0.62, 0.82, 0.9), m.r); float scr = sst(0.56, 0.7, m2.g) * 0.12; diffuseColor.a = 0.36 + rib * 0.14 + scr + sst(3.4, 4.3, abs(vBp.z)) * 0.18; bR = 0.22 + scr * 2.0 + m.g * 0.12; bN = vec3(0.0); }`, konec: 'float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0); diffuseColor.a = clamp(diffuseColor.a + fr * 0.35, 0.0, 0.92);' })), g = new THREE.CylinderGeometry(12.06, 12.06, 8.6, [64, 96, 140, 200][lv], 1, true).rotateX(PI / 2); k.m(0xffffff, 0.3, 0, HLADKY).g(g); const o = new THREE.Mesh(k.build(), m); o.receiveShadow = lv > 1; o.userData.hdSkip = true; d.wheel.add(o); V.pryc(() => { o.removeFromParent(); o.geometry.dispose(); }); }
    k.m(0xc4cad0, 0.32, 0.3, KOV).t([[2.2, -0.4, -6.6], [0.3, 11.6, -5.5]], 0.34, 12).t([[9.2, -0.4, -6.6], [0.5, 11.8, -5.5]], 0.34, 12).t([[1.2, 0, -6.7], [10.4, 0, -6.7]], 0.3, 10).l([[0, -0.5], [0.95, -0.45], [1, 0.4], [0, 0.5]], 0.2, 12, -5.5, 20, PI / 2); V.kus(k, A, { stin: false });
    // voda v napáječce a lahvička
    { const m = V.pryc(povrch(std({ transparent: true, depthWrite: false }), { klic: 'lahev' + lv, holy: true, okoli: OKOLI_AUTO0(lv), uni: { uJede: stinPred }, konec: 'float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5); diffuseColor.a = clamp((vBa.y > 0.0 ? 0.42 : 0.1) + fr * 0.7, 0.0, 0.95);' })); k.at(9, 12, 15.6, -0.25, 0, 0); k.m(0x8fc4de, 0.05, 0.01, HLADKY).l([[0, -3.7], [1.36, -3.6], [1.36, 1.3], [0, 1.32]], 0, 0, 0, 28); k.m(0xd8ecf6, 0.04, 0, HLADKY).l([[1.5, -3.9], [1.5, 2.9], [1.35, 3.5], [0.8, 3.95], [0, 4.05]], 0, 0, 0, 32); k.at(); const o = V.kus(k, m); o.renderOrder = 2; }
    sklo(V); const kr = krajina(V, lv), me = mesto(V, lv), tu = tunel(V), be = benzinka(V, Ven); V.ven = { kr, me, tu, be };
    // cedule: bílý plech s černým rámečkem, písmo a sloupky zůstávají
    for (const g of d.signs) { const z = g.children.find((o) => o.geometry && o.geometry.type === 'BoxGeometry'); const q = new Kit(); q.m(0x16181a, 0.4, 0, HLADKY).r(-11.2, 20.6, -0.16, 11.2, 27.4, 0.16, 0.14, 2); q.m(0xf4f5f3, 0.35, 0, HLADKY).r(-10.8, 21, -0.21, 10.8, 27, 0.1, 0.1, 2); q.m(0x9ba2a8, 0.4, 0.9, KOV); for (const x of [-6, 6]) q.l([[0.34, 0], [0.34, 26.4], [0, 26.5]], x, 0, 0.5, 12); const o = new THREE.Mesh(q.build(), Ven); o.userData.hdSkip = true; g.add(o); const old = g.children.filter((c) => c !== o && c.geometry && (c === z || c.geometry.type === 'CylinderGeometry')); for (const c of old) c.visible = false; V.pryc(() => { o.removeFromParent(); o.geometry.dispose(); for (const c of old) c.visible = true; }); }
    prijezd(V, 700, d.door); V.tik(rozmisti); rozmisti();
  });
  function rozmisti() { const v = V.ven; if (!v) return; const x = -190 - (stav.s % P); v.kr.dily.forEach((q, i) => { q.g.position.x = x + i * P; q.g.visible = stav.tk < 0.5 && !stav.konec; q.r.visible = !stav.stanice; }); v.tu.visible = stav.tk > 0.02 && !stav.konec; v.tu.material.uniforms.uK.value = Math.min(1, stav.tk * 2); v.tu.material.uniforms.uX.value = stav.lampX; v.be.visible = !!stav.stanice; v.me.visible = Math.abs(stav.mestoX) < 420 && stav.tk < 0.5 && !stav.stanice && !stav.konec; v.me.position.x = stav.mestoX; stinPred.value = stav.s % 4800; }
  V.stav = stav; V.kam = () => { if (V.real) rozmisti(); }; V.hotovo = (o) => { d = o; V.prepni(); }; return V;
}

// =====================================================================
// Domy: odjezd z Prahy a příjezd do Lemešan
// =====================================================================
const SKLO = 14, TASKY = 15, TRAVA = 16, CIHLA = 17;
function domMat(V, lv) {
  return V.pryc(povrch(std({}), { klic: 'dum' + lv, okoli: OKOLI_VEN, uni: { uHdSkyLut: shared.uHdSkyLut, tCih: { value: null } }, povrch: `{ int K = int(vBa.z * 16.0 + 0.5); vec3 an = abs(vBn), q = vBw; vec2 tu = an.y > 0.7 ? q.xz : an.x > an.z ? q.zy : q.xy; vec3 m = texture2D(tMac, tu * 0.023).rgb, m2 = texture2D(tMac, vec2(tu.x * 0.21, tu.y * 0.017)).rgb, m3 = texture2D(tMac, tu * 0.19).rgb;
    if (K == 14) { // okno: záclony, tmavý pokoj a odraz oblohy
      float u = vBc.r, w = vBc.g, s = vBc.b, cw = 0.1 + 0.16 * fract(s * 7.3), e = min(u, 1.0 - u); float fo = 0.72 + 0.28 * sin(u * 120.0 + sin(w * 5.0 + s * 9.0) * 1.6); vec3 c = vec3(0.02, 0.024, 0.03) * (0.6 + w); float cu = sst(cw, cw - 0.012, e - 0.02 * sin(w * 4.0 + s * 20.0)); c = mix(c, mix(vec3(0.6, 0.57, 0.5), vec3(0.5, 0.42, 0.36), fract(s * 3.1)) * fo, cu * step(0.18, fract(s * 5.7))); float bl = sst(0.0, 0.01, w - (0.35 + 0.6 * fract(s * 11.9))); c = mix(c, vec3(0.5, 0.49, 0.46) * (0.75 + 0.25 * sin(w * 150.0)), bl * step(0.55, fract(s * 2.3)));
      diffuseColor.rgb = c * 0.55; bR = 0.04; bM = 0.0; bN = vec3(0.0); vec3 v = normalize(vBw - cameraPosition), r = reflect(v, normalize(vBn) + (m.rgb - 0.5) * 0.012); float f = 0.09 + 0.91 * pow(1.0 - clamp(-dot(v, normalize(vBn)), 0.0, 1.0), 5.0); bE = hdSky(normalize(vec3(r.x, abs(r.y) + 0.02, r.z))) * f * uDim * (r.y < 0.06 ? 0.45 : 1.0); }
    else if (K == 15) { // pálené tašky
      float sx = an.x > 0.25 ? q.z : q.x; vec2 t = vec2(sx / 0.78, q.y / 0.62); float row = floor(t.y); vec2 f = fract(t); float h = fract(sin(dot(vec2(floor(t.x), row), vec2(12.99, 78.23))) * 43758.5); diffuseColor.rgb *= (0.7 + h * 0.4) * (0.75 + m.r * 0.5) * mix(0.35, 1.0, sst(0.0, 0.16, f.y)) * mix(0.55, 1.0, sst(0.0, 0.1, min(f.x, 1.0 - f.x))); bN = (an.x > 0.25 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0)) * (f.x - 0.5) * 1.1; bR = 0.72; }
    else if (K == 16) { vec3 a = texture2D(tMac, q.xz * 0.35).rgb, b = texture2D(tMac, q.xz * 1.3).rgb; diffuseColor.rgb = mix(vec3(0.07, 0.1, 0.022), vec3(0.15, 0.19, 0.05), sst(0.3, 0.7, m.r * 0.5 + a.g * 0.5)) * (0.45 + b.r * 0.9); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.12, 0.07), sst(0.6, 0.75, a.b) * 0.5); bR = 1.0; bN = vec3(b.r - 0.5, 0.0, b.g - 0.5) * 1.2; }
    else if (K == 17) { vec2 t = vec2(tu.x / 1.5, tu.y / 0.5); t.x += mod(floor(t.y), 2.0) * 0.5; vec2 f = fract(t), g = min(f, 1.0 - f) * vec2(1.5, 0.5); float h = fract(sin(dot(floor(t), vec2(12.99, 78.23))) * 43758.5), mo = sst(0.02, 0.05, min(g.x, g.y)); diffuseColor.rgb = mix(vec3(0.5, 0.47, 0.42) * 0.8, diffuseColor.rgb * (0.65 + h * 0.6) * (0.8 + m3.g * 0.4), mo); bR = 0.9; bN *= 0.6; }
    else if (K == 11) { diffuseColor.rgb *= 0.8 + m3.r * 0.16 + m.g * 0.2; diffuseColor.rgb *= 1.0 - 0.07 * sst(0.52, 0.72, m2.g) * (an.y < 0.5 ? 1.0 : 0.3); diffuseColor.rgb *= mix(vec3(0.68, 0.64, 0.58), vec3(1.0), sst(-0.3, 2.6, q.y + (m3.b - 0.5) * 2.0)); }
    bAo *= K == 16 ? 1.0 : mix(0.55, 1.0, sst(-0.2, 1.8, q.y)); }` }));
}
// stěna s otvory; obrys a díry jsou v rovině xy
function stena(k, obrys, diry, z0, z1) { const s = new THREE.Shape(); obrys.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); for (const [x0, y0, x1, y1] of diry) { const h = new THREE.Path(); h.moveTo(x0, y0); h.lineTo(x0, y1); h.lineTo(x1, y1); h.lineTo(x1, y0); h.closePath(); s.holes.push(h); } k.g(new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0)); }
let oknoN = 0;
function okno(k, x0, y0, x1, y1, z, { ram = 0xf2f1ec, deli = 1, parapet = true, hl = 0.42 } = {}) { // z = líc zdi
  const zz = z - hl, n = deli + 1, w = (x1 - x0) / n, f = 0.22, s = hash(++oknoN, 3) * 0.9 + 0.05; k.m(0x3a3f45, 0.04, 0, SKLO); for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([a, y0, zz, b, y0, zz, b, y1, zz, a, y1, zz], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const u = i / n, v = (i + 1) / n; k.g(g, null, new Float32Array([u, 0, s, v, 0, s, v, 1, s, u, 1, s])); }
  k.m(ram, 0.4, 0, HLADKY); for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w; k.b(a, y0, zz, a + f, y1, zz + 0.2, 0.05).b(b - f, y0, zz, b, y1, zz + 0.2, 0.05).b(a, y0, zz, b, y0 + f, zz + 0.2, 0.05).b(a, y1 - f, zz, b, y1, zz + 0.2, 0.05); k.m(0x17191b, 0.6, 0, GUMA).b(a + f, y0 + f, zz, b - f, y0 + f + 0.05, zz + 0.1, 0.01).m(ram, 0.4, 0, HLADKY); }
  if (deli) k.m(0xb9bec2, 0.3, 0.9, KOV).b(x0 + w - 0.1, (y0 + y1) / 2 - 0.3, zz + 0.2, x0 + w + 0.1, (y0 + y1) / 2 + 0.3, zz + 0.3, 0.03);
  if (parapet) k.m(0xd5d7d8, 0.45, 0.5, KOV).b(x0 - 0.25, y0 - 0.2, zz, x1 + 0.25, y0 - 0.05, z + 0.35, 0.04);
}
// bytový dům: řady oken, sokl, okap a spáry
function cinzak(k, x0, x1, z0, z1, h, barva, { kind = OMITKA, sloupce, patra, dvere = null, pruh = null, balkony = false }) {
  const di = []; for (const [a, b] of patra) for (const [c, d] of sloupce) if (!(dvere && a < dvere[3] + 1 && c < dvere[2] + 0.6 && d > dvere[0] - 0.6)) di.push([c, a, d, b]); const H = dvere ? [...di, dvere] : di;
  k.m(barva, 0.95, 0, kind); stena(k, [[x0, 0], [x1, 0], [x1, pruh ? pruh[0] : h], [x0, pruh ? pruh[0] : h]], H.filter((q) => !pruh || q[1] < pruh[0]), z1 - 0.5, z1); k.b(x0, 0, z0, x0 + 0.5, pruh ? pruh[0] : h, z1 - 0.5, 0.02).b(x1 - 0.5, 0, z0, x1, pruh ? pruh[0] : h, z1 - 0.5, 0.02);
  if (pruh) { k.m(pruh[1], 0.95, 0, OMITKA); stena(k, [[x0, pruh[0]], [x1, pruh[0]], [x1, h], [x0, h]], H.filter((q) => q[1] >= pruh[0]), z1 - 0.5, z1 + 0.12); k.b(x0 - 0.1, pruh[0], z0, x0 + 0.5, h, z1 - 0.5, 0.02).b(x1 - 0.5, pruh[0], z0, x1 + 0.1, h, z1 - 0.5, 0.02); }
  for (const [a, b, c, d] of di) okno(k, a, b, c, d, z1); k.m(0x8d8983, 0.95, 0, OMITKA); { let a = x0 - 0.12; const g = dvere ? [[dvere[0] - 0.5, dvere[2] + 0.5]] : []; for (const [c, d] of [...g, [x1 + 0.12, 0]]) { k.b(a, 0, z1 - 0.1, c, 1.5, z1 + 0.14, 0.05); a = d; } }
  k.m(0x9aa0a4, 0.4, 0.8, KOV).b(x0 - 0.3, h, z0, x1 + 0.3, h + 0.5, z1 + 0.5, 0.1); for (const x of [x0 + 0.8, x1 - 0.8]) { k.t([[x, h, z1 + 0.45], [x, 2, z1 + 0.45], [x, 0.4, z1 + 0.45]], 0.24, 10); for (let y = 5; y < h; y += 9) k.b(x - 0.35, y, z1, x + 0.35, y + 0.25, z1 + 0.72, 0.03); }
  if (balkony) for (const [a, b, c, d] of di) if (b > 11 && (Math.round(a) % 3 === 0)) { k.m(0xc8c5bf, 0.9, 0, OMITKA).b(a - 1, b - 0.9, z1, c + 1, b - 0.4, z1 + 3.4, 0.06); k.m(0x50606c, 0.5, 0, LAK).b(a - 1, b - 0.4, z1 + 3.2, c + 1, b + 2.6, z1 + 3.35, 0.05); k.m(0xb9bec2, 0.3, 0.9, KOV).b(a - 1.1, b + 2.6, z1 + 3.15, c + 1.1, b + 2.8, z1 + 3.45, 0.05); void d; }
}
// trávník: trsy stébel kolem míst, kde je vidět zblízka
function travnik(V, mat, lv, plochy) {
  const k = new Kit(); k.m(0xffffff, 1, 0, HLADKY); const P0 = [], N0 = [], I0 = [], C0 = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = Math.sqrt(i / 9) * 0.34, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.42 + hash(i, 61) * 0.34, l = (hash(i, 62) - 0.5) * 0.5, b = a + 1, w = 0.045, o = P0.length / 3; const dx = Math.cos(b) * w, dz = Math.sin(b) * w; P0.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + dx * 0.6 + l * 0.4, h * 0.6, z + dz * 0.6, x - dx * 0.6 + l * 0.4, h * 0.6, z - dz * 0.6, x + l, h, z + l * 0.5); for (let j = 0; j < 5; j++) N0.push(l * 0.4, 1, 0.25); for (const v of [0.35, 0.35, 0.8, 0.8, 1.15]) C0.push(Math.min(1, v * 0.34), Math.min(1, v * 0.42), v * 0.12); I0.push(o, o + 1, o + 2, o, o + 2, o + 3, o + 3, o + 2, o + 4, o + 1, o, o + 2, o + 2, o, o + 3, o + 2, o + 3, o + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N0, 3)); g.setIndex(I0); k.g(g, null, new Float32Array(C0)); const geo = k.build(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new V3(0, 1, 0), c = new THREE.Color(), mist = []; let n = 0;
  for (const [x0, z0, x1, z1, hust] of plochy) { const m = Math.round((x1 - x0) * (z1 - z0) * hust * [0, 0.9, 2, 4.5][lv]); for (let i = 0; i < m; i++) { n++; mist.push([x0 + hash(n, 71) * (x1 - x0), z0 + hash(n, 72) * (z1 - z0)]); } } if (!mist.length) return; const im = new THREE.InstancedMesh(geo, mat, mist.length); mist.forEach(([x, z], i) => { const s = 0.7 + hash(i, 73) * 0.7; M.compose(new V3(x, 0, z), Q.setFromAxisAngle(UP, hash(i, 74) * 6.28), new V3(s * 1.1, s, s * 1.1)); im.setMatrixAt(i, M); const v = 0.75 + hash(i, 75) * 0.5; im.setColorAt(i, c.setRGB(v * (0.85 + hash(i, 76) * 0.4), v, v * 0.9)); }); im.receiveShadow = true; im.computeBoundingSphere(); V.pridat(im);
}
function lampa(k, x, z, otoc) { k.m(0x5d646a, 0.45, 0.5, KOV).l([[0.55, 0], [0.55, 1.6], [0.34, 1.9], [0.22, 22]], x, 0, z, 14).t([[x, 21.6, z], [x, 22.6, z + otoc * 0.4], [x, 23, z + otoc * 2.4]], 0.17, 8); k.m(0x3c4247, 0.4, 0.4, KOV).r(x - 0.5, 22.8, z + otoc * 3.2 - 1.3, x + 0.5, 23.2, z + otoc * 3.2 + 1.3, 0.16, 2); }

// odjezd: náš dům, vstupní hala a sousední činžáky
export function odjezd(L) {
  SCAN.use(100);
  let leaves = []; const V = vzhled(L, (V) => {
    const lv = uroven(), D = domMat(V, lv), k = new Kit(); oknoN = 0; const SL = [[-25, -18.6], [-11.4, -4.6], [1.6, 8], [12.4, 18.8]], PA = [[3.4, 9.6], [15.4, 22.4], [27.4, 34.4], [40.4, 47]];
    cinzak(k, -28, 22, -46, -8, 50, 0xf1eee6, { sloupce: SL, patra: PA, dvere: [-11.9, 0, -4.1, 9.1], pruh: [37, 0xa8432f] });
    // vstup: hliníkový rám, hala se schránkami a světlem
    k.m(0x3c4147, 0.35, 0.6, KOV).b(-12.4, 0, -8.5, -11.9, 9.6, -7.6, 0.06).b(-4.1, 0, -8.5, -3.6, 9.6, -7.6, 0.06).b(-12.4, 9.1, -8.5, -3.6, 9.6, -7.6, 0.06).b(-15.6, 9.15, -7.62, -0.4, 9.5, -7.3, 0.05); k.m(0x8d8983, 0.6, 0, OMITKA, 0.7).b(-13, -0.1, -18, -3, 0.06, -8, 0.01); k.m(0xe2d3b6, 0.9, 0, OMITKA, 0.55).b(-13, 0, -18.3, -3, 9.6, -18, 0.02).b(-13.3, 0, -18, -13, 9.6, -8.5, 0.02).b(-3, 0, -18, -2.7, 9.6, -8.5, 0.02).b(-13, 9.3, -18, -3, 9.6, -8.5, 0.02); k.m(0xfff0d0, 0.5, 0, SVIT).b(-9.4, 9.15, -13.6, -6.6, 9.32, -12.4, 0.04); for (let i = 0; i < 12; i++) { const x = -12.9, z = -10 - (i % 4) * 1.5, y = 3.2 + Math.floor(i / 4) * 1.1; k.m(0xaeb3b6, 0.35, 0.8, KOV, 0.7).b(x, y, z - 1.35, x + 0.5, y + 0.95, z, 0.04).m(0x22262a, 0.6).b(x + 0.48, y + 0.7, z - 1.1, x + 0.53, y + 0.8, z - 0.25, 0.01); } k.m(0x7a5436, 0.6, 0, DREVO, 0.6).b(-9.6, 0, -17.98, -6.2, 7.6, -17.7, 0.08); k.m(CHROM, 0.25, 1, KOV).s(-6.7, 3.7, -17.6, 0.14);
    k.m(0x4f565c, 0.4, 0.5, KOV).b(-13.4, 9.9, -8, -2.6, 10.3, -4.4, 0.08); k.m(0xfff0d0, 0.28, 0, SVIT).b(-8.9, 9.82, -6.6, -7.1, 9.9, -5.8, 0.02); for (const x of [-13, -3]) k.m(0x4f565c, 0.4, 0.5, KOV).t([[x, 10.2, -4.7], [x, 12.6, -7.95]], 0.09, 6);
    k.m(0xb7bcc0, 0.28, 0.95, KOV).r(-2.5, 4, -8.02, -1.3, 6.8, -7.8, 0.06, 2); for (let i = 0; i < 8; i++) k.m(0x23272b, 0.5, 0, HLADKY).b(-2.3, 4.3 + i * 0.22, -7.82, -1.9, 4.42 + i * 0.22, -7.77, 0.01).m(0xe9edf0, 0.5, 0, HLADKY).b(-1.85, 4.3 + i * 0.22, -7.82, -1.45, 4.42 + i * 0.22, -7.78, 0.01);
    k.m(0x2b2d30, 1, 0, PLST).b(-11, 0.04, -7.2, -5, 0.14, -4.6, 0.04);
    cinzak(k, -110, -60, -44, -14, 62, 0xc9d8e2, { sloupce: [[-106, -100], [-94, -88], [-82, -76], [-70, -64]], patra: [[3, 9], [14, 20.6], [25, 31.6], [36, 42.6], [47, 53.6]], balkony: true });
    cinzak(k, 40, 110, -70, -16, 70, 0xa4532f, { kind: CIHLA, sloupce: [[45, 51], [57, 63], [69, 75], [81, 87], [93, 99]], patra: [[3, 9], [14, 20.6], [25, 31.6], [36, 42.6], [47, 53.6], [58, 64]], balkony: true });
    for (let x = -130; x < 130; x += 4) k.m(0x9b9a96, 0.9, 0, OMITKA, 1).b(x + 0.03, -0.2, 5.5, x + 3.97, 0.2, 6.1, 0.07).b(x + 0.03, -0.2, 33.9, x + 3.97, 0.2, 34.5, 0.07); lampa(k, -33, 4.2, 1); lampa(k, 27, 4.2, 1);
    k.m(0x3f5a49, 0.5, 0.1, LAK).r(24, 0.5, -6.4, 26.4, 4.4, -4, 0.3, 2).m(0x22262a, 0.5).b(23.8, 4.3, -6.6, 26.6, 4.8, -3.8, 0.1);
    V.kus(k, D, { stin: true }); k.m(0xffffff, 1, 0, TRAVA).b(-220, -1, 34.4, 220, 0, 130, 0.01).b(-220, -1, -170, 220, -0.02, -8, 0.01); V.kus(k, D); travnik(V, D, lv, [[-50, 34.6, 60, 46, 1.1], [-34, 46, 40, 56, 0.5]]);
    for (const l of leaves) { k.m(0x3c4147, 0.3, 0.7, KOV).b(-1.9, -4.3, -0.14, -1.6, 4.3, 0.14, 0.04).b(1.6, -4.3, -0.14, 1.9, 4.3, 0.14, 0.04).b(-1.9, 4, -0.14, 1.9, 4.3, 0.14, 0.04).b(-1.9, -4.3, -0.14, 1.9, -3.7, 0.14, 0.04); const s = l === leaves[0] ? 1 : -1; k.m(CHROM, 0.15, 1, KOV).t([[s * 1.35, -1.6, 0.4], [s * 1.35, 1.4, 0.4]], 0.1, 8); const m = new THREE.Mesh(k.build(), D); m.userData.hdSkip = true; l.add(m); V.pryc(() => { m.removeFromParent(); m.geometry.dispose(); }); }
  });
  V.hotovo = (o) => { leaves = o.leaves; V.prepni(); }; return V;
}

// příjezd: dům prarodičů, plot, sousedé a zahrada; x0 je posun celé scény
function domekSouseda(k, x0, x1, z0, z1, h, rh, barva, strecha) { // štít do ulice
  const m = (x0 + x1) / 2, w = (x1 - x0) / 2, di = []; for (const y of h > 15 ? [3.4, 13] : [3.4]) for (const u of [-0.56, 0.12]) di.push([m + u * w, y, m + (u + 0.42) * w, y + 5.4]); k.m(barva, 0.95, 0, OMITKA); stena(k, [[x0, 0], [x1, 0], [x1, h], [m, h + rh], [x0, h]], di, z1 - 0.5, z1); k.b(x0, 0, z0, x0 + 0.5, h, z1 - 0.5, 0.02).b(x1 - 0.5, 0, z0, x1, h, z1 - 0.5, 0.02); for (const [a, b, c, d] of di) okno(k, a, b, c, d, z1); k.m(0x8d8983, 0.95, 0, OMITKA).b(x0 - 0.1, 0, z1 - 0.1, x1 + 0.1, 1.5, z1 + 0.14, 0.05); strecha2(k, m, w, h, rh, z0, z1, strecha);
}
function strecha2(k, m, w, h, rh, z0, z1, barva) { const o = 1.8, sl = rh / w, yb = h - o * sl, Y = h + rh + 0.3; for (const s of [-1, 1]) { const a = m + s * (w + o); k.m(barva, 0.75, 0, TASKY); const A = [a, yb + 0.3, z1 + 1.4], B = [a, yb + 0.3, z0 - 1], C = [m, Y, z0 - 1], D = [m, Y, z1 + 1.4]; if (s > 0) k.quad(A, B, C, D); else k.quad(B, A, D, C); k.m(0xcbb18c, 0.7, 0, DREVO, 0.6); const e = -0.35, A2 = [a, yb + 0.3 + e, z1 + 1.4], B2 = [a, yb + 0.3 + e, z0 - 1], C2 = [m, Y + e, z0 - 1], D2 = [m, Y + e, z1 + 1.4]; if (s > 0) k.quad(B2, A2, D2, C2); else k.quad(A2, B2, C2, D2); k.m(0x5d4232, 0.7, 0, DREVO); const q = s > 0 ? [[A2, A, D, D2]] : [[A, A2, D2, D]]; for (const v of q) k.quad(...v.map(([x, y, z]) => [x, y, z + 0.02])); k.m(0x6e4a36, 0.45, 0.4, KOV).t([[a + s * 0.3, yb + 0.1, z1 + 1.3], [a + s * 0.3, yb + 0.1, z0 - 1]], 0.34, 8); } k.m(barva, 0.75, 0, OMITKA).t([[m, Y, z1 + 1.5], [m, Y, z0 - 1]], 0.34, 8); }
export function prijezd(V, x0, door) { // volá se uvnitř stavby vzhledu bonusu 1
  const lv = uroven(), D = domMat(V, lv), k = new Kit(); oknoN = 40; k.at(x0, 0, 0); const BE = 0xddb27c, KAM = 0x8f8b82;
  const W = [[-10.5, 9, -6, 13.6], [-1.5, 9, 3.5, 13.6], [-10, 17.2, -7, 21], [-0.6, 16.3, 2.4, 21.8]];
  k.m(BE, 0.95, 0, OMITKA); stena(k, [[-14, 0], [12, 0], [12, 22], [-1, 30.2], [-14, 22]], [...W, [-12.6, 0, -5, 5.4], [8.5, 5.1, 11.5, 12.4]], -6.5, -6); k.b(-14, 0, -30, -13.5, 22, -6.5, 0.02).b(11.5, 0, -30, 12, 22, -6.5, 0.02); W.forEach((w, i) => okno(k, ...w, -6, { ram: i === 3 ? 0x5a3d30 : 0xf4f1e8 })); for (const [a, b, c, d] of W.slice(0, 3)) { k.m(0xf3ead8, 0.9, 0, OMITKA).b(a - 0.55, b, -6.05, a, d + 0.5, -5.9, 0.03).b(c, b, -6.05, c + 0.55, d + 0.5, -5.9, 0.03).b(a, d, -6.05, c, d + 0.5, -5.9, 0.03); }
  strecha2(k, -1, 13, 22, 8.2, -30, -6, 0x7c4632); k.m(KAM, 0.95, 0, OMITKA, 0.9).b(-14.15, 0, -6.1, -12.9, 1.6, -5.84, 0.06).b(-4.7, 0, -6.1, 7.9, 1.6, -5.84, 0.06); k.m(0x8f5a44, 0.9, 0, CIHLA).b(4, 27, -20, 6.4, 33.4, -17.6, 0.05).m(0x77736c, 0.9, 0, OMITKA).b(3.8, 33.2, -20.2, 6.6, 33.7, -17.4, 0.06);
  // květiny v truhlících
  for (const [a, b, c] of W.slice(0, 2)) { k.m(0x7a4a32, 0.7, 0, DREVO).r(a + 0.1, b - 0.95, -5.9, c - 0.1, b - 0.1, -5.0, 0.12, 2); for (let i = 0; i < 46; i++) { const x = a + 0.3 + hash(i, a) * (c - a - 0.6), y = b + hash(i, 82) * 0.6 - 0.05, z = -5.8 + hash(i, 83) * 0.7; k.m(i % 3 ? 0x3c6a2b : [0xd6283c, 0xf0f0ea, 0xe0559a][i % 9 / 3 | 0], 0.8, 0, HLADKY).s(x, y, z, i % 3 ? 0.2 : 0.17, 1, 0.8, 1, 6); } }
  // balkon, garáž, dveřní výklenek
  k.m(0xcfc9be, 0.9, 0, OMITKA).b(-4, 15.7, -6, 6.6, 16.1, -3.2, 0.06); k.m(CHROM, 0.25, 0.9, KOV).t([[-4, 18.85, -5.9], [-4, 18.85, -3.35], [6.6, 18.85, -3.35], [6.6, 18.85, -5.9]], 0.13, 8).t([[-4, 16.5, -3.35], [6.6, 16.5, -3.35]], 0.08, 6); for (let x = -4; x <= 6.61; x += 0.66) k.t([[x, 16.1, -3.35], [x, 18.8, -3.35]], 0.06, 6);
  for (let i = 0; i < 4; i++) { const y = i * 1.35; k.m(0xefeae0, 0.5, 0, PLAST).r(-12.55, y + 0.03, -6.5, -5.05, y + 1.32, -6.22, 0.05, 1); for (let j = 0; j < 4; j++) k.m(0xe3ddd1, 0.5, 0, PLAST).r(-12.3 + j * 1.86, y + 0.25, -6.3, -10.72 + j * 1.86, y + 1.1, -6.14, 0.06, 1); } k.m(0x2c3034, 0.4, 0.4, KOV).r(-9.3, 1.9, -6.2, -8.3, 2.15, -5.98, 0.06, 2); k.m(0x120d0a, 1, 0, GUMA, 0.3).b(8.4, 5, -9, 11.6, 12.5, -8.8, 0.01).m(0xd9b98d, 0.9, 0, OMITKA, 0.5).b(8.3, 5, -9, 8.5, 12.4, -6.4, 0.01).b(11.5, 5, -9, 11.7, 12.4, -6.4, 0.01); k.m(0xfff0d0, 0.25, 0, SVIT).b(9.6, 12.95, -4.9, 10.4, 13.02, -4.3, 0.02);
  // schody se zábradlím a stříška
  for (let i = 0; i < 6; i++) { const y = (i + 1) * 0.85, z = 2 - i * 1.33; k.m(KAM, 0.95, 0, OMITKA, 0.85).b(8.05, 0, -6, 11.95, y - 0.14, z - 0.08, 0.02); k.m(0xb7b0a5, 0.7, 0, OMITKA).r(7.95, y - 0.16, Math.max(-6, z - 1.4), 12.05, y, z, 0.06, 2); }
  k.m(CHROM, 0.25, 0.9, KOV).t([[12, 0.9, 1.7], [12, 4, 1.7], [12, 8.3, -5], [12, 8.3, -5.9]], 0.12, 8); for (let i = 0; i < 6; i++) k.t([[12, (i + 1) * 0.85, 1.4 - i * 1.33], [12, (i + 1) * 0.85 + 3.1, 1.4 - i * 1.33]], 0.07, 6);
  k.m(0x7c4632, 0.75, 0, TASKY).quad([7.6, 13, -2.8], [12.9, 13, -2.8], [12.9, 14.6, -5.95], [7.6, 14.6, -5.95]); k.m(0x6b4a3a, 0.7, 0, DREVO).b(7.7, 12.85, -3.1, 12.8, 13.05, -2.8, 0.05).b(7.7, 12.8, -5.9, 8, 13.1, -3, 0.05).b(12.5, 12.8, -5.9, 12.8, 13.1, -3, 0.05); for (const x of [7.85, 12.65]) k.t([[x, 12.9, -3.2], [x, 10.9, -5.9]], 0.14, 6);
  // plot: kamenné sloupky, podezdívka a laťky s kulatou hlavou
  const PO = [-43, -34, -25, -16, -7, 2, 8, 17, 26, 35, 44]; for (const x of PO) { for (let i = 0; i < 5; i++) { const v = hash(i, x); k.m([0x9a958b, 0x8c877d, 0xa39d92][Math.floor(v * 3)], 0.95, 0, OMITKA).r(x - 0.8, i * 0.94, 19.2, x + 0.8, i * 0.94 + 0.91, 20.8, 0.1, 2); } k.m(0x85817a, 0.85, 0, OMITKA).r(x - 1, 4.7, 19, x + 1, 5.02, 21, 0.1, 2).e([[x - 0.85, 5], [x + 0.85, 5], [x, 5.35]], 19.15, 20.85); k.list.pop(); k.m(0x85817a, 0.85, 0, OMITKA).r(x - 0.75, 4.95, 19.25, x + 0.75, 5.2, 20.75, 0.12, 2); }
  for (let i = 0; i < PO.length - 1; i++) { const a = PO[i] + 0.8, b = PO[i + 1] - 0.8; if (PO[i] === 2 || PO[i] === -16) continue; k.m(0x96918a, 0.95, 0, OMITKA).b(a, 0, 19.6, b, 0.9, 20.4, 0.05); k.m(0x9a5f4c, 0.7, 0, DREVO).b(a, 1.5, 19.78, b, 1.85, 19.94, 0.04).b(a, 3, 19.78, b, 3.35, 19.94, 0.04); const n = Math.round((b - a) / 0.85); for (let j = 0; j < n; j++) { const u = (j + 0.5) / n, x = a + (b - a) * u, y = 4.6 - Math.sin(u * PI) * 0.8; col.setHSL(0.035 + hash(i, j) * 0.012, 0.36, 0.42 + hash(j, i) * 0.08); k.m(col.getHex(), 0.62, 0, DREVO); const s = new THREE.Shape(); s.moveTo(x - 0.3, 1); s.lineTo(x + 0.3, 1); s.lineTo(x + 0.3, y - 0.25); s.absarc(x, y - 0.25, 0.3, 0, PI); k.a[2] = (DREVO + 1) / 16; k.g(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, 19.95)); k.m(0xb5babe, 0.3, 0.9, KOV).s(x, 1.68, 20.13, 0.06, 1, 1, 0.4, 6).s(x, 3.18, 20.13, 0.06, 1, 1, 0.4, 6); } }
  k.m(0x3f6e9c, 0.4, 0.2, LAK).r(8.5, 2.9, 20.85, 10.0, 4.3, 21.35, 0.12, 2).m(0x1b2024, 0.6).b(8.7, 3.95, 21.33, 9.8, 4.05, 21.38, 0.01);
  // popelnice s víkem a kolečky
  k.m(0x25282c, 0.6, 0, PLAST).r(13.05, 0.35, 21.7, 14.95, 3.05, 23.58, 0.18, 2).r(12.95, 3.0, 21.5, 15.05, 3.35, 23.72, 0.14, 2); for (const x of [13.1, 14.9]) k.m(0x121315, 0.8, 0, GUMA).g(new THREE.CylinderGeometry(0.4, 0.4, 0.25, 16).rotateZ(PI / 2).translate(x, 0.4, 21.7));
  domekSouseda(k, -54, -24, -34, -10, 11, 8, 0xead9a8, 0x5d3a30); domekSouseda(k, -100, -66, -44, -16, 19, 9, 0xe6c87c, 0x7c4632); domekSouseda(k, 22, 60, -40, -9, 21, 9, 0xb4d19a, 0x6d4535); k.m(0xd9dcd2, 0.9, 0, OMITKA).b(26, 11.6, -9, 56, 12, -5.5, 0.06); k.m(0xf3f4f0, 0.5, 0, LAK).b(26, 14.8, -5.8, 56, 15.05, -5.5, 0.06); for (let x = 26; x <= 56; x += 1) k.b(x - 0.1, 12, -5.75, x + 0.1, 14.8, -5.55, 0.04);
  for (let x = -138; x < 138; x += 4) k.m(0x9b9a96, 0.9, 0, OMITKA).b(x + 0.03, -0.2, 29.7, x + 3.97, 0.2, 30.3, 0.07); lampa(k, -22, 28.4, 1); lampa(k, 30, 28.4, 1);
  V.kus(k, D, { stin: true }); k.m(0xffffff, 1, 0, TRAVA).b(-140, -1, -100, 140, 0, 30, 0.01); V.kus(k, D); travnik(V, D, lv, [[x0 - 42, 20.8, x0 - 13, 29.4, 1.2], [x0 - 4.3, 20.9, x0 + 1.4, 29.4, 1.6], [x0 + 12.7, 20.9, x0 + 34, 29.4, 1.2], [x0 - 4.3, -4, x0 + 1.4, 19, 0.9], [x0 + 12.7, 2, x0 + 32, 19, 0.5], [x0 - 36, 4, x0 - 13.2, 19, 0.5]]);
  // túje a stromy v zahradách
  { const { list, strom, foto } = stromy(V, lv), T = [[-0.5, 1, 7], [3.6, 0.5, 5.5], [15, -1, 6.5], [17.6, -2, 7.4], [-17, -3, 7]], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new V3(0, 1, 0), c = new THREE.Color(), BU = new Kit(); const im = new THREE.InstancedMesh(strom(true), list, T.length); T.forEach(([x, z, h], i) => { M.compose(new V3(x0 + x, -h * 0.11, z), Q.setFromAxisAngle(UP, i), new V3(h * 0.062, h * 0.05, h * 0.062)); im.setMatrixAt(i, M); im.setColorAt(i, c.setRGB(0.06, 0.1, 0.035)); }); im.onBeforeRender = foto; V.pridat(im); const im2 = new THREE.InstancedMesh(strom(false), list, 6); [[-60, -6, 1.1], [-20, -40, 1.5], [66, -4, 1.2], [18, -36, 1.4], [80, -30, 1.6], [-110, 4, 1.2]].forEach(([x, z, s], i) => { M.compose(new V3(x0 + x, -0.5, z), Q.setFromAxisAngle(UP, i * 2), new V3(s, s, s)); im2.setMatrixAt(i, M); im2.setColorAt(i, c.setRGB(0.12 + hash(i) * 0.05, 0.19, 0.04)); BU.m(0x5b4632, 1, 0, KURA, 0.8).l([[0.95 * s, -1], [0.62 * s, 2], [0.5 * s, 9], [0.2, 15 * s]], x0 + x, 0, z, 9); }); V.pridat(im2); V.kus(BU, D, { stin: true });
    const sm = V.pryc(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); sm.userData.hdInfo = { skip: true }; for (const [x, z, h] of T) { const o = new THREE.Mesh(new THREE.ConeGeometry(h * 0.2, h, 8).translate(x0 + x, h / 2, z), sm); o.castShadow = true; V.pridat(o); } }
  { k.at(); k.m(0xf4f1e8, 0.35, 0, HLADKY).r(-1.5, -3.65, -0.07, 1.5, 3.65, 0.07, 0.04, 1); for (const [a, b] of [[-3.2, -0.5], [-0.1, 1.0]]) k.r(-1.1, a, 0.04, 1.1, b, 0.13, 0.05, 1); k.m(CHROM, 0.2, 1, KOV).t([[1.15, -0.2, 0.1], [1.15, -0.2, 0.32], [0.55, -0.2, 0.34]], 0.07, 8); const m = new THREE.Mesh(k.build(), D); m.userData.hdSkip = true; m.castShadow = true; door.add(m); const old = door.material; V.pryc(() => { m.removeFromParent(); m.geometry.dispose(); }); void old; }
}
