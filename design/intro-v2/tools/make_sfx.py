#!/usr/bin/env python3
"""Synthesise the v2 additions to assets/audio/sfx (48 kHz stereo 24-bit FLAC) and merge them into sfx/manifest.json.
The v1 library (Pixabay + synthesised, see ../intro/tools/make_sfx.py) stays as it is; this script only adds/replaces the
sounds named below.  Original work, CC0.  Tuned to the music key, A major (A5 880, C#6 1108.7, E6 1318.5, A6 1760 Hz).
Usage: make_sfx.py [OUT_DIR]   (default: ../assets/audio/sfx)    needs numpy scipy soundfile"""
import sys, os, json, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, lfilter

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../assets/audio/sfx')
RNG = np.random.default_rng(20261224)

A5, B5, Cs6, E6, Fs6, A6 = 880.0, 987.77, 1108.73, 1318.51, 1479.98, 1760.0

def bp(x, lo, hi, order=3): return sosfilt(butter(order, [lo, hi], 'bp', fs=SR, output='sos'), x, axis=0)
def lp(x, f, order=3): return sosfilt(butter(order, f, 'lp', fs=SR, output='sos'), x, axis=0)
def hp(x, f, order=3): return sosfilt(butter(order, f, 'hp', fs=SR, output='sos'), x, axis=0)
def tt(d): return np.arange(int(round(d * SR))) / SR
def noise(d): return RNG.standard_normal(int(round(d * SR)))
def exp_env(t, tau, att=0.0005): return np.exp(-t / tau) * (1 - np.exp(-t / att))
def ring(t, f, tau, att=0.0005, ph=0.0): return np.sin(2 * np.pi * f * t + ph) * exp_env(t, tau, att)
def shift(x, t0, n):
    y = np.zeros(n); i = int(round(t0 * SR))
    if i < n: y[i:i + min(len(x), n - i)] = x[: n - i]
    return y
def fade_out(x, b):
    x = x.copy(); n = int(b * SR); x[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2).reshape((-1,) + (1,) * (x.ndim - 1)); return x
def fade_in(x, a):
    x = x.copy(); n = int(a * SR); x[:n] *= (np.sin(np.linspace(0, np.pi / 2, n)) ** 2).reshape((-1,) + (1,) * (x.ndim - 1)); return x
def stereo(x, width=0.3):
    """mono -> stereo, mono-safe decorrelation by a tiny complementary band difference"""
    if x.ndim == 2: return x
    d = bp(noise(len(x) / SR), 300, 5000) * np.abs(x).max() * 0.0 if False else None
    ap = lfilter([0.62, 1.0], [1.0, 0.62], x)             # first-order all-pass, phase tilt
    return np.stack([x + width * (ap - x) * 0.5, x - width * (ap - x) * 0.5], 1)
def pan(x, p):                                              # p: -1..1 (scalar or array), equal power
    th = (np.asarray(p) + 1) * np.pi / 4
    return np.stack([x * np.cos(th), x * np.sin(th)], 1)
def room(x, wet=0.15, tail=0.6, lpf=7000, hpf=250, seed=1):
    r = np.random.default_rng(seed); n = int(tail * SR); out = np.zeros_like(x)
    for c in range(2):
        ir = r.standard_normal(n) * np.exp(-np.arange(n) / (0.28 * tail * SR))
        ir = hp(lp(ir, lpf), hpf); ir[:int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR)); ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = fftconvolve(np.pad(x[:, c], (0, n)), ir)[:len(x) + n][:len(out)] if False else fftconvolve(x[:, c], ir)[:len(x)]
    return x + wet * out
def pk_norm(x, db=-3.0): return x * (10 ** (db / 20) / np.abs(x).max())
def env(x, ms=5):
    m = np.abs(x).max(1) if x.ndim == 2 else np.abs(x); n = max(1, int(ms * SR / 1000)); return np.convolve(m, np.ones(n) / n, 'same')
def onset(x): e = env(x, 0.5); return int(np.argmax(e > 0.12 * e.max())) / SR
def peak(x): return int(np.argmax(env(x, 20))) / SR

def sweep_bp(x, fc, q):
    """time-varying RBJ band-pass (constant 0 dB peak), fc array per sample, processed in 32-sample blocks"""
    y = np.zeros_like(x); z = np.zeros(2); B = 32
    for i in range(0, len(x), B):
        f = fc[i]; w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q)
        b = np.array([al, 0, -al]); a = np.array([1 + al, -2 * np.cos(w), 1 - al]); b /= a[0]; a = a / a[0]
        y[i:i + B], z = lfilter(b, a, x[i:i + B], zi=z)
    return y

out = {}
def emit(name, x, gain_db, duck_db=0.0, anchor='onset', note='', t_ev=None):
    x = stereo(x) if x.ndim == 1 else x
    x = pk_norm(x)
    t_on = onset(x); t_pk = peak(x)
    t = t_ev if t_ev is not None else {'onset': t_on, 'peak': t_pk, 'end': len(x) / SR - 0.005}[anchor]
    sf.write(f'{OUT}/{name}.flac', x, SR, subtype='PCM_24')
    out[name] = dict(file=f'{name}.flac', duration_s=round(len(x) / SR, 4), transient_s=round(t, 4), onset_s=round(t_on, 4), peak_s=round(t_pk, 4),
                     anchor=anchor, default_gain_db=gain_db, duck_db=duck_db, source='synthesised by tools/make_sfx.py (CC0)', note=note)

# ---------------------------------------------------------------- laptop keys
def key_tap(i, enter=False, space=False):
    r = np.random.default_rng(100 + i)
    d = 0.30 if enter else 0.20; t = tt(d); n = len(t)
    lowf = (118 + 20 * r.random()) if enter else ((105 + 15 * r.random()) if space else (175 + 85 * r.random()))
    body_tau = (0.032 if enter else 0.026 if space else 0.011 + 0.006 * r.random())
    f_pl = 1000 + 700 * r.random()
    # stage 1: contact tick (scissor membrane), stage 2: bottom-out thock
    tick = hp(noise(d), 2200 + 1200 * r.random()) * exp_env(t, 0.0014 + 0.0006 * r.random(), 0.0002)
    plastic = ring(t, f_pl, 0.006 + 0.004 * r.random()) * 0.55 + ring(t, f_pl * 2.31, 0.004) * 0.18
    f = lowf * (1 + 0.35 * np.exp(-t / 0.006))
    thock = np.sin(2 * np.pi * np.cumsum(f) / SR) * exp_env(t, body_tau, 0.0012) * (1.25 if enter else 1.0)
    knock = bp(noise(d), 300, 1100) * exp_env(t, 0.008, 0.0004) * 0.55
    gap = 0.0075 if enter else 0.004 + 0.003 * r.random()
    x = tick * 0.55 * (1.3 if enter else 1.0) + shift(plastic * 1.1 + thock * 0.62 + knock * 1.3, gap, n) * 0.9 + plastic * 0.3
    if enter:                                                    # return key: a little more travel noise and a soft second knock
        x += shift(bp(noise(0.1), 900, 2600) * exp_env(tt(0.1), 0.012, 0.002) * 0.25, 0.028, n)
    rel = (hp(noise(d), 1800) * exp_env(t, 0.0012, 0.0002) * 0.5 + ring(t, f_pl * 0.9, 0.004) * 0.3)
    x += shift(rel, 0.085 + 0.02 * r.random() if not enter else 0.12, n) * 0.08    # key release, very soft
    x = lp(x, 9000 - 1500 * r.random(), 2)
    return fade_out(x, 0.04)

for i in range(8):
    emit(f'key_{i + 1}', pan(key_tap(i), (i % 5 - 2) * 0.05), -15 + (i % 3 - 1) * 0.8, note='laptop key tap: contact tick + bottom-out thock + very soft release', anchor='onset')
emit('key_enter', pan(key_tap(40, enter=True), 0.0), -12, anchor='onset', note='return key: lower thock, longer travel, soft second knock')
emit('key_space', pan(key_tap(41, space=True), 0.0), -13, anchor='onset', note='space bar: wide, low thock')

# caret tick: tiny metronome-like tick, quieter than a key
t = tt(0.12)
x = ring(t, 2650, 0.0045, 0.0001) * 0.8 + ring(t, 5300, 0.0025, 0.0001) * 0.18 + hp(noise(0.12), 3500) * exp_env(t, 0.0007, 0.0001) * 0.25
emit('caret_tick', fade_out(x, 0.03), -20, anchor='onset', note='soft caret/cursor tick, 2.65 kHz')

# soft UI scroll (touch-pad friction + faint detents) and ratchet (accelerating then settling detents)
d = 0.55; t = tt(d); n = noise(d)
band = np.clip(t / 0.18, 0, 1) ** 1.3 * np.exp(-np.clip(t - 0.2, 0, None) / 0.12)
fc = 1400 + 1800 * np.clip(t / 0.35, 0, 1)
x = sweep_bp(n, fc, 1.6) * band * 0.9
for k, tk in enumerate(np.linspace(0.05, 0.42, 9) ** 1.0):
    x += shift(ring(tt(0.03), 1900 + 90 * k, 0.003, 0.0002) * 0.3 * band[int(tk * SR)], tk, len(t))
emit('ui_scroll', pan(fade_out(x, 0.06), np.linspace(-0.15, 0.15, len(t))), -14, anchor='peak', note='soft swipe/scroll: band-passed friction rising 1.4-3.2 kHz with faint detents')
d = 0.8; t = tt(d); x = np.zeros(len(t))
times = 0.012 + 0.50 * (1 - np.exp(-np.arange(14) / 4.2)) / (1 - np.exp(-13 / 4.2)); times = np.cumsum(np.r_[0.012, np.linspace(0.026, 0.085, 13)])
for k, tk in enumerate(times):
    a = 0.55 + 0.45 * np.exp(-k / 8.0); f = 1500 + 120 * np.sin(k * 1.7)
    c = hp(noise(0.05), 1600) * exp_env(tt(0.05), 0.0016, 0.0002) * 0.7 + ring(tt(0.05), f, 0.004, 0.0002) * 0.6 + ring(tt(0.05), 640, 0.010, 0.0004) * 0.35
    x += shift(c * a, tk, len(t))
emit('ui_ratchet', pan(fade_out(lp(x, 10000, 2), 0.1), 0.0), -13, anchor='onset', note='14 soft detent clicks, spacing 26->85 ms (wheel spinning down)')

# ---------------------------------------------------------------- glass whooshes
def glass_whoosh(d, peak_at, f0, f1, shimmer, seed):
    r = np.random.default_rng(seed); t = tt(d); n = len(t)
    u = t / d
    e = np.where(t < peak_at * d, np.sin(0.5 * np.pi * np.clip(t / (peak_at * d), 0, 1)) ** 2.2, np.cos(0.5 * np.pi * np.clip((t - peak_at * d) / ((1 - peak_at) * d), 0, 1)) ** 2.0)
    nz = r.standard_normal(n)
    fc = f0 * (f1 / f0) ** (np.clip(u / peak_at, 0, 1) ** 0.8) * np.where(u > peak_at, (f1 / f0) ** (0.18 * (u - peak_at) / (1 - peak_at)), 1)
    air = sweep_bp(nz, fc, 1.8) * 1.0 + sweep_bp(nz, fc * 1.9, 3.5) * 0.6 + hp(lp(nz, 14000), 6000) * 0.06
    # glass: three inharmonic partials with their own faint swells (tuned: A6 base, 1.0 / 2.32 / 4.1)
    gl = np.zeros(n)
    for k, (m, amp) in enumerate([(1.0, 0.5), (2.32, 0.3), (4.1, 0.18)]):
        fpar = A6 * m * (0.97 + 0.06 * np.clip(u / peak_at, 0, 1))
        gl += np.sin(2 * np.pi * np.cumsum(fpar) / SR + k) * amp * e ** 1.5 * (0.7 + 0.3 * np.sin(2 * np.pi * (5 + 2 * k) * t))
    x = (air * 1.3 + gl * shimmer) * e
    st_ = np.stack([x, x], 1)
    p = np.linspace(-0.55, 0.55, n) * (1 if seed % 2 == 0 else -1)
    L = pan(air * e, p); G = pan(gl * e * shimmer, -p * 0.6)
    y = L * 1.3 + G
    return room(fade_out(fade_in(y, 0.01), min(0.12, d * 0.25)), 0.22, 0.5, 9000, 300, seed)
emit('glass_whoosh_s', glass_whoosh(0.7, 0.42, 1500, 6500, 0.10, 11), -7, anchor='peak', note='short glass whoosh 0.7 s, bright air sweep + glass shimmer, peak 0.29 s')
emit('glass_whoosh_m', glass_whoosh(1.5, 0.45, 1100, 6800, 0.14, 12), -6, anchor='peak', note='medium glass whoosh 1.5 s, peak 0.68 s')
emit('glass_whoosh_l', glass_whoosh(2.8, 0.48, 800, 7200, 0.17, 13), -6, anchor='peak', duck_db=1.0, note='long glass whoosh 2.8 s, peak 1.34 s')

# ---------------------------------------------------------------- the pink dot: water drop / glass marble
def drop(fN, d=2.0, seed=0, level=1.0):
    r = np.random.default_rng(seed); t = tt(d); n = len(t)
    f = fN * (1 - 0.30 * np.exp(-t / 0.018) + 0.015 * np.exp(-t / 0.2))          # bubble resonance rises as the cavity closes
    ph = 2 * np.pi * np.cumsum(f) / SR
    core = np.sin(ph) * exp_env(t, 0.16, 0.0006)
    over = np.sin(2 * ph * 1.0) * exp_env(t, 0.05, 0.0006) * 0.12 + np.sin(3 * ph) * exp_env(t, 0.03, 0.0006) * 0.05
    marble = (ring(t, fN * 2.76, 0.05, 0.0002) * 0.12 + ring(t, fN * 5.40, 0.025, 0.0002) * 0.05 + ring(t, fN * 0.5, 0.35, 0.0015) * 0.18)
    splash = hp(lp(r.standard_normal(n), 9000), 3500) * exp_env(t, 0.004, 0.0002) * 0.2
    x = core + over + marble + splash
    # a soft second droplet (the ripple) 0.17 s later, a fifth up, quieter
    x2 = shift(np.sin(2 * np.pi * np.cumsum(fN * 1.5 * (1 - 0.25 * np.exp(-t / 0.014))) / SR) * exp_env(t, 0.09, 0.0006) * 0.22, 0.17, n)
    x = (x + x2) * level
    y = np.stack([x, x], 1)
    y = room(y, 0.55, 1.4, 9000, 400, seed + 5)
    y[:, 0] += shift(x * 0.28, 0.011, n); y[:, 1] += shift(x * 0.28, 0.017, n)  # tiny Haas-free spread
    return fade_out(y, 0.4)
emit('dot_drop', drop(Cs6, seed=1), -7, anchor='onset', duck_db=0.0, note='THE pink dot landing: water-drop/glass-marble on C#6 (1108.7 Hz, 3rd of A major) + fifth-up ripple + bright room')
for nm, fN, sd, nt in [('dot_drop_b', E6, 2, 'E6'), ('dot_drop_c', A5, 3, 'A5'), ('dot_drop_d', A6, 4, 'A6'), ('dot_drop_e', Fs6, 5, 'F#6')]:
    emit(nm, drop(fN, 1.6, sd, 0.85), -8, anchor='onset', note=f'dot variant on {nt}: the split dots (A5 - C#6 - E6 - A6 is an A major arpeggio)')

# ---------------------------------------------------------------- crowd clutter swell (7.5 s, climax on the last sample)
def clutter(d=7.5):
    r = np.random.default_rng(77); t = tt(d); n = len(t); u = t / d
    lvl = (np.exp(3.2 * u) - 1) / (np.exp(3.2) - 1)                      # 0 -> 1 exponential rise
    # murmur: eight "voices": glottal pulse trains through two formants, syllable AM, rising in number
    mur = np.zeros(n)
    for v in range(10):
        f0 = r.uniform(95, 260); on = 0.9 * d * (v / 10) ** 1.2
        vib = np.cumsum(f0 * (1 + 0.04 * lp(r.standard_normal(n), 3) / 0.02 * 0.05))
        pulse = (np.sin(2 * np.pi * vib / SR) + 0.5 * np.sin(4 * np.pi * vib / SR) + 0.3 * np.sin(6 * np.pi * vib / SR))
        syl = np.clip(lp(r.standard_normal(n), r.uniform(3, 6), 2) * 6 + 0.3, 0, 1)
        fc1 = 400 + 500 * (0.5 + 0.5 * lp(r.standard_normal(n), 1.5, 1) / 0.01 * 0.0)
        s = sweep_bp(pulse, np.full(n, r.uniform(450, 800)), 3) + 0.6 * sweep_bp(pulse, np.full(n, r.uniform(1300, 2300)), 4)
        gate = (t >= on).astype(float); gate = lp(gate, 20, 1)
        mur += s * syl * gate * r.uniform(0.6, 1.0)
    mur *= lvl ** 0.9 * 0.5 / (np.abs(mur).max() + 1e-9) * 1.0
    # clatter: key taps, paper bits, pings with an exponentially rising rate
    cl = np.zeros(n); tk = 0.2
    while tk < d - 0.02:
        kind = r.integers(0, 4); a = (0.25 + 0.75 * r.random()) * (0.25 + 0.75 * (tk / d))
        if kind == 0: c = hp(r.standard_normal(2400), 2000) * np.exp(-np.arange(2400) / 40.) + ring(tt(0.05), r.uniform(150, 300), 0.02)[:2400] * 1.5
        elif kind == 1: c = bp(r.standard_normal(4800), 1500, 6000) * np.exp(-np.arange(4800) / 300.) * np.sin(np.linspace(0, np.pi, 4800)) * 0.8
        elif kind == 2: c = ring(tt(0.18), r.choice([A5, Cs6, E6, B5, Fs6]) * r.choice([1, 1, 2]), 0.06, 0.0004)[:int(0.18 * SR)] * 0.7
        else: c = lp(r.standard_normal(1200), 900) * np.exp(-np.arange(1200) / 150.) * 2
        i = int(tk * SR); m = min(len(c), n - i); cl[i:i + m] += c[:m] * a
        tk += 1.0 / (2.5 + 55 * (tk / d) ** 2.2) * r.uniform(0.5, 1.5)
    # tension: three detuned saws climbing a major sixth with a cluster on top
    ten = np.zeros(n)
    for k, (f_a, f_b) in enumerate([(220, 440 * 1.4983), (277.2, 554.4 * 1.335), (329.6 * 1.03, 880 * 1.0)]):
        f = f_a * (f_b / f_a) ** (u ** 1.6)
        ph = 2 * np.pi * np.cumsum(f) / SR
        ten += (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.33 * np.sin(3 * ph)) * (0.5 + 0.5 * k / 2)
    ten = lp(ten, 3500) * lvl ** 1.2 * 0.28
    x = mur * 1.0 + cl * 0.55 + ten
    x = np.tanh(1.4 * x / (np.abs(x).max() + 1e-9)) / np.tanh(1.4)
    y = np.stack([x + 0.15 * shift(x, 0.013, n), x + 0.15 * shift(x, 0.019, n)], 1)
    y = room(y, 0.25, 0.7, 6000, 250, 31)
    return fade_out(y, 0.004)
emit('clutter_swell', clutter(), -8, anchor='end', note='7.5 s of babble + clatter + climbing cluster, ends abruptly at the climax (last sample): align transient_s with the hard stop')

# power-down: hard stop
t = tt(1.6); n = len(t)
thump = np.sin(2 * np.pi * np.cumsum(30 + 95 * np.exp(-t / 0.045)) / SR) * exp_env(t, 0.22, 0.0008) * 1.3
f = 46 + 1500 * np.exp(-t / 0.075); ph = 2 * np.pi * np.cumsum(f) / SR
saw = np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.33 * np.sin(3 * ph) + 0.25 * np.sin(4 * ph)
whine = sweep_bp(saw, np.maximum(180, 4200 * np.exp(-t / 0.09)), 0.9) * exp_env(t, 0.16, 0.0004) * 0.8
relay = (hp(noise(1.6), 1800) * exp_env(t, 0.0014, 0.0001) * 0.7 + ring(t, 1150, 0.012, 0.0001) * 0.4 + ring(t, 310, 0.03, 0.0001) * 0.7)
hum = ring(t, 100, 0.5, 0.002) * 0.12 + ring(t, 150, 0.25, 0.002) * 0.05
x = np.tanh(1.5 * (thump + whine + relay + hum)) / np.tanh(1.5)
y = stereo(x, 0.5)
emit('power_down', fade_out(y, 0.5), -3, anchor='onset', duck_db=3.0, note='hard power-down: relay clack + sub thump 125->30 Hz + collapsing 1.5 kHz->46 Hz whine; instant, then silence')

# ---------------------------------------------------------------- soft paper + notification
t = tt(0.55); r = np.random.default_rng(5); x = np.zeros(len(t))
x += bp(noise(0.55), 1800, 7500) * (np.clip(t / 0.05, 0, 1) * np.exp(-np.clip(t - 0.04, 0, None) / 0.12)) * (0.5 + 0.5 * np.clip(lp(noise(0.55), 80, 1) * 40, 0, 1))
for _ in range(26):
    tk = abs(r.normal(0.1, 0.09)); a = r.uniform(0.15, 0.6)
    x += shift(hp(r.standard_normal(500), 2500) * np.exp(-np.arange(500) / 60.) * a, tk, len(t))
x += lp(noise(0.55), 600) * np.exp(-t / 0.05) * 0.4 * np.clip(t / 0.01, 0, 1)
emit('paper_soft', pan(fade_out(fade_in(x, 0.004), 0.12), np.linspace(-0.2, 0.2, len(t))), -13, anchor='peak', note='a sheet lifted and set down: soft rustle with a low settle')
t = tt(1.6)
n1 = (ring(t, Cs6, 0.20, 0.0006) + 0.3 * ring(t, Cs6 * 2.76, 0.05, 0.0003) + 0.2 * ring(t, Cs6 * 4, 0.10, 0.0006) * 0.5)
n2 = shift((ring(t, E6, 0.30, 0.0006) + 0.3 * ring(t, E6 * 2.76, 0.06, 0.0003) + 0.25 * ring(t, E6 * 4, 0.12, 0.0006)) * 1.0, 0.115, len(t))
n3 = shift((ring(t, A6, 0.42, 0.0006) + 0.3 * ring(t, A6 * 2.76, 0.07, 0.0003)) * 0.85, 0.23, len(t))
x = np.stack([n1 + n2 * 0.9 + n3 * 0.7, n1 * 0.9 + n2 + n3 * 0.8], 1)
emit('notify_soft', fade_out(room(x, 0.35, 1.0, 9000, 300, 9), 0.3), -11, anchor='onset', note='soft glass-marimba triad arpeggio C#6-E6-A6 (A major), 115 ms steps')


# =====================================================================================================================
# v3 palette (client round 2): one family of sounds per kind of picture.  Everything below uses its own seeded generators,
# so the older sounds above are untouched.  Loudness is matched by measurement: every file is scaled to the same
# 50 ms short-term RMS (REF_DB) and `default_gain_db` carries the family's place in the mix (FAM below).
# =====================================================================================================================
import urllib.request, time, re
from fractions import Fraction
from scipy.signal import resample_poly

CACHE = os.environ.get('SFX_CACHE', os.path.expanduser('~/.cache/vietnamese-drill-sfx'))
KAINO = 'https://kaino.dev/api/library/sfx/{}/download?format=wav'
REF_DB = -22.0
# in-mix 50 ms RMS (dBFS) per family at cue gain 0 dB
FAM = dict(kb=-32, mouse=-30, ui=-26, toggle=-27, menu=-25, modal=-22, window=-21, place=-24, pane=-22, block=-23, write=-33,
           flip=-25, err=-24, chime=-21, bell=-21, glass=-25, blob=-23, water=-21, bead=-25, dock=-22, air=-21, cloth=-22,
           sub=-19, breath=-22, spin=-23, whip=-22, paper=-24, stamp=-18, emoji=-32, counter=-29, lookup=-26, check=-27,
           riser=-17, burst=-17, amb=-36, pop=-30, rail=-25, machine=-25, scan=-25, flag=-25)
# (the v1/v2 sounds measure -16 .. -33 dBFS on the same scale: whooshes -21, dots -18, notifications -20, keys -32)
R = lambda s: np.random.default_rng(s)
A4, B4, Cs5, D5, E5, Fs5, Gs5 = 440.0, 493.88, 554.37, 587.33, 659.26, 739.99, 830.61
B6, Cs7, E7 = 1975.5, 2217.5, 2637.0

def loud(x, ms=50):
    p = (x ** 2).sum(1) if x.ndim == 2 else x ** 2
    n = max(1, int(ms * SR / 1000)); e = np.convolve(p, np.ones(n) / n, 'same')
    return 10 * np.log10(e.max() / (x.shape[1] if x.ndim == 2 else 1) + 1e-20)

def emit2(name, x, fam, anchor='onset', note='', duck_db=0.0, t_ev=None, source='synthesised by tools/make_sfx.py (CC0)'):
    x = stereo(x) if x.ndim == 1 else x
    x = x - x.mean(0)                                             # no dc
    g = 10 ** ((REF_DB - loud(x)) / 20); pk = np.abs(x).max() * g
    if pk > 10 ** (-1.0 / 20): g *= 10 ** (-1.0 / 20) / pk
    x = x * g; L = loud(x)
    t_on, t_pk = onset(x), peak(x)
    t = t_ev if t_ev is not None else {'onset': t_on, 'peak': t_pk, 'end': len(x) / SR - 0.005}[anchor]
    sf.write(f'{OUT}/{name}.flac', x, SR, subtype='PCM_24')
    out[name] = dict(file=f'{name}.flac', duration_s=round(len(x) / SR, 4), transient_s=round(t, 4), onset_s=round(t_on, 4), peak_s=round(t_pk, 4),
                     anchor=anchor, default_gain_db=round(min(FAM[fam] - L, -3.0 - 20 * np.log10(np.abs(x).max())), 1), duck_db=duck_db, family=fam, source=source, note=note)

def wid(x, w=0.25, seed=0):
    """mono -> stereo with a gentle fixed width (mono-safe: the side signal is a phase-tilted copy)"""
    return stereo(x, w)

def mallet(f, d, tau, hard=0.5, ov=(4.0, 9.2), ova=(0.25, 0.06), att=0.0009):
    """soft marimba / wood-bar note: fundamental + tuned overtones with faster decay"""
    t = tt(d); x = ring(t, f, tau, att)
    for m, a in zip(ov, ova): x = x + a * hard * 2 * ring(t, f * m, tau * 0.18, att * 0.5)
    return x

def bell_glass(f, d, tau, ratios=(1.0, 2.0, 3.01, 4.2), amps=(1.0, 0.35, 0.16, 0.06), att=0.0006):
    t = tt(d); return sum(a * ring(t, f * m, tau / (1 + 0.9 * k), att, k * 1.3) for k, (m, a) in enumerate(zip(ratios, amps)))

def glide(f_a, f_b, tc, d, shape='exp'):
    t = tt(d); f = f_b + (f_a - f_b) * np.exp(-t / tc); return np.sin(2 * np.pi * np.cumsum(f) / SR)

def sine_sw(f, ph=0.0): return np.sin(2 * np.pi * np.cumsum(f) / SR + ph)

def swell(n, a, b=None):
    """raised-cosine style envelope: rises over a (fraction), falls over the rest"""
    u = np.linspace(0, 1, n)
    return np.where(u < a, np.sin(0.5 * np.pi * u / max(a, 1e-6)) ** 2, np.cos(0.5 * np.pi * np.clip((u - a) / (1 - a), 0, 1)) ** 2)

def grains(d, rate, f_lo, f_hi, tau, seed, depth=1.0, hp_f=1500):
    """sparse noise grains (pencil, crumple, patter): `rate` is grains/s (scalar or array over time)"""
    r = R(seed); n = int(d * SR); y = np.zeros(n); lam = np.broadcast_to(np.asarray(rate, float), n) if np.ndim(rate) else np.full(n, float(rate))
    hits = np.where(r.random(n) < lam / SR)[0]
    gl = int(tau * 7 * SR)
    for h in hits:
        g = r.standard_normal(gl) * np.exp(-np.arange(gl) / (tau * SR)) * (r.random() ** 1.5 * depth + (1 - depth))
        m = min(gl, n - h); y[h:h + m] += g[:m]
    return y

# ---------------------------------------------------------------- real recordings (kaino.dev SFX library, CC0)
REAL = {}
def fetch(sid):
    p = os.path.join(CACHE, sid + '.wav')
    if os.path.exists(p): return p
    os.makedirs(CACHE, exist_ok=True)
    for _ in range(30):
        req = urllib.request.Request(KAINO.format(sid), headers={'User-Agent': 'Mozilla/5.0'})
        data = urllib.request.urlopen(req, timeout=60).read()
        if data[:4] == b'RIFF':
            open(p, 'wb').write(data); return p
        wait = int(re.search(r'retryAfter":(\d+)', data.decode()).group(1)) + 2 if b'retryAfter' in data else 30
        print(f'kaino.dev rate limit, waiting {wait}s'); time.sleep(wait)
    raise SystemExit('cannot download ' + sid)

def load_real(sid):
    if sid not in REAL:
        x, sr = sf.read(fetch(sid), dtype='float64')
        assert sr == SR
        REAL[sid] = x if x.ndim == 1 else x.mean(1)
    return REAL[sid]

def tune_to_scale(x, lo=1200, hi=7000, ref=A5):
    """resample so the strongest ring in lo..hi Hz lands on the nearest A-major tone (changes length/colour by < 2 semitones)"""
    S = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 16)); fr = np.fft.rfftfreq(1 << 16, 1 / SR)
    m = (fr > lo) & (fr < hi); f0 = fr[m][np.argmax(S[m])]
    scale = np.array([0, 2, 4, 5, 7, 9, 11]); semis = 12 * np.log2(f0 / 27.5) % 12     # relative to A
    cand = [(s - semis + 6) % 12 - 6 for s in scale]; d = min(cand, key=abs)
    ratio = 2 ** (d / 12)
    fr_ = Fraction(ratio).limit_denominator(200)
    return resample_poly(x, fr_.denominator, fr_.numerator), f0, f0 * ratio

def real(sid, t0, t1, hp_f=100, lp_f=11000, fade=0.006, pre=0.0, gain=1.0, tune=None, gate=None, tail=0.03):
    """slice [t0,t1] of a library file, band-limit, soften the edges"""
    x = load_real(sid); x = x[int(max(0, t0 - pre) * SR): int(t1 * SR)].copy()
    x = hp(x, hp_f, 2); x = lp(x, lp_f, 2)
    if tune: x, _, _ = tune_to_scale(x, *tune)
    if gate:                                                      # downward expander to take out the recording's room noise
        e = np.convolve(x ** 2, np.ones(int(0.004 * SR)) / int(0.004 * SR), 'same') ** 0.5
        g = np.clip((e / (gate * np.abs(x).max())) ** 1.5, 0, 1); x = x * np.convolve(g, np.ones(int(0.002 * SR)) / int(0.002 * SR), 'same')
    x = fade_in(x, min(fade, 0.003 if pre == 0 else fade)); x = fade_out(x, max(fade * 2, tail))
    return x * gain

# ---------------------------------------------------------------- laptop keys, soft and low (felt under the keycaps)
def kb_key(i, kind='key'):
    r = R(500 + i); d = 0.3 if kind != 'key' else 0.2; t = tt(d); n = len(t)
    f0 = {'key': 150 + 70 * r.random(), 'space': 92 + 14 * r.random(), 'return': 118 + 10 * r.random()}[kind]
    tau = {'key': 0.016, 'space': 0.034, 'return': 0.028}[kind]
    body = sine_sw(f0 * (1 + 0.22 * np.exp(-t / 0.007))) * exp_env(t, tau, 0.0014)
    felt = lp(noise(d), 1500 + 600 * r.random(), 2) * exp_env(t, 0.007, 0.0011) * 0.45
    cap = bp(noise(d), 1900, 3600, 2) * exp_env(t, 0.0018, 0.0006) * (0.05 if kind == 'key' else 0.04)   # barely any plastic
    x = body * 0.9 + felt + cap
    if kind == 'return':                                          # longer travel: a second, softer knock
        x += shift(sine_sw(f0 * 1.1 * (1 + 0.2 * np.exp(-t / 0.007))) * exp_env(t, 0.02, 0.001) * 0.35 + lp(noise(d), 1200, 2) * exp_env(t, 0.008, 0.001) * 0.2, 0.034, n)
    x += shift(lp(noise(d), 1800, 2) * exp_env(t, 0.004, 0.001) * 0.12, 0.085 + 0.012 * r.random(), n)   # release, very soft
    return pan(fade_out(lp(x, 4200 + 700 * r.random(), 2), 0.05), (i % 5 - 2) * 0.04)
for i in range(8): emit2(f'kb_{i + 1}', kb_key(i), 'kb', note=f'soft low laptop key, felt-like (variation {i + 1}/8)')
emit2('kb_space', kb_key(20, 'space'), 'kb', note='space bar: wide, lower and a little longer')
emit2('kb_return', kb_key(21, 'return'), 'kb', note='return key: lower thock with a soft second knock')

# ---------------------------------------------------------------- mouse click (real slices of kaino home-mouse-01, gently darkened)
def mouse_btn(td, down, i):
    c = real('home-mouse-01', td - 0.004, td + (0.11 if down else 0.10), 80, 4200, 0.004, gain=1.0 if down else 0.75)
    t = tt(len(c) / SR); body = glide(240 if down else 330, 150, 0.012, len(c) / SR) * exp_env(t, 0.014, 0.001) * (0.35 if down else 0.18)
    return pan(c * 0.8 + body * np.abs(c).max(), (i - 1) * 0.05)
for k, (td, tu) in enumerate([(0.009, 0.194), (0.71, 0.935), (1.714, 1.908)]):
    emit2(f'mouse_down_{k + 1}', mouse_btn(td, True, k), 'mouse', note='mouse button down (real recording, softened, with a low body added)', source='kaino.dev SFX library home-mouse-01 (CC0), sliced and filtered by tools/make_sfx.py')
    emit2(f'mouse_up_{k + 1}', mouse_btn(tu, False, k), 'mouse', note='mouse button release, lighter and higher than the press', source='kaino.dev SFX library home-mouse-01 (CC0), sliced and filtered by tools/make_sfx.py')

# ---------------------------------------------------------------- UI: button press, toggle, menu, modal, dropdown
def ui_press(i):
    r = R(600 + i); t = tt(0.16)
    x = glide(300 + 40 * i, 170, 0.012, 0.16) * exp_env(t, 0.020, 0.0012) + lp(noise(0.16), 2400, 2) * exp_env(t, 0.003, 0.0006) * 0.5
    x += ring(t, [E5, A5, Cs6][i] * 2, 0.022, 0.0008) * 0.1
    return pan(fade_out(lp(x, 6000, 2), 0.04), (i - 1) * 0.06)
for i in range(3): emit2(f'ui_press_{i + 1}', ui_press(i), 'ui', note='soft UI button press: round felt tap with a faint tonal glint')

def toggle(on):
    t = tt(0.3); f1, f2 = (E5, A5) if on else (A5, E5)
    a = mallet(f1, 0.3, 0.05, 0.3); b = shift(mallet(f2, 0.3, 0.09, 0.3), 0.07, len(t))
    k = lp(noise(0.3), 2800, 2) * exp_env(t, 0.003, 0.0004) * 0.35 + shift(lp(noise(0.3), 2800, 2) * exp_env(t, 0.003, 0.0004) * 0.25, 0.07, len(t))
    return wid(fade_out(lp((a * 0.6 + b) * 0.8 + k, 7000, 2), 0.08), 0.2)
emit2('toggle_on', toggle(True), 'toggle', note='toggle switched on: two soft wood notes rising E5 to A5')
emit2('toggle_off', toggle(False), 'toggle', note='toggle switched off: A5 to E5 falling, quieter feeling')

def menu(opening, big=False):
    d = 0.55 if big else 0.32; t = tt(d); n = len(t)
    f = (330 + 380 * np.clip(t / d, 0, 1) ** 0.7) if opening else (700 - 380 * np.clip(t / d, 0, 1) ** 0.7)
    body = sine_sw(f) * swell(n, 0.3 if opening else 0.15) * 0.5
    air = sweep_bp(noise(d), (900 + 2200 * np.clip(t / d, 0, 1)) if opening else (3000 - 2100 * np.clip(t / d, 0, 1)), 1.2) * swell(n, 0.45 if opening else 0.2) * 1.0
    tip = mallet(A5 if opening else E5, d, 0.07, 0.3)
    x = body + air * 0.6 + shift(tip * 0.4, 0.04 if opening else 0.0, n)
    return wid(fade_out(lp(x, 7000, 2), 0.06), 0.3)
emit2('menu_open', menu(True), 'menu', anchor='onset', note='menu opening: small airy pop-up bloom, pitch rising 330 to 700 Hz')
emit2('menu_close', menu(False), 'menu', anchor='onset', note='menu closing: the bloom folds back, softer, falling')

def modal(opening):
    d = 0.7; t = tt(d); n = len(t)
    thud = glide(120, 62, 0.04, d) * exp_env(t, 0.09, 0.002) * (0.7 if opening else 0.5)
    air = sweep_bp(noise(d), (700 + 3000 * np.clip(t / 0.45, 0, 1)) if opening else (3500 - 2600 * np.clip(t / 0.4, 0, 1)), 1.0) * swell(n, 0.4 if opening else 0.12) * 0.55
    glint = mallet(A5, d, 0.14, 0.3) * (0.28 if opening else 0.0) + (shift(mallet(E5 / 2 * 2, d, 0.1, 0.3), 0.0, n) * 0.22 if not opening else 0)
    x = shift(thud, 0.12 if opening else 0.0, n) + air + shift(glint, 0.12 if opening else 0.0, n)
    return wid(fade_out(lp(x, 6500, 2), 0.1), 0.35)
emit2('modal_open', modal(True), 'modal', anchor='peak', note='modal/sheet opening: air swell, then a soft low landing with an A5 glint')
emit2('modal_close', modal(False), 'modal', anchor='onset', note='modal closing: low tap, air drawn back')

for i, (f, nm) in enumerate([(Cs6, 'C#6'), (E6, 'E6'), (A5, 'A5')]):
    t = tt(0.25); x = mallet(f, 0.25, 0.045, 0.4) + lp(noise(0.25), 3000, 2) * exp_env(t, 0.0025, 0.0004) * 0.4 + glide(260, 190, 0.01, 0.25) * exp_env(t, 0.016, 0.001) * 0.3
    emit2(f'dropdown_select_{i + 1}', wid(fade_out(lp(x, 7500, 2), 0.06), 0.2), 'ui', note=f'dropdown option chosen: short wood tick with a {nm} note (3 variations)')

# ---------------------------------------------------------------- app windows
def window_open():
    d = 1.1; t = tt(d); n = len(t); u = t / d
    air = sweep_bp(noise(d), 500 * (9.0 ** np.clip(u / 0.5, 0, 1)), 0.9) * swell(n, 0.4) ** 1.3
    air2 = 0.0
    notes = np.zeros(n)
    for k, (f, t0, a) in enumerate([(A5, 0.20, 0.5), (E6, 0.27, 0.42), (A6, 0.34, 0.3), (Cs6, 0.31, 0.28)]):
        notes += shift(bell_glass(f, d, 0.35, (1, 2.0, 3.0), (1, 0.25, 0.08), 0.02) * a, t0, n)
    thud = shift(glide(100, 58, 0.05, d) * exp_env(t, 0.12, 0.002) * 0.5, 0.2, n)
    L = pan(lp(air, 6500, 2) * 0.9, np.linspace(-0.2, 0.2, n))
    x = L + pan(notes * 0.35, 0.0) + pan(thud, 0.0)
    return fade_out(room(x, 0.28, 0.9, 9000, 300, 21), 0.25)
emit2('window_open', window_open(), 'window', anchor='peak', note='macOS-like window opening: airy bloom swelling 0.5-4.5 kHz, three soft glass notes (A5 E6 A6), soft landing at 0.2 s')

def window_place(i):
    r = R(700 + i); d = 0.35; t = tt(d); n = len(t)
    thud = glide(96 + 8 * i, 54, 0.03, d) * exp_env(t, 0.07, 0.0015) + lp(noise(d), 700 + 100 * i, 2) * exp_env(t, 0.012, 0.0008) * 0.5
    tip = lp(noise(d), 3200, 2) * exp_env(t, 0.0025, 0.0004) * 0.25
    return wid(fade_out(thud + tip, 0.1), 0.25)
for i in range(3): emit2(f'window_place_{i + 1}', window_place(i), 'place', note='window placed on a surface: soft low thud with felt tip (3 variations, 96-112 Hz)')

def pane_slide():
    d = 1.1; t = tt(d); n = len(t); u = t / d
    cloth = lp(sweep_bp(noise(d), 700 + 1100 * np.sin(np.pi * np.clip(u, 0, 1)), 0.8), 3600, 3) * swell(n, 0.4) ** 1.2
    low = lp(noise(d), 260, 2) * swell(n, 0.4) * 0.8
    land = shift(glide(88, 52, 0.04, 0.4) * exp_env(tt(0.4), 0.09, 0.002) * 0.6, 0.66, n)
    x = pan(cloth, np.linspace(0.5, -0.1, n)) + pan(low, 0.0) * 0.5 + pan(land, -0.05)
    return fade_out(room(x, 0.1, 0.4, 5000, 200, 22), 0.15)
emit2('pane_slide', pane_slide(), 'pane', anchor='peak', note='browser pane sliding in: cloth/air slide that decelerates into a soft landing thud at 0.7 s')

# ---------------------------------------------------------------- web page assembling: wooden / marimba placements rising in A major
BLK = [A4, B4, Cs5, E5, Fs5, A5, B5, Cs6]
for i, f in enumerate(BLK):
    r = R(800 + i); d = 0.8; t = tt(d)
    x = mallet(f, d, 0.20 - 0.01 * i, 0.55) + lp(noise(d), 1800, 2) * exp_env(t, 0.004, 0.0006) * 0.35 + shift(glide(180, 120, 0.02, d) * exp_env(t, 0.02, 0.001) * 0.18, 0.0, len(t))
    emit2(f'block_{i + 1}', room(stereo(fade_out(lp(x, 8000, 2), 0.2), 0.2), 0.18, 0.5, 7000, 300, 800 + i), 'block',
          note=f'page block placed: marimba/wood bar {["A4", "B4", "C#5", "E5", "F#5", "A5", "B5", "C#6"][i]} (play 1..8 in order for a rising scale as the page assembles)')
t = tt(1.5); chord = sum(mallet(f, 1.5, 0.35, 0.4) * a for f, a in [(A5, 1), (Cs6, 0.8), (E6, 0.7), (A6, 0.55)])
emit2('block_done', room(stereo(fade_out(chord, 0.4), 0.2), 0.3, 0.9, 8000, 300, 809), 'block', note='the page is complete: A major marimba chord A5 C#6 E6 A6, rolled together')

# ---------------------------------------------------------------- text being written: quiet pencil grain with a faint shimmer
def pencil(d, strokes, seed):
    r = R(seed); t = tt(d); n = len(t); env = np.zeros(n)
    for k in range(strokes):
        c = (k + 0.5) / strokes * d * 0.92 + 0.04 + r.uniform(-0.03, 0.03); w = d / strokes * r.uniform(0.42, 0.6)
        env += np.exp(-0.5 * ((t - c) / (w * 0.5)) ** 2) * r.uniform(0.6, 1.0)
    g = grains(d, 170 * env + 5, 1500, 6000, 0.0012, seed, 0.45)
    g = bp(g, 1500, 5500, 2)
    sh = np.zeros(n)
    for k in range(int(d * 5)):
        f = r.choice([A6, E6 * 2, Cs7, E7]) ; sh += shift(ring(tt(0.22), f, 0.05, 0.004) * r.uniform(0.04, 0.1), r.uniform(0.0, d - 0.25), n)
    x = g * np.clip(env, 0, 1) ** 0.5 + sh * np.clip(lp(env, 40, 1) * 3, 0, 1)
    return pan(fade_out(fade_in(x, 0.02), 0.08), np.linspace(-0.25, 0.25, n) * (1 if seed % 2 else -1))
for i, (d, s) in enumerate([(0.7, 3), (1.0, 4), (1.3, 5), (0.9, 6), (0.6, 2), (1.1, 5)]): emit2(f'pencil_{i + 1}', pencil(d, s, 900 + i), 'write', anchor='peak', note=f'a line of text being written: soft pencil/granular shimmer, {d} s (6 lengths)')

# ---------------------------------------------------------------- old text flipping to new: five different turns
def clack(t0, n, f, a, r):
    t = tt(0.07)
    c = bp(noise(0.07), 900, 4200, 2) * exp_env(t, 0.004, 0.0003) * 0.7 + ring(t, f, 0.008, 0.0004) * 0.55 + lp(noise(0.07), 500, 2) * exp_env(t, 0.006, 0.0004) * 0.3
    return shift(c * a, t0, n)
def splitflap(i, k):
    r = R(1000 + i); d = 0.9; n = int(d * SR); x = np.zeros(n)
    ts = np.cumsum(np.r_[0.01, r.uniform(0.032, 0.05, k - 1)])
    for j, tk in enumerate(ts): x += clack(tk, n, 520 + 150 * r.random() + 40 * (j % 3), 0.5 + 0.5 * r.random() * (1 - j / (k * 1.5)), r)
    x += clack(ts[-1] + 0.07, n, 480, 1.0, r) * 0.9
    return pan(fade_out(lp(x, 6500, 2), 0.2), np.linspace(-0.12, 0.12, n))
emit2('flip_splitflap_1', splitflap(0, 9), 'flip', note='split-flap board: 9 soft clacks, the last one heavier (old text drops to new)')
emit2('flip_splitflap_2', splitflap(1, 6), 'flip', note='split-flap board, shorter: 6 clacks')

for i, (sid, a, b) in enumerate([('home-page-01', 0.0, 1.0), ('ui-journal-page-02', 0.0, 1.1), ('home-page-01', 0.55, 1.6)]):
    emit2(f'flip_page_{i + 1}', real(sid, a, b, 110, 9500, 0.02, gate=0.04), 'flip', note=f'old text turned like a book page (real page-turn recording, variation {i + 1}/3)', source=f'kaino.dev SFX library {sid} (CC0), sliced, de-noised and filtered by tools/make_sfx.py')

def cloth_turn(i):
    r = R(1100 + i); d = 0.55 + 0.1 * i; t = tt(d); n = len(t); u = t / d
    mod = lp(noise(d), 70, 1) * 14 + 0.6
    x = lp(sweep_bp(noise(d), 450 + 900 * np.sin(np.pi * u), 0.7), 3200, 3) * np.clip(mod, 0, 1.4) * swell(n, 0.38) ** 1.3
    x += lp(noise(d), 220, 2) * swell(n, 0.4) * 0.5
    x += shift(glide(110, 70, 0.02, 0.2) * exp_env(tt(0.2), 0.05, 0.002) * 0.4, d * 0.62, n)
    return pan(fade_out(x, 0.1), np.linspace(-0.3, 0.3, n))
emit2('flip_cloth_1', cloth_turn(0), 'flip', anchor='peak', note='cloth turning over: grainy low-mid rustle and a soft fold-over landing')
emit2('flip_cloth_2', cloth_turn(1), 'flip', anchor='peak', note='cloth turn, a little longer')

for i, (a, b) in enumerate([(0.0, 0.26), (0.40, 0.70), (0.72, 1.0)]):
    emit2(f'flip_flick_{i + 1}', real('home-page-02', a, b, 140, 8500, 0.015, gate=0.05, tail=0.05), 'flip', note=f'quick thumb-flick through page edges (real recording, variation {i + 1}/3)', source='kaino.dev SFX library home-page-02 (CC0), sliced, de-noised and filtered by tools/make_sfx.py')

for i, (sid, a, b) in enumerate([('cas-card-flip-03', 0.0, 0.58), ('cas-card-flip-01', 0.0, 0.37), ('cas-card-flip-01', 0.37, 0.8)]):
    emit2(f'flip_card_{i + 1}', real(sid, a, b, 120, 8000, 0.02, gate=0.03, tail=0.05), 'flip', note=f'index card flipped over: crisp card snaps (real recording, variation {i + 1}/3)', source=f'kaino.dev SFX library {sid} (CC0), sliced and filtered by tools/make_sfx.py')

# ---------------------------------------------------------------- awkward / error, humorous but muted
def awkward(f1, f2, gap, i, wob=0.0):
    d = 0.9; t = tt(d); n = len(t); r = R(1200 + i)
    def note(f, dd):
        tt_ = tt(dd); v = 1 + wob * 0.012 * np.sin(2 * np.pi * 5.5 * tt_) ; ph = 2 * np.pi * np.cumsum(f * v) / SR
        return (np.sin(ph) + 0.35 * np.sin(2 * ph) * np.exp(-tt_ / 0.06)) * exp_env(tt_, 0.16, 0.006)
    x = note(f1, d) + shift(note(f2, d), gap, n) * 0.95
    x += (lp(noise(d), 900, 2) * exp_env(t, 0.006, 0.001) * 0.3) + shift(lp(noise(d), 700, 2) * exp_env(t, 0.006, 0.001) * 0.3, gap, n)
    return wid(fade_out(lp(x, 2200, 2), 0.2), 0.3)
emit2('error_awkward_1', awkward(E5, 466.16, 0.19, 1), 'err', note='awkward "uh-oh": muted two-note fall E5 to Bb4 (a tritone off the key), felt-soft')
emit2('error_awkward_2', awkward(Cs5 * 2, 783.99, 0.17, 2, 1.0), 'err', note='awkward note, second flavour: C#6 sags to G5 with a wobble')
emit2('error_awkward_3', awkward(A4, 349.23, 0.24, 3), 'err', note='awkward note, lower and slower: A4 to F4, a dull "hm"')

# ---------------------------------------------------------------- success chimes (3 pitches) and notification bells
for i, (f, nm) in enumerate([(A5, 'A5'), (Cs6, 'C#6'), (E6, 'E6')]):
    x = bell_glass(f, 1.8, 0.45) + shift(bell_glass(f * 2, 1.8, 0.3) * 0.22, 0.0, int(1.8 * SR))
    emit2(f'chime_{i + 1}', room(stereo(fade_out(x, 0.5), 0.3), 0.3, 1.0, 9000, 300, 1300 + i), 'chime', note=f'success chime, single glass bell on {nm} (3 pitches: use 1 -> 2 -> 3 for rising successes)')
def bell(seq, i, tau=0.5, d=2.2):
    n = int(d * SR); x = np.zeros(n)
    for f, t0, a in seq: x += shift(bell_glass(f, d, tau, (1, 2.76, 5.4), (1, 0.18, 0.05), 0.001) * a, t0, n)
    return room(stereo(fade_out(x, 0.6), 0.3), 0.32, 1.1, 8500, 300, 1400 + i)
emit2('bell_1', bell([(A5, 0, 1)], 1), 'bell', note='notification bell: one warm A5 ding')
emit2('bell_2', bell([(E6, 0, 0.85), (A6, 0.16, 1.0)], 2, 0.4), 'bell', note='notification bell: E6 then A6, an open fourth up')
emit2('bell_3', bell([(Cs6, 0, 0.9), (E6, 0.12, 1.0)], 3, 0.4), 'bell', note='notification bell: C#6 then E6, a minor third up')
emit2('bell_4', bell([(A5, 0, 0.8), (E5, 0.2, 0.8), (A5, 0.4, 1.0)], 4, 0.35), 'bell', note='notification bell: soft three-note A5 E5 A5 knock')

# ---------------------------------------------------------------- glass tiles touching (real glass clinks, retuned onto A major)
for i, (sid, a, b) in enumerate([('home-toast-01', 0.0, 0.275), ('home-toast-01', 0.275, 0.525), ('home-toast-01', 0.525, 0.775), ('home-toast-02', 0.0, 0.455)]):
    x = real(sid, a, b, 700, 9000, 0.02, tune=(1500, 7000), tail=0.06)
    emit2(f'glass_touch_{i + 1}', pan(x, (i - 1.5) * 0.15), 'glass', note=f'two glass tiles touch: short clink, resampled onto an A-major tone (variation {i + 1}/4)', source=f'kaino.dev SFX library {sid} (CC0), sliced, retuned and filtered by tools/make_sfx.py')

# ---------------------------------------------------------------- liquid merge / blob join
def blob(i):
    r = R(1500 + i); d = 0.9; t = tt(d); n = len(t)
    f = 260 + 520 * (1 - np.exp(-t / 0.11)) * (1 + 0.02 * np.sin(2 * np.pi * 7 * t))
    body = sine_sw(f) * swell(n, 0.12) ** 1.0 * np.exp(-t / 0.35)
    f2 = 190 + 410 * (1 - np.exp(-t / 0.13)); b2 = shift(sine_sw(f2) * np.exp(-t / 0.3) * 0.6, 0.05, n)
    wet = bp(noise(d), 800, 3200, 2) * exp_env(t, 0.06, 0.01) * 0.12 * (1 + 0.5 * np.sin(2 * np.pi * 32 * t))
    gl = shift(bell_glass([A5, E6][i % 2], d, 0.3, (1, 2.0), (1, 0.2), 0.02) * 0.14, 0.2, n)
    x = body + b2 * 0.7 + wet + gl
    return fade_out(room(stereo(lp(x, 5500, 2), 0.3), 0.3, 0.8, 7000, 250, 1500 + i), 0.25)
emit2('blob_merge_1', blob(0), 'blob', anchor='peak', note='two liquid blobs join: soft rising bubble glide 260 to 780 Hz with a watery sheen and a faint A5 glass note')
emit2('blob_merge_2', blob(1), 'blob', anchor='peak', note='blob join, second flavour (E6 sheen)')

# ---------------------------------------------------------------- a drop landing in a water glass
def water_glass(i):
    r = R(1600 + i); d = 1.3; t = tt(d); n = len(t); fN = [Cs5, E5, A4, Fs5][i] * 2
    plop = sine_sw(fN * (1 + 0.55 * (1 - np.exp(-t / 0.014)) - 0.2)) * exp_env(t, 0.09, 0.0008) * 0.7
    ringg = sum(ring(t, f * (1 + 0.003 * k), 0.30 / (1 + k * 0.7), 0.0006) * a for k, (f, a) in enumerate([(2210 * (1 + 0.02 * i), 0.22), (3420 * (1 + 0.02 * i), 0.12), (5750, 0.05)]))
    splash = hp(lp(noise(d), 8000, 2), 3000) * exp_env(t, 0.006, 0.0004) * 0.25
    x = plop + ringg + splash + shift(sine_sw(fN * 1.5 * (1 + 0.3 * np.exp(-t / 0.02))) * exp_env(t, 0.06, 0.0008) * 0.18, 0.15, n)
    return fade_out(room(stereo(x, 0.3), 0.35, 1.0, 8500, 350, 1600 + i), 0.3)
for i in range(4): emit2(f'water_glass_{i + 1}', water_glass(i), 'water', note=f'a drop lands in a glass of water: bubble plop + hollow glass ring ({["C#6", "E6", "A5", "F#6"][i]}), 4 variations')

# ---------------------------------------------------------------- glass bead bounces
def bead(i, f=None):
    f = f or [E6, A6, Cs6 * 2, A5 * 2, E6][i]; d = 0.7; t = tt(d); n = len(t)
    x = hp(noise(d), 3500) * exp_env(t, 0.0012, 0.0002) * 0.5 + bell_glass(f, d, 0.12, (1, 2.32, 4.1), (1, 0.4, 0.15), 0.0002) + glide(300 + 30 * i, 180, 0.006, d) * exp_env(t, 0.012, 0.0006) * 0.35
    return room(stereo(x), 0.18, 0.5, 9000, 300, 1700 + i)
for i in range(5): emit2(f'bead_bounce_{i + 1}', fade_out(bead(i), 0.2), 'bead', note=f'one glass bead hitting a hard surface: tick + ring on {["E6", "A6", "C#7", "A6", "E6"][i]} (5 variations)')
def bead_bounce_seq():
    d = 2.2; n = int(d * SR); y = np.zeros((n, 2)); tk = 0.0; gap = 0.42; k = 0
    while gap > 0.03 and tk < d - 0.2:
        b = bead(k % 5, [E6, A6, Cs7, A6, E6][k % 5])[:int(0.5 * SR)] * (0.86 ** k)
        i0 = int(tk * SR); m = min(len(b), n - i0); y[i0:i0 + m] += b[:m]
        tk += gap; gap *= 0.74; k += 1
    return fade_out(y, 0.2)
emit2('bead_bounce_seq', bead_bounce_seq(), 'bead', note='a bead bouncing and settling: 9 bounces, gaps shrinking 420 to 40 ms, each quieter')

# ---------------------------------------------------------------- Dock bounce
def dock(hops, i):
    d = 1.4; n = int(d * SR); y = np.zeros(n); tk = 0.0; gap = 0.34
    for k in range(hops):
        t = tt(0.3); a = 0.8 ** k
        f = 215 * (1 + 0.12 * k) * 1.0
        b = glide(f * 1.45, f, 0.03, 0.3) * exp_env(t, 0.06, 0.003) * 0.9 + lp(noise(0.3), 700, 2) * exp_env(t, 0.008, 0.001) * 0.4 + ring(t, A5 if k % 2 == 0 else E5 * 2, 0.04, 0.001) * 0.07
        y += shift(b * a, tk, n); tk += gap * (0.78 ** k)
    return wid(fade_out(lp(y, 3800, 2), 0.25), 0.3)
emit2('dock_bounce_1', dock(3, 0), 'dock', note='Dock icon asking for attention: three round soft hops, each lower and quieter (pitch 215 Hz)')
emit2('dock_bounce_2', dock(2, 1), 'dock', note='Dock icon: two hops')

# ---------------------------------------------------------------- camera moves: four distinct colours, several lengths
def air_move(d, lo, hi, q, seed, peak_at=0.45):
    t = tt(d); n = len(t); u = t / d; nz = R(seed).standard_normal(n)
    fc = lo * (hi / lo) ** (np.clip(u / peak_at, 0, 1) ** 0.9)
    x = (sweep_bp(nz, fc, q) + 0.4 * sweep_bp(nz, fc * 1.7, q * 1.5)) * swell(n, peak_at) ** 1.4
    return fade_out(fade_in(stereo(lp(x, 5800, 3), 0.5), 0.02), min(0.2, d * 0.25))
for nm, d, lo, hi, s in [('s', 0.7, 1300, 4200, 1801), ('m', 1.4, 1000, 4800, 1802), ('l', 2.6, 800, 5200, 1803)]:
    emit2(f'air_soft_{nm}', air_move(d, lo, hi, 1.1, s), 'air', anchor='peak', note=f'soft air for a camera move, {d} s: band-passed breath, gently brightening to the peak and falling away')
def cloth_move(d, seed):
    t = tt(d); n = len(t); u = t / d; r = R(seed); nz = r.standard_normal(n)
    mod = np.clip(lp(r.standard_normal(n), 55, 1) * 12 + 0.7, 0.1, 1.5)
    x = sweep_bp(nz, 350 + 650 * np.sin(np.pi * np.clip(u, 0, 1) ** 0.9), 0.65) * mod * swell(n, 0.45) ** 1.2 + lp(nz, 180, 2) * swell(n, 0.45) * 0.7
    return fade_out(fade_in(pan(lp(x, 3400, 3), np.linspace(-0.3, 0.3, n)), 0.03), 0.2)
emit2('cloth_move_s', cloth_move(0.9, 1811), 'cloth', anchor='peak', note='camera move, cloth colour 0.9 s: grainy low-mid fabric glide')
emit2('cloth_move_m', cloth_move(1.7, 1812), 'cloth', anchor='peak', note='camera move, cloth colour 1.7 s')
def sub_swell(d=2.6):
    t = tt(d); n = len(t); e = swell(n, 0.62) ** 1.5
    x = sine_sw(55 * (1 + 0.04 * (1 - np.exp(-t / 0.8)))) * e + 0.4 * sine_sw(110 * (1 + 0.04 * (1 - np.exp(-t / 0.8)))) * e + lp(noise(d), 180, 2) * e * 0.7 + 0.12 * sine_sw(A4 * 2 * np.ones(n)) * e ** 2
    return fade_out(fade_in(stereo(lp(x, 900, 2), 0.2), 0.05), 0.4)
emit2('sub_swell', sub_swell(), 'sub', anchor='peak', duck_db=1.5, note='low sub swell 2.6 s (A1 55 Hz + octave + soft rumble): for a big slow move or a weight shift; peak 1.6 s')
def breath_rev(d=1.8):
    r = R(1821); n = int(d * SR); t = tt(d)
    nz = r.standard_normal(n); f1 = 900 + 400 * np.exp(-t / 0.5)
    ex = sweep_bp(nz, f1, 1.6) * 1.0 + 0.5 * sweep_bp(nz, f1 * 2.6, 2.0) + 0.2 * lp(nz, 400, 2)
    ex *= (np.exp(-t / 0.28) * (1 - np.exp(-t / 0.05)))
    y = ex[::-1].copy(); y = np.r_[y[:int(0.88 * n)] * 1.0, y[int(0.88 * n):]] 
    return fade_out(fade_in(stereo(lp(y, 5200, 3), 0.4), 0.05), 0.012)
emit2('breath_reverse', breath_rev(), 'breath', anchor='end', note='reversed breath 1.8 s: an inhale that builds to the very end (voice-like formants 0.9 / 2.3 kHz); the transient is the last sample: end of the move')
def whip(d=0.55):
    t = tt(d); n = len(t); u = t / d; nz = R(1831).standard_normal(n)
    fc = 7000 * (1500 / 7000) ** np.clip(u / 0.7, 0, 1)
    x = sweep_bp(nz, fc, 1.4) * (np.sin(np.pi * np.clip(u, 0, 1)) ** 2.5) + 0.25 * hp(nz, 8000) * (np.sin(np.pi * u) ** 4)
    return fade_out(pan(lp(x, 8000, 2), np.linspace(-0.8, 0.8, n)), 0.1)
emit2('whip_pass', whip(), 'whip', anchor='peak', note='fast whip pass 0.55 s: bright noise falling 7 to 1.5 kHz, panned hard left to right (a whip pan, a thing flying past)')
def spin(d=1.6):
    t = tt(d); n = len(t); u = t / d
    f = 110 * (1 + 1.0 * np.sin(0.5 * np.pi * np.clip(u / 0.55, 0, 1)) ** 1.0) * np.where(u > 0.55, 1 - 0.55 * (np.clip(u - 0.55, 0, None) / 0.45) ** 1.5, 1)
    ph = np.cumsum(f) / SR * 2 * np.pi
    tone = sum(np.sin(h * ph) / h ** 1.3 for h in range(1, 8))
    air = sweep_bp(noise(d), f * 7, 1.2) * 0.8
    am = 1 + 0.18 * np.sin(2 * np.pi * np.cumsum(f * 0.5) / SR)
    x = lp((tone * 0.5 + air) * am, 2600, 2) * swell(n, 0.5) ** 1.3
    return fade_out(fade_in(stereo(x, 0.5), 0.03), 0.2)
emit2('spin_whirr', spin(), 'spin', anchor='peak', note='turning on its axis, 1.6 s: soft bearing/fan whirr rising A2 110 to A3 220 Hz and relaxing; for the window spin')

# ---------------------------------------------------------------- paper
def paper_fold(i):
    r = R(1900 + i); d = 0.7; t = tt(d); n = len(t)
    slide = bp(noise(d), 1500, 7000, 2) * swell(n, 0.3) ** 1.5 * (t < 0.3) * 0.5
    c0 = 0.28 + 0.03 * i
    crease = bp(noise(d), 1200, 4500, 2) * exp_env(t, 0.012, 0.0006) + ring(t, 3100 + 250 * i, 0.008, 0.0004) * 0.25 + lp(noise(d), 500, 2) * exp_env(t, 0.03, 0.002) * 0.5
    x = slide + shift(crease, c0, n) * 0.9
    x += shift(bp(noise(0.3), 900, 3500, 2)[:] * exp_env(tt(0.3), 0.03, 0.01) * 0.25, c0 + 0.12, n)
    return pan(fade_out(x, 0.15), (i - 0.5) * 0.2)
emit2('paper_fold_1', paper_fold(0), 'paper', anchor='peak', note='sheet folded in half: a slide then a soft crease')
emit2('paper_fold_2', paper_fold(1), 'paper', anchor='peak', note='sheet folded, second take')
def crumple(i):
    d = 1.0 + 0.2 * i; env = np.exp(-tt(d) / 0.35) * (1 - np.exp(-tt(d) / 0.03))
    g = grains(d, 260 * env + 6, 800, 5000, 0.0014, 2000 + i, 0.9)
    g = bp(g, 700, 6500, 2) + lp(grains(d, 60 * env + 2, 200, 600, 0.004, 2010 + i, 0.8), 800, 2) * 0.6
    return pan(fade_out(g * env ** 0.4, 0.2), np.linspace(-0.2, 0.2, len(env)))
emit2('paper_crumple_1', crumple(0), 'paper', anchor='onset', note='sheet screwed into a ball: grainy crackle thinning out over 1 s')
emit2('paper_crumple_2', crumple(1), 'paper', anchor='onset', note='sheet crumpled, longer 1.2 s')
for i, (sid, a, b) in enumerate([('home-page-01', 0.8, 1.6), ('ui-journal-page-01', 0.0, 1.0), ('ui-journal-page-03', 0.3, 1.2)]):
    emit2(f'page_turn_{i + 1}', real(sid, a, b, 110, 9500, 0.03, gate=0.04), 'paper', note=f'page of a book turned over and laid down (real recording, variation {i + 1}/3)', source=f'kaino.dev SFX library {sid} (CC0), sliced, de-noised and filtered by tools/make_sfx.py')
for i, (sid, a, b) in enumerate([('home-paper-01', 0.3, 1.2), ('home-paper-02', 0.2, 1.1)]):
    emit2(f'sheet_slide_{i + 1}', real(sid, a, b, 130, 9000, 0.05, gate=0.05), 'paper', anchor='peak', note=f'a sheet slides over a desk (real paper rustle recording, variation {i + 1}/2)', source=f'kaino.dev SFX library {sid} (CC0), sliced, de-noised and filtered by tools/make_sfx.py')
def stamp_soft(i):
    r = R(2100 + i); d = 0.8; t = tt(d); n = len(t)
    thump = glide(130 - 12 * i, 62, 0.03, d) * exp_env(t, 0.09, 0.0012) * 1.0
    pad = lp(noise(d), 1100, 2) * exp_env(t, 0.025, 0.001) * 1.0 + bp(noise(d), 1500, 5000, 2) * exp_env(t, 0.007, 0.0006) * 0.5
    wood = ring(t, 410 + 30 * i, 0.03, 0.0008) * 0.28
    return wid(fade_out(lp(thump + pad + wood, 6000, 2), 0.25), 0.25)
for i in range(3): emit2(f'stamp_soft_{i + 1}', stamp_soft(i), 'stamp', note='rubber stamp pressed on paper: soft low thump with a damp paper slap and wood-handle knock (3 variations)')

# ---------------------------------------------------------------- emoji patter (light plastic / felt) and tap
def emoji_tap(i, f=None):
    r = R(2200 + i); f = f or [A6, E6, Cs7, Fs6 * 2, B6, E7][i % 6]; d = 0.12; t = tt(d)
    x = ring(t, f * 0.5, 0.006, 0.0003) * 0.45 + ring(t, f, 0.003, 0.0002) * 0.25 + lp(noise(d), 2500, 2) * exp_env(t, 0.0022, 0.0004) * 0.5 + glide(210, 160, 0.006, d) * exp_env(t, 0.008, 0.0006) * 0.4
    return lp(x, 6500, 2)
for i in range(6): emit2(f'emoji_tap_{i + 1}', pan(fade_out(emoji_tap(i), 0.03), (i - 2.5) * 0.15), 'emoji', note='one small emoji tile landing: light plastic/felt tap (6 variations)')
def patter(d, density, seed):
    r = R(seed); n = int(d * SR); y = np.zeros((n, 2)); tk = 0.0; k = 0
    while tk < d - 0.1:
        lvl = np.sin(np.pi * tk / d) ** 0.8; rate = density * (0.25 + lvl)
        b = pan(emoji_tap(int(r.integers(0, 6))) * r.uniform(0.35, 1.0) * (0.4 + 0.6 * lvl), r.uniform(-0.8, 0.8))
        i0 = int(tk * SR); m = min(len(b), n - i0); y[i0:i0 + m] += b[:m]
        tk += r.exponential(1 / rate) * 0.8 + 0.01; k += 1
    return fade_out(y, 0.15)
emit2('emoji_patter_1', patter(1.2, 26, 2301), 'emoji', anchor='peak', note='a quick shower of emoji tiles landing, 1.2 s: swells and thins out')
emit2('emoji_patter_2', patter(2.0, 20, 2302), 'emoji', anchor='peak', note='emoji rain, 2.0 s, sparser')
emit2('emoji_patter_3', patter(0.8, 30, 2303), 'emoji', anchor='peak', note='short emoji patter 0.8 s')

# ---------------------------------------------------------------- counters
for i, f in enumerate([A5, Cs6, E6, Fs6 * 1.0]):
    t = tt(0.12); x = mallet(f, 0.12, 0.022, 0.25) + lp(noise(0.12), 3500, 2) * exp_env(t, 0.0015, 0.0003) * 0.3
    emit2(f'counter_tick_{i + 1}', wid(fade_out(x, 0.03), 0.1), 'counter', note=f'number counter tick, tiny marimba tick on {["A5", "C#6", "E6", "F#6"][i]}; play 1-4 in any order while the numbers run')
x = np.zeros(int(0.9 * SR)); t = tt(0.9)
x += mallet(A5, 0.9, 0.05, 0.25) + shift(bell_glass(A6, 0.9, 0.22, (1, 2.0), (1, 0.1), 0.001) * 0.8, 0.045, len(t)) + glide(180, 110, 0.02, 0.9) * exp_env(t, 0.05, 0.002) * 0.5
emit2('counter_settle', room(stereo(fade_out(x, 0.3), 0.2), 0.2, 0.6, 8000, 300, 2400), 'counter', note='the number lands on its final value: tick, soft low thud and an A6 glass note')

# ---------------------------------------------------------------- dictionary look-up: riffling index cards (real), check ticks
for i, (sid, a, b) in enumerate([('cas-card-shuffle-02', 0.0, 0.8), ('cas-card-shuffle-02', 0.9, 1.9), ('cas-card-shuffle-03', 0.0, 1.0)]):
    emit2(f'index_riffle_{i + 1}', real(sid, a, b, 200, 8000, 0.05, gate=0.03, tail=0.08), 'lookup', anchor='peak', note=f'riffling through index cards, {round(b - a, 1)} s (real recording): term look-up', source=f'kaino.dev SFX library {sid} (CC0), sliced and filtered by tools/make_sfx.py')
for i, f in enumerate([Cs7, A6, E7]):
    t = tt(0.5); x = mallet(f, 0.5, 0.10, 0.2, (3.0, 5.9), (0.15, 0.05)) + lp(noise(0.5), 4500, 2) * exp_env(t, 0.0012, 0.0002) * 0.25
    emit2(f'check_tick_{i + 1}', room(stereo(fade_out(x, 0.15), 0.2), 0.14, 0.4, 8000, 300, 2500 + i), 'check', note=f'check mark ticked: small bright marimba tick, {["C#7", "A6", "E7"][i]}')

# ---------------------------------------------------------------- riser, colour burst
def riser(d=2.0):
    t = tt(d); n = len(t); u = t / d; e = u ** 2.2
    chord = sum(np.sin(2 * np.pi * np.cumsum(f * (0.5 + 0.5 * u ** 0.6)) / SR + k) * a for k, (f, a) in enumerate([(A4, 1), (Cs5 * 1.0, 0.7), (E5, 0.6), (A5, 0.5), (E6, 0.25)]))
    air = sweep_bp(noise(d), 700 * (12 ** u), 1.1)
    x = (chord * 0.28 + air * 0.9 + hp(noise(d), 7000) * 0.06) * e
    return fade_out(fade_in(stereo(lp(x, 9000, 2), 0.5), 0.03), 0.006)
emit2('riser_color', riser(), 'riser', anchor='end', note='colour riser 2.0 s: A-major chord shimmer and bright air rising to the last sample, then play color_burst at the same moment')
def burst(d=1.8):
    t = tt(d); n = len(t)
    x = sum(bell_glass(f, d, 0.55, (1, 2.0, 3.0), (1, 0.3, 0.1), 0.006) * a for f, a in [(A5, 1), (Cs6, 0.8), (E6, 0.7), (A6, 0.55), (Cs7, 0.3)])
    x += glide(110, 55, 0.05, d) * exp_env(t, 0.22, 0.003) * 0.9 + sweep_bp(noise(d), 6500 * np.exp(-t / 0.3) + 800, 0.9) * exp_env(t, 0.18, 0.002) * 0.7
    return fade_out(room(stereo(x, 0.4), 0.4, 1.3, 9000, 300, 2600), 0.5)
emit2('color_burst', burst(), 'burst', anchor='onset', duck_db=2.0, note='the colour floods in: soft A major glass chord (A5 C#6 E6 A6 C#7) with a low bloom and an air flash')

# ---------------------------------------------------------------- power-less problem ambience (12 s, loops)
def dead_amb(d=12.0):
    r = R(2700); n = int(d * SR); t = tt(d)
    hum = 0.5 * np.sin(2 * np.pi * 100 * t) + 0.22 * np.sin(2 * np.pi * 200.6 * t) + 0.09 * np.sin(2 * np.pi * 300.3 * t + 1)
    hum *= 1 + 0.25 * np.sin(2 * np.pi * (1 / 6) * t)                  # sagging, six-second breathing (integer cycles so it loops)
    room_ = lp(r.standard_normal(n), 380, 2) * 0.7 + bp(r.standard_normal(n), 800, 2600, 2) * 0.05
    flick = sine_sw(np.full(n, 5900.0)) * (np.maximum(0, np.sin(2 * np.pi * (1 / 4) * t - 1.0)) ** 8) * 0.012     # a distant failing electronic whine
    x = hum * 0.5 + room_ + flick
    y = np.stack([x, x * 0.92 + 0.08 * np.roll(x, 211)], 1)
    k = int(1.0 * SR); w = np.linspace(0, 1, k)                       # circular cross-fade so the loop has no seam
    y[:k] = y[:k] * w[:, None] + y[-k:] * (1 - w)[:, None]; y = y[:-k]
    return y
def dead_act(d=46.0):
    loop = dead_amb(); k = int(np.ceil(d * SR / len(loop)))
    y = np.tile(loop, (k, 1))[:int(d * SR)]
    u = np.linspace(0, 1, len(y)); g = 0.75 + 0.25 * u ** 2                  # the room gets slightly heavier toward the end of the problem act
    y = y * g[:, None]; y = fade_in(y, 3.0); return fade_out(y, 2.5)
emit2('ambience_dead_46s', dead_act(), 'amb', anchor='onset', t_ev=0.0, note='power-less problem ambience for the whole problem act, 46 s: 100 Hz mains hum sagging, cold room tone, a faint failing whine; fades in over 3 s, out over the last 2.5 s')

# ---------------------------------------------------------------- v3 chapter: parts clicking into a rail, a small machine, scanner, error flag
def rail(kind, i):
    r = R(2800 + i + 10 * ['wood', 'glass', 'ceramic'].index(kind)); d = 0.5; t = tt(d); n = len(t)
    slide = bp(noise(d), 1500, 6000, 2) * (np.clip(t / 0.05, 0, 1) * (t < 0.06)) * 0.2
    t0 = 0.055
    if kind == 'wood':
        f = [Cs5, E5, A4, B4, Fs5, Gs5][i]
        c = mallet(f, d, 0.05, 0.6) + lp(noise(d), 1800, 2) * exp_env(t, 0.004, 0.0004) * 0.6 + ring(t, 1250 + 80 * i, 0.012, 0.0004) * 0.2
    elif kind == 'glass':
        f = [A6, E6 * 2, Cs7, B6, Fs6 * 2, 3520.0][i]; c = bell_glass(f, d, 0.12, (1, 2.32, 4.1), (1, 0.3, 0.1), 0.0003) + hp(noise(d), 4000) * exp_env(t, 0.0012, 0.0002) * 0.3
    else:
        f = [2300, 2600, 2050, 2450, 2150, 2750, 2000, 2350][i]; c = ring(t, f, 0.035, 0.0003) * 0.6 + ring(t, f * 1.62, 0.02, 0.0003) * 0.25 + lp(noise(d), 2600, 2) * exp_env(t, 0.003, 0.0004) * 0.5 + glide(240, 170, 0.01, d) * exp_env(t, 0.02, 0.001) * 0.3
    x = slide + shift(c, t0, n)
    return pan(fade_out(lp(x, 10000, 2), 0.12), (i % 3 - 1) * 0.12)
for kind in ('wood', 'glass', 'ceramic'):
    nv = 8 if kind == 'ceramic' else 6
    for i in range(nv): emit2(f'rail_{kind}_{i + 1}', rail(kind, i), 'rail', anchor='peak', note=f'a {kind} part slides a few millimetres and clicks into the rail (variation {i + 1}/{nv}); transient is the click')
def machine_turn(d=1.8):
    t = tt(d); n = len(t); u = t / d; r = R(2850)
    rate = 11 + 3 * np.sin(np.pi * u)                                 # gear ticks/s
    ph = np.cumsum(rate) / SR; tick_ix = np.where(np.diff(np.floor(ph)) > 0)[0]
    x = np.zeros(n)
    for k, i0 in enumerate(tick_ix):
        c = ring(tt(0.05), 760 + 60 * (k % 3), 0.006, 0.0005) * 0.5 + lp(noise(0.05), 2500, 2) * exp_env(tt(0.05), 0.002, 0.0003) * 0.5
        m = min(len(c), n - i0); x[i0:i0 + m] += c[:m] * (0.7 + 0.3 * r.random())
    hum = sine_sw(np.full(n, 110.0) * (1 + 0.03 * np.sin(np.pi * u))) * 0.25 + sweep_bp(noise(d), np.full(n, 900.0) + 300 * np.sin(np.pi * u), 1.0) * 0.18
    e = swell(n, 0.4) ** 0.8
    return fade_out(fade_in(stereo(lp((x * 0.8 + hum) * e, 5000, 2), 0.4), 0.05), 0.25)
emit2('machine_turn', machine_turn(), 'machine', anchor='onset', note='a small machine turning over, 1.8 s: soft felt gear ticks (11-14/s) over a 110 Hz hum and air; for the tools working')
def machine_handout(d=1.4):
    t = tt(d); n = len(t)
    whir = sweep_bp(noise(d), 600 + 900 * np.clip(t / 0.4, 0, 1), 1.2) * swell(n, 0.25) * 0.6 * (t < 0.55)
    slide = shift(bp(noise(0.4), 1200, 5000, 2) * swell(int(0.4 * SR), 0.4) ** 1.5 * 0.5, 0.3, n)
    land = shift((glide(130, 70, 0.03, 0.4) * exp_env(tt(0.4), 0.08, 0.002) * 0.8 + lp(noise(0.4), 800, 2) * exp_env(tt(0.4), 0.01, 0.001) * 0.4), 0.62, n)
    ping = shift(bell_glass(A6, 0.8, 0.3, (1, 2.0), (1, 0.15), 0.001) * 0.35, 0.64, n)
    x = whir + slide + land + ping
    return fade_out(room(stereo(lp(x, 8500, 2), 0.35), 0.22, 0.7, 8000, 250, 2860), 0.3)
emit2('machine_handout', machine_handout(), 'machine', anchor='peak', note='the machine hands out its result, 1.4 s: whirr, a slide of paper and a soft landing in the tray at 0.62 s with a faint A6 ping')
def scanner(d=1.8, seed=2900):
    t = tt(d); n = len(t); u = t / d; r = R(seed)
    stack = sum(np.sin(2 * np.pi * f0 * t + r.random() * 6) / (k + 1) ** 0.7 for k, f0 in enumerate([A4 * m for m in (1, 1.25, 1.5, 2, 2.5, 3, 4, 5)]))
    fc = 500 * (14.0 ** np.clip(u, 0, 1))
    glassy = sweep_bp(stack + 0.03 * noise(d), fc, 6.0) * 2.0
    air = sweep_bp(noise(d), fc * 1.3, 1.5) * 0.06
    e = np.sin(np.pi * np.clip(u, 0, 1)) ** 1.6
    return fade_out(fade_in(pan(glassy * e + air * e, np.linspace(-0.6, 0.6, n)), 0.03), 0.2)
emit2('scanner_sweep', scanner(), 'scan', anchor='peak', note='scanner reading a page, 1.8 s: a soft glass-light sweep (A-major harmonic stack through a travelling narrow filter), left to right, not sci-fi')
emit2('scanner_sweep_l', scanner(4.4, 2902), 'scan', anchor='peak', note='scanner sweep, long 4.4 s: a slow bar of glass light reading a whole page')
emit2('scanner_sweep_s', scanner(0.9, 2901), 'scan', anchor='peak', note='scanner sweep, short 0.9 s')
def flag_raise(k, d=0.8):
    f_hi, f_lo = [(E5, 466.16), (Cs5, 392.0), (A4, 311.13), (Fs5, 523.25)][k]       # always a tritone: worried, but soft
    t = tt(d); n = len(t)
    flick = sweep_bp(noise(d), 1500 + 2500 * np.clip(t / 0.12, 0, 1), 1.5) * exp_env(t, 0.05, 0.01) * 0.5
    knock = shift(mallet(f_hi, d, 0.07, 0.4) + lp(noise(d), 1500, 2) * exp_env(t, 0.005, 0.0005) * 0.5, 0.11, n)
    low = shift(mallet(f_lo, d, 0.14, 0.2) * 0.55, 0.2, n)
    return wid(fade_out(lp(flick + knock + low, 4500, 2), 0.2), 0.3)
for k, nm in enumerate(['E5 + Bb4', 'C#5 + G4', 'A4 + Eb4', 'F#5 + C5']):
    emit2(f'error_flag_raise_{k + 1}', flag_raise(k), 'flag', anchor='peak', note=f'an error flag is raised: cloth flick, wood knock and a soft tritone underneath ({nm}); muted, not an alarm (4 pitches for a row of flags)')
def flag_resolve(d=1.3):
    t = tt(d); n = len(t)
    clunk = (glide(150, 90, 0.02, d) * exp_env(t, 0.06, 0.001) * 0.6 + lp(noise(d), 900, 2) * exp_env(t, 0.008, 0.001) * 0.4)
    n1 = shift(bell_glass(A5, d, 0.35, (1, 2.0, 3.0), (1, 0.25, 0.08), 0.001) * 0.7, 0.14, n)
    n2 = shift(bell_glass(E6, d, 0.45, (1, 2.0, 3.0), (1, 0.25, 0.08), 0.001) * 0.8, 0.27, n)
    n3 = shift(bell_glass(A6, d, 0.5, (1, 2.0), (1, 0.2), 0.001) * 0.6, 0.27, n)
    return fade_out(room(stereo(clunk + n1 + n2 + n3, 0.3), 0.3, 0.9, 8500, 300, 2950), 0.4)
emit2('error_resolve', flag_resolve(), 'flag', anchor='onset', note='error resolved: a soft clunk (the fix drops in), then A5 and E6+A6 glass notes: relief')

# ---------------------------------------------------------------- tiny bubble pops (beads vanishing)
for i in range(6):
    r = R(3000 + i); d = 0.12; t = tt(d); f = [1500, 1800, 2200, 1650, 2000, 2500][i]
    x = sine_sw(f * (0.55 + 0.45 * (1 - np.exp(-t / 0.004)))) * exp_env(t, 0.014, 0.0006) + lp(noise(d), 4500, 2) * exp_env(t, 0.0012, 0.0002) * 0.15
    emit2(f'bubble_pop_{i + 1}', pan(fade_out(lp(x, 6000, 2), 0.03), (i - 2.5) * 0.12), 'pop', note=f'tiny thin bubble pop, rising chirp towards {f} Hz (6 variations); for beads/bubbles vanishing one by one')

# ---------------------------------------------------------------- glass tiles, tuned scale (glass-on-glass, a rising run)
for i, f in enumerate([A6, B6, Cs7, E7, Fs6 * 2, 3520.0]):
    t = tt(0.9); x = bell_glass(f, 0.9, 0.11, (1, 2.32, 4.1), (1, 0.28, 0.08), 0.0002) + hp(noise(0.9), 3000) * exp_env(t, 0.0015, 0.0002) * 0.3 + ring(t, f * 0.5, 0.04, 0.0004) * 0.2
    emit2(f'glass_tile_{i + 1}', room(stereo(fade_out(lp(x, 11000, 2), 0.3), 0.25), 0.18, 0.5, 9000, 300, 3100 + i), 'glass', note=f'glass tile on glass tile: bright clink on {["A6", "B6", "C#7", "E7", "F#7", "A7"][i]}; play 1 -> 4/6 for a rising run (flying-off tiles, merging logos)')

# ================================================================ round 3: props of the restyled film (parcels, coins, bowls, paper fall, tumbling tiles, colour waves, lens passes)
FAM.update(parcel=-22, coin=-23, bowl=-22, pfall=-20, tumble=-22, wave=-21, lens=-27, tunnel=-22, swirl=-21)
SRC_KAINO = lambda sid: f'kaino.dev SFX library {sid} (CC0), sliced and filtered by tools/make_sfx.py'
# ---- cardboard parcels: dull box thuds (real box recording + a low body), and the tape rustle
for i, (sid, a, b) in enumerate([('home-box-02', 0.30, 0.78), ('home-box-02', 0.69, 1.12), ('home-box-02', 0.85, 1.28), ('home-box-02', 1.17, 1.62)]):
    x = real(sid, a, b, 55, 3200, 0.004, tail=0.08)
    t = tt(len(x) / SR); body = glide(120 - 10 * i, 58, 0.03, len(x) / SR) * exp_env(t, 0.07, 0.001) * 0.9 * np.abs(x).max()
    emit2(f'parcel_thud_{i + 1}', x + body[:len(x)], 'parcel', note=f'cardboard parcel hitting the floor, dull thud (real box recording with a low body, variation {i + 1}/4)', source=SRC_KAINO(sid))
emit2('tape_rustle', real('home-box-01', 0.75, 1.55, 900, 9000, 0.03, gate=0.06, tail=0.1), 'parcel', anchor='peak', note='packing tape peeled and pressed, a dry rustle', source=SRC_KAINO('home-box-01'))
# ---- gold coins: a bright metal ring on an A-major tone, short; plus the arc of a flying coin
COIN_F = [880.0, 987.8, 1108.7, 1318.5, 1480.0]
for i, f in enumerate(COIN_F):
    d = 0.8; t = tt(d); r = R(3100 + i)
    ring_ = (ring(t, f, 0.22, 0.0004) * 1.0 + ring(t, f * 2.76, 0.10, 0.0004) * 0.35 + ring(t, f * 5.4, 0.04, 0.0003) * 0.12 + ring(t, f * 1.5, 0.16, 0.0004) * 0.18)
    click = hp(noise(d), 3500, 2) * exp_env(t, 0.004, 0.0002) * 0.5
    emit2(f'coin_{i + 1}', ring_ + click, 'coin', note=f'small gold coin dropped on a hard surface: bright metal ring on {f:.0f} Hz (A major), variation {i + 1}/5', source='synthesised by tools/make_sfx.py (CC0)')
def coin_arc():
    d = 0.8; t = tt(d); n = len(t); u = t / d
    f = 700 * (1 + 3.2 * u ** 1.5); sw = sine_sw(f) * 0.35 * np.sin(np.pi * np.clip(u * 1.1, 0, 1)) ** 1.5
    air = bp(noise(d), 800, 5200, 2) * np.sin(np.pi * np.clip(u * 1.05, 0, 1)) ** 2 * 0.5
    ring_ = ring(t, 1760, 0.18, 0.001) * 0.0
    return sw * (u < 0.98) + air
emit2('coin_arc', coin_arc(), 'coin', anchor='peak', note='a coin flies on an arc: rising bright whistle with air, 0.8 s', source='synthesised by tools/make_sfx.py (CC0)')
# ---- bowl / cup thumps: soft ceramic landing
for i, (sid, a, b) in enumerate([('home-cup-02', 0.0, 0.55), ('home-cup-01', 0.0, 0.45)]):
    x = real(sid, a, b, 90, 3600, 0.003, tail=0.1)
    t = tt(len(x) / SR); body = glide(150 - 20 * i, 68, 0.04, len(x) / SR) * exp_env(t, 0.09, 0.001) * 1.1 * np.abs(x).max()
    emit2(f'bowl_thump_{i + 1}', x + body[:len(x)], 'bowl', note=f'ceramic bowl set down on wood, soft round thump (real recording + low body, variation {i + 1}/2)', source=SRC_KAINO(sid))
# ---- a big sheet of paper falling over the lens: air swell, flutter, soft whoomp on the table
def paper_fall(i):
    r = R(3300 + i); d = 1.4; t = tt(d); n = len(t)
    sw = bp(noise(d), 300, 3500, 2) * (np.sin(np.pi * np.clip(t / 0.55, 0, 1)) ** 2) * (t < 0.58) * 0.55
    flut = bp(noise(d), 1500, 7000, 2) * (0.6 + 0.4 * np.sin(2 * np.pi * (9 + 3 * i) * t)) * (np.sin(np.pi * np.clip(t / 0.55, 0, 1)) ** 2) * (t < 0.58) * 0.28
    th = shift(glide(110, 52, 0.05, 0.6) * exp_env(tt(0.6), 0.12, 0.002), 0.55, n) * 1.2 + shift(lp(noise(0.5), 900, 2) * exp_env(tt(0.5), 0.05, 0.003), 0.55, n) * 0.7
    tail_ = shift(bp(noise(0.7), 600, 4500, 2) * exp_env(tt(0.7), 0.15, 0.004), 0.58, n) * 0.3
    return sw + flut + th + tail_
for i in range(2): emit2(f'paper_fall_{i + 1}', paper_fall(i), 'pfall', t_ev=0.56, note=f'a big sheet of paper drops over the lens (airy swell and flutter, 0.55 s) and lands on the table with a soft whoomp; place t on the landing (variation {i + 1}/2)', source='synthesised by tools/make_sfx.py (CC0)')
# ---- thick glass tiles tumbling past the lens, with the clack on the settle
for i, (sid, a, b) in enumerate([('cas-tile-slide-02', 0.0, 1.0), ('cas-tile-slide-03', 0.0, 0.95), ('cas-tile-slide-01', 0.0, 0.62)]):
    x = real(sid, a, b, 120, 9000, 0.004, tune=(1500, 7000), tail=0.1)
    t = tt(len(x) / SR); sw = bp(noise(len(x) / SR), 500, 4000, 2) * np.sin(np.pi * np.clip(t / 0.5, 0, 1)) ** 2 * (t < 0.52) * 0.18 * np.abs(x).max()
    emit2(f'tile_tumble_{i + 1}', x + sw[:len(x)], 'tumble', note=f'a thick glass tile spins through the air and clacks down (real tile recording, tuned, with a passing air swell; variation {i + 1}/3)', source=SRC_KAINO(sid))
# ---- colour wave with a glowing ring: bright airy sweep ending in a glassy ping
for i, f in enumerate([1318.5, 1760.0, 2217.5]):
    d = 1.0; t = tt(d); u = np.clip(t / 0.42, 0, 1)
    fc = 600 + 5200 * u ** 2
    sw = np.zeros_like(t); nz = noise(d)
    for k in range(6): sw += bp(nz, 400 * 1.5 ** k, 400 * 1.5 ** (k + 1), 2) * np.exp(-((np.log(fc) - np.log(400 * 1.5 ** (k + .5))) ** 2) / 0.35)
    sw = sw * np.sin(np.pi * np.clip(t / 0.5, 0, 1)) ** 1.5 * (t < 0.5) * 0.9
    ping = shift(bell_glass(f, 0.7, 0.18) * 0.7, 0.4, len(t))
    emit2(f'wave_ring_{i + 1}', sw / (np.abs(sw).max() + 1e-9) * 0.5 + ping, 'wave', t_ev=0.4, note=f'a colour wave leaves a block with a glowing ring: bright airy sweep rising for 0.4 s, glassy ping on {f:.0f} Hz at 0.4 s (variation {i + 1}/3)', source='synthesised by tools/make_sfx.py (CC0)')
# ---- big words flying through the lens: very short airy pass ending in a soft tick, pitch rising per variation
for i, f in enumerate([880.0, 1108.7, 1318.5, 1760.0]):
    d = 0.3; t = tt(d); u = np.clip(t / 0.15, 0, 1)
    sw = bp(noise(d), 700, 5600, 2) * np.sin(np.pi * u) ** 2 * (t < 0.16) * 0.8
    tick = shift(ring(tt(0.2), f, 0.03, 0.0004) * 0.55 + hp(noise(0.2), 2500, 2) * exp_env(tt(0.2), 0.006, 0.0003) * 0.25, 0.15, len(t))
    emit2(f'lens_tick_{i + 1}', sw * 0.5 + tick, 'lens', t_ev=0.15, note=f'a huge word zooms through the lens (0.15 s airy pass) and lands with a soft tick on {f:.0f} Hz (variation {i + 1}/4)', source='synthesised by tools/make_sfx.py (CC0)')
# ---- diving down a tunnel of cards: steady rising air with paper shimmer, 5.2 s, anchor = start of the rise
def tunnel():
    d = 5.2; t = tt(d); n = len(t); u = t / d; nz = noise(d)
    lo = bp(nz, 180, 900, 2) * 0.6; mid = bp(nz, 700, 3500, 2); hi = bp(nz, 2500, 9000, 2)
    swell = np.sin(np.pi / 2 * np.clip(u / 0.9, 0, 1)) ** 2 * (1 - np.clip((u - 0.9) / 0.1, 0, 1))
    x = (lo * (1 - 0.5 * u) + mid * (0.3 + 0.6 * u) + hi * (0.1 + 0.5 * u ** 2) * (0.7 + 0.3 * np.sin(2 * np.pi * 11 * t))) * swell
    return x / np.abs(x).max() * 0.5
emit2('tunnel_dive', tunnel(), 'tunnel', anchor='onset', t_ev=0.35, note='camera dives through a tunnel of paper cards: a steady airy rush that brightens and swells for 5 s', source='synthesised by tools/make_sfx.py (CC0)')
# ---- everything spirals into one point, ending where the bead pops
def swirl():
    d = 0.9; t = tt(d); u = t / d
    f = 300 * (1 + 7 * u ** 2); sw = sine_sw(f) * 0.25 * (1 + 0.5 * np.sin(2 * np.pi * (6 + 18 * u) * t))
    air = bp(noise(d), 500, 6000, 2) * (u ** 1.4) * (1 + 0.4 * np.sin(2 * np.pi * (5 + 16 * u) * t))
    env = np.sin(np.pi / 2 * u) ** 2 * (1 - np.clip((u - 0.96) / 0.04, 0, 1))
    return (sw + air * 0.55) * env
emit2('swirl_in', swirl(), 'swirl', anchor='end', note='hundreds of cards spiral into one point: rising whirl with a tremolo that speeds up, cuts at the arrival', source='synthesised by tools/make_sfx.py (CC0)')
# ---------------------------------------------------------------- manifest
mp = os.path.join(OUT, 'manifest.json')
man = json.load(open(mp)) if os.path.exists(mp) else {}
man.update(out)
json.dump(man, open(mp, 'w'), indent=1, ensure_ascii=False)
print('wrote', len(out), 'sounds;', len(man), 'in manifest')
