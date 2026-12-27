import json,pathlib,collections,statistics,sys
root=pathlib.Path.home()/'Code/pitch-black-episode-2-overnight'
receipt=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else root/'tests/night-pass2-listening.json'
data=pathlib.Path(sys.argv[2]) if len(sys.argv)>2 else pathlib.Path('pass2-data.json')
r=json.loads(receipt.read_text())['r']
lines=json.load(data.open())['lines']
h=[v for v in r['history'] if 'chapter'in v]
def units(events,a,b):
 ints=sorted((max(a,e['t']),min(b,e['t']+e['duration']))for e in events if e['t']<b and e['t']+e['duration']>a)
 merged=[];gaps=[];last=a
 for x,y in ints:
  if merged and x<=merged[-1][1]:merged[-1][1]=max(merged[-1][1],y)
  else:merged.append([x,y])
 for x,y in merged:
  gaps.append((x-last,last,x));last=y
 gaps.append((b-last,last,b))
 return sum(y-x for x,y in merged),gaps
report=[]
for x,y in zip(h,h[1:]):
 a,b=x['t'],y['t'];n=x['scene'];dur=b-a
 es=[e for e in r['voiceEvents']if e['scene']==n and a<=e['t']<b]
 roles=collections.Counter(lines.get(e['asset'][2:],['unknown',''])[0]for e in es)
 ids=collections.Counter(e['asset'][2:]for e in es)
 speech,gaps=units(es,a,b)
 mode=collections.defaultdict(float)
 for (sn,m,t),next_ in zip(r['seenModes'],r['seenModes'][1:]):
  if sn==n:mode[m]+=max(0,min(next_[2],b)-max(t,a))
 seq=[];k=None
 for e in es:
  id=e['asset'][2:]
  v=lines.get(id,['UNKNOWN','MISSING'])
  seq.append({'t':round(e['t']-a,2),'duration':round(e['duration'],2),'id':id,'mode':e['mode'],'role':v[0],'text':v[1]})
 repeated=[(id,num,lines.get(id)) for id,num in ids.most_common() if num>1]
 gaps45=sorted(gaps,reverse=True)[:4]
 out={'chapter':x['chapter'],'scene':n,'absolute_start':round(a,2),'duration':round(dur,2),'voice_count':len(es),'nonoverlapping_authored_asset_seconds':round(speech,2),'voice_fraction':round(speech/dur,3),'guessed_roles':dict(roles),'repeat_ids':repeated,'longest_no_new_active_voice_intervals':[{'duration':round(d,2),'start_relative':round(f-a,2),'end_relative':round(t-a,2)}for d,f,t in gaps45],'median_gap':round(statistics.median(d for d,*_ in gaps),2),'mode_seconds':{m:round(s,2)for m,s in sorted(mode.items(),key=lambda p:-p[1])},'voice_timeline':seq}
 report.append(out)
json.dump(report,open('chapter-audit.json','w'),indent=2)
print('scene\tchapter\tduration\tvoice count\tvoiced%\tmedian gap\tlongest gap\trepeat\tmodes')
for c in report:print(c['scene'],c['chapter'],f"{c['duration']:.0f}",c['voice_count'],f"{c['voice_fraction']*100:.1f}",c['median_gap'],c['longest_no_new_active_voice_intervals'][0],[(x[0],x[1])for x in c['repeat_ids']],list(c['mode_seconds'].items())[:4],sep='\t')
