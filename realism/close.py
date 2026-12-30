"""Somebody close to your ear: how much louder each ear hears them than from three metres, past what distance alone does, against the exact sum for a hard ball the size of a head.   python realism/close.py [ENGINE_ROOT] [--out DIR]
The sound is a quiet one (ref .4): loud ones are kept from getting louder within a third of a metre or so for each 1 of ref, to spare phones"""
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import numpy as np,soundfile as sf
from score import click
from measure import band
from scipy.special import spherical_jn,spherical_yn,eval_legendre
# a hard ball for a head, a point source at r, exact series (Rabinowitz 1993, Duda and Martens 1998): pressure at the ear over what the sound would be there with no head, at its middle
def ball(f,r,th,a=.0875):
    k=2*np.pi*f/343;m=np.arange(0,int(k*r+30) if r<1 else int(k*a*2+40));kr,ka=k*r,k*a
    h=lambda x:spherical_jn(m,x)-1j*spherical_yn(m,x);hd=lambda x:spherical_jn(m,x,True)-1j*spherical_yn(m,x,True)
    with np.errstate(all='ignore'):t=(2*m+1)*eval_legendre(m,np.cos(th))*h(kr)/hd(ka)
    t=t[np.isfinite(t)];return abs(r/(k*a*a)*t.sum())
B=(125,250,500,1000,2000,4000,8000);D=(.15,.25,.5,1,3);a=sys.argv[1:];out='/tmp/realism/close'
if '--out' in a:i=a.index('--out');out=a[i+1];del a[i:i+2]
ROOT=os.path.abspath(a[0]) if a else os.path.dirname(os.path.dirname(os.path.abspath(__file__)));os.makedirs(out,exist_ok=True)
P={f'{az}_{d}':dict(world=dict(rooms=dict(r=dict(x=[-50,50],z=[-50,50],high=30,open=True))),push=0,secs=.3,part='straight',**{'from':dict(ref=.4,g=2.5,x=d*np.sin(np.radians(az)),z=-d*np.cos(np.radians(az)),y=1.6),'ear':dict(x=0,z=0,h=0)}) for az in(0,45,90) for d in D}
click(P,ROOT,out+'/p.json',out+'/w');np.set_printoptions(precision=1,suppress=True,linewidth=200)
E={k:np.array([10*np.log10((band(sf.read(f'{out}/w/{k}.wav')[0],b,48000)**2).sum(0)+1e-20) for b in B]) for k in P}
M=[]
for az in(0,45,90):
    for d in D[:-1]:
        # against 3 m, with the plain 1/distance put back
        g=E[f'{az}_{d}']-E[f'{az}_3']+20*np.log10(d/3);rng=[np.radians(x) for x in(abs(100-az),100+az)]   # ears at 100 degrees; right then left
        q=np.array([[np.mean([20*np.log10(ball(f*j,d,t)/ball(f*j,3,t)) for j in(.8,.9,1,1.12,1.25)]) for t in rng] for f in B])
        print(f'{az:3} deg {d} m  near ear ours',g[:,1],' exact',q[:,0],'\n              far ear ours',g[:,0],' exact',q[:,1])

        M+=[abs(g[:,1]-q[:,0]),abs(g[:,0]-q[:,1])]
print('usual miss, dB: 15 cm %.1f   25 cm %.1f   half a metre %.1f   a metre %.1f'%tuple(np.mean([M[i] for i in range(len(M)) if i//2%4==j]) for j in range(4)))
