'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const root='/tmp/pb2-night-pass6-runtime';
global.PB={};require(root+'/data.js');const source=fs.readFileSync(__dirname+'/game.js','utf8');
const start=source.indexOf('function acousticMap('),end=source.indexOf('// ------------------------------------------------------------------ 5. the crypt');
const code=source.slice(start,end);
const seedLines={...PB.lines};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const QA=[];
async function run(kind,seed={}){
 const scene=kind.startsWith('market')?0:kind.startsWith('arcade')?1:2;
 let t=0,me={x:0,z:0,h:0},held={},presses=[],pending=[],ticks=new Set(),sounds=[],voices=[],events=[],known=new Map(Object.entries(seed)),SC=[],stopped=false,err,done=false;
 const cap={textContent:'',dataset:{}};
 const S={mode:'none',world:null,aid:null,falls:0,saved:true,diff:1};
 const PB={lines:seedLines,loops:global.PB.loops,index:global.PB.index,srcs:new Set(),focus:0,focusEnd:0,zoomOn:false,map:null,setRoom(){},duck(){},caseNotes:{record(id){events.push({id,t});}}};
 const rel=(x,z)=>({d:Math.hypot(x-me.x,z-me.z),a:wrap(Math.atan2(x-me.x,-(z-me.z))-me.h)});
 const clearInput=()=>{for(const k in held)held[k]=false;presses=[]};
 const mode=(m)=>{clearInput();S.mode=m};
 const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
 const play=(n,o={})=>{o=o||{};sounds.push({n,t,...o});let v={n,dur:({v_nm_post_transmission:1.45,v_lw_password:1.4,v_ml2:1.25,ns3_shutter_slide:1.55,bell0:5.58}[n]??(n.startsWith('v_')?.28:.3)),g:o.g??1,dead:false,x:o.x,z:o.z,stop(){this.dead=true;this.stopping=true;PB.srcs.delete(this)},fade(g){this.g=g},speed(){},...o};PB.srcs.add(v);if(!o.loop)v.expires=t+v.dur;return v;};
 const wait=n=>new Promise(ok=>pending.push({at:t+n,ok}));
 const until=(fn,n=1e9)=>new Promise(ok=>pending.push({at:t+n,fn,ok}));
 const tick=fn=>{ticks.add(fn);return()=>ticks.delete(fn)};
 const take=ks=>{let i=presses.findIndex(p=>ks.includes(p.k));return i<0?null:presses.splice(i,1)[0]};
 const tap=k=>{presses.push({k,t});};
 const say=async(id,pos)=>{assert(PB.lines[id],id);voices.push(id);const v=play('v_'+id,pos);await wait(.24);v.stop();return v;};
 const bark=id=>{voices.push(id);return play('v_'+id)};
 const store={get:(k,d)=>known.has(k)?known.get(k):d,set:(k,v)=>known.set(k,v)};
 const setConfirmGoal=(a,r,l)=>S.goal={...a,confirm:true,confirmRadius:r,confirmLine:l};
 const confirmArrival=(a,r,m)=>rel(a.x,a.z).d<r&&m.sight(me,a)&&!!take('I');
 const choose=async()=>{mode('choice');const p=await until(()=>take('LR'));mode('none');return p.k};
 const context={SC,S,PB,me,held,store,mode,clearInput,rel,clamp,now:()=>t,rnd:(a,b)=>a+(b-a)*.5,pick:a=>a[0],wait,until,tick,play,say,bark,fx:play,me_:(n,g)=>play(n,{g}),put:(x,z,h=0)=>Object.assign(me,{x,z,h}),V:(...args)=>args.flatMap(a=>a instanceof RegExp?Object.keys(seedLines).filter(k=>a.test(k)).map(k=>'v_'+k):['v_'+a]),silence:()=>{for(const s of PB.srcs)s.stop()},setConfirmGoal,confirmArrival,choose,HOME:{tan:{}},levels:{guide:1},caption(){},uncap(){},liveVoice:v=>v.n?.startsWith('v_')&&v.g&&!v.dead&&!v.stopping,syncSpeechFocus(){PB.focusEnd=t;},$(){return cap;},tape:async()=>{},take,soft:()=>kind==='lantern-gentle'?1.35:1,pace:()=>1,Math,console};
 vm.createContext(context);vm.runInContext(code,context);
 const main=SC[scene].go().then(()=>{done=true},e=>{err=e;done=true});
 let lastTap=-1,lastPhase='',attempt=0,startedLatch=-1,lastCue=-1,opened=false,priorMode='none',observations={},repeatAt=-1,blockedAt=-1,originalSight=null,counts={};
 function drive(goal,near=null){
   if(S.mode!=='walk'||!PB.map)return;
   if(near&&S.world.near===near||(!near&&rel(goal.x,goal.z).d<1.35&&PB.map.sight(me,goal))){
      held.L=held.R=held.F=false;if(t-lastTap>.8){tap('I');lastTap=t}return;
   }
   const route=PB.map.route(goal),r=rel(route.x,route.z);
   held.L=r.a<-.10;held.R=r.a>.10;held.F=Math.abs(r.a)<.18;
 }
 for(let i=0;i<16000&&!done&&!stopped;i++){
   t+=.05;for(const v of [...PB.srcs])if(v.expires&&v.expires<=t)v.stop();
   const w=S.world;
   if(w){
      if(kind==='market-post'||kind==='market-fountain'||kind==='market-courier'){
         if(kind==='market-post'){
            if(w.phase==='explore'&&!w.post)drive({x:-22,z:-1},'post');
            if(w.phase==='post-listen'&&S.mode==='walk'){
              const goal={x:-22,z:-1};const p=rel(goal.x,goal.z);
              held.F=false;held.L=p.a<-.10;held.R=p.a>.10;
              // Inject LOS obstruction at receiver only; proves signal
              // acquisition cannot occur through a wall even if aligned.
              if(blockedAt<0){blockedAt=t;originalSight=PB.map.sight;PB.map.sight=(a,b)=>b.x===goal.x&&b.z===goal.z?false:originalSight(a,b);}
              if(t-blockedAt<1.3){held.Z=Math.abs(p.a)<.2;assert(![...PB.srcs].some(x=>x.n==='v_nm_post_transmission'));observations.blocked=true;}
              else{if(originalSight){PB.map.sight=originalSight;originalSight=null;}
                const src=[...PB.srcs].find(x=>x.n==='v_nm_post_transmission');
                if(src&&repeatAt<0){repeatAt=t;S.replayAction();observations.repeated=true;}
                held.Z=!(repeatAt>=0&&t-repeatAt<.35)&&Math.abs(p.a)<.2;
              }
            }
            if(w.postHeard){assert(observations.blocked&&observations.repeated);assert.equal(sounds.filter(x=>x.n==='v_nm_post_transmission').length,2);assert.equal(events.filter(x=>x.id==='nm_post_transmission').length,1);stopped=true;}
         }else{
           if(S.mode==='choice'&&t-lastTap>.65){tap(S.choiceKind==='route'&&kind==='market-courier'?'R':'L');lastTap=t;}
           if(S.mode==='walk'){
             if(w.phase==='explore'||w.phase==='return-arcade'){drive({x:14,z:-24});}
             else if(S.goal?.listen){
               const target=S.goal,p=rel(target.x,target.z);held.F=false;held.L=p.a<-.10;held.R=p.a>.10;
               const id=kind==='market-fountain'?'v_ml2':'v_lw_password';
               const active=[...PB.srcs].find(x=>x.n===id&&!x.dead);
               if(active&&repeatAt<0){repeatAt=t;S.replayAction();observations.repeated=true;}
               held.Z=!(repeatAt>=0&&t-repeatAt<.35)&&Math.abs(p.a)<.2;
             }else if(w.phase==='fountain'){const goal={x:-9,z:-24},p=rel(goal.x,goal.z);if(p.d>=2.4){const r=rel(...Object.values(PB.map.route(goal)));held.L=r.a<-.10;held.R=r.a>.10;held.F=Math.abs(r.a)<.18;}else held.F=false;}
             else if(w.phase==='tail'){const goal=S.nav||S.goal;if(goal){const p=rel(goal.x,goal.z),d=rel(S.goal.x,S.goal.z).d;held.Z=false;held.L=p.a<-.10;held.R=p.a>.10;held.F=Math.abs(p.a)<.18&&d>2.5;}}
           }
           if(w.phase==='complete'){const id=kind==='market-fountain'?'ml2':'lw_password';assert(observations.repeated);assert.equal(sounds.filter(x=>x.n==='v_'+id).length,2);assert.equal(events.filter(x=>x.id===id).length,1);stopped=true;}
         }
      }else if(kind==='market'||kind==='market-default'){
         if(!opened&&!w.worksOpen)assert(!PB.map.clear(-29,-25));
         if(kind==='market-default'){if(w.phase==='explore')drive({x:14,z:-24});if(S.mode==='choice'){assert(!w.worksOpen&&!known.get('epic.market.worksKey'));stopped=true;} }
         else 
         if(!w.archive){drive({x:-19,z:-13},'archive');}
         else if(!w.worksKey&&S.mode==='walk'){
            if(!opened){assert(w.worksOpen);assert(PB.map.clear(-29,-25));opened=true;}
            drive({x:-29,z:-25},'works');
         }else if(!w.worksKey){}else if(!w.memorial){drive({x:-11,z:-36},'memorial');}
         else{assert(w.worksVisited);assert(w.discoveries.includes('market-works-bay'));assert(known.get('epic.market.worksKey'));stopped=true}
      }else if(kind==='arcade'){
         if(!w.radio)drive({x:-10,z:-7},'radio');
         else{assert(w.latchHeard);assert(known.get('epic.arcade.latchHeard'));stopped=true;}
      }else{
         if(S.mode==='walk'){
            if(!opened&&!w.serviceOpen)assert(!PB.map.clear(-12,-23));
            if(kind==='lantern-default')drive({x:0,z:-15});
            else if(!w.cache){drive({x:-10,z:-7},'cache');}
            else if(kind==='lantern-abort'&&observations.aborted)drive({x:0,z:-15});
            else{if(!opened){assert(w.serviceOpen);assert(PB.map.clear(-12,-23));opened=true;}drive({x:-12,z:-23},'service');}
         }
         if(w.phase==='service-latch'&&S.mode==='choice'){
            if(startedLatch<0)startedLatch=t;
            const kn=sounds.filter(e=>e.n==='clunk'&&e.t>=startedLatch&&e.x!=null);
            if(kind==='lantern-abort'&&t-startedLatch>.20&&!observations.aborted){tap('R');observations.aborted=true;}
            else if(kind==='lantern-blind'&&!observations.repeat&&t-startedLatch>.15){S.replayAction();observations.repeat=true;}
            else if(kind==='lantern-retry'&&!observations.early&&t-startedLatch>.20&&!w.serviceCueReady){tap('L');observations.early=true;attempt=w.serviceAttempts;}
            else if(kind==='lantern-retry'&&observations.early&&w.serviceAttempts>attempt&&w.serviceCueReady&&t-lastCue>.15||(kind==='lantern-key'||kind==='lantern-blind'||kind==='lantern-gentle'&&t-(sounds.findLast(e=>e.n==='clunk'&&e.x!=null)?.t||t)>2.55)&&w.serviceCueReady&&t-lastCue>.15){
               // Only press in response to real emitted latch clunks, not state forcing.
               assert(kn.length>= (w.hasKey?1:2));tap('L');lastCue=t;
            }
         }
         if(w.phase==='patrol'&&S.mode==='nave'){
            if(observations.z===undefined){observations.z=me.z;observations.used=w.serviceUsed;observations.attempts=w.serviceAttempts;
            assert(kind==='lantern-abort'||kind==='lantern-default'?me.z===0&&!w.serviceUsed:me.z<=-14&&w.serviceUsed);
            if(kind==='lantern-retry')assert(w.serviceAttempts>=2);if(w.serviceUsed){const slide=sounds.findLast(e=>e.n==='ns3_shutter_slide'),bell=sounds.findLast(e=>e.n==='bell0'&&e.t<slide.t);assert((slide.at??slide.t)+1.55<=bell.t+5.58);observations.coverMargin=+(bell.t+5.58-(slide.at??slide.t)-1.55).toFixed(3);}}
            held.F=w.ringing;
         }
         if(w.phase==='exit'){observations.end=me.z;observations.falls=S.falls;observations.peals=w.peals;assert(me.z===-59&&S.falls===0);stopped=true;}
      }
   }
   for(const fn of [...ticks])fn(.05,t);
   for(const p of [...pending]){const hit=p.fn?p.fn():false;if(hit||t>=p.at){pending.splice(pending.indexOf(p),1);p.ok(hit)}}
   await new Promise(r=>setImmediate(r));
 }
 if(err)throw err;assert(stopped,JSON.stringify({kind,t,me,w:S.world,mode:S.mode,voices:voices.slice(-10)}));
 return {kind,t:Math.round(t*10)/10,position:{...me},world:{...S.world},observations,voices:voices.filter(x=>x.startsWith('n3m_')),latchClunks:sounds.filter(x=>x.n==='clunk'&&x.x!=null).length,flags:Object.fromEntries(known)};
}
(async()=>{for(const [kind,seed] of [['market-post',{}],['market-fountain',{}],['market-courier',{}],['lantern-key',{'epic.market.worksKey':true}],['lantern-retry',{'epic.arcade.latchHeard':true}],['lantern-gentle',{'epic.market.worksKey':true}],['lantern-abort',{}]]){const r=await run(kind,seed);QA.push(r);console.log(kind,'PASS',r.t,r.observations);}
fs.writeFileSync(__dirname+'/market-cue-vm.json',JSON.stringify(QA,null,2)+'\n');})().catch(e=>{console.error(e);process.exitCode=1;});
