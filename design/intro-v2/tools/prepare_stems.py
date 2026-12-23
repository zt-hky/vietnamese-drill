#!/usr/bin/env python3
"""Download the two CC0 Kaino.dev tracks used by build_music.py and split them into stems.

    prepare_stems.py WORKDIR

Writes WORKDIR/h1/{drums,bass,other,vocals}.wav   (house-01 "Quiet Monsoon", already 120.00 BPM)
       WORKDIR/h5/{drums,bass,other,vocals}.wav   (house-05 "Wandering Station", 121.996 -> 120.000 BPM)
Needs: python3 with numpy, soundfile, torch (CPU is fine), demucs, julius; ffmpeg with the rubberband filter; network.
Stems come from Demucs htdemucs (Meta AI Research, MIT; weights from dl.fbaipublicfiles.com)."""
import os, subprocess, sys
import numpy as np, soundfile as sf

W = sys.argv[1]
TRACKS = {'h1': ('house-01', None), 'h5': ('house-05', 120.0 / 121.9964)}       # (kaino id, rubberband tempo ratio)
os.makedirs(W, exist_ok=True)

def separate(wav, out):
    import torch, julius
    from demucs.pretrained import get_model
    from demucs.apply import apply_model
    torch.set_num_threads(os.cpu_count() or 4)
    m = get_model('htdemucs'); m.eval()
    x, sr = sf.read(wav, dtype='float32', always_2d=True); assert sr == 48000
    t = julius.resample_frac(torch.from_numpy(x.T.copy()), 48000, 44100)
    ref = t.mean(0); mu, sd = ref.mean(), ref.std()
    with torch.no_grad(): s = apply_model(m, ((t - mu) / sd)[None], shifts=1, split=True, overlap=0.25, progress=False)[0]
    s = julius.resample_frac(s * sd + mu, 44100, 48000)
    os.makedirs(out, exist_ok=True)
    for name, a in zip(m.sources, s): sf.write(f'{out}/{name}.wav', a.numpy().T[:len(x)], 48000, subtype='FLOAT')

for key, (kid, ratio) in TRACKS.items():
    wav = f'{W}/{kid}.wav'
    if not os.path.exists(wav):
        subprocess.run(['curl', '-sL', '-o', wav, f'https://kaino.dev/api/library/music/{kid}/download?format=wav'], check=True)
    raw = f'{W}/{key}_raw'
    separate(wav, raw)
    os.makedirs(f'{W}/{key}', exist_ok=True)
    for st in ('drums', 'bass', 'other', 'vocals'):
        if ratio is None:
            os.replace(f'{raw}/{st}.wav', f'{W}/{key}/{st}.wav')
        else:
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{raw}/{st}.wav', '-af',
                            f'rubberband=tempo={ratio:.6f}:transients=crisp:detector=percussive:phase=laminar:window=standard:smoothing=off:pitchq=quality',
                            '-c:a', 'pcm_f32le', f'{W}/{key}/{st}.wav'], check=True)
print('stems ready in', W)
