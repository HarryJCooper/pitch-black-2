"""Restores each piece, evens it out, cuts the chosen loop and writes 48 kHz mono 16-bit FLAC, all equally loud."""
import sys,glob,subprocess,json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,sosfiltfilt,stft
from scipy.ndimage import uniform_filter1d
SR=48000
import radio_radio as R;R.SR=SR
import radio_loop as L;L.SR=SR
def load(f,den):
    a='highpass=f=70'+(f',adeclick,afftdn=nr={den}:nf=-38:tn=1' if den else '')
    return np.frombuffer(subprocess.run(['ffmpeg','-v','quiet','-i',f,'-af',a,'-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout,np.float32).astype(float)
loud=lambda x:R.rms(sosfiltfilt(butter(2,[300,5000],'band',fs=SR,output='sos'),x))
P={'rad_warm':('*Venetian_Love*',24.2,105.95,10),'rad_warm_b':('*Kimmel*',62.6,150.18,12),'rad_wistful':('*Chanson*',58.22,146.2,10),'rad_wistful_b':('*Rose_of*',97.95,184.58,10),
'rad_uneasy':('*vecchio*',109.72,206.4,0),'rad_uneasy_b':('*BWV_853*',87.7,171.55,0),'rad_hopeful':('*Dream_Med*',173.73,252.38,10),'rad_hopeful_b':('*Edison_Prom*',89.82,176.5,8),
'rad_church':('*Skid*_X_*',239.7,314.85,0),'rad_church_b':('*Sonata_No_32*II_Ar*',87.58,178.58,0)}
if __name__=='__main__':
    for k,(g,a,b,d) in P.items():
        if len(sys.argv)>1 and k not in sys.argv[1:]:continue
        x=load(glob.glob('rad/src/'+g)[0],d);o=len(x);x=x[max(0,int((a-12)*SR)):int((b+12)*SR)];a0=min(a,12);x=x/R.rms(x)
        if d or 1:lift=float(np.clip(-11-(R.band(x,2000,5000)-R.band(x,300,2000)),0,8));x=R.peak(x,3000,lift,.7)
        x=R.level(x,.65);i,j,c=L.align(x,a0,a0+b-a);y=L.join(x,i,j);y=y/loud(y)*10**(-21/20)
        z=np.where(abs(y)>.7,np.sign(y)*(.7+.25*np.tanh((abs(y)-.7)/.25)),y);sf.write(f'rad/final/{k}.flac',z,SR,subtype='PCM_16')
        w=np.r_[z[-3*SR:],z[:3*SR]];f,t,Z=stft(w,SR,nperseg=2048,noverlap=2048-480);M=np.log(abs(Z)+1e-4);fl=np.maximum(np.diff(M,axis=1),0).mean(0);h=len(fl)//2
        f,t,Z=stft(z,SR,nperseg=2048,noverlap=2048-480);FL=np.maximum(np.diff(np.log(abs(Z)+1e-4),axis=1),0).mean(0)
        e=np.array([20*np.log10(R.rms(z[q:q+SR//2])) for q in range(0,len(z)-SR//2,SR//2)]);m=np.percentile(e,80);r=q=0
        for v in np.r_[e,e]<m-15:r=r+1 if v else 0;q=max(q,r)
        print(k.ljust(14),f'{len(z)/SR:.1f}s join match {c:.2f} jump at join p{(FL<fl[h-6:h+7].max()).mean()*100:.0f} lift {lift:.0f} 2-5k {R.band(z,2000,5000)-R.band(z,300,2000):.0f} rms {20*np.log10(R.rms(z)):.0f} peak {abs(z).max():.2f} longest quiet {q/2}s quietest {e.min()-m:.0f}',flush=True)
