import * as THREE from 'three';
import { keys, consume, bindTouch, setInputEnabled } from './input.js';
import { sfx, initAudio, toggleMute } from './audio.js';
import * as M from './models.js';
import * as A from './assets.js';
import { buildLevel1 } from './level1.js';
import { titleArt, portrait, introPanels, playComic } from './comic.js';

// Jména na jednom místě, ať se dají snadno opravit.
const NAMES = { lili: 'Lili', faflik: 'Faflík' };

// Lili je lehčí hra, Fáflík těžší.
const DIFF = {
  lili: { hearts: 5, enemySpeed: 1.6, footPeriod: 4.4, speed: 7.6, jump: 13.6 },
  faflik: { hearts: 3, enemySpeed: 2.6, footPeriod: 3.2, speed: 7.2, jump: 13.4 },
};
const GRAVITY = 34;
const HALF_WIDTH = 3.5;           // jak daleko od středu může křeček ve 3D do stran
const TOUCH = matchMedia('(pointer: coarse)').matches;
const $ = (id) => document.getElementById(id);
let MODE = '3d';                  // '3d' pohled zezadu, '2d' pohled z boku

// ---------- scéna
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
scene.add(new THREE.HemisphereLight(0xfff4e6, 0x9a8f88, 1.7));
const sun = new THREE.DirectionalLight(0xfff1dd, 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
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

// Povrchy kreslené do plátna: prkna, dlaždice, puntíkatá tapeta.
function surface(kind, hex) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const base = new THREE.Color(hex);
  const shade = (k) => '#' + base.clone().multiplyScalar(k).getHexString();
  g.fillStyle = shade(1);
  g.fillRect(0, 0, 256, 256);
  if (kind === 'wood') {
    for (let r = 0; r < 4; r++) {
      g.fillStyle = shade(0.92 + (r * 37 % 5) * 0.03);
      g.fillRect(0, r * 64, 256, 64);
      g.fillStyle = shade(0.72);
      g.fillRect(0, r * 64, 256, 3);
      g.fillRect((r * 97) % 256, r * 64, 3, 64);
      g.strokeStyle = shade(0.86);
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, r * 64 + 14 + i * 17); g.bezierCurveTo(80, r * 64 + 8 + i * 17, 170, r * 64 + 24 + i * 17, 256, r * 64 + 14 + i * 17); g.stroke(); }
    }
  } else if (kind === 'tile') {
    g.fillStyle = shade(1.06);
    g.fillRect(4, 4, 120, 120); g.fillRect(132, 132, 120, 120);
    g.fillStyle = shade(0.8);
    for (const v of [0, 128]) { g.fillRect(v, 0, 4, 256); g.fillRect(0, v, 256, 4); }
  } else {
    g.fillStyle = shade(1.07);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.beginPath(); g.arc(x * 64 + (y % 2 ? 48 : 16), y * 64 + 32, 7, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- stav hry
let G = null;

function startLevel(kind) {
  scene.remove(levelRoot);
  levelRoot = new THREE.Group();
  scene.add(levelRoot);
  const cfg = DIFF[kind];
  const is3d = MODE === '3d';
  G = {
    kind, cfg, is3d, state: 'play', time: 0,
    solids: [], faders: [], enemies: [], feet: [], pickups: [], shots: [], bits: [],
    checkpoints: [], hints: [], elevator: null, finishX: Infinity, minY: -100,
    hearts: cfg.hearts, seeds: 0, seedsTotal: 0, hits: 0,
    cp: { x: 0, y: 0 },
    player: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 0.8, h: 0.8, d: 0.8, face: 1, hx: 1, hz: 0, onGround: false, inv: 0, spin: 0, spinCd: 0, shootCd: 0, coyote: 0, jumpBuf: 0 },
    cam: { x: 0, y: 0, z: 0, lift: 0 },
  };
  const bg = is3d ? 0xcfd9e6 : 0x8fb9d9;
  scene.background = new THREE.Color(bg);
  scene.fog = is3d ? new THREE.Fog(bg, 45, 120) : null;
  camera.fov = is3d ? 55 : 42;
  camera.updateProjectionMatrix();
  document.body.classList.toggle('mode3d', is3d);

  buildLevel1(makeApi(G));
  // křeček vymodelovaný v Blenderu; kdyby soubor chyběl, poskládá se z koulí
  const body = A.instance(kind);
  if (body) {
    G.mesh = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(body);
    G.mesh.add(inner);
    G.mesh.userData = { inner, feet: [] };
  } else G.mesh = M.makeHamster(kind);
  G.mesh.traverse((o) => { o.castShadow = true; });
  levelRoot.add(G.mesh);
  G.blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2 }));
  G.blob.rotation.x = -Math.PI / 2;
  levelRoot.add(G.blob);
  const p = G.player;
  p.x = G.cp.x; p.y = G.cp.y;
  G.cam.x = p.x; G.cam.y = p.y + (is3d ? 0 : 2); G.cam.lift = p.y + 3.6;
  $('hud-name').textContent = NAMES[kind];
  drawHud();
  setInputEnabled(false);
  setInputEnabled(true);
}

// Pavouk z Blenderu s nohama, které se dají rozhýbat; bez souboru se poskládá z koulí.
function spiderMesh(big) {
  const src = A.instance(big ? 'tarantula' : 'spider');
  if (!src) return M.makeSpider(big);
  const g = new THREE.Group();
  src.scale.setScalar(big ? 1.3 : 0.9);
  g.add(src);
  const legs = [];
  src.traverse((c) => { if (c.name.startsWith('Leg')) legs.push({ node: c, base: c.quaternion.clone() }); });
  g.userData = { glbLegs: legs };
  return g;
}
const UP = new THREE.Vector3(0, 1, 0);
const tmpQ = new THREE.Quaternion();
function wiggleLegs(mesh, t) {
  const u = mesh.userData;
  if (u.glbLegs) u.glbLegs.forEach((l, i) => { l.node.quaternion.copy(l.base).premultiply(tmpQ.setFromAxisAngle(UP, Math.sin(t * 10 + i * 1.7) * 0.28)); });
  else u.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 10 + i * 1.3) * 0.35; });
}

function makeApi(G) {
  const add = (mesh, x, y, z = 0, shadow = true) => {
    mesh.position.set(x, y, z);
    if (shadow) mesh.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    levelRoot.add(mesh);
    return mesh;
  };
  const L = {
    THREE, M, hard: G.kind === 'faflik', touch: TOUCH, is3d: G.is3d,
    solid(x0, y0, x1, y1, color, o = {}) {
      const d = o.d ?? 3, z = o.z ?? 0;
      const s = { x0, y0, x1, y1, z0: z - d / 2, z1: z + d / 2, bouncy: !!o.bouncy };
      G.solids.push(s);
      if (o.hide) return s;   // jen kolize, vzhled obstará model
      const m = M.box(x1 - x0, y1 - y0, d, o.tex ? 0xffffff : color);
      if (o.tex) { m.material.map = surface(o.tex, color); m.material.map.repeat.set((x1 - x0) / 8, d / 8); }
      add(m, (x0 + x1) / 2, (y0 + y1) / 2, z);
      G.faders.push({ meshes: [m], box: [x0, y0, s.z0, x1, y1, s.z1] });
      return s;
    },
    decorBox(x0, y0, x1, y1, depth, color, z = 0) {
      const m = add(M.box(x1 - x0, y1 - y0, depth, color), (x0 + x1) / 2, (y0 + y1) / 2, z);
      G.faders.push({ meshes: [m], box: [x0, y0, z - depth / 2, x1, y1, z + depth / 2] });
      return m;
    },
    // hotový model natažený do kvádru; když chybí, postaví se obyčejná krabice
    model(name, x0, y0, x1, y1, o = {}) {
      const d = o.d ?? 3, z = o.z ?? 0;
      const src = A.instance(name);
      if (!src) return L.decorBox(x0, y0, x1, y1, d, o.tint ?? o.color ?? 0xd8d2c8, z);
      if (o.tint !== undefined) A.tint(src, o.tint);
      const g = A.fitTo(src, x0, y0, z - d / 2, x1, y1, z + d / 2, o.rot ?? 0, !!o.uniform);
      const meshes = [];
      g.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; meshes.push(c); } });
      levelRoot.add(g);
      if (!o.flat) G.faders.push({ meshes, box: [x0, y0, z - d / 2, x1, y1, z + d / 2] });
      return g;
    },
    decor: add,
    wall(x0, x1, y0, y1, color, tex) {
      const make = () => {
        const mat = new THREE.MeshLambertMaterial({ color: tex ? 0xffffff : color });
        if (tex) { mat.map = surface(tex, color); mat.map.repeat.set((x1 - x0) / 6, (y1 - y0) / 6); }
        const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), mat);
        m.receiveShadow = true;
        return m;
      };
      add(make(), (x0 + x1) / 2, (y0 + y1) / 2, -4, false);
      // při pohledu zezadu je vidět i protější stěna
      if (G.is3d) add(make(), (x0 + x1) / 2, (y0 + y1) / 2, 4, false).rotation.y = Math.PI;
    },
    label(text, x, y, z, opts) { return add(M.makeLabel(text, opts), x, y, z, false); },
    start(x, y) { G.cp = { x, y }; },
    checkpoint(x, y) { G.checkpoints.push({ x, y, done: false }); },
    hint(x0, x1, text) { G.hints.push({ x0, x1, text }); },
    finish(x) { G.finishX = x; },
    bounds(minY) { G.minY = minY; },
    seed(x, y) { G.seedsTotal++; G.pickups.push({ type: 'seed', x, y, mesh: add(M.makeSeed(), x, y, 0) }); },
    carrot(x, y) {
      let mesh = M.makeCarrot();
      const src = A.instance('carrot');
      if (src) {
        mesh = new THREE.Group();
        const fit = A.fitTo(src, -0.3, -0.45, -0.3, 0.3, 0.45, 0.3, 0, true);
        fit.rotation.z = 0.5;
        mesh.add(fit);
      }
      G.pickups.push({ type: 'carrot', x, y, mesh: add(mesh, x, y, 0) });
    },
    spider(x, y, minX, maxX, big = false) {
      const mesh = add(spiderMesh(big), x, y, 0);
      if (G.is3d) mesh.rotation.y = -Math.PI / 2;
      G.enemies.push({ type: 'spider', x, y, z: 0, minX, maxX, dir: -1, big, hp: big ? 2 : 1, w: big ? 1.5 : 1, h: big ? 1.2 : 0.8, mesh, t: Math.random() * 6 });
    },
    dangler(x, yTop, yBot) {
      const thread = add(M.box(0.04, 1, 0.04, 0xffffff), x, yTop, 0, false);
      const mesh = add(spiderMesh(false), x, yBot, 0);
      if (G.is3d) mesh.rotation.y = -Math.PI / 2;
      G.enemies.push({ type: 'dangler', x, y: yBot, z: 0, yTop, yBot, big: false, hp: 1, w: 1, h: 0.8, mesh, thread, t: Math.random() * 6 });
    },
    foot(x, y, phase) {
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 }));
      shadow.rotation.x = -Math.PI / 2;
      add(shadow, x + 0.3, y + 0.04, 0, false);
      const colors = [0x2f6fb5, 0xd9480f, 0x2b8a3e, 0x862e9c];
      const color = colors[G.feet.length % 4];
      let mesh = M.makeFoot(color);
      const shoe = A.instance('sneaker');
      if (shoe) {
        mesh = new THREE.Group();
        mesh.add(A.fitTo(A.tint(shoe, color), -2.4, 0, -1.1, 3.2, 1.6, 1.1));
        const leg = M.cyl(0.8, 30, 0x34506e);
        leg.position.set(-1.3, 16.3, 0);
        mesh.add(leg);
      }
      G.feet.push({ x, y, z: 0, t: phase * G.cfg.footPeriod, fy: 20, slammed: false, shadow, mesh: add(mesh, x, y + 20, 0) });
    },
    elevator({ x0, x1, y, buttonX, buttonY, to }) {
      const mid = (x0 + x1) / 2, half = (x1 - x0) / 2;
      add(M.box(x1 - x0 + 1, 7.6, 0.2, 0x5e7389), mid, y + 3.8, -3.95);
      add(M.box(x1 - x0, 7, 0.2, 0x2b2f36), mid, y + 3.5, -3.88);
      const d1 = add(M.box(half, 7, 0.2, 0x9fb3c8), mid - half / 2, y + 3.5, -3.75);
      const d2 = add(M.box(half, 7, 0.2, 0x8fa3b8), mid + half / 2, y + 3.5, -3.75);
      add(M.box(0.25, buttonY + 0.6, 0.25, 0x868e96), buttonX, y + (buttonY + 0.6) / 2, -0.9);
      add(M.box(1.1, 1.5, G.is3d ? 2.4 : 0.3, 0xdee2e6), buttonX, y + buttonY, -0.8);
      const button = add(M.sph(0.42, 0xe03131), buttonX - (G.is3d ? 0.5 : 0), y + buttonY, G.is3d ? -0.8 : -0.6);
      G.elevator = { x0, x1, y, to, open: false, anim: 0, half, mid, d1, d2, button, box: [buttonX - 0.6, y + buttonY - 0.7, -3.2, buttonX + 0.6, y + buttonY + 0.7, 1.8] };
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

// ---------- fyzika: všechno jsou kvádry [x0, y0, z0, x1, y1, z1]
const hit = (a, b) => a[3] > b[0] && a[0] < b[3] && a[4] > b[1] && a[1] < b[4] && a[5] > b[2] && a[2] < b[5];
const playerBox = (p) => [p.x - p.w / 2, p.y, p.z - p.d / 2, p.x + p.w / 2, p.y + p.h, p.z + p.d / 2];
const enemyBox = (e) => [e.x - e.w / 2, e.y, e.z - e.w / 2, e.x + e.w / 2, e.y + e.h, e.z + e.w / 2];
const overlap = (p, s) => p.x + p.w / 2 > s.x0 && p.x - p.w / 2 < s.x1 && p.y + p.h > s.y0 && p.y < s.y1 && p.z + p.d / 2 > s.z0 && p.z - p.d / 2 < s.z1;

// Protne úsečka a→b kvádr? Používá se na zprůhlednění věcí mezi kamerou a křečkem.
function segmentHits(a, b, box) {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i];
    if (Math.abs(d) < 1e-6) { if (a[i] < box[i] || a[i] > box[i + 3]) return false; continue; }
    let n = (box[i] - a[i]) / d, f = (box[i + 3] - a[i]) / d;
    if (n > f) [n, f] = [f, n];
    t0 = Math.max(t0, n); t1 = Math.min(t1, f);
    if (t0 > t1) return false;
  }
  return true;
}

// nízký schod křeček vyběhne sám
function stepUp(p, s) {
  if (!p.onGround || s.y1 - p.y > 0.8) return false;
  const oldY = p.y;
  p.y = s.y1;
  if (!G.solids.some((o) => overlap(p, o))) return true;
  p.y = oldY;
  return false;
}

function movePlayer(dt) {
  const p = G.player, cfg = G.cfg;
  let ix, iz = 0;
  if (G.is3d) {
    ix = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    iz = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  } else ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const len = Math.hypot(ix, iz);
  if (len > 0) { ix /= len; iz /= len; p.hx = ix; p.hz = iz; if (ix) p.face = Math.sign(ix); }
  const k = Math.min(1, dt * (p.onGround ? 14 : 8));
  p.vx += (ix * cfg.speed - p.vx) * k;
  p.vz += (iz * cfg.speed - p.vz) * k;
  p.vy = Math.max(-30, p.vy - GRAVITY * dt);

  const jumpPressed = consume('jump'), upPressed = consume('up');
  if (jumpPressed || (!G.is3d && upPressed)) p.jumpBuf = 0.12;
  if (p.jumpBuf > 0 && p.coyote > 0) { p.vy = cfg.jump; p.jumpBuf = 0; p.coyote = 0; sfx.jump(); }
  p.jumpBuf -= dt;
  const held = keys.jump || (!G.is3d && keys.up);
  if (!held && p.vy > 5 && !p.bounced) p.vy -= 60 * dt;

  p.x += p.vx * dt;
  for (const s of G.solids) {
    if (!overlap(p, s) || stepUp(p, s)) continue;
    p.x = p.vx > 0 ? s.x0 - p.w / 2 : s.x1 + p.w / 2;
    p.vx = 0;
  }
  if (G.is3d) {
    p.z += p.vz * dt;
    if (Math.abs(p.z) > HALF_WIDTH) { p.z = Math.sign(p.z) * HALF_WIDTH; p.vz = 0; }
    for (const s of G.solids) {
      if (!overlap(p, s) || stepUp(p, s)) continue;
      p.z = p.vz > 0 ? s.z0 - p.d / 2 : s.z1 + p.d / 2;
      p.vz = 0;
    }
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
  p.inv = 1.6; p.vy = 8; p.vx = -p.hx * 6; p.vz = -p.hz * 6;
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
    p.x = G.cp.x; p.y = G.cp.y; p.z = 0; p.vx = p.vy = p.vz = 0; p.inv = 2;
    G.hearts = G.cfg.hearts;
    drawHud();
    G.state = 'play';
  }, 1300);
}

function burst(x, y, z, color, n = 8) {
  for (let i = 0; i < n; i++) {
    const m = M.sph(0.09 + Math.random() * 0.08, color);
    m.position.set(x, y, z);
    levelRoot.add(m);
    const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 4;
    G.bits.push({ m, vx: Math.cos(a) * sp, vy: Math.random() * 5 + 3, vz: Math.sin(a) * sp, life: 0.5 });
  }
}

function killEnemy(e) {
  e.dead = true;
  levelRoot.remove(e.mesh);
  if (e.thread) levelRoot.remove(e.thread);
  burst(e.x, e.y + e.h / 2, e.z, e.big ? 0x6b3f2a : 0x3b3340, 10);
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
    const dx = G.is3d ? p.hx : p.face, dz = G.is3d ? p.hz : 0;
    m.rotation.y = Math.atan2(-dz, dx);
    levelRoot.add(m);
    G.shots.push({ x: p.x + dx * 0.5, y: p.y + 0.4, z: p.z + dz * 0.5, vx: dx * 19, vz: dz * 19, life: 1.1, m });
    sfx.shoot();
  }
  if (consume('spin') && p.spinCd <= 0) { p.spin = 0.5; p.spinCd = 0.9; sfx.spin(); }

  // semínka v letu
  for (const s of G.shots) {
    s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
    s.m.position.set(s.x, s.y, s.z);
    const sb = [s.x - 0.2, s.y - 0.15, s.z - 0.25, s.x + 0.2, s.y + 0.15, s.z + 0.25];
    let gone = s.life <= 0 || Math.abs(s.z) > 4;
    if (!gone) for (const e of G.enemies) {
      if (e.dead || !hit(sb, enemyBox(e))) continue;
      gone = true;
      if (--e.hp <= 0) killEnemy(e); else sfx.pop();
      break;
    }
    const el = G.elevator;
    if (!gone && el && !el.open && hit(sb, el.box)) {
      gone = true; el.open = true; el.button.material.color.set(0x2f9e44); sfx.ding();
    }
    if (!gone && G.solids.some((o) => s.x > o.x0 && s.x < o.x1 && s.y > o.y0 && s.y < o.y1 && s.z > o.z0 && s.z < o.z1)) gone = true;
    if (gone) { s.dead = true; levelRoot.remove(s.m); burst(s.x, s.y, s.z, 0xf0dfa6, 3); }
  }
  G.shots = G.shots.filter((s) => !s.dead);

  // pavouci
  const pb = playerBox(p);
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.t += dt;
    if (e.type === 'spider') {
      e.x += e.dir * G.cfg.enemySpeed * (e.big ? 0.75 : 1) * dt;
      if (e.x < e.minX) { e.x = e.minX; e.dir = 1; }
      if (e.x > e.maxX) { e.x = e.maxX; e.dir = -1; }
      // ve 3D se pavouk pomalu stáčí za křečkem, jinak by šel jen obejít
      if (G.is3d && Math.abs(e.x - p.x) < 14 && Math.abs(e.y - p.y) < 3) {
        const dz = THREE.MathUtils.clamp(p.z, -3, 3) - e.z;
        e.z += Math.sign(dz) * Math.min(Math.abs(dz), G.cfg.enemySpeed * 0.55 * dt);
      }
    } else {
      const k = (Math.sin(e.t * G.cfg.enemySpeed * 0.6) + 1) / 2;
      e.y = e.yBot + (e.yTop - e.yBot - 1.5) * k * k;
      const len = e.yTop - (e.y + 0.8);
      e.thread.scale.y = Math.max(0.01, len);
      e.thread.position.y = e.y + 0.8 + len / 2;
    }
    e.mesh.position.set(e.x, e.y, e.z);
    wiggleLegs(e.mesh, e.t);
    if (hit(pb, enemyBox(e))) {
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
    if (ph < 0.4) {
      f.slammed = false;
      // ve 3D noha míří tam, kde křeček zrovna je; jakmile se objeví stín, už se nehne
      if (G.is3d) f.z += (THREE.MathUtils.clamp(p.z, -2.6, 2.6) - f.z) * Math.min(1, dt * 3);
    }
    else if (ph < 0.68) { sh = (ph - 0.4) / 0.28; fy = H - sh * 2; }
    else if (ph < 0.74) { sh = 1; fy = (H - 2) * (1 - (ph - 0.68) / 0.06); }
    else if (ph < 0.9) { sh = 1; fy = 0; if (!f.slammed) { f.slammed = true; if (Math.abs(f.x - p.x) < 16) sfx.stomp(); } }
    else { fy = H * (ph - 0.9) / 0.1; }
    f.fy = fy;
    f.mesh.position.set(f.x, f.y + fy, f.z);
    f.shadow.position.z = f.z;
    f.shadow.material.opacity = sh * 0.4;
    f.shadow.scale.set(1.5 + sh * 1.7, 0.7 + sh * 0.7, 1);
    if (ph >= 0.68 && ph < 0.9 && hit(pb, [f.x - 2.4, f.y + fy, f.z - 1.2, f.x + 3.2, f.y + fy + 1.5, f.z + 1.2])) hurt();
  }

  // sbírání
  for (const k of G.pickups) {
    if (k.got || Math.abs(k.x - p.x) > 0.75 || Math.abs(k.y - (p.y + 0.4)) > 0.8 || Math.abs(p.z) > 0.95) continue;
    k.got = true;
    levelRoot.remove(k.mesh);
    if (k.type === 'seed') { G.seeds++; sfx.seed(); }
    else { G.hearts = Math.min(G.cfg.hearts, G.hearts + 1); sfx.heal(); burst(k.x, k.y, 0, 0xff4f7b, 6); }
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
    p.x = to.x; p.y = to.y; p.z = 0; p.vx = p.vy = p.vz = 0;
    G.cp = { x: to.x, y: to.y };
    G.cam.x = p.x; G.cam.y = p.y + (G.is3d ? 0 : 2); G.cam.z = 0; G.cam.lift = p.y + 3.6;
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
  m.position.set(p.x, p.y, p.z);
  // model se dívá k +z; ve 2D ho natočíme tři čtvrtě k divákovi, ve 3D přesně po směru běhu
  const target = G.is3d ? Math.atan2(p.hx, p.hz) : p.face * 1.05;
  let diff = target - m.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  m.rotation.y += diff * Math.min(1, dt * 14);
  inner.rotation.y = p.spin > 0 ? inner.rotation.y + dt * 32 : 0;
  m.visible = !(p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0) || G.state !== 'play';
  const run = p.onGround && Math.hypot(p.vx, p.vz) > 1;
  inner.position.y = run ? Math.abs(Math.sin(G.time * 18)) * 0.07 : 0;
  m.userData.feet.forEach((f, i) => { f.position.y = 0.07 + (run ? Math.max(0, Math.sin(G.time * 22 + i * 1.6)) * 0.1 : 0); });
  const s = p.onGround ? 1 : 1 + Math.min(0.18, Math.abs(p.vy) * 0.012);
  m.scale.set(1 / s, s, 1 / s);

  // stín pod křečkem na nejbližší ploše pod ním
  const topAt = (x, z, maxY) => {
    let gy = -1e9;
    for (const o of G.solids) if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && o.y1 <= maxY && o.y1 > gy) gy = o.y1;
    return gy;
  };
  const gy = topAt(p.x, p.z, p.y + 0.01);
  G.blob.visible = gy > -1e8 && p.y - gy < 6;
  G.blob.position.set(p.x, gy + 0.03, p.z);
  const bs = Math.max(0.4, 1 - (p.y - gy) * 0.12);
  G.blob.scale.set(bs, bs, 1);

  for (const k of G.pickups) { k.mesh.rotation.y += dt * 3; k.mesh.position.y = k.y + Math.sin(G.time * 3 + k.x) * 0.08; }
  for (const b of G.bits) { b.life -= dt; b.vy -= 18 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; if (b.life <= 0) levelRoot.remove(b.m); }
  G.bits = G.bits.filter((b) => b.life > 0);

  const c = G.cam;
  if (G.is3d) {
    // kamera za křečkem, dívá se po směru cesty
    c.x += (p.x - c.x) * Math.min(1, dt * 7);
    c.y += (p.y - c.y) * Math.min(1, dt * 5);
    c.z += (p.z * 0.65 - c.z) * Math.min(1, dt * 5);
    const back = 7.5 * Math.max(1, 1.25 / camera.aspect);
    const cx = c.x - back;
    // ať kamera nevjede do schodů nebo nábytku za zády
    const under = topAt(cx, c.z, c.y + 8);
    const lift = Math.max(c.y + 3.6, under + 1.6);
    c.lift += (lift - c.lift) * Math.min(1, dt * 6);
    camera.position.set(cx, c.lift, c.z);
    camera.lookAt(c.x + 5, c.y + 1.1, p.z * 0.85);
    // co stojí mezi kamerou a křečkem, zprůhlední
    const from = [cx, c.lift, c.z], to = [p.x - 0.5, p.y + 0.6, p.z];
    for (const f of G.faders) {
      const blocks = f.box[3] > cx - 1 && f.box[0] < p.x && f.box[4] > p.y + 0.5 && segmentHits(from, to, f.box);
      const want = blocks ? 0.18 : 1;
      if ((f.now ?? 1) === want) continue;
      f.now = (f.now ?? 1) + (want - (f.now ?? 1)) * Math.min(1, dt * 10);
      if (Math.abs(f.now - want) < 0.02) f.now = want;
      for (const mesh of f.meshes) {
        mesh.castShadow = want === 1;
        for (const mat of [].concat(mesh.material)) {
          const wasTransparent = mat.transparent;
          mat.transparent = f.now < 1;
          mat.opacity = f.now;
          if (wasTransparent !== mat.transparent) mat.needsUpdate = true;
        }
      }
    }
  } else {
    const dist = 15.5 * Math.max(1, 1.5 / camera.aspect);
    c.x += (p.x + p.face * 1.8 - c.x) * Math.min(1, dt * 4);
    c.y += (p.y + 2.1 - c.y) * Math.min(1, dt * 5);
    camera.position.set(c.x, c.y + 1.6, dist);
    camera.lookAt(c.x, c.y, 0);
  }
  sun.position.set(p.x - 9, p.y + 24, 13);
  sun.target.position.set(p.x + (G.is3d ? 8 : 0), p.y, 0);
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
scene.background = new THREE.Color(0x8fb9d9);
$('title-art').innerHTML = titleArt();
$('portrait-lili').innerHTML = portrait('lili');
$('portrait-faflik').innerHTML = portrait('faflik');
$('name-faflik').textContent = NAMES.faflik;
bindTouch($('touch'));

function setMode(mode) {
  MODE = mode;
  document.querySelectorAll('.mode').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
}
document.querySelectorAll('.mode').forEach((b) => { b.onclick = () => setMode(b.dataset.mode); });

$('btn-play').onclick = () => { initAudio(); show('select'); };
A.preload().finally(() => { $('btn-play').disabled = false; $('btn-play').textContent = 'Hrát'; window.__ready = true; });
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
window.__game = {
  get state() { return G; },
  tick: (dt) => { if (G && G.state === 'play') update(dt); },
  start: (kind = 'lili', mode = MODE) => { setMode(mode); chosen = kind; startLevel(kind); show(null); },
};
