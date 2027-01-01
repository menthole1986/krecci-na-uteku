// Level 5 v Realismu: Mazda zblízka, lano, prach a jiskry, detaily vozovky, mobiliář ulic, tramvaj a vchod domu u cíle.
// Všechno se počítá v kódu, nic se nestahuje. Obecné povrchy (asfalt, omítka, tráva, stromy) dělají sdílené soubory.
// V kvalitě Ultra se v laku a sklech odráží skutečná ulice, jinde její levná spočítaná náhrada.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HD, quality, qualityName } from './hdset.js';
import { shared } from './hdsky.js';

const PI = Math.PI, V3 = THREE.Vector3, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const level = () => ({ low: 0, med: 1, high: 2, ultra: 3 })[qualityName()] ?? 1;
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---------- odraz ulice: domy po stranách, silnice dole, nad nimi nebe
const U = { uL5A: { value: new THREE.Vector4(0, 0, -1, 0) }, uL5S: { value: 0 }, uL5Cube: { value: null }, uL5On: { value: 0 }, uL5Brake: { value: 0 } };
const PARS_V = '\nvarying vec3 vL5W, vL5O; varying vec3 vL5M; varying vec2 vL5U;\n';
const MAIN_V = (m) => `#include <project_vertex>\n vL5O = position; vL5W = (modelMatrix * vec4(transformed, 1.0)).xyz; vL5U = uv; ${m ? 'vL5M = aM;' : 'vL5M = vec3(0.0);'}`;
const ENV = (ultra) => THREE.ShaderChunk.envmap_physical_pars_fragment.replace('vec3 getIBLRadiance', 'vec3 l5Ibl') + `
#ifdef USE_ENVMAP
 uniform vec4 uL5A; uniform float uL5S; ${ultra ? 'uniform samplerCube uL5Cube; uniform float uL5On;' : ''}
 float l5Hash(float n) { return fract(sin(n * 91.17) * 4375.85); }
 vec3 getIBLRadiance(const in vec3 viewDir, const in vec3 normal, const in float roughness) {
  vec3 sky = l5Ibl(viewDir, normal, roughness), r = inverseTransformDirection(normalize(mix(reflect(-viewDir, normal), normal, roughness * roughness)), viewMatrix);
  ${ultra ? 'if (uL5On > 0.5) return clamp(textureLod(uL5Cube, r, 0.4 + roughness * 6.5).rgb, vec3(0.0), vec3(2.5));' : ''}
  vec2 f = uL5A.zw, d = vec2(-f.y, f.x), q = vL5W.xz - uL5A.xy; float rl = dot(r.xz, d), rf = dot(r.xz, f), la = dot(q, d), lo = dot(q, f) + uL5S, b = 0.09 + roughness * 0.5;
  float sd = rl > 0.0 ? 1.0 : -1.0, t = (sd * 25.0 - la) / (abs(rl) < 0.02 ? sd * 0.02 : rl), y = vL5W.y + r.y * t, u = lo + rf * t, c = floor(u / 74.0 + sd * 0.31), g = fract(u / 74.0 + sd * 0.31);
  float H = 26.0 + 26.0 * l5Hash(c + sd * 7.0), open = smoothstep(0.0, b, min(g, 1.0 - g) - 0.05), wall = smoothstep(H + 60.0 * b, H - 60.0 * b, y) * open * exp(-t * 0.006);
  vec2 w = abs(fract(vec2(u / 12.0, y / 12.0)) - 0.5); float win = smoothstep(0.3 + b, 0.3 - b, max(w.x, w.y)) * (1.0 - b); float lit = smoothstep(-0.3, 0.5, dot(-d * sd, normalize(vec2(-0.8, 0.5))));
  vec3 facade = mix(mix(vec3(0.2, 0.22, 0.27), vec3(0.8, 0.69, 0.54), lit), vec3(0.07, 0.09, 0.12), win * 0.6);
  vec3 col = mix(sky, facade * (0.8 + 0.3 * l5Hash(c * 3.0)), wall * 0.9);
  float tg = vL5W.y / max(0.02, -r.y), gl = la + rl * tg, mark = smoothstep(0.5 + b * 4.0, 0.2, abs(gl + 5.2)) * step(0.5, fract((lo + rf * tg) / 12.0));
  vec3 road = vec3(0.15, 0.135, 0.12) + mark * 0.4; road *= 0.25 + 0.75 * smoothstep(1.0, 9.0, tg); road = mix(road, vec3(0.34, 0.2, 0.13), smoothstep(14.0, 17.0, abs(gl)) * 0.7);
  return mix(col, road, smoothstep(b * 0.6, -b * 0.6, r.y));
 }
#endif`;
// společná úprava materiálu: přidá odraz ulice a vlastní kousky shaderu
function patch(mat, key, { street = true, mix = false, rough = '', normal = '', emit = '', lights = '', uni = {}, pars = '' } = {}) {
  const ul = quality().ultra === true; mat.userData.hdInfo = { surf: 'car' };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, U, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + PARS_V + (mix ? 'attribute vec3 aM;' : '')).replace('#include <project_vertex>', MAIN_V(mix));
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>' + PARS_V + pars);
    if (street) f = f.replace('#include <envmap_physical_pars_fragment>', ENV(ul));
    if (rough) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + rough);
    if (normal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal);
    if (emit) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emit);
    if (lights) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + lights);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `l5-${key}-${+ul}`; return mat;
}

// ---------- lak, sklo, světla, pneumatiky
const DIRT = 'vec4 l5n = texture2D(uHdMac, vL5O.zy * 0.11 + vL5O.x * 0.07);';
function paint(color, k = 1, tail = false) {   // k: měřítko modelu vůči Mazdě, tail: prach zvířený na zádi
  return patch(new THREE.MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.03, side: tail ? THREE.DoubleSide : THREE.FrontSide }), 'lak' + +tail + k, {
    pars: 'float l5Dust = 0.0; vec3 l5h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }',
    rough: `${DIRT} float ly = vL5O.y * ${k.toFixed(3)}; l5Dust = smoothstep(1.7, 0.55, ly + (l5n.g - 0.5) * 0.9) * 0.55${tail ? ' + smoothstep(4.9, 5.6, vL5O.z) * smoothstep(2.9, 1.0, ly) * 0.16' : ''} + l5n.r * 0.05;
     diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.17, 0.13), l5Dust * 0.62); roughnessFactor = mix(roughnessFactor, 0.85, l5Dust); metalnessFactor *= 1.0 - l5Dust;`,
    // drobné kovové vločky v laku, vidět jsou jen zblízka
    normal: `{ vec3 fp = vL5O * ${(210 * k).toFixed(1)}; float fd = 1.0 - smoothstep(0.35, 1.3, length(fwidth(fp))); if (fd > 0.0) normal = normalize(normal + (l5h3(floor(fp)) - 0.5) * 0.1 * fd); }`,
    lights: 'material.clearcoat *= 1.0 - l5Dust * 0.9; material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.5, l5Dust); { float fv = 1.0 - clamp(dot(nonPerturbedNormal, normalize(vViewPosition)), 0.0, 1.0); material.diffuseColor *= 1.0 - 0.35 * fv; }',
  });
}
const glass = (color, opacity) => patch(new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: 0.03, transparent: opacity < 1, opacity, depthWrite: opacity === 1, specularIntensity: 1, ior: 1.7 }), 'sklo', {
  rough: `${DIRT} roughnessFactor += smoothstep(0.55, 0.8, l5n.g) * 0.06; diffuseColor.rgb += l5n.r * 0.006;`, lights: opacity < 1 ? 'diffuseColor.a = mix(diffuseColor.a, 1.0, pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0) * 0.8);' : '' });
// zadní světla: krycí sklo, v něm svítící proužky; brzda je rozjasní, odrazky dole nesvítí
const tailLamp = () => patch(new THREE.MeshPhysicalMaterial({ color: 0x5a0207, metalness: 0, roughness: 0.4, specularIntensity: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.05 }), 'svetlo', { pars: 'uniform float uL5Brake;',
  emit: 'float up = smoothstep(1.3, 1.5, vL5O.y), third = smoothstep(3.2, 3.3, vL5O.y); float led = 0.9 + 0.1 * sin(vL5O.x * 90.0) * sin(vL5O.y * 90.0); totalEmissiveRadiance += vec3(1.0, 0.012, 0.01) * up * led * mix(0.34 + uL5Brake * 4.2, uL5Brake * 5.0, third);' });
// pneumatika: dezén na běhounu, kroužky a písmo na boku, zaprášené drážky
const tyre = (k = 1) => patch(new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.9, metalness: 0 }), 'guma' + k, { street: false,
  rough: `float rr = length(vL5O.yz) * ${k.toFixed(3)}, an = atan(vL5O.y, vL5O.z), tread = smoothstep(0.785, 0.8, rr), gx = vL5O.x * ${k.toFixed(3)};
   float gr = smoothstep(0.35, 0.75, abs(sin(an * 34.0 + abs(gx) * 26.0))) * smoothstep(0.1, 0.3, abs(sin(gx * 27.0))), ring = smoothstep(0.6, 0.95, abs(sin(rr * 95.0))) * 0.35 + step(0.68, rr) * step(rr, 0.74) * step(0.35, fract(an * 11.0)) * step(0.5, fract(an * 1.2)) * 0.5;
   vec3 du = vec3(0.17, 0.15, 0.125); diffuseColor.rgb = mix(diffuseColor.rgb * (0.9 + ring), mix(diffuseColor.rgb * 0.35, diffuseColor.rgb * 1.5, gr), tread); diffuseColor.rgb = mix(diffuseColor.rgb, du, 0.18 + 0.2 * tread * gr);` });
const colored = (o, key) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), key, {});

// ---------- sběrač dílů: každý kus má barvu, drsnost, kov a svit, všechno v jednom vykreslení
const tc = new THREE.Color(), tm = new THREE.Matrix4(), te = new THREE.Euler(), tq = new THREE.Quaternion();
const mat4 = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => tm.compose(new V3(x, y, z), tq.setFromEuler(te.set(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new V3(...s) : new V3(s, s, s));
function tint(g, color, r = 0.7, m = 0, e = 0) {
  if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 3), a = new Float32Array(n * 3), p = g.attributes.position;
  const mid = (k, i) => { const j = i - (i % 3); return (p.array[j * 3 + k] + p.array[j * 3 + 3 + k] + p.array[j * 3 + 6 + k]) / 3; };   // barva po celých trojúhelnících, ať se nerozpíjí
  for (let i = 0; i < n; i++) { tc.set(typeof color === 'function' ? color(mid(0, i), mid(1, i), mid(2, i)) : color); c.set([tc.r, tc.g, tc.b], i * 3); a.set([r, m, e], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aM', new THREE.BufferAttribute(a, 3)); return g;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (r, h, x = 0, y = 0, z = 0, r2 = r, n = 14) => new THREE.CylinderGeometry(r2, r, h, n).translate(x, y, z);
const rod = (a, b, r = 0.08, n = 6) => { const A = new V3(...a), B = new V3(...b); return new THREE.CylinderGeometry(r, r, A.distanceTo(B), n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
const rbox = (w, h, d, r, x = 0, y = 0, z = 0) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, PI / 2); s.absarc(-a, b, r, PI / 2, PI); s.absarc(-a, -b, r, PI, PI * 1.5); s.absarc(a, -b, r, PI * 1.5, PI * 2); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 5 }).translate(x, y, z - d / 2); };
const STEEL = 0x8f979d, DARK = 0x24272a, GALV = 0xa3a8ab;
const mixMat = (gloss) => patch(new THREE.MeshStandardMaterial({ vertexColors: true }), 'dily' + +gloss, { street: gloss, mix: true,
  rough: `vec4 l5n = texture2D(uHdMac, (vL5W.xz + vL5W.y * vec2(0.7, 0.43)) * 0.13); roughnessFactor = clamp(vL5M.x * (0.78 + l5n.r * 0.5), 0.04, 1.0); metalnessFactor = vL5M.y; diffuseColor.rgb *= 0.82 + l5n.g * 0.36; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.13, 0.105), smoothstep(2.4, 0.0, vL5W.y) * 0.4 * (0.25 + l5n.r) * step(vL5M.z, 0.01));`,
  emit: 'totalEmissiveRadiance += vColor.rgb * vL5M.z;' });

// ---------- kusy mobiliáře; silnice je vždy na straně -x, předek míří k -z
const KIT = {
  lamp: () => [tint(cyl(0.62, 2.6, 0, 1.3), 0x6d757a, 0.55, 0.6), tint(cyl(0.42, 38, 0, 19, 0, 0.24), GALV, 0.45, 0.75), tint(rod([0, 37.6, 0], [-7.6, 40.4, 0], 0.19, 8), GALV, 0.45, 0.75), tint(rbox(2.9, 0.42, 1.2, 0.2, -8.6, 40.5, 0), 0x565d62, 0.4, 0.6), tint(box(2.2, 0.06, 0.9, -8.7, 40.26, 0), 0xdfe6ea, 0.15, 0), tint(box(0.5, 1.5, 0.06, 0, 4.6, 0.44), 0x53595e, 0.6, 0.4)],
  cabinet: () => [tint(box(4.4, 0.7, 2, 0, 0.35, 0), 0x86837d, 0.95), tint(rbox(4.2, 6, 1.8, 0.12, 0, 3.7, 0), 0xa9ada6, 0.6, 0.1), tint(box(4.6, 0.24, 2.2, 0, 6.8, 0), 0x8d918b, 0.55, 0.2), tint(box(0.05, 5.5, 0.04, 0, 3.7, 0.92), 0x50534f, 0.8), tint(box(0.16, 0.7, 0.14, 0.4, 3.8, 0.95), DARK, 0.4, 0.5), ...[0, 1, 2, 3].map((i) => tint(box(1.3, 0.09, 0.05, -1.1, 5.6 - i * 0.24, 0.92), 0x5d615c, 0.8)), tint(box(0.7, 0.7, 0.03, 1.1, 5.4, 0.92), 0xe2c22c, 0.5)],
  pillar: () => [tint(cyl(3.3, 1.4, 0, 0.7, 0, 3.2, 30), 0x77746e, 0.95), tint(new THREE.CylinderGeometry(2.9, 2.9, 11.8, 28, 2, true).translate(0, 7.3, 0), (x, y, z) => [0xd8cfc0, 0x9a4436, 0x38566e, 0xd6a94c, 0x6b7a5a, 0xe4dfd4][(Math.floor((Math.atan2(z, x) + PI) / 0.8976) + Math.floor((y - 1.4) / 5.9) * 2) % 6], 0.75), ...[4.4, 7.4, 10.4].map((y) => tint(cyl(2.95, 0.12, 0, y, 0, 2.95, 30), 0x6a675f, 0.9)), tint(cyl(3.5, 0.8, 0, 13.8, 0, 3.4, 30), 0x4f5654, 0.6, 0.3), tint(new THREE.SphereGeometry(3.3, 30, 10, 0, PI * 2, 0, PI / 2).scale(1, 0.6, 1).translate(0, 14.2, 0), 0x4f5654, 0.55, 0.4)],
  rack: () => [-4, -2, 0, 2, 4].map((z) => tint(new THREE.TorusGeometry(1.5, 0.15, 8, 16, PI).rotateY(0).translate(0, 2.6, z), GALV, 0.3, 0.9)).concat([-4, -2, 0, 2, 4].flatMap((z) => [-1.5, 1.5].map((x) => tint(cyl(0.15, 2.6, x, 1.3, z, 0.15, 8), GALV, 0.3, 0.9)))),
  post: () => [tint(cyl(0.22, 6, 0, 3, 0.2), 0x6d757a, 0.5, 0.6), tint(rbox(2.5, 3.6, 1.7, 0.25, 0, 7, 0), 0xe0701c, 0.35), tint(box(1.7, 0.16, 0.06, 0, 8, 0.87), 0x2a2420, 0.9), tint(box(1.5, 0.9, 0.04, 0, 6.8, 0.87), 0xece6d8, 0.6)],
  planter: () => { const r = rng(5), o = [tint(rbox(5, 2.2, 2.2, 0.15, 0, 1.1, 0), 0x94908a, 0.95), tint(box(4.5, 0.1, 1.8, 0, 2.2, 0), 0x3a2b1f, 1)]; for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 4.3, z = (r() - 0.5) * 1.6, h = 0.7 + r() * 1.1; o.push(tint(new THREE.ConeGeometry(0.16, h, 4).applyMatrix4(mat4(x, 2.2 + h / 2, z, r() * 6, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7)), r() < 0.5 ? 0x4b6b2c : 0x6b8038, 0.85)); if (i % 2) o.push(tint(new THREE.IcosahedronGeometry(0.17 + r() * 0.1, 0).translate(x, 2.3 + h, z), [0xb9304a, 0xd99a2e, 0xe8e0cf, 0x9a4f9c][i % 4], 0.8)); } return o; },
  mast: () => [tint(cyl(0.7, 1.6, 0, 0.8), 0x5b6266, 0.6, 0.5), tint(cyl(0.36, 33, 0, 16.5, 0, 0.26), 0x707a74, 0.5, 0.55), tint(cyl(0.5, 0.4, 0, 33, 0), 0x59615c, 0.5, 0.5)],
  sign: () => [tint(cyl(0.16, 14.6, 0, 7.3, 0, 0.16, 10), GALV, 0.35, 0.85), tint(cyl(0.4, 0.3, 0, 0.15), 0x6a6e70, 0.8), tint(box(0.9, 0.12, 0.22, 0, 12.6, 0.08), GALV, 0.4, 0.8)],
  // obrys přechodné stavby: betonová svodidla a červenobílé zábrany u kanálů
  barrier: () => [...[-1.7, 1.7].map((z) => tint(box(1.3, 0.3, 0.5, 0, 0.15, z), 0x2a2c2e, 0.95)), ...[-1.7, 1.7].map((z) => tint(box(0.16, 3.6, 0.16, 0, 1.9, z), 0xbfc3c4, 0.5, 0.4)), ...Array.from({ length: 8 }, (_, i) => tint(box(0.1, 0.72, 0.56, 0, 3.1, -1.96 + i * 0.56), i % 2 ? 0xc02a22 : 0xeceae4, 0.45)), ...Array.from({ length: 8 }, (_, i) => tint(box(0.1, 0.4, 0.56, 0, 1.6, -1.96 + i * 0.56), i % 2 ? 0xeceae4 : 0xc02a22, 0.45))],
};
const kit = {}; const piece = (k) => kit[k] || (kit[k] = mergeGeometries(KIT[k]()));

// kužel: gumová podstava, ohnutý okraj, dva odrazové pruhy a oděrky
let coneG = null;
const coneGeo = () => coneG || (coneG = mergeGeometries([tint(rbox(1.34, 1.34, 0.13, 0.14).rotateX(PI / 2).translate(0, 0.08, 0), 0x1f2022, 0.95),
  tint(new THREE.LatheGeometry([[0.56, 0.14], [0.53, 0.2], [0.42, 0.62], [0.4, 0.62], [0.33, 0.9], [0.31, 0.9], [0.24, 1.2], [0.11, 1.7], [0.1, 1.77], [0.05, 1.78]].map(([a, b]) => new THREE.Vector2(a, b)), 24), 0xf05a0c, 0.5),
  ...[[0.425, 0.335, 0.63, 0.9], [0.24, 0.19, 1.2, 1.42]].map(([a, b, y0, y1]) => tint(new THREE.CylinderGeometry(b + 0.012, a + 0.012, y1 - y0, 24, 1, true).translate(0, (y0 + y1) / 2, 0), 0xf3f2ec, 0.28))]));

// ---------- kresby na vozovce a značky: jeden obrázek rozdělený na pole
function canvasTex(size, fn) { const c = document.createElement('canvas'); c.width = c.height = size; fn(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const DEC = ['manhole', 'drain', 'tar', 'patch', 'oil', 'skid', 'arrow', 'cracks', 'valve', 'ring', 'shadow', 'pit', 'zebra', 'dirt', 'tar2', 'light'];
const decalTex = (S) => canvasTex(S, (g, s) => {
  const r = rng(41), q = s / 4; const cell = (k, fn) => { const i = DEC.indexOf(k); g.save(); g.beginPath(); g.rect((i % 4) * q, Math.floor(i / 4) * q, q, q); g.clip(); g.translate((i % 4 + 0.5) * q, (Math.floor(i / 4) + 0.5) * q); g.scale(q / 2, q / 2); fn(); g.restore(); };
  const disc = (R, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); }, wob = (x0, y0, x1, y1, w, c, j = 0.12, n = 14) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= n; i++) { const k = i / n, x = x0 + (x1 - x0) * k + (r() - 0.5) * j, y = y0 + (y1 - y0) * k + (r() - 0.5) * j; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); };
  const lid = (R) => { disc(R, 'rgba(38,37,36,0.85)'); disc(R * 0.95, '#5a5754'); disc(R * 0.88, '#2e2d2c'); disc(R * 0.85, '#615d59'); g.save(); g.beginPath(); g.arc(0, 0, R * 0.8, 0, 7); g.clip(); for (let x = -8; x <= 8; x++) for (let y = -8; y <= 8; y++) { g.fillStyle = (x + y) % 2 ? '#47443f' : '#77726b'; g.fillRect(x * R * 0.1 - R * 0.035, y * R * 0.1 - R * 0.035, R * 0.07, R * 0.07); } g.restore(); for (const a of [0, PI]) { g.fillStyle = '#151414'; g.fillRect(Math.cos(a) * R * 0.6 - 0.05, -0.03, 0.1, 0.06); } };
  cell('manhole', () => lid(0.9)); cell('valve', () => { g.fillStyle = '#4d4a46'; g.fillRect(-0.55, -0.55, 1.1, 1.1); lid(0.45); });
  cell('drain', () => { g.fillStyle = 'rgba(20,20,20,0.9)'; g.fillRect(-0.9, -0.66, 1.8, 1.32); g.fillStyle = '#5d5954'; g.fillRect(-0.84, -0.6, 1.68, 1.2); for (let i = 0; i < 9; i++) { g.fillStyle = '#0c0c0c'; g.fillRect(-0.74 + i * 0.167, -0.5, 0.09, 1.0); } });
  for (const k of ['tar', 'tar2']) cell(k, () => { const sn = (x0, y0, a, n, w) => { g.strokeStyle = 'rgba(18,18,19,0.7)'; g.lineCap = g.lineJoin = 'round'; let b = a; for (let i = 0; i < n; i++) { b = a + (b - a) * 0.8 + (r() - 0.5) * 0.7; const x = x0 + Math.cos(b) * 0.05, y = y0 + Math.sin(b) * 0.05; g.lineWidth = w * (0.75 + r() * 0.5); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke(); x0 = x; y0 = y; } }; sn(-0.9, 0.1, 0, 34, 0.042); sn(0, 0.1, k === 'tar' ? 1.2 : -1.3, 15, 0.034); });
  cell('patch', () => { g.fillStyle = 'rgba(30,30,32,0.62)'; g.fillRect(-0.88, -0.88, 1.76, 1.76); g.strokeStyle = 'rgba(12,12,13,0.85)'; g.lineWidth = 0.05; g.strokeRect(-0.88, -0.88, 1.76, 1.76); for (let i = 0; i < 900; i++) { const v = 30 + r() * 90; g.fillStyle = `rgba(${v},${v},${v},0.3)`; g.fillRect(-0.86 + r() * 1.7, -0.86 + r() * 1.7, 0.02, 0.02); } });
  cell('oil', () => { for (let i = 0; i < 16; i++) { const a = r() * 6.3, d = r() * 0.5, R = 0.12 + r() * 0.3, x = Math.cos(a) * d, y = Math.sin(a) * d, G = g.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, 'rgba(10,10,12,0.4)'); G.addColorStop(1, 'rgba(10,10,12,0)'); g.fillStyle = G; g.fillRect(-1, -1, 2, 2); } });
  cell('skid', () => { for (const x of [-0.72, 0.72]) for (let i = 0; i < 26; i++) { const o = x + (r() - 0.5) * 0.2; const G = g.createLinearGradient(0, -1, 0, 1); G.addColorStop(0, 'rgba(12,12,13,0)'); G.addColorStop(0.2 + r() * 0.2, 'rgba(12,12,13,0.2)'); G.addColorStop(1, 'rgba(12,12,13,0)'); g.fillStyle = G; g.fillRect(o - 0.02, -1, 0.045, 2); } });
  const worn = (n) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.6})`; g.beginPath(); g.arc(-1 + r() * 2, -1 + r() * 2, 0.005 + r() * r() * 0.022, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; };
  cell('arrow', () => { g.fillStyle = 'rgba(214,213,204,0.9)'; g.fillRect(-0.09, -0.3, 0.18, 1.2); g.beginPath(); g.moveTo(-0.34, -0.25); g.lineTo(0, -0.95); g.lineTo(0.34, -0.25); g.fill(); worn(420); });
  cell('zebra', () => { g.fillStyle = 'rgba(216,215,206,0.92)'; g.fillRect(-0.9, -0.97, 1.8, 1.94); worn(520); });
  cell('cracks', () => { for (let i = 0; i < 9; i++) wob(-0.9 + r() * 1.8, -0.9 + r() * 1.8, -0.9 + r() * 1.8, -0.9 + r() * 1.8, 0.016, 'rgba(14,14,14,0.75)', 0.2, 12); });
  // výstražný kruh kolem otevřeného kanálu: nastříkaná žlutá barva, musí být vidět zdálky
  cell('ring', () => { g.strokeStyle = '#ffbe12'; g.lineWidth = 0.2; g.beginPath(); g.arc(0, 0, 0.84, 0, 7); g.stroke(); worn(90); });
  cell('pit', () => { disc(0.98, '#55524d'); disc(0.9, '#25221f'); const G = g.createRadialGradient(0, 0.25, 0.1, 0, 0, 0.86); G.addColorStop(0, '#000'); G.addColorStop(0.75, '#060505'); G.addColorStop(1, '#3a332b'); disc(0.84, G); g.strokeStyle = '#4a443c'; g.lineWidth = 0.05; for (let i = 0; i < 3; i++) { g.globalAlpha = 0.9 - i * 0.28; g.beginPath(); g.moveTo(-0.3 + i * 0.03, -0.62 + i * 0.16); g.lineTo(0.3 - i * 0.03, -0.62 + i * 0.16); g.stroke(); } g.globalAlpha = 1; });
  cell('shadow', () => { const im = document.createElement('canvas'); im.width = im.height = 64; const h = im.getContext('2d'), D = h.createImageData(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const u = Math.abs(x - 31.5) / 32, v = Math.abs(y - 31.5) / 32, e = (Math.max(0, 1 - u ** 3) * Math.max(0, 1 - v ** 6)) ** 1.3; D.data[(y * 64 + x) * 4 + 3] = 205 * e; } h.putImageData(D, 0, 0); g.drawImage(im, -1, -1, 2, 2); });
  cell('dirt', () => { for (let i = 0; i < 420; i++) { const a = r() * 6.3, d = r() ** 0.6 * 0.9; g.fillStyle = `rgba(${120 + r() * 50},${98 + r() * 40},${70 + r() * 30},${0.1 + r() * 0.35})`; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d * 0.6, 0.01 + r() * 0.03, 0, 7); g.fill(); } });
  cell('light', () => { const G = g.createRadialGradient(0, 0, 0, 0, 0, 1); G.addColorStop(0, 'rgba(255,255,255,0.9)'); G.addColorStop(0.5, 'rgba(255,255,255,0.25)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(-1, -1, 2, 2); });
});
const SIGNS = ['pozor', 'hlavni', '50', 'parking', 'prechod', 'tram', 'back', 'deti'];
const signTex = () => canvasTex(1024, (g, s) => {
  const q = s / 4, poly = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }, tri = (k, c) => poly([[0, -0.86 * k + 0.1], [0.9 * k, 0.68 * k + 0.1], [-0.9 * k, 0.68 * k + 0.1]], c), rr = (w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(-w, -h, w * 2, h * 2, 0.12); g.fill(); }, txt = (t, k, c, y = 0) => { g.fillStyle = c; g.font = `bold ${k}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, y); };
  const man = (c, k = 1, x = 0) => { g.fillStyle = g.strokeStyle = c; g.beginPath(); g.arc(x, -0.34 * k, 0.1 * k, 0, 7); g.fill(); g.lineWidth = 0.12 * k; g.lineCap = 'round'; for (const [a, b, d, e] of [[0, -0.2, 0, 0.12], [0, 0.12, -0.18, 0.44], [0, 0.12, 0.2, 0.42], [0, -0.14, 0.2, 0.04], [0, -0.14, -0.18, 0.06]]) { g.beginPath(); g.moveTo(x + a * k, b * k); g.lineTo(x + d * k, e * k); g.stroke(); } };
  SIGNS.forEach((k, i) => { g.save(); g.translate((i % 4 + 0.5) * q, (Math.floor(i / 4) + 0.5) * q); g.scale(q / 2, q / 2);
    if (k === 'pozor') { rr(0.96, 0.96, '#f4b90e'); tri(0.98, '#c3201c'); tri(0.72, '#fbf6e6'); g.fillStyle = '#17181a'; g.fillRect(-0.08, -0.22, 0.16, 0.5); g.fillRect(-0.08, 0.36, 0.16, 0.14); } if (k === 'deti') { tri(1, '#c3201c'); tri(0.74, '#f6f4ee'); man('#17181a', 0.72, -0.14); man('#17181a', 0.56, 0.18); }
    if (k === 'hlavni') { poly([[0, -0.94], [0.94, 0], [0, 0.94], [-0.94, 0]], '#f5f4ef'); poly([[0, -0.66], [0.66, 0], [0, 0.66], [-0.66, 0]], '#f2b70f'); }
    if (k === '50') { for (const [R, c] of [[0.93, '#c3201c'], [0.72, '#f6f4ee']]) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); } txt('50', 0.85, '#17181a', 0.04); }
    if (k === 'parking') { rr(0.9, 0.9, '#f3f3ef'); rr(0.84, 0.84, '#1d52a0'); txt('P', 1.35, '#f5f5f0', 0.05); } if (k === 'prechod') { rr(0.9, 0.9, '#f3f3ef'); rr(0.84, 0.84, '#1d52a0'); tri(0.78, '#f5f5f0'); man('#17181a', 0.72); for (let j = -2; j < 3; j++) { g.fillStyle = '#17181a'; g.fillRect(j * 0.18 - 0.05, 0.42, 0.1, 0.12); } }
    if (k === 'tram') { rr(0.62, 0.92, '#f3f3ef'); rr(0.56, 0.86, '#b72a25'); g.fillStyle = '#f5f5f0'; g.beginPath(); g.roundRect(-0.32, -0.52, 0.64, 0.86, 0.1); g.fill(); g.fillStyle = '#b72a25'; g.fillRect(-0.24, -0.4, 0.48, 0.32); txt('ZASTÁVKA', 0.2, '#f5f5f0', 0.58); } g.restore(); });
});
const cellUV = (g, i, n = 4) => { const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, ((i % n) + 0.01 + u.getX(k) * 0.98) / n, 1 - (Math.floor(i / n) + 1 - (0.01 + u.getY(k) * 0.98)) / n); return g; };

// ---------- lano: stočené prameny, prověšení podle tahu, chvění, železné oko u auta a uzel u křečka
function makeRope(q) {
  const N = q > 2 ? 56 : q > 1 ? 36 : 22, K = q > 1 ? 10 : 7, R = 0.1, pos = new Float32Array((N + 1) * (K + 1) * 3), nor = new Float32Array(pos.length), uv = new Float32Array((N + 1) * (K + 1) * 2), ix = [];
  for (let i = 0; i <= N; i++) for (let k = 0; k <= K; k++) { uv.set([i / N, k / K], (i * (K + 1) + k) * 2); if (i < N && k < K) { const a = i * (K + 1) + k, b = a + K + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(n, new THREE.BufferAttribute(a, s)); g.setIndex(ix); g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  const len = { value: 9 }, mat = patch(new THREE.MeshStandardMaterial({ color: 0xc4a673, roughness: 0.95 }), 'lano', { street: false, uni: { uLen: len }, pars: 'uniform float uLen; float l5h = 0.0;',
    rough: `float ph = vL5U.y * 18.85 + vL5U.x * uLen * 11.0, st = abs(sin(ph * 0.5)); l5h = cos(ph * 0.5) * sign(sin(ph * 0.5)); float fb = sin(ph * 7.0 - vL5U.x * uLen * 60.0) * exp(-vFogDepth * 0.09); diffuseColor.rgb *= (0.34 + 0.72 * smoothstep(0.0, 0.75, st)) * (1.0 + fb * 0.16); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.13, 0.1), smoothstep(0.35, 0.95, vL5U.x) * 0.35);`,
    normal: '{ vec3 ax = normalize(dFdx(vViewPosition) * dFdx(vL5U.x) + dFdy(vViewPosition) * dFdy(vL5U.x) + vec3(1e-5)); vec3 sd = cross(normal, ax); normal = normalize(normal + (sd * 0.75 - ax * 0.45) * l5h * 0.7); }' });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  const o = new THREE.Group(); o.add(mesh); const mm = mixMat(true);
  const hook = new THREE.Mesh(mergeGeometries([tint(new THREE.TorusGeometry(0.3, 0.075, 8, 18), STEEL, 0.3, 0.95), tint(cyl(0.1, 0.7, 0, 0.6, 0, 0.1, 8), STEEL, 0.35, 0.9), tint(new THREE.TorusKnotGeometry(0.15, 0.075, 40, 7).translate(0, -0.34, 0), 0xb89a68, 0.95)]), mm);
  const knot = new THREE.Mesh(mergeGeometries([tint(new THREE.TorusKnotGeometry(0.17, 0.085, 48, 8), 0xb89a68, 0.95), tint(new THREE.TorusGeometry(0.2, 0.05, 7, 16).translate(0, 0, -0.34), STEEL, 0.25, 0.95), ...Array.from({ length: 7 }, (_, i) => tint(rod([0, 0, 0.1], [Math.cos(i) * 0.16, -0.1 + Math.sin(i * 2) * 0.12, 0.42 + (i % 3) * 0.06], 0.022, 4), 0xcbb283, 1))]), mm);
  for (const m of [hook, knot]) { m.castShadow = true; o.add(m); } o.traverse((m) => { m.userData.hdSkip = true; });
  const A = new V3(), B = new V3(), c = [], T = new V3(), S = new V3(), Y = new V3(), up = new V3(0, 1, 0); for (let i = 0; i <= N; i++) c.push(new V3());
  o.userData.set = (a, b, sag, shake, t) => {
    A.set(...a); B.set(...b); const L = A.distanceTo(B); len.value = L; S.subVectors(B, A).cross(up).normalize();
    for (let i = 0; i <= N; i++) { const u = i / N, e = 4 * u * (1 - u); c[i].lerpVectors(A, B, u); c[i].y = Math.max(0.13, c[i].y - sag * e + Math.sin(u * PI * 3) * Math.sin(t * 41) * shake); c[i].addScaledVector(S, Math.sin(u * PI * 2) * Math.sin(t * 33) * shake); }
    for (let i = 0; i <= N; i++) { T.subVectors(c[Math.min(N, i + 1)], c[Math.max(0, i - 1)]).normalize(); S.crossVectors(T, up).normalize(); Y.crossVectors(S, T); for (let k = 0; k <= K; k++) { const w = (k / K) * PI * 2, x = Math.cos(w), y = Math.sin(w), j = (i * (K + 1) + k) * 3; for (let n = 0; n < 3; n++) { const q0 = S.getComponent(n) * x + Y.getComponent(n) * y; nor[j + n] = q0; pos[j + n] = c[i].getComponent(n) + q0 * R; } } }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; hook.position.copy(c[0]); hook.position.y += 0.28; knot.position.copy(c[N - 1]); knot.lookAt(c[N]); hook.rotation.y = Math.atan2(T.x, T.z);
  };
  return o;
}

// ---------- prach, drobné kamínky a jiskry; čas a místo zapisuje procesor, zbytek dopočítá grafika
function makePool(n) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = ['aP', 'aV', 'aC'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(k === 'aP' ? -99 : 0), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uHdTime: shared.uHdTime, uHdDim: shared.uHdDim, uHdSun: shared.uHdSun },
    // aC.w: 0 prach, 1 kamínek, 2 jiskra
    vertexShader: `attribute vec4 aP, aV, aC; uniform float uHdTime; uniform vec3 uHdSun; varying vec2 vQ; varying vec4 vC; varying float vK;
      void main() { float t = uHdTime - aP.w, u = t / max(aV.w, 0.01), k = aC.w; vQ = position.xy; vK = k; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vC = vec4(0.0); if (u < 0.0 || u > 1.0) return;
        float dr = k < 0.5 ? 2.2 : 0.7; vec3 v = aV.xyz * exp(-dr * t), p = aP.xyz + aV.xyz * (1.0 - exp(-dr * t)) / dr; if (k > 0.5) { p.y -= 9.0 * t * t; v.y -= 18.0 * t; p.y = max(p.y, 0.08 + 0.3 * abs(sin(t * 14.0)) * exp(-t * 4.0)); }
        vec4 q = viewMatrix * vec4(p, 1.0); float s = aC.x; vec3 e = normalize(p - cameraPosition);
        if (k > 1.5) { vec2 d = (viewMatrix * vec4(v, 0.0)).xy; float l = length(d); d /= max(l, 0.01); q.xy += d * position.y * s * (1.0 + l * 0.28) + vec2(-d.y, d.x) * position.x * s * 0.35; vC = vec4(mix(vec3(9.0, 5.2, 1.9), vec3(4.0, 0.9, 0.12), u), 1.0 - u * u); }
        else if (k > 0.5) { q.xy += position.xy * s; vC = vec4(vec3(0.1, 0.095, 0.09), 1.0); }
        else { float a = aP.x * 3.0 + t * 0.7, cs = cos(a), sn = sin(a); q.xy += mat2(cs, -sn, sn, cs) * position.xy * s * (0.5 + 2.6 * sqrt(u)); float glow = 0.55 + 1.5 * pow(max(0.0, dot(e, uHdSun)), 4.0); vC = vec4(vec3(0.62, 0.52, 0.4) * glow, aC.y * smoothstep(0.0, 0.07, u) * (1.0 - u) * smoothstep(1.0, 4.0, -q.z)); }
        gl_Position = projectionMatrix * q; }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vK; uniform float uHdDim; void main() { float d = dot(vQ, vQ), a = vK < 0.5 ? exp(-d * 2.6) * smoothstep(1.0, 0.4, d) * (0.75 + 0.25 * sin(vQ.x * 5.0 + sin(vQ.y * 6.0) * 1.7)) : smoothstep(1.0, 0.5, d); a *= vC.a; if (a < 0.008) discard; gl_FragColor = vec4(vC.rgb * (vK > 1.5 ? 1.0 : uHdDim), a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = 22; m.userData.hdSkip = m.userData.hdNoMirror = true; let i = 0;
  m.userData.emit = (kind, x, y, z, vx, vy, vz, life, size, alpha = 0.3) => { at[0].array.set([x, y, z, shared.uHdTime.value], i * 4); at[1].array.set([vx, vy, vz, life], i * 4); at[2].array.set([size, alpha, 0, kind], i * 4); for (const a of at) a.needsUpdate = true; i = (i + 1) % n; };
  return m;
}

// ---------- spadané listí u obrubníků; když auto projede, na chvíli ho zvedne
function makeLeaves(at, total, n, half) {
  const r = rng(137), out = [], W = 150, uni = { uRear: { value: 0 }, uV: { value: 0 } }, mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), 'listi', { street: false });
  const base = mat.onBeforeCompile; mat.onBeforeCompile = (sh) => { base(sh); Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aL, aR; uniform float uRear, uV, uHdTime; varying vec3 vLc;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `float dd = uRear - aL.z, up = smoothstep(-1.0, 5.0, dd) * exp(-max(dd, 0.0) / 13.0) * smoothstep(19.0, 8.0, abs(aL.w)) * uV * (0.35 + aR.y); float a = aR.x * 6.283 + up * 5.0, b = up * (3.0 + aR.z * 7.0) + (aR.z - 0.5) * 0.7; vec3 lp = position * (0.24 + aR.w * 0.24); lp.y += lp.x * lp.x * 0.9;
        lp.yz = mat2(cos(b), sin(b), -sin(b), cos(b)) * lp.yz; lp.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * lp.xz; vec3 transformed = vec3(aL.x, 0.1, aL.y) + lp + vec3(sin(aR.x * 40.0 + up * 3.0) * up, up * 1.7, cos(aR.z * 40.0 + up * 3.0) * up);
        vLc = mix(mix(vec3(0.42, 0.2, 0.05), vec3(0.5, 0.33, 0.07), aR.y), vec3(0.2, 0.1, 0.045), step(0.6, aR.z)) * (0.6 + aR.w * 0.7);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLc;').replace('#include <color_fragment>', 'diffuseColor.rgb = vLc;'); };
  const P = [0, 0, -1, 0.42, 0, -0.35, 0.3, 0, 0.45, 0, 0, 0.95, -0.3, 0, 0.45, -0.42, 0, -0.35];
  for (let s0 = 0; s0 < total; s0 += W) {
    const g = new THREE.InstancedBufferGeometry(), c = Math.round(n * Math.min(1, (total - s0) / W)), L = new Float32Array(c * 4), A = new Float32Array(c * 4); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([0, 5, 1, 5, 4, 1, 1, 4, 2, 4, 3, 2]); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(6).fill([0, 1, 0]).flat(), 3)); const b = new THREE.Box3();
    for (let i = 0; i < c; i++) { const s = s0 + r() * Math.min(W, total - s0), side = r() < 0.5 ? -1 : 1, o = r() < 0.72 ? side * (half - r() * r() * 3.2) : side * r() * (half + 5), q = at(s, o); L.set([q.x, q.z, s, o], i * 4); A.set([r(), r(), r(), r()], i * 4); b.expandByPoint(new V3(q.x, 0, q.z)); }
    g.setAttribute('aL', new THREE.InstancedBufferAttribute(L, 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = c; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 4;
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.hdSkip = true; out.push(m);
  }
  return { list: out, uni, mat };
}

// ---------- tramvaj: zaoblená skříň, okna, dveře, světla, podvozky a sběrač
let tramG = null;
function tramGeo() {
  if (tramG) return tramG; const Z = 28.9, RED = 0xa8201d, CREAM = 0xe6d9bb;
  // skříň se ke koncům zužuje a čelo se zaklání
  const steps = 24, sh = new THREE.Shape(), a = 3.9, h = 5.2, r = 1.1; sh.absarc(a, h, r, 0, PI / 2); sh.absarc(-a, h, r, PI / 2, PI); sh.absarc(-a, -h, r, PI, PI * 1.5); sh.absarc(a, -h, r, PI * 1.5, PI * 2);
  const ex = new THREE.ExtrudeGeometry(sh, { depth: Z * 2, steps, bevelEnabled: false, curveSegments: 5 }).translate(0, 8.3, -Z), form = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i), e = Math.max(0, (Math.abs(z) - 23) / 6); p.setX(i, p.getX(i) * (1 - e * e * 0.2)); p.setZ(i, z - Math.sign(z) * e * Math.max(0, y - 6) * 0.17); } g.computeVertexNormals(); return g; };
  const lo = new THREE.Shape(), A = a + r + 0.03; lo.moveTo(A, -2); lo.lineTo(-A, -2); lo.lineTo(-A, -h); lo.absarc(-a, -h, r + 0.03, PI, PI * 1.5); lo.absarc(a, -h, r + 0.03, PI * 1.5, PI * 2);
  const skirt = new THREE.ExtrudeGeometry(lo, { depth: Z * 2 + 0.06, steps, bevelEnabled: false, curveSegments: 5 }).translate(0, 8.3, -Z - 0.03);
  const l = [tint(form(ex), CREAM, 0.3, 0.05), tint(form(skirt), RED, 0.3, 0.05)], W = (w, hh, d, x, y, z, c = 0x0e1316, ro = 0.05) => l.push(tint(form(box(w, hh, d, x, y, z).toNonIndexed()), c, ro));
  for (const s of [-1, 1]) { W(0.12, 0.25, 55, s * 5.02, 6.4, 0, 0x6e1513, 0.4); for (let i = 0; i < 10; i++) { const z = -22.5 + i * 5; if (i % 4 === 1) { W(0.16, 9.6, 4.2, s * 5.03, 7.2, z, 0xc9bfa6, 0.35); W(0.2, 8.6, 1.75, s * 5.05, 7.5, z - 1); W(0.2, 8.6, 1.75, s * 5.05, 7.5, z + 1); } else { W(0.14, 4.9, 4.5, s * 5.03, 9.7, z, 0x2b2d2e, 0.5); W(0.2, 4.5, 4.1, s * 5.04, 9.7, z); } } }
  for (const s of [-1, 1]) { W(7.4, 5.4, 0.3, 0, 9.5, s * Z); W(5.4, 1.1, 0.34, 0, 13, s * Z, 0x0b0c0d, 0.2); W(8.2, 0.9, 0.5, 0, 2.5, s * (Z + 0.1), 0x2a2c2e, 0.7); for (const x of [-2.6, 2.6]) { l.push(tint(new THREE.CylinderGeometry(0.66, 0.66, 0.3, 20).rotateX(PI / 2).translate(x, 4.6, s * (Z + 0.05)), 0xc9cdd0, 0.2, 0.9), tint(new THREE.SphereGeometry(0.52, 16, 8).scale(1, 1, 0.45).translate(x, 4.6, s * (Z + 0.16)), s < 0 ? 0xfff2d2 : 0xc01812, 0.1, 0, s < 0 ? 5 : 1.2)); } l.push(tint(rod([-0.6, 7.2, s * (Z + 0.25)], [1.6, 10.6, s * (Z - 0.35)], 0.07), DARK, 0.5)); }
  l.push(tint(box(8.6, 1.5, 52, 0, 1.5, 0), 0x232527, 0.9)); for (const z of [-17, 17]) { l.push(tint(box(8, 1.5, 9, 0, 1.2, z), 0x1b1c1d, 0.9)); for (const x of [-3.7, 3.7]) for (const d of [-2.9, 2.9]) l.push(tint(new THREE.CylinderGeometry(1.15, 1.15, 0.5, 20).rotateZ(PI / 2).translate(x, 1.15, z + d), 0x77736c, 0.35, 0.9)); }
  l.push(tint(rbox(5.4, 1.3, 14, 0.3, 0, 15.1, 9), 0x9a9d9c, 0.6, 0.3), tint(rbox(4.6, 1, 7, 0.3, 0, 15, -14), 0x9a9d9c, 0.6, 0.3)); const P = (a0, b0, rr = 0.11) => l.push(tint(rod(a0, b0, rr), 0x3c4043, 0.45, 0.7)); for (const x of [-1.5, 1.5]) { P([x, 15, -3], [x * 0.9, 18.8, 1.6]); P([x * 0.9, 18.8, 1.6], [x * 0.7, 23.7, -2.4]); } P([-3.1, 23.8, -2.4], [3.1, 23.8, -2.4], 0.13); P([-1.5, 18.8, 1.6], [1.5, 18.8, 1.6]);
  return (tramG = mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g))));
}

// ---------- průhled do vchodu: dlažba, schody, schránky a lampa se dopočítají v jedné ploše
const hallMat = () => new THREE.ShaderMaterial({ fog: false, uniforms: { uHdDim: shared.uHdDim, uO: { value: new V3() }, uOpen: { value: 0 } },
  vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `precision highp float; varying vec3 vW; uniform vec3 uO; uniform float uHdDim, uOpen; float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
    // souřadnice chodby: x doprava, y nahoru, z do hloubky
    vec3 L(vec3 w) { return vec3(-(w.z - uO.z), w.y, -(w.x - uO.x)); }
    bool bx(vec3 o, vec3 d, vec3 a, vec3 b, inout float t, inout vec3 n) { vec3 i = 1.0 / d, p = (a - o) * i, q = (b - o) * i, m = min(p, q), M = max(p, q); float s = max(max(m.x, m.y), m.z), e = min(min(M.x, M.y), M.z); if (s > e || s < 0.0 || s > t) return false; t = s; n = -sign(d) * step(m.yzx, m.xyz) * step(m.zxy, m.xyz); return true; }
    void main() { vec3 o = L(vW), c = L(cameraPosition), d = normalize(o - c); d += vec3(1e-4); vec3 lo = vec3(-6.0, 0.25, 0.0), hi = vec3(6.5, 12.2, 19.0), f = mix(lo, hi, step(0.0, d)); vec3 tt = (f - o) / d; float t = min(min(tt.x, tt.y), tt.z); vec3 n = -sign(d) * step(tt, tt.yzx) * step(tt, tt.zxy), p = o + d * t, col;
      float ao = 1.0;
      if (n.y > 0.5) { vec2 q = p.xz * 0.62, id = floor(q), g = abs(fract(q) - 0.5); col = mix(vec3(0.36, 0.33, 0.29), vec3(0.23, 0.2, 0.175), mod(id.x + id.y, 2.0)) * (0.9 + 0.2 * h(id)); col *= 1.0 - 0.45 * smoothstep(0.47, 0.49, max(g.x, g.y)); }
      else if (n.y < -0.5) col = vec3(0.62, 0.6, 0.55); else { float y = p.y; col = y < 4.6 ? vec3(0.34, 0.4, 0.33) : vec3(0.66, 0.62, 0.53); col *= 1.0 - 0.5 * smoothstep(0.08, 0.0, abs(y - 4.6)); col = mix(col, vec3(0.2), step(y, 0.75));
        if (n.z < -0.5) { vec2 q = p.xy - vec2(-2.9, 4.6); float fr = max(abs(q.x) - 2.3, abs(q.y) - 4.3); col = mix(col, vec3(0.33, 0.2, 0.11) * (0.85 + 0.3 * h(floor(p.xy * vec2(7.0, 0.3)))), step(fr, 0.0)); col = mix(col, vec3(0.5, 0.55, 0.5) * 1.1, step(max(abs(q.x) - 1.5, abs(q.y - 1.3) - 2.0), 0.0)); }
        if (n.x > 0.5) { vec2 q = vec2(p.z - 6.0, p.y - 5.4); if (abs(q.x) < 3.3 && abs(q.y) < 2.0) { vec2 e = fract(q * vec2(0.91, 1.25)), id = floor(q * vec2(0.91, 1.25)); col = vec3(0.5, 0.51, 0.52) * (0.85 + 0.25 * h(id)); col *= 1.0 - 0.6 * step(0.43, max(abs(e.x - 0.5), abs(e.y - 0.5))); col = mix(col, vec3(0.9), step(max(abs(e.x - 0.5) - 0.22, abs(e.y - 0.45) - 0.07), 0.0)); col = mix(col, vec3(0.06), step(max(abs(e.x - 0.5) - 0.3, abs(e.y - 0.78) - 0.035), 0.0)); } } }
      // schodiště vpravo vzadu a zábradlí
      for (int i = 0; i < 9; i++) { float k = float(i); vec3 m; if (bx(o, d, vec3(0.6, 0.0, 7.0 + k * 1.25), vec3(6.5, 1.05 + k * 0.92, 20.0), t, m)) { n = m; p = o + d * t; col = m.y > 0.5 ? vec3(0.45, 0.42, 0.37) : vec3(0.3, 0.28, 0.25); col *= 1.0 - 0.45 * step(1.05 + k * 0.92 - 0.16, p.y) * step(m.y, 0.5); } }
      for (int i = 0; i < 9; i++) { float k = float(i); vec3 m; if (bx(o, d, vec3(0.62, 1.0 + k * 0.92, 7.55 + k * 1.25), vec3(0.78, 4.6 + k * 0.92, 7.7 + k * 1.25), t, m)) { n = m; p = o + d * t; col = vec3(0.07); } }
      vec3 lp = vec3(0.0, 11.3, 6.0), l = lp - p; float r2 = dot(l, l); float li = (0.35 + 0.65 * max(0.0, dot(n, normalize(l)))) * 46.0 / (r2 + 18.0); float day = exp(-p.z * 0.24) * (0.35 + 0.5 * max(0.0, -n.z) + 0.45 * max(0.0, n.y)) * (0.6 + 0.4 * uOpen);
      col = col * (vec3(1.0, 0.74, 0.46) * li * 0.62 + vec3(0.62, 0.72, 0.9) * day + 0.05); vec2 cr = p.xz - lp.xz; if (n.y < -0.5) col += vec3(6.0, 4.4, 2.7) * smoothstep(1.5, 1.2, length(cr));
      if (n.y > 0.5) { vec3 rr = reflect(d, n); float tr = (hi.y - p.y) / max(rr.y, 0.01); vec2 e = p.xz + rr.xz * tr - lp.xz; col += vec3(1.0, 0.72, 0.42) * exp(-dot(e, e) * 0.1) * 0.35; }
      gl_FragColor = vec4(col * uHdDim, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });

// ---------- připojení k levelu
// at(s, off): bod trasy, S(úsek, vzdálenost), HALF: půlka silnice, yaw: natočení modelu, MK: měřítko Mazdy
export function cesta(L, { at, S, HALF, TOTAL, yaw }) {
  const Q = level(), group = new THREE.Group(), r = rng(29), own = [], mixM = mixMat(false), gloss = mixMat(true), chunks = new Map(), decals = new Map(), signs = [], keep = (m) => { own.push(m); return m; };
  keep(mixM); keep(gloss); group.userData.hdSkip = true; L.raw(group);
  const key = (x, z) => Math.floor(x / 120) + ':' + Math.floor(z / 120), into = (map, x, z, g) => { const k = key(x, z); if (!map.has(k)) map.set(k, []); map.get(k).push(g); };
  const mesh = (g, m, cast = false, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; o.userData.hdSkip = true; return o; };
  const put = (name, s, off, turn = 0) => { const q = at(s, off), y = yaw(q) + (off < 0 ? PI : 0) + turn; into(chunks, q.x, q.z, piece(name).clone().applyMatrix4(mat4(q.x, 0, q.z, y))); return [q, y]; };
  const DY = 0.062; let layer = 0;
  const decalAt = (k, x, z, w, d, a = 0) => { const g = cellUV(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), DEC.indexOf(k)).applyMatrix4(mat4(x, DY + (layer++ % 7) * 0.0015, z, a, 0, 0, [w, 1, d])); into(decals, x, z, g); };
  const decal = (k, s, off, w, d, a = 0) => { const q = at(s, off); decalAt(k, q.x, q.z, w, d, yaw(q) + a); };
  const signAt = (k, x, y, z, size, ry) => signs.push(cellUV(new THREE.PlaneGeometry(size, size), SIGNS.indexOf(k)).applyMatrix4(mat4(x, y, z, ry)), cellUV(new THREE.PlaneGeometry(size, size), SIGNS.indexOf('back')).applyMatrix4(mat4(x, y, z, ry + PI)));
  const sign = (k, s, off, size = 3.4) => { const [q, y] = put('sign', s, off); signAt(k, q.x + Math.sin(y) * 0.24, 12.8, q.z + Math.cos(y) * 0.24, size, y); };

  // obrubníky: kamenné kusy podél každé hrany silnice, před domem snížené
  for (const [x0, z0, x1, z1] of [[-HALF - 200, -HALF, 30, -HALF], [-200 + HALF, HALF, 30, HALF], [-HALF - 200, -HALF, -HALF - 200, 460 + HALF], [-200 + HALF, HALF, -200 + HALF, 460 - HALF], [-200 + HALF, 460 - HALF, 209, 460 - HALF], [-HALF - 200, 460 + HALF, 231, 460 + HALF], [209, 358, 209, 460 - HALF], [231, 358, 231, 460 + HALF]]) {
    const D = Math.hypot(x1 - x0, z1 - z0), n = Math.round(D / 5.6), al = Math.abs(x1 - x0) > 1; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, low = x0 === 209 && z > 384 && z < 398, h = low ? 0.1 : 0.27 + r() * 0.02, v = 0.42 + r() * 0.12, len = D / n - 0.07;
      into(chunks, x, z, tint(box(al ? len : 0.62, h, al ? 0.62 : len, x + (r() - 0.5) * 0.03, h / 2, z + (r() - 0.5) * 0.03), new THREE.Color(v, v * 0.98, v * 0.93).getHex(), 0.9)); }
  }
  // lampy veřejného osvětlení střídavě po obou stranách, aby jich nebylo moc vedle sebe
  for (let s = 26, i = 0; s < TOTAL - 30; s += 47, i++) { const c = [S(0, 0) + 174, S(1, 0) + 408, S(2, 0) + 368].some((e) => s > e && s < e + 42); if (!c) put('lamp', s, (i % 2 ? -1 : 1) * (HALF + 0.9)); }
  for (const [k, s, o] of [['50', S(0, 30), 1], ['hlavni', S(0, 78), 1], ['hlavni', S(0, 120), -1], ['parking', S(1, 16), 1], ['50', S(1, 78), 1], ['deti', S(1, 130), -1], ['hlavni', S(1, 282), 1], ['prechod', S(1, 372), 1], ['parking', S(2, 18), 1], ['tram', S(2, 190), -1], ['50', S(2, 120), 1], ['hlavni', S(2, 300), 1], ['deti', S(3, 8), 1]]) sign(k, s, o * (HALF + 0.8));
  for (const [k, s, o, t] of [['cabinet', S(0, 92), 22.6, -PI / 2], ['post', S(0, 48), 22.6, -PI / 2], ['planter', S(0, 20), 22.6, PI / 2], ['cabinet', S(1, 120), -22.8, -PI / 2], ['planter', S(1, 66), -22.6, PI / 2], ['rack', S(1, 300), 23.4, 0], ['post', S(1, 318), -22.6, -PI / 2], ['pillar', S(1, 228), 25.6, 0], ['cabinet', S(2, 60), -22.4, -PI / 2], ['rack', S(2, 130), -23, 0], ['planter', S(2, 196), -22.4, PI / 2], ['planter', S(2, 224), -22.4, PI / 2], ['post', S(2, 250), -22.4, -PI / 2], ['cabinet', S(2, 330), -22.4, -PI / 2]]) put(k, s, o, t);
  // trolejové vedení na Poděbradské a lesklé hlavy kolejnic
  const zT = 460 - 10.2, wires = [], W = (a, b, d = 0.07) => wires.push(tint(rod(a, b, d, 4), 0x2a2c2d, 0.5, 0.5));
  for (let x = -150; x <= 200; x += 50) { into(chunks, x, 444, piece('mast').clone().applyMatrix4(mat4(x, 0, 460 - HALF - 0.9))); into(chunks, x, 476, piece('mast').clone().applyMatrix4(mat4(x, 0, 460 + HALF + 0.9))); W([x, 31, 460 - HALF - 0.9], [x, 26.6, zT]); W([x, 26.6, zT], [x, 31, 460 + HALF + 0.9]); W([x, 26.6, zT], [x, 24.1, zT], 0.06); if (x < 200) W([x, 24.1, zT], [x + 50, 24.1, zT], 0.075); }
  for (const z of [446, 453.3]) for (const d of [0.02, 0.24]) for (let x = -180; x < 205; x += 55) into(chunks, x + 20, z, tint(box(Math.min(55, 205 - x), 0.05, 0.11, x + Math.min(55, 205 - x) / 2, 0.07, z + d + 0.03), 0xb9b4aa, 0.22, 1));
  // zábradlí na mostě
  for (const x of [-215.9, -184.2]) { const o = []; for (let z = 237; z <= 257; z += 2.5) o.push(rod([x, 3.2, z], [x, 6.3, z], 0.09)); o.push(rod([x, 6.3, 236.4], [x, 6.3, 257.6], 0.14), rod([x, 4.8, 236.4], [x, 4.8, 257.6], 0.08)); for (const g of o) into(chunks, x, 247, tint(g, 0x5c6a70, 0.45, 0.6)); }

  // kresby: poklopy, vpusti, záplaty, praskliny, stopy
  const dens = [0.5, 0.75, 1, 1.5][Q]; for (let s = 30; s < TOTAL - 8; s += 17 / dens) { const o = (r() - 0.5) * 24, k = ['tar', 'tar2', 'oil', 'patch', 'oil', 'dirt', 'patch', 'oil'][Math.floor(r() * 8)], z = k === 'patch' ? [3.5 + r() * 4, 5 + r() * 9] : k === 'oil' ? [4, 5] : [7 + r() * 5, 7 + r() * 6]; decal(k, s, o, z[0], z[1], k === 'patch' ? 0 : r() * 6.3); }
  for (let s = 44; s < TOTAL - 20; s += 64) { decal('drain', s, HALF - 1.2, 2.4, 1.9, PI / 2); decal('drain', s + 30, -HALF + 1.2, 2.4, 1.9, PI / 2); decal('dirt', s, HALF - 1.6, 5, 6); } for (let s = 52; s < TOTAL - 20; s += 88) { decal('manhole', s, -8.8 + r() * 1.6, 3.3, 3.3, r() * 6); decal('valve', s + 23, 10 + r() * 2, 1.3, 1.3, r()); }
  for (const s of [S(0, 138), S(1, 380), TOTAL - 16]) decal('skid', s, 0, 9.4, 20); for (const s of [S(0, 128), S(1, 358)]) decal('arrow', s, 0.2, 3.2, 12);
  for (const s of [S(0, 166), S(1, 401)]) for (let o = -HALF + 1.6; o < HALF - 1; o += 3.1) decal('zebra', s, o, 1.7, 7.5);

  const tex = decalTex(Q > 1 ? 2048 : 1024), dm = keep(patch(new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'kresby', { street: false }));
  // souvislý pás přes celou vozovku: vyježděné koleje aut, olej uprostřed pruhu a prach u krajů
  const ribbon = () => { const p = [], uv = [], n = [], ix = [], w = HALF - 0.3, col = 2; let i = 0; for (let s = 0; s <= TOTAL; s += 4, i++) { for (let k = 0; k <= col; k++) { const o = -w + (k / col) * w * 2, q = at(s, o); p.push(q.x, 0.058, q.z); uv.push(o, s); n.push(0, 1, 0); if (k < col && i) { const a = i * (col + 1) + k, b = a - col - 1; ix.push(b, b + 1, a, a, b + 1, a + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; };
  // telefon: totéž jen jako násobení barvy vozovky, bez počítání světla (ušetří zhruba 0,6 ms)
  const cheap = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.MultiplyBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, uniforms: { uHdMac: shared.uHdMac },
    vertexShader: 'varying vec3 vP; varying vec2 vU; varying float vD; void main() { vU = uv; vP = position; vec4 q = modelViewMatrix * vec4(position, 1.0); vD = -q.z; gl_Position = projectionMatrix * q; }',
    fragmentShader: `uniform sampler2D uHdMac; varying vec3 vP; varying vec2 vU; varying float vD; void main() { float o = vU.x; vec4 m = texture2D(uHdMac, vP.xz * 0.06); vec2 lr = vec2(abs(abs(o) - 3.9), abs(abs(o + 10.2) - 3.5)); float d = min(lr.x, lr.y), tr = exp(-d * d * 1.1) * (0.22 + m.r * 0.16) + exp(-min(abs(o), abs(o + 10.2)) * 1.1) * m.g * 0.3, e = smoothstep(${(HALF - 4.5).toFixed(1)}, ${(HALF - 0.4).toFixed(1)}, abs(o) + (m.r - 0.5) * 3.4) * (0.45 + m.g * 0.7);
      vec3 c = mix(vec3(1.0 - min(tr, 0.45)), vec3(0.92, 0.8, 0.64), clamp(e, 0.0, 1.0)); gl_FragColor = vec4(mix(c, vec3(1.0), smoothstep(40.0, 190.0, vD)), 1.0); }` });
  const rm = keep(Q < 2 ? cheap() : patch(new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'pas', { street: false,
    rough: `float o = vL5U.x, s = vL5U.y; vec4 m1 = texture2D(uHdMac, vL5W.xz * 0.06), m2 = texture2D(uHdMac, vL5W.xz * 0.013); float wb = (m2.r - 0.5) * 1.6; vec2 lr = vec2(abs(abs(o + wb) - 3.9), abs(abs(o + 10.2 + wb) - 3.5)); float tr = exp(-min(lr.x, lr.y) * min(lr.x, lr.y) * 1.1), oil = exp(-min(abs(o), abs(o + 10.2)) * 1.1) * m1.g, edge = smoothstep(${(HALF - 4.5).toFixed(1)}, ${(HALF - 0.4).toFixed(1)}, abs(o) + (m1.r - 0.5) * 3.4);
     diffuseColor.rgb = mix(vec3(0.02, 0.02, 0.022), vec3(0.27, 0.215, 0.15), edge); diffuseColor.a = clamp(tr * (0.2 + m1.r * 0.16) + oil * 0.3, 0.0, 0.5) * (1.0 - edge) + edge * 0.5 * (0.45 + m1.g * 0.8); roughnessFactor = mix(0.55, 1.0, edge);` }));
  // co dekorace potřebují od levelu až po jeho postavení (kužely, kanály, semafory)
  const lamps = [], glowT = L.glowTexture(), sprite = (c, k, o = 1) => { const m = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glowT, color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))); m.scale.setScalar(k); m.userData.hdSkip = m.userData.hdNoMirror = true; m.raycast = () => {}; return m; };
  const shadowMat = keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), under = (w, d) => { const m = mesh(cellUV(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), DEC.indexOf('shadow')), shadowMat, false, false); m.position.y = 0.075; m.renderOrder = 1; return m; };
  const polished = new Map();
  const api = {
    group,
    cone: () => mesh(coneGeo().clone(), mixM, true),
    hole(s, off) { const q = at(s, off); layer = 5; decalAt('ring', q.x, q.z, 5.3, 5.3, r()); layer = 6; decalAt('pit', q.x, q.z, 3.3, 3.3, yaw(q)); decal('dirt', s + 3, off + 1, 6, 5); const l = at(s + 1.2, off + 2.9); into(chunks, l.x, l.z, mergeGeometries([tint(cyl(1.42, 0.2, 0, 0, 0, 1.42, 28), 0x56524c, 0.5, 0.6), ...[0.45, 0.85, 1.25].map((R) => tint(new THREE.TorusGeometry(R, 0.05, 5, 26).rotateX(PI / 2).translate(0, 0.1, 0), 0x6b665e, 0.4, 0.7))]).applyMatrix4(mat4(l.x, 0.28, l.z, 0, 0.09, 0.05)));
      const side = Math.sign(off) || 1; for (const d of off ? [side] : [-1, 1]) { const [w] = put('sign', s, d * (HALF + 1.2)); signAt('pozor', w.x + w.tx * -0.26, 12.4, w.z + w.tz * -0.26, 4.2, yaw(w)); put('barrier', s + 4.6, d * (HALF - 1.1), PI / 2); } },
    // semafor: skříň se třemi světly, stínítka a bílý rámeček; vrací rozsvícenou červenou a zelenou
    light(s, off) { const q = at(s, off), y = yaw(q), P = (g) => g.applyMatrix4(mat4(q.x, 0, q.z, y)), g = [tint(cyl(0.3, 13.6, 0, 6.8, 0, 0.26), 0x4c5357, 0.5, 0.6), tint(cyl(0.55, 1.2, 0, 0.6), 0x4c5357, 0.5, 0.5), tint(box(2.9, 7, 0.1, 0, 14.6, 0.1), 0xe9e8e2, 0.6), tint(box(2.6, 6.7, 0.12, 0, 14.6, 0.13), 0x131415, 0.8), tint(rbox(1.9, 5.9, 1.1, 0.25, 0, 14.6, 0.6), 0x1a1b1c, 0.5), tint(rbox(0.9, 1.5, 0.6, 0.12, 0, 5.6, 0.45), 0xe0a81c, 0.5)]; for (const [i, c] of [[1, 0x2a0605], [0, 0x2a1c04], [-1, 0x04240d]]) g.push(tint(new THREE.CylinderGeometry(0.78, 0.78, 0.08, 20).rotateX(PI / 2).translate(0, 14.6 + i * 1.85, 1.17), c, 0.15), tint(new THREE.CylinderGeometry(0.86, 0.86, 1, 18, 1, true, PI * 0.5, PI).rotateX(PI / 2).translate(0, 14.6 + i * 1.85, 1.6), 0x141516, 0.7)); into(chunks, q.x, q.z, P(mergeGeometries(g.map((e) => (e.index ? e.toNonIndexed() : e)))));
      const on = (i, c) => { const m = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(5) })), o = mesh(new THREE.CircleGeometry(0.72, 22), m, false, false); o.position.set(0, 14.6 + i * 1.85, 1.24).applyAxisAngle(new V3(0, 1, 0), y).add(new V3(q.x, 0, q.z)); o.rotation.y = y; const h = sprite(c, 6, 0.75); h.position.z = 0.4; o.add(h); group.add(o); return o; }; const red = on(1, 0xff2a18), green = on(-1, 0x1fe070); green.visible = false; return { red, green }; },
    tram() { const g = new THREE.Group(), b = mesh(tramGeo().clone(), gloss, true); g.add(b, under(13, 62)); const t = L.M.makeLabel('9  Kolbenova', { size: 0.95, color: '#ffb52e', bg: '#0b0c0d' }); t.position.set(0, 13, -28.0); t.rotation.y = PI; t.userData.hdSkip = true; g.add(t); for (const x of [-2.6, 2.6]) { const h = sprite(0xffe2a8, 6, 0.7); h.position.set(x, 4.6, -29.6); g.add(h); } const f = sprite(0x9fd0ff, 9, 1); f.position.set(0, 24, -2.4); f.visible = false; g.add(f); g.userData.flash = f; lamps.push(g); return g; },
    // cizí auta dostanou stejný lak a skla, aby v nich byla vidět ulice
    polish(g) { const col = g.children.find((o) => o.material && [].concat(o.material.userData.hd)[0] === 'car'); if (col) { const c = col.material.color.getHex(); if (!polished.has(c)) polished.set(c, keep(paint(new THREE.Color(c).multiplyScalar(0.62), 0.5))); col.material = polished.get(c); col.userData.hdSkip = true; const w = g.children.find((o) => o.material && o.material.transparent && o.material.opacity === 0.72); if (w) { if (!polished.has('g')) polished.set('g', keep(glass(0x0b1013, 0.62))); w.material = polished.get('g'); w.userData.hdSkip = true; } } g.add(under(11.5, 24.5)); return g; },
  };

  // ---------- Mazda
  const body = [], wheels = [], rope = makeRope(Q), pool = makePool([90, 150, 240, 420][Q]), leaves = makeLeaves(at, TOTAL, [60, 130, 260, 620][Q], HALF - 0.3); let car = null, dressed = false, glows = [], R = null, sc = null, drawn = false;
  rope.traverse((o) => { if (o.material) keep(o.material); }); keep(pool.material); keep(leaves.mat); group.add(rope, pool, ...leaves.list);
  api.rope = rope; api.mazda = (c) => { car = c; const u = under(11.6, 25); u.scale.setScalar(1 / c.scale.x); u.position.set(0, 0.075 / c.scale.x, 0); c.add(u); };
  function dressCar() {
    if (dressed || !car || !car.getObjectByName('Body_Paint')) return; dressed = true;
    const M = { Paint: paint(0x0c7a1c, 1, true), Tint: glass(0x020304, 1), Glass: glass(0x05090b, 0.5), Tail: tailLamp(), Shiny: colored({ metalness: 0.5, roughness: 0.2 }, 'lesk'), Matte: colored({ metalness: 0, roughness: 0.72 }, 'mat'), Tyre: tyre(), Rim: colored({ metalness: 0.85, roughness: 0.3 }, 'disk') };
    M.Paint.color.setRGB(0.026, 0.2, 0.036); for (const m of Object.values(M)) keep(m);
    car.traverse((o) => { if (!o.isMesh || !o.material.name) return; const n = o.material.name, wheel = o.name.startsWith('Wheel'); let m = M[n]; if (wheel) m = n === 'Matte' ? M.Tyre : M.Rim; if (n === 'Carbon') { m = patch(new THREE.MeshPhysicalMaterial({ map: o.material.map, metalness: 0.2, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide }), 'karbon', {}); keep(m); m.userData.shared = true; } if (o.name.startsWith('Driver')) m = null; if (m) { if (o.material.side === THREE.DoubleSide && n !== 'Glass') m.side = THREE.DoubleSide; o.material = m; } if (wheel) { o.rotation.order = 'YXZ'; wheels.push(o); } else body.push(o); o.receiveShadow = n !== 'Glass'; });
    for (const [x, y, z, k] of [[-1.62, 2.42, 6.0, 1.5], [1.62, 2.42, 6.0, 1.5], [0, 3.52, 6.1, 0.9]]) { const h = sprite(0xff1408, k, 0); h.position.set(x, y, z); car.add(h); glows.push(h); }
    const pm = keep(new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.6, 0.06, 0.03), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), pl = mesh(cellUV(new THREE.PlaneGeometry(6.4, 6).rotateX(-PI / 2), DEC.indexOf('light')), pm, false, false); pl.position.set(0, 0.05, 7.4); car.add(pl); glows.push(pl);
    const tint0 = car.getObjectByName('Body_Tint'); if (tint0) tint0.onBeforeRender = (rn, s) => { if (rn.getRenderTarget() && rn.getRenderTarget().isWebGLCubeRenderTarget) return; R = rn; sc = s; drawn = true; };
  }
  // Ultra: odraz skutečné ulice, každý snímek se překreslí jedna strana krychle
  let cube = null, face = 0, full = 0; const off = [];
  function probe(pos) {
    if (!drawn || !R || !sc || quality().ultra !== true) return; drawn = false; dressCar();
    if (!cube) { const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); cube = new THREE.CubeCamera(0.5, 300, rt); cube.coordinateSystem = R.coordinateSystem; cube.updateCoordinateSystem(); }
    cube.position.set(pos.x, 6.5, pos.z); cube.updateMatrixWorld(true); off.length = 0; const hide = (o) => { if (o && o.visible) { o.visible = false; off.push(o); } };
    hide(car); hide(rope); for (const o of group.parent.children) if (o.geometry && o.geometry.isInstancedBufferGeometry || o.isSprite) hide(o); hide(pool);
    const t = R.toneMapping, a = R.shadowMap.autoUpdate, rt0 = R.getRenderTarget(), rt = cube.renderTarget; R.toneMapping = THREE.NoToneMapping; R.shadowMap.autoUpdate = false; U.uL5Cube.value = null; U.uL5On.value = 0;
    for (let i = 0; i < (full < 6 ? 6 : 1); i++) { rt.texture.generateMipmaps = full < 6 ? i === 5 : true; R.setRenderTarget(rt, face); R.clear(); R.render(sc, cube.children[face]); face = (face + 1) % 6; } full = 6;
    R.setRenderTarget(rt0); R.toneMapping = t; R.shadowMap.autoUpdate = a; U.uL5Cube.value = rt.texture; U.uL5On.value = 1; for (const o of off) o.visible = true;
  }

  // ---------- každý snímek
  let pv = 0, brake = 0, pitch = 0, roll = 0, steer = 0, dustT = 0, chip = 0, shake = 0, sag = 0.3, time = 0, pside = 0, spark = 0;
  const sparks = (x, y, z, n, hx = 0, hz = 0, up = 3) => { for (let i = 0; i < n; i++) pool.userData.emit(2, x, y, z, hx + (Math.random() - 0.5) * 7, up * (0.3 + Math.random()), hz + (Math.random() - 0.5) * 7, 0.25 + Math.random() * 0.35, 0.05 + Math.random() * 0.04); };
  // c: bod auta na trase, s: dráha, v: rychlost, p: křeček, a/b: konce lana, off, voff: výkyv, turn: zatáčení
  api.tick = (dt, { c, s, v, p, a, b, off: of, voff, turn }) => {
    group.visible = HD.pbr; if (!group.visible) return; time += dt; dressCar(); U.uL5A.value.set(c.x, c.z, c.tx, c.tz); U.uL5S.value = s; leaves.uni.uRear.value = s - 5; leaves.uni.uV.value = clamp(v / 20);
    const acc = dt > 0 ? (v - pv) / dt : 0, e = Math.min(1, dt * 7); pv = v; brake += ((acc < -4 || v < 0.6 ? 1 : 0) - brake) * Math.min(1, dt * 14); U.uL5Brake.value = brake;
    // karoserie se při brzdění předkloní, v zatáčce nakloní a na nerovnostech pohupuje; kola zůstanou na zemi
    pitch += (clamp(acc * 0.0011, -0.02, 0.014) - pitch) * e; roll += (clamp(turn * v * 0.0016, -0.03, 0.03) - roll) * e; steer += (clamp(-turn * 3.2, -0.45, 0.45) - steer) * e; const bob = Math.min(1, v / 12) * (Math.sin(s * 0.9) * 0.012 + Math.sin(s * 2.3) * 0.006);
    for (const o of body) { o.rotation.x = pitch; o.rotation.z = roll; o.position.y = bob; } for (const w of wheels) if (w.name.startsWith('WheelF')) w.rotation.y = steer;
    glows.forEach((h, i) => { h.material.opacity = i === 3 ? brake * 0.07 : brake * 0.2; h.visible = h.material.opacity > 0.01; });
    // lano: v tahu se napne, při stání prověsí, při trhnutí se rozechvěje
    shake = Math.min(0.06, shake * Math.exp(-dt * 3.5) + Math.abs(acc) * 0.00012 + Math.abs(voff - pside) * 0.0008); pside = voff; sag += ((v > 2 ? 0.16 : 0.95) - sag) * Math.min(1, dt * 3); if (a) rope.userData.set(a, b, sag, shake, time);
    if (!car || dt <= 0) return; const sx = -c.tz, sz = c.tx, bx = c.x - c.tx * 1.4, bz = c.z - c.tz * 1.4, E = pool.userData.emit, rate = [5, 9, 15, 24][Q] * clamp(v / 10) * (1 + clamp(acc / 6) * 1.4);
    for (dustT += dt * rate; dustT > 1; dustT--) { const w = (Math.random() < 0.5 ? -1 : 1) * 4.1 + (Math.random() - 0.5) * 1.4; E(0, bx + sx * w, 0.25, bz + sz * w, c.tx * v * 0.28 + (Math.random() - 0.5) * 2 + sx * w * 0.3, 0.7 + Math.random() * 0.9, c.tz * v * 0.28 + (Math.random() - 0.5) * 2 + sz * w * 0.3, 0.9 + Math.random() * 0.9, 0.65 + Math.random() * 0.6, 0.1 + 0.1 * clamp(acc / 6)); }
    for (chip += dt * clamp(v / 14) * (Q ? 5 : 2); chip > 1; chip--) { const w = (Math.random() < 0.5 ? -4.1 : 4.1); E(1, bx + sx * w, 0.2, bz + sz * w, -c.tx * 2 + (Math.random() - 0.5) * 5, 2 + Math.random() * 3, -c.tz * 2 + (Math.random() - 0.5) * 5, 0.5, 0.035 + Math.random() * 0.035); }
    if (v < 0.5 && Math.random() < dt * 7) { const w = 2.9; E(0, bx - c.tx * 4.6 + sx * w, 1.2, bz - c.tz * 4.6 + sz * w, -c.tx * 1.6, 0.5, -c.tz * 1.6, 1.3, 0.35, 0.07); }
    // jiskry: železné oko na konci lana drhne o zem, když se křeček prudce zhoupne nebo přejíždí koleje
    spark -= dt; const rail = s > S(2, 0) + 14 && s < S(2, 0) + 380 && (Math.abs(of + 6.6) < 0.5 || Math.abs(of + 13.9) < 0.5), swing = Math.abs(voff) > 8.5 && v > 9; if (p.y < 0.1 && spark < 0 && (rail || swing)) { spark = rail ? 0.07 : 0.16; sparks(p.x + p.hx * 0.7, 0.12, p.z + p.hz * 0.7, rail ? 7 : 3, p.hx * v * 0.55, p.hz * v * 0.55); }
    for (const t of lamps) { const on = t.position.y > -1 && Math.sin(time * 23) * Math.sin(time * 5.1) * Math.sin(time * 1.7) > 0.72, f = t.userData.flash; if (on && !f.visible) sparks(t.position.x - 2.4, 24, t.position.z, 9, 0, 0, 1); f.visible = on; }
    probe(car.position);
  };
  api.sparks = sparks;
  // vchod domu u cíle: rám, obklad, zvonky, světlo, rohož a květináče; leaves jsou posuvná křídla
  api.home = (doors, doorMat, DH) => {
    const X = 203.05, o = [], A = (g, c, ro = 0.6, m = 0, e = 0) => o.push(tint(g, c, ro, m, e)), B = (x0, y0, z0, x1, y1, z1, c, ro, m, e) => A(box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c, ro, m, e);
    for (let y = 0; y < 9; y++) for (let i = 0; i < 4; i++) { const z = 395.45 + i * 1.0, v = 0.33 + r() * 0.07; B(X, y * 1.36 + 0.03, z + 0.03, X + 0.16, y * 1.36 + 1.33, z + 0.97, new THREE.Color(v, v * 0.94, v * 0.85).getHex(), 0.55); }   // kamenný obklad vedle dveří
    for (const z of [386.75, 394.95]) B(X, 0, z, X + 0.66, DH + 0.1, z + 0.45, 0x7d858b, 0.3, 0.85); B(X, DH - 0.5, 386.75, X + 0.66, DH + 0.15, 395.4, 0x7d858b, 0.3, 0.85); B(203.5, 0.02, 386.9, 203.9, 0.1, 395.2, 0xa4aaad, 0.25, 0.9);
    B(X + 0.1, 7.0, 396.2, X + 0.34, 10.0, 398.0, 0xa9afb3, 0.25, 0.9); for (let i = 0; i < 10; i++) { const z = 396.45 + (i % 2) * 0.72, y = 9.5 - Math.floor(i / 2) * 0.4; B(X + 0.34, y, z, X + 0.37, y + 0.24, z + 0.42, 0xf1ecdc, 0.5, 0, 0.35); A(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10).rotateZ(PI / 2).translate(X + 0.38, y + 0.12, z + 0.53), 0x3a3f43, 0.3, 0.7); } for (let i = 0; i < 4; i++) B(X + 0.34, 7.2 + i * 0.1, 396.6, X + 0.36, 7.24 + i * 0.1, 397.6, 0x202224, 0.8);   // zvonky s jmenovkami a mluvítkem
    B(203.6, DH + 0.1, 388.4, 205.0, DH + 0.28, 393.6, 0xfff0cc, 0.4, 0, 2.2); for (const z of [385.7, 396.3]) A(rod([203.3, DH + 3.6, z], [206.2, DH + 0.75, z], 0.08), 0x7d858b, 0.3, 0.9);   // světlo pod stříškou a táhla
    for (let i = 0; i < 25; i++) B(203.95 + i * 0.185, 0.12, 387.3, 204.04 + i * 0.185, 0.2, 394.7, i % 2 ? 0x34302c : 0x1d1c1b, 1); for (const [x0, z0, x1, z1] of [[203.85, 387, 208.6, 387.25], [203.85, 394.75, 208.6, 395], [208.45, 387, 208.7, 395]]) B(x0, 0.1, z0, x1, 0.23, z1, 0x8f979c, 0.3, 0.9);   // čisticí rohož v hliníkovém rámu
    for (const [x, z, k] of [[205.1, 397.9, 1], [204.9, 385.1, 0.86]]) { A(new THREE.LatheGeometry([[0, 0], [0.85, 0], [1.2, 2.2], [1.3, 2.2], [1.3, 2.45], [1.08, 2.45], [1.05, 2.15], [0, 2.15]].map(([a0, b0]) => new THREE.Vector2(a0 * k, b0 * k)), 26).translate(x, 0.06, z), 0x9a5034, 0.8); const n = [60, 90, 150, 240][Q]; for (let i = 0; i < n; i++) { const t = i * 2.4, h = Math.sqrt((i + 0.5) / n), y = 1.35 * k * (1 - h * h) + 2.7 * k; A(new THREE.SphereGeometry(0.2 * k, 5, 3).applyMatrix4(mat4(x + Math.cos(t) * h * 1.35 * k, y + 0.15, z + Math.sin(t) * h * 1.35 * k, t, r() - 0.5, r(), [1, 0.35, 1.8])), i % 3 ? [0x4a6a2e, 0x5d7c36, 0x3b5826][i % 5 % 3] : [0xc4384e, 0xe0a23a][k < 1 ? 1 : 0], 0.75); } }
    group.add(mesh(mergeGeometries(o.map((g) => (g.index ? g.toNonIndexed() : g))), gloss, true));
    const hm = keep(hallMat()), hall = mesh(new THREE.PlaneGeometry(7.7, DH - 0.6).rotateY(PI / 2), hm, false, false); hall.position.set(203.46, (DH - 0.6) / 2 + 0.1, 391); hm.uniforms.uO.value.set(203.46, 0, 391); group.add(hall); api.hall = hm;
    Object.assign(doorMat, { opacity: 0.22 }); doorMat.color.set(0x7f9a9c); doorMat.roughness = 0.04; doorMat.depthWrite = false; patch(doorMat, 'dvere', { lights: 'diffuseColor.a = mix(diffuseColor.a, 0.95, pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0));' });
    doors.forEach((d, i) => { const H = DH - 1, f = [], F = (w, h, y, z) => f.push(tint(box(0.3, h, w, 0, y, z), 0x8b9298, 0.28, 0.9)); F(0.26, H, 0, -1.77); F(0.26, H, 0, 1.77); F(3.8, 0.3, H / 2 - 0.15, 0); F(3.8, 0.75, -H / 2 + 0.37, 0); const hz = i ? -1.35 : 1.35; f.push(tint(rod([0.5, -2.1, hz], [0.5, 1.5, hz], 0.1, 10), 0xc3c8cc, 0.2, 1), tint(rod([0.1, -1.7, hz], [0.5, -1.7, hz], 0.07), 0xc3c8cc, 0.2, 1), tint(rod([0.1, 1.1, hz], [0.5, 1.1, hz], 0.07), 0xc3c8cc, 0.2, 1)); for (const z of [-0.9, 0, 0.9]) f.push(tint(box(0.03, 0.22, 0.5, 0.12, 0.9, z), 0xe6ecec, 0.6)); d.add(mesh(mergeGeometries(f), gloss, true)); d.userData.hdSkip = true; d.renderOrder = 3; });
  };
  // až je level postavený, všechno se slije do několika velkých kusů podle místa
  api.done = () => {
    for (const l of chunks.values()) group.add(mesh(mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g))), mixM, Q > 0)); group.add(mesh(mergeGeometries(wires), mixM));
    const rb = mesh(ribbon(), rm); rb.renderOrder = -2; rb.userData.hdNoMirror = true; group.add(rb); for (const l of decals.values()) { const m = mesh(mergeGeometries(l), dm); m.renderOrder = -1; group.add(m); }
    const sm = keep(patch(new THREE.MeshStandardMaterial({ map: signTex(), alphaTest: 0.5, roughness: 0.35 }), 'znacky', { street: false })); const sg = mesh(mergeGeometries(signs), sm, true); group.add(sg);
    // úklid při odchodu: level při něm uvolní tvar první věci a podle toho se uvolní i zbytek
    rb.geometry.addEventListener('dispose', () => { for (const m of own) { if (m.map && m.map !== glowT && !m.userData.shared) m.map.dispose(); m.dispose(); } own.length = 0; for (const g of [rope, pool]) g.traverse((m) => m.geometry && m.geometry.dispose()); if (cube) { cube.renderTarget.dispose(); cube = null; } U.uL5Cube.value = null; U.uL5On.value = 0; R = sc = null; });
  };
  return api;
}
