'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.env.PB_ROOT||'/tmp/pb2-night-pass6-runtime';
const c=fs.readFileSync(path.join(__dirname,'epic-part-c.js'),'utf8'),d=fs.readFileSync(path.join(__dirname,'epic-part-d.js'),'utf8');
const lines=JSON.parse(fs.readFileSync(path.join(__dirname,'night-pass3-c-lines.json'),'utf8'));
assert.equal(lines.length,6);assert.equal(new Set(lines.map(v=>v.id)).size,6);for(const v of lines)assert(v.id.startsWith('n3c_')&&v.speaker&&v.text&&v.direction);
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function mockC(initial,driver) {
 const S={falls:0,mode:'none',aid:null,surveyLandmarks:[]},values=new Map(Object.entries(initial)),events=[],ticks=new Set(),held={},queue=[];let time=0;
 const tap=k=>{queue.push(k);};
 const PB={now:()=>time,focusEnd:0,focus:0,me:{x:0,z:0},setRoom(){},map:null};
 const store={get:(k,v)=>values.has(k)?values.get(k):v,set:(k,v)=>values.set(k,v)};
 function sound(n,o={}){events.push({at:time,n,x:o.x,z:o.z,y:o.y,windSide:S.world?.windSide,phase:S.world?.phase,lane:S.world?.lane,open:S.world?.open});return {n,...o,dur:.15,dead:false,stop(){this.dead=true},fade(g){this.g=g}}}
 function advance(dt=.05){time+=dt;driver?.({S,held,tap,PB,events,time,values});for(const fn of [...ticks])fn(dt,time);}
 const api={PB,S,store,mode(n){S.mode=n;for(const k in held)delete held[k]},held,take(keys){const idx=queue.findIndex(k=>keys.includes(k));return idx<0?null:{k:queue.splice(idx,1)[0]}},registerMode(){},clearInput(){for(const k in held)delete held[k];queue.length=0},say:async(n,o)=>{sound('v_'+n,o)},bark:(n,o)=>sound('v_'+n,o),play:sound,fx:sound,me_:(n,g)=>sound(n,{g}),put:(x,z,h=0)=>{PB.me={x,z,h}},tick(f){ticks.add(f);return()=>ticks.delete(f)},wait:async(t)=>{time+=t},until:async f=>{for(let i=0;i<40000;i++){const res=f();if(res)return res;advance()}throw Error('simulation timed out: '+JSON.stringify(S.world))},choose:async()=> 'L',clamp,rnd:(a,b)=>(a+b)/2,pick:a=>a[0],soft:()=>1,pace:()=>1,V:()=>[],rel:()=>({d:0,a:0}),acousticMap(){},navigateMap(){},routeCue(){},setConfirmGoal(){},confirmArrival(){}};
 const context={PB:{epicParts:[]}};vm.createContext(context);vm.runInContext(c.replace('return {chapters:[tunnels,tower]', 'globalThis.__test={hunt,span,serviceGeo,handRail,yardLane};return {chapters:[tunnels,tower]'),context);
 context.PB.epicParts[0](api);return {S,PB,events,values,run:context.__test};
}
async function runHunt(posted,use){
 let stage=0,serviceEntered=false,serviceCrossed=false,clicked=false;
 const m=mockC({'epic.wardCorrectionRelay':posted},({S,held,tap})=>{
   for(const k of 'LFRB')held[k]=false;
   const w=S.world;if(S.mode!=='epc-hunt')return;
   if(!w.crouch&&stage>=4)tap('Z');
   const target=(xx,yy)=>{held.R=w.x<xx-.12;held.L=w.x>xx+.12;held.F=w.y<yy-.12;held.B=w.y>yy+.12;return Math.abs(w.x-xx)<.2&&Math.abs(w.y-yy)<.2};
   if(use&&stage===0){if(target(2.6,6.5)){tap('I');clicked=true;stage=1;}}
   else if(use&&stage===1){if(w.serviceGate&&target(7.8,6.5))stage=2;}
   else if(use&&stage===2){serviceEntered ||= w.inService;if(target(7.8,22))stage=3;}
   else if(use&&stage===3){if(target(2.65,22)){serviceCrossed=w.serviceUsed;stage=4;}}
   else{
     stage=4;
     const gx=w.guardX,gy=w.guardY;let xx=(Math.abs(w.y-gy)<5)?(gx>0?-2.7:2.7):w.x;
     if(Math.abs(w.y-gy)<2&&Math.abs(w.x-gx)<2){xx=gx>0?-2.72:2.72;held.R=w.x<xx-.12;held.L=w.x>xx+.12;}else{held.F=true;held.R=w.x<xx-.12;held.L=w.x>xx+.12;}
   }
 });
 await m.run.hunt(1);
 assert.equal(m.S.world.serviceAvailable,posted);
 if(use){assert(clicked&&serviceEntered&&serviceCrossed);assert.equal(m.values.get('epic.pressureWalkwayUsed'),true);assert(m.values.get('discoveries').some(v=>v.id==='pressure-walkway'));assert(m.events.some(e=>e.n==='v_n3c_pressure_open'));assert(m.events.some(e=>e.n==='v_n3c_pressure_exit'));}
 else{assert(!m.S.world.serviceGate);assert(!m.values.has('epic.pressureWalkwayUsed'));}
 assert(m.S.world.y>=28.55);return {posted,use,gate:m.S.world.serviceGate,used:m.S.world.serviceUsed,falls:m.S.falls,y:m.S.world.y};
}
async function runSpan(flag,index,delivery,returnKnown=false,repeat=false){
 let warnings=[],gusts=[],prior=false,repeated=false;
 const m=mockC({'epic.towerWindFlag':flag,'epic.rail.delivery':delivery,'epic.towerReturnKnown':returnKnown},({S,held,time})=>{
   if(S.mode!=='epc-span')return;const w=S.world;
   if(repeat&&!repeated&&w.flagWarning&&w.gustStartsIn<.40){S.replayAction();repeated=true;}held.F=true;held.L=w.lean>.20;held.R=w.lean<-.20;
   if(w.windOn&&!prior)gusts.push({time,side:w.windSide});prior=w.windOn;
 });
 await m.run.span(index);
 warnings=m.events.filter(e=>e.n==='ns3_flag_snap');
 if(flag){assert(warnings.length>0);for(const gust of gusts){const last=warnings.filter(e=>e.at<gust.time).at(-1);assert(last,'unwarned gust');assert(gust.time-last.at<=.82&&gust.time-last.at>=.57);assert.equal(Math.sign(last.x),gust.side);}}else assert.equal(warnings.length,0);
 assert.equal(m.S.world.slips,0);if(repeat)assert(repeated);return {index,delivery,returnKnown,repeated,flag,warnings:warnings.length,gusts:gusts.length,brakeEnd:m.S.world.brakeEnd};
}
function mapGeometry(source,marker,endMarker){
 const a=source.indexOf(marker);assert(a>=0);const b=source.indexOf(endMarker,a);assert(b>a);const expr=source.slice(a,b).trim().replace(/;$/,'');return expr;
}
function verifyMaps(){
 const game=fs.readFileSync(path.join(root,'game.js'),'utf8');
 const fn=game.slice(game.indexOf('function acousticMap('),game.indexOf('function navigateMap('));
 const context={me:{x:0,z:0}};vm.createContext(context);vm.runInContext(fn+'\nglobalThis.acousticMap=acousticMap;',context);
 let wExpr=mapGeometry(d,'const map=acousticMap(','  PB.map=map;');
 // The ward zones reference SFX, irrelevant to geometry; use exact authored rects.
 const wRects=wExpr.slice(wExpr.indexOf('([')+1,wExpr.indexOf('],[{name:')+1);
 const tExpr=mapGeometry(c,'const map=acousticMap(','   PB.map=map;S.surveyLandmarks');
 const tRects=tExpr.slice(tExpr.indexOf('([')+1,tExpr.indexOf('],\n    [{name:')+1);
 function reachable(rects,from,to,avoid=()=>false){
   const map=context.acousticMap(vm.runInContext(rects,context));const q=[from],seen=new Set([from.join(',')]);
   assert(map.clear(...from)&&map.clear(...to));
   for(let i=0;i<q.length;i++){const [x,z]=q[i];if(x===to[0]&&z===to[1])return q.length;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=[x+dx,z+dz],k=n.join(',');if(!seen.has(k)&&!avoid(...n)&&map.clear(...n)&&map.sight({x,z},{x:n[0],z:n[1]})){seen.add(k);q.push(n);}}}throw Error('no physical route '+from+' via '+to);
 }
 const ward=reachable(wRects,[-13,-35],[24,-64]),roofWest=reachable(tRects,[-14,-4],[0,-24]),roofEast=reachable(tRects,[14,-9],[0,-24]),roofLoop=reachable(tRects,[-14,-4],[14,-9],(x,z)=>Math.abs(x)<10&&z>-20);
 return {ward,roofWest,roofEast,roofLoop};
}
async function testPlate(){
 const start=d.indexOf('async function discover(v){'),end=d.indexOf('  const stopMove=',start);
 const discover=d.slice(start,end);const results=[];
 for(const [ready,decision] of [[false,'L'],[true,'R'],[true,'L']]){
   const S={world:{evidencePlate:{ready,posted:false},discoveries:[]}},calls=[],values=new Map(),v={id:'ward-correction',title:'Maintenance corrections',line:'n3c_ward_post',flag:'epic.wardCorrectionRelay',plate:true,src:{stop(){}},leak:{stop(){}}};const sideSurvey=[{id:v.id}];
   const ctx={S,PB:{focusEnd:0,now:()=>0},mode:()=>{},p3:async id=>calls.push(id),wait:async()=>{},choose:async()=>{calls.push('choice');return decision;},me_:()=>{},fx:n=>calls.push(n),store:{set:(k,val)=>values.set(k,val)},sideSurvey,journal:(...x)=>calls.push('journal')};
   vm.createContext(ctx);vm.runInContext(discover+'\nglobalThis.discover=discover;',ctx);await ctx.discover(v);
   assert.equal(!!values.get(v.flag),ready&&decision==='L');assert.equal(S.world.evidencePlate.posted,ready&&decision==='L');
   assert.equal(calls.includes('choice'),ready);assert.equal(calls.includes('ns3_correction_stamp'),ready&&decision==='L');
   if(!ready)assert.deepEqual(calls,['unready']);if(ready&&decision==='R')assert.deepEqual(calls,['relay','choice']);results.push({ready,decision,calls});
 }
 return results;
}

async function runHand(){
 let pauseAt=null,paused=false,pausedAcross=false,first=true,which=0;
 const m=mockC({},({S,held,time})=>{
  const w=S.world;if(S.mode!=='epc-rail'||w.phase!=='handrail')return;
  for(const k of 'LFRB')held[k]=false;
  const x=w.side*2.4;held.L=w.x>x+.23;held.R=w.x<x-.23;
  if(w.section===1&&w.committed&&!paused&&pauseAt===null){pauseAt=time;which=w.section;}
  if(pauseAt!==null&&!paused&&w.section===which){if(time-pauseAt<5.5){pausedAcross ||= !!w.committed;return;}paused=true;}
  held.F=Math.abs(w.x-x)<.6&&w.canTap!==false;
 });
 await m.run.handRail();assert(paused&&pausedAcross);assert.equal(m.S.world.recoveries,0);assert.equal(m.S.world.section,2);assert(m.S.world.y>=11.9);
 return {pausedWhileCommitted:pausedAcross,completed:true,falls:m.S.falls};
}
async function runYard(){
 let firstStop=false,retreated=false,repeat=false,priorY=0;
 const m=mockC({},({S,held,time})=>{
  const w=S.world;if(S.mode!=='epc-cross')return;
  held.F=false;
  if(!repeat&&w.open&&w.y===0){S.replayAction();repeat=true;return;}
  if(!firstStop&&w.open&&w.y>1){firstStop=true;return;}
  if(firstStop&&!retreated){if(w.stumbles>0&&w.y===0){retreated=true;}else return;}
  held.F=w.open&&!w.locked&&(w.remaining>(w.len-w.y)/1.83+.15||w.y>.1);
 });
 await m.run.yardLane(0);assert(firstStop&&retreated&&repeat);assert.equal(m.S.world.stumbles,1);assert(m.S.world.y>=7.9);
 const signals=m.events.filter(v=>v.n==='ep_cross_signal');assert(signals.length>=2);
 return {heldForwardReleasedAtClosure:true,retreated,repeated:repeat,clearSignals:signals.length,completed:true};
}
async function runSpare(){
 let inspected=false,stage=0,thrown=0,phase=0;
 const m=mockC({},({S,held,tap,values})=>{
   const w=S.world;if(S.mode!=='epc-hunt')return;for(const k of 'LFRB')held[k]=false;
   if(!w.crouch)tap('Z');
   if(w.section===1&&!inspected){
     const dx=w.recess.x-w.x,dy=w.recess.y-w.y;
     // Reach aperture before walking into side room.
     if(Math.abs(dy)>.15){held.F=dy>.15;held.B=dy<-.15;}else{held.L=dx<-.15;held.R=dx>.15;}
     if(w.inRecess&&Math.hypot(dx,dy)<.85){tap('I');inspected=true;}
     return;
   }
   if(w.section===1&&w.inRecess){held.R=true;return;}
   if(w.section===2&&thrown<2&&w.boltCount>0&&!w.recovering){tap('A');thrown++;}
   const near=Math.abs(w.y-w.guardY)<4,desired=w.guardX>0?-2.65:2.65;
   if(near&&Math.abs(w.x-w.guardX)<1.8){held.L=w.x>desired+.15;held.R=w.x<desired-.15;}
   else {held.F=true;if(near){held.L=w.x>desired+.15;held.R=w.x<desired-.15;}}
 });
 await m.run.hunt(0);assert(inspected);assert.equal(m.values.get('epic.pressureSpareBolt'),true);assert(m.values.get('discoveries').some(x=>x.id==='tunnel-tools'));
 await m.run.hunt(1);assert.equal(thrown,2);assert.equal(m.values.get('epic.pressureSpareBolt'),false);assert.equal(m.S.world.boltCount,0);
 return {found:true,carried:true,spent:true,throws:thrown};
}

(async()=>{const geometry=verifyMaps(),plates=await testPlate(),hunts=[];hunts.push(await runHunt(true,true),await runHunt(false,false));const spans=[];for(const [flag,index,delivery] of [[true,0,false],[true,1,false],[true,1,true],[false,0,false]])spans.push(await runSpan(flag,index,delivery));spans.push(await runSpan(true,1,true,true,true));const hand=await runHand(),yard=await runYard(),spare=await runSpare();
 console.log(JSON.stringify({ok:true,geometry,plates,hunts,spans,hand,yard,spare},null,2));})().catch(e=>{console.error(e);process.exitCode=1;});
