'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const body=fs.readFileSync(__dirname+'/sustained.js','utf8').replace('__PROFILE__','"D1"').replace('__STRESS_MS__','60000');
const execute=new Function('PB','PBHRTF','document','performance','requestAnimationFrame','addEventListener','removeEventListener','innerWidth','innerHeight','navigator','globalThis','setTimeout','return async()=>{'+body+'}');
async function scenario(fault){
 let t=0,clock=0,entered=0,sceneAt=0,started=0,step=0;
 const bindings={__pbSustainedAbort:false},events={};const doc={hidden:false,getElementById:id=>id==='error'?{hidden:true}:{classList:{contains:()=>false}}};
 let sources=new Set();
 const add=(n)=>{const s={n,g:1,dur:3,s:{},stop(){this.stopping=this.dead=true;sources.delete(this)}};sources.add(s);return s;}
 const me={h:0,x:0},state={scene:-1},ctx={state:'suspended',get currentTime(){return clock},suspend:async()=>{ctx.state='suspended'}};
 const pb={state,me,ctx,get srcs(){return sources},start:async()=>{ctx.state='running'},setLevels(){},memorySnapshot:()=>({activeSources:sources.size,decodedBytes:state.scene===19?125000000:150000000,packBytes:20000000,rawBytes:30000,hrtf:'D1'}),go:async scene=>{state.scene=scene;entered++;sceneAt=t;sources.clear();started=0;},cancel(){sources.clear();started=10;},play:n=>add(n),setRoom(){},need:async()=>{},silence(){sources.clear()}};
 const raf=resolve=>{t+=16.667;step++;
  if(fault==='thermal'&&t>45000)bindings.__pbSustainedAbort=true;
  if(fault==='hidden'&&t>20000)doc.hidden=true;
  if(fault==='clock'&&t>39000&&t<40500){}else if(ctx.state==='running')clock+=.016667;
  if(state.scene!==-1&&started===0&&t-sceneAt>1300){add('market');started=1;}
  if(state.scene!==-1&&started===1&&t-sceneAt>2100&&fault!=='missing'){add('v_nm_market_arrival');started=2;}
  if(fault==='source'&&t>48000&&sources.size>17){sources.values().next().value.stop();}
  queueMicrotask(()=>resolve(t));
 };
 const r=await execute(pb,{select:async()=>{},metrics:()=>({updates:step})},doc,{now:()=>t},raf,(e,f)=>events[e]=f,(e)=>delete events[e],375,667,{userAgent:'fixture'},bindings,(f)=>queueMicrotask(f))();
 return {data:JSON.parse(r),suspended:ctx.state==='suspended',sources:sources.size,events:Object.keys(events).length};
}
(async()=>{
 const success=(await scenario()).data;assert.equal(success.phase,'done');assert.deepEqual(success.entries.map(e=>e.scene),[2,19,2]);assert.ok(success.entries.every(e=>e.wall>=11&&e.sound.ms<1600&&e.voice.ms<2300&&e.clockRatio>.99));assert.ok(success.stress.wall>=60);assert.equal(success.stress.minimumLive,18);assert.equal(success.stress.swaps,30);assert.equal(success.stress.rooms,7);assert.equal(success.final.activeSources,0);
 for(const [name,message] of [['thermal','Native safety stop'],['hidden','WebView hidden'],['missing','No scene sound/voice'],['source','A sustained diagnostic source stopped']]){
  const r=await scenario(name);assert.ok(r.data.error.message.includes(message),name+' '+JSON.stringify(r.data.error));assert.ok(r.suspended);assert.equal(r.sources,0);assert.equal(r.events,0);
 }
 const frozen=(await scenario('clock')).data;assert.ok(frozen.stress.maxStationaryClockMs>1000);
 console.log(JSON.stringify({complete:true,actualEntrySlots:success.entries.length,stressSeconds:success.stress.wall,stressSwaps:success.stress.swaps,roomChanges:success.stress.rooms,trajectory:'simulated time/audio/scene fixture',detectedFrozenAudioMs:frozen.stress.maxStationaryClockMs,safetyStop:true,hiddenAbort:true,missingVoiceAbort:true,sourceLossAbort:true,noBrowserOrDevice:true},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
