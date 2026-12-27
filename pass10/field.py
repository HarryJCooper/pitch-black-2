"""Cut, filter and level short recordings, and note where every piece came from.

A source is either a recording number from rights/field-recordings.json (a file
named NUMBER.ogg or NUMBER.mp3 in the folder given on the command line) or the
name of a sound already in the game.
"""
import hashlib,json,re,subprocess,sys
from pathlib import Path
import numpy as np
from scipy.io.wavfile import write
from scipy.signal import butter,sosfiltfilt

R=48000
ROOT=Path(__file__).resolve().parents[1]
RECORDINGS=json.loads((ROOT/'rights/field-recordings.json').read_text())
INDEX=json.loads(re.findall(r'PB.index = (\{.*?\});',(ROOT/'data.js').read_text(),re.S)[-1])
REGISTER=json.loads((ROOT/'rights/asset-register.json').read_text())

def gain(db):return 10**(db/20)

def band(x,low,high):
    return sosfiltfilt(butter(2,[low,min(high,R*.47)],fs=R,btype='band',output='sos'),x)

def fade(x,a,b):
    x=np.array(x,dtype=float);i=min(len(x),int(a*R));o=min(len(x),int(b*R))
    if i:x[:i]*=np.sin(np.linspace(0,np.pi/2,i))**2
    if o:x[-o:]*=np.cos(np.linspace(0,np.pi/2,o))**2
    return x

def canvas(length,*events):
    out=np.zeros(int(round(length*R)))
    for at,x in events:
        i=int(round(at*R));n=min(len(x),len(out)-i)
        if n>0:out[i:i+n]+=x[:n]
    return out

def decode(data):
    raw=subprocess.run(['ffmpeg','-v','error','-i','-','-f','f32le','-ac','1','-ar',str(R),'-'],input=data,capture_output=True,check=True).stdout
    return np.frombuffer(raw,'<f4').astype(float)

class Field:
    def __init__(self,script):
        self.name='pass10/'+Path(script).name
        self.folder=Path(sys.argv[1]) if len(sys.argv)>1 else None
        self.work=ROOT/'output'/Path(script).stem;self.work.mkdir(parents=True,exist_ok=True)
        self.items=[];self.used=[];self.cache={}
    def source(self,key):
        if key in self.cache:return self.cache[key]
        if str(key) in RECORDINGS:
            f=next(p for p in (self.folder/f'{key}.ogg',self.folder/f'{key}.mp3') if p.exists())
            data=f.read_bytes();h=hashlib.sha256(data).hexdigest();row=RECORDINGS[str(key)]
            assert h==row['sha256'],f'{key} is not the recording in rights/field-recordings.json'
            origin=[{'id':row['id'],'license':row['license'],'sha256':h}]
        else:
            i,o,l=INDEX[key]
            with open(ROOT/f'audio/scene{i+1}.flac','rb') as p:p.seek(o);data=p.read(l)
            row=REGISTER[key];assert isinstance(row['source'],list),key
            origin=[{**s,'via':key} for s in row['source']]
        self.cache[key]=(decode(data),origin);return self.cache[key]
    def clip(self,key,start,length,rate,low,high,db,a,b):
        x,origin=self.source(key);i=max(0,int(start*R));n=int(length*rate*R);y=x[i:i+n]
        y=np.interp(np.arange(int(len(y)/rate))*rate,np.arange(len(y)),y)
        y=fade(band(y,low,high),a,b)
        for s in origin:
            s=dict(s)
            if 'via' not in s:s|={'start_seconds':round(i/R,3),'end_seconds':round((i+n)/R,3),'channel':'mono'}
            if s not in self.used:self.used.append(s)
        return y*gain(db)/max(np.sqrt(np.mean(y*y)),1e-6)
    def emit(self,key,x,words,db=None):
        if db is not None:x=x*gain(db)/np.sqrt(np.mean(x*x))
        assert np.max(np.abs(x))<.99,(key,np.max(np.abs(x)))
        a=np.rint(x*32767).astype('<i2');wav=self.work/(key+'.wav');write(wav,R,a);out=self.work/(key+'.flac')
        subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-map_metadata','-1','-fflags','+bitexact','-c:a','flac','-compression_level','8',str(out)],check=True)
        generated=any('license' not in s for s in self.used)
        self.items.append({'id':key,'audio':a,'row':{'class':'Original environmental effect, Sound, edited and mixed' if generated else 'CC0 recorded Foley, edited and mixed',
            'source':self.used,'made_by':self.name,'manifest':'rights/original-effects.json' if generated else 'rights/field-recordings.json',
            'description':words,'duration':len(a)/R,'replaces_unverified':True,'rate':R,'channels':1,'frames':len(a),
            'encoded_sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'processedPCM_SHA256':hashlib.sha256(a.tobytes()).hexdigest()}})
        self.used=[];return a/32768
    def finish(self,extra=None):
        (self.work/'manifest.json').write_text(json.dumps([{'id':q['id'],**q['row']} for q in self.items],indent=1)+'\n')
        print(len(self.items),'sounds in',self.work.relative_to(ROOT))
