// Klávesnice a dotyková tlačítka. `keys` drží stav, `consume` vrací jednorázový stisk.
export const keys = { left: false, right: false, up: false, down: false, jump: false, shoot: false, spin: false };
const pressed = { up: false, jump: false, shoot: false, spin: false };

const MAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'jump',
  KeyX: 'shoot', KeyJ: 'shoot', KeyF: 'shoot',
  KeyC: 'spin', KeyK: 'spin', ShiftLeft: 'spin', ShiftRight: 'spin',
};

function set(name, value) {
  if (value && !keys[name] && name in pressed) pressed[name] = true;
  keys[name] = value;
}

export function consume(name) {
  const v = pressed[name];
  pressed[name] = false;
  return v;
}

export function resetInput() {
  for (const k in keys) keys[k] = false;
  for (const k in pressed) pressed[k] = false;
}

let enabled = false;
export function setInputEnabled(v) { enabled = v; if (!v) resetInput(); }

addEventListener('keydown', (e) => {
  const n = MAP[e.code];
  if (!n || !enabled) return;
  set(n, true);
  e.preventDefault();
});
addEventListener('keyup', (e) => {
  const n = MAP[e.code];
  if (n) set(n, false);
});
addEventListener('blur', resetInput);

export function bindTouch(root) {
  root.querySelectorAll('[data-key]').forEach((b) => {
    const n = b.dataset.key;
    const down = (e) => {
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch {}
      set(n, true);
      b.classList.add('on');
    };
    const up = (e) => {
      e.preventDefault();
      set(n, false);
      b.classList.remove('on');
    };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}
