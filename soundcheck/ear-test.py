"""A one-minute listening test on one page: hear a clip with no speech, say where you are. It checks the games, and these tools, against an ear.
   python3 soundcheck/ear-test.py plan.json OUTDIR
plan.json: [{"src": recording or folder, "build": "Main version", "places": {"The crypt": "A crypt under a church", ...}, "ask": ["The crypt", ...]}, ...]
Clips are the most usual five seconds of each place, not the most telling. OUTDIR gets index.html, clips/1.mp3 and so on, and key.json."""
import json,random,subprocess,sys,wave
from pathlib import Path
import numpy as np
from ears import find,load,SR,FPS,db
SECS=5
def usual(p):
    """Where the most typical speech-free stretch starts: closest to the place's own middle, and with something to hear in it."""
    p.hear();n=int(SECS*FPS);e=db(p.b.m)[:,:];q=~p.on;mid=np.median(e[q],0);c=np.concatenate([[0],np.cumsum(p.on)]);best=[]
    for a in range(int(3*FPS),p.b.n-n-FPS,FPS//2):
        if c[a+n]-c[a]:continue
        w=e[a:a+n];best.append((float(abs(np.median(w,0)-mid).mean()-.15*min(20,np.ptp(np.percentile(p.b.loud[a:a+n],[20,99])))),a/FPS))
    if not best:sys.exit(f'{p.name}: nowhere is free of speech for {SECS} seconds')
    return min(best)[1]
def clip(p,at,out):
    x=load(p.file,p.start+at,SECS);x-=x.mean(0);loud=np.sqrt((x**2).mean());g=min(10**(-26/20)/max(loud,1e-6),.89/max(abs(x).max(),1e-6),10**(18/20))
    f=int(.05*SR);r=np.linspace(0,1,f)[:,None];x=x*g;x[:f]*=r;x[-f:]*=r[::-1]
    w=out.with_suffix('.wav')
    with wave.open(str(w),'wb') as h:h.setnchannels(2);h.setsampwidth(2);h.setframerate(SR);h.writeframes((x*32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(w),'-map_metadata','-1','-b:a','192k',str(out)],check=True);w.unlink()
def main(plan,out):
    out=Path(out);(out/'clips').mkdir(parents=True,exist_ok=True);rng=random.Random(7);Q=[]
    for b in json.loads(Path(plan).read_text()):
        P={p.name:p for p in find(b['src'])}
        for name in b['ask']:
            wrong=rng.sample([v for k,v in b['places'].items() if k!=name],3);o=wrong+[b['places'][name]];rng.shuffle(o);at=usual(P[name])
            Q.append(dict(build=b['build'],place=name,right=b['places'][name],options=o,at=round(P[name].start+at,1),p=P[name]))
    rng.shuffle(Q)
    for i,q in enumerate(Q,1):clip(q['p'],q['at']-q['p'].start,out/f'clips/{i}.mp3');q['file']=f'clips/{i}.mp3';del q['p'];print(i,q['build'],q['place'],q['at'],q['options'])
    (out/'key.json').write_text(json.dumps(Q,indent=1));t=(Path(__file__).parent/'ear-test.html').read_text()
    (out/'index.html').write_text(t.replace('/*CLIPS*/[]',json.dumps(Q).replace('<','\\u003c')))
if __name__=='__main__':main(*sys.argv[1:3])
