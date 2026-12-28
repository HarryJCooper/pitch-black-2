"""Where every sound sat, left against right. python3 tests/balance.py log-balance.jsonl
Lateral is -1 (hard left) to 1 (hard right). A sample is 85 ms."""
import collections,json,math,sys
rows=[json.loads(l) for f in sys.argv[1:] for l in open(f) if l.strip()]
who=collections.defaultdict(lambda:[0,0,0,0]);name=collections.defaultdict(lambda:[0,0.0,'']);scene=collections.defaultdict(lambda:[0,0,0,0,0,0])
for s,l,r,live in rows:
    S=scene[s];S[0]+=l;S[1]+=r
    for n,role,x,g,lane,fix in live:
        if role:
            w=who[role];w[0]+=1;w[1]+=x;w[2]+=x<-.25;w[3]+=x>.25;S[2]+=1;S[3]+=x;S[4]+=x<-.25;S[5]+=x>.25
        k=name[n];k[0]+=g*g;k[1]+=g*g*x;k[2]=role
print('voice    seconds  mean  left%  right%')
for k,w in sorted(who.items(),key=lambda x:-x[1][0]):print(f'{k:9}{w[0]*.085:7.0f} {w[1]/w[0]:6.2f} {100*w[2]/w[0]:5.0f} {100*w[3]/w[0]:6.0f}')
t=[sum(w[i] for w in who.values()) for i in range(4)];print(f"{'all':9}{t[0]*.085:7.0f} {t[1]/t[0]:6.2f} {100*t[2]/t[0]:5.0f} {100*t[3]/t[0]:6.0f}")
print('chapter  output right-left dB   speech mean left% right%')
for k,S in sorted(scene.items()):print(f"{k:4} {10*math.log10((S[1]+1e-12)/(S[0]+1e-12)):8.1f} {S[3]/max(1,S[2]):16.2f} {100*S[4]/max(1,S[2]):5.0f} {100*S[5]/max(1,S[2]):5.0f}")
a,b=sum(S[0] for S in scene.values()),sum(S[1] for S in scene.values())
if a:print('whole game right-left dB',round(10*math.log10(b/a),2))
print('strongest pulls, other than speech');
for k,v in sorted(((k,v) for k,v in name.items() if not v[2]),key=lambda x:-abs(x[1][1]))[:22]:print(f'  {k:22}{v[1]/v[0]:6.2f} weight {v[1]:.0f}')
