/* A click and the room's answer must never be heard as two sounds.
     node soundcheck/clicks.cjs PB3D_FOLDER OUT [MAPS.json ...]      then   python3 soundcheck/clicks.py OUT
   Clicks everywhere: made-up rooms from a cupboard to a yard, round rooms, domes, a long tunnel, and places picked at random in each map given.
   The player's own click, an expert's, and somebody else's near and far. Keeps the sound of each, and writes down the background's volume all the while.
   Harry on the first version, 29 Dec 2026: "it sounds like a bad delay effect". That version has to fail this, and the one Harry chose has to pass. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [,,DIR,OUT,...MAPS]=process.argv,EASY=process.env.EASY?+process.env.EASY:undefined,EACH=+(process.env.EACH||4),type={'.js':'text/javascript','.wasm':'application/wasm'};
fs.rmSync(path.join(OUT,'clicks.json'),{force:true});fs.mkdirSync(OUT,{recursive:true});
const box=(x,z,o={})=>({x:[-x/2,x/2],z:[-z/2,z/2],high:3,wall:'plaster',floor:'wood',...o}),R=(r,o={})=>({rooms:{a:r},...o}),jobs=[];
const add=(name,world,x,z,h,o={})=>jobs.push({name,world,at:[x,z,h],o});
for(const [n,r] of Object.entries({cupboard:box(1.2,1.2),small:box(3,4),room:box(6,8),stone:box(6,8,{wall:'stone',floor:'stone'}),steel:box(4,6,{wall:'steel',floor:'steel',roof:'steel'}),hall:box(16,22,{high:8,wall:'stone',floor:'stone'}),tunnel:box(3,90,{wall:'stone',floor:'stone'}),yard:box(24,30,{high:9,wall:'stone',floor:'stone',open:'courtyard'}),big:box(40,60,{high:20,wall:'stone',floor:'stone'}),
  'round 4 m':box(4,4,{round:true,wall:'stone',floor:'stone'}),'round 12 m':box(12,12,{round:true,high:6,wall:'stone',floor:'stone'}),'round 30 m':box(30,30,{round:true,high:12,wall:'stone',floor:'stone'}),dead:box(8,8,{dead:true})})){
  const X=r.x[1],Z=r.z[1];for(const [w,x,z] of [['middle',0,0],['off middle',X*.4,Z*.3],['at a wall',0,-Z+Math.min(.5,Z*.5)]]){add(`${n}, ${w}`,R(r),x,z,0);add(`${n}, ${w}, expert`,R(r),x,z,0,{skill:1})}
  if(Z>1)for(const d of [1.5,4,12])if(Z*.9>d/2){add(`${n}, somebody ${d} m off`,R(r),0,d/2,0,{x:0,z:-d/2})}}
let sd=7;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
/* a file that is a list holds exact clicks to try again, and nothing else is tried: [{name,world,at:[x,z,heading],o:{x,z of somebody else, or skill}}] */
const EXACT=MAPS.map(M=>JSON.parse(fs.readFileSync(M))).filter(Array.isArray).flat();
if(!EXACT.length)for(const M of MAPS)for(const [name,world] of Object.entries(JSON.parse(fs.readFileSync(M))))for(let k=0;k<EACH;k++)jobs.push({name:`${path.basename(M,'.json')} ${name} #${k+1}`,world,pick:[rnd(),rnd(),rnd(),rnd()],o:k%4===3?{him:true}:k%4===2?{skill:1}:{}});
/* ECHOES=echoes-listener: the file of traced echoes in the pb3d folder, for maps whose rooms name one.
   CUES: what cues-hush.cjs wrote, with the first map file from the same game: every click where it was really made in play, 40 from each place */
if(process.env.CUES){jobs.length=0;const W=Object.entries(JSON.parse(fs.readFileSync(MAPS[0]))),B={};for(const l of fs.readFileSync(process.env.CUES,'utf8').trim().split('\n')){const r=JSON.parse(l);if(r.n==='click')(B[r.lv+r.by]||=[]).push(r)}
  for(const L of Object.values(B)){const n=Math.max(1,L.length/+(process.env.EACH||40));for(let k=0;k<L.length;k+=n){const r=L[Math.floor(k)],[name,world]=W[r.lv],his=r.by!=='me';jobs.push({name:`${name} ${r.seed}:${Math.round(r.t)} s, ${Math.hypot(r.x-r.me[0],r.z-r.me[1]).toFixed(1)} m`,world,at:[...r.me,r.h||0],o:his?{x:r.x,z:r.z,facing:r.facing,guide:true,ref:r.ref,g:r.g,wet:1}:{skill:r.skill,g:r.g,wet:1}})}}}
if(EXACT.length){jobs.length=0;jobs.push(...EXACT)}
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}
  fs.readFile(path.join(DIR,path.normalize(q.url.split('?')[0]).replace(/^\/pb3d/,'')),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
  const b=await chromium.launch(),rows=[];let next=0;
  await Promise.all([...Array(+(process.env.JOBS||2))].map(async()=>{let p=null,done=0;/* a page can't hold more than some 120 of these */
    while(next<jobs.length){const i=next++,j=jobs[i];try{if(done++%40===0){if(p)await p.close();p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://127.0.0.1:'+srv.address().port)}const r=await p.evaluate(async([j,easy,traced])=>{const world=j.world;if(world.test)for(const [k,f] of Object.entries(world.test))world.rooms[k].test=(0,eval)('('+f+')');world.doors=(world.doors||[]).map((d,i)=>({...d,...(d.kind==='door'?{open:i%2?1:.4}:{})}));
        const sr=48000,S=1.2,c=new OfflineAudioContext(2,S*sr,sr),w=await PBWorld.create(c,{push:1});if(traced){await PBWorld.echoes('pb3d/'+traced);await w.prepare(world)}w.load(world);let [x,z,h]=j.at||[0,0,0];const o={...j.o};if(easy!=null)o.easy=easy;
        if(j.pick){/* a spot with room to stand, anywhere on the map */const B=w.space.cover||w.space.rooms,ok=(x,z)=>w.space.clear(x,z)&&(!w.space.cover||w.space.cover.some(r=>x>r.x[0]+.2&&x<r.x[1]-.2&&z>r.z[0]+.2&&z<r.z[1]-.2));let [a,b1,c1,d]=j.pick,s=Math.floor(a*2147483646)+1;const rnd=()=>(s=s*16807%2147483647)/2147483647,spot=()=>{for(let i=0;i<500;i++){const r=B[Math.floor(rnd()*B.length)],x=r.x[0]+rnd()*(r.x[1]-r.x[0]),z=r.z[0]+rnd()*(r.z[1]-r.z[0]);if(ok(x,z))return[x,z]}return null};const q=spot();if(!q)return null;[x,z]=q;h=d*6.283;
          if(o.him){delete o.him;let t=null;for(let i=0;i<300&&!t;i++){const l=1+rnd()*11,g=rnd()*6.283,X=x+Math.sin(g)*l,Z=z+Math.cos(g)*l;if(ok(X,Z)&&w.space.see({x,z},{x:X,z:Z}))t=[X,Z]}if(!t)return null;o.x=t[0];o.z=t[1]}}
        w.listener(x,z,h);w.frame(1/60);let R=null,dip=0;const start=Math.round(.2*sr/128)*128/sr;
        for(let i=1;i<S*60;i++){const t=Math.round(i*sr/60/128)*128/sr;if(t<S)c.suspend(t).then(()=>{if(!R&&t>=start-1e-6)R={...w.click(o),t};w.frame(1/60);if(w.bell)dip=Math.min(dip,w.bell.gain.value);c.resume()})}
        const r=await c.startRendering(),L=r.getChannelData(0),Q=r.getChannelData(1),n=L.length,O=new Float32Array(2*n);for(let i=0;i<n;i++){O[2*i]=L[i];O[2*i+1]=Q[i]}const u=new Uint8Array(O.buffer);let t='';for(let i=0;i<u.length;i+=32768)t+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
        return{t0:R.t,dip,answers:R.answers.map(a=>[+(a.wait*1000).toFixed(1),+(20*Math.log10(a.g)).toFixed(1)]),direct:o.x===undefined?0:Math.hypot(o.x-x,o.z-z),audio:btoa(t)}},[j,EASY,process.env.ECHOES]);
      if(!r)continue;const {audio,...rest}=r;fs.writeFileSync(path.join(OUT,i+'.f32'),Buffer.from(audio,'base64'));rows.push({i,name:j.name,whose:j.o.him||j.o.x!==undefined?'his':j.o.skill?'expert':'own',...rest})}catch(e){console.log('ERR',j.name,e.message.slice(0,200))}}}));
  rows.sort((a,b)=>a.i-b.i);fs.writeFileSync(path.join(OUT,'clicks.json'),JSON.stringify(rows));console.log(rows.length+' clicks');await b.close();srv.close()});
