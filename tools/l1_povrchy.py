# Zmenší povrchy a modely z Poly Haven pro podobu Ultra v levelu 1: python3 -I l1_povrchy.py složka_se_staženými cílová_složka
# povrch-c.webp = odchylka barvy od průměru (barvu dává hra), povrch-n.webp = nerovnost (x, y) a drsnost; modely = jeden .glb s texturami webp
import io, json, struct, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
P = {'parket': ('laminate_floor_02', 2048, 0, 0, 1), 'drevo': ('oak_veneer_01', 2048, 1, 0, 1), 'omitka': ('plastered_wall_04', 1024, 0, 60, 1), 'dlazba': ('marble_01', 2048, 0, 0, .8), 'povleceni': ('rough_linen', 1024, 0, 40, 1), 'latka': ('wool_boucle', 1024, 0, 0, 0), 'plys': ('curly_teddy_natural', 1024, 0, 40, 1), 'koberec': ('terry_cloth', 1024, 0, 40, 1)}
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, 1) ** (1 / 2.4) - .055)
def povrch(k):
    s, n, rot, blur, c = P[k]; I = [Image.open(SRC / s / f'{f}.jpg').convert('RGB').resize((n, n), Image.LANCZOS) for f in ('Diffuse', 'nor_gl', 'Rough')]
    d, nn, r = (np.asarray(i, np.float32) / 255 for i in I)
    if rot: d, r = np.rot90(d), np.rot90(r); nn = np.rot90(nn); nn = np.stack([1 - nn[..., 1], nn[..., 0], nn[..., 2]], -1)   # kresba dřeva podél delší strany
    L = lin(d); m = L.mean((0, 1)); v = L / m
    if blur: b = np.asarray(Image.fromarray((np.clip(v / 4, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur)), np.float32) / 255 * 4; v = v / np.maximum(b, .05)
    v = 1 + (v - 1) * c; Image.fromarray((srgb(np.clip(v * .5, 0, 1)) * 255 + .5).astype(np.uint8)).save(OUT / f'{k}-c.webp', quality=86, method=6)
    q = np.stack([nn[..., 0], nn[..., 1], r[..., 0]], -1); Image.fromarray((q * 255 + .5).astype(np.uint8)).save(OUT / f'{k}-n.webp', quality=92, method=6); return k, s, r.mean().round(2)
def model(s):
    g = json.loads((SRC / s / f'{s}.gltf').read_text()); blob = bytearray(); views = []
    raw = [(SRC / s / b['uri']).read_bytes() for b in g['buffers']]
    def add(b, extra={}): blob.extend(b'\0' * (-len(blob) % 4)); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b), **extra}); blob.extend(b); return len(views) - 1
    for v in g['bufferViews']: o = v.get('byteOffset', 0); add(raw[v['buffer']][o:o + v['byteLength']], {k: v[k] for k in ('byteStride', 'target') if k in v})
    n = 1024 if s.startswith(('potted', 'book')) else 512
    for i in g.get('images', []):
        b = io.BytesIO(); im = Image.open(SRC / s / i.pop('uri')); im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB'); im.resize((n, n), Image.LANCZOS).save(b, 'WEBP', quality=84, method=6); i['bufferView'] = add(b.getvalue()); i['mimeType'] = 'image/webp'
    for t in g.get('textures', []): t['extensions'] = {'EXT_texture_webp': {'source': t.pop('source')}}
    g['extensionsUsed'] = sorted({*g.get('extensionsUsed', []), 'EXT_texture_webp'}); g['bufferViews'] = views; blob.extend(b'\0' * (-len(blob) % 4)); g['buffers'] = [{'byteLength': len(blob)}]; j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    f = struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob); (OUT / f'{s}.glb').write_bytes(f)
    A = g['accessors']; tri = sum(A[p['indices']]['count'] // 3 for m in g['meshes'] for p in m['primitives']); lo = np.min([A[p['attributes']['POSITION']]['min'] for m in g['meshes'] for p in m['primitives']], 0); hi = np.max([A[p['attributes']['POSITION']]['max'] for m in g['meshes'] for p in m['primitives']], 0)
    return s, len(f) // 1024, 'kB', tri, 'troj.', lo.round(3).tolist(), hi.round(3).tolist(), [n.get('name') for n in g['nodes']][:14]
OUT.mkdir(exist_ok=True)
with ThreadPoolExecutor(6) as ex:
    for x in ex.map(povrch, P): print(*x)
    for x in ex.map(model, sorted(p.stem for p in SRC.glob('*/*.gltf'))): print(*x)
