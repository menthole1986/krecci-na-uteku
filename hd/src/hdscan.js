// Venkovní povrchy z fotek, skutečný strom, kameny a pampelišky (Poly Haven, CC0; původ v tex/venku/ZDROJE.md).
// Dvě sady: "m" pro telefon a běžnou kvalitu, "u" jen pro Ultra. Než se načtou, drží se vypočítané povrchy.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HD, quality, qualityName } from './hdset.js';

const DIR = new URL('../tex/venku/', import.meta.url).href, TAG = new URL(import.meta.url).search;
// tile = kolik herních jednotek zabere jedno opakování (5,7 jednotky je metr), bump = síla nerovností
const SCAN = {
  asphalt: { tile: 15, bump: 1.1 }, grass: { tile: 14, bump: 1 }, brick: { tile: 11.4, bump: 1.25 }, paver: { tile: 11.4, bump: 1.2 }, cobble: { tile: 6.5, bump: 1.3 },
  plaster: { tile: 12, bump: 0.7 }, concrete: { tile: 15, bump: 1 }, bark: { tile: 7, bump: 1.4 }, grain: { tile: 5, bump: 0.9 },
};
const ANTI = new Set(['asphalt', 'grass', 'plaster']);
const sets = {};          // načtené sady podle velikosti
let cur = null, level = 0;
const OFF = new URLSearchParams(location.search).get('scan') === '0';   // jen pro měření
const outdoor = new Set([2, 4, 5]);
export const use = (lv) => { outdoor.add(lv); };   // bonus si povrchy z fotek zapne sám: SCAN.use(102)
export const tierFor = (lv) => (!OFF && HD.pbr && outdoor.has(lv) && qualityName() !== 'low' ? (quality().ultra ? 'u' : 'm') : null);

let R = null;
const tex = (f, srgb) => new THREE.TextureLoader().loadAsync(DIR + f + '.webp' + TAG).then((t) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = Math.min(quality().ultra ? 16 : 6, R.capabilities.getMaxAnisotropy()); return t;
});
const glb = (f) => new GLTFLoader().loadAsync(DIR + f + '.glb' + TAG).then((g) => { const out = []; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isMesh) { const q = o.geometry.clone().applyMatrix4(o.matrixWorld); q.name = o.name; out.push(q); } }); return out; });

async function load(t) {
  const names = Object.keys(SCAN), S = { t, surf: {} };
  await Promise.all([
    ...names.map(async (n) => { const [c, k] = await Promise.all([tex(`${n}_c_${t}`, true), tex(`${n}_n_${t}`)]); S.surf[n] = { c, n: k, ...SCAN[n] }; }),
    tex(`list_${t}`, true).then((x) => { x.wrapS = x.wrapT = THREE.ClampToEdgeWrapping; S.leaf = x; }),
    glb(`kmen_${t}`).then((g) => { S.trunk = g.find((q) => /kmen/.test(q.name)); S.branch = g.find((q) => /vetve/.test(q.name)); }),
    fetch(`${DIR}trsy.json${TAG}`).then((r) => r.json()).then((j) => { S.spots = j; }),
    Promise.all([tex('kmen_c', true), tex('kmen_n'), tex('vetve_c', true)]).then((a) => { for (const x of a) x.flipY = false; S.wood = a; }),
    glb('kameny').then((g) => { S.rocks = g; }), Promise.all([tex('kamen_c', true), tex('kamen_n')]).then((a) => { for (const x of a) x.flipY = false; S.rockT = a; }),
    ...(t === 'u' ? [tex('mud_c_u', true).then((x) => { S.mud = x; }), glb('pampelisky').then((g) => { S.weeds = g; }), Promise.all([tex('pampeliska_c', true), tex('pampeliska_n')]).then((a) => { for (const x of a) x.flipY = false; S.weedT = a; })] : []),
  ]);
  return S;
}
// zavolá se při každé změně vzhledu; done() přijde, až je nová sada připravená
export function want(renderer, lv, done) {
  R = renderer; level = lv; const t = tierFor(lv);
  if (!t) { cur = null; return; }
  const s = sets[t]; if (s && s.surf) { cur = s; return; }
  cur = sets.m && sets.m.surf ? sets.m : null;
  if (!s) { const p = load(t); sets[t] = p; p.then((S) => { sets[t] = S; if (tierFor(level) === t) done(); }, (e) => { console.warn('Povrchy z fotek se nenačetly, zůstávají vypočítané.', e); sets[t] = null; }); }
}
// grafika se obnovila nebo se odchází z Ultra: velké obrázky pryč z paměti
export function trim() { if (sets.u && sets.u.surf && tierFor(level) !== 'u') { const S = sets.u; for (const k in S.surf) { S.surf[k].c.dispose(); S.surf[k].n.dispose(); } S.leaf.dispose(); S.mud.dispose(); } }
export const now = () => cur;
export const key = () => (cur ? cur.t : '-');
export const surf = (n) => (cur && cur.surf[n]) || null;
export const anti = (n) => !!cur && (cur.t === 'u' ? ANTI.has(n) : n === 'asphalt');

// ---------- stromy: kmen a větve podle skutečného stromu, trsy listí na místech, kde na něm opravdu rostou
const UP = new THREE.Vector3(0, 1, 0);
export function buildTrees(root, leafMat, cardGeo) {
  if (!cur) return null;
  const list = []; root.traverse((o) => { if (o.userData.tree) list.push(o); }); if (!list.length) return null;
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const S = cur, made = [], hid = [], wood = [new THREE.MeshStandardMaterial({ map: S.wood[0], normalMap: S.wood[1], roughness: 0.95 }), new THREE.MeshStandardMaterial({ map: S.wood[2], roughness: 0.9 })];
  for (const m of wood) m.userData.hdInfo = { skip: true };
  const step = S.t === 'u' ? 1 : 3, spots = S.spots.filter((_, i) => i % step === 0), grow = S.t === 'u' ? 1 : 1.45;
  const cells = new Map(); for (const o of list) { const k = Math.floor(o.position.x / 90) + ':' + Math.floor(o.position.z / 90); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o); }
  const M = new THREE.Matrix4(), N = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), col = new THREE.Color(), hsl = {}; let sd = 53; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const add = (m) => { m.userData.hdSkip = true; m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); root.add(m); made.push(m); };
  for (const c of cells.values()) {
    const mats = c.map((o) => { const t = o.userData.tree, s = t.s * 4.06 * (0.92 + rnd() * 0.16); return [new THREE.Matrix4().compose(V.set(t.x, 0, t.z), Q.setFromAxisAngle(UP, rnd() * 6.283), new THREE.Vector3(s, s, s)).clone(), t]; });
    [S.trunk, S.branch].forEach((g, i) => { const im = new THREE.InstancedMesh(g, wood[i], c.length); mats.forEach(([m], j) => im.setMatrixAt(j, m)); add(im); });
    const n = spots.length * c.length, g = cardGeo().clone(), im = new THREE.InstancedMesh(g, leafMat, n), an = new Float32Array(n * 3), aq = new Float32Array(n); let i = 0;
    for (const [m, t] of mats) {
      const base = [t.c, t.c2].map((h) => { col.set(h).getHSL(hsl, THREE.SRGBColorSpace); return hsl.h > 0.16 && hsl.h < 0.42 ? new THREE.Color().setHSL(hsl.h * 0.45 + 0.125, 0.5, Math.min(0.34, hsl.l * 0.66), THREE.SRGBColorSpace) : new THREE.Color(h).multiplyScalar(0.85); });
      for (const [x, y, z] of spots) {
        const nx = x - 0.15, ny = z - 2.9, nz = -(y + 0.75), l = Math.hypot(nx, ny, nz) || 1, r = (0.44 + rnd() * 0.12) * grow;
        E.set((rnd() - 0.5) * 0.9, rnd() * 6.283, (rnd() - 0.5) * 0.9); N.compose(P.set(x, z, -y), Q.setFromEuler(E), V.set(r, r, r)).premultiply(m); im.setMatrixAt(i, N);
        const out = Math.min(1, 0.5 + l * 0.33); V.set((nx / l) * out, (ny / l * 0.85 + 0.25) * out, (nz / l) * out).transformDirection(m).multiplyScalar(out); an.set([V.x, V.y, V.z], i * 3); aq[i] = Math.floor(rnd() * 4);
        im.setColorAt(i++, col.copy(base[rnd() < 0.6 ? 0 : 1]).multiplyScalar(0.8 + rnd() * 0.45).offsetHSL((rnd() - 0.5) * 0.03, 0, 0));
      }
    }
    g.setAttribute('aN', new THREE.InstancedBufferAttribute(an, 3)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(aq, 1)); add(im); im.userData.leafy = true; if (S.t !== 'u') im.castShadow = false;
  }
  root.traverse((o) => { if ((o.userData.tree || o.userData.ofTree) && o.visible) {
    hid.push([o, o.material]);
    // na telefonu vrhají stín dál jednoduché koule koruny, samy vidět nejsou
    if (o.userData.ofTree && S.t !== 'u') o.material = ghost; else o.visible = false; } });
  wood.push(ghost);
  return { free() { for (const m of made) { m.removeFromParent(); if (m.userData.leafy) m.geometry.dispose(); m.dispose(); } for (const m of wood) m.dispose(); for (const [o, m] of hid) { o.material = m; o.visible = true; } } };
}

// ---------- kameny: šedé koule u jezírka a balvany dostanou tvar skutečných kamenů
const STONE = new Set([0x9a9d9f, 0x8f9194]);
export function buildRocks(root) {
  if (!cur) return null; const S = cur, list = root.children.filter((o) => o.isMesh && o.visible && o.geometry.type === 'SphereGeometry' && o.material.color && STONE.has(o.userData.stone || o.material.color.getHex())); if (!list.length) return null;
  const mat = new THREE.MeshStandardMaterial({ map: S.rockT[0], normalMap: S.rockT[1], roughness: 0.92 }); mat.color.setRGB(2.1, 2.1, 2.15); mat.userData.hdInfo = { skip: true };
  const made = [], by = S.rocks.map(() => []), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Z = new THREE.Vector3();
  list.forEach((o, i) => by[(i * 3 + 1) % by.length].push(o));
  by.forEach((l, k) => { if (!l.length) return; const g = S.rocks[k]; g.computeBoundingBox(); const b = g.boundingBox, sz = b.getSize(new THREE.Vector3()), ct = b.getCenter(new THREE.Vector3());
    const im = new THREE.InstancedMesh(g, mat, l.length); l.forEach((o, j) => { const s = o.scale, d = o.geometry.parameters.radius * 2; V.set((s.x * d) / sz.x, (s.y * d * 1.15) / sz.y, (s.z * d) / sz.z); Q.setFromAxisAngle(UP, o.rotation.y); Z.copy(ct).multiply(V).applyQuaternion(Q).negate().add(o.position); M.compose(Z, Q, V); im.setMatrixAt(j, M); });
    im.castShadow = im.receiveShadow = true; im.userData.hdSkip = true; im.computeBoundingSphere(); root.add(im); made.push(im); });
  for (const o of list) o.visible = false;
  return { free() { for (const m of made) { m.removeFromParent(); m.dispose(); } mat.dispose(); for (const o of list) o.visible = true; } };
}

// ---------- pampelišky v trávě kolem kamery (jen Ultra): rostou pořád na stejných místech
export function buildWeeds(root, mask, ground) {
  if (!cur || !cur.weeds || !mask) return null;
  const S = cur, MAX = 40, CELL = 5, NEAR = 7, mat = new THREE.MeshStandardMaterial({ map: S.weedT[0], normalMap: S.weedT[1], roughness: 0.8, side: THREE.DoubleSide }); mat.userData.hdInfo = { skip: true };
  const ims = S.weeds.map((g) => { const m = new THREE.InstancedMesh(g, mat, MAX); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.userData.hdSkip = true; m.name = 'pampeliska'; root.add(m); return m; });
  const h = (a, b, k) => { const s = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); }, D = mask.t.image, r = mask.rect, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Z = new THREE.Vector3(); let last = '';
  return {
    follow(x, z) {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), k = cx + ':' + cz; if (k === last) return; last = k; for (const m of ims) m.count = 0;
      for (let a = cx - NEAR; a <= cx + NEAR; a++) for (let b = cz - NEAR; b <= cz + NEAR; b++) {
        // rostou v hloučcích
        if (h(a, b, 1) > 0.2 + 0.5 * (h(Math.floor(a / 4), Math.floor(b / 4), 9) > 0.62 ? 1 : 0)) continue;
        const px = (a + h(a, b, 2)) * CELL, pz = (b + h(a, b, 3)) * CELL, u = Math.floor((px - r.x) * r.z * D.width), v = Math.floor((pz - r.y) * r.w * D.height); if (u < 2 || v < 2 || u > D.width - 3 || v > D.height - 3) continue;
        let ok = true; for (const [i, j] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (D.data[(v + j) * D.width + u + i] < 200) ok = false; if (!ok) continue;
        const m = ims[Math.floor(h(a, b, 4) ** 1.8 * ims.length)]; if (m.count >= MAX) continue; const s = 7 * (0.8 + h(a, b, 5) * 0.4);
        m.setMatrixAt(m.count++, M.compose(V.set(px, ground + 0.03, pz), Q.setFromAxisAngle(UP, h(a, b, 6) * 6.283), Z.set(s, s * 1.5, s)));
      }
      for (const m of ims) m.instanceMatrix.needsUpdate = true;
    },
    free() { for (const m of ims) { m.removeFromParent(); m.dispose(); } mat.dispose(); },
  };
}
