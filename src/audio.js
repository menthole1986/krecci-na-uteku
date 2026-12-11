// Jednoduché zvuky přes WebAudio, bez souborů.
let ctx = null;
let muted = false;

export function initAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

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
  spin: () => tone(220, 640, 0.3, 'sawtooth', 0.045),
  hit: () => tone(300, 80, 0.3, 'sawtooth', 0.08),
  pop: () => tone(520, 120, 0.16),
  seed: () => tone(1000, 1500, 0.07, 'sine', 0.1),
  heal: () => { tone(600, 900, 0.12, 'sine', 0.1); tone(900, 1300, 0.15, 'sine', 0.1, 0.1); },
  ding: () => { tone(1320, 1320, 0.5, 'sine', 0.1); tone(1040, 1040, 0.6, 'sine', 0.1, 0.25); },
  stomp: () => tone(120, 40, 0.25, 'sine', 0.2),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'square', 0.07, i * 0.14)),
};
