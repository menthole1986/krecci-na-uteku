// Hra pro dva na jednom zařízení: každá hráčka má svou půlku obrazu, páčku, skok a nápis.
import { bindJoystick } from './input.js';

const $ = (id) => document.getElementById(id);
const mk = () => {
  const keys = { left: false, right: false, up: false, down: false, jump: false }, hit = { jump: false, up: false };
  return { keys, axis: { x: 0, y: 0 }, axis2: { x: 0, y: 0 }, consume: (n) => { const v = !!hit[n]; hit[n] = false; return v; },
    set(n, v) { if (v && !keys[n] && n in hit) hit[n] = true; keys[n] = v; } };
};
export const input = [mk(), mk()];
const MAP = [{ KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', Space: 'jump' }, { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'jump', NumpadEnter: 'jump' }];
let G = null, until = [0, 0], shown = ['', ''], split = false;

export function reset() { for (const i of input) { for (const k in i.keys) i.keys[k] = false; i.consume('jump'); i.consume('up'); i.axis.x = i.axis.y = 0; } }
// klávesy v závodě pro dva nesmí zároveň řídit hru pro jednoho, proto se chytají dřív
const key = (down) => (e) => { if (!G || G.state !== 'play') return; MAP.forEach((m, i) => { const n = m[e.code]; if (n) { input[i].set(n, down); e.preventDefault(); e.stopPropagation(); } }); };
addEventListener('keydown', key(true), true); addEventListener('keyup', key(false), true); addEventListener('blur', reset);
for (const i of [0, 1]) {
  bindJoystick($(`duo-zone${i}`), $(`duo-base${i}`), $(`duo-knob${i}`), input[i].axis);
  const b = $(`duo-jump${i}`), on = (v) => (e) => { e.preventDefault(); if (v) try { b.setPointerCapture(e.pointerId); } catch { /* nevadí */ } input[i].set('jump', v); b.classList.toggle('on', v); };
  b.addEventListener('pointerdown', on(true)); b.addEventListener('pointerup', on(false)); b.addEventListener('pointercancel', on(false)); b.addEventListener('contextmenu', (e) => e.preventDefault());
}

// druhý hráč: stejná fyzika jako první, vlastní kamera a vstup
export const create = (player) => ({ player: { ...player }, cam: { x: 0, y: 0, z: 0, lift: 0, yaw: 0, pitch: 0.36, k: 1, blend: 0, sb: 1 }, pace: 0.0001, grip: null, input, status: ['', ''], say, onView: null });
export function start(g) { G = g && g.duo ? g : null; split = false; until = [0, 0]; shown = ['', '']; reset(); document.body.classList.toggle('duo', !!G); for (const i of [0, 1]) { $(`duo-say${i}`).textContent = ''; $(`duo-status${i}`).textContent = ''; } $('duo').classList.add('hidden'); }
function say(i, text, ms = 1200) { $(`duo-say${i}`).textContent = text; until[i] = performance.now() + ms; }
// obraz je rozdělený jen při závodě; animace a výhra jsou přes celou obrazovku
export const isSplit = () => split;
export function frame(resize) {
  const now = !!G && (G.state === 'play' || G.state === 'pause');
  if (now !== split) { split = now; resize(); }
  $('duo').classList.toggle('hidden', !(now && G.state === 'play')); if (!now) return;
  for (const i of [0, 1]) { if (shown[i] !== G.duo.status[i]) $(`duo-status${i}`).textContent = shown[i] = G.duo.status[i]; if (until[i] && performance.now() > until[i]) { until[i] = 0; $(`duo-say${i}`).textContent = ''; } }
}
