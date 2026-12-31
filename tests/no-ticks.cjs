/* Steady notes in maps made up at random, while you walk about, turn, and doors ease open and shut as in a game. Nothing here
   happens at once, so there must be no tick: whatever is heard far above the notes, in any 2 ms, is one.
   node tests/no-ticks.cjs [ENGINE_ROOT] [GAMES] [FIRST SEED] */
const {chromium,webkit}=require('./pw.cjs'),http=require('http'),fs=require('fs'),path=require('path'),root=path.resolve(process.argv[2]||path.join(__dirname,'..')),N=+(process.argv[3]||40),S0=+(process.argv[4]||1),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}fs.readFile(path.join(root,path.normalize(q.url.split('?')[0])),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await(process.env.WEBKIT?webkit:chromium).launch(),p=await b.newPage();let now='';p.on('pageerror',e=>{console.log('ERR',now,e.message);process.exitCode=1});p.on('console',m=>{if(m.type()==='error'||process.env.SAY){console.log('SAYS',now,m.text());if(m.type()==='error'&&!/404/.test(m.text()))process.exitCode=1}});await p.goto('http://127.0.0.1:'+srv.address().port);
 let loud=0;for(let seed=S0;seed<S0+N;seed++){now='game '+seed;/* a page can only open so many sound systems */if((seed-S0)%20===19)await p.reload();
 const r=await p.evaluate(async([seed,more])=>{const sr=48000;let a=seed*2654435761>>>0;const R=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},u=(x,y)=>x+R()*(y-x),one=l=>l[Math.floor(R()*l.length)],may=q=>R()<q;
  const mats=['stone','brick','concrete','plaster','wood','tile','metal','glass','cloth','carpet','books','earth','grit'];
  /* a street of rooms, each sharing a wall with the last, now and then with a side room */
  const make=()=>{const rooms={},doors=[],props=[],n=1+Math.floor(R()*6);let z=0,last=null;for(let i=0;i<n;i++){const w=u(1,9),d=u(1.5,18),id='r'+i,o={x:[-w,w],z:[z,z+d],high:u(2.1,12),wall:one(mats),floor:one(mats)};if(may(.12))o.open=true;if(may(.1))o.dead=true;if(may(.3))o.full=u(0,.3);if(may(.1))o.rain=R();rooms[id]=o;
     if(last){const W=Math.min(w,last.w);if(may(.85))doors.push({id:'d'+i,a:last.id,b:id,x:u(-W*.6,W*.6),z,w:u(.5,Math.min(3,W)),kind:one(['door','door','gap','curtain']),mat:one(['wood','metal']),open:one([0,0,1,R()]),...(may(.3)?{swing:id,hinge:may(.5)?1:0}:{})})}
     for(let k=Math.floor(R()*3);k>0;k--)props.push({x:u(-w*.7,w*.7),z:u(z+.5,z+d-.5),w:u(.3,1.5),d:u(.3,1.5),high:u(.6,3),mat:one(mats)});
     if(may(.25)){const W=u(1.5,5),D=u(1.5,Math.max(1.6,d));rooms['s'+i]={x:[w,w+W],z:[z,z+D],high:u(2.1,5),wall:one(mats),floor:one(mats)};doors.push({id:'e'+i,a:id,b:'s'+i,x:w,z:z+D/2,w:u(.6,1.2),kind:one(['door','gap']),open:one([0,1,R()])})}
     last={id,w};z+=d}return{rooms,doors,props}};
  const spot=m=>{const r=one(Object.values(m.rooms));return[u(r.x[0]+.1,r.x[1]-.1),u(r.z[0]+.1,r.z[1]-.1)]};
  const secs=5,c=new OfflineAudioContext(2,sr*(secs+more),sr),w=await PBWorld.create(c,{push:may(.5)?0:1,seats:may(.6)}),log=[],bad=[];
  const note=f=>{const b=c.createBuffer(1,sr,sr),d=b.getChannelData(0);for(let i=0;i<sr;i++)d[i]=.2*Math.sin(2*Math.PI*f*i/sr);return b};
  const map=make(),fast=u(.5,3),F=.02;let x,z,h=u(-3,3),way=h,spin=0;for(let k=0;k<50;k++){[x,z]=spot(map);w.load(map);if(w.clear(x,z,.3))break}w.listener(x,z,h);
  const list=Array.from({length:1+Math.floor(R()*5)},()=>{const[X,Z]=spot(map);return w.play(note(100*Math.round(u(1,6))),{x:X,z:Z,y:u(0,2),g:u(.3,1),loop:true,fade:.2,round:may(.5),...(may(.4)?{facing:u(-3,3)}:{})})});
  const steps=Math.floor((secs-.2)/F);let gone=[];for(let i=1;i<=steps;i++)c.suspend(i*F).then(()=>{try{if(may(.03))spin=u(-3,3);if(may(.05))way=u(-3,3);h+=spin*F;for(let k=0;k<8;k++){const X=x+Math.sin(way)*fast*F,Z=z-Math.cos(way)*fast*F;if(w.clear(X,Z,.25)){x=X;z=Z;break}way=u(-3,3)}if(may(.02)&&map.doors.length){const d=one(map.doors);if(d.kind!=='gap')w.door(d.id,R(),u(.4,1.5))}w.listener(x,z,h);w.frame(F);gone.push([i*F,x,z,h])}catch(e){bad.push(e.message+' '+(e.stack||'').split('\n')[1])}c.resume()});
  await new Promise(o=>setTimeout(o,150));const y=await c.startRendering();let nan=0,pk=0,at=0,end=0,worst=0;
  /* five differences in a row leave a 600 Hz note 110 dB down and a tick nearly whole */
  for(const q of[0,1]){let v=Float64Array.from(y.getChannelData(q));let l=0;for(const a of v)l=Math.max(l,Math.abs(a));pk=Math.max(pk,l);for(let k=0;k<5;k++)for(let i=v.length-1;i>0;i--)v[i]-=v[i-1];for(let i=sr*.5|0;i<v.length;i++){const g=Math.abs(v[i]);if(!(g<1e6))nan++;else if(g>worst){worst=g;at=i/sr}}}
  worst=20*Math.log10(worst/(pk+1e-9)+1e-12);end=0;
  return{nan,pk,at,end,bad:[...new Set(bad)].slice(0,4),worst}},[seed,0]).catch(e=>({bad:[String(e).slice(0,300)],nan:0,pk:0,end:0}));
 const w=[];if(r.bad.length)w.push(...r.bad);if(r.nan)w.push(r.nan+' samples are no number');if(r.worst>-25&&r.pk>.003)w.push('a tick '+r.worst.toFixed(0)+' dB under the notes at '+r.at.toFixed(3)+' s');loud=Math.max(loud,r.pk);if(w.length){process.exitCode=1;console.log(now,w.join(' | '))}else if(process.env.ALL)console.log(now,'peak',r.pk.toFixed(2),'tick',r.worst?.toFixed(0),'at',r.at?.toFixed(3))}
 console.log(N+' games, loudest '+loud.toFixed(2));await b.close();srv.close()});
