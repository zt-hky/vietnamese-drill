#!/usr/bin/env python3
"""Edit the time-stretched source (house-03, 120.000 BPM) into the 64.000 s music bed.
Source: Kainotomic "Turbo Signal" (kaino.dev house-03.wav, CC0), true tempo 123.00 BPM.
Stretch first:  ffmpeg -i house-03.wav -af "rubberband=tempo=0.9756098:transients=crisp:detector=percussive:window=standard:smoothing=off" -ar 48000 stretched.wav
Usage: build_music.py STRETCHED.wav OUT.wav
Beat-1 kick of source bar n sits at bar_time(n) in the stretched file (measured, see music.json)."""
import sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt

SR = 48000
def bar_time(n):      # measured kick position of bar n (s); 120.007 BPM residual drift of the stretched source
    return -0.2145 - 5.9e-5 * (2 * n - 40) + 2 * n
XF = 0.014            # crossfade length (s), window ends 6 ms before the grid so the kick is untouched
# (target start s, source bar, length s)
SEGS = [
    (0.0,  1, 4.0),    # sparse intro (src bars 1-2: no bass line yet)
    (4.0,  6, 4.0),    # build (bar 7 = riser fill) into the first groove
    (8.0,  8, 16.0),   # first full groove (src phrase 8-15)
    (24.0, 32, 3.0),   # fuller groove, cut mid-bar (before beat 3) ...
    (27.0, 22, 4.0),   # ... into the break: src bar 22 + riser fill bar 23
    (31.0, 24, 14.0),  # drop lands on 31.0 (src phrase 24-30), warm groove
    (45.0, 72, 7.0),   # loudest section of the source (+ synthetic double-time hats/claps)
    (52.0, 62, 4.0),   # quiet bar 62 + riser bar 63 ...
    (56.0, 64, 4.0),   # ... drop on 56.0 (src bar 64), groove
    (60.0, 87, 2.0),   # last groove bar of the track
    (62.0, 88, 2.0),   # its final hit + ring-out, silent by 64.0
]
def load(path):
    y, sr = sf.read(path, dtype='float64'); assert sr == SR; return y

def assemble(src):
    out = np.zeros((64 * SR, 2))
    n_xf = int(XF * SR)
    for i, (t, bar, ln) in enumerate(SEGS):
        s0 = bar_time(bar)
        a = int(round(t * SR)); b = int(round((t + ln) * SR))
        sa = int(round(s0 * SR))
        seg = src[sa: sa + (b - a)].copy()
        # outgoing end: fade out inside [b-20ms, b-6ms]
        if i < len(SEGS) - 1:
            e = b - int(0.006 * SR)
            seg[e - a:] = 0
            seg[e - a - n_xf: e - a] *= np.cos(np.linspace(0, np.pi / 2, n_xf))[:, None]
        if i > 0:
            st = a - int(0.020 * SR)               # incoming starts 20 ms early, fades in to full by a-6ms
            pre = src[sa - (a - st): sa].copy()
            full = np.concatenate([pre, seg])
            f = np.zeros(len(full)); f[n_xf:] = 1
            f[:n_xf] = np.sin(np.linspace(0, np.pi / 2, n_xf))
            full *= f[:, None]
            out[st:b] += full
        else:
            out[a:b] += seg
    return out

def db(x): return 10 ** (x / 20)

def gain_env(n):
    pts = [(0, -6), (4, -6), (8, 0), (27, 0), (27.001, -2), (31, -2), (31.001, 0), (45, 0), (45.001, 1.5),
           (52, 1.5), (52.001, 0), (56, 0), (64, 0)]
    t = np.arange(n) / SR
    return db(np.interp(t, [p[0] for p in pts], [p[1] for p in pts]))

def hat_layer():
    rng = np.random.default_rng(7)
    L = np.zeros((64 * SR, 2))
    hp = butter(4, 7000, 'hp', fs=SR, output='sos')
    bp = butter(2, [1100, 3200], 'bp', fs=SR, output='sos')
    def burst(dur, decay, sos):
        n = int(dur * SR); x = rng.standard_normal(n) * np.exp(-np.arange(n) / (decay * SR))
        return sosfilt(sos, x)
    closed = burst(0.06, 0.012, hp); op = burst(0.25, 0.07, hp); clap = burst(0.18, 0.035, bp)
    for k in range(int(45 / 0.125), int(52 / 0.125)):
        t = k * 0.125; i = int(t * SR); step = k % 4
        if step == 2: x, g = op, 0.20     # open hat on every 8th off-beat
        else: x, g = closed, (0.16 if step == 0 else 0.10)
        L[i:i + len(x)] += (g * x)[: len(L) - i, None] * np.array([1.0, 0.9] if k % 2 else [0.9, 1.0])
    for k in range(int(45 / 0.5), int(52 / 0.5)):
        if k % 2 == 1:                     # claps on beats 2 and 4 (in the 45.0-based grid 45.5, 46.5 ...)
            i = int(k * 0.5 * SR); L[i:i + len(clap)] += 0.30 * clap[:, None]
    return L * db(-26)

def hp_sweep(x):
    sos = butter(4, 350, 'hp', fs=SR, output='sos')
    a, b = int(52 * SR), int(56 * SR)
    wet = sosfilt(sos, x[a:b], axis=0)
    ramp = np.linspace(0, 0.9, b - a)[:, None] ** 1.5
    x[a:b] = x[a:b] * (1 - ramp) + wet * ramp * 1.3

if __name__ == '__main__':
    src = load(sys.argv[1])
    m = assemble(src)
    hp_sweep(m)
    m += hat_layer()
    m *= gain_env(len(m))[:, None]
    # ring-out: last 0.9 s fade (cos^2) so the file ends in true silence
    n = int(0.9 * SR); m[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2)[:, None]
    n = int(0.003 * SR); m[:n] *= np.linspace(0, 1, n)[:, None]    # 3 ms de-click at t=0
    pk = np.abs(m).max(); print('peak %.2f dBFS' % (20 * np.log10(pk)))
    if pk > db(-1): m *= db(-1) / pk
    sf.write(sys.argv[2], m, SR, subtype='PCM_24')
