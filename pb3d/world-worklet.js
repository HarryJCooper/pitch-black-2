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
class Late extends AudioWorkletProcessor{
  constructor(o){super();const {wasm,parts,late,near}=o.processorOptions;if(!LATE){const m=new WebAssembly.Instance(new WebAssembly.Module(wasm),{}).exports;m._initialize?.();m.tails_init();LATE={m,of:null,see(){if(this.of!==m.memory.buffer){const b=this.of=m.memory.buffer,F=(p,n)=>new Float32Array(b,p.value,n);this.in=F(m.in,640);this.out=F(m.out,256);this.ir=F(m.ir_in,16384);this.near=F(m.n_in,128);this.info=new Int32Array(b,m.load_info.value,4)}return this}}}
    this.m=LATE.m;this.parts=parts;this.id=this.m.room_open(...[0,1,2,3,4].map(i=>parts[i]?.[0].length||0),late);if(near)this.m.near_open(this.id,near);this.at=[];this.take(1e3,1024);
    /* A new sound is made known by samples, not by message: its number, whose it is (1 yours, 0 somebody else's) and its first settings, on an input beside its own, again and again for a while.
       1 is the end. A list is about one sound: its place, its number, and what is to change, each with which, how much and whether at once. Without any changes the place is given back. What comes before its sound waits for it */
    this.who=[];this.wait=[];this.port.onmessage=({data:d})=>{if(this.end)return;if(d===1){this.m.room_close(this.id);this.end=1}else if(this.who[d[0]]===d[1])this.told(d);else this.wait.push(d)}}
  told(d){const {m,at}=this,k=d[0];if(!(at[k]>=0))return;if(d.length<3){m.sound_close(at[k]);at[k]=-1}else for(let i=2;i<d.length;i+=3)m.sound_set(at[k],d[i],d[i+1],d[i+2])}
  meet(k,x){const {m,at}=this;if(at[k]>=0)m.sound_close(at[k]);const s=at[k]=m.sound_open(this.id,x[1]);this.who[k]=x[0];if(s<0)return;for(let i=0;i<10;i++)m.sound_set(s,i,x[2+i],1);
    if(this.wait.length){const w=this.wait;this.wait=[];for(const d of w)if(d[0]===k&&d[1]===x[0])this.told(d);else if(d[0]!==k)this.wait.push(d)}}
  /* take in up to so many pieces, stopping at any that starts later than `far` */
  take(n,far=1e9){const {m,id,parts}=this,{info,ir}=LATE.see();while(n-->0){if(!m.room_load_next(id)){this.parts=null;return}const [c,at,k]=info;if(at>=far)return;if(k)for(let e=0;e<2;e++){const x=parts[c][e],a=Math.max(0,-at),b=Math.min(k,x.length-at);ir.fill(0,e*k,e*k+k);if(b>a)ir.set(x.subarray(at+a,at+b),e*k+a)}m.room_load_step(id)}}
  process(ins,[o]){if(this.end)return false;const [p,q,d]=ins,{m,id,at}=this,L=LATE.see(),x=L.in;let on=false;for(let i=0;i<4;i++){const c=(i<2?p:q)[i&1];if(c){x.set(c,i*128);on=true}else x.fill(0,i*128,i*128+128)}
    if(d[0]){const a=d[0],b=d[1]||a;for(let n=0;n<128;n++)x[512+n]=.5*(a[n]+b[n]);on=true}else x.fill(0,512,640);
    if(ins.length>3){const N=(ins.length-3)/2;for(let k=0;k<N;k++){const l=ins[3+N+k][0];if(l&&l[0]&&l[0]!==this.who[k])this.meet(k,l)}}
    for(let k=0;k<at.length;k++)if(at[k]>=0){const c=ins[3+k][0];if(c){L.near.set(c);on=true}m.sound_run(at[k],c?0:1)}
    if(this.parts){if(turn!==currentFrame){turn=currentFrame;left=2}if(on)this.take(4);else if(left>0){left--;this.take(1)}while(this.parts&&m.room_need(id))this.take(1)}
    if(m.room_run(id)){const y=L.out;o[0].set(y.subarray(0,128));o[1].set(y.subarray(128))}return true}
}
registerProcessor('world-late',Late);
