"""Our street against a real one.   python realism/check-street.py [ENGINE_ROOT]
Rue Kervegan, Nantes: 7.9 m wide, 18 m high, 105 m modelled, pistol at 1.65 m, 50 m from one end. Decay and level are from Billon and Picaut 2010 (CFA Lyon, hal-00542589), third octaves, the air's share taken out.
The level along the street at 1 kHz is from Picaut et al. 2005 (Applied Acoustics 66, 149), table 2, the mean of nine microphones, with the source at the end of the street instead.
An Antigravity agent copied the tables. Nobody has checked them against the papers since, but they agree with the authors' article in Acoustique et Techniques 62."""
import sys,os,tempfile,numpy as np,soundfile as sf
H=os.path.dirname(os.path.abspath(__file__));root=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else H+'/..');sys.path.insert(0,H)
from score import click
from measure import band,T
F=(500,1000,2000,4000);air=np.array([.0023,.0041,.0095,.0306]);D=(6,10,20,28,36,42,50)
DECAY=(1.48,1.41,1.30,1.25);DROP=(-14.7,-13.6,-12.9,-13.9);ALONG=(115.62,113.24,110.31,107.31,105.58,103.67,102.88)
room=dict(x=[0,7.9],z=[0,105],high=18,open='street',wall='stone',floor='stone',full=0,out=[0]*9);o=tempfile.mkdtemp();L=[];R=[]
click({f'd{d}_{n}':{'world':{'rooms':{'r':room}},'push':0,'secs':3.5,'from':{'x':3.95,'z':50,'y':1.65},'ear':{'x':3.95+.3*(n-1),'z':50+d,'h':0}} for n in range(3) for d in D},root,o+'/p.json',o)
for d in D:
    e=[]
    for n in range(3):x,sr=sf.read(f'{o}/d{d}_{n}.wav');p=(x**2).sum(1);i=int(np.argmax(p>.1*p.max()));e.append([((q:=(band(x,f,sr)**2).sum(1)).sum(),T(q[i:],sr,-5,-25)) for f in F])
    e=np.array(e);L.append(10*np.log10(e[:,:,0].mean(0))+air*d);R.append(1/(1/np.nanmean(e[:,:,1],0)-air*343/60))
L=np.array(L)-L[0];say=lambda a:' '.join(f'{v:6.2f}' for v in a)
print('Hz                      ',F);print('decay, s          real',say(DECAY),'  ours',say(np.mean(R,0)));print('level 6 to 50 m   real',say(DROP),'  ours',say(L[-1]))
print('1 kHz along it, dB, at',D);print('                  real',say(np.array(ALONG)-ALONG[0]));print('                  ours',say(L[:,1]-air[1]*(np.array(D)-6)))
