/* Hundreds of little games nobody planned: maps made up at random, and everything a game may do, in any order. Nothing may
   throw, nothing may come out as no number, nothing may be louder than its sounds can account for, and after the last map is
   left there is silence.
   node tests/any-order.cjs [ENGINE_ROOT] [GAMES] [FIRST SEED] */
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
  const noise=c.createBuffer(1,sr,sr),nd=noise.getChannelData(0);for(let i=0;i<sr;i++)nd[i]=R()*.4-.2;const tap=c.createBuffer(1,2400,sr),td=tap.getChannelData(0);for(let i=0;i<2400;i++)td[i]=(R()*2-1)*Math.exp(-i/300);
  let map=make(),x,z,h=u(-3,3),held=[],top=0;[x,z]=spot(map);w.load(map);w.listener(x,z,h);
  const act={
   play(){if(held.length>30)return;const[X,Z]=may(.05)?[x,z]:spot(map),o={x:X,z:Z,y:u(0,2.2),g:u(.05,1),loop:may(.5)};if(may(.3))o.round=true;if(may(.3))o.facing=u(-3,3);if(may(.2))o.delay=u(0,.5);if(may(.2))o.rate=u(.5,2);if(may(.1))o.wet=u(0,2);const s=w.play(o.loop?noise:tap,o);held.push(s)},
   step(){w.step(one([-1,1]),tap,{g:u(.05,.5)})},click(){w.click({easy:R()})},
   move(){const s=one(held);if(s&&!s.ended){const[X,Z]=spot(map);s.move?s.move(X,Z):(s.x=X,s.z=Z)}},stop(){const s=held.splice(Math.floor(R()*held.length),1)[0];s?.stop(may(.5)?0:u(0,.5))},
   walk(){x+=u(-.5,.5);z+=u(-.5,.5)},turn(){h+=u(-2,2)},jump(){[x,z]=spot(map)},outside(){x+=u(-30,30)},
   door(){const d=one(map.doors);if(d)w.door(d.id,R(),one([0,.1,.6,2]))},
   load(){map=may(.3)?map:make();if(may(.3))w.prepare?.(map)?.catch?.(e=>bad.push('prepare '+e.message));held=[];w.load(map);if(may(.7))[x,z]=spot(map)},
   people(){w.people=may(.3)?null:Array.from({length:Math.floor(R()*5)},()=>{const[X,Z]=spot(map);return{x:X,z:Z}})},
   push(){w.setPush(one([0,.5,1]))},dive(){w.dive(may(.5)?0:R())},light(){w.setLight(may(.5))},ask(){const[X,Z]=spot(map);w.path({x:X,z:Z});w.around();w.at();w.ground();w.clear(X,Z);w.hears({x:X,z:Z},{from:{x,z}})}};
  const names=['play','play','play','play','step','click','move','move','stop','walk','walk','walk','turn','turn','jump','door','door','load','people','push','dive','light','ask','outside'];
  const F=.02,steps=Math.floor((secs-1.2)/F);
  for(let i=1;i<=steps;i++)c.suspend(i*F).then(()=>{try{if(i===steps){w.load({rooms:{void:{x:[-5,5],z:[-5,5],open:true,dead:true,floor:'earth'}},listener:{x:0,z:0,h:0}});w.dive(0)}else{if(may(.5)){const k=one(names);log.push(k);act[k]()}w.listener(x,z,h)}w.frame(F)}catch(e){bad.push((log.at(-1)||'')+': '+e.message+' '+(e.stack||'').split('\n')[1])}c.resume()});
  await new Promise(o=>setTimeout(o,150));const y=await c.startRendering();let nan=0,pk=0,at=0,end=0;for(const q of[0,1]){const v=y.getChannelData(q);for(let i=0;i<v.length;i++){if(!(Math.abs(v[i])<1e6)){nan++;continue}if(Math.abs(v[i])>pk){pk=Math.abs(v[i]);at=i/sr}if(i>sr*(secs+more-.1))end=Math.max(end,Math.abs(v[i]))}}
  return{nan,pk,at,end,bad:[...new Set(bad)].slice(0,4),near:log.slice(Math.max(0,0),6).join(' ')}},[seed,+(process.env.MORE||1.5)]).catch(e=>({bad:[String(e).slice(0,300)],nan:0,pk:0,end:0}));
 const w=[];if(r.bad.length)w.push(...r.bad);if(r.nan)w.push(r.nan+' samples are no number');if(r.pk>8)w.push('peak '+r.pk.toFixed(1)+' at '+r.at.toFixed(2)+' s');if(r.end>.003)w.push('still sounding at the end, '+r.end.toFixed(4));loud=Math.max(loud,r.pk);if(w.length){process.exitCode=1;console.log(now,w.join(' | '))}else if(process.env.ALL)console.log(now,'peak',r.pk.toFixed(2),'at',r.at.toFixed(2),'end',r.end.toExponential(1))}
 console.log(N+' games, loudest '+loud.toFixed(2));await b.close();srv.close()});
