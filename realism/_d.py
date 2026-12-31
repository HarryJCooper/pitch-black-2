import sys,os,tempfile,numpy as np,soundfile as sf
sys.path.insert(0,'/tmp/fl/wk56/realism')
from measure import band
from score import click
W={'rooms':{'r':{'x':[-30,30],'z':[-30,30],'high':20,'dead':True}}}
O=tempfile.mkdtemp();P={}
for a in(0,45,90,135,180):P[f'd{a}']=dict(world=W,push=0,secs=1,ear=dict(x=0,z=0,h=0),**{'from':dict(x=0,z=-3,y=1.6,facing=np.pi-np.radians(a))},part='all')
click(P,sys.argv[1],O+'/t.json',O+'/o')
E=lambda k:np.array([10*np.log10((band(sf.read(f'{O}/o/{k}.wav')[0],f,48000)**2).sum()) for f in(125,250,500,1000,2000,4000,8000,16000)])
e=E('d0')
for a in(45,90,135,180):print(a,np.round(e-E(f'd{a}'),1))
