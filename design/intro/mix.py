#!/usr/bin/env python3
"""Mix music + SFX cues into the 64.000 s master track (48 kHz stereo WAV).

    python mix.py cues.json [-o out.wav] [--music assets/audio/music.ogg] [--sfx assets/audio/sfx]
                            [--lufs -15] [--tp -1] [--duration 64]

cues.json: a list of
    {"t": 31.0, "sfx": "stamp", "gain": -6}
  t       time (s) of the PICTURE event; the sfx transient (sfx/manifest.json "transient_s") is aligned there
  sfx     file stem in the sfx folder (stamp, impact_deep, ui_pop, ...)
  gain    dB on top of the sfx's default_gain_db (default 0)
  duck    optional dB the music is pushed down under this cue (default: manifest "duck_db"; 0 = none)
  align   optional "onset" to align the first audible sample instead of the transient

Music is ducked slightly under big hits (30 ms ramp-in before the event, 100 ms hold, 0.18 s release).
Master: integrated loudness -15 LUFS (BS.1770-4, gated) and a look-ahead limiter that keeps the
true peak (8x oversampled) at or below --tp dBTP (default -1).  Works with python3 + numpy, scipy,
soundfile, pyloudnorm.
"""
import argparse, json, os, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import resample_poly, lfilter

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))


def db(x): return 10 ** (x / 20)


def load_stereo(path):
    x, sr = sf.read(path, dtype='float64', always_2d=True)
    if sr != SR: raise SystemExit(f'{path}: expected {SR} Hz, got {sr}')
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    return x[:, :2]


def duck_curve(n, cues):
    """multiplicative music gain; the deepest active duck wins"""
    g = np.ones(n)
    for t, d in cues:
        if d <= 0: continue
        a0, a1 = int((t - 0.030) * SR), int((t - 0.003) * SR)
        h1 = int((t + 0.100) * SR)
        r = int(0.9 * SR)
        lo = db(-d)
        seg = np.ones(h1 + r - a0)
        seg[: a1 - a0] = 1 - (1 - lo) * np.sin(np.linspace(0, np.pi / 2, a1 - a0)) ** 2
        seg[a1 - a0: h1 - a0] = lo
        seg[h1 - a0:] = 1 - (1 - lo) * np.exp(-np.arange(r) / (0.18 * SR))
        i0 = max(a0, 0); j0 = i0 - a0; j1 = min(len(seg), n - a0)
        if j1 > j0: g[i0:a0 + j1] = np.minimum(g[i0:a0 + j1], seg[j0:j1])
    return g


def true_peak_db(x, os_=8):
    y = resample_poly(x, os_, 1, axis=0)
    return 20 * np.log10(np.abs(y).max() + 1e-12)


def limit(x, ceil_db, look=0.004, rel=0.12):
    """look-ahead true-peak limiter: 4x oversampled peak detector, min-hold + smoothed attack, exponential release"""
    c = db(ceil_db)
    os_ = 4
    pk = np.abs(resample_poly(x, os_, 1, axis=0)).max(1)
    pk = pk[: len(x) * os_].reshape(-1, os_).max(1)
    need = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    if need.min() >= 1.0: return x
    L = int(look * SR)
    g = minimum_filter1d(need, 2 * L + 1, origin=0)          # hold the minimum around each peak
    g = uniform_filter1d(g, L + 1, origin=-(L // 2))          # smooth attack so it is complete before the peak
    g = np.minimum(g, need)
    # exponential release: d[n] = max(d0[n], d[n-1] * e^(-1/(rel*SR)))  ==  e^(-lam n) * cummax(d0 e^(lam n))
    lam = 1.0 / (rel * SR)
    ramp = np.exp(lam * np.arange(len(g)))
    d = np.maximum.accumulate((1 - g) * ramp) / ramp
    out = np.minimum(1 - d, g)
    return x * out[:, None]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('cues'); ap.add_argument('-o', '--out', default=os.path.join(HERE, 'assets/audio/mix.wav'))
    ap.add_argument('--music', default=os.path.join(HERE, 'assets/audio/music.ogg'))
    ap.add_argument('--sfx', default=os.path.join(HERE, 'assets/audio/sfx'))
    ap.add_argument('--lufs', type=float, default=-15.0); ap.add_argument('--tp', type=float, default=-1.0)
    ap.add_argument('--duration', type=float, default=64.0)
    a = ap.parse_args()

    n = int(round(a.duration * SR))
    man = json.load(open(os.path.join(a.sfx, 'manifest.json')))
    cues = json.load(open(a.cues))
    music = load_stereo(a.music)
    bed = np.zeros((n, 2)); m = min(n, len(music)); bed[:m] = music[:m]
    sfx_bus = np.zeros((n, 2)); duck = []; placed = []
    for c in cues:
        name = c['sfx']
        if name not in man: raise SystemExit(f'unknown sfx "{name}"; available: {", ".join(sorted(man))}')
        e = man[name]; w = load_stereo(os.path.join(a.sfx, e['file']))
        anchor = e['onset_s'] if c.get('align') == 'onset' else e['transient_s']
        start = int(round((c['t'] - anchor) * SR))
        g = db(e.get('default_gain_db', 0) + c.get('gain', 0))
        i0, j0 = max(start, 0), max(-start, 0); j1 = min(len(w), n - start)
        if j1 > j0: sfx_bus[i0:i0 + (j1 - j0)] += w[j0:j1] * g
        duck.append((c['t'], c['duck'] if 'duck' in c else e.get('duck_db', 0.0)))
        placed.append(dict(t=c['t'], sfx=name, start_sample=start, event_sample=start + int(round(anchor * SR)),
                           gain_db=round(e.get('default_gain_db', 0) + c.get('gain', 0), 2)))
    mix = bed * duck_curve(n, duck)[:, None] + sfx_bus

    meter = pyln.Meter(SR)
    ceil = a.tp - 0.15                       # margin for the 24-bit write
    gain_db = a.lufs - meter.integrated_loudness(mix)
    for it in range(10):
        y = limit(mix * db(gain_db), ceil)
        lufs = meter.integrated_loudness(y)
        err = a.lufs - lufs
        if abs(err) < 0.03: break
        gain_db += err
    y[-int(0.02 * SR):] *= np.linspace(1, 0, int(0.02 * SR))[:, None]   # guarantee a silent last sample
    tp = true_peak_db(y)
    if tp > a.tp + 1e-6:
        y = limit(y, ceil - (tp - a.tp) - 0.05); tp = true_peak_db(y); lufs = meter.integrated_loudness(y)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    sf.write(a.out, y, SR, subtype='PCM_24')
    stats = dict(out=a.out, samples=len(y), duration_s=len(y) / SR, sample_rate=SR, channels=2,
                 integrated_lufs=round(lufs, 2), true_peak_dbtp=round(tp, 2), sample_peak_dbfs=round(20 * np.log10(np.abs(y).max()), 2),
                 pre_limiter_gain_db=round(gain_db, 2), cues=placed)
    print(json.dumps(stats, indent=1))


if __name__ == '__main__':
    main()
