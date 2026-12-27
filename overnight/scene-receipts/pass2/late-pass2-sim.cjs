/* Narrow deterministic simulation, no browser/audio decode. Real map, route,
   confirmation helpers and C/D state machines are loaded verbatim. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const game=fs.readFileSync('game.js','utf8');
const maps=game.slice(game.indexOf('function acousticMap('),game.indexOf('// ------------------------------------------------------------------ 2. district five'));
const confirm=game.slice(game.indexOf('function setConfirmGoal('),game.indexOf('/* The Repeat button:'));
const drivers=['tests/epic-c-driver.js','tests/epic-d-driver.js'].map(f=>fs.readFileSync(f,'utf8'));
function fixture(){
 const s={console,Math};vm.createContext(s);
 const S={scene:17,mode:'none',falls:0,world:null},me={x:0,z:0,h:0},held={},presses=[],ticks=new Set(),srcs=new Set(),storage=new Map(),events=[],modes=new Set();
 let t=0,drive=()=>{},frames=0;
 const PB={state:S,me,srcs,loops:{},lines:{nl_tower_route:['ear','test']},focus:0,focusEnd:0,zoomOn:false,now:()=>t,setRoom(){},silence(){},musicVol(){}};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+(b-a)*.5,pick=a=>a[0],rel=(x,z)=>({a:Math.atan2(Math.sin(Math.atan2(x-me.x,-(z-me.z))-me.h),Math.cos(Math.atan2(x-me.x,-(z-me.z))-me.h)),d:Math.hypot(x-me.x,z-me.z)});
 PB.rel=rel;
 function play(n,o={}){const v={n,g:1,dur:.25,start:t,...o,dead:false,stop(){this.dead=true;this.g=0;srcs.delete(this)},fade(g){this.g=g}};srcs.add(v);events.push({n,t,phase:S.world?.phase,x:me.x,z:me.z});return v;}
 const fx=(n,o)=>play(n,o),me_=play,tick=f=>{ticks.add(f);return ()=>ticks.delete(f)};
 function clearInput(){for(const k in held)held[k]=false;presses.length=0}
 function tap(k){presses.push({k})}function mode(m){clearInput();S.mode=m;modes.add(m)}
 function take(ks){const i=presses.findIndex(p=>ks.includes(p.k));return i<0?null:presses.splice(i,1)[0]}
 const set=(k,on)=>held[k]=!!on;
 function advance(dt){t+=dt;for(const v of srcs)if(!v.loop&&t>v.start+v.dur+.02)v.stop();drive({G:S,held,src:[...srcs],fresh:[],t,tap,set,release:clearInput,PB,opts:{}});for(const f of [...ticks])f(dt,t);frames++}
 async function wait(n){const end=t+n;while(t<end)advance(.04)}
 async function until(fn,max=1e9){const start=t;for(;;){let v=fn();if(v)return v;if(t-start>=max)return false;if(t-start>420)throw Error('stalled '+JSON.stringify({world:S.world,goal:S.goal,me,held,mode:S.mode}));advance(.04)}}
 async function say(id){const v=play('v_'+id,{mode:'self'});PB.focusEnd=t+v.dur;await wait(.28);return v}
 function bark(id){const v=play('v_'+id,{mode:'self'});PB.focusEnd=t+v.dur;return v}
 async function choose(a,b){mode('choice');const r=await until(()=>take('LR'));mode('none');return r.k}
 const store={get:(k,d)=>storage.get(k)??d,set:(k,v)=>storage.set(k,v)};
 const put=(x,z,h=0)=>Object.assign(me,{x,z,h});
 Object.assign(s,{PB,S,me,rel,clamp,rnd,pick,held,levels:{guide:1},play,fx,me_,tick,wait,until,bark,now:()=>t,take,window:s});
 vm.runInContext(maps+'\n'+confirm+'\nthis.mapAPI={acousticMap,navigateMap,routeCue,setConfirmGoal,confirmArrival};',s);
 for(const d of drivers)vm.runInContext(d,s);for(const f of ['epic-part-c.js','epic-part-d.js'])vm.runInContext(fs.readFileSync(f,'utf8'),s);
 const api={PB,S,store,mode,held,take,registerMode(){},clearInput,say,bark,play,fx,me_,put,tick,wait,until,rel,choose,clamp,rnd,pick,soft:()=>1,pace:()=>1,V:()=>[],FIGHTFX:[],...s.mapAPI};
 const [C,D]=PB.epicParts.map(f=>f(api));
 return {S,PB,me,store,storage,events,modes,C,D,setDrive:f=>drive=f,driver:s.epicQADrivers,clock:()=>t,ticks,advance};
}
function steer(args,goal){const {PB,set}=args;const p=PB.rel(goal.x,goal.z),a=Math.abs(p.a)<.13;set('Z',false);set('F',a);set('L',p.a<-.13);set('R',p.a>.13);}
async function towerTest(){
 const f=fixture();let staleSent=false,holdStart=null,holdId=null,checks=[],panelHold=null,panelVerified=false;
 f.setDrive(a=>{const w=a.G.world;if(w?.phase==='tower-deck'&&a.G.mode==='walk'){
  if(!staleSent){a.tap('I');staleSent=true;} // must not bank an invisible future interaction
  const v=w.discoveryClues.find(x=>!w.discoveries.includes(x.id));
  if(v){
   if(w.near===v.id){a.release();if(holdId!==v.id){holdId=v.id;holdStart=a.t;}
    if(a.t-holdStart<.75){assert(!w.discoveries.includes(v.id));a.set('Z',true);return;}
    if(!checks.includes(v.id)){checks.push(v.id);a.tap('I');return;}
   }
   steer(a,a.PB.map.route(v));return;
  }
  if(a.G.goal?.confirm&&a.PB.rel(a.G.goal.x,a.G.goal.z).d<a.G.goal.confirmRadius){
   a.release();if(panelHold===null)panelHold=a.t;
   if(a.t-panelHold<.8){a.set('Z',true);assert.equal(w.phase,'tower-deck');return;}
   panelVerified=!!a.G.goal.confirmPrompted;a.tap('I');return;
  }
 }
 f.driver.c(a);
 });
 await f.C.chapters.find(c=>c.id==='broken-signal-tower').go();
 assert.deepEqual(checks,['tower-clamp','tower-transmission']);assert(panelVerified,'panel prompted after deliberate Z-only pause');assert.equal(f.storage.get('discoveries').length,2);assert.equal(f.storage.get('epic.towerComplete'),true);assert.equal(f.ticks.size,0);
 return {kind:'tower',explicitSideInteractions:checks,heldListenDidNotExit:true,prompted:true,discoveries:f.storage.get('discoveries'),seconds:f.clock()};
}
async function wardTest(){
 const f=fixture();let staleSent=false,holdId=null,holdStart=null,checks=[],hatchAid=null;
 f.setDrive(a=>{const w=a.G.world;if(w?.part==='d'&&a.G.mode==='walk'&&w.phase==='walk'){
   if(!staleSent){a.tap('I');staleSent=true;}
   const done=new Set(w.discoveries||[]),v=[...(w.discoveryClues||[]),...(w.optionalClues||[])].find(x=>!done.has(x.id));
   if(v){
    if(w.near===v.id){a.release();if(holdId!==v.id){holdId=v.id;holdStart=a.t;}
      if(a.t-holdStart<.7){assert(!w.discoveries.includes(v.id));a.set('Z',true);return;}
      if(!checks.includes(v.id)){checks.push(v.id);a.tap('I');return;}
    }
    steer(a,a.PB.map.route(v));return;
   }
 }
 if(w?.phase==='slip'&&a.G.mode==='walk')hatchAid=a.G.aid;
 f.driver.d(a);
 });
 await f.D.chapters[0].go();
 assert.equal(checks.length,4);assert.equal(f.storage.get('discoveries').length,4);assert.equal(hatchAid,'epd43');assert.equal(f.S.world.errors,0);assert.equal(f.S.world.solved,5);assert.equal(f.ticks.size,0);
 return {kind:'ward',explicitSideInteractions:checks,optionalExams:f.S.world.optionalExams,discoveries:f.storage.get('discoveries'),hatchAid,seconds:f.clock()};
}
async function escapeTest(hand){
 const f=fixture();let st=null,stationaryAt=null,doneProbe=false,startIndex=0,probe={};
 f.store.set('epic.finnExposed',true);
 f.setDrive(a=>{
  const w=a.G.world,phase=hand?'handrail':'dispatch';
  if(!doneProbe&&w?.phase===phase&&a.G.mode==='epc-rail'){
   if(st==null){st=a.t;startIndex=f.events.length;}
   if(!hand&&a.t-st<2.25){a.release();a.set('L',true);return;}
   if(stationaryAt===null){stationaryAt=a.t;startIndex=f.events.length;}
   if(a.t-stationaryAt<.85){a.release();a.set('F',true);return;}
   const n=f.events.slice(startIndex).map(v=>v.n);assert(!n.some(v=>/^(step|boot|slap)\d/.test(v)),'stationary forward produced a footstep');assert(n.includes('bump'),'blocked contact acknowledged');probe={stationarySeconds:.85,steps:0,contact:n.includes('bump')};doneProbe=true;
  }
  f.driver.c(a);
 });
 await f.C.finalEscape(hand);assert(doneProbe);assert.equal(f.storage.get('epic.escapeRoute'),hand?'hand':'run');assert.equal(f.ticks.size,0);
 return {kind:hand?'hand':'run',probe,radioStatic:!hand?f.events.some(v=>v.n==='ep_comms_static'):undefined,seconds:f.clock()};
}
(async()=>{let out=[];for(const run of [towerTest,wardTest,()=>escapeTest(false),()=>escapeTest(true)]){const r=await run();out.push(r);console.log(JSON.stringify(r));}fs.writeFileSync('tests/late-pass2-sim-results.json',JSON.stringify(out,null,2));})().catch(e=>{console.error(e);process.exitCode=1});
