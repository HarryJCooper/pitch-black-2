"""Is each room in a game as loud as a real room of its size and length would be?   python3 real/sum.py OUT [OUT2]     OUT is what rings.cjs wrote
   For a sound that goes all ways in an ordinary closed room, what comes back after the straight sound is 31200 T/V times what the straight sound is at 10 m, so its strength over the straight sound at distance d follows from the size and the length alone
   (Barron's correction for distance included). A voice or a clap that faces you sends some 2 to 3 dB less into the room. Meant for closed rooms, not for long passages, yards or rooms open to each other. 700 Hz to 2.8 kHz."""
import json,sys,numpy as np
from scipy.signal import butter,sosfiltfilt
SR=48000;S=butter(3,[700,2800],'band',fs=SR,output='sos')
def T(e,i):
    n=480;k=(len(e)-i)//n;c=np.cumsum(e[i+960:][::-1])[::-1];L=10*np.log10(c/c[0]+1e-15);a=np.argmax(L<-3);b=np.argmax(L<-23);return 60/20*(b-a)/SR
for d in sys.argv[1:]:
    print(d);O=[]
    for q in json.load(open(d+'/rings.json')):
        s=q['spec']
        if s.get('open') or not s.get('x') or s['x'][1] is None:continue
        x=np.fromfile(f"{d}/{q['n']}.f32",'<f4').reshape(-1,2).astype(float);e=(sosfiltfilt(S,x,axis=0)**2).sum(1);i0=max(0,int(q['t']*SR)-2000);i=i0+int(e[i0:i0+6000].argmax());t=T(e,i);a,b=s['x'][1]-s['x'][0],s['z'][1]-s['z'][0];V=a*b*s.get('high',3);r=np.hypot(q['at'][0]-q['at'][2],q['at'][1]-q['at'][3])
        got=10*np.log10(e[i+144:].sum()/e[max(0,i-240):i+144].sum());want=10*np.log10(31200*t/V*np.exp(-.04*r/max(t,.05))/(100/r**2));long=max(a,b)/min(a,b,s.get('high',3)*2);O.append(got-want if long<5 else np.nan)
        print(f"  {q['title'][:18]:19}{q['k']:10} {V:6.0f} m3  rings {t:4.2f} s  at {r:.1f} m the room is {got:5.1f} dB over the straight sound, life {want:5.1f}  off {got-want:5.1f}{'' if long<5 else '   a passage'}")
    print('  middle',round(float(np.nanmedian(O)),1),'spread',np.round(np.nanpercentile(O,[10,90]),1))
