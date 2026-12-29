import io,urllib.request
class RF(io.RawIOBase):
    def __init__(s,u,bs=1<<20):
        s.u=u;s.p=0;s.bs=bs;s.c={};s.got=0
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research','Range':'bytes=0-0'}),timeout=60);s.n=int(r.headers['Content-Range'].split('/')[1]);s.u=r.geturl()
    def seekable(s):return True
    def readable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0):s.p=o if w==0 else s.p+o if w==1 else s.n+o;return s.p
    def blk(s,i):
        if i not in s.c:
            for k in range(5):
                try:s.c[i]=urllib.request.urlopen(urllib.request.Request(s.u,headers={'User-Agent':'research','Range':f'bytes={i*s.bs}-{min(s.n,(i+1)*s.bs)-1}'}),timeout=60).read();s.got+=len(s.c[i]);break
                except Exception as e:
                    if k==4:raise
        if len(s.c)>400:s.c.pop(next(iter(s.c)))
        return s.c[i]
    def read(s,n=-1):
        if n<0:n=s.n-s.p
        n=min(n,s.n-s.p);o=bytearray()
        while len(o)<n:i,k=divmod(s.p,s.bs);b=s.blk(i)[k:k+n-len(o)];o+=b;s.p+=len(b)
        return bytes(o)
    def readinto(s,b):d=s.read(len(b));b[:len(d)]=d;return len(d)
