import sys,json,numpy as np,soundfile as sf,importlib.util
from concurrent.futures import ProcessPoolExecutor
open('/tmp/rl/measure.py','w').write(__import__('subprocess').check_output(['git','-C','/home/user/pitch-black-2','show','4bf2507:realism/measure.py'],text=True))
sys.path.insert(0,'/tmp/rl');from measure import look
O=sys.argv[1]
def one(r):
    x,sr=sf.read(O+'/'+r['file'],always_2d=True)
    try:q=look(np.pad(x,((0,4800),(0,0))),sr);return r,q
    except Exception as e:return r,None
if __name__=='__main__':
    X=json.load(open(O+'/tuning/index.json'))+json.load(open(O+'/kept-back/index.json'));G={}
    with ProcessPoolExecutor(3) as p:
        for r,q in p.map(one,X,chunksize=8):G.setdefault((r['set'],r['space'] if r['set']!='ecirs' else 'classroom'),[]).append((r,q))
    f=lambda v:' '.join('  nan' if not np.isfinite(a) else f'{a:5.2f}' for a in v)
    for (s,sp),v in G.items():
        ok=[q for _,q in v if q];print(f"{s[:12]:12} {sp[:34]:34} {len(v):3} bad {len(v)-len(ok)} T125..8k",f(np.nanmedian([q['T'][1:8] for q in ok],0)),'secs',round(np.median([r['secs'] for r,_ in v]),1),'direct over ring 1k',f(np.nanpercentile([q['drr'][4] for q in ok],[0,50,100])), 'thick',f(np.nanmedian([q['dens'][1:4] for q in ok],0)))
