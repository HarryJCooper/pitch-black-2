/* Episode Two - Middle act. Resources and state are scoped to each chapter. */
'use strict';
PB.epicParts ||= [];
PB.epicParts.push(api => {
  const { PB, S, store, mode, held, take, registerMode, clearInput, say, bark, play, fx, me_, put, tick, wait, until, rel, acousticMap, navigateMap, routeCue, choose, clamp, rnd, pick, soft, V, setConfirmGoal, confirmArrival } = api;
  const line = (p, i) => 'epb'+p+String(i).padStart(2,'0');
  // Each line gets a deliberate beat. A breath after a reveal or decision,
// brisk short turn-taking in practical instructions, no fixed metronomic gap.
  const beat=async(id,gap=.12,at)=>say(id,at,{gap});
  const speak = async(p, ...nums) => { for(const i of nums) await beat(line(p,i),.08); };
  const record=async(id,at,gap=.35)=>beat(id,gap,{fix:false,wet:.22,ref:3,...at});
  const cue = (n,x,z,opts={}) => play(n,{x,z,mode:'poi',ref:5,g:.78,loop:true,wet:.4,...opts});
  const steps = ['step0','step1','step2','step3','step4','bump','zin','zout','ok','good','no','door','doorc','clunk','chain'];
  // Only preload surviving lines from the previous chapter pass. Keeping
  // the old full dialogue families decoded would inflate mobile startup.
  const oldVoice={r:[9,12,14,15,19,25,26],w:[4,7,8,11,15,17,18,21,23,24,28],c:[4,9,11,12,14,16,17,18,19,21,22,25,27]};
  const need = (p,...sound) => [...new Set([...V(...oldVoice[p].map(i=>line(p,i)),new RegExp('^nb_'+p),new RegExp('^n3b_'+p),'db_near','nb_exit','nb_use',...(p==='r'?['nb_dup_bypass']:[])),...steps,...sound])];
  // Compact travel distances but preserve room topology, sight-lines, source locations
  // and distinct reverb zones. Every puzzle target is still reached by walking.
  const SCALE=.72;
  const zone = (test,name,room,rate,stepWet) => ({test:(x,z)=>test(x/SCALE,z/SCALE),name,room,rate,stepWet});
  // Both collision and propagation must change when a physical passage opens.
  // Construct the expanded topology only on demand; an unchosen route must
  // not leak through rays, the compass, or stale reverse-route fields.
  const compactMap=(rects,zones,annex=[])=>{
    function layout(rs){
      const scaled=rs.map(r=>r.map(v=>v*SCALE)), main=acousticMap(scaled,zones);
      // acousticMap now caches per destination. A separate side route is not
      // needed; this preserves bounded spatial caches on smaller mobile devices.
      main.sideRoute=main.route;return main;
    }
    let active=layout(rects),opened=false;
    const map={};
    for(const k of ['inside','clear','sight','route','sideRoute','zone'])
      map[k]=(...args)=>active[k](...args);
    map.openAnnex=()=>{if(!opened&&annex.length){opened=true;active=layout([...rects,...annex]);}return opened;};
    Object.defineProperty(map,'annexOpen',{get:()=>opened});
    return map;
  };
  const foundLandmark=(id,title,x,z)=>S.surveyLandmarks?.push({id,title,x:x*SCALE,z:z*SCALE,found:true});
  const worldCue=(n,x,z,opts)=>cue(n,x*SCALE,z*SCALE,opts);
  const pos=(x,z,opts)=>({x:x*SCALE,z:z*SCALE,...opts});
  registerMode('epb-classify',[['L','Retained'],['M','Transferred'],['R','Pending'],['Z','Replay pattern']],{space:'M',ArrowUp:'M',r:'Z'});
  registerMode('epb-pressure',[['L','Hold to fill'],['R','Hold to drain']],{ArrowLeft:'L',ArrowRight:'R'});
  registerMode('epb-balance',[['L','Open street valve'],['R','Open lower valve']],{ArrowLeft:'L',ArrowRight:'R'});
  registerMode('epb-latch',[['A','Pull counterweight']],{space:'A',Enter:'A'});
  registerMode('epb-echo',[['L','Clear on left'],['R','Clear on right'],['Z','Replay pair']],{space:'Z',ArrowUp:'Z'});
  registerMode('epb-bearing',[['L','Turn left'],['R','Turn right'],['Z','Hold to listen'],['A','Mark direction']],{space:'A',ArrowUp:'Z'});
  function makeWorld(area, map, start, room) {
    PB.map=map; put(start[0]*SCALE,start[1]*SCALE,start[2]); PB.setRoom(...room);
    const w=S.world={part:'b',area,task:'arrival',stage:0,errors:0,reached:[],evidence:[]};
    S.surveyLandmarks=[{id:'arrival-'+area,title:'Entrance',x:PB.me.x,z:PB.me.z,found:true}];
    return w;
  }
  // A side discovery is physically in the map, not an automatic cutscene or
  // a second objective. Its quieter landmark leaks through the nearest opening.
  // Only an explicit Interact when close unlocks the record and its consequence.
  const SIDES=new WeakMap(),ZONE_MIXES=new WeakMap();
  // Local, stage-aware ambient balance. Position and occlusion still come
  // from the real emitter; this only keeps competing distant beds from
  // flattening the space. These updates run only while freely walking.
  const mixAt=(w,z)=>{if(z)ZONE_MIXES.get(w)?.(z.name);};
  function discovery(w,map,def){
    const d={...def,found:false,prompted:false,voice:null,proxy:null};
    const src=cue(d.sound,d.goal.x,d.goal.z,{g:d.gain??.42,ref:4,wet:d.wet??.26,rate:d.rate??1});
    w.optional={id:d.id,name:d.goal.name,found:false,near:false};
    const landmark={id:d.id,title:d.heardAs||'An unfamiliar sound',x:d.goal.x,z:d.goal.z,found:false};
    S.surveyLandmarks?.push(landmark);
    let next=0;
    const stop=tick((dt,t)=>{
      if(d.found)return;
      if(S.mode!=='walk'||w.task!=='navigate'){
        src.g=.035;if(d.proxy){d.proxy.stop(.12);d.proxy=null;}w.optional.near=false;w.optionalNav=null;return;
      }
      src.g=d.gain??.42;
      if(t<next)return;next=t+.26;
      const actual=rel(d.goal.x,d.goal.z),blocked=!map.sight(PB.me,d.goal);
      if(actual.d>=25){src.mapOcc=blocked?.58:0;w.optional.near=false;w.optionalNav=null;if(d.proxy){d.proxy.stop(.15);d.proxy=null;}return;}
      const portal=map.sideRoute(d.goal);
      w.optionalNav={...portal,final:{x:d.goal.x,z:d.goal.z}};
      w.optional.near=!blocked&&actual.d<2.1;
      if(w.optional.near&&!d.prompted&&PB.focus<.23&&![...PB.srcs].some(v=>v.n.startsWith('v_')&&!v.dead&&!v.stopping&&v.g)){d.prompted=true;d.voice=bark('db_near');}
      if(!w.optional.near&&actual.d>3.3)d.prompted=false;
      src.mapOcc=blocked?.56:0;
      // Never let the optional source drown the primary route. Leakage keeps
      // the landmark local and makes the choice to investigate genuinely free.
      const pd=rel(portal.x,portal.z).d;
      if(blocked&&actual.d<25&&pd<11){
        if(!d.proxy||d.proxy.dead)d.proxy=cue(d.sound,portal.x,portal.z,{g:.31,ref:4,wet:.18,rate:d.rate??1,skipMap:true});
        else {d.proxy.x=portal.x;d.proxy.z=portal.z;d.proxy.g=.31;}
      }else if(d.proxy){d.proxy.stop(.15);d.proxy=null;}
    });
    async function visit(){
      d.found=true;landmark.found=true;landmark.title=d.goal.name;w.optional.found=true;w.optional.near=false;w.optionalNav=null;
      if(d.voice&&!d.voice.dead)d.voice.stop(.08);src.stop(.25);if(d.proxy)d.proxy.stop(.15);
      w.task='discovery';mode('none');clearInput();PB.zoomOn=false;me_('good',.26);await wait(.22);
      await d.go();
      const j=store.get('discoveries',[]);
      if(!j.some(x=>x.id===d.id))store.set('discoveries',[...j,{id:d.id,title:d.title,line:d.journal}]);
      w.evidence.push(d.title);w.discovered=d.id;
    }
    const side={d,visit,close:()=>{stop();src.stop(.16);if(d.proxy)d.proxy.stop(.16);w.optionalNav=null;}};SIDES.set(w,side);
    return side;
  }
  async function walkTo(w,map,goal,sound,hint,{speed=3.0,gain=.8,stopDist=1.3,opts={},enterSound='good',stepGain=.48,onJourney=()=>{},confirmExit=false,confirmUse=false,approachSpeed=false}={}){
    const confirm=confirmExit||confirmUse,prompt=confirmExit?'nb_exit':'nb_use';let contact=false;
    const arm=()=>{w.task='navigate';w.target=goal.name;w.goal={x:goal.x,z:goal.z};
      if(confirm&&setConfirmGoal){setConfirmGoal(goal,stopDist,prompt);
        // Teach the explicit investigate affordance once; subsequent stations
        // have a small physical contact cue and optional Repeat instead of
        // endlessly repeating the generic line.
        if(confirmUse&&w.usePromptCount>0)S.goal.confirmPrompted=true;
      }else S.goal={x:goal.x,z:goal.z};
      S.aid=hint;mode('walk');mixAt(w,map.zone(PB.me.x,PB.me.z));};
    const source=cue(sound,goal.x,goal.z,{g:gain,...opts});
    // The intake instruction describes a knock that quickens as you approach.
    // The physical cue (not a disembodied compass beep) changes its cadence
    // as the player closes on it. The doorway proxy retains a steady cadence.
    let rateAt=0;const rateStop=approachSpeed?tick((dt,t)=>{
      if(S.mode!=='walk'||t<rateAt)return;rateAt=t+.12;
      const d=rel(goal.x,goal.z).d,rate=.76+.62*clamp(1-d/18,0,1);
      source.speed?.(rate,.14);w.routeRate=rate;
    }):()=>{};
    const route=routeCue(map,goal,source,{name:sound,loop:true,wet:.32});
    const stop=navigateMap(map,{speed,stepGain,onZone:z=>{if(z){PB.setRoom(...z.room);w.zone=z.name;mixAt(w,z);onJourney(z);}}});
    const side=SIDES.get(w);
    const landmark={id:'route-'+goal.name,kind:'route',title:goal.name,x:goal.x,z:goal.z,found:false};
    S.surveyLandmarks?.push(landmark);
    const previousReplay=S.replayAction;
    const repeat=()=>bark(side&&!side.d.found&&w.optional?.near?'db_near':hint);
    arm();S.replayAction=repeat;
    try {
      for(;;){
        const event=await until(()=>{
          if(S.mode!=='walk')return false;
          const nearSide=side&&!side.d.found&&map.sight(PB.me,side.d.goal)&&rel(side.d.goal.x,side.d.goal.z).d<2.1;
          // Final doors are deliberate: the player can turn around and search
          // the entire connected area. Never consume the exit Interact before
          // the shared confirm helper sees it.
          if(nearSide&&take('I'))return 'discovery';
          if(confirm&&confirmArrival){
            const visible=map.sight(PB.me,goal),distance=rel(goal.x,goal.z).d;
            if(contact&&(!visible||distance>stopDist+.45))contact=false;
            if(confirmUse&&w.usePromptCount>0&&visible&&distance<stopDist&&!contact){
              contact=true;
              // The contact belongs to the actual station, even when the
              // player walks up backwards or approaches from a side aisle.
              fx('clunk',{x:goal.x,z:goal.z,mode:'poi',ref:2.1,g:.26,wet:.08});
            }
            if(confirmArrival(goal,stopDist,map,prompt))return 'arrived';
            if(take('I'))me_('no',.14);
            return false;
          }
          const press=take('I');if(press)me_('no',.14);
          if(rel(goal.x,goal.z).d<stopDist&&map.sight(PB.me,goal))return 'arrived';
        });
        if(event==='arrived')break;
        if(event==='discovery'){
          S.replayAction=null;source.fade?.(.12);await side.visit();source.fade?.(gain);
          arm();S.replayAction=repeat;
        }
      }
    }finally{rateStop();stop();route();source.stop(.25);S.replayAction=previousReplay;mode('none');PB.zoomOn=false;S.goal=null;}
    landmark.found=true;w.reached.push(goal.name);w.stage++;if(confirmUse)w.usePromptCount=(w.usePromptCount||0)+1;if(enterSound)me_(enterSound,.32);await wait(.14);
  }
  const at=(x,z,name)=>({x:x*SCALE,z:z*SCALE,name});
  async function chimePattern(pattern) {
    for (const count of pattern) {
      for (let j=0;j<count;j++){const b=play('bell0',{fix:true,x:0,z:-.8,g:.72,mode:'poi',wet:.03,invariant:true});await wait(.21);b.stop(.035);await wait(.10);}
      await wait(.7);
    }
  }
  const seals=[[1,1,2],[2,1,1],[1,2,1]];
  const sealKeys=['L','M','R'];
  async function classify(w,rounds) {
    const available=[0,1,2]; for(let i=available.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[available[i],available[j]]=[available[j],available[i]];}
    for(let i=0;i<rounds;i++){
      const index=available[i%3]; w.task='classify';w.round=i+1;w.seal=seals[index].join('-');w.expected=sealKeys[index];S.aid=line('r',14);
      while(true){
        mode('none'); await chimePattern(seals[index]); mode('epb-classify');
        let replay=false;S.replayAction=()=>{replay=true;};
        const p=await until(()=>take('LMRZ')||(replay&&{k:'Z'}));S.replayAction=null;mode('none');
        if(p.k==='Z'){w.replays=(w.replays||0)+1;continue;}
        if(p.k===sealKeys[index]){
          // Wax/stamp contact is close and dry; a small catch or the final
          // heavy drawer answers in the world. This replaces repeated
          // identical latch gestures without lengthening the puzzle.
          const final=i===rounds-1;
          fx('ns3_correction_stamp',{fix:true,x:-.24,z:-.47,g:.36,wet:.035,rate:1.08});await wait(.10);
          fx(final?'ns3_shutter_slide':'ep_shutter',{fix:true,x:final?.25:-.38,z:-.77,g:final?.65:.43,wet:final?.11:.07,rate:final?.82:1.22});
          await wait(i===0?.19:.38);break;
        }
        w.errors++;me_('no',.4);await speak('r',15);
      }
    }
  }
  async function archive(){
    const map=compactMap([
      [-7,7,-8,6],[-25,-5,-5,2],[-18,-13,0,10],[-22,-9,8,15],[-33,-22,-14,5],[-29,-24,-37,-12],[-29,-7,-42,-32],
      [-10,10,-39,-32],[6,11,-39,-9],[6,29,-14,-8],[26,37,-24,-3],[31,35,-33,-20],
      [13,35,-37,-29],[10,16,-37,-19],[0,14,-24,-18],[-5,2,-24,-6],[-3,3,-11,-6],
    ],[
      zone((x,z)=>z>8,'Duplicate desk',[.24,.12,1900,.009],.75,.15),
      zone((x,z)=>x<-22,'Dry registry', [.39,.18,2450,.011],.86,.23),
      zone((x,z)=>z<-30,'Ledger stacks',[.48,.25,1550,.014],.92,.28),
      zone((x,z)=>x>26,'Dispatch annex',[.77,.28,3150,.020],1.04,.68),
      zone((x,z)=>x>=-19&&x<=1&&z>=-25&&z<=-19,'Staff passage',[.23,.11,1800,.008],.8,.16),
      zone(()=>true,'Registry corridors',[.63,.24,2150,.014],1,.48)
    ],[[-19,-13,-35,-19],[-19,0,-24,-19]]);
    const w=makeWorld('Register of the Lost',map,[0,2,0],[.56,.22,2050,.015]);
    // These are campaign facts, not journal achievements. A replay must earn
    // the evidence again rather than falsely carrying a past attempt forward.
    store.set('epic.registerDuplicate',false);store.set('epic.registerRubbing',false);
    // Keep informative landmarks distinct: paper is the optional desk, ticking
    // the first clerk, chain the second, and bell the third. Ambient hum alone
    // should never impersonate the sound a player is looking for.
    const beds=[worldCue('lw_vault',-28,-20,{mode:'world',g:.13,ref:9,wet:.13})];
    ZONE_MIXES.set(w,name=>{
      // Oppressive little registry: paper-lined stacks absorb the machine
      // hum. The open staff passage is almost silent; the audit alarm, if
      // invoked, remains the sole dominant mechanical sound.
      const hum={'Duplicate desk':.040,'Dry registry':.095,'Ledger stacks':.055,'Dispatch annex':.13,'Staff passage':.025,'Registry corridors':.10};
      beds[0].fade(w.auditActive?.035:(hum[name]??.08),.22);
    });
    const side=discovery(w,map,{
      id:'register-copy',title:'An unopened appeal',journal:'nb_rx1',sound:'ep_archive_paper',heardAs:'Faint loose-paper rustle',
      goal:at(-14,12,'Duplicate desk'),gain:.52,rate:1.1,go:async()=>{
        fx('ep_archive_paper',{fix:true,x:.35,z:-.45,g:.66,wet:.05});await wait(.32);
        await record('nb_rx1',pos(-14,13,{wet:.08}),.66);await beat('nb_rx2',.36);
        fx('cloth',{fix:true,x:.2,z:-.22,g:.35,wet:.02});store.set('epic.registerDuplicate',true);w.duplicate=true;
      }
    });
    try {
      // The stamping precedes the thought. A close door and distant clerk
      // create a small, oppressive office rather than a cathedral of voices.
      fx('doorc',{fix:true,x:.1,z:1.1,g:.5,wet:.13});await wait(.38);
      fx('ep_shutter',{...pos(-4,-2,{g:.57,wet:.09,ref:3,rate:1.28})});await wait(.47);
      await beat('nb_r01',.44);await record('nb_r02',pos(-2,-2,{wet:.12,g:.97,ref:4}),.56);
      await beat('nb_r03',.03);
      await walkTo(w,map,at(-29,-9,'Retained registry'),'ep_clockwork','nb_r03',{gain:.96,stepGain:.36,enterSound:null,confirmUse:true,stopDist:1.85});
      // Hand on counter, clerk recorder physically ahead and below the voice.
      fx('ep_archive_paper',{fix:true,x:.22,z:-.38,g:.42,wet:.05});await wait(.24);
      await record('nb_r04',pos(-28,-10,{wet:.11,g:1.12}),.31);await chimePattern(seals[0]);
      await beat(line('r',9),.03);
      await walkTo(w,map,at(31,-11,'Custodial ledger'),'chain',line('r',9),{gain:.8,stepGain:.39,enterSound:null,confirmUse:true,stopDist:1.85});
      fx('chain',{fix:true,x:-.4,z:-.8,g:.3,wet:.1});await wait(.25);
      await record('nb_r05',pos(32,-12,{wet:.16,g:1.05}),.46);await chimePattern(seals[1]);
      // No spoken explanation of what the clerks have just revealed.
      await wait(.32);await beat(line('r',12),.03);
      await walkTo(w,map,at(-17,-37,'Pending dispatch'),'ep_bell_air',line('r',12),{gain:.95,stepGain:.34,enterSound:null,confirmUse:true,stopDist:1.85});
      await record('nb_r06',pos(-18,-37,{wet:.15,g:1.1}),.53);await chimePattern(seals[2]);await wait(.32);
      await beat('nb_r07',.76);await beat('nb_r08',.12);await beat(line('r',14),.03);
      // Matching the seals physically releases the two catches, rather than
      // earning an unrelated success jingle. Reveal the warning only after.
      const old=beds.map(v=>v.g);beds.forEach(v=>v.fade(.025,.14));
      if(w.duplicate){
        // An actual old administrative seal on the recovered appeal opens
        // one physical catch, not merely a diary point. A direct route still
        // learns both codes and obtains the core evidence.
        fx('ep_archive_paper',{fix:true,x:-.32,z:-.4,g:.56,wet:.03});await wait(.15);
        await beat('nb_dup_bypass',.06);fx('ep_shutter',{fix:true,x:-.38,z:-.77,g:.47,wet:.07,rate:1.18});
        w.duplicateCatch=true;await wait(.30);
      }
      await classify(w,w.duplicate?1:2);beds.forEach((v,i)=>v.fade(old[i],.38));
      await wait(.28);fx('ep_archive_paper',{fix:true,x:.18,z:-.45,g:.46,wet:.04});
      await record('nb_r09',pos(-17,-37,{y:1.7,wet:.28,g:1.03}),.58);
      await beat('nb_r10',.34);await beat(line('r',19),.06);
      w.task='evidence-choice'; S.aid=line('r',19);
      const preserved=(await choose(w.duplicate?'Copy the original names as well':'Take a rubbing of names',w.duplicate?'Keep only the copied appeal':'Leave records untouched'))==='L';
      store.set('epic.registerRubbing',preserved); w.evidence.push(preserved?'names copied':w.duplicate?'original untouched; appeal retained':'ledger left intact');
      if(preserved){
        fx('ep_archive_paper',{fix:true,x:.2,z:-.4,g:.74,wet:.04});await wait(.26);
        w.auditActive=true;const alarm=worldCue('ep_alarm_distant',-17,-37,{g:.72,ref:7,wet:.27,mode:'world'});
        await wait(.12);await beat('nb_r11',.02);
        await walkTo(w,map,at(11,-21,'Audit latch'),'ep_clockwork','nb_r11',{gain:1.12,speed:3.35,stepGain:.44,enterSound:null,confirmUse:true,stopDist:1.6});
        fx('ep_shutter',{fix:true,x:.3,z:-.5,g:.82,wet:.09});alarm.stop(.25);w.auditActive=false;await wait(.5);
        // The sudden absence of the audit bell is the release. No extra
        // cheer or repeated explanation of the decision.
      }else{
        await beat('nb_r12',.43);
        // The drawer is intact: the staff passage remains unlocked. There
        // is a real door into the central stair, not an alarm-free copy of
        // the audit-latch objective. The long public route is still possible.
        fx('ns3_shutter_slide',{...pos(-16,-34,{g:.53,ref:3,wet:.08,rate:1.16})});
        await wait(.22);map.openAnnex();w.quietPassageOpen=true;
        foundLandmark('register-staff-passage','Unalarmed staff passage',-16,-27);
      }
      await beat(line('r',25),.45);
      await walkTo(w,map,at(1,-20,'Lower stair'),'ep_hatch',line('r',26),{gain:.92,stepGain:.37,enterSound:null,confirmExit:true,stopDist:1.8});
      fx('door',{fix:true,x:0,z:-1.1,g:.57,wet:.15});w.task='complete';
    } finally {side.close();S.replayAction=null;S.surveyLandmarks=null;beds.forEach(s=>s.stop(.3));PB.map=null;PB.zoomOn=false;}
  }

  // User-requested tactical help is a genuine pause in the hydraulic action:
  // no invisible pressure/charge loss while instructions are audible.
  function puzzleHelp(w){
    let untilTime=-1;const previous=S.replayAction;
    const prompt=id=>{clearInput();const v=bark(id,{priority:'critical'});if(v?.dur){untilTime=PB.now()+v.dur+.09;w.repeating=true;}};
    S.replayAction=()=>prompt(S.aid);
    const frozen=()=>{if(untilTime<0)return false;if(PB.now()<untilTime)return true;untilTime=-1;w.repeating=false;clearInput();return false;};
    return {prompt,frozen,close:()=>{S.replayAction=previous;w.repeating=false;}};
  }
  // A continuously evolving hydraulic head, audible as whistle above the safe band
  // and low mechanical knocks below. Overpressure opens the bypass, not a death/reload.
  async function pressure(w){
    let value=w.bypass?.37:.27,stable=0,cooldown=0,nextKnock=0;
    w.task='pressure';S.aid='nb_w03';mode('epb-pressure');
    const high=cue('ns4_pressure_high',.58,-.82,{fix:true,g:0,wet:.08,priority:'critical',invariant:true});
    const help=puzzleHelp(w);const stop=tick((dt,t)=>{if(help.frozen()){high.g=0;return;}
      value=clamp(value + dt*((held.L?.12:0)-(held.R?.14:0)-(w.bypass?.005:.009)),0,1);
      const inBand=value>=.46 && value<=.64;
      stable=inBand?stable+dt:Math.max(0,stable-dt*.55);
      // A literal low mechanical knock and separate high hiss, both quiet
      // in the taught safe band. Neither competes with the correction voice.
      if(value<.46&&t>=nextKnock){
        fx('clunk',{fix:true,mode:'poi',x:-.58,z:-.82,g:clamp(.30+(.46-value)*1.9,.30,.72),wet:.055,rate:.70,priority:'critical',invariant:true});
        nextKnock=t+.67+value*.48;
      }
      high.g=clamp((value-.64)*4,0,.72);
      w.pressure=value;w.stable=stable;w.expected=value<.51?'L':value>.59?'R':'';
      cooldown=Math.max(0,cooldown-dt);
      if(value>.92&&cooldown===0){value=.7;stable=0;w.errors++;me_('ep_valve_clunk',.95);high.g=0;help.prompt(line('w',7));cooldown=3.5;}
      if(value<.06&&cooldown===0){value=.23;stable=0;w.errors++;me_('clunk',.8);high.g=0;help.prompt(line('w',8));cooldown=3.5;}
    });
    try{await until(()=>stable>=(w.bypass?3.9:5.2)/soft());}finally{stop();help.close();high.stop();mode('none');}
    fx('ep_valve_clunk',{fix:true,x:.27,z:-.54,g:.77,wet:.05});
  }
  async function balance(w,preserve) {
    let street=.72,lower=.28,charged=0,warning=2.5,engaged=false,midLatch=false;
    // Same continuous sample on two acoustically distinct pipes, rather
    // than an intermittent flood ambience which can masquerade as starvation.
    const streetCue=cue('ns5_water_steady',-2,-1.2,{fix:true,g:.68,ref:3,wet:.15,rate:1.08,priority:'critical',invariant:true});
    const lowerCue=cue('ns5_water_steady',2,-1.2,{fix:true,g:.2,ref:3,wet:.18,rate:.86,priority:'critical',invariant:true});
    w.task='balance';S.aid=preserve?'nb_w06':line('w',15);mode('epb-balance');
    const help=puzzleHelp(w);const stop=tick(dt=>{if(help.frozen()){streetCue.g=0;lowerCue.g=0;return;}
      const change=(held.L?1:0)-(held.R?1:0);
      street=clamp(street+dt*.10*change,0,1);
      // Sending ALL water below must actually seat the upper valve. Snap
      // the last tiny reserve shut only when turning toward the lower pipe;
      // the player can still reopen the street valve by choosing left.
      if(!preserve&&change<0&&street<.045)street=0;
      lower=1-street;
      const good=preserve?street>=.35&&street<=.57:street===0;
      charged=good?Math.min(1,charged+dt/(preserve?(w.bypass?8.2:10):6)):Math.max(0,charged-dt*.017);
      streetCue.g=street*.85; lowerCue.g=lower*.85;
      if(good&&!engaged){
        fx('ep_valve_clunk',{fix:true,mode:'poi',x:preserve?0:-1.8,z:-1.3,g:.42,wet:.12,rate:1.16});
        engaged=true;
      }else if(!good)engaged=false;
      // The distant sluice physically begins to yield halfway through the
      // charging period. A single quiet progress movement, not an extra line.
      if(charged>=.5&&!midLatch){midLatch=true;fx('ep_shutter',{fix:true,x:0,z:-3,y:-1,g:.30,ref:3,wet:.32,rate:.76});}
      w.street=street;w.lower=lower;w.charge=charged;
      w.expected=preserve?(street>.51?'R':street<.41?'L':''):(street>0?'R':'');
      warning=Math.max(0,warning-dt);
      if(warning===0&&!good){
        streetCue.g=0;lowerCue.g=0;help.prompt(line('w',!preserve?15:street>.57?17:18));warning=6.5;
      }
    });
    try{await until(()=>charged>=1);}finally{stop();help.close();streetCue.stop();lowerCue.stop();mode('none');}
    me_('ep_hatch',.85);
  }
  async function counterweight(w){
    // sustained tension shifts a heavy gate; chain rattle indicates the slipping
    // region. Letting go resets tension without discarding achieved ratchet teeth.
    let tension=0,notches=0,ready=true,slipWarned=false;
    const chain=cue('ns4_chain_tension',.4,-1,{fix:true,g:0,ref:3,wet:.34,priority:'critical',invariant:true});
    w.task='counterweight';w.notches=0;S.aid=line('w',23);mode('epb-latch');
    const help=puzzleHelp(w);const stop=tick(dt=>{if(help.frozen()){chain.g=0;return;}
      if(held.A){
        tension=clamp(tension+dt*.40,0,1);
        // Silence begins at the *actual catch*, not before it. The former
        // quiet-at-.56 cue told a careful listener to let go too early.
        if(ready&&tension>=.62){ready=false;notches++;fx('ep_valve_clunk',{fix:true,mode:'poi',x:.4,z:-1,g:.74,wet:.09});}
        chain.g=ready?.64:tension>=.84?.82:0;
        if(tension>=.96&&!slipWarned){slipWarned=true;w.errors++;chain.g=0;help.prompt(line('w',24));}
      }else{
        tension=Math.max(0,tension-dt*.7);chain.g=0;
        if(tension<.15&&!ready){
          ready=true;slipWarned=false;
          // Different small return detent means another pull is possible.
          fx('clunk',{fix:true,mode:'poi',x:.4,z:-1,g:.24,wet:.065,rate:1.24});
        }
      }
      w.tension=tension;w.notches=notches;w.chainReady=ready;w.expected=ready&&tension<.63?'A':'';
    });
    try{await until(()=>notches>=3);}finally{stop();help.close();chain.stop();mode('none');}
    me_('ep_hatch',.85);
  }
  async function works(){
    const map=compactMap([
      [-7,7,-8,6],[-24,-5,-5,1],[-15,-10,0,11],[-20,-6,9,17],[-31,-21,-19,4],[-27,-23,-42,-16],
      [-27,5,-45,-37],[1,8,-43,-20],[-3,14,-24,-16],[10,16,-24,-3],
      [12,40,-8,-2],[35,44,-21,2],[39,43,-43,-19],[23,44,-46,-39],
      [20,27,-44,-19],[0,24,-21,-16],[-3,3,-23,-7]
    ],[
      zone((x,z)=>x<-20&&z>4,'Service grate',[.51,.18,3600,.011],1.16,.24),
      zone((x,z)=>z>9,'Maintenance bypass',[.32,.18,1850,.009],.94,.35),
      zone((x,z)=>x>34,'Drain cistern',[3.3,.72,2850,.063],.94,.78),
      zone((x,z)=>z<-36,'Submerged intake',[3.7,.78,2000,.061],.87,.73),
      zone((x,z)=>x<-21,'Pump galleries',[2.95,.72,2300,.053],1.02,.54),
      zone(()=>true,'Iron catwalk',[1.8,.55,4700,.031],1.10,.43)
    ],[[-26,-18,5,14],[-29,-22,1,13]]);
    const w=makeWorld('The Drowned Works',map,[0,2,0],[1.3,.5,3100,.03]);
    store.set('epic.worksBypass',false);store.set('epic.waterAllocation',null);
    const pump=worldCue('ep_waterpump',-27,-14,{y:-4,mode:'world',g:.48,ref:11,wet:.65});
    fx('ns_pump_cavitation',pos(-27,-14,{y:-4,mode:'world',g:.43,ref:12,wet:.6}));
    const factory=worldCue('ep_factory',22,-34,{y:5,mode:'world',g:.33,ref:17,wet:.75,rate:.86});
    const flood=worldCue('ep_flood_amb',40,-41,{y:-6,mode:'world',g:.43,ref:12,wet:.72});
    let streetLife,streetFlow,lowerFlow,servicePump;
    ZONE_MIXES.set(w,name=>{
      // These are the same three existing fixed emitters, not extra layers.
      // Near the pump hear the low rotating mass; over the bridge hear the
      // overhead machinery; at the cistern the falling water is the scale.
      // Once drained, no zone change is allowed to resurrect the old roar.
      let gains;
      if(w.drainExposed)gains=[.020,.025,.025];
      else if(name==='Service grate')gains=[.17,.045,.030];
      else if(name==='Maintenance bypass')gains=[.125,.04,.022];
      else if(name==='Pump galleries')gains=[w.pressureSet?.26:.43,.075,.055];
      else if(name==='Submerged intake')gains=[.16,.25,.19];
      else if(name==='Drain cistern')gains=[.08,.14,w.waterSet==='lower'?.46:.32];
      else gains=[.19,.26,.12];
      [pump,factory,flood].forEach((src,i)=>src.fade(gains[i],.28));
    });
    const copied=store.get('epic.registerRubbing',false);
    const side=discovery(w,map,{
      id:'works-bypass',title:'The maintenance bypass',journal:'nb_wx1',sound:'ep_valve_clunk',heardAs:copied?'Mechanical clack at the register pipe mark':'Small mechanical clack',
      goal:at(-13,13,'Maintenance bypass'),gain:.5,rate:.72,go:async()=>{
        await record('nb_wx1',pos(-13,14,{wet:.13}),.34);await beat('nb_wx2',.03);
        fx('ep_valve_clunk',{fix:true,x:.3,z:-.48,g:.82,wet:.06});await wait(.30);
        // Open a genuine side grate into the intake gallery. The little
        // pump is separate from the enormous main intake; material changes
        // from concrete to a close metallic grate en route. No teleport.
        fx('ep_shutter',{...pos(-20,12,{g:.73,ref:4,wet:.15,rate:.84})});
        map.openAnnex();w.bypass=true;w.serviceGrateOpen=true;store.set('epic.worksBypass',true);
        foundLandmark('works-service-grate','Open service grate',-25,11);
        servicePump=worldCue('ep_waterpump',-25,11,{y:-.6,mode:'world',g:.40,ref:4,wet:.12,rate:1.24});
        if(!w.reached.includes('Intake pump'))await beat('n3b_w_open',.17);
        else await wait(.17); // late explorers already know the intake; don't redirect them
      }
    });
    try{
      // Hear the machinery's enormous volume before anyone names it. Close
      // physical hatch beside the head contrasts with the deep distant body.
      fx('ep_hatch',{fix:true,x:.2,z:1.3,g:.46,wet:.22});await wait(.55);
      factory.fade(.47,.7);await wait(.67);
      await beat(store.get('epic.registerRubbing',false)?'nb_w01':'nb_w02',.47);
      await beat(line('w',4),.03);
      await walkTo(w,map,at(-26,-14,'Intake pump'),'ep_valve_clunk',line('w',4),{gain:.92,speed:2.8,approachSpeed:true,stepGain:.58,enterSound:null,confirmUse:true,stopDist:1.85});
      if(servicePump){servicePump.stop(.24);servicePump=null;}
      fx('ep_platform_creak',{fix:true,x:-.7,z:-.55,y:-1.2,g:.42,wet:.16});await wait(.32);
      await beat('nb_w03',.05);pump.fade(.10,.23);factory.fade(.05,.28);flood.fade(.08,.25);
      await pressure(w);w.pressureSet=true;
      // Tiny valve opens, then a large distant structure answers.
      await wait(.30);fx('ep_hatch',{...pos(-25,-37,{y:-4,g:.82,ref:12,wet:.65})});
      pump.fade(.39,.7);factory.fade(.29,.75);flood.fade(.36,.8);await wait(.38);
      await beat(line('w',11),.03);
      await walkTo(w,map,at(6,-22,'Distribution bridge'),'ep_valve_clunk',line('w',11),{gain:1.1,speed:2.8,stepGain:.56,enterSound:null,confirmUse:true,stopDist:1.85});
      streetLife=worldCue('lw_market',2,-19,{mode:'world',y:5,g:.28,ref:6,wet:.44,occ:.28});
      streetFlow=worldCue('ns5_water_steady',2,-21,{mode:'world',y:3,g:.31,ref:4,rate:1.05,wet:.24,invariant:true});
      lowerFlow=worldCue('ns5_water_steady',10,-23,{mode:'world',y:-4,g:.12,ref:4,rate:.81,wet:.42,invariant:true});
      await wait(.4);await record('nb_w04',pos(7,-22,{y:2,wet:.24,ref:4}),.62);
      await beat('nb_w05',.44);w.task='water-choice';S.aid='nb_w05';
      const preserve=(await choose('Keep both branches supplied','Send all water below'))==='L';
      store.set('epic.waterAllocation',preserve?'shared':'lower');w.evidence.push(preserve?'street supply preserved':'street supply diverted');
      await beat('nb_w06',preserve?.05:.09);
      // Establish left/right first, then the chosen exception. Never end
      // the instructions by telling a diverted-water player to balance.
      if(!preserve)await beat(line('w',15),.05);
      flood.fade(.06,.22);pump.fade(.09,.22);factory.fade(.05,.22);streetLife.fade(.035,.22);streetFlow.fade(.018,.22);lowerFlow.fade(.018,.22);
      await balance(w,preserve);w.waterSet=preserve?'shared':'lower';
      // The upper pipe is a physical acoustic path to lives above, not
      // merely a volume meter. Closing it seals the water source and makes
      // *the same* far-off people sound occluded, without implying they died.
      streetFlow.fade(preserve?.38:0,.5);lowerFlow.fade(preserve?.34:.58,.45);
      streetLife.occ=preserve?.28:.76;streetLife.fade(preserve?.22:.095,.55);
      flood.fade(.38,.6);factory.fade(.24,.7);pump.fade(.26,.66);await wait(.56);
      await beat(preserve?'nb_w07':'nb_w08',.66);await beat(line('w',21),.03);
      await walkTo(w,map,at(40,-41,'Drain catwalk'),'ep_water_rise',line('w',21),{gain:.98,speed:2.8,stepGain:.62,enterSound:null,confirmUse:true,stopDist:1.85});
      fx('ep_platform_creak',{fix:true,x:.2,z:-.34,y:-1.1,g:.53,wet:.15});await wait(.33);
      await beat(line('w',23),.04);
      flood.fade(.08,.24);factory.fade(.05,.2);pump.fade(.06,.2);
      streetLife?.fade(.025,.2);streetFlow?.fade(0,.18);lowerFlow?.fade(.025,.2);
      await counterweight(w);w.drainExposed=true;
      // The mechanics expose the sound hidden under the water. A small bell
      // becomes possible to hear only after the player works the drain.
      fx('ep_water_rise',{fix:true,x:1.5,z:-2.6,y:-2.7,g:.79,ref:6,wet:.70});
      flood.fade(.025,.9);pump.fade(.02,.8);factory.fade(.025,.8);if(lowerFlow)lowerFlow.fade(.04,.8);
      PB.setRoom(3.6,.73,2500,.063);await wait(.8);
      fx('ep_bell_air',{fix:true,x:-1.3,z:-4.1,y:-3.8,g:.47,ref:5,wet:.77,rate:.93});await wait(1.1);
      await record('nb_w09',pos(41,-40,{y:1.5,wet:.41,g:1.05,ref:3}),.65);await beat('nb_w10',.72);
      await beat(line('w',28),.03);
      await walkTo(w,map,at(23,-20,'Lower walkway'),'ep_hatch',line('w',28),{gain:.8,speed:2.8,stepGain:.43,enterSound:null,confirmExit:true,stopDist:1.8});
      fx('door',{fix:true,x:0,z:-1.2,g:.51,wet:.13});w.task='complete';
    }finally{side.close();S.replayAction=null;S.surveyLandmarks=null;[pump,factory,flood,streetLife,streetFlow,lowerFlow,servicePump].filter(Boolean).forEach(s=>s.stop(.3));PB.map=null;PB.zoomOn=false;}
  }

  async function echoPuzzle(w) {
    // The same bell recording twice, with acoustic wall occlusion and distinctly
    // different reflection tails (not two unrelated sounds).
    for(let i=0;i<2;i++){
      const clear=i%2===0?(Math.random()<.5?'L':'R'):(w.expected==='L'?'R':'L');
      w.task='echo';w.round=i+1;w.expected=clear;S.aid='nb_c05';
      while(true){
        mode('none');
        for(const side of ['L','R']){
          const open=side===clear;
          const b=play('ep_bell_air',{fix:true,x:side==='L'?-2:2,z:-2,mode:'poi',ref:3,g:open?.9:.62,occ:open?0:.85,wet:open?.75:.09,invariant:true});
          await wait(1.53);b.stop(.09);await wait(.62);
        }
        mode('epb-echo');let replay=false;S.replayAction=()=>{replay=true;};let p=await until(()=>take('LRZ')||(replay&&{k:'Z'}));S.replayAction=null;mode('none');
        if(p.k==='Z'){w.replays=(w.replays||0)+1;continue;}
        if(p.k===clear){fx('ep_bell_air',{fix:true,x:clear==='L'?-1.7:1.7,z:-1.8,g:.36,wet:.31,rate:.95});await wait(.55);break;}
        w.errors++;await speak('c',9);
      }
    }
  }
  async function bearing(w){
    // The target exists in room coordinates, moves to a new recessed alcove
    // after being found, and is muted/muffled outside the open acoustic path.
    // Player has to rotate the listener, not select an abstract number.
    const headings=[-1.05,2.95];
    let wrong=0;
    for(let i=0;i<headings.length;i++){
      const h=headings[i],m=PB.me,target={x:m.x+Math.sin(h)*5,z:m.z-Math.cos(h)*5};
      // This is a close fixed test array within the lesson booth, above screens.
      let voice,againAt=0,hintUntil=-1;
      const markLimit=.33*soft()*(w.lessonClue?1.20:1);
      const shade=a=>.68*clamp((Math.abs(a)-markLimit)/1.35,0,1);
      const emit=t=>{voice=play('v_nb_c04',{x:target.x,z:target.z,mode:'poi',g:2.1,ref:4,wet:.42,occ:shade(rel(target.x,target.z).a),skipMap:true,invariant:true});againAt=t+(voice.dur||2)+.55;};
      const explain=id=>{
        voice?.stop(.08);clearInput();PB.zoomOn=false;
        const info=bark(id,{priority:'critical'});hintUntil=PB.now()+(info?.dur||0)+.20;againAt=hintUntil+.2;w.repeating=true;
      };
      emit(PB.now?PB.now():0);
      w.task='bearing';w.round=i+1; w.target=target;S.aid=line('c',17);
      w.angle=rel(target.x,target.z).a;w.expected=Math.abs(w.angle)<.20?'A':w.angle<0?'L':'R';mode('epb-bearing');
      S.replayAction=()=>explain(line('c',17));
      const stop=tick((dt,t)=>{
        if(hintUntil>=0){if(t<hintUntil)return;hintUntil=-1;w.repeating=false;clearInput();}
        if(t>=againAt)emit(t);
        PB.me.h+=((held.R?1:0)-(held.L?1:0))*dt*(held.Z?.8:1.32);
        PB.zoomOn=!!held.Z;
        const a=rel(target.x,target.z).a;w.angle=a;if(voice&&!voice.dead)voice.occ=shade(a);
        w.expected=Math.abs(a)<.20?'A':a<0?'L':'R';
      });
      try{
        for(;;){const p=await until(()=>{const press=take('A');return hintUntil<0&&press;});if(Math.abs(rel(target.x,target.z).a)<markLimit)break;
          w.errors++;wrong++;me_('no',.3);explain(line('c',18));}
      }finally{S.replayAction=null;stop();voice?.stop(.15);w.repeating=false;PB.zoomOn=false;mode('none');}
      me_('good',.19);fx('chime1',{x:target.x,z:target.z,g:.27,ref:4,mode:'poi',wet:.22,skipMap:true});await wait(.68);
    }
  }
  async function chapel(){
    const map=compactMap([
      [-8,8,-10,7],[-25,-6,-5,2],[-33,-22,-13,4],[-30,-26,-35,-10],
      [-31,-6,-39,-31],[-11,-5,-39,-19],[-8,7,-24,-18],[3,9,-24,-2],
      [6,27,-9,-3],[17,22,-4,10],[10,30,8,20],[24,35,-17,4],[29,33,-37,-15],[9,34,-42,-34],
      [8,14,-42,-21],[10,23,-24,-17],[19,25,-25,-12]
    ],[
      zone((x,z)=>z>=-24&&z<=-18&&x>=-27&&x<=-12,'Low stone passage',[.26,.15,1750,.008],.74,.17),
      zone((x,z)=>z>8,'Abandoned practice room',[.31,.15,2800,.010],.84,.24),
      zone((x,z)=>x>=28&&z>=-39&&z<=-30,'Carved screen alcove',[.53,.28,3000,.014],.84,.42),
      zone((x,z)=>z<-30,'Long stone aisles',[3.5,.67,2800,.056],.92,.79),
      zone((x,z)=>x<-22,'Lesson chamber',[.92,.34,3300,.024],.88,.65),
      zone((x,z)=>x>=-12&&x<=-4&&z>=-25&&z<=-19,'Recessed bench',[.44,.21,2750,.012],.82,.27),
      zone((x,z)=>x>23,'Carved screen alcove',[.53,.28,3000,.014],.84,.42),
      zone(()=>true,'Silent vestry',[1.02,.33,2900,.023],.96,.54)
    ],[[-27,-6,-23,-18],[-2,18,-24,-18],[19,32,-25,-20],[25,30,3,11]]);
    const w=makeWorld('The Listening Chapel',map,[0,2,0],[.95,.29,3100,.021]);
    store.set('epic.chapelLessonClue',false);store.set('epic.chapelPrivate',null);
    const chapelAir=worldCue('lw_church',-28,-34,{mode:'world',g:.22,ref:11,wet:.64});
    const bell=worldCue('ep_bell_air',31,-37,{mode:'world',g:.19,ref:9,wet:.55});
    const diverted=store.get('epic.waterAllocation','shared')==='lower';
    w.divertedWater=diverted;
    const waterBehind=worldCue('ep_flood_amb',0,5,{y:-3,mode:'world',g:diverted?.21:.065,ref:5,wet:.28,rate:.8});
    let thresholdWater;
    const quietChapel=()=>{
      chapelAir.fade(.012,.2);bell.fade(0,.18);waterBehind.fade(.001,.18);thresholdWater?.fade(0,.18);
    };
    ZONE_MIXES.set(w,name=>{
      // Alternating open stone decay and a close, fabric/wood-lined silence.
      // The diverted water remains an honest local trace near the threshold,
      // not a constant wet noise across the entire sanctuary.
      const mix={
        'Abandoned practice room':[.018,.008,.004,.24],
        'Low stone passage':[.015,.028,.002,0],
        'Lesson chamber':[.045,.025,.002,.004],
        'Long stone aisles':[.090,.065,.001,.008],
        'Recessed bench':[.018,.012,.002,.004],
        'Carved screen alcove':[.025,.025,.002,.028],
        'Silent vestry':[.030,.028,diverted?.028:.006,.035]
      }[name]||[.02,.02,.002,.01];
      chapelAir.fade(mix[0],.22);bell.fade(w.exitGuideActive?0:mix[1],.22);
      waterBehind.fade(mix[2],.25);thresholdWater?.fade(mix[3],.25);
    });
    const side=discovery(w,map,{
      id:'chapel-practice',title:'A door from the outside',journal:'nb_cx1',sound:'ep_clockwork',heardAs:'Faint clockwork tick',
      goal:at(18,15,'Practice room'),gain:.43,rate:.7,go:async()=>{
        await record('nb_cx1',pos(18,16,{wet:.10}),.78);await beat('nb_cx2',.65);
        // The lesson's locked-door rule is physical: two little taps, then
        // a latch from the outer side, rather than exposition from Finn.
        fx('bump',{fix:true,x:.2,z:-.65,g:.27,wet:.08,rate:1.18});await wait(.29);
        fx('bump',{fix:true,x:.2,z:-.65,g:.27,wet:.08,rate:1.18});await wait(.42);
        fx('clunk',{fix:true,x:-.2,z:1.2,g:.38,wet:.14});await wait(.3);
        w.lessonClue=true;store.set('epic.chapelLessonClue',true);
        // The lesson described a release from OUTSIDE: operating it opens
        // a low side arcade linking the lesson room, bench and carved screen.
        // However, the earlier water allocation is now a material fact.
        // The shared supply keeps the threshold dry; diverting the full
        // flow below covers the side route but never strands the player.
        fx('ns3_screen_latch',{fix:true,x:-.24,z:-.9,g:.32,wet:.10,rate:.66});
        await wait(.39);
        if(!diverted){
          map.openAnnex();w.lowAisleOpen=true;
          foundLandmark('chapel-low-aisle','Dry low side aisle',-18,-20);
          foundLandmark('chapel-threshold','Dry screen-side threshold',27,6);
          await beat('n3b_c_open',.22);
        }else{
          w.lowAisleFlooded=true;
          thresholdWater=worldCue('ep_flood_amb',27,9,{mode:'world',y:-2,g:.29,ref:4,wet:.18,rate:.8});
          await beat('n3b_c_flooded',.24);
        }
      }
    });
    try{
      // Sound crosses from the industrial space through a physical door:
      // if the street supply was diverted, the lower pipe remains louder.
      chapelAir.fade(.045,.5);bell.fade(.065,.6);
      fx('doorc',{fix:true,x:0,z:1.2,g:.35,wet:.10});waterBehind.fade(diverted?.025:.005,1.05);
      await wait(.92);await beat('nb_c01',.7);await beat(line('c',4),.03);
      await walkTo(w,map,at(-29,-7,'First opening'),'lw_drip',line('c',4),{gain:1.02,speed:2.72,stepGain:.34,enterSound:null,confirmUse:true,stopDist:1.85});
      await wait(.42);await record('nb_c02',pos(-29,-5,{wet:.23,g:1.1,ref:3}),.74);
      // The previous lock's user-provided three-chime sequence is heard as
      // a mechanical lesson recording. Identical supplied cue order, not
      // an added musical score; make recognition happen before dialogue.
      let prior=null;for (const i of [0,1,2,1,0]) {
        prior?.stop(.08);const x=[-1.3,0,1.3][i],z=[-.55,-1.45,-.55][i];
        prior=play('chime'+i,{fix:true,x,z,g:.44,ref:3,mode:'poi',wet:.18,invariant:true});await wait(.52);
      }
      prior?.stop(.12);
      w.recognizedTune=true;await wait(.58);await beat('nb_c03',.52);await beat('nb_c05',.05);
      quietChapel();await echoPuzzle(w);
      chapelAir.fade(.048,.45);bell.fade(.065,.45);await beat(line('c',11),.03);
      await walkTo(w,map,at(-8,-24,'Ringing steps'),'chain',line('c',11),{gain:.86,speed:2.72,stepGain:.36,enterSound:null,confirmUse:true,stopDist:1.85});
      // A pause on the bench is a human memory, not another instructional block.
      fx('ep_platform_creak',{fix:true,x:.55,z:-.5,g:.22,wet:.07,rate:.84});await wait(.34);
      await beat(line('c',12),.70);await beat(line('c',14),.98);await api.strides(4,{surface:'wood',wet:.34});await wait(.3);
      await record(line('c',16),pos(-8,-25,{wet:.16,ref:4}),.32);await beat(line('c',17),.06);
      quietChapel();await bearing(w);
      await beat(line('c',19),.4);w.task='archive-choice';S.aid=line('c',19);
      const listen=(await choose('Listen to private cylinder','Leave private record alone'))==='L';
      store.set('epic.chapelPrivate',listen);w.evidence.push(listen?'private lesson heard':'private lesson left unheard');
      if(listen){
        fx('ep_clockwork',{fix:true,x:.3,z:-.62,g:.24,wet:.04,rate:1.12});await wait(.3);
        await beat(line('c',22),.78,{fix:true,x:.3,z:-.8,wet:.09});
        await beat('nb_c06',.95);
      }else await beat(line('c',21),.57);
      // The cylinder is covered whether heard or respected. One small
      // physical movement instead of a generic completion chime. The scene
      // remains hushed until the player takes the onward path.
      fx('ns3_screen_latch',{fix:true,x:.28,z:-.54,g:.19,wet:.035,rate:1.16});
      w.exitGuideActive=true;quietChapel();await beat(line('c',25),.04);
      await walkTo(w,map,at(31,-36,'Carved screen opening'),'ep_bell_air',line('c',25),{gain:1.1,speed:2.8,stepGain:.37,enterSound:null,confirmExit:true,stopDist:1.8});
      await beat('nb_c07',.53);await beat(line('c',27),.8);
      fx('ep_hatch',{fix:true,x:.1,z:-1.1,g:.47,wet:.12});w.task='complete';
    }finally{side.close();S.replayAction=null;S.surveyLandmarks=null;chapelAir.stop();bell.stop();waterBehind.stop();if(thresholdWater)thresholdWater.stop(.25);PB.map=null;PB.zoomOn=false;}
  }
  return {chapters:[
    {id:'epb-register',after:4,name:'Register of the Lost',need:()=>need('r','ns3_correction_stamp','ns3_shutter_slide','lw_vault','ep_clockwork','ep_archive_paper','ep_bell_air','bell0','ep_alarm_distant','ep_shutter','ep_hatch','cloth'),go:archive},
    {id:'epb-works',after:5,name:'The Drowned Works',need:()=>need('w','ep_shutter','ns_pump_cavitation','ns4_pressure_high','ns4_chain_tension','ns5_water_steady','ep_waterpump','ep_valve_clunk','ep_flood_amb','ep_water_rise','ep_hatch','whistle','ep_factory','ep_platform_creak','ep_bell_air','lw_market'),go:works},
    {id:'epb-chapel',after:6,name:'The Listening Chapel',need:()=>need('c','ep_shutter','ns3_screen_latch','lw_church','lw_drip','ep_bell_air','ep_clockwork','ep_hatch','ep_flood_amb','ep_platform_creak','chime0','chime1','chime2'),go:chapel}
  ]};
});
