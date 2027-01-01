// Jednoduché zvuky přes WebAudio. Jediný soubor je zvuk otočky.
let ctx = null;
let muted = false;

export function initAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  if (ctx && !spinAsked) {
    spinAsked = true;
    fetch('../assets/sounds/otocka.m4a').then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b, (buf) => { spinBuf = buf; }, () => {})).catch(() => {});
  }
}

// zvuk otočky ze souboru; nová otočka ho pustí od začátku. Když se soubor nenačte, zůstane původní tón.
let spinAsked = false, spinBuf = null, spinSrc = null;
function playSpin() {
  if (!ctx || muted) return;
  if (!spinBuf) { tone(220, 640, 0.3, 'sawtooth', 0.045); return; }
  if (spinSrc) { try { spinSrc.stop(); } catch { /* už dohrál */ } }
  const g = ctx.createGain(); g.gain.value = 0.5;
  spinSrc = ctx.createBufferSource(); spinSrc.buffer = spinBuf;
  spinSrc.connect(g).connect(ctx.destination); spinSrc.start();
}

export const audio = () => ctx, isMuted = () => muted;
export function toggleMute() { muted = !muted; return muted; }

function tone(f0, f1, dur, type = 'square', vol = 0.07, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  jump: () => tone(380, 720, 0.15),
  bounce: () => tone(300, 950, 0.25),
  shoot: () => tone(900, 480, 0.08, 'triangle', 0.1),
  spin: playSpin,
  hit: () => tone(300, 80, 0.3, 'sawtooth', 0.08),
  pop: () => tone(520, 120, 0.16),
  seed: () => tone(1000, 1500, 0.07, 'sine', 0.1),
  heal: () => { tone(600, 900, 0.12, 'sine', 0.1); tone(900, 1300, 0.15, 'sine', 0.1, 0.1); },
  caw: () => { for (const d of [0, 0.3]) { tone(560, 330, 0.22, 'sawtooth', 0.05, d); tone(590, 300, 0.2, 'square', 0.02, d + 0.01); } },
  swoop: () => tone(900, 160, 0.35, 'triangle', 0.06),
  squeak: () => { tone(1900, 2700, 0.07, 'triangle', 0.06); tone(2500, 1700, 0.09, 'triangle', 0.05, 0.08); },
  ding: () => { tone(1320, 1320, 0.5, 'sine', 0.1); tone(1040, 1040, 0.6, 'sine', 0.1, 0.25); },
  stomp: () => tone(120, 40, 0.25, 'sine', 0.2),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'square', 0.07, i * 0.14)),
};

// Pro hudební levely: přesné hodiny zvuku a tón naplánovaný na daný čas (when je čas z now()).
// Na telefonu zvuk vychází z reproduktoru o chvilku později, latency() říká o kolik.
export const now = () => (ctx && ctx.state === 'running' ? ctx.currentTime : null);
export const latency = () => (ctx ? Math.min(0.25, ctx.outputLatency || ctx.baseLatency || 0) : 0);
export function note(f, dur = 0.3, type = 'triangle', vol = 0.1, when = 0) {
  if (!ctx || muted) return;
  const t = Math.max(ctx.currentTime, when), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(vol * 0.45, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.03);
}
// bicí: kopák, virbl a činel
let hiss = null;
export function drum(kind, when = 0, vol = 1) {
  if (!ctx || muted) return;
  const t = Math.max(ctx.currentTime, when), g = ctx.createGain(); g.connect(ctx.destination);
  if (kind === 'kick') { const o = ctx.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.13); g.gain.setValueAtTime(0.28 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g); o.start(t); o.stop(t + 0.22); return; }
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), len = kind === 'snare' ? 0.16 : 0.05; s.buffer = hiss; f.type = 'highpass'; f.frequency.value = kind === 'snare' ? 1400 : 7000;
  g.gain.setValueAtTime((kind === 'snare' ? 0.12 : 0.045) * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f).connect(g); s.start(t); s.stop(t + len + 0.02);
}
// štěknutí
export function bark(when = 0, vol = 1) {
  if (!ctx || muted) return;
  const t = Math.max(ctx.currentTime, when), o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 800; f.Q.value = 1.1;
  o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.04); o.frequency.exponentialRampToValueAtTime(190, t + 0.16);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22 * vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(f).connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.2);
}
// provede fn potichu (přeskočená animace)
export function quietly(fn) { const m = muted; muted = true; try { fn(); } finally { muted = m; } }
