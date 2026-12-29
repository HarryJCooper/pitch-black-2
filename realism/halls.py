"""How fast treble dies in big hard halls, against the rule the engine keeps (REAL in world.js), on places the rule never saw.   python -I realism/halls.py FOLDER   (the recordings, named by Freesound id)"""
import sys,soundfile as sf,numpy as np
from scipy.signal import butter,sosfiltfilt
def T(x,sr,o,fc):
    if fc*1.41>sr*.49:return np.nan
    y=(sosfiltfilt(butter(3,[fc/1.41,fc*1.41],'band',fs=sr,output='sos'),x,axis=0)**2).sum(1)[o:]
    m=int(.05*sr);e=y[:len(y)//m*m].reshape(-1,m).mean(1);n=np.median(np.sort(e)[:max(2,len(e)//8)]);k=np.flatnonzero(e<4*n);end=(k[k>1][0] if (k>1).any() else len(e))*m
    z=np.cumsum((y[:end])[::-1])[::-1];d=10*np.log10(z/z[0]+1e-14);i=np.flatnonzero(d<-5)[0]
    for want in(-25,-20,-15):
        j=np.flatnonzero(d<want)
        if len(j) and 10*np.log10(e[:3].max()/(4*n))>-want+8:j=j[0];t=np.arange(i,j)/sr;return -60/np.polyfit(t,d[i:j],1)[0]
    return np.nan
N={416177:'Colston Hall',220752:'church',393915:'Tanger underground hall',615406:'Albarracin cath 3',615407:'cath 2',615408:'cath 1',615411:'cath 4',416212:'car park',191304:'choir hall front',191310:'choir hall rear'}
R=[[.895,.079],[.827,.244],[.861,.666]];print('%-24s'%'','500 1k | 2k 4k 8k real | by our rule | ratio ours/real');A=[]
for i,n in N.items():
    x,sr=sf.read(f'{sys.argv[1]}/{i}',always_2d=True);p=(x**2).sum(1);a=int(p.argmax());o=np.flatnonzero(p[:a+1]>p[a]*.05)[0]
    v=[T(x,sr,o,f) for f in(500,1000,2000,4000,8000)];w=[1/(a/v[1]+b) for a,b in R];q=[w[k]/v[k+2] for k in range(3)];A.append(q)
    print('%-24s'%n,' '.join('%5.2f'%t for t in v[:2]),'|',' '.join('%5.2f'%t for t in v[2:]),'|',' '.join('%5.2f'%t for t in w),'|',' '.join('%5.2f'%t for t in q),sr)
print('median',np.nanmedian(np.array(A),0).round(2))
