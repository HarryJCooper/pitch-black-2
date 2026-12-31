/* world.js: a space that rings far too long to do any other way, such as an empty oil tank. Sixteen delays feeding each other, each passing on to another so that none is heard going round by itself, each losing bass, middle and treble at its own rate, and the top of the treble as fast as air takes it.
   The louder the tank already is, the less a new sound adds, so it fills up but never runs away. */
class Tank extends AudioWorkletProcessor{
  constructor(o){super();const {T,E,size}=o.processorOptions,N=this.N=16,base=[1,1.071,1.127,1.193,1.277,1.361,1.433,1.523,1.609,1.709,1.811,1.913,2.027,2.141,2.273,2.411],w=f=>1-Math.exp(-2*Math.PI*f/sampleRate);
    this.d=base.map(b=>Math.round(b*Math.max(.017,Math.min(.06,size))*sampleRate)|1);this.b=this.d.map(n=>new Float32Array(n));this.p=new Int32Array(N);this.l1=new Float64Array(N);this.l2=new Float64Array(N);this.y=new Float64Array(N);
    /* the sixteen are mixed in fours, and each four handed on to all four, so no path passes much of itself on to any one other */
    this.m=new Float64Array(N);this.from=base.map((_,j)=>j%4*4+(j>>2));
    /* a short rough patch in every path, so that what comes round again comes round blurred */
    this.r=[419,277,647,353,491,239,557,701,307,613,461,331,383,593,293,523].map(n=>new Float32Array(Math.round(n*sampleRate/48000)|1));this.q=new Int32Array(N);const trip=this.d.map((n,j)=>n+this.r[j].length);
    this.g=trip.map(n=>T.map(t=>Math.pow(10,-3*n/(t*sampleRate))));
    /* what the air takes on each trip round, matched at 8 kHz (.109 dB a metre), where nothing rings for much over a second */
    this.l3=new Float64Array(N);this.a=trip.map(n=>{const want=Math.pow(10,-(60*n/(Math.min(1.3,T[2])*sampleRate)-60*n/(T[2]*sampleRate))/20),c=Math.cos(2*Math.PI*Math.min(8000,sampleRate*.4)/sampleRate);let lo=0,hi=.999;for(let i=0;i<30;i++){const a=(lo+hi)/2;(1-a)/Math.sqrt(1+a*a-2*a*c)>want?lo=a:hi=a}return 1-lo});this.ap=[[.0113,.62],[.0071,.62],[.0043,.62],[.0191,.55]].map(([t,g])=>({b:new Float32Array(Math.round(t*sampleRate)|1),p:0,g})); /* rough walls: each arrival is a spray, not a click */
    this.dull=0;this.kd=w(4000); /* walls and air dull a sound before it has gone round once. Matched to the first tenth of a second in a mausoleum that rings for nine */
    this.k1=w(350);this.k2=w(2600);const g=this.g.reduce((a,x)=>a+x[1],0)/N;this.out=Math.sqrt(E*(1-g*g));this.inn=1/Math.sqrt(N);this.env=0;this.cap=.05;this.port.onmessage=()=>this.end=1}
  process([i],[o]){if(this.end)return false;const m=this.m,FROM=this.from,x=i[0],{N,b,d,p,l1,l2,l3,a:air,y,g,r,q:at,k1,k2,out,inn,ap}=this,L=o[0],R=o[1];this.idle=x?0:(this.idle||0)+1;if(this.idle>60&&this.env<1e-13)return true;let e=0;const duck=1/(1+this.env/this.cap);
    for(let n=0;n<128;n++){for(let j=0;j<N;j++){const h=r[j],i=at[j],z=h[i],u=b[j][p[j]]+.5*z;h[i]=u;at[j]=i+1===h.length?0:i+1;const v=l3[j]+=air[j]*(z-.5*u-l3[j]);l1[j]+=k1*(v-l1[j]);l2[j]+=k2*(v-l2[j]);y[j]=l1[j]*g[j][0]+(l2[j]-l1[j])*g[j][1]+(v-l2[j])*g[j][2]}
      for(let h=0;h<N;h+=4){const f=(y[h]+y[h+1]+y[h+2]+y[h+3])*.5;for(let j=h;j<h+4;j++)m[j]=y[j]-f}let q=this.dull+=this.kd*((x?x[n]*inn*duck:0)-this.dull);for(const a of ap){const v=a.b[a.p],u=q+a.g*v;a.b[a.p]=u;if(++a.p===a.b.length)a.p=0;q=v-a.g*u}let a=0,c=0;for(let j=0;j<N;j++){const v=y[j];a+=j&1?-v:v;c+=j&2?-v:v;b[j][p[j]]=m[FROM[j]]+(j%3?q:-q)+1e-20;if(++p[j]===d[j])p[j]=0}
      L[n]=a*out;R[n]=c*out;e+=L[n]*L[n]}
    this.env+=.05*(e/128-this.env);return true}
}
registerProcessor('world-tank',Tank);
/* Everything a room gives back, played by src/late.c: four starts, from four places, and the one end they share. The browser's own way takes five convolvers, each turning the same sound into pitches afresh. Here it is done once, and the long pieces are spread out evenly over the time there is for them.
   Inputs: the first two places, the other two, and the sound itself for the end. All rooms share one memory. A room plays from the block it is made in, and the rest of it is taken in while it plays, always ahead of when it is needed */
let LATE=null,turn=-1,left=0;
const start=wasm=>{if(LATE)return;const m=new WebAssembly.Instance(new WebAssembly.Module(wasm),{}).exports;m._initialize?.();m.tails_init();LATE={m,of:null,see(){if(this.of!==m.memory.buffer){const b=this.of=m.memory.buffer,F=(p,n)=>new Float32Array(b,p.value,n);this.in=F(m.in,640);this.out=F(m.out,256);this.ir=F(m.ir_in,16384);this.near=F(m.n_in,128);this.dirs=F(m.dirs,1024);this.ears=F(m.ears_ir,3584);this.info=new Int32Array(b,m.load_info.value,4)}return this}}};
/* up to n pieces of a room, stopping at any that starts later than `far`. Whether there is more to come */
const feed=(id,parts,n,far,late=0)=>{const m=LATE.m,{info,ir}=LATE.see();while(n-->0){if(!m.room_load_next(id))return false;const [c,at,k]=info;if(at+(c%5>3?late:0)>=far)return true;if(k)for(let e=0;e<2;e++){const x=parts[c][e],a=Math.max(0,-at),b=Math.min(k,x.length-at);ir.fill(0,e*k,e*k+k);if(b>a)ir.set(x.subarray(at+a,at+b),e*k+a)}m.room_load_step(id)}return true};
/* A piece of a room is needed once that much sound has gone in, so it takes them in no more than a quarter faster than that, and rooms with nothing to do yet share what is over. Up to 2.79 each took in all it could at once,
   and where five or six began together, as a new place does, that was more than there was time for: the sound stopped for a moment. `far`: how much of it may be wanted soon. What is wanted now is always taken in. Whether there is more to come */
const keep=(id,parts,far,late)=>{if(turn!==currentFrame){turn=currentFrame;left=2}let more=far>0?feed(id,parts,6,far,late):true;if(more&&left-->0)more=feed(id,parts,1,1e9);while(more&&LATE.m.room_need(id))more=feed(id,parts,1,1e9);return more};
/* A new sound is made known by samples, not by message: its number, whose it is (1 yours, 0 somebody else's) and its first settings, on an input beside its own, again and again for a while.
   1 is the end. A list is about one sound: its place, its number, and what is to change, each with which, how much and whether at once. Without any changes the place is given back. What comes before its sound waits for it */
class Host extends AudioWorkletProcessor{
  open(m,id,close){this.m=m;this.id=id;this.at=[];this.sit=[];this.put=[];this.who=[];this.wait=[];this.port.onmessage=({data:d})=>{if(this.over)return;if(d===1){this.at.forEach((_,k)=>this.leave(k));close();this.over=1}else if(d.drift)m.room_drift(id,...d.drift);else if(this.who[d[0]]===d[1])this.told(d);else this.wait.push(d)}}
  /* how much of its room a player should have by now, in samples: nothing before the first sound */
  ahead(on){if(on||this.heard)this.heard++;return this.heard&&1024+160*this.heard}
  /* sit: the sound's own place in the four starts, put: how loud and to which side it is there, for each two, 0 to 3 of what is said about it; 10 to 13 is how late. The rest is about its first answer */
  told(d){const k=d[0];if(d.length<3)this.leave(k);else for(let i=2;i<d.length;i+=3)this.say(k,d[i],d[i+1],d[i+2])}
  leave(k){const {m,at,sit}=this;if(at[k]>=0)m.sound_close(at[k]);if(sit[k]>=0)m.seat_close(sit[k]);at[k]=sit[k]=-1}
  say(k,i,v,snap){const {m}=this,s=this.at[k],q=this.sit[k];if(q>=0){if(i<4){const p=this.put[k],j=i&2,f=(p[i]=v,(Math.max(-1,Math.min(1,p[j+1]))+1)*Math.PI/4);m.seat_set(q,j,p[j]*Math.cos(f),snap);m.seat_set(q,j+1,p[j]*Math.sin(f),snap)}else if(i>9)m.seat_set(q,i-6,v,snap)}
    if(s>=0&&i<10&&(i>3||q<0))m.sound_set(s,i,v,snap)}
  meet(k,x){const {m,at,sit}=this;this.leave(k);this.who[k]=x[0];this.put[k]=[0,0,0,0];at[k]=m.sound_open(this.id,x[1]);if(x[12]>0){sit[k]=m.seat_open(sampleRate);if(at[k]>=0)m.sound_seat(at[k],sit[k])}for(let i=0;i<14;i++)this.say(k,i,x[2+i],1);
    if(this.wait.length){const w=this.wait;this.wait=[];for(const d of w)if(d[0]===k&&d[1]===x[0])this.told(d);else if(d[0]!==k)this.wait.push(d)}}
  /* every sound that has a place here, this block. Whether there was any */
  sounds(ins){const {m,at,sit}=this;let on=false;if(ins.length>3){const N=(ins.length-3)/2;for(let k=0;k<N;k++){const l=ins[3+N+k][0];if(l&&l[0]&&l[0]!==this.who[k])this.meet(k,l)}}
    /* a new sound can need more memory, and then all that was held of the old is dead. Up to 2.82 a room went on with it, failed, and was silent from then on (tests/steady-room.cjs) */const {near}=LATE.see();
    for(let k=0;k<at.length;k++)if(at[k]>=0||sit[k]>=0){const c=ins[3+k][0];if(c){near.set(c);const b=ins[3+k][1];if(b)for(let i=0;i<128;i++)near[i]=.5*(c[i]+b[i]);on=true}m.seat_run(sit[k],c?0:1);m.sound_run(at[k],c?0:1)}return on}
}
class Late extends Host{
  constructor(o){super();const {wasm,parts,late,near,drift}=o.processorOptions;start(wasm);
    const m=LATE.m,id=m.room_open(...[0,1,2,3,4].map(i=>parts[i]?.[0].length||0),late);this.parts=parts;if(near)m.near_open(id,near);this.open(m,id,()=>m.room_close(id));if(drift)m.room_drift(id,...drift);this.late=late;this.heard=0}
  process(ins,[o]){if(this.over)return false;const [p,q,d]=ins,{m,id}=this,L=LATE.see();let x=L.in,on=false;for(let i=0;i<4;i++){const c=(i<2?p:q)[i&1];if(c){x.set(c,i*128);on=true}else x.fill(0,i*128,i*128+128)}
    if(d[0]){const a=d[0],b=d[1]||a;for(let n=0;n<128;n++)x[512+n]=.5*(a[n]+b[n]);on=true}else x.fill(0,512,640);
    if(this.sounds(ins))on=true;x=LATE.see().in;
    const far=this.ahead(on);if(this.parts&&!keep(id,this.parts,far,this.late))this.parts=null;
    if(m.room_run(id)){const y=L.out;o[0].set(y.subarray(0,128));o[1].set(y.subarray(128))}return true}
}
registerProcessor('world-late',Late);
/* A room whose starts are kept by direction. Out: its long end, for two ears; its starts, seven channels that stay in the room; what of them comes from no direction, for a doorway; and, once a doorway asks (`door`), the first bounces it hears besides */
const NONE=new Float32Array(0);
class Turn extends Host{
  static get parameterDescriptors(){return['pairs','across','along','door'].map((name,i)=>({name,defaultValue:i?0:4,automationRate:'k-rate'}))}
  constructor(o){super();const {wasm,starts,end,late,near,lean,drift,first}=o.processorOptions,K=starts[0].length+1>>1,m=start(wasm)||LATE.m,L=starts.map(x=>x[0].length);this.lean=lean&&[0,0];this.parts=[];for(let k=0;k<K;k++)for(let i=0;i<5;i++)this.parts.push(i<4?[starts[i][2*k],starts[i][2*k+1]||NONE]:null);
    const id=m.dir_open(...L,K);if(near)m.near_open(id,near);if(drift)m.room_drift(id,...drift);this.open(m,id,()=>{m.room_close(id);if(this.end>=0)m.room_close(this.end);if(this.hop>=0)m.room_close(this.hop)});this.hop=-1;this.first=first;this.end=end?m.room_open(0,0,0,0,end[0].length,late):-1;this.tail=end&&[,,,,end];this.late=late;this.heard=0}
  process(ins,[e,d,w,f],{pairs,across,along,door}){if(this.over)return false;const [p,q,s]=ins,{m,id,end}=this,L=LATE.see();let x=L.in,on=false;for(let i=0;i<4;i++){const c=(i<2?p:q)[i&1];if(c){x.set(c,i*128);on=true}else x.fill(0,i*128,i*128+128)}
    if(this.sounds(ins))on=true;x=LATE.see().in;x.fill(0,512,640);const far=this.ahead(on);if(this.parts&&!keep(id,this.parts,far))this.parts=null;
    m.dir_want(id,pairs[0]);if(m.dir_run(id)){const y=L.dirs;const g=this.lean;for(let c=0;c<7;c++){const k=g&&c===5?7:c;d[c].set(y.subarray(k*128,k*128+128))}w[0].set(d[0]);if(g)for(let c=0;c<2;c++){const z=(c?along:across)[0],by=(z-g[c])/128,o=d[c+1];if(z||g[c])for(let n=0;n<128;n++)o[n]+=(g[c]+=by)*y[640+n];g[c]=z}}
    const next=this.first&&door[0]>.5;if(end<0&&!next)return true;x.fill(0,0,512);if(s[0]){const a=s[0],b=s[1]||a;for(let n=0;n<128;n++)x[512+n]=.5*(a[n]+b[n])}if(this.tail&&!keep(end,this.tail,far,this.late))this.tail=null;
    if(end>=0&&m.room_run(end)){e[0].set(L.out.subarray(0,128));e[1].set(L.out.subarray(128))}
    if(next){if(this.hop<0){this.hop=m.room_open(0,0,0,0,this.first[0].length,0);this.bits=[,,,,this.first]}if(this.bits&&!keep(this.hop,this.bits,far))this.bits=null;if(m.room_run(this.hop)){const y=LATE.see().out;f[0].set(y.subarray(0,128));f[1].set(y.subarray(128))}}return true}
}
registerProcessor('world-turn',Turn);
/* All such rooms together, turned against the head and made into two ears. The head's way is followed over about ten thousandths of a second, so that nothing steps */
class Ears extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[{name:'heading',defaultValue:0,automationRate:'k-rate'},{name:'five',defaultValue:0,automationRate:'k-rate'}]}
  constructor(o){super();start(o.processorOptions.wasm);this.sets=o.processorOptions.ears;this.h=null;this.five=-1;this.id=LATE.m.ears_open();this.port.onmessage=()=>{if(!this.over)LATE.m.ears_close(this.id);this.over=1}}
  process([i],[o],p){if(this.over)return false;const m=LATE.m,L=LATE.see(),{id}=this,five=p.five[0]>.5?1:0;if(five!==this.five){this.five=five;L.ears.fill(0);L.ears.set(this.sets[five]);m.ears_set(id)}
    for(let c=0;c<8;c++)if(i[c]&&c<7)L.dirs.set(i[c],c*128);else L.dirs.fill(0,c*128,c*128+128);
    const to=p.heading[0],was=this.h??to,by=Math.atan2(Math.sin(to-was),Math.cos(to-was)),now=Math.abs(by)<1e-4?to:was+.25*by;if(m.ears_run(id,was,Math.abs(now-was)>1?was+by:now)){o[0].set(L.out.subarray(0,128));o[1].set(L.out.subarray(128))}this.h=now;return true}
}
registerProcessor('world-ears',Ears);
/* The deep notes of a small room. Below Schroeder's limit a room answers in a few notes, each loud in some places and gone in others, so where you stand and where the sound stands decide what you hear. Here the notes themselves are played, for the box the room is: a resonator for each, struck by how much of it there is at the sound, heard by how much of it there is at each ear. The sound itself is in the sum, so below the limit nothing else is needed.
   In: one sound on each input, already cut off at the limit. Where they are, and the ears, come as parameters, as a message can be late */
const SLOTS=16,PER=8,MOST=1536;
class Low extends AudioWorkletProcessor{
  static get parameterDescriptors(){const o=[['room',-1],['lx',0],['lz',0],['rx',0],['rz',0],['ey',1.6]];for(let i=0;i<SLOTS;i++)o.push(['x'+i,0],['y'+i,1.5],['z'+i,0],['h'+i,1]);return o.map(([name,defaultValue])=>({name,defaultValue,automationRate:'k-rate'}))}
  constructor(o){super();start(o.processorOptions.wasm);this.id=LATE.m.low_open();this.rooms=o.processorOptions.rooms;this.banks=[null,null];this.at=-1;this.y=[new Float32Array(128/PER+3),new Float32Array(128/PER+3)];this.port.onmessage=({data:d})=>{if(d===1){if(!this.over)LATE.m.low_close(this.id);this.over=1;return}if(this.over)return;const r=this.rooms[d[0]];r.tone=d[1];for(const [i,b] of this.banks.entries())if(b?.r===r)this.fade(b,i)}}
  see(){const b=LATE.m.memory.buffer;if(this.of!==b){this.of=b;const m=LATE.m,F=(p,n)=>new Float32Array(b,p,n);this.mem=[0,1].map(i=>{const at=m.low_bank(this.id+i),f=k=>F(at+k*MOST*4,MOST);return{a:f(0),b:f(1),to:[f(6),f(7)],hit:Array.from({length:SLOTS},(_,s)=>[f(8+2*s),f(9+2*s)])}});this.in=F(m.low_in(),SLOTS*16);this.out=F(m.low_out(),32)}return this.mem}
  bank(r,i){const {size:[X,H,Z],cut}=r,c=343,kx=2*Math.PI*cut/c,top=kx*2,rate=sampleRate/PER,f=[],n=[];for(let i=0;i*Math.PI/X<top;i++)for(let j=0;j*Math.PI/H<top;j++)for(let k=0;k*Math.PI/Z<top;k++){const q=Math.PI*Math.hypot(i/X,j/H,k/Z);if(q<top&&f.length<MOST){f.push(q);n.push(i,j,k)}}
    const K=f.length,{a,b}=this.see()[i],o={r,K,n:Int16Array.from(n),w:new Float32Array(K),g:new Float32Array(K),t:new Float32Array(K),hit:[],c:[X,H,Z].map(d=>new Float32Array(Math.ceil(top*d/Math.PI)+1)),level:1,quiet:0,shown:null};a.fill(0);b.fill(0);
    f.forEach((q,m)=>{const w=q?q*c:2*Math.PI*28/* the air pressed together as a whole: no source moves it as slowly as the sums allow */,e=(n[3*m]?2:1)*(n[3*m+1]?2:1)*(n[3*m+2]?2:1);
      o.w[m]=w;o.g[m]=4*Math.PI/(X*H*Z)*c*c*e/w/rate*(q>kx?Math.exp((kx*kx-q*q)/(2*kx*kx)):1)});this.fade(o,i);return o}
  /* how fast each note dies away, as the room rings now: a door may have been opened since */
  fade(o,i){const {a,b}=this.see()[i],rate=sampleRate/PER,{tone}=o.r;for(let m=0;m<o.K;m++){const w=o.w[m],hz=Math.max(63,w/2/Math.PI),u=Math.min(2.999,Math.log2(hz/63)),j=Math.floor(u),T=o.n[3*m]||o.n[3*m+1]||o.n[3*m+2]?tone[j]+(tone[j+1]-tone[j])*(u-j):.12,d=Math.exp(-6.91/(T*rate));a[m]=d*Math.cos(w/rate);b[m]=d*Math.sin(w/rate)}}
  /* how much of each note there is at a point */
  shape(b,x,y,z,out){const {r,c,n,K}=b,p=[x-r.x,y,z-r.z];for(let a=0;a<3;a++){const t=c[a],s=Math.PI*Math.max(0,Math.min(r.size[a],p[a]))/r.size[a],q=2*Math.cos(s);t[0]=1;if(t.length>1)t[1]=q/2;for(let i=2;i<t.length;i++)t[i]=q*t[i-1]-t[i-2]}const [u,v,w]=c;for(let m=0,j=0;m<K;m++,j+=3)out[m]=u[n[j]]*v[n[j+1]]*w[n[j+2]]}
  process(ins,[o],p){if(this.over)return false;if(this.id<0)return true;const m=LATE.m,B=this.banks,want=Math.round(p.room[0]);if(want!==this.at){this.at=want;for(const b of B)if(b)b.going=1;if(want>=0){const i=!B[0]||B[0].quiet>40||B[1]&&B[0].level<B[1].level?0:1;B[i]=this.bank(this.rooms[want],i)}}
    const N=128/PER,y=this.y,mem=this.see();for(const v of y){v[0]=v[N];v[1]=v[N+1];v[2]=v[N+2];v.fill(0,3)}let on=false;
    for(let i=0;i<2;i++){const b=B[i];if(!b)continue;const M=mem[i];let mask=0,moved=0;
      if(!b.going){const lx=p.lx[0],lz=p.lz[0],rx=p.rx[0],rz=p.rz[0],ey=p.ey[0],s=b.shown,far=(a,x,y,z)=>Math.abs(a[0]-x)+Math.abs(a[1]-y)+Math.abs(a[2]-z)>.008;
        if(!s||far(s,lx,ey,lz)||Math.abs(s[3]-rx)+Math.abs(s[4]-rz)>.008){this.shape(b,lx,ey,lz,M.to[0]);this.shape(b,rx,ey,rz,M.to[1]);if(s)moved=1;else m.low_clear(this.id+i,1);b.shown=[lx,ey,lz,rx,rz]}
        const ex=(lx+rx)/2,ez=(lz+rz)/2;for(let s=0;s<SLOTS;s++){const c=ins[s][0];if(!c)continue;const x=p['x'+s][0],yy=p['y'+s][0],z=p['z'+s][0],q=b.hit[s]||=[1e9,0,0,1e9],h=p['h'+s][0];mask|=1<<s;const was=(this.was||=[])[s]||=new Float32Array(64);was.copyWithin(0,N);for(let t=0;t<N;t++){const v=c[t*PER+PER-1];was[64-N+t]=v;this.in[s*N+t]=v*h}
          /* the rest of the engine leaves out the time a sound takes to reach you, so the notes start that much sooner, less a moment for the first of them to gather */const d=Math.hypot(x-ex,yy-ey,z-ez),late=Math.min(d/343,.19/b.r.cut);/* where the room is kept quieter than life, only what the room adds is: the sound itself stays whole */if(h<.999){const l=(1-h)/Math.max(.3,Math.hypot(x-lx,yy-ey,z-lz)),r=(1-h)/Math.max(.3,Math.hypot(x-rx,yy-ey,z-rz)),at=late*sampleRate/PER,j=Math.floor(at),u=at-j;for(let t=0;t<N;t++){const i=64-N+t-j,v=was[i]+u*(was[i-1]-was[i]);y[0][t+3]+=v*l*b.level;y[1][t+3]+=v*r*b.level}}
          if(far(q,x,yy,z)||Math.abs(d-q[3])>.02){b.hit[s]=[x,yy,z,d];const T=b.t,[re,im]=M.hit[s],t=d/343-late;this.shape(b,x,yy,z,T);for(let m=0;m<b.K;m++){const g=b.g[m]*T[m],a=b.w[m]*t;re[m]=g*Math.cos(a);im[m]=g*Math.sin(a)}}}}
      if(mask)b.quiet=0;else if(b.quiet>40){if(b.going)B[i]=null;continue}on=true;const loud=m.low_run(this.id+i,b.K,N,mask,moved),out=this.out,fall=b.going?PER/(.12*sampleRate):0;
      for(let t=0;t<N;t++){b.level=Math.max(0,b.level-fall);y[0][t+3]+=out[t]*b.level;y[1][t+3]+=out[16+t]*b.level}if(loud<1e-12){if(++b.quiet>40)m.low_clear(this.id+i,0)}else if(!mask)b.quiet=0;if(!b.level){m.low_clear(this.id+i,0);B[i]=null}}
    this.rest=on?0:(this.rest||0)+1;if(this.rest>2)return true;
    for(let c=0;c<2;c++){const v=y[c],q=o[c];for(let t=0;t<N;t++){const a=v[t],b=v[t+1],d=v[t+2],e=v[t+3];for(let j=0;j<PER;j++){const u=(j+1)/PER;q[t*PER+j]=b+.5*u*(d-a+u*(2*a-5*b+4*d-e+u*(3*(b-d)+e-a)))}}}return true}
}
registerProcessor('world-low',Low);
