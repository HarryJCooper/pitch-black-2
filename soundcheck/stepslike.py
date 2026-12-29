#!/usr/bin/env python3
"""How alike are a guard's steps and your own?   stepslike.py GAMEROOT hush|ep2
   For each floor: the difference between the average step of each in third-octave bands, both brought to the same loudness, a guard 6 m off with air and distance dulling,
   how far apart they are in the three things people go by in telling whose step it is (Giordano and others, 2014): the strongest pitch, how hard the sole is (energy over 2 kHz) and
   the gap from heel to toe, each against how much it varies from one step to the next (under 1 is hard to tell, over 2 is plain), and how often a simple listener, shown all the steps but one, gives that one to the wrong person. A pair of people who are easy to tell apart would score near 0; guessing is 50."""
import json,re,subprocess,sys,numpy as np
R=48000;ROOT,G=sys.argv[1:3]
if G=='hush':
    S=ROOT+'/stealth/site/';I=json.loads(re.search(r'"index":(\{.*?\})[,}]',open(S+'data.js').read(),re.S).group(1));blob=b''.join(open(f'{S}sounds-{k}.flac','rb').read() for k in range(6))
    raw=lambda n:blob[I[n][0]:I[n][0]+I[n][1]]
    FL={'stone':'st_stone','grit':'st_grit','wet':'st_wet','metal':'st_metal','wood':'st_wood','rags on your boots':'st_wrapped'};RATES=[.86,.98,1.06]
else:
    I=json.loads(re.findall(r'PB.index = (\{.*?\});',open(ROOT+'/data.js').read(),re.S)[-1])
    def raw(n):
        i,o,l=I[n][:3];f=open(f'{ROOT}/audio/scene{i+1}.flac','rb');f.seek(o);return f.read(l)
    FL={k:'st_'+k for k in 'stone grit wet metal wood wrapped'.split()};RATES=[.91,.97,1.01]
def snd(n):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','-','-f','f32le','-ac','1','-ar',str(R),'-'],input=raw(n),capture_output=True,check=True).stdout,np.float32)
B=[100*2**(k/3) for k in range(20)]
def feat(x,rate=1,m=0):
    n=int(.35*R);x=np.r_[x,np.zeros(n)][:n];X=abs(np.fft.rfft(x))**2;f=np.fft.rfftfreq(n,1/R)*rate
    if m:X=X*10**(-.1*.02*m*np.minimum(f/1000,12)**1.3)
    s=10*np.log10(np.array([X[(f>=b/1.122)&(f<b*1.122)].sum()+1e-9 for b in B]));s-=10*np.log10((10**(s/10)).sum())
    e=np.sqrt(np.convolve(x**2,np.ones(480)/480,'same'));e/=e.max();return np.r_[np.maximum(s,-45),12*np.interp(np.arange(0,.3,.03)*R*rate,np.arange(n),e)]
def three(x,rate=1,m=0):
    n=int(.35*R);x=np.r_[x,np.zeros(n)][:n];X=abs(np.fft.rfft(x,1<<16))**2;f=np.fft.rfftfreq(1<<16,1/R)*rate;X=X*10**(-.1*.02*m*np.minimum(f/1000,12)**1.3)
    k=np.exp(-.5*(np.arange(-20,21)/8)**2);P=np.convolve(X,k/k.sum(),'same');lo=(f>50)&(f<1500);pitch=f[lo][P[lo].argmax()]
    hard=10*np.log10(X[f>2000].sum()/X[f>40].sum()+1e-9)
    e=np.sqrt(np.convolve(x**2,np.ones(384)/384,'same'))[::48];i=int(e[:200].argmax());far=[j for j in range(1,len(e)-1) if abs(j-i)>=35 and abs(j-i)<=220 and e[j]>=e[max(0,j-12):j+13].max() and e[j]>.12*e[i]]
    j=max(far,key=lambda j:e[j]) if far else None
    return [np.log2(pitch)*12,hard,abs(j-i)/rate if j else np.nan]
boots3=[three(snd(f'boot{k}'),q,6) for k in range(10) if f'boot{k}' in I for q in RATES]
boots=[feat(snd(f'boot{k}'),q,6) for k in range(10) if f'boot{k}' in I for q in RATES]
out={}
for fl,stem in FL.items():
    own=[feat(snd(f'{stem}{k}'),q) for k in range(10) if f'{stem}{k}' in I for q in(.97,1.03)]
    if not own:continue
    a,b=np.array(boots),np.array(own);wrong=0
    # nearest average, leaving out all takes of the one being asked about
    for A,Bb,g in((a,b,len(RATES)),(b,a,2)):
        for i in range(len(A)):
            keep=[j for j in range(len(A)) if j//g!=i//g];wrong+=(np.linalg.norm(A[i]-A[keep].mean(0))>np.linalg.norm(A[i]-Bb.mean(0)))/len(A)
    d=abs(a.mean(0)-b.mean(0))[:20].mean();sp=(a.std(0)[:20].mean()+b.std(0)[:20].mean())/2
    A3=np.array(boots3);B3=np.array([three(snd(f'{stem}{k}'),q) for k in range(10) if f'{stem}{k}' in I for q in(.97,1.03)])
    ma,mb=np.nanmedian(A3,0),np.nanmedian(B3,0);v=np.sqrt((np.nanvar(A3,0)+np.nanvar(B3,0))/2);dp=abs(np.nanmean(A3,0)-np.nanmean(B3,0))/v
    out[fl]=dict(difference_db=round(float(d),1),spread_db=round(float(sp),1),wrong=round(50*wrong))
    print(f'{fl:20} average difference {d:4.1f} dB, one step to the next {sp:4.1f} dB, given to the wrong person {50*wrong:3.0f}%')
    print(f'{"":20} strongest pitch guard {2**(ma[0]/12):.0f} Hz, you {2**(mb[0]/12):.0f} Hz (apart {dp[0]:.1f}); hardness {ma[1]:.0f}, {mb[1]:.0f} dB ({dp[1]:.1f}); heel to toe {ma[2]:.0f}, {mb[2]:.0f} ms ({dp[2]:.1f}); together {np.sqrt((dp**2).sum()):.1f}')
