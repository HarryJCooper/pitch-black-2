/* What Streamer mode shows in Pitch Black 2: the sound itself, as light.
   Nothing is drawn. Every sound that is playing puts light where it is heard, as strong as it is loud at
   that instant: rumbles are deep red, voices amber, hisses pale. light.js then treats the light as the room
   treats the sound. It spreads, stops at walls, comes round corners, and hangs for as long as the echo does.
   In silence there is nothing to see. Nothing here changes the game. */
'use strict';
{
const S=PB.state,me=PB.me,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let g=ST.g,w,h,t=0;
// The colour of the air in each place, and a tint for the light.
const PLACES={
  'The lesson':['#17100a',[1,.72,.4]],'After the fall':['#1a0a07',[1,.42,.2]],'District Five':['#1a0a08',[1,.46,.24]],'Across the water':['#070d1c',[.45,.66,1]],"Slater's arcade":['#170916',[1,.4,.55]],
  'The Lantern House':['#171008',[1,.7,.36]],'The crypt':['#061213',[.36,.8,.74]],'The tune lock':['#0f0b1c',[.68,.58,1]],'The vault':['#14100a',[.96,.76,.44]],"Lara's lesson":['#190d06',[1,.55,.24]],'The captain':['#1a0607',[1,.26,.16]],'Little brother':['#180a0c',[1,.5,.38]],
  'The Floodline':['#07101a',[.4,.66,.95]],'The last train':['#090e1c',[.58,.7,1]],'The listening post':['#08130f',[.5,.88,.66]],'Register of the Lost':['#15110a',[.94,.8,.56]],'The Drowned Works':['#06121a',[.34,.72,.9]],'The Listening Chapel':['#100b1d',[.7,.6,1]],
  'Pressure Tunnels':['#170e07',[1,.6,.3]],'Broken Signal Tower':['#090d1b',[.58,.68,1]],'The tank':['#061214',[.42,.78,.82]],'The Examination Ward':['#0a130f',[.66,.92,.78]]
};
const air=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);
// Scenes with walls that the game does not keep as a map: half the width of the passage.
const LANES={nave:8,feet:4.5,'epA-arch':4.2,'epc-hunt':4.2,'epc-rail':2.6,'epc-passage':2.3,'epc-cross':6,'epc-span':1.1};
let lane=null,laneKey='',built=null,rooms=null;
function room(){
  if(PB.map?.rects)return PB.map.rects;
  // The acoustic world knows its own rooms, wherever the player walks about in them.
  const space=PB.acoustics?.active&&!PB.acoustics.place.ear&&PB.acoustics.world.space;
  if(space){if(space!==built){built=space;rooms=space.rooms.map(r=>[r.x[0]-.1,r.x[1]+.1,r.z[0]-.1,r.z[1]+.1]);}return rooms;}
  const half=S.world?.phase==='chase'?2.6:LANES[S.mode];if(!half)return null;
  const z=Math.round(me.z/8)*8,key=half+','+z;if(key!==laneKey){laneKey=key;lane=[[-half,half,z-34,z+18]];}return lane;
}
// Sounds that travel with the player sit very close. They are moved outwards so that left is seen as left.
function place(s){
  // In the acoustic world a sound arrives from the doorway or the wall it came through, so that is where the light is.
  if(s.heard&&PB.acoustics?.active)return [me.x+s.heard.r*Math.cos(me.h)+s.heard.f*Math.sin(me.h),me.z+s.heard.r*Math.sin(me.h)-s.heard.f*Math.cos(me.h)];
  if(!s.fix)return [s.x||0,s.z||0];
  let r=s.x||0,f=-(s.z||0);const d=Math.hypot(r,f);
  if(d<.06)return [me.x,me.z];
  const k=d<3?(1.1+d*.85)/d:1.2;r*=k;f*=k;
  return [me.x+r*Math.cos(me.h)+f*Math.sin(me.h),me.z+r*Math.sin(me.h)-f*Math.cos(me.h)];
}
let haze=0,title=null,scene=-9,turn=0,px=0,pz=0;
ST.resize=()=>{w=ST.w;h=ST.h;};
ST.playing=()=>S.scene>=0&&!$('game').classList.contains('paused');
ST.changed=()=>{if(!S.caps)$('cap').replaceChildren();};
const $=id=>document.getElementById(id);
ST.draw=dt=>{
  t=ST.t;const now=PB.now(),name=PB.scenes[S.scene]?.name||'';
  if(S.scene!==scene){scene=S.scene;LIGHT.clear();title={t:0,name};turn=me.h;}
  const [dark,tint]=PLACES[name]||PLACES['The lesson'];
  // The view follows a little behind the player, so turning feels like moving through something.
  let d=(me.h-turn)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;turn+=d*Math.min(1,dt*7);
  if(Math.hypot(me.x-px,me.z-pz)>3){px=me.x;pz=me.z;}px+=(me.x-px)*Math.min(1,dt*8);pz+=(me.z-pz)*Math.min(1,dt*8);
  LIGHT.walls(room());
  let bed=0;
  for(const s of PB.srcs){
    if(s.dead||s.stopping&&!s.dur||s.routeFrom)continue;
    const {level,tone,kick}=LIGHT.hear(s,now);if(level<.0004)continue;
    const heard=PB.acoustics?.active?s.heard:null,loud=level*(s.g??1)*(s.trim??1)*(s.placeGain??1)*(heard?heard.g:1);
    // Something hidden brightens the air a little and nothing more: that it rings can be seen, but not where.
    if(s.hidden){bed+=level*.12;continue;}
    if(s.mode==='bed'||s.mode==='music'){bed+=loud;continue;}
    const muffled=PB.acoustics?.active?heard?clamp(Math.log2(20000/(1+heard.len*.05)/heard.cut)/6,0,.8):0:Math.max(s.occ||0,s.fix||s.skipMap&&!s.occ?0:s.wallOcc||0),voice=!!s.voiceRole;
    const [x,z]=place(s),far=Math.hypot(x-me.x,z-me.z);if(far>60)continue;
    // Muffled light is dimmer, redder and wider. What is far away over water is brought to the edge of sight.
    let X=x,Z=z;if(far>19){X=me.x+(x-me.x)/far*19;Z=me.z+(z-me.z)/far*19;}
    const strength=Math.pow(loud,.8)*(1-.72*muffled)*(s.mode==='self'?.45:s.ownFoot?.8:1)*(voice?1.5:1.15);
    LIGHT.emit(X,Z,(voice?.75:.5)+(1-tone)*.8+muffled*1.1,LIGHT.hue(tone*(1-.45*muffled)+(voice?.06:0),tint,voice?.3:.5),strength*26,Math.min(.5,kick*(s.g??1)*(s.trim??1)*(1-.8*muffled)*2.2));
  }
  haze+=(Math.min(1,bed*5)-haze)*Math.min(1,dt*3);
  const dead=PB.acoustics?.active?PB.acoustics.world.here?.dead:PB.hangs<.15,hangs=clamp(PB.hangs||.6,.2,6),wide=!!PB.map||!!LANES[S.mode];
  // Light dies away towards the colour of the place, as embers do.
  const last=tint.map(v=>.45+v*.75);
  LIGHT.draw(g,w,h,dt,{sharp:ST.sharp,plain:ST.plain,seed:S.scene*3+1,loose:wide?1:.55,even:/^(arena|spar)$/.test(S.mode)?.12:0,x:px,z:pz,turn,last,glow:tint,back:wide?9.5:7.5,up:wide?6.6:4.8,tilt:wide?.5:.42,lens:h>w?.8:1.05,horizon:.05,fade:dead?.14:clamp(.3+hangs*.32,.35,1.7),air:air(dark).map(v=>v*((dead?.3:.55)+haze*3)),gain:1,tall:clamp(1.8+hangs*.6,2,4)});
  if(title&&title.t<5.5){title.t+=dt;const a=Math.min(1,title.t/1.6)*clamp((5.5-title.t)/2,0,1);g.globalAlpha=a*.8;g.fillStyle='#efe2d3';g.textAlign='center';g.textBaseline='middle';g.font=`400 ${clamp(h*.034,17,30)}px "Atkinson Hyperlegible",sans-serif`;g.letterSpacing='.14em';g.fillText(title.name,w/2,h*.44);g.letterSpacing='0px';g.globalAlpha=1;}
  ST.note(note());
};

// ------------------------------------------------------------------ one quiet line for somebody who has just arrived
const NOTE={
  walk:'Walking by ear. Every sound is a light. Walls are where the light stops.',choice:'A choice.',listen:'A quiet moment. The player can lean in and listen.',
  pong:'Slater’s pinball table. Hear which side the ball is coming down, and hit it back when it pings.',nave:'Only move while the bell is ringing. It hides your footsteps from the wardens.',
  'crypt-sluice':'Pull left, then right, to open the drain.',bells:'The lock plays a tune. Play it back.',dial:'Turn the dial until the ticking is straight ahead, then press.','vault-ring':'Turn the ring until the ticking is straight ahead, then press.',
  spar:'Footwork only. Follow the sound of the steps.',arena:'Rushing air: guard. Electricity or chains: get out of the way. Rattling armour: strike.',
  'epA-docket':'A freight docket, left behind.','epA-valve':'Hold a valve to close it. The higher the hiss, the more pressure is left.','epA-rail':'A clear track clicks low. A train rings high. Change track or wait, then cross.','epA-footway':'One track to cross. Wait for the low click.',
  'epA-tune':'Turn the dial to the wardens’ channel, then listen until the static clears.','epA-bells':'Play back the call the wardens use.','epA-arch':'A guard walks in a loop. Move while his boots are far away.',
  'epb-classify':'Each file has a seal made of two bells. Which drawer does it belong in?','epb-compare':'Three people. Whose record is this?','epb-pressure':'Low knocking means too little pressure. Whistling means too much.','epb-balance':'Share the water between the street and the works below.',
  'epb-latch':'Pull the chain until it catches, let it back, and pull again.','epb-knock':'Knock on the door. The pause between knocks is remembered.','epb-echo':'One screen is open and rings out. The other is blocked and sounds flat.','epb-bearing':'Turn to face the voice behind the screen.',
  'epc-hunt':'A guard is hunting by ear. Crouch, use the steam, or throw a bolt to send him the wrong way.','epc-signal':'Count the knocks in the call, then find the box that answers with the same number.','epc-span':'A narrow bridge in high wind. Lean into each gust.','epc-catch':'Which catch did the tap come from?',
  'epc-rail':'Follow the rail by touch and sound.','epc-passage':'Walking out together. Stop, and he waits.','epe-pull':'A man under a fallen beam. Hold on and pull him clear.','epc-cross':'Loads swing overhead. Cross in the gaps.','epD-record':'A recording of the past. What happened first?'
};
const LESSON={clear:'One doorway is open and rings out. The other is blocked, so its bell is dull.',tune:'Each door sings a note. The tune says which door comes next.',notes:'A machine teaches three notes: low, middle, high.',wake:'A schoolroom, buried under the station. Something in here is still ticking.',hall:'The end of the lesson. Something else is ticking in a side room.',door:'A door that only opens from the other side.',voice:'Turn until the recorded voice is straight ahead.',
  explore:'The pumping station has fallen. Look around by ear: rushing water, knocking, a radio.',shore:'A reservoir at night. Voices carry right across still water.',tank:'An iron tank, where every sound lasts. Strike a pipe, then walk while it roars.'};
const HUSH='Somebody is listening. Walk while something louder hides your steps, or throw a stone as a decoy.',CLICK='One click of the tongue. The walls answer, so the room can be measured by ear.';
const FEET={creep:'Tap left foot, right foot. Slowly: he can hear, and he can’t see.',chase:'Left, right, left, right to run. Follow the air at each turning.','escape-care':'Small, slow steps. Give him room.',lesson:'Left foot, then right foot. That is how you walk down here.'};
// Some places hide nobody's steps, and one carries them all the way round.
function hush(W){
  if(W.area==='The rotunda')return 'A whispering gallery. The round wall carries every step to the far side, so the middle is safer.';
  if(W.area==='Padded hall')return 'A padded hall, where nothing echoes. The listener has to be close to hear a step, and is just as hard to hear.';
  return W.quiet.masked?HUSH:'Somebody is listening, and nothing here hides a footstep. Throw a stone as a decoy.';
}
function note(){
  const W=S.world,m=S.mode;
  return W?.charlieLoad!==undefined&&m==='epc-span'?'Lifting a beam between two people. Hold it level.':m==='feet'?FEET[W?.phase]||FEET.lesson:m==='walk'&&W?.quiet?.inside?hush(W):m==='walk'&&PB.held.Z&&PB.map?CLICK:W?.part==='e'&&LESSON[W.phase]&&/^(walk|bells|epb-bearing|none|skip)$/.test(m)?LESSON[W.phase]:NOTE[m]||'';
}
ST.start();
}
