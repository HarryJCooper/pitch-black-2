import json,sys,numpy as np
from scipy.signal import butter,sosfilt
sr=48000
def load(d,i):return np.fromfile(f'{d}/{i}.f32','<f4').reshape(-1,2)
A,B=sys.argv[1:3]
for r in json.load(open(A+'/rows.json')):
    o=r['name'].ljust(26)
    for d in (A,B):
        y=load(d,r['i'])
        if r['mode']!='click':
            res=[]
            for lo,hi in((100,400),(400,2500),(2500,9000)):
                z=sosfilt(butter(4,[lo,hi],'band',fs=sr,output='sos'),y,axis=0);n=2400
                e=10*np.log10((z**2).sum(1)[:len(z)//n*n].reshape(-1,n).mean(1)+1e-12)[8:-2]
                e=np.convolve(e,np.ones(2)/2,'valid');res.append(np.abs(e[2:]-e[:-2]).max())
            # clicks: sample-to-sample high band spikes over local level
            z=sosfilt(butter(4,12000,'high',fs=sr,output='sos'),y,axis=0);e=(z**2).sum(1);m=e[:len(e)//48*48].reshape(-1,48).mean(1)
            loc=np.array([np.median(m[max(0,k-100):k+100]) for k in range(len(m))]);sp=10*np.log10((m/(loc+1e-14))[400:-50].max())
            tot=10*np.log10((y**2).sum(1)[:-200].reshape(-1,1) .mean())
            o+=' | jump '+' '.join('%.1f'%v for v in res)+' tick %.1f lev %.1f'%(sp,tot)
        else:
            e=(y**2).sum(1);k=int(np.argmax(e>e.max()*.02));n=96
            m=10*np.log10(e[k:k+n*300].reshape(-1,n).mean(1)+1e-14);m-=m[:3].max()
            # stand-out peaks 15-200ms over median of the surrounding 20 ms
            so=max((m[i]-np.median(m[max(0,i-6):i+7]),i) for i in range(8,100))
            c=np.cumsum(e[k:][::-1])[::-1];cd=10*np.log10(c/c[0]+1e-14);t5=np.argmax(cd<-5)/sr;t25=np.argmax(cd<-25)/sr
            o+=' | standout %.1f dB at %d ms (%.0f) T20 %.2f ring %.1f'%(so[0],so[1]*2,m[so[1]],3*(t25-t5),10*np.log10(e[k+480:].sum()/e[k:k+480].sum()))
    print(o)
