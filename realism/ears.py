"""Does choosing ears help you tell front from behind?   python realism/ears.py
A model listener, after Baumgartner, Majdak and Laback 2014 (JASA 136, 791), in outline: it compares the rise and fall across pitch of what arrives with what its own ears
would do for each place up, down, front and back, and answers with the likeliest. Each of the eight measured heads takes a turn as the listener and is offered only the other seven,
so nobody is ever given their own ears. An outline of the model, not a copy, and no person has checked it.
How sharply people compare (S) is not fitted to listeners, so four values are printed. The order holds in all of them, the size of the gain does not: quote the range, never one row."""
import os,numpy as np
H=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../pb3d/heads');N=['D1','D2','H7','H10','H12','H13','H15','H20'];EL,AZ,T=37,72,128;SR=48000
f=np.fft.rfftfreq(512,1/SR);erb=lambda i:229*(10**(i/21.4)-1);cf=erb(np.arange(11,34.1,.75));cf=cf[(cf>700)&(cf<18000)]
W=np.array([np.exp(-.5*((f-c)/(.5*(24.7+.108*c)))**2) for c in cf])
def head(n):
    b=open(f'{H}/{n}.bin','rb').read();h=np.frombuffer(b,'<i2',EL*AZ*T,4+EL*AZ*4).reshape(EL,AZ,T).astype(float);p=abs(np.fft.rfft(h,512))**2;s=10*np.log10(p@W.T+1e-9);return np.maximum(0,np.diff(s,axis=-1)) # only rises count, as in the cochlear nucleus
P={n:head(n) for n in N}
# half circles over the head, 5 degrees apart, from in front (0) over the top (90) to behind (180), middle and 30 degrees to each side. Rows are elevation from -90 to 90, columns are heading
ANG=np.arange(-30,211,5)
def at(side):
    o=[]
    for a in np.radians(ANG):
        s=np.radians(side);x=np.sin(s);y=np.cos(s)*np.sin(a);z=np.cos(s)*np.cos(a);o.append((int(round(np.degrees(np.arcsin(np.clip(y,-1,1)))/5))+18,int(round(np.degrees(np.arctan2(x,z))/5))%AZ))
    return o
IX={s:at(s) for s in(-30,0,30)}
def answers(own,worn,S=.2,blur=8):
    """share of mix-ups between front and behind for sounds level with the ears or a little above, and the usual miss in degrees"""
    mix=[];miss=[]
    for side,ix in IX.items():
        A=np.array([P[own][i] for i in ix]);B=np.array([P[worn][i] for i in ix])
        for t in np.flatnonzero(((ANG>=-10)&(ANG<=30))|((ANG>=150)&(ANG<=190))):
            d=abs(B[t]-A).mean(1);p=np.exp(-(d-d.min())/S);k=np.exp(-.5*((ANG[:,None]-ANG)/blur)**2);p=k@p;p/=p.sum();front=ANG[t]<90
            mix.append(p[(ANG>90)==front].sum());miss.append(np.sqrt((p*(ANG-ANG[t])**2).sum()))
    return np.mean(mix)*100,np.mean(miss)
def main():
    print('mix-ups of front and behind, % (50 is guessing), for the seven who are not D1')
    for S in(.05,.1,.2,.35):
        X=np.array([[answers(a,b,S)[0] for b in N] for a in N]);off=X+np.diag([np.inf]*8);typ=[np.mean(np.delete(X[i],i)) for i in range(1,8)]
        print(f'S {S:4.2f}:  own ears {np.mean(np.diag(X)[1:]):.0f}   everybody given D1, as now {off[1:,0].mean():.0f}   any other pair {np.mean(typ):.0f}   the best of the other seven {off[1:].min(1).mean():.0f}')
if __name__=='__main__':main()
