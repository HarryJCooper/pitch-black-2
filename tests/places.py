"""Could you tell where you are with nobody talking? python3 tests/places.py log-balance.jsonl
Per place: the room, its level and tone in eight bands, what is always running, and whether the goal can be
asked for. Then every pair of neighbours that sound nearly alike."""
import json,sys,collections,statistics as st
rows=[json.loads(l) for f in sys.argv[1:] for l in open(f) if l.strip()]
order=[0,20,11,21,12,2,3,13,4,14,5,15,6,22,19,7,17,18,8,9,10]
P=collections.OrderedDict()
for r in rows:
    if r[3]:continue
    P.setdefault((r[0],r[1]),[]).append(r)
out=[]
for s in order:
    seq=[(k,v) for k,v in P.items() if k[0]==s and len(v)>=6]
    for (sc,area),v in seq:
        b=[st.median(x[9][i] for x in v) for i in range(8)];m=max(b);room=collections.Counter(json.dumps(x[4]) for x in v).most_common(1)[0][0]
        lo=collections.Counter(l[0] for x in v for l in x[5] if l[1]>.012);loops=[n for n,c in lo.most_common(4) if c>len(v)*.4]
        walk=[x for x in v if x[2]=='walk'];g=[x for x in walk if x[7] and x[8]]
        out.append(dict(s=sc,a=area,n=len(v),b=b,lvl=m,room=json.loads(room),loops=loops,walk=len(walk),goal=len(g)/len(walk) if walk else None))
def dist(p,q):
    tone=sum(abs((p['b'][i]-p['lvl'])-(q['b'][i]-q['lvl'])) for i in range(8))/8
    import math
    r=lambda x:x['room'] or [1,.3,3000,.02]
    a,c=r(p),r(q);room=abs(math.log2(a[0]/c[0]))+abs(math.log2(max(a[1],.01)/max(c[1],.01)))*.7+abs(math.log2(a[2]/c[2]))*.6+(2 if len(a)!=len(c) else 0)
    return tone,room,abs(p['lvl']-q['lvl'])
prev=None;bad=0
for o in out:
    r=o['room'] or [0,0,0];line=f"{o['s']:3} {o['a'][:26]:26} {o['n']/4:4.0f}s {o['lvl']:6.0f}dB room {r[0]:.1f}s {r[1]:.2f} {r[2]:.0f} goal {'-' if o['goal'] is None else str(round(100*o['goal']))+'%':5} {' '.join(o['loops'])}"
    if prev:
        t,rm,l=dist(prev,o);shared=set(prev['loops'])&set(o['loops']);alike=bool(t<4.5 and rm<1.6 and (shared or not(prev["loops"] or o["loops"])))
        line+=f"   | tone {t:.1f} room {rm:.1f}"+('  <<< LIKE THE ONE BEFORE' if alike else '');bad+=alike
    print(line);prev=o
print('alike',bad)
