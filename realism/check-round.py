"""Our courtyard against a big round one.   python realism/check-round.py [ENGINE_ROOT]
The palace of Charles V, Granada: a round court 30 m across under open sky, inside two storeys of galleries 5 m deep. T30 and EDT over the audience, from Almagro-Pastor et al. 2022 (Acoustics 4, 800, CC BY 4.0), tables 1 and 5, read from the paper.
Open floor 687 m2 and 9391 m3, so 13.7 m high on average; 17,907 m3 with the galleries. We have no round rooms or galleries, so two square boxes stand in: one as big as the open part, one as big as all of it. The match can only be rough."""
import sys,os,tempfile,numpy as np,soundfile as sf
H=os.path.dirname(os.path.abspath(__file__));root=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else H+'/..');sys.path.insert(0,H)
from score import click
from measure import band,T
F=(125,250,500,1000,2000,4000);say=lambda a:' '.join(f'{v:5.2f}' for v in a);o=tempfile.mkdtemp();P={}
for n,A,h in(('open',687,13.67),('all',1257,14.2)):
    s=A**.5
    for k,(x,z) in enumerate(((.5,.62),(.35,.7),(.66,.8))):P[f'{n}{k}']={'world':{'rooms':{'r':dict(x=[0,s],z=[0,s],high=h,open='courtyard',wall='stone',floor='stone',full=0,out=[0]*9)}},'push':0,'secs':5,'from':{'x':s*.5,'z':s*.2,'y':1.5},'ear':{'x':s*x,'z':s*z,'h':0}}
click(P,root,o+'/p.json',o)
print('Hz                        ',F);print('T30 real                  ',say((2.43,2.40,2.25,2.24,2.09,1.81)));print('EDT real                  ',say((2.20,2.10,2.08,2.08,1.93,1.61)))
for n in('open','all'):
    t=[]
    for k in range(3):x,sr=sf.read(f'{o}/{n}{k}.wav');i=int(np.argmax((x**2).sum(1)>.1*(x**2).sum(1).max()));t.append([[T((band(x,f,sr)**2).sum(1)[i:],sr,*r) for f in F] for r in((-5,-35),(0,-10))])
    t=np.nanmean(t,0);print(f'T30 ours, box like {n:5s}  ',say(t[0]));print(f'EDT ours, box like {n:5s}  ',say(t[1]))
