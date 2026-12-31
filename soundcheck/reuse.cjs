/* Does a sound that starts right after others were cut off begin clean?   node reuse.cjs PB3D_FOLDER
   Engines from 2.61 use the parts behind each sound again. Live, in one room: a loud note is cut off, and a moment later comes (a) nothing, (b) a new sound that is silent, (c) a knock somewhere else, (d) the same knock with no note before it. What is left of the note must be the same in (a) and (b), and the knock's first 8 ms the same in (c) and (d). */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [,,DIR,LEADS='0,.05,.1,.14,.18,.3']=process.argv,TIMES=+(process.env.TIMES||10),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}
 fs.readFile(path.join(DIR,decodeURIComponent(q.url.split('?')[0]).replace(/^\/pb3d/,'')),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/');
 const out=await p.evaluate(async({LEADS,TIMES})=>{const nap=s=>new Promise(r=>setTimeout(r,s*1000)),c=new AudioContext({sampleRate:48000});await c.resume();
  await c.audioWorklet.addModule(URL.createObjectURL(new Blob([`registerProcessor('cap',class extends AudioWorkletProcessor{process([i]){const l=i[0];this.n=Math.max((this.n??0)+128,currentFrame);if(l)this.port.postMessage([this.n,l.slice(),(i[1]||l).slice()]);return true}})`],{type:'application/javascript'})));
  const cap=new AudioWorkletNode(c,'cap',{channelCount:2,channelCountMode:'explicit'}),z=c.createGain();let got=[];z.gain.value=0;cap.connect(z);z.connect(c.destination);cap.port.onmessage=e=>got.push(e.data);
  const w=await PBWorld.create(c,{out:cap,flat:cap,push:0,barriers:0}),world={rooms:{r:{x:[-3,3],z:[-4,4],high:3,wall:'stone',floor:'stone'}}};await w.prepare(world);w.load(world);w.listener(0,0,0);setInterval(()=>w.frame(1/60),16);
  const B=c.createBuffer(1,48000,48000),y=B.getChannelData(0);for(let i=0;i<48000;i++)y[i]=(Math.random()-.5)*.001;w.play(B,{loop:true,x:2,z:2,g:1,ref:1});
  const k=c.createBuffer(1,2400,48000),q=k.getChannelData(0);for(let i=0;i<192;i++)q[i]=.5*Math.sin(i*2*Math.PI*1500/48000)*(1-i/192);
  const L=c.createBuffer(1,9600,48000),n0=L.getChannelData(0);for(let i=0;i<9600;i++)n0[i]=.9*Math.sin(i*2*Math.PI*300/48000)*Math.min(1,i/300);const Z=c.createBuffer(1,4800,48000);await nap(.6);const o={};
  const S=[[2,-1],[-2,3],[0,-3.5],[2.6,3.4],[-.5,.6]];
  for(let t=0;t<TIMES;t++)for(const gap of LEADS)for(const what of ['nothing','silent','knock','fresh']){got=[];const notes=[];
   if(what!=='fresh')for(let m=0;m<4;m++)notes.push(w.play(L,{x:S[(t+m)%5][0],z:S[(t+m)%5][1],y:1.4,g:1,ref:1}));
   await nap(.09);notes.forEach(v=>v.stop(.02));await nap(gap+.03);const at=c.currentTime;
   if(what==='silent')for(let m=0;m<4;m++)w.play(Z,{x:0,z:-2,y:1.4,g:1,ref:1});if(what==='knock'||what==='fresh')w.play(k,{x:0,z:-2,y:1.4,g:1,ref:1});await nap(.6);
   const F=Math.round(at*48000),N=14400,e=new Float32Array(N);for(const [f,l,r] of got)for(let i=0;i<128;i++){const n=f+i-F;if(n>=0&&n<N)e[n]=l[i]}
   /* the knock without the note: the note lies at 300 Hz, so two differences 160 samples apart take it out */
   const h=new Float32Array(N);for(let i=160;i<N;i++)h[i]=what==='nothing'||what==='silent'?e[i]:e[i]-e[i-160];let top=0,s=0;const W=what==='nothing'||what==='silent'?2400:384;for(let i=0;i<N;i++){s+=h[i]*h[i];if(i>=W)s-=h[i-W]*h[i-W];if(i>W)top=Math.max(top,s)}
   let end=0;for(let i=9600;i<N;i++)end+=e[i]*e[i];(o[what+' '+gap]||=[]).push([10*Math.log10(top+1e-14),10*Math.log10(end+1e-14)])}
  return o},{LEADS:LEADS.split(',').map(Number),TIMES});
 const mid=(v,i)=>v.map(x=>x[i]).sort((a,b)=>a-b)[v.length>>1],far=(v,i,m)=>Math.max(...v.map(x=>Math.abs(x[i]-m)));
 for(const g of LEADS.split(',').map(Number)){const [n,s,k,f]=['nothing','silent','knock','fresh'].map(w=>out[w+' '+g]);console.log(`${g*1000|0} ms on: a silent new sound adds ${(mid(s,0)-mid(n,0)).toFixed(1)} dB at first, ${(mid(s,1)-mid(n,1)).toFixed(1)} later (loudest ${(Math.max(...s.map(x=>x[0]))-Math.max(...n.map(x=>x[0]))).toFixed(1)}); a knock is ${(mid(k,0)-mid(f,0)).toFixed(1)} dB off, at worst ${far(k,0,mid(f,0)).toFixed(1)} (by itself ${far(f,0,mid(f,0)).toFixed(1)})`)}
 await b.close();srv.close()});
