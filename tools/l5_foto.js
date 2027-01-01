// Level 5 ve 3D: snímky z pevných míst na trase, cena snímku a průjezd celým levelem. Používá se z konzole hry.
// await import('/tools/l5_foto.js'); await __l5foto('pred'); await __l5mereni(); __l5projed('lili')
// Obrázky přijme místní přijímač na portu 4325 (jméno souboru = značka a místo).
window.__l5err = window.__l5err || []; addEventListener('error', (e) => __l5err.push(e.message)); addEventListener('unhandledrejection', (e) => __l5err.push(String(e.reason)));
// místo: [ujetá dráha auta, kamera vůči autu (vzad, doprava, výš, kam míří: vzad, doprava, výš) nebo nic = kamera ze hry]
window.__l5mista = {
  kolbenova: [70], fenix: [142], auto: [300, [19, 5.5, 4.2, 0, -0.5, 3.4]], most: [420], podebradska: [770], sidliste: [1120],
  zavery1: ['scena', 2.3], zavery2: ['scena', 6.2],
};
// při čekání se hra zastaví, aby mezitím neujela
const wait = async (t) => { const s = __game.state, a = s && s.state; if (s) s.state = 'pause'; await new Promise((r) => setTimeout(r, t)); if (s) s.state = a; };
const calm = (s) => { s.player.inv = 0; s.hearts = 5; };
window.__l5jed = (to, max = 120) => { const g = __game, s = g.state; let n = 0; while (s.state === 'scene' && !s.finishBox && n++ < 1500) g.tick(1 / 60); for (n = 0; n < max * 60 && s.state === 'play' && !(s.l5 && s.l5.s >= to); n++) { calm(s); g.tick(1 / 60); if (n % 6 === 0) g.vis(0.1); } return s.l5 && s.l5.s; };
window.__l5na = async (name) => {
  const g = __game, [to, v] = __l5mista[name]; let s = g.state;
  if (to === 'scena') { if (s.state === 'play') __l5jed(1e9); let t = s.scene ? s.scene.t : 0; for (; t < v && s.state === 'scene'; t += 1 / 60) g.tick(1 / 60); }
  else { __l5jed(to); calm(s); }
  await wait(500); s = g.state;
  for (let i = 0; i < 40; i++) { calm(s); if (to !== 'scena') { g.tick(1 / 60); } g.vis(1 / 60); if (i % 10 === 9) g.hd.render(1 / 60, s); }
  if (v && to !== 'scena') { const c = s.l5.car || null, p = s.player, hx = p.hx, hz = p.hz, x = c ? c.x : p.x + hx * 24, z = c ? c.z : p.z + hz * 24, P = (b, r, y) => [x - hx * b - hz * r, y, z - hz * b + hx * r]; g.view(...P(...v.slice(0, 3)), ...P(...v.slice(3))); } else g.view();
  g.vis(1 / 60); g.hd.render(1 / 60, s);
};
const setup = (w, h, pr) => { const g = __game, r = g.renderer; r.setPixelRatio(pr); r.setSize(w, h, false); g.camera.aspect = w / h; g.camera.fov = 55; g.camera.updateProjectionMatrix(); };
const back = () => { __game.view(); dispatchEvent(new Event('resize')); };
window.__l5foto = async (tag, names = Object.keys(__l5mista), { kind = 'lili', w = 1280, h = 800, pr = 1.6, port = 4325 } = {}) => {
  const g = __game, out = []; g.start(kind, '3d', 5); await wait(1500);
  for (const n of names) { setup(w, h, pr); await __l5na(n); const s = g.state; if (s.state === 'play') { g.tick(1 / 60); } g.vis(1 / 60); const b = await new Promise((q) => { g.hd.render(1 / 60, s); g.renderer.domElement.toBlob(q, 'image/jpeg', 0.9); }); out.push(n + ' ' + (await fetch(`http://127.0.0.1:${port}/${tag}-${n}`, { method: 'POST', body: b })).status); }
  back(); if (g.state) g.state.state = 'over'; return [out, __l5err];
};
// cena snímku na každém místě: z několika kol se bere nejnižší hodnota, protože vedle měří i jiná sezení
window.__l5mereni = async (names = ['kolbenova', 'most', 'podebradska', 'sidliste'], { kind = 'lili', w = 1280, h = 800, pr = 1.5, rounds = 7 } = {}) => {
  const g = __game, r = g.renderer, out = {}; g.start(kind, '3d', 5); await wait(1500);
  for (const n of names) { setup(w, h, pr); await __l5na(n); g.hd.bench(3); let ms = 1e9, cpu = 1e9; for (let i = 0; i < rounds; i++) { const b = g.hd.bench(8); ms = Math.min(ms, b.ms); cpu = Math.min(cpu, b.cpu); await wait(60); } r.info.autoReset = false; r.info.reset(); g.hd.render(1 / 60, g.state); out[n] = `${ms} ms, procesor ${cpu}, volání ${r.info.render.calls}, troj. ${r.info.render.triangles}`; r.info.autoReset = true; }
  out.pamet = JSON.stringify(r.info.memory); back(); g.state.state = 'over'; return out;
};
// průjezd celým levelem: řidič se vyhýbá nástrahám a přeskakuje, co nestihne; končí výhrou po závěrečné scéně
window.__l5projed = (kind, max = 400) => {
  const g = __game, I = g.input; g.start(kind, '3d', 5); const s = g.state; let t = 0, n = 0, deaths = 0, last = s.state;
  while (s.state === 'scene' && n++ < 1500) g.tick(1 / 60);
  for (; t < max && !['win', 'over'].includes(s.state); t += 1 / 60) {
    const q = s.l5; I.keys.left = I.keys.right = false;
    if (s.state === 'play' && q) {
      let best = q.off, cost = 1e9;
      for (let o = -8; o <= 8; o += 0.5) { let c = Math.abs(o - q.off) * 0.3 + Math.abs(o) * 0.05; for (const h of q.haz) { if (h.type === 'move' && !h.on) continue; const d = h.s - q.sp, v = h.type === 'move' ? q.v + h.speed : q.v, near = (h.len || 1.2) + 2; if (d < -near || d > Math.max(near, v * 1.5)) continue; const r = (h.wid || (h.type === 'hole' ? 1.45 : 1.05)) + 1.2, k = Math.abs(h.off - o); if (k < r) c += (r - k + 1) * 20; } if (c < cost) { cost = c; best = o; } }
      if (best - q.off > 0.3) I.keys.right = true; else if (best - q.off < -0.3) I.keys.left = true;
    }
    g.tick(1 / 60); if (s.state === 'dead' && last !== 'dead') deaths++; last = s.state;
  }
  I.keys.left = I.keys.right = false; return { kind, state: s.state, t: +t.toFixed(0), hits: s.hits, deaths, seeds: s.seeds + '/' + s.seedsTotal, err: __l5err };
};
