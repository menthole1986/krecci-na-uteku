// Komiksové obrázky kreslené jako SVG a přehrávač panelů.
// V realismu se místo kresby ukáže obrázek vyfocený přímo ve hře (tools/comic_shots.js), bubliny a hodiny jsou nad ním.
import { HD } from './hdset.js';

const pic = (n) => new URL(`../comic/${n}.webp`, import.meta.url).href;
const over = (inner) => `<svg class="over" viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
const photo = (n, inner = '', move = 'in') => `<div class="photo"><img class="${move}" src="${pic(n)}" alt="">${inner ? over(inner) : ''}</div>`;
const word = (x, y, size, str, rot = 0, fill = '#ffd43b') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="900" fill="${fill}" stroke="#1d1420" stroke-width="${size * 0.16}" stroke-linejoin="round" paint-order="stroke" font-family="Nunito, sans-serif" text-anchor="middle" transform="rotate(${rot} ${x} ${y})" class="pop">${str}</text>`;
const clock = (time) => `<g class="pop"><rect x="16" y="16" width="84" height="34" rx="9" fill="#14161a" stroke="#5d646d" stroke-width="2"/><text x="58" y="41" font-size="23" font-weight="700" fill="#ff5a4d" font-family="ui-monospace, Menlo, monospace" text-anchor="middle">${time}</text></g>`;
const say = (x, y, w, str, tx, ty) => `<g class="pop"><path d="M${x + w * 0.35} ${y + 34} L${tx} ${ty} L${x + w * 0.55} ${y + 34} Z" fill="#fff"/><rect x="${x}" y="${y}" width="${w}" height="38" rx="19" fill="#fff"/><text x="${x + w / 2}" y="${y + 26}" font-size="19" font-weight="900" fill="#d6336c" font-family="Nunito, sans-serif" text-anchor="middle">${str}</text></g>`;
// panelům z kresby se přidá fotka; texty zůstávají stejné
const shots = (panels, list) => panels.map((p, i) => ({ ...p, hd: list[i] }));
const FUR = {
  lili: { fur: '#e3b574', belly: '#ffffff' },
  faflik: { fur: '#8d8176', belly: '#f4f1ec' },
};

export function hamsterSvg(kind, cx, cy, s = 1, mood = 'happy') {
  const c = FUR[kind];
  const mouth = mood === 'sad'
    ? '<path d="M-6 12 Q0 7 6 12" stroke="#7a5a4a" fill="none" stroke-width="2" stroke-linecap="round"/>'
    : '<path d="M-6 8 Q0 14 6 8" stroke="#7a5a4a" fill="none" stroke-width="2" stroke-linecap="round"/>';
  return `<g transform="translate(${cx},${cy}) scale(${s})">
    <circle cx="-24" cy="-30" r="11" fill="${c.fur}"/><circle cx="24" cy="-30" r="11" fill="${c.fur}"/>
    <circle cx="-24" cy="-30" r="6" fill="#f5a9b8"/><circle cx="24" cy="-30" r="6" fill="#f5a9b8"/>
    <ellipse cx="0" cy="0" rx="40" ry="36" fill="${c.fur}"/>
    ${kind === 'faflik' ? '<rect x="-5" y="-36" width="10" height="24" rx="5" fill="#3d3530"/>' : ''}
    <ellipse cx="0" cy="13" rx="28" ry="22" fill="${c.belly}"/>
    ${kind === 'lili' ? '<circle cx="-14" cy="-19" r="5" fill="#fff"/><circle cx="14" cy="-19" r="5" fill="#fff"/>' : ''}
    <circle cx="-14" cy="-8" r="5.5" fill="#1a1a1a"/><circle cx="14" cy="-8" r="5.5" fill="#1a1a1a"/>
    <circle cx="-12" cy="-10" r="1.8" fill="#fff"/><circle cx="16" cy="-10" r="1.8" fill="#fff"/>
    <ellipse cx="0" cy="2" rx="4" ry="3" fill="#f28ca0"/>
    ${mouth}
    <ellipse cx="-18" cy="34" rx="9" ry="5" fill="#f5b7a6"/><ellipse cx="18" cy="34" rx="9" ry="5" fill="#f5b7a6"/>
  </g>`;
}

// Natálka: dlouhé zrzavé vlasy, o hlavu vyšší, světle fialový top a světle modré džíny. Terezka: tmavé kudrnaté vlasy a růžové šaty.
export function girlSvg(x, groundY, type, scale = 1) {
  const y = groundY - 105 * scale;
  const skin = type === 'curly' ? '#d9a074' : '#fbd9c5';
  const hair = type === 'curly'
    ? [[-16, -8], [16, -8], [-20, 6], [20, 6], [-12, -18], [12, -18], [0, -22], [-22, 20], [22, 20]]
        .map(([a, b]) => `<circle cx="${a}" cy="${b}" r="11" fill="#4a2c20"/>`).join('')
    : '<path d="M-20 -6 Q-22 -24 0 -24 Q22 -24 20 -6 L24 62 L10 62 L10 0 L-10 0 L-10 62 L-24 62 Z" fill="#e58a4e"/>';
  const glasses = type === 'curly' ? '#d6336c' : '#3a2a35';
  const clothes = type === 'curly'
    ? '<path d="M-14 22 L14 22 L24 78 L-24 78 Z" fill="#f08cc4"/><rect x="-14" y="20" width="28" height="14" rx="5" fill="#fff"/>'
    : '<rect x="-14" y="20" width="28" height="34" rx="6" fill="#c9a8ef"/><rect x="-13" y="52" width="26" height="12" rx="3" fill="#9cc9ee"/>';
  // Natálka má dlouhé světle modré džíny, Terezka pod šaty holé nohy
  const leg = type === 'curly' ? skin : '#9cc9ee';
  return `<g transform="translate(${x},${y}) scale(${scale})">
    <rect x="-22" y="24" width="14" height="34" rx="6" fill="#ffb347"/>
    ${hair}
    ${clothes}
    ${type === 'curly' ? `<rect x="-9" y="76" width="7" height="24" fill="${leg}"/><rect x="2" y="76" width="7" height="24" fill="${leg}"/>` : `<rect x="-12" y="60" width="11" height="40" rx="3" fill="${leg}"/><rect x="1" y="60" width="11" height="40" rx="3" fill="${leg}"/>`}
    <rect x="-12" y="98" width="11" height="7" rx="3" fill="#fff" stroke="#bbb"/><rect x="1" y="98" width="11" height="7" rx="3" fill="#fff" stroke="#bbb"/>
    <circle cx="0" cy="0" r="17" fill="${skin}"/>
    ${type === 'curly' ? '<circle cx="-10" cy="-14" r="8" fill="#4a2c20"/><circle cx="8" cy="-15" r="8" fill="#4a2c20"/>' : '<path d="M-17 -4 Q-14 -19 0 -18 Q14 -19 17 -4 Q8 -12 0 -11 Q-8 -12 -17 -4Z" fill="#e58a4e"/>'}
    <circle cx="-6" cy="1" r="5.5" fill="#fff" stroke="${glasses}" stroke-width="2"/><circle cx="6" cy="1" r="5.5" fill="#fff" stroke="${glasses}" stroke-width="2"/>
    <circle cx="-6" cy="1" r="2" fill="#3a2a35"/><circle cx="6" cy="1" r="2" fill="#3a2a35"/>
    <path d="M-4 9 Q0 12 4 9" stroke="#a3524a" fill="none" stroke-width="1.6" stroke-linecap="round"/>
  </g>`;
}

function cageSvg(open) {
  const bars = Array.from({ length: 11 }, (_, i) => `<line x1="${110 + i * 18}" y1="60" x2="${110 + i * 18}" y2="190"/>`).join('');
  const door = open
    ? '<path d="M254 110 L300 96 L300 176 L254 190 Z" fill="#fff8" stroke="#7d8a99" stroke-width="3"/>'
    : '<rect x="218" y="110" width="36" height="80" fill="none" stroke="#7d8a99" stroke-width="3"/>';
  return `<rect x="100" y="188" width="200" height="16" rx="6" fill="#ff8fb8"/>
    <rect x="104" y="170" width="192" height="20" fill="#f3dfb5"/>
    <g stroke="#9aa7b5" stroke-width="2.5">${bars}</g>
    <rect x="104" y="60" width="192" height="130" rx="10" fill="none" stroke="#7d8a99" stroke-width="4"/>
    ${door}`;
}

const wrap = (bg, inner) => `<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="240" fill="${bg}"/>${inner}</svg>`;

export function titleArt() {
  if (HD.pbr) return photo('title');
  return wrap('#fff3e2',
    `<ellipse cx="200" cy="212" rx="170" ry="16" fill="#ffd9a8"/>
     ${hamsterSvg('lili', 130, 150, 1.35)}
     ${hamsterSvg('faflik', 270, 142, 1.6)}`);
}

export function portrait(kind) {
  if (HD.pbr) return photo('p-' + kind, '', 'still');
  return `<svg viewBox="0 0 200 170" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="100" cy="150" rx="70" ry="10" fill="#ffe3ee"/>
    ${hamsterSvg(kind, 100, 90, kind === 'lili' ? 1.45 : 1.75)}</svg>`;
}

export function introPanels(kind, name) {
  const she = kind === 'lili';
  return shots([
    {
      svg: wrap('#dff1ff',
        `<rect x="0" y="200" width="400" height="40" fill="#e8c9a0"/>
         <rect x="270" y="40" width="90" height="162" rx="4" fill="#b98556"/><circle cx="284" cy="124" r="5" fill="#f4d35e"/>
         <text x="40" y="52" font-size="26" font-weight="800" fill="#d6336c" font-family="sans-serif">7:40</text>
         ${girlSvg(125, 202, 'straight', 1.2)}${girlSvg(205, 202, 'curly', 0.92)}`),
      text: 'Ráno. Natálka a Terezka spěchají do školy.',
    },
    {
      svg: wrap('#ffe6ef', `${cageSvg(false)}${hamsterSvg(kind, 170, 150, 0.8, 'sad')}`),
      text: she ? `Doma zůstala jen ${name}. A strašně se jí stýská.` : `Doma zůstal jen ${name}. A strašně se mu stýská.`,
    },
    {
      svg: wrap('#ffe6ef', `${cageSvg(true)}${hamsterSvg(kind, 190, 150, 0.8)}
        <text x="318" y="80" font-size="44" font-weight="900" fill="#d6336c" font-family="sans-serif">!</text>`),
      text: 'Jenže dvířka klece zůstala pootevřená...',
    },
    {
      svg: wrap('#fff3c4',
        `<g stroke="#ffd35c" stroke-width="10">${Array.from({ length: 12 }, (_, i) => {
          const a = i * Math.PI / 6;
          return `<line x1="${200 + Math.cos(a) * 70}" y1="${125 + Math.sin(a) * 70}" x2="${200 + Math.cos(a) * 260}" y2="${125 + Math.sin(a) * 260}"/>`;
        }).join('')}</g>${hamsterSvg(kind, 200, 128, 1.7)}`),
      text: `„Jdu holky najít!“ A velké dobrodružství může začít.`,
    },
  ], [photo('i1', clock('7:40')), photo('i2-' + kind), photo('i3-' + kind, word(338, 92, 56, '!', 8), 'left'), photo('i4-' + kind, '', 'in')]);
}

// ---------- komiksy mezi levely
const T = (x, y, size, fill, str, anchor = 'start') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="900" fill="${fill}" font-family="sans-serif" text-anchor="${anchor}">${str}</text>`;
const clockSvg = (x, y, time) => `<rect x="${x}" y="${y}" width="92" height="38" rx="12" fill="#fff" stroke="#3a2a35" stroke-width="3"/>${T(x + 46, y + 28, 24, '#d6336c', time, 'middle')}`;
const sunSvg = (x, y) => `<circle cx="${x}" cy="${y}" r="22" fill="#ffd43b"/><g stroke="#ffd43b" stroke-width="5" stroke-linecap="round">${Array.from({ length: 8 }, (_, i) => {
  const a = i * Math.PI / 4;
  return `<line x1="${x + Math.cos(a) * 30}" y1="${y + Math.sin(a) * 30}" x2="${x + Math.cos(a) * 40}" y2="${y + Math.sin(a) * 40}"/>`;
}).join('')}</g>`;
const cloudSvg = (x, y, k = 1) => `<g transform="translate(${x},${y}) scale(${k})" fill="#fff"><circle cx="0" cy="0" r="14"/><circle cx="18" cy="-6" r="17"/><circle cx="38" cy="0" r="13"/><rect x="0" y="0" width="38" height="13" rx="6"/></g>`;
const treeSvg = (x, y, k = 1) => `<g transform="translate(${x},${y}) scale(${k})"><rect x="-5" y="-30" width="10" height="30" fill="#8a5a3a"/><circle cx="0" cy="-44" r="24" fill="#69b34c"/><circle cx="-16" cy="-34" r="15" fill="#5aa23f"/><circle cx="16" cy="-34" r="15" fill="#7cc35c"/></g>`;
// pražská tramvaj z boku: dole červená, nahoře krémová
function tramSvg(x, y, door = 'shut') {
  const win = [16, 62, 152, 198].map((a) => `<rect x="${a}" y="12" width="38" height="30" rx="5" fill="#bfe6ff" stroke="#3a2a35" stroke-width="2"/>`).join('');
  const d = door === 'open'
    ? '<rect x="108" y="10" width="36" height="78" fill="#4a3a44"/><rect x="104" y="10" width="7" height="78" fill="#9fd0ee" stroke="#3a2a35" stroke-width="1.5"/><rect x="141" y="10" width="7" height="78" fill="#9fd0ee" stroke="#3a2a35" stroke-width="1.5"/>'
    : '<rect x="108" y="10" width="36" height="78" fill="#9fd0ee" stroke="#3a2a35" stroke-width="2"/><line x1="126" y1="10" x2="126" y2="88" stroke="#3a2a35" stroke-width="2"/>';
  return `<g transform="translate(${x},${y})">
    <path d="M124 -4 L104 -24 L150 -24" fill="none" stroke="#3a2a35" stroke-width="3"/>
    <rect x="0" y="0" width="252" height="92" rx="16" fill="#d9363e" stroke="#3a2a35" stroke-width="3"/>
    <path d="M3 50 L3 16 Q3 3 16 3 L236 3 Q249 3 249 16 L249 50 Z" fill="#f8ecd0"/>
    ${win}${d}
    <rect x="-4" y="88" width="260" height="8" rx="4" fill="#3a2a35"/>
    <circle cx="48" cy="98" r="11" fill="#3a2a35"/><circle cx="48" cy="98" r="4" fill="#9aa7b5"/>
    <circle cx="204" cy="98" r="11" fill="#3a2a35"/><circle cx="204" cy="98" r="4" fill="#9aa7b5"/>
  </g>`;
}
// označník zastávky s cedulkou
const stopSvg = (x, groundY, label) => `<rect x="${x - 3}" y="${groundY - 120}" width="6" height="120" fill="#8c97a1"/>
  <rect x="${x - 46}" y="${groundY - 150}" width="92" height="34" rx="6" fill="#fff" stroke="#3a2a35" stroke-width="3"/>
  <rect x="${x - 46}" y="${groundY - 150}" width="92" height="10" rx="5" fill="#d9363e"/>${T(x, groundY - 124, label.length > 6 ? 12 : 15, '#3a2a35', label, 'middle')}`;
const railsSvg = (y) => `<rect x="0" y="${y}" width="400" height="4" fill="#7d8a99"/><rect x="0" y="${y + 10}" width="400" height="4" fill="#7d8a99"/>`;
// zelená Mazda 3 hatchback z boku, jede doprava, vzadu může viset lano
function mazdaSvg(x, y, k = 1) {
  return `<g transform="translate(${x},${y}) scale(${k})">
    <path d="M2 50 L0 32 Q0 24 6 20 L20 4 Q24 0 32 0 L84 0 Q92 0 98 6 L116 24 L142 28 Q152 30 152 40 L152 50 Z" fill="#2f9e44" stroke="#1d5c2b" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M24 8 L52 6 L52 24 L14 24 Z" fill="#bfe6ff" stroke="#1d5c2b" stroke-width="1.5"/>
    <path d="M58 6 L84 6 Q88 6 92 10 L106 24 L58 24 Z" fill="#bfe6ff" stroke="#1d5c2b" stroke-width="1.5"/>
    <rect x="144" y="32" width="8" height="6" rx="2" fill="#fff3bf"/><rect x="0" y="28" width="6" height="8" rx="2" fill="#e03131"/>
    <rect x="-2" y="46" width="156" height="6" rx="3" fill="#1d5c2b"/>
    <circle cx="32" cy="52" r="12" fill="#1d1f22"/><circle cx="32" cy="52" r="5" fill="#c9d1d9"/>
    <circle cx="118" cy="52" r="12" fill="#1d1f22"/><circle cx="118" cy="52" r="5" fill="#c9d1d9"/>
  </g>`;
}
// noha cestujícího: nohavice a bota
const legSvg = (x, color, shoe, w = 30) => `<rect x="${x}" y="0" width="${w}" height="196" fill="${color}"/><path d="M${x - 4} 196 L${x + w + 18} 196 Q${x + w + 22} 218 ${x + w + 6} 220 L${x - 4} 220 Z" fill="${shoe}" stroke="#3a2a35" stroke-width="2"/>`;
const zzz = (x, y) => `${T(x, y, 22, '#5c7cfa', 'z')}${T(x + 16, y - 16, 28, '#5c7cfa', 'z')}${T(x + 36, y - 36, 36, '#5c7cfa', 'Z')}`;
const VOC = { lili: 'Lili', faflik: 'Faflíku' };

// Komiks před levelem 2 až 5. Vrací pole panelů, nebo null, když pro level žádný není.
export function levelPanels(level, kind, names) {
  const she = kind === 'lili', name = names[kind];
  const other = she ? 'faflik' : 'lili';
  if (level === 2) return shots([
    {
      svg: wrap('#cdeeff',
        `${sunSvg(338, 48)}${cloudSvg(196, 44)}
         <rect x="0" y="196" width="400" height="44" fill="#d9d2c5"/><rect x="150" y="196" width="250" height="44" fill="#8fd16a"/>
         <rect x="0" y="0" width="150" height="198" fill="#f0c98f"/><rect x="0" y="0" width="150" height="14" fill="#d9a865"/>
         <rect x="44" y="52" width="84" height="146" fill="#7a5a4a"/><rect x="50" y="58" width="72" height="140" fill="#bfe6ff" opacity=".85"/>
         <path d="M122 58 L146 70 L146 198 L122 198 Z" fill="#dff4ff" stroke="#7a5a4a" stroke-width="4"/>
         <rect x="10" y="70" width="26" height="20" rx="3" fill="#fff" stroke="#3a2a35" stroke-width="2"/>${T(23, 85, 12, '#3a2a35', '317', 'middle')}
         ${treeSvg(352, 198, 1.1)}
         ${hamsterSvg(kind, 232, 168, 0.75)}`),
      text: `${name} je venku z domu! Svět je najednou hrozně veliký.`,
    },
    {
      svg: wrap('#cdeeff',
        `<rect x="0" y="196" width="400" height="44" fill="#8fd16a"/>
         <rect x="20" y="90" width="60" height="108" fill="#f4a261"/><rect x="92" y="120" width="70" height="78" fill="#e9e2d3"/>
         ${[0, 1, 2, 3].map((r) => [0, 1].map((c) => `<rect x="${30 + c * 24}" y="${100 + r * 24}" width="14" height="14" fill="#bfe6ff"/>`).join('')).join('')}
         ${hamsterSvg(kind, 150, 176, 0.62)}
         <circle cx="196" cy="124" r="6" fill="#fff" stroke="#3a2a35" stroke-width="2"/><circle cx="212" cy="104" r="9" fill="#fff" stroke="#3a2a35" stroke-width="2"/>
         <ellipse cx="296" cy="70" rx="92" ry="54" fill="#fff" stroke="#3a2a35" stroke-width="3"/>
         <g transform="translate(232,44) scale(0.5)">${tramSvg(0, 0)}</g>`),
      text: 'Holky jezdí do školy tramvají. Honem přes sídliště na zastávku!',
    },
    {
      svg: wrap('#ffe6ef', `${cageSvg(false)}${hamsterSvg(other, 170, 150, 0.8)}
        <path d="M262 70 Q262 34 300 34 L356 34 Q390 34 390 64 Q390 94 356 94 L300 94 L270 112 L278 92 Q262 88 262 70 Z" fill="#fff" stroke="#3a2a35" stroke-width="3"/>
        ${T(326, 72, 20, '#d6336c', 'Běž!', 'middle')}`),
      text: `Doma v kleci drží palce ${names[other]}: „Běž, ${VOC[kind]}, běž!“`,
    },
  ], [photo('21-' + kind, '', 'out'), photo('22-' + kind, `<defs><clipPath id="bub"><ellipse cx="96" cy="66" rx="84" ry="50"/></clipPath></defs><g class="pop"><circle cx="158" cy="150" r="5" fill="#fff"/><circle cx="147" cy="130" r="8" fill="#fff"/><ellipse cx="96" cy="66" rx="89" ry="55" fill="#fff"/><image href="${pic('22t')}" x="4" y="10" width="184" height="111" clip-path="url(#bub)" preserveAspectRatio="xMidYMid slice"/></g>`, 'still'), photo('23-' + kind, say(270, 26, 88, 'Běž!', 214, 110), 'still')]);
  if (level === 3) return shots([
    {
      svg: wrap('#cdeeff',
        `${cloudSvg(40, 40)}<rect x="0" y="190" width="400" height="50" fill="#b9b3a8"/>${railsSvg(206)}
         ${tramSvg(120, 96)}
         ${stopSvg(70, 192, 'Poděbradská')}
         ${T(250, 44, 26, '#d6336c', 'CINK!')}${T(306, 74, 20, '#d6336c', 'CINK!')}
         ${hamsterSvg(kind, 34, 196, 0.42)}
         <g stroke="#3a2a35" stroke-width="3" stroke-linecap="round"><line x1="2" y1="186" x2="12" y2="186"/><line x1="0" y1="198" x2="10" y2="198"/></g>`),
      text: 'Tramvaj zvoní a dveře se zavírají!',
    },
    {
      svg: wrap('#f8ecd0',
        `<rect x="0" y="0" width="400" height="240" fill="#d9363e"/><rect x="0" y="0" width="400" height="70" fill="#f8ecd0"/>
         <rect x="120" y="18" width="190" height="200" fill="#4a3a44"/>
         <rect x="104" y="18" width="22" height="200" fill="#9fd0ee" stroke="#3a2a35" stroke-width="3"/><rect x="304" y="18" width="22" height="200" fill="#9fd0ee" stroke="#3a2a35" stroke-width="3"/>
         <rect x="120" y="186" width="190" height="16" fill="#ffd43b"/><rect x="120" y="202" width="190" height="16" fill="#8c97a1"/>
         <rect x="0" y="218" width="400" height="22" fill="#b9b3a8"/>
         <path d="M40 206 Q120 60 196 150" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="4 12"/>
         ${hamsterSvg(kind, 214, 142, 0.85)}
         ${T(44, 56, 30, '#3a2a35', 'HOP!')}`),
      text: `Hop! ${name} ${she ? 'naskočila' : 'naskočil'} v poslední vteřině.`,
    },
    {
      svg: wrap('#e9edf2',
        `<rect x="0" y="220" width="400" height="20" fill="#8c97a1"/>
         ${legSvg(18, '#364fc7', '#fff')}${legSvg(84, '#364fc7', '#fff')}
         ${legSvg(300, '#495057', '#7a4a2c')}${legSvg(352, '#495057', '#7a4a2c')}
         <rect x="216" y="0" width="34" height="150" fill="#f08cc4"/><rect x="222" y="150" width="20" height="50" fill="#fbd9c5"/><path d="M216 200 L262 200 Q266 218 252 220 L216 220 Z" fill="#e03131" stroke="#3a2a35" stroke-width="2"/>
         ${hamsterSvg(kind, 166, 186, 0.6, 'sad')}
         ${T(150, 132, 40, '#d6336c', '?')}`),
      text: 'Uvnitř je les nohou. Holky vystupují na Vysočanské, honem dopředu k řidiči!',
    },
  ], [photo('31-' + kind, word(72, 44, 30, 'CINK!', -8) + word(130, 76, 22, 'CINK!', 5), 'in'), photo('32-' + kind, word(330, 66, 42, 'HOP!', -9), 'left'), photo('33-' + kind, word(212, 148, 40, '?', 6), 'in')]);
  if (level === 4) return shots([
    {
      svg: wrap('#cdeeff',
        `${sunSvg(346, 44)}<rect x="0" y="190" width="400" height="50" fill="#b9b3a8"/>${railsSvg(206)}
         <g transform="translate(250,112) scale(0.8)">${tramSvg(0, 0)}</g>
         ${stopSvg(92, 192, 'Vysočanská')}
         <rect x="170" y="96" width="44" height="44" rx="8" fill="#fff" stroke="#3a2a35" stroke-width="3"/>${T(192, 130, 30, '#2f9e44', 'M', 'middle')}<rect x="189" y="140" width="6" height="52" fill="#8c97a1"/>
         ${hamsterSvg(kind, 150, 204, 0.5)}`),
      text: `Vysočanská! ${name} ${she ? 'vyskočila' : 'vyskočil'} z tramvaje. Holky už jsou ve škole.`,
    },
    {
      svg: wrap('#cdeeff',
        `${clockSvg(20, 18, '8:30')}<rect x="0" y="196" width="400" height="44" fill="#8fd16a"/>${treeSvg(336, 198, 1.2)}
         <rect x="96" y="150" width="200" height="12" rx="4" fill="#c98b52" stroke="#7a4a2c" stroke-width="2"/>
         <rect x="96" y="112" width="200" height="10" rx="4" fill="#c98b52" stroke="#7a4a2c" stroke-width="2"/><rect x="96" y="128" width="200" height="10" rx="4" fill="#c98b52" stroke="#7a4a2c" stroke-width="2"/>
         <rect x="112" y="112" width="8" height="86" fill="#7a4a2c"/><rect x="272" y="112" width="8" height="86" fill="#7a4a2c"/>
         <g transform="translate(196,128) rotate(-8)">${hamsterSvg(kind, 0, 0, 0.6).replace(/<circle cx="-14" cy="-8" r="5.5"[^>]*\/><circle cx="14" cy="-8" r="5.5"[^>]*\/>/, '<path d="M-20 -8 Q-14 -3 -8 -8 M8 -8 Q14 -3 20 -8" stroke="#1a1a1a" stroke-width="2.5" fill="none" stroke-linecap="round"/>').replace(/<circle cx="-12" cy="-10" r="1.8"[^>]*\/><circle cx="16" cy="-10" r="1.8"[^>]*\/>/, '')}</g>
         ${zzz(232, 100)}`),
      text: `Byla to dlouhá cesta. ${name} si jen na chviličku zdřímne na lavičce...`,
    },
    {
      svg: wrap('#fff3c4',
        `${clockSvg(20, 18, '12:20')}<rect x="0" y="196" width="400" height="44" fill="#8fd16a"/>${treeSvg(60, 198, 1.1)}
         <path d="M150 240 Q210 200 330 196 L400 196 L400 240 Z" fill="#e8dcc0"/>
         <rect x="304" y="96" width="96" height="100" fill="#4dabf7"/><rect x="336" y="150" width="34" height="46" fill="#ff922b"/>
         ${[0, 1, 2].map((c) => `<rect x="${314 + c * 28}" y="108" width="18" height="18" fill="#dff4ff"/>`).join('')}
         ${hamsterSvg(kind, 170, 160, 0.95)}
         ${T(228, 96, 54, '#d6336c', '!')}`),
      text: 'Jejda, už je po poledni! Rychle přes park ke škole.',
    },
  ], [photo('41-' + kind, '', 'out'), photo('42-' + kind, word(232, 122, 20, 'z', 0, '#a5c8ff') + word(252, 100, 27, 'z', 0, '#a5c8ff') + word(280, 72, 36, 'Z', 0, '#a5c8ff') + clock('8:30'), 'in'), photo('43-' + kind, clock('12:20') + word(306, 172, 48, '!', 8), 'in')]);
  if (level === 5) return shots([
    {
      svg: wrap('#cdeeff',
        `${cloudSvg(300, 36)}<rect x="0" y="196" width="400" height="44" fill="#d9d2c5"/>
         <rect x="40" y="46" width="320" height="152" fill="#4dabf7" stroke="#1c7ed6" stroke-width="3"/>
         ${[0, 1].map((r) => [0, 1, 2, 3, 4, 5].map((c) => (r === 1 && (c === 2 || c === 3)) ? '' : `<rect x="${58 + c * 50}" y="${64 + r * 56}" width="30" height="34" fill="#dff4ff" stroke="#1c7ed6" stroke-width="2"/>`).join('')).join('')}
         <rect x="156" y="118" width="88" height="80" fill="#ff922b" stroke="#d9480f" stroke-width="3"/><line x1="200" y1="118" x2="200" y2="198" stroke="#d9480f" stroke-width="3"/>
         <rect x="162" y="99" width="76" height="17" rx="4" fill="#fff" stroke="#1c7ed6" stroke-width="2"/>${T(200, 112, 12, '#1c7ed6', 'ŠKOLA', 'middle')}
         ${hamsterSvg(kind, 200, 204, 0.5, 'sad')}`),
      text: 'Děti se rozutekly, ale Natálka s Terezkou mezi nimi nebyly. Šly dnes domů samy.',
    },
    {
      svg: wrap('#cdeeff',
        `${sunSvg(52, 46)}<rect x="0" y="180" width="400" height="60" fill="#6c757d"/><rect x="0" y="206" width="400" height="5" fill="#fff" opacity=".7"/>
         ${treeSvg(356, 182, 1.1)}
         ${mazdaSvg(150, 92, 1.5)}
         <path d="M152 146 Q120 196 84 188" fill="none" stroke="#c98b52" stroke-width="5" stroke-linecap="round"/>
         <circle cx="84" cy="188" r="6" fill="#c98b52"/>
         ${hamsterSvg(kind, 44, 196, 0.5)}
         ${T(30, 150, 34, '#d6336c', '!')}`),
      text: 'Před školou ale stojí tátova zelená Mazda. A vzadu z ní visí lano!',
    },
    {
      svg: wrap('#fff3c4',
        `<rect x="0" y="180" width="400" height="60" fill="#6c757d"/><rect x="0" y="206" width="400" height="5" fill="#fff" opacity=".7"/>
         ${mazdaSvg(184, 104, 1.1)}
         <path d="M186 146 Q140 150 104 140" fill="none" stroke="#c98b52" stroke-width="5" stroke-linecap="round"/>
         <g transform="rotate(-14 74 136)">${hamsterSvg(kind, 74, 136, 0.7)}</g>
         <g stroke="#3a2a35" stroke-width="4" stroke-linecap="round" opacity=".6"><line x1="4" y1="112" x2="30" y2="112"/><line x1="0" y1="136" x2="22" y2="136"/><line x1="6" y1="160" x2="32" y2="160"/></g>
         <path d="M362 182 L375 150 L388 182 Z" fill="#ff922b" stroke="#3a2a35" stroke-width="2"/><rect x="368" y="163" width="14" height="6" fill="#fff"/>
         ${T(200, 48, 28, '#d6336c', 'Jedeme domů!', 'middle')}`),
      text: `Drž se, ${VOC[kind]}! Pozor na kužely a díry v silnici.`,
    },
  ], [photo('51-' + kind, '', 'out'), photo('52-' + kind, word(300, 170, 46, '!', 8), 'in'), photo('53-' + kind, word(200, 40, 28, 'Jedeme domů!', -3), 'in')]);
  return null;
}

// Bonus 1: mapa cesty z Prahy do Lemešan a klec s kolečkem.
export function tripPanels() {
  const X = (lon) => 10 + (lon - 12) * 35.8, Y = (lat) => 22 + (51.1 - lat) * 58.8;
  const poly = (pts) => pts.map(([lo, la]) => `${X(lo).toFixed(1)},${Y(la).toFixed(1)}`).join(' ');
  const CZ = [[12.1, 50.25], [13.0, 50.5], [14.3, 51.05], [14.9, 50.87], [15.3, 51.0], [16.3, 50.65], [16.9, 50.45], [17.0, 50.25], [17.7, 50.3], [18.85, 49.52], [18.55, 49.5], [18.1, 49.05], [17.2, 48.85], [16.95, 48.6], [16.1, 48.75], [15.0, 49.0], [14.7, 48.6], [14.0, 48.6], [13.5, 48.95], [12.7, 49.4], [12.4, 49.8]];
  const SK = [[16.95, 48.6], [17.2, 48.85], [18.1, 49.05], [18.55, 49.5], [18.85, 49.52], [19.5, 49.6], [19.8, 49.2], [20.6, 49.4], [21.6, 49.45], [22.55, 49.08], [22.15, 48.4], [21.7, 48.35], [20.5, 48.55], [19.9, 48.15], [18.8, 48.05], [18.7, 47.76], [17.8, 47.75], [17.1, 48.0]];
  // města na trase: [jméno, délka, šířka, posun popisku x, y]
  const ROUTE = [['Praha', 14.42, 50.08, -8, -9], ['Hradec Králové', 15.83, 50.21, -18, -9], ['Olomouc', 17.25, 49.59, -40, 14], ['Žilina', 18.74, 49.22, -14, 15], ['Poprad', 20.3, 49.06, -16, 15], ['Prešov', 21.24, 49.0, -4, -8], ['Lemešany', 21.27, 48.85, -16, 19]];
  const path = 'M' + ROUTE.map(([, lo, la]) => `${X(lo).toFixed(1)} ${Y(la).toFixed(1)}`).join(' L');
  const dots = ROUTE.map(([n, lo, la, dx, dy], i) => {
    const end = i === 0 || i === ROUTE.length - 1;
    return `<circle cx="${X(lo)}" cy="${Y(la)}" r="${end ? 5 : 3.2}" fill="${end ? '#d6336c' : '#fff'}" stroke="#3a2a35" stroke-width="1.5"/>
      <text x="${X(lo) + dx}" y="${Y(la) + dy}" font-size="${end ? 13 : 9.5}" font-weight="${end ? 900 : 700}" fill="#3a2a35" font-family="sans-serif">${n}</text>`;
  }).join('');
  const map = wrap('#cfe9ff',
    `<polygon points="${poly(CZ)}" fill="#bfe5a8" stroke="#6aa35a" stroke-width="2" stroke-linejoin="round"/>
     <polygon points="${poly(SK)}" fill="#ffe3a3" stroke="#c9a04a" stroke-width="2" stroke-linejoin="round"/>
     <text x="${X(14.9)}" y="${Y(49.45)}" font-size="15" font-weight="900" fill="#5c8f4e" font-family="sans-serif" opacity=".8">Česko</text>
     <text x="${X(17.9)}" y="${Y(48.42)}" font-size="15" font-weight="900" fill="#b08a34" font-family="sans-serif" opacity=".8">Slovensko</text>
     <path id="trip-route" d="${path}" fill="none" stroke="#3b2fd6" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1">
       <animate attributeName="stroke-dashoffset" from="1" to="0" begin="0.5s" dur="4.5s" fill="freeze"/>
     </path>
     ${dots}
     <g>
       <rect x="-9" y="-9" width="18" height="7" rx="2.5" fill="#2f9e44" stroke="#fff" stroke-width="1.2"/><rect x="-5" y="-13" width="9" height="5" rx="2" fill="#2f9e44" stroke="#fff" stroke-width="1.2"/>
       <circle cx="-5" cy="-2" r="2.4" fill="#1d1f22"/><circle cx="5" cy="-2" r="2.4" fill="#1d1f22"/>
       <animateMotion begin="0.5s" dur="4.5s" fill="freeze" path="${path}"/>
     </g>
     <rect x="262" y="196" width="128" height="34" rx="10" fill="#fff" stroke="#3a2a35" stroke-width="2"/>
     <text x="326" y="218" text-anchor="middle" font-size="14" font-weight="900" fill="#d6336c" font-family="sans-serif">610 km · 6 h 50</text>`);
  const wheel = `<g transform="translate(168,124)"><circle r="46" fill="#e9f6ff" stroke="#74c0fc" stroke-width="7"/>
    ${Array.from({ length: 8 }, (_, i) => `<line x1="0" y1="0" x2="${Math.cos(i * Math.PI / 4) * 44}" y2="${Math.sin(i * Math.PI / 4) * 44}" stroke="#a5d8ff" stroke-width="3"/>`).join('')}
    <circle r="5" fill="#74c0fc"/><animateTransform attributeName="transform" type="rotate" from="0" to="-360" dur="2.4s" repeatCount="indefinite" additive="sum"/></g>`;
  const cageArt = wrap('#ffe6ef',
    `${cageSvg(false).replace(/<rect x="218"[^>]*>/, '')}
     ${wheel}
     ${hamsterSvg('lili', 168, 152, 0.42)}
     <path d="M232 188 L232 150 L256 132 L280 150 L280 188 Z" fill="#c98b52" stroke="#7a4a2c" stroke-width="2"/><path d="M246 188 L246 168 Q256 158 266 168 L266 188 Z" fill="#4a2c20"/>
     ${hamsterSvg('faflik', 256, 174, 0.3)}
     <rect x="120" y="70" width="12" height="46" rx="5" fill="#9fd8ff" stroke="#4d9ad6" stroke-width="2"/><rect x="124" y="114" width="4" height="12" fill="#8c97a1"/>`);
  const pileArt = (x, y, k = 1) => `<g transform="translate(${x},${y}) scale(${k})"><circle cx="-13" cy="2" r="13" fill="#e2c489"/><circle cx="12" cy="3" r="12" fill="#d9b876"/><circle cx="0" cy="-8" r="15" fill="#edd6a4"/><path d="M-20 12 l-7 6 M18 12 l8 5 M2 -22 l3 -8" stroke="#b8935a" stroke-width="2.5" stroke-linecap="round"/></g>`;
  const tip = (x, label, art) => `<rect x="${x}" y="54" width="112" height="148" rx="14" fill="#fff" stroke="#3a2a35" stroke-width="2.5"/>${art}
    <text x="${x + 56}" y="190" text-anchor="middle" font-size="${label.length > 9 ? 12.5 : 15}" font-weight="900" fill="#d6336c" font-family="sans-serif">${label}</text>`;
  const rules = wrap('#fff4d6',
    `<text x="200" y="38" text-anchor="middle" font-size="19" font-weight="900" fill="#3a2a35" font-family="sans-serif">Pozor na piliny!</text>
     ${tip(20, 'Uhni', `${pileArt(58, 128, 0.8)}${hamsterSvg('lili', 100, 132, 0.26)}<path d="M72 96 q16 -16 30 0" fill="none" stroke="#4dabf7" stroke-width="4" stroke-linecap="round"/><path d="M96 90 l8 7 l-10 3 z" fill="#4dabf7"/>`)}
     ${tip(144, 'Přeskoč', `${pileArt(200, 142, 0.8)}${hamsterSvg('faflik', 200, 96, 0.26)}<path d="M168 128 q32 -62 64 0" fill="none" stroke="#4dabf7" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 7"/>`)}
     ${tip(268, 'Rozbij otočkou', `<g opacity="0.75">${pileArt(302, 112, 0.35)}${pileArt(348, 104, 0.3)}${pileArt(296, 148, 0.3)}${pileArt(352, 146, 0.35)}</g>${hamsterSvg('lili', 324, 128, 0.26)}<path d="M300 128 a24 24 0 1 1 10 20" fill="none" stroke="#f06595" stroke-width="4" stroke-linecap="round"/><path d="M304 152 l9 -6 l1 11 z" fill="#f06595"/>`)}`);
  // mapa s reliéfem: vlnitý povrch dělá filtr, trasa a auto jedou stejně jako v kresbě
  const land = (pts, c) => `<polygon points="${poly(pts)}" fill="${c}" filter="url(#relief)"/><polygon points="${poly(pts)}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.3" stroke-linejoin="round"/>`;
  const relief = (id, freq, c, k) => `<filter id="${id}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="5" seed="4" result="n"/><feDiffuseLighting in="n" surfaceScale="${k}" lighting-color="${c}" result="l"><feDistantLight azimuth="225" elevation="52"/></feDiffuseLighting><feComposite in="l" in2="SourceGraphic" operator="in" result="m"/><feBlend in="m" in2="SourceGraphic" mode="multiply"/></filter>`;
  const town = ROUTE.map(([n, lo, la, dx, dy], i) => { const end = i === 0 || i === ROUTE.length - 1; return `<circle cx="${X(lo)}" cy="${Y(la)}" r="${end ? 5 : 3}" fill="${end ? '#e8204f' : '#fff'}" stroke="#1d1f22" stroke-width="1.4"/><text x="${X(lo) + dx}" y="${Y(la) + dy}" font-size="${end ? 13 : 9.5}" font-weight="800" fill="#fff" stroke="#1b2a1c" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke" font-family="Nunito, sans-serif">${n}</text>`; }).join('');
  const country = (x, y, t) => `<text x="${x}" y="${y}" font-size="15" font-weight="900" fill="#fff" fill-opacity=".6" letter-spacing="3" font-family="Nunito, sans-serif">${t}</text>`;
  const mapHd = `<div class="photo"><svg class="map" viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs>${relief('relief', 0.035, '#fff6e0', 7)}${relief('ground', 0.02, '#ffffff', 5)}<linearGradient id="car" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fd07a"/><stop offset="1" stop-color="#1d6b30"/></linearGradient></defs>
    <rect width="400" height="240" fill="#a9b7a0" filter="url(#ground)"/>${land(CZ, '#7fa65a')}${land(SK, '#a6a052')}${country(X(14.1), Y(49.35), 'ČESKO')}${country(X(17.5), Y(48.42), 'SLOVENSKO')}
    <path d="${path}" fill="none" stroke="#1d1f22" stroke-opacity=".35" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${path}" fill="none" stroke="#3b8bff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"><animate attributeName="stroke-dashoffset" from="1" to="0" begin="0.5s" dur="4.5s" fill="freeze"/></path>${town}
    <g><ellipse cx="0" cy="1" rx="13" ry="2.6" fill="#000" opacity=".35"/><path d="M-13 -1 L-13.500 -5 L-10 -10 Q-8.500 -12 -5 -12 L1 -12 Q4 -12 6 -9.500 L8 -7 L12 -6 Q13.500 -5 13.500 -1 Z" fill="url(#car)" stroke="#123c1c" stroke-width=".6"/><path d="M-9.500 -7 L-7.500 -10.500 L-2.500 -10.700 L-2.500 -7 Z M-1.500 -7 L-1.500 -10.700 L1.500 -10.700 L5.500 -7 Z" fill="#1c2a35"/><circle cx="-7.500" cy="-1" r="3" fill="#17181a"/><circle cx="-7.500" cy="-1" r="1.500" fill="#c4cad0"/><circle cx="8" cy="-1" r="3" fill="#17181a"/><circle cx="8" cy="-1" r="1.500" fill="#c4cad0"/><animateMotion begin="0.5s" dur="4.5s" fill="freeze" path="${path}"/></g>
    <rect x="262" y="198" width="126" height="30" rx="8" fill="#14161a" fill-opacity=".85"/><text x="325" y="218" text-anchor="middle" font-size="14" font-weight="800" fill="#fff" font-family="Nunito, sans-serif">610 km · 6 h 50</text></svg></div>`;
  const rulesHd = `<div class="photo trio">${[['t3a', 'Uhni'], ['t3b', 'Přeskoč'], ['t3c', 'Rozbij otočkou']].map(([n, t]) => `<figure><img src="${pic(n)}" alt=""><figcaption>${t}</figcaption></figure>`).join('')}</div>`;
  return shots([
    { svg: map, text: 'Z Prahy do Lemešan je to 610 kilometrů. Skoro sedm hodin v autě!' },
    { svg: cageArt, text: 'Co budou křečci celou cestu dělat? Přece běhat v kolečku!' },
    { svg: rules, text: 'Pozor na chuchvalce pilin! Uhni jim do strany, přeskoč je, nebo je rozbij otočkou. Sbírej semínka, mrkev vrací srdíčko.' },
  ], [mapHd, photo('t2', '', 'in'), rulesHd]);
}

export function playComic(panels, onDone) {
  const art = document.getElementById('comic-art');
  const text = document.getElementById('comic-text');
  const next = document.getElementById('comic-next');
  let i = 0;
  const real = HD.pbr && panels.every((p) => p.hd);
  if (real) for (const p of panels) for (const [, u] of p.hd.matchAll(/(?:src|href)="([^"]+\.webp)"/g)) new Image().src = u;   // načíst předem, ať další panel naskočí hned
  const show = () => {
    art.innerHTML = real ? panels[i].hd : panels[i].svg;
    if (real) { const at = i; for (const m of art.querySelectorAll('img')) m.onerror = () => { if (at === i) art.innerHTML = panels[i].svg; }; }   // bez fotky aspoň kresba
    const svg = art.querySelector('svg');
    if (svg && svg.setCurrentTime) svg.setCurrentTime(0);   // animace v obrázku začne od začátku
    text.textContent = panels[i].text;
    next.textContent = i === panels.length - 1 ? 'Jdeme na to!' : 'Dál';
  };
  next.onclick = () => {
    i++;
    if (i >= panels.length) { next.onclick = null; onDone(); } else show();
  };
  show();
}
