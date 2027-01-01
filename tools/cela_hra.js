// Zkouška celé hry najednou: roboti projdou levely 1 až 5 a všechny bonusy s oběma křečky. Uložený postup hry se nemění.
// await import('/tools/cela_hra.js?1'); __celahra('levely') nebo __celahra('bonusy'); výsledky přibývají v __vysledky
window.__vysledky = []; window.__chyby = window.__chyby || []; addEventListener('error', (e) => __chyby.push(e.message || e.target?.src || '?')); addEventListener('unhandledrejection', (e) => __chyby.push(String(e.reason)));
const N = '?c' + Date.now(), load = (f) => import('/tools/' + f + '.js' + N);
window.__celahra = async (co, kdo = ['lili', 'faflik']) => {
  const save = Storage.prototype.setItem; Storage.prototype.setItem = () => {}; window.__hotovo = false;
  const row = async (n, f) => { const T = performance.now(); let r; try { r = await f(); } catch (e) { r = { chyba: e.message }; } const gl = __game.renderer.getContext(); __vysledky.push({ n, state: r.state || r.stav, t: r.t || r.cas, smrti: r.deaths ?? r.smrti, zasahy: r.hits ?? r.narazy, seeds: r.seeds ?? r.seminka, pos: r.pos || r.misto, chyba: r.chyba, gl: gl.getError(), geo: __game.renderer.info.memory.geometries, tex: __game.renderer.info.memory.textures, s: Math.round((performance.now() - T) / 1000) }); await new Promise((q) => setTimeout(q, 300)); };
  try {
    if (co === 'levely') {
      for (const f of ['l1_bot', 'l3_bot', 'l4_foto', 'l5_foto']) await load(f);
      for (const k of kdo) { await row('1 ' + k, () => __l1bot(k)); await row('2 ' + k, () => __l2projdi(k, 500)); await row('3 ' + k, () => __l3bot(k)); await row('4 ' + k, () => __l4projdi(k)); await row('5 ' + k, () => __l5projed(k)); }
    } else {
      await load('bonus_bot'); await load('b1_bot');
      for (const k of kdo) for (const [n, f] of [['102', () => __run(k, 102, 400)], ['103', () => __xmas(k)], ['104', () => __run(k, 104, 300, __ice)], ['105', () => __tray(k)], ['106', () => __gp(k)], ['107', () => __ski(k)], ['108', () => __kite(k)], ['109', () => __sub(k)], ['110', () => __toys(k)], ['111', () => __boat(k)], ['112', () => __moon(k)], ['113', () => __band(k)], ['114', () => __fair(k)], ['101', () => __slovensko(k)]]) await row(n + ' ' + k, f);
    }
  } finally { Storage.prototype.setItem = save; window.__hotovo = true; }
};
// Level 2: nejkratší cesta po dlaždicích kolem překážek až na zastávku; srdíčka se doplňují, když dlouho stojí, zkusí skočit
window.__l2projdi = (kind, max = 500) => {
  const g = __game, I = g.input; g.start(kind, '3d', 2); const s = g.state, p = s.player; for (let i = 0; i < 1500 && s.state === 'scene'; i++) g.tick(1 / 60);
  const C = 1, X0 = -470, Z0 = -300, NX = 600, NZ = 470, f = s.finishBox, wall = new Uint8Array(NX * NZ), tx = (f[0] + f[3]) / 2, tz = (f[2] + f[5]) / 2;
  for (const b of s.solids) if (b.y1 > 0.5 && b.y0 < 1.2) for (let i = Math.max(0, Math.ceil(b.x0 - 0.9 - X0)); i <= Math.min(NX - 1, b.x1 + 0.9 - X0); i++) for (let j = Math.max(0, Math.ceil(b.z0 - 0.9 - Z0)); j <= Math.min(NZ - 1, b.z1 + 0.9 - Z0); j++) wall[j * NX + i] = 1;
  const at = (x, z) => Math.round(z - Z0) * NX + Math.round(x - X0), next = new Int32Array(NX * NZ).fill(-1), q = [];
  for (let x = Math.ceil(f[0]); x < f[3] + 3; x++) for (let z = f[2] + 1; z < f[5]; z++) { const c = at(x, z); if (!wall[c] && next[c] < 0) { next[c] = c; q.push(c); } }
  for (let k = 0; k < q.length; k++) { const c = q[k], i = c % NX; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = c + b * NX + a; if (i + a < 0 || i + a >= NX || n < 0 || n >= wall.length || next[n] >= 0 || wall[n]) continue; next[n] = c; q.push(n); } }
  let t = 0, hits = 0, lx = 0, lz = 0, still = 0, c = at(p.x, p.z); const cesta = next[c] >= 0, full = s.hearts;
  for (; t < max && !['win', 'over', 'dead'].includes(s.state); t += 1 / 60) {
    if (s.state === 'play') {
      let n = at(p.x, p.z); if (next[n] < 0) { let best = 99; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const m = at(p.x + a, p.z + b), d = Math.hypot(a, b); if (next[m] >= 0 && d < best) { best = d; n = m; } } } else for (let i = 0; i < 2; i++) n = next[n];
      const gx = next[n] === n ? tx : X0 + n % NX, gz = next[n] === n ? p.z : Z0 + Math.floor(n / NX); s.cam.yaw = Math.atan2(gz - p.z, gx - p.x); I.axis.x = 0; I.axis.y = -1; if (s.hearts < full) { hits += full - s.hearts; s.hearts = full; }
      still = Math.hypot(p.x - lx, p.z - lz) < 0.02 ? still + 1 : 0; lx = p.x; lz = p.z; I.press('jump', still > 20 && still % 40 < 12);
    }
    g.tick(1 / 60);
  }
  I.axis.x = I.axis.y = 0; I.press('jump', false); return { state: s.state, t: Math.round(t), hits, seeds: s.seeds + '/' + s.seedsTotal, pos: [p.x, p.y, p.z].map((v) => +v.toFixed(1)), chyba: cesta ? undefined : 'cesta nenalezena' };
};
