import sys;sys.path.insert(0,'tools2')
import importlib,glob,json,re,numpy as np,subprocess,soundfile as sf
src=open('tools2/score.py').read().split('for a in sys.argv')[0];exec(src)
def rd(f):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar','48000','-'],capture_output=True).stdout,np.float32)
W={'cart':['vehicle','creak','train'],'lost':['whistle','tin whistle'],'v':['creak','winch','ratchet'],'wheel':['ratchet','winch','clockwork'],'s':['latch','ratchet','click'],'t':['creak','rubble','thud'],'h':['thud','cloth']}
U={'cart':'cart','v':'valve','t':'timber','h':'pat','s':'dial'}
nb=len(BASE)
def one(n,x,want,extra):
    s=N.listen([x[:R*10]])[0];o=[BASE[i] for i in np.argsort(-s[:nb])];p=[N.KEYS[i] for i in np.argsort(-s)]
    print(n.ljust(20),f'{len(x)/R:.2f}s their list {min(o.index(w) for w in want)+1:2d} {o[:3]}   with fairer words: {p.index(extra)+1 if extra else ""} {p[:3]}',flush=True)
for f in sys.argv[1:] or sorted(glob.glob('new/seven/*.wav')):
    n=f.split('/')[-1].rsplit('.',1)[0];k=re.match('cart|lost|wheel|[vsth]',n[1:] if n[0]=='x' else n).group();one(n,rd(f),W[k],U.get(k))
if len(sys.argv)<2:
    S=[rd(f"new/seven_final/safe_click{k}.wav") for k in range(5)];z=np.zeros(int(.2*R)*12+R)
    for j in range(12):q=S[j%5];z[int(.2*R)*j:][:len(q)]+=q
    one('safe clicks turning',z,W['s'],'dial')
    for n,k in(('cart_passing','cart'),('whistle','lost'),('valve_turn0','v'),('ns3_wheel_ratchet','wheel'),('safe_tooth0','s')):one('OLD '+n,rd(f'ours/{n}.flac'),W[k],U.get(k))
