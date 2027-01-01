// Level 1: z pokojíčku přes předsíň na chodbu, pak výtahem nebo po schodech do přízemí.
// Souřadnice: x doprava, y nahoru. Podlaha třetího patra je y = 0, přízemí y = -36.
export function buildLevel1(L) {
  const { M, hard, touch, is3d } = L;
  const WOOD = 0xd9b382, PINK = 0xff9fc4, CREAM = 0xfff1d6;

  // ---- stěny v pozadí
  L.wall(-8, 60, 0, 16, 0xffdcea, 'dots');       // pokojíček
  L.wall(60, 110, 0, 16, 0xfff0cf, 'plaster'); // předsíň
  L.wall(110, 200, 0, 16, 0xdde6ec, 'plaster'); // chodba domu
  L.wall(200, 360, -48, 16, 0xcdd6dc, 'plaster'); // schodiště
  L.wall(140, 200, -48, -1, 0xaab4bb);

  // ---- podlahy
  L.solid(-8, -1, 60, 0, WOOD, { d: 8, tex: 'wood' });
  L.solid(60, -1, 110, 0, 0xc9a26b, { d: 8, tex: 'wood' });
  L.solid(110, -1, 200, 0, 0xb8bec4, { d: 8, tex: 'tile' });
  L.solid(-9, 0, -8, 20, 0xffdcea, { d: 8 });

  // ---- pokojíček
  L.baseboard(-8, 60, 0);
  L.ceiling(-8, 110, 16);
  L.picture(17, 10.5, 3.4, 3.4, 'hamster');
  L.picture(36.5, 10, 4.4, 3.4, 'kids');
  L.picture(42.6, 10.4, 3, 3, 'dog');
  L.picture(52, 11.6, 3, 3, 'skates');
  L.model('bookcaseOpen', -7.6, 0, -3.2, 10, { z: -3, d: 1.8 });
  L.decorBox(23, 6.4, 24.1, 13.3, 0.35, 0xff9fc4, -3.6);  // závěsy
  L.decorBox(29.9, 6.4, 31, 13.3, 0.35, 0xff9fc4, -3.6);
  L.decorBox(22.6, 13.2, 31.4, 13.45, 0.3, 0xf7f1e8, -3.6);
  L.decorBox(29.6, 0, 30.8, 1.2, 1.2, 0x74c0fc, -2.9);    // kostky
  L.decorBox(30.9, 0, 32, 1.1, 1.1, 0xffd43b, -3.1);
  L.decorBox(30.2, 1.2, 31.3, 2.3, 1.1, 0xff6b6b, -3);
  L.decor(M.sph(0.75, 0xff8787), 47.6, 0.75, -2.9);       // míč
  L.glow(57, 8.4, 7);
  L.model('lampSquareCeiling', 18.5, 13.4, 21.5, 16, { z: 0, d: 3 });
  L.start(7.5, 6);
  const deskD = is3d ? 7.6 : 3;
  L.solid(0, 5.6, 12, 6, 0xf4f0ea, { d: deskD, hide: true }); // deska stolu
  L.model('desk', 0, 0, 12, 6, { d: deskD });
  cage(L, 1, 6);
  L.label('Start', 3.6, 10.6, -1.2, { size: 0.8, color: '#d6336c' });
  L.solid(13.5, 0, 17, 3.9, 0x6fb7e9, { hide: true });    // komínek knížek
  L.model('books', 13.5, 0, 17, 3.9);
  L.solid(19.5, 1.8, 23, 2.2, PINK, { hide: true });      // židle
  L.model('chairDesk', 19.5, 0, 23, 4.9);
  L.model('rugRound', 22, 0, 31, 0.06, { d: 6, flat: true });
  L.model('bear', 25.5, 0, 28.3, 3.2, { z: -2.7, d: 2 });
  L.model('lampRoundFloor', 56.3, 0, 57.8, 9, { z: -3, d: 1.5 });

  L.solid(32, 0, 46, 1.4, 0xf4f0ea, { d: 4, hide: true }); // postel, skáče se na ní vysoko
  L.solid(32, 1.4, 46, 2, 0xb9a6f5, { d: 4, bouncy: true, hide: true });
  L.model('bedSingle', 32, 0, 46, 2.5, { d: 4, rot: Math.PI / 2 });
  L.solid(47.5, 6.3, 56, 6.7, 0xf4f0ea);                  // polička nad bruslemi
  skate(L, 50, 0);
  L.decorBox(24, 7, 30, 12.5, 0.2, 0xbfe6ff, -3.9);       // okno
  L.decorBox(23.7, 6.7, 30.3, 7, 0.4, 0xffffff, -3.8);
  L.decorBox(26.85, 7, 27.15, 12.5, 0.3, 0xffffff, -3.8);
  door(L, 58.5, 0, 0xffffff, 'Natálka a Terezka');

  L.hint(2, 13, touch ? 'Páčkou vlevo běž, tlačítkem ↟ skoč.' : 'Šipkami běž, mezerníkem skoč.');
  L.hint(22, 31, touch ? 'Pavouk! Tlačítkem ● po něm střílej semínka.' : 'Pavouk! Pravým Shiftem po něm střílej semínka.');
  L.hint(33, 45, 'Na posteli se skáče moc vysoko. Zkus doskočit na poličku!');

  for (const x of [8.5, 9.5, 10.5]) L.seed(x, 6.6);
  L.seed(15.2, 4.6); L.seed(21.2, 3);
  for (const x of [35, 37, 39, 41, 43]) L.seed(x, 3.2);
  for (const x of [49, 50.5, 52, 53.5]) L.seed(x, 7.4);
  L.carrot(55, 7.4);
  L.spider(28, 0, 24.5, 31);
  if (hard) L.spider(55, 0, 53.2, 58);

  // ---- předsíň
  L.baseboard(60, 110, 0);
  L.picture(73, 9.6, 3.4, 3.4, 'heart');
  L.model('rugRectangle', 64, 0, 81, 0.07, { d: 5, flat: true });
  L.model('lampWall', 80.4, 8.4, 81.6, 9.2, { z: -3.7, d: 0.6 });
  L.glow(81, 9.4, 6);
  L.model('plantSmall1', 95.6, 3.4, 96.8, 5.2, { z: -1, d: 1 });
  L.checkpoint(62, 0);
  shoe(L, 66, 0, 0xff6b6b);
  shoe(L, 76, 0, 0x4dabf7);
  L.solid(82, 0, 84.5, 1.8, 0xc9a26b, { hide: true });    // krabice
  L.model('cardboardBoxClosed', 82, 0, 84.5, 1.8);
  L.solid(86, 3, 97, 3.4, 0xa9794d, { hide: true });      // botník
  L.model('sideTable', 86, 0, 97, 3.4);
  L.model('coatRackStanding', 62.5, 0, 65, 9.5, { z: -2.8, d: 2.2 });
  L.model('pottedPlant', 98.5, 0, 100.5, 5, { z: -3, d: 1.8 });
  L.decorBox(100, 4, 106, 12, 0.2, 0xcfe8f5, -3.9);       // zrcadlo
  door(L, 108.5, 0, 0x9b6a3c, 'Byt 12');
  L.hint(63, 72, touch ? 'Tlačítkem ⟳ se roztočíš a pavouka odhodíš.' : 'Klávesou C se roztočíš a pavouka odhodíš.');
  L.seed(68, 2.4); L.seed(78, 2.4); L.seed(83.2, 2.7);
  for (const x of [88, 89.5, 91, 92.5, 94]) L.seed(x, 4.2);
  L.spider(73.5, 0, 71.8, 75.4);
  L.spider(102, 0, 98, 107, hard);
  if (hard) L.dangler(95.5, 12, 4.4);

  // ---- chodba domu, tady chodí lidé
  L.baseboard(110, 200, 0, 0x8d99a3);
  L.ceiling(110, 200, 16, 0xe6ebef);
  for (const x of [116, 134, 158, 178]) { L.model('lampWall', x - 0.6, 10.4, x + 0.6, 11.2, { z: -3.7, d: 0.6 }); L.glow(x, 11.2, 7); }
  L.model('trashcan', 131.4, 0, 132.8, 2.6, { z: -3.2, d: 1.3 });
  for (const x of [127, 151, 173]) L.model('pottedPlant', x - 0.9, 0, x + 0.9, 4.6, { z: -3.1, d: 1.6 });
  L.checkpoint(113, 0);
  L.hint(114, 124, 'Pozor na nohy! Když se na zemi objeví stín, uteč.');
  const feet = hard ? [127, 141, 155, 169] : [130, 150, 170];
  feet.forEach((x, i) => L.foot(x, 0, i * 0.37));
  for (let x = 120; x <= 178; x += 6) L.seed(x, 1);
  for (const [x, t] of [[122, 'Byt 13'], [146, 'Byt 14'], [168, 'Byt 15']]) flatDoor(L, x, 0, t);
  L.model('rugDoormat', 136, 0, 141, 0.08, { d: 2.6, z: -2.4, flat: true }); // rohožka
  L.label('3. patro', 181, 8, -3.85, { size: 1.3, color: '#5b6b78' });

  // ---- rozcestí: výtah, nebo schody
  L.checkpoint(182, 0);
  L.elevator({ x0: 186.5, x1: 192.5, y: 0, buttonX: 195, buttonY: 2.1, to: { x: 319, y: -36 } });
  L.label('VÝTAH', 189.5, 8.6, -3.85, { size: 1, color: '#fff', bg: '#4b6cb7' });
  L.label('SCHODY ↘', 199, 5.2, -3.85, { size: 0.9, color: '#fff', bg: '#2f9e44' });
  L.hint(180, 196, 'Výtah: vyskoč a tref semínkem červené tlačítko. Nebo běž dál po schodech.');

  // ---- schody dolů, tři patra
  let base = 200, top = 0;
  for (let floor = 2; floor >= 0; floor--) {
    for (let i = 0; i < 16; i++) {
      const x0 = base + i * 1.5, y1 = top - 0.75 * (i + 1);
      L.solid(x0, y1 - 1.6, x0 + 1.5, y1, i % 2 ? 0xbfc6cc : 0xb3bac1, { d: 6 });
      if (i % 3 === 1) L.seed(x0 + 0.75, y1 + 1.1);
    }
    L.rail(base, top + 2.6, base + 24, top - 12 + 2.6);
    for (let i = 0; i <= 4; i++) L.rail(base + i * 6, top - i * 3, base + i * 6, top - i * 3 + 2.6);
    base += 24; top -= 12;
    const end = floor === 0 ? 360 : base + 20;
    L.solid(base, top - 1, end, top, 0xb8bec4, { d: 8, tex: 'tile' });
    if (floor > 0) {
      L.baseboard(base, end, top, 0x8d99a3);
      L.model('lampWall', base + 2.4, top + 9.4, base + 3.6, top + 10.2, { z: -3.7, d: 0.6 });
      L.glow(base + 3, top + 10.2, 7);
      L.label(`${floor}. patro`, base + 15.5, top + 7, -3.85, { size: 1.3, color: '#5b6b78' });
      L.checkpoint(base + 2, top);
      L.spider(base + 10, top, base + 5, base + 18, hard && floor === 1);
      if (hard) L.spider(base + 14, top, base + 4, base + 18);
      if (floor === 1) L.carrot(base + 10, top + 3);
      flatDoor(L, base + 8, top, floor === 2 ? 'Byt 8' : 'Byt 4');
      base += 20;
    }
  }
  if (hard) { L.dangler(236, 0, -10.6); L.dangler(280, -12, -22.6); }

  // ---- přízemí
  L.baseboard(312, 360, -36, 0x8d99a3);
  L.model('pottedPlant', 345, -36, 347, -31, { z: -3.1, d: 1.6 });
  L.model('lampWall', 333.4, -26.6, 334.6, -25.8, { z: -3.7, d: 0.6 });
  L.glow(334, -25.8, 7);
  L.checkpoint(314, -36);
  L.label('Přízemí', 326, -29, -3.85, { size: 1.3, color: '#5b6b78' });
  L.decorBox(316, -36, 322, -29, 0.3, 0x8fa3b8, -3.85);   // dveře výtahu dole
  L.decorBox(318.9, -36, 319.1, -29, 0.35, 0x5e7389, -3.8);
  for (let i = 0; i < 4; i++) L.decorBox(328 + i * 1.6, -32, 329.4 + i * 1.6, -30.4, 0.4, 0xe9c46a, -3.8); // schránky
  L.spider(334, -36, 326, 344, true);
  if (hard) L.spider(340, -36, 330, 346);
  for (let x = 324; x <= 346; x += 4) L.seed(x, -35);
  // vchodové dveře, za nimi je den
  L.decorBox(349, -36, 356, -27, 0.3, 0xfff6c9, -3.85);
  L.decorBox(348.4, -36, 349, -26.4, 0.6, 0x6b4a2f, -3.7);
  L.decorBox(356, -36, 356.6, -26.4, 0.6, 0x6b4a2f, -3.7);
  L.decorBox(348.4, -27, 356.6, -26.4, 0.6, 0x6b4a2f, -3.7);
  L.label('VEN', 352.5, -25.4, -3.6, { size: 1, color: '#fff', bg: '#2f9e44' });
  L.solid(360, -36, 361, -16, 0xcdd6dc, { d: 8 });
  if (is3d) {
    // při pohledu zezadu jsou dveře ven přímo před křečkem
    L.decorBox(359.7, -36, 359.95, -27.5, 5, 0xfff6c9);
    L.decorBox(359.6, -27.5, 359.95, -26.9, 6, 0x6b4a2f);
    L.label('VEN', 359.5, -25.6, 0, { size: 1.2, color: '#fff', bg: '#2f9e44' }).rotation.y = -Math.PI / 2;
    L.finish(357.5);
  } else L.finish(352);
  L.bounds(-36 - 12);
}

function cage(L, x, y) {
  const { M } = L;
  // při pohledu zezadu stojí klec u stěny, aby nebyla mezi kamerou a křečkem
  const o = L.is3d ? -2.3 : 0;
  L.decorBox(x, y, x + 5.4, y + 0.25, 2.4, 0xff8fb8, o - 0.2);
  for (let i = 0; i <= 9; i++) L.decorBox(x + i * 0.6 - 0.03, y + 0.25, x + i * 0.6 + 0.03, y + 3.6, 0.06, 0x9aa7b5, o + 0.95);
  L.decorBox(x, y + 3.6, x + 5.4, y + 3.72, 2.4, 0x9aa7b5, o - 0.2);
  const wheel = new L.THREE.Mesh(new L.THREE.TorusGeometry(1, 0.12, 8, 24), new L.THREE.MeshLambertMaterial({ color: 0xffd166 }));
  L.decor(wheel, x + 1.6, y + 1.5, o - 0.6);
  L.decor(M.sph(0.5, 0x74c0fc, 1, 0.6, 1), x + 4.2, y + 0.5, o - 0.4);
}

function shoe(L, x, y, color) {
  // teniska: vysoká pata, nízká špička
  L.solid(x, y, x + 2.4, y + 1.8, color, { d: 2.2, hide: true });
  L.solid(x + 2.4, y, x + 5, y + 1, color, { d: 2.2, hide: true });
  L.model('sneaker', x - 0.1, y, x + 5.1, y + 1.8, { d: 2.2, tint: color });
}

function skate(L, x, y) {
  // brusle: bota na noži
  L.solid(x, y + 0.5, x + 3.2, y + 1.9, 0xffffff, { d: 1.6, hide: true });
  L.solid(x, y + 1.9, x + 1.4, y + 3.4, 0xffffff, { d: 1.6, hide: true });
  L.model('skate', x - 0.3, y, x + 3.9, y + 3.4, { d: 1.4 });
}

function door(L, x, y, color, text) {
  L.model('doorway', x - 2.4, y, x + 2.4, y + 9.5, { d: 0.7, z: -3.7, color });
  if (text) L.label(text, x, y + 10.4, -3.8, { size: 0.75, color: '#fff', bg: '#d6336c' });
}

function flatDoor(L, x, y, text) {
  L.model('doorway', x - 2.4, y, x + 2.4, y + 9.5, { d: 0.7, z: -3.7, color: 0x9b6a3c });
  L.label(text, x, y + 10.2, -3.6, { size: 0.6, color: '#fff', bg: '#5b6b78' });
}
