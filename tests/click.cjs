/* Does a click say what is there?   node tests/click.cjs
   Each pair of places differs in one thing. It has to stay one click, whose sound changes: Harry heard an earlier version, with answers later and louder than life, as a bad delay effect. */
const {chromium}=require('./pw.cjs'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert'),root=path.join(__dirname,'..'),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}fs.readFile(path.join(root,path.normalize(q.url.split('?')[0])),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch(),bad=[],P=await Promise.all([0,1,2,3].map(async()=>{const p=await b.newPage();p.on('pageerror',e=>bad.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port);return p}));
 const one=(p,world,at,o={},hiss=0,push=1)=>p.evaluate(async([world,at,o,hiss,push])=>{const sr=48000,S=1.4,c=new OfflineAudioContext(2,S*sr,sr),w=await PBWorld.create(c,{push,barriers:push});w.load(world);w.listener(...at);
   if(hiss){const n=c.createBuffer(1,S*sr,sr),d=n.getChannelData(0);let s=5;for(let i=0;i<d.length;i++){s=(Math.imul(1664525,s)+1013904223)>>>0;d[i]=(s/2147483648-1)*.2}w.play(n,{x:at[0]+2,z:at[1]+2,g:hiss})}
   w.frame(1/60);let R=null;const start=Math.round(.2*sr/128)*128/sr;for(let i=1;i<S*60;i++){const t=Math.round(i*sr/60/128)*128/sr;if(t<S)c.suspend(t).then(()=>{if(!R&&t>=start-1e-6)R={...w.click(o),t};w.frame(1/60);c.resume()})}
   const r=await c.startRendering(),D=[r.getChannelData(0),r.getChannelData(1)],t0=R.t,
     /* energy in a third of an octave or so, or all of it */
     E=(k,a,z,f)=>{const i0=Math.round(a*sr),n=Math.round((z-a)*sr);if(!f){let e=0;for(let i=0;i<n;i++)e+=(D[k][i0+i]||0)**2;return e}let e=0;for(const g of [.9,1,1.1]){let x=0,y=0;for(let i=0;i<n;i++){const v=(D[k][i0+i]||0)*Math.sin(Math.PI*(i+.5)/n);x+=v*Math.cos(2*Math.PI*f*g*i/sr);y+=v*Math.sin(2*Math.PI*f*g*i/sr)}e+=(x*x+y*y)/n}return e},dB=x=>10*Math.log10(x+1e-14),both=(a,z,f)=>dB(E(0,a,z,f)+E(1,a,z,f));
   let peak=0;for(const d of D)for(const v of d)peak=Math.max(peak,Math.abs(v));
   /* the answers alone are what is left when the click is taken away, so: how warm the first 40 thousandths are, which side they lean to, and how far under the click everything after its first 4 stays */
   const body=(lo,hi)=>{let e=0;for(let f=lo;f<=hi;f*=1.12)e+=E(0,t0,t0+.04,f)+E(1,t0,t0+.04,f);return dB(e)};let split=-99;for(let a=.004;a<.3;a+=.002)split=Math.max(split,both(t0+a,t0+a+.004));/* and how far any 4 thousandths stand up out of what lies about them, from 4 to 12 before and after */const E4=Array.from({length:116},(_,i)=>Math.pow(10,both(t0+i/1000,t0+i/1000+.004)/10));let bump=-99;for(let a=8;a<100;a++){const q=[...E4.slice(Math.max(0,a-12),a-3),...E4.slice(a+4,a+13)];bump=Math.max(bump,dB(E4[a])-dB(q.reduce((u,v)=>u+v,0)/q.length))}
   return{warm:body(250,1100),lean:dB(E(1,t0,t0+.04))-dB(E(0,t0,t0+.04)),side:dB(E(1,t0+.005,t0+.03))-dB(E(0,t0+.005,t0+.03)),split:split-both(t0,t0+.004),bump,own:both(t0,t0+.012),peak,left:w.voices,A:R.answers.map(a=>{const s=t0+a.wait-.001,e=s+.014;return{side:a.ax+(a.s>0?'+':'-'),by:a.mat,wait:a.wait,len:a.len,g:a.g,plain:20*Math.log10(a.plain),dull:a.loss[2]-a.loss[0],all:both(s,e),lr:dB(E(1,s,e))-dB(E(0,s,e)),low:both(s,e,1800),high:both(s,e,4300),before:both(s-.014,s-.002)}}),
     ring:both(t0+.35,t0+.5),highs:both(t0+.02,t0+.6,9000)-both(t0+.02,t0+.6,1800),raw:hiss?{high:both(t0+.02,t0+.034,4300)}:null}},[world,at,o,hiss,push]);
 const room=(x,z,o={})=>({x:[-x/2,x/2],z:[-z/2,z/2],high:3,wall:'plaster',floor:'wood',...o}),R=(r,o={})=>({rooms:{a:r},...o}),hall=room(16,16,{high:5}),
   board=(z,mat='plaster',w=4)=>R(hall,{props:[{x:[-w/2,w/2],z:[z-.2,z],high:3,mat}]}),door=(open,w=1)=>({rooms:{a:room(6,8),b:{x:[-3,3],z:[-12.2,-4.2],high:3,wall:'plaster',floor:'wood'}},doors:[{a:'a',b:'b',x:0,w,kind:'door',open}]});
 const jobs={wall:[board(-1.5),[0,0,0]],gone:[R(hall),[0,0,0]],near:[board(-1),[0,0,0]],far:[board(-3),[0,0,0]],right:[board(-1.5),[0,0,-Math.PI/2]],life:[board(-1.5),[0,0,0],{easy:0}],
   soft:[board(-1.5,'cloth'),[0,0,0]],wood:[board(-1.5,'wood'),[0,0,0]],flat:[R(room(6,8)),[0,-2.5,0]],shut:[door(0),[0,-2.5,0]],ajar:[door(.25),[0,-2.5,0]],open:[door(1),[0,-2.5,0]],past:[door(1),[1.5,-2.5,0]],
   small:[R(room(4,5)),[0,0,0]],large:[R(room(10,14,{high:5})),[0,0,0]],expert:[board(-1.5),[0,0,0],{skill:1}],him:[R(room(6,8)),[0,2,0],{x:0,z:-2}],beside:[R(room(6,8,{wall:'stone',floor:'stone'})),[0,2,Math.PI/2],{x:0,z:1.4,ref:1.5}],
   /* out of sight, from a small dry room off a big stone one */nave:[{rooms:{a:{x:[-11,11],z:[-44,-6],high:18,wall:'stone',floor:'stone'},b:{x:[-4,4],z:[-53,-44],high:2.1,wall:'wood',floor:'wood'}},doors:[{a:'a',b:'b',x:0,z:-44,w:1.8}]},[-7.8,-33,.785],{x:0,z:-49.6,ref:6}],
   shutin:[{rooms:{a:{x:[-11,11],z:[-44,-6],high:18,wall:'stone',floor:'stone'},b:{x:[-4,4],z:[-53,-44],high:2.1,wall:'wood',floor:'wood'}},doors:[{a:'a',b:'b',x:0,z:-44,w:1.8}]},[-7.8,-33,.785],{x:0,z:-49.6,ref:6},0,0],
   mild:[board(-1.5),[0,0,0],{easy:.3}],noisy:[board(-1.5),[0,0,0],{},.12],dark:[R({...hall,dead:true}),[0,0,0]]};
 const O={},Q=Object.entries(jobs);await Promise.all(P.map(async p=>{while(Q.length){const [k,j]=Q.shift();O[k]=await one(p,...j)}}));
 const f=x=>x.toFixed(1);for(const [k,o] of Object.entries(O))console.log(k.padEnd(7),'warm',f(o.warm),'lean',f(o.lean),'then',f(o.side),'loudest after the click',f(o.split),'stands out',f(o.bump),'ring',f(o.ring),'highs',f(o.highs),o.A.map(a=>`| ${a.side} ${(a.wait*1000).toFixed(0)}ms ${f(a.plain)}`).join(' '));
 assert.deepEqual(bad,[]);
 const F=k=>O[k].A.filter(a=>a.side==='z-').sort((a,b)=>a.wait-b.wait)[0];
 for(const [k,o] of Object.entries(O))if(!['noisy','nave','shutin'].includes(k))assert(o.split<-3,k+': nothing after the click stands up as a second one');
 assert(O.beside.peak<=1.02,'somebody clicking beside your ear stays within full level: '+O.beside.peak);
 /* Out of sight the room it is made in rings out through the door as loudly as the click itself, as in life. At 164 places round a door from the sound in a real building (four loudspeakers in the offices of the Multi Room Transition Dataset, this same click played through its recordings), the loudest 4 thousandths after the first were 7 dB over them at the middle place, and stood 4.7 dB out of what lay about them. Up to 2.47 this asked for 15 dB under, and passed only because the small room was never told of the click (sudden.cjs). What makes a second click is something that stands out, so that is what is held to: no more than at the middle place in life. At push 1 and at push 0 */
 for(const k of ['nave','shutin'])assert(O[k].bump<4.7&&O[k].split<7,k+': out of sight, nothing stands out as a second click: '+O[k].bump+' '+O[k].split);
 assert(O.mild.warm-O.gone.warm>.8&&O.wall.warm-O.mild.warm>2,'a wall makes the click fuller');assert(O.right.side-O.wall.side>2,'on its own side');
 assert(F('near').wait<F('wall').wait&&F('wall').wait<F('far').wait&&F('near').plain>F('wall').plain&&F('wall').plain>F('far').plain+3,'nearer is sooner and louder');for(const k of ['near','wall','far'])assert(Math.abs(F(k).wait-F(k).len/343)<1e-9,'at its real time');
 assert(F('wall').plain-F('life').plain>5,'more than in life');assert(F('wall').plain-F('soft').plain>8,'cloth hardly answers');
 assert(O.flat.warm-O.open.warm>.8&&F('flat').plain-F('open').plain>7.5,'an opening is hollow');assert(F('open').dull>F('flat').dull+5,'and duller');
 assert(O.large.ring>O.small.ring+6,'a big room rings on');
 assert(O.expert.peak>O.wall.peak*2,'an expert clicks louder');assert(O.dark.A.length===0,'no walls, no answer');
 for(const [k,o] of Object.entries(O))assert(o.highs<-3||['expert','him','dark'].includes(k),k+' has no harsh highs');
 console.log('ok');await b.close();srv.close()});
process.on('unhandledRejection',e=>{console.error(e);process.exit(1)});
