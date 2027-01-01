// Zkušební závod pro dva: dva řidiči přes stejný vstup jako hráčky. skill 0 až 1 říká, jak často šlapou.
window.__duo = (sk = [1, 0.9], max = 240, each) => {
  const g = __game; g.start('lili', '3d', 106, true); let t = 0, n = 0; const T0 = performance.now();
  while (t < max && !['win', 'over'].includes(g.state.state) && performance.now() - T0 < 30000) {
    const s = g.state; t += 1 / 60;
    if (s.state === 'play' && s.race) [s.player, s.duo.player].forEach((p, i) => {
      const I = s.duo.input[i], c = i ? s.duo.cam : s.cam, q = s.race.at(s.race.S[i].my + 7, i ? 1 : -1), a = Math.atan2(q.z - p.z, q.x - p.x) - c.yaw, go = Math.sin(t * 2.1 + i) <= sk[i] * 2 - 1 ? 1 : 0;
      const d = Math.atan2(Math.sin(a), Math.cos(a)); I.axis.y = -go * Math.cos(d); I.axis.x = go * Math.max(-1, Math.min(1, d * 1.6));
    });
    g.tick(1 / 60); if (each) each(s, t, n++);
  }
  const s = g.state; return { state: s.state, t: Math.round(t), title: s.winTitle, stats: s.winStats, S: s.race && s.race.S.map((x) => [Math.round(x.my), +x.done.toFixed(1), x.seeds]), hearts: s.hearts };
};
