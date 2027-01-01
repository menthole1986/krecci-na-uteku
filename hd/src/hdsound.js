// Zvuky okolí ze skutečných nahrávek (seznam a autoři: sounds/ZDROJE.md). Smyčky hrají tiše pod hrou,
// věci s místem v levelu sílí, když se k nim křeček přiblíží, a jdou z té strany, kde stojí.
import { audio, isMuted } from './audio.js';

// celý level: [nahrávka, hlasitost]
const BED = {
  1: [['byt', 0.5]], 2: [['sidliste', 0.5]], 3: [['tramvaj', 0.6]], 4: [['park', 0.45]], 5: [['mesto', 0.5]],
  100: [['mesto', 0.35]], 101: [['auto', 0.55]], 102: [['park', 0.45]], 103: [['krb', 0.55]], 104: [['brusle', 0.4]], 105: [['jidelna', 0.45], ['smazeni', 0.18]],
  106: [['byt', 0.3]], 107: [['vitr', 0.55]], 108: [['vitr', 0.5]], 109: [['podvodou', 0.7]], 110: [['hodiny', 0.3], ['noc', 0.16]],
  111: [['vlny', 0.45], ['zaby', 0.16]], 112: [], 113: [['noc', 0.12]], 114: [['draha', 0.28]],
};
const APPLAUSE = [104, 106, 113];   // po výhře zatleská publikum
const FADE = 1.2;
let bus = null, lvl = null, gen = 0, t = 0, places = [], passed = 0, won = false;
const bufs = new Map(), voices = new Map();

// Konec smyčky se prolne do začátku, aby nebyl slyšet šev.
function loopable(ctx, b) {
  const n = Math.min(Math.floor(FADE * b.sampleRate), b.length >> 2), len = b.length - n, out = ctx.createBuffer(b.numberOfChannels, len, b.sampleRate);
  for (let c = 0; c < b.numberOfChannels; c++) {
    const a = b.getChannelData(c), d = out.getChannelData(c); d.set(a.subarray(0, len));
    for (let i = 0; i < n; i++) { const k = (i / n) * Math.PI / 2; d[i] = a[i] * Math.sin(k) + a[len + i] * Math.cos(k); }
  }
  return out;
}
function load(ctx, name, loop) {
  if (!bufs.has(name)) bufs.set(name, fetch(`sounds/${name}.m4a`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((a) => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then((b) => (loop ? loopable(ctx, b) : b)).catch(() => null));   // bez nahrávky se hraje dál, jen potichu
  return bufs.get(name);
}
function makeBus(ctx) { if (!bus || bus.context !== ctx) { bus = ctx.createGain(); bus.gain.value = 0; bus.connect(ctx.destination); } return bus; }
function chain(ctx, vol, pan = 0) {
  const g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; g.gain.value = vol;
  if (p) { p.pan.value = pan; g.connect(p).connect(makeBus(ctx)); } else g.connect(makeBus(ctx));
  return { g, p };
}
function loop(ctx, name) {
  const v = { ...chain(ctx, 0), src: null }, my = gen; voices.set(name, v);
  load(ctx, name, true).then((b) => { if (!b || my !== gen) return; v.src = ctx.createBufferSource(); v.src.buffer = b; v.src.loop = true; v.src.connect(v.g); v.src.start(0, Math.random() * b.duration); });
  return v;
}
// jeden zvuk z místa v levelu (vzlet holubů, průjezd tramvaje)
export function once(name, pos, vol = 0.5, far = 60) {
  const ctx = audio(); if (!ctx || !lvl || isMuted()) return; const my = gen, h = pos ? hear(pos, far) : { k: 1, pan: 0 }; if (h.k <= 0.01) return;
  load(ctx, name, false).then((b) => { if (!b || my !== gen) return; const c = chain(ctx, vol * h.k, h.pan), s = ctx.createBufferSource(); s.buffer = b; s.connect(c.g); s.start(); });
}
// trvalý zdroj na místě: děti na hřišti, voda
export const place = (name, pos, vol = 0.5, far = 70) => { places.push({ name, pos, vol, far }); };

// jak silně a z které strany je věc slyšet; měří se od křečka, strany podle kamery
const ear = { x: 0, z: 0, rx: 1, rz: 0 };
function hear(pos, far) {
  const dx = pos.x - ear.x, dz = pos.z - ear.z, d = Math.hypot(dx, dz), k = Math.max(0, 1 - d / far);
  return { k: k * k, pan: d < 1 ? 0 : Math.max(-0.8, Math.min(0.8, ((dx * ear.rx + dz * ear.rz) / d) * Math.min(1, d / 12))) };
}
export function leave() {
  gen++; lvl = null; places = []; passed = 0; won = false; t = 0;
  for (const v of voices.values()) { const now = v.g.context.currentTime; v.g.gain.setTargetAtTime(0, now, 0.15); if (v.src) v.src.stop(now + 0.9); }
  voices.clear();
}
export function enter(G, root) {
  lvl = G;
  if (G.level < 100) root.traverse((o) => { if (o.userData.hdWater) place('jezirko', o.position, 0.7, 45); });
  const need = new Set([...(BED[G.level] || []).map((b) => b[0]), ...places.map((p) => p.name), 'holubi', 'prujezd', 'dest', 'potlesk']);
  for (const k of bufs.keys()) if (!need.has(k)) bufs.delete(k);   // nahrávky z minulého levelu uvolní paměť
}
export function tick(dt, G, camera, rain) {
  const ctx = audio(); if (!ctx) return;
  t -= dt; if (t > 0) return; t = 0.1;
  const live = lvl && G === lvl && ['play', 'scene', 'ride', 'win'].includes(G.state), now = ctx.currentTime;
  makeBus(ctx).gain.setTargetAtTime(isMuted() ? 0 : live ? 1.4 : G && G.photo ? 0.7 : 0, now, isMuted() ? 0.04 : live ? 0.4 : 0.15);
  if (!live) return;
  const p = G.player, e = camera.matrixWorld.elements, n = Math.hypot(e[0], e[2]) || 1; ear.x = p.x; ear.z = p.z; ear.rx = e[0] / n; ear.rz = e[2] / n;
  const want = new Map(); for (const [name, vol] of BED[G.level] || []) want.set(name, { vol, pan: 0 });
  if (rain) want.set('dest', { vol: 0.55 * rain, pan: 0 });
  for (const s of places) { const h = hear(s.pos, s.far), vol = s.vol * h.k, w = want.get(s.name); if (!w || vol > w.vol) want.set(s.name, { vol, pan: h.pan }); }
  for (const [name, w] of want) {
    let v = voices.get(name); if (!v) { if (w.vol < 0.005) continue; v = loop(ctx, name); }
    v.g.gain.setTargetAtTime(w.vol, now, 0.35); if (v.p) v.p.pan.setTargetAtTime(w.pan, now, 0.2);
  }
  // dlouhé vozidlo (tramvaj), které projíždí kolem
  passed -= 0.1;
  if (passed <= 0 && G.level < 100 && G.level !== 3) for (const m of G.movers) if (Math.max(m.d || 0, m.w || 0) > 25) { const q = { x: m.x, z: m.z }; if (Math.hypot(q.x - p.x, q.z - p.z) < 60) { once('prujezd', q, 0.9, 110); passed = 22; break; } }
  if (G.state === 'win' && !won) { won = true; if (APPLAUSE.includes(G.level)) once('potlesk', null, 0.8); }
}
document.addEventListener('visibilitychange', () => { const c = audio(); if (!c) return; if (document.hidden) c.suspend(); else c.resume(); });
export const debug = { voices, bufs, get places() { return places; }, get bus() { return bus; }, BED };
