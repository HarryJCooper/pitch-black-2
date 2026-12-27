/* Late act: the pipes, the signal tower, and escape beneath the bells.
   All coordinates here use the same world-space HRTF renderer as the core game.
   No changes to the canonical final choice or epilogue. */
'use strict';
PB.epicParts ||= [];
PB.epicParts.push(({PB,S,store,mode,held,take,registerMode,clearInput,say,bark,play,fx,footstep,strides,me_,put,tick,wait,until,choose,clamp,rnd,pick,soft,pace,V,rel,acousticMap,navigateMap,routeCue,setConfirmGoal,confirmArrival})=>{
 const dc=(id,pos)=>say(id,pos,{skip:false}),nc=(id,pos)=>say('nc_'+id,pos,{skip:false}),ncb=(id,pos)=>bark('nc_'+id,pos),journal=(id,title,line)=>{const j=store.get('discoveries',[]);if(!j.some(x=>x.id===id))store.set('discoveries',[...j,{id,title,line}]);};
 const id=k=>'epc_'+k, sayc=(k,pos)=>say(id(k),pos,{skip:false}), barkc=(k,pos)=>bark(id(k),pos);
 const boot=['boot0','boot1','boot2','boot3','boot4'], foot=['step0','step1','step2','step3','step4'];
 const ear={mode:'self',g:1.1}, near=(x,z,g=1)=>({mode:'poi',x,z,g,ref:3,wet:.25});
 const need=(prefix,assets)=>[...new Set([...V(new RegExp('^epc_['+prefix+']\\d+$')),...assets])];
 const common=['ok','no','bump','breath','cloth','heart','boot0','boot1','boot2','boot3','boot4','step0','step1','step2','step3','step4','chain','clunk','tick','dial','door','creak','whistle','bell0','bell1','bell2','drip0','drip1','slap0','slap1','slap2','ep_hatch','ep_rope','ep_shutter','ep_platform_creak'];
 registerMode('epc-hunt',[['L','Move left'],['F','Forward'],['R','Move right'],['B','Back'],['Z','Crouch / stand'],['A','Throw bolt'],['I','Inspect recess']],{space:'Z',c:'Z',t:'A',e:'I',Enter:'A',ArrowDown:'B',ArrowUp:'F',ArrowLeft:'L',ArrowRight:'R'});
 registerMode('epc-signal',[['L','Left signal'],['M','Middle signal'],['R','Right signal'],['Z','Replay signals']],{space:'Z',ArrowUp:'M',ArrowLeft:'L',ArrowRight:'R'});
 registerMode('epc-span',[['L','Hold left'],['F','Forward'],['R','Hold right']],{space:'F',ArrowUp:'F',ArrowLeft:'L',ArrowRight:'R'});
 registerMode('epc-catch',[['L','Left catch'],['M','Middle catch'],['R','Right catch'],['Z','Hear tap again']],{space:'Z',ArrowUp:'M',ArrowLeft:'L',ArrowRight:'R'});
 registerMode('epc-rail',[['L','Move left'],['F','Forward'],['R','Move right'],['B','Back']],{space:'F',ArrowUp:'F',ArrowDown:'B',ArrowLeft:'L',ArrowRight:'R'});
 registerMode('epc-cross',[['F','Forward'],['B','Back']],{space:'F',ArrowUp:'F',ArrowDown:'B'});
 const silenceLocal=ls=>ls.filter(Boolean).forEach(s=>s.stop(.3));
 const state=(phase,more={})=>(S.world={part:'c',phase,...more});
 function pulse(n,x,z,g=1,wet=.18,y=0){return play(n,{mode:'poi',skipMap:true,x,z,y,g,ref:3,wet});}
 let stepSide=1;function stepAt(x,z,quiet=false,terrain=boot){stepSide=-stepSide;return footstep(stepSide,{surface:terrain===boot?'metal':terrain===foot?'stone':'wet',g:quiet?.5:1,wet:.25});}
 async function seq(ids,pos){for(const k of ids)await sayc(k,pos);}
 // Explicit Repeat pauses the local physical simulation without pausing
 // the audio clock (which must keep playing the requested instruction).
 // The chapter-specific adjustment shifts absolute timestamps too: no
 // invisible gust, train or patrol time is lost for asking for help.
 function tactical(w,shift=()=>{},resume=()=>{}){
   let untilTime=-1;const previous=S.replayAction;
   S.replayAction=()=>{if(untilTime>=0||!S.aid)return;clearInput();const v=bark(S.aid,{priority:'critical'});if(v?.dur){untilTime=PB.now()+v.dur+.10;w.repeating=true;}};
   const frozen=dt=>{if(untilTime<0)return false;if(PB.now()<untilTime){shift(dt);return true;}untilTime=-1;w.repeating=false;clearInput();resume();return false;};
   return {frozen,close:()=>{S.replayAction=previous;w.repeating=false;}};
 }
 // The service path is a genuine parallel walkway, joined to the gallery
 // at two distinct apertures. Its dry lane is separate from the old note
 // recess. No clamping a player through a wall when leaving the recess.
 const serviceGeo={
   entrance:{x:3.4,y:6.5},exit:{x:3.4,y:22},
   contains(x,y){return x>=3&&x<=8.7&&((y>=5.1&&y<=7.9)||(y>=20.8&&y<=23.4)||(x>=7&&y>=5.1&&y<=23.4));}
 };
 async function hunt(section){
   const n=section+1,len=[30,29,25][section],period=[11.7,8.8,12.6][section],steamSide=section===1?-1:1;
   const rescued=store.get('epic.flood.rescue',false),allocation=store.get('epic.waterAllocation',null),traced=store.get('epic.wardTrace',false),warned=store.get('epic.listening.givePass',false);
   const spare=!!store.get('epic.pressureSpareBolt',false),big=section===0,still=section===2,serviceAvailable=section===1&&store.get('epic.wardCorrectionRelay',false);const galleryWidth=y=>big?4.8-2.1*clamp((y-len*.56)/(len*.28),0,1):still?2.6:3;
   const recessSide=section===1?1:-1,recessY=len*.46,recess={x:recessSide*5.8,y:recessY},secretId=section===0?'tunnel-tools':section===1?'tunnel-note':null;
   const world=state('hunt',{section:n,recess,len,x:0,y:0,crouch:false,alarm:0,checkpoint:0,guardX:-2.5,guardY:len*.57,cover:false,recoveries:0,bolt:true,boltCount:spare?2:1,spareBolt:spare,diverted:false,pressurePush:false,wide:big,trace:traced,quiet:still,serviceAvailable,serviceGate:false,inService:false,serviceUsed:false,
     serviceEntrance:serviceAvailable?{...serviceGeo.entrance}:null,serviceExit:serviceAvailable?{...serviceGeo.exit}:null});
   const hallRoom=big?[3.7,.67,1800,.085]:still?[.35,.07,3100,.018]:[1.65,.48,2300,.055];PB.setRoom(...hallRoom);put(0,0);PB.map=null;S.surveyLandmarks=[];
   const vents=(still?[.74]:[.24,.70]).map((p,i)=>({x:steamSide*(big?6.2:4),z:-len*p,offset:i*3.4,hiss:false,src:play('ep_waterpump',{loop:true,x:steamSide*(big?6.2:4),z:-len*p,y:big?-2:0,g:still?.02:.43,ref:big?7:5,wet:big?.72:still?.12:.42}),hissSrc:play('ns4_pressure_high',{loop:true,x:steamSide*(big?6.2:4),z:-len*p,y:big?-2:0,g:0,ref:big?7:5,wet:big?.28:.14,rate:i?.96:1.03})}));
   const machine=big?play('ep_factory',{loop:true,x:-7,z:-len*.60,y:-3,g:.77,ref:9,wet:.78}):null;
   const waterFlow=section===1?play('ns5_water_steady',{loop:true,x:-3.5,z:-2,y:-.4,g:.18,ref:3.2,wet:.18,mode:'poi'}):null;
   const waters=[];const wetPockets=[.27,.67];let nextWaterAt=PB.now()+2.1,wetPocket=0;
   const hatch=play('ns6_hatch_locator',{loop:true,x:0,z:-len,g:still?.72:1.0,ref:still?5:12,mode:'poi',wet:still?.08:.42});
   const clue=play(still?'lw_drip':section===1?'tapehiss':'ep_clockwork',{loop:true,x:recess.x,z:-recess.y,g:section===1?.54:.66,ref:3.2,mode:'poi',wet:.14});
   let x=0,y=0,crouch=false,gx=traced&&section===0?2.2:-2.5,gy=len*(still&&warned?.68:.57),dx=0,dy=0,susp=traced&&section===0?.38:0,lastHeard=traced&&section===0?PB.now():-99,heardX=0,heardY=3.2,st=0,gt=0,breathAt=0,lastBark=-100,checkpoint=0,clock=PB.now(),recovery=0,passed=false,boltCount=spare?2:1,boltAt=0,boltX=0,boltY=0,divertUntil=-100,found=false,inRecess=false,firstHint=false,paSpoken=false,patrolSpoken=false,pendingDiscovery=null,restSpoken=false,pressureLast=false,roomTight=false,wallAt=-99;
   let serviceGate=false,onService=false,serviceOrigin=null,serviceMid=false,serviceUsed=false,serviceSound=-99,serviceHinted=false,serviceLine=null,serviceFoot=0;
   const allowed=(xx,yy)=>yy>=0&&yy<=len&&(Math.abs(xx)<=galleryWidth(yy)+.0001||
      Math.abs(yy-recessY)<=2.35&&xx*recessSide>=galleryWidth(yy)&&xx*recessSide<=6.4||
      serviceGate&&serviceGeo.contains(xx,yy));
   const inServiceAt=(xx,yy)=>serviceGate&&xx>3.1&&serviceGeo.contains(xx,yy);
   S.aid=id(section===0?'t9':section===1?'t20':'t27');mode('epc-hunt');if(section>0)barkc(section===1?'t19':'t28',near(gx,-gy,1.05));
   const help=tactical(world,dt=>{clock+=dt;lastHeard+=dt;divertUntil+=dt;lastBark+=dt;gt+=dt;breathAt+=dt;wallAt+=dt;if(boltAt)boltAt+=dt;serviceSound+=dt;nextWaterAt+=dt;});
   try{
     const off=tick((dt,t)=>{
       if(help.frozen(dt))return;
       const elapsed=t-clock;let hiss=false,pressurePush=false;
       // The public-address system and patrol are real locations in the
       // passage, not another stack of lines at the entrance. Gate incidental
       // voices against one another and never talk over a close search.
       if(section===0&&!firstHint&&elapsed>.2){firstHint=true;bark('dc_tunnel_hint');}
       else if(section===0&&(PB.focusEnd||0)<=t&&PB.focus<.20&&!inRecess&&susp<.25){
         if(firstHint&&!paSpoken&&elapsed>6&&Math.abs(gy-y)>6){paSpoken=true;ncb('p_valve',near(gx,-gy,1.04));}
         else if(paSpoken&&!patrolSpoken&&elapsed>10&&Math.abs(gy-y)>5){patrolSpoken=true;barkc('t6',near(gx,-gy,.95));}
       }
       // Separate, fixed discharge vents release in sequence. Cover depends on
       // actual distance to an emitting vent, not a sound attached to the player.
       for(const vent of vents){const cycle=elapsed+vent.offset+Math.sin(elapsed*.23+n)*.85,active=cycle%period<period*([rescued?.64:.43,.36,.17][section]);
         vent.src.g=active?(big?1.42:still?.38:1.0):still?.018:.12;vent.hissSrc.g=active?(still?.045:big?.13:.10)*(inRecess||onService?.40:1):0;
         if(active&&!vent.hiss)pulse('ep_valve_clunk',vent.x,vent.z,big?.90:.48,still?.07:.36,big?-1:0);
         vent.hiss=active;const distance=Math.hypot(x-vent.x,y+vent.z);if(active&&distance<(big?11:still?4.6:9))hiss=true;if(big&&active&&distance<3.9)pressurePush=true;
       }
       const wetSide=section===1&&x<(allocation==='lower'?-.65:allocation==='shared'?-1.8:-1.15), cover=hiss||wetSide;
       if(waterFlow){waterFlow.z=-clamp(y,2,len-2);waterFlow.y=onService?-3.3:-.45;waterFlow.g=(allocation==='lower'?.30:allocation==='shared'?.16:.23)*(onService?.43:inRecess?.30:1);}
       if(t>=nextWaterAt){nextWaterAt=t+rnd(still?5.7:2.8,still?9.0:6.5);while(waters.length&&waters[0].dead)waters.shift();
         if(PB.focus<.18&&(!still||held.F||held.B||held.L||held.R)){const p=wetPockets[wetPocket++%wetPockets.length];const level=(section===1?(allocation==='lower'?.56:.34):still?.09:.24)*(inRecess?.48:1);
           waters.push(play('lw_drip',{x:steamSide*3,z:-len*p,y:onService?-2.4:0,g:level,ref:6,wet:still?.13:.45,rate:rnd(.92,1.08)}));}
       }
       world.cover=cover;
       const p=take('Z');if(p){crouch=!crouch;me_('cloth',.45);world.crouch=crouch;}
       if(recovery>0){recovery-=dt;Object.assign(world,{recovering:true,guardX:gx,guardY:gy});return;}world.recovering=false;
       let lateral=(held.R?1:0)-(held.L?1:0), forward=(held.F?1:0)-(held.B?1:0);const oldX=x,oldY=y;
       const velocity=(crouch?1.30:2.40)*(onService?.88:wetSide&&allocation==='lower'?.78:1), speedScale=forward&&lateral?.78:1;
       // A real lateral drainage recess is connected by a short aperture.
       const aperture=Math.abs(y-recessY)<2.35,width=galleryWidth(y);
       const low=aperture&&recessSide<0?-6.4:-width,high=aperture&&recessSide>0?6.4:width;
       const mx=lateral*1.65*velocity/2*dt*speedScale-(pressurePush?steamSide*.62*dt:0),my=forward*velocity*dt*speedScale;
       // Existing direct route stays unchanged. Once the optional gate is
       // released, walk the union of the actual connected rectangles.
       if(serviceGate){
         const nx=x+mx;if(allowed(nx,y))x=nx;
         const ny=y+my;if(allowed(x,ny))y=ny;
       }else{
         x=clamp(x+mx,low,high);const side=aperture&&x*recessSide>width+.05;
         y=clamp(y+my,side?recessY-2.25:0,side?recessY+2.25:len);
       }
       const service=inServiceAt(x,y),outside=!service&&aperture&&x*recessSide>width+.05;
       if(service!==onService){
         onService=service;
         if(service){serviceOrigin=y<12?'near':'far';serviceMid=false;if(!serviceHinted){serviceHinted=true;serviceLine='n3c_pressure_open';}
           PB.setRoom(.56,.15,3800,.02);waters.forEach(v=>v.y=-2.4);vents.forEach(v=>{v.src.y=-2.4;v.hissSrc.y=-2.4;});S.surveyLandmarks=[{id:'service-entry',title:'Entry chain',x:serviceGeo.entrance.x,z:-serviceGeo.entrance.y,found:true},{id:'service-end',title:'Exit chain',x:serviceGeo.exit.x,z:-serviceGeo.exit.y,found:false}];
         }else{
           S.surveyLandmarks=[];PB.setRoom(...hallRoom);waters.forEach(v=>v.y=0);vents.forEach(v=>{v.src.y=0;v.hissSrc.y=0;});
           if(serviceOrigin==='near'&&serviceMid&&y>=20.8&&!serviceUsed){serviceUsed=true;store.set('epic.pressureWalkwayUsed',true);serviceLine='n3c_pressure_exit';}
           serviceOrigin=null;serviceMid=false;
         }
       }
       if(onService&&y>=10&&y<=18)serviceMid=true;
       if(outside!==inRecess){inRecess=outside;S.surveyLandmarks=outside?[{id:'safe-recess-'+section,title:'Drainage recess',x:recess.x,z:-recess.y,found}]:onService?S.surveyLandmarks:[];PB.setRoom(...(outside?[.28,.045,3200,.012]:onService?[.56,.15,3800,.02]:hallRoom));if(outside&&machine)machine.fade(.08,.3);else if(machine)machine.fade(.72,.4);}
       // Audible independent chain cues at the gate and far end, never an
       // arbitrary directional voice or an apparent sound wall.
       if(serviceAvailable&&t>serviceSound&&(PB.focusEnd||0)<=t&&PB.focus<.22){
         if(onService){
           // Sound originates at actual successive rail joints. Until the
           // corner, a near joint leads to the outer run; then follow the
           // far joint and lastly the exit chain across the gallery.
           const q=y>20.8?serviceGeo.exit:x<7&&y<9?{x:7.8,y:6.5}:{x:7.8,y:22};
           pulse('chain',q.x,-q.y,.74,.08);serviceSound=t+2.65;
         }else if(!serviceUsed&&y<12){const q=serviceGate?{x:7.8,y:6.5}:serviceGeo.entrance;pulse('chain',q.x,-q.y,.72,.18,.65);serviceSound=t+2.9;}
         else serviceSound=t+1.1;
       }
       if(serviceLine&&(PB.focusEnd||0)<=t&&PB.focus<.20&&(onService||Math.hypot(x-gx,y-gy)>4.5)){
         const line=serviceLine;serviceLine=null;bark(line);if(line==='n3c_pressure_exit')journal('pressure-walkway','The elevated service walkway',line);
       }
       if(big&&!outside){const throat=y>len*.67;if(throat!==roomTight){roomTight=throat;PB.setRoom(...(throat?[.82,.25,2100,.023]:hallRoom));machine?.fade(throat?.28:.72,.55);}}
       if(pressurePush&&!pressureLast)pulse('ep_platform_creak',steamSide*4,-y,.7,.23);pressureLast=pressurePush;
       clue.g=found?0:outside?.8:.50;
       const inspect=take('I');
       if(inspect&&serviceAvailable&&!serviceGate&&x>=1.5&&Math.abs(y-serviceGeo.entrance.y)<1.65){
         serviceGate=true;world.serviceGate=true;pulse('ep_hatch',serviceGeo.entrance.x,-serviceGeo.entrance.y,.9,.14,.8);me_('ok',.30);
       }else if(inspect&&outside&&Math.hypot(x-recess.x,y-recessY)<2.4&&!found){
         found=true;if(S.surveyLandmarks?.[0])S.surveyLandmarks[0].found=true;clue.stop(.18);lastBark=t;me_('ok',.3);
         if(secretId==='tunnel-tools'){if(!store.get('epic.pressureSpareBolt',false)){boltCount++;store.set('epic.pressureSpareBolt',true);}pendingDiscovery={id:secretId,line:'dc_tunnel_tools',title:'A hidden toolbox'};}
         else if(secretId==='tunnel-note'){pendingDiscovery={id:secretId,line:'dc_tunnel_note',title:'A fugitive’s message'};}
         world.discovered=secretId||'shelter';
       }
       if(pendingDiscovery&&(PB.focusEnd||0)<=t&&PB.focus<.25){const v=pendingDiscovery;pendingDiscovery=null;bark(v.line,{fix:true,x:.35,z:-.55,g:1.1,wet:.04});journal(v.id,v.title,v.line);lastBark=t;}
       if(inRecess&&world.recoveries>0&&!restSpoken&&!pendingDiscovery&&(PB.focusEnd||0)<=t&&PB.focus<.20){restSpoken=true;ncb('p_recovery');}
       world.cover=cover||onService||inRecess;
       if(section===1)S.aid=onService?'n3c_pressure_open':serviceAvailable&&!serviceGate&&x>=1.5&&Math.abs(y-serviceGeo.entrance.y)<2?'n3c_ward_post':id('t20');
       put(x,-y);
       const requested=!!(lateral||forward),moving=Math.hypot(x-oldX,y-oldY)>.003;
       if(requested&&!moving&&t>wallAt){me_('bump',.21);wallAt=t+1.05;}
       if(take('A')){
         if(boltCount>0){
           if(boltCount===1&&store.get('epic.pressureSpareBolt',false)&&world.spareBoltSpentBase)store.set('epic.pressureSpareBolt',false);else world.spareBoltSpentBase=true;boltCount--;boltAt=t+.55;boltX=x>=0?-3.7:3.7;
           boltY=clamp(y+(gy>y?-5:5),2,len-2);
           fx('lw_throw',{fix:true,x:x>=0?-.55:.55,z:-1,g:.65,wet:.13});
         }else me_('no',.18);
       }
       if(boltAt&&t>=boltAt){
         pulse('clunk',boltX,-boltY,1.06,.30);
         if(Math.hypot(gx-boltX,gy-boltY)<16){
           // This is a second real acoustic target, at the bolt impact rather
           // than the player. Fresh nearby footsteps can betray the diversion.
           heardX=boltX;heardY=boltY;lastHeard=t;susp=.82;divertUntil=t+4;world.diversions=(world.diversions||0)+1;
           if((PB.focusEnd||0)<=t&&!inRecess)barkc('t11',near(gx,-gy,1.05));
         }
         boltAt=0;
       }
       if(requested&&moving&&(st<=0)){if(onService){serviceFoot^=1;footstep(serviceFoot?1:-1,{surface:'metal',g:crouch?.45:.9,wet:.12,rate:1.04});}else stepAt(x,-y,crouch,wetSide?['slap0','slap1','slap2']:foot);st=crouch?.68:.4;}st-=dt;
       // Patrol hears movement in a directional radius, and walks to the last actual sound.
       const dist=Math.hypot(x-gx,y-gy), hearing=(crouch?1.55:still?5.3:5.8)*((inRecess||onService)?.025:hiss?.28:wetSide?(allocation==='shared'?.62:.31):1)/soft();
       if(!onService&&moving&&dist<hearing&&(t>=divertUntil||dist<2)){lastHeard=t;heardX=x;heardY=y;divertUntil=-100;susp=Math.min(1,susp+dt*(crouch?.25:.95)/soft());}
       else susp=Math.max(0,susp-dt*.31);
       const diverted=t<divertUntil,search=diverted||t-lastHeard<3.5&&susp>.17;
       if(search){dx=heardX;dy=heardY;}else{
         dx=(big?4.2:still?2.15:2.8)*Math.sin(elapsed*.48+n*1.37);dy=len*.54+Math.sin(elapsed*(still?.17:.21)+n*2.11)*len*.26;
       }
       // Warn at the moment he starts looking for you, not when he is nearly on you.
       if(search&&!diverted&&!world.search&&!inRecess&&!onService&&t>breathAt-.3){me_('heart',.42);breathAt=t+1.3;world.alerts=(world.alerts||0)+1;}
       const guardOldX=gx,guardOldY=gy,delta=Math.hypot(dx-gx,dy-gy), guardSpeed=search?[traced?2.15:1.95,2.10,warned?1.80:2.30][section]:[1.10,1.28,1.38][section];
       if(delta>.13){gx+=(dx-gx)/delta*Math.min(delta,guardSpeed*dt);gy+=(dy-gy)/delta*Math.min(delta,guardSpeed*dt);}
       gy=clamp(gy,4,len-2);const lim=galleryWidth(gy)-.3;gx=clamp(gx,-lim,lim);
       if(t>=gt){if(Math.hypot(gx-guardOldX,gy-guardOldY)>.003){fx(pick(boot),{mode:'poi',x:gx,z:-gy,y:onService?-2.0:0,g:search?.88:.67,ref:3.2,wet:still?.07:.22,rate:rnd(.92,1.08),invariant:true});gt=t+(search?.30+rnd(0,.12):.43+rnd(0,.31));}else{fx('cloth',{mode:'poi',x:gx,z:-gy,g:.18,wet:.12});gt=t+1.8;}}
       if(!inRecess&&!onService&&susp>.5&&t-lastBark>7.5&&(PB.focusEnd||0)<=t&&PB.focus<.25){barkc(susp>.8?'t12':'t11',near(gx,-gy,1.15));lastBark=t;}
       // Your own pulse says how close he is. Sneaking up on him makes no sound he can hear, so nothing else warned you.
       if(!inRecess&&!onService&&(search&&!diverted||dist<4.2)&&t>breathAt){me_('heart',dist<2.6?.44:susp>.82?.4:.3);breathAt=t+(dist<2.6?.5:dist<4.2?.85:1.3);}
       if(!search&&y>len*.75&&checkpoint<len*.70){checkpoint=len*.70;world.checkpoint=checkpoint;}else if(!search&&y>len*.5&&checkpoint===0){checkpoint=len*.48;world.checkpoint=checkpoint;}
       // Interception causes a retreat/checkpoint, not a combat lock or terminal failure.
       if(!inRecess&&!onService&&dist<1.15&&search){world.recoveries++;S.falls++;pulse('bump',gx,-gy,.7);if((PB.focusEnd||0)<=t)barkc('t14');me_('breath',.55);y=checkpoint;x=gx>=0?-2.6:2.6;crouch=true;susp=0;lastHeard=-100;divertUntil=-100;gx=-x;gy=Math.min(len-3,y+10);put(x,-y);recovery=1.8;clearInput();world.crouch=true;}
       Object.assign(world,{x,y,guardX:gx,guardY:gy,alarm:susp,search,steamSide,wetSide,steaming:hiss,pressurePush,bolt:boltCount>0,boltCount,spareBolt:!!store.get('epic.pressureSpareBolt',false),inRecess,diverted,searchX:heardX,searchY:heardY,inService:onService,serviceGate,serviceUsed});
       if(y>=len-.45){passed=true;}
     });
     try{await until(()=>passed);}finally{off();}
     mode('none');pulse('ep_hatch',0,-len,.9);await wait(.22);const tail=Math.max(0,(PB.focusEnd||0)-PB.now());if(tail>.1)await wait(tail);if(pendingDiscovery){await dc(pendingDiscovery.line,{fix:true,x:.3,z:-.6,g:1.1,wet:.04});journal(pendingDiscovery.id,pendingDiscovery.title,pendingDiscovery.line);pendingDiscovery=null;}
     if(serviceLine&&serviceUsed){await dc(serviceLine);if(serviceLine==='n3c_pressure_exit')journal('pressure-walkway','The elevated service walkway',serviceLine);}
   }finally{help.close();silenceLocal([...vents.flatMap(v=>[v.src,v.hissSrc]),...waters,hatch,clue,machine,waterFlow]);S.surveyLandmarks=[];mode('none');}
 }
 const tunnels={id:'pressure-tunnels',after:7,name:'Pressure Tunnels',need:()=>[...need('t',[...common,'ns6_hatch_locator','ns4_pressure_high','ns5_water_steady','ep_waterpump','ep_valve_clunk','ep_factory','lw_drip','ep_alarm_distant','lw_crypt','lw_throw','ep_clockwork','tapehiss']),...V(/^dc_tunnel_/,/^nc_p_/,/^n3c_pressure_/,'n3c_ward_post')],async go(){
   state('tunnel-intro');store.set('epic.pressureWalkwayUsed',false);store.set('epic.pressureSpareBolt',false);put(0,0);PB.setRoom(3.3,.65,1650,.07);
   const amb=play('lw_crypt',{loop:true,mode:'bed',g:.23});
   pulse('whistle',-4,-17,.72,.72);await sayc('t1');await wait(1.0);await nc('p_entry');await strides(3,{wet:.45});await wait(.3);await sayc('t8');
   // the same feet, crouched: what the instruction sounds like
   me_('cloth',.24);await wait(.25);await strides(3,{g:.42,every:.72,wet:.4});await wait(.2);await sayc('t31');
   if(store.get('epic.wardTrace',false))await nc('p_trace');
   if(store.get('epic.flood.rescue',false))await nc('p_rescue');
   await hunt(0);
   // Exit the violence into a small valve lock, let the vault revelation
   // register before we squeeze down toward the water.
   amb.fade(.028,.55);PB.setRoom(.55,.08,3200,.018);await wait(.55);await sayc('t15');await strides(3,{wet:.10});await wait(.55);await sayc('t3');await wait(.45);await sayc('t4');await strides(4,{surface:'wet',wet:.25});await wait(.35);
   const allocation=store.get('epic.waterAllocation',null);if(allocation==='shared')await nc('p_shared');else if(allocation==='lower')await nc('p_lower');else await sayc('t20');
   await hunt(1);
   await seq(['t21','t23','t24']);state('capsule-choice');S.aid=id('t24');
   const takeIt=(await choose('Carry the hidden capsule','Leave it in place'))==='L';
   store.set('epic.capsule',takeIt?'carried':'left');store.set('epic.capsuleDecoded',false);me_(takeIt?'clunk':'cloth',.38);await sayc(takeIt?'t25':'t26');
   // Listen in truly reduced noise. The last footsteps become the threat.
   // All needed route information precedes the sudden hush. The player
   // then hears the quiet itself rather than another stack of dialogue.
   if(store.get('epic.listening.givePass',false))await nc('p_pass');await strides(3,{wet:.16});await wait(.35);await sayc('t27');
   amb.fade(.010,.55);PB.setRoom(.32,.06,2900,.014);await wait(.6);await nc('p_still',{g:1.4});await wait(1.05);await hunt(2);
   await seq(['t29','t30']);store.set('epic.tunnelsComplete',true);amb.stop(.55);
 }};
 // The relay deck is a free-roam breather, not another forced corridor.
 async function deck(){
   put(0,0);PB.setRoom(.40,.10,6900,.018);
   const world=state('tower-deck',{near:null,discoveries:[],deck:true});
   const goal={x:0,z:-10};const spaces=[
      {id:'tower-clamp',title:'A rail safety clamp',x:-14,z:-4,mouth:{x:-6,z:-4},n:'ep_rope',line:'dc_tower_clamp'},
      {id:'tower-transmission',title:'The lost transmission',x:14,z:-9,mouth:{x:6,z:-7},n:'ep_comms_static',line:'dc_tower_testimony'},
      {id:'tower-wind-flag',title:'A wind flag',x:0,z:-24,mouth:{x:-14,z:-11},mouth2:{x:14,z:-15},n:'ep_wind_tower',line:'n3c_tower_flag'}
   ];
   const map=acousticMap([[-8,8,-13,5],[-12,-5,-6,-2],[-18,-10,-10,2],[5,12,-9,-5],[10,18,-14,-1],
      [-18,-13,-24,-8],[13,18,-24,-12],[-18,18,-27,-20]],
    [{name:'Exposed rear gantry',test:(x,z)=>z<-19,room:[.12,.025,7900,.006],rate:.81,stepWet:.035},
     {name:'Sheltered winch and radio niches',test:(x,z)=>Math.abs(x)>10&&z>-15,room:[.56,.18,3600,.028],rate:.92,stepWet:.17},
     {name:'The open relay deck',test:()=>true,room:[.4,.11,6900,.018],rate:.91,stepWet:.10}]);
   PB.map=map;S.surveyLandmarks=[{id:'tower-panel',title:'Relay panel',...goal,found:false},...spaces.map(v=>({id:v.id,title:v.id==='tower-clamp'?'Rope rattling':v.id==='tower-transmission'?'Distant radio':'Wind beyond the rail',x:v.x,z:v.z,found:false}))];const sources=spaces.map((v,i)=>{const steady=v.id==='tower-wind-flag';return {...v,done:false,steady,nextCue:PB.now()+i*.83,src:steady?play(v.n,{x:v.x,z:v.z,loop:true,mode:'poi',g:0,ref:7,wet:.07}):null,leak:steady?play(v.n,{...v.mouth,loop:true,mode:'poi',g:0,ref:5,wet:.07}):null,leak2:v.mouth2?play(v.n,{...v.mouth2,loop:true,mode:'poi',g:0,ref:5,wet:.06}):null};});
   world.discoveryClues=sources.map(v=>({id:v.id,x:v.x,z:v.z}));let nextFlagClue=0,nextLeak=0;const leaks=tick((dt,t)=>{if(t<nextLeak)return;nextLeak=t+.12;for(const v of sources)if(!v.done){const walking=S.mode==='walk',flag=v.id==='tower-wind-flag',occluded=walking&&!map.sight(PB.me,v);
     if(v.steady){v.src.g=walking?.42:.04;v.leak.g=occluded?.20:0;if(v.leak2)v.leak2.g=occluded?.20:0;}
     else if(walking&&t>=v.nextCue&&PB.focus<.18){
       v.src?.stop(.12);const q=occluded?v.mouth:v;v.src=play(v.n,{x:q.x,z:q.z,mode:'poi',skipMap:occluded,g:occluded?.42:1.12,ref:occluded?5:7,wet:.07});
       v.nextCue=t+(v.src.dur||2.5)+rnd(1.1,2.3);
     }else if(!walking){v.src?.stop(.10);v.src=null;}
     if(v.id==='tower-wind-flag'&&S.mode==='walk'&&t>=nextFlagClue&&(PB.focusEnd||0)<=t&&PB.focus<.18){nextFlagClue=t+3.6;fx('ns3_flag_snap',{x:v.x,z:v.z,y:1.7,g:.82,ref:7,wet:.06,mode:'poi'});}
   }});
   const panel=play('ep_clockwork',{...goal,loop:true,mode:'poi',g:.9,ref:5,wet:.06}),air=play('ep_wind_tower',{mode:'bed',loop:true,g:.20});
   const below=[play('ep_rail_amb',{loop:true,x:-13,z:-22,y:-20,g:.52,ref:10,wet:.04})];
   let bell=null,nextBell=PB.now()+3.5;const bellTick=tick((dt,t)=>{if(S.mode!=='walk'){bell?.stop(.18);bell=null;return;}if(t>=nextBell&&PB.focus<.18){bell?.stop(.15);bell=play('ep_bell_air',{x:17,z:-18,y:-14,g:.32,ref:9,wet:.035});nextBell=t+rnd(10,14);}});
   const hint=PB.lines?.nl_tower_route?'nl_tower_route':'nc_b_route';
   await say(hint,null,{gap:.06});setConfirmGoal(goal,1.9,'nb_exit');S.aid=hint;mode('walk');
   const go=navigateMap(map,{speed:3.45,stepGain:.45,onZone:zone=>{S.area=world.area=zone.name;PB.setRoom(...zone.room);air.fade(zone.name==='Exposed rear gantry'?.34:zone.name.startsWith('Sheltered')?.085:.20,.4);}}),end=routeCue(map,goal,panel,{name:'ep_clockwork'});let prompted=null,nearVoice=null;
   try{
     let done=false;
     while(!done){
       const p=await until(()=>{
         if(S.mode!=='walk')return false;
         const v=sources.find(v=>!v.done&&rel(v.x,v.z).d<2.5&&map.sight(PB.me,v));world.near=v?.id||null;
         if(v&&take('I'))return {v};
         if(v&&prompted!==v.id&&(PB.focusEnd||0)<=PB.now()&&PB.focus<.18){prompted=v.id;nearVoice=bark('da_near');}
         if(!v)prompted=null;
         if(confirmArrival(goal,1.9,map,'nb_exit'))return {done:true};
         // An Interact away from a visible object is consumed here, never
         // banked until the player later reaches another room.
         if(take('I'))me_('no',.13);
         return false;
       });
       if(p.v){const v=p.v;if(nearVoice&&!nearVoice.dead)nearVoice.stop(.06);mode('none');PB.zoomOn=false;world.phase='tower-discovery';world.near=null;v.done=true;
         const found=S.surveyLandmarks?.find(x=>x.id===v.id);if(found){found.found=true;found.title=v.title;}v.src?.stop(.15);v.leak?.stop(.15);v.leak2?.stop(.15);bell?.stop(.12);panel.fade(.15,.1);below.forEach(v=>v.fade(.05,.3));
         if(v.id==='tower-clamp'){fx('ns_rope_tension',{fix:true,x:-.68,z:-.58,g:.45,wet:.08});fx('chain',{fix:true,x:-.6,z:-.6,g:.7});await dc(v.line);store.set('epic.towerClamp',true);}
         else if(v.id==='tower-wind-flag'){fx('cloth',{fix:true,x:.45,z:-.7,g:.65,wet:.05});fx('ns_rope_tension',{fix:true,x:.48,z:-.6,g:.48,wet:.045});await dc(v.line);store.set('epic.towerWindFlag',true);}
         else{me_('tapeon',.40);await dc(v.line,{fix:true,x:.3,z:-.8,g:1.08,wet:.06});await dc('dc_tower_reply');fx('dial',{fix:true,x:.22,z:-.65,g:.56,wet:.035});store.set('epic.towerReturnKnown',true);}
         journal(v.id,v.title,v.line);world.discoveries.push(v.id);world.phase='tower-deck';panel.fade(.9,.2);below.forEach((v,i)=>v.fade(i?.44:.52,.5));setConfirmGoal(goal,1.9,'nb_exit');S.aid=hint;mode('walk');}
       else done=true;
     }
   }finally{end();go();panel.stop(.15);air.stop(.15);below.forEach(v=>v.stop(.15));bellTick();bell?.stop(.14);leaks();sources.forEach(v=>{v.src?.stop(.15);v.leak?.stop(.15);v.leak2?.stop(.15);});PB.map=null;S.surveyLandmarks=[];S.goal=S.nav=null;S.aid=S.area=null;mode('none');}
 }
 async function relay(index){
   let target=[2,3,1,2][index], order=[[3,1,2],[1,3,2],[1,2,3],[2,3,1]][index];
   let world=state('relay',{index:index+1,target,order,ready:false,tries:0});PB.setRoom(.9,.27,5000,.035);put(0,0);
   mode('epc-signal');S.aid=id('b6');let replayRequested=false;
   S.replayAction=()=>{if(world.ready)replayRequested=true;};
   async function demonstration(){
      world.ready=false;replayRequested=false;clearInput();for(let j=0;j<target;j++){pulse('clunk',0,-1,.72,.04);await wait(.39+(index===2?.06:0));}await wait(.55);
      for(let side=0;side<3;side++){for(let j=0;j<order[side];j++){pulse('clunk',(side-1)*4,-3,.95,.15);await wait(.39+(index===1?.04:0));}await wait(.54+(side===1?.14:0));}
      clearInput();world.ready=true;me_('tick',.32);
   }
   for(;;){
     await demonstration();
     const p=await until(()=>replayRequested?{k:'Z'}:take('LMRZ'));if(p.k==='Z')continue;
     if(order['LMR'.indexOf(p.k)]===target){world.ready=false;S.replayAction=null;me_('ok',.4);mode('none');if(index===0)await sayc('b8');else{pulse('ep_valve_clunk',0,-1,.8,.08);await wait(.22);}return;}
     world.tries++;me_('no',.35);mode('none');await sayc('b9');mode('epc-signal');
   }
 }
 async function span(index){
   const secured=store.get('epic.towerClamp',false),flag=store.get('epic.towerWindFlag',false),delivery=store.get('epic.rail.delivery',false),returnKnown=store.get('epic.towerReturnKnown',false),remote=index===1,brakeEnd=(delivery?6.15:5.25)+(returnKnown?.50:0),len=index===0?18:23, world=state('span',{index:index+1,len,y:0,lean:0,windSide:0,windOn:false,slips:0,brake:false,brakeWindows:0,windFlag:flag,flagWarning:false,returnKnown,brakeEnd:remote?brakeEnd:0});
   PB.setRoom(.45,.12,6500,.025);put(0,0);mode('epc-span');S.aid=id('b16');
   const wind=play('ep_wind_tower',{loop:true,x:4.8,z:-1,y:1.6,g:.58,ref:5,wet:.035,mode:'poi',priority:'critical'});
   const thrum=play('ep_rail_amb',{loop:true,x:-6,z:-len*.52,y:-21,g:.48,ref:10,wet:.03});
   const brakeMotor=remote?play('ep_waterpump',{loop:true,x:4,z:-len*.58,y:-4,g:.03,ref:4,wet:.08}):null;
   const rope=play('ep_rope',{loop:true,x:0,z:-len,g:.7,ref:5,mode:'poi',wet:.14});
   let y=0,lean=0,checkpoint=0,clock=PB.now(),st=0,previousWind=0,lock=0,lastHint=-100,done=false,brakeOn=false,brakeKnock=0,alarmSaid=false,brakeCount=0,flagCycle=-1;
   const help=tactical(world,dt=>{clock+=dt;lastHint+=dt;if(brakeKnock)brakeKnock+=dt;},()=>{
     if(flag&&world.flagWarning&&!world.windOn){clock+=Math.max(0,.70-(world.gustStartsIn||0));flagCycle=-1;world.flagWarning=false;}
   });
   try{
    const off=tick((dt,t)=>{
      if(help.frozen(dt))return;
      const e=t-clock,pattern=index===0?8.3:8.8,cycle=Math.floor(e/pattern),phase=e%pattern;
      const side=((cycle+index)%2===0?1:-1),start=1.4+.45*Math.sin(cycle*2.2+index);
      // Finn physically opens an old brake, buying a real low-force crossing
      // window. The delivered parcel supplies a more stable return circuit.
      const brake=remote&&phase>=1.25&&phase<brakeEnd;
      const gustStart=remote?Math.max(start,brakeEnd):start,gustEnd=start+(index===0?3.6:5.9);
      const gust=phase>=gustStart&&phase<gustEnd;
      // Publish current mechanics before their corresponding audible cue.
      Object.assign(world,{windSide:side,windOn:gust,brake});
      // The optional physical flag anticipates actual onset, including the
      // later start when Finn's brake is holding the wind. One short,
      // localized fabric snap, never overlapping the critical double knock.
      if(flag&&phase>=gustStart-.70&&phase<gustStart&&gustStart<gustEnd&&flagCycle!==cycle){
        flagCycle=cycle;world.flagWarning=true;play('ns3_flag_snap',{mode:'poi',skipMap:true,invariant:true,x:side*2.1,z:-y-.6,y:1.4,g:.94,ref:3,wet:.025});
      }
      if(gust||phase<gustStart-.70||!(gustStart<gustEnd))world.flagWarning=false;
      world.gustStartsIn=gustStart<gustEnd?Math.max(0,gustStart-phase):null;
      if(brake&&!brakeOn){brakeCount++;world.brakeWindows=brakeCount;pulse('tick',2.1,-y-.5,1.0,.02);brakeKnock=t+.22;if(brakeMotor)brakeMotor.fade(.56,.22);}
      if(!brake&&brakeOn&&brakeMotor)brakeMotor.fade(.025,.2);brakeOn=brake;
      if(brakeKnock&&t>=brakeKnock){pulse('tick',2.1,-y-.5,.90,.025);pulse('ep_valve_clunk',3,-y-2,.47,.05);brakeKnock=0;}
      if(remote&&!flag&&!alarmSaid&&brake&&brakeCount>=(delivery?2:1)&&phase>2.6&&PB.focus<.20){alarmSaid=true;ncb('b_noise',{x:-8,z:5,y:3,g:.92,wet:.09});}
      const sideInput=(held.R?1:0)-(held.L?1:0);
      wind.x=side*4.1;wind.z=-y-.6;wind.g=gust?1.23:brake?.08:.26;
      if(gust&&previousWind!==side){pulse('ep_platform_creak',side*1.8,-y-.2,.61,.08);previousWind=side;}
      if(!gust)previousWind=0;
      if(lock>0){lock-=dt;Object.assign(world,{windSide:side,windOn:gust,brake});return;}
      // The safety rail holds automatically at rest; forward steps require balance.
      const impulse=gust?side*(secured?.34:.58):0;
      lean=clamp(lean+(impulse+sideInput*1.65)*dt,-1.35,1.35);
      if(!gust&&!sideInput||secured&&!held.F&&!sideInput)lean*=Math.pow(brake?.07:.20,dt);
      if(held.F&&Math.abs(lean)<.63){y=Math.min(len,y+1.55*dt);if(st<=0){stepAt(lean*.48,-y,false,index===0?boot:foot);st=.45;}}
      if(held.F&&Math.abs(lean)>.63&&st<=0){pulse('ep_platform_creak',Math.sign(lean)*.65,-y,.66,.08);st=.45;if(!gust&&t-lastHint>8&&(!flag||phase>=gustStart||gustStart-phase>3.5)){barkc('b19');lastHint=t;}}
      if(held.F&&Math.abs(lean)>1.03){world.slips++;checkpoint=Math.floor(y/6)*6;y=checkpoint;lean=0;clearInput();lock=1.4;me_('cloth',.55);barkc('b21');}
      st-=dt;put(lean*.58,-y);Object.assign(world,{y,lean,windSide:side,windOn:gust,checkpoint,brake});
      if(y>=len-.1)done=true;
    });
    try{await until(()=>done);}finally{off();}
    mode('none');pulse('ep_shutter',0,-len,.7,.1);await wait(.30);if(remote&&!alarmSaid)await nc('b_noise',{x:-8,z:5,y:3,g:.85,wet:.09});const tail=Math.max(0,(PB.focusEnd||0)-PB.now());if(tail>.1)await wait(tail);
   }finally{help.close();silenceLocal([rope,wind,thrum,brakeMotor]);mode('none');}
 }
 const tower={id:'broken-signal-tower',after:7,name:'Broken Signal Tower',need:()=>[...need('b',[...common,'ep_bell_air','ep_comms_static','ns6_radio_carrier','ep_wind_tower','ep_rail_amb','ep_valve_clunk','ep_clockwork','ep_waterpump','tapeon','zin','zout']),...V(/^dc_tower_/,/^nc_b_/,'n3c_tower_flag','nl_tower_route','nb_exit','da_near'),'ns_rope_tension','ns3_flag_snap'],async go(){
   store.set('epic.towerClamp',false);store.set('epic.towerWindFlag',false);store.set('epic.towerReturnKnown',false);store.set('epic.finnExposed',false);state('tower-intro');PB.setRoom(.4,.11,6900,.018);put(0,0);
   const air=play('ep_rail_amb',{loop:true,x:16,z:-18,y:-18,g:.075,ref:10,wet:.03,rate:.94}),radio=play('ns6_radio_carrier',{loop:true,fix:true,x:.5,z:-.2,g:.055,wet:.01});
   await nc('b_open');await deck();await sayc('b3',{x:-3,z:-12,y:4,g:1.05,wet:.04});await sayc('b4');await wait(.35);await strides(3,{surface:'metal',wet:.14});await wait(.25);await sayc('b5');await wait(.8);await sayc('b6');await relay(0);
   // A player-chosen capsule still unlocks a separate suppressed circuit.
   // Two required relays suffice: the middle one is now Finn's engineering
   // work, rather than another identical match.
   if(store.get('epic.capsule','left')==='carried'){await sayc('b29');me_('clunk',.42);await relay(3);await sayc('b11');await sayc('b12',{fix:true,x:.6,z:-.25,g:.98,wet:.035});await sayc('b13');store.set('epic.capsuleDecoded',true);}
   await sayc('b14');await relay(2);
   radio.stop(.3);await seq(['b15','b16']);await span(0);
   // Here a moment of perspective, then Finn shows his own initiative.
   air.fade(.12,.5);await wait(.45);await seq(['b23','b24']);
   if(store.get('epic.rail.delivery',false))await nc('b_delivery');
   await nc('b_risk');store.set('epic.finnExposed',true);await span(1);
   await nc('b_ack');await nc('b_reply');await strides(4,{surface:'metal',wet:.16});await strides(1,{g:1.15,wet:.16});await wait(.25);await nc('b_safe');
   await wait(.5);await seq(['b25','b26']);await wait(.6);await seq(['b27','b28']);air.stop(.55);store.set('epic.towerComplete',true);
 }};
 // Charlie and the player share the actual mechanical load. This is a
 // short reprise of the tower's learned balance control, not a tap-the-cue QTE.
 async function catches(){
   const world=state('hand-brace',{index:1,len:1,y:0,lean:0,windSide:-1,windOn:true,slips:0,weight:0,charlieLoad:0});
   put(0,0);PB.setRoom(.7,.23,2600,.018);await nc('h_hold',{fix:true,x:-.75,z:-.65,g:1.12,wet:.10});
   mode('epc-span');S.aid='nc_h_hold';let weight=0,lean=0,lastCreak=0,done=false,loadSide=-1,engaged=false;
   const plate=play('ep_rope',{loop:true,fix:true,x:-.65,z:-.55,g:.20,wet:.12});
   const ch=play('breath',{loop:true,fix:true,x:-1.0,z:-.55,g:.16,wet:.06,rate:.8});
   const help=tactical(world,dt=>{lastCreak+=dt;});
   const off=tick((dt,t)=>{if(help.frozen(dt))return;
     const brace=(held.R?1:0)-(held.L?1:0);const pushing=!!held.F;
     if(pushing&&!engaged){engaged=true;pulse('ep_platform_creak',-.7,-.6,.75,.13);}
     lean=clamp(lean+(pushing?loadSide*.53:loadSide*.18)*dt+brace*1.75*dt,-1.15,1.15);
     if(!pushing&&!brace)lean*=Math.pow(.25,dt);
     const stable=Math.abs(lean)<.58;
     if(pushing&&stable)weight=Math.min(1,weight+dt*.29);else if(!pushing)weight=Math.max(0,weight-dt*.028);
     plate.g=pushing?.28+.4*(1-weight)+Math.abs(lean)*.17:.12;ch.g=.18+.28*weight;
     plate.x=lean*.64-.55;
     if(pushing&&Math.abs(lean)>.58&&t-lastCreak>.65){pulse('ep_platform_creak',Math.sign(lean)*.85,-.55,.57,.10);lastCreak=t;}
     Object.assign(world,{weight,y:weight,lean,charlieLoad:weight*.8,windOn:pushing,windSide:loadSide});
     if(weight>=1)done=true;
   });
   try{await until(()=>done);}finally{off();help.close();plate.stop(.2);ch.stop(.2);}
   mode('none');pulse('tick',-.75,-.6,1.1,.05);await wait(.24);pulse('tick',-.75,-.6,.9,.06);pulse('ep_valve_clunk',-.7,-.65,.83,.11);
   fx('ns3_brace_grip',{fix:true,x:-.68,z:-.58,g:.47,wet:.045});fx('ns_rope_tension',{fix:true,x:-.68,z:-.58,g:.24,wet:.04});await nc('h_ready',{fix:true,x:-.75,z:-.55,g:1.12,wet:.08});await nc('h_thanks');store.set('epic.charlieSharedLoad',true);
 }
 async function handRail(){
   // Charlie's taps follow the actual safe handrail; transverse choice is free at each stop.
   const sections=[{side:-1,len:9},{side:1,len:12}];
   for(let i=0;i<sections.length;i++){
    const {side,len}=sections[i],world=state('handrail',{section:i+1,side,len,x:0,y:0,ready:false,recoveries:0});
    put(0,0);PB.setRoom(...(i===0?[1.35,.38,2700,.045]:[2.6,.57,1850,.07]));
    const water=play('ns5_water_steady',{loop:true,x:i===0?.8:-1.2,z:-len*.58,y:i===0?-1.8:-3.0,g:i===0?.24:.31,ref:5,wet:i===0?.28:.40});
    const ch=play('ep_rope',{loop:true,x:side*2.6,z:-len,g:.65,ref:5,mode:'poi',wet:.36});
    mode('epc-rail');S.aid=id('h12');
    let x=0,y=0,st=0,tapAt=0,warnAt=0,stop=0,done=false,wallAt=-99,committed=false,priorTapAllowed=false;let start=PB.now();
    const help=tactical(world,dt=>{start+=dt;tapAt+=dt;warnAt+=dt;wallAt+=dt;},()=>{tapAt=PB.now()-.05;});
    const off=tick((dt,t)=>{if(help.frozen(dt))return;
      if(stop>0){stop-=dt;return;}
      const lateral=(held.R?1:0)-(held.L?1:0),forward=(held.F?1:0)-(held.B?1:0),oldX=x,oldY=y;
      x=clamp(x+lateral*1.8*dt,-2.8,2.8);
      const rail=(x*side>1.0);
      // A brief silence around a broken section tells a player to stop.
      // A loose span swings into alignment and is held by Charlie. His
      // tapping pauses while the rail is broken; begin listening before the
      // actual drop. Crossing the gap requires the distinct resumed tap.
      const gapStart=len*(i===0?.41:.57),gapEnd=gapStart+(i===0?1.25:1.75),nearGap=y>=gapStart-1.6&&y<gapEnd;
      const cycle=i===0?5.9:6.8,openFor=i===0?4.05:4.55,phase=((t-start+i*1.7)%cycle+cycle)%cycle;
      const railHeld=phase<openFor,edge=y>=gapStart-.10&&y<gapEnd;
      // A fresh invitation is issued only while enough open time remains.
      // Once the player actually steps onto the invited span, Charlie takes
      // its load until they cross or deliberately retreat. Never revoke a
      // valid invitation while the player is already on the broken span.
      const invitation=railHeld&&openFor-phase>=Math.max(0,gapStart-y)/1.48+.26;
      const canTap=!nearGap||committed||invitation;
      world.canTap=canTap;world.railHeld=railHeld||committed;
      if(canTap&&!priorTapAllowed)tapAt=t-.01;priorTapAllowed=canTap;
      if(t>tapAt&&canTap){pulse('tick',side*2.6,-Math.min(len,y+3),1.1,.2);tapAt=t+.7;}
      const passable=!edge||committed||(invitation&&canTap);
      if(forward>0&&rail&&passable&&canTap){const next=Math.min(len,y+1.48*dt);if(next>=gapStart-.10&&y<gapEnd&&invitation)committed=true;y=next;}
      else if(forward>0&&(!rail||!passable)&&y>0.1&&t>warnAt){committed=false;world.recoveries++;barkc('h15',{fix:true,x:side,z:-1,g:1.12,wet:.15});y=Math.max(0,y-(rail?1.0:1.2));warnAt=t+2.6;stop=.45;clearInput();}
      else if(forward<0){y=Math.max(0,y-1.1*dt);if(y<gapStart-.20)committed=false;}
      if(y>=gapEnd)committed=false;
      const moved=Math.hypot(x-oldX,y-oldY)>.003;
      if((lateral||forward)&&moved&&stop<=0&&st<=0){stepAt(x,-y,false,rail?boot:['slap0','slap1','slap2']);st=.55;}
      if((lateral||forward)&&!moved&&stop<=0&&t>wallAt){me_('bump',.19);wallAt=t+1.2;}
      st-=dt;
      put(x,-y);ch.z=-Math.min(len,y+3);ch.g=committed?.47:canTap?.34:.12;Object.assign(world,{x,y,rail,ready:true,canTap,passable,committed,railHeld:railHeld||committed});
      if(y>=len-.1)done=true;
    });
    try{await until(()=>done);}finally{off();help.close();silenceLocal([water,ch]);mode('none');}
    pulse('clunk',side*2,-len,.7);if(i===0)await seq(['h13','h14']);else if(i===1)await seq(['h16','h17','h18','h19']);
   }
 }
 async function yardLane(index){
   const hold=index===2,len=[8,9,10][index],cycle=[11.6,11.0,16.3][index],clearLen=[6.8,6.6,11.6][index],world=state('yard',{lane:index+1,len,y:0,open:false,cycle,stumbles:0,finnHolding:hold});
   put(0,0);PB.setRoom(.6,.17,6000,.03);
   const rail=play('ep_rail_amb',{loop:true,mode:'bed',g:.32}),motor=play('ns4_train_roll',{loop:true,x:-8,z:-6,g:.52,ref:6,mode:'poi',wet:.09});
   mode('epc-cross');S.aid=id('r4');
   let y=0,start=PB.now()+(hold?1.25:.85),previous=false,st=0,lock=0,lastBark=-100,done=false,wallAt=-99;
   let remind=false;
   const help=tactical(world,dt=>{start+=dt;lastBark+=dt;wallAt+=dt;},()=>{remind=true;});
   const off=tick((dt,t)=>{if(help.frozen(dt))return;
      const elapsed=t-start,phase=((elapsed%cycle)+cycle)%cycle,open=phase<clearLen;
      Object.assign(world,{open,remaining:open?clearLen-phase:cycle-phase});
      const changedOpen=open!==previous;if(changedOpen){previous=open;if(open){if(hold)pulse('ep_valve_clunk',-5,-6,.61,.08);me_('ep_cross_signal',.8);}else{
        pulse('ep_shutter',0,-6,.9,.09);
        if(y>.3&&y<len-.1){y=0;put(0,0);lock=.85;world.stumbles++;clearInput();me_('bump',.55);if(t-lastBark>4){barkc('r8');lastBark=t;}}
      }}
      if(remind){remind=false;if(!changedOpen&&open&&clearLen-phase>(len-y)/1.83+.10)me_('ep_cross_signal',.8);else if(!changedOpen&&!open)pulse('ep_shutter',0,-6,.66,.08);}
      motor.x=open?-11:-10+20*clamp((phase-clearLen)/(cycle-clearLen),0,1);motor.z=-6;motor.g=open?(hold?.025:.10):.88;
      if(lock>0){lock-=dt;Object.assign(world,{y,open,remaining:open?clearLen-phase:cycle-phase,locked:true});return;}
      const oldY=y;
      if(held.F){
        if(open){y=Math.min(len,y+1.83*dt);}
        else if(y>.3){y=0;lock=.85;world.stumbles++;clearInput();me_('bump',.55);if(t-lastBark>4){barkc('r8');lastBark=t;}}
      }else if(held.B){y=Math.max(0,y-dt*2.1);}
      if((held.F||held.B)&&Math.abs(y-oldY)>.003&&open&&st<=0){stepAt(0,-y,false,foot);st=.43;}else if((held.F||held.B)&&Math.abs(y-oldY)<=.003&&t>wallAt&&open){me_('bump',.19);wallAt=t+1.1;}st-=dt;put(0,-y);Object.assign(world,{y,open,remaining:open?clearLen-phase:cycle-phase,locked:lock>0});
      if(y>=len-.1)done=true;
   });
   try{await until(()=>done);}finally{off();help.close();silenceLocal([rail,motor]);mode('none');}
   me_('clunk',.42);await wait(.18);
 }
 async function dispatch(){
   const len=25,world=state('dispatch',{len,x:0,y:0,targetX:0});
   put(0,0);PB.setRoom(1.1,.35,3800,.05);
   const quad=play('quad',{loop:true,x:3.4,z:-len,g:1.2,ref:8,mode:'poi',wet:.13});
   const crane=play('ns4_train_roll',{x:-3.5,z:-len*.57,g:.48,ref:4,loop:true,wet:.14});
   const awning=play('ep_rail_amb',{loop:true,mode:'bed',g:.25});
   let opening=null,nextCreak=PB.now()+.6;
   let x=0,y=0,st=0,done=false,recognised=false,wallAt=-99,blockedSince=-99;
   mode('epc-rail');S.aid='nc_r_warning';
   const help=tactical(world,dt=>{wallAt+=dt;if(blockedSince>=0)blockedSince+=dt;nextCreak+=dt;});
   const off=tick((dt,t)=>{if(help.frozen(dt))return;
     // The fork physically opens toward the parked dispatch motor. A crane
     // occupies the other lane, not a target artificially glued ahead of the player.
     const target=3.4*clamp(y/(len*.35),0,1),ahead=3.4*clamp((y+4)/(len*.35),0,1);
     const f=(held.F?1:0)-(held.B?1:0),l=(held.R?1:0)-(held.L?1:0),oldX=x,oldY=y;
     crane.g=.30+.20*Math.sin(t*.8)**2;
     if(y<len*.45&&t>=nextCreak&&PB.focus<.18){opening?.stop(.1);opening=play('ep_platform_creak',{x:2.2,z:-8.3,mode:'poi',g:.31,ref:4,wet:.08});nextCreak=t+(opening.dur||3)+rnd(1.5,2.8);}else if(y>=len*.45){opening?.stop(.14);opening=null;}
     x=clamp(x+l*2.2*dt,-4.3,4.3);
     // An open diagonal fork is physically traversable early. Following the
     // genuine motor to the right should not strand the player before a
     // mathematical centre-line which the ear cannot perceive.
     if(f>0&&x>=target-1.9&&x<=ahead+1.9)y=Math.min(len,y+2.1*dt);
     else if(f<0)y=Math.max(0,y-dt*1.3);
     const moved=Math.hypot(x-oldX,y-oldY)>.003;
     if((f||l)&&moved&&st<=0){stepAt(x,-y,false,foot);st=.5;}
     if((f||l)&&!moved&&t>wallAt){fx('bump',{fix:true,x:x>target?.46:-.46,z:-.3,g:.26,wet:.05});wallAt=t+1.0;}
     if(f>0&&y===oldY){if(blockedSince<0)blockedSince=t;if(t-blockedSince>4&&PB.focus<.18){bark('nc_r_warning');blockedSince=t;}}
     else blockedSince=-99;
     st-=dt;put(x,-y);
     Object.assign(world,{x,y,targetX:target});
     if(!recognised&&y>len*.72&&(PB.focusEnd||0)<=t){recognised=true;barkc('r17');}
     if(y>=len-.1)done=true;
   });
   try{await until(()=>done);off();mode('none');if(!recognised)await sayc('r17');const tail=Math.max(0,(PB.focusEnd||0)-PB.now());if(tail>.1)await wait(tail);}finally{off();help.close();silenceLocal([quad,awning,crane,opening]);mode('none');}
 }
 async function finalEscape(hand){
    PB.map=null;S.surveyLandmarks=[];store.set('epic.charlieSharedLoad',false);store.set('epic.finnYardHold',false);PB.silence?.(.3);await wait(.35);put(0,0);state(hand?'escape-hand':'escape-run');S.aid=null;
    mode('none');
    if(hand){
      PB.setRoom(2,.52,3500,.09);
      let bells=play('ep_bell_air',{x:-4,z:-8,y:5,g:.28,wet:.36,ref:6}),nextBell=PB.now()+8,bellGain=.23;
      const bellTick=tick((dt,t)=>{const safe=S.mode==='none'||S.mode==='skip';if(!safe){bells?.stop(.15);bells=null;return;}if(t>=nextBell&&PB.focus<.18&&bellGain>.02){bells=play('ep_bell_air',{x:-4,z:-8,y:5,g:bellGain,wet:.32,ref:6});nextBell=t+rnd(9,13);}});
      try{
      const charPos={fix:true,x:.6,z:-1.2,g:1.12,wet:.13};
      for(const k of ['h1','h2','h3','h5','h6']){await sayc(k,k==='h2'||k==='h5'?undefined:charPos);if(k==='h1')await strides(4,{wet:.3,beside:{x:-.8,z:-.6}});if(k==='h3')await wait(.65);}
      await catches();bellGain=.12;bells?.fade(.10,.3);
      for(const k of ['h9','h10','h11','h12'])await sayc(k,k==='h9'?undefined:charPos);
      await handRail();bellGain=.015;bells?.fade(.015,.35);await sayc('h20',charPos);
      }finally{bellTick();bells?.stop(.3);}
    }else{
      PB.setRoom(.7,.17,5500,.035);const yard=play('ep_rail_amb',{loop:true,mode:'bed',g:.085,rate:.95});
      await seq(['r1','r2','r4']);await yardLane(0);
      await sayc('r9');await sayc('r10',near(-4,-11));await sayc('r12');await yardLane(1);
      await seq(['r13','r14','r15']);await nc('r_help');store.set('epic.finnYardHold',true);await yardLane(2);await nc('r_cost');await nc('r_warning');
      if(store.get('epic.finnExposed',false)){
        // Pay off the detected transmitter as a short radio loss, not an
        // invented injury. The actual dispatch motor is still audible.
        const staticBurst=play('ep_comms_static',{fix:true,x:.47,z:-.1,g:.42,wet:.02});
        await wait(Math.min(staticBurst.dur,.62));staticBurst.stop(.12);await wait(.33);
      }
      await dispatch();await seq(['r18','r19','r20']);yard.stop(.4);
    }
    store.set('epic.escapeRoute',hand?'hand':'run');S.aid=null;S.world=null;mode('none');
 }
 return {chapters:[tunnels,tower],finalEscape,finalEscapeNeed:()=>[...V(...['h1','h2','h3','h5','h6','h9','h10','h11','h12','h13','h14','h15','h16','h17','h18','h19','h20','r1','r2','r4','r8','r9','r10','r12','r13','r14','r15','r17','r18','r19','r20'].map(id)),...common,'quad','ep_valve_clunk','ep_bell_air','ep_rail_amb','ep_water_rise','ns5_water_steady','ep_train_pass','ns4_train_roll','ep_cross_signal','ep_comms_static','ns_rope_tension','ns3_brace_grip',...V(/^nc_h_/,/^nc_r_/)]};
});
