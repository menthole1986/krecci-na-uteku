// Projde levely a změří, které nahrávky hrají a jak nahlas (dB). Výsledek je ve window.__zvuky, hotovo = window.__zvukyDone.
window.__hlasy = async (wait = 2600) => {
  const g = __game, S = await import('/hd/src/hdsound.js'), A = await import('/hd/src/audio.js'); A.initAudio(); const ctx = A.audio(), out = window.__zvuky = []; window.__zvukyDone = false;
  const an = ctx.createAnalyser(); an.fftSize = 32768; const buf = new Float32Array(an.fftSize), pause = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const lv of [1, 2, 3, 4, 5, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114]) {
    g.start('lili', '3d', lv); for (let i = 0; i < 900 && g.state.state === 'scene'; i++) g.tick(1 / 60);
    const end = performance.now() + wait; while (performance.now() < end) { S.tick(0.2, g.state, g.camera, lv === 3 ? 1 : 0); await pause(90); }
    try { S.debug.bus.connect(an); } catch { /* už připojeno */ } await pause(900); an.getFloatTimeDomainData(buf); let s = 0, pk = 0; for (const v of buf) { s += v * v; pk = Math.max(pk, Math.abs(v)); }
    const names = [...S.debug.voices].map(([n, v]) => `${n}${v.src ? '' : ' CHYBÍ'} ${v.g.gain.value.toFixed(2)}`); out.push([lv, g.state.state, names.join(', ') || '-', Math.round(20 * Math.log10(Math.sqrt(s / buf.length) + 1e-6)), Math.round(20 * Math.log10(pk + 1e-6))]);
  }
  window.__zvukyDone = true; return ctx.state;
};
