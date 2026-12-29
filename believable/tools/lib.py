import json,re,subprocess,glob,numpy as np
R=48000
def dec(b,rate=1.,ch=1):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','-','-f','f32le','-ac',str(ch),'-ar',str(R),'-'],input=b,capture_output=True,check=True).stdout,np.float32)
    return x if rate==1 else np.interp(np.arange(0,len(x),rate),np.arange(len(x)),x)
def index(root,g):
    if g=='hush':return json.loads(re.search(r'"index":(\{.*?\})[,}]',open(root+'/stealth/site/data.js').read(),re.S).group(1))
    return json.loads(re.findall(r'PB.index = (\{.*?\});',open(root+'/data.js').read(),re.S)[-1])
def reader(root,g):
    I=index(root,g)
    if g=='hush':
        S=root+'/stealth/site/';blob=b''.join(open(f'{S}sounds-{k}.flac','rb').read() for k in range(len(glob.glob(S+'sounds-*.flac'))));return I,lambda n:blob[I[n][0]:I[n][0]+I[n][1]]
    def raw(n):
        i,o,l=I[n][:3];f=open(f'{root}/audio/scene{i+1}.flac','rb');f.seek(o);return f.read(l)
    return I,raw
