"""Per-cue level report: each cue (sfx bus, 50 ms RMS) against the music bed around it.  python3 tools/levels.py
needs numpy scipy soundfile pyloudnorm (like mix.py).  Use it to tune TRIM in cues.py."""
import re
import sys,json,numpy as np,soundfile as sf
import os
V=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))+'/'
sys.path.insert(0,V)
import mix
from scipy.signal import butter,sosfilt
man=json.load(open(V+'assets/audio/sfx/manifest.json')); cues=json.load(open(V+'assets/audio/cues.json'))
SR=48000; n=int(round(float(re.search(r'data-composition-id="main" data-start="0" data-duration="([\d.]+)"',open(V+'index.html').read()).group(1))*SR))
music=mix.load_stereo(V+'assets/audio/music.ogg'); assert len(music)==n,len(music)/SR
bus=np.zeros((n,2)); cache={}
for c in cues:
    e=man[c['sfx']]
    if c['sfx'] not in cache: cache[c['sfx']]=mix.load_stereo(V+'assets/audio/sfx/'+e['file'])
    w=cache[c['sfx']]; st=int(round((c['t']-e['transient_s'])*SR)); g=mix.db(e['default_gain_db']+c.get('gain',0))
    mix.add_at(bus,w*g,st,True)
def rms(x): return 10*np.log10((x**2).mean()+1e-14)
# per cue: sfx peak-ish level (50ms rms max) in the 0.4 s after transient vs music rms in 0.5 s around (music ducking ignored)
def win(x,a,b): a=int(a*SR)%n; b=a+int((b)*SR); return x[a:b] if b<=n else np.concatenate([x[a:],x[:b-n]])
rows=[]
for c in cues:
    if c['sfx'].startswith(('kb_','ambience')): continue
    s=win(bus,c['t']-0.02,0.5); m=win(music,c['t']-0.25,0.7)
    # short-term max of 50 ms rms for the sfx
    k=2400; p=np.convolve((s**2).sum(1)/2,np.ones(k)/k,'valid'); ls=10*np.log10(p.max()+1e-14)
    # music in the 1/3-octave band ranges similar? use overall 400 ms
    lm=rms(m)  # per-sample mean of both channels
    rows.append((c['t'],c['sfx'],ls,lm,ls-lm))
d=np.array([r[4] for r in rows]); print('cues',len(rows),'sfx-music (dB) median %.1f p10 %.1f p90 %.1f'%(np.median(d),*np.percentile(d,[10,90])))
print('masked (< -14 dB under music):'); [print('  %.2f %-20s %.1f'%(r[0],r[1],r[4])) for r in rows if r[4]<-14]
print('loud   (> +3 dB over music):'); [print('  %.2f %-20s %.1f'%(r[0],r[1],r[4])) for r in rows if r[4]>3]
# per scene section medians
import re
idx=open(V+'index.html').read(); sc=re.findall(r'data-composition-id="([a-z0-9-]+)" data-composition-src="[^"]+" data-start="([\d.]+)" data-duration="([\d.]+)"',idx)
print('per scene: median sfx-music, music loudness (dBFS rms), n')
for sid,a,dur in sc:
    a=float(a);b=a+float(dur); r=[x for x in rows if a<=x[0]<b]
    if r: print(f'  {sid:15s} {np.median([x[4] for x in r]):5.1f}  music {rms(music[int(a*SR):int(b*SR)]):6.1f}  n={len(r)}')
