from seven import *
import seven
# cart
save('cart_pass',fade(hp(cut('480035',2.6,8.6),50),.9,1.6),480035,'6 s from 2.6 s, eased in and out')
save('cart_pass_b',fade(hp(cut('480031',.6,6.4),50),.9,1.6),480031,'5.8 s from 0.6 s, eased in and out')
# whistle: somebody trying a found whistle
save('lost_whistle0',fade(hp(cut('631849',.36,1.1),300),.01,.12),631849,'One short blast, trimmed')
save('lost_whistle1',fade(hp(cut('443686',.46,1.12),300),.015,.05),443686,'One short blast, trimmed')
save('lost_whistle2',fade(hp(cut('443686',1.36,1.82),300),.015,.05),443686,'One short blast, trimmed')
# valve
for k,(i,a,b,r) in enumerate((('435052',1.1,1.62,.9),('435052',2.4,2.92,.9),('435052',13.9,14.42,.9),('435052',15.45,15.97,.9),('117858',1.02,1.6,1),('480839',4.0,4.6,1))):
    save(f'v{k}',fade(slow(hp(cut(i,a,b),250),r),.03,.12),int(i),f'One pull, slowed to {r}' if r!=1 else 'One pull')
# ratchet
save('wheel_ratchet0',fade(slow(hp(cut('588466',.32,1.16),70),.85),.003,.12),588466,'Slowed to 0.85')
save('wheel_ratchet1',fade(slow(hp(cut('588466',1.34,2.3),70),.85),.003,.12),588466,'Slowed to 0.85')
save('wheel_ratchet2',fade(slow(hp(cut('386205',0,.72),70),.8),.003,.08),386205,'Slowed to 0.8')
# safe
x=hp(load('17972'),200)
for k,t in enumerate((.47,.91,1.34,1.81,5.78,6.39,6.9,7.24,7.82,9.97,10.84,12.21,12.65,14.75)):
    c=int(t*R)+int(abs(x[int((t-.004)*R):int((t+.008)*R)]).argmax())-int(.004*R);save(f's{k}',fade(x[c-int(.008*R):c+int(.115*R)],.003,.04),17972,f'One click at {t} s')
# timber
for k,(i,a,b,r) in enumerate((('590161',0,1.9,.85),('590158',0,2,.85),('590165',.7,1.5,.8),('590165',2.0,3.2,.8),('590168',0,3.7,.85),('191497',11.3,12.6,.85),('191497',44,45.6,.85),('191497',27.0,28.2,.85),('590155',0,2.2,.8))):
    save(f't{k}',fade(slow(hp(cut(i,a,b),50),r),.05,.25),int(i),f'Slowed to {r}')
# hand: a soft pat with a jacket being taken hold of just after
def at(*L):
    n=max(int(t*R)+len(x) for t,x in L);o=np.zeros(n)
    for t,x in L:o[int(t*R):][:len(x)]+=x
    return o
nm=lambda x:x/abs(x).max()
A=[cut('371035',.27,.6),cut('371035',2.12,2.4),cut('371035',3.4,3.95)];G=[cut('389533',1.12,1.75),cut('389533',2.75,3.4)]
J=[cut('413634',.95,1.1),cut('413634',3.0,3.25)]
A=[nm(fade(lp(hp(a,60),2600),.012,.12)) for a in A];G=[nm(fade(slow(hp(g,60),.8),.03,.3)) for g in G]
H=[nm(fade(slow(hp(cut('443759',a,b),80),.85),.08,.35)) for a,b in((.0,.7),(.75,1.5))]
save('h0',at((0,A[0]*.55),(.05,G[0]),(.2,H[0]*.3)),[371035,389533,443759],'')
save('h1',at((0,A[1]*.55),(.04,G[1]),(.22,H[1]*.3)),[371035,389533,443759],'')
save('h2',at((0,A[2]*.5),(.1,G[0]*.8),(.3,H[1]*.35)),[371035,389533,443759],'')
save('h3',G[0],389533,'');save('h4',G[1],389533,'');save('h5',H[0],443759,'')
save('h6',at((0,A[0])),371035,'');save('h7',at((0,A[2])),371035,'')
json.dump(META,open(OUT+'meta.json','w'),indent=1)
