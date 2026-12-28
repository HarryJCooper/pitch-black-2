"""Record the spoken lines of 1.6 with the game's own synthetic cast.

  python pass10/voices.py MODEL_FOLDER [line ...]

Each reference is a line the same character already speaks in the game. Six takes
of each line go to output/voices (FIRST=6 LAST=18 adds twelve more); pass10/choose.py picks one. Needs mlx-audio and
mlx-community/Qwen3-TTS-12Hz-1.7B-Base-4bit (Apache 2.0).
"""
import hashlib,json,os,re,subprocess,sys
from pathlib import Path
import numpy as np,mlx.core as mx
from scipy.io.wavfile import write
from mlx_audio.tts.utils import load_model

R=Path(__file__).resolve().parents[1];OUT=R/'output/voices';OUT.mkdir(parents=True,exist_ok=True)
REF={'cha':('v_h1','Quietly, now. Like when we snuck past Mother.'),
     'ear':('v_no_radio',"Here, take my earpiece. Slater's got the arcade. I'll stay on the other end."),
     'finn':('v_no_radio',"Here, take my earpiece. Slater's got the arcade. I'll stay on the other end."),
     'pro':('v_a3','I need what Force Nine took from the pumping station.'),
     'archivist':('v_epbc16','Instruction record forty-five. The purpose of the exercise is to find a familiar voice without following a physical guide.'),
     'sla':('v_nr_slater_return',"All right. You beat me. Come here. The boxes are in the church vault."),
     'passer':('v_nr_mum_daughter',"If you see her, she'll have a brass charm on her coat. Tell her I didn't leave."),
     'courier':('v_na_r06',"Medicine for a woman on platform four. Her boy's waiting for this tin. Please."),
     'lar':('v_nf_lara_stop',"Make yourself room. You've only got to hear the next move."),
     'w1':('v_l3','Do you ever wonder what the light looks like?'),
     'w2':('v_lh2',"Who's there? Is that you, Kevin?"),
     'mum':('v_e7',"All you've got in this world are choices. Left, take your brother's hand. Right, take the tape, and run.")}
TAKES=range(int(os.environ.get('FIRST',0)),int(os.environ.get('LAST',6)))
LINES=json.loads((R/'pass10/lines.json').read_text())
idx=json.loads(re.findall(r'PB.index = (\{.*?\});',(R/'data.js').read_text(),re.S)[-1])

def clip(name):
    i,o,l=idx[name]
    with open(R/f'audio/scene{i+1}.flac','rb') as f:f.seek(o);b=f.read(l)
    raw=subprocess.run(['ffmpeg','-v','error','-i','-','-f','s16le','-ac','1','-ar','24000','-'],input=b,capture_output=True,check=True).stdout
    return np.frombuffer(raw,'<i2'),hashlib.sha256(b).hexdigest()

if __name__=='__main__':
    m=load_model(sys.argv[1]);want=sys.argv[2:] or list(LINES)
    emb=lambda a:(lambda e:e/np.linalg.norm(e))(np.asarray(m.extract_speaker_embedding(mx.array(a.astype(np.float32)/32768),sr=24000),dtype=np.float32).ravel())
    refs={}
    for s,(name,text) in REF.items():
        a,h=clip(name);p=OUT/f'ref-{s}.wav';write(p,24000,a);refs[s]=(p,text,h,emb(a))
    log=OUT/'takes.json';takes=json.loads(log.read_text()) if log.exists() else {}
    for key in want:
        who,text=LINES[key];p,ref,h,e=refs[who]
        for n in TAKES:
            seed=1600+97*list(LINES).index(key)+n+(n>5)*100000;temp=[.62,.68,.72,.75,.78,.70][n%6];mx.random.seed(seed)
            r=list(m.generate(text=text,ref_audio=str(p),ref_text=ref,lang_code='english',temperature=temp,max_tokens=260,stream=False))
            a=np.concatenate([np.asarray(x.audio,dtype=np.float32).reshape(-1) for x in r]);a=np.rint(np.clip(a/max(abs(a))*.8,-1,1)*32767).astype('<i2')
            f=OUT/f'{key}-{n}.wav';write(f,24000,a)
            takes[f.stem]=dict(line=key,speaker=who,text=text,ref=REF[who][0],refText=ref,refHash=h,seed=seed,temperature=temp,seconds=round(len(a)/24000,2),similar=round(float(e@emb(a)),3))
        print(key,[(takes[f'{key}-{n}']['seconds'],takes[f'{key}-{n}']['similar']) for n in TAKES],flush=True)
        log.write_text(json.dumps(takes,indent=1,ensure_ascii=False)+'\n')
