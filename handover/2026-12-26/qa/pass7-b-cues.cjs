/* Source-level deterministic cue/interaction contracts; no browser/audio decode.
   Extracts private existing puzzle functions into a test-only VM API, without
   altering the delivered game module. Audio is a mock of source state/timing. */
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync('epic-part-b.js','utf8').replace('return {chapters:[','return {qa:{pressure,balance,counterweight,bearing},chapters:[');
function fixture(){
 const s={console,Math};vm.createContext(s);let t=0,drive=()=>{};
 const S={mode:'none',world:{}},me={x:0,z:0,h:0},srcs=new Set(),held={},presses=[],ticks=new Set(),events=[];
 const PB={me,srcs,now:()=>t,lines:{},setRoom(){},zoomOn:false};
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),rel=(x,z)=>({a:Math.atan2(Math.sin(Math.atan2(x-me.x,-(z-me.z))-me.h),Math.cos(Math.atan2(x-me.x,-(z-me.z))-me.h)),d:Math.hypot(x-me.x,z-me.z)});
 function play(n,o={}){
  const v={n,g:1,dur:n.startsWith('v_')?1.1:.18,start:t,...o,dead:false,stop(){this.dead=true;this.stopping=true;srcs.delete(this)},fade(g){this.g=g}};
  srcs.add(v);events.push({n,t,o,v});return v;
 }
 function bark(id,o={}){
   // Real root bark refuses while a direct/script voice is still live.
   if([...srcs].some(v=>v.n==='v_nb_c04'&&!v.dead))return {dur:0,dead:true};
   return play('v_'+id,{...o,mode:'self'});
 }
 const fx=play,me_=play,tick=f=>{ticks.add(f);return ()=>ticks.delete(f)};
 const clearInput=()=>{for(const k in held)held[k]=false;presses.length=0};
 const mode=m=>{clearInput();S.mode=m};
 const take=ks=>{const i=presses.findIndex(p=>ks.includes(p.k));return i<0?null:presses.splice(i,1)[0]};
 const tap=k=>presses.push({k});
 function advance(dt){t+=dt;for(const v of [...srcs])if(!v.loop&&t>v.start+v.dur+.01)v.stop();drive(t);for(const f of [...ticks])f(dt,t);}
 async function wait(n){const end=t+n;while(t<end)advance(.04)}
 async function until(fn){const start=t;for(;;){const v=fn();if(v)return v;if(t-start>180)throw Error('stalled '+JSON.stringify({S,held,t}));advance(.04);}}
 Object.assign(s,{PB,S,window:s});vm.runInContext(code,s);
 const q=PB.epicParts[0]({PB,S,store:{},mode,held,take,registerMode(){},clearInput,say:async()=>{},bark,play,fx,me_,put(){},tick,wait,until,rel,acousticMap(){},navigateMap(){},routeCue(){},choose(){},clamp,rnd:()=>.5,pick:a=>a[0],soft:()=>1,V:()=>[]}).qa;
 return {PB,S,me,srcs,held,events,q,tap,clearInput,clock:()=>t,drive:f=>drive=f,ticks,rel};
}
async function pressure(){
 const f=fixture(),w={errors:0};let repeated=false,freeze=null,verified=false,highSeen=false,lowKnock=false,forcedHigh=false;
 f.drive(t=>{
  const high=[...f.srcs].find(v=>v.n==='ns4_pressure_high');
  if(f.events.some(e=>e.n==='clunk'&&e.o.x===-.58))lowKnock=true;
  if(high?.g>.2)highSeen=true;
  if(!repeated&&w.pressure>.33){repeated=true;freeze={p:w.pressure,s:w.stable};f.S.replayAction();return;}
  if(w.repeating){assert.equal(w.pressure,freeze?.p??w.pressure);assert.equal(w.stable,freeze?.s??w.stable);if(high)assert.equal(high.g,0);verified=true;return;}
  if(freeze)freeze=null;
  if(!forcedHigh){f.held.L=true;f.held.R=false;if(w.errors>0)forcedHigh=true;return;}
  f.held.L=w.expected==='L';f.held.R=w.expected==='R';
 });
 await f.q.pressure(w);assert(repeated&&verified&&highSeen&&lowKnock&&forcedHigh);assert.equal(f.ticks.size,0);
 return {pressure:{replayFrozen:verified,literalLowKnock:lowKnock,highWhistle:highSeen,overpressureRecovered:w.errors}};
}
async function balance(){
 const f=fixture(),w={errors:0};let closed=false,reopen=false,repeat=false,frozen=null,verified=false,seenCharge=false;
 f.drive(()=>{
  const street=[...f.srcs].find(v=>v.n==='ns5_water_steady'&&v.x<0);
  if(w.repeating){if(frozen){assert.equal(w.street,frozen.street);assert.equal(w.charge,frozen.charge);assert.equal(street.g,0);verified=true;}return;}
  if(w.street===0&&!closed){assert.equal(street.g,0);closed=true;f.clearInput();return;}
  if(closed&&!reopen){f.held.L=true;f.held.R=false;if(w.street>.085){reopen=true;f.held.L=false;}return;}
  if(reopen&&w.street===0&&w.charge>.18&&!repeat){repeat=true;frozen={street:w.street,charge:w.charge};assert.equal(f.S.aid,'epbw15');f.S.replayAction();return;}
  if(w.charge>.5)seenCharge=true;
  f.held.L=false;f.held.R=w.expected==='R';
 });
 await f.q.balance(w,false);assert(closed&&reopen&&repeat&&verified&&seenCharge);assert.equal(w.street,0);assert.equal(w.lower,1);assert(f.events.some(v=>v.n==='ep_shutter'&&v.o.z===-3));assert.equal(f.ticks.size,0);
 return {balance:{closedUpper:closed,reopenedUpper:reopen,finalStreet:w.street,finalLower:w.lower,replayFrozen:verified,progressMovement:seenCharge}};
}
async function latch(){
 const f=fixture(),w={errors:0};let started=false,last=0,readyDetents=0,quietPremature=false,initial=false,waitUntil=.24,previousHeld=false;
 f.drive(t=>{
  const chain=[...f.srcs].find(v=>v.n==='ns4_chain_tension');
  if(!started){assert.equal(chain.g,0);initial=true;if(t<waitUntil)return;started=true;f.held.A=true;}
  for(const e of f.events.slice(last)){if(e.n==='ep_valve_clunk'){f.held.A=false;}if(e.n==='clunk'&&e.o.rate===1.24){readyDetents++;f.held.A=true;}}
  last=f.events.length;
  if(previousHeld&&f.held.A&&w.chainReady&&w.tension>0&&w.tension<.62&&chain.g===0)quietPremature=true;previousHeld=!!f.held.A;
 });
 await f.q.counterweight(w);assert(initial&&!quietPremature);assert.equal(w.notches,3);assert.equal(w.errors,0);assert.equal(readyDetents,2);
 return {latch:{idleSilent:initial,quietOnlyAtCatch:!quietPremature,resetDetents:readyDetents,notches:w.notches,errors:w.errors}};
}
async function bearing(){
 const f=fixture(),w={errors:0};let deliberatelyWrong=false,hintHead=null,wrongVerified=false,repeated=false,repeatVerified=false;
 f.drive(()=>{
  if(f.S.mode!=='epb-bearing')return;
  if(!deliberatelyWrong){deliberatelyWrong=true;f.tap('A');return;}
  if(w.repeating){
   hintHead??=f.me.h;assert.equal(f.me.h,hintHead);
   f.held.R=true;f.tap('A'); // must not turn or bank a mark during guidance
   if(!repeated)wrongVerified=true;else repeatVerified=true;return;
  }
  hintHead=null;
  if(w.round===2&&!repeated){repeated=true;f.S.replayAction();return;}
  f.held.L=w.expected==='L';f.held.R=w.expected==='R';if(w.expected==='A')f.tap('A');
 });
 await f.q.bearing(w);assert.equal(w.errors,1);assert(wrongVerified&&repeatVerified);
 assert(f.events.some(e=>e.n==='v_epbc18'));assert(f.events.some(e=>e.n==='v_epbc17'));assert.equal(f.ticks.size,0);
 return {bearing:{wrongMarkExplained:wrongVerified,repeatFrozen:repeatVerified,errors:w.errors}};
}
(async()=>{const out=[];for(const fn of [pressure,balance,latch,bearing]){const r=await fn();out.push(r);console.log(JSON.stringify(r));}fs.writeFileSync('tests/pass7-b-cue-results.json',JSON.stringify(out,null,2));})().catch(e=>{console.error(e);process.exitCode=1});
