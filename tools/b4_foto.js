// Bonusy 4, 7 a 12: snímky z pevných míst a cena snímku. V konzoli hry await import('/tools/b4_foto.js?1'),
// pak await __bfoto(104, 'pred') a await __bcena(104). Obrázky přijme místní příjemce na portu 4402.
const H7 = (x, back = 8, up = 4.6, ahead = 16, o = 0, oz = 0) => (s) => { const r = s.run, c = r.C(x) + o; return [[x, r.H(x, c), c], [x - back, r.H(x - back, c) + up, r.C(x - back) + o + oz, x + ahead, r.H(x + ahead, c) + 1.6, r.C(x + ahead) + o * 0.6]]; };
const FLY = (y, z = 0) => () => [[0, y, z], [-36, y + 1.5, z * 0.72, 0, y + 6.2, z * 0.78]], MX = 3000;
window.__bmista = {
  104: { prehled: [[0, 0.05, 25], [38, 17, 40, 0, 1, -4]], start: [[4, 0.05, 20], [9, 5, 31, 0, 1, 8]], led: [[3, 0.05, 6], [8, 1.5, 13, -6, 0.4, -4]], dira: [[10, 0.05, 16], [8, 3.2, 20, 14.5, 0.4, 11.5]], breh: [[-34, 0.05, 4], [-29, 3, 11, -47, 2, -5]], bouda: [[3, 0.05, 27], [11, 4, 24, 0, 5, 47]] },
  107: { start: [[4, 0, 0], (s) => { const y = s.run.H(4, 0); return [-9, y + 6, 4, 18, y + 3, 0]; }], slalom: H7(118), skok: H7(652, 9, 4.2, 18), skaly: H7(786, 8, 4.4, 18), potok: H7(858, 9, 5, 18), rolba: H7(945, 8, 5, 30, 4), les: H7(1120, 6, 2.6, 20, -14, 4) },
  112: { zahrada: [[0, 4.2, 0], [-26, 8, 24, 0, 6, 0]], raketa: [[0, 4.2, 0], [-9, 8, 6, 0, 4.6, 0]], mraky: FLY(150, 3), druzice: FLY(452), kameny: FLY(770, -3), krajina: [[MX - 2, 0, 12], [MX - 24, 7, 24, MX + 10, 4, -6]], vozitko: [[MX - 11, 0, 15], [MX - 7, 3.6, 19, MX - 15, 1.6, 7]], skala: [[MX + 12, 0, -14], [MX + 4, 2.4, -6, MX + 27, 7, -28]] },
};
__bmista[104].snehulak = [[20, 0.05, 0], [38.5, 5, -4.5, 47.5, 4.5, -11.9]]; __bmista[104].strom = [[20, 0.05, 0], [33.3, 6, 33.8, 41.5, 9, 42.2]];
__bmista[107].rolba2 = [[930, 0, 0], (s) => { const r = s.run, c = r.cats[0], y = r.H(c.x, c.z); return [c.x - 22, y + 7, c.z - 15, c.x, y + 5, c.z]; }]; __bmista[107].bouda = [[4, 0, 0], (s) => { const y = s.run.H(-4, 0); return [6, y + 7, -14, -22, y + 5, 0]; }]; __bmista[107].cil = [[1462, 0, 0], (s) => { const r = s.run; return [1448, r.H(1448, 0) + 6, 3, 1500, r.H(1490, 0) + 4, 0]; }]; __bmista[107].potok2 = [[866, 0, 0], (s) => { const r = s.run, c = r.C(870); return [864, r.H(864, c) + 3.5, c - 4, 875, r.H(875, c) - 0.5, c + 4]; }];
const zz = (ms) => new Promise((r) => setTimeout(r, ms)), RAF = window.requestAnimationFrame;
let level = 0, kindNow = '';
window.__bstart = async (lv, kind = 'lili') => {
  window.requestAnimationFrame = () => 0; document.querySelectorAll('.screen').forEach((e) => { e.style.display = 'none'; });
  const g = __game; g.start(kind, '3d', lv); level = lv; kindNow = kind; let n = 0; while (g.state.state === 'scene' && n++ < 1500) g.tick(1 / 60); for (let i = 0; i < 20; i++) g.tick(1 / 60); g.state.state = 'over'; await zz(2600); g.hd.look(); await zz(200); return g.state.run ? 'run' : 'ok';
};
const moonAt = () => { const g = __game, s = g.state; if (s.run && s.run.met) return; s.state = 'play'; s.player.y = 1003; let n = 0; while (!(s.run && s.run.met) && n++ < 1500) g.tick(1 / 60); for (let i = 0; i < 20; i++) g.tick(1 / 60); s.state = 'over'; };
const flyTo = (y, z) => { const g = __game, s = g.state; s.state = 'play'; s.player.y = y - 12; s.player.z = z; s.player.inv = 9; g.tick(1 / 60); let n = 0; while (s.player.y < y && n++ < 120) { s.player.inv = 9; s.player.z = z; g.tick(1 / 60); } s.state = 'over'; };
window.__bna = async (name) => {
  const g = __game, s = g.state; let v = Array.isArray(name) ? name : __bmista[level][name]; if (typeof v === 'function') v = v(s);
  if (level === 112) { if (v[0][0] > 2000) moonAt(); else if (v[0][1] > 20) flyTo(v[0][1], v[0][2]); }
  if (level === 107) { s.state = 'play'; s.player.x = v[0][0] - 0.3; s.player.z = v[0][2]; s.player.y = s.run.H(v[0][0], v[0][2]); s.player.inv = 9; for (let i = 0; i < 2; i++) g.tick(1 / 60); s.state = 'over'; }
  let cam = v[1]; if (typeof cam === 'function') cam = cam(s); if (level !== 112 || v[0][0] > 2000) Object.assign(s.player, { x: v[0][0], y: level === 107 ? s.run.H(v[0][0], v[0][2]) : v[0][1], z: v[0][2] }); Object.assign(s.player, { vx: 0, vy: 0, vz: 0, inv: 0 }); document.getElementById('toast').classList.add('hidden');
  if (level === 112 && v[0][1] > 20) { const d = s.player.y - v[0][1]; cam = cam.map((q, i) => (i === 1 || i === 4 ? q + d : q)); } g.view(...cam); for (let i = 0; i < 14; i++) { g.vis(1 / 30); g.hd.render(1 / 30, s); } await zz(40); g.vis(0); g.hd.render(1 / 60, s);
};
const okno = (w, h, pr) => { const g = __game, r = g.renderer; r.setPixelRatio(pr); r.setSize(w, h, false); g.camera.aspect = w / h; g.camera.fov = 55; g.camera.updateProjectionMatrix(); };
const konec = (fov) => { const g = __game; g.view(); g.camera.fov = fov; dispatchEvent(new Event('resize')); };
window.__bfoto = async (lv, tag, names = Object.keys(__bmista[lv]), w = 1280, h = 800, pr = 1) => {
  if (level !== lv || tag) await __bstart(lv, kindNow || 'lili'); const g = __game, out = [], fov = g.camera.fov; okno(w, h, pr);
  for (const n of names) { await __bna(n); const b = await new Promise((q) => { g.hd.render(1 / 60, g.state); g.renderer.domElement.toBlob(q, 'image/jpeg', 0.9); }); const id = Array.isArray(n) ? 'volny' : n; await fetch(`http://127.0.0.1:4402/${lv}-${tag}-${id}.jpg`, { method: 'POST', body: b }); out.push(id); }
  konec(fov); return out.join();
};
// cena snímku: nejnižší z několika měření, pevné rozlišení; [ms, ms procesoru, volání, trojúhelníky]
window.__bcena = async (lv, names = Object.keys(__bmista[lv]), k = 6, w = 1280, h = 800, pr = 1) => {
  await __bstart(lv); const g = __game, r = g.renderer, out = {}, fov = g.camera.fov; okno(w, h, pr);
  for (const n of names) { await __bna(n); const a = []; g.hd.bench(3); for (let i = 0; i < k; i++) { a.push(g.hd.bench(8)); await zz(8); } a.sort((x, y) => x.ms - y.ms); r.info.autoReset = false; r.info.reset(); g.hd.render(1 / 60, g.state); out[n] = [a[0].ms, a[0].cpu, r.info.render.calls, r.info.render.triangles]; r.info.autoReset = true; }
  out.pamet = JSON.stringify(r.info.memory); konec(fov); return out;
};
// starý a nový vzhled střídavě na jedné stránce: {místo: [starý ms, nový ms, poměr]}
window.__bab = async (lv, names = Object.keys(__bmista[lv]), kol = 2) => {
  const url = location.href, best = [{}, {}]; for (let i = 0; i < kol * 2; i++) { const nov = i % 2; history.replaceState(null, '', nov ? url : url + '&stare=1'); const c = await __bcena(lv, names, 5); for (const n of names) best[nov][n] = Math.min(best[nov][n] ?? 99, c[n][0]); } history.replaceState(null, '', url);
  const out = {}; let a = 0, b = 0; for (const n of names) { a += best[0][n]; b += best[1][n]; out[n] = [best[0][n], best[1][n], +(best[1][n] / best[0][n]).toFixed(2)]; } out.celkem = +(b / a).toFixed(3); return out;
};
window.__bkonec = () => { window.requestAnimationFrame = RAF; };
