/* Controlled profile comparisons: identical supplied original Foley, voices, timing, room seed.
 * No story save, music, or game changes. */
'use strict';
(()=>{const $=id=>document.getElementById(id), keys=['directions','depth','combat'];const status=$('hrtf-demo-status'),buttons=keys.map(k=>$('hrtf-'+k));let session=0,active=false,sounds=new Set();
const valid=g=>active&&g===session&&PB.state.scene<0;
function disable(on){for(const b of buttons)b.disabled=on;$('hrtf-stop').disabled=!on;$('hrtf-profile').disabled=on;$('audio-check').disabled=on;$('cal-practice').disabled=on;}
function stop(){const was=active;active=false;session++;for(const s of sounds)s.stop(.05);sounds.clear();if(was){if(PB.state.scene<0)PB.me.x=PB.me.z=PB.me.h=0;disable(false);status.textContent='Comparison stopped.';}}
function sound(n,o,g){if(!valid(g))return null;const s=PB.play(n,{invariant:true,...o});sounds.add(s);return s;}
async function sleep(t,g){if(valid(g))await PB.wait(t);}
function room(seed,seconds,wet,dark,size){const prev=Math.random;let x=seed>>>0;Math.random=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296};try{PB.setRoom(seconds,wet,dark,size)}finally{Math.random=prev}}
async function start(kind){if(active||PB.state.scene>=0||$('cal-practice').disabled||$('hrtf-profile').disabled)return;active=true;const g=++session;disable(true);status.textContent='Playing '+kind+' using '+PBHRTF.info[PBHRTF.selected]+'.';try{
 await PB.start();if(!valid(g))return;PB.cancel();PB.me.x=PB.me.z=PB.me.h=0;
 if(kind==='directions'){
  await PB.need(['lw_throw','step0']);room(18,.55,.04,5000,.015);
  for(const [x,z,h] of [[0,-2,0],[0,2,0],[0,-2,.42],[0,2,.42],[-2,0,0],[2,0,0]]){if(!valid(g))return;PB.me.h=h;sound('lw_throw',{x,z,mode:'poi',g:.7,wet:.02,ref:3},g);await sleep(1.2,g)}
 }else if(kind==='depth'){
  await PB.need(['lw_drip','step0','v_cf2']);room(37,2.1,.24,3000,.035);
  sound('lw_drip',{x:-4,z:-10,mode:'world',g:.6,wet:.55,ref:4,loop:true,sync:true},g);
  sound('step0',{x:2,z:-9,mode:'poi',g:.7,wet:.45,ref:3},g);await sleep(.9,g);sound('step0',{x:1,z:-2,mode:'poi',g:.7,wet:.45,ref:3},g);await sleep(.9,g);
  const v=sound('v_cf2',{x:1.4,z:-3,mode:'poi',g:.9,wet:.17,ref:3},g);await sleep(v?.dur||0,g);await sleep(1,g);
 }else{
  await PB.need(['swoop','charge','grab','rattle','boot1']);room(12,.62,.1,4500,.018);
  for(const [n,x,z] of [['boot1',-2,-2],['swoop',-2,-2],['charge',2,-2],['grab',0,2],['rattle',1,-1.5]]){if(!valid(g))return;const s=sound(n,{x,z,mode:'poi',g:.8,ref:4,wet:.025},g);await sleep(Math.max(1.2,(s?.dur||0)+.25),g)}
 }
 if(valid(g)){stop();status.textContent='Finished. Choose another profile and replay the same sample.';}
 }catch(e){if(valid(g)){stop();status.textContent='Comparison could not play; please retry.';console.error(e)}}}
 addEventListener('pb-stop-title-media',()=>{if(active)stop();});
 buttons.forEach((b,i)=>b.addEventListener('click',()=>start(keys[i])));$('hrtf-stop').addEventListener('click',stop);
 new MutationObserver(()=>{if($('home').hidden&&active)stop()}).observe($('home'),{attributes:true,attributeFilter:['hidden']});
})();
