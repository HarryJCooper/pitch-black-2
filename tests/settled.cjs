/* The first sound in a place sounds as it would a second later. The walls used to be still on their way there from wherever they had been, so the first echoes were wrong, and not the same way each time. node tests/settled.cjs */
const {chromium}=require('./pw.cjs'),http=require('http'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<script src="/pb3d/pb3d.js"></script><script src="/pb3d/world.js"></script>');fs.readFile(path.join(root,path.normalize(p)),(e,b)=>{r.writeHead(e?404:200,{'content-type':type[path.extname(p)]||'application/octet-stream'});r.end(b)})});
srv.listen(0,'127.0.0.1',async()=>{const b=await chromium.launch({headless:true}),p=await b.newPage();let bad=0;p.on('pageerror',e=>{console.error(e.stack);process.exitCode=1});await p.goto('http://127.0.0.1:'+srv.address().port+'/');
  /* each has a wall or two within .6 m of where the engine starts them, which is where they slide */
  for(const [name,x,z,high] of [['a small room',5.6,6.4,3.2],['a corridor',5.5,14,3.4],['a low cellar',6.3,5.7,3]]){
    const out=await p.evaluate(async([X,Z,high])=>{const LATER=376*128,play=async late=>{const c=new OfflineAudioContext(2,LATER+24000,48000),w=await PBWorld.create(c,{push:0});w.load({rooms:{a:{x:[0,X],z:[0,Z],high,wall:'brick',floor:'stone'}},doors:[],listener:{x:X/2,z:Z/2,h:0}});for(let i=0;i<4;i++)w.frame(1/60);
        const k=c.createBuffer(1,128,48000);k.getChannelData(0)[0]=1;const s=w.play(k,{x:X/2+1,z:Z/2+1.2,y:1.5,ref:1,g:1,delay:.02+late/48000});s.node.onended=null;s.end=()=>{};for(let i=0;i<4;i++)w.frame(1/60);
        const r=await(c.suspend(.005).then(()=>setTimeout(()=>c.resume(),200)),c.startRendering());return r.getChannelData(0).slice(late,late+7200)};
      const a=await play(0),b=await play(LATER);let d=0,e=0;for(let i=0;i<a.length;i++){d+=(a[i]-b[i])**2;e+=b[i]**2}return 10*Math.log10(d/e+1e-20)},[x,z,high]);
    const ok=out<-60;bad+=!ok;console.log(ok?'ok   ':'FAIL ',name,out.toFixed(0)+' dB apart')}
  await b.close();srv.close();if(bad)process.exitCode=1});
