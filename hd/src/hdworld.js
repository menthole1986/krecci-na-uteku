// Příroda verze HD: trsy trávy kolem křečka, listí na stromech a voda s vlnami.
import * as THREE from 'three';
import { HD, quality } from './hdset.js';
import { macroTexture } from './hdnoise.js';
import * as SCAN from './hdscan.js';
import { shared, SKY_FN, CLOUD_FN, SKY_UNI, MIR_FN } from './hdsky.js';

// Lambert nezná světlo z oblohy, takže se tu přidává ručně: shora modré nebe, zdola odraz od země
export const amb = { uHdAmb: { value: 1 } };
const AMB = 'uniform float uHdAmb;';
const AMB_ADD = 'outgoingLight += diffuseColor.rgb * mix(vec3(0.24, 0.23, 0.15), vec3(0.62, 0.78, 1.02), clamp((vec4(normalize(vNormal), 0.0) * viewMatrix).y * 0.5 + 0.55, 0.0, 1.0)) * uHdAmb;';
export const wind = { uWind: { value: 1 }, uHdTime: shared.uHdTime };
const WIND = `uniform float uHdTime, uWind;
vec2 hdWind(vec2 p) { float g = sin(dot(p, vec2(0.11, 0.07)) - uHdTime * 1.5) * 0.5 + 0.5; float a = sin(dot(p, vec2(0.9, 0.55)) - uHdTime * 3.1), b = sin(dot(p, vec2(-0.5, 1.3)) + uHdTime * 2.3); return vec2(0.55 + a * 0.45, 0.25 + b * 0.35) * (0.3 + 0.7 * g * g) * uWind; }`;

// ---------- tráva
// mapa shora: kde je opravdu trávník a ne cesta, dům nebo voda
function lawnMask(root, ground) {
  root.updateMatrixWorld(true);
  const list = []; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, any = false;
  const b = new THREE.Box3();
  for (const o of root.children) {
    if (!o.isMesh || !o.visible || o.isInstancedMesh || (o.userData.hdSkip && !o.userData.hdWater && !o.userData.noGrass)) continue;
    const m = o.material, box = o.geometry.type === 'BoxGeometry';
    if (!box && !o.userData.hdWater && !o.userData.noGrass && o.geometry.type !== 'CylinderGeometry') continue;
    b.setFromObject(o); if (b.min.y > ground + 1.2 || b.max.y < ground - 0.06) continue;
    if (o.userData.hdWater) { const s = o.material.uniforms.uS.value; b.min.x = o.position.x - s.x * 0.97; b.max.x = o.position.x + s.x * 0.97; b.min.z = o.position.z - s.y * 0.97; b.max.z = o.position.z + s.y * 0.97; }
    const lawn = box && m.color && m.color.getHex() === 0x86c97a && b.max.y < ground + 0.3; any = any || lawn;
    list.push([b.min.x, b.min.z, b.max.x, b.max.z, lawn, box, b.max.y]);
    if (!lawn) { x0 = Math.min(x0, b.min.x); z0 = Math.min(z0, b.min.z); x1 = Math.max(x1, b.max.x); z1 = Math.max(z1, b.max.z); }
  }
  if (!any) return null;
  list.sort((p, q) => p[6] - q[6]);   // co leží výš, to platí
  if (x0 > x1) { x0 = z0 = -200; x1 = z1 = 200; }
  x0 -= 60; z0 -= 60; x1 += 60; z1 += 60;
  const W = 2048, c = document.createElement('canvas'), sx = W / (x1 - x0), sz = W / (z1 - z0); c.width = c.height = W;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, W);
  const pad = 0.25;
  for (const [a, d, e, f, lawn, box] of list) {
    const k = lawn ? 0 : pad; g.fillStyle = lawn ? '#fff' : '#000';
    if (box) g.fillRect((a - k - x0) * sx, (d - k - z0) * sz, (e - a + 2 * k) * sx, (f - d + 2 * k) * sz);
    else { g.beginPath(); g.ellipse(((a + e) / 2 - x0) * sx, ((d + f) / 2 - z0) * sz, ((e - a) / 2 + k) * sx, ((f - d) / 2 + k) * sz, 0, 0, 7); g.fill(); }
  }
  const src = g.getImageData(0, 0, W, W).data, data = new Uint8Array(W * W); for (let i = 0; i < data.length; i++) data[i] = src[i * 4];
  const t = new THREE.DataTexture(data, W, W, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { t, rect: new THREE.Vector4(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)) };
}

export const trail = { value: Array.from({ length: 14 }, () => new THREE.Vector3(0, 0, -99)) };   // kudy křeček běžel: [x, z, kdy]
export function makeGrass(renderer, root, ground) {
  const mask = lawnMask(root, ground); if (!mask) return null;
  const n = quality().grass, S = n > 30000 ? 84 : n > 8000 ? 50 : n > 4000 ? 40 : 30, U = !!quality().ultra, blades = U ? 9 : 5;   // v Ultra je víc tenčích stébel
  const pos = [], side = [], idx = []; let sd = 9; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let b = 0; b < blades; b++) {
    const a = rnd() * 6.283, r = 0.05 + rnd() * (U ? 0.42 : 0.2), cx = Math.cos(a * 3) * r, cz = Math.sin(a * 3) * r, dx = Math.cos(a), dz = Math.sin(a), h = 0.65 + rnd() * 0.5, lean = 0.12 + rnd() * 0.3, w = (0.022 + rnd() * 0.014) * (U ? 0.55 : 1), o = pos.length / 3;
    for (const [v, k] of [[0, 1], [0.5, 0.8], [1, 0]]) { for (const s of k ? [-1, 1] : [0]) { pos.push(cx + dx * w * s * k - dz * lean * v * v, h * v, cz + dz * w * s * k + dx * lean * v * v); side.push(v, rnd()); } }
    idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(side, 2)); g.setIndex(idx);
  const nr = new Float32Array(pos.length); for (let i = 1; i < nr.length; i += 3) nr[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  const off = new Float32Array(n * 4); for (let i = 0; i < n; i++) { off[i * 4] = rnd(); off[i * 4 + 1] = rnd(); off[i * 4 + 2] = rnd() * 6.283; off[i * 4 + 3] = rnd(); }
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = n;
  const u = { uTr: trail, uC: { value: new THREE.Vector4(0, 0, S, ground) }, uMask: { value: mask.t }, uRect: { value: mask.rect }, uM: { value: macroTexture(renderer) }, uPl: { value: new THREE.Vector4(0, 0, 0, 1) }, ...wind };
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }); mat.defines = { HD_HARD: 1 };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, u, amb);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aO; attribute vec2 aV; uniform vec4 uC, uRect, uPl; uniform vec3 uTr[14]; uniform sampler2D uMask, uM; varying vec3 vGr; ${WIND}`)
      .replace('#include <begin_vertex>', `
      float hS = uC.z; vec2 gp = aO.xy * hS; gp += floor((uC.xy - gp) / hS + 0.5) * hS;
      float ms = texture2D(uMask, (gp - uRect.xy) * uRect.zw).r, ds = length(gp - uC.xy) / (hS * 0.5); vec4 mc = texture2D(uM, gp * 0.021), m2 = texture2D(uM, gp * 0.0067);
      float hh = step(0.6, ms) * smoothstep(1.0, 0.72, ds) * (0.3 + 0.36 * mc.g + 0.22 * aO.w);
      hh *= 1.0 - 0.75 * smoothstep(0.5, 0.64, m2.r + (mc.g - 0.5) * 0.5);
      float cs = cos(aO.z), sn = sin(aO.z); vec3 lp = position; lp.xz = mat2(cs, -sn, sn, cs) * lp.xz; lp.xz *= 0.75 + hh; float v2 = aV.x * aV.x;
      vec2 wn = hdWind(gp) * v2 * hh * 0.75; vec2 aw = gp + lp.xz - uPl.xy; float pd = length(aw); vec2 bend = aw / max(pd, 0.05) * smoothstep(uPl.w * 1.25, uPl.w * 0.3, pd) * 0.6 * aV.x * step(uPl.z, uC.w + 1.0);
      // tráva za křečkem zůstane chvíli rozhrnutá a pomalu se narovná
      for (int i = 0; i < 14; i++) { float ta = uHdTime - uTr[i].z; if (ta > 7.0) continue; vec2 tv = gp + lp.xz - uTr[i].xy; float tl = length(tv); bend += tv / max(tl, 0.05) * smoothstep(uPl.w * 1.2, uPl.w * 0.2, tl) * 0.5 * aV.x * (1.0 - ta / 7.0); } { float bl = length(bend); bend *= min(bl, 0.75) / max(bl, 0.001); }
      vec3 transformed = vec3(gp.x + lp.x + wn.x + bend.x, uC.w + (lp.y * hh) * (1.0 - length(bend) * 0.9), gp.y + lp.z + wn.y + bend.y);
      if (hh < 0.03) transformed = vec3(0.0, -9999.0, 0.0);
      vec3 gA = mix(vec3(0.085, 0.13, 0.024), vec3(0.2, 0.22, 0.06), smoothstep(0.3, 0.7, mc.r + (m2.g - 0.5) * 0.6)); vGr = gA * mix(0.42, 1.75, aV.x) * (0.8 + aO.w * 0.45); vGr = mix(vGr, vec3(0.3, 0.27, 0.12) * aV.x, step(0.93, aO.w) * 0.7);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGr;' + AMB).replace('#include <color_fragment>', 'diffuseColor.rgb = vGr;').replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <opaque_fragment>', AMB_ADD + '\n#include <opaque_fragment>');
  };
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.userData.hdSkip = true;
  m.userData.follow = (x, z, py, r) => { u.uC.value.x = x; u.uC.value.y = z; u.uPl.value.set(0, 0, py, r); };
  m.userData.player = (x, z, py, r) => { u.uPl.value.set(x, z, py, r); };
  m.userData.mask = mask;
  m.userData.free = () => { mask.t.dispose(); g.dispose(); mat.dispose(); };
  return m;
}

// ---------- listí: koule v korunách stromů a keřích se obalí kartičkami s listy
let leafTex = null;
function leafTexture() {
  if (leafTex) return leafTex;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); let sd = 77; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 74; i++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * S * 0.4, x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r, l = 15 + rnd() * 12, w = l * (0.42 + rnd() * 0.15), v = 105 + (i / 74) * 130 + rnd() * 20;
    g.save(); g.translate(x, y); g.rotate(rnd() * 6.283);
    g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w * 1.5, l, 0); g.quadraticCurveTo(0, w * 1.5, -l, 0); g.fill();
    g.strokeStyle = `rgba(255,255,255,0.35)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore();
  }
  // okraje bez černé, jinak by listy měly tmavý lem
  const d = g.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] < 8) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 150; }
  const t = new THREE.DataTexture(new Uint8Array(d.data.buffer), S, S); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return (leafTex = t);
}
let card = null;
function cardGeo() {
  if (card) return card;
  const p = [], u = [], ix = []; // dvě zkřížené, lehce prohnuté plochy
  for (const a of [0, Math.PI / 2]) { const c = Math.cos(a), s = Math.sin(a), o = p.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x * c, y, x * s); u.push(x * 0.5 + 0.5, y * 0.5 + 0.5); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  card = new THREE.BufferGeometry(); card.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); card.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); card.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(p.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); card.setIndex(ix);
  return card;
}
function leafMaterial() {
  const sc = SCAN.now(), mat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: sc ? sc.leaf : leafTexture(), alphaTest: 0.42, side: THREE.DoubleSide }); mat.defines = { HD_HARD: 1 };
  if (sc) { mat.color.setScalar(3.1); mat.defines.HD_ATLAS = 1; }   // trsy ze skutečného stromu: čtyři v jednom obrázku, střední barva 0,3
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, wind, amb);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aN;\n#ifdef HD_ATLAS\nattribute float aQ;\n#endif\nvarying vec3 vWn; varying float vIn; ${WIND}`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef HD_ATLAS\n vMapUv = (vMapUv * 0.98 + 0.01 + vec2(mod(aQ, 2.0), floor(aQ * 0.5))) * 0.5;\n#endif')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = aN;')
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * aN; vIn = clamp(length(aN), 0.0, 1.0);')
      .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0); mvPosition = instanceMatrix * mvPosition; vec4 hwp = modelMatrix * mvPosition; vec2 lw = hdWind(hwp.xz * 0.35) * (0.16 + 0.1 * position.y); mvPosition.xz += lw; mvPosition.y += lw.x * 0.25; mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHdSun; varying float vIn;' + AMB)
      // v dálce se listy slévají, průhlednost se dorovná, aby koruna neřídla
      .replace('#include <alphatest_fragment>', `\n#ifdef HD_ATLAS\n { vec2 tx = vMapUv * vec2(textureSize(map, 0)); float lod = max(0.0, 0.5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))))); diffuseColor.a *= 1.0 + lod * 0.2; float lg = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(vec3(lg), diffuseColor.rgb, 0.74) * vec3(1.12, 1.04, 1.0); }\n#endif\n#include <alphatest_fragment>`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      // slunce prosvítá listy z druhé strany
      .replace('#include <opaque_fragment>', `vec3 sv = (viewMatrix * vec4(uHdSun, 0.0)).xyz; float tr = pow(max(0.0, dot(normalize(vViewPosition), -sv)), 3.0) * 0.9 + 0.12; outgoingLight += diffuseColor.rgb * vec3(1.15, 1.2, 0.45) * tr * directionalShade * uHdAmb; ${AMB_ADD} outgoingLight *= mix(0.45, 1.0, vIn);\n#include <opaque_fragment>`)
      .replace('void main() {', 'void main() { const float directionalShade = 0.7;');
  };
  return mat;
}
const BLOSSOM = new Set([0xf7a8c8, 0xffc4dc, 0xf48fb8]);
const hsl = {};
export function makeLeaves(root) {
  root.updateMatrixWorld(true);
  const jobs = [], real = !!SCAN.now();
  root.traverse((o) => {
    if (real && o.userData.ofTree) return;
    if (!o.isMesh || o.geometry.type !== 'SphereGeometry' || !o.material.color) return;
    const s = o.scale, r = Math.max(s.x, s.y, s.z); if (r < 0.85 || s.y / r < 0.45) return;
    o.material.color.getHSL(hsl, THREE.SRGBColorSpace); const pink = BLOSSOM.has(o.material.color.getHex());
    if (!pink && !(hsl.h > 0.16 && hsl.h < 0.42 && hsl.s > 0.2 && hsl.l < 0.62)) return;
    jobs.push({ o, r, pink });
  });
  const mat = leafMaterial(), trees = SCAN.buildTrees(root, mat, cardGeo), rocks = SCAN.buildRocks(root);
  const k = quality().leaves, made = [], cores = [], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), V = new THREE.Vector3(), col = new THREE.Color(); let sd = 31; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const fillJob = (list, parent) => {
    let n = 0; for (const j of list) { j.n = Math.round(Math.min(230, 26 + j.r * j.r * 9 + j.r * 12) * k); n += j.n; }
    const g = cardGeo().clone(), im = new THREE.InstancedMesh(g, mat, n), an = new Float32Array(n * 3); let i = 0;
    if (real) { const aq = new Float32Array(n); for (let q = 0; q < n; q++) aq[q] = Math.floor(rnd() * 4); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(aq, 1)); }
    for (const j of list) {
      const s = j.o.scale, inGroup = parent !== root;
      const base = j.pink ? col.set(j.o.material.color).clone().multiplyScalar(0.8) : (j.o.material.color.getHSL(hsl, THREE.SRGBColorSpace), new THREE.Color().setHSL(hsl.h * 0.45 + 0.125, 0.5, Math.min(0.36, hsl.l * 0.72), THREE.SRGBColorSpace));
      for (let q = 0; q < j.n; q++, i++) {
        const y = 1 - (2 * (q + 0.5)) / j.n, a = q * 2.39996 + rnd(), c = Math.sqrt(1 - y * y); V.set(Math.cos(a) * c, y, Math.sin(a) * c);
        const lump = 0.88 + 0.16 * Math.sin(V.x * 5 + j.o.id) * Math.cos(V.z * 5 + V.y * 4), d = lump * (0.82 + rnd() * 0.24);
        P.set(V.x * s.x * d, V.y * s.y * d, V.z * s.z * d); if (!inGroup || j.o.parent !== parent) P.add(j.o.position); else P.add(j.o.position);
        const z = Math.min(1.5, 0.36 + j.r * 0.21) * (0.75 + rnd() * 0.5); E.set(rnd() * 6.283, rnd() * 6.283, rnd() * 6.283); Q.setFromEuler(E); M4.compose(P, Q, new THREE.Vector3(z, z, z)); im.setMatrixAt(i, M4);
        const inn = 0.55 + 0.45 * Math.min(1, Math.max(0, (d - 0.76) / 0.22)) * (0.62 + 0.38 * (V.y * 0.5 + 0.5)); an[i * 3] = V.x * inn; an[i * 3 + 1] = (V.y * 0.85 + 0.25) * inn; an[i * 3 + 2] = V.z * inn;
        im.setColorAt(i, col.copy(base).multiplyScalar(0.72 + rnd() * 0.6).offsetHSL((rnd() - 0.5) * 0.035, 0, 0));
      }
    }
    g.setAttribute('aN', new THREE.InstancedBufferAttribute(an, 3)); im.receiveShadow = true; im.castShadow = quality().leaves >= 1; im.userData.hdSkip = true;
    if (parent === root) im.frustumCulled = false; else im.computeBoundingSphere();
    parent.add(im); made.push(im);
  };
  // stojící stromy se rozdělí do čtverců po 90 jednotkách, ať se nekreslí to, co není vidět
  const cells = new Map();
  for (const j of jobs) { if (j.o.parent === root) { const key = Math.floor(j.o.position.x / 90) + ':' + Math.floor(j.o.position.z / 90); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(j); } else fillJob([j], j.o.parent); }
  for (const l of cells.values()) { fillJob(l, root); const im = made[made.length - 1]; im.computeBoundingSphere(); im.frustumCulled = true; }
  for (const j of jobs) { j.o.userData.hdScale = j.o.scale.clone(); cores.push(j.o); j.o.scale.multiplyScalar(0.8); }
  return { free() { for (const m of made) { m.parent && m.parent.remove(m); m.geometry.dispose(); m.dispose(); } for (const o of cores) o.scale.copy(o.userData.hdScale); if (trees) trees.free(); if (rocks) rocks.free(); mat.dispose(); } };
}

// ---------- voda: součet osmi vln, odraz nebe a mraků, světlejší mělčina u břehu
export function makeWater(rx, rz) {
  const g = new THREE.RingGeometry(0.001, 1, 56, 14).rotateX(-Math.PI / 2);
  // na plnou velikost ji roztáhne až grafika; bez skutečného rozměru by celá voda zmizela, jakmile její střed opustí záběr
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.max(rx, rz) + 0.5);
  const m = new THREE.ShaderMaterial({
    transparent: true, uniforms: { ...shared, uS: { value: new THREE.Vector2(rx, rz) }, uW: wind.uWind }, fog: false,
    vertexShader: `uniform float uHdTime, uW; uniform vec2 uS; varying vec3 vW; varying float vR; varying vec2 vQ;
      void main() { vR = length(position.xz); vec3 p = position; p.xz *= uS; vec4 w = modelMatrix * vec4(p, 1.0); vQ = p.xz; float e = smoothstep(1.0, 0.7, vR);
        w.y += e * uW * (sin(p.x * 1.1 + uHdTime * 1.6) * 0.035 + sin(p.z * 1.6 - uHdTime * 1.9 + p.x * 0.5) * 0.03); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; varying float vR; varying vec2 vQ; ${SKY_UNI} uniform float uW; ${SKY_FN} ${CLOUD_FN} ${MIR_FN}
      void main() {
        vec2 g = vec2(0.0); float a = 0.0, f = 1.3, amp = 0.1; for (int i = 0; i < 8; i++) { a += 2.4; vec2 d = vec2(cos(a), sin(a)); float ph = dot(vQ, d) * f + uHdTime * (1.1 + 0.55 * sqrt(f) * 1.6); g += d * cos(ph) * exp(sin(ph) - 1.0) * amp; f *= 1.42; amp *= 0.93; }
        // kruhy na hladině
        for (int i = 0; i < 3; i++) { float k = float(i), t = uHdTime * 0.35 + k * 0.37, c = floor(t), r = fract(t) * 3.2; vec2 o = (fract(sin(vec2(c * 12.9 + k * 7.1, c * 4.1 + k * 3.7)) * 4375.5) - 0.5) * vec2(7.0, 5.0); vec2 q = vQ - o; float l = length(q); g += q / max(l, 0.01) * sin((l - r) * 14.0) * exp(-abs(l - r) * 5.0) * (1.0 - fract(t)) * 0.22; }
        g *= uW; g += hdRings(vW.xz, uHdTime) * 0.4 + hdDrops(vW.xz, uHdTime) * 0.16 * uHdWet.z; vec3 n = normalize(vec3(-g.x, 1.0, -g.y)), v = normalize(cameraPosition - vW), r = reflect(-v, n); r.y = abs(r.y);
        float fr = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0); vec4 cl = hdCloud(r); vec3 sky = (hdSky(r) * cl.a + cl.rgb) * uHdNight;
        // u břehu se v hladině zrcadlí tráva a kameny
        sky = mix(vec3(0.07, 0.09, 0.035), sky, smoothstep(0.05, 0.3, r.y)); { vec4 mr = hdMirror(vW, g * 0.12); sky = mix(sky, mr.rgb, mr.a); }
        float dep = smoothstep(1.0, 0.35, vR); vec2 bq = vQ * 1.7 + g * 1.4; float peb = 0.7 + 0.3 * sin(bq.x * 5.0 + sin(bq.y * 4.0)) * sin(bq.y * 6.0 + sin(bq.x * 3.0));
        float ca = pow(abs(sin(bq.x * 1.7 + uHdTime * 0.6 + g.x * 5.0) + sin(bq.y * 1.9 - uHdTime * 0.5 + g.y * 5.0)) * 0.5, 5.0);
        vec3 bot = mix(vec3(0.21, 0.17, 0.1) * peb + ca * 0.1, vec3(0.012, 0.05, 0.045), dep * 0.9); vec3 c = mix(bot, sky, fr);
        c += vec3(9.0, 7.6, 5.4) * pow(max(dot(r, uHdSun), 0.0), 600.0) * 1.6; gl_FragColor = vec4(c * uHdDim, smoothstep(1.0, 0.94, vR));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const w = new THREE.Mesh(g, m); w.userData.hdSkip = true; w.userData.hdWater = true; return w;
}
