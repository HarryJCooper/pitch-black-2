"""Voices for the stealth version: design each character once, then speak every line as them.

  python stealth/voice/render.py audition ENGINE DESIGN_MODEL       design takes of each character's reference line
  python stealth/voice/render.py lines ENGINE CLONE_MODEL [key or character ...]  three takes of a main character's line, two of a bit part's

ENGINE is qwen (Qwen3-TTS 1.7B, Apache 2.0) or voxcpm (VoxCPM2, Apache 2.0), both through mlx-audio.
Auditions go to output/stealth-voice/audition/ENGINE. The chosen reference for each character is
output/stealth-voice/ref-NAME.wav. Takes go to output/stealth-voice/takes. Finished lines are skipped.
"""
import inspect,json,os,re,subprocess,sys,time
from pathlib import Path
import numpy as np,mlx.core as mx
from scipy.io.wavfile import read,write
from mlx_audio.tts.utils import load_model
R=Path(__file__).resolve().parents[2];OUT=R/'output/stealth-voice';V=Path(__file__).parent
CAST=json.loads((V/'cast.json').read_text());LINES=json.loads((V/'lines.json').read_text())
what,engine,model=sys.argv[1:4];want=sys.argv[4:]
def give_way():
    # One voice model at a time on this Mac. Leaves with code 75 when RENDER_BUSY matches a running command; run again to carry on.
    b=os.environ.get('RENDER_BUSY')
    if b and re.search(b,subprocess.run(['ps','axo','command'],capture_output=True,text=True).stdout,re.M):print('giving way to another render',flush=True);sys.exit(75)
give_way();mx.set_cache_limit(256<<20);m=load_model(model)
def speak(**k):
    # Engines take slightly different arguments: pass only those this one knows.
    p=inspect.signature(m.generate).parameters
    if not any(x.kind==x.VAR_KEYWORD for x in p.values()):k={a:b for a,b in k.items() if a in p}
    r=list(m.generate(stream=False,**k));sr=r[0].sample_rate
    a=np.concatenate([np.asarray(x.audio,dtype=np.float32).reshape(-1) for x in r]);assert np.isfinite(a).all() and abs(a).max()>.003
    return sr,np.rint(a/abs(a).max()*.8*32767).astype('<i2')
if what=='audition':
    D=OUT/'audition'/engine;D.mkdir(parents=True,exist_ok=True);log=D/'takes.json';A=json.loads(log.read_text()) if log.exists() else {}
    for who,c in CAST.items():
        for n in range(4):
            if f'{who}-{n}' in A:continue
            give_way();mx.random.seed(700+n)
            k=dict(text=c['ref'],instruct=c['voice'],lang_code='english',temperature=.7+.05*n) if engine=='qwen' else dict(text=f"({c['voice']}){c['ref']}")
            t=time.time();sr,a=speak(**k);t=time.time()-t;write(D/f'{who}-{n}.wav',sr,a)
            A[f'{who}-{n}']=dict(speaker=who,text=c['ref'],seed=700+n,engine=engine,seconds=round(len(a)/sr,2),compute=round(t,2),rate=sr);log.write_text(json.dumps(A,indent=1)+'\n')
            print(who,n,sr,round(len(a)/sr,2),round(t,1),flush=True)
else:
    D=OUT/'takes';D.mkdir(parents=True,exist_ok=True);log=OUT/'takes.json';T=json.loads(log.read_text()) if log.exists() else {}
    ask=[w for w in want if w not in CAST];sp=[w for w in want if w in CAST]
    order=sorted(enumerate(LINES.items()),key=lambda x:sp.index(x[1][1][0]) if x[1][1][0] in sp else 99)  # characters in the order asked
    for i,(key,(who,text)) in order:
        if ask and key not in ask or sp and who not in sp:continue
        N=4 if ask else 3 if CAST[who].get('main') else 2;new=0
        for n in range(N):
            seed=2900+97*i+n+(400 if ask else 0);t=T.get(f'{key}-{n}',{})
            if not ask and (t.get('text'),t.get('engine'))==(text,engine):continue
            give_way();mx.random.seed(seed);new=1
            ref=str(OUT/f'ref-{who}.wav');said=CAST[who]['ref']
            # VoxCPM2 holds a voice best with the reference both as the speaker and as the speech it carries on from.
            more=dict(prompt_audio=ref,prompt_text=said+' ') if engine=='voxcpm' else {}
            sr,a=speak(text=text,ref_audio=ref,ref_text=said,**more,lang_code='english',temperature=[.62,.68,.73,.78][n],max_tokens=300)
            write(D/f'{key}-{n}.wav',sr,a);T[f'{key}-{n}']=dict(line=key,speaker=who,text=text,seed=seed,engine=engine,model=Path(model).name,seconds=round(len(a)/sr,2),rate=sr);log.write_text(json.dumps(T,indent=1,ensure_ascii=False)+'\n')
        if new:print(time.strftime('%T'),who,key,[T[f'{key}-{n}']['seconds'] for n in range(N)],flush=True)
