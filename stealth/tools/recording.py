"""Joins the recorded places into one playthrough with chapters: Apple Lossless for keeping, AAC for a phone.
  python stealth/tools/recording.py DIR OUTDIR        (after tests/all.sh DIR SEED)"""
import json,re,subprocess,sys
from pathlib import Path
D,O=map(Path,sys.argv[1:3]);O.mkdir(parents=True,exist_ok=True);t=0;meta=[';FFMETADATA1','title=Pitch Black: Follow the Listener'];parts=[]
for i in range(len(list(D.glob('[0-9].wav')))):
    f=D/f'{i}.wav';log=json.loads((D/f'{i}.json').read_text());L=[x for x in log if 'title' in x][0];assert L['done'],f'{i} not finished'
    parts.append(f"file '{f.resolve()}'");meta+=['[CHAPTER]','TIMEBASE=1/1000',f'START={int(t*1000)}',f'END={int((t+L["len"])*1000)}',f'title={i+1}. {L["title"]}'];print(f'{int(t//60):3}:{int(t%60):02}  {i+1}. {L["title"]}, caught {L["falls"]}');t+=L['len']
(D/'list.txt').write_text('\n'.join(parts));(D/'meta.txt').write_text('\n'.join(meta))
base=['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',D/'list.txt']
j=subprocess.run([*base[:1],'-hide_banner',*base[4:],'-af','loudnorm=print_format=json','-f','null','-'],capture_output=True,text=True).stderr;m=json.loads(re.findall(r'\{[^{}]*\}',j)[-1]);gain=min(-19-float(m['input_i']),-1-float(m['input_tp'])+3)
print('loudness',m['input_i'],'range',m['input_lra'],'gain',round(gain,1),'length',round(t/60,1),'min')
for name,codec in(('follow-the-listener-lossless.m4a',['-c:a','alac','-sample_fmt','s32p']),('follow-the-listener-iphone.m4a',['-c:a','aac','-b:a','256k'])):
    fx=f"volume={gain:.2f}dB,alimiter=limit={.89 if 'alac' in codec else .71}:level=false" # the phone's format overshoots, so it gets 2 dB more room
    subprocess.run([*base,'-i',D/'meta.txt','-map','0:a','-map_metadata','1','-map_chapters','1','-af',fx,*codec,'-movflags','+faststart',O/name],check=True);print(name,round((O/name).stat().st_size/1e6),'MB')
