"""The sound report. One command, any build:
  python3 soundcheck/check.py RECORDING_OR_FOLDER [more...] [--out DIR] [--voices REPO]
A recording with chapters, a folder from stealth/tests/all.sh, or a folder from soundcheck/record-main.sh.
Writes report.json, report.html and fixes.txt, and prints the fixes, worst first."""
import sys,json,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from spaces import *
import talk,aim,flutter
WHY={'space':'Where am I?','size':'How big is it?','side':'Left and right','words':'Can you hear the words?','cue':'Can you hear what matters?','brrr':'Does it flutter?','pace':'Pace','voice':'Voices'}
mmss=lambda s:f'{int(s//60)}:{int(s%60):02}'
def brrr(p):
    from scipy.signal import resample_poly
    return flutter.places(resample_poly(load(p.file,p.start,p.dur),2,1,axis=0))
def study(src,name=None):
    P=find(src)
    with ThreadPoolExecutor(3) as x:list(x.map(lambda p:aim.side(talk.cues(talk.pacing(look(p.hear())))),P))
    with ThreadPoolExecutor(3) as x:
        for p,b in zip(P,x.map(brrr,P)):p.brrr=b
    n=len(P);T=whereami(P) if n>1 else np.zeros((n,n),int);A,E=alike(P);fix=[];add=lambda w,k,where,say:fix.append(dict(weight=round(float(w),2),kind=k,where=where,say=say))
    for i,p in enumerate(P):
        s=T[i].sum();p.right=float(T[i,i]/s) if s>=6 else None;o=T[i].copy();o[i]=0;p.takenfor=P[int(o.argmax())].name if p.right is not None and o.max()>=max(2,.15*s) else None
        t=p.start if Path(src).is_file() else 0;at=lambda x:mmss(x+t)
        if p.right is not None and p.right<.5:add(3-2*p.right,'space',p.name,f"With nobody speaking, this was recognised only {p.right:.0%} of the time"+(f", and most often taken for {p.takenfor}." if p.takenfor else '.')+" Give it a background or an echo that nowhere else has.")
        if p.rings is None and p.dur>40:add(1.1,'size',p.name,"You can't hear how big this place is: nothing sudden is left ringing in the clear. Let one step, drip or knock stand alone, or turn the background down.")
        v=p.voice
        if v and v['secs']>5 and (abs(v['mean'])>3 or abs(v['right']-v['left'])>.3):
            r=v['mean']>0;add(1+abs(v['mean'])/3,'side',p.name,f"Voices sit to the {'right' if r else 'left'}: {abs(v['mean']):.0f} dB on average, and {v['right' if r else 'left']:.0%} of the talking is far {'right' if r else 'left'} against {v['left' if r else 'right']:.0%} far {'left' if r else 'right'}.")
        if p.feet and p.feet['side']>5:add(1.5,'side',p.name,f"Your own footsteps swing {p.feet['side']:.0f} dB from side to side. They should come from beneath you, under about 3.")
        w=[x for x in p.words if x[2]<.42]
        if len(w)>=2 or w and w[0][2]<.25:
            L=[]
            for a,z,q in sorted(w,key=lambda x:x[2])[:4]:
                near=[l for l in p.lines if abs(l[0]+getattr(p,'offset',0)-a)<1.2];L.append(at(a)+(f' ("{near[0][2][:46]}")' if near else ''))
            add(.8+.25*len(w),'words',p.name,f"{len(w)} stretch{'es' if len(w)>1 else ''} of speech {'are' if len(w)>1 else 'is'} buried or very faint: {', '.join(L)}.")
        for k,c in p.cue.items():
            if c['n']>=3 and c['lost']/c['n']>=.34 and talk.WARN.search(k) and not k.startswith('st_'):add(1+c['lost']/c['n'],'cue',p.name,f"The sound '{k}' didn't stand out {c['lost']} of {c['n']} times"+(f", {c['under']} of them under speech" if c['under'] else '')+f": {', '.join(at(x) for x in c['at'][:4])}.")
        a,z=p.longest
        if z-a>30:add((z-a)/20,'pace',p.name,f"{z-a:.0f} seconds of talk with no gap long enough to act in, from {at(a)}.")
        if p.busiest>.7:add(p.busiest*1.5,'pace',p.name,f"One minute is {p.busiest:.0%} talk, from {at(p.busyat)}.")
        if p.free<12 and p.dur>75:add(1.3,'pace',p.name,f"The player never gets more than {p.free:.0f} seconds without somebody talking.")
        for g in p.brrr:add(1.5+10*g['comb'],'brrr',p.name,f"Sound comes back every {g['every']:.0f} thousandths of a second, brrr, for {g['secs']:.0f} seconds in all, first at {at(g['at'][0])}. That is what two hard walls {g['every']*.1715:.1f} m apart do. Compare that room's width: if they match, turn its flutter down. If not, a looped sound has it built in.")
        for a,z in p.silent:
            if z-a>=3:add(.9,'pace',p.name,f"{z-a:.0f} seconds of near silence at {at(a)}: check it is meant.")
    for i in range(n):
        for j in range(i+1,n):
            if A[i,j]<2 and P[i].dur>40 and P[j].dur>40:
                a,b=P[i],P[j];same=(['both ring about as long' if a.rings else 'neither shows its size']) if not np.isfinite(E[i,j]) or E[i,j]<1.5 else []
                if np.sqrt(np.mean((a.bed-b.bed)**2))<5:same.append('the backgrounds match')
                if abs(np.log2(a.bright/b.bright))<.4:same.append('they are equally bright')
                add(3-A[i,j],'space',f'{a.name} and {b.name}',f"Nearly the same place by ear: {', '.join(same) or 'small differences only'}. Change one of these on purpose.")
    sz=[p.size for p in P if p.rings]
    if len(sz)>4:
        top=max(set(sz),key=sz.count)
        if sz.count(top)>.45*len(sz):add(3.2,'size','The whole game',f"{sz.count(top)} of {len(sz)} places measure as '{top}'. Spread the sizes out so each step from one place to the next can be heard.")
    vs=[p.voice for p in P if p.voice];t=sum(v['secs'] for v in vs)
    if t>30:
        m=sum(v['mean']*v['secs'] for v in vs)/t
        if abs(m)>1.5:add(3.5,'side','The whole game',f"Taken together, voices lean {abs(m):.1f} dB to the {'right' if m>0 else 'left'}. The middle is 0.")
    fix.sort(key=lambda f:-f['weight']);s,c=score(T);dur=sum(p.dur for p in P)
    r=lambda v,k=2:None if v is None else round(float(v),k)
    return dict(name=name or Path(src).stem,made=time.strftime('%Y-%m-%d %H:%M'),secs=round(dur),told=r(s),chance=r(c),talk=r(sum(p.talkshare*p.dur for p in P)/dur),lean=r(sum(v['mean']*v['secs'] for v in vs)/t,1) if t else None,
        left=r(sum(v['left']*v['secs'] for v in vs)/t) if t else None,right=r(sum(v['right']*v['secs'] for v in vs)/t) if t else None,buried=sum(sum(q<.42 for *_,q in p.words) for p in P),spoken=sum(len(p.words) for p in P),
        sizes={k:sz.count(k) for k in ['dry or small','hall','cathedral','huge, rings on'] if k in sz},steps=[[r(x,1) for x in q] for q in A],
        places=[dict(name=p.name,brrr=[dict(every=r(g['every'],1),comb=r(g['comb']),secs=r(g['secs']),at=[r(t) for t in g['at'][:6]]) for g in p.brrr],start=round(p.start),secs=round(p.dur),rings=r(p.rings,1),size=p.size,bright=round(p.bright),bed=round(p.bedloud),wide=[r(x) for x in p.wide[[1,6,11]]],right=r(p.right),takenfor=p.takenfor,talk=r(p.talkshare),longest=[round(x) for x in p.longest],free=round(p.free),busiest=r(p.busiest),strip=''.join(map(str,p.strip)),voice={k:r(v) for k,v in p.voice.items()} if p.voice else None,lean=r(p.lean,1),track=p.track,feet=p.feet,words=[[r(a,1),r(z,1),r(q)] for a,z,q in p.words if q<.42],cue=p.cue,pairs=p.pairs) for p in P],fixes=fix)
def text(R):
    o=[f"{R['name']}, {R['secs']//60} minutes, {len(R['places'])} places",f"Places recognised with nobody speaking: {R['told']:.0%} (guessing gets {R['chance']:.0%}). Talk: {R['talk']:.0%} of the time."+(f" Voices lean {R['lean']:+.1f} dB (right is +), {R['left']:.0%} far left, {R['right']:.0%} far right." if R['lean'] is not None else ''),f"Sizes heard: {R['sizes']}. Speech buried: {R['buried']} of {R['spoken']} stretches.",'']
    return '\n'.join(o+[f"[{WHY[f['kind']]}] {f['where']}: {f['say']}" for f in R['fixes']])+'\n'
if __name__=='__main__':
    a=sys.argv[1:];out=Path('soundcheck/output');V=None
    if '--out' in a:i=a.index('--out');out=Path(a[i+1]);del a[i:i+2]
    if '--voices' in a:i=a.index('--voices');V=a[i+1];del a[i:i+2]
    if not a:sys.exit(__doc__)
    out.mkdir(parents=True,exist_ok=True);R=[study(*x.split('=',1)) for x in a]
    if V:
        import voices;R[0]['voices']=v=voices.check(voices.clips(V));R[0]['fixes']+=voices.fixes(v)
    (out/'report.json').write_text(json.dumps(R));(out/'fixes.txt').write_text('\n'.join(map(text,R)))
    import page;(out/'report.html').write_text(page.page(R));print((out/'fixes.txt').read_text())
