import json,glob,os,sys,numpy as np,concurrent.futures as cf
from bellcheck import load,strike,look
C=json.load(open('meta/fsd.json'));P=json.load(open('meta/pick.json'))
def one(i):
    f=f'real/{i}.wav'
    try:
        r=look(load(f)[:48000*30]);return i,r
    except Exception as e:return i,None
if __name__=='__main__':
    ids=[i for i in P['bell']['real'] if not C[i]['title'].startswith(('bicycle','toy-glock','TUBULAR','BellLittle')) and os.path.exists(f'real/{i}.wav')]
    with cf.ProcessPoolExecutor(4) as p:R=[r for r in p.map(one,ids) if r[1]]
    R.sort(key=lambda r:-r[1]['drop'])
    for i,r in R[:45]:
        c=C[i];pp=r['partials'];low=[x for x in pp if x[1]>-15]
        print(i,'CC0' if 'zero' in c['license'] else 'BY',c['uploader'][:14],'|',c['title'][:36],'| free ring',r['secs'],'s drop',r['drop'],'hi',r['hi'],'lo',r['lo'],'| lowest strong',low[0][:1] if low else None,'n',len(pp),'ring',np.median([x[2] for x in pp]) if pp else None)
