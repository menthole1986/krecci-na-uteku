// Rodina ve verzi HD: Natálka, Terezka, táta, teta Deny, babička Marika, dědeček Marian, k tomu klec a pes.
// Těla jsou z knihovny postav, oblečení a vlasy se přebarví až při načtení; dlouhé a kudrnaté vlasy jsou vlastní.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Person, actor, variant, BONE as B, UP_BODY, X, Y, FWD } from './hdpeople.js';

const V3 = THREE.Vector3, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (v) => { const u = clamp(v); return u * u * (3 - 2 * u); };

// ---------- přebarvení textury: oblasti jsou v podílech obrázku, test vybere body a zbyde jim kresba látky
function paint(rules) {
  return (g, w, h) => {
    const im = g.getImageData(0, 0, w, h), d = im.data;
    for (const [x0, y0, x1, y1, color, ref, test, sat = 1] of rules) {
      const C = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
      for (let y = Math.floor(y0 * h); y < y1 * h; y++) for (let x = Math.floor(x0 * w); x < x1 * w; x++) {
        const i = (y * w + x) * 4, r = d[i], q = d[i + 1], b = d[i + 2], k = test ? test(r, q, b, x / w, y / h) : 1; if (k <= 0) continue;
        const l = Math.pow(Math.max(r, q, b) / ref, sat); for (let c = 0; c < 3; c++) d[i + c] = d[i + c] * (1 - k) + Math.min(255, C[c] * l) * k;
      }
    }
    g.putImageData(im, 0, 0);
  };
}
const H0 = 2 / 3;                                            // hlava je v pravé třetině nahoře
const face = (u, v) => { const x = (u - H0) * 3, y = v * 2; return x > 0.36 && x < 0.64 && y > 0.22 && y < 0.45; };
const brow = (u, v) => clamp((((u - H0) * 3 - 0.5) / 0.165) ** 2 + ((v * 2 - 0.3) / 0.2) ** 2 - 1, 0, 0.35) / 0.35;
const blond = (r, g, b, u, v) => brow(u, v) * (face(u, v) || v > 0.3 ? 0 : clamp((0.27 - (r - g) / Math.max(r, 1)) / 0.05) * (r + g + b > 20 ? 1 : 0));
const dark = (r, g, b, u, v) => (v > 0.26 || r + g + b < 12 ? 0 : clamp((330 - r - g - b) / 110) * (face(u, v) ? (v < 0.128 ? 0.7 : 0) : 1));
const pink = (r, g, b) => clamp((r - g * 1.35) / 30), any = (r, g, b) => (r + g + b > 14 ? 1 : 0), magenta = (r, g, b) => (r > g * 2 && b > g * 1.6 ? 1 : 0), light = (r, g, b) => (r + g + b > 60 && Math.max(r, g, b) - Math.min(r, g, b) < 40 ? 1 : 0);
const kid = (top, sleeve, jeans) => [
  [0.215, 0.02, 0.45, 0.88, top, 186, magenta], [0, 0.28, 0.215, 0.52, sleeve, 215, light], [0.445, 0.28, H0, 0.52, sleeve, 215, light], [0.215, 0.02, 0.45, 0.07, sleeve, 215, light], [0.215, 0.7, 0.45, 0.79, sleeve, 215, light],
  ...(jeans ? [[0, 0.6, 0.215, 1, jeans, 205, any], [0.445, 0.6, H0, 1, jeans, 205, any]] : [])];
const noTail = (u, v) => { const x = (u - H0) * 1536, y = v * 1024; return x > 270 && y > 317 && y > 406 - 0.55 * (x - 256); };   // culíky pryč, vlasy se staví zvlášť

// táta: oholená hlava, krátký hnědý plnovous a šedozelené tričko; vše se domaluje do textury při načtení
const noHair = (u, v) => u > H0 && v > 0.5;
const red = (r, g) => (r > 14 ? clamp((r / Math.max(g, 1) - 1.75) / 0.3) : 0), tee = paint([[0.46, 0.722, H0, 0.86, 0xd8a283, 196, red, 0.18], [0, 0, H0, 1, 0x93b3b0, 200, red]]);
// kde je na textuře hlavy temeno: 1 temeno, 0 obličej, uši a krk (souřadnice 512 × 512)
const soft = (v, a, b) => ease((v - a) / (b - a));
function scalp(x, y) {
  const m = Math.min(x, 512 - x), f = 1 - soft(((x - 256) / 90) ** 2 + ((y - 152) / 80) ** 2, 0.82, 1.08), ear = 1 - soft(((m - 126) / 25) ** 2 + ((y - 186) / 33) ** 2, 0.85, 1.15);
  return 1 - Math.max(f, ear, soft(m, 138, 150) * soft(y, 158, 176), soft(m - (112 - (y - 215) * 0.95), 0, 16) * soft(y, 206, 218));
}
// jemnější hlava: trojúhelníky se rozdělí (curve je zaoblí podle normál), body posune move a normály se srovnají
function remodel(g, levels, curve, head, move, keepN = true) {
  const A = g.attributes, P = [...A.position.array], U = [...A.uv.array], SI = [...A.skinIndex.array], SW = [...A.skinWeight.array], NM = [...A.normal.array].map((v) => v / 127); let ix = [...g.index.array];
  for (let l = 0; l < levels; l++) {
    const mids = new Map(), out = [];
    const mid = (a, b) => { const k = a < b ? `${a}_${b}` : `${b}_${a}`; if (mids.has(k)) return mids.get(k); const i = P.length / 3, w = {}, D = [0, 1, 2].map((c) => P[b * 3 + c] - P[a * 3 + c]), na = D[0] * NM[a * 3] + D[1] * NM[a * 3 + 1] + D[2] * NM[a * 3 + 2], nb = D[0] * NM[b * 3] + D[1] * NM[b * 3 + 1] + D[2] * NM[b * 3 + 2];
      for (let c = 0; c < 3; c++) { P.push((P[a * 3 + c] + P[b * 3 + c]) / 2 + (curve * (nb * NM[b * 3 + c] - na * NM[a * 3 + c])) / 8); NM.push((NM[a * 3 + c] + NM[b * 3 + c]) / 2); } for (let c = 0; c < 2; c++) U.push((U[a * 2 + c] + U[b * 2 + c]) / 2);
      for (const v of [a, b]) for (let c = 0; c < 4; c++) w[SI[v * 4 + c]] = (w[SI[v * 4 + c]] || 0) + SW[v * 4 + c] / 2; const t = Object.entries(w).sort((p, q) => q[1] - p[1]).slice(0, 4); while (t.length < 4) t.push([0, 0]); for (const [b1, v] of t) { SI.push(+b1); SW.push(Math.round(v)); } mids.set(k, i); return i; };
    for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]]; if (![a, b, c].every((q) => head(U[q * 2], U[q * 2 + 1]))) { out.push(a, b, c); continue; } const x = mid(a, b), y = mid(b, c), z = mid(c, a); out.push(a, x, z, x, b, y, z, y, c, x, y, z); }
    ix = out;
  }
  const n = P.length / 3, touched = new Uint8Array(n), v = new V3(), P0 = [...P];
  for (let i = 0; i < n; i++) { if (!head(U[i * 2], U[i * 2 + 1])) continue; v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); if (move(v, (U[i * 2] - H0) * 1536, U[i * 2 + 1] * 1024)) { touched[i] = 1; v.toArray(P, i * 3); } }
  // hladké stínování: k původní normále se přičte jen to, o kolik se plocha posunem pootočila
  const key = (i) => `${Math.round(P0[i * 3] * 2e4)}_${Math.round(P0[i * 3 + 1] * 2e4)}_${Math.round(P0[i * 3 + 2] * 2e4)}`, e1 = new V3(), e2 = new V3(), at = (Q, i, o) => o.set(Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]);
  const normals = (Q) => { const acc = new Map(), o = new V3(); for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (!t.some((q) => touched[q])) continue; at(Q, t[0], o); at(Q, t[1], e1).sub(o); at(Q, t[2], e2).sub(o); e1.cross(e2); for (const q of t) { const k = key(q); if (!acc.has(k)) acc.set(k, new V3()); acc.get(k).add(e1); } } for (const a of acc.values()) a.normalize(); return acc; };
  const now = normals(P), was = keepN ? normals(P0) : null;
  for (let i = 0; i < n; i++) if (touched[i]) { const k = key(i), a = now.get(k); if (a) { v.copy(a); if (was) v.sub(was.get(k)).add(e1.set(NM[i * 3], NM[i * 3 + 1], NM[i * 3 + 2]).normalize()); if (was && P[i * 3 + 2] > 0.01) { const q = soft(P[i * 3 + 2], 0.01, 0.045); v.normalize(); v.y += 0.34 * q * (1 - Math.max(0, v.y)); v.z += 0.2 * q; } v.normalize().toArray(NM, i * 3); } }   // obličej holek chytá víc světla zepředu
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NM, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(SW, 4, true));
  g.setIndex(ix); g.clearGroups(); g.addGroup(0, ix.length, 0);
}
// táta: model má pod kadeřemi nafouklou a hranatou hlavu, temeno se srovná do hladké lebky
const C0 = new V3(0, 0.928, 0.018);
const skull = (g) => remodel(g, 1, 0, (u, v) => u > H0 && v < 0.36, (p, x, y) => { const k = scalp(x, y); if (k <= 0) return false; const v = p.clone().sub(C0), q = 1 / Math.hypot(v.x / 0.0495, v.y / (v.y > 0 ? 0.064 : 0.088), v.z / 0.0585); p.lerp(v.multiplyScalar(q).add(C0), k); return true; }, false);

// holky: velké oči, malý nosík, kulaté tváře a úsměv; hodnoty f má každá trochu jiné
const BIG = 1.13, EYE = [0.0172, 0.9245], bell = (x, y, sx, sy) => Math.exp(-((x / sx) ** 2) - (y / sy) ** 2);
const girlShape = (f) => (g) => remodel(g, 2, 0.75, (u, v) => u > H0 && v < 0.5, (p, tx, ty) => {
  if (p.y < 0.845) return false; const grow = 1 + (BIG - 1) * soft(p.y, 0.848, 0.876); if (p.z < -0.005) { p.set(p.x * grow, HEAD.y + (p.y - HEAD.y) * grow, p.z * grow); return true; } const sg = p.x < 0 ? -1 : 1, front = soft(p.z, 0, 0.03); let x = Math.abs(p.x), y = p.y, z = p.z; const inner = ty > 300;
  const e = bell(x - EYE[0], y - EYE[1], 0.0135, 0.0125) * soft(x, 0.001, 0.009); x += (x - EYE[0]) * f.eye * e + f.apart * e; y += (y - EYE[1]) * (f.eye + 0.34) * e;
  const n = bell(p.x, p.y - 0.907, 0.016, 0.017); if (!inner) { z -= (z - 0.064) * f.nose * n; x *= 1 - 0.24 * n; y += 0.0015 * n; }
  const m = bell(Math.abs(p.x) - 0.0155, p.y - 0.8886, 0.0075, 0.008); y += f.smile * m; x += f.smile * 0.55 * m; z -= 0.0012 * m; const lip = bell(p.x, p.y - 0.8885, 0.013, 0.006); y += (p.y - 0.8888) * 0.1 * lip;
  if (!inner) { const c = bell(Math.abs(p.x) - 0.031, p.y - 0.901, 0.014, 0.014); x += f.cheek * 0.55 * c; z += f.cheek * c; const j = soft(0.893 - p.y, 0, 0.022) * front; x *= 1 - f.jaw * j; y += f.chin * soft(0.885 - p.y, 0, 0.02) * front; }
  p.set(sg * x * grow, HEAD.y + (y - HEAD.y) * grow, z * grow); return true;
});
function girlPaint(f, clothes) {
  const wear = paint(clothes);
  return (g, w, h) => {
    wear(g, w, h); const all = g.getImageData(0, 0, w, h), d = all.data, X0 = Math.round(w * H0), k = w / 3 / 512, S = f.skin, REF = [214, 163, 130], hair = f.hairTex; let sd = 23; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4, r = d[o], q = d[o + 1], b = d[o + 2];
      if (i < X0) { if (r > 90 && r > q * 1.12 && q > b * 1.06 && r < q * 1.75) for (let c = 0; c < 3; c++) d[o + c] = Math.min(255, (d[o + c] / REF[c]) * S[c]); continue; }       // ruce
      const x = (i - X0) / k, y = j / k, m = Math.min(x, 512 - x), cx = 256 - m; if (y > 400 - Math.max(0, cx - 60) * 0.55 || r + q + b < 14 || (y > 312 && m < 180 && y > 300 + m * 0.5)) continue;
      const hr = y < 232 ? scalp(x, y) : soft(138 - m, 0, 30) * (1 - soft(y, 205, 240)), feat = Math.max(bell(cx - 33, y - 146, 25, 11), bell(cx, y - 180, 24, 15), bell(cx, y - 208, 34, 12), bell(m - 126, y - 186, 27, 34)), keep = Math.max(feat, 0.35 * soft(y, 236, 262));
      const L = Math.max(r, q, b) / 190, hole = bell(cx - 7, y - 181, 6, 5);
      for (let c = 0; c < 3; c++) { const t = Math.min(1.12, d[o + c] / REF[c]), soften = t + (1 - t) * (0.4 + 0.45 * hole), sk = S[c] * (1 - keep + keep * soften); d[o + c] = Math.min(255, sk * (1 - hr) + hair[c] * (0.55 + 0.45 * L) * hr); }
    }
    g.putImageData(all, 0, 0); g.save(); g.translate(X0, 0); g.scale(k, k); g.lineCap = g.lineJoin = 'round';
    const both = (fn) => { for (const s of [1, -1]) { g.save(); g.translate(256, 0); g.scale(s, 1); fn(s); g.restore(); } };
    const glow = (x, y, rx, ry, col, a) => { g.save(); g.translate(x, y); g.scale(rx, ry); const G = g.createRadialGradient(0, 0, 0, 0, 0, 1); G.addColorStop(0, `rgba(${col},${a})`); G.addColorStop(0.5, `rgba(${col},${a * 0.55})`); G.addColorStop(1, `rgba(${col},0)`); g.fillStyle = G; g.fillRect(-1, -1, 2, 2); g.restore(); };
    both(() => {
      glow(52, 184, 34, 24, f.blush, 0.42); glow(33, 138, 24, 10, f.lid, 0.28);                                                     // tváře a víčka
      g.strokeStyle = `rgba(${f.lash},0.95)`; g.lineWidth = 2.3; g.beginPath(); g.moveTo(14, 146); g.quadraticCurveTo(21, 140, 31, 138.3); g.quadraticCurveTo(43, 137.5, 51, 146); g.stroke();       // horní řasy
      g.lineWidth = 1.1; for (const [x, y, a, b] of [[43, 140, 45.5, 136.8], [47, 142.5, 50.8, 139.4], [50.5, 145.5, 54.8, 143]]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(a - 1, y - 1, a, b); g.stroke(); }
      g.strokeStyle = `rgba(${f.lash},0.28)`; g.lineWidth = 0.9; g.beginPath(); g.moveTo(22, 151.5); g.quadraticCurveTo(36, 155, 49, 149.5); g.stroke();
      for (let i = 0; i < 90; i++) { const t = rnd(), x = 15 + t * 39, y = 126 - Math.sin(Math.min(1, t * 1.25) * 1.9) * 7.5 + t * 3 + (rnd() - 0.5) * 3.4 * (1 - t * 0.6); g.strokeStyle = `rgba(${f.brow},${0.42 + rnd() * 0.3})`; g.lineWidth = 1.15; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y - 1.6 + t * 2.6); g.stroke(); }
    });
    for (let i = 0; i < 2600; i++) { // pramínky u kraje vlasů, aby pod účesem nebyla hladká čepice
      const x = rnd() * 512, y = rnd() * 235, q = y < 232 ? scalp(x, y) : 0; if (q < 0.3) continue; const a = Math.atan2(y - 175, x - 256), l = 9 + rnd() * 14, v = 0.6 + rnd() * 0.75, c = hair.map((t) => Math.min(255, Math.round(t * v)));
      g.strokeStyle = `rgba(${c},${0.35 + rnd() * 0.3})`; g.lineWidth = 0.7 + rnd() * 0.8; g.beginPath(); g.moveTo(x - Math.cos(a) * 5, y - Math.sin(a) * 5); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l + (x < 256 ? -3 : 3), y + Math.sin(a) * l + 2); g.stroke(); }
    // rty: měkká růžová, světlo na spodním rtu a linka úsměvu
    g.fillStyle = `rgba(${f.lips},0.6)`; g.beginPath(); g.moveTo(231, 208); g.quadraticCurveTo(243, 202.5, 251, 201); g.quadraticCurveTo(256, 203, 261, 201); g.quadraticCurveTo(269, 202.5, 281, 208); g.quadraticCurveTo(270, 217, 256, 217.5); g.quadraticCurveTo(242, 217, 231, 208); g.fill(); glow(256, 213.5, 13, 3, '255,235,232', 0.45);
    g.strokeStyle = `rgba(${f.line},0.8)`; g.lineWidth = 1.3; g.beginPath(); g.moveTo(229, 206.8); g.quadraticCurveTo(243, 209, 256, 208.6); g.quadraticCurveTo(269, 209, 283, 206.8); g.stroke();
    // oko: bělmo, velká duhovka s paprsky, zornička a dvě jiskry
    const ex = 134, ey = 478; g.fillStyle = '#fbf8f6'; g.beginPath(); g.ellipse(ex, ey, 33, 27, 0, 0, 7); g.fill(); glow(ex, ey - 15, 34, 12, '120,90,90', 0.35);
    const R0 = f.iris, G = g.createRadialGradient(ex, ey + 3, 2, ex, ey, R0); G.addColorStop(0, f.eyeIn); G.addColorStop(0.72, f.eyeMid); G.addColorStop(1, f.eyeOut); g.fillStyle = G; g.beginPath(); g.arc(ex, ey, R0, 0, 7); g.fill();
    for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, r0 = R0 * 0.45, r1 = R0 * (0.7 + rnd() * 0.22); g.strokeStyle = `rgba(255,245,215,${0.1 + rnd() * 0.2})`; g.lineWidth = 0.5; g.beginPath(); g.moveTo(ex + Math.cos(a) * r0, ey + Math.sin(a) * r0); g.lineTo(ex + Math.cos(a) * r1, ey + Math.sin(a) * r1); g.stroke(); }
    g.fillStyle = '#0d0907'; g.beginPath(); g.arc(ex, ey, R0 * 0.47, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex - R0 * 0.28, ey - R0 * 0.36, R0 * 0.24, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(ex + R0 * 0.34, ey + R0 * 0.38, R0 * 0.12, 0, 7); g.fill();
    g.restore();
  };
}
const GIRL = {
  natalka: { eye: 0.6, apart: 0.0006, nose: 0.2, smile: 0.0036, cheek: 0.0022, jaw: 0.1, chin: 0.001, skin: [232, 174, 149], hairTex: [176, 84, 42], blush: '226,98,86', lid: '214,140,120', lash: '58,32,24', brow: '150,78,44', lips: '212,92,90', line: '150,58,58', iris: 12.6, eyeIn: '#9fc08a', eyeMid: '#5f8f6a', eyeOut: '#2c4a38' },
  terezka: { eye: 0.68, apart: 0.0008, nose: 0.3, smile: 0.0042, cheek: 0.0042, jaw: 0.05, chin: 0.003, skin: [226, 164, 135], hairTex: [66, 40, 28], blush: '208,84,72', lid: '196,122,100', lash: '36,20,16', brow: '74,46,34', lips: '196,80,78', line: '140,52,54', iris: 13.4, eyeIn: '#a8703e', eyeMid: '#6f4324', eyeOut: '#341c10' },
};
function dadPaint(g, w, h) {
  tee(g, w, h); const X0 = w * H0, k = w / 3 / 512, N = Math.round(w / 3), im = g.getImageData(X0, 0, N, N), d = im.data;
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  // hustota vousů v souřadnicích hlavy 512 × 512: strniště na tvářích, knír, plná brada
  const beard = (x, y) => {
    const m = Math.min(x, 512 - x), cx = 256 - m, edge = cx > 38 ? 226 - (cx - 38) * 0.42 : 226 - (38 - cx) * 0.1, low = 268 - (cx / 120) ** 2 * 26;
    const jaw = soft(y, edge - 7, edge + 7) * (1 - soft(y, low - 6, low + 14)) * (1 - soft(cx, 92, 106)) * (0.66 + 0.34 * (1 - soft(cx, 26, 60)));
    const side = soft(cx, 78, 86) * (1 - soft(cx, 98, 106)) * soft(y, 150, 176) * (1 - soft(y, 216, 236)) * 0.62;
    const lip = 187 + cx * 0.2, mus = soft(y, lip - 3, lip + 3) * (1 - soft(y, 197 + cx * 0.17, 201 + cx * 0.17)) * (1 - soft(cx, 33, 41)) * 0.85, link = soft(cx, 27, 31) * (1 - soft(cx, 38, 46)) * soft(y, 194, 200) * (1 - soft(y, 228, 236)) * 0.85;
    const mouth = (1 - soft(((cx) / 27) ** 2 + ((y - 209) / 11) ** 2, 0.85, 1.2)), patch = (1 - soft(cx, 5, 9)) * soft(y, 219, 222) * (1 - soft(y, 232, 238)); return Math.max(Math.max(jaw, side, mus, link) * (1 - mouth), patch * 0.8);
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i / k, y = j / k, m = Math.min(x, 512 - x), o = (j * N + i) * 4; if (y > 372 || (m < 74 && x < 256 && y > 292 + Math.max(0, m - 38) * 0.75)) continue;
    const bald = scalp(x, y), cord = m > 66 ? soft(y, 303, 312) : 0, n = (rnd() - 0.5) * 7, sh = 1 - 0.06 * bald * soft(y, 60, 130), S = [212, 160, 134], q = Math.max(bald, cord);
    for (let c = 0; c < 3; c++) d[o + c] = d[o + c] * (1 - q) + (S[c] * sh * (cord > bald ? 0.93 : 1) + n) * q;
    if (y < 300) { d[o + 1] *= 0.965; d[o + 2] *= 0.95; }
    const b = beard(x, y) * 0.62; if (b > 0) { const B0 = [104, 74, 54]; for (let c = 0; c < 3; c++) d[o + c] = d[o + c] * (1 - b) + (B0[c] + n * 1.5) * b; }
  }
  g.putImageData(im, X0, 0);
  g.save(); g.translate(X0, 0); g.scale(k, k); g.lineCap = 'round';                     // jednotlivé vousy
  for (let i = 0; i < 9000; i++) { const x = 140 + rnd() * 232, y = 150 + rnd() * 132, b = beard(x, y); if (rnd() > b) continue; const t = rnd(), a = (x - 256) / 150 + (rnd() - 0.5) * 0.7, l = 2 + rnd() * 3.2; g.strokeStyle = t < 0.62 ? `rgba(62,42,30,${0.3 + rnd() * 0.35})` : `rgba(158,116,82,${0.25 + rnd() * 0.3})`; g.lineWidth = 0.5 + rnd() * 0.45; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l, y + Math.cos(a) * l); g.stroke(); }
  for (let i = 0; i < 420; i++) { const s = i % 2 ? 1 : -1, t = rnd(), x = 256 + s * (15 + t * 42), y = 128 - Math.sin(t * 2.4) * 4.5 + (rnd() - 0.5) * 5; g.strokeStyle = `rgba(66,44,32,${0.2 + rnd() * 0.25})`; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 4, y - 1.2 + t * 2.4); g.stroke(); }
  g.restore();
}

const LOOK = {
  natalka: { base: 'Female_Child_01', h: 8.4, shape: girlShape(GIRL.natalka), paint: girlPaint(GIRL.natalka, kid(0xc9a8ef, 0xdccdf2, 0)), drop: noTail, hair: 'long', glasses: 0x2d2430, bag: 0xe8923a },
  terezka: { base: 'Female_Child_01', h: 6.8, shape: girlShape(GIRL.terezka), paint: girlPaint(GIRL.terezka, kid(0xf0bd2c, 0xf5d977, 0x41618a)), drop: noTail, hair: 'curly', glasses: 0xc92f68, bag: 0xd6547f },
  dad: { base: 'Male_Adult_06', h: 11.6, paint: dadPaint, drop: noHair, shape: skull, chain: true },
  deny: { base: 'Female_Adult_01', h: 10.8, paint: paint([[0, 0, H0, 1, 0xc9252f, 205, (r, g, b, u, v) => (r > g * 1.45 && b > g * 1.05 ? 1 : 0)], [0, 0.55, 0.22, 1, 0x24242a, 120, any], [0.44, 0.55, H0, 1, 0x24242a, 120, any]]) },
  marika: { base: 'Female_Adult_04', h: 10, paint: paint([[0.2, 0, 0.46, 1, 0x9c5a92, 88, (r, g) => (r < 180 ? clamp((r / Math.max(g, 1) - 1.08) * 8) : 0)], [0, 0.29, H0, 0.53, 0x9c5a92, 88, (r, g) => (r < 180 ? clamp((r / Math.max(g, 1) - 1.08) * 8) : 0)], [0, 0.55, 0.21, 0.92, 0x5a5a66, 125, any], [0.46, 0.55, H0, 0.92, 0x5a5a66, 125, any], [H0, 0, 1, 0.3, 0xc4c0bb, 205, blond], [H0 + 0.21, 0.32, 1, 0.5, 0xc4c0bb, 205, any], [H0, 0.5, 1, 1, 0xc4c0bb, 205, any]]) },
  marian: { base: 'Male_Adult_14', h: 11, paint: paint([[0.2, 0.15, 0.46, 0.84, 0x7d9a5b, 140, light], [0, 0.42, 0.2, 0.82, 0x7d9a5b, 140, light], [0.46, 0.42, H0, 0.82, 0x7d9a5b, 140, light], [H0, 0, 1, 0.26, 0xb9b5b0, 74, dark, 0.45]]), mustache: true },
};
for (const [n, l] of Object.entries(LOOK)) variant(n, l);

// ---------- vlasy: prameny z proužků, tvar je v prostoru postavy vysoké 1, počátek v kosti hlavy
const HEAD = new V3(0, 0.87246, 0.00114), C = new V3(0, 0.06, -0.008), R = new V3(0.0585, 0.069, 0.07);
let strands = null;
function strandTex() {
  if (strands) return strands; const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 210; i++) { const x = 6 + rnd() * 116, v = 105 + rnd() * 150, end = 256 - rnd() * rnd() * 90; g.strokeStyle = `rgba(${v},${v},${v},1)`; g.lineWidth = 0.8 + rnd() * 1.5; g.beginPath(); g.moveTo(x, -2); g.bezierCurveTo(x + (rnd() - 0.5) * 10, 90, x + (rnd() - 0.5) * 12, 170, x + (rnd() - 0.5) * 16, end); g.stroke(); }
  strands = new THREE.CanvasTexture(c); strands.colorSpace = THREE.SRGBColorSpace; strands.anisotropy = 4; strands.userData.kind = 'steel'; return strands;
}
// proužek podél bodů pts; side dává směr šířky, normála míří ven z hlavy
function ribbon(out, pts, width, sideOf, u0 = 0, u1 = 1) {
  const base = out.p.length / 3, n = pts.length, t = new V3(), s = new V3(), o = new V3();
  pts.forEach((p, i) => { t.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); sideOf(p, i / (n - 1), o); s.crossVectors(t, o).normalize(); o.crossVectors(s, t).normalize(); const w = width * (i === 0 ? 0.55 : 1 - 0.35 * (i / (n - 1)) ** 2);
    for (const k of [-0.5, 0.5]) { out.p.push(p.x + s.x * w * k, p.y + s.y * w * k, p.z + s.z * w * k); out.n.push(o.x, o.y, o.z); out.u.push(k < 0 ? u0 : u1, 1 - i / (n - 1)); } if (i) { const a = base + i * 2; out.i.push(a - 2, a - 1, a, a - 1, a + 1, a); } });
}
const onSkull = (th, ph, k, v = new V3()) => v.set(C.x + Math.sin(th) * Math.cos(ph) * R.x * k, C.y + Math.sin(ph) * R.y * k, C.z + Math.cos(th) * Math.cos(ph) * R.z * k);
function geo(out) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(out.u, 2)); g.setIndex(out.i); return g; }
function longHair() {
  const out = { p: [], n: [], u: [], i: [] }; let s = 91; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, dir = (p, t, o) => o.set(p.x - C.x, Math.max(0, p.y - C.y) * 0.8, p.z - C.z).normalize();
  for (let layer = 0; layer < 3; layer++) for (const side of [-1, 1]) for (let i = 0; i < 17; i++) {
    const f = (i + rnd() * 0.6) / 17, th0 = 0.42 + f * 2.75, k = 1.05 + layer * 0.03 + rnd() * 0.02, front = f < 0.1 && layer < 2, pts = [];
    for (let j = 0; j <= 7; j++) { const a = 1.5 - (j / 7) * 1.62, th = th0 + (1 - Math.sin(Math.max(0, a))) * (f < 0.35 ? 0.95 * (1 - f / 0.35) : 0); pts.push(onSkull(side * th, a, k)); }
    const e = pts[7].clone(), len = 0.2 + rnd() * 0.05, zT = front ? 0.052 + rnd() * 0.01 : Math.min(e.z, -0.058 - rnd() * 0.022), xT = front ? e.x * 1.02 : e.x * (0.86 + rnd() * 0.25);
    for (let j = 1; j <= 7; j++) { const q = j / 7, m = ease(q * (front ? 1.6 : 2.4)); pts.push(new V3(e.x + (xT - e.x) * m + Math.sin(q * 5 + i) * 0.002, e.y - q * len, e.z + (zT - e.z) * m)); }
    ribbon(out, pts, 0.027 + rnd() * 0.008, dir);
  }
  return geo(out);
}
function curlyHair() { // každá kudrlinka je stočená trubička
  const out = { p: [], n: [], u: [], i: [] }; let s = 37; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, N = 280, SEG = 30, SD = 4, t = new V3(), a1 = new V3(), a2 = new V3();
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) / N) * 1.36, th = i * 2.39996, front = Math.cos(th); if (y < 0.56 && front > 0.3) continue; if (y < 0.05 && front > -0.05) continue;
    const start = onSkull(th, Math.asin(y), 0.97), o = new V3().subVectors(start, C).normalize(), fr = front > 0.05 && y > 0.5, r = 0.0088 + rnd() * 0.004, len = fr ? 0.012 + rnd() * 0.012 : 0.042 + rnd() * 0.03 + Math.max(0, 0.55 - y) * 0.04, turns = fr ? 1.7 : 2.3 + rnd(), a0 = rnd() * 6, tr = 0.0034 + rnd() * 0.0012, pts = [];
    for (let j = 0; j < SEG; j++) { const q = j / (SEG - 1), a = a0 + q * turns * Math.PI * 2, c = start.clone().addScaledVector(o, 0.008 + Math.sin(q * 1.9) * (fr ? 0.018 : 0.027)); c.y -= q * q * len; const rr = r * (0.55 + 0.6 * Math.sin(Math.min(1, q * 1.6) * 1.57)); c.x += Math.cos(a) * rr; c.z += Math.sin(a) * rr; c.y += Math.sin(a + 0.8) * rr * 0.5; pts.push(c); }
    const base = out.p.length / 3, sh = rnd() * 0.5;
    pts.forEach((p, j) => { t.subVectors(pts[Math.min(SEG - 1, j + 1)], pts[Math.max(0, j - 1)]).normalize(); a1.crossVectors(t, Math.abs(t.y) > 0.9 ? X : Y).normalize(); a2.crossVectors(t, a1); const w = tr * (j === SEG - 1 ? 0.25 : 1); for (let k = 0; k < SD; k++) { const e = (k / SD) * Math.PI * 2, cx = Math.cos(e), cy = Math.sin(e), nx = a1.x * cx + a2.x * cy, ny = a1.y * cx + a2.y * cy, nz = a1.z * cx + a2.z * cy; out.p.push(p.x + nx * w, p.y + ny * w, p.z + nz * w); out.n.push(nx * 0.7 + o.x * 0.5, ny * 0.7 + o.y * 0.5, nz * 0.7 + o.z * 0.5); out.u.push(sh + k * 0.12, 0.95 - (j / SEG) * 0.4); } if (j) for (let k = 0; k < SD; k++) { const q = base + j * SD, m = (k + 1) % SD; out.i.push(q - SD + k, q + k, q - SD + m, q - SD + m, q + k, q + m); } });
  }
  return geo(out);
}
const hairGeo = {};
const std = (color, roughness = 0.6, metalness = 0, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o }); m.name = 'Skin'; m.defines.HD_SSS = 1; return m; };
const skip = (o) => { o.traverse((m) => { m.userData.hdSkip = true; if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };
const tube = (pts, r, seg = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), seg, r, 6);
function headGear(l) {
  const g = new THREE.Group();
  if (l.hair) { const G = hairGeo[l.hair] || (hairGeo[l.hair] = l.hair === 'long' ? longHair() : curlyHair()); g.add(new THREE.Mesh(G.clone(), std(l.hair === 'long' ? 0xd06c38 : 0x80523a, l.hair === 'long' ? 0.5 : 0.6, 0, l.hair === 'long' ? { map: strandTex(), alphaTest: 0.3, side: THREE.DoubleSide } : { side: THREE.DoubleSide }))); }
  if (l.glasses) { // kulaté brýle s nožičkami
    const parts = []; for (const s of [-1, 1]) parts.push(new THREE.TorusGeometry(0.0152, 0.001, 8, 36).translate(s * 0.0182, 0.0524, 0.0735), tube([[s * 0.0333, 0.0545, 0.0728], [s * 0.046, 0.0555, 0.056], [s * 0.0555, 0.053, 0.004]], 0.0009));
    parts.push(tube([[-0.0036, 0.055, 0.0738], [0, 0.0572, 0.0752], [0.0036, 0.055, 0.0738]], 0.001, 6)); g.add(new THREE.Mesh(mergeGeometries(parts), std(l.glasses, 0.25)));
    const gl = std(0xeaf4ff, 0.02, 0, { transparent: true, opacity: 0.05, depthWrite: false }); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.0148, 24), gl); m.position.set(s * 0.0182, 0.0524, 0.0736); g.add(m); }
  }
  if (l.mustache) { const p = []; for (const s of [-1, 1]) p.push(new THREE.CapsuleGeometry(0.0034, 0.015, 4, 8).rotateZ(Math.PI / 2 + s * 0.28).scale(1, 1, 0.9).translate(s * 0.0095, 0.0195, 0.0815)); g.add(new THREE.Mesh(mergeGeometries(p), std(0xc4c0ba, 0.95))); }
  if (l.hair) { const o = new THREE.Group(); g.scale.setScalar(BIG); o.add(g); return skip(o); }
  return skip(g);
}
function backpack(color) {
  const g = new THREE.Group(), a = std(color, 0.85), b = std(new THREE.Color(color).multiplyScalar(0.6), 0.85), dk = std(0x2a2a2e, 0.8), cap = (w, h, d, m, x, y, z) => { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), m), p = q.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const f = (v) => Math.sign(v) * Math.abs(v) ** 0.45; p.setXYZ(i, f(p.getX(i)) * w, f(p.getY(i)) * h, f(p.getZ(i)) * d); } q.geometry.computeVertexNormals(); q.position.set(x, y, z); g.add(q); return q; };
  cap(0.068, 0.098, 0.036, a, 0, -0.035, -0.112); cap(0.052, 0.042, 0.014, b, 0, -0.075, -0.15); cap(0.054, 0.008, 0.012, dk, 0, 0.006, -0.147);
  for (const s of [-1, 1]) g.add(new THREE.Mesh(tube([[s * 0.045, 0.05, -0.085], [s * 0.056, 0.083, -0.03], [s * 0.058, 0.045, 0.052], [s * 0.066, -0.04, 0.05], [s * 0.07, -0.1, -0.06]], 0.0065, 18), b));
  return skip(g);
}

// paže i s dlaní: dlaň a prsty se natočí podle předloktí, aby zvednutá ruka nevisela
const fq = new THREE.Quaternion(), fd = new THREE.Quaternion();
function limb(p, k, T, pole) {
  const f = B[k + 'Forearm'], h = B[k + 'Hand'], par = p.m.par, own = (i) => { while (i > 0) { if (i === h) return true; i = par[i]; } return false; };
  fq.copy(p.q[f]).invert(); p.arm(k, T, pole); fd.copy(p.q[f]).multiply(fq);
  for (let i = 1; i < p.q.length; i++) if (own(i)) { p.q[i].premultiply(fd); if (i !== h) p.p[i].copy(p.m.off[i]).applyQuaternion(p.q[par[i]]).add(p.p[par[i]]); }
}

// řetízek přes tričko s kulatým přívěskem, počátek je v horní kosti páteře
function chain() {
  const o = new V3(0, 0.722, -0.003), pts = [[0, 0.771, 0.0765], [0.012, 0.788, 0.063], [0.024, 0.808, 0.0475], [0.034, 0.824, 0.0325], [0.043, 0.836, 0.006], [0.033, 0.842, -0.024], [0, 0.843, -0.04]], all = [...pts, ...pts.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])].map((p) => new V3(...p).sub(o)), c = new THREE.CatmullRomCurve3(all, true), g = new THREE.Group(), m = std(0xb9bcc0, 0.3, 0.9), n = 150;
  const links = new THREE.InstancedMesh(new THREE.TorusGeometry(0.00125, 0.00042, 5, 8).scale(1.35, 1, 1), m, n), q = new THREE.Object3D(); q.up.set(0, 0, 1); for (let i = 0; i < n; i++) { const t = c.getTangentAt(i / n); q.position.copy(c.getPointAt(i / n)); q.quaternion.setFromUnitVectors(X, t); q.rotateX(i % 2 ? Math.PI / 2 : 0); q.updateMatrix(); links.setMatrixAt(i, q.matrix); } g.add(links);
  const med = new THREE.Group(), dk = std(0x6c6f74, 0.5, 0.8); med.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0074, 0.0074, 0.0012, 26).rotateX(Math.PI / 2), dk), new THREE.Mesh(new THREE.TorusGeometry(0.0074, 0.0009, 6, 28), m), new THREE.Mesh(new THREE.TorusGeometry(0.0052, 0.0004, 5, 24).translate(0, 0, 0.0007), m)); for (const [w, h] of [[0.0016, 0.0092], [0.0092, 0.0016]]) med.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.0022), m)); med.position.set(0, 0.7625, 0.0785).sub(o); med.rotation.x = -0.3; g.add(med); return skip(g);
}

// ---------- člen rodiny: scéna mu mění místo a natočení, chůze, mávání, dřep a nošení klece se dopočítají
export function relative(L, who, { bag = false, h } = {}) {
  const l = LOOK[who], p = new Person(who, { h: h || l.h }), s = { walk: 0, up: 0, wave: 0, crouch: 0, reach: null, carry: null, look: 0, lean: 0, h: h || l.h }; p.female = !/dad|marian/.test(who);
  p.gear = []; if (l.hair || l.glasses || l.mustache) p.gear.push([B.Head, headGear(l)]); if (l.chain) p.gear.push([B.Spine2, chain()]); if (bag) p.gear.push([B.Spine2, backpack(l.bag)]); for (const [, o] of p.gear) p.o.add(o);
  const hold = { x: 0, z: 0, v: 0, n: 0 }, T = new V3(), P = new V3(); L.raw(p.o); p.o.userData.fam = s; p.o.userData.person = p; let wt = 0;
  p.pose = (dt, t) => {
    if (!p.m) return; const o = p.o.position, d = Math.hypot(o.x - hold.x, o.z - hold.z); hold.x = o.x; hold.z = o.z; if (dt > 0) { const v = d / dt; hold.v += ((v > 60 ? 0 : v) - hold.v) * Math.min(1, dt * 9); }
    const fast = hold.v > p.speed(p.female ? 'f_walk_neutral' : 'm_walk_neutral') * 1.55, cl = fast ? (p.female ? 'f_run_neutral' : 'm_run_neutral') : p.female ? 'f_walk_neutral' : 'm_walk_neutral'; wt += dt * clamp(hold.v / p.speed(cl), 0.5, 1.7);
    s.walk += ((hold.v > 0.7 && !s.glide ? 1 : 0) - s.walk) * Math.min(1, dt * 8); p.clip(p.female ? 'f_idle_breathe_01' : 'm_idle_breathe_01', t); if (s.walk > 0.02) p.clip(cl, wt, s.walk);
    if (s.lean) p.turn(UP_BODY, X, s.lean); if (s.look) p.turn([B.Head], Y, s.look); if (s.nod) p.turn([B.Head], X, s.nod);
    const c = ease(s.crouch); if (c > 0) { const fL = [], keep = p.pel.y; for (const k of ['L', 'R']) { p.fk(); fL.push(p.p[B[k + 'Foot']].clone()); } p.pel.y = keep * (1 - c) + 0.2 * c; p.pel.z -= 0.05 * c; p.turn(UP_BODY, X, 0.42 * c); p.turn([B.Head], X, -0.1 * c); p.fk(); fL.forEach((f, i) => { const k = i ? 'R' : 'L', sg = i ? -1 : 1; p.leg(k, f.setX(f.x + sg * 0.02 * c), P.set(sg * 0.45 * c, 0, 1).normalize()); }); }
    if (!c) p.fk();
    if (s.carry) for (const [k, sg] of [['L', 1], ['R', -1]]) p.arm(k, T.set(sg * s.carry.x, s.carry.y + p.pel.y - p.m.rp[0].y, s.carry.z), P.set(sg * 0.8, -0.7, -0.5).normalize());
    else { const a = s.up || 0; if (a > 0.01) for (const [k, sg] of [['L', 1], ['R', -1]]) { const w = Math.sin(t * 9 + (sg > 0 ? 0 : 1)) * 0.02; T.copy(p.p[B[k + 'Hand']]).lerp(P.set(sg * (0.2 + w), 1.13 + w * 0.5, 0.05), ease(a)); limb(p, k, T, P.set(sg, -0.25, -0.25).normalize()); }
      if (s.wave > 0.01) { T.copy(p.p[B.RHand]).lerp(P.set(-0.17 + Math.sin(t * 8) * 0.035, 0.985, 0.09), ease(s.wave)); limb(p, 'R', T, P.set(-1, -0.6, -0.2).normalize()); }
      if (s.reach) for (const [k, sg] of [['L', 1], ['R', -1]]) { T.copy(p.p[B[k + 'Hand']]).lerp(P.set(sg * s.reach.x, s.reach.y, s.reach.z), ease(s.reach.k)); limb(p, k, T, P.set(sg * 0.8, -0.6, -0.3).normalize()); } }
    p.apply();
  };
  if (L.still) p.onload = () => p.pose(0, 1); else actor((dt, t) => p.pose(dt, t), null); return p.o;
}

// ---------- klec na cestu: vanička, drátky, piliny, kolečko, domeček, napáječka a křeček se srstí
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), wire = (a, b, r = 0.022) => { const A = new V3(...a), D = new V3(...b); return new THREE.CylinderGeometry(r, r, A.distanceTo(D), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, D.clone().sub(A).normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
function tray(w, h, d, t, wall) { const s = new THREE.Shape(), r = 0.3, rr = (q, W, D, R0) => { q.moveTo(-W + R0, -D); q.lineTo(W - R0, -D); q.quadraticCurveTo(W, -D, W, -D + R0); q.lineTo(W, D - R0); q.quadraticCurveTo(W, D, W - R0, D); q.lineTo(-W + R0, D); q.quadraticCurveTo(-W, D, -W, D - R0); q.lineTo(-W, -D + R0); q.quadraticCurveTo(-W, -D, -W + R0, -D); }; rr(s, w / 2, d / 2, r); const floor = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).rotateX(-Math.PI / 2), o = new THREE.Shape(), hole = new THREE.Path(); rr(o, w / 2, d / 2, r); rr(hole, w / 2 - wall, d / 2 - wall, r - wall * 0.6); o.holes.push(hole); return mergeGeometries([floor, new THREE.ExtrudeGeometry(o, { depth: h, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).rotateX(-Math.PI / 2)]); }
export function hdCage(L, kind, { open = false, hamster = true, w = 3.4, d = 2.3, h = 2.1, tub = 0xe8709a, furry = 8 } = {}) {
  const g = new THREE.Group(), add = (geom, m) => { const q = new THREE.Mesh(geom, m); g.add(q); return q; }, plastic = std(tub, 0.35), metal = std(0xc3c9cf, 0.28, 0.9), wood = std(0xb07a45, 0.85), y0 = 0.62, W = w / 2 - 0.07, D = d / 2 - 0.07; let s = 17; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  add(tray(w, 0.6, d, 0.1, 0.09), plastic); const bed = add(box(w - 0.2, 0.3, d - 0.2, 0, 0.24, 0), std(0xdfc592, 1)); bed.receiveShadow = true;
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.018, 0.055), std(0xecd5a2, 1), 420), o = new THREE.Object3D(); for (let i = 0; i < 420; i++) { o.position.set((rnd() - 0.5) * (w - 0.3), 0.4 + rnd() * 0.06, (rnd() - 0.5) * (d - 0.3)); o.rotation.set(rnd() - 0.5, rnd() * 6, rnd() - 0.5); o.scale.setScalar(0.6 + rnd() * 0.8); o.updateMatrix(); chips.setMatrixAt(i, o.matrix); } g.add(chips);
  const doorA = W - 1.25, wires = [], step = 0.17, top = y0 + h; const nx = Math.round((2 * W) / step), nz = Math.round((2 * D) / step);
  for (let i = 0; i <= nx; i++) { const x = -W + (i / nx) * 2 * W, dr = x > doorA && x < W - 0.12; wires.push(wire([x, y0, -D], [x, top, -D]), wire([x, top, -D], [x, top, D])); if (dr) wires.push(wire([x, y0 + 1.25, D], [x, top, D])); else wires.push(wire([x, y0, D], [x, top, D])); }
  for (let i = 1; i < nz; i++) { const z = -D + (i / nz) * 2 * D; for (const x of [-W, W]) wires.push(wire([x, y0, z], [x, top, z])); }
  for (const y of [y0, y0 + h * 0.5, top]) for (const [a, b] of [[[-W, y, -D], [W, y, -D]], [[-W, y, D], [y === y0 + h * 0.5 ? doorA : W, y, D]], [[-W, y, -D], [-W, y, D]], [[W, y, -D], [W, y, D]]]) wires.push(wire(a, b, 0.034));
  wires.push(wire([doorA, y0 + 1.25, D], [W - 0.1, y0 + 1.25, D], 0.034), wire([doorA, y0, D], [doorA, y0 + 1.25, D], 0.034)); add(mergeGeometries(wires), metal);
  const door = new THREE.Group(), dw = W - 0.12 - doorA, dg = []; for (let i = 0; i <= 6; i++) dg.push(wire([(-i / 6) * dw, 0, 0], [(-i / 6) * dw, 1.22, 0])); for (const y of [0, 0.6, 1.22]) dg.push(wire([0, y, 0], [-dw, y, 0], 0.03)); door.add(new THREE.Mesh(mergeGeometries(dg), metal)); door.position.set(W - 0.12, y0, D + 0.03); door.rotation.y = open ? 2.0 : 0; g.add(door); g.userData.door = door;
  add(tube([[-0.5, top, 0], [-0.46, top + 0.3, 0], [0, top + 0.42, 0], [0.46, top + 0.3, 0], [0.5, top, 0]], 0.055, 20), plastic);
  const wheel = g.userData.wheel = new THREE.Group(), wg = [new THREE.TorusGeometry(0.66, 0.035, 8, 40), new THREE.TorusGeometry(0.66, 0.035, 8, 40).translate(0, 0, 0.5)]; for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; wg.push(wire([Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0], [Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0.5], 0.018)); } for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; wg.push(wire([Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0], [-Math.cos(a) * 0.65, -Math.sin(a) * 0.65, 0], 0.03)); }
  wheel.add(new THREE.Mesh(mergeGeometries(wg), std(0x5aa9e0, 0.35))); wheel.position.set(-W + 0.85, 1.2, -D + 0.12); g.add(wheel); add(wire([-W + 0.85, 1.2, -D], [-W + 0.85, 1.2, -D + 0.15], 0.06), metal);
  // dřevěný domeček se sedlovou střechou
  const hx = W - 0.62, hz = -D + 0.52, roof = new THREE.Shape(); roof.moveTo(-0.62, 0); roof.lineTo(0, 0.42); roof.lineTo(0.62, 0); roof.lineTo(0.55, -0.05); roof.lineTo(0, 0.33); roof.lineTo(-0.55, -0.05); add(box(0.96, 0.62, 0.8, hx, 0.72, hz), wood); add(new THREE.ExtrudeGeometry(roof, { depth: 0.95, bevelEnabled: false }).translate(hx, 1.05, hz - 0.47), std(0x8c3f2c, 0.8)); add(new THREE.ConeGeometry(0.48, 0.34, 4, 1).rotateY(Math.PI / 4).scale(1.35, 1, 1.1).translate(hx, 1.2, hz), wood); add(new THREE.CircleGeometry(0.25, 22).translate(hx, 0.68, hz + 0.41), std(0x1d120b, 1));
  add(new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.33, 0.2], [0.29, 0.2], [0.21, 0.06], [0, 0.06]].map(([a, b]) => new THREE.Vector2(a, b)), 26).translate(W - 0.45, 0.42, D - 0.5), std(0xf2efe8, 0.2)); for (let i = 0; i < 22; i++) { const a = rnd() * 6.3, r = rnd() * 0.2; add(new THREE.SphereGeometry(0.045, 6, 5).scale(1, 0.6, 1.5).rotateY(a).translate(W - 0.45 + Math.cos(a) * r, 0.54 + rnd() * 0.05, D - 0.5 + Math.sin(a) * r), std(i % 3 ? 0x3b3027 : 0xcf9a4a, 0.7)); }
  add(new THREE.CylinderGeometry(0.13, 0.13, 0.8, 18).translate(-W - 0.16, 1.75, 0.35), std(0xbfe4f7, 0.05, 0, { transparent: true, opacity: 0.45 })); add(new THREE.CylinderGeometry(0.125, 0.125, 0.5, 18).translate(-W - 0.16, 1.6, 0.35), std(0x8cc9ec, 0.05, 0, { transparent: true, opacity: 0.5 })); add(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 18).translate(-W - 0.16, 1.3, 0.35), plastic); add(wire([-W - 0.16, 1.26, 0.35], [-W + 0.2, 1.0, 0.35], 0.035), metal);
  skip(g);
  if (hamster) { const m = L.hamster(kind, furry); m.position.set(0.05, 0.43, 0.35); m.rotation.y = 0.35; g.add(m); g.userData.hamster = m; }
  return g;
}
// nese klec před sebou v obou rukách
export function carryCage(o, cage, h) { const k = 0.36; cage.position.set(0, h * k, h * 0.085 + 1.25); cage.rotation.y = 0; o.add(cage); o.userData.fam.carry = { x: 1.76 / h, y: k + 0.45 / h, z: 0.085 + 1.2 / h }; }

// ---------- Sheldon: čivava z Blenderu (tools/dog.py), nohy, hlava a ocas se hýbou zvlášť
let dogSrc = null; const dogLoad = () => dogSrc || (dogSrc = new GLTFLoader().loadAsync(new URL('../models/sheldon.glb', import.meta.url).href).then((g) => g.scene));
export function hdDog(L) {
  const g = new THREE.Group(), u = g.userData; u.legs = []; u.tail = new THREE.Object3D(); u.head = new THREE.Object3D(); for (let i = 0; i < 4; i++) u.legs.push(new THREE.Object3D());
  dogLoad().then((src) => { const m = src.clone(true); L.fur(m, 0.05, 12, 72); g.add(m); m.traverse((o) => { if (o.isMesh) { o.castShadow = o.material.name !== 'FurShell'; o.userData.hdSkip = true; } }); const take = (n, old) => { const q = m.getObjectByName(n); if (!q) return old; q.rotation.copy(old.rotation); return q; }; u.legs = ['LegFL', 'LegBL', 'LegFR', 'LegBR'].map((n, i) => take(n, u.legs[i])); u.tail = take('Tail', u.tail); u.head = take('Head', u.head); }).catch((e) => console.warn('pes se nenačetl', e));
  return L.raw(g);
}
// shledání na konci příběhu: holky přiběhnou, zvednou ruce radostí, pak si ke křečkovi dřepnou a natáhnou k němu ruce
export function reunion(girls, u, p) {
  girls.forEach((g, i) => { const f = g.userData.fam, k = u - 1.5 - i * 0.18, dx = p.x - g.position.x, dz = p.z - g.position.z, d = Math.hypot(dx, dz);
    if (k <= 0) return; const a = Math.atan2(dx, dz) - g.rotation.y; g.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * 0.08;
    f.up = clamp(k / 0.4) * (1 - clamp((k - 1.1) / 0.4)); f.crouch = clamp((k - 1.2) / 0.9); f.reach = { x: 0.045, y: 0.1 + Math.sin(u * 3 + i) * 0.015, z: Math.min(0.36, (d - 0.9) / f.h), k: clamp((k - 1.7) / 0.7) }; f.nod = 0.12 * f.crouch; });
}
// chuchvalec pilin: stočené hobliny kolem hrudkovitého jádra, tvar je společný pro všechny kusy
let dustG = null;
export function sawdust() {
  if (!dustG) {
    let s = 77; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, parts = [], lumps = [], o = new THREE.Object3D(), c = new THREE.Color();
    const tint = (g, v) => { c.setHSL(0.105 + rnd() * 0.015, 0.5 + rnd() * 0.12, v); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
    for (let i = 0; i < 6; i++) { const r = 0.5 + rnd() * 0.25, a = i * 1.05, l = [Math.cos(a) * 0.45, 0.35 + rnd() * 0.5, Math.sin(a) * 0.6, r]; lumps.push(l); parts.push(tint(new THREE.SphereGeometry(r * 0.88, 9, 7).toNonIndexed().scale(1.1, 0.85, 1).translate(l[0], l[1], l[2]), 0.5)); }
    const curl = new THREE.CylinderGeometry(0.1, 0.13, 0.13, 7, 1, true, 0, 4.4).toNonIndexed(), chip = new THREE.BoxGeometry(0.34, 0.02, 0.1).toNonIndexed();
    for (let i = 0; i < 330; i++) { const l = lumps[i % 6], th = rnd() * 6.283, y = 1 - rnd() * 1.5, q = Math.sqrt(Math.max(0, 1 - y * y)), r = l[3] * (0.86 + rnd() * 0.2); o.position.set(l[0] + Math.cos(th) * q * r * 1.1, Math.max(0.04, l[1] + y * r * 0.85), l[2] + Math.sin(th) * q * r); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.scale.setScalar(0.7 + rnd() * 0.8); o.updateMatrix(); parts.push(tint((i % 5 < 2 ? curl : chip).clone().applyMatrix4(o.matrix), 0.55 + rnd() * 0.2)); }
    dustG = mergeGeometries(parts);
  }
  const m = new THREE.Mesh(dustG.clone(), std(0xffffff, 0.95, 0, { vertexColors: true, side: THREE.DoubleSide })); const g = new THREE.Group(); g.add(m); g.userData.dust = true; return skip(g);
}
// srdíčko, které vyletí při shledání
let heartG = null;
export function heart(r = 0.28) {
  if (!heartG) { const s = new THREE.Shape(); s.moveTo(0, -1); s.bezierCurveTo(-1.5, 0, -1.1, 1.1, -0.5, 1.05); s.bezierCurveTo(-0.15, 1.02, 0, 0.75, 0, 0.55); s.bezierCurveTo(0, 0.75, 0.15, 1.02, 0.5, 1.05); s.bezierCurveTo(1.1, 1.1, 1.5, 0, 0, -1); heartG = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.25, bevelSegments: 5, curveSegments: 14 }).translate(0, 0, -0.12); }
  const m = new THREE.Mesh(heartG.clone(), std(0xe8204f, 0.18, 0, { emissive: 0x5a0418 })); m.scale.setScalar(r); return skip(m);
}
// obličej holek v hračkovém vzhledu: velké oči s jiskrou, řasy, nosík, tvářičky, úsměv a brýle
export function toyFace(add, curly) {
  const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14).scale(sx, sy, sz), std(c, 0.45)); m.userData.hdSkip = true; return add(m, x, y, z); };
  const ring = (r, t, c, x, y, z, arc = Math.PI * 2, rot = 0) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 30, arc).rotateZ(rot), std(c, 0.45)); m.userData.hdSkip = true; return add(m, x, y, z); };
  for (const s of [-1, 1]) {
    ball(0.25, 0xffffff, s * 0.4, 6.95, 0.95, 0.9, 1.1, 0.5); ball(0.165, curly ? 0x7a4a28 : 0x5f9a6c, s * 0.38, 6.94, 1.045, 1, 1.1, 0.4); ball(0.095, 0x17100c, s * 0.38, 6.94, 1.09, 1, 1.1, 0.4); ball(0.04, 0xffffff, s * 0.38 + 0.05, 7.02, 1.125);
    ring(0.25, 0.03, 0x33201a, s * 0.4, 6.98, 1.06, Math.PI * 0.8, Math.PI * 0.1); ring(0.24, 0.032, curly ? 0x4a2e22 : 0xa85a30, s * 0.42, 7.1, 1.0, Math.PI * 0.5, Math.PI * 0.25);
    ball(0.19, 0xf39a90, s * 0.64, 6.62, 0.76, 1, 0.75, 0.45); ring(0.34, 0.028, curly ? 0xc92f68 : 0x2d2430, s * 0.4, 6.94, 1.14);
  }
  ring(0.07, 0.026, curly ? 0xc92f68 : 0x2d2430, 0, 6.97, 1.16, Math.PI); ball(0.085, 0xecb798, 0, 6.76, 1.1, 1, 0.85, 0.8); ring(0.27, 0.036, 0xc7404f, 0, 6.64, 1.0, Math.PI * 0.76, Math.PI * 1.12);
}
export const debug = { LOOK, FWD };
