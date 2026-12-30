/* Does somebody's sound jump in loudness as they walk through a traced room?   node wander.cjs PB3D_FOLDER OUT MAPS.json ECHOES [least length, m]   then   python3 wander.py OUT [OUT2]
   You stand still; a steady hiss walks at 1.4 m a second through every traced room, straight and then across. The same walks for every engine given. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [,,DIR,OUT,MAPS,ECHOES,MIN]=process.argv,W=JSON.parse(fs.readFileSync(MAPS));fs.mkdirSync(OUT,{recursive:true});
const jobs=[],seen=new Set();for(const [t,w] of Object.entries(W))for(const [n,r] of Object.entries(w.rooms)){const a=r.x[1]-r.x[0],b=r.z[1]-r.z[0];if(!r.echo||seen.has(r.echo)||Math.max(a,b)<+(MIN||6)||Math.min(a,b)<1.5)continue;seen.add(r.echo);const one={rooms:{[n]:r}};
 for(const k of [0,1])jobs.push({name:r.echo,world:one,k,r:{x:r.x,z:r.z}})}
const type={'.js':'text/javascript','.wasm':'application/wasm'},srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}
 fs.readFile(path.join(DIR,decodeURIComponent(q.url.split('?')[0]).replace(/^\/pb3d/,'')),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch(),rows=[];let next=0;
 await Promise.all([...Array(+(process.env.JOBS||4))].map(async()=>{let p,n=0;while(next<jobs.length){const i=next++,j=jobs[i];if(n++%30===0){if(p)await p.close();p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/')}
  try{const a=await p.evaluate(async([j,ECHOES])=>{const {x,z}=j.r,m=.6,ax=x[0]+m,bx=x[1]-m,az=z[0]+m,bz=z[1]-m,long=bx-ax>bz-az,A=j.k?{x:ax,z:az}:long?{x:ax,z:(az+bz)/2}:{x:(ax+bx)/2,z:az},B=j.k?{x:bx,z:bz}:long?{x:bx,z:(az+bz)/2}:{x:(ax+bx)/2,z:bz},L=Math.hypot(B.x-A.x,B.z-A.z),S=Math.min(L/1.4,14)+1.5,sr=48000;
   const c=new OfflineAudioContext(2,Math.ceil(S*sr),sr),w=await PBWorld.create(c,{push:1});await PBWorld.echoes('pb3d/'+ECHOES);await w.prepare(j.world);w.load(j.world);
   const h=c.createBuffer(1,Math.ceil(S*sr),sr),d=h.getChannelData(0);let s=7;for(let i=0;i<d.length;i++){s=s*16807%2147483647;d[i]=(s/1073741823.5-1)*.2}
   const me={x:ax+(bx-ax)*.35,z:az+(bz-az)*.4},at={...A};w.listener(me.x,me.z,0);w.frame(1/60);let v=null;
   for(let i=1;i<S*60;i++){const t=Math.round(i*sr/60/128)*128/sr;if(t<S)c.suspend(t).then(()=>{const u=Math.min(1,Math.max(0,(t-1)*1.4)/L);at.x=A.x+(B.x-A.x)*u;at.z=A.z+(B.z-A.z)*u;if(!v&&t>=.05)v=w.play(h,{follow:at,ref:4});w.frame(1/60);c.resume()})}
   const r=await c.startRendering(),l=r.getChannelData(0),q=r.getChannelData(1),O=new Float32Array(2*l.length);for(let i=0;i<l.length;i++){O[2*i]=l[i];O[2*i+1]=q[i]}const y=new Uint8Array(O.buffer);let o='';for(let i=0;i<y.length;i+=8192)o+=String.fromCharCode(...y.subarray(i,i+8192));return btoa(o)},[j,ECHOES]);
   fs.writeFileSync(`${OUT}/${i}.f32`,Buffer.from(a,'base64'));rows.push({i,name:j.name,k:j.k})}catch(e){console.log(j.name,String(e).slice(0,160))}}}));
 fs.writeFileSync(OUT+'/rows.json',JSON.stringify(rows));console.log(rows.length+' walks');await b.close();srv.close()});
