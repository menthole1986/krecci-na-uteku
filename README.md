# Křečci na útěku

Vánoční hra pro Natálku a Terezku. Skákačka, ve které křeček Lili nebo Fáflík uteče z klece a jde holky hledat.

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
