/* world.js: a space that rings far too long to do any other way, such as an empty oil tank. Twelve delays feeding each other, each losing bass, middle and treble at its own rate.
   The louder the tank already is, the less a new sound adds, so it fills up but never runs away. */
class Tank extends AudioWorkletProcessor{
  constructor(o){super();const {T,E,size}=o.processorOptions,N=this.N=12,base=[1,1.093,1.187,1.301,1.399,1.523,1.637,1.789,1.913,2.081,2.237,2.411],w=f=>1-Math.exp(-2*Math.PI*f/sampleRate);
    this.d=base.map(b=>Math.round(b*Math.max(.017,Math.min(.06,size))*sampleRate)|1);this.b=this.d.map(n=>new Float32Array(n));this.p=new Int32Array(N);this.l1=new Float64Array(N);this.l2=new Float64Array(N);this.y=new Float64Array(N);
    this.g=this.d.map(n=>T.map(t=>Math.pow(10,-3*n/(t*sampleRate))));this.k1=w(350);this.k2=w(2600);const g=this.g.reduce((a,x)=>a+x[1],0)/N;this.out=Math.sqrt(E*(1-g*g));this.inn=1/Math.sqrt(N);this.env=0;this.cap=.05;this.port.onmessage=()=>this.end=1}
  process([i],[o]){if(this.end)return false;const x=i[0],{N,b,d,p,l1,l2,y,g,k1,k2,out,inn}=this,L=o[0],R=o[1];if(!x&&this.env<1e-13)return true;let e=0;const duck=1/(1+this.env/this.cap);
    for(let n=0;n<128;n++){let sum=0;for(let j=0;j<N;j++){const v=b[j][p[j]];l1[j]+=k1*(v-l1[j]);l2[j]+=k2*(v-l2[j]);sum+=y[j]=l1[j]*g[j][0]+(l2[j]-l1[j])*g[j][1]+(v-l2[j])*g[j][2]}
      const f=sum*2/N,q=x?x[n]*inn*duck:0;let a=0,c=0;for(let j=0;j<N;j++){const v=y[j];a+=j&1?-v:v;c+=j&2?-v:v;b[j][p[j]]=(v-f)+(j%3?q:-q)+1e-20;if(++p[j]===d[j])p[j]=0}
      L[n]=a*out;R[n]=c*out;e+=L[n]*L[n]}
    this.env+=.05*(e/128-this.env);return true}
}
registerProcessor('world-tank',Tank);
