/* Does a tank ring smoothly, or can one path round it be heard coming back at an even beat?   node tests/tank.cjs [ENGINE_ROOT]
   How strongly the ring matches itself 9 to 100 ms later, 1 being a perfect copy, in tanks of four sizes, and that it dies at the rate asked for. */
const fs=require('fs'),path=require('path'),root=process.argv[2]||path.join(__dirname,'..'),sr=48000;let Tank;
new Function('AudioWorkletProcessor','registerProcessor','sampleRate',fs.readFileSync(path.join(root,'pb3d/world-worklet.js'),'utf8'))(class{constructor(){this.port={}}},(n,k)=>{if(n==='world-tank')Tank=k},sr);
let bad=0;for(const [size,T] of [[.017,[5,4,1.5]],[.0246,[7,4.6,1.5]],[.0389,[24,15,3.5]],[.055,[24,15,3.5]]]){
  const t=new Tank({processorOptions:{T,E:.64,size}}),x=new Float32Array(128),n=sr*4,y=[new Float32Array(n),new Float32Array(n)];x[0]=1;
  for(let i=0;i+128<=n;i+=128){t.process([[x]],[[y[0].subarray(i,i+128),y[1].subarray(i,i+128)]]);x[0]=0}
  /* the treble only, 900 Hz up, where a beat is heard */
  const k=Math.exp(-2*Math.PI*900/sr);let most=0,when=0;const h=y.map(v=>{let l=0,m=0;return v.map(s=>{l+=(1-k)*(s-l);const a=s-l;m+=(1-k)*(a-m);return a-m})}),a=Math.round(.025*sr),z=a+Math.round(.35*sr),all=h.reduce((e,v)=>{for(let i=a;i<z;i++)e+=v[i]*v[i];return e},0);
  for(let d=Math.round(.009*sr);d<.1*sr;d++){let e=0;for(const v of h)for(let i=a;i<z;i++)e+=v[i]*v[i+d];if(Math.abs(e/all)>most){most=Math.abs(e/all);when=d/sr*1000}}
  const E=(p,q)=>{let e=0;for(let i=p*sr;i<q*sr;i++)e+=y[0][i]**2+y[1][i]**2;return 10*Math.log10(e)},low=(E(1,2)-E(3,4))/2,ring=60/low,no=most>.1||ring<.8*T[1]||ring>1.35*T[0];bad+=no;
  console.log(('walls '+(size*343).toFixed(1)+' m apart').padEnd(22),'matches itself',most.toFixed(3),'at',when.toFixed(1),'ms, rings',ring.toFixed(1),'s',no?'  WRONG':'')}
console.log(bad?bad+' wrong':'ok');process.exitCode=bad?1:0;
