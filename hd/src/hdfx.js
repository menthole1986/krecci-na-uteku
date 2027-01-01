// Spojení verze HD se hrou: světla, obloha, příroda, dokončení obrazu, hlídání plynulosti.
import * as THREE from 'three';
import { HD, quality, qualityName, stepDown } from './hdset.js';
import { macroTexture, forget as forgetNoise } from './hdnoise.js';
import { Sky, SUN, shared } from './hdsky.js';
import { initMaterials, dress, clearPatched, refresh, detail } from './hdmat.js';
import { LOOK, macro, windOn, heaven } from './hdbonus.js';
import * as SCAN from './hdscan.js';
import { makeGrass, makeLeaves, wind, amb } from './hdworld.js';
import { Post } from './hdpost.js';
import * as PPL from './hdpeople.js';
import { roundAll } from './hdround.js';
import * as MORE from './hdmore.js';
import * as PART from './hdpart.js';
export { burst, sparkle } from './hdpart.js';

export const fur = { value: 1 };
let R, X, sky, post, G = null, root = null, grass = null, land = null, leaves = null, weeds = null, base = null, scale = 1, lower = false;
const hidden = [], landGeo = new THREE.CircleGeometry(320, 40).rotateX(-Math.PI / 2), landMat = new THREE.MeshLambertMaterial({ color: 0x8b9070 });
const TOY = { sun: 1.9, fill: 0.7, env: 0.3 };

export function init(ctx) { X = ctx; R = ctx.renderer; initMaterials(R); post = new Post(R); }
export const pixelRatio = () => Math.max(0.6, Math.min(devicePixelRatio, quality().pr) * scale);

function lights() {
  const out = G.outside, s = X.sun;
  if (G.noSky) { base = { sun: 2.4, fill: 0.5, hemi: 0.8, env: 0.5, ...G.light }; s.color.set((G.light && G.light.color) || 0xffffff); X.scene.environment = X.roomEnv; post.tone = 1; }
  else
  if (HD.sky && out) { const D = MORE.day, g = MORE.air.grey; base = { sun: 6.2 * D.k * (1 - g * 0.9), fill: 0, hemi: 0.15, env: 1.25 * D.e * (1 + g * 0.25) }; s.color.set(D.c); X.scene.environment = sky.environment(); post.tone = 0.95; }
  else if (HD.sky) { base = { sun: 2.6, fill: 0.5, hemi: 0.95, env: 0.75 }; s.color.set(0xffe6c4); X.scene.environment = X.roomEnv; post.tone = 1.0; }
  else { base = { ...TOY, hemi: G.hemiBuilt }; s.color.set(0xffe9cc); X.scene.environment = X.roomEnv; post.tone = 1; }
  PART.setLight(s.color, HD.sky && out ? 1.5 * (1 - MORE.air.grey * 0.5) : 0.9); shared.uHdSss.value = HD.sss ? 1 : 0; s.shadow.radius = HD.soft ? quality().soft : 1;
  apply(1);
  const m = quality().shadow; if (s.shadow.mapSize.x !== m) { s.shadow.mapSize.set(m, m); if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } }
}
function apply(k) { X.sun.intensity = base.sun * k; X.fill.intensity = base.fill * k; X.hemi.intensity = base.hemi * k; X.scene.environmentIntensity = base.env * k; shared.uHdDim.value = G && G.level === 101 ? Math.max(0.03, (k - 0.26) / 0.74) : k; amb.uHdAmb.value = (HD.sky ? 0.55 : 0.12) * k; }
export function dim(k) { if (!base || !HD.sky) return false; apply(k); return true; }

export function leave() { if (lower) { lower = false; if (stepDown()) scale = Math.max(scale, 0.8); } MORE.clear(); PPL.clear(); PPL.reset(); if (weeds) { weeds.free(); weeds = null; } if (grass) { grass.removeFromParent(); grass.userData.free(); grass = null; } if (leaves) { leaves.free(); leaves = null; } hidden.length = 0; clearPatched();
  // uklidit starý level z paměti grafiky; co je sdílené (modely), nahraje se samo znovu
  if (root) root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); if (!o.geometry) return; o.geometry.dispose(); for (const m of [].concat(o.material)) if (m && m.map && m.map.userData.kind !== 'steel') m.map.dispose(); });
  root = null; G = null; }

export function enter(g, r) {
  G = g; root = r; G.hemiBuilt = X.hemi.intensity;
  const y = g.level === 1 && g.is3d ? -36 : 0; g.hdGround = y;
  makeSky();
  dress(root, y, !G.outside); if (g.level > 100) detail(root, g.mesh); look(); resetMeter();
}
// nastaví vzhled podle přepínačů; volá se při startu levelu i po změně v nastavení
export function look() {
  if (!G) return;
  const B = LOOK[G.level] || {}, show = HD.sky && (!G.noSky || !!B.sky) && (G.is3d || G.outside);
  MORE.choose(G); if (show) sky.relight(MORE.day.d, MORE.air.grey, 0.5 + MORE.air.grey * 0.45);
  sky.setLevel(show, B.hills || 15, B.rock || 0, B.snow || 0); heaven(...(B.tint || [1, 1, 1])); post.fin.uniforms.uTone.value.set(...(B.grade || [1, 1, 1, 1])); if (show && G.outside) { const w = MORE.day.warm, t = post.fin.uniforms.uTone.value; t.x *= w[0]; t.y *= w[1]; t.z *= w[2]; } windOn.value = HD.waves ? 1 : 0;
  shared.uHdFog.value = show ? 1 : 0; wind.uWind.value = HD.waves ? 1 : 0;
  fur.value = HD.pbr ? 1 : 0; lights();
  // původní kulaté mráčky pod novou oblohou schovat
  if (!hidden.length) root.traverse((o) => { if (o.isMesh && o.geometry.type === 'SphereGeometry' && o.material.isMeshBasicMaterial && o.material.color.getHex() === 0xffffff && o.scale.x === 1 && o.geometry.parameters.radius > 4) hidden.push(o); });
  for (const o of hidden) o.visible = !(show && HD.clouds);
  roundAll(root, HD.pbr);
  { const was = SCAN.key(); SCAN.want(R, G.level, () => { if (G) { look(); } }); SCAN.trim(); if (leaves && was !== SCAN.key()) { leaves.free(); leaves = null; } }
  if (HD.pbr && !leaves) leaves = makeLeaves(root); if (!HD.pbr && leaves) { leaves.free(); leaves = null; }
  if (weeds) { weeds.free(); weeds = null; }
  if (grass) { grass.removeFromParent(); grass.userData.free(); grass = null; }
  if (HD.pbr && (G.level < 100 || G.lawn)) { grass = makeGrass(R, root, G.hdGround); if (grass) { root.add(grass); weeds = SCAN.buildWeeds(root, grass.userData.mask, G.hdGround); } }
  // louka za okrajem levelu, aby pod obzorem nebylo prázdno
  if (land) { land.removeFromParent(); land = null; }
  if (show && G.outside && (G.level < 100 || G.lawn || G.snow)) { landMat.color.set(G.snow ? 0xe9eef5 : 0x8b9070); land = new THREE.Mesh(landGeo, landMat); land.frustumCulled = false; land.userData.hdSkip = true; root.add(land); }
  MORE.look(G, root, R); refresh(root); if (!['post', 'blur', 'ao', 'rays', 'dof'].some((k) => HD[k])) post.free();
  X.resize();
}
export const rain = () => (G && MORE.air.rain) || 0;
export const link = (sh) => Object.assign(sh.uniforms, shared);
export const furShells = () => quality().fur;

// ---------- plynulost: měří se jen při hře. V automatické kvalitě se podle ní mění rozlišení.
// Za hry se mění jen ostrost. Méně trávy a detailů přijde až s dalším levelem, aby se svět nepřestavoval před očima.
// Co se hra o telefonu naučila (scale, cap), platí i v dalších levelech.
const meter = { cap: 0, n: 0, t: 0, worst: 0, fps: 0, hold: 0, tried: null, slow: 0 };
export function resetMeter(fresh) {
  if (meter.tried) scale = meter.tried.scale;   // rozdělané zkoušení se nepočítá
  Object.assign(meter, { n: 0, t: 0, worst: 0, hold: 4, tried: null, slow: 0 }); if (fresh) { scale = 1; meter.cap = 0; lower = false; } if (X) X.resize();
}
// Telefon zahodil grafiku (málo paměti, dlouho na pozadí). Po obnovení se musí znovu spočítat všechno, co vzniklo přímo v ní.
export function restore(roomEnv) {
  X.roomEnv = roomEnv; X.scene.environment = roomEnv; forgetNoise(); MORE.forget(); post.free(); X.sun.shadow.map = null;
  if (sky) { sky.group.removeFromParent(); sky = null; shared.uHdCloudA.value = shared.uHdCloudB.value = null; }
  if (HD.quality === 'auto') lower = true;   // příště s menší spotřebou paměti
  if (G) { makeSky(); look(); }
  resetMeter();
}
function makeSky() { if (!sky) { sky = new Sky(R, macroTexture(R)); X.scene.add(sky.group); } macro.value = shared.uHdMac.value = macroTexture(R); }
function measure(dt) {
  meter.n++; meter.t += dt; meter.worst = Math.max(meter.worst, dt);
  if (meter.t < 1) return;
  const fps = meter.fps = meter.n / meter.t, el = document.getElementById('fps');
  if (HD.fps) { const v = R.getDrawingBufferSize(new THREE.Vector2()), q = { low: 'úsporně', med: 'středně', high: 'naplno', ultra: 'Ultra' }[qualityName()]; el.textContent = `${Math.round(fps)} sn/s · nejhorší ${Math.round(meter.worst * 1000)} ms · ${v.x}×${v.y} · ${q}`; }
  meter.n = meter.t = meter.worst = 0;
  if (HD.quality !== 'auto' || document.hidden) return;
  if (meter.hold > 0) { meter.hold--; return; }
  if (meter.tried) {
    // zmenšení obrazu nepomohlo: plynulost drží něco jiného (třeba úsporný režim telefonu na 30), vrátíme ostrost
    if (fps < meter.tried.fps * 1.15) { scale = meter.tried.scale; meter.cap = fps; X.resize(); }
    meter.tried = null; meter.hold = 2; return;
  }
  meter.slow = fps < (meter.cap ? meter.cap * 0.8 : 50) ? meter.slow + 1 : 0;
  if (meter.slow >= 3) {
    meter.slow = 0;
    if (scale > 0.6) { meter.tried = { fps, scale }; scale = Math.max(0.55, scale * (fps < 35 ? 0.72 : 0.85)); meter.hold = 1; X.resize(); }
    else lower = true;
  }
}
export function sunAt(p) { if (!HD.sky || !G || !G.outside) return false; X.sun.position.set(p.x + SUN.x * 34, p.y + SUN.y * 34, p.z + SUN.z * 34); return true; }

export function render(dt, g, aim = null) {
  if (g && g.state === 'play') measure(dt);
  shared.uHdTime.value += Math.min(dt, 0.05); PPL.update(dt, g, X.camera.position);
  if (sky && sky.group.visible) sky.update(dt, X.camera);
  if (land && g) land.position.set(X.camera.position.x, g.hdGround - 0.6, X.camera.position.z);
  if (weeds) weeds.follow(X.camera.position.x, X.camera.position.z);
  if (grass && g) { const p = g.player, c = X.camera, d = new THREE.Vector3(); c.getWorldDirection(d); d.y = 0; d.normalize(); const S = quality().ultra ? 30 : quality().grass > 8000 ? 17 : 12; if (g.is3d) grass.userData.follow(c.position.x + d.x * S, c.position.z + d.z * S); else grass.userData.follow(p.x + 3, p.z - 5); grass.userData.player(p.x, p.z, p.y, 0.7 * (g.scale || 1)); }
  MORE.frame(R, X.scene, X.camera, g, root, [sky && sky.group, land, grass]);
  const draw = (p, size) => {
  const cine = !!g && g.state === 'scene', rays = HD.rays && HD.sky && g && g.outside ? { light: X.sun, dir: SUN, color: X.sun.color, k: 1 - MORE.air.grey * 0.85 } : null, more = { radius: 1.1 * ((g && g.scale) || 1), sun: rays, dof: (HD.dof && cine) || !!(g && g.photo && g.photo.dof), size };
  if ((HD.post || HD.blur || HD.ao || rays || more.dof) && g) { const k = X.camera.position.distanceTo(new THREE.Vector3(p.x, p.y + 0.5, p.z)); post.render(X.scene, X.camera, dt, k + (g.scale || 1) * 0.9, g.state === 'pause' || !!size, more); }
  else R.render(X.scene, X.camera);
  };
  if (!aim) { draw(g && g.player); return; }
  // hra pro dva: levá a pravá půlka, každá ze své kamery
  const w = Math.floor(innerWidth / 2), h = innerHeight, v = R.getDrawingBufferSize(new THREE.Vector2()), half = new THREE.Vector2(v.x >> 1, v.y);
  R.setScissorTest(true);
  for (const i of [0, 1]) { aim(i); R.setViewport(i * w, 0, w, h); R.setScissor(i * w, 0, w, h); draw(i ? g.duo.player : g.player, half); }
  R.setScissorTest(false); R.setViewport(0, 0, innerWidth, h); aim(0);
}
// čistá cena jednoho snímku v ms: vykreslí jich n za sebou a počká, až je grafika opravdu dokončí
export function bench(n = 30) {
  const gl = R.getContext(), px = new Uint8Array(4), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  render(1 / 60, G); done(); const t = performance.now(); for (let i = 0; i < n; i++) render(1 / 60, G); const cpu = performance.now() - t; done(); const all = performance.now() - t;
  const v = R.getDrawingBufferSize(new THREE.Vector2()); return { ms: +(all / n).toFixed(2), cpu: +(cpu / n).toFixed(2), px: v.x + 'x' + v.y };
}
export const debug = { get sky() { return sky; }, get post() { return post; }, shared, get R() { return R; } };
