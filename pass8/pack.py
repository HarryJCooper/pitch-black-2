"""Put the pass 8 sounds in the game: new names are added, same names replace the old recording and its bytes."""
from pathlib import Path
import json,re,hashlib,subprocess
R=Path(__file__).resolve().parent.parent;S=R/'pass8/sounds';rows=json.loads((S/'manifest.json').read_text());new={r['id']:r for r in rows}
p=R/'data.js';s=p.read_text();s=re.sub(r"\n// pass 8 sounds\n.*?// end pass 8\n","\n",s,flags=re.S)
m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];idx=json.loads(m[1]);rp=R/'rights/asset-register.json';reg=json.loads(rp.read_text())
# clearer takes of six spoken instructions, same cast voices, made locally and never yet used
V=R/'handover/2026-12-26/stage8-drafts/voice-candidates';take=('n3m_archive_shutter','nm_post_tune','no_dodge','n3b_w_open','n3m_church_latch_radio','nu_c_bottle');lines={}
for x in json.loads((V/'lines.json').read_text()):
    if x['id'] not in take: continue
    f=S/('v_'+x['id']+'.flac');subprocess.run(['ffmpeg','-v','error','-y','-i',str(V/(x['id']+'.wav')),'-map_metadata','-1','-fflags','+bitexact','-c:a','flac','-compression_level','8',str(f)],check=True)
    b=f.read_bytes();lines[x['id']]=[x['speaker'],x['text']];new['v_'+x['id']]={'voice':x,'encoded_sha256':hashlib.sha256(b).hexdigest(),'rate':24000,'channels':1,'frames':int.from_bytes(b[18:26],'big')&((1<<36)-1),'wav':hashlib.sha256((V/(x['id']+'.wav')).read_bytes()).hexdigest()}
mark=R/'pass8/pack-number.txt';packid=int(mark.read_text()) if mark.exists() else max(v[0] for v in idx.values())+1;mark.write_text(str(packid))
drop={'boot0_var1','boot0_var2','boot0_var3','step0_var1','step0_var2','step0_var3'}
old={n for n in idx if idx[n][0]==packid or n in new or n in drop}
for i in sorted({idx[n][0] for n in old if idx[n][0]!=packid}):
    f=R/f'audio/scene{i+1}.flac';b=f.read_bytes();out=bytearray()
    for n,(_,o,l) in sorted(((n,v) for n,v in idx.items() if v[0]==i),key=lambda q:q[1][1]):
        if n in old: continue
        idx[n]=[i,len(out),l];out+=b[o:o+l]
    f.write_bytes(out)
for n in old: idx.pop(n,None);reg.pop(n,None)
b=bytearray()
for n,r in new.items():
    f=(S/(n+'.flac')).read_bytes();assert hashlib.sha256(f).hexdigest()==r['encoded_sha256'];idx[n]=[packid,len(b),len(f)];b+=f
    if 'voice' in r:
        x=r['voice'];reg[n]={'class':'locally generated original Qwen dialogue','source_pack':packid+1,'source_slice_sha256':r['wav'],'rate':r['rate'],'channels':1,'frames':r['frames'],'encoded_sha256':r['encoded_sha256'],'speaker':x['speaker'],'text':x['text'],'direction':x['direction'],'model_revision':'5c390979e4b93af5f2932f90742ca99c7dd04687','source':'overnight/render.py, stage 8 retake, same bespoke original synthetic cast'};continue
    reg[n]={'class':r['klass'],'source':r['source'],'source_pack':packid+1,'made_by':'pass8/make_sounds.py','description':r['description'],'duration':r['frames']/r['rate'],'replaces_unverified':True,'rate':r['rate'],'channels':r['channels'],'frames':r['frames'],'encoded_sha256':r['encoded_sha256'],'processedPCM_SHA256':r['pcm_sha256']}
(R/f'audio/scene{packid+1}.flac').write_bytes(b)
loops={r['id']:r['loop'] for r in rows if 'loop' in r}
s=s[:m.start(1)]+json.dumps(idx,separators=(',',':'))+s[m.end(1):]
s=s.rstrip('\n')+"\n// pass 8 sounds\nObject.assign(PB.loops,"+json.dumps(loops)+");\nfor(const n of Object.keys(PB.variations))if(/^(step|boot)\\d$/.test(n))delete PB.variations[n];\nObject.assign(PB.lines,"+json.dumps(lines,ensure_ascii=False)+");\n// end pass 8\n"
p.write_text(s);rp.write_text(json.dumps(reg,indent=2,ensure_ascii=False)+'\n')
print('pack',packid+1,len(b),'bytes; sounds in the game',len(idx),'maximum old bytes removed',len(old))
