'use strict';
/* The opening, and the strange places. Three chapters use the quiet ground in
   game.js; the first teaches the ear skills the rest of the story leans on.
     The lesson      a school under the station: clear or blocked, three notes, a voice, a knock
     Across the water  far voices that carry over a reservoir at night
     The tank        an iron cistern where every sound joins the last one */
PB.epicParts ||= [];
PB.epicParts.push(api=>{
  const {prep,into,spot,stand,PB,S,store,bearing,quietGround,quietCrossing,callingFrom,proximityHint,manner,mannerClips,reached,mode,held,take,registerMode,clearInput,say,bark,caption,uncap,play,fx,footstep,me_,put,tick,wait,until,rel,acousticMap,navigateMap,clamp,rnd,pick,V,BOOTS,setConfirmGoal,confirmArrival}=api;
  const now=PB.now,me=PB.me;
  const journal=(id,title,line)=>{const j=store.get('discoveries',[]);if(!j.some(x=>x.id===id))store.set('discoveries',[...j,{id,title,line}]);};
  const guide=(map,goal,near)=>()=>{if(near?.()){bark('da_near');return;}const g=goal(),p=map.route(g),a=rel(p.x,p.z).a;bark(Math.abs(a)<.45?'hf':Math.abs(a)>2.2?'hb':a<0?'hl':'hr');};
  const HINTS=['hf','hl','hr','hb','da_near'];
  registerMode('epe-pull',[['F','Pull']],{space:'F',ArrowUp:'F'});

  // ---------------------------------------------------------------- the lesson
  /* The floor gives way under you as the station comes down. The room you land in
     has a teaching machine in it, still wound. Nobody has to explain that this is a
     tutorial, because it is a lesson. Each part is done with the body first: walk to
     the clear sound, play the notes, then walk the notes. */
  const TUNE=[0,1,2,1,0];
  const NOTE=['L','M','R'];
  async function lesson(){
    const w=S.world={part:'e',phase:'fall',near:null,lesson:0,round:0,mistakes:0};
    store.set('epic.chapelLessonClue',false);store.set('epic.chapelPrivate',null);store.set('epic.chapelKnockMs',null);
    put(0,0);PB.tone(20000,.01);PB.setRoom(2.6,.55,2300,.055);
    // The station comes down, and so do you.
    fx('crash',{x:-5,y:4,z:-3,g:1.5,ref:6,wet:.5});await wait(.35);fx('boom',{x:3,y:3,z:-5,g:1.7,ref:6,wet:.6});await wait(.5);
    fx('clang',{x:6,y:1,z:3,g:1,ref:5,wet:.5});fx('glass',{x:-4,y:2,z:4,g:.7,ref:5,wet:.5});await wait(.3);
    fx('fall',{fix:true,x:0,y:-1,z:-.4,g:1,wet:.3});PB.tone(240,.08);await wait(1.1);
    await stand([.66,.34,2500,.014],[-5.5,6.5,-5.5,6.5],{high:2.8,wall:'brick'});
    const above=play('ns5_water_steady',{x:-3,y:7,z:6,g:.14,ref:5,wet:.3,occ:.8,loop:true}),drop=play('lw_drip',{x:3,z:2,y:-1,g:.25,ref:3,wet:.3,loop:true});
    me_('heart',.34);await wait(1);me_('heart',.28);await wait(.9);me_('breath',.5);PB.tone(20000,3);await wait(2.4);
    await say('no_you');await wait(1.1);
    // The one thing to want, from the first minute: he is up there, a long way off, and he can't leave where he is.
    const upstairs={fix:false,x:7,y:6,z:-13,g:1,ref:6,wet:.5,occ:.86,skipMap:true};
    await say('fn_up1',upstairs);await wait(1.6);
    const MACHINE={x:2.4,z:-4.6};
    let machine=null,free=true,map=null,walk=null,extra=null;
    const teacher=()=>({x:machine?.x??MACHINE.x,z:machine?.z??MACHINE.z,y:-.2,g:1.35,ref:4.5,wet:.2,radio:true,skipMap:true});
    const enter=async(rects,zones,from={x:0,z:0,h:0})=>{const next=acousticMap(rects,zones);await prep(next,{map:undefined});walk?.();map=next;PB.map=map;put(from.x,from.z,from.h||0);PB.acoustics?.enter('ground-map',spot(map));PB.setRoom(...map.zone(me.x,me.z).room);
      walk=navigateMap(map,{free:()=>free,speed:2.6,stepGain:.36,onZone:z=>{w.area=z.name;PB.setRoom(...z.room);}});};
    const step=(name,surface,room,stepWet=.3)=>[{name,test:()=>true,surface,stepWet,room}];
    try{
      // One room, one sound. Walk to it and touch it.
      await enter([[-4.2,4.2,-6,3]],step('Buried schoolroom','wood',[.66,.34,2500,.014]));
      w.phase='wake';w.lesson=0;
      const clock=play('ep_clockwork',{...MACHINE,g:.5,ref:4,wet:.2,loop:true});
      setConfirmGoal(MACHINE,1.7,'da_near');S.nav={...MACHINE};S.goalCall={name:'ep_clockwork',rate:1,loop:true};S.replayAction=guide(map,()=>MACHINE);mode('walk');
      await until(()=>{if(confirmArrival(MACHINE,1.7,map,'da_near'))return true;take('I');return false;});
      free=false;mode('none');S.goal=null;clock.stop(.4);
      fx('cylinder_set',{...MACHINE,g:.9,ref:3});await wait(1.05);machine=play('cylinder_spin',{...MACHINE,g:.2,ref:3,wet:.15,loop:true,skipMap:true});await wait(.6);
      w.lesson=1;S.aid='nr_les_one';await say('nr_les_one',teacher());await say('nr_les_school');

      // Lesson one. Two doors, a bell behind each. One is open. One has a screen across it.
      const ROOMS=[['Low schoolroom','wood',[.5,.26,2600,.013]],['Stone stairwell','stone',[2.7,.6,2700,.05]]];
      for(let r=0;r<ROOMS.length;r++){
        const [name,surface,room]=ROOMS[r],clear=Math.random()<.5?-1:1;w.phase='clear';w.round=r+1;w.clear=clear;
        await enter([[-4.2,4.2,-5.6,3],[-3.6,-1.4,-11,-5],[1.4,3.6,-11,-5]],step(name,surface,room));
        machine.x=0;machine.z=2.4;machine.g=.1;
        const door={x:clear*2.5,z:-8.2};S.goal=door;S.nav=null;S.goalCall=null;
        let next=now()+.5,side=-1,heard=0;
        const bells=tick((dt,t)=>{if(S.mode!=='walk'||t<next||PB.focus>.2)return;next=t+1.75;const open=side===clear;heard++;
          fx('clerk_bell0',{x:side*2.5,z:-10,mode:'poi',ref:5,skipMap:true,g:open?1.05:PB.acoustics?.active?.34:.8,occ:open?0:[.95,.85][r],wet:open?.6:.06,earlyReflections:open?.9:.1,invariant:true});side=-side;});
        S.replayAction=()=>{bark('nr_les_one',{...teacher(),priority:'critical'});};
        free=true;mode('walk');
        for(;;){
          const went=await until(()=>{take('I');return me.z<-7.4&&(me.x<0?-1:1);});
          if(went===clear)break;
          w.mistakes++;free=false;clearInput();mode('none');fx('bump',{x:me.x,z:me.z-.7,g:.8,ref:2,wet:.1});fx('key_jam',{x:me.x,z:me.z-.8,g:.6,ref:3,wet:.08});await wait(.7);
          await say('kb');put(0,0);free=true;mode('walk');
        }
        bells();free=false;mode('none');S.goal=null;fx('chapel_slide'+(r%3),{x:me.x,z:me.z-1.2,g:.9,ref:3,wet:.3});await wait(1.1);
      }

      // Lesson two. Three bars, low to high, left to right. The tune grows by its own notes.
      await enter([[-3.1,5.3,-5,3]],step('Music room','wood',[1.05,.42,3600,.024]));w.lesson=2;w.phase='notes';
      Object.assign(machine,{x:1.3,z:-3.2,g:.2});   // against the wall, not dead centre: two side walls at one distance double every word
     S.aid='nr_les_two';await say('nr_les_two',teacher());
      const AT=[{x:-1.4,z:-.7},{x:0,z:-1.5},{x:1.4,z:-.7}];let ring=null;
      const touch=(i,g=1)=>{fx('key_touch'+i,{fix:true,...AT[i],g:.55*g,ref:3,mode:'poi',invariant:true});ring?.stop(.06);ring=play('chime'+i,{fix:true,...AT[i],g:.6*g,ref:3,mode:'poi',wet:.32,invariant:true});};
      const hear=async(seq,slow)=>{await wait(.35);for(const i of seq){touch(i);await wait(slow?.72:.56);ring.stop(.1);await wait(slow?.26:.16);}};
      for(const seq of [[0,2],[0,1,2],TUNE]){
        w.sequence=seq;w.round++;let slow=false,misses=0;
        for(;;){
          w.answer=-1;await hear(seq,slow);let again=false,ok=true;
          S.replayTune=()=>{again=true;clearInput();};mode('bells');
          try{for(let k=0;k<seq.length;k++){w.answer=seq[k];const p=await until(()=>again?{again}:take('LMR'));if(p.again){ok=false;break;}const j=NOTE.indexOf(p.k);touch(j);if(j!==seq[k]){ok=false;await wait(.34);break;}await wait(.17);}}
          finally{S.replayTune=null;mode('none');w.answer=-1;}
          if(ok)break;
          slow=true;if(again)continue;w.mistakes++;misses++;ring?.stop(.1);fx('key_jam',{fix:true,x:0,z:-1,g:.6,mode:'poi'});await wait(.6);
          if(misses===1)await say('kb');else if(misses%3===0)await say('nu_k_keys');
        }
        await wait(.45);ring?.stop(.3);fx('key_bar'+(w.round%3),{fix:true,x:0,z:-1.4,g:.7,mode:'poi',wet:.25});await wait(.95);
      }
      await say('nr_les_song');

      // Lesson three. The same tune, walked. Every room has three doors, and each door has a note.
      w.lesson=3;w.phase='tune';S.aid='nr_les_three';await say('nr_les_three',teacher());
      const HUB=[['Long classroom','wood',[.85,.34,3000,.02]],['Cloakroom','soft',[.24,.08,2100,.009]],['Swimming bath','wet',[3.4,.68,3400,.06]]];
      const DOOR=[{x:-5.6,z:-1.8},{x:0,z:-6.6},{x:5.6,z:-1.8}];
      for(let k=0;k<HUB.length;k++){
        const [name,surface,room]=HUB[k];w.step=k;machine.x=0;machine.z=2.2;machine.g=.1;
        const notes=[0,1,2].sort(()=>Math.random()-.5),want=notes.indexOf(TUNE[k]);w.want=want;
        await enter([[-4,4,-5,2.4],[-7.4,-3.6,-2.7,-.9],[3.6,7.4,-2.7,-.9],[-.9,.9,-8.6,-4.6]],step(name,surface,room,.42));
        S.goal=DOOR[want];S.nav=null;S.goalCall=null;let next=now()+.5,d=0,asked=false;
        const chimes=tick((dt,t)=>{if(S.mode!=='walk'||t<next||PB.focus>.2)return;next=t+.92;const at=DOOR[d],c=fx('chime'+notes[d],{x:at.x*1.15,z:at.z*1.12,g:1.02,ref:4.6,wet:.35,mode:'poi',invariant:true});wait(.62).then(()=>c.stop(.16),()=>{});d=(d+1)%3;if(d===0)next+=.55;});
        S.replayAction=()=>{asked=true;clearInput();};free=true;mode('walk');
        for(;;){
          const went=await until(()=>{take('I');if(asked)return 'ask';return me.x<-5.2?1:me.x>5.2?3:me.z<-6.1?2:0;});
          if(went===want+1)break;
          free=false;clearInput();mode('none');
          if(went!=='ask'){w.mistakes++;fx('bump',{fix:true,x:0,z:-.7,g:.7});fx('key_jam',{fix:true,x:0,z:-.9,g:.6,mode:'poi'});await wait(.8);put(0,0);}
          // The tune again as far as this door, from the machine behind you.
          asked=false;for(const n of TUNE.slice(0,k+1)){const c=fx('chime'+n,{x:0,z:2.2,g:.8,ref:3,wet:.2,mode:'poi',invariant:true});await wait(.5);c.stop(.1);await wait(.14);}
          await wait(.4);next=now()+.4;free=true;mode('walk');
        }
        chimes();free=false;mode('none');S.goal=null;fx('chapel_slide'+(k%3),{x:me.x*1.1,z:me.z*1.1,g:.85,ref:3,wet:.3});await wait(1.05);
      }

      // The end of the corridor. Nothing is asked. There is a second machine, and a door with no handle.
      w.phase='hall';const EXIT={x:0,z:-15.4},PRIVATE={id:'private',x:-6.6,z:-8.6};
      await enter([[-2.4,2.4,-16,2],[-8,-2,-10,-7.2]],[{name:'Punishment room',test:x=>x<-2.6,surface:'soft',stepWet:.05,room:[.2,.05,1700,.007]},{name:'School corridor',test:()=>true,surface:'stone',stepWet:.5,room:[2.1,.5,3000,.045]}]);
      machine.stop(.6);machine=null;S.surveyLandmarks=[{id:'private',title:'A second machine',x:PRIVATE.x,z:PRIVATE.z,found:false}];
      const tock=play('ep_clockwork',{x:PRIVATE.x,z:PRIVATE.z,g:.62,ref:3.4,rate:.7,wet:.12,loop:true});
      const offer=proximityHint();extra=tick(()=>{w.near=S.mode==='walk'&&!w.private&&rel(PRIVATE.x,PRIVATE.z).d<2&&map.sight(me,PRIVATE)?'private':null;if(offer(w.near))bark('da_near');});
      setConfirmGoal(EXIT,1.9,'da_near');S.replayAction=guide(map,()=>EXIT,()=>w.near);const call=callingFrom(map,EXIT,'chapel_drops',4.2,{g:.9});free=true;mode('walk');
      try{for(;;){
        const hit=await until(()=>confirmArrival(EXIT,1.9,map,'da_near')?'exit':take('I')&&w.near);
        if(hit==='exit')break;
        free=false;mode('none');w.private=true;w.near=null;S.surveyLandmarks[0].found=true;tock.stop(.4);
        fx('cylinder_set',{x:PRIVATE.x,z:PRIVATE.z,g:.7,ref:3});await wait(1.1);const spin=play('cylinder_spin',{x:PRIVATE.x,z:PRIVATE.z,g:.4,ref:3,loop:true});
        await say('epbc22',{x:PRIVATE.x,z:PRIVATE.z,g:1.35,ref:4,radio:true});spin.stop(.2);fx('cylinder_trip',{x:PRIVATE.x,z:PRIVATE.z,g:.6,ref:3});await wait(1.2);
        store.set('epic.chapelPrivate',true);journal('chapel-practice','The private cylinder','epbc22');free=true;mode('walk');
      }}finally{call();tock.stop(.4);}
      extra();extra=null;free=false;mode('none');S.goal=null;S.replayAction=null;S.surveyLandmarks=null;
      await say('fn_up2',{...upstairs,x:PB.me.x+5,z:PB.me.z-22,occ:.72});await wait(.7);
      if(!w.private)store.set('epic.chapelPrivate',false);

      // The last machine works the door, and it listens for two taps. The rhythm you tap is kept for the end of the story.
      w.phase='door';const speaker={x:1.4,z:-15.2,y:1.2,g:1.25,ref:4,radio:true,wet:.25};
      await say('nb_c_tap',speaker);
      w.knocks=0;S.aid='nb_c_tap';S.replayAction=()=>bark('nb_c_tap',{...speaker,priority:'critical'});mode('epb-knock');
      while(w.knocks<2){
        await until(()=>take('I'));
        if(w.knocks===1)store.set('epic.chapelKnockMs',clamp(Math.round((now()-w.knocksAt)*1000),185,840));
        fx('chapel_tap'+w.knocks,{fix:true,x:.1,z:-.54,mode:'poi',g:.85,wet:.35});w.knocks++;w.knocksAt=now();if(w.knocks===1)await wait(.152);
      }
      mode('none');S.replayAction=null;S.aid=null;store.set('epic.chapelLessonClue',true);await wait(1.1);
      // Nobody lets you out. The machine heard you: its catch drops, and the door gives.
      fx('cylinder_trip',{x:speaker.x,z:speaker.z,y:.8,g:1,ref:3});await wait(.8);fx('chapel_key',{fix:true,x:.3,y:-.2,z:-.9,g:1,mode:'poi',wet:.25});await wait(.7);
      above.fade(1,.5);above.occ=0;fx('lesson_door',{fix:true,x:0,z:-1.4,g:1,mode:'poi',wet:.35});await wait(1.9);
      await say('fn_out',{fix:true,x:3,y:.5,z:-14,g:1.1,ref:6,wet:.6,occ:.2});await wait(.4);
    }finally{extra?.();walk?.();machine?.stop(.3);above.stop(.6);drop.stop(.4);PB.acoustics?.leave();S.replayAction=null;S.replayTune=null;S.surveyLandmarks=null;S.goal=null;S.nav=null;PB.map=null;}
    w.phase='complete';silence_(.5);await wait(.5);
  }
  const silence_=f=>{for(const s of [...PB.srcs])s.stop(f);};

  // ---------------------------------------------------------------- after the fall
  /* The pumping station has just come down, and there is one thing to do: get to Finn. He is holding a beam off Shaun
     and can't move, so he shouts. A burst main fills the way through to him and hides half of what he says; the wheel
     that shuts it is in the boiler house, rattling under the pressure. Only when all that is done is there a guard. */
  async function yard(){
    const HALL=[2.9,.56,2300,.055],BOILER=[1.15,.5,5200,.012],OFFICE=[.34,.13,3400,.014],TUNNEL=[.24,.07,1500,.008],LOBBY=[.8,.4,2600,.022],YARD=[.36,.05,8000,.006];
    const rects=[[-7,7,-8,4],[-11.5,-6,-4.5,-1.5],[-18,-10.5,-9,1.5],[-7.5,-3,-13,-7.4],[6.2,11.5,-6.5,-3.5],[10.5,17,-12,-1.5],[1,4.2,-14.2,-7.4],[-9,13,-33,-13.6],[6,12,-37,-32.5]],zones=[
      {name:'Boiler house',test:(x,z)=>x<-8.5&&z>-10,surface:'metal',stepWet:.42,rate:.94,room:BOILER},
      {name:'Site office',test:(x,z)=>x<-2.5&&z<-7.6&&z>-13.4,surface:'wood',stepWet:.12,room:OFFICE},
      {name:'Fallen passage',test:(x,z)=>x>8.6&&z>-13,surface:'grit',stepWet:.05,rate:.92,room:TUNNEL},
      {name:'Way out',test:(x,z)=>z<-7.6&&z>-13.8,surface:'stone',stepWet:.3,room:LOBBY},
      {name:'Yard',test:(x,z)=>z<=-13.8,surface:'grit',stepWet:.05,open:'courtyard',high:8,wall:'brick',room:YARD},
      {name:'Fallen pump hall',test:()=>true,surface:'stone',stepWet:.5,room:HALL}],map=acousticMap(rects,zones);
    await prep(map,{rain:.4,map:undefined});PB.map=map;PB.acoustics?.enter('ground-map',spot(map));const w=S.world={part:'e',phase:'wake',near:null,found:[],water:true};
    S.saved=false;store.set('saved',false);put(0,2.4);PB.setRoom(...HALL);PB.tone(20000,.01);
    const main=play('ns5_water_steady',{x:5.6,z:-6.6,g:1.1,ref:4.2,wet:.4,loop:true}),spray=play('ep_waterpump',{x:5.6,z:-6.6,y:-.6,g:.45,ref:4,wet:.35,loop:true});
    const fire=play('fire',{x:-6,z:-20,g:.7,ref:5,wet:.12,loop:true}),sky=play('wind',{x:2,z:-30,y:6,g:.5,ref:9,wet:.05,loop:true}),alarm=play('siren',{x:30,z:-70,y:8,g:.8,ref:12,wet:.5,loop:true});
    const RADIO={id:'radio',x:-6,z:-11.8},WHEEL={id:'wheel',x:-16.4,z:-6.6},SHAUN={x:15.2,z:-10.2},FINN={x:14.2,z:-9.4},HATCH={x:9,z:-35.4};
    const set=play('ep_comms_static',{x:RADIO.x,z:RADIO.z,g:.34,ref:3,wet:.12,loop:true});
    const finds=[WHEEL,RADIO];S.surveyLandmarks=finds.map(f=>({id:f.id,title:'Something in the ruin',x:f.x,z:f.z,found:false}));
    let free=true,quiet=null,call=null;const offer=proximityHint();
    const walk=navigateMap(map,{free:()=>free,speed:2.9,stepGain:.34,onZone:z=>{w.area=z.name;PB.setRoom(...z.room);},onStep:({turn})=>{if(!turn)quiet?.step();}});
    // The building goes on settling. Each of these is somewhere, and none of them is a signal.
    let settle=now()+4,drip=now()+2,tin=now()+1,strain=now()+6,rattle=now()+2,air=now()+9,blocked=0,holding=true;
    const life=tick((dt,t)=>{
      if(S.mode!=='walk')return;
      if(t>settle){settle=t+rnd(5,10);const s=pick([['lw_creak',-4,-6,4],['ep_platform_creak',4,2,3],['lw_grit',-13,-3,3]]);fx(s[0],{x:s[1],z:s[2],y:s[3],g:.5,ref:5,wet:.5});}
      if(t>drip){drip=t+rnd(1.7,3.4);fx(pick(['drip0','drip1']),{x:-13,z:-7,y:-1,g:.6,ref:4,wet:.6});}
      // Finn, always there to be heard: the tin on his belt with one coin in it, going as he shakes, and the beam he is under.
      if(holding&&t>tin&&PB.focus<.3){tin=t+rnd(.75,1.35);fx('tin_jostle'+pick([0,1,2]),{x:FINN.x,z:FINN.z,y:-.5,g:1.15,ref:4.6,wet:.3,mode:'poi',guide:true});}
      if(holding&&t>strain){strain=t+rnd(7,12);fx('ep_platform_creak',{x:SHAUN.x,z:SHAUN.z,y:1.4,g:1,ref:5,wet:.3});fx(pick(['timber0','timber1','timber2']),{x:SHAUN.x,z:SHAUN.z,y:-1,g:.6,ref:4,wet:.2});}
      if(holding&&t>air&&!w.water){air=t+rnd(8,12);fx('worker_air',{x:SHAUN.x,z:SHAUN.z,y:-1.2,g:.9,ref:4,wet:.1});}
      if(w.water&&t>rattle){rattle=t+rnd(2.6,4);fx('rattle',{x:WHEEL.x,z:WHEEL.z,g:.9,ref:4.2,wet:.4,guide:true});}
      // The jet fills the mouth of the passage. You can walk up to it and no further.
      if(w.water&&me.x>6.5&&me.z>-7&&me.z<-3){me.x=6.4;if(t>blocked){blocked=t+2;fx('slap1',{fix:true,x:.2,y:.2,z:-.5,g:.7,wet:.2});me_('catch_breath',.3);w.stopped=true;}}
      const f=finds.find(f=>!w.found.includes(f.id)&&rel(f.x,f.z).d<2.1&&map.sight(me,f));w.near=f?.id||null;
      if(offer(w.near))bark('da_near');
    });
    const found=async id=>{
      free=false;mode('none');w.found.push(id);w.near=null;const s=S.surveyLandmarks.find(x=>x.id===id);if(s)s.found=true;
      if(id==='wheel'){
        for(let i=0;i<3;i++){fx('ns3_wheel_ratchet',{x:WHEEL.x,z:WHEEL.z,g:1,ref:3,wet:.3,rate:1-.05*i});main.fade(1.1-.33*(i+1),.4);main.speed(1-.18*(i+1),.3);await wait(.72);}
        w.water=false;main.stop(.6);spray.stop(.9);await wait(1.2);
      }else if(id==='radio'){
        set.fade(.12,.3);fx('radio_open',{x:RADIO.x,z:RADIO.z,g:.7,ref:3});await wait(.7);await say('nr_yard_order',{x:RADIO.x,z:RADIO.z,g:1.5,ref:4,radio:true});set.stop(.3);fx('radio_cut',{x:RADIO.x,z:RADIO.z,g:.6,ref:3});await wait(.5);
        journal('yard-radio','Force Nine on the radio','nr_yard_order');
      }
      free=true;mode('walk');
    };
    const explore=async(goal,radius,line)=>{for(;;){
      const hit=await until(()=>{if(confirmArrival(goal,radius,map,line))return 'there';if(!take('I'))return false;if(w.near)return w.near;quiet?.toss();return false;});
      if(hit==='there')return;await found(hit);}};
    try{
      // Time to find your feet, with him shouting. He never says the same thing twice running.
      w.phase='explore';S.nav=null;setConfirmGoal(FINN,2.2,'da_near');mode('walk');S.replayAction=()=>guide(map,()=>S.goal||FINN,()=>w.near)();
      const CALLS=['fn_call1','fn_call2','fn_call3'];let callAt=now()+5,said=-1,told=false,calls=0;
      const finn=tick((dt,t)=>{if(S.mode!=='walk'||t<callAt||PB.focus>.15||rel(FINN.x,FINN.z).d<4)return;
        const line=told?CALLS[said=(said+1)%3]:'fn_beam',v=bark(line,{fix:false,x:FINN.x,z:FINN.z,g:2.1,ref:7,wet:.4,guide:true});if(v.dur>0){told=true;callAt=t+v.dur+(++calls>4?rnd(15,20):rnd(7,10));}});
      try{
        while(w.water){
          const hit=await until(()=>w.stopped&&!w.sent?'sent':w.sent&&confirmArrival(WHEEL,2.1,map,'da_near')?'wheel':take('I')&&w.near);
          if(hit==='sent'){w.sent=true;free=false;mode('none');if(!told){told=true;await say('fn_beam',{fix:false,x:FINN.x,z:FINN.z,g:2.1,ref:7,wet:.4});await wait(1);}await say('fn_water',{fix:false,x:FINN.x,z:FINN.z,g:2.1,ref:7,wet:.4});setConfirmGoal(WHEEL,2.1,'da_near');free=true;mode('walk');callAt=now()+14;continue;}
          await found(hit);
        }
        await say('fn_off',{fix:false,x:FINN.x,z:FINN.z,g:2,ref:7,wet:.45,guide:true});callAt=now()+7;
        setConfirmGoal(FINN,2.2,'da_near');await explore(FINN,2.2,'da_near');
      }finally{finn();}
      // You found him.
      free=false;mode('none');S.goal=null;w.phase='finn';holding=false;const beside={fix:false,x:FINN.x+.4,z:FINN.z-.6,g:1.35,ref:4,wet:.1},under={x:SHAUN.x,z:SHAUN.z};
      reached({x:FINN.x,z:FINN.z});await wait(.8);await say('fn_there',beside);
      fx('worker_air',{...under,y:-1.1,g:1.2,ref:4,wet:.05});await wait(.7);await say('fn_choice',beside);
      await say('nr_yard_under',null,{answer:{after:.5,labels:['Pull him out','Leave him']}});
      const p=await api.chosen();mode('none');S.saved=p.k==='L';store.set('saved',S.saved);w.found.push('shaun');
      if(S.saved){fx('shaun_hand',{fix:true,x:-.1,y:-.28,z:-.45,g:1.1,wet:.03});await wait(.9);await pullOut(under);}
      fx('ep_platform_creak',{...under,y:1.5,g:1.3,ref:5,wet:.2});await wait(.7);fx('crash',{...under,y:-.4,g:1.5,ref:5,wet:.35});fx('timber0',{...under,y:-1,g:1,ref:5,wet:.3});await wait(2.2);
      if(S.saved){fx('worker_air',{x:SHAUN.x-1.4,z:SHAUN.z+1.6,y:-1,g:1,ref:4,wet:.04});await wait(1.3);await say('fn_saved',beside);}
      else{await wait(1.2);await say('fn_left',beside);}
      await say(S.saved?'fn_ear_s':'fn_ear',beside);fx('cloth_var1',{fix:true,x:0,z:-.3,g:.5});await wait(.6);
      // One man, and nothing else new. His whistling is the clock: he can't hear you over himself.
      quiet=quietGround(map,{posts:[{x:-5,z:-25},{x:9,z:-24}],manners:['whistle_g','radio_yard'],deaf:true,hearing:9,inside:(x,z)=>z<-15.5&&z>-33,back:{x:2.6,z:-12},free:()=>free});
      w.phase='yard';setConfirmGoal(HATCH,2.1,'da_near');free=true;mode('walk');S.replayAction=guide(map,()=>HATCH,()=>w.near);
      // First only his whistling, long enough to learn it. The call over his radio, which is about you, comes later.
      // He is gone. His voice comes back in your ear once you have set off, before you reach the open.
      const out={x:me.x,z:me.z},told2=tick(()=>{if(Math.hypot(me.x-out.x,me.z-out.z)<1.6)return;told2();S.aid='fn_guard';say('fn_guard').catch(()=>{});});
      let heard=false;const from=now()+30,news=tick(()=>{if(!heard&&now()>from&&me.z<-13){heard=true;quiet.state.manner()?.radioNow();}});
      call=callingFrom(map,HATCH,'ns6_hatch_locator',4.6,{g:1.15,after:.8});
      try{await explore(HATCH,2.1,'da_near');}finally{told2();news();}free=false;mode('none');S.goal=null;w.phase='hatch';quiet.stop();await wait(.5);await say('fn_slater');
    }finally{call?.();quiet?.stop();walk();life();S.replayAction=null;S.nav=null;S.surveyLandmarks=null;}
    if(!S.saved)await say('no_left');
    for(const s of [main,spray,fire,set])s.stop(.4);
    fx('ep_hatch',{x:HATCH.x,z:HATCH.z,g:1.1,ref:4,wet:.2});sky.stop(1);alarm.stop(1);await wait(1.2);PB.map=null;PB.acoustics?.leave();
    const theme=play('mdark',{mode:'music',g:.48,loop:false});
    await wait(1.1);await say('op_title');await wait(.4);theme.stop(.6);me_('woosh',.3);await wait(.6);silence_(.35);
  }

  /* Getting him out is yours to do. Hold Forward and he comes a hand's width at a time, dragging over grit, while the beam
     above you groans louder. Let go and he stays where he is. */
  async function pullOut(under){
    const w=S.world,NEED=4.6;let got=0,drag=0,groan=0,idle=0,step=0;w.phase='pull';w.pulled=0;
    const load=play('lw_creak',{...under,y:1.4,g:.25,ref:5,wet:.2,loop:true,rate:.6});S.aid='yd_pull';S.replayAction=()=>bark('yd_pull');
    mode('epe-pull');bark('yd_pull');
    const work=tick((dt,t)=>{if(S.mode!=='epe-pull')return;
      if(!held.F){idle+=dt;if(idle>9&&PB.focus<.15){idle=0;bark('yd_pull');}return;}
      idle=0;got=Math.min(NEED,got+dt);w.pulled=got/NEED;load.g=.25+.6*w.pulled;
      const z=-1.7+1.1*w.pulled;
      if(t>drag){drag=t+rnd(.78,1);fx('tower_scrape'+(step++%4),{fix:true,x:.15,y:-1.2,z,g:.95,ref:3,wet:.06,mode:'poi'});if(step%2)fx('worker_air',{fix:true,x:.15,y:-1,z,g:.8,ref:3,wet:.04,mode:'poi'});else me_(pick(['cloth','cloth_var1','cloth_var2']),.5);}
      if(t>groan){groan=t+rnd(1.3,1.9);fx(pick(['timber0','timber1','timber2']),{...under,y:1.2,g:.5+.7*w.pulled,ref:4,wet:.25});}
    });
    try{await until(()=>got>=NEED);}finally{work();load.stop(.3);S.replayAction=null;}
    mode('none');w.phase='finn';w.pulled=1;
  }

  // ---------------------------------------------------------------- across the water
  /* Cool air over still water bends sound back down, so talk on the far bank can be
     followed at night. Everything over there is tiny, clear and almost without room.
     Two gates lead on from the shore. The men across the water say which one is open. */
  async function water(){
    const FAR=48;   // where the far bank is placed; it is heard as two hundred metres
    const map=acousticMap([[-19,19,-8,3.4]],[{name:'Boat steps',test:(x,z)=>z<-5.6,surface:'wood',stepWet:.02,room:[.22,.022,9500,.005]},{name:'Reservoir bank',test:()=>true,surface:'grit',stepWet:.02,room:[.22,.022,9500,.005]}]);
    const w=S.world={part:'e',phase:'shore',near:null,found:[],heard:0};PB.map=map;put(0,2);PB.setRoom(...map.zone(0,2).room);
    const LEFT={x:-17.6,z:-1},RIGHT={id:'right',x:17.6,z:-1},BELL={id:'bell',x:4.5,z:-7.2};
    const lap=[-9,2,12].map((x,i)=>play('ep_flood_amb',{x,z:-10.5,y:-1.6,g:.16,ref:4,rate:.62+.05*i,wet:.02,loop:true})),air=play('ns_wind_shear',{x:-20,z:-30,y:6,g:.1,ref:9,wet:.02,loop:true});
    let free=true,talkAt=now()+3.2,turn=0,busyFar=false,gate=now()+1.5;const finds=[BELL,RIGHT];
    S.surveyLandmarks=finds.map(f=>({id:f.id,title:'Something on the bank',x:f.x,z:f.z,found:false}));
    // A distant sound: small, dry and undulled.
    const across=(name,x,g=1)=>{const o={x,z:-FAR,y:.4,mode:'poi',ref:7.5,wet:.02,skipMap:true,invariant:true,earlyReflections:.05,far:true};
      return play(name,{...o,g});};
    const farTalk=async(lines,g)=>{busyFar=true;try{for(const [id,x] of lines){caption(id);const s=across('v_'+id,x,g);await wait(s.dur+.05);uncap(id);await wait(.55);}}finally{busyFar=false;}};
    const TALK=[['nr_lake_gate',-5],['nr_lake_leave',2]];
    const walk=navigateMap(map,{free:()=>free,speed:2.8,stepGain:.36,onZone:z=>{w.area=z.name;PB.setRoom(...z.room);}});
    const offer=proximityHint();
    const life=tick((dt,t)=>{
      if(S.mode!=='walk')return;
      if(!busyFar&&t>talkAt&&PB.focus<.3){talkAt=t+17;w.heard++;if(turn++%3===2)across(pick(['boot1','boot2']),4,.9);else farTalk(TALK,1.7).catch(()=>{});}
      if(t>gate){gate=t+rnd(4.6,6);fx('lw_creak',{x:LEFT.x,z:LEFT.z,g:1.1,ref:5,mode:'poi'});if(!w.found.includes('right'))wait(1.6).then(()=>{if(S.world===w)fx('chain',{x:RIGHT.x,z:RIGHT.z,g:.8,ref:5,mode:'poi'});},()=>{});}
      const f=finds.find(f=>!w.found.includes(f.id)&&rel(f.x,f.z).d<2.1);w.near=f?.id||null;if(offer(w.near))bark('da_near');
    });
    const stopNav=tick(()=>{S.nav={...LEFT,final:LEFT};});
    try{
      await wait(9);S.aid='nr_lake_finn';await say('nr_lake_finn');
      S.goalCall={name:'lw_creak',rate:1,loop:false};setConfirmGoal(LEFT,2,'da_near');S.replayAction=guide(map,()=>LEFT,()=>w.near);mode('walk');
      for(;;){
        const hit=await until(()=>{
          if(confirmArrival(LEFT,2,map,'da_near'))return 'left';
          if(!take('I'))return false;if(w.near)return w.near;
          // A stone in the water. They hear it too, after the time it takes to get there.
          if(!busyFar){fx('bolt_toss',{fix:true,x:0,y:-.1,z:-.8,mode:'poi',g:.5});const x=me.x+Math.sin(me.h)*9,z=me.z-Math.cos(me.h)*9;
            wait(.55).then(()=>{fx(z<-8.4?'drip1':'lw_throw',{x,z,g:1.2,ref:7,mode:'poi',skipMap:true});},()=>{});
            if(z<-8.4&&!w.splash){w.splash=true;talkAt=now()+14;wait(1.9).then(()=>S.world===w&&farTalk([['nr_watch_there',2],['nr_watch_reset',-5]],1.7),()=>{}).catch(()=>{});}}
          return false;});
        if(hit==='left')break;
        w.found.push(hit);w.near=null;const mark=S.surveyLandmarks.find(x=>x.id===hit);if(mark)mark.found=true;
        if(hit==='bell'){
          // The far bank answers a second after you ring. That second is the width of the water.
          free=false;mode('none');busyFar=true;fx('memorial_bell',{x:BELL.x,z:BELL.z,g:1.2,ref:5,mode:'poi',wet:.02});await wait(1.17);across('memorial_bell',0,1.5);await wait(2.3);busyFar=false;
          await farTalk([['nr_lake_bell',2],['nr_lake_wind',-5]],1.8);journal('lake-bell','The ferry bell','nr_lake_wind');talkAt=now()+9;free=true;mode('walk');
        }else{fx('door',{x:RIGHT.x,z:RIGHT.z,g:.7,ref:3,mode:'poi'});await wait(.4);fx('key_jam',{x:RIGHT.x,z:RIGHT.z,g:.8,ref:3,mode:'poi'});}
      }
      free=false;mode('none');S.goal=null;
      fx('cart_restart',{x:LEFT.x-1,z:LEFT.z,g:.8,ref:3,mode:'poi'});await wait(1.3);fx('door',{x:LEFT.x-1,z:LEFT.z,g:.8,ref:3,mode:'poi'});await wait(1.2);
      // The causeway. Water carries both ways: now they can hear you. The overflow is all there is to walk under.
      for(const s of lap)s.fade(.05,.5);walk();life();stopNav();S.surveyLandmarks=null;w.near=null;
      const nobody={name:'Causeway',test:()=>true,surface:'wood',stepWet:.02,room:[.22,.022,9500,.005]};
      await quietCrossing({rects:[[-2,2,-12,2],[-9,2,-15,-10.5],[-9,-5.4,-34,-13]],zones:[nobody],start:{x:0,z:.8},goal:{x:-7.2,z:-32.4},sound:'lw_creak',soundGain:1.3,every:4,
        posts:[{x:15,z:-8},{x:15,z:-24}],cover:{sound:'ep_flood_amb',low:'ep_waterpump',x:-13,z:-20,on:[5,6.4],off:[3.2,4.4],g:2},
        manners:['mutter_b','hum_b'],inside:(x,z)=>z<-4&&z>-29,hint:null,hearing:32,world:false});
      w.phase='complete';
    }finally{free=false;walk();life();stopNav();for(const s of [...lap,air])s.stop(.6);S.replayAction=null;S.goal=S.nav=S.surveyLandmarks=null;PB.map=null;}
  }

  // ---------------------------------------------------------------- the tank
  /* An iron cistern. Low sound takes half a minute to die here and every step joins
     what is already sounding, so nobody can tell where anything is. Strike something
     and the whole place roars: that is the cover, and you make it yourself. */
  async function tank(){
    const DARK=[3.4,.8,1900,.07,'endless'];
    // If you sent the street's water below, this is where it went. It pours in, you wade, and he hears less.
    const flooded=store.get('epic.waterAllocation','shared')==='lower';
    const lanes=[[-12,-6.4],[-4.4,4.4],[6.4,12]],bays=[[-1,3],[-10,-6],[-20.5,-16],[-32,-27]];
    const map=acousticMap([...lanes.map(([a,b])=>[a,b,-32,3]),...bays.map(([a,b])=>[-12,12,a,b])],[{name:'The tank',test:()=>true,surface:flooded?'wet':'metal',stepWet:.75,rate:.9,wall:'metal',high:7.3,tank:[14,7,1.2],room:DARK}]);
    const w=S.world={part:'e',phase:'tank',flooded,near:null,found:[],strikes:0};await prep(map);into(map);put(0,2);PB.setRoom(...DARK);
    const PIPES=[{id:'pipe0',x:-10.4,z:-7.6,rate:.82},{id:'pipe1',x:10.4,z:-18,rate:1},{id:'pipe2',x:-10.4,z:-29,rate:.7}],HOOKS={id:'hooks',x:10.4,z:-30},LADDER={x:0,z:-31};
    const drips=PIPES.map((p,i)=>play('lw_drip',{x:p.x,z:p.z,g:.5,ref:4,rate:.8+.12*i,wet:.7,loop:true}));
    let free=true,struck=-99,hooks=now()+4;S.surveyLandmarks=[{id:'hooks',title:'Something hanging',x:HOOKS.x,z:HOOKS.z,found:false}];
    const quiet=quietGround(map,{posts:[{x:-3,z:-18},{x:3,z:-18},{x:3,z:-29},{x:-3,z:-29}],manners:['mutter_b','hum_b','radio_b'],inside:(x,z)=>z<-4,back:{x:0,z:1.5},free:()=>free,hearing:flooded?8:13});
    const inflow=flooded?play('cistern_run',{x:11.5,z:-9,y:3,g:1,ref:4,wet:.6,loop:true}):null;
    const walk=navigateMap(map,{free:()=>free,speed:2.9,stepGain:.42,onZone:z=>{w.area=z.name;},onStep:({turn})=>{if(!turn)quiet.step();}});
    const offer=proximityHint();
    const life=tick((dt,t)=>{
      if(S.mode!=='walk')return;
      const all=[...PIPES,...(w.found.includes('hooks')?[]:[HOOKS])],f=all.find(f=>rel(f.x,f.z).d<2.2&&map.sight(me,f));w.near=f?.id||null;if(offer(w.near))bark('da_near');
      if(t>hooks&&!w.found.includes('hooks')){hooks=t+rnd(5,8);fx('chain',{x:HOOKS.x,z:HOOKS.z,g:.6,ref:4,wet:.8,mode:'poi'});}
    });
    const call=callingFrom(map,LADDER,'ns6_hatch_locator',5,{g:1.1,after:2});
    try{
      fx('lesson_door',{x:0,z:3.4,g:1,ref:4,wet:.9,mode:'poi'});await wait(3.2);S.aid='nr_tank_finn';await say('nr_tank_finn');
      setConfirmGoal(LADDER,2.1,'da_near');S.replayAction=guide(map,()=>LADDER,()=>w.near);mode('walk');
      for(;;){
        const hit=await until(()=>{if(confirmArrival(LADDER,2.1,map,'da_near'))return 'up';if(!take('I'))return false;if(w.near)return w.near;quiet.toss();return false;});
        if(hit==='up')break;
        if(hit==='hooks'){free=false;mode('none');w.found.push('hooks');w.near=null;S.surveyLandmarks[0].found=true;for(let i=0;i<3;i++){fx('tick',{x:HOOKS.x-.5+i*.5,z:HOOKS.z,g:.9,ref:3,wet:.8,mode:'poi'});await wait(.5);}
          await say('epbc23');journal('tank-hooks','Small hooks above the waterline','epbc23');free=true;mode('walk');continue;}
        if(now()-struck<2)continue;struck=now();w.strikes++;const p=PIPES.find(p=>p.id===hit);
        fx('clang',{x:p.x,z:p.z,g:1.9,ref:8,wet:2.2,rate:p.rate,mode:'poi',priority:'critical'});fx('boom',{x:p.x,z:p.z,g:.6,ref:7,wet:2,rate:p.rate*.9,mode:'poi'});
        // He comes to look. The roar hides you, and it is also the reason to leave.
        quiet.hide(10.5,{x:Math.sign(p.x)*8,z:p.z});
      }
      free=false;mode('none');S.goal=null;w.phase='ladder';for(let i=0;i<4;i++){footstep(i%2?1:-1,{surface:'metal',g:.9,wet:.9});await wait(.6);}
      PB.setRoom(.5,.2,3000,.012);fx('ep_hatch',{fix:true,x:0,y:.6,z:-.7,g:.9,mode:'poi'});await wait(1.6);w.phase='complete';
    }finally{free=false;call();quiet.stop();walk();life();drips.forEach(s=>s.stop(.5));inflow?.stop(.5);S.replayAction=null;S.goal=S.nav=S.surveyLandmarks=null;PB.map=null;}
  }

  const QUIET=['bolt_toss','lw_throw','warden_turn','warden_keys0','warden_keys1','warden_keys2','pipe_close','catch_breath','grab','slap0','bump','tick','heart',...BOOTS,...V('nr_cover_stone','nr_watch_listen','nr_watch_there','nr_watch_reset',...HINTS)];
  return {
    opening:{name:'The lesson',need:()=>[...V('no_you','kb','nu_k_keys','epbc22','nb_c_tap','nr_les_one','nr_les_school','nr_les_two','nr_les_song','nr_les_three','fn_up1','fn_up2','fn_out',...HINTS),'crash','boom','clang','glass','fall','ns5_water_steady','lw_drip','heart','breath','ep_clockwork','cylinder_set','cylinder_spin','cylinder_trip','chapel_key','clerk_bell0','bump','key_jam','chapel_slide0','chapel_slide1','chapel_slide2','chime0','chime1','chime2','key_touch0','key_touch1','key_touch2','key_bar0','key_bar1','key_bar2','chapel_drops','chapel_tap0','chapel_tap1','lesson_door','tick'],go:lesson},
    chapters:[
      {id:'epE-yard',after:0,name:'After the fall',need:()=>['cloth','cloth_var1','cloth_var2','tower_scrape0','tower_scrape1','tower_scrape2','tower_scrape3',...V('op_title','yd_pull','nr_yard_under','nr_yard_order','no_left',/^fn_(?!up|out)/),...mannerClips('whistle_g','radio_yard'),...QUIET,'slap1','crash','timber0','timber1','timber2','tin_jostle0','tin_jostle1','tin_jostle2','tin_close','rattle','mdark','woosh','wind','fire','siren','ep_waterpump','ns5_water_steady','ns3_wheel_ratchet','drip0','drip1','lw_creak','ep_platform_creak','lw_grit','ep_comms_static','radio_open','radio_cut','grate_lifting','worker_air','shaun_hand','ns6_hatch_locator','ep_hatch','cloth_var1'],go:yard},
      {id:'epE-water',after:1,name:'Across the water',need:()=>[...V(/^nr_lake_/),...mannerClips('mutter_b','hum_b'),...QUIET,'ep_waterpump','ep_flood_amb','ns_wind_shear','lw_creak','chain','memorial_bell','door','key_jam','cart_restart','drip1'],go:water},
      {id:'epE-tank',after:6,name:'The tank',need:()=>[...V('nr_tank_finn','epbc23'),...mannerClips('mutter_b','hum_b','radio_b'),...QUIET,'lw_drip','cistern_run','clang','boom','chain','ns6_hatch_locator','lesson_door','ep_hatch'],go:tank}
    ]};
});
