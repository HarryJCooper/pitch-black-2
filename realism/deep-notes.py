"""Is the bass loud and faint at the right spots of a room? Third octaves from 50 to 125 Hz at each spot, less the room's mean, ours beside the same spots of the real room.
     soundcheck/real/reverb.py ENGINE PAIRS.json OUT --push 0          (branch sound-report) makes ours, one file a spot in OUT/w
     python realism/deep-notes.py PAIRS.json OUT [OUT ...]
   miss is the typical distance in dB (what a room with the same bass everywhere would get stands first), alike goes from -1 to 1. Needs numpy and soundfile"""
import sys,os,json,numpy as np,soundfile as sf
B=[50,63,80,100,125]
def bass(path):
    x,sr=sf.read(path,always_2d=True);x=x[:,0];p=abs(x);k=int(np.argmax(p>.3*p.max()));y=x[max(0,k-sr//200):k+int(.354*sr)];S=abs(np.fft.rfft(y,1<<16))**2;f=np.fft.rfftfreq(1<<16,1/sr);return[10*np.log10(S[(f>b*.89)&(f<b*1.122)].mean()+1e-30) for b in B]
if __name__=='__main__':
    pairs,outs=sys.argv[1],sys.argv[2:];mid=lambda a:np.array(a)-np.mean(a,0)
    for name,room in json.load(open(pairs)).items():
        n=len(room['spots'])
        if n<5 or name.endswith(('_ears','_people')):continue
        q=mid([bass(os.path.join(os.path.dirname(pairs),s['file'])) for s in room['spots']]);say=[]
        for o in outs:u=mid([bass(f'{o}/w/{name}~{i}.wav') for i in range(n)]);say.append(f'{np.sqrt(((u-q)**2).mean()):.2f} dB, alike {(u*q).sum()/np.sqrt((u*u).sum()*(q*q).sum()):+.2f}')
        print(f'{name[:24]:24} {n:3} spots, {np.prod(room["size"]):5.0f} m3   same everywhere {np.sqrt((q*q).mean()):.2f}   ours',' | '.join(say))
