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
    this.fin = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: FULL,
      uniforms: { t: { value: null }, tb: { value: null }, td: { value: null }, uPrev: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uK: { value: 0 }, uNear: { value: 0.1 }, uFar: { value: 300 }, uKeep: { value: 6 }, uExp: { value: 1 }, uWarm: { value: 1 }, uAsp: { value: 1 }, uGrade: { value: 1 } }, defines: { TAPS: 8 },
      fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D t, tb; uniform highp sampler2D td; uniform mat4 uPrev, uInv; uniform float uK, uNear, uFar, uKeep, uExp, uWarm, uAsp, uGrade;
        float lin(float z) { return uNear * uFar / (uFar - z * (uFar - uNear)); }
        float keep(float z) { return smoothstep(uKeep, uKeep + 2.2, lin(z)); }
        // ACES: filmová křivka, jasná místa se zlomí měkce a nepřepálí se
        vec3 aces(vec3 c) { c = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c; vec3 a = c * (c + 0.0245786) - 0.000090537, b = c * (0.983729 * c + 0.4329510) + 0.238081; c = a / b; return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0); }
        void main() {
          vec3 c = texture2D(t, vUv).rgb; float z = texture2D(td, vUv).r;
          if (uK > 0.0) {
            vec4 w = uInv * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); w /= w.w; vec4 p = uPrev * vec4(w.xyz, 1.0); vec2 v = (vUv - (p.xy / p.w * 0.5 + 0.5)) * uK; float l = length(v); v *= min(l, 0.05) / max(l, 1e-5);
            float k0 = keep(z); v *= k0; float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
            if (dot(v, v) > 1e-7) { float n = 1.0; for (int i = 0; i < TAPS; i++) { vec2 q = vUv + v * ((float(i) + 0.5 + jit) / float(TAPS) - 0.5); float k = keep(texture2D(td, q).r); c += texture2D(t, q).rgb * k; n += k; } c /= n; }
          }
          // samotné rozmazání: barvy zůstanou stejné jako bez dokončení
          if (uGrade < 0.5) { gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            return; }
          c += texture2D(tb, vUv).rgb * 0.16;
          c = aces(c * uExp * 1.25);
          c = pow(c, vec3(1.0 / 2.2));
          // ladění: chladnější stíny, teplejší světla, jemné zvýšení kontrastu
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.1); c += (vec3(-0.012, 0.0, 0.02) * (1.0 - l) + vec3(0.022, 0.008, -0.022) * l) * uWarm; c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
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
  free() { for (const k of ['rt', 'b1', 'b2']) if (this[k]) { if (this[k].depthTexture) this[k].depthTexture.dispose(); this[k].dispose(); this[k] = null; } }
  render(scene, camera, dt, keepDist, still) {
    const r = this.r, v = r.getDrawingBufferSize(new THREE.Vector2()); this.size(v.x, v.y);
    const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(this.rt); r.render(scene, camera); r.setRenderTarget(null);
    const B = this.bright.uniforms, X = this.blurM.uniforms, F = this.fin.uniforms, a = this.b1.width, b = this.b1.height;
    if (HD.post) { B.t.value = this.rt.texture; B.px.value.set(1 / v.x, 1 / v.y); drawTo(r, this.bright, this.b1);
    for (const m of [1, 2.2]) { X.t.value = this.b1.texture; X.d.value.set(m / a, 0); drawTo(r, this.blurM, this.b2); X.t.value = this.b2.texture; X.d.value.set(0, m / b); drawTo(r, this.blurM, this.b1); } }
    const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), cut = !this.has || this.prevPos.distanceTo(camera.position) > 4;
    F.t.value = this.rt.texture; F.tb.value = this.b1.texture; F.td.value = this.rt.depthTexture; F.uInv.value.copy(vp).invert(); F.uPrev.value.copy(this.prev); F.uKeep.value = keepDist; F.uNear.value = camera.near; F.uFar.value = camera.far; F.uAsp.value = camera.aspect;
    F.uExp.value = this.tone;
    F.uK.value = !HD.blur || cut || still ? 0 : Math.min(1.6, 0.6 * (1 / 60) / Math.max(dt, 1 / 240));   // závěrka otevřená přes polovinu snímku, stejně dlouhá při 30 i 120 snímcích
    if (this.fin.defines.TAPS !== quality().blur) { this.fin.defines.TAPS = quality().blur; this.fin.needsUpdate = true; }
    F.uGrade.value = HD.post ? 1 : 0; r.toneMapping = tm; drawTo(r, this.fin, null); this.prev.copy(vp); this.prevPos.copy(camera.position); this.has = true;
  }
}
