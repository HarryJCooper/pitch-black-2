"""What passing.cjs played, per scene: how far the four steady notes swing, and what lies where no note is.
   buzz: energy 40 to 150 Hz beside each note, against it (walking at 1.4 m/s moves a note by 41 Hz at most at 5 kHz). tick: loudest 2 ms with the notes taken out, against the notes."""
import sys,json,numpy as np
from scipy.signal import butter,sosfilt,sosfiltfilt,firwin,fftconvolve
sr=48000
for d in sys.argv[1:]:
    print(d)
    for r in sorted(json.load(open(d+'/rows.json')),key=lambda r:(r['k'],r['r'])):
        F=r.get('notes',[331,997,2503,5003]);x=np.fromfile(f"{d}/{r['k']}-{r['r']}.f32",'f4').reshape(-1,2)[int(1.5*sr):int(8.3*sr)].astype(float);o=[];res=x.copy();t=np.arange(len(x))/sr
        for f in F:
            z=x*np.exp(-2j*np.pi*f*t)[:,None];lo=firwin(4801,38,fs=sr);c=np.stack([fftconvolve(z[:,i],lo,'same') for i in(0,1)],1)
            wide=firwin(4801,150,fs=sr);b=np.stack([fftconvolve(z[:,i],wide,'same') for i in(0,1)],1)-c;m=slice(4800,-4800)
            pitch=np.diff(np.unwrap(np.angle(c[m]),axis=0),axis=0)*sr/2/np.pi;strong=abs(c[m])[1:]>.3*np.median(abs(c[m]));bend=np.percentile(abs(pitch[strong]),95)
            e=10*np.log10((abs(c[m])**2).sum(1)[::480]+1e-12);step=abs(e[5:]-e[:-5]).max()
            o.append('%5.1f %5.1f %5.1f %6.1f'%(np.percentile(e,95)-np.percentile(e,5),step,bend,10*np.log10((abs(b[m])**2).sum()/(abs(c[m])**2).sum()+1e-12)));res-=2*np.real((c+b)*np.exp(2j*np.pi*f*t)[:,None])
        q=res[7200:-7200];p=np.convolve((q**2).sum(1),np.ones(96)/96,'same');n=(x**2).sum(1).mean()
        print(f"{r['k']:7}{r['r']:6} heard {r['heard']:.3f} | swing, most in .05 s, pitch off by Hz, buzz dB: "+' | '.join(o)+f" | tick {10*np.log10(p.max()/n):.0f} at {1.65+p.argmax()/sr:.2f} s, usual {10*np.log10(np.median(p)/n):.0f}")
