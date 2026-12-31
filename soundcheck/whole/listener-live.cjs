/* Follow the Listener played live, in real time, as a player hears it: what drawing offline can't show.
   node listener-live.cjs GAME_FOLDER OUT.f32 LEVEL SECONDS      then blocks.py OUT.f32 */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [,,REPO,out,level='0',secs='70']=process.argv,T={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0],f=p==='/play.js'?path.join(REPO,'stealth/tests/play.js'):p.startsWith('/pb3d/')?path.join(REPO,p):path.join(REPO,'stealth/site',path.basename(p));
  if(p==='/blank'){r.writeHead(200,{'content-type':'text/html'});return r.end(['pb3d/pb3d.js','pb3d/world.js','pb3d/rain.js','world.js','sound.js','data.js','game.js','levels.js','play.js'].map(x=>`<script src="/${x}"></script>`).join(''))}
  fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(0,async()=>{
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),page=await b.newPage();page.on('pageerror',e=>console.log('PAGE',e.message));
  page.on('console',m=>{if(m.text().startsWith('[shut off]'))console.log(m.text())});await page.addInitScript("{const N=window.AudioWorkletNode;window.AudioWorkletNode=class extends N{constructor(c,n,o){super(c,n,o);this.addEventListener('processorerror',e=>console.log('[shut off] '+n+' at '+c.currentTime.toFixed(1)+' s '+(e.message||'')))}}}");
  await page.goto(`http://localhost:${srv.address().port}/blank`);const fd=fs.openSync(out,'w');await page.exposeFunction('chunk',s=>{fs.writeSync(fd,Buffer.from(s,'base64'))});
  console.log(await page.evaluate(async({i,secs})=>{
    const D=HUSH_DATA,all=new Uint8Array(D.size);let o=0;for(const p of D.parts){const b=new Uint8Array(await(await fetch('/'+p)).arrayBuffer());all.set(b,o);o+=b.length}
    const ctx=new AudioContext({sampleRate:48000}),clips={},real=ctx.destination;await ctx.resume();for(const [n,[at,len,loop]] of Object.entries(D.index)){const b=await ctx.decodeAudioData(all.buffer.slice(at,at+len));if(loop)b.loop=loop;clips[n]=b}
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([`registerProcessor('cap',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(9600*2);this.n=0}process([i]){const l=i[0],r=i[1]||l;for(let k=0;k<128;k++){this.b[this.n++]=l?l[k]:0;this.b[this.n++]=l?r[k]:0}if(this.n>=this.b.length){this.port.postMessage(this.b.slice());this.n=0}return true}})`],{type:'text/javascript'})));
    const cap=new AudioWorkletNode(ctx,'cap',{channelCount:2,channelCountMode:'explicit'}),z=ctx.createGain();z.gain.value=0;cap.connect(z);z.connect(real);Object.defineProperty(ctx,'destination',{value:cap});
    cap.port.onmessage=e=>{const u=new Uint8Array(e.data.buffer);let s='';for(let q=0;q<u.length;q+=32768)s+=String.fromCharCode.apply(null,u.subarray(q,q+32768));chunk(btoa(s))};
    const M=await Snd.create(ctx,clips);W.seed(7919+i);const g=new Hush.Game({mixer:M,lines:D.lines,store:{heard:i>0?['d_lean','h_again']:[]},caption(){}}),bot=new Player(g,{});let end=0;g.load(i).then(()=>end=1,e=>{end=e.stack});
    const t0=ctx.currentTime;let last=t0;await new Promise(ok=>{const id=setInterval(()=>{const t=ctx.currentTime,dt=Math.min(.05,t-last);if(dt<=0)return;last=t;if(!end)bot.update(dt);g.frame(dt);if(t-t0>secs||end){clearInterval(id);ok()}},16)});await new Promise(r=>setTimeout(r,300));return ['level',i,'played',(ctx.currentTime-t0).toFixed(0),end].join(' ')},{i:+level,secs:+secs}));
  await b.close();srv.close()});
