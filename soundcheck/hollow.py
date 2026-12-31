import sys,json,numpy as np
from scipy.signal import butter,sosfiltfilt
S=butter(3,[400,9000],'band',fs=48000,output='sos');T={}
def m(y,a,b):
    p=np.abs(y).max(1);k=int(np.argmax(p>.3*p.max()));out=[]
    for ch in (y[:,0],y[:,1],(y[:,0]+y[:,1])/2):
        s=sosfiltfilt(S,ch)[k+int(a*48):k+int(b*48)]*np.hanning(int((b-a)*48));f=np.fft.rfft(s,32768);P=np.abs(f)**2
        w=np.convolve(P,np.ones(1400)/1400,'same');q=(np.arange(len(P))*48000/32768);P=np.where((q>500)&(q<8000),P/w,0);r=np.fft.irfft(P);r/=r[0];sh=np.abs(r[7:60]).max();lo=np.abs(r[60:2000]);out+= [sh,lo.max(),(60+lo.argmax())/48]
    l,r=(sosfiltfilt(S,y[:,i])[k+int(a*48):k+int(b*48)] for i in(0,1));c=np.correlate(l,r,'full');mid=len(r)-1;out.append(np.abs(c[mid-48:mid+49]).max()/np.sqrt((l@l)*(r@r)))
    return out
for d in sys.argv[1:]:
    T[d]={r['name']:[m(np.fromfile(f"{d}/{r['i']}.f32",'f4').reshape(-1,2).astype(float),*w) for w in((5,45),(20,100))] for r in json.load(open(d+'/rows.json'))}
A,B=sys.argv[1:3]
for wi,w in enumerate(('5-45 ms','20-100 ms')):
    for j,n in((0,'left, comb .15-1.2 ms'),(6,'both summed, comb .15-1.2 ms'),(1,'left, repeat 1.2-40 ms'),(7,'summed, repeat 1.2-40 ms'),(9,'ears alike')):
        a=np.array([T[A][k][wi][j] for k in T[A]]);b=np.array([T[B][k][wi][j] for k in T[A]]);print(f'{w:10} {n:30} old {np.median(a):.2f} worst {a.max():.2f} | new {np.median(b):.2f} worst {b.max():.2f}',[ (k,round(x,2),round(y,2)) for x,y,k in sorted(((x,y,k) for x,y,k in zip(a,b,T[A])),key=lambda t:t[0]-t[1])[:3]])
