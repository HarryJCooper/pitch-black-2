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
def doors():
    s=Set('doorways')
    for f in sorted(glob.glob(str(D/'b/7848561/*.npz'))):
        z=np.load(f);t=Path(f).stem;m=re.match(r'(.+?)_src(.+?)_(noLOS|LOS)',t)
        for i in range(0,len(z['mean']),5):s.add(f'{t}_{i:03d}',z['mean'][i],float(z['sr']),'aalto_'+m[1],'through a doorway',walked=round(-2.5+.05*i,2),source_in=m[2],in_sight=m[3]=='LOS',made='speaker (Genelec 8331A), average of the 32 capsules of a ball microphone, so highs above 4 kHz are low')
        for i in range(0,len(z['cap']),20):s.add(f'{t}_{i:03d}_onecapsule',z['cap'][i],float(z['sr']),'aalto_'+m[1],'through a doorway',walked=round(-2.5+.05*i,2),source_in=m[2],in_sight=m[3]=='LOS',made='speaker (Genelec 8331A), one capsule of a ball microphone')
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
def finish():
    # A third of the spaces is kept back, chosen by a fixed rule, never by how the engine does on them.
    import hashlib
    kinds={}
    for r in X:kinds.setdefault(r['kind'].split(':')[0],set()).add(r['space'])
    back=set()
    for k,v in kinds.items():
        v=sorted(v,key=lambda n:hashlib.sha1(n.encode()).hexdigest());back|=set(v[:round(len(v)/3)])
    for r in X:
        r['use']='kept back' if r['space'] in back else 'tuning'
        if r['set']=='doorways':r['use']='tuning'      # the engine has been tuned on all of these walks
        if r['set']=='in_and_out' or r['space']=='erlangen_workshops':r['use']='kept back'
        elif r['set']=='coupled_rooms':r['use']='tuning'
        if r['set']=='ecirs':r['use']='kept back' if int(r['space'].split('_')[-1])%3==0 else 'tuning'
        a=O/r['file'];r['file']=('kept-back/' if r['use']=='kept back' else 'tuning/')+r['file'];b=O/r['file'];b.parent.mkdir(parents=True,exist_ok=True);a.rename(b)
    for d in O.iterdir():
        if d.is_dir() and d.name not in('tuning','kept-back') and not any(d.iterdir()):d.rmdir()
    for u,n in(('tuning','tuning'),('kept back','kept-back')):(O/n/'index.json').write_text(json.dumps([r for r in X if r['use']==u],indent=0))
    print(len(X),'clips',len({r['space'] for r in X}),'spaces;',sum(r['use']=='kept back' for r in X),'kept back')
if __name__=='__main__':
    only=sys.argv[3:]
    for f in(openair,tyndaris,aachen,ecirs,commons,ilmenau_turn,flair,berlin,mrtd,huddersfield,arvedi,adream,diffrir,doors,inout,maida):
        if only and f.__name__ not in only:continue
        try:f()
        except Exception as e:print('ERR',f.__name__,repr(e)[:300],flush=True)
    finish()
