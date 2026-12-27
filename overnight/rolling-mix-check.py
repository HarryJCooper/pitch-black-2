"""QA: exact 30-minute spans at 100-ms hop using FFmpeg's K-weighted 400ms momentary blocks.
Standalone stdlib + ffmpeg; non-certifying digital measurement. Supports mastered
stereo .m4a etc. Raw .pcm requires finished PB stereo S16LE 48k capture sidecar.
Usage: python3 rolling-mix-check.py capture.pcm out.json (or listening.m4a).
"""
import json,sys,math,bisect,subprocess,pathlib
p=pathlib.Path(sys.argv[1]); out=pathlib.Path(sys.argv[2]);src=[]
if p.suffix=='.pcm':
 m=json.loads(pathlib.Path(str(p)+'.json').read_text());assert m['finished'] and m['rate']==48000 and m['ch']==2 and p.stat().st_size==m['frames']*4
 src=['-f','s16le','-ar','48000','-ac','2']
cmd=['ffmpeg','-nostdin','-v','error','-threads','1',*src,'-i',str(p),'-map','0:a:0','-af','ebur128=metadata=1:peak=true,ametadata=mode=print:file=-','-f','null','-']
proc=subprocess.Popen(cmd,stdout=subprocess.PIPE,text=True)
M=[]; measuredI=None; peak=0; S=[]
for line in proc.stdout:
 if line.startswith('lavfi.r128.M='):M.append(float(line.split('=')[1]))
 elif line.startswith('lavfi.r128.S='):S.append(float(line.split('=')[1]))
 elif line.startswith('lavfi.r128.I='):measuredI=float(line.split('=')[1])
 elif line.startswith('lavfi.r128.true_peak='):peak=max(peak,float(line.split('=')[1]))
assert proc.wait()==0; allFrames=len(M); M=M[3:] # first valid 400ms block spans [0.0,0.4)
assert len(M)>=17997 and measuredI is not None
keys=sorted(set(m for m in M if m>-70)); n=len(keys);assert n
ranks={v:i+1 for i,v in enumerate(keys)}; P={v:10**(v/10) for v in keys}
c=[0]*(n+1); w=[0.]*(n+1)
def upd(v,d):
 i=ranks.get(v,0)
 if not i:return
 pow=d*P[v]
 while i<=n:c[i]+=d;w[i]+=pow;i+=i&-i
def pref(i):
 cnt=0;pw=0.
 while i:cnt+=c[i];pw+=w[i];i-=i&-i
 return cnt,pw
def integrated():
 count,tot=pref(n)
 if not count:return -120.691
 threshold=max(-70.,10*math.log10(tot/count)-10)
 nc,nw=pref(bisect.bisect_right(keys,threshold))
 return 10*math.log10((tot-nw)/(count-nc))
win=18000-3
for v in M[:win]:upd(v,1)
count=0; loud=(-999,None); quiet=(999,None); sample={}
lastStart=len(M)-win
for pos in range(lastStart+1):
 val=integrated()
 if val>loud[0]:loud=(val,pos/10)
 if val<quiet[0]:quiet=(val,pos/10)
 if pos in (0,9000,lastStart):sample[str(pos/10)]=round(val,3)
 count+=1
 if pos<lastStart:upd(M[pos],-1);upd(M[pos+win],1)
for v in M[:lastStart]:upd(v,1)
whole=integrated();delta=abs(whole-measuredI)
assert delta<.20,(whole,measuredI)
tp=20*math.log10(peak) if peak else None
result={'file':p.name,'30min_windows':count,'hop_seconds':0.1,'loudest_window_LUFS':round(loud[0],3),'loudest_start_s':loud[1],'quietest_window_LUFS':round(quiet[0],3),'quietest_start_s':quiet[1],'sample_windows':sample,'ffmpeg_integrated_LUFS':measuredI,'reconstructed_integrated_LUFS':round(whole,3),'max_shortterm3s_LUFS':max(S),'true_peak_dBTP_approx':round(tp,2) if tp is not None else None,'note':'Digital stereo game output only. Momentary blocks rounded 0.001 LU; TP metadata rounded 0.001 linear. Window grid includes wholly contained 400ms blocks. Continuous K weighting; not physical SPL, human audibility or certified conformance.'}
out.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
