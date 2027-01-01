// Bonus 2 v realistickém vzhledu: záhony se skutečnou zeleninou, plot, dům, kůlna a okolí zahrady.
// Jen vzhled. Kolize, skrýše a sbíraná zelenina zůstávají v bonus2.js.
// Je tu i stavebnice pro bonusy 8 a 14: díly se sbírají a slijí podle povrchu do několika velkých kusů.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { quality, qualityName } from './hdset.js';
import { surfTexture } from './hdnoise.js';
import { shared } from './hdsky.js';
import { bevelBox, radius } from './hdround.js';
import { debug } from './hdfx.js';
import * as scan from './hdscan.js';

const PI = Math.PI, V3 = THREE.Vector3, tmpC = new THREE.Color(), UPV = new V3(0, 1, 0);
export const level = () => ({ low: 0, med: 1, high: 2, ultra: 3 }[qualityName()]);
export const random = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---------- povrchy: [textura, síla kresby, nerovnost, kolísání drsnosti, skvrny, průměrná drsnost, velikost opakování]
const CLS = {
  metal: ['metal', 0.5, 0.1, 0.9, 0.12, 0.42, 6], wood: ['grain', 1, 0.4, 0.6, 0.35, 0.65, 5], stone: ['concrete', 1, 0.5, 0.4, 0.5, 0.92, 6], plaster: ['plaster', 1, 0.3, 0.4, 0.2, 0.94, 9],
  cloth: ['fabric', 0.9, 0.5, 0.2, 0.2, 0.95, 2.2], soil: ['soil', 0.9, 1.1, 0.3, 0.5, 0.95, 5], rock: ['rock', 0.8, 0.9, 0.4, 0.5, 0.9, 6], bark: ['bark', 1, 1, 0.3, 0.3, 0.92, 4], brick: ['brick', 1, 0.7, 0.4, 0.3, 0.9, 4.5],
};
// fotky povrchů, když si je level zapnul (SCAN.use): [jméno, zvětšení, síla barvy]
const PHOTO = { wood: ['grain', 0.8, 0.9], stone: ['concrete', 0.5, 0.9], plaster: ['plaster', 0.75, 0.8], bark: ['bark', 0.6, 0.9], brick: ['brick', 0.42, 0.9] };
const photoOf = (k) => { const p = PHOTO[k], t = p && scan.surf(p[0]); return t ? { c: t.c, n: t.n, k: p[1], w: p[2] } : null; };
const DEF = { metal: [0.42, 0], wood: [0.74, 0], stone: [0.9, 0], plaster: [0.94, 0], cloth: [0.95, 0], soil: [0.97, 0], rock: [0.9, 0], bark: [0.94, 0], brick: [0.92, 0], gloss: [0.3, 0], sign: [0.55, 0], leaf: [0.62, 0], glass: [0.05, 0] };
const SWAY = `
 { vec3 bp = position; 
 #ifdef USE_INSTANCING
   bp += instanceMatrix[3].xyz;
 #endif
   float bt = uHdTime * 1.5 + bp.x * 0.7 + bp.z * 0.9; transformed += vec3(sin(bt) + sin(bt * 2.3 + bp.y * 2.0) * 0.5, sin(bt * 1.7) * 0.3, cos(bt * 0.8)) * 0.05 * aP.y; }`;
function makeMats(tex, size, o = {}) {
  const out = {}, base = (p) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...p }); m.userData.hdInfo = { b: 1 }; m.userData.surf = 'none'; return m; };
  const wire = (m, key) => {
    const s = CLS[key], lite = level() < 2 && !['soil', 'stone', 'plaster'].includes(key), leaf = key === 'leaf', cut = leaf || key === 'sign';
    m.onBeforeCompile = (sh) => {
      const ph = s ? photoOf(key) : null, smooth = lite && (ph || key === 'metal'); Object.assign(sh.uniforms, shared);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aP; attribute vec2 aU; varying vec3 vPk; varying vec2 vUk, vWk;${leaf ? ' uniform float uHdTime;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vPk = aP; vUk = aU; vWk = vec2(position.x + position.z, position.y);${leaf ? SWAY : ''}`);
      let f = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPk; varying vec2 vUk, vWk; ${s ? 'uniform sampler2D uPkS; uniform vec4 uPkQ; uniform float uPkR; vec4 pkS;' : ''} ${ph ? 'uniform sampler2D uPkC, uPkN;' : ''}`);
      if (cut) f = f.replace('#include <map_fragment>', `
        { vec2 tx = max(abs(dFdx(vMapUv)), abs(dFdy(vMapUv))) * ${size.toFixed(1)}; float lod = max(0.0, log2(max(tx.x, tx.y) + 0.001)); vec4 c = texture2D(map, vMapUv);
          c.rgb /= mix(1.0, max(c.a, 0.12), clamp(lod, 0.0, 1.0)); c.a *= 1.0 + lod * 0.3; diffuseColor *= vec4(min(c.rgb, vec3(1.0)), c.a); }`);
      if (s) {
        sh.uniforms.uPkS = { value: surfTexture(debug.R, s[0], quality().tex) }; sh.uniforms.uPkQ = { value: new THREE.Vector4(s[1], s[2], s[3], s[4]) }; sh.uniforms.uPkR = { value: s[5] };
        if (ph) { sh.uniforms.uPkC = { value: ph.c }; sh.uniforms.uPkN = { value: ph.n }; }
        f = f.replace('#include <color_fragment>', `#include <color_fragment>
          vec4 pkM = ${lite ? 'vec4(0.5)' : 'texture2D(uHdMac, vUk * 0.16 + vWk * 0.013)'};
          ${ph ? `vec2 pu = vUk * ${ph.k.toFixed(3)}; ${key === 'wood' ? 'pu.y = 0.06 + 0.38 * abs(fract(pu.y) * 2.0 - 1.0);' : ''} pkS = ${smooth ? 'vec4(0.5, 0.5, uPkR, uPkR)' : 'texture2D(uPkN, pu)'}; diffuseColor.rgb *= mix(vec3(1.0), texture2D(uPkC, pu).rgb / 0.216, ${ph.w.toFixed(2)}); pkS.a = pkS.b;` : 'pkS = texture2D(uPkS, vUk); diffuseColor.rgb *= mix(1.0, pkS.b * 2.1, uPkQ.x);'}
          diffuseColor.rgb *= 1.0 + (pkM.r - 0.5) * uPkQ.w; float pkD = ${o.clean ? '0.0' : 'smoothstep(1.7, 0.0, vWk.y + (pkM.g - 0.5) * 1.4) * (1.0 - min(vPk.z, 1.0))'}; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.56, 0.52, 0.47), pkD * 0.75);`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vPk.x * (1.0 + (pkS.a / uPkR - 1.0) * uPkQ.z) + pkD * 0.2, 0.05, 1.0);')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPk.y * (1.0 - pkD * 0.5);')
          .replace('#include <normal_fragment_maps>', smooth ? '' : `#include <normal_fragment_maps>
          { vec2 n = pkS.xy * 2.0 - 1.0; vec3 q0 = dFdx(vViewPosition), q1 = dFdy(vViewPosition); vec2 s0 = dFdx(vUk), s1 = dFdy(vUk); vec3 a = cross(q1, normal), b = cross(normal, q0), T = a * s0.x + b * s1.x, U = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(U, U)); normal = normalize(normal - (T * n.x + U * n.y) * (d == 0.0 ? 0.0 : inversesqrt(d)) * uPkQ.y${ph ? ' * 1.6' : ''}); }`);
      } else f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPk.x;').replace('#include <metalnessmap_fragment>', leaf ? 'float metalnessFactor = 0.0;' : 'float metalnessFactor = vPk.y;');
      // list: světlo prosvítá i z druhé strany, takže odvrácená strana není černá
      if (leaf) f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.3));');
      sh.fragmentShader = f.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vPk.z;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => `b2-${s ? (lite ? (key === 'metal' ? 'lm' : 'l') : 's') : key}${o.clean ? 'c' : ''}${s && photoOf(key) ? 'f' + key : ''}${cut ? size : ''}`; return m;
  };
  for (const k in CLS) out[k] = wire(base({}), k);
  out.gloss = wire(base({}), 'gloss');
  if (tex) { out.sign = wire(base({ map: tex, alphaTest: 0.5 }), 'sign'); out.leaf = wire(base({ map: tex, alphaTest: 0.42, side: THREE.DoubleSide }), 'leaf'); }
  out.glass = wire(base({ transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 }), 'glass');
  return out;
}

// ---------- stavebnice. CELL: políčka společné textury { jméno: [x, y, šířka, výška] } v souřadnicích 2048 × 2048
export function kit(raw, { CELL = {}, draw = null, clean = false, L = null, size, chunk = 0, cast: CAST = null, recv: RECV = null } = {}) {
  const S = size || { low: 1024, med: 1024, high: 2048, ultra: 3072 }[qualityName()]; let tex = null;
  if (draw) {
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), F = '"Avenir Next", "Trebuchet MS", sans-serif';
    const D = {
      g, rnd: random(91), R: (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, O: (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); },
      T: (s, x, y, px, col, al = 'center', w = 700, mw) => { g.fillStyle = col; g.font = `${w} ${px}px ${F}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y, mw); },
      P: (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); },
      line: (pts, col, lw = 4) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); },
      cell: (n, fn) => { const [x, y, w, h] = CELL[n], k = S / 2048; g.setTransform(k, 0, 0, k, x * k, y * k); g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); fn(w, h); g.restore(); },
    };
    draw(D); tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  }
  const mats = makeMats(tex, S, { clean });
  if (L) { let had = scan.key(); L.tick(() => { const k = scan.key(); if (k !== had) { had = k; for (const n in PHOTO) mats[n].needsUpdate = true; } }); }
  const LO = level() < 2, sg = (n) => (LO && n > 7 ? Math.max(6, Math.round(n * 0.7)) : n);   // telefon: méně hustá kulatá tělesa a ploché hrany u drobných prken
  let bag = {}; const rnd = random(7), e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  function prep(cls, g, color, o = {}) {
    const n = g.attributes.position.count; if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i)); const c = new Float32Array(n * 3), p = new Float32Array(n * 3), [dr, dm] = DEF[cls]; tmpC.set(color); if (cls === 'glass') tmpC.multiplyScalar(0.22); const r = tmpC.r, gg = tmpC.g, b = tmpC.b;
    for (let i = 0; i < n; i++) { const k = o.shade ? o.shade(g.attributes.position, i) : 1; c[i * 3] = r * k; c[i * 3 + 1] = gg * k; c[i * 3 + 2] = b * k; p[i * 3] = o.rough ?? dr; p[i * 3 + 1] = cls === 'leaf' ? (o.sway ? o.sway * (g.attributes.uv.getY(i) * 0.5 + 0.5) : 0) : o.metal ?? dm; p[i * 3 + 2] = o.em ?? 0; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aP', new THREE.BufferAttribute(p, 3)); if (!g.attributes.aU) g.setAttribute('aU', g.attributes.uv.clone());
    for (const k in g.attributes) if (!['position', 'normal', 'uv', 'color', 'aP', 'aU'].includes(k)) g.deleteAttribute(k);
    return g;
  }
  function add(cls, g, color, o = {}, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g = prep(cls, g, color, o); g.applyMatrix4(m4.compose(new V3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new V3(1, 1, 1))); let key = cls; if (chunk) { g.computeBoundingBox(); const b = g.boundingBox; key += ':' + Math.floor((b.min.x + b.max.x) / 2 / chunk) + ':' + Math.floor((b.min.z + b.max.z) / 2 / chunk); } (bag[key] || (bag[key] = [])).push(g); return g; }
  const tile = (cls) => 1 / (CLS[cls] ? CLS[cls][6] : 6);
  // souřadnice povrchu: kresba vede podél nejdelší strany a u každého kusu začíná jinde
  const plan = (g, cls) => { const P = g.attributes.position, N = g.attributes.normal, u = new Float32Array(P.count * 2), s = new THREE.Box3().setFromBufferAttribute(P).getSize(new V3()).toArray(), L = s.indexOf(Math.max(...s)), k = tile(cls), a = rnd(), d = rnd(); for (let i = 0; i < P.count; i++) { let ax = 0, mx = 0; for (let j = 0; j < 3; j++) { const v = Math.abs(N.getComponent(i, j)); if (v > mx) { mx = v; ax = j; } } const r = [0, 1, 2].filter((j) => j !== ax), U = r.includes(L) ? L : r[0], W = r.find((j) => j !== U); u[i * 2] = P.getComponent(i, U) * k + a; u[i * 2 + 1] = P.getComponent(i, W) * k + d; } g.setAttribute('aU', new THREE.BufferAttribute(u, 2)); return g; };
  const wrap = (g, cls, c, h) => { const uv = g.attributes.uv, k = tile(cls), a = rnd(), u = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { u[i * 2] = uv.getY(i) * h * k + a; u[i * 2 + 1] = uv.getX(i) * c * k; } g.setAttribute('aU', new THREE.BufferAttribute(u, 2)); return g; };
  const B = {
    mats, prep, CELL, tex,
    b: (cls, x, y, z, w, h, d, color, o = {}) => add(cls, plan((LO && Math.min(w, h, d) < 0.4 ? new THREE.BoxGeometry(w, h, d) : bevelBox(w, h, d, o.r ?? Math.min(0.09, radius(w, h, d)))), cls), color, o, x, y, z, o.rx, o.ry, o.rz),
    box: (cls, x0, y0, z0, x1, y1, z1, color, o) => B.b(cls, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, color, o),
    cyl: (cls, x, y, z, r0, r1, h, color, o = {}) => add(cls, wrap(new THREE.CylinderGeometry(r1, r0, h, sg(o.seg || 14), 1, !!o.open), cls, r0 * 6.28, h), color, o, x, y + (o.mid ? 0 : h / 2), z, o.rx, o.ry, o.rz),
    sph: (cls, x, y, z, r, color, o = {}) => add(cls, wrap(new THREE.SphereGeometry(r, sg(o.seg || 16), sg(o.seg2 || 11)).scale(o.sx || 1, o.sy || 1, o.sz || 1), cls, r * 6.28, r * 3.14), color, o, x, y, z, o.rx, o.ry, o.rz),
    bar(cls, a, b, r, color, o = {}) { const A = new V3(...a), C = new V3(...b), h = A.distanceTo(C); if (h < 1e-4) return; const g = wrap(new THREE.CylinderGeometry(o.r1 ?? r, r, h, sg(o.seg || 8), 1, !!o.open), cls, r * 6.28, h); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UPV, C.clone().sub(A).normalize())); A.add(C).multiplyScalar(0.5); add(cls, g, color, o, A.x, A.y, A.z); },
    // hranol mezi dvěma body, w do strany, h nahoru
    beam(cls, a, b, w, h, color, o = {}) { const A = new V3(...a), C = new V3(...b), l = A.distanceTo(C), g = plan((LO ? new THREE.BoxGeometry(w, h, l) : bevelBox(w, h, l, o.r ?? Math.min(0.06, w * 0.2))), cls), z = C.clone().sub(A).normalize(), x = new V3().crossVectors(UPV, z); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const y = new V3().crossVectors(z, x); g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z)); A.add(C).multiplyScalar(0.5); add(cls, g, color, o, A.x, A.y, A.z); },
    tube(cls, pts, r, color, o = {}) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), !!o.closed), s = sg(o.steps || 20), n = sg(o.seg || 8), g = new THREE.TubeGeometry(c, s, 1, n, !!o.closed), P = g.attributes.position, ctr = new V3(); for (let i = 0; i < P.count; i++) { const t = Math.floor(i / (n + 1)) / s; c.getPointAt(Math.min(1, t), ctr); const k = typeof r === 'function' ? r(t) : r; P.setXYZ(i, ctr.x + (P.getX(i) - ctr.x) * k, ctr.y + (P.getY(i) - ctr.y) * k, ctr.z + (P.getZ(i) - ctr.z) * k); } add(cls, wrap(g, cls, 2, c.getLength()), color, o, o.x || 0, o.y || 0, o.z || 0, 0, o.ry || 0, 0); },
    lathe: (cls, prof, x, y, z, color, o = {}) => add(cls, wrap(new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(...p)), sg(o.seg || 28)), cls, 6, prof[prof.length - 1][1] || 1), color, o, x, y, z, o.rx, o.ry, o.rz),
    torus: (cls, x, y, z, R, r, color, o = {}) => add(cls, wrap(new THREE.TorusGeometry(R, r, LO ? sg(o.seg2 || 5) : o.seg2 || 6, sg(o.seg || 22), o.arc || PI * 2), cls, r * 6.28, R * 6.28), color, o, x, y, z, o.rx, o.ry, o.rz),
    geo: (cls, g, color, o = {}) => add(cls, cls === 'leaf' || cls === 'sign' ? g : plan(g, cls), color, o, o.x, o.y, o.z, o.rx, o.ry, o.rz),
    // přemapuje uv celé geometrie na políčko textury
    cell(g, name, pad = 2) { const [cx, cy, cw, ch] = CELL[name], uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + pad + uv.getX(i) * (cw - pad * 2)) / 2048, 1 - (cy + pad + (1 - uv.getY(i)) * (ch - pad * 2)) / 2048); return g; },
    sign: (name, x, y, z, w, h, ry = 0, o = {}) => add(o.cls || 'sign', B.cell(new THREE.PlaneGeometry(w, h), name), o.color ?? 0xffffff, o, x, y, z, o.rx, ry, o.rz),
    // list nebo lístek: [šířka, délka], roste z počátku nahoru po ose y a ohýbá se k +z
    card(name, w, h, { bend = 0.6, cup = 0.15, ruffle = 0, nx = 2, ny = 3, seed = 0 } = {}) { const g = new THREE.PlaneGeometry(w, h, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / h + 0.5, u = p.getX(i) / w * 2, a = bend * v; p.setXYZ(i, p.getX(i), h * (bend ? Math.sin(a) / bend : v) + Math.sin(v * 15 + u * 4 + seed) * ruffle * Math.abs(u), h * (bend ? (1 - Math.cos(a)) / bend : 0) - u * u * w * cup + Math.cos(v * 13 + seed * 2 + u * 3) * ruffle * Math.abs(u)); } g.computeVertexNormals(); return B.cell(g, name); },
    // spojí připravené díly do jedné geometrie pro hromadné kreslení
    one: (cls, parts) => mergeGeometries(parts.map(([g, color, o]) => prep(cls, g, color, o))),
    many(cls, geo, list, { shadow = true, to = raw } = {}) { const im = new THREE.InstancedMesh(geo, mats[cls], list.length), O = new THREE.Object3D(); O.rotation.order = 'YXZ'; list.forEach((p, i) => { O.position.set(p[0], p[1], p[2]); O.rotation.set(p[5] || 0, p[3] || 0, p[6] || 0); const k = p[4] ?? 1; if (Array.isArray(k)) O.scale.set(...k); else O.scale.setScalar(k); O.updateMatrix(); im.setMatrixAt(i, O.matrix); im.setColorAt(i, tmpC.setHex(p[7] ?? 0xffffff)); }); im.castShadow = shadow && (!CAST || CAST.includes(cls)); im.receiveShadow = !RECV || RECV.includes(cls); im.userData.hdSkip = true; im.computeBoundingSphere(); to(im); return im; },
    done(to = raw, cast = true) { const out = []; for (const k in bag) { const g = mergeGeometries(bag[k]); bag[k].forEach((x) => x.dispose()); const m = new THREE.Mesh(g, mats[k.split(':')[0]]); m.castShadow = cast && !k.startsWith('glass') && !k.startsWith('soil') && (!CAST || CAST.includes(k.split(':')[0])); m.receiveShadow = !RECV || RECV.includes(k.split(':')[0]); m.userData.hdSkip = true; to(m); out.push(m); } bag = {}; return out; },
  };
  if (chunk) { const all = B.many; B.many = (cls, geo, list, o) => { const by = {}; for (const p of list) { const k = Math.floor(p[0] / chunk) + ':' + Math.floor(p[2] / chunk); (by[k] || (by[k] = [])).push(p); } return Object.values(by).map((l) => all(cls, geo, l, o)); }; }
  return B;
}

// =====================================================================================================
// Zahrada
const CELL = {
  kale: [0, 0, 512, 512], frond: [512, 0, 320, 640], tom: [832, 0, 384, 512], ivy: [1216, 0, 256, 256], sunf: [1472, 0, 384, 384], ger: [1216, 256, 256, 256], win: [1472, 384, 288, 384], win2: [1760, 384, 288, 384], white: [1880, 20, 150, 150], lily: [1860, 190, 180, 180],
  home: [0, 512, 512, 128], num: [0, 640, 128, 96], t0: [128, 640, 192, 80], t1: [320, 640, 192, 80], t2: [512, 640, 192, 80], t3: [704, 640, 192, 80], t4: [896, 640, 192, 80], tiles: [0, 768, 512, 512], soup: [512, 768, 384, 384], strap: [1100, 530, 110, 230],
};
export function leafShape(D, w, h, pts, fill) { const { g } = D; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h))); g.closePath(); g.fillStyle = fill; g.fill(); }
function drawGarden(D) {
  const { g, rnd, R, O, T, line, cell } = D;
  const blob = (w, h, n, f) => Array.from({ length: n }, (_, i) => f(i / n * PI * 2));
  // zelný list: kadeřavý okraj, bílá střední žíla a síť žilek
  cell('kale', (w, h) => {
    const edge = (k) => blob(w, h, 90, (a) => { const r = k * (0.47 + Math.sin(a * 9) * 0.012 + Math.sin(a * 23 + 1) * 0.011 + Math.sin(a * 5 + 2) * 0.012), x = 0.5 + Math.cos(a) * r * (0.98 - Math.max(0, Math.sin(a)) * 0.34), y = 0.5 + Math.sin(a) * r; return [x, y]; });
    const q = g.createRadialGradient(w / 2, h * 0.62, 20, w / 2, h / 2, w * 0.55); q.addColorStop(0, '#b9c9a0'); q.addColorStop(0.5, '#8fae84'); q.addColorStop(1, '#7b9f7c'); leafShape(D, w, h, edge(1), q); g.save(); g.clip();
    for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(222,236,205,.10)' : 'rgba(40,74,48,.10)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 8 + rnd() * 26, 5 + rnd() * 15, rnd() * 3, 0, 7); g.fill(); }
    const vein = (x, y, a, l, lw, d) => { let px = x, py = y; const n = 9, pts = [[px, py]]; for (let i = 0; i < n; i++) { a += (rnd() - 0.5) * 0.12 + (a > -PI / 2 ? -0.02 : 0.02); px += Math.cos(a) * l / n; py += Math.sin(a) * l / n; pts.push([px, py]); if (d && i % 2) vein(px, py, a + (i % 4 < 2 ? 0.75 : -0.75), l * 0.42, lw * 0.42, d - 1); } g.globalAlpha = 0.35 + d * 0.2; line(pts, 'rgba(50,82,54,.5)', lw * 2.2); line(pts, '#dfe9cf', lw); g.globalAlpha = 1; };
    for (let i = 0; i < 8; i++) { const y = h * (0.9 - i * 0.095); for (const s of [-1, 1]) vein(w / 2, y, -PI / 2 + s * (1.05 - i * 0.07), w * (0.52 - i * 0.03), 5 - i * 0.35, 2); }
    D.P([[w / 2 - 17, h], [w / 2 + 17, h], [w / 2 + 2.5, h * 0.12], [w / 2 - 2.5, h * 0.12]], '#eef2dd'); g.restore();
  });
  const teeth = (cx, cy, a, l, wd, col, col2) => { g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath(); g.moveTo(0, 0); const n = 7; for (let i = 1; i <= n; i++) { const u = i / n, b = Math.sin(Math.min(1, u * 1.08 + 0.05) * PI) * wd; g.lineTo(b * 0.78, -l * (u - 0.07)); g.lineTo(b, -l * (u - 0.02)); } g.lineTo(0, -l); for (let i = n; i >= 1; i--) { const u = i / n, b = Math.sin(Math.min(1, u * 1.08 + 0.05) * PI) * wd; g.lineTo(-b, -l * (u - 0.02)); g.lineTo(-b * 0.78, -l * (u - 0.07)); } g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = col2; g.lineWidth = Math.max(1.5, wd * 0.09); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * 0.94); for (let i = 1; i < 6; i++) for (const s of [-1, 1]) { g.moveTo(0, -l * i * 0.14); g.lineTo(s * wd * 0.72, -l * (i * 0.14 + 0.1)); } g.stroke(); g.restore(); };
  // mrkvová nať: trojitě zpeřený list
  cell('frond', (w, h) => { const sprig = (x, y, a, l, d) => { const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; line([[x, y], [ex, ey]], ['#6f9a44', '#5c8d3c', '#6f9f45', '#7fae50'][d], [5, 7, 3.4, 5][d] * (d ? 1 : 1.2)); if (d > 2) return; const n = d ? 5 : 9; for (let i = 1; i <= n; i++) { const u = 0.16 + i / n * 0.84, k = (1 - Math.abs(u - 0.42) * 0.95) * (d ? 0.5 : 0.44); for (const s of [-1, 1]) sprig(x + Math.cos(a) * l * u, y + Math.sin(a) * l * u, a + s * (0.85 + rnd() * 0.25), l * k, d + 1 + (d === 1 ? 1 : 0)); } }; sprig(w / 2, h - 4, -PI / 2, h * 0.93, 0); });
  // rajčatový list: lichozpeřený, zubaté lístky
  cell('tom', (w, h) => { line([[w / 2, h], [w / 2 + 6, h * 0.5], [w / 2, 110]], '#6b8a42', 9); for (let i = 0; i < 4; i++) { const y = h * (0.86 - i * 0.17); for (const s of [-1, 1]) { teeth(w / 2, y, s * (1.15 - i * 0.1), 158 - i * 14, 44 - i * 2, s > 0 ? '#4f7c36' : '#578640', '#8fae68'); if (i < 3) teeth(w / 2, y - 38, s * 1.3, 56, 17, '#5d8c44', '#8fae68'); } } teeth(w / 2, 168, 0.05, 160, 50, '#56853c', '#93b36c'); });
  cell('ivy', (w, h) => { const P = [[0.5, 1], [0.42, 0.8], [0.16, 0.9], [0.2, 0.68], [0.02, 0.5], [0.24, 0.44], [0.2, 0.2], [0.4, 0.28], [0.5, 0.02], [0.6, 0.28], [0.8, 0.2], [0.76, 0.44], [0.98, 0.5], [0.8, 0.68], [0.84, 0.9], [0.58, 0.8]]; leafShape(D, w, h, P, '#587f37'); for (const [x, y] of [[0.5, 0.05], [0.06, 0.5], [0.94, 0.5], [0.22, 0.22], [0.78, 0.22], [0.2, 0.86], [0.8, 0.86]]) line([[w / 2, h * 0.8], [x * w, y * h]], 'rgba(165,190,110,.75)', 4); });
  cell('sunf', (w) => { const m = w / 2; for (let k = 0; k < 2; k++) for (let i = 0; i < 22; i++) { g.save(); g.translate(m, m); g.rotate((i + k * 0.5) / 22 * PI * 2); g.fillStyle = k ? ['#f3bb1c', '#f7c832', '#eeb014'][i % 3] : '#d4930f'; g.beginPath(); g.ellipse(0, -m * 0.66, 15, m * (0.33 - rnd() * 0.05), 0, 0, 7); g.fill(); g.restore(); } O(m, m, m * 0.45, '#3a2413'); for (let i = 0; i < 420; i++) { const r = Math.sqrt(i / 420) * m * 0.44, a = i * 2.39996; O(m + Math.cos(a) * r, m + Math.sin(a) * r, 3.1, i < 120 ? '#5a4a20' : i % 2 ? '#6b4520' : '#2a180c'); } });
  cell('ger', (w) => { for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 12 + Math.sqrt(i) * 19, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r; for (let k = 0; k < 5; k++) O(x + Math.cos(k * 1.257 + i) * 11, y + Math.sin(k * 1.257 + i) * 11, 9.5, ['#c92a3c', '#d83a4c', '#b82034'][i % 3]); O(x, y, 4, '#f4b6b0'); } });
  // okna: tma uvnitř, záclona a odraz oblohy
  for (const [n, v] of [['win', 0], ['win2', 1]]) cell(n, (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#5f7482'); q.addColorStop(0.5, '#3c464b'); q.addColorStop(1, '#28292a'); g.fillStyle = q; g.fillRect(0, 0, w, h); if (v) { R(w * 0.62, h * 0.55, 40, 60, '#4f3a28'); O(w * 0.62 + 20, h * 0.5, 26, '#52653a'); } for (const s of [0, 1]) for (let i = 0; i < 9; i++) { const x = s ? w - 12 - i * 10 : i * 10; g.fillStyle = i % 2 ? 'rgba(236,232,220,.86)' : 'rgba(204,200,190,.86)'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 12, 0); g.quadraticCurveTo(x + 12, h * 0.6, s ? x + 12 + i * 2 : x + 12 - i * 4, h); g.lineTo(s ? x + i * 2 : x - i * 4, h); g.fill(); } for (let i = 0; i < 29; i++) R(i * 10, 0, 7, 62 + (i % 2) * 7, 'rgba(240,237,228,.9)'); g.fillStyle = 'rgba(190,214,232,.16)'; D.P([[0, h * 0.5], [w, h * 0.1], [w, h * 0.42], [0, h * 0.82]], 'rgba(200,222,238,.14)'); });
  cell('white', (w, h) => R(0, 0, w, h, '#fff')); cell('strap', (w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#4b7a48'); q.addColorStop(0.5, '#8fb488'); q.addColorStop(1, '#45743f'); D.P([[w * 0.16, h], [w * 0.84, h], [w * 0.8, h * 0.45], [w / 2, 0], [w * 0.2, h * 0.45]], q); });
  cell('lily', (w) => { const m = w / 2; g.fillStyle = '#4f7a3a'; g.beginPath(); g.moveTo(m, m); g.arc(m, m, m - 3, 0.25, 6.1); g.closePath(); g.fill(); for (let i = 1; i < 14; i++) line([[m, m], [m + Math.cos(0.25 + i * 0.42) * (m - 8), m + Math.sin(0.25 + i * 0.42) * (m - 8)]], 'rgba(150,180,100,.5)', 2.5); });
  cell('home', (w, h) => { R(0, 0, w, h, '#28517f'); g.strokeStyle = '#f4f1e6'; g.lineWidth = 7; g.strokeRect(11, 11, w - 22, h - 22); T('U babičky', w / 2, h / 2 + 4, 74, '#f8f5ea', 'center', 800); });
  cell('num', (w, h) => { R(0, 0, w, h, '#a8302a'); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(7, 7, w - 14, h - 14); T('12', w / 2, h / 2 + 3, 58, '#fff', 'center', 800); });
  ['Mrkev', 'Zelí', 'Rajčata', 'Cibule', 'Salát'].forEach((s, i) => cell('t' + i, (w, h) => { R(0, 0, w, h, '#cdb083'); for (let k = 0; k < 14; k++) R(0, rnd() * h, w, 1 + rnd() * 2, 'rgba(110,76,40,.25)'); T(s, w / 2, h / 2 + 2, 42, '#3a2a1c', 'center', 700); }));
  // pálené tašky
  cell('tiles', (w, h) => { R(0, 0, w, h, '#5c2a1c'); for (let r = 0; r < 12; r++) for (let c = -1; c < 11; c++) { const x = c * 51.2 + (r % 2) * 25.6, y = r * 42.7, v = rnd(); g.fillStyle = `rgb(${150 + v * 46},${72 + v * 30},${48 + v * 20})`; g.beginPath(); g.moveTo(x + 1.5, y - 20); g.lineTo(x + 49.5, y - 20); g.lineTo(x + 49.5, y + 24); g.quadraticCurveTo(x + 25, y + 46, x + 1.5, y + 24); g.fill(); g.strokeStyle = 'rgba(40,14,8,.55)'; g.lineWidth = 2.5; g.stroke(); } });
  cell('soup', (w) => { R(0, 0, w, w, '#b8742a'); for (let i = 0; i < 60; i++) { g.globalAlpha = 0.35; O(rnd() * w, rnd() * w, 5 + rnd() * 20, i % 2 ? '#d99a3e' : '#9c5a1e'); } g.globalAlpha = 1; for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * w; if (i % 4 === 0) { O(x, y, 15, '#d9681a'); O(x, y, 9, '#eb8a35'); } else if (i % 4 === 1) D.P([[x, y], [x + 24, y + 6], [x + 20, y + 24], [x - 4, y + 18]], '#e6cf8d'); else if (i % 4 === 2) O(x, y, 9, '#7fa34a'); else R(x, y, 17, 6, '#4f7f35'); } });
}

// zelenina ze skutečných tvarů; každá je z jednoho až dvou kusů
const lobed = (r, n, k, sy, dent = 0.25, seg = 30) => { const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.6)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / r, z = p.getZ(i), a = Math.atan2(z, x), c = Math.hypot(x, z) / r, m = 1 - k * (0.5 - 0.5 * Math.cos(a * n)) * (0.35 + 0.65 * Math.abs(y)); p.setXYZ(i, x * m, (y - dent * Math.exp(-c * c * 9) * Math.sign(y) * (y > 0 ? 1 : 0.5)) * r * sy, z * m); } g.computeVertexNormals(); return g; };
function cabbageParts(B, Q, head = true, base = 0xffffff) {
  const out = [], rnd = random(17), nx = Q > 1 ? 6 : 3, ny = Q > 1 ? 7 : 3, put = (g, c, o) => out.push([g, c, { rough: 0.5, ...o }]);
  const ring = (n, w, h, tilt, r, y, c, o = {}) => { for (let i = 0; i < n; i++) { const g = B.card('kale', w * (0.92 + rnd() * 0.16), h * (0.92 + rnd() * 0.16), { bend: o.bend ?? 0.9, cup: o.cup ?? 0.16, ruffle: o.ruffle ?? 0.045, nx, ny, seed: i * 2 + n }); g.rotateX(tilt + (rnd() - 0.5) * 0.18).translate(0, y, r).rotateY(i / n * 6.283 + tilt * 3 + rnd() * 0.25); put(g, c); } };
  if (head) {
    ring(7, 1.15, 1.15, 0.95, 0.1, 0.06, 0x9db39a, { bend: 0.35 }); ring(6, 1.05, 1.02, 0.5, 0.16, 0.08, 0xb4c9a4, { bend: -0.25, cup: -0.22 });
    // hlávka: listy ovinuté kolem koule
    for (let i = 0; i < 6; i++) { const R = 0.47 + i * 0.012, g = new THREE.PlaneGeometry(1, 1, nx, ny + 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const u = p.getX(j) * 2, v = p.getY(j) + 0.5, th = 2.35 - v * (2.5 + (i % 2) * 0.3), ph = u * 1.15, k = R * (1 + (v > 0.85 ? (v - 0.85) * 0.5 : 0) + Math.sin(v * 9 + u * 5 + i) * 0.012); p.setXYZ(j, Math.sin(ph) * Math.sin(th) * k, 0.5 + Math.cos(th) * k * 0.9, Math.cos(ph) * Math.sin(th) * k); } g.computeVertexNormals(); B.cell(g, 'kale', 30); g.rotateX((rnd() - 0.5) * 0.25).rotateY(i * 2.4); put(g, 0xd3e0b6); }
  } else { ring(7, 0.95, 0.85, 1.05, 0.05, 0.03, base, { ruffle: 0.08, bend: 0.3 }); ring(6, 0.8, 0.78, 0.65, 0.06, 0.06, base, { ruffle: 0.09, bend: 0.5 }); ring(5, 0.6, 0.62, 0.25, 0.05, 0.08, base, { ruffle: 0.08, bend: 0.7 }); }
  return out;
}

export function makeGarden(L, { BEDS, BW, BD, BH }) {
  const Q = level(), B = kit(L.raw, { CELL, draw: drawGarden, L, chunk: 56, cast: Q > 1 ? null : ['wood', 'gloss'], recv: Q > 1 ? null : ['soil', 'stone', 'plaster'] }), C = kit(null, { clean: true, cast: Q > 1 ? null : ['gloss', 'metal', 'stone', 'wood', 'cloth'] }), rnd = random(23), E = PI / 2, garden = { B };
  C.mats.leaf = B.mats.leaf; C.mats.sign = B.mats.sign; C.cell = B.cell; C.card = B.card;
  const PLANK = 0x8d7355, GREY = 0x8b8073, WHITE = 0xe9e5da, GREEN = 0x3d6b38, IRON = 0x33373a, ZINC = 0x98a0a5;

  // ---------- záhony: prkna s kolíky, nakypřená hlína v řádcích
  const soilGeo = (x, z, s) => { const w = BW - 0.5, d = BD - 0.5, g = new THREE.PlaneGeometry(w, d, Q > 1 ? 44 : 26, Q > 1 ? 34 : 22).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i) + w / 2, Z = p.getZ(i) + d / 2, a = X + x, b = Z + z, edge = Math.min(1, Math.min(X, w - X, Z, d - Z) * 1.4); p.setY(i, (Math.cos((Z - 1.35) / 2.4 * 2 * PI) * 0.1 + Math.sin(a * 3.1 + b * 1.7) * 0.035 + Math.sin(a * 6.3 - b * 5.1 + s) * 0.03 + Math.sin(a * 11 + b * 9) * 0.018) * edge); } g.computeVertexNormals(); return g; };
  garden.bed = (x, z, kind, i) => {
    B.geo('soil', soilGeo(x, z, i), 0x4b3727, { x: x + BW / 2, y: BH + 0.02, z: z + BD / 2 });
    for (const q of [z + 0.13, z + BD - 0.13]) for (const [y, h] of [[0.02, 0.42], [0.45, 0.4]]) B.box('wood', x, y, q - 0.13, x + BW, y + h, q + 0.13, [PLANK, GREY][(i + (y > 0.1)) % 2], { r: 0.03, rough: 0.85 });
    for (const q of [x + 0.13, x + BW - 0.13]) for (const [y, h] of [[0.02, 0.42], [0.45, 0.4]]) B.box('wood', q - 0.13, y, z + 0.26, q + 0.13, y + h, z + BD - 0.26, [GREY, PLANK][(i + (y > 0.1)) % 2], { r: 0.03, rough: 0.85 });
    for (const a of [x + 0.42, x + BW - 0.42]) for (const b of [z + 0.42, z + BD - 0.42]) B.box('wood', a - 0.16, 0, b - 0.16, a + 0.16, BH + 0.32, b + 0.16, 0x7b6246, { r: 0.05 });
    const t = { leaf: [0, 3, 4][Math.floor(i / 3)], cabbage: 1, tomato: 2 }[kind], tx = x + (i % 2 ? 1.1 : BW - 1.1), tz = z + BD - 0.55; B.cyl('wood', tx, BH - 0.1, tz, 0.06, 0.06, 0.85, 0x9a7a52, { seg: 6 }); B.b('wood', tx, BH + 0.78, tz, 1.25, 0.52, 0.07, 0xb89a6c, { r: 0.02, rx: -0.2 }); B.sign('t' + t, tx, BH + 0.785, tz + 0.045, 1.18, 0.48, 0, { rx: -0.2, rough: 0.9 });
  };
  garden.crops = (crops) => {
    const spin = () => rnd() * 6.283, kinds = [[], [], []]; for (const p of crops.leaf) kinds[p[2] < 0 ? (p[0] < 0 ? 0 : 1) : 2].push(p);
    B.many('leaf', B.one('leaf', cabbageParts(B, Q)), crops.cabbage.map(([x, y, z]) => [x, y + 0.02, z, spin(), 0.92 + rnd() * 0.3]));
    // mrkev: nať a oranžové hlavičky nad hlínou
    const fr = []; for (let i = 0; i < 9; i++) { const g = B.card('frond', 0.62, 1.3 + (i % 3) * 0.2, { bend: 0.7 + (i % 2) * 0.4, cup: 0.2, nx: 2, ny: 4 }); g.rotateX(0.18 + (i % 3) * 0.16).translate(0, 0, 0.05).rotateY(i * 2.4); fr.push([g, i % 2 ? 0xe8f0d8 : 0xffffff, { sway: 1.2 }]); }
    const row = (l, n, d) => l.flatMap(([x, y, z]) => Array.from({ length: n }, (_, i) => [x + (i - (n - 1) / 2) * d + (rnd() - 0.5) * 0.12, y + 0.06, z + (rnd() - 0.5) * 0.25, spin(), 0.75 + rnd() * 0.35]));
    const car = row(kinds[0], 2, 0.85); B.many('leaf', B.one('leaf', fr), car); for (const [x, y, z] of car) B.lathe('gloss', [[0, 0.16], [0.09, 0.15], [0.17, 0.08], [0.19, -0.02], [0.16, -0.14]].reverse(), x, y + 0.02, z, 0xd86f1e, { seg: 10, rough: 0.55 });
    // cibule: cibulka napůl v hlíně a trubkové listy
    const on = []; for (let i = 0; i < 7; i++) { const g = B.card('strap', 0.17, 1.15 + (i % 3) * 0.28, { bend: i % 3 === 2 ? 1.5 : 0.4, cup: 0.5, nx: 2, ny: 4 }); g.rotateX(0.1 + (i % 3) * 0.1).translate(0, 0.14, 0.03).rotateY(i * 2.4); on.push([g, 0xe4f0e0, { sway: 0.8, rough: 0.5 }]); }
    const oni = row(kinds[1], 2, 0.9); B.many('leaf', B.one('leaf', on), oni); for (const [x, y, z] of oni) B.lathe('gloss', [[0.14, -0.12], [0.21, 0], [0.2, 0.08], [0.1, 0.17], [0.05, 0.28]], x, y, z, 0xc08a48, { seg: 12, rough: 0.42 });
    const sal = B.one('leaf', cabbageParts(B, Q, false)); B.many('leaf', sal, kinds[2].map(([x, y, z], i) => [x, y + 0.03, z, spin(), 1.02 + rnd() * 0.25, 0, 0, i % 3 === 2 ? 0xc07a72 : 0xd6ee7c]));
    // rajčata u kůlu
    const tl = [], tm = random(5); for (let i = 0; i < (Q > 1 ? 26 : 20); i++) { const y = 0.35 + i * (2.5 / 26) * (Q > 1 ? 1 : 1.3), k = 1 - Math.abs(y - 1.3) * 0.18, g = B.card('tom', 0.95 * k, 1.2 * k, { bend: 1.1, cup: 0.12, nx: 2, ny: 3 }); g.rotateX(0.75 + tm() * 0.45).translate(0, y, 0.06).rotateY(i * 2.4); tl.push([g, [0xffffff, 0xe6f0d0, 0xd2dcb8][i % 3], { sway: 0.7 }]); }
    B.many('leaf', B.one('leaf', tl), crops.tomato.map(([x, y, z]) => [x, y, z, spin(), 1]));
    const tom = lobed(0.27, 6, 0.07, 0.86, 0.22, Q > 1 ? 22 : 12);
    for (const [x, y, z] of crops.tomato) { B.cyl('wood', x, y - 0.1, z, 0.07, 0.06, 3.5, 0x9c7c54, { seg: 7 }); B.tube('gloss', [[x + 0.12, y, z], [x + 0.06, y + 1.2, z + 0.1], [x - 0.08, y + 2.2, z], [x + 0.02, y + 3, z]], (t) => 0.06 - t * 0.03, 0x6f8c45, { steps: 8, seg: 6, rough: 0.7 }); for (const h of [1.1, 2.1]) B.torus('cloth', x, y + h, z, 0.12, 0.022, 0xcdbd96, { rx: E, seg: 10, seg2: 4 });
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const a = i * 1.7, q = k * 2.1, px = x + Math.cos(a) * 0.55 + Math.cos(q) * 0.22, py = y + 0.72 + i * 0.5 - k * 0.2, pz = z + Math.sin(a) * 0.55 + Math.sin(q) * 0.22, s = 1 - k * 0.13; B.geo('gloss', tom.clone().scale(s, s, s), i === 3 || (i === 2 && k === 2) ? [0x8fa83c, 0xd9802a, 0xb6b04a][k] : [0xb81d12, 0xc4281a, 0xcf3c1e][k], { x: px, y: py, z: pz, ry: q, rough: 0.24 }); for (let c = 0; c < 5; c++) { const g = B.card('strap', 0.07, 0.24, { bend: 1.4, cup: 0, nx: 1, ny: 2 }); g.rotateX(0.9).rotateY(c * 1.257); B.geo('leaf', g, 0x9ab878, { x: px, y: py + 0.2 * s, z: pz }); } } }
    // hrudky a kamínky
    const clod = new THREE.IcosahedronGeometry(0.11, 0), list = []; for (const [x, z] of BEDS) for (let i = 0; i < [14, 26, 40, 60][Q]; i++) list.push([x + 0.6 + rnd() * (BW - 1.2), BH + 0.02, z + 0.6 + rnd() * (BD - 1.2), spin(), [0.5 + rnd(), 0.4 + rnd() * 0.5, 0.5 + rnd()], rnd() * 3, 0, rnd() < 0.08 ? 0xd8d0c0 : 0x9a8a7a]); B.many('soil', B.one('soil', [[clod, 0x705239, {}]]), list, { shadow: Q > 1 });
  };

  // ---------- plot z ošlehaných prken, sloupky a slunečnice za ním
  garden.fence = (planks, hs) => {
    const tint = [0xa08c74, 0x93816c, 0xab977c, 0x8c7c6a, 0x9c8260];
    planks.forEach(([x, z, a], i) => { const h = 7.2 + hs[i] * 0.5, lean = (rnd() - 0.5) * 0.018, c = tint[Math.floor(rnd() * 5)], sh = new THREE.Shape(); sh.moveTo(-0.49, 0.12); sh.lineTo(0.49, 0.12); sh.lineTo(0.49, h - 0.5); sh.quadraticCurveTo(0.45, h, 0, h + 0.06); sh.quadraticCurveTo(-0.45, h, -0.49, h - 0.5); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -0.08); B.geo('wood', g, c, { x, z, ry: a ? 0 : E, rz: lean, rough: 0.88 });
      if (Q > 1) for (const y of [1.8, 5.8]) B.cyl('metal', a ? x + 0.2 : x - Math.sign(x) * 0.09, y + (rnd() - 0.5) * 0.1, a ? z - 0.09 : z + 0.2, 0.035, 0.035, 0.03, 0x5d5a56, { seg: 5, mid: true, rx: a ? E : 0, rz: a ? 0 : E, metal: 0.7 }); });
    for (const y of [1.6, 5.6]) { B.box('wood', -42, y, 34.1, 42, y + 0.45, 34.36, 0x7d6a54); for (const x of [-42.35, 42.1]) B.box('wood', x, y, -27, x + 0.25, y + 0.45, 34, 0x7d6a54); }
    for (let x = -42; x <= 42; x += 10.5) B.box('wood', x - 0.25, 0, 34.36, x + 0.25, 7.3, 34.86, 0x74624e); for (let z = -27; z <= 34; z += 10.1) for (const s of [-1, 1]) B.box('wood', s * 42.6 - 0.25, 0, z - 0.25, s * 42.6 + 0.25, 7.3, z + 0.25, 0x74624e);
    const sun = (k) => { const P = []; for (let i = 0; i < 9; i++) { const g = B.card('ivy', 1.15, 1.3, { bend: 0.9, cup: 0.2, nx: 2, ny: 2 }); g.rotateX(1.05).translate(0, 1.3 + i * 0.78, 0.1).rotateY(i * 2.4); P.push([g, 0xd8e2b8, { sway: 1.2 }]); } const st = new THREE.CylinderGeometry(0.07, 0.11, 8.6, 6).translate(0, 4.3, 0); B.cell(st, 'white', 20); P.push([st, 0x6f8c46, {}]); const hd = new THREE.CircleGeometry(1.05, 18); hd.rotateX(0.28).translate(0, 8.75, 0.3); B.cell(hd, 'sunf'); P.push([hd, 0xffffff, { sway: 0.3 }]); const bk = new THREE.SphereGeometry(0.5, 10, 6, 0, 6.3, 0, 1.6).rotateX(-E + 0.28).translate(0, 8.74, 0.27); B.cell(bk, 'white', 20); P.push([bk, 0x5f7d3a, {}]); return B.one('leaf', P); };
    const S = []; for (const [x, z, a] of [[-31, 35.9, PI], [-28.9, 36.4, PI], [-26.6, 35.8, PI], [16.5, 36, PI], [18.8, 36.3, PI], [21.3, 35.8, PI], [23.4, 36.5, PI], [43.9, 14, -E], [44.2, 16.3, -E], [43.9, 18.5, -E], [-44, -3, E], [-44.2, -5.4, E]]) S.push([x, 0, z, a + (rnd() - 0.5) * 0.5, 0.95 + rnd() * 0.2]); B.many('leaf', sun(), S);
  };

  // ---------- dům ze strany zahrady: okna s rámy a záclonami, sokl, dveře, okapy, popínavka
  const window_ = (x0, y0, x1, y1, v, box) => {
    const z = -28, w = x1 - x0, cx = (x0 + x1) / 2; B.sign(v ? 'win2' : 'win', cx, (y0 + y1) / 2, z + 0.05, w, y1 - y0, 0, { rough: 0.07 });
    for (const [a, b, c, d] of [[x0 - 0.42, y0 - 0.42, x0, y1 + 0.42], [x1, y0 - 0.42, x1 + 0.42, y1 + 0.42], [x0, y1, x1, y1 + 0.42], [x0, y0 - 0.42, x1, y0]]) B.box('plaster', a, b, z, c, d, z + 0.16, 0xe8e2d4, { r: 0.03 });
    for (const [a, b, c, d] of [[x0, y0, x0 + 0.24, y1], [x1 - 0.24, y0, x1, y1], [x0, y1 - 0.24, x1, y1], [x0, y0, x1, y0 + 0.28], [cx - 0.17, y0, cx + 0.17, y1], [x0, y1 - 1.75, x1, y1 - 1.57]]) B.box('wood', a, b, z + 0.02, c, d, z + 0.24, WHITE, { r: 0.04, rough: 0.45 });
    B.cyl('metal', cx + 0.02, y0 + (y1 - y0) * 0.42, z + 0.3, 0.05, 0.05, 0.42, 0xb9b4a6, { seg: 8, metal: 0.6 }); B.b('stone', cx, y0 - 0.55, z + 0.42, w + 1.3, 0.24, 0.95, 0xb9b2a4, { r: 0.05, rx: 0.06 });
    if (box) { B.b('wood', cx, y0 - 0.05, z + 0.62, w * 0.92, 0.72, 0.62, 0x7a4f32, { r: 0.05 }); B.b('soil', cx, y0 + 0.28, z + 0.62, w * 0.88, 0.1, 0.5, 0x3a2a1e); for (let i = 0; i < w * 5; i++) { const px = x0 + 0.5 + rnd() * (w - 1), g = B.card('ivy', 0.5, 0.5, { bend: 0.8, nx: 1, ny: 2 }); g.rotateX(0.4 + rnd() * 1.1).rotateY((rnd() - 0.5) * 3); B.geo('leaf', g, 0xbfd49c, { x: px, y: y0 + 0.3, z: z + 0.66, sway: 0.5 }); } for (let i = 0; i < w * 3; i++) { const px = x0 + 0.5 + rnd() * (w - 1); for (let k = 0; k < 2; k++) { const g = B.cell(new THREE.PlaneGeometry(0.6, 0.6), 'ger'); g.rotateY(k * 1.5 - 0.7).rotateX(-0.25); B.geo('leaf', g, 0xffffff, { x: px, y: y0 + 0.75 + (i % 3) * 0.14, z: z + 0.72 + (i % 2) * 0.16, sway: 0.5 }); } } }
  };
  garden.house = () => {
    window_(-20, 5, -14, 11, 0, true); window_(12, 5, 20, 11, 1, true); window_(-18, 15, -13, 20, 0); window_(-2, 15, 4, 20, 1); window_(13, 15, 18, 20, 0);
    for (const [a, b] of [[-24, -1.7], [4.7, 26]]) { B.box('stone', a, 0.5, -28, b, 2.5, -27.82, 0x8d877c, { r: 0.04 }); B.box('stone', a, 2.5, -28, b, 2.66, -27.76, 0xa39c8f, { r: 0.04 }); }
    B.box('plaster', -24, 12.9, -28, 26, 13.25, -27.85, 0xe8e2d4, { r: 0.03 }); for (const x of [-23.6, 25.6]) B.box('plaster', x - 0.4, 2.6, -28, x + 0.4, 21.8, -27.86, 0xe8e2d4, { r: 0.03 });
    // dveře
    for (const [a, c] of [[-1.55, -0.95], [3.95, 4.55]]) B.box('plaster', a, 0.6, -28, c, 10.2, -27.7, 0xe8e2d4, { r: 0.04 }); B.box('plaster', -1.55, 9.7, -28, 4.55, 10.35, -27.7, 0xe8e2d4, { r: 0.04 }); B.box('wood', -0.95, 0.6, -27.98, 3.95, 9.7, -27.84, 0x5d3b28, { rough: 0.5 }); const DR = 0x6a432c;
    for (const [a, b, c, d] of [[-0.9, 0.7, -0.3, 9.6], [3.3, 0.7, 3.9, 9.6], [-0.3, 9, 3.3, 9.6], [-0.3, 0.7, 3.3, 1.5], [-0.3, 4.4, 3.3, 5]]) B.box('wood', a, b, -27.86, c, d, -27.7, DR, { r: 0.04, rough: 0.45 }); for (const x of [0.25, 1.95]) B.box('wood', x, 1.8, -27.86, x + 1.1, 4.1, -27.74, DR, { r: 0.08, rough: 0.45 }); B.sign('win', 1.5, 7, -27.82, 3.6, 4, 0, { rough: 0.07 }); B.box('wood', 1.42, 5, -27.84, 1.58, 9, -27.74, DR, { r: 0.03 });
    B.b('metal', 3.6, 4.7, -27.66, 0.24, 0.95, 0.05, 0xb59a5c, { metal: 0.8 }); B.bar('metal', [3.6, 4.85, -27.62], [3.6, 4.85, -27.4], 0.05, 0xb59a5c, { metal: 0.8 }); B.bar('metal', [3.62, 4.85, -27.42], [3.05, 4.85, -27.42], 0.06, 0xb59a5c, { metal: 0.8 });
    B.box('cloth', 0, 0.6, -27.5, 3, 0.68, -25.9, 0x6f5238, { r: 0.03 }); B.b('wood', 1.5, 11.55, -27.9, 5.1, 1.45, 0.1, 0xe9e5da); B.sign('home', 1.5, 11.55, -27.83, 4.9, 1.24, 0, { rough: 0.25 }); B.b('metal', 5.45, 8.2, -27.94, 0.95, 0.74, 0.05, 0xffffff); B.sign('num', 5.45, 8.2, -27.9, 0.9, 0.68, 0, { rough: 0.25 });
    for (const x of [-2.5]) { B.cyl('metal', x, 8.1, -27.7, 0.28, 0.2, 0.14, IRON); B.bar('metal', [x, 8.2, -27.95], [x, 8.2, -27.5], 0.05, IRON); B.sph('gloss', x, 7.85, -27.5, 0.32, 0xfff0c8, { em: 0.45 }); B.cyl('metal', x, 8.05, -27.5, 0.42, 0.16, 0.24, IRON); }
    // štítová prkna, latě pod střechou a okapový svod do sudu
    for (const s of [-1, 1]) { const ex = s < 0 ? -27 : 29; B.beam('wood', [ex, 21.55, -26.9], [1, 34.95, -26.9], 0.22, 0.95, 0x5d4232, { rough: 0.7 }); B.beam('wood', [ex + s * -2.2, 21.9, -27.15], [1, 33.9, -27.15], 0.3, 0.16, 0xd9cdb4); for (let i = 1; i < 7; i++) B.box('wood', ex + (1 - ex) * i / 7 - 0.16, 21.6 + 13.4 * i / 7 - 0.72, -27.3, ex + (1 - ex) * i / 7 + 0.16, 21.6 + 13.4 * i / 7 - 0.42, -27, 0x5d4232); }
    window_(-1.2, 24.5, 3.2, 28.5, 0); B.tube('metal', [[26.9, 21.4, -28.4], [26.7, 20.6, -28.2], [26.35, 19.8, -28], [26.35, 10, -28], [26.35, 4.6, -28], [26.6, 4.1, -27.9], [27.6, 3.9, -27.9]], 0.2, 0x8f9a98, { steps: 26, seg: 10, metal: 0.7 }); for (const y of [7, 13, 18]) B.torus('metal', 26.35, y, -28, 0.24, 0.045, 0x777f80, { rx: E, seg: 14, seg2: 5, metal: 0.7 });
    B.lathe('wood', [[0.95, 0], [1.12, 0.9], [1.16, 1.8], [1.1, 2.8], [0.95, 3.5]], 28.2, 0, -28, 0x6e5238, { seg: 22 }); for (const y of [0.5, 1.5, 2.7]) B.torus('metal', 28.2, y, -28, y === 1.5 ? 1.17 : 1.1, 0.06, 0x54524e, { rx: E, seg: 26, seg2: 5, metal: 0.8 }); B.cyl('gloss', 28.2, 3.25, -28, 1, 1, 0.02, 0x1d2a2c, { rough: 0.05, seg: 22 });
    // střecha se kreslí i zezadu a z boku: pálené tašky
    { const g = new THREE.PlaneGeometry(1, 1, 7, 4), uv = g.attributes.uv, [cx, cy, cw, ch] = CELL.tiles; for (const s of [-1, 1]) for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) { const ex = s < 0 ? -27.2 : 29.2, x0 = ex + (1 - ex) * b / 3, x1 = ex + (1 - ex) * (b + 1) / 3, y0 = 21.7 + 13.45 * b / 3, y1 = 21.7 + 13.45 * (b + 1) / 3, z0 = -55 + a * 28.2 / 6, z1 = z0 + 28.2 / 6, q = new THREE.BufferGeometry(), P = s > 0 ? [[x0, y0, z1], [x0, y0, z0], [x1, y1, z1], [x1, y1, z0]] : [[x0, y0, z0], [x0, y0, z1], [x1, y1, z0], [x1, y1, z1]]; q.setAttribute('position', new THREE.Float32BufferAttribute(P.map(([x, y, z]) => [x, y + 0.06, z]).flat(), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); q.setIndex([0, 1, 3, 0, 3, 2]); q.computeVertexNormals(); B.geo('sign', B.cell(q, 'tiles', 3), 0xffffff, { rough: 0.85 }); } g.dispose(); }
    // popínavka na mříži mezi dveřmi a oknem
    for (let i = 0; i < 5; i++) B.box('wood', 6.2 + i * 1.05, 0.6, -27.8, 6.32 + i * 1.05, 12.4, -27.68, 0x8a6f4c, { r: 0.02 }); for (let i = 0; i < 9; i++) B.box('wood', 6.1, 1.6 + i * 1.25, -27.7, 10.6, 1.72 + i * 1.25, -27.6, 0x8a6f4c, { r: 0.02 });
    for (const a of [0, 1, 2]) B.tube('bark', [[8 + a * 0.3, 0.6, -27.4], [7.3 + a * 0.9, 4, -27.5], [8.6 - a * 0.6, 8, -27.5], [7 + a * 1.5, 12.4, -27.5]], (t) => 0.13 - t * 0.08, 0x6a5038, { steps: 12, seg: 6 }); const iv = []; for (let i = 0; i < [70, 130, 230, 380][Q]; i++) { const y = 0.9 + Math.pow(rnd(), 0.8) * 12, sp = 2.7 * (0.55 + 0.45 * Math.sin(y * 0.24)), px = 8.35 + (rnd() * 2 - 1) * sp; iv.push([px, y, -27.5 + rnd() * 0.3, (rnd() - 0.5) * 1.2, (0.75 + rnd() * 0.5) * (Q > 1 ? 0.95 : 1.35), PI - 0.5 - rnd() * 0.5, (rnd() - 0.5) * 1.3, [0xffffff, 0xd8e8b0, 0xa8c088, 0xf0e8a0][i % 4]]); } B.many('leaf', B.one('leaf', [[B.card('ivy', 0.72, 0.78, { bend: 0.5, nx: 2, ny: 2 }), 0xe8f0d0, { sway: 0.5 }]]), iv);
    // nářadí opřené o zeď
    const tool = (x, top, f) => { B.bar('wood', [x, 1.2, -26.9], [x + 0.25, 8.2, -27.7], 0.09, 0xa9844f, { seg: 8 }); f(x); }; tool(22.6, 0, (x) => B.geo('metal', bevelBox(1.05, 1.5, 0.07, 0.03), 0x7c8286, { x: x - 0.03, y: 1.15, z: -26.86, rx: -0.12, metal: 0.8, rough: 0.35 })); tool(24, 0, (x) => { B.b('metal', x, 0.95, -26.85, 1.9, 0.1, 0.1, 0x5f4030, { metal: 0.6 }); for (let i = 0; i < 9; i++) B.bar('metal', [x - 0.88 + i * 0.22, 0.95, -26.85], [x - 0.88 + i * 0.22, 0.62, -26.62], 0.03, 0x5f4030, { metal: 0.6, seg: 5 }); });
    // květináče s bylinkami u zdi
    for (const [x, s, k] of [[-5.6, 1, 0], [-7, 0.75, 1], [5.4, 0.8, 0]]) { B.lathe('stone', [[0, 0], [0.55 * s, 0], [0.78 * s, 1.15 * s], [0.9 * s, 1.15 * s], [0.9 * s, 1.4 * s], [0.76 * s, 1.4 * s], [0.72 * s, 1.2 * s], [0, 1.2 * s]], x, 0.6, -27, 0xb0623c, { seg: 22 }); for (let i = 0; i < 14; i++) { const g = B.card(k ? 'frond' : 'tom', 0.6 * s, 1.15 * s, { bend: 0.8, nx: 1, ny: 3 }); g.rotateX(0.2 + (i % 3) * 0.28).rotateY(i * 2.4); B.geo('leaf', g, 0xd2e0c0, { x, y: 0.6 + 1.15 * s, z: -27, sway: 0.6 }); } }
  };
  garden.bench = () => { const W = 0x9c7a54; for (let i = 0; i < 4; i++) B.box('wood', -16, 2.74, -26.5 + i * 0.64, -8, 2.98, -25.96 + i * 0.64, W, { r: 0.05, rough: 0.6 }); for (let i = 0; i < 3; i++) B.b('wood', -12, 3.95 + i * 0.66, -26.68 - i * 0.07, 8, 0.52, 0.16, W, { r: 0.05, rough: 0.6, rx: -0.1 });
    for (const x of [-15.1, -8.9]) { B.tube('metal', [[x, 0.62, -24.2], [x, 1.6, -24.45], [x, 2.66, -24.1]], 0.12, IRON, { steps: 10 }); B.tube('metal', [[x, 0.62, -26.9], [x, 1.7, -26.4], [x, 2.66, -26.5], [x, 4, -26.82], [x, 5.5, -27]], 0.12, IRON, { steps: 14 }); B.box('metal', x - 0.12, 2.6, -26.5, x + 0.12, 2.74, -24.05, IRON); B.tube('metal', [[x, 2.7, -24.2], [x, 3.7, -24], [x, 4.1, -24.5], [x, 4, -26.6]], 0.09, IRON, { steps: 14 }); } };
  garden.hose = () => { const p = []; for (let i = 0; i <= 90; i++) { const a = i * 0.28, l = Math.floor(a / 6.283), r = 1.35 - (l % 2) * 0.14 + Math.sin(a * 2.3) * 0.03; p.push([21 + Math.cos(a) * r, 0.74 + a / 6.283 * 0.235, -22.4 + Math.sin(a) * r]); } p.push([22.9, 1.4, -21.6], [23.6, 0.78, -21], [24.3, 0.74, -20.7]); B.tube('gloss', p, 0.125, 0x3f7a4a, { steps: 170, seg: Q > 1 ? 8 : 6, rough: 0.42 }); B.bar('metal', [24.25, 0.75, -20.72], [24.95, 0.78, -20.45], 0.15, 0xb8964e, { metal: 0.9, rough: 0.3, r1: 0.08 }); };
  // babiččin smaltovaný hrnec
  garden.pot = (x, y, z) => { const RED = 0xa3241d; B.lathe('gloss', [[0, 0.02], [1.5, 0.02], [1.62, 0.12], [1.68, 0.5], [1.7, 1.9], [1.78, 1.96], [1.78, 2.04], [1.66, 2.04], [1.62, 1.9]], x, y, z, RED, { seg: 44, rough: 0.14 }); B.lathe('gloss', [[1.62, 1.95], [1.6, 1.2]], x, y, z, 0xe8e6de, { seg: 44, rough: 0.2 }); B.torus('gloss', x, y + 2.01, z, 1.72, 0.065, 0x1c1c1f, { rx: E, seg: 44, rough: 0.2 }); const s = new THREE.CircleGeometry(1.61, 40).rotateX(-E); B.geo('sign', B.cell(s, 'soup'), 0xffffff, { x, y: y + 1.66, z, rough: 0.12 });
    for (const k of [-1, 1]) { B.tube('gloss', [[x + k * 1.66, y + 1.62, z - 0.45], [x + k * 2.1, y + 1.66, z - 0.34], [x + k * 2.2, y + 1.66, z], [x + k * 2.1, y + 1.66, z + 0.34], [x + k * 1.66, y + 1.62, z + 0.45]], 0.09, 0x1c1c1f, { steps: 16, rough: 0.25 }); } B.bar('wood', [x + 0.5, y + 1.5, z - 0.3], [x + 1.9, y + 3.5, z - 0.8], 0.08, 0xb08a58, { seg: 8 }); B.cyl('metal', x, y - 0.02, z, 1.75, 1.75, 0.06, 0x8f8a80, { seg: 30 }); };
  // kůlna a kompost za plotem, vedlejší domy a kostel vesnice
  garden.around = () => {
    B.done();   // okolí se slije zvlášť a nevrhá stín
    const X = -35, Z = -46, shed = [0x7f6e5a, 0x8a7862, 0x766552]; for (let x = -41.2; x < -28.6; x += 0.92) if (x < -37.4 || x > -33.2) B.box('wood', x, 0.3, Z + 4.9, x + 0.88, 9.6, Z + 5.08, shed[Math.floor(rnd() * 3)], { r: 0.03, rough: 0.9 }); else B.box('wood', x, 8.2, Z + 4.9, x + 0.88, 9.6, Z + 5.08, shed[0], { r: 0.03 });
    for (const x of [-41.2, -28.5]) for (let z = Z - 5; z < Z + 4.9; z += 0.92) B.box('wood', x - 0.09, 0.3, z, x + 0.09, 9.6, z + 0.88, shed[Math.floor(rnd() * 3)], { r: 0.03, rough: 0.9 }); B.box('wood', -41, 0, Z - 5, -28.7, 9.5, Z - 4.8, shed[1]); B.box('stone', -41.5, 0, Z - 5.2, -28.2, 0.4, Z + 5.3, 0x8d877c);
    for (let i = 0; i < 5; i++) B.box('wood', -37.3 + i * 0.84, 0.5, Z + 4.95, -36.5 + i * 0.84, 8.1, Z + 5.1, 0x4f6b52, { r: 0.03, rough: 0.7 }); for (const y of [1.6, 4.3, 7]) B.box('wood', -37.3, y, Z + 5.1, -33.14, y + 0.45, Z + 5.22, 0x45604a, { r: 0.03 }); B.box('metal', -33.8, 4.1, Z + 5.2, -33.4, 5, Z + 5.3, IRON); for (const y of [1.8, 7.2]) B.box('metal', -37.3, y, Z + 5.2, -35.6, y + 0.16, Z + 5.26, IRON);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let b = 0; b < 2; b++) { const ex = s < 0 ? -42.4 : -27.4, c = -34.9, x0 = ex + (c - ex) * b / 2, x1 = ex + (c - ex) * (b + 1) / 2, y0 = 9.3 + 4.4 * b / 2, y1 = 9.3 + 4.4 * (b + 1) / 2, z0 = Z - 5.8 + i * 3.9, z1 = z0 + 3.9, q = new THREE.BufferGeometry(), P = s > 0 ? [[x0, y0, z1], [x0, y0, z0], [x1, y1, z1], [x1, y1, z0]] : [[x0, y0, z0], [x0, y0, z1], [x1, y1, z0], [x1, y1, z1]]; q.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); q.setIndex([0, 1, 3, 0, 3, 2]); q.computeVertexNormals(); B.geo('sign', B.cell(q, 'tiles', 3), 0xd8c8bc, { rough: 0.85 }); }
    { const sh = new THREE.Shape(); sh.moveTo(-41.2, 9.5); sh.lineTo(-28.5, 9.5); sh.lineTo(-34.85, 13.3); B.geo('wood', new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: false }).translate(0, 0, Z + 4.9), 0x7f6e5a); B.sign('win2', -30.6, 6, Z + 5.12, 1.9, 2.2, 0, { rough: 0.1 }); for (const [a, b, c, d] of [[-31.7, 4.8, -31.5, 7.2], [-29.7, 4.8, -29.5, 7.2], [-31.7, 7, -29.5, 7.25], [-31.7, 4.7, -29.5, 4.95], [-30.68, 4.8, -30.52, 7.2]]) B.box('wood', a, b, Z + 5.08, c, d, Z + 5.25, 0xd9d4c6, { r: 0.02 }); }
    // polena pod přístřeškem u kůlny
    for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) { const a = rnd() * 0.3; B.cyl('bark', -26.9 + i * 0.66 + (r % 2) * 0.33, 0.55 + r * 0.56, Z + 2.4, 0.31, 0.29 + a * 0.05, 2.3, 0x7a6248, { rx: E, mid: true, seg: 8 }); B.cyl('wood', -26.9 + i * 0.66 + (r % 2) * 0.33, 0.55 + r * 0.56, Z + 3.56, 0.25, 0.25, 0.02, 0xc9a873, { rx: E, mid: true, seg: 8 }); }
    const house = (x, z, w, d, h, wall, ry, rf) => { const k = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z), P = (a, b, c) => new V3(a, b, c).applyMatrix4(k), g = (cls, geo, c, o) => { geo.applyMatrix4(k); B.geo(cls, geo, c, o); }; g('plaster', bevelBox(w, h, d, 0.05).translate(0, h / 2, 0), wall); const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, rf); g('plaster', new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }).translate(0, h, -d / 2), wall);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let b = 0; b < 2; b++) { const ex = s * (w / 2 + 1), y = (t) => h - rf / (w / 2) + (rf + rf / (w / 2)) * t + 0.15, x0 = ex * (1 - b / 2), x1 = ex * (1 - (b + 1) / 2), z0 = -d / 2 - 0.8 + i * (d + 1.6) / 4, z1 = z0 + (d + 1.6) / 4, q = new THREE.BufferGeometry(), V = (s > 0 ? [[x0, y(b / 2), z1], [x0, y(b / 2), z0], [x1, y((b + 1) / 2), z1], [x1, y((b + 1) / 2), z0]] : [[x0, y(b / 2), z0], [x0, y(b / 2), z1], [x1, y((b + 1) / 2), z0], [x1, y((b + 1) / 2), z1]]).map((p) => P(...p).toArray()); q.setAttribute('position', new THREE.Float32BufferAttribute(V.flat(), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); q.setIndex([0, 1, 3, 0, 3, 2]); q.computeVertexNormals(); B.geo('sign', B.cell(q, 'tiles', 3), 0xe8dcd4, { rough: 0.85 }); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (const f of [0, 1]) { const px = f ? s * (w / 2 + 0.06) : (i - 1) * w / 3, pz = f ? (i - 1) * d / 3 : s * (d / 2 + 0.06), q = B.cell(new THREE.PlaneGeometry(3.4, 4.4), 'win'); q.rotateY(f ? s * E : s > 0 ? 0 : PI).translate(px, h * 0.55, pz).applyMatrix4(k); B.geo('sign', q, 0xffffff, { rough: 0.1 }); const t = bevelBox(4.2, 5.2, 0.1, 0.02); t.rotateY(f ? E : 0).translate(px - (f ? s * 0.04 : 0), h * 0.55, pz - (f ? 0 : s * 0.04)); g('plaster', t, 0xe9e4d8); }
      g('brick', bevelBox(2, 5, 2, 0.04).translate(w * 0.2, h + rf * 0.9, 0), 0xa86a50); };
    house(-78, 78, 24, 20, 12, 0xd9c7a2, 0.3, 9); house(-22, 92, 26, 20, 13, 0xc9d0c2, PI - 0.1, 10); house(40, 88, 22, 24, 12, 0xdcb7a0, 0.15, 9); house(92, 48, 24, 20, 13, 0xd8cfb8, -1.3, 9); house(94, -22, 22, 22, 12, 0xc8b394, -1.6, 9); house(-98, 8, 24, 20, 12, 0xd2c8b6, 1.45, 9);
    // kostelní věž v dálce
    B.box('plaster', 64, 0, 108, 76, 40, 120, 0xe6dfcd); B.cyl('plaster', 70, 40, 114, 7.6, 7.2, 2, 0xd8cfba, { seg: 8 }); B.lathe('metal', [[6.8, 0], [7.4, 2], [6.4, 5], [3.2, 7.5], [1.6, 9], [2.4, 11], [2.2, 12.6], [0.7, 15], [0.1, 21]], 70, 42, 114, 0x5f7a6c, { seg: 16, metal: 0.4 }); for (const y of [30]) B.sign('win', 70, y, 107.9, 3, 6, PI, { rough: 0.2 });
    // kamenný obklad okraje terasy
    for (let x = -24; x < 26; x += 2.5) B.box('stone', x + 0.03, 0.44, -20.35, x + 2.47, 0.66, -19.82, [0xa9a294, 0x9d968a, 0xb3ab9c][Math.floor(rnd() * 3)], { r: 0.05 });
    B.done(L.raw, false);
  };
  garden.pond = (x, z) => { for (const [dx, dz, s] of [[-2.2, 0.6, 1], [-1.2, 1.5, 0.75], [2.4, -1, 0.9], [3.2, -0.2, 0.7], [0.6, -1.6, 0.8]]) { const g = B.cell(new THREE.CircleGeometry(0.8 * s, 18), 'lily'); g.rotateX(-E).rotateY(dx * 3); B.geo('leaf', g, 0xffffff, { x: x + dx, y: 0.19, z: z + dz, rough: 0.35 }); } for (let i = 0; i < 2; i++) for (let k = 0; k < 12; k++) { const g = B.card('strap', 0.24, 0.8, { bend: 0.9, cup: -0.5, nx: 2, ny: 2 }); g.rotateX(k < 6 ? 1 : 0.4).rotateY(k * 1.05); B.geo('leaf', g, 0xffffff, { x: x - 1.6 + i * 4, y: 0.22, z: z + 0.9 - i * 1.6, em: 0.25, rough: 0.5 }); }
    const reed = []; for (let i = 0; i < 12; i++) { const g = B.card('strap', 0.2, 2.6 + (i % 4) * 0.5, { bend: i % 3 ? 0.35 : 1, cup: 0.4, nx: 1, ny: 4 }); g.rotateX(0.08 + (i % 3) * 0.08).translate(0, 0, 0.12).rotateY(i * 2.4); reed.push([g, 0xc8d8a8, { sway: 2 }]); } B.many('leaf', B.one('leaf', reed), [[x + 5.2, 0, z - 2.4, 0, 1.1], [x + 4.2, 0, z - 3.2, 2, 1], [x - 4.9, 0, z - 2.9, 1, 0.9], [x + 6, 0, z - 0.9, 3, 0.95]]); };
  garden.berries = (x, z, list) => { const s = Q > 1 ? 9 : 5; for (const [a, y] of list) for (let k = 0; k < (Q > 1 ? 5 : 4); k++) { const px = x + Math.cos(a) * 1.92 + (k % 2 - 0.5) * 0.11, pz = z + Math.sin(a) * 1.82; B.sph('gloss', px, y - k * 0.13, pz, 0.085 - k * 0.006, 0xb3121c, { seg: s, seg2: Q > 1 ? 6 : 4, rough: 0.16 }); } };
  garden.cushion = (x, z) => { const g = new THREE.TorusGeometry(2.25, 0.62, 16, 64), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const X = P.getX(i), Y = P.getY(i), a = Math.atan2(Y, X), k = 1 + Math.sin(a * 7) * 0.02 + Math.sin(a * 17 + P.getZ(i) * 4) * 0.012, low = a < -1.2 && a > -2 ? 0.62 : 1; P.setXYZ(i, X * k, Y * k, P.getZ(i) * (0.92 + Math.sin(a * 5) * 0.06) * low); } g.computeVertexNormals(); B.geo('cloth', g, 0x6d5a50, { x, y: 1.05, z, rx: E }); const c = new THREE.SphereGeometry(2, 36, 14).scale(1, 0.2, 1), q = c.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + Math.sin(q.getX(i) * 3) * Math.cos(q.getZ(i) * 2.6) * 0.035); c.computeVertexNormals(); B.geo('cloth', c, 0xe2d8c6, { x, y: 0.82, z }); };

  // ---------- zelenina ke sbírání: slité kusy podle druhu, sdílejí je všechny stejné
  const veg = {};
  garden.veg = (kind) => {
    const g = new THREE.Group();
    if (!veg[kind]) { const p = []; const leafs = (n, name, w, h, tilt, y, c, o = {}) => { for (let i = 0; i < n; i++) { const q = B.card(name, w, h, { bend: 0.8, nx: 2, ny: 3, ...o }); q.rotateX(tilt + (i % 3) * 0.1).translate(0, y, 0.03).rotateY(i * 2.4); p.push(['leaf', q, c, { sway: 0.5 }]); } };
      if (kind === 'mrkev') { const pr = []; for (let i = 0; i <= 22; i++) { const u = i / 22; pr.push([Math.max(0.004, (0.3 * Math.pow(u, 0.55) * (1 + Math.sin(i * 2.7) * 0.025)) * (u > 0.93 ? 1 - (u - 0.93) * 6 : 1)), -0.75 + u * 1.35]); } p.push(['gloss', new THREE.LatheGeometry(pr.map((a) => new THREE.Vector2(...a)), 18), 0xe06c14, { rough: 0.5, shade: (P, i) => 0.9 + Math.sin(P.getY(i) * 46) * 0.07 }]); leafs(7, 'frond', 0.42, 0.95, 0.1, 0.55, 0xffffff); }
      if (kind === 'rajče') { p.push(['gloss', lobed(0.55, 6, 0.07, 0.86, 0.2, 36), 0xc4200f, { rough: 0.16 }]); leafs(5, 'strap', 0.13, 0.46, 1.1, 0.36, 0xa8c880, { bend: 0.9 }); p.push(['gloss', new THREE.CylinderGeometry(0.035, 0.05, 0.3, 7).translate(0, 0.48, 0), 0x5f7f3a, {}]); }
      if (kind === 'zelí') for (const [q, c, o] of cabbageParts(B, Q)) p.push(['leaf', q.translate(0, -0.5, 0), c, o]);
      if (kind === 'cibule') { const pr = [[0.02, -0.5], [0.12, -0.47], [0.34, -0.33], [0.5, -0.06], [0.48, 0.14], [0.3, 0.34], [0.12, 0.48], [0.07, 0.68], [0.1, 0.86]]; p.push(['gloss', new THREE.LatheGeometry(new THREE.SplineCurve(pr.map((a) => new THREE.Vector2(...a))).getPoints(26), 40), 0xb8742c, { rough: 0.3, shade: (P, i) => 0.88 + 0.16 * Math.abs(Math.sin(Math.atan2(P.getZ(i), P.getX(i)) * 9)) }]); for (let i = 0; i < 9; i++) { const q = new THREE.CylinderGeometry(0.012, 0.006, 0.28, 4); q.rotateX(0.5).translate(0, -0.58, 0.07).rotateY(i * 2.4); p.push(['gloss', q, 0xd9c49a, { rough: 0.9 }]); } }
      if (kind === 'paprika') { const q = lobed(0.52, 4, 0.2, 1.12, 0.3, 40), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const k = 0.86 + 0.16 * (P.getY(i) / 0.58 * 0.5 + 0.5); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } q.computeVertexNormals(); p.push(['gloss', q, 0xe0a50c, { rough: 0.13 }]); p.push(['gloss', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(0, 0.3, 0), new V3(0.01, 0.58, 0), new V3(0.1, 0.78, 0.03)]), 8, 0.065, 8), 0x5b8a34, { rough: 0.45 }]); p.push(['gloss', new THREE.SphereGeometry(0.2, 12, 6).scale(1, 0.35, 1).translate(0, 0.38, 0), 0x5b8a34, { rough: 0.45 }]); }
      if (kind === 'brambora') { const q = new THREE.SphereGeometry(0.52, 28, 20).scale(1.28, 0.82, 0.92), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + Math.sin(x * 4 + 1) * 0.06 + Math.sin(z * 6 + y * 3) * 0.05 + Math.sin(y * 7 + x * 2) * 0.03; P.setXYZ(i, x * k, y * k, z * k); } q.computeVertexNormals(); p.push(['soil', q, 0xb08a58, { rough: 0.85 }]); for (let i = 0; i < 7; i++) { const a = i * 2.4, y = ((i % 4) - 1.5) * 0.2, r = Math.sqrt(1 - y * y * 3.5); p.push(['soil', new THREE.SphereGeometry(0.045, 6, 4).translate(Math.cos(a) * 0.66 * r, y, Math.sin(a) * 0.47 * r), 0x6a4c2c, {}]); } }
      const by = {}; for (const [cls, q, c, o] of p) (by[cls] || (by[cls] = [])).push([q, c, o]); veg[kind] = Object.entries(by).map(([cls, l]) => [cls, C.one(cls, l)]); }
    for (const [cls, q] of veg[kind]) { const m = new THREE.Mesh(q, C.mats[cls]); m.castShadow = m.receiveShadow = true; m.userData.hdSkip = true; g.add(m); } return g;
  };

  // ---------- skrýše: pozinkovaný kbelík, hliněný květináč, plechová konev; slité do jednoho kusu, aby se daly zprůhlednit
  garden.vessel = (kind, R, LEN) => {
    const N = 48, out = [], put = (g, c, o) => out.push([g, c, { rough: 0.4, ...o }]), zinc = { metal: 0.75, rough: 0.42 }, clay = { rough: 0.95 }, can = { metal: 0.35, rough: 0.38 }, lay = (pr) => { const g = new THREE.LatheGeometry(pr.map((p) => new THREE.Vector2(...p)), N); g.rotateZ(-PI / 2); return g; }, H = LEN / 2, r0 = kind === 'can' ? R : R * 0.78;
    if (kind === 'pot') { put(lay([[0.28, -H + 0.16], [r0 - 0.16, -H + 0.16], [R - 0.2, H - 0.1], [R - 0.14, H + 0.06], [R + 0.2, H + 0.06], [R + 0.24, H], [R + 0.22, H - 0.62], [R + 0.16, H - 0.68], [R - 0.04, H - 0.7], [r0, -H], [0.28, -H], [0.28, -H + 0.16]]), 0xb4623a, clay); }
    else if (kind === 'bucket') { put(lay([[0, -H + 0.12], [r0 - 0.05, -H + 0.12], [R - 0.05, H], [R + 0.05, H + 0.05], [R + 0.09, H - 0.02], [R + 0.02, H - 0.1], [R * 0.945, H - 0.95], [R * 0.965, H - 1.02], [R * 0.935, H - 1.09], [R * 0.86, -0.55], [R * 0.875, -0.62], [R * 0.845, -0.69], [r0, -H], [0, -H]]), 0xaeb6bb, zinc);
      const h = new THREE.TorusGeometry(R * 1.04, 0.05, 6, 34, PI).rotateY(E).rotateX(PI).rotateZ(-0.7).translate(H - 0.3, 0, 0); put(h, 0xc2c7ca, { metal: 0.9, rough: 0.3 }); put(new THREE.CylinderGeometry(0.13, 0.13, 1.1, 10).rotateX(E).translate(H - 0.3 - Math.sin(0.7) * R * 1.04, -Math.cos(0.7) * R * 1.04, 0), 0x8a6340, { rough: 0.7 }); for (const s of [-1, 1]) put(bevelBox(0.5, 0.5, 0.08, 0.02).translate(H - 0.35, 0, s * R * 1.0), 0xaeb6bb, zinc); }
    else { put(lay([[0, -H + 0.1], [R - 0.05, -H + 0.1], [R - 0.05, H], [R + 0.05, H + 0.04], [R + 0.08, H - 0.05], [R, H - 0.14], [R, 0.5], [R + 0.05, 0.45], [R, 0.4], [R, -0.8], [R + 0.05, -0.85], [R, -0.9], [R, -H], [0, -H]]), 0x5b7f69, can); const s = new THREE.CylinderGeometry(0.17, 0.34, 3.5, 16).rotateZ(-0.75).translate(-0.6, R + 0.7, 0); put(s, 0x5b7f69, can); put(new THREE.CylinderGeometry(0.66, 0.2, 0.55, 22).rotateZ(-0.75).translate(0.7, R + 2, 0), 0x5b7f69, can); put(new THREE.SphereGeometry(0.66, 20, 6, 0, 6.3, 0, 0.5).scale(1, 0.5, 1).translate(0, 0.2, 0).rotateZ(-0.75).translate(0.72, R + 2.02, 0), 0xb0925a, { metal: 0.8 }); put(new THREE.TorusGeometry(1, 0.11, 8, 26, PI).rotateX(1.3).translate(-0.2, -0.2, R - 0.1), 0x5b7f69, can); }
    const cls = kind === 'pot' ? 'stone' : 'metal', geo = C.one(cls, out.map(([g, c, o]) => { const u = g.attributes.uv; g.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(u.array.map((v) => v * 1.3)), 2)); return [g, c, o]; })), mat = C.mats[cls].clone(); mat.onBeforeCompile = C.mats[cls].onBeforeCompile; mat.customProgramCacheKey = C.mats[cls].customProgramCacheKey; mat.userData.hdInfo = { b: 1 }; mat.side = THREE.DoubleSide;
    return [geo, mat];
  };
  garden.done = () => B.done();
  return garden;
}
