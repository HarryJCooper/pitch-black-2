'use strict';
PB.epicParts ||= [];
PB.epicParts.push(api=>{
 const {PB,S,store,mode,held,take,registerMode,clearInput,say,bark,play,fx,me_,put,tick,wait,until,rel,acousticMap,navigateMap,routeCue,choose,clamp,V,arena,FIGHTFX}=api;
 const line=n=>'epd'+String(n).padStart(2,'0');
 const talk=(n,o,opts)=>say(line(n),o,opts);
 const dc=(id,o)=>say(id,o,{skip:false}),p3=(id,o)=>say('n3c_ward_'+id,o,{skip:false}),nc=(id,o)=>say('nc_w_'+id,o,{skip:false}),journal=(id,title,line)=>{const j=store.get('discoveries',[]);if(!j.some(x=>x.id===id))store.set('discoveries',[...j,{id,title,line}]);};
 const effects=['ns3_correction_stamp','ep_clockwork','ep_archive_paper','ep_waterpump','ep_platform_creak','ep_comms_static','ep_hatch','ep_alarm_distant','ep_valve_clunk','ep_water_rise','ep_shutter','ep_bell_air','lw_vault','lw_crypt','step0','step1','step2','step3','step4','bump','zin','zout','ok','good','no','boot0','boot1','boot2','boot3','boot4','tapehiss','tapeon','cloth','crunch'];
 registerMode('epD-record',[['L','First account'],['M','Replay evidence'],['R','Second account']],{space:'M',ArrowUp:'M',ArrowLeft:'L',ArrowRight:'R'});
 const SFX=[
  {x:-10,z:-12,sound:'ep_clockwork',room:[.31,.09,5200,.012],name:'Admitting room',rate:1.1},
  {x:11,z:-23,sound:'ep_archive_paper',room:[1.1,.42,2300,.025],name:'Paper archive',rate:.91},
  {x:-13,z:-35,sound:'ep_waterpump',room:[2.45,.58,1700,.039],name:'Service room',rate:.8},
  {x:12,z:-47,sound:'ep_platform_creak',room:[3.0,.65,3000,.055],name:'Examination hall',rate:1.04},
  {x:0,z:-64,sound:'ep_comms_static',room:[.8,.32,2400,.024],name:'Records station',rate:.9}
 ];
 const order=[
  {question:8,statement:7,first:'ep_hatch',second:'ep_alarm_distant',events:['ep_alarm_distant','ep_archive_paper','ep_hatch'],left:'Gate, then alarm',right:'Alarm, then gate'},
  {question:12,statement:11,first:'ep_valve_clunk',second:'ep_water_rise',events:['ep_water_rise','ep_clockwork','ep_valve_clunk'],left:'Valve, then water',right:'Water, then valve'},
  {question:17,statement:16,first:'boot2',second:'ep_alarm_distant',events:['boot2','boot4','ep_hatch','ep_alarm_distant'],left:'Footsteps, then alarm',right:'Alarm, then footsteps'},
  {question:22,statement:21,first:'ep_valve_clunk',second:'ep_hatch',events:['ep_archive_paper','ep_valve_clunk','ep_hatch'],left:'Valve, then gate',right:'Gate, then valve'},
  {question:27,statement:26,first:'ep_cross_signal',second:'ep_hatch',events:['ep_hatch','ep_clockwork','ep_cross_signal'],left:'Signal, then door',right:'Door, then signal'}
 ];
 // An actual acoustic room traversable in either direction between stations;
 // the pawing of archive paper, clock and motor are truthful world sources.
 async function go(){
  put(0,0);PB.setRoom(.28,.055,5200,.009);
  const map=acousticMap([
   [-5,5,-5,5],[-13,-3,-4,1],[-14,-7,-15,-2],[-11,3,-16,-11],[-2,5,-23,-13],[2,15,-26,-19],
   [8,15,-38,-23],[-17,10,-39,-34],[-17,-8,-45,-32],[-10,5,-48,-40],[2,15,-50,-44],[9,16,-60,-47],[-4,13,-67,-57],[-5,5,-70,-60],
   [-7,0,-23,-16],[0,9,-36,-23],[-3,7,-47,-36],
   [-22,-11,-11,-7],[-25,-18,-15,-5],[13,22,-28,-24],[19,26,-32,-22],
   [10,22,-66,-62],[19,27,-70,-58]
  ],[{name:'Unlisted recording booth',test:(x,z)=>x<-18&&z>-15,room:[.48,.16,3000,.014],rate:.83,stepWet:.18},{name:'Maintenance correction office',test:(x,z)=>x>19&&z<-58,room:[.42,.12,3300,.012],rate:.89,stepWet:.13},{name:'Maintenance bypass',test:(x,z)=>x>19&&z<-22,room:[.8,.34,2200,.02],rate:.91,stepWet:.3},...SFX.map(p=>({name:p.name,test:(x,z)=>Math.hypot(x-p.x,z-p.z)<8,room:p.room,stepWet:.4,rate:p.rate})).concat([{name:'Padded passage',test:()=>true,room:[.28,.07,4600,.012],rate:.86,stepWet:.08}])]);
  PB.map=map;S.surveyLandmarks=[];S.world={part:'d',chapter:'Examination Ward',phase:'arrival',stage:0,solved:0,errors:0,near:null,discoveries:[],optionalExams:[],corrections:[],evidencePlate:{x:24,z:-64,ready:false,posted:false}};store.set('epic.wardCorrectionRelay',false);store.set('epic.wardWitness',false);store.set('epic.wardBypass',false);store.set('epic.wardTrace',false);store.set('epic.wardOptional2',false);store.set('epic.wardOptional4',false);
  const ambience=play('lw_vault',{mode:'bed',loop:true,g:.06}),low=play('ep_clockwork',{x:-10,z:-12,loop:true,g:.12,ref:4,wet:.07});
  const sides=[
   {id:'ward-witness',title:'An unofficial register',x:-22,z:-10,mouth:{x:-13,z:-9},n:'tapehiss',line:'dc_ward_testimony',flag:'epic.wardWitness'},
   {id:'ward-bypass',title:'The maintenance bypass',x:23,z:-28,mouth:{x:15,z:-26},n:'ep_hatch',line:'dc_ward_service',flag:'epic.wardBypass'},
   {id:'ward-exam-two',title:'Unscheduled examination: water',...SFX[1],mouth:{x:5,z:-21},n:SFX[1].sound,exam:1,flag:'epic.wardOptional2'},
   {id:'ward-exam-four',title:'Unscheduled examination: machinery',...SFX[3],mouth:{x:5,z:-46},n:SFX[3].sound,exam:3,flag:'epic.wardOptional4'},
   {id:'ward-correction',title:'Maintenance corrections',x:24,z:-64,mouth:{x:13,z:-64},n:'ep_valve_clunk',line:'n3c_ward_post',flag:'epic.wardCorrectionRelay',plate:true}
  ].map(v=>({...v,done:false,src:play(v.n,{x:v.x,z:v.z,mode:'poi',loop:true,g:v.n==='tapehiss'?.52:.7,ref:4,wet:.18,secret:false}),leak:play(v.n,{...v.mouth,mode:'poi',loop:true,g:.15,ref:3,wet:.15})}));
  const surveyNames={'ward-witness':'Faint recording','ward-bypass':'Service latch','ward-exam-two':'Paper station','ward-exam-four':'Overhead creaking','ward-correction':'Small valve office'};const sideSurvey=sides.map(v=>({id:v.id,title:surveyNames[v.id],x:v.x,z:v.z,found:false}));
  const survey=goal=>{S.surveyLandmarks=[{id:'ward-main-'+S.world.stage,title:'Current examination',x:goal.x,z:goal.z,found:false},...sideSurvey];};
  S.world.discoveryClues=sides.filter(v=>v.exam===undefined&&!v.plate).map(v=>({id:v.id,x:v.x,z:v.z}));S.world.optionalClues=sides.filter(v=>v.exam!==undefined).map(v=>({id:v.id,x:v.x,z:v.z}));
  let nextLeak=0;const sideLeaks=tick((dt,t)=>{const freeWalk=S.mode==='walk'&&S.world.phase==='walk';if(freeWalk&&t<nextLeak)return;nextLeak=t+.12;for(const v of sides)if(!v.done){
    v.src.g=freeWalk?(v.plate?.46:v.n==='tapehiss'?.52:.70):0;
    v.leak.g=freeWalk&&!map.sight(PB.me,v)?(v.plate?.22:.32):0;
  }});
  
  async function discover(v){
    // The plate will only accept the two contradictions the player has
    // independently verified; merely finding the office changes no evidence.
    if(v.plate){
      mode('none');PB.zoomOn=false;S.world.phase='correction-plate';S.world.near=null;S.world.discovery=v.id;
      const tail=Math.max(0,(PB.focusEnd||0)-PB.now());if(tail>.10)await wait(tail);
      if(!S.world.evidencePlate.ready){
        await p3('unready',{fix:true,x:.16,z:-.6,g:1.06,wet:.025});S.world.discovery=null;return;
      }
      S.aid='n3c_ward_relay';await p3('relay',{fix:true,x:.16,z:-.6,g:1.08,wet:.025});
      S.choiceKind='ward-correction';const decision=await choose('Post anonymous timing corrections','Leave the plate untouched');S.choiceKind=null;
      if(decision!=='L'){S.world.discovery=null;return;}
      mode('none');me_('cloth',.24);fx('ep_archive_paper',{fix:true,x:-.32,z:-.4,g:.58,wet:.04});await wait(.26);
      fx('ns3_correction_stamp',{fix:true,x:.22,z:-.7,g:.96,wet:.035});me_('good',.28);
      store.set(v.flag,true);S.world.evidencePlate.posted=true;
      await p3('post');v.done=true;const found=sideSurvey.find(s=>s.id===v.id);if(found){found.found=true;found.title=v.title;}
      v.src.stop(.2);v.leak.stop(.2);journal(v.id,v.title,v.line);S.world.discoveries.push(v.id);S.world.discovery=null;return;
    }
    v.done=true;const found=sideSurvey.find(s=>s.id===v.id);if(found)found.found=true;v.src.stop(.2);v.leak.stop(.2);S.world.near=null;S.world.phase='discovery';S.world.discovery=v.id;mode('none');PB.zoomOn=false;
    const hintTail=Math.max(0,(PB.focusEnd||0)-PB.now());if(hintTail>.10)await wait(hintTail);
    if(v.exam!==undefined){
      S.world.stage=v.exam;await record(order[v.exam],v.exam);
      if(v.exam===1){await talk(13,{fix:true,x:.2,z:.9,g:1.1,wet:.07});await talk(14);}
      if(v.exam===3){await talk(24);}
      store.set(v.flag,true);S.world.optionalExams.push(v.exam+1);
      // The optional record is retained as a real discovery with the
      // player's interpretation, not merely an unconsulted boolean.
      const reflection=line(v.exam===1?14:24);journal(v.id,v.title,reflection);S.world.discoveries.push(v.id);
      S.world.discovery=null;return;
    }
    if(v.id==='ward-witness'){
      me_('tapeon',.45);const hiss=play('tapehiss',{fix:true,x:-.28,z:-.7,g:.22,ref:3,wet:.03,mode:'poi',loop:true,priority:'critical'});try{await dc(v.line,{fix:true,x:-.28,z:-.7,g:1.2,wet:.06});}finally{hiss.stop(.25);}await dc('dc_ward_testimony_pro');
    }else{fx('ep_valve_clunk',{fix:true,x:.6,z:-.7,g:.8});await dc(v.line);}
    store.set(v.flag,true);journal(v.id,v.title,v.line);S.world.discoveries.push(v.id);S.world.discovery=null;
  }
  const stopMove=navigateMap(map,{speed:3.35,free:()=>S.mode==='walk',onZone:z=>{S.area=z.name;PB.setRoom(...z.room);}});
  // Enter the room before explaining its whole history. Let the first
  // actual examination disclose the institution's voice and memory.
  await nc('entry');await talk(2);
  async function hearStation(q,i){
    S.world.stage=i;S.world.phase='walk';S.world.destination=q.name;S.goal={x:q.x,z:q.z};S.aid=line([6,10,15,20,25][i]);
    if(i===0)await nc('guidance');survey(q);mode('walk');
    // Later instructions are delivered on the move, rather than stopping at every door.
    if(i!==0)bark(S.aid);
    const sound=play(q.sound,{x:q.x,z:q.z,loop:true,mode:'poi',g:q.sound==='ep_waterpump'?.85:1.4,ref:5,wet:.2});
    const end=routeCue(map,q,sound,{name:q.sound});
    let lastProgress=PB.now(),best=Infinity,nearPrompted=null,nearVoice=null;
    let destination=false;
    while(!destination){
      const answer=await until(()=>{
        if(S.mode!=='walk')return false;
        const p=rel(q.x,q.z),nav=S.nav,waypoint=nav?rel(nav.x,nav.z).d:p.d;
        const side=sides.find(v=>!v.done&&rel(v.x,v.z).d<2.6&&map.sight(PB.me,v));
        S.world.near=side?.id||null;
        const admit=take('I'); // consume once even when no interactable is nearby
        if(side&&admit)return {side};
        if(side&&nearPrompted!==side.id&&(PB.focusEnd||0)<=PB.now()&&PB.focus<.18){nearPrompted=side.id;nearVoice=bark('da_near');}
        if(!side)nearPrompted=null;
        // Holding Listen interrogates the current station from the right
        // side of its actual wall. Optional records always require Interact.
        const atMain=p.d<2.5&&map.sight(PB.me,q);
        if(atMain){S.goal={x:q.x,z:q.z,listen:true};if(held.Z&&Math.abs(p.a)<.60)return {destination:true};}
        else if(S.goal?.listen)S.goal={x:q.x,z:q.z};
        if(admit&&!side){if(atMain)bark(S.aid);else me_('no',.13);}
        if(waypoint<best-.7||nav&&waypoint>best+5){best=waypoint;lastProgress=PB.now();}
        if(!side&&PB.now()-lastProgress>22&&!PB.zoomOn&&PB.focus<.25){lastProgress=PB.now();bark(S.aid);}
        return false;});
      if(answer.side){if(nearVoice&&!nearVoice.dead)nearVoice.stop(.06);sound.g=.15;await discover(answer.side);sound.g=q.sound==='ep_waterpump'?.85:1.4;S.world.phase='walk';S.world.stage=i;S.world.destination=q.name;S.goal={x:q.x,z:q.z};S.aid=line([6,10,15,20,25][i]);survey(q);lastProgress=PB.now();best=Infinity;nearPrompted=answer.side.done?null:answer.side.id;mode('walk');}
      else destination=true;
    }
    end();S.world.near=null;S.surveyLandmarks=[];
    S.world.phase='listen';S.goal={...S.goal,listen:true};S.nav=null;let listened=0;
    const off=tick(dt=>{if(held.Z&&Math.abs(rel(q.x,q.z).a)<.55)listened+=dt;else listened=Math.max(0,listened-dt*.4);S.world.focused=listened;});
    try{await until(()=>listened>(i===0?1.2:.85));}finally{off();sound.stop(.16);}
    me_('good',.3);mode('none');PB.zoomOn=false;S.goal=null;const tail=Math.max(0,(PB.focusEnd||0)-PB.now());if(tail>.10)await wait(tail);await wait(.18);
  }
  async function record(q,i){
    await talk(q.statement,{fix:true,x:.35,z:-.62,g:1.12,wet:.025});
    S.world.phase='evidence';S.world.stage=i;S.world.record={first:q.first,second:q.second,played:[]};
    const expected=q.events.indexOf(q.first)<q.events.indexOf(q.second)?'L':'R';
    let replay=false;
    const perform=async()=>{mode('none');S.world.phase='play-record';S.world.record.played=[];ambience.fade(0,.13);low.fade(0,.13);me_('tapeon',.27);await wait(.22);
      for(let j=0;j<q.events.length;j++){const n=q.events[j],x=j%2?-1.4:1.4,z=-.8-j*.24;soundsStop();
        // Recognisable middle of the actual water surge, not the quiet lead-in.
        const s=play(n,{invariant:true,fix:true,x,z,offset:n==='ep_water_rise'?1.7:0,g:n==='ep_alarm_distant'||n==='ep_water_rise'?1.2:1.0,mode:'poi',ref:3,wet:.045});
        S.world.record.played.push(n);await wait(Math.min(j===0&&i===0?2.2:1.75,s.dur));s.stop(.04);await wait(j===q.events.length-1?.12:[.17,.26,.14,.32][i%4]);
      }await wait(.24);
    };
    function soundsStop(){for(const s of PB.srcs)if(/^ep_/.test(s.n)&&s.fix&&!s.loop&&s.g)s.stop(.08);}
    await perform();await talk(q.question,null,{skip:false});
    while(true){mode('epD-record',[q.left,'Replay evidence',q.right]);S.world.phase='answer';S.aid=line(q.question);S.replayAction=()=>{replay=true;clearInput();};
      const r=await until(()=>replay?'repeat':take('LMR'));S.replayAction=null;
      if(r==='repeat'||r.k==='M'){replay=false;await perform();continue;}
      if(r.k===expected){S.world.solved++;ambience.fade(.18,.9);low.fade(.14,.9); // the room comes back; the recording is over
        if((i===0||i===2)&&!S.world.corrections.includes(i)){
          S.world.corrections.push(i);S.world.evidencePlate.ready=S.world.corrections.length===2;
          if(S.world.evidencePlate.ready){const plate=sides.find(v=>v.plate);S.world.discoveryClues.push({id:plate.id,x:plate.x,z:plate.z});}
        }
        me_('good',.34);fx('ep_valve_clunk',{fix:true,x:.45,z:-.5,g:.45,wet:.05});mode('none');await wait(.95);if(i===0)await nc('stamp',{fix:true,x:.35,z:-.65,g:1.08,wet:.025});else await wait(.12);break;}
      S.world.errors++;me_('no',.32);mode('none');await talk(38);await perform();
    }
  }
  // Three essential examinations: teach, expose, identify. The other
  // two old exams remain available by physically visiting their sound sources,
  // but no longer force the same answer loop five times.
  for(const i of [0,2,4]){
    ambience.fade([.08,.06,.14,.05,.015][i],.65);low.fade(i===0?.14:i===2?.075:.025,.5);
    await hearStation(SFX[i],i);
    if(i===0){await talk(3,{fix:true,x:-.55,z:.38,g:1.05,ref:4,wet:.035});await nc('intake',{fix:true,x:.15,z:-.7,g:1.15,wet:.025});if(store.get('epic.chapelPrivate',false))await nc('private');}
    await record(order[i],i);
    if(i===0){await nc('false_one');await wait(.6);await talk(5);}
    if(i===2){await nc('false_two');await talk(19);}
  }
  await talk(23,{fix:true,x:-.25,z:.55,g:1.05,wet:.025});
  stopMove();S.surveyLandmarks=[];sideLeaks();sides.forEach(v=>{v.src.stop(.15);v.leak.stop(.15);});PB.map=null;S.goal=S.nav=null;S.world.phase='names';await talk(28);fx('ep_archive_paper',{fix:true,x:.2,z:-.55,g:.55,wet:.03});await wait(1.0);await talk(29,{fix:true,x:.15,z:-.6,g:1.18,wet:.025});await wait(1.1);await talk(30);
  if(store.get('epic.wardWitness',false))await dc('dc_ward_names');if(store.get('epic.registerRubbing',false))await nc('rubbing');
  await talk(31,null,{skip:false});
  S.choiceKind='ward-record';const c=await choose('Keep the names','Destroy the record');S.choiceKind=null;const keep=c==='L';
  store.set('epic.wardRecord',keep?'keep':'destroy');store.set('epic.wardTrace',keep);store.set('epic.wardDone',true);S.world.choice=keep?'keep':'destroy';
  if(keep){
    fx('ep_archive_paper',{fix:true,x:-.45,z:-.35,g:.62,wet:.03});me_('cloth',.33);await nc('keep');
    // Removing a live register is recorded by the institutional mechanism.
    fx('ep_alarm_distant',{fix:true,x:1.4,z:-4,g:.58,wet:.23});await nc('trace');
  }else{
    fx('ep_archive_paper',{fix:true,x:.3,z:-.42,g:.85,wet:.02});me_('crunch',.34);await wait(.3);await nc('destroy');await nc('norecord');
  }
  await talk(39);await talk(40,null,{skip:false});S.choiceKind='ward-exit';const exit=await choose('Slip through the hatch','Confront the warden');S.choiceKind=null;
 let fought=false;
 if(exit==='R'){
   S.world.phase='fight';S.aid=line(41);await talk(41);await talk(44,{x:0,z:-3,g:1.25,ref:5,wet:.1});mode('arena');const a=arena({phase:0,hp:6,foe:4,assist:1});
   await until(()=>a.finished);a.stop();mode('none');S.aid=null;
   if(a.state==='won'){store.set('epic.wardExit','fight');await talk(45);fought=true;}else{S.falls++;await talk(46);}
 }else await talk(42);
 if(!fought){
   S.world.phase='slip';put(0,0);PB.setRoom(.7,.36,2400,.022);const bypass=store.get('epic.wardBypass',false),hatch=bypass?{x:7,z:-10}:{x:9,z:-18};
   const escape=acousticMap(bypass?[[-4,4,-6,4],[1,10,-7,-3],[5,10,-12,-5]]:[[-4,4,-6,4],[1,10,-7,-3],[7,12,-19,-5]],[{name:'Maintenance passage',test:()=>true,room:[.7,.36,2400,.022],rate:.88,stepWet:.4}]);
   PB.map=escape;const off=navigateMap(escape,{speed:3.35,free:()=>S.mode==='walk'});const h=play('ep_hatch',{...hatch,loop:true,mode:'poi',g:1.05,ref:5,wet:.3});await talk(43);S.aid=line(43);S.goal=hatch;mode('walk');const end=routeCue(escape,hatch,h,{name:'ep_hatch'});await until(()=>rel(hatch.x,hatch.z).d<2.2);end();off();h.stop(.15);mode('none');PB.map=null;S.goal=S.nav=S.aid=null;store.set('epic.wardExit',exit==='R'?'flee':'stealth');fx('ep_hatch',{fix:true,x:0,z:-1,g:.7});
 }
 S.aid=null;await talk(34);S.world.phase='complete';ambience.stop(.15);low.stop(.15);await wait(.4);
 }
 const need=()=>[...effects,...FIGHTFX,'ep_cross_signal',...V(/^dc_ward_/,/^nc_w_/ ,/^n3c_ward_/,'da_near',...[2,3,5,6,7,8,10,11,12,13,14,15,16,17,19,20,21,22,23,24,25,26,27,28,29,30,31,34,38,39,40,41,42,43,44,45,46].map(line))];
 return {chapters:[{id:'epD-ward',after:6,name:'The Examination Ward',need,go}],wardCoda:async()=>{const q=store.get('epic.wardRecord',null);if(q)await talk(q==='keep'?35:36);},wardCodaNeed:()=>V(line(35),line(36))};
});
