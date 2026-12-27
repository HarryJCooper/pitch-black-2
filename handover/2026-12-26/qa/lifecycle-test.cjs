'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),src=n=>fs.readFileSync(__dirname+'/lifecycle/'+n+'.js','utf8');
const g=src('game'),events=new EventTarget(),docEvents=new EventTarget(),nodes=new Map(),hold=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
function node(id){if(nodes.has(id))return nodes.get(id);const events=new EventTarget(),n={id,disabled:false,hidden:true,autofocus:false,textContent:'',classList:{contains:()=>false},querySelectorAll:()=>[],focus(){},pause(){},play:()=>Promise.resolve(),addEventListener:events.addEventListener.bind(events),click:()=>{if(n.disabled)return;events.dispatchEvent(new Event('click'));return n.onclick?.()}};nodes.set(id,n);return n;}
const env={console,window:{},Event,document:{hidden:false,getElementById:node,addEventListener:docEvents.addEventListener.bind(docEvents)},addEventListener:events.addEventListener.bind(events),dispatchEvent:events.dispatchEvent.bind(events),MutationObserver:class{observe(){}},Math,PBHRTF:{info:{native:'native'},selected:'native'}};
let startGate,needGate,played=0,cut=0,notesStop=0,paused=false,runs=0;
class Stop extends Error{}
const P=env.PB={state:{scene:-1},me:{x:0,z:0,h:0},srcs:new Set(),ticks:new Set(),Stop,
  start:async()=>{if(startGate)await startGate.promise;P.ctx.state='running'},ctx:{state:'running',suspend:async()=>{P.ctx.state='suspended'}},setRoom(){},calibrationNeeds:[],caseNotes:{stop(){notesStop++}},busy:()=>false,
  cancel(hard){if(hard)cut++;for(const w of P.srcs)w.stopping=true;P.srcs.clear();},need:async()=>{if(needGate)await needGate.promise;},wait:async()=>{},play:()=>{played++;const s={dur:.01,stop:()=>{s.stopping=true;P.srcs.delete(s)}};P.srcs.add(s);return s;},resumeAudio:async()=>{await P.start()}};
env.$=node;env.S=P.state;env.clearInput=()=>{};env.need=P.need;env.wait=P.wait;env.play=P.play;env.me_=P.play;env.put=()=>{};env.L={foo:['n','hello'],x1:['n','tape'],i3:['n','left'],i4:['n','right']};P.index={v_foo:[]};env.pause=b=>{paused=b;if(b)P.ctx.suspend()};node('game').classList.contains=()=>paused;env.run=()=>{runs++;P.state.scene=2};vm.createContext(env);
const clip=(a,b)=>g.slice(g.indexOf(a),g.indexOf(b,g.indexOf(a)));
vm.runInContext('let generation=0, busyStart=false, interruption=0;'+clip('function haltTitleAudio','for (const b of document.querySelectorAll(\'[name=diff]\')')+clip("$('audio-check').onclick =", "$('repeat').onclick")+clip("$('resume').onclick=", "$('quit').onclick=")+clip("document.addEventListener('visibilitychange'", "addEventListener('contextmenu'"),env);
vm.runInContext(src('calibration'),env);vm.runInContext(src('hrtf-demo'),env);
const invoke=fn=>vm.runInContext(fn,env),tick=()=>new Promise(setImmediate);
(async()=>{
 for(const [label,fn] of [['play','go(0)'],['tape','listen(1)'],['discovery',"listenDiscovery({line:'foo'})"],['L/R',"$('audio-check').onclick()"],['calibration',"$('cal-practice').onclick()"],['HRTF',"$('hrtf-depth').click()"]]){
  startGate=hold();const job=invoke(fn);await tick();P.onUnplug();assert.equal(P.ctx.state,'suspended',label);startGate.resolve();await job;await tick();assert.equal(runs,0,label);assert.equal(played,0,label+' after late resume');assert.equal(node('hrtf-profile').disabled,false);assert.equal(node('cal-practice').disabled,false);startGate=null;
 }
 P.ctx.state='running';needGate=hold();const active=invoke("$('hrtf-depth').click()");await tick();assert.ok(node('hrtf-profile').disabled);env.document.hidden=true;docEvents.dispatchEvent(new Event('visibilitychange'));needGate.resolve();await active;await tick();assert.equal(played,0);assert.equal(node('hrtf-profile').disabled,false);env.document.hidden=false;needGate=null;
 // A disconnected/hidden phone must not implicitly resume itself at the title.
 P.ctx.state='suspended';P.onStall();assert.equal(P.ctx.state,'suspended');
 // Active gameplay keeps its position and requires explicit resume.
 P.state.scene=7;paused=false;P.onUnplug();assert.ok(paused);assert.equal(P.state.scene,7);assert.ok(node('stall').textContent.includes('headphones'));
 // A late resolve of tapped Resume must not defeat a later disconnection.
 startGate=hold();const resume=node('resume').onclick();await tick();P.onUnplug();startGate.resolve();await resume;assert.ok(paused);assert.equal(P.ctx.state,'suspended');assert.equal(P.state.scene,7);
 startGate=null;await node('resume').onclick();assert.equal(paused,false);assert.equal(P.ctx.state,'running');
 console.log(JSON.stringify({pendingTitleActionsAborted:6,hiddenDemoCancelled:true,idleWatchdogDidNotResume:true,actualScenePreserved:true,lateResumeGuard:true,manualResumeWorks:true,hardStops:cut,caseNoteStops:notesStop,fixture:'actual production handlers, mocked event/audio lifecycle; not physical iOS'},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
