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

# ---------------------------------------------------------------- manifest
mp = os.path.join(OUT, 'manifest.json')
man = json.load(open(mp)) if os.path.exists(mp) else {}
man.update(out)
json.dump(man, open(mp, 'w'), indent=1, ensure_ascii=False)
print('wrote', len(out), 'sounds;', len(man), 'in manifest')
