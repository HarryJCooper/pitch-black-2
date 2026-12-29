"""Two things score.py can't judge, against real recordings: a talker turned away, and a door between two rooms.
    python realism/unscored.py RECORDINGS [ENGINE_ROOT]
RECORDINGS holds the zips named in unscored-files.json (450 MB, both licences allow commercial use). Takes about a minute.
Every figure is a difference between two recordings from the same set, so unknown microphone and speaker levels cancel."""
import sys,os,io,json,glob,zipfile,tempfile,re
import numpy as np,scipy.io,soundfile as sf
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
from measure import band,look
from score import click
DATA=sys.argv[1];ROOT=os.path.abspath(sys.argv[2] if len(sys.argv)>2 else os.path.join(H,'..'));OUT=tempfile.mkdtemp()
F=(250,500,1000,2000,4000);E=lambda x,sr:np.array([10*np.log10((band(x,f,sr)**2).sum()) for f in F]);say=lambda a:' '.join(f'{v:6.1f}' for v in a)
def zipped(name):
    f=glob.glob(os.path.join(DATA,name));return zipfile.ZipFile(f[0]) if f else None
fill=lambda t:[round(float(v if np.isfinite(v) else np.nanmedian(t)),2) for v in t]
def late(x,sr,n):
    # the first 4 ms against everything after: how much stronger the voice is than its room
    c=n+int(.004*sr);return np.array([10*np.log10((y[:c]**2).sum()/(y[c:]**2).sum()) for y in(band(x,f,sr) for f in F)])

# --- a talker turned away. Schneiderwind and others, DAGA 2019, zenodo 2593714, CC BY 4.0: five places in a 10.3 x 5.8 x 3.1 m meeting room,
#     a Genelec 1030A facing a dummy head at 2.5 m, then turned right round (its front is then at 2.8 m). Places are read off the authors' plan.
def turned():
    z=zipped('BRIR_simpleMATfiles*.zip')
    if not z:return print('no recordings of a turned talker here')
    X,Z,p=10.3,5.8,np.pi
    at={1:((1.07,4.5,p/2),(3.57,4.5,-p/2),(3.87,4.5,p/2)),2:((3.92,4.13,0),(3.92,1.63,p),(3.92,1.33,0)),3:((4.56,1.5,p),(4.56,4.0,0),(4.56,4.3,p)),
        4:((4.2,1.42,p/2),(6.7,1.42,-p/2),(7.0,1.42,p/2)),5:((9.84,2.54,None),(7.74,3.9,None),(7.49,4.06,None))}
    e,a,b=at[5];h=np.arctan2(a[0]-e[0],e[1]-a[1]);at[5]=((*e[:2],h),(*a[:2],h+p),(*b[:2],h))
    R={}
    for n in z.namelist():
        m=re.match(r'Pos(\d)(_LSrev)?\.mat$',os.path.basename(n))
        if m:R[int(m[1]),bool(m[2])]=ahead(scipy.io.loadmat(io.BytesIO(z.read(n))))
    lasts=fill(np.nanmedian([look(R[i,False],44100)['T'] for i in at],0).astype(float))
    world={'rooms':{'r':{'x':[0,X],'z':[0,Z],'high':3.1,'wall':'plaster','floor':'carpet','lasts':lasts}},'props':[{'x':[1.66,7.66],'z':[1.4,3.2],'high':.72,'mat':'wood'}]}
    P={f'{i}{"ab"[s]}{part}':{'world':world,'ear':dict(zip('xzh',at[i][0])),'from':{'x':at[i][1+s][0],'z':at[i][1+s][1],'y':1.555,'facing':at[i][1+s][2]},'push':0,'secs':2,'part':part} for i in at for s in(0,1) for part in('all','late')}
    d=os.path.join(OUT,'turned');click(P,ROOT,os.path.join(OUT,'t.json'),d);W=lambda k:sf.read(os.path.join(d,k+'.wav'))[0]
    onset=lambda x:int(np.argmax((x**2).sum(1)))
    real=np.array([[late(R[i,False],44100,onset(R[i,False])),E(R[i,True],44100)-E(R[i,False],44100)] for i in at])
    ours=np.array([[late(W(f'{i}aall'),48000,onset(W(f'{i}aall'))),E(W(f'{i}ball'),48000)-E(W(f'{i}aall'),48000)] for i in at])
    tail=np.array([E(W(f'{i}blate'),48000)-E(W(f'{i}alate'),48000) for i in at])
    print('A TALKER TURNED AWAY, dB at',F,'- mean of five places')
    for j,w in enumerate(('facing you, voice over room','turned away minus facing')):print(f'  {w:30s} real {say(real[:,j].mean(0))}   ours {say(ours[:,j].mean(0))}   typical miss {say(np.abs(ours-real)[:,j].mean(0))}')
    # what a talker sends all round, next to what they send you when they face you: world.js's own mouth, averaged over every direction
    t=np.linspace(0,np.pi,2001);talk=re.search(r'TALK=(\[\[.*?\]\])',open(os.path.join(ROOT,'pb3d/world.js')).read())[1];talk=json.loads(re.sub(r'(?<![\d])\.','0.',talk))
    di=[-10*np.log10((10**(-np.interp(t,np.arange(5)*np.pi/4,a)/10)*np.sin(t)).sum()*(t[1]-t[0])/2) for a in talk];di=np.interp(np.log2(F),np.log2([250,1000,4000]),di)
    def less(i,s):
        x,l=W(f'{i}{s}all'),W(f'{i}{s}late');return [band(x,f,48000)+(10**(-g/20)-1)*band(l,f,48000) for f,g in zip(F,di)]
    L=lambda y:10*np.log10((y**2).sum());what=[]
    for i in at:
        x,y=less(i,'a'),less(i,'b');c=onset(W(f'{i}aall'))+192;what.append([[10*np.log10((u[:c]**2).sum()/(u[c:]**2).sum()) for u in x],[L(v)-L(u) for u,v in zip(x,y)]])
    what=np.array(what);print(f'  if the long reverberation were lower by what a mouth does not send round the room, {say(di)} dB:')
    for j,w in enumerate(('facing you, voice over room','turned away minus facing')):print(f'  {w:30s} {"":40s}   ours {say(what[:,j].mean(0))}   typical miss {say(np.abs(what-real)[:,j].mean(0))}')
    print(f'  long reverberation alone, turned minus facing                              ours {say(tail.mean(0))}')
def ahead(m):
    # the largest array is the impulse responses for every heading of the head. Heading 0 looks at the speaker
    a=max((v for v in m.values() if isinstance(v,np.ndarray)),key=lambda v:v.size);n,t,c=AX=(None,None,None) if a.ndim!=3 else (a.shape.index(72),int(np.argmax(a.shape)),a.shape.index(2))
    return np.moveaxis(a.astype(float),(n,t,c),(0,1,2))[0]

# --- a door 4 and 30 degrees open. BRAS CR1, doi 10.14279/depositonce-6726.3, CC BY-SA 4.0: a laboratory (104 m3) beside a reverberation chamber (122 m3), heavy steel door.
#     Positions are from the set's own files. The walls are scaled off its plan to fit the published volumes, so they are right to about a tenth. It was never recorded shut.
def door():
    z=zipped('*CR1.zip')
    if not z:return print('no recordings of the two rooms here')
    R={}
    for n in z.namelist():
        m=re.search(r'DoorAngle([13])_LS([12])_MP([34])_Dodecahedron\.wav$',n)
        if m:R[tuple(map(int,m.groups()))]=sf.read(io.BytesIO(z.read(n)))
    T=lambda l:fill(np.nanmean([look(*R[1,l,m])['T'] for m in(3,4)],0).astype(float))
    src={1:(1.5,2.225),2:(-1.77,2.28)};ear={3:(-1.205,-.68),4:(-4.35,-.695)}
    rooms={'lab':{'x':[-6.11,0],'z':[-2.74,3.54],'high':2.7,'wall':'plaster','lasts':T(2)},'chamber':{'x':[.56,5.95],'z':[-2.09,6],'high':2.79,'wall':'tile','lasts':T(1)}}
    P={f'{a}{l}{m}':{'world':{'rooms':rooms,'doors':[{'id':'d','kind':'door','a':'lab','b':'chamber','z':.725,'w':1.45,'high':2.1,'mat':'metal','open':g/90,'swing':'chamber','hinge':0}]},
        'from':{'x':src[l][0],'z':src[l][1],'y':1},'ear':{'x':ear[m][0],'z':ear[m][1],'h':np.pi/2},'push':0,'secs':5} for a,g in((1,4.1),(3,30.4)) for l in(1,2) for m in(3,4)}
    d=os.path.join(OUT,'door');click(P,ROOT,os.path.join(OUT,'d.json'),d);r={k:E(*v) for k,v in R.items()};o={k:E(*sf.read(os.path.join(d,'%d%d%d.wav'%k))) for k in R}
    print('A DOOR BETWEEN TWO ROOMS, dB at',F,'- sound from next door against the same sound in your own room')
    for a,g in((1,'4 degrees open'),(3,'30 degrees open')):
        for m,w in((3,'near the door'),(4,'far from it')):print(f'  {g+", "+w:30s} real {say(r[a,1,m]-r[a,2,m])}   ours {say(o[a,1,m]-o[a,2,m])}   off by {say(o[a,1,m]-o[a,2,m]-r[a,1,m]+r[a,2,m])}')
if __name__=='__main__':turned();door()
