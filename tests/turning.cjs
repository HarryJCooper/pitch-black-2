/* Does a steady note stay smooth while you turn, while a tracked head turns, and while you walk past it?   node tests/turning.cjs [ENGINE_ROOT]
   Up to 2.56 the sounds glided round you as you turned, but the walls' echoes were told which way you face 60 times a second and jumped there. The two together say where a sound is in the room, so every echo shook, and a steady note got a roughness 10 to 23 dB under it. 31 December 2026.
   What lies 52 to 320 Hz from the note is compared with the note. */
const {chromium}=require('./pw.cjs'),http=require('http'),fs=require('fs'),path=require('path'),root=path.resolve(process.argv[2]||path.join(__dirname,'..')),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end(['pb3d','world'].map(f=>`<script src="pb3d/${f}.js"></script>`).join(''))}fs.readFile(path.join(root,path.normalize(q.url.split('?')[0])),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>{console.log('ERR',e.message);process.exitCode=1});await p.goto('http://127.0.0.1:'+srv.address().port);let bad=0;
 for(const [how,f,wet,most] of [['turning',1000,0,-45],['turning',4000,0,-38],['turning',1000,1,-46],['walking',1000,1,-46],['walking',4000,0,-38],['tracked',1000,0,-45],['tracked',4000,0,-38],['tracked',1000,1,-46]]){
  const v=await p.evaluate(async([how,f,wet])=>{const sr=48000,S=3.2,c=new OfflineAudioContext(2,S*sr,sr),w=await PBWorld.create(c,{push:0,barriers:0});w.load({rooms:{a:{x:[-6,6],z:[-4,4],high:3,wall:'plaster',floor:'wood'}},doors:[]});
   const s=c.createBuffer(1,S*sr,sr),d=s.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=.2*Math.sin(2*Math.PI*f*i/sr);
   /* the turn goes past a whole circle's seam, as a heading kept between -pi and pi does */
   const at=t=>how==='turning'?[-1,0,((3.1+t*1.5)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI]:how==='tracked'?[-1,0,0]:[-2.5+1.4*t,0,0],/* a head tracked by the ear pieces: it turns, and nods a little */look=t=>how==='tracked'&&PB3D.look(c,((3.1+t*1.5)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI,.15*Math.sin(3*t));w.listener(...at(0));look(0);w.play(s,{x:0,z:-1.5,wet});w.frame(1/60);
   for(let i=1;i<S*60;i++){const t=Math.ceil(i/60*sr/128)*128/sr;if(t<S)c.suspend(t).then(()=>{w.listener(...at(i/60));look(i/60);w.frame(1/60);c.resume()})}
   const y=(await c.startRendering()).getChannelData(0).slice(.8*sr,.8*sr+2*sr),n=y.length;for(let i=0;i<n;i++){const u=2*Math.PI*i/n;y[i]*=.42-.5*Math.cos(u)+.08*Math.cos(2*u)}
   /* power near the note, half a hertz at a time */const P=g=>{const k=2*Math.cos(2*Math.PI*g/sr);let a=0,b=0;for(let i=0;i<n;i++){const t=y[i]+k*a-b;b=a;a=t}return a*a+b*b-k*a*b};let on=0,off=0;for(let g=-20;g<=20;g+=.5)on+=P(f+g);for(let g=52;g<320;g+=.5)off+=P(f+g)+P(f-g);return 10*Math.log10(off/on)},[how,f,wet]);
  const wrong=!(v<most);if(wrong)bad++;console.log(`${how} ${f} Hz${wet?', with the room':'             '} ${v.toFixed(1)} dB under the note, at most ${most}${wrong?'   WRONG':''}`)}
 console.log(bad?bad+' wrong':'ok');if(bad)process.exitCode=1;await b.close();srv.close()});
process.on('unhandledRejection',e=>{console.error(e);process.exit(1)});
