// Bonusy 9, 11 a 13: snímky z pevných míst, cena snímku a seznam překážek. Používá se z konzole hry.
// await import('/tools/b9_foto.js'); await __bfoto('pred', 109); await __bmereni(109); obrázky přijme místní přijímač na portu 4403.
window.__berr = window.__berr || []; addEventListener('error', (e) => __berr.push(e.message)); addEventListener('unhandledrejection', (e) => __berr.push(String(e.reason)));
// chyby shaderů stručně: jen řádky s ERROR a místo, kde vznikly
if (!window.__ce) { window.__ce = []; const oe = console.error; console.error = (...a) => { const t = a.map(String).join(' '), q = t.match(/ERROR: [^\n]*/g), l = t.match(/\n> [^\n]*/); const e = (q ? q.slice(0, 4).join(' | ') + ' @ ' + (l ? l[0].slice(0, 400) : '') : t.slice(0, 400)); if (!__ce.includes(e)) __ce.push(e); oe(...a); }; }
const wait = (t) => new Promise((r) => setTimeout(r, t));
const at = (o, x, y, z, ry) => { o.position.set(x, y, z); if (ry !== undefined) o.rotation.y = ry; };
// místo: v = pohled (kamera, kam míří), p = kde stojí hráč, pre = co ještě přesunout, end = vteřina závěrečné scény
window.__bmista = {
  109: {
    hra: {}, hrad: { v: [-36, 15, 17, 6, 11, -7] }, dno: { v: [-35, 5.5, 9, -24, 1.5, -6] }, rostliny: { v: [-30, 9, 2, -50, 7, -24] }, hejno: { v: [-36, 21, 15, -33, 22, 2] },
    sumec: { v: [30, 15, 15, 42, 14, 2], pre: (s) => { const c = s.run.cat; at(c.g, 42, 14, 0, -2.2); c.seg.forEach((q, i) => { if (i) q.rotation.y = Math.sin(1 - i * 0.8) * (0.1 + i * 0.03); }); } },
    krab: { v: [-12, 4.2, 22, -16, 1.4, 14], pre: (s) => at(s.run.crabs[0].g, -16, 0.5, 14, 0.5) }, hladina: { v: [-30, 12, 10, -12, 36, -6] }, sklo: { v: [44, 17, 8, 66, 15, 22] }, konec: { end: 9 },
  },
  111: {
    hra: {}, lod: { c: [4.2, 3.9, 6.2, 0.2, 2.4, 0] }, lekniny: { v: [-50, 5, 8, -30, 0, -8] }, labut: { v: [-40, 5, 12, -52, 2.6, 2], pre: (s) => at(s.run.swan.g, -52, 0, 2, 1) }, ostrov: { v: [10, 7, 2, 34, 3, -22] },
    breh: { v: [-60, 5, 34, -72, 2, 56] }, vosa: { v: [-43, 4.4, -22, -46, 3, -28], pre: (s) => { const w = s.run.wasps[0]; at(w.g, -46, 3, -27.5, 0.6); w.g.rotation.x = 0.1; } }, konec: { end: 11.5 },
  },
  113: { hra: {}, klavesy: { c: [-6, 3.2, 5, 6, 0, -1] }, bubenik: { c: [6, 6, -4, 15, 2, -13.5] }, kytara: { c: [6, 6, 4, 15, 2, 13.5] }, sheldon: { c: [17, 6, 5, 27, 4, 11.5] }, podium: { c: [-14, 13, 17, 22, 3, 0] }, konec: { end: 9 } },
};
const okno = (w, h, pr) => { const g = __game, r = g.renderer; r.setPixelRatio(pr); r.setSize(w, h, false); g.camera.aspect = w / h; g.camera.fov = 55; g.camera.updateProjectionMatrix(); };
const zpet = () => { __game.view(); dispatchEvent(new Event('resize')); };
// start po úvodu, hra chvíli běží sama; u kapely drží rytmus řidič
window.__bstart = async (lv, kind = 'lili') => {
  const g = __game, I = g.input; g.start(kind, '3d', lv); const s = g.state; let n = 0; while (s.state === 'scene' && n++ < 1500) g.tick(1 / 60);
  if (lv === 113) { for (n = 0; n < 2400 && s.state === 'play' && !(s.run && s.run.T > 24); n++) { const r = s.run; if (r) { const q = r.NOTES.find((k) => !k.hit && k.t > r.T - r.WIN); I.keys.left = I.keys.right = false; if (q) { const d = r.laneZ(q.lane) - s.player.z; if (Math.abs(d) > 0.3) I.keys[d > 0 ? 'right' : 'left'] = true; I.press('jump', q.jump && q.t - r.T < 0.3); } } g.tick(1 / 60); } I.keys.left = I.keys.right = false; I.press('jump', false); } else for (n = 0; n < 90; n++) g.tick(1 / 60);
  s.state = 'over'; await wait(1300); if (lv === 113) { s.state = 'play'; g.tick(1 / 60); s.state = 'over'; } for (n = 0; n < 60; n++) g.vis(1 / 60); return s;
};
window.__bna = async (lv, name) => {
  const g = __game, s = g.state, m = __bmista[lv][name]; if (m.pre) m.pre(s);
  const v = m.v || (m.c && m.c.map((q, i) => (i % 3 ? q : q + s.player.x))); if (v) g.view(...v); else g.view();
  for (let i = 0; i < 16; i++) { g.vis(1 / 60); g.hd.render(1 / 60, s); } await wait(50); g.vis(0); g.hd.render(1 / 60, s);
};
// dohraje bonus do závěrečné scény: posbírá všechno a pustí ji do dané vteřiny
window.__bkonec = async (lv, sec, kind = 'lili') => {
  const g = __game; g.start(kind, '3d', lv); const s = g.state; let n = 0; while (s.state === 'scene' && n++ < 1500) g.tick(1 / 60);
  for (n = 0; n < 9000 && s.state === 'play'; n++) { s.hearts = 5; s.player.inv = 9; if (lv === 109) { const k = s.pickups.find((q) => q.type === 'seed'); if (k) { k.x = s.player.x; k.y = s.player.y + 0.3; k.z = s.player.z; } } if (lv === 111 && s.run) { const q = s.run.next; if (q) { q.x = s.player.x; q.z = s.player.z; } else { s.player.x = s.run.IS.x - 15; s.player.z = s.run.IS.z + 6; } } g.tick(1 / 60); }
  let t = 0; for (; t < sec && s.state === 'scene'; t += 1 / 60) g.tick(1 / 60); await wait(900); g.vis(0); for (n = 0; n < 4; n++) g.hd.render(1 / 60, s); return s.state;
};
window.__bfoto = async (tag, lv, names = Object.keys(__bmista[lv]), { kind = 'lili', w = 1280, h = 800, pr = 1.5 } = {}) => {
  const g = __game, out = [], send = async (n) => { const b = await new Promise((q) => { g.hd.render(1 / 60, g.state); g.renderer.domElement.toBlob(q, 'image/jpeg', 0.92); }); out.push(n + ' ' + (await fetch(`http://127.0.0.1:4403/${tag}-${lv}-${n}`, { method: 'POST', body: b })).status); };
  if (names.some((n) => !__bmista[lv][n].end)) await __bstart(lv, kind); okno(w, h, pr);
  for (const n of names) { const e = __bmista[lv][n].end; if (e) { g.view(); await __bkonec(lv, e, kind); okno(w, h, pr); } else await __bna(lv, n); await send(n); }
  zpet(); if (g.state) g.state.state = 'over'; return [out.join(', '), __berr];
};
// cena snímku: nejnižší z několika kol, pevné rozlišení, ať jde porovnat různé verze
window.__bmereni = async (lv, names = Object.keys(__bmista[lv]).filter((n) => !__bmista[lv][n].end), { w = 1280, h = 800, pr = 1.5, rounds = 6 } = {}) => {
  const g = __game, r = g.renderer, out = {}; await __bstart(lv); okno(w, h, pr);
  for (const n of names) { await __bna(lv, n); let ms = 1e9, cpu = 1e9; g.hd.bench(3); for (let i = 0; i < rounds; i++) { const b = g.hd.bench(6); ms = Math.min(ms, b.ms); cpu = Math.min(cpu, b.cpu); await wait(30); } r.info.autoReset = false; r.info.reset(); g.hd.render(1 / 60, g.state); out[n] = `${ms} ms, cpu ${cpu}, ${r.info.render.calls} volání, ${Math.round(r.info.render.triangles / 1000)}k`; r.info.autoReset = true; }
  out.pamet = JSON.stringify(r.info.memory) + ' programy ' + r.info.programs.length; zpet(); g.state.state = 'over'; return out;
};
// překážky a sbírané věci jako text, ať jde porovnat staré a nové rozložení
window.__bherni = async (lv, kind = 'lili') => { const g = __game; g.start(kind, '3d', lv); const s = g.state; let n = 0; while (s.state === 'scene' && n++ < 1500) g.tick(1 / 60); g.tick(1 / 60); const r = s.run || {}, f = (o) => JSON.stringify(o, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v)); const t = f([s.solids.map((q) => [q.x0, q.y0, q.z0, q.x1, q.y1, q.z1]), s.pickups.map((q) => [q.type, q.x, q.y, q.z]), r.SOL, r.AIR, (r.COL || []).map((c) => [c.x, c.z, c.r, !!c.pad, !!c.isle]), (r.maps || []).map((m) => [m.x, m.z]), (r.NOTES || []).map((q) => [q.t, q.lane, q.jump])]); let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 + t.charCodeAt(i)) | 0; s.state = 'over'; return [h, t.length]; };
// co kolik stojí: schová postupně každou věc ve scéně a změří rozdíl (kladné = tolik ms ušetří schování)
window.__bcena = async (lv, name, { min = 0.06, rounds = 4, w = 1280, h = 800, pr = 1.5 } = {}) => {
  const g = __game, r = g.renderer; await __bstart(lv); okno(w, h, pr); await __bna(lv, name); const mer = async () => { let m = 1e9; for (let i = 0; i < rounds; i++) { m = Math.min(m, g.hd.bench(4).ms); await wait(4); } return m; };
  await mer(); const base = await mer(), out = []; const big = []; g.scene.traverse((o) => { if (o.visible && (o.isMesh || o.isPoints) && o.geometry) { const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); big.push([t, o]); } }); big.sort((a, b) => b[0] - a[0]);
  const T0 = performance.now(); for (const [t, o] of [...big.slice(0, 45), ...big.filter(([q, m]) => q < 400 && m.material.isShaderMaterial).slice(0, 14)]) { if (performance.now() - T0 > 30000) break; o.visible = false; const m = await mer(); o.visible = true; if (Math.abs(base - m) > min) out.push([+(base - m).toFixed(2), Math.round(t), o.material.customProgramCacheKey ? String(o.material.customProgramCacheKey()).slice(0, 24) : o.material.type, o.castShadow ? 's' : '']); }
  const sh = r.shadowMap.autoUpdate; zpet(); g.state.state = 'over'; out.sort((a, b) => b[0] - a[0]); return [base, big.reduce((a, b) => a + b[0], 0) | 0, sh, out.slice(0, 22)];
};
// cena po skupinách: věci se stejným povrchem se střídavě schovávají a ukazují, bere se medián rozdílu
window.__bskup = async (lv, name, { rounds = 7, w = 1280, h = 800, pr = 1.5 } = {}) => {
  const g = __game; await __bstart(lv); okno(w, h, pr); await __bna(lv, name); const G = {}; g.scene.traverseVisible((o) => { if (!o.isMesh || !o.geometry) return; const k = (o.userData.leafy ? 'leafy' : '') + (o.material.customProgramCacheKey ? String(o.material.customProgramCacheKey()).slice(0, 16) : o.material.type); (G[k] ||= []).push(o); });
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1], out = []; g.hd.bench(6); for (const [k, l] of Object.entries(G)) { const d = [], b = []; const lay = l.map((o) => o.layers.mask); for (let i = 0; i < rounds; i++) { const a = g.hd.bench(3).ms; l.forEach((o) => { o.layers.mask = 0; }); const c = g.hd.bench(3).ms; l.forEach((o, j) => { o.layers.mask = lay[j]; }); d.push(a - c); b.push(a); } out.push([+med(d).toFixed(2), k.trim(), l.length, +med(b).toFixed(2)]); await wait(5); }
  zpet(); g.state.state = 'over'; return out.sort((a, b) => b[0] - a[0]).slice(0, 14).map((q) => q.join(' ')).join(' | ');
};
// rozklad ceny: celý snímek, bez stínů, bez věcí (jen obloha a efekty), bez srsti
window.__brozklad = async (lv, name, { rounds = 15, w = 1280, h = 800, pr = 1.5 } = {}) => {
  const g = __game; await __bstart(lv); okno(w, h, pr); await __bna(lv, name); const A = []; g.scene.traverse((o) => { if (o.isMesh) A.push(o); }); const key = (o) => (o.material.customProgramCacheKey ? String(o.material.customProgramCacheKey()) : ''), v = A.map((o) => [o.layers.mask, o.castShadow]);
  const T = { vse: () => {}, bezStinu: () => A.forEach((o) => { o.castShadow = false; }), bezVeci: () => A.forEach((o) => { o.layers.mask = 0; }), bezSrsti: () => A.forEach((o) => { if (key(o).startsWith('furshell')) o.layers.mask = 0; }), bezNovych: () => A.forEach((o) => { if (key(o).startsWith('hdb:')) o.layers.mask = 0; }) }, R = {};
  g.hd.bench(6); for (let i = 0; i < rounds; i++) for (const k in T) { T[k](); (R[k] ||= []).push(g.hd.bench(3).ms); A.forEach((o, j) => { o.layers.mask = v[j][0]; o.castShadow = v[j][1]; }); if (i % 4 === 0) await wait(4); }
  zpet(); g.state.state = 'over'; for (const k in R) R[k] = +R[k].sort((a, b) => a - b)[R[k].length >> 2].toFixed(2); return [lv, name, R];
};
