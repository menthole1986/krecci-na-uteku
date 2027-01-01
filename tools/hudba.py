#!/usr/bin/env python3
"""Složí a uloží hudbu do hd/sounds (potřebuje ffmpeg a numpy). Obě skladby jsou naše, bez cizích nahrávek.
obyvak: klidná hudba z obýváku, level 1. zavod: akční hudba, závod v koulích. Spuštění: python3 tools/hudba.py [jména]"""
import os, subprocess, sys
import numpy as np
SR, FADE = 44100, 1.2
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'hd/sounds')
rng = np.random.default_rng(7)
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
T = lambda d: np.arange(int(d * SR)) / SR
def lp(x, f, n=1):  # dolní propust přes spektrum, hladký přechod
    X = np.fft.rfft(x); w = np.fft.rfftfreq(x.shape[-1], 1 / SR); return np.fft.irfft(X / (1 + (w / f) ** 4) ** (0.5 * n), x.shape[-1])
def hp(x, f): return x - lp(x, f)
def saw(f, t, top=7000, ph=0.0):  # pila bez nepříjemných vysokých odrazů
    return sum(np.sin(2 * np.pi * f * k * t + ph * k) / k for k in range(1, max(2, int(min(top, 16000) / f)))) * 0.6
def square(f, t, top=6000): return sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, max(2, int(top / f)), 2)) * 0.8
def env(t, a, d, r_at=None, r=0.05):
    e = np.minimum(1, t / a) * np.exp(-t / d)
    return e if r_at is None else e * np.clip(1 - (t - r_at) / r, 0, 1)

class Song:
    """Plátno dokola: co přesáhne konec, zazní na začátku, takže smyčka přesně navazuje."""
    def __init__(s, bpm, bars): s.b = 60 / bpm; s.n = int(round(bars * 4 * s.b * SR)); s.tr = {}
    def put(s, track, beat, x, vol=1.0, pan=0.0):
        c = s.tr.setdefault(track, np.zeros((2, s.n))); i = (int(round(beat * s.b * SR)) + np.arange(len(x))) % s.n
        a = (pan + 1) * np.pi / 4; np.add.at(c[0], i, x * vol * np.cos(a)); np.add.at(c[1], i, x * vol * np.sin(a))
    def room(s, x, length, damp, wet):  # dozvuk místnosti, také dokola
        t = T(length); ir = np.stack([lp(rng.standard_normal(len(t)) * np.exp(-t * 6.9 / length), damp) for _ in 'LR']); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
        return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(ir, s.n), s.n) * wet
    def echo(s, x, beats, fb, wet):
        y = np.zeros_like(x); k = int(round(beats * s.b * SR))
        for i in range(1, 6): y += np.roll(x if i % 2 else x[::-1], k * i, 1) * fb ** i
        return y * wet

def kick(hard=False):
    t = T(0.34); f = (48 + (170 if hard else 70) * np.exp(-t * (38 if hard else 26))); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (9 if hard else 11))
    return np.tanh(x * 2.2) * 0.8 + (hp(rng.standard_normal(len(t)), 2500) * np.exp(-t * 400) * 0.25 if hard else 0) if hard else lp(x, 900)
def snare(hard=False):
    t = T(0.3); n = hp(rng.standard_normal(len(t)), 900 if hard else 1200); b = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28)
    return n * np.exp(-t * 17) * 0.5 + b * 0.8 if hard else lp(n * np.exp(-t * 20) * 0.35 + b * 0.5, 5200)
def hat(d, top=None):
    t = T(min(0.35, d * 5)); x = hp(rng.standard_normal(len(t)), 7000) * np.exp(-t / d); return lp(x, top) if top else x

def obyvak():
    s = Song(76, 16); SW = 0.14   # lehce houpavý rytmus
    def rhodes(n, d, v):  # elektrické piano
        t = T(d + 1.6); f = hz(n); m = np.sin(2 * np.pi * f * t) * 1.1 * v * np.exp(-t * 2.2) + np.sin(2 * np.pi * f * 7 * t) * 0.13 * v * np.exp(-t * 9)
        return np.sin(2 * np.pi * f * t + m) * env(t, 0.006, 1.9, d, 0.5) * (1 + 0.12 * np.sin(2 * np.pi * 4.4 * t))
    def vibes(n, d, v):
        t = T(d + 1.4); f = hz(n); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 1.9) + 0.18 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 7)) * np.minimum(1, t / 0.004) * np.clip(1 - (t - d - 0.6) / 0.8, 0, 1) * v
    def bass(n, d):
        t = T(d + 0.12); f = hz(n); return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 4) + 0.12 * np.sin(6 * np.pi * f * t) * np.exp(-t * 7)) * env(t, 0.012, 1.6, d, 0.1)
    A = [(41, [57, 60, 64, 67]), (40, [55, 59, 62, 67]), (38, [53, 57, 60, 64]), (36, [55, 59, 62, 64])]                 # Fmaj9 Em7 Dm9 Cmaj9
    B = [(45, [55, 60, 64, 67]), (38, [54, 57, 60, 64]), (41, [57, 60, 64, 65]), (43, [53, 57, 59, 64])]                 # Am7 D9 Fmaj7 G13
    C = [(41, [57, 60, 64, 67]), (43, [57, 59, 62, 65]), (40, [55, 59, 62, 64]), (45, [55, 60, 64, 71])]                 # Fmaj9 G9 Em7 Am9
    D = [(38, [53, 57, 60, 64]), (43, [53, 57, 59, 64]), (36, [55, 59, 64, 67]), (36, [57, 59, 62, 67])]                 # Dm9 G13 Cmaj7 C6/9
    for bar, (root, ch) in enumerate(A + B + C + D):
        for at, d, v in [(0, 1.7, 0.9), (1.5 + SW, 0.5, 0.55), (2.5 + SW, 1.3, 0.7)] if bar % 2 == 0 else [(0, 2.3, 0.85), (2.5 + SW, 1.2, 0.6)]:
            for i, n in enumerate(ch): s.put('piano', bar * 4 + at + i * 0.018, rhodes(n, d * s.b, v), 0.2 * v, -0.25 + i * 0.16)
        for at, n, d in [(0, root, 1.3), (1.5 + SW, root, 0.4), (2, root + 7 if root + 7 < 50 else root, 1.1), (3.5 + SW, root + 12 if bar % 2 else root + 10, 0.35)]: s.put('basa', bar * 4 + at, bass(n, d * s.b), 0.34)
        for at, v in [(0, 1), (1.5 + SW, 0.5), (2.5 + SW, 0.75)] if bar % 2 == 0 else [(0, 1), (2, 0.55), (2.5 + SW, 0.7)]: s.put('kopak', bar * 4 + at, kick(), 0.42 * v)
        for at in (1, 3): s.put('bici', bar * 4 + at + 0.02, snare(), 0.2)
        for k in range(8): s.put('bici', bar * 4 + k / 2 + (SW if k % 2 else 0), hat(0.05 if k != 7 else 0.11, 9500), (0.075 if k % 2 == 0 else 0.045) * rng.uniform(0.8, 1.15), 0.3)
    # melodie: krátké fráze s pauzami, ať nepřekáží
    M = [(2, 1, 72, 0.5), (2, 1.5, 76, 0.5), (2, 2.5, 79, 1.2), (3, 0.5, 76, 0.6), (3, 1.5, 74, 1.5), (5, 1, 74, 0.5), (5, 1.5, 76, 0.5), (5, 2, 72, 0.8), (5, 3, 69, 1), (6, 1.5, 72, 0.6), (6, 2.5, 74, 1.4), (7, 1, 71, 1.6),
         (8, 1, 79, 0.5), (8, 1.5, 76, 0.5), (8, 2.5, 74, 0.5), (8, 3, 76, 1.2), (9, 1.5, 74, 0.5), (9, 2, 71, 1.2), (10, 1, 67, 0.5), (10, 1.5, 71, 0.5), (10, 2.5, 74, 1.2), (11, 0.5, 72, 0.6), (11, 1.5, 71, 0.5), (11, 2, 67, 1.6),
         (12, 1, 69, 0.5), (12, 1.5, 72, 0.5), (12, 2.5, 76, 1.1), (13, 1, 74, 0.5), (13, 1.5, 71, 0.5), (13, 2.5, 69, 0.9), (14, 0.5, 67, 2.4)]
    for bar, at, n, d in M: s.put('zvonky', bar * 4 + at + (SW if at % 1 else 0), vibes(n, d * s.b, rng.uniform(0.8, 1)), 0.17, 0.2)
    t = s.tr; t['bici'] = t['bici'] * 4; t['zvonky'] = t['zvonky'] * 1.9; mix = lp(t['piano'], 6000) + t['basa'] * 0.5 + t['kopak'] * 1.3 + t['bici'] + t['zvonky'] + s.echo(t['zvonky'], 0.75, 0.42, 0.55)
    mix += s.room(t['piano'] * 0.5 + t['zvonky'] + t['bici'] * 0.35, 1.5, 3800, 0.3)
    return np.tanh(mix * 1.15), s

def zavod():
    s = Song(150, 32)
    roots = [40, 40, 36, 38, 40, 40, 36, 38] + [45, 45, 40, 40, 36, 36, 38, 35] + [40, 40, 36, 38, 40, 40, 36, 38] + [36, 38, 40, 40, 36, 38, 35, 35]    # Em C D | Am Em C D H | ...
    def pluck(n, d, bright):
        t = T(d); f = hz(n); return lp(saw(f, t, bright) + saw(f * 1.006, t, bright, 1), bright) * env(t, 0.003, d * 1.3, d * 0.8, d * 0.2)
    def guitar(n, d):  # zkreslený akord
        t = T(d + 0.08); x = sum(saw(hz(n + k) * q, t, 5000) for k, q in [(0, 1), (0, 1.004), (7, 1), (12, 0.997)]); return lp(np.tanh(x * 1.6), 3600) * env(t, 0.004, 2.2, d, 0.07)
    def lead(n, d):
        t = T(d + 0.12); vib = np.cumsum(hz(n) * (1 + 0.006 * np.sin(2 * np.pi * 6 * t) * np.clip((t - 0.12) * 5, 0, 1))) / SR
        x = sum(np.sin(2 * np.pi * vib * k) / k for k in range(1, max(2, int(7000 / hz(n))), 2)) + 0.5 * sum(np.sin(2 * np.pi * vib * 1.005 * k) / k for k in range(1, max(2, int(6000 / hz(n))))); return x * env(t, 0.006, 1.8, d, 0.1)
    bassc, pl = {}, {}
    K, SN, H, HO = kick(True), snare(True), hat(0.028), hat(0.11)
    for bar, r in enumerate(roots):
        sec = bar // 8; last = bar % 8 == 7; B = bar * 4
        for k in range(16):  # hnaná basa v šestnáctinách
            n = r + (12 if k % 8 in (3, 6) else 0); key = (n, k % 4 == 0); bassc.setdefault(key, pluck(n, 0.25 * s.b * 1.05, 1500 if key[1] else 900)); s.put('basa', B + k / 4, bassc[key], 0.30 if key[1] else 0.22)
        if not last or sec == 1:
            for b in range(4): s.put('kopak', B + b, K, 0.62)
            if bar % 2: s.put('kopak', B + 2.5, K, 0.45)
            for b in (1, 3): s.put('bici', B + b, SN, 0.42)
        else:  # přechod
            s.put('kopak', B, K, 0.62); s.put('kopak', B + 1, K, 0.62)
            for k in range(8): s.put('bici', B + 2 + k / 4, SN, 0.18 + 0.035 * k)
        for k in range(16): s.put('bici', B + k / 4, H, (0.13 if k % 4 == 2 else 0.07), 0.25)
        for b in range(4): s.put('bici', B + b + 0.5, HO, 0.1, -0.2)
        if bar % 8 == 0: s.put('bici', B, hat(0.5) * np.linspace(1, 0, len(hat(0.5))), 0.3)
        for at, d in ([(0, 0.4), (0.75, 0.3), (1.5, 0.8), (2.75, 0.3), (3.5, 0.4)] if sec in (0, 2) else [(0, 1.4), (1.5, 1.4), (3, 0.9)]): s.put('kytara', B + at, guitar(r + 12, d * s.b), 0.1, -0.35); s.put('kytara', B + at + 0.01, guitar(r + 12, d * s.b), 0.1, 0.35)
        mi = [0, 3, 7, 12] if r in (40, 45) else [0, 4, 7, 12]
        for k in range(16):  # rychlý rozklad akordu
            n = r + 36 + mi[[0, 2, 3, 2, 1, 2, 3, 1][k % 8]]; pl.setdefault(n, pluck(n, 0.13, 5200)); s.put('rozklad', B + k / 4, pl[n], 0.05 if sec in (0, 2) else 0.075, np.sin(k * 0.8) * 0.5)
    A = [(0, 76, .75), (.75, 79, .75), (1.5, 83, 1), (2.5, 81, .5), (3, 79, .5), (3.5, 78, .5), (4, 79, .75), (4.75, 76, .75), (5.5, 71, 1.5), (7, 74, .5), (7.5, 76, .5), (8, 79, .75), (8.75, 76, .75), (9.5, 72, 1), (10.5, 76, .5), (11, 79, 1), (12, 78, .75), (12.75, 74, .75), (13.5, 69, 1), (14.5, 74, .5), (15, 78, 1)]
    Bm = [(0, 84, 1.5), (1.5, 83, .5), (2, 81, 2), (4, 81, .75), (4.75, 83, .75), (5.5, 84, .5), (6, 88, 2), (8, 86, 1.5), (9.5, 83, .5), (10, 79, 2), (12, 76, .75), (12.75, 79, .75), (13.5, 83, 2.5), (16, 84, 1.5), (17.5, 83, .5), (18, 79, 2), (20, 76, .75), (20.75, 79, .75), (21.5, 84, 2.5), (24, 86, 1.5), (25.5, 84, .5), (26, 81, 2), (28, 83, .5), (28.5, 78, .5), (29, 75, .5), (29.5, 78, .5), (30, 83, 2)]
    C = [(0, 79, .5), (.5, 79, .5), (1.5, 76, .5), (2, 79, .5), (3, 84, 1), (4, 81, .5), (4.5, 81, .5), (5.5, 78, .5), (6, 81, .5), (7, 86, 1), (8, 83, 1.5), (9.5, 79, .5), (10, 76, 2), (12.5, 76, .5), (13, 79, .5), (13.5, 81, .5), (14, 83, 2)]
    for st, mel, up in [(0, A, 0), (16, A, 0), (32, Bm, 0), (64, A, 0), (80, A, 12), (96, C, 0)]:
        for at, n, d in mel: s.put('melodie', st + at, lead(n, d * s.b * 0.92), 0.115 if up == 0 else 0.085)
    for at, n, d in [(112, 84, 1.5), (113.5, 83, .5), (114, 79, 2), (116, 86, 1.5), (117.5, 84, .5), (118, 81, 2), (120, 83, 4), (124, 87, 3)]: s.put('melodie', at, lead(n, d * s.b * 0.95), 0.115)
    t = s.tr; n = s.n; beat = (np.arange(n) / SR / s.b) % 1; duck = 1 - 0.45 * np.exp(-beat * 5)   # ostatní uhnou kopáku, dělá to tah
    mix = (t['basa'] + t['kytara'] + t['rozklad'] + s.echo(t['rozklad'], 0.75, 0.4, 0.5)) * duck + t['kopak'] * 0.8 + t['bici'] * 1.6 + t['melodie'] * 1.15 * (0.85 + 0.15 * duck) + s.echo(t['melodie'], 0.75, 0.38, 0.5)
    mix += s.room(t['bici'] * 0.3 + t['melodie'] * 0.6 + t['kytara'] * 0.3, 0.9, 5000, 0.28)
    return np.tanh(mix * 1.1), s

def make(name):
    x, s = globals()[name](); x = np.concatenate([x, x[:, :int(FADE * SR)]], 1) * 0.8   # kousek navíc na prolnutí smyčky
    out = os.path.join(OUT, name + '.m4a'); raw = x.T.astype(np.float32).tobytes()
    io = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-']
    err = subprocess.run(['ffmpeg', '-hide_banner', *io[4:], '-af', 'ebur128', '-f', 'null', '-'], input=raw, capture_output=True).stderr.decode(); lufs = float(err.split('I:')[-1].split('LUFS')[0])
    subprocess.run([*io, '-af', f'highpass=f=35,volume={-20 - lufs:.2f}dB,alimiter=limit=0.7:level=0', '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', out], input=raw, check=True)
    print(f'{name}: smyčka {s.n / SR:.2f} s, {os.path.getsize(out) // 1024} kB, hlasitost před úpravou {lufs}'); [print('   ', k, round(20 * np.log10(np.sqrt((v ** 2).mean()) + 1e-9), 1)) for k, v in s.tr.items()]

if __name__ == '__main__':
    for n in sys.argv[1:] or ['obyvak', 'zavod']: make(n)
