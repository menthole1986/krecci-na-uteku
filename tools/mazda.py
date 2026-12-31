# Vymodeluje tátovu zelenou Mazdu 3 hatchback pro HD verzi (podle fotek, fotky v repozitáři nejsou).
# Blender -b --python tools/mazda.py     (náhled: MAZDA_PREVIEW=složka)
# Míry jsou v metrech: X dozadu od přední nápravy, Y do strany (+ vpravo), Z nahoru. Do hry jde auto zvětšené SCALE krát, předek k -z.
# Karoserie je hladké implicitní těleso (siluety z boku, shora a zepředu), okna, světla a spáry se do něj vyříznou přesně podle křivek.
import bpy, os, math, subprocess, tempfile
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'hd', 'models', 'mazda.glb')
SCALE, MID, H = 2.6, 1.33, float(os.environ.get('CELL', '.035'))
WB, WR, WY = 2.70, .318, .775          # rozvor, poloměr kola, střed kola do strany
A = np.array

# ---------- křivky
def curve(pts):
    P = A(sorted(pts), float); x, y = P[:, 0], P[:, 1]; h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x)); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    def f(q):
        q = np.clip(q, x[0], x[-1]); i = np.clip(np.searchsorted(x, q) - 1, 0, len(h) - 1); t = (q - x[i]) / h[i]
        return y[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h[i] * t * (1 - t) ** 2 + y[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h[i] * t * t * (t - 1)
    return f
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def smax(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.maximum(a, b) + h * h * k / 4
def smin(a, b, k): return -smax(-a, -b, k)

hood = curve([(-1.0, .66), (-.86, .725), (-.7, .79), (-.4, .872), (0, .945), (.4, .995), (.8, 1.0), (1.6, 1.0), (2.3, 1.06), (2.8, 1.09), (3.2, 1.075), (3.42, 1.03), (3.6, .98)])
roof = curve([(-.4, .40), (.1, .84), (.38, .985), (.7, 1.135), (1.05, 1.285), (1.36, 1.385), (1.65, 1.435), (1.95, 1.45), (2.3, 1.436), (2.62, 1.40), (2.82, 1.35), (3.05, 1.235), (3.3, 1.095), (3.45, .97), (3.6, .72), (3.8, .3)])
nose = curve([(.10, -.78), (.2, -.855), (.32, -.892), (.45, -.905), (.58, -.905), (.68, -.885), (.76, -.84), (.86, -.74)])
tail = curve([(.10, 3.36), (.25, 3.44), (.40, 3.505), (.52, 3.532), (.62, 3.526), (.74, 3.492), (.86, 3.462), (1.0, 3.425), (1.1, 3.36)])
plan = curve([(-1.0, .80), (-.6, .845), (-.2, .872), (.3, .884), (1.0, .890), (1.8, .893), (2.6, .893), (3.0, .880), (3.6, .815)])
sect = curve([(.1, -.050), (.2, -.028), (.3, -.018), (.45, -.010), (.6, -.002), (.72, 0), (.82, -.008), (.92, -.032), (1.02, -.075), (1.2, -.18)])
cabw = curve([(.2, .70), (.6, .755), (1.2, .795), (1.8, .80), (2.4, .785), (2.9, .735), (3.4, .66)])
crease = curve([(-.6, .74), (-.2, .80), (.2, .83), (.7, .80), (1.3, .745), (2.0, .72), (2.5, .80), (3.0, .905), (3.4, .95)])
creasea = curve([(-.7, .004), (-.3, .016), (.15, .020), (.8, .009), (1.4, .004), (1.9, .004), (2.4, .014), (2.9, .020), (3.3, .012)])
def field(P):
    x, y, z = P[..., 0], np.abs(P[..., 1]), P[..., 2]
    # boky: silueta shora, průřez, vlna přes blatníky, lemy kol a prolisy u klik
    d = z - crease(x); a = creasea(x); w = plan(x) + sect(z) + a * np.exp(-(np.maximum(d, 0) / .10) ** 2) * np.exp(-(np.minimum(d, 0) / .035) ** 2) - a * .5 * np.exp(-((d + .12) / .09) ** 2)
    for c in (0, WB):
        r = np.hypot(x - c, z - WR); w = w + .017 * np.exp(-((r - .375) / .05) ** 2) * ss(.18, .4, z)
    for cx, cz in ((1.47, .80), (2.40, .875)): w = w - .016 * np.exp(-((x - cx) / .075) ** 2 - ((z - cz) / .038) ** 2)
    w = w - .022 * np.exp(-((z - .36) / .06) ** 2) * ss(.45, .7, x) * (1 - ss(2.0, 2.3, x))
    bulge = .020 * np.exp(-((y - .62) / .10) ** 2) * (1 - ss(.2, .6, x)) * ss(-.75, -.3, x)
    top = z - (hood(x) - .085 * (y / .8) ** 2.6 + bulge)
    side = y - w
    f1 = nose(z) + .40 * (y / .9) ** 3.1 + .035 * (y / .9) - x
    recess = .024 * ss(.62, .77, z) * (1 - ss(.87, .94, z)) * (1 - ss(-.04, .05, y - (.36 + (.92 - z) * .80)))      # vybrání pro značku
    f2 = x - (tail(z) - .27 * (y / .9) ** 3 - recess)
    L = smax(top, side, .11); L = smax(L, smax(f1, f2, .01), .075); L = smax(L, .165 - z, .05)
    xb = x - .30 * y * y * (1 - ss(1.4, 2.0, x)) + .30 * y * y * ss(2.2, 2.9, x)
    e = .01; sl = (roof(xb + e) - roof(xb - e)) / (2 * e); r = (z - roof(xb) + .055 * (y / .6) ** 2 * ss(.9, 1.5, x) * (1 - ss(2.7, 3.1, x))) / np.sqrt(1 + sl * sl)
    s = (y - (cabw(x) - .46 * np.maximum(z - .95, -.1) - .18 * np.maximum(z - 1.15, 0) ** 2)) / 1.1
    C = smax(r, s, .085); C = smax(C, .75 - z, .02); C = smax(C, np.maximum(f1, f2) + .012, .03)
    return smin(L, C, .055)
def grad(P, e=2e-3):
    G = np.zeros_like(P)
    for i in range(3):
        d = np.zeros(3); d[i] = e; G[..., i] = (field(P + d) - field(P - d)) / (2 * e)
    return G
def normal(P): g = grad(P); return g / np.linalg.norm(g, axis=-1, keepdims=True)
def ray(o, d, t1=1.2, n=400):                     # první průsečík s karoserií
    o, d = A(o, float), A(d, float); t = np.linspace(0, t1, n); f = field(o + t[:, None] * d); i = int(np.argmax(f < 0)); a, b = t[max(i - 1, 0)], t[i]
    for _ in range(30):
        m = (a + b) / 2
        if field(o + m * d) < 0: b = m
        else: a = m
    return o + b * d
front = lambda y, z: ray((-1.3, y, z), (1, 0, 0))
back = lambda y, z: ray((3.9, y, z), (-1, 0, 0))
flank = lambda x, z: ray((x, 1.3, z), (0, -1, 0))

# ---------- povrch: surface nets, body se dotáhnou přesně na plochu
def surface():
    ax = [np.arange(-1.0, 3.66, H), np.arange(-2.5 * H, 1.0, H), np.arange(.08, 1.55, H)]
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); F = field(P); S = F < 0; n = A(F.shape); V = np.zeros((*(n - 1), 3)); C = np.zeros(n - 1)
    cut = lambda a, o: a[tuple(slice(o[i], a.shape[i] - 1 + o[i]) for i in range(3))]
    cs = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    for c in cs:
        for i in range(3):
            if c[i]: continue
            d = list(c); d[i] = 1; fa, fb = cut(F, c), cut(F, d); m = (fa < 0) != (fb < 0); t = np.where(m, fa / np.where(m, fa - fb, 1), 0)[..., None]; V += m[..., None] * (cut(P, c) * (1 - t) + cut(P, d) * t); C += m
    on = C > 0; idx = -np.ones(on.shape, int); idx[on] = np.arange(on.sum()); V = V[on] / C[on][:, None]; T = []
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3; a = np.take(S, range(n[i] - 1), i); b = np.take(S, range(1, n[i]), i); E = np.argwhere(a != b); E = E[(E[:, j] > 0) & (E[:, k] > 0) & (E[:, j] < n[j] - 1) & (E[:, k] < n[k] - 1)]
        q = []
        for dj, dk in ((1, 1), (0, 1), (0, 0), (1, 0)): e = E.copy(); e[:, j] -= dj; e[:, k] -= dk; q.append(idx[tuple(e.T)])
        q = np.stack(q, 1); fl = ~S[tuple(E.T)]; q[fl] = q[fl][:, ::-1]; T.append(q)
    Q = np.concatenate(T)
    for _ in range(6):
        g = grad(V); s = field(V)[:, None] / np.maximum((g * g).sum(1, keepdims=True), .05); V = V - np.clip(s, -.5, .5) * g
    d1 = np.linalg.norm(V[Q[:, 0]] - V[Q[:, 2]], axis=1); d2 = np.linalg.norm(V[Q[:, 1]] - V[Q[:, 3]], axis=1); a = d1 < d2
    T = np.concatenate([Q[a][:, [0, 1, 2]], Q[a][:, [0, 2, 3]], Q[~a][:, [0, 1, 3]], Q[~a][:, [1, 2, 3]]])
    N = normal(V); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); fl = (fn * N[T].sum(1)).sum(1) < 0; T[fl] = T[fl][:, ::-1]
    return V, N, T
class Skin:
    def __init__(s): s.V, s.N, s.T = surface(); s.L = np.zeros(len(s.T), int); s.names = ['Paint']
    def split(s, val, mask):                      # rozřízne trojúhelníky podél val = 0
        val = np.where(np.abs(val) < 4e-4, 4e-4, val); neg = val[s.T] < 0; c = neg.sum(1); m = mask & (c > 0) & (c < 3); T, L = s.T[m], s.L[m]; neg = neg[m]; one = neg.sum(1) == 1; odd = np.where(one, np.argmax(neg, 1), np.argmin(neg, 1)); r = np.arange(len(T))
        a, b, d = T[r, odd], T[r, (odd + 1) % 3], T[r, (odd + 2) % 3]; n0 = len(s.V); E = np.concatenate([np.stack([a, b], 1), np.stack([a, d], 1)]); K = np.sort(E, 1); u, inv = np.unique(K, axis=0, return_inverse=True); inv = inv.reshape(-1)
        t = (val[u[:, 0]] / (val[u[:, 0]] - val[u[:, 1]]))[:, None]; V = s.V[u[:, 0]] * (1 - t) + s.V[u[:, 1]] * t; N = s.N[u[:, 0]] * (1 - t) + s.N[u[:, 1]] * t; s.V = np.concatenate([s.V, V]); s.N = np.concatenate([s.N, N / np.linalg.norm(N, axis=1, keepdims=True)])
        p, q = n0 + inv[:len(T)], n0 + inv[len(T):]; s.T = np.concatenate([s.T[~m], np.stack([a, p, q], 1), np.stack([p, b, d], 1), np.stack([p, d, q], 1)]); s.L = np.concatenate([s.L[~m], L, L, L]); return s.V[s.T].mean(1)
    def region(s, name, fn, dom, over=('Paint',)):
        ids = [s.names.index(o) for o in over if o in s.names]; c, nn = s.V[s.T].mean(1), s.N[s.T].mean(1); m = dom(c, nn) & np.isin(s.L, ids); s.split(fn(s.V), m); c, nn = s.V[s.T].mean(1), s.N[s.T].mean(1); m = dom(c, nn) & np.isin(s.L, ids) & (fn(c) < 0)
        if name not in s.names: s.names.append(name)
        s.L[m] = s.names.index(name)
    def drop(s, name=None, m=None): k = s.L != s.names.index(name) if m is None else ~m; s.T, s.L = s.T[k], s.L[k]
    def take(s, name): t = s.T[s.L == s.names.index(name)]; u, i = np.unique(t, return_inverse=True); return s.V[u], s.N[u], i.reshape(-1, 3)

# uzavřená křivka: body (a, b) nebo (a, b, 1) pro ostrý roh; vrací vzdálenost se znaménkem, uvnitř záporná
def outline(pts, n=10):
    P = A([p[:2] for p in pts], float); c = [len(p) > 2 for p in pts]; k = len(P); o = []
    for i in range(k):
        p0, p1, p2, p3 = P[i - 1], P[i], P[(i + 1) % k], P[(i + 2) % k]; m1 = (p2 - p1) * .5 if c[i] else (p2 - p0) / 2; m2 = (p2 - p1) * .5 if c[(i + 1) % k] else (p3 - p1) / 2; l = np.linalg.norm(p2 - p1); m1, m2 = [m * min(1, 1.2 * l / max(np.linalg.norm(m), 1e-9)) for m in (m1, m2)]
        if c[i] and c[(i + 1) % k]: o += [p1 + (p2 - p1) * j / n for j in range(n)]; continue
        for j in range(n): t = j / n; o.append(p1 * (1 + 2 * t) * (1 - t) ** 2 + m1 * t * (1 - t) ** 2 + p2 * t * t * (3 - 2 * t) + m2 * t * t * (t - 1))
    return A(o)
def pathd(q, S, closed=True):
    a = S if closed else S[:-1]; b = np.roll(S, -1, 0) if closed else S[1:]; D = np.full(len(q), 9.); ins = np.zeros(len(q), bool); sg = np.zeros(len(q))
    for p0, p1 in zip(a, b):
        d = p1 - p0; w = q - p0; t = np.clip((w @ d) / max(d @ d, 1e-12), 0, 1); e = w - t[:, None] * d; r = np.hypot(e[:, 0], e[:, 1]); cr = d[0] * w[:, 1] - d[1] * w[:, 0]; m = r < D; D = np.where(m, r, D); sg = np.where(m, np.sign(cr), sg); u = (p0[1] > q[:, 1]) != (p1[1] > q[:, 1])
        if u.any(): ins ^= u & (q[:, 0] < (p1[0] - p0[0]) * (q[:, 1] - p0[1]) / (p1[1] - p0[1] if p1[1] != p0[1] else 1e-9) + p0[0])
    return np.where(ins, -D, D) if closed else D * np.where(sg == 0, 1, sg)
xz = lambda V: V[:, [0, 2]]; yz = lambda V: V[:, [1, 2]]; yx = lambda V: V[:, [1, 0]]
fq = lambda V: np.stack([V[:, 1] + V[:, 0] + .91, V[:, 2]], 1); rq = lambda V: np.stack([V[:, 1] + 3.535 - V[:, 0], V[:, 2]], 1)    # rozvinutí rohů pro světla
def area(proj, pts, grow=0): S = outline(pts); return lambda V: pathd(proj(V), S) - grow
SIDE = lambda c, n: (n[:, 1] > .35) & (c[:, 1] > .3)
FRONT = lambda c, n: c[:, 0] < .1
REAR = lambda c, n: c[:, 0] > 2.75
sk = Skin()
sk.split(sk.V[:, 1], np.ones(len(sk.T), bool)); sk.drop(m=sk.V[sk.T].mean(1)[:, 1] < 0); sk.V[:, 1] = np.where(np.abs(sk.V[:, 1]) < 5e-4, 0, sk.V[:, 1])
for c in (0, WB):                                  # výřezy pro kola
    sk.region('cut', lambda V, c=c: np.hypot(V[:, 0] - c, V[:, 2] - WR) - .352, lambda q, n: (q[:, 1] > .5) & (q[:, 2] < .75)); sk.region('cut', lambda V, c=c: np.maximum(np.abs(V[:, 0] - c) - .352, V[:, 2] - .3), lambda q, n: (q[:, 1] > .5) & (q[:, 2] < .32), ('Paint', 'cut'))
sk.drop('cut')
sk.region('Under', lambda V: V[:, 2] - .182, lambda c, n: c[:, 2] < .3)
# boční okna: černý rám, tři skla
DLO = [(.50, .935, 1), (1.0, .955), (1.64, .985), (2.30, 1.065), (2.70, 1.185, 1), (2.50, 1.300), (2.20, 1.358), (1.70, 1.378), (1.42, 1.343), (1.15, 1.258), (.85, 1.128)]
sk.region('Trim', area(xz, DLO, .004), SIDE)
inner = area(xz, DLO, -.026); clip = lambda *g: lambda V: np.maximum.reduce([f(V) for f in g]); X = lambda a, k=0, s=1: lambda V: s * (V[:, 0] - a - k * (V[:, 2] - 1.1))
sk.region('Glass', clip(inner, X(.78, 0, -1), X(1.555, -.10)), SIDE, ('Trim',)); sk.region('Tint', clip(inner, X(1.755, -.10, -1), X(2.345, -.04)), SIDE, ('Trim',)); sk.region('Tint', clip(inner, X(2.375, -.04, -1), X(2.60)), SIDE, ('Trim',))
# čelní a zadní sklo
TOP = lambda c, n: (c[:, 0] < 1.7) & (c[:, 0] > .2) & (c[:, 2] > .95) & (n[:, 2] > .3)
WS = [(-.72, .575, 1), (0, .405), (.72, .575, 1), (.555, 1.43, 1), (0, 1.335), (-.555, 1.43, 1)]
sk.region('Trim', area(yx, WS), TOP); sk.region('Glass', area(yx, WS, -.028), TOP, ('Trim',))
RG = [(-.665, 1.13, 1), (-.4, 1.092), (0, 1.075), (.4, 1.092), (.665, 1.13, 1), (.50, 1.375, 1), (0, 1.392), (-.50, 1.375, 1)]
RW = lambda c, n: (c[:, 0] > 2.55) & (n[:, 0] > .22) & (c[:, 2] > 1.0)
sk.region('Tint', area(yz, RG), RW); sk.region('Carbon', lambda V: np.maximum(area(yz, RG)(V), 1.305 - V[:, 2] - .16 * np.clip(np.abs(V[:, 1]) - .42, 0, 1) * 3), RW, ('Tint',))
# světla, maska, nárazníky
HL = [(.50, .652, 1), (.72, .705), (.98, .757), (1.22, .800), (1.50, .826, 1), (1.36, .752), (1.18, .682), (.95, .640), (.70, .628)]
sk.region('Lens', area(fq, HL), FRONT)
TL = [(.455, .952, 1), (.68, 1.008), (.92, 1.042), (1.23, 1.066, 1), (1.13, .985), (1.03, .900), (.95, .876, 1), (.72, .872, 1), (.58, .905)]
sk.region('Tail', area(rq, TL), REAR); sk.region('TailDark', lambda V: np.maximum(area(rq, TL, -.014)(V), rq(V)[:, 1] - (.965 + .10 * (rq(V)[:, 0] - .6))), REAR, ('Tail',)); GR = [(-.475, .690, 1), (0, .702), (.475, .690, 1), (.43, .575), (.33, .455), (.20, .402), (0, .372, 1), (-.20, .402), (-.33, .455), (-.43, .575)]
sk.region('Gloss', area(yz, GR), lambda c, n: (c[:, 0] < -.6) & (n[:, 0] < -.2)); sk.region('hole', area(yz, GR, -.024), lambda c, n: c[:, 0] < -.6, ('Gloss',)); grille = sk.take('hole'); sk.drop('hole')
SL = [(.10, .322, 1), (.36, .352, 1), (.45, .318, 1), (.38, .268, 1), (0, .258), (-.1, .26, 1), (-.1, .322, 1)]
sk.region('hole', area(yz, SL), lambda c, n: c[:, 0] < -.6); slot = sk.take('hole'); sk.drop('hole')
FG = [(.80, .452, 1), (.98, .470, 1), (1.13, .395, 1), (1.09, .295), (.95, .268), (.84, .330)]
sk.region('Trim', area(fq, FG), FRONT)
sk.region('Trim', lambda V: V[:, 2] - (.440 - .10 * np.clip((rq(V)[:, 0] - .55) / .7, 0, 1) ** 2 * 1.0), REAR)
RF = [(.72, .425, 1), (.86, .418, 1), (.90, .368, 1), (.74, .352, 1)]
# spáry mezi díly
def seam(proj, pts, dom, w=.0042):
    P = [p[:2] for p in pts]; o = outline([(*P[0], 1), *P[1:-1], (*P[-1], 1)] if len(P) > 2 else [(*p, 1) for p in P]); k = 10 * (len(P) - 1); S = np.concatenate([o[:k], [P[-1]]]); a, b = S[0] - (S[1] - S[0]), S[-1] - (S[-2] - S[-1]) * -1
    def f(V, off=0):
        q = proj(V); d = pathd(q, S, False); return d
    e0, e1 = S[0], S[-1]; t0, t1 = S[1] - S[0], S[-1] - S[-2]
    ok = lambda c, n: dom(c, n) & (np.abs(f(c)) < .09) & ((proj(c) - e0) @ t0 > 0) & ((proj(c) - e1) @ t1 < 0)
    for s in (-1, 1): m = ok(sk.V[sk.T].mean(1), sk.N[sk.T].mean(1)) & (sk.L == 0); sk.split(f(sk.V) + s * w, m)
    c, n = sk.V[sk.T].mean(1), sk.N[sk.T].mean(1); m = ok(c, n) & (sk.L == 0) & (np.abs(f(c)) < w); 'Seam' in sk.names or sk.names.append('Seam'); sk.L[m] = sk.names.index('Seam')
seam(xz, [(.50, .94), (.485, .80), (.50, .55), (.52, .272)], SIDE); seam(xz, [(1.64, .99), (1.60, .80), (1.592, .60), (1.60, .272)], SIDE); seam(xz, [(2.695, 1.18), (2.69, 1.0), (2.60, .80), (2.45, .62), (2.31, .43), (2.20, .285)], SIDE); seam(xz, [(.52, .272), (1.3, .268), (2.21, .285)], SIDE)
seam(xz, [(-.42, .685), (-.36, .62), (-.27, .555)], SIDE); seam(xz, [(3.09, .89), (3.06, .74), (2.98, .52)], lambda c, n: c[:, 1] > .5)
seam(yx, [(.72, .56), (.735, .2), (.72, -.1), (.665, -.40), (.60, -.60)], lambda c, n: (n[:, 2] > .4) & (c[:, 2] < 1.05)); seam(yx, [(.62, -.60), (.3, -.775), (-.05, -.795)], lambda c, n: (n[:, 2] > .3) & (c[:, 2] < .9) & (c[:, 0] < -.4))
seam(yz, [(.655, 1.12), (.67, 1.05)], REAR); seam(yz, [(.655, .88), (.64, .76), (.52, .665), (.25, .635), (-.05, .63)], REAR); seam(yz, [(.40, .955), (.2, .948), (-.05, .945)], REAR)

# ---------- sbírka dílů: každý má materiál, body, normály, případně uv
parts = {}
def put(mat, V, N, T, UV=None, node='Body', mirror=False):
    V, N, T = np.asarray(V, float), np.asarray(N, float), np.asarray(T, int); UV = np.zeros((len(V), 2)) if UV is None else np.asarray(UV, float); parts.setdefault((node, mat), []).append((V, N, T, UV))
    if mirror: m = A([1, -1, 1]); put(mat, V * m, N * m, T[:, ::-1], UV, node)
def flat(V, T, mat, node='Body', mirror=False, ang=40, uv=None, zmin=None):   # normály z ploch, hladké do úhlu
    V, T = np.asarray(V, float), np.asarray(T, int); T = T if zmin is None else T[V[T][:, :, 2].min(1) > zmin]; F = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); ar = np.linalg.norm(F, axis=1); k = ar > 1e-12; T, F, ar = T[k], F[k], ar[k]; U = F / ar[:, None]; key = {}; W = V[T].reshape(-1, 3); R = np.round(W, 5)
    for i, r in enumerate(map(tuple, R)): key.setdefault(r, []).append(i // 3)
    c = math.cos(math.radians(ang)); N = np.zeros_like(W)
    for i, r in enumerate(map(tuple, R)): f = i // 3; l = np.unique(key[r]); g = l[(U[l] @ U[f]) > c]; v = F[g].sum(0); N[i] = v / max(np.linalg.norm(v), 1e-12)
    put(mat, W, N, np.arange(len(W)).reshape(-1, 3), None if uv is None else uv(W), node, mirror)
def grid(G, wrapu=False, wrapv=False):             # síť bodů [i][j] na trojúhelníky
    G = np.asarray(G, float); a, b = G.shape[:2]; I = np.arange(a * b).reshape(a, b); T = []
    for i in range(a if wrapu else a - 1):
        for j in range(b if wrapv else b - 1): p, q, r, s = I[i, j], I[(i + 1) % a, j], I[(i + 1) % a, (j + 1) % b], I[i, (j + 1) % b]; T += [(p, q, r), (p, r, s)]
    return G.reshape(-1, 3), A(T)
def out(V, T, c=None):                             # otočí plochy ven od středu
    c = V.mean(0) if c is None else A(c); F = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); return (V, T) if (F * (V[T].mean(1) - c)).sum() > 0 else (V, T[:, ::-1])
def loft(rings, mat, caps=True, **k):
    R = A(rings, float); V, T = grid(R, False, True)
    if caps:
        n, m = R.shape[:2]; c0, c1 = len(V), len(V) + 1; V = np.concatenate([V, [R[0].mean(0), R[-1].mean(0)]]); T = np.concatenate([T, [(c0, j, (j + 1) % m) for j in range(m)], [(c1, (n - 1) * m + (j + 1) % m, (n - 1) * m + j) for j in range(m)]])
    flat(*out(V, T), mat, **k)
def box(c, s, mat, rot=None, **k):
    V = A([(x, y, z) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]) * s; T = A([(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)])
    if rot is not None: V = V @ rot.T
    flat(*out(V + A(c), T), mat, ang=20, **k)
def ry(a): c, s = math.cos(a), math.sin(a); return A([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return A([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def basis(d): d = A(d, float) / np.linalg.norm(d); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); return u, np.cross(d, u), d
def lathe(prof, c, d, mat, n=32, ang=40, **k):     # profil (poloměr, výška) kolem osy d
    u, v, w = basis(d); t = np.linspace(0, 2 * math.pi, n, False); G = A([[A(c) + r * (u * math.cos(a) + v * math.sin(a)) + h * w for a in t] for r, h in prof]); V, T = grid(G, False, True); F = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); flat(V, T if k.pop('flip', False) else T[:, ::-1], mat, ang=ang, **k)
def tube(P, r, mat, n=8, **k):
    P = A(P, float); R = []
    for i, p in enumerate(P): u, v, _ = basis(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]); R.append([p + r * (u * math.cos(a) + v * math.sin(a)) for a in np.linspace(0, 2 * math.pi, n, False)])
    loft(R, mat, **k)
def ell(c, r, mat, n=20, rot=None, pw=1, **k):
    f = lambda v: math.copysign(abs(v) ** pw, v); G = [[(f(math.sin(b)) * f(math.cos(a)), f(math.sin(b)) * f(math.sin(a)), f(math.cos(b))) for a in np.linspace(0, 2 * math.pi, n, False)] for b in np.linspace(0, math.pi, n // 2 + 1)]; V, T = grid(A(G) * r, False, True); V = V if rot is None else V @ rot.T; flat(*out(V, T), mat, ang=60, **k) if False else flat(*out(V + A(c), T), mat, ang=60, **k)
weave = lambda ax: lambda W: W[:, ax] / .05

# ---------- karoserie a skla
for n in sk.names:
    if n in ('cut', 'hole', 'Under') or not (sk.L == sk.names.index(n)).any(): continue
    V, N, T = sk.take(n); mat = {'Seam': 'Trim', 'Under': 'Trim'}.get(n, n); put(mat, V, N, T, V[:, [1, 0]] / .05 if n == 'Carbon' else None, 'Body', True)
def back_shell(part, depth, mat, d=None):          # zapuštěné dno otvoru a stěny k jeho okraji
    V, N, T = part; D = V - N * depth if d is None else V + A(d) * depth; put(mat, D, N, T, None, 'Body', True); E = {}
    for t in T:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): E[(a, b)] = 1
    W, Q = [], []
    for a, b in E:
        if (b, a) in E or (V[a, 1] < 1e-3 and V[b, 1] < 1e-3): continue
        i = len(W); W += [V[a], V[b], D[b], D[a]]; Q += [(i, i + 1, i + 2), (i, i + 2, i + 3)]
    flat(W, A(Q)[:, ::-1], mat, mirror=True)
back_shell(grille, .075, 'Trim', (1, 0, 0)); back_shell(slot, .09, 'Trim', (1, 0, 0)); V, N, T = sk.take('Lens'); back_shell((V, N, T), .05, 'Housing')
# mřížka masky: vodorovná žebra přes celou šířku
GO = outline(GR)
for z in (.655, .612, .569, .526, .483, .442):
    ys = [y for y in np.linspace(-.47, .47, 95) if pathd(A([[y, z]]), GO)[0] < -.022]
    if len(ys) > 3: loft([[front(y, z) + A([.012 + dx, 0, dz]) for dx, dz in ((0, .004), (.03, .011), (.03, -.003), (0, -.007))] for y in np.linspace(ys[0], ys[-1], 25)], 'Gloss')
def logo(c, d, r, up=(0, 0, 1), mat='Gloss'):      # oválný znak s křídly
    d = A(d, float) / np.linalg.norm(d); u = np.cross(up, d); u /= np.linalg.norm(u); v = np.cross(d, u); at = lambda a, b, h=0: A(c) + r * (a * u + b * v) + h * d
    tube([at(math.cos(a), .84 * math.sin(a), .004) for a in np.linspace(0, 2 * math.pi, 33)], r * .10, mat, 6, caps=False)
    for s in (-1, 1): loft([[at(s * a, b + w, .003), at(s * a, b + w, .011), at(s * a, b - w, .011), at(s * a, b - w, .003)] for a, b, w in ((0, -.30, .10), (.22, -.12, .13), (.42, .18, .11), (.62, .34, .08), (.86, .38, .03))], mat)
def disc(c, d, r, mat, n=28, **k): lathe([(1e-4, .004), (r, .004), (r, -.004)], c, d, mat, n, 30, **k)
q = front(0, .612); disc(q + A([-.004, 0, 0]), (-1, 0, .08), .064, 'Trim'); logo(q + A([-.010, 0, 0]), (-1, 0, .08), .066); q = back(0, 1.0); logo(q + A([.002, 0, 0]), normal(q), .055)
# světlomety: čočka v prstenci, denní svícení
def lampat(qv, z):                                 # bod na přídi podle rozvinuté souřadnice
    a, b = .2, .87
    for _ in range(40):
        m = (a + b) / 2; p = front(m, z); a, b = (m, b) if m + p[0] + .91 < qv else (a, m)
    return front(m, z)
for s in (1,):
    q = lampat(.92, .690); n = normal(q); d = A([-1, .35, .05]); d /= np.linalg.norm(d); c = q - n * .036
    lathe([(.047, -.01), (.050, .012), (.041, .018), (.036, .002)], c, d, 'Silver', 30, mirror=True); ell(c + d * .002, (.033, .033, .033), 'Bulb', 18, mirror=True)
    tube([lampat(u, z) - normal(lampat(u, z)) * .02 for u, z in ((.62, .652), (.74, .690), (.86, .722), (1.0, .742), (1.16, .762), (1.32, .784))], .0065, 'DRL', 6, mirror=True); tube([lampat(u, z) - normal(lampat(u, z)) * .024 for u, z in ((1.02, .668), (1.08, .700), (1.18, .725), (1.30, .752))], .010, 'Silver', 6, mirror=True)
    q = lampat(.955, .345); lathe([(.050, -.03), (.050, .004), (.040, .006), (.036, -.01)], q, (-1, .22, 0), 'Gloss', 26, mirror=True); lathe([(1e-4, -.002), (.02, -.004), (.037, -.010)], q, (-1, .22, 0), 'Bulb', 20, mirror=True); tube([lampat(u, z) for u, z in ((.86, .447), (.92, .453), (.98, .455))], .011, 'Bulb', 6, mirror=True)
def lampback(qv, z):
    a, b = .2, .88
    for _ in range(40):
        m = (a + b) / 2; p = back(m, z); a, b = (m, b) if m + 3.535 - p[0] < qv else (a, m)
    return back(m, z)
c = [lampback(.905 + .046 * math.cos(a), .936 + .046 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 31)]; tube(c, .0085, 'Tail', 6, caps=False, mirror=True)
RR = [[lampback(u, z) + normal(lampback(u, z)) * h for u, h in ((.76, -.01), (.765, .006), (.80, .008), (.84, .008), (.885, .006), (.89, -.01))] for z in (.418, .412, .39, .368, .358)]; V, T = grid(RR); flat(*out(V, T, (2.5, 0, .4)), 'Tail', mirror=True)
# značky
def plate(c, d, tilt=0):
    d = A(d, float) / np.linalg.norm(d); u = np.cross((0, 0, 1), d); u /= np.linalg.norm(u); v = np.cross(d, u); w, h = .26, .055; at = lambda a, b, e: A(c) + u * a + v * b + d * e
    V = [at(-w, -h, .012), at(w, -h, .012), at(w, h, .012), at(-w, h, .012)]; put('Plate', V, [d] * 4, [(0, 1, 2), (0, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)]); w += .006; h += .006
    loft([[at(-w, -h, e), at(w, -h, e), at(w, h, e), at(-w, h, e)] for e in (-.01, .011)], 'Gloss')
plate(front(0, .515) + A([-.012, 0, 0]), (-1, 0, 0)); q = back(0, .815); plate(q + A([.012, 0, 0]), (1, 0, .03))
# karbonové lízátko pod nárazníkem
ys = np.linspace(-.80, .80, 61); R = []
for y in ys:
    p = front(y, .215); n = normal(p); n[2] = 0; n /= np.linalg.norm(n); e = ss(.55, .80, abs(y)); o = .055 - .015 * math.cos(y * 7.8) * (1 - e); z = .150 + .035 * e
    R.append([p + n * a + A([0, 0, b - .215]) for a, b in ((-.05, z + .05), (.012, z + .045 + .03 * e), (o, z + .012 + .045 * e), (o + .004, z), (-.05, z - .006))])
loft(R, 'Carbon', uv=lambda W: W[:, [1, 0]] / .05)
# prahy
R = []
for x in np.linspace(.375, 2.325, 46):
    p = flank(x, .24)[1]; b = np.clip((x - 1.72) / .61, 0, 1) ** 1.7; f = ss(.375, .5, x); R.append([(x, p + a, z) for a, z in ((-.05, .30 + .16 * b ** 2), (.004, .262 + .19 * b ** 2.2), (.020 + .008 * f - .012 * b, .232 + .12 * b ** 2.5), (.022 + .010 * f, .185), (.012, .140), (-.06, .140))])
loft(R, 'Paint', mirror=True, ang=50)
# zadní spoiler: list nad sklem, mezi střechou a listem je mezera, konce jdou dolů po stranách skla
R = []
for t in np.linspace(-1, 1, 49):
    y = .635 * t; e = abs(t) ** 6; z = 1.452 - .040 * t * t - .03 * e; x0, x1 = 2.70 + .02 * t * t, 3.03 - .045 * t * t; R.append([(x0 + (x1 - x0) * u, y, z + h - .012 * u) for u, h in ((0, -.004), (.05, .008), (.4, .014), (.93, .012), (1, .018), (1, .006), (.9, -.006), (.4, -.012), (.05, -.012))])
loft(R, 'Carbon', uv=lambda W: W[:, [1, 0]] / .05, ang=50)
SP = [(2.60, 1.385), (2.72, 1.425), (2.99, 1.402), (2.955, 1.375), (2.90, 1.335), (2.93, 1.27), (3.03, 1.185), (2.985, 1.19), (2.86, 1.27), (2.74, 1.335)]
def spy(x, z): return .600 + (1.40 - z) * .30 + (0 if z > 1.33 else 0)
rgs = [[(x, spy(x, z) + o * (1 - .3 * (z < 1.25)), z) for x, z in SP] for o in (-.05, .014)]; import mathutils.geometry as mg
from mathutils import Vector
tri = A(mg.tessellate_polygon([[Vector((x, z, 0)) for x, z in SP]])); k = len(SP); V = A(rgs[0] + rgs[1]); Tn = []
nrm = lambda t: np.cross(V[t[1]] - V[t[0]], V[t[2]] - V[t[0]])[1]
for t in tri: t = t if nrm(t) < 0 else t[::-1]; Tn += [tuple(t), tuple(k + t[::-1])]
ar = sum(SP[i][0] * SP[(i + 1) % k][1] - SP[(i + 1) % k][0] * SP[i][1] for i in range(k))
for i in range(k): j = (i + 1) % k; a = [(i, j, k + j), (i, k + j, k + i)]; Tn += a if ar < 0 else [q[::-1] for q in a]
flat(V, Tn, 'Carbon', mirror=True, uv=lambda W: W[:, [0, 2]] / .05)
box((3.0, 0, 1.367), (.02, .20, .016), 'Tail')
# zrcátka, kliky, ploutev, stěrače, výfuky, víčko nádrže
ell((.80, .925, 1.020), (.075, .110, .078), 'Carbon', 24, rz(-.12), .72, mirror=True, uv=lambda W: W[:, [1, 2]] / .05); box((.875, .927, 1.022), (.012, .170, .110), 'Mirror', rz(-.12), mirror=True); loft([[(.79 + a * .05, y, z + b * .022) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, z in ((.74, .945), (.83, .955), (.90, .985))], 'Trim', mirror=True)
for cx, cz in ((1.47, .80), (2.40, .875)):
    R = []
    for t in np.linspace(-1, 1, 15): x = cx + .108 * t; p = flank(x, cz)[1] + .004 + .020 * (1 - t ** 8) * (1 if abs(t) < .99 else 0); h = .016 * (1 - .25 * t * t); R.append([(x, p + a * .009, cz + b * h) for a, b in ((-1.6, -1), (.6, -.8), (1, 0), (.6, .8), (-1.6, 1))])
    loft(R, 'Paint', mirror=True, ang=60)
zr = ray((2.42, 0, 1.7), (0, 0, -1))[2]; R = []
for t in np.linspace(0, 1, 12): x = 2.30 + .24 * t; h = .072 * (t ** 1.35) * (1 if t < .999 else .98); w = .026 * (1 - .75 * t) + .002; R.append([(x + (.02 if t > .99 else 0), a * w, zr - .012 - .02 * (t - .5) + b * h) for a, b in ((-1, 0), (-.45, .7), (0, 1), (.45, .7), (1, 0))])
loft(R, 'Paint', ang=50)
def onglass(x, y): p = ray((x, y, 1.8), (0, 0, -1)); return p + normal(p) * .012
for a, b in (((.50, -.62), (.555, .02)), ((.475, -.02), (.56, .60))): P = [onglass(a[0] + (b[0] - a[0]) * t + .02 * math.sin(t * 3), a[1] + (b[1] - a[1]) * t) for t in np.linspace(0, 1, 14)]; tube(P, .008, 'Trim', 6); ell(P[0], (.03, .025, .018), 'Trim', 12)
P = [back(y, z) + normal(back(y, z)) * .014 for y, z in zip(np.linspace(-.40, .02, 12), np.linspace(1.150, 1.115, 12))]; tube(P, .009, 'Trim', 6); ell(P[-1], (.03, .045, .025), 'Trim', 14)
lathe([(.040, -.12), (.043, .02), (.036, .024), (.034, -.10)], (3.42, .60, .262), (1, 0, -.05), 'Exhaust', 26, mirror=True); lathe([(1e-4, -.06), (.036, -.06)], (3.42, .60, .262), (1, 0, -.05), 'Trim', 20, mirror=True)
FC = [(2.985 + .078 * math.cos(a), .87 + .078 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 41)]; tube([A([1, -1, 1]) * (flank(x, z) + A([0, .0005, 0])) for x, z in FC], .0032, 'Trim', 5, caps=False)
for x in (.60, .28): q = back(x, .53); disc(q, normal(q), .011, 'Seamring', 14, mirror=True)
# podběhy a podlaha
for c in (0, WB): lathe([(.40, -.36), (.354, .0)], (c, .845 if c == 0 else .85, WR), (0, 1, 0), 'Trim', 40, flip=True, mirror=True, zmin=.17); lathe([(1e-4, -.36), (.40, -.36)], (c, .845, WR), (0, 1, 0), 'Trim', 32, mirror=True) if False else box((c, .49, .45), (.70, .03, .52), 'Trim', mirror=True)
box((1.2, 0, .19), (3.7, .9, .05), 'Trim'); box((1.33, 0, .19), (1.95, 1.66, .05), 'Trim')
# kola: pneumatika, hluboký ráfek, pět dvojic lopatek, šrouby, kotouč
def wheel(node, cx, sy):
    c = A([cx, sy * WY, WR]); d = A([0, sy, 0]); k = dict(node=node); u, v, w = basis(d); at = lambda a, r, h: c + r * (u * math.cos(a) + v * math.sin(a)) + h * w
    lathe([(.222, .095), (.236, .105), (.275, .110), (.300, .102), (.312, .085), (.3175, .06), (.318, .035), (.312, .034), (.312, .026), (.318, .025), (.318, -.025), (.312, -.026), (.312, -.034), (.318, -.035), (.3175, -.06), (.305, -.10), (.23, -.10)], c, d, 'Tyre', 56, 35, **k)
    lathe([(.205, -.09), (.200, .02), (.208, .078), (.222, .098), (.229, .100), (.229, .092)], c, d, 'Rim', 56, 40, **k); lathe([(1e-4, -.01), (.155, -.01), (.155, -.03)], c, d, 'Disc', 36, **k); lathe([(1e-4, .062), (.030, .060), (.055, .050), (.062, .030), (.062, -.01)], c, d, 'Rim', 30, 35, **k); lathe([(1e-4, .0665), (.024, .065), (.026, .060)], c, d, 'Gloss', 20, **k); logo(c + w * .066, d, .018, mat='Silver')
    for i in range(5):
        a0 = i / 5 * 2 * math.pi + .3; lathe([(1e-4, .058), (.007, .058), (.008, .04)], at(a0 + math.pi / 5, .046, 0), d, 'Silver', 8, **k)
        for s in (-1, 1):
            R = []
            for t in np.linspace(0, 1, 9): r = .040 + .172 * t; a = a0 + s * (.16 + .13 * t ** 1.3) + .10 * t; hw = (.017 + .002 * t + .012 * t ** 5) / r; h = .052 + .034 * t ** 1.6; R.append([at(a - hw, r, h - .034), at(a - hw * .85, r, h - .006), at(a - hw * .1, r, h + .004), at(a + hw * .85, r, h - .006), at(a + hw, r, h - .034)])
            loft(R, 'Rim', ang=28, **k)
WN = {}
for n, cx, sy in (('WheelFR', 0, 1), ('WheelFL', 0, -1), ('WheelRR', WB, 1), ('WheelRL', WB, -1)): wheel(n, cx, sy); WN[n] = (cx, sy * WY, WR)
# interiér: sedadla, palubní deska, volant; táta za volantem se zapíná zvlášť
for y in (-.37, .37): ell((1.55, y, .56), (.27, .25, .10), 'Cabin', 16, None, .6); ell((1.80, y, .86), (.09, .24, .32), 'Cabin', 16, ry(.28), .6); ell((1.90, y, 1.21), (.05, .13, .09), 'Cabin', 14, ry(.2), .6)
ell((2.42, 0, .60), (.25, .64, .11), 'Cabin', 16, None, .5); ell((2.68, 0, .88), (.09, .62, .28), 'Cabin', 16, ry(.3), .5); ell((.86, 0, .86), (.30, .70, .115), 'Cabin', 20, None, .55); box((1.45, 0, .52), (.7, .16, .22), 'Cabin'); box((1.8, 0, .32), (2.4, 1.4, .06), 'Cabin')
u, v, w = basis((1, 0, .45)); tube([A([1.17, -.37, .93]) + .18 * (u * math.cos(a) + v * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 29)], .015, 'Gloss', 8, caps=False); tube([(1.17, -.37, .93), (1.0, -.37, .86)], .04, 'Cabin'); box((1.17, -.37, .93), (.03, .30, .05), 'Cabin', ry(-.42))
D = dict(node='Driver'); ell((1.60, -.37, 1.185), (.098, .076, .118), 'Skin', 20, **D); ell((1.555, -.37, 1.125), (.068, .064, .058), 'Beard', 16, **D); ell((1.505, -.37, 1.175), (.018, .014, .022), 'Skin', 10, **D)
for s in (-1, 1): ell((1.515, -.37 + s * .031, 1.200), (.010, .013, .008), 'Gloss', 8, **D); ell((1.61, -.37 + s * .077, 1.18), (.02, .010, .03), 'Skin', 8, **D); tube([(1.68, -.37 + s * .20, .93), (1.50, -.37 + s * .25, .82), (1.40, -.37 + s * .24, .83)], .050, 'Shirt', 10, **D); tube([(1.42, -.37 + s * .24, .83), (1.20, -.37 + s * .16, .97)], .036, 'Skin', 10, **D); ell((1.185, -.37 + s * .165, .985), (.045, .035, .045), 'Skin', 10, **D)
ell((1.70, -.37, .83), (.13, .205, .26), 'Shirt', 18, None, .8, **D); tube([(1.65, -.37, 1.0), (1.62, -.37, 1.12)], .055, 'Skin', 12, **D)

# ---------- do Blenderu
tmp = tempfile.mkdtemp(); pl, cb = os.path.join(tmp, 'plate.png'), os.path.join(tmp, 'carbon.png')
subprocess.run(['python3', '-c', f'''
from PIL import Image, ImageDraw, ImageFont
import math
k=2; W,H=1040*k,220*k; im=Image.new("RGB",(W,H),(243,243,240)); d=ImageDraw.Draw(im); d.rectangle((0,0,104*k,H),fill=(16,62,160))
for i in range(12): a=i/12*math.tau; x,y=52*k+30*k*math.sin(a),68*k-30*k*math.cos(a); d.regular_polygon((x,y,6*k),5,fill=(250,205,30))
F="/System/Library/Fonts/Supplemental/DIN Alternate Bold.ttf"; f=ImageFont.truetype(F,62*k); d.text((52*k,166*k),"CZ",font=f,fill="white",anchor="mm")
f=ImageFont.truetype(F,206*k); t="TATINEK"; w=[d.textlength(c,font=f) for c in t]; sp=(860*k-sum(w))/(len(t)-1); x=142*k
for c,q in zip(t,w): d.text((x,112*k),c,font=f,fill=(20,20,22),anchor="lm"); x+=q+sp
im.resize((1040,220),3).save({pl!r})
c=Image.new("RGB",(64,64)); p=c.load()
for y in range(64):
    for x in range(64):
        i,j=x//8,y//8; h=((i+j)%4)<2; u=(y%8 if h else x%8); v=int((26 if h else 13)+9*math.sin((u+.5)/8*math.pi)); p[x,y]=(v,v,v+2)
c.save({cb!r})'''], check=True)
def lin(h): return [(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (((h >> i) & 255) / 255 for i in (16, 8, 0))]
MAT = {'Paint': (0x2f7d34, .55, .28), 'Trim': (0x111214, 0, .62), 'Gloss': (0x0a0a0b, .2, .16), 'Carbon': (0xffffff, .2, .22), 'Glass': (0x1c2629, 0, .04), 'Tint': (0x07090b, .1, .05), 'Lens': (0xdfe9ee, 0, .03), 'Housing': (0x1b1d20, .5, .35), 'Silver': (0xc4c8cc, .95, .2), 'Bulb': (0xe9f2f7, .3, .05), 'DRL': (0xf4f8fb, .1, .2), 'Tail': (0xa80d14, .1, .10), 'TailDark': (0x2a0507, .2, .08), 'Plate': (0xffffff, 0, .45), 'Mirror': (0xb9c4cc, 1, .03), 'Exhaust': (0x1d1d20, .9, .25), 'Seamring': (0x1f5a26, .4, .4), 'Tyre': (0x151617, 0, .9), 'Rim': (0x101113, .55, .33), 'Disc': (0x55585c, .9, .4), 'Cabin': (0x1f2124, 0, .85), 'Skin': (0xc99372, 0, .6), 'Beard': (0x5a4030, 0, .95), 'Shirt': (0x8fb0ad, 0, .9)}
bpy.ops.wm.read_factory_settings(use_empty=True); mats = {}
for n, (c, me, ro) in MAT.items():
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*lin(c), 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro; mats[n] = m
    if n in ('Plate', 'Carbon'): t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(pl if n == 'Plate' else cb); m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if n in ('Glass', 'Lens'): b.inputs['Alpha'].default_value = .5 if n == 'Glass' else .12
    if n in ('Tail', 'DRL'): b.inputs['Emission Color'].default_value = (*lin(c), 1); b.inputs['Emission Strength'].default_value = .25
    if n == 'Paint': b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .03
GROUP = {n: 'Matte' if n in ('Trim', 'Tyre', 'Cabin', 'Skin', 'Beard', 'Shirt', 'Seamring') else 'Shiny' for n in ('Trim', 'Tyre', 'Cabin', 'Skin', 'Beard', 'Shirt', 'Seamring', 'Gloss', 'Rim', 'Silver', 'Bulb', 'Disc', 'Exhaust', 'Mirror', 'Housing', 'DRL', 'TailDark')}   # barvy ve vrcholech, méně kreslení na telefonu
for n, me, ro in (('Matte', 0, .78), ('Shiny', .35, .22)):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro; t = m.node_tree.nodes.new('ShaderNodeVertexColor'); t.layer_name = 'Color'; m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color']); mats[n] = m
merged = {}
for (node, mat), L in parts.items(): merged.setdefault((node, GROUP.get(mat, mat)), []).extend([(*q, np.tile(lin(MAT[mat][0]), (len(q[0]), 1)) if mat in GROUP else np.zeros((len(q[0]), 3))) for q in L])
parts = merged
def world(V): return np.stack([V[:, 1], -(V[:, 0] - MID), V[:, 2]], 1) * SCALE       # po exportu: vpravo +x, předek -z
total = 0
for (node, mat), L in parts.items():
    V, N, T, U, CO, o = [], [], [], [], [], 0
    for v, n, t, uv, co in L: CO.append(co); V.append(v); N.append(n); T.append(t + o); U.append(uv); o += len(v)
    V, N, T, U, CO = map(np.concatenate, (V, N, T, U, CO)); K, ki, kv = np.unique(np.round(np.concatenate([V, N * .5, U, CO], 1), 4), axis=0, return_index=True, return_inverse=True); V, N, U, CO = V[ki], N[ki], U[ki], CO[ki]; T = kv.reshape(-1)[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; org = A(WN.get(node, (MID, 0, 0)), float); W = world(V) - world(org[None]); NN = np.stack([N[:, 1], -N[:, 0], N[:, 2]], 1); NN /= np.maximum(np.linalg.norm(NN, axis=1, keepdims=True), 1e-9)
    me = bpy.data.meshes.new(f'{node}_{mat}'); me.from_pydata(W.tolist(), [], T.tolist()); uvl = me.uv_layers.new(name='uv'); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); uvl.data.foreach_set('uv', U[vi].ravel().astype(np.float32)); me.shade_smooth(); me.normals_split_custom_set_from_vertices(NN.tolist()); me.materials.append(mats[mat])
    if mat in ('Matte', 'Shiny'): at = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([CO, np.ones((len(CO), 1))], 1).ravel().astype(np.float32)); me.color_attributes.active_color = at
    ob = bpy.data.objects.new(f'{node}_{mat}', me); ob.location = world(org[None])[0]; bpy.context.collection.objects.link(ob); total += len(T)
    if mat not in ('Plate', 'Carbon'): me.uv_layers.remove(uvl)
print('TROJUHELNIKU', total, {f'{k[0]}_{k[1]}': sum(len(p[2]) for p in v) for k, v in parts.items() if sum(len(p[2]) for p in v) > 900})
os.makedirs(os.path.dirname(OUT), exist_ok=True); bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=False, export_animations=False); print('ULOZENO', os.path.getsize(OUT))

# ---------- náhled ze stejných úhlů jako na fotkách
pv = os.environ.get('MAZDA_PREVIEW')
if pv:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 10; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 800, 496; sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; g = nt.nodes.new('ShaderNodeTexGradient'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, math.pi / 2, 0); r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (.9, .95, 1, 1); r.color_ramp.elements[1].color = (.16, .17, .15, 1); r.color_ramp.elements[0].position = .25; r.color_ramp.elements[1].position = .52
    nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], g.inputs[0]); nt.links.new(g.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], nt.nodes['Background'].inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=200); m = bpy.data.materials.new('g'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.35, .33, .30, 1); bpy.context.active_object.data.materials.append(m)
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 2.5; l.angle = .1; lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.6, .5, 0); sc.collection.objects.link(lo); cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); sc.collection.objects.link(co); sc.camera = co
    only = os.environ.get('VIEWS', '').split(',')
    for n, eye, look, lens in [q for q in (('bok', (30, 0, 3.2), (0, 0, 1.7), 88), ('predek', (0, 13, 4.2), (0, 0, 1.6), 42), ('zadek', (0, -13, 4.0), (0, 0, 1.7), 42), ('predbok', (8.5, 10.5, 5.6), (.3, .5, 1.5), 40), ('zadbok', (8.5, -10.5, 5.6), (.3, -.5, 1.5), 40)) if only == [''] or q[0] in only]:
        co.location = eye; co.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); cd.lens = lens; sc.render.filepath = os.path.join(pv, n + '.png'); bpy.ops.render.render(write_still=True)
