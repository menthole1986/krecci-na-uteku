// Zaoblené hrany: kvádr dostane po obvodu zkosení s plynulým přechodem světla. Má pořád jen 24 vrcholů
// ve stejném pořadí jako obyčejný kvádr, takže na něm fungují všechny povrchy i mapování oken.
import * as THREE from 'three';

const SRC = new THREE.BoxGeometry(1, 1, 1), SP = SRC.attributes.position, SN = SRC.attributes.normal, SU = SRC.attributes.uv;
const inset = new Float32Array(72); for (let i = 0; i < 24; i++) for (let k = 0; k < 3; k++) inset[i * 3 + k] = Math.abs(SN.getComponent(i, k)) > 0.5 ? 0 : Math.sign(SP.getComponent(i, k));
const INDEX = (() => {
  const at = {}, pos = [], out = Array.from(SRC.index.array);
  for (let i = 0; i < 24; i++) { const ax = [0, 1, 2].find((k) => Math.abs(SN.getComponent(i, k)) > 0.5), s = [0, 1, 2].map((k) => Math.sign(SP.getComponent(i, k))); at[ax + ':' + s.join()] = i; pos.push(new THREE.Vector3(...s.map((v, k) => v * 0.5 - inset[i * 3 + k] * 0.1))); }
  const tri = (a, b, c) => { const n = new THREE.Vector3().subVectors(pos[b], pos[a]).cross(new THREE.Vector3().subVectors(pos[c], pos[a])), m = pos[a].clone().add(pos[b]).add(pos[c]); if (n.dot(m) > 0) out.push(a, b, c); else out.push(a, c, b); };
  for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
    const v = (f, sc) => { const s = []; s[a] = sa; s[b] = sb; s[c] = sc; return at[f + ':' + s.join()]; }; tri(v(a, -1), v(a, 1), v(b, 1)); tri(v(a, -1), v(b, 1), v(b, -1));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = [x, y, z].join(); tri(at['0:' + s], at['1:' + s], at['2:' + s]); }
  return out;
})();
export const radius = (w, h, d) => Math.min(Math.min(w, h, d) * 0.27, Math.max(w, h, d) * 0.06, 0.8);
export function bevelBox(w, h, d, r = radius(w, h, d), q = null) {   // q: měřítko, ve kterém kvádr stojí, ať se zkosení nenatáhne
  const g = new THREE.BufferGeometry(), S = [w, h, d], p = new Float32Array(72), uv = new Float32Array(48);
  for (let i = 0; i < 24; i++) {
    for (let k = 0; k < 3; k++) p[i * 3 + k] = SP.getComponent(i, k) * S[k] - inset[i * 3 + k] * (q ? r / q[k] : r);
    const ax = [0, 1, 2].find((k) => Math.abs(SN.getComponent(i, k)) > 0.5), uw = ax === 0 ? d : w, vh = ax === 1 ? d : h;
    uv[i * 2] = SU.getX(i) + (SU.getX(i) > 0.5 ? -1 : 1) * (r / uw); uv[i * 2 + 1] = SU.getY(i) + (SU.getY(i) > 0.5 ? -1 : 1) * (r / vh);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(SN.array.slice(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(INDEX);
  g.type = 'BoxGeometry'; g.parameters = { width: w, height: h, depth: d }; return g;
}
// jednotkový kvádr pro hromadné vykreslení: zkosení se dopočítá podle velikosti každého kusu
export function unitBox() { const g = bevelBox(1, 1, 1, 0); g.setAttribute('aIn', new THREE.BufferAttribute(inset.slice(), 3)); return g; }
export function bevelInstances(mat) {
  mat.onBeforeCompile = ((base) => function (sh, r) { base.call(mat, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aIn;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 bs = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); transformed -= aIn * min(min(bs.x, min(bs.y, bs.z)) * 0.27, 0.12) / bs;'); })(mat.onBeforeCompile);
  mat.customProgramCacheKey = () => 'bevel'; return mat;
}
const sc = new THREE.Vector3();
function made(o, p) { // natažené a označené kusy (tramvaj) mají zkosení spočítané ze skutečné velikosti
  o.getWorldScale(sc); const q = sc.toArray(), cap = o.userData.bevel || 0.8;
  if (cap === 0.8 && Math.max(...q) / Math.min(...q) < 1.02) return bevelBox(p.width, p.height, p.depth);
  return bevelBox(p.width, p.height, p.depth, Math.min(cap, radius(p.width * q[0], p.height * q[1], p.depth * q[2])), q);
}
// v celém levelu vymění ostré kvádry za zaoblené, nebo je vrátí zpátky
export function roundAll(root, on) {
  const b = new THREE.Box3();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    let q = o.userData.hdBox;
    if (q === undefined && on) {
      q = null; const g = o.geometry, p = g.parameters, m = o.material;
      if (g.type === 'BoxGeometry' && p && !(p.widthSegments > 1) && !(m.map && m.map.userData.kind === 'win') && g.attributes.position.count === 24 && !g.boundingBox) {
        const lo = Math.min(p.width, p.height, p.depth), hi = Math.max(p.width, p.height, p.depth); b.setFromObject(o);
        const floor = b.max.y - b.min.y < 1.3 && Math.min(p.width, p.depth) > 5 && o.parent === root;
        if (lo > 0.13 && hi < 60 && !floor) q = { flat: g, round: made(o, p) };
        g.boundingBox = null;
      }
      o.userData.hdBox = q;
    }
    if (q) o.geometry = on ? q.round : q.flat;
  });
}
