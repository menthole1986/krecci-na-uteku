// Level 3 ve 3D (tramvaj): sám ho dohraje až k výstupu na Vysočanské. Cestu hledá mezi překážkami, lidem uhýbá a nárazy počítá.
// Volá se z konzole: await __l3bot('lili'). Uložený postup hry nemění.
window.__l3bot = async (kind = 'lili', fps = 60, limit = 400) => {
  const g = __game, save = Storage.prototype.setItem; Storage.prototype.setItem = () => {};
  const out = { kind, seminka: 0, cas: 0, stav: '' };
  try {
    g.start(kind, '3d', 3); let s = g.state, n = 0; while (s.state === 'scene' && n++ < 1500) g.tick(1 / fps);
    const S = 1.5, X0 = 0, Z0 = -22, NX = 330, NZ = 30, R = 1.0, cell = (x, z) => Math.round((z - Z0) / S) * NX + Math.round((x - X0) / S), pos = (c) => [X0 + (c % NX) * S, Z0 + Math.floor(c / NX) * S];
    const path = (fx, fz, tx, tz, walkers) => { // šířka, 8 směrů
      const bad = new Uint8Array(NX * NZ); for (const o of s.solids) { if (o.y0 > 1.6 || o.y1 < 0.3) continue; for (let c = Math.max(0, Math.ceil((o.x0 - R - X0) / S)); c <= Math.min(NX - 1, Math.floor((o.x1 + R - X0) / S)); c++) for (let r = Math.max(0, Math.ceil((o.z0 - R - Z0) / S)); r <= Math.min(NZ - 1, Math.floor((o.z1 + R - Z0) / S)); r++) bad[r * NX + c] = 1; }
      for (const [x, z] of walkers) for (let c = 0; c < NX; c++) { const dx = X0 + c * S - x; if (Math.abs(dx) < 6) for (let r = 0; r < NZ; r++) if (Math.hypot(dx, Z0 + r * S - z) < 5) bad[r * NX + c] = 1; }
      const a = cell(tx, tz), b = cell(fx, fz), from = new Int32Array(NX * NZ).fill(-1), q = [a]; from[a] = a; let best = a; for (let i = 0; i < q.length; i++) { const c = q[i]; if (c === b) { best = c; break; } const x = c % NX; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = c + dz * NX + dx; if (x + dx < 0 || x + dx >= NX || k < 0 || k >= bad.length || from[k] >= 0 || (bad[k] && k !== b)) continue; from[k] = c; q.push(k); } }
      if (from[b] < 0) return null; let c = b; for (let i = 0; i < 2 && from[c] !== c; i++) c = from[c]; return pos(c);
    };
    let t = 0, stuck = 0, px = 0;
    for (; t < limit; t += 1 / fps) {
      s = g.state; const p = s.player; if (s.state === 'dead') { await new Promise((r) => setTimeout(r, 1600)); out.smrti = (out.smrti || 0) + 1; continue; } if (s.state !== 'play' && s.state !== 'scene') break; 
      if (s.state === 'play') {
        const ven = s.finishBox, x1 = 471, hotovo = p.x > 462; let tx = 471, tz = 15; if (hotovo && ven) tz = 30;
        const w = s.hdPax ? s.hdPax.list.map((o) => o.p).filter((o) => o.x !== undefined).map((o) => [o.x, o.z]) : []; let goal = [tx, tz];
        if (tz < 20) goal = path(p.x, p.z, x1, 15, w) || path(p.x, p.z, x1, 15, []) || [p.x + 3, 0];
        const dx = goal[0] - p.x, dz = goal[1] - p.z, far = Math.hypot(dx, dz); s.cam.yaw = Math.atan2(dz, dx); g.input.axis.x = 0; g.input.axis.y = far > 0.5 ? -1 : 0;
        if (Math.abs(p.x - px) < 0.01 && !hotovo) { if (++stuck > 50) { g.input.press('jump', true); stuck = 0; } } else { stuck = 0; g.input.press('jump', false); } px = p.x;
      }
      g.tick(1 / fps); if (Math.round(t * fps) % 1200 === 0) { g.hd.render(1 / fps, s); await new Promise((r) => setTimeout(r, 0)); }
    }
    out.cas = +t.toFixed(1); out.stav = g.state.state; out.misto = [g.state.player.x, g.state.player.z].map((v) => +v.toFixed(1)); out.seminka = g.state.seeds ?? g.state.seed ?? null; out.narazy = g.state.hits;
  } finally { g.input.axis.x = g.input.axis.y = 0; g.input.press('jump', false); Storage.prototype.setItem = save; }
  return out;
};
