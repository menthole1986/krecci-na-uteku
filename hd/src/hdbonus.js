// Efekty HD pro bonusy: nebe podle bonusu, okna s výhledem, hladiny, objemové mraky, světlo pod vodou, Země z vesmíru.
import * as THREE from 'three';
import { HD, quality } from './hdset.js';
import { NOISE } from './hdnoise.js';
import { shared, SKY_FN, CLOUD_FN, SKY_UNI, MIR_FN, cloudNoise, hillHeight } from './hdsky.js';

export { shared, hillHeight };
export const macro = { value: null }, windOn = { value: 1 };
const T3 = (r, g, b) => new THREE.Vector3(r, g, b);

// hills: výška kopců, rock: skály a sníh nahoře, snow: zasněžené celé, sky: nebe i v levelu bez oblohy, tint: noční zabarvení,
// grade: barevné ladění [červená, zelená, modrá, sytost]
export const LOOK = {
  101: { hills: 34, rock: 1, grade: [1.03, 1, 0.96, 1.04] },
  102: { hills: 24, rock: 0.35, grade: [1.03, 1.01, 0.95, 1.06] },
  103: { grade: [1.06, 0.99, 0.92, 1.08] },
  104: { hills: 34, rock: 0.7, snow: 1, grade: [0.97, 1, 1.05, 1.04] },
  105: { grade: [1.03, 1, 0.96, 1.05] },
  106: { grade: [1.03, 1, 0.96, 1.06] },
  107: { hills: 40, rock: 1, snow: 1, grade: [0.98, 1, 1.04, 1.06] },
  108: { hills: 34, rock: 0.8, grade: [1.03, 1.01, 0.95, 1.05] },
  109: { grade: [0.94, 1.02, 1.05, 1.1] },
  110: { grade: [0.98, 0.98, 1.08, 1.06] },
  111: { hills: 30, rock: 0.5, grade: [1.04, 1.01, 0.95, 1.08] },
  112: { sky: true, hills: 24, rock: 0.5, grade: [1, 1, 1.03, 1.05] },
  113: { sky: true, hills: 34, rock: 1, snow: 0.6, tint: [0.1, 0.05, 0.2], grade: [1.03, 0.97, 1.08, 1.1] },
  114: { sky: true, hills: 20, rock: 0.3, tint: [0.045, 0.06, 0.13], grade: [1.03, 0.98, 1.07, 1.08] },
};
// zabarvení nebe (1 = den) a o kolik jsou kopce níž; bonus s raketou je mění podle výšky
export function heaven(r, g, b, drop = 0, haze = 1) { shared.uHdNight.value.set(r, g, b); shared.uHdDrop.value = drop; if (HD.sky) shared.uHdFog.value = haze; }

// ---------- okno: nebe, mraky, hvězdy a erodované kopce, které se posouvají podle pohledu
// art: průhledný obrázek domů před kopci
export function skyWindow({ night = 0, yaw = 2.2, hills = 1, snow = 0, art = null, moon = true, asp = 1.3 } = {}) {
  const m = new THREE.ShaderMaterial({
    fog: false, uniforms: { ...shared, uM: macro, uNight: { value: night }, uYaw: { value: yaw }, uHill: { value: HD.erosion ? hills : 0 }, uSnow: { value: snow }, uArt: { value: art }, uArtOn: { value: art ? 1 : 0 }, uMoon: { value: moon ? 1 : 0 }, uAsp: { value: asp } },
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; precision highp int; varying vec2 vU; varying vec3 vW; ${SKY_UNI} uniform sampler2D uM, uArt; uniform float uNight, uYaw, uHill, uSnow, uArtOn, uMoon, uAsp; ${SKY_FN} ${CLOUD_FN} ${NOISE}
      float ridge(float x, float j) { return texture2D(uM, vec2(x * 0.13, 0.11 + j * 0.29)).r * 0.75 + texture2D(uM, vec2(x * 0.61, 0.67 + j * 0.13)).g * 0.25; }
      void main() {
        vec3 v = normalize(vW - cameraPosition); float az = uYaw + (vU.x - 0.5) * 1.25 + (v.x + v.z) * 0.3 + (vW.x + vW.z) * 0.006, el = (vU.y - 0.2) * 0.72 + v.y * 0.12;
        vec3 d = normalize(vec3(cos(az), max(el, 0.02), sin(az))); vec4 cl = hdCloud(d); vec3 tint = mix(vec3(1.0), vec3(0.05, 0.075, 0.17), uNight), s = hdSky(d);
        if (uNight > 0.01) { vec2 q = vec2(az, el) * 46.0, c = floor(q); vec3 h = hash3(ivec2(c) + 64, 512, 7); float st = smoothstep(0.13 * h.z + 0.02, 0.0, length(fract(q) - 0.2 - h.xy * 0.6)) * step(0.62, h.z) * (0.7 + 0.3 * sin(uHdTime * 2.0 + h.x * 40.0)); s += vec3(16.0, 17.0, 19.0) * st;
          vec2 mp = (vU - vec2(0.73, 0.72)) * vec2(0.95 * uAsp, 0.95); float ml = length(mp); s += uMoon * (vec3(34.0, 30.0, 17.0) * smoothstep(0.075, 0.068, ml) * (0.75 + 0.35 * texture2D(uM, mp * 2.2 + 0.3).r) + vec3(9.0, 8.5, 6.0) * exp(-ml * 9.0)) * uNight; }
        vec3 c = (s * cl.a + cl.rgb) * tint;
        for (int i = 0; i < 3; i++) { float j = float(i), x = az * (1.3 + j * 0.5) + j * 3.7, H = (0.34 - j * 0.085) * (0.35 + ridge(x, j) * 1.15) * uHill; if (uHill < 0.01 || el > H) continue;
          // žlábky, kterými by po svahu tekla voda
          float u = clamp((H - el) / 0.3, 0.0, 1.0), sl = (ridge(x + 0.05, j) - ridge(x - 0.05, j)) * 9.0, e = erode(vec2(x * 3.0, u * 4.0), 64, vec2(sl, 1.1) * 1.3, 40 + i), f = texture2D(uM, vec2(x * 0.5, u * 0.6)).b;
          vec3 al = mix(vec3(0.10, 0.15, 0.05), vec3(0.04, 0.08, 0.03), smoothstep(0.4, 0.6, f)); al = mix(al, vec3(0.3, 0.29, 0.27), smoothstep(0.55, 0.1, u) * 0.6 * smoothstep(-0.1, 0.4, e)); al = mix(al, vec3(0.8, 0.86, 0.95), max(uSnow * (0.55 + 0.45 * smoothstep(-0.4, 0.2, e)), smoothstep(0.24, 0.05, u) * (1.0 - j * 0.35) * smoothstep(-0.35, 0.15, e)));
          c = mix(al * (1.5 + sl * 0.5 + e * 1.3), hdSky(vec3(d.x, 0.04, d.z)), 0.52 - j * 0.16) * tint; }
        vec4 a = texture2D(uArt, vU); if (uArtOn > 0.5) c = mix(c, a.rgb * mix(1.0, 1.15, uNight), a.a);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  return m;
}

// ---------- hladina v libovolném tvaru. Kreslí se podle polohy ve světě, takže navazuje i mezi kusy.
// lamp: kolik z odrazu je místnost nebo lampy a kolik nebe
// deep: barva v hloubce, k: hustota vln, amp: síla, flow: proud, room: barva místnosti, která se v ní odráží (jinak nebe)
export function liquid({ deep = 0x0c3a3a, k = 1, amp = 1, flow = [0, 0], room = null, clear = 1, side = THREE.FrontSide, drip = 0, lamp = 1 } = {}) {
  const c = new THREE.Color(deep), r = new THREE.Color(room === null ? 0 : room);
  const m = new THREE.ShaderMaterial({
    side, transparent: clear < 1, depthWrite: clear >= 1, fog: false, uniforms: { ...shared, uW: windOn, uC: { value: T3(c.r, c.g, c.b) }, uR: { value: T3(r.r, r.g, r.b) }, uP: { value: new THREE.Vector4(k, amp, room === null ? 0 : lamp, clear) }, uF: { value: new THREE.Vector2(...flow) }, uD: { value: new THREE.Vector4(0, 0, drip, 0) } },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; varying vec3 vW; ${SKY_UNI} uniform float uW, uHdFog; uniform vec3 uC, uR; uniform vec4 uP, uD; uniform vec2 uF; ${SKY_FN} ${CLOUD_FN} ${MIR_FN}
      void main() {
        vec3 V = cameraPosition - vW; float dist = length(V); vec3 v = V / dist; vec2 p = vW.xz * uP.x - uF * uHdTime, g = vec2(0.0); float a = 0.0, f = 1.3, am = 0.1 * uP.y, px = dist * uP.x * 0.0035;
        // drobné vlny v dálce zeslábnou, jinak by hladina blikala
        for (int i = 0; i < 8; i++) { a += 2.4; vec2 d = vec2(cos(a), sin(a)); float ph = dot(p, d) * f + uHdTime * (1.1 + 0.88 * sqrt(f)); g += d * cos(ph) * exp(sin(ph) - 1.0) * am * smoothstep(1.6, 0.3, px * f); f *= 1.42; am *= 0.93; }
        if (uD.z > 0.0) { vec2 q = vW.xz - uD.xy; float l = length(q), t = fract(uHdTime * 0.55) * 1.8; g += q / max(l, 0.01) * sin((l - t * 2.2) * 9.0 / uD.z) * exp(-abs(l - t * 2.2) * 3.0) * max(0.0, 1.0 - t) * 0.5; }
        g *= uW; g += (hdRings(vW.xz, uHdTime) * 0.4 + hdDrops(vW.xz, uHdTime) * 0.16 * uHdWet.z) * exp(-dist * 0.04); vec3 n = normalize(vec3(-g.x, 1.0, -g.y)), r = reflect(-v, n); r.y = abs(r.y); float fr = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec4 cl = hdCloud(r); vec3 sky = mix((hdSky(r) * cl.a + cl.rgb) * uHdNight, uR * (0.5 + 0.9 * r.y), uP.z); { vec4 mr = hdMirror(vW, g * 0.12); sky = mix(sky, mr.rgb, mr.a); }
        float foam = pow(max(0.0, abs(sin(p.x * 1.1 + g.x * 6.0 + uHdTime * 0.5) + sin(p.y * 1.3 - uHdTime * 0.4 + g.y * 6.0)) * 0.5), 5.0);
        vec3 c = mix(uC * (0.8 + foam * 0.55 + (g.x + g.y) * 0.5) * mix(uHdNight * 0.8 + 0.2, vec3(1.0), uP.z), sky, fr);
        c += mix(vec3(9.0, 7.6, 5.4) * uHdNight, uR * 2.0, uP.z) * pow(max(dot(r, mix(uHdSun, normalize(vec3(0.2, 1.0, 0.3)), uP.z)), 0.0), mix(500.0, 90.0, uP.z)) * 1.4;
        float hz = (1.0 - exp(-max(0.0, dist - 12.0) * 0.0017)) * 0.62 * uHdFog * (1.0 - uP.z); c = mix(c, hdSky(normalize(vec3(-v.x, 0.015, -v.z))) * uHdNight, hz);
        gl_FragColor = vec4(c * uHdDim, mix(1.0, clamp(uP.w + fr, 0.0, 1.0), step(uP.w, 0.999)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); m.userData.liquid = true;
  return m;
}
// miska s vodou: kroužky od kapky uprostřed
export function bowl(L, x, y, z, r, color, { deep = 0x2f86a8, room = 0xbfd0da, h = r * 0.45, drip = 1 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, side: THREE.DoubleSide }), V = (a, b) => new THREE.Vector2(a, b);
  const b = new THREE.Mesh(new THREE.LatheGeometry([V(0, 0.02), V(r * 1.12, 0), V(r * 1.02, h * 0.95), V(r * 0.97, h), V(r * 0.9, h * 0.9), V(r * 0.78, h * 0.15), V(0, h * 0.1)], 36), mat); b.userData.hdSkip = true; L.put(b, x, y, z);
  const w = new THREE.Mesh(new THREE.CircleGeometry(r * 0.89, 36).rotateX(-Math.PI / 2), HD.waves ? liquid({ deep, room, k: 3 / r, amp: 0.5, drip: drip ? r * 0.4 : 0 }) : new THREE.MeshStandardMaterial({ color: deep, roughness: 0.1 })); w.userData.hdSkip = true;
  if (HD.waves) w.material.uniforms.uD.value.set(x, z, drip ? r * 0.4 : 0, 0); return L.put(w, x, y + h * 0.8, z, false);
}

// ---------- hladina viděná zespodu: nad hlavou kruh nebe s mraky, dál od něj zrcadlo
export const underSurface = () => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, fog: false, uniforms: { ...shared, uW: windOn },
  vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `precision highp float; varying vec3 vW; ${SKY_UNI} uniform float uW; ${SKY_FN} ${CLOUD_FN}
    void main() {
      vec3 v = normalize(vW - cameraPosition); vec2 p = vW.xz * 0.34, g = vec2(0.0); float a = 0.0, f = 1.0, am = 0.13; for (int i = 0; i < 8; i++) { a += 2.4; vec2 d = vec2(cos(a), sin(a)); float ph = dot(p, d) * f + uHdTime * (0.9 + 0.8 * sqrt(f)); g += d * cos(ph) * exp(sin(ph) - 1.0) * am; f *= 1.45; am *= 0.9; }
      g *= uW; vec3 n = normalize(vec3(g.x, -1.0, g.y)), r = refract(v, n, 1.33), deep = vec3(0.016, 0.17, 0.25) * (1.0 + (g.x + g.y) * 2.4); float w = clamp(1.0 - 1.77 * (1.0 - dot(v, n) * dot(v, n)), 0.0, 1.0);
      vec3 c = deep; if (w > 0.0) { r.y = abs(r.y); vec4 cl = hdCloud(r); c = mix(deep, (hdSky(r) * cl.a + cl.rgb) * vec3(0.55, 0.95, 1.0) + vec3(9.0, 8.0, 6.0) * pow(max(dot(r, uHdSun), 0.0), 60.0), smoothstep(0.0, 0.35, w)); }
      c += vec3(0.3, 0.6, 0.65) * pow(clamp(0.5 + (g.x - g.y) * 2.2, 0.0, 1.0), 6.0);
      gl_FragColor = vec4(mix(c, vec3(0.008, 0.16, 0.25), 1.0 - exp(-distance(vW, cameraPosition) * 0.012)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
// sloupce světla pod vodou, ve kterých plují částečky
export const shaft = (i, color = 0xcdf8ff) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uHdTime: shared.uHdTime, uM: macro, uI: { value: i }, uC: { value: new THREE.Color(color) }, opacity: { value: 0.2 } },
  vertexShader: 'varying vec3 vW, vN; varying vec2 vU; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `varying vec3 vW, vN; varying vec2 vU; uniform sampler2D uM; uniform vec3 uC; uniform float uHdTime, uI, opacity;
    void main() { vec3 v = normalize(cameraPosition - vW); float e = pow(abs(dot(v, normalize(vN))), 2.2), a = vU.x * 3.0 + uI; float s = texture2D(uM, vec2(a * 0.35 + uHdTime * 0.012, 0.3 + uI * 0.1)).r, d = texture2D(uM, vec2(vW.x + vW.z, vW.y - uHdTime * 0.6) * 0.035).g, t = texture2D(uM, vec2(vW.x - vW.z, vW.y + uHdTime * 0.4) * 0.11).b;
      float k = e * smoothstep(0.3, 0.72, s) * (0.45 + d * 0.8 + t * 0.4) * smoothstep(0.0, 0.5, vU.y) * (0.75 + 0.25 * sin(uHdTime * 0.6 + uI * 1.7));
      gl_FragColor = vec4(uC * k * opacity * 2.4, 1.0);
      #include <colorspace_fragment>
    }` });

// ---------- objemový mrak, kterým se dá proletět: paprsek prochází kouli a sbírá hustotu z 3D šumu
let noise = null;
export const noise3 = () => (noise = noise || cloudNoise());
const PUFF_V = `out vec3 vP, vC, vS; out float vI; uniform vec3 uSunW; out vec3 vL;
  void main() { mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = modelMatrix * instanceMatrix; vI = float(gl_InstanceID) * 0.37;
  #else
    vI = modelMatrix[3].y * 0.013;
  #endif
    vP = position; vC = (inverse(M) * vec4(cameraPosition, 1.0)).xyz; vS = vec3(length(M[0].xyz), length(M[1].xyz), length(M[2].xyz)); vL = normalize(inverse(mat3(M)) * uSunW); gl_Position = projectionMatrix * viewMatrix * M * vec4(position, 1.0); }`;
export function puffMat({ dark = 0, dens = 1 } = {}) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, defines: { STEPS: quality().cloud[2] > 40 ? 22 : quality().cloud[2] > 30 ? 16 : 11 },
    uniforms: { ...shared, uN: { value: noise3() }, uSunW: shared.uHdSun, uK: { value: new THREE.Vector2(dark, dens) } }, vertexShader: PUFF_V,
    fragmentShader: `precision highp float; precision highp sampler3D; in vec3 vP, vC, vS, vL; in float vI; out vec4 oC; uniform sampler3D uN; uniform vec2 uK; uniform float uHdTime; uniform vec3 uHdNight;
      float D(vec3 p) { float r = length(p); if (r > 1.0) return 0.0; vec3 q = p * vS * 0.045 + vec3(vI, vI * 1.7, uHdTime * 0.006); float s = texture(uN, q).r, f = texture(uN, q * 3.3).g; return clamp((s * 1.15 + (1.0 - r) * 0.95 - 0.98 - (1.0 - f) * 0.2 - max(0.0, -p.y - 0.35) * 0.9) * 4.5, 0.0, 1.0); }
      void main() {
        vec3 d = normalize(vP - vC); float b = dot(vC, d), c = dot(vC, vC) - 1.0, q = b * b - c; if (q < 0.0) discard; q = sqrt(q); float t0 = max(0.0, -b - q), t1 = -b + q; if (t1 <= t0) discard;
        float dt = (t1 - t0) / float(STEPS), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), T = 1.0, sc = length(d * vS); vec3 L = vec3(0.0);
        for (int i = 0; i < STEPS; i++) { vec3 p = vC + d * (t0 + dt * (float(i) + j)); float s = D(p); if (s < 0.01) continue; float od = D(p + vL * 0.16) + D(p + vL * 0.38) * 1.3, li = max(exp(-od * 1.7), 0.3 * exp(-od * 0.45)), e = exp(-s * dt * sc * 0.62 * uK.y);
          L += T * (1.0 - e) * (vec3(2.5, 2.3, 2.0) * li + vec3(0.36, 0.47, 0.66) * (0.7 + 0.5 * p.y)); T *= e; if (T < 0.02) { T = 0.0; break; } }
        if (T > 0.995) discard; L *= mix(vec3(1.0), vec3(0.2, 0.22, 0.28), uK.x) * (0.35 + 0.65 * uHdNight);
        float A = 1.0 - T; vec3 C = L / max(A, 1e-3);
        gl_FragColor = vec4(C, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        oC = vec4(gl_FragColor.rgb * A, A);
      }`.replace(/gl_FragColor/g, 'hdOut').replace('out vec4 oC;', 'out vec4 oC;\n#define gl_FragColor hdOut\n').replace('void main() {', 'void main() { vec4 hdOut;') });
  return m;
}
const ball = () => new THREE.IcosahedronGeometry(1.06, 3);
// list: [x, y, z, rx, ry, rz]; řadí se od nejvzdálenějšího pro kameru, která se dívá podél +x
export function cloudField(L, list, o) { const l = [...list].sort((a, b) => b[0] - a[0]), m = new THREE.InstancedMesh(ball(), puffMat(o), l.length), M = new THREE.Matrix4(); l.forEach(([x, y, z, a, b, c], i) => { M.makeScale(a, b, c).setPosition(x, y, z); m.setMatrixAt(i, M); }); m.frustumCulled = false; m.userData.hdSkip = true; return L.raw(m); }
let stormMat = null;
export function stormPuff(a, b, c) { stormMat = puffMat({ dark: 1, dens: 2.4 }); const m = new THREE.Mesh(ball(), stormMat); m.scale.set(a, b, c); m.userData.hdSkip = true; return m; }

// ---------- Země z vesmíru: oceán s odleskem, mraky a modrý okraj vzduchu, který rozptyluje světlo
export function planet(r) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 72, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: { uHdSun: shared.uHdSun, uHdTime: shared.uHdTime, uM: macro, uOn: { value: new THREE.Vector2(HD.clouds ? 1 : 0, HD.waves ? 1 : 0) } },
    vertexShader: 'varying vec3 vN, vO, vW; void main() { vO = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vN, vO, vW; uniform vec3 uHdSun; uniform float uHdTime; uniform vec2 uOn; uniform sampler2D uM;
      vec4 tri(vec3 p, float k) { vec3 w = pow(abs(vO), vec3(4.0)); w /= w.x + w.y + w.z; return texture2D(uM, p.yz * k) * w.x + texture2D(uM, p.xz * k) * w.y + texture2D(uM, p.xy * k) * w.z; }
      void main() { vec3 n = normalize(vN), v = normalize(cameraPosition - vW), s = normalize(uHdSun + vec3(-0.5, 0.0, 0.0)); float mu = dot(n, v), day = smoothstep(-0.25, 0.35, dot(n, s));
        vec3 p = vO + (tri(vO, 0.9).rgb - 0.5) * 0.22 + vec3(uHdTime * 0.002, 0.0, 0.0); float c = tri(p, 0.75).r * 0.65 + tri(p, 2.7).g * 0.35; c = smoothstep(0.5, 0.68, c) * uOn.x;
        float rim = pow(1.0 - max(mu, 0.0), 3.2), gl = pow(max(dot(reflect(-s, n), v), 0.0), 26.0) * uOn.y * (0.7 + 0.5 * tri(vO + uHdTime * 0.004, 9.0).b); vec3 air = mix(vec3(0.16, 0.42, 1.0), vec3(0.6, 0.8, 1.0), rim) * (0.16 + rim * 1.5);
        vec3 col = air * day + vec3(1.0) * c * day * 0.95 + vec3(1.0, 0.9, 0.7) * gl * (1.0 - c) * 0.8; float a = clamp(0.14 + rim * 0.8 + c * 0.92, 0.0, 1.0);
        gl_FragColor = vec4(col / max(a, 0.05) * min(1.0, a + 0.05), a * smoothstep(0.0, 0.1, mu));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.userData.hdSkip = true; return m;
}

