// Šumy: společné funkce pro shadery a povrchy počítané na grafické kartě při startu (nic se nestahuje).
import * as THREE from 'three';

// Všechno je opakovatelné: šum se po `per` buňkách vrací na začátek, takže povrch nemá švy.
export const NOISE = /* glsl */`
uvec3 hdH(ivec3 q) {
  uvec3 v = uvec3(q) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 hash3(ivec2 c, ivec2 per, int seed) { c = ((c % per) + per) % per; return vec3(hdH(ivec3(c, seed))) / 4294967295.0; }
float vnoise(vec2 p, ivec2 per, int seed) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash3(i, per, seed).x, hash3(i + ivec2(1, 0), per, seed).x, f.x),
             mix(hash3(i + ivec2(0, 1), per, seed).x, hash3(i + ivec2(1, 1), per, seed).x, f.x), f.y);
}
float fbm(vec2 p, ivec2 per, int oct, int seed) {
  float a = 0.5, s = 0.0, n = 0.0;
  for (int i = 0; i < oct; i++) { s += a * vnoise(p, per, seed + i); n += a; p *= 2.0; per *= 2; a *= 0.5; }
  return s / n;
}
// vzdálenost k nejbližšímu a druhému nejbližšímu bodu a číslo buňky
vec3 worley(vec2 p, ivec2 per, int seed) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p); float a = 9.0, b = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 h = hash3(i + ivec2(x, y), per, seed); float d = length(vec2(x, y) + h.xy - f);
    if (d < a) { b = a; a = d; id = h.z; } else if (d < b) b = d;
  }
  return vec3(a, b, id);
}
// Eroze: rýhy po spádu. Každá oktáva kreslí žlábky ve směru, kterým by tekla voda, a ohýbá směr té další.
vec3 gully(vec2 p, vec2 dir, ivec2 per, int seed) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p); vec3 s = vec3(0.0); float wt = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 d = f - vec2(x, y) - hash3(i + ivec2(x, y), per, seed).xy * 0.8;
    float w = exp(-dot(d, d) * 2.2), ph = dot(d, dir) * 6.2832;
    s += vec3(cos(ph), -sin(ph) * dir) * w; wt += w;
  }
  return s / wt;
}
float erode(vec2 p, ivec2 per, vec2 slope, int seed) {
  float a = 0.5, h = 0.0; vec2 d = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 g = slope + d; vec3 e = gully(p, vec2(-g.y, g.x) * 1.4, per, seed + i);
    h += e.x * a; d += e.yz * a * 1.5; a *= 0.5; p *= 2.0; per *= 2;
  }
  return h;
}
vec3 hash3(ivec2 c, int per, int seed) { return hash3(c, ivec2(per), seed); }
float fbm(vec2 p, int per, int oct, int seed) { return fbm(p, ivec2(per), oct, seed); }
vec3 worley(vec2 p, int per, int seed) { return worley(p, ivec2(per), seed); }
float erode(vec2 p, int per, vec2 slope, int seed) { return erode(p, ivec2(per), slope, seed); }
`;

// Povrchy. tile = kolik herních jednotek zabere jedno opakování, bump = síla nerovností.
export const SURF = {
  asphalt: { tile: 7, bump: 0.3, glsl: `
    vec3 w = worley(uv * 140.0, 140, 1); float big = fbm(uv * 5.0, 5, 4, 9);
    float stone = smoothstep(0.62, 0.15, w.x);
    vec2 cu = uv * 3.0 + (vec2(fbm(uv * 9.0, 9, 4, 31), fbm(uv * 9.0, 9, 4, 47)) - 0.5) * 0.9;
    vec3 cr = worley(cu, 3, 77); float crack = smoothstep(0.035, 0.0, cr.y - cr.x) * smoothstep(0.5, 0.62, big);
    h = stone * 0.05 + big * 0.02 - crack * 0.12;
    a = 0.33 + stone * (0.06 + 0.24 * w.z * w.z) + (big - 0.5) * 0.34 - crack * 0.25;
    r = 0.97 - stone * 0.2 + crack * 0.1;` },
  paver: { tile: 4, bump: 0.8, glsl: `
    vec2 g = uv * vec2(4.0, 8.0); float row = floor(g.y); g.x += mod(row, 2.0) * 0.5;
    ivec2 id = ivec2(mod(floor(g.x), 4.0), row); vec2 f = fract(g) - 0.5; vec3 rn = hash3(id, 64, 5);
    vec2 e = (0.5 - abs(f)) * vec2(1.0, 0.5); float wob = (fbm(uv * 60.0, 60, 2, 3) - 0.5) * 0.018;
    float d = min(e.x, e.y) + wob, top = smoothstep(0.012, 0.055, d);
    float gr = fbm(uv * 90.0, 90, 3, 21), st = fbm(uv * 4.0, 4, 4, 12);
    float pit = smoothstep(0.3, 0.05, worley(uv * 70.0, 70, 8).x);
    h = top * 0.11 + gr * 0.02 - pit * 0.018 + (rn.x - 0.5) * 0.02 + top * dot(f, rn.yz - 0.5) * 0.05;
    a = mix(0.17 + gr * 0.14, 0.45 + (rn.x - 0.5) * 0.17 + (gr - 0.5) * 0.22 + (st - 0.5) * 0.22 - pit * 0.1, smoothstep(0.004, 0.03, d));
    r = mix(1.0, 0.8 + gr * 0.12, top);` },
  cobble: { tile: 5, bump: 1.0, glsl: `
    vec2 p = uv * 16.0 + (vec2(fbm(uv * 9.0, 9, 3, 3), fbm(uv * 9.0, 9, 3, 4)) - 0.5) * 0.55; float row = floor(p.y); p.x += mod(row, 2.0) * 0.5;
    ivec2 id = ivec2(mod(floor(p.x), 16.0), mod(row, 16.0)); vec3 w = hash3(id, 64, 6); vec2 q = abs(fract(p) - 0.5) + (w.xy - 0.5) * 0.07; float e = 0.5 - pow(pow(q.x, 5.0) + pow(q.y, 5.0), 0.2), top = smoothstep(0.02, 0.2, e);
    float gr = fbm(uv * 80.0, 80, 3, 21), st = fbm(uv * 4.0, 4, 4, 12);
    h = top * 0.12 + gr * 0.02; a = mix(0.2, 0.44 + (w.z - 0.5) * 0.2 + (gr - 0.5) * 0.25 + (st - 0.5) * 0.25, smoothstep(0.015, 0.07, e));
    r = mix(1.0, 0.68 + gr * 0.2, top);` },
  brick: { tile: 4, bump: 0.75, glsl: `
    vec2 g = uv * vec2(6.0, 16.0); float row = floor(g.y); g.x += mod(row, 2.0) * 0.5;
    ivec2 id = ivec2(mod(floor(g.x), 6.0), row); vec2 f = fract(g) - 0.5; vec3 rn = hash3(id, 64, 15);
    vec2 e = (0.5 - abs(f)) * vec2(0.66, 0.25); float d = min(e.x, e.y) + (fbm(uv * 80.0, 80, 2, 3) - 0.5) * 0.016;
    float top = smoothstep(0.01, 0.03, d), gr = fbm(uv * 100.0, 100, 3, 2), st = fbm(uv * 3.0, 3, 4, 7);
    h = top * 0.05 + gr * 0.018; a = mix(0.62 + gr * 0.12, 0.42 + (rn.x - 0.5) * 0.3 + (gr - 0.5) * 0.28 - step(0.87, rn.y) * 0.13, top) + (st - 0.5) * 0.2;
    r = 0.9 + gr * 0.1;` },
  plaster: { tile: 9, bump: 0.3, glsl: `
    float gr = fbm(uv * 110.0, 110, 3, 2), st = fbm(uv * 3.0, 3, 5, 7), bl = fbm(uv * 14.0, 14, 4, 27);
    float streak = fbm(uv * vec2(24.0, 2.0) + vec2(0.0, st), ivec2(24, 2), 3, 5);
    h = gr * 0.045 + bl * 0.03; a = 0.49 + (gr - 0.5) * 0.13 + (st - 0.5) * 0.17 + (streak - 0.5) * 0.1; r = 0.88 + gr * 0.12;` },
  wall: { tile: 5, bump: 0.16, glsl: `
    float gr = fbm(uv * 120.0, 120, 3, 2), bl = fbm(uv * 26.0, 26, 3, 27); h = gr * 0.03 + bl * 0.02; a = 0.49 + (gr - 0.5) * 0.09 + (bl - 0.5) * 0.05; r = 0.9 + gr * 0.1;` },
  concrete: { tile: 6, bump: 0.45, glsl: `
    float gr = fbm(uv * 80.0, 80, 3, 2), st = fbm(uv * 3.0, 3, 5, 7), pit = smoothstep(0.24, 0.04, worley(uv * 26.0, 26, 8).x);
    h = gr * 0.035 - pit * 0.05; a = 0.47 + (gr - 0.5) * 0.24 + (st - 0.5) * 0.4 - pit * 0.12; r = 0.86 + gr * 0.14;` },
  grass: { tile: 9, bump: 1.0, glsl: `
    float hump = fbm(uv * 4.0, 4, 4, 2), er = erode(uv * 7.0, 7, vec2(hump - 0.5, 0.35) * 2.0, 40), cl = fbm(uv * 11.0, 11, 4, 19);
    float bl = 0.0; for (int i = 0; i < 3; i++) { float an = float(i) * 1.9 + cl * 1.2; vec2 q = uv * 64.0 + vec2(float(i) * 7.3, 0.0);
      vec3 w = worley(q, 64, 50 + i); bl = max(bl, smoothstep(0.55, 0.05, w.x) * (0.4 + 0.6 * w.z)); }
    float soil = smoothstep(0.1, 0.42, er * 0.8 + (0.5 - cl) * 1.1);
    h = hump * 0.3 + bl * 0.1 * (1.0 - soil * 0.7) + er * 0.05;
    a = 0.22 + bl * 0.45 + (cl - 0.5) * 0.4; r = 1.0 - soil * 0.62;` },          // v A je u trávy podíl hlíny
  soil: { tile: 8, bump: 1.0, glsl: `
    float hump = fbm(uv * 3.0, 3, 5, 2), er = erode(uv * 6.0, 6, vec2(hump - 0.5, 0.4) * 2.4, 40), gr = fbm(uv * 60.0, 60, 3, 9);
    vec3 w = worley(uv * 34.0, 34, 8); float peb = smoothstep(0.34, 0.1, w.x) * step(0.7, w.z);
    h = hump * 0.15 + er * 0.09 + peb * 0.06 + gr * 0.04; a = 0.4 + er * 0.12 + (gr - 0.5) * 0.3 + peb * 0.2 + (hump - 0.5) * 0.3; r = 0.97 - peb * 0.2;` },
  wood: { tile: 6, bump: 0.4, glsl: `
    float pl = floor(uv.y * 6.0), f = fract(uv.y * 6.0); vec3 rn = hash3(ivec2(int(pl), 3), 64, 5);
    float x = uv.x + rn.x, seam = min(f, 1.0 - f) / 6.0;
    float bend = fbm(vec2(x * 4.0, uv.y * 12.0), ivec2(4, 12), 3, 61), ring = fbm(vec2(x * 3.0, uv.y * 60.0 + bend * 9.0), ivec2(3, 60), 4, 8), fine = fbm(vec2(x * 12.0, uv.y * 240.0), ivec2(12, 240), 3, 18);
    float cut = min(abs(fract(x) - 0.5), 1.0); float gap = smoothstep(0.004, 0.0, min(seam, cut));
    h = ring * 0.03 + fine * 0.015 - gap * 0.09; a = 0.45 + (ring - 0.5) * 0.62 + (fine - 0.5) * 0.22 + (rn.y - 0.5) * 0.16 - gap * 0.3; r = 0.5 + ring * 0.28 + gap * 0.3;` },
  grain: { tile: 5, bump: 0.35, glsl: `
    float bend = fbm(uv * vec2(3.0, 6.0), ivec2(3, 6), 3, 61), ring = fbm(vec2(uv.x * 3.0, uv.y * 40.0 + bend * 10.0), ivec2(3, 40), 4, 8), fine = fbm(vec2(uv.x * 10.0, uv.y * 200.0), ivec2(10, 200), 3, 18);
    h = ring * 0.03 + fine * 0.015; a = 0.45 + (ring - 0.5) * 0.55 + (fine - 0.5) * 0.24; r = 0.5 + ring * 0.3;` },
  bark: { tile: 4, bump: 1.3, glsl: `
    vec2 q = uv + vec2(fbm(uv * 6.0, 6, 3, 1) - 0.5, 0.0) * 0.12; vec3 w = worley(q * vec2(14.0, 4.0), ivec2(14, 4), 3); float gr = fbm(uv * vec2(60.0, 20.0), ivec2(60, 20), 3, 9);
    float e = smoothstep(0.02, 0.4, w.y - w.x);
    h = e * 0.17 + gr * 0.05; a = 0.18 + e * 0.27 + (gr - 0.5) * 0.3 + (w.z - 0.5) * 0.12; r = 0.95;` },
  tile: { tile: 8, bump: 0.5, glsl: `
    vec2 g = uv * 4.0; vec2 f = fract(g) - 0.5; vec3 rn = hash3(ivec2(floor(g)), 4, 5); vec2 e2 = 0.5 - abs(f); float d = min(e2.x, e2.y) * 2.0;
    float top = smoothstep(0.012, 0.035, d), sp = fbm(uv * 120.0, 120, 2, 3), ve = abs(fbm(uv * 6.0 + rn.xy * 3.0, 6, 5, 11) - 0.5);
    h = top * 0.06 + top * dot(f, rn.xy - 0.5) * 0.012; a = mix(0.3, 0.47 + (rn.x - 0.5) * 0.07 + (sp - 0.5) * 0.08 - smoothstep(0.05, 0.0, ve) * 0.05, top); r = mix(0.95, 0.24 + sp * 0.12, top);` },
  metal: { tile: 6, bump: 0.12, glsl: `
    float br = fbm(vec2(uv.x * 6.0, uv.y * 200.0), ivec2(6, 200), 3, 3), st = fbm(uv * 5.0, 5, 5, 7), sc = smoothstep(0.02, 0.0, abs(fbm(uv * 8.0, 8, 4, 33) - 0.5)) * 0.4;
    h = br * 0.02 + st * 0.04; a = 0.48 + (br - 0.5) * 0.1 + (st - 0.5) * 0.18; r = 0.34 + (st - 0.5) * 0.4 + br * 0.12 + sc * 0.1;` },
  fabric: { tile: 2.2, bump: 0.6, glsl: `
    vec2 g = uv * 44.0; float o = mod(floor(g.x) + floor(g.y), 2.0); vec2 f = fract(g) - 0.5; float th = o > 0.5 ? cos(f.x * 3.1416) : cos(f.y * 3.1416);
    float fz = fbm(uv * 160.0, 160, 2, 5), st = fbm(uv * 3.0, 3, 4, 7);
    h = th * 0.02 + fz * 0.02; a = 0.33 + th * 0.17 + (fz - 0.5) * 0.24 + (st - 0.5) * 0.14; r = 0.97;` },
  leaf: { tile: 3.4, bump: 1.2, glsl: `
    vec3 w = worley(uv * 15.0, 15, 3), w2 = worley(uv * 27.0, 27, 13); float m = max(smoothstep(0.7, 0.1, w.x) * (0.5 + 0.5 * w.z), smoothstep(0.6, 0.1, w2.x) * 0.8 * w2.z), st = fbm(uv * 4.0, 4, 3, 7);
    h = m * 0.16; a = 0.1 + m * 0.5 + (st - 0.5) * 0.25; r = 0.85;` },
  // ---- bonusy: sníh, písek, měsíční prach a skála; žlábky kreslí eroze
  snow: { tile: 11, bump: 0.75, glsl: `
    float hump = fbm(uv * 3.0, 3, 4, 2), er = erode(uv * 5.0, 5, vec2(hump - 0.5, 0.5) * 1.8, 40), gr = fbm(uv * 90.0, 90, 2, 9);
    h = hump * 0.2 + er * 0.09 + gr * 0.02; a = 0.475 + er * 0.03 + (gr - 0.5) * 0.06 + (hump - 0.5) * 0.06; r = 0.8 + gr * 0.2;` },
  sand: { tile: 10, bump: 1.0, glsl: `
    float w1 = fbm(uv * 4.0, 4, 3, 5), rp = sin((uv.y * 15.0 + (w1 - 0.5) * 3.2) * 6.2832), er = erode(uv * 5.0, 5, vec2(w1 - 0.5, 0.4) * 2.2, 40), gr = fbm(uv * 110.0, 110, 2, 9); vec3 w = worley(uv * 30.0, 30, 8); float peb = smoothstep(0.24, 0.08, w.x) * step(0.86, w.z);
    h = rp * 0.035 + er * 0.07 + gr * 0.03 + peb * 0.05; a = 0.465 + rp * 0.03 + er * 0.06 + (gr - 0.5) * 0.24 - peb * 0.14; r = 0.95 - peb * 0.3;` },
  moon: { tile: 16, bump: 1.1, glsl: `
    float hump = fbm(uv * 4.0, 4, 4, 2), er = erode(uv * 6.0, 6, vec2(hump - 0.5, 0.3) * 2.4, 40), gr = fbm(uv * 100.0, 100, 3, 9), cr = 0.0;
    for (int i = 0; i < 2; i++) { float n = i == 0 ? 7.0 : 19.0; vec3 w = worley(uv * n, int(n), 60 + i); float q = w.x / (0.16 + 0.26 * w.z); cr += (smoothstep(1.35, 1.0, q) * smoothstep(0.7, 1.0, q) * 0.5 - smoothstep(1.0, 0.2, q)) / (1.0 + float(i) * 1.6); }
    h = hump * 0.25 + er * 0.09 + cr * 0.2 + gr * 0.04; a = 0.46 + er * 0.08 + cr * 0.07 + (gr - 0.5) * 0.2; r = 0.96;` },
  rock: { tile: 7, bump: 1.2, glsl: `
    float hump = fbm(uv * 3.0, 3, 5, 2), er = erode(uv * 5.0, 5, vec2(hump - 0.5, 0.6) * 2.8, 40), gr = fbm(uv * 70.0, 70, 3, 9); vec3 w = worley(uv * 6.0 + (hump - 0.5) * 0.0, 6, 33); float ck = smoothstep(0.05, 0.0, w.y - w.x);
    h = hump * 0.25 + er * 0.14 + gr * 0.04 - ck * 0.08; a = 0.46 + er * 0.16 + (gr - 0.5) * 0.3 - ck * 0.16; r = 0.9 + gr * 0.1;` },
};

let quad = null, qScene = null, qCam = null;
export function drawTo(renderer, material, target) {
  if (!quad) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    quad = new THREE.Mesh(g); quad.frustumCulled = false;
    qScene = new THREE.Scene(); qScene.add(quad); qCam = new THREE.Camera();
  }
  quad.material = material;
  const old = renderer.getRenderTarget(), ac = renderer.autoClear;
  renderer.autoClear = false;
  renderer.setRenderTarget(target); renderer.render(qScene, qCam); renderer.setRenderTarget(old);
  renderer.autoClear = ac;
}
export const FULL = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const cache = new Map();
// grafika se ztratila a obnovila: vypočítané povrchy jsou pryč, při dalším použití vzniknou znovu
export function forget() { cache.clear(); macro = null; }
export function surfTexture(renderer, name, size) {
  const key = name + size;
  if (cache.has(key)) return cache.get(key);
  const s = SURF[name];
  const rt = new THREE.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: FULL,
    uniforms: { uPx: { value: 1 / size }, uTile: { value: s.tile } },
    fragmentShader: `precision highp float; precision highp int; varying vec2 vUv; uniform float uPx, uTile;
      ${NOISE}
      void surf(vec2 uv, out float h, out float a, out float r) { ${s.glsl} }
      void main() {
        float h, a, r, hx, hy, t1, t2; surf(vUv, h, a, r); surf(vUv + vec2(uPx, 0.0), hx, t1, t2); surf(vUv + vec2(0.0, uPx), hy, t1, t2);
        vec2 d = vec2(h - hx, h - hy) / (uPx * uTile);
        vec3 n = normalize(vec3(d, 1.0));
        gl_FragColor = vec4(n.xy * 0.5 + 0.5, clamp(a, 0.0, 1.0), clamp(r, 0.0, 1.0));
      }`,
  });
  drawTo(renderer, mat, rt); mat.dispose();
  cache.set(key, rt.texture);
  return rt.texture;
}
// velký měkký šum na skvrny a nepravidelnosti: R, G, B, A jsou čtyři různé fbm
let macro = null;
export function macroTexture(renderer) {
  if (macro) return macro;
  const rt = new THREE.WebGLRenderTarget(256, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false });
  const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: FULL, fragmentShader: `precision highp float; precision highp int; varying vec2 vUv; ${NOISE}
    void main() { gl_FragColor = vec4(fbm(vUv * 4.0, 4, 6, 1), fbm(vUv * 8.0, 8, 5, 20), fbm(vUv * 16.0, 16, 4, 40), erode(vUv * 5.0, 5, vec2(fbm(vUv * 3.0, 3, 3, 3) - 0.5, 0.4) * 2.0, 60) * 0.5 + 0.5); }` });
  drawTo(renderer, mat, rt); mat.dispose();
  return (macro = rt.texture);
}
