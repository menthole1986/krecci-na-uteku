// Fotí obrázky do komiksů HD přímo ze hry. Postup: spustit tools/comic_receiver.py, otevřít /hd/?q=high&fx=all
// v okně 1000 × 600 a v konzoli zavolat (await import('/tools/comic_shots.js')).shoot().
// Každý záběr: level, jméno souboru, kamera (odkud, kam), ostření a co se do scény postaví.
const g = window.__game, T = g.THREE, F = g.fam;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const other = (k) => (k === 'lili' ? 'faflik' : 'lili');

// křeček na místě: yaw 0 se dívá k +z; o = {pitch, roll, up, step, shells, s}
export function ham(L, kind, x, y, z, yaw = 0, o = {}) {
  const m = L.hamster(kind, o.shells || 18); m.position.set(x, y, z); m.rotation.set(o.pitch || 0, yaw, o.roll || 0, 'YXZ'); m.scale.setScalar(o.s || 1);
  (m.userData.feet || []).forEach((f) => { f.position.y += 0.13; f.position.z -= 0.03; }); m.position.y -= 0.13 * (o.s || 1);
  if (o.step) (m.userData.feet || []).forEach((f, i) => { f.position.y += i % 2 ? 0.1 : 0; });
  L.raw(m); return m;
}
export async function setup(level, kind = 'lili', mode = '3d') {
  g.start(kind, mode, level); await wait(150); const s = g.state; s.state = 'over'; s.player.hidden = true; if (s.mesh) s.mesh.visible = false;
  for (const id of ['toast', 'hint', 'fade']) document.getElementById(id)?.classList.add('hidden'); return { L: g.api, s };
}
export async function take(name, s, { eye, look, fov = 42, focus, warm = 1500, t = 0, crop, pre }) {
  const p = s.player, f = focus || look; p.x = f[0]; p.y = f[1] - 0.5; p.z = f[2]; g.view(...eye, ...look);
  await wait(warm); if (pre) pre();
  const c = g.camera, old = c.fov; c.fov = fov; c.updateProjectionMatrix(); c.position.set(...eye); c.lookAt(...look); c.updateMatrixWorld();
  for (let i = 0; i < 6; i++) { if (s.mesh && s.player.hidden) s.mesh.visible = false; c.position.set(...eye); c.lookAt(...look); g.hd.sunAt(p); g.hd.render(t || 0.0001, s); }
  let el = g.renderer.domElement; if (crop) { const q = document.createElement('canvas'); q.height = el.height; q.width = Math.round(el.height * crop); q.getContext('2d').drawImage(el, (q.width - el.width) / 2, 0); el = q; }
  const url = el.toDataURL('image/png'); c.fov = old; c.updateProjectionMatrix();
  const r = await fetch('http://localhost:4318/' + name, { method: 'POST', body: await (await fetch(url)).blob() }); return name + ' ' + r.status;
}

// ---------- pomůcky
const run = async (s, n, fn) => { for (let i = 0; i < n; i++) { fn(i / n); g.ppl.update(1 / 60, s, s.player); } };
function lids(m, kind) { // zavřená víčka spícího křečka
  const col = new T.MeshStandardMaterial({ color: kind === 'lili' ? 0xcfae82 : 0x7d746b, roughness: 1, envMapIntensity: 0.2 }), dk = new T.MeshStandardMaterial({ color: 0x1c1512 });
  for (const s of [-1, 1]) { const a = new T.Mesh(new T.SphereGeometry(0.08, 16, 12), col); a.position.set(s * 0.175, 0.62, 0.618); a.scale.z = 0.72; const b = new T.Mesh(new T.TorusGeometry(0.058, 0.009, 6, 16, Math.PI), dk); b.position.set(s * 0.192, 0.612, 0.674); b.rotation.set(0.1, s * 0.3, Math.PI); for (const q of [a, b]) { q.userData.hdSkip = true; (m.userData.inner || m).add(q); } }
}
const pick = (s, fn) => { const r = []; s.mesh.parent.traverse((o) => { if (fn(o)) r.push(o); }); return r; };
const mark = (o) => { o.traverse((q) => { q.userData.hdSkip = true; if (q.isMesh) q.castShadow = q.receiveShadow = true; }); return o; };
const pile = (L, x, y, z, k = 1) => { const o = F.sawdust(); o.position.set(x, y, z); o.rotation.set(0, x * 3 + 0.4, 0); o.scale.setScalar(k); L.raw(o); return o; };
const DESK = [3.4, 6, 14.6];

// ---------- záběry; k je křeček, za kterého se hraje
export const SHOTS = {
  'i1': [100, 0, async (L, s) => {
    const a = F.relative(L, 'natalka', { bag: true }), b = F.relative(L, 'terezka', { bag: true }); await wait(1800);
    const pre = () => run(s, 72, (u) => { a.position.set(-7.6 - u * 3, 0, -6 + u * 5); b.position.set(-4.6 - u * 3, 0, -5.4 + u * 5); a.rotation.y = b.rotation.y = -0.54; });
    pre(); return { pre, eye: [-13.8, 5.6, 11.5], look: [-8.4, 5.1, -2], fov: 46 };
  }],
  'i2': [1, 1, (L, s, k) => { const c = F.hdCage(L, k, { furry: 18, hamster: false }); c.position.set(...DESK); c.rotation.y = 1.57; L.raw(c); const q = ham(L, k, DESK[0] + 0.55, 6.43, 14.5, 1.75, { pitch: 0.12 }); return { eye: [8.2, 7.8, 13.2], look: [3.6, 7.15, 14.6], fov: 40 }; }],
  'i3': [1, 1, (L, s, k) => { const c = F.hdCage(L, k, { open: true, hamster: false }); c.position.set(...DESK); c.rotation.y = 1.57; L.raw(c); ham(L, k, DESK[0] + 1.75, 6, DESK[2] - 1.05, 1.9, {}); return { eye: [8, 7.2, 11.7], look: [4.4, 6.95, 14.1], fov: 40 }; }],
  'i4': [1, 1, (L, s, k) => { ham(L, k, 5.6, 6.9, 13.6, 1.2, { pitch: -0.12, step: 1 }); return { eye: [8.3, 7.5, 14.9], look: [5.2, 7.35, 13.3], fov: 42, clean: true }; }],
  '21': [2, 1, (L, s, k) => { ham(L, k, 23.2, 0, 30, 0.8); return { eye: [26.8, 1.3, 33.2], look: [20.6, 2.35, 27.6], fov: 54 }; }],
  '22': [2, 1, (L, s, k) => { ham(L, k, 40, 0, 30, 2.2, { step: 1 }); return { eye: [44, 1.4, 27], look: [28.6, 3.4, 36], fov: 50 }; }],
  '22t': [2, 0, (L, s) => { const pre = () => s.movers.forEach((m) => { if (m.x < -375 && m.x > -400) m.mesh.visible = false; }); return { pre, eye: [-381, 4.2, -169], look: [-412, 7.2, -208], fov: 44 }; }],
  '23': [1, 1, (L, s, k) => { const c = F.hdCage(L, k, { hamster: false }); c.position.set(...DESK); c.rotation.y = 1.57; L.raw(c); const q = ham(L, other(k), DESK[0] + 0.52, 6.46, 14.28, 1.75, {}); (q.userData.feet || []).forEach((f) => { f.visible = false; }); return { eye: [6.9, 7.1, 13.5], look: [3.6, 7.2, 14.6], fov: 46 }; }],
  '31': [2, 1, (L, s, k) => { ham(L, k, -401.6, 0.6, -205.4, -2.5, { step: 1, pitch: -0.08 }); const pre = () => s.movers.forEach((m) => { if (m.x < -375 && m.x > -400) m.mesh.visible = false; }); return { pre, eye: [-398.4, 1.7, -199.4], look: [-407, 5.2, -213], fov: 62 }; }],
  '32': [2, 1, (L, s, k) => { const tr = pick(s, (o) => o.userData.doors)[0], d = tr.userData.doors[2], z = tr.position.z + d.userData.z; d.position.z = d.userData.z + 2.6; ham(L, k, -406.6, 2.7, z + 0.2, -1.25, { pitch: -0.3, step: 1 }); return { eye: [-403.4, 2.2, z + 2.6], look: [-408.4, 3.6, z - 0.1], fov: 58 }; }],
  '33': [3, 1, (L, s, k) => { ham(L, k, 14, 0, 0.4, -1.2); return { eye: [10.4, 1.0, 1.6], look: [20, 2.6, -1.2], fov: 56 }; }],
  '41': [4, 1, (L, s, k) => { ham(L, k, -10.5, 0, 160, 0.3); return { eye: [-9, 1.5, 164.6], look: [-13.2, 2.9, 152], fov: 52 }; }],
  '42': [4, 1, (L, s, k) => { const m = ham(L, k, 100.6, 1.72, 142.4, -2.75, { pitch: 0.1, roll: 0.12 }); m.scale.y = 0.86; lids(m, k); return { eye: [99.2, 2.9, 138.6], look: [101, 2.6, 143], fov: 42 }; }],
  '43': [4, 1, (L, s, k) => { ham(L, k, 266, 0, -46, -0.35); const pre = () => s.movers.forEach((m) => { if (m.axis === 'x') m.mesh.visible = false; }); return { pre, eye: [264.6, 1.15, -42.2], look: [269.5, 5.0, -70], fov: 54 }; }],
  '51': [4, 1, (L, s, k) => { ham(L, k, 270, 0, -70, 3.05); return { eye: [267.8, 1.5, -64.2], look: [271.6, 3.9, -84], fov: 50 }; }],
  '52': [5, 1, (L, s, k) => { ham(L, k, -4.6, 0, 3.4, -1.9); return { eye: [-0.6, 1.7, 6.6], look: [-13, 2.7, 0], fov: 48, rope: [[-14.6, 1.3, 0], [-11.5, 0.3, 0.8], [-8.4, 0.1, 1.6], [-6.2, 0.1, 2.6]] }; }],
  '53': [5, 1, async (L, s) => {
    s.state = 'play'; s.player.hidden = false; for (let i = 0; i < 60 * 7; i++) { s.player.inv = 0; s.hearts = 5; g.tick(1 / 60); if (s.l5 && s.l5.s > 62) break; } s.state = 'over';
    const p = s.player, m = s.mesh, hx = p.hx, hz = p.hz; m.visible = true; m.position.set(p.x, 0.75, p.z); m.rotation.set(-0.22, Math.atan2(hx, hz), 0.16, 'YXZ');
    return { eye: [p.x - hx * 4.4 - hz * 2.9, 1.5, p.z - hz * 4.4 + hx * 2.9], look: [p.x + hx * 6, 2.2, p.z + hz * 6], fov: 54, own: true, rope: [[p.x + hx * 8.6, 1.3, p.z + hz * 8.6], [p.x + hx * 4.5, 1.16, p.z + hz * 4.5], [p.x + hx * 0.3, 1.3, p.z + hz * 0.3]] };
  }],
  't2': [101, 0, (L) => { ham(L, 'lili', 1.3, 0.12, 1.2, 1.15, { step: 1 }); ham(L, 'faflik', -0.7, 0.05, -0.2, 1.0, { step: 1 }); return { eye: [4.4, 1.7, 5.2], look: [-1.2, 1.9, -3.5], fov: 50 }; }],
  't3a': [101, 0, (L) => { pile(L, 1, 0.05, 0.1); ham(L, 'lili', -1.1, 0.1, 1.2, 0.9, { step: 1, roll: -0.12 }); return { eye: [0.4, 2.6, 7.6], look: [0, 1.1, 0], fov: 46, crop: 1 }; }],
  't3b': [101, 0, (L) => { pile(L, 0, 0.05, 0); ham(L, 'faflik', 0.1, 2.1, 0.2, 0.9, { step: 1, pitch: -0.2 }); return { eye: [0.4, 2.2, 7], look: [0, 1.6, 0], fov: 42, crop: 1 }; }],
  't3c': [101, 0, (L) => { for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 1.35 + (i % 3) * 0.4, o = pile(L, Math.cos(a) * r, 1 + Math.sin(a) * r * 0.75, (i % 3) * 0.6 - 0.8, 0.16 + (i % 4) * 0.05); o.rotation.set(i, i * 2, i * 3); } ham(L, 'lili', 0, 0.35, 0.3, 0.5, { roll: 0.15 }); return { eye: [0.4, 1.9, 7.4], look: [0, 1.1, 0], fov: 44, crop: 1 }; }],
  'title': [4, 0, (L) => { ham(L, 'lili', 99.4, 1.75, 143, 0.15, { shells: 24 }); ham(L, 'faflik', 101, 1.75, 142.9, -0.15, { shells: 24, s: 1.1 }); return { eye: [100.2, 2.75, 147], look: [100.2, 2.55, 142], fov: 40 }; }],
  'p': [4, 1, (L, s, k) => { ham(L, k, 100.4, 1.75, 143, 0.2, { shells: 24 }); return { eye: [100.8, 2.7, 145.8], look: [100.4, 2.34, 143], fov: 32, crop: 1.18 }; }],
};
function drawRope(L, pts) { const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 40, 0.07, 8), new T.MeshStandardMaterial({ color: 0x9c7b49, roughness: 0.95 })); L.raw(mark(m)); }
export async function shoot(names = Object.keys(SHOTS), kinds = ['lili', 'faflik']) {
  const out = [];
  for (const n of names) { const [level, per, build] = SHOTS[n]; for (const k of per ? kinds : ['lili']) {
    const { L, s } = await setup(level, k), c = await build(L, s, k); if (!c.own) { s.player.hidden = true; }
    if (c.rope) { for (const o of pick(s, (q) => q.isMesh && q.geometry.type === 'CylinderGeometry' && q.geometry.parameters.radiusTop === 0.09)) o.visible = false; drawRope(L, c.rope); }
    for (const o of s.pickups || []) o.mesh.visible = false;
    if (c.clean) for (const o of pick(s, (q) => q.isMesh && q.geometry.type === 'PlaneGeometry' && q.position.x < 0.6)) o.visible = false;
    out.push(await take(n + (per ? '-' + k : ''), s, { focus: c.own ? [s.player.x, 1, s.player.z] : undefined, ...c }));
  } }
  return out;
}
