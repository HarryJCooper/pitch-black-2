"""What is missing just after a sound, by moment, octave and room, against the real rooms. python3 realism/miss.py SOUNDCHECK/real ROOMS.json RENDERED/w [RENDERED/w]
(all three from the sound tools' real/reverb.py, on branch sound-report). Ours less real, dB, each beside its own direct sound. A room with a boxed loudspeaker is marked `box`: by the rule of thumb in reverb.py it sends less round the room, and that is taken off."""
import sys,os,json,warnings,numpy as np
warnings.filterwarnings('ignore')
sys.path.insert(0,sys.argv[1]);import reverb as R
J=json.load(open(sys.argv[2]));base=os.path.dirname(sys.argv[2]);W=sys.argv[3:];SR=R.SR
T=[1.5,3,5,8,12,20,35,50,80,150];FS=[1000,2000,4000];from concurrent.futures import ProcessPoolExecutor
def look(a):
    f,head=a;x=R.read(f)[:,:1];p=sum(R.band(x,q)**2 for q in(1000,2000,4000)).sum(1);p=np.convolve(p,np.ones(24)/24,'same');i=int(np.argmax(p>.2*p[:int(.4*SR)].max()));x=x[max(0,i-240):i+int(.6*SR)];i=min(i,240);o=[]
    for f in FS:
        e=R.band(x,f)[:,0]**2;w=int(.0015*SR);d=e[max(0,i-w):i+w].sum()*(10**(-head[R.F.index(f)]/10) if head is not None else 1);o.append([10*np.log10(e[i+int(a*48):i+int(b*48)].sum()/d+1e-9) for a,b in zip(T[:-1],T[1:])])
    return o
if __name__=='__main__':
    P=ProcessPoolExecutor(3);print('ms'.ljust(20)+''.join(f'{a:g}-{b:g}'.rjust(8) for a,b in zip(T[:-1],T[1:])))
    for w in W:
        H=np.array([[(R.band(R.read(f'{w}/head{k}.wav')[:,:1],f)**2).sum() for f in R.F] for k in range(12)]);head=10*np.log10(H[0]/H.mean(0));al=[]
        for n,r in J.items():
            q=[(os.path.join(base,s['file']),None) for s in r['spots']];o=[(f'{w}/{n}~{i}.wav',None if r.get('ears') else head) for i in range(len(r['spots']))];a=np.array(list(P.map(look,q)));b=np.array(list(P.map(look,o)));d=b-a
            if not r.get('omni'):d-=R.BEAM[3:6][None,:,None]
            m=d.mean((0));al.append(m);print((n+(' ' if r.get('omni') else ' box')).ljust(20)+''.join(f'{v:+8.1f}' for v in m.mean(0)),' ',r['size'],len(q))
        al=np.array(al);print('ALL'.ljust(20)+''.join(f'{v:+8.2f}' for v in al.mean((0,1))))
        for j,f in enumerate(FS):print(f'  {f}'.ljust(20)+''.join(f'{v:+8.2f}' for v in al.mean(0)[j]))
