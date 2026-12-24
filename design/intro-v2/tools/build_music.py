#!/usr/bin/env python3
"""Build the 332.000 s, 48 kHz, 120.000 BPM looping music bed (A major) for film v2.

    build_music.py WORKDIR OUT.wav [--seed N]

WORKDIR holds the CC0 sources and the stems derived from them (see assets/audio/credits.json):
    WORKDIR/h1/{drums,bass,other,vocals}.wav   Kainotomic "Quiet Monsoon" (house-01), 120.00 BPM, htdemucs stems (48 kHz)
    WORKDIR/h5/{drums,bass,other,vocals}.wav   Kainotomic "Wandering Station" (house-05), 122.00 -> 120.000 BPM (rubberband), htdemucs stems
Everything is rendered on a circular 332 s timeline: reverb is a circular (FFT) convolution and all filters run
with wrapped state, so the end (326-332 s) flows into the start (0-10 s) sample-continuously.

h5 is an 8 s chord cycle (A | D | F# | A, 2 s each).  Every block of h5 used here is cycle-aligned with the film
(src = film + 6 mod 8 s), so synthesised chords/arps follow chord_kind(film t) everywhere.

Picture map (film seconds), see ../KICH-BAN.md, ../ref/SPEC.md and ../ref/cues/*.md:
  0-10 quiet curious bed | 10-30 light building groove (page finished 18.6, click-through 21-28) | 30-50 thinned, awkward, hard stop 49.7 |
  49.7-54 near silence | 54 THE DROP | 54-60 bright | 60-70 wide, warm; merge 64, window opens 68 | 70-82 light groove | 82-100 focused,
  lifts 88/92/96 | c2 100-140 groove, small lift at every visit (102.2 110.4 119.8 125.7 128.8 133.9), pay-off 132, full wave 132-138,
  near-empty bar 138-140 | t1 140-160 curious three-part motif (accents 143, 148, 153) | t2 160-204 constructive, mechanical-playful: swaps
  166.5/172, accents every 3.7 s 178.5-193.3, gallery 197-203 | t3 204-228 scanning pulse, tension 206-214, fixes 214-223, pay-off 223.5 |
  c3 228-234 lift | c4 234-258 dry, pay-off 248.5 | c5 258-280 tight, percussive, pay-off 275 | c6 280-302 playful, emoji fall 288-291,
  pay-off 293, near-empty bar 301-302 | d2 302-316 punchy, accents 302.05/304.2/308.2/312.2 | near-empty 314-316.5, bead rings 316.5 |
  warm chord 317.0 | 326-332 bed (= opening)
"""
import sys, os, json, argparse
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, lfilter, fftconvolve

SR = 48000
DUR = 332.0
N = int(DUR * SR)
BPM = 120.0
BEAT = 60.0 / BPM
BAR = 4 * BEAT
db = lambda x: 10 ** (np.asarray(x, dtype=float) / 20)
T = lambda s: int(round(s * SR))

ap = argparse.ArgumentParser(); ap.add_argument('work'); ap.add_argument('out'); ap.add_argument('--seed', type=int, default=272)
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
from scipy.ndimage import uniform_filter1d
print('loading stems'); H1 = Track('h1'); H5 = Track('h5')
MUS = np.zeros((N, 2)); SYN = np.zeros((N, 2)); SEND = np.zeros((N, 2)); GATEFREE = np.zeros((N, 2))   # GATEFREE: added after the 45.7-50 stop gate
tl = np.arange(N) / SR
def bars(t0, t1, step=BAR): return np.arange(t0, t1 - 1e-9, step)

def smap(trk, st, blocks, fin=0.006, fout=0.006):
    """stem excerpts placed on the film timeline: blocks = [(film_a, film_b, src_a)]"""
    buf = np.zeros((N, 2))
    for a, b, s in blocks: put(buf, trk.grab(st, s, b - a).astype(np.float64), a, 1.0, fin, fout)
    return buf

def envs(rows, k):
    """gain curve from table rows (a, b, v0, v1, ...); column k holds a dB value, (d0, d1) ramp, or None (silent)"""
    g = np.zeros(N)
    for r in rows:
        v = r[2 + k]
        if v is None: continue
        d0, d1 = v if isinstance(v, tuple) else (v, v)
        i0, i1 = T(r[0]), T(r[1])
        g[i0:i1] = db(np.linspace(d0, d1, i1 - i0))
    return uniform_filter1d(g, T(0.010))

# ---- h5 (Wandering Station): cycle-aligned blocks, src = film + 6 (mod 8)
B5 = [(54, 70, 36), (70, 82, 100), (82, 100, 32), (100, 126, 90), (126, 140, 36), (160, 182, 94), (182, 194, 68), (194, 204, 32),
      (223.5, 234, 37.5), (234, 258, 32), (258, 280, 88), (280, 302, 94), (302, 316, 100)]
for a, b, s in B5: assert (s - a - 6) % 8 == 0, (a, s)
D5 = smap(H5, 'drums', B5); BA5 = smap(H5, 'bass', B5); O5 = smap(H5, 'other', B5)
D5l, D5m, D5h = split3(D5); del D5
# ---- h1 (Quiet Monsoon): static pattern, any whole-bar shift
B1 = [(10, 80, 40), (80, 150, 40), (150, 220, 40), (220, 290, 40), (290, 332, 40)]
D1 = smap(H1, 'drums', B1); BA1 = smap(H1, 'bass', B1); O1 = smap(H1, 'other', B1, 0.04, 0.04)
D1l, D1m, D1h = split3(D1, 190.0, 5200.0); del D1

# h5 rows: (a, b, drums lo, mid, hi, bass, other)
R5 = [
 (54, 60, 0, -3, -2, -1, -2), (60, 70, -3, -6, -4, -2, -1),
 (70, 82, None, None, None, -6, -10),
 (82, 88, 0, -5, 0, -1.5, None), (88, 92, 0, -3, 1, -1, -6), (92, 96, 0, -1, 2, 0, -6), (96, 100, 0, 0, 2, 0, 1.5),
 (100, 106, 0, -1, -3, 0, None), (106, 112, 0, -1, -1, 0, -8), (112, 118, 0, 0, 0, 0, -5), (118, 124, 0, 0, 1, 0, -3), (124, 132, 0, 0, 1, 0, -2), (132, 140, 0, 0, 2, 1, 0),
 (172, 178.5, None, -8, -6, None, None), (178.5, 197, -2, -4, -3, -4, (-14, -8)), (197, 204, 0, -1, 0, 0, -3),
 (223.5, 228, 0, 0, 0, 0, -3), (228, 234, 0, 0, 2, 0, (-3, 1.5)),
 (234, 248.5, -2, -2, None, -3, None), (248.5, 258, 0, 0, 0, 0, -2),
 (258, 275, -2, 0, 1, -3, None), (275, 280, 0, 0, 1, 0, -2),
 (280, 293, 0, -1, 0, -1, -4), (293, 302, 0, 0, 1, 0, -1),
 (302, 316, 0, 0, 1, 0, -3),
]
# h1 rows: (a, b, drums lo, mid, hi, bass, other)
R1 = [
 (10, 14, -15, None, None, None, -24), (14, 18.6, -10, None, -22, -17, -22), (18.6, 30, -9, -17, -17, -15, -18),
 (70, 76, -5, -11, -6, None, None), (76, 82, -4, -9, -5, None, None),
 (112, 132, None, -15, None, None, None),
 (160, 166.5, None, None, -22, None, None), (166.5, 172, -15, None, -18, None, None), (172, 178.5, -13, None, -16, None, None), (178.5, 197, None, None, -13, None, None), (197, 204, -12, -16, -11, None, None),
 (204, 214, -14, None, -12, None, None), (214, 223.5, -7, -15, -10, -13, None),
]
DRUMS = (D5l * envs(R5, 0)[:, None] + D5m * envs(R5, 1)[:, None] + D5h * envs(R5, 2)[:, None]
         + D1l * envs(R1, 0)[:, None] + D1m * envs(R1, 1)[:, None] + D1h * envs(R1, 2)[:, None])
BS = BA5 * envs(R5, 3)[:, None] + BA1 * envs(R1, 3)[:, None]
HM = O5 * envs(R5, 4)[:, None]
O1f = tv_filter(O1, 500 + 3000 * np.clip((tl - 10) / 20, 0, 1), 'lp', 0.8, 256)      # light wall opening over 10-26
HM += O1f * envs(R1, 4)[:, None]
del D5l, D5m, D5h, BA5, O5, BA1

def gate_bus(bus, a, b, open_=0.16, floor=-14.0, step=BEAT / 2):
    g = np.ones(N)
    for t in np.arange(a, b, step):
        i = T(t); n = T(step); k = T(open_)
        g[i + k:i + n] = db(floor); g[i + k - T(0.01):i + k] = np.linspace(1, db(floor), T(0.01))
    sel = ((tl >= a) & (tl < b))[:, None]
    return np.where(sel, bus * g[:, None], bus)
BS = gate_bus(BS, 82, 88)                       # tight, bouncing
BS = gate_bus(BS, 258, 280, 0.14, -16.0)        # percussive staccato
BS = gate_bus(BS, 214, 223.5, 0.10, -18.0, BEAT / 4)   # scanning: 16th staccato bass
# drum mutes: bar-long breaks (tom fills are synthesised below)
for a, b in ((115.0, 116.0), (131.0, 132.0), (203.0, 204.0)):
    m = np.ones(N); m[T(a):T(b)] = 0; m[T(a) - T(0.005):T(a)] = np.linspace(1, 0, T(0.005)); DRUMS *= m[:, None]
MUS += DRUMS; del DRUMS

# ============ events helpers
def hits(arr, times, win, gain, pre=0.004):
    m = np.zeros(N)
    for th, g in times:
        a = T(th - pre); n = T(win + pre)
        w = np.ones(n); k = T(pre); w[:k] = np.linspace(0, 1, k); w[-T(0.03):] *= np.linspace(1, 0, T(0.03))
        m[a:a + n] = np.maximum(m[a:a + n], w * g)
    return arr * m[:, None] * gain

def mpat(bus, pattern, t0, t1, gain=1.0, detune=0.0, bright=1.0, send=None, tau=0.22, d=0.8):
    for tb in bars(t0, t1):
        for beat, nm, v in pattern:
            t = tb + beat * BEAT
            if t >= t1: continue
            x = marimba(hz(nm[:-1], int(nm[-1])), d, tau, bright, detune) * v
            put(bus, x, t, gain, 0.0005, 0.02)
            if send is not None: put(send, x, t, gain * 0.5, 0.0005, 0.02)

def pan_put(bus, x, t, gain, pan, send=None, sendg=0.4):
    """pan -1..1 (equal power); x mono"""
    a = (pan + 1) * np.pi / 4; st = np.stack([x * np.cos(a), x * np.sin(a)], 1)
    put(bus, st, t, gain, 0.0004, 0.03)
    if send is not None: put(send, st, t, gain * sendg, 0.0004, 0.03)

def block(f=900.0, d=0.12, tau=0.03):
    t = tax(d); return (ring(t, f, tau, 0.0003) + 0.5 * ring(t, f * 2.4, tau * 0.5, 0.0003) + 0.25 * lp(RNG.standard_normal(len(t)) * np.exp(-t / 0.004), 6000, 2))
def tom(f0=180.0, d=0.35):
    t = tax(d); f = f0 * (0.6 + 0.4 * np.exp(-t / 0.05)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.11) * (1 - np.exp(-t / 0.001))
def snare_roll(t0, t1, g0, g1, seed=0):
    t = t0; n = t1 - t0
    while t < t1 - 1e-6:
        prog = (t - t0) / n; step = BEAT * (0.5 if prog < 0.4 else 0.25 if prog < 0.8 else 0.125)
        put(SYN, snare_hit(0.2, int(t * 50) + seed), t, db(g0 + (g1 - g0) * prog), 0.0003, 0.03); t += step
def chord_kind(t): return ['A', 'D', 'F#', 'A'][int(((t - 26) % 8) // 2)]
CH_ADD9 = [hz('A', 2), hz('E', 3), hz('A', 3), hz('C#', 4), hz('E', 4), hz('B', 4)]
CH_BIG = [hz('A', 1), hz('A', 2), hz('E', 3), hz('A', 3), hz('C#', 4), hz('E', 4), hz('B', 4), hz('C#', 5)]
def chord(t, d, att, cut, g, rel, seed, send=0.45, notes=None, dry=False):
    p = stereo_pad(notes or CH_ADD9, d, att, cut, rel, seed); put(SYN, p, t, g, 0.0, 0.0)
    if not dry: put(SEND, p, t, g * send)
def bellrun(t, notes, g, step=0.125, d=1.8, tau=0.8, sendg=-3, octs=None):
    for k, nm in enumerate(notes):
        x = bell(hz(nm[:-1], int(nm[-1])), d, tau); put(SYN, x, t + k * step, db(g - 0.6 * k), 0.0006, 0.4); put(SEND, x, t + k * step, db(g + sendg))
def lift(t, swell_db=-30, flourish=('A6', 'C#6', 'E6'), g=-27, crash_db=None, d_sw=1.0, seed=0):
    put(SYN, reverse_swell(d_sw, 1200, 13000, seed or int(t), 2.2), t - d_sw, db(swell_db), 0.01, 0.0)
    bellrun(t, flourish, g)
    if crash_db is not None:
        c = crash(2.4, 0.55, int(t)); put(SYN, c, t, db(crash_db), 0.0005, 0.5); put(SEND, c, t, db(crash_db - 6))
def payoff(t, boom=-9, crash_db=-15, chord_db=-21, notes=('A5', 'C#5', 'E5', 'A6', 'C#6', 'E6'), seed=0, dry_pre=False):
    put(SYN, sub_boom(2.2, 115, 55, 1.0), t, db(boom), 0.001, 0.2)
    c = crash(3.4, 0.95, seed or int(t)); put(SYN, c, t, db(crash_db), 0.0005, 0.5); put(SEND, c, t, db(crash_db - 4))
    chord(t, 4.0, 0.010, 3400, db(chord_db), 1.2, int(t))
    bellrun(t, list(notes), -29, 0.125, 1.6, 0.7, -2)
def arp_bar(t, kind, g, steps=16, sendg=-6, send=True):
    notes = {'A': ['A4', 'C#5', 'E5', 'C#5'], 'D': ['A4', 'D5', 'F#5', 'D5'], 'F#': ['C#5', 'F#5', 'A5', 'F#5']}[kind]
    for i in range(steps):
        nm = notes[i % 4]; v = 1.0 if i % 4 == 0 else 0.55 if i % 2 == 0 else 0.4
        x = pluck(hz(nm[:-1], int(nm[-1])), 0.35, 0.09 + 0.02 * (i % 4 == 0)) * v
        tt_ = t + i * BEAT / 4; put(SYN, x, tt_, g, 0.0004, 0.04)
        if send: put(SEND, x, tt_, g * db(sendg))
def shaker(t0, t1, g, step=BEAT / 4, seed=1):
    r = np.random.default_rng(seed)
    for i, t in enumerate(np.arange(t0, t1 - 1e-9, step)):
        x = hp(r.standard_normal(T(0.05)), 5500, 2) * np.exp(-tax(0.05) / 0.012)
        put(SYN, x, t, g * (1.0 if i % 4 == 2 else 0.6 if i % 2 == 0 else 0.4), 0.0003, 0.01)
def wide_pad(t, d, g, att=1.0, cut=2800, seed=0, rel=1.5, send=0.4):
    chord(t, d, att, cut, g, rel, seed or int(t), send)

# ============ bed (4 s periodic) -- opening == 326-332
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
BEDFULL = np.tile(bed4, (int(DUR / 4), 1)); assert len(BEDFULL) == N
bed_env = curve([(0, 0), (10, 0), (14, -6), (20, -12), (30, -21), (49.7, -23), (54, -23), (54.01, -90), (138.2, -90), (139.2, -22), (141, -14), (159, -14), (160, -90),
                 (313.5, -90), (314.8, -24), (316.8, -24), (317.2, -90), (318, -90), (322, -18), (326, 0), (332, 0)])
BED = BEDFULL * bed_env[:, None] * db(-22.5)
print('bed ok')

# ============ 0-10 and 326-332: quiet curious bed (identical material at both ends)
CUR = [(2.0, 'E4', 0.7), (3.5, 'A4', 0.6), (5.0, 'F#4', 0.5), (7.0, 'E4', 0.6), (8.5, 'C#5', 0.5)]
for t, nm, v in CUR:
    for off in ((0.0, 326.0) if t < 6.0 else (0.0,)):
        x = marimba(hz(nm[:-1], int(nm[-1])), 1.0, 0.3, 0.7, -10) * v
        put(SYN, x, t + off, db(-30), 0.0005, 0.05); put(SEND, x, t + off, db(-33))
put(SYN, reverse_swell(2.0, 600, 5000, 3, 2.4), 8.0, db(-40), 0.01, 0.0)

# ============ 10-30: light, building groove (h1); page finished 18.6; click-through 21-28
patA = [(0, 'A3', 0.9), (2.5, 'E4', 0.6)]
patB = [(0, 'A3', 0.9), (1.0, 'E4', 0.6), (1.5, 'A4', 0.6), (2.5, 'E4', 0.6), (3.0, 'C#5', 0.5)]
patC = [(i * 0.5, ('A3', 'E4', 'A4', 'C#5')[i % 4], 0.6 + 0.2 * (i == 0)) for i in range(8)]
mpat(SYN, patA, 10, 14, gain=db(-24), send=SEND)
mpat(SYN, patB, 14, 18.5, gain=db(-22), send=SEND)
mpat(SYN, patC, 18.5, 30, gain=db(-20), send=SEND, bright=1.1)
p = stereo_pad([hz('A', 2), hz('E', 3), hz('B', 3), hz('C#', 4)], 20.0, 5.0, 1200, 1.5, 12)
put(SYN, p, 10.0, db(-31)); put(SEND, p, 10.0, db(-34))
put(SYN, reverse_swell(1.6, 800, 11000, 17, 2.4), 17.0, db(-32), 0.01, 0.0)
bellrun(18.6, ['E6', 'A6', 'C#6', 'E6'], -28)
c = crash(2.2, 0.5, 18); put(SYN, c, 18.6, db(-30), 0.0005, 0.4); put(SEND, c, 18.6, db(-34))
for tb in bars(20, 30): arp_bar(tb, chord_kind(tb), db(-33), 8, -4)
for k, t_ in enumerate((21.0, 22.5, 24.0, 25.5, 27.0)):                       # click-through: small glass ticks
    x = bell(hz('E', 7), 0.5, 0.12) * 0.6; put(SYN, x, t_, db(-39), 0.0003, 0.2)

# ============ 30-50: thinned, slightly awkward, sparse; hard stop at 49.7
kt = []
for tb in bars(30, 50):
    if tb in (38.0, 44.0): kt += [(tb + 2 * BEAT, 0.6)]; continue
    kt += [(tb, 0.85), (tb + 2 * BEAT, 0.7)]
    if tb >= 42: kt += [(tb + 3 * BEAT, 0.35)]
MUS += hits(D1l, kt, 0.33, db(-12.5))
ht = [(tb + BEAT * (i + 0.5), 0.5) for tb in bars(34, 50) for i in (0, 1, 2, 3) if (i % 2 == 1 or tb >= 42)]
MUS += hits(D1h, ht, 0.12, db(-18))
rt = [(tb + 3 * BEAT, 0.7) for tb in bars(38, 50, 4.0)] + [(tb + BEAT, 0.5) for tb in bars(42, 50, 4.0)]
MUS += hits(D1m, rt, 0.2, db(-18))
bt = [(tb, 1.0) for tb in bars(38, 50)] + [(tb + 3 * BEAT, 0.6) for tb in bars(46, 50)]
_b1 = smap(H1, 'bass', [(30, 50, 40)]); MUS += hits(_b1, bt, 0.42, db(-15)); del _b1
tp = np.zeros((N, 2))
put(tp, stereo_pad([hz('A', 2), hz('E', 3), hz('B', 3)], 20.0, 5.0, 900, 1.0, 21), 30.0, db(-31), 0.0, 0.0)
put(tp, stereo_pad([hz('Bb', 3)], 12.0, 8.0, 700, 1.0, 22), 37.0, db(-41), 0.0, 0.0)
SYN += tp; SEND += tp * 0.25; del tp
put(SYN, reverse_swell(8.0, 700, 9000, 5, 2.5), 41.7, db(-34))
patB2 = [(0, 'A3', 0.9), (0.75, 'A3', 0.6), (1.5, 'E4', 0.7), (2.5, 'A3', 0.6), (3.5, 'Eb4', 0.5)]
patC2 = [(i * 0.5, ('A3', 'E4')[i % 2], 0.65 + 0.2 * (i == 0)) for i in range(8)] + [(3.5, 'Eb4', 0.4)]
mpat(SYN, patA, 30, 34, gain=db(-24), detune=-28, send=SEND)
mpat(SYN, patB2, 34, 42, gain=db(-22), detune=-28, send=SEND)
mpat(SYN, patC2, 42, 48, gain=db(-20), detune=-28, send=SEND)
mpat(SYN, [(i * 0.25, ('A3', 'E4', 'A4', 'C#5')[i % 4], 0.6 + 0.3 * (i % 4 == 0)) for i in range(16)], 48, 49.7, gain=db(-18), detune=-28, send=SEND)
for ti in (36.0, 43.5):
    for nm, o, dt, g in (('Bb', 3, 0.0, 1.0), ('A', 3, 0.19, 0.9)):
        x = lp(np.repeat(marimba(hz(nm, o), 0.7, 0.2, 0.6, -35)[:, None], 2, 1), 1800, 2)
        put(SYN, x, ti + dt, db(-15) * g, 0.0004, 0.05); put(SEND, x, ti + dt, db(-17) * g)
    put(SYN, snare_hit(0.18, 3), ti + 0.19, db(-27))
duck = np.ones(N)
for ti in (36.0, 43.5):
    a = T(ti - 0.01); n = T(0.46); duck[a:a + n] = db(-14); duck[a + n:a + n + T(0.12)] = np.linspace(db(-14), 1, T(0.12))
MUS *= duck[:, None]
snare_roll(48.2, 49.7, -28, -20, 1)
put(GATEFREE, reverse_swell(1.8, 1500, 13000, 11, 2.0), 52.2, db(-37))      # near silence 49.7-54, then a swell into the drop

# ============ 54 THE DROP, 54-60 bright
put(SYN, sub_boom(2.6, 120, 55, 1.1), 54.0, db(-8), 0.001, 0.2)
cr = crash(3.6, 1.0, 3); put(SYN, cr, 54.0, db(-14), 0.0005, 0.6); put(SEND, cr, 54.0, db(-18))
chord(54.0, 5.0, 0.012, 3600, db(-19), 1.6, 41)
for k, nm in enumerate(['A5', 'C#6', 'E6', 'A6']):
    x = bell(hz(nm[:-1], int(nm[-1]))); put(SYN, x, 54.5 + k * 0.25, db(-30 + k * 0.5), 0.0006, 0.5); put(SEND, x, 54.5 + k * 0.25, db(-28))
for tb in bars(56, 60): arp_bar(tb, chord_kind(tb), db(-29))
lift(58.0, -32, ('E6', 'A6', 'C#6'), -29, None, 1.0)

# ============ 60-70 wide, warm; merge 64; window opens 68
HM += width(smap(H1, 'other', [(60, 70, 40)], 0.1, 0.1) * db(-14), 1.7)
wide_pad(60.0, 8.5, db(-24), 1.5, 2400, 56, 1.5)
mpat(SYN, [(0, 'A4', 0.8), (1.5, 'C#5', 0.6), (2.5, 'E5', 0.6), (3.5, 'C#5', 0.5)], 60, 70, gain=db(-27), send=SEND)
put(SYN, reverse_swell(2.0, 700, 12000, 58, 2.0), 62.0, db(-30), 0.01, 0.0)
put(SYN, sub_boom(2.2, 105, 55, 1.0), 64.0, db(-12), 0.001, 0.2)
c = crash(3.4, 0.95, 60); put(SYN, c, 64.0, db(-19), 0.0005, 0.5); put(SEND, c, 64.0, db(-22))
chord(64.0, 4.0, 0.010, 3000, db(-22), 1.2, 60)
bellrun(64.0, ['A5', 'C#6', 'E6', 'A6', 'C#6', 'E6'], -29, 0.125, 1.6, 0.7, -2)
put(SYN, reverse_swell(1.4, 1500, 14000, 63, 2.0), 66.6, db(-30), 0.01, 0.0)
bellrun(68.0, ['E6', 'A6', 'C#6', 'E6', 'A6'], -28, 0.1)
chord(68.0, 2.5, 0.05, 4200, db(-27), 1.0, 64)

# ============ 70-82 light groove (h1 drums + soft h5 bass), arp
for tb in bars(70, 82): arp_bar(tb, chord_kind(tb), db(-28 + 2 * (tb >= 76)))
mpat(SYN, [(0.5, 'A4', 0.7), (1.5, 'E5', 0.6), (2.5, 'A4', 0.7), (3.5, 'C#5', 0.6)], 76, 82, gain=db(-25), send=SEND)
bellrun(76.0, ['E6', 'A6', 'C#6'], -31)
lift(82.0, -32, ('A6', 'C#6', 'E6'), -29, None, 1.0)

# ============ 82-100 focused; lifts 88 / 92 / 96
mpat(SYN, [(0.5, 'A4', 0.7), (1.5, 'E5', 0.6), (2.5, 'A4', 0.7), (3.5, 'C#5', 0.6)], 82, 88, gain=db(-22), bright=1.2)
lift(88.0, -31, ('A6', 'C#6', 'E6'), -28, None, 1.0)
riffA = [(0, 'A4', 1), (0.5, 'C#5', 0.7), (1.25, 'E5', 0.8), (2, 'A4', 0.8), (2.75, 'B4', 0.7), (3.5, 'E5', 0.8)]
riffB = [(0, 'F#4', 1), (0.5, 'A4', 0.7), (1.25, 'C#5', 0.8), (2, 'F#5', 0.8), (3, 'E5', 0.7), (3.5, 'C#5', 0.8)]
for i, tb in enumerate(bars(88, 100)):
    if tb < 92: mpat(SYN, [(0.5, 'A4', 0.6), (2.5, 'E5', 0.6)], tb, tb + BAR, gain=db(-24), bright=1.1)
    else: mpat(SYN, riffA if i % 2 == 0 else riffB, tb, tb + BAR, gain=db(-18), send=SEND, bright=1.1)
lift(92.0, -29, ('E6', 'A6', 'C#6', 'E6'), -26, -26, 1.2)
for tb in bars(92, 100):
    for i in (1, 3): put(SYN, snare_hit(0.12, int(tb * 10 + i)), tb + i * BEAT, db(-31), 0.0003, 0.02)
lift(96.0, -28, ('E6', 'A6', 'C#6', 'E6', 'A6'), -26, -24, 1.5)
HM += width(smap(H1, 'other', [(96, 100, 40)], 0.1, 0.1), 1.6) * db(-12)
p = stereo_pad(CH_ADD9, 5.0, 0.4, 4200, 0.5, 92); put(SYN, p, 96.0, db(-21)); put(SEND, p, 96.0, db(-24))

# ============ c2 100-140 groove: a small lift at every visit, pay-off 132, full wave 132-140
shaker(104, 138, db(-37))                                                   # 104  shaker
mpat(SYN, [(0.5, 'A4', 0.6), (1.5, 'E5', 0.55), (2.5, 'A4', 0.6), (3.5, 'C#5', 0.55)], 106, 112, gain=db(-27), send=SEND)   # 106
for tb in bars(112, 138): arp_bar(tb, chord_kind(tb), db(-29), 16, -5)      # 112  arp
for t_ in (115.0, 115.5, 115.75):                                           # 115  tom fill
    put(SYN, tom(190 if t_ < 115.7 else 150), t_, db(-14), 0.0004, 0.05)
put(SYN, soft_kick(0.4, 50, 110, 0.1), 116.0, db(-10), 0.0004, 0.05)
HM += width(smap(H1, 'other', [(118, 140, 40)], 0.1, 0.1), 1.5) * db(-14)   # 118  wide pad
wide_pad(118.0, 7.0, db(-26), 1.5, 2600, 114, 1.0)
def visit(t, k):                                                            # a string was fixed: small lift
    kind = chord_kind(t); notes = {'A': ['A5', 'C#6', 'E6'], 'D': ['D6', 'F#6', 'A6'], 'F#': ['F#5', 'A5', 'C#6']}[kind]
    put(SYN, reverse_swell(0.7, 1500, 12000, int(t * 10), 2.0), t - 0.7, db(-37), 0.01, 0.0)
    bellrun(t, notes[k % 3:] + notes[:k % 3], -30, 0.09, 1.2, 0.5, -3)
    c = crash(1.2, 0.3, int(t * 10)); put(SYN, c, t, db(-37), 0.0005, 0.3)
for k, tv in enumerate((102.2, 110.4, 119.8, 125.7, 128.8, 133.9)): visit(tv, k)
put(SYN, reverse_swell(1.6, 600, 13000, 117, 2.2), 130.4, db(-27), 0.01, 0.0)
snare_roll(130.5, 132.0, -30, -23, 2)
payoff(132.0, -9, -15, -21, seed=118)                                        # 132  pay-off, full wave
wide_pad(132.0, 6.0, db(-24), 0.6, 3400, 122, 1.0)
for tb in bars(134, 138):
    for i in range(8):
        nm = ['A5', 'C#6', 'E6', 'F#6', 'A6'][(i * 3 + int(tb)) % 5]
        x = bell(hz(nm[:-1], int(nm[-1])), 1.2, 0.35); put(SYN, x, tb + i * BEAT / 2, db(-33 + (i % 2) * 1.5), 0.0005, 0.2); put(SEND, x, tb + i * BEAT / 2, db(-32))
BREATHS = [(138.0, 140.0), (301.0, 302.0), (314.0, 316.5)]                    # near-empty bars: before t1, before d2, before e1

# ============ t1 140-160 curious three-part motif (accents 143, 148, 153)
x = bell(hz('A', 5), 2.2, 1.0); put(SYN, x, 140.0, db(-32), 0.0006, 0.5); put(SEND, x, 140.0, db(-30))
pc = stereo_pad([hz('A', 2), hz('E', 3), hz('B', 3)], 20.5, 3.0, 800, 1.5, 124); put(SYN, pc, 140.0, db(-33)); put(SEND, pc, 140.0, db(-36))
V1 = [(0, 'A3', 0.9), (1.5, 'E4', 0.6), (2.5, 'A3', 0.55)]
V2 = [(0.5, 'C#5', 0.7), (1.0, 'E5', 0.55), (3.0, 'B4', 0.55)]
V3 = [(2.0, 'A5', 0.6), (3.0, 'F#5', 0.5)]
mpat(SYN, V1, 143, 160, gain=db(-24), send=SEND)
for tb in bars(148.0, 160.0):
    for beat, nm, v in V2:
        t = tb + beat * BEAT
        if t < 160: x = pluck(hz(nm[:-1], int(nm[-1])), 0.5, 0.12) * v; put(SYN, x, t, db(-27), 0.0004, 0.05); put(SEND, x, t, db(-30))
for tb in bars(153.0, 160.0):
    for beat, nm, v in V3:
        t = tb + beat * BEAT
        if t < 160: x = bell(hz(nm[:-1], int(nm[-1])), 1.4, 0.5); put(SYN, x, t, db(-32) * v, 0.0006, 0.4); put(SEND, x, t, db(-30) * v)
for ta, nm, g in ((143.0, 'A4', -27), (148.0, 'C#6', -29), (153.0, 'E6', -29)):
    x = bell(hz(nm[:-1], int(nm[-1])), 1.8, 0.8); put(SYN, x, ta, db(g), 0.0006, 0.4); put(SEND, x, ta, db(g + 2))
    put(SYN, soft_kick(0.4, 50, 100, 0.09), ta, db(-17), 0.0004, 0.05)
put(SYN, reverse_swell(1.5, 800, 12000, 133, 2.2), 158.5, db(-33), 0.01, 0.0)

# ============ t2 160-204 constructive, mechanical-playful: swaps 166.5 / 172, accents every 3.7 s 178.5-193.3, gallery 197-203
MECH = lambda kind: {'A': ['A3', 'E4', 'A4', 'C#5'], 'D': ['D4', 'A4', 'D5', 'F#5'], 'F#': ['F#3', 'C#4', 'F#4', 'A4']}[kind]
for tb in bars(160, 204):
    notes = MECH(chord_kind(tb))
    for i in range(16):
        t = tb + i * BEAT / 4; sx = 1 if t >= 172 else 2
        if t < 172 and i % 2: continue                                          # 8ths until 172, then 16ths
        w = min(1.0, (t - 160) / 37)
        g = -18 + 3 * w - (3 if i % 2 else 0)
        nm = notes[(i // sx) % 4]
        x = marimba(hz(nm[:-1], int(nm[-1])), 0.5, 0.12, 0.9, 0) * (1.0 if i % 4 == 0 else 0.7)
        pan_put(SYN, x, t, db(g), (-0.5 + ((i // sx) % 4) * 0.33) * min(1.0, 0.3 + w), SEND, 0.35)
    if tb >= 166:                                                               # swap 1 (166.5): offbeat block clicks
        for i in range(8):
            t = tb + i * BEAT / 2 + BEAT / 4
            if t >= 166.5: put(SYN, block(1100 if i % 2 else 800), t, db(-27), 0.0003, 0.03)
    if tb >= 178:                                                               # accents phase: low marimba roots on 1 and 3
        for beat in (0, 2):
            t = tb + beat * BEAT
            if t >= 178.5: put(SYN, marimba(hz(notes[0][:-1], int(notes[0][-1]) - 1), 0.6, 0.18, 0.6, 0), t, db(-24), 0.0005, 0.04)
for tb in bars(172, 204): arp_bar(tb, chord_kind(tb), db(-30), 8, -4, True)       # swap 2 (172): plucked counter-line
ACC = [166.5, 172.0, 178.5, 182.2, 185.9, 189.6, 193.3]
for ta in ACC:                                                                   # a finished piece clicks into place
    notes = {'A': ['A5', 'C#6', 'E6'], 'D': ['D6', 'F#6', 'A5'], 'F#': ['F#5', 'A5', 'C#6']}[chord_kind(ta - (ta % 0.5 > 0) * 0.2)]
    w = min(1.0, (ta - 160) / 37)
    bellrun(ta, notes, -28 + 2 * w, 0.0625, 1.4, 0.6, -3)
    put(SYN, block(700, 0.15, 0.04), ta, db(-20), 0.0003, 0.05); put(SYN, soft_kick(0.4, 48, 105, 0.1), ta, db(-13), 0.0004, 0.05)
    x = bell(hz('E', 7), 0.6, 0.15); put(SYN, x, ta + 0.01, db(-37), 0.0003, 0.2)
    if ta >= 178:
        c = crash(1.8, 0.4, int(ta)); put(SYN, c, ta, db(-30 + 3 * (ta >= 185)), 0.0005, 0.4); put(SEND, c, ta, db(-34))
wide_pad(178.0, 19.0, db(-27), 4.0, 2600, 150, 1.5)
HM += width(smap(H1, 'other', [(178, 204, 40)], 0.2, 0.2), 1.7) * envs([(178, 197, (-28, -12)), (197, 204, -12)], 0)[:, None]
put(SYN, reverse_swell(1.2, 800, 14000, 196, 2.0), 195.8, db(-28), 0.01, 0.0)
put(SYN, sub_boom(2.0, 110, 55, 0.9), 197.0, db(-13), 0.001, 0.2)
wide_pad(197.0, 7.0, db(-23), 0.3, 3800, 160, 1.5)
payoff(197.5, -14, -22, -26, notes=('E6', 'A6', 'C#6', 'E6', 'A6', 'C#6', 'E6', 'A6'), seed=179)    # gallery 197.5-203
for k, tg in enumerate((199.5, 201.0, 202.5)):
    bellrun(tg, ['A5', 'C#6', 'E6', 'A6'], -31, 0.1)
put(SYN, reverse_swell(1.0, 800, 14000, 183, 2.0), 203.0, db(-33), 0.01, 0.0)

# ============ t3 204-228 precise scanning pulse; tension 206-214; fixes 214-223; pay-off 223.5
scan = [('A4', 1.0), ('E5', 0.6), ('A5', 0.7), ('E5', 0.6)]
_i = 0; t = 204.0
while t < 223.5 - 1e-9:
    tens = 206 <= t < 214
    step = BEAT / 4 if tens else BEAT / 2
    nm, vel = scan[_i % 4]
    x = pluck(hz(nm[:-1], int(nm[-1])), 0.25, 0.05) * vel * (1.4 if (_i % 8 == 0) else 1.0)
    pan = np.sin(2 * np.pi * (t - 204.0) / 4.0) * 0.8
    pan_put(SYN, x, t, db(-21 + 3 * ((t - 206) / 8) * tens), pan, SEND, 0.3)
    t += step; _i += 1
for tb in bars(204, 224): put(SYN, block(1500, 0.05, 0.012), tb, db(-25), 0.0003, 0.02)
tp = np.zeros((N, 2))
put(tp, stereo_pad([hz('A', 2), hz('E', 3), hz('A', 3)], 16.0, 4.0, 900, 2.0, 170), 206.0, db(-27), 0.0, 0.0)
put(tp, stereo_pad([hz('Bb', 3), hz('E', 4)], 8.0, 3.0, 1600, 0.5, 171), 206.0, db(-31), 0.0, 0.0)
tp = tv_filter(tp, 600 + 2600 * np.clip((tl - 206) / 8, 0, 1), 'lp', 0.8, 256)
SYN += tp; SEND += tp * 0.25; del tp
put(SYN, reverse_swell(8.0, 600, 11000, 173, 2.6), 206.0, db(-33), 0.01, 0.0)
for k, (tf, nm) in enumerate(((215.0, 'E5'), (217.5, 'A5'), (220.0, 'C#6'), (222.0, 'E6'))):     # fixes land: tension resolves
    x = bell(hz(nm[:-1], int(nm[-1])), 1.6, 0.6); put(SYN, x, tf, db(-29), 0.0006, 0.4); put(SEND, x, tf, db(-27))
chord(214.0, 9.5, 2.0, 2400, db(-31), 1.5, 214)
snare_roll(222.0, 223.5, -32, -22, 3)
put(SYN, sub_boom(2.8, 120, 55, 1.2), 223.5, db(-8), 0.001, 0.2)
c = crash(3.6, 1.0, 184); put(SYN, c, 223.5, db(-14), 0.0005, 0.6); put(SEND, c, 223.5, db(-18))
chord(223.5, 5.0, 0.012, 3800, db(-19), 1.6, 184)
bellrun(224.0, ['A5', 'C#6', 'E6', 'A6'], -30, 0.25, 2.0, 1.0, -2)

# ============ c3 228-234 lift
put(SYN, reverse_swell(4.0, 700, 14000, 190, 2.4), 230.0, db(-27), 0.01, 0.0)
bellrun(228.0, ['E6', 'A6', 'C#6', 'E6'], -28, 0.125)
for tb in bars(228, 234): arp_bar(tb, chord_kind(tb), db(-28 + (tb - 228) * 0.5), 16, -5)
snare_roll(232.0, 234.0, -30, -20, 4)

# ============ c4 234-258 dry first half (sparse, kalimba-like), pay-off 248.5, then warm
mpat(SYN, [(0, 'A3', 0.8), (1.5, 'E4', 0.6), (2.0, 'A4', 0.5), (3.5, 'C#5', 0.5)], 234, 248.5, gain=db(-21), tau=0.12, d=0.5)
for tb in bars(234, 248.5):
    put(SYN, block(1000, 0.08, 0.02), tb + 3 * BEAT, db(-30), 0.0003, 0.02)
    if int(tb) % 4 == 2: put(SYN, block(1300, 0.08, 0.02), tb + BEAT / 2, db(-32), 0.0003, 0.02)
put(SYN, reverse_swell(2.0, 600, 13000, 204, 2.2), 246.5, db(-27), 0.01, 0.0)
snare_roll(247.0, 248.5, -28, -20, 5)
payoff(248.5, -9, -15, -21, notes=('A5', 'C#6', 'E6', 'A6', 'C#6', 'E6', 'A6'), seed=205)
for tb in bars(250, 258): arp_bar(tb, chord_kind(tb), db(-30), 16, -5)
shaker(248.5, 258, db(-36), seed=205)
wide_pad(248.5, 9.5, db(-26), 1.0, 2800, 206, 1.5)

# ============ c5 258-280 tight, percussive (no pads); pay-off 275
mpat(SYN, [(0.5, 'A4', 0.7), (1.5, 'E5', 0.6), (2.5, 'A4', 0.7), (3.5, 'C#5', 0.6)], 258, 280, gain=db(-22), bright=1.2, tau=0.1, d=0.4)
for tb in bars(258, 280):
    for i, (b_, f_) in enumerate(((0.75, 1200), (1.25, 900), (2.25, 1200), (2.75, 1500), (3.25, 900))):
        put(SYN, block(f_, 0.09, 0.02), tb + b_ * BEAT, db(-28 - (i % 2)), 0.0003, 0.03)
    if tb >= 266:
        for t_ in (tb + 1 * BEAT * 0.5, tb + 1.5 * BEAT):
            put(SYN, tom(200 if t_ < tb + 1.0 else 160, 0.2), t_, db(-27), 0.0004, 0.03)
shaker(266, 280, db(-38), seed=221)
put(SYN, bell(hz('A', 6), 1.2, 0.4), 266.0, db(-33), 0.0006, 0.3)
put(SYN, reverse_swell(1.5, 700, 13000, 244, 2.2), 273.5, db(-30), 0.01, 0.0)
snare_roll(273.5, 275.0, -30, -23, 13)
payoff(275.0, -11, -18, -24, notes=('A5', 'C#6', 'E6', 'A6'), seed=246)
snare_roll(278.0, 280.0, -30, -21, 6)

# ============ c6 280-302 playful: riffs, vocal chops, emoji fall 288-291, pay-off 293
for i, tb in enumerate(bars(280, 302)):
    mpat(SYN, riffA if i % 2 == 0 else riffB, tb, tb + BAR, gain=db(-17), send=SEND, bright=1.1)
VOC = smap(H5, 'vocals', [(286, 290, 84)]) * db(11)
MUS += VOC; SEND += VOC * 0.3; del VOC
for tb in bars(280, 302):
    for i in (1, 3): put(SYN, snare_hit(0.12, int(tb * 10 + i)), tb + i * BEAT, db(-30), 0.0003, 0.02)
_er = np.random.default_rng(288)
pent = ['A5', 'B5', 'C#6', 'E6', 'F#6', 'A6', 'B6', 'C#7']
for k in range(36):                                                              # emoji rain: bright marimba drops pitter-pattering
    t_ = 288.0 + k * (3.0 / 36) + _er.uniform(-0.02, 0.02); nm = pent[int(_er.integers(0, 8))]
    x = marimba(hz(nm[:-1], int(nm[-1])), 0.35, 0.09, 1.0, 0); pan_put(SYN, x, t_, db(-30 - 4 * k / 36), _er.uniform(-0.8, 0.8), SEND, 0.4)
put(SYN, reverse_swell(1.6, 700, 13000, 236, 2.2), 291.4, db(-27), 0.01, 0.0)
snare_roll(291.5, 293.0, -29, -20, 7)
payoff(293.0, -9, -15, -21, notes=('A5', 'C#6', 'E6', 'A6', 'B6', 'C#6', 'E6'), seed=237)
for tb in bars(293, 301):
    for i in range(8):
        nm = ['A5', 'B5', 'C#6', 'E6', 'F#6', 'A6'][(i * 3 + int(tb / 2) * 2) % 6]
        x = bell(hz(nm[:-1], int(nm[-1])), 1.2, 0.35); put(SYN, x, tb + i * BEAT / 2, db(-33 + (i % 2) * 1.5), 0.0005, 0.2); put(SEND, x, tb + i * BEAT / 2, db(-32))
for tb in bars(294, 301): arp_bar(tb, chord_kind(tb), db(-30), 16, -5)

# ============ d2 302-316 punchy; accents 302.05 / 304.2 / 308.2 / 312.2 (the picture's cue file is final)
MUS += BS + HM
pump = np.ones(N)
for t in np.arange(302, 314, BEAT):
    a = T(t); n = T(BEAT); pump[a:a + n] = 1 - 0.5 * np.exp(-np.arange(n) / (0.11 * SR))
pump[T(314):] = 1.0
sec = ((tl >= 302) & (tl < 314))[:, None]
MUS = np.where(sec, MUS - HM * (1 - pump[:, None]) - BS * (1 - pump[:, None]) * 0.6, MUS)
def stab(t, freqs, g, kick_db=-8, crash_db=None, seed=0):
    p = np.zeros(T(0.5))
    for f in freqs: p += pluck(f, 0.5, 0.11, 1.4)[:len(p)] + 0.3 * pluck(f * 2, 0.5, 0.06)[:len(p)]
    p = np.stack([p, p], 1) / np.sqrt(len(freqs)); p = width(p, 1.0)
    put(SYN, p, t, g, 0.0004, 0.12); put(SEND, p, t, g * 0.5)
    put(SYN, soft_kick(0.4, 50, 120, 0.10), t, db(kick_db), 0.0004, 0.05)
    if crash_db is not None:
        c = crash(2.0, 0.5, seed); put(SYN, c, t, db(crash_db), 0.0005, 0.4); put(SEND, c, t, db(crash_db - 5))
stab(302.05, [hz('A', 3), hz('E', 4), hz('A', 4), hz('C#', 5), hz('E', 5)], db(-16), -8, -22, 1)
put(SYN, sub_boom(2.0, 110, 55, 0.8), 302.05, db(-13), 0.001, 0.2)
stab(304.2, [hz('D', 3), hz('A', 3), hz('E', 4), hz('F#', 4), hz('A', 4)], db(-18), -10, None, 2)
stab(308.2, [hz('E', 3), hz('B', 3), hz('E', 4), hz('G#', 4), hz('B', 4)], db(-16), -8, -28, 3)
stab(312.2, [hz('A', 3), hz('E', 4), hz('A', 4), hz('C#', 5), hz('E', 5)], db(-16), -8, -24, 4)
shaker(306, 314, db(-35), seed=248)

# ============ e1: near-empty bar, the bead lands (316.5 ring), warm chord on the landing 317.0, bed returns by 326
put(GATEFREE, reverse_swell(1.0, 1000, 14000, 315, 2.0), 314.8, db(-34))
x = bell(hz('A', 5), 2.0, 0.9); put(GATEFREE, np.stack([x, x], 1), 315.55, db(-33), 0.0006, 0.3)           # merge click 315.3-315.75
for k, nm in enumerate(('E6', 'A6')):
    x = bell(hz(nm[:-1], int(nm[-1])), 2.4, 1.0); put(SYN, x, 316.5 + 0.06 * k, db(-32), 0.0006, 0.5); put(SEND, x, 316.5 + 0.06 * k, db(-28))
put(SYN, sub_boom(4.0, 120, 55, 1.6), 317.0, db(-9), 0.001, 0.5)
put(SYN, soft_kick(0.5, 46, 110, 0.14), 317.0, db(-7), 0.0005, 0.05)
c = crash(4.2, 1.3, 256); put(SYN, c, 317.0, db(-20), 0.0005, 1.0); put(SEND, c, 317.0, db(-23))
p = stereo_pad(CH_BIG, 8.0, 0.03, 3000, 4.5, 106); put(SYN, p, 317.0, db(-19), 0.0, 0.0); put(SEND, p, 317.0, db(-19))
for k, nm in enumerate(['A5', 'C#5', 'E5', 'A5', 'B5', 'C#6', 'E6', 'A6']):
    x = bell(hz(nm[:-1], int(nm[-1])), 2.5, 1.0); put(SYN, x, 317.25 + 0.25 * k, db(-31 - 0.6 * k), 0.0006, 0.6); put(SEND, x, 317.25 + 0.25 * k, db(-29))
for t_, nm in ((318.0, 'E5'), (319.5, 'A5'), (320.95, 'E6'), (322.0, 'C#6'), (323.5, 'A5'), (324.5, 'E5')):    # relaxed sparse notes (320.95 = Add click)
    x = marimba(hz(nm[:-1], int(nm[-1])), 1.2, 0.35, 0.6, 0); put(SYN, x, t_, db(-34), 0.0005, 0.1); put(SEND, x, t_, db(-33))
tail_h = smap(H5, 'other', [(317, 325, 118)])
tail_h = tv_filter(tail_h, 3200 * np.exp(-np.clip(tl - 317, 0, None) / 1.2) + 260, 'lp', 0.8, 256)
MUS += tail_h * curve([(317, -12), (321, -26), (324.5, -60), (325, -90)])[:, None] * (tl >= 317)[:, None] * (tl < 325)[:, None]
# ============ near-empty bars (reverb tails of what came before keep ringing)
def breath(a, b, fl=-40.0):
    g = np.ones(N); k = T(0.02); i0, i1 = T(a), T(b)
    g[i0:i1] = db(fl); g[i0 - k:i0] = np.linspace(1, db(fl), k); g[i1:i1 + k] = np.linspace(db(fl), 1, k)
    return g[:, None]
for a_, b_ in BREATHS:
    g_ = breath(a_, b_); MUS *= g_; SYN *= g_; SEND *= g_
# ============ reverb, stop gate, master
print('reverb...')
IR_HALL = make_ir(3.4, 7, 8500, 200, 0.014, 0.30)
WET = circ_reverb(SEND, IR_HALL)
SRC = MUS + SYN + WET * db(-2)
stop = np.ones(N); a, b = T(49.7), T(54.0)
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

# level shaping (circular, smooth): +3 dB over the opening 326-46 s, +8 dB over the t1 motif 141-158 s
TOTAL = TOTAL * db(np.interp(tl, [0, 44, 46, 139, 141, 158, 160, 320, 326, 332], [3, 3, 0, 0, 8, 8, 0, 0, 3, 3]))[:, None]
# DC / sub-sonic cleanup, circular: filter three laps and keep the middle one
_t3 = np.concatenate([TOTAL, TOTAL, TOTAL]); TOTAL = sosfiltfilt(butter(2, 18, 'hp', fs=SR, output='sos'), _t3, axis=0)[N:2 * N]; del _t3
peak = np.abs(TOTAL).max(); print('pre-limit peak dBFS', 20 * np.log10(peak), 'at', np.argmax(np.abs(TOTAL).max(1)) / SR)
np.save(ARGS.out + '.pre.npy', TOTAL.astype(np.float32))
TOTAL = circ_limit(TOTAL, -1.5)
sf.write(ARGS.out, TOTAL.astype(np.float32), SR, subtype='FLOAT')
print('wrote', ARGS.out)
