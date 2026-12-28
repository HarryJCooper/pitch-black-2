/* Streamer mode: a picture of what the player is hearing, for people watching.
   The same file runs in Pitch Black 2 and Audio Pong 2. stage.js draws each game.
   It only looks. It never changes the game, makes a sound or takes a touch,
   and while it is switched off it does nothing at all. */
'use strict';
const ST=globalThis.ST={};
{
const KEY='streamer.on',LINE='Close your eyes for the best experience';
const root=document.documentElement,game=document.getElementById('game');
const el=(tag,id)=>{const e=document.createElement(tag);e.id=id;e.setAttribute('aria-hidden','true');return e;};
const canvas=el('canvas','stage'),line=el('p','eyesClosed'),note=el('p','stageNote');
const g=canvas.getContext('2d',{alpha:false});
line.innerHTML='<svg viewBox="0 0 32 18"><path d="M2 5q14 13 28 0M7 9.5l-3 4M13 12l-1.5 5M19 12l1.5 5M25 9.5l3 4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
line.append(LINE);
game.prepend(canvas);game.append(note);document.body.append(line);
Object.assign(ST,{g,canvas,w:0,h:0,t:0,on:false,draw:null,resize:null,playing:()=>true,line:LINE,
  still:matchMedia('(prefers-reduced-motion:reduce)').matches});
try{ST.on=localStorage.getItem(KEY)==='1';}catch{}

// Fewer pixels before fewer sounds: a slow device gets a softer picture.
let sharp=2,cost=0,raf=0,last=0,size='',failed=false;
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
  g.setTransform(ST.d,0,0,ST.d,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  // A picture that breaks must never take the game with it.
  try{ST.draw(dt);}catch(e){failed=true;console.error('Streamer mode stopped drawing',e);return;}
  cost+=(performance.now()-from-cost)*.04;
  if(cost>9&&sharp>.8){sharp=Math.max(.75,sharp*.8);cost=4;}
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
ST.note=text=>{if(text!==said){said=text;note.textContent=text;note.hidden=!text;}};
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
