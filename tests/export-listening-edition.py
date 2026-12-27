#!/usr/bin/env python3
"""Read completed actual gameplay PCM metadata, create chaptered lossless-source
AAC stereo M4A, and verify decoded output. No added narration or music."""
import json, subprocess, sys, pathlib, math, os
import numpy as np
p=pathlib.Path(sys.argv[1])
out=pathlib.Path(sys.argv[2])
r=json.loads(pathlib.Path(str(p)+'.json').read_text())
assert r['finished'] and r['ch']==2 and r['frames']*4==p.stat().st_size
sr=r['rate']; duration=r['frames']/sr
raw=np.memmap(p,dtype='<i2',mode='r').reshape(-1,2)
n=len(raw); peaks=np.zeros(2); rms=np.zeros(2); diff=0.; clips=0; silent=0; corr=0.; chapter_names={11:'Floodline',12:'Last Train',13:'Listening Post',14:'Register of the Lost',15:'Drowned Works',16:'Listening Chapel',17:'Pressure Tunnels',18:'Broken Signal Tower',19:'The Examination Ward'}
for start in range(0,n,sr*5):
    a=raw[start:start+sr*5].astype(np.float64)/32768
    peaks=np.maximum(peaks, np.max(np.abs(a),axis=0)); rms+=(a*a).sum(axis=0); diff+=((a[:,0]-a[:,1])**2).sum(); corr+=(a[:,0]*a[:,1]).sum(); clips+=(np.abs(a)>=32767/32768).sum()
    if np.max(np.abs(a))<.0001:silent+=len(a)
assert peaks.min()>.1 and clips==0 and diff/n>1e-6 and silent/n<.12, 'invalid recording'
meta=out.with_suffix('.ffmetadata'); ch=[]
for h in r['history']:
    if 'chapter' not in h or h['scene']<0:continue
    i=h['scene']; ch.append((max(0,round(h['t']*1000)),chapter_names.get(i,h['chapter'])))
# Metadata timebase matches actual captured stereo rendering.
ch[0]=(0,ch[0][1])
def esc(s):return s.replace('\\','\\\\').replace('=','\\=').replace(';','\\;').replace('#','\\#')
with meta.open('w') as f:
    f.write(';FFMETADATA1\ntitle=Pitch Black Episode Two: The Light Will Know — Commercial Candidate Listening Edition\nartist=Sun & Moon\ncomment=Actual complete gameplay capture; listen with headphones.\n')
    for j,(ts,label) in enumerate(ch):
        end=ch[j+1][0] if j+1<len(ch) else round(duration*1000)
        if end>ts:f.write(f'[CHAPTER]\nTIMEBASE=1/1000\nSTART={ts}\nEND={end}\ntitle={esc(label)}\n')
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','s16le','-ar',str(sr),'-ac','2','-i',str(p),'-i',str(meta),'-map','0:a:0','-map_metadata','1','-map_chapters','1','-af','volume=-2dB','-c:a','aac_at','-aac_at_quality','2','-b:a','256k','-movflags','+faststart',str(out)],check=True)
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-show_chapters','-of','json',str(out)]))
a=next(s for s in probe['streams'] if s['codec_type']=='audio')
assert a['channels']==2 and abs(float(probe['format']['duration'])-duration)<2 and len(probe['chapters'])==len(ch)
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-i',str(out),'-f','null','-'],check=True)
report={'duration':duration,'sampleRate':sr,'channels':2,'frames':n,'peaks':peaks.tolist(),'rms':np.sqrt(rms/n).tolist(),'stereoDifferenceRms':math.sqrt(diff/n),'correlation':float(corr/math.sqrt(rms[0]*rms[1])),'clippedSamples':int(clips),'nearSilentSeconds':silent/sr,'encodeHeadroomDb':2,'encoder':'Apple AudioToolbox AAC','encodedBytes':out.stat().st_size,'chapters':ch,'codec':a['codec_name'],'decodedVerification':True,'sourcePlaythroughFinished':True}
out.with_suffix('.qa.json').write_text(json.dumps(report,indent=2))
out.with_suffix('.chapters.txt').write_text('\n'.join(f'{ts//60000:02d}:{(ts//1000)%60:02d}  {label}' for ts,label in ch)+'\n')
print(json.dumps(report,indent=2))
