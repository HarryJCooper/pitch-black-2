/* Optional headphone perception practice. This does not alter story progression,
   game difficulty or saved choices. Positions are assessed relative to in-game
   orientation, not physical head tracking. */
'use strict';
{
const $=id=>document.getElementById(id), panel=$('cal-panel'), launch=$('cal-practice'), status=$('cal-status'), controls=[...panel.querySelectorAll('button[data-action]')];
const voices=['n5o_cal_intro','cal_correct','cal_wrong','cal_end','cal_turn','cal_left','cal_right','cal_front','cal_back','n5o_cal_sweep'];
PB.calibrationNeeds=['lw_throw','ns4_chain_tension',...voices.map(k=>'v_'+k)];
const locations=[{x:-2,z:0},{x:2,z:0},{x:0,z:-2},{x:0,z:2}];
const label=['left','right','front','back'];
let active=false,busy=false,session=0,sequence=[],trial=0,score=0,sounds=new Set();
const valid=g=>active&&g===session&&PB.state.scene<0;
function enable(on){busy=!on;for(const b of controls)b.disabled=!on;}
function stopOwn(){for(const s of sounds)s.stop(.06);sounds.clear();}
function close(reset=true){const was=active;active=false;session++;stopOwn();panel.hidden=true;if(was){launch.disabled=false;$('audio-check').disabled=false;}if(was&&reset&&PB.state.scene<0){PB.cancel();PB.me.x=PB.me.z=PB.me.h=0;launch.focus();}}
async function emit(name,options,g){if(!valid(g))return;const s=PB.play(name,options);sounds.add(s);await PB.wait(s.dur+.15);sounds.delete(s);}
const speak=(key,g)=>emit('v_'+key,{mode:'self',g:.95,wet:0},g);
async function replay(g){if(!valid(g))return;const q=sequence[trial];status.textContent='Sound '+(trial+1)+' of 4. Which direction?';await emit('lw_throw',{...q,g:1,ref:3,mode:'poi',wet:.03,invariant:true},g);}
function correct(){const q=sequence[trial],a=PB.rel(q.x,q.z).a;if(Math.abs(a)<Math.PI/4)return 2;if(Math.abs(a)>Math.PI*3/4)return 3;return a<0?0:1;}
async function act(action){if(!active||busy||PB.state.scene>=0)return;const g=session;enable(false);
  try{
    if(action==='repeat'){await replay(g);}
    else if(action==='turn'){PB.me.h+=Math.PI/2;await speak('cal_turn',g);await replay(g);}
    else if(action==='sweep'){
      await speak('n5o_cal_sweep',g);if(!valid(g))return;
      const q=sequence[trial],h=PB.me.h,t0=PB.now(),sound=PB.play('ns4_chain_tension',{...q,loop:true,g:.65,ref:3,mode:'poi',wet:.03,invariant:true});
      sounds.add(sound);status.textContent='Listen while you turn a little. The sound stays in the room.';
      const f=()=>{if(valid(g))PB.me.h=h+Math.PI/6*PB.clamp((PB.now()-t0)/1.10,0,1);};PB.ticks.add(f);
      try{await PB.wait(1.34);}finally{PB.ticks.delete(f);sound.stop(.10);sounds.delete(sound);}
      if(valid(g)){PB.me.h=h+Math.PI/6;status.textContent='Which direction is the sound now?';await replay(g);}
    }
    else{const expected=correct(),ok=+action===expected;score+=ok?1:0;status.textContent=ok?'Correct.':'It was '+label[expected]+'.';
      await speak(ok?'cal_correct':'cal_wrong',g);if(!ok){await speak('cal_'+label[expected],g);await replay(g);}
      if(!valid(g))return;trial++;
      if(trial===sequence.length){status.textContent=score+' of 4 locations on the first attempt. This is practice, not a requirement to play.';await speak('cal_end',g);if(valid(g)){active=false;stopOwn();enable(false);launch.disabled=false;$('audio-check').disabled=false;PB.me.h=0;$('cal-exit').focus();}return;}
      PB.me.h=0;await replay(g);
    }
  }catch(e){if(!(e instanceof PB.Stop)&&valid(g)){status.textContent='Spatial practice could not load. Try again.';close();}}
  finally{if(valid(g))enable(true);}
}
launch.onclick=async()=>{if(active||PB.state.scene>=0||$('audio-check').disabled||!PB.beginTitleMedia())return;active=true;const g=++session;sequence=[...locations].map(v=>({...v}));for(let i=sequence.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[sequence[i],sequence[j]]=[sequence[j],sequence[i]];}trial=score=0;launch.disabled=true;$('audio-check').disabled=true;panel.hidden=false;status.textContent='Loading spatial practice…';enable(false);$('cal-exit').focus();
 try{await PB.start();if(!valid(g))return;PB.cancel();PB.me.x=PB.me.z=PB.me.h=0;PB.setRoom(.5,.06,4000,.018);await PB.need(PB.calibrationNeeds);await speak('n5o_cal_intro',g);await replay(g);if(valid(g)){enable(true);controls[0].focus();}}
 catch(e){if(valid(g)){status.textContent='Spatial practice could not load. Try again.';close();}}
};
addEventListener('pb-stop-title-media',()=>{if(!panel.hidden||active)close(false);});
for(const b of controls)b.onclick=()=>act(b.dataset.action);
$('cal-exit').onclick=()=>close();
addEventListener('keydown',e=>{if(!active||PB.state.scene>=0||e.repeat)return;if(e.key==='Escape'){e.preventDefault();close();return;}const a={'1':'0','2':'1','3':'2','4':'3',r:'repeat',t:'turn',y:'sweep'}[e.key.toLowerCase()];if(a!==undefined){e.preventDefault();act(a);}});
new MutationObserver(()=>{if($('home').hidden&&!panel.hidden)close(false);}).observe($('home'),{attributes:true,attributeFilter:['hidden']});
}
