/* Does a click say what is there?   node tests/click.cjs
   Each pair of places differs in one thing. What reaches the ears is compared in the way ears do it: how loud, how dull, which side, how late. */
const {chromium}=require('./pw.cjs'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert'),root=path.join(__dirname,'..'),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}fs.readFile(path.join(root,path.normalize(q.url.split('?')[0])),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch(),bad=[],P=await Promise.all([0,1,2,3].map(async()=>{const p=await b.newPage();p.on('pageerror',e=>bad.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port);return p}));
 const one=(p,world,at,o={},hiss=0)=>p.evaluate(async([world,at,o,hiss])=>{const sr=48000,S=1.4,c=new OfflineAudioContext(2,S*sr,sr),w=await PBWorld.create(c,{push:1});w.load(world);w.listener(...at);
   if(hiss){const n=c.createBuffer(1,S*sr,sr),d=n.getChannelData(0);let s=5;for(let i=0;i<d.length;i++){s=(Math.imul(1664525,s)+1013904223)>>>0;d[i]=(s/2147483648-1)*.2}w.play(n,{x:at[0]+2,z:at[1]+2,g:hiss})}
   w.frame(1/60);let R=null;const start=Math.round(.2*sr/128)*128/sr;for(let i=1;i<S*60;i++){const t=Math.round(i*sr/60/128)*128/sr;if(t<S)c.suspend(t).then(()=>{if(!R&&t>=start-1e-6)R={...w.click(o),t};w.frame(1/60);c.resume()})}
   const r=await c.startRendering(),D=[r.getChannelData(0),r.getChannelData(1)],t0=R.t,
     /* energy in a third of an octave or so, or all of it */
     E=(k,a,z,f)=>{const i0=Math.round(a*sr),n=Math.round((z-a)*sr);if(!f){let e=0;for(let i=0;i<n;i++)e+=(D[k][i0+i]||0)**2;return e}let e=0;for(const g of [.9,1,1.1]){let x=0,y=0;for(let i=0;i<n;i++){const v=(D[k][i0+i]||0)*Math.sin(Math.PI*(i+.5)/n);x+=v*Math.cos(2*Math.PI*f*g*i/sr);y+=v*Math.sin(2*Math.PI*f*g*i/sr)}e+=(x*x+y*y)/n}return e},dB=x=>10*Math.log10(x+1e-14),both=(a,z,f)=>dB(E(0,a,z,f)+E(1,a,z,f));
   let peak=0;for(const d of D)for(const v of d)peak=Math.max(peak,Math.abs(v));
   return{own:both(t0,t0+.012),peak,left:w.voices,A:R.answers.map(a=>{const s=t0+a.wait-.001,e=s+.014;return{side:a.ax+(a.s>0?'+':'-'),by:a.mat,wait:a.wait,len:a.len,g:a.g,all:both(s,e),lr:dB(E(1,s,e))-dB(E(0,s,e)),low:both(s,e,1800),high:both(s,e,4300),before:both(s-.014,s-.002)}}),
     ring:both(t0+.35,t0+.5),highs:both(t0+.02,t0+.6,9000)-both(t0+.02,t0+.6,1800),raw:hiss?{high:both(t0+.02,t0+.034,4300)}:null}},[world,at,o,hiss]);
 const room=(x,z,o={})=>({x:[-x/2,x/2],z:[-z/2,z/2],high:3,wall:'plaster',floor:'wood',...o}),R=(r,o={})=>({rooms:{a:r},...o}),hall=room(16,16,{high:5}),
   board=(z,mat='plaster',w=4)=>R(hall,{props:[{x:[-w/2,w/2],z:[z-.2,z],high:3,mat}]}),door=(open,w=1)=>({rooms:{a:room(6,8),b:{x:[-3,3],z:[-12.2,-4.2],high:3,wall:'plaster',floor:'wood'}},doors:[{a:'a',b:'b',x:0,w,kind:'door',open}]});
 const jobs={wall:[board(-1.5),[0,0,0]],gone:[R(hall),[0,0,0]],near:[board(-1),[0,0,0]],far:[board(-3),[0,0,0]],right:[board(-1.5),[0,0,-Math.PI/2]],life:[board(-1.5),[0,0,0],{easy:0}],
   soft:[board(-1.5,'cloth'),[0,0,0]],wood:[board(-1.5,'wood'),[0,0,0]],flat:[R(room(6,8)),[0,-2.5,0]],shut:[door(0),[0,-2.5,0]],ajar:[door(.25),[0,-2.5,0]],open:[door(1),[0,-2.5,0]],past:[door(1),[1.5,-2.5,0]],
   small:[R(room(4,5)),[0,0,0]],large:[R(room(10,14,{high:5})),[0,0,0]],expert:[board(-1.5),[0,0,0],{skill:1}],him:[R(room(6,8)),[0,2,0],{x:0,z:-2}],
   noisy:[board(-1.5),[0,0,0],{},.12],nodip:[board(-1.5),[0,0,0],{dip:0},.12],dark:[R({...hall,dead:true}),[0,0,0]]};
 const O={},Q=Object.entries(jobs);await Promise.all(P.map(async p=>{while(Q.length){const [k,j]=Q.shift();O[k]=await one(p,...j)}}));
 const f=x=>x.toFixed(1);for(const [k,o] of Object.entries(O))console.log(k.padEnd(7),'own',f(o.own),'peak',o.peak.toFixed(2),'ring',f(o.ring),'highs',f(o.highs),o.A.map(a=>`| ${a.side} ${(a.wait*1000).toFixed(0)}ms ${f(a.all)} lr ${f(a.lr)} h-l ${f(a.high-a.low)} over ${f(a.all-a.before)}`).join(' '));
 module.exports=O;
 assert.deepEqual(bad,[]);
 const F=k=>O[k].A.find(a=>a.side==='z-');
 assert(F('wall').all-O.wall.own>-3,'the wall answers about as loud as the click');assert(F('wall').all-F('wall').before>15,'and alone');
 assert(!O.gone.A.some(a=>a.wait<.1),'nothing there, nothing back');
 assert(F('near').wait<F('wall').wait&&F('wall').wait<F('far').wait&&F('near').all>F('wall').all&&F('wall').all>F('far').all+3,'nearer is sooner and louder');assert(Math.abs(F('near').wait/F('near').len-F('far').wait/F('far').len)<1e-9,'one stretch everywhere');
 assert(F('right').lr>6,'from the side it is on');assert(F('life').all-O.life.own<-12,'as in life it hides under the click');
 assert(F('wall').all-F('soft').all>12,'cloth hardly answers');
 assert(F('flat').all-F('open').all>7.5,'an opening is hollow');assert(F('flat').high-F('flat').low>F('open').high-F('open').low+1.5,'and duller');assert(F('open').all>O.open.ring,'but not silent');
 assert(O.expert.peak>O.wall.peak*2,'an expert clicks louder');assert(O.dark.A.length===0,'no walls, no answer');
 for(const [k,o] of Object.entries(O))assert(o.highs<-3||['expert','him','dark'].includes(k),k+' has no harsh highs');
 console.log('ok');await b.close();srv.close()});
process.on('unhandledRejection',e=>{console.error(e);process.exit(1)});
