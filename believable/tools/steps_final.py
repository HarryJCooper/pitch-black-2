import glob
from steps_make import *
def rank(i,n=10,far=None):
    S,g,s=cut(i);sh=np.array([shape(y[0]) for y in S]);sh-=sh.mean(1,keepdims=True);m=np.median(sh,0);w=np.sqrt(((sh-m)**2).mean(1))+np.array([abs(len(y[0])/R-.4)*8 for y in S]);pk=np.array([20*np.log10(abs(y[0]).max()) for y in S]);w+=abs(pk-np.median(pk))*.4
    o=sorted(np.argsort(w)[:n]);return [S[k][0] for k in o],[S[k][1] for k in o],sh[o].mean(0)
out={};M={}
for name,i in(('you_stone',545543),('guard_leather',546827),('guard_boots',272319)):
    ys,at,m=rank(i);M[name]=m;l=np.array([np.sqrt((y**2).mean()) for y in ys]);ref=np.median(l);ys=[y*(ref/a)**.5 for y,a in zip(ys,l)];top=max(abs(y).max() for y in ys)
    for k,y in enumerate(ys):sf.write(f'new/final/{name}{k}.wav',(y/top*.6).astype(np.float32),R,subtype='PCM_24')
    out[name]=dict(id=i,at=at)
def d(a,b):return round(float(np.sqrt(((a-b)**2).mean())),1)
print('you to leather',d(M['you_stone'],M['guard_leather']),'you to boots',d(M['you_stone'],M['guard_boots']),'leather to boots',d(M['guard_leather'],M['guard_boots']));json.dump(out,open('new/final/steps.json','w'),indent=1)
