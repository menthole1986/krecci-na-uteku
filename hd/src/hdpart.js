// Částice: prach ve světle, pyl, okvětní lístky, listí a světlušky kolem kamery; prach, sníh a kapky od tlapek; jiskry při sebrání.
// Všechno počítá grafika, procesor jen zapisuje, kde a kdy částice vznikly.
import * as THREE from 'three';
import { HD, quality } from './hdset.js';
import { shared } from './hdsky.js';

// n: počet, c: barva, s: velikost, v: [vítr x, pád, vítr z], sway: pohupování, t: 0 měkká tečka, 1 lístek, 2 světluška, box: krabice kolem kamery
const DUST = { n: 320, c: [1, 0.9, 0.72], s: 0.032, v: [0.05, -0.04, 0.03], sway: 0.35, t: 0, box: 16, k: 0.9 };
const POLLEN = { n: 420, c: [1, 0.94, 0.76], s: 0.05, v: [0.5, -0.06, 0.25], sway: 0.6, t: 0, box: 26, k: 1.6, out: 1 };
const PETALS = { n: 130, c: [1, 0.55, 0.7], s: 0.17, v: [0.9, 0.85, 0.35], sway: 0.9, t: 1, box: 34, k: 1.1, out: 1 };
const LEAVES = { n: 110, c: [0.85, 0.42, 0.1], s: 0.21, v: [1.2, 1.0, 0.5], sway: 1.1, t: 1, box: 36, k: 1, out: 1 };
const FLIES = { n: 60, c: [1, 0.86, 0.3], s: 0.2, v: [0.1, 0, 0.1], sway: 1.6, t: 2, box: 34, k: 3 };
const AIR = {
  1: [DUST], 2: [POLLEN, PETALS], 4: [POLLEN, PETALS], 5: [{ ...POLLEN, c: [1, 0.78, 0.42] }, LEAVES], 102: [{ ...POLLEN, c: [1, 0.8, 0.45] }], 103: [{ ...DUST, c: [1, 0.8, 0.45], s: 0.035, k: 1.6 }],
  105: [DUST], 106: [DUST], 108: [{ ...POLLEN, n: 320, box: 40, s: 0.06 }], 109: [{ ...DUST, c: [0.7, 0.95, 1], n: 340, s: 0.05, box: 30, v: [0.1, 0.12, 0.06] }], 110: [{ ...DUST, k: 0.5 }],
  111: [{ ...POLLEN, c: [1, 0.78, 0.42] }, FLIES], 113: [DUST], 114: [{ ...FLIES, c: [1, 0.6, 0.25], n: 80 }],
};
const quad = (g) => { g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const SHAPE = `float shape(vec2 q, float t) { if (t > 0.5 && t < 1.5) return smoothstep(1.0, 0.8, length(vec2(q.x, q.y * (1.7 + q.x * 0.5)))); float d = dot(q, q); return t > 1.5 ? exp(-d * 14.0) + exp(-d * 3.5) * 0.35 * (1.0 - d) : exp(-d * 3.5) * smoothstep(1.0, 0.6, d); }`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

function layer(a, ground, sun) {
  const n = Math.round(a.n * quality().parts), g = quad(new THREE.InstancedBufferGeometry()), r = new Float32Array(n * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, defines: { T: a.t.toFixed(1) },
    uniforms: { uHdTime: shared.uHdTime, uHdDim: shared.uHdDim, uHdSun: shared.uHdSun, uC: { value: new THREE.Vector3(...a.c) }, uL: { value: sun }, uP: { value: new THREE.Vector4(a.s, a.sway, a.box, a.k) }, uV: { value: new THREE.Vector3(a.v[0], -a.v[1], a.v[2]) }, uG: { value: ground }, uOut: { value: a.out || 0 } },
    vertexShader: `attribute vec4 aR; uniform float uHdTime, uG, uOut; uniform vec3 uV, uHdSun; uniform vec4 uP; varying vec2 vQ; varying float vA, vF;
      void main() { float B = uP.z, t = uHdTime, ph = aR.w * 6.283; vec3 f = -vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z), o = cameraPosition + f * B * 0.3;
        vec3 w = aR.xyz * B + uV * t * (0.6 + aR.w * 0.8) + vec3(sin(t * (0.5 + aR.x) + ph), sin(t * (0.4 + aR.y * 0.6) + ph * 2.0) * 0.6, cos(t * (0.45 + aR.z) + ph * 3.0)) * uP.y; vec3 p = o + mod(w - o + B * 0.5, B) - B * 0.5;
        vec3 e = p - cameraPosition, q = abs(p - o) / (B * 0.5); float d = length(e); vQ = position.xy; vec3 X = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x), Y = vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y); vF = 1.0;
        if (T > 0.5 && T < 1.5) { float a = t * (1.2 + aR.x * 2.0) + ph, b = t * (0.9 + aR.y) + ph * 2.0; X = vec3(cos(a), sin(b) * 0.5, sin(a)); Y = normalize(cross(X, vec3(sin(b), cos(b), 0.3))); vF = 0.65 + 0.5 * abs(dot(normalize(cross(X, Y)), uHdSun)) + aR.z * 0.2; }
        if (T > 1.5) vF = pow(max(0.0, sin(t * (0.7 + aR.y) + ph)), 3.0);
        if (T < 0.5 && uOut > 0.5) vF = 0.35 + 2.2 * pow(max(0.0, dot(e / d, uHdSun)), 6.0);   // proti slunci se pyl rozzáří
        vA = (1.0 - smoothstep(0.75, 1.0, max(q.x, max(q.y, q.z)))) * smoothstep(0.7, 2.2, d) * smoothstep(0.02, 0.3, p.y - uG); if (T < 0.5) vA *= 0.75;
        p += (X * position.x + Y * position.y) * uP.x * (0.6 + aR.w * 0.8) * (T < 0.5 ? 1.0 + d * 0.03 : 1.0); gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec2 vQ; varying float vA, vF; uniform vec3 uC, uL; uniform vec4 uP; uniform float uHdDim; ${SHAPE} void main() { float a = shape(vQ, T) * vA; if (a < 0.01) discard; vec3 c = uC * uP.w * vF; if (T < 1.5) c *= uL * uHdDim; gl_FragColor = vec4(c, a * (T < 0.5 || T > 1.5 ? min(1.0, vF) : 1.0)); ${END} }` }));
  if (a.t === 2) m.material.blending = THREE.AdditiveBlending; m.frustumCulled = false; m.renderOrder = 21; m.userData.hdSkip = m.userData.hdNoMirror = true; return m;
}

// ---------- krátké obláčky a jiskry; kruhová paměť, nejstarší částice se přepíše
const N = 320; let ev = null, at = 0, col = new THREE.Color();
function events(sun) {
  const g = quad(new THREE.InstancedBufferGeometry()); for (const k of ['aP', 'aV', 'aC']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } const p = g.attributes.aP.array; for (let i = 3; i < p.length; i += 4) p[i] = -99; g.instanceCount = N;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uHdTime: shared.uHdTime, uHdDim: shared.uHdDim, uL: { value: sun } },
    vertexShader: `attribute vec4 aP, aV, aC; uniform float uHdTime; varying vec2 vQ; varying vec3 vC; varying float vA, vS;
      void main() { float t = uHdTime - aP.w, u = t / max(aV.w, 0.01); vS = step(aC.w, 0.0); vC = aC.rgb; vQ = position.xy; vA = u < 0.0 || u > 1.0 ? 0.0 : vS > 0.5 ? 1.0 - u * u : (1.0 - u) * smoothstep(0.0, 0.12, u) * 0.6;
        float dr = vS > 0.5 ? 1.2 : 3.5; vec3 p = aP.xyz + aV.xyz * (1.0 - exp(-dr * t)) / dr; p.y -= (vS > 0.5 ? 4.0 : 0.15) * t * t; float s = abs(aC.w) * (vS > 0.5 ? 1.0 - u * 0.6 : 0.6 + u * 1.7);
        vec4 q = viewMatrix * vec4(p, 1.0); q.xy += position.xy * s; gl_Position = vA <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * q; }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vA, vS; uniform vec3 uL; uniform float uHdDim; ${SHAPE} void main() { float a = shape(vQ, vS > 0.5 ? 2.0 : 0.0) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC * (vS > 0.5 ? vec3(2.2) : uL * uHdDim), min(a * (vS > 0.5 ? 1.6 : 1.0), 1.0)); ${END} }` }));
  m.frustumCulled = false; m.renderOrder = 22; m.userData.hdSkip = m.userData.hdNoMirror = true; return m;
}
const R = () => Math.random() - 0.5;
// size > 0 je obláček prachu, size < 0 svítící jiskra nebo kapka
function emit(n, x, y, z, { c, size, speed, up, life, spread = 0.2 }) {
  if (!ev) return; const { aP, aV, aC } = ev.geometry.attributes; col.set(c); n = Math.max(1, Math.round(n * Math.max(0.5, quality().parts)));
  for (let i = 0; i < n; i++) { const o = at * 4, a = Math.random() * 6.283, s = speed * (0.4 + Math.random() * 0.8); at = (at + 1) % N; aP.array.set([x + R() * spread, y + Math.random() * 0.05, z + R() * spread, shared.uHdTime.value], o); aV.array.set([Math.cos(a) * s, up * (0.4 + Math.random() * 0.8), Math.sin(a) * s, life * (0.7 + Math.random() * 0.6)], o); aC.array.set([col.r, col.g, col.b, size * (0.7 + Math.random() * 0.6)], o); }
  aP.needsUpdate = aV.needsUpdate = aC.needsUpdate = true;
}
export function burst(x, y, z, color, n) { if (!HD.parts || !ev) return false; emit(n * 2, x, y, z, { c: color, size: -0.17, speed: 5, up: 5, life: 0.6 }); return true; }
export const sparkle = (x, y, z) => { if (HD.parts) emit(7, x, y, z, { c: 0xffc94a, size: -0.1, speed: 2.4, up: 3, life: 0.45 }); };
const KIND = { soil: 0x8a6b48, sand: 0xe0c088, snow: 0xf4f8ff, ice: 0xf4f8ff, moon: 0xa9a7a3, grass: 0x9a9a58, dry: 0xb5a78f };
// od tlapek: k je povrch, hard síla dopadu (0 = jen krok)
export function paws(x, y, z, k, hard, s) {
  if (!HD.parts) return;
  if (k === 'water' || k === 'wet') { emit(hard ? 12 : 3, x, y + 0.05, z, { c: 0xbfd6e6, size: -0.045 * s, speed: 1.6 * s + hard, up: 2.2 * s + hard, life: 0.45 }); return; }
  const c = KIND[k]; if (!c) return; const soft = k === 'snow' || k === 'sand' || k === 'moon' || k === 'ice';
  if (hard) emit(soft ? 16 : 10, x, y + 0.05, z, { c, size: 0.3 * s, speed: 5 * s, up: 0.9 * s, life: 0.9, spread: 0.5 * s }); else if (soft || Math.random() < 0.5) emit(soft ? 3 : 1, x, y + 0.04, z, { c, size: 0.11 * s, speed: 0.6 * s, up: 0.7 * s, life: 0.6 });
}
const light = new THREE.Vector3();
export function setLight(c, k) { light.set(c.r, c.g, c.b).multiplyScalar(k); }
export function make(G, ground) { ev = null; if (!HD.parts) return []; const o = (AIR[G.level] || []).map((a) => layer(a, ground, light)); ev = events(light); return [...o, ev]; }
export const drop = () => { ev = null; };
