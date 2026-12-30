# loudest.py RECORDING: is anything loud enough to hurt? The usual voice in the game is taken as 58 dB(A), as in handover/levels.md.
# Held for 10 seconds nothing may pass 75, the level the WHO allows children 40 hours a week of. In any fifth of a second, 80.
import sys,glob,os,numpy as np
from scipy.signal import bilinear,lfilter
SR=48000;VOICE=-26.8;w=[2*np.pi*x for x in (20.598997,107.65265,737.86223,12194.217)]
den=np.polymul([1,2*w[3],w[3]**2],[1,2*w[0],w[0]**2]);B,A=bilinear([w[3]**2*10**(1.9997/20),0,0,0,0],np.polymul(np.polymul(den,[1,w[2]]),[1,w[1]]),SR);bad=0
for p in sorted(glob.glob(sys.argv[1]+'/[0-9]*.pcm'),key=lambda p:int(os.path.basename(p)[:-4])):
    x=lfilter(B,A,np.memmap(p,'<i2',mode='r').reshape(-1,2).astype(np.float32)/32768,axis=0);n=SR//5;e=(x[:len(x)//n*n].reshape(-1,n,2)**2).mean(1).max(1)+1e-12
    held=np.convolve(e,np.ones(50)/50,'valid') if len(e)>50 else e;a,b=(58-VOICE+10*np.log10(v.max()) for v in (held,e));no=a>75 or b>80;bad+=no
    print(os.path.basename(p)[:-4],'held %.0f at %d s, moment %.0f at %d s'%(a,held.argmax()/5,b,e.argmax()/5),'TOO LOUD' if no else '')
print('FAIL' if bad else 'PASS','nothing is loud enough to hurt');sys.exit(bad>0)
