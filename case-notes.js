/* A current-campaign memory aid. Every field note is tied to an actually
   reached authored line or an explicitly acquired recording, not unlocks in
   a prior campaign. No story/route/choice changes; no automatic exposition.
   Replay uses a short-lived AudioContext isolated from the suspended game. */
'use strict';
PB.caseNotes=(()=>{
 const KEY='pbnight.caseNotes';
 const TOPICS={
  no_docs:'The stolen pumping-station papers',no_saved_cb:'Shaun’s information',no_left_cb:'The choice about Shaun',no_radio:'Finn’s earpiece',
  na_f01:'The freight docket',na_f11:'The rescued workers',na_f12:'The vent and the lost worker',na_f13:'The transfer stamp',na_f14:'Slater can read the stamp',
  da_f_chart2:'Pressure chart',n3a_f_relief:'Overflow relief',n3a_f_marks:'Old inspection call',na_f04:'Names in the pipes',
  na_r08:'The medicine and Lantern token',na_r09:'The back steps',na_r10:'Slater’s market',n3a_r_wire:'The maintenance wire',
  lw_reward:'Slater’s password and the spare pebble',lw_password:'The password',ml2:'The fountain password',lw_archiveStory:'The missing names',
  nm_post_transmission:'The service stair transmission',nm_memorial_saved:'The memorial',nm_memorial_left:'The memorial',
  n3m_works_key:'The works key',nm_arcade_radio:'The patrol message',nm_arcade_mid:'Boxes from the station',nm_arcade_docket:'The church receiving stamp',
  nm_arcade_won:'Slater’s lead',nm_arcade_lost:'Slater’s lead',nm_arcade_vault:'The Lantern House',
  na_l03:'Packet Five',na_l06:'The east arch countersign',na_l09:'The woman and the pass',na_l10:'The woman and the other queue',na_l11:'The person behind the papers',
  nm_church_cache_known:'The service stair cache',nm_church_cache_unknown:'The service stair cache',nm_church_chapel:'The bell-ringer’s confession',
  n3m_church_latch_success:'The lower landing',nb_r04:'Mara Venn',nb_r05:'Ivo Tern',nb_r06:'Edda Sorn',
  nb_r10:'The transfer address',nb_r12:'The original register',nu_c_radio:'Finn loses the signal',nu_c_names:'Names in stone',nu_c_husk_mum:'The husk and the water',
  nu_c_free_move:'The unlatched door',nu_c_lock:'The locked door',nb_w01:'The pipe mark',nb_w02:'The transfer address',nb_w07:'The street water remains',
  nb_w08:'The street water stops',nb_w09:'The treatment incident',nu_k_recognize:'The familiar tune',nb_c03:'The listening lesson',nb_c06:'The door they couldn’t open',
  nc_w_false_one:'The first incorrect report',nc_w_false_two:'The second incorrect report',nc_w_rubbing:'The independent rubbing',
  nc_w_keep:'The names retained',nc_w_destroy:'The names destroyed',n3c_ward_post:'The anonymous correction',
  nu_v_record:'The instructions at the safe',nu_v_record_reply:'The preserved original',t1:'Recorded subject one',t2:'Recorded subject two',
  nc_p_rescue:'The worker’s maintenance schedule',nc_p_pass:'The woman’s warning',n3c_pressure_open:'The maintenance walkway',
  n3c_pressure_exit:'The walkway exit',nc_b_delivery:'The depot relay return',n3c_tower_flag:'The wind flag',
  nf_lara_end:'Lara’s lesson',nf_cap_cost:'The price of the names',nf_cap_names:'The Captain and the files',nf_rec_tape:'The tape and the brother',
  n3f_hand_reply:'The hand',nf_hand_before:'The water',x1:'Recovered tape one',x2:'Recovered tape two',x3:'Recovered tape three',x4:'Recovered last tape'
 };
 const $=id=>document.getElementById(id);
 const validLine=id=>typeof id==='string'&&Array.isArray(PB.lines[id])&&Array.isArray(PB.index['v_'+id]);
 let mem=null,serial=0,ctx=null,src=null,gainNode=null,abort=null,playing=null;
 function read(){
   if(mem)return mem;
   try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');mem=Array.isArray(a)?a.filter(v=>v&&TOPICS[v.logical]&&validLine(v.line)&&typeof v.text==='string'&&Number.isInteger(v.scene)).slice(-80):[];}catch(e){mem=[];}
   return mem;
 }
 function write(a){mem=a;try{localStorage.setItem(KEY,JSON.stringify(a));}catch(e){}}
 function reset(){stop();write([]);}
 // Actual reached line; skip still means the line and caption have been
 // revealed to the player. Never record a choice merely because it exists.
 function record(logical,line,scene,practice=false){
   if(practice||!Number.isInteger(scene)||scene<0||!TOPICS[logical]||!validLine(line))return;
   const text=PB.lines[line][1],a=read();const v={logical,line,scene,text};
   if(!a.some(o=>o.logical===logical&&o.line===line&&o.text===text))write([...a,v].slice(-80));
 }
 // The native bundle handler can return exactly one clip. Some static web
 // hosts ignore Range and return the full pack; preserve that offline path.
 async function readLocalClip(entry,signal){
   const [pack,offset,size]=entry,end=offset+size-1;
   if(!Number.isSafeInteger(pack)||pack<0||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(size)||size<1||!Number.isSafeInteger(end))throw Error('Invalid sound index');
   const response=await fetch('audio/scene'+(pack+1)+'.flac',{signal,headers:{Range:'bytes='+offset+'-'+end}});
   if(!response.ok)throw Error('Local sound unavailable');
   const data=await response.arrayBuffer();
   if(response.status===206){
     const header=response.headers.get('Content-Range');
     if(header){
       const bounds=/^bytes (\d+)-(\d+)\/(?:\d+|\*)$/i.exec(header.trim());
       if(!bounds||Number(bounds[1])!==offset||Number(bounds[2])!==end)throw Error('Incorrect local sound range');
     }
     if(data.byteLength!==size)throw Error('Incomplete local sound');
     return data;
   }
   if(response.status!==200||data.byteLength<=end)throw Error('Incomplete sound pack');
   return data.slice(offset,end+1);
 }
 function bounded(p,ms,label){let timer;return Promise.race([p,new Promise((_,no)=>timer=setTimeout(()=>no(new Error(label+' timed out')),ms))]).finally(()=>clearTimeout(timer));}
 function paused(){return PB.state?.scene>=0&&$('game')?.classList.contains('paused')&&!document.hidden;}
 function chapter(scene){return PB.scenes?.[scene]?.name||'Earlier';}
 function status(t){const el=$('case-note-status');if(el)el.textContent=t;}
 function stop(clear=true){
   ++serial;abort?.abort();abort=null;const old=ctx;ctx=null;
   try{src?.stop();}catch(e){}try{src?.disconnect();}catch(e){}try{gainNode?.disconnect();}catch(e){}gainNode=null;src=null;playing=null;
   if(old&&old.state!=='closed')old.close().catch(()=>{});
   if(clear)status('');
 }
 async function preview(note){
   if(!paused()||!validLine(note.line)||PB.lines[note.line][1]!==note.text)return;
   stop(false);const g=++serial,controller=new AbortController();abort=controller;
   const current=()=>g===serial&&paused();
   try{
     // A second context can be started by this explicit user gesture while
     // the gameplay context remains suspended. No need()/cancel()/game time.
     const AC=window.AudioContext||window.webkitAudioContext;
     ctx=new AC();const local=ctx;
     const resume=bounded(local.resume(),3500,'Audio');resume.catch(()=>{});
     if(PB.ctx?.state!=='suspended')await bounded(PB.ctx?.suspend(),2000,'Game pause');
     await resume;
     if(!current()||PB.ctx?.state!=='suspended'){if(g===serial)stop();return;}
     status('Loading '+(TOPICS[note.logical]||'current instruction')+'…');
     const clip=await readLocalClip(PB.index['v_'+note.line],controller.signal);if(!current())return;let b;
     try{b=await bounded(local.decodeAudioData(clip.slice(0)),4500,'Sound decode');}catch(e){if(!current())return;b=await bounded(PBFLAC.decode(local,clip),6000,'Fallback decode');}
     if(!current()||PB.ctx?.state!=='suspended'){if(g===serial)stop();return;}
     const s=local.createBufferSource(),gain=local.createGain();s.buffer=b;gainNode=gain;
     let master=.8;try{const x=JSON.parse(localStorage.getItem('pbnight.master'));if(Number.isFinite(x))master=Math.max(0,Math.min(1,x));}catch(e){}
     // The stored user setting and same calibrated post-limiter trim; cap
     // playback below unity. No device-volume adjustment.
     gain.gain.value=master*Math.pow(10,-2.5/20);
     s.connect(gain);gain.connect(local.destination);src=s;playing=note.line;status('Playing: '+(TOPICS[note.logical]||'current instruction'));
     s.onended=()=>{gain.disconnect();if(g===serial){stop(false);status('Finished.');}};
     s.start();
   }catch(e){if(g===serial){stop(false);status('Could not replay this note. The text is still available.');}}
 }
 function setMaster(v){if(ctx&&gainNode&&Number.isFinite(v))gainNode.gain.setTargetAtTime(Math.max(0,Math.min(1,v))*Math.pow(10,-2.5/20),ctx.currentTime,.03);}
 function render(aid){
   const panel=$('case-panel'),list=$('case-note-list'),heading=$('case-summary'),hint=$('case-current');
   if(!panel||!list||!heading||!hint)return;
   const notes=read();heading.textContent='Case notes · '+notes.length;
   list.replaceChildren();hint.replaceChildren();
   if(validLine(aid)){
     const p=document.createElement('p');p.textContent=PB.lines[aid][1];hint.append(p);
     const b=document.createElement('button');b.type='button';b.textContent='Replay current instruction';b.onclick=()=>preview({line:aid,logical:'',text:PB.lines[aid][1]});hint.append(b);
   }
   if(!notes.length){const p=document.createElement('p');p.textContent='Important information will appear here as you discover it.';list.append(p);}
   else for(const v of [...notes].reverse()){
     const item=document.createElement('div');item.className='case-entry';
     const h=document.createElement('strong');h.textContent=chapter(v.scene)+' · '+TOPICS[v.logical];item.append(h);
     const p=document.createElement('p');p.textContent=v.text;item.append(p);
     if(PB.lines[v.line][1]===v.text){const b=document.createElement('button');b.type='button';b.textContent='Listen: '+TOPICS[v.logical];b.onclick=()=>preview(v);item.append(b);}
     list.append(item);
   }
   $('case-stop').onclick=()=>stop();
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 addEventListener('pagehide',()=>stop());
 return {record,reset,render,stop,preview,setMaster,state:()=>({count:read().length,playing,context:ctx?.state||'closed',notes:read().map(v=>({...v}))})};
})();
