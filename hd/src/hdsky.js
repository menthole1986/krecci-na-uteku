// Obloha verze HD: rozptyl světla v atmosféře, objemové mraky, erodované kopce na obzoru a světlo z nebe.
import * as THREE from 'three';
import { NOISE, FULL, drawTo } from './hdnoise.js';
import { HD, quality } from './hdset.js';

export const SUN = new THREE.Vector3(-0.47, 0.60, 0.50).normalize();
// uniformy sdílené všemi materiály ve scéně
export const shared = {
  uHdSss: { value: 0 },   // prosvítání světla kůží a srstí
  uHdSun: { value: SUN }, uHdSkyLut: { value: null }, uHdFog: { value: 0 }, uHdTime: { value: 0 }, uHdDim: { value: 1 },
  uHdT0: { value: 0 }, uHdNight: { value: new THREE.Vector3(1, 1, 1) }, uHdDrop: { value: 0 },   // noční nebo kosmické zabarvení nebe a pokles kopců pod obzor
  uHdCloudA: { value: null }, uHdCloudB: { value: null }, uHdCloudMix: { value: new THREE.Vector2(0, 0) },
  // počasí: [mokro, kaluže, déšť, výška země], měřítko kaluží, mlha při zemi [síla, hustota, výška, země], střechy shora
  uHdWet: { value: new THREE.Vector4() }, uHdWetS: { value: 1 }, uHdMist: { value: new THREE.Vector4() }, uHdMac: { value: null }, uHdRoof: { value: null }, uHdRoofP: { value: new THREE.Vector4() },
  // zrcadlový obraz pro hladiny a kaluže [zapnuto, výška hladiny, tolerance] a kroužky od křečka [x, z, čas vzniku, síla]
  uHdMir: { value: null }, uHdMirM: { value: new THREE.Matrix4() }, uHdMirP: { value: new THREE.Vector3() }, uHdRip: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) },
};
// odraz skutečných věcí: barva a krytí; kroužky: sklon hladiny od křečka a od kapek
export const MIR_FN = `
uniform sampler2D uHdMir; uniform mat4 uHdMirM; uniform vec3 uHdMirP; uniform vec4 uHdRip[8]; uniform vec4 uHdWet;
vec4 hdMirror(vec3 w, vec2 d) { if (uHdMirP.x < 0.5 || abs(w.y - uHdMirP.y) > uHdMirP.z) return vec4(0.0); vec4 q = uHdMirM * vec4(w.x, uHdMirP.y, w.z, 1.0); vec2 u = q.xy / q.w * 0.5 + 0.5 + d; vec4 c = texture2D(uHdMir, clamp(u, 0.002, 0.998)); return vec4(c.rgb / max(c.a, 0.001), clamp(c.a, 0.0, 1.0)); }
vec2 hdRings(vec2 p, float T) { vec2 g = vec2(0.0); for (int i = 0; i < 8; i++) { float t = T - uHdRip[i].z; if (t < 0.0 || t > 2.6 || uHdRip[i].w <= 0.0) continue; vec2 q = p - uHdRip[i].xy; float l = length(q), r = t * 2.1; g += q / max(l, 0.02) * sin((l - r) * 11.0) * exp(-abs(l - r) * 4.0) * (1.0 - t / 2.6) * uHdRip[i].w; } return g; }
vec2 hdDrops(vec2 p, float T) { vec2 g = vec2(0.0); for (int k = 0; k < 2; k++) { vec2 s = p * (1.15 + float(k) * 0.6) + float(k) * 7.3, c = floor(s); vec3 h = fract(sin(vec3(dot(c, vec2(12.99, 78.23)), dot(c, vec2(39.35, 11.14)), dot(c, vec2(73.16, 52.24)))) * 43758.55); float t = fract(T * 1.3 + h.z); vec2 q = fract(s) - 0.3 - h.xy * 0.4; float l = length(q); g += q / max(l, 0.01) * sin((l - t * 0.5) * 42.0) * exp(-abs(l - t * 0.5) * 20.0) * (1.0 - t); } return g; }`;
const LUTW = 256, LUTH = 128;

// Jeden průchod atmosférou: Rayleigh (modrá), Mie (opar kolem slunce), ozon. Počítá se jen při startu levelu.
const lutMat = () => new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, vertexShader: FULL, uniforms: { uSun: { value: SUN }, uGrey: { value: 0 } },
  fragmentShader: `precision highp float; varying vec2 vUv; uniform vec3 uSun; uniform float uGrey;
    const float RE = 6360.0, RA = 6460.0; const vec3 BR = vec3(5.8e-3, 13.5e-3, 33.1e-3); const vec3 BO = vec3(0.65e-3, 1.88e-3, 0.085e-3); const float BM = 5.0e-3;
    float exitS(vec3 p, vec3 d, float R) { float b = dot(p, d), c = dot(p, p) - R * R, q = b * b - c; return q < 0.0 ? -1.0 : -b + sqrt(q); }
    vec3 dens(vec3 p) { float h = max(0.0, length(p) - RE); return vec3(exp(-h / 8.0), exp(-h / 1.2), max(0.0, 1.0 - abs(h - 25.0) / 15.0)); }
    vec3 ext(vec3 od) { return exp(-(BR * od.x + BM * 1.1 * od.y + BO * od.z)); }
    void main() {
      float az = vUv.x * 6.2831853, y = vUv.y * 2.0 - 1.0; y = sign(y) * y * y; y = max(y, 0.004);
      vec3 d = vec3(cos(az) * sqrt(1.0 - y * y), y, sin(az) * sqrt(1.0 - y * y)), o = vec3(0.0, RE + 0.25, 0.0);
      float len = exitS(o, d, RA), mu = dot(d, uSun); vec3 od = vec3(0.0), sR = vec3(0.0), sM = vec3(0.0), sX = vec3(0.0); float t0 = 0.0;
      for (int i = 0; i < 28; i++) {
        float u = float(i + 1) / 28.0, t1 = len * u * u, dt = t1 - t0; vec3 p = o + d * (t0 + dt * 0.5), q = dens(p); od += q * dt;
        float ls = exitS(p, uSun, RA) / 8.0; vec3 so = vec3(0.0); for (int j = 0; j < 8; j++) so += dens(p + uSun * ls * (float(j) + 0.5)) * ls;
        vec3 T = ext(od + so); sR += T * q.x * dt; sM += T * q.y * dt; sX += ext(od) * (BR * q.x + BM * q.y) * dt; t0 = t1;
      }
      float pr = 0.0597 * (1.0 + mu * mu), g = 0.78, pm = 0.1194 * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
      vec3 c = 22.0 * (sR * BR * pr + sM * BM * pm) + sX * vec3(0.42, 0.55, 0.78) * 0.5;
      // u obzoru je vzduch plný vícenásobně rozptýleného světla: bělejší a do modra, ne do zelena
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, l * vec3(0.94, 1.0, 1.1), 0.72 * exp(-y * 5.0)); c *= 1.0 + 0.35 * (1.0 - exp(-y * 5.0));
      // zatažená obloha: slunce se rozptýlí do stejnoměrné šedi
      c = mix(c, vec3(0.9, 0.97, 1.07) * (0.62 + 0.3 * y), uGrey);
      gl_FragColor = vec4(c, 1.0);
    }`,
});
// barva nebe ve směru d; stejnou funkci používá kupole, mlha i odlesky na vodě
export const SKY_FN = `
vec3 hdSky(vec3 d) { float y = sign(d.y) * sqrt(abs(d.y)); return texture2D(uHdSkyLut, vec2(atan(d.z, d.x) / 6.2831853, max(0.503, y * 0.5 + 0.5))).rgb; }`;
export const CLOUD_FN = `
vec4 hdCloud(vec3 d) {
  if (d.y < 0.012) return vec4(0.0, 0.0, 0.0, 1.0);
  vec2 uv = vec2(atan(d.z, d.x) / 6.2831853, sqrt(clamp(d.y, 0.0, 1.0)));
  vec4 c = mix(texture2D(uHdCloudA, uv), texture2D(uHdCloudB, uv), uHdCloudMix.x);
  return mix(vec4(0.0, 0.0, 0.0, 1.0), c, uHdCloudMix.y * smoothstep(0.012, 0.075, d.y));
}`;
const SKY_UNI = 'uniform sampler2D uHdSkyLut, uHdCloudA, uHdCloudB; uniform vec2 uHdCloudMix; uniform vec3 uHdSun; uniform float uHdDim, uHdTime; uniform vec3 uHdNight;';

// ---------- 3D šum pro mraky, počítá se jednou v procesoru
let noiseTex = null;
export function cloudNoise() {
  if (noiseTex) return noiseTex;
  const N = 48, data = new Uint8Array(N * N * N * 2);
  const rnd = (() => { let s = 1234567; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const lat = (p) => { const a = new Float32Array(p * p * p); for (let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
  const value = (L, p, x, y, z) => {
    const X = x * p, Y = y * p, Z = z * p, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z);
    const s = (t) => t * t * (3 - 2 * t), u = s(X - i), v = s(Y - j), w = s(Z - k), at = (a, b, c) => L[(a % p) + (b % p) * p + (c % p) * p * p], m = (a, b, t) => a + (b - a) * t;
    return m(m(m(at(i, j, k), at(i + 1, j, k), u), m(at(i, j + 1, k), at(i + 1, j + 1, k), u), v), m(m(at(i, j, k + 1), at(i + 1, j, k + 1), u), m(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), v), w);
  };
  const pts = (p) => { const a = new Float32Array(p * p * p * 3); for (let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
  const wor = (P, p, x, y, z) => {
    const X = x * p, Y = y * p, Z = z * p, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z); let best = 9;
    for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
      const q = (((i + a + p) % p) + ((j + b + p) % p) * p + ((k + c + p) % p) * p * p) * 3;
      const dx = i + a + P[q] - X, dy = j + b + P[q + 1] - Y, dz = k + c + P[q + 2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d;
    }
    return 1 - Math.min(1, Math.sqrt(best));
  };
  const v4 = lat(4), v8 = lat(8), v16 = lat(16), w4 = pts(4), w8 = pts(8), w14 = pts(14);
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N, b = y / N, c = z / N;
    const per = value(v4, 4, a, b, c) * 0.55 + value(v8, 8, a, b, c) * 0.3 + value(v16, 16, a, b, c) * 0.15, wa = wor(w4, 4, a, b, c), wb = wor(w8, 8, a, b, c);
    data[o++] = Math.min(255, 255 * (per * 0.45 + wa * 0.4 + wb * 0.15));
    data[o++] = Math.min(255, 255 * (wb * 0.55 + wor(w14, 14, a, b, c) * 0.45));
  }
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true;
  return (noiseTex = t);
}
const cloudMat = () => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: 'out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  uniforms: { uN: { value: null }, uHdSun: shared.uHdSun, uHdSkyLut: shared.uHdSkyLut, uT: { value: 0 }, uSteps: { value: 32 }, uCover: { value: 0.5 } },
  fragmentShader: `precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 outC;
    uniform sampler3D uN; uniform sampler2D uHdSkyLut; uniform vec3 uHdSun; uniform float uT, uCover; uniform int uSteps;
    #define texture2D texture
    ${SKY_FN}
    const float LO = 1.5, HI = 3.4;
    float dens(vec3 p, bool fine) {
      float h = (p.y - LO) / (HI - LO); if (h < 0.0 || h > 1.0) return 0.0;
      vec3 q = p + vec3(uT * 0.012, 0.0, uT * 0.005);
      float big = texture(uN, vec3(q.xz * 0.05, 0.31).xzy).r;
      float cov = smoothstep(0.47, 0.7, big + (uCover - 0.5) * 0.5);
      float prof = smoothstep(0.0, 0.09, h) * smoothstep(1.0, 0.25, h / max(0.25, cov * 1.25));
      float s = texture(uN, q * vec3(0.21, 0.26, 0.21)).r;
      float d = clamp((s - (1.0 - cov * prof * 0.74)) / 0.3, 0.0, 1.0);
      if (fine && d > 0.0 && d < 0.9) d = clamp(d - (1.0 - texture(uN, q * 1.15 + s * 0.3).g) * 0.62 * (1.0 - d * 0.6), 0.0, 1.0);
      return d;
    }
    float hg(float m, float g) { return 0.0796 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * m, 1.5); }
    void main() {
      float az = vUv.x * 6.2831853, y = max(vUv.y * vUv.y, 0.012), c = sqrt(1.0 - y * y); vec3 d = vec3(cos(az) * c, y, sin(az) * c);
      // zakřivení země: vzdálené mraky klesají k obzoru
      float R = 900.0, b = R * y, t0 = sqrt(b * b + 2.0 * R * LO + LO * LO) - b, t1 = sqrt(b * b + 2.0 * R * HI + HI * HI) - b;
      float dt = (t1 - t0) / float(uSteps), jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float mu = dot(d, uHdSun), ph = mix(hg(mu, 0.72), hg(mu, -0.18), 0.45) * 2.0 + 0.09, T = 1.0; vec3 L = vec3(0.0); float far = 0.0;
      vec3 amb = hdSky(vec3(0.0, 1.0, 0.0)) * 2.6 + vec3(0.2, 0.22, 0.25), sunC = vec3(1.0, 0.94, 0.85) * 17.0;
      for (int i = 0; i < uSteps; i++) {
        float t = t0 + dt * (float(i) + jit); vec3 p = d * t; p.y = LO + (HI - LO) * (t - t0) / (t1 - t0);
        float q = dens(p, true); if (q < 0.004) continue;
        float od = 0.0, l = 0.09; vec3 lp = p; for (int j = 0; j < 5; j++) { lp += uHdSun * l; od += dens(lp, false) * l; l *= 1.75; }
        float be = max(exp(-od * 9.0), 0.32 * exp(-od * 1.9)), pw = 1.0 - exp(-q * 12.0), h = (p.y - LO) / (HI - LO);
        vec3 S = sunC * be * ph * mix(0.55, 1.0, pw) + amb * mix(0.35, 0.95, h);
        float ex = exp(-q * dt * 11.0); L += T * S * (1.0 - ex); far += T * (1.0 - ex) * t; T *= ex; if (T < 0.015) { T = 0.0; break; }
      }
      // dálka: mraky u obzoru přecházejí do barvy nebe
      float A = 1.0 - T; if (A > 0.001) { float hz = 1.0 - exp(-max(0.0, far / A - 4.0) * 0.035); L = mix(L, hdSky(d) * A, hz); }
      outC = vec4(L, T);
    }`,
});

// ---------- erodované kopce na obzoru; stejnou výšku používají i dálky v bonusech
export const hillHeight = (() => {
  const h2 = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10); const a = h2(i, j, s), b = h2(i + 1, j, s), c = h2(i, j + 1, s), d = h2(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const base = (x, y) => { let a = 0.5, s = 0; for (let o = 0; o < 4; o++) { s += a * vn(x, y, o); x = x * 2.03 + 7; y = y * 2.03 + 3; a *= 0.48; } return s; };
  const gully = (x, y, dx, dy, s) => { const i = Math.floor(x), j = Math.floor(y); let c = 0, gx = 0, gy = 0, w = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const px = x - i - a - h2(i + a, j + b, s) * 0.8, py = y - j - b - h2(i + a, j + b, s + 50) * 0.8, q = Math.exp(-(px * px + py * py) * 2.2), ph = (px * dx + py * dy) * 6.2832; c += Math.cos(ph) * q; gx -= Math.sin(ph) * dx * q; gy -= Math.sin(ph) * dy * q; w += q; } return [c / w, gx / w, gy / w]; };
  const height = (x, y) => {
    const e = 0.03, b = base(x, y), sx = (base(x + e, y) - b) / e, sy = (base(x, y + e) - b) / e; let a = 0.5, h = 0, dx = 0, dy = 0, px = x * 2.2, py = y * 2.2;
    for (let o = 0; o < 5; o++) { const gx = sx * 1.6 + dx, gy = sy * 1.6 + dy, r = gully(px, py, -gy * 1.3, gx * 1.3, 90 + o); h += r[0] * a; dx += r[1] * a * 1.4; dy += r[2] * a * 1.4; a *= 0.5; px *= 2; py *= 2; }
    return Math.max(0, b - 0.3) * 1.5 + h * 0.13 * Math.min(1, Math.max(0, b - 0.28) * 3.2);
  };
  return height;
})();
function hillMesh() {
  const SEG = 300, RINGS = 26, pos = [], idx = [], hgt = [], height = hillHeight;
  for (let r = 0; r <= RINGS; r++) for (let s = 0; s <= SEG; s++) {
    // od nejvzdálenějšího prstence k nejbližšímu, aby se kopce správně zakrývaly i bez hloubky
    const k = 1 - r / RINGS, a = (s % SEG) / SEG * Math.PI * 2, R = 150 + k * 110, X = Math.cos(a), Z = Math.sin(a), q = 2.6 + k * 1.9;
    const env = Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.5) , H = height(X * q + 11, Z * q + 5) * env;
    pos.push(X * R, H, Z * R); hgt.push(H);
  }
  for (let r = 0; r < RINGS; r++) for (let s = 0; s < SEG; s++) { const a = r * (SEG + 1) + s, b = a + SEG + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  // normály s výškou v měřítku 60, ať je na nich eroze vidět
  const t = g.clone(), p = t.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 60); t.computeVertexNormals();
  g.setAttribute('normal', t.attributes.normal);
  return g;
}

export class Sky {
  constructor(renderer, macro) {
    this.r = renderer; this.t = 0; this.group = new THREE.Group(); this.group.visible = false;
    this.lut = new THREE.WebGLRenderTarget(LUTW, LUTH, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
    shared.uHdSkyLut.value = this.lut.texture;
    this.lutMat = lutMat(); drawTo(renderer, this.lutMat, this.lut);
    const uni = { uHdSkyLut: shared.uHdSkyLut, uHdCloudA: shared.uHdCloudA, uHdCloudB: shared.uHdCloudB, uHdCloudMix: shared.uHdCloudMix, uHdSun: shared.uHdSun, uHdDim: shared.uHdDim, uHdTime: shared.uHdTime, uHdNight: shared.uHdNight, uHdDrop: shared.uHdDrop };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { ...uni, uDisc: { value: 1 } },
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; ${SKY_UNI} uniform float uDisc; ${SKY_FN} ${CLOUD_FN}
        void main() { vec3 d = normalize(vD); vec3 c = hdSky(d); float m = dot(d, uHdSun); vec4 cl = hdCloud(d);
          c += (vec3(9.0, 7.6, 5.4) * smoothstep(0.99955, 0.99975, m) + vec3(1.0, 0.8, 0.5) * 0.35 * pow(max(m, 0.0), 420.0)) * uDisc;
          c = c * cl.a + cl.rgb; gl_FragColor = vec4(c * uHdDim * uHdNight, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }));
    this.dome.renderOrder = -100; this.dome.frustumCulled = false;
    this.hills = new THREE.Mesh(hillMesh(), new THREE.ShaderMaterial({
      depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: { ...uni, uAmp: { value: 16 }, uBase: { value: -3 }, uRock: { value: 0 }, uSnow: { value: 0 }, uM: { value: macro } },
      vertexShader: `varying vec3 vP, vNn; varying float vH; uniform float uAmp, uBase, uHdDrop; void main() { vH = position.y; vec3 p = position; p.y = p.y * uAmp + uBase - uHdDrop; vP = p; vNn = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec3 vP, vNn; varying float vH; ${SKY_UNI} uniform float uRock, uSnow; uniform sampler2D uM; ${SKY_FN}
        void main() { vec3 n = normalize(vNn); if (n.y < 0.0) n = -n; vec2 q = vP.xz * 0.02; vec4 m = texture2D(uM, q), f = texture2D(uM, q * 5.0);
          n = normalize(n + vec3(f.r - 0.5, 0.0, f.g - 0.5) * 1.3 + vec3(m.a - 0.5, 0.0, m.b - 0.5) * 0.8);
          float rk = smoothstep(0.42, 0.62, vH + (f.r - 0.5) * 0.3 - n.y * 0.12) * uRock, sn = smoothstep(0.62, 0.8, vH + (m.g - 0.5) * 0.25 + n.y * 0.1) * uRock, fo = smoothstep(0.4, 0.55, m.r + (f.g - 0.5) * 0.3);
          vec3 al = mix(vec3(0.17, 0.21, 0.07), vec3(0.045, 0.085, 0.03), fo) * (0.7 + f.b * 0.6); al = mix(al, vec3(0.26, 0.25, 0.24) * (0.6 + f.r * 0.8), rk); al = mix(al, vec3(0.85, 0.9, 0.98), max(sn, uSnow * smoothstep(0.3, 0.75, n.y + (f.r - 0.5) * 0.5) * (1.0 - fo * 0.45)));
          vec3 c = al * (vec3(3.4, 3.0, 2.4) * max(0.0, dot(n, uHdSun)) + vec3(0.5, 0.65, 0.9) * (0.5 + 0.5 * n.y));
          vec3 d = normalize(vP); float hz = exp(-vH * 1.6) * 0.5 + 0.34; hz = mix(hz, 1.0, smoothstep(0.05, 0.0, vH));
          c = mix(c, hdSky(vec3(d.x, max(d.y, 0.02), d.z)), clamp(hz, 0.0, 1.0));
          gl_FragColor = vec4(c * uHdDim * uHdNight, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }));
    this.hills.renderOrder = -99; this.hills.frustumCulled = false;
    this.group.add(this.dome, this.hills);
    this.rts = null; this.noise = null;
  }
  clouds() {
    const [w, h, steps] = quality().cloud;
    if (this.rts && this.rts[0].width === w && !this.stale) return; this.stale = false;
    if (!this.noise) this.noise = cloudNoise();
    if (this.rts) this.rts.forEach((r) => r.dispose());
    this.rts = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }));
    this.cm = this.cm || cloudMat(); this.cm.uniforms.uN.value = this.noise; this.cm.uniforms.uSteps.value = steps;
    this.cm.uniforms.uT.value = this.t; for (let i = 0; i < 2; i++) { this.cm.uniforms.uT.value = this.t + i * 1.0; drawTo(this.r, this.cm, this.rts[i]); }
    this.cur = 0; this.stripe = 0; this.workT = this.t + 2;
    shared.uHdCloudA.value = this.rts[0].texture; shared.uHdCloudB.value = this.rts[1].texture;
  }
  // světlo z nebe pro materiály venku
  environment() {
    if (this.env) return this.env;
    const s = new THREE.Scene(), dm = this.dome.material, du = dm.uniforms; dm.uniforms = {}; const m = dm.clone(); dm.uniforms = du;   // obrázky mraků se kopírovat nedají, použijí se stejné
    m.uniforms = { ...this.dome.material.uniforms, uDisc: { value: 0 }, uHdDim: { value: 1 }, uHdNight: { value: new THREE.Vector3(1, 1, 1) } };
    s.add(new THREE.Mesh(this.dome.geometry, m));
    const ground = new THREE.Mesh(new THREE.CircleGeometry(150, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.21, 0.13) })); ground.position.y = -6; s.add(ground);
    const p = new THREE.PMREMGenerator(this.r); this.envRt = p.fromScene(s, 0.02, 0.1, 400); this.env = this.envRt.texture; p.dispose(); ground.geometry.dispose(); ground.material.dispose(); m.dispose();
    return this.env;
  }
  // jiná denní doba nebo počasí: přepočítá se nebe, mraky i světlo z nebe
  relight(d, grey, cover) {
    const key = [...d, grey, cover].join(); if (key === this.key) return; this.key = key;
    SUN.set(...d).normalize(); this.lutMat.uniforms.uGrey.value = grey; drawTo(this.r, this.lutMat, this.lut); this.stale = true; this.cm = this.cm || cloudMat(); this.cm.uniforms.uCover.value = cover;
    if (this.env) { this.envRt.dispose(); this.env = this.envRt = null; }   // uvolnit celý obraz, samotná textura by v paměti grafiky zůstala
  }
  setLevel(on, hills, rock, snow = 0) {
    this.group.visible = on; this.hills.visible = on && HD.erosion && hills > 0;
    this.hills.material.uniforms.uAmp.value = hills; this.hills.material.uniforms.uRock.value = rock; this.hills.material.uniforms.uSnow.value = snow;
    if (on && HD.clouds) this.clouds();
    if (!shared.uHdCloudA.value) shared.uHdCloudA.value = shared.uHdCloudB.value = this.lut.texture;
    shared.uHdCloudMix.value.y = on && HD.clouds ? 1 : 0;
  }
  // každý snímek se dopočítá jen svislý proužek mraků; hotové panorama se pak pomalu prolne
  update(dt, camera) {
    this.t += dt; this.group.position.copy(camera.position);
    if (!this.group.visible || !HD.clouds || !this.rts) return;
    const n = quality().stripes, rt = this.rts[(this.cur + 2) % 3], w = rt.width, a = Math.floor((w * this.stripe) / n), b = Math.floor((w * (this.stripe + 1)) / n);
    this.cm.uniforms.uT.value = this.workT;
    rt.scissorTest = true; rt.scissor.set(a, 0, b - a, rt.height); drawTo(this.r, this.cm, rt); rt.scissorTest = false;
    this.stripe++;
    shared.uHdCloudMix.value.x = this.stripe / n;
    if (this.stripe >= n) {
      this.cur = (this.cur + 1) % 3; this.stripe = 0; this.workT += 1.0;
      shared.uHdCloudA.value = this.rts[this.cur].texture; shared.uHdCloudB.value = this.rts[(this.cur + 1) % 3].texture; shared.uHdCloudMix.value.x = 0;
    }
  }
}
export { SKY_UNI, NOISE };
