#!/usr/bin/env python3
"""Analysis of the looping music bed: length, loop seam, grid.
    analyze.py music.ogg out.png [out.json]"""
import sys,json,numpy as np,soundfile as sf,librosa,pyloudnorm as pyln,warnings; warnings.filterwarnings('ignore')
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from scipy.signal import find_peaks
path,png=sys.argv[1],sys.argv[2]; js=sys.argv[3] if len(sys.argv)>3 else None
x,sr=sf.read(path,dtype='float64'); n=len(x); res={'file':path,'samples':int(n),'sr':sr,'duration_s':n/sr,'channels':x.shape[1]}
m=x.mean(1)
# ---------------- seam
tile=np.concatenate([x,x,x]); tm=tile.mean(1); s=n   # seam between copy 1 and 2 at index n
def jumps(sig): return np.abs(np.diff(sig))
J=np.abs(np.diff(tile,axis=0)).max(1)
seam=J[n-1]
win=J[n-4800:n+4800]; 
region=np.r_[J[n-10*sr:n-2400],J[n+2400:n+6*sr]]          # the 16 s around the seam excluding the seam itself
res['seam_sample_jump']=float(seam); res['seam_jump_vs_local_median']=float(seam/np.median(region)); res['seam_jump_vs_local_p99.9']=float(seam/np.percentile(region,99.9)); res['seam_jump_vs_local_max']=float(seam/region.max())
# 1 ms RMS around the seam vs same measure at beat positions elsewhere
def rms_at(c,w=0.02):
    a=int(c-w*sr); b=int(c+w*sr); return 20*np.log10(np.sqrt((tm[a:b]**2).mean())+1e-9)
res['rms20ms_at_seam_dB']=rms_at(n); 
beats=[n+k*0.5*sr for k in range(-8,12)]
res['rms20ms_at_neighbour_beats_dB']=[round(rms_at(b),1) for b in beats if abs(b-n)>10]
# spectral flux (log mag, hop 10 ms), compare frame containing the seam to all frames in 112-116 and 0-6
S=np.abs(librosa.stft(tm,n_fft=2048,hop_length=480,center=False))/1024; L=np.maximum(20*np.log10(S+1e-12),-75)   # dBFS per bin, floored at -75 dB
flux=np.maximum(np.diff(L,axis=1),0).sum(0); tf=(np.arange(len(flux))+1)*480/sr+1024/sr
fi=int(np.argmin(np.abs(tf-n/sr)))
near=[i for i in range(len(tf)) if (n/sr-4<tf[i]<n/sr+6) and abs(i-fi)>3]
res['flux_at_seam']=float(flux[fi-1:fi+2].max()); res['flux_local_median']=float(np.median(flux[near])); res['flux_local_max']=float(flux[near].max())
res['flux_seam_over_local_median']=res['flux_at_seam']/res['flux_local_median']
down=[]
for k in range(-2,3):          # bar downbeats (2 s) of the bed, 112, 114, 2, 4 s (the seam itself is 116 = 0)
    if k==0: continue
    c=n/sr+2.0*k; j=int(np.argmin(np.abs(tf-c))); down.append(float(flux[j-1:j+2].max()))
res['flux_other_downbeats']=[round(d,1) for d in down]; res['flux_seam_over_median_downbeat']=res['flux_at_seam']/float(np.median(down))
# spectrum difference: 0.5 s before vs 0.5 s after the seam (tonal/level continuity)
def band(a,b): 
    sp=np.abs(np.fft.rfft(tm[int(a):int(b)]*np.hanning(int(b)-int(a))))**2; return sp.sum()
res['level_0.5s_before_dB']=float(10*np.log10((tm[n-sr//2:n]**2).mean())); res['level_0.5s_after_dB']=float(10*np.log10((tm[n:n+sr//2]**2).mean()))
# ---------------- onset grid
def calib():
    sig=np.zeros(sr*6)
    for k in range(10):
        a=int((0.5+k*0.5)*sr); t=np.arange(int(0.3*sr))/sr
        sig[a:a+len(t)]+=np.sin(2*np.pi*(50+60*np.exp(-t/0.03)).cumsum()/sr)*np.exp(-t/0.1)*0.6
        sig[a:a+60]+=np.random.default_rng(k).standard_normal(60)*0.3
    return sig
HOP=48; NF=512
def onsets(sig,thr_k=0.0):
    S=np.abs(librosa.stft(sig,n_fft=NF,hop_length=HOP,center=False)); Lg=np.log1p(300*S); f=np.maximum(np.diff(Lg,axis=1),0).sum(0)
    tt=((np.arange(len(f))+1)*HOP+NF/2)/sr
    return f,tt
cs=calib(); f,tt=onsets(cs); pk,_=find_peaks(f,height=f.max()*0.4,distance=20); bias=np.median(((tt[pk]-0.5+0.25)%0.5)-0.25)
res['flux_bias_s']=float(bias)
f,tt=onsets(m)
# adaptive threshold: local median*k
from scipy.ndimage import median_filter
base=median_filter(f,size=401); pk,_=find_peaks(f,height=np.maximum(base*3.0,np.percentile(f,60)),distance=15)
ton=tt[pk]-bias
G=0.125
off=((ton+G/2)%G)-G/2
# restrict to strong onsets (top 40% by flux) and the film sections that have a beat
strong=f[pk]>np.percentile(f[pk],50)
res['onsets_total']=int(len(pk)); 
sec=[(0,6),(6,16),(16,23.5),(26,38),(38,62),(62,78),(78,84),(84,92),(92,100),(100,106),(106,112),(112,116)]
res['grid_by_section']={}
for a,b in sec:
    mk=(ton>=a)&(ton<b)&strong; o=off[mk]*1000
    if len(o)>=4: res['grid_by_section'][f'{a}-{b}']=dict(n=int(len(o)),median_ms=round(float(np.median(o)),1),mean_abs_ms=round(float(np.mean(np.abs(o))),1),p90_abs_ms=round(float(np.percentile(np.abs(o),90)),1),within_10ms=round(float(np.mean(np.abs(o)<10)),3))
mk=(ton>=26)&(ton<106)&strong; o=off[mk]*1000
res['grid_26_106']=dict(n=int(len(o)),median_ms=round(float(np.median(o)),2),mean_abs_ms=round(float(np.mean(np.abs(o))),2),within_5ms=round(float(np.mean(np.abs(o)<5)),3),within_10ms=round(float(np.mean(np.abs(o)<10)),3))
# the on-beat (kick) lattice: onsets near 0.5 s multiples
ob=((ton+0.25)%0.5)-0.25; mkb=(ton>=26)&(ton<106)&strong&(np.abs(ob)<0.03)
res['beat_phase_26_106_ms']=dict(n=int(mkb.sum()),median=round(float(np.median(ob[mkb])*1000),2),std=round(float(np.std(ob[mkb])*1000),2))
Lc,Rc=x[:,0],x[:,1]; res['stereo']=dict(lr_correlation=round(float(np.corrcoef(Lc,Rc)[0,1]),3),mono_sum_loss_db=round(float(10*np.log10(((Lc+Rc)**2).mean()/(2*(Lc**2+Rc**2).mean()/2)+1e-12)),2),dc_offset=[float(Lc.mean()),float(Rc.mean())])
meter=pyln.Meter(sr); res['integrated_lufs']=float(meter.integrated_loudness(x)); res['sample_peak_dbfs']=float(20*np.log10(np.abs(x).max()))
# ---------------- plot
fig=plt.figure(figsize=(18,16)); gs=fig.add_gridspec(5,3,height_ratios=[1,1.2,1,1,1])
a0=fig.add_subplot(gs[0,:]); w=int(3*sr); hop=int(0.5*sr); ts=[];ls=[]
for a in range(0,n-w,hop):
    try: ls.append(meter.integrated_loudness(x[a:a+w]))
    except: ls.append(-70)
    ts.append((a+w/2)/sr)
a0.plot(ts,ls); a0.set_ylim(-55,-8); a0.grid(alpha=.4); a0.set_title(f'short-term loudness (3 s) — integrated {res["integrated_lufs"]:.1f} LUFS, peak {res["sample_peak_dbfs"]:.1f} dBFS')
for t_ in [6,16,23.5,26,38,44,50,56,58,62,70,78,84,92,100,106,112]: a0.axvline(t_,c='r',lw=.5)
a1=fig.add_subplot(gs[1,:]); y=m[::2]; Sm=librosa.power_to_db(librosa.feature.melspectrogram(y=y,sr=sr//2,n_fft=2048,hop_length=512,n_mels=128,fmax=12000),ref=np.max,top_db=80)
a1.imshow(Sm,origin='lower',aspect='auto',extent=[0,len(y)/(sr//2),0,128],cmap='magma'); a1.set_title('mel spectrogram')
for t_ in [6,16,23.5,26,38,58,62,78,84,92,100,106,112]: a1.axvline(t_,c='w',lw=.4)
a2=fig.add_subplot(gs[2,0]); tz=np.arange(-int(0.05*sr),int(0.05*sr)); a2.plot(tz/sr*1000,tm[n+tz],lw=.6); a2.axvline(0,c='r'); a2.set_title(f'seam waveform ±50 ms (jump {seam:.5f}, {res["seam_jump_vs_local_median"]:.1f}x median, {res["seam_jump_vs_local_max"]:.2f}x local max)'); a2.set_xlabel('ms')
a3=fig.add_subplot(gs[2,1]); mk=(tf>n/sr-1.5)&(tf<n/sr+1.5); a3.plot(tf[mk]-n/sr,flux[mk]); a3.axvline(0,c='r'); a3.set_title('spectral flux ±1.5 s around the seam (red = seam)'); a3.set_xlabel('s')
a4=fig.add_subplot(gs[2,2]); r_=np.arange(-8,9)*0.5; lv=[rms_at(n+k*0.5*sr) for k in range(-8,9)]; a4.plot(r_,lv,'o-'); a4.axvline(0,c='r'); a4.set_title('20 ms RMS (dB) at beats around the seam'); a4.set_xlabel('s')
a5=fig.add_subplot(gs[3,0]); a5.hist(off[mk_:=((ton>=26)&(ton<106)&strong)]*1000,bins=np.arange(-62.5,63,2.5)); a5.set_title('onset offset to the 1/16 grid (ms), strong onsets 26-106 s'); 
a6=fig.add_subplot(gs[3,1]); a6.hist(ob[mkb]*1000,bins=np.arange(-30,30.1,1)); a6.set_title('on-beat onsets: offset to 0.5 s grid (ms)')
a7=fig.add_subplot(gs[3,2]); a7.plot(ton[strong],off[strong]*1000,'.',ms=2); a7.set_ylim(-62,62); a7.set_title('offset vs film time (ms)'); a7.grid(alpha=.3)
a8=fig.add_subplot(gs[4,:]); lo,hi=n-8*sr,n+8*sr; yy=tm[lo:hi][::2]
Sx=librosa.power_to_db(librosa.feature.melspectrogram(y=yy,sr=sr//2,n_fft=2048,hop_length=240,n_mels=128,fmax=12000),ref=1,top_db=90)
a8.imshow(Sx,origin='lower',aspect='auto',extent=[-8,8,0,128],cmap='magma',vmin=-70,vmax=10); a8.axvline(0,c='c',lw=.8); a8.set_title('looped twice: mel spectrogram from -8 s to +8 s around the seam (cyan line = end of loop 1 / start of loop 2)')
plt.tight_layout(); plt.savefig(png,dpi=60)
if js: json.dump(res,open(js,'w'),indent=1)
print(json.dumps({k:v for k,v in res.items() if k not in('rms20ms_at_neighbour_beats_dB',)},indent=1))
