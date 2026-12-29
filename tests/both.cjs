/* A sound loses the same there and back.   node tests/both.cjs [WORLD.JS]
   Between any two spots, whichever of them the ears are at. Every single way round is worked out alike from both ends, but the search may find other ways from one end than from the other.
   Found on 29 December 2026 by the sound tools: two corners in a line, a thing between two doorways. 
   Strict on what can be heard, under 55 dB down. From there to 70 dB down a few still differ, because the search drops a long clear way round early from one end and not from the other: counted apart, so that it can't get worse unseen. */
const fs=require('fs'),path=require('path'),W=process.argv[2]||path.join(__dirname,'../pb3d/world.js');global.document={currentScript:{src:'file:///x/a.js'}};global.location={href:'file:///x/'};
const Space=new Function(fs.readFileSync(W,'utf8')+';return PBSpace.Space')(),D=[],near=[],bad=[];
JSON.parse(fs.readFileSync(path.join(__dirname,'places.json'))).forEach((w,n)=>{for(const [k,f] of Object.entries(w.test||{}))w.rooms[k].test=new Function('return('+f+')')();
  const S=new Space(w,1),B=S.cover||S.rooms;let sd=11+n;const rnd=()=>(sd=sd*16807%2147483647)/2147483647,spot=()=>{for(let i=0;i<99;i++){const r=B[Math.floor(rnd()*B.length)],x=r.x[0]+rnd()*(r.x[1]-r.x[0]),z=r.z[0]+rnd()*(r.z[1]-r.z[0]);if(S.clear(x,z))return{x,z,y:1.6}}};
  const loss=(p,q)=>{const r=S.arrive(S.from({...p}),{...q}),e=[0,0];for(const s of [r.air,r.wall])if(s)for(let k=0;k<2;k++)e[k]+=10**(-s.loss[k]/10)/Math.max(.5,s.gain??s.len)**2;return e.map(v=>-10*Math.log10(v+1e-12))};
  for(let i=0;i<120;i++){const a=spot(),b=spot();if(!a||!b)continue;const x=loss(a,b),y=loss(b,a);let d=0,h=0;for(let k=0;k<2;k++){const m=Math.min(x[k],y[k]),o=Math.abs(x[k]-y[k]);if(m<70)d=Math.max(d,o);if(m<55)h=Math.max(h,o)}D.push(d);near.push(h);if(d>3)bad.push([d,n,a,b])}});
const share=(L,m)=>L.filter(d=>d>m).length/L.length*100,say=L=>`over 1 dB in ${share(L,1).toFixed(2)}%, over 3 dB in ${share(L,3).toFixed(2)}%, most ${Math.max(...L).toFixed(1)} dB`;console.log(`${D.length} pairs. There and back differ, where it can be heard: ${say(near)}\n   and down to 70 dB: ${say(D)}`);
for(const [d,n,a,b] of bad.sort((x,y)=>y[0]-x[0]).slice(0,5))console.log(`   ${d.toFixed(1)} dB  place ${n}  ${a.x.toFixed(2)},${a.z.toFixed(2)} and ${b.x.toFixed(2)},${b.z.toFixed(2)}`);
const ok=share(near,1)<=1&&share(near,3)<=.2&&share(D,3)<=.8;console.log(ok?'ok':'wrong');process.exit(ok?0:1);
