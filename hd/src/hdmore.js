// Druhá sada efektů HD: denní doba, počasí, odrazy, stopy a sluneční kužely z oken.
import * as THREE from 'three';
import { HD, quality } from './hdset.js';
import { shared, SKY_FN } from './hdsky.js';
import { trail } from './hdworld.js';
import * as PART from './hdpart.js';

// ---------- denní doba a počasí podle levelu
// d: směr ke slunci, c: barva světla, k: síla slunce, e: světlo z nebe, warm: teplejší obraz
const NOON = { d: [-0.47, 0.6, 0.5], c: 0xfff0d8, k: 1, e: 1, warm: [1, 1, 1] };
const MORNING = { d: [0.78, 0.4, 0.48], c: 0xffdfae, k: 1, e: 0.95, warm: [1.03, 1, 0.95] }, GOLD = { d: [-0.8, 0.3, 0.5], c: 0xffc47e, k: 1.05, e: 0.85, warm: [1.06, 0.99, 0.89] };
const DAY = { 2: MORNING, 3: { ...MORNING, d: [0.5, 0.45, 0.74] }, 4: NOON, 5: GOLD, 102: { ...GOLD, d: [-0.62, 0.42, 0.66] }, 104: { ...MORNING, d: [-0.55, 0.34, -0.76] }, 107: { ...MORNING, d: [0.72, 0.36, -0.58] }, 108: { ...MORNING, d: [0.72, 0.5, -0.52], c: 0xffecc8, warm: [1.01, 1, 0.99] }, 111: { ...GOLD, d: [-0.7, 0.3, -0.62] } };
// wet: mokrá zem, pud: kaluže, rain: déšť, grey: zataženo, mist: mlha při zemi [síla, hustota, výška], box: velikost deště, y: výška země
const WEATHER = {
  2: { mist: [0.42, 0.008, 5] }, 3: { wet: 1, pud: 0.75, rain: 1, grey: 0.9, mist: [0.3, 0.006, 40], box: 80, scale: 0.3 }, 4: { wet: 0.85, pud: 0.7 },
  108: { mist: [0.5, 0.012, 5] }, 114: { wet: 0.9, pud: 0.7 },
};
const DRY = { wet: 0, pud: 0, rain: 0, grey: 0 };
export let day = NOON, air = DRY;
export function choose(G) {
  day = (HD.day && DAY[G.level]) || NOON; if (!G.is3d) day = { ...day, d: [day.d[0], day.d[1], Math.abs(day.d[2])] };
  air = { ...DRY, ...(HD.weather && WEATHER[G.level]) };
  if (G.level === 3 && !G.is3d) air = { ...DRY, grey: air.grey };   // z boku je vůz rozříznutý, pršelo by dovnitř
  const y = G.level === 3 && G.is3d ? -8 : G.hdGround, m = air.mist || [0, 0, 1];
  shared.uHdWet.value.set(air.wet, air.pud, air.rain, y); shared.uHdWetS.value = air.scale || 1; shared.uHdMist.value.set(HD.sky ? m[0] : 0, m[1], m[2], y);
}

// ---------- výška střech shora: pod střechou neprší a země je suchá
let roofCam = null, roofRt = null, roofMat = null, roofKey = null;
const SPAN = 150;
function roofs(R, scene, root, p) {
  if (!air.wet) { shared.uHdRoofP.value.w = 0; return; }
  if (roofKey && Math.abs(p.x - roofKey[0]) < 24 && Math.abs(p.z - roofKey[1]) < 24) return;   // přesah, ať se na hranici nepřepíná tam a zpátky
  const gx = Math.round(p.x / 30) * 30, gz = Math.round(p.z / 30) * 30; roofKey = [gx, gz];
  const y = shared.uHdWet.value.w;
  if (!roofCam) { roofCam = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0, 100); roofCam.up.set(0, 0, -1); roofRt = new THREE.WebGLRenderTarget(256, 256, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); roofRt.depthTexture = new THREE.DepthTexture(256, 256, THREE.UnsignedIntType); roofMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); }
  roofCam.position.set(gx, y + 90, gz); roofCam.lookAt(gx, y, gz);
  const off = []; root.traverse((o) => { if (o.visible && (o.isMesh || o.isSprite || o.isPoints || o.isLine) && (o.isSkinnedMesh || o.userData.hdNoMirror || !o.isMesh || [].concat(o.material).some((m) => m.transparent || m.isShaderMaterial))) { off.push(o); o.visible = false; } });
  quiet(R, scene, () => { scene.overrideMaterial = roofMat; R.setRenderTarget(roofRt); R.clear(); R.render(scene, roofCam); scene.overrideMaterial = null; });
  for (const o of off) o.visible = true;
  shared.uHdRoof.value = roofRt.depthTexture; shared.uHdRoofP.value.set(gx - SPAN / 2, gz - SPAN / 2, 1 / SPAN, 1);
}
// vykreslení stranou: bez stínů, pozadí a tónů
const clr = new THREE.Color();
function quiet(R, scene, fn) {
  const bg = scene.background, a = R.shadowMap.autoUpdate, t = R.getRenderTarget(), ca = R.getClearAlpha(); R.getClearColor(clr); scene.background = null; R.shadowMap.autoUpdate = false; R.setClearColor(0x000000, 0);
  fn(); R.setRenderTarget(t); R.setClearColor(clr, ca); R.shadowMap.autoUpdate = a; scene.background = bg;
}

// ---------- déšť: čárky v krabici kolem kamery, každá drží své místo ve světě
let rain = null, parts = [];
function makeRain() {
  const n = quality().rain, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { ...shared, uBox: { value: 30 } },
    vertexShader: `attribute vec4 aR; uniform float uHdTime, uBox; uniform sampler2D uHdRoof; uniform vec4 uHdRoofP, uHdWet; varying float vA; varying vec2 vQ;
      void main() { float s = uBox / 30.0, H = uBox * 0.7, v = (19.0 + aR.w * 6.0) * s; vec3 wind = vec3(0.12, -1.0, 0.05); vec3 p; p.y = mod(aR.y * H - uHdTime * v - cameraPosition.y, H) + cameraPosition.y - H * 0.45; vec2 q = aR.xz * uBox; p.xz = mod(q - cameraPosition.xz, uBox) + cameraPosition.xz - uBox * 0.5;
        float top = -1e4; if (uHdRoofP.w > 0.5) { vec2 u = (p.xz - uHdRoofP.xy) * uHdRoofP.z; top = uHdWet.w + (1.0 - texture2D(uHdRoof, vec2(u.x, 1.0 - u.y)).r) * 100.0 - 10.0; }
        vec3 e = p - cameraPosition, side = normalize(cross(wind, e)); float d = length(e); vQ = vec2(position.x, position.y); p += side * position.x * (0.012 * s + d * 0.0009) - wind * position.y * (0.5 + aR.w * 0.4) * s;
        vA = smoothstep(uBox * 0.5, uBox * 0.3, d) * smoothstep(0.8 * s, 2.5 * s, d) * uHdWet.z * step(top - 0.1, p.y); gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying float vA; varying vec2 vQ; uniform sampler2D uHdSkyLut; uniform float uHdDim; ${SKY_FN} void main() { gl_FragColor = vec4(hdSky(vec3(0.3, 0.5, 0.3)) * 1.15 * uHdDim, vA * 0.62 * (1.0 - vQ.x * vQ.x) * smoothstep(0.0, 0.15, vQ.y) * (1.0 - vQ.y * 0.6));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = 20; m.userData.hdSkip = m.userData.hdNoMirror = true; return m;
}

// ---------- odrazy: scéna se vykreslí ještě jednou z pohledu pod hladinou
let mir = null, water = [], things = [], furs = [], furN = 0, big = null;
const mcam = new THREE.PerspectiveCamera(), V = () => new THREE.Vector3(), a1 = V(), a2 = V(), a3 = V(), fr = new THREE.Frustum(), M4 = new THREE.Matrix4(), pl = new THREE.Plane(), q4 = new THREE.Vector4(), c4 = new THREE.Vector4();
function mirror(R, scene, camera, hide) {
  shared.uHdMirP.value.x = 0; shared.uHdMir.value = null; if (!HD.mirror || !big) return;   // do obrazu, který se právě kreslí, se nesmí zároveň koukat
  const y = big.y, e = camera.matrixWorld.elements; if (e[13] < y + 0.05) return;
  if (big.list) { fr.setFromProjectionMatrix(M4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); if (!big.list.some((w) => w.visible && fr.intersectsSphere(w.userData.hdBall) && w.userData.hdBall.distanceToPoint(camera.position) < 150)) return; }
  const v = R.getDrawingBufferSize(new THREE.Vector2()), k = quality().mirror, W = Math.max(2, Math.round(v.x * k)), H = Math.max(2, Math.round(v.y * k));
  if (!mir || mir.width !== W || mir.height !== H) { if (mir) mir.dispose(); mir = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }); }
  const eye = a1.setFromMatrixPosition(camera.matrixWorld), dir = a2.set(-e[8], -e[9], -e[10]), up = a3.set(e[4], e[5], e[6]);
  mcam.position.set(eye.x, 2 * y - eye.y, eye.z); mcam.up.set(up.x, -up.y, up.z); mcam.lookAt(eye.x + dir.x, 2 * y - eye.y - dir.y, eye.z + dir.z); mcam.near = camera.near; mcam.far = camera.far; mcam.updateMatrixWorld(); mcam.projectionMatrix.copy(camera.projectionMatrix);
  shared.uHdMirM.value.multiplyMatrices(camera.projectionMatrix, mcam.matrixWorldInverse);
  // co je pod hladinou, do odrazu nepatří: přední rovina kamery se položí do hladiny
  pl.setComponents(0, 1, 0, -y + 0.02).applyMatrix4(mcam.matrixWorldInverse); c4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = mcam.projectionMatrix.elements;
  q4.set((Math.sign(c4.x) + P[8]) / P[0], (Math.sign(c4.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); c4.multiplyScalar(2 / c4.dot(q4)); P[2] = c4.x; P[6] = c4.y; P[10] = c4.z + 1; P[14] = c4.w; mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert();
  // zvířata (Sheldon) se načítají až po startu, proto se seznam srsti každou chvíli obnoví
  if (++furN % 30 === 0) { furs = []; scene.traverse((o) => { if (o.isMesh && o.material.name === 'FurShell') furs.push(o); }); }
  const off = []; for (const o of [...hide, ...water, ...furs]) if (o && o.visible) { off.push(o); o.visible = false; }
  // v odrazu stačí blízké a dost velké věci, zbytek dokreslí nebe; šetří to skoro polovinu práce
  for (const [o, r, top] of things) if (o.visible && (top < y + 0.4 || r < 0.3 || Math.hypot(o.position.x - eye.x, o.position.z - eye.z) - r > 55)) { off.push(o); o.visible = false; }
  quiet(R, scene, () => { R.setRenderTarget(mir); R.clear(); R.render(scene, mcam); }); for (const o of off) o.visible = true;
  shared.uHdMir.value = mir.texture; shared.uHdMirP.value.set(1, y, big.list ? 0.4 : 0.3);
}

// ---------- stopy: otisky tlapek v měkké zemi, kroužky na vodě, cestička v trávě
const N = 200; let prints = null, pi = 0, rip = 0, lastP = [0, 0], dist = 0, side = 1, boxes = [], tr = 0, air0 = 0, t0 = 0;
const LEVEL = { 104: 'ice', 111: 'sand', 112: 'moon' }, KINDS = { soil: 0, sand: 1, snow: 2, moon: 3, fabric: 4, wet: 5, ice: 6 }, SOFT = { soil: 'soil', sand: 'sand', snow: 'snow', fabric: 'fabric', grass: 'grass' };
function makePrints() {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), A = (n) => new THREE.InstancedBufferAttribute(new Float32Array(N).fill(n), 1); g.setAttribute('aT', A(-999)); g.setAttribute('aK', A(0));
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uHdTime: shared.uHdTime },
    vertexShader: 'attribute float aT, aK; uniform float uHdTime; varying vec2 vU; varying float vA, vK; void main() { vU = uv * 2.0 - 1.0; vK = aK; float t = uHdTime - aT; vA = smoothstep(aK > 4.5 && aK < 5.5 ? 9.0 : 40.0, 3.0, t); gl_Position = vA <= 0.0 ? vec4(2.0) : projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vU; varying float vA, vK; float pad(vec2 c, vec2 r) { return length((vU - c) / r); }
      void main() { float d; if (vK > 5.5) d = abs(vU.y) * 7.0 + step(0.96, abs(vU.x)); else { d = pad(vec2(-0.22, 0.0), vec2(0.42, 0.46)); d = min(d, pad(vec2(0.3, 0.52), vec2(0.26, 0.17))); d = min(d, pad(vec2(0.52, 0.18), vec2(0.3, 0.17))); d = min(d, pad(vec2(0.52, -0.18), vec2(0.3, 0.17))); d = min(d, pad(vec2(0.3, -0.52), vec2(0.26, 0.17))); }
        float a = smoothstep(1.0, 0.7, d); vec3 c = vec3(0.05, 0.035, 0.02); float s = 0.55; if (vK > 0.5) { c = vec3(0.16, 0.1, 0.05); s = 0.5; } if (vK > 1.5) { c = vec3(0.2, 0.3, 0.46); s = 0.5; } if (vK > 2.5) { c = vec3(0.07); s = 0.6; } if (vK > 3.5) { c = vec3(0.05); s = 0.2; } if (vK > 4.5) { c = vec3(0.015, 0.02, 0.025); s = 0.45; } if (vK > 5.5) { c = vec3(0.9, 0.97, 1.0); s = 0.45; }
        gl_FragColor = vec4(c, a * s * vA); if (gl_FragColor.a < 0.01) discard;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }), N); m.frustumCulled = false; m.userData.hdSkip = m.userData.hdNoMirror = true; m.renderOrder = 1; return m;
}
const mt = new THREE.Matrix4(), ro = new THREE.Matrix4();
function stamp(x, y, z, ang, size, kind, len = 1) {
  mt.makeRotationY(-ang).multiply(ro.makeScale(size * len, 1, size)).setPosition(x, y + 0.025, z); prints.setMatrixAt(pi, mt); prints.geometry.attributes.aT.array[pi] = shared.uHdTime.value; prints.geometry.attributes.aK.array[pi] = KINDS[kind];
  prints.instanceMatrix.needsUpdate = prints.geometry.attributes.aT.needsUpdate = prints.geometry.attributes.aK.needsUpdate = true; pi = (pi + 1) % N;
}
export function ring(x, z, a) { shared.uHdRip.value[rip].set(x, z, shared.uHdTime.value, a); rip = (rip + 1) % 8; }
function under(x, y, z) { let top = -1e9, k = null; for (const b of boxes) if (x > b[0] && x < b[2] && z > b[1] && z < b[3] && b[4] < y + 0.25 && b[4] > top) { top = b[4]; k = b[5]; } return top > y - 0.4 ? k : null; }
function steps(G) {
  const p = G.player, s = G.scale || 1, mv = Math.hypot(p.x - lastP[0], p.z - lastP[1]); lastP = [p.x, p.z]; if (mv > 4) return; dist += mv;
  // hladina pod křečkem nebo lodí
  const w = water.find((o) => { const b = o.userData.hdPool; return p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && p.y > b.max.y - 1.2 && p.y < b.max.y + 1.6; });
  // dopad ze skoku zvedne prach, sníh nebo vodu
  if (p.onGround && air0 > 0.25) PART.paws(p.x, p.y, p.z, w ? 'water' : LEVEL[G.level] || under(p.x, p.y, p.z) || (air.wet ? 'wet' : 'dry'), 1, s); air0 = p.onGround ? 0 : air0 + Math.max(0, shared.uHdTime.value - t0); t0 = shared.uHdTime.value;
  if (dist < 0.62 * s) return; dist = 0; side = -side;
  if (w) { PART.paws(p.x, p.y, p.z, 'water', 0, s); if (HD.tracks) ring(p.x, p.z, Math.min(1, 0.35 + mv * 3)); return; }
  if (!p.onGround) return;
  let k = LEVEL[G.level] || under(p.x, p.y, p.z); const wetHere = air.wet > 0;
  PART.paws(p.x, p.y, p.z, k || (wetHere ? 'wet' : mv > 0.1 * s ? 'dry' : null), 0, s); if (!prints) return;
  if (G.player.y - shared.uHdWet.value.w < 0.3 && wetHere) ring(p.x, p.z, 0.8);
  if (k === 'grass') { trail.value[tr].set(p.x, p.z, shared.uHdTime.value); tr = (tr + 1) % 14; return; }
  if (!k && wetHere) k = 'wet'; if (!k) return;
  const hx = p.hx || 0, hz = p.hz || 0, l = Math.hypot(hx, hz) || 1, a = Math.atan2(hz, hx), o = 0.2 * s * side; if (k === 'ice') { stamp(p.x - hz / l * o, p.y, p.z + hx / l * o, a, 0.3 * s, k, 4); return; }
  stamp(p.x - hz / l * o, p.y, p.z + hx / l * o, a, 0.36 * s, k);
}

// ---------- kužel světla z okna s poletujícím prachem; [x0, x1 (nebo z0, z1), stěna, y0, y1, kam míří dovnitř]
const BEAMS = { 1: [['x', 7, 18, 28, 5, 11.5, -1], ['x', -28, -16, 28, 3.5, 10.5, -1]], 106: [['x', -19.5, -8.5, 39.8, 6.2, 13.8, -1], ['x', 10.5, 21.5, 39.8, 6.2, 13.8, -1]] };
function beam([ax, a, b, w, y0, y1, s]) {
  const pos = [], uv = [], ix = [], n = 7, L = 15; // svislé i vodorovné plátky, které dohromady tvoří kužel
  const P = (u, v, t) => { const c = a + (b - a) * u + t * L * 0.35, y = y0 + (y1 - y0) * v - t * L * 0.62, d = w + s * (0.4 + t * L); pos.push(...(ax === 'x' ? [c, Math.max(y, 0.05), d] : [d, Math.max(y, 0.05), c])); };
  const quad = (f) => { const o = pos.length / 3; f(0, 0); f(1, 0); f(1, 1); f(0, 1); uv.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; quad((e, t) => P(e, k, t)); quad((e, t) => P(k, e, t)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uHdTime: shared.uHdTime, uHdMac: shared.uHdMac, uHdDim: shared.uHdDim },
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main() { vU = uv; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vU; varying vec3 vW; uniform sampler2D uHdMac; uniform float uHdTime, uHdDim; void main() { float d = texture2D(uHdMac, vec2(vW.x + vW.z * 0.6, vW.y - uHdTime * 0.1) * 0.05).r, e = texture2D(uHdMac, vec2(vW.x * 0.7 - vW.z, vW.y + uHdTime * 0.16) * 0.31).b; float a = smoothstep(0.0, 0.18, vU.x) * smoothstep(1.0, 0.82, vU.x) * (1.0 - vU.y) * (0.55 + d * 0.8) + smoothstep(0.72, 0.78, e) * 0.5 * (1.0 - vU.y); gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * a * 0.1 * uHdDim, 1.0);
      #include <colorspace_fragment>
    }` })); m.userData.hdSkip = m.userData.hdNoMirror = true; m.renderOrder = 5; return m;
}

// kapky na skle: sedí, občas některá steče a nechá za sebou čáru
function drip(m) {
  if (m.userData.drip) return; m.userData.drip = true;
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, shared); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    #if defined(USE_FOG) && defined(STANDARD)
    { vec3 w = cameraPosition + vHdFogDir; vec2 p = vec2(w.x + w.z, w.y) * 1.1, c = floor(p); vec3 h = fract(sin(vec3(dot(c, vec2(12.99, 78.23)), dot(c, vec2(39.35, 11.14)), dot(c, vec2(73.16, 52.24)))) * 43758.55); vec2 q = fract(p) - 0.25 - h.xy * 0.5; float r = 0.07 + h.z * 0.13, a = smoothstep(r, r * 0.6, length(q)), up = q.y / r;
      float col = floor(p.x * 0.6), k = fract(sin(col * 91.7) * 4375.5), y = fract(-p.y * 0.055 - uHdT0 * (0.1 + k * 0.14) + k * 7.0), x = abs(fract(p.x * 0.6) - 0.5 + sin(p.y * 1.1 + k * 9.0) * 0.08); float run = step(0.45, k) * smoothstep(0.09, 0.03, x) * smoothstep(0.72, 1.0, y) * 0.55; a = max(a, run);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.42, 0.47, 0.52) * (1.0 - up * 0.55), a); gl_FragColor.a = max(gl_FragColor.a, a * 0.62 * uHdWet.z); }
    #endif`); };
  m.customProgramCacheKey = () => 'drip'; m.needsUpdate = true;
}

// ---------- připojení k levelu
let mine = [];
export function clear() { PART.drop(); for (const o of mine) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); if (o.dispose) o.dispose(); } mine = []; prints = rain = big = null; parts = []; water = []; things = []; furs = []; furN = 0; boxes = []; roofKey = null; shared.uHdMirP.value.x = 0; for (const v of shared.uHdRip.value) v.z = -99; for (const v of trail.value) v.z = -99; }
export function forget() { roofCam = roofRt = roofMat = roofKey = mir = null; shared.uHdMir.value = shared.uHdRoof.value = null; }
export function look(G, root, R) {
  clear(); const add = (o) => { mine.push(o); root.add(o); return o; }; root.updateMatrixWorld(true); const bb = new THREE.Box3();
  root.traverse((o) => {
    if (!o.isMesh) return; const m = [].concat(o.material)[0]; if (!m) return; if (m.name === 'FurShell') furs.push(o); if (air.rain && m.isMeshStandardMaterial && m.transparent && m.opacity < 0.3 && m.color.getHex() === 0xbfe6ff) drip(m);
    if (o.userData.hdWater || m.userData.liquid) { o.userData.hdPool = new THREE.Box3().setFromObject(o); if (o.userData.hdWater) { const s = m.uniforms.uS.value, q = o.getWorldPosition(new THREE.Vector3()); o.userData.hdPool.set(new THREE.Vector3(q.x - s.x, q.y, q.z - s.y), new THREE.Vector3(q.x + s.x, q.y, q.z + s.y)); } o.userData.hdBall = o.userData.hdPool.getBoundingSphere(new THREE.Sphere()); water.push(o); }
    else if ((HD.tracks || HD.parts) && o.parent === root && o.visible && o.geometry.type === 'BoxGeometry' && !o.rotation.x && !o.rotation.z) { const s = m.userData.hdInfo && m.userData.hdInfo.surf; bb.setFromObject(o); if (bb.max.x - bb.min.x < 1.5 || bb.max.z - bb.min.z < 1.5) return; const soft = SOFT[s]; boxes.push([bb.min.x, bb.min.z, bb.max.x, bb.max.z, bb.max.y, soft === 'fabric' && bb.max.y - bb.min.y > 1.2 ? null : soft || null]); }
  });
  if (HD.mirror) for (const o of root.children) { if (o === G.mesh || o.userData.hdSkip && !o.isMesh || o.isInstancedMesh) continue; let r = 12, top = 1e9; if (o.isMesh) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); r = g.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z); if (!o.isSkinnedMesh) top = bb.setFromObject(o).max.y; if (g.boundingSphere.center.length() > 3 && top > 1) continue; } things.push([o, r, top]); }
  // zrcadlí se největší hladina; když stojí kaluže, tak zem
  const lakes = water.filter((o) => o.userData.hdBall.radius > 4); lakes.sort((a, b) => b.userData.hdBall.radius - a.userData.hdBall.radius);
  const ice = G.mirrorY !== undefined; if (ice) big = { y: G.mirrorY }; else if (G.level === 3) big = null; else if (air.pud > 0) big = { y: shared.uHdWet.value.w }; else if (lakes.length && G.level !== 109) { const y = lakes[0].userData.hdPool.max.y; big = { y, list: lakes.filter((o) => Math.abs(o.userData.hdPool.max.y - y) < 0.4) }; }
  if (HD.tracks) { prints = add(makePrints()); pi = 0; lastP = [G.player.x, G.player.z]; }
  if (air.rain) { rain = add(makeRain()); rain.material.uniforms.uBox.value = air.box || 30; }
  for (const o of PART.make(G, G.level === 3 && G.is3d ? -8 : G.hdGround)) parts.push(add(o));
  if (HD.rays && G.is3d) for (const b of (G.duo ? null : BEAMS[G.level]) || []) add(beam(b));
}
export function frame(R, scene, camera, G, root, hide) {
  shared.uHdT0.value = shared.uHdTime.value; if (!G || !root) return;
  if ((prints || HD.parts) && G.state !== 'pause') steps(G);
  roofs(R, scene, root, camera.position); mirror(R, scene, camera, [...hide, rain, prints, G.blob, ...parts]);
}
