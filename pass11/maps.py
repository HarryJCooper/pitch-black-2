"""Draws every place in the game from the game itself, to check that what people say and do there makes sense.
     MAPS=1 soundcheck/record-main.sh OUT && python3 pass11/maps.py OUT pass11/maps
   THE MAPS SPOIL THE GAME. They are for whoever is building it: never show, post or attach them, and never put them in the game or on its page.
   One text file per chapter: each floor plan, one character to a metre across and two down, north (ahead at the start) at the top,
   with every sound that was heard there and the way the listener walked in the recording."""
import json,sys,re
from pathlib import Path
O,D=Path(sys.argv[1]),Path(sys.argv[2]);D.mkdir(parents=True,exist_ok=True)
plans={}
for r in (O/'log-maps.jsonl').read_text().splitlines():
    try:m=json.loads(r)
    except ValueError:continue
    plans.setdefault(m['scene'],[]).append(m)
skip=re.compile(r'^(v_h[lrbf]$|st_|step|boot|door_sill|bump|cloth|slap|catch_breath|MODE|air_)')
for scene,ms in sorted(plans.items()):
    f=O/f'log-{scene}.jsonl'
    if not f.exists():continue
    rows=[r for r in map(json.loads,f.read_text().splitlines()) if r[1]!='MODE'];ms.sort(key=lambda m:m['at']);out=[f'CHAPTER {scene}','']
    for i,m in enumerate(ms):
        end=ms[i+1]['at'] if i+1<len(ms) else 1e9
        if end-m['at']<.5:continue
        R=m['rects'];x0=min(r[0] for r in R);x1=max(r[1] for r in R);z0=min(r[2] for r in R);z1=max(r[3] for r in R);W=int(x1-x0)+3;H=int((z1-z0)/2)+3
        g=[['.' if any(a<=x0-1+c+.5<=b and p<=z0-2+2*l+1<=q for a,b,p,q in R) else ' ' for c in range(W)] for l in range(H)]
        at=lambda x,z:(int((z-z0+2)/2),int(x-x0+1));names={};seen=set()
        for t,n,x,z,gain,mode,*_ in rows:
            if not m['at']-.3<=t<end or mode!='poi' and mode!='world':continue
            if n.startswith(('st_','step')) and mode=='poi':continue
            k=re.sub(r'[0-9]+$|_var$','',n)
            if skip.match(k) or (k,round(x/3),round(z/3)) in seen or not(x0-6<=x<=x1+6 and z0-6<=z<=z1+6):continue
            seen.add((k,round(x/3),round(z/3)));names.setdefault((round(x),round(z)),[]).append(k)
        key=[]
        for j,((x,z),ns) in enumerate(names.items()):
            c='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[j%62];l,q=at(x,z)
            if 0<=l<H and 0<=q<W:g[l][q]=c
            key.append(f'  {c} ({x},{z}) '+', '.join(ns))
        out+=[f"PLACE {i+1}: "+'; '.join(dict.fromkeys(f"{z.get('name')} ({z.get('surface')}, echo {(z.get('room') or ['?'])[0]} s)" for z in m['zones'])),f"  {x1-x0:.0f} m wide, {z1-z0:.0f} m deep, from {m['at']:.0f} s",'']+['  '+''.join(r).rstrip() for r in g]+key+['']
    (D/f'chapter-{scene:02d}.txt').write_text('\n'.join(out));print(scene,len(ms))
