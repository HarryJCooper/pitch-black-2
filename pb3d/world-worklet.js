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
