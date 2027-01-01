// Level 1 ve 3D: byt a dům podle půdorysu (Pudorysy levelu/Pudorys Level 1.pdf).
// Souřadnice: x na východ, z na jih, y nahoru. Podlaha třetího patra je y = 0, přízemí y = -36.
// Na jednotku připadá 2,5 bodu půdorysu.
// Vzhled pro Realismus staví hdbyt.js: co je v B.stary, zůstává hračkovému vzhledu, B.novy je kus, který ho nahradí. Kolize jsou společné.
import { byt } from './hdbyt.js';
export function buildWorld1(L) {
  const { THREE, M, hard, touch } = L;
  const B = byt(L);
  const swap = (fn, ...novy) => { B.novy(...novy); return B.stary(fn); };
  const lampa = (x0, y0, z0, x1, y1, z1) => { B.lampa(x0, x1, z0, z1, y1); B.stary(() => L.item('lampSquareCeiling', x0, y0, z0, x1, y1, z1, { solid: false })); };
  const N = -Math.PI / 2, S = Math.PI / 2, E = 0;   // kam se dívá kamera
  const PINK = 0xffdcea, CREAM = 0xfff0cf, SAGE = 0xe3ecdd, HOUSE = 0xf2ede3, STAIR = 0xf2ede3, OUT = 0xc9c2b8;
  const SHAFT = 0xb4513e, TILE = 0xe6d9c0, STRIPE = 0x3a2c26;   // cihlově červená šachta, béžová dlažba, tmavé pásky

  // ---------- stavební pomůcky
  // Zeď podél osy x v místě z. a = barva strany k severu, b = strany k jihu. Otvory: [od, do, spodek, vršek].
  function wallX(x0, x1, z, y0, y1, a, b, o = {}) {
    const slab = (xa, xb, ya, yb) => {
      if (xb - xa < 0.01 || yb - ya < 0.01) return;
      if (a === b) L.block(xa, ya, z - 0.3, xb, yb, z + 0.3, a, { tex: o.tex ?? 'plaster', cast: false });
      else {
        L.block(xa, ya, z - 0.3, xb, yb, z, a, { tex: o.texA ?? 'plaster', cast: false });
        L.block(xa, ya, z, xb, yb, z + 0.3, b, { tex: o.texB ?? 'plaster', cast: false });
      }
    };
    let at = x0;
    for (const [ha, hb, h0, h1] of (o.holes || [])) {
      slab(at, ha, y0, y1);
      slab(ha, hb, y0, y0 + h0);
      slab(ha, hb, y0 + h1, y1);
      at = hb;
    }
    slab(at, x1, y0, y1);
  }
  // Zeď podél osy z v místě x. a = strana k západu, b = strana k východu.
  function wallZ(x, z0, z1, y0, y1, a, b, o = {}) {
    const slab = (za, zb, ya, yb) => {
      if (zb - za < 0.01 || yb - ya < 0.01) return;
      if (a === b) L.block(x - 0.3, ya, za, x + 0.3, yb, zb, a, { tex: o.tex ?? 'plaster', cast: false });
      else {
        L.block(x - 0.3, ya, za, x, yb, zb, a, { tex: o.texA ?? 'plaster', cast: false });
        L.block(x, ya, za, x + 0.3, yb, zb, b, { tex: o.texB ?? 'plaster', cast: false });
      }
    };
    let at = z0;
    for (const [ha, hb, h0, h1] of (o.holes || [])) {
      slab(at, ha, y0, y1);
      slab(ha, hb, y0, y0 + h0);
      slab(ha, hb, y0 + h1, y1);
      at = hb;
    }
    slab(at, z1, y0, y1);
  }
  const floor = (x0, z0, x1, z1, y, color, tex) => L.block(x0, y - 1, z0, x1, y, z1, color, { tex, cast: false });
  const ceil = (x0, z0, x1, z1, y, color = 0xf7f4ef) => L.block(x0, y, z0, x1, y + 0.4, z1, color, { ghost: true, cast: false });
  const deco = (x0, y0, z0, x1, y1, z1, color, o = {}) => L.block(x0, y0, z0, x1, y1, z1, color, { ghost: true, ...o });
  const turn = (mesh, rotY) => { mesh.rotation.y = rotY; return mesh; };
  // směr, kterým se dívá věc na zdi: 'n' = visí na severní zdi a kouká na jih atd.
  const FACE = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 };

  function picture(x, y, z, w, h, kind, side) {
    const g = new THREE.Group();
    g.add(M.box(w + 0.5, h + 0.5, 0.16, 0xf7f1e8));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: L.art(kind), roughness: 0.9 }));
    p.position.z = 0.09;
    g.add(p);
    turn(L.put(g, x, y, z, false), FACE[side]);
  }
  const label = (text, x, y, z, side, opts) => turn(L.label(text, x, y, z, opts), FACE[side]);

  // dveře cizího bytu, jen na ozdobu
  function flatDoor(x, y, z, side, text) {
    const g = new THREE.Group();
    g.add(M.box(5.2, 8.6, 0.16, 0x2b2422));
    const leaf = M.box(4.4, 8, 0.24, 0x5e3524); leaf.position.set(0, -0.3, 0.06); g.add(leaf);
    const knob = M.sph(0.22, 0xc9ced3); knob.position.set(1.6, -0.4, 0.3); g.add(knob);
    const mat = M.box(4.6, 0.08, 2.4, 0xb08a4f); mat.position.set(0, -4.26, 1.5); g.add(mat);
    turn(L.put(g, x, y + 4.3, z, false), FACE[side]);
    const off = { n: [0, 0.2], s: [0, -0.2], w: [0.2, 0], e: [-0.2, 0] }[side];
    label(text, x + off[0] * 1.2, y + 9.6, z + off[1] * 1.2, side, { size: 0.8, color: '#5b6b78' });
  }

  // plyšák poskládaný z koulí
  function plush(x, y, z, color, kind, rotY = 0, k = 1) {
    const g = new THREE.Group();
    const add = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); return m; };
    add(M.sph(0.8, color, 1, 1.05, 0.9), 0, 0.85, 0);
    add(M.sph(0.62, color), 0, 2.0, 0.05);
    add(M.sph(0.3, 0xfff4e6, 1, 0.8, 0.8), 0, 1.85, 0.5);
    add(M.sph(0.08, 0x2a2024), 0, 1.95, 0.76);
    for (const sx of [-1, 1]) {
      add(M.sph(0.08, 0x1a1a1a), sx * 0.24, 2.15, 0.55);
      if (kind === 'bunny') add(M.sph(0.2, color, 1, 3.2, 0.6), sx * 0.3, 2.95, 0);
      else add(M.sph(0.24, color, 1, 1, 0.6), sx * 0.48, 2.5, 0);
      add(M.sph(0.3, color, 1, 1.5, 1), sx * 0.82, 1.1, 0.15);
      add(M.sph(0.36, color, 1, 0.8, 1.4), sx * 0.45, 0.25, 0.5);
    }
    g.scale.setScalar(k);
    g.rotation.y = rotY;
    return swap(() => L.put(g, x, y, z), 'plysak', x, y, z, color, kind, rotY, k);
  }

  // Klec: vanička s pilinami, mřížky dokola, kolečko, domeček, napáječka a miska.
  function cage(x0, z0, y, guest) {
    const w = 4.2, len = 5.6, h = 3.3, x1 = x0 + w, z1 = z0 + len;
    L.block(x0, y, z0, x1, y + h + 0.4, z1, 0, { hide: true });
    deco(x0 - 0.1, y, z0 - 0.1, x1 + 0.1, y + 0.55, z1 + 0.1, guest ? 0x74c0fc : 0xff8fb8);
    deco(x0 + 0.1, y + 0.4, z0 + 0.1, x1 - 0.1, y + 0.72, z1 - 0.1, 0xead7a8, { tex: 'plaster', cast: false });
    // piliny
    const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.03, 0.09), new THREE.MeshStandardMaterial({ color: 0xf3e3bb, roughness: 1 }), 140);
    const dummy = new THREE.Object3D();
    let seed = 11 + x0 * 7 + z0;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 140; i++) {
      dummy.position.set(x0 + 0.3 + rnd() * (w - 0.6), y + 0.73 + rnd() * 0.07, z0 + 0.3 + rnd() * (len - 0.6));
      dummy.rotation.set(rnd() * 0.6, rnd() * 6.3, rnd() * 0.6);
      dummy.updateMatrix();
      chips.setMatrixAt(i, dummy.matrix);
    }
    chips.receiveShadow = true;
    L.raw(chips);
    // mřížky: svislé dráty po obvodu, dvířka na východní straně jsou otevřená
    const wire = new THREE.MeshStandardMaterial({ color: 0xb9c2cc, metalness: 0.7, roughness: 0.35 });
    const posts = [];
    for (let zz = z0; zz <= z1 + 0.01; zz += 0.35) { posts.push([x0, zz]); if (zz < z0 + 3.3 || zz > z0 + 4.9) posts.push([x1, zz]); }
    for (let xx = x0 + 0.35; xx < x1 - 0.01; xx += 0.35) { posts.push([xx, z0]); posts.push([xx, z1]); }
    const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, h, 6), wire, posts.length);
    posts.forEach(([px, pz], i) => { dummy.position.set(px, y + 0.5 + h / 2, pz); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); bars.setMatrixAt(i, dummy.matrix); });
    L.raw(bars);
    const roofN = Math.round(len / 0.35) + 1;
    const roof = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, w, 6), wire, roofN);
    for (let i = 0; i < roofN; i++) { dummy.position.set(x0 + w / 2, y + 0.5 + h, z0 + i * 0.35); dummy.rotation.set(0, 0, Math.PI / 2); dummy.updateMatrix(); roof.setMatrixAt(i, dummy.matrix); }
    L.raw(roof);
    for (const yy of [y + 0.55, y + 0.5 + h / 2, y + 0.5 + h]) {
      for (const zz of [z0, z1]) deco(x0, yy - 0.05, zz - 0.05, x1, yy + 0.05, zz + 0.05, 0x9aa7b5, { mat: wire, cast: false });
      deco(x0 - 0.05, yy - 0.05, z0, x0 + 0.05, yy + 0.05, z1, 0x9aa7b5, { mat: wire, cast: false });
      if (yy > y + h) deco(x1 - 0.05, yy - 0.05, z0, x1 + 0.05, yy + 0.05, z1, 0x9aa7b5, { mat: wire, cast: false });
    }
    // otevřená dvířka
    const door = new THREE.Group();
    for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6), wire); b.position.set(0.2 + i * 0.35, 0, 0); door.add(b); }
    for (const yy of [-1.1, 1.1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.08), wire); b.position.set(0.85, yy, 0); door.add(b); }
    L.put(door, x1, y + 1.9, z0 + 4.9, false);
    // běhací kolečko: točí se pořád, jako by z něj křeček právě seskočil
    const wheel = new THREE.Group();
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.5, side: THREE.DoubleSide });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.8, 28, 1, true), rimMat);
    rim.rotation.z = Math.PI / 2;
    wheel.add(rim);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      const rung = M.box(0.84, 0.07, 0.14, 0xf2a83b);
      rung.position.set(0, Math.cos(a) * 1.1, Math.sin(a) * 1.1);
      rung.rotation.x = a;
      wheel.add(rung);
    }
    for (let i = 0; i < 3; i++) { const sp = M.box(0.06, 2.2, 0.12, 0xf2a83b); sp.position.x = -0.4; sp.rotation.x = i * Math.PI / 3; wheel.add(sp); }
    L.put(wheel, x0 + 1.1, y + 2.0, z0 + 1.5);
    L.spinner(wheel, 'x', guest ? 5 : 9);
    deco(x0 + 0.35, y + 0.6, z0 + 1.4, x0 + 0.55, y + 2.1, z0 + 1.6, 0x8f9aa5);
    deco(x0 + 0.3, y + 0.6, z0 + 0.9, x0 + 0.7, y + 0.8, z0 + 2.1, 0x8f9aa5);
    // dřevěný domeček se střechou a kulatým vchodem
    const hx = x0 + 2.9, hz = z0 + 1.5;
    deco(hx - 0.95, y + 0.7, hz - 0.9, hx + 0.95, y + 1.9, hz + 0.9, 0xcf9b5c, { tex: 'wood' });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xa8663a, roughness: 0.85 });
    for (const sx of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 2.1), roofMat);
      r.rotation.z = -sx * 0.62;
      L.put(r, hx + sx * 0.56, y + 2.28, hz);
    }
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x2a1b12 }));
    L.put(hole, hx, y + 1.2, hz + 0.91, false);
    const win = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), new THREE.MeshBasicMaterial({ color: 0x2a1b12 }));
    L.put(win, hx - 0.96, y + 1.4, hz, false).rotation.y = -Math.PI / 2;
    // napáječka na mřížce
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.5, 14), new THREE.MeshStandardMaterial({ color: 0x8fd3ff, transparent: true, opacity: 0.6, roughness: 0.1 }));
    L.put(bottle, x0 + 0.42, y + 2.3, z0 + 4.4, false);
    L.put(M.cyl(0.3, 0.25, 0x2f6fb5), x0 + 0.42, y + 3.15, z0 + 4.4, false);
    const spout = M.cyl(0.05, 0.7, 0xd0d5da); spout.rotation.z = -0.9;
    L.put(spout, x0 + 0.7, y + 1.4, z0 + 4.4, false);
    // miska se semínky a kus mrkve
    L.put(M.cyl(0.55, 0.28, 0x6fcf97, 0.45), x0 + 2.2, y + 0.86, z0 + 4.2);
    for (let i = 0; i < 7; i++) L.put(M.sph(0.09, i % 2 ? 0x3b3340 : 0xe9dcb4, 1, 0.6, 1.5), x0 + 2.2 + Math.cos(i) * 0.25, y + 1.03, z0 + 4.2 + Math.sin(i * 1.7) * 0.25, false).rotation.y = i;
    L.item('carrot', x0 + 3.0, y + 0.72, z0 + 3.5, x0 + 3.5, y + 1.0, z0 + 4.6, { solid: false, uniform: true });
    // tunel
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.5, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xb197fc, roughness: 0.5, side: THREE.DoubleSide }));
    tube.rotation.z = Math.PI / 2;
    L.put(tube, x0 + 2.4, y + 1.12, z0 + 2.95);
    if (guest && L.A.has(guest)) {
      const pal = L.A.instance(guest);
      const fit = L.A.fitTo(pal, x0 + 2.2, y + 0.72, z0 + 3.2, x0 + 3.4, y + 1.6, z0 + 4.0, 0, true);
      fit.rotation.y = 0.9;
      B.zivy(() => L.raw(fit));
    }
  }

  function chair(x0, z0, rot) {
    L.block(x0, 0, z0, x0 + 3.2, 3.3, z0 + 3.2, 0, { hide: true });
    swap(() => L.item('chairDesk', x0, 0, z0, x0 + 3.2, 6.4, z0 + 3.2, { rot, solid: false }), 'zidle', x0, z0, z0 < 15 ? 0xb9828c : 0x6f8f97);
  }

  // okno se sklem a rámem ve zdi podél osy z
  function windowZ(x, z0, z1, y0, y1) {
    deco(x - 0.06, y0, z0, x + 0.06, y1, z1, 0, { mat: L.glass(0.16), cast: false });
    L.block(x - 0.3, y0, z0, x + 0.3, y1, z1, 0, { hide: true });
    const F = 0xf4f6f8;
    for (const yy of [y0, y1]) deco(x - 0.4, yy - 0.2, z0 - 0.2, x + 0.4, yy + 0.2, z1 + 0.2, F, { cast: false });
    for (const zz of [z0, (z0 + z1) / 2, z1]) deco(x - 0.4, y0, zz - 0.2, x + 0.4, y1, zz + 0.2, F, { cast: false });
    deco(x - 0.9, y0 - 0.4, z0 - 0.4, x + 0.5, y0 - 0.2, z1 + 0.4, F, { cast: false });
  }

  function windowX(x0, x1, z, y0, y1) {
    deco(x0, y0, z - 0.06, x1, y1, z + 0.06, 0, { mat: L.glass(0.16), cast: false });
    L.block(x0, y0, z - 0.3, x1, y1, z + 0.3, 0, { hide: true });
    const F = 0xf4f6f8;
    for (const yy of [y0, y1]) deco(x0 - 0.2, yy - 0.2, z - 0.4, x1 + 0.2, yy + 0.2, z + 0.4, F, { cast: false });
    for (const xx of [x0, (x0 + x1) / 2, x1]) deco(xx - 0.2, y0, z - 0.4, xx + 0.2, y1, z + 0.4, F, { cast: false });
  }

  // šatní skříň u východní zdi předsíně: čtyři dveře, prostřední dvoje se zrcadlem, pod nimi dva šuplíky
  function wardrobe(z0, z1) {
    const X = 21.9, BODY = 0xdcd9d3, FRONT = 0xe6e3dd, BLACK = 0x1f2225;
    L.block(X, 0, z0, 25.7, 13.2, z1, BODY);
    deco(X + 0.25, 0, z0 + 0.1, X + 0.3, 0.7, z1 - 0.1, 0xc9c6c0, { cast: false });
    const w = z1 - z0, a = z0 + w * 0.22, b = z1 - w * 0.22, mid = (z0 + z1) / 2, g = 0.05;
    const face = (za, zb, ya, yb, o) => deco(X - 0.12, ya, za + g, X, yb, zb - g, FRONT, { cast: false, ...o });
    face(z0, a, 0.8, 13.1);
    face(b, z1, 0.8, 13.1);
    face(a, b, 0.8, 2.7);
    face(a, b, 2.75, 4.65);
    const mirror = L.steel(0.04, 0xf2f6f9);
    B.stary(() => { face(a, mid, 4.7, 13.1, { mat: mirror }); face(mid, b, 4.7, 13.1, { mat: mirror }); });
    B.zrcadlo('x', X - 0.12, a + g, b - g, 4.7, 13.1, -1);
    for (const z of [a - 0.3, mid, b + 0.3]) deco(X - 0.24, 5.6, z - 0.06, X - 0.12, 8.4, z + 0.06, BLACK, { cast: false });
    for (const y of [2.5, 4.45]) deco(X - 0.24, y, mid - 1.1, X - 0.12, y + 0.1, mid + 1.1, BLACK, { cast: false });
  }

  // ---------- byt: dětský pokoj
  floor(0, -6, 32, 28, 0, 0xd9b382, 'wood');
  ceil(0, -6, 32, 28, 16);
  wallX(0, 32, 28, 0, 16, PINK, OUT, { texA: 'dots', holes: [[7, 18, 5, 11.5]] });
  windowX(7, 18, 28, 5, 11.5);
  wallZ(32, -6, 28, 0, 16, PINK, OUT, { texA: 'dots' });
  wallZ(0, -6, 28, 0, 16, SAGE, PINK, { texB: 'dots' });
  wallX(0, 32, -6, 0, 16, CREAM, PINK, { texB: 'dots', holes: [[7, 16, 0, 9]] });
  for (const [a, b] of [[0.3, 7], [16, 31.7]]) deco(a, 0, -5.7, b, 0.5, -5.56, 0xffffff, { cast: false });
  deco(0.3, 0, 27.56, 31.7, 0.5, 27.7, 0xffffff, { cast: false });
  deco(0.3, 0, -5.7, 0.44, 0.5, 27.7, 0xffffff, { cast: false });
  deco(31.56, 0, -5.7, 31.7, 0.5, 27.7, 0xffffff, { cast: false });
  swap(() => L.item('rugRound', 9.5, 0, 7.5, 22.5, 0.1, 20.5, { solid: false }), 'koberecKruh', 16, 14, 6.3);
  lampa(14.5, 13.4, 12.5, 17.5, 16, 15.5);

  // dva psací stoly u západní zdi, na každém klec jednoho křečka
  const other = hard ? 'lili' : 'faflik';
  L.block(0.3, 5.6, 5.5, 5.6, 6, 16.5, 0, { hide: true });
  swap(() => L.item('desk', 0.3, 0, 5.5, 5.6, 6, 16.5, { rot: Math.PI / 2, solid: false }), 'stul', 0.3, 5.5, 5.6, 16.5, 6);
  L.block(0.3, 5.6, 17, 5.6, 6, 27.7, 0, { hide: true });
  swap(() => L.item('desk', 0.3, 0, 17, 5.6, 6, 27.7, { rot: Math.PI / 2, solid: false }), 'stul', 0.3, 17, 5.6, 27.7, 6);
  cage(0.7, 6, 6, null);
  cage(0.7, 17.6, 6, other);
  L.spawn(3.4, 6, 13.6, E);
  label('Start', 0.35, 11.5, 14.5, 'w', { size: 1.1, color: '#d6336c' });
  L.item('books', 1.2, 6, 14.6, 3.2, 7.2, 16.2, { rot: 0.4 });
  L.item('laptop', 1.6, 6, 24.2, 4.4, 7.8, 26.6, { rot: Math.PI / 2, solid: false });
  L.item('lampRoundTable', 0.8, 6, 12.2, 2, 8.4, 13.4, { solid: false });
  chair(6.3, 12.6, -Math.PI / 2);
  chair(6.3, 21.5, -Math.PI / 2);
  L.block(9.6, 0, 14.2, 12, 1.6, 16.6, 0x74c0fc);            // kostky jako schůdek ze židle
  L.block(9.9, 0, 11.6, 11.7, 1.4, 13.4, 0xffd43b);
  L.block(10.1, 1.6, 14.7, 11.5, 2.9, 16.1, 0xff6b6b);

  // dvě postele: jedna u východní zdi, druhá u jižní
  swap(() => L.item('bedSingle', 25.4, 0, 3, 31.4, 3.4, 17, { rot: 0, solid: false }), 'postel', 25.4, 3, 31.4, 17, 'z', -1, 0xd6a9b3, 0xf0e4dc);
  L.block(25.4, 0, 3, 31.4, 2.5, 17, 0, { hide: true, bouncy: true });
  swap(() => L.item('bedSingle', 12.5, 0, 21.6, 26.5, 3.4, 27.6, { rot: Math.PI / 2, solid: false }), 'postel', 12.5, 21.6, 26.5, 27.6, 'x', 1, 0x86a5b5, 0xe9ece6);
  L.block(12.5, 0, 21.6, 26.5, 2.5, 27.6, 0, { hide: true, bouncy: true });
  B.stary(() => {
    L.item('pillowBlue', 26.6, 2.5, 3.6, 30.2, 3.5, 6, { solid: false });
    L.item('pillow', 23, 2.5, 22.8, 25.6, 3.5, 26.4, { rot: Math.PI / 2, solid: false });
  });
  // plyšáci
  plush(28.4, 2.5, 8.4, 0xb98a5e, 'bear', -1.6, 1.3);
  plush(28.6, 2.5, 12.5, 0xf3c4d8, 'bunny', -1.4, 1.1);
  plush(15, 2.5, 25.6, 0xbfa58a, 'bear', 3.0, 1.15);
  plush(18.6, 2.5, 25.8, 0x9ad0f5, 'bunny', 3.3, 0.95);
  plush(21.3, 2.5, 25.2, 0xffe08a, 'bear', 2.9, 0.8);
  plush(29.3, 0, 21.4, 0xd9a066, 'bear', -2.2, 1.9);
  L.block(27.9, 0, 20, 30.7, 4, 22.8, 0, { hide: true });
  plush(22.6, 0, 3.4, 0xc7b3f5, 'bunny', 0.5, 1.5);
  L.block(21.6, 0, 2.6, 23.6, 3.6, 4.4, 0, { hide: true });
  plush(8.4, 0, 25.3, 0xa8e6b0, 'bear', 2.2, 1.2);
  // police, hračky, obrázky
  swap(() => L.item('bookcaseOpen', 17, 0, -5.6, 21.6, 10.5, -3.6, { rot: 0 }), 'knihovna', 17, -5.6, 21.6, -3.6, 10.5);
  // komoda s hračkami u východní zdi
  swap(() => L.item('cabinetTelevision', 27.4, 0, -5.4, 31.4, 4, 2.2, { rot: -Math.PI / 2 }), 'komoda', 27.4, -5.4, 31.4, 2.2, 4);
  plush(29.4, 4, -3.6, 0xffb3c7, 'bunny', -1.5, 0.9);
  L.block(28.6, 4, -1.4, 30.4, 5.3, 0.4, 0x74c0fc);
  L.block(29, 5.3, -1.1, 30.1, 6.3, 0, 0xffd43b);
  L.put(M.sph(0.7, 0x63e6be), 29.5, 4.7, 1.4);
  L.put(M.sph(0.9, 0xff8787), 24.4, 0.9, 19.4);
  L.block(23.5, 0, 18.5, 25.3, 1.8, 20.3, 0, { hide: true });
  L.item('skate', 9.6, 0, 3, 12.8, 3.2, 4.6, { rot: 0.5, solid: false, uniform: true });
  L.block(10, 0, 3, 12.4, 1.6, 4.6, 0, { hide: true });
  picture(0.36, 11, 22.5, 3.4, 3.4, 'hamster', 'w');
  picture(24.5, 10.5, -5.64, 4.4, 3.4, 'kids', 'n');
  picture(31.64, 10.4, 10, 3.2, 3.2, 'skates', 'e');
  picture(31.64, 10.8, 22, 3, 3, 'heart', 'e');
  picture(24, 10.4, 27.64, 3.4, 3.4, 'dog', 's');
  L.tip(0, 4, 7, 28, 6, touch ? 'Páčkou vlevo běž, tahem vpravo se rozhlížej. Tlačítkem ↟ skoč.' : 'Šipkami běž a zatáčej, mezerníkem skoč. Myší nebo Q a E se rozhlížíš.');
  L.tip(7, -5.5, 32, 28, 0, 'Semínka ukazují cestu. Dveřmi ven z pokojíčku!');
  for (const [x, z] of [[3.4, 15.2], [3.4, 16]]) L.seed(x, 7, z);
  for (const [x, z] of [[13.5, 15.5], [15.5, 13], [15.5, 10], [14, 7], [12.5, 4.5], [11.5, 1], [11.5, -3]]) L.seed(x, 1, z);
  for (const [x, z] of [[28.4, 14.5], [16.5, 24.6]]) L.seed(x, 3.5, z);
  for (const [x, z] of [[20, 17], [24, 12], [29, 25.5], [4, 2.5]]) L.seed(x, 1, z);

  // ---------- byt: obývák s kuchyní
  floor(-32, -22, 0, 28, 0, 0xc99b6a, 'wood');
  ceil(-32, -22, 0, 28, 16);
  wallX(-32, 0, 28, 0, 16, SAGE, OUT, { holes: [[-28, -16, 3.5, 10.5], [-14, -5, 0, 10.5]] });
  // dveře na balkon jsou zavřené, vedle nich okno
  // při pohledu z pokoje jsou dveře vlevo a okno vpravo
  deco(-14, 0, 27.94, -5, 10.5, 28.06, 0, { mat: L.glass(0.18), cast: false });
  L.block(-14, 0, 27.7, -5, 10.5, 28.3, 0, { hide: true });
  for (const x of [-14, -5]) deco(x - 0.2, 0, 27.6, x + 0.2, 10.5, 28.4, 0xf4f6f8, { cast: false });
  deco(-14.2, 10.3, 27.6, -4.8, 10.7, 28.4, 0xf4f6f8, { cast: false });
  deco(-13.5, 4.6, 27.5, -13.1, 5.6, 27.7, 0x8d99a3, { cast: false });
  windowX(-28, -16, 28, 3.5, 10.5);
  floor(-30, 28.3, -3, 40, 0, 0xb9b2a6, 'tile');
  for (const [xa, za, xb, zb] of [[-30, 39.7, -3, 40], [-30, 28.3, -29.7, 40], [-3.3, 28.3, -3, 40]]) {
    L.block(xa, 3.6, za, xb, 4, zb, 0x5b6168, { cast: false });
    L.block(xa, 0, za, xb, 3.6, zb, 0, { mat: L.glass(0.25), cast: false });
  }
  swap(() => L.item('pottedPlant', -29, 0, 36, -26, 6, 39, {}), 'kytka', -29, 0, 36, -26, 6, 39, 1);
  swap(() => L.item('plantSmall1', -7, 0, 37, -5, 2.4, 39, { solid: false }), 'kytka', -7, 0, 37, -5, 2.4, 39, 2);
  wallZ(-32, -22, 28, 0, 16, OUT, SAGE);
  wallX(-32, 0, -22, 0, 16, OUT, SAGE);
  wallZ(0, -22, -6, 0, 16, SAGE, CREAM, { holes: [[-20, -11, 0, 9]] });
  wallZ(0, -44, -22, 0, 16, OUT, CREAM);
  swap(() => L.item('loungeSofaCorner', -31.4, 0, 6, -18, 5, 24, { rot: Math.PI }), 'pohovka', -31.4, 6, -18, 24, 5, 0x2f5788).traverse((c) => {
    // potah gauče je v modelu materiál „carpet“, přebarvíme ho na modro
    if (c.isMesh) for (const m of [].concat(c.material)) if (m.name === 'carpet') m.color.set(0x3f7fd6);
  });
  swap(() => L.item('rugRectangle', -19, 0, 8, -8, 0.1, 22, { solid: false }), 'koberec', -19, 8, -8, 22, 'obyvak');
  swap(() => L.item('tableCoffee', -16.5, 0, 12, -11.5, 2.2, 18, {}), 'stolek', -16.5, 12, -11.5, 18, 2.2);
  L.item('burger', -14.8, 2.2, 14.2, -13.2, 3.3, 15.8, { solid: false, uniform: true });
  swap(() => {
    L.item('cabinetTelevision', -5, 0, 10, -0.6, 3, 22, { rot: -Math.PI / 2 });
    L.item('televisionModern', -3.6, 3, 11.5, -2, 8.4, 20.5, { rot: -Math.PI / 2, solid: false });
  }, 'televize', -5, 10, -0.6, 22, 3);
  swap(() => L.item('pottedPlant', -4, 0, 24, -1, 6, 27, {}), 'kytka', -4, 0, 24, -1, 6, 27, 0);
  swap(() => {
    L.item('kitchenCabinet', -31.4, 0, -21.6, -27, 4.6, -18, {});
    L.item('kitchenCabinet', -27, 0, -21.6, -22.6, 4.6, -18, {});
    // linka zatáčí do rohu a pokračuje podél západní zdi
    L.item('kitchenCabinet', -31.4, 0, -18, -27.8, 4.6, -13.6, { rot: Math.PI / 2 });
    L.item('kitchenSink', -31.4, 0, -13.6, -27.8, 4.6, -9.2, { rot: Math.PI / 2 });
    L.item('kitchenCabinet', -31.4, 0, -9.2, -27.8, 4.6, -4.8, { rot: Math.PI / 2 });
    L.item('kitchenCabinet', -31.4, 0, -4.8, -27.8, 4.6, -0.4, { rot: Math.PI / 2 });
    for (const z of [-18, -13.6, -9.2]) L.item('kitchenCabinetUpper', -31.4, 8.4, z, -29.4, 12, z + 4.4, { rot: Math.PI / 2, solid: false });
    L.item('kitchenStove', -22.6, 0, -21.6, -18.2, 4.6, -18, {});
    L.item('kitchenCabinet', -18.2, 0, -21.6, -13.8, 4.6, -18, {});
    L.item('kitchenFridge', -13.4, 0, -21.6, -8.6, 10, -17.6, {});
    for (const x of [-31.4, -27, -22.6]) L.item('kitchenCabinetUpper', x, 8.4, -21.6, x + 4.4, 12, -19.6, { solid: false });
  }, 'kuchyn');
  picture(-31.64, 10.5, 15, 4.4, 4.4, 'dog', 'w');
  lampa(-17.5, 13.4, 1.5, -14.5, 16, 4.5);
  for (let i = 0; i < 6; i++) L.seed(-13 + Math.cos(i * 1.05) * 5.5, 1, 4 + Math.sin(i * 1.05) * 5.5 - 6);
  L.carrot(-22, 1.2, -10);
  L.tip(-32, -22, -0.5, 28, 0, 'Obývák. Mrkev doplní srdíčko.');

  // ---------- byt: předsíň
  floor(0, -44, 26, -6, 0, 0xc9a26b, 'wood');
  ceil(0, -44, 26, -6, 16);
  wallZ(26, -44, -6, 0, 16, CREAM, OUT);
  wallX(0, 26, -44, 0, 16, HOUSE, CREAM, { holes: [[5, 15, 0, 9]] });
  wardrobe(-41.4, -25.2);
  wardrobe(-24.8, -8.6);
  // vchodové dveře bytu, pootevřené dovnitř; panty jsou na východní straně
  {
    const FR = 0x5a3d26;
    deco(4.6, 0, -44.4, 5, 9.4, -43.6, FR, { cast: false });
    deco(15, 0, -44.4, 15.4, 9.4, -43.6, FR, { cast: false });
    deco(4.6, 9, -44.4, 15.4, 9.4, -43.6, FR, { cast: false });
    const g = new THREE.Group();
    const at = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    at(M.box(9.8, 8.9, 0.36, 0x8a5a36), -4.9, 4.5, 0);
    for (const y of [2.5, 6.5]) for (const k of [0.2, -0.2]) at(M.box(7.4, 3.2, 0.06, 0x9c6a42), -4.9, y, k);
    for (const k of [0.34, -0.34]) {
      at(M.box(0.5, 1.5, 0.08, 0xd9dde1), -8.9, 4.4, k * 0.6);
      at(M.box(1.5, 0.22, 0.22, 0xd9dde1), -8.4, 4.6, k);
    }
    at(M.sph(0.16, 0x2b2f33), -4.9, 6.9, -0.2);
    L.put(g, 15, 0, -44, true).rotation.y = 1.15;
    label('317', 10, 10.3, -44.5, 's', { size: 0.9, color: '#5b6b78' });
  }
  L.item('coatRackStanding', 0.8, 0, -41, 3.6, 9, -38.2, {});
  L.item('sneaker', 1.2, 0, -33, 3.4, 1.8, -28, { rot: Math.PI / 2, tint: 0xff6b6b });
  L.item('sneaker', 4.2, 0, -32.4, 6.4, 1.8, -27.4, { rot: Math.PI / 2, tint: 0xff6b6b });
  L.item('sneaker', 1.2, 0, -26, 3.2, 1.6, -21.6, { rot: -Math.PI / 2, tint: 0x4dabf7 });
  swap(() => L.item('rugDoormat', 6, 0, -43.4, 14, 0.1, -39.6, { solid: false }), 'koberec', 6, -43.4, 14, -39.6, 'rohoz', null);
  swap(() => L.item('rugRectangle', 6, 0, -36, 17, 0.1, -12, { solid: false }), 'koberec', 6, -36, 17, -12, 'predsin');
  swap(() => L.item('sideTable', 16.5, 0, -10, 20.5, 3.6, -6.6, {}), 'botnik', 16.5, -10, 20.5, -6.6, 3.6);
  swap(() => L.item('plantSmall1', 17.6, 3.6, -9.2, 19.4, 5.8, -7.4, { solid: false }), 'kytka', 17.6, 3.6, -9.2, 19.4, 5.8, -7.4, 1);
  lampa(11.5, 13.4, -23.5, 14.5, 16, -20.5);
  picture(0.36, 10.4, -32, 3.2, 3.2, 'heart', 'w');
  L.zone(11.5, 0, -10, 4.5, N);
  L.tip(0.5, -43.5, 26, -6.5, 0, touch ? 'Pavouk! Tlačítkem ● střílíš semínka, tlačítkem ⟳ se roztočíš.' : 'Pavouk! Pravým Shiftem střílíš semínka, klávesou C se roztočíš.');
  L.roamer(11, 0, -22, [3, -40, 20, -10], false);
  if (hard) L.roamer(14, 0, -34, [3, -40, 20, -10], true);
  for (let z = -10; z >= -40; z -= 6) L.seed(z < -20 ? 10 : 11.5, 1, z);

  // ---------- dlouhá chodba domu, chodí tudy lidé
  floor(0, -134, 22, -44, 0, TILE, 'tile');
  for (const [x, z] of [[1, -58], [15, -72], [1, -88], [15, -104], [1, -120]]) deco(x, 0, z, x + 6, 0.03, z + 1.1, STRIPE, { cast: false });
  // hasičák a hydrant na zdi
  L.put(M.cyl(0.5, 2, 0xd62828), 0.9, 4.6, -70, false);
  L.put(M.cyl(0.16, 0.5, 0x2b2422), 0.9, 5.85, -70, false);
  deco(21.5, 4, -82, 21.7, 7, -79, 0xf4f4f0);
  deco(21.42, 4.3, -81.7, 21.5, 6.7, -79.3, 0xd62828, { cast: false });
  ceil(0, -134, 22, -44, 16, 0xe6ebef);
  wallZ(0, -134, -44, 0, 16, OUT, HOUSE);
  wallZ(22, -104, -44, 0, 16, HOUSE, OUT);
  wallZ(22, -134, -104, 0, 16, HOUSE, HOUSE, { holes: [[-122, -110, 0, 9]] });
  wallX(0, 22, -134, 0, 16, OUT, HOUSE);
  flatDoor(0.32, 0, -54, 'w', '316');
  flatDoor(21.68, 0, -54, 'e', '318');
  flatDoor(0.32, 0, -126, 'w', '319');
  flatDoor(11, 0, -133.68, 'n', '320');
  label('317', 10, 10.4, -44.34, 'n', { size: 0.9, color: '#5b6b78' });
  for (const z of [-70, -100]) swap(() => L.item('pottedPlant', 19, 0, z, 21.4, 5.4, z + 2.4, {}), 'kytka', 19, 0, z, 21.4, 5.4, z + 2.4, 2);
  L.item('trashcan', 0.6, 0, -86, 2.4, 3, -84.2, {});
  for (const z of [-62, -92, -122]) lampa(9.5, 13.4, z - 1.5, 12.5, 16, z + 1.5);
  L.zone(10, 0, -48, 5, N);
  L.tip(0.5, -108, 21.5, -45, 0, 'Pozor na nohy! Když se na zemi objeví stín, uteč.');
  (hard ? [-62, -76, -90, -104] : [-64, -82, -100]).forEach((z, i) => L.stomp(11, 0, z, i * 0.37, 3, 19));
  if (hard) L.roamer(11, 0, -118, [3, -130, 19, -108], false);
  for (let z = -50; z >= -110; z -= 6) L.seed(11, 1, z);
  for (const x of [14, 18, 22, 26, 30]) L.seed(x, 1, -116);
  label('VÝTAH A SCHODY →', 21.66, 11, -116, 'e', { size: 0.9, color: '#fff', bg: '#4b6cb7' });

  // ---------- chodby u výtahu ve třech patrech a schodiště, které se kolem výtahu točí
  const steelDoor = L.steel(0.3), steelFrame = L.steel(0.45, 0xaab2b9), steelCab = L.steel(0.22, 0xe2e6ea);
  wallZ(22, -165, -134, -37, 16, OUT, STAIR);
  wallX(22, 70, -165, -37, 16, OUT, STAIR);
  wallZ(70, -165, -134, -37, 16, STAIR, OUT);
  ceil(22, -165, 70, -134, 16, 0xe6ebef);
  floor(22, -165, 70, -134, -36, TILE, 'tile');
  // výtahová šachta
  wallZ(37.3, -152, -134, -37, 16, SHAFT, 0x30353b);
  wallZ(54.7, -152, -134, -37, 16, 0x30353b, SHAFT);
  wallX(37, 55, -151.7, -37, 16, SHAFT, 0x30353b);

  const lift = { mid: 46, half: 5, zFront: -134, zIn: -142 };
  function liftDoor(y, working, name) {
    wallX(36.7, 55.3, -134.3, y, y + (y === 0 ? 16 : 12), 0x30353b, SHAFT, { holes: working ? [[41, 51, 0, 7.5]] : [] });
    const zd = working ? -134.3 : -133.9;
    const d1 = L.put(new THREE.Mesh(new THREE.BoxGeometry(5, 7.5, 0.2), steelDoor), 43.5, y + 3.75, zd, false);
    const d2 = L.put(new THREE.Mesh(new THREE.BoxGeometry(5, 7.5, 0.2), steelDoor), 48.5, y + 3.75, zd, false);
    for (const x of [40.3, 51]) deco(x, y, -134.05, x + 0.7, y + 8.2, -133.7, 0, { mat: steelFrame, cast: false });
    deco(40.3, y + 7.5, -134.05, 51.7, y + 8.2, -133.7, 0, { mat: steelFrame, cast: false });
    deco(44.6, y + 8.5, -134.02, 47.4, y + 9.7, -133.85, 0x15181c, { cast: false });
    label(name, 46, y + 9.1, -133.82, 'n', { size: 0.75, color: '#ffa94d' });
    if (!working) return null;
    // kabina
    L.block(37.6, y - 1, -151.4, 54.4, y, -134.6, 0x3a3f45, { cast: false });
    L.block(39.6, y, -148.4, 40, y + 8.4, -134.6, 0, { mat: steelCab, cast: false });
    L.block(52, y, -148.4, 52.4, y + 8.4, -134.6, 0, { mat: steelCab, cast: false });
    L.block(39.6, y, -148.8, 52.4, y + 8.4, -148.4, 0, { mat: steelCab, cast: false });
    deco(39.6, y + 8.4, -148.8, 52.4, y + 8.7, -134.6, 0, { mat: steelCab, cast: false });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(7, 0.1, 5), new THREE.MeshBasicMaterial({ color: 0xfff7e0 }));
    L.put(lamp, 46, y + 8.35, -141.5, false);
    const glow = new THREE.PointLight(0xfff1d0, 30, 16, 1.6);
    glow.position.set(46, y + 7, -141.5);
    L.raw(glow);
    const rail = M.cyl(0.14, 11, 0xf1f3f5); rail.rotation.z = Math.PI / 2; rail.material = steelFrame;
    L.put(rail, 46, y + 3.2, -148.05, false);
    deco(41.5, y + 4.2, -148.38, 50.5, y + 7.6, -148.33, 0, { mat: L.steel(0.06, 0xf4f7fa), cast: false });
    const solid = L.block(41, y, -134.6, 51, y + 7.5, -134, 0, { hide: true });
    return { y, d1, d2, anim: 0, solid };
  }
  lift.top = liftDoor(0, true, '3');
  liftDoor(-12, false, '2');
  liftDoor(-24, false, '1');
  lift.bottom = liftDoor(-36, true, '0');
  // přivolávač: červený hřib na sloupku, trefuje se semínkem
  deco(53.3, 0, -130.7, 53.7, 1.5, -130.3, 0, { mat: steelFrame });
  deco(52.9, 1.5, -131.1, 54.1, 2.7, -129.9, 0, { mat: steelFrame });
  lift.button = L.put(new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), new THREE.MeshStandardMaterial({ color: 0xe03131, emissive: 0x7a1010, roughness: 0.35 })), 53.5, 2.85, -130.5, false);
  lift.button.scale.y = 0.6;
  lift.box = [52.6, hard ? 0.9 : 0.25, -131.4, 54.4, 3.4, -129.6];
  L.lift(lift);

  for (const [fi, H] of [[3, 0], [2, -12], [1, -24], [0, -36]]) {
    const top = fi === 3 ? 16 : H + 12, x0 = fi === 0 ? 37 : 22;
    // chodba u výtahu
    floor(x0, -134, 70, -104, H, TILE, 'tile');
    for (const [x, z] of [[42, -112], [56, -124], [60, -110]]) deco(x, H, z, x + 6, H + 0.03, z + 1.1, STRIPE, { cast: false });
    if (fi > 0) {
      // velké číslo patra na tmavém panelu, pod ním radiátor
      deco(39, H + 0.4, -104.44, 44.6, H + 10.6, -104.3, STRIPE, { cast: false });
      label(String(fi), 41.8, H + 6.6, -104.48, 's', { size: 6, color: '#ffffff' });
      label(`${fi}13-${fi}15   ${fi}16-${fi}20`, 41.8, H + 2.6, -104.48, 's', { size: 0.55, color: '#ffffff' });
      deco(45.4, H + 0.6, -104.9, 49.4, H + 3, -104.3, 0xf4f4f0);
    }
    if (fi === 3) ceil(22, -134, 70, -104, 16, 0xe6ebef);
    if (fi !== 3) wallZ(x0, -134, -104, H, top - 1, fi === 0 ? OUT : OUT, HOUSE);
    wallZ(70, -134, -104, H, top - (fi === 3 ? 0 : 1), HOUSE, OUT, { holes: [[-127, -111, 3, 10]] });
    windowZ(70, -127, -111, H + 3, H + 10);
    wallX(x0, 70, -104, H, top - (fi === 3 ? 0 : 1), HOUSE, fi === 0 ? HOUSE : OUT, { holes: fi === 0 ? [[47, 59, 0, 9]] : [] });
    label(fi === 0 ? 'Přízemí' : `${fi}. patro`, 62.5, H + 8.6, -133.66, 'n', { size: 1.1, color: '#5b6b78' });
    lampa(44.5, top - (fi === 3 ? 2.6 : 3.6), -120.5, 47.5, top - (fi === 3 ? 0 : 1), -117.5);
    swap(() => L.item('pottedPlant', 66.4, H, -108, 69, H + 5.6, -105.4, {}), 'kytka', 66.4, H, -108, 69, H + 5.6, -105.4, 0);
    if (fi === 3) {
      wallX(55, 70, -134, 0, 16, STAIR, HOUSE);
      label('SCHODY ↓', 29.5, 10.5, -104.34, 's', { size: 1, color: '#fff', bg: '#2f9e44' });
      label('VÝTAH', 46, 11.2, -133.66, 'n', { size: 1, color: '#fff', bg: '#4b6cb7' });
    }
    if (fi === 0) continue;
    if (fi !== 3) { flatDoor(22.32, H, -119, 'w', 'Chodba'); flatDoor(34, H, -104.32, 's', `${fi}16`); flatDoor(60, H, -104.32, 's', `${fi}17`); }
    // tři ramena schodů kolem šachty: po západní straně, vzadu a po východní zpátky
    const stepCol = (i) => (i % 2 ? 0xe6d9c0 : 0xd9ccb2);
    for (let i = 0; i < 8; i++) {
      const y1 = H - 0.5 * (i + 1), a = 2.25 * i;
      L.block(22.3, y1 - 1, -136.25 - a, 37, y1, -134 - a, stepCol(i), { cast: false });
      L.block(37 + a, y1 - 5, -164.7, 39.25 + a, y1 - 4, -152, stepCol(i), { cast: false });
      L.block(55, y1 - 9, -152 + a, 69.7, y1 - 8, -149.75 + a, stepCol(i), { cast: false });
      if (i % 2) { L.seed(29.5, y1 + 1, -135.1 - a); L.seed(38.1 + a, y1 - 3, -158.3); L.seed(62.3, y1 - 7, -150.9 + a); }
    }
    L.block(22.3, H - 5, -164.7, 37, H - 4, -152, TILE, { tex: 'tile', cast: false });
    L.block(55, H - 9, -164.7, 69.7, H - 8, -152, TILE, { tex: 'tile', cast: false });
    // zábradlí podél šachty
    for (const [xa, za, xb, zb] of [[37.9, -152, 37.9, -134], [37, -152.6, 55, -152.6], [54.1, -152, 54.1, -134]]) {
      const len = Math.hypot(xb - xa, zb - za);
      const r = M.box(len, 0.26, 0.26, 0xc89a5a);
      const drop = xa === 37.9 ? [H + 2.6, H - 1.4] : xa === 37 ? [H - 1.4, H - 5.4] : [H - 5.4, H - 9.4];
      r.position.set((xa + xb) / 2, (drop[0] + drop[1]) / 2, (za + zb) / 2);
      if (xa === 37) r.rotation.z = -Math.atan2(4, len);
      else { r.rotation.y = Math.PI / 2; r.rotation.x = 0; r.rotation.z = (xa === 37.9 ? 1 : -1) * Math.atan2(4, len); r.rotation.order = 'YXZ'; }
      L.raw(r);
    }
    L.zone(62, H - 12, -130, 6, S);
    if (hard) L.roamer(30, H - 4, -158, [24, -163, 35.5, -153.5], false);
  }
  L.zone(28, 0, -116, 5, E);
  L.tip(22.5, -133.5, 70, -104.5, 0, hard ? 'Výtah: vyskoč a tref semínkem červený hřib. Nebo seběhni schody kolem výtahu.' : 'Výtah: tref semínkem červený hřib a vejdi do dveří. Nebo seběhni schody kolem výtahu.');
  for (const [H, big] of [[-12, false], [-24, hard]]) {
    L.roamer(46, H, -118, [25, -131, 67, -107], big);
    if (hard) L.roamer(34, H, -112, [25, -131, 67, -107], false);
    for (let x = 58; x >= 30; x -= 5) L.seed(x, H + 1, -128);
  }
  L.carrot(46, -22.8, -110);
  L.seed(46, 1, -128); L.seed(40, 1, -128); L.seed(34, 1, -129);

  // ---------- přízemí: chodba, prosklené dveře, hala se schránkami a východ
  const GLASS = L.glass(0.22);
  function slidingZ(x, z0, z1, y, h) {   // dveře ve zdi podél osy z, křídla jedou do stran
    const mid = (z0 + z1) / 2, half = (z1 - z0) / 2, leaves = [];
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, h, half), GLASS));
      for (const [w, hh, py, pz] of [[half, 0.3, h / 2 - 0.15, 0], [half, 0.3, -h / 2 + 0.15, 0], [0.3, h, 0, -half / 2 + 0.15], [0.3, h, 0, half / 2 - 0.15]]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, hh, w), steelFrame); bar.position.set(0, py, pz); g.add(bar);
      }
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2, 0.14), steelFrame); handle.position.set(0, 0, -s * (half / 2 - 0.7)); g.add(handle);
      L.put(g, x, y + h / 2, mid + s * half / 2, false);
      leaves.push({ mesh: g, axis: 'z', from: mid + s * half / 2, by: s * half * 0.95 });
    }
    L.autoDoor({ x, y, z: mid, r: 9, leaves });
  }
  function slidingX(x0, x1, z, y, h) {
    const mid = (x0 + x1) / 2, half = (x1 - x0) / 2, leaves = [];
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(half, h, 0.12), GLASS));
      for (const [w, hh, px, py] of [[half, 0.3, 0, h / 2 - 0.15], [half, 0.3, 0, -h / 2 + 0.15], [0.3, h, -half / 2 + 0.15, 0], [0.3, h, half / 2 - 0.15, 0]]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, hh, 0.2), steelFrame); bar.position.set(px, py, 0); g.add(bar);
      }
      L.put(g, mid + s * half / 2, y + h / 2, z, false);
      leaves.push({ mesh: g, axis: 'x', from: mid + s * half / 2, by: s * half * 0.95 });
    }
    L.autoDoor({ x: mid, y, z, r: 9, leaves });
  }
  slidingX(47, 59, -104, -36, 9);
  floor(8, -104, 75, -73, -36, TILE, 'tile');
  for (const [x, z] of [[50, -98], [54, -90], [62, -84]]) deco(x, -36, z, x + 1.1, -35.97, z + 6, STRIPE, { cast: false });
  deco(40, -36, -73.36, 68, -25, -73.3, 0x8a2040, { cast: false });   // vínová stěna v hale
  ceil(8, -104, 75, -73, -25, 0xf1eee8);
  wallX(8, 37, -104, -36, -25, OUT, HOUSE);
  wallX(70, 75, -104, -36, -25, OUT, HOUSE);
  wallZ(8, -104, -73, -36, -25, OUT, HOUSE);
  wallX(8, 75, -73, -36, -25, HOUSE, OUT);
  // východ: skleněná stěna s posuvnými dveřmi, je přes ni vidět ven
  wallZ(75, -104, -73, -36, -25, HOUSE, OUT, { holes: [[-100, -77, 0, 9.4]] });
  deco(74.94, -36, -100, 75.06, -26.6, -95, 0, { mat: GLASS, cast: false });
  deco(74.94, -36, -82, 75.06, -26.6, -77, 0, { mat: GLASS, cast: false });
  for (const z of [-100, -95, -82, -77]) deco(74.8, -36, z - 0.15, 75.2, -26.6, z + 0.15, 0x3a4046, { cast: false });
  L.block(74.7, -36, -100, 75.3, -27, -95, 0, { hide: true });
  L.block(74.7, -36, -82, 75.3, -27, -77, 0, { hide: true });
  slidingZ(75, -95, -82, -36, 9.4);
  label('VEN', 74.6, -25.9, -88.5, 'e', { size: 1.1, color: '#fff', bg: '#2f9e44' });
  // poštovní schránky
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
    deco(11 + i * 2.9, -33 + j * 2.3, -103.7, 13.5 + i * 2.9, -31.1 + j * 2.3, -103.1, 0xa3acb4);
    deco(11.5 + i * 2.9, -32 + j * 2.3, -103.1, 13 + i * 2.9, -31.8 + j * 2.3, -103.05, 0x5a4a1e, { cast: false });
  }
  label('SCHRÁNKY', 22.5, -27.4, -103.66, 'n', { size: 0.9, color: '#5b6b78' });
  // vrata do garáže jsou zavřená
  deco(8.3, -36, -96, 8.5, -28, -80, 0x8d99a3);
  for (let i = 0; i < 9; i++) deco(8.5, -35.4 + i * 0.85, -96, 8.56, -35.3 + i * 0.85, -80, 0x6f7b85, { cast: false });
  label('GARÁŽE', 8.36, -26.8, -88, 'w', { size: 0.9, color: '#fff', bg: '#6f7b85' });
  swap(() => L.item('pottedPlant', 70, -36, -78, 73.4, -29.5, -74.6, {}), 'kytka', 70, -36, -78, 73.4, -29.5, -74.6, 1);
  swap(() => L.item('rugDoormat', 68.5, -36, -93, 74.5, -35.9, -84, { rot: Math.PI / 2, solid: false }), 'koberec', 68.5, -93, 74.5, -84, 'rohoz', null, -36);
  // velké zrcadlo na západní zdi chodby
  deco(37.6, -35.4, -131, 37.9, -26.6, -122, 0x6b4a2f, { cast: false });
  B.stary(() => deco(37.9, -35, -130.6, 37.96, -27, -122.4, 0, { mat: L.steel(0.03, 0xf6f9fb), cast: false }));
  B.zrcadlo('x', 37.96, -130.6, -122.4, -35, -27, 1);
  L.zone(53, -36, -100, 5, S);
  L.roamer(40, -36, -88, [12, -101, 68, -76], true);
  if (hard) L.roamer(60, -36, -80, [12, -101, 68, -76], false);
  for (const [x, z] of [[58, -128], [54, -122], [53, -115], [53, -108], [56, -98], [60, -93], [64, -90], [68, -88.5], [72, -88.5]]) L.seed(x, -35, z);
  L.tip(8.5, -103.5, 75, -73.5, -36, 'Ven prosklenými dveřmi!');
  L.goal([76.6, -40, -96, 85, -20, -81]);
  L.bounds(-60);

  // ---------- venku: trávník, chodník, stromy a paneláky za oknem
  const sky = (x0, z0, x1, z1, color, y = -36) => L.block(x0, y - 1, z0, x1, y, z1, color, { cast: false });
  sky(75.3, -300, 420, 120, 0x86c97a);
  sky(70.3, -300, 75.3, -104.3, 0x86c97a);
  sky(70.3, -72.7, 75.3, 120, 0x86c97a);
  sky(-260, 40, 75.3, 300, 0x86c97a);
  sky(-260, -300, -33, 40, 0x86c97a);
  deco(75.3, -36, -96, 140, -35.95, -81, 0xd8d2c6, { cast: false });
  deco(104, -36, -300, 116, -35.94, 120, 0xd8d2c6, { cast: false });
  deco(128, -36, -300, 150, -35.93, 120, 0x6d7278, { cast: false });
  const winTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x * 3 + y * 5) % 7 === 0 ? '#ffe9a8' : '#6f8fb0'; g.fillRect(x * 32 + 7, y * 32 + 8, 18, 16); }
    const t = new THREE.CanvasTexture(c); t.userData.kind = 'win'; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  for (const [x, z, w, d, h, col] of [[250, -260, 26, 50, 52, 0xe8d9c4], [262, -165, 30, 44, 70, 0xd5e3ee], [246, -62, 26, 40, 46, 0xf0e0b8], [300, -215, 30, 50, 84, 0xe4cfd0], [305, -110, 28, 44, 62, 0xcfe0cf], [258, 30, 30, 44, 58, 0xe6dccb]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, map: winTex.clone() }));
    m.material.map.repeat.set(Math.round(d / 18), Math.round(h / 18)); m.material.map.needsUpdate = true;
    L.put(m, x, -36 + h / 2, z, false);
  }
  let ts = 5;
  const tr = () => (ts = (ts * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 16; i++) {
    const x = 92 + tr() * 30 + (i % 3 === 0 ? 62 : 0), z = -280 + i * 24 + tr() * 10;
    if (z > -104 && z < -72 && x < 104) continue;
    const s = 0.8 + tr() * 0.7;
    L.put(M.cyl(0.9 * s, 9 * s, 0x7a5236), x, -36 + 4.5 * s, z, false);
    L.put(M.sph(5 * s, 0x4f9d4a, 1, 1.1, 1), x, -36 + 12 * s, z, false);
    L.put(M.sph(3.4 * s, 0x5fb558, 1, 1, 1), x + 2.5 * s, -36 + 15 * s, z + 1.5 * s, false);
  }
  for (const [x, y, z, s] of [[160, 40, -150, 9], [190, 52, -60, 12], [150, 30, 10, 8], [230, 60, -230, 14]]) {
    const cloud = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const [ox, oz, k] of [[0, 0, 1], [0.9, 0.4, 0.75], [-0.9, -0.3, 0.7]]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(s * k, 14, 10), cloud);
      m.scale.y = 0.55;
      L.put(m, x + ox * s, y, z + oz * s, false);
    }
  }
  // lavička u chodníku
  deco(98, -34.8, -79, 99.6, -34.5, -74, 0x9c6b3f);
  deco(98, -36, -78.6, 99.6, -34.8, -78.2, 0x5b5f66);
  deco(98, -36, -74.8, 99.6, -34.8, -74.4, 0x5b5f66);
  // světla navíc pro Realismus: kuchyň, vchod a schodiště
  B.lampa(-21.5, -18.5, -13.5, -10.5, 16); for (const x of [25, 45, 65]) B.lampa(x - 1.5, x + 1.5, -89.5, -86.5, -25);
  for (const y of [13, 1, -11, -23]) { B.lampa(29.1, 30.9, -164.4, -162.6, y, true); B.lampa(61.1, 62.9, -164.4, -162.6, y - 2, true); }
  B.hotovo();
}
