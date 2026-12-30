"""How close is the engine to real rooms?   python realism/score.py [ENGINE_ROOT] [--out DIR] [--quick]
Puts one click through a model of each measured room at push 0 (as in life) and compares what comes out with the recording.
Every difference is counted in steps a listener could just notice, so 1 is the edge of hearing and 0 is perfect. Lower is better.
Then the rooms as the games use them (push 1) are held against what real rooms of the same length do."""
import os;os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import sys,re,json,subprocess,multiprocessing,numpy as np,soundfile as sf
from concurrent.futures import ProcessPoolExecutor,ThreadPoolExecutor
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
from measure import look,band,repeat,smear,B
# one step: 10% of a decay, 1.5 dB of direct against reverberant, .1 of agreement between the ears, .1 of echo thickness, 1 dB of clarity
STEP=dict(decay=.1,direct=1.5,ears=.1,thick=.1,clear=1.);USE=slice(1,8)  # 125 Hz to 8 kHz: the loudspeakers and microphones used are not to be trusted outside that
AIR=[.00012,.00042,.0012,.0023,.0041,.0095,.0306,.11,.367]                  # decibels a metre taken by air, 63 Hz to 16 kHz
CAP=8                                                                      # nothing counts for more than this, so one bad number cannot hide the rest
def steps(m,r):
    o={};a=np.array(m['T'],float)[USE];b=np.array(r['T'],float)[USE];o['decay']=np.abs(np.log(a/b))/np.log(1+STEP['decay'])
    a=np.array(m['drr'])[USE];b=np.array(r['drr'])[USE];o['direct']=np.abs(a-b)/STEP['direct']
    if m.get('iacc') and r.get('iacc'):o['ears']=np.abs(np.array(m['iacc'])-np.array(r['iacc']))[USE]/STEP['ears']
    o['thick']=np.abs(np.array(m['dens'])-np.array(r['dens']))[1:]/STEP['thick'];o['clear']=np.array([abs(m['C50']-r['C50'])/STEP['clear']])
    return {k:float(np.nanmean(np.minimum(v,CAP))) for k,v in o.items()}
def heads(d,k):
    # the simulation always has a head; most recordings were made with a plain microphone
    x,sr=sf.read(os.path.join(d,k+'.wav'));i=int(np.argmax((x**2).sum(1)));p=np.zeros(sr);p[sr//2]=1;o=[]
    for f in B:o.append(10*np.log10((band(np.pad(x[:sr//2],((sr//4,0),(0,0))),f,sr)**2).sum()/(band(p,f,sr)**2).sum()))
    return [v-np.mean(o[1:4]) for v in o]
N=max(1,min(4,os.cpu_count() or 1))                                        # parts worked on at once
def click(places,root,f,d):
    """Clicks through every place, shared out between a few browsers."""
    keys=list(places)
    def part(i):
        q=f'{f}.{i}';json.dump({k:places[k] for k in keys[i::N]},open(q,'w'));subprocess.run(['node',os.path.join(H,'ir.cjs'),q,d],check=True,env={**os.environ,'ROOT':root},stdout=subprocess.DEVNULL);os.remove(q)
    os.makedirs(d,exist_ok=True)
    with ThreadPoolExecutor(N) as t:list(t.map(part,range(min(N,len(keys)))))
def seen(a):d,k,h=a;return look(*sf.read(os.path.join(d,k+'.wav')),h)
def apart(a):return heads(*a)
def pool():return ProcessPoolExecutor(N,mp_context=multiprocessing.get_context('fork'))
def run(places,root,out,name,ref=None):
    f=os.path.join(out,name+'.json');d=os.path.join(out,name);click(places,root,f,d);head={}
    with pool() as t:
        if ref:
            plain={k:dict(v,part='straight',secs=1) for k,v in places.items() if not ref[v['ref']].get('iacc')};e=d+'-straight';click(plain,root,f,e);head=dict(zip(plain,t.map(apart,[(e,k) for k in plain])))
        json.dump(head,open(os.path.join(out,name+'-head.json'),'w'));return dict(zip(places,t.map(seen,[(d,k,head.get(k)) for k in places])))
def main():
    a=sys.argv[1:];out='/tmp/realism';quick='--quick' in a;a=[x for x in a if x!='--quick']
    if '--out' in a:i=a.index('--out');out=a[i+1];del a[i:i+2]
    root=os.path.abspath(a[0]) if a else os.path.dirname(H);os.makedirs(out,exist_ok=True)
    R=json.load(open(H+'/measured.json'));S=json.load(open(H+'/rooms.json'))
    # one particular room is held against the typical one of its size, not against a guess at its quirks. Whether the quirks are lifelike is for tell.py to say
    for v in S.values():
        for q in v['world']['rooms'].values():q['uneven']=0
    got=run(S,root,out,'rooms',R);all_=[]
    print(f"{'':34s}"+''.join(f'{k:>8s}' for k in STEP))
    for k,v in S.items():
        o=steps(got[k],R[v['ref']])
        if v['size']=='guessed':o.pop('direct');o.pop('clear')  # how loud a room is depends on its size, and nobody has published this one's
        all_.append(o);print(f'{k:34s}'+''.join(f'{o[j]:8.1f}' if j in o else '       -' for j in STEP))
    mean={j:float(np.mean([o[j] for o in all_ if j in o])) for j in STEP}
    # treble against middle, as rooms of every length really are
    P={k:dict(v,push=0,barriers=0) for k,v in json.load(open(H+'/game-rooms.json')).items()};game=run(P,root,out,'games');ring=run({k:dict(v,part='wet') for k,v in P.items()},root,out,'games-ring');X=[(r['T'][4],r['T'][6],r['T'][7],r['T'][8],r['T'][1],r['T'][2]) for r in R.values() if None not in r['T']];X=np.array(X);print();g=[];thin=[];over=[]
    # 1/T = a/T(1 kHz) + b, through these rooms and 18 more places, by the share each is off, so that a nine second dome counts as much as an office
    from scipy.optimize import least_squares
    more=[v for v in json.load(open(H+'/places.json'))['places'].values() if v[1]];fit=[]
    for i,j in((1,3),(2,4),(3,5)):
        A=np.array([(x[0],x[i]) for x in X]+[(v[1],v[j]) for v in more if v[j]]);fit.append(least_squares(lambda q:np.log(A[:,1]*(q[0]/A[:,0]+q[1])),[1,.5],loss='soft_l1',f_scale=.3,bounds=([0,0],[3,5])).x)
    print(f"{'the games, as in life':34s}{'1 kHz':>8s}{'4 kHz':>8s}{'real':>8s}{'8 kHz':>8s}{'real':>8s}{'16 kHz':>8s}{'real':>8s}")
    for k,r in ring.items():  # the ring alone: once the straight sound was as bright as in life, 16 kHz timed that and not the ring (2.44)
        want=[1/np.polyval(q,1/r['T'][4]) for q in fit];e=[abs(np.log(r['T'][6+i]/want[i]))/np.log(1.1) for i in range(3)];g.append(np.nanmean(np.minimum(e,CAP)))
        for i in(1,2,3):  # bass that dies before the middle, which no real room does by more than a little
            thin.append(min(CAP,max(0,np.log(.85*r['T'][4]/r['T'][i])/np.log(1.1))) if r['T'][i]>0 else 0)
        for i in(5,6,7,8):  # and nothing outlasts the air
            over.append(min(CAP,max(0,np.log(r['T'][i]/(60/343/AIR[i]))/np.log(1.1))))
        print(f"{k:34s}{r['T'][4]:8.2f}"+''.join(f"{r['T'][6+i]:8.2f}{want[i]:8.2f}" for i in range(3)))
    # an even repeat, which nobody hears as a room, and echoes that jump about as you walk
    M=json.load(open(H+'/moving.json'));f=os.path.join(out,'moving.json');json.dump(M,open(f,'w'));d=os.path.join(out,'moving');subprocess.run(['node',os.path.join(H,'ir.cjs'),f,d],check=True,env={**os.environ,'ROOT':root},stdout=subprocess.DEVNULL)
    E={k:repeat(*sf.read(os.path.join(out,'games',k+'.wav'))) for k in P};E['tank']=repeat(*sf.read(d+'/tank.wav'),a=.2,b=1.4);jump=smear(*sf.read(d+'/walk.wav'))
    print('\nrepeats (real rooms .05 to .17): '+'  '.join(f'{k} {v:.2f}'+(f' every {t:.0f} ms' if v>.17 else '') for k,(v,t) in E.items())+f'\nwalking past a steady note: {jump:.0f} dB of something else')
    mean['treble']=float(np.mean(g));mean['thin']=float(np.mean(thin));mean['air']=float(np.mean(over));mean['repeat']=float(np.mean([min(CAP,max(0,v-.17)/.05) for v,_ in E.values()]));mean['walk']=min(CAP,max(0,jump+36)/3)
    # the way sound gets about: round corners (against exact answers) and through doorways (against measured walks), 1 and 1.5 dB a step, and jumps of over 4 dB as you walk, one a minute being a step. And how long outdoor places ring
    if quick:print('without corners, doorways and jumps')
    else:
        say=lambda *c:subprocess.run(c,capture_output=True,text=True).stdout
        mean['corner']=float(re.search(r'typical miss, dB ([\d.]+)',say(sys.executable,H+'/corners.py',root+'/pb3d/world.js'))[1])
        mean['door']=float(np.mean([float(x) for x in re.findall(r'overall ([\d.]+)',say(sys.executable,H+'/doors.py',root,'--out',out))]))/1.5
        mean['outdoors']=float(re.search(r'outdoors ([\d.]+)',say(sys.executable,H+'/outdoors.py',root,'--out',out))[1])
        mean['jump']=min(CAP,float(re.search(r'4 dB ([\d.]+)',say('node',H+'/../tests/jumps.cjs',root))[1])*1.5)
    total=float(np.mean(list(mean.values())))
    print('\nsteps away from real: '+'  '.join(f'{k} {v:.2f}' for k,v in mean.items())+f'\nSCORE {total:.2f}   (0 is real, lower is better)')
    json.dump(dict(mean,score=total),open(out+'/score.json','w'))
if __name__=='__main__':main()
