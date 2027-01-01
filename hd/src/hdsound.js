// Zvuky okolí ze skutečných nahrávek (seznam a autoři: sounds/ZDROJE.md) a dvě naše skladby. Smyčky hrají tiše pod hrou,
// věci s místem v levelu sílí, když se k nim křeček přiblíží, a jdou z té strany, kde stojí.
import { audio, isMuted } from './audio.js';

// celý level: [nahrávka, hlasitost]
const BED = {
  1: [['obyvak', 0.5]], 2: [['sidliste', 0.5]], 3: [['tramvaj', 0.6]], 4: [['mesto', 0.55], ['park', 0.2]], 5: [['mesto', 0.3]],
  100: [['mesto', 0.35]], 101: [['auto', 0.55]], 102: [['park', 0.45]], 103: [['krb', 0.55]], 104: [['brusle', 0.4]], 105: [['jidelna', 0.45], ['smazeni', 0.18]],
  106: [['zavod', 0.5]], 107: [['vitr', 0.55]], 108: [['vitr', 0.5]], 109: [['podvodou', 0.7]], 110: [['hodiny', 0.3], ['noc', 0.16]],
  111: [['vlny', 0.45], ['zaby', 0.16]], 112: [], 113: [['noc', 0.12]], 114: [['draha', 0.28]],
};
const APPLAUSE = [104, 106, 113];   // po výhře zatleská publikum
const MUSIC = ['obyvak', 'zavod'], TV = { x: -3, z: 16 };   // vlastní hudba (tools/hudba.py); v levelu 1 hraje televize v obýváku
const FADE = 1.2, PEAK = 8;   // PEAK: v kolikáté vteřině nahrávky je tramvaj nejblíž
let bus = null, lvl = null, gen = 0, t = 0, places = [], trams = [], passed = 0, won = false;
const bufs = new Map(), voices = new Map();

// Konec smyčky se prolne do začátku, aby nebyl slyšet šev.
function loopable(ctx, b, name) {
  const n = Math.min(Math.floor(FADE * b.sampleRate), b.length >> 2), len = b.length - n, out = ctx.createBuffer(b.numberOfChannels, len, b.sampleRate);
  const tune = MUSIC.includes(name);   // v hudbě jsou na švu dvakrát tytéž noty, proto se prolíná rovně, jinak by zesílily
  for (let c = 0; c < b.numberOfChannels; c++) {
    const a = b.getChannelData(c), d = out.getChannelData(c); d.set(a.subarray(0, len));
    for (let i = 0; i < n; i++) { const q = i / n, k = q * Math.PI / 2; d[i] = tune ? a[i] * q + a[len + i] * (1 - q) : a[i] * Math.sin(k) + a[len + i] * Math.cos(k); }
  }
  return out;
}
function load(ctx, name, loop) {
  if (!bufs.has(name)) bufs.set(name, fetch(`sounds/${name}.m4a`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((a) => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then((b) => (loop ? loopable(ctx, b, name) : b)).catch(() => null));   // bez nahrávky se hraje dál, jen potichu
  return bufs.get(name);
}
function makeBus(ctx) { if (!bus || bus.context !== ctx) { bus = ctx.createGain(); bus.gain.value = 0; bus.connect(ctx.destination); } return bus; }
function chain(ctx, vol, pan = 0) {
  const g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; g.gain.value = vol;
  if (p) { p.pan.value = pan; g.connect(p).connect(makeBus(ctx)); } else g.connect(makeBus(ctx));
  return { g, p };
}
function loop(ctx, name) {
  const v = { ...chain(ctx, 0), src: null, f: null }, my = gen; voices.set(name, v); if (name === 'obyvak') { v.f = ctx.createBiquadFilter(); v.f.type = 'lowpass'; v.f.frequency.value = 9000; v.f.connect(v.g); }
  load(ctx, name, true).then((b) => { if (!b || my !== gen) return; v.src = ctx.createBufferSource(); v.src.buffer = b; v.src.loop = true; v.src.connect(v.f || v.g); v.src.start(0, MUSIC.includes(name) ? 0 : Math.random() * b.duration); });
  return v;
}
// jeden zvuk z místa v levelu (vzlet holubů, průjezd tramvaje)
export function once(name, pos, vol = 0.5, far = 60, from = 0) {
  const ctx = audio(); if (!ctx || !lvl || isMuted()) return; const my = gen, h = pos ? hear(pos, far) : { k: 1, pan: 0 }; if (h.k <= 0.01) return;
  load(ctx, name, false).then((b) => { if (!b || my !== gen) return; const c = chain(ctx, vol * h.k, h.pan), s = ctx.createBufferSource(); s.buffer = b; s.connect(c.g); if (from > 0.3) { c.g.gain.setValueAtTime(0, ctx.currentTime); c.g.gain.linearRampToValueAtTime(vol * h.k, ctx.currentTime + 0.5); } s.start(0, Math.min(from, b.duration - 0.1)); });
}
// tramvaj, která jezdí venku: když se blíží ke křečkovi, pustí se průjezd tak, aby byl nejhlasitější právě u něj
export const tram = (mesh) => { trams.push({ mesh, x: null, z: 0 }); };
// trvalý zdroj na místě: děti na hřišti, voda
export const place = (name, pos, vol = 0.5, far = 70) => { places.push({ name, pos, vol, far }); };

// jak silně a z které strany je věc slyšet; měří se od křečka, strany podle kamery
const ear = { x: 0, z: 0, rx: 1, rz: 0 };
function hear(pos, far) {
  const dx = pos.x - ear.x, dz = pos.z - ear.z, d = Math.hypot(dx, dz), k = Math.max(0, 1 - d / far);
  return { k: k * k, pan: d < 1 ? 0 : Math.max(-0.8, Math.min(0.8, ((dx * ear.rx + dz * ear.rz) / d) * Math.min(1, d / 12))) };
}
export function leave() {
  gen++; lvl = null; places = []; trams = []; passed = 0; won = false; t = 0;
  for (const v of voices.values()) { const now = v.g.context.currentTime; v.g.gain.setTargetAtTime(0, now, 0.15); if (v.src) v.src.stop(now + 0.9); }
  voices.clear();
}
export function enter(G, root) {
  lvl = G;
  if (G.level < 100) root.traverse((o) => { if (o.userData.hdWater) place('jezirko', o.position, 0.7, 45); });
  if (G.level < 100 && G.level !== 3) for (const m of G.movers) if (Math.max(m.d || 0, m.w || 0) > 25) tram(m.mesh);
  const need = new Set([...(BED[G.level] || []).map((b) => b[0]), ...places.map((p) => p.name), 'holubi', 'prujezd', 'dest', 'potlesk', ...(G.level === 5 ? ['motor'] : [])]);
  for (const k of bufs.keys()) if (!need.has(k)) bufs.delete(k);   // nahrávky z minulého levelu uvolní paměť
}
export function tick(dt, G, camera, rain) {
  const ctx = audio(); if (!ctx) return;
  t += dt; if (t < 0.1) return; const STEP = t; t = 0;
  const live = lvl && G === lvl && ['play', 'scene', 'ride', 'win'].includes(G.state), now = ctx.currentTime;
  makeBus(ctx).gain.setTargetAtTime(isMuted() ? 0 : live ? 1.4 : G && G.photo ? 0.7 : 0, now, isMuted() ? 0.04 : live ? 0.4 : 0.15);
  if (!live) return;
  const p = G.player, e = camera.matrixWorld.elements, n = Math.hypot(e[0], e[2]) || 1; ear.x = p.x; ear.z = p.z; ear.rx = e[0] / n; ear.rz = e[2] / n;
  const want = new Map(); for (const [name, vol] of BED[G.level] || []) want.set(name, { vol, pan: 0 });
  if (rain) want.set('dest', { vol: 0.55 * rain, pan: 0 });
  // motor Mazdy před křečkem: výš a hlasitěji podle rychlosti, na semaforu jen běží na volnoběh, doma zhasne
  if (G.level === 5) { const k = Math.min(1, ((G.l5 && G.l5.v) || 0) / 20); want.set('motor', { vol: G.l5 && G.state !== 'play' ? 0 : 0.4 + 0.4 * k, pan: 0, rate: 0.6 + 0.6 * k }); }
  // televize: čím dál od obýváku, tím tišší a tlumenější, po celém levelu je ale slyšet
  if (G.level === 1 && G.is3d) { const d = Math.hypot(ear.x - TV.x, ear.z - TV.z) + Math.abs(p.y) * 2, k = Math.max(0, 1 - d / 150); want.set('obyvak', { vol: 0.24 + 0.34 * k * k, pan: hear(TV, 1e4).pan * 0.5 * Math.min(1, d / 30), cut: 1300 + 8000 * k * k * k }); }
  for (const s of places) { const h = hear(s.pos, s.far), vol = s.vol * h.k, w = want.get(s.name); if (!w || vol > w.vol) want.set(s.name, { vol, pan: h.pan }); }
  for (const [name, w] of want) {
    let v = voices.get(name); if (!v) { if (w.vol < 0.005) continue; v = loop(ctx, name); }
    if (w.rate && v.src) v.src.playbackRate.setTargetAtTime(w.rate, now, 0.25);
    if (w.cut && v.f) v.f.frequency.setTargetAtTime(w.cut, now, 0.4);
    v.g.gain.setTargetAtTime(w.vol, now, 0.35); if (v.p) v.p.pan.setTargetAtTime(w.pan, now, 0.2);
  }
  // tramvaj kolem: z pohybu vůči křečkovi se spočítá, za jak dlouho a jak blízko projede
  passed -= STEP; if (trams.length) load(ctx, 'prujezd', false);
  for (const q of trams) {
    const m = q.mesh.position, x = m.x - p.x, z = m.z - p.z, on = m.y > -20 && q.mesh.visible, vx = (x - q.x) / STEP, vz = (z - q.z) / STEP, vv = vx * vx + vz * vz, was = q.x !== null;
    q.x = on ? x : null; q.z = z; if (!on || !was || passed > 0 || vv < 36 || vv > 3600) continue;
    const left = -(x * vx + z * vz) / vv, near = Math.hypot(x + vx * left, z + vz * left); if (left < 0.5 || left > PEAK || near > 60) continue;
    const at = { x: p.x + (x + vx * left), z: p.z + (z + vz * left) }; once('prujezd', at, 0.9, 130, PEAK - left); passed = left + 3.5;
  }
  if (G.state === 'win' && !won) { won = true; if (APPLAUSE.includes(G.level)) once('potlesk', null, 0.8); }
}
document.addEventListener('visibilitychange', () => { const c = audio(); if (!c) return; if (document.hidden) c.suspend(); else c.resume(); });
export const debug = { voices, bufs, get places() { return places; }, get bus() { return bus; }, BED };
