// Level 1 ve 3D: sám ho dohraje po schodech až ven. Cestu hledá mezi překážkami, nárazy počítá a srdíčka si doplňuje. Uložený postup hry nemění.
// Volá se z konzole: await __l1bot('lili')
window.__l1bot = async (kind = 'lili', fps = 60, limit = 300) => {
  const g = __game, save = Storage.prototype.setItem; Storage.prototype.setItem = () => {}; const out = { kind, narazy: 0, smrti: 0 }, T0 = performance.now();
  const W = [[9, 0, 10], [11.5, 0, -10], [10, 0, -48], [12, 0, -100], [14, 0, -118], [28, 0, -118]]; for (const H of [0, -12, -24]) W.push([30, H, -131], [30, H - 4, -157], [46, H - 6, -158], [62, H - 8, -157], [62, H - 12, -131]); W.push([53, -36, -112], [53, -36, -98], [70, -36, -88.5], [80, -36, -88.5]);
  try {
    g.start(kind, '3d', 1); let s = g.state, n = 0, w = 0, t = 0, stuck = 0, last = [0, 0], h0 = null, jt = 0; while (s.state === 'scene' && n++ < 1500) g.tick(1 / fps); const max = s.hearts;
    const S = 0.75, R = 0.75, path = (p, tx, tz) => { const X0 = Math.min(p.x, tx) - 16, Z0 = Math.min(p.z, tz) - 16, NX = Math.ceil((Math.abs(tx - p.x) + 32) / S), NZ = Math.ceil((Math.abs(tz - p.z) + 32) / S), bad = new Uint8Array(NX * NZ), cell = (x, z) => Math.round((z - Z0) / S) * NX + Math.round((x - X0) / S);
      for (const o of s.solids) { if (o.y0 > p.y + 1.4 || o.y1 < p.y + 0.62) continue; for (let c = Math.max(0, Math.ceil((o.x0 - R - X0) / S)); c <= Math.min(NX - 1, Math.floor((o.x1 + R - X0) / S)); c++) for (let r = Math.max(0, Math.ceil((o.z0 - R - Z0) / S)); r <= Math.min(NZ - 1, Math.floor((o.z1 + R - Z0) / S)); r++) bad[r * NX + c] = 1; }
      const a = cell(tx, tz), b = cell(p.x, p.z), from = new Int32Array(NX * NZ).fill(-1), q = [a]; from[a] = a; for (let i = 0; i < q.length && from[b] < 0; i++) { const c = q[i], x = c % NX; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = c + dz * NX + dx; if (x + dx < 0 || x + dx >= NX || k < 0 || k >= bad.length || from[k] >= 0 || (bad[k] && k !== b)) continue; from[k] = c; q.push(k); } }
      if (from[b] < 0) return null; let c = b; for (let i = 0; i < 3 && from[c] !== c; i++) c = from[c]; return [X0 + (c % NX) * S, Z0 + Math.floor(c / NX) * S]; };
    let goal = null;
    for (let f = 0; t < limit && performance.now() - T0 < 38000; t += 1 / fps, f++) {
      s = g.state; const p = s.player; if (s.state === 'dead' || s.state === 'over') { out.smrti++; break; } if (s.state !== 'play' && s.state !== 'scene') break;
      if (s.state === 'play') {
        if (h0 !== null && s.hearts < h0) out.narazy++; s.hearts = max; h0 = max; const q = W[w]; if (Math.hypot(p.x - q[0], p.z - q[2]) < 2.2 && Math.abs(p.y - q[1]) < 3.5 && w < W.length - 1) { w++; goal = null; }
        const T = W[w]; if (f % 6 === 0 || !goal) goal = path(p, T[0], T[2]) || [T[0], T[2]]; const dx = goal[0] - p.x, dz = goal[1] - p.z; s.cam.yaw = Math.atan2(dz, dx); g.input.axis.x = 0; g.input.axis.y = -1;
        if (jt > 0 && --jt === 0) g.input.press('jump', false); if (f % 30 === 0) { if (Math.hypot(p.x - last[0], p.z - last[1]) < 0.4 && jt === 0) { g.input.press('jump', true); jt = 12; if (++stuck > 60) break; } last = [p.x, p.z]; }
      }
      g.tick(1 / fps); if (f % 90 === 0) { g.vis(1 / fps); g.hd.render(1 / fps, s); if (f % 360 === 0) await new Promise((r) => setTimeout(r, 0)); }
    }
    Object.assign(out, { cas: +t.toFixed(1), stav: g.state.state, bod: w + '/' + (W.length - 1), misto: [s.player.x, s.player.y, s.player.z].map((v) => +v.toFixed(1)), seminka: s.seeds, zaseknuti: stuck });
  } finally { g.input.axis.x = g.input.axis.y = 0; g.input.press('jump', false); Storage.prototype.setItem = save; }
  return out;
};
