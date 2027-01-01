// Level 3 ve 3D (tramvaj): snímky z pevných míst, cena snímku a průchod levelem. Používá se z konzole,
// obrázky přijme místní přijímač na portu 4333. __l3foto('pred') vyfotí všechna místa, __l3mereni() změří cenu snímku.
// místo: [kde stojí křeček, odkud a kam se kouká kamera]
window.__l3mista = {
  hra: [[30, 0, 0], [22, 4.2, 0.6, 46, 2.4, -0.4]],
  ulicka: [[90, 0, 2], [64, 15, 0, 130, 9, 0]],
  sedacky: [[62, 0, -13], [54, 11, 4, 72, 11, -20]],
  dvere: [[74, 0, 12], [66, 9, 0, 78, 11, 22]],
  kloub: [[138, 0, 0], [122, 9, 1, 160, 8, 0]],
  podsedak: [[96, 0, -15], [90.5, 2.6, -10, 104, 3, -18.5]],
  ridic: [[470, 0, 2], [446, 12, -4, 487, 15, 2]],
};
const spi = (ms) => new Promise((r) => setTimeout(r, ms));
window.__l3chyby = window.__l3chyby || []; addEventListener('error', (e) => __l3chyby.push(e.message));
// lidé chodí náhodně; pevné semínko drží srovnání stejné
window.__l3start = async (kind = 'lili', wait = 2500) => {
  const r0 = Math.random; let q = 12345; Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const g = __game; g.start(kind, '3d', 3); const s = g.state; let n = 0;
  while (s.state === 'scene' && n++ < 1500) g.tick(1 / 60); await spi(wait); for (let i = 0; i < 30; i++) g.tick(1 / 60); s.state = 'over'; Math.random = r0; return s;
};
window.__l3na = async (name) => {
  const g = __game, s = g.state, [p, v] = __l3mista[name]; Object.assign(s.player, { x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, inv: 0, hx: 1, hz: 0 });
  g.view(...v); for (let i = 0; i < 6; i++) { g.vis(1 / 60); g.hd.render(1 / 60, s); } await spi(60); g.vis(0); g.hd.render(1 / 60, s);
};
const platno = (w, h, pr, fov = 55) => { const g = __game, r = g.renderer; r.setPixelRatio(pr); r.setSize(w, h, false); g.camera.aspect = w / h; g.camera.fov = fov; g.camera.updateProjectionMatrix(); };
window.__l3foto = async (tag, names = Object.keys(__l3mista), w = 1280, h = 800, pr = 1.5) => {
  const g = __game, out = []; platno(w, h, pr);
  for (const n of names) { await __l3na(n); const b = await new Promise((q) => { g.hd.render(1 / 60, g.state); g.renderer.domElement.toBlob(q, 'image/jpeg', 0.92); }); out.push(n + ' ' + (await fetch(`http://127.0.0.1:4333/${tag}-${n}`, { method: 'POST', body: b })).status); }
  g.view(); dispatchEvent(new Event('resize')); return out;
};
// cena snímku: nejnižší z několika měření na každém místě při pevném rozlišení
window.__l3mereni = async (names = Object.keys(__l3mista), w = 1280, h = 800, pr = 1.5, kol = 5, n = 8) => {
  const g = __game, r = g.renderer, out = {}; platno(w, h, pr); let sum = 0;
  for (const m of names) { await __l3na(m); g.hd.bench(3); let best = 1e9, cpu = 1e9; for (let i = 0; i < kol; i++) { const b = g.hd.bench(n); best = Math.min(best, b.ms); cpu = Math.min(cpu, b.cpu); await spi(15); } r.info.autoReset = false; r.info.reset(); g.hd.render(1 / 60, g.state); out[m] = [best, cpu, r.info.render.calls, r.info.render.triangles]; r.info.autoReset = true; sum += best; }
  out.prumer = +(sum / names.length).toFixed(2); out.pamet = { ...r.info.memory }; g.view(); dispatchEvent(new Event('resize')); return out;
};
