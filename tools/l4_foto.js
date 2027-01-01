// Level 4 ve 3D: snímky z pevných míst a cena snímku. Používá se z konzole, obrázky přijme místní přijímač na portu 4324.
// __l4foto('pred') vyfotí všechna místa, __l4mereni() změří cenu snímku na každém z nich.
window.__l4mista = {   // křeček, pohled (kamera a kam se dívá)
  zastavka: [[-8, 0, 150], [-15, 5.5, 166, -4, 5, 112]],
  metro: [[-2, 0, 104], [-9, 6, 112, 6, 6, 72]],
  plastika: [[104, 0, 48], [117, 5, 52, 102, 8.5, 30]],
  hriste: [[150, 0, 56], [144, 9, 52, 172, 4, 86]],
  zvonicka: [[50, 0, 160], [62, 4.5, 157, 44, 6, 174]],
  cesta: [[116, 0, 120], [117, 5, 134, 114, 5, 70]],
  prechod: [[246, 0, -18], [240, 6, -8, 262, 12, -90]],
  skola: [[262, 0, -66], [247, 7, -56, 277, 11, -96]],
  dvere: [[271, 0, -74], [267, 4.6, -67, 274, 6.4, -90]],
};
window.__l4start = async (kind = 'lili') => { const g = __game; g.start(kind, '3d', 4); const s = g.state; let n = 0; while (s.state === 'scene' && n++ < 1500) g.tick(1 / 60); for (let i = 0; i < 60; i++) g.tick(1 / 60); s.state = 'over'; await new Promise((r) => setTimeout(r, 1500)); return s; };
window.__l4na = async (name) => { const g = __game, s = g.state, [p, v] = Array.isArray(name) ? name : __l4mista[name]; Object.assign(s.player, { x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, inv: 0 }); g.view(...v); for (let i = 0; i < 14; i++) { g.vis(1 / 30); g.hd.render(1 / 30, s); } await new Promise((r) => setTimeout(r, 60)); g.vis(0); g.hd.render(1 / 60, s); };
const l4okno = (w, h, pr, fov) => { const g = __game, r = g.renderer; r.setPixelRatio(pr); r.setSize(w, h, false); g.camera.aspect = w / h; g.camera.fov = fov; g.camera.updateProjectionMatrix(); };
window.__l4foto = async (tag, names = Object.keys(__l4mista).filter((n) => !n.startsWith('d-')), w = 1280, h = 800, pr = 1.5) => {
  const g = __game, r = g.renderer, out = [], keep = r.getPixelRatio(), fov = g.camera.fov; l4okno(w, h, pr, 55);
  for (const n of names) { await __l4na(n); const b = await new Promise((q) => { g.hd.render(1 / 60, g.state); r.domElement.toBlob(q, 'image/jpeg', 0.9); }); const id = Array.isArray(n) ? 'volny' : n; out.push(id + ' ' + (await fetch(`http://127.0.0.1:4324/${tag}-${id}`, { method: 'POST', body: b })).status); }
  g.view(); r.setPixelRatio(keep); g.camera.fov = fov; dispatchEvent(new Event('resize')); return out;
};
// cena snímku: nejnižší ze sedmi měření na každém místě, pevné rozlišení, ať jde porovnat různé verze
window.__l4mereni = async (names = Object.keys(__l4mista).filter((n) => !n.startsWith('d-')), w = 1280, h = 800, pr = 1.5) => {
  const g = __game, r = g.renderer, out = {}, fov = g.camera.fov; l4okno(w, h, pr, 55);
  for (const n of names) { await __l4na(n); const a = []; g.hd.bench(4); for (let i = 0; i < 7; i++) { a.push(g.hd.bench(8)); await new Promise((q) => setTimeout(q, 10)); } a.sort((x, y) => x.ms - y.ms); r.info.autoReset = false; r.info.reset(); g.hd.render(1 / 60, g.state); out[n] = [a[0].ms, a[0].cpu, r.info.render.calls, r.info.render.triangles]; r.info.autoReset = true; }
  out.pamet = JSON.stringify(r.info.memory); g.view(); g.camera.fov = fov; dispatchEvent(new Event('resize')); return out;
};
// další pohledy zblízka na věci z hdpark.js
Object.assign(window.__l4mista, {
  'd-oznacnik': [[-12, 0, 160], [-9, 7, 163, -17, 8, 169.3]], 'd-pristresek': [[-6, 0, 128], [-13, 4, 128, -2, 5, 114]], 'd-stanek': [[0, 0, 84], [-4, 5, 88, 5, 7, 82]],
  'd-schody': [[-10, 3.2, 80], [-16, 8, 94, -9.5, 2, 78]], 'd-zahon': [[14, 0, 138], [13, 4, 143, 23, 2, 133]], 'd-plastika': [[104, 0, 40], [108, 5, 46, 104, 8.5, 32]],
  'd-lavicka': [[164, 0, 42], [168, 4, 44, 163, 1.2, 37]], 'd-prujezd': [[80, 0, -48], [90, 6, -50, 62, 7, -34]], 'd-dvorek': [[300, 0, -76], [303, 6, -66, 316, 2, -80]],
  'd-kresby': [[262, 0, -70], [264, 7, -66, 257, 0, -80]], 'd-vylohy': [[-20, 0, 60], [-24, 5, 70, -64, 6, 40]], 'd-strecha': [[0, 0, 100], [-3, 3, 100, 2, 12, 76]],
});
// překážky jako seznam textů, ať jde porovnat Hračka s Realismem: __l4kolize() po startu levelu
window.__l4kolize = () => __game.state.solids.map((s) => ['x0', 'y0', 'z0', 'x1', 'y1', 'z1'].map((k) => +s[k].toFixed(2)).join(',')).sort();
// projde level po zemi od začátku ke škole přes ovládání hráče, cestu si hledá kolem překážek; srdíčka se doplňují
window.__l4projdi = async (kind = 'lili', max = 400) => {
  const g = __game, I = await import(new URL('./src/input.js', document.baseURI).href); g.start(kind, '3d', 4); let t = 0, hits = 0, path = null, age = 99; const s = g.state, p = s.player, T0 = performance.now(), dt = 1 / 60;
  for (let i = 0; i < 1500 && s.state === 'scene'; i++) g.tick(dt);
  const C = 2, X0 = -24, Z0 = -84, NX = 176, NZ = 142, f = s.finishBox, tx = (f[0] + f[3]) / 2, tz = (f[2] + f[5]) / 2, wall = new Uint8Array(NX * NZ);
  for (const b of s.solids) if (b.y1 > 0.5 && b.y0 < 1.2) for (let i = Math.max(0, Math.floor((b.x0 - 1 - X0) / C)); i <= Math.min(NX - 1, (b.x1 + 1 - X0) / C); i++) for (let j = Math.max(0, Math.floor((b.z0 - 1 - Z0) / C)); j <= Math.min(NZ - 1, (b.z1 + 1 - Z0) / C); j++) wall[j * NX + i] = 1;
  const dist = new Int32Array(NX * NZ).fill(-1), q = [Math.round((tz - Z0) / C) * NX + Math.round((tx - X0) / C)]; dist[q[0]] = 0;
  for (let k = 0; k < q.length; k++) { const c = q[k], i = c % NX, j = (c / NX) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b, n = z * NX + x; if (x >= 0 && z >= 0 && x < NX && z < NZ && dist[n] < 0 && !wall[n]) { dist[n] = dist[c] + 1; q.push(n); } } }
  while (t < max && !['win', 'over'].includes(s.state) && performance.now() - T0 < 38000) {
    t += dt; if (s.state === 'play') {
      const i = Math.round((p.x - X0) / C), j = Math.round((p.z - Z0) / C); let best = 1e9, bx = tx, bz = tz;
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const d = dist[(j + b) * NX + i + a]; if (d >= 0 && d < best) { best = d; bx = X0 + (i + a) * C; bz = Z0 + (j + b) * C; } }
      if (best < 3) { bx = tx; bz = tz; } const d = Math.atan2(bz - p.z, bx - p.x) - s.cam.yaw; I.axis.y = -Math.cos(d); I.axis.x = Math.sin(d); if (s.hearts < 3) { hits += 3 - s.hearts; s.hearts = 3; }
    } else { I.axis.x = I.axis.y = 0; }
    g.tick(dt);
  }
  I.axis.x = I.axis.y = 0; return { kind, state: s.state, t: Math.round(t), hits, pos: [p.x, p.y, p.z].map((v) => +v.toFixed(1)), zbyva: dist[Math.round((p.z - Z0) / C) * NX + Math.round((p.x - X0) / C)], real: Math.round(performance.now() - T0) };
};
