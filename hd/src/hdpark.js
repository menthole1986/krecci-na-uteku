// Level 4 v realistickém vzhledu: škola se vchodem, zastávka, vstup do metra, stánky, zvonička, plastika a drobný mobiliář.
// Jen vzhled. Kolize, překážky a sbírané věci zůstávají ve world4.js.
// Drobné díly se slévají podle místa a povrchu do několika velkých kusů, takže se kreslí méně věcí než dřív.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { quality, qualityName } from './hdset.js';
import { surfTexture } from './hdnoise.js';
import { shared } from './hdsky.js';
import { bevelBox, radius } from './hdround.js';
import { debug } from './hdfx.js';
import * as scan from './hdscan.js';

const PI = Math.PI, V3 = THREE.Vector3, tmpC = new THREE.Color(), UPV = new V3(0, 1, 0);

// ---------- tabule s nápisy a obrázky: jedna společná textura pro všechny cedule, plakáty a kresby na zemi
const CELL = {
  posterA: [0, 0, 400, 640], posterB: [400, 0, 400, 640], table: [800, 0, 300, 480], stop: [1100, 0, 300, 320], M: [1400, 0, 256, 256], metro: [1656, 0, 392, 128],
  pizza: [1400, 256, 324, 224], gyros: [1724, 256, 324, 224], pizzaS: [1656, 128, 392, 64], gyrosS: [1656, 192, 392, 64],
  led: [800, 480, 600, 120], clock: [1400, 480, 256, 256], walk: [1656, 480, 192, 192], high: [1848, 480, 192, 192],
  shopA: [0, 640, 700, 160], shopB: [700, 640, 700, 160],
  d0: [0, 800, 200, 200], d1: [200, 800, 200, 200], d2: [400, 800, 200, 200], d3: [600, 800, 200, 200], d4: [800, 800, 200, 200], d5: [1000, 800, 200, 200],
  plaque: [1500, 800, 300, 200], brass: [1800, 800, 248, 120], manhole: [1800, 930, 248, 248], drain: [1500, 1000, 300, 150],
  letters: [0, 1000, 1000, 150], board: [0, 1150, 600, 300], hop: [600, 1150, 280, 890], chalk: [880, 1200, 400, 400], tact: [1280, 1200, 200, 200], park: [1480, 1200, 192, 192], dots: [0, 1450, 600, 60], coats: [0, 1520, 600, 280],
};
function atlas() {
  const S = { low: 1024, med: 1536, high: 2048, ultra: 4096 }[qualityName()], c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), F = '"Avenir Next", "Trebuchet MS", sans-serif'; let sd = 91; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, O = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const T = (s, x, y, px, col, al = 'center', w = 700, mw) => { g.fillStyle = col; g.font = `${w} ${px}px ${F}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y, mw); };
  const P = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const cell = (n, fn) => { const [x, y, w, h] = CELL[n], k = S / 2048; g.setTransform(k, 0, 0, k, x * k, y * k); g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); fn(w, h); g.restore(); };
  const round = (x, y, w, h, r, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  cell('posterA', (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2f7fb8'); q.addColorStop(0.55, '#f0b45c'); q.addColorStop(1, '#3f7a45'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (const [x, y, r, col] of [[90, 230, 52, '#c8402f'], [200, 180, 62, '#f2d04a'], [310, 250, 48, '#f4efe4']]) { O(x, y, r, col); P([[x - r * 0.62, y + r * 0.78], [x + r * 0.62, y + r * 0.78], [x + 9, y + r + 30], [x - 9, y + r + 30]], col); R(x - 11, y + r + 36, 22, 18, '#6b4526'); } P([[0, 470], [110, 410], [230, 462], [400, 400], [400, 640], [0, 640]], '#2f6238'); T('Slavnost v parku', w / 2, 62, 46, '#fff', 'center', 800, 370); T('náměstí OSN', w / 2, 540, 34, '#fff'); T('v sobotu od 14 hodin', w / 2, 590, 28, '#f6e7b8'); });
  cell('posterB', (w, h) => { R(0, 0, w, h, '#1d2d4f'); for (let i = 0; i < 70; i++) O(rnd() * w, rnd() * 340, 1 + rnd() * 2, '#dfe8ff'); O(300, 110, 52, '#f6e9b6'); O(322, 98, 46, '#1d2d4f'); for (const [x, y, a, col] of [[60, 430, 90, '#b8452f'], [150, 400, 60, '#d9a53a'], [214, 440, 74, '#4f8a74'], [292, 410, 56, '#cfc7b4']]) { R(x, y - 90, a, 190, col); R(x + 8, y - 70, a - 16, 8, 'rgba(255,255,255,.5)'); } R(30, 530, 340, 12, '#0f1830'); T('Noc s pohádkou', w / 2, 270, 46, '#fff', 'center', 800, 360); T('městská knihovna', w / 2, 584, 32, '#f6e9b6'); });
  cell('table', (w, h) => { R(0, 0, w, h, '#f5f3ea'); R(0, 0, w, 54, '#c9302c'); T('Vysočanská', w / 2, 29, 32, '#fff'); for (let b = 0; b < 2; b++) { const y0 = 70 + b * 205; T(['136', '195'][b], 12, y0 + 16, 30, '#1c2540', 'left', 800); for (let r = 0; r < 14; r++) { T(String(5 + r), 24, y0 + 46 + r * 11, 9, '#1c2540'); for (let k = 0; k < 11; k++) if (rnd() > 0.15) R(44 + k * 22, y0 + 42 + r * 11, 14, 6, '#68708a'); if (r % 2) R(8, y0 + 40.5 + r * 11, w - 16, 10, 'rgba(60,80,140,.1)'); } } });
  cell('stop', (w, h) => { R(0, 0, w, h, '#1f58a8'); round(24, 24, w - 48, h - 48, 18, '#f7f7f4'); round(66, 70, 168, 150, 22, '#1f58a8'); round(82, 92, 136, 62, 8, '#f7f7f4'); R(148, 92, 5, 62, '#1f58a8'); O(96, 188, 12, '#f7f7f4'); O(204, 188, 12, '#f7f7f4'); R(84, 218, 26, 20, '#1f58a8'); R(190, 218, 26, 20, '#1f58a8'); T('ZASTÁVKA', w / 2, 266, 30, '#1f58a8', 'center', 800); });
  cell('M', (w, h) => { R(0, 0, w, h, '#c8305f'); g.lineWidth = 9; g.strokeStyle = '#fff'; g.strokeRect(14, 14, w - 28, h - 28); P([[58, 62], [92, 62], [128, 128], [164, 62], [198, 62], [198, 168], [170, 168], [170, 108], [134, 172], [122, 172], [86, 108], [86, 168], [58, 168]], '#fff'); P([[104, 184], [152, 184], [128, 214]], '#fff'); });
  cell('metro', (w, h) => { R(0, 0, w, h, '#c8305f'); T('Vysočanská', w / 2, h / 2 + 3, 58, '#fff', 'center', 800, w - 30); });
  const menu = (n, title, rows, draw) => cell(n, (w, h) => { R(0, 0, w, h, '#23201d'); T(title, 14, 28, 30, '#ffd27a', 'left', 800); rows.forEach(([a, b], i) => { T(a, 14, 66 + i * 30, 19, '#f5efe2', 'left', 600); T(b, 196, 66 + i * 30, 19, '#ffd27a', 'right', 700); }); draw(w, h); });
  menu('pizza', 'Pizza', [['Margherita', '45'], ['Šunková', '52'], ['Hawai', '55'], ['Čtyři sýry', '59'], ['Zeleninová', '49']], () => { O(262, 120, 52, '#b9773a'); O(262, 120, 44, '#e6b04c'); for (let i = 0; i < 9; i++) O(262 + Math.cos(i * 2.4) * (10 + i * 3.2), 120 + Math.sin(i * 2.4) * (10 + i * 3.2), 7, i % 3 ? '#b5382a' : '#4f7a35'); g.strokeStyle = '#8a5426'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = i * PI / 4; g.beginPath(); g.moveTo(262 - Math.cos(a) * 50, 120 - Math.sin(a) * 50); g.lineTo(262 + Math.cos(a) * 50, 120 + Math.sin(a) * 50); g.stroke(); } });
  menu('gyros', 'Gyros', [['V chlebu', '95'], ['V tortille', '99'], ['Na talíři', '139'], ['Falafel', '89'], ['Hranolky', '45']], () => { P([[222, 70], [302, 70], [276, 178], [248, 178]], '#8a4c26'); for (let i = 0; i < 12; i++) R(228 + i * 1.8, 76 + i * 8.4, 70 - i * 3.6, 3, i % 2 ? '#b9743c' : '#5f3218'); R(260, 52, 4, 142, '#c9ccd0'); });
  cell('pizzaS', (w, h) => { R(0, 0, w, h, '#c8641a'); T('Pizza', w / 2, h / 2 + 2, 50, '#fff6e2', 'center', 800); }); cell('gyrosS', (w, h) => { R(0, 0, w, h, '#a93a1c'); T('Gyros', w / 2, h / 2 + 2, 50, '#fff6e2', 'center', 800); });
  cell('led', (w, h) => { R(0, 0, w, h, '#0c0d0e'); T('136 Jižní Město', 16, 34, 38, '#ffa92e', 'left', 700); T('2 min', w - 16, 34, 38, '#ffa92e', 'right', 700); T('195 Sídliště Malešice', 16, 86, 38, '#ffa92e', 'left', 700, 420); T('7 min', w - 16, 86, 38, '#ffa92e', 'right', 700); for (let y = 0; y < h; y += 4) R(0, y, w, 1, 'rgba(0,0,0,.45)'); });
  cell('clock', (w) => { const m = w / 2; O(m, m, m - 2, '#2a2e32'); O(m, m, m - 14, '#f6f4ec'); for (let i = 0; i < 60; i++) { g.save(); g.translate(m, m); g.rotate(i * PI / 30); R(i % 5 ? -1 : -4, -m + 22, i % 5 ? 2 : 8, i % 5 ? 8 : 22, '#22262a'); g.restore(); } for (const [a, l, t] of [[(12 + 21 / 60) * PI / 6, 62, 12], [21 * PI / 30, 92, 8]]) { g.save(); g.translate(m, m); g.rotate(a); R(-t / 2, -l, t, l + 16, '#1b1e21'); g.restore(); } O(m, m, 9, '#b8322a'); });
  cell('walk', (w) => { round(0, 0, w, w, 18, '#f4f4f1'); round(7, 7, w - 14, w - 14, 14, '#1f58a8'); P([[96, 26], [170, 160], [22, 160]], '#f4f4f1'); O(98, 66, 8, '#16181a'); P([[92, 76], [106, 76], [110, 108], [124, 136], [114, 140], [98, 114], [84, 140], [74, 136], [90, 106]], '#16181a'); for (let i = 0; i < 5; i++) P([[42 + i * 23, 146], [54 + i * 23, 146], [52 + i * 24, 156], [38 + i * 24, 156]], '#16181a'); });
  cell('high', (w) => { O(96, 96, 95, '#c22a26'); O(96, 96, 72, '#f5f4ef'); T('2,5 m', 96, 100, 46, '#16181a', 'center', 800); P([[82, 34], [110, 34], [96, 56]], '#16181a'); P([[82, 158], [110, 158], [96, 136]], '#16181a'); });
  const shop = (n, v) => cell(n, (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#c9b48c'); q.addColorStop(0.55, '#7d6a50'); q.addColorStop(1, '#3a3129'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { const x = i * 140; if ((i + v) % 3 === 0) { for (let s = 0; s < 4; s++) { R(x + 14, 52 + s * 26, 112, 4, '#6a5238'); for (let k = 0; k < 9; k++) R(x + 17 + k * 12, 34 + s * 26 + rnd() * 6, 9, 18, ['#b5402f', '#3b6ea5', '#d9a53a', '#4f8a5a', '#e9e2d2'][Math.floor(rnd() * 5)]); } } else if ((i + v) % 3 === 1) { for (const [dx, col] of [[40, '#7f3d4f'], [92, '#2f5b78']]) { O(x + dx, 52, 9, '#d8c3a8'); P([[x + dx - 17, 66], [x + dx + 17, 66], [x + dx + 13, 112], [x + dx - 13, 112]], col); R(x + dx - 11, 112, 9, 40, '#2a2d33'); R(x + dx + 2, 112, 9, 40, '#2a2d33'); } T(['SLEVA', 'NOVINKY'][v], x + 68, 22, 22, '#b5302a', 'center', 800); } else { R(x + 20, 30, 44, 130, '#3a2f26'); R(x + 70, 30, 44, 130, '#3a2f26'); R(x + 24, 34, 36, 124, '#d8c39c'); R(x + 74, 34, 36, 124, '#d8c39c'); } R(x - 3, 0, 6, h, '#24292d'); } R(0, 0, w, 7, '#24292d'); R(0, h - 9, w, 9, '#24292d'); g.globalAlpha = 0.16; P([[60, h], [190, 0], [270, 0], [140, h]], '#fff'); P([[430, h], [560, 0], [590, 0], [460, h]], '#fff'); g.globalAlpha = 1; }); shop('shopA', 0); shop('shopB', 1);
  // dětské malůvky do oken školy
  const paper = (n, bg, fn) => cell(n, (w, h) => { R(0, 0, w, h, bg); g.lineCap = 'round'; g.lineWidth = 7; fn(w, h); });
  const line = (pts, col, lw = 7) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  paper('d0', '#f7f4ea', () => { O(160, 38, 20, '#f0b52c'); for (let i = 0; i < 8; i++) line([[160 + Math.cos(i * 0.785) * 27, 38 + Math.sin(i * 0.785) * 27], [160 + Math.cos(i * 0.785) * 37, 38 + Math.sin(i * 0.785) * 37]], '#f0b52c', 5); R(50, 96, 84, 70, '#c9573a'); P([[40, 98], [92, 50], [144, 98]], '#6a3a28'); R(82, 126, 22, 40, '#4a3324'); R(58, 108, 18, 18, '#9cc7e6'); R(0, 166, 200, 34, '#64a043'); });
  paper('d1', '#eaf3f7', () => { ['#c8402f', '#e88a2c', '#f0c93a', '#5a9e48', '#3f78b8', '#7a4f9e'].forEach((col, i) => { g.strokeStyle = col; g.lineWidth = 10; g.beginPath(); g.arc(100, 160, 92 - i * 10, PI, 0); g.stroke(); }); O(20, 160, 18, '#fff'); O(40, 164, 16, '#fff'); O(164, 164, 16, '#fff'); O(182, 160, 18, '#fff'); });
  paper('d2', '#fbf6e6', () => { for (const [x, y, col] of [[56, 78, '#d2456a'], [104, 52, '#e8a52c'], [150, 84, '#5a78c8']]) { line([[x, y], [x + 4, 182]], '#4f8a3a', 6); for (let i = 0; i < 6; i++) O(x + Math.cos(i * 1.047) * 17, y + Math.sin(i * 1.047) * 17, 11, col); O(x, y, 10, '#f4d84a'); } R(0, 180, 200, 20, '#74a84e'); });
  paper('d3', '#f4efe2', () => { O(100, 116, 52, '#d99a55'); O(100, 132, 32, '#f6e6cc'); O(66, 72, 15, '#d99a55'); O(134, 72, 15, '#d99a55'); O(82, 102, 7, '#1d1a18'); O(118, 102, 7, '#1d1a18'); O(100, 117, 6, '#d9687a'); line([[92, 128], [100, 132], [108, 128]], '#5a3a28', 4); });   // křeček
  paper('d4', '#eef3e6', () => { O(70, 70, 34, '#b8402f'); O(110, 56, 38, '#4a8a3c'); O(132, 82, 34, '#5f9c44'); O(84, 86, 32, '#4a8a3c'); R(92, 100, 18, 74, '#7a4f2e'); R(0, 172, 200, 28, '#86b45a'); for (const [x, y] of [[84, 66], [118, 74], [104, 46], [134, 92]]) O(x, y, 6, '#cf3a2c'); });
  paper('d5', '#f2f0f7', () => { R(30, 104, 140, 42, '#c8402f'); R(56, 70, 84, 38, '#c8402f'); R(64, 77, 30, 26, '#a9d2ea'); R(102, 77, 30, 26, '#a9d2ea'); O(62, 148, 18, '#222'); O(138, 148, 18, '#222'); O(62, 148, 7, '#ccc'); O(138, 148, 7, '#ccc'); R(0, 166, 200, 34, '#8d8f94'); });
  cell('plaque', (w, h) => { round(0, 0, w, h, 10, '#f3f4f2'); R(0, 0, w, 12, '#1f58a8'); T('Základní škola', 20, 50, 34, '#1b2436', 'left', 800, 260); T('hlavní vchod', 20, 90, 24, '#3b4558', 'left', 600); T('Kancelář v 1. patře', 20, 130, 19, '#3b4558', 'left', 500); T('Družina do 17 hodin', 20, 160, 19, '#3b4558', 'left', 500); });
  cell('brass', (w, h) => { R(0, 0, w, h, '#b99a58'); g.strokeStyle = '#6f5628'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16); T('Radost', w / 2, 46, 36, '#4a381a', 'center', 800); T('svařovaná ocel', w / 2, 84, 20, '#4a381a', 'center', 600); });
  cell('manhole', (w) => { const m = w / 2; O(m, m, m - 2, '#4b4a48'); O(m, m, m - 12, '#2a2928'); O(m, m, m - 17, '#56544f'); for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, y) < 5.1) { const px = m + x * 20, py = m + y * 20; R(px - 8, py - 8, 16, 16, (x + y) % 2 ? '#6b6862' : '#403e3b'); } O(m - 62, m, 6, '#151413'); O(m + 62, m, 6, '#151413'); });
  cell('drain', (w, h) => { R(0, 0, w, h, '#5c5a56'); R(8, 8, w - 16, h - 16, '#1a1918'); for (let i = 0; i < 13; i++) R(14 + i * 21, 8, 11, h - 16, '#6a6762'); R(8, h / 2 - 5, w - 16, 10, '#6a6762'); });
  cell('letters', (w, h) => T('Základní škola', w / 2, h / 2 + 4, 128, '#fff', 'center', 800, w - 20));
  cell('board', (w, h) => { R(0, 0, w, h, '#7a5a38'); R(12, 12, w - 24, h - 24, '#b98f5e'); T('Naše třída', w / 2, 40, 34, '#fff8e6', 'center', 800); for (let i = 0; i < 12; i++) { const x = 34 + (i % 6) * 92, y = 74 + Math.floor(i / 6) * 104; g.save(); g.translate(x + 36, y + 40); g.rotate((rnd() - 0.5) * 0.16); R(-35, -40, 70, 82, ['#f7f4ea', '#e6f0f6', '#fbf0d8', '#eef3e2'][i % 4]); O(-8 + rnd() * 16, -6, 15 + rnd() * 6, ['#c8402f', '#3f78b8', '#e8a52c', '#5a9e48', '#8a5aa8'][i % 5]); R(-24, 18, 48, 5, '#8a8f98'); R(-24, 27, 34, 5, '#8a8f98'); O(0, -35, 4, '#c8302a'); g.restore(); } });
  // kresby křídou
  const dust = (w, h, n = 2600) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { g.globalAlpha = rnd() * 0.75; O(rnd() * w, rnd() * h, 0.8 + rnd() * 2.1, '#000'); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  cell('hop', (w, h) => { const sq = (x, y, n, col) => { g.strokeStyle = col; g.lineWidth = 9; g.strokeRect(x, y, 104, 104); T(String(n), x + 52, y + 56, 62, col, 'center', 800); }; const C = ['#f6f4ee', '#f4a9bd', '#f6e08a', '#a9d2f0']; [[88, 770, 1], [88, 660, 2], [32, 550, 3], [144, 550, 4], [88, 440, 5], [32, 330, 6], [144, 330, 7], [88, 220, 8]].forEach(([x, y, n]) => sq(x, y, n, C[n % 4])); g.strokeStyle = '#f6f4ee'; g.lineWidth = 9; g.beginPath(); g.arc(140, 214, 108, PI, 0); g.stroke(); T('nebe', 140, 170, 54, '#a9d2f0', 'center', 800); dust(w, h); });
  cell('chalk', (w, h) => { g.lineCap = 'round'; O(300, 90, 42, '#f6e08a'); for (let i = 0; i < 10; i++) line([[300 + Math.cos(i * 0.628) * 54, 90 + Math.sin(i * 0.628) * 54], [300 + Math.cos(i * 0.628) * 78, 90 + Math.sin(i * 0.628) * 78]], '#f6e08a', 8); for (const [x, y, col] of [[80, 230, '#f4a9bd'], [180, 200, '#a9d2f0']]) { line([[x, y], [x + 6, 380]], '#a8d89a', 9); for (let i = 0; i < 6; i++) { g.strokeStyle = col; g.lineWidth = 8; g.beginPath(); g.arc(x + Math.cos(i * 1.047) * 27, y + Math.sin(i * 1.047) * 27, 15, 0, 7); g.stroke(); } O(x, y, 12, '#f6e08a'); } line([[250, 330], [290, 290], [330, 330], [330, 384], [250, 384], [250, 330], [330, 330]], '#f6f4ee', 8); dust(w, h); });
  cell('tact', (w, h) => { R(0, 0, w, h, '#c9c4b6'); for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { O(22 + x * 39, 23 + y * 39, 12, '#8f8a7e'); O(20 + x * 39, 20 + y * 39, 10.5, '#e2ddcf'); } });
  cell('park', (w) => { round(0, 0, w, w, 18, '#f4f4f1'); round(7, 7, w - 14, w - 14, 14, '#1f58a8'); T('P', 96, 102, 150, '#f4f4f1', 'center', 800); });
  cell('dots', (w, h) => { for (let i = 0; i < 20; i++) round(6 + i * 30, 18, 18, 24, 3, '#f4f6f6'); });
  cell('coats', (w, h) => { R(0, 0, w, h, '#d9cdb4'); R(0, 42, w, 12, '#8a6238'); ['#b8402f', '#2f5f9a', '#d9a53a', '#3f7a55', '#8a4f8a', '#2f7a88', '#c86a30'].forEach((col, i) => { const x = 46 + i * 84; O(x, 50, 6, '#c9ccd0'); P([[x - 10, 54], [x + 10, 54], [x + 32, 84], [x + 27, 180], [x - 27, 180], [x - 32, 84]], col); R(x - 1.5, 60, 3, 118, 'rgba(0,0,0,.35)'); if (i % 2) round(x - 22, 200, 44, 54, 10, ['#3f78b8', '#c8402f', '#5a9e48'][i >> 1]); }); R(0, 262, w, 18, '#6f5236'); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- povrchy: [textura, síla kresby, nerovnost, kolísání drsnosti, skvrny, průměrná drsnost]
const CLS = {
  metal: ['metal', 0.5, 0.1, 0.9, 0.12, 0.42], wood: ['grain', 1, 0.4, 0.6, 0.35, 0.65], stone: ['concrete', 1, 0.5, 0.4, 0.5, 0.92], plaster: ['plaster', 1, 0.3, 0.4, 0.2, 0.94], tile: ['tile', 0.9, 0.35, 0.7, 0.2, 0.34], cloth: ['fabric', 0.9, 0.5, 0.2, 0.2, 0.95],
};
// v Ultra se dřevo, kámen a omítka berou z fotek, které už kvůli domům načetl hdscan.js; nic navíc se nestahuje
const PHOTO = { wood: ['grain', 0.8, 0.9], stone: ['plaster', 0.9, 0.9], plaster: ['plaster', 0.75, 0.8] };
const photoOf = (k) => { const p = PHOTO[k], t = p && quality().ultra && scan.key() === 'u' && scan.surf(p[0]); return t ? { c: t.c, n: t.n, k: p[1], w: p[2] } : null; };
const TILE = { metal: 6, wood: 5, stone: 6, plaster: 9, tile: 8, cloth: 2.2 };
const VERT = ['#include <common>\nattribute vec3 aP; attribute vec2 aU; varying vec3 vPk; varying vec2 vUk; varying vec2 vWk;', '#include <begin_vertex>\n vPk = aP; vUk = aU; vWk = vec2(position.x + position.z, position.y);'];
function makeMats(tex) {
  const out = {}, base = (o) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); m.userData.hdInfo = { park: 1 }; m.userData.surf = 'none'; return m; };
  const wire = (m, key, surf) => {
    m.onBeforeCompile = (sh) => {
      const ph = surf ? photoOf(key) : null;
      Object.assign(sh.uniforms, shared); sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT[0]).replace('#include <begin_vertex>', VERT[1]);
      let f = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPk; varying vec2 vUk, vWk; ${surf ? 'uniform sampler2D uPkS; uniform vec4 uPkQ; uniform vec2 uPkR; vec4 pkS;' : ''} ${ph ? 'uniform sampler2D uPkC, uPkN;' : ''}`);
      if (surf) {
        const s = CLS[key]; sh.uniforms.uPkS = { value: surfTexture(debug.R, s[0], quality().tex) }; sh.uniforms.uPkQ = { value: new THREE.Vector4(s[1], s[2], s[3], s[4]) }; sh.uniforms.uPkR = { value: new THREE.Vector2(s[5], 0) };
        if (ph) { sh.uniforms.uPkC = { value: ph.c }; sh.uniforms.uPkN = { value: ph.n }; }
        // u země se drží špína, takže předměty na zemi opravdu stojí
        f = f.replace('#include <color_fragment>', `#include <color_fragment>
          vec4 pkM = texture2D(uHdMac, vUk * 0.16 + vWk * 0.013);
          ${ph ? `vec2 pu = vUk * ${ph.k.toFixed(3)}; ${key === 'wood' ? 'pu.y = 0.06 + 0.38 * abs(fract(pu.y) * 2.0 - 1.0);' : ''} pkS = texture2D(uPkN, pu); diffuseColor.rgb *= mix(vec3(1.0), texture2D(uPkC, pu).rgb / 0.216, ${ph.w.toFixed(2)}); pkS.a = pkS.b;` : 'pkS = texture2D(uPkS, vUk); diffuseColor.rgb *= mix(1.0, pkS.b * 2.1, uPkQ.x);'}
          diffuseColor.rgb *= 1.0 + (pkM.r - 0.5) * uPkQ.w; float pkD = smoothstep(1.7, 0.0, vWk.y + (pkM.g - 0.5) * 1.4) * (1.0 - vPk.z); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.56, 0.52, 0.47), pkD * 0.75);`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vPk.x * (1.0 + (pkS.a / uPkR.x - 1.0) * uPkQ.z) + pkD * 0.2, 0.05, 1.0);')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPk.y * (1.0 - pkD * 0.5);')
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec2 n = pkS.xy * 2.0 - 1.0; vec3 q0 = dFdx(vViewPosition), q1 = dFdy(vViewPosition); vec2 s0 = dFdx(vUk), s1 = dFdy(vUk); vec3 a = cross(q1, normal), b = cross(normal, q0), T = a * s0.x + b * s1.x, U = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(U, U)); normal = normalize(normal - (T * n.x + U * n.y) * (d == 0.0 ? 0.0 : inversesqrt(d)) * uPkQ.y${ph ? ' * 1.6' : ''}); }`);
      } else f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPk.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPk.y;');
      sh.fragmentShader = f.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vPk.z;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => `park-${surf ? 's' : 'p'}${surf && photoOf(key) ? 'f' + key : ''}`; return m;
  };
  for (const k in CLS) out[k] = wire(base({}), k, true);
  out.sign = wire(base({ map: tex, alphaTest: 0.5 }), 'sign');
  out.flat = wire(base({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'flat');
  out.glass = wire(base({ transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 }), 'glass');
  return out;
}

// ---------- stavebnice: kvádry, válce, trubky a cedule se sbírají a nakonec slijí podle povrchu
function builder(raw, mats) {
  let bag = {}, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const DEF = { metal: [0.42, 0], wood: [0.72, 0], stone: [0.9, 0], plaster: [0.92, 0], tile: [0.34, 0], cloth: [0.95, 0], sign: [0.5, 0], flat: [0.9, 0], glass: [0.06, 0] };
  function add(cls, g, color, o, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, c = new Float32Array(n * 3), p = new Float32Array(n * 3), [dr, dm] = DEF[cls]; tmpC.set(color); if (cls === 'glass') tmpC.multiplyScalar(0.22);
    for (let i = 0; i < n; i++) { const k = o.shade ? o.shade(g.attributes.position, i) : 1; c[i * 3] = tmpC.r * k; c[i * 3 + 1] = tmpC.g * k; c[i * 3 + 2] = tmpC.b * k; p[i * 3] = o.rough ?? dr; p[i * 3 + 1] = o.metal ?? dm; p[i * 3 + 2] = o.em ?? 0; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aP', new THREE.BufferAttribute(p, 3)); if (!g.attributes.aU) g.setAttribute('aU', g.attributes.uv.clone());
    for (const k in g.attributes) if (!['position', 'normal', 'uv', 'color', 'aP', 'aU'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(m4.compose(new V3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new V3(1, 1, 1))); (bag[cls] || (bag[cls] = [])).push(g);
  }
  // souřadnice povrchu: kresba vede podél nejdelší strany a u každého kusu začíná jinde
  const plan = (g, cls) => { const P = g.attributes.position, N = g.attributes.normal, u = new Float32Array(P.count * 2), b = new THREE.Box3().setFromBufferAttribute(P), s = b.getSize(new V3()).toArray(), L = s.indexOf(Math.max(...s)), k = 1 / (TILE[cls] || 6), a = rnd(), d = rnd(); for (let i = 0; i < P.count; i++) { let ax = 0, mx = 0; for (let j = 0; j < 3; j++) { const v = Math.abs(N.getComponent(i, j)); if (v > mx) { mx = v; ax = j; } } const r = [0, 1, 2].filter((j) => j !== ax), U = r.includes(L) ? L : r[0], W = r.find((j) => j !== U); u[i * 2] = P.getComponent(i, U) * k + a; u[i * 2 + 1] = P.getComponent(i, W) * k + d; } g.setAttribute('aU', new THREE.BufferAttribute(u, 2)); return g; };
  const wrap = (g, cls, c, h) => { const uv = g.attributes.uv, k = 1 / (TILE[cls] || 6), a = rnd(), u = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { u[i * 2] = uv.getY(i) * h * k + a; u[i * 2 + 1] = uv.getX(i) * c * k; } g.setAttribute('aU', new THREE.BufferAttribute(u, 2)); return g; };
  const B = {
    b: (cls, x, y, z, w, h, d, color, o = {}) => add(cls, plan(bevelBox(w, h, d, o.r ?? Math.min(0.09, radius(w, h, d))), cls), color, o, x, y, z, o.rx, o.ry, o.rz),
    box: (cls, x0, y0, z0, x1, y1, z1, color, o) => B.b(cls, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, color, o),
    cyl: (cls, x, y, z, r0, r1, h, color, o = {}) => add(cls, wrap(new THREE.CylinderGeometry(r1, r0, h, o.seg || 14, 1, !!o.open), cls, r0 * 6.28, h), color, o, x, y + (o.mid ? 0 : h / 2), z, o.rx, o.ry, o.rz),
    sph: (cls, x, y, z, r, color, o = {}) => add(cls, wrap(new THREE.SphereGeometry(r, o.seg || 20, o.seg2 || 14).scale(o.sx || 1, o.sy || 1, o.sz || 1), cls, r * 6.28, r * 3.14), color, o, x, y, z, o.rx, o.ry, o.rz),
    bar(cls, a, b, r, color, o = {}) { const A = new V3(...a), C = new V3(...b), h = A.distanceTo(C), g = wrap(new THREE.CylinderGeometry(o.r1 ?? r, r, h, o.seg || 8), cls, r * 6.28, h); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UPV, C.clone().sub(A).normalize())); A.add(C).multiplyScalar(0.5); add(cls, g, color, o, A.x, A.y, A.z); },
    tube(cls, pts, r, color, o = {}) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), !!o.closed), s = o.steps || 20, n = o.seg || 10, g = new THREE.TubeGeometry(c, s, 1, n, !!o.closed); const P = g.attributes.position, ctr = new V3(); for (let i = 0; i < P.count; i++) { const t = Math.floor(i / (n + 1)) / s; c.getPointAt(Math.min(1, t), ctr); const k = typeof r === 'function' ? r(t) : r; P.setXYZ(i, ctr.x + (P.getX(i) - ctr.x) * k, ctr.y + (P.getY(i) - ctr.y) * k, ctr.z + (P.getZ(i) - ctr.z) * k); } if (typeof r === 'function') g.computeVertexNormals(); add(cls, wrap(g, cls, 2, c.getLength()), color, o, o.x || 0, o.y || 0, o.z || 0, 0, o.ry || 0, 0); },
    lathe: (cls, prof, x, y, z, color, o = {}) => add(cls, wrap(new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(...p)), o.seg || 32), cls, 6, prof[prof.length - 1][1]), color, o, x, y, z, 0, o.ry || 0, 0),
    torus: (cls, x, y, z, R, r, color, o = {}) => add(cls, wrap(new THREE.TorusGeometry(R, r, o.seg2 || 6, o.seg || 22, o.arc || PI * 2), cls, r * 6.28, R * 6.28), color, o, x, y, z, o.rx, o.ry, o.rz),
    geo: (cls, g, color, o = {}) => add(cls, plan(g, cls), color, o, o.x || 0, o.y || 0, o.z || 0, o.rx, o.ry, o.rz),
    // cedule z tabule; ry 0 se dívá k jihu (+z), PI / 2 na východ; flat leží na zemi
    sign(cell, x, y, z, w, h, ry = 0, o = {}) { const [cx, cy, cw, ch] = CELL[cell], g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (cx + 2 + uv.getX(i) * (cw - 4)) / 2048, 1 - (cy + 2 + (1 - uv.getY(i)) * (ch - 4)) / 2048); add(o.flat ? 'flat' : 'sign', g, o.color ?? 0xffffff, o, x, y, z, o.flat ? -PI / 2 : o.rx || 0, ry, 0); },
    flat: (cell, x, z, w, h, ry = 0, y = 0.07, o = {}) => B.sign(cell, x, y, z, w, h, ry, { ...o, flat: true }),
    done(to = raw, cast = true) { const out = []; for (const k in bag) { const g = mergeGeometries(bag[k]); bag[k].forEach((x) => x.dispose()); const m = new THREE.Mesh(g, mats[k]); m.castShadow = cast && k !== 'flat' && k !== 'glass'; m.receiveShadow = true; m.userData.hdSkip = true; if (k === 'flat') m.renderOrder = -1; to(m); out.push(m); } bag = {}; return out; },
  };
  return B;
}

const STEEL = { metal: 0.85, rough: 0.36 }, ZINC = 0x9aa2a8, DARK = 0x2c3034, SLAT = 0x7d5233, GRAN = 0x8b8a86, CREAM = 0xd9d3c4, lit = (em) => ({ em, rough: 0.4 });

export function makePark(L) {
  const Q = { low: 0, med: 1, high: 2, ultra: 3 }[qualityName()], tex = atlas(), mats = makeMats(tex), B = builder(L.raw, mats), E = PI / 2, W = -PI / 2, S = 0, N = PI;
  const park = { B, mats };
  let had = scan.key(); if (quality().ultra) L.tick(() => { const k = scan.key(); if (k !== had) { had = k; for (const n in PHOTO) mats[n].needsUpdate = true; } });

  // ---------- betonová lavice s dřevěnými latěmi; sedák je přesně tam, kam křeček vyskočí
  park.bench = (x0, z0, x1, z1) => {
    const along = x1 - x0 > z1 - z0, w = along ? z1 - z0 : x1 - x0, len = along ? x1 - x0 : z1 - z0, n = 4, s = w / n; B.box('stone', x0 + 0.18, 0, z0 + 0.18, x1 - 0.18, 1.4, z1 - 0.18, GRAN, { r: 0.1 });
    const at = (u0, u1, y0, y1, v0, v1, cls, c, o) => (along ? B.box(cls, x0 + u0, y0, z0 + v0, x0 + u1, y1, z0 + v1, c, o) : B.box(cls, x0 + v0, y0, z0 + u0, x0 + v1, y1, z0 + u1, c, o));
    for (let i = 0; i < n; i++) at(-0.1, len + 0.1, 1.5, 1.75, i * s + s * 0.1, (i + 1) * s - s * 0.1, 'wood', SLAT, { r: 0.05, rough: 0.6 });
    for (const k of [0.12, 0.5, 0.88]) { at(len * k - 0.14, len * k + 0.14, 1.38, 1.52, 0.1, w - 0.1, 'metal', DARK); if (Q) for (let i = 0; i < n; i++) { const u = (i + 0.5) * s; B.cyl('metal', along ? x0 + len * k : x0 + u, 1.74, along ? z0 + u : z0 + len * k, 0.07, 0.07, 0.025, 0x8f969c, { ...STEEL, seg: 8 }); } }
  };
  park.lamp = (x, z, H) => {
    B.cyl('metal', x, 0, z, 0.52, 0.5, 0.18, DARK, { seg: 16 }); B.cyl('metal', x, 0.18, z, 0.36, 0.3, 2.2, DARK, { seg: 12 }); B.torus('metal', x, 2.4, z, 0.3, 0.06, DARK, { rx: PI / 2, seg: 16 }); B.cyl('metal', x, 2.4, z, 0.21, 0.14, H - 3.3, DARK, { seg: 10 }); B.cyl('metal', x, H - 0.95, z, 0.16, 0.5, 0.4, DARK);
    B.sph('metal', x, H + 0.25, z, 0.95, 0xe9dfc6, { ...lit(0.3), seg: 18, seg2: 12 }); B.cyl('metal', x, H + 1.05, z, 0.42, 0.1, 0.24, DARK);
  };
  // dopravní značka na sloupku
  const post = (x, z, cell, ry, h = 13, s = 3.1) => { B.cyl('metal', x, 0, z, 0.3, 0.28, 0.35, 0x6d7276, { seg: 10 }); B.cyl('metal', x, 0, z, 0.15, 0.15, h + s / 2 - 0.2, ZINC, { ...STEEL, seg: 10 }); const dx = Math.sin(ry), dz = Math.cos(ry); B.b('metal', x + dx * 0.2, h, z + dz * 0.2, s * 0.97, s * 0.97, 0.06, 0x9aa0a4, { ry, r: 0.02, ...STEEL }); B.sign(cell, x + dx * 0.25, h, z + dz * 0.25, s, s, ry, { rough: 0.35 }); for (const v of [-0.8, 0.8]) B.b('metal', x + dx * 0.1, h + v, z + dz * 0.1, 0.5, 0.14, 0.4, ZINC, { ry, ...STEEL }); };
  const manhole = (x, z, r = 1.9, y = 0.075) => B.flat('manhole', x, z, r * 2, r * 2, x, y, { rough: 0.55, metal: 0.5 }), drain = (x, z, ry = 0, y = 0.075) => B.flat('drain', x, z, 3.2, 1.6, ry, y, { rough: 0.55, metal: 0.5 });

  // ---------- zastávka Vysočanská: označník, přístřešek, vitrína s plakáty, modrá taška
  park.stop = () => {
    const RED = 0xb52d24, X = -17;
    for (const z of [168, 170.6]) { B.cyl('metal', X, 0, z, 0.5, 0.5, 0.14, 0x777b7e); B.cyl('metal', X, 0, z, 0.24, 0.24, 14.3, RED, { rough: 0.38, seg: 16 }); B.sph('metal', X, 14.3, z, 0.24, RED, { sy: 0.5, seg: 14, seg2: 8 }); }
    for (const y of [2.2, 4.75, 8.3, 10.5, 13.6]) B.b('metal', X, y, 169.3, 0.2, 0.2, 2.5, RED, { rough: 0.38 });
    B.b('metal', X, 12.05, 169.3, 0.36, 2.9, 2.36, 0x1f58a8, { rough: 0.3 }); B.b('metal', X, 9.4, 169.3, 0.3, 1.5, 2.5, 0xe9e8e2, { rough: 0.4 }); B.b('metal', X, 6.5, 169.3, 0.3, 3.4, 2.3, DARK);
    for (const [s, ry] of [[1, E], [-1, W]]) { B.sign('stop', X + s * 0.195, 12.05, 169.3, 2.2, 2.35 * 1.16, ry, { rough: 0.3, em: 0.06 }); B.sign('metro', X + s * 0.165, 9.4, 169.3, 2.4, 1.0, ry, { rough: 0.3 }); B.sign('table', X + s * 0.165, 6.5, 169.3, 2.0, 3.15, ry, { rough: 0.28 }); }
    // přístřešek
    const H = 13.4, FR = 0x4a5056;
    for (const z of [107, 129]) { B.b('metal', -1, 0.1, z, 1.1, 0.2, 1.1, 0x777b7e, STEEL); B.b('metal', -1, H / 2, z, 0.5, H, 0.5, FR, { rough: 0.4 }); B.bar('metal', [-1, H - 2.2, z], [-3.6, H - 0.1, z], 0.13, FR); for (const a of [-0.38, 0.38]) for (const b of [-0.38, 0.38]) B.cyl('metal', -1 + a, 0.2, z + b, 0.06, 0.06, 0.1, 0xb0b6ba, { ...STEEL, seg: 6 }); }
    B.box('metal', -7, H, 105, -6.7, H + 0.62, 131, FR); B.box('metal', 1.2, H, 105, 1.5, H + 0.62, 131, FR); B.box('metal', -7, H, 104.9, 1.5, H + 0.62, 105.2, FR); B.box('metal', -7, H, 130.8, 1.5, H + 0.62, 131.1, FR);
    for (let z = 109.4; z < 130; z += 4.3) B.box('metal', -6.8, H + 0.08, z - 0.1, 1.3, H + 0.42, z + 0.1, FR); B.box('metal', -2.9, H + 0.05, 105, -2.6, H + 0.4, 131, FR); B.box('glass', -6.8, H + 0.46, 105.2, 1.3, H + 0.54, 130.8, 0xdfeef2); B.box('metal', -1.25, H - 0.12, 108.5, -0.75, H + 0.05, 127.5, 0xfff1d2, lit(0.9));
    for (let i = 0; i <= 5; i++) { const z = 107 + i * 4.4; B.box('metal', 0.66, 0.35, z - 0.07, 0.84, H, z + 0.07, FR); } for (const y of [0.5, H - 1.2]) B.box('metal', 0.64, y, 107, 0.86, y + 0.2, 129, FR); B.box('glass', 0.72, 0.7, 107, 0.78, H - 1.2, 129, 0xd6ebee);
    for (let i = 0; i < 2; i++) for (const y of [4.6, 8.2]) B.sign('dots', 0.69, y, 112.5 + i * 11, 10.6, 0.8, W, { rough: 0.6 });
    // elektronická tabule s odjezdy
    for (const z of [115.6, 120.4]) B.cyl('metal', -5, 12.5, z, 0.08, 0.08, 1, FR, { seg: 8 }); B.b('metal', -5, 11.7, 118, 0.7, 1.9, 7.6, 0x17191b, { rough: 0.35 }); for (const [s, ry] of [[1, E], [-1, W]]) B.sign('led', -5 + s * 0.37, 11.7, 118, 7.2, 1.5, ry, { em: 1.6, rough: 0.2 });
    // vitrína s plakáty na čele přístřešku
    B.box('metal', -5.3, 0, 105.75, -4.9, 0.6, 106.25, FR); B.box('metal', -0.2, 0, 105.75, 0.2, 0.6, 106.25, FR); B.box('metal', -5.5, 0.4, 105.6, 0.4, 9.9, 106.4, 0x565d63, { rough: 0.36, metal: 0.5, r: 0.14 }); for (const [s, ry, c] of [[1, S, 'posterA'], [-1, N, 'posterB']]) { B.sign(c, -2.55, 5.15, 106 + s * 0.415, 5.3, 8.5, ry, { em: 0.55, rough: 0.12 }); }
    park.bench(-4, 114, -1, 124);
    // velká modrá taška s uchy
    { const g = new THREE.BoxGeometry(2.9, 2.35, 2.9, 8, 6, 8), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 0.84 + 0.16 * (y / 2.35 + 0.5), c = 1 - 0.1 * Math.abs(Math.sin(y * 3 + x * 2)) * Math.abs(x * z) / 2; P.setXYZ(i, x * k * c, y + (y > 1 ? Math.sin(x * 2.2) * 0.09 - 0.04 : 0), z * k * c); } g.computeVertexNormals(); B.geo('cloth', g, 0x1f4fae, { x: -3, y: 1.18, z: 110, rough: 0.55 }); }
    for (const s of [-1, 1]) { B.tube('cloth', [[-3.8, 2.1, 110 + s * 1.38], [-3.7, 2.9, 110 + s * 1.3], [-3, 3.25, 110 + s * 1.0], [-2.3, 2.9, 110 + s * 1.3], [-2.2, 2.1, 110 + s * 1.38]], 0.08, 0xd9b83a, { steps: 14, seg: 6 }); } B.box('cloth', -4.35, 1.2, 108.62, -1.65, 1.45, 108.68, 0xd9b83a);
    // nástupiště: výstražný pás u hrany a zámky v dlažbě
    for (let z = 100; z < 190; z += 2.5) B.flat('tact', -19.4, z, 2.4, 2.4, 0, 0.075); manhole(-7, 138); manhole(10, 172, 1.7); drain(-21, 126, E); drain(-21, 184, E); drain(-23.6, 150, E, 0.06);
    B.done();
  };

  // ---------- vstup do metra: pilová střecha z oceli a skla, schodiště pod skleněným krytem, stánky
  park.metro = () => {
    const FR = 0x7f898f;
    for (const x of [-18, 18]) { for (const z of [58, 75, 92]) { B.cyl('metal', x, 0, z, 0.85, 0.8, 0.2, 0x6f7579, STEEL); B.cyl('metal', x, 0.2, z, 0.42, 0.42, 11.6, FR, { rough: 0.4, seg: 18 }); B.cyl('metal', x, 0.9, z, 0.45, 0.45, 0.5, 0xd1a92c, { seg: 18 }); for (const s of [-1, 1]) B.bar('metal', [x, 9.4, z], [x, 12, z + s * 2.6], 0.14, FR); B.bar('metal', [x, 9.4, z], [x - Math.sign(x) * 3, 12.1, z], 0.14, FR); } B.box('metal', x - 0.3, 11.9, 55.4, x + 0.3, 12.7, 94.6, FR, { rough: 0.4 }); }
    for (const z of [58, 75, 92]) { B.box('metal', -18, 11.95, z - 0.2, 18, 12.55, z + 0.2, FR, { rough: 0.4 }); B.box('metal', -9, 11.78, z - 0.16, 9, 11.94, z + 0.16, 0xfff1d4, lit(1.1)); }
    for (let z = 57; z < 93; z += 6) {
      B.b('glass', 0, 13.4, z + 1.6, 40, 0.1, 4.5, 0xd2e6ea, { rx: 0.5 }); B.b('metal', 0, 13.6, z + 4.6, 40, 0.14, 2.6, 0xb4bbc0, { rx: -0.9, rough: 0.5, metal: 0.4 });
      for (let x = -20; x <= 20; x += Q ? 4 : 8) B.b('metal', x, 13.36, z + 1.6, 0.16, 0.34, 4.6, FR, { rx: 0.5, rough: 0.45 }); B.box('metal', -20, 12.42, z + 3.35, 20, 12.62, z + 3.75, FR); B.cyl('metal', 0, 14.5, z - 0.35, 0.12, 0.12, 40, FR, { rz: E, mid: true, seg: 8 });
    }
    // okapové svody
    for (const z of [55.6, 94.4]) B.box('metal', -20.2, 12.6, z - 0.2, 20.2, 13.0, z + 0.2, 0x6c757b);
    // schodiště: kamenný límec, na něm ocelový rám se sklem, pod sklem osvětlené schody
    const X0 = -14, X1 = -6, Z0 = 62, Z1 = 90, TOP = 3.2; for (const x of [X0, X1]) { const s = x === X0 ? 1 : -1; for (let z = Z0; z < Z1 - 0.1; z += 4) B.box('stone', x, 0.25, z + 0.04, x + s * 0.55, 2.75, z + 3.96, 0xa7a299, { r: 0.05, rough: 0.55 }); B.box('stone', x, 0, Z0, x + s * 0.6, 0.27, Z1, 0x5f5e5a); B.box('metal', Math.min(x, x + s * 0.6) - 0.05, 2.75, Z0 - 0.05, Math.max(x, x + s * 0.6) + 0.05, TOP, Z1 + 0.05, FR, { rough: 0.35, metal: 0.6 }); }
    for (const z of [Z0, Z1]) { const s = z === Z0 ? 1 : -1, a = Math.min(z, z + s * 0.55), b = Math.max(z, z + s * 0.55); for (let i = 0; i < 2; i++) B.box('stone', X0 + 0.55 + i * 3.45 + 0.04, 0.25, a, X0 + 0.55 + (i + 1) * 3.45 - 0.04, 2.75, b, 0xa7a299, { r: 0.05, rough: 0.55 }); B.box('stone', X0, 0, a, X1, 0.27, b, 0x5f5e5a); B.box('metal', X0, 2.75, a - 0.05, X1, TOP, b + 0.05, FR, { rough: 0.35, metal: 0.6 }); }
    for (let i = 0; i < 14; i++) { const z = Z1 - 1.4 - i * 1.8, y = 2.3 - i * 0.16, k = 1 - i / 17; B.box('stone', X0 + 0.55, 0.05, z - 1.8, X1 - 0.55, y, z, new THREE.Color(0x8d8880).multiplyScalar(k * 0.7).getHex(), { r: 0.03 }); B.box('metal', X0 + 0.7, y, z - 0.18, X1 - 0.7, y + 0.03, z - 0.02, 0xd9b23a, { em: 0.1 }); }
    for (const x of [X0 + 0.62, X1 - 0.72]) B.box('metal', x, 2.5, Z0 + 1, x + 0.1, 2.62, Z1 - 1, 0xffdf9f, lit(2.2)); B.cyl('metal', -10, 2.45, 76, 0.07, 0.07, 25, 0xc3c9cd, { rx: E, mid: true, ...STEEL });
    for (let z = Z0 + 3.4; z < Z1 - 1; z += 3.5) B.box('metal', X0 + 0.5, 3.0, z - 0.08, X1 - 0.5, TOP, z + 0.08, FR, { metal: 0.6 }); B.box('metal', -10.08, 3.0, Z0 + 0.5, -9.92, TOP, Z1 - 0.5, FR, { metal: 0.6 }); B.box('glass', X0 + 0.5, 3.1, Z0 + 0.5, X1 - 0.5, 3.19, Z1 - 0.5, 0xc9dde0);
    // stánky: bok z lakovaného plechu, okénko s pultem, markýza, nabídka a světlo uvnitř
    for (const [z0, z1, col, menu, name] of [[60, 70, 0xc8641a, 'pizza', 'pizzaS'], [78, 88, 0xa93a1c, 'gyros', 'gyrosS']]) {
      const x0 = 4, x1 = 16, H = 11.7, m = (z0 + z1) / 2, wl = 0xd8d2c2, o = { rough: 0.5 }, wz0 = z0 + 1.3, wz1 = z1 - 1.3, in1 = 0x6b5a47;
      B.box('metal', x0 + 0.1, 0, z0 + 0.1, x1 - 0.1, 0.5, z1 - 0.1, 0x2b2d2f); B.box('metal', x0, 0.5, z0, x1, 4.5, z1, wl, o); B.box('metal', x0, 9.1, z0, x1, H, z1, wl, o); B.box('metal', x0 + 3, 4.5, z0, x1, 9.1, z1, wl, o); B.box('metal', x0, 4.5, z0, x0 + 3, 9.1, wz0, wl, o); B.box('metal', x0, 4.5, wz1, x0 + 3, 9.1, z1, wl, o);
      for (let i = 1; i < (Q ? 15 : 8); i++) { const x = x0 + (i * 12) / (Q ? 15 : 8); for (const z of [z0 - 0.05, z1 + 0.05]) B.b('metal', x, 5.0, z, 0.16, 8.8, 0.1, 0xbdb7a8, { r: 0.03 }); } for (let i = 0; i < 9; i++) B.b('metal', x0 - 0.04, 2.4, z0 + 0.7 + i * 1.075, 0.08, 3.5, 0.72, 0xa9774a, { r: 0.03, rough: 0.6 });
      B.box('metal', x0 + 2.85, 4.5, wz0, x0 + 2.98, 9.1, wz1, in1, { em: 0.25 }); B.sign(menu, x0 + 2.8, 7.1, m, 5.0, 3.45, W, { em: 0.9, rough: 0.4 }); B.box('metal', x0 + 0.9, 8.85, wz0 + 0.4, x0 + 1.5, 9.05, wz1 - 0.4, 0xffe2ab, lit(3.2)); B.box('metal', x0 + 0.1, 4.5, wz0, x0 + 2.9, 4.62, wz1, 0xb8bec2, STEEL);
      for (let i = 0; i < 4; i++) B.cyl('metal', x0 + 1.9, 4.62, wz0 + 0.9 + i * 0.75, 0.22, 0.24, 0.85 + (i % 2) * 0.25, [0xb8322a, 0xd9a92e, 0x56733a, 0xe6e0d2][i], { rough: 0.3, em: 0.15 }); B.b('metal', x0 + 1.9, 5.1, wz1 - 1.5, 1.3, 1.0, 1.7, 0xc3c8cb, { ...STEEL, em: 0.1 });
      B.box('metal', x0 - 1.3, 4.38, wz0 - 0.4, x0 + 0.2, 4.56, wz1 + 0.4, 0xc0c6ca, STEEL); for (const z of [wz0 + 0.4, wz1 - 0.4]) B.bar('metal', [x0, 3.4, z], [x0 - 1.1, 4.4, z], 0.07, 0x8f969b, STEEL);
      const n = 8, sw = (wz1 - wz0 + 1.4) / n; for (let i = 0; i < n; i++) { const z = wz0 - 0.7 + (i + 0.5) * sw, c = i % 2 ? 0xe9e3d4 : col; B.b('cloth', x0 - 1.35, 9.15, z, 3.0, 0.08, sw, c, { rz: 0.33, r: 0.01, rough: 0.8 }); B.b('cloth', x0 - 2.77, 8.42, z, 0.06, 0.62, sw, c, { r: 0.01 }); }
      B.box('metal', x0 - 0.5, 9.75, z0 - 0.2, x0 + 0.5, H + 0.35, z1 + 0.2, col, { rough: 0.35 }); B.sign(name, x0 - 0.52, 10.9, m, 9.4, 1.55, W, { em: 0.45, rough: 0.3 }); B.box('metal', x0 + 0.5, H, z0 - 0.2, x1 + 0.2, H + 0.3, z1 + 0.2, 0x4c5156);
      B.b('metal', 12, H + 1.1, m, 3, 1.7, 2.4, 0xb9bdbe, { rough: 0.5 }); B.cyl('metal', 12, H + 1.96, m, 0.95, 0.95, 0.06, 0x2a2c2e); B.cyl('metal', 7.5, H + 0.2, m + 2, 0.4, 0.4, 2.1, 0xa9afb3, STEEL); B.cyl('metal', 7.5, H + 2.5, m + 2, 0.75, 0.1, 0.5, 0xa9afb3, STEEL);
      B.sign(menu, 10, 5.6, z1 + 0.13, 4.6, 3.2, S, { rough: 0.35 }); B.b('metal', 10, 5.6, z1 + 0.06, 4.9, 3.5, 0.1, DARK);
    }
    // stojan se značkou metra
    B.cyl('metal', -19, 0, 98, 0.75, 0.7, 0.2, 0x6f7579, STEEL); B.cyl('metal', -19, 0.2, 98, 0.3, 0.26, 15, 0x59626b, { rough: 0.35, seg: 16 }); B.b('metal', -19, 17.4, 98, 0.9, 4.5, 4.5, 0xa9284f, { r: 0.2, rough: 0.3 }); B.b('metal', -19, 13.5, 98, 0.7, 1.9, 5.6, 0xa9284f, { r: 0.12, rough: 0.3 }); for (const [s, ry] of [[1, E], [-1, W]]) { B.sign('M', -19 + s * 0.47, 17.4, 98, 4.1, 4.1, ry, { em: 0.5, rough: 0.25 }); B.sign('metro', -19 + s * 0.37, 13.5, 98, 5.2, 1.65, ry, { em: 0.4, rough: 0.25 }); }
    for (let x = -12.5; x < -7; x += 2.5) B.flat('tact', x + 1, 92.2, 2.4, 2.4, 0, 0.075); manhole(0.5, 74); drain(0, 94.5);
    B.done();
  };

  // ---------- kulatý záhon s maceškami kolem keře
  park.bed = (x, z) => {
    const n = 16; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * PI * 2, w = (PI * 2 * 4.75) / n - 0.06; B.b('stone', x + Math.cos(a) * 4.75, 0.8, z + Math.sin(a) * 4.75, 0.95, 1.6, w, i % 3 ? 0x98958d : 0x8a8780, { ry: -a, r: 0.07 }); } B.cyl('cloth', x, 0, z, 4.5, 4.5, 1.34, 0x3a2a1e, { seg: 24 });
    const C = [0x6a3f9a, 0xe0b52e, 0xe9e4ee, 0x9a2f5a, 0xd9742a]; for (let i = 0, m = [14, 30, 46, 80][Q]; i < m; i++) { const a = i * 2.39996, r = 2.9 + ((i * 0.618) % 1) * 1.3, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, y = 1.9 + ((i * 0.37) % 1) * 0.35, c = C[Math.floor(a / 1.256) % 5]; B.sph('cloth', px, 1.5, pz, 0.34, 0x3f6a2c, { sy: 0.7, seg: 7, seg2: 5 }); for (let k = 0; k < 4; k++) { const b = k * E + a; B.sph('cloth', px + Math.cos(b) * 0.15, y, pz + Math.sin(b) * 0.15, 0.17, c, { sy: 0.35, seg: 6, seg2: 4 }); } B.sph('cloth', px, y + 0.05, pz, 0.08, 0x3a2410, { seg: 6, seg2: 4 }); }
    B.done();
  };

  // ---------- historická zvonička: kamenná patka, trámy se vzpěrami, zvon a šindelová střecha; vedle kamenný křížek
  park.belfry = (x, z) => {
    const TR = 0x6e4f36, H = 12.2; B.b('stone', x, 0.25, z, 4.4, 0.5, 4.4, 0x8a867c, { r: 0.12 });
    for (const a of [-1.5, 1.5]) for (const b of [-1.5, 1.5]) { B.b('stone', x + a, 0.75, z + b, 0.9, 0.7, 0.9, 0x79756c, { r: 0.1 }); B.b('wood', x + a, (H + 1) / 2, z + b, 0.52, H - 1, 0.52, TR, { r: 0.06 }); }
    for (const s of [-1.5, 1.5]) { B.b('wood', x, H, z + s, 4.3, 0.46, 0.46, TR); B.b('wood', x + s, H + 0.1, z, 0.46, 0.46, 4.3, TR); B.b('wood', x, 3.1, z + s, 2.6, 0.32, 0.32, TR); B.b('wood', x + s, 3.3, z, 0.32, 0.32, 2.6, TR); for (const q of [-1, 1]) { B.bar('wood', [x + q * 1.4, H - 2.2, z + s], [x + q * 0.25, H - 0.2, z + s], 0.15, TR, { seg: 4 }); B.bar('wood', [x + s, H - 2.2, z + q * 1.4], [x + s, H - 0.1, z + q * 0.25], 0.15, TR, { seg: 4 }); } }
    B.b('wood', x, H - 0.55, z, 3.4, 0.5, 0.6, 0x5a3f2a); B.lathe('metal', [[0, 1.95], [0.35, 1.93], [0.62, 1.7], [0.72, 1.1], [0.86, 0.5], [1.18, 0.08], [1.24, 0], [1.1, 0.02], [0.7, 0.6]], x, H - 2.95, z, 0x9a7430, { metal: 0.8, rough: 0.38, seg: 28 }); B.sph('metal', x, H - 2.95, z, 0.24, 0x3a342c, { metal: 0.6 }); B.cyl('metal', x, H - 2.3, z, 0.06, 0.06, 1.4, 0x3a342c, { seg: 6 }); B.cyl('cloth', x + 0.5, 3.6, z, 0.06, 0.06, H - 6.2, 0xb39a6e, { seg: 6 }); for (const s of [-0.3, 0.3]) B.b('metal', x + s, H - 0.9, z, 0.12, 0.7, 0.2, 0x3a342c);
    const rows = [6, 8, 9, 11][Q], R0 = 3.9, TH = 6.4; for (let r = 0; r < rows; r++) { const k = r / rows, k2 = (r + 1.35) / rows, w = (t) => R0 * Math.pow(1 - Math.min(1, t), 1.18) + 0.1, y0 = H + 0.1 + k * TH, y1 = H + 0.1 + Math.min(1, k2) * TH; for (let sd = 0; sd < 4; sd++) { const a = sd * E, n = Math.max(2, Math.round(w(k) * (Q > 1 ? 2.6 : 1.5))); for (let i = 0; i < n; i++) { const u0 = -1 + (2 * i) / n, u1 = -1 + (2 * (i + 1)) / n, d = 0.05 + ((i * 7 + r * 3 + sd) % 4) * 0.025, p = (u, t, o) => [u * (w(t) + o * 0.3), 0, w(t) + o]; const g = new THREE.BufferGeometry(), a0 = p(u0 * 0.995, k, d), b0 = p(u1 * 0.985, k, d), a1 = p(u0 * 0.995, k2, 0), b1 = p(u1 * 0.985, k2, 0); const v = [[a0[0], y0 - d, a0[2]], [b0[0], y0 - d, b0[2]], [b1[0], y1, b1[2]], [a1[0], y1, a1[2]], [a0[0], y0 - d - 0.09, a0[2] - 0.05], [b0[0], y0 - d - 0.09, b0[2] - 0.05]], F = [0, 1, 2, 0, 2, 3, 4, 5, 1, 4, 1, 0], P = []; for (const q of F) P.push(...v[q]); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(24).fill(0), 2)); g.computeVertexNormals(); g.rotateY(a); const t = ((i * 13 + r * 29 + sd * 7) % 10) / 10; B.geo('wood', g, new THREE.Color(0x6b4a35).lerp(new THREE.Color(0x8a6a50), t).multiplyScalar(0.72).getHex(), { x, z, rough: 0.85 }); } } }
    B.b('wood', x, H + 0.28, z, 6.6, 0.14, 6.6, 0x3e2c1f); B.sph('metal', x, H + TH + 0.35, z, 0.3, 0xa98438, { metal: 0.9, rough: 0.3 }); B.cyl('metal', x, H + TH + 0.5, z, 0.07, 0.05, 1.8, 0xa98438, { metal: 0.9, rough: 0.3, seg: 8 }); B.b('metal', x, H + TH + 1.7, z, 0.9, 0.12, 0.12, 0xa98438, { metal: 0.9, rough: 0.3 });
    const cx = x + 8, cz = z + 3, SN = 0x93897a; B.b('stone', cx, 0.2, cz, 2.9, 0.4, 2.9, 0x7f776a, { r: 0.1 }); B.b('stone', cx, 1.15, cz, 1.9, 1.6, 1.9, SN, { r: 0.12 }); B.b('stone', cx, 2.15, cz, 2.3, 0.4, 2.3, SN, { r: 0.12 }); B.b('stone', cx, 2.5, cz, 1.2, 0.35, 1.2, SN, { r: 0.1 });
    B.b('stone', cx, 5.0, cz, 0.62, 5.0, 0.5, SN, { r: 0.1 }); B.b('stone', cx, 5.95, cz, 2.8, 0.62, 0.48, SN, { r: 0.1 }); for (const [a, b] of [[-1.4, 5.95], [1.4, 5.95], [0, 7.5]]) { B.cyl('stone', cx + a, b, cz, 0.46, 0.46, 0.46, SN, { rx: E, mid: true, seg: 14 }); } B.torus('stone', cx, 5.95, cz, 0.78, 0.13, SN, { seg: 24 });
    B.cyl('tile', cx + 0.75, 0.4, cz + 1.15, 0.2, 0.22, 0.55, 0xa8241e, { em: 0.25, seg: 12 }); B.cyl('metal', cx + 0.75, 0.95, cz + 1.15, 0.24, 0.1, 0.16, 0xa98438, { metal: 0.8 }); B.cyl('tile', cx - 0.6, 0.4, cz + 1.15, 0.22, 0.34, 0.6, 0x8a4a30, { rough: 0.8 }); for (let i = 0; i < 9; i++) B.sph('cloth', cx - 0.6 + Math.cos(i * 2.4) * 0.28, 1.2 + (i % 3) * 0.16, cz + 1.15 + Math.sin(i * 2.4) * 0.28, 0.17, [0xd9d4dc, 0xc23a55, 0xe0b52e][i % 3], { seg: 7, seg2: 5 });
    B.done();
  };

  // ---------- modrá plastika „Radost“: postava se zdviženýma rukama ze svařovaného a lakovaného plechu
  park.statue = (x, z) => {
    const BL = 0x1d4a9a, o = { rough: 0.26, metal: 0.35 }, seg = Q > 1 ? 44 : 28;
    B.cyl('stone', x, 0, z, 3.0, 3.0, 0.55, 0x85817a, { seg: 40 }); B.cyl('stone', x, 0.55, z, 2.55, 2.45, 0.3, 0x6f6b65, { seg: 40, rough: 0.5 }); B.cyl('metal', x, 0.85, z, 1.95, 1.95, 0.12, 0x9aa0a5, { ...STEEL, seg: 32 }); for (let i = 0; i < 8; i++) B.cyl('metal', x + Math.cos(i * 0.785) * 1.72, 0.97, z + Math.sin(i * 0.785) * 1.72, 0.1, 0.1, 0.12, 0xb9bfc3, { ...STEEL, seg: 6 });
    B.lathe('metal', [[1.75, 0.95], [1.5, 1.4], [1.2, 2.6], [0.95, 4.2], [0.8, 5.9], [0.8, 7.0], [0.98, 8.2], [1.28, 9.4], [1.46, 10.4], [1.4, 11.2], [1.02, 11.9], [0.55, 12.35], [0.42, 12.8], [0.5, 13.1], [0, 13.15]], x, 0, z, BL, { ...o, seg });
    for (const [s, a, b] of [[1, 3.7, 13.6], [-1, 3.9, 14.7]]) { B.tube('metal', [[x + s * 0.9, 10.9, z], [x + s * 2.0, 11.1, z + 0.1], [x + s * 3.3, 11.9, z + 0.25], [x + s * a, b, z + 0.2]], (t) => 0.62 - t * 0.2, BL, { ...o, steps: 22, seg: 16 }); B.sph('metal', x + s * a, b, z + 0.2, 0.44, BL, o); }
    B.sph('metal', x, 14.3, z, 1.25, BL, { ...o, seg: 32, seg2: 22 }); for (const [y, r] of [[5.9, 0.805], [9.4, 1.285]]) B.torus('metal', x, y, z, r, 0.035, 0x1a468f, { rx: E, seg: 40, rough: 0.4 });
    B.b('metal', x + 2.2, 1.12, z + 1.55, 1.9, 0.07, 0.95, 0x8a6f3a, { ry: 0.95, rx: 0.5, ...STEEL }); B.sign('brass', x + 2.23, 1.17, z + 1.57, 1.8, 0.88, 0.95, { rx: 0.5 - E, metal: 0.7, rough: 0.35 });
    for (let i = 0; i < 4; i++) { const a = i * E + 0.6; B.cyl('metal', x + Math.cos(a) * 3.9, 0, z + Math.sin(a) * 3.9, 0.42, 0.4, 0.16, 0x6b7074, { ...STEEL, seg: 16 }); B.cyl('metal', x + Math.cos(a) * 3.9, 0.16, z + Math.sin(a) * 3.9, 0.3, 0.3, 0.03, 0xe8f2f6, { em: 0.35, rough: 0.1 }); }
    B.done();
  };

  // ---------- ulice před školou: obrubníky, značky, parkoviště, průjezdy v domech
  park.street = () => {
    const CU = 0xa09d96; const curb = (x0, x1, z) => { for (let x = x0; x < x1 - 0.1; x += 6) B.box('stone', x + 0.02, 0, z - 0.32, Math.min(x1, x + 6) - 0.02, 0.3, z + 0.32, CU, { r: 0.06 }); }; curb(61.4, 126, -24); curb(222, 240, -24); curb(252, 328, -24); curb(61.4, 240, -44); curb(252, 328, -44);
    for (const z of [-22.6, -45.4]) for (let x = 241.2; x < 251; x += 2.45) B.flat('tact', x + 1.2, z, 2.4, 2.4, 0, 0.085); post(239.6, -21.8, 'walk', S, 13.5, 3.3); post(252.4, -46.2, 'walk', N, 13.5, 3.3); post(224, -12.5, 'park', E, 12.5, 2.9);
    for (const x of [126.3, 150.2, 174.8, 199.2, 221.7]) B.box('stone', x - 0.14, 0, -23.7, x + 0.14, 0.045, -11.4, 0xd8d8d2, { r: 0.001 }); manhole(104, -31); manhole(196, -38, 1.9); manhole(262, -29.5); drain(230, -25.2); drain(150, -25.2); drain(270, -42.8); drain(90, -42.8); manhole(246, 30, 1.6); manhole(116, 96, 1.6); manhole(180, 44, 1.6); manhole(70, 150.4, 1.6);
    for (const [x, s] of [[61.4, 1], [328.6, -1]]) { const H = 12.5, a = Math.min(x, x + s * 0.55), b = Math.max(x, x + s * 0.55); B.box('stone', a, 0, -46, b, H + 2.2, -44, 0x8f8b83); B.box('stone', a, 0, -24, b, H + 2.2, -22, 0x8f8b83); B.box('stone', a, H, -44, b, H + 2.2, -24, 0x8f8b83); for (let i = 0; i < 10; i++) B.b('metal', x + s * 0.58, H + 0.35, -43 + i * 2, 0.06, 0.6, 2, i % 2 ? 0x1d1e1f : 0xd9a92a, { r: 0.01 }); B.sign('high', x + s * 0.62, H - 2.2, -34, 2.8, 2.8, s > 0 ? E : W); B.b('metal', x + s * 0.55, H - 2.2, -34, 0.08, 2.9, 2.9, 0x3a3d40); B.box('metal', a, H - 0.4, -40, b, H - 0.15, -28, 0xffe3ae, lit(1.2)); }
    B.done();
  };

  // ---------- škola: zapuštěný vchod s předsíní, písmena, hodiny, malůvky v oknech, dvorek s koly
  park.school = () => {
    const OR = 0xa94e2c, X0 = 262, X1 = 284, Z = -84, BK = -96, H = 16.6, D0 = 266, D1 = 278, o = { rough: 0.93 };
    // plášť: dva pilíře a překlad, mezi nimi opravdová díra
    B.box('plaster', X0, 0.9, BK, D0, H, Z, OR, { ...o, r: 0.12 }); B.box('plaster', D1, 0.9, BK, X1, H, Z, OR, { ...o, r: 0.12 }); B.box('plaster', D0 - 0.1, 12.3, BK, D1 + 0.1, H, Z, OR, { ...o, r: 0.02 }); B.box('stone', X0 - 0.15, 0, BK, D0, 0.95, Z + 0.15, 0x77736c); B.box('stone', D1, 0, BK, X1 + 0.15, 0.95, Z + 0.15, 0x77736c); B.box('metal', X0 - 0.3, H, BK, X1 + 0.3, H + 0.28, Z + 0.3, 0x5b6065, { rough: 0.45 });
    for (const y of [5.2, 9.2]) for (const [a, b] of [[X0, D0], [D1, X1]]) B.box('plaster', a + 0.05, y, Z - 0.02, b - 0.05, y + 0.07, Z + 0.015, 0x6d2c16, { r: 0.001 }); B.box('plaster', X0 + 0.05, 12.9, Z - 0.02, X1 - 0.05, 12.97, Z + 0.015, 0x6d2c16, { r: 0.001 });
    // skleněná stříška na ocelových táhlech
    B.box('metal', 264, 12.35, -78.2, 280, 12.7, -77.9, 0x565c61, STEEL); for (const x of [264, 268, 272, 276, 280]) B.box('metal', x - 0.12, 12.35, Z, x + 0.12, 12.68, -78, 0x565c61, STEEL); B.box('glass', 264, 12.7, Z, 280, 12.8, -77.9, 0xcfe4ea); for (const x of [265, 279]) B.bar('metal', [x, 15.8, Z + 0.1], [x, 12.7, -78.6], 0.08, 0xaab0b4, STEEL); for (const x of [268.2, 275.8]) B.cyl('metal', x, 12.22, -81, 0.5, 0.5, 0.12, 0xfff0d0, lit(2.4));
    // písmena stojí kousek před zdí
    for (let i = 0; i < 4; i++) B.sign('letters', 273, 14.75, Z + 0.1 + i * 0.07, 15.4, 2.31, S, { color: i === 3 ? 0xf4f2ec : 0x9a9a96, rough: 0.45 });
    // předsíň za dveřmi
    const IN = 0xa59b86, k = (c, m) => new THREE.Color(c).multiplyScalar(m * 0.5).getHex(); B.box('tile', D0, 0.02, BK + 0.5, D1, 0.1, Z, k(0xa9a498, 0.55)); B.box('plaster', D0, 0, BK + 0.3, D1, 12.3, BK + 0.5, k(IN, 0.7), { em: 0.14 }); B.box('plaster', D0 - 0.02, 0, BK + 0.5, D0 + 0.08, 12.3, Z - 0.3, k(IN, 0.6), { em: 0.12 }); B.box('plaster', D1 - 0.08, 0, BK + 0.5, D1 + 0.02, 12.3, Z - 0.3, k(IN, 0.6), { em: 0.12 }); B.box('plaster', D0, 12.1, BK + 0.5, D1, 12.3, Z - 0.3, k(IN, 0.55), { em: 0.1 });
    for (const z of [-87.5, -92]) B.box('metal', 268.5, 11.95, z - 0.5, 275.5, 12.1, z + 0.5, 0xfff3dc, lit(2.6)); B.sign('coats', D0 + 0.1, 5.1, -90.2, 9.6, 4.5, E, { em: 0.3 }); B.sign('board', D1 - 0.1, 6.0, -90.2, 8.4, 4.2, W, { em: 0.35 }); B.box('wood', D0 + 0.1, 1.5, -95, D0 + 1.5, 1.75, -86, k(SLAT, 0.8)); for (const z of [-94.5, -90.5, -86.5]) B.box('metal', D0 + 0.2, 0.1, z - 0.1, D0 + 1.3, 1.5, z + 0.1, DARK);
    B.box('metal', 269, 0.1, BK + 0.5, 275, 9.6, BK + 0.62, 0x3b5f8c, { em: 0.1 }); B.box('metal', 271.95, 0.1, BK + 0.6, 272.05, 9.6, BK + 0.68, 0x1e2a38); for (const x of [270.5, 273.5]) B.box('metal', x - 0.9, 4.6, BK + 0.6, x + 0.9, 8.8, BK + 0.66, 0xffe7b8, { em: 0.7 }); B.sign('d3', 276.6, 7.2, BK + 0.56, 2.1, 2.1, S, { em: 0.35 }); B.sign('d1', 267.4, 7.2, BK + 0.56, 2.1, 2.1, S, { em: 0.35 });
    // rám dveří a nadsvětlík, kryt pojezdu
    const FR = 0x33383d; for (const x of [D0, D1 - 0.32]) B.box('metal', x, 0, Z - 0.35, x + 0.32, 12.3, Z + 0.05, FR); B.box('metal', D0, 9.85, Z - 0.35, D1, 10.3, Z + 0.05, FR); B.box('metal', D0, 12.0, Z - 0.35, D1, 12.32, Z + 0.05, FR); for (const x of [270, 274]) B.box('metal', x - 0.1, 10.3, Z - 0.3, x + 0.1, 12, Z, FR); B.box('glass', D0 + 0.3, 10.3, Z - 0.2, D1 - 0.3, 12, Z - 0.14, 0xcfe2e6); B.box('metal', 262.6, 9.75, Z + 0.02, 281.4, 10.5, Z + 0.62, 0xa4aaae, { rough: 0.35, metal: 0.6 }); B.box('metal', 271.6, 9.9, Z + 0.6, 272.4, 10.2, Z + 0.72, 0x141618);
    B.box('cloth', D0 + 0.2, 0.05, Z, D1 - 0.2, 0.13, -78, 0x34373a); B.box('metal', D0, 0.04, -78.15, D1, 0.14, -77.95, 0x9aa0a4, STEEL); B.box('metal', D0, 0.04, Z, D0 + 0.2, 0.14, -78, 0x9aa0a4, STEEL); B.box('metal', D1 - 0.2, 0.04, Z, D1, 0.14, -78, 0x9aa0a4, STEEL);
    // tabulka, zvonek a schránka vedle dveří
    B.b('metal', 264, 7.4, Z + 0.05, 3.3, 2.25, 0.1, 0xc9ced1, STEEL); B.sign('plaque', 264, 7.4, Z + 0.11, 3.1, 2.07, S, { rough: 0.25 }); B.b('metal', 264, 4.9, Z + 0.08, 0.9, 1.5, 0.16, 0xb4babd, STEEL); for (let i = 0; i < 3; i++) B.cyl('metal', 264, 4.5 + i * 0.32, Z + 0.17, 0.09, 0.09, 0.05, 0x2b2e31, { rx: E, mid: true, seg: 10 }); B.b('metal', 281.5, 5.0, Z + 0.3, 2.2, 1.6, 0.6, 0x2f5a94, { rough: 0.4 }); B.b('metal', 281.5, 5.4, Z + 0.62, 1.6, 0.12, 0.05, 0x16181a);
    // hodiny na věži
    B.cyl('metal', 275, 41.9, -95.85, 2.95, 2.95, 0.5, 0x2a2e32, { rx: E, mid: true, seg: 32 }); B.sign('clock', 275, 41.9, -95.58, 5.6, 5.6, S, { rough: 0.3, em: 0.12 });
    // modrá křídla: barevné desky mezi okny a malůvky na sklech v přízemí
    const wing = (x0, z, cols, cw, rows, ch, cs) => { for (let c = 1; c < cols; c++) for (let r = 0; r < rows; r++) { const y = (r + 0.52) * ch; B.b('plaster', x0 + c * cw, y, z + 0.1, cw * 0.3, ch * 0.5, 0.2, cs[(c * 2 + r) % cs.length], { r: 0.05 }); } for (let c = 0; c < cols; c++) for (const s of [-1, 1]) if ((c * 3 + s) % 4) B.sign('d' + ((c * 2 + (s > 0 ? 1 : 0) + Math.round(x0)) % 6), x0 + (c + 0.5) * cw + s * 1.9, ch * 0.5 + s * 0.35, z + 0.06, 2.3, 2.3, S, { rough: 0.7 }); }; const CS = [0xa85a3c, 0xb8974e, 0x54789a, 0x74906a]; wing(200, -100, 4, 15.5, 3, 40 / 3, CS); wing(288, -110, 2, 15, 3, 40 / 3, CS);
    // dvorek za plotem: ocelový plot, stojany a kola
    for (let x = 284.6; x < 310; x += Q ? 0.62 : 1.0) B.box('metal', x - 0.06, 0.25, Z - 0.06, x + 0.06, 5.9, Z + 0.06, 0x3a4146, { r: 0.02 }); for (const y of [0.5, 5.4]) B.box('metal', 284, y, Z - 0.12, 310, y + 0.22, Z + 0.12, 0x3a4146); for (let i = 0; i <= 3; i++) B.b('metal', 284.2 + i * 8.55, 3.15, Z, 0.34, 6.3, 0.34, 0x30363a); B.flat('chalk', 297, -94, 9, 9, 0.2, 0.08, { rough: 0.98 });
    const bike = (x, z, ry, col) => { const c = Math.cos(ry), s = Math.sin(ry), p = (u, y, v = 0) => [x + c * u + s * v, y, z - s * u + c * v], K = 1.0; for (const u of [-2.2, 2.2]) { const q = p(u * K, 1.5); B.torus('cloth', ...q, 1.38, 0.13, 0x17181a, { ry, seg: 24 }); B.torus('metal', ...q, 1.24, 0.05, 0xb3b9bd, { ry, seg: 24, seg2: 4, ...STEEL }); if (Q > 1) for (let i = 0; i < 7; i++) { const a = i * 0.449; B.bar('metal', p(u + Math.cos(a) * 1.22, 1.5 + Math.sin(a) * 1.22), p(u - Math.cos(a) * 1.22, 1.5 - Math.sin(a) * 1.22), 0.014, 0xb3b9bd, { seg: 3 }); } } const T = (a, b, r = 0.1, cc = col) => B.bar('metal', p(...a), p(...b), r, cc, { rough: 0.3 }); T([-0.5, 1.45], [-0.95, 3.9]); T([-0.5, 1.45], [1.6, 3.5]); T([-0.85, 3.5], [1.55, 3.8]); T([-2.2, 1.5], [-0.5, 1.45], 0.07); T([-2.2, 1.5], [-0.85, 3.4], 0.07); T([2.2, 1.5], [1.5, 4.2], 0.09); T([1.5, 4.2, -0.9], [1.5, 4.2, 0.9], 0.06, 0x222426); B.b('cloth', ...p(-1.0, 4.05), 1.1, 0.2, 0.5, 0x1c1d1f, { ry }); };
    for (let i = 0; i < 5; i++) { const x = 313 + i * 3.1; B.torus('metal', x, 0, -76, 1.9, 0.11, 0x9aa1a6, { ry: E, arc: PI, ...STEEL }); if (i !== 2) bike(x + 0.55, -76.2, E, [0xb5322c, 0xd9a92e, 0, 0x2f62a8, 0xd8d6cf][i]); }
    // dětské kresby křídou a skákací panák před vchodem
    B.flat('hop', 258.5, -79, 4.2, 13.4, -0.35, 0.08, { rough: 0.98 }); B.flat('chalk', 288, -71, 8, 8, 0.5, 0.08, { rough: 0.98 }); manhole(230, -84, 1.7); manhole(300, -58, 1.7); drain(272, -74.6);
    B.done();
    // posuvné dveře: dvě křídla, která rozjíždí animace v cíli
    return [269.1, 274.9].map((x, i) => {
      const g = new THREE.Group(), s = i ? -1 : 1; g.position.set(x, 4.9, -83.8); L.raw(g); const a = -2.8, b = 2.8;
      B.box('metal', a, -4.8, -0.13, a + 0.34, 4.9, 0.13, FR); B.box('metal', b - 0.34, -4.8, -0.13, b, 4.9, 0.13, FR); B.box('metal', a, 4.5, -0.13, b, 4.9, 0.13, FR); B.box('metal', a, -4.8, -0.13, b, -3.7, 0.13, FR); B.box('glass', a + 0.3, -3.7, -0.03, b - 0.3, 4.5, 0.03, 0xcfe4ea); B.sign('dots', 0, 0.6, 0.05, 5.0, 0.5, S, { rough: 0.5 }); B.sign('d' + (i ? 2 : 4), s * -0.9, 2.5, 0.045, 1.7, 1.7, S);
      B.cyl('metal', s * 2.3, -1.6, 0.32, 0.09, 0.09, 3.6, 0xc3c8cb, { ...STEEL, seg: 12 }); for (const y of [-1.2, 1.6]) B.cyl('metal', s * 2.3, y, 0.2, 0.05, 0.05, 0.26, 0xc3c8cb, { rx: E, mid: true, ...STEEL, seg: 8 }); B.done((m) => g.add(m)); return g;
    });
  };

  // ---------- výlohy nákupního centra přes silnici
  park.shops = () => { for (let i = 0; i < 8; i++) { const z = -210 + 41 * (i + 0.5); if (z > 118) break; B.sign(i % 2 ? 'shopB' : 'shopA', -63.84, 4.6, z, 40.6, 8.6, E, { em: 0.1, rough: 0.1 }); B.box('metal', -64, 9.0, z - 20, -60.6, 9.35, z + 20, 0x3c4146); B.box('stone', -64, 0, z - 20.5, -63.5, 0.5, z + 20.5, 0x66635e); } B.done(L.raw, false); };

  // ---------- kvítka v trávě kolem cest
  park.flowers = (ok) => {
    const n = [0, 220, 700, 3200][Q]; if (!n) return; let sd = 57; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const kinds = [[0xf2f0ea, 0xe2b32c, 8, 0.2], [0xe8b820, 0xd29a14, 12, 0.24], [0xb76aa8, 0xa85a98, 9, 0.17]].map(([pet, mid, k, r0]) => { const P = [], C = [], r = r0 * 0.62, c = new THREE.Color(), tri = (a, b, d, col) => { P.push(...a, ...b, ...d); c.set(col); for (let i = 0; i < 3; i++) C.push(c.r, c.g, c.b); }; for (let i = 0; i < k; i++) { const a = (i / k) * 6.283, w = 2.4 / k; tri([0, 0.72, 0], [Math.cos(a + w) * r, 0.76, Math.sin(a + w) * r], [Math.cos(a - w) * r, 0.76, Math.sin(a - w) * r], pet); } for (let i = 0; i < 5; i++) { const a = i * 1.2566; tri([0, 0.79, 0], [Math.cos(a + 1.2566) * r * 0.36, 0.75, Math.sin(a + 1.2566) * r * 0.36], [Math.cos(a) * r * 0.36, 0.75, Math.sin(a) * r * 0.36], mid); } tri([-0.02, 0, 0], [0.02, 0, 0], [0, 0.74, 0], 0x4a6b2a); tri([0, 0, -0.02], [0, 0, 0.02], [0, 0.74, 0], 0x4a6b2a); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return g; });
    const list = [[], [], []]; for (let t = 0; t < n * 6 && list[0].length + list[1].length + list[2].length < n; t++) { const x = -10 + rnd() * 280, z = -8 + rnd() * 194, kd = Math.floor(rnd() * 3); if (!ok(x, z)) continue; for (let i = 0, m = 3 + Math.floor(rnd() * 7); i < m; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 3.2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (!ok(px, pz)) continue; const s = 0.7 + rnd() * 0.5; list[kd].push(M.compose(new V3(px, 0, pz), q.setFromEuler(e.set((rnd() - 0.5) * 0.5, rnd() * 6.283, (rnd() - 0.5) * 0.5)), new V3(s, s, s)).clone()); } }
    list.forEach((l, i) => { if (!l.length) return; const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }); m.userData.hdInfo = { park: 1 }; const im = new THREE.InstancedMesh(kinds[i], m, l.length); l.forEach((x, k) => im.setMatrixAt(k, x)); im.userData.hdSkip = true; im.receiveShadow = true; im.computeBoundingSphere(); L.raw(im); });
  };
  return park;
}
