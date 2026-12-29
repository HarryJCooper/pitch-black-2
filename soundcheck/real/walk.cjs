/* A real scene played again through the engine: the dry voices, everyone where they really were.  node walk.cjs ENGINE_ROOT JOBS.json OUTDIR
   JOBS: {"name": {"path": {step, ears, talkers}, "dry": ["0.f32", ...], "world": {...}, "secs": 20, "push": 0}}. Voices are raw 48 kHz floats. */
'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),[,,ROOT,file,out]=process.argv,{chromium}=require(path.join(path.resolve(ROOT),'tests/pw.cjs'));
const J=JSON.parse(fs.readFileSync(file)),types={'.html':'text/html','.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{const p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<script src="/pb3d/pb3d.js"></script><script src="/pb3d/world.js"></script>');
  if(q.method==='POST'){const b=[];q.on('data',d=>b.push(d));q.on('end',()=>{fs.writeFileSync(path.join(out,path.basename(p)),Buffer.concat(b));r.end()});return}
  const f=p.startsWith('/dry/')?path.join(path.dirname(file),path.basename(p)):path.join(path.resolve(ROOT),path.normalize(p));fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(p)]||'application/octet-stream'});r.end(b)})});
srv.listen(0,'127.0.0.1',async()=>{fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({headless:true}),p=await b.newPage();p.on('pageerror',e=>{console.error(e.stack);process.exitCode=1});await p.goto('http://127.0.0.1:'+srv.address().port+'/');
  for(const [name,o] of Object.entries(J)){await p.evaluate(async([name,o])=>{const sr=48000,c=new OfflineAudioContext(2,Math.round(sr*o.secs),sr),w=await PBWorld.create(c,{push:o.push??0}),P=o.path,at=(L,t)=>L[Math.min(L.length-1,Math.round(t/P.step))];
      const e=at(P.ears,0);w.load({...o.world,listener:{x:e.x,z:e.z,h:e.h}});const S=[];
      for(let i=0;i<o.dry.length;i++){const d=new Float32Array(await(await fetch('/dry/'+o.dry[i])).arrayBuffer()),k=c.createBuffer(1,d.length,sr);k.copyToChannel(d,0);const q=at(P.talkers[i],0);S.push(w.play(k,{x:q.x,z:q.z,y:q.y,g:1,ref:1,facing:q.facing}))}
      let t=0;const step=()=>{const e=at(P.ears,t);w.listener(e.x,e.z,e.h);S.forEach((s,i)=>{const q=at(P.talkers[i],t);s.x=q.x;s.z=q.z;s.y=q.y;s.facing=q.facing});w.frame(1/60);t+=1/60;if(t<o.secs-.05)c.suspend(t).then(step);c.resume()};
      c.suspend(0).then(()=>setTimeout(step,60));const r=await c.startRendering(),n=r.length,x=new Float32Array(2*n),L=r.getChannelData(0),R=r.getChannelData(1);for(let i=0;i<n;i++){x[2*i]=L[i];x[2*i+1]=R[i]}await fetch('/'+name+'.f32',{method:'POST',body:x.buffer})},[name,o]);console.log(name)}
  await b.close();srv.close()});
