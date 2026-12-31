import json,sys,numpy as np
# the recorder lost a little sound while arenas loaded: line each arena up on its own first hit, following the slip
for n in sys.argv[1:]:
    x=np.fromfile(f'{n}.f32','<f4').reshape(-1,2);J=json.load(open(f'{n}.json'));R=J if isinstance(J,list) else J['rows'];s=0;D={}
    for r in R:
        if r['what']=='hit':
            a=int((r['at']+s-.6)*48000);w=abs(x[a:a+int(.9*48000)]).max(1);k=(a+np.flatnonzero(w>.3*w.max())[0])/48000-.008;s=k-r['at'];D[r['id']]=round(s,2);print(n,r['id'],round(s,2),round(float(w.max()),2)) if w.max()<.15 or abs(s)>9 else None
        r['at']+=s
    json.dump(J,open(f'{n}-f.json','w'));import os;os.path.exists(f'{n}-f.f32') or os.symlink(f'{n}.f32',f'{n}-f.f32');print(n,D)
