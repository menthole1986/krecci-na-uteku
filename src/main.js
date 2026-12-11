import * as THREE from 'three';
import { keys, consume, bindTouch, setInputEnabled } from './input.js';
import { sfx, initAudio, toggleMute } from './audio.js';
import * as M from './models.js';
import { buildLevel1 } from './level1.js';
import { titleArt, portrait, introPanels, playComic } from './comic.js';

// Jména na jednom místě, ať se dají snadno opravit.
const NAMES = { lili: 'Lili', faflik: 'Fáflík' };

// Lili je lehčí hra, Fáflík těžší.
const DIFF = {
  lili: { hearts: 5, enemySpeed: 1.6, footPeriod: 4.4, speed: 7.6, jump: 13.6 },
  faflik: { hearts: 3, enemySpeed: 2.6, footPeriod: 3.2, speed: 7.2, jump: 13.4 },
};
const GRAVITY = 34;
const TOUCH = matchMedia('(pointer: coarse)').matches;
const $ = (id) => document.getElementById(id);

// ---------- scéna
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fb9d9);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a596, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(4, 10, 9);
scene.add(sun);
let levelRoot = new THREE.Group();
scene.add(levelRoot);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- stav hry
let G = null;

function startLevel(kind) {
  scene.remove(levelRoot);
  levelRoot = new THREE.Group();
  scene.add(levelRoot);
  const cfg = DIFF[kind];
  G = {
    kind, cfg, state: 'play', time: 0,
    solids: [], enemies: [], feet: [], pickups: [], shots: [], bits: [],
    checkpoints: [], hints: [], elevator: null, finishX: Infinity, minY: -100,
    hearts: cfg.hearts, seeds: 0, seedsTotal: 0, hits: 0,
    cp: { x: 0, y: 0 },
    player: { x: 0, y: 0, vx: 0, vy: 0, w: 0.8, h: 0.8, face: 1, onGround: false, inv: 0, spin: 0, spinCd: 0, shootCd: 0, coyote: 0, jumpBuf: 0 },
    cam: { x: 0, y: 0 },
  };
  buildLevel1(makeApi(G));
  G.mesh = M.makeHamster(kind);
  levelRoot.add(G.mesh);
  G.blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 }));
  G.blob.rotation.x = -Math.PI / 2;
  levelRoot.add(G.blob);
  G.player.x = G.cp.x; G.player.y = G.cp.y;
  G.cam.x = G.player.x; G.cam.y = G.player.y + 2;
  $('hud-name').textContent = NAMES[kind];
  drawHud();
  setInputEnabled(true);
}

function makeApi(G) {
  const add = (mesh, x, y, z = 0) => { mesh.position.set(x, y, z); levelRoot.add(mesh); return mesh; };
  const L = {
    THREE, M, hard: G.kind === 'faflik', touch: TOUCH,
    solid(x0, y0, x1, y1, color, o = {}) {
      const s = { x0, y0, x1, y1, bouncy: !!o.bouncy };
      G.solids.push(s);
      add(M.box(x1 - x0, y1 - y0, o.d ?? 3, color), (x0 + x1) / 2, (y0 + y1) / 2, o.z ?? 0);
      return s;
    },
    decorBox(x0, y0, x1, y1, depth, color, z = 0) {
      return add(M.box(x1 - x0, y1 - y0, depth, color), (x0 + x1) / 2, (y0 + y1) / 2, z);
    },
    decor: add,
    wall(x0, x1, y0, y1, color) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshLambertMaterial({ color }));
      return add(m, (x0 + x1) / 2, (y0 + y1) / 2, -4);
    },
    label(text, x, y, z, opts) { return add(M.makeLabel(text, opts), x, y, z); },
    start(x, y) { G.cp = { x, y }; },
    checkpoint(x, y) { G.checkpoints.push({ x, y, done: false }); },
    hint(x0, x1, text) { G.hints.push({ x0, x1, text }); },
    finish(x) { G.finishX = x; },
    bounds(minY) { G.minY = minY; },
    seed(x, y) { G.seedsTotal++; G.pickups.push({ type: 'seed', x, y, mesh: add(M.makeSeed(), x, y, 0) }); },
    carrot(x, y) { G.pickups.push({ type: 'carrot', x, y, mesh: add(M.makeCarrot(), x, y, 0) }); },
    spider(x, y, minX, maxX, big = false) {
      G.enemies.push({ type: 'spider', x, y, minX, maxX, dir: -1, big, hp: big ? 2 : 1, w: big ? 1.5 : 1, h: big ? 1.2 : 0.8, mesh: add(M.makeSpider(big), x, y, 0), t: Math.random() * 6 });
    },
    dangler(x, yTop, yBot) {
      const thread = add(M.box(0.04, 1, 0.04, 0xffffff), x, yTop, 0);
      G.enemies.push({ type: 'dangler', x, y: yBot, yTop, yBot, big: false, hp: 1, w: 1, h: 0.8, mesh: add(M.makeSpider(false), x, yBot, 0), thread, t: Math.random() * 6 });
    },
    foot(x, y, phase) {
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.set(3, 1.3, 1);
      add(shadow, x + 0.3, y + 0.03, 0);
      const colors = [0x2f6fb5, 0xd9480f, 0x2b8a3e, 0x862e9c];
      G.feet.push({ x, y, t: phase * G.cfg.footPeriod, fy: 20, slammed: false, shadow, mesh: add(M.makeFoot(colors[G.feet.length % 4]), x, y + 20, 0) });
    },
    elevator({ x0, x1, y, buttonX, buttonY, to }) {
      const mid = (x0 + x1) / 2, half = (x1 - x0) / 2;
      add(M.box(x1 - x0 + 1, 7.6, 0.2, 0x5e7389), mid, y + 3.8, -3.95);
      add(M.box(x1 - x0, 7, 0.2, 0x2b2f36), mid, y + 3.5, -3.88);
      const d1 = add(M.box(half, 7, 0.2, 0x9fb3c8), mid - half / 2, y + 3.5, -3.75);
      const d2 = add(M.box(half, 7, 0.2, 0x8fa3b8), mid + half / 2, y + 3.5, -3.75);
      add(M.box(0.25, buttonY + 0.6, 0.25, 0x868e96), buttonX, y + (buttonY + 0.6) / 2, -0.9);
      add(M.box(1.1, 1.5, 0.3, 0xdee2e6), buttonX, y + buttonY, -0.8);
      const button = add(M.sph(0.42, 0xe03131), buttonX, y + buttonY, -0.6);
      G.elevator = { x0, x1, y, to, open: false, anim: 0, half, mid, d1, d2, button, bx0: buttonX - 0.6, bx1: buttonX + 0.6, by0: y + buttonY - 0.7, by1: y + buttonY + 0.7 };
    },
  };
  return L;
}

// ---------- HUD a obrazovky
function drawHud() {
  let h = '';
  for (let i = 0; i < G.cfg.hearts; i++) h += i < G.hearts ? '♥' : '<span class="lost">♥</span>';
  $('hud-hearts').innerHTML = h;
  $('hud-seeds').textContent = `${G.seeds}/${G.seedsTotal}`;
}
let toastTimer = 0;
function toast(text, ms = 1100) {
  $('toast').textContent = text;
  $('toast').classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.add('hidden'), ms);
}
const SCREENS = ['title', 'select', 'comic', 'pause', 'win'];
function show(name) {
  for (const s of SCREENS) $('screen-' + s).classList.toggle('hidden', s !== name);
  const playing = name === null;
  $('hud').classList.toggle('hidden', !playing && name !== 'pause');
  $('touch').classList.toggle('hidden', !(playing && TOUCH));
  document.body.classList.toggle('playing', playing);
  if (!playing) $('hint').classList.add('hidden');
}

// ---------- fyzika
const overlap = (p, s) => p.x + p.w / 2 > s.x0 && p.x - p.w / 2 < s.x1 && p.y + p.h > s.y0 && p.y < s.y1;
const boxHit = (ax0, ay0, ax1, ay1, bx0, by0, bx1, by1) => ax1 > bx0 && ax0 < bx1 && ay1 > by0 && ay0 < by1;

function movePlayer(dt) {
  const p = G.player, cfg = G.cfg;
  const ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  p.vx += (ax * cfg.speed - p.vx) * Math.min(1, dt * (p.onGround ? 14 : 8));
  if (ax) p.face = ax;
  p.vy = Math.max(-30, p.vy - GRAVITY * dt);
  if (consume('jump')) p.jumpBuf = 0.12;
  if (p.jumpBuf > 0 && p.coyote > 0) {
    p.vy = cfg.jump; p.jumpBuf = 0; p.coyote = 0; sfx.jump();
  }
  p.jumpBuf -= dt;
  if (!keys.jump && p.vy > 5 && !p.bounced) p.vy -= 60 * dt;

  p.x += p.vx * dt;
  for (const s of G.solids) {
    if (!overlap(p, s)) continue;
    // nízký schod křeček vyběhne sám
    if (p.onGround && s.y1 - p.y <= 0.8) {
      const oldY = p.y;
      p.y = s.y1;
      if (!G.solids.some((o) => overlap(p, o))) continue;
      p.y = oldY;
    }
    p.x = p.vx > 0 ? s.x0 - p.w / 2 : s.x1 + p.w / 2;
    p.vx = 0;
  }
  p.y += p.vy * dt;
  p.onGround = false;
  for (const s of G.solids) {
    if (!overlap(p, s)) continue;
    if (p.vy <= 0) {
      p.y = s.y1;
      if (s.bouncy) { p.vy = cfg.jump * 1.45; p.bounced = true; sfx.bounce(); }
      else { p.vy = 0; p.onGround = true; p.bounced = false; }
    } else {
      p.y = s.y0 - p.h;
      p.vy = 0;
    }
  }
  p.coyote = p.onGround ? 0.1 : p.coyote - dt;
}

function hurt() {
  const p = G.player;
  if (p.inv > 0 || G.state !== 'play') return;
  G.hearts--; G.hits++;
  p.inv = 1.6; p.vy = 8; p.vx = -p.face * 6;
  sfx.hit();
  drawHud();
  if (G.hearts <= 0) die();
}

function die() {
  G.state = 'dead';
  toast('Au! Zkusíme to znovu.', 1300);
  setTimeout(() => {
    if (!G || G.state !== 'dead') return;
    const p = G.player;
    p.x = G.cp.x; p.y = G.cp.y; p.vx = p.vy = 0; p.inv = 2;
    G.hearts = G.cfg.hearts;
    drawHud();
    G.state = 'play';
  }, 1300);
}

function burst(x, y, color, n = 8) {
  for (let i = 0; i < n; i++) {
    const m = M.sph(0.09 + Math.random() * 0.08, color);
    m.position.set(x, y, 0);
    levelRoot.add(m);
    const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 4;
    G.bits.push({ m, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 3, life: 0.5 });
  }
}

function killEnemy(e) {
  e.dead = true;
  levelRoot.remove(e.mesh);
  if (e.thread) levelRoot.remove(e.thread);
  burst(e.x, e.y + e.h / 2, e.big ? 0x6b3f2a : 0x3b3340, 10);
  sfx.pop();
}

function update(dt) {
  const p = G.player;
  G.time += dt;
  movePlayer(dt);
  p.inv -= dt; p.spinCd -= dt; p.shootCd -= dt; p.spin -= dt;

  if (consume('shoot') && p.shootCd <= 0) {
    p.shootCd = 0.28;
    const m = M.makeShot();
    levelRoot.add(m);
    G.shots.push({ x: p.x + p.face * 0.5, y: p.y + 0.4, vx: p.face * 19, life: 1.1, m });
    sfx.shoot();
  }
  if (consume('spin') && p.spinCd <= 0) { p.spin = 0.5; p.spinCd = 0.9; sfx.spin(); }

  // semínka v letu
  for (const s of G.shots) {
    s.x += s.vx * dt; s.life -= dt;
    s.m.position.set(s.x, s.y, 0);
    let gone = s.life <= 0;
    if (!gone) for (const e of G.enemies) {
      if (e.dead || !boxHit(s.x - 0.2, s.y - 0.15, s.x + 0.2, s.y + 0.15, e.x - e.w / 2, e.y, e.x + e.w / 2, e.y + e.h)) continue;
      gone = true;
      if (--e.hp <= 0) killEnemy(e); else { e.flash = 0.15; sfx.pop(); }
      break;
    }
    const el = G.elevator;
    if (!gone && el && !el.open && boxHit(s.x - 0.2, s.y - 0.15, s.x + 0.2, s.y + 0.15, el.bx0, el.by0, el.bx1, el.by1)) {
      gone = true; el.open = true; el.button.material.color.set(0x2f9e44); sfx.ding();
    }
    if (!gone && G.solids.some((o) => s.x > o.x0 && s.x < o.x1 && s.y > o.y0 && s.y < o.y1)) gone = true;
    if (gone) { s.dead = true; levelRoot.remove(s.m); burst(s.x, s.y, 0xf0dfa6, 3); }
  }
  G.shots = G.shots.filter((s) => !s.dead);

  // pavouci
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.t += dt;
    if (e.type === 'spider') {
      e.x += e.dir * G.cfg.enemySpeed * (e.big ? 0.75 : 1) * dt;
      if (e.x < e.minX) { e.x = e.minX; e.dir = 1; }
      if (e.x > e.maxX) { e.x = e.maxX; e.dir = -1; }
    } else {
      const k = (Math.sin(e.t * G.cfg.enemySpeed * 0.6) + 1) / 2;
      e.y = e.yBot + (e.yTop - e.yBot - 1.5) * k * k;
      const len = e.yTop - (e.y + 0.8);
      e.thread.scale.y = Math.max(0.01, len);
      e.thread.position.y = e.y + 0.8 + len / 2;
    }
    e.mesh.position.set(e.x, e.y, 0);
    e.mesh.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(e.t * 10 + i * 1.3) * 0.35; });
    if (boxHit(p.x - p.w / 2, p.y, p.x + p.w / 2, p.y + p.h, e.x - e.w / 2, e.y, e.x + e.w / 2, e.y + e.h)) {
      if (p.spin > 0) killEnemy(e);
      else if (p.vy < -2 && p.y > e.y + e.h * 0.45) { killEnemy(e); p.vy = 9; }
      else hurt();
    }
  }
  G.enemies = G.enemies.filter((e) => !e.dead);

  // nohy: nahoře, stín, dup, chvíli stojí, zvedne se
  for (const f of G.feet) {
    f.t += dt;
    const ph = (f.t % G.cfg.footPeriod) / G.cfg.footPeriod;
    const H = 11;
    let fy = H, sh = 0;
    if (ph < 0.4) { fy = H; f.slammed = false; }
    else if (ph < 0.68) { sh = (ph - 0.4) / 0.28; fy = H - sh * 2; }
    else if (ph < 0.74) { sh = 1; fy = (H - 2) * (1 - (ph - 0.68) / 0.06); }
    else if (ph < 0.9) { sh = 1; fy = 0; if (!f.slammed) { f.slammed = true; if (Math.abs(f.x - p.x) < 16) sfx.stomp(); } }
    else { fy = H * (ph - 0.9) / 0.1; }
    f.fy = fy;
    f.mesh.position.y = f.y + fy;
    f.shadow.material.opacity = sh * 0.35;
    f.shadow.scale.set(1.5 + sh * 1.7, 0.7 + sh * 0.7, 1);
    if (ph >= 0.68 && ph < 0.9 && boxHit(p.x - p.w / 2, p.y, p.x + p.w / 2, p.y + p.h, f.x - 2.4, f.y + fy, f.x + 3.2, f.y + fy + 1.5)) hurt();
  }

  // sbírání
  for (const k of G.pickups) {
    if (k.got || Math.abs(k.x - p.x) > 0.75 || Math.abs(k.y - (p.y + 0.4)) > 0.8) continue;
    k.got = true;
    levelRoot.remove(k.mesh);
    if (k.type === 'seed') { G.seeds++; sfx.seed(); }
    else { G.hearts = Math.min(G.cfg.hearts, G.hearts + 1); sfx.heal(); burst(k.x, k.y, 0xff4f7b, 6); }
    drawHud();
  }
  G.pickups = G.pickups.filter((k) => !k.got);

  for (const c of G.checkpoints) if (!c.done && p.x >= c.x && Math.abs(p.y - c.y) < 4) { c.done = true; G.cp = { x: c.x, y: c.y }; }

  // výtah
  const el = G.elevator;
  if (el) {
    if (el.open && el.anim < 1) el.anim = Math.min(1, el.anim + dt * 3);
    el.d1.position.x = el.mid - el.half / 2 - el.anim * el.half * 0.92;
    el.d2.position.x = el.mid + el.half / 2 + el.anim * el.half * 0.92;
    if (el.anim >= 0.6 && p.onGround && p.x > el.x0 && p.x < el.x1 + 2 && Math.abs(p.y - el.y) < 0.5) rideElevator();
  }

  if (p.y < G.minY) { G.hearts = 0; die(); }
  if (p.x >= G.finishX) win();

  const hint = G.hints.find((h) => p.x >= h.x0 && p.x <= h.x1);
  $('hint').classList.toggle('hidden', !hint);
  if (hint && $('hint').textContent !== hint.text) $('hint').textContent = hint.text;
  const mins = 7 * 60 + 40 + Math.floor(G.time / 3);
  $('hud-clock').textContent = `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`;
}

function rideElevator() {
  G.state = 'ride';
  setInputEnabled(false);
  $('hint').classList.add('hidden');
  $('fade').classList.remove('hidden');
  const steps = ['Výtah jede... 3', 'Výtah jede... 2', 'Výtah jede... 1', 'Přízemí. Cink!'];
  steps.forEach((t, i) => setTimeout(() => { if (G && G.state === 'ride') $('fade-text').textContent = t; }, i * 550));
  setTimeout(() => {
    if (!G || G.state !== 'ride') return;
    const p = G.player, to = G.elevator.to;
    p.x = to.x; p.y = to.y; p.vx = p.vy = 0;
    G.cp = { x: to.x, y: to.y };
    G.cam.x = p.x; G.cam.y = p.y + 2;
    G.elevator = null;
    sfx.ding();
    $('fade').classList.add('hidden');
    G.state = 'play';
    setInputEnabled(true);
  }, steps.length * 550 + 300);
}

function win() {
  G.state = 'win';
  setInputEnabled(false);
  sfx.win();
  const name = NAMES[G.kind];
  $('win-text').textContent = `${name} je venku z domu! Sídliště čeká v levelu 2, který se teprve staví.`;
  const secs = Math.round(G.time);
  $('win-stats').textContent = `Semínka: ${G.seeds} z ${G.seedsTotal} · Čas: ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} · Zásahy: ${G.hits}`;
  show('win');
}

// ---------- kreslení
function updateVisuals(dt) {
  const p = G.player, m = G.mesh, inner = m.userData.inner;
  m.position.set(p.x, p.y, 0);
  const target = p.face * 1.05;
  m.rotation.y += (target - m.rotation.y) * Math.min(1, dt * 14);
  inner.rotation.y = p.spin > 0 ? inner.rotation.y + dt * 32 : 0;
  m.visible = !(p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0) || G.state !== 'play';
  const run = p.onGround && Math.abs(p.vx) > 1;
  inner.position.y = run ? Math.abs(Math.sin(G.time * 18)) * 0.07 : 0;
  m.userData.feet.forEach((f, i) => { f.position.y = 0.07 + (run ? Math.max(0, Math.sin(G.time * 22 + i * 1.6)) * 0.1 : 0); });
  const s = p.onGround ? 1 : 1 + Math.min(0.18, Math.abs(p.vy) * 0.012);
  m.scale.set(1 / s, s, 1 / s);

  // stín pod křečkem na nejbližší ploše pod ním
  let gy = -1e9;
  for (const o of G.solids) if (p.x > o.x0 && p.x < o.x1 && o.y1 <= p.y + 0.01 && o.y1 > gy) gy = o.y1;
  G.blob.visible = gy > -1e8 && p.y - gy < 6;
  G.blob.position.set(p.x, gy + 0.02, 0);
  const bs = Math.max(0.4, 1 - (p.y - gy) * 0.12);
  G.blob.scale.set(bs, bs, 1);

  for (const k of G.pickups) { k.mesh.rotation.y += dt * 3; k.mesh.position.y = k.y + Math.sin(G.time * 3 + k.x) * 0.08; }
  for (const b of G.bits) { b.life -= dt; b.vy -= 18 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; if (b.life <= 0) levelRoot.remove(b.m); }
  G.bits = G.bits.filter((b) => b.life > 0);

  const aspect = camera.aspect;
  const dist = 15.5 * Math.max(1, 1.5 / aspect);
  const tx = p.x + p.face * 1.8, ty = p.y + 2.1;
  G.cam.x += (tx - G.cam.x) * Math.min(1, dt * 4);
  G.cam.y += (ty - G.cam.y) * Math.min(1, dt * 5);
  camera.position.set(G.cam.x, G.cam.y + 1.6, dist);
  camera.lookAt(G.cam.x, G.cam.y, 0);
}

let last = performance.now();
function frame(now) {
  // Na pomalém zařízení se čas nezpomalí: delší snímek se dopočítá po menších krocích.
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (G) {
    for (let left = dt; left > 0.0001 && G.state === 'play'; left -= 1 / 60) update(Math.min(left, 1 / 60));
    if (G.state !== 'pause') updateVisuals(dt);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- ovládání obrazovek
let chosen = 'lili';
$('title-art').innerHTML = titleArt();
$('portrait-lili').innerHTML = portrait('lili');
$('portrait-faflik').innerHTML = portrait('faflik');
$('name-faflik').textContent = NAMES.faflik;
bindTouch($('touch'));

$('btn-play').onclick = () => { initAudio(); show('select'); };
document.querySelectorAll('.choice').forEach((b) => {
  b.onclick = () => {
    initAudio();
    chosen = b.dataset.kind;
    show('comic');
    playComic(introPanels(chosen, NAMES[chosen]), () => { startLevel(chosen); show(null); });
  };
});
$('btn-pause').onclick = () => {
  if (!G || G.state !== 'play') return;
  G.state = 'pause'; setInputEnabled(false); show('pause');
};
$('btn-resume').onclick = () => { G.state = 'play'; setInputEnabled(true); show(null); };
$('btn-quit').onclick = () => { G.state = 'over'; show('select'); };
$('btn-again').onclick = () => { startLevel(chosen); show(null); };
$('btn-other').onclick = () => show('select');
$('btn-mute').onclick = () => $('btn-mute').classList.toggle('off', toggleMute());
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (G && G.state === 'play') $('btn-pause').click();
    else if (G && G.state === 'pause') $('btn-resume').click();
  }
});

// pro ladění v konzoli
window.__game = { get state() { return G; }, tick: (dt) => { if (G && G.state === 'play') update(dt); }, start: (kind = 'lili') => { chosen = kind; startLevel(kind); show(null); } };
