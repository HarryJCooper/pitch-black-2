// walk through an open doorway, and swing a door, with steady hiss + clicks; node doorwalk.cjs PB3D OUT
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [,,DIR,OUT]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const type={'.js':'text/javascript','.wasm':'application/wasm'};
const small={x:[0,2.6],z:[0,3],high:2.4,wall:'tile',floor:'tile'},big={x:[2.8,16.8],z:[-6,9],high:8,wall:'stone',floor:'stone'},mid={x:[2.8,8],z:[0,5],high:3,wall:'plaster',floor:'wood'};
const D=(kind,open)=>[{id:'d',a:'a',b:'b',x:2.7,z:1.5,w:1.1,high:2.1,kind,open,mat:'wood',swing:kind==='door'?'b':undefined}];
const jobs=[];for(const [n,b] of [['big',big],['mid',mid]])for(const src of ['a','b'])for(const mode of ['walk','walkdoor','swing'])jobs.push({name:n+' '+src+' '+mode,b,src,mode,kind:mode==='walk'?'gap':'door'});
for(const [n,b] of [['big',big],['mid',mid]])for(const kind of ['gap','door'])for(const at of [[1.3,1.5],[.5,.5],[2.1,1.5]])jobs.push({name:'click '+n+' '+kind+' '+at,b,mode:'click',kind,at});
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}
 fs.readFile(path.join(DIR,decodeURIComponent(q.url.split('?')[0]).replace(/^\/pb3d/,'')),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch(),p=await b.newPage(),rows=[];p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/');
 for(const [i,j] of jobs.entries()){const a=await p.evaluate(async([j,small,doors])=>{const S=j.mode==='click'?2.5:6,sr=48000,c=new OfflineAudioContext(2,S*sr,sr),w=await PBWorld.create(c,{push:0,barriers:0});
   const world={rooms:{a:small,b:j.b},doors};await w.prepare(world);w.load(world);
   const h=c.createBuffer(1,S*sr,sr),d=h.getChannelData(0);let s=7;for(let i=0;i<d.length;i++){s=s*16807%2147483647;d[i]=(s/1073741823.5-1)*.2}
   const pos=t=>j.mode==='click'?[j.at[0],j.at[1]]:j.mode==='swing'?[1,1.5]:[.6+Math.min(1,Math.max(0,(t-1)/4))*4.8,1.5];
   const [x0,z0]=pos(0);w.listener(x0,z0,90);w.frame(1/60);let v=null,k=false;const D={};
   for(let i=1;i<S*60;i++){const t=Math.round(i*sr/60/128)*128/sr;if(t<S)c.suspend(t).then(()=>{const [x,z]=pos(t);w.listener(x,z,90);
     if(j.mode==='swing'){if(t>1.5&&!D.go){D.go=1;w.door('d',1,1.5)}if(t>3.5&&D.go===1){D.go=2;w.door('d',0,1.5)}}
     if(j.mode==='click'){if(!k&&t>.5){k=true;w.click({skill:0,easy:0})}}else if(!v&&t>=.05)v=w.play(h,{x:j.src==='a'?.6:5,z:j.src==='a'?.5:3,y:1.4,ref:1,loop:true});
     w.frame(1/60);c.resume()})}
   const r=await c.startRendering(),l=r.getChannelData(0),q=r.getChannelData(1),O=new Float32Array(2*l.length);for(let i=0;i<l.length;i++){O[2*i]=l[i];O[2*i+1]=q[i]}const y=new Uint8Array(O.buffer);let o='';for(let i=0;i<y.length;i+=8192)o+=String.fromCharCode(...y.subarray(i,i+8192));return btoa(o)},[j,small,D(j.kind,j.mode==='swing'?0:1)]);
  fs.writeFileSync(`${OUT}/${i}.f32`,Buffer.from(a,'base64'));rows.push({i,name:j.name,mode:j.mode})}
 fs.writeFileSync(OUT+'/rows.json',JSON.stringify(rows));await b.close();srv.close()});
