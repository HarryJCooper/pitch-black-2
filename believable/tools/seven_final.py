"""Final names for the seven sounds, trimmed, at 48 kHz mono, with what was done to each."""
from seven import *
import json,os,glob,shutil
from bellcheck import load as rd
M=json.load(open(OUT+'meta.json'));F='new/seven_final/';shutil.rmtree(F,ignore_errors=True);os.makedirs(F);O={}
def put(n,x,ids,edit):
    x=x/abs(x).max()*.7;sf.write(F+n+'.wav',x,R,subtype='PCM_24');O[n]=dict(id=ids,edit=edit)
def old(n,s):
    m=M[s];put(n,rd(OUT+s+'.wav'),m['ids'] if len(m['ids'])>1 else m['ids'][0],m['edit'])
for n,s in dict(cart_pass0='cart_pass',cart_pass1='cart_pass_b',lost_whistle0='lost_whistle0',lost_whistle1='lost_whistle1',lost_whistle2='lost_whistle2',valve_pull0='v0',valve_pull1='v1',valve_pull2='v2',valve_pull3='v4',wheel_ratchet0='wheel_ratchet1',wheel_ratchet1='wheel_ratchet2',timber_strain0='t0',timber_strain1='t3',timber_strain2='t6',timber_strain3='t8').items():old(n,s)
for k,i in enumerate(('495234','495235','495236','495237','495238')):
    x=hp(load(i)[:R],200);p=int(abs(x[:R//4]).argmax());put(f'safe_click{k}',fade(x[max(0,p-240):p+int(.16*R)],.001,.06),int(i),'One click of a real ratchet, trimmed, low rumble taken out')
old('hand_shoulder0','h4')
put('hand_shoulder1',rd(OUT+'xhand_f.wav'),389533,'A hand taking hold of cloth, slowed to 0.7')
put('hand_shoulder2',rd(OUT+'xhand_a.wav'),[371035,389533],'A hand taking hold of cloth, slowed to 0.8, with a very soft pat on a shoulder under the start')
json.dump(O,open('new/seven_final.json','w'),indent=1)
