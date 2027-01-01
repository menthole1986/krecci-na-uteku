import * as THREE from 'three';
import { keys, axis, axis2, look, consume, set as setKey, bindTouch, bindJoystick, bindLook, setInputEnabled } from './input.js';
import { quietly, sfx, initAudio, toggleMute } from './audio.js';
import * as M from './models.js';
import * as A from './assets.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildLevel1 } from './level1.js';
import { buildWorld1 } from './world1.js';
import { buildWorld2 } from './world2.js';
import { buildWorld3 } from './world3.js';
import { buildWorld4 } from './world4.js';
import { buildWorld5 } from './world5.js';
import { buildSide2, buildSide3, buildSide4, buildSide5 } from './levels2d.js';
import { titleArt, portrait, introPanels, levelPanels, tripPanels, playComic } from './comic.js';
import * as HDFX from './hdfx.js';
import { HD } from './hdset.js';
import { bindGfx } from './hdmenu.js';
import * as PPL from './hdpeople.js';
import * as LIFE from './hdlife.js';
import * as FAM from './hdfamily.js';
import { hazards } from './hdhazards.js';
import { buildBonus1, buildBonus1Intro } from './bonus1.js';
import { buildBonus2 } from './bonus2.js';
import { buildBonus3 } from './bonus3.js';
import { buildBonus4 } from './bonus4.js';
import { buildBonus5 } from './bonus5.js';
import { buildBonus6 } from './bonus6.js';
import { buildBonus7 } from './bonus7.js';
import { buildBonus8 } from './bonus8.js';
import { buildBonus9 } from './bonus9.js';
import { addScenes } from './story.js';
import * as RW from './rewards.js';
import { dress } from './rewards.js';
import * as MENU from './menu.js';
import * as SND from './hdsound.js';
import * as PHOTO from './hdphoto.js';
import * as DUO from './hdduo.js';
import { net } from './hdnet.js';
import * as LOBBY from './hdlobby.js';
import { buildBonus10 } from './bonus10.js';
import { buildBonus11 } from './bonus11.js';
import { buildBonus12 } from './bonus12.js';
import { buildBonus13 } from './bonus13.js';
import { buildBonus14 } from './bonus14.js';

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
let LEVEL = 1;
// Číslo verze je vidět na úvodní obrazovce. Při každé změně hry ho zvyš: prostřední číslo za nový level
// nebo větší novinku, poslední za úpravy a opravy. Píše ho skript, takže ukazuje to, co se opravdu načetlo.
const VERSION = 'HD 2.1';
document.getElementById('version').textContent = `verze ${VERSION}`;
let SECTION = 'story';            // 'story' je příběh, 'bonus' jsou levely navíc
const BONUS_INTRO = 100, BONUS1 = 101;   // bonusové levely mají čísla od 100, jsou jen ve 3D
// bonusy 2 až 8: stavba levelu a otázka u výběru křečka
const BONUSES = {
  102: [buildBonus2, 'Kdo půjde na zahradu?'], 103: [buildBonus3, 'Kdo poleze na stromeček?'], 104: [buildBonus4, 'Kdo bude bruslit?'],
  105: [buildBonus5, 'Kdo postaví hamburger?'], 106: [buildBonus6, 'Za koho budeš závodit?'],
  107: [buildBonus7, 'Kdo pojede na lyžích?'], 108: [buildBonus8, 'Kdo poletí?'],
  109: [buildBonus9, 'Kdo bude kapitán ponorky?'], 110: [buildBonus10, 'Kdo půjde v noci pro dárek?'], 111: [buildBonus11, 'Kdo bude pirátský kapitán?'], 112: [buildBonus12, 'Kdo poletí na Měsíc?'],
  113: [buildBonus13, 'Kdo povede kapelu?'], 114: [buildBonus14, 'Kdo pojede na horské dráze?'],
};
let BONUS = BONUS1;               // který bonus se právě hraje
const LEVELS = 5;
const LEVEL_NAMES = ['Dům', 'Sídliště', 'Tramvaj', 'Park a škola', 'Cesta domů'];

// ---------- scéna
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.95;
// měkké světlo z okolí, aby materiály nebyly ploché
const makeEnv = () => new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const roomEnv = scene.environment = makeEnv();
scene.environmentIntensity = 0.3;
const hemi = new THREE.HemisphereLight(0xfff4e6, 0x8d8078, 0.55);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe9cc, 1.9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
// slabé světlo z druhé strany, aby protější stěna ve 3D nebyla černá
const fill = new THREE.DirectionalLight(0xdde8ff, 0.7);
fill.position.set(-3, 6, -9);
scene.add(fill);
let levelRoot = new THREE.Group();
scene.add(levelRoot);

let G = null;   // běžící hra

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(HDFX.pixelRatio());
  renderer.setSize(w, h, false);
  camera.aspect = (DUO.isSplit() ? w / 2 : w) / h;
  // na výšku je potřeba širší záběr, jinak by ve 3D nebyly vidět stěny chodby
  if (G) camera.fov = G.is3d ? (camera.aspect < 1 ? 78 : 55) : 42;
  camera.updateProjectionMatrix();
}
HDFX.init({ renderer, scene, camera, sun, fill, hemi, roomEnv, resize });
addEventListener('resize', resize);
resize();

// Povrchy kreslené do plátna: prkna, dlaždice, tapeta, omítka.
function surface(kind, hex) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const base = new THREE.Color(hex);
  const shade = (k) => '#' + base.clone().multiplyScalar(k).getHexString();
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = shade(1);
  g.fillRect(0, 0, S, S);
  if (kind === 'wood') {
    for (let r = 0; r < 4; r++) {
      const y = r * 128;
      g.fillStyle = shade(0.9 + rnd() * 0.14);
      g.fillRect(0, y, S, 128);
      // léta dřeva
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = shade(0.8 + rnd() * 0.12);
        g.globalAlpha = 0.5;
        g.lineWidth = 1 + rnd() * 1.5;
        const yy = y + 6 + rnd() * 116, bend = (rnd() - 0.5) * 16;
        g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(S * 0.3, yy + bend, S * 0.7, yy - bend, S, yy); g.stroke();
      }
      g.globalAlpha = 1;
      g.fillStyle = shade(0.6);
      g.fillRect(0, y, S, 4);
      g.fillRect(Math.floor(rnd() * S), y, 4, 128);
    }
  } else if (kind === 'tile') {
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
      g.fillStyle = shade((tx + ty) % 2 ? 1.05 : 0.95);
      g.fillRect(tx * 256 + 4, ty * 256 + 4, 248, 248);
    }
    for (let i = 0; i < 2600; i++) { g.fillStyle = shade(0.82 + rnd() * 0.3); g.globalAlpha = 0.35; g.fillRect(rnd() * S, rnd() * S, 2, 2); }
    g.globalAlpha = 1;
    g.fillStyle = shade(0.7);
    for (const v of [0, 256]) { g.fillRect(v - 3, 0, 6, S); g.fillRect(0, v - 3, S, 6); }
    g.fillRect(S - 3, 0, 3, S); g.fillRect(0, S - 3, S, 3);
  } else if (kind === 'dots') {
    // tapeta: jemné svislé proužky a kytičky
    for (let x = 0; x < S; x += 64) { g.fillStyle = shade(1.045); g.fillRect(x, 0, 32, S); }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const cx = x * 128 + (y % 2 ? 96 : 32), cy = y * 128 + 64;
      g.fillStyle = shade(0.86);
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(cx + Math.cos(k * 1.257) * 9, cy + Math.sin(k * 1.257) * 9, 6, 0, 7); g.fill(); }
      g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill();
    }
  } else {
    // omítka: jemné zrno a skvrny
    for (let i = 0; i < 9000; i++) { g.fillStyle = shade(0.9 + rnd() * 0.18); g.globalAlpha = 0.25; g.fillRect(rnd() * S, rnd() * S, 3, 3); }
    for (let i = 0; i < 40; i++) { g.fillStyle = shade(0.93 + rnd() * 0.1); g.globalAlpha = 0.12; g.beginPath(); g.arc(rnd() * S, rnd() * S, 30 + rnd() * 60, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c);
  t.userData = { kind, hex };
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Stejný povrch se kreslí jen jednou, další kusy si ho půjčí s vlastním opakováním.
const texCache = new Map();
function tex(kind, hex, rx, ry) {
  const key = kind + hex;
  if (!texCache.has(key)) texCache.set(key, surface(kind, hex));
  const t = texCache.get(key).clone();
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

// Kartáčovaný nerez na výtah.
let brushed = null;
function steel(rough = 0.34, color = 0xd3d8dc) {
  if (!brushed) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      const v = 190 + Math.floor(Math.random() * 65);
      g.fillStyle = `rgba(${v},${v},${v},0.5)`;
      g.fillRect(Math.random() * 256, Math.random() * 256, 1, 30 + Math.random() * 120);
    }
    brushed = new THREE.CanvasTexture(c); brushed.userData.kind = 'steel';
    brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
    brushed.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: rough, map: brushed, envMap: scene.environment, envMapIntensity: 1.6 });
}
function glass(opacity = 0.2) {
  return new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide, envMap: scene.environment, envMapIntensity: 1.4 });
}

// Obrázky na zdi, kreslené jako dětské malůvky.
function art(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const circle = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  if (kind === 'hamster') {
    g.fillStyle = '#ffe3ee'; g.fillRect(0, 0, 256, 256);
    circle(82, 78, 28, '#e3b574'); circle(174, 78, 28, '#e3b574'); circle(82, 78, 15, '#f5a9b8'); circle(174, 78, 15, '#f5a9b8');
    circle(128, 140, 84, '#e3b574'); circle(128, 168, 58, '#fff');
    circle(98, 124, 12, '#1a1a1a'); circle(158, 124, 12, '#1a1a1a'); circle(102, 120, 4, '#fff'); circle(162, 120, 4, '#fff');
    circle(128, 148, 9, '#f28ca0');
  } else if (kind === 'dog') {
    // čivava Sheldon
    g.fillStyle = '#d9f0ff'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#c98b52';
    g.beginPath(); g.moveTo(52, 110); g.lineTo(30, 24); g.lineTo(108, 70); g.fill();
    g.beginPath(); g.moveTo(204, 110); g.lineTo(226, 24); g.lineTo(148, 70); g.fill();
    circle(128, 128, 70, '#d9a066'); circle(128, 160, 36, '#f6e3c8');
    circle(100, 116, 13, '#1a1a1a'); circle(156, 116, 13, '#1a1a1a'); circle(104, 112, 4, '#fff'); circle(160, 112, 4, '#fff');
    circle(128, 150, 10, '#3a2a25');
    g.fillStyle = '#d6336c'; g.font = '800 30px sans-serif'; g.textAlign = 'center'; g.fillText('Sheldon', 128, 240);
  } else if (kind === 'skates') {
    g.fillStyle = '#cfe9ff'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#fff'; g.fillRect(0, 190, 256, 66);
    g.fillStyle = '#fff'; g.strokeStyle = '#8a9aaa'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(70, 50); g.lineTo(120, 50); g.lineTo(124, 120); g.quadraticCurveTo(200, 124, 204, 168); g.lineTo(70, 168); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#ff7fb0'; g.lineWidth = 6;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(98, 66 + i * 18); g.lineTo(122, 70 + i * 18); g.stroke(); }
    g.strokeStyle = '#6c7a89'; g.lineWidth = 8; g.beginPath(); g.moveTo(56, 190); g.lineTo(222, 190); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.moveTo(90, 168); g.lineTo(90, 190); g.moveTo(180, 168); g.lineTo(180, 190); g.stroke();
  } else if (kind === 'heart') {
    g.fillStyle = '#fff4d6'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#ff4f7b';
    g.beginPath(); g.moveTo(128, 214); g.bezierCurveTo(10, 130, 50, 30, 128, 90); g.bezierCurveTo(206, 30, 246, 130, 128, 214); g.fill();
    g.fillStyle = '#fff'; g.font = '800 44px sans-serif'; g.textAlign = 'center'; g.fillText('N + T', 128, 150);
  } else {
    // sluníčko, domeček, tráva
    g.fillStyle = '#e8f6ff'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#7bc96f'; g.fillRect(0, 196, 256, 60);
    circle(200, 56, 30, '#ffd43b');
    g.strokeStyle = '#ffd43b'; g.lineWidth = 6;
    for (let i = 0; i < 10; i++) { const a = i * 0.628; g.beginPath(); g.moveTo(200 + Math.cos(a) * 38, 56 + Math.sin(a) * 38); g.lineTo(200 + Math.cos(a) * 52, 56 + Math.sin(a) * 52); g.stroke(); }
    g.fillStyle = '#ffb3d1'; g.fillRect(50, 120, 100, 80);
    g.fillStyle = '#d6336c'; g.beginPath(); g.moveTo(38, 124); g.lineTo(100, 66); g.lineTo(162, 124); g.fill();
    g.fillStyle = '#8a5a3c'; g.fillRect(88, 156, 26, 44);
    g.fillStyle = '#bfe6ff'; g.fillRect(60, 134, 22, 22); g.fillRect(120, 134, 22, 22);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Měkká světelná skvrna (kolem lamp).
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return (glowTex = new THREE.CanvasTexture(c));
}

// Srst: nad tělem se vykreslí řada tenkých slupek, ze kterých zbydou jen "chlupy".
function addFur(root, length = 0.034, shells = HD.pbr ? HDFX.furShells() : 12, dens = 85) {
  const bases = [];
  root.traverse((c) => { if (c.isMesh && c.material.name === 'Fur') bases.push(c); });
  for (const base of bases) {
    for (let i = 1; i <= shells; i++) {
      const h = i / shells;
      const m = base.material.clone();
      m.name = 'FurShell'; Object.assign(m.defines, { HD_SSS: 3, HD_HARD: 1 });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uOff = { value: h * length };
        HDFX.link(sh); sh.uniforms.uH = { value: h }; sh.uniforms.uHdFur = HDFX.fur;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uOff;\nvarying vec3 vBase;')
          .replace('#include <begin_vertex>', 'vec3 transformed = position + normal * uOff;\nvBase = position;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
uniform float uH, uHdFur;
varying vec3 vBase;
float furHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
          .replace('#include <color_fragment>', `#include <color_fragment>
vec3 furCell = vBase * ${dens.toFixed(1)};
float furN = furHash(floor(furCell));
vec3 furF = fract(furCell) - 0.5;
if (furN < uH * 0.85 + 0.08 || dot(furF, furF) > 0.3 * (1.0 - uH * 0.55)) discard;
diffuseColor.rgb *= mix(0.66, 1.1, uH);
if (uHdFur > 0.5) { float fl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(vec3(fl), diffuseColor.rgb, 0.7) * vec3(0.92, 0.84, 0.78) * mix(0.62, 1.12, uH) * (0.86 + 0.28 * furHash(floor(furCell) + 7.0)); }`);
      };
      m.customProgramCacheKey = () => 'furshell' + dens;
      const shell = new THREE.Mesh(base.geometry, m);
      shell.userData.noShadow = true;
      base.add(shell);
    }
    base.material.color.setScalar(0.66);
  }
  // uši, tlapky a tělo pod srstí dostanou stejně tlumenou barvu jako srst
  root.traverse((c) => {
    if (!c.isMesh || !/^(Fur|FurPlain|Pink|Skin)$/.test(c.material.name)) return;
    if (/^(Pink|Skin|FurPlain)$/.test(c.material.name)) c.material.defines.HD_SSS = 2;
    c.material.onBeforeCompile = (sh) => { sh.uniforms.uHdFur = HDFX.fur; HDFX.link(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHdFur;').replace('#include <color_fragment>', '#include <color_fragment>\nif (uHdFur > 0.5) { float fl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(vec3(fl), diffuseColor.rgb, 0.68) * vec3(0.88, 0.82, 0.77); }'); };
    c.material.customProgramCacheKey = () => 'furbase';
  });
}

// ---------- stav hry

let netRun = false;   // závod na dvou telefonech
let forTwo = false;   // závod v koulích pro dvě hráčky
function startLevel(kind, level = 1) {
  if (level !== 106) forTwo = false;
  if (forTwo) kind = 'lili';
  HDFX.leave(); SND.leave();
  scene.remove(levelRoot);
  levelRoot = new THREE.Group();
  scene.add(levelRoot);
  if (!netRun) LOBBY.leave();
  const cfg = DIFF[netRun ? 'lili' : kind];   // v závodě proti sobě jsou oba křečci stejně rychlí
  const bonus = level >= 100;
  const is3d = MODE === '3d' || bonus;
  G = {
    kind, cfg, is3d, level, movers: [], free: is3d, state: 'play', time: 0,
    spinners: [], autoDoors: [], lift: null, ride: null, finishBox: null, tickers: [], clock0: 7 * 60 + 40,
    solids: [], faders: [], enemies: [], feet: [], pickups: [], shots: [], bits: [],
    checkpoints: [], hints: [], elevator: null, finishX: Infinity, minY: -100,
    hearts: cfg.hearts, seeds: 0, seedsTotal: 0, hits: 0,
    cp: { x: 0, y: 0 },
    player: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 0.8, h: 0.8, d: 0.8, face: 1, hx: 1, hz: 0, onGround: false, inv: 0, spin: 0, spinCd: 0, shootCd: 0, coyote: 0, jumpBuf: 0 },
    cam: { x: 0, y: 0, z: 0, lift: 0, yaw: 0, pitch: 0.3, k: 1, blend: 0 },
  };
  if (forTwo) G.duo = DUO.create(G.player);
  if (netRun) G.net = net;
  netRun = false; document.body.classList.toggle('net', !!G.net);
  DUO.start(G);
  if (camera.far !== 300) { camera.far = 300; camera.updateProjectionMatrix(); }
  scene.background = new THREE.Color(is3d ? 0xa9d4f2 : 0x2c2430);
  scene.fog = null;
  hemi.intensity = is3d ? 1.0 : 0.55;   // uvnitř místností je potřeba víc rozptýleného světla
  G.hemi0 = hemi.intensity; sun.intensity = 1.9; fill.intensity = 0.7; scene.environmentIntensity = 0.3;
  document.body.classList.toggle('bonus', level === BONUS1);
  $('trip').classList.toggle('hidden', level !== BONUS1);
  resize();
  document.body.classList.toggle('mode3d', is3d);

  // 3D je volný svět podle půdorysu, 2D je cesta zleva doprava
  (BONUSES[level] ? BONUSES[level][0] : level === BONUS1 ? buildBonus1 : level === BONUS_INTRO ? buildBonus1Intro : !G.free ? [buildLevel1, buildSide2, buildSide3, buildSide4, buildSide5][level - 1] : level === 5 ? buildWorld5 : level === 4 ? buildWorld4 : level === 3 ? buildWorld3 : level === 2 ? buildWorld2 : buildWorld1)(makeApi(G));
  // křeček vymodelovaný v Blenderu; kdyby soubor chyběl, poskládá se z koulí
  const body = A.instance(kind);
  if (body) {
    G.mesh = new THREE.Group();
    const inner = new THREE.Group();
    addFur(body);
    inner.add(body);
    G.mesh.add(inner);
    G.mesh.userData = { inner, feet: [] };
  } else G.mesh = M.makeHamster(kind);
  G.mesh.traverse((o) => { o.castShadow = !o.userData.noShadow; });
  levelRoot.add(G.mesh);
  G.blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2 }));
  G.blob.rotation.x = -Math.PI / 2;
  levelRoot.add(G.blob);
  const p = G.player;
  p.x = G.cp.x; p.y = G.cp.y; p.z = G.cp.z || 0;
  G.cam.x = p.x; G.cam.y = p.y + (is3d ? 0 : 2); G.cam.z = p.z; G.cam.lift = p.y + 2.8;
  G.cam.yaw = G.cp.yaw || 0;
  p.hx = Math.cos(G.cam.yaw); p.hz = Math.sin(G.cam.yaw);
  if (G.duo) { const q = G.duo.player; Object.assign(q, G.cp2, { hx: p.hx, hz: p.hz }); Object.assign(G.duo.cam, { x: q.x, y: q.y, z: q.z, yaw: G.cam.yaw }); }
  $('hud-name').textContent = NAMES[kind]; $('hud-clock').textContent = '';
  drawHud();
  setInputEnabled(false);
  setInputEnabled(true);
  document.body.classList.toggle('noshoot', !!G.noShoot);
  if (G.scale) { for (const q of [G.player, G.duo && G.duo.player]) if (q) q.w = q.d = q.h = 0.8 * G.scale; }
  if (G.camPitch) G.cam.pitch = G.camPitch;
  // lidé místo nohou: v tramvaji přešlapují velcí cestující, jinde chodí chodci po cestě tam a zpátky
  for (const f of G.feet) if (f.real) {
    if (level === 3 && is3d) PPL.stomper({ raw: (o) => levelRoot.add(o) }, f, 36, true);
    else f.walk = PPL.stroller({ raw: (o) => levelRoot.add(o) }, f.track === 'x' ? { axis: 'z', from: f.z - 13, to: f.z + 13, c: f.x, min: f.min, max: f.max, y: f.y, aim: true, k: hard(G) }
      : { axis: 'x', from: f.x - (is3d ? 13 : 8), to: f.x + (is3d ? 13 : 8), c: is3d ? f.z : 0, min: f.zmin ?? -2.6, max: f.zmax ?? 2.6, y: f.y, aim: is3d, k: hard(G) });
  }
  if (!bonus) LIFE.populate({ raw: (o) => { levelRoot.add(o); return o; } }, G, level, is3d);
  if (!bonus) hazards(makeApi(G), G, level, is3d);
  HDFX.enter(G, levelRoot); SND.enter(G, levelRoot);
  if (!bonus) addScenes(G, level, is3d, NAMES[kind], kind === 'lili', (o) => levelRoot.add(o));
  dress(G.mesh, kind, { skipHat: [107, 108, 111, 112].includes(level) });
  if (G.introScene) { startScene(G.introScene); G.cam.sb = 1; }
}

// křeček mimo hru (šatník)
function loneHamster(kind, shells = 14) {
  const g = new THREE.Group(), b = A.instance(kind); if (!b) return M.makeHamster(kind);
  addFur(b, 0.034, shells); g.add(b);
  b.traverse((o) => { if (o.isMesh && o.material.name === 'Skin') { o.scale.set(0.84, 1.5, 0.8); o.position.y += 0.05; } });   // z nízkého pohledu v šatníku mají tlapky držet u těla
  return g;
}

const hard = (g) => (g.kind === 'faflik' ? 0.72 : 0.56);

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

// svatozář, díky které je mrkev vidět i z dálky
function halo(mesh, k = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffb347, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(5 / k); mesh.userData.halo = s; mesh.userData.hk = k; s.raycast = () => {}; mesh.add(s);
  return mesh;
}

function makeApi(G) {
  const add = (mesh, x, y, z = 0, shadow = true) => {
    mesh.position.set(x, y, z);
    if (shadow) mesh.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    levelRoot.add(mesh);
    return mesh;
  };
  const L = {
    THREE, M, duo: !!G.duo, net: G.net, hard: G.kind === 'faflik', touch: TOUCH, is3d: G.is3d && !G.free,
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
        const mat = new THREE.MeshStandardMaterial({ color: tex ? 0xffffff : color, roughness: 0.95 });
        if (tex) { mat.map = surface(tex, color); mat.map.repeat.set((x1 - x0) / 8, (y1 - y0) / 8); }
        const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), mat);
        m.receiveShadow = true;
        return m;
      };
      add(make(), (x0 + x1) / 2, (y0 + y1) / 2, -4, false);
      // při pohledu zezadu je vidět i protější stěna
      if (G.is3d) add(make(), (x0 + x1) / 2, (y0 + y1) / 2, 4, false).rotation.y = Math.PI;
    },
    label(text, x, y, z, opts) { return add(M.makeLabel(text, opts), x, y, z, false); },
    // soklová lišta podél stěny
    baseboard(x0, x1, y, color = 0xffffff) {
      for (const z of G.is3d ? [-3.93, 3.93] : [-3.93]) add(M.box(x1 - x0, 0.5, 0.14, color), (x0 + x1) / 2, y + 0.25, z);
    },
    // zarámovaný obrázek na zadní stěně
    picture(x, y, w, h, kind) {
      add(M.box(w + 0.5, h + 0.5, 0.16, 0xf7f1e8), x, y, -3.9);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: art(kind), roughness: 0.9 }));
      add(m, x, y, -3.81, false);
    },
    // světelná skvrna na stěně
    glow(x, y, size, color = 0xffd9a0, z = -3.86) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      add(m, x, y, z, false);
    },
    // strop je vidět jen při pohledu zezadu
    ceiling(x0, x1, y, color = 0xf4f1ec) {
      if (!G.is3d) return;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 8), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
      m.rotation.x = Math.PI / 2;
      add(m, (x0 + x1) / 2, y, 0, false);
    },
    // šikmá tyč, třeba zábradlí
    rail(x0, y0, x1, y1, color = 0x6c4a2f, thick = 0.22) {
      const len = Math.hypot(x1 - x0, y1 - y0);
      for (const z of G.is3d ? [-3.6, 3.6] : [-3.6]) add(M.box(len, thick, thick, color), (x0 + x1) / 2, (y0 + y1) / 2, z).rotation.z = Math.atan2(y1 - y0, x1 - x0);
    },
    start(x, y) { G.cp = { x, y }; },
    checkpoint(x, y) { G.checkpoints.push({ x, y, done: false }); },
    hint(x0, x1, text) { G.hints.push({ x0, x1, text }); },
    finish(x) { G.finishX = x; },
    bounds(minY) { G.minY = minY; },
    seed(x, y, z = 0) { G.seedsTotal++; G.pickups.push({ type: 'seed', x, y, z, mesh: add(M.makeSeed(), x, y, z) }); },
    carrot(x, y, z = 0) {
      let mesh = M.makeCarrot();
      const src = A.instance('carrot');
      if (src) {
        mesh = new THREE.Group();
        const fit = A.fitTo(src, -1.1, -1.6, -1.1, 1.1, 1.6, 1.1, 0, true);
        fit.rotation.z = 0.5;
        mesh.add(fit);
      } else mesh.scale.setScalar(3);
      halo(mesh);
      G.pickups.push({ type: 'carrot', big: true, x, y: y + 0.85, z, mesh: add(mesh, x, y + 0.85, z) });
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
      if (HD.pbr) { // realismus: místo obří boty celý člověk, postaví se v prvním snímku, až jsou známé meze
        G.feet.push({ x, y, z: 0, t: phase * G.cfg.footPeriod, fy: 20, slammed: false, real: true, shadow: new THREE.Mesh(), mesh: new THREE.Group() });
        return;
      }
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
  // ---- volný 3D svět: kvádry se zadávají všemi šesti souřadnicemi
  Object.assign(L, {
    A, art, glowTexture, steel, glass, tex,
    put: add,
    raw(obj) { levelRoot.add(obj); return obj; },
    // srst a křeček navíc pro klece, animace a komiksy
    fur: (o, length, shells, dens) => { addFur(o, length, shells, dens); return o; },
    hamster(kind, shells = 8) { const b = A.instance(kind); if (!b) return M.makeHamster(kind); addFur(b, 0.034, shells); b.traverse((o) => { o.castShadow = !o.userData.noShadow; o.userData.hdSkip = true; }); return b; },
    block(x0, y0, z0, x1, y1, z1, color, o = {}) {
      let s = null;
      if (!o.ghost) { s = { x0, y0, x1, y1, z0, z1, bouncy: !!o.bouncy }; G.solids.push(s); }
      if (o.hide) return s;
      const w = x1 - x0, h = y1 - y0, d = z1 - z0;
      const m = o.mat ? new THREE.Mesh(new THREE.BoxGeometry(w, h, d), o.mat) : M.box(w, h, d, o.tex ? 0xffffff : color);
      if (o.tex) {
        // vzor se opakuje podle největší plochy kvádru
        const r = h <= w && h <= d ? [w, d] : d <= w ? [w, h] : [d, h];
        m.material.map = tex(o.tex, color, r[0] / 8, r[1] / 8);
      }
      add(m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, o.cast !== false);
      m.receiveShadow = true;
      if (s) s.mesh = m;
      return s || m;
    },
    item(name, x0, y0, z0, x1, y1, z1, o = {}) {
      if (o.solid !== false) G.solids.push({ x0, y0, x1, y1, z0, z1, bouncy: !!o.bouncy });
      const src = A.instance(name);
      if (!src) return add(M.box(x1 - x0, y1 - y0, z1 - z0, o.tint ?? 0xd8d2c8), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      if (o.tint !== undefined) A.tint(src, o.tint);
      const g = A.fitTo(src, x0, y0, z0, x1, y1, z1, o.rot ?? 0, !!o.uniform);
      g.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
      levelRoot.add(g);
      return g;
    },
    spawn(x, y, z, yaw) { G.cp = { x, y, z, yaw }; },
    // pavouk, který hlídá kus podlahy a jde po křečkovi, když se přiblíží
    roamer(x, y, z, area, big = false) {
      const mesh = add(spiderMesh(big), x, y, z);
      G.enemies.push({ type: 'roam', x, y, z, area, ax: x, az: z, big, hp: big ? 2 : 1, w: big ? 1.5 : 1, h: big ? 1.2 : 0.8, mesh, t: Math.random() * 6 });
    },
    // noha na chodbě, která vede podél osy z; míří podle x křečka
    stomp(x, y, z, phase, min, max) {
      L.foot(x, y, phase);
      const f = G.feet[G.feet.length - 1];
      Object.assign(f, { z, track: 'x', min, max });
      f.mesh.rotation.y = -Math.PI / 2;
      f.shadow.rotation.z = Math.PI / 2;
    },
    zone(x, y, z, r, yaw) { G.checkpoints.push({ x, y, z, r, yaw, done: false }); },
    tip(x0, z0, x1, z1, y, text) { G.hints.push({ x0, x1, z0, z1, y, text }); },
    // scene: krátká animace, která se přehraje po doběhnutí do cíle a teprve pak je level hotový
    goal(box, scene) { G.finishBox = box; G.finishScene = scene || null; },
    // animace na začátku levelu
    intro(scene) { G.introScene = scene; },
    spinner(mesh, axis, speed) { G.spinners.push({ mesh, axis, speed }); },
    autoDoor(d) { d.k = 0; G.autoDoors.push(d); },
    lift(d) { d.open = false; G.lift = d; },
    // venku: barva nebe a mlha, ve které se ztrácí dálka
    sky(color, near, far) { G.outside = true; scene.background = new THREE.Color(color); scene.fog = new THREE.Fog(color, near, far); },
    // auto nebo tramvaj: jezdí po ose mezi min a max, na konci se vrátí na začátek; náraz bolí
    mover(d) { G.movers.push(d); return d; },
    // chodec na cestě podél osy x; míří podle z křečka
    walker(x, y, z, phase, min, max) {
      L.foot(x, y, phase);
      Object.assign(G.feet[G.feet.length - 1], { z, zmin: min, zmax: max });
    },
    speed: G.cfg.enemySpeed,
    // vlastní věc ke sbírání: 'seed' se počítá do semínek, 'carrot' vrací srdíčko
    pickup(type, mesh, x, y, z) { if (type === 'seed') G.seedsTotal++; else { mesh.scale.multiplyScalar(1.7); halo(mesh, 1.7); y += 0.35; } G.pickups.push({ type, big: type !== 'seed', x, y, z, mesh: add(mesh, x, y, z) }); },
    // funkce, která se volá každý snímek; level si v ní hýbe vlastními věcmi
    tick(fn) { G.tickers.push(fn); },
    tow(on = true) { G.tow = on; },
    // svět bez oblohy: vesmír, voda, noční pouť; o: vlastní síla světel { sun, fill, hemi, env, color }
    air(color, near, far, o) { G.noSky = true; G.light = o || null; scene.background = new THREE.Color(color); scene.fog = far ? new THREE.Fog(color, near, far) : null; },
    far(v) { camera.far = v; camera.updateProjectionMatrix(); },   // jak daleko kamera dohlédne
    fogAt(near, far) { if (scene.fog) { scene.fog.near = near; scene.fog.far = far; } },
    outdoor() { hemi.intensity = 1.0; },
    lead(n) { G.camLead = n; },
    cam({ back, pitch, up, lookUp, fixed }) { if (back) G.camBack = back; if (pitch) G.camPitch = pitch; if (up) G.camUp = up; if (lookUp) G.camLookUp = lookUp; if (fixed) G.camFixed = true; },
    // ---- bonusové levely
    noShoot(off = true) { G.noShoot = off; document.body.classList.toggle('noshoot', off); },
    // věc, která už není potřeba: jen se vyndá ze scény
    drop(o) { if (o && o.parent) o.parent.remove(o); },
    flag(o) { Object.assign(G, o); },   // nastavení bonusu: tráva, sníh, klouzání, nadpis výhry
    fullJump() { G.fullJump = true; },
    size(k) { G.scale = k; },
    autoRun() { G.autoRun = true; },
    seedsTotal(n) { G.seedsTotal = n; },
    winText(text) { G.winText = text; },
    bg(c) { scene.background.set(c); if (scene.fog) scene.fog.color.set(c); },
    dim(k) { if (HDFX.dim(k)) return; hemi.intensity = G.hemi0 * k; sun.intensity = 1.9 * k; fill.intensity = 0.7 * k; scene.environmentIntensity = 0.3 * k; },
    // ukazatel cesty nahoře: tečky měst a autíčko
    trip(stops) {
      $('trip-dots').innerHTML = stops.map((st) => `<i style="left:${(st.k * 100).toFixed(1)}%" title="${st.name}"></i>`).join('');
    },
    tripAt(k, text, km) {
      $('trip-car').style.left = (Math.min(1, k) * 100).toFixed(2) + '%';
      $('trip-fill').style.width = (Math.min(1, k) * 100).toFixed(2) + '%';
      if ($('trip-text').textContent !== text) $('trip-text').textContent = text;
      if ($('trip-km').textContent !== km) $('trip-km').textContent = km;
    },
    clock(minutes) { G.clock0 = minutes; $('hud-clock').textContent = `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`; },
  });
  return L;
}

// ---------- HUD a obrazovky
function drawHud() {
  let h = '';
  if (G.hearts > 10) h = `♥ × ${G.hearts}`;   // mrkví se dá nasbírat víc srdíček, než se vejde vedle sebe
  else for (let i = 0; i < Math.max(G.cfg.hearts, G.hearts); i++) h += i < G.hearts ? '♥' : '<span class="lost">♥</span>';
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
const SCREENS = ['title', 'levels', 'bonus', 'wear', 'gfx', 'select', 'net', 'comic', 'pause', 'win', 'photo'];
function show(name) {
  if (['title', 'levels', 'bonus'].includes(name)) MENU.refresh();
  for (const s of SCREENS) $('screen-' + s).classList.toggle('hidden', s !== name);
  const playing = name === null;
  if (G && name !== 'photo') G.photo = null;
  document.body.classList.toggle('foto', name === 'photo');
  $('hud').classList.toggle('hidden', !playing && name !== 'pause');
  $('fps').classList.toggle('hidden', !playing || !HD.fps);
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

// Kde úsečka a→b vstoupí do kvádru (0 až 1); 1 znamená, že ho mine nebo v něm začíná.
function segmentEntry(a, b, box) {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i];
    if (Math.abs(d) < 1e-6) { if (a[i] < box[i] || a[i] > box[i + 3]) return 1; continue; }
    let n = (box[i] - a[i]) / d, f = (box[i + 3] - a[i]) / d;
    if (n > f) [n, f] = [f, n];
    t0 = Math.max(t0, n); t1 = Math.min(t1, f);
    if (t0 > t1) return 1;
  }
  return t0 > 0 ? t0 : 1;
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

const SOLO = { keys, axis, axis2, consume };
function movePlayer(dt, { keys, axis, axis2, consume } = SOLO) {
  const p = G.player, cfg = G.cfg;
  // klávesy a páčka se sčítají; páčka umí i pomalou chůzi
  let ix, iz = 0;
  if (G.tow) {
    // křeček visí na laně: dopředu ho táhne auto, hráč jen určuje, na kterou stranu se houpe
    G.towSide = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + axis.x; G.towUp = (keys.up ? 1 : 0) - (keys.down ? 1 : 0) - axis.y;
    ix = 0;
  } else if (G.free) {
    // směr se bere od kamery; zatáčením do strany se kamera stáčí za křečkem
    const f = (keys.up ? 1 : 0) - (keys.down ? 1 : 0) - axis.y;
    const side = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + axis.x;
    const c = G.cam;
    c.yaw += (side * 1.35 + ((keys.camR ? 1 : 0) - (keys.camL ? 1 : 0)) * 2.2 + axis2.x * 2.4) * dt;
    c.pitch = THREE.MathUtils.clamp(c.pitch + axis2.y * 1.3 * dt, 0.04, 1.25);
    const fx = Math.cos(c.yaw), fz = Math.sin(c.yaw);
    ix = fx * f - fz * side;
    iz = fz * f + fx * side;
  } else ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + axis.x;
  const len = Math.hypot(ix, iz);
  if (len > 0.01) {
    const mag = Math.min(1, len);
    p.hx = ix / len; p.hz = iz / len;
    if (Math.abs(ix) > 0.2) p.face = Math.sign(ix);
    ix = p.hx * mag; iz = p.hz * mag;
  } else ix = iz = 0;
  const k = Math.min(1, dt * (G.grip ? G.grip(p) : p.onGround ? 14 : 8));   // na ledě se rozjíždí a brzdí pomalu
  p.vx += (ix * cfg.speed * (G.pace || 1) - p.vx) * k;
  p.vz += (iz * cfg.speed * (G.pace || 1) - p.vz) * k;
  p.vy = Math.max(-30, p.vy - GRAVITY * (G.grav || 1) * dt);

  const jumpPressed = consume('jump'), upPressed = consume('up');
  if (jumpPressed || (!G.is3d && upPressed)) p.jumpBuf = 0.12;
  if (p.jumpBuf > 0 && p.coyote > 0) { p.vy = cfg.jump; p.jumpBuf = 0; p.coyote = 0; sfx.jump(); }
  p.jumpBuf -= dt;
  const held = keys.jump || (!G.is3d && keys.up);
  if (!held && p.vy > 5 && !p.bounced && !G.fullJump) p.vy -= 60 * dt;   // krátký stisk je nízký skok; v kolečku je skok vždy celý

  p.x += p.vx * dt;
  for (const s of G.solids) {
    if (!overlap(p, s) || stepUp(p, s)) continue;
    p.x = p.vx > 0 ? s.x0 - p.w / 2 : s.x1 + p.w / 2;
    p.vx = 0;
  }
  if (G.is3d) {
    p.z += p.vz * dt;
    if (!G.free && Math.abs(p.z) > HALF_WIDTH) { p.z = Math.sign(p.z) * HALF_WIDTH; p.vz = 0; }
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

// druhá hráčka: na chvíli se prohodí hráč, kamera i rychlost a použije se stejná fyzika
function moveSecond(dt) {
  const d = G.duo, { player, cam, pace, grip } = G;
  G.player = d.player; G.cam = d.cam; G.pace = d.pace; G.grip = d.grip;
  movePlayer(dt, d.input[1]);
  Object.assign(G, { player, cam, pace, grip });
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
    p.x = G.cp.x; p.y = G.cp.y; p.z = G.cp.z || 0; p.vx = p.vy = p.vz = 0; p.inv = 2;
    if (G.cp.yaw !== undefined) G.cam.yaw = G.cp.yaw;
    G.hearts = G.cfg.hearts;
    drawHud();
    G.state = 'play';
  }, 1300);
}

function burst(x, y, z, color, n = 8) {
  if (HDFX.burst(x, y, z, color, n)) return;
  for (let i = 0; i < n; i++) {
    const m = M.sph(0.09 + Math.random() * 0.08, color);
    m.position.set(x, y, z);
    levelRoot.add(m);
    const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 4;
    G.bits.push({ m, vx: Math.cos(a) * sp, vy: Math.random() * 5 + 3, vz: Math.sin(a) * sp, life: 0.5 });
  }
}

function killEnemy(e) {
  if (e.flee) { e.flee({ p: G.player, G, hurt, toast, sfx }); return; }
  e.dead = true;
  levelRoot.remove(e.mesh);
  if (e.thread) levelRoot.remove(e.thread);
  burst(e.x, e.y + e.h / 2, e.z, e.big ? 0x6b3f2a : 0x3b3340, 10);
  sfx.pop();
}

function update(dt) {
  const p = G.player;
  G.time += dt;
  movePlayer(dt, G.duo ? G.duo.input[0] : SOLO);
  if (G.duo) moveSecond(dt);
  p.inv -= dt; p.spinCd -= dt; p.shootCd -= dt; p.spin -= dt;

  if (consume('shoot') && p.shootCd <= 0 && !G.noShoot) {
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
    let gone = s.life <= 0 || (!G.free && Math.abs(s.z) > 4);
    if (!gone) for (const e of G.enemies) {
      if (e.dead || !hit(sb, enemyBox(e))) continue;
      gone = true;
      if (--e.hp <= 0) killEnemy(e); else if (e.hit) e.hit({ sfx }); else sfx.pop();
      break;
    }
    const el = G.elevator;
    if (!gone && el && !el.open && hit(sb, el.box)) {
      gone = true; el.open = true; el.button.material.color.set(0x2f9e44); sfx.ding();
    }
    const lf = G.lift;
    if (!gone && lf && !lf.open && hit(sb, lf.box)) {
      gone = true; lf.open = true; lf.button.material.color.set(0x2f9e44); lf.button.material.emissive.set(0x1b6b2c); sfx.ding();
    }
    if (!gone && G.solids.some((o) => s.x > o.x0 && s.x < o.x1 && s.y > o.y0 && s.y < o.y1 && s.z > o.z0 && s.z < o.z1)) gone = true;
    if (gone) { s.dead = true; levelRoot.remove(s.m); burst(s.x, s.y, s.z, 0xf0dfa6, 3); }
  }
  G.shots = G.shots.filter((s) => !s.dead);

  // pavouci
  const pb = playerBox(p);
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.step) { // zvíře s vlastním chováním (krysa)
      const ctx = { p, G, hurt, toast, sfx }; e.step(dt, p, ctx); e.mesh.position.set(e.x, e.y + (e.lift || 0), e.z); if (hit(pb, enemyBox(e))) e.touch(p, ctx); continue;
    }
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
    } else if (e.type === 'roam') {
      const [ax0, az0, ax1, az1] = e.area;
      const sees = Math.abs(e.y - p.y) < 3 && p.x > ax0 - 1 && p.x < ax1 + 1 && p.z > az0 - 1 && p.z < az1 + 1 && Math.hypot(p.x - e.x, p.z - e.z) < 13;
      // bez křečka na dohled obchází svoje místo dokola
      const tx = sees ? p.x : e.ax + Math.cos(e.t * 0.5) * 3, tz = sees ? p.z : e.az + Math.sin(e.t * 0.5) * 3;
      const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
      if (d > 0.05) {
        const sp = Math.min(d, G.cfg.enemySpeed * (e.big ? 0.75 : 1) * (sees ? 1 : 0.6) * dt);
        e.x = THREE.MathUtils.clamp(e.x + dx / d * sp, ax0, ax1);
        e.z = THREE.MathUtils.clamp(e.z + dz / d * sp, az0, az1);
        e.mesh.rotation.y = Math.atan2(dx, dz);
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
    if (f.walk) { PPL.stepHurts(p, f.walk, G, pb, dt, sfx, hurt); continue; }
    f.t += dt;
    const ph = (f.t % G.cfg.footPeriod) / G.cfg.footPeriod;
    const H = 11;
    let fy = H, sh = 0;
    if (ph < 0.4) {
      f.slammed = false;
      // ve 3D noha míří tam, kde křeček zrovna je; jakmile se objeví stín, už se nehne
      if (f.track === 'x') f.x += (THREE.MathUtils.clamp(p.x, f.min, f.max) - f.x) * Math.min(1, dt * 3);
      else if (G.is3d) f.z += (THREE.MathUtils.clamp(p.z, f.zmin ?? -2.6, f.zmax ?? 2.6) - f.z) * Math.min(1, dt * 3);
    }
    else if (ph < 0.68) { sh = (ph - 0.4) / 0.28; fy = H - sh * 2; }
    else if (ph < 0.74) { sh = 1; fy = (H - 2) * (1 - (ph - 0.68) / 0.06); }
    else if (ph < 0.9) { sh = 1; fy = 0; if (!f.slammed) { f.slammed = true; if (Math.hypot(f.x - p.x, f.z - p.z) < 16 && Math.abs(f.y - p.y) < 6) sfx.stomp(); } }
    else { fy = H * (ph - 0.9) / 0.1; }
    f.fy = fy;
    f.mesh.position.set(f.x, f.y + fy, f.z);
    f.shadow.position.z = f.z + (f.track ? 0.3 : 0);
    if (f.track) f.shadow.position.x = f.x;
    f.shadow.material.opacity = sh * 0.4;
    f.shadow.scale.set(1.5 + sh * 1.7, 0.7 + sh * 0.7, 1);
    const fb = f.track ? [f.x - 1.2, f.y + fy, f.z - 2.4, f.x + 1.2, f.y + fy + 1.5, f.z + 3.2] : [f.x - 2.4, f.y + fy, f.z - 1.2, f.x + 3.2, f.y + fy + 1.5, f.z + 1.2];
    if (ph >= 0.68 && ph < 0.9 && hit(pb, fb)) hurt();
  }

  // auta a tramvaje
  for (const c of G.movers) {
    c[c.axis] += c.speed * dt;
    if (c.speed > 0 && c[c.axis] > c.max) c[c.axis] = c.min;
    if (c.speed < 0 && c[c.axis] < c.min) c[c.axis] = c.max;
    c.mesh.position.set(c.x, c.y, c.z);
    if (hit(pb, [c.x - c.w / 2, c.y, c.z - c.d / 2, c.x + c.w / 2, c.y + c.h, c.z + c.d / 2])) hurt();
  }

  for (const fn of G.tickers) fn(dt, { p, G, hurt, toast, sfx, hud: drawHud, scene: startScene, burst });

  // sbírání
  for (const k of G.pickups) {
    const more = k.big ? 0.9 : 0;   // velká mrkev se dá sebrat i z větší dálky
    if (k.got || Math.abs(k.x - p.x) > 0.75 + more || Math.abs(k.y - (p.y + 0.4)) > 0.8 + more || Math.abs(p.z - (k.z || 0)) > (G.free ? 0.75 : 0.95) + more) continue;
    k.got = true;
    levelRoot.remove(k.mesh);
    if (k.type === 'seed') { G.seeds++; sfx.seed(); HDFX.sparkle(k.x, k.y, k.z || 0); }
    else { G.hearts++; sfx.heal(); burst(k.x, k.y, k.z || 0, 0xff4f7b, 6); }
    drawHud();
  }
  G.pickups = G.pickups.filter((k) => !k.got);

  for (const c of G.checkpoints) {
    if (c.done || Math.abs(p.y - c.y) >= 4) continue;
    if (c.r ? Math.hypot(p.x - c.x, p.z - c.z) < c.r : p.x >= c.x) { c.done = true; G.cp = { x: c.x, y: c.y, z: c.z, yaw: c.yaw }; }
  }

  // výtah ve volném světě: po zásahu tlačítka se dveře rozjedou a křeček může dovnitř
  const lf = G.lift;
  if (lf && !lf.used) {
    const lv = lf.top;
    if (lf.open && lv.anim < 1) lv.anim = Math.min(1, lv.anim + dt * 1.6);
    if (lv.anim >= 0.8 && lv.solid) { G.solids.splice(G.solids.indexOf(lv.solid), 1); lv.solid = null; }
    liftDoors();
    if (lv.anim >= 0.8 && p.onGround && Math.abs(p.x - lf.mid) < lf.half - 0.7 && p.z < lf.zFront + 1.4 && Math.abs(p.y - lv.y) < 0.5) startRide();
  }

  // výtah
  const el = G.elevator;
  if (el) {
    if (el.open && el.anim < 1) el.anim = Math.min(1, el.anim + dt * 3);
    el.d1.position.x = el.mid - el.half / 2 - el.anim * el.half * 0.92;
    el.d2.position.x = el.mid + el.half / 2 + el.anim * el.half * 0.92;
    if (el.anim >= 0.6 && p.onGround && p.x > el.x0 && p.x < el.x1 + 2 && Math.abs(p.y - el.y) < 0.5) rideElevator();
  }

  if (p.y < G.minY) { G.hearts = 0; die(); }
  if (G.finishBox ? hit(pb, G.finishBox) : p.x >= G.finishX) { if (G.finishScene) startScene({ ...G.finishScene, win: true }); else win(); }

  const hint = G.hints.find((h) => p.x >= h.x0 && p.x <= h.x1 && (h.z0 === undefined || (p.z >= h.z0 && p.z <= h.z1 && Math.abs(p.y - h.y) < 5)));
  $('hint').classList.toggle('hidden', !hint);
  if (hint && $('hint').textContent !== hint.text) $('hint').textContent = hint.text;
  const mins = G.clock0 + Math.floor(G.time / 3);
  const clock = G.status || `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`;   // bonusy tu místo hodin ukazují svůj úkol
  if ($('hud-clock').textContent !== clock) $('hud-clock').textContent = clock;
}

// ---- krátká animace bez ovládání (nástup do tramvaje, výstup): level dodá krok a místo pro kameru
function startScene(sc) {
  const p = G.player;
  G.state = 'scene';
  setInputEnabled(false);
  $('hint').classList.add('hidden');
  p.vx = p.vy = p.vz = 0; p.inv = 0;
  G.scene = { ...sc, t: 0 };
  G.sceneCam = sc.cam;
  if (sc.begin) sc.begin({ p, G });
}
function updateScene(dt) {
  const sc = G.scene, p = G.player;
  sc.t += dt;
  p.walking = false;
  $('hint').classList.add('hidden');
  if (!sc.step(dt, { p, G, t: sc.t, walkTo, sfx, toast, cam: (v) => { G.sceneCam = v; }, fade: (text) => { $('fade').classList.toggle('hidden', text == null); $('fade-text').textContent = text || ''; } })) return;
  G.scene = null;
  p.walking = false;
  if (sc.win) { win(); return; }
  if (G.cutDone) { const done = G.cutDone; G.cutDone = null; G.state = 'over'; done(); return; }
  G.state = 'play';
  setInputEnabled(true);
}

// ---- jízda výtahem ve volném světě: křeček vejde, dveře se zavřou, dole zase vyjde
function liftDoors() {
  const lf = G.lift;
  for (const lv of [lf.top, lf.bottom]) {
    lv.d1.position.x = lf.mid - lf.half / 2 - lv.anim * lf.half * 0.96;
    lv.d2.position.x = lf.mid + lf.half / 2 + lv.anim * lf.half * 0.96;
  }
}
function startRide() {
  const p = G.player;
  G.state = 'ride';
  setInputEnabled(false);
  $('hint').classList.add('hidden');
  p.vx = p.vy = p.vz = 0;
  G.ride = { phase: 'in', t: 0, lv: G.lift.top };
}
function walkTo(tx, tz, dt, speed = 4.2) {
  const p = G.player, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  if (d < 0.08) { p.x = tx; p.z = tz; return true; }
  p.hx = dx / d; p.hz = dz / d;
  const step = Math.min(d, speed * dt);
  p.x += p.hx * step; p.z += p.hz * step;
  p.walking = true;
  return false;
}
function updateRide(dt) {
  const r = G.ride, lf = G.lift, p = G.player;
  r.t += dt;
  p.walking = false;
  $('hint').classList.add('hidden');
  if (r.phase === 'in') {
    if (walkTo(lf.mid, lf.zIn, dt)) { r.phase = 'close'; p.hx = 0; p.hz = 1; }
  } else if (r.phase === 'close') {
    r.lv.anim = Math.max(0, r.lv.anim - dt * 1.5);
    if (r.lv.anim === 0) { r.phase = 'travel'; r.t = 0; $('fade').classList.remove('hidden'); }
  } else if (r.phase === 'travel') {
    $('fade-text').textContent = r.t < 0.6 ? 'Výtah jede... 2. patro' : r.t < 1.2 ? 'Výtah jede... 1. patro' : 'Přízemí. Cink!';
    if (r.t > 1.9) {
      r.lv = lf.bottom;
      p.y = r.lv.y;
      G.cam.y = p.y;
      sfx.ding();
      $('fade').classList.add('hidden');
      r.phase = 'open';
    }
  } else if (r.phase === 'open') {
    r.lv.anim = Math.min(1, r.lv.anim + dt * 1.5);
    if (r.lv.anim === 1) {
      if (r.lv.solid) { G.solids.splice(G.solids.indexOf(r.lv.solid), 1); r.lv.solid = null; }
      r.phase = 'out';
    }
  } else if (walkTo(lf.mid, lf.zFront + 4, dt)) {
    p.walking = false;
    lf.used = true;
    G.cp = { x: p.x, y: p.y, z: p.z, yaw: Math.PI / 2 };
    G.cam.yaw = Math.PI / 2;
    G.state = 'play';
    setInputEnabled(true);
  }
  liftDoors();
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
    G.cam.x = p.x; G.cam.y = p.y + (G.is3d ? 0 : 2); G.cam.z = 0; G.cam.lift = p.y + 2.8;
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
  const more = G.level < LEVELS;
  $('win-title').textContent = G.winTitle ? G.winTitle : G.winText ? 'Jsme tady!' : G.level === LEVELS ? 'Doma!' : `Level ${G.level} hotový!`;
  $('win-text').textContent = G.winText ? G.winText : G.level === 5 ? `${name} je doma a Natálka s Terezkou taky. Konec dobrý, všechno dobré! Hru vyrobil táta Marcel pro Natálku a Terezku. Veselé Vánoce 2026.`
    : G.level === 4 ? `Holky už ze školy odešly. ${name} se ale drží lana za tátovou zelenou Mazdou a jede domů!`
    : G.level === 3 ? `Zastávka Vysočanská! Holky už jsou ve škole, ${name} musí přes park za nimi.`
    : G.level === 2 ? `${name} je na zastávce a tramvaj už zvoní! Rychle dovnitř.`
    : `${name} je venku z domu! Teď přes sídliště na tramvaj.`;
  $('btn-next').classList.toggle('hidden', !more);
  $('btn-again').classList.toggle('big', !more);
  const secs = Math.round(G.time);
  $('win-stats').textContent = G.duo || G.net ? G.winStats : (G.winStats ? `${G.winStats} · ` : '') + `Semínka: ${G.seeds} z ${G.seedsTotal} · Čas: ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} · Zásahy: ${G.hits}`;
  if (G.net) { const b = $('btn-again'); b.disabled = !G.net.on; b.textContent = !G.net.on ? 'Druhý telefon odešel' : G.net.his ? 'Přijmout odvetu' : 'Odveta'; }
  else if (!G.duo) { $('btn-again').disabled = false; $('btn-again').textContent = 'Hrát znovu'; }
  if (!G.duo && !G.net) MENU.result(G.level, G);   // ve dvou se hvězdy nesbírají, každá hráčka má jiný počet semínek
  show('win');
}

// kamera za hráčem; ve hře pro dva se spočítá pro každou hráčku zvlášť
function chase(c, p, big, dt) {
  c.x += (p.x - c.x) * Math.min(1, dt * 10);
  c.y += (p.y - c.y) * Math.min(1, dt * 6);
  c.z += (p.z - c.z) * Math.min(1, dt * 10);
  const fx = Math.cos(c.yaw), fz = Math.sin(c.yaw);
  const back = 5.6 * (G.camBack || 1) * (G.camFixed ? 1 : Math.min(1.35, Math.max(1, 1.25 / camera.aspect)));
  const reach = back * 1.045, flat = Math.cos(c.pitch) * reach;
  const T = [c.x, c.y + 1.1 * big, c.z], D = [c.x - fx * flat, c.y + 1.1 + Math.sin(c.pitch) * reach, c.z - fz * flat];
  let t = 1;
  for (const o of G.solids) {
    if (o.y1 < c.y + 2) continue;   // přes nízké věci se kamera dívá, nemusí se jim vyhýbat
    const q = segmentEntry(T, D, [o.x0 - 0.3, o.y0, o.z0 - 0.3, o.x1 + 0.3, o.y1 + 0.3, o.z1 + 0.3]);
    if (q < t) t = q;
  }
  const want = t < 1 ? Math.max(0.3, t * 0.94) : 1;
  c.k = want < c.k ? want : c.k + (want - c.k) * Math.min(1, dt * 4);
  camPos.set(T[0] + (D[0] - T[0]) * c.k, T[1] + (D[1] - T[1]) * c.k, T[2] + (D[2] - T[2]) * c.k);
  const lead = 0.6 + 3.6 * Math.cos(c.pitch) ** 2;
  // na širokém nízkém displeji (telefon na šířku) se kamera dívá níž, ať křeček v kolečku není u spodního okraje
  const lookUp = (G.camLookUp || 0) * (G.camFixed && camera.aspect > 1.7 ? 0.55 : 1);
  camLook.set(c.x + fx * lead, c.y + 0.9 + lookUp, c.z + fz * lead);
  // level si může kameru vést sám (raketa, horská dráha)
  if (G.camAt) { camPos.set(G.camAt[0], G.camAt[1], G.camAt[2]); camLook.set(G.camAt[3], G.camAt[4], G.camAt[5]); }
  // při jízdě výtahem se kamera postaví před dveře
  c.blend = THREE.MathUtils.clamp(c.blend + (G.state === 'ride' ? 1.8 : -1.8) * dt, 0, 1);
  if (c.blend > 0 && G.lift) {
    const lf = G.lift, y = G.ride ? G.ride.lv.y : p.y, e = c.blend * c.blend * (3 - 2 * c.blend);
    camPos.lerp(tmpV.set(lf.mid, y + 3.4, lf.zFront + 10), e);
    camLook.lerp(tmpV.set(lf.mid, y + 2.4, lf.zFront - 4), e);
  }
  // při animaci se kamera postaví tam, kam ji chce level
  c.sb = THREE.MathUtils.clamp((c.sb || 0) + (G.state === 'scene' || (G.state === 'win' && G.sceneCam) ? 1.6 : -1.6) * dt, 0, 1);
  if (c.sb > 0 && G.sceneCam) {
    const v = G.sceneCam, e = c.sb * c.sb * (3 - 2 * c.sb);
    camPos.lerp(tmpV.set(v[0], v[1], v[2]), e);
    camLook.lerp(tmpV.set(v[3], v[4], v[5]), e);
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  if (G.camRoll) camera.rotateZ(G.camRoll);
}

// ---------- kreslení
function updateVisuals(dt) {
  const p = G.player, m = G.mesh, inner = m.userData.inner;
  m.position.set(p.x, p.y, p.z);
  // model se dívá k +z; ve 2D ho natočíme tři čtvrtě k divákovi, ve 3D přesně po směru běhu
  const target = G.is3d ? Math.atan2(p.hx, p.hz) : p.face * 1.05;
  if (G.state !== 'ride' && G.state !== 'scene') p.walking = false;
  let diff = target - m.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  m.rotation.y += diff * Math.min(1, dt * 14);
  inner.rotation.y = p.spin > 0 ? inner.rotation.y + dt * 32 : 0;
  m.visible = !p.hidden && (!(p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0) || G.state !== 'play');
  const run = (p.onGround && Math.hypot(p.vx, p.vz) > 1) || p.walking || (G.autoRun && p.onGround && G.state === 'play');
  inner.position.y = run ? Math.abs(Math.sin(G.time * 18)) * 0.07 : 0;
  m.userData.feet.forEach((f, i) => { f.position.y = 0.07 + (run ? Math.max(0, Math.sin(G.time * 22 + i * 1.6)) * 0.1 : 0); });
  const s = p.onGround ? 1 : 1 + Math.min(0.18, Math.abs(p.vy) * 0.012);
  const big = G.scale || 1;
  m.scale.set(big / s, big * s * (p.nap || 1), big / s);   // p.nap: schoulený spící křeček

  // stín pod křečkem na nejbližší ploše pod ním
  const topAt = (x, z, maxY) => {
    let gy = -1e9;
    for (const o of G.solids) if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && o.y1 <= maxY && o.y1 > gy) gy = o.y1;
    return gy;
  };
  const gy = topAt(p.x, p.z, p.y + 0.01);
  G.blob.visible = gy > -1e8 && p.y - gy < 6;
  G.blob.position.set(p.x, gy + 0.03, p.z);
  const bs = Math.max(0.4, 1 - (p.y - gy) * 0.12) * big;
  G.blob.scale.set(bs, bs, 1);

  for (const sp of G.spinners) sp.mesh.rotation[sp.axis] += sp.speed * dt;
  // dveře, které se samy rozjedou, když je křeček blízko
  for (const d of G.autoDoors) {
    const near = Math.abs(p.y - d.y) < 4 && Math.hypot(p.x - d.x, p.z - d.z) < d.r;
    d.k = THREE.MathUtils.clamp(d.k + (near ? 2.4 : -1.6) * dt, 0, 1);
    for (const l of d.leaves) l.mesh.position[l.axis] = l.from + l.by * d.k;
  }
  for (const k of G.pickups) { const hl = k.mesh.userData.halo; if (hl) hl.scale.setScalar((5 + Math.min(6, Math.hypot(k.x - G.player.x, (k.z || 0) - (G.player.z || 0)) * 0.07) + Math.sin(G.time * 4) * 0.4) / k.mesh.userData.hk); k.mesh.rotation.y += dt * 3; k.mesh.position.y = k.y + Math.sin(G.time * 3 + k.x) * 0.08; }
  for (const b of G.bits) { b.life -= dt; b.vy -= 18 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; if (b.life <= 0) levelRoot.remove(b.m); }
  G.bits = G.bits.filter((b) => b.life > 0);

  const c = G.cam;
  if (G.is3d) {
    // kamera za křečkem; otáčí se s ním a před zdí si přisedne blíž
    c.yaw += look.dx * 0.007; look.dx = 0;
    c.pitch = THREE.MathUtils.clamp(c.pitch + look.dy * 0.005, 0.04, 1.25); look.dy = 0;
    chase(c, p, big, dt);
  } else {
    const dist = 12.5 * (G.camBack || 1) * Math.max(1, 1.5 / camera.aspect);
    c.x += (p.x + p.face * (G.camLead ?? 1.8) - c.x) * Math.min(1, dt * 4);
    c.y += (p.y + 2.1 - c.y) * Math.min(1, dt * 5);
    const up = (G.camUp || 0) * Math.max(1, 1.5 / camera.aspect);
    camera.position.set(c.x, c.y + 1.6 + up, dist);
    camera.lookAt(c.x, c.y + up, 0);
    c.sb = THREE.MathUtils.clamp((c.sb || 0) + (G.state === 'scene' || (G.state === 'win' && G.sceneCam) ? 1.6 : -1.6) * dt, 0, 1);
    if (c.sb > 0 && G.sceneCam) {
      const v = G.sceneCam, e = c.sb * c.sb * (3 - 2 * c.sb);
      camera.position.lerp(tmpV.set(v[0], v[1], v[2]), e);
      camera.lookAt(tmpV.set(c.x, c.y + up, 0).lerp(camLook.set(v[3], v[4], v[5]), e));
    }
  }
  if (G.debugView) { camera.position.set(...G.debugView.slice(0, 3)); camera.lookAt(...G.debugView.slice(3)); }
  aimSun(p);
  if (DUO.isSplit()) {
    poses[0].at.copy(camera.position); poses[0].q.copy(camera.quaternion);
    chase(G.duo.cam, G.duo.player, big, dt);
    poses[1].at.copy(camera.position); poses[1].q.copy(camera.quaternion); aimView(0);
  }
}
function aimSun(p) {
  if (!HDFX.sunAt(p)) sun.position.set(p.x - 9, p.y + 24, p.z + 13);
  sun.target.position.set(p.x, p.y, p.z);
}
const poses = [0, 1].map(() => ({ at: new THREE.Vector3(), q: new THREE.Quaternion() }));
function aimView(i) {
  camera.position.copy(poses[i].at); camera.quaternion.copy(poses[i].q); camera.updateMatrixWorld();
  aimSun(i ? G.duo.player : G.player); if (G.duo.onView) G.duo.onView(i);
}

const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmpV = new THREE.Vector3();

let last = performance.now(), cineOn = false, skipOn = false;
function frame(now) {
  // Na pomalém zařízení se čas nezpomalí: delší snímek se dopočítá po menších krocích.
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  DUO.frame(resize);
  if (G) {
    for (let left = dt; left > 0.0001 && G.state === 'play'; left -= 1 / 60) update(Math.min(left, 1 / 60));
    if (G.state === 'ride' && G.ride) updateRide(dt);
    if (G.state === 'scene' && G.scene) updateScene(dt);
    if (G.state !== 'pause') updateVisuals(dt);
  }
  const cine = HD.pbr && !!G && G.state === 'scene';   // při animaci filmové pruhy a žádné ovládání
  const sk = !!G && G.state === 'scene' && (G.level === BONUS_INTRO || (!!G.scene && G.scene.t > 1));
  if (sk !== skipOn) $('btn-skip').classList.toggle('hidden', !(skipOn = sk));
  if (cine !== cineOn) document.body.classList.toggle('cine', cineOn = cine);
  if (G && G.photo) PHOTO.tick(dt);
  HDFX.render(dt, G, DUO.isSplit() ? aimView : null); SND.tick(dt, G, camera, HDFX.rain());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- ovládání obrazovek
let chosen = 'lili';
MENU.refresh();
scene.background = new THREE.Color(0x8fb9d9);
const drawArt = () => { $('title-art').innerHTML = titleArt(); for (const k of ['lili', 'faflik']) $('portrait-' + k).innerHTML = portrait(k); };
drawArt();
$('name-faflik').textContent = NAMES.faflik;
bindTouch($('touch'));
bindJoystick($('joy-zone'), $('joy-base'), $('joy-knob'));
bindJoystick($('look-zone'), $('look-base'), $('look-knob'), axis2);
bindLook(canvas);
$('rotate').onclick = () => document.body.classList.add('portrait-ok');

function setMode(mode) {
  MODE = mode;
  document.querySelectorAll('.mode[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
}
function setLevel(level) {
  LEVEL = level;
}
document.querySelectorAll('.mode[data-mode]').forEach((b) => { b.onclick = () => setMode(b.dataset.mode); });

// výběr křečka: v příběhu i s pohledem a levelem, v bonusu jen křeček
function openSelect() {
  MENU.describe(SECTION === 'bonus' ? BONUS : LEVEL);
  $('select-title').textContent = SECTION === 'bonus' ? (BONUSES[BONUS] ? BONUSES[BONUS][1] : 'Kdo poběží v kolečku?') : 'Za koho budeš hrát?';
  for (const id of ['btn-duo', 'btn-net']) $(id).classList.toggle('hidden', !(SECTION === 'bonus' && BONUS === 106));
  show('select');
}
function leaveGame() {
  if (G) G.state = 'over';
  LOBBY.leave();
  $('fade').classList.add('hidden'); $('toast').classList.add('hidden'); $('btn-skip').classList.add('hidden');
  document.body.classList.remove('cut');
}
// bonus 1: nejdřív animace nástupu do auta, pak mapa cesty, pak výběr křečka a hra
function playBonusIntro() {
  SECTION = 'bonus';
  startLevel('lili', BONUS_INTRO);
  show('cut');
  document.body.classList.add('cut');
  $('btn-skip').classList.remove('hidden');
  G.cutDone = afterBonusIntro;
}
function afterBonusIntro() {
  leaveGame();
  show('comic');
  playComic(tripPanels(), openSelect);
}
// seznam levelů: příběh nebo bonusy; po kliknutí na dlaždici se vybírá křeček
const openList = () => show(SECTION === 'bonus' ? 'bonus' : 'levels');
MENU.bindTiles((n) => {
  initAudio();
  if (n === BONUS1) { BONUS = BONUS1; playBonusIntro(); return; }
  if (n >= 100) { SECTION = 'bonus'; BONUS = n; } else { SECTION = 'story'; setLevel(n); }
  openSelect();
});
MENU.bindWear({ renderer, hamster: loneHamster });
let wearFrom = 'title';
const openWear = (from) => { initAudio(); wearFrom = from; MENU.openWear(from === 'win' ? chosen : null); show('wear'); };
$('btn-wear').onclick = () => openWear('title');
$('btn-prize').onclick = () => openWear('win');
$('wear-back').onclick = () => show(wearFrom);
$('select-back').onclick = openList;
$('btn-list').onclick = () => { leaveGame(); openList(); };
$('btn-restart').onclick = () => { startLevel(chosen, G.level); show(null); };
$('btn-play').onclick = () => { initAudio(); SECTION = 'story'; openList(); };
$('btn-bonus').onclick = () => { initAudio(); SECTION = 'bonus'; openList(); };
$('btn-skip').onclick = () => { if (G && G.level === BONUS_INTRO) { G.cutDone = null; afterBonusIntro(); } else skipScene(); };
// animaci jde přeskočit: dopočítá se potichu až do konce
function skipScene() {
  if (!G || G.state !== 'scene') return;
  quietly(() => { for (let i = 0; i < 3000 && G.state === 'scene'; i++) updateScene(1 / 30); });
  $('fade').classList.add('hidden'); $('toast').classList.add('hidden');
  if (G.state === 'play') { G.cam.sb = 0; G.cam.x = G.player.x; G.cam.z = G.player.z; }
}
document.querySelectorAll('.to-title').forEach((b) => { b.onclick = () => { leaveGame(); show('title'); }; });
A.preload().finally(() => {
  for (const id of ['btn-play', 'btn-bonus', 'btn-wear']) $(id).disabled = false;
  $('btn-play').textContent = 'Hrát příběh'; $('btn-bonus').textContent = 'Bonusy';
  window.__ready = true;
});
document.querySelectorAll('.choice').forEach((b) => {
  b.onclick = () => {
    initAudio();
    chosen = b.dataset.kind; forTwo = false;
    if (SECTION === 'bonus') { startLevel(chosen, BONUS); show(null); return; }
    if (LEVEL > 1) { startLevel(chosen, LEVEL); show(null); return; }
    show('comic');
    playComic(introPanels(chosen, NAMES[chosen]), () => { startLevel(chosen); show(null); });
  };
});
$('btn-duo').onclick = () => { initAudio(); chosen = 'lili'; forTwo = true; startLevel('lili', 106); show(null); };
// závod na dvou telefonech: spojení, odveta a co se stane, když druhý telefon odejde
$('btn-net').onclick = () => { initAudio(); leaveGame(); LOBBY.open(); show('net'); };
LOBBY.bind({
  version: VERSION, sound: initAudio, back: openSelect,
  start: (kind) => { chosen = kind; SECTION = 'bonus'; BONUS = 106; forTwo = false; netRun = true; startLevel(kind, 106); show(null); },
  wants: () => { if (G && G.net && G.state === 'win' && !net.mine) $('btn-again').textContent = 'Přijmout odvetu'; },
  pause: (on) => { if (G && G.net && G.state === 'play') toast(on ? `${chosen === 'lili' ? 'Faflík' : 'Lili'} má pauzu` : 'Jede se dál!', 1600); },
  lost: (why) => {
    if (!$('screen-net').classList.contains('hidden')) { LOBBY.gone(why); return; }
    if (!G || !G.net) return;
    if (G.state === 'win') { $('btn-again').disabled = true; $('btn-again').textContent = 'Druhý telefon odešel'; return; }
    if (G.netOver) return;   // oba už dojeli, závěrečná animace se dohraje
    leaveGame(); LOBBY.gone(why); show('net');
  },
});
$('btn-pause').onclick = () => {
  if (!G || G.state !== 'play') return;
  G.state = 'pause'; setInputEnabled(false); show('pause');
  if (G.net) net.pause(true);
};
// fotorežim: z lišty i z pauzy
const openPhoto = () => {
  if (!G || G.duo || G.net || (G.state !== 'play' && G.state !== 'pause')) return;
  G.state = 'pause'; setInputEnabled(false); show('photo'); PHOTO.open(G);
};
$('btn-photo').onclick = $('btn-photo2').onclick = openPhoto;
PHOTO.bind({
  camera, hit: segmentEntry, close: () => $('btn-resume').onclick(),
  // fotka se vykreslí ostřeji než hra, pak se rozlišení vrátí
  shoot(done) {
    renderer.setPixelRatio(Math.min(2.2, Math.max(devicePixelRatio, 1.5))); renderer.setSize(innerWidth, innerHeight, false);
    HDFX.render(0.0001, G); canvas.toBlob(done, 'image/jpeg', 0.93); resize();
  },
});
$('btn-resume').onclick = () => { if (G.net) net.pause(false); G.state = 'play'; setInputEnabled(true); show(null); };
// Telefon může hře vzít grafiku (málo paměti, dlouhá pauza na pozadí): hra se zastaví, po obnovení se vzhled spočítá znovu.
let lost = 0;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('btn-pause').onclick(); lost = setInterval(() => { if (!document.hidden && ++lostFor > 8) location.reload(); }, 1000); });
let lostFor = 0;
canvas.addEventListener('webglcontextrestored', () => { clearInterval(lost); lostFor = 0; HDFX.restore(makeEnv()); });
bindGfx((from) => { drawArt(); show(from); }, () => show('gfx'), () => (G && G.state === 'pause' ? 'pause' : 'title'));
$('btn-quit').onclick = () => { leaveGame(); openList(); };
$('btn-again').onclick = () => {
  if (G && G.net) { $('btn-again').disabled = true; $('btn-again').textContent = 'Čekám na druhý telefon...'; net.again(); return; }
  startLevel(chosen, G ? G.level : 1); show(null); };
// mezi levely příběhu se přehraje krátký komiks
$('btn-next').onclick = () => {
  const level = G.level + 1;
  const go = () => { setLevel(level); startLevel(chosen, level); show(null); };
  const panels = levelPanels(level, chosen, NAMES);
  if (!panels) { go(); return; }
  $('toast').classList.add('hidden');
  show('comic');
  playComic(panels, go);
};
$('btn-other').onclick = () => { leaveGame(); openSelect(); };
// celá obrazovka: iPhone ji webové stránce nedovolí, tam tlačítko zmizí
const fsRoot = document.documentElement;
const fsOn = fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen;
const fsOff = document.exitFullscreen || document.webkitExitFullscreen;
const fsNow = () => document.fullscreenElement || document.webkitFullscreenElement;
if (!fsOn || document.fullscreenEnabled === false) {
  // z ikony na ploše už hra běží bez lišt; jinak na úvodu poradíme, jak si ikonu udělat
  const alone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  document.querySelectorAll('.fs').forEach((b) => {
    if (alone || !b.classList.contains('link')) { b.remove(); return; }
    b.classList.remove('fs');
    b.onclick = () => {
      const tip = document.createElement('p');
      tip.className = 'fs-tip';
      tip.textContent = 'Na iPhonu otevři hru v Safari, dole klepni na Sdílet a vyber Přidat na plochu. Z ikony na ploše pak hra běží přes celý displej.';
      b.replaceWith(tip);
    };
  });
}
document.querySelectorAll('.fs').forEach((b) => {
  b.onclick = () => {
    try {
      const r = fsNow() ? fsOff.call(document) : fsOn.call(fsRoot);
      if (r && r.catch) r.catch(() => {});
    } catch { /* prohlížeč odmítl, hraje se dál v okně */ }
  };
});
$('btn-mute').onclick = () => $('btn-mute').classList.toggle('off', toggleMute());
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (G && G.state === 'play') $('btn-pause').click();
    else if (G && G.state === 'pause') $('btn-resume').click();
  }
});

// pro ladění v konzoli
window.__game = {
  vis: (dt) => updateVisuals(dt),
  ham: loneHamster,
  ppl: PPL, fam: FAM, THREE, assets: A, scene, camera, renderer,
  get api() { return makeApi(G); },
  hd: HDFX,
  get state() { return G; },
  input: { keys, axis, press: setKey },
  view: (...v) => { G.debugView = v.length ? v : null; },
  hide: (y) => levelRoot.traverse((o) => { if (o.isMesh && o.geometry.type === 'BoxGeometry' && Math.abs(o.position.y - y) < 0.3 && o.geometry.parameters.height < 0.5) o.visible = false; }),
  tick: (dt) => { if (!G) return; if (G.state === 'play') update(dt); else if (G.state === 'scene' && G.scene) { updateScene(dt); updateVisuals(dt); } },
  start: (kind = 'lili', mode = MODE, level = 1, two = false) => { forTwo = two; setMode(mode); chosen = kind; SECTION = level >= 100 ? 'bonus' : 'story'; if (level > BONUS_INTRO) BONUS = level; startLevel(kind, level); show(level === BONUS_INTRO ? 'cut' : null); },
};
