#!/usr/bin/env python3
"""Build assets/audio/sfx/*.flac (48 kHz stereo 24-bit) + sfx/manifest.json.
Pixabay-licence sources (bundled with the HyperFrames media-use skill) are trimmed/reversed;
everything else is synthesised here (original, released CC0).
Usage: make_sfx.py PIXABAY_MP3_DIR OUT_DIR"""
import sys, json, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
RNG = np.random.default_rng(2026)
PIX, OUT = sys.argv[1], sys.argv[2]

def mp3(name):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{PIX}/{name}', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                       capture_output=True, check=True).stdout
    return np.frombuffer(r, dtype=np.float32).reshape(-1, 2).astype(np.float64)

def bp(x, lo, hi, order=3): return sosfilt(butter(order, [lo, hi], 'bp', fs=SR, output='sos'), x, axis=0)
def lp(x, f, order=3): return sosfilt(butter(order, f, 'lp', fs=SR, output='sos'), x, axis=0)
def hp(x, f, order=3): return sosfilt(butter(order, f, 'hp', fs=SR, output='sos'), x, axis=0)
def tt(d): return np.arange(int(d * SR)) / SR
def noise(d): return RNG.standard_normal(int(d * SR))
def fade(x, a=0.0, b=0.0):
    x = x.copy()
    if a: n = int(a * SR); x[:n] *= (np.sin(np.linspace(0, np.pi / 2, n)) ** 2)[:, None] if x.ndim == 2 else np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    if b: n = int(b * SR); x[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2)[:, None] if x.ndim == 2 else np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    return x
def st(x, width=0.0):
    """mono -> stereo with a little decorrelation (Haas-free, mono-safe)"""
    if x.ndim == 2: return x
    L = x.copy(); R = x.copy()
    if width:
        n = noise(len(x) / SR) ; d = lp(n, 4000) * width * np.abs(x).max() * 0.02
        L = L + d; R = R - d
    return np.stack([L, R], 1)
def place(buf, x, t):
    i = int(round(t * SR)); n = min(len(x), len(buf) - i); buf[i:i + n] += x[:n]
def reverb(x, wet=0.12, tail=0.35, lpf=6000):
    n = int(tail * SR); ir = noise(tail) * np.exp(-np.arange(n) / (0.35 * tail * SR)); ir = lp(ir, lpf)
    ir[0] = 0; y = np.stack([fftconvolve(x[:, c], ir * (1 if c == 0 else -1))[:len(x)] for c in range(2)], 1)
    return x + wet * y * (np.abs(x).max() / (np.abs(y).max() + 1e-9))
def pk_norm(x, db=-3.0): return x * (10 ** (db / 20) / np.abs(x).max())
def env(x, ms=5):
    m = np.abs(x).max(1) if x.ndim == 2 else np.abs(x); n = max(1, int(ms * SR / 1000))
    return np.convolve(m, np.ones(n) / n, 'same')
def onset(x):
    e = env(x, 0.5); thr = 0.12 * e.max(); return int(np.argmax(e > thr)) / SR
def peak(x): return int(np.argmax(env(x, 20))) / SR
def trim_to(x, t_ev, pre=0.010):
    """cut leading silence so the first audible sample sits `pre` s before the event"""
    e = env(x, 0.5); first = int(np.argmax(e > 0.02 * e.max())); a = max(0, first - int(pre * SR)); return x[a:]

out = {}
def emit(name, x, kind, source, gain_db, duck_db=0.0, anchor='onset', note=''):
    x = st(x) if x.ndim == 1 else x
    x = pk_norm(x)
    t_on = onset(x); t_pk = peak(x)
    t = {'onset': t_on, 'peak': t_pk, 'end': len(x) / SR - 0.005}[anchor]
    sf.write(f'{OUT}/{name}.flac', x, SR, subtype='PCM_24')
    out[name] = dict(file=f'{name}.flac', duration_s=round(len(x) / SR, 4), transient_s=round(t, 4), onset_s=round(t_on, 4), peak_s=round(t_pk, 4),
                     anchor=anchor, default_gain_db=gain_db, duck_db=duck_db, source=source, note=note)

# ------------------------------------------------------------------ Pixabay-derived
P = 'Pixabay Content Licence (media-use skill bundle)'
x = mp3('pop.mp3'); x = trim_to(x, 0)[: int(0.5 * SR)]; emit('ui_pop', fade(x, 0, 0.05), 'ui', P + ': pop.mp3', -6, note='trimmed')
x = mp3('click-soft.mp3'); x = trim_to(x, 0)[: int(0.25 * SR)]; emit('ui_tick', fade(x, 0, 0.03), 'ui', P + ': click-soft.mp3', -8)
x = mp3('whoosh-short.mp3'); x = trim_to(x, 0); emit('whoosh_short', fade(x, 0.002, 0.08), 'whoosh', P + ': whoosh-short.mp3', -6, anchor='peak')
c = mp3('whoosh-cinematic.mp3')
x = c[int(1.5 * SR): int(4.4 * SR)]; emit('whoosh_long', fade(x, 0.25, 0.4), 'whoosh', P + ': whoosh-cinematic.mp3 [1.5-4.4 s]', -5, duck_db=1.0, anchor='peak')
x = c[int(2.25 * SR): int(4.3 * SR)][::-1]; emit('whoosh_reverse', fade(x, 0.05, 0.01), 'whoosh', P + ': whoosh-cinematic.mp3 [2.25-4.3 s] reversed', -5, anchor='peak', note='builds to the peak, then a short drop-off')
r = mp3('riser.mp3'); x = r[int(2.0 * SR): int(4.0 * SR)]; emit('riser_2s', fade(x, 0.5, 0.004), 'riser', P + ': riser.mp3 [2.0-4.0 s]', -5, anchor='end', note='climax is the last sample: align picture event with transient_s')

# ------------------------------------------------------------------ synthesised
# stamp: rubber stamp on a wooden desk, weighty
t = tt(1.2); t0 = 0.012
def after(x, t0): y = np.zeros(int(1.2 * SR)); i = int(t0 * SR); y[i:i + len(x)] = x[: len(y) - i]; return y
tb = tt(1.0)
f = 46 + 75 * np.exp(-tb / 0.045); ph = 2 * np.pi * np.cumsum(f) / SR
thump = np.sin(ph) * np.exp(-tb / 0.17) * (1 - np.exp(-tb / 0.0015))
sub = np.sin(2 * np.pi * 34 * tb) * np.exp(-tb / 0.30) * 0.7 * (1 - np.exp(-tb / 0.004))
knock = bp(noise(1.0), 180, 900) * np.exp(-tb / 0.022) * 1.6
slap = lp(noise(1.0), 3200) * np.exp(-tb / 0.0055) * 0.9
tick = hp(noise(1.0), 2500) * np.exp(-tb / 0.0012) * 0.35
room = lp(noise(1.0), 260) * np.exp(-tb / 0.22) * 0.10 * (1 - np.exp(-tb / 0.02))
s = thump * 1.25 + sub + knock + slap + tick + room
s = np.tanh(1.7 * s) / np.tanh(1.7)
s = fade(after(s, t0), 0, 0.15)
emit('stamp', st(s, 0.5), 'impact', 'synthesised (CC0)', 0, duck_db=2.5, note='rubber stamp on wood: 120->46 Hz thump, wood knock, rubber slap, 0.2 s room')

# deep impact: sub boom + noise burst + long lowpassed tail
tb = tt(3.0); f = 38 + 62 * np.exp(-tb / 0.08); ph = 2 * np.pi * np.cumsum(f) / SR
boom = np.sin(ph) * np.exp(-tb / 0.9) * (1 - np.exp(-tb / 0.002))
body = lp(noise(3.0), 900) * np.exp(-tb / 0.12) * 0.9
crack = hp(noise(3.0), 1500) * np.exp(-tb / 0.01) * 0.5
tail = lp(noise(3.0), 160) * np.exp(-tb / 0.75) * 0.35 * (1 - np.exp(-tb / 0.03))
s = np.tanh(1.3 * (boom * 1.2 + body + crack + tail)) / np.tanh(1.3)
y = np.zeros(int(3.0 * SR)); i = int(0.008 * SR); y[i:] = s[: len(y) - i]
emit('impact_deep', fade(st(y, 0.4), 0, 0.5), 'impact', 'synthesised (CC0)', 0, duck_db=3.0, note='sub drop 100->38 Hz, 3 s tail')

# paper slide: textured noise, band moves up, granular modulation
d = 0.7; tb = tt(d); n = noise(d)
lo = bp(n, 900, 2600); hi = bp(n, 3500, 9000)
mod = 0.55 + 0.45 * np.clip(lp(noise(d), 60) / (lp(noise(d), 60).std() + 1e-9) * 0.6, -1, 1)
cross = np.clip((tb - 0.1) / 0.4, 0, 1)
x = (lo * (1 - cross) + hi * cross * 0.7) * mod
e = np.clip(tb / 0.18, 0, 1) ** 1.5 * np.exp(-np.clip(tb - 0.28, 0, None) / 0.17)
emit('paper_slide', st(x * e, 0.3), 'paper', 'synthesised (CC0)', -8, anchor='peak', note='paper dragged across a desk')

# page turn: crackle, swoosh, landing flap at 0.52 s
d = 0.9; tb = tt(d); y = np.zeros(len(tb))
nclk = 160
for k in range(nclk):
    p = RNG.beta(1.4, 2.2) * 0.42; amp = RNG.uniform(0.2, 1.0) * (1 - p / 0.5)
    i = int(p * SR); L = int(0.0015 * SR); y[i:i + L] += amp * RNG.standard_normal(L) * np.hanning(L)
crk = bp(y, 1800, 9000)
sw = bp(noise(d), 700, 4500) * (np.sin(np.pi * np.clip((tb - 0.1) / 0.45, 0, 1)) ** 2) * 0.45
flap_t = 0.52; fl = np.zeros(len(tb)); i = int(flap_t * SR)
f_ = lp(noise(0.12), 700) * np.exp(-tt(0.12) / 0.018) * 1.4 + bp(noise(0.12), 1500, 5000) * np.exp(-tt(0.12) / 0.006) * 0.7
fl[i:i + len(f_)] = f_
x = crk * 1.2 + sw + fl
emit('paper_page_turn', fade(st(x, 0.4), 0.01, 0.08), 'paper', 'synthesised (CC0)', -8, anchor='peak', note='crackle + swoosh + page landing at 0.52 s (peak_s)')
out['paper_page_turn']['transient_s'] = round(flap_t, 4); out['paper_page_turn']['anchor'] = 'landing'

# ceramic bowl set on wood
d = 1.4; tb = tt(d)
def ring(f, t0, amp, dec):
    y = np.zeros(len(tb)); i = int(t0 * SR); r = tb[: len(tb) - i]
    parts = [(1, 1.0, 1.0), (2.32, .55, .70), (4.18, .32, .45), (6.4, .18, .30), (9.1, .10, .2)]
    for ratio, a, dm in parts:
        for det, w in ((0.0, 0.62), (3.0, 0.26)):   # shallow beating = ceramic shimmer
            y[i:] += amp * a * w * np.sin(2 * np.pi * (f * ratio + det) * r) * np.exp(-r / (dec * dm))
    return y
wood = np.zeros(len(tb)); wd = tt(0.1)
k = np.sin(2 * np.pi * 175 * wd) * np.exp(-wd / 0.022) + lp(noise(0.1), 1400) * np.exp(-wd / 0.006) * 0.8
i = int(0.010 * SR); wood[i:i + len(wd)] = k * 0.9
b = ring(1240, 0.010, 0.55, 0.40) * (1 - np.exp(-tb / 0.0006))
set2 = ring(1310, 0.072, 0.16, 0.16); set3 = ring(1350, 0.118, 0.07, 0.10)
w2 = np.zeros(len(tb)); i = int(0.072 * SR); w2[i:i + len(wd)] = k * 0.3
x = np.tanh(1.2 * (wood + b + set2 + set3 + w2))
emit('bowl_wood', fade(reverb(st(x, 0.3), 0.10, 0.25), 0, 0.3), 'object', 'synthesised (CC0)', -6, note='modal ceramic ring (f0 1.24 kHz) + wood knock + two settling ticks')

# soft notifications: marimba-like pairs, three pitch levels
def marimba(f, d=1.2, amp=1.0):
    tb = tt(d); a = 1 - np.exp(-tb / 0.003)
    return amp * a * (np.sin(2 * np.pi * f * tb) * np.exp(-tb / 0.42) + 0.30 * np.sin(2 * np.pi * 3.93 * f * tb) * np.exp(-tb / 0.07)
                      + 0.10 * np.sin(2 * np.pi * 9.3 * f * tb) * np.exp(-tb / 0.02) + 0.18 * np.sin(2 * np.pi * 2 * f * tb) * np.exp(-tb / 0.25))
for nm, (f1, f2) in {'notify_1': (587.33, 783.99), 'notify_2': (880.00, 1174.66), 'notify_3': (1318.51, 1760.00)}.items():
    y = np.zeros(int(1.4 * SR)); place(y, marimba(f1), 0.0); place(y, marimba(f2, amp=0.85), 0.14)
    emit(nm, fade(reverb(st(y, 0.2), 0.14, 0.4, 5000), 0, 0.3), 'notify', 'synthesised (CC0)', -9, note=f'D5-G5 / A5-D6 / E6-A6 style fourth pairs: {f1:.0f}+{f2:.0f} Hz')

# camera shutter
d = 0.45; tb = tt(d); y = np.zeros(len(tb))
def click(t0, f0, bw, amp, dec):
    i = int(t0 * SR); n = int(0.06 * SR); r = tt(0.06)
    c = bp(noise(0.06), bw[0], bw[1]) * np.exp(-r / dec) * 1.2 + np.sin(2 * np.pi * f0 * r) * np.exp(-r / (dec * 3)) * 0.6
    y[i:i + n] += amp * c
click(0.010, 1250, (1800, 7500), 1.0, 0.004)
low = np.zeros(len(tb)); r = tt(0.08); low[int(0.010 * SR): int(0.010 * SR) + len(r)] = np.sin(2 * np.pi * 150 * r) * np.exp(-r / 0.02) * 0.7
click(0.082, 820, (1200, 5000), 0.85, 0.006)
r2 = tt(0.05); low[int(0.082 * SR): int(0.082 * SR) + len(r2)] += np.sin(2 * np.pi * 110 * r2) * np.exp(-r2 / 0.015) * 0.45
emit('shutter', fade(reverb(st(y + low, 0.3), 0.08, 0.15), 0, 0.1), 'object', 'synthesised (CC0)', -6, note='two-stage mechanical shutter, first click = transient')

# glass ting
d = 2.2; tb = tt(d); y = np.zeros(len(tb)); f0 = 2637.0
for ratio, a, dec in [(1, 1.0, 1.3), (2.32, .45, .8), (4.25, .22, .45), (6.63, .10, .25)]:
    for det, w in ((0.0, 0.62), (1.6, 0.22)): y += w * a * np.sin(2 * np.pi * (f0 * ratio + det) * tb) * np.exp(-tb / dec)
y *= 1 - np.exp(-tb / 0.0008)
y += hp(noise(d), 6000) * np.exp(-tb / 0.0015) * 0.35
emit('glass_ting', fade(reverb(st(y, 0.2), 0.12, 0.5, 8000), 0, 0.6), 'object', 'synthesised (CC0)', -10, note='wine-glass tap, f0 2.64 kHz')

json.dump(out, open(f'{OUT}/manifest.json', 'w'), indent=1)
for k, v in out.items(): print(f"{k:16s} dur {v['duration_s']:.3f}  transient {v['transient_s']:.4f} ({v['anchor']})  onset {v['onset_s']:.4f}  peak {v['peak_s']:.4f}")
