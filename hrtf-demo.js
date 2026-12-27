/* Controlled profile comparisons: identical supplied original Foley, voices, timing, room seed.
 * No story save, music, or game changes. */
'use strict';
(()=>{const $=id=>document.getElementById(id), keys=['directions','depth','combat','feet'];const status=$('hrtf-demo-status'),buttons=keys.map(k=>$('hrtf-'+k));let session=0,active=false,sounds=new Set();
const path=[
    ['grit','Loose grit',.32,.06], ['stone','Stone passage',.83,.24],
    ['wood','Floorboards',.5,.12], ['soft','Carpet',.29,.048],
    ['metal','Metal walkway',1.22,.24], ['wet','Shallow water',1.43,.31]
  ];
const patrol=['boot0','boot1','boot2','boot3','boot4'];
// Keep title demonstrations out of the large unused legacy packs.
PB.demoNeeds={
 feet:[...path.flatMap(([surface])=>[0,1,2,3].map(i=>'st_'+surface+i)), 'st_stone_turn1',...patrol],
 directions:['lw_throw','step0'],depth:['lw_drip','step0','v_cf2'],
 combat:['swoop','charge','grab','rattle','boot1']
};
const valid=g=>active&&g===session&&PB.state.scene<0;
function disable(on){for(const b of buttons)b.disabled=on;$('hrtf-stop').disabled=!on;$('hrtf-profile').disabled=on;$('audio-check').disabled=on;$('cal-practice').disabled=on;}
function stop(){const was=active;active=false;session++;for(const s of sounds)s.stop(.05);sounds.clear();if(was){if(PB.state.scene<0)PB.me.x=PB.me.z=PB.me.h=0;disable(false);status.textContent='Comparison stopped.';}}
function sound(n,o,g){if(!valid(g))return null;const s=PB.play(n,{invariant:true,...o});sounds.add(s);return s;}
async function sleep(t,g){if(valid(g))await PB.wait(t);}
function room(seed,seconds,wet,dark,size){const prev=Math.random;let x=seed>>>0;Math.random=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296};try{PB.setRoom(seconds,wet,dark,size)}finally{Math.random=prev}}
async function start(kind){if(active||PB.state.scene>=0||$('cal-practice').disabled||$('hrtf-profile').disabled||!PB.beginTitleMedia())return;active=true;const g=++session;disable(true);status.textContent='Playing '+(kind==='feet'?'footsteps':kind)+' using '+PBHRTF.info[PBHRTF.selected]+'.';try{
 await PB.start();if(!valid(g))return;PB.cancel();PB.me.x=PB.me.z=PB.me.h=0;
 if(kind==='feet')status.textContent='Loading footsteps…';
 await PB.need(PB.demoNeeds[kind]);if(!valid(g))return;
 if(kind==='feet'){
  for(const [surface,label,seconds,wet] of path){
    if(!valid(g))return;
    room(43,seconds,wet,3700,.022);
    status.textContent='Your steps · '+label;
    for(let i=0;i<4;i++){
      if(!valid(g))return;
      sounds.add(PB.footsteps.perform(i%2?1:-1,{surface,sample:i,wet}));
      await sleep([.491,.453,.483,.526][i],g);
    }
    if(surface==='stone'&&valid(g)){
      sounds.add(PB.footsteps.perform(-1,{surface,sample:1,turn:true,wet}));
      await sleep(.44,g);
    }
    await sleep(.24,g);
  }
  if(!valid(g))return;
  room(37,.83,.24,3700,.022);
  status.textContent='Patrol passing from left to right';
  for(let i=0;i<5;i++){
    if(!valid(g))return;
    sound(patrol[i],{x:i*1.45-2.9,z:-1.9,y:-1.25,g:.92,ref:3,wet:.28,mode:'poi'},g);
    await sleep(.57,g);
  }
  await sleep(.4,g);
 }else if(kind==='directions'){
  room(18,.55,.04,5000,.015);
  for(const [x,z,h] of [[0,-2,0],[0,2,0],[0,-2,.42],[0,2,.42],[-2,0,0],[2,0,0]]){if(!valid(g))return;PB.me.h=h;sound('lw_throw',{x,z,mode:'poi',g:.7,wet:.02,ref:3},g);await sleep(1.2,g)}
 }else if(kind==='depth'){
  room(37,2.1,.24,3000,.035);
  sound('lw_drip',{x:-4,z:-10,mode:'world',g:.6,wet:.55,ref:4,loop:true,sync:true},g);
  sound('step0',{x:2,z:-9,mode:'poi',g:.7,wet:.45,ref:3},g);await sleep(.9,g);sound('step0',{x:1,z:-2,mode:'poi',g:.7,wet:.45,ref:3},g);await sleep(.9,g);
  const v=sound('v_cf2',{x:1.4,z:-3,mode:'poi',g:.9,wet:.17,ref:3},g);await sleep(v?.dur||0,g);await sleep(1,g);
 }else{
  room(12,.62,.1,4500,.018);
  for(const [n,label,x,z] of [
    ['boot1','Boots · locate the opponent',-2,-2],
    ['swoop','Air · hold Guard',-2,-2],
    ['charge','Crackle · move away',2,-2],
    ['grab','Chain · move away',0,2],
    ['rattle','Loose armour · close in and strike',1,-1.5]
  ]){
    if(!valid(g))return;
    status.textContent=label;
    const s=sound(n,{x,z,mode:'poi',g:n==='boot1'?.92:1.32,ref:4,wet:.045},g);
    await sleep(Math.max(1.36,(s?.dur||0)+.38),g);
  }
 }
 if(valid(g)){stop();status.textContent='Finished. Choose another profile and replay the same sample.';}
 }catch(e){if(valid(g)){stop();status.textContent='Comparison could not play; please retry.';console.error(e)}}}
 addEventListener('pb-stop-title-media',()=>{if(active)stop();});
 buttons.forEach((b,i)=>b.addEventListener('click',()=>start(keys[i])));$('hrtf-stop').addEventListener('click',stop);
 new MutationObserver(()=>{if($('home').hidden&&active)stop()}).observe($('home'),{attributes:true,attributeFilter:['hidden']});
})();
