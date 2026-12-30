"""Takes some of the deep bass out of the traced echoes of big hard rooms, which came out heavier than the engine's own. Run once on a fresh pb3d/echoes-listener.
  python stealth/tools/lighten.py"""
import json,numpy as np
from pathlib import Path
from scipy.signal import lfilter,welch
P=Path(__file__).resolve().parents[2]/'pb3d';J=P/'echoes-listener.json';d=json.loads(J.read_text())
if d.get('lightened'):raise SystemExit('done already')
b=bytearray((P/'echoes-listener.bin').read_bytes());R=d['rate']
CUT={'The long way out/drain':-6,'The long way out/bore':-5,'The long way out/well':-4.5,'The undercroft/vault':-4.5,'The undercroft/walk':-3,'The undercroft/servery':-3,'The undercroft/refectory':-3}
def shelf(db,f=230,S=.9):
    A=10**(db/40);w=2*np.pi*f/R;c=np.cos(w);a=np.sin(w)/2*np.sqrt((A+1/A)*(1/S-1)+2);q=2*np.sqrt(A)*a
    B=[A*((A+1)-(A-1)*c+q),2*A*((A-1)-(A+1)*c),A*((A+1)-(A-1)*c-q)];D=[(A+1)+(A-1)*c+q,-2*((A-1)+(A+1)*c),(A+1)+(A-1)*c-q];return np.array(B)/D[0],np.array(D)/D[0]
def oct_(x,f):
    g,p=welch(x,R,nperseg=8192,axis=0);k=(g>f/1.41)&(g<f*1.41);return 10*np.log10(p[k].sum())
for n,db in CUT.items():
    for q in d['rooms'][n]['parts']:
        at,m,g=q;x=np.frombuffer(b,'<i2',m*2,at).reshape(m,2)*g/32767;y=lfilter(*shelf(db),x,axis=0);k=abs(y).max()
        if q is d['rooms'][n]['parts'][-1]:print(n,'125 Hz against 1 kHz: %.1f, now %.1f'%(oct_(x,125)-oct_(x,1000),oct_(y,125)-oct_(y,1000)))
        q[2]=float(k);b[at:at+m*4]=np.rint(y/k*32767).astype('<i2').tobytes()
d['lightened']=True;J.write_text(json.dumps(d));(P/'echoes-listener.bin').write_bytes(b)
