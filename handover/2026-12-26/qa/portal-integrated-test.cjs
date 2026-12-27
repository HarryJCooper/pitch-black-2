'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const root=process.argv[2]||path.join(__dirname,'work');
const engine=fs.readFileSync(path.join(root,'engine.js'),'utf8');
const game=fs.readFileSync(path.join(root,'game.js'),'utf8');
const src=engine.slice(engine.indexOf('const CRITICAL='),engine.indexOf('function prepareSpeech'));
const route=game.slice(game.indexOf('function routeCue('),game.indexOf('// ------------------------------------------------------------------ 2.'));
class Param{
  constructor(v=0){this.value=v;this.targets=[]}
  setTargetAtTime(v,t,tc){this.value=v;this.targets.push({v,t,tc})}
  cancelScheduledValues(){}
}
let starts=0,stops=0,selects=0;
class Node{
  constructor(){this.links=new Set;this.gain=new Param;this.frequency=new Param;this.Q=new Param;this.positionX=new Param;this.positionY=new Param;this.positionZ=new Param;this.playbackRate=new Param(1);}
  connect(n){this.links.add(n);return n}
  disconnect(n){if(n)this.links.delete(n);else this.links.clear()}
  start(){starts++}
  stop(){stops++}
}
const ctx={currentTime:0,createBufferSource:()=>new Node,createGain:()=>new Node,createBiquadFilter:()=>new Node,createPanner:()=>new Node};
const me={x:0,z:0,h:0},S={mode:'walk'},levels={guide:1,clarity:0};
const callbacks=new Set,returns=[],srcs=new Set;
const PB={loops:{draft:2},zoom:0,focus:0,map:null};
const C=vm.createContext({ctx,PB,me,S,levels,srcs,console,peakSources:0,
  PBHRTF:{create:()=>null},buf:{draft:{duration:2.24},draft_variant:{duration:2.24},coins:{duration:.8},ep_hatch:{duration:.5}},
  selectTake:n=>{selects++;return n==='draft'?'draft_variant':n},
  clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),now:()=>ctx.currentTime,
  rel:(x,z)=>{const dx=x-me.x,dz=z-me.z,c=Math.cos(me.h),s=Math.sin(me.h);let r=dx*c+dz*s,f=dx*s-dz*c;return {r,f,a:Math.atan2(r,f),d:Math.hypot(dx,dz)}},
  self:new Node,world:new Node,music:new Node,poi:new Node,roomIn:new Node,ambientRoomIn:new Node,
  tick:f=>{callbacks.add(f);return()=>callbacks.delete(f)},
  wait:t=>new Promise((ok,no)=>returns.push({t,ok,no}))
});
vm.runInContext(src+'\n'+route+'\nthis.api={play,routeCue}',C);
const {play,routeCue}=C.api;
function tick(dt=.2){ctx.currentTime+=dt;for(const f of [...callbacks])f(dt,ctx.currentTime);for(const s of srcs)s.place()}
function closeTo(a,b){assert.ok(Math.abs(a-b)<1e-7, a+' != '+b)}
let blocked=true,portal={x:2,z:-3},goal={x:-6,z:-8};
let portalVisible=true;const map={sight:(_from,to)=>!blocked||(portalVisible&&to.x===portal.x&&to.z===portal.z),route:()=>blocked?portal:goal};PB.map=map;
const physical=play('draft',{...goal,loop:true,mode:'poi',g:.8,ref:4,wet:.22,rate:.8});
const normal=physical.g;
const end=routeCue(map,goal,physical);
tick();
let proxy=[...srcs].find(x=>x.routeFrom===physical);
assert.ok(proxy);assert.equal(proxy.s,physical.s);assert.equal(proxy.asset,'draft_variant');assert.equal(starts,1);assert.equal(selects,1);
assert.ok(physical.input.links.has(proxy.lp));assert.equal(physical.g,normal);closeTo(physical.routeGain,.14);closeTo(proxy.g,.8*.82);
const full={physical:physical.vol.gain.value,portal:proxy.vol.gain.value,physicalHz:physical.lp.frequency.value,portalHz:proxy.lp.frequency.value};
assert.ok(full.portal>full.physical*6);
assert.ok(full.portalHz>full.physicalHz*3);
assert.equal(proxy.x,2);assert.equal(proxy.z,-3);assert.ok(proxy.pan.positionX.value>0);assert.ok(physical.pan.positionX.value<0);
me.h=Math.PI/2;tick();assert.ok(proxy.pan.positionX.value<0);assert.ok(physical.pan.positionX.value<0);
me.h=0;
portal={x:-2,z:-4};goal.x=-7;physical.x=goal.x;physical.g=.41;tick();
assert.equal(proxy.x,-2);assert.equal(S.nav.final.x,-7);closeTo(proxy.g,.41*.82);assert.equal(starts,1);assert.equal(selects,1);
levels.guide=.5;tick();closeTo(physical.routeGain,.57);closeTo(proxy.g,.41*.82*.5);
levels.guide=0;tick();assert.equal(proxy.g,0);assert.equal(physical.routeGain,undefined);assert.equal(physical.g,.41);assert.equal(physical.mapOcc,.7);
assert.equal(starts,1);assert.equal(stops,0);
levels.guide=1;tick();assert.equal(proxy.g,.41*.82);assert.equal(starts,1);
portalVisible=false;tick();assert.equal(proxy.g,0);assert.equal(physical.routeGain,undefined);portalVisible=true;tick();assert.equal(proxy.g,.41*.82);
blocked=false;tick();assert.equal(physical.routeGain,undefined);assert.equal(physical.mapOcc,undefined);assert.equal(proxy.g,0);assert.equal(starts,1);
assert.ok(physical.vol.gain.targets.at(-1).tc>0);
blocked=true;tick();assert.equal(proxy.g,.41*.82);assert.equal(starts,1);
S.mode='none';tick();assert.equal(proxy.g,0);assert.equal(physical.routeGain,undefined);
S.mode='walk';tick();end();end();
assert.equal(stops,0);assert.equal(physical.g,.41);assert.equal(physical.mapOcc,undefined);assert.equal(physical.routeGain,undefined);assert.equal(S.nav,null);
assert.ok(physical.input.links.has(proxy.lp));
tick(.22);
(async()=>{
await Promise.resolve();
assert.ok(proxy.dead);assert.ok(!physical.dead);assert.ok(!physical.input.links.has(proxy.lp));assert.ok(physical.input.links.has(physical.lp));assert.equal(srcs.size,1);
const end2=routeCue(map,goal,physical);tick();const tap=[...srcs].find(x=>x.routeFrom===physical);physical.stop(.1);assert.ok(tap.stopping);assert.equal(stops,1);physical.s.onended();
assert.ok(physical.dead&&tap.dead);assert.equal(srcs.size,0);end2();
const noMeta=play('ep_hatch',{...goal,loop:true,mode:'poi',g:.75});const e3=routeCue(map,goal,noMeta,{name:'ep_hatch'});tick();const noMetaTap=[...srcs].find(x=>x.routeFrom===noMeta);assert.ok(noMetaTap.loop&&noMetaTap.s.loop);assert.equal(starts,2);e3();noMeta.s.onended();
const fallback=routeCue(map,goal,null,{name:'coins'});tick();const p=[...srcs].find(x=>x.n==='coins');assert.ok(p&&!p.loop);assert.equal(starts,3);
tick();assert.equal(starts,3);p.s.onended();tick();assert.equal(starts,4);
levels.guide=0;tick();assert.equal(starts,4);fallback();
console.log(JSON.stringify({pass:true,fullGuideFixture:full,tests:'shared source/take/phase, physical-wall vs portal gain/filter dominance, smooth param transition, turn response, live goal coordinates and material gain, partial/off guide, clear/reobscure, nonwalk/stop, cleanup/disconnect ownership, no metadata loop, no physical one-shot fallback'},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
