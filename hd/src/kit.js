// Stavební pomůcky pro venkovní levely: dlažba, domy, ploty, auta, stromy, lavice.
// Vznikly v levelu 2 (world2.js má vlastní kopii), další venkovní levely berou tyhle.
import { HD } from './hdset.js';
import { hdCar, empty } from './hdcar.js';
import { toyFace } from './hdfamily.js';
import { facade, faceUV, binMesh } from './hdlife.js';
export function makeKit(L) {
  const { THREE, M } = L;
  // ---------- pomůcky
  const deco = (x0, y0, z0, x1, y1, z1, color, o = {}) => L.block(x0, y0, z0, x1, y1, z1, color, { ghost: true, ...o });
  // plocha položená na zemi: silnice, chodník, čára
  const paverTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#8f8778'; g.fillRect(0, 0, 128, 128);
    let k = 3;
    for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) {
      k = (k * 16807) % 2147483647;
      const v = 215 + (k % 40);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x * 32 + (y % 2 ? 16 : 0) + 1, y * 16 + 1, 30, 14);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.kind = 'paver'; return t;
  })();
  // zámková dlažba: kostka 1 x 0,5 jednotky
  function pavers(x0, z0, x1, z1, color, h) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95, map: paverTex.clone() });
    mat.map.repeat.set((x1 - x0) / 4, (z1 - z0) / 4); mat.map.needsUpdate = true;
    return deco(x0, 0, z0, x1, h, z1, color, { mat, cast: false });
  }
  const pad = (x0, z0, x1, z1, color, h = 0.03, tex) => (tex ? pavers(x0, z0, x1, z1, color, h) : deco(x0, 0, z0, x1, h, z1, color, { cast: false }));
  // keř; křeček jím proběhne
  const bush = (x, z, s = 1, color = 0x3f8f45) => L.put(M.sph(1.6 * s, color, 1.2, 0.8, 1.1), x, 1.1 * s, z);
  // nízká černá lampa u cesty
  function bollard(x, z) {
    L.put(M.cyl(0.28, 2.4, 0x26292d), x, 1.2, z);
    L.put(M.cyl(0.3, 0.3, 0xfff3c4), x, 2.5, z, false);
  }
  // litinový sloupek s koulí
  function post(x, z) {
    L.put(M.cyl(0.26, 3, 0x26292d), x, 1.5, z);
    L.put(M.sph(0.42, 0x26292d), x, 3.2, z);
  }
  // betonová lavice s dřevěným sedákem, dá se na ni vyskočit
  function slab(x0, z0, x1, z1) {
    L.block(x0, 0, z0, x1, 1.5, z1, 0x9a9790);
    deco(x0 - 0.1, 1.5, z0 - 0.1, x1 + 0.1, 1.75, z1 + 0.1, 0x7a4a2c);
    L.block(x0, 1.5, z0, x1, 1.75, z1, 0, { hide: true });
  }
  function boulder(x, z, s) {
    const m = L.put(M.sph(s, 0x8f9194, 1.25, 0.75, 1), x, s * 0.55, z);
    m.rotation.y = x;
    L.block(x - s, 0, z - s * 0.8, x + s, s * 1.2, z + s * 0.8, 0, { hide: true });
  }
  function bin(x, z, color) {
    if (HD.pbr) { L.put(binMesh(color), x, 0, z); L.block(x - 0.9, 0, z - 0.9, x + 0.9, 4.4, z + 0.9, 0, { hide: true }); return; }
    L.put(M.cyl(0.9, 2.6, color, 1.05), x, 1.3, z);
    L.block(x - 0.8, 0, z - 0.8, x + 0.8, 2.6, z + 0.8, 0, { hide: true });
  }
  function sign(x, z, side, color) {
    const H = HD.pbr ? 13 : 8, W = HD.pbr ? 3.2 : 2.2;
    L.put(M.cyl(0.14, H, 0x8c97a1), x, H / 2, z, false);
    turn(L.put(M.box(W, W, 0.12, color), x, H, z, false), FACE[side]);
  }
  const unseen = (x0, z0, x1, z1, h = 30) => L.block(x0, 0, z0, x1, h, z1, 0, { hide: true });
  const turn = (mesh, rotY) => { mesh.rotation.y = rotY; return mesh; };
  const RED_POST = 0xc2332d;
  const FACE = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 };
  const label = (text, x, y, z, side, opts) => turn(L.label(text, x, y, z, opts), FACE[side]);
  let ts = 11;
  const rnd = () => (ts = (ts * 16807) % 2147483647) / 2147483647;

  const PLAIN = new Set([0xf4f1ea, 0xbcd0ec, 0xe0502f, 0xb5503c, 0xb5392f]);   // domy s vlastním vchodem nebo nápisy: bez balkonů
  const winTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x * 3 + y * 5) % 7 === 0 ? '#ffe9a8' : '#6f8fb0'; g.fillRect(x * 32 + 7, y * 32 + 8, 18, 16); }
    const t = new THREE.CanvasTexture(c); t.userData.kind = 'win'; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  // panelák: kvádr s okny, čtyři okna a čtyři patra na 48 jednotek
  function house(x0, z0, x1, z1, h, color, o = {}) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, map: winTex.clone() });
    mat.map.repeat.set(Math.max(x1 - x0, z1 - z0) / 48, h / 48);
    mat.map.needsUpdate = true;
    const wall = L.block(x0, 0, z0, x1, h, z1, color, { mat, ghost: !!o.far, cast: !o.far });
    if (HD.pbr) { faceUV(wall.mesh || wall, x0, z0, x1, z1, h); facade(L, x0, z0, x1, z1, h, color, { plain: PLAIN.has(color), ...o }); }
    deco(x0 - 0.15, 0, z0 - 0.15, x1 + 0.15, 1.6, z1 + 0.15, 0x8f8a84, { cast: false });   // sokl
  }

  const meshTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.strokeStyle = '#7d8790'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke();
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  // pletivo mezi dvěma body na jedné ose, se sloupky; křeček ani kamera skrz neprojdou
  function fence(x0, z0, x1, z1, h) {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), len = alongX ? x1 - x0 : z1 - z0;
    const mat = new THREE.MeshBasicMaterial({ map: meshTex.clone(), transparent: true, side: THREE.DoubleSide, alphaTest: 0.3 });
    mat.map.repeat.set(len / 1.2, h / 1.2); mat.map.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), mat);
    if (!alongX) m.rotation.y = Math.PI / 2;
    L.put(m, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, false);
    if (alongX) L.block(x0, 0, z0 - 0.2, x1, h, z0 + 0.2, 0, { hide: true });
    else L.block(x0 - 0.2, 0, z0, x0 + 0.2, h, z1, 0, { hide: true });
    for (let i = 0, n = Math.max(1, Math.round(len / 9)); i <= n; i++) {
      const k = i / n;
      L.put(M.cyl(0.22, h + 0.3, 0x59626b), x0 + (x1 - x0) * k, (h + 0.3) / 2, z0 + (z1 - z0) * k, false);
    }
  }

  // auto: předek míří k -z
  function carMesh(color) {
    if (HD.pbr) return hdCar(color);
    const g = new THREE.Group();
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    add(M.box(4.4, 1.6, 10.4, color), 0, 1.8, 0);
    add(M.box(4.0, 1.5, 5.6, color), 0, 3.3, 0.5);
    add(M.box(4.06, 1.0, 5.0, 0x26323d), 0, 3.35, 0.5);
    add(M.box(3.5, 1.0, 5.66, 0x26323d), 0, 3.35, 0.5);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(M.cyl(1.0, 0.8, 0x1d1f22), sx * 1.9, 1.0, sz * 3.3).rotation.z = Math.PI / 2;
    for (const sx of [-1, 1]) {
      add(M.box(0.9, 0.5, 0.2, 0xfff3b0), sx * 1.5, 2.0, -5.2);
      add(M.box(0.9, 0.5, 0.2, 0xd6303a), sx * 1.5, 2.0, 5.2);
    }
    return g;
  }
  // hatchback (tátova Mazda 3): dlouhá kapota, střecha až dozadu, šikmá záď. Předek míří k -z.
  function hatchback(color) {
    if (HD.pbr) return hdCar(color, true);
    const g = new THREE.Group();
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const side = (pts, width, mat) => {
      const sh = new THREE.Shape();
      pts.forEach(([u, v], i) => (i ? sh.lineTo(u, v) : sh.moveTo(u, v)));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: width, bevelEnabled: false });
      geo.rotateY(Math.PI / 2);                    // u míří dopředu (k -z), šířka podél x
      geo.translate(-width / 2, 0, 0);
      const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); return m;
    };
    const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.25 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x1b242c, roughness: 0.2, metalness: 0.3 });
    const black = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.8 });
    side([[-5.2, 0.9], [-5.35, 2.1], [-5.25, 2.9], [-3.9, 4.5], [-1.2, 4.75], [0.3, 4.65], [2.3, 3.15], [4.8, 2.7], [5.3, 2.0], [5.25, 0.9]], 4.4, paint);
    side([[-4.5, 3.25], [1.9, 3.2], [0.25, 4.45], [-1.2, 4.55], [-3.75, 4.3]], 4.46, glass);           // boční okna
    side([[-5.3, 0.85], [-5.3, 1.25], [5.3, 1.25], [5.3, 0.85]], 4.48, black);                          // černý práh a nárazníky dole
    for (const u of [-1.3]) side([[u - 0.07, 3.2], [u + 0.07, 3.2], [u + 0.07, 4.56], [u - 0.07, 4.56]], 4.5, paint);   // sloupek mezi dveřmi
    const ws = add(new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.1, 2.35), glass), 0, 3.96, -1.3); ws.rotation.x = -0.64;   // čelní sklo
    const rw = add(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 1.5), glass), 0, 3.83, 4.5); rw.rotation.x = 0.87;      // sklo pátých dveří
    add(new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.14, 0.8), paint), 0, 4.62, 3.95);                                     // spoiler nad zádí
    for (const sx of [-1, 1]) {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.6), paint), sx * 2.4, 3.35, -1.5);                           // zrcátka
      add(M.box(1.3, 0.28, 0.2, 0xfff3b0), sx * 1.45, 2.35, -5.2);
      add(M.box(1.3, 0.3, 0.2, 0xd6303a), sx * 1.45, 2.95, 5.22);
      for (const sz of [-3.4, 3.3]) {
        add(new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.8, 18), black), sx * 1.9, 1.08, sz).rotation.z = Math.PI / 2;
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.84, 10), new THREE.MeshStandardMaterial({ color: 0x3a3f45, metalness: 0.5, roughness: 0.4 })), sx * 1.9, 1.08, sz).rotation.z = Math.PI / 2;
      }
    }
    add(M.box(1.6, 0.5, 0.1, 0xf4f4f0), 0, 2.2, 5.33);                                                                    // značka
    return g;
  }
  // Natálka nebo Terezka: výška, barva vlasů, kudrnaté, barva svetru, barva kalhot; yaw 0 se dívá k +z
  function girl(h, hair, curly, top, yaw = Math.PI / 2, legs = 0x34506e) {
    const g = new THREE.Group(), k = h / 8;
    const add = (m, x, y, z) => { m.position.set(x * k, y * k, z * k); m.scale.multiplyScalar(k); g.add(m); return m; };
    for (const x of [-0.55, 0.55]) add(M.box(0.8, 3, 0.9, legs), x, 1.5, 0);
    add(M.box(2.3, 2.8, 1.4, top), 0, 4.4, 0);
    g.userData.arms = [-1, 1].map((sx) => { const a = new THREE.Group(); const m = M.box(0.6, 2.4, 0.7, top); m.position.y = -1.1; a.add(m); a.position.set(sx * 1.45 * k, 5.6 * k, 0); a.scale.setScalar(k); g.add(a); return a; });
    add(M.sph(1.1, 0xf3cdb0), 0, 6.9, 0);
    toyFace(add, curly);
    if (curly) {
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; add(M.sph(0.5, hair), Math.cos(a) * 1.05, Math.sin(a) > 0.4 ? 7.85 : 7.2 + Math.sin(i * 2.4) * 0.5, Math.sin(a) * (Math.sin(a) > 0.4 ? 0.8 : 1) - 0.15); }
      add(M.sph(1.05, hair, 1.05, 0.7, 1.05), 0, 7.6, -0.1);
    } else {
      add(M.sph(1.16, hair, 1, 0.75, 1), 0, 7.35, -0.12);
      add(M.box(2.2, 3.6, 0.5, hair), 0, 5.6, -0.95);
      for (const x of [-1.05, 1.05]) add(M.box(0.3, 2.6, 0.9, hair), x, 6, -0.3);
    }
    g.rotation.y = yaw; g.visible = false;
    return g;
  }
  // v realistickém vzhledu je zelená jenom tátova Mazda
  const CAR_COLORS = HD.pbr ? [0xf2c230, 0xd6303a, 0x2f6fb5, 0xf2f2f0, 0xf5b81c, 0x3a3f45, 0x9aa4ad, 0xe0662a, 0x7a4fb5] : [0xd6303a, 0x2f6fb5, 0xf2f2f0, 0x3a3f45, 0xf2c94c, 0x9aa4ad, 0x2b8a3e, 0x7a4fb5];
  let carNo = 0;
  const nextColor = () => CAR_COLORS[carNo++ % CAR_COLORS.length];
  // zaparkované auto; pod podvozkem křeček proběhne. rot 0 = předek k severu, Math.PI / 2 = k západu
  function parked(x, z, rot, color = nextColor(), solid = true) {
    const m = L.put(empty(carMesh(color)), x, 0, z);
    m.rotation.y = rot;
    const side = Math.abs(Math.sin(rot)) > 0.5, A = HD.pbr ? 11.1 : 5.2, B = HD.pbr ? 4.5 : 2.2, lx = side ? A : B, lz = side ? B : A;
    if (solid) L.block(x - lx, HD.pbr ? 1.7 : 1.0, z - lz, x + lx, HD.pbr ? 8.4 : 4.05, z + lz, 0, { hide: true });
  }
  // jedoucí auta v pruhu podél osy z; dir -1 jede na sever
  function traffic(x, dir, n, z0, z1, k = 1) {
    const speed = 5.5 * L.speed * k;
    for (let i = 0; i < n; i++) {
      const mesh = L.put(carMesh(nextColor()), x, 0, z0);
      if (dir > 0) mesh.rotation.y = Math.PI;
      L.mover({ mesh, x, y: 0, z: z0 + (z1 - z0) * ((i + rnd() * 0.35) / n), axis: 'z', min: z0, max: z1, speed: speed * dir, w: HD.pbr ? 9 : 4.2, h: HD.pbr ? 8.4 : 4, d: HD.pbr ? 22 : 10.2 });
    }
  }

  function tree(x, z, s = 1, crown = 0x4f9d4a, crown2 = 0x5fb558) {
    if (HD.pbr) s *= 1.3;
    L.put(M.cyl(0.9 * s, 9 * s, 0x7a5236), x, 4.5 * s, z).userData.tree = { x, z, s, c: crown, c2: crown2 };   // v HD ho nahradí skutečný strom
    L.put(M.sph(5 * s, crown, 1, 1.1, 1), x, 12 * s, z).userData.ofTree = true;
    L.put(M.sph(3.4 * s, crown2, 1, 1, 1), x + 2.5 * s, 15 * s, z + 1.5 * s).userData.ofTree = true;
    L.put(M.sph(3 * s, crown2, 1, 1, 1), x - 2.6 * s, 13.5 * s, z - 1.8 * s).userData.ofTree = true;
    L.block(x - 0.8 * s, 0, z - 0.8 * s, x + 0.8 * s, 8 * s, z + 0.8 * s, 0, { hide: true });
  }
  // přechod přes silnici vedoucí podél osy z
  function zebra(x0, x1, z0, z1) {
    for (let x = x0 + 0.8; x < x1 - 1; x += 3.2) pad(x, z0, x + 1.7, z1, 0xf4f4f0, 0.06);
  }
  return { deco, pavers, pad, bush, bollard, post, slab, boulder, bin, sign, unseen, turn, FACE, label, rnd, house, fence, carMesh, hatchback, girl, nextColor, parked, traffic, tree, zebra };
}
