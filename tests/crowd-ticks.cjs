/* Twenty-one steady notes at once, their strengths wandering: only sixteen keep every echo, and which ones changes all the time. Nobody may hear it change: no ticks under the notes.
     node tests/crowd-ticks.cjs [ENGINE_ROOT] */
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('./pw.cjs'),root=process.argv[2]||path.join(__dirname,'..');
const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<script src="/pb3d/pb3d.js"></script><script src="/pb3d/world.js"></script>');fs.readFile(path.join(root,path.normalize(p)),(e,b)=>{r.writeHead(e?404:200,{'content-type':({'.js':'text/javascript','.wasm':'application/wasm'})[path.extname(p)]||'application/octet-stream'});r.end(b)})});
srv.listen(0,'127.0.0.1',async()=>{const b=await chromium.launch(),p=await b.newPage();let bad=0;p.on('pageerror',e=>{console.log('ERR',e.message);bad++});await p.goto('http://127.0.0.1:'+srv.address().port);
const y=await p.evaluate(async()=>{const S=5,sr=48000,c=new OfflineAudioContext(2,sr*S,sr),w=await PBWorld.create(c,{push:0,barriers:0});w.load({rooms:{a:{x:[-6,6],z:[-9,2],high:3.5,wall:'plaster',floor:'wood'}},listener:{x:1,z:-1,h:0}});
  for(let j=0;j<21;j++){const h=c.createBuffer(1,sr*S,sr),d=h.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=.2*Math.sin(2*Math.PI*1000*i/sr+j)*(1+.5*Math.sin(i/sr*(3+j)));w.play(h,{x:-5+j*.5,z:-3-(j%4),facing:0})}
  w.frame(1/60);for(let i=1;i<S*60;i++){const t=Math.ceil(i/60*sr/128)*128/sr;if(t<S)c.suspend(t).then(()=>{w.frame(1/60);c.resume()})}
  return [...(await c.startRendering()).getChannelData(0)]});
// what is left of the notes once everything smooth is taken away: the third difference by whole periods, loudest 2 ms
const T=48,B=96;let worst=0,sum=0,n=0,at=0;for(let i=2*48000;i+B<y.length;i+=B){let e=0;for(let j=i;j<i+B;j++){e+=(y[j]-3*y[j-T]+3*y[j-2*T]-y[j-3*T])**2;sum+=y[j]**2;n++}if(e/B>worst){worst=e/B;at=i/48000}}
const d=10*Math.log10(worst/(sum/n));console.log('worst tick in a crowd '+d.toFixed(1)+' dB under it, at '+at.toFixed(2)+' s');if(!(d<-46)){bad++;console.log('WRONG')}console.log(bad?'FAILED':'ok');await b.close();srv.close();process.exitCode=bad?1:0});
