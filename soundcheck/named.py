#!/usr/bin/env python3
"""What does each sound sound like?   named.py GAMEROOT hush|ep2|listener [--out X.json]    or   named.py --known FOLDER PICK.json
   A listener trained on hundreds of thousands of described recordings (LAION CLAP, Apache 2.0; a tool here, nothing of it is shipped) hears each sound as the game plays it,
   at its speed and repeated as it is repeated, and says which of a fixed set of descriptions fits best. Its own mistakes are measured first with --known, on real recordings
   people have labelled (FSDKaggle2019, Zenodo 3612637), so read a miss as "worth a listen", not as proof.
   ok: the right description is first.   NEAR: second or third.   FAIL: further down, with what it was taken for instead."""
import json,re,subprocess,sys,os,numpy as np
R=48000
# every description the listener may choose from
D={'pipe tap':'someone tapping on a metal pipe','pipe knock':'metal pipes clanging together','hammer':'hammering','knock':'knocking on a wooden door','footsteps':'footsteps walking on a hard floor','gravel':'footsteps on gravel','splash step':'footsteps splashing through water','keys':'a bunch of keys jingling','door':'a heavy door closing','creak':'a creaking hinge','hatch':'a metal hatch slamming','drip':'water dripping','stream':'running water','pour':'water pouring into a container','splash':'a splash of water','rain':'rain falling','wind':'wind blowing','steam':'steam hissing from a pipe','pump':'a machine pumping','machine':'heavy factory machinery','motor':'an electric motor humming','vehicle':'a motor vehicle driving past','train':'a train passing','bell':'a large church bell ringing','small bell':'a small bell ringing','alarm':'an alarm siren','whistle':'a person whistling a tune','tin whistle':'a referee whistle','hum':'a person humming a tune','cough':'a person coughing','breath':'a person breathing heavily','heart':'a heartbeat','crowd':'a crowd of people talking','clock':'a clock ticking','clockwork':'clockwork gears turning','ratchet':'a ratchet clicking','click':'a finger click or tongue click','latch':'a lock or latch clicking','chain':'a metal chain rattling','stone':'a small stone landing on a hard floor','rubble':'rocks and rubble falling','explosion':'an explosion','fire':'a crackling fire','glass':'breaking glass','cloth':'cloth rustling','paper':'paper rustling','coins':'coins dropping','radio':'radio static','tape':'a tape recorder button being pressed','organ':'a church organ playing','electric':'an electric spark buzzing','paddle':'an oar paddling in water','winch':'a winch or crank being turned','music':'music playing','dog':'a dog panting and whining','sea':'waves of the sea','bark':'a dog barking','thud':'a dull thud','cart':'a cart with wooden wheels rolling past','valve':'a stiff metal valve being turned','strain':'wood creaking and splintering under strain'}
KEYS=list(D);_m=None
def listen(wavs):
    global _m
    import torch
    if _m is None:
        os.environ.setdefault('HF_HUB_DISABLE_XET','1');torch.set_num_threads(2)
        from transformers import ClapModel,ClapProcessor
        n='laion/clap-htsat-unfused';_m=[ClapModel.from_pretrained(n).eval(),ClapProcessor.from_pretrained(n)]
        with torch.no_grad():
            T=[]
            for tpl in('{}.','This is a sound of {}.','the sound of {}, recorded up close'):
                q=_m[1](text=[tpl.format(D[k]) for k in KEYS],return_tensors='pt',padding=True);t=_m[0].get_text_features(**q);t=getattr(t,'pooler_output',t);T.append(t/t.norm(dim=-1,keepdim=True))
            T=sum(T);_m.append(T/T.norm(dim=-1,keepdim=True))
    out=[]
    with torch.no_grad():
        for x in wavs:
            x=np.asarray(x,np.float32);x=x/(abs(x).max()+1e-9)*.7
            q=_m[1](audio=[x],sampling_rate=R,return_tensors='pt');a=_m[0].get_audio_features(**q);a=getattr(a,'pooler_output',a);a=a/a.norm(dim=-1,keepdim=True)
            out.append((a@_m[2].T)[0].numpy())
    return np.array(out)
def rank(s,want):
    o=[KEYS[i] for i in np.argsort(-s)];return min(o.index(w) for w in want)+1,o[:3]
def dec(b,rate=1.):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','-','-f','f32le','-ac','1','-ar',str(R),'-'],input=b,capture_output=True,check=True).stdout,np.float32)
    return x if rate==1 else np.interp(np.arange(0,len(x),rate),np.arange(len(x)),x)
def rep(x,n,gap):
    o=np.zeros(int((n-1)*gap*R)+len(x))
    for k in range(n):o[int(k*gap*R):][:len(x)]+=x
    return o
def bank(ROOT,G):
    if G in('hush','listener'):
        S=ROOT+'/stealth/site/';I=json.loads(re.search(r'"index":(\{.*?\})[,}]',open(S+'data.js').read(),re.S).group(1));import glob
        blob=b''.join(open(f'{S}sounds-{k}.flac','rb').read() for k in range(len(glob.glob(S+'sounds-*.flac'))));return lambda n:blob[I[n][0]:I[n][0]+I[n][1]]
    I=json.loads(re.findall(r'PB.index = (\{.*?\});',open(ROOT+'/data.js').read(),re.S)[-1])
    def raw(n):
        i,o,l=I[n][:3];f=open(f'{ROOT}/audio/scene{i+1}.flac','rb');f.seek(o);return f.read(l)
    return raw
KNOWN={'Walk_and_footsteps':['footsteps','gravel'],'Run':['footsteps','gravel'],'Keys_jangling':['keys'],'Slam':['door','hatch'],'Drip':['drip'],'Squeak':['creak'],'Tick-tock':['clock'],'Church_bell':['bell'],'Hiss':['steam'],'Crackle':['fire'],'Cupboard_open_or_close':['door','latch'],'Fill_(with_liquid)':['pour','stream'],'Stream':['stream'],'Knock':['knock'],'Crowd':['crowd'],'Car_passing_by':['vehicle'],'Shatter':['glass'],'Mechanical_fan':['motor','wind'],'Bus':['vehicle'],'Motorcycle':['vehicle']}
if __name__=='__main__':
    a=sys.argv
    if a[1]=='--known':
        P=json.load(open(a[3]));F={f:os.path.join(d,f) for d,_,fs in os.walk(a[2]) for f in fs};tot=[0,0,0]
        for c,w in KNOWN.items():
            X=[dec(open(F[f],'rb').read()) for f,k in P.items() if k==c and f in F]
            if not X:continue
            r=[rank(s,w) for s in listen([x[:10*R] for x in X])];one=sum(q[0]==1 for q in r);three=sum(q[0]<=3 for q in r);tot[0]+=len(r);tot[1]+=one;tot[2]+=three
            print(f'{c:24} {one}/{len(r)} first, {three}/{len(r)} in the first three   misses: {[q[1][0] for q in r if q[0]>3]}',flush=True)
        print(f'all: right first time {100*tot[1]/tot[0]:.0f}%, in the first three {100*tot[2]/tot[0]:.0f}% of {tot[0]}, out of {len(KEYS)} choices; guessing would be 2% and 6%')
    else:
        raw=bank(a[1],a[2]);L=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),f'named-{a[2]}.json')));X=[];K=[]
        for n,rate,times,gap,want,use in L:
            try:P=[dec(raw(k),rate) for k in n.split(',')]
            except KeyError:print('not in this build:',n);continue
            o=np.zeros(int((times-1)*gap*R)+max(map(len,P)))
            for k in range(times):q=P[k%len(P)];o[int(k*gap*R):][:len(q)]+=q
            X.append(o[:10*R]);K.append((n,want,use))
        out=[]
        for s,(n,want,use) in zip(listen(X),K):
            r,top=rank(s,want);v='ok' if r==1 else 'NEAR' if r<=3 else 'FAIL';out.append(dict(sound=n,use=use,verdict=v,place=r,taken_for=[D[k] for k in top]))
        for r in sorted(out,key=lambda r:-r['place']):print(f"{r['verdict']:5}{r['place']:>3}  {r['sound'].split(',')[0]:20}{r['use'][:44]:46}heard as: {'; '.join(r['taken_for'])}")
        if '--out' in a:json.dump(out,open(a[a.index('--out')+1],'w'),indent=1)
