// Obrazovka Vzhled a výkon: dva hotové vzhledy, sedm vypínačů a kvalita.
import { HD, FX, save, look, setLook } from './hdset.js';
import { look as apply, resetMeter } from './hdfx.js';

export function bindGfx(back, open, where) {
  const $ = (q) => document.querySelectorAll(q); let from = 'title', dirty = false;
  const draw = () => {
    $('[data-look]').forEach((b) => b.classList.toggle('on', b.dataset.look === look()));
    $('[data-fx]').forEach((i) => { i.checked = HD[i.dataset.fx]; });
    $('[data-q]').forEach((b) => b.classList.toggle('on', b.dataset.q === HD.quality));
    document.getElementById('gfx-fps').checked = HD.fps;
  };
  $('.gfx-open').forEach((b) => { b.onclick = () => { from = where(); dirty = false; draw(); open(); }; });
  $('[data-look]').forEach((b) => { b.onclick = () => { setLook(b.dataset.look === 'real'); dirty = true; draw(); }; });
  $('[data-fx]').forEach((i) => { i.onchange = () => { HD[i.dataset.fx] = i.checked; dirty = true; save(); draw(); }; });
  $('[data-q]').forEach((b) => { b.onclick = () => { HD.quality = b.dataset.q; dirty = true; save(); draw(); }; });
  document.getElementById('gfx-fps').onchange = (e) => { HD.fps = e.target.checked; save(); };
  document.getElementById('gfx-done').onclick = () => { if (dirty) { apply(); resetMeter(); } back(from); };
}
export { FX };
