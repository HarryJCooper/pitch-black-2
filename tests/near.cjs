/* A big traced room holds two starts traced with somebody close by (they begin at once) and two from far off. Is the right one heard, and does walking away move smoothly from one to the other?
   node tests/near.cjs [ENGINE_ROOT] */
const {chromium}=require('./pw.cjs'),http=require('http'),fs=require('fs'),path=require('path'),root=path.resolve(process.argv[2]||path.join(__dirname,'..')),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}fs.readFile(path.join(root,path.normalize(q.url.split('?')[0])),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>{console.log('ERR',e.message);process.exitCode=1});await p.goto('http://127.0.0.1:'+srv.address().port);
 const r=await p.evaluate(async()=>{const sr=48000,n=19680,m=90000,pcm=new Int16Array((4*n+m)*2);let s=1;const rnd=()=>(s=s*16807%2147483647)/1073741824-1,parts=[];let at=0;
  /* close by: from 6 ms on. Far off: nothing before 60 */
  for(let i=0;i<5;i++){const k=i<4?n:m,on=(i<2?.006:.06)*sr;parts.push([at*4,k,.002,.004])/* a file is played as loud as it is, so it must be as faint as an echo */;for(let j=0;j<k;j++)for(let c=0;c<2;c++)pcm[(at+j)*2+c]=j<on?0:12000*rnd()*Math.exp(-6.9*j/sr/1.5);at+=k}
  PBWorld.keepEchoes({rate:sr,rooms:{hall:{parts,away:[2.2,20]}}},pcm.buffer);
  const map=echo=>({rooms:{a:{x:[-9,9],z:[-30,4],high:12,wall:{soak:[.97,.97,.97],stop:[30,40,50]},floor:'carpet',secs:1.5,echo}}});
  const one=async d=>{const c=new OfflineAudioContext(2,sr*.6,sr),k=c.createBuffer(1,64,sr);k.getChannelData(0)[0]=1;const w=await PBWorld.create(c,{push:0});w.load(map('hall'));w.listener(0,0,0);for(let i=0;i<4;i++)w.frame(1/60);const s=w.play(k,{ref:1,g:1,delay:.02,x:0,z:-d,y:1.5,echo:0});s.node.onended=null;s.end=()=>{};for(let i=0;i<4;i++)w.frame(1/60);
   c.suspend(.01).then(()=>setTimeout(()=>c.resume(),80));const y=await c.startRendering(),x=y.getChannelData(0);let i=0,t=0;x.forEach((v,j)=>{if(Math.abs(v)>t){t=Math.abs(v);i=j}});const e=(a,b)=>{let q=1e-20;for(let j=i+a*48;j<i+b*48;j++)q+=x[j]**2;return 10*Math.log10(q)};return[e(12,45),e(70,103)]};
  /* a hiss walked from 1.5 to 26 metres off, every 20 ms */
  const walk=async()=>{const S=12,c=new OfflineAudioContext(2,sr*S,sr),k=c.createBuffer(1,sr*S,sr),d=k.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=.2*rnd();const w=await PBWorld.create(c,{push:1});w.load(map('hall'));w.listener(0,0,0);w.frame(1/60);const s=w.play(k,{ref:1,g:1,x:0,z:-1.5,y:1.5});s.node.onended=null;
   for(let t=1/60;t<S-.05;t+=1/60)c.suspend(Math.ceil(t*sr/128)*128/sr).then(()=>{s.z=-(1.5+Math.max(0,t-1)*2.4);w.frame(1/60);c.resume()});const y=(await c.startRendering()).getChannelData(0),L=[];for(let i=sr;i+4800<y.length-4800;i+=2400){let e=0;for(let j=i;j<i+4800;j++)e+=y[j]**2;L.push(10*Math.log10(e+1e-20))}return Math.max(...L.slice(1).map((v,i)=>Math.abs(v-L[i])))};
  return{near:await one(2),mid:await one(7),far:await one(22),step:await walk()}});
 const gap=k=>r[k][0]-r[k][1];console.log(Object.entries(r).map(([k,v])=>k+' '+[].concat(v).map(x=>x.toFixed(1)).join(' ')).join(', '));
 const ok=gap('near')>0&&gap('near')>gap('mid')&&gap('mid')>gap('far')&&gap('far')<gap('near')-10&&r.step<2;console.log(ok?'ok':'WRONG');if(!ok)process.exitCode=1;await b.close();srv.close()});
