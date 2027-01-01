#!/usr/bin/env python3
"""Z nahrávek v assets/sounds vystřihne krátké zvuky do hd/sounds (potřebuje ffmpeg a numpy). Spuštění: python3 tools/zvuky.py [jména]"""
import os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT, FADE = os.path.join(ROOT, 'assets/sounds'), os.path.join(ROOT, 'hd/sounds'), 1.2
# jméno: (číslo nahrávky, začátek, délka, kanály, úprava navíc)
CUT = {
    'byt': (2388, 155, 30, 2, ''), 'sidliste': (3575, 41.5, 30, 2, ''), 'tramvaj': (3525, 33, 30, 2, ''), 'dest': (1289, 2, 28, 1, ''), 'park': (544, 37, 30, 2, ''), 'mesto': (2762, 77, 30, 2, ''),
    'deti': (2741, 160, 30, 1, ''), 'jezirko': (691, 103.5, 28, 1, ''), 'auto': (3099, 50, 30, 2, ''), 'krb': (2855, 2, 30, 2, 'afftdn=nr=18:nf=-62,acompressor=threshold=-38dB:ratio=3:attack=1:release=50,'),
    'brusle': (392, 2, 25, 2, ''), 'jidelna': (624, 43, 30, 2, ''), 'smazeni': (1676, 10, 28, 1, 'acompressor=threshold=-40dB:ratio=3:attack=2:release=80,'), 'vitr': (904, 67, 30, 2, ''), 'podvodou': (3430, 29.5, 28, 1, ''),
    'hodiny': (1567, 1, 0, 1, ''), 'noc': (426, 0.3, 7.2, 1, 'highpass=f=8000,highpass=f=8000,asetrate=12000,aresample=48000,'),   # hmyz zní na 16 kHz, dětem by pískal v uších; o dvě oktávy níž je z něj cvrček
    'vlny': (1446, 70, 30, 2, ''), 'zaby': (997, 55.5, 28, 1, ''), 'draha': (1453, 5, 33, 2, 'dynaudnorm=f=400:g=15:m=6,'),
    'motor': (3099, 100, 18, 1, 'highpass=f=80,equalizer=f=256:t=q:w=1:g=6,equalizer=f=384:t=q:w=1:g=5,volume=18dB,asoftclip=type=tanh,lowpass=f=1800,'),   # z téže nahrávky úsek, kde je nejvíc slyšet motor; přibarvený, aby hrál i z reproduktoru telefonu
    'holubi': (476, 0, 2.3, 1, ''), 'prujezd': (3539, 2.5, 16.5, 2, ''), 'potlesk': (19, 0.25, 9, 2, ''),
}
ONCE = {'holubi': (0.01, 0.3), 'prujezd': (0.8, 2), 'potlesk': (0.1, 3)}   # co zazní jednou: náběh a doznění

def find(n):
    r = [f for f in os.listdir(SRC) if f'(ID {n:04d})' in f]
    if len(r) != 1: raise SystemExit(f'nahrávka {n}: nalezeno {len(r)}')
    return os.path.join(SRC, r[0])

def tick_length(path, start):
    """délka, při které smyčka hodin navazuje přesně na tikot"""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-i', path, '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    e = np.abs(np.frombuffer(raw, np.float32)); e = np.convolve(e, np.ones(40) / 40, 'same')[::8]; e = e - e.mean()
    lag = np.arange(9000, len(e) - 3000); c = [float((e[:-l] * e[l:]).mean() / (e[:-l].std() * e[l:].std())) for l in lag]
    i = int(np.argmax(c)); return lag[i] / 1000 + FADE, c[i]

def make(name):
    num, start, length, ch, extra = CUT[name]; src = find(num); note = ''
    if not length: length, c = tick_length(src, start); note = f' shoda {c:.2f}'
    pre = f'highpass=f=45,{extra}'
    if name in ONCE: a, b = ONCE[name]; pre += f'afade=t=in:d={a},afade=t=out:st={length - b}:d={b},'
    args = ['-ss', str(start), '-t', f'{length:.3f}', '-i', src]
    m = subprocess.run(['ffmpeg', '-hide_banner', *args, '-ac', str(ch), '-af', pre + 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    lufs = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', m)[-1]); gain = -23 - lufs; out = os.path.join(OUT, name + '.m4a')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *args, '-ac', str(ch), '-ar', '44100', '-af', f'{pre}volume={gain:.2f}dB,alimiter=limit=0.5:level=0:attack=3:release=60', '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '96k' if ch == 2 else '64k', '-movflags', '+faststart', out], check=True)
    v = subprocess.run(['ffmpeg', '-hide_banner', '-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    last = lambda k: re.findall(k + r':\s+(-?[\d.]+)', v)[-1]
    return f"{name:9} {length:5.1f} s  zesíleno {gain:+6.1f} dB  hlasitost {last('I')}  rozsah {last('LRA')}  špička {last('Peak')}  {os.path.getsize(out) // 1024} kB{note}"

if __name__ == '__main__':
    with ThreadPoolExecutor(6) as pool: print(*pool.map(make, sys.argv[1:] or CUT), sep='\n')
