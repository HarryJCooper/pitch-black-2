"""The filters that make two ears out of a ring kept by direction: heads/NAME.bin -> heads/turn-NAME.bin.   python3 turn-ears.py [NAME ...]
Channels: all of it, then cos and sin of 1, 2 and 3 times the bearing (clockwise from ahead), each times cos(height)^m.
Up to 1.8 kHz the filters are the closest there are to the measured head, all directions at once. Above that no seven channels can follow the time between
the ears, so they follow how loud each direction is at each ear, and carry on the phase from below. Then the two ears are evened out, so that sound from
everywhere is as loud, and as alike in the two, as it is with the head itself (Zaunschirm, Schoerkhuber and Hoeldrich 2018).
Directions count as rooms have them, 40% of the sound from over 30 degrees up or down (an even spread has 50).
The file: 32-bit floats, 48 kHz, 256 a filter: seven channels, left then right of each, then the same for five channels."""
import numpy as np,os,sys
EL,AZ,T,SR,NF,LATE,LEN,CUT=37,72,128,48000,512,44,256,1800.;F=np.fft.rfftfreq(NF,1/SR);HERE=os.path.dirname(os.path.abspath(__file__))+'/../heads/'
def head(name):
    b=open(HERE+name+'.bin','rb').read();g=float(np.frombuffer(b,'<f4',1)[0]);d=np.frombuffer(b,'<f4',EL*AZ,4).reshape(EL,AZ).astype(float);h=np.frombuffer(b,'<i2',EL*AZ*T,4+EL*AZ*4).reshape(EL,AZ,T)*g
    l=np.fft.rfft(h,NF)*np.exp(-2j*np.pi*F/SR*d[...,None]/2)                       # the left ear, by bearing to the left. The right is its mirror image
    return l[:,(-np.arange(AZ))%AZ].reshape(EL*AZ,-1),l.reshape(EL*AZ,-1)           # both by bearing to the right
def fit(l,r,M):
    E,A=np.meshgrid(np.radians(np.arange(EL)*5-90),np.radians(np.arange(AZ)*5),indexing='ij');E,A=E.ravel(),A.ravel();c=np.maximum(np.cos(E),0);w=np.maximum(c,1e-3)**1.5;w/=w.sum()
    Y=np.stack([np.ones_like(A)]+[c**m*f(m*A) for m in range(1,M+1) for f in (np.cos,np.sin)],-1);P=np.linalg.solve(Y.T@(w[:,None]*Y),Y.T*w);X=np.zeros((2,Y.shape[1],len(F)),complex)
    for i,f in enumerate(F):
        for e,h in enumerate((l,r)):
            t=h[:,i]
            if f>CUT:u=np.abs(t)*np.exp(1j*np.angle(Y@X[e,:,i-1]));k=min(1,2*(f-CUT)/CUT);t=t*(1-k)+u*k
            X[e,:,i]=P@t
    root=lambda A:np.linalg.cholesky(A+1e-12*np.trace(A).real*np.eye(2)).conj().T
    for i in range(1,len(F)):
        H=np.stack([l[:,i],r[:,i]],1);y=Y@X[:,:,i].T;a,b=root(H.conj().T@(w[:,None]*H)),root(y.conj().T@(w[:,None]*y));U,_,V=np.linalg.svd(b@a.conj().T);X[:,:,i]=(X[:,:,i].T@(np.linalg.inv(b)@(U@V)@a)).T
    x=np.fft.irfft(X*np.exp(-2j*np.pi*F/SR*LATE),NF)[...,:LEN];x[...,-32:]*=np.cos(np.pi/2*np.arange(32)/32)**2;x[...,:8]*=np.sin(np.pi/2*(np.arange(8)+.5)/8)**2;
    # as loud as the channels themselves: 1 for sound from all round, between 300 Hz and 5 kHz, in the engine's own measure (`level` in world.js)
    a,b=1-np.exp(-2*np.pi*5000/SR),1-np.exp(-2*np.pi*300/SR);z=np.exp(-2j*np.pi*F/SR);p=a/(1-(1-a)*z);q=abs(p*(1-b/(1-(1-b)*z)))**2;y=Y@np.fft.rfft(x,NF)[0]
    return x/np.sqrt(((w[:,None]*abs(y)**2).sum(0)*q).sum()/q.sum())
if __name__=='__main__':
    for name in sys.argv[1:] or [f[:-4] for f in sorted(os.listdir(HERE)) if f.endswith('.bin') and not f.startswith('turn-')]:
        l,r=head(name);np.concatenate([fit(l,r,M).transpose(1,0,2).reshape(-1) for M in (3,2)]).astype('<f4').tofile(HERE+'turn-'+name+'.bin');print(name)
