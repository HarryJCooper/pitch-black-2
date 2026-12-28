"""Keep one take of each line: every word right, the closest to the character's own voice, with its pauses in the right places. Trims the silence."""
import json
from pathlib import Path
import numpy as np
from scipy.io.wavfile import read,write
O=Path(__file__).resolve().parents[1]/'output/voices';T=json.loads((O/'takes.json').read_text())
PICK=dict(epc_t29=0,no_you=2,kb=2,epc_h14=4,u15=2,epc_h13=1,nu_v_recognised=5,nr_dome_finn=1,nr_ward_soft=5,nr_door_phone=4,nr_door_twice=5,nr_knock_answer=1,nr_knock_door=4,nr_knock_hand=3,nr_knock_hall=5,nr_stairs_order=4,nr_pipes_done=0,nr_watch_listen=2,nr_watch_there=3,nr_watch_reset=0,nr_watch_grab=0,nr_watch_post=1,nr_watch_turn=2,nr_yard_call=0,nr_yard_under=2,nr_yard_guard=2,nr_rail_token=0,nr_cover_pump=0,nr_cover_train=2,nr_cover_stone=5,nr_les_one=4,nr_les_two=2,nr_les_three=0,nr_les_four=2,nr_les_last=1,nr_les_school=0,nr_les_song=3,nr_les_finn=1,nr_yard_order=0,nr_lake_finn=0,nr_lake_gate=4,nr_lake_leave=1,nr_lake_bell=1,nr_lake_wind=5,nr_tank_finn=1,nr_lock_memory=2,lw_helpChoice=3,lw_courierChoice=1,lw_churchBonus=0,lw_churchEmpty=3,lw_courierOffer=2,nm_mid_seller_return=1,epd12=2,epd17=0,epd22=1,epd27=2,nc_w_alarm=0,nc_w_pump=1,nc_w_here=3,nc_w_wrong=1,epd31=3,epd40=4,op_title=0,c6=0,nm_post_tune=2,navvault=4,da_near=5,lw_nearPerson=2,lw_useClue=1,lw_churchIntro=1,lw_courierEscape=2,lw_tail=4,lw_archive=5,epd25=4,x0=5,qs=2,x1=2,x2=1,x3=5,x4=4,t1=3,t2=0,nu_v_record=1,m1=0,nb_r09=3,epc_b3=4,nr_price_stall=2,nr_price_help=4,nr_price_seller=2,nr_lamp_word=5,nr_door_private=3,nr_door_password=5,nr_owl_question=3,nr_door_knees=5)
out={}
for k,n in PICK.items():
    r,a=read(O/f'{k}-{n}.wav');x=a/32768;e=np.sqrt(np.convolve(x*x,np.ones(240)/240,'same'));on=np.where(e>max(e)*.02)[0]
    i,j=max(0,on[0]-int(.035*r)),min(len(x),on[-1]+int(.12*r));y=x[i:j].copy();f=int(.006*r);y[:f]*=np.linspace(0,1,f);g=int(.05*r);y[-g:]*=np.linspace(1,0,g)
    write(O/f'{k}.wav',r,np.rint(y*32767).astype('<i2'));out[k]={**T[f'{k}-{n}'],'keep':[int(i),int(j)]};print(k,n,round(len(y)/r,2))
# Mother's own first take of the choice (v_e7), then only the last three words of the new one.
r,a=read(O/'nr_door_twice.wav');x=a/32768;e=np.sqrt(np.convolve(x*x,np.ones(480)/480,'same'));quiet=e<max(e)*.03
runs=[];i=0
while i<len(x):
    j=i
    while j<len(x) and quiet[j]:j+=1
    if j-i>.12*r and i>.5*len(x) and j<len(x)-.4*r:runs.append((i,j))
    i=max(j,i+1)
cut=runs[-1];tail=x[cut[1]-int(.03*r):];_,m=read(O/'ref-mum.wav');m=m/32768
while abs(m[-1])<.01:m=m[:-1]
loud=lambda y:np.sqrt(np.mean(y[np.abs(y)>.02]**2))
tail=tail*loud(m)/loud(tail);tail[:int(.01*r)]*=np.linspace(0,1,int(.01*r))
y=np.concatenate([m,np.zeros(int(.62*r)),tail]);y*=min(1,.95/max(abs(y)));write(O/'nr_door_twice.wav',r,np.rint(y*32767).astype('<i2'))
out['nr_door_twice']['text']=json.loads((O.parents[1]/'pass10/lines.json').read_text())['nr_door_twice'][1];out['nr_door_twice']['before']='v_e7'
print('Mother',round(len(m)/r,2),'s then',round(len(tail)/r,2),'s; pauses',[(round(a/r,2),round(b/r,2)) for a,b in runs])
(O/'chosen.json').write_text(json.dumps(out,indent=1)+'\n')
