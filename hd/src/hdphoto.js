// Fotorežim: hra stojí, kamera se otáčí prstem kolem křečka a obrázek se uloží do telefonu nebo počítače.
import * as THREE from 'three';

const $ = (id) => document.getElementById(id), V = () => new THREE.Vector3();
let o = null, G = null, T = V(), yaw = 0, pitch = 0, dist = 5, yaw0 = 0, lim = [1, 14], moved = false, url = null, file = null;
const D = V(), clamp = THREE.MathUtils.clamp;

export function bind(opt) {
  o = opt; const el = $('photo-pad'), on = new Map(); let gap = 0;
  const span = () => { const [a, b] = [...on.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  el.addEventListener('pointerdown', (e) => { on.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { el.setPointerCapture(e.pointerId); } catch { /* nevadí */ } if (on.size === 2) gap = span(); });
  el.addEventListener('pointermove', (e) => {
    const q = on.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
    if (on.size === 1) turn(-dx * 0.006, dy * 0.005);
    else if (on.size === 2) { const s = span(); if (gap > 0 && s > 0) zoom(gap / s); gap = s; }
  });
  const end = (e) => { on.delete(e.pointerId); gap = on.size === 2 ? span() : 0; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -60, 60) * 0.004)); }, { passive: false });
  $('photo-dof').onclick = () => { G.photo.dof = !G.photo.dof; $('photo-dof').classList.toggle('on', G.photo.dof); };
  $('photo-close').onclick = () => { drop(); o.close(); };
  $('photo-snap').onclick = snap; $('photo-again').onclick = drop; $('photo-save').onclick = save;
}
const touch = () => { if (!moved) { moved = true; $('photo-tip').classList.add('hidden'); } };
function turn(a, b) { touch(); yaw += a; if (!G.is3d) yaw = clamp(yaw, yaw0 - 0.7, yaw0 + 0.7); pitch = clamp(pitch + b, -0.12, 1.3); }
function zoom(k) { touch(); dist = clamp(dist * k, lim[0], lim[1]); }

// začíná se přesně z pohledu, ve kterém se hra zastavila
export function open(g) {
  G = g; const c = o.camera, p = g.player, k = g.scale || 1, f = c.getWorldDirection(V());
  dist = clamp(c.position.distanceTo(D.set(p.x, p.y + 0.6 * k, p.z)), 1.5 * k, 40); T = c.position.clone().addScaledVector(f, dist);
  yaw = yaw0 = Math.atan2(-f.z, -f.x); pitch = clamp(Math.asin(-f.y), -0.12, 1.3); lim = [Math.min(dist, 1.6 * k), Math.max(dist * 1.6, 9 * k)];
  if (g.mesh && !g.player.hidden) g.mesh.visible = true;   // po nárazu křeček bliká, na fotce má být vidět
  moved = false; $('photo-tip').classList.remove('hidden'); $('photo-flash').classList.remove('go');
  g.photo = { dof: false }; $('photo-dof').classList.remove('on'); drop();
}
export function tick(dt = 0) {
  // jakmile se kamera pohne, srovná se na křečka a točí se kolem něj
  if (moved) { const p = G.player, k = G.scale || 1; T.lerp(D.set(p.x, p.y + 0.5 * k, p.z), 1 - Math.exp(-dt * 5)); }
  const c = Math.cos(pitch); D.set(T.x + Math.cos(yaw) * c * dist, T.y + Math.sin(pitch) * dist, T.z + Math.sin(yaw) * c * dist);
  const a = [T.x, T.y, T.z], b = [D.x, D.y, D.z]; let t = 1;
  if (G.is3d) for (const s of G.solids) { if (s.y1 < T.y + 0.8) continue; const q = o.hit(a, b, [s.x0 - 0.3, s.y0, s.z0 - 0.3, s.x1 + 0.3, s.y1 + 0.3, s.z1 + 0.3]); if (q > 0 && q < t) t = q; }   // kamera neprojde zdí
  o.camera.position.copy(T).lerp(D, t < 1 ? Math.max(0.15, t * 0.94) : 1); o.camera.lookAt(T);
}
let busy = null;   // fotka, na kterou se čeká; po odchodu z fotorežimu už nesmí vyskočit
function snap() {
  if (busy) return; const my = busy = {};
  $('photo-flash').classList.remove('go'); void $('photo-flash').offsetWidth; $('photo-flash').classList.add('go');
  tick(); o.shoot((blob) => {
    if (busy !== my) return; drop(); if (!blob) return; file = new File([blob], `krecci-${Date.now()}.jpg`, { type: 'image/jpeg' });
    url = URL.createObjectURL(blob); $('photo-img').src = url; $('photo-view').classList.remove('hidden');
  });
}
function drop() { busy = null; $('photo-view').classList.add('hidden'); $('photo-img').removeAttribute('src'); if (url) URL.revokeObjectURL(url); url = file = null; }
// telefon nabídne Uložit obrázek, počítač ho rovnou stáhne
function save() {
  if (!file) return;
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).then(drop, () => {}); return; }
  const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); setTimeout(drop, 400);
}
