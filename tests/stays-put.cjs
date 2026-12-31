/* Does a still sound stay where it is while you turn, and as loud when you turn right about?   node tests/stays-put.cjs [ENGINE_ROOT]
   Up to 2.74 a sound that stood still was only aimed anew every third frame, and slid in a straight line from its old side of your head to the new one, so an about-turn drew it through your head. Found by Antigravity's agents, 31 December 2026. */
const {chromium}=require('./pw.cjs'),http=require('http'),fs=require('fs'),path=require('path'),root=path.resolve(process.argv[2]||path.join(__dirname,'..')),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end(['pb3d','world'].map(f=>`<script src="pb3d/${f}.js"></script>`).join(''))}fs.readFile(path.join(root,path.normalize(q.url.split('?')[0])),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>{console.log('ERR',e.message);process.exitCode=1});await p.goto('http://127.0.0.1:'+srv.address().port);let bad=0;const say=(t,v,ok)=>{if(!ok)bad++;console.log(t,v,ok?'':'  WRONG')};
 const o=await p.evaluate(async()=>{const sr=48000;
  const go=async(S,h,q,fps=60)=>{const c=new OfflineAudioContext(2,S*sr,sr),w=await PBWorld.create(c,{push:0,barriers:0});w.load({rooms:{a:{x:[-9,9],z:[-9,9],open:true,high:9}},doors:[],listener:{x:0,z:0,h:h(0)}});
   const s=c.createBuffer(1,S*sr,sr),d=s.getChannelData(0);let e=1;for(let i=0;i<d.length;i++){e=e*16807%2147483647;d[i]=.1*(e/1073741823.5-1)}
   w.listener(0,0,h(0));w.play(s,{x:q[0],z:q[1],y:1.6,wet:0,echo:0,round:true});w.frame(1/fps);
   for(let i=1;i<S*fps;i++){const t=Math.ceil(i/fps*sr/128)*128/sr;if(t<S)c.suspend(t).then(()=>{w.listener(0,0,h(i/fps));w.frame(1/fps);c.resume()})}const y=await c.startRendering();return[y.getChannelData(0),y.getChannelData(1)]};
  const lv=(y,i,n)=>{let e=0;for(let k=i;k<i+n;k++)e+=y[k]*y[k];return 10*Math.log10(e/n+1e-20)};
  /* which side it is on, 10 ms at a time, against the same sound turned to by standing still at every 3 degrees */
  const out={};const still=[];for(let a=-42;a<=42;a+=6){const y=await go(.4,()=>a*Math.PI/180,[0,-1.5]);still.push([a,lv(y[1],9600,9600)-lv(y[0],9600,9600)])}
  for(const [deg,fps] of [[180,60],[180,30],[90,60]]){const T=60/deg,y=await go(.3+2*T/2+.2,t=>(-60+Math.max(0,t-.2)*deg)*Math.PI/180,[0,-1.5],fps);const L=[];for(let t=.2+.25*T;t<.2+1.75*T;t+=.01){const i=Math.round(t*sr),v=lv(y[1],i,960)-lv(y[0],i,960),want=-60+(t+.01-.2)*deg;if(Math.abs(want)>30)continue;for(let k=1;k<still.length;k++){const [a,x]=still[k-1],[b,z]=still[k];if((v-x)*(v-z)<=0){L.push(want-(a+(b-a)*(v-x)/(z-x)));break}}}
   const m=L.reduce((a,b)=>a+b,0)/L.length;out['turn '+deg+' degrees a second, '+fps+' frames']=[m,Math.sqrt(L.reduce((a,b)=>a+(b-m)**2,0)/L.length),L.length]}
  out.about=[];for(const q of [[1.5,0],[0,-1.5],[1.1,-1.1]]){const y=await go(.8,t=>t<.4?0:Math.PI,q),e=(i,n)=>10*Math.log10((10**(lv(y[0],i,n)/10)+10**(lv(y[1],i,n)/10))),L=[];for(let a=0;a<=180;a+=30){const z=await go(.4,()=>a*Math.PI/180,q);L.push(10*Math.log10(10**(lv(z[0],9600,9600)/10)+10**(lv(z[1],9600,9600)/10)))}const top=Math.max(...L),low=Math.min(...L);let hi=-99,lo=99;for(let i=19200;i<28000;i+=96){const v=e(i,480);hi=Math.max(hi,v);lo=Math.min(lo,v)}out.about.push([q.join(),hi-top,lo-low])}
  return out});
 for(const [k,v] of Object.entries(o)){if(k==='about'){for(const [q,hi,lo] of v)say(`about-turn, sound at ${q}: loudest and quietest on the way, beside standing at any point of it`,hi.toFixed(1)+' '+lo.toFixed(1)+' dB',hi<1.5)}else say(k+': behind by',v[0].toFixed(1)+' degrees, wavering by '+v[1].toFixed(1),Math.abs(v[0])<3.5)}
 console.log(bad?bad+' wrong':'ok');if(bad)process.exitCode=1;await b.close();srv.close()});
process.on('unhandledRejection',e=>{console.error(e);process.exit(1)});
