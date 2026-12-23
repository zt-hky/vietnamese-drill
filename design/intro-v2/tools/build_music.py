#!/usr/bin/env python3
"""Build the 116.000 s, 48 kHz, 120.000 BPM looping music bed (A major) for film v2.

    build_music.py WORKDIR OUT.wav [--seed N]

WORKDIR holds the CC0 sources and the stems derived from them (see README in assets/audio/credits.json):
    WORKDIR/h1/{drums,bass,other,vocals}.wav   Kainotomic "Quiet Monsoon" (house-01), 120.00 BPM, htdemucs stems (48 kHz)
    WORKDIR/h5/{drums,bass,other,vocals}.wav   Kainotomic "Wandering Station" (house-05), 122.00 -> 120.000 BPM (rubberband), htdemucs stems
Everything is rendered on a circular 116 s timeline: reverb is a circular (FFT) convolution and all filters run
with wrapped state, so the end (112-116 s) flows into the start (0-6 s) sample-continuously.

Picture map (film seconds), see ../KICH-BAN.md and the task brief:
  0-6 quiet bed | 6-16 tension, sparse beat, irritation at 11 and 13.5 | 16-24 crowded, hard stop 23.5 |
  23.5-26 near silence | 26 THE DROP | 26-38 groove | 38-62 focused, lifts 44/50/56, pay-off 58 | 62-78 new layer, lift 70 |
  78-84 tight | 84-92 playful | 92-100 fullest | 100-106 punchy, accents 100.5/102.5/104.5 | 106 warm chord |
  112-116 bed (= opening)
"""
import sys, os, json, argparse
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, lfilter, fftconvolve

SR = 48000
DUR = 116.0
N = int(DUR * SR)
BPM = 120.0
BEAT = 60.0 / BPM
BAR = 4 * BEAT
db = lambda x: 10 ** (np.asarray(x, dtype=float) / 20)
T = lambda s: int(round(s * SR))

ap = argparse.ArgumentParser(); ap.add_argument('work'); ap.add_argument('out'); ap.add_argument('--seed', type=int, default=116)
ARGS = ap.parse_args()
RNG = np.random.default_rng(ARGS.seed)

# ------------------------------------------------------------------ source access
OFFS = {'h1': -0.005, 'h5': 0.002}          # seconds the track's beat grid sits after 0 (measured, see analysis)

class Track:
    def __init__(self, name):
        self.name = name; self.off = OFFS[name]; self.s = {}
        for st in ('drums', 'bass', 'other', 'vocals'):
            x, sr = sf.read(os.path.join(ARGS.work, name, st + '.wav'), dtype='float32', always_2d=True); assert sr == SR
            self.s[st] = x
    def grab(self, st, src_t, dur):
        """dur seconds of stem `st` starting at source time src_t (source grid time), grid-corrected; zero padded"""
        a = T(src_t + self.off); n = T(dur); x = self.s[st]
        out = np.zeros((n, 2), np.float32); lo = max(a, 0); hi = min(a + n, len(x))
        if hi > lo: out[lo - a: hi - a] = x[lo:hi]
        return out

def lp(x, f, order=4): return sosfilt(butter(order, f, 'lp', fs=SR, output='sos'), x, axis=0)
def hp(x, f, order=4): return sosfilt(butter(order, f, 'hp', fs=SR, output='sos'), x, axis=0)
def bp(x, lo, hi, order=3): return sosfilt(butter(order, [lo, hi], 'bp', fs=SR, output='sos'), x, axis=0)
def split3(x, f1=170.0, f2=3500.0):
    lo = sosfiltfilt(butter(4, f1, 'lp', fs=SR, output='sos'), x, axis=0)
    hi = sosfiltfilt(butter(4, f2, 'hp', fs=SR, output='sos'), x, axis=0)
    return lo, x - lo - hi, hi

def curve(pts, db_domain=True):
    """piecewise-linear per-sample curve over the whole timeline; pts = [(t, value)], value in dB (-> gain) if db_domain"""
    t = np.arange(N) / SR
    v = np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
    return db(v) if db_domain else v

def put(bus, x, t0, gain=1.0, fin=0.002, fout=0.002):
    """add x (n,) or (n,2) into bus (N,2) at time t0, wrapping around the end (circular timeline)"""
    x = np.asarray(x, dtype=np.float64)
    if x.ndim == 1: x = np.stack([x, x], 1)
    x = x * gain
    n = len(x)
    if fin: k = min(T(fin), n); x[:k] *= np.linspace(0, 1, k)[:, None]
    if fout: k = min(T(fout), n); x[n - k:] *= np.linspace(1, 0, k)[:, None]
    a = T(t0) % N
    k = min(n, N - a); bus[a:a + k] += x[:k]
    if k < n: bus[:n - k] += x[k:]

def tv_filter(x, fc, kind='lp', q=0.707, B=128):
    """time-varying RBJ biquad; fc per-sample array; block-wise coefficients with continuous state"""
    y = np.zeros_like(x); z = np.zeros((2, x.shape[1]) if x.ndim == 2 else 2)
    for i in range(0, len(x), B):
        f = float(np.clip(fc[i], 20, SR * 0.45)); w = 2 * np.pi * f / SR; c, s = np.cos(w), np.sin(w); al = s / (2 * q)
        if kind == 'lp': b = np.array([(1 - c) / 2, 1 - c, (1 - c) / 2])
        else: b = np.array([(1 + c) / 2, -(1 + c), (1 + c) / 2])
        a = np.array([1 + al, -2 * c, 1 - al]); b = b / a[0]; a = a / a[0]
        y[i:i + B], z = lfilter(b, a, x[i:i + B], axis=0, zi=z)
    return y

# ------------------------------------------------------------------ synthesis voices (all A major)
def nf(m): return 440.0 * 2 ** ((m - 69) / 12)
NOTE = {'A': 9, 'Bb': 10, 'B': 11, 'C#': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F#': 6, 'G#': 8}
def hz(name, octave): return nf(12 * (octave + 1) + NOTE[name])
def tax(d): return np.arange(int(round(d * SR))) / SR
def ring(t, f, tau, att=0.0006): return np.sin(2 * np.pi * f * t) * np.exp(-t / tau) * (1 - np.exp(-t / att))

def marimba(f, d=0.9, tau=0.28, bright=1.0, detune=0.0):
    t = tax(d); f = f * 2 ** (detune / 1200)
    x = ring(t, f, tau) + 0.45 * bright * ring(t, f * 4.0, tau * 0.18) + 0.12 * bright * ring(t, f * 9.9, tau * 0.06)
    x += 0.5 * ring(t, f * 0.5, tau * 0.6, 0.002) * 0.4
    x += lp(RNG.standard_normal(len(t)) * np.exp(-t / 0.004), 4500, 2) * 0.05 * bright
    return x
def pluck(f, d=0.7, tau=0.14, bright=1.0):
    t = tax(d)
    x = np.sin(2 * np.pi * f * t + 1.5 * np.exp(-t / 0.02) * np.sin(2 * np.pi * f * 2 * t)) * np.exp(-t / tau) * (1 - np.exp(-t / 0.0007))
    return x + 0.25 * bright * ring(t, f * 3, tau * 0.4)
def bell(f, d=2.2, tau=1.1):
    t = tax(d); x = np.zeros(len(t))
    for m, a, k in [(1.0, 1.0, 1.0), (2.76, 0.42, 0.5), (5.4, 0.2, 0.3), (8.93, 0.09, 0.2), (0.5, 0.25, 1.4)]:
        x += a * ring(t, f * m, tau * k, 0.0008)
    return x
def saw_stack(f, d, detunes=(-14, -5, 0, 6, 13), cutoff=2600, hpf=60, rng=None, drift=0.0):
    t = tax(d); x = np.zeros(len(t))
    for i, c in enumerate(detunes):
        ph0 = (rng or RNG).random()
        ff = f * 2 ** (c / 1200)
        ph = ff * t + ph0
        x += 2 * (ph - np.floor(ph + 0.5)) * 0.5          # naive saw, low-passed afterwards
        x += np.sin(2 * np.pi * (ff * 0.5 * t + ph0)) * 0.25
    x /= len(detunes)
    return hp(lp(x, cutoff, 2), hpf, 2)
def chord_pad(freqs, d, att, cutoff, rng=None, rel=0.0):
    x = np.zeros(int(round(d * SR)))
    for f in freqs: x += saw_stack(f, d, cutoff=cutoff, rng=rng)
    n = len(x); e = np.ones(n)
    a = T(att); e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if rel: r = T(rel); e[n - r:] = np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return x * e / np.sqrt(len(freqs))

def stereo_pad(freqs, d, att, cutoff, rel=0.0, seed=1):
    r = np.random.default_rng(seed)
    L = chord_pad(freqs, d, att, cutoff, r, rel); R = chord_pad(freqs, d, att, cutoff, r, rel)
    return np.stack([L, R], 1)

def noise_burst(d, tau, lo=None, hi=None, rng=None):
    x = (rng or RNG).standard_normal(int(round(d * SR))); t = tax(d)
    if lo and hi: x = bp(x, lo, hi, 3)
    elif lo: x = hp(x, lo, 3)
    elif hi: x = lp(x, hi, 3)
    return x * np.exp(-t / tau)
def crash(d=3.2, tau=0.9, seed=3):
    r = np.random.default_rng(seed); t = tax(d); n = len(t)
    x = np.zeros(n)
    for f in r.uniform(2800, 11000, 60): x += np.sin(2 * np.pi * f * t + r.random() * 6.28) * r.uniform(0.3, 1.0) * np.exp(-t / (tau * r.uniform(0.5, 1.4)))
    x *= 0.05
    x += hp(r.standard_normal(n), 3500, 2) * np.exp(-t / (tau * 0.8)) * 0.8 + bp(r.standard_normal(n), 800, 3500, 2) * np.exp(-t / (tau * 0.35)) * 0.4
    x *= (1 - np.exp(-t / 0.0008))
    return np.stack([x, np.roll(x, 40) * 0.9 + 0.1 * x], 1) * 0.35
def reverse_swell(d, lo=1500, hi=12000, seed=5, curve_pow=2.2):
    r = np.random.default_rng(seed); n = int(round(d * SR)); t = np.arange(n) / n
    x = r.standard_normal(n)
    fc = lo * (hi / lo) ** t
    y = tv_filter(x, fc, 'lp', 0.9, 256)
    y = tv_filter(y, np.full(n, 400.0), 'hp', 0.7, 512)
    return y * t ** curve_pow
def sub_boom(d=2.0, f0=110.0, f1=55.0, tau=0.9):
    t = tax(d); f = f1 + (f0 - f1) * np.exp(-t / 0.05)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau) * (1 - np.exp(-t / 0.002))
def soft_kick(d=0.45, f1=48.0, f0=110.0, tau=0.11):
    t = tax(d); f = f1 + (f0 - f1) * np.exp(-t / 0.028)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau) * (1 - np.exp(-t / 0.002))
def snare_hit(d=0.3, seed=0):
    r = np.random.default_rng(seed); t = tax(d)
    return (bp(r.standard_normal(len(t)), 1500, 8000, 2) * np.exp(-t / 0.05) * 0.9 + ring(t, 190, 0.045) * 0.6) * (1 - np.exp(-t / 0.0004))

# circular stereo reverb (FFT convolution, wrap the tail)
def make_ir(tail, seed, lpf=7000, hpf=220, pre=0.012, damp=0.30):
    r = np.random.default_rng(seed); n = int(tail * SR); ir = np.zeros((n, 2))
    for c in range(2):
        z = r.standard_normal(n) * np.exp(-np.arange(n) / (damp * tail * SR))
        z = lp(z, lpf, 2)
        z = hp(z, hpf, 2); z[: int(pre * SR)] = 0; z[int(pre * SR): int((pre + 0.02) * SR)] *= np.linspace(0, 1, int(0.02 * SR))
        ir[:, c] = z
    ir /= np.sqrt((ir ** 2).sum(0, keepdims=True))
    return ir
def circ_reverb(x, ir):
    """circular convolution of x (N,2) with ir (n,2) via wrapping the overlap-add tail"""
    n = len(ir); L = N + n; out = np.zeros((N, 2))
    for c in range(2):
        y = fftconvolve(x[:, c], ir[:, c])
        out[:, c] = y[:N]; out[:n - 1, c] += y[N:]
    return out

def width(x, w):
    m = (x[:, 0] + x[:, 1]) / 2; s = (x[:, 0] - x[:, 1]) / 2
    return np.stack([m + s * w, m - s * w], 1)

# ------------------------------------------------------------------ build
print('loading stems'); H1 = Track('h1'); H5 = Track('h5')
BED = np.zeros((N, 2)); MUS = np.zeros((N, 2)); SYN = np.zeros((N, 2)); SEND = np.zeros((N, 2)); GATEFREE = np.zeros((N, 2))   # added after the 23.5-26 stop gate
tl = np.arange(N) / SR

def bars(t0, t1, step=BAR): return np.arange(t0, t1 - 1e-9, step)

# ---- continuous source layers (assembled as clips of the original stems)
def layer(trk, st, film_t0, film_t1, src_t0, env=None, fin=0.006, fout=0.006):
    """returns an (N,2) array (zeros outside) holding the stem excerpt; env is a (N,) gain curve"""
    buf = np.zeros((N, 2)); x = trk.grab(st, src_t0, film_t1 - film_t0).astype(np.float64)
    put(buf, x, film_t0, 1.0, fin, fout)
    return buf * (env[:, None] if env is not None else 1.0)

# ============ main groove 26 .. 112 from house-05 (cycle-aligned: film f <-> src f+6 (26-74), f+14 (74-98), f+6 (98-112))
SEGS = [(26, 74, 32), (74, 98, 88), (98, 112, 104)]
def h5(st, env=None): 
    buf = np.zeros((N, 2))
    for a, b, s in SEGS: buf += layer(H5, st, a, b, s)
    return buf * (env[:, None] if env is not None else 1.0)

D_all = h5('drums'); B_all = h5('bass'); O_all = h5('other')
# 50-58: the source bars 56-62 are a drum break; keep the full drums of bars 48-54 (same cycle position) for 50-56, source 62-64 (fill) for 56-58
D_all = np.where(((tl >= 50) & (tl < 58))[:, None], 0.0, D_all)
D_all = D_all + layer(H5, 'drums', 50, 56, 48) + layer(H5, 'drums', 56, 58, 62)
D_lo, D_mid, D_hi = split3(D_all)

# ----- per-section automation (dB), written as (t, dB) points
env_drum_lo = curve([(26, 0), (50, 0), (50.01, -2), (58, -2), (58.01, 0), (78, 0), (78.01, -2), (84, -2), (84, 0), (100, 0), (106, 0), (106.01, -90), (200, -90)])
env_drum_mid = curve([(26, 0), (38, 0), (44, -3), (50, -3), (58, 0), (78, 0), (78.01, -5), (84, -5), (84, -3), (92, 0), (106, 0), (106.01, -90), (200, -90)])
env_drum_hi = curve([(26, 0), (38, -2), (50, -2), (58, 1), (78, 1), (78.01, 0), (84, 0), (92, 2), (106, 2), (106.01, -90), (200, -90)])
env_bass = curve([(26, 0), (38, -1.5), (58, -1.5), (58.01, 0), (78, 0), (78.01, -2), (92, 0), (100, 0), (106, 0), (106.01, -90), (200, -90)])
env_harm = curve([(26, 0), (38, -3), (44, -3), (44.01, -1), (50, -1), (50.01, -2), (58, -2), (58.01, 0), (78, 0), (78.01, -90), (83.9, -90), (84, -6), (92, -6), (92.01, 1.5), (100, 1.5), (100.01, -3), (106, -3), (106.01, -90), (200, -90)])
DR = D_lo * env_drum_lo[:, None] + D_mid * env_drum_mid[:, None] + D_hi * env_drum_hi[:, None]
BS = B_all * env_bass[:, None]
HM = O_all * env_harm[:, None]
# 78-84: tight: bass gated to short notes (8th-note gate) -> sidechain-like bounce
gate = np.ones(N)
for t in np.arange(78, 84, BEAT / 2):
    a = T(t); n = T(BEAT / 2)
    k = int(0.16 * SR); gate[a + k: a + n] = db(-14)
    gate[a + k - T(0.01): a + k] = np.linspace(1, db(-14), T(0.01))
sec78 = (tl >= 78) & (tl < 84)
BS = np.where(sec78[:, None], BS * gate[:, None], BS)

MUS += DR + BS + HM
print('main groove placed')

# ============ events helper
def hits(trk_stem_arr, times, win, gain, pre=0.004):
    """gate an (N,2) layer to short windows after each time (keeps individual drum hits, mutes the rest)"""
    m = np.zeros(N)
    for th, g in times:
        a = T(th - pre); n = T(win + pre)
        w = np.ones(n); k = T(pre); w[:k] = np.linspace(0, 1, k); w[-T(0.03):] *= np.linspace(1, 0, T(0.03))
        m[a:a + n] = np.maximum(m[a:a + n], w * g)
    return trk_stem_arr * m[:, None] * gain

def mpat(bus, pattern, t0, t1, root_oct=3, gain=1.0, detune=0.0, bright=1.0, send=None, vel=None):
    """place marimba notes: pattern = [(beat_in_bar, 'A3'...)]"""
    for tb in bars(t0, t1):
        for beat, nm, v in pattern:
            t = tb + beat * BEAT
            if t >= t1: continue
            name, octv = nm[:-1], int(nm[-1])
            x = marimba(hz(name, octv), 0.8, 0.22, bright, detune) * v * (vel(t) if vel else 1.0)
            put(bus, x, t, gain, 0.0005, 0.02)
            if send is not None: put(send, x, t, gain * 0.5, 0.0005, 0.02)

# ============ the bed: 4 s periodic quiet pulse + drone (opening == 112-116)
def make_bed(seed=9):
    r = np.random.default_rng(seed); P = 4.0; n = T(P)
    q = lambda f: round(f * 4) / 4.0                      # integer cycles per 4 s -> seamless period
    tt3 = np.arange(3 * n) / SR
    drone = (np.sin(2 * np.pi * q(55.0) * tt3) * 0.55 + np.sin(2 * np.pi * q(110.0) * tt3 + 0.4) * 0.35 + np.sin(2 * np.pi * q(164.75) * tt3 + 1.1) * 0.22
             + np.sin(2 * np.pi * q(220.0) * tt3 + 2.0) * 0.07)
    drone *= 0.82 + 0.18 * np.cos(2 * np.pi * tt3 / P)               # slow breath
    pad = np.zeros(3 * n)
    for f, a in ((110.0, 0.5), (164.75, 0.5), (220.0, 0.35), (329.5, 0.12)):
        for c in (-0.5, 0.0, 0.75):                                   # detuned partners
            ph = r.random()
            pad += a * np.sin(2 * np.pi * (q(f + c) * tt3 + ph))
    pad = lp(pad, 380 + 0, 2)
    pad *= 0.8 + 0.2 * np.sin(2 * np.pi * tt3 / P + 1.0)
    # soft air: periodic noise (random phases on the 0.25 Hz grid), low-passed, breathing
    fr = np.arange(3 * n // 2 + 1) * SR / (3 * n)
    nz = np.fft.irfft(np.where((fr > 150) & (fr < 1800), np.exp(2j * np.pi * r.random(len(fr))), 0), 3 * n)
    nz *= 0.4 + 0.6 * (0.5 + 0.5 * np.cos(2 * np.pi * tt3 / P + 2.5))
    bed = np.repeat((drone * 0.5 + pad * 0.5 + nz * 0.05)[n:2 * n, None], 2, 1)
    # soft pulse: low thump on every beat (beat 1 strongest), half-wave warm click
    kk = soft_kick(0.5, 46.0, 96.0, 0.10)
    for i in range(8):
        t = i * BEAT; g = (1.0, 0.55, 0.75, 0.55)[i % 4]
        a = T(t); m = len(kk)
        idx = (a + np.arange(m)) % n                                  # circular add
        bed[idx, 0] += kk * g * 0.42; bed[idx, 1] += kk * g * 0.42
    # tiny air tick on the off-beats (brush), very low: keeps the pulse readable on small speakers
    tick = hp(r.standard_normal(T(0.06)), 3500, 2) * np.exp(-tax(0.06) / 0.012)
    tick = lp(tick, 9000, 1)
    for i in range(8):
        a = T(i * BEAT + BEAT / 2); idx = (a + np.arange(len(tick))) % n
        bed[idx, 0] += tick * 0.012 * (1 if i % 2 else 0.7); bed[idx, 1] += tick * 0.012 * (0.8 if i % 2 else 0.6)
    return bed
bed4 = make_bed()
BEDFULL = np.tile(bed4, (int(DUR / 4), 1))
assert len(BEDFULL) == N
bed_env = curve([(0, 0), (6, 0), (16, -3), (23.499, -3), (23.5, -23), (26, -23), (26.001, -90), (105, -90), (106, -90), (108, -18), (112, 0), (116, 0)])
BED += BEDFULL * bed_env[:, None] * db(-22.5)
print('bed ok')

# ============ 6-16: tension, sparse beat, irritation
H1D = np.zeros((N, 2)); H1B = np.zeros((N, 2)); H1O = np.zeros((N, 2))
for a, b, s in [(6, 24, 32)]:                      # film f <-> src f+26 (static A-major wall)
    H1D += layer(H1, 'drums', a, b, s); H1B += layer(H1, 'bass', a, b, s); H1O += layer(H1, 'other', a, b, s)
H1D_lo, H1D_mid, H1D_hi = split3(H1D, 190.0, 5200.0)

# kicks: beats 1&3 from 6, every beat from 10
kt = []
for tb in bars(6, 16):
    kt += [(tb, 0.85), (tb + 2 * BEAT, 0.7)]
    if tb >= 8: kt += [(tb + BEAT, 0.2 + 0.5 * (tb - 8) / 8), (tb + 3 * BEAT, 0.2 + 0.5 * (tb - 8) / 8)]
MUS += hits(H1D_lo, kt, 0.33, db(-12 ), 0.003) * curve([(6, -16), (16, -6)])[:, None]
# sparse hats / rims
ht = [(tb + BEAT * (i + 0.5), 0.5) for tb in bars(8, 16) for i in (0, 1, 2, 3) if (i % 2 == 1 or tb >= 12)]
MUS += hits(H1D_hi, ht, 0.12, 1.0, 0.002) * curve([(8, -26), (16, -17)])[:, None]
rt = [(tb + 3 * BEAT, 0.7) for tb in bars(10, 16)]
MUS += hits(H1D_mid, rt, 0.2, 1.0, 0.003) * curve([(10, -24), (16, -16)])[:, None]
# tension pad: A + Bb cluster, closing in
tp = (stereo_pad([hz('A', 2), hz('A', 3), hz('E', 3)], 10.0, 4.0, 700, 1.0, 21) * db(-30)
      + stereo_pad([hz('Bb', 3)], 10.0, 6.0, 500, 1.0, 22) * db(-38))
tp = tv_filter(np.pad(tp, ((T(6), N - T(6) - len(tp)), (0, 0))), 500 + 1500 * np.clip((tl - 6) / 10, 0, 1), 'lp', 0.8, 256)
SYN += tp * curve([(6, -6), (16, 0), (23.5, 0)])[:, None]
SEND += tp * 0.25
sw = reverse_swell(10.0, 800, 9000, 5, 2.5)
put(SYN, sw, 6.0, db(-33))
# ostinato (a little awkward: -28 cents)
patA = [(0, 'A3', 0.9), (2.5, 'E4', 0.6)]
patB = [(0, 'A3', 0.9), (0.75, 'A3', 0.6), (1.5, 'E4', 0.7), (2.5, 'A3', 0.6), (3.5, 'Eb4', 0.5)]
patC = [(i * 0.5, ('A3', 'E4')[i % 2], 0.65 + 0.2 * (i == 0)) for i in range(8)] + [(3.5, 'Eb4', 0.4)]
mpat(SYN, patA, 6, 10, gain=db(-24), detune=-28, send=SEND)
mpat(SYN, patB, 10, 14, gain=db(-21), detune=-28, send=SEND)
mpat(SYN, patC, 14, 16, gain=db(-19), detune=-28, send=SEND)
# irritation at 11 and 13.5: two falling "bwop" notes + a gap in the beat
for ti in (11.0, 13.5):
    for k, (nm, o, dt, g) in enumerate([('Bb', 3, 0.0, 1.0), ('A', 3, 0.19, 0.9)]):
        x = marimba(hz(nm, o), 0.7, 0.2, 0.6, -35) * 1.0
        f = np.linspace(1.0, 0.985, len(x)); x = lp(np.stack([x, x], 1), 1800, 2)
        put(SYN, x, ti + dt, db(-15) * g, 0.0004, 0.05); put(SEND, x, ti + dt, db(-17) * g)
    put(SYN, snare_hit(0.18, 3), ti + 0.19, db(-27))
duck_gap = np.ones(N)
for ti in (11.0, 13.5):
    a = T(ti - 0.01); n = T(0.46); duck_gap[a:a + n] = db(-14); duck_gap[a + n:a + n + T(0.12)] = np.linspace(db(-14), 1, T(0.12))
MUS *= np.where((tl >= 6) & (tl < 16), duck_gap, 1.0)[:, None]

# ============ 16-24: crowded, denser each bar
on = lambda t0, d, t_end=23.5: curve([(0, -90), (t0 - 0.001, -90), (t0, d), (t_end, d + 6), (t_end + 0.001, -90)])
# film 16-23.5 <-> H1 source 40-47.5 s (static A-major wall)
H1D2 = np.zeros((N, 2)); H1B2 = np.zeros((N, 2)); H1O2 = np.zeros((N, 2))
H1D2 += layer(H1, 'drums', 16, 23.5, 40); H1B2 += layer(H1, 'bass', 16, 23.5, 40); H1O2 += layer(H1, 'other', 16, 23.5, 40)
d_lo, d_mid, d_hi = split3(H1D2, 190.0, 5200.0)
MUS += d_lo * on(16, -13)[:, None] + d_hi * on(16, -19)[:, None]
MUS += d_mid * on(18, -17)[:, None]
dark = tv_filter(H1O2, 600 + 3500 * np.clip((tl - 16) / 7.5, 0, 1), 'lp', 0.9, 256)
MUS += dark * on(18, -14)[:, None]
MUS += H1B2 * on(20, -14)[:, None]
# H5 groove stacked over it (a second, different groove: deliberately too much)
H5D2 = layer(H5, 'drums', 21, 23.5, 36); H5O2 = layer(H5, 'other', 21, 23.5, 36)
MUS += H5D2 * on(21, -14)[:, None] + hp(H5O2, 300) * on(22, -15)[:, None]
# ostinato denser every bar + detuned sour pad + snare roll + riser
p16 = lambda n_: [(i * 0.25, ('A3', 'E4', 'A4', 'C#4')[i % 4], 0.6 + 0.3 * ((i % 4) == 0)) for i in range(n_)]
mpat(SYN, [(i * 0.5, ('A3', 'E4')[i % 2], 0.7) for i in range(8)], 16, 18, gain=db(-19), send=SEND)
mpat(SYN, [(i * 0.5 + (0.25 if i % 2 else 0), ('A3', 'E4', 'C#4', 'A4')[i % 4], 0.7) for i in range(8)], 18, 20, gain=db(-18), send=SEND)
mpat(SYN, p16(16), 20, 22, gain=db(-17), send=SEND)
mpat(SYN, p16(16) + [(i * 0.25 + 0.125, 'E5', 0.35) for i in range(16)], 22, 23.5, gain=db(-15), send=SEND)
sour = stereo_pad([hz('A', 3) * 2 ** (35 / 1200), hz('E', 4) * 2 ** (-30 / 1200), hz('Bb', 4)], 7.5, 3.0, 1800, 0.0, 31)
put(SYN, sour, 16, db(-26)); put(SEND, sour, 16, db(-30))
sweep = reverse_swell(7.5, 600, 14000, 8, 3.0); put(SYN, sweep, 16.0, db(-27))
# snare roll in the last bar (8ths -> 16ths -> 32nds)
st = []; t = 22.0
while t < 23.5:
    prog = (t - 22.0) / 1.5; step = BEAT * (0.5 if prog < 0.34 else 0.25 if prog < 0.7 else 0.125)
    st.append(t); t += step
for t_ in st:
    prog = (t_ - 22.0) / 1.5
    put(SYN, snare_hit(0.22, int(t_ * 100)), t_, db(-22 + 9 * prog), 0.0003, 0.03)

# ============ the drop at 26.0
put(SYN, sub_boom(2.6, 120, 55, 1.1), 26.0, db(-8), 0.001, 0.2)
cr = crash(3.6, 1.0, 3); put(SYN, cr, 26.0, db(-14), 0.0005, 0.6); put(SEND, cr, 26.0, db(-18))
CH_ADD9 = [hz('A', 2), hz('E', 3), hz('A', 3), hz('C#', 4), hz('E', 4), hz('B', 4)]
def chord(t, d, att, cut, g, rel, seed, send=0.45):
    p = stereo_pad(CH_ADD9, d, att, cut, rel, seed); put(SYN, p, t, g, 0.0, 0.0); put(SEND, p, t, g * send)
chord(26.0, 5.0, 0.012, 3600, db(-19), 1.6, 41)
for k, (nm, o) in enumerate([('A', 5), ('C#', 6), ('E', 6), ('A', 6)]):
    x = bell(hz(nm, o)); put(SYN, x, 26.5 + k * 0.25, db(-30 + k * 0.5), 0.0006, 0.5); put(SEND, x, 26.5 + k * 0.25, db(-28))
rs = reverse_swell(1.2, 2000, 13000, 11, 2.0); put(GATEFREE, rs, 24.8, db(-37))

# ============ lifts (44, 50, 56, 70) and the pay-off at 58
def lift(t, swell_db=-30, flourish=('A', 'C#', 'E'), g=-27, octv=6, crash_db=None, d_sw=1.0, seed=0):
    put(SYN, reverse_swell(d_sw, 1200, 13000, seed or int(t), 2.2), t - d_sw, db(swell_db), 0.01, 0.0)
    for k, nm in enumerate(flourish):
        x = bell(hz(nm, octv), 1.8, 0.8); put(SYN, x, t + k * 0.125, db(g - 0.8 * k), 0.0006, 0.4); put(SEND, x, t + k * 0.125, db(g - 3))
    if crash_db is not None:
        c = crash(2.4, 0.55, int(t)); put(SYN, c, t, db(crash_db), 0.0005, 0.5); put(SEND, c, t, db(crash_db - 6))
lift(44.0, -31, ('A', 'C#', 'E'), -28, 6, None, 1.0)
lift(50.0, -30, ('E', 'A', 'C#', 'E'), -26, 6, -24, 1.5)
# 56: riser + snare roll into 58
put(SYN, reverse_swell(2.0, 500, 14000, 56, 2.0), 56.0, db(-25), 0.01, 0.0)
t = 56.0
while t < 58.0:
    prog = (t - 56) / 2.0; step = BEAT * (0.5 if prog < 0.5 else 0.25 if prog < 0.85 else 0.125)
    put(SYN, snare_hit(0.2, int(t * 50)), t, db(-26 + 8 * prog), 0.0003, 0.03); t += step
# 58 pay-off: crash + boom + chord + bells
put(SYN, sub_boom(2.2, 115, 55, 1.0), 58.0, db(-9), 0.001, 0.2)
c = crash(3.4, 0.95, 58); put(SYN, c, 58.0, db(-15), 0.0005, 0.5); put(SEND, c, 58.0, db(-19))
chord(58.0, 4.0, 0.010, 3400, db(-21), 1.2, 58)
for k, nm in enumerate(['A', 'C#', 'E', 'A', 'C#', 'E']):
    x = bell(hz(nm, 5 if k < 3 else 6), 1.6, 0.7); put(SYN, x, 58.0 + k * 0.125, db(-29), 0.0006, 0.3); put(SEND, x, 58.0 + k * 0.125, db(-31))
# 62: new layer, plucked 16th arpeggio (A major pentatonic over the cycle), dry-ish with a bit of send
def arp_bar(t, kind, g, steps=16, sendg=-6):
    notes = {'A': ['A4', 'C#5', 'E5', 'C#5'], 'D': ['A4', 'D5', 'F#5', 'D5'], 'F#': ['C#5', 'F#5', 'A5', 'F#5']}[kind]
    for i in range(steps):
        nm = notes[i % 4]; v = 1.0 if i % 4 == 0 else 0.55 if i % 2 == 0 else 0.4
        x = pluck(hz(nm[:-1], int(nm[-1])), 0.35, 0.09 + 0.02 * (i % 4 == 0)) * v
        tt_ = t + i * BEAT / 4; put(SYN, x, tt_, g, 0.0004, 0.04); put(SEND, x, tt_, g * db(sendg))
def chord_kind(t):   # cycle position of film time t (A at 26 + 8k, 32 + 8k; D at 28 + 8k; F# at 30 + 8k)
    return ['A', 'D', 'F#', 'A'][int(((t - 26) % 8) // 2)]
for tb in bars(62, 78): arp_bar(tb, chord_kind(tb), db(-27 + (tb >= 70) * 2))
lift(70.0, -30, ('E', 'A', 'C#', 'E'), -26, 6, -25, 1.0)
# 78-84: tight: short staccato marimba on the off beats
mpat(SYN, [(0.5, 'A4', 0.7), (1.5, 'E5', 0.6), (2.5, 'A4', 0.7), (3.5, 'C#5', 0.6)], 78, 84, gain=db(-22), bright=1.2)
# 84-92: playful: bouncy marimba riff + vocal chops
riffA = [(0, 'A4', 1), (0.5, 'C#5', 0.7), (1.25, 'E5', 0.8), (2, 'A4', 0.8), (2.75, 'B4', 0.7), (3.5, 'E5', 0.8)]
riffB = [(0, 'F#4', 1), (0.5, 'A4', 0.7), (1.25, 'C#5', 0.8), (2, 'F#5', 0.8), (3, 'E5', 0.7), (3.5, 'C#5', 0.8)]
for i, tb in enumerate(bars(84, 92)):
    r_ = riffA if i % 2 == 0 else riffB
    mpat(SYN, r_, tb, tb + BAR, gain=db(-17), send=SEND, bright=1.1)
VOC = layer(H5, 'vocals', 84, 88, 84) * db(11)
MUS += VOC * curve([(84, 0), (88, 0)])[:, None]; SEND += VOC * 0.3
for tb in bars(84, 92):
    for i in (1, 3):
        put(SYN, snare_hit(0.12, int(tb * 10 + i)), tb + i * BEAT, db(-30), 0.0003, 0.02)
# ============ 92-100: fullest, widest
H1O3 = layer(H1, 'other', 92, 100, 40); H1O3 = lp(H1O3, 7000, 2)
MUS += width(H1O3, 1.6) * db(-11)
HMw = width(HM * (tl >= 92)[:, None] * (tl < 100)[:, None], 1.45) - HM * (tl >= 92)[:, None] * (tl < 100)[:, None]
MUS += HMw
for tb in bars(92, 100, 8.0):
    p = stereo_pad(CH_ADD9, 8.0, 0.4, 4200, 0.5, int(tb)); put(SYN, p, tb, db(-20)); put(SEND, p, tb, db(-23))
    c = crash(3.0, 0.8, int(tb)); put(SYN, c, tb, db(-20), 0.0005, 0.5); put(SEND, c, tb, db(-24))
pent = ['A5', 'B5', 'C#6', 'E6', 'F#6', 'A6']
for tb in bars(92, 100):
    for i in range(8):
        nm = pent[(i * 3 + int(tb / 2) * 2) % 6]; x = bell(hz(nm[:-1], int(nm[-1])), 1.2, 0.35)
        put(SYN, x, tb + i * BEAT / 2, db(-33 + (i % 2) * 1.5), 0.0005, 0.2); put(SEND, x, tb + i * BEAT / 2, db(-32))
# ============ 100-106: punchy + three accents
pump = np.ones(N)
for t in np.arange(100, 106, BEAT):
    a = T(t); n = T(BEAT); pump[a:a + n] = 1 - 0.5 * np.exp(-np.arange(n) / (0.11 * SR))
sec = ((tl >= 100) & (tl < 106))[:, None]
MUS = np.where(sec, MUS - HM * (1 - pump[:, None]) - BS * (1 - pump[:, None]) * 0.6, MUS)
def stab(t, freqs, g, kick_db=-8, crash_db=None, seed=0):
    p = np.zeros(T(0.5))
    for f in freqs: p += pluck(f, 0.5, 0.11, 1.4)[:len(p)] + 0.3 * pluck(f * 2, 0.5, 0.06)[:len(p)]
    p = np.stack([p, p], 1) / np.sqrt(len(freqs)); p = width(p, 1.0)
    put(SYN, p, t, g, 0.0004, 0.12); put(SEND, p, t, g * 0.5)
    put(SYN, soft_kick(0.4, 50, 120, 0.10), t, db(kick_db), 0.0004, 0.05)
    if crash_db is not None:
        c = crash(2.0, 0.5, seed); put(SYN, c, t, db(crash_db), 0.0005, 0.4); put(SEND, c, t, db(crash_db - 5))
stab(100.5, [hz('A', 3), hz('E', 4), hz('A', 4), hz('C#', 5), hz('E', 5)], db(-18), -10, None, 1)
stab(102.5, [hz('D', 3), hz('A', 3), hz('E', 4), hz('F#', 4), hz('A', 4)], db(-16), -8, -28, 2)
stab(104.5, [hz('E', 3), hz('B', 3), hz('E', 4), hz('G#', 4), hz('B', 4)], db(-16), -8, -24, 3)
# ============ 106: big warm chord, decay, then the bed returns
put(SYN, sub_boom(4.0, 120, 55, 1.6), 106.0, db(-8), 0.001, 0.5)
put(SYN, soft_kick(0.5, 46, 110, 0.14), 106.0, db(-5), 0.0005, 0.05)
c = crash(4.2, 1.3, 106); put(SYN, c, 106.0, db(-17), 0.0005, 1.0); put(SEND, c, 106.0, db(-20))
CH_BIG = [hz('A', 1), hz('A', 2), hz('E', 3), hz('A', 3), hz('C#', 4), hz('E', 4), hz('B', 4), hz('C#', 5)]
p = stereo_pad(CH_BIG, 6.0, 0.03, 3000, 3.2, 106); put(SYN, p, 106.0, db(-19), 0.0, 0.0); put(SEND, p, 106.0, db(-19))
for k, nm in enumerate(['A', 'C#', 'E', 'A', 'B', 'C#', 'E', 'A']):
    x = bell(hz(nm, 5 if k < 4 else 6), 2.5, 1.0); put(SYN, x, 106.0 + 0.25 * k + 0.25, db(-31 - 0.6 * k), 0.0006, 0.6); put(SEND, x, 106.0 + 0.25 * k + 0.25, db(-29))
tail_h = layer(H5, 'other', 106, 112, 118, None)
tail_h = tv_filter(tail_h, 3200 * np.exp(-np.clip(tl - 106, 0, None) / 1.2) + 260, 'lp', 0.8, 256)
MUS += tail_h * curve([(106, -12), (109, -26), (111.5, -60)])[:, None] * (tl >= 106)[:, None] * (tl < 112)[:, None]

# ============ reverb, stop gate, master
print('reverb...')
IR_HALL = make_ir(3.4, 7, 8500, 200, 0.014, 0.30)
WET = circ_reverb(SEND, IR_HALL)
SRC = MUS + SYN + WET * db(-2)
stop = np.ones(N); a, b = T(23.5), T(26.0)
stop[a:b] = 0.0; stop[a - T(0.0025):a] = np.linspace(1, 0, T(0.0025))
SRC = SRC * stop[:, None]
BED = BED + circ_reverb(BED, make_ir(1.4, 11, 5000, 150, 0.006, 0.30)) * db(-7)     # a little close room for the pulse (circular, so it wraps like everything else)
TOTAL = SRC + BED + GATEFREE

def circ_limit(x, ceil_db, look=0.004, rel=0.12):
    P = 2 * SR
    y = np.concatenate([x[-P:], x, x[:P]])
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    from scipy.signal import resample_poly
    c = db(ceil_db); os_ = 4
    pk = np.abs(resample_poly(y, os_, 1, axis=0)).max(1); pk = pk[: len(y) * os_].reshape(-1, os_).max(1)
    need = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    L = int(look * SR); g = minimum_filter1d(need, 2 * L + 1); g = uniform_filter1d(g, L + 1, origin=-(L // 2)); g = np.minimum(g, need)
    a_ = np.exp(-1.0 / (rel * SR)); d0 = 1 - g; d = np.empty_like(d0); prev = 0.0; C = SR
    for i in range(0, len(d0), C):          # chunked so exp() stays finite
        seg = d0[i:i + C].copy(); seg[0] = max(seg[0], prev * a_)
        ramp = a_ ** -np.arange(len(seg)); d[i:i + C] = np.maximum.accumulate(seg * ramp) / ramp; prev = d[i + len(seg) - 1]
    out = np.minimum(1 - d, g)
    return (y * out[:, None])[P:-P]

# DC / sub-sonic cleanup, circular: filter three laps and keep the middle one
_t3 = np.concatenate([TOTAL, TOTAL, TOTAL]); TOTAL = sosfiltfilt(butter(2, 18, 'hp', fs=SR, output='sos'), _t3, axis=0)[N:2 * N]; del _t3
peak = np.abs(TOTAL).max(); print('pre-limit peak dBFS', 20 * np.log10(peak), 'at', np.argmax(np.abs(TOTAL).max(1)) / SR)
np.save(ARGS.out + '.pre.npy', TOTAL.astype(np.float32))
TOTAL = circ_limit(TOTAL, -1.5)
sf.write(ARGS.out, TOTAL.astype(np.float32), SR, subtype='FLOAT')
print('wrote', ARGS.out)
