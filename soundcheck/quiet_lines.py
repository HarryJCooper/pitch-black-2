"""Which spoken lines come out far quieter than the game's others?  quiet_lines.py RECDIR"""
import json,sys,glob,re,os,numpy as np
O=[];D=sys.argv[1]
for f in sorted(glob.glob(D+'/log-[0-9]*.jsonl')):
    m=re.search(r'log-(\d+)\.jsonl',f)
    if not m:continue
    k=m[1];p=f'{D}/{k}.pcm'
    if not os.path.exists(p):continue
    x=np.memmap(p,'<i2','r').reshape(-1,2)
    for l in open(f):
        try:j=json.loads(l)
        except Exception:continue
        if not str(j[1]).startswith('v_') or len(j)<8 or j[6]<.8:continue
        y=x[int(j[0]*48000):int((j[0]+j[6])*48000)]/32768.
        n=len(y)//4800
        if n<8:continue
        q=10*np.log10((y[:n*4800]**2).reshape(n,-1).mean(1)*1+1e-12);O.append((round(float(np.percentile(q,80)),1),int(k),round(j[0],1),j[1],j[5],j[4],j[8]))
O.sort();print(len(O),'lines, middle',O[len(O)//2][0]);[print(' ',o) for o in O[:22]]
