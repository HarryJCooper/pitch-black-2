/* Is anything in plain sight too quiet?
     node soundcheck/sight.cjs WORLD_JS MAPS.json [push]
   MAPS.json: {name: world}, as given to PBSpace.Space (see maps.cjs). WORLD_JS is the engine's pb3d/world.js.
   For each map this works out for itself where there is air: inside the rooms, or the `cover` rectangles, clear of everything standing in them.
   Then it puts an ear in up to 40 places and a steady sound in every other place it can see, and asks the engine what arrives.
   In plain sight nothing may be lost but distance and air. A loss over 6 dB, or over 10 dB between two steps 20 cm apart, is a fault. */
const fs=require('fs'),vm=require('vm');
const [,,W,M,push='1']=process.argv,ctx=vm.createContext({console,setTimeout,Math,performance});
vm.runInContext(fs.readFileSync(W,'utf8').split('const PBWorld=')[0],ctx);const Space=vm.runInContext('PBSpace.Space',ctx),maps=JSON.parse(fs.readFileSync(M));
const K=.6+.7*push,air=l=>.02*K*l;let seed=1;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;let bad=0;
for(const [name,world] of Object.entries(maps)){
  seed=7;const {rooms={},doors=[],props=[],cover,curves=[]}=world;if(world.test){for(const [k,f] of Object.entries(world.test))rooms[k].test=vm.runInContext('('+f+')',ctx)}
  const s=new Space(world,+push),A=(cover?cover.map(([a,b,c,d])=>({x:[Math.min(a,b),Math.max(a,b)],z:[Math.min(c,d),Math.max(c,d)]})):s.rooms);
  // where there is air, with a margin from every wall. With cover the rectangles run into each other, so a point near one's edge may be deep inside another
  const inA=(r,x,z,m)=>r.round?((x-(r.x[0]+r.x[1])/2)/((r.x[1]-r.x[0])/2-m))**2+((z-(r.z[0]+r.z[1])/2)/((r.z[1]-r.z[0])/2-m))**2<1:x>r.x[0]+m&&x<r.x[1]-m&&z>r.z[0]+m&&z<r.z[1]-m;
  const solid=(x,z,m)=>s.props.some(p=>x>p.x[0]-m&&x<p.x[1]+m&&z>p.z[0]-m&&z<p.z[1]+m)||s.doors.some(d=>x>d.box.x[0]-m&&x<d.box.x[1]+m&&z>d.box.z[0]-m&&z<d.box.z[1]+m);
  const R=[[0,0],...[0,1,2,3,4,5,6,7].map(k=>[Math.cos(k*Math.PI/4),Math.sin(k*Math.PI/4)])],free=(x,z,m=.35)=>cover?R.every(([a,b])=>A.some(r=>inA(r,x+a*m,z+b*m,0)))&&!solid(x,z,m)?1:0:solid(x,z,m)?0:1+A.findIndex(r=>inA(r,x,z,m));
  const P=[];for(const o of (s.edges||[]).filter(o=>o.wall))for(const k of [2,4,6,8,10,14])for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=o.x+i*k,z=o.z+j*k,f=free(x,z);if(f)P.push({x,z,f,line:true})}for(const r of A){const n=Math.min(60,Math.max(8,Math.round((r.x[1]-r.x[0])*(r.z[1]-r.z[0])/3)));for(let i=0;i<n;i++){const x=r.x[0]+rnd()*(r.x[1]-r.x[0]),z=r.z[0]+rnd()*(r.z[1]-r.z[0]),f=free(x,z);if(f)P.push({x,z,f})}}
  const sees=(a,b)=>{if(a.f!==b.f)return false;const l=Math.hypot(a.x-b.x,a.z-b.z),n=Math.ceil(l/.15);for(let i=1;i<n;i++)if(free(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n)!==a.f)return false;return true};
  const lost=(t,q,l)=>{const r=s.route(t,q);if(!r)return 99;return r.loss[1]-air(l)+20*Math.log10(Math.max(1,r.len)/Math.max(1,l))};
  let n=0,over=0,worst=[],jump=0,J=null;const E=P.map(p=>[rnd(),p]).sort((a,b)=>a[0]-b[0]-(a[1].line&&!b[1].line?.3:0)+(b[1].line&&!a[1].line?.3:0)).slice(0,40).map(p=>p[1]);
  for(const e of E){const t=s.from({x:e.x,z:e.z});for(const q of P){const l=Math.hypot(q.x-e.x,q.z-e.z);if(q===e||l<.5||l>40||!sees(e,q))continue;n++;const d=lost(t,{x:q.x,z:q.z},l);if(d>6){over++;worst.push([+d.toFixed(0),[e.x,e.z,q.x,q.z].map(v=>+v.toFixed(1))])}
      // walk the sound 20 cm on, still in sight
      const o={x:q.x+.14,z:q.z+.14};o.f=free(o.x,o.z);if(sees(e,o)){const g=Math.abs(lost(t,o,Math.hypot(o.x-e.x,o.z-e.z))-d);if(g>jump){jump=g;J=[e.x,e.z,q.x,q.z].map(v=>+v.toFixed(1))}}}}
  worst.sort((a,b)=>b[0]-a[0]);if(over||jump>10)bad++;
  console.log(`${over||jump>10?'FAULT':'ok   '} ${name.slice(0,34).padEnd(34)} ${n} pairs in plain sight, ${over} too quiet${n?` (${(100*over/n).toFixed(1)}%)`:''}, biggest jump ${jump.toFixed(1)} dB ${worst.length?'worst dB, ear x z, sound x z: '+JSON.stringify(worst.slice(0,2)):''}`)}
console.log(bad?`${bad} of ${Object.keys(maps).length} maps have sounds in plain sight that go quiet`:`all ${Object.keys(maps).length} maps clear`);process.exitCode=bad?1:0;
