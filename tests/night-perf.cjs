/* Exact production engine on isolated desktop WebKit or Chrome mobile viewport.
   The 4x CDP slowdown is a JS stress proxy, NOT an iPhone hardware benchmark. */
const pw=require('./pw.cjs'),fs=require('fs'),assert=require('node:assert/strict');
const kind=process.env.BROWSER||'chromium',rate=Number(process.env.CPU_RATE||1),url=process.env.GAME_URL||'http://127.0.0.1:53967';
(async()=>{const browser=await pw[kind].launch(kind==='chromium'?{headless:true,channel:'chrome'}:{headless:true});
try{
 const p=await browser.newPage({viewport:{width:375,height:667},hasTouch:true,isMobile:true});const errors=[],warnings=[];
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.type()==='warning')warnings.push(m.text())});
 await p.goto(url);await p.waitForFunction(()=>document.querySelector('#ready').textContent==='Sound ready',{},{timeout:60000});
 await p.locator('#audio-check').tap();await p.waitForFunction(()=>PB.ctx?.state==='running',{},{timeout:15000});
 if(kind==='chromium'&&rate>1){const c=await p.context().newCDPSession(p);await c.send('Emulation.setCPUThrottlingRate',{rate});}
 const result=await p.evaluate(async()=>{
  const out={loads:[],profiles:[],directions:[],roomMix:{},distanceMix:{},viewport:[innerWidth,innerHeight],sampleRate:PB.ctx.sampleRate};
  PB.cancel();PB.setLevels({master:.000001});
  for(let i=0;i<PB.scenes.length;i++){
   const a=performance.now();PB.cancel();await PB.need(PB.scenes[i].need());out.loads.push({scene:i,name:PB.scenes[i].name,ms:performance.now()-a,memory:PB.memorySnapshot()});
  }
  PB.cancel();await PBHRTF.select('native',PB.ctx.sampleRate);PB.setRoom(1.25,.62,4000,.018);
  await PB.need(['ns_survey_knock0','ep_waterpump','ping']);
  const proc=PB.ctx.createScriptProcessor(1024,2,2);PB.end.disconnect(PB.ctx.destination);PB.end.connect(proc);const zero=PB.ctx.createGain();zero.gain.value=0;proc.connect(zero);zero.connect(PB.ctx.destination);let capture=null;
  proc.onaudioprocess=e=>{if(capture){const a=e.inputBuffer.getChannelData(0),b=e.inputBuffer.getChannelData(1);let L=0,R=0;for(let i=0;i<a.length;i++){L+=a[i]*a[i];R+=b[i]*b[i];}capture.push({time:PB.ctx.currentTime,energy:(L+R)/a.length,L:L/a.length,R:R/a.length});}};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  async function rec(mode,ambience,wet,pos={x:1,z:-2}){
   PB.silence(.05);await sleep(1300);PB.setLevels({master:.7,ambience,music:0});await sleep(150);
   capture=[];const start=PB.ctx.currentTime;PB.play('ns_survey_knock0',{...pos,mode,g:.9,wet,ref:3,invariant:true});
   await sleep(1050);const rows=capture;capture=null;const direct=rows.filter(x=>x.time-start<.32).reduce((n,x)=>n+x.energy,0);const tail=rows.filter(x=>x.time-start>.35).reduce((n,x)=>n+x.energy,0);
   const L=rows.reduce((n,x)=>n+x.L,0),R=rows.reduce((n,x)=>n+x.R,0);return {direct,tail,L,R,n:rows.length};
  }
  out.roomMix.poiWetAtZeroAmbience=await rec('poi',0,.95);
  out.roomMix.poiDryAtZeroAmbience=await rec('poi',0,0);
  out.roomMix.worldWetAtZeroAmbience=await rec('world',0,.95);
  out.roomMix.worldWetAtFullAmbience=await rec('world',1,.95);
  out.distanceMix.near=await rec('poi',1,.38,{x:0,z:-2});
  out.distanceMix.far=await rec('poi',1,.38,{x:0,z:-9});
  // A single dry cue at the same distance on opposite sides; no human
  // threshold asserted, actual live final output energy signs only.
  out.distanceMix.left=await rec('poi',1,0,{x:-3,z:-1});
  out.distanceMix.right=await rec('poi',1,0,{x:3,z:-1});
  proc.disconnect();zero.disconnect();PB.end.disconnect(proc);PB.end.connect(PB.ctx.destination);PB.setLevels({master:.000001,ambience:1,music:1});PB.cancel();
  const market=['market','lw_market','fire','cab','fountain','wind','lw_vault','siren','bell0','step0','step1','ep_rail_amb','ep_waterpump','ep_clockwork','ep_platform_creak','husk','breath','chain','whistle','good'];
  await PB.need(market);
  const percentile=(a,p)=>{const q=[...a].sort((x,y)=>x-y);return q[Math.floor((q.length-1)*p)]||0};
  for(const profile of ['native','D1','D2']){
   await PBHRTF.select(profile,48000);const d={profile,sides:[]};
   for(const x of [-3,3]){
    const ac=new OfflineAudioContext(2,4800,48000),bb=ac.createBuffer(1,480,48000),a=bb.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.sin(2*Math.PI*1800*i/48000)*Math.sin(Math.PI*i/480)*.25;
    const src=ac.createBufferSource();src.buffer=bb;const node=PBHRTF.create(ac)||new PannerNode(ac,{panningModel:'HRTF',distanceModel:'linear',rolloffFactor:0});if(node.positionX)node.positionX.value=x;else node.setPosition(x,0,-.01);src.connect(node.input||node);node.connect(ac.destination);src.start();const b=await ac.startRendering(),en=i=>b.getChannelData(i).reduce((s,v)=>s+v*v,0);d.sides.push({x,L:en(0),R:en(1)});
   }
   d.correct=d.sides[0].L>d.sides[0].R*1.25&&d.sides[1].R>d.sides[1].L*1.25;out.directions.push(d);
   await PBHRTF.select(profile,PB.ctx.sampleRate);PB.setRoom(2.1,.38,3200,.04);const sources=[];
   for(let j=0;j<18;j++){const a=j*Math.PI*2/18,dist=2+(j%7)*1.7;sources.push(PB.play(market[j],{x:Math.sin(a)*dist,z:Math.cos(a)*dist,mode:j%3===0?'poi':'world',loop:true,g:.16,ref:3,wet:.3}));}
   const metricsBefore=PBHRTF.metrics?.()||null;const dt=[],start=performance.now(),at=PB.now();let prev=start,frames=0,stall=0;
   await new Promise(resolve=>{function frame(t){dt.push(t-prev);prev=t;frames++;PB.me.h=(t-start)*.0014;PB.me.x=Math.sin((t-start)*.001)*1.4;if(frames===50)PB.setRoom(.42,.15,5500,.012);if(frames===120)PB.setRoom(2.8,.44,2500,.055);if(PB.ctx.state!=='running')stall++;if(t-start<6000)requestAnimationFrame(frame);else resolve();}requestAnimationFrame(frame);});
   const wall=(performance.now()-start)/1000,clock=PB.now()-at;out.profiles.push({profile,frames,wall,clock,clockRatio:clock/wall,frameMedianMs:percentile(dt,.5),frameP95Ms:percentile(dt,.95),frameMaxMs:Math.max(...dt),framesOver50ms:dt.filter(x=>x>50).length,stall,memory:PB.memorySnapshot(),hrtfMetricsBefore:metricsBefore,hrtfMetricsAfter:PBHRTF.metrics?.()||null});PB.silence(.08);await sleep(350);
  }
  out.final=PB.memorySnapshot();return out;
 });
 const r={kind,rate,result,errors,warnings};fs.writeFileSync(process.env.OUT||'tests/night-perf-'+kind+'-'+rate+'.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r,null,2));
 assert.deepEqual(errors,[]);assert.ok(result.directions.every(x=>x.correct));assert.ok(result.profiles.every(x=>x.stall===0&&x.clockRatio>.95&&x.clockRatio<1.05));
 assert.ok(result.roomMix.poiWetAtZeroAmbience.tail>result.roomMix.poiDryAtZeroAmbience.tail+1e-8,'POI wet tail remains with ambient zero');assert.ok(result.roomMix.worldWetAtFullAmbience.direct>result.roomMix.worldWetAtZeroAmbience.direct*10+1e-8,'world ambience fader applies');
 assert.ok(result.distanceMix.near.direct>result.distanceMix.far.direct*1.5,'near cue direct energy exceeds far cue');assert.ok(result.distanceMix.left.L>result.distanceMix.left.R&&result.distanceMix.right.R>result.distanceMix.right.L,'actual live left/right energy reverses');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
