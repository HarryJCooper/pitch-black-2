/* pb3d traced, audio thread: the single arrivals of one sound. Each is read out of the same second of memory at its own distance, and that distance moves smoothly as you walk, so its pitch and its place among the others are right */
const LEN=65536,MASK=LEN-1,TAPS=16,FINE=256,SINC=(()=>{const t=new Float32Array((FINE+2)*TAPS);for(let f=0;f<=FINE;f++)for(let k=0;k<TAPS;k++){const u=k-TAPS/2+1-f/FINE,w=Math.abs(u)<TAPS/2?.5+.5*Math.cos(Math.PI*u/(TAPS/2)):0;t[f*TAPS+k]=w*(Math.abs(u)<1e-9?1:Math.sin(Math.PI*u)/(Math.PI*u))}return t})();
registerProcessor('pb3d-traced',class extends AudioWorkletProcessor{
  constructor({processorOptions:{n,heads}}){super();Object.assign(this,{n,heads,at:0,ear:null,t:0,P:new Float64Array(3),V:new Float64Array(3),speed:new Float64Array(3),ring:new Float32Array(LEN),e:new Float32Array(6*n),go:new Float32Array(6*n),was:new Float32Array(2*n).fill(-1),lp:new Float32Array(2*n),y:new Float32Array(128)});
    this.k=[500,2000].map(f=>1-Math.exp(-2*Math.PI*f/sampleRate));
    this.port.onmessage=({data:m})=>{if(!m){this.end=1;return}this.go.set(m.subarray(4));this.told(m)}}
  /* Places come some sixty times a second, a little early or late. Each carries the time it was true, and from them we keep where the head is and how fast it goes, so that between two of them it goes on walking. Taken as steps they would be sixty small jumps in pitch a second */
  told(m){const t=m[0],{P,V}=this,gap=t-this.t;let far=0;for(let c=0;c<3;c++)far=Math.max(far,Math.abs(m[1+c]-P[c]-V[c]*gap));
    if(!this.ear||far>1){P.set(m.subarray(1,4));V.fill(0);this.speed.fill(0);this.ear=P.slice();this.e.set(this.go);this.was.fill(-1)}else if(gap>0)for(let c=0;c<3;c++){const g=gap>.2?0:V[c],q=P[c]+g*gap,e=m[1+c]-q;P[c]=q+.35*e;V[c]=g+.08*e/Math.max(gap,.01)}this.t=t}
  process([inp],out){if(this.end)return false;const x=inp[0],R=this.ring,B=128;for(let i=0;i<B;i++)R[this.at+i&MASK]=x?x[i]:0;
    if(this.ear){const {n,e,go,was,lp,y}=this,dt=B/sampleRate,[ka,kb]=this.k,O=out[0];
      const late=Math.min(.1,currentTime-this.t),W=60;for(let c=0;c<3;c++){const V=late<.1?this.V[c]:0;this.speed[c]+=dt*W*(W*(this.P[c]+this.V[c]*late-this.ear[c])+2*(V-this.speed[c]));this.ear[c]+=dt*this.speed[c]}
      const s=1-Math.exp(-dt/.03);for(let i=0;i<n;i++){const o=6*i;for(let c=0;c<6;c++)e[o+c]+=s*(go[o+c]-e[o+c]);let X=e[o]-this.ear[0],Y=e[o+1]-this.ear[1],Z=e[o+2]-this.ear[2];const g0=e[o+3],g1=e[o+4],g2=e[o+5];
        const r=Math.sqrt(X*X+Y*Y+Z*Z),d1=Math.min(LEN-256,r/343*sampleRate),a1=1/Math.max(.3,r);let d=was[2*i],a=was[2*i+1];if(d<0){d=d1;a=a1}was[2*i]=d1;was[2*i+1]=a1;if(g0+g1+g2<1e-5)continue;
        const dd=(d1-d)/B,da=(a1-a)/B;let l=lp[2*i],m=lp[2*i+1];
        for(let j=0;j<B;j++){d+=dd;a+=da;const p=this.at+j-d,q=Math.floor(p),fr=(p-q)*FINE,fi=fr|0,ff=fr-fi,t=fi*TAPS;let v=0;for(let k=0;k<TAPS;k++)v+=R[q-TAPS/2+1+k&MASK]*(SINC[t+k]+ff*(SINC[t+TAPS+k]-SINC[t+k]));
          l+=ka*(v-l);m+=kb*(v-m);y[j]=a*(g0*l+g1*(m-l)+g2*(v-m))}
        lp[2*i]=l;lp[2*i+1]=m;if(i<this.heads)out[i+1][0].set(y);else{const u=1/Math.max(r,1e-3);X*=u;Y*=u;Z*=u;for(let j=0;j<B;j++){const v=y[j];O[0][j]+=v;O[1][j]+=v*X;O[2][j]+=v*Y;O[3][j]+=v*Z}}}}
    this.at=this.at+B&MASK;return true}
});
