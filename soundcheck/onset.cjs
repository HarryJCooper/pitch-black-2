/* Is the start of a sound whole when it is asked for at once?   node onset.cjs PB3D_FOLDER [leads in s, .15 is taken as whole]
   One engine, one room with a faint hiss, in real time. The player's own click and a short knock elsewhere, over and over, each with every lead. Reports how often the first 8 ms come out more than 1 dB short. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [,,DIR,LEADS='0,.003,.006,.012,.15']=process.argv,TIMES=+(process.env.TIMES||30),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}
 fs.readFile(path.join(DIR,decodeURIComponent(q.url.split('?')[0]).replace(/^\/pb3d/,'')),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/');
 const out=await p.evaluate(async({LEADS,TIMES})=>{const nap=s=>new Promise(r=>setTimeout(r,s*1000)),c=new AudioContext({sampleRate:48000});await c.resume();
  await c.audioWorklet.addModule(URL.createObjectURL(new Blob([`registerProcessor('cap',class extends AudioWorkletProcessor{process([i]){const l=i[0];this.n=Math.max((this.n??0)+128,currentFrame);if(l)this.port.postMessage([this.n,l.slice(),(i[1]||l).slice()]);return true}})`],{type:'application/javascript'})));
  const cap=new AudioWorkletNode(c,'cap',{channelCount:2,channelCountMode:'explicit'}),z=c.createGain();let got=[];z.gain.value=0;cap.connect(z);z.connect(c.destination);cap.port.onmessage=e=>got.push(e.data);
  const w=await PBWorld.create(c,{out:cap,flat:cap,push:0,barriers:0}),world={rooms:{r:{x:[-3,3],z:[-4,4],high:3,wall:'stone',floor:'stone'}}};await w.prepare(world);w.load(world);w.listener(0,0,0);setInterval(()=>w.frame(1/60),16);
  const B=c.createBuffer(1,48000,48000),y=B.getChannelData(0);for(let i=0;i<48000;i++)y[i]=(Math.random()-.5)*.001;w.play(B,{loop:true,x:2,z:2,g:1,ref:1});
  const k=c.createBuffer(1,2400,48000),q=k.getChannelData(0);for(let i=0;i<192;i++)q[i]=.5*Math.sin(i*2*Math.PI*1500/48000)*(1-i/192);await nap(.6);const o={};
  for(let t=0;t<TIMES;t++)for(const what of ['click','elsewhere'])for(const lead of LEADS){got=[];await nap(.04+Math.random()*.016);const at=c.currentTime;if(what==='click')w.click({skill:0,easy:0,delay:lead});else w.play(k,{x:0,z:-2,y:1.4,g:1,ref:1,delay:lead});await nap(.3+lead);
   const F=Math.round(at*48000)-480,N=48000*(.2+lead)|0,e=new Float32Array(N);let heard=0;for(const [f,l,r] of got)for(let i=0;i<128;i++){const n=f+i-F;if(n>=0&&n<N){e[n]=l[i]**2+r[i]**2;heard++}}
   let top=0,s=0;for(let i=0;i<384;i++)s+=e[i];for(let i=384;i<N;i++){s+=e[i]-e[i-384];top=Math.max(top,s)}(o[what+' '+lead]||=[]).push([10*Math.log10(top+1e-14),N-heard])}
  return o},{LEADS:LEADS.split(',').map(Number),TIMES});
 for(const what of ['click','elsewhere']){const ks=Object.keys(out).filter(k=>k.startsWith(what)),whole=out[ks.at(-1)].map(v=>v[0]).sort((a,b)=>a-b)[TIMES>>1];for(const k of ks){const v=out[k].filter(x=>x[1]<200).map(x=>x[0]-whole);console.log(k.padEnd(16),'heard',v.length,' short by over 1 dB:',v.filter(x=>x<-1).length,' worst',Math.min(...v).toFixed(1))}}
 await b.close();srv.close()});
