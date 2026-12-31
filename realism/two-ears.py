"""How alike the two ears hear a click as its echo builds up: ours beside the same room recorded with ears in it.
     soundcheck/real/reverb.py ENGINE PAIRS.json OUT --push 0          (branch sound-report) makes ours, one file a spot in OUT/w
     python realism/two-ears.py PAIRS.json OUT [OUT ...]               only places whose name ends _ears or _people
   1 is the same in both ears, shifted by up to a thousandth of a second. Even two unrelated noises come to some .3 in the shortest windows, so compare, don't read off. Needs numpy and soundfile"""
import sys,os,json,numpy as np,soundfile as sf
W=[(-1,5),(5,10),(10,20),(20,40),(40,80),(80,150),(150,300)]
def band(x,f,sr):
    n=2*len(x);k=np.fft.rfftfreq(n,1/sr);g=np.exp(-(np.log2(np.maximum(k,1)/f)/.5)**4);return np.fft.irfft(np.fft.rfft(x,n)*g,n)[:len(x)]
def alike(path,f):
    x,sr=sf.read(path,always_2d=True);p=abs(x).max(1);k=int(np.argmax(p>.3*p.max()));m=sr/1000;y=[band(x[:,c],f,sr) for c in(0,1)];L=int(m);o=[]
    for a,b in W:
        u,v=[q[max(0,int(k+a*m)):int(k+b*m)] for q in y];n=np.sqrt((u*u).sum()*(v*v).sum())+1e-30;o.append(max(abs((u[max(0,l):len(u)+min(0,l)]*v[max(0,-l):len(v)-max(0,l)]).sum())/n for l in range(-L,L+1,2)))
    return o
if __name__=='__main__':
    pairs,outs=sys.argv[1],sys.argv[2:];print('thousandths of a second after the sound:',*(f'{a}-{b}' for a,b in W))
    for name,room in json.load(open(pairs)).items():
        if not name.endswith(('_ears','_people')):continue
        for f in(500,1000,2000,4000):
            print(f'{name[:24]:24} {f:5} Hz real',np.mean([alike(os.path.join(os.path.dirname(pairs),s['file']),f) for s in room['spots']],0).round(2),*('ours %s'%np.mean([alike(f'{o}/w/{name}~{i}.wav',f) for i in range(len(room['spots']))],0).round(2) for o in outs))
