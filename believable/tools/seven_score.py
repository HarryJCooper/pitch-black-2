import sys,subprocess,numpy as np,json
sys.path.insert(0,'tools2');import named as N
R=48000
X={'cart':'a wooden cart rolling over cobblestones','valve':'a squeaky valve wheel being turned','dial':'a combination safe dial being turned','timber':'wood creaking and straining under a heavy load','pat':'a hand patting someone on the shoulder','slap':'a slap','step':'a creaking floorboard'}
XK=list(X);BASE=list(N.KEYS)
N.D.update(X);N.KEYS[:]=BASE+XK
import torch;torch.set_num_threads(4)
def load(i):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'big/a/{i}','-f','f32le','-ac','1','-ar','48000','-'],capture_output=True).stdout,np.float32)
def show(ids,want,w=4.,step=3.):
    for i in ids.split():
        x=load(i);c=[(a,x[int(a*R):int((a+w)*R)]) for a in np.arange(0,max(.01,min(len(x)/R-w,45)+step),step)];c=[q for q in c if len(q[1])>R*.15 and abs(q[1]).max()>1e-3]
        if not c:continue
        o=[(N.rank(s,want),a) for s,(a,_) in zip(N.listen([y for _,y in c]),c)];o.sort(key=lambda q:q[0][0])
        print(i,f'{len(x)/R:.0f}s',[(float(round(a,1)),r[0],r[1][:3]) for r,a in o[:4]],'median',int(np.median([r[0] for r,_ in o])),flush=True)
for a in sys.argv[1:]:
    p=a.split(':');print('==',p[1]);show(p[0],p[1].split(','),*(map(float,p[2].split('/')) if len(p)>2 else()))
