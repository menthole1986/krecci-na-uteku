// Bonusy 2, 8 a 14 z pevných míst. Použití v konzoli hry (nejdřív import /tools/bonus_bot.js):
// await import('/tools/b2_foto.js?1'); await __b.shots('dnes', 102); await __b.cost(108); await __b.mem(114)
const g = () => window.__game, zz = (ms) => new Promise((r) => setTimeout(r, ms)), D = 1 / 60;
const quiet = () => { document.querySelectorAll('.screen').forEach((e) => { e.style.display = 'none'; }); document.getElementById('toast').classList.add('hidden'); };
const play = (t = 0) => { const s = g().state; let n = 0; while (s.state === 'scene' && n++ < 1500) g().tick(D); for (let i = 0; i < t * 60; i++) { s.hearts = 9; g().tick(D); } };
const begin = async (l, k = 'lili') => { g().start(k, '3d', l); play(0.1); quiet(); await zz(1200); };
const fly = (x, y, z, t) => { const p = g().state.player; Object.assign(p, { x, y, z, inv: 99 }); g().view(); play(t); for (let i = 0; i < 90; i++) g().vis(D); };
// pohledy: [kamera, kam kouká] nebo příprava hry
export const V = {
  102: [[-10, 15, 32.5, 4, 1, -14], [-22, 5.5, -2, -13, 0.6, -9.5], [9.5, 5, -2.2, 12.5, 1.4, -10], [0, 5.2, -9, 3, 4.5, -28], [-29, 4.6, 15, -38.5, 1.6, 26], [-16, 3.4, -18.5, 8, 1.6, -7]],
  108: [[-34, 31, 17, 0, 23.5, 0], () => fly(112, 27, 0, 0.8), () => fly(338, 30, 0, 1.6), () => fly(655, 24, 0, 3.3), () => fly(880, 25, 14, 0.6), () => fly(1262, 15, 4, 0.5)],
  114: [[-52, 46, 74, 80, 14, -14], [28, 7, 3, 62, 11, 62], () => fair((r) => r.phase === 0 && r.s > 66), () => fair((r) => r.phase === 0 && r.s > 352), () => fair((r) => r.phase === 1 && g().state.player.x > r.HX + 10), () => fair((r) => r.phase === 2 && r.left < 52), () => wheel()],
};
const fair = (c) => { g().view(); window.__fair('lili', 300, (s) => s.run && c(s.run)); quiet(); g().state.state = 'play'; for (let i = 0; i < 90; i++) g().vis(D); g().state.state = 'over'; };
const wheel = () => { window.__toEnd(() => window.__fair('lili')); window.__until(8.5); quiet(); };
const go = async (l, v) => { if (typeof v === 'function') { v(); await zz(300); } else g().view(...v); quiet(); const s = g().state; for (let i = 0; i < 25; i++) { if (typeof v !== 'function' || s.state === 'play') g().vis(D); } for (let i = 0; i < 4; i++) g().hd.render(D, s); };
const post = async (n) => { const b = await new Promise((q) => g().renderer.domElement.toBlob(q, 'image/jpeg', 0.9)); return (await fetch(`http://127.0.0.1:4404/${n}.jpg`, { method: 'POST', body: b })).status; };
window.__b = {
  V, go, begin, post, play, fly, fair, wheel,
  async shots(name, l, only) { await begin(l); await zz(1500); const out = []; for (let i = 0; i < V[l].length; i++) { if (only && !only.includes(i)) continue; await go(l, V[l][i]); out.push(await post(`${name}-${l}-${i}`)); } g().view(); return out.join(); },
  // nejnižší z několika měření na každém místě; souběžná práce čísla jen zvyšuje
  async cost(l, n = 4, only) { await begin(l); const out = []; for (let i = 0; i < V[l].length; i++) { if (only && !only.includes(i)) continue; await go(l, V[l][i]); let m = 999; for (let k = 0; k < n; k++) m = Math.min(m, g().hd.bench(10).ms); g().renderer.info.autoReset = false; g().renderer.info.reset(); g().hd.render(D, g().state); const r = g().renderer.info.render; out.push([m, r.calls, Math.round(r.triangles / 1000) + 'k']); g().renderer.info.autoReset = true; } g().view(); return out.map((a) => a.join(' ')); },
  async mem(l, n = 4) { const out = []; for (let i = 0; i < n; i++) { await begin(l); g().hd.render(D, g().state); const m = g().renderer.info.memory; out.push(`${m.geometries}/${m.textures}`); } return out.join(' '); },
};
// zblízka: __b.near(level, pohled, (run, hráč) => [[kamera a cíl], ...], jméno)
window.__b.near = async (l, i, f, name) => { await begin(l); await zz(1200); await go(l, V[l][i]); const s = g().state, L = f(s.run || {}, s.player), out = []; for (let k = 0; k < L.length; k++) { if (L[k][6]) L[k][6](); g().view(...L[k].slice(0, 6)); quiet(); for (let q = 0; q < 6; q++) g().hd.render(D, s); out.push(await post(`${name}-${k}`)); } g().view(); return out.join(); };
