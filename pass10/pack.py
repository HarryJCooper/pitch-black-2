"""Put the chosen voices, the ward sounds and the re-cut footsteps into the game.

Reads output/voices/chosen.json, output/admitting and output/steps if they exist.
A sound that is already in the game is replaced where it is; new ones go in the
pack named in HOME. Safe to run again. Run pass10/levels.py's rule for speech is
included: each new line gets the same loudness correction as the rest of the cast.
"""
import hashlib,json,re,subprocess
from pathlib import Path
import numpy as np
R=Path(__file__).resolve().parents[1];D=R/'data.js';s=D.read_text()
s=re.sub(r'\n// pass 10\n.*?// end pass 10\n','\n',s,flags=re.S)
m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];idx=json.loads(m[1]);reg=json.loads((R/'rights/asset-register.json').read_text())
new={}
for folder in('admitting','soles','steps','airs'):
    f=R/'output'/folder/'manifest.json'
    if f.exists():
        for row in json.loads(f.read_text()):
            k=row.pop('id');new[k]=((f.parent/(k+'.flac')).read_bytes(),row)
lines={};trim={};retakes=json.loads((R/'rights/retakes.json').read_text());V=R/'output/voices'
def loud(x):
    X=np.fft.rfft(x);f=np.maximum(np.fft.rfftfreq(len(x),1/24000),1)**2
    y=np.fft.irfft(X*1.2589*12194**2*f**2/((f+20.6**2)*np.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2)),len(x));k=len(y)//480*480
    return float(np.percentile(10*np.log10((y[:k].reshape(-1,480)**2).mean(1)+1e-9),75))
def spoken(x):
    # Only the part that is speech: with the silence round it counted, a two-word label came out up to 10 dB off.
    X=np.fft.rfft(x);f=np.maximum(np.fft.rfftfreq(len(x),1/24000),1)**2
    y=np.fft.irfft(X*1.2589*12194**2*f**2/((f+20.6**2)*np.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2)),len(x));k=len(y)//480*480
    p=(y[:k].reshape(-1,480)**2).mean(1);return float(10*np.log10(p[p>p.max()/100].mean()))
if (V/'chosen.json').exists():
    for key,c in json.loads((V/'chosen.json').read_text()).items():
        wav=V/f'{key}.wav';flac=V/f'{key}.flac'
        subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-map_metadata','-1','-fflags','+bitexact','-c:a','flac','-compression_level','8',str(flac)],check=True)
        b=flac.read_bytes();pcm=subprocess.run(['ffmpeg','-v','error','-i',str(wav),'-f','s16le','-'],capture_output=True,check=True).stdout;x=np.frombuffer(pcm,'<i2')/32768
        lines[key]=[c['speaker'],c['text']];trim[key]=round(min(1.25/max(abs(x)),10**(-(spoken(x)+21.7)/20)) if key.startswith('rd_') else 10**(float(np.clip(-.7*(loud(x)+23.7),-3.5,8))/20),3)  # Read one after another, so all level
        retakes['takes']['v_'+key]={k:c[k] for k in('speaker','text','ref','refText','refHash','seed','temperature')}|({'before':c['before']} if 'before' in c else {})|{'model':'mlx-community/Qwen3-TTS-12Hz-1.7B-Base-4bit 37e955a1deb861c088ae5f3a67043185f3d1a60c','keep':c['keep'],'level':round(loud(x),3),'trim':trim[key]}
        new['v_'+key]=(b,{'made_by':'pass10/voices.py','rate':24000,'channels':1,'frames':len(x),'speaker':c['speaker'],'text':c['text'],'reference_clip':c['ref'],'reference_sha256':c['refHash'],'manifest':'rights/retakes.json','source':'Qwen/Qwen3-TTS-12Hz-1.7B-Base','encoded_sha256':hashlib.sha256(b).hexdigest(),'processedPCM_SHA256':hashlib.sha256(pcm).hexdigest(),'class':'locally generated original Qwen dialogue'})
DROP=['v_nr_door_directions']  # Mother's first take (v_e7) is used instead
HOME=[(r'v_rd_p_','v_rd_p_paused'),(r'v_rd_(c_|n\d)','v_rd_c_seller'),(r'v_rd_','v_rd_walk'),(r'v_nr_(les|lake|tank|lock|dome|ward_soft)','lesson'),(r'v_nr_(yard|cover|rail_token)','yard'),(r'v_nr_(door|knock|stairs|road|three)','door'),(r'v_nr_pipes','v_nr_rail_letters'),(r'v_nr_watch','nr_watch'),(r'air_','air_'),(r'ward_','ward'),(r'sole_','sole')]
fresh={};last=max(v[0] for v in idx.values());touched={}
def pack(i):
    if i not in touched:
        b=(R/f'audio/scene{i+1}.flac').read_bytes();touched[i]=[(n,b[o:o+l]) for n,(p,o,l) in sorted(((n,v) for n,v in idx.items() if v[0]==i),key=lambda q:q[1][1])]
    return touched[i]
for n,(b,row) in new.items():
    if n in idx:
        i=idx[n][0];rows=pack(i);touched[i]=[(k,b if k==n else x) for k,x in rows]
    else:
        home=next(n if h=='air_' else h for r,h in HOME if re.match(r,n))
        if home in idx:i=idx[home][0];pack(i)
        else:
            if home not in fresh:last+=1;fresh[home]=last;touched[last]=[]
            i=fresh[home]
        touched[i].append((n,b));idx[n]=[i,0,len(b)]
    row['source_pack']=i+1;row.setdefault('encoded_sha256',hashlib.sha256(b).hexdigest());reg[n]=row
for n in DROP:
    if n in idx:
        i=idx[n][0];touched[i]=[r for r in pack(i) if r[0]!=n];del idx[n];reg.pop(n);retakes['takes'].pop(n,None)
for i,rows in touched.items():
    out=bytearray()
    for n,b in rows:idx[n]=[i,len(out),len(b)];out+=b
    (R/f'audio/scene{i+1}.flac').write_bytes(out)
s=s[:m.start(1)]+json.dumps(idx,separators=(',',':'))+s[m.end(1):]
sizes=[(R/f'audio/scene{i+1}.flac').stat().st_size for i in range(max(v[0] for v in idx.values())+1)]
s,k=re.subn(r'PB\.packSizes=\[[^\]]*\];',lambda _:'PB.packSizes='+json.dumps(sizes,separators=(',',':'))+';',s);assert k==1
s=s.rstrip('\n')+'\n\n// pass 10\n'+''.join(f'PB.loops["{n}"] = 12;\n' for n in sorted(idx) if n.startswith('air_'))+'Object.assign(PB.lines,'+json.dumps(lines,ensure_ascii=False,separators=(',',':'))+');\nObject.assign(PB.voiceTrim,'+json.dumps(trim,separators=(',',':'))+');\n// end pass 10\n'
D.write_text(s);(R/'rights/asset-register.json').write_text(json.dumps(reg,indent=2,ensure_ascii=False)+'\n');(R/'rights/retakes.json').write_text(json.dumps(retakes,indent=2,ensure_ascii=False)+'\n')
print(len(new),'sounds placed;',len(idx),'in the game;',len(sizes),'packs; largest',max(sizes),'; new packs',fresh)
