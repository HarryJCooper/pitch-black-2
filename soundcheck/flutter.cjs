/* Do a room's echoes come back at an even beat? That is a flutter, and it is loudest behind footsteps and taps.
   For every room the game sets: how strongly the echo's own level repeats at one spacing (0 none, 1 perfectly), and that spacing.
   node soundcheck/flutter.cjs [engine.js] */
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
const s=fs.readFileSync(process.argv[2]||path.join(root,'engine.js'),'utf8'),i=s.indexOf('/* What a room is made of'),j=s.indexOf('function setRoom(');
const E=new Function('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),PBHRTF={};'+s.slice(i,j)+';return{impulse,exaggerate}')();
const SR=48000,ctx={sampleRate:SR,createBuffer:(c,n,sr)=>{const d=[new Float32Array(n),new Float32Array(n)];return{sampleRate:sr,getChannelData:i=>d[i]}}};
const rooms=new Map();for(const f of fs.readdirSync(root).filter(f=>/^(game|epic-part-.)\.js$/.test(f)))for(const m of fs.readFileSync(path.join(root,f),'utf8').matchAll(/(?:room:\[|setRoom\()\s*([\d.]+),\s*([\d.]+),\s*(\d+),\s*([\d.]+)\s*[\])]/g))rooms.set(m.slice(1,5).join(),f);
function flutter(x){
  // above 1 kHz only: that is where a flutter is heard, and a small room's hum has a beat of its own
  for(let p=0;p<3;p++){const y=new Float32Array(x.length);let l=0;const c=1-Math.exp(-2*Math.PI*1000/SR);for(let i=0;i<x.length;i++){l+=(x[i]-l)*c;y[i]=x[i]-l;}x=y;}
  const st=48,n=Math.min(Math.floor(x.length/st),700),e=new Float64Array(n);               // level every millisecond
  for(let k=0;k<n;k++){let q=0;for(let m=0;m<st;m++)q+=x[k*st+m]**2;e[k]=Math.sqrt(q/st);}
  const w=25,r=Array.from(e,(v,k)=>{let a=0,c=0;for(let m=Math.max(0,k-w);m<=Math.min(n-1,k+w);m++){a+=e[m];c++;}return a?v/(a/c)-1:0;});  // against its own surroundings
  let end=n;while(end>1&&e[end-1]<Math.max(...e)*.01)end--;
  let all=0;for(let k=3;k<end;k++)all+=r[k]**2;let best=0,lag=0;for(let L=15;L<Math.min(220,end*.6);L++){let a=0;for(let k=3;k+L<end;k++)a+=r[k]*r[k+L];const c=a/all;if(c>best){best=c;lag=L;}}
  return[best,lag];
}
const out=[];for(const [k,f] of rooms){const spec=E.exaggerate(...k.split(',').map(Number));if(!spec[1])continue;const b=E.impulse(ctx,...spec),[c,l]=flutter(b.getChannelData(0));out.push([c,l,k,f,spec.map(v=>+v.toFixed(3)).join(' ')]);}
out.sort((a,b)=>b[0]-a[0]);for(const o of out.slice(0,14))console.log(o[0].toFixed(2),String(o[1]).padStart(4)+' ms ',o[2].padEnd(22),o[3].padEnd(16),o[4]);
console.log(out.length,'rooms; repeating above 0.2:',out.filter(o=>o[0]>.2).length,'; middle',out[out.length>>1][0].toFixed(2));
