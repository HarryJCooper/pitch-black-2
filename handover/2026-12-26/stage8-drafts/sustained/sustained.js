// Opt-in native QA only. Actual game entry/ambient/dialogue, then synthetic
// 18-source sustained stress. No player save; native wrapper uses a fresh store.
const profile=__PROFILE__,stressMs=__STRESS_MS__,out={schema:1,profile,screen:[innerWidth,innerHeight],ua:navigator.userAgent,entries:[],phase:'start',seconds:stressMs/1000,errors:[]};
const mem=()=>PB.memorySnapshot(),metrics=()=>PBHRTF.metrics?.()||null;
const begin=performance.now();let aborted=false;
const fail=message=>{throw Error(message)};
const guard=()=>{
 if(aborted||globalThis.__pbSustainedAbort)fail('Native safety stop');
 if(document.hidden)fail('WebView hidden');
 if(performance.now()-begin>stressMs+54000)fail('Diagnostic wall limit');
 if(PB.ctx?.state!=='running')fail('Audio context not running: '+PB.ctx?.state);
 if(document.getElementById('game')?.classList.contains('paused'))fail('Game paused');
 if(document.getElementById('error')?.hidden===false)fail('Game load error: '+document.getElementById('error').textContent);
};
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
function monitor(label,t0=performance.now()){
 let beforeAudio=PB.ctx.currentTime,prev=t0,pa=beforeAudio,frames=[],stalled=0,clockBackwards=0,unchangedRunMs=0,maxUnchangedMs=0,sourceMax=0;
 let peak=0,marks=[],lastMark=-Infinity,metricStart=metrics();
 return {
  sample(now){
   const a=PB.ctx.currentTime,dt=Math.max(0,now-prev),m=mem();
   if(a<pa)clockBackwards++;
   if(a===pa){unchangedRunMs+=dt;maxUnchangedMs=Math.max(maxUnchangedMs,unchangedRunMs);stalled++}else unchangedRunMs=0;
   frames.push(dt);prev=now;pa=a;
   sourceMax=Math.max(sourceMax,m.activeSources);peak=Math.max(peak,m.decodedBytes);
   if(now-t0-lastMark>=5000){lastMark=now-t0;marks.push({elapsedMs:Math.round(lastMark),memory:m,audioClock:a,frames:frames.length,liveSources:[...PB.srcs].filter(s=>!s.dead&&!s.stopping).length,hrtfMetrics:metrics()})}
  },
  finish(){
   const wall=(prev-t0)/1000,audio=pa-beforeAudio,sorted=frames.slice().sort((a,b)=>a-b),pct=p=>sorted[Math.floor((sorted.length-1)*p)]||0;
   return {label,wall,audio,clockRatio:wall?audio/wall:0,frames:frames.length,frameP50Ms:pct(.5),frameP95Ms:pct(.95),frameP99Ms:pct(.99),frameMaxMs:sorted.at(-1)||0,framesOver50Ms:frames.filter(n=>n>50).length,stationaryClockSamples:stalled,maxStationaryClockMs:maxUnchangedMs,clockBackwards,sourceMax,peakDecodedBytes:peak,marks,hrtfMetricsBefore:metricStart,hrtfMetricsAfter:metrics(),memory:mem()}
  }
 };
}
const error=e=>{if(out.errors.length<12)out.errors.push(String(e.message||e.reason?.message||e.reason||'Unhandled resource error'))};
addEventListener('error',error);addEventListener('unhandledrejection',error);
try{
 if(!PB.go||!PB.memorySnapshot||!PBHRTF?.select)fail('Episode Two diagnostic API unavailable');
 for(let j=0;j<30&&document.hidden;j++)await new Promise(r=>setTimeout(r,100));
 if(document.hidden)fail('WebView not visible');
 await PB.start();PB.setLevels({master:.000001});await PBHRTF.select(profile,PB.ctx.sampleRate);guard();
 // Real production scene transitions, not fast simulated game time. Each
 // entry runs its normal beginning for 11s, no input/skip, allowing prefetch.
 for(const scene of [2,19,2]){
  out.phase='scene-'+scene;
  const old=new Set(PB.srcs),before=mem(),t=performance.now(),mo=monitor(out.phase,t);
  await PB.go(scene);
  let sound=null,voice=null,loaded=null;
  do {
   const now=await frame();guard();mo.sample(now);
   if(PB.state.scene!==scene)fail('Unexpected scene '+PB.state.scene);
   const fresh=[...PB.srcs].filter(s=>!old.has(s)&&!s.dead&&!s.stopping&&s.g>0&&s.dur>0);
   if(!sound&&fresh.length){sound={id:fresh[0].n,ms:Math.round(now-t)};loaded=mem();}
   const v=fresh.find(s=>s.n.startsWith('v_'));
   if(v&&!voice)voice={id:v.n,ms:Math.round(now-t)};
   if(now-t>6000&&(!sound||!voice))fail('No scene sound/voice within six seconds: '+scene);
  } while(performance.now()-t<11000);
  out.entries.push({scene,before,sound,voice,loaded,...mo.finish()});
 }
 // Cancel the actual scene before constructing an intentionally worst-case
 // sustained workload. No scene logic controls these diagnostic sources.
 out.phase='stress-load';PB.cancel();
 const stock=['market','lw_market','fire','cab','fountain','wind','lw_vault','siren','bell0','step0','step1','ep_rail_amb','ep_waterpump','ep_clockwork','ep_platform_creak','husk','breath','chain','whistle','good'];
 await PB.need(stock);guard();
 PB.setRoom(2.1,.38,3200,.04);
 let live=[];
 const startStress=performance.now();
 const add=(i)=>{const a=i*Math.PI*2/18,d=2+i%7*1.7;return PB.play(stock[i%stock.length],{x:Math.sin(a)*d,z:Math.cos(a)*d,g:.16,ref:3,mode:i%3===0?'poi':'world',loop:true,wet:.3,rate:1+i%3*.025})};
 for(let j=0;j<18;j++)live.push(add(j));
 if(live.some(s=>!s.s||s.dur<=0))fail('Missing diagnostic source');
 out.phase='stress';let nextRoom=8000,nextSwap=2000,swaps=0,rooms=0,minimumLive=18;
 const mo=monitor('moving 18-source stress',startStress);
 do{
  const now=await frame();guard();const age=now-startStress;
  mo.sample(now);PB.me.h=age*.0014;PB.me.x=Math.sin(age*.001)*1.4;
  if(age>=nextRoom){nextRoom+=8000;if(++rooms%2)PB.setRoom(.45,.17,5500,.012);else PB.setRoom(2.8,.44,2500,.055)}
  // Re-create one source every 2s so the test includes genuine node/IR
  // allocation and retirement, not only 18 fixed nodes looping forever.
  if(age>=nextSwap){nextSwap+=2000;const i=swaps++%18;live[i].stop(.08);live[i]=add(i);}
  minimumLive=Math.min(minimumLive,live.filter(s=>!s.dead&&!s.stopping&&s.dur>0).length);
  if(minimumLive!==18)fail('A sustained diagnostic source stopped');
 }while(performance.now()-startStress<stressMs);
 out.stress={...mo.finish(),rooms,swaps,minimumLive};
 out.phase='retire';PB.silence(.05);
 for(let i=0;i<60&&PB.srcs.size;i++){await frame();guard();}
 out.final=mem();
 if([...PB.srcs].some(s=>!s.dead))fail('Sustained sources did not retire');
 out.phase='done';
}catch(e){out.error={message:String(e.message||e),stack:String(e.stack||''),hidden:document.hidden,phase:out.phase};}
finally{
 aborted=true;
 out.totalSeconds=(performance.now()-begin)/1000;
 removeEventListener('error',error);removeEventListener('unhandledrejection',error);
 try{PB.cancel(true);await PB.ctx?.suspend();}catch(e){}
}
return JSON.stringify(out);
