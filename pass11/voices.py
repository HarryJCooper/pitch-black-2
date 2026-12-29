"""Puts newly recorded lines into the game: pass11/lines.json says who says what, and FOLDER holds KEY.wav or KEY.flac.

    python3 pass11/voices.py FOLDER [--standin]
A line that is already in the game is replaced where it is. --standin marks what goes in as a stand-in: the release check
fails while there is one. Loudness follows the rest of the cast.
"""
import hashlib,json,re,subprocess,sys
from pathlib import Path
import numpy as np
R=Path(__file__).resolve().parents[1];IN=Path(sys.argv[1]).resolve();standin='--standin' in sys.argv;D=R/'data.js';s=D.read_text()
L=json.loads((R/'pass11/lines.json').read_text());TAKES=R/'pass11/takes.json';T=json.loads(TAKES.read_text()) if TAKES.exists() else {}
m=re.search(r'\n// pass 11 voices\n.*?// end pass 11 voices\n',s,re.S);trim=json.loads(re.search(r'voiceTrim,(\{.*?\})\)',m[0])[1]) if m else {}
if m:s=s.replace(m[0],'\n')
m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];idx=json.loads(m[1]);reg=json.loads((R/'rights/asset-register.json').read_text())
def loud(x):
    X=np.fft.rfft(x);f=np.maximum(np.fft.rfftfreq(len(x),1/48000),1)**2
    y=np.fft.irfft(X*1.2589*12194**2*f**2/((f+20.6**2)*np.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2)),len(x));k=len(y)//960*960
    return float(np.percentile(10*np.log10((y[:k].reshape(-1,960)**2).mean(1)+1e-9),75))
touched={};last=max(v[0] for v in idx.values());home=next((idx['v_'+k][0] for k in L if 'v_'+k in idx),None)
def pack(i):
    if i not in touched:
        b=(R/f'audio/scene{i+1}.flac').read_bytes();touched[i]=[(n,b[o:o+l]) for n,(p,o,l) in sorted(((n,v) for n,v in idx.items() if v[0]==i),key=lambda q:q[1][1])]
    return touched[i]
done=0
for key,row in L.items():
    f=next((IN/(key+e) for e in('.flac','.wav') if (IN/(key+e)).exists()),None)
    if not f:continue
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',str(f),'-ac','1','-ar','48000','-f','f32le','-'],capture_output=True,check=True).stdout,'<f4').astype(float)
    k=len(x)//480;e=np.sqrt((x[:k*480].reshape(-1,480)**2).mean(1));on=np.where(e>np.percentile(e,95)*.03)[0];x=x[max(0,on[0]*480-1440):min(len(x),(on[-1]+1)*480+5760)].copy();x[:480]*=np.linspace(0,1,480);x[-1920:]*=np.linspace(1,0,1920)
    x=x/abs(x).max()*.89;raw=np.round(x*32767).astype('<i2').tobytes()
    b=bytearray(subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar','48000','-ac','1','-i','-','-map_metadata','-1','-fflags','+bitexact','-c:a','flac','-compression_level','8','-f','flac','-'],input=raw,capture_output=True,check=True).stdout)
    n=len(raw)//2;b[21]=(b[21]&0xf0)|(n>>32&0xf);b[22:26]=(n&0xffffffff).to_bytes(4,'big');b[26:42]=hashlib.md5(raw).digest();b=bytes(b)
    v='v_'+key;trim[key]=round(10**(float(np.clip(-.7*(loud(x)+23.7),-3.5,8))/20),3)
    if v in idx:i=idx[v][0];touched[i]=[(k,b if k==v else y) for k,y in pack(i)]
    else:
        if home is None:last+=1;home=last;touched[last]=[]
        pack(home).append((v,b));idx[v]=[home,0,len(b)];i=home
    if standin:T[key]={'standin':True}
    elif T.get(key,{}).get('standin'):T.pop(key)
    reg[v]={'made_by':'pass11/voices.py','rate':48000,'channels':1,'frames':n,'speaker':row[0],'text':row[1],'manifest':'pass11/takes.json','source':'stand-in' if standin else 'openbmb/VoxCPM2 (Apache-2.0), a designed voice','class':'locally generated original dialogue','source_pack':i+1,'encoded_sha256':hashlib.sha256(b).hexdigest()};done+=1
# The new lines share packs of about 2.5 MB, in the order of the story, so a chapter fetches little it doesn't need.
mine=['v_'+k for k in L if 'v_'+k in idx];old=sorted({idx[v][0] for v in mine});clip={n:b for i in old for n,b in pack(i)}
rest={i:[r for r in pack(i) if r[0] not in set(mine)] for i in old};i=min(old,default=0)-1;free=[o for o in old if not rest[o]];size=9e9
for o in old:
    if rest[o]:touched[o]=rest[o]
top=max(v[0] for v in idx.values())
for v in mine:
    if size+len(clip[v])>2.5e6:
        if free:i=free.pop(0)
        else:top+=1;i=top
        touched[i]=[];size=0
    touched[i].append((v,clip[v]));idx[v]=[i,0,len(clip[v])];size+=len(clip[v])
for i,rows in touched.items():
    out=bytearray()
    for n,b in rows:idx[n]=[i,len(out),len(b)];out+=b
    (R/f'audio/scene{i+1}.flac').write_bytes(out)
s=s[:m.start(1)]+json.dumps(idx,separators=(',',':'))+s[m.end(1):]
sizes=[(R/f'audio/scene{i+1}.flac').stat().st_size for i in range(max(v[0] for v in idx.values())+1)]
s,k=re.subn(r'PB\.packSizes=\[[^\]]*\];',lambda _:'PB.packSizes='+json.dumps(sizes,separators=(',',':'))+';',s);assert k==1
lines={k:r[:2] for k,r in L.items() if 'v_'+k in idx}
# What became of each old line: said again (a retake), moved to the game's own voice, or cut.
again,own,cut={},[],[]
for r in (R/'pass11/finn.txt').read_text().splitlines():
    p=r.split('|')
    if r[:1]=='#' or len(p)<2:continue
    n=('fi_' if p[1]=='f' else 'sy_')+p[0]
    if p[1]=='-':cut.append(p[0])
    elif len(p)>2:
        if n in lines:again[p[0]]=n
    else:own.append(p[0])
old=json.loads(re.findall(r'PB\.retakes = (\{.*?\});',s)[-1])
again.update({k:v for k,v in {'nr_lamp_word':'st_word','nr_slater_return':'st_slater','na_l03':'st_call','na_l_pass_offer':'st_pass','nc_w_candidate':'st_ward'}.items() if v in lines})
own=sorted({old.get(k,k) for k in own}|{k for k in re.findall(r'"?(rd_\w+)"?:\[?"ear"',s)})
extra='Object.assign(PB.retakes,'+json.dumps(again,separators=(',',':'))+');\nfor(const k in PB.retakes)while(PB.retakes[PB.retakes[k]])PB.retakes[k]=PB.retakes[PB.retakes[k]];\nfor(const k of '+json.dumps(own,separators=(',',':'))+')if(PB.lines[k])PB.lines[k]=["sys",PB.lines[k][1]];\nfor(const k in PB.lines)if(k.startsWith("rd_")&&PB.lines[k][0]==="ear")PB.lines[k]=["sys",PB.lines[k][1]];\nPB.cutLines='+json.dumps(cut,separators=(',',':'))+';\n'
D.write_text(s.rstrip('\n')+'\n\n// pass 11 voices\nObject.assign(PB.lines,'+json.dumps(lines,ensure_ascii=False,separators=(',',':'))+');\nObject.assign(PB.voiceTrim,'+json.dumps(trim,separators=(',',':'))+');\n'+extra+'// end pass 11 voices\n')
(R/'rights/asset-register.json').write_text(json.dumps(reg,indent=2,ensure_ascii=False)+'\n');TAKES.write_text(json.dumps(T,indent=1,ensure_ascii=False)+'\n')
print(done,'lines in;',len([1 for v in T.values() if v.get('standin')]),'stand-ins left')
