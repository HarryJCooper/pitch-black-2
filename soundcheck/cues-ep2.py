#!/usr/bin/env python3
"""Turns the sound logs record-main.sh leaves (log-N.jsonl and N.log) into the rows guards.py reads.   cues-ep2.py RECDIR... > CUES.jsonl
   Episode 2 has no names for its wardens, so steps that carry on from each other are followed as one person, named by the place they walk in."""
import json,sys,glob,os,re,math
names=None
for D in sys.argv[1:]:
    for f in sorted(glob.glob(D+'/log-[0-9]*.jsonl')):
        c=int(re.search(r'log-(\d+)',f).group(1))
        try:N=json.loads(open(D+'/log-names.jsonl').readline())['names']
        except Exception:N={}
        snaps=[]
        for l in open(f'{D}/{c}.log'):
            try:d=json.loads(l)
            except ValueError:continue
            if isinstance(d,dict) and 'me' in d:snaps.append((d['t'],d['me'],(d.get('world') or {}).get('area') or '',d.get('scene',c)))
        rows=[];tracks=[];count={}
        for l in open(f):
            r=json.loads(l)
            if r[1]=='MODE':continue
            t,n,x,z,g,mode,dur,loop,lane=r[:9]
            s=min(snaps,key=lambda q:abs(q[0]-t)) if snaps else (0,{'x':0,'z':0},'',c);who=None
            own=n.startswith(('st_','sole_')) and math.hypot(x,z)<.5
            if re.match(r'boot\d',n):
                T=[k for k in tracks if t-k['t']<8 and math.hypot(k['x']-x,k['z']-z)<1.2+2.5*min(2,t-k['t'])]
                k=min(T,key=lambda k:math.hypot(k['x']-x,k['z']-z)) if T else None
                if not k:
                    a=s[2] or 'chapter';count[a]=count.get(a,0)+1;k=dict(id=f'{a} {count[a]}');tracks.append(k)
                k.update(t=t,x=x,z=z,me=s[1]);who=k['id']
            elif not own:
                T=[k for k in tracks if t-k['t']<30 and math.hypot(k['x']-x,k['z']-z)<3.2]
                if T:who=min(T,key=lambda k:math.hypot(k['x']-x,k['z']-z))['id']
            rows.append(dict(k='play',lv=c,seed=1,t=t,n=n,own=own,x=x,z=z,g=g,who=who,dur=dur,loop=loop))
        t=0;end=rows[-1]['t'] if rows else 0;i=0;pos={}
        out=[];R=[r for r in rows if r['who']]
        while t<end:
            while i<len(R) and R[i]['t']<=t:
                if re.match(r'boot',R[i]['n']):pos[R[i]['who']]=(R[i]['x'],R[i]['z'],R[i]['t'])
                i+=1
            s=min(snaps,key=lambda q:abs(q[0]-t)) if snaps else (0,{'x':0,'z':0},'',c)
            out.append(dict(k='at',lv=c,title=(N[c] if isinstance(N,list) and c<len(N) else str(c)),seed=1,t=round(t,2),me=[s[1]['x'],s[1]['z']],guards=[[w,round(math.hypot(p[0]-s[1]['x'],p[1]-s[1]['z']),1),'','patrol',0,''] for w,p in pos.items() if t-p[2]<3]));t+=.25
        for r in rows+out:print(json.dumps(r))
