import sys,glob,numpy as np,clap,json,re
from judge import *
from embed import door
from bellcheck import load
G={'steps hard':(['you_stone','guard_leather','guard_boots'],['st_stone','boot']),'keys':(['keys_jangle'],['warden_keys']),'radio':(['radio_open','radio_cut','radio_hiss'],['radio_open','radio_cut','chatter'])}
W=np.array(clap.text(['a person whistling a tune','a synthesizer melody','a flute','an alarm']))
for k,(new,old) in G.items():
    J=judge([k])
    for tag,root,ns in(('old','ours/follow',old),('new','new/final',new)):
        for n in ns:
            f=[x for x in sorted(glob.glob(f'{root}/{n}*.wav')) if re.match(rf'{n}\d*\.wav$',os.path.basename(x))];X=clap.audio([door(load(x)) for x in f]);print(k,tag,n,'made',made(k,X,J).round(2).tolist(),'like',[round(float(like(k,X[j:j+1])[0])) for j in range(len(f))],flush=True)
for tag,g in(('old','ours/follow/wh[ab]*.wav'),('new','new/final/whistle_*.wav')):
    f=sorted(glob.glob(g));X=clap.audio([door(load(x)) for x in f]);print(tag,'whistling: a person',(X@W.T)[:,0].round(2).tolist(),'synth',(X@W.T)[:,1].round(2).tolist())
