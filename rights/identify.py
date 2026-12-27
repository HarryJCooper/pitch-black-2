import numpy as np,subprocess,pathlib,concurrent.futures,json,sys
from scipy.signal import correlate, correlation_lags, resample_poly
P=pathlib.Path('.');paths=[p for p in (P/'package/public/sounds').rglob('*.mp3') if 'music-jingles' not in str(p)]; orig=list((P/'original-clips').glob('*.mp3'))
def dec(p):
 try:
  x=subprocess.check_output(['ffmpeg','-v','error','-i',str(p),'-ac','1','-ar','8000','-t','28','-f','f32le','-'],stderr=subprocess.DEVNULL); y=np.frombuffer(x,dtype='<f4').astype(np.float64);return (str(p),y)
 except:return str(p),np.zeros(0)
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex: assets=dict(ex.map(dec,paths)); targets=dict(ex.map(dec,orig))
print('decoded',len(assets),len(targets),flush=True)
def match(item):
 name,x=item; n=len(x); rs=[]
 if n<100:return name,rs
 # Short target segments centered in high energy, matching any offset of input, handles trimmed or padded cuts.
 w=min(n,4000); rms=np.convolve(x*x,np.ones(w),mode='valid'); start=int(np.argmax(rms)); x=x[start:start+w]; x-=x.mean(); norm=np.linalg.norm(x)
 if norm<1e-5:return name,rs
 for p,y in assets.items():
  if len(y)<w*.7:continue
  if len(y)<w:y=np.pad(y,(0,w-len(y)))
  c=correlate(y,x,mode='valid',method='fft'); cs=np.r_[0,np.cumsum(y)]; ss=np.r_[0,np.cumsum(y*y)]; a=np.maximum(ss[w:]-ss[:-w]-(cs[w:]-cs[:-w])**2/w,1e-20); valid=a>max(1e-6,float(a.max())*.002); score=float(np.max(np.abs(c[valid])/(np.sqrt(a[valid])*norm))) if valid.any() else 0.;rs.append((float(score),p))
 return name,sorted(rs,reverse=True)[:4]
results={}
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
 for n,r in ex.map(match,targets.items()):
  results[pathlib.Path(n).stem]=r; print(pathlib.Path(n).stem,[(round(s,3),p.split('sounds/')[-1]) for s,p in r[:2]],flush=True)
(P/'matches.json').write_text(json.dumps(results,indent=2))
