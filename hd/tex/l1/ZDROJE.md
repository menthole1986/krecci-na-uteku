# Odkud jsou povrchy a modely v této složce

Všechno kromě dvou obrázků světla pochází z Poly Haven (https://polyhaven.com) a má licenci CC0: dá se použít volně, i komerčně, bez povinnosti uvádět autora.
Soubory jsou zmenšené a upravené pro level 1 a načítají se jen v kvalitě Ultra. Telefon je nestahuje.

Povrchy (`-c.webp` je barva a drsnost, `-n.webp` sklon povrchu):

| Soubor | Ve hře | Název na Poly Haven | Autor |
|---|---|---|---|
| `parket` | podlaha v bytě | [laminate_floor_02](https://polyhaven.com/a/laminate_floor_02) | Dario Barresi, Charlotte Baglioni |
| `drevo` | nábytek a dveře | [oak_veneer_01](https://polyhaven.com/a/oak_veneer_01) | Jenelle van Heerden |
| `omitka` | stěny a stropy | [plastered_wall_04](https://polyhaven.com/a/plastered_wall_04) | Rob Tuytel |
| `dlazba` | dlažba v domě a na balkoně | [marble_01](https://polyhaven.com/a/marble_01) | Rob Tuytel |
| `povleceni` | povlečení a závěsy | [rough_linen](https://polyhaven.com/a/rough_linen) | colormass, Rico Cilliers |
| `latka` | pohovka, polštáře a židle | [wool_boucle](https://polyhaven.com/a/wool_boucle) | colormass, Rico Cilliers |
| `plys` | plyšáci | [curly_teddy_natural](https://polyhaven.com/a/curly_teddy_natural) | colormass, Rico Cilliers |
| `koberec` | koberce | [terry_cloth](https://polyhaven.com/a/terry_cloth) | colormass, Rico Cilliers |

Modely:

| Soubor | Autor |
|---|---|
| [alarm_clock_01](https://polyhaven.com/a/alarm_clock_01) | Yann Kervran, James Ray Cock |
| [book_encyclopedia_set_01](https://polyhaven.com/a/book_encyclopedia_set_01) | John Malcolm |
| [ceramic_vase_01](https://polyhaven.com/a/ceramic_vase_01) | James Ray Cock |
| [desk_lamp_arm_01](https://polyhaven.com/a/desk_lamp_arm_01) | Yann Kervran, Kuutti Siitonen |
| [football](https://polyhaven.com/a/football) | Amal Kumar |
| [potted_plant_02](https://polyhaven.com/a/potted_plant_02) | Rico Cilliers |
| [potted_plant_04](https://polyhaven.com/a/potted_plant_04) | James Ray Cock |
| [rubber_duck_toy](https://polyhaven.com/a/rubber_duck_toy) | Plat251 |
| [tea_set_01](https://polyhaven.com/a/tea_set_01) | James Ray Cock, Rico Cilliers, Jurita Burger |
| [wicker_basket_01](https://polyhaven.com/a/wicker_basket_01) | Kuutti Siitonen |

`svetlo-a.webp` a `svetlo-b.webp` jsou naše: předpočítané světlo v bytě a ve spodních patrech domu. Používá je i telefon, dohromady mají asi 165 kB.
Vznikají takto: `tools/l1_svetlo.js` vyveze tvar bytu z běžící hry, `tools/l1_svetlo.cpp` spočítá světlo a `tools/l1_svetlo.py` z něj udělá obrázky. Přepočítat je potřeba jen po změně stěn, oken, velkého nábytku nebo lamp v levelu 1.
