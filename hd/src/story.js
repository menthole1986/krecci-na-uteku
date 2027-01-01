// Animace k levelům příběhu: každý level začíná krátkou scénkou, level 1 má navíc i závěrečnou.
// Scénky, které si level staví sám (tramvaj, škola, domov), zůstávají a tady se jen doplní, co chybí.
import * as THREE from 'three';

const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const lines = (list) => { let i = 0; return (t, toast) => { while (i < list.length && t >= list[i][0]) toast(list[i++][1], list[i - 1][2] || 2200); }; };
const hop = (t, a, h = 0.7, d = 0.38) => (t > a && t < a + d ? Math.sin((t - a) / d * Math.PI) * h : 0);

// spánek: stoupající písmena Z
function zzz(add) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.font = '900 54px "Avenir Next", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#3a2a55'; g.strokeText('Z', 32, 34); g.fillStyle = '#fff'; g.fillText('Z', 32, 34);
  const map = new THREE.CanvasTexture(c), list = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false })); s.raycast = () => {}; add(s); return s; });
  return (t, x, y, z, on) => list.forEach((s, i) => { const k = (t * 0.55 + i / 3) % 1; s.visible = on; s.position.set(x + 0.3 + k * 0.5, y + 0.9 + k * 1.3, z); s.scale.setScalar(0.3 + k * 0.5); s.material.opacity = Math.sin(k * Math.PI); });
}

export function addScenes(G, level, is3d, name, she, add) {
  const s = { ...G.cp }, yaw = s.yaw || 0, f = [Math.cos(yaw), Math.sin(yaw)], r = [-f[1], f[0]], z0 = s.z || 0;
  const at = (a, b, h) => [s.x + f[0] * a + r[0] * b, s.y + h, z0 + f[1] * a + r[1] * b];   // kus vpřed, kus doprava, výška
  const cam = (p, q) => [...at(...p), ...at(...q)], A = (m, z) => (she ? z : m);
  if (!G.introScene) {
    const D = is3d ? {
      1: { time: 5.4, cut: true, path: [[0, cam([13, 9, 4.5], [0, -3, 0.5])], [3.4, cam([5.5, 1.5, 1.6], [0, -0.4, 0.5])], [5.4, cam([3.9, 1.1, 1.2], [0, -0.1, 0.5])]], from: [0, -4.4], says: [[0.3, 'Ticho. Všichni jsou pryč a dvířka klece jsou pootevřená.'], [3.1, `„Holky, počkejte na mě!“`]], hops: [3.2, 3.7] },
      2: { time: 6.4, path: [[0, cam([30, -9, 15], [6, 2, 2])], [3, cam([6, 3.6, 2.2], [0, 0, 0.6])], [4.2, cam([5, 3.6, 2], [0, 0, 0.6])], [5.4, cam([-1, 5.4, 2.6], [1.5, 0, 0.7])], [6.4, cam([-5.6, 0, 3], [3.5, 0, 0.8])]], from: [-3, 0], says: [[0.3, `Sídliště! ${name} ho viděl${A('', 'a')} vždycky jen z okna.`], [3.4, '„Kudy na tramvaj? Tudy!“']], hops: [4] },
      4: { time: 6.6, sleep: 3, path: [[0, cam([2.8, 2.2, 1.5], [0, 0, 0.55])], [3.1, cam([2.4, 1.6, 1.1], [0, 0, 0.5])], [4, cam([4, 3, 1.8], [0, 0, 0.7])], [5.4, cam([-1, 5, 2.6], [1.5, 0, 0.7])], [6.6, cam([-5.6, 0, 3], [3.5, 0, 0.8])]], says: [[0.4, `${name} ${A('usnul', 'usnula')} jen na chviličku…`], [3.1, `„Jejda! Já ${A('zaspal', 'zaspala')}!“`], [4.9, 'Honem do školy!', 1500]], hops: [3.05, 3.5] },
      5: { time: 5.8, path: [[0, cam([1, -19, 6.5], [19, 0, 3])], [2.6, cam([0.6, -5, 1.9], [0.6, 0, 0.8])], [3.9, cam([-0.6, -4.8, 2], [0.8, 0, 0.8])], [5.8, cam([-9, 0, 5.4], [4, 0, 1.2])]], says: [[0.3, 'Tátova zelená Mazda vyráží domů.'], [3, `„Drž se, ${A('Faflíku', 'Lili')}! Jedeme za holkami!“`]], hops: [3.2] },
    }[level] : {
      1: { time: 5.6, pan: 34, from: -2.5, says: [[0.3, 'Dvířka klece jsou pootevřená. Cesta ven je dlouhá…'], [3, '„Holky, počkejte na mě!“']], hops: [3.6, 4.1] },
      2: { time: 5.6, pan: 46, from: -3, says: [[0.3, 'Venku je celé sídliště.'], [2.9, '„A někde tam vzadu je tramvaj!“']], hops: [3.6] },
      3: { time: 5.2, pan: 34, from: -1.5, says: [[0.3, 'V tramvaji je les nohou.'], [2.7, '„Dopředu k řidiči a nikomu pod boty!“']], hops: [3.4] },
      4: { time: 6.4, pan: 0, sleep: 3, says: [[0.4, `${name} ${A('usnul', 'usnula')} jen na chviličku…`], [3.1, `„Jejda! Já ${A('zaspal', 'zaspala')}! Honem do školy!“`, 2600]], hops: [3.05, 3.5] },
      5: { time: 5.2, pan: 17, says: [[0.3, 'Tátova zelená Mazda vyráží domů.'], [2.8, '„Držím se! Jedeme za holkami!“']], hops: [3.2] },
    }[level];
    if (D) {
      if (!is3d) { const k = Math.max(1, 1.5 / (innerWidth / Math.max(1, innerHeight))), d = 12.5 * (G.camBack || 1) * k, up = (G.camUp || 0) * k, game = [s.x + 1.8, s.y + 3.7 + up, d, s.x + 1.8, s.y + 2.1 + up, 0], near = [s.x + 1.2, s.y + 1.9, 6.2 * k, s.x + 0.2, s.y + 0.9, 0], far = mix(game, [D.pan, 0, 0, D.pan, 0, 0].map((v, i) => game[i] + v), 1); D.path = D.pan ? [[0, far], [D.time * 0.5, near], [D.time * 0.72, near], [D.time, game]] : [[0, near], [D.time * 0.66, near], [D.time, game]]; }
      // v levelu 5 drží křečka lano za Mazdou: level ho sám napne, jen se při tom nehne čas
      const pull = (p, toast, sfx) => { const st = G.state; G.state = 'play'; for (const fn of G.tickers) fn(0, { p, G, hurt() {}, toast() {}, sfx, hud() {}, scene() {}, burst() {} }); G.state = st; };
      const say = lines(D.says), Z = D.sleep ? zzz(add) : null, off = Array.isArray(D.from) ? D.from : [D.from || 0, 0], P0 = at(off[0], off[1], 0), go0 = D.time * 0.28, go1 = D.time * 0.5;
      G.introScene = {
        cam: D.path[0][1],
        begin({ p }) { p.x = P0[0]; p.z = is3d ? P0[2] : z0; p.y = s.y; p.onGround = true; },
        step(dt, { p, t, toast, cam: set, sfx }) {
          say(t, toast); let i = 0; while (i < D.path.length - 2 && t > D.path[i + 1][0]) i++; const [a, A0] = D.path[i], [b, B0] = D.path[i + 1]; set(mix(A0, B0, smooth((t - a) / (b - a))));
          const u = Math.min(1, Math.max(0, (t - go0) / (go1 - go0))), mv = off[0] || off[1]; if (mv) { p.x = P0[0] + (s.x - P0[0]) * u; if (is3d) p.z = P0[2] + (z0 - P0[2]) * u; p.walking = u > 0 && u < 1; }
          if (p.walking && is3d) { const l = Math.hypot(off[0], off[1]); p.hx = (s.x - P0[0]) / l; p.hz = (z0 - P0[2]) / l; } else if (D.sleep && t < D.sleep && is3d) { p.hx = f[0] * 0.5 + r[0] * 0.8; p.hz = f[1] * 0.5 + r[1] * 0.8; } else if (is3d && t > D.time * 0.5 && t < D.time * 0.7) { p.hx = f[0]; p.hz = f[1]; p.hx += r[0] * Math.sin(t * 5) * 0.7; p.hz += r[1] * Math.sin(t * 5) * 0.7; } else { p.hx = f[0]; p.hz = f[1]; }
          let y = 0; for (const q of D.hops) { const h = hop(t, q); y = Math.max(y, h); if (h > 0 && !D['h' + q]) { D['h' + q] = 1; sfx.jump && sfx.jump(); } } p.y = s.y + y; p.onGround = y < 0.02; if (Z) { Z(t, p.x, p.y, p.z + (is3d ? 0 : 0.5), t < D.sleep); p.nap = t < D.sleep ? 0.8 + Math.sin(t * 2.6) * 0.06 : 0; }
          if (level === 5) pull(p, toast, sfx);
          if (t < D.time) return false; p.x = s.x; p.y = s.y; p.z = z0; p.hx = f[0]; p.hz = f[1]; p.onGround = true; p.nap = 0; if (D.cut) G.cam.sb = 0; return true;
        },
      };
    }
  }
  // konec levelu 1: křeček vyběhne ven a poprvé vidí svět
  if (level === 1 && !G.finishScene) {
    let q = null, out = false; const say = lines([[1.5, is3d ? '„Jé! To je ale velký svět!“' : '„Dveře ven! A za nimi celý velký svět!“', 2200], [3.9, '„Vydržte, holky, už běžím!“', 2000]]);
    G.finishScene = {
      begin({ p }) { q = { x: p.x, y: p.y, z: is3d ? -88.5 : p.z }; p.face = 1; },
      step(dt, { p, t, toast, cam: set, sfx, walkTo }) {
        say(t, toast); p.onGround = true; const d = is3d ? 9 : 0.6, X = q.x + d;
        if (!out) { out = walkTo(X, q.z, dt, 5); p.y = q.y; } else { p.hx = is3d ? 1 : p.hx; p.hz = is3d ? Math.sin(t * 2.6) * 0.8 : 0; const h = Math.max(hop(t, 2.5), hop(t, 3), hop(t, 4.4, 1.1)); p.y = q.y + h; p.onGround = h < 0.02; if (h > 0 && !q.s) { q.s = 1; sfx.jump && sfx.jump(); } }
        if (!is3d && t > 4.7) { p.hx = 0; p.hz = -1; p.walking = true; p.z = q.z - (t - 4.7) * 4; p.hidden = p.z < -3.2; }   // ve 2D projde dveřmi dozadu
        const u = smooth(t / 4); const w = smooth((t - 3.3) / 2.7); set(is3d ? (t < 3.3 ? [X + 5.5 - u * 1.5, q.y + 1.1 + u * 0.7, q.z + 3.4 - u * 1.2, X - 2 + u * 2, q.y + 0.9, q.z] : [X - 4.2, q.y + 1.7 + w * 1.6, q.z + 1.2, X + 9, q.y + 0.9 + w * 0.5, q.z - 1]) : mix([q.x + 2, q.y + 3.6, 12, q.x + 2, q.y + 2, 0], [X, q.y + 1.9, 6.4, X, q.y + 1, 0], u)); return t > 6;
      },
    };
    G.finishScene.cam = null;
  }
}
