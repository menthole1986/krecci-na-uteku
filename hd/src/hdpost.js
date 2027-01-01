// Dokončení obrazu: rozmazání pohybem, měkká záře, filmové tóny a barevné ladění.
import * as THREE from 'three';
import { FULL, drawTo } from './hdnoise.js';
import { HD, quality } from './hdset.js';

export class Post {
  constructor(renderer) {
    this.r = renderer; this.prev = new THREE.Matrix4(); this.prevPos = new THREE.Vector3(); this.has = false; this.tone = 1;
    const blur = (dir) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: FULL, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, defines: { DIR: dir },
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, vUv).rgb * 0.227; vec2 a = d * 1.385, b = d * 3.231; c += (texture2D(t, vUv + a).rgb + texture2D(t, vUv - a).rgb) * 0.316; c += (texture2D(t, vUv + b).rgb + texture2D(t, vUv - b).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }` });
    this.blurM = blur(0);
    this.bright = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: FULL, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } },
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main() { vec3 c = min(texture2D(t, vUv + px).rgb, 12.0) + min(texture2D(t, vUv - px).rgb, 12.0) + min(texture2D(t, vUv + vec2(px.x, -px.y)).rgb, 12.0) + min(texture2D(t, vUv + vec2(-px.x, px.y)).rgb, 12.0); c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.9, 2.4, l), 1.0); }` });
    const Q = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: FULL, uniforms, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + fragmentShader, defines });
    const LIN = 'uniform highp sampler2D td; uniform float uNear, uFar; float lin(float z) { return uNear * uFar / (uFar - z * (uFar - uNear)); }', JIT = 'float jit() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }';
    // měkké stíny v koutech: kolik okolních míst zakrývá světlo. Počítá se v polovičním rozlišení z hloubky obrazu.
    this.aoM = Q({ td: { value: null }, uNear: { value: 0.1 }, uFar: { value: 300 }, uP: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, uR: { value: 1 } }, `${LIN} ${JIT} uniform vec2 uP, px; uniform float uR;
      // poloha se počítá ze středu bodu, ze kterého je hloubka opravdu přečtená; jinak se řádky na šikmé podlaze rozejdou a vzniknou vodorovné pruhy
      vec3 pos(vec2 u) { vec2 z = vec2(textureSize(td, 0)); u = (floor(u * z + 0.25) + 0.5) / z; float l = lin(texture2D(td, u).r); return vec3((u * 2.0 - 1.0) * uP * l, -l); }
      void main() { vec3 p = pos(vUv); float l = -p.z; if (l > 90.0) { gl_FragColor = vec4(1.0, l, 0.0, 1.0); return; }
        vec3 a = pos(vUv + vec2(px.x, 0.0)) - p, b = p - pos(vUv - vec2(px.x, 0.0)), c = pos(vUv + vec2(0.0, px.y)) - p, d = p - pos(vUv - vec2(0.0, px.y)); vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
        float rs = min(0.13, uR / (l * uP.y) * 0.5), rot = jit() * 6.2831853, o = 0.0;
        for (int i = 0; i < TAPS; i++) { float k = (float(i) + 0.5) / float(TAPS), an = float(i) * 2.39996 + rot; vec3 v = pos(vUv + vec2(cos(an) * uP.y / uP.x, sin(an)) * k * rs) - p; float vv = dot(v, v); o += max(0.0, dot(v, n) - 0.014 - 0.007 * l) / (vv + 0.02 * uR) * smoothstep(uR * uR * 1.6, 0.0, vv); }
        gl_FragColor = vec4(mix(clamp(1.0 - o * uR * 1.35 / float(TAPS), 0.22, 1.0), 1.0, smoothstep(45.0, 90.0, l)), l, 0.0, 1.0); }`, { TAPS: 9 });
    this.aoB = Q({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 d; void main() { vec2 c = texture2D(t, vUv).rg; float s = c.r, n = 1.0; for (int i = -3; i < 4; i++) { if (i == 0) continue; vec2 q = texture2D(t, vUv + d * float(i)).rg; float w = exp(-float(i * i) * 0.12) * max(0.0, 1.0 - abs(q.g - c.g) * 6.0 / (1.0 + c.g * 0.25)); s += q.r * w; n += w; } gl_FragColor = vec4(s / n, c.g, 0.0, 1.0); }`);
    // paprsky: vzduchem se jde po krocích a ve stínové mapě se hledá, kam slunce svítí; k tomu záře kolem slunce, když je v obraze
    this.rayM = Q({ td: { value: null }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uSm: { value: null }, uSmM: { value: new THREE.Matrix4() }, uSun: { value: new THREE.Vector3() }, uUv: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color() }, uAsp: { value: 1 }, uK: { value: 0 } }, `#include <packing>
      ${JIT} uniform highp sampler2D td; uniform sampler2D uSm; uniform mat4 uInv, uSmM; uniform vec3 uCam, uSun, uUv, uCol; uniform float uAsp, uK;
      void main() { vec4 w = uInv * vec4(vec3(vUv, texture2D(td, vUv).r) * 2.0 - 1.0, 1.0); w /= w.w; vec3 d = w.xyz - uCam; float L = min(length(d), 46.0), j = jit(), a = 0.0; d = normalize(d);
        for (int i = 0; i < STEPS; i++) { vec4 q = uSmM * vec4(uCam + d * L * (float(i) + j) / float(STEPS), 1.0); q.xyz /= q.w; vec2 e = abs(q.xy - 0.5); float m = max(e.x, e.y); if (m < 0.5 && q.z < 1.0) a += step(q.z - 0.002, unpackRGBAToDepth(texture2D(uSm, q.xy))) * smoothstep(0.5, 0.36, m); }
        float mu = max(0.0, dot(d, uSun)), r = a * L / float(STEPS) * (0.0013 + 0.013 * mu * mu * mu * mu) * uK;
        if (uUv.z > 0.0) { vec2 s = (uUv.xy - vUv) / float(RAD); float g = 0.0, f = 1.0; for (int i = 0; i < RAD; i++) { g += step(0.99999, texture2D(td, vUv + s * (float(i) + j)).r) * f; f *= 0.965; } vec2 q = (vUv - uUv.xy) * vec2(uAsp, 1.0); r += g / float(RAD) * exp(-length(q) * 2.6) * uUv.z; }
        gl_FragColor = vec4(uCol * r, 1.0); }`, { STEPS: 12, RAD: 20 });
    // ostří se samo na to, co je uprostřed obrazu, a plynule přeostřuje
    this.focM = Q({ td: { value: null }, uNear: { value: 0.1 }, uFar: { value: 300 }, uOld: { value: null }, uMix: { value: 1 } }, `${LIN} uniform sampler2D uOld; uniform float uMix; void main() { float f = 1e4; for (int i = 0; i < 5; i++) { float a = float(i) * 1.57; vec2 o = i == 4 ? vec2(0.0) : vec2(cos(a), sin(a)) * vec2(0.07, 0.1); f = min(f, lin(texture2D(td, vec2(0.5, 0.46) + o).r)); } f = clamp(f, 1.5, 60.0); gl_FragColor = vec4(mix(texture2D(uOld, vec2(0.5)).r, f, uMix), 0.0, 0.0, 1.0); }`);
    this.fin = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: FULL,
      uniforms: { t: { value: null }, tb: { value: null }, td: { value: null }, uPrev: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uK: { value: 0 }, uNear: { value: 0.1 }, uFar: { value: 300 }, uKeep: { value: 6 }, uExp: { value: 1 }, uWarm: { value: 1 }, uAsp: { value: 1 }, uGrade: { value: 1 }, uTone: { value: new THREE.Vector4(1, 1, 1, 1) }, ta: { value: null }, tr: { value: null }, tf: { value: null }, uOn: { value: new THREE.Vector3() } }, defines: { TAPS: 8 },
      fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D t, tb; uniform highp sampler2D td; uniform mat4 uPrev, uInv; uniform float uK, uNear, uFar, uKeep, uExp, uWarm, uAsp, uGrade; uniform vec4 uTone; uniform sampler2D ta, tr, tf; uniform vec3 uOn;
        float lin(float z) { return uNear * uFar / (uFar - z * (uFar - uNear)); }
        float keep(float z) { return smoothstep(uKeep, uKeep + 2.2, lin(z)); }
        // ACES: filmová křivka, jasná místa se zlomí měkce a nepřepálí se
        vec3 aces(vec3 c) { c = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c; vec3 a = c * (c + 0.0245786) - 0.000090537, b = c * (0.983729 * c + 0.4329510) + 0.238081; c = a / b; return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0); }
        void main() {
          vec3 c = texture2D(t, vUv).rgb; float z = texture2D(td, vUv).r;
          // rozostřené pozadí: co je dál než to, na co se kamera dívá, se rozpije
          if (uOn.z > 0.0) { float f = texture2D(tf, vec2(0.5)).r, a = f * 1.3, b = f * 1.5 + 3.0, co = clamp((lin(z) - a) / b, 0.0, 1.0) * 0.011; if (co > 0.0006) { float n = 1.0, ro = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.28; for (int i = 1; i < 26; i++) { float r = sqrt(float(i) / 25.0) * co, an = float(i) * 2.39996 + ro; vec2 q = vUv + vec2(cos(an) / uAsp, sin(an)) * r; float cq = clamp((lin(texture2D(td, q).r) - a) / b, 0.0, 1.0) * 0.011, k = smoothstep(r * 0.4, r, cq); c += min(texture2D(t, q).rgb, 6.0) * k; n += k; } c /= n; } }
          else if (uK > 0.0) {
            vec4 w = uInv * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); w /= w.w; vec4 p = uPrev * vec4(w.xyz, 1.0); vec2 v = (vUv - (p.xy / p.w * 0.5 + 0.5)) * uK; float l = length(v); v *= min(l, 0.05) / max(l, 1e-5);
            float k0 = keep(z); v *= k0; float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
            if (dot(v, v) > 1e-7) { float n = 1.0; for (int i = 0; i < TAPS; i++) { vec2 q = vUv + v * ((float(i) + 0.5 + jit) / float(TAPS) - 0.5); float k = keep(texture2D(td, q).r); c += texture2D(t, q).rgb * k; n += k; } c /= n; }
          }
          if (uOn.x > 0.0) c *= texture2D(ta, vUv).r;
          if (uOn.y > 0.0) c += texture2D(tr, vUv).rgb;
          // samotné rozmazání: barvy zůstanou stejné jako bez dokončení
          if (uGrade < 0.5) { gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            return; }
          c += texture2D(tb, vUv).rgb * 0.16;
          c = aces(c * uExp * 1.25);
          c = pow(c, vec3(1.0 / 2.2));
          // ladění: chladnější stíny, teplejší světla, jemné zvýšení kontrastu
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.1 * uTone.a) * uTone.rgb; c += (vec3(-0.012, 0.0, 0.02) * (1.0 - l) + vec3(0.022, 0.008, -0.022) * l) * uWarm; c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
          vec2 q = (vUv - 0.5) * vec2(min(uAsp, 1.2), 1.0); c *= 1.0 - dot(q, q) * 0.42;
          c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 160.0;
          gl_FragColor = vec4(c, 1.0);
        }` });
  }
  size(w, h) {
    const s = quality().msaa; if (this.rt && this.rt.width === w && this.rt.height === h && this.rt.samples === s) return;
    this.free();
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: s }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const a = Math.max(2, w >> 2), b = Math.max(2, h >> 2), o = { type: THREE.HalfFloatType, depthBuffer: false }; this.b1 = new THREE.WebGLRenderTarget(a, b, o); this.b2 = new THREE.WebGLRenderTarget(a, b, o); this.has = false;
  }
  // pomocné obrazy se vytvoří, až když je efekt zapnutý
  need(names, w, h, o) { for (const k of names) if (!this[k] || this[k].width !== w || this[k].height !== h) { if (this[k]) this[k].dispose(); this[k] = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o }); } }
  drop(names) { for (const k of names) if (this[k]) { this[k].dispose(); this[k] = null; } }
  free() { for (const k of ['rt', 'b1', 'b2', 'a1', 'a2', 'r1', 'r2', 'f1', 'f2']) if (this[k]) { if (this[k].depthTexture) this[k].depthTexture.dispose(); this[k].dispose(); this[k] = null; } }
  render(scene, camera, dt, keepDist, still, more = {}) {
    const r = this.r, v = more.size || r.getDrawingBufferSize(new THREE.Vector2()); this.size(v.x, v.y);
    const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(this.rt); r.render(scene, camera); r.setRenderTarget(null);
    const B = this.bright.uniforms, X = this.blurM.uniforms, F = this.fin.uniforms, a = this.b1.width, b = this.b1.height;
    if (HD.post) { B.t.value = this.rt.texture; B.px.value.set(1 / v.x, 1 / v.y); drawTo(r, this.bright, this.b1);
    for (const m of [1, 2.2]) { X.t.value = this.b1.texture; X.d.value.set(m / a, 0); drawTo(r, this.blurM, this.b2); X.t.value = this.b2.texture; X.d.value.set(0, m / b); drawTo(r, this.blurM, this.b1); } }
    const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), cut = !this.has || this.prevPos.distanceTo(camera.position) > 4;
    F.t.value = this.rt.texture; F.tb.value = this.b1.texture; F.td.value = this.rt.depthTexture; F.uInv.value.copy(vp).invert(); F.uPrev.value.copy(this.prev); F.uKeep.value = keepDist; F.uNear.value = camera.near; F.uFar.value = camera.far; F.uAsp.value = camera.aspect;
    F.uExp.value = this.tone; const set = (m, k, n) => { if (m.defines[k] !== n) { m.defines[k] = n; m.needsUpdate = true; } }, td = this.rt.depthTexture, q = quality();
    F.uOn.value.set(0, 0, 0);
    if (HD.ao) { const w = Math.max(2, v.x >> 1), h = Math.max(2, v.y >> 1), U = this.aoM.uniforms, V = this.aoB.uniforms; this.need(['a1', 'a2'], w, h); set(this.aoM, 'TAPS', q.ao); U.td.value = td; U.uNear.value = camera.near; U.uFar.value = camera.far; const ty = Math.tan(camera.fov * Math.PI / 360) / camera.zoom; U.uP.value.set(ty * camera.aspect, ty); U.px.value.set(1 / w, 1 / h); U.uR.value = more.radius || 1; drawTo(r, this.aoM, this.a1); V.t.value = this.a1.texture; V.d.value.set(1 / w, 0); drawTo(r, this.aoB, this.a2); V.t.value = this.a2.texture; V.d.value.set(0, 1 / h); drawTo(r, this.aoB, this.a1); F.ta.value = this.a1.texture; F.uOn.value.x = 1; } else this.drop(['a1', 'a2']);
    const S = more.sun; if (S && S.light.shadow.map) { const U = this.rayM.uniforms; this.need(['r1', 'r2'], a, b); set(this.rayM, 'STEPS', q.rays); U.td.value = td; U.uInv.value.copy(F.uInv.value); U.uCam.value.setFromMatrixPosition(camera.matrixWorld); U.uSm.value = S.light.shadow.map.texture; U.uSmM.value.copy(S.light.shadow.matrix); U.uSun.value.copy(S.dir); U.uCol.value.copy(S.color); U.uAsp.value = camera.aspect; U.uK.value = S.k;
      const p = new THREE.Vector4(S.dir.x, S.dir.y, S.dir.z, 0).applyMatrix4(vp), e = p.w > 0 ? Math.max(Math.abs(p.x / p.w), Math.abs(p.y / p.w)) : 9; U.uUv.value.set(p.x / p.w * 0.5 + 0.5, p.y / p.w * 0.5 + 0.5, p.w > 0 ? 0.3 * S.k * Math.max(0, Math.min(1, (1.9 - e) / 0.9)) : 0);
      drawTo(r, this.rayM, this.r1); for (const m of [1, 1.8]) { X.t.value = this.r1.texture; X.d.value.set(m / a, 0); drawTo(r, this.blurM, this.r2); X.t.value = this.r2.texture; X.d.value.set(0, m / b); drawTo(r, this.blurM, this.r1); } F.tr.value = this.r1.texture; F.uOn.value.y = 1; } else if (!HD.rays) this.drop(['r1', 'r2']);
    if (more.dof) { const U = this.focM.uniforms, fresh = !this.f1 || !this.dofOn || cut; this.need(['f1', 'f2'], 1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); U.td.value = td; U.uNear.value = camera.near; U.uFar.value = camera.far; U.uOld.value = this.f1.texture; U.uMix.value = fresh ? 1 : Math.min(1, dt * 3.5); drawTo(r, this.focM, this.f2); [this.f1, this.f2] = [this.f2, this.f1]; F.tf.value = this.f1.texture; F.uOn.value.z = 1; } this.dofOn = !!more.dof;
    F.uK.value = !HD.blur || cut || still ? 0 : Math.min(1.6, 0.6 * (1 / 60) / Math.max(dt, 1 / 240));   // závěrka otevřená přes polovinu snímku, stejně dlouhá při 30 i 120 snímcích
    if (this.fin.defines.TAPS !== quality().blur) { this.fin.defines.TAPS = quality().blur; this.fin.needsUpdate = true; }
    F.uGrade.value = HD.post ? 1 : 0; r.toneMapping = tm; drawTo(r, this.fin, null); this.prev.copy(vp); this.prevPos.copy(camera.position); this.has = true;
  }
}
