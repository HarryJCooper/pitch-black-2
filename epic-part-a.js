'use strict';
PB.epicParts ||= [];
PB.epicParts.push(api=>{
  const {manner,mannerClips,into,prep,stand,PB,S,store,proximityHint,mode,held,take,registerMode,clearInput,say,bark,play,fx,footstep,me_,put,tick,wait,until,choose,clamp,V,soft,acousticMap,navigateMap,routeCue,rel,setConfirmGoal,confirmArrival,quietCrossing}=api;
  const keys=['L','M','R'], sides=[-3,0,3], now=PB.now;
  const line=(c,n)=>'epa'+c+String(n).padStart(2,'0');
  const sayN=(c,n,pos,gap=.08)=>say(line(c,n),pos,{gap});
  const w=()=>S.world;
  const event=(k,v=true)=>store.set('epic.'+k,v);
  // Only the numbered takes used in this version, including errors,
  // alternate choices and transmissions on the two unused channels.
  const calls=(c,...numbers)=>numbers.map(n=>line(c,n));
  const fixed=(x,z,g=.8,wet=.2)=>({fix:true,x,z,g,wet,mode:'poi',ref:3});
  const voice=(id,pos,gap=.08)=>say(id,pos,{gap});
  // The same old maintenance call is a non-musical pattern, not an
  // arbitrary UI tone: two close, one separated. Keep its transient
  // and timing stable wherever the listener encounters the inspection line.
  const inspectionIntervals=[.27,.79,4.40];
  const inspectionStrike=(x,z,g=.8)=>fx('ep_valve_clunk',{x,z,g,ref:5,wet:.13,mode:'poi',invariant:true});
  async function demonstrateInspection(x,z){
    for(const gap of [.27,.79,.30]){
      const strike=inspectionStrike(x,z,.74);await wait(.14);strike.stop(.055);await wait(Math.max(.02,gap-.14));
    }
  }
  // Explicit help is always safe. Keep train/patrol motion physical, but
  // suppress player's risky motion until voice is finished and a fresh input
  // is made. Pressure itself holds while the player asks how to control it.
  function tacticalHelp(id,onHold=()=>{}){
    let speech=null,untilTime=-99,heldByHint=false;
    const finish=()=>{if(heldByHint){heldByHint=false;w().repeating=false;clearInput();onHold(false);}};
    const repeat=()=>{if(now()<untilTime)return;clearInput();onHold(true);heldByHint=true;w().repeating=true;
      speech=bark(id,{fix:true,x:.1,z:-1.2,g:1.2,wet:.035});untilTime=now()+speech.dur+.12;};
    const waiting=()=>{if(!heldByHint)return false;if(now()<untilTime)return true;finish();return false;};
    S.replayAction=repeat;
    return {waiting,close:()=>{speech?.stop(.08);finish();if(S.replayAction===repeat)S.replayAction=null;}};
  }
  const remember=(id,title,voiceId)=>{
    const j=store.get('discoveries',[]);if(!j.some(x=>x.id===id))store.set('discoveries',[...j,{id,title,line:voiceId}]);
    w().discoveries ||= [];if(!w().discoveries.includes(id))w().discoveries.push(id);
  };
  // The ticket line advances independently while you investigate.
  // The last passenger used the same punch, with a different ticket
  // and a different gait. No booth sounds follow you onto a live line.
  function platformQueue(){
    let elapsed=0,step=0,served=0;
    const activity=new Set();
    const routine=[
      [.11,'paper_fare0',-7.27,-3.09,-.39,.71],
      [.79,'platform_step0',-6.43,-3.57,-1.34,.58],
      [1.32,'platform_step0',-6,-4.24,-1.34,.54],
      [1.79,'platform_step0',-5.65,-5,-1.34,.51],
      [2.25,'platform_step0',-5.40,-5.71,-1.34,.46],
      [3.31,'platform_step0',-4.79,-2.59,-1.34,.39],
      [3.82,'platform_step0',-5.41,-2.64,-1.34,.42],
      [4.38,'platform_step0',-6.02,-2.92,-1.34,.46],
      [5.12,'queue_cough0',-4.01,-1.97,-.14,.43],
      [7.14,'paper_fare0',-7.04,-3.02,-.4,.46],
      [8.96,'platform_step0',-6.47,-2.94,-1.34,.49],
      [9.59,'platform_step0',-6.52,-3.79,-1.34,.47],
      [10.16,'platform_step0',-6.76,-4.63,-1.34,.43],
      [10.83,'platform_step0',-6.90,-5.42,-1.34,.36]
    ];
    return {
      move(dt){
        for(const a of activity)if(a.dead)activity.delete(a);
        if(PB.zoomOn||PB.focus>.18||PB.me.z<-9.5||PB.me.x>3.2)return;
        elapsed+=dt;
        if(elapsed<routine[step][0])return;
        const [,sound,x,z,y,level]=routine[step++];
        const around=PB.me.x<-6.9?.52:1;
        if(sound!=='queue_cough0'||served<2){
          const n=served&&sound==='queue_cough0'?'queue_cough1':sound;
          activity.add(fx(n,{x:x+(served%2?.12:0),z,y,g:level*around,ref:4,wet:.16,
            mode:'world',rate:sound==='platform_step0'?(served%2?.914:1.014):1}));
        }
        if(step===routine.length){step=0;served++;elapsed=-[2.64,5.23,3.89,6.23][served%4];}
      },
      hush(){for(const a of activity)a.stop(.103);activity.clear();}
    };
  }
  async function platformFour(parcel){
    const q=w(),at={x:-1.24,z:-2.14,y:-.38,wet:.15,ref:4.7,mode:'poi'};
    q.phase='shelter';
    if(!parcel){
      // The courier has a life of his own. He's still on the far
      // steps when she decides to wait. We cannot tell if he gets in.
      const stair={x:6.34,z:-7.62,y:-3.42,g:.46,ref:4.5,mode:'poi',wet:.52};
      fx('platform_step0',stair);await wait(.47);
      fx('platform_step0',{...stair,x:5.83,y:-3,g:.49});await wait(.18);
      fx('medicine_tin0',{...stair,x:5.67,y:-2.41,g:.47});
      await wait(.50);      fx('ep_platform_creak',{...at,x:-1.38,g:.64});await wait(.61);
      return;
    }
    // From inside the shelter a small pair of shoes runs to meet
    // the tin. He stops at his mother's side and waits for the lid.
    fx('medicine_tin1',fixed(-.69,-.51,.81,.06));await wait(.44);
    for(const [i,g] of [.38,.47,.52,.59,.66].entries()){
      fx('platform_step0',{...at,x:-5.21+i*.679,z:-4.65+i*.53,y:-1.43,g,rate:1.137});
      await wait([.256,.312,.267,.31,.356][i]);
    }
    fx('medicine_tin0',{...at,x:-1.6,g:.719});await wait(.395);
    fx('lantern_token',fixed(-.34,-.47,.63,.057));await wait(.674);
    fx('medicine_tin1',{...at,x:-1.79,g:.72});await wait(1.151);
    event('rail.delivery');event('rail.lanternToken');q.lanternToken=true;await voice('nr_rail_token');
  }
  // At the bench she counts the bell with her fingers before she
  // mentions her daughter. On the second stroke she misses a beat.
  async function countBells(f){
    const side={x:f.x,z:f.z,ref:4.21,y:-.61,g:.82,mode:'poi',wet:.134};
    const far={x:f.x+3.6,z:f.z-8,y:5.52,g:.53,ref:8.2,wet:.55,mode:'poi',occ:.25};
    // The pass desk is on the other side of the room.
    fx('queue_brass0',side);await wait(.492);
    fx('ep_bell_air',far);await wait(.298);fx('queue_count0',side);
    await wait(.933);fx('ep_bell_air',{...far,x:far.x-.72,g:.45});
    await wait(.634);fx('queue_count1',side);
    await wait(.387);fx('queue_turn',{...side,g:.47});await wait(.18);
  }
  async function gallery(which,exitSound,features){
    const world=w(),flood=which==='f',wired=which==='l',queue=which==='bench';
    const goal={x:0,z:flood?-10.3:wired?-2.7:queue?-5.32:-12.0,listen:false};
    // Real alternative loops return to the principal route. The overflow
    // inspection corridor and station's covered service spur are distinct
    // material places, not teleporting reward markers. The receiver alcove
    // is compact, with the principal receiver a few steps straight ahead.
    const rects=flood?[[-2,2,-1.6,2.5],[-1.55,1.55,-11.8,.2],[-7.8,-1.0,-5.8,-1.9],[1,7.8,-9.4,-5.9],
      [-7.8,-5.0,-11.5,-4.8],[-7.8,-.7,-11.1,-8.15]]:
      queue?[[-2.2,2.2,-6.65,2],[-5.44,-1.2,-3.65,.48]]:
      wired?[[-2,2,-4.5,2],[-6.3,-1.0,-3.8,.4]]:
      [[-5,5,-13.8,3],[-12,-4.5,-8.2,1.1],[4.5,12,-12.1,-3.1],[-12,-8,-13.8,-6.5],[-12,-4.0,-15.2,-11.8]];
    const zones=flood?[
      {name:'Overflow inspection passage',test:(x,z)=>x<-2&&z<-5.8,stepWet:.56,rate:.81,room:[1.15,.62,6800,.012]},
      {name:'Low service bay',test:(x,z)=>Math.abs(x)>1.53,stepWet:.49,rate:.88,room:[.36,.20,1700,.012]},
      {name:'Narrow sluice walkway',test:()=>true,stepWet:.34,rate:.93,room:[2.5,.62,4600,.07]}]:
      queue?[{name:'The waiting bench',test:x=>x<-1.94,stepWet:.08,room:[.36,.086,3550,.022]},
        {name:'The pass desk',test:()=>true,stepWet:.16,room:[.62,.17,5100,.029]}]:
      wired?[{name:'Lined receiver recess',test:(x,z)=>x<-1.9,stepWet:.07,rate:.86,room:[.38,.09,4100,.025]},
        {name:'A quiet listening booth',test:()=>true,stepWet:.16,rate:.89,room:[.66,.23,3200,.04]}]:[
      {name:'Covered maintenance spur',test:(x,z)=>x<-5&&z<-8.1,stepWet:.28,rate:.91,room:[1.25,.35,3000,.07]},
      {name:'Covered ticket bay',test:(x,z)=>Math.abs(x)>4.95,stepWet:.18,rate:1,room:[.62,.17,5700,.04]},
      {name:'Open station island',test:()=>true,stepWet:.10,rate:1.04,room:[2.1,.34,5700,.08]}];
    const map=acousticMap(rects,zones);
    await prep(map);put(0,.8,0);into(map);world.phase='gallery';world.gallery=which;world.near=null;
    world.landmarks=features.map(f=>({id:f.id,x:f.x,z:f.z}));world.foundGallery=[];
    S.surveyLandmarks=features.map(f=>({id:f.id,title:f.surveyTitle||'Sound in side bay',x:f.x,z:f.z,found:false}));
    const exitGain=flood?1.18:wired?.38:queue?.96:.95;
    const exit=play(exitSound,{x:goal.x,z:goal.z,loop:true,sync:queue,mode:'poi',g:exitGain,ref:wired?2.6:3.8,wet:wired?.12:.23});
    // One-shot landmarks have a clear irregular cadence and never imitate
    // a gameplay warning. Their actual positions remain stable throughout.
    const offer=proximityHint(),people=which==='r'?platformQueue():null;
    let exploring=false, nearWas=null, exitRattleAt=now()+.6, nearVoice=null,markersPaused=false,rattles=0;
    const due=features.map((_,i)=>now()+.35+i*.72),stages=features.map(()=>0),signalSources=new Set(),markerSources=new Set();
    const stopMarkers=()=>{people?.hush();for(const a of signalSources)a.stop(.06);for(const a of markerSources)if(!a.dead)a.stop(.14);signalSources.clear();markerSources.clear();};
    const stopHint=()=>{nearVoice?.stop(.07);nearVoice=null;};
    const hint=id=>{stopHint();stopMarkers();nearVoice=bark(id);features.forEach((f,i)=>{if(f.inspection){stages[i]=0;due[i]=now()+nearVoice.dur+.18;}else due[i]=Math.max(due[i],now()+nearVoice.dur+.10+i*.2);});};
    const move=navigateMap(map,{free:()=>exploring,speed:wired||queue?2.5:3.25,stepGain:queue?.32:wired?.22:.29,onZone:z=>{world.area=z?.name;if(z?.room)PB.setRoom(...z.room);}});
    const pulse=tick((dt,t)=>{
      if(!exploring)return;
      people?.move(dt);
      for(const a of markerSources)if(a.dead)markerSources.delete(a);
      if(PB.focus>.22&&!markersPaused){markersPaused=true;stopMarkers();features.forEach((f,i)=>{if(f.inspection)stages[i]=0;due[i]=Math.max(due[i],t+.20+i*.17);});}
      else if(PB.focus<=.22&&markersPaused){markersPaused=false;features.forEach((f,i)=>{if(f.inspection)due[i]=t+.24+i*.21;});}
      if(which==='r'&&t>=exitRattleAt&&PB.focus<.22){exitRattleAt=t+3.4;markerSources.add(fx((rattles++)%2?'queue_cough0':'medicine_tin0',{x:goal.x,z:goal.z,g:1.10,ref:4.5,wet:.19,mode:'poi'}));}
      features.forEach((f,i)=>{if(t<due[i]||PB.focus>.22)return;
        if(queue&&world.foundGallery.includes(f.id))return;
        const g=(f.g||.94)*(world.foundGallery.includes(f.id)?.42:1);
        // Keep the optional place audible after examining it. The inspection
        // call is three acoustically identical short clanks, not three
        // distinct synthetic beacons; it sits on the physical handset.
        if(f.inspection){
          due[i]=t+inspectionIntervals[stages[i]++%3];const a=inspectionStrike(f.x,f.z,g);
          signalSources.add(a);wait(.14).then(()=>{if(signalSources.delete(a))a.stop(.055);},()=>signalSources.delete(a));
        }else{due[i]=t+f.cadence;const released=f.reward==='relief'&&world.relief;markerSources.add(fx(released?'drip0':f.sound,{x:f.x,z:f.z,g:released?g*.58:g,ref:5,wet:.32,mode:'poi'}));}
      });
      const nearby=features.find(f=>!world.foundGallery.includes(f.id)&&map.sight(PB.me,f)&&rel(f.x,f.z).d<2.05);
      world.near=nearby?.id||null;
      if(nearby&&nearWas!==nearby.id&&PB.focus<.25){
        // Give immediate physical contact at the object, even if no
        // spoken prompt is needed.
        fx('tick',{x:nearby.x,z:nearby.z,mode:'poi',g:.25,wet:.14,ref:3});
      }
      nearWas=world.near;
      if(offer(world.near))hint(nearby.nearLine||'da_near');
    });
    const stopRoute=routeCue(map,goal,exit,{name:exitSound});
    let resolved=false,selected='main';const intro=flood?'na_f03':wired?'n3a_l_intro':queue?'db_near':'na_r_island';
    try{
      // At the bench there is only the rustle of paper to go to. He says what it is once he has it.
      if(queue)await wait(2.4);else await voice(intro);
      const gateLine=flood?'dr_flood_gate':wired?'n3a_l_main_gate':queue?'db_near':'dr_rail_gate';
      setConfirmGoal(goal,1.8,gateLine);exploring=true;mode('walk');S.aid=intro;
      const repeat=()=>{const target=map.route(goal),p=rel(target.x,target.z);
        const near=features.find(f=>f.id===world.near);
        if(near)hint(near.nearLine||'da_near');else hint(Math.abs(p.a)<.45?'hf':Math.abs(p.a)>2.2?'hb':p.a<0?'hl':'hr');};
      S.replayAction=repeat;
      while(!resolved){
        const hit=await until(()=>{
          if(confirmArrival(goal,1.8,map,gateLine))return {exit:true};
          const p=take('I');if(p&&world.near)return {feature:features.find(f=>f.id===world.near)};
          return false;
        });
        if(hit.exit){resolved=true;break;}
        const f=hit.feature;if(!f)continue;
        exploring=false;stopHint();stopMarkers();mode('none');PB.zoomOn=false;exit.fade(wired?.06:.16,.2);
        world.foundGallery.push(f.id);world.near=null;
        await f.reveal(f);
        if(f.journal)remember(f.id,f.title,f.journal);
        const surveyed=S.surveyLandmarks?.find(x=>x.id===f.id);if(surveyed)surveyed.found=true;
        if(f.reward)world[f.reward]=true;
        if(f.select){selected=f.select;resolved=true;break;}
        features.forEach((f,i)=>{if(f.inspection){stages[i]=0;due[i]=now()+.45+i*.4;}});
        exploring=true;exit.fade(exitGain,.3);mode('walk');S.aid=intro;S.replayAction=repeat;
      }
    }finally{
      exploring=false;stopHint();stopMarkers();move();pulse();stopRoute();exit.stop(.3);S.replayAction=null;S.surveyLandmarks=null;S.goal=null;S.nav=null;PB.map=null;PB.zoomOn=false;mode('none');put(0,0,0);
    }
    return selected;
  }
  const initial=(chapter)=>{S.world={part:'a',chapter,phase:'arrival',done:0,errors:0};PB.zoomOn=false;put(0,0);mode('none');};
  registerMode('epA-docket',[['I','Examine freight docket']],{space:'I',ArrowUp:'I',e:'I'});
  registerMode('epA-valve',[['L','Hold left valve'],['M','Hold middle valve'],['R','Hold right valve']],{space:'M',ArrowUp:'M',ArrowLeft:'L',ArrowRight:'R'});
  registerMode('epA-rail',[['L','Left lane'],['F','Hold to cross'],['R','Right lane']],{space:'F',ArrowUp:'F',ArrowLeft:'L',ArrowRight:'R'});
  registerMode('epA-footway',[['F','Hold to cross']],{space:'F',ArrowUp:'F'});
  registerMode('epA-tune',[['L','Tune left'],['Z','Hold to listen'],['R','Tune right']],{space:'Z',ArrowUp:'Z',ArrowLeft:'L',ArrowRight:'R'});
  registerMode('epA-bells',[['L','Low note'],['M','Middle note'],['R','High note']],{space:'M',ArrowUp:'M',ArrowLeft:'L',ArrowRight:'R'});
  registerMode('epA-arch',[['F','Hold to move']],{space:'F',ArrowUp:'F'});
  async function valveBank(number,pattern){
    const q=w();
    const banks=pattern.map(([side,p])=>({side,p,settled:false,sound:null}));
    q.phase='valve';q.bank=number;q.settled=0;q.stage=0;q.target=banks[0].side;q.pressure=banks[0].p;q.flow=1-q.pressure;
    const dominant=()=>banks.filter(x=>!x.settled).sort((a,b)=>b.p-a.p)[0];
    const telemetry=()=>{const current=banks.find(x=>x.side===q.target&&!x.settled)||dominant();q.target=current?.side??q.target;q.pressure=current?.p??0;q.flow=1-clamp(q.pressure,0,1);q.valves=banks.map(x=>({side:x.side,pressure:x.p,settled:x.settled}));};
    const pumps=sides.map((x,i)=>play('ep_waterpump',{...fixed(x,-2,.095,.25),loop:true,rate:.76+i*.12}));
    banks.forEach(x=>x.sound=play('ns5_water_steady',{...fixed(sides[x.side],-2,.3+x.p*.45,.28),loop:true,rate:.6+x.p*.55}));
    mode('epA-valve');S.aid=banks.length===1?'na_f06':'na_f07';
    let lastWarn=-99,releaseRequired=false,turn=null,turning=null,nextStroke=0,stroke=number;
    const releaseWheel=()=>{turn?.stop(.056);turn=null;turning=null;};
    const help=tacticalHelp(S.aid,holding=>{
      if(holding)releaseWheel();
      banks.forEach(x=>{if(!x.settled)x.sound.g=holding?.12:.26+x.p*.5;});
      pumps.forEach(x=>x.g=holding?.055:.13);
    });
    const drainRate=number===3?.108:number===1?.15:.123;
    const leak=number===3?(q.relief?.009:.017):number===4?.006:.009;
    const off=tick(dt=>{
      if(help.waiting()){telemetry();return;}
      const pressed=keys.map((k,i)=>held[k]?i:-1).filter(i=>i>=0);
      if(releaseRequired){if(!pressed.length){releaseRequired=false;q.phase='valve';const next=dominant();if(next)q.target=next.side;}telemetry();return;}
      const current=pressed.length===1?banks.find(x=>x.side===pressed[0]&&!x.settled):null;
      const t=now();
      if(current!==turning)releaseWheel();
      if(current){
        q.target=current.side;
        if(!turning||t>=nextStroke){
          // A short movement of the wheel, then the hand comes round
          // again. The jet remains audible between each of these pulls.
          turning=current;
          const effort=clamp(current.p,0,1);
          turn=fx('valve_turn'+(stroke++%3),{
            ...fixed(sides[current.side]*.48,-.84,.36+effort*.06,.115),
            rate:1.03-effort*.155,ref:4
          });
          nextStroke=t+.685+effort*.19+(stroke%3)*.044;
        }
      }
      // Independent valves may be drained in either order. Unattended live
      // pipes fill gently; closed pipes are physically isolated. No fatal timer.
      for(const x of banks){
        if(x.settled)continue;
        x.p=clamp(x.p+(x===current?-drainRate*soft():leak)*dt,0,1.10);
        const focused=current===x,mix=current?(focused?1.12:.64):1;
        x.sound.g=(.26+x.p*.5)*mix;
        if(!x.rateAt || t>=x.rateAt){x.sound.speed(.58+x.p*.57,.063);x.rateAt=t+.045;}
        pumps[x.side].g=(.13+x.p*.15)*(current&&!focused?.72:1);
      }
      const wrong=pressed.length>0&&!current;
      if(wrong&&t-lastWarn>2.6){
        lastWarn=t;q.errors++;
        fx('ep_valve_clunk',{...fixed(sides[pressed[0]]*.48,-.8,.53,.16),rate:.74});
      }
      if(current&&current.p<=.001&&!current.settled){
        current.p=0;current.settled=true;current.sound.stop(.14);pumps[current.side].g=.075;
        releaseWheel();
        fx('valve_bell',{...fixed(sides[current.side]*.48,-.84,.72,.085),ref:4,priority:'critical',invariant:true});
        q.settled++;q.stage=q.settled;q.done++;releaseRequired=true;q.phase='release';
      }
      telemetry();
    });
    try{await until(()=>banks.every(x=>x.settled)&&!releaseRequired);}
    finally{off();help.close();releaseWheel();banks.forEach(x=>x.sound?.stop(.16));pumps.forEach(x=>x.stop(.3));}
    mode('none');q.phase='bank-complete';await wait(.20);
  }
  async function flood(){
    initial('flood');event('flood.docket',false);event('flood.workerStory',false);event('flood.rescue',false);event('flood.relief',false);event('flood.inspectionCall',false);
    await stand([1.2,.58,2400,.13],[-7.5,7.5,-11.5,3],{high:5,wall:'brick',surface:'wet'});
    const flood=play('ep_flood_amb',{mode:'bed',loop:true,g:.29});
    const drip=play('lw_crypt',{x:-4,z:-8,loop:true,g:.26,wet:.7,ref:4});
    // A hard metal closure after the chase; a low, enclosed passage.
    fx('ep_hatch',{x:0,z:1.7,g:.93,wet:.55});await wait(.55);
    for(let i=0;i<4;i++){footstep(i%2?1:-1,{surface:'metal',g:1.0,wet:.5,rate:.97});await wait(.46);}
    api.later('na_f01',10);
    await gallery('f','ep_waterpump',[
      {id:'flood-pressure-chart',title:'The worker’s pressure chart',surveyTitle:'Clinking service bay',journal:'da_f_chart2',x:-6.7,z:-3.7,sound:'ep_valve_clunk',cadence:3.4,g:1.05,reward:'chart',reveal:async()=>{await voice('da_f_chart1');fx('ep_archive_paper',fixed(-.5,-.2,.4,.08));await voice('da_f_chart2');}},
      {id:'flood-relief-wheel',title:'The overflow relief wheel',surveyTitle:'Rushing water in an inspection passage',journal:'n3a_f_relief',x:-6.4,z:-9.8,sound:'ep_water_rise',cadence:7.8,g:.80,reward:'relief',
        reveal:async(f)=>{
          const rush=play('ep_water_rise',{x:f.x,z:f.z,loop:true,g:.9,ref:3,wet:.38});
          fx('ns3_wheel_ratchet',{x:f.x,z:f.z,g:.92,ref:3,wet:.27,invariant:true});await wait(.30);
          fx('ns3_sluice_release',{x:f.x,z:f.z,g:.82,ref:4,wet:.38,invariant:true});rush.speed(.62,.5);rush.fade(.06,.65);flood.fade(.24,.6);await wait(.65);rush.stop(.13);
          await voice('n3a_f_relief');event('flood.relief');
        }},
      {id:'flood-missing-names',title:'Names in the pipes',surveyTitle:'Chain in a side passage',journal:'na_f04',x:6.8,z:-7.6,sound:'chain',cadence:4.3,g:.95,
        reveal:async(f)=>{
          fx('pipe_script',{...fixed(.40,-.55,.58,.16),y:-.18});await wait(1.13);
          await voice('na_f04',null,.18);
          fx('pipe_worn',{...fixed(.23,-.64,.54,.13),y:.71});await wait(.82);
          await voice('na_f05',null,.13);await voice('n3a_f_marks');await demonstrateInspection(f.x,f.z);event('flood.inspectionCall');
          remember('flood-inspection-call','The old inspection call','n3a_f_marks');}}
    ]);
    // Tight proximity: the worker becomes audible beneath the rack;
    // there was no moral urgency during the optional search.
    await stand([.9,.35,4200,.05],[-7.5,7.5,-11.5,3],{high:3.4,wall:'brick',surface:'wet'});flood.fade(.14,.4);drip.fade(.1,.4);
    await sayN('f',4,{x:-1.3,z:-2.1,y:-1,g:1.4,ref:5,wet:.48},.07);
    await voice('na_f06',null,.015);
    // One real valve teaches the pitch and release bell immediately.
    await valveBank(1,[[0,.33]]);
    await stand([.9,.35,4200,.05],[-7.5,7.5,-11.5,3],{high:3.4,wall:'brick',surface:'wet'});await voice('na_f07');
    await valveBank(2,[[1,.55],[2,.62]]);
    // Stop and hear the human being first. He shouts; nobody trapped under a floor would do anything else.
    const below={x:-2.65,z:-2.15,y:-1.7,ref:5,wet:.26,mode:'poi'};
    flood.fade(.09,.3);
    await wait(1.4);await say('tw_1',{...below,g:1.5,occ:.35});await wait(.6);
    await voice('na_f08',{x:-1.1,z:-1.8,y:-1,g:1.35,wet:.32},.08);
    await voice('na_f09',null,.04);
    let next=now()+4.35,knocking=null,pair=1,help;
    const listen=tick(()=>{
      if(S.mode!=='choice')return;
      if(PB.focus>.15 || now()<PB.focusEnd){
        if(knocking){knocking.stop(.12);knocking=null;}
        next=Math.max(next,now()+1.25);return;
      }
      if(now()<next)return;
      knocking=play(pair%2?'v_tw_2':'v_tw_3',{...below,g:1.1,occ:.35,voiceLane:'ambient'});
      next=now()+7.24+(pair++%3)*1.19;
    });
    try{help=(await choose('Divert to lift the grating','Vent to clear the escape'))==='L';}
    finally{listen();knocking?.stop(.085);}
    w().help=help;
    flood.fade(.28,.3);
    if(help){
      // More live reservoirs are the genuine time/risk of solidarity.
      const relief=w().relief?.72:1;await valveBank(3,[[2,.74*relief],[0,.79*relief]]);
      fx('grate_lifting',{...below,g:1.12});await wait(1.62);
      fx('worker_air',{...below,x:-1.9,y:-.82,z:-1.42,g:.95,wet:.19});await wait(1.35);
      await voice('na_f11',{x:-2,z:-2.2,g:1.3,wet:.2},.26);event('flood.workerStory');event('flood.rescue');
    }else{
      // The vent is the quick way out, not an invisible moral penalty.
      await valveBank(3,[[1,.68*(w().relief?.72:1)]]);
      fx('vent_opening',{x:1.7,z:-1.4,y:-.3,g:.82,wet:.17,ref:4});await wait(1.58);
      await voice('na_f12',null,.15);
    }
    // A real interaction retrieves evidence on both routes; no passive clue
    // animation or inference that the original stolen papers are recovered.
    flood.fade(.09,.3);drip.fade(.05,.4);
    w().phase='docket';fx('ep_valve_clunk',fixed(.6,-1.1,.4,.12));await voice('na_f15',null,.025);
    mode('epA-docket');S.aid='na_f15';await until(()=>take('I'));mode('none');
    if(help){fx('ep_valve_clunk',fixed(.45,-.8,.44,.18));await wait(.18);}
    fx('ep_archive_paper',fixed(.5,-.6,.61,.06));await voice('na_f13',null,.15);event('flood.docket');w().docket=true;
    await voice('na_f14',null,.045);
    // All that water moving has been heard. Only now, with everything else done, does somebody come to see why.
    await quietCrossing({
      rects:[[-6.5,6.5,-25,2],[-11,-6,-19,-13],[6,11,-12,-6]],
      zones:[{name:'Low service bay',test:(x,z)=>Math.abs(x)>6.3,surface:'wet',stepWet:.5,room:[.7,.5,1900,.02]},{name:'Pump floor',test:()=>true,surface:'metal',stepWet:.4,room:[2.4,.6,2500,.06]}],
      start:{x:0,z:.6},goal:{x:-3,z:-23.6},sound:'ep_valve_clunk',
      posts:[{x:-4.5,z:-13},{x:4.8,z:-15}],cover:{sound:'ep_waterpump',x:4.5,z:-9,on:[4.8,6],off:[3,4.3],g:5.2},
      manners:['mutter_a','hum_a','radio_a'],inside:(x,z)=>z<-2.5&&z>-22.5,hint:'nr_cover_pump'});
    await stand([.9,.35,4200,.05],[-7.5,7.5,-11.5,3],{high:3.4,wall:'brick',surface:'wet'});
    if(w().chart)await voice('na_f_chart_use',null,.035);else await sayN('f',27,null,.015);
    await valveBank(4,w().chart?[[2,.72]]:[[1,.58],[2,.84]]);
    fx('ep_hatch',{x:0,z:-1,g:1,wet:.6});flood.stop(.65);drip.stop(.65);
    // Air and distance return: solidarity or uncertainty, then the next goal.
    await stand([.8,.18,6500,.03],[-7,7,-9,4],{high:6});const distant=play('ep_rail_amb',{x:2,z:-4,y:4,ref:7,mode:'world',g:.57,wet:.48});
    await wait(.827);await voice('na_f_station',{radio:true,g:1.09},.082);distant.stop(.27);w().phase='complete';
  }
  // Periodic traffic is simulated, not an invisible reflex timer. Three lanes have
  // separate approaches. Crossing is reversible only while you're at the platform.
  async function railCross(number,pattern,distance=.99,footway=false){
    const q=w();
    Object.assign(q,{phase:'rail',crossing:number,lane:1,progress:0,distance,footwayActive:footway});
    const cadence=footway?[22,18,22]:number===1?[18,19,20]:number===4?[13,15,17]:number===6?[17,18,19]:number===8?[13,14,16]:[14,16,18];
    const WARNING=1.6,FRONT=4,TAIL=9,CLEAR=9.65;
    const clocks=pattern.slice(),trains=[],rollers=[];
    const open=(c,i)=>(!footway||i===1)&&(c<WARNING||c>CLEAR);
    let signal=null,lastLane=-1,wasOpen=false,announced=-99;
    let hitAt=-99,stepAt=0,firstStep=0;
    // Many trains can move at once. A *signal* is addressed to the
    // listener on the selected platform only. Changing lane cancels it.
    const indicate=t=>{
      const i=q.lane,safe=q.safe[i];
      signal?.stop(.036);
      signal=fx(safe?'ep_valve_clunk':'ep_cross_signal',{
        ...fixed(sides[i]*(safe?.43:.68),safe?-.93:-1.81,safe?.75:.92,safe?.055:.103),
        invariant:true,priority:'critical',ref:5
      });
      lastLane=i;wasOpen=safe;announced=t;firstStep=t+.117;
      q.signal=safe?'clear':'wait';
    };
    // The leading axle passes the listener when the collision band opens.
    // After it goes by, the rest of the train still occupies the crossing.
    const updateTraffic=(i,c,helping)=>{
      if(c<WARNING||c>CLEAR){
        trains[i]?.stop(.23);rollers[i]?.stop(.16);
        trains[i]=rollers[i]=null;return;
      }
      const x=sides[i]*1.6,front=(c-FRONT)*(16/(FRONT-WARNING));
      const carriage=c<FRONT?front-1.6:c<=TAIL?-1.6+3.2*(c-FRONT)/(TAIL-FRONT):1.6+(c-TAIL)*12;
      const near=i===q.lane;
      // Never restart an approach from its beginning when entering a
      // crossing in the middle of a pass. The sample and train share time.
      if(!trains[i]){
        trains[i]=play('ep_train_pass',{x,z:front,y:.77,g:0,mode:'poi',ref:4.5,wet:.2,offset:c-WARNING});
        rollers[i]=play('ns4_train_roll',{x,z:carriage,y:-.72,g:0,mode:'poi',loop:true,ref:5,wet:.11,invariant:true});
      }
      const head=trains[i],body=rollers[i];
      head.z=front;body.z=carriage;
      head.g=(near?.91:.51)*(helping?.23:1);
      const arrival=clamp((c-WARNING)/(FRONT-WARNING),0,1);
      const tail=clamp((CLEAR-c)/(CLEAR-TAIL),0,1);
      body.g=(near?.84:.49)*(.59+.41*arrival)*tail*(helping?.19:1);
    };
    q.clocks=clocks.slice();q.safe=clocks.map(open);
    // Publish an already occupied crossing with its sound in the same
    // task, even if the first input precedes the next animation frame.
    clocks.forEach((c,i)=>{if(!footway||i===1)updateTraffic(i,c,false);});
    mode(footway?'epA-footway':'epA-rail');S.aid=footway?'na_r_foot_aid':'na_r01';
    indicate(now());
    const help=tacticalHelp(S.aid,holding=>{
      if(holding){signal?.stop(.045);q.signal=null;}
      // A train may have passed during the words. Always give the current
      // signal again, then wait for a fresh input.
      lastLane=-1;
    });
    const off=tick((dt,t)=>{
      const helping=help.waiting(),p=helping?null:take('LR');
      if(p){
        const lane=clamp(q.lane+(p.k==='L'?-1:1),0,2);
        if(footway||lane===q.lane)me_('no',.16);
        else q.lane=lane;
      }
      for(let i=0;i<3;i++){
        if(footway&&i!==1)continue;
        clocks[i]=(clocks[i]+dt)%cadence[i];
        updateTraffic(i,clocks[i],helping);
      }
      q.clocks=clocks.slice();q.safe=clocks.map(open);
      if(helping)return;
      const safe=q.safe[q.lane],c=clocks[q.lane];
      // A low reminder after a long wait must leave enough time to start.
      const rest=safe&&!held.F&&t-announced>4.25&&c>CLEAR&&cadence[q.lane]-c>1.05;
      if(q.lane!==lastLane||wasOpen!==safe||rest)indicate(t);
      if(!held.F)return;
      if(!safe){
        // A switch onto an occupied line needs a reaction window too.
        // Never punish a latched control over and over for one press.
        if(c>=FRONT&&c<=TAIL&&t-announced>.94&&t-hitAt>2.2){
          hitAt=t;q.errors++;q.progress=stepAt=0;
          clearInput();me_('bump',.65);
          fx('ep_platform_creak',{...fixed(0,-.6,.56,.13),rate:1.13});
        }
        return;
      }
      if(t-hitAt<1.4)return;
      q.progress+=dt*(number===1?.155:.136)*soft();
      if(t>=firstStep&&q.progress>=stepAt){
        stepAt=q.progress+.067;q.foot=-(q.foot||1);
        footstep(q.foot,{surface:footway?'metal':'grit',g:.94,wet:footway?.23:.08});
      }
    });
    try{await until(()=>q.progress>=distance);}
    finally{
      off();help.close();signal?.stop(.08);
      trains.forEach(s=>s?.stop(.35));rollers.forEach(s=>s?.stop(.25));
    }
    q.done++;mode('none');q.phase='island';me_('good',.31);await wait(.35);
  }
  async function rail(){
    initial('rail');event('rail.delivery',false);event('rail.lanternToken',false);event('rail.footway',false);event('rail.parcel',false);event('rail.serviceWire',false);
    // Enormous industrial horizon: trains travel far to near, station PA
    // high above, voices from an open platform. No long explanatory corridor.
    await stand([2.1,.36,6200,.08],[-14,14,-30,40],{high:13,wall:'brick'});
    const amb=play('ep_rail_amb',{mode:'bed',loop:true,g:.25});
    const bustle=play('market',{x:10,z:-12,loop:true,g:.20,wet:.28});
    fx('ep_train_pass',{x:-10,z:-24,g:.78,ref:8,wet:.48});await wait(.42);
    await wait(5);await voice('na_r01');bustle.fade(.06,.3);
    // First crossing is a short successful application of the cue.
    await railCross(1,[.5,10.5,1.1],.47);await voice('na_r02',null,.025);
    await railCross(2,[10.5,1.71,10.3],.92);
    // Great station becomes a small, unhurried human island. The player
    // chooses whether to explore, and the entry to the courier is deliberate.
    amb.fade(.11,.3);bustle.fade(.30,.4);
    await wait(.9);
    fx('paper_fare0',{x:-7.06,z:-3.04,g:.88,ref:5,mode:'world',wet:.22});await wait(.32);
    await gallery('r','ep_clockwork',[
      {id:'rail-footway-map',title:'The forgotten footway',surveyTitle:'Rustling ticket alcove',journal:'na_r04',x:-9.6,z:-3.6,sound:'ep_archive_paper',cadence:2.65,g:1.28,reward:'footway',reveal:async(f)=>{fx('ep_archive_paper',{x:f.x,z:f.z,g:1.1,ref:3,wet:.1,mode:'poi'});await wait(1);await voice('na_r04');}},
      {id:'rail-lost-whistle',title:'The lost passenger whistle',surveyTitle:'Creaking lost-property bench',journal:'na_r_return',x:9.5,z:-7.4,sound:'ep_platform_creak',cadence:3.1,g:1.08,reveal:async(f)=>{fx('whistle',fixed(.65,-1,.23,.08));await wait(.95);await voice('na_r_return');}},
      {id:'rail-inspection-handset',title:'The old inspection line',surveyTitle:'A rhythmic clank in the covered spur',journal:'n3a_r_wire',x:-10.0,z:-13.55,inspection:true,g:1.12,
        reveal:async(f)=>{
          const earlier=!!store.get('epic.flood.inspectionCall',false);
          await demonstrateInspection(f.x,f.z);await voice(earlier?'n3a_r_wire_known':'n3a_r_wire_unknown');
          fx('tick',fixed(-.5,-.6,.38,.015));await voice('n3a_r_wire');event('rail.serviceWire');
        }}
    ]);
    await stand([.82,.24,5400,.05],[-5,5,-13.8,3],{high:4.5,wall:'brick'});
    await voice('na_r06',{fix:true,x:-.87,z:-1.5,g:1.25,wet:.12},.14);await voice('na_r07',null,.015);
    const parcel=(await choose('Carry the medicine','Leave it with the courier'))==='L';w().parcel=parcel;event('rail.parcel',parcel);
    await voice(parcel?'na_r_tin':'epar17',{fix:true,x:-.8,z:-1.45,g:1.14,wet:.09},.12);
    if(parcel){
      fx('medicine_tin0',fixed(-.7,-.5,.78,.06));
      await wait(.49);
    }else{
      // He has not simply disappeared when you say no.
      for(const [j,x] of [-.94,-.12,.67,1.36,2.16].entries()){
        fx('platform_step0',{x,z:-1.23-.53*j,y:-1.4,ref:3,mode:'poi',g:.619-.06*j,rate:.91,wet:.19});
        if(j===2)fx('medicine_tin0',{x,z:-2.29,g:.48,y:-.63,mode:'poi',wet:.19});
        await wait(.31);
      }
    }
    let footway=false;
    if(w().footway){
      await voice('na_r05',null,.02);
      footway=(await choose('Take the narrow footway','Use the public platform'))==='L';
      w().usedFootway=footway;event('rail.footway',footway);
    }
    // Two actual routes from the discovered map. The narrow service walk
    // crosses only one line (no sidestep), a shorter but still audible timing task.
    if(footway){
      await stand([.62,.18,5400,.035],[-14,14,-30,40],{high:4,wall:'brick'});amb.fade(.16,.3);bustle.fade(.04,.35);
      await railCross(4,[.6,7.73,.9],.68,true);
    }else{
      await stand([1.62,.38,4700,.09],[-14,14,-30,40],{high:9,wall:'brick'});bustle.fade(.09,.35);amb.fade(.30,.3);
      await railCross(4,[.6,2.43,10.4],1.12);
    }
    if(parcel){
      await stand([1.42,.39,4900,.08],[-14,14,-30,40],{high:7,wall:'metal'});amb.fade(.29,.25);await railCross(6,[10.3,4.32,1.72],.85);
    }
    await platformFour(parcel);
    if(parcel){fx('medicine_tin0',{x:-1.59,z:-2.37,y:-.39,g:.52,mode:'poi',wet:.23});await wait(.8);}
    // The last platform. The trains were the danger. Now they are the only thing hiding you.
    amb.fade(.32,.3);
    await quietCrossing({
      rects:[[-5,5,-30,2],[-10,-4.5,-17,-11],[4.5,9,-24,-18]],
      zones:[{name:'Covered ticket bay',test:x=>Math.abs(x)>4.8,surface:'wood',stepWet:.12,room:[.34,.12,3000,.014]},{name:'Open platform',test:()=>true,surface:'stone',stepWet:.14,room:[2.0,.39,5600,.09]}],
      start:{x:0,z:.6},goal:{x:2.6,z:-28.4},sound:'ep_platform_creak',soundGain:1.4,
      posts:[{x:-3.4,z:-13},{x:3.4,z:-20}],cover:{sound:'ns4_train_roll',end:'ep_cross_signal',x:-8,z:-15,on:[5,6.5],off:[3.2,4.6],g:2.2},
      manners:['hum_a'],inside:(x,z)=>z<-3&&z>-27,hint:'nr_cover_train'});
    // Final rail noise recedes underfoot, and the distant market becomes
    // the next goal rather than another station exposition.
    amb.fade(.06,.5);bustle.fade(.06,.5);await stand([1.7,.48,3300,.12],[-14,14,-30,6],{high:8,wall:'brick'});
    amb.stop(.65);bustle.fade(.38,.52);
    await wait(1.1);await voice('na_r10',null,.12);bustle.stop(.44);w().phase='complete';
  }
  // The receiver is a three-position switch. Each wrong position
  // can carry a real dispatch. They fall away when the dial moves.
  const tuneNotes=['chime0','chime1','chime2'];
  async function hearCall(seq,round,assisted=false){
    const q=w();q.round=round;q.pattern=seq.slice();q.phase='call';q.heard=0;mode('none');
    // The first transmission comes from the radio. On request the
    // matching key also gives the pitch a direction, at a slower pace.
    for(let j=0;j<seq.length;j++){
      const position=assisted?sides[seq[j]]*.36:0;
      const note=fx(tuneNotes[seq[j]],{...fixed(position,-1,assisted?.93:.84,.04),invariant:true});
      q.heard=j+1;
      await wait(assisted?.78:.62);note.stop(.12);await wait(assisted?.26:.20);
    }
  }
  async function intercept(round,channel,{start=1,brief=null,known=false,call=null}={}){
    const q=w();Object.assign(q,{phase:'tune',round,correctChannel:channel,channel:start,lock:0,retainer:0});
    q.overheard ||= [];
    const noise=play('ep_comms_static',{...fixed(0,-1,.51,.042),loop:true,priority:'critical'});
    const intel=play('ns6_radio_carrier',{...fixed(0,-1.12,.064,.035),loop:true,priority:'critical'});
    const other=round===1?[null,4,5]:[9,10,null];
    let due=now()+1.55,dispatch=null,record=null;
    function finishDispatch(){
      if(record!==null&&dispatch&&now()>=dispatch.voiceEnd-.04&&!dispatch.stopping){
        if(!q.overheard.includes(record)){
          q.overheard.push(record);
          if(record===9)remember('listen-east-order','The order at the east arch',line('l',9));
        }
      }
      record=null;dispatch=null;
    }
    function interrupt(){
      if(dispatch&&!dispatch.dead)dispatch.stop(.046);
      dispatch=null;record=null;due=now()+1.41;
    }
    mode('epA-tune');S.aid='na_l02';
    const help=tacticalHelp(S.aid,holding=>{
      if(holding){
        interrupt();PB.zoomOn=false;noise.g=.026;intel.g=.035;
      }else due=now()+1.36;
    });
    const off=tick((dt,t)=>{
      if(help.waiting())return;
      if(dispatch&&t>=dispatch.voiceEnd-.04)finishDispatch();
      const p=take('LR');
      if(p){
        const v=p.k==='L'?-1:1,next=clamp(q.channel+v,0,2);
        if(next===q.channel)fx('no',fixed(v*.73,-.82,.31,.025));
        else{
          interrupt();q.channel=next;
          const at=sides[next]*.227;
          fx(v<0?'tuner0':'tuner1',fixed(at,-.86,.62,.021));
          q.lock=0;q.retainer=0;
        }
      }
      const fit=q.channel===channel,station=other[q.channel];
      if(!fit&&!dispatch&&station&&!q.overheard.includes(station)&&t>due&&PB.focus<.21){
        const s=bark(line('l',station),{...fixed(sides[q.channel]*.26,-1.08,1.01,.048),radio:true});
        if(s?.dur){record=station;dispatch=s;due=t+s.dur+2;}
      }
      q.lock=clamp(q.lock+(fit&&held.Z?(known?.5:.33)*soft():-.18)*dt,0,1);
      PB.zoomOn=!!held.Z;
      // Both sources pass through actual positional gain nodes. In
      // particular the static can die away without holding Listen.
      noise.x=sides[q.channel]*.15;
      noise.g=fit?.029*(1-q.lock*.9):dispatch?.068:.51;
      intel.x=fit?0:Math.sign(channel-q.channel)*.84;
      intel.g=fit?.29-.16*q.lock:dispatch?.033:.074;
      const tooth=q.lock>.69?2:q.lock>.31?1:0;
      if(tooth>q.retainer){
        fx('radio_catch',{...fixed(.13,-.68,.312,.03),rate:tooth===1?.92:1.16});
        q.retainer=tooth;
      }else if(q.lock<.19)q.retainer=0;
    });
    try{await until(()=>q.lock>=1);}finally{
      off();help.close();interrupt();noise.stop(.12);intel.stop(.18);PB.zoomOn=false;
    }
    mode('none');fx('radio_open',fixed(0,-.75,.39,.034));q.done++;await wait(.395);
    if(brief)await voice(brief,{fix:true,x:sides[channel]*.31,z:-1.06,g:1.14,wet:.031,radio:true},.06);
    if(call){await hearCall(call,round);q.calls ||= {};q.calls[round]=call.slice();}
    fx('radio_cut',fixed(0,-.78,.35,.04));await wait(.294);
  }
  async function answerCall(sourceRound,round){
    const q=w(),seq=q.calls?.[sourceRound];if(!seq)throw Error('No intercepted call');
    q.round=round;q.pattern=seq.slice();
    // The learned call is the evidence. Repeat and failed attempts
    // always replay the actual call picked up at the receiver.
    let shouldReplay=false;
    for(;;){
      if(shouldReplay)await hearCall(seq,round,true);
      mode('epA-bells');S.aid='na_l05';q.phase='answer';q.answered=0;
      let success=true,replay=false,feedback=null;
      S.replayAction=()=>{replay=true;};
      for(let j=0;j<seq.length;j++){
        const v=await until(()=>replay?{replay:true}:take('LMR'));if(v.replay)break;
        const key=keys.indexOf(v.k);
        if(key!==seq[j])success=false;
        q.answered=j+1;feedback?.stop(.065);
        feedback=fx(tuneNotes[key],{...fixed(sides[key]*.34,-.87,.56,.037),invariant:true});
        // Short touch/staccato input should be heard. The next press
        // can queue, but cannot silence this one before it has sounded.
        await wait(.119);
      }
      S.replayAction=null;mode('none');
      if(replay){feedback?.stop(.09);shouldReplay=true;continue;}
      await wait(.216);feedback?.stop(.145);await wait(.109);
      if(success){q.done++;fx('radio_catch',fixed(.37,-.86,.56,.055));break;}
      q.errors++;await sayN('l',17,null,.02);shouldReplay=true;
    }
  }
  async function arch(number,dist,first=false){
    if(first){
      // A short, noninteractive patrol departure; the safe window starts
      // only after the whispered line, so speech never consumes it.
      const right={mode:'poi',x:4.11,z:-1.78,y:-1.23,g:.92,ref:4.7,wet:.28};
      fx('boot2',right);await wait(.47);
      fx('boot3',{...right,x:4.33,z:-2.43,g:.71,wet:.4});await wait(.44);
      fx('boot4',{...right,x:4.22,z:-3.11,g:.39,wet:.57});await wait(.31);
      await voice('na_l_call',{fix:true,x:.6,z:-1.4,g:1.05,wet:.1},.01);
    }
    w().phase='arch';w().gate=number;w().progress=0;w().safe=false;w().patrolReturning=false;
    let cycle=first?7.02:5.1,lastGuard=-9,lastPatrol=-9,patrolStep=0,previousSafe=false,previousReturn=false;
    mode('epA-arch');S.aid='na_l_arch_aid';const help=tacticalHelp(S.aid);
    // Leave a moment to react to the last call, even on Sharp. A second
    // crossing still requires us to let a different guard pass first.
    const boots={x:4,z:-2,g:.33},stride=.175*soft(),own=manner(boots,['hum_a'],{reach:24,first:.5});   // he hums, so his steps are never taken for yours
    let footIn=.0,side=w().foot||1;
    const off=tick((dt,t)=>{
      if(help.waiting()){
        lastGuard+=dt;lastPatrol=t-.54;
        return;
      }
      cycle=(cycle+dt)%16;
      // The patrol makes a wide arc round the guard post. When walking fades, safe.
      // The far part of the loop is behind the gate. The return
      // comes back past its left post before crossing the listener.
      const u=(cycle-2)/16*Math.PI*2;
      boots.x=4.37*Math.sin(u);boots.z=-1.12-7.84*Math.exp(-Math.pow((cycle-10)/2.82,2));
      const safe=cycle>7&&cycle<13,returning=cycle>=12.28&&cycle<13;
      // Returning steps become distinct 0.72 seconds BEFORE the player must
      // stop, rather than after the hidden timer has already turned unsafe.
      boots.g=safe&&!returning?.235:.95;
      if(returning&&!previousReturn)fx('warden_turn',{...boots,g:.84,ref:5.2,wet:.17,mode:'poi'});
      if(safe&&!previousSafe)fx('warden_keys0',{...boots,g:.28,ref:3.9,wet:.47,mode:'poi'});
      if(t-lastPatrol>.52||((safe&&!previousSafe||returning&&!previousReturn)&&t-lastPatrol>.16)){lastPatrol=t;
        fx('boot'+(patrolStep++%5),{...boots,y:-1.21,wet:safe&&!returning?.62:.23,mode:'poi',ref:4.6});
        if(patrolStep%3===2&&!safe)fx('warden_keys1',{...boots,g:.54,y:-.25,wet:.18,mode:'poi',ref:4.3});
      }
      own.tick(t);previousSafe=safe;previousReturn=returning;w().safe=safe;w().patrolReturning=returning;w().cycle=cycle;
      if(held.F&&w().safe){
        w().progress+=dt*stride;footIn-=dt;
        if(footIn<=0){
          w().foot=side=-side;footIn=side<0?.506:.552;
          footstep(side,{surface:'stone',g:returning?.57:.79,wet:.18});
        }
      }else if(held.F&&t-lastGuard>2.8){
        lastGuard=t;clearInput();w().errors++;w().progress=Math.max(0,w().progress-.35);
        fx('ep_shutter',{x:1,z:-4,g:.55,wet:.4});me_('no',.23);
      }
    });
    try{await until(()=>w().progress>=dist);}finally{off();own.stop();help.close();}
    mode('none');w().done++;me_('good',.34);
  }
  async function listen(){
    initial('listen');event('listening.dispatch',false);event('listening.womanEscaped',false);event('listening.givePass',false);event('listening.usedWire',false);event('listening.bench',false);
    const booth=()=>stand([1.25,.48,2600,.12],[-5,6.5,-7,3],{high:4.5,wall:'brick'});await booth();
    const room=play('ep_factory',{mode:'bed',loop:true,g:.085});
    const rattle=play('ep_clockwork',{x:5,z:-5,loop:true,g:.13,wet:.5});
    // Get the receiver into the player's hands. The two wardens can
    // now be overheard on their own channels while turning the dial.
    await wait(6);await voice('na_l01',null,.06);
    rattle.fade(.045,.3);room.fade(.035,.35);
    const token=!!store.get('epic.rail.lanternToken',false);w().token=token;
    if(token){
      fx('lantern_token',fixed(-.26,-.51,.66,.047));await wait(.41);
      await voice('na_l12',null,.035);
    }
    await voice('na_l02',null,.02);
    await intercept(1,0,{start:1,known:token,brief:'na_l03',call:[2,0,1]});
    event('listening.dispatch');w().dispatch=true;
    await voice('na_l05',null,.02);await answerCall(1,1);
    // Recognition arrives only after the player has reproduced the call,
    // never talking over the pattern.
    await voice('na_l04',null,.24);
    let wired=false;
    if(store.get('epic.rail.serviceWire',false)){
      // This knowledge opens an optional, physically reachable receiver nook.
      // Interact with the ordinary receiver to use the usual tune route;
      // nothing compels a player to investigate the other branch.
      const selected=await gallery('l','ep_comms_static',[
        {id:'listen-wired-receiver',title:'The inspection wire',surveyTitle:'Knocks from a little receiver bay',x:-5.15,z:-2.55,inspection:true,g:.85,
          nearLine:'n3a_l_wire_gate',select:'wire',reveal:async(f)=>{
            fx('radio_jack',{x:f.x,z:f.z,g:.78,ref:3,wet:.058});await wait(.45);await voice('n3a_l_wire_use');
          }}
      ]);
      wired=selected==='wire';await booth();
    }
    if(wired){
      // A wired jack is already on the guard channel; hear and retain the
      // actual dispatch/call. This replaces tuning only, never the answer.
      const q=w();q.wired=true;q.round=2;q.done++;event('listening.usedWire');
      await voice('na_l06',{fix:true,x:.6,z:-1.3,g:1.18,wet:.035,radio:true},.065);
      const call=[2,1,0];await hearCall(call,2);q.calls ||= {};q.calls[2]=call.slice();
    }else await intercept(2,2,{brief:'na_l06',call:[2,1,0]});
    await voice('da_l_quiet',null,.07);{const g=[room.g,rattle.g];room.fade(.008,.2);rattle.fade(.004,.2);await wait(1.25);room.fade(g[0],.5);rattle.fade(g[1],.5);}
    await voice('na_l07',null,.025);
    await sayN('l',15,{x:1,z:-3,g:1.18,wet:.21},.01);
    // Real arch challenge is now a countersign, not yet another tuning round.
    await answerCall(2,4);
    fx('ep_shutter',{x:0,z:-2,g:.76,wet:.27});await wait(.22);
    await stand([.62,.15,5200,.03],[-5.5,6,-7,3],{high:3,surface:'wood'});room.fade(.019,.35);rattle.fade(.023,.4);
    // She always gets to say what happened to her daughter. Whether
    // to leave the queue, sit with her and ask is up to the listener.
    await voice('na_l_bench',{x:.4,z:-2,g:1.12,wet:.11},.08);
    fx('queue_bench',{x:-3.9,z:-1.36,ref:5.8,mode:'poi',g:.95,wet:.11});await wait(.51);
    await sayN('l',20,{x:-3.9,z:-1.36,g:1.32,ref:7.6,wet:.106},.12);
    await gallery('bench','blank_pass',[
      {id:'listen-bench',title:'The girl who counted bells',surveyTitle:'Someone sitting on a bench',
       journal:'da_l_daughter',x:-4.12,z:-1.62,g:.84,cadence:4.03,sound:'queue_bench',nearLine:'lw_nearPerson',
       reveal:async f=>{
         event('listening.bench',true);
         const pos={x:f.x,z:f.z,g:1.17,ref:3.5,wet:.063};
         await countBells(f);await voice('da_l_daughter',pos,.21);await sayN('l',21,null,.11);await sayN('l',22,pos,.68);
       }}
    ]);
    await stand([.62,.15,5200,.03],[-5.5,6,-7,3],{high:3,surface:'wood'});fx('ep_archive_paper',fixed(.34,-.75,.57,.06));await wait(.9);await voice('na_l_pass_offer',null,.6);await voice('na_l08',null,.02);
    const pass=(await choose('Give her the pass','Keep the pass'))==='L';w().pass=pass;event('listening.givePass',pass);
    await stand([1.45,.46,3000,.09],[-6,7,-11,3],{high:7});
    if(pass){
      fx('queue_brass0',fixed(-1.2,-1.38,.54,.071));await wait(.25);
      await sayN('l',25,{x:-1.1,z:-1.7,g:1.2,wet:.10},.18);
      fx('ep_archive_paper',fixed(-1,-.7,.52,.09));await voice('na_l_arch',{fix:true,x:.63,z:-1.32,g:1.21,wet:.119});await arch(1,.62,true);
      // Hear her go through in front of you. The paper and light
      // shoes leave by the left-hand arch as the archivist answers.
      fx('step2',{x:-1.12,z:-1.25,g:.63,mode:'poi',wet:.19});await wait(.394);
      fx('step4',{x:-1.72,z:-2.71,g:.59,mode:'poi',wet:.25});await wait(.382);
      fx('step0',{x:-2.34,z:-4,g:.52,mode:'poi',wet:.37});await wait(.32);
      fx('queue_brass0',{x:-2.31,z:-4.27,y:-.55,g:.51,mode:'poi',wet:.25});
      await voice('na_l_out',{x:.61,z:-1.29,g:1.14,wet:.11},.08);event('listening.womanEscaped');
    }else{
      const beside={x:-1.1,z:-1.7,g:1.13,wet:.09};
      if(w().foundGallery.includes('listen-bench')){
        // Having talked this through, she stays where her daughter can find her.
        await sayN('l',26,beside,.43);
        fx('queue_bench',{...beside,g:.49,wet:.13});await wait(.47);
        fx('queue_brass0',{...beside,y:-.54,g:.38,mode:'poi'});await wait(.45);
      }else{
        await voice('na_l_queue',beside,.28);
        fx('queue_bench',{...beside,g:.42,wet:.14});await wait(.32);
        fx('step3',{x:-.51,z:-1.94,g:.65,mode:'poi',wet:.15});await wait(.45);
        fx('step2',{x:.58,z:-2.84,g:.57,mode:'poi',wet:.23});await wait(.45);
        fx('step1',{x:1.93,z:-3.62,g:.56,mode:'poi',wet:.3});await wait(.36);
        fx('queue_brass0',{x:2.41,z:-3.99,y:-.51,g:.51,mode:'poi',wet:.28});
        fx('paper_fare0',{x:3.77,z:-5.43,y:-.33,g:.54,mode:'world',wet:.32});
      }
      await wait(.337);
      // Keeping the pass yields the direct opening; no second service arch.
      fx('ep_archive_paper',fixed(.5,-.7,.46,.08));fx('ep_shutter',{x:0,z:-1.5,g:.48,wet:.17});await voice('na_l_arch',{fix:true,x:.63,z:-1.32,g:1.21,wet:.119},.05);
    }
    await arch(4,.73,!pass);
    room.stop(.55);rattle.stop(.45);
    // Out through the arches to the church, with nobody talking. The goods train runs behind the wall and covers you.
    if(S.world)S.world.part='a';
    await quietCrossing({
      rects:[[-1.7,1.7,-9,2],[-9,3,-15,-8],[-9,-4.5,-31,-14],[-6,5,-38,-29.5]],
      zones:[{name:'East arch',test:(x,z)=>z>-8.5,surface:'stone',stepWet:.3,wall:'brick',room:[.6,.3,2100,.014]},{name:'Covered walk',test:(x,z)=>z>-29.5,surface:'stone',stepWet:.5,room:[1.5,.42,3300,.03]},{name:'Church yard',test:()=>true,surface:'grit',stepWet:.05,open:'wood',high:11,trees:.07,wall:'wood',room:[.3,.06,7000,.01]}],
      rain:.5,start:{x:0,z:.8},goal:{x:3.2,z:-35.6},sound:'ep_bell_air',soundGain:1.5,every:4.6,
      posts:[{x:-7.6,z:-13},{x:-6,z:-20},{x:-7.4,z:-27},{x:-6,z:-20}],cover:{sound:'ns4_train_roll',end:'ep_cross_signal',x:-13,z:-20,on:[5,6.4],off:[3.4,4.6],g:2},
      manners:['mutter_b','hum_b','radio_b'],inside:(x,z)=>z<-7&&z>-30,hint:null});
    // Let the last sound of the arch carry into Lantern House.
    w().phase='complete';
  }
  const QUIET=['bolt_toss','lw_throw','warden_turn','warden_keys0','warden_keys1','warden_keys2','pipe_close','catch_breath','grab','slap0','boot0','boot1','boot2','boot3','boot4'];
  return{chapters:[
    {id:'epA-flood',after:1,name:'The Floodline',need:()=>['pipe_script','pipe_worn',...V('tw_1','tw_2','tw_3',...calls('f',4,27),/^da_f_/,/^na_f/,/^n3a_f_/,/^h[lrbf]$/,'da_near','dr_flood_gate','nr_cover_pump','nr_cover_stone','nr_watch_listen','nr_watch_there','nr_watch_reset'),...QUIET,'ep_rail_amb','ep_waterpump','ep_archive_paper','chain','tick','no','bump','zin','zout','step0','step1','step2','step3','step4','ep_valve_clunk','ep_flood_amb','ep_water_rise','ns5_water_steady','ep_hatch','lw_crypt','drip0','ns3_wheel_ratchet','ns3_sluice_release','valve_turn0','valve_turn1','valve_turn2','valve_bell','worker_knock0','worker_knock1','grate_lifting','worker_air','vent_opening','ok'],go:flood},
    {id:'epA-rail',after:1,name:'The last train',need:()=>[...V(...calls('r',17),/^na_r(?!0[89]$|_counter$)/,/^n3a_r_/,/^h[lrbf]$/,'da_near','dr_rail_gate','nr_rail_token','nr_cover_train','nr_cover_stone','nr_watch_listen','nr_watch_there','nr_watch_reset'),...QUIET,'platform_step0','paper_fare0','medicine_tin0','medicine_tin1','medicine_tin0','lantern_token','queue_cough0','queue_cough1','ep_rail_amb','ep_clockwork','ep_valve_clunk','medicine_tin0','medicine_tin1','whistle','no','zin','zout','step0','step1','step2','step3','step4','ep_train_pass','ns4_train_roll','ep_cross_signal','ep_platform_creak','market','boot0','boot1','boot2','boot3','boot4','tick','good','bump','ok','ep_archive_paper'],go:rail},
    {id:'epA-listen',after:3,name:'The listening post',need:()=>[...QUIET,...mannerClips('hum_a'),'ns4_train_roll','ep_cross_signal','ep_bell_air',...V('db_near','nr_cover_stone','nr_watch_listen','nr_watch_there','nr_watch_reset',...calls('l',4,5,9,10,15,17,20,21,22,25,26),/^da_l_/,/^na_l/,/^n3a_l_/,/^h[lrbf]$/,'da_near','lw_nearPerson'),
      'queue_brass0','queue_turn','queue_count0','queue_count1','paper_fare0','lantern_token','radio_catch','radio_open','radio_cut','radio_jack','blank_pass','queue_bench','tuner0','tuner1','warden_turn','warden_keys0','warden_keys1','ep_factory','ep_valve_clunk','tick','zin','zout','bump','no','ep_clockwork','ep_comms_static','ep_bell_air','ns6_radio_carrier','ep_shutter','ep_archive_paper','chime0','chime1','chime2','boot0','boot1','boot2','boot3','boot4','step0','step1','step2','step3','step4','dial','ok','good'],go:listen},
  ]};
});
