/* Pitch Black: Follow the Listener. The page: loading, the title, pausing, fingers and keys. */
'use strict';
{
const $=i=>document.getElementById(i),D=HUSH_DATA,KEY='listener.save';
let save={};try{save=JSON.parse(localStorage.getItem(KEY)||'{}');}catch{}
/* When a device can't keep up the engine makes its echoes lighter. That is written down on this device only, the last twenty times, with the version and the place. It is sent nowhere. */
const note=what=>{try{const k='listener.sound',L=JSON.parse(localStorage.getItem(k)||'[]');L.push({when:new Date().toISOString(),version:document.querySelector('meta[name=version]')?.content,what,place:window.HUSH&&Hush.levels[HUSH.i]?.title,room:window.HUSH?.w?.me?.room});localStorage.setItem(k,JSON.stringify(L.slice(-20)));}catch{}};
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(save));}catch{}};
let ctx,mixer,game,clips={},loading,raf,last,playing=false,paused=false,token=0;
const names={li:'The Listener',pike:'Pike',sister:'Sister, on the radio',moss:'Moss',nun:'Sister at prayer',you:'You'};
const phrases={walk:'Slide a finger up to walk, and further up to hurry. Slide it left or right to turn. Lift it to stop. Keep it still to hold your breath and listen. Flick down to click your tongue. The nearer a wall is, the more it changes the click. Flick left, right or up to throw a stone, when you have some. Walk gently into a shut door to ease it open, and stop when the hinge winds up. Tap to use something. Two fingers together pause.'};
const KEYS=[['Walk','W or the up arrow. Hold Shift to hurry, which is louder.'],['Turn','A and D, or the left and right arrows. Each press is an eighth of a circle.'],['Hold your breath and listen','Space. Your own breath stops covering what is round you.'],['Click your tongue','C. The nearer a wall is, the more it changes the click.'],['Throw a stone','Q to the left, R to the right, T ahead. Only when you have some.'],['Open a door','Walk gently into it, and stop when the hinge winds up.'],['Use something','E or Enter.'],['Pause','Escape or P.']];
$('howto').innerHTML='<p>'+phrases.walk+'</p><dl>'+KEYS.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')+'</dl>';

// ---- sound files
async function load(){
  const n=D.parts.length,got=Array(n).fill(0),parts=await Promise.all(D.parts.map(async(p,i)=>{
    for(let t=0;;t++)try{const r=await fetch(p);if(!r.ok)throw Error(p+' '+r.status);const b=await r.arrayBuffer();got[i]=b.byteLength;$('ready').textContent='Loading sound, '+Math.round(got.reduce((a,b)=>a+b)/D.size*100)+'%';return b;}catch(e){if(t>2)throw e;await new Promise(r=>setTimeout(r,700*(t+1)));}}));
  const all=new Uint8Array(D.size);let o=0;for(const p of parts){all.set(new Uint8Array(p),o);o+=p.byteLength;}
  return all;
}
const bytes=loading=load().then(b=>{$('ready').textContent='';return b;},e=>{$('ready').textContent='The sound could not be loaded. Check your connection and reload the page.';throw e;});
bytes.catch(()=>{});
async function decode(all){
  const list=Object.entries(D.index).filter(([n])=>!clips[n]);let i=0,d=0;
  const half=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,24000,24000);// the radio's music, kept at the 24 kHz it was made at: half the memory
  await Promise.all(Array.from({length:6},async()=>{while(i<list.length){const [n,[at,len,loop]]=list[i++];const b=await(n.startsWith('rad_')?half:ctx).decodeAudioData(all.buffer.slice(at,at+len));if(loop)b.loop=loop;clips[n]=b;if(++d%20===0)$('ready').textContent='Getting ready, '+Math.round(d/list.length*100)+'%';}}));
  $('ready').textContent='';
}
async function ready(){
  if(!ctx){try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch{}
    ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});}
  ctx.resume();await decode(await bytes);
  if(!mixer)await PB3D.load(ctx,save.oldears?{profile:0}:{});
  if(!mixer){mixer=await Snd.create(ctx,clips,{volume:$('volume').value/100});const pb=mixer.pb,light=pb.setLight;pb.setLight=function(on){if(on&&!this.light)note('lighter');return light.call(this,on);};}
  if(ctx.state!=='running')await ctx.resume();
}

// ---- playing
let capT,between=false;// between: on the way from one place to the next, where nobody moves and what you could hear goes on
function caption(who,text,dur){if($('caps').checked){$('cap').innerHTML='';const b=document.createElement('b');b.textContent=names[who]||who;$('cap').append(b,text);clearTimeout(capT);capT=setTimeout(()=>$('cap').textContent='',dur*1000+900);}}
async function start(i){
  if(playing)return;playing=true;const mine=++token;$('begin').disabled=$('cont').disabled=true;
  try{await ready();}catch(e){playing=false;$('begin').disabled=$('cont').disabled=false;$('ready').textContent='Sound could not start. Press Play again.';console.error(e);try{speechSynthesis.speak(new SpeechSynthesisUtterance('Sound could not start. Press Play again.'));}catch{}return;}
  $('begin').disabled=$('cont').disabled=false;$('home').hidden=true;$('game').hidden=false;EF.playing(true);EF.page?.leave();
  if(!game){game=new Hush.Game({mixer,lines:D.lines,caption,store:{}});window.HUSH=game;}
  for(;i<Hush.levels.length;i++){
    const s=save.at?.[i]||{stones:0,boots:1,heard:[]};game.store={...s};game.heard=new Set(s.heard);game.falls=0;save.level=i;(save.at||={})[i]=s;keep();
    $('place').textContent=(i+1)+'. '+Hush.levels[i].title;$('where').textContent=$('place').textContent;$('say').textContent=$('place').textContent;
    mixer.fader.gain.setTargetAtTime(1,ctx.currentTime,.1);if(!save.taught)await teach(mine);if(mine!==token)return;between=true;await game.prepare(i);if(mine!==token)return;await mixer.leave();if(mine!==token)return;between=false;game.carry=i+1<Hush.levels.length;const p=game.load(i);loop();
    await p;if(mine!==token)return;
    save.at[i+1]={stones:game.store.stones,boots:game.store.boots,heard:game.store.heard};keep();
  }
  save.level=0;save.ending=game.store.ending;keep();cancelAnimationFrame(raf);
  $('game').hidden=true;$('end').hidden=false;$('ending').textContent='Somebody else can hear now.';EF.playing(false);if(EF.touched)EF.page.open(true);else $('home2').focus();playing=false;
}
function loop(){cancelAnimationFrame(raf);last=ctx.currentTime;const f=()=>{raf=requestAnimationFrame(f);if(paused||between||ctx.state!=='running')return;const t=ctx.currentTime;let dt=Math.min(.1,t-last);last=t;while(dt>1e-4){const s=Math.min(.034,dt);game.frame(s);dt-=s;}};f();}
// The controls, in the game's own recorded voice. A tap skips it.
let telling;
function tell(k,words){hushed();const b=clips['v:'+k];if(!b||ctx.state==='closed')return EF.say(words);
  return new Promise(r=>{const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=save.volume?save.volume/100:.9;s.connect(g).connect(ctx.destination);s.onended=()=>{if(telling===s)telling=null;r();};telling=s;s.start();$('say').textContent='';});}
function hushed(){const s=telling;telling=null;try{s?.stop();}catch{}EF.hush();}
async function teach(){
  if(!EF.spoken)return;save.taught=true;keep();game.frozen=true;await tell(EF.touched?'c_touch':'c_keys',phrases.walk);game.frozen=false;
}
function pause(on){
  if(!on)quietAside();  if(!playing||$('game').hidden)return;paused=on;game.keys={};EF.dropFingers();
  if(on){ctx.suspend();$('menu').hidden=false;EF.playing(false);if(EF.touched)EF.page.open(true);else $('resume').focus();}
  else{hushed();$('menu').hidden=true;EF.page.leave();EF.playing(true);game.frozen=false;ctx.resume();}
}
function home(){hushed();quietAside();token++;game?.cancel();for(const s of [...(mixer?.srcs||[])])s.stop(.05);cancelAnimationFrame(raf);paused=playing=false;ctx?.resume();$('menu').hidden=$('game').hidden=$('end').hidden=true;$('home').hidden=false;title();if(EF.touched)EF.page.open(true);}
$('begin').onclick=()=>{save={...save,at:{},taught:false};start(0);};$('cont').onclick=()=>start(save.level||0);
$('pause').onclick=()=>pause(true);$('resume').onclick=()=>pause(false);$('quit').onclick=home;$('home2').onclick=home;
$('again').onclick=()=>{const i=game.i;quietAside();token++;game.cancel();paused=playing=false;$('menu').hidden=true;EF.page.leave();ctx.resume();start(i);};
// Paused, the game's sound is stopped, so this goes through a player of its own.
let aside;
$('controls').onclick=async()=>{aside?.close?.();const c=aside=new (window.AudioContext||window.webkitAudioContext)(),k=EF.touched?'c_touch':'c_keys',b=clips['v:'+k];if(!b)return EF.say(phrases.walk);EF.hush();await c.resume();const s=c.createBufferSource();s.buffer=b;s.connect(c.destination);s.onended=()=>{c.close();if(aside===c)aside=null;};s.start();};
const quietAside=()=>{aside?.close?.();aside=null;};
$('volume').oninput=()=>{save.volume=+$('volume').value;keep();if(mixer)mixer.master.gain.setTargetAtTime(save.volume/100,ctx.currentTime,.05);};
if(save.volume)$('volume').value=save.volume;$('caps').checked=save.caps!==false;$('caps').onchange=()=>{save.caps=$('caps').checked;keep();if(!save.caps)$('cap').textContent='';};
// Whose ears you hear with: a real person's, or the dummy head the game first had. It changes over while you play.
const ears=()=>({profile:save.oldears?0:PB3D.first});
for(const n of ['oldears','oldears2']){$(n).checked=!!save.oldears;$(n).onchange=()=>{save.oldears=$(n).checked;$('oldears').checked=$('oldears2').checked=save.oldears;keep();if(mixer)PB3D.fit(ctx,ears());};}
$('spoken').checked=EF.spoken;$('spoken').onchange=()=>EF.set('spoken',$('spoken').checked);
function title(){
  $('cont').hidden=!(save.level>0);if(save.level>0)$('cont').textContent='Continue: '+Hush.levels[save.level].title;
  $('list').replaceChildren(...Hush.levels.map((l,i)=>{const b=document.createElement('button');b.type='button';b.textContent=(i+1)+'. '+l.title;b.onclick=()=>start(i);return b;}));
}
title();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing&&!paused)pause(true);});

// ---- keys
const MAP={w:'F',arrowup:'F',a:'L',arrowleft:'L',d:'R',arrowright:'R',' ':'Z',shift:'H'},TAP={c:'C',q:'Q',r:'E',t:'T',e:'I',enter:'I'};
addEventListener('keydown',e=>{
  if(!playing||$('game').hidden)return;const k=e.key.toLowerCase();
  if(paused){if(k==='escape'||k==='p')pause(false);return;}
  if(k==='escape'||k==='p'){pause(true);e.preventDefault();return;}
  if(game.frozen){if(!e.repeat)hushed();e.preventDefault();return;}// any key skips the lesson
  if(MAP[k]){if(!e.repeat&&/[LR]/.test(MAP[k])&&!game.keys[MAP[k]])game.taps.push('turn'+MAP[k]);game.keys[MAP[k]]=true;e.preventDefault();}else if(TAP[k]&&!e.repeat){if(e.target.closest?.('button')&&k==='enter')return;game.taps.push(TAP[k]);e.preventDefault();}
});
addEventListener('keyup',e=>{const k=MAP[e.key.toLowerCase()];if(k&&game)game.keys[k]=false;});
addEventListener('blur',()=>{if(game)game.keys={};});

// ---- fingers. The whole screen is the control.
let from=null;
addEventListener('pointerdown',e=>{if(!from)from={id:e.pointerId,y:e.clientY};},true);
addEventListener('pointermove',e=>{if(from&&from.id===e.pointerId&&game)game.keys.H=from.y-e.clientY>Math.min(170,innerHeight*.26);},true);
for(const n of ['pointerup','pointercancel'])addEventListener(n,e=>{if(from&&from.id===e.pointerId){from=null;if(game)game.keys.H=false;}},true);
EF.surface($('game'),{
  handler(e){
    if(!playing||paused||$('game').hidden||e.target.closest('#pause'))return null;
    if(game.frozen)return {id:'lesson',press(){},tap(){hushed();}};
    return {id:'walk',stick:{F:'F',L:'L',R:'R'},wait:game.w?.stones?250:130/* with a stone in hand a flick is a throw, so a slide has to last a little longer before it steers */,still:'Z',stillMs:330,stillTurns:true,
      press(k,on){game.keys[k]=on;if(k==='Z')game.keys.soft=on;},tap(){game.taps.push('I');},flick(d){game.taps.push({left:'Q',right:'E',up:'T',down:'C'}[d]);}};
  },
  both(w){if(w==='tap')pause(true);}
});
EF.pages({
  root:()=>!$('home').hidden?$('home'):!$('menu').hidden?$('menu'):!$('end').hidden?$('end'):null,
  title:r=>r.id==='home'?'Pitch Black, Follow the Listener. A game you play by ear. Put your headphones on.':r.id==='menu'?'Paused. '+$('where').textContent+'.':'The end. '+$('ending').textContent,
  close(r){if(r.id==='menu'){pause(false);return true;}return false;},
  both(){if(paused)pause(false);},
  quiet:s=>s.id==='say'||s.id==='ready',keys:()=>!$('home').hidden
});
EF.onVoiceOver=on=>{if(!on&&EF.inApp&&!$('home').hidden){EF.touched=true;EF.page.open(false);EF.page.announce();}};
addEventListener('pagehide',()=>EF.hush());

// ---- the cover: a sound leaving you, and the shapes it finds
const c=$('art'),x=c.getContext('2d');
function draw(){
  const r=Math.min(2,devicePixelRatio||1),w=c.width=innerWidth*r,h=c.height=innerHeight*r,wide=innerWidth>800,cx=w*(wide?.74:.5),cy=h*(wide?.5:.19),R=wide?Math.max(w,h):h*.62;
  x.fillStyle='#17101f';x.fillRect(0,0,w,h);
  for(let i=15;i>0;i--){x.beginPath();x.arc(cx,cy,R*.036*i*(1+i*.028),0,7);x.fillStyle=i%2?`rgba(255,106,61,${.20-.011*i})`:'#17101f';x.fill();}
  // one person standing in it, breaking the rings behind them, on the way to the sound
  for(const [a,d,s] of [[2.2,.33,1.9]]){const px=cx+Math.cos(a)*R*d*.62,py=cy+Math.sin(a)*R*d*.5,u=R*.02*s;
    x.fillStyle='#17101f';x.beginPath();const b=Math.atan2(py-cy,px-cx),q=.09*s/1.4;x.moveTo(px,py);x.lineTo(px+Math.cos(b-q)*R,py+Math.sin(b-q)*R);x.lineTo(px+Math.cos(b+q)*R,py+Math.sin(b+q)*R);x.fill();
    x.fillStyle='#f6eee3';x.beginPath();x.arc(px,py-u*1.9,u*.62,0,7);x.fill();x.beginPath();x.moveTo(px-u*.95,py+u*2.7);x.quadraticCurveTo(px-u*1.05,py-u*1.1,px,py-u*1.15);x.quadraticCurveTo(px+u*1.05,py-u*1.1,px+u*.95,py+u*2.7);x.fill();}
  x.fillStyle='#ff6a3d';x.beginPath();x.arc(cx,cy,R*.012,0,7);x.fill();
}
draw();addEventListener('resize',draw);
}
