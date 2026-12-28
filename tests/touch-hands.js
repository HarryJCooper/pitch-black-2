// Turns the playthrough's keys into fingers on glass, so whole chapters can be
// played with the touch controls and nothing else. Used when HANDS=touch.
(()=>{
 const W=()=>innerWidth,H=()=>innerHeight,wait=ms=>new Promise(r=>setTimeout(r,ms));
 let next=10;const stats=window.touchStats={taps:0,flicks:0,slides:0,stills:0,zones:0,picks:0,lost:[]};
 const send=(type,id,x,y)=>{const el=document.elementFromPoint(x,y)||document.getElementById('game');(type==='pointerdown'?el:document.getElementById('game')).dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:id,pointerType:'touch',button:0,clientX:x,clientY:y}));};
 const tapAt=async(x,y,ms=45)=>{const id=next++;send('pointerdown',id,x,y);await wait(ms);send('pointerup',id,x,y);};
 const flick=async(dx,dy)=>{const id=next++,x=W()/2,y=H()*.6;send('pointerdown',id,x,y);await wait(25);send('pointermove',id,x+dx*50,y+dy*50);await wait(25);send('pointermove',id,x+dx*95,y+dy*95);send('pointerup',id,x+dx*95,y+dy*95);stats.flicks++;};
 const down=new Map(),dirs=new Set();let stick=null,was='',lastTap=0;
 function steer(){
  const x=(dirs.has('R')?1:0)-(dirs.has('L')?1:0),y=(dirs.has('B')?1:0)-(dirs.has('F')?1:0);
  if(!x&&!y){if(stick){send('pointerup',stick.id,stick.x,stick.y);stick=null;}return;}
  if(!stick){stick={id:next++,ox:W()*.32,oy:H()*.62,at:performance.now()};stick.x=stick.ox;stick.y=stick.oy;send('pointerdown',stick.id,stick.x,stick.y);stats.slides++;}
  stick.x=stick.ox+x*50;stick.y=stick.oy+y*50;send('pointermove',stick.id,stick.x,stick.y);
 }
 let busy=false;
 async function pick(k){
  if(busy)return;busy=true;stats.picks++;
  try{
   const o=[...document.querySelectorAll('#pad button')];const n=o.findIndex(b=>b.id==='k'+k);
   if(n<0){stats.lost.push('pick '+k);return;}
   if(o.length>2){await tapAt(W()/2+7,H()*.5);await wait(400);for(let i=0;i<9;i++){const at=document.querySelector('#pad .ef-at');if(at?.id==='k'+k)break;await flick(1,0);await wait(60);}}
   else{await tapAt(W()*(n?.77:.23),H()*.6);await wait(420);}
   if(document.querySelector('#pad .ef-at')?.id!=='k'+k){stats.lost.push('heard wrong '+k);return;}
   await tapAt(W()*.5+9,H()*.7);await wait(90);await tapAt(W()*.5+9,H()*.7);await wait(120);
  }finally{busy=false;}
 }
 window.touchHands=(k,on)=>{
  const mode=PB.state.mode,c=PB.touchControls[mode];EF.touched=true;
  // A new scene needs a fresh touch.
  if(mode!==was){was=mode;if(stick){send('pointerup',stick.id,stick.x,stick.y);stick=null;}dirs.clear();for(const f of down.values())f();down.clear();}
  if(!c){if(!on){dirs.delete(k);down.get(k)?.();down.delete(k);steer();}return;}
  if(!on){
   if(dirs.delete(k))steer();
   const f=down.get(k);if(f){down.delete(k);f();}
   return;
  }
  if(c.menu||c.pick){pick(k);return;}
  // Keeping still takes a moment to count. Do not put down another finger meanwhile.
  if(down.has(k))return;
  if(c.stick&&Object.values(c.stick).includes(k)){
   // The game let go by itself, as when a guard turns. A player lifts and touches again.
   if(dirs.has(k)&&stick&&performance.now()-stick.at>700){send('pointerup',stick.id,stick.x,stick.y);stick=null;}
   dirs.delete({L:'R',R:'L',F:'B',B:'F'}[k]);dirs.add(k);steer();return;}
  const z=(c.zones||'').indexOf(k);
  if(z>=0){if(c.late){if(performance.now()-lastTap<95)return;lastTap=performance.now();}
   const id=next++,x=W()*(z+.5)/c.zones.length+11,y=H()*.66,t=performance.now();send('pointerdown',id,x,y);stats.zones++;
   down.set(k,()=>{setTimeout(()=>send('pointerup',id,x,y),Math.max(0,40-(performance.now()-t)));});return;}
  const dir=Object.entries(c.flick||{}).find(([,v])=>v===k)?.[0];
  if(dir){flick(...{left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}[dir]);return;}
  if(c.tap===k){if(performance.now()-lastTap<220)return;lastTap=performance.now();tapAt(W()*.7+3,H()*.5+5);stats.taps++;return;}
  if(c.still===k){const id=next++,x=W()*.72,y=H()*.55;send('pointerdown',id,x,y);stats.stills++;down.set(k,()=>send('pointerup',id,x,y));return;}
  if(c.again===k){const a=next++,b=next++,y=H()*.4;send('pointerdown',a,120,y);send('pointerdown',b,240,y);setTimeout(()=>{send('pointermove',a,120,y+90);send('pointermove',b,240,y+90);send('pointerup',a,120,y+90);send('pointerup',b,240,y+90);},60);return;}
  stats.lost.push(mode+':'+k);
 };
})();
