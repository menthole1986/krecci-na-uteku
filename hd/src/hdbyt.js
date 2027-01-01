// Level 1 v realistickém vzhledu: nový nábytek, světlo spočítané předem pro celý byt a podoba Ultra pro počítač.
// Kolize, překážky a sbírané věci řeší world1.js, tady vzniká jen to, co je vidět. Hračkový vzhled zůstává, jaký byl.
//   B.stary(fn)   co fn postaví, patří hračkovému vzhledu; v realistickém to nahradí kus z tohoto souboru
//   B.novy(druh, ...)  kus, který ho nahradí
//   B.hotovo()    konec stavby: všechno nehybné se při prvním snímku spojí do několika velkých celků
import * as THREE from 'three';
import { HD, quality, qualityName } from './hdset.js';
import { shared } from './hdsky.js';
import { surfTexture } from './hdnoise.js';

const PI = Math.PI, V3 = THREE.Vector3, M4 = THREE.Matrix4, hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = THREE.MathUtils.clamp, col = (h) => new THREE.Color(h);

// ---------- světlo spočítané předem
// Dvě trojrozměrné mapy (třetí patro a zbytek domu): pro každé místo a šest směrů, kolik světla tam dopadá, a jestli tam může svítit slunce.
export const SVETLO = { max: 6, slunce: new V3(-0.285, 0.505, 0.814).normalize(), A: { o: [-32, 0, -165], n: [102, 11, 206], c: [1, 1.5, 1] }, B: { o: [8, -36, -165], n: [67, 25, 92], c: [1, 1.5, 1] } };
const prazdna = () => { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.needsUpdate = true; return t; };
const U3 = {
  uByA: { value: prazdna() }, uByB: { value: prazdna() }, uByK: { value: new THREE.Vector4(0, SVETLO.max, 1, 0.55) }, uByL: { value: new THREE.Vector4(0, 0, 0, 13) }, uByV: { value: new V3(2.1, 2.3, 2.6) }, uByR: { value: null }, uByM: { value: new M4() }, uByRy: { value: -999 },
};
Object.assign(shared, U3);
{
  const C = THREE.ShaderChunk, f = (v) => v.map((x) => x.toFixed(4)).join(', '), G = (n, g) => `const vec3 ${n}o = vec3(${f(g.o)}), ${n}n = vec3(${f(g.n)}), ${n}c = vec3(${f(g.c)});`;
  C.lights_physical_pars_fragment += `
#ifdef BYT
 uniform highp sampler3D uByA, uByB;
 #ifdef BYT_ODRAZ
  uniform sampler2D uByR; uniform mat4 uByM; uniform float uByRy;
 #endif
 uniform vec4 uByK, uByL; uniform vec3 uByV; ${G('byA', SVETLO.A)} ${G('byB', SVETLO.B)}
 float bySun = 1.0, byLamp = 1.0; vec3 byW, byG; bool byIn = false;
 vec4 byT(bool up, vec3 c, float d) { vec3 n = up ? byAn : byBn; c = clamp(c, vec3(0.5), n - 0.5); vec3 t = vec3(c.x / n.x, (c.y + d * n.y) / (n.y * 6.0), c.z / n.z); return up ? textureLod(uByA, t, 0.0) : textureLod(uByB, t, 0.0); }
 // p = místo v domě, g = směr plochy, n = směr s nerovnostmi; vzorek se bere kousek před plochou, aby světlo neprosvítalo zdí
 vec3 byE(vec3 p, vec3 g, vec3 n) {
  bool up = p.y + g.y * 0.8 > -0.5; vec3 o = up ? byAo : byBo, cl = up ? byAc : byBc, nn = up ? byAn : byBn, c = (p + g * (cl * 0.5 + 0.06) - o) / cl;
  byIn = all(greaterThan(c, vec3(-0.6))) && all(lessThan(c, nn + 0.6)); if (!byIn) { bySun = 1.0; return uByV * (0.55 + 0.45 * n.y); }
  vec3 q = n * n; vec4 a = byT(up, c, n.x > 0.0 ? 0.0 : 1.0), b = byT(up, c, n.y > 0.0 ? 2.0 : 3.0), d = byT(up, c, n.z > 0.0 ? 4.0 : 5.0); bySun = smoothstep(0.2, 0.7, a.a);
  return (a.rgb * a.rgb * q.x + b.rgb * b.rgb * q.y + d.rgb * d.rgb * q.z) * uByK.y; }
#endif`;
  C.lights_fragment_begin = `#ifdef BYT
 vec3 byEv = vec3(0.0);
 if (uByK.x > 0.0) { byW = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
  #ifdef FLAT_SHADED
   byG = (vec4(normal, 0.0) * viewMatrix).xyz;
  #else
   byG = (vec4(normalize(vNormal), 0.0) * viewMatrix).xyz;
   #ifdef DOUBLE_SIDED
    byG *= faceDirection;
   #endif
  #endif
  byEv = byE(byW, byG, (vec4(normal, 0.0) * viewMatrix).xyz); }
#endif
` + C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
  #ifdef BYT
   if (uByK.x > 0.0) {
    #if UNROLLED_LOOP_INDEX == 0
     directLight.color *= bySun; directLight.visible = directLight.visible && bySun > 0.004;
    #else
     directLight.color = vec3(1.0); directLight.visible = byIn;
    #endif
   }
  #endif`).replace(/(receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^\n]*\n\t\t#endif\n)/, `$1
  #if defined( BYT ) && UNROLLED_LOOP_INDEX == 1
   if (uByK.x > 0.0) { byLamp = mix(1.0, directLight.color.g, smoothstep(uByL.w, uByL.w * 0.7, distance(byW.xz, uByL.xz))); directLight.color = vec3(0.0); }
  #endif
`);
  C.lights_fragment_end = `#ifdef BYT
 if (uByK.x > 0.0) { byEv *= mix(1.0, byLamp, uByK.w * clamp(byG.y * 0.75 + 0.25, 0.0, 1.0)); irradiance = byEv; iblIrradiance = vec3(0.0); float byLu = dot(byEv, vec3(0.3, 0.5, 0.2));
  #ifdef BYT_ODRAZ
   if (abs(byW.y - uByRy) < 0.25 && byG.y > 0.9) { vec4 q = uByM * vec4(byW, 1.0); vec2 u = q.xy / q.w + (vec4(normal, 0.0) * viewMatrix).xz * 0.06; float l = 1.2 + material.roughness * 4.0; radiance = (textureLod(uByR, u, l).rgb * 2.0 + textureLod(uByR, u + vec2(0.006, 0.004), l).rgb + textureLod(uByR, u - vec2(0.006, 0.004), l).rgb) * 0.25; } else
  #endif
  #ifdef BYT_ENV
   radiance *= mix(byLamp, 1.0, 0.5);
  #else
   radiance *= min(byLu * 0.9, 1.6);
  #endif
 }
#endif
` + C.lights_fragment_end;
}
const tagged = new Set();
const tag = (root) => root.traverse((o) => { if (o.isMesh && o.layers.mask !== 0 && !(o.layers.mask & 1 << 30)) for (const m of [].concat(o.material)) if (m && m.isMeshStandardMaterial && !m.defines.BYT) { m.defines.BYT = 1; m.needsUpdate = true; tagged.add(m); } });

let mapy = null, nacitam = null;   // světlo se stahuje jednou, pak zůstává v paměti
async function nactiSvetlo() {
  const one = async (name, g) => {
    const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = new URL(`../tex/l1/${name}.webp?v=${window.__v || 1}`, import.meta.url).href; });
    const [nx, ny, nz] = g.n, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; if (im.width !== nx * ny || im.height !== nz * 7) throw new Error('světlo má jiné rozměry');
    const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, out = new Uint8Array(nx * ny * 6 * nz * 4), W = nx * ny;
    for (let k = 0; k < nz; k++) for (let s = 0; s < 6; s++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = ((s * nz + k) * W + j * nx + i) * 4, m = ((6 * nz + k) * W + j * nx + i) * 4, b = (i + nx * (s * ny + j + 6 * ny * k)) * 4; out[b] = d[a]; out[b + 1] = d[a + 1]; out[b + 2] = d[a + 2]; out[b + 3] = d[m]; }
    c.width = 1; const t = new THREE.Data3DTexture(out, nx, ny * 6, nz); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  };
  mapy = await Promise.all([one('svetlo-a', SVETLO.A), one('svetlo-b', SVETLO.B)]);
}
const svetlo = () => nacitam || (nacitam = nactiSvetlo().catch(() => { nacitam = null; }));

// ---------- povrchy: kresba z hdnoise (telefon) a k ní měřítko, síla kresby, nerovnost, drsnost
const DRUH = {
  parket: { s: 'wood', t: 9, c: 0.42, b: 0.2, r: 0.62 }, drevo: { s: 'grain', t: 3.4, c: 0.4, b: 0.3, r: 0.9 }, omitka: { s: 'wall', t: 5, c: 0.8, b: 0.16, r: 1, q: 0.1 }, strop: { s: 'wall', t: 5, c: 0.6, b: 0.12, r: 1 },
  dlazba: { s: 'tile', t: 8, c: 0.9, b: 0.4, r: 1, q: 0.14 }, latka: { s: 'fabric', t: 1.7, c: 0.6, b: 0.6, r: 1, f: 0.35 }, povleceni: { s: 'fabric', t: 0.9, c: 0.35, b: 0.35, r: 1, f: 0.3 }, koberec: { s: 'fabric', t: 3.4, c: 0.8, b: 1, r: 1, f: 0.5 }, plys: { s: 'fabric', t: 1.2, c: 0.55, b: 0.9, r: 1, f: 0.9 },
  lak: { s: 'metal', t: 7, c: 0.1, b: 0.05, r: 1.15 }, plast: { s: 'metal', t: 5, c: 0.15, b: 0.05, r: 0.95 }, kov: { s: 'metal', t: 3, c: 0.16, b: 0.12, r: 0.85, k: 0.92 }, kamen: { s: 'concrete', t: 4, c: 0.45, b: 0.06, r: 0.4 }, list: { s: 'grain', t: 2.2, c: 0.5, b: 0.3, r: 0.75, d: 1 }, sklo: { s: 'metal', t: 9, c: 0.05, b: 0.01, r: 0.16 }, hlina: { s: 'soil', t: 3, c: 1, b: 1, r: 1 },
};
const Z_HDMAT = { wall: 'omitka', plaster: 'omitka', wood: 'parket', grain: 'drevo', tile: 'dlazba', fabric: 'latka', metal: 'kov', paint: 'lak', concrete: 'omitka' };
const ODSTIN = { parket: 0.92, omitka: 0.95 };
let R = null;
// Ultra: fotografické povrchy; t = kolik jednotek měří jeden obrázek, c = síla kresby, b = nerovnost, r = násobek drsnosti
const FOTO = { parket: { f: 'parket', t: 8.5, c: 1, b: 0.8, r: 1.05 }, drevo: { f: 'drevo', t: 7, c: 0.9, b: 0.5, r: 0.85 }, omitka: { f: 'omitka', t: 13, c: 0.6, b: 0.55, r: 0.95 }, strop: { f: 'omitka', t: 13, c: 0.5, b: 0.5, r: 1 }, dlazba: { f: 'dlazba', t: 12, c: 0.8, b: 0.7, r: 0.62 }, povleceni: { f: 'povleceni', t: 1.5, c: 0.8, b: 0.7, r: 1.2 }, latka: { f: 'latka', t: 1.7, c: 0, b: 0.9, r: 1.35 }, koberec: { f: 'koberec', t: 1.9, c: 0.9, b: 1, r: 1.35 }, plys: { f: 'plys', t: 1.7, c: 0.9, b: 1, r: 1.3 } };
function material(kind, foto = null, srst = 0) {
  if (foto && FOTO[kind]) return fotoMaterial(kind, foto[FOTO[kind].f], srst);
  const d = DRUH[kind], m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: d.r, metalness: d.k || 0, side: d.d ? THREE.DoubleSide : THREE.FrontSide });
  m.normalMap = surfTexture(R, d.s, quality().tex); m.userData.hdInfo = { surf: d.s, byt: kind }; m.defines.BYT = 1; m.name = 'byt-' + kind;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uHdMac0;'.replace('uHdMac0', 'uByMac'))
      .replace('#include <map_fragment>', `vec4 hdT = texture2D(normalMap, vNormalMapUv); diffuseColor.rgb *= mix(1.0, hdT.b * 2.1, ${d.c.toFixed(3)});
        ${d.q ? `{ vec3 w = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz; diffuseColor.rgb *= 1.0 + (texture2D(uByMac, (w.xz + w.y * vec2(0.7, 0.4)) * 0.023).r - 0.5) * ${d.q.toFixed(3)} * 2.0; }` : ''}
        ${d.f ? `diffuseColor.rgb *= 1.0 + ${d.f.toFixed(2)} * pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.0);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(roughness * ${kind === 'kov' ? 'mix(0.38, hdT.a, 0.25)' : 'hdT.a'}, 0.04, 1.0);`)
      .replace('#include <normal_fragment_maps>', `normal = normalize(tbn * vec3((hdT.xy * 2.0 - 1.0) * ${d.b.toFixed(3)}, 1.0));`);
    sh.uniforms.uByMac = shared.uHdMac;
  };
  m.customProgramCacheKey = () => 'byt' + kind; return m;
}

function fotoMaterial(kind, T, srst) {
  const d = FOTO[kind], m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), k = DRUH[kind].t / d.t, sh0 = DRUH[kind].f || 0; m.normalMap = T.n.clone(); m.normalMap.repeat.set(k, k); m.normalMap.needsUpdate = true; m.userData.hdInfo = { surf: kind, byt: kind }; m.userData.tex = m.normalMap; m.defines.BYT = 1; if (kind === 'parket' || kind === 'dlazba') m.defines.BYT_ODRAZ = 1; if (srst) m.defines.SRST = srst; m.name = 'byt-foto-' + kind;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared); sh.uniforms.uByC = { value: T.c };
    if (srst) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSr; varying vec2 vSu;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSr = (float(gl_InstanceID) + 1.0) / float(SRST); vSu = uv; transformed += (objectNormal + vec3(0.0, -0.5, 0.0) * vSr * vSr) * vSr * 0.1;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uByC; varying float vSr; varying vec2 vSu;'.replace(srst ? '~' : ' varying float vSr; varying vec2 vSu;', ''))
      .replace('#include <map_fragment>', `vec3 hdT = texture2D(normalMap, vNormalMapUv).rgb; diffuseColor.rgb *= mix(vec3(1.0), texture2D(uByC, vNormalMapUv).rgb * 2.0, ${d.c.toFixed(2)});
        ${srst ? 'vec2 su = vSu * 46.0, sc = floor(su), sf = fract(su) - 0.5; float sh = fract(sin(dot(sc, vec2(12.9898, 78.233))) * 43758.5453); sf += (vec2(sh, fract(sh * 7.3)) - 0.5) * 0.5; if (sh < vSr * 0.75 || length(sf) > 0.62 * (1.0 - vSr * 0.8)) discard; diffuseColor.rgb *= 0.55 + 0.6 * vSr + (sh - 0.5) * 0.16;' : ''}
        ${sh0 ? `diffuseColor.rgb *= 1.0 + ${sh0.toFixed(2)} * pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.0);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(hdT.b * ${d.r.toFixed(2)}, 0.05, 1.0);`)
      .replace('#include <normal_fragment_maps>', `normal = normalize(tbn * vec3((hdT.xy * 2.0 - 1.0) * ${d.b.toFixed(2)}, 1.0));`);
  };
  m.customProgramCacheKey = () => 'bytfoto' + kind + srst; return m;
}

// ---------- spojování do velkých celků: jeden kus na místnost a povrch
const MISTNOSTI = [['deti', 0, 32, -6.4, 28.4, -2, 17], ['obyvak', -32.4, 0, -22.4, 40, -2, 17], ['predsin', 0, 26.4, -44.6, -6, -2, 17], ['chodba', -0.4, 22, -134.4, -44, -2, 17], ['patro', 22, 70.4, -134, -104, -2, 17], ['dole', 8, 75.4, -104.4, -73, -37, -24]];
const kde = (x, y, z) => { for (const m of MISTNOSTI) if (x >= m[1] && x <= m[2] && z >= m[3] && z <= m[4] && y >= m[5] && y <= m[6]) return m[0]; return x < 75.5 && x > 8 && z < -73 && z > -166 && y > -38 ? 'schody' : 'venku'; };
const tv = new V3(), tn = new V3(), tc = new THREE.Color();
class Celky {
  constructor() { this.m = new Map(); this.n = 0; }
  // barva: číslo, THREE.Color, nebo funkce (vrchol) => barva; o.svet = kresba navazuje přes celou místnost
  add(geo, mx, barva, kind, o = {}) {
    const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, t = DRUH[kind].t, nm = new THREE.Matrix3().getNormalMatrix(mx), e = mx.elements, s = [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])];
    if (!geo.boundingBox) geo.computeBoundingBox(); const bb = geo.boundingBox, c = bb.getCenter(new V3()).applyMatrix4(mx), key = (o.kde || kde(c.x, c.y, c.z)) + '|' + kind;
    let q = this.m.get(key); if (!q) this.m.set(key, q = { p: [], n: [], c: [], u: [], i: [], kind, room: key.split('|')[0] });
    const dim = [(bb.max.x - bb.min.x) * s[0], (bb.max.y - bb.min.y) * s[1], (bb.max.z - bb.min.z) * s[2]], r0 = hash(++this.n, 3) * 7, r1 = hash(this.n, 9) * 7, at = new Map(), fn = typeof barva === 'function' ? barva : null, flat = fn ? null : (barva.isColor ? barva : tc.set(barva).clone());
    const vert = (v, k) => {
      const id = v * 3 + k; let w = at.get(id); if (w !== undefined) return w; w = q.p.length / 3; at.set(id, w);
      const l = [P.getX(v), P.getY(v), P.getZ(v)]; tv.set(l[0], l[1], l[2]).applyMatrix4(mx); q.p.push(tv.x, tv.y, tv.z); tn.set(N.getX(v), N.getY(v), N.getZ(v)).applyMatrix3(nm).normalize(); q.n.push(tn.x, tn.y, tn.z);
      const z = fn ? fn(v) : flat; q.c.push(z.r, z.g, z.b); let a = (k + 1) % 3, b = (k + 2) % 3;
      if (o.svet) { const W = [tv.x, tv.y, tv.z]; if (k === 1) [a, b] = o.podel === 'z' ? [2, 0] : [0, 2]; else [a, b] = k === 0 ? [2, 1] : [0, 1]; q.u.push(W[a] / t, W[b] / t); } else { if (dim[b] > dim[a]) [a, b] = [b, a]; q.u.push((l[a] * s[a] + r0) / t, (l[b] * s[b] + r1) / t); }
      return w;
    };
    const cnt = I ? I.count : P.count, dolu = (a) => N.getY(a) < -0.5;
    for (let i = 0; i < cnt; i += 3) {
      const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; if (o.jen && dolu(a) !== (o.jen === 'dolu')) continue; const x = Math.abs(N.getX(a) + N.getX(b) + N.getX(d)) * s[1] * s[2], y = Math.abs(N.getY(a) + N.getY(b) + N.getY(d)) * s[0] * s[2], z = Math.abs(N.getZ(a) + N.getZ(b) + N.getZ(d)) * s[0] * s[1], k = y >= x && y >= z ? 1 : x >= z ? 0 : 2;
      q.i.push(vert(a, k), vert(b, k), vert(d, k));
    }
  }
  hotovo(mats) {
    const out = [];
    for (const q of this.m.values()) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(q.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2));
      g.setIndex(q.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(q.i, 1) : new THREE.Uint16BufferAttribute(q.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
      const m = new THREE.Mesh(g, mats(q.room, q.kind)); m.castShadow = q.kind !== 'parket' && q.kind !== 'koberec'; m.receiveShadow = true; m.userData = { hdSkip: true, byt: q.kind, room: q.room }; m.matrixAutoUpdate = false; out.push(m);
    }
    this.m.clear(); return out;
  }
}

// ---------- tvary
// hladké světlo i přes hranu dvou ploch: body na stejném místě dostanou společný směr
function hladce(g) { g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, at = new Map(); for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`; const q = at.get(k); if (q) { q[0].x += n.getX(i); q[0].y += n.getY(i); q[0].z += n.getZ(i); q[1].push(i); } else at.set(k, [new V3(n.getX(i), n.getY(i), n.getZ(i)), [i]]); } for (const [v, l] of at.values()) { v.normalize(); for (const i of l) n.setXYZ(i, v.x, v.y, v.z); } return g; }
// kvádr se skutečně oblými hranami; vydut = o kolik se horní a spodní strana vyboulí (polštáře)
function oble(w, h, d, r, vydut = 0, k = 3, m = 1) {
  const n = k * 2 + m, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, half = [w / 2, h / 2, d / 2], line = half.map((a) => { const q = Math.min(r, a), l = []; for (let i = 0; i <= n; i++) l.push(i <= k ? -a + q * (i / k) : i >= k + m ? a - q * ((n - i) / k) : -a + q + (2 * a - 2 * q) * ((i - k) / m)); return l; });
  for (let i = 0; i < p.count; i++) {
    const v = [0, 1, 2].map((c) => line[c][Math.round((p.getComponent(i, c) + 0.5) * n)]), core = v.map((a, c) => clamp(a, -half[c] + Math.min(r, half[c]), half[c] - Math.min(r, half[c]))); tv.set(v[0] - core[0], v[1] - core[1], v[2] - core[2]); const l = tv.length(); if (l > 1e-6) { const q = [0, 1, 2].map((c) => Math.min(r, half[c])); tv.divideScalar(l); v[0] = core[0] + tv.x * q[0]; v[1] = core[1] + tv.y * q[1]; v[2] = core[2] + tv.z * q[2]; }
    if (vydut) v[1] += Math.sign(v[1]) * vydut * Math.max(0, 1 - (v[0] / half[0]) ** 2) * Math.max(0, 1 - (v[2] / half[2]) ** 2); p.setXYZ(i, ...v);
  }
  return hladce(g);
}
// hladké těleso z matematického popisu (plyšáci, boty): f vrací vzdálenost od povrchu
function teleso(f, lo, hi, n) {
  const s = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / n, N = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / s) + 1), val = new Float32Array(N[0] * N[1] * N[2]), id = (x, y, z) => x + N[0] * (y + N[1] * z), at = new Int32Array(val.length).fill(-1), pos = [], ix = [];
  for (let z = 0; z < N[2]; z++) for (let y = 0; y < N[1]; y++) for (let x = 0; x < N[0]; x++) val[id(x, y, z)] = f(lo[0] + x * s, lo[1] + y * s, lo[2] + z * s);
  for (let z = 0; z < N[2] - 1; z++) for (let y = 0; y < N[1] - 1; y++) for (let x = 0; x < N[0] - 1; x++) {
    let c = 0, a = 0, b = 0, d = 0; for (const [i, j, k, u, v, w] of HRANY) { const p = val[id(x + i, y + j, z + k)], q = val[id(x + u, y + v, z + w)]; if ((p < 0) === (q < 0)) continue; const t = p / (p - q); a += i + (u - i) * t; b += j + (v - j) * t; d += k + (w - k) * t; c++; }
    if (c) { at[id(x, y, z)] = pos.length / 3; pos.push(lo[0] + (x + a / c) * s, lo[1] + (y + b / c) * s, lo[2] + (z + d / c) * s); }
  }
  for (let z = 1; z < N[2] - 1; z++) for (let y = 1; y < N[1] - 1; y++) for (let x = 1; x < N[0] - 1; x++) { const p = val[id(x, y, z)] < 0; for (const [dx, dy, dz, a, b] of STENY) { const q = val[id(x + dx, y + dy, z + dz)] < 0; if (p === q) continue; const A = at[id(x - a[0] - b[0], y - a[1] - b[1], z - a[2] - b[2])], B = at[id(x - b[0], y - b[1], z - b[2])], C = at[id(x, y, z)], D = at[id(x - a[0], y - a[1], z - a[2])]; if (p) ix.push(A, B, C, A, C, D); else ix.push(A, C, B, A, D, C); } }
  const g = new THREE.BufferGeometry(), nor = [], e = s * 0.4; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]]; tv.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); nor.push(tv.x, tv.y, tv.z); }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); return g;
}
const HRANY = []; for (let a = 0; a < 3; a++) for (const i of [0, 1]) for (const j of [0, 1]) { const p = [0, 0, 0], q = [0, 0, 0]; p[(a + 1) % 3] = q[(a + 1) % 3] = i; p[(a + 2) % 3] = q[(a + 2) % 3] = j; q[a] = 1; HRANY.push([...p, ...q]); }
const STENY = [[1, 0, 0, [0, 1, 0], [0, 0, 1]], [0, 1, 0, [0, 0, 1], [1, 0, 0]], [0, 0, 1, [1, 0, 0], [0, 1, 0]]];
const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.sqrt(a * a + b * b + d * d), q = Math.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (d / r[2]) ** 2); return q < 1e-6 ? -Math.min(...r) : k * (k - 1) / q; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

const tvary = {};
function plysak(kind) {
  if (tvary[kind]) return tvary[kind]; const bunny = kind === 'bunny', side = (x) => Math.abs(x);
  const f = (X, y, z) => {
    const x = side(X); let d = ell(X, y, z, [0, 0.78, -0.02], [0.78, 0.84, 0.7]); d = smin(d, ell(X, y, z, [0, 1.3, 0], [0.5, 0.5, 0.46]), 0.25); d = smin(d, ell(X, y, z, [0, 2.02, 0.05], [0.66, 0.58, 0.58]), 0.16); d = smin(d, ell(X, y, z, [0, 1.86, 0.5], [0.3, 0.23, 0.24]), 0.14); d = smin(d, ell(x, y, z, [0.26, 1.82, 0.36], [0.26, 0.22, 0.24]), 0.12);
    d = smin(d, ell(x * 0.86 + y * 0.5, y * 0.86 - x * 0.5, z, [1.17, 0.5, 0.22], [0.26, 0.56, 0.27]), 0.12); d = smin(d, ell(x, y, z, [0.5, 0.3, 0.62], [0.32, 0.3, 0.55]), 0.14); d = smin(d, ell(x, y, z, [0.55, 0.34, 1.05], [0.31, 0.35, 0.2]), 0.08);
    if (bunny) { const q = x - 0.28 - Math.max(0, y - 2.6) ** 2 * 0.1; d = smin(d, ell(q, y, z, [0, 3.05, -0.05], [0.19, 0.72, 0.11]), 0.1); } else { d = smin(d, ell(x, y, z, [0.5, 2.5, 0], [0.25, 0.25, 0.13]), 0.08); d = Math.max(d, -ell(x, y, z, [0.51, 2.51, 0.13], [0.15, 0.15, 0.08])); }
    d += Math.sin(x * 9 + y * 5) * Math.sin(y * 8 + z * 7) * 0.006; return d; };
  const g = teleso(f, [-1.3, -0.08, -0.85], [1.3, bunny ? 3.95 : 2.95, 1.4], quality().ultra ? 58 : 32), p = g.attributes.position, w = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { const x = side(p.getX(i)), y = p.getY(i), z = p.getZ(i), on = (d) => 1 - THREE.MathUtils.smoothstep(d, -0.02, 0.05); w[i] = Math.max(on(ell(x, y, z, [0, 1.84, 0.56], [0.36, 0.28, 0.24])), on(ell(x, y, z, [0, 0.75, 0.55], [0.44, 0.5, 0.26])), on(ell(x, y, z, [0.55, 0.34, 1.26], [0.2, 0.23, 0.08])), bunny ? on(ell(x - 0.28 - Math.max(0, y - 2.6) ** 2 * 0.1, y, z, [0, 3.05, 0.09], [0.11, 0.56, 0.09])) : on(ell(x, y, z, [0.51, 2.51, 0.08], [0.16, 0.16, 0.1]))); }
  return (tvary[kind] = { g, w });
}

// ---------- kusy nábytku
const KUSY = {
  plysak(D, x, y, z, color, kind, rot = 0, k = 1) {
    const { g, w } = plysak(kind), a = col(color), l = col(0xf4e8d6), mx = new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), rot), new V3(k, k, k)); { const h = {}; a.getHSL(h); a.setHSL(h.h, h.s * 0.72, h.l * 0.86); }
    D.add(g, mx, (i) => tc.copy(a).lerp(l, w[i]), 'plys'); const S = new THREE.SphereGeometry(1, 14, 10), put = (px, py, pz, r, c, kd, sy = 1, sz = 1) => D.add(S, mx.clone().multiply(new M4().makeTranslation(px, py, pz)).multiply(new M4().makeScale(r, r * sy, r * sz)), c, kd);
    for (const s of [-1, 1]) put(s * 0.24, 2.14, 0.555, 0.078, 0x0d0a09, 'sklo', 1, 0.7); put(0, 1.95, 0.735, 0.105, 0x3a2a26, 'latka', 0.7, 0.5);
    const tor = new THREE.TorusGeometry(0.47, 0.055, 8, 28).rotateX(PI / 2); D.add(tor, mx.clone().multiply(new M4().makeTranslation(0, 1.5, 0.03)), [0x8c3b46, 0x35566e, 0xb98a3a, 0x4d6b4f][Math.floor(hash(x, z) * 4)], 'latka');
    for (const s of [-1, 1]) D.add(new THREE.SphereGeometry(0.16, 10, 8).scale(1.15, 0.75, 0.4), mx.clone().multiply(new M4().makeTranslation(s * 0.17, 1.47, 0.53)).multiply(new M4().makeRotationZ(s * 0.35)), [0x8c3b46, 0x35566e, 0xb98a3a, 0x4d6b4f][Math.floor(hash(x, z) * 4)], 'latka');
  },
  stul(D, x0, z0, x1, z1, h) {
    const k = kus(D), W = 0xb98d5c, B = 0xe9e6df; k.ob(x0, h - 0.34, z0, x1, h, z1, 0.07, W, 'drevo'); k.b(x0 + 0.3, h - 1.35, z0 + 0.35, x1 - 0.45, h - 0.34, z1 - 0.35, B, 'lak');
    const n = 3, w = (z1 - z0 - 0.9) / n; for (let i = 0; i < n; i++) { k.ob(x1 - 0.46, h - 1.3, z0 + 0.45 + i * w + 0.04, x1 - 0.36, h - 0.42, z0 + 0.45 + (i + 1) * w - 0.04, 0.03, B, 'lak'); k.c(x1 - 0.3, h - 0.86, z0 + 0.45 + (i + 0.5) * w, 0.1, 0.16, 0xb8965a, 'kov', 0, 0, PI / 2); }
    for (const x of [x0 + 0.4, x1 - 0.5]) for (const z of [z0 + 0.45, z1 - 0.45]) { const q = new THREE.CylinderGeometry(0.24, 0.14, h - 1.3, 16); D.add(q, new M4().makeTranslation(x, (h - 1.3) / 2, z), W, 'drevo'); }
    k.b(x0 + 0.05, h - 2.6, z0 + 0.6, x0 + 0.15, h - 1.3, z1 - 0.6, W, 'drevo');
  },
  zidle(D, x0, z0, c) { // opěradlo je na východní straně
    const k = kus(D), x = x0 + 1.6, z = z0 + 1.6, M = 0x8f959a, F = c; k.pol(x - 0.05, 3.02, z, 3.0, 0.5, 2.9, 0.24, 0.1, F, 'latka'); k.b(x - 1.0, 2.62, z - 0.9, x + 1.0, 2.76, z + 0.9, 0x26282b, 'plast');
    D.add(oble(2.7, 0.46, 2.7, 0.22, 0.09), new M4().compose(new V3(x + 1.5, 5.15, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, PI / 2 - 0.1)), new V3(1, 1, 1)), F, 'latka'); k.b(x + 1.45, 2.66, z - 0.2, x + 1.62, 4.4, z + 0.2, 0x26282b, 'plast'); k.b(x + 0.6, 2.62, z - 0.2, x + 1.6, 2.78, z + 0.2, 0x26282b, 'plast');
    k.c(x, 1.7, z, 0.14, 2, M, 'kov'); k.c(x, 1.1, z, 0.24, 1.1, 0x26282b, 'plast'); for (let i = 0; i < 5; i++) { const a = i * PI * 0.4 + 0.3; D.add(oble(1.5, 0.16, 0.26, 0.07), new M4().makeTranslation(x, 0.55, z).multiply(new M4().makeRotationY(a)).multiply(new M4().makeTranslation(0.72, -0.06, 0)).multiply(new M4().makeRotationZ(-0.1)), M, 'kov'); k.c(x + Math.cos(a) * 1.4, 0.2, z - Math.sin(a) * 1.4, 0.2, 0.22, 0x1c1d1f, 'plast', PI / 2, 0, a); }
  },
  // postel: hlava u konce `hlava` (-1 = menší souřadnice), podél osy z nebo x
  postel(D, x0, z0, x1, z1, osa, hlava, c1, c2) {
    const L = osa === 'z' ? z1 - z0 : x1 - x0, W = osa === 'z' ? x1 - x0 : z1 - z0, mx = new M4().makeTranslation((x0 + x1) / 2, 0, (z0 + z1) / 2).multiply(new M4().makeRotationY(osa === 'z' ? (hlava < 0 ? 0 : PI) : (hlava < 0 ? PI / 2 : -PI / 2))), k = kus(D, mx), O = 0xc49a68;   // v místních souřadnicích je hlava na -z
    k.ob(-W / 2, 0, -L / 2, W / 2, 4.3, -L / 2 + 0.3, 0.1, O, 'drevo'); k.ob(-W / 2, 0, L / 2 - 0.3, W / 2, 2.1, L / 2, 0.1, O, 'drevo'); for (const s of [-1, 1]) k.ob(s > 0 ? W / 2 - 0.25 : -W / 2, 0.55, -L / 2 + 0.2, s > 0 ? W / 2 : -W / 2 + 0.25, 1.5, L / 2 - 0.2, 0.06, O, 'drevo'); k.b(-W / 2 + 0.2, 0.9, -L / 2 + 0.2, W / 2 - 0.2, 1.1, L / 2 - 0.2, 0x6b4f34, 'drevo');
    k.pol(0, 1.72, 0, W - 0.55, 1.35, L - 0.7, 0.3, 0.05, 0xf1ede4, 'povleceni');
    const n = 46, m = 60, z = -L / 2 + 5.4, len = L / 2 - 0.5 - z, half = (W - 0.3) / 2, drop = 1.35, pos = [], ix = [], a1 = col(c1), a2 = col(c2), cs = [];   // peřina: přes okraj visí dolů a má záhyby
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const u = (i / n * 2 - 1) * (half + drop), v = j / m, over = Math.max(0, Math.abs(u) - half), r = 0.35, sg = Math.sign(u); let x = Math.sign(u) * Math.min(Math.abs(u), half), y = 0; if (over > 0) { const q = Math.min(1, over / (r * 1.57)); x = sg * (half + Math.sin(q * 1.57) * r * 0.5); y = -r * (1 - Math.cos(q * 1.57)) - Math.max(0, over - r * 1.57); }
      const Z = z + v * len, wr = Math.sin(Z * 1.3 + u * 0.7 + Math.sin(u * 1.9) * 1.1) * 0.06 + Math.sin(Z * 2.9 - u * 1.7 + Math.sin(Z * 0.8) * 2) * 0.035 + Math.sin(u * 3.3 + Z * 0.5) * 0.025, puff = Math.min(1, v * 14) * Math.min(1, (1 - v) * 9), hang = over > 0 ? Math.sin(Z * 2.1 + sg) * 0.1 + Math.sin(Z * 5.3) * 0.04 : 0;
      pos.push(x + sg * hang * Math.min(1, over), 2.5 + 0.3 * Math.sqrt(puff) + y + wr * puff, Z); const stripe = v < 0.14 ? 1 : 0; cs.push(stripe);
      if (i < n && j < m) { const q = j * (n + 1) + i; ix.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const pat = (i) => { const px = pos[i * 3], pz = pos[i * 3 + 2]; return cs[i] ? a2 : a1; }; D.add(g, mx, pat, 'povleceni');
    D.add(oble(W - 0.2, 0.34, 1.2, 0.16, 0.05), mx.clone().multiply(new M4().makeTranslation(0, 2.83, z + 0.45)), a2, 'povleceni');
    D.add(polstar(3.9, 1.05, 2.5), mx.clone().multiply(new M4().makeTranslation(0.1, 2.86, -L / 2 + 1.95)).multiply(new M4().makeRotationX(0.16)).multiply(new M4().makeRotationY(0.05)), 0xf6f1e8, 'povleceni');
  },
  komoda(D, x0, z0, x1, z1, h) { // šuplíky na západ
    const k = kus(D), B = 0xe6e2d9; k.b(x0 + 0.12, 0.35, z0, x1, h - 0.22, z1, B, 'lak'); k.ob(x0 - 0.02, h - 0.24, z0 - 0.06, x1, h, z1 + 0.06, 0.06, 0xb98d5c, 'drevo'); for (const z of [z0 + 0.3, z1 - 0.3]) for (const x of [x0 + 0.5, x1 - 0.4]) k.c(x, 0.18, z, 0.15, 0.36, 0xb98d5c, 'drevo');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { const w = (z1 - z0) / 2, hh = (h - 0.66) / 3, y = 0.42 + r * hh; k.ob(x0, y, z0 + c * w + 0.05, x0 + 0.14, y + hh - 0.06, z0 + (c + 1) * w - 0.05, 0.03, [0xe6e2d9, 0xd9b4b8, 0xe6e2d9][r], 'lak'); for (const q of [0.28, 0.72]) k.k(x0 - 0.06, y + hh / 2, z0 + (c + q) * w, 0.11, 0xb98d5c, 'drevo'); }
  },
  knihovna(D, x0, z0, x1, z1, h) { // otevřená k jihu
    const k = kus(D), W = 0xb98d5c, n = 4; for (const x of [x0, x1 - 0.2]) k.ob(x, 0, z0, x + 0.2, h, z1, 0.05, W, 'drevo'); k.b(x0 + 0.1, 0.2, z0, x1 - 0.1, h - 0.05, z0 + 0.1, 0xa57c50, 'drevo'); for (let i = 0; i <= n; i++) k.ob(x0 + 0.1, 0.3 + i * (h - 0.55) / n, z0 + 0.05, x1 - 0.1, 0.5 + i * (h - 0.55) / n, z1 - 0.04, 0.04, W, 'drevo');
    const C = [0xa33b34, 0x2f5f8f, 0x3f7a4c, 0xd0a23a, 0x6b4a7d, 0xd9d3c3, 0x23343f, 0xb8693c, 0xc98a94]; const st = (i) => 0.5 + i * (h - 0.55) / n;
    for (const [i, a, b] of [[1, 0.35, 3.2], [2, 1.6, 4.3], [3, 0.35, 2.4]]) { let x = x0 + a, j = 0; while (x < x0 + b) { const w = 0.14 + hash(i, j) * 0.2, hh = 1.1 + hash(j, i) * 0.7; k.ob(x, st(i), z0 + 0.3, x + w - 0.015, st(i) + hh, z0 + 1.5 + hash(j, 5) * 0.2, 0.02, C[Math.floor(hash(i * 3, j) * 9)], 'lak'); x += w; j++; } }
    k.ob(x0 + 0.4, st(0), z0 + 0.3, x0 + 2.1, st(0) + 1.5, z1 - 0.2, 0.08, 0xc9ab7c, 'koberec'); k.ob(x0 + 2.4, st(0), z0 + 0.3, x0 + 4.2, st(0) + 1.5, z1 - 0.2, 0.08, 0xc9ab7c, 'koberec'); k.k(x0 + 3.5, st(3) + 0.5, (z0 + z1) / 2, 0.5, 0xd0a23a, 'plast'); k.ob(x0 + 0.5, st(2), z0 + 0.5, x0 + 1.3, st(2) + 0.8, z0 + 1.3, 0.06, 0x7fa3b8, 'lak'); k.ob(x0 + 3.5, st(1), z0 + 0.5, x0 + 4.2, st(1) + 1.2, z0 + 0.6, 0.03, 0xe9e3d2, 'drevo');
    KUSY.plysak(D, x0 + 2.2, h, (z0 + z1) / 2, 0xc8b49a, 'bear', 0.2, 0.55);
  },
  kostka(D, x0, y0, z0, x1, y1, z1, c) { const k = kus(D), e = 0.16; k.ob(x0, y0, z0, x1, y1, z1, 0.12, c, 'lak'); void e; },
  koberecKruh(D, x, z, r) {
    const A = [0xd9a3a4, 0xefe2d2, 0xc27f86, 0xefe2d2, 0xe3bdb6, 0xefe2d2, 0xd9a3a4], R0 = [0, 0.22, 0.3, 0.52, 0.56, 0.82, 0.88, 1]; for (let i = 0; i < 7; i++) { const n = 6, g = new THREE.RingGeometry(R0[i] * r, R0[i + 1] * r, 96, n).rotateX(-PI / 2), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const px = p.getX(j), pz = p.getZ(j), q = Math.hypot(px, pz) / r; p.setY(j, 0.09 * (1 - Math.max(0, q - 0.97) / 0.035) + Math.sin(px * 1.1) * Math.sin(pz * 1.3 + 1) * 0.008); } g.computeVertexNormals(); D.add(g, new M4().makeTranslation(x, 0.01, z), A[i], 'koberec', { svet: true }); }
    const s = new THREE.BoxGeometry(0.05, 0.03, 0.42); for (let i = 0; i < 190; i++) { const a = i / 190 * PI * 2 + hash(i) * 0.02; D.add(s, new M4().makeTranslation(x + Math.sin(a) * (r + 0.16), 0.03, z + Math.cos(a) * (r + 0.16)).multiply(new M4().makeRotationY(a + (hash(i, 4) - 0.5) * 0.5)), 0xefe2d2, 'koberec'); }
  },
  // tkaný koberec: vzor po jednotlivých stezích
  koberec(D, x0, z0, x1, z1, vzor, trasne = 'z', y = 0) {
    const st = 0.25, nx = Math.round((x1 - x0) / st), nz = Math.round((z1 - z0) / st), pos = [], nor = [], ix = [], cs = [], F = VZORY[vzor], pal = F.pal.map(col);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const c = pal[F.f(i, j, nx, nz)], q = pos.length / 3, X = (x1 - x0) / nx, Z = (z1 - z0) / nz; for (const [a, b] of [[0, 0], [0, 1], [1, 1], [1, 0]]) { const px = x0 + (i + a) * X, pz = z0 + (j + b) * Z, e = Math.min(px - x0, x1 - px, pz - z0, z1 - pz); pos.push(px, e < 0.01 ? 0.012 : 0.09 + Math.sin(px * 0.9 + pz * 0.3) * Math.sin(pz * 0.7) * 0.012, pz); nor.push(0, 1, 0); cs.push(c); } ix.push(q, q + 1, q + 2, q, q + 2, q + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); D.add(g, new M4().makeTranslation(0, y, 0), (i) => { const k = 0.93 + hash(i >> 2, 3) * 0.14; return tc.copy(cs[i]).multiplyScalar(k); }, 'koberec', { svet: true });
    if (trasne) { const s = new THREE.BoxGeometry(trasne === 'z' ? 0.06 : 0.5, 0.03, trasne === 'z' ? 0.5 : 0.06), L = trasne === 'z' ? x1 - x0 : z1 - z0, n = Math.round(L / 0.16); for (let i = 0; i <= n; i++) for (const e of [0, 1]) { const u = i / n * L; D.add(s, (trasne === 'z' ? new M4().makeTranslation(x0 + u, 0.03, e ? z1 + 0.22 : z0 - 0.22) : new M4().makeTranslation(e ? x1 + 0.22 : x0 - 0.22, 0.03, z0 + u)).multiply(new M4().makeRotationY((hash(i, e) - 0.5) * 0.5)), F.pal[0], 'koberec'); } }
  },
  pohovka(D, x0, z0, x1, z1, h, c) { // roh: opěradla u západní a jižní strany
    const k = kus(D), S = 2.25, A = 1.5, B = 5.2; k.ob(x0, 0.5, z0, x0 + 6.4, 1.5, z1, 0.2, c, 'latka'); k.ob(x0, 0.5, z1 - 6.4, x1, 1.5, z1, 0.2, c, 'latka'); k.ob(x0, 0.6, z0, x0 + A, h - 0.35, z1, 0.45, c, 'latka'); k.ob(x0, 0.6, z1 - A, x1, h - 0.35, z1, 0.45, c, 'latka'); k.ob(x0, 0.6, z0, x0 + 6.4, 3.5, z0 + 1.2, 0.4, c, 'latka'); k.ob(x1 - 1.2, 0.6, z1 - 6.4, x1, 3.5, z1, 0.4, c, 'latka');
    const sed = (cx, cz, w, d) => k.pol(cx, S, cz, w, 1.35, d, 0.3, 0.12, c, 'latka'), l = (z1 - A - z0 - 1.2 - 4.7) / 2; for (let i = 0; i < 2; i++) { sed(x0 + A + 2.55, z0 + 1.2 + (i + 0.5) * l, 5, l - 0.05); D.add(oble(l - 0.15, 1.05, 2.9, 0.35, 0.16), new M4().compose(new V3(x0 + A + 0.5, 4.05, z0 + 1.2 + (i + 0.5) * l), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI / 2, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2 - 0.2, 0, 0))), new V3(1, 1, 1)), c, 'latka'); }
    sed(x0 + A + 2.55, z1 - A - 2.35, 5, 4.7); const w = (x1 - 1.2 - x0 - A - 5.1); sed(x1 - 1.2 - w / 2, z1 - A - 2.35, w - 0.05, 4.7); for (const [cx, ww] of [[x1 - 1.2 - w / 2, w], [x0 + A + 2.9, 4.4]]) D.add(oble(ww - 0.15, 1.05, 2.9, 0.35, 0.16), new M4().compose(new V3(cx, 4.05, z1 - A - 0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2 + 0.2, 0, 0)), new V3(1, 1, 1)), c, 'latka');
    for (const [x, z, ry, cc] of [[x0 + 2.9, z0 + 2.9, PI / 2 + 0.25, 0xc89a45], [x0 + 3, z1 - 3.2, PI * 0.78, 0xe6dfcf], [x1 - 3, z1 - 3, PI - 0.2, 0xb5654a]]) D.add(polstar(2.5, 0.95, 2.5), new M4().makeTranslation(x, 3.95, z).multiply(new M4().makeRotationY(ry)).multiply(new M4().makeRotationX(PI / 2 - 0.35)), cc, 'povleceni');
    for (const [x, z] of [[x0 + 0.5, z0 + 0.5], [x0 + 5.8, z0 + 0.5], [x0 + 0.5, z1 - 0.5], [x1 - 0.5, z1 - 0.5], [x1 - 0.5, z1 - 5.9]]) k.c(x, 0.27, z, 0.16, 0.54, 0x8a6238, 'drevo'); void B;
  },
  stolek(D, x0, z0, x1, z1, h) { const k = kus(D), W = 0xa97b4b; k.ob(x0, h - 0.24, z0, x1, h, z1, 0.1, W, 'drevo'); k.b(x0 + 0.5, h - 0.5, z0 + 0.5, x1 - 0.5, h - 0.24, z1 - 0.5, W, 'drevo'); k.ob(x0 + 0.45, 0.62, z0 + 0.45, x1 - 0.45, 0.74, z1 - 0.45, 0.04, W, 'drevo'); for (const x of [x0 + 0.45, x1 - 0.45]) for (const z of [z0 + 0.45, z1 - 0.45]) D.add(new THREE.CylinderGeometry(0.19, 0.12, h - 0.24, 14), new M4().makeTranslation(x, (h - 0.24) / 2, z), W, 'drevo'); k.ob(x0 + 1.2, 0.74, z0 + 1, x0 + 3, 0.84, z0 + 3.4, 0.03, 0x35566e, 'lak'); k.ob(x0 + 1.3, 0.84, z0 + 1.1, x0 + 2.9, 0.95, z0 + 3.2, 0.03, 0xd9d3c3, 'lak'); },
  televize(D, x0, z0, x1, z1, h) { // skříňka a obrazovka otočená na západ
    const k = kus(D), W = 0xa97b4b; k.ob(x0 + 0.1, 0.5, z0, x1, h, z1, 0.06, W, 'drevo'); for (let i = 0; i < 3; i++) { const w = (z1 - z0) / 3; k.ob(x0, 0.62, z0 + i * w + 0.1, x0 + 0.14, h - 0.14, z0 + (i + 1) * w - 0.1, 0.04, i === 1 ? 0x2c2e30 : 0xe6e2d9, 'lak'); if (i !== 1) k.b(x0 - 0.05, h - 0.5, z0 + i * w + 1.4, x0 + 0.02, h - 0.42, z0 + (i + 1) * w - 1.4, 0xb8965a, 'kov'); } for (const z of [z0 + 0.8, z1 - 0.8]) for (const x of [x0 + 0.5, x1 - 0.5]) k.c(x, 0.25, z, 0.13, 0.5, 0x26282b, 'kov');
    k.ob(-2.75, 3.45, 11.3, -2.5, 8.5, 20.7, 0.05, 0x141517, 'plast'); k.b(-2.765, 3.6, 11.42, -2.74, 8.4, 20.58, 0x050608, 'sklo'); for (const z of [13.2, 18.8]) k.ob(-3.3, 3, z - 0.1, -1.9, 3.12, z + 0.1, 0.04, 0x1c1d1f, 'kov'), k.b(-2.66, 3.1, z - 0.06, -2.58, 3.6, z + 0.06, 0x1c1d1f, 'kov');
  },
  kuchyn(D) {
    const k = kus(D), F = 0x7d9084, T = 0xd9d4c8, O = 0xb98d5c, M = 0xb8965a, up = 0xe9e5dc, rada = (a, b, z, osa, sup) => { // dvířka jedné skříňky: osa z = čelo na jih, x = čelo na východ
      const bx = (u0, y0, d0, u1, y1, d1, c, kd, r = 0.03) => (osa === 'z' ? k.ob(u0, y0, z + d0, u1, y1, z + d1, r, c, kd) : k.ob(z + d0, y0, u0, z + d1, y1, u1, r, c, kd)); const m = (a + b) / 2, G = 0.035;
      if (sup) for (let i = 0; i < 3; i++) { const y = 0.55 + i * 1.25; bx(a + G, y, 0, b - G, y + 1.2, 0.12, F, 'lak'); bx(m - 0.7, y + 0.95, 0.12, m + 0.7, y + 1.01, 0.2, M, 'kov'); } else for (const [u, v, q] of [[a, m, m - 0.22], [m, b, m + 0.22]]) { bx(u + G, 0.55, 0, v - G, 4.28, 0.12, F, 'lak'); bx(q - 0.03, 2.9, 0.12, q + 0.03, 4, 0.2, M, 'kov', 0.02); } };
    k.b(-31.4, 0.5, -21.6, -22.7, 4.3, -18.15, 0x9a8a72, 'drevo'); k.b(-18.1, 0.5, -21.6, -13.8, 4.3, -18.15, 0x9a8a72, 'drevo'); k.b(-31.4, 0.5, -18.2, -27.95, 4.3, -0.4, 0x9a8a72, 'drevo'); k.b(-31.4, 0, -21.6, -13.9, 0.5, -18.6, 0x3a3d3f, 'lak'); k.b(-31.4, 0, -18.6, -28.4, 0.5, -0.5, 0x3a3d3f, 'lak');
    rada(-27.8, -22.65, -18.12, 'z'); rada(-18.15, -13.8, -18.12, 'z', true); for (const [a, b, s] of [[-18, -13.6, true], [-13.6, -9.2], [-9.2, -4.8, true], [-4.8, -0.4]]) rada(a, b, -27.92, 'x', s);
    k.ob(-31.5, 4.32, -21.7, -22.6, 4.6, -17.85, 0.05, T, 'kamen'); k.ob(-18.2, 4.32, -21.7, -13.7, 4.6, -17.85, 0.05, T, 'kamen'); for (const [a, b] of [[-17.86, -13.1], [-9.7, -0.3]]) k.ob(-31.5, 4.32, a, -27.65, 4.6, b, 0.05, T, 'kamen'); k.b(-31.5, 4.32, -13.1, -30.6, 4.6, -9.7, T, 'kamen'); k.b(-28.2, 4.32, -13.1, -27.67, 4.6, -9.7, T, 'kamen');
    k.b(-30.6, 3.5, -13.1, -28.2, 3.56, -9.7, 0x9da3a7, 'kov'); for (const [a, b, c, d] of [[-30.62, -13.12, -30.55, -9.68], [-28.25, -13.12, -28.18, -9.68], [-30.6, -13.12, -28.2, -13.05], [-30.6, -9.75, -28.2, -9.68]]) k.b(a, 3.5, b, c, 4.63, d, 0xb9bec2, 'kov'); k.c(-30.95, 5.3, -11.4, 0.09, 1.5, 0xc3c7ca, 'kov'); D.add(new THREE.TorusGeometry(0.55, 0.08, 10, 20, PI), new M4().makeTranslation(-30.4, 6.0, -11.4), 0xc3c7ca, 'kov'); k.c(-29.85, 5.8, -11.4, 0.08, 0.42, 0xc3c7ca, 'kov'); k.c(-30.95, 4.72, -11.4, 0.17, 0.24, 0xc3c7ca, 'kov');
    // trouba a varná deska
    k.ob(-22.58, 0.5, -21.6, -18.22, 4.52, -18.1, 0.05, 0x2a2c2e, 'kov'); k.ob(-22.5, 4.5, -21.5, -18.3, 4.6, -18, 0.03, 0x0c0d0e, 'sklo'); for (const [x, z, r] of [[-21.5, -20.5, 0.62], [-19.3, -20.5, 0.5], [-21.5, -18.95, 0.5], [-19.3, -18.95, 0.62]]) D.add(new THREE.RingGeometry(r - 0.04, r, 32).rotateX(-PI / 2), new M4().makeTranslation(x, 4.606, z), 0x8d9296, 'lak');
    k.ob(-22.4, 1.1, -18.12, -18.4, 3.5, -17.98, 0.05, 0x101214, 'sklo'); k.ob(-22.4, 3.6, -18.12, -18.4, 4.42, -17.98, 0.04, 0x3a3d40, 'kov'); k.c(-20.4, 3.3, -17.78, 0.07, 3.3, 0xc3c7ca, 'kov', 0, 0, PI / 2); for (const x of [-21.8, -21.2, -19.6, -19]) k.c(x, 4, -17.92, 0.17, 0.16, 0xc3c7ca, 'kov', PI / 2); k.b(-20.75, 3.85, -17.985, -20.05, 4.2, -17.96, 0x0a0f12, 'sklo');
    // horní skříňky
    for (const x of [-27, -22.6]) { k.b(x, 8.4, -21.6, x + 4.4, 12, -19.72, O, 'drevo'); for (const q of [0, 1]) k.ob(x + q * 2.2 + 0.03, 8.44, -19.74, x + (q + 1) * 2.2 - 0.03, 11.96, -19.6, 0.03, up, 'lak'); } for (const z of [-18, -13.6, -9.2]) { k.b(-31.4, 8.4, z, -29.52, 12, z + 4.4, O, 'drevo'); for (const q of [0, 1]) k.ob(-29.54, 8.44, z + q * 2.2 + 0.03, -29.4, 11.96, z + (q + 1) * 2.2 - 0.03, 0.03, up, 'lak'); } k.b(-31.4, 8.4, -21.6, -27, 12, -19.72, O, 'drevo'); k.b(-31.4, 8.4, -19.72, -29.52, 12, -18, O, 'drevo'); k.ob(-29.45, 8.44, -19.74, -27.03, 11.96, -19.6, 0.03, up, 'lak');
    // lednice
    k.ob(-13.4, 0.15, -21.6, -8.6, 10, -17.95, 0.12, 0xc9cdcf, 'kov'); k.ob(-13.38, 0.3, -18, -8.62, 6.35, -17.6, 0.1, 0xd3d6d8, 'kov'); k.ob(-13.38, 6.45, -18, -8.62, 9.95, -17.6, 0.1, 0xd3d6d8, 'kov'); for (const [y0, y1] of [[4.2, 6.1], [6.7, 8.2]]) k.ob(-9.3, y0, -17.45, -9.15, y1, -17.3, 0.05, 0x8f959a, 'kov');
  },
  botnik(D, x0, z0, x1, z1, h) { const k = kus(D), W = 0xb98d5c; k.ob(x0, h - 0.2, z0, x1, h, z1, 0.07, W, 'drevo'); k.b(x0 + 0.25, h - 1.1, z0 + 0.25, x1 - 0.25, h - 0.2, z1 - 0.25, 0xe6e2d9, 'lak'); k.ob(x0 + 0.2, h - 1.04, z0 + 0.2, x0 + 0.3, h - 0.26, z1 - 0.2, 0.03, 0xe6e2d9, 'lak'); k.k(x0 + 0.12, h - 0.65, (z0 + z1) / 2, 0.11, 0xb8965a, 'kov'); for (const x of [x0 + 0.35, x1 - 0.35]) for (const z of [z0 + 0.35, z1 - 0.35]) D.add(new THREE.CylinderGeometry(0.16, 0.1, h - 0.2, 12), new M4().makeTranslation(x, (h - 0.2) / 2, z), W, 'drevo'); },
  kytka(D, x0, y0, z0, x1, y1, z1, druh = 0) {
    const k = kus(D), x = (x0 + x1) / 2, z = (z0 + z1) / 2, r = Math.min(x1 - x0, z1 - z0) * 0.34, H = y1 - y0, ph = Math.min(H * 0.38, r * 1.9), c = [0xb5694a, 0xe4ded2, 0x56646b][druh % 3], pr = [[0, 0], [r * 0.72, 0], [r * 0.78, ph * 0.1], [r * 0.97, ph * 0.86], [r * 1.04, ph * 0.87], [r * 1.05, ph], [r * 0.93, ph], [r * 0.9, ph * 0.86]].map(([a, b]) => new THREE.Vector2(a, b));
    D.add(new THREE.LatheGeometry(pr, 28), new M4().makeTranslation(x, y0 + 0.04, z), c, 'omitka'); D.add(new THREE.CircleGeometry(r * 0.92, 24).rotateX(-PI / 2), new M4().makeTranslation(x, y0 + ph * 0.9, z), 0x3d2c20, 'hlina'); D.add(new THREE.CylinderGeometry(r * 1.02, r * 0.9, 0.08, 28), new M4().makeTranslation(x, y0 + 0.04, z), c, 'omitka');
    const n = H > 3.5 ? 26 : 16, rot = new THREE.Euler(), a1 = col(0x3f6b35), a2 = col(0x86a35a);
    for (let i = 0; i < n; i++) { const a = i * 2.399, t = i / n, len = (H - ph) * (1.12 - t * 0.35), lean = 0.12 + t * 0.95, w = Math.min(0.34, len * 0.1) * (0.8 + hash(i, x) * 0.4), g = new THREE.PlaneGeometry(1, 1, 2, 9), p = g.attributes.position, cs = []; for (let j = 0; j < p.count; j++) { const u = p.getX(j) * 2, v = p.getY(j) + 0.5, ang = lean * v * (0.5 + v * 0.9), hh = len * v * Math.cos(ang * 0.8), out = len * v * Math.sin(ang) * 0.8; p.setXYZ(j, u * w * Math.sin(Math.min(1, v * 1.02 + 0.12) * PI * 0.93) ** 0.7, hh, r * 0.12 + out + Math.abs(u) * w * 0.35); cs.push(new THREE.Color().copy(a1).lerp(a2, Math.abs(u) * 0.35 + v * 0.3 + hash(i, 8) * 0.2)); } g.computeVertexNormals(); rot.set(0, a, 0); D.add(g, new M4().makeTranslation(x, y0 + ph * 0.86, z).multiply(new M4().makeRotationY(a)), (j) => cs[j], 'list'); } void k;
  },
  lampa(D, x0, x1, z0, z1, y, on) { const k = kus(D), x = (x0 + x1) / 2, z = (z0 + z1) / 2, r = (x1 - x0) / 2; k.c(x, y - 0.14, z, r * 1.04, 0.28, 0xf1eee6, 'lak'); if (on) k.b(x - 0.25, y - 0.26, -164.9, x + 0.25, y - 0.02, z, 0xf1eee6, 'lak'); },
};
const VZORY = {
  predsin: { pal: [0xe2d5bd, 0x8c3f3a, 0x2f4353, 0xc08a4a], f: (i, j, w, h) => { const e = Math.min(i, j, w - 1 - i, h - 1 - j); if (e < 1) return 1; if (e < 2) return 0; if (e < 6) return (i + j) % 6 < 2 ? 3 : (Math.abs(i - j) % 6 < 2 ? 0 : 2); if (e < 7) return 0; const a = Math.abs(i - w / 2 + 0.5), b = Math.abs(((j - 7) % 20) - 10), d = a + b; return d < 2 ? 0 : d < 5 ? 2 : d < 6 ? 0 : d < 9 ? 3 : d < 10 ? 0 : d > 15 && d < 17 ? 2 : 1; } },
  obyvak: { pal: [0xe9e2d3, 0xc9bda6, 0x6d8087, 0xb9744f], f: (i, j, w, h) => { const e = Math.min(i, j, w - 1 - i, h - 1 - j); if (e < 2) return 2; if (e < 3) return 0; if (e < 4) return 3; const a = (i + 400) % 12, b = (j + 400) % 12, d = Math.abs(a - 6) + Math.abs(b - 6); return d === 6 ? 2 : d < 2 ? 3 : d === 3 ? 1 : 0; } },
  rohoz: { pal: [0x7a5b3a, 0x3a2d22], f: (i, j, w, h) => { const e = Math.min(i, j, w - 1 - i, h - 1 - j); return e === 1 ? 1 : 0; } },
};
// pomocník na jednoduché kusy: kvádr, kvádr s oblými hranami, válec, koule, polštář
function kus(D, mx = null) {
  const at = (x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(1, 1, 1)); return mx ? mx.clone().multiply(m) : m; };
  return {
    b: (x0, y0, z0, x1, y1, z1, c, kd) => D.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c, kd),
    ob: (x0, y0, z0, x1, y1, z1, r, c, kd) => D.add(oble(x1 - x0, y1 - y0, z1 - z0, Math.min(r, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01), 0, r > 0.15 ? 4 : 2, 1), at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c, kd),
    c: (x, y, z, r, h, c, kd, rx, ry, rz) => D.add(new THREE.CylinderGeometry(r, r, h, r > 0.5 ? 40 : 16), at(x, y, z, rx, ry, rz), c, kd),
    k: (x, y, z, r, c, kd) => D.add(new THREE.SphereGeometry(r, r > 0.3 ? 32 : 14, r > 0.3 ? 22 : 10), at(x, y, z), c, kd),
    pol: (x, y, z, w, h, d, r, v, c, kd) => D.add(oble(w, h, d, r, v, 3, 6), at(x, y, z), c, kd),
  };
}
// polštář se zašitými rohy
function polstar(w, h, d) { const n = 18, g = new THREE.BoxGeometry(2, 2, 2, n, 2, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), t = Math.sqrt(Math.max(0, 1 - x ** 4)) * Math.sqrt(Math.max(0, 1 - z ** 4)), pin = 1 - 0.1 * (1 - Math.max(Math.abs(x), Math.abs(z))) * 0 - 0.07 * (1 - Math.min(1, Math.abs(x * z))) * Math.max(Math.abs(x), Math.abs(z)) ** 6; p.setXYZ(i, x * w / 2 * pin, y * (0.08 + 0.92 * t) * h / 2 * (1 + 0.06 * Math.sin(x * 5 + z * 3)), z * d / 2 * pin); } return hladce(g); }

// ---------- spojení s levelem
let stav = null;
export function byt(L) {
  uklid();
  const S = { L, root: null, scene: null, stare: new Set(), zive: new Set(), nove: [], lampy: [], zrcadla: [], vse: null, real: null, klic: '', env: {}, t: 0, rs: [] }; stav = S;
  const sonda = L.raw(new THREE.Group()); S.root = sonda.parent; S.scene = S.root.parent; S.root.remove(sonda); const kids = S.root.children;
  const ukaz = (fn, set) => { const n = kids.length, r = fn(); for (let i = n; i < kids.length; i++) set.add(kids[i]); return r; };
  for (const k of ['roamer', 'seed', 'carrot', 'stomp']) { const f = L[k]; L[k] = (...a) => ukaz(() => f.apply(L, a), S.zive); }
  const sp = L.spinner; L.spinner = (m, ...a) => { S.zive.add(m); return sp(m, ...a); }; const ad = L.autoDoor; L.autoDoor = (d) => { for (const l of d.leaves) S.zive.add(l.mesh); return ad(d); }; const li = L.lift; L.lift = (d) => { for (const q of [d.top, d.bottom]) if (q) S.zive.add(q.d1).add(q.d2); S.zive.add(d.button); return li(d); };
  return {
    stary: (fn) => ukaz(fn, S.stare), zivy: (fn) => ukaz(fn, S.zive), novy: (k, ...a) => { S.nove.push([k, a]); }, lampa: (...a) => S.lampy.push(a), zrcadlo: (...a) => S.zrcadla.push(a),
    hotovo() { S.vse = new Set(kids); if (HD.pbr) svetlo(); S.old = S.scene.onBeforeRender; S.scene.onBeforeRender = (r, _, cam) => krok(S, r, cam); },
  };
}
const DALEKO = 30;   // schované kusy zůstanou v levelu, jen je kamera nevidí
function krok(S, r, cam) {
  if (S.fotim) return; if (S !== stav || S.root.parent !== S.scene) { uklid(); return; }
  R = r; const on = HD.pbr, key = on ? 'real' + qualityName() : 'hracka';
  if (key !== S.klic) { S.klic = key; prepni(S, on); }
  if (!on) return; if (!mapy) svetlo();
  if (++S.t % 20 === 1) tag(S.root);
  svetla(S, r); if (mapy && !S.foceno && S.t > 2) { vyfot(S, r); svetla(S, r); }
  if (mapy && S.ultra && S.ultra.foto && cam && cam.isPerspectiveCamera) podlaha(S, r, cam);
}
function prepni(S, on) {
  for (const o of S.real || []) { o.removeFromParent(); o.geometry.dispose(); } S.real = null; for (const c of S.cub || []) c.rt.dispose(); S.cub = null; if (S.ultra) { for (const q of S.ultra.pryc) q.dispose(); for (const e of S.ultra.env || []) e.dispose(); S.ultra = null; U3.uByR.value = null; U3.uByRy.value = -999; } for (const m of S.mats ? S.mats.values() : []) m.dispose(); S.mats = new Map(); for (const k in tvary) { tvary[k].g.dispose(); delete tvary[k]; }
  vratDrobne(S); for (const o of S.vse) o.traverse((q) => q.layers.set(0)); if (!on) { vypni(S); return; }
  const D = new Celky(), hide = (o) => o.traverse((q) => q.layers.set(DALEKO)); S.root.updateMatrixWorld(true);
  skryjDrobne(S); for (const o of S.stare) hide(o); for (const [k, a] of S.nove) KUSY[k](D, ...a); for (const a of S.lampy) KUSY.lampa(D, ...a);
  for (const o of S.vse) { if (S.stare.has(o) || S.zive.has(o)) continue; const l = []; let all = true; o.traverse((m) => { if (!m.isMesh) return; const t = m.material, i = t.userData && t.userData.hdInfo, kd = i && Z_HDMAT[i.surf]; if (!kd || m.isInstancedMesh || t.transparent || !i.u || kde(...m.getWorldPosition(tv).toArray()) === 'venku') all = false; else l.push([m, t, i, kd]); });
    for (const [m, t, i, kd0] of l) prevezmi(D, m, t, i, kd0); if (l.length && all) hide(o); else for (const [m] of l) m.layers.set(DALEKO); }
  S.real = D.hotovo((room, kind) => { const k = kind + '|' + room; if (!S.mats.has(k)) S.mats.set(k, material(kind)); return S.mats.get(k); }); for (const o of S.real) S.root.add(o);
  for (const [x0, x1, z0, z1, y] of S.lampy) { const m = new THREE.Mesh(new THREE.CylinderGeometry((x1 - x0) / 2, (x1 - x0) / 2 * 0.94, 0.3, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.93, 0.8).multiplyScalar(2.6) })); m.position.set((x0 + x1) / 2, y - 0.4, (z0 + z1) / 2); m.userData = { hdSkip: true, lampa: 1 }; S.root.add(m); S.real.push(m); }
  for (const o of S.plato.length ? OKNA.map(paprsek) : []) { S.root.add(o); S.real.push(o); } zrcadla(S); tag(S.root); if (quality().ultra) ultra(S);
}
// ---------- paprsek slunce z okna: místo na pohledové přímce svítí, když je z něj směrem ke slunci vidět okno
const OKNA = [{ o: [7, 18, 5, 11.5, 27.6], m: [0.4, 0.05, -5.6], M: [31.6, 15.9, 27.5] }, { o: [-28, -16, 3.5, 10.5, 27.6], m: [-31.6, 0.05, -21.6], M: [-0.4, 15.9, 27.5] }];
function paprsek(d) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(d.M[0] - d.m[0], d.M[1] - d.m[1], d.M[2] - d.m[2]), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false, defines: { N: quality().ultra ? 28 : 12 },
    uniforms: { uO: { value: new THREE.Vector4(...d.o) }, uZ: { value: d.o[4] }, uA: { value: new V3(...d.m) }, uB: { value: new V3(...d.M) }, uS: { value: SVETLO.slunce }, uHdMac: shared.uHdMac, uHdTime: shared.uHdTime },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform vec4 uO; uniform float uZ, uHdTime; uniform vec3 uA, uB, uS; uniform sampler2D uHdMac;
      void main() { vec3 c = cameraPosition, d = normalize(vW - c), a = (uA - c) / d, b = (uB - c) / d; float e = min(min(max(a.x, b.x), max(a.y, b.y)), max(a.z, b.z)), s = 0.0, j = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))); if (any(lessThan(c, uA - 0.5)) || any(greaterThan(c, uB + 0.5))) discard;
        for (int i = 0; i < N; i++) { vec3 p = c + d * e * (float(i) + j) / float(N); float t = (uZ - p.z) / uS.z; vec2 q = p.xy + uS.xy * t; vec2 w = smoothstep(vec2(-0.1), vec2(0.5), q - uO.xz) * smoothstep(vec2(-0.1), vec2(0.5), uO.yw - q); s += w.x * w.y * exp(-t * 0.05); }
        float n = texture2D(uHdMac, vec2(vW.x + vW.z * 0.6, vW.y - uHdTime * 0.3) * 0.02).r; gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * s * e / float(N) * 0.0085 * (0.7 + n * 0.6), 1.0);
        #include <colorspace_fragment>
      }` }));
  m.position.set((d.m[0] + d.M[0]) / 2, (d.m[1] + d.M[1]) / 2, (d.m[2] + d.M[2]) / 2); m.renderOrder = 5; m.userData = { hdSkip: true, hdNoMirror: true }; return m;
}
// ---------- zrcadla: jednou vyfocený pokoj, odraz se počítá tak, aby seděl na jeho stěny; Ultra má skutečný odraz i s křečkem
const POKOJE = [[[0, 0, -44], [26, 16, -6]], [[22, -36, -134], [70, -25.6, -104]]];
function zrcadla(S) {
  S.cub = S.zrcadla.map(([, X, z0, z1, y0, y1, dir]) => {
    const P = POKOJE[y0 < 0 ? 1 : 0], rt = new THREE.WebGLCubeRenderTarget(quality().ultra ? 512 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), C = new V3(X + dir * 5, (y0 + y1) / 2 - 1, (z0 + z1) / 2), g = new THREE.PlaneGeometry(z1 - z0, y1 - y0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uT: { value: rt.texture }, uC: { value: C }, uA: { value: new V3(...P[0]) }, uB: { value: new V3(...P[1]) } },
      vertexShader: 'varying vec3 vW, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vW, vN; uniform samplerCube uT; uniform vec3 uC, uA, uB; void main() { vec3 r = reflect(normalize(vW - cameraPosition), normalize(vN)), a = (uA - vW) / r, b = (uB - vW) / r, t = max(a, b); vec3 d = vW + r * min(min(t.x, t.y), t.z) - uC; gl_FragColor = vec4(textureCube(uT, vec3(-d.x, d.yz)).rgb * vec3(0.9, 0.93, 0.92), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.position.set(X, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.y = dir * PI / 2; m.userData = { hdSkip: true, hdNoMirror: true }; S.root.add(m); S.real.push(m); return { rt, C, m };
  }); S.foceno = false;
}
function vyfot(S, r) {
  S.foceno = true; const w = U3.uByK.value.w, rt0 = r.getRenderTarget(), tm = r.toneMapping, t0 = S.sun.target.position.clone(); U3.uByK.value.w = 0; U3.uByRy.value = -999; r.toneMapping = THREE.NoToneMapping; S.fotim = true;
  for (const c of S.cub) c.m.visible = false;
  for (const c of S.cub) { const k = new THREE.CubeCamera(0.3, 220, c.rt); k.position.copy(c.C); namir(S, c.C); k.updateMatrixWorld(); if (!c.planar) k.update(r, S.scene); }
  if (S.ultra && S.ultra.foto) pokoje(S, r); S.sun.target.position.copy(t0); S.sun.target.updateMatrixWorld();
  for (const c of S.cub) c.m.visible = true; S.fotim = false; U3.uByK.value.w = w; r.toneMapping = tm; r.setRenderTarget(rt0);
}
// drobnosti z hdlife.js, které nový nábytek nahradil (ploché deky, polštáře z kvádrů, časopis): zmenší se na nulu, v hračkovém vzhledu se vrátí
const PRYC = [[25.2, 1, 9.3, 31.6, 2.9, 17], [12.5, 1, 21.4, 21.8, 2.9, 27.7], [-31, 3, 8, -23, 5, 23], [20, 0, 12, 23, 0.14, 15.5]];
function skryjDrobne(S) {
  S.drobne = []; S.plato = S.root.children.filter((o) => o.material && o.material.isShaderMaterial && o.material.uniforms.uHdMac && o.geometry.attributes.position.count === 56); for (const o of S.plato) o.layers.set(DALEKO);   // plátkové paprsky nahrazuje paprsek()
  for (const o of S.root.children) if (o.isInstancedMesh && o.userData.hdSkip) schovej(S, o, PRYC);
}
function schovej(S, o, kde) { const m = new M4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const [x, y, z] = m.elements.slice(12, 15); if (kde.some((b) => x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5])) { S.drobne.push([o, i, m.clone()]); o.setMatrixAt(i, NIC); o.instanceMatrix.needsUpdate = true; } } }
const NIC = new M4().makeScale(0, 0, 0);
function vratDrobne(S) { for (const o of S.plato || []) o.layers.set(0); S.plato = null; for (const [o, i, m] of S.drobne || []) { o.setMatrixAt(i, m); o.instanceMatrix.needsUpdate = true; } S.drobne = null; }
// kus postavený původně pro hračkový vzhled: vezme se jeho tvar a barva, povrch bude náš
function prevezmi(D, m, t, i, kd) {
  const u = i.u.uHdTint.value, sat = i.u.uHdQ.value.x, c = new THREE.Color().copy(t.color).lerp(tc.setRGB(u.x, u.y, u.z), u.w), l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722; c.setRGB(l + (c.r - l) * sat, l + (c.g - l) * sat, l + (c.b - l) * sat);
  const b = m.userData.hdBox, p = m.geometry.parameters || {}, box = m.geometry.type === 'BoxGeometry', w = box ? [p.width, p.height, p.depth] : [1, 1, 1], velky = box && m.parent === m.getWorldPosition && false, rovny = box && !m.rotation.x && !m.rotation.y && !m.rotation.z;
  if (kd === 'kov' && i.metalness < 0.3) kd = i.u.uHdQ.value.y < 0.5 ? 'plast' : 'lak'; if (kd === 'omitka' && rovny && w[1] < 0.5 && m.position.y > 8) kd = 'strop'; c.multiplyScalar(ODSTIN[kd] || 1); if (kd === 'parket') c.lerp(tc.set(0xa8713f), 0.5); void velky;
  const zed = rovny && (kd === 'omitka' || kd === 'parket' || kd === 'dlazba' || kd === 'strop'); const g = zed && b ? b.flat : m.geometry; if (zed && (kd === 'dlazba' || kd === 'parket') && w[1] < 3) { D.add(g, m.matrixWorld, c, kd, { svet: true, jen: 'ostatni' }); D.add(g, m.matrixWorld, 0xefece5, 'strop', { svet: true, jen: 'dolu' }); } else D.add(g, m.matrixWorld, c, kd, zed ? { svet: true } : {});
}

// ---------- Ultra (jen počítač): fotografické povrchy, modely, srst plyšáků, odrazy v podlaze a v zrcadlech, odlesky podle skutečného pokoje
// [model, x, y, z, natočení, měřítko, které části vynechat]
const MODELY = [['desk_lamp_arm_01', 1.7, 6, 26, 2.2, 4.4], ['alarm_clock_01', 29, 4, -2.2, -PI / 2, 6.5], ['rubber_duck_toy', 29, 4, 0.6, -2, 3.6], ['book_encyclopedia_set_01', -13.2, 0.75, 15.4, PI / 2, 4.3], ['football', 20.9, 10.5, -4.6, 0.6, 4.2, /deflated/], ['wicker_basket_01', -30.3, 12, -7, 0.5, 4.6], ['tea_set_01', -12.7, 2.2, 13.9, 0.3, 4.6, /plate|small_02|saucer/], ['potted_plant_04', -2.6, 3, 10.75, 0, 5.5], ['ceramic_vase_01', -2.6, 3, 21.3, 0, 4.4], ['potted_plant_02', -11, 10, -19.8, 0.4, 4.4]];
const STREDY = { deti: [16, 5, 11], obyvak: [-15, 5, 5], predsin: [11, 5, -25], chodba: [11, 5, -88], patro: [56, 5, -119], dole: [42, -31, -88], schody: [46, -7, -150] };
const adresa = (f) => new URL('../tex/l1/' + f + '?v=' + (window.__v || 1), import.meta.url).href;
async function ultra(S) {
  const key = S.klic, plati = () => S === stav && S.klic === key, L = new THREE.TextureLoader(), F = {}, pryc = []; S.ultra = { pryc, modely: [] };
  const tex = async (f, barva) => { const t = await L.loadAsync(adresa(f)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; if (barva) t.colorSpace = THREE.SRGBColorSpace; if (plati()) pryc.push(t); else t.dispose(); return t; };
  const povrchy = Promise.all([...new Set(Object.values(FOTO).map((d) => d.f))].map(async (f) => { const [c, n] = await Promise.all([tex(f + '-c.webp', true), tex(f + '-n.webp')]); F[f] = { c, n }; }));
  try { await povrchy; if (plati()) { S.ultra.foto = F; for (const o of S.real) if (o.userData.byt && FOTO[o.userData.byt]) { const k = 'foto|' + o.userData.byt + '|' + o.userData.room; if (!S.mats.has(k)) { const m = material(o.userData.byt, F); S.mats.set(k, m); pryc.push(m.userData.tex); } o.material = S.mats.get(k); } srst(S, F); S.foceno = false; } } catch (e) { /* povrchy zůstanou jako na telefonu */ }
  try {
    const [{ GLTFLoader }, { Reflector }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/objects/Reflector.js')]); if (!plati()) return;
    for (const c of S.cub) { const g = c.m.geometry, q = new Reflector(g, { textureWidth: 1024, textureHeight: 1024, clipBias: 0.01, multisample: 4, color: new THREE.Color().setRGB(0.47, 0.49, 0.485) }); q.position.copy(c.m.position); q.rotation.copy(c.m.rotation); q.userData = { hdSkip: true, hdNoMirror: true }; const f = q.onBeforeRender; q.onBeforeRender = (...a) => { if (S.fotim) return; S.fotim = true; try { f.apply(q, a); } finally { S.fotim = false; } }; S.root.add(q); S.real.push(q); pryc.push(q); c.m.removeFromParent(); c.planar = q; }
    const G = new GLTFLoader(); await Promise.all(MODELY.map(async ([f, x, y, z, ry, k, bez]) => { try {
      const g = (await G.loadAsync(adresa(f + '.glb'))).scene, del = () => g.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); for (const t of Object.values(m.material)) if (t && t.isTexture) { t.dispose(); if (t.image && t.image.close) t.image.close(); } m.material.dispose(); }); if (!plati()) { del(); return; }
      g.traverse((m) => { m.userData.hdSkip = true; if (bez && bez.test(m.name)) m.visible = false; if (m.isMesh) { m.castShadow = m.receiveShadow = true; for (const t of Object.values(m.material)) if (t && t.isTexture) t.anisotropy = 8; } }); g.rotation.y = ry; g.scale.setScalar(k); g.updateMatrixWorld(true); const bb = new THREE.Box3(), c = new V3(); g.traverse((m) => { if (m.isMesh && m.visible) bb.union(new THREE.Box3().setFromObject(m, true)); }); bb.getCenter(c); g.position.set(x - c.x, y - bb.min.y, z - c.z); S.root.add(g); S.ultra.modely.push(g); pryc.push({ dispose() { g.removeFromParent(); del(); } });
    } catch (e) { /* bez toho modelu */ } })); if (plati()) { for (const o of S.root.children) if (o.isInstancedMesh && o.userData.hdSkip) schovej(S, o, [[-12.8, 2.3, 12.8, -12, 3, 13.9]]); S.foceno = false; tag(S.root); }
  } catch (e) { /* zůstanou jednoduchá zrcadla */ }
}
// srst: několik slupek nad povrchem plyšáků, v každé zbudou jen špičky chlupů
function srst(S, F) {
  for (const o of [...S.real]) if (o.userData.byt === 'plys') { const N = 14, m = material('plys', F, N), f = new THREE.InstancedMesh(o.geometry, m, N), e = new M4(); for (let i = 0; i < N; i++) f.setMatrixAt(i, e); f.castShadow = false; f.receiveShadow = true; f.userData = { hdSkip: true, hdNoMirror: true }; f.boundingSphere = o.geometry.boundingSphere.clone(); S.root.add(f); S.real.push(f); S.ultra.pryc.push(m.userData.tex, m, f); }
}
// odlesky: každá místnost se jednou vyfotí a její věci odrážejí ji, ne oblohu
function pokoje(S, r) {
  const P = new THREE.PMREMGenerator(r), c = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }); for (const e of S.ultra.env || []) e.dispose(); S.ultra.env = [];
  for (const room in STREDY) { const k = new THREE.CubeCamera(0.3, 220, c); k.position.set(...STREDY[room]); namir(S, k.position); k.updateMatrixWorld(); k.update(r, S.scene); const e = P.fromCubemap(c.texture); S.ultra.env.push(e); for (const [n, m] of S.mats) if (n.endsWith('|' + room)) { m.envMap = e.texture; m.envMapIntensity = 1; if (!m.defines.BYT_ENV) { m.defines.BYT_ENV = 1; m.needsUpdate = true; } } }
  c.dispose(); P.dispose();
}
// odraz v podlaze: obraz ze zrcadlené kamery, v materiálu podlahy se rozostří podle drsnosti
const vc = new THREE.PerspectiveCamera(), rp = new V3(), rl = new V3(), rn = new V3(0, 1, 0), cp = new THREE.Plane(), c4 = new THREE.Vector4(), q4 = new THREE.Vector4();
function podlaha(S, r, cam) {
  const h = S.sun.target.position.y > -6 ? 0.01 : Math.round(S.sun.target.position.y / 12) * 12 + 0.01; rp.setFromMatrixPosition(cam.matrixWorld); if (rp.y < h + 0.05) { U3.uByRy.value = -999; return; }
  if (!S.ultra.rt) { S.ultra.rt = new THREE.WebGLRenderTarget(1024, 640, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); S.ultra.pryc.push(S.ultra.rt); }
  rl.set(0, 0, -1).transformDirection(cam.matrixWorld).add(rp); rl.y = 2 * h - rl.y; vc.up.set(0, 1, 0).transformDirection(cam.matrixWorld); vc.up.y *= -1; vc.up.negate(); vc.position.set(rp.x, 2 * h - rp.y, rp.z); vc.lookAt(rl); vc.updateMatrixWorld(); vc.matrixWorldInverse.copy(vc.matrixWorld).invert(); vc.near = cam.near; vc.far = cam.far; vc.projectionMatrix.copy(cam.projectionMatrix); vc.projectionMatrix.elements[8] = vc.projectionMatrix.elements[9] = 0;
  U3.uByM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  cp.setFromNormalAndCoplanarPoint(rn, tv.set(0, h, 0)).applyMatrix4(vc.matrixWorldInverse); c4.set(cp.normal.x, cp.normal.y, cp.normal.z, cp.constant); const e = vc.projectionMatrix.elements; q4.set((Math.sign(c4.x) + e[8]) / e[0], (Math.sign(c4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c4.multiplyScalar(2 / c4.dot(q4)); e[2] = c4.x; e[6] = c4.y; e[10] = c4.z + 1; e[14] = c4.w; vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
  const rt0 = r.getRenderTarget(), tm = r.toneMapping, au = r.shadowMap.autoUpdate, skryt = []; if (S.t % 20 === 1 || !S.ultra.bez) { S.ultra.bez = []; S.scene.traverse((o) => { if (o.userData.hdNoMirror) S.ultra.bez.push(o); }); } for (const o of S.ultra.bez) if (o.visible) { o.visible = false; skryt.push(o); }
  U3.uByRy.value = -999; U3.uByR.value = null; S.fotim = true; r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = false; r.setRenderTarget(S.ultra.rt); r.clear(); try { r.render(S.scene, vc); } finally { S.fotim = false; r.toneMapping = tm; r.shadowMap.autoUpdate = au; r.setRenderTarget(rt0); for (const o of skryt) o.visible = true; }
  U3.uByR.value = S.ultra.rt.texture; U3.uByRy.value = h;
}
const namir = (S, p) => { S.sun.shadow.autoUpdate = true; S.sun.position.copy(p).addScaledVector(SVETLO.slunce, 64); S.sun.target.position.copy(p); S.sun.updateMatrixWorld(); S.sun.target.updateMatrixWorld(); };

// je poblíž hráče místo, kam může svítit slunce? Jinde se jeho stíny nepřepočítávají, zůstane poslední obraz
function slunceBlizko(p) { const g = p.y > -0.5 ? SVETLO.A : SVETLO.B, d = mapy[p.y > -0.5 ? 0 : 1].image.data, [nx, ny, nz] = g.n; for (let k = -18; k <= 18; k += 2) for (let i = -18; i <= 18; i += 2) { const x = Math.round(p.x + i - g.o[0]), z = Math.round(p.z + k - g.o[2]); if (x < 0 || z < 0 || x >= nx || z >= nz) continue; for (let j = 0; j < Math.min(ny, 24); j += 2) if (d[(x + nx * (j + 6 * ny * z)) * 4 + 3] > 60 && Math.abs(g.o[1] + j * 1.5 - p.y) < 12) return true; } return false; }

// ---------- světla: slunce oknem, stropní světlo jen jako zdroj stínů, všechno ostatní je v mapě
function svetla(S, r) {
  const ls = S.ls || (S.ls = S.scene.children.filter((o) => o.isDirectionalLight)), sun = ls.find((l) => l !== S.fill && l.castShadow && !l.userData.byt) || S.sun, fill = S.fill || ls.find((l) => l !== sun); S.sun = sun; S.fill = fill; if (!sun || !fill) return;
  if (!S.puv) { const c = sun.shadow.camera; S.puv = { far: c.far, near: c.near }; fill.userData.byt = 1; fill.castShadow = true; const q = quality().ultra ? 2048 : 1024; fill.shadow.mapSize.set(q, q); Object.assign(fill.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 0.1, far: 24 }); fill.shadow.bias = -0.002; fill.shadow.normalBias = 0.05; fill.shadow.camera.updateProjectionMatrix(); }
  const p = sun.target.position, K = U3.uByK.value; fill.shadow.radius = quality().ultra ? 4 : 1;
  const H = p.y > -0.5 ? 15.2 : Math.floor((p.y + 0.3) / 12) * 12 + 10.6, h = clamp(H - p.y, 2.5, 10.5); fill.position.set(p.x + h * 0.12, p.y + h, p.z + h * 0.08); if (!fill.target.parent) S.scene.add(fill.target); fill.target.position.copy(p); fill.shadow.camera.far = h + 6; fill.shadow.camera.updateProjectionMatrix(); U3.uByL.value.set(p.x, p.y, p.z, 13);
  if (mapy) { if (U3.uByA.value !== mapy[0]) { U3.uByA.value = mapy[0]; U3.uByB.value = mapy[1]; } K.x = 1; sun.position.copy(p).addScaledVector(SVETLO.slunce, 64); const c = sun.shadow.camera; if (c.far !== 130) { c.far = 130; c.updateProjectionMatrix(); } sun.intensity = 9; sun.color.setRGB(1, 0.86, 0.66); } else K.x = 0;
  for (const l of [sun, fill, sun.target, fill.target]) l.updateMatrixWorld(true); void r; const U = quality().ultra;
  fill.shadow.autoUpdate = U || !mapy; fill.shadow.needsUpdate = S.t % 2 === 0; if (mapy && S.t % 12 === 1) S.blizko = slunceBlizko(p); sun.shadow.autoUpdate = !mapy || S.blizko !== false;
}
function vypni(S) {
  U3.uByK.value.x = 0; if (S.sun) S.sun.shadow.autoUpdate = S.fill.shadow.autoUpdate = true; if (S.puv) { const c = S.sun.shadow.camera; c.far = S.puv.far; c.near = S.puv.near; c.updateProjectionMatrix(); S.fill.castShadow = false; S.fill.userData.byt = 0; if (S.fill.shadow.map) { S.fill.shadow.map.dispose(); S.fill.shadow.map = null; } S.fill.position.set(-3, 6, -9); S.fill.target.position.set(0, 0, 0); S.fill.target.updateMatrixWorld(); S.fill.target.removeFromParent(); S.puv = null; }
  for (const m of tagged) { delete m.defines.BYT; m.needsUpdate = true; } tagged.clear();
}
function uklid() {
  const S = stav; if (!S) return; stav = null; vypni(S); for (const o of S.real || []) { o.removeFromParent(); o.geometry.dispose(); } for (const c of S.cub || []) c.rt.dispose(); S.cub = null; if (S.ultra) { for (const q of S.ultra.pryc) q.dispose(); for (const e of S.ultra.env || []) e.dispose(); S.ultra = null; U3.uByR.value = null; U3.uByRy.value = -999; } for (const m of S.mats ? S.mats.values() : []) m.dispose(); for (const k in tvary) { tvary[k].g.dispose(); delete tvary[k]; }
  if (S.old) S.scene.onBeforeRender = S.old;
}
// pro výpočet světla a zkoušení z konzole (tools/l1_svetlo.js)
export const debug = { get stav() { return stav; }, U3, DRUH, get mapy() { return mapy; } };
