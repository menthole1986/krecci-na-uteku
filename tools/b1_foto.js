// Bonusy 1 a 6: snímky z pevných míst a cena snímku. Používá se z konzole hry:
//   await import('/tools/b1_foto.js?1'); await __bfoto('pred'); await __bmereni()
// Obrázky přijímá místní přijímač na portu 4405. Místo: [level, co udělat před snímkem, pohled kamery nebo null (kamera hry)]
const g = () => __game, spi = (ms) => new Promise((r) => setTimeout(r, ms));
window.__bchyby = window.__bchyby || []; addEventListener('error', (e) => __bchyby.push(e.message)); addEventListener('unhandledrejection', (e) => __bchyby.push(String(e.reason)));
const krok = (n) => { for (let i = 0; i < n; i++) g().tick(1 / 60); };
const scena = (t) => () => { const s = g().state; while (s.state === 'scene' && s.scene.t < t) g().tick(1 / 60); };
const doHry = () => { const s = g().state; let n = 0; while (s.state === 'scene' && n++ < 2000) g().tick(1 / 60); };
// dojede v kolečku na místo d; srdíčka se při tom neztrácejí
const jed = (d, n = 50) => () => { doHry(); krok(5); const s = g().state; s.b1.jump(d); for (let i = 0, kol = 0; i < n && kol < 40; i++) { if (s.state === 'scene') { doHry(); } s.hearts = s.cfg.hearts; s.player.inv = 1;
  if (s.b1.mode === 'cage') { for (const c of s.b1.cage) if (!c.got) { Object.assign(s.player, { x: c.x, y: c.y - 0.2, z: c.z, vx: 0, vy: 0, vz: 0 }); g().tick(1 / 60); } g().tick(1 / 60); i = 0; kol++; continue; } g().tick(1 / 60); } };
// bonus 6: křeček stojí na dráze v poměru u
const draha = (u, off = -1.5) => () => { doHry(); krok(200); const s = g().state, r = s.race; for (let w = 0; w < u; w += 0.02) { const e = r.at(w * r.len, off); Object.assign(s.player, { x: e.x, z: e.z, y: 0, vx: 0, vz: 0 }); s.player.inv = 1; krok(1); } const q = r.at(u * r.len, off), a = r.at(u * r.len + 5, off); Object.assign(s.player, { x: q.x, z: q.z, y: 0, vx: 0, vz: 0 }); s.cam.yaw = Math.atan2(a.z - q.z, a.x - q.x); krok(3); };
window.__bmista = {
  'b1-dum': [100, scena(5.2), [6, 12, 52, -2, 5, 0]],
  'b1-odjezd': [100, scena(7.5), [40, 7, 34, 10, 6, 4]],
  'b1-hra': [101, jed(150), null],
  'b1-okno': [101, jed(150), [-14, 15, 8, 34, 12, -30]],
  'b1-klec': [101, jed(150), [-15, 9, 29, 6, 5, 0]],
  'b1-tunel': [101, jed(2355), null],
  'b1-prijezd': [101, () => { jed(3180)(); const s = g().state; let n = 0; while (s.state === 'play' && n++ < 900) { s.hearts = s.cfg.hearts; s.player.inv = 1; g().tick(1 / 60); } scena(10.6)(); }, [698, 9, 61, 697, 5.6, 20]],
  'b1-pauza': [101, () => { doHry(); krok(5); const s = g().state; s.b1.jump(1318); let n = 0; while (s.b1.mode !== 'cage' && n++ < 900) { s.hearts = s.cfg.hearts; s.player.inv = 1; if (s.state === 'scene') doHry(); g().tick(1 / 60); } s.cam.yaw = 0.9; krok(3); }, null],
  'b1-cedule': [101, jed(1305, 2), [-4, 14, -6, 40, 11, 36]],
  'b6-start': [106, draha(0.0), null],
  'b6-koule': [106, draha(0.03), (s) => { const p = s.player; return [p.x + 3.4, 1.9, p.z - 2.6, p.x, 1, p.z]; }],
  'b6-obyvak': [106, draha(0.0), [22, 8, 20, -18, 2, 34]],
  'b6-detsky': [106, draha(0.21), null],
  'b6-kuchyn': [106, draha(0.4), [20, 7, -19, 30, 3, -38]],
  'b6-predsin': [106, draha(0.66), null],
};
const platno = (w, h, pr) => { const r = g().renderer; r.setPixelRatio(pr); r.setSize(w, h, false); g().camera.aspect = w / h; g().camera.updateProjectionMatrix(); };
// stejné náhodné čísla pokaždé, aby se snímky daly porovnat
window.__bna = async (n, wait = 900, w = 1280, h = 800, pr = 1.5) => {
  const [lv, fn, v] = __bmista[n], r0 = Math.random; let q = 12345; Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  platno(w, h, pr); g().start('lili', '3d', lv); g().view(); await spi(wait); const s = g().state; fn(); Math.random = r0; document.getElementById('toast').classList.add('hidden'); s.state = 'over';
  if (v) g().view(...(typeof v === 'function' ? v(s) : v)); await spi(wait); platno(w, h, pr); for (let i = 0; i < 40; i++) { g().vis(1 / 30); } for (let i = 0; i < 4; i++) g().hd.render(1 / 60, s); await spi(120); g().vis(0); g().hd.render(1 / 60, s); return s;
};
window.__bfoto = async (tag, names = Object.keys(__bmista), w = 1280, h = 800, pr = 1.5) => { const out = []; for (const n of names) { try { await __bna(n, 900, w, h, pr); const b = await new Promise((r) => { g().hd.render(1 / 60, g().state); g().renderer.domElement.toBlob(r, 'image/jpeg', 0.92); }); out.push(n + ' ' + (await fetch(`http://127.0.0.1:4405/${tag}-${n}`, { method: 'POST', body: b })).status); } catch (e) { out.push(n + ' CHYBA ' + e.message); } } if (g().state) g().view(); dispatchEvent(new Event('resize')); return out; };
window.__bmereni = async (names, kol = 5, n = 8, w = 1280, h = 800, pr = 1.5) => { const out = {}, r = g().renderer; for (const m of names) { await __bna(m, 500, w, h, pr); g().hd.bench(3); let best = 1e9, cpu = 1e9; for (let i = 0; i < kol; i++) { const b = g().hd.bench(n); best = Math.min(best, b.ms); cpu = Math.min(cpu, b.cpu); await spi(15); } r.info.autoReset = false; r.info.reset(); g().hd.render(1 / 60, g().state); out[m] = [best, cpu, r.info.render.calls, r.info.render.triangles]; r.info.autoReset = true; } out.pamet = { ...r.info.memory }; if (g().state) g().view(); dispatchEvent(new Event('resize')); return out; };
// přepne na místě mezi původními a novými kusy, aby se obě ceny daly měřit střídavě na stejné stránce
window.__bpuvodni = (ano) => { const sc = g().hd.scene || g().scene, zmeny = []; sc.traverse((o) => { if (!o.isMesh) return; const m = o.material, k = m && m.customProgramCacheKey ? m.customProgramCacheKey() : ''; if (o.layers.mask === 1 << 30 || o.userData.byloStare) { o.userData.byloStare = 1; o.layers.set(ano ? 0 : 30); } else if (/^hdb/.test(k) || o.userData.hdNove || o.userData.b1nove) { if (ano) { o.userData.b1nove = 1; o.userData.b1vis = o.visible; o.visible = false; } else o.visible = o.userData.b1vis; zmeny.push(o); } }); return zmeny.length; };
window.__bstrida = async (names, kol = 6, n = 8) => { const out = {}; for (const m of names) { await __bna(m, 500, 1280, 800, 1.5); const b = [1e9, 1e9], tr = [0, 0], r = g().renderer; for (let i = 0; i < kol; i++) for (const w of [1, 0]) { __bpuvodni(!!w); g().hd.bench(2); (out.v ||= {}), (out.v[m] ||= [[], []])[1 - w].push(g().hd.bench(n).ms); await spi(10); } { const q = out.v[m].map((l) => { l.sort((x, y) => x - y); return [l[0], (l[1] + l[2] + l[3]) / 3]; }); out[m] = `${q[0][0]} -> ${q[1][0]} ms, nejmenší ${((q[1][0] / q[0][0] - 1) * 100).toFixed(1)} %, tři další ${((q[1][1] / q[0][1] - 1) * 100).toFixed(1)} %`; delete out.v; }; } return out; };

// kolik stojí jednotlivé nové kusy: schová vždy jeden a změří rozdíl
window.__bkusy = async (name, n = 8) => { await __bna(name, 500, 1280, 800, 1.5); const sc = g().hd.scene || g().scene, L = []; sc.traverse((o) => { const m = o.material, k = o.isMesh && m.customProgramCacheKey ? m.customProgramCacheKey() : ''; if (o.isMesh && o.visible && o.layers.mask === 1 && (/^hdb/.test(k) || o.userData.hdNove)) L.push([o, k.slice(0, 24)]); }); const mer = () => { let b = 1e9; for (let i = 0; i < 3; i++) { g().hd.bench(1); b = Math.min(b, g().hd.bench(n).ms); } return b; }; const out = []; for (const [o, k] of L) { const a = mer(); o.visible = false; const b = mer(); o.visible = true; const ge = o.geometry; out.push([k, Math.round(((ge.index || ge.attributes.position).count / 3) * (o.count || 1)), +(a - b).toFixed(2), o.castShadow ? 'stin' : '', o.receiveShadow ? 'prijem' : '', o.material.transparent ? 'pruhl' : '']); await spi(5); } return out.sort((a, b) => b[2] - a[2]); };
