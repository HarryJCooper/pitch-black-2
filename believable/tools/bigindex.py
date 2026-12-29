"""Index of every recording in the open copy of Freesound (benjamin-paine/freesound-laion-640k): id, title, uploader, licence, tags, description and where its audio sits. Reads only the small columns, over the network."""
import io,json,sys,time,os,requests,pyarrow.parquet as pq,concurrent.futures as cf,threading
B='https://huggingface.co/datasets/benjamin-paine/freesound-laion-640k/resolve/main/data/';L=threading.local();LIC=['CC0-1.0','CC-BY-4.0','CC-BY-3.0','CC-BY-NC-3.0','CC-BY-NC-4.0','CC-Sampling+']
def ses():
    if not hasattr(L,'s'):L.s=requests.Session()
    return L.s
class Rem(io.RawIOBase):
    def __init__(s,name):
        s.p=0;s.c={};s.n=0
        for k in range(8):
            r=ses().get(B+name,headers={'Range':'bytes=-1'},timeout=30)
            if r.status_code==206:break
            time.sleep(int(r.headers.get('retry-after',0) or 0) or 2**k)
        s.u=r.url;s.size=int(r.headers['content-range'].split('/')[1]);t=min(s.size,120000);s.c[s.size-t]=s.get(s.size-t,t)
    def get(s,a,n):
        for k in range(6):
            try:
                r=ses().get(s.u,headers={'Range':f'bytes={a}-{a+n-1}'},timeout=60)
                if r.status_code==206:s.n+=1;return r.content
            except requests.RequestException:pass
            time.sleep(1+2**k)
        raise IOError('no')
    def seekable(s):return True
    def readable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0):s.p=o if w==0 else s.p+o if w==1 else s.size+o;return s.p
    def read(s,n=-1):
        n=s.size-s.p if n<0 else n
        for a,b in s.c.items():
            if a<=s.p and s.p+n<=a+len(b):d=b[s.p-a:s.p-a+n];s.p+=n;return d
        d=s.get(s.p,n);s.p+=n;return d
    def readinto(s,b):d=s.read(len(b));b[:len(d)]=d;return len(d)
def shard(name):
    f=Rem(name);P=pq.ParquetFile(f);o=[]
    for g in range(P.num_row_groups):
        m=P.metadata.row_group(g);cs=[m.column(j) for j in range(m.num_columns)];small=[c for c in cs if not c.path_in_schema.startswith('audio')]
        st=lambda c:min(x for x in(c.dictionary_page_offset,c.data_page_offset) if x);a=min(map(st,small));e=max(st(c)+c.total_compressed_size for c in small)
        if e-a<8e6:f.c[a]=f.get(a,e-a)
        t=P.read_row_group(g,columns=['title','description','tags','username','freesound_id','license']).to_pylist();f.c={k:v for k,v in f.c.items() if k!=a}
        for i,r in enumerate(t):o.append([r['freesound_id'],r['title'],r['username'],LIC[r['license']] if isinstance(r['license'],int) else r['license'],r['tags'],(r['description'] or '')[:300],name,g,i])
    return o
def main(todo):
    done=set(os.path.basename(x)[:-5] for x in os.listdir('big/ix')) if os.path.isdir('big/ix') else set();os.makedirs('big/ix',exist_ok=True);t0=time.time()
    def one(n):
        try:json.dump(shard(n),open(f'big/ix/{n[:-8]}.json','w'));return 1
        except Exception as e:print(n,repr(e)[:150],flush=True);return 0
    todo=[n for n in todo if n[:-8] not in done];ok=0
    with cf.ThreadPoolExecutor(24) as p:
        for k,r in enumerate(p.map(one,todo)):
            ok+=r
            if k%100==99:print(k+1,ok,round(time.time()-t0),'s',flush=True)
    print('done',ok,'of',len(todo),round(time.time()-t0))
if __name__=='__main__':
    N=[f'test-{i:05d}-of-00123.parquet' for i in range(123)]+[f'train-{i:05d}-of-01352.parquet' for i in range(1352)]
    main(N[:int(sys.argv[1])] if len(sys.argv)>1 else N)
