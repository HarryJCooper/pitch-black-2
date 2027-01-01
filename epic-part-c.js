/* Late act: the pipes, the signal tower, and escape beneath the bells.
   All coordinates here use the same world-space HRTF renderer as the core game.
   No changes to the canonical final choice or epilogue. */
'use strict';
PB.epicParts ||= [];
PB.epicParts.push(({arrive,into,prep,stand,around,manner,threeDoors,DOORWAYS,LISTENER,walkTo,quietCrossing,PB,S,store,listenHere,releaseLatch,proximityHint,mode,held,take,registerMode,clearInput,say,bark,play,fx,footstep,strides,me_,put,tick,wait,until,choose,clamp,rnd,pick,soft,pace,V,rel,acousticMap,navigateMap,routeCue,setConfirmGoal,confirmArrival})=>{
 const dc=(id,pos)=>say(id,pos),nc=(id,pos)=>say('nc_'+id,pos),ncb=(id,pos)=>bark('nc_'+id,pos),journal=(id,title,line)=>{const j=store.get('discoveries',[]);if(!j.some(x=>x.id===id))store.set('discoveries',[...j,{id,title,line}]);};
 const id=k=>'epc_'+k, sayc=(k,pos)=>say(id(k),pos), barkc=(k,pos)=>bark(id(k),pos);
 const boot=['boot0','boot1','boot2','boot3','boot4'];
 const ear={mode:'self',g:1.1}, near=(x,z,g=1)=>({mode:'poi',x,z,g,ref:3,wet:.25});
 const dialogue={
   t:[1,3,4,6,8,9,11,12,14,15,19,20,21,23,24,25,26,27,28,29,30,31],
   b:[3,4,6,8,9,11,12,13,14,16,23,24,25,26,27,28,29]
 };
 const need=(prefix,assets)=>[...new Set([...V(...dialogue[prefix].map(i=>id(prefix+i))),...assets])];
 const common=['ok','no','bump','breath','cloth','heart','boot0','boot1','boot2','boot3','boot4','step0','step1','step2','step3','step4','chain','clunk','tick','dial','door','creak','captain_whistle','bell0','bell1','bell2','drip0','drip1','slap0','slap1','slap2','ep_hatch','ep_rope','ep_shutter','ep_platform_creak'];
 registerMode('epc-hunt',[['L','Move left'],['F','Forward'],['R','Move right'],['B','Back'],['Z','Crouch / stand'],['A','Throw bolt'],['I','Inspect recess']],{space:'Z',c:'Z',t:'A',e:'I',Enter:'A',ArrowDown:'B',ArrowUp:'F',ArrowLeft:'L',ArrowRight:'R'});
 registerMode('epc-signal',[
   ['L','Left'],['M','Middle'],['R','Right'],
   ['Q','Hear call'],['Z','Replay all'],['E','Hear replies']
 ],{space:'Z',ArrowUp:'M',ArrowLeft:'L',ArrowRight:'R',q:'Q',e:'E'});
 registerMode('epc-span',[['L','Hold left'],['F','Forward'],['R','Hold right']],{space:'F',ArrowUp:'F',ArrowLeft:'L',ArrowRight:'R'});
 registerMode('epc-catch',[['L','Left catch'],['M','Middle catch'],['R','Right catch'],['Z','Hear tap again']],{space:'Z',ArrowUp:'M',ArrowLeft:'L',ArrowRight:'R'});
 registerMode('epc-rail',[['L','Move left'],['F','Forward'],['R','Move right'],['B','Back']],{space:'F',ArrowUp:'F',ArrowDown:'B',ArrowLeft:'L',ArrowRight:'R'});
 registerMode('epc-passage',[['F','Walk together']],{space:'F',ArrowUp:'F'});
 registerMode('epc-cross',[['F','Forward'],['B','Back']],{space:'F',ArrowUp:'F',ArrowDown:'B'});
 const silenceLocal=ls=>ls.filter(Boolean).forEach(s=>s.stop(.3));
 const state=(phase,more={})=>(S.world={part:'c',phase,...more});
 function pulse(n,x,z,g=1,wet=.18,y=0){return play(n,{mode:'poi',skipMap:true,x,z,y,g,ref:3,wet});}
 // Explicit Repeat pauses the local physical simulation without pausing
 // the audio clock (which must keep playing the requested instruction).
 // The chapter-specific adjustment shifts absolute timestamps too: no
 // invisible gust, train or patrol time is lost for asking for help.
 function tactical(w,shift=()=>{},resume=()=>{}){
   let untilTime=-1;const previous=S.replayAction;
   S.replayAction=()=>{if(untilTime>=0||!S.aid)return;clearInput();
     for(const voice of PB.srcs)if(voice.n==='v_'+S.aid&&voice.voiceLane==='hint'&&!voice.stopping)voice.stop(.04);
     const v=bark(S.aid,{priority:'critical'});if(v?.dur){untilTime=(v.voiceEnd||PB.now()+v.dur)+.10;w.repeating=true;}};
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
 // The long inlet lets you try the controls on real ground. The outer
 // hatch is shut and no guard can reach you. Bolts are loose down here.
 function stance(quiet,audible=true){
   const b=document.getElementById('kZ');
   if(b)b.textContent=b.dataset.label=quiet?'Stand':'Crouch';
   if(audible)fx(quiet?'coat_down':'coat_up',{mode:'poi',fix:true,x:quiet?-.17:.16,y:quiet?-.84:-.46,z:-.27,g:.71,ref:4,wet:.075,rate:rnd(.962,1.028)});
   return quiet;
 }
 function tunnelGait(){
   let advance=.06,side=-1,last=-100,idle=1;
   return (travel,quiet,ground,dt,t)=>{
     if(travel<.001){idle+=dt;return false;}
     if(idle>.21)advance=.055;
     idle=0;advance-=travel;
     if(advance>0||t-last<(quiet?.32:.25))return false;
     advance=(quiet?.788:.925)*rnd(.95,1.05);last=t;side=-side;
     footstep(side,{surface:ground,g:quiet?.43:ground==='metal'?.86:.94,
       wet:ground==='metal'?.12:ground==='wet'?.19:.225,rate:quiet?.968:1});
     return true;
   };
 }
 function releaseBolt(x){
   fx('bolt_toss',{fix:true,mode:'poi',x:x>=0?-.41:.41,y:-.22,z:-.68,g:.74,wet:.064});
 }
 function hitPlate(x,y){
   fx(pick(['bolt_strike0','bolt_strike1']),{mode:'poi',x,z:-y,y:-.49,ref:6.4,g:1.13,wet:.26});
 }
 async function inlet(){
   const len=19.5,world=state('inlet',{section:0,len,x:0,y:0,crouch:false,bolt:true,practice:true});
   PB.map=null;put(0,0);await stand([1.02,.23,3700,.036],[-4.5,2.9,-20.5,2],{high:2.6,wall:'brick'});S.surveyLandmarks=[];
   const gait=tunnelGait(),hatch=play('ns6_hatch_locator',{loop:true,guided:.8,x:0,z:-len,g:.91,ref:10,mode:'poi',wet:.26,sync:true});
   const tools=play('toolbox',{loop:true,x:-1.1,z:-len*.72,g:.62,ref:4,mode:'poi',wet:.1});
   let y=0,x=0,quiet=false,impact=null,ready=0,blocked=-1,saidThrow=false,clink=false,done=false;
   await wait(5.5);ready=0;
   S.aid=id('t8');mode('epc-hunt',['Move left','Forward','Move right','Back','Crouch','Try throw','Hear hatch']);
   const directions=barkc('t8');
   // Leave space for the player to walk, crouch and hear the traction
   // change. The first impact ought to speak for itself before Finn does.
   let remind=PB.now()+(directions?.dur||5)+1.65,heardImpact=false;
   const throwLine=()=>heardImpact?'nr_pipes_done':id('t31');
   const help=tactical(world,dt=>{if(impact)impact.at+=dt;remind+=dt;ready+=dt;blocked+=dt;});
   const off=tick((dt,t)=>{
     if(help.frozen(dt))return;
     if(take('Z'))quiet=stance(!quiet);
     const l=Number(!!held.R)-Number(!!held.L),f=Number(!!held.F)-Number(!!held.B);
     const v=(quiet?1.19:1.71)*dt*(f&&l?.79:1),oldX=x,oldY=y;
     x=clamp(x+l*v,-2.36,2.36);y=clamp(y+f*v,0,len);put(x,-y);
     const distance=Math.hypot(x-oldX,y-oldY);
     gait(distance,quiet,y>len-2.6?'metal':'stone',dt,t);
     if((f||l)&&distance<.001&&t>blocked){blocked=t+1.3;me_('bump',.19);}
     if(take('I'))fx('hatch_rap',{mode:'poi',x:0,z:-len,g:1.04,ref:11,wet:.23});
     if(!clink&&y>len*.62){
       clink=true;
       if(!world.triedThrow){me_('bolt_take',.62);remind=Math.max(remind,t+.51);}
     }
     if(take('A')&&t>=ready){
       ready=t+1.42;releaseBolt(x);world.triedThrow=true;
       impact={at:t+.31,x:x>=0?-2.64:2.64,y:Math.min(y+1.12,len)};
     }
     if(impact&&t>=impact.at){
       hitPlate(impact.x,impact.y);impact=null;heardImpact=true;
       remind=Math.max(remind,t+.68);
     }
     // A practised throw is evidence, even if the listener takes it
     // before a prompt. An untouched tool still needs a usable verb.
     if(!saidThrow&&!impact&&t>=remind&&PB.focus<.2&&(heardImpact||clink||distance<.001)&&y<len-2.75){
       const key=throwLine(),line=bark(key);
       if(line?.dur>0){saidThrow=true;S.aid=key;}
     }
     Object.assign(world,{x,y,crouch:quiet,bolt:t>=ready});
     if(y>=len-.05&&!impact)done=true;
   });
   try{
     await until(()=>done);
   }finally{off();help.close();hatch.stop(.16);tools.stop(.2);mode('none');}
   fx('bolt_take',{fix:true,x:-.45,y:-.5,z:-.37,g:.86,wet:.08});
   await wait(Math.max(.28,(PB.focusEnd||0)-PB.now()+.12));
   if(!saidThrow)await say(throwLine(),null,{gap:.14});
   pulse('ep_hatch',0,-len,.76,.24);await wait(.51);
   return quiet;
 }
 async function hunt(section,initialQuiet=false){
   const n=section+1,len=[30,29,25][section],period=[11.7,8.8,12.6][section],steamSide=section===1?-1:1;
   const rescued=store.get('epic.flood.rescue',false),allocation=store.get('epic.waterAllocation',null),traced=store.get('epic.wardTrace',false),warned=store.get('epic.listening.givePass',false);
   const spare=!!store.get('epic.pressureSpareBolt',false),big=section===0,still=section===2,serviceAvailable=section===1&&store.get('epic.wardCorrectionRelay',false);const galleryWidth=y=>big?4.8-2.1*clamp((y-len*.56)/(len*.28),0,1):still?2.6:3;
   const recessSide=section===1?1:-1,recessY=len*.46,recess={x:recessSide*5.8,y:recessY},secretId=section===0?'tunnel-tools':section===1?'tunnel-note':null;
   const world=state('hunt',{section:n,recess,len,x:0,y:0,crouch:false,alarm:0,checkpoint:0,guardX:-2.5,guardY:len*.57,cover:false,recoveries:0,bolt:true,boltCount:spare?2:1,spareBolt:spare,diverted:false,pressurePush:false,wide:big,trace:traced,quiet:still,serviceAvailable,serviceGate:false,inService:false,serviceUsed:false,
     serviceEntrance:serviceAvailable?{...serviceGeo.entrance}:null,serviceExit:serviceAvailable?{...serviceGeo.exit}:null});
   const hallRoom=big?[3.7,.67,1800,.085]:still?[.35,.07,3100,.018]:[1.65,.48,2300,.055];PB.setRoom(...hallRoom);put(0,0);PB.map=null;S.surveyLandmarks=[];
   // The gallery, the narrow end of it, the drain you can hide in, and the walkway behind its chain, where there is one.
   {const wide=big?[-7.3,6.7]:still?[-3,4.6]:[-4.6,3.2],near=recessSide>0?wide[1]:wide[0],away=recessSide*(section===1?6.6:6.9),neck=big?-22.3:-len-1.2;
    await arrive('ground-map',{rects:[[...wide,neck,2],...(big?[[-3.2,3.2,-len-1.2,neck]]:[]),[Math.min(near,away),Math.max(near,away),-recessY-2.35,-recessY+2.35],...(serviceAvailable?[[3.2,8.7,-7.9,-5.1],[3.2,8.7,-23.4,-20.8],[7,8.7,-23.4,-5.1]]:[])],
     zones:[{name:'Drain',test:(x,z)=>x*recessSide>(big?4.85:Math.abs(near))&&Math.abs(z+recessY)<2.35,surface:'wet',wall:'brick',high:1.9,room:[.28,.045,3200,.012]},
      ...(serviceAvailable?[{name:'Service walkway',test:x=>x>3.2,surface:'metal',high:2.6,room:[.56,.15,3800,.02]}]:[]),
      ...(big?[{name:'Narrow end',test:(x,z)=>z<neck,surface:'stone',wall:'brick',high:2.8,room:[.82,.25,2100,.023]}]:[]),
      {name:'Gallery',test:()=>true,surface:section===1?'wet':'stone',wall:'brick',high:big?11:still?2.4:5,room:hallRoom}]});}
   const vents=(still?[.74]:[.24,.70]).map((p,i)=>({x:steamSide*(big?6.2:4),z:-len*p,offset:i*3.4,hiss:false,src:play('ep_waterpump',{loop:true,x:steamSide*(big?6.2:4),z:-len*p,y:big?-2:0,g:still?.02:.43,ref:big?7:5,wet:big?.72:still?.12:.42}),hissSrc:play('pipe_steam',{loop:true,mode:'poi',priority:'critical',x:steamSide*(big?6.2:4),z:-len*p,y:big?-2:0,g:0,ref:big?7:5,wet:big?.28:.14,rate:i?.96:1.03})}));
   const machine=big?play('ep_factory',{loop:true,x:-7,z:-len*.60,y:-3,g:.77,ref:9,wet:.78}):null;
   const waterFlow=section===1?play('ns5_water_steady',{loop:true,x:-3.5,z:-2,y:-.4,g:.18,ref:3.2,wet:.18,mode:'poi'}):null;
   const waters=[];const wetPockets=[.27,.67];let nextWaterAt=PB.now()+2.1,wetPocket=0;
   const hatch=play('ns6_hatch_locator',{loop:true,x:0,z:-len,g:still?.74:1.13,ref:still?7.3:12,sync:true,priority:'critical',mode:'poi',wet:still?.08:.42});
   const clue=play(still?'lw_drip':section===1?'tapehiss':'toolbox',{loop:true,x:recess.x,z:-recess.y,g:section===1?.54:.66,ref:3.2,mode:'poi',wet:.14});
   let x=0,y=0,crouch=initialQuiet,gx=traced&&section===0?2.2:-2.5,gy=len*(still&&warned?.68:.57),dx=0,dy=0,susp=traced&&section===0?.38:0,lastHeard=traced&&section===0?PB.now():-99,heardX=0,heardY=3.2,gt=0,breathAt=0,lastBark=-100,checkpoint=0,clock=PB.now(),recovery=0,passed=false,boltCount=spare?2:1,boltAt=0,boltX=0,boltY=0,divertUntil=-100,found=false,inRecess=false,firstHint=false,paSpoken=false,patrolSpoken=false,pendingDiscovery=null,restSpoken=false,pressureLast=false,roomTight=false,wallAt=-99;
   let serviceGate=false,onService=false,serviceOrigin=null,serviceMid=false,serviceUsed=false,serviceSound=-99,serviceHinted=false,serviceLine=null;
   const gait=tunnelGait();
   let contact=0,notice=0,keyTime=0,turnTime=0,turnHold=0,guardFoot=0;
   // He talks to himself, hums, and answers his radio, until he thinks he has heard you.
   const spot={x:gx,z:-gy},own=manner(spot,['mutter_b','hum_b','radio_b'],{reach:24,first:4});
   let keys=null;
   const turn=()=>{
     fx('warden_turn',{x:gx,z:-gy,y:-.27,g:.89,ref:5.4,wet:still?.09:.23,mode:'poi',rate:rnd(.946,1.06)});
     turnHold=.23;
   };
   const allowed=(xx,yy)=>yy>=0&&yy<=len&&(Math.abs(xx)<=galleryWidth(yy)+.0001||
      Math.abs(yy-recessY)<=2.35&&xx*recessSide>=galleryWidth(yy)&&xx*recessSide<=6.4||
      serviceGate&&serviceGeo.contains(xx,yy));
   const inServiceAt=(xx,yy)=>serviceGate&&xx>3.1&&serviceGeo.contains(xx,yy);
   S.aid=id(section===0?'t9':section===1?'t20':'t27');mode('epc-hunt');world.crouch=stance(crouch,false);if(section>0)barkc(section===1?'t19':'t28',near(gx,-gy,1.05));
   const help=tactical(world,dt=>{clock+=dt;lastHeard+=dt;divertUntil+=dt;lastBark+=dt;gt+=dt;breathAt+=dt;wallAt+=dt;if(boltAt)boltAt+=dt;serviceSound+=dt;nextWaterAt+=dt;keyTime+=dt;turnTime+=dt;});
   try{
     const off=tick((dt,t)=>{
       if(help.frozen(dt))return;
       const elapsed=t-clock;let hiss=false,pressurePush=false;
       // The public-address system and patrol are real locations in the
       // passage, not another stack of lines at the entrance. Gate incidental
       // voices against one another and never talk over a close search.
       if(section===0&&!firstHint&&elapsed>2.15&&y<3.1&&!held.F&&!held.L&&!held.R&&Math.abs(gy-y)>9&&susp<.16&&PB.focus<.21){
         firstHint=!!bark('dc_tunnel_hint')?.dur;
       }
       else if(section===0&&(PB.focusEnd||0)<=t&&PB.focus<.20&&!inRecess&&susp<.25){
         if(!paSpoken&&elapsed>9&&Math.abs(gy-y)>8&&y<recessY){paSpoken=true;ncb('p_valve',near(gx,-gy,1.04));}
         else if(paSpoken&&!patrolSpoken&&elapsed>19&&Math.abs(gy-y)>7&&y<recessY){patrolSpoken=true;barkc('t6',near(gx,-gy,.95));}
       }
       // Separate, fixed discharge vents release in sequence. Cover depends on
       // actual distance to an emitting vent, not a sound attached to the player.
       for(const vent of vents){
         // A spin of the stop wheel precedes the discharge. The shutoff
         // gives a short, audible cue to crouch before cover is lost.
         const phase=(elapsed+vent.offset+Math.sin(elapsed*.23+n)*.85)%period;
         const duration=period*([rescued&&elapsed<period?.64:.43,.36,.17][section]);
         const active=phase<duration,closing=active&&phase>duration-.62;
         const distance=Math.hypot(x-vent.x,y+vent.z),reach=big?11:still?4.6:9;
         const nearby=distance<reach;
         vent.src.g=active?(big?.68:still?.13:.49):still?.014:.096;
         vent.hissSrc.g=active?(still?.37:big?.74:.58)*(inRecess||onService?.33:1)
           *(nearby?1:.32)*(closing?.46:1):0;
         if(active&&!vent.hiss)pulse('ep_valve_clunk',vent.x,vent.z,big?.74:.45,still?.07:.36,big?-1:0);
         if(closing&&!vent.closing)pulse('pipe_close',vent.x,vent.z,big?.96:.64,still?.08:.27,big?-1:0);
         vent.hiss=active;vent.closing=closing;
         if(nearby&&active)hiss=true;
         if(big&&active&&distance<3.9)pressurePush=true;
       }
       const wetSide=section===1&&x<(allocation==='lower'?-.65:allocation==='shared'?-1.8:-1.15), cover=hiss||wetSide;
       if(waterFlow){waterFlow.z=-clamp(y,2,len-2);waterFlow.y=onService?-3.3:-.45;waterFlow.g=(allocation==='lower'?.30:allocation==='shared'?.16:.23)*(onService?.43:inRecess?.30:1);}
       if(t>=nextWaterAt){nextWaterAt=t+rnd(still?5.7:2.8,still?9.0:6.5);while(waters.length&&waters[0].dead)waters.shift();
         if(PB.focus<.18&&(!still||held.F||held.B||held.L||held.R)){const p=wetPockets[wetPocket++%wetPockets.length];const level=(section===1?(allocation==='lower'?.56:.34):still?.09:.24)*(inRecess?.48:1);
           waters.push(play('lw_drip',{x:steamSide*3,z:-len*p,y:onService?-2.4:0,g:level,ref:6,wet:still?.13:.45,rate:rnd(.92,1.08)}));}
       }
       world.cover=cover;
       if(take('Z'))world.crouch=crouch=stance(!crouch);
       if(recovery>0){
         recovery-=dt;
         if(recovery>0){world.recovering=true;return;}
       }
       world.recovering=false;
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
       clue.g=found?0:outside?.78:big&&aperture?.91:.55;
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
       const requested=!!(lateral||forward),travel=Math.hypot(x-oldX,y-oldY),moving=travel>.001;
       if(requested&&!moving&&t>wallAt){me_('bump',.21);wallAt=t+1.05;}
       if(take('A')){
         if(boltCount>0&&!boltAt){
           if(boltCount===1&&store.get('epic.pressureSpareBolt',false)&&world.spareBoltSpentBase)store.set('epic.pressureSpareBolt',false);
           else world.spareBoltSpentBase=true;
           // The throw is across the gallery. A throw behind your own
           // back would send the patrol straight across your escape.
           boltCount--;const launchSide=x>=0?-1:1;
           boltY=clamp(y+clamp(gy-y,-2.65,2.65),3.8,len-2);
           boltX=launchSide*(galleryWidth(boltY)-.08);
           boltAt=t+clamp(Math.hypot(boltX-x,boltY-y)/16,.28,.56);releaseBolt(x);
         }else me_('no',.18);
       }
       if(boltAt&&t>=boltAt){
         hitPlate(boltX,boltY);
         const reach=Math.hypot(gx-boltX,gy-boltY);
         if(reach<16){
           heardX=boltX;heardY=boltY;lastHeard=t;susp=.15;
           // Commit to checking the sound for long enough to get
           // there. Passing too close can still give the player away.
           divertUntil=t+clamp(1.15+reach/2.05,3.75,6.3);
           world.diversions=(world.diversions||0)+1;
           notice=0;contact=0;turn();turnTime=t+.36;
         }
         boltAt=0;
       }
       if(turnTime&&t>=turnTime){
         turnTime=0;
         if(t<divertUntil&&!inRecess&&!onService&&PB.focus<.23&&t-lastBark>4.8){
           barkc('t11',near(gx,-gy,1.22));lastBark=t;
         }
       }
       const plant=gait(requested?travel:0,crouch,onService?'metal':wetSide?'wet':'stone',dt,t);
       const dist=Math.hypot(x-gx,y-gy),protectedArea=inRecess||onService;
       const hearing=(crouch?1.52:still?5.3:5.8)*(hiss?.28:wetSide?(allocation==='shared'?.62:.31):1)/soft();
       // A footfall is evidence at a position. The warden cannot track
       // the player's current location between sounds, or hear a button
       // held against a wall. Running into him costs the diversion.
       const collision=!protectedArea&&dist<.83;
       const heard=!protectedArea&&plant&&dist<hearing&&(t>=divertUntil||dist<1.55);
       if(collision||heard){
         lastHeard=t;heardX=x;heardY=y;divertUntil=-100;
         susp=Math.min(1,susp+(collision?.57:crouch?.35:.58)/soft());
       }else susp=Math.max(0,susp-dt*.255);
       const diverted=t<divertUntil,pursuit=!diverted&&t-lastHeard<3.6&&susp>.17;
       const search=diverted||pursuit;
       if(search){
         dx=heardX;dy=heardY;
         if(diverted&&Math.abs(heardX-gx)>1.18)dy=gy+(dy-gy)*.22;
       }else{
         dx=(big?4.2:still?2.15:2.8)*Math.sin(elapsed*.48+n*1.37);
         dy=len*.54+Math.sin(elapsed*(still?.17:.21)+n*2.11)*len*.26;
       }
       if(pursuit&&!world.pursuit&&!protectedArea){
         // A turn, a sharp inhale and a response window are always
         // available before contact can force a retreat.
         turn();me_('catch_breath',.39);breathAt=t+.43;
         world.alerts=(world.alerts||0)+1;
       }
       notice=pursuit&&!protectedArea?notice+dt:0;
       const guardOldX=gx,guardOldY=gy,delta=Math.hypot(dx-gx,dy-gy), guardSpeed=search?[traced?2.15:1.95,2.10,warned?1.80:2.30][section]:[1.10,1.28,1.38][section];
       if(turnHold>0)turnHold-=dt;
       else if(delta>.13){gx+=(dx-gx)/delta*Math.min(delta,guardSpeed*dt);gy+=(dy-gy)/delta*Math.min(delta,guardSpeed*dt);}
       gy=clamp(gy,4,len-2);const lim=galleryWidth(gy)-.3;gx=clamp(gx,-lim,lim);
       const covered=Math.hypot(gx-guardOldX,gy-guardOldY);
       spot.x=gx;spot.z=-gy;if((search||susp>.3)&&own.sounding)own.hush(3);own.tick(t,search||susp>.3||PB.focus>.2);
       guardFoot-=covered;
       if(t>=gt&&guardFoot<=0&&covered>.001){
         const gain=search?1.03:.84;
         fx(pick(boot),{mode:'poi',x:gx,z:-gy,y:onService?-2.0:-1.28,g:gain,ref:4.35,wet:still?.074:.2,rate:rnd(.955,1.026)});
         guardFoot=(search?.747:.681)*rnd(.965,1.06);
         gt=t+.26;
         if(t>=keyTime&&turnHold<=0){
           keys=pick(['warden_keys0','warden_keys1','warden_keys2'].filter(k=>k!==keys));
           fx(keys,{mode:'poi',x:gx,z:-gy,y:onService?-2.1:-.24,g:gain*.72,ref:5.2,wet:still?.08:.18,rate:rnd(.96,1.037)});
           keyTime=t+rnd(.98,1.99);
         }
       }
       if(!protectedArea&&susp>.5&&t-lastBark>7.5&&(PB.focusEnd||0)<=t&&PB.focus<.25){
         barkc(susp>.8?'t12':'t11',near(gx,-gy,1.16));lastBark=t;
       }
       if(!protectedArea&&(pursuit||dist<4.2)&&t>breathAt){
         me_('heart',dist<2.6?.39:susp>.82?.36:.25);breathAt=t+(dist<2.6?.61:dist<4.2?.9:1.28);
       }
       if(!search&&y>len*.75&&checkpoint<len*.70){checkpoint=len*.70;world.checkpoint=checkpoint;}
       else if(!search&&y>len*.5&&checkpoint===0){checkpoint=len*.48;world.checkpoint=checkpoint;}
       contact=notice>0&&dist<1.14?contact+dt:0;
       const response=(still?.65:.79)*soft();
       if(contact>.13&&notice>response){
         world.recoveries++;S.falls++;pulse('bump',gx,-gy,.75);
         // The physical retreat and tactical explanation take place
         // at the checkpoint. Let the player move after catching their breath.
         bark(id('t14'),{priority:'critical'});me_('breath',.39);
         y=checkpoint;x=gx>=0?-2.5:2.5;crouch=stance(true,false);
         susp=0;lastHeard=-100;divertUntil=-100;gx=-x;gy=Math.min(len-3,y+10);
         put(x,-y);recovery=1.26;
         clearInput();contact=notice=turnHold=turnTime=boltAt=0;
         Object.assign(world,{x,y,crouch,guardX:gx,guardY:gy,recovering:true,alarm:0,search:false,diverted:false,pursuit:false});
         return;
       }
       Object.assign(world,{x,y,guardX:gx,guardY:gy,alarm:susp,search,pursuit,notice,steamSide,wetSide,
         steaming:hiss,pressurePush,bolt:boltCount>0,boltCount,spareBolt:!!store.get('epic.pressureSpareBolt',false),
         inRecess,diverted,searchX:heardX,searchY:heardY,inService:onService,serviceGate,serviceUsed});
       if(y>=len-.45){passed=true;}
     });
     try{await until(()=>passed);}finally{off();}
     mode('none');pulse('ep_hatch',0,-len,.9);await wait(.22);const tail=Math.max(0,(PB.focusEnd||0)-PB.now());if(tail>.1)await wait(tail);if(pendingDiscovery){await dc(pendingDiscovery.line,{fix:true,x:.3,z:-.6,g:1.1,wet:.04});journal(pendingDiscovery.id,pendingDiscovery.title,pendingDiscovery.line);pendingDiscovery=null;}
     if(serviceLine&&serviceUsed){await dc(serviceLine);if(serviceLine==='n3c_pressure_exit')journal('pressure-walkway','The elevated service walkway',serviceLine);}
   }finally{own.stop();help.close();silenceLocal([...vents.flatMap(v=>[v.src,v.hissSrc]),...waters,hatch,clue,machine,waterFlow]);S.surveyLandmarks=[];mode('none');}
 }
 // Once the patrol is behind the hatch, a hand can stay on the rail.
 // Recognise Tern only if this journey reached the second desk.
 async function railName(){
   const remembered=PB.caseNotes?.state().notes.some(n=>
     n.logical==='nb_r05'&&n.line==='nb_r05'&&n.text===PB.lines.nb_r05[1]);
   S.aid=null;
   const w=state('rail-name',{traced:false});
   const rail={fix:true,mode:'poi',x:.37,z:-.50,y:-.58,ref:3,wet:.16};
   fx('pipe_script',{...rail,g:.58,rate:.94});await wait(1.35);
   await say(id('t21'),null,{gap:.09});
   w.traced=await listenHere('Trace the letters',2.4,{detail:true});
   if(!w.traced)return;
   fx('pipe_worn',{...rail,x:.08,g:.63});await wait(1.24);
   const line=remembered?'nr_rail_letters':'nr_drawer_throat';
   await say(line,null,{gap:.59});
   journal('pressure-name','The name on the rail',line);
 }
 const huntSounds=['pipe_script','pipe_worn','v_nr_rail_letters','v_nr_drawer_throat','v_nr_pipes_done',
   'hatch_rap','ns6_hatch_locator','bolt_take','bolt_toss','bolt_strike0','bolt_strike1',
   'toolbox','pipe_steam','pipe_close','coat_down','coat_up','warden_keys0','warden_keys1','warden_keys2','warden_turn','catch_breath'];
 const tunnels={id:'pressure-tunnels',after:7,name:'Pressure Tunnels',need:()=>[...need('t',[...DOORWAYS,'air_breath',...V('nr_watch_there'),...common,...huntSounds,'queue_brass0','radio_open','radio_cut','ep_comms_static','ns5_water_steady','ep_waterpump','ep_valve_clunk','ep_factory','lw_drip','draft','tapehiss']),...V(/^dc_tunnel_/,/^nc_p_/,/^n3c_pressure_/,'n3c_ward_post','da_near',/^h[lrbf]$/)],async go(){
   state('tunnel-intro');store.set('epic.pressureWalkwayUsed',false);store.set('epic.pressureSpareBolt',false);put(0,0);await stand([3.3,.65,1650,.07],[-7,7,-19,4],{high:14,surface:'wet',wall:'brick'});
   const amb=play('draft',{loop:true,mode:'bed',g:.14});   // air moving through the tunnel. The crypt's dripping bed stays in the crypt
   const whistle=pulse('captain_whistle',-4,-17,1.4,.54);
   await say(id('t1'));whistle.stop(.32);
   const crouched=await inlet();
   if(store.get('epic.wardTrace',false))await say('nc_p_trace');
   if(store.get('epic.flood.rescue',false))await say('nc_p_rescue');
   await say('nc_p_entry',null,{gap:.15});
   await hunt(0,crouched);
   // The latch cuts the din. Give Finn a moment before he answers.
   amb.fade(.028,.55);await stand([.55,.08,3200,.018],[-2.5,2.5,-4,3],{here:true,high:2.4,wall:'brick'});await wait(.55);
   await say(id('t15'));await strides(3,{wet:.10});await wait(.36);
   await say(id('t3'),null,{gap:.92});
   await say(id('t4'),null,{gap:.69});
   await strides(4,{surface:'wet',wet:.25});await wait(.35);
   const allocation=store.get('epic.waterAllocation',null);if(allocation==='shared')await nc('p_shared');else if(allocation==='lower')await nc('p_lower');else await sayc('t20');
   await hunt(1);
   await stand([1.1,.3,2300,.04],[-2.8,2.8,-5,4],{here:true,high:2.8,wall:'brick',surface:'wet'});
   await railName();me_('bolt_take',.69);await say(id('t23'));
   await sayc('t24');state('capsule-choice');S.aid=id('t24');
   const takeIt=(await choose('Carry the hidden capsule','Leave it in place'))==='L';
   store.set('epic.capsule',takeIt?'carried':'left');store.set('epic.capsuleDecoded',false);me_(takeIt?'bolt_take':'coat_down',.65);await say(id(takeIt?'t25':'t26'));
   // Listen in truly reduced noise. The last footsteps become the threat.
   // All needed route information precedes the sudden hush. The player
   // then hears the quiet itself rather than another stack of dialogue.
   if(store.get('epic.listening.givePass',false)){
     // Her warning changes the starting position of the last patrol.
     // The object at the other end of the line is all we hear from her.
     const link={fix:true,x:.53,z:-.19,wet:.018,ref:3,mode:'poi',radio:true};
     fx('radio_open',{...link,g:.53});await wait(.136);
     const hiss=play('ep_comms_static',{...link,g:.051,loop:true});
     try{
       fx('queue_brass0',{...link,g:.55});await wait(.5);
       await nc('p_held',link);
     }finally{hiss.stop(.14);}
     fx('radio_cut',{...link,g:.38});await wait(.237);
   }
   await strides(3,{wet:.16});await wait(.35);await sayc('t27');
   amb.fade(.010,.55);await stand([.32,.06,2900,.014],[-2,2,-4,3],{high:2.2,wall:'brick'});await wait(.6);await nc('p_still',{g:1.4});await wait(1.05);await hunt(2);
   // Three hatches off the last recess, and a man asleep behind one of them.
   S.world.part='a';
   await threeDoors({room:[.6,.3,3600,.012],surface:'metal',mat:'metal',big:[4.6,.6,3400,.05],small:[.3,.2,2600,.008],someone:'air_breath',stir:'nr_watch_there',drips:['ns_pipe_drip']});
   // Nobody says where the stair is. A chain swings on it, in the draught from the roof.
   await walkTo({rects:[[-2,2,-13,2],[-12,2,-17,-12],[-12,-8,-29,-16]],zones:[{name:'Under the street',test:(x,z)=>z>-12.5,surface:'wet',stepWet:.3,room:[.9,.3,2600,.02]},{name:'Pump gallery',test:x=>x>-7.8,surface:'stone',stepWet:.4,room:[2.2,.45,2400,.05]},{name:'Iron stair',test:()=>true,surface:'metal',stepWet:.4,room:[1.6,.42,4800,.07]}],
     start:{x:0,z:.8},goal:{x:-10,z:-27.4},sound:'chain',soundGain:1.2,every:3.6});
   await stand([2.2,.45,2400,.05],[-4,4,-7,4],{high:9,wall:'brick'});await say(id('t29'));await sayc('t30');store.set('epic.tunnelsComplete',true);amb.stop(.55);
 }};
 // The relay deck is a free-roam breather, not another forced corridor.
 async function deck(){
   put(0,0);await stand([.40,.10,6900,.018],[-16,18,-31,4],{high:6,surface:'metal',open:true});
   const world=state('tower-deck',{near:null,discoveries:[],deck:true});
   const goal={x:0,z:-10};const spaces=[
      {id:'tower-clamp',title:'A rail safety clamp',x:-14,z:-4,mouth:{x:-6,z:-4},n:'ep_rope',line:'dc_tower_clamp'},
      {id:'tower-transmission',title:'The lost transmission',x:14,z:-9,mouth:{x:6,z:-7},n:'ep_comms_static',line:'dc_tower_testimony'},
      {id:'tower-wind-flag',title:'A wind flag',x:0,z:-24,mouth:{x:-14,z:-11},mouth2:{x:14,z:-15},n:'ep_wind_tower',line:'n3c_tower_flag'}
   ];
   const map=acousticMap([[-8,8,-13,5],[-12,-5,-6,-2],[-18,-10,-10,2],[5,12,-9,-5],[10,18,-14,-1],
      [-18,-13,-24,-8],[13,18,-24,-12],[-18,18,-27,-20]],
    [{name:'Exposed rear gantry',test:(x,z)=>z<-19,open:true,room:[.12,.025,7900,.006],rate:.81,stepWet:.035},
     {name:'Sheltered winch and radio niches',test:(x,z)=>Math.abs(x)>10&&z>-15,room:[.56,.18,3600,.028],rate:.92,stepWet:.17},
     {name:'The open relay deck',test:()=>true,open:true,room:[.4,.11,6900,.018],rate:.91,stepWet:.10}]);
   await prep(map);into(map);S.surveyLandmarks=[{id:'tower-panel',title:'Relay panel',...goal,found:false},...spaces.map(v=>({id:v.id,title:v.id==='tower-clamp'?'Rope rattling':v.id==='tower-transmission'?'Distant radio':'Wind beyond the rail',x:v.x,z:v.z,found:false}))];const sources=spaces.map((v,i)=>{const steady=v.id==='tower-wind-flag';return {...v,done:false,steady,nextCue:PB.now()+i*.83,src:steady?play(v.n,{guide:true,x:v.x,z:v.z,loop:true,mode:'poi',g:0,ref:7,wet:.07}):null,leak:steady?play(v.n,{...v.mouth,loop:true,mode:'poi',g:0,ref:5,wet:.07}):null,leak2:v.mouth2?play(v.n,{...v.mouth2,loop:true,mode:'poi',g:0,ref:5,wet:.06}):null};});
   world.discoveryClues=sources.map(v=>({id:v.id,x:v.x,z:v.z}));let nextFlagClue=0,nextLeak=0;const leaks=tick((dt,t)=>{if(t<nextLeak)return;nextLeak=t+.12;for(const v of sources)if(!v.done){const walking=S.mode==='walk',flag=v.id==='tower-wind-flag',occluded=walking&&!around()&&!map.sight(PB.me,v);
     if(v.steady){v.src.g=walking?.52:.04;v.leak.g=occluded?.27:0;if(v.leak2)v.leak2.g=occluded?.27:0;}
     else if(walking&&t>=v.nextCue&&PB.focus<.18){
       v.src?.stop(.12);const q=occluded?v.mouth:v;v.src=play(v.n,{x:q.x,z:q.z,mode:'poi',guide:true,skipMap:occluded,g:occluded?.42:1.12,ref:occluded?5:7,wet:.07});
       v.nextCue=t+(v.src.dur||2.5)+rnd(1.1,2.3);
     }else if(!walking){v.src?.stop(.10);v.src=null;}
     if(v.id==='tower-wind-flag'&&S.mode==='walk'&&t>=nextFlagClue&&(PB.focusEnd||0)<=t&&PB.focus<.18){nextFlagClue=t+3.6;fx('ns3_flag_snap',{guide:true,x:v.x,z:v.z,y:1.7,g:1.02,ref:7,wet:.06,mode:'poi'});}
   }});
   const panel=play('tower_panel',{...goal,loop:true,sync:true,mode:'poi',g:1.07,ref:6.5,wet:.052}),air=play('tower_air',{mode:'bed',loop:true,g:.38});
   const below=[play('ep_rail_amb',{loop:true,x:-13,z:-22,y:-20,g:.52,ref:10,wet:.04})];
   let bell=null,nextBell=PB.now()+3.5;const bellTick=tick((dt,t)=>{if(S.mode!=='walk'){bell?.stop(.18);bell=null;return;}if(t>=nextBell&&PB.focus<.18){bell?.stop(.15);bell=play('ep_bell_air',{x:17,z:-18,y:-14,g:.32,ref:9,wet:.035});nextBell=t+rnd(10,14);}});
   const hint='nl_tower_route';
   setConfirmGoal(goal,1.9,'nc_b_enter');S.aid=hint;mode('walk');
   let guide=await say('nc_b_deck');
   S.replayAction=()=>{
     if(S.mode!=='walk')return;
     const p=map.route(goal),a=rel(p.x,p.z).a;
     guide=bark(world.near?'da_near':Math.abs(a)<.44?'hf':Math.abs(a)>2.16?'hb':a<0?'hl':'hr');
   };
   const go=navigateMap(map,{speed:3.45,stepGain:.45,onZone:zone=>{S.area=world.area=zone.name;PB.setRoom(...zone.room);air.fade(zone.name==='Exposed rear gantry'?.61:zone.name.startsWith('Sheltered')?.135:.38,.4);}}),end=routeCue(map,goal,panel,{name:'tower_panel'});const offer=proximityHint();let nearVoice=null;
   try{
     let done=false;
     while(!done){
       const p=await until(()=>{
         if(S.mode!=='walk')return false;
         const v=sources.find(v=>!v.done&&rel(v.x,v.z).d<2.5&&map.sight(PB.me,v));world.near=v?.id||null;
         if(v&&take('I'))return {v};
         if(offer(world.near))nearVoice=bark('da_near');
         if(confirmArrival(goal,1.9,map,'nc_b_enter'))return {done:true};
         // An Interact away from a visible object is consumed here, never
         // banked until the player later reaches another room.
         if(take('I'))me_('no',.13);
         return false;
       });
       guide?.stop(.055);
       if(p.v){const v=p.v;if(nearVoice&&!nearVoice.dead)nearVoice.stop(.06);mode('none');PB.zoomOn=false;world.phase='tower-discovery';world.near=null;v.done=true;
         const found=S.surveyLandmarks?.find(x=>x.id===v.id);if(found){found.found=true;found.title=v.title;}v.src?.stop(.15);v.leak?.stop(.15);v.leak2?.stop(.15);bell?.stop(.12);panel.fade(.15,.1);below.forEach(v=>v.fade(.05,.3));
         if(v.id==='tower-clamp'){fx('ns_rope_tension',{fix:true,x:-.68,z:-.58,g:.45,wet:.08});fx('chain',{fix:true,x:-.6,z:-.6,g:.7});await wait(.43);await dc(v.line);store.set('epic.towerClamp',true);}
         else if(v.id==='tower-wind-flag'){fx('ns3_flag_snap',{fix:true,x:.67,z:-.54,g:.71,wet:.039,mode:'poi'});await wait(.392);fx('ns_rope_tension',{fix:true,x:.48,z:-.6,g:.47,wet:.045});await dc(v.line);store.set('epic.towerWindFlag',true);}
         else{me_('tapeon',.40);await dc(v.line,{fix:true,x:.3,z:-.8,g:1.08,wet:.06});await dc('dc_tower_reply');fx('dial',{fix:true,x:.22,z:-.65,g:.56,wet:.035});store.set('epic.towerReturnKnown',true);}
         journal(v.id,v.title,v.line);world.discoveries.push(v.id);world.phase='tower-deck';panel.fade(1.07,.2);below.forEach((v,i)=>v.fade(i?.44:.52,.5));setConfirmGoal(goal,1.9,'nc_b_enter');S.aid=hint;mode('walk');}
       else done=true;
     }
   }finally{end();go();panel.stop(.15);air.stop(.15);below.forEach(v=>v.stop(.15));bellTick();bell?.stop(.14);leaks();sources.forEach(v=>{v.src?.stop(.15);v.leak?.stop(.15);v.leak2?.stop(.15);});PB.map=null;S.surveyLandmarks=[];S.goal=S.nav=null;S.aid=S.area=S.replayAction=null;mode('none');}
 }
 async function relay(index){
   // A physical armature on the bench, followed by three separate boxes.
   // The sides never change during retries. Listen to the code, its
   // replies, or all four again without charging the player a mistake.
   const target=[2,3,1,2][index],order=[[3,1,2],[1,3,2],[1,2,3],[2,3,1]][index];
   const world=state('relay',{index:index+1,target,order,ready:false,tries:0,playing:null});
   put(0,0);await cabin();
   let requested=null;
   S.aid=id('b6');
   S.replayAction=()=>{if(S.mode==='epc-signal')requested='H';};
   const gap=()=>world.tries>=2?.58:world.tries===1?.467:.374;
   function ready(value){
     world.ready=value;
     for(const k of 'LMR')document.getElementById('k'+k).disabled=!value;
   }
   async function group(count,slot){
     world.box=slot;
     const x=slot<0?0:(slot-1)*2.66,z=slot<0?-.68:slot===1?-3.23:-1.76;
     for(let j=0;j<count;j++){
       play('tower_knock'+j,{mode:'poi',priority:'critical',invariant:true,fix:true,
         x,z,y:slot<0?-.39:.08,wet:slot<0?.027:.13,g:slot<0?.83:1.28,ref:4.8});
       await wait(gap());
     }
     world.box=null;
   }
   async function listen(what){
     ready(false);clearInput();world.playing=what;
     if(what==='H'){
       await say(id('b6'),null,{skip:false,gap:.13});
     }
     if(what!=='E')await group(target,-1);
     if(what!=='Q'){
       if(what!=='E')await wait(.584);
       for(let slot=0;slot<3;slot++){
         if(slot)await wait(world.tries>1?.673:.458);
         await group(order[slot],slot);
       }
     }
     // A physical release is the same across all three ways to listen.
     // Distinguish it from the last reply by distance, timbre and time.
     await wait(.18);me_('tick',.22);
     world.playing=null;
     requested=requested||take('QZE')?.k||null;
     clearInput();if(!requested)ready(true);
   }
   let next='Z';mode('epc-signal');
   try{
     for(;;){
       requested=null;
       await listen(next);
       const action=requested||await until(()=>requested||take('LMRQZE')?.k);
       if(!'LMR'.includes(action)){next=action;continue;}
       ready(false);mode('none');
       if(order['LMR'.indexOf(action)]===target){
         fx('radio_open',{fix:true,x:('LMR'.indexOf(action)-1)*.8,z:-.8,g:.78,wet:.06,mode:'poi'});
         await wait(.316);
         if(index===0)await say(id('b8'),null,{gap:.045});
         return;
       }
       world.tries++;
       fx('radio_cut',{fix:true,x:.1,z:-.71,g:.65,wet:.034,mode:'poi'});
       await wait(.22);
       if(world.tries===1)await say('nc_b_again',null,{gap:.084});
       else if(world.tries===2)await say(id('b9'),null,{gap:.084});
       next='Z';mode('epc-signal');
     }
   }finally{world.ready=false;world.playing=null;S.aid=S.replayAction=null;}
 }
 // The relay is in a tin hut on the deck, with its door open to the wind.
 const cabin=()=>stand([.64,.19,6100,.02],[-3,3,-5,2.5],{high:2.5,surface:'metal',rects:[[-1,1,-6,-5],[-5,18,-20,-6]],zones:[{name:'Deck',test:(x,z)=>z<-5,surface:'metal',high:6,open:true,room:[.4,.11,6900,.018]}]});
 async function span(index){
   const secured=store.get('epic.towerClamp',false),flag=store.get('epic.towerWindFlag',false);
   const delivery=store.get('epic.rail.delivery',false),returnKnown=store.get('epic.towerReturnKnown',false);
   const remote=index===1,brakeEnd=(delivery?6.15:5.25)+(returnKnown?.50:0);
   const len=remote?23:18,pattern=remote?8.8:8.3;
   const world=state('span',{index:index+1,len,y:0,lean:0,windSide:0,windOn:false,slips:0,
     brake:false,brakeWindows:0,windFlag:flag,flagWarning:false,secured,returnKnown,
     brakeEnd:remote?brakeEnd:0,checkpoint:0,bracing:false,recovering:false,scrapes:0,steps:0});
   put(0,0);await stand([.45,.12,6500,.025],[-16,18,-31,4],{high:6,surface:'metal',open:true});mode('epc-span');S.aid=id('b16');
   const air=play('tower_air',{loop:true,mode:'bed',g:.51});
   const wind=play('ep_wind_tower',{loop:true,x:4.8,z:-1,y:1.6,g:.13,ref:5,wet:.035,mode:'poi',priority:'critical'});
   const thrum=play('ep_rail_amb',{loop:true,x:-6,z:-len*.52,y:-21,g:.49,ref:10,wet:.03});
   const brakeMotor=remote?play('ep_waterpump',{loop:true,x:4,z:-len*.58,y:-4,g:.03,ref:4,wet:.08}):null;
   const rope=play('ep_rope',{loop:true,x:0,z:-len,g:.67,ref:6,mode:'poi',wet:.12});
   let y=0,lean=0,elapsed=0,done=false,flagCycle=-1,brakeCycle=-1,returnKnock=null;
   let steps=0,nextStep=.053,left=false,nextScrape=0,recoverUntil=0,caught=null,settleAt=0;
   let busyTo=0,brace=0,nextPlant=0,priorGust=false;
   const softCue=(name,x,y,g)=>play(name,{fix:true,x,y,z:-.32,g,ref:3.3,wet:.058,mode:'poi'});
   // A safety-cable catch and Repeat both suspend the *entire* event
   // clock. Re-arm a warning or a half-heard pair before releasing it.
   function restartWarning(){
     if(flag&&world.flagWarning&&!world.windOn){
       elapsed=Math.max(0,elapsed-Math.max(0,.724-(world.gustStartsIn||0)));
       flagCycle=-1;world.flagWarning=false;
     }
     if(world.brake&&returnKnock){
       elapsed=Math.floor(elapsed/pattern)*pattern+1.22;
       brakeCycle=-1;world.brakeWindows--;returnKnock=null;
     }
   }
   const help=tactical(world,()=>{wind.g=.067;rope.g=.17;},restartWarning);
   const ask=S.replayAction;
   S.replayAction=()=>{if(S.mode==='epc-span'&&!world.recovering)ask();};
   function recover(t){
     const old=lean;
     world.slips++;world.recovering=true;clearInput();
     world.checkpoint=Math.floor(y/6)*6;y=world.checkpoint;
     lean=0;brace=0;world.bracing=false;nextStep=.091;put(0,-y);
     Object.assign(world,{y,lean});
     wind.g=.08;rope.g=.17;
     softCue('ns_rope_tension',Math.sign(old)*.72,-.42,.94);
     recoverUntil=t+(world.slips===1?.44:1.2);caught=null;
   }
   try{
     const off=tick((dt,t)=>{
       if(help.frozen(dt))return;
       if(world.recovering){
         if(t<recoverUntil)return;
         if(world.slips===1&&!caught){
           caught=bark('nc_b_catch',{priority:'critical'});return;
         }
         if(caught&&!caught.dead&&!caught.stopping)return;
         world.recovering=false;clearInput();restartWarning();
       }
       elapsed+=dt;const cycle=Math.floor(elapsed/pattern),phase=elapsed%pattern;
       const side=((cycle+index)%2===0?1:-1),start=1.4+.45*Math.sin(cycle*2.2+index);
       const brake=remote&&phase>=1.25&&phase<brakeEnd;
       const gustStart=remote?Math.max(start,brakeEnd):start,gustEnd=start+(remote?5.9:3.6);
       const gust=phase>=gustStart&&phase<gustEnd;
       const ahead=gustStart<gustEnd&&phase<gustStart;
       Object.assign(world,{windSide:side,windOn:gust,brake,gustStartsIn:ahead?gustStart-phase:null});
       world.flagWarning=flag&&ahead&&gustStart-phase<=.7;
       if(world.flagWarning&&flagCycle!==cycle){
         flagCycle=cycle;
         play('ns3_flag_snap',{mode:'poi',skipMap:true,priority:'critical',x:side*2.18,z:-y-.6,y:1.24,g:1.17,ref:4,wet:.025});
         busyTo=t+.274;
       }
       if(brake&&brakeCycle!==cycle){
         brakeCycle=cycle;world.brakeWindows++;
         pulse('tower_brake0',1.89,-y-.58,1.19,.02);returnKnock=elapsed+.245;
         busyTo=t+.521;brakeMotor.fade(.53,.22);
       }
       if(!brake&&world.motor)brakeMotor.fade(.023,.18);
       world.motor=brake;
       if(returnKnock&&elapsed>=returnKnock){
         pulse('tower_brake1',1.89,-y-.58,1.11,.025);returnKnock=null;
       }
       // Wind stays beside the listener while the end of the rope stays
       // fixed in the world. The relay, the flag and the creak all leave
       // the boot a gap on the way to the first possible loss of balance.
       wind.x=side*3.71;wind.z=-y-.48;wind.g=gust?1.035:brake?.025:.087;
       rope.g=gust?.37:.68;
       if(gust&&!priorGust){
         pulse('ep_platform_creak',side*1.81,-y-.47,.43,.092,-.96);
         busyTo=t+.153;
       }
       priorGust=gust;
       let turn=(held.R?1:0)-(held.L?1:0);
       if(brace&&(!turn||brace!==turn))brace=0;
       // A player may brace as soon as the flag snaps, before the wind
       // itself arrives. The clamp reduces force and the safety line
       // steadies a stationary player. Do not charge a slip at rest.
       const preBrace=(world.flagWarning||gust)&&turn===-side&&Math.abs(lean)<.052;
       const load=gust?side*(secured?.348:.586):0;
       const delta=(load+turn*1.58)*dt;
       const corrected=turn&&lean*turn<0&&Math.abs(delta)>=Math.abs(lean)&&delta*turn>0;
       if(corrected||preBrace){
         lean=0;
         if(corrected&&t>=busyTo&&t>=nextPlant){
           softCue('tower_plant',turn*.24,-1.19,.64);
           nextPlant=t+.49;busyTo=t+.16;
         }
         if((world.flagWarning||gust)&&turn===-side)brace=turn;
         else {releaseLatch(turn>0?'R':'L');turn=(held.R?1:0)-(held.L?1:0);}
       }else if(!brace)lean=clamp(lean+delta,-1.34,1.34);
       if(brace&&!(gust||world.flagWarning)){
         releaseLatch(brace>0?'R':'L');brace=0;
       }
       if(!turn&&(!gust||!held.F)){
         const damping=!held.F?(secured?.002:.056):brake?.069:.21;
         lean*=Math.pow(damping,dt);
       }
       if(!turn&&!gust&&Math.abs(lean)<.031)lean=0;
       world.bracing=!!brace;
       if(Math.abs(lean)>.37&&t>=nextScrape&&t>=busyTo){
         softCue('tower_scrape0',Math.sign(lean)*.85,-1.03,.85);
         world.scrapes++;nextScrape=t+(Math.abs(lean)>.7?.46:.724);busyTo=t+.176;
       }
       if(held.F&&Math.abs(lean)>1.03){recover(t);return;}
       if(held.F&&Math.abs(lean)<.63){
         const step=Math.min(len-y,1.55*dt);
         y+=step;nextStep-=step;
         if(nextStep<=0&&t>=busyTo&&t>=settleAt){
           left=!left;
           footstep(left?-1:1,{surface:remote?'metal':'wood',g:gust?.79:.89,wet:.105,rate:remote?1.012:.982});
           world.steps=++steps;
           nextStep=rnd(.667,.755);settleAt=t+.286;
         }
       }
       put(lean*.58,-y);Object.assign(world,{y,lean});
       if(y>=len-.10&&!returnKnock&&t>=busyTo)done=true;
     });
     try{await until(()=>done);}finally{off();}
   }finally{
     help.close();silenceLocal([air,rope,wind,thrum,brakeMotor]);S.aid=null;mode('none');
   }
   pulse('ep_shutter',0,-len,.68,.10);await wait(.49);
   // Even with an unbroken crossing the warning cannot speak over the
   // brake, mask a gust, or place the operator 30 metres behind the player.
   if(remote){
     fx('radio_cut',{fix:true,x:.48,z:-.35,g:.54,wet:.035,mode:'poi'});
     await wait(.22);
     await nc('b_noise',{fix:true,x:-2.85,z:-2.24,y:1.76,ref:5,g:1.21,wet:.13});
   }
 }
 async function landing(){
   // Finn is still on his radio. The end of the steel grating is a real
   // boundary. The player can hear their boots change material before
   // telling him they are on solid ground.
   const world=state('tower-landing',{landed:false,near:null});
   const goal={x:-4.3,z:-10.32};
   const map=acousticMap([[-1.9,1.9,-4.6,1.7],[-8,2.9,-12,-2.6]],[
     {name:'Top of the stairs',test:(x,z)=>z<=-3.57,room:[.82,.26,3550,.017],surface:'stone',stepWet:.22},
     {name:'Relay platform',test:()=>true,room:[.38,.073,5800,.011],surface:'metal',stepWet:.094}
   ]);
   await prep(map);put(0,0);into(map);S.surveyLandmarks=null;
   const door=play('ns6_hatch_locator',{...goal,g:1.19,loop:true,sync:true,mode:'poi',ref:7,wet:.21});
   const breeze=play('tower_air',{loop:true,x:1.6,z:2,y:.6,ref:3.5,wet:.14,g:.36});
   const shaft=play('ep_rail_amb',{loop:true,...goal,y:-7.2,ref:4,wet:.28,g:.26});
   let time=0,opened=false;
   const intro=bark(id('b25'));
   const nav=routeCue(map,goal,door);
   const go=navigateMap(map,{speed:3.08,stepGain:.47,onZone:zone=>{
     S.area=world.area=zone.name;PB.setRoom(...zone.room);
   },onStep:({surface,turn})=>{
     if(!world.landed&&surface==='stone'&&!turn){
       world.landed=true;time=Math.max(PB.now()+.44,(intro.voiceEnd||0)+.147);
     }
   }});
   S.aid=id('b25');
   S.replayAction=()=>{
     if(S.mode!=='walk'||world.landed&&PB.now()<time)return;
     const p=map.route(goal),a=rel(p.x,p.z).a;
     bark(Math.abs(a)<.42?'hf':Math.abs(a)>2.1?'hb':a<0?'hl':'hr');
   };
   setConfirmGoal(goal,1.88,'nb_use');mode('walk');
   const handle=tick(()=>{
     if(opened)return;
     if(confirmArrival(goal,1.88,map,'nb_use')){
       if(!world.landed){
         footstep(-1,{surface:'stone',wet:.19,g:.82});world.landed=true;
       }
       opened=true;mode('none');door.stop(.117);
       fx('ep_hatch',{fix:true,x:-.44,z:-.83,g:.91,wet:.17,mode:'poi'});
       time=PB.now()+.79;
     }else if(take('I'))me_('no',.14);
   });
   try{
     // Dialogue and movement share the same cancellable chapter. The
     // handle stays live during the call and opens exactly when pressed.
     await until(()=>world.landed&&PB.now()>=time);
     await say('nc_b_safe',null,{skip:false,gap:.067});
     await until(()=>opened&&PB.now()>=time);
   }finally{
     intro.stop(.073);handle();nav();go();mode('none');S.area=S.nav=S.goal=S.aid=S.replayAction=null;PB.map=null;
     door.stop(.13);breeze.stop(.51);shaft.stop(.44);
   }
   put(0,0);await stand([1.79,.32,3100,.024],[-5,5,-12,3],{high:9,surface:'metal'});
   await sayc('b26');
   for(const [i,k] of ['boot2','boot3','boot1'].entries()){
     fx(k,{x:2.42-i*.36,z:-5.4+i*.47,y:-3.34+i*.21,ref:6,wet:.36,mode:'poi',g:.76+i*.069});
     await wait(.396);
   }
   await sayc('b27');await sayc('b28');
   // Those boots are on the stair, and it is the only way down. The wind across the open landings covers you.
   const before=S.world;S.world={part:'a',phase:'tower-stair',area:'Tower stair'};
   // The captain crosses on the floor below, once. You hear him through the iron: his tune, and his weight on the plates.
   let along=0,due=PB.now()+7,foot=PB.now()+7;const under=tick((dt,t)=>{
     if(S.mode!=='walk'||PB.isFrozen())return;const at={x:-7+along*8,z:-11-along*6,storey:-1,mode:'poi'};
     if(t<foot&&t<due||along>=1)return;
     if(t>=due){due=t+5.4;fx('captain_whistle',{...at,g:2.2,ref:6,wet:.3});}
     if(t>=foot){foot=t+.62;along+=.045;fx('boot'+(Math.floor(along*40)%4),{...at,impact:true,g:1.5,ref:5,wet:.3});}
   });
   try{
   await quietCrossing({
     rects:[[-1.8,1.8,-8,2],[-8,1.8,-12,-7.5],[-8,-4,-24,-11],[-8,4,-29,-23.5],[1,4,-38,-28]],
     zones:[{name:'Tower stair',test:(x,z)=>z>-7.6,surface:'metal',stepWet:.4,room:[1.5,.42,4300,.03]},{name:'Relay landing',test:(x,z)=>z>-23.6,surface:'metal',stepWet:.35,high:12,room:[2.6,.5,3600,.05]},{name:'Foot of the tower',test:()=>true,surface:'stone',stepWet:.4,room:[1.0,.34,2300,.02]}],
     start:{x:0,z:.8},goal:{x:2.6,z:-36},sound:'ns6_hatch_locator',soundGain:1.3,every:4.4,
     posts:[{x:-3,z:-10},{x:-6,z:-16},{x:-5,z:-26},{x:-6,z:-16}],cover:{sound:'ep_wind_tower',x:-9,z:-15,on:[5,6.4],off:[3,4.2],g:2.4},
     manners:['hum_b','radio_b'],inside:(x,z)=>z<-5.5&&z>-28.5,hint:null,hearing:14});
   }finally{under();}
   S.world=before;
 }
 const towerClips=['roof_roller_0','roof_roller_1','fountain','lw_market','tower_air','tower_panel','tower_brake0','tower_brake1','tower_plant',
   'ns6_hatch_locator','tower_scrape0','tower_knock0','tower_knock1','tower_knock2','radio_open','radio_cut','radio_jack'];
 const tower={id:'broken-signal-tower',after:7,name:'Broken Signal Tower',need:()=>[...need('b',[...LISTENER,...common,...towerClips,'ep_bell_air','ep_comms_static','ns6_radio_carrier','ep_wind_tower','ep_rail_amb','ep_waterpump','tapeon','zin','zout']),'captain_whistle',...V(/^dc_tower_/,/^nc_b_/,'n3c_tower_flag','nl_tower_route','nb_use','da_near','hf','hl','hr','hb'),'ns_rope_tension','ns3_flag_snap'],async go(){
   store.set('epic.towerClamp',false);store.set('epic.towerWindFlag',false);store.set('epic.towerReturnKnown',false);store.set('epic.finnExposed',false);state('tower-intro');put(0,0);await stand([.4,.11,6900,.018],[-16,18,-31,4],{high:6,surface:'metal',open:true});
   const air=play('ep_rail_amb',{loop:true,x:16,z:-18,y:-18,g:.075,ref:10,wet:.03,rate:.94}),radio=play('ns6_radio_carrier',{loop:true,fix:true,x:.5,z:-.2,g:.055,wet:.01});
   await nc('b_open');await deck();
   put(0,0);fx('radio_jack',{fix:true,x:.23,z:-.68,g:.77,wet:.041,mode:'poi'});await wait(.455);
   await cabin();await sayc('b3',{x:-3,z:-12,y:4,g:1.05,wet:.04});await sayc('b4');
   await nc('b_door');await nc('b_match');await relay(0);
   // A player-chosen capsule still unlocks a separate suppressed circuit.
   // Two required relays suffice: the middle one is now Finn's engineering
   // work, rather than another identical match.
   if(store.get('epic.capsule','left')==='carried'){await sayc('b29');me_('clunk',.42);await relay(3);await sayc('b11');await sayc('b12',{fix:true,x:.6,z:-.25,g:.98,wet:.035});await sayc('b13');store.set('epic.capsuleDecoded',true);}
   await sayc('b14');await relay(2);
   radio.stop(.3);await nc('b_spans');await sayc('b16');await span(0);
   // Here a moment of perspective, then Finn shows his own initiative.
   air.fade(.17,.5);await wait(.35);await streetBelow();
   if(store.get('epic.rail.delivery',false))await nc('b_delivery');
   await nc('b_risk');store.set('epic.finnExposed',true);await span(1);
   await nc('b_ack');await nc('b_reply');await landing();
   air.stop(.55);store.set('epic.towerComplete',true);
 }};
 // After the first crossing there's no wind to brace against. The
 // shutters at the foot of the tower are those from District Five.
 // A listener can lean over the parapet. The street supply is a real
 // consequence of the decision in the Works, even from up here.
 async function streetBelow(){
   const water=store.get('epic.waterAllocation',null);
   const w=state('street-below',{leaned:false,water});
   const below=(x,z,g)=>({x,z:PB.me.z+z,y:-12,g,ref:13,wet:.06,mode:'world'});
   const first=fx('roof_roller_0',below(-12,-7,1.14));
   const square=play('lw_market',{...below(-5,-11,.27),loop:true});
   const fountain=water==='shared'?play('fountain',{...below(4,-10,.24),loop:true}):null;
   const sources=[first,square,fountain];
   await wait(1.72);
   w.leaned=await listenHere('Listen to the street',1.64,{detail:true});
   if(w.leaned){
     square.fade(.59,.5);fountain?.fade(.79,.53);
     const far=fx('roof_roller_1',below(11,-10,.98));sources.push(far);
     await wait(2.74);
   }
   await say('epc_b23',null,{gap:.084});
   square.fade(.17,.57);fountain?.fade(.18,.57);
   await say('epc_b24',null,{gap:.37});
   for(const source of sources)if(source&&!source.dead)source.stop(.63);
 }
 // Keep the two sets of boots a little out of step. Each belongs to
 // distance travelled. Neither a stopped player nor a wall makes steps.
 function passageSteps(){
   let travel=.048,rest=1,last=-99,which=1;
   return (dt,t,distance,surface,gain=1,knock=false)=>{
     if(distance<.0001){rest+=dt;return false;}
     // After a handrail signal, put a little weight on the lead foot
     // before setting it down. A brake in mid-stride still stops it.
     if(rest>.235)travel=knock?.234:.052;
     rest=0;travel-=distance;
     if(travel>0||t-last<.304)return false;
     last=t;which=-which;travel=(surface==='metal'?.76:.83)*rnd(.95,1.05);
     footstep(which,{surface,g:gain,wet:surface==='stone'?.17:.27});return true;
   };
 }
 async function underBells(){
   const len=19.4,w=state('bell-frame',{y:0,len,following:false,steps:0,companionSteps:0});
   S.area='Under the bells';put(0,0);await arrive('bells-passage');mode('epc-passage');
   const steps=passageSteps();
   let partner=.75,nextFoot=.32,side=-1,after=PB.now()+.61,ring=null,previous=-1;
   const charPos={fix:true,x:-.71,z:-1.09,g:1.16,wet:.14};
   const off=tick((dt,t)=>{
     if(w.repeating&&t<w.repeating)return;
     const before=w.y;
     if(held.F)w.y=Math.min(len,w.y+1.46*dt);
     put(0,-w.y);
     if(steps(dt,t,w.y-before,'stone',.72))w.steps++;
     // Walk at the pace of the person holding your sleeve. You can
     // stop and he will wait just ahead, never across the room.
     const dst=Math.min(w.y+.93,len+.4),delta=Math.min(dt*1.64,Math.max(0,dst-partner));
     partner+=delta;nextFoot-=delta;
     if(nextFoot<=0){
       nextFoot=.817*rnd(.93,1.129);side=-side;w.companionSteps++;
       const slot=(previous+1+Math.floor(Math.random()*4))%5;previous=slot;
       fx('step'+slot,{mode:'poi',x:-.81+side*.116,z:-partner,y:-1.4,wet:.18,ref:3.3,g:.51});
     }
     w.following=w.y>before;
     if(t>=after&&!w.speaking){
       const far=11-w.y;w.rung=t;
       ring=pulse('ep_bell_air',far>0?-2.62:1.39,-11,PB.focus>.15?.38:.62,.51,5.6);
       after=t+(far>0?5.81:7.72);
     }
   });
   S.replayAction=()=>{if(S.aid){const s=bark(S.aid,charPos);if(s?.dur)w.repeating=PB.now()+s.dur;}};
   try{
     // One stroke first, let ring, then the line in the quiet after it. The next stroke waits for the end of it.
     await until(()=>w.rung&&PB.now()-w.rung>4);
     w.speaking=true;await say('nf_hand_bells',charPos,{gap:.07});w.speaking=false;
     after=Math.max(after,PB.now()+.61);
     S.aid='h1';
     const rest=PB.now();
     let called=false;
     await until(()=>{
       if(w.y>1.3)return true;
       if(!called&&PB.now()-rest>2.82){
         called=true;bark('h1',charPos);
       }
       return false;
     });
     await until(()=>w.y>=len);
   }finally{off();ring?.stop(.49);S.aid=S.replayAction=null;mode('none');}
 }
 // The other side of the plate is held by Charlie. He can take
 // weight in stages, so a one-finger player can release to recover.
 async function catches(knockGap){
   const world=state('hand-brace',{index:1,len:1,y:0,lean:0,windSide:-1,windOn:true,slips:0,weight:0,charlieLoad:0,knocks:0,ready:false});
   S.area='The counterweight';put(0,0);await arrive('bells-weight');PB.setRoom(.7,.23,2600,.018);
   const c={fix:true,x:-.78,z:-.56,g:1.12,wet:.085};
   fx('pass_pull0',{...c,g:.72,mode:'poi'});await wait(.19);
   await say('nf_hand_load',c,{gap:.065});
   mode('epc-span');S.aid='nf_hand_load';
   let weight=0,lean=0,creak=-99,done=false,engaged=false,next=0,grabs=0,readyAt=-1,voice=null;
   const plate=play('ep_rope',{loop:true,fix:true,x:-.65,z:-.55,g:.09,wet:.12});
   const help=tactical(world,dt=>{creak+=dt;next+=dt;if(readyAt>=0)readyAt+=dt;},()=>{
     if(!world.ready)return;
     // Reissue the invitation after help, even if the menu or
     // a cancelled touch has already released Forward.
     world.knocks=0;next=PB.now()+.115;
   });
   const off=tick((dt,t)=>{if(help.frozen(dt))return;
     if(weight===1){
       if(t>=next&&world.knocks<2){
         pulse('pass_tap0',-.86,-.58,world.knocks?.88:1,.11,-.29);
         world.knocks++;next=t+(knockGap||.286);
         if(world.knocks===2){world.ready=true;readyAt=t;S.aid='nf_hand_release';}
       }
       if(world.knocks===2){
         if(held.F&&t-readyAt>.59&&!voice)voice=bark('nf_hand_release',c);
         if(!held.F&&t-readyAt>.245)done=true;
         if(t-readyAt>6.86&&held.F){
           world.knocks=0;voice=null;next=t+.08;
         }
       }
       return;
     }
     const brace=(held.R?1:0)-(held.L?1:0),pushing=!!held.F;
     if(pushing&&!engaged){engaged=true;pulse('ep_platform_creak',-.7,-.6,.55,.13);}
     // The rail pulls left, and the plate comes to rest against it, so
     // holding Forward is enough, as he says. A small counter-push
     // steadies it. If released, it settles but stays in the last notch.
     lean=clamp(lean-(pushing?.448+lean:0)*dt+brace*1.61*dt,-1.12,1.12);
     if(!pushing&&!brace)lean*=Math.pow(.021,dt);
     const steady=Math.abs(lean)<.63;
     if(pushing&&steady)weight=Math.min(1,weight+dt*.299);
     if(weight>.28*(grabs+1)&&grabs<3){
       fx('pass_pull0',{...c,g:.71,mode:'poi'});grabs++;
     }
     plate.g=pushing?.27+.338*(1-weight)+Math.abs(lean)*.17:.035;plate.x=lean*.83-.43;
     if(pushing&&!steady&&t-creak>.88){
       pulse('ep_platform_creak',Math.sign(lean)*.85,-.55,.58,.10);creak=t;
     }
     Object.assign(world,{weight,y:weight,lean,charlieLoad:weight,windOn:pushing});
     if(weight===1){plate.fade(.014,.159);next=t+.25;}
   });
   try{await until(()=>done);}finally{off();help.close();plate.stop(.17);mode('none');}
   if(voice&&!voice.stopping)await wait(Math.max(0,voice.voiceEnd-PB.now())+.023);
   pulse('ep_valve_clunk',-.76,-.59,.62,.11);
   store.set('epic.charlieSharedLoad',true);S.aid=null;
   await wait(.369);
 }
 async function handRail(recognised){
   const sections=[{side:-1,len:9},{side:1,len:12}];
   for(let i=0;i<sections.length;i++){
     const {side,len}=sections[i],w=state('handrail',{section:i+1,side,len,x:0,y:0,ready:false,recoveries:0,stops:0,invited:false});
     S.area=i?'Far rail':'Near rail';put(0,0);await arrive('bells-rail',{far:!!i,len});
     PB.setRoom(...(i===0?[1.35,.38,2700,.045]:[2.6,.57,1850,.07]));
     const water=play('ns5_water_steady',{loop:true,x:i===0?.8:-1.2,z:-len*.58,y:i===0?-1.8:-3.0,g:i===0?.24:.31,ref:5,wet:i===0?.28:.40});
     const gapStart=len*(i===0?.41:.57),gapEnd=gapStart+(i===0?1.25:1.75);
     const ch=play('ep_rope',{loop:true,x:side*2.6,z:-len,g:.25,ref:4,mode:'poi',wet:.36});
     mode('epc-rail');S.aid='nf_hand_rail';
     let x=0,y=0,tapAt=0,quietTo=0,done=false,wallAt=-99,started=false,committed=false,released=false,slipAt=-1,beats=0,lastTap=-90;
     const steps=passageSteps();
     const help=tactical(w,dt=>{tapAt+=dt;quietTo+=dt;wallAt+=dt;slipAt+=dt;},()=>{tapAt=PB.now()+.142;});
     const off=tick((dt,t)=>{if(help.frozen(dt)||t<slipAt)return;
       const lateral=(held.R?1:0)-(held.L?1:0),forward=(held.F?1:0)-(held.B?1:0),oldX=x,oldY=y;
       x=clamp(x+lateral*1.8*dt,-2.8,2.8);
       const rail=x*side>1;
       // He needs a hand to swing the loose section into place. This
       // always happens when you reach it. Waiting before you set out
       // cannot use up the invitation, and hesitation never costs a life.
       if(y>=gapStart-1.54&&!started){
         started=true;w.stops++;quietTo=t+(i?2.31:1.91);tapAt=quietTo;
         w.canTap=false;ch.g=.58;
         pulse('ns_rope_tension',side*2.61,-gapStart,.56,.24,-.47);
       }
       const quiet=started&&!w.invited;
       if(quiet&&!held.F)released=true;
       if(quiet&&t>=quietTo){
         releaseLatch('F');released=released||!held.F;
         w.invited=true;tapAt=t-.01;
       }
       const canTap=!started||w.invited;
       if(t>=tapAt&&canTap){
         lastTap=t;
         pulse('pass_tap0',side*3.14,-Math.min(len+.39,y+1.68),1.13,.16,-.29);
         tapAt=t+[.748,.795,.731,.854][beats++%4];
       }
       if(!held.F&&w.invited)released=true;
       // If a continuous keypress reaches the break, require a new
       // deliberate step. Touch latches release at the same point.
       if(w.invited&&!released&&held.F&&t>quietTo+.76){
         clearInput();released=true;
         const v=bark('nf_hand_edge',{fix:true,x:side*.84,z:-1,g:1.2,wet:.15});
         slipAt=t+(v.dur||1.5)+.16;tapAt=slipAt+.095;w.recoveries++;
       }
       const passable=canTap&&(!w.invited||released);
       if(forward>0&&rail&&passable&&t>=slipAt){
         const next=Math.min(len,y+1.48*dt);
         if(next>=gapStart-.10&&y<gapEnd&&w.invited)committed=true;
         y=next;
       }else if(forward>0&&!rail&&y>.1&&canTap&&t>=slipAt){
         committed=false;w.recoveries++;
         const v=bark('nf_hand_edge',{fix:true,x:side,z:-1,g:1.12,wet:.15});
         y=Math.max(0,y-.57);slipAt=t+(v.dur||1.5)+.14;tapAt=slipAt+.09;clearInput();
       }else if(forward<0){
         y=Math.max(0,y-1.1*dt);if(y<gapStart-.2)committed=false;
       }
       if(y>=gapEnd)committed=false;
       const d=Math.hypot(x-oldX,y-oldY);
       if(t>=slipAt){
         const nearTap=t-lastTap<.152||canTap&&tapAt-t<.101;
         steps(dt,t,d,rail?'metal':'wet',(rail?.735:.66)*(nearTap?.56:1),nearTap);
       }
       if((lateral||forward)&&d<.003&&passable&&t>wallAt&&t>=slipAt){
         me_('bump',.146);wallAt=t+1.64;
       }
       put(x,-y);ch.z=-Math.min(len,y+2.6);
       ch.g=committed?.31:canTap?.124:.52;
       Object.assign(w,{x,y,rail,ready:true,canTap,passable,committed,railHeld:w.invited,waitingForRelease:w.invited&&!released});
       if(y>=len-.1)done=true;
     });
     try{await until(()=>done);}finally{off();help.close();silenceLocal([water,ch]);mode('none');}
     pulse('pass_pull0',side*2,-len,.65);await wait(.305);
     const c={fix:true,x:side*.58,z:-.73,g:1.14,wet:.115};
     if(!i){
       await sayc('h13');await sayc('h14',c);
     }else{
       // He has just held the way open. Let his answer or lack of
       // one sit beside that fact. No running commentary on his motives.
       await say(recognised?'nr_knock_hand':'nf_hand_ask',null,{gap:recognised?.61:.76});
       await say(recognised?'nr_knock_hall':id('h17'),c,{gap:recognised?.68:.194});
     }
   }
 }
 const inYard=()=>stand([.7,.17,5500,.035],[-12,12,-46,4],{high:9,wall:'brick',open:'courtyard'});
 async function yardLane(index,vehicle){
   const hold=index===2,len=[8,9,10][index],v=1.83;
   const clearLen=len/v+(hold?6.02:2.12)*pace(),closed=[5.15,4.95,5.27][index],cycle=closed+clearLen;
   const world=state('yard',{lane:index+1,len,y:0,open:false,cycle,stumbles:0,finnHolding:hold});
   S.area='Loading lane '+(index+1);put(0,0);await inYard();
   const left=index!==1,side=left?-1:1,depth=len*.61;
   const motor=play('yard_lift',{loop:true,x:side*7,z:-depth,y:4.6,g:.56,ref:6,mode:'poi',rate:[.91,.98,.86][index],wet:.19});
   const post=(name,x,g)=>fx(name,{mode:'poi',x,z:-depth,y:2.9,g,ref:6.8,wet:.14});
   const toRamp=[27,19,10][index];
   vehicle.z=-toRamp-14;vehicle.x=5.24;vehicle.g=[.47,.61,.77][index];
   mode('epc-cross');S.aid='nf_run_cross';
   const steps=passageSteps();
   let y=0,clock=closed-[2.59,3.51,2.61][index],previous=false,done=false,wallAt=-99,early=false,blocked=-1;
   let warned=false,clamped=false,clearCue=null,quiteLate=false;
   function signal(){
     clearCue?.stop(.06);
     clearCue=fx('yard_buzz',{mode:'poi',x:.25,z:-len-.28,y:1.46,g:1.22,ref:15,wet:.115});
   }
   const help=tactical(world,dt=>{wallAt+=dt;blocked+=dt;},()=>{
     if(world.open&&world.remaining>=(len-y)/v+.08)signal();
     else if(!world.open)post('yard_load',motor.x,.68);
   });
   const off=tick((dt,t)=>{
     if(help.frozen(dt)||t<blocked)return;
     clock=(clock+dt)%cycle;
     const open=clock>=closed,remaining=open?cycle-clock:closed-clock,phase=clock/closed;
     if(!open){
       motor.x=side*11*(1-2*phase);motor.g=.78;
       if(!clamped&&remaining<.72){
         clamped=true;post('yard_latch',motor.x,hold?.79:.56);
         if(hold)store.set('epic.finnYardHold',true);
       }
       if(remaining<.72)motor.g*=remaining/.72;
     }else motor.g=hold?.028:.069;
     const changed=open!==previous;
     if(changed){
       previous=open;
       if(open){
         signal();warned=false;
         // A hand already pressed against the barrier is not
         // permission to step out. Disarm both toggled and physical keys.
         if(held.F){clearInput();early=true;}else early=false;
       }else{
         clamped=false;quiteLate=false;
         post('ep_shutter',0,.7);post('yard_load',side*7,.7);
         if(y>.07&&y<len-.1){
           y=0;put(0,0);world.stumbles++;clearInput();
           const voice=bark('nf_run_back',{priority:'critical'});
           blocked=t+(voice.dur||1)+.18;
         }
       }
     }
     const before=y;
     if(held.F&&open){
       early=false;
       // No need to throw someone back for entering on a cue we just
       // offered. If too late, the post holds until a fresh opening.
       if(y>.02||remaining>=len/v+.04)y=Math.min(len,y+v*dt);
       else if(!quiteLate){quiteLate=true;clearInput();post('yard_latch',0,.53);}
     }else if(held.B&&open)y=Math.max(0,y-dt*2.1);
     if(held.F&&!open&&t>wallAt){
       wallAt=t+1.44;early=true;
       fx('last_grasp',{mode:'poi',x:-.41,y:-.6,z:-.5,g:.53,wet:.06});
     }
     if(early&&!warned&&open&&clock>closed+1.58){
       warned=true;early=false;clearInput();
       const voice=bark('nf_run_wait');
       if(voice.dur){blocked=t+voice.dur+.11;clock=closed-1.16;previous=false;clamped=false;}
     }
     steps(dt,t,Math.abs(y-before),'stone',.93);
     put(0,-y);
     Object.assign(world,{y,open:open&&t>=blocked,remaining,locked:t<blocked,waitingForRelease:early,stopped:clamped});
     if(y>=len-.1)done=true;
   });
   try{await until(()=>done);}finally{off();help.close();motor.stop(.259);clearCue?.stop(.064);mode('none');}
   pulse('yard_latch',-side*3.05,-len-1.6,.44,.142,3.2);
   await wait(.19);
 }
 async function dispatch(quad){
   S.area='The loading ramp';const steps=passageSteps();
   const len=25,world=state('dispatch',{len,x:0,y:0,targetX:0});
   put(0,0);await stand([1.1,.35,3800,.05],[-6.5,7,-27,3],{high:5.5,wall:'metal'});
   Object.assign(quad,{x:5.27,z:-len,g:.95,ref:10.24,wet:.122});
   const crane=play('yard_lift',{x:-5.4,z:-len*.57,y:3.86,g:.38,ref:4.3,loop:true,wet:.165});
   const awning=play('ep_rail_amb',{loop:true,mode:'bed',g:.25});
   let opening=null,nextCreak=PB.now()+.6;
   let x=0,y=0,done=false,recognised=false,wallAt=-99,blockedSince=-99;
   mode('epc-rail');S.aid='nf_run_fork';
   const help=tactical(world,dt=>{wallAt+=dt;if(blockedSince>=0)blockedSince+=dt;nextCreak+=dt;});
   const off=tick((dt,t)=>{if(help.frozen(dt))return;
     // The fork physically opens toward the parked dispatch motor. A crane
     // occupies the other lane, not a target artificially glued ahead of the player.
     const target=3.4*clamp(y/(len*.35),0,1),ahead=3.4*clamp((y+4)/(len*.35),0,1);
     const f=(held.F?1:0)-(held.B?1:0),l=(held.R?1:0)-(held.L?1:0),oldX=x,oldY=y;
     crane.g=.239+.16*Math.sin(t*.8)**2;
     if(y<len*.45&&t>=nextCreak&&PB.focus<.18){opening?.stop(.1);opening=play('yard_load',{x:-4.31,z:-10.43,y:2.46,mode:'poi',g:.44,ref:4.47,wet:.08});nextCreak=t+(opening.dur||3)+rnd(1.5,2.8);}else if(y>=len*.45){opening?.stop(.14);opening=null;}
     x=clamp(x+l*2.2*dt,-4.3,4.3);
     // An open diagonal fork is physically traversable early. Following the
     // genuine motor to the right should not strand the player before a
     // mathematical centre-line which the ear cannot perceive.
     if(f>0&&x>=target-1.9&&x<=ahead+1.9)y=Math.min(len,y+2.1*dt);
     else if(f<0)y=Math.max(0,y-dt*1.3);
     const moved=Math.hypot(x-oldX,y-oldY)>.003;
     steps(dt,t,Math.hypot(x-oldX,y-oldY),y>len*.71?'metal':'stone',.97);
     if((f||l)&&!moved&&t>wallAt){fx('bump',{fix:true,x:x>target?.46:-.46,z:-.3,g:.26,wet:.05});wallAt=t+1.0;}
     if(f>0&&y===oldY){if(blockedSince<0)blockedSince=t;if(t-blockedSince>4&&PB.focus<.18){bark('nf_run_fork');blockedSince=t;}}
     else blockedSince=-99;
     put(x,-y);
     Object.assign(world,{x,y,targetX:target});
     if(!recognised&&y>len*.72&&(PB.focusEnd||0)<=t){recognised=true;barkc('r17');}
     if(y>=len-.1)done=true;
   });
   try{await until(()=>done);off();mode('none');if(!recognised)await sayc('r17');const tail=Math.max(0,(PB.focusEnd||0)-PB.now());if(tail>.1)await wait(tail);}finally{off();help.close();silenceLocal([quad,awning,crane,opening]);mode('none');}
 }
 async function finalEscape(hand,knockGap=0){
    PB.map=null;S.surveyLandmarks=[];store.set('epic.charlieSharedLoad',false);store.set('epic.finnYardHold',false);
    PB.silence?.(.24);await wait(.275);put(0,0);S.aid=null;mode('none');
    if(hand){
      // Out of the vault together. He goes ahead and knocks; the alarm is loud enough to walk under, until it winds down.
      state('way-out');S.area='The vault stair';
      await quietCrossing({
        rects:[[-4,4,-10,2],[-3,1,-20,-9],[-3,10,-26,-19],[6,10,-38,-25]],
        zones:[{name:'The vault',test:(x,z)=>z>-9.5,surface:'stone',stepWet:.6,room:[1.8,.4,2800,.03]},{name:'Records corridor',test:(x,z)=>z>-25.5,surface:'stone',stepWet:.4,room:[1.1,.38,3400,.018]},{name:'Bell stair',test:()=>true,surface:'metal',stepWet:.4,room:[2,.52,3500,.09]}],
        start:{x:0,z:-6.5},goal:{x:8,z:-36.2},sound:'pass_tap0',soundGain:1.6,every:3.4,
        posts:[{x:-1,z:-21},{x:8,z:-21},{x:8,z:-29},{x:8,z:-21}],cover:{sound:'last_alarm',low:'ep_waterpump',x:-1,z:-24,on:[5.2,6.8],off:[3,4.4],g:.5},
        manners:['mutter_a','hum_a','radio_a'],inside:(x,z)=>z<-11&&z>-32,back:{x:0,z:-7,h:0},hint:null});
      PB.setRoom(2,.52,3500,.09);
      await underBells();await catches(knockGap);
      const charPos={fix:true,x:-.63,z:-.89,g:1.15,wet:.115};
      // There's room for a second pair in this cupboard. He knows
      // exactly what the player has touched before he says anything.
      S.area='Under the frame';
      pulse('pass_cupboard',.96,-.8,.57,.145,-.31);await wait(.607);
      pulse('pass_shoe0',.81,-.69,.65,.119,-.41);await wait(.264);
      pulse('pass_shoe1',.99,-.65,.55,.125,-.44);await wait(.35);
      await wait(.8);await say(id('h9'),null,{gap:.536});await say(id('h10'),charPos,{gap:.21});
      // Out from under the frame, bent low, after his knocking. The water gets nearer.
      PB.acoustics?.leave();S.world.part='a';
      const under=play('ns5_water_steady',{x:3.4,z:-21,y:-2,loop:true,g:.5,ref:4,wet:.39});
      await walkTo({rects:[[-1.6,1.6,-8,1.5],[-1.6,5,-11.5,-7],[2,5,-19,-10.5]],zones:[{name:'Under the frame',test:(x,z)=>z>-7.5,surface:'wood',stepWet:.12,room:[.42,.14,2300,.01]},{name:'Water stair',test:()=>true,surface:'stone',stepWet:.4,room:[1.35,.38,2700,.045]}],
        start:{x:0,z:.6},goal:{x:3.5,z:-17.6},sound:'pass_tap0',soundGain:1.4,every:3.2,speed:2.3});
      under.stop(.3);await stand([1.35,.38,2700,.045],[-2.5,3.5,-8,3],{high:5,surface:'wet'});
      const water=play('ns5_water_steady',{x:.85,z:-4,y:-2,loop:true,g:.21,ref:6,wet:.39});
      await say('nf_hand_scrape',charPos,{gap:.096});
      await say('nf_hand_rail',charPos,{gap:.15});water.stop(.25);
      await handRail(!!knockGap);
      const sigh=fx('last_steady',{fix:true,x:-.73,z:-.58,g:.39,mode:'poi',wet:.115});
      await wait(.978);await sayc('h20',charPos);sigh.stop(.23);PB.acoustics?.leave();
    }else{
      S.area='The bell yard';state('escape-run');await inYard();
      const yard=play('ep_rail_amb',{loop:true,mode:'bed',g:.19,rate:.95});
      // The same engine runs all the way from the first lane to
      // the awning. A loaded hoist crosses several metres above it.
      const vehicle=play('quad_idle',{loop:true,x:5.24,z:-41,y:-.73,ref:9.8,mode:'poi',g:.45,wet:.094});
      const lift=pulse('yard_rise',-5.43,-6.2,1.07,.19,3.62);
      await wait(.48);await say(id('r3'),null,{gap:.31});
      await say('nf_run_cross',null,{gap:.072});lift.stop(.125);
      await yardLane(0,vehicle);
      // The same guard approaches from the stairs. If Charlie sent him
      // back up, follow his boots as he goes. The hoists keep their cycle.
      for(const i of [0,1,2]){
        fx('boot'+i,{x:-6.28+.64*i,z:-13.16+.58*i,g:.51,y:-1.21,ref:6.3,wet:.183});await wait(.318);
      }
      if(knockGap){
        await say('nr_stairs_order',near(-5,-8.5,1.46),{gap:.143});
        for(const [i,n] of [4,3,1,0,2].entries()){
          fx('boot'+n,{x:-5-.74*i,z:-9-.68*i,g:.77-i*.073,y:-1.13+.24*i,rate:1.05+.03*(i%2),ref:7.7,wet:.26});
          await wait([.294,.34,.27,.317,.39][i]);
        }
      }else await sayc('r10',near(-5,-8.5,1.46));
      await yardLane(1,vehicle);
      await say(id('r13'),null,{gap:.297});
      await say(id('r14'),null,{gap:.45});
      await say(id('r15'),null,{gap:.145});
      await say('nf_run_help');await yardLane(2,vehicle);
      await say('nf_run_fork');
      if(store.get('epic.finnExposed',false)){
        const burst=play('ep_comms_static',{fix:true,x:.47,z:-.1,g:.37,wet:.02});
        await wait(Math.min(burst.dur,.53));burst.stop(.12);await wait(.44);
      }
      await dispatch(vehicle);yard.stop(.31);await say('nf_run_reply');
    }
    store.set('epic.escapeRoute',hand?'hand':'run');S.aid=S.area=S.world=null;mode('none');
 }
 const escapeSounds=['pass_cupboard','pass_shoe0','pass_shoe1','pass_tap0','pass_pull0',
   'yard_lift','yard_rise','yard_load','yard_latch','yard_buzz',
   'ep_valve_clunk','ep_bell_air','ep_rail_amb','ns5_water_steady','ep_comms_static','ns_rope_tension'];
 return {chapters:[tunnels,tower],finalEscape,finalEscapeNeed:()=>[...LISTENER,'last_alarm','ep_waterpump',
   ...V(...['h9','h10','h13','h14','h17','h20','r3','r10','r13','r14','r15','r17'].map(id)),
   ...common,...escapeSounds,'v_nr_stairs_order']};
});
