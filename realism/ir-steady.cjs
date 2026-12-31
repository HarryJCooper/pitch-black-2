/* One click through any place in pb3d/world.js, as a wav, so it can be put beside a real room.
     node realism/ir.cjs PLACES.json OUTDIR
   PLACES: {"name": {"world": {rooms, doors...}, "from": {x,z,y}, "ear": {x,z,h}, "part": "all" | "straight" | "wet" | "late", "push": 1, "secs": 6}}
   {"walk": [x,z] metres a second, "tone": 1000} instead plays a steady note while the listener walks.
   straight is the sound itself with no room. wet leaves that out. late is the room's long reverberation alone, without the first echoes. */
'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),root=process.env.ROOT||path.join(__dirname,'..'),{chromium}=require('../tests/pw.cjs');
const [,,file,out='.']=process.argv,types={'.html':'text/html','.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<script src="/pb3d/pb3d.js"></script><script src="/pb3d/world.js"></script>');
  fs.readFile(path.join(root,path.normalize(p)),(e,b)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(p)]||'application/octet-stream'});r.end(b)})});
const wav=(ch,sr)=>{const n=ch[0].length,b=Buffer.alloc(58+n*ch.length*4);b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(18,16);b.writeUInt16LE(3,20);b.writeUInt16LE(ch.length,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*4*ch.length,28);b.writeUInt16LE(4*ch.length,32);b.writeUInt16LE(32,34);b.write('fact',38);b.writeUInt32LE(4,42);b.writeUInt32LE(n,46);b.write('data',50);b.writeUInt32LE(n*4*ch.length,54);
  for(let i=0;i<n;i++)for(let c=0;c<ch.length;c++)b.writeFloatLE(ch[c][i],58+(i*ch.length+c)*4);return b};
srv.listen(0,'127.0.0.1',async()=>{const b=await chromium.launch({headless:true}),p=await b.newPage();p.on('pageerror',e=>{console.error(e.stack);process.exitCode=1});p.on('console',m=>console.log(m.text()));await p.goto('http://127.0.0.1:'+srv.address().port+'/',{timeout:240000});fs.mkdirSync(out,{recursive:true});
  let n=0;for(const [name,o] of Object.entries(JSON.parse(fs.readFileSync(file)))){if(++n%50===0)await p.reload(); /* a page can only hold so many sound engines */
    const s=await p.evaluate(async o=>{const sr=48000,secs=o.secs||6,run=async part=>{const c=new OfflineAudioContext(2,sr*secs,sr),w=await PBWorld.create(c,{push:o.push??1,seats:true});w.load({...o.world,people:o.people,listener:o.ear});
        if(part==='late')w.voice=(f=>function(){const v=f.call(this);v.g.disconnect();return v})(w.voice);
        for(let i=0;i<4;i++)w.frame(1/60);const k=c.createBuffer(1,128,sr);k.getChannelData(0)[0]=1;const s=w.play(k,{ref:1,g:1,delay:.02,...o.from,...(part==='straight'?{echo:0,wet:0}:{})});s.node.onended=null;s.end=()=>{};for(let i=0;i<4;i++)w.frame(1/60);const r=await (c.suspend(.005).then(()=>setTimeout(()=>c.resume(),60)),c.startRendering());return[Array.from(r.getChannelData(0)),Array.from(r.getChannelData(1))]};
      if(o.walk){ /* a steady note while the listener walks: anything that is not the note is a fault in how things move */
        const c=new OfflineAudioContext(2,sr*secs,sr),w=await PBWorld.create(c,{push:o.push??1,seats:true}),k=c.createBuffer(1,sr*secs,sr),d=k.getChannelData(0);w.load({...o.world,listener:o.ear});for(let i=0;i<d.length;i++)d[i]=.3*Math.sin(2*Math.PI*o.tone*i/sr);
        w.play(k,{ref:1,g:1,wet:0,...o.from});let t=0;const step=()=>{t+=1/60;w.listener(o.ear.x+o.walk[0]*t,o.ear.z+o.walk[1]*t,o.ear.h);w.frame(1/60);if(t<secs-.1)c.suspend(t).then(step);c.resume()};c.suspend(0).then(step);const r=await c.startRendering();return[Array.from(r.getChannelData(0)),Array.from(r.getChannelData(1))]}
      if(o.part!=='wet')return run(o.part||'all');const [a,d]=[await run('all'),await run('straight')];return a.map((x,c)=>x.map((v,i)=>v-d[c][i]))},o);
    fs.writeFileSync(path.join(out,name+'.wav'),wav(s,48000));console.log(name)}
  await b.close();srv.close()});
