'use strict';
PB.epicParts ||= [];
PB.epicParts.push(api=>{
  const {PB,S,store,mode,held,take,registerMode,clearInput,say,bark,play,fx,footstep,me_,put,tick,wait,until,choose,clamp,V,soft,acousticMap,navigateMap,routeCue,rel,setConfirmGoal,confirmArrival}=api;
  const keys=['L','M','R'], sides=[-3,0,3], now=PB.now;
  const line=(c,n)=>'epa'+c+String(n).padStart(2,'0');
  const sayN=(c,n,pos,gap=.08)=>say(line(c,n),pos,{gap});
  const dialogue=async(c,seq)=>{for(const n of seq) await sayN(c,n);};
  const w=()=>S.world;
  const event=(k,v=true)=>store.set('epic.'+k,v);
  const aid=(c,n)=>S.aid=line(c,n);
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
  // Genuine free movement in a safe gallery. The objective stays audible
  // where it belongs; optional sounds are spatially distinct, never mandatory.
  // Repeat points toward the exit; interaction only works with a nearby find.
  async function gallery(which,exitSound,features){
    const world=w(),flood=which==='f',wired=which==='l';
    const goal={x:0,z:flood?-10.3:wired?-2.7:-12.0,listen:false};
    // Real alternative loops return to the principal route. The overflow
    // inspection corridor and station's covered service spur are distinct
    // material places, not teleporting reward markers. The receiver alcove
    // is compact, with the principal receiver a few steps straight ahead.
    const rects=flood?[[-2,2,-1.6,2.5],[-1.55,1.55,-11.8,.2],[-7.8,-1.0,-5.8,-1.9],[1,7.8,-9.4,-5.9],
      [-7.8,-5.0,-11.5,-4.8],[-7.8,-.7,-11.1,-8.15]]:
      wired?[[-2,2,-4.5,2],[-6.3,-1.0,-3.8,.4]]:
      [[-5,5,-13.8,3],[-12,-4.5,-8.2,1.1],[4.5,12,-12.1,-3.1],[-12,-8,-13.8,-6.5],[-12,-4.0,-15.2,-11.8]];
    const zones=flood?[
      {name:'Overflow inspection passage',test:(x,z)=>x<-2&&z<-5.8,stepWet:.56,rate:.81,room:[.77,.60,1850,.10]},
      {name:'Low service bay',test:(x,z)=>Math.abs(x)>1.53,stepWet:.49,rate:.88,room:[1.0,.54,2500,.12]},
      {name:'Narrow sluice walkway',test:()=>true,stepWet:.34,rate:.93,room:[1.35,.58,2700,.10]}]:
      wired?[{name:'Lined receiver recess',test:(x,z)=>x<-1.9,stepWet:.07,rate:.86,room:[.38,.09,4100,.025]},
        {name:'A quiet listening booth',test:()=>true,stepWet:.16,rate:.89,room:[.66,.23,3200,.04]}]:[
      {name:'Covered maintenance spur',test:(x,z)=>x<-5&&z<-8.1,stepWet:.28,rate:.91,room:[1.25,.35,3000,.07]},
      {name:'Covered ticket bay',test:(x,z)=>Math.abs(x)>4.95,stepWet:.18,rate:1,room:[.62,.17,5700,.04]},
      {name:'Open station island',test:()=>true,stepWet:.10,rate:1.04,room:[2.1,.34,5700,.08]}];
    const map=acousticMap(rects,zones);
    put(0,.8,0);PB.map=map;world.phase='gallery';world.gallery=which;world.near=null;
    world.landmarks=features.map(f=>({id:f.id,x:f.x,z:f.z}));world.foundGallery=[];
    S.surveyLandmarks=features.map(f=>({id:f.id,title:f.surveyTitle||'Sound in side bay',x:f.x,z:f.z,found:false}));
    const exitGain=flood?1.18:wired?.38:.95;
    const exit=play(exitSound,{x:goal.x,z:goal.z,loop:true,mode:'poi',g:exitGain,ref:wired?2.6:3.8,wet:wired?.12:.23});
    // One-shot landmarks have a clear irregular cadence and never imitate
    // a gameplay warning. Their actual positions remain stable throughout.
    let exploring=false, nearPrompt=-99, nearWas=null, exitRattleAt=now()+.6, nearVoice=null,markersPaused=false;
    const due=features.map((_,i)=>now()+.35+i*.72),stages=features.map(()=>0),signalSources=new Set(),markerSources=new Set();
    const stopMarkers=()=>{for(const a of signalSources)a.stop(.06);for(const a of markerSources)if(!a.dead)a.stop(.14);signalSources.clear();markerSources.clear();};
    const stopHint=()=>{nearVoice?.stop(.07);nearVoice=null;};
    const hint=id=>{stopHint();stopMarkers();nearVoice=bark(id);features.forEach((f,i)=>{if(f.inspection){stages[i]=0;due[i]=now()+nearVoice.dur+.18;}else due[i]=Math.max(due[i],now()+nearVoice.dur+.10+i*.2);});};
    const move=navigateMap(map,{free:()=>exploring,speed:wired?2.5:3.25,stepGain:wired?.22:.29,onZone:z=>{world.area=z?.name;if(z?.room)PB.setRoom(...z.room);}});
    const pulse=tick((dt,t)=>{
      if(!exploring)return;
      for(const a of markerSources)if(a.dead)markerSources.delete(a);
      if(PB.focus>.22&&!markersPaused){markersPaused=true;stopMarkers();features.forEach((f,i)=>{if(f.inspection)stages[i]=0;due[i]=Math.max(due[i],t+.20+i*.17);});}
      else if(PB.focus<=.22&&markersPaused){markersPaused=false;features.forEach((f,i)=>{if(f.inspection)due[i]=t+.24+i*.21;});}
      if(which==='r'&&t>=exitRattleAt&&PB.focus<.22){exitRattleAt=t+2.8;markerSources.add(fx('rattle',{x:goal.x,z:goal.z,g:.93,ref:4.5,wet:.19,mode:'poi'}));}
      features.forEach((f,i)=>{if(t<due[i]||PB.focus>.22)return;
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
      if(nearby&&nearWas!==nearby.id&&t>nearPrompt&&PB.focus<.25){nearPrompt=t+2.5;nearWas=nearby.id;fx('tick',fixed(0,-.8,.24,.02));hint(nearby.nearLine||'da_near');}
      if(!nearby)nearWas=null;
    });
    const stopRoute=routeCue(map,goal,exit,{name:exitSound});
    let resolved=false,selected='main';const intro=flood?'na_f03':wired?'n3a_l_intro':'da_r_gallery';
    try{
      await voice(intro);
      const gateLine=flood?'dr_flood_gate':wired?'n3a_l_main_gate':'dr_rail_gate';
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
    banks.forEach(x=>x.sound=play('ns5_water_steady',{...fixed(sides[x.side],-2,.48+x.p*.8,.28),loop:true,rate:.6+x.p*.55}));
    mode('epA-valve');S.aid=number===1?'na_f06':'na_f07';let lastWarn=-99,releaseRequired=false;
    const help=tacticalHelp(S.aid,holding=>{banks.forEach(x=>{if(!x.settled)x.sound.g=holding?.12:.42+x.p*.88;});pumps.forEach(x=>x.g=holding?.055:.13);});
    const drainRate=number===3?.108:number===1?.15:.123;
    const leak=number===3?(q.relief?.009:.017):number===4?.006:.009;
    const off=tick(dt=>{
      if(help.waiting()){telemetry();return;}
      const pressed=keys.map((k,i)=>held[k]?i:-1).filter(i=>i>=0);
      if(releaseRequired){if(!pressed.length){releaseRequired=false;q.phase='valve';const next=dominant();if(next)q.target=next.side;}telemetry();return;}
      const current=pressed.length===1?banks.find(x=>x.side===pressed[0]&&!x.settled):null;
      if(current)q.target=current.side;
      // Independent valves may be drained in either order. Unattended live
      // pipes fill gently; closed pipes are physically isolated. No fatal timer.
      for(const x of banks){
        if(x.settled)continue;
        x.p=clamp(x.p+(x===current?-drainRate*soft():leak)*dt,0,1.10);
        const focused=current===x,mix=current?(focused?1.12:.64):1;
        x.sound.g=(.42+x.p*.88)*mix;x.sound.speed(.58+x.p*.57,.06);
        pumps[x.side].g=(.13+x.p*.15)*(current&&!focused?.72:1);
      }
      const wrong=pressed.length>0&&!current;
      if(wrong&&now()-lastWarn>2.6){lastWarn=now();q.errors++;fx('ep_valve_clunk',fixed(sides[pressed[0]]||0,-.8,.64,.17));me_('no',.17);}
      if(current&&current.p<=.001&&!current.settled){
        current.p=0;current.settled=true;current.sound.stop(.14);pumps[current.side].g=.075;
        const chime=me_('bell1',.58);wait(.44).then(()=>chime.stop(.10),()=>{});fx('ep_valve_clunk',fixed(sides[current.side],-1.6,.5,.27));
        q.settled++;q.stage=q.settled;q.done++;releaseRequired=true;q.phase='release';
      }
      telemetry();
    });
    try{await until(()=>banks.every(x=>x.settled)&&!releaseRequired);}
    finally{off();help.close();banks.forEach(x=>x.sound?.stop(.16));pumps.forEach(x=>x.stop(.3));}
    mode('none');q.phase='bank-complete';await wait(.20);
  }
  async function flood(){
    initial('flood');event('flood.docket',false);event('flood.workerStory',false);event('flood.rescue',false);event('flood.relief',false);event('flood.inspectionCall',false);
    PB.setRoom(1.2,.58,2400,.13);
    const flood=play('ep_flood_amb',{mode:'bed',loop:true,g:.29});
    const drip=play('lw_crypt',{x:-4,z:-8,loop:true,g:.26,wet:.7,ref:4});
    // A hard metal closure after the chase; a low, enclosed passage.
    fx('ep_hatch',{x:0,z:1.7,g:.93,wet:.55});await wait(.55);
    for(let i=0;i<4;i++){footstep(i%2?1:-1,{surface:'metal',g:1.0,wet:.5,rate:.97});await wait(.46);}
    await voice('na_f01',null,.045);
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
        reveal:async(f)=>{await voice('na_f04');await voice('na_f05',null,.13);await voice('n3a_f_marks');await demonstrateInspection(f.x,f.z);event('flood.inspectionCall');
          remember('flood-inspection-call','The old inspection call','n3a_f_marks');}}
    ]);
    // Tight proximity: the worker becomes audible beneath the rack;
    // there was no moral urgency during the optional search.
    PB.setRoom(.9,.35,4200,.05);flood.fade(.14,.4);drip.fade(.1,.4);
    await sayN('f',4,{x:-2,z:-3.6,y:-1,g:1.4,ref:5,wet:.48},.07);
    await voice('na_f06',null,.015);
    // One real valve teaches the pitch and release bell immediately.
    await valveBank(1,[[0,.33]]);
    await sayN('f',8,{x:-2,z:-3.1,y:-1,g:1.2,wet:.3},.04);await voice('na_f07',null,.025);
    // New demand: simultaneous reservoirs, not another predetermined queue.
    await valveBank(2,[[1,.64],[2,.73]]);
    fx('ep_valve_clunk',{x:-4,z:-3,y:-1,g:.58,wet:.4});await wait(.22);
    await voice('na_f08',{x:-2,z:-3,y:-1,g:1.35,wet:.32},.08);
    await voice('na_f09',null,.04);
    const help=(await choose('Divert to lift the grating','Vent to clear the escape'))==='L';
    w().help=help;
    flood.fade(.28,.3);
    if(help){
      await sayN('f',20,{x:-2,z:-3,y:-1,g:1.2,wet:.35},.025);
      // More live reservoirs are the genuine time/risk of solidarity.
      const relief=w().relief?.72:1;await valveBank(3,[[2,.74*relief],[0,.79*relief]]);
      fx('ep_hatch',{x:-3,z:-3,g:.92,wet:.43});await wait(.22);
      await voice('na_f11',{x:-2,z:-2.2,g:1.3,wet:.2},.26);event('flood.workerStory');event('flood.rescue');
    }else{
      // The vent is the quick way out, not an invisible moral penalty.
      await valveBank(3,[[1,.68*(w().relief?.72:1)]]);fx('ep_hatch',{x:0,z:-1.4,g:.72,wet:.22});await wait(.14);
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
    if(w().chart)await voice('na_f_chart_use',null,.035);else await sayN('f',27,null,.015);
    await valveBank(4,w().chart?[[2,.72]]:[[1,.58],[2,.84]]);
    await sayN('f',28,{x:2,z:9,y:4,g:1.9,wet:.55},.04);
    fx('ep_hatch',{x:0,z:-1,g:1,wet:.6});flood.stop(.65);drip.stop(.65);
    // Air and distance return: solidarity or uncertainty, then the next goal.
    PB.setRoom(.8,.18,6500,.03);await sayN('f',S.saved?14:15,null,.12);await sayN('f',29,null,.04);w().phase='complete';
  }
  // Periodic traffic is simulated, not an invisible reflex timer. Three lanes have
  // separate approaches. Crossing is reversible only while you're at the platform.
  async function railCross(number,pattern,distance=.99,footway=false){
    w().phase='rail';w().crossing=number;w().lane=1;w().progress=0;w().distance=distance;w().footwayActive=footway;
    const cadence=footway?[22,18,22]:number===1?[18,19,20]:number===4?[13,15,17]:number===6?[17,18,19]:number===8?[13,14,16]:[14,16,18];
    let clocks=pattern.slice(), times=cadence, trains=[], rollers=[], lastHit=-9, lastStep=0, lastIsland=-9,lastClear=-99,wasSafe=false,lastLane=-1,clearCue=null;
    const WARNING=1.6,CLEAR=9.65,COLLIDE_START=4,COLLIDE_END=9;
    const safe=(c,i)=>(!footway||i===1)&&(c<WARNING||c>CLEAR);
    const selectedWarnAt=[-99,-99,-99];
    const horn=(i,t,selected)=>{if(selected)selectedWarnAt[i]=t;return fx('ep_cross_signal',{x:sides[i]*1.6,z:-9,g:selected?1.0:.73,mode:'poi',ref:6.5,wet:.15,invariant:true});};
    const clear=(lane,t)=>{lastClear=t;clearCue?.stop(.035);const source=clearCue=fx('ep_valve_clunk',{...fixed(sides[lane]*.35,-.7,.53,.035),invariant:true});wait(.26).then(()=>{source.stop(.05);if(clearCue===source)clearCue=null;},()=>{});};
    w().clocks=clocks.slice();w().safe=clocks.map(safe);
    mode(footway?'epA-footway':'epA-rail');S.aid=footway?'na_r_foot_aid':'na_r01';
    const help=tacticalHelp(S.aid);
    const off=tick((dt,t)=>{
      const q=w(),helping=help.waiting(); const p=helping?null:take('LR');
      if(p){if(footway){me_('no',.16);}else{q.lane=clamp(q.lane+(p.k==='L'?-1:1),0,2);fx('tick',fixed(sides[q.lane]*.42,-.8,.44,.06));}}
      for(let i=0;i<3;i++){
        if(footway&&i!==1)continue;
        const before=clocks[i];clocks[i]=(clocks[i]+dt)%times[i];
        if(before<WARNING&&clocks[i]>=WARNING){
          trains[i]?.stop(.2);rollers[i]?.stop(.12);
          rollers[i]=play('ns4_train_roll',{x:sides[i]*1.6,z:-16,g:.42,mode:'poi',loop:true,ref:5,wet:.10});
          trains[i]=play('ep_train_pass',{x:sides[i]*1.6,z:-16,g:1.12,mode:'poi',ref:4.5,wet:.2,rate:1});
          horn(i,t,i===q.lane);
        }
        if(trains[i]){trains[i].x=sides[i]*1.6;trains[i].z=-16+(clocks[i]-WARNING)*4.7;if(clocks[i]>10||clocks[i]<WARNING){trains[i].stop(.35);trains[i]=null;}}
        if(rollers[i]){const c=clocks[i];rollers[i].x=sides[i]*1.6;rollers[i].z=-16+(c-WARNING)*4.7;rollers[i].g=c<COLLIDE_START?.40+.16*(c-WARNING):c<=9.5?.78:.45;if(c>CLEAR||c<WARNING){rollers[i].stop(.25);rollers[i]=null;}}
      }
      q.clocks=clocks.slice();q.safe=clocks.map(safe);
      const safeNow=q.safe[q.lane],changed=q.lane!==lastLane;
      if(safeNow&&(changed||!wasSafe)&&(changed||t-lastClear>.4))clear(q.lane,t);
      if(!safeNow&&(changed||wasSafe)){clearCue?.stop(.04);clearCue=null;if(t-selectedWarnAt[q.lane]>.32)horn(q.lane,t,true);}
      lastLane=q.lane;wasSafe=safeNow;
      // The warning horn exactly closes movement, 2.4 s before the collision
      // band. A new unsafe selection is announced; clear corresponds to the
      // train tail leaving the crossing. There is no silent unsafe interval.
      const active=clocks[q.lane]>=COLLIDE_START&&clocks[q.lane]<=COLLIDE_END;
      if(!helping&&held.F && active && t-lastHit>2.2){lastHit=t;q.errors++;q.progress=0;me_('bump',.65);fx('ep_platform_creak',{...fixed(0,-.6,.60,.13),rate:1.13});}
      else if(!helping&&held.F&&q.safe[q.lane]&&t-lastHit>1.4){q.progress+=dt*(number===1?.155:.136)*soft();
        if(t-lastStep>.47){lastStep=t;q.foot=-(q.foot||1);footstep(q.foot,{surface:'grit',g:.95,wet:.08});}}
      if(q.safe[q.lane]&&t-lastIsland>2.0){lastIsland=t;fx('ep_platform_creak',{...fixed(sides[q.lane]*.24,-1.3,.55,.16),rate:.74});}
    });
    // If a lane has a train already on the track, start its spatial representation
    // immediately rather than leaving the first crossing hazard silent.
    for(let i=0;i<3;i++)if((!footway||i===1)&&clocks[i]>=WARNING&&clocks[i]<=10){if(clocks[i]<=CLEAR)rollers[i]=play('ns4_train_roll',{x:sides[i]*1.6,z:-16+(clocks[i]-WARNING)*4.7,g:.78,mode:'poi',loop:true,ref:5,wet:.10});trains[i]=play('ep_train_pass',{x:sides[i]*1.6,z:-16+(clocks[i]-WARNING)*4.7,g:1.12,mode:'poi',ref:4.5,wet:.2,offset:Math.min(6.8,clocks[i]-WARNING)});}
    try{await until(()=>w().progress>=distance);}finally{off();help.close();clearCue?.stop(.08);trains.forEach(s=>s?.stop(.35));rollers.forEach(s=>s?.stop(.25));}
    w().done++;mode('none');w().phase='island';me_('good',.4);await wait(.35);
  }
  async function rail(){
    initial('rail');event('rail.delivery',false);event('rail.lanternToken',false);event('rail.footway',false);event('rail.parcel',false);event('rail.serviceWire',false);
    // Enormous industrial horizon: trains travel far to near, station PA
    // high above, voices from an open platform. No long explanatory corridor.
    PB.setRoom(2.1,.36,6200,.08);
    const amb=play('ep_rail_amb',{mode:'bed',loop:true,g:.25});
    const bustle=play('market',{x:10,z:-12,loop:true,g:.20,wet:.28});
    fx('ep_train_pass',{x:-10,z:-24,g:.78,ref:8,wet:.48});await wait(.42);
    await sayN('r',1,{x:7,z:-16,y:6,g:1.5,ref:8,wet:.57},.045);
    await voice('na_r01',null,.015);bustle.fade(.06,.3);
    // First crossing is a short successful application of the cue.
    await railCross(1,[.5,10.5,1.1],.47);await voice('na_r02',null,.025);
    await railCross(2,[10.5,1.2,10.3],.92);
    // Great station becomes a small, unhurried human island. The player
    // chooses whether to explore, and the entry to the courier is deliberate.
    PB.setRoom(.82,.24,5400,.05);amb.fade(.11,.3);bustle.fade(.30,.4);
    await sayN('r',13,{x:8,z:-14,y:5,g:1.18,ref:7,wet:.36},.055);
    await voice('na_r03',null,.10);await sayN('r',9,{x:-7,z:-4,g:1.1,ref:5,wet:.18},.025);
    await gallery('r','ep_clockwork',[
      {id:'rail-footway-map',title:'The forgotten footway',surveyTitle:'Rustling ticket alcove',journal:'na_r04',x:-9.6,z:-3.6,sound:'ep_archive_paper',cadence:2.65,g:1.28,reward:'footway',reveal:async(f)=>{await voice('da_r_map1',{x:f.x,z:f.z,g:1.25,ref:3,wet:.1});await voice('na_r04');}},
      {id:'rail-lost-whistle',title:'The lost passenger whistle',surveyTitle:'Creaking lost-property bench',journal:'da_r_whistle1',x:9.5,z:-7.4,sound:'ep_platform_creak',cadence:3.1,g:1.08,reveal:async(f)=>{await voice('da_r_whistle1',{x:f.x,z:f.z,g:1.2,ref:3.6,wet:.2});const whistle=fx('whistle',fixed(.65,-1,.23,.08));await wait(.32);whistle.stop(.1);await voice('na_r_whistle2');}},
      {id:'rail-inspection-handset',title:'The old inspection line',surveyTitle:'A rhythmic clank in the covered spur',journal:'n3a_r_wire',x:-10.0,z:-13.55,inspection:true,g:1.12,
        reveal:async(f)=>{
          const earlier=!!store.get('epic.flood.inspectionCall',false);
          await demonstrateInspection(f.x,f.z);await voice(earlier?'n3a_r_wire_known':'n3a_r_wire_unknown');
          fx('tick',fixed(-.5,-.6,.38,.015));await voice('n3a_r_wire');event('rail.serviceWire');
        }}
    ]);
    await voice('na_r06',{fix:true,x:-.87,z:-1.5,g:1.25,wet:.12},.14);await voice('na_r07',null,.015);
    const parcel=(await choose('Carry the medicine','Leave it with the courier'))==='L';w().parcel=parcel;event('rail.parcel',parcel);
    await sayN('r',parcel?16:17,{fix:true,x:-.8,z:-1.45,g:1.14,wet:.09},.12);
    if(parcel)fx('rattle',fixed(-.7,-.5,.41,.06));
    let footway=false;
    if(w().footway){
      await voice('na_r05',null,.02);
      footway=(await choose('Take the narrow footway','Use the public platform'))==='L';
      w().usedFootway=footway;event('rail.footway',footway);
    }
    // Two actual routes from the discovered map. The narrow service walk
    // crosses only one line (no sidestep), a shorter but still audible timing task.
    if(footway){
      PB.setRoom(.62,.18,5400,.035);amb.fade(.16,.3);bustle.fade(.04,.35);
      await railCross(4,[.6,10.3,.9],.68,true);
    }else{
      PB.setRoom(1.62,.38,4700,.09);bustle.fade(.09,.35);amb.fade(.30,.3);
      await railCross(4,[.6,1,10.4],1.12);
    }
    await dialogue('r',[20,21]);
    if(parcel){
      PB.setRoom(1.42,.39,4900,.08);amb.fade(.29,.25);await railCross(6,[10.3,.8,1.5],.85);
      fx('rattle',fixed(-.7,-.5,.54,.06));await voice('na_r08',{x:-1,z:-2,g:1.3,wet:.12},.22);
      event('rail.delivery');event('rail.lanternToken');w().lanternToken=true;
    }else await voice('na_r09',{x:-1,z:-2,g:1.12,wet:.18},.15);
    await sayN('r',24,{x:-8,z:-13,y:5,g:1.18,ref:7,wet:.49},.05);await sayN('r',25,null,.02);
    PB.setRoom(2.0,.39,5600,.09);amb.fade(.32,.3);await railCross(8,[1,.5,10.2],1.05);
    // Final rail noise recedes underfoot, and the distant market becomes
    // the next goal rather than another station exposition.
    amb.fade(.06,.5);bustle.fade(.06,.5);PB.setRoom(1.7,.48,3300,.12);
    await sayN('r',26,null,.10);amb.stop(.65);bustle.fade(.11,.8);await sayN('r',29,null,.04);await voice('na_r10',null,.12);w().phase='complete';
  }
  // Radio receiver: tuning is a discrete dial, not a hidden physical location. The
  // desired channel is a musical three-note call interleaved with convincing guards.
  const tuneNotes=['chime0','chime1','chime2'];
  async function hearCall(seq,round){
    const q=w();q.round=round;q.pattern=seq.slice();q.phase='call';q.heard=0;mode('none');
    for(let j=0;j<seq.length;j++){
      const note=fx(tuneNotes[seq[j]],fixed(0,-1,1,.04));q.heard=j+1;
      await wait(.62);note.stop(.12);await wait(.20);
    }
  }
  async function intercept(round,channel,{start=1,brief=null,known=false,call=null}={}){
    const q=w();q.phase='tune';q.round=round;q.correctChannel=channel;q.channel=start;q.lock=0;
    const noise=play('ep_comms_static',{mode:'bed',loop:true,g:.25});
    const intel=play('ns6_radio_carrier',{...fixed(sides[channel],-1.7,.66,.08),loop:true,priority:'critical'});
    mode('epA-tune');S.aid='na_l02';
    const help=tacticalHelp(S.aid,holding=>{if(holding){PB.zoomOn=false;noise.g=.07;intel.g=.12;}});
    const off=tick(dt=>{
      if(help.waiting())return;
      const p=take('LR');if(p){q.channel=clamp(q.channel+(p.k==='L'?-1:1),0,2);me_('dial',.34);}
      const fit=q.channel===channel;
      q.lock=clamp(q.lock+(fit&&held.Z?(known?.34:.23)*soft():-.17)*dt,0,1);
      PB.zoomOn=!!held.Z;noise.g=fit?.036:.26;intel.g=fit?.82:.14;
    });
    try{await until(()=>q.lock>=1);}finally{off();help.close();noise.stop(.17);intel.stop(.2);PB.zoomOn=false;}
    mode('none');fx('ep_valve_clunk',fixed(sides[channel]*.58,-.8,.36,.035));me_('ok',.25);q.done++;await wait(.35);
    if(brief)await voice(brief,{fix:true,x:sides[channel]*.58,z:-1.3,g:1.23,wet:.045},.06);
    if(call){await hearCall(call,round);q.calls ||= {};q.calls[round]=call.slice();}
  }
  async function answerCall(sourceRound,round){
    const q=w(),seq=q.calls?.[sourceRound];if(!seq)throw Error('No intercepted call');
    q.round=round;q.pattern=seq.slice();
    // The learned call is the evidence. Do not supply a fresh answer when
    // the guard asks. Repeat and failed attempts replay the acquired call.
    let shouldReplay=false;
    for(;;){
      if(shouldReplay)await hearCall(seq,round);
      mode('epA-bells');S.aid='na_l05';q.phase='answer';q.answered=0;
      let success=true,replay=false,feedback=null;
      S.replayAction=()=>{replay=true;};
      for(let j=0;j<seq.length;j++){
        const v=await until(()=>replay?{replay:true}:take('LMR'));if(v.replay)break;
        if(v.k!==keys[seq[j]])success=false;q.answered=j+1;feedback?.stop(.07);feedback=me_(tuneNotes[keys.indexOf(v.k)],.32);
      }
      S.replayAction=null;feedback?.stop(.12);mode('none');if(replay){me_('ok',.24);shouldReplay=true;continue;}
      if(success){q.done++;me_('good',.36);break;}
      q.errors++;await sayN('l',17,null,.02);shouldReplay=true;
    }
  }
  async function arch(number,dist,first=false){
    if(first){
      // A short, noninteractive patrol departure; the safe window starts
      // only after the whispered line, so speech never consumes it.
      fx('boot2',{x:-3,z:-2,g:.7,wet:.4});await wait(.36);
      fx('boot3',{x:-3,z:-5,g:.45,wet:.55});await wait(.36);
      fx('boot4',{x:-3,z:-9,g:.21,wet:.7});await wait(.24);
      await voice('da_l_release',{fix:true,x:.6,z:-1.4,g:1.05,wet:.1},.01);
    }
    w().phase='arch';w().gate=number;w().progress=0;let cycle=first?7.02:5.1,lastStep=-9,lastGuard=-9,lastPatrol=-9,patrolStep=0,previousSafe=false,previousReturn=false;
    mode('epA-arch');S.aid='na_l_arch_aid';const help=tacticalHelp(S.aid);
    const boots={x:-4,z:-2,g:.33};
    const off=tick((dt,t)=>{
      const helping=help.waiting();cycle=(cycle+dt)%16;
      // The patrol makes a wide arc round the guard post. When walking fades, safe.
      boots.x=-4+8*Math.sin(cycle/16*Math.PI*2);boots.z=-1-8*Math.exp(-Math.pow((cycle-10)/3.1,2));
      const safe=cycle>7&&cycle<13,returning=cycle>=12.28&&cycle<13;
      // Returning steps become distinct 0.72 seconds BEFORE the player must
      // stop, rather than after the hidden timer has already turned unsafe.
      boots.g=safe&&!returning?.23:.90;
      if(t-lastPatrol>.52||((safe&&!previousSafe||returning&&!previousReturn)&&t-lastPatrol>.16)){lastPatrol=t;fx('boot'+(patrolStep++%5),{...boots,wet:.45,mode:'poi',ref:3});}
      previousSafe=safe;previousReturn=returning;w().safe=safe;w().patrolReturning=returning;w().cycle=cycle;
      if(!helping&&held.F&&w().safe){w().progress+=dt*.155*soft();if(t-lastStep>.55){lastStep=t;w().foot=-(w().foot||1);footstep(w().foot,{surface:'stone',g:.9,wet:.18});}}
      else if(!helping&&held.F&&t-lastGuard>2.8){lastGuard=t;w().errors++;w().progress=Math.max(0,w().progress-.35);fx('ep_shutter',{x:1,z:-4,g:.55,wet:.4});me_('no',.23);}
    });
    try{await until(()=>w().progress>=dist);}finally{off();help.close();}
    mode('none');w().done++;me_('good',.34);
  }
  async function listen(){
    initial('listen');event('listening.dispatch',false);event('listening.womanEscaped',false);event('listening.givePass',false);event('listening.usedWire',false);
    PB.setRoom(1.25,.48,2600,.12);
    const room=play('ep_factory',{mode:'bed',loop:true,g:.085});
    const rattle=play('ep_clockwork',{x:5,z:-5,loop:true,g:.13,wet:.5});
    // The loud station is now a shutter, one guard on either side,
    // the document stamp, and the smallest possible voice.
    await voice('na_l01',null,.06);
    await sayN('l',4,{x:-4,z:-6,g:1.15,wet:.55},.035);await sayN('l',5,{x:3,z:-7,g:1.04,wet:.54},.70);
    await voice('da_l_bait',null,.15);rattle.fade(.045,.3);room.fade(.035,.35);
    const token=!!store.get('epic.rail.lanternToken',false);w().token=token;
    if(token){await voice('na_l12',null,.035);}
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
            fx('tick',{x:f.x,z:f.z,g:.46,ref:3,wet:.03});await voice('n3a_l_wire_use');
          }}
      ]);
      wired=selected==='wire';
    }
    if(wired){
      // A wired jack is already on the guard channel; hear and retain the
      // actual dispatch/call. This replaces tuning only, never the answer.
      const q=w();q.wired=true;q.round=2;q.done++;event('listening.usedWire');
      await voice('na_l06',{fix:true,x:.6,z:-1.3,g:1.18,wet:.035},.065);
      const call=[2,1,0];await hearCall(call,2);q.calls ||= {};q.calls[2]=call.slice();
    }else await intercept(2,2,{brief:'na_l06',call:[2,1,0]});
    await voice('da_l_quiet',null,.07);{const g=[room.g,rattle.g];room.fade(.008,.2);rattle.fade(.004,.2);await wait(1.25);room.fade(g[0],.5);rattle.fade(g[1],.5);}
    await voice('na_l07',null,.025);
    await sayN('l',15,{x:1,z:-3,g:1.18,wet:.21},.01);
    // Real arch challenge is now a countersign, not yet another tuning round.
    await answerCall(2,4);
    fx('ep_shutter',{x:0,z:-2,g:.76,wet:.27});await wait(.22);
    PB.setRoom(.62,.15,5200,.03);room.fade(.019,.35);rattle.fade(.023,.4);
    await sayN('l',19,{x:.4,z:-2,g:1.12,wet:.11},.10);await api.strides(3,{surface:'stone',g:.8,wet:.12,every:.58});me_('cloth',.3);await wait(.45);
    await sayN('l',20,{x:-1.1,z:-1.7,g:1.2,wet:.055},.10);
    await voice('da_l_daughter',{x:-1.1,z:-1.7,g:1.18,wet:.055},.34);
    await sayN('l',21,null,.045);await sayN('l',22,{x:-1.1,z:-1.7,g:1.18,wet:.055},.90);
    fx('ep_archive_paper',fixed(.5,-.7,.38,.06));await voice('na_l_pass_offer',{x:.4,z:-2,g:1.2,wet:.07},.06);await voice('na_l08',null,.02);
    const pass=(await choose('Give her the pass','Keep the pass'))==='L';w().pass=pass;event('listening.givePass',pass);
    PB.setRoom(1.45,.46,3000,.09);
    if(pass){
      await sayN('l',25,{x:-1.1,z:-1.7,g:1.2,wet:.10},.18);
      fx('ep_archive_paper',fixed(-1,-.7,.52,.09));await dialogue('l',[27,28]);await arch(1,.62,true);
      await voice('na_l09',{x:-2,z:-4,g:1.14,wet:.24},.08);event('listening.womanEscaped');
    }else{
      await voice('na_l10',{x:-1.1,z:-1.7,g:1.13,wet:.09},.18);
      // Keeping the pass yields the direct opening; no second service arch.
      fx('ep_archive_paper',fixed(.5,-.7,.46,.08));fx('ep_shutter',{x:0,z:-1.5,g:.48,wet:.17});await sayN('l',28,null,.015);
    }
    await arch(4,.73,!pass);
    room.stop(.55);rattle.stop(.45);
    await sayN('l',30,null,.06);await voice('na_l11',null,.22);w().phase='complete';
  }
  return{chapters:[
    {id:'epA-flood',after:1,name:'The Floodline',need:()=>[...V(/^epaf/,/^da_f_/,/^na_f/,/^n3a_f_/,/^h[lrbf]$/,'da_near','dr_flood_gate'),'ep_waterpump','ep_archive_paper','chain','tick','no','bump','zin','zout','step0','step1','step2','step3','step4','ep_valve_clunk','ep_flood_amb','ep_water_rise','ns5_water_steady','ep_hatch','lw_crypt','drip0','ns3_wheel_ratchet','ns3_sluice_release','bell1','ok'],go:flood},
    {id:'epA-rail',after:1,name:'The last train',need:()=>[...V(/^epar/,/^da_r_/,/^na_r/,/^n3a_r_/,/^h[lrbf]$/,'da_near','dr_rail_gate'),'ep_rail_amb','ep_clockwork','ep_valve_clunk','rattle','whistle','no','zin','zout','step0','step1','step2','step3','step4','ep_train_pass','ns4_train_roll','ep_cross_signal','ep_platform_creak','market','boot0','boot1','boot2','boot3','boot4','tick','good','bump','ok','ep_archive_paper'],go:rail},
    {id:'epA-listen',after:3,name:'The listening post',need:()=>[...V(/^epal/,/^da_l_/,/^na_l/,/^n3a_l_/,/^h[lrbf]$/,'da_near'),'ep_factory','ep_valve_clunk','tick','zin','zout','bump','no','ep_clockwork','ep_comms_static','ep_bell_air','ns6_radio_carrier','ep_shutter','ep_archive_paper','chime0','chime1','chime2','boot0','boot1','boot2','boot3','boot4','step0','step1','step2','step3','step4','dial','ok','good'],go:listen},
  ]};
});
