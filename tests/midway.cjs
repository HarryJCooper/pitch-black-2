/* Somebody straight ahead, and you midway between two walls: is a voice heard twice?   node tests/midway.cjs [ENGINE_ROOT]
   Both walls' first echoes used to land together, in both ears at once: in episode 2's first lesson one extra copy, 16 ms late.
   How strongly what reaches the ears matches itself 5 to 40 ms later at the same moment in both, over a voice's pitches, 1 being a perfect copy.
   574 real recordings with two ears: half are under .074, nine in ten under .105, 99 in 100 under .185. */
const {chromium}=require('./pw.cjs'),http=require('http'),fs=require('fs'),path=require('path'),root=path.resolve(process.argv[2]||path.join(__dirname,'..')),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}fs.readFile(path.join(root,path.normalize(q.url.split('?')[0])),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>{console.log('ERR',e.message);process.exitCode=1});await p.goto('http://127.0.0.1:'+srv.address().port);
 const go=o=>p.evaluate(async o=>{const sr=48000,c=new OfflineAudioContext(2,sr*1.2,sr),k=c.createBuffer(1,64,sr);k.getChannelData(0)[0]=1;
  if(o.world){const w=await PBWorld.create(c,{push:1});w.load(o.world);w.listener(0,o.d/2+(o.on||0),0);for(let i=0;i<4;i++)w.frame(1/60);const s=w.play(k,{ref:1,g:1,delay:.02,x:0,z:-o.d/2+(o.on||0),y:1.5});s.node.onended=null;s.end=()=>{};for(let i=0;i<4;i++)w.frame(1/60)}
  else{await PB3D.load(c);PB3D.room(c,o.room);PB3D.heading(c,0);const t=PB3D.create(c),a=c.createBufferSource();a.buffer=k;t.positionX.value=t.positionY.value=0;t.positionZ.value=-o.d;t.echo.value=1;a.connect(t.input);t.connect(c.destination);a.start(.1)}
  c.suspend(.01).then(()=>setTimeout(()=>c.resume(),80));const r=await c.startRendering();
  /* a voice's pitches: 250 Hz to 4 kHz, evenly to the ear */
  const f=new OfflineAudioContext(2,r.length,sr),s=f.createBufferSource();s.buffer=r;let n=s;for(const [y,h] of [['highpass',250],['highpass',250],['lowpass',4000],['lowpass',4000]]){const q=f.createBiquadFilter();q.type=y;q.frequency.value=h;n.connect(q);n=q}
  const tilt=f.createIIRFilter([1],[1,-Math.exp(-2*Math.PI*500/sr)]);n.connect(tilt);tilt.connect(f.destination);s.start();const y=await f.startRendering(),V=[0,1].map(i=>{const x=y.getChannelData(i),m=t=>{let e=0;for(let j=t;j<x.length;j++)e+=x[j]*x[j-t];return e},all=m(0),v=[];for(let t=240;t<1920;t++)v.push(Math.max(0,m(t)/all));return v});
  let top=0,at=0;V[0].forEach((v,i)=>{const m=Math.min(v,V[1][i]);if(m>top){top=m;at=(i+240)/48}});return[top,at]},o);
 let bad=0;const say=async(n,o)=>{let [v,at]=await go(o);/* the ring is another one at every spot, and by chance one in twenty is over the line, so the two of you are heard at three */if(o.world){for(const on of [-1.1,.9])v+=(await go({...o,on}))[0];v/=3}const no=v>.15;bad+=no;console.log((n+', '+o.d+' m away').padEnd(34),v.toFixed(3),'at',at.toFixed(1),'ms',no?'  heard twice':'')};
 for(const d of [2.5,3.5,5])await say('simple room, 8.4 m wide',{d,room:{left:4.2,right:4.2,front:5.5,back:3.6,up:5.3,down:1.5,walls:.588,floor:.6,hz:5760}});
 for(const wall of ['wood','stone','tile'])for(const d of [2.5,3.5])await say('full room, '+wall,{d,world:{rooms:{a:{x:[-4.2,4.2],z:[-5,5],high:3.2,wall,floor:'stone'}}}});
 /* corridors: until 2.37 most of these were heard twice */
 for(const [w,wall] of [[3.2,'wood'],[3.2,'stone'],[3.2,'tile'],[5,'wood']])for(const d of [3,4.5])await say('corridor '+w+' m, '+wall,{d,world:{rooms:{a:{x:[-w/2,w/2],z:[-6,6],high:3.2,wall,floor:'stone'}}}});
 console.log(bad?bad+' wrong':'ok');if(bad)process.exitCode=1;await b.close();srv.close()});
