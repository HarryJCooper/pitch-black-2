import sys,re,numpy as np,subprocess,json; sys.argv=['x','zz']; exec(open('make_sounds.py').read().split("# ---------------------------------------------------------------- footsteps")[0])
S='/tmp/pitch-black'; sys.argv=['x',str(ROOT.parent),S+'/clips']; ns={'__name__':'e'}; exec(open(S+'/extract.py').read(),ns)
def band(x):
    X=abs(np.fft.rfft(x))**2;f=np.fft.rfftfreq(len(x),1/R);t=X.sum();return ' '.join(f"{10*np.log10(X[(f>=a)&(f<b)].sum()/t+1e-9):6.1f}" for a,b in((0,120),(120,400),(400,1000),(1000,3000),(3000,8000),(8000,24000)))
def mine(n): return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(OUT/(n+'.flac')),'-f','f32le','-ac','1','-']),'<f4').astype(float)
print('clip            A-lvl  <120 120-400 400-1k 1-3k 3-8k >8k')
for n in ['step0','step0_var1','boot0','bump','quad','mega','burst','pass','crash','wind','v_no_dodge','v_no_wake','ep_flood_amb','ep_waterpump']:
    x=ns['clip'](n).mean(1).astype(float); print(f"old {n:11}{aw(x):7.1f}",band(x))
for n in ['st_stone0','st_stone2','st_wet0','st_metal0','st_wood0','st_grit0','st_soft0','boot0','bump','quad_idle','quad','quad_hard','quad_tyre0','quad_bump0','quad_slide0','ride_post0','mega','mega_call0','mega_miss0','mega_hit0']:
    x=mine(n); print(f"new {n:11}{aw(x):7.1f}",band(x))
