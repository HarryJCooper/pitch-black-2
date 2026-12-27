"""Pack Apache-2.0 SADIE-II D1/D2 measured FIRs into a 5 degree x 15 degree grid.
Each direction uses the nearest measured pair. Common gain per profile preserves ILD/ITD.
No music or recorded programme material: only acoustic impulse responses."""
import hashlib,json,pathlib,sys
import h5py,numpy as np
from scipy.spatial import cKDTree
from scipy.signal import resample_poly
src=pathlib.Path(sys.argv[1]); dst=pathlib.Path(__file__).parent
az=np.arange(0,360,5); el=np.arange(-90,91,15); pts=np.array([(a,e) for e in el for a in az]);
def xyz(p):
 a,e=np.radians(p[:,:2]).T;return np.stack([np.cos(a)*np.cos(e),np.sin(a)*np.cos(e),np.sin(e)],axis=1)
manifest={}
for p in ['D1','D2']:
 fpath=src/(p+'.sofa')
 with h5py.File(fpath) as f:
  assert b'Apache License, Version 2.0' in f.attrs['License']; assert f['Data.SamplingRate'][0]==48000; assert np.all(f['Data.Delay'][:]==0)
  pos=f['SourcePosition'][:]; left=f['ReceiverPosition'][0,:,0]; assert left[1]>0
  dist,idx=cKDTree(xyz(pos)).query(xyz(pts)); ir=f['Data.IR'][:][idx].astype(np.float64)
  # Set median summed squared energy to 2 (unity RMS per ear for broadband noise).
  # Keep common profile gain and measured directional / interaural differences intact.
  gain=np.sqrt(2/np.median(np.sum(ir*ir,axis=(1,2)))); ir*=gain
  row={'source':f'https://sofacoustics.org/data/database/sadie/{p}_48K_24bit_256tap_FIR_SOFA.sofa','sourceSHA256':hashlib.sha256(fpath.read_bytes()).hexdigest(),'license':f.attrs['License'].decode(),'reference':f.attrs['References'].decode(),'maxNearestDegrees':float(np.degrees(2*np.arcsin(dist/2)).max()),'gain':float(gain),'formats':{}}
  for sr in [48000,44100]:
   # Preserve average amplitude transfer across sample rates; IR coefficient units are discrete.
   a=ir if sr==48000 else resample_poly(ir,147,160,axis=-1)*160/147
   scale=max(1.,float(np.max(abs(a))))/32760; q=np.rint(a/scale).astype('<i2'); out=dst/f'{p}-{sr}.bin';out.write_bytes(q.tobytes()); row['formats'][str(sr)]={'file':out.name,'taps':q.shape[-1],'scale':scale,'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'bytes':out.stat().st_size}
  manifest[p]=row
(dst/'manifest.json').write_text(json.dumps({'azimuthStep':5,'elevationStep':15,'azimuthCount':72,'elevationCount':13,'profiles':manifest},indent=2))
print(json.dumps({k:{'maxAngularError':v['maxNearestDegrees'],'gain':v['gain'],'formats':v['formats']} for k,v in manifest.items()},indent=2))
