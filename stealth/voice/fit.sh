cd /home/user/w/pitch-black-2; python3 - <<'P'
import runpy,json;L=runpy.run_path('/tmp/lines.py')['L'];V='stealth/voice/'
json.dump({k:[w,x] for k,w,x,h in L},open(V+'lines.json','w'),indent=1,ensure_ascii=False);json.dump({k:h for k,w,x,h in L},open(V+'how.json','w'),indent=1,ensure_ascii=False);import os;json.dump([k for k,*_ in L if not os.path.exists(V+f'picks/{k}.flac')],open(V+'standins.json','w'))
o=open(V+'AUDITIONS.md').read();h=o[:o.index('| Key |')];N=dict(li='Listener',pike='Pike',sister='Sister',moss='Moss',nun='Nun',sys='Controls')
open(V+'AUDITIONS.md','w').write(h+"| Key | Who | Line | How |\n|---|---|---|---|\n"+''.join(f"| {k} | {N.get(w,w)} | {x} | {d} |\n" for k,w,x,d in L))
P
python3 /tmp/stand.py 0 1 2>&1|tail -1; python3 stealth/tools/fit_voices.py; python3 stealth/tools/build.py
