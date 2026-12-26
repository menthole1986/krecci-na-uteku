# Křečci na útěku

Vánoční hra pro Natálku a Terezku. Křeček Lili nebo Faflík uteče z klece a jde holky hledat: projde dům, sídliště, tramvaj a park ke škole a na laně za tátovou zelenou Mazdou se vrátí domů.

Vedle příběhu je v menu sekce Bonus s levely navíc. První je cesta autem na Slovensko, při které křeček běží v kolečku.

Celý příběh i bonus level po levelu je v [docs/scenar.md](docs/scenar.md).

## Spuštění

Hra jsou obyčejné statické soubory, ale kvůli modulům potřebuje webový server:

```bash
python3 -m http.server 4317
```

Pak otevřít http://localhost:4317.

Three.js se načítá z CDN, takže je potřeba připojení k internetu.

## Křečci

- **Lili** (Terezčina): lehčí hra, 5 srdíček, pomalejší nepřátelé.
- **Faflík** (Natálčin): těžší hra, 3 srdíčka, nepřátel víc a rychlejších.

## Ovládání

- šipky nebo W/A/S/D: pohyb
- mezerník: skok (ve 2D i šipka nahoru)
- X, J nebo F: střelba semínek
- C, K nebo Shift: otočka
- Q a E: otáčení kamery ve 3D
- P nebo Esc: pauza

Na telefonu a tabletu jsou tlačítka a páčky na obrazovce. Kamera se ve 3D otáčí i tahem prstu nebo myši.

## Stav

Úvodní obrazovka nabízí **Hrát příběh** a **Bonus**.

V příběhu je hotových všech pět levelů a závěr. Každý level se dá hrát ve 3D (volný svět) i ve 2D (pohled z boku, cesta zleva doprava). Mezi pohledy se přepíná před výběrem křečka.

| Level | Kde | 3D | 2D |
|---|---|---|---|
| 1 | Dům: byt, chodba, výtah nebo schody | `src/world1.js` | `src/level1.js` |
| 2 | Sídliště: dvorek, hřiště, podchod, zastávka | `src/world2.js` | `src/levels2d.js` |
| 3 | Tramvaj na Vysočanskou, tři vozy | `src/world3.js` | `src/levels2d.js` |
| 4 | Park a škola, konec s Mazdou a lanem | `src/world4.js` | `src/levels2d.js` |
| 5 | Cesta domů na laně za Mazdou, závěr s holkami | `src/world5.js` | `src/levels2d.js` |

Bonus se hraje jen ve 3D a je přístupný hned:

| Bonus | Co to je | Soubor |
|---|---|---|
| 1 | Cesta na Slovensko: běh v kolečku z Prahy do Lemešan, asi 5 minut | `src/bonus1.js` |

V bonusu 1 se jen uhýbá do stran a skáče, střelba je vypnutá.

## Verze

Číslo verze je na úvodní obrazovce pod tlačítky a nastavuje se v `src/main.js` (`VERSION`). Při každé změně hry se zvyšuje: prostřední číslo za nový level nebo větší novinku, poslední za úpravy a opravy.

## Soubory

- `index.html`, `style.css`, `manifest.webmanifest`: stránka hry, dá se přidat na plochu telefonu.
- `src/main.js`: herní smyčka, křeček, nepřátelé, menu a přepínání levelů.
- `src/input.js`: klávesnice a dotykové ovládání.
- `src/kit.js`, `src/models.js`, `src/assets.js`: stavebnice světa a načítání modelů.
- `src/comic.js`: titulní obrázek, komiksy a mapa cesty v bonusu.
- `src/audio.js`: zvuky.
- `assets/models/`: modely `.glb`. Nábytek a jídlo jsou ze sad Kenney (CC0), křečci, pavouk, bota a brusle jsou vlastní z Blenderu.
- `Pudorysy levelu/`: půdorysy, podle kterých se stavěl level 1 a 2.
- `docs/`: scénář a náhledy ze hry.

## Nástroje

Křečci a rekvizity se modelují skriptem v Blenderu:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --python tools/hamster.py -- lili
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --python tools/props.py
```

Artefakt v Claude neumí soubory `.glb`. Před publikací se modely zabalí do jednoho souboru a ten se nahraje jako `assets/models.json`:

```bash
python3 tools/bundle.py cesta/models.json
```
