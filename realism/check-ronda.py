"""A wide yard the courtyard rule never saw: the bullring in Ronda, empty.   python realism/check-ronda.py [ENGINE_ROOT]
Martin-Castizo, Giron and Galindo, Buildings 2024, 14, 298. 64.6 m from arcade to arcade and 10.9 m from the sand to the top of the arcade, both scaled off the section in fig 2 (p 6). T30 read off fig 4a (p 11), each to about .03 s, mean of four sources; their text gives 1.98 s overall. Strength at 500 and 1000 Hz read off fig 5b (p 13), to about .5 dB.
Our stand-in is a square of the same area. What its front absorbs is worked out, not measured: the areas and absorption in their table 2 (p 9), bare seats and sand and sky left out, seen through the open arcade. Nothing here was used to set the rule."""
import os,sys,tempfile
import numpy as np,soundfile as sf
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from score import click
from measure import band
from outdoors import fall
F=(125,250,500,1000,2000,4000);REAL=(2.66,2.24,1.99,1.96,1.83,1.65);D,H=64.6,10.9;s=D*np.pi**.5/2
M=[(1.9,.02,.02,.03,.04,.05,.05),(2.3,.02,.02,.03,.04,.05,.05),(2.6,.02,.02,.03,.04,.05,.05),(5.3,.11,.10,.10,.10,.08,.08),(2.6,.14,.10,.06,.08,.10,.10),(2.3,.01,.01,.02,.02,.02,.05),(4.3,.10,.10,.10,.09,.10,.12),(.6,)+(.8,)*6,(6.2,)+(.02,)*6,(3.0,.03,.03,.03,.04,.05,.07),(.6,.10,.07,.05,.06,.06,.06),(13.0,.12,.10,.08,.06,.06,.06),(4.6,.02,.02,.03,.04,.05,.05),(5.1,.07,.06,.04,.06,.07,.07)]
A=188.43*sum(m[0]*np.array(m[1:]) for m in M);aw=A/(A+np.pi*D*H);three=lambda v:[round(float(v[i]),3) for i in(1,3,5)]
G=[(11,1.8),(12.5,3),(14.5,2.5),(15.5,2),(25,-1.3),(33,-3),(45,-4.6)]
if __name__=='__main__':
    root=os.path.abspath(sys.argv[1]) if len(sys.argv)>1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)));o=tempfile.mkdtemp();c=s/2
    m=lambda a,**k:dict(soak=three(a),stop=[30,40,50],**k);w={'rooms':{'r':dict(x=[0,s],z=[0,s],high=H,open='courtyard',wall=m(aw,rough=.2),floor=m([.02,.22,.27,.25,.23,.10]),full=0,out=[0]*9)}}
    z=c-20;P={f'p{i}':{'world':w,'push':0,'secs':4.5,'from':{'x':c,'z':z,'y':1.5},'ear':{'x':c+(3 if i%2 else -3),'z':z+(d*d-9)**.5,'h':0}} for i,(d,_) in enumerate(G)};P['ref']={'world':w,'push':0,'secs':1,'from':{'x':c,'z':c,'y':1.6},'ear':{'x':c,'z':c+1,'h':0}}
    click(P,root,o+'/p.json',o);T=[];E={}
    for k in P:
        x,sr=sf.read(f'{o}/{k}.wav');p=(x**2).sum(1);i=int(np.argmax(p>.05*p.max()));y=x.copy()
        if k=='ref':y[i+int(.004*sr):]=0
        E[k]=np.mean([(band(y,f,sr)**2).sum() for f in(500,1000)])
        if k!='ref':T.append([fall(band(x[i+96:],f,sr),sr,-5,-35) for f in F])
    print('Hz       ',*(f'{f:5d}' for f in F));print('T30 real ',*(f'{v:5.2f}' for v in REAL));print('T30 ours ',*(f'{v:5.2f}' for v in np.median(T,0)))
    print('metres      ',*(f'{d:5.1f}' for d,_ in G));print('strength real',*(f'{v:5.1f}' for _,v in G));print('strength ours',*(f"{10*np.log10(E[f'p{i}']*100/E['ref']):5.1f}" for i in range(len(G))))
