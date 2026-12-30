"""Reads what wander.cjs wrote: how much a walking sound's loudness changes from one tenth of a second to the next, by band, and over the whole walk.   python3 wander.py OUT [OUT2 ...]"""
import sys,json,numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.signal import butter,sosfilt
SR=48000;S=[butter(3,b,'bp',fs=SR,output='sos') for b in((200,700),(700,2500),(2500,9000))]
def one(f):
    x=np.fromfile(f,'<f4').reshape(-1,2).astype(float);o=[]
    for s in S:
        e=(sosfilt(s,x,axis=0)**2).sum(1);n=len(e)//480;q=e[:n*480].reshape(-1,480).mean(1);q=np.convolve(q,np.ones(10)/10,'valid')[60:];L=10*np.log10(q+1e-14);o.append((np.abs(L[10:]-L[:-10]),L))
    return [float(a.max()) for a,_ in o],[float(np.percentile(a,99)) for a,_ in o],float(np.mean(o[1][1])),float((x**2).mean()**.5)
for d in sys.argv[1:]:
    R=json.load(open(d+'/rows.json'))
    with ProcessPoolExecutor(4) as ex:V=list(ex.map(one,[f"{d}/{r['i']}.f32" for r in R]))
    M=np.array([v[0] for v in V]);P=np.array([v[1] for v in V]);print(d,len(R),'walks. Biggest change in .1 s, dB, low mid high: middle walk',np.round(np.median(M,0),1),'worst',np.round(M.max(0),1),'| 99th in 100',np.round(np.median(P,0),1))
    for i in np.argsort(-M[:,:2].max(1))[:6]:print('   ',R[i]['name'][:40],'across' if R[i]['k'] else 'straight',np.round(M[i],1))
