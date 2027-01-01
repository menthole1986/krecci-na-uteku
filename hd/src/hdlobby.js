// Obrazovka, kde se spojí dva telefony: jeden závod založí a ukáže kód, druhý ho opíše.
import { net, create, join, close, prepare } from './hdnet.js';

const $ = (id) => document.getElementById(id), NAME = { lili: 'Lili', faflik: 'Faflík' };
const WHY = {
  none: 'Závod s tímhle kódem jsem nenašel. Zkontroluj číslice a jestli je na prvním telefonu kód pořád vidět.', busy: 'V tomhle závodě už jsou dva křečci.',
  path: 'Telefony se nedokázaly propojit. Nejlíp to jde, když jsou obě na stejné wifi.', server: 'Nejde se připojit. Zkontroluj internet a zkus to znovu.',
  version: 'Na jednom telefonu je starší verze hry. Hru na obou zavři, otevři znovu a zkuste to ještě jednou.', drop: 'Spojení s druhým telefonem spadlo.',
};
let typed = '', O = null, wake = null, later = 0;
const part = (n) => { for (const k of ['menu', 'wait', 'note']) $('net-' + k).classList.toggle('hidden', k !== n); };
const digits = () => { [...$('net-typed').children].forEach((e, i) => { e.textContent = typed[i] || ''; e.classList.toggle('on', i === typed.length); }); };
const awake = async (on) => { try { if (on && !wake && navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); else if (!on && wake) { await wake.release(); wake = null; } } catch { wake = null; } };   // ať telefon s kódem nezhasne
function waiting(text, code, help) { $('net-text').textContent = text; $('net-code').textContent = code; $('net-help').textContent = help; part('wait'); }
function note(text) { awake(false); typed = ''; digits(); $('net-why').textContent = text; part('note'); }
const calls = () => ({
  version: O.version, again: () => O.start(net.me), wants: () => O.wants(), pause: (on) => O.pause(on), lost: (why) => O.lost(why), fail: (why) => note(WHY[why] || WHY.drop),
  code: (c) => waiting('Kód závodu', c, 'Na druhém telefonu otevři Bonusy, Závod v koulích a Na dvou telefonech. Tam kód opiš.'),
  ready: (me) => { awake(false); waiting('Spojeno!', '', `Ty jedeš za ${me === 'lili' ? 'Lili' : 'Faflíka'}. Připrav se!`); later = setTimeout(() => { if (net.on) O.start(me); }, 1600); },
});
function press(n) {
  if ($('net-menu').classList.contains('hidden')) return; typed = n === 'x' ? typed.slice(0, -1) : (typed + n).slice(0, 4); digits();
  if (typed.length === 4) { O.sound(); waiting('Hledám závod...', typed, ''); join(typed, calls()); }
}
export function open() { leave(); prepare(); typed = ''; digits(); part('menu'); }
export function leave() { clearTimeout(later); awake(false); close(); }
// zpráva po přerušeném závodě
export function gone(why) { clearTimeout(later); note(why === 'bye' ? `${NAME[net.me === 'lili' ? 'faflik' : 'lili']} ${net.me === 'lili' ? 'odešel' : 'odešla'} ze závodu.` : WHY[why] || WHY.drop); }
export function bind(o) {
  O = o; $('net-typed').innerHTML = '<i></i><i></i><i></i><i></i>'; digits();
  $('net-keys').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'x'].map((n) => `<button data-n="${n}"${n === 'x' ? ' aria-label="Smazat číslici"' : ''}>${n === 'x' ? '⌫' : n}</button>`).join('');
  $('net-keys').onclick = (e) => { const b = e.target.closest('button'); if (b) press(b.dataset.n); };
  addEventListener('keydown', (e) => { if ($('screen-net').classList.contains('hidden')) return; if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('x'); });
  document.querySelectorAll('[data-net]').forEach((b) => { b.onclick = () => { O.sound(); awake(true); waiting('Zakládám závod...', '', ''); create(b.dataset.net, calls()); }; });
  $('net-retry').onclick = open;
  $('net-back').onclick = () => { leave(); O.back(); };
}
