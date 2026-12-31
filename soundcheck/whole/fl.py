"""Echo that repeats at one spacing, in every chapter of an episode 2 recording: python3 fl.py OUT/*.pcm"""
import sys,os,numpy as np;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'));import flutter as F
for f in sys.argv[1:]:
    x=np.fromfile(f,'<i2').reshape(-1,2)/32768.
    print(os.path.basename(f),len(x)//48000,'s',[(round(g['every'],1),round(g['comb'],2),round(g['secs']),F.clock(g['at'][0])) for g in F.places(x)])
