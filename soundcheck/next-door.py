"""Reads what next-door.cjs wrote: how much of a click next door is ring (after .1 s), in the game and by the engine alone.   python3 next-door.py OUT"""
import json,sys,numpy as np
SR=48000;out=sys.argv[1]
def look(y):
    e=(y.astype(float)**2).sum(1);k=int(np.argmax(e>e.max()*.05));e=e[k:k+int(2.4*SR)]
    b=lambda a,z:10*np.log10(e[int(a*SR):int(z*SR)].sum()+1e-14)
    first=b(0,.08);return [b(.1,.3)-first,b(.3,.8)-first,b(.8,1.6)-first],first
rows=json.load(open(out+'.json'));y=np.fromfile(out+'.f32','<f4').reshape(-1,2);bad=0
print('ring at .1 to .3, .3 to .8, .8 to 1.6 s, dB against the first .08 s:  game | engine alone | game less engine')
for i,r in enumerate(rows):
    a=int((r['at']+.0)*SR);g,f=look(y[a:a+int(r['secs']*SR)]);w,h=look(np.fromfile(f'{out}-engine-{i}.f32','<f4').reshape(-1,2)[int(.4*SR):])
    d=[p-q for p,q in zip(g,w)];flag=d[0]<-6 or d[1]<-6;bad+=flag
    fmt=lambda v:' '.join('%6.1f'%x for x in v);print(('DULL ' if flag else 'ok   ')+r['name'].ljust(48),fmt(g),'|',fmt(w),'|',fmt(d),'| links',r.get('links'))
print('NO ROOM PASSES ANY RING ON: the engine is not told what the game plays') if rows and not any(r.get('links') for r in rows) else None
print(len(rows),'doorways,',bad,'where the next room rings over 6 dB too little')
