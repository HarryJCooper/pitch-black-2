'use strict';
PB.epicParts ||= [];
PB.epicParts.push(api=>{
 const {into,prep,stand,around,PB,walkTo,quietCrossing,S,store,proximityHint,mode,held,take,registerMode,clearInput,releaseLatch,say,bark,caption,play,fx,me_,strides,put,tick,wait,until,rel,acousticMap,navigateMap,routeCue,choose,chosen,V,arena,FIGHTFX}=api;
 const line=n=>'epd'+String(n).padStart(2,'0');
 const {listenHere}=api;
 // A child in an adult chair, her bag where his feet couldn't reach
 // the floor. Let the same cuff pass his knee in either memory.
 const knee={fix:true,x:-.23,y:-.67,z:-.33,mode:'poi',ref:2.2,wet:.032};
 const talk=(n,o,opts)=>say(line(n),o,opts);
 const dc=(id,o)=>say(id,o),p3=(id,o)=>say('n3c_ward_'+id,o),nc=(id,o)=>say('nc_w_'+id,o),journal=(id,title,line)=>{const j=store.get('discoveries',[]);if(!j.some(x=>x.id===id))store.set('discoveries',[...j,{id,title,line}]);};
 const effects=['st_stone_turn0','paper_fare0','ward_clock','ward_rewind','ward_tab','ward_gate','ward_destroy','ward_keep','ns3_correction_stamp','doorc','ep_clockwork','ep_archive_paper','ep_waterpump','ep_platform_creak','ep_comms_static','ep_hatch','ep_alarm_distant','ep_valve_clunk','ep_water_rise','ep_shutter','ep_bell_air','lw_vault','bump','zin','zout','ok','good','no','boot0','boot1','boot2','boot3','boot4','tapehiss','tapeon','cloth'];
 registerMode('epD-record',[
   ['L','Footsteps, then alarm'],['M','Replay evidence'],['R','Alarm, then footsteps'],
   ['Q','Hear footsteps'],['E','Hear alarm']
 ],{space:'M',ArrowUp:'M',ArrowLeft:'L',ArrowRight:'R',q:'Q',e:'E'});
 const SFX=[
  {x:-10,z:-12,sound:'ward_clock',room:[.31,.09,5200,.012],name:'Admitting room',rate:1.1},
  {x:11,z:-23,sound:'ep_archive_paper',room:[1.1,.42,2300,.025],name:'Paper archive',rate:.91},
  {x:-13,z:-35,sound:'ep_waterpump',room:[2.45,.58,1700,.039],name:'Service room',rate:.8},
  {x:12,z:-47,sound:'ep_platform_creak',room:[3.0,.65,3000,.055],name:'Examination hall',rate:1.04},
  {x:0,z:-64,sound:'ep_comms_static',room:[.8,.32,2400,.024],name:'Records station',rate:.9}
 ];
 // The actual recording and the two index buttons share these placements.
 // Only the recording determines the answer. The buttons have a stable
 // order, so their position never hints at which sound was first.
 const positions={
   ward_gate:{x:1.32,z:-1.18},doorc:{x:1.32,z:-1.18,rate:.83,g:.83},
   ep_alarm_distant:{x:-1.34,z:-1.63,y:.8,g:1.03,limit:1.43},
   ep_archive_paper:{x:.2,z:-.87,limit:1.05},ep_water_rise:{x:-.88,z:-1.2,g:1.16,offset:1.7,limit:1.68},
   ep_clockwork:{x:-.12,z:-1.49,g:1.34,limit:1.2},ep_valve_clunk:{x:-1.26,z:-.88,g:1.1},
   boot2:{x:-1.94,z:-1.7,y:-1.09,g:1.12},boot4:{x:-.28,z:-1.56,y:-1.09,g:1.18},
   boot0:{x:1.06,z:-1.38,y:-1.09,g:1.09},ep_cross_signal:{x:-1.12,z:-2.12}
 };
 const order=[
  {question:'nc_w_alarm',statement:'nc_w_gate',first:'ward_gate',second:'ep_alarm_distant',events:['ep_alarm_distant','ep_archive_paper','ward_gate'],names:['Gate','Alarm']},
  {question:line(12),statement:'nc_w_water',first:'ep_valve_clunk',second:'ep_water_rise',events:['ep_water_rise','ep_clockwork','ep_valve_clunk'],names:['Valve','Water']},
  {question:line(17),statement:'nc_w_worker',first:'boot2',second:'ep_alarm_distant',events:['boot2','boot4','boot0','ward_gate','ep_alarm_distant'],names:['Footsteps','Alarm']},
  {question:line(22),statement:'nc_w_machinery',first:'ep_valve_clunk',second:'ward_gate',events:['ep_archive_paper','ep_valve_clunk','ward_gate'],names:['Valve','Gate']},
  {question:line(27),statement:'nc_w_door',first:'ep_cross_signal',second:'doorc',events:['doorc','ep_clockwork','ep_cross_signal'],names:['Signal','Door']}
 ];
 // An actual acoustic room traversable in either direction between stations;
 // the pawing of archive paper, clock and motor are truthful world sources.
 async function go(){
  // Padded from floor to ceiling. Nothing comes back: he must be close to hear you, and close is where you learn he is.
  S.world={part:'a',phase:'padded',area:'Padded hall'};
  await quietCrossing({
   rects:[[-4,4,-30,2],[-9,-3.5,-13,-8],[3.5,9,-23,-17]],zones:[{name:'Padded hall',test:()=>true,surface:'soft',stepWet:0,room:[.10,.012,2600,.003]}],
   start:{x:0,z:.8},goal:{x:0,z:-28.6},sound:'chime0',soundGain:1.5,every:3.6,
   posts:[{x:-2.6,z:-9},{x:2.6,z:-15},{x:-2.6,z:-22},{x:2.6,z:-15}],cover:null,manners:['hum_a'],hearing:5.6,inside:(x,z)=>z<-3&&z>-27,hint:'nr_ward_soft'});
  put(0,0);PB.setRoom(.28,.055,5200,.009);
  const map=acousticMap([
   [-5,5,-5,5],[-13,-3,-4,1],[-14,-7,-15,-2],[-11,3,-16,-11],[-2,5,-23,-13],[2,15,-26,-19],
   [8,15,-38,-23],[-17,10,-39,-34],[-17,-8,-45,-32],[-10,5,-48,-40],[2,15,-50,-44],[9,16,-60,-47],[-4,13,-67,-57],[-5,5,-70,-60],
   [-7,0,-23,-16],[0,9,-36,-23],[-3,7,-47,-36],
   [-22,-11,-11,-7],[-25,-18,-15,-5],[13,22,-28,-24],[19,26,-32,-22],
   [10,22,-66,-62],[19,27,-70,-58]
  ],[{name:'Unlisted recording booth',test:(x,z)=>x<-18&&z>-15,room:[.48,.16,3000,.014],rate:.83,stepWet:.18},{name:'Maintenance correction office',test:(x,z)=>x>19&&z<-58,room:[.42,.12,3300,.012],rate:.89,stepWet:.13},{name:'Maintenance bypass',test:(x,z)=>x>19&&z<-22,room:[.8,.34,2200,.02],rate:.91,stepWet:.3},...SFX.map(p=>({name:p.name,test:(x,z)=>Math.hypot(x-p.x,z-p.z)<8,room:p.room,stepWet:.4,rate:p.rate})).concat([{name:'Padded passage',wall:'cloth',test:()=>true,room:[.28,.07,4600,.012],rate:.86,stepWet:.08}])]);
  await prep(map);into(map);S.surveyLandmarks=[];S.world={part:'d',chapter:'Examination Ward',phase:'arrival',stage:0,solved:0,errors:0,near:null,discoveries:[],optionalExams:[],corrections:[],evidencePlate:{x:24,z:-64,ready:false,posted:false}};store.set('epic.wardCorrectionRelay',false);store.set('epic.wardWitness',false);store.set('epic.wardBypass',false);store.set('epic.wardTrace',false);store.set('epic.wardOptional2',false);store.set('epic.wardOptional4',false);
  const ambience=play('lw_vault',{mode:'bed',loop:true,g:.06});
  const sides=[
   {id:'ward-witness',title:'An unofficial register',x:-22,z:-10,mouth:{x:-13,z:-9},n:'tapehiss',line:'dc_ward_testimony',flag:'epic.wardWitness'},
   {id:'ward-bypass',title:'The maintenance bypass',x:23,z:-28,mouth:{x:15,z:-26},n:'ep_hatch',line:'dc_ward_service',flag:'epic.wardBypass'},
   {id:'ward-exam-two',title:'Unscheduled examination: water',...SFX[1],mouth:{x:5,z:-21},n:SFX[1].sound,exam:1,flag:'epic.wardOptional2'},
   {id:'ward-exam-four',title:'Unscheduled examination: machinery',...SFX[3],mouth:{x:5,z:-46},n:SFX[3].sound,exam:3,flag:'epic.wardOptional4'},
   {id:'ward-correction',title:'Maintenance corrections',x:24,z:-64,mouth:{x:13,z:-64},n:'ep_valve_clunk',line:'n3c_ward_post',flag:'epic.wardCorrectionRelay',plate:true}
  ].map(v=>{
    const src=play(v.n,{x:v.x,z:v.z,mode:'poi',loop:true,g:0,ref:4,wet:.18,guide:true});
    const leak=play(v.n,{...v.mouth,mode:'poi',loop:true,g:0,ref:3,wet:.15,routeFrom:src});
    return {...v,done:false,src,leak};
  });
  const surveyNames={'ward-witness':'Faint recording','ward-bypass':'Service latch','ward-exam-two':'Paper station','ward-exam-four':'Overhead creaking','ward-correction':'Small valve office'};const sideSurvey=sides.map(v=>({id:v.id,title:surveyNames[v.id],x:v.x,z:v.z,found:false}));
  const survey=goal=>{S.surveyLandmarks=[{id:'ward-main-'+S.world.stage,title:'Current examination',x:goal.x,z:goal.z,found:false},...sideSurvey];};
  S.world.discoveryClues=sides.filter(v=>v.exam===undefined&&!v.plate).map(v=>({id:v.id,x:v.x,z:v.z}));S.world.optionalClues=sides.filter(v=>v.exam!==undefined).map(v=>({id:v.id,x:v.x,z:v.z}));
  let nextLeak=0;const sideLeaks=tick((dt,t)=>{const freeWalk=S.mode==='walk'&&S.world.phase==='walk';if(freeWalk&&t<nextLeak)return;nextLeak=t+.12;for(const v of sides)if(!v.done){
    v.src.g=freeWalk?(v.plate?.46:v.n==='tapehiss'?.52:.70)*(around()?.5:1):0;   // heard through the doorways now, so quieter: what you were sent to find comes first
    v.leak.g=freeWalk&&!around()&&!map.sight(PB.me,v)?(v.plate?.22:.32):0;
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
      fx('ns3_correction_stamp',{fix:true,x:.22,z:-.7,g:.96,wet:.035,mode:'poi'});await wait(.48);
      store.set(v.flag,true);S.world.evidencePlate.posted=true;
      await p3('post');v.done=true;const found=sideSurvey.find(s=>s.id===v.id);if(found){found.found=true;found.title=v.title;}
      v.src.stop(.2);v.leak.stop(.2);journal(v.id,v.title,v.line);S.world.discoveries.push(v.id);S.world.discovery=null;return;
    }
    v.done=true;const found=sideSurvey.find(s=>s.id===v.id);if(found)found.found=true;v.src.stop(.2);v.leak.stop(.2);S.world.near=null;S.world.phase='discovery';S.world.discovery=v.id;mode('none');PB.zoomOn=false;
    const hintTail=Math.max(0,(PB.focusEnd||0)-PB.now());if(hintTail>.10)await wait(hintTail);
    if(v.exam!==undefined){
      S.world.stage=v.exam;await record(order[v.exam],v.exam);
      if(v.exam===1){
        await talk(13,{fix:true,x:-.51,z:.25,g:1.04,wet:.05},{gap:.15});
        fx('ward_knee',{...knee,g:.88});
        await wait(.83);await talk(14);
      }
      if(v.exam===3){
        fx('paper_fare1',{fix:true,x:-.24,z:-.57,y:-.41,g:.46,mode:'poi',wet:.044});
        await wait(.43);await talk(24);
      }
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
  await nc('entry');
  const nextAid=['epd06',null,'nc_w_pump',null,'epd25'];
  async function hearStation(q,i){
    S.world.stage=i;S.world.phase='walk';S.world.destination=q.name;S.goal={x:q.x,z:q.z};S.aid=nextAid[i];
    survey(q);mode('walk');
    // Offer the route when the reference starts. Both the full explanation
    // and the doorway are still available after visiting an optional room.
    bark(i===0?'nc_w_tick':S.aid);
    const sound=play(q.sound,{x:q.x,z:q.z,loop:true,mode:'poi',g:q.sound==='ep_waterpump'?.85:1.4,ref:5,wet:.2});
    const end=routeCue(map,q,sound,{name:q.sound});
    function guide(){
      if(S.world.near){bark('da_near');return;}
      if(S.goal?.listen){bark('nc_w_here');return;}
      const p=map.route(q),angle=rel(p.x,p.z).a;
      bark(Math.abs(angle)<.42?'hf':Math.abs(angle)>2.34?'hb':angle<0?'hl':'hr');
    }
    S.replayAction=guide;
    const offer=proximityHint();let lastProgress=PB.now(),best=Infinity,nearVoice=null;
    let destination=false,last=PB.now();S.world.focused=0;
    while(!destination){
      const answer=await until(()=>{
        if(S.mode!=='walk')return false;
        const t=PB.now(),dt=Math.min(.1,t-last);last=t;
        const p=rel(q.x,q.z),nav=S.nav,waypoint=nav?rel(nav.x,nav.z).d:p.d;
        const side=sides.find(v=>!v.done&&rel(v.x,v.z).d<2.6&&map.sight(PB.me,v));
        S.world.near=side?.id||null;
        const admit=take('I'); // consume once even when no interactable is nearby
        if(side&&admit){S.world.focused=0;return {side};}
        // Holding Listen interrogates the current station from the right
        // side of its actual wall. Optional records always require Interact.
        const atMain=p.d<2.5&&map.sight(PB.me,q);
        if(atMain&&!S.goal.listen){
          S.goal={x:q.x,z:q.z,listen:true};S.aid='nc_w_here';
          releaseLatch('F');
        }else if(!atMain&&S.goal.listen){S.goal={x:q.x,z:q.z};S.aid=nextAid[i];}
        if(offer(atMain?'station-'+i:S.world.near))nearVoice=bark(atMain?'nc_w_here':'da_near');
        // A partial examination belongs to this station. Moving away
        // returns full exploration and never accrues time through a wall.
        if(atMain&&held.Z&&(p.d<.42||Math.abs(p.a)<.55))S.world.focused+=dt;
        else S.world.focused=atMain?Math.max(0,S.world.focused-dt*.6):0;
        if(S.world.focused>=(i===0?1.16:.83))return {destination:true};
        if(admit&&!side){if(atMain)bark(S.aid);else me_('no',.13);}
        if(waypoint<best-.7||nav&&waypoint>best+5){best=waypoint;lastProgress=PB.now();}
        if(!side&&PB.now()-lastProgress>22&&!PB.zoomOn&&PB.focus<.25){lastProgress=PB.now();bark(S.aid);}
        return false;});
      if(answer.side){
        if(nearVoice&&!nearVoice.dead)nearVoice.stop(.06);
        nearVoice=null;sound.g=0;
        S.replayAction=null;await discover(answer.side);S.replayAction=guide;
        sound.g=q.sound==='ep_waterpump'?.85:1.4;
        S.world.phase='walk';S.world.stage=i;S.world.destination=q.name;
        S.goal={x:q.x,z:q.z};S.aid=nextAid[i];
        // The proximity helper tracks previous hints itself. Keep it
        // for the whole walk, including a return from an unopened plate.
        survey(q);lastProgress=PB.now();best=Infinity;mode('walk');
      }
      else destination=true;
    }
    S.replayAction=null;end();S.world.near=null;S.surveyLandmarks=[];
    S.world.phase='listen';S.nav=null;sound.stop(.14);
    me_('ward_tab',.56);mode('none');PB.zoomOn=false;S.goal=null;
    const tail=Math.max(0,(PB.focusEnd||0)-PB.now());
    await wait(Math.max(tail,.26));
  }
  async function record(q,i){
    const w=S.world;
    await wait(Math.min(3,Math.max(0,(S.passed||0)-PB.now())));   // anybody would let a gate finish clanging first
    // In the last room the flat ceiling is two metres over your head, and it answered a voice 70 cm off with a repeat 10 ms later. Closer, and so quieter, the voice hides it, as in life.
    await say(q.statement,{fix:true,x:0,z:i===4?-.48:-.7,g:i===4?.77:1.12,wet:.025});
    w.phase='evidence';w.stage=i;
    const r=w.record={first:q.first,second:q.second,played:[],misses:0,reference:null,isolated:false};
    const expected=q.events.indexOf(q.first)<q.events.indexOf(q.second)?'L':'R';
    const [a,b]=q.names,labels=[a+', then '+b.toLowerCase(),'Replay evidence',b+', then '+a.toLowerCase(),
                               'Hear '+a.toLowerCase(),'Hear '+b.toLowerCase()];
    const belongs=(n,ref)=>n===ref||(ref==='boot2'&&n.startsWith('boot'));
    // The same takes and positions every time, including the intervening
    // sounds. After two mistakes only the next pass drops the distractors.
    // Replay always returns the unedited evidence.
    async function perform({reference=null,rewind=false,isolated=false}={}){
      const list=q.events.filter(n=>reference?belongs(n,reference):!isolated||belongs(n,q.first)||belongs(n,q.second));
      mode('none');w.phase=reference?'reference':'play-record';r.reference=reference;
      if(!reference){r.played=[];r.isolated=isolated;}
      ambience.fade(0,.13);
      if(rewind){me_('ward_rewind',.55);await wait(.62);}
      else {me_('ward_tab',.48);await wait(.37);}
      for(let j=0;j<list.length;j++){
        const n=list[j],{limit=Infinity,...position}=positions[n];
        const sound=play(n,{invariant:true,fix:true,g:1,mode:'poi',ref:3,wet:.045,...position});
        if(!reference)r.played.push(n);
        const next=list[j+1];
        // One running person passes across the room. Preserve the footfall
        // rhythm on a slower comparison, adding space only between events.
        const stride=next?.startsWith('boot')&&n.startsWith('boot');
        await wait(stride?(n==='boot2'?.34:.316):Math.min(limit,sound.dur));
        if(!stride){
          sound.stop(n==='ep_water_rise'||n==='ep_archive_paper'?.184:.056);
          await wait(!next ? .14 : isolated ? .78 : .265);
        }
      }
    }
    await perform();
    let speak=true;
    while(true){
      w.phase='answer';S.aid=q.question;r.reference=null;
      mode('epD-record',labels);
      let prompt=null,replay=false,askAt=PB.now()+(speak?.22:8);
      S.replayAction=()=>{replay=true;clearInput();};
      let answer;
      try{
        answer=await until(()=>{
          if(replay)return 'M';
          const key=take('LRMQE');
          if(key)return key.k;
          if(PB.now()>=askAt){
            prompt=bark(q.question,{priority:'critical'});
            askAt=PB.now()+prompt.dur+23;
          }
          return false;
        });
      }finally{
        S.replayAction=null;prompt?.stop(.06);caption('');
      }
      mode('none');
      if(answer==='M'){speak=true;await perform({rewind:true});continue;}
      if(answer==='Q'||answer==='E'){
        speak=false;
        await perform({reference:answer==='Q'?q.first:q.second});
        continue;
      }
      if(answer===expected)break;
      w.errors++;r.misses++;speak=true;
      me_('no',.25);await nc('wrong');
      await perform({rewind:true,isolated:r.misses>=2});
    }
    S.aid=null;w.solved++;w.phase='verified';ambience.fade(.08,.9);
    if((i===0||i===2)&&!w.corrections.includes(i)){
      w.corrections.push(i);w.evidencePlate.ready=w.corrections.length===2;
      if(w.evidencePlate.ready){
        const plate=sides.find(v=>v.plate);w.discoveryClues.push({id:plate.id,x:plate.x,z:plate.z});
      }
    }
    fx('ns3_correction_stamp',{fix:true,x:.45,z:-.5,mode:'poi',g:.87,wet:.05});
    await wait(.56);
    if(i===0)await nc('stamp',{fix:true,x:.35,z:-.65,g:1.08,wet:.025});
    if(i===4){
      // The door actually shut FIRST. Mother asks about the opposite
      // order after the answer has already been accepted. Give the
      // listener the recording again if they reach for it. Reuse the
      // exact deck, clock and positioning. No second answer or stamp.
      await talk(23,{fix:true,x:-.42,z:.27,g:1.05,wet:.025},{gap:.11});
      w.phase='check-memory';
      w.checkedMemory=await listenHere('Check the recording',2.42,{detail:true});
      if(w.checkedMemory){
        await perform({rewind:true});
        await wait(.55);
      }
      w.phase='verified';
    }
  }
  // Three essential examinations: teach, expose, identify. The other
  // two old exams remain available by physically visiting their sound sources,
  // but no longer force the same answer loop five times.
  for(const i of [0,2,4]){
    ambience.fade([.08,.06,.14,.05,.015][i],.65);
    await hearStation(SFX[i],i);
    if(i===0){
      fx('ward_bag',{...knee,x:-.53,z:-.59,y:-1.07,g:.85});
      await wait(.59);
      await talk(3,{fix:true,x:-.55,z:.38,g:1.05,ref:4,wet:.035},{gap:.12});
      fx('ward_knee',{...knee,g:.59,rate:.93});
      await wait(.77);
      await nc('candidate',{fix:true,x:.15,z:-.7,g:1.15,wet:.025});
      if(store.get('epic.chapelPrivate',false))await nc('memory');
    }
    await record(order[i],i);
    if(i===0){await nc('false_one');await wait(.37);await nc('dates');}
    if(i===2){await nc('false_two');await talk(19);}
  }
  stopMove();S.surveyLandmarks=[];sideLeaks();sides.forEach(v=>{v.src.stop(.15);v.leak.stop(.15);});
  PB.map=null;S.goal=S.nav=null;S.world.phase='names';put(0,0);await stand([.8,.32,2400,.024],[-4,4,-6,4],{high:3.2});
  await nc('list');fx('ep_archive_paper',{fix:true,x:.2,z:-.55,g:.55,wet:.03});await wait(.89);
  await talk(29,{fix:true,x:.15,z:-.6,g:1.18,wet:.025});await wait(.68);
  const rubbing=store.get('epic.registerRubbing',false),witness=store.get('epic.wardWitness',false);
  if(rubbing)await nc('rubbing');
  if(witness)await dc('dc_ward_names');
  // If a copy survived, avoid saying that no one would ever know.
  if(rubbing||store.get('epic.registerDuplicate',false))await nc('trace_risk');
  else await talk(30);
  async function decide(id,kind,labels){
    S.choiceKind=kind;
    await talk(id,null,{answer:{after:.01,labels}});
    const {k}=await chosen();
    S.choiceKind=null;mode('none');caption('');
    return k;
  }
  const keep=await decide(31,'ward-record',['Keep the names','Destroy the record'])==='L';
  store.set('epic.wardRecord',keep?'keep':'destroy');store.set('epic.wardTrace',keep);store.set('epic.wardDone',true);S.world.choice=keep?'keep':'destroy';
  if(keep){
    fx('ward_keep',{fix:true,x:-.45,z:-.35,g:.96,mode:'poi',wet:.03});
    await wait(1.26);await nc('keep');
    fx('ep_alarm_distant',{fix:true,x:1.4,z:-4,g:.58,wet:.23});await wait(.63);await nc('trace');
  }else{
    fx('ward_destroy',{fix:true,x:.3,z:-.42,g:.98,mode:'poi',wet:.02});
    await wait(2.91);await nc('destroy');
    // A scrap trapped under the sole. Pick it up on the same side as
    // the tear and let the radio wait for the movement.
    const foot={fix:true,x:.27,z:-.33,y:-1.34,mode:'poi',wet:.07};
    fx('st_stone_turn0',{...foot,g:.70,rate:.87});
    await wait(.29);
    fx('paper_fare0',{...foot,g:.61,rate:.92});
    await wait(.65);await nc('norecord');
  }
  // The way out is yours to find. The hatch taps in its frame at the far end, and something is standing near it.
  const part=S.world.part;S.world.part='a';
  await walkTo({rects:[[-2.5,2.5,-10,2],[-10,2.5,-14,-8],[-10,-6,-25,-12]],zones:[{name:'Records corridor',test:(x,z)=>z>-8,surface:'soft',stepWet:.06,room:[.28,.07,4600,.012]},{name:'Tiled landing',test:()=>true,surface:'stone',stepWet:.4,room:[1.3,.4,4700,.022]}],
    start:{x:0,z:.8},goal:{x:-8,z:-23.4},sound:'ep_hatch',every:3.3,soundGain:1.15});
  S.world.part=part;await stand([.28,.07,4600,.012],[-6,6,-6,5],{high:2.6,surface:'soft'});
  await talk(39);
  const exit=await decide(40,'ward-exit',['Slip through the hatch','Confront the warden']);
 let fought=false;
 if(exit==='R'){
   S.world.phase='fight';S.aid=line(41);await talk(41);await talk(44,{x:0,z:-3,g:1.25,ref:5,wet:.1});mode('arena');const a=arena({phase:0,hp:6,foe:4,assist:1});
   await until(()=>a.finished);a.stop();mode('none');S.aid=null;
   if(a.state==='won'){store.set('epic.wardExit','fight');await talk(45);fought=true;}else{S.falls++;await talk(46);}
 }else await talk(42);
 if(!fought){
   S.world.phase='slip';put(0,0);PB.setRoom(.7,.36,2400,.022);const bypass=store.get('epic.wardBypass',false),hatch=bypass?{x:7,z:-10}:{x:9,z:-18};
   const escape=acousticMap(bypass?[[-4,4,-6,4],[1,10,-7,-3],[5,10,-12,-5]]:[[-4,4,-6,4],[1,10,-7,-3],[7,12,-19,-5]],[{name:'Maintenance passage',test:()=>true,room:[.7,.36,2400,.022],rate:.88,stepWet:.4}]);
   await prep(escape);into(escape);const off=navigateMap(escape,{speed:3.35,free:()=>S.mode==='walk'});const h=play('ep_hatch',{...hatch,loop:true,mode:'poi',g:1.05,ref:5,wet:.3});await talk(43);S.aid=line(43);S.goal=hatch;mode('walk');const end=routeCue(escape,hatch,h,{name:'ep_hatch'});await until(()=>rel(hatch.x,hatch.z).d<2.2);end();off();h.stop(.15);mode('none');PB.map=null;S.goal=S.nav=S.aid=null;store.set('epic.wardExit',exit==='R'?'flee':'stealth');fx('ep_hatch',{fix:true,x:0,z:-1,g:.7});
 }
 // All routes have reached the same threshold. Let the chamber answer
 // the player's heels before Finn identifies it through the receiver.
 S.aid=null;PB.map=null;S.world.phase='threshold';ambience.fade(.013,.35);
 await wait(.59);
 put(0,0);await stand([3.9,.57,2200,.061],[-7,7,-14,4],{high:15});
 await strides(3,{surface:'stone',g:1.04,wet:.55,every:.56});
 await wait(.36);await talk(34);
 S.world.phase='complete';ambience.stop(.15);await wait(.4);
 }
 const need=()=>[...effects,...FIGHTFX,'ep_cross_signal','ward_bag','ward_knee','paper_fare1',...V(
   'dc_ward_testimony','dc_ward_testimony_pro','dc_ward_service','dc_ward_names',
   ...['entry','tick','memory','candidate','gate','alarm','water','machinery','dates','worker','door','list','trace_risk',
     'pump','stamp','wrong','here','false_one','false_two','rubbing','keep','destroy','trace','norecord'].map(id=>'nc_w_'+id),
   /^n3c_ward_/,'da_near',/^h[lrbf]$/,...[3,6,12,13,14,17,19,22,23,24,25,27,29,30,31,34,39,40,41,42,43,44,45,46].map(line))];
 return {chapters:[{id:'epD-ward',after:6,name:'The Examination Ward',need,go}],wardCoda:async(at=null)=>{const q=store.get('epic.wardRecord',null);if(q==='keep'||q==='destroy')await say(q==='keep'?'nf_coda_kept':'nf_coda_torn',at,{gap:.27});},wardCodaNeed:()=>V('nf_coda_kept','nf_coda_torn')};
});
