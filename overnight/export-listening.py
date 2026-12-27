"""Export a real game-captured 48k stereo full playthrough; no synthesized
replacement or montage. Preserve exact recorded waveforms, add chapter labels,
encode iPhone-friendly AAC. Input sidecar must prove finished frame count.
Usage: python3 overnight/export-listening.py CAPTURE.pcm OUTPUT.m4a [VERSION]
"""
import json,pathlib,subprocess,sys,hashlib,math
p=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);version=sys.argv[3] if len(sys.argv)>3 else 'verified game capture'
m=json.loads(pathlib.Path(str(p)+'.json').read_text());assert m['finished'] and m['rate']==48000 and m['ch']==2 and p.stat().st_size==m['frames']*4==m['bytes']
seconds=m['frames']/48000;assert seconds>1800, 'not a full-length experience'
h=[x for x in m['history'] if x.get('scene',-1)>=0 and 'chapter' in x]
seen=set();chap=[]
for x in h:
 if x['scene'] in seen:continue
 seen.add(x['scene']);chap.append(x)
assert len(chap)==20,(len(chap),seen)
def esc(s):return s.replace('\\','\\\\').replace('=','\\=').replace(';','\\;').replace('#','\\#').replace('\n',' ')
names={11:'The Floodline',12:'The last train',13:'The listening post',14:'Register of the Lost',15:'The Drowned Works',16:'Listening Chapel',17:'Pressure Tunnels',18:'Broken Signal Tower',19:'Examination Ward'}
meta=[';FFMETADATA1','title=Pitch Black — Episode Two — full binaural playthrough','artist=Purple Jam Ltd','comment='+esc(version+'; actual complete gameplay capture; stereo headphones recommended')]
for i,x in enumerate(chap):
 a=0 if i==0 else max(0,round(x['t']*1000));b=round(chap[i+1]['t']*1000) if i+1<len(chap) else round(seconds*1000)
 assert a<b,(i,a,b)
 meta.extend(['[CHAPTER]','TIMEBASE=1/1000','START='+str(a),'END='+str(b),'title='+esc(f'{i+1:02d} · '+names.get(x['scene'],x['chapter']))])
out.parent.mkdir(parents=True,exist_ok=True);mf=out.with_suffix('.ffmeta');mf.write_text('\n'.join(meta)+'\n')
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','s16le','-ar','48000','-ac','2','-i',str(p),'-f','ffmetadata','-i',str(mf),'-map','0:a:0','-map_metadata','1','-map_chapters','1','-c:a','aac','-b:a','256k','-ar','48000','-ac','2','-movflags','+faststart',str(out)],check=True)
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-show_chapters','-of','json',str(out)]))
a=next(x for x in probe['streams'] if x['codec_type']=='audio');assert a['codec_name']=='aac' and a['channels']==2 and int(a['sample_rate'])==48000
assert abs(float(probe['format']['duration'])-seconds)<.15 and len(probe['chapters'])==20
hash_ = hashlib.sha256()
with out.open('rb') as f:
 for b in iter(lambda:f.read(1024*1024),b''):hash_.update(b)
receipt={'version':version,'seconds':seconds,'bytes':out.stat().st_size,'sha256':hash_.hexdigest(),'channels':2,'sample_rate':48000,'codec':'AAC-LC 256 kbps','chapters':len(probe['chapters']),'source_frames':m['frames'],'source_duration':m.get('elapsed'),'source':str(p),'status':'actual full game capture, no montage/added score, encoded with original levels'}
out.with_suffix('.receipt.json').write_text(json.dumps(receipt,indent=2)+'\n');print(json.dumps(receipt,indent=2))
