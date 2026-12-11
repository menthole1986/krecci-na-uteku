# Křečci na útěku

Vánoční hra pro Natálku a Terezku. Skákačka, ve které křeček Lili nebo Faflík uteče z klece a jde holky hledat.

## Spuštění

Hra jsou obyčejné statické soubory, ale kvůli modulům potřebuje webový server:

```bash
python3 -m http.server 4317
```

Pak otevřít http://localhost:4317.

## Ovládání

- šipky nebo A/D: běh
- mezerník nebo šipka nahoru: skok
- X: střelba semínek
- C: otočka
- P nebo Esc: pauza

Na telefonu a tabletu jsou tlačítka na obrazovce.

## Stav

Hotový je level 1 (byt, chodba, výtah nebo schody). Three.js se načítá z CDN.

## 3D svět podle půdorysu

Ve 3D se level 1 staví ze souboru `src/world1.js` podle půdorysu v `Pudorysy levelu/Pudorys Level 1.pdf`:
dětský pokoj, obývák, předsíň, dlouhá chodba, chodba u výtahu, schodiště kolem výtahové šachty a hala s východem.
Křeček se pohybuje volně, kamera se otáčí za ním. Pohled z boku (2D) zůstává ve `src/level1.js` jako cesta zleva doprava.

Artefakt v Claude neumí soubory `.glb`. Před publikací se modely zabalí: `python3 tools/bundle.py cesta/models.json`
a soubor se nahraje jako `assets/models.json`.
