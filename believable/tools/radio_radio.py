"""Makes each piece sound as if it plays from an old man's small portable radio: a well tuned-in version (_full) and a weak-station one (_thin), the same length and in step."""
import sys,subprocess,numpy as np
from scipy.signal import butter,sosfilt,sosfiltfilt,lfilter
from scipy.ndimage import uniform_filter1d
import soundfile as sf
SR=32000;S='rad/src/'
def load(f,den=0):
    a=['ffmpeg','-v','quiet','-i',f]+(['-af',f'adeclick,afftdn=nr={den}:nf=-35'] if den else [])+['-ac','1','-ar',str(SR),'-f','f32le','-']
    return np.frombuffer(subprocess.run(a,capture_output=True).stdout,np.float32).astype(float)
def rms(x):return np.sqrt((x**2).mean()+1e-12)
def bp(x,a,b,n=2):return sosfilt(butter(n,b,'low',fs=SR,output='sos'),sosfilt(butter(n,a,'high',fs=SR,output='sos'),x))
def peak(x,f,g,q):
    A=10**(g/40);w=2*np.pi*f/SR;al=np.sin(w)/2/q;c=np.cos(w)
    b=np.array([1+al*A,-2*c,1-al*A]);a=np.array([1+al/A,-2*c,1-al/A]);return lfilter(b/a[0],a/a[0],x)
def level(x,much=.75,win=.5):                      # what a station does: lifts quiet bars, holds loud ones
    e=np.sqrt(uniform_filter1d(x**2,int(win*SR)))+1e-6;r=np.percentile(e,80);g=(r/np.maximum(e,r*.1))**much
    return x*uniform_filter1d(g,int(.2*SR))
def band(x,a,b):return 20*np.log10(rms(sosfiltfilt(butter(4,[a,b],'band',fs=SR,output='sos'),x)))
def static(n,off=0):
    s=load('big/a/110739')[int(.5*SR):int(12.5*SR)];s=bp(s,300,5200);s/=rms(s);k=int(.5*SR);w=np.sin(np.linspace(0,np.pi/2,k))
    L=s[:-k].copy();L[:k]=L[:k]*w+s[-k:]*w[::-1];L=np.roll(L,off);return np.tile(L,n//len(L)+2)[:n],L
def make(x):
    x=level(x/rms(x));lift=np.clip(-9-(band(x,2000,5000)-band(x,300,2000)),0,9)
    y=peak(x,3000,lift,.7);y=peak(peak(bp(y,260,5200),1100,4,1.4),2700,4,1.6);y=y/rms(y)*.3;y=np.tanh(y*1.3)/1.3
    n=len(y);y/=rms(y);st,_=static(n);full=y+st*10**(-30/20)
    t=np.arange(n)/SR;r=np.random.default_rng(3);fade=.0*t
    for f in(.07,.13,.31):fade+=np.sin(2*np.pi*f*t+r.uniform(0,6.28))*(.07/f)**.3
    g=10**(np.clip(fade*4-4,-13,0)/20)
    th=bp(y,650,2500);th=np.tanh(th/rms(th)*g*.7)/.7;th=th*10**(-3/20)+st*10**(-15/20)
    for z in(full,th):
        k=int(.02*SR);z[:k]*=np.linspace(0,1,k);k=int(1.2*SR);z[-k:]*=np.linspace(1,0,k)
    return full*.1,th*.1,lift
P={'warm_1_waltz_orchestra':('Victor_Herbert_Orchestra_1909_Mlle_Modiste_Mademoiselle_Modesty_',.4,262.5,8),
'warm_2_accordion':('John_J_Kimmel_Medley_of_Jigs',0,168.5,12),
'wistful_1_old_castle':('Skidmore_College_Orchestra_II_Il_vecchio_castello_Andante',1,285.5,0),
'wistful_2_sad_song':('Victor_Herbert_Orchestra_1913_Chanson_Triste',.4,251,8),
'uneasy_1_catacombs':('CAT',0,0,0),
'uneasy_2_solo_piano':('Carlos_Gardels_Bach_Book_I_Prelude_and_Fugue_No_8_in_E_Flat_Minor_BWV_853_Prelud',0,211,0),
'hopeful_1_show_tunes':('Victor_Herbert_Orchestra_1911_Naughty_Marietta',1.2,250,8),
'hopeful_2_dance_band':('Edison_Promenade_Band_Castle_House_Rag',1.8,231.5,8),
'spare_1_quick_piano':('Felix_Arndt_Marionette',1.2,144,8),
'spare_2_banjo':('Vess_L_Ossman_The_Buffalo_Rag',3.8,125,8)}
if __name__=='__main__':
    import glob
    for k,(f,a,b,d) in P.items():
        if len(sys.argv)>1 and sys.argv[1] not in k:continue
        if f=='CAT':
            u=load(glob.glob(S+'*VIII_Cata*')[0])[:int(109*SR)];v=load(glob.glob(S+'*Cum_mort*')[0])[int(.6*SR):int(112*SR)];m=int(1.5*SR);w=np.linspace(0,1,m);x=np.r_[u[:-m],u[-m:]*w[::-1]+v[:m]*w,v[m:]]
        else:
            g=glob.glob(S+f[:60]+'*');assert len(g)==1,(k,g);x=load(g[0],d)[int(a*SR):int(b*SR)]
        F,T,l=make(x)
        for n,z in(('full',F),('thin',T)):
            z=np.clip(z,-.98,.98);sf.write(f'rad/out/{k}_{n}.wav',z,SR,subtype='PCM_16')
        E=np.array([20*np.log10(rms(F[i:i+SR//2])*10) for i in range(0,len(F)-SR,SR//2)])
        print(k.ljust(26),f'{len(F)/SR:.0f}s lift {l:.1f} full 2-5k vs rest {band(F,2000,5000)-band(F,300,2000):.0f} level p2..p98 {np.percentile(E,2):.0f}..{np.percentile(E,98):.0f} peak {abs(F).max():.2f} thin {20*np.log10(rms(T)*10):.0f}',flush=True)
