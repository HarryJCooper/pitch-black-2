"""How much quieter is a voice from the side and from behind? Seven studies beside the engine's `TALK` (pb3d/world.js), decibels less than straight ahead, level with the mouth.
     python realism/talkers.py DIR
   DIR holds what Zenodo 7834210 (Poerschmann 2023, CC BY 4.0) unpacks to: Database_Directivity_Patterns.xlsx, older studies in one workbook, and DirectivitySentence_*_upsampled.sofa,
   13 people saying a sentence among microphones a metre off. The seventh is table B.3 of Acta Acustica 2026, aacus260033, in third octaves at 250 Hz, 1 and 4 kHz. Needs numpy, h5py, openpyxl"""
import sys,os,glob,re,numpy as np
O=[125,250,500,1000,2000,4000,8000,16000];AZ=[0,45,90,135,180]
ACTA=np.full((5,8),np.nan);ACTA[:,[1,3,5]]=np.array([[0,0,1.6,3.5,5],[0,.2,0,6.2,6.2],[0,2.1,5.8,13.2,15.4]]).T
OURS=np.full((5,8),np.nan)
def num(v):
    try:return float(v)
    except(TypeError,ValueError):return None
def table(rows,head):
    q=rows[head-1];c=next(i for i,v in enumerate(q) if num(v) is not None);e=c
    while e<len(q) and num(q[e]) is not None:e+=1
    f=np.array([num(v) for v in q[c:e]]);o={}
    for r in rows[head:]:
        a,up=num(r[c-2]),num(r[c-1])
        if up==0 and a in AZ and a not in o:o[a]=np.array([num(v) if num(v) is not None else np.nan for v in r[c:e]])
    def octave(d,b):k=(f>b/2**.5)&(f<b*2**.5);return -10*np.log10(np.mean(10**(-d[k]/10))) if k.any() else np.nan
    return np.array([[octave(o[0]-o[a],b) for b in O] for a in AZ])
def people(files):
    import h5py
    w=None;out=[];whole=[]
    for p in files:
        h=h5py.File(p,'r');f=h['N'][()].ravel();S=h['Data.Real'][0]**2+h['Data.Imag'][0]**2;P=np.radians(h['ReceiverPosition'][:,:2,0]);D=np.c_[np.cos(P[:,1])*np.cos(P[:,0]),np.cos(P[:,1])*np.sin(P[:,0]),np.sin(P[:,1])]
        # the ring of microphones is about the middle of the head and the mouth is 9 cm in front of it: as from the mouth, far off
        A=np.array([S[:,(f>b/2**.5)&(f<=b*2**.5)].mean(1) for b in O]).T*((D-[.088,0,0])**2).sum(1)[:,None]
        if w is None:
            n=20000;i=np.arange(n)+.5;t=np.arccos(1-2*i/n);a=np.pi*(1+5**.5)*i;U=np.c_[np.cos(a)*np.sin(t),np.sin(a)*np.sin(t),np.cos(t)]
            w=np.bincount(np.concatenate([(U[j:j+2000]@D.T).argmax(1) for j in range(0,n,2000)]),minlength=len(D))/n
        def at(a):k=np.exp((D@[np.cos(a),np.sin(a),0]-1)/(1-np.cos(np.radians(8))))*w;return (k[:,None]*A).sum(0)/k.sum()
        out.append([10*np.log10(at(0)/((at(np.radians(a))+at(-np.radians(a)))/2)) for a in AZ]);whole.append(10*np.log10((w[:,None]*A).sum(0)/at(0)))
    return np.mean(out,0),np.mean(whole,0)
if __name__=='__main__':
    import openpyxl
    d=sys.argv[1];b=openpyxl.load_workbook(glob.glob(d+'/**/Database_Directivity_Patterns.xlsx',recursive=True)[0],data_only=True,read_only=True);S={'Acta Acustica 2026':ACTA}
    for n,h in(('ChuWarnock2002',23),('MarshallMeyer1985',15),('MorenoPfretzschner1978',15),('KoconMonson2018',16),('BozzoliFarina2003',15)):S[n]=table([list(r) for r in b[n].iter_rows(values_only=True)],h)
    S['Poerschmann, 13 people'],whole=people(sorted(glob.glob(d+'/**/DirectivitySentence_*_upsampled.sofa',recursive=True)))
    m=re.search(r'TALK=(\[\[.*?\]\])',open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','pb3d','world.js')).read());import json;OURS[:,[1,3,5]]=np.array(json.loads(re.sub(r'(?<![0-9])\.','0.',m[1]))).T
    say=lambda n,v:print(f'  {n:26}'+' '.join('     .' if np.isnan(x) else f'{x:6.1f}' for x in v))
    say('Hz',O);say('13 people, all round',whole)
    for i,a in enumerate(AZ[1:],1):
        print(a,'degrees')
        for n in S:say(n,S[n][i])
        with np.errstate(all='ignore'):say('MIDDLE',np.nanmedian([S[n][i] for n in S],0))
        say('ours',OURS[i])
