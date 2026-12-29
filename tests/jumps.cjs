/* Does a sound's loudness or direction jump as you walk?   node tests/jumps.cjs [ENGINE_ROOT] [WORST]
   Walks at random through twelve places with doors, water and things in the way, 4 cm a step, and counts sudden changes.
   Shared out between four processes, about a minute. WORST lists that many of the worst, with where they are. */
'use strict';
const vm=require('vm'),fs=require('fs'),path=require('path'),{fork}=require('child_process'),root=process.argv[2]||path.join(__dirname,'..'),show=+(process.argv[3]||0),PARTS=4;
if(process.env.PART===undefined){const all={n:0,J:[0,0,0,0],A:0,worst:[],ms:0};let left=PARTS;
  for(let i=0;i<PARTS;i++){const c=fork(__filename,process.argv.slice(2),{env:{...process.env,PART:i}});c.on('message',m=>{all.n+=m.n;all.J=all.J.map((v,j)=>v+m.J[j]);all.A+=m.A;all.ms+=m.ms;all.worst.push(...m.worst)});
    c.on('exit',code=>{if(code)process.exitCode=1;if(--left)return;const k=v=>(1000*v/all.n).toFixed(2);
      console.log(`${all.n} steps of 4 cm. Out of every 1000, the loudness jumped by more than 1 dB ${k(all.J[0])}, 2 dB ${k(all.J[1])}, 4 dB ${k(all.J[2])}, 8 dB ${k(all.J[3])}; the direction by more than 20 degrees ${k(all.A)}. ${(all.ms/all.n).toFixed(2)} ms a step.`);
      all.worst.sort((a,b)=>b.d-a.d).slice(0,show).forEach(w=>console.log(JSON.stringify(w)));if(all.J[3]/all.n>.0004||all.J[2]/all.n>.0015){console.error('too many jumps');process.exitCode=1}})}
}else{
  vm.runInThisContext(fs.readFileSync(path.join(root,'pb3d/world.js'),'utf8').split('const PBWorld=')[0]);
  let seed=5,n=0,A=0;const rnd=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296,J=[0,0,0,0],worst=[],t0=Date.now();
  JSON.parse(fs.readFileSync(path.join(__dirname,'places.json'))).forEach((w,place)=>{if(place%PARTS!==+process.env.PART)return;const s=new PBSpace.Space(w,1);
    const spot=()=>{for(;;){const r=s.rooms[Math.floor(rnd()*s.rooms.length)],p={x:r.x[0]+.4+rnd()*(r.x[1]-r.x[0]-.8),z:r.z[0]+.4+rnd()*(r.z[1]-r.z[0]-.8)};if(s.clear(p.x,p.z))return p}};
    for(let k=0;k<60;k++){const q=spot();let p=spot(),g=rnd()*6.28,was=null;for(let i=0;i<150;i++){const e={x:p.x+Math.sin(g)*.04,z:p.z+Math.cos(g)*.04};if(!s.clear(e.x,e.z)){g=rnd()*6.28;continue}p=e;const a=s.arrive(s.from(e),q);if(!a.air)continue;
      const lv=[0,1,2].map(c=>10*Math.log10((10**(-a.air.loss[c]/20)/Math.max(.5,a.air.gain??a.air.len))**2+(a.wall?(10**(-a.wall.loss[c]/20)/Math.max(.5,a.wall.len))**2:0)+1e-6)),dir=Math.atan2(a.air.x-e.x,a.air.z-e.z);
      if(was){n++;if(Math.max(lv[1],was.lv[1])>=-50){const d=Math.max(...lv.map((v,c)=>Math.abs(v-was.lv[c])));[1,2,4,8].forEach((t,j)=>{if(d>t)J[j]++});let t=Math.abs(dir-was.dir)%6.283;t=Math.min(t,6.283-t);if(t>.35)A++;
        if(d>4)worst.push({d:+d.toFixed(1),place,ear:[+e.x.toFixed(4),+e.z.toFixed(4)],sound:[+q.x.toFixed(4),+q.z.toFixed(4)],from:was.lv.map(Math.round),to:lv.map(Math.round)})}}
      was={lv,dir}}}});
  process.send({n,J,A,ms:Date.now()-t0,worst},()=>process.exit(0))}
