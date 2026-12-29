from seven import *
import seven,glob,os
for f in glob.glob(OUT+'x*'):os.remove(f)
for i in ('495234','495235','495236','495238','96151','96150','340529','340577','94133','193058','108849'):
    try:x=hp(load(i)[:R*8],200)
    except Exception as e:print(i,e);continue
    if len(x)<2000:print(i,'short');continue
    k=240;d=np.array([20*np.log10(abs(x[j:j+k]).max()+1e-6) for j in range(0,len(x)-k,k)]);m=d.max()
    P=[j for j in range(0,len(d)-2) if d[j]>m-14 and d[j]==d[max(0,j-6):j+12].max()];print(i,round(len(x)/R,2),[(round(j*k/R,2),int(d[j]-m)) for j in P][:14],'floor',int(np.percentile(d,10)-m))
    if not P:continue
    c=[P[q]*k for q in np.linspace(0,len(P)-1,min(6,len(P))).astype(int)];z=np.zeros(int(R*2.4))
    for q in range(12):
        s=x[max(0,c[q%len(c)]-240):c[q%len(c)]+int(.11*R)];s=s/abs(s).max();s=fade(s,.002,.05);a=int(q*.18*R);z[a:a+len(s)]+=s
    sf.write(OUT+f'xsafe_{i}.wav',z*.6,R)
def at(*L):
    o=np.zeros(max(int(t*R)+len(x) for t,x in L))
    for t,x in L:o[int(t*R):][:len(x)]+=x
    return o
nm=lambda x:x/abs(x).max()
G=[nm(fade(slow(hp(cut('389533',a,b),60),r),.03,.25)) for a,b,r in((1.12,1.75,.8),(2.75,3.4,.8),(2.75,3.4,.7),(1.12,1.75,.7))]
A=[nm(fade(lp(hp(cut('371035',a,b),60),2600),.012,.12)) for a,b in((.27,.6),(2.12,2.4),(3.4,3.95))]
B=[nm(fade(lp(hp(cut('413634',a,b),60),3000),.012,.1)) for a,b in((1.0,1.2),(3.2,3.42),(3.5,3.72))]
for n,L in dict(a=((0,A[0]*.2),(.03,G[1])),b=((0,A[1]*.2),(.03,G[0])),c=((0,B[0]*.25),(.02,G[1])),d=((0,B[1]*.25),(.02,G[0])),e=((0,B[2]*.4),(.02,G[2])),f=((0,G[2]),),g=((0,G[3]),),h=((0,G[1]),(.42,G[0]*.35)),i=((0,G[0]),(.4,G[1]*.35)),j=((0,B[0]*.5),(.04,G[2])),k=((0,B[1]*.5),(.04,G[3]))).items():sf.write(OUT+f'xhand_{n}.wav',nm(at(*L))*.6,R)
for n,(a,b) in dict(a=(1.1,1.62),b=(1.72,2.2),c=(2.4,2.95),d=(2.72,3.3),e=(13.9,14.42),f=(14.5,14.95),g=(15.1,15.5)).items():
    for r in(.75,.85):sf.write(OUT+f'xv_{n}{int(r*100)}.wav',nm(fade(slow(hp(cut('435052',a,b),250),r),.03,.1))*.6,R)
