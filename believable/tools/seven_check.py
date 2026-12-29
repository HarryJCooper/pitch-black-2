import sys
from judge import *
import glob,clap,json
from embed import door
from bellcheck import load
OLD={r['name']:r for r in json.load(open('scores.json'))}
for k,n in(('creak','cart_pass'),('creak','timber'),('creak','valve'),('latch','safe'),('latch','wheel'),('chain','wheel'),('cloth','hand')):
    f=sorted(glob.glob(f'new/seven_final/{n}*.wav'));X=clap.audio([door(load(x)) for x in f]);J=judge([k]);m=made(k,X,J);print(n,'as',k,'made',m.round(2),'like',[round(float(like(k,X[j:j+1])[0])) for j in range(len(f))],flush=True)
