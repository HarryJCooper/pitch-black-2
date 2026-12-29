"""What was left: short hums, a bar, a roller shutter, paper, tape buttons, crunches, steps on metal and in the wet."""
import json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt
from bellcheck import load
import shots_make as S,loops_make as L,steps_final as F
R=48000;o=json.load(open('new/final/more.json'))
def put(n,x,i,d,hp=60):
    x=sosfiltfilt(butter(2,hp/(R/2),'high',output='sos'),x);sf.write(f'new/final/{n}.wav',(x/abs(x).max()*.7).astype('float32'),R,subtype='PCM_24');o[n]=dict(id=i,edit=d,secs=round(len(x)/R,1));print(n,round(len(x)/R,1),end='; ')
for k,i in enumerate((469603,469605,469602,469606,469604)):
    e=S.events(load(f'big/a/{i}'),.5,.2,3);put(f'hum_a{k}',e[0]['y'],i,'A man humming to himself for a moment, no tune, trimmed',70)
k=0
for i in(557373,557374):
    for e in S.events(load(f'big/a/{i}'),.35,.2,2)[:3]:put(f'hum_b{k}',e['y'],i,'A man going mmh, no tune, trimmed',70);k+=1
L.path=lambda i:f'big/a/{i}'
for n,i in(('bar_crowd0','484056'),('bar_crowd1','455712')):
    q=L.cuts(i,20)[0];put(n,L.join(q[5],20,70),int(i),f'20 seconds from {q[4]/R:.0f} s, joined end to end',70);print('swing',round(q[1],1))
T=lambda f:sf.read(f'new/shot/{f}.wav')[0]
put('shutter_shop',T('roller_350641_0'),350641,'One event, trimmed');put('shutter_roll',T('roller_202666_0'),202666,'A motor-driven roller door, trimmed')
for k in range(5):put(f'paper{k}',T(f'paper_367506_{k}'),367506,'One rustle, trimmed',90)
put('paper_long',T('paper_497135_0'),497135,'One rustle, trimmed',90)
for k in range(3):put(f'tape_button{k}',T(f'tape_423870_{k}'),423870,'One press, trimmed',90)
put('tape_eject',T('tape_154756_0'),154756,'One event, trimmed',90)
for k in range(5):put(f'crunch_glass{k}',T(f'crunch_69911_{k}'),69911,'One crunch, trimmed',90)
for n,i in(('steps_metal',463665),('steps_wet',501048)):
    ys,at,_=F.rank(i);top=max(abs(y).max() for y in ys)
    for k,y in enumerate(ys):put(f'{n}{k}',y/top,i,'Single steps, trimmed')
json.dump(o,open('new/final/more.json','w'),indent=1)
