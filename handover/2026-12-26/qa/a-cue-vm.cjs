'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const root='/tmp/pb2-night-pass6-runtime';
global.PB={};require(root+'/data.js');const data=global.PB;
const src=fs.readFileSync(__dirname+'/epic-part-a.js','utf8').replace("return{chapters:[","return{testing:{initial,valveBank,railCross,intercept,arch,gallery},chapters:[");
const durations={ep_cross_signal:1.307188,ep_train_pass:7.524331,ep_valve_clunk:1.620658,ns4_train_roll:2.6,ns5_water_steady:3.1,ep_comms_static:3.109637,ns6_radio_carrier:3,boot0:.52,boot1:.54,boot2:.523521,boot3:.5,boot4:.5};
const all=[];
function setup(){
 let t=0,held={},presses=[],pending=[],ticks=new Set(),sounds=[],active=[],me={x:0,z:0,h:0},opts=[],warnings=[];
 const S={mode:'none',world:null,caps:false};
 const PB={lines:data.lines,index:data.index,loops:data.loops,epicParts:[],now:()=>t,setRoom(){},zoomOn:false,focus:0,me,srcs:new Set()};
 const clearInput=()=>{for(const x in held)held[x]=false;presses=[]};
 const mode=m=>{clearInput();S.mode=m};
 const play=(n,o={})=>{assert(data.index[n]||n.startsWith('v_'),n);const v={n,dur:(durations[n]|| (n.startsWith('v_')?1.1:.5))/(o.rate||1),g:1,rate:1,...o,created:t,stop(){this.dead=true;this.stopping=true;this.stopped=t;PB.srcs.delete(this)},fade(g){this.g=g},speed(rate){this.rate=rate}};if(!o.loop)v.expires=t+v.dur;active.push(v);PB.srcs.add(v);sounds.push({n,t,x:o.x,z:o.z,g:o.g,offset:o.offset,loop:o.loop,invariant:o.invariant,mode:S.mode,selected:S.world?.lane,cycle:S.world?.cycle});return v};
 const wait=n=>new Promise(ok=>pending.push({at:t+n,ok}));
 const until=(fn,n=1e9)=>new Promise(ok=>pending.push({at:t+n,fn,ok}));
 const tick=fn=>{ticks.add(fn);return()=>ticks.delete(fn)};
 const set=(k,v)=>held[k]=v;
 const tap=k=>presses.push({k,t});
 const take=ks=>{const j=presses.findIndex(p=>ks.includes(p.k));return j<0?null:presses.splice(j,1)[0]};
 const store={get:(k,d)=>d,set(){}};
 const say=async(id,pos)=>{assert(data.lines[id],id);const s=play('v_'+id,pos);await wait(s.dur);s.stop();return s};
 const bark=(id,pos)=>play('v_'+id,pos);
 const rel=(x,z)=>({d:Math.hypot(x-me.x,z-me.z),a:Math.atan2(x-me.x,-(z-me.z))-me.h});
 const V=(...p)=>Object.keys(data.lines).filter(k=>p.some(q=>typeof q==='string'?k===q:q.test(k))).map(k=>'v_'+k);
 const api={PB,S,store,mode,held,take,registerMode(){},clearInput,say,bark,play,fx:play,me_:(n,g)=>play(n,{g}),put:(x,z,h=0)=>Object.assign(me,{x,z,h}),tick,wait,until,choose:async()=> 'L',clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),V,soft:()=>1,rel};
 vm.runInNewContext(src,{PB,console,Math});
 const hooks=PB.epicParts[0](api).testing;
 async function run(action,driver,seconds=100){
   let done=false,error;action().then(()=>done=true,e=>{error=e;done=true});
   for(let i=0;i<seconds*50&&!done;i++){
     t+=.02;for(const v of [...PB.srcs])if(v.expires&&v.expires<=t)v.stop();
     driver({t,S,PB,held,tap,set,active,sounds,me});
     for(const f of [...ticks])f(.02,t);
     for(const p of [...pending]){const h=p.fn?p.fn():false;if(h||t>=p.at){pending.splice(pending.indexOf(p),1);p.ok(h)}}
     await new Promise(r=>setImmediate(r));
   }
   if(error)throw error;assert(done,'did not complete '+JSON.stringify(S.world));
   return {t,world:S.world,sounds,active};
 }
 return {hooks,S,PB,run};
}
async function valve(){
 const q=setup();q.hooks.initial('flood');let focus=false,repeated=false,frozen=undefined,checked=false;
 const result=await q.run(()=>q.hooks.valveBank(2,[[0,.40],[2,.51]]),({S,PB,t,set})=>{
   const w=S.world;
   if(w.phase==='valve'&&t<.55){set('L',true);set('R',false);}
   if(t>.34&&t<.55&&!focus){const a=[...PB.srcs].filter(x=>x.n==='ns5_water_steady');assert(a.find(x=>x.x===-3).g>a.find(x=>x.x===3).g);focus=true;}
   if(t>.55&&!repeated){S.replayAction();repeated=true;frozen=w.pressure;}
   if(w.repeating){if(t>.65)assert(Math.abs(w.pressure-frozen)<1e-9);checked=true;return;}
   for(const k of ['L','M','R'])set(k,w.phase==='valve'&&['L','M','R'][w.target]===k);
 });
 assert(focus&&checked&&repeated);assert.equal(result.world.settled,2);assert.equal(result.world.errors,0);
 return {case:'valve-focus-repeat',time:result.t,settled:result.world.settled,focus,checked};
}
async function rail(){
 const q=setup();q.hooks.initial('rail');let firstSwitch=false,second=false,third=false,lastSafe=null,lastLane=null,truth=[],clearEvents=0;
 const result=await q.run(()=>q.hooks.railCross(4,[.4,1.0,5.3],.95),({S,t,tap,set,sounds})=>{
   const w=S.world; if(!w.safe)return;
   const chosen=w.lane,safe=w.safe[chosen];if(lastSafe!==null&&(chosen!==lastLane||safe!==lastSafe)){
      const cue=safe?'ep_valve_clunk':'ep_cross_signal';
      const match=sounds.findLast(x=>x.n===cue&&x.t>=t-.065&&x.selected===chosen);assert(match,'missing selected cue '+cue+' '+JSON.stringify({t,chosen,safe,lastLane,lastSafe}));truth.push({t,chosen,safe,source:match.n,z:match.z});
   }
   lastSafe=safe;lastLane=chosen;
   // First change between two safe lanes then into an already-active lane.
   // Do not hold Forward in unsafe intervals; live inputs only.
   if(t>=.22&&!firstSwitch){tap('L');firstSwitch=true;set('F',false);return;}
   if(t>=.52&&!second){tap('R');second=true;set('F',false);return;}
   if(t>=.87&&!third){tap('R');third=true;set('F',false);return;}
   if(t<1.22){set('F',false);return;}
   if(safe){set('F',true);}
   else {set('F',false);if(Math.round(t*50)%20===0){const i=w.safe.findIndex(Boolean);if(i>=0)tap(i<chosen?'L':'R')}}
 },80);
 assert.equal(result.world.errors,0);assert(truth.some(x=>x.safe)&&truth.some(x=>!x.safe));assert(result.sounds.some(x=>x.n==='ep_train_pass'&&x.offset>0));assert(result.sounds.filter(x=>x.n==='ep_cross_signal').every(x=>x.z===-9));
 return {case:'rail-selected-signal-truth',time:result.t,errors:result.world.errors,transitions:truth};
}
async function footway(){
 const q=setup();q.hooks.initial('rail');let changes=0,prev=null;
 const result=await q.run(()=>q.hooks.railCross(4,[.6,10.3,.9],.68,true),({S,t,set,sounds})=>{
   const w=S.world;if(!w.safe)return;assert.equal(w.lane,1);assert(!w.safe[0]&&!w.safe[2]);if(prev!==null&&prev!==w.safe[1]){const id=w.safe[1]?'ep_valve_clunk':'ep_cross_signal';assert(sounds.some(x=>x.n===id&&x.t>=t-.065));changes++}prev=w.safe[1];set('F',w.safe[1]);
 },80);
 assert.equal(result.world.errors,0);return {case:'rail-footway',time:result.t,changes,errors:result.world.errors};
}
async function tune(){
 const q=setup();q.hooks.initial('listen');let called=false,frozen=0,checks=0,after=false;
 const result=await q.run(()=>q.hooks.intercept(1,0,{start:1,brief:'na_l03',call:[2,0,1]}),({S,PB,t,set,tap})=>{
   const w=S.world;if(S.mode!=='epA-tune')return;
   if(w.channel!==0){tap('L');return;}
   if(w.lock>.28&&!called){frozen=w.lock;S.replayAction();called=true;return;}
   if(w.repeating){assert.equal(w.lock,frozen);assert(!PB.zoomOn);checks++;return;}
   if(called&&!after){assert(!q.PB.zoomOn);after=true;}
   set('Z',true);
 });
 assert(called&&checks>10&&after);assert.deepEqual(Array.from(result.world.calls[1]),[2,0,1]);
 return {case:'receiver-repeat-freezes-lock',time:result.t,checks,lock:result.world.lock};
}
async function arch(){
 const q=setup();q.hooks.initial('listen');let prev=null,warning=null,lead=[],firstSafe=false;
 const result=await q.run(()=>q.hooks.arch(4,1.03,false),({S,t,set,sounds})=>{
   if(S.mode!=='epA-arch')return;const w=S.world;
   const recent=sounds.findLast(x=>/^boot[0-4]$/.test(x.n)&&x.t>=t-.045&&x.g>=.8);
   if(w.safe&&w.patrolReturning&&recent&&warning===null)warning=recent.t;
   if(prev===true&&!w.safe){assert.notEqual(warning,null);const delta=t-warning;assert(delta>=.50&&delta<.80);lead.push(delta);warning=null;}
   prev=w.safe;
   // Respect approaching steps instead of relying on the exact unsafe timer.
   set('F',!!w.safe&&!w.patrolReturning);
 },80);
 assert(lead.length>=1);assert.equal(result.world.errors,0);return {case:'arch-approach-warning',time:result.t,lead,errors:result.world.errors};
}
(async()=>{for(const test of [valve,rail,footway,tune,arch]){const r=await test();all.push(r);console.log(r.case,'PASS',JSON.stringify(r));}fs.writeFileSync(__dirname+'/a-cue-vm.json',JSON.stringify(all,null,2)+'\n');})().catch(e=>{console.error(e);process.exitCode=1});
