const {chromium}=require('./pw.cjs');
const fs=require('fs');
const url=process.env.GAME_URL||'http://127.0.0.1:8765';
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:840,height:860}});
const errs=[], warns=[];
const recordPath=process.env.RECORD_PCM;
let audioFd=null,audioSeq=0,audioBytes=0,audioMeta=null;
if(recordPath){
 audioFd=fs.openSync(recordPath,'w');
 await page.exposeBinding('qaAudioChunk',(_,seq,b64)=>{
   if(seq!==audioSeq)throw Error('Missing or unordered audio chunk '+seq+' expected '+audioSeq);
   const bytes=Buffer.from(b64,'base64');fs.writeSync(audioFd,bytes);audioSeq++;audioBytes+=bytes.length;
 });
 await page.addInitScript({path:require('path').resolve('tests/epic-record-init.js')});
}

page.on('pageerror',e=>errs.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&!m.location().url.includes('fonts.googleapis.com')&&!m.location().url.includes('fonts.gstatic.com'))errs.push(m.text());if(m.type()==='warning')warns.push(m.text())});
await page.addInitScript({path:require('path').resolve('tests/epic-cue-audit.js')});
for(const k of ['a','b','c','d'])await page.addInitScript({path:require('path').resolve('tests/epic-'+k+'-driver.js')});
await page.route('https://fonts.googleapis.com/**',r=>r.abort());await page.goto(url);await page.waitForFunction(()=>document.getElementById('ready').textContent==='Sound ready',{},{timeout:60000});if(process.env.PROFILE){await page.locator('#hrtf-profile').selectOption(process.env.PROFILE);await page.waitForFunction(id=>PBHRTF.selected===id&&!document.querySelector('#hrtf-profile').disabled,process.env.PROFILE,{timeout:60000})};await page.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(()=>PB.ctx?.state==='running'&&PB.state.scene>=0,{},{timeout:20000});
if(process.env.START)await page.evaluate(i=>PB.go(i),+process.env.START);
const run=await page.evaluate(({skip,choice,route,help,archive,stopScene,throwTest,missCourier,abandon,epicFight,epicRight,epicExplore,seekTapes,lateExplore,serviceRoute,serviceRepeat})=>{
 const G=PB.state, held=PB.held, seen=new WeakSet(), key={L:'ArrowLeft',R:'ArrowRight',F:'ArrowUp',B:'ArrowDown',G:'g',Z:' ',A:' ',M:' ',I:'e',skip:' '};
 let mode='', scene=-2,last=0, side='L', targets=[], ringUntil=0, lastChoice=0,pongHit=false, action=null, move=[], cryptTurn=0, lastTick,prevSource=null, played=[], seenModes=[], start=performance.now(), prevFalls=0, prevSig='', modeStart=0,lastPong=0;
 const history=[],inputs={},worldHistory=[],voiceEvents=[],overlapHits=[];const railRolling={samples:0,misses:[],byLane:[0,0,0]},tapeInteractions=[],semanticOverlap={protected:0,conflicts:[]};const serviceEvidence={route:serviceRoute};let serviceAbort=false,serviceEarly=false,serviceRepeated=false,lastLatchPress=0,latchCueAt=0,serviceTapAt=0;let lastOverlap='',criticalSamples=0,overlapSamples=0;let worldSig='',courierMissAt=0,helpDone=false,archiveDone=false,lastThrow=0,abandonAt=0,abandoned=false;let combatCue=null,combatCueUntil=0,arenaStartAid='',arenaMovement=0;
 function event(k,on){const m=G.mode;let physical=key[k];if((m==='epc-signal'||m==='epc-catch')&&k==='M')physical='ArrowUp';if(m==='epc-hunt'&&k==='A')physical='t';if(m==='epb-classify'&&k==='Z')physical='r';if(m==='epb-bearing'&&k==='Z')physical='ArrowUp';window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:physical,bubbles:true,cancelable:true}));}
 function tap(k){event(k,true); event(k,false);inputs[G.scene+':'+k]=(inputs[G.scene+':'+k]||0)+1;}
 function set(k,on){if(!!held[k]!==on) event(k,on);}
 function release(){for(const k of ['L','R','F','B','G','Z','A','M','I','skip']) if(held[k]) event(k,false);}
 const timer=setInterval(()=>{
 try{
 if(!PB.ctx)return;
 const t=PB.now(); const src=[...PB.srcs].filter(s=>s.g>0 && !s.dead);
 const fresh=src.filter(s=>!seen.has(s));for(const s of fresh)seen.add(s);window.pbCueAuditSample?.({G,src,fresh,t,PB});
 for(const src of fresh)if(src.n.startsWith('v_'))voiceEvents.push({scene:G.scene,mode:G.mode,t,asset:src.asset||src.n,duration:src.dur});
 const activeVoices=src.filter(s=>s.n.startsWith('v_')&&!s.stopping&&!s.dead);const front=activeVoices.filter(s=>['script','hint','direct'].includes(s.voiceLane)),back=activeVoices.filter(s=>s.voiceLane==='ambient');if(front.length){semanticOverlap.protected++;if(back.length&&semanticOverlap.conflicts.length<150)semanticOverlap.conflicts.push({scene:G.scene,t,front:front.map(x=>x.n),ambient:back.map(x=>x.n)});}
 const critical=src.filter(s=>!s.stopping&&(G.mode==='ride'?s.n==='mega'&&s.z<-.9&&s.z>-26.4:G.mode==='pong'?s.n==='ping':G.mode==='arena'?G.world?.combat?.state==='windup'&&['swoop','charge','grab'].includes(s.n):G.mode==='epA-rail'?s.n==='ep_train_pass':false));
 if(critical.length){criticalSamples++;if(activeVoices.length){overlapSamples++;const key=G.scene+':'+G.mode+':'+activeVoices.map(s=>s.n).join(',')+':'+critical.map(s=>s.n).join(',');if(key!==lastOverlap&&overlapHits.length<200)overlapHits.push({scene:G.scene,mode:G.mode,t,voices:activeVoices.map(s=>s.n),cues:critical.map(s=>s.n)});lastOverlap=key;}else lastOverlap='';}else lastOverlap='';

 if(G.scene!==scene){if(scene===4&&G.scene!==4)serviceEvidence.exited=true;history.push({scene:G.scene,chapter:PB.scenes[G.scene]?.id||PB.scenes[G.scene]?.name||'Title',t,falls:G.falls});scene=G.scene;mode='';move=[];targets=[];action=null;last=0;ringUntil=0;lastTick=null;lastChoice=0;lastPong=0;}
 if(G.mode!==mode){seenModes.push([scene,G.mode,Math.round(t*10)/10]); mode=G.mode;modeStart=t;release();last=0;if(mode==='choice')lastChoice=t+5.0;if(mode==='bells')move=targets.splice(0);if(mode==='duel')action=null;if(mode==='arena'){combatCue=null;combatCueUntil=0;arenaStartAid=G.aid;arenaMovement=t;}}
 const w=G.world;if(PB.index.ns4_train_roll&&['epA-rail','epA-footway'].includes(mode)&&Array.isArray(w?.clocks)){for(let i=0;i<3;i++){if(w.footwayActive&&i!==1)continue;if(w.clocks[i]>=4&&w.clocks[i]<=9){railRolling.samples++;railRolling.byLane[i]++;if(!src.some(a=>a.n==='ns4_train_roll'&&!a.stopping&&a.loop&&Math.abs(a.x-(i-1)*4.8)<.05&&a.g>=.4)&&railRolling.misses.length<100)railRolling.misses.push({t,scene,lane:i,clock:w.clocks[i]});}}}
 if(w){const sig=JSON.stringify([w.phase,w.route,w.aid,w.archive,w.courier?.state,w.throwCount,w.heardCount,w.distracted,w.combat?.phase,w.combat?.state,w.combat?.foe,w.combat?.hp]);if(sig!==worldSig){worldSig=sig;worldHistory.push({scene,t,phase:w.phase,route:w.route,aid:w.aid,archive:w.archive,courier:w.courier?.state,waits:w.courier?.waits,throws:w.throws,throwCount:w.throwCount,heardCount:w.heardCount,distracted:w.distracted,combat:w.combat?{phase:w.combat.phase,state:w.combat.state,foe:w.combat.foe,hp:w.combat.hp,blocked:w.combat.blocked,evades:w.combat.evades,hits:w.combat.hits}:undefined});}}
 if(G.finished||(stopScene&&G.scene===stopScene)){clearInterval(timer);window.qaResult={caseNotes:PB.caseNotes?.state().notes.map(x=>({id:x.logical,scene:x.scene}))||null,cueAudit:window.pbCueAudit||null,railRolling,tapeInteractions,semanticOverlap,lateRouteQA:window.__lateRouteQA||[],lateFlags:Object.fromEntries(Object.keys(localStorage).filter(k=>/^pbnight\.epic\.(wardCorrectionRelay|pressureWalkwayUsed|towerWindFlag)$/.test(k)).map(k=>[k.slice('pbnight.'.length),JSON.parse(localStorage.getItem(k))])),earlyEvidence:window.__earlyAReceipts||null,earlyFlags:Object.fromEntries(Object.keys(localStorage).filter(k=>/^pbnight\.epic\.(flood|rail|listening)\./.test(k)).map(k=>[k.slice("pbnight.".length),JSON.parse(localStorage.getItem(k))])),history,seenModes,inputs,worldHistory,voiceEvents,criticalSamples,overlapSamples,overlapHits,finished:G.finished,stopReached:!G.finished,falls:G.falls,hand:G.hand,tapes:JSON.parse(localStorage.getItem('pbnight.tapes')||'[]'),route:JSON.parse(localStorage.getItem('pbnight.marketRoute')||'null'),aid:JSON.parse(localStorage.getItem('pbnight.marketAid')||'false'),stories:JSON.parse(localStorage.getItem('pbnight.stories')||'[]'),discoveries:JSON.parse(localStorage.getItem('pbnight.discoveries')||'[]'),elapsed:(performance.now()-start)/1000,serviceEvidence};return;}
 if(scene===6 && mode!=='bells' && (!G.world||G.world.phase==='listen')) for(const s of fresh)if(/^chime[012]$/.test(s.n))targets.push(['L','M','R'][+s.n.at(-1)]);
 if(mode==='skip' && skip && t-modeStart>.2 && t-last>.3){tap('skip');last=t;}
 const epicDriver=G.world?.part?window.epicQADrivers?.[G.world.part]:null;
 const partHandled=!!(epicDriver&&mode!=='skip'&&mode!=='none'&&epicDriver({G,held,src,fresh,t,tap,set,release,PB,opts:{epicFight,epicRight,epicExplore,lateExplore}}));
 // Optional service test uses real keyboard events, real map navigation
 // and fresh emitted clunk cues; all baseline handling remains unchanged.
 const driveLandmark=(goal,near)=>{
   if(G.world?.near===near&&PB.map.sight(PB.me,goal)){release();if(t-serviceTapAt>.52){tap('I');serviceTapAt=t;}return true;}
   const portal=PB.map.route(goal),p=PB.rel(portal.x,portal.z);set('Z',false);set('F',Math.abs(p.a)<.12);set('L',p.a<-.12);set('R',p.a>.12);return true;
 };
 let serviceHandled=false;
 if(serviceRoute&&mode==='walk'&&PB.map){
   if(scene===2&&serviceRoute==='key'&&G.world?.phase==='explore'){
     if(!G.world.archive)serviceHandled=driveLandmark({x:-19,z:-13},'archive');
     else if(!G.world.worksKey&&G.world.worksOpen)serviceHandled=driveLandmark({x:-29,z:-25},'works');
     else if(G.world.worksKey){serviceEvidence.marketKey=true;serviceEvidence.marketPassage=G.world.worksVisited;}
   }
   if(scene===3&&['key','radio','retry'].includes(serviceRoute)&&G.world?.phase==='explore'){
     if(!G.world.radio)serviceHandled=driveLandmark({x:-10,z:-7},'radio');
     else serviceEvidence.arcadeLatch=G.world.latchHeard;
   }
   if(scene===4&&G.world?.phase==='vestibule'){
     if(!G.world.cache)serviceHandled=driveLandmark({x:-10,z:-7},'cache');
     else if(G.world.serviceOpen&&!G.world.serviceUsed&&!serviceAbort)serviceHandled=driveLandmark({x:-12,z:-23},'service');
   }
 }
 if(serviceRoute&&scene===4&&mode==='choice'&&G.choiceKind==='lantern-service'){
   serviceHandled=true;release();
   serviceEvidence.hasKey=G.world.hasKey;serviceEvidence.hasIntel=G.world.hasLatchIntel;
   if(serviceRoute==='abort'&&!serviceAbort){tap('R');serviceAbort=true;serviceEvidence.aborted=true;}
   else if(serviceRepeat&&!serviceRepeated){document.querySelector('#repeat').click();serviceRepeated=true;serviceEvidence.repeated=true;}
   else if(serviceRoute==='retry'&&!serviceEarly&&fresh.some(s=>s.n==='bell0')&&!G.world.serviceCueReady){tap('L');serviceEarly=true;serviceEvidence.early=true;}
   else if(!serviceAbort){
     if(fresh.some(s=>s.n==='clunk'&&!s.stopping)&&G.world.serviceCueReady)latchCueAt=t;
     if(latchCueAt&&t-latchCueAt>.13&&t-latchCueAt<.65&&G.world.serviceCueReady&&t-lastLatchPress>.5){tap('L');lastLatchPress=t;latchCueAt=0;}
   }
 }
 if(serviceRoute&&scene===4&&mode==='nave'){
   if(serviceEvidence.naveStart===undefined){serviceEvidence.naveStart=PB.me.z;serviceEvidence.used=G.world.serviceUsed;serviceEvidence.attempts=G.world.serviceAttempts;}
   serviceEvidence.peals=G.world.peals;
 }
 if(!partHandled&&!serviceHandled){
 if(mode==='choice' && t>=lastChoice && t-last>1){let c=scene===10?choice:'L';if(scene===2&&G.choiceKind==='route')c=route==='courier'?'R':'L';if(scene===2&&G.choiceKind==='courier-switch')c=abandon?'R':'L';if(scene===2&&G.choiceKind==='use-clue')c=route==='seller'?'L':'R';if(scene===2&&G.choiceKind==='seller')c=help?'L':'R';tap(c);last=t;}
 if(mode==='spar'&&w?.footwork){const q=w.footwork,dx=q.x-q.playerX,dz=q.z-q.playerZ,far=Math.hypot(dx,dz)>1.3;set('R',far&&dx>.35);set('L',far&&dx<-.35);set('B',far&&dz>.35);set('F',far&&dz<-.35);}
 if(mode==='three-bells'&&G.world){const n=G.world.played??=0;if(n<5&&t-last>.7){tap('LFRFL'[n]);G.world.played++;last=t;}}
 if(mode==='listen'&&G.world?.phase==='glass'&&t-last>1.5){tap('Z');last=t;}
 if(mode==='doors'&&G.world?.doors){const q=G.world.doors,K=['L','F','R'],i=(q.tour??=0);   // a listen at each, then the one that is right
   if(i<3){q.since??=t;for(const k of K)set(k,k===K[i]&&t-q.since<3);if(t-q.since>3.2&&!q.open[i]){q.tour++;q.since=null;q.half=false;}}
   else for(const k of K)set(k,k===q.right);}
 if(mode==='road'&&G.world?.road){const q=G.world.road,W=PB.roadway,v=2.2,z=q.z,lane=z>W.near-W.half?W.near:W.far,inside=Math.abs(z-lane)<W.half;
   const enter=(z-lane-W.half)/v-.3,leave=(z-lane+W.half)/v+.35;
   set('F',inside||z<W.far-W.half||!q.cars.some(c=>{if(c.z!==lane)return false;const a=-c.x*c.way,arrive=(a-W.long)/c.v,gone=(a+W.long)/c.v;return arrive<leave&&gone>enter;}));}
 if(mode==='ease-door'&&G.world?.door){const q=G.world.door;set('F',q.covered&&q.left>.3&&!q.wary);}
 if(mode==='ride')for(const s of fresh)if(s.n==='mega')tap(s.x<0?'R':'L');
 if(mode==='walk'&&G.goal){
   let goal=G.goal.listen?G.goal:(G.nav||G.goal);
   const special=scene===2&&['coins','return-coins','tail','courier-listen'].includes(G.world?.phase);
   if(seekTapes&&G.side&&G.side.g>0&&!G.goal.listen&&!special){goal=G.sideNav||G.side;}
   if(scene===2&&G.world?.phase==='explore'&&help&&!G.world.aid&&!helpDone){goal=PB.map.route({x:4.4,z:-1.8});if(G.world.near==='seller'&&t-last>.7){tap('I');helpDone=true;last=t;}}
   if(scene===2&&G.world?.phase==='explore'&&archive&&!G.world.archive&&(!help||G.world.aid)&&!archiveDone){goal=PB.map.route({x:-19,z:-13});if(G.world.near==='archive'&&t-last>.7){tap('I');archiveDone=true;last=t;}}
   if(scene===2&&G.world?.phase==='tail'&&abandon&&!abandonAt)abandonAt=t;
   if(scene===2&&G.world?.phase==='tail'&&abandon&&!abandoned&&t-abandonAt>7){release();tap('I');abandoned=true;return;}
   if(scene===2&&G.world?.phase==='tail'&&missCourier&&!courierMissAt)courierMissAt=t;
   if(scene===2&&G.world?.phase==='tail'&&missCourier&&t-courierMissAt<14){set('Z',false);set('R',false);set('L',t-courierMissAt<1.7);set('F',t-courierMissAt>=1.7&&t-courierMissAt<4.6);return;}

   if(scene===2&&seekTapes&&G.world?.tapeReady&&G.side&&!special&&!(help&&!G.world.aid&&!helpDone)&&!(archive&&!G.world.archive&&!archiveDone)){release();if(t-last>.5){tap('I');tapeInteractions.push({t,scene,d:PB.rel(G.side.x,G.side.z).d,near:G.world.tapeReady});last=t;}return;}
   if(G.goal.confirm&&PB.rel(G.goal.x,G.goal.z).d<G.goal.confirmRadius-.10&&!special&&!(scene===2&&seekTapes&&G.side&&G.side.g>0)){release();if(t-last>.45){tap('I');last=t;}return;}
   const p=PB.rel(goal.x,goal.z);const aligned=Math.abs(p.a)<.12;
   set('Z',!!goal.listen&&aligned);set('F',!goal.listen&&aligned);set('L',p.a<-.12);set('R',p.a>.12);
 }
 if(mode==='pong')for(const s of fresh)if(s.n==='ping')tap(s.x<0?'L':'R');
 if(mode==='nave'){for(const s of fresh)if(/^bell[012]$/.test(s.n))ringUntil=t+.94;if(throwTest&&G.world&&!G.world.ringing&&!G.world.distracted&&G.world.throws>0&&t-lastThrow>8){tap('L');lastThrow=t;}set('F',t<ringUntil||!!G.world?.distracted);}
 if(mode==='feet'){
   const chasing=src.some(s=>s.n==='mride'&&s.g>0);
   const dr=src.find(s=>s.n==='draft');const box=src.find(s=>s.n==='mbox');
   if(chasing){if(dr&&dr.z>=-.14&&t-last>.16){const k=dr.x<0?'L':'R'; if(cryptTurn!==dr){cryptTurn=dr;tap(k);side=k;last=t;}else{tap(k);side=k;last=t;cryptTurn=0;}}else if(t-last>.29){side=side==='L'?'R':'L';tap(side);last=t;}}
   else if(t-last>.67){if(box&&box.z>-2&&box.z<1.8&&scene===5&&!JSON.parse(localStorage.getItem('pbnight.tapes')||'[]').includes(3)){tap('L');side='L';last=t;}else{side=side==='L'?'R':'L';tap(side);last=t;}}
 }
 if(mode==='bells'&&move.length&&t-last>.17){tap(move.shift());last=t;}
 if(mode==='dial'){
   for(const s of fresh)if(s.n==='tick'){lastTick=s;if(s.rate>=1.45){set('L',false);set('R',false);tap('A');last=t;}else{set('L',s.x<-.08);set('R',s.x>.08);}}
 }
 if(mode==='arena'&&G.world?.combat){
   const q=G.world.combat,actual=src.filter(s=>!s.fix&&!s.stopping&&['swoop','charge','grab','rattle'].includes(s.n));let audible=actual.at(-1);
   if(audible){combatCue=audible.n;combatCueUntil=t+(combatCue==='rattle'?1.2:1.65);}
   if(t>combatCueUntil)combatCue=null;
   const dx=q.x-q.playerX,dz=q.z-q.playerZ;
   const step=(x,z)=>{set('L',x<-.3);set('R',x>.3);set('F',z<-.3);set('B',z>.3);};
   if(q.training&&arenaStartAid==='cf1'&&q.travel<1.7){step(-1,0);set('G',false);set('A',false);}
   else if(q.state==='recover'||combatCue==='rattle'){
     set('G',false);step(q.distance>1.45?dx:0,q.distance>1.45?dz:0);set('A',q.distance<1.9&&q.energy>.18);
   }else if(q.state==='windup'&&(combatCue==='charge'||combatCue==='grab'||q.kind==='charge'||q.kind==='grab')){
     set('G',false);set('A',false);let x=-dx,z=-dz;if(Math.abs(x)<.8)x=q.playerX<0?-1.4:1.4;
     if((x<0&&q.playerX<-4.65)||(x>0&&q.playerX>4.65))x=-x;if((z<0&&q.playerZ<-3.8)||(z>0&&q.playerZ>3.8))z=0;
     step(x,z);
   }else if(q.state==='windup'&&(combatCue==='swoop'||q.kind==='swing')){
     step(0,0);set('G',true);set('A',false);
   }else{
     set('G',false);set('A',false);
     if(q.training&&q.travel<2&&q.attempts===0&&arenaStartAid==='cf1')step(-1,0);else if(!q.training&&q.distance>3)step(dx,dz);else step(0,0);
   }
 }
 if(mode==='duel'){
   for(const s of fresh){if(['swoop','charge','grab'].includes(s.n)){action={s,at:(s.at||t)+1/s.rate-.035};} else if(s.n==='rattle'){action={s,at:t+.10};} }
   if(action&&t>=action.at){const s=action.s;let k=s.n==='grab'?'A':s.n==='charge'?(s.x<0?'R':'L'):s.n==='rattle'&&Math.abs(s.x)<.1?'A':s.x<0?'L':'R';tap(k);action=null;last=t;}
   if(src.some(s=>s.n==='grind')&&t-last>.27){side=side==='L'?'R':'L';tap(side);last=t;}
   if(!action&&scene===9&&src.some(s=>/^v_dw2$|^v_dz1$|^v_dz2$/.test(s.n))&&t-last>.3){tap('A');last=t;}
 }
 }
 if(G.falls!==prevFalls){prevFalls=G.falls;history.push({falls:G.falls,scene,t});}
 window.qaProgress={optionalNav:window.__optionalNavDebug||null,scene,mode,t:Math.round(t),falls:G.falls,caption:document.getElementById('cap').textContent,sources:src.map(s=>[s.n,Math.round(s.x*10)/10,Math.round(s.z*10)/10,s.rate]).slice(-18),world:G.world,choiceKind:G.choiceKind,target:G.goal,nav:G.nav,sideNav:G.sideNav,me:{...PB.me},move,targets,held:{...held}};
 }catch(e){window.qaError=String(e);clearInterval(timer);}
 },33);
 return true;
},{skip:process.env.SKIP!=='0',choice:process.env.CHOICE||'L',route:process.env.ROUTE||'fountain',help:process.env.HELP==='1',archive:process.env.ARCHIVE==='1',stopScene:+process.env.STOP_SCENE||0,throwTest:process.env.THROW==='1',missCourier:process.env.MISS==='1',abandon:process.env.ABANDON==='1',epicFight:process.env.EPIC_FIGHT==='1',epicRight:process.env.EPIC_RIGHT==='1',epicExplore:process.env.EPIC_EXPLORE==='1',seekTapes:process.env.NO_TAPES!=='1',lateExplore:process.env.EPIC_LATE_EXPLORE==='1',serviceRoute:process.env.SERVICE_ROUTE||'',serviceRepeat:process.env.SERVICE_REPEAT==='1'});
const start=Date.now();let last='';
while(Date.now()-start<(+process.env.MAX_MS||1200000)){
 await page.waitForTimeout(1000);
 const {r,p,e}=await page.evaluate(()=>({r:window.qaResult,p:window.qaProgress,e:window.qaError}));
 const sig=p&&p.scene+':'+p.mode;
 if(sig!==last||((Date.now()-start)%15000)<1100){console.log(JSON.stringify(p));last=sig;}
 if(e){console.error(e);break;}
 if(r){
   if(process.env.SERVICE_ROUTE){
     const assert=require('node:assert/strict'),q=r.serviceEvidence,want=process.env.SERVICE_ROUTE;
     assert.equal(q.exited,true,'Lantern chapter was not completed');
     if(want==='abort'){assert.equal(q.aborted,true);assert.equal(q.used,false);assert.equal(q.naveStart,0)}
     else{assert.equal(q.used,true);assert.ok(q.naveStart<=-14);assert.ok(q.attempts>=1);}
     if(want==='key'){assert.equal(q.marketKey,true);assert.equal(q.marketPassage,true);assert.equal(q.arcadeLatch,true);assert.equal(q.hasKey,true);}
     if(['radio','retry'].includes(want)){assert.equal(q.arcadeLatch,true);assert.equal(q.hasIntel,true);assert.equal(q.hasKey,false);}
     if(want==='retry'){assert.equal(q.early,true);assert.ok(q.attempts>=2);}
     if(process.env.SERVICE_REPEAT==='1')assert.equal(q.repeated,true);
   }
   fs.writeFileSync((process.env.OUT||'tests/playthrough-result.json')+'.checkpoint',JSON.stringify({r,errs,warns},null,2));
   if(process.env.RELOAD==='1'){
     const assert=require('node:assert/strict');await page.reload({waitUntil:'domcontentloaded'});
     await page.locator('#cont').waitFor({state:'visible'});const continueText=await page.locator('#cont').textContent();
     const persisted=await page.evaluate(()=>({aid:JSON.parse(localStorage.getItem('pbnight.marketAid')||'false'),route:JSON.parse(localStorage.getItem('pbnight.marketRoute')||'null'),stories:JSON.parse(localStorage.getItem('pbnight.stories')||'[]')}));
     assert.equal(persisted.aid,true);assert.equal(persisted.route,'seller');assert.equal(persisted.stories.length,2);
     await page.locator('#cont').click();await page.waitForFunction(()=>PB.state.scene===3&&PB.ctx.state==='running');r.reload={continueText,persisted,resumed:true};
     await page.evaluate(()=>PB.go(4));
     for(let i=0;i<200;i++){const m=await page.evaluate(()=>PB.state.mode);if(m==='nave')break;if(m==='skip')await page.keyboard.press('Space');await page.waitForTimeout(100);}
     await page.waitForFunction(()=>PB.state.scene===4&&PB.state.mode==='nave'&&PB.state.world?.ringing);
     assert.equal(await page.evaluate(()=>PB.state.world.throws),3);await page.locator('#kL').click();await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>PB.state.world.throws),3);
     await page.waitForFunction(()=>!PB.state.world.ringing);await page.waitForTimeout(600);await page.locator('#kR').click();await page.waitForFunction(()=>PB.state.world.distracted&&PB.state.world.throwCount===1&&PB.state.world.guards.some(g=>g.state==='investigate'));
     const throwState=await page.evaluate(()=>({throws:PB.state.world.throws,guards:PB.state.world.guards,sound:[...PB.srcs].some(v=>v.n==='lw_throw')}));
     assert.equal(throwState.throws,2);assert.ok(throwState.guards.some(g=>g.state==='investigate'));assert.ok(throwState.sound);
     const z=await page.evaluate(()=>PB.me.z);await page.keyboard.down('ArrowUp');await page.waitForTimeout(650);await page.keyboard.up('ArrowUp');assert.ok((await page.evaluate(()=>PB.me.z))<z-1);
     await page.waitForFunction(()=>!PB.state.world.distracted&&!PB.state.world.ringing);await page.keyboard.down('ArrowUp');await page.waitForFunction(()=>PB.state.world.heardCount>0&&PB.state.world.guards.some(g=>g.state==='suspicious'));await page.keyboard.up('ArrowUp');
     const alert=await page.evaluate(()=>({heard:PB.state.world.heardCount,guards:PB.state.world.guards,falls:PB.state.falls}));assert.ok(alert.guards.some(g=>g.state==='suspicious'));r.churchControl={bonus:3,throwState,walkedDuringDistraction:true,alert};await page.screenshot({path:'tests/living-church-interaction.png'});
   }
   if(recordPath){
     await page.waitForTimeout(1250);
     audioMeta=await page.evaluate(()=>window.qaFinishAudio());
     fs.closeSync(audioFd);audioFd=null;
     if(audioMeta.frames*audioMeta.ch*2!==audioBytes)throw Error('Recording byte count mismatch');
     fs.writeFileSync(recordPath+'.json',JSON.stringify({...audioMeta,bytes:audioBytes,chunks:audioSeq,finished:r.finished,elapsed:r.elapsed,history:r.history},null,2));
     console.log('AUDIO',JSON.stringify({...audioMeta,bytes:audioBytes,chunks:audioSeq}));
   }
   console.log('RESULT',JSON.stringify(r));fs.writeFileSync(process.env.OUT||'tests/playthrough-result.json',JSON.stringify({r,errs,warns},null,2));await page.screenshot({path:(process.env.OUT||'tests/playthrough-result.json')+'.png'});break;}
}
if(audioFd!==null){try{audioMeta=await page.evaluate(()=>window.qaFinishAudio());fs.writeFileSync(recordPath+'.partial.json',JSON.stringify({...audioMeta,bytes:audioBytes,chunks:audioSeq},null,2));}catch(e){console.error('Partial capture',String(e));}fs.closeSync(audioFd);}
console.log('ERRORS',JSON.stringify(errs),'WARNINGS',JSON.stringify(warns.slice(0,30)));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
