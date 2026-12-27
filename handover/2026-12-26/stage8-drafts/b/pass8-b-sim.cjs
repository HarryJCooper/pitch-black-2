/* Narrow source-level QA. Actual map geometry, route fields, control
   drivers, interventions and explicit arrival confirmation. No browser,
   real audio decoding or headphone assertions. Mock only voice envelope. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const game=fs.readFileSync('game.js','utf8'),data=fs.readFileSync('data.js','utf8');
const maps=game.slice(game.indexOf('function acousticMap('),game.indexOf('// ------------------------------------------------------------------ 2. district five'));
const confirm=game.slice(game.indexOf('function setConfirmGoal('),game.indexOf('/* The Repeat button:'));
const driver=fs.readFileSync('tests/epic-b-driver.js','utf8'),code=fs.readFileSync('epic-part-b.js','utf8');
const newLines=JSON.parse(fs.readFileSync('n3b-lines.json','utf8'));
const probe=[
 {a:[-16,-34],b:[-16,-25],p:[-16,-27],inside:(x,z)=>x>-19.1&&x<-12.9&&z>-32&&z<-24},
 {a:[-19,12],b:[-26,12],p:[-25,10],inside:(x,z)=>x<-20.3&&z>4.3&&z<13.7},
 {a:[-27,-20],b:[-8,-20],p:[-18,-20],inside:(x,z)=>x>-25.5&&x<-8.5&&z>-22.9&&z<-18.1}
];
const pos=(a)=>({x:a[0]*.72,z:a[1]*.72});
const steer=(a,g)=>{const r=a.PB.rel(g.x,g.z);a.set('Z',false);a.set('F',Math.abs(r.a)<.13);a.set('L',r.a<-.13);a.set('R',r.a>.13);};
async function run(chooseReg,chooseWater,explore){
 const s={console,Math};vm.createContext(s);
 const S={mode:'none',world:null},me={x:0,z:0,h:0},held={},presses=[],ticks=new Set(),srcs=new Set(),storage=new Map(),events=[];
 let t=0,drive=()=>{},chapter=-1,track,need;
 const PB={state:S,me,srcs,loops:{},focus:0,focusEnd:0,zoomOn:false,now:()=>t,setRoom(){}};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+(b-a)*.5,pick=a=>a[0],rel=(x,z)=>({a:Math.atan2(Math.sin(Math.atan2(x-me.x,-(z-me.z))-me.h),Math.cos(Math.atan2(x-me.x,-(z-me.z))-me.h)),d:Math.hypot(x-me.x,z-me.z)});
 PB.rel=rel;Object.assign(s,{PB});vm.runInContext(data,s);
 for(const l of newLines)PB.lines[l.id]=[l.speaker,l.text];
 const V=(...p)=>Object.keys(PB.lines).filter(k=>p.some(q=>typeof q==='string'?k===q:q.test(k))).map(k=>'v_'+k);
 function play(n,o={}){assert(PB.index[n]||newLines.some(l=>'v_'+l.id===n),'unknown asset '+n);assert(need?.has(n),'missing preload '+n+' in chapter '+chapter);
   const v={n,g:1,dur:.25,start:t,...o,dead:false,stop(){this.dead=true;this.g=0;srcs.delete(this)},fade(g){this.g=g},speed(rate){this.rate=rate}};srcs.add(v);events.push({n,t,x:me.x,z:me.z});return v;}
 const fx=(n,o)=>play(n,o),me_=play,tick=f=>{ticks.add(f);return ()=>ticks.delete(f)};
 function clearInput(){for(const k in held)held[k]=false;presses.length=0}
 function tap(k){presses.push({k})}function mode(m){clearInput();S.mode=m}
 function take(ks){const i=presses.findIndex(p=>ks.includes(p.k));return i<0?null:presses.splice(i,1)[0]}
 const set=(k,on)=>held[k]=!!on;
 function advance(dt){
   t+=dt;for(const v of srcs)if(!v.loop&&t>v.start+v.dur+.02)v.stop();
   if(PB.map&&chapter>=0){
     const p=probe[chapter],clear=PB.map.clear(pos(p.p).x,pos(p.p).z),sight=PB.map.sight(pos(p.a),pos(p.b));
     if(!track.closedChecked){assert(!clear&&!sight,'closed passage must block both motion and acoustic ray');track.closedChecked=true;}
     if(PB.map.annexOpen&&!track.openChecked){assert(clear&&sight,'open passage must allow both motion and acoustic ray');track.openChecked=true;}
     if(!PB.map.annexOpen){assert(!clear&&!sight,'gate leaked while shut');}
     if(chapter===2){
       const threshold=pos([27,6]), visible=PB.map.sight(pos([27,10]),pos([27,3]));
       assert.equal(PB.map.clear(threshold.x,threshold.z),PB.map.annexOpen,'screen-side threshold flood collision');
       assert.equal(visible,PB.map.annexOpen,'screen-side threshold flood occlusion');
     }
     if(PB.map.annexOpen&&p.inside(me.x/.72,me.z/.72))track.traversed=true;
   }
   drive({G:S,held,src:[...srcs],fresh:[],t,tap,set,release:clearInput,PB});for(const f of [...ticks])f(dt,t);
 }
 async function wait(n){const end=t+n;while(t<end)advance(.04)}
 async function until(fn,max=1e9){const start=t;for(;;){let v=fn();if(v)return v;if(t-start>=max)return false;if(t-start>420)throw Error('stalled '+JSON.stringify({world:S.world,goal:S.goal,me,held,mode:S.mode}));advance(.04)}}
 async function say(id,at,opts={}){assert(PB.lines[id],'missing line '+id);const v=play('v_'+id,{mode:'self',dur:Math.max(.25,PB.lines[id][1].split(/\s+/).length/3)});PB.focusEnd=t+v.dur;await wait(v.dur+(opts.gap??0));return v}
 function bark(id){assert(PB.lines[id],'missing line '+id);const v=play('v_'+id,{mode:'self'});PB.focusEnd=t+v.dur;return v}
 async function choose(){return chapter===0?chooseReg:chapter===1?chooseWater:'R'}
 const store={get:(k,d)=>storage.get(k)??d,set:(k,v)=>storage.set(k,v)};
 const put=(x,z,h=0)=>Object.assign(me,{x,z,h});
 Object.assign(s,{PB,S,me,rel,clamp,rnd,pick,held,levels:{guide:1},play,fx,me_,tick,wait,until,bark,now:()=>t,take,window:s,syncSpeechFocus:()=>{}});
 vm.runInContext(maps+'\n'+confirm+'\nthis.mapAPI={acousticMap,navigateMap,routeCue,setConfirmGoal,confirmArrival};',s);
 vm.runInContext(driver,s);vm.runInContext(code,s);
 const api={PB,S,store,mode,held,take,registerMode(){},clearInput,say,bark,play,fx,me_,put,tick,wait,until,rel,choose,clamp,rnd,pick,soft:()=>1,V,...s.mapAPI};
 const [B]=PB.epicParts.map(f=>f(api));let sideHold=null,exitHold=null,promptVerified=false,shortcutVisit=false;
 drive=a=>{
   const w=a.G.world,g=a.G.goal;
   if(a.G.mode==='walk'&&explore&&w.optional&&!w.optional.found&&w.optionalNav){
     if(w.optional.near){
       a.release();sideHold??=a.t;if(a.t-sideHold<.7){assert(!w.optional.found,'Listen auto-unlocked secret');a.set('Z',true);return;}
       a.tap('I');return;
     }
     steer(a,w.optionalNav);return;
   }
   if(a.G.mode==='walk'&&g?.confirm&&g.confirmLine==='nb_exit'&&PB.map.sight(me,g)&&rel(g.x,g.z).d<g.confirmRadius){
     a.release();exitHold??=a.t;if(a.t-exitHold<.7){a.set('Z',true);assert.equal(w.task,'navigate');return;}
     promptVerified=!!g.confirmPrompted;a.tap('I');return;
   }
   s.epicQADrivers.b({...a,opts:{epicExplore:explore,epicRight:chooseReg==='R'&&chooseWater==='R'}});
 };
 const out=[];
 for(const c of B.chapters){
   chapter++;const start=t;track={closedChecked:false,openChecked:false,traversed:false};sideHold=null;exitHold=null;promptVerified=false;shortcutVisit=false;need=new Set(c.need());
   await c.go();
   assert.equal(S.world.task,'complete');assert.equal(S.world.optional.found,explore);assert.equal(ticks.size,0);assert.equal(PB.map,null);assert(track.closedChecked);assert(promptVerified,'exit requires deliberate Interact after Listen');
   const shouldOpen=chapter===0?chooseReg==='R':chapter===1?explore:explore&&chooseWater==='L';
   assert.equal(track.openChecked,shouldOpen,'wrong branch opened physical gate');
   if(shouldOpen&&(explore||chapter===0))assert(track.traversed,'walk driver never used opened route '+c.id);
   if(chapter===0){assert.equal(!!S.world.duplicateCatch,explore);assert.equal(S.world.reached.includes('Audit latch'),chooseReg==='L');}
   if(chapter===1)assert.equal(!!S.world.serviceGrateOpen,explore);
   if(chapter===2){assert.equal(!!S.world.lowAisleFlooded,explore&&chooseWater==='R');assert.equal(!!S.world.lowAisleOpen,shouldOpen);}
   out.push({id:c.id,seconds:+(t-start).toFixed(1),opened:shouldOpen,...track,errors:S.world.errors,visited:S.world.reached,discovered:S.world.discovered});
 }
 assert.equal((storage.get('discoveries')||[]).length,explore?3:0);
 return {chooseReg,chooseWater,explore,out,discoveries:storage.get('discoveries')||[],browserRouteDiagnostics:s.epicBRouteQA};
}
(async()=>{let out=[];for(const [r,w,e] of [['L','L',false],['R','L',false],['L','L',true],['R','R',true]]){const res=await run(r,w,e);out.push(res);console.log(JSON.stringify(res));}fs.writeFileSync('tests/pass8-b-results.json',JSON.stringify(out,null,2));})().catch(e=>{console.error(e);process.exitCode=1});
