// Level 1 ve 3D: snímky z pevných míst, cena snímku a průchod levelem. Používá se z konzole, obrázky přijme místní přijímač na portu 4319.
// __l1foto('pred') vyfotí všechna místa, __l1mereni() změří cenu snímku na každém z nich.
window.__l1mista = {
  pokoj: [[14, 0, 6], [24.5, 7.2, -2.5, 8, 2.2, 21]],
  postel: [[13, 0, 14], [10.5, 2.6, 9, 22, 2.2, 25.5]],
  klec: [[3.4, 6, 14.6], [7.4, 10.2, 17.2, 2.2, 7.2, 7.5]],
  obyvak: [[-13, 0, 2], [-9, 5.4, -3.5, -23, 2, 20]],
  kuchyn: [[-20, 0, -11], [-14, 5.2, -6.5, -27.5, 3.6, -20.5]],
  predsin: [[10.5, 0, -14], [8.6, 3.4, -8.5, 13.5, 2.6, -36]],
  chodba: [[11, 0, -52], [11, 3.6, -46.5, 10.5, 3, -80]],
  vytah: [[46, 0, -118], [41, 4.4, -108, 48, 4, -136]],
  prizemi: [[52, -36, -96], [45, -31, -100, 66, -33, -84]],
  zrcadlo: [[14, 0, -22], [11, 4.5, -17, 22, 8, -32]], stul: [[2, 0, 24], [9, 9, 21, 1.5, 7, 26]], komoda: [[24, 0, 0], [21, 6.5, 1.5, 30, 4.5, -2.5]], tv: [[-10, 0, 16], [-13, 5, 15.5, -2, 5, 16.5]], stolek: [[-9, 0, 9], [-9.5, 5.2, 9.5, -14, 2, 15]], lednice: [[-11, 0, -10], [-9, 8, -8, -11.5, 9, -20]], schody: [[30, -4, -155], [27, 2.5, -160, 62, -6, -158]], hala: [[46, -36, -112], [60, -31, -110, 38, -31, -128]], venku: [[-10, 0, 32], [-26, 5, 31, -6, 2, 38]],
};
window.__l1start = async (kind = 'lili') => { const g = __game; g.start(kind, '3d', 1); const s = g.state; let n = 0; while (s.state === 'scene' && n++ < 1500) g.tick(1 / 60); for (let i = 0; i < 30; i++) g.tick(1 / 60); s.state = 'over'; await new Promise((r) => setTimeout(r, 300)); return s; };
window.__l1na = async (name) => { const g = __game, s = g.state, [p, v] = __l1mista[name]; Object.assign(s.player, { x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, inv: 0 }); s.feet.forEach((f) => { f.mesh.visible = false; }); g.view(...v); for (let i = 0; i < 12; i++) { g.vis(1 / 30); g.hd.render(1 / 30, s); } await new Promise((r) => setTimeout(r, 60)); g.vis(0); g.hd.render(1 / 60, s); };
window.__l1zakl = ['pokoj', 'postel', 'klec', 'obyvak', 'kuchyn', 'predsin', 'chodba', 'vytah', 'prizemi'];
window.__l1foto = async (tag, names = __l1zakl, w = 1280, h = 800) => {
  const g = __game, r = g.renderer, out = []; const keep = [r.getPixelRatio()];
  r.setPixelRatio(1.6); r.setSize(w, h, false); g.camera.aspect = w / h; g.camera.fov = 55; g.camera.updateProjectionMatrix();
  for (const n of names) { await __l1na(n); const b = await new Promise((q) => { g.hd.render(1 / 60, g.state); r.domElement.toBlob(q, 'image/jpeg', 0.9); }); out.push(n + ' ' + (await fetch(`http://127.0.0.1:4319/${tag}-${n}`, { method: 'POST', body: b })).status); }
  g.view(); r.setPixelRatio(keep[0]); dispatchEvent(new Event('resize')); return out;
};
// cena snímku: medián pěti měření na každém místě, pevné rozlišení, ať jde porovnat různé verze
window.__l1mereni = async (names = __l1zakl, w = 1280, h = 800, pr = 1.5) => {
  const g = __game, r = g.renderer, out = {}; r.setPixelRatio(pr); r.setSize(w, h, false); g.camera.aspect = w / h; g.camera.fov = 55; g.camera.updateProjectionMatrix();
  for (const n of names) { await __l1na(n); const a = []; g.hd.bench(4); for (let i = 0; i < 5; i++) { a.push(g.hd.bench(12)); await new Promise((q) => setTimeout(q, 10)); } a.sort((x, y) => x.ms - y.ms); r.info.autoReset = false; r.info.reset(); g.hd.render(1 / 60, g.state); out[n] = `${a[2].ms} ms (procesor ${a[2].cpu}) volání ${r.info.render.calls} troj. ${r.info.render.triangles}`; r.info.autoReset = true; }
  out.pamet = JSON.stringify(r.info.memory); g.view(); dispatchEvent(new Event('resize')); return out;
};
// otisk všeho, na čem záleží hře: kolize, sbírané věci, nepřátelé, kontrolní body. Po změně vzhledu musí být stejný.
window.__l1otisk = async (kind) => { const g = __game; g.start(kind, '3d', 1); const s = g.state, r = (v) => +(+v).toFixed(3);
  const d = [s.solids.map((o) => [o.x0, o.y0, o.z0, o.x1, o.y1, o.z1].map(r).concat(!!o.bouncy)), s.pickups.map((p) => [p.type, r(p.x), r(p.y), r(p.z)]), s.enemies.map((e) => [e.type, e.big, r(e.ax || e.x), r(e.az || e.z), e.area]), s.checkpoints.map((c) => [c.x, c.y, c.z, c.r, c.yaw]), s.hints.map((h) => [h.x0, h.z0, h.text]), s.feet.map((f) => [r(f.x), r(f.z), f.min, f.max]), s.finishBox, s.cp, s.autoDoors.map((a) => [a.x, a.y, a.z, a.leaves.length]), s.spinners.length];
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(d))); return [kind, s.solids.length, s.pickups.length, s.enemies.length, [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('')]; };
// načte pomůcky, začne chytat chyby a počká na hru
window.__err = window.__err || []; if (!window.__errOn) { window.__errOn = 1; addEventListener('error', (e) => __err.push('' + (e.message || e.target.src))); addEventListener('unhandledrejection', (e) => __err.push('' + e.reason)); for (const k of ['error', 'warn']) { const f = console[k]; console[k] = (...a) => { __err.push(k + ': ' + a.map(String).join(' ').slice(0, 1500)); f.apply(console, a); }; } }
