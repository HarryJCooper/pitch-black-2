"""Downloads the real recordings build.py needs, about 9 GB, only the parts used.   python3 soundcheck/real/get.py DOWNLOADS
Needs numpy, h5py, remotezip, audb and curl. Licences are in sets.json. Run it again if it stops: what is there is kept."""
import sys,os,re,urllib.request,json,time,h5py,numpy as np,subprocess
from remotezip import RemoteZip
O=os.path.abspath(sys.argv[1])+'/b/'
def Z(r,f,to='b'):
    from urllib.parse import quote
    p=O[:-2]+to+'/'+(f if to=='a' else f.replace(' ','_'));os.makedirs(os.path.dirname(p),exist_ok=True)
    if not os.path.exists(p):subprocess.run(['curl','-s','-L','--retry','4','-o',p,f'https://zenodo.org/api/records/{r}/files/{quote(f)}/content'],check=True)
    return p
import zlib,struct,tempfile
from concurrent.futures import ThreadPoolExecutor
def rng(url,a,b,out):
    """bytes a..b-1 of url into out, eight at a time"""
    n=8 if b-a>4e7 else 1;st=(b-a+n-1)//n;T=[f'{out}.{k}' for k in range(n)]
    def one(k):
        lo=a+k*st;hi=min(b,lo+st)-1;c=0
        while not(os.path.exists(T[k]) and os.path.getsize(T[k])==hi-lo+1):
            c+=1
            if c>6:raise IOError('range')
            subprocess.run(['curl','-s','-L','--retry','5','-r',f'{lo}-{hi}','-o',T[k],url]);time.sleep(c-1)
    with ThreadPoolExecutor(n) as p:list(p.map(one,range(n)))
    with open(out,'wb') as o:
        for t in T:
            with open(t,'rb') as f:
                while d:=f.read(1<<22):o.write(d)
            os.remove(t)
def zipget(r,f,pat):
    from urllib.parse import quote
    url=f'https://zenodo.org/api/records/{r}/files/{quote(f)}/content'
    with RemoteZip(url) as z:I=[i for i in z.infolist() if '__MACOSX' not in i.filename and not i.is_dir() and re.search(pat,i.filename)]
    def one(i):
        p=O+r+'/'+i.filename;os.makedirs(os.path.dirname(p),exist_ok=True)
        if os.path.exists(p) and os.path.getsize(p)==i.file_size:return
        t=p+'.part';rng(url,i.header_offset,i.header_offset+i.compress_size+400+len(i.filename.encode()),t)
        with open(t,'rb') as a,open(p,'wb') as b:
            h=a.read(30);a.seek(30+sum(struct.unpack('<HH',h[26:30])));left=i.compress_size;d=zlib.decompressobj(-15) if i.compress_type==8 else None
            while left>0:
                q=a.read(min(left,1<<22))
                if not q:break
                left-=len(q);b.write(d.decompress(q) if d else q)
            if d:b.write(d.flush())
        os.remove(t);assert os.path.getsize(p)==i.file_size,p
    with ThreadPoolExecutor(3 if max(i.file_size for i in I)<4e7 else 1) as p:list(p.map(one,I))
    print('ok',r,f,len(I),flush=True)
def arni(f):
    """One sweep at each of the five microphones, for a few wall settings in each file."""
    lo,hi=map(int,f.split('-'));G={};q=O[:-2]+'e/arni/';os.makedirs(q,exist_ok=True)
    with RemoteZip(f'https://zenodo.org/api/records/6985104/files/IR_Arni_upload_numClosed_{f}.zip/content') as z:
        for i in z.infolist():
            m=re.match(r'.*numClosed_(\d+)_numComb_(\d+)_mic_(\d)_sweep_(\d)',i.filename)
            if m:G.setdefault((int(m[1]),int(m[2])),[]).append((int(m[3]),int(m[4]),i.filename))
        for c in (lo,hi) if lo%10!=6 else (lo+4,hi):
            k=sorted(k for k in G if k[0]==c and len({a[0] for a in G[k]})==5)
            for key in k[:1] if len(k)<2 else (k[0],k[len(k)//2]):
                for mic in range(1,6):
                    p=f'{q}c{key[0]:02d}_{key[1]}_m{mic}.wav'
                    if not os.path.exists(p):open(p,'wb').write(z.read(min(a for a in G[key] if a[0]==mic)[2]))
    print('ok arni',f,flush=True)
def koln(k):
    """Three rooms in Cologne: a plain microphone, and a dummy head turned to 12 directions out of 360."""
    q=O[:-2]+'e/koln/';os.makedirs(q,exist_ok=True);room,spk,p=k;u='https://zenodo.org/api/records/5031335/files/%s/content'
    def pull(f):
        if not os.path.exists(q+f):subprocess.run(['curl','-s','-L','--retry','4','-o',q+f+'.part',u%f],check=True);os.rename(q+f+'.part',q+f)
    pull(f'Omni_ir_earthworksM30_{room}_{spk}_{p}.wav');o=f'{q}{room}_{spk}_{p}.npz'
    if os.path.exists(o):return
    f=f'BRIR_{room}_{spk}_KU100_{p}_circ360.sofa';pull(f)
    with h5py.File(q+f) as h:V=h['ListenerView'][()][:,0];I=[int(np.argmin(abs((V-a+180)%360-180))) for a in range(0,360,30)];np.savez(o,x=np.stack([h['Data.IR'][i,:,0] for i in I]),turn=V[I],sr=float(h['Data.SamplingRate'][0]))
    os.remove(q+f);print('ok koln',*k,flush=True)
def all_koln():
    with ThreadPoolExecutor(3) as p:list(p.map(koln,[(r,s,q) for r in('Audiolab','Classroom','Audimax') for s in('LSL','LSC','LSR') for q in('P1','P2')]))
J=[lambda:zipget('2641166','360-BRIR-FOAIR-database.zip',r'B Format|SOFA/(C2m|C4m|C8m|L4m)\.sofa|README.md'),
 lambda:zipget('20098848','arvedi_auditorium_dataset.zip',r'rir-S[01]-|csv'),
 lambda:zipget('49357','BRIRs.zip','trajectory|README'),
 lambda:zipget('6541444','srir_dataset_tu_ilmenau_v1.0.zip',r'measurements/|floor plans'),
 lambda:zipget('11195833','hallwayRotation.zip',r'/(RIRs|bin_RIRs|bin_xyzs|xyzs|mic_numbers)\.npy'),
 lambda:zipget('11195833','complexRotation.zip',r'/(RIRs|bin_RIRs|bin_xyzs|xyzs|mic_numbers)\.npy'),
 lambda:zipget('11195833','hallwayTranslation.zip',r'/(bin_RIRs|bin_xyzs)\.npy'),
 lambda:zipget('24275634','TUIL-Kirchhoff-West-Indoor-Outdoor-2024.zip',r'sofa$'),
 lambda:zipget('10020866','MV5.zip',r'KEMAR/.*(N|S)\.wav$'),
 lambda:Z('24275634','Measurement_Overview.pdf')]
def openair():
    import audb;db=audb.load('openair',version='1.0.0',cache_root=O[:-2]+'openair',verbose=False);db['files'].df.reset_index().to_csv(O[:-2]+'openair.csv',index=False) if 'files' in db.tables else None
    open(O[:-2]+'openair.root','w').write(db.root)
J+=[openair]
A={'16947513': ['ECIRS_IR_Configurations_Description.xlsx', 'ECIRS_FullDatabase_ImpulseResponses.zip'], '7560885': ['Divinity School.zip', 'modern House of Commons.zip', 'Convocation House.zip', 'Holywell Music Room.zip', 'Guildhall.zip'], '2593714': ['BRIR_simpleMATfiles_0-355azimuth_44100.zip', 'OmnidirectionalRIRs_simpleMATfiles_48000.zip'], '17037517': ['data_FLAIR.mat'], '160749': ['QU_KEMAR_Auditorium3.sofa'], '13341566': ['offices_kemar_ls_3.sofa', 'offices_kemar_ls_4.sofa', 'hallways-lecturehall_kemar_ls_4.sofa', 'workshops_kemar_ls_1.sofa', 'hallways-lecturehall_kemar_ls_3.sofa', 'hallways-lecturehall_kemar_ls_1.sofa', 'offices_kemar_ls_1.sofa', 'hallways-lecturehall_kemar_ls_2.sofa', 'offices_kemar_ls_2.sofa', 'workshops_kemar_ls_4.sofa', 'workshops_kemar_ls_3.sofa', 'workshops_kemar_ls_2.sofa', 'photos.zip'], '7928804': ['S1_R6_dodecahedron.wav', 'S1_R6_firecracker.wav', 'S1_R5_firecracker.wav', 'S1_R4_firecracker.wav', 'S1_R7_dodecahedron.wav', 'S1_R2_firecracker.wav', 'S2_R7_dodecahedron.wav', 'S1_R2_dodecahedron.wav', 'S2_R3_dodecahedron.wav', 'S1_R1_firecracker.wav', 'S1_R8_firecracker.wav', 'S1_R5_dodecahedron.wav', 'S2_R8_dodecahedron.wav', 'S2_R1_dodecahedron.wav', 'S1_R8_dodecahedron.wav', 'S1_R1_dodecahedron.wav', 'S2_R2_dodecahedron.wav', 'S1_R7_firecracker.wav', 'S1_R4_dodecahedron.wav', 'S1_R3_firecracker.wav', 'S1_R9_firecracker.wav', 'S1_R3_dodecahedron.wav', 'S2_R4_dodecahedron.wav', 'S2_R5_dodecahedron.wav', 'S1_R9_dodecahedron.wav', 'S2_R6_dodecahedron.wav'], '23312556': ['source_receiver_distances.csv', 'positions.csv', 'materials.csv', 'README.md', 'impulse_responses.zip'], '20162598': ['AudioRecordings.7z', 'metadata.csv']}
J+=[(lambda r=r,f=f:Z(r,f,'a')) for r,F in A.items() for f in F]
J+=[lambda f=f:arni(f) for f in('0-5','6-15','16-25','26-35','36-45','46-55')]
J+=[all_koln]
for j in J:
    try:j()
    except Exception as e:print('ERR',repr(e)[:300],flush=True)
O=O[:-2]+'c/';zipget('3630471','dev.zip',r'task[345]/recording\d+/dummy/(audio_array_dummy\.wav|audio_source_talker\d\.wav|position_.*txt|required_time\.txt|audio_array_timestamps.*txt)')
O=O[:-2]+'d/';os.makedirs(O,exist_ok=True)
from zipfile import ZipFile
ZipFile(Z('23735039','metadata_dev.zip','d')).extractall(O+'meta');zipget('23735039','foa_dev.zip',r'wav$')
print('ALLDONE')
