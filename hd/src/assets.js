// Načítání hotových 3D modelů (soubory .glb ve složce assets/models).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MODEL_NAMES = [
  'desk', 'chairDesk', 'books', 'bedSingle', 'bear', 'cardboardBoxClosed', 'rugDoormat', 'rugRound',
  'pottedPlant', 'coatRackStanding', 'doorway', 'sideTable', 'lampRoundFloor', 'bookcaseOpen',
  'carrot', 'burger', 'lili', 'faflik', 'spider', 'tarantula', 'sneaker', 'skate',
  'rugRectangle', 'lampWall', 'lampSquareCeiling', 'plantSmall1', 'trashcan',
  'loungeSofaCorner', 'televisionModern', 'cabinetTelevision', 'kitchenCabinet', 'kitchenSink', 'kitchenStove',
  'kitchenFridge', 'kitchenCabinetUpper', 'bookcaseClosedDoors', 'tableCoffee', 'pillow', 'pillowBlue', 'laptop', 'lampRoundTable',
];
const cache = new Map();

// Chybějící model hru nezastaví, místo něj se použije náhradní tvar.
// Kde hosting neumí soubory .glb, stačí přibalit assets/models.json (tools/bundle.py).
export async function preload() {
  const loader = new GLTFLoader();
  let bundle = null;
  try {
    const r = await fetch('../assets/models.json');
    if (r.ok) bundle = await r.json();
  } catch { /* balíček není, načtou se jednotlivé soubory */ }
  const one = (n) => {
    if (bundle && bundle[n]) {
      const bytes = Uint8Array.from(atob(bundle[n]), (ch) => ch.charCodeAt(0));
      return loader.parseAsync(bytes.buffer, '../assets/models/');
    }
    return loader.loadAsync(`../assets/models/${n}.glb`);
  };
  await Promise.all(MODEL_NAMES.map((n) => one(n).then((g) => cache.set(n, g)).catch(() => {})));
}

export const has = (name) => cache.has(name);
export const animations = (name) => (cache.get(name) ? cache.get(name).animations : []);

// Kopie modelu s vlastními materiály, aby šla jednotlivě zprůhlednit.
export function instance(name) {
  const src = cache.get(name);
  if (!src) return null;
  const o = src.scene.clone(true);
  o.traverse((c) => {
    if (c.isMesh) c.material = Array.isArray(c.material) ? c.material.map((m) => m.clone()) : c.material.clone();
  });
  return o;
}

// Natáhne model přesně do zadaného kvádru. S `uniform` zachová proporce a vystředí ho.
export function fitTo(obj, x0, y0, z0, x1, y1, z1, rot = 0, uniform = false) {
  const g = new THREE.Group();
  obj.rotation.y = rot;
  g.add(obj);
  const b = new THREE.Box3().setFromObject(g);
  const s = b.getSize(new THREE.Vector3());
  const sx = (x1 - x0) / s.x, sy = (y1 - y0) / s.y, sz = (z1 - z0) / s.z;
  if (uniform) {
    const k = Math.min(sx, sy, sz);
    g.scale.setScalar(k);
    const c = b.getCenter(new THREE.Vector3());
    g.position.set((x0 + x1) / 2 - c.x * k, y0 - b.min.y * k, (z0 + z1) / 2 - c.z * k);
  } else {
    g.scale.set(sx, sy, sz);
    g.position.set(x0 - b.min.x * sx, y0 - b.min.y * sy, z0 - b.min.z * sz);
  }
  return g;
}

// Přebarví části modelu, které mají materiál pojmenovaný 'Main'.
export function tint(obj, color) {
  obj.traverse((c) => {
    if (!c.isMesh) return;
    for (const m of [].concat(c.material)) if (m.name === 'Main') m.color.set(color);
  });
  return obj;
}
