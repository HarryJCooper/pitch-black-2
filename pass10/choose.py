"""Keep one take of each line: every word right, the closest to the character's own voice, with its pauses in the right places. Trims the silence."""
import json
from pathlib import Path
import numpy as np
from scipy.io.wavfile import read,write
O=Path(__file__).resolve().parents[1]/'output/voices';T=json.loads((O/'takes.json').read_text())
PICK=dict(nr_door_phone=4,nr_door_directions=5,nr_door_twice=5,nr_knock_answer=1,nr_knock_door=4,nr_knock_hand=3,nr_knock_hall=5,nr_stairs_order=4,nr_pipes_done=0,nr_watch_listen=2,nr_watch_there=3,nr_watch_reset=0,nr_watch_grab=0,nr_watch_post=1,nr_watch_turn=2)
out={}
for k,n in PICK.items():
    r,a=read(O/f'{k}-{n}.wav');x=a/32768;e=np.sqrt(np.convolve(x*x,np.ones(240)/240,'same'));on=np.where(e>max(e)*.02)[0]
    i,j=max(0,on[0]-int(.035*r)),min(len(x),on[-1]+int(.12*r));y=x[i:j].copy();f=int(.006*r);y[:f]*=np.linspace(0,1,f);g=int(.05*r);y[-g:]*=np.linspace(1,0,g)
    write(O/f'{k}.wav',r,np.rint(y*32767).astype('<i2'));out[k]={**T[f'{k}-{n}'],'keep':[int(i),int(j)]};print(k,n,round(len(y)/r,2))
(O/'chosen.json').write_text(json.dumps(out,indent=1)+'\n')
