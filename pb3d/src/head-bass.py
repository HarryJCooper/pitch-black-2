"""python pb3d/src/head-bass.py OUTDIR HEADS/*.bin   (once for each head: 2.55 did all ten)
The bass of the measured heads. What was measured below about 300 Hz is the measuring room's as much as the head's: 2.5 dB too little from below, and 5 dB between the ears at 125 Hz where a head this size makes less than one.
Down there a head is well described by a hard ball (Duda and Martens, 1998), and six people's heads calculated from scans (HUTUBS) agree with it once their loudspeaker's distance is taken off. So: the ball below 250 Hz, what was measured from 800 Hz, and in between one fades into the other"""
import numpy as np,sys
from scipy.special import spherical_jn,spherical_yn,eval_legendre
EL,AZ,T,N=37,72,128,4096;fs=48000;f=np.fft.rfftfreq(N,1/fs)
def ball(ct,k,a):
    k=k*a;s=0
    for n in range(14):s=s+((-1j)**n)*(2*n+1)*eval_legendre(n,ct)/(spherical_jn(n,k,True)+1j*spherical_yn(n,k,True))
    return abs(s/k**2)
def mend(src,dst):
    b=open(src,'rb').read();scale=np.frombuffer(b,'<f4',1)[0];itd=b[4:4+4*EL*AZ];h=np.frombuffer(b,'<i2',EL*AZ*T,4+4*EL*AZ).reshape(EL,AZ,T)*float(scale)
    el=np.radians(np.arange(EL)*5-90);az=np.radians(np.arange(AZ)*5);ct=np.cos(el)[:,None]*np.sin(az);w=np.cos(el)[:,None]+.02;w=w/w.sum()/AZ
    S=abs(np.fft.rfft(h,N));C=np.zeros(S.shape)
    for i in range(len(f)):
        if f[i]>800:break
        m=ball(ct,2*np.pi*max(f[i],60)/343,.0875);s=S[...,max(i,round(60*N/fs))]
        g=(1 if f[i]<=250 else .5+.5*np.cos(np.pi*np.log(f[i]/250)/np.log(800/250)))
        d=20*np.log10(m/s);d-=10*np.log10((10**(d/10)*s**2*w).sum()/(s**2*w).sum());C[...,i]=g*d
    # as a filter with no delay of its own
    c=np.fft.irfft(C*np.log(10)/20,N);c[...,1:N//2]*=2;c[...,N//2+1:]=0;X=np.fft.rfft(h,N)*np.exp(np.fft.rfft(c,N));y=np.fft.irfft(X,N)[...,:T];y[...,-16:]*=.5+.5*np.cos(np.pi*(np.arange(16)+1)/17)
    sc=np.float32(abs(y).max()/32767);open(dst,'wb').write(sc.tobytes()+itd+np.round(y/sc).astype('<i2').tobytes());return h,y
if __name__=='__main__':
    for p in sys.argv[2:]:
        h,y=mend(p,sys.argv[1]+'/'+p.split('/')[-1]);np.set_printoptions(precision=1,suppress=True,linewidth=150);print(p.split('/')[-1])
        for x,n in((h,'was'),(y,'now')):
            S=20*np.log10(abs(np.fft.rfft(x,N)))
            for c in(125,250,500,1000,4000):
                s=S[...,round(c*N/fs)];r=10*np.log10((10**(s/10)).mean(1));print(f'   {n} {c:5} ear, far {s[18,18]-s[18,0]:5.1f} {s[18,54]-s[18,0]:5.1f} by height -60..90',(r-r[18])[6::3],'level',round(float(r[18]),1),'front',round(float(s[18,0]),1))
