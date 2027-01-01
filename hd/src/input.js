// Klávesnice a dotyková tlačítka. `keys` drží stav, `consume` vrací jednorázový stisk.
export const keys = { left: false, right: false, up: false, down: false, jump: false, shoot: false, spin: false, camL: false, camR: false };
// tah prstem nebo myší, kterým se otáčí kamera
export const look = { dx: 0, dy: 0 };
// pravá páčka: otáčí kameru do stran a naklání ji nahoru a dolů
export const axis2 = { x: 0, y: 0 };
// páčka na dotykové obrazovce: x doprava, y dolů, obojí od -1 do 1
export const axis = { x: 0, y: 0 };
const axisLeft = axis;
const pressed = { up: false, jump: false, shoot: false, spin: false };

const MAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'jump',
  KeyX: 'shoot', KeyJ: 'shoot', KeyF: 'shoot',
  KeyQ: 'camL', KeyE: 'camR',
  KeyC: 'spin', KeyK: 'spin', ShiftLeft: 'spin', ShiftRight: 'shoot',
};

export function set(name, value) {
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
  axis.x = axis.y = axis2.x = axis2.y = 0;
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

// Plovoucí páčka: kam hráč v zóně položí prst, tam se objeví, a tahem určuje směr i rychlost.
export function bindJoystick(zone, base, knob, axis = axisLeft) {
  const R = 52;
  let id = null, ox = 0, oy = 0;
  const move = (e) => {
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const len = Math.hypot(dx, dy);
    if (len > R) { dx *= R / len; dy *= R / len; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const dead = len < R * 0.16;
    axis.x = dead ? 0 : dx / R;
    axis.y = dead ? 0 : dy / R;
  };
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    axis.x = axis.y = 0;
    knob.style.transform = '';
    base.classList.remove('on');
    base.style.left = base.style.top = '';
  };
  zone.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    e.preventDefault();
    id = e.pointerId;
    try { zone.setPointerCapture(id); } catch {}
    const r = zone.getBoundingClientRect();
    ox = e.clientX; oy = e.clientY;
    base.style.left = (ox - r.left) + 'px';
    base.style.top = (oy - r.top) + 'px';
    base.classList.add('on');
    move(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) { e.preventDefault(); move(e); } });
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
  zone.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Otáčení kamery tahem: prstem po pravé půlce obrazovky, na počítači myší se stisknutým tlačítkem.
export function bindLook(el) {
  let id = null, lastX = 0, lastY = 0;
  el.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId; lastX = e.clientX; lastY = e.clientY;
    try { el.setPointerCapture(id); } catch {}
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    if (enabled) { look.dx += e.clientX - lastX; look.dy += e.clientY - lastY; }
    lastX = e.clientX; lastY = e.clientY;
  });
  const end = (e) => { if (e.pointerId === id) id = null; };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
