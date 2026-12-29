"""Fetches recordings by Freesound id from the open copy: python3 bigget.py 123 456 ... (or a file of ids). CC0 only."""
import sys,os,pickle,time,json,collections,pyarrow.parquet as pq,concurrent.futures as cf,threading
from bigindex import Rem
D=pickle.load(open('big/ix.pkl','rb'));os.makedirs('big/a',exist_ok=True)
class R2(Rem):                                    # reads ahead in 4 MB steps, keeps only the last step
    def read(s,n=-1):
        n=s.size-s.p if n<0 else n
        for a,b in s.c.items():
            if a<=s.p and s.p+n<=a+len(b):d=b[s.p-a:s.p-a+n];s.p+=n;return d
        g=min(max(n,4<<20),s.size-s.p);b=s.get(s.p,g);k=[a for a in s.c if a<s.size-130000];[s.c.pop(a) for a in k];s.c[s.p]=b;s.p+=n;return b[:n]
def group(a):
    (name,g),ids=a
    try:
        want={D[i][8]:i for i in ids};P=pq.ParquetFile(R2(name),buffer_size=1<<20,pre_buffer=False);k=0
        for b in P.iter_batches(batch_size=1,row_groups=[g],columns=['audio','freesound_id']):
            if k in want:
                r=b.to_pylist()[0];assert r['freesound_id']==want[k];open(f'big/a/{want[k]}','wb').write(r['audio']['bytes']);want.pop(k)
                if not want:break
            k+=1
        return len(ids)
    except Exception as e:print(name,g,repr(e)[:120],flush=True);return 0
def fetch(ids,w=24):
    G=collections.defaultdict(list);ids=[i for i in ids if i in D and D[i][3]=='CC0-1.0' and not os.path.exists(f'big/a/{i}')]
    for i in ids:G[(D[i][6],D[i][7])].append(i)
    t=time.time();n=0
    with cf.ThreadPoolExecutor(w) as p:
        for x in p.map(group,G.items()):n+=x
    print('got',n,'of',len(ids),round(time.time()-t),'s')
if __name__=='__main__':
    a=sys.argv[1:];ids=[int(x) for x in (open(a[0]).read().split() if os.path.exists(a[0]) else a)];fetch(ids)
