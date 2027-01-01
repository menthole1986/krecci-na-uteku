// Obrazovka Vzhled a výkon: dva hotové vzhledy, sedmnáct vypínačů a kvalita.
import { HD, FX, save, look, setLook, canUltra } from './hdset.js';
import { look as apply, resetMeter } from './hdfx.js';

const QD = {
  auto: 'Hra hlídá plynulost a sama ubere rozlišení nebo detaily, když telefon nestíhá.',
  low: 'Menší rozlišení, méně trávy a kapek. Pro starší telefony.',
  med: 'Zlatá střední cesta pro většinu telefonů.',
  high: 'Nejostřejší obraz a nejvíc detailů. Pro nejnovější telefony a počítač.',
  ultra: 'Jen pro počítač: nejhustší příroda, nejjemnější stíny a největší detaily. Chce silnou grafiku.',
};
export function bindGfx(back, open, where) {
  const $ = (q) => document.querySelectorAll(q); let from = 'title', dirty = false, pbr0 = true;
  const draw = () => {
    $('[data-look]').forEach((b) => b.classList.toggle('on', b.dataset.look === look()));
    $('[data-fx]').forEach((i) => { i.checked = HD[i.dataset.fx]; });
    $('[data-q]').forEach((b) => b.classList.toggle('on', b.dataset.q === HD.quality));
    document.getElementById('gfx-fps').checked = HD.fps; document.getElementById('gfx-qd').textContent = QD[HD.quality] || '';
    document.getElementById('gfx-note').classList.toggle('hidden', !(from === 'pause' && HD.pbr !== pbr0));   // domy a lidi se staví na začátku levelu
  };
  $('[data-q="ultra"]').forEach((b) => b.classList.toggle('hidden', !canUltra));   // telefon ji nenabízí
  $('.gfx-open').forEach((b) => { b.onclick = () => { from = where(); dirty = false; pbr0 = HD.pbr; draw(); open(); }; });
  $('[data-look]').forEach((b) => { b.onclick = () => { setLook(b.dataset.look === 'real'); dirty = true; draw(); }; });
  $('[data-fx]').forEach((i) => { i.onchange = () => { HD[i.dataset.fx] = i.checked; dirty = true; save(); draw(); }; });
  $('[data-q]').forEach((b) => { b.onclick = () => { HD.quality = b.dataset.q; dirty = true; save(); draw(); }; });
  document.getElementById('gfx-fps').onchange = (e) => { HD.fps = e.target.checked; save(); };
  document.getElementById('gfx-done').onclick = () => { if (dirty) { apply(); resetMeter(true); } back(from); };
}
export { FX };
