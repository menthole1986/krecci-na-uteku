# Smíchá složky světla z l1_svetlo.cpp a uloží je jako obrázky hd/tex/l1/svetlo-a.webp a svetlo-b.webp.
# python3 l1_svetlo.py a.bin b.bin cílová_složka [obloha slunce lampy základ]
import sys
import numpy as np
from PIL import Image
K = [float(x) for x in sys.argv[4:8]] or [14.0, 26.0, 42.0, 0.25]; MAX = 6.0
G = {'a': ((-32, 0, -165), (102, 11, 206)), 'b': ((8, -36, -165), (67, 25, 92))}
ROOMS = {'a': {'deti': (16, 4, 14), 'obyvak': (-12, 4, 4), 'obyvak okno': (-20, 4, 20), 'kuchyn': (-22, 7, -12), 'predsin': (10, 4, -25), 'chodba': (11, 4, -80), 'patro': (46, 4, -118)}, 'b': {'dole': (50, -32, -90), 'hala': (46, -32, -118), 'schody': (40, -20, -150)}}
for name, path in (('a', sys.argv[1]), ('b', sys.argv[2])):
    o, (nx, ny, nz) = G[name]; d = np.fromfile(path, np.float32).reshape(nz, ny, nx, 56); ok = d[..., 55] > 0.8
    sky, sun, lamp = (d[..., :54].reshape(nz, ny, nx, 6, 3, 3)[..., i, :] for i in range(3))
    for r, p in ROOMS[name].items():
        q = (int(p[2] - o[2]), int((p[1] - o[1]) / 1.5), int(p[0] - o[0])); print(r, 'platne', bool(ok[q]), 'obloha', sky[q].mean(-1).round(2), 'slunce', sun[q].mean(-1).round(3), 'lampy', lamp[q].mean(-1).round(2))
    E = sky * K[0] + sun * K[1] + lamp * K[2] + K[3]; E = E / (1 + E * 0.17)   # nejjasnější místa se zmírní, ať se nepřepálí
    m = d[..., 54] > 0; m2 = m.copy()
    for ax in (0, 1, 2): m2 |= np.roll(m, 1, ax) | np.roll(m, -1, ax)
    im = np.zeros((nz * 7, nx * ny, 3), np.uint8); q = (np.sqrt(np.clip(E / MAX, 0, 1)) * 255 + 0.5).astype(np.uint8)   # nz ny nx 6 3
    for s in range(6): im[s * nz:(s + 1) * nz] = q[:, :, :, s].reshape(nz, ny * nx, 3)
    im[6 * nz:] = (m2 * 255).astype(np.uint8).reshape(nz, ny * nx, 1); f = f'{sys.argv[3]}/svetlo-{name}.webp'; Image.fromarray(im).save(f, quality=88, method=6)
    import os; print(f, im.shape, os.path.getsize(f) // 1024, 'kB')
