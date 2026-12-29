"""Does a place's background go missing part way through?   python3 falls.py RECORDING [more...]
The floor is the quietest tenth of each 6 seconds. A place should keep its own floor from beginning to end."""
import numpy as np
WIN,STEP,DROP,LAST=6,1,8,10       # seconds, seconds, dB under the place's usual floor, seconds before it counts
def falls(loud,fps):
    """[(from, to, dB under the usual)] in seconds"""
    n=int(WIN*fps);F=np.array([np.percentile(loud[i:i+n],10) for i in range(0,max(1,len(loud)-n),int(STEP*fps))])
    if len(F)<30:return []
    usual=np.median(F[F>-75]) if (F>-75).any() else 0;low=F<usual-DROP;r=[];i=0
    while i<len(F):
        if low[i]:
            j=i
            while j<len(F) and low[j]:j+=1
            if (j-i)*STEP+WIN>=LAST+WIN/2 and j-i>=LAST-WIN/2:r.append((float(i*STEP),float((j-1)*STEP+WIN),float(usual-np.median(F[i:j]))))
            i=j
        i+=1
    return r
if __name__=='__main__':
    import sys;from pathlib import Path;sys.path.insert(0,str(Path(__file__).resolve().parent))
    from spaces import find
    from ears import FPS
    for f in sys.argv[1:]:
        print(f)
        for p in find(f):
            p.hear();r=falls(p.b.loud,FPS)
            if r:print('  '+p.name[:28].ljust(29),', '.join(f'{int(a//60)}:{int(a%60):02} to {int(z//60)}:{int(z%60):02}, {d:.0f} dB down' for a,z,d in r))
