"""Read-only analysis of existing Apache-2 SADIE-II HRIR binaries. Not a perceptual test."""
from pathlib import Path
import json,numpy as np
root=Path.home()/'Code/pitch-black-episode-2-overnight/hrtf'
m=json.loads((root/'manifest.json').read_text());out={}
def divdb(x,y):return 10*np.log10(np.maximum(x,1e-15)/np.maximum(y,1e-15))
for p in ['D1','D2']:
 cfg=m['profiles'][p]['formats']['48000'];sr=48000
 h=np.fromfile(root/cfg['file'],'<i2').reshape(13,72,2,cfg['taps']).astype(float)*cfg['scale']
 nf=2048;f=np.fft.rfftfreq(nf,1/sr);H=np.fft.rfft(h,nf);S=np.abs(H)**2
 def band(lo,hi):
  z=S[..., (f>=lo)&(f<hi)].sum(axis=-1)
  return divdb(z[:,:,0],z[:,:,1]) # positive L stronger
 ild=band(300,14000);midild=band(300,1500);hiild=band(3000,9000)
 # GCC based on band-limited raw cross spectrum; no explicit interaural delay sidecar in source manifest.
 C=H[:,:,1]*np.conj(H[:,:,0])
 C[...,f>1500]=0
 C[...,f<250]=0
 corr=np.fft.irfft(C,nf)
 # lag positive=right delayed, source-left expected positive
 idx=np.concatenate((np.arange(nf-48,nf),np.arange(49)))
 c=corr[...,idx]
 j=np.argmax(c,axis=-1);itd=(j-48).astype(float)
 for y in range(13):
  for a in range(72):
   k=j[y,a]
   if 0<k<96:
    a1,b1,c1=c[y,a,k-1:k+2]
    denom=a1-2*b1+c1
    if denom:itd[y,a]+=.5*(a1-c1)/denom
 itd_us=itd/sr*1e6
 def pct(z):return dict(p50=float(np.percentile(z,50)),p95=float(np.percentile(z,95)),max=float(np.max(z)))
 # Exclude pole rows identical azimuth, if checking directional derivatives; include physically valid elevations ≤75°
 azdiff=lambda z:np.abs(np.roll(z[1:-1],-1,axis=1)-z[1:-1])
 eldiff=lambda z:np.abs(np.diff(z,axis=0))
 # Spectral ripple RMS dB difference between paired front/back after removing overall gain; band 3–11k.
 bandf=(f>=3000)&(f<=11000)
 P=20*np.log10(np.maximum(np.abs(H[...,bandf]),1e-8))
 P-=np.mean(P,axis=-1,keepdims=True)
 fb=[]
 for deg in [0,15,30,45,60,75]:
  a=deg//5;b=(180-deg)//5
  fb.append(dict(front=deg,back=180-deg,itdFront=float(itd_us[6,a]),itdBack=float(itd_us[6,b]),ildFront=float(hiild[6,a]),ildBack=float(hiild[6,b]),spectralRmsDiff=float(np.sqrt(np.mean((P[6,a]-P[6,b])**2)))))
 # Exact nearest-cell jump magnitudes, not perceived discontinuity.
 horizontal=[dict(az=deg,itd_us=float(itd_us[6,deg//5]),ild_low=float(midild[6,deg//5]),ild_high=float(hiild[6,deg//5])) for deg in range(0,360,30)]
 # Opposite lateral extremes should have opposite signs. Cross correlation is only estimate.
 out[p]={'sr':sr,'taps':int(h.shape[-1]),'horizontal':horizontal,'azITDJumpUs':pct(azdiff(itd_us)),'elITDJumpUs':pct(eldiff(itd_us)),'azHighILDJumpDb':pct(azdiff(hiild)),'elHighILDJumpDb':pct(eldiff(hiild)),'frontBackPairs':fb}
 print(p,'ITD az ±90',itd_us[6,18],itd_us[6,54],'high ILD ±90',hiild[6,18],hiild[6,54])
 print(p,'az jumps',out[p]['azITDJumpUs'],'elevation',out[p]['elITDJumpUs'],'high ILD',out[p]['azHighILDJumpDb'],out[p]['elHighILDJumpDb'])
Path(__file__).with_name('hrir-audit.json').write_text(json.dumps(out,indent=2))
