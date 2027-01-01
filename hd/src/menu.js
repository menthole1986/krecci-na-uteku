// Výběr levelů s obrázky, hvězdy po výhře a šatník.
import * as RW from './rewards.js';

const $ = (id) => document.getElementById(id);
export const STORY = [
  [1, 'Z pokojíčku ven', 'Utíkej bytem a chodbou až ven z domu.'], [2, 'Sídliště', 'Přeběhni sídliště a stihni tramvaj.'], [3, 'Tramvaj', 'Vyhýbej se nohám a doběhni k řidiči.'], [4, 'Park a škola', 'Proběhni parkem ke škole za holkami.'], [5, 'Domů za Mazdou', 'Drž se lana a uhýbej, táta jede domů.'],
];
export const BONUS = [
  [101, 'Cesta na Slovensko', 'Běhej v kolečku celou cestu autem z Prahy do Lemešan za babičkou a dědou.'],
  [102, 'Sheldon na zahradě', 'Posbírej zeleninu do polévky a schovej se, když tě čivava ucítí.'],
  [103, 'Vánoční noc', 'Všichni spí. Vyšplhej na stromeček a rozsviť hvězdu.'],
  [104, 'Bruslení', 'Led klouže! Sbírej semínka, dělej piruety a objížděj díry.'],
  [105, 'Školní jídelna', 'Jeď na tácu a poskládej hamburger ve správném pořadí.'],
  [106, 'Závod v koulích', 'Lili proti Faflíkovi, tři kola po bytě. Kdo bude první?'],
  [107, 'Na lyžích z hor', 'Slalom mezi brankami a pak rychlý sjezd přes skokánky až do cíle.'],
  [108, 'Rogalem nad lesem', 'Uhni ptákům, letadlu i vrtulníku a bezpečně přistaň na louce.'],
  [109, 'Ponorka v akváriu', 'Řiď ponorku, posbírej perly a otevři hrad na dně.'],
  [110, 'Noc v hračkářství', 'Hračky ožily. Schovej se robotům a odnes dárek dřív, než začne svítat.'],
  [111, 'Pirátská loď', 'Vylov lahve s mapou a najdi na ostrově poklad.'],
  [112, 'Raketou na Měsíc', 'Prolétni vesmírem a zaskákej si na Měsíci.'],
  [113, 'Křeččí kapela', 'Šlapej do rytmu na svítící klávesy. Přidá se i Sheldon.'],
  [114, 'Pouť a horská dráha', 'Horská dráha, strašidelný dům a střelnice.'],
];
const GOALS = ['Dokončit level', 'Nasbírat většinu semínek', 'Neztratit srdíčko'];
const st = (on) => `<i class="st${on ? ' on' : ''}"></i>`;
const row = (m) => [1, 2, 4].map((b) => st(m & b)).join('');
const about = (level) => STORY.concat(BONUS).find((l) => l[0] === level);

export function refresh() {
  document.querySelectorAll('[data-total]').forEach((e) => { e.textContent = RW.total(); });
  $('btn-wear').classList.toggle('news', RW.news() > 0);
  const fill = (id, list, base) => { $(id).innerHTML = list.map(([n, name]) => `<button class="tile" data-go="${n}"><img src="menu/${n}.webp" alt="" loading="lazy" width="480" height="300"><span class="no">${n - base}</span>${n === 106 ? '<em class="two">i pro dva</em>' : ''}<strong>${name}</strong><span class="row" aria-label="${RW.starsOf(n)} ze 3 hvězd">${row(RW.mask(n))}</span></button>`).join(''); };
  fill('tiles-story', STORY, 0); fill('tiles-bonus', BONUS, 100);
}
export function bindTiles(pick) { for (const id of ['tiles-story', 'tiles-bonus']) $(id).onclick = (e) => { const b = e.target.closest('[data-go]'); if (b) pick(+b.dataset.go); }; }
export function describe(level) {
  const a = about(level), m = RW.mask(level); $('select-text').textContent = a ? `${a[1]}. ${a[2]}` : '';
  $('select-stars').innerHTML = GOALS.map((g, i) => `<li>${st(m & (1 << i))}${g}</li>`).join('');
}

const many = (n) => (n === 1 ? 'chybí 1 hvězda' : n < 5 ? `chybí ${n} hvězdy` : `chybí ${n} hvězd`);
export function result(level, G) {
  const a = RW.award(level, G); $('win-stars').innerHTML = row(a.mask); $('win-stars').setAttribute('aria-label', `${RW.starsOf(level)} ze 3 hvězd`);
  const p = $('win-prize'), todo = GOALS.filter((_, i) => !(a.mask & (1 << i))); p.classList.toggle('won', a.unlocked.length > 0);
  p.textContent = a.unlocked.length ? `Máš novou odměnu: ${a.unlocked.map((i) => i.name).join(', ')}! Najdeš ji v šatníku.` : todo.length ? `Na další hvězdu: ${todo[0].toLowerCase()}.` : a.next ? `Do další odměny ${many(a.next.need - a.total)}.` : 'Máš všechny odměny!';
  return a;
}

// ---------- šatník
let who = 'lili', ctx = null, built = false; const model = {};
export function bindWear(o) {
  ctx = o; document.querySelectorAll('[data-who]').forEach((b) => { b.onclick = () => { who = b.dataset.who; draw(); }; });
  $('wear-items').onclick = (e) => { const b = e.target.closest('[data-item]'); if (!b) return; const it = RW.ITEMS.find((i) => i.id === b.dataset.item); if (!RW.open(it)) { $('wear-note').textContent = `${it.name}: ${many(it.need - RW.total())}.`; return; } RW.wear(who, it); draw(); };
}
function draw() {
  document.querySelectorAll('[data-who]').forEach((b) => b.classList.toggle('on', b.dataset.who === who));
  const w = RW.worn(who); document.querySelectorAll('[data-item]').forEach((b) => { const it = RW.ITEMS.find((i) => i.id === b.dataset.item), ok = RW.open(it); b.classList.toggle('on', ok && w[it.slot] === it.id); b.classList.toggle('locked', !ok); b.querySelector('small').innerHTML = ok ? '' : `${st(1)} ${it.need}`; });
  const next = RW.ITEMS.find((i) => !RW.open(i)); $('wear-note').textContent = next ? `Další odměna: ${next.name}, ${many(next.need - RW.total())}.` : 'Máš všechny odměny!';
  const m = model[who] = model[who] || ctx.hamster(who); RW.dress(m, who); RW.paint(ctx.renderer, $('wear-view'), m);
}
export function openWear(kind) {
  if (kind) who = kind;
  if (!built) { built = true; $('wear-items').innerHTML = Object.entries(RW.SLOTS).map(([s, t]) => `<h3>${t}</h3><div class="things">${RW.ITEMS.filter((i) => i.slot === s).map((i) => `<button class="thing" data-item="${i.id}"><canvas width="168" height="168"></canvas>${i.name}<small></small></button>`).join('')}</div>`).join(''); document.querySelectorAll('[data-item]').forEach((b) => RW.paintItem(ctx.renderer, b.querySelector('canvas'), RW.ITEMS.find((i) => i.id === b.dataset.item))); }
  refresh(); draw(); RW.markSeen();
}
