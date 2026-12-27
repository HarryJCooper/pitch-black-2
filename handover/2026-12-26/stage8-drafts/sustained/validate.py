"""Validate a SUSTAINEDPERF log captured from the explicitly requested device run."""
import sys,json,re
from pathlib import Path
source = Path(sys.argv[1])
text=source.read_text()
match=re.search(r'^SUSTAINEDPERF (\{.*\})$',text,re.M)
th=re.search(r'^SUSTAINED_THERMAL (\[.*\])$',text,re.M)
if not match or not th:
    print("INCOMPLETE: retain the log and native thermal samples; do not claim pass",file=sys.stderr)
    sys.exit(2)
d=json.loads(match[1]);thermal=json.loads(th[1]);d['nativeThermalSamples']=thermal
checks={}
def check(k,v): checks[k]=bool(v)
check('completed',d.get('phase')=='done' and not d.get('error') and not d.get('errors'))
check('sceneEntries',[x.get('scene') for x in d.get('entries',[])]==[2,19,2])
check('thermalSamples',len(thermal)>=12 and max(x['state'] for x in thermal)<=1)
check('actualModelIPhone','iPhone' in d.get('ua',''))
for i,e in enumerate(d.get('entries',[])):
    check(f'entry{i}SoundVoice',bool(e.get('sound')) and bool(e.get('voice')) and max(e['sound']['ms'],e['voice']['ms'])<=6000)
    check(f'entry{i}ActualDuration',e.get('wall',0)>=10.9)
    check(f'entry{i}AudioClock',.97<=e.get('clockRatio',0)<=1.03 and not e.get('clockBackwards') and e.get('maxStationaryClockMs',1e10)<350)
    check(f'entry{i}ManagedMemory',e.get('peakDecodedBytes',1e10)<200*1024**2)
if len(d.get('entries',[]))==3:
    e=d['entries']
    check('repeatSceneManagedMemory',e[-1]['loaded']['decodedBytes']<=e[0]['loaded']['decodedBytes']+2*1024**2)
s=d.get('stress',{})
check('stressDuration',s.get('wall',0)>=d.get('seconds',60)-.1)
check('stressSourceCount',s.get('minimumLive',0)==18)
check('stressSourceRetirement',d.get('final',{}).get('activeSources')==0)
check('stressAllocations',s.get('swaps',0)>=29 and s.get('rooms',0)>=7)
check('stressAudioClock',.98<=s.get('clockRatio',0)<=1.02 and not s.get('clockBackwards') and s.get('maxStationaryClockMs',1e10)<200)
check('stressFrameP95',0<s.get('frameP95Ms',0)<=33.5)
check('stressSlowFrameRatio',s.get('framesOver50Ms',1e10)/max(1,s.get('frames',0))<.01)
check('stressPeakManagedMemory',s.get('peakDecodedBytes',1e10)<200*1024**2)
d['checks']=checks;d['pass']=all(checks.values())
dest=source.with_suffix('.json')
dest.write_text(json.dumps(d,indent=2))
print(json.dumps({'passed':d['pass'],'failed':[k for k,v in checks.items() if not v],'receipt':str(dest),'profile':d.get('profile')},indent=2))
sys.exit(0 if d['pass'] else 1)
