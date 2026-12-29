import sys,json,os,soundfile as sf
sys.path.insert(0,'/home/user/work')
from lib import *;from ours_map import kind,SYN
out={}
def save(g,n,x,src):
    d=f'/home/user/work/ours/{g}';os.makedirs(d,exist_ok=True);f=f'{d}/{n}.wav';sf.write(f,np.asarray(x,np.float32),R,subtype='FLOAT');out[f]=dict(game=g,name=n,kind=kind(n),src=src)
def prov(A,n):
    if n in SYN:return 'code'
    a=A.get(n)
    if not a:return 'code' if A is not None else '?'
    c=a.get('class','');s=json.dumps(a.get('source') or a.get('recordings') or a.get('origin') or '')
    if 'procedural' in c and 'sourced' not in c:return 'code'
    return 'model' if 'studio-' in s else 'recording'
have=set()
for g,r,root in(('follow','hush','/home/user/pb-follow-the-listener'),('hush','hush','/home/user/pb-stealth'),('ep2','ep2','/home/user/pb-play-four')):
    I,raw=reader(root,r);A=json.load(open(root+'/rights/asset-register.json'))
    for n in I:
        if n.startswith(('v_','v:')) or not kind(n):continue
        b=raw(n);h=(n,hash(b))
        if h in have:continue
        have.add(h);save(g,n,dec(b),prov(A,n))
P='/home/user/ap-shared/site/';s=open(P+'data.js').read();I={}
for m in re.finditer(r'PB\.index(?:\.(\w+))? = (\{.*?\});',s,re.S):
    d=json.loads(m[2]);I.update({m[1]:d} if m[1] else d)
for m in re.finditer(r'Object\.assign\(PB\.index(?:\.(\w+))?, ?(\{.*?\})\);',s,re.S):
    d=json.loads(m[2]);I.setdefault(m[1],{}).update(d) if m[1] else I.update(d)
for p,d in I.items():
    if not isinstance(d,dict):continue
    for n,v in d.items():
        if kind(n) and isinstance(v,list):
            b=open(f'{P}audio/{p}.mp3','rb').read()[v[0]:v[0]+v[1]]
            try:save('pong',n,dec(b),'recording')
            except Exception as e:print(p,n,e)
json.dump(out,open('/home/user/work/ours.json','w'),indent=0)
import collections;print(len(out),collections.Counter((v['game'],v['src']) for v in out.values()))
