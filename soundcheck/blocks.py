"""Does live sound step at the edges of the audio blocks (a crackle)? python3 blocks.py RECORDING.pcm|.f32 ...  A handful of jumps in a chapter is usual, hundreds is a fault. Only real-time recordings can show it."""
import sys,numpy as np
for f in sys.argv[1:]:
    x=(np.fromfile(f,'<f4').reshape(-1,2).astype(float).sum(1)/2 if f.endswith('.f32') else np.fromfile(f,'<i2').reshape(-1,2).astype(float).sum(1)/65536);d=abs(np.diff(x,2));n=len(d)//128*128;D=d[:n].reshape(-1,128)
    m=np.median(D,1)+3e-5;P=(D>25*m[:,None]).sum(0);o=int(P.argmax());oth=np.delete(P,[(o+k)%128 for k in(-1,0,1)]);z=x[:len(x)//128*128].reshape(-1,128);dead=int(((abs(z).max(1)==0)[1:-1]).sum())
    bad=np.flatnonzero(D[:,o]>25*m);t=bad*128/48000
    print(f[-14:],len(x)//48000,'s  edge',o,'jumps there',int(P[o]),'usual',round(float(np.median(oth)),1),'silent blocks',dead,'secs with any',len(set(t.astype(int))),'first/last',t[:1].round(),t[-1:].round())
