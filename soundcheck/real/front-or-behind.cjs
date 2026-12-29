/* Renders the sounds for front-or-behind.html through the engine, once with the old head and once with the new.
   Needs R (an engine checkout) and /tmp/fb/src/v0.wav to v3.wav, 2.6 seconds each of dry speech. */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const R=process.env.ROOT,T={'.js':'application/javascript','.wasm':'application/wasm','.wav':'audio/wav','.html':'text/html','.bin':'application/octet-stream'};
const s=http.createServer((q,r)=>{const u=q.url.split('?')[0];if(u==='/')return r.setHeader('content-type','text/html'),r.end('<!doctype html><script src=/pb3d/pb3d.js></script><script src=/pb3d/ears.js></script>');const f=u.startsWith('/src')?'/tmp/fb'+u:R+u;if(!fs.existsSync(f))return r.writeHead(404).end();r.setHeader('content-type',T[path.extname(f)]||'text/plain');fs.createReadStream(f).pipe(r)}).listen(0,async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(`http://127.0.0.1:${s.address().port}/`);
 const o=await p.evaluate(async()=>{
  const ctx=new AudioContext({sampleRate:48000});await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([`registerProcessor('cap',class extends AudioWorkletProcessor{process([i]){const l=i[0],r=i[1]||l;this.port.postMessage([l?l.slice():new Float32Array(128),r?r.slice():new Float32Array(128)]);return true}})`],{type:'application/javascript'})));
  const cap=new AudioWorkletNode(ctx,'cap',{channelCount:2,channelCountMode:'explicit'}),z=ctx.createGain();z.gain.value=0;cap.connect(z);z.connect(ctx.destination);let rec=null;cap.port.onmessage=e=>rec?.push(e.data);
  const get=async n=>ctx.decodeAudioData(await(await fetch('/src/'+n)).arrayBuffer()),V=[];for(let i=0;i<4;i++)V.push(await get('v'+i+'.wav'));
  // a walk on the spot: heel and toe scuffs with every pitch in them
  const st=ctx.createBuffer(1,48000*2.6,48000),d=st.getChannelData(0);let q=7;const rnd=()=>(q=(Math.imul(1664525,q)+1013904223)>>>0)/2147483648-1;let lo=0;for(let k=0;k<5;k++)for(let i=0;i<9600;i++){const t=i/48000,x=rnd();lo+=.25*(x-lo);d[Math.floor((.1+k*.5)*48000)+i]+=.22*(.6*x+.9*lo)*(1-Math.exp(-t/.0015))*Math.exp(-t/.022)}
  await PB3D.load(ctx,{profile:0});PB3D.room(ctx,{walls:.25,floor:.35,half:4});const out=[];
  for(const [head,id] of [[0,'D1'],[8,'H3']]){await PB3D.fit(ctx,{profile:head});await new Promise(r=>setTimeout(r,500));
   for(const [k,buf,az] of [[0,V[0],0],[1,V[1],180],[2,st,12],[3,st,168],[4,V[2],-15],[5,V[3],195],[6,V[2],180],[7,V[0],165]]){
    const n=PB3D.create(ctx),s=ctx.createBufferSource(),a=az*Math.PI/180;s.buffer=buf;n.positionX.value=1.8*Math.sin(a);n.positionY.value=k===2||k===3?-1.4:0;n.positionZ.value=-1.8*Math.cos(a);s.connect(n.input);n.connect(cap);await new Promise(r=>setTimeout(r,300));rec=[];s.start();await new Promise(r=>setTimeout(r,3100));const x=rec;rec=null;n.disconnect();
    const f=new Float32Array(x.length*256);x.forEach(([l,r],i)=>{for(let j=0;j<128;j++){f[i*256+2*j]=l[j];f[i*256+2*j+1]=r[j]}});const u=new Uint8Array(f.buffer);let t='';for(let i=0;i<u.length;i+=8192)t+=String.fromCharCode(...u.subarray(i,i+8192));out.push([id,k,az,btoa(t)])}}
  return out});
 for(const [h,k,az,x] of o)fs.writeFileSync(`/tmp/fb/${h}_${k}_${az}.f32`,Buffer.from(x,'base64'));console.log(o.length,'clips');await b.close();s.close()});
