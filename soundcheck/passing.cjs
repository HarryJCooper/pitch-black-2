/* Does anything wobble, buzz or tick when sounds or you move, in real time?   NOTES=331,997,2503,5003 node passing.cjs PB3D_FOLDER OUT_FOLDER [scenes]   then   python3 passing.py OUT_FOLDER [OUT_FOLDER2]
   Offline drawing leaves out what the engine only does live (from 2.44), so this plays for real: about 11 s a scene, three at a time. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [,,DIR,OUT,ONLY]=process.argv,type={'.js':'text/javascript','.wasm':'application/wasm'};fs.mkdirSync(OUT,{recursive:true});
const NOTES=(process.env.NOTES||'331,997,2503,5003').split(',').map(Number);
const stone={x:[-4,4],z:[-6,6],high:4,wall:'stone',floor:'stone'},tile={x:[-1.5,1.5],z:[-6,6],high:2.4,wall:'tile',floor:'tile'};
const SC=['still','me','them','turn','spin','snap','door','many','stereo','front'].flatMap(k=>['stone','tile'].map(r=>[k,r])).filter(([k,r])=>!ONLY||ONLY.split(',').includes(k));
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}
 fs.readFile(path.join(DIR,decodeURIComponent(q.url.split('?')[0]).replace(/^\/pb3d/,'')),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),rows=[];let next=0;
 await Promise.all([0,1,2].map(async()=>{while(next<SC.length){const [k,r]=SC[next++],p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&console.log(k,m.text()));await p.goto('http://127.0.0.1:'+srv.address().port+'/');
  const a=await p.evaluate(async({k,room,NOTES})=>{const nap=s=>new Promise(r=>setTimeout(r,s*1000)),c=new AudioContext({sampleRate:48000});await c.resume();
   await c.audioWorklet.addModule(URL.createObjectURL(new Blob([`registerProcessor('cap',class extends AudioWorkletProcessor{process([i]){this.n=Math.max((this.n??0)+128,currentFrame);const l=i[0];if(l)this.port.postMessage([this.n,l.slice(),(i[1]||l).slice()]);return true}})`],{type:'application/javascript'})));
   const cap=new AudioWorkletNode(c,'cap',{channelCount:2,channelCountMode:'explicit'}),z=c.createGain(),got=[];z.gain.value=0;cap.connect(z);z.connect(c.destination);cap.port.onmessage=e=>got.push(e.data);
   const wasm=await fetch('pb3d/late.wasm').then(r=>r.arrayBuffer()),w=await PBWorld.create(c,{out:cap,flat:cap,push:0,barriers:0});
   const [x0,x1]=room.x,world={rooms:{r:room,...k==='door'?{n:{x:[x1+.2,x1+5.2],z:[-3,3],high:3,wall:'plaster',floor:'wood'}}:{}},doors:k==='door'?[{id:'d',a:'r',b:'n',x:x1+.1,z:0,w:1,kind:'door',open:0,mat:'wood'}]:[]};
   await w.prepare(world);w.load(world);const me={x:x0*.5,z:k==='me'?-4:0,h:0},it={x:x1*.5,z:k==='them'?-4:k==='door'?-2:1.5};w.listener(me.x,me.z,me.h);
   /* one walks through the line between you and the sound, then another is there all at once for a second */const one={x:.1,z:-3},two={x:.3,z:.9};
   /* the four notes repeat exactly in a second, so a loop has no seam */
   const tone=(ch=1,F=NOTES)=>{const B=c.createBuffer(ch,48000,48000);for(let q=0;q<ch;q++){const y=B.getChannelData(q);for(let i=0;i<48000;i++)y[i]=F.reduce((s,f,j)=>s+.05*Math.sin(2*Math.PI*f*i/48000+j+q),0)}return B};
   let t0=null;const at=()=>c.currentTime-t0,u=()=>t0===null?0:Math.min(1,Math.max(0,(at()-2)*1.4/8));
   setInterval(()=>{if(k==='me')me.z=-4+8*u();if(k==='them')it.z=-4+8*u();if(t0!==null&&at()>2){const s=at()-2;if(k==='turn')me.h=Math.sin(s*1.5);if(k==='spin')me.h=1.6*Math.sin(s*4);if(k==='snap')me.h=(s*1.5|0)*Math.PI/4}if(k==='front'){const s=t0===null?0:at();one.z=-3+1.4*Math.max(0,s-1.5);w.people=s>5.5&&s<6.5?[one,two]:[one]}w.listener(me.x,me.z,me.h);w.frame(1/60)},16);
   await nap(.3);const V=[];
   if(k==='many')for(let i=0;i<34;i++)V.push([.4+i*.18,i]);
   w.play(tone(k==='stereo'?2:1),{loop:true,follow:it,x:it.x,z:it.z,y:1.4,g:1,ref:1});t0=c.currentTime;
   if(k==='door'){setTimeout(()=>w.door('d',1,1.2),2500);setTimeout(()=>w.door('d',0,1.2),5500)}
   if(k==='many'){const q=c.createBuffer(1,48000,48000);for(const [t,i] of V)setTimeout(()=>w.play(q,{loop:true,x:x0+.5+(i%6)*(x1-x0-1)/5,z:-5+(i/6|0)*1.8,y:1,g:1,ref:1}),t*1000)}
   await nap(8.6);const F=got.length?got[0][0]:0,N=Math.round(8.4*48000),S=Math.round(t0*48000),O=new Float32Array(2*N);let heard=0;for(const [f,l,r] of got)for(let i=0;i<128;i++){const n=f+i-S;if(n>=0&&n<N){O[2*n]=l[i];O[2*n+1]=r[i];heard++}}
   const y=new Uint8Array(O.buffer);let o='';for(let i=0;i<y.length;i+=32768)o+=String.fromCharCode(...y.subarray(i,i+32768));await c.close();return[btoa(o),heard/N,!!w.wasm,w.seats]},{k,room:r==='stone'?stone:tile,NOTES});
  fs.writeFileSync(`${OUT}/${k}-${r}.f32`,Buffer.from(a[0],'base64'));rows.push({k,r,notes:NOTES,heard:a[1],wasm:a[2],seats:a[3]});await p.close()}}));
 fs.writeFileSync(OUT+'/rows.json',JSON.stringify(rows));console.log(rows.map(r=>r.k+' '+r.r+' '+r.heard.toFixed(4)+' '+r.wasm+' '+r.seats).join('\n'));await b.close();srv.close()});
