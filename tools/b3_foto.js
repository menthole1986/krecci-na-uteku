// Bonusy 3, 5 a 10 (levely 103, 105, 110): snímky z pevných míst, cena snímku, paměť. Používá se z konzole hry:
// await import('/tools/b3_foto.js?1'); await __bfoto('pred', 103); await __bmereni(103); await __bpamet(103)
// Obrázky přijme místní přijímač na portu 4401. Místo: [příprava, pohled kamery nebo nic = kamera ze hry]
window.__berr = window.__berr || []; addEventListener('error', (e) => __berr.push(e.message)); addEventListener('unhandledrejection', (e) => __berr.push(String(e.reason)));
const spi = (ms) => new Promise((r) => setTimeout(r, ms));
const at = (x, y, z, hx = 1, hz = 0) => (s) => Object.assign(s.player, { x, y, z, vx: 0, vy: 0, vz: 0, inv: 0, hx, hz });
const step = (n) => (s) => { const q = s.xmas.steps[n]; at(q.x, q.y, q.z, -Math.sin(q.a), Math.cos(q.a))(s); s.cam.yaw = q.a + Math.PI / 2; };
window.__bmista = {
  103: { strom: [at(24, 0, -9), [31, 17, 31, 0, 17, 0]], pokoj: [at(24.5, 0, -9.5, -1, 0), [34, 9, -16, -8, 8, 12]], sedacka: [at(-14, 0, 6, -1, 0), [6, 9, 30, -34, 5, 14]], darky: [at(13, 0, 15), [19, 5.5, 20, 5, 3.4, 5]], vetve: [step(7)], spicka: [step(18), [13, 39, 13, 0, 34, 0]], okno: [at(20, 0, -12), [6, 9, 16, 21, 13, -40]] },
  105: { hra: [40], pult: [70, [-9, 5.6, 7.4, 12, 1, -6]], varna: [95, [-4, 6.5, -2, 14, 3.5, -18]], jidlo: [150, [3.2, 2.9, 11.6, 8.6, 0.9, 6.9]], jidelna: [120, [-3, 6, 3, 20, 2.5, 30]], prekazky: [200, [-3.5, 3.4, 4.6, 7, 0.4, -1]] },
  110: { obchod: [at(4, 0, 0), [-8, 7, 2, 24, 4, -2]], roboti: [at(19, 0, 0), [10.5, 5, 3.5, 24, 3.2, -4]], regal: [at(9, 0, -5, 0, -1), [13, 9, -1, 22, 9, -13]], piano: [at(44, 0.46, 1), [33, 7, 9, 47, 1, -4]], kosticky: [at(63, 0, 1), [62, 6.5, 7, 82, 1, -2]], vez: [at(134, 0, 6), [127, 7, 11, 150, 7, -7]], vyloha: [at(47, 0, -2), [40, 8, -8, 48, 7, 14]] },
};
// pevná náhoda a zastavené hodiny drží srovnání stejné
const pevne = (fn) => { const r0 = Math.random; let q = 12345; Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647; try { return fn(); } finally { Math.random = r0; } };
window.__bstart = async (l, kind = 'lili', ceka = 2500) => { const g = __game; pevne(() => { g.start(kind, '3d', l); let n = 0; while (g.state.state === 'scene' && n++ < 1500) g.tick(1 / 60); for (let i = 0; i < 20; i++) g.tick(1 / 60); }); g.state.state = 'over'; await spi(ceka); return g.state; };
const platno = (w, h, pr) => { const g = __game, r = g.renderer; r.setPixelRatio(pr); r.setSize(w, h, false); g.camera.aspect = w / h; g.camera.fov = 55; g.camera.updateProjectionMatrix(); };
window.__bna = async (l, name) => {
  const g = __game, s = g.state, [p, v] = __bmista[l][name]; document.getElementById('toast').classList.add('hidden');
  if (typeof p === 'number') { s.state = 'play'; let n = 0; pevne(() => { while (s.player.x < p && n++ < 4000) { s.hearts = 5; s.player.inv = 1; g.tick(1 / 60); } }); s.state = 'over'; const x = s.player.x; if (v) g.view(v[0] + x, v[1] + 5.2, v[2], v[3] + x, v[4] + 5.2, v[5]); else g.view(); }
  else { p(s); if (v) g.view(...v); else g.view(); }
  for (let i = 0; i < (v ? 12 : 90); i++) g.vis(1 / 30); for (let i = 0; i < 4; i++) g.hd.render(1 / 30, s); await spi(60); g.vis(0); g.hd.render(1 / 60, s);
};
window.__bfoto = async (tag, l, names = Object.keys(__bmista[l]), { w = 1280, h = 800, pr = 1.5, start = true } = {}) => {
  const g = __game, out = []; if (start) await __bstart(l); platno(w, h, pr);
  for (const n of names) { await __bna(l, n); const b = await new Promise((q) => { g.hd.render(1 / 60, g.state); g.renderer.domElement.toBlob(q, 'image/jpeg', 0.92); }); out.push(n + ' ' + (await fetch(`http://127.0.0.1:4401/${tag}-${l}-${n}`, { method: 'POST', body: b })).status); }
  g.view(); dispatchEvent(new Event('resize')); return [out.join(', '), __berr];
};
// cena snímku: nejnižší z několika měření, vedle běží i jiná sezení
window.__bmereni = async (l, { names = Object.keys(__bmista[l]), w = 1280, h = 800, pr = 1.5, kol = 5, n = 8, start = true } = {}) => {
  const g = __game, r = g.renderer, out = {}; if (start) await __bstart(l); platno(w, h, pr); let sum = 0;
  for (const m of names) { await __bna(l, m); g.hd.bench(3); let best = 1e9, cpu = 1e9; for (let i = 0; i < kol; i++) { const b = g.hd.bench(n); best = Math.min(best, b.ms); cpu = Math.min(cpu, b.cpu); await spi(15); } r.info.autoReset = false; r.info.reset(); g.hd.render(1 / 60, g.state); out[m] = [best, cpu, r.info.render.calls, r.info.render.triangles].join(' | '); r.info.autoReset = true; sum += best; }
  out.prumer = +(sum / names.length).toFixed(2); out.pamet = JSON.stringify(r.info.memory); g.view(); dispatchEvent(new Event('resize')); return out;
};
// paměť: level se pustí několikrát po sobě, počty kusů v grafice se nesmí zvyšovat
window.__bpamet = async (l, krat = 5) => { const out = []; for (let i = 0; i < krat; i++) { await __bstart(l, i % 2 ? 'faflik' : 'lili', 1200); __game.hd.render(1 / 60, __game.state); const m = __game.renderer.info; out.push([m.memory.geometries, m.memory.textures, m.programs.length].join('/')); } return out; };

window.__tri = (n = 22) => { const a = []; __game.scene.traverse((o) => { if (!o.isMesh || !o.geometry) return; const g = o.geometry, k = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); a.push([Math.round(k), o.material.name || o.material.type, o.isInstancedMesh ? 'x' + o.count : '', o.castShadow ? 'S' : '']); }); a.sort((x, y) => y[0] - x[0]); return a.slice(0, n).map((x) => x.join(' ')); };
// závěrečná scéna: postaví křečka do cíle a vyfotí vybrané sekundy; čeká i na postavy, které se načítají
window.__konec = async (l, pos, tt, tag) => { const g = __game, r = g.renderer, out = []; await __bstart(l); const s = g.state; s.state = 'play'; if (typeof pos === 'function') await pos(s); else Object.assign(s.player, pos, { vx: 0, vy: 0, vz: 0 }); r.setPixelRatio(1.5); r.setSize(1280, 800, false); g.camera.aspect = 1.6; g.camera.updateProjectionMatrix(); let T = 0, n = 0; for (const t of tt) { while (T < t) { g.tick(1 / 60); T += 1 / 60; if (n++ % 30 === 0) await spi(60); } for (let i = 0; i < 4; i++) g.hd.render(1 / 60, s); const b = await new Promise((q) => { g.hd.render(1 / 60, s); r.domElement.toBlob(q, 'image/jpeg', 0.9); }); out.push(s.state + (await fetch(`http://127.0.0.1:4401/${tag}-${l}-k${t}`, { method: 'POST', body: b })).status); } dispatchEvent(new Event('resize')); return out; };
