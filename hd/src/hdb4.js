// Bonus 4 v realistickém vzhledu: led s bublinami, prasklinami a rýhami, závěje, rákos a zasněžený les.
// Nahoře jsou pomůcky, které používají i hdb7.js a hdb12.js: sníh, smrky, kameny a slévání dílů do jednoho kusu.
// Jen vzhled. Pravidla, překážky a sbírané věci zůstávají v bonus4.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HD, quality } from './hdset.js';
import { surfTexture } from './hdnoise.js';
import { shared } from './hdsky.js';
import { bevelBox, radius } from './hdround.js';
import { debug } from './hdfx.js';
import * as SCAN from './hdscan.js';

export const on = () => HD.pbr && !location.search.includes('stare=1');   // ?stare=1 je jen pro měření: původní vzhled bonusů 4, 7 a 12
const PI = Math.PI, V3 = THREE.Vector3, UP = new V3(0, 1, 0);
export const random = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const sm = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };

// ---------- textury: počítají se jednou a mezi levely zůstávají; při změně velikosti se stará zahodí
const store = new Map();
export function keep(name, size, make) { const o = store.get(name); if (o && o.size === size) return o.t; if (o) o.t.dispose(); const t = make(size); store.set(name, { size, t }); return t; }
const aniso = (n = 8) => Math.min(quality().ultra ? 16 : n, debug.R.capabilities.getMaxAnisotropy());
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
// čtyři kreslení do čtyř kanálů jedné textury
export function pack(S, draws) {
  const out = new Uint8Array(S * S * 4); draws.forEach((fn, k) => { const g = canvas(S); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round'; if (fn) fn(g, S); const d = g.getImageData(0, 0, S, S).data; for (let i = 0; i < S * S; i++) out[i * 4 + k] = d[i * 4]; });
  const t = new THREE.DataTexture(out, S, S); return finish(t);
}
function finish(t, srgb) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso(); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
// kresba, která přes okraj navazuje na druhé straně
const wrap = (S, x, y, r, fn) => { for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) if (x + a > -r && x + a < S + r && y + b > -r && y + b < S + r) fn(x + a, y + b); };
// výška z plátna na sklon plochy (RG) a výšku (B)
export function heightTex(S, k, draw) {
  const g = canvas(S); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round'; draw(g, S); const d = g.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S * 4), at = (x, y) => d[(((y + S) % S) * S + (x + S) % S) * 4];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, c = (v) => Math.max(0, Math.min(255, 127.5 + v * k)); out[i] = c(at(x - 1, y) - at(x + 1, y)); out[i + 1] = c(at(x, y - 1) - at(x, y + 1)); out[i + 2] = at(x, y); out[i + 3] = 255; }
  return finish(new THREE.DataTexture(out, S, S));
}
const texSize = () => quality().tex;
const surf = (n) => surfTexture(debug.R, n, texSize());

// Vlastní shader nad běžným materiálem. fill() dodá uniformy při každém přeložení, po obnovení grafiky se tedy spočítají znovu.
export function patch(mat, key, fill, edit) {
  mat.userData.hdInfo = { skip: true };
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, shared, fill ? fill() : {}); const F = (a, b) => { sh.fragmentShader = sh.fragmentShader.replace(a, b); }, V = (a, b) => { sh.vertexShader = sh.vertexShader.replace(a, b); }; edit(F, V, sh); };
  mat.customProgramCacheKey = () => 'b4-' + key(); return mat;
}
// místo ve světě: směr od kamery nese mlha
const WORLD = 'vec3 hw = cameraPosition + vHdFogDir; float hd = vFogDepth; vec3 hwn = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz);';
const TILT = (v, k) => `normal = normalize(normal + (viewMatrix * vec4(${v}.x, 0.0, ${v}.y, 0.0)).xyz * ${k});`;
// krystalky: každé zrnko se zableskne jen z některých směrů, v dálce se slévají do větších
const GLINT = `
float hGl(vec2 p, vec3 v, float d) { float l = max(0.0, log2(d * 0.22)), f = floor(l), s = 0.0;
  for (int i = 0; i < 2; i++) { vec2 g = p * 17.0 / exp2(f + float(i)), c = floor(g); vec3 h = fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)))) * 43758.5453);
    float w = i == 0 ? 1.0 - fract(l) : fract(l); s += w * smoothstep(0.42, 0.0, length(fract(g) - 0.3 - h.xy * 0.4)) * smoothstep(0.965, 1.0, fract(h.z * 7.0 + dot(v, h * 2.0 - 1.0) * 5.0)); } return s; }`;
const SNOW_PARS = `uniform sampler2D uSn, uMc; ${GLINT}`;

// ---------- sníh. piste: manšestr od rolby a stopy od lyží podle uv sjezdovky
export function snowMat({ piste = 0, tone = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, envMapIntensity: 0.85 }), fine = () => quality().cloud[2] > 30;
  m.color.setRGB(0.87 * tone, 0.9 * tone, 0.94 * tone);
  return patch(m, () => `snow${piste}${+fine()}`, () => ({ uSn: { value: surf('snow') }, uMc: shared.uHdMac, uTr: { value: piste ? trackTex() : null } }), (F, V) => {
    if (piste) { V('#include <common>', '#include <common>\n varying vec2 vQ;'); V('#include <begin_vertex>', '#include <begin_vertex>\n vQ = uv * 7.0;'); }
    F('#include <common>', `#include <common>\n ${SNOW_PARS} ${piste ? 'varying vec2 vQ; uniform sampler2D uTr;' : ''}`);
    F('#include <map_fragment>', `${WORLD} vec2 hp = hw.xz + hw.y * vec2(0.31, 0.17) * (1.0 - hwn.y); float hnear = exp(-hd * 0.045);
      vec4 s1 = texture2D(uSn, hp / 13.0), s2 = ${fine() ? 'texture2D(uSn, mat2(0.8, 0.6, -0.6, 0.8) * hp / 3.3)' : 's1'}, mc = texture2D(uMc, hp * 0.019), m2 = texture2D(uMc, hp * 0.13);
      vec2 hn = (s1.xy - 0.5) * ${piste ? '0.5' : '1.5'} + (s2.xy - 0.5) * ${piste ? '0.5' : '0.9'} * hnear + (m2.xy - 0.5) * ${piste ? '0.12' : '0.35'}; float hk = 1.0;
      ${piste ? `vec4 tr = texture2D(uTr, vQ / 30.0), t2 = texture2D(uTr, vQ.xy / 53.0 + vec2(0.37, 0.21)); float worn = smoothstep(0.36, 0.62, mc.r + (m2.g - 0.5) * 0.25), cut = clamp(abs(tr.z - 0.502) * 5.0 + abs(t2.z - 0.502) * 5.0, 0.0, 1.0);
      float ph = vQ.y * 17.0, aa = smoothstep(2.6, 0.7, fwidth(ph)); hn.y += sin(ph) * 0.42 * aa * (1.0 - cut) * (1.0 - worn * 0.75); hk *= 1.0 - 0.1 * (0.5 - 0.5 * cos(ph)) * aa * (1.0 - worn) * (1.0 - cut); hn += ((tr.xy - 0.5) * 2.2 + (t2.xy - 0.5) * 1.8) * (0.35 + 0.65 * hnear); hk *= 1.0 + (min(tr.z, t2.z) - 0.502) * 0.7;` : ''}
      diffuseColor.rgb *= hk * (0.9 + 0.13 * s1.z * 2.0 + (mc.g - 0.5) * 0.1);`);
    F('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${TILT('hn', '1.0')}`);
    F('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness - 0.18 * m2.b;');
    F('#include <opaque_fragment>', `outgoingLight += reflectedLight.directDiffuse * hGl(hp, normalize(vHdFogDir), hd) * ${piste ? '9.0' : '13.0'} * exp(-hd * 0.018) + reflectedLight.indirectDiffuse * vec3(-0.06, 0.0, 0.07);\n #include <opaque_fragment>`);
  });
}
// stopy od lyží: dvojice rýh v obloucích, navazuje do všech stran
const trackTex = () => keep('track', texSize() * 2 > 1024 ? 2048 : 1024, (S) => heightTex(S, 1.6, (g) => {
  const r = random(83), k = S / 1024;
  for (let i = 0; i < 26; i++) { const y = r() * S, n = 1 + Math.floor(r() * 3), a = (18 + r() * 70) * k, f = r() * 6.28, gap = (9 + r() * 4) * k, deep = 0.25 + r() * 0.5;
    for (const q of [-gap / 2, gap / 2]) for (const [w, c, d] of [[7, '255,255,255', 1.5], [3.4, '0,0,0', 0]]) { g.strokeStyle = `rgba(${c},${deep * (w > 5 ? 0.3 : 1)})`; g.lineWidth = w * k; for (const o of [-S, 0, S]) { g.beginPath(); for (let x = -8; x <= S + 8; x += 8) { const Y = y + o + q + d * k + Math.sin(x / S * 6.2832 * n + f) * a; if (x < 0) g.moveTo(x, Y); else g.lineTo(x, Y); } g.stroke(); } } }
  for (let i = 0; i < 420; i++) { const x = r() * S, y = r() * S, q = (1 + r() * 2.5) * k; wrap(S, x, y, 8, (X, Y) => { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.4})`; g.beginPath(); g.arc(X, Y, q, 0, 7); g.fill(); }); }
}));

// ---------- díly z různých látek slité do jednoho kusu. Styl: [barva, drsnost, kov, vzor, sníh nahoře]
// vzory: 0 lak a plast, 1 dřevo, 2 zmačkaná fólie, 3 kartáčovaný plech, 4 látka, 5 guma a kámen, 9 svítí
export const P = { paint: 0, wood: 1, foil: 2, steel: 3, cloth: 4, rough: 5, glow: 9 };
// na telefonu vrhá stín jednoduchý náhradní tvar, sám se nekreslí; podrobný model by se jinak počítal dvakrát
export const lean = () => quality().cloud[2] <= 40;
const ghostM = () => { const m = new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }', fragmentShader: 'void main() { discard; }', colorWrite: false, depthWrite: false, fog: false }); m.shadowSide = THREE.DoubleSide; return m; };
export function shade(o, geo) { const g = o.isInstancedMesh ? new THREE.InstancedMesh(geo, ghostM(), o.count) : new THREE.Mesh(geo, ghostM()); if (o.isInstancedMesh) { g.instanceMatrix = o.instanceMatrix; g.computeBoundingSphere(); } else geo.computeBoundingSphere(); g.castShadow = true; g.userData.hdSkip = g.userData.hdNoMirror = true; o.castShadow = false; o.add(g); return o; }
const tmp = new THREE.Color(), M4 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), N3 = new THREE.Matrix3();
export class Kit {
  constructor() { this.list = []; this.low = []; this.n = 0; this.base = new THREE.Matrix4(); this.r = random(17); }
  at(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { this.base.compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(s, s, s)); return this; }
  add(geo, [color, rough = 0.6, metal = 0, pat = 0, snow = 0], x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), m = new Float32Array(n * 4), uv = new Float32Array(n * 2), own = pat === 7 && g.attributes.uv; g.computeBoundingBox(); const b = g.boundingBox.getSize(new V3()).toArray(), L = b.indexOf(Math.max(...b)), ou = this.r() * 9, ov = this.r() * 9;
    tmp.set(color); const k = pat === P.wood ? 0.86 + this.r() * 0.28 : 1, A = new V3(), B = new V3(), C = new V3();
    for (let i = 0; i < n; i += 3) {
      A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); const f = B.cross(C).toArray().map(Math.abs), D = f.indexOf(Math.max(...f)), U = D === L ? (L + 1) % 3 : L, W = 3 - D - U;
      for (let j = i; j < i + 3; j++) { uv[j * 2] = p.getComponent(j, U) + ou; uv[j * 2 + 1] = p.getComponent(j, W) + ov; }
    }
    if (own) uv.set(g.attributes.uv.array);
    for (let i = 0; i < n; i++) { col[i * 3] = tmp.r * k; col[i * 3 + 1] = tmp.g * k; col[i * 3 + 2] = tmp.b * k; m[i * 4] = rough; m[i * 4 + 1] = metal; m[i * 4 + 2] = pat; m[i * 4 + 3] = snow; }
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aM', new THREE.BufferAttribute(m, 4)); g.setAttribute('aQ', new THREE.BufferAttribute(uv, 2));
    const sc = Array.isArray(s) ? new V3(...s) : new V3(s, s, s); M4.compose(new V3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), sc).premultiply(this.base);
    if (lean() && pat !== P.glow && Math.max(...b) * sc.x > 0.45) { let q = this.sub; if (!q && /^(Cylinder|Cone|Sphere)/.test(geo.type)) { const c = g.boundingBox.getCenter(new V3()); q = new THREE.BoxGeometry(...b.map((v) => v * (v === b[L] ? 1 : 0.95))).translate(c.x, c.y, c.z); } q = (q || g).index ? q.toNonIndexed() : (q || g).clone(); for (const a of Object.keys(q.attributes)) if (a !== 'position') q.deleteAttribute(a); this.low.push(q.applyMatrix4(M4)); }
    this.sub = null; g.applyMatrix4(M4); this.list.push(g); this.n += n / 3; return this;
  }
  box(w, h, d, st, x, y, z, rx, ry, rz) { this.sub = new THREE.BoxGeometry(w, h, d); return this.add(bevelBox(w, h, d, Math.min(radius(w, h, d), 0.14)), st, x, y, z, rx, ry, rz); }
  cyl(r, h, r2, st, x, y, z, rx, ry, rz, n = lean() ? 10 : 16) { return this.add(new THREE.CylinderGeometry(r2, r, h, n), st, x, y, z, rx, ry, rz); }
  ball(r, st, x, y, z, s = 1, n = 14) { return this.add(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), st, x, y, z, 0, 0, 0, s); }
  // trubka mezi body
  tube(pts, r, st, seg = 20, n = 7) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), seg, r, n), st); }
  // stín z náhradních tvarů; u malých dílů by se nevyplatil
  cast(m) { const l = this.low; this.low = []; return lean() && this.n > 2500 && l.length ? shade(m, mergeGeometries(l)) : m; }
  geo() { const g = mergeGeometries(this.list); g.computeBoundingSphere(); this.list = []; return g; }
  mesh(mat = stuff()) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = m.receiveShadow = true; m.userData.hdSkip = true; return this.cast(m); }
}
// společný materiál pro všechny slité kusy
export function stuff(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...o }), real = () => !!SCAN.surf('grain');
  return patch(m, () => `kit${+real()}${+lean()}${o.key || ''}`, () => { const g = SCAN.surf('grain'); return { uWn: { value: g ? g.n : surf('grain') }, uWc: { value: g ? g.c : null }, uSt: { value: surf('metal') }, uMc: shared.uHdMac, ...(o.userData && o.userData.uni) }; }, (F, V) => {
    V('#include <common>', '#include <common>\n attribute vec4 aM; attribute vec2 aQ; varying vec4 vM; varying vec2 vQ;'); V('#include <begin_vertex>', '#include <begin_vertex>\n vM = aM; vQ = aQ;');
    F('#include <common>', `#include <common>\n varying vec4 vM; varying vec2 vQ; uniform sampler2D uWn, uWc, uSt, uMc;`);
    F('#include <map_fragment>', `float hp = floor(vM.z + 0.5); vec3 hwn = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz);
      vec2 qx = dFdx(vQ), qy = dFdy(vQ); vec4 mc = ${lean() ? 'vec4(0.5)' : 'texture2D(uMc, vQ * 0.09 + 0.2)'}, ts = hp == 1.0 ? textureGrad(uWn, vQ * 0.2, qx * 0.2, qy * 0.2) : textureGrad(uSt, vQ * vec2(0.17, 0.3), qx * vec2(0.17, 0.3), qy * vec2(0.17, 0.3)), tw = ts; vec2 hn = (ts.xy - 0.5) * 0.5; float hr = vM.x * (0.75 + ts.w * 0.55), hm = vM.y; vec3 hc = vec3(0.95 + (ts.z - 0.48) * 0.5) * (0.94 + 0.12 * mc.r);
      if (hp == 1.0) { ${real() ? 'hc = textureGrad(uWc, vQ * 0.2, qx * 0.2, qy * 0.2).rgb / 0.22; hc = mix(vec3(dot(hc, vec3(0.33))), hc, 0.6); hr = vM.x * (0.5 + tw.z * 0.7);' : 'hc = vec3(tw.z * 2.1); hr = vM.x * (0.6 + tw.w * 0.6);'} hn = (tw.xy - 0.5) * 1.8; hc *= 0.72 + 0.55 * mc.g; }
      else if (hp == 2.0) { vec4 a = textureGrad(uMc, vQ * 0.31, qx * 0.31, qy * 0.31), b = textureGrad(uMc, vQ * 0.83 + 0.4, qx * 0.83, qy * 0.83); hn = (a.xy - 0.5) * 3.4 + (b.yz - 0.5) * 2.6; hr = vM.x * (0.7 + b.r * 0.6); hc = vec3(0.8 + 0.4 * a.g); }
      else if (hp == 3.0) { hn = (ts.xy - 0.5) * vec2(0.4, 1.4) + (mc.xy - 0.5) * 0.12; hr = vM.x * (0.55 + ts.w); hc = vec3(0.86 + (ts.z - 0.48) * 0.9); }
      else if (hp == 4.0) { vec2 w = vQ * 95.0; float aa = smoothstep(2.4, 0.6, max(fwidth(w.x), fwidth(w.y))); hn = vec2(sin(w.x), sin(w.y)) * 0.3 * aa + (mc.xy - 0.5) * 0.9; hc = vec3(0.9 + 0.1 * sin(w.x) * sin(w.y) * aa) * (0.85 + 0.3 * mc.b); }
      else if (hp == 5.0) { vec4 b = textureGrad(uMc, vQ * 0.6, qx * 0.6, qy * 0.6); hn = (b.xy - 0.5) * 1.3; hc = vec3(0.65 + 0.7 * b.b); }
      float hsn = 0.0; if (vM.w > 0.0) hsn = vM.w * smoothstep(0.38, 0.62, hwn.y + (${lean() ? 'tw.z' : 'textureGrad(uMc, vQ * 0.27, qx * 0.27, qy * 0.27).g'} - 0.5) * 0.55); diffuseColor.rgb = vColor * hc; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.93), hsn); hr = mix(hr, 0.9, hsn); hm *= 1.0 - hsn;`);
    F('#include <color_fragment>', ''); F('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(hr, 0.04, 1.0);'); F('#include <metalnessmap_fragment>', 'float metalnessFactor = hm;');
    F('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = qx, s1 = qy; vec3 a = cross(q1, normal), b = cross(normal, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float de = max(dot(T, T), dot(B, B)); if (de > 0.0) { de = inversesqrt(de); normal = normalize(normal + (T * hn.x + B * hn.y) * de * faceDirection * (1.0 - hsn)); } }`);
    F('#include <emissivemap_fragment>', 'if (hp > 8.5) { totalEmissiveRadiance += vColor * vM.x; diffuseColor.rgb *= 0.2; }');
  });
}

// ---------- smrk: větve jsou ohnuté plátky s namalovaným jehličím a sněhem
function branchTex() {
  return keep('smrk', texSize() >= 1024 ? 1024 : 512, (S) => {
    const a = canvas(S * 2, S), c = canvas(S * 2, S), r = random(29), k = S / 512; c.fillStyle = '#1c2a1a'; c.fillRect(0, 0, S * 2, S); a.lineCap = c.lineCap = 'round';
    const line = (x, y, u, v, w, col) => { for (const [g, q] of [[c, col], [a, '#fff']]) { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); } };
    const dot = (x, y, q, col) => { for (const [g, w] of [[c, col], [a, '#fff']]) { g.fillStyle = w; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); } };
    for (let cell = 0; cell < 2; cell++) {
      const X = cell * S, tw = [], twig = (x, y, an, l) => { tw.push([x, y, an, l]); const n = Math.round(l / (2.6 * k)); for (let i = 0; i < n; i++) { const u = i / n, px = x + Math.cos(an) * l * u, py = y + Math.sin(an) * l * u; for (const s of [-1, 1]) { const q = an + s * (0.55 + r() * 0.5), ln = (11 + r() * 8) * k * (1 - u * 0.35), L = 9 + r() * 15; line(px, py, px + Math.cos(q) * ln, py + Math.sin(q) * ln, (1.3 + r() * 0.7) * k, `hsl(${104 + r() * 40},${20 + r() * 14}%,${L + 6}%)`); } } };
      twig(X + 2, S / 2, 0, S * 0.95); for (let i = 1; i < 15; i++) for (const s of [-1, 1]) { const u = (i + r() * 0.5) / 16, l = S * 0.46 * (1 - u * 0.78) * Math.min(1, 0.55 + u * 2.2); twig(X + u * S, S / 2, s * (0.86 - u * 0.22 + (r() - 0.5) * 0.5), l * (0.75 + r() * 0.5)); if (i % 2) twig(X + u * S + l * 0.34, S / 2 + s * l * 0.36, s * 0.25, l * 0.45); }
      for (const [x, y, an, l] of tw) line(x, y, x + Math.cos(an) * l * 0.85, y + Math.sin(an) * l * 0.85, 2.2 * k, '#3a2a1c');
      // sníh leží v nepravidelných hroudách: nejdřív modravý okraj, na něj světlý vršek
      const heap = []; for (const [x, y, an, l] of tw) { let u = r() * 0.25; while (u < 0.93) { const run = 0.06 + r() * 0.24, skip = 0.03 + r() * (cell ? 0.3 : 0.16), big = (4 + r() * 7.5) * k; for (let q = u; q < Math.min(0.96, u + run); q += 2.6 * k / l) { const e = Math.sin((q - u) / run * 3.14), w = big * (0.35 + 0.65 * e) * (1 - q * 0.45) * (0.75 + r() * 0.5); heap.push([x + Math.cos(an) * l * q + (r() - 0.5) * 7 * k, y + Math.sin(an) * l * q + (r() - 0.5) * 7 * k, w]); } u += run + skip; } }
      for (const [x, y, w] of heap) dot(x + 0.8 * k, y + 1.6 * k, w, `hsl(214,26%,${58 + r() * 12}%)`); for (const [x, y, w] of heap) dot(x, y - 0.6 * k, w * 0.8, `hsl(212,${8 + r() * 10}%,${84 + r() * 12}%)`);
    }
    for (const [x, col] of [[0, '#3b2d22'], [1, '#1f2b1e']]) { c.fillStyle = col; c.fillRect(x * 24 * k, 0, 24 * k, 24 * k); a.fillStyle = '#fff'; a.fillRect(x * 24 * k, 0, 24 * k, 24 * k); }
    const C = c.getImageData(0, 0, S * 2, S).data, A = a.getImageData(0, 0, S * 2, S).data, o = new Uint8Array(S * S * 8); for (let i = 0; i < S * S * 2; i++) { o[i * 4] = C[i * 4]; o[i * 4 + 1] = C[i * 4 + 1]; o[i * 4 + 2] = C[i * 4 + 2]; o[i * 4 + 3] = A[i * 4]; }
    const t = finish(new THREE.DataTexture(o, S * 2, S), true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  });
}
const firGeo = new Map();
// strom vysoký 1 a široký 1; full 0 telefon a dálka, 1 zblízka
export function spruceGeo(full, seed = 3) {
  if (full < 0 && !lean()) full = 0; const key = full + ':' + seed; if (firGeo.has(key)) return firGeo.get(key).clone();
  const r = random(41 + seed * 7), pos = [], nor = [], uv = [], col = [], ix = [], n = new V3(), put = (x, y, z, u, v, nx, ny, nz, c) => { n.set(nx, ny, nz).normalize(); pos.push(x, y, z); nor.push(n.x, n.y, n.z); uv.push(u, v); col.push(c, c, c); return pos.length / 3 - 1; };
  const W = full > 0 ? 27 : full ? 12 : 17, seg = full > 0 ? 3 : 2;
  for (let i = 0; i < W; i++) { const v = 0.07 + Math.pow(i / W, 0.78) * 0.9, R = Math.pow(1 - v, 0.82) * (0.85 + r() * 0.3) + 0.045, c = Math.max(3, Math.round((full > 0 ? 8.5 : 7) - v * 4.5));
    for (let j = 0; j < c; j++) { const a = (j + r() * 0.6) / c * 6.283 + i * 1.17, l = R * (0.8 + r() * 0.38), w = l * (0.42 + 1.1 / c), dx = Math.cos(a), dz = Math.sin(a), cell = r() < 0.5 ? 0 : 0.5, y0 = v + (r() - 0.5) * 0.02, drop = (0.13 + (1 - v) * 0.1) * (0.8 + r() * 0.5), row = [];
      for (let s = 0; s <= seg; s++) { const q = s / seg, y = y0 + 0.03 * q - drop * l * (q * 1.25 + q * q * 0.6 - q * q * q * 0.45), g = [-1, 0, 1].map((e) => { const o = e * w * (0.9 + 0.1 * q), ao = (0.34 + 0.66 * q) * (0.62 + 0.38 * v); return put(dx * l * q - dz * o, y - Math.abs(e) * w * (0.16 + 0.1 * q), dz * l * q + dx * o, cell + (0.012 + q * 0.976) * 0.5, 0.5 + e * 0.49, dx * (0.35 + q * 0.5) - dz * e * 0.45, 0.85, dz * (0.35 + q * 0.5) + dx * e * 0.45, ao); }); row.push(g); }
      for (let s = 0; s < seg; s++) for (let e = 0; e < 2; e++) { const A = row[s], B = row[s + 1]; ix.push(A[e], A[e + 1], B[e], A[e + 1], B[e + 1], B[e]); } } }
  const S2 = 1 / 1024, tip = (rad, y0, y1, u, sides, c) => { const b = []; for (let i = 0; i <= sides; i++) { const a = i / sides * 6.283; b.push([put(Math.cos(a) * rad, y0, Math.sin(a) * rad, u, 12 * S2 * 2, Math.cos(a), 0.2, Math.sin(a), c), put(Math.cos(a) * 0.012, y1, Math.sin(a) * 0.012, u, 12 * S2 * 2, Math.cos(a), 0.4, Math.sin(a), c)]); } for (let i = 0; i < sides; i++) ix.push(b[i][0], b[i][1], b[i + 1][0], b[i][1], b[i + 1][1], b[i + 1][0]); };
  tip(0.075, -0.04, 0.97, 12 * S2, 7, 0.9); tip(0.3, 0.1, 0.84, 36 * S2, 7, 0.9);
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix); firGeo.set(key, g); return g.clone();
}
function spruceMat() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: branchTex(), alphaTest: 0.42, alphaToCoverage: true }); m.map.userData.kind = 'steel';   // sdílená textura: úklid levelu ji nechá být
  return patch(m, () => 'smrk', null, (F) => {
    F('#include <alphatest_fragment>', `{ vec2 tx = vMapUv * vec2(textureSize(map, 0)); vec2 a = dFdx(tx), b = dFdy(tx); diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(a, a), dot(b, b)))) * 0.28; }\n #include <alphatest_fragment>`);   // v dálce by jinak větve zmizely
    F('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    F('#include <opaque_fragment>', '{ outgoingLight += diffuseColor.rgb * vec3(0.46, 0.62, 0.85) * (0.8 + 0.2 * normal.y); float up = max(0.0, dot(normalize(vHdFogDir), uHdSun)); outgoingLight += diffuseColor.rgb * directionalLights[0].color * pow(up, 3.0) * 0.05; }\n #include <opaque_fragment>');
    F('#include <common>', '#include <common>\n uniform vec3 uHdSun;');
  });
}
// list: [x, y, z, výška, šířka dole]; kreslí se po kusech, aby se počítalo jen to, co je vidět
export function spruces(L, list, { chunk = 90, full = quality().ultra ? 1 : 0, shadow = !L.touch, name = 0 } = {}) {
  const mat = spruceMat(), by = new Map(), r = random(67 + name), o = new THREE.Object3D(), c = new THREE.Color(), geo = [1, 2].map((s) => spruceGeo(full, s));
  for (const t of list) { const k = Math.floor(t[0] / chunk) + ':' + Math.floor(t[2] / chunk); if (!by.has(k)) by.set(k, []); by.get(k).push(t); }
  let i = 0; for (const l of by.values()) { const m = new THREE.InstancedMesh(geo[i++ % 2], mat, l.length); l.forEach(([x, y, z, h, w], j) => { o.position.set(x, y, z); o.rotation.set((r() - 0.5) * 0.05, r() * 6.28, (r() - 0.5) * 0.05); o.scale.set(w, h, w * (0.92 + r() * 0.16)); o.updateMatrix(); m.setMatrixAt(j, o.matrix); m.setColorAt(j, c.setRGB(0.86 + r() * 0.28, 0.86 + r() * 0.26, 0.86 + r() * 0.24)); }); m.computeBoundingSphere(); m.castShadow = shadow; m.receiveShadow = true; m.userData.hdSkip = true; if (shadow && lean()) shade(m, firShade()); L.raw(m); }
}
// smrk pro stín: pár zubatých kuželů nad sebou
function firShade() { const pos = []; for (let t = 0; t < 7; t++) { const v = 0.1 + t * 0.12, R = Math.pow(1 - v, 0.82) * 0.92, n = 7, P2 = (i) => { const a = (i + t * 0.37) / (n * 2) * 6.283, q = R * (i % 2 ? 0.55 : 1); return [Math.cos(a) * q, v - R * 0.1, Math.sin(a) * q]; }; for (let i = 0; i < n * 2; i++) pos.push(0, Math.min(0.97, v + 0.2), 0, ...P2(i + 1), ...P2(i)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; }

// ---------- kameny: než se načtou skutečné, stojí na jejich místě vypočítané
export function stoneGeo(seed, detail = 7, flat = 0.75) { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, q = random(seed + 3), cut = Array.from({ length: 9 }, () => { const a = q() * 6.28, y = q() * 1.6 - 0.6, k = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.cos(a) * k, y, Math.sin(a) * k, 0.62 + q() * 0.25]; }), k = q() * 9;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1; for (const [a, b, c, d] of cut) { const e = x * a + y * b + z * c; if (e > d) f = Math.min(f, d / e + 0.02); } f *= 1 + 0.045 * Math.sin(x * 5 + k) * Math.cos(z * 6 + k) + 0.02 * Math.sin(y * 17 + x * 13 + k); p.setXYZ(i, x * f, y * f * flat, z * f); } const s = mergeVerts(g); s.computeVertexNormals(); return s; }
function mergeVerts(g) { if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, at = new Map(), pos = [], ix = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join(); if (!at.has(k)) { at.set(k, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } ix.push(at.get(k)); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(ix); return o; }
// skála z vypočítané kresby ze tří stran; top: [barva navrch, jak moc ho leží]
export function rockMat({ color = 0x77736e, top = [0xdde4ec, 1], scale = 1, key = '', map = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...map }), c = new THREE.Color(top[0]);
  return patch(m, () => `rock${key}${map ? 1 : 0}${scale}`, () => ({ uRk: { value: surf('rock') }, uMc: shared.uHdMac, uTop: { value: new THREE.Vector4(c.r, c.g, c.b, top[1]) } }), (F, V) => {
    V('#include <common>', '#include <common>\n varying vec3 vO, vOn;'); V('#include <project_vertex>', '#include <project_vertex>\n mat4 hM = modelMatrix;\n#ifdef USE_INSTANCING\n hM = modelMatrix * instanceMatrix;\n#endif\n vO = position * vec3(length(hM[0].xyz), length(hM[1].xyz), length(hM[2].xyz)) + hM[3].xyz * 0.0; vOn = normal;');
    F('#include <common>', '#include <common>\n varying vec3 vO, vOn; uniform sampler2D uRk, uMc; uniform vec4 uTop;');
    F('#include <map_fragment>', `#include <map_fragment>\n ${WORLD} vec3 tw = pow(abs(vOn), vec3(4.0)); tw /= tw.x + tw.y + tw.z; vec3 tp = vO * ${(0.16 * scale).toFixed(3)}; vec4 ra = texture2D(uRk, tp.zy), rb = texture2D(uRk, tp.xz), rc = texture2D(uRk, tp.xy), rk = ra * tw.x + rb * tw.y + rc * tw.z; vec3 rn = vec3(0.0, ra.y - 0.5, ra.x - 0.5) * tw.x + vec3(rb.x - 0.5, 0.0, rb.y - 0.5) * tw.y + vec3(rc.x - 0.5, rc.y - 0.5, 0.0) * tw.z;
      float mk = texture2D(uMc, tp.xz * 0.6 + tp.y * 0.3).g; ${map ? 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2))), diffuseColor.rgb, 0.35);' : ''} diffuseColor.rgb *= ${map ? '1.0' : '0.25 + rk.z * 1.65'} * (0.85 + 0.3 * mk); float tpk = uTop.w * smoothstep(0.42, 0.66, hwn.y + (mk - 0.5) * 0.7 + (rk.z - 0.46) * 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, uTop.rgb * (0.9 + 0.2 * rb.z), tpk);`);
    F('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(rn, 0.0)).xyz * ${map ? '0.4' : '1.5'} * (1.0 - tpk * 0.7));`);
  });
}
// list: [x, y, z, poloměr nebo [rx, ry, rz], otočení]; vrátí funkci, která je vymění za skutečné, až se načtou
export function rocks(L, list, { top, color, scan = true, detail = 7 } = {}) {
  const group = new THREE.Group(); L.raw(group); let real = false; const o = new THREE.Object3D(), c = new V3(), s = new V3();
  const fill = (geos, mat) => { for (const m of group.children.slice()) { group.remove(m); m.dispose(); m.geometry.dispose(); m.material.dispose(); } const by = geos.map(() => []); list.forEach((t, i) => by[(i * 3 + 1) % geos.length].push(t)); by.forEach((l, k) => { if (!l.length) return; const g = geos[k]; g.computeBoundingBox(); g.boundingBox.getSize(s); g.boundingBox.getCenter(c); const m = new THREE.InstancedMesh(g, mat, l.length); l.forEach(([x, y, z, R, ry = 0], i) => { const q = Array.isArray(R) ? R : [R, R * 0.85, R]; o.scale.set(q[0] * 2 / s.x, q[1] * 2 / s.y, q[2] * 2 / s.z); o.rotation.set(0, ry, 0); o.position.copy(c).multiply(o.scale).applyAxisAngle(UP, ry).negate().add(new V3(x, y, z)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; m.userData.hdSkip = true; group.add(m); }); };
  fill([1, 2, 3].map((q) => stoneGeo(q, detail)), rockMat({ top, color }));
  const check = () => { if (real || !scan) return; const S = SCAN.now(); if (!S || !S.rocks || !S.rockT) return; real = true; const mat = rockMat({ top, key: 'foto', map: { map: S.rockT[0], normalMap: S.rockT[1] } }); mat.map.userData.kind = 'steel'; mat.color.set(color ?? 0xffffff); if (color === undefined) mat.color.setRGB(1.75, 1.72, 1.7); fill(S.rocks.map((g) => g.clone()), mat); };
  check(); return check;
}
// oblý polštář sněhu na střechu, lavičku nebo kmen
export function pillow(w, h, d, seed = 1, n = 22) { const g = new THREE.SphereGeometry(1, n, Math.round(n * 0.6)), p = g.attributes.position, q = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e); for (let i = 0; i < p.count; i++) { const x = q(p.getX(i), 0.5), y = q(p.getY(i), 0.72), z = q(p.getZ(i), 0.5); const k = y > 0 ? 1 + 0.12 * Math.sin(x * 3 + seed) + 0.1 * Math.sin(z * 4 + seed * 2) : 0.25; p.setXYZ(i, x * w / 2, y * h * k, z * d / 2 * (1 + 0.03 * Math.sin(x * 9 + seed))); } const s = mergeVerts(g); s.computeVertexNormals(); return s; }
export const own = (L, g, m, sh = true) => { const o = new THREE.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; o.userData.hdSkip = true; return L.raw(o); };
export const mergeSnow = (list) => { const l = list.map(([g, x, y, z, rx = 0, ry = 0, rz = 0]) => { const q = g.index ? g.toNonIndexed() : g.clone(); for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal') q.deleteAttribute(a); return q.applyMatrix4(M4.compose(new V3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new V3(1, 1, 1))); }); return mergeGeometries(l); };
// světýlka: svítí víc než bílá, takže kolem nich vznikne záře
export function bulbs(L, list, r = 0.2, k = 2.2) { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), patch(new THREE.MeshStandardMaterial({ roughness: 0.18 }), () => 'zar', null, (F) => F('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (0.35 + 0.65 * pow(abs(dot(normal, normalize(vViewPosition))), 2.0));')), list.length), c = new THREE.Color(); list.forEach(([x, y, z, h], i) => { m.setMatrixAt(i, M4.makeTranslation(x, y, z)); m.setColorAt(i, c.set(h).multiplyScalar(k)); }); m.computeBoundingSphere(); m.userData.hdSkip = true; return L.raw(m); }

// zimní čepice s bambulí a brusle pro lidi: po jednom kusu na kost
export const WOOL = (c) => [c, 0.95, 0, P.cloth], hatGeo = (c, c2 = 0xf2efe6) => new Kit().at(0, 0.062, 0.004, 0, -0.16).add(new THREE.SphereGeometry(0.0745, 20, 12, 0, 6.3, 0, 1.62).scale(0.98, 1.16, 1.06), WOOL(c)).add(new THREE.TorusGeometry(0.0725, 0.0125, 7, 24).rotateX(PI / 2).scale(0.98, 1.5, 1.07), WOOL(c2)).ball(0.024, WOOL(c2), 0, 0.094, -0.004);

// ---------- led
const iceTex = () => keep('led', quality().ultra ? 2048 : 1024, (S) => {
  const k = S / 1024, mk = (seed) => { const r = random(seed), lines = []; const walk = (x, y, a, n, w) => { const pts = [[x, y]]; for (let i = 0; i < n; i++) { a += (r() - 0.5) * 0.55; const l = (9 + r() * 22) * k; x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push([x, y]); if (w > 0.9 && r() < 0.13) walk(x, y, a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.9), 4 + Math.floor(r() * 12), w * 0.55); } lines.push([pts, w]); }; for (let i = 0; i < 9; i++) walk(r() * S, r() * S, r() * 6.28, 26 + Math.floor(r() * 30), 1.3 + r() * 1.7); for (let i = 0; i < 14; i++) walk(r() * S, r() * S, r() * 6.28, 6 + Math.floor(r() * 8), 0.8); return lines; };
  const L = mk(5), draw = (G, w, c, blur) => { const g = canvas(S); g.lineCap = g.lineJoin = 'round'; for (const [pts, q] of L) for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) { g.strokeStyle = c; g.lineWidth = Math.max(0.7, q * w * k); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b))); g.stroke(); } if (blur) G.filter = `blur(${blur * k}px)`; G.drawImage(g.canvas, 0, 0); G.filter = 'none'; };
  return pack(S, [
    (g) => draw(g, 0.9, 'rgba(255,255,255,.9)'),
    // bubliny metanu v hloučcích, každá má světlejší okraj
    (g) => { const r = random(71); for (let i = 0; i < 34; i++) { const x = r() * S, y = r() * S, n = 3 + Math.floor(r() * 16), sp = (16 + r() * 52) * k; for (let j = 0; j < n; j++) { const a = r() * 6.28, d = Math.sqrt(r()) * sp, q = (1.2 + r() * r() * 13) * k; wrap(S, x + Math.cos(a) * d, y + Math.sin(a) * d, 30 * k, (X, Y) => { const G = g.createRadialGradient(X, Y, 0, X, Y, q); G.addColorStop(0, 'rgba(255,255,255,.5)'); G.addColorStop(0.72, 'rgba(255,255,255,.72)'); G.addColorStop(0.93, 'rgba(255,255,255,.95)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.beginPath(); g.ellipse(X, Y, q, q * (0.8 + r() * 0.2), a, 0, 7); g.fill(); }); } } },
    // rýhy od bruslí: dlouhé oblouky, často ve dvojicích
    (g) => { const r = random(37); for (let i = 0; i < 165; i++) { const q = (70 + r() * 420) * k, x = r() * S, y = r() * S, a = r() * 6.28, l = 0.25 + r() * 1.1, two = r() < 0.4 ? (5 + r() * 4) * k : 0; for (const o of two ? [0, two] : [0]) wrap(S, x, y, q * 1.1, (X, Y) => { g.strokeStyle = `rgba(255,255,255,${0.16 + r() * 0.5})`; g.lineWidth = (0.6 + r() * 0.9) * (k > 1 ? 1.4 : 1); g.beginPath(); g.arc(X, Y, q + o, a, a + l); g.stroke(); }); } },
    (g) => { draw(g, 7, 'rgba(255,255,255,.34)', 5); draw(g, 1.6, 'rgba(255,255,255,.75)', 1); },
  ]);
});
export function iceMat(A, B) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, envMapIntensity: 1 }), n = () => (quality().ultra ? 9 : quality().cloud[2] > 40 ? 6 : quality().cloud[2] > 30 ? 3 : 2);
  return patch(m, () => 'led' + n(), () => ({ uIce: { value: iceTex() }, uMc: shared.uHdMac, uSn: { value: surf('snow') } }), (F) => {
    F('#include <common>', `#include <common>\n uniform sampler2D uIce; ${SNOW_PARS}`);
    F('#include <map_fragment>', `${WORLD} vec3 hv = -normalize(vHdFogDir); vec2 p = hw.xz, par = -hv.xz / (hv.y + 0.42) * 0.7; float near = exp(-hd * 0.03);
      vec4 m1 = texture2D(uMc, p * 0.0125 + 0.13), m2 = texture2D(uMc, p * 0.055), m3 = texture2D(uMc, p * 0.31), i0 = texture2D(uIce, p / 15.0), i1 = texture2D(uIce, p.yx / 27.0 + 0.31);
      // praskliny vedou do hloubky: stejná čára se hledá i pod povrchem
      float veil = 0.0; for (int i = 1; i <= ${n()}; i++) { float q = float(i) / ${n()}.0; veil = max(veil, texture2D(uIce, (p + par * q * 1.5) / 15.0).a * (1.0 - q * 0.8)); }
      float b1 = texture2D(uIce, (p + par * 0.35) / 11.0 + 0.2).g, b2 = texture2D(uIce, (p + par * 1.1) / 8.0 + 0.57).g, cl = smoothstep(0.36, 0.54, m2.g);
      vec3 ice = mix(vec3(0.01, 0.055, 0.075), vec3(0.045, 0.2, 0.24), smoothstep(0.36, 0.66, m1.r + (m2.r - 0.5) * 0.35)); ice *= 0.82 + 0.5 * m3.b;
      ice += veil * vec3(0.24, 0.4, 0.43); ice = mix(ice, vec3(0.2, 0.4, 0.45), b2 * cl * 0.5); ice = mix(ice, vec3(0.5, 0.64, 0.68), b1 * cl * 0.72);
      float sc = max(i0.b, i1.b * 0.7) * (0.25 + 0.55 * near) * (0.45 + 0.9 * m2.b), cr = max(i0.r, i1.r * 0.6) * (0.35 + 0.65 * near);
      float e = length(p / vec2(${A.toFixed(1)}, ${B.toFixed(1)})), dust = smoothstep(0.56, 0.74, m2.r * 0.62 + m1.g * 0.42 + (m3.r - 0.5) * 0.24) * 0.6; dust = max(dust, smoothstep(0.9, 1.0, e + (m2.g - 0.5) * 0.09 + (m3.g - 0.5) * 0.03));
      float wh = clamp(cr * 0.75 + sc * 0.62, 0.0, 1.0); ice = mix(ice, vec3(0.66, 0.76, 0.8), wh); ice = mix(ice, vec3(0.84, 0.88, 0.92), dust); diffuseColor.rgb = ice;
      vec2 hn = (m3.xy - 0.5) * 0.05 * near + (texture2D(uSn, p / 7.0).xy - 0.5) * dust * 0.9 + (i0.b - 0.3) * 0.02;`);
    F('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(0.1 + wh * 0.4 + dust * 0.75 + (m2.g - 0.5) * 0.08, 0.05, 1.0);');
    F('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${TILT('hn', '1.0')}`);
    F('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n hdPud = max(hdPud, 0.78 * (1.0 - dust) * (1.0 - wh * 0.55)); hdPudN = hn * 0.35;');
    F('#include <opaque_fragment>', 'outgoingLight += reflectedLight.directDiffuse * hGl(p, -hv, hd) * dust * 8.0;\n #include <opaque_fragment>');
  });
}

// ---------- rákos: stébla s palicemi, listy a trocha sněhu. Těsně u kamery se sklopí, aby nezakrýval výhled.
function reeds(L, list) {
  const U = quality().ultra, r = random(51), pos = [], nor = [], col = [], c = new THREE.Color(), strip = (x, z, a, h, w, bend, c0, c1, n = U ? 4 : 3) => { const dx = Math.cos(a), dz = Math.sin(a), at = (u) => [x + dx * bend * u * u * h, h * (u - bend * 0.35 * u * u * u), z + dz * bend * u * u * h]; for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n, p = at(u), q = at(v), wa = w * (1 - u * 0.85), wb = w * (1 - v * 0.85), P0 = [p[0] - dz * wa, p[1], p[2] + dx * wa], P1 = [p[0] + dz * wa, p[1], p[2] - dx * wa], Q0 = [q[0] - dz * wb, q[1], q[2] + dx * wb], Q1 = [q[0] + dz * wb, q[1], q[2] - dx * wb]; for (const [t, k] of [[P0, u], [P1, u], [Q0, v], [P1, u], [Q1, v], [Q0, v]]) { pos.push(...t); nor.push(dx * 0.4, 0.8, dz * 0.4); c.copy(c0).lerp(c1, k); col.push(c.r, c.g, c.b); } } };
  const dry = [0x9a7a48, 0xb8975c, 0x8a6a3a, 0xc2a468].map((h) => new THREE.Color(h)), dark = new THREE.Color(0x4a3820);
  for (let i = 0; i < (U ? 26 : 19); i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 1.25, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 2.6 + r() * 2.9, k = dry[i % 4]; strip(x, z, r() * 6.28, h, 0.045, 0.06 + r() * 0.1, dark, k, 1); strip(x, z, r() * 6.28, h * 0.7, 0.085, 0.3 + r() * 0.7, dark, k); if (i % 2) strip(x, z, r() * 6.28, h * 0.85, 0.07, 0.2 + r() * 0.5, dark, k); }
  const stalk = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) stalk.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  const head = []; for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4, d = 0.25 + (i % 3) * 0.38, h = 3.9 + (i * 0.37) % 1.3; for (const [g, hex] of [[new THREE.CylinderGeometry(0.028, 0.045, h, 4, 1, true).translate(0, h / 2, 0), 0x9a7a48], [new THREE.CapsuleGeometry(0.1, 0.6, U ? 3 : 2, U ? 8 : 6).translate(0, h + 0.3, 0), 0x3d2413], [new THREE.SphereGeometry(0.115, 6, 4).scale(1, 0.9, 1).translate(0, h + 0.7, 0), 0xe6ecf2]]) { const q = g.toNonIndexed(); q.deleteAttribute('uv'); c.set(hex); q.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: q.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3)); head.push(q.rotateZ((i % 2 ? 1 : -1) * 0.05).translate(Math.cos(a) * d, 0, Math.sin(a) * d)); } }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }); patch(mat, () => 'rakos', () => ({}), (F, V) => { V('#include <common>', '#include <common>\n uniform float uHdTime;'); V('#include <begin_vertex>', '#include <begin_vertex>\n { vec3 b = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz; float k = smoothstep(3.5, 8.0, distance(b.xz, cameraPosition.xz)); transformed *= vec3(0.3 + 0.7 * k, k, 0.3 + 0.7 * k); transformed.xz += vec2(sin(uHdTime * 1.3 + b.x), cos(uHdTime * 1.1 + b.z)) * 0.012 * position.y * position.y; }'); F('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); });
  const g = mergeGeometries([stalk, ...head]), m = new THREE.InstancedMesh(g, mat, list.length), o = new THREE.Object3D(); list.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.rotation.y = i * 2.4; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.computeBoundingSphere(); m.castShadow = true; m.receiveShadow = true; m.userData.hdSkip = true; L.raw(m);
}

// ---------- rybník
export function pond(L0, { A, B, HOLES, HR }) {
  SCAN.use(104); const all = [], L = Object.create(L0, { raw: { value: (o) => { all.push(o); return L0.raw(o); } } });
  const snow = snowMat(), r = random(913), kit = new Kit(), rnd = (a, b) => a + r() * (b - a), ang = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  // břeh: pozvolna nahoru, kolem ledu val odházeného sněhu, dál vlny závějí
  const bank = (x, z) => { const R = Math.hypot(x / A, z / B), a = Math.atan2(z / B, x / A), e = R - 1 + 0.012 * Math.sin(a * 13) + 0.007 * Math.sin(a * 31 + 1), open = 1 - sm(0.34, 0.2, ang(a, PI / 2)); if (e < -0.06) return -0.12; const n = Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * Math.cos(z * 0.19 + 1), lump = Math.sin(x * 0.9 + z * 0.4) * Math.sin(z * 0.8 - x * 0.3);
    return -0.12 + sm(-0.02, 0.05, e) * 0.8 + open * Math.exp(-(((e - 0.075) / 0.032) ** 2)) * (0.75 + 0.35 * Math.sin(a * 23) + 0.2 * lump) + sm(0.05, 0.35, e) * (0.3 + n * 0.55 + lump * 0.12) + sm(0.3, 1.2, e) * (n * 1.5 + 0.8) + Math.max(0, R - 2.6) * 1.9; };
  { const na = quality().ultra ? 300 : 190, nr = 46, pos = [], ix = []; for (let j = 0; j <= nr; j++) { const R = 0.95 + Math.pow(j / nr, 2.1) * 4.5; for (let i = 0; i < na; i++) { const a = i / na * 2 * PI, x = Math.cos(a) * A * R, z = Math.sin(a) * B * R; pos.push(x, bank(x, z), z); } } for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * na + i, b = j * na + (i + 1) % na; ix.push(a, b, a + na, b, b + na, a + na); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); own(L, g, snow, false); }
  const ice = own(L, new THREE.CircleGeometry(1.03, 120).rotateX(-PI / 2).scale(A, 1, B), iceMat(A, B), false); ice.position.y = 0.03;

  // stromy: pár velkých blízko, za nimi les; směrem k boudě zůstává volno
  const near = [[0.2, 1.5, 19], [0.62, 1.42, 15], [0.95, 1.62, 22], [2.1, 1.6, 20], [2.55, 1.42, 16], [2.95, 1.55, 23], [3.6, 1.5, 17], [4.05, 1.55, 21], [5.2, 1.6, 22], [5.65, 1.45, 16], [6, 1.65, 20], [4.72, 1.85, 24]].map(([a, k, h]) => { const x = Math.cos(a) * A * k, z = Math.sin(a) * B * k; return [x, bank(x, z) - 0.3, z, h, h * 0.27]; });
  spruces(L, near, { full: quality().cloud[2] > 40 ? 1 : 0, chunk: lean() ? 45 : 400, name: 1 }); const far = [], N = quality().ultra ? 330 : L.touch ? 130 : lean() ? 170 : 210; for (let i = 0; i < N * 3 && far.length < N; i++) { const a = r() * 2 * PI, k = 1.72 + Math.pow(r(), 1.3) * 1.35, x = Math.cos(a) * A * k, z = Math.sin(a) * B * k * 1.15; if (ang(a, PI / 2) < 0.24 && k < 2.1 || Math.sin(a * 3 + 1) * 0.5 + 0.5 < r() * 0.75) continue; const h = rnd(13, 27); far.push([x, bank(x, z) - 0.4, z, h, h * rnd(0.2, 0.27)]); } spruces(L, far, { full: -1, chunk: lean() ? 60 : 100, shadow: false });
  const rk = rocks(L, [[2.35, 1.1, 1.5], [3.3, 1.13, 1.9], [3.42, 1.09, 0.9], [4.4, 1.12, 1.6], [5.4, 1.1, 1.2], [0.32, 1.11, 1.7], [0.42, 1.08, 0.8]].map(([a, k, q], i) => { const x = Math.cos(a) * A * k, z = Math.sin(a) * B * k; return [x, bank(x, z) + q * 0.15, z, [q * 1.25, q * 0.8, q], i * 1.9]; }));
  { const l = []; for (let i = 0; i < 300 && l.length < (quality().ultra ? 72 : 52); i++) { const a = r() * 2 * PI; if (ang(a, PI / 2) < 0.75 || ang(a, 5.95) < 0.14 || Math.sin(a * 5 + 0.6) < -0.1) continue; const k = 1.0 + r() * 0.075, x = Math.cos(a) * A * k, z = Math.sin(a) * B * k; l.push([x, Math.max(0, bank(x, z)) - 0.1, z, rnd(0.75, 1.2)]); } reeds(L, l); }

  // bouda ze srubových klád; okno, pult, police a svítící lampa
  const LOG = [0x8a623c, 0.85, 0, P.wood, 0.5], DK = [0x4a3220, 0.9, 0, P.wood, 0.3], PL = [0xa87c4e, 0.75, 0, P.wood, 0.4], ST = [0x8d949b, 0.35, 0.9, P.steel], tops = []; {
    const log = (l, x, y, z, ry, q = 0.52) => kit.add(new THREE.CylinderGeometry(q, q * 1.04, l, lean() ? 9 : 12).rotateZ(PI / 2), LOG, x, y, z, 0, ry, 0);
    for (let i = 0; i < 11; i++) { const y = 0.5 + i * 0.98; log(17.6, 0, y, 52.6, 0); for (const s of [-1, 1]) log(11.4, s * 7.5, y + 0.45, 48, PI / 2); if (y < 3.6 || y > 9) log(17.6, 0, y, 43.4, 0); else for (const s of [-1, 1]) log(3.3, s * 7.1, y, 43.4, 0); }
    kit.box(11.2, 0.45, 0.9, DK, 0, 9.1, 43.1).box(11.2, 0.4, 0.9, DK, 0, 3.75, 43.1); for (const s of [-1, 1]) kit.box(0.5, 5.4, 0.9, DK, s * 5.6, 6.4, 43.1); kit.box(13, 0.34, 2.6, PL, 0, 3.72, 41.9); for (const s of [-1, 1]) kit.box(0.3, 1.9, 0.3, DK, s * 5, 2.7, 42.1, -0.7); kit.box(11, 9, 0.2, [0x5a3b22, 0.9, 0, P.wood], 0, 5, 47.4);
    for (const y of [5.1, 6.8]) { kit.box(9.6, 0.18, 1, PL, 0, y, 46.7); for (let i = 0; i < 13; i++) kit.cyl(0.24, 0.66, 0.27, [[0xb5342c, 0xe9e2d0, 0x3c6b8c, 0xd9a441][i % 4], 0.35], -4.3 + i * 0.72, y + 0.42, 46.6); }
    kit.cyl(0.75, 1.7, 0.75, ST, 3.6, 4.75, 42.4).ball(0.72, ST, 3.6, 5.6, 42.4, [1, 0.5, 1]).cyl(0.07, 0.5, 0.07, ST, 3.6, 4.35, 41.6, PI / 2); for (const x of [-3, -1, 1.4]) { kit.cyl(0.27, 0.62, 0.34, [0xb5281f, 0.35], x, 4.2, 41.8).cyl(0.29, 0.03, 0.29, [0x6a3410, 0.1], x, 4.47, 41.8).add(new THREE.TorusGeometry(0.17, 0.045, 6, 14), [0xb5281f, 0.35], x + 0.37, 4.2, 41.8); }
    kit.box(9.4, 2.3, 0.3, [0x5b3a22, 0.8, 0, P.wood, 0.7], 0, 10.1, 42.8); for (const s of [-1, 1]) { kit.box(11.4, 0.3, 14, DK, s * 4.6, 12.3, 47.6, 0, 0, -s * 0.42); tops.push([pillow(11.6, 0.95, 14.6, s + 2, 30), s * 4.55, 12.55, 47.6, 0, 0, -s * 0.42]); for (let i = 0; i < 17; i++) kit.add(new THREE.ConeGeometry(0.09 + r() * 0.05, 0.5 + r() * 1.3, 6).rotateX(PI), [0xcfe6f2, 0.08, 0.15], s * (9.75 + r() * 0.1), 9.75 - r() * 0.2, 41.4 + i * 0.78); }
    kit.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-8, 10.6, 42.95, 0, 14.2, 42.95, 8, 10.6, 42.95, 8, 10.6, 52.9, 0, 14.2, 52.9, -8, 10.6, 52.9], 3)).setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)), [0x7a5636, 0.85, 0, P.wood]);
    kit.cyl(0.6, 3.4, 0.55, [0x6a6460, 0.9, 0, P.rough, 1], 4.6, 13.4, 50).ball(0.34, [0xffc070, 5, 0, P.glow], -2.2, 8.2, 44.4); }
  // lavičky
  for (const [x, ry] of [[-20, 0.35], [20, -0.35]]) { const z = Math.sqrt(1 - (x / A) ** 2) * B + 5; kit.at(x, bank(x, z) - 0.15, z, ry); for (let i = 0; i < 4; i++) kit.box(8, 0.2, 0.42, PL, 0, 2.4, -0.72 + i * 0.5); for (let i = 0; i < 3; i++) kit.box(8, 0.42, 0.18, PL, 0, 3.1 + i * 0.55, 1.05 + i * 0.1, -0.15); for (const q of [-3.2, 3.2]) kit.box(0.24, 2.5, 0.24, ST, q, 1.2, -0.6).box(0.24, 4.6, 0.24, ST, q, 2.1, 1.12, -0.1).box(0.24, 0.22, 2, ST, q, 2.22, 0.1); tops.push([pillow(7.8, 0.42, 1.9, x), x + Math.sin(ry) * 0.1, bank(x, z) + 2.4, z, 0, ry, 0]); }
  // sloupy, drát a žárovky
  kit.at(); const lights = [], poles = 14, top = []; for (let i = 0; i < poles; i++) { const a = i / poles * 2 * PI, x = Math.cos(a) * A * 1.09, z = Math.sin(a) * B * 1.09; top.push([x, 9.1, z]); kit.add(new THREE.CylinderGeometry(0.15, 0.21, 9.6, 9), [0x6b5440, 0.95, 0, P.wood, 0.6], x, 4.5, z, r() * 0.04, 0, r() * 0.04).ball(0.3, [0xe8eef4, 0.9], x, 9.3, z, [1, 0.5, 1], 10); } top.forEach(([x, y, z], i) => { const [u, , w] = top[(i + 1) % poles], pts = []; for (let j = 0; j <= 9; j++) { const q = j / 9, P0 = [x + (u - x) * q, y - Math.sin(q * PI) * 1.7, z + (w - z) * q]; pts.push(P0); if (j < 9) { lights.push([P0[0], P0[1] - 0.34, P0[2], [0xffb03a, 0xff4636, 0x3aa8ff, 0x52e06a][(i + j) % 4]]); kit.cyl(0.085, 0.2, 0.07, [0x23262a, 0.5], P0[0], P0[1] - 0.1, P0[2], 0, 0, 0, 7); } } kit.tube(pts, 0.03, [0x1c1f22, 0.6], 14, 4); }); bulbs(L, lights, 0.19, 1);
  // sněhulák: koule z nabaleného sněhu, hrnec místo klobouku
  { const a = 5.95, x = Math.cos(a) * A * 1.14, z = Math.sin(a) * B * 1.14, y = bank(x, z) - 0.25, lump = (q, s) => { const g = mergeVerts(new THREE.IcosahedronGeometry(q, 9)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.035 * Math.sin(p.getX(i) * 4 / q + s) * Math.cos(p.getY(i) * 5 / q + s) + 0.018 * Math.sin(p.getZ(i) * 11 / q + s); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.94, p.getZ(i) * k); } g.computeVertexNormals(); return g; }; for (const [h, q, s] of [[1.5, 1.8, 1], [3.95, 1.35, 4], [5.9, 0.98, 7]]) tops.push([lump(q, s), x, y + h, z]);
    kit.at(x, y, z); kit.add(new THREE.ConeGeometry(0.17, 1.05, 12).rotateZ(PI / 2), [0xd96a1c, 0.6, 0, P.rough], -1.35, 5.95, 0); for (const q of [-0.32, 0.32]) kit.ball(0.12, [0x17171a, 0.6, 0, P.rough], -0.86, 6.25, q, 1, 8); for (const [h, q] of [[4.6, 1.16], [4.05, 1.32], [3.5, 1.24]]) kit.ball(0.12, [0x17171a, 0.6, 0, P.rough], -q, h, 0, 1, 8); for (let i = 0; i < 6; i++) kit.ball(0.065, [0x17171a, 0.6], -0.9 + Math.abs(i - 2.5) * 0.03, 5.5 + Math.abs(i - 2.5) * 0.06, (i - 2.5) * 0.13, 1, 6);
    kit.cyl(0.74, 1, 0.8, [0x2f4f74, 0.3, 0.1, 0, 1], 0, 7.25, 0).add(new THREE.TorusGeometry(0.8, 0.05, 6, 24).rotateX(PI / 2), [0x1f344c, 0.4], 0, 7.75, 0).add(new THREE.TorusGeometry(0.28, 0.06, 6, 14), [0x1f344c, 0.4], 0, 7.35, 0.92, 0, PI / 2); kit.add(new THREE.TorusGeometry(0.92, 0.24, 8, 26).rotateX(PI / 2), WOOL(0xb5262f), 0, 5.1, 0).box(0.14, 1.7, 0.5, WOOL(0xb5262f), -1.18, 4.25, 0.45, 0, 0, -0.18);
    for (const s of [-1, 1]) { const b = [0x4a3626, 0.95, 0, P.wood, 0.4]; kit.tube([[-0.1, 4.3, s * 1.1], [-0.3, 4.9, s * 2.2], [-0.5, 5.7, s * 3.1]], 0.075, b, 8, 5).tube([[-0.3, 4.9, s * 2.2], [-0.9, 5.5, s * 2.7]], 0.045, b, 4, 4).tube([[-0.38, 5.2, s * 2.6], [0.2, 5.8, s * 2.9]], 0.04, b, 4, 4); } kit.at(); }
  own(L, mergeSnow(tops), snow);

  // ---------- díry: kry kolem vody, kužely s odrazkou a páska
  const ICE = [0xbfdbe6, 0.12, 0.05, 0, 0.45], CONE = [0xe8540f, 0.5], WH = [0xf1f1ee, 0.35];
  for (const [x, z] of HOLES) {
    for (let i = 0; i < 24; i++) { const a = (i + r() * 0.7) / 24 * 2 * PI, q = rnd(0.28, 0.62), s = new THREE.Shape(), n = 5; for (let j = 0; j < n; j++) { const b = j / n * 2 * PI, l = q * rnd(0.7, 1.1); if (j) s.lineTo(Math.cos(b) * l, Math.sin(b) * l); else s.moveTo(Math.cos(b) * l, Math.sin(b) * l); } const d = HR + rnd(-0.12, 0.45); kit.add(new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).rotateX(-PI / 2), ICE, x + Math.cos(a) * d, rnd(0.03, 0.12), z + Math.sin(a) * d, rnd(-0.28, 0.28), rnd(0, 6), rnd(-0.28, 0.28)); }
    const cs = [0, 1, 2, 3].map((i) => [x + Math.cos(i * 1.571 + 0.78) * 3.1, z + Math.sin(i * 1.571 + 0.78) * 3.1]); cs.forEach(([u, v], i) => { const V = (l) => l.map(([a, b]) => new THREE.Vector2(a, b)); kit.add(new THREE.LatheGeometry(V([[0.44, 0.12], [0.3, 0.72], [0.235, 1], [0.13, 1.5], [0.085, 1.85], [0.05, 1.88], [0, 1.88]]), 22), CONE, u, 0.05, v).add(new THREE.LatheGeometry(V([[0.318, 0.7], [0.318, 0.72], [0.252, 1], [0.248, 1]]), 22), WH, u, 0.05, v).add(new THREE.LatheGeometry(V([[0.196, 1.24], [0.15, 1.46]]), 22), WH, u, 0.05, v).box(1.02, 0.13, 1.02, [0x1d1e20, 0.9, 0, P.rough, 0.3], u, 0.1, v);
      const [q, w] = cs[(i + 1) % 4], l = Math.hypot(q - u, w - v), ry = -Math.atan2(w - v, q - u); for (let j = 0; j < 10; j++) { const t = (j + 0.5) / 10, sag = (k) => 1.78 - Math.sin(k * PI) * 0.2, sl = Math.atan2(sag((j + 1) / 10) - sag(j / 10), l / 10); kit.add(new THREE.BoxGeometry(l / 10 + 0.01, 0.21, 0.015), j % 2 ? [0xf2f0ec, 0.3] : [0xc9252b, 0.3], u + (q - u) * t, sag(t), v + (w - v) * t, 0.12 * Math.sin(j), ry, sl); } });
  }
  kit.cast(own(L, kit.geo(), stuff()));
  // odraz v ledu se počítá, jen když je led v záběru
  { const fr = new THREE.Frustum(), m4 = new THREE.Matrix4(), box = new THREE.Box3(new V3(-A - 1, -0.1, -B - 1), new V3(A + 1, 0.1, B + 1)); let seen = true, eye = true;
    for (const q of all) q.traverse((o) => { if (!o.isMesh || o.userData.hdNoMirror) return; const f = o.onBeforeRender, n = o.count, set = (on) => { if (o.isInstancedMesh) o.count = on ? n : 0; else o.geometry.setDrawRange(0, on ? Infinity : 0); };
      o.onBeforeRender = (a, b, c, ...z) => { if (!c.isPerspectiveCamera) return; eye = c.matrixWorld.elements[13] > 0; if (eye && o === all[0]) seen = fr.setFromProjectionMatrix(m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)).intersectsBox(box); if (!eye && !seen) set(false); f.call(o, a, b, c, ...z); }; o.onAfterRender = () => { if (!eye && !seen) set(true); }; }); }
  return { snow, bank, check: rk };
}
