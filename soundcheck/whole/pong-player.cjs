// Plays the Dusklight Open like a person and keeps the game's final stereo output as 32-bit float.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE),fs=require('fs');
const [,,url,out,maxMin='110']=process.argv;
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const p=await b.newPage({viewport:{width:840,height:860}});const errs=[];
p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error'||/missing|decode/i.test(m.text()))errs.push(m.text())});
const fd=fs.openSync(out+'.pcm','w');let seq0=0,bytes=0;
await p.exposeBinding('qaChunk',(_,s,x)=>{if(s!==seq0)throw Error('chunk order');seq0++;const q=Buffer.from(x,'base64');bytes+=q.length;fs.writeSync(fd,q);});
const log=fs.createWriteStream(out+'.jsonl');await p.exposeBinding('qaLog',(_,r)=>{log.write(r+'\n')});
await p.addInitScript(`(${()=>{
 const A=window.AudioContext;window.AudioContext=class extends A{constructor(o){super({...o,sampleRate:48000});}};
 const conn=AudioNode.prototype.connect,res=AudioContext.prototype.resume;let cap=null;
 const code=`registerProcessor('cap',class extends AudioWorkletProcessor{constructor(){super();this.s=0;this.n=0;this.b=new Float32Array(96000);this.port.onmessage=()=>{this.f();this.port.postMessage({done:1})}}f(){if(this.n){const c=this.b.slice(0,this.n);this.port.postMessage({s:this.s++,c:c.buffer},[c.buffer]);this.n=0}}process(i){const l=i[0][0],r=i[0][1]||l;for(let k=0;k<128;k++){this.b[this.n++]=l?l[k]:0;this.b[this.n++]=r?r[k]:0;if(this.n===96000)this.f()}return true}})`;
 async function install(c,node){cap={chain:Promise.resolve()};const u=URL.createObjectURL(new Blob([code],{type:'application/javascript'}));await c.audioWorklet.addModule(u);
  const w=cap.w=new AudioWorkletNode(c,'cap',{numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'}),z=c.createGain();z.gain.value=0;conn.call(node,w);conn.call(w,z);conn.call(z,c.destination);
  w.port.onmessage=({data:d})=>{if(d.done){cap.chain.then(()=>cap.fin());return;}const y=new Uint8Array(d.c);let s='';for(let i=0;i<y.length;i+=8192)s+=String.fromCharCode(...y.subarray(i,i+8192));const x=btoa(s);cap.chain=cap.chain.then(()=>qaChunk(d.s,x));};}
 let inst=null;AudioNode.prototype.connect=function(d,...a){const r=conn.call(this,d,...a);if(!inst&&d instanceof AudioDestinationNode&&this instanceof WaveShaperNode)inst=install(this.context,this);return r;};
 AudioContext.prototype.resume=function(){return(inst||Promise.resolve()).then(()=>res.call(this))};
 window.qaFinish=()=>new Promise(f=>{cap.fin=f;cap.w.port.postMessage(1)});
}})()`);
await p.goto(url);
await p.waitForFunction(()=>window.AP?.save&&AP.startMode&&!document.querySelector('#begin').disabled,{},{timeout:60000});
await p.evaluate(({skill,ending})=>{
 AP.save.seen=1;AP.save.intro=1;AP.save.school=1;
 const tap=(k,ms=70)=>{AP.press(k);setTimeout(()=>AP.release(k),ms)};
 const voices=()=>[...PB.srcs].filter(s=>!s.dead&&(s.mode==='voice'||PB.lines[s.id||s.n]));
 let T=0,quiet=0,lastV=0,lastTap=0,modeWas='',modeAt=0,gap=.9,scoreWas='';window.STARTED=0;
 const line=o=>qaLog(JSON.stringify(o));
 AP.hook=(c,dt,gs,w)=>{
  T+=dt;const set=d=>{for(const[k,v]of[['L',-1],['R',1]])if(d===v&&!AP.held[k])AP.press(k);else if(d!==v&&AP.held[k])AP.release(k);};
  if(gs){let best=0,m=-1;for(let x=-.76;x<=.76;x+=.04){const g=Math.min(...gs.map(q=>Math.abs(q-x)))-Math.abs(x-c.x)*.1;if(g>m){m=g;best=x}}const o=best-c.x;return set(Math.abs(o)>.06?Math.sign(o):0);}
  if(!c.live)return set(0);
  for(const k of c.balls)if(k.vy>0)k.key=0;            // judge every return afresh, or one unlucky lean repeats for ever
  let q=null;for(const k of c.balls)if(!k.fake&&k.vy<0&&!(k.wait>0)&&(!q||k.y/-k.vy<q.y/-q.vy))q=k;
  if(!q)return set(0);
  if(q.key!==q.vy){q.key=q.vy;q.seen=T;q.off=(Math.random()-.5)*(1-skill)*1.5;q.tried=0;q.power=Math.random()<.45;}
  const a=c.aimInfo(q),tt=a.time;
  if(T-q.seen<.18)return set(0);                       // a listener's reaction time
  // From 2.4.0 the part of the paddle the ball meets sets the angle, so stop a little to one side.
  const goal=c.wallMode?-.8+.4*c.br.findIndex(v=>v):c.f.gap?c.gap.x:-c.q.x||1,lean=c.steers===false&&q.y<.75?Math.max(-.6,Math.min(.6,(goal-a.x)/1.2))*c.pw:0;
  const o=Math.max(-1,Math.min(1,a.x+q.off))-lean-c.p.x;let d=Math.abs(o)>c.pw*(c.steers===false?.2:.4)?Math.sign(o):0;
  if(c.f.butter&&Math.abs(o)<Math.abs(c.p.v)*.5)d=-Math.sign(c.p.v)*(Math.abs(c.p.v)>.3);
  if(c.steers!==false&&tt<(window.SWING===0?.08:.07)&&Math.abs(o)<c.pw*.6){const want=c.wallMode?-.8+.4*c.br.findIndex(v=>v):c.f.gap?c.gap.x:-c.q.x||1;d=Math.sign(want-q.x);}
  set(d*(c.f.flip?-1:1));
  if(window.SWING!==0&&tt<.12&&!q.tried){q.tried=1;if(window.SWING===1||Math.random()<skill)tap('A');}
  if(c.fury>=100&&!c.wallMode&&Math.random()<.02)tap('U');
 };
 const seen=new WeakSet();
 setInterval(()=>{if(!PB.ctx)return;const t=PB.now(),m=document.getElementById('pad').dataset.m,c=AP.C,vs=voices();
  for(const s of PB.srcs)if(!seen.has(s)){seen.add(s);if(s.mode==='voice'||PB.lines[s.id||s.n])line([+t.toFixed(2),'V',s.id||s.n]);}
  if(vs.length)lastV=t;const mk=m+':'+(c?.label||'').replace(/\d.*/,'');if(mk!==modeWas){modeWas=mk;modeAt=t;line([+t.toFixed(2),'M',m,c?.label||'',AP.save.prog,AP.save.openStage||'']);}
  const sc=c?.score?.join(':');if(sc&&sc!==scoreWas){scoreWas=sc;line([+t.toFixed(2),'S',c.label,sc]);}
  if(!AP.onTap||t-lastTap<1.2||(c&&c.live))return;
  const calm=t-Math.max(lastV,modeAt);
  if(m==='pick'&&calm>.8){lastTap=t;const end=/Person/.test(document.getElementById('kL').textContent);tap(end?ending:Math.random()<.65?'L':'R');line([+t.toFixed(2),'PICK',end?ending:'?']);}
  else if(m==='next'&&calm>2.9){lastTap=t;tap('L');}
  else if(m==='game'&&!c&&calm>.35){lastTap=t;tap('A');line([+t.toFixed(2),'BOUNCE']);}
 },40);
 window.TOURDONE=0;const w=AP.save;setInterval(()=>{if(!document.getElementById('home').hidden)return;const m=document.getElementById('pad').dataset.m;window.QM=[PB.ctx&&PB.now(),m,w.prog,w.openStage,AP.C?.label,AP.C?.score?.join(':')];},500);
},{skill:+(process.env.SKILL||.9),ending:process.env.ENDING||'R'});
if(process.env.SWING)await p.evaluate(v=>{window.SWING=+v},process.env.SWING);
if(process.env.PROG)await p.evaluate(v=>{AP.save.prog=+v;AP.save.met.openIntro=1},process.env.PROG);
await p.evaluate(()=>{window.QALIGHT=[];const f=PB3D.echoes;PB3D.echoes=function(c,n){QALIGHT.push([+(PB.now?.()||0).toFixed(1),n]);return f.apply(this,arguments)};let was;setInterval(()=>{const e=PB.inEngine?.();if(e!==was){was=e;QALIGHT.push([+(PB.now?.()||0).toFixed(1),'engine '+e])}},500)});
await p.evaluate(()=>{document.querySelector('[data-mode-start=tour]')?.click()||0;setTimeout(()=>AP.startMode('tour'),50)});
const t0=Date.now();let max=0,done=0;
while(Date.now()-t0<maxMin*60000){await new Promise(r=>setTimeout(r,1000));const q=await p.evaluate(()=>window.QM);
 if((Math.round((Date.now()-t0)/1000)%20)===0)console.log(JSON.stringify(q),JSON.stringify(await p.evaluate(()=>QALIGHT)));
 const f=await p.evaluate(()=>{const m=document.getElementById('pad').dataset.m;return {prog:AP.save.prog,m,home:!document.getElementById('home').hidden}});
 max=Math.max(max,f.prog);if(max===11&&f.prog===0&&(f.m==='menu'||f.home)){done=1;break;}if(max===11&&f.prog===0){done=2;}
}
await p.evaluate(()=>qaFinish());fs.closeSync(fd);
console.log('END',JSON.stringify({done,max,bytes,secs:bytes/8/48000,errs}));await b.close();process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
