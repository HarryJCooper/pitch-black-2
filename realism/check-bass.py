"""Does bass carry down a tunnel as it does in a real one?   python realism/check-bass.py [ENGINE_ROOT...]
A small concrete tunnel measured from 25 to 200 m (long.json, "mine"), by octave, set against the level at 25 m. "own decay" is the simplest rule there is: a level that falls 60 dB in the distance sound covers in the time that pitch takes to fall 60 dB.
The real one bends, so past about 40 m there is no straight line to the source. Ours is straight. That matters for treble, much less for bass, whose waves are as long as the tunnel is wide."""
import sys,os,json,tempfile,numpy as np
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
import soundfile as sf
from measure import band
from score import click
D=json.load(open(H+'/long.json'));M=D['mine'];F=(125,250,500,1000,2000);G=[(0,1),(2,3,4),(5,6,7),(8,9,10),(11,12)];say=lambda a:' '.join(f'{v:6.1f}' for v in a)
o=lambda v:np.array([-10*np.log10(np.mean([10**(-v[i]/10) for i in g])) for g in G]);real={int(k):o(v) for k,v in M['db'].items()};rt=np.array([np.mean([M['rt'][i] for i in g]) for g in G]);own=lambda d:60*d/343/rt
if __name__=='__main__':
    w,h,l=M['size'];lasts=[round(float(v),2) for v in (rt[0],*rt,1.5,.9,.5)];place=lambda d:{'world':{'rooms':{'r':{'x':[0,w],'z':[0,l],'high':h,'wall':'concrete','floor':'concrete','lasts':lasts}}},'from':{'x':w/2,'z':100,'y':1.2},'ear':{'x':w/2,'z':100+d,'h':0},'push':0,'secs':6}
    print('dB below the level at 25 m, at',F,'Hz')
    R={}
    for root in sys.argv[1:] or [os.path.dirname(H)]:
        d=tempfile.mkdtemp();click({f'm{k}':place(k) for k in real},os.path.abspath(root),d+'/p.json',d);E={}
        for k in real:x,sr=sf.read(f'{d}/m{k}.wav');E[k]=np.array([10*np.log10((band(x,f,sr)**2).sum()) for f in F])
        R[os.path.basename(os.path.abspath(root))]=E
    for k in sorted(real):
        if k==25:continue
        print(f'{k:4d} m  real      {say(real[k]-real[25])}\n        own decay {say(own(k)-own(25))}');[print(f'        {n[:9]:9s} {say(E[25]-E[k])}') for n,E in R.items()]
    ks=[k for k in real if k>25];miss=lambda f:say(np.mean([abs(f(k)-(real[k]-real[25])) for k in ks],0));print('typical miss, own decay',miss(lambda k:own(k)-own(25)));[print(f'typical miss, {n[:9]:9s}',miss(lambda k:E[25]-E[k])) for n,E in R.items()]
