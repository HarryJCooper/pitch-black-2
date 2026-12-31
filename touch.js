/* Pitch Black 2 by touch. No button has to be found: the whole screen is the
   control, and each scene's controls are described here and taught aloud once.
   The buttons stay on the page for screen readers, switches and a mouse. */
'use strict';
{
const $=i=>document.getElementById(i),S=PB.state,IN=PB.input,game=$('game');
const press=IN.press;
const nowBut=k=>$('k'+k);
const label=k=>nowBut(k)?.dataset.label||nowBut(k)?.textContent||'';
const halves='Touch the left or right half of the screen.';
const MOVE4={L:'L',R:'R',F:'F',B:'B'},WALK={L:'L',R:'R',F:'F'};
const again=' Flick down with two fingers to hear it again.';
const thirds='The screen has three parts. Tap the left, the middle or the right.';
const go='Hold a finger anywhere to walk. Lift it to stop.';
const move='Slide a finger to move. Up is forward, down is back, left and right step sideways.';
/* Finn has recorded every sentence below, in pass10/lines.json as rd_ lines. A changed
   sentence is spoken by the device until it is recorded: tests/voices.cjs lists those. */
/* zones: keys from left to right across the screen. hold: they last while touched.
   toggle: a tap starts it and another stops it; holding on works too, and lifting then stops it.
   stick: slide from wherever the finger lands. still: keep the finger still.
   say: the lesson, spoken once with the game held, and again from Pause. */
const TOUCH={
  skip:{tap:'skip'},
  listen:{tap:'Z',still:'Z',say:'Tap anywhere to listen closer.'},
  ride:{zones:'LR',say:'Touch the left or right half of the screen to lean that way.'},
  pong:{zones:'LR',say:'Touch the left or right half of the screen to hit the ball on that side.'},
  feet:{zones:'LR',say:'The left half of the screen is your left foot. The right half is your right foot. Tap them in turn to walk. Tap one side twice to step that way.'},
  bells:{zones:'LMR',late:true,say:thirds+again},
  walk:{stick:WALK,still:'Z',stillTurns:true,tap:'I',survey:true,
    say:'Put a finger anywhere. Slide it up to walk. Slide it left or right to turn. Keep it still to listen closely. Tap to interact. Lift your finger to stop. Tap with two fingers to pause.'},
  nave:{stick:{F:'F'},still:'F',stillMs:170,flick:{left:'L',right:'R'},
    say:go+' Flick left or right to throw a stone that way.'},
  dial:{stick:{L:'L',R:'R'},tap:'A',say:'Slide a finger left or right, and hold it there, to turn it. Tap to press it in.'},
  'vault-ring':{stick:{L:'L',R:'R'},tap:'A',flick:{up:'I'},say:'Slide a finger left or right, and hold it there, to turn it. Tap to fit the stop. Flick up to leave.'},
  spar:{stick:MOVE4,tap:'skip',fight:true,say:move},
  arena:{stick:MOVE4,still:'G',stillMs:150,tap:'A',fight:true,
    say:move+' Keep a finger still to guard. Tap to strike. A second finger can guard or strike while the first one moves.'},
  'crypt-sluice':{zones:'LR',late:true,flick:{up:'I'},say:'Tap the left half for the left handle, and the right half for the right handle. Flick up to leave.'},
  'epA-docket':{tap:'I',say:'Tap anywhere to examine the docket.'},
  'epA-valve':{zones:'LMR',hold:true,say:'The three valves are the left, middle and right of the screen. Hold one, and lift when you hear the bell.'},
  'epA-rail':{stick:{F:'F'},still:'F',stillMs:170,flick:{left:'L',right:'R'},say:go+' Flick left or right to change lanes.'},
  'epA-footway':{stick:{F:'F'},still:'F',stillMs:120,say:go},
  'epA-tune':{still:'Z',flick:{left:'L',right:'R'},say:'Flick left or right to tune. Keep a finger still to listen and lock the channel.'},
  'epA-bells':{zones:'LMR',late:true,say:thirds+again},
  'epA-arch':{stick:{F:'F'},still:'F',stillMs:120,say:go},
  'epb-classify':{menu:true},
  'epb-compare':{menu:true},
  'epb-pressure':{zones:'LR',hold:true,say:'Hold the left half of the screen to fill. Hold the right half to drain.'},
  'epb-balance':{zones:'LR',hold:true,say:'Hold the left half of the screen for the street valve. Hold the right half for the lower valve.'},
  'epb-latch':{zones:'A',hold:true,say:'Hold a finger anywhere to pull the counterweight. Lift it to let go.'},
  'epb-knock':{zones:'I',say:'Tap anywhere to knock.'},
  'epb-echo':{zones:'LR',late:true,again:'Z',say:'Tap the left half if the left one is clear. Tap the right half if the right one is clear.'+again},
  'epb-bearing':{stick:{L:'L',R:'R'},still:'Z',stillTurns:true,tap:'A',say:'Slide a finger left or right to turn. Keep it still to listen closely. Tap to mark the direction.'},
  'epc-hunt':{stick:MOVE4,wait:150,tap:'I',flick:{down:'Z',up:'A'},
    say:move+' Flick down quickly to crouch or stand. Flick up quickly to throw a bolt. Tap to look in a recess.'},
  'epc-signal':{zones:'LMR',late:true,again:'Z',flick:{left:'Q',right:'E'},
    say:thirds+' Flick left to hear the call, and right to hear the replies.'+again},
  'epc-span':{stick:WALK,say:'Slide a finger up to go forward. Slide it left or right to lean and keep your balance.'},
  'epc-catch':{zones:'LMR',late:true,again:'Z',say:thirds+again},
  'epc-rail':{stick:MOVE4,say:move},
  'epc-passage':{stick:{F:'F'},still:'F',stillMs:120,say:go},
  'epe-pull':{stick:{F:'F'},still:'F',stillMs:120,say:go},
  'epc-cross':{stick:{F:'F',B:'B'},say:'Slide a finger up to go forward, or down to go back. Lift it to stop.'},
  road:{stick:{F:'F',B:'B'},say:'Slide a finger up to go forward, or down to go back. Lift it to stop.'},
  'ease-door':{stick:{F:'F'},still:'F',stillMs:120,say:go},
  doors:{zones:'LFR',toggle:true,say:thirds+' Tap once to start, and again to stop.'},
  'three-bells':{zones:'LFR',late:true,say:thirds},
  'epD-record':{menu:true},
  choice:{pick:true}
};
PB.touchControls=TOUCH;
const MENU_SAY='Flick left or right to hear each choice. Double tap to choose the one you just heard.';
const PICK_SAY='There is one choice on each half of the screen. Touch a half to hear it. Double tap to choose the one you just heard.';

const QUIET_SAY='Someone is listening for you. Lift your finger to stand still. Slide it to walk, as before. Tap to throw a stone the way you are facing.';

const NOTHING='Nothing to do here but listen. Tap to skip a line.';

// ------------------------------------------------------------------ the voice while you play
// From Play until the title page, Finn reads the controls, choices and pause page.
// Any other line of the game can be read back whole, by whoever first said it.
EF.voices={
  on:()=>S.scene>=0&&!game.hidden&&PB.input.level('master')>0,
  lines(){
    const rows=Object.entries(PB.lines).filter(([id])=>PB.index['v_'+id]).map(([id,l])=>[id,l[1],id.startsWith('rd_')]);
    return rows.sort((a,b)=>b[2]-a[2]);
  },
  load:id=>PB.localVoice(PB.ctx,'v_'+id,new AbortController().signal),
  level:id=>PB.input.level('master')*.8*(PB.voiceTrim?.[id]??1),
  ctx:()=>PB.ctx,out:()=>PB.end,frozen:()=>PB.isFrozen(),
  // The world sinks under it, as it does for anyone who speaks.
  starting(seconds){if(!PB.isFrozen())PB.prepareSpeech(seconds);}
};

let taught=new Set();
try{taught=new Set(JSON.parse(localStorage.getItem('eyesfree.taught')||'[]'));}catch{}
let mode='none',selected=null,lesson=null,assisted=false;
const gestures=()=>!EF.buttons&&!assisted;
const paused=()=>game.classList.contains('paused');
const active=()=>S.scene>=0&&!game.hidden&&!paused();
const options=()=>[...$('pad').children].filter(b=>!b.disabled);
const isMenu=()=>{const c=TOUCH[mode];return !!c&&(c.menu||c.pick&&options().length>2);};
const saying=()=>{const c=TOUCH[mode];return !c?'':isMenu()?MENU_SAY:c.pick?PICK_SAY:listening()?QUIET_SAY:c.say||'';};
const listening=()=>mode==='walk'&&!!S.world?.quiet;
const lessonId=()=>isMenu()?'menu':listening()?'quiet':mode;

// ------------------------------------------------------------------ lessons
// The world waits while a control is explained, so learning is never a risk.
let asked=0;
async function teach(force){
  const text=saying(),id=lessonId();
  if(!text||lesson||!active()||PB.isFrozen())return;
  if(!force&&(!EF.touched||!EF.spoken||!gestures()||taught.has(id)))return;
  // The voice is ready before the world is held, so holding it is never silent.
  const turn=++asked,now=mode;
  if(EF.deviceSilent&&!EF.recorded(text))return;
  await EF.ready(text);
  if(turn!==asked||lesson||!active()||mode!==now||lessonId()!==id||PB.isFrozen()||document.hidden)return;
  const mine=lesson={id,mode};
  EF.dropFingers();PB.freezeGame();
  $('touch-say').textContent=text;
  await EF.say(text);
  if(lesson!==mine)return;
  if(!EF.unheard){taught.add(id);try{localStorage.setItem('eyesfree.taught',JSON.stringify([...taught]));}catch{}}
  await endLesson();
}
async function endLesson(){
  const mine=lesson;if(!mine||mine.ending)return;
  mine.ending=true;EF.hush();
  try{await PB.resumeAudio(3500);}catch{}
  if(lesson!==mine)return;
  lesson=null;EF.dropFingers();
  // Pause, a phone call or another scene may have taken over meanwhile.
  if(active()&&!document.hidden){PB.thawGame();EF.pickUpFingers(true);}
}
// VoiceOver hands over for the whole game, unless this player wants its buttons.
const handover=()=>EF.playing(S.scene>=0&&!game.hidden&&!EF.buttons&&(EF.spoken||!paused()));
IN.onPause=on=>{
  if(on){lesson=null;EF.hush();EF.dropFingers();}
  handover();
  if(on&&EF.touched)EF.page.open(byGesture||EF.direct);else if(!on)EF.page.leave();
  byGesture=false;
  if(!on)setTimeout(()=>teach(),60);
};
IN.onHome=()=>{lesson=null;EF.playing(false);EF.page.leave();if(EF.touched&&seenTitle&&EF.spoken)EF.page.open(true);};
let byGesture=false,seenTitle=false,played='';

IN.onMode=m=>{
  handover();
  EF.dropFingers();mode=m;selected=null;
  game.dataset.touch=!gestures()?'buttons':m==='none'?'none':isMenu()||TOUCH[m]?.pick||TOUCH[m]?.zones?'zones':'free';
  $('touch-say').textContent=saying();
  if(m==='none'||m==='skip')return;
  if(EF.touched&&gestures()&&(TOUCH[m]?.menu||TOUCH[m]?.pick))for(const o of options())EF.warm(o.dataset.label);
  teach();
  // After a short interruption the same finger goes on doing the same thing.
  if(m===played&&!lesson)EF.pickUpFingers(true);
  played=m;
};

// ------------------------------------------------------------------ choices speak before they act
function hear(b){
  selected=b;
  for(const o of options())o.classList.toggle('ef-at',o===b);
  EF.say(b.dataset.label||b.textContent);
}
const tapKey=k=>{const id=Symbol(k);press(k,true,id);press(k,false,id);};
function confirm(){
  const b=selected;
  if(!b||!b.isConnected)return;
  EF.hush();selected=null;tapKey(b.id.slice(1));
}
const pickers={
  id:'pick',
  press(){},
  tap(p){
    const o=options();if(!o.length)return;
    if(isMenu())hear(selected?.isConnected?selected:o[0]);
    else hear(o[p.x<innerWidth/2?0:1]);
  },
  // Double tapping before hearing anything only speaks. Nothing here can be undone.
  double(p){if(selected?.isConnected)confirm();else pickers.tap(p);},
  flick(d){
    const o=options(),n=o.indexOf(selected);
    if(d==='left'||d==='right'){
      if(!isMenu())return hear(o[d==='left'?0:1]);
      const s=d==='right'?1:-1;hear(o[n<0?(s>0?0:o.length-1):(n+s+o.length)%o.length]);
    }else if(d==='down')IN.repeat();
  }
};

// ------------------------------------------------------------------ every other scene
const cache={};
let since=0;   // when the touch that started a toggle came down
function controls(){
  const c=TOUCH[mode];if(!c)return {id:mode,press(){}};
  if(c.menu||c.pick)return pickers;
  if(cache[mode])return cache[mode];
  const keys=c.zones?[...c.zones]:[];
  const h={id:mode,zones:keys.length||undefined,late:c.late,slides:c.hold,
    stick:c.stick,wait:c.wait,still:c.still,stillMs:c.stillMs,stillTurns:c.stillTurns,
    press,
    zone(i,on,id){
      if(!c.toggle)return void press(keys[i],on,id+':'+i);
      const k=keys[i],me=t=>'toggle:'+t;
      if(on){const was=PB.held[k];for(const t of keys)press(t,false,me(t));since=was?0:performance.now();if(!was)press(k,true,me(k));}
      else if(!since||performance.now()-since>400)press(k,false,me(k));
    },
    tap(p){
      const k=c.zones?(c.late?keys[p.zone]:null):c.tap;
      if(k&&nowBut(k))tapKey(k);
    }};
  if(c.flick||c.zones)h.flick=d=>{
    const k=c.flick?.[d];
    if(k&&nowBut(k))tapKey(k);
    // A hurried tap can travel. On a screen in parts, it still means that part.
  };
  return cache[mode]=h;
}
let tick=0;
function blip(){
  // A tiny click when a slide takes hold.
  const c=PB.ctx;if(!c||c.state!=='running'||c.currentTime-tick<.07)return;tick=c.currentTime;
  const o=c.createOscillator(),g=c.createGain();
  o.frequency.value=950;g.gain.setValueAtTime(.022*(+document.querySelector('[data-level=master]').value/100),c.currentTime);
  g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+.022);
  o.connect(g).connect(c.destination);o.start();o.stop(c.currentTime+.025);
}
EF.surface(game,{
  blip,
  handler(e){
    if(!active()||!gestures()||e.target.closest('#menu'))return null;
    if(lesson)return {id:'lesson',press(){},tap(){if(lesson){taught.add(lesson.id);endLesson();}}};
    // Repeat, Survey and Pause can still be tapped by anyone who sees them.
    const top=e.target.closest('#top button');
    const h=controls();
    if(!top)return h;
    // Holding a finger there still plays.
    return {...h,id:'top',wait:190,double:undefined,tap(){if(!top.disabled)top.click();}};
  },
  both(what){
    if(what==='tap'){byGesture=true;IN.pause(true);return;}
    if(what==='up')return void IN.survey();
    const k=TOUCH[mode]?.again;
    if(k&&nowBut(k))tapKey(k);else IN.repeat();
  },
  // A screen reader pressed a button. Buttons it is, with taps that stay down.
  button(b){
    if(!assisted){assisted=true;IN.toggleHolds(true);IN.onMode(mode);}
    if(b.closest('#pad'))IN.assist(b.id.slice(1));else b.click();
  }
});

// ------------------------------------------------------------------ title and pause as spoken menus
const home=$('home');
EF.pages({
  root:()=>S.scene<0&&!home.hidden?home:paused()&&!$('menu').hidden?$('menu'):null,
  title:r=>r===home?'Pitch Black, episode two. The Light Will Know.':r.id==='menu'?['Paused.',$('pause-chapter').textContent+'.',...['stall','error'].filter(k=>!$(k).hidden).map(k=>$(k).textContent)].join(' '):r.querySelector('h2')?.textContent+' '+[...r.querySelectorAll('p')].map(p=>p.textContent).join(' '),
  // The cover first. Everything below it opens from its own link.
  skip:(el,depth)=>{
    if(el===home&&!depth){const cover=home.querySelector('.cover');return [...home.querySelectorAll('button,a,input,select,details')].filter(n=>!cover.contains(n));}
    const print=!$('menu').contains(el)?[]:[...el.querySelectorAll('p,.case-entry button,#case-current button')].filter(n=>n.matches('button')||n.id!=='foot-note-2'&&!EF.recorded(n.textContent));
    return [...el.querySelectorAll('footer a,header a,#hrtf-stop:disabled'),...print];
  },
  link:a=>({'#settings':home.querySelector('.settings-all')||home.querySelector('.in')}[a.getAttribute('href')]),
  // What each stop on the pause page is called there. Small print that has no
  // recording can be read from the title page.
  spoken(el){
    if(el.closest('.case-entry,#case-current')&&el.matches('p'))return el.textContent;
    if(el.matches('details'))return ({'output-panel':'Sound cut out?','dialogue-panel':'Recent dialogue','case-panel':'Case notes'})[el.id]
      ||(el.matches('.pause-controls')?'Controls and captions':el.matches('.pause-mix')?'Sound mix':el.querySelector('summary').textContent);
    const name=this.name(el);if(!name)return el.id==='foot-note-2'?'At zero you also stop hearing the floor change under you. Guards still hear you.':'';
    if(el.matches('input[type=checkbox]'))return name+', '+(el.checked?'on':'off');
    return el.matches('input[type=range]')?name+', '+EF.outOfTen(el):name;
  },
  name(el){
    if(el.matches('[data-streamer]'))return 'Streamer mode. Light on the screen, for people watching.';
    return ({clarity:'Quieter surroundings while people speak',bearing:'Spoken directions when you survey',
      caps:'Captions',linger:'Hear extra details without asking',toggleHolds:'Tap once to start, and again to stop',
      spoken:'Speak menus and explain new controls',buttons:'On-screen buttons instead of gestures',
      master:'Master volume',ambience:'Surroundings',music:'Music',footsteps:'Your footsteps',guide:'The sound that leads you'})[el.dataset.level||el.dataset.option||el.dataset.eyes]
      ||(el.matches('[data-awake]')?'Keep the screen awake':'');
  },
  close(r){if(r.id!=='menu')return false;IN.resume();return true;},
  both(){if(paused())IN.resume();},
  quiet:s=>/^(said|discovery-said|case-note-status|ends|ready|cal-status)$/.test(s.id),
  noisy:el=>el.matches('#audio-check,[id^=hrtf-],#reel button,#journal button,#cal-panel button,#recent-lines button,#case-panel button'),
  scroller:()=>paused()?$('menu'):document.scrollingElement,
  keys:e=>S.scene<0&&$('cal-panel').hidden
});
$('how').onclick=()=>{const t=saying()||NOTHING;$('how-said').textContent=t;EF.say(t);};
for(const b of document.querySelectorAll('[data-eyes]')){
  const k=b.dataset.eyes;b.checked=EF[k];
  b.onchange=()=>{
    EF.set(k,b.checked);handover();if(k==='buttons'&&!b.checked)assisted=false;
    for(const o of document.querySelectorAll('[data-eyes='+k+']'))o.checked=b.checked;
    if(S.scene>=0){const m=mode;game.dataset.touch=!gestures()?'buttons':game.dataset.touch;if(gestures()&&game.dataset.touch==='buttons')game.dataset.touch='free';}
  };
}
$('relearn').onclick=()=>{taught.clear();try{localStorage.removeItem('eyesfree.taught');}catch{}$('relearn-said').textContent='Each control will be explained again.';};
document.querySelectorAll('[data-web-only]').forEach(n=>n.hidden=EF.inApp);
// The app may speak before anyone has touched it. A web page may not.
EF.onVoiceOver=on=>{if(!on&&EF.inApp&&!seenTitle&&S.scene<0){seenTitle=true;EF.touched=true;EF.page.open(false);EF.page.announce();}};
addEventListener('pointerup',()=>{seenTitle=true;},{once:true});
addEventListener('pagehide',()=>EF.hush());
document.addEventListener('visibilitychange',()=>{if(document.hidden)EF.hush();});
window.EFtest={fixed:[MENU_SAY,PICK_SAY,QUIET_SAY,NOTHING],controls:()=>mode,taught,lesson:()=>lesson};
}
