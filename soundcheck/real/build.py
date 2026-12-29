"""Turns the downloaded sets (get.py) into one library: 48 kHz FLAC, one or two ears, starting 5 ms before the first sound, with what is
known about each in index.json. Loudness is kept within a set, so near and far can be compared.
  python3 soundcheck/real/build.py DOWNLOADS OUT"""
import sys,os,re,io,json,csv,glob,zipfile
from pathlib import Path
import numpy as np,soundfile as sf
from scipy.signal import resample_poly
from math import gcd
SR=48000;D=Path(sys.argv[1]);O=Path(sys.argv[2]);X=[];SETS=json.loads((Path(__file__).parent/'sets.json').read_text())
def to48(x,sr):
    sr=int(round(sr));return x if sr==SR else resample_poly(x,SR//gcd(SR,sr),sr//gcd(SR,sr),axis=0)
def onset(x):
    e=(x**2).sum(1);return int(np.argmax(e>.02*e.max()))
def tail(x):
    """Cut where the ring has sunk into the recording's own noise, so nobody scores hiss."""
    e=(x**2).sum(1);n=480;e=e[:len(e)//n*n].reshape(-1,n).mean(1)
    if len(e)<30:return len(x)
    k=np.convolve(e,np.ones(5)/5,'same');floor=np.median(k[-max(5,len(k)//12):]);p=int(k.argmax());under=np.flatnonzero(k[p:]<floor*1.6);return min(len(x),(p+int(under[0])+8 if len(under) else len(k))*n)
class Set:
    def __init__(s,id):s.id=id;s.rows=[]
    def add(s,name,x,sr,space,kind,**m):
        x=np.asarray(x,float);x=x[:,None] if x.ndim==1 else x;x=to48(x,sr)
        if not np.isfinite(x).all() or abs(x).max()<1e-9:return
        x=x-x.mean(0);i=onset(x);a=max(0,i-240);x=x[a:];x=x[:max(4800,tail(x))].copy();n=min(len(x)//4,2400);x[-n:]*=np.linspace(1,0,n)[:,None]
        s.rows.append((name,x,dict(set=s.id,space=space,kind=kind,ears=x.shape[1],arrives_ms=round(i/SR*1000,2),**{k:(round(float(v),3) if isinstance(v,(float,np.floating)) else v) for k,v in m.items() if v is not None})))
    def done(s):
        if not s.rows:print(s.id,'nothing');return
        g=.9/max(abs(x).max() for _,x,_ in s.rows);(O/s.id).mkdir(parents=True,exist_ok=True)
        for name,x,m in s.rows:
            f=f"{s.id}/{re.sub(r'[^A-Za-z0-9_.-]+','_',name)}.flac";sf.write(O/f,x*g,SR,subtype='PCM_24');X.append(dict(file=f,secs=round(len(x)/SR,2),**m))
        print(s.id,len(s.rows),'clips',len({m['space'] for *_,m in s.rows}),'spaces',flush=True)
def wav(b):return sf.read(io.BytesIO(b) if isinstance(b,bytes) else b,always_2d=True)
def dec(v):return float(v.replace(',','.'))
def sofa(f):
    import h5py;return h5py.File(f)
def openair():
    s=Set('openair');R=list(csv.DictReader(open(D/'openair.csv')));K=json.loads((Path(__file__).parent/'openair.json').read_text());root=Path((D/'openair.root').read_text().strip());n={}
    for r in R:
        f=next(iter(r.values()));p=f[4:].split('__')[0];k=K.get(p)
        if not k or n.get(p,0)>=k.get('max',14):continue
        n[p]=n.get(p,0)+1;x,sr=wav(root/f);x=x[:,:1] if x.shape[1]==4 else x;t=f.split('__')[-1][:-4]
        dist=next((d for q,d in (k.get('dist') or {}).items() if re.search(q,t)),None)
        s.add(p+'__'+t,x,sr,p,k['kind'],size=k.get('size'),volume=k.get('volume'),distance=dist,made=k.get('made'),note=k.get('note'))
    s.done()
def tyndaris():
    s=Set('tyndaris')
    for f in sorted(glob.glob(str(D/'a/S?_R*_*.wav'))):x,sr=wav(f);t=Path(f).stem;s.add(t,x[:,:1],sr,'tyndaris','outdoors: roman theatre',made='firecracker' if 'fire' in t else 'dodecahedron sweep',source=t[:2],seat=t[3:5])
    s.done()
def aachen():
    s=Set('aachen');d={(r['source'],r['receiver']):dec(r['distance_used_m']) for r in csv.DictReader(open(D/'a/source_receiver_distances.csv',encoding='utf-8-sig'),delimiter=';')}
    pos={r['id']:[dec(r[k]) for k in('x_m','y_m','z_m')] for r in csv.DictReader(open(D/'a/positions.csv',encoding='utf-8-sig'),delimiter=';')}
    z=zipfile.ZipFile(D/'a/impulse_responses.zip')
    for n in z.namelist():
        m=re.search(r'(S\d)-Do_R(\d+)\.wav',n)
        if m:x,sr=wav(z.read(n));s.add(f'{m[1]}_R{m[2]}',x[:,:1],sr,'aachen_chapel','church',volume=3050,distance=d.get((m[1],m[2])),source=pos.get(m[1]),ear=pos.get('R'+m[2]),made='dodecahedron sweep')
    s.done()
def ecirs():
    s=Set('ecirs');z=zipfile.ZipFile(D/'a/ECIRS_FullDatabase_ImpulseResponses.zip')
    import openpyxl;C={}
    for r in openpyxl.load_workbook(D/'a/ECIRS_IR_Configurations_Description.xlsx').active.iter_rows(values_only=True):
        r=[str(c).strip() for c in r if c is not None]
        if r and r[0].isdigit():C[int(r[0])]='; '.join(r[1:])
    for n in z.namelist():
        m=re.search(r'Conf(\d+)_(S\dE?R?[^/]*)\.wav$',n)
        if m and 'R' in m[2]:x,sr=wav(z.read(n));s.add(f'conf{m[1]}_{m[2]}',x[:,:1],sr,f'ecirs_classroom_{m[1]}','classroom',materials=C.get(int(m[1])),made='omni sweep')
    s.done()
def commons():
    s=Set('commons')
    for f,p,k in(('Divinity School','oxford_divinity_school','stone hall'),('Convocation House','oxford_convocation_house','panelled hall'),('Holywell Music Room','holywell_music_room','concert hall'),('Guildhall','york_guildhall','panelled hall'),('modern House of Commons','house_of_commons','panelled hall')):
        z=zipfile.ZipFile(D/'a'/(f+'.zip'))
        for n in z.namelist():
            # only the 'w-channel' folders are the rooms: the other files are music played through them
            if 'MACOSX' in n or 'channel' not in n.lower() or not n.lower().endswith('.wav'):continue
            x,sr=wav(z.read(n));m=re.search(r'[sS](\d)[-_][rR](\d+)',n);s.add(p+'_'+Path(n).stem,x[:,:1],sr,p,k,source=m and 'S'+m[1],seat=m and 'R'+m[2],made='sweep')
    s.done()
def ilmenau_turn():
    import scipy.io as sio;s=Set('ilmenau_turned');z=zipfile.ZipFile(D/'a/BRIR_simpleMATfiles_0-355azimuth_44100.zip')
    for n in z.namelist():
        A=sio.loadmat(io.BytesIO(z.read(n)))['A'];t=n[:-4]
        for az in(0,90,180,270):s.add(f'{t}_head{az}',A[:,:,az//5],44100,'ilmenau_conference','small meeting room',distance=2.5,facing=180 if 'rev' in t else 0,head=az,seat=t[:4],made='speaker (Genelec 1030A), dummy head KEMAR 45BA')
    z=zipfile.ZipFile(D/'a/OmnidirectionalRIRs_simpleMATfiles_48000.zip')
    for n in z.namelist():
        if n.endswith('.mat'):t=Path(n).stem;s.add(t,sio.loadmat(io.BytesIO(z.read(n)))['IRS_f'][:,0],48000,'ilmenau_conference','small meeting room',distance=2.5,facing=180 if 'rev' in t else 0,seat=t[:4],made='speaker (Genelec 1030A), omni microphone')
    s.done()
def flair():
    import scipy.io as sio;s=Set('flair');m=sio.loadmat(D/'a/data_FLAIR.mat');P=m['mic_positions'];S=m['spkr_positions'];B=m['boundary_points'];lo=np.percentile(B,1,axis=1);hi=np.percentile(B,99,axis=1)
    for j in(0,1):
        d=np.linalg.norm(P-S[:,[j]],axis=0)
        for i in np.argsort(d)[np.linspace(0,len(d)-1,12).astype(int)]:s.add(f'spk{j+1}_mic{i}',m['rirs'][:,i,j],float(m['fs'][0,0]),'flair_room','small room',distance=d[i],size=[round(float(v),2) for v in hi-lo],source=S[:,j].round(3).tolist(),ear=P[:,i].round(3).tolist(),made='speaker sweep, omni; walls laser-scanned')
    s.done()
def arni():
    s=Set('arni');P=(2.40,1.80,1.43);M={1:(7.16,2.00,1.35),2:(6.91,4.81,1.39),3:(4.45,3.80,1.44),4:(1.30,3.15,1.54),5:(3.81,1.45,1.54)} # from the drawing that comes with it
    for f in sorted(glob.glob(str(D/'e/arni/*.wav'))):
        c,k,m=map(int,re.match(r'c(\d+)_(\d+)_m(\d)',Path(f).name).groups());x,sr=wav(f);s.add(f'hard{c:02d}of55_set{k}_mic{m}',x[:,0],sr,'aalto_arni','small room',distance=float(np.linalg.norm(np.subtract(P,M[m]))),size=[8.91,6.3,3.6],source=list(P),ear=list(M[m]),made=f'all-round source, sweep, plain microphone; {c} of 55 wall panels turned hard, the rest soft; places read off a drawing')
    s.done()
def koln():
    s=Set('koln') # places from the floor plans, metres: x from the speakers towards the listener, y up the plan, height
    R=dict(Audiolab=('small room',dict(size=[6.53,3.78,3.0]),dict(LSL=(0,.79,1.4),LSC=(0,1.62,1.4),LSR=(0,2.45,1.4)),dict(P1=(3.23,1.8,1.4),P2=(3.28,1.16,1.4))),
        Classroom=('lecture room',dict(size=[17.9,8.3,3.0]),dict(LSL=(0,2.7,1.4),LSC=(0,0,1.4),LSR=(0,-2,1.4)),dict(P1=(4.43,0,1.4),P2=(12.55,-1.45,1.4))),
        Audimax=('auditorium',dict(volume=2560,high=9.81),dict(LSL=(0,-4.35,1.4),LSC=(0,0,1.4),LSR=(0,4.35,1.4)),dict(P1=(10.68,0,5.52),P2=(4.83,0,2.14))))
    for room,(kind,dims,S,P) in R.items():
        for spk in S:
            for p in P:
                a,b=np.array(S[spk],float),np.array(P[p],float);m=dict(distance=float(np.linalg.norm(a-b)),source=a.tolist(),ear=b.tolist(),**dims);at=f'cologne_{room.lower()}'
                x,sr=wav(D/f'e/koln/Omni_ir_earthworksM30_{room}_{spk}_{p}.wav');s.add(f'{room}_{spk}_{p}_mic',x[:,0]*.5,sr,at,kind,made='studio speaker, sweep, plain microphone',**m)
                with np.load(D/f'e/koln/{room}_{spk}_{p}.npz') as z:
                    for y,t in zip(z['x'],z['turn']):s.add(f'{room}_{spk}_{p}_head{int(t)%360:03d}',y.T,float(z['sr']),at,kind,turned_left=int(t)%360,made='studio speaker, sweep, Neumann KU100 dummy head, which at 0 faces straight at the line of speakers',**m)
    s.done()
def berlin():
    s=Set('berlin_auditorium')
    with sofa(D/'a/QU_KEMAR_Auditorium3.sofa') as h:
        E=h['EmitterPosition'][()][:,:,0];V=h['ListenerView'][()][:,0]
        for e in range(6):
            for az in(0,-60,60):i=int(np.argmin(abs(V-az)));s.add(f'spk{e+1}_head{az}',h['Data.IR'][i,:,e,:].T,float(h['Data.SamplingRate'][0]),'berlin_auditorium3','lecture hall',distance=float(np.linalg.norm(E[e][:2])),source=E[e].round(2).tolist(),head=az,made='speaker (Genelec 8250A), dummy head KEMAR 45BA')
    s.done()
def mrtd():
    s=Set('coupled_rooms')
    for f in sorted(glob.glob(str(D/'a/*_kemar_ls_*.sofa'))):
        p,l=re.match(r'(.+)_kemar_ls_(\d)',Path(f).name).groups()
        with sofa(f) as h:
            x=h['Data.IR'];P=h['ListenerPosition'][()]
            for i in range(0,len(P),3):s.add(f'{p}_ls{l}_{i:03d}',x[i].T,float(h['Data.SamplingRate'][0]),'erlangen_'+p,'corridors and rooms, round corners',ear=P[i].round(2).tolist(),speaker=int(l),order=i,made='speaker (Genelec 8030), dummy head KEMAR 45BB; the speaker often out of sight')
    s.done()
def huddersfield():
    s=Set('huddersfield');R=D/'b/2641166'
    for f in sorted(glob.glob(str(R/'**/*AmbiX*/*.wav'),recursive=True)):
        t=Path(f).stem;m=re.match(r'(C|LW|L)(\d)m',t);x,sr=wav(f);s.add(t+'_omni',x[:,:1],sr,'st_pauls_hall','concert hall',line={'C':'centre','L':'left','LW':'far left'}[m[1]],distance_along=float(m[2]),made='speakers, first-order microphone')
    for f in sorted(glob.glob(str(R/'**/*.sofa'),recursive=True)):
        with sofa(f) as h:x=h['Data.IR'];sr=float(np.ravel(h['Data.SamplingRate'])[0]);y=x[0] if x.ndim==3 else x[0,:,0];s.add(Path(f).stem+'_head0',y.T,sr,'st_pauls_hall','concert hall',distance_along=float(re.search(r'(\d)m',Path(f).stem)[1]),head=0,made='speakers, dummy head KU100')
    s.done()
def arvedi():
    s=Set('arvedi');R=D/'b/20098848/arvedi_auditorium_dataset';S={r['source']:[float(r[k]) for k in'xyz'] for r in csv.DictReader(open(R/'pos_sources.csv'),delimiter=';')};M={r['mic']:[float(r['C_'+k]) for k in'xyz'] for r in csv.DictReader(open(R/'pos_receivers.csv'),delimiter=';')}
    for f in sorted(glob.glob(str(R/'rirs/rir-S0-*.wav')))[::2]:
        m=Path(f).stem.split('-')[2];x,sr=wav(f);s.add('S0_'+m,x[:,:1],sr,'arvedi_auditorium','concert hall',distance=float(np.linalg.norm(np.array(M[m])-S['S0'])),source=S['S0'],ear=[round(v,2) for v in M[m]],made='omni speaker, one capsule of an 8-capsule ball')
    s.done()
def adream():
    s=Set('adream');f=glob.glob(str(D/'b/49357/**/*trajectory.sofa'),recursive=True)
    if f:
        with sofa(f[0]) as h:
            P=h['ListenerPosition'][()];E=h['EmitterPosition'][()];x=h['Data.IR']
            for i in range(x.shape[0]):
                for e in range(x.shape[2]):
                    q=np.ravel(E[e])[:3];s.add(f'walk{i:02d}_spk{e+1}',x[i,:,e].T,float(np.ravel(h['Data.SamplingRate'])[0]),'adream_flat','flat, open rooms',order=i,speaker=e+1,ear=P[min(i,len(P)-1)].round(2).tolist(),source=[round(float(v),2) for v in q],distance=float(np.linalg.norm(P[min(i,len(P)-1)][:2]-q[:2])),made='speaker, dummy head KEMAR 45BA; a walk through a flat')
    s.done()
def diffrir():
    s=Set('stanford')
    for d,k in(('hallwayRotation','hallway'),('complexRotation','odd-shaped room with pillars'),('hallwayTranslation','hallway')):
        R=D/'b/11195833'/d
        if not (R/'bin_RIRs.npy').exists():continue
        x=np.load(R/'bin_RIRs.npy');P=np.load(R/'bin_xyzs.npy')
        for i in range(len(P)):s.add(f'{d}_ears{i:02d}',x[i].reshape(2,-1).T,48000,'stanford_'+k.split()[0],k,ear=P[i].round(3).tolist(),speaker_moved=d,made='speaker, dummy head')
        if (R/'RIRs.npy').exists():
            x=np.load(R/'RIRs.npy',mmap_mode='r');P=np.load(R/'xyzs.npy')
            for i in range(0,len(P),3):s.add(f'{d}_mic{i:03d}',np.array(x[i]),48000,'stanford_'+k.split()[0],k,ear=P[i].round(3).tolist(),speaker_moved=d,made='speaker, omni microphone')
    s.done()
def inout():
    s=Set('in_and_out')
    for f in sorted(glob.glob(str(D/'b/24275634/*.sofa'))):
        t=Path(f).stem;y=float(re.search(r'_(-?[\d.]+)Y',t)[1])
        with sofa(f) as h:
            x=h['Data.IR'];sr=float(np.ravel(h['Data.SamplingRate'])[0])
            if x.ndim==4:
                for e in range(x.shape[2]):s.add(f'{t[:2]}_y{y}_spk{e+1}',x[0,-1,e],sr,'ilmenau_side_entrance','from a stone hallway to outdoors',along=y,speaker=e+1,made='speaker, omni microphone')
            else:
                for i in range(min(3,x.shape[0])):s.add(f'{t[:2]}_y{y}_{i+1}',x[i,-1],sr,'ilmenau_side_entrance','from a stone hallway to outdoors',along=y,speaker=i+1,made='speaker, omni microphone')
    s.done()
def maida():
    s=Set('maida_vale')
    for f in sorted(glob.glob(str(D/'b/10020866/**/KEMAR/*.wav'),recursive=True)):
        t=Path(f).stem;x,sr=wav(f);m=re.search(r'R_(.+)_S_(.+)_([NESW])$',t)
        if x.shape[1]==2 and m:s.add(t,x,sr,'maida_vale_mv5','music studio',ear=m[1],source=m[2],speaker_points=m[3],made='speaker turned to each side, dummy head KEMAR')
    s.done()
def ilmenau_rooms():
    s=Set('ilmenau_rooms');import scipy.io as si;K={'0':'classroom','1':'small room','2':'lecture hall'}
    for f in sorted(glob.glob(str(D/'b/6541444/measurements/*/*.mat'))):
        m=re.match(r'(.+?)_(\d+)_(\d)_(\d)',Path(f).stem);r=si.loadmat(f,squeeze_me=True,struct_as_record=False)['recordings']
        s.add(Path(f).stem,r.ir[:,6],r.fs,'ilmenau_'+m[1].replace('-','').lower(),K[m[3]],source=f'{m[2]} degrees to the side',seat=m[4],made='speaker sweep, one microphone of a small array')
    s.done()
# Things really happening, not measurements: what the microphone in each ear heard, and where everything was at every moment.
def scene(name,ears,sr,dry=None,path=None,**m):
    P=O/'scenes'/('kept-back' if m.pop('back') else 'tuning');P.mkdir(parents=True,exist_ok=True)
    for q,x in(('',ears),('-dry',dry)):
        if x is not None:x=to48(np.asarray(x,float),sr);sf.write(P/f'{name}{q}.flac',x/max(1,abs(x).max()/.95)*(1 if q else 1),SR,subtype='PCM_24')
    SC.append(dict(file=f"scenes/{P.name}/{name}.flac",dry=dry is not None,secs=round(len(ears)/sr,1),**m))
    if path is not None:(P/f'{name}.json').write_text(json.dumps(path))
SC=[]
def locata():
    def track(f,t0,cols):
        L=[r.split() for r in open(f)];H=L[0];A=np.array(L[1:],float);t=A[:,3]*3600+A[:,4]*60+A[:,5]-t0;return t,A[:,[H.index(c) for c in cols]]
    for d in sorted(glob.glob(str(D/'c/3630471/dev/task*/recording*/dummy'))):
        task,rec=re.findall(r'\d+',d.split('dev/')[1])[:2];x,sr=wav(d+'/audio_array_dummy.wav');ts=open(d+'/audio_array_timestamps_dummy.txt').readlines()[1].split();t0=float(ts[3])*3600+float(ts[4])*60+float(ts[5])
        t,e=track(d+'/position_array_dummy.txt',t0,['x','y','z','ref_vec_x','ref_vec_y']);T=np.arange(0,min(len(x)/sr,t[-1]),.05);at=lambda t,v:np.stack([np.interp(T,t,c) for c in v.T],1)
        # the engine's axes: x right, z towards you, heading 0 is -z and turns right
        turn=lambda vx,vy:np.unwrap(np.arctan2(vx,vy));E=at(t,e[:,:3]);h=np.interp(T,t,turn(e[:,3],e[:,4]));who=[]
        S=sorted(glob.glob(d+'/audio_source_talker*.wav'));dry=[]
        for f in S:
            k=re.search(r'(\d+)\.wav',f)[1];ts,q=track(d+f'/position_source_talker{k}.txt',t0,['x','y','z','ref_vec_x','ref_vec_y']);Q=at(ts,q[:,:3]);w=np.interp(T,ts,turn(q[:,3],q[:,4]));dry.append(wav(f)[0][:len(x),0])
            who.append([dict(x=round(a,3),z=round(-b,3),y=round(c,3),facing=round(v,3)) for (a,b,c),v in zip(Q,w)])
        what={'1':'one still talker','3':'one person talking while walking','4':'two people talking while walking','5':'you walk while a person walks and talks'}[task]
        if not dry:print('no dry sound',d);continue
        n=min(len(q) for q in dry);X2=np.stack([q[:n] for q in dry],1)
        scene(f'locata_task{task}_{rec}',x[:n,[0,2]],sr,X2,dict(step=.05,ears=[dict(x=round(a,3),z=round(-b,3),y=round(c,3),h=round(v,3)) for (a,b,c),v in zip(E,h)],talkers=who),set='locata',what=what,room='computer room, 7.1 x 9.8 x 3 m, ring about .55 s',made='hearing aids in the ears of a dummy head on a trolley or stand; a microphone at each mouth for the dry sound; everything tracked by cameras',back=int(rec)==max(int(re.search(r'recording(\d+)',q)[1]) for q in glob.glob(str(D/f'c/3630471/dev/task{task}/recording*'))))
    print('locata',len(SC),flush=True)
def facing():
    import py7zr,tempfile
    with tempfile.TemporaryDirectory() as t:
        py7zr.SevenZipFile(D/'a/AudioRecordings.7z').extractall(t);F={f.name:f for f in Path(t).rglob('*.wav')};n=0
        for r in csv.DictReader(open(D/'a/metadata.csv',encoding='utf-8-sig')):
            f=F.get(r['file_name'])
            if not f:continue
            x,sr=wav(f);n+=1;scene('facing_'+f.stem,x,sr,None,None,set='facing',what='one person speaking Spanish',talker=r['class'],side=float(r['DoA (deg)']),turned=float(r['angle_source']),distance=float(r['distance (m)']),made='microphones in a real person\'s ears',back=r['class'].endswith('3'))
    print('facing',n,flush=True)
def starss():
    """Every moment in STARSS23 when one footstep, door, clap or knock could be heard and nothing else that was labelled."""
    import hashlib,collections
    K={2:'clapping',6:'footsteps',7:'a door',12:'knocking'};n=0
    for f in sorted(glob.glob(str(D/'d/meta/**/*.csv'),recursive=True)):
        w=glob.glob(str(D/'d/23735039/foa_dev/*'/Path(Path(f).stem+'.wav')))
        if not w:continue
        A=np.loadtxt(f,delimiter=',',dtype=int,ndmin=2);by=collections.defaultdict(list);room=re.search(r'room(\d+)',f)[1];x=None
        for r in A:by[r[0]].append(r)
        t=0;end=A[:,0].max()+1
        while t<end:
            q=by.get(t,[])
            if len(q)!=1 or q[0][1] not in K:t+=1;continue
            c,src=q[0][1:3];u=t
            while len(by.get(u,[]))==1 and by[u][0][1]==c and by[u][0][2]==src:u+=1
            if u-t>=(8 if c==6 else 3):
                if x is None:x,sr=wav(w[0])
                tail=0
                while tail<8 and not by.get(u+tail):tail+=1     # let it ring on while nothing else starts
                a=max(0,int((t*.1-.1)*sr));y=x[a:int((u+tail)*.1*sr)];P=[]
                if len(y)<sr//5:t=u;continue
                for i in range(t,u):az,el,d=np.radians(by[i][0][3]),np.radians(by[i][0][4]),by[i][0][5]/100;P.append(dict(x=round(-d*np.sin(az)*np.cos(el),2),z=round(-d*np.cos(az)*np.cos(el),2),y=round(d*np.sin(el),2),distance=round(d,2)))
                scene(f'starss_{Path(f).stem}_{t}',np.stack([y[:,0]+y[:,1],y[:,0]-y[:,1]],1)*.5,sr,None,dict(step=.1,begins=round(min(.1,t*.1),2),ears=dict(x=0,z=0,y=0,h=0),source=P),set='starss',what=K[c],space='starss_room'+room,made='two opposite cardioids, left and right, from a sphere of 32 microphones; heights are from the microphone, 24 kHz original',back=int(hashlib.sha1(('starss_room'+room).encode()).hexdigest(),16)%3==0);n+=1
            t=u
    print('starss',n,flush=True)
def finish():
    # About a third of the spaces is kept back, chosen by a fixed rule, never by how the engine does on them. Once chosen a space never moves.
    import hashlib
    def scenes():
        for u in('tuning','kept-back'):
            if (O/'scenes'/u).exists():(O/'scenes'/u/'index.json').write_text(json.dumps([r for r in SC if f'/{u}/' in r['file']],indent=0))
    if not X:return scenes()
    F=Path(__file__).parent/'halves.json';H=json.loads(F.read_text())
    for r in X:H.setdefault(r['space'],'kept-back' if int(hashlib.sha1(r['space'].encode()).hexdigest(),16)%3==0 else 'tuning')
    back={k for k,v in H.items() if v=='kept-back'}
    for r in X:
        r['use']='kept back' if r['space'] in back else 'tuning'
        if r['set']=='doorways':r['use']='tuning'      # the engine has been tuned on all of these walks
        if r['set']=='in_and_out' or r['space']=='erlangen_workshops':r['use']='kept back'
        elif r['set']=='coupled_rooms':r['use']='tuning'
        if r['set']=='ecirs':r['use']='kept back' if int(r['space'].split('_')[-1])%3==0 else 'tuning'
        a=O/r['file'];r['file']=('kept-back/' if r['use']=='kept back' else 'tuning/')+r['file'];b=O/r['file'];b.parent.mkdir(parents=True,exist_ok=True);a.rename(b)
    for d in O.iterdir():
        if d.is_dir() and d.name not in('tuning','kept-back','scenes') and not any(d.iterdir()):d.rmdir()
    for u,n in(('tuning','tuning'),('kept back','kept-back')):(O/n).mkdir(exist_ok=True),(O/n/'index.json').write_text(json.dumps([r for r in X if r['use']==u],indent=0))
    for r in X:H[r['space']]='kept-back' if r['use']=='kept back' else 'tuning'
    F.write_text(json.dumps(H,indent=1,sort_keys=True))
    scenes();print(len(X),'clips',len({r['space'] for r in X}),'spaces;',sum(r['use']=='kept back' for r in X),'kept back')
if __name__=='__main__':
    only=sys.argv[3:]
    for f in(openair,tyndaris,aachen,ecirs,commons,ilmenau_turn,flair,arni,koln,berlin,mrtd,huddersfield,arvedi,adream,diffrir,inout,maida,ilmenau_rooms,locata,facing,starss):
        if only and f.__name__ not in only:continue
        try:f()
        except Exception as e:print('ERR',f.__name__,repr(e)[:300],flush=True)
    finish()
