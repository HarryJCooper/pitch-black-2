"""Best steady stretch of a real recording for each looping sound: no birds, voices, cars or bumps in it, joined to itself so the join can't be heard."""
import json,os,sys,numpy as np,soundfile as sf,concurrent.futures as cf
from scipy.signal import butter,sosfiltfilt
import clap
from judge import *
from targets import T
from embed import door
from bellcheck import load
R=48000;cand=json.load(open('meta/cand.json'))
BAD=['birds singing','a person talking','a car passing','music playing','footsteps','wind buffeting a microphone','electrical hum and hiss from a bad recording','a dog barking','children playing']
path=lambda i:f'real/{i}.wav' if os.path.exists(f'real/{i}.wav') else f'cand/{i}.wav'
def cuts(i,secs):
    try:x=load(path(i))
    except Exception:return []
    n=int((secs+1.6)*R);n=n if len(x)>=n else (len(x) if len(x)>=int(secs*.5*R) else 0)
    if not n:return []
    o=[]
    for a in range(0,max(1,len(x)-n+1),4*R):
        y=x[a:a+n];q=np.cumsum(np.concatenate([[0],y.astype(float)**2]))[::2400];e=np.sqrt(np.maximum(q[4:]-q[:-4],0)/9600)+1e-9;d=20*np.log10(e)
        clip=np.mean(abs(y)>.985*max(abs(x).max(),.3));o.append((float(np.percentile(d,97)-np.percentile(d,3)),float(d.max()-np.median(d)),clip,a,y))
    o.sort(key=lambda q:q[0]+q[1]+2000*q[2]);return [(i,)+q for q in o[:2]]
def join(y,secs,lo=35):
    f=int(1.5*R) if len(y)>4*R else len(y)//4;n=min(int(secs*R),len(y)-f);y=sosfiltfilt(butter(2,lo/(R/2),'high',output='sos'),y);z=y[:n].copy();t=np.linspace(0,np.pi/2,f)
    z[:f]=y[:f]*np.sin(t)+y[n:n+f]*np.cos(t);return z
def main(names):
    B=np.array(clap.text(['The sound of '+b+'.' for b in BAD]));res={}
    for n in names:
        k,a,b,secs,loop,rep=T[n];ids=cand[n]
        with cf.ThreadPoolExecutor(4) as p:W=[c for r in p.map(lambda i:cuts(i,secs),ids) for c in r]
        W.sort(key=lambda q:q[1]+q[2]);W=W[:36]
        X=clap.audio([door(q[5]) for q in W]);J=judge([k]);m=made(k,X,J);l=np.array([like(k,X[j:j+1],C[W[j][0]]['uploader'])[0] for j in range(len(W))]);good=np.array(clap.text([f'This is a sound of {K[k][2]}.']))[0];g=X@good;bad=(X@B.T).max(1)
        s=2*m-.004*np.minimum(l,60)-2.0*(g-bad)+.02*np.array([q[1] for q in W])
        o=np.argsort(s)[:5];res[n]=[dict(id=W[j][0],at=W[j][4]/R,made=round(float(m[j]),2),like=round(float(l[j])),clean=round(float(g[j]-bad[j]),2),swing=round(W[j][1],1),title=C[W[j][0]]['title'],by=C[W[j][0]]['uploader']) for j in o]
        print('==',n,'(for',rep+')');[print('   ',r) for r in res[n]]
        for r,j in enumerate(o[:2]):
            z=join(W[j][5],secs,35);z=z/abs(z).max()*.6;sf.write(f'new/pick/{n}_{r}.wav',z.astype(np.float32),R,subtype='PCM_24')
    return res
if __name__=='__main__':
    os.makedirs('new/pick',exist_ok=True);N=sys.argv[1:];r=main(N);f=f'new/pick/{N[0]}.json';json.dump(r,open(f,'w'),indent=1)
