// Řidič bonusu 1: v kolečku uhýbá pilinám (když to nejde, přeskočí je), v Olomouci posbírá semínka v kleci a skočí i do misky.
//   await import('/tools/b1_bot.js?1'); __slovensko('lili')
window.__slovensko = (kind, max = 420) => {
  const g = __game, K = g.input.keys, r0 = Math.random; let q = 777; Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  g.start(kind, '3d', 101); let t = 0, deaths = 0, stuck = 0, lx = 0, lz = 0, side = 0; const T0 = performance.now(), LAN = [-2.6, 0, 2.6];
  try { while (t < max && performance.now() - T0 < 32000) {
    const s = g.state, p = s.player; if (s.state === 'win' || s.state === 'over') break; K.left = K.right = K.up = false; g.input.press('jump', false);
    if (s.state === 'dead') deaths++;
    if (s.state === 'play' && s.b1 && s.b1.mode === 'run') {
      const b = s.b1, near = b.items.filter((i) => i.type === 'pile' && !i.got && i.s - b.d > -2 && i.s - b.d < 22), first = near.length ? near.filter((i) => i.s === near[0].s) : [], ok = LAN.filter((l) => !first.some((i) => Math.abs(i.z - l) < 1.9));
      const sd = b.items.find((i) => i.type !== 'pile' && !i.got && i.s > b.d + 1 && i.s - b.d < 14), to = !first.length ? (sd ? sd.z : 0) : ok.length ? ok.slice().sort((a, c) => Math.abs(a - b.z) - Math.abs(c - b.z))[0] : b.z;
      if (to < b.z - 0.35) K.left = true; else if (to > b.z + 0.35) K.right = true;
      const hit = first.find((i) => Math.abs(i.z - b.z) < 1.9); if (hit && hit.s - b.d < b.v * 0.22 && hit.s > b.d) g.input.press('jump', true);
    } else if (s.state === 'play' && s.b1 && s.b1.mode === 'cage') {
      const l = s.b1.cage.filter((c) => !c.got).sort((a, c) => Math.hypot(a.x - p.x, a.z - p.z) + a.high * 99 - Math.hypot(c.x - p.x, c.z - p.z) - c.high * 99)[0];
      if (l) { s.cam.yaw = Math.atan2(l.z - p.z, l.x - p.x) + side; K.up = true; if (Math.hypot(p.x - lx, p.z - lz) < 0.03) stuck++; else stuck = Math.max(0, stuck - 0.2); if (stuck > 12) { side = (Math.floor(t) % 2 ? 1 : -1) * 1.3; stuck = -30; } if (stuck > -1) side = 0; else stuck += 1; lx = p.x; lz = p.z; if (p.onGround && (stuck > 4 || l.high)) g.input.press('jump', true); }
    }
    g.tick(1 / 60); t += 1 / 60;
  } } finally { Math.random = r0; K.left = K.right = K.up = false; g.input.press('jump', false); }
  const s = g.state; return { kind, state: s.state, t: Math.round(t), d: s.b1 && Math.round(s.b1.d), mode: s.b1 && s.b1.mode, hearts: s.hearts, hits: s.hits, deaths, seeds: s.seeds + '/' + s.seedsTotal, ms: Math.round(performance.now() - T0) };
};
