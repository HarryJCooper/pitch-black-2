/* Streamer mode: a picture of what the player is hearing, for people watching.
   The same file runs in Pitch Black 2 and Audio Pong 2. light.js is the light, and stage.js says where
   each game's sounds belong.
   It only looks. It never changes the game, makes a sound or takes a touch,
   and while it is switched off it does nothing at all. */
'use strict';
const ST=globalThis.ST={};
{
const KEY='streamer.on',LINE='Close your eyes for the best experience';
const root=document.documentElement,game=document.getElementById('game');
const el=(tag,id)=>{const e=document.createElement(tag);e.id=id;e.setAttribute('aria-hidden','true');return e;};
const canvas=el('canvas','stage'),line=el('p','eyesClosed'),note=el('p','stageNote');
const g=canvas.getContext('2d');
line.append(LINE);
game.prepend(canvas);game.append(note);document.body.append(line);
Object.assign(ST,{g,canvas,w:0,h:0,t:0,on:false,draw:null,resize:null,playing:()=>true,line:LINE,
  still:matchMedia('(prefers-reduced-motion:reduce)').matches});
try{ST.on=localStorage.getItem(KEY)==='1';}catch{}

// Fewer pixels before fewer sounds: a slow device gets a softer picture.
let sharp=1.5,cost=0,pace=17,raf=0,last=0,size='',failed=false;
function fit(){
  const w=game.clientWidth,h=game.clientHeight;
  if(!w||!h)return false;
  const d=Math.min(devicePixelRatio||1,sharp,2200/Math.max(w,h)),key=[w,h,d].join();
  if(key!==size){
    size=key;ST.w=w;ST.h=h;ST.d=d;
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    ST.resize?.();
  }
  return true;
}
function frame(at){
  raf=requestAnimationFrame(frame);
  const gone=at-last;
  if(gone<14||failed||!ST.draw||!ST.playing())return;
  last=at;
  if(!fit())return;
  const dt=Math.min(.1,gone/1000);ST.t+=dt;
  const from=performance.now();
  ST.sharp=Math.min(1,sharp/1.2);
  g.setTransform(ST.d,0,0,ST.d,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  // A picture that breaks must never take the game with it.
  try{ST.draw(dt);}catch(e){failed=true;console.error('Streamer mode stopped drawing',e);return;}
  cost+=(performance.now()-from-cost)*.04;
  pace+=(Math.min(120,gone)-pace)*.05;
  if((cost>9||pace>27)&&sharp>.8){sharp=Math.max(.75,sharp*.8);cost=4;pace=17;}
  // Still slow at its softest: plain glows instead, so that the sound always comes first.
  else if(pace>45&&ST.t>2)ST.plain=true;
}
const wanted=()=>ST.on&&!document.hidden&&!game.hidden;
function follow(){
  const go=wanted();
  if(go&&!raf){last=performance.now()-16;raf=requestAnimationFrame(frame);}
  if(!go&&raf){cancelAnimationFrame(raf);raf=0;}
}
new MutationObserver(follow).observe(game,{attributes:true,attributeFilter:['hidden']});
document.addEventListener('visibilitychange',follow);

let said='';
let settle=0;
ST.note=text=>{
  if(text===said)return;
  said=text;note.textContent=text;note.hidden=!text;
  // It arrives, can be read, and steps back.
  note.classList.add('new');clearTimeout(settle);settle=setTimeout(()=>note.classList.remove('new'),7000);
};
ST.note(' ');
ST.set=on=>{
  ST.on=!!on;failed=false;
  try{localStorage.setItem(KEY,on?'1':'0');}catch{}
  root.classList.toggle('streaming',ST.on);
  line.hidden=!ST.on;
  for(const b of document.querySelectorAll('[data-streamer]'))b.checked=ST.on;
  ST.changed?.(ST.on);follow();
};
for(const b of document.querySelectorAll('[data-streamer]'))b.addEventListener('change',()=>ST.set(b.checked));
ST.start=()=>ST.set(ST.on);
}
