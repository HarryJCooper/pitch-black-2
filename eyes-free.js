/* Playing without looking. The same file runs in Pitch Black 2 and Audio Pong 2.
   EF.voice speaks. EF.surface turns the whole screen into one control.
   EF.pages reads the title, settings and pause pages as spoken menus. */
'use strict';
const EF=globalThis.EF={};
{
const native=globalThis.webkit?.messageHandlers?.voice;
const inApp=location.protocol==='pitchblack:';
const pref=(k,d)=>{try{const v=localStorage.getItem('eyesfree.'+k);return v===null?d:v==='1';}catch{return d;}};
EF.set=(k,v)=>{EF[k]=v;try{localStorage.setItem('eyesfree.'+k,v?'1':'0');}catch{}};
EF.spoken=pref('spoken',true);      // speak menus and teach gestures
EF.buttons=pref('buttons',false);   // use the on-screen buttons instead of gestures
EF.voiceOver=false;                 // the iPhone app says so. A web page cannot know
EF.touched=false;                   // the last thing used was a finger, not a key or a mouse
EF.inApp=inApp;
EF.direct=false;                    // the iPhone app is handing every touch straight to the game

// ------------------------------------------------------------------ the voice
let talk=null,serial=0;
const finish=(job,done)=>{if(talk!==job)return;talk=null;clearTimeout(job.timer);clearTimeout(job.start);job.end(done);};
function hush(){
  const job=talk;if(!job)return;
  if(job.clip)job.clip.stop();
  else if(native)native.postMessage({stop:true});else globalThis.speechSynthesis?.cancel();
  finish(job,false);
}
/* Once a game has started its own cast does the talking. EF.voices is
   {on(), lines(), load(id), level(id), ctx(), out(), frozen()} from the game.
   Words with no recording are left to the device, because silence is worse. */
EF.voices=null;
const spokenWords=t=>String(t).toLowerCase().replace(/[’‘]/g,"'").replace(/&/g,' and ').replace(/[^a-z0-9' ]+/g,' ').trim().split(/\s+/).filter(Boolean);
let phrases=null;
function phraseBook(){
  if(phrases)return phrases;
  phrases={whole:new Map(),parts:new Map()};
  // [id, words, may be joined to others]. The first of two equal lines wins.
  for(const [id,text,joins] of EF.voices.lines()){
    const w=spokenWords(text),k=w.join(' ');if(!k)continue;
    if(!phrases.whole.has(k))phrases.whole.set(k,id);
    if(joins){const a=phrases.parts.get(w[0])||[];if(!a.some(v=>v.k===k))a.push({k,w,id});phrases.parts.set(w[0],a);}
  }
  for(const a of phrases.parts.values())a.sort((x,y)=>y.w.length-x.w.length);
  return phrases;
}
// The recordings that say exactly these words, in order, or null.
EF.recorded=text=>{
  if(!EF.voices)return null;
  const w=spokenWords(text),book=phraseBook();if(!w.length)return null;
  const one=book.whole.get(w.join(' '));if(one)return [one];
  const dead=new Set();
  const from=at=>{
    if(at===w.length)return [];
    if(dead.has(at))return null;
    for(const p of book.parts.get(w[at])||[]){
      if(!p.w.every((x,i)=>w[at+i]===x))continue;
      const rest=from(at+p.w.length);if(rest)return [p.id,...rest];
    }
    dead.add(at);return null;
  };
  return from(0);
};
const clips=new Map();
function clip(id){
  let p=clips.get(id);
  if(p)clips.delete(id);else{p=Promise.resolve(EF.voices.load(id)).catch(()=>null);p.then(b=>{if(!b&&clips.get(id)===p)clips.delete(id);});}
  clips.set(id,p);
  while(clips.size>40)clips.delete(clips.keys().next().value);
  return p;
}
// Have a recording ready before it is wanted.
EF.warm=text=>{if(EF.voices?.on())for(const id of EF.recorded(text)||[])clip(id);};
// Resolves once the recordings for these words are here, or have taken too long.
EF.ready=text=>{
  const ids=EF.voices?.on()?EF.recorded(text):null;
  return ids?Promise.race([Promise.all(ids.map(clip)),new Promise(r=>setTimeout(r,1500))]):Promise.resolve();
};
const GAP=.09;
function wav(rows,hz){
  const n=rows.reduce((t,r)=>t+r.length,0),v=new DataView(new ArrayBuffer(44+n*2));
  const tag=(o,t)=>{for(let i=0;i<4;i++)v.setUint8(o+i,t.charCodeAt(i));};
  tag(0,'RIFF');v.setUint32(4,36+n*2,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,hz,true);v.setUint32(28,hz*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);
  tag(36,'data');v.setUint32(40,n*2,true);
  let o=44;for(const r of rows)for(const x of r){v.setInt16(o,Math.max(-1,Math.min(1,x))*32767,true);o+=2;}
  return new Blob([v.buffer],{type:'audio/wav'});
}
/* Resolves true once everything was said, false if it could not be. The game may
   be held still meanwhile, so this never touches its clock. */
function perform(ids){
  let off=false,end,undo=()=>{};
  const done=new Promise(r=>end=r);
  const stop=()=>{if(off)return;off=true;undo();end(false);};
  (async()=>{
    const V=EF.voices,rows=await Promise.all(ids.map(clip));
    if(off)return;
    if(rows.some(b=>!b))return stop();
    // Some browsers can only hold a game by stopping its whole audio clock.
    if(V.frozen()){await new Promise(r=>setTimeout(r,50));if(off)return;}
    const c=V.ctx(),total=rows.reduce((t,b)=>t+b.duration,0)+GAP*(rows.length-1);
    const over=()=>{if(off)return;off=true;undo();end(true);};
    let timer,clock;
    if(c?.state==='running'){
      const made=[];let t=c.currentTime+.01;
      rows.forEach((b,i)=>{
        const s=c.createBufferSource(),g=c.createGain();
        s.buffer=b;g.gain.value=V.level(ids[i]);s.connect(g).connect(V.out()||c.destination);
        s.start(t);t+=b.duration+GAP;made.push([s,g]);
      });
      made.at(-1)[0].onended=over;
      // A clock that has stopped says nothing. Give the words to the device instead.
      const from=c.currentTime;
      clock=setTimeout(()=>{if(c.currentTime-from<.05)stop();},600);
      undo=()=>{
        clearTimeout(timer);clearTimeout(clock);
        for(const [s,g] of made){
          s.onended=null;
          g.gain.setTargetAtTime(0,c.currentTime,.012);try{s.stop(c.currentTime+.06);}catch{}
          setTimeout(()=>g.disconnect(),120);
        }
      };
    }else{
      const hz=rows[0].sampleRate,list=[];
      rows.forEach((b,i)=>{const k=V.level(ids[i]);list.push(b.getChannelData(0).map(x=>x*k));if(i<rows.length-1)list.push(new Float32Array(Math.round(GAP*hz)));});
      const url=URL.createObjectURL(wav(list,hz)),a=new Audio(url);
      a.onended=over;a.onerror=stop;
      undo=()=>{clearTimeout(timer);a.onended=a.onerror=null;a.pause();URL.revokeObjectURL(url);};
      a.play().catch(stop);
    }
    // An interrupted device may never say that it finished.
    timer=setTimeout(over,total*1000+1500);
    V.starting?.(total);
  })().catch(stop);
  return {done,stop};
}
// Resolves true when the words were finished, false when they were cut off.
function say(text){
  hush();
  text=String(text||'').replace(/[·→↑←↓]/g,',').replace(/\s+/g,' ').replace(/ ,/g,',').replace(/([.?!,])(\s*[.,])+/g,'$1').trim();
  if(!text)return Promise.resolve(true);
  EF.said=text;EF.saidBy='device';EF.unheard=false;
  const ids=EF.voices?.on()?EF.recorded(text):null;
  return new Promise(end=>{
    const job=talk={id:++serial,end,text};
    if(!ids)return device(job);
    EF.saidBy='game';
    job.clip=perform(ids);
    job.clip.done.then(ok=>{
      if(talk!==job)return;
      if(ok)return finish(job,true);
      job.clip=null;EF.saidBy='device';device(job);
    });
  });
}
function device(job){
  const text=job.text;
  // Some devices have no voice, or never report that it ended.
  job.timer=setTimeout(()=>finish(job,true),1800+text.length*95);
  // One that never starts must not hold a waiting game in silence, or do it twice.
  job.start=setTimeout(()=>{
    const s=globalThis.speechSynthesis;
    if(job.begun||!native&&s?.speaking&&s.getVoices?.().length)return;
    EF.unheard=EF.deviceSilent=true;finish(job,false);
  },2200);
  if(native){native.postMessage({say:text,id:job.id});return;}
  const synth=globalThis.speechSynthesis;
  if(!synth)return;
  const u=new SpeechSynthesisUtterance(text);
  u.lang='en-GB';u.rate=1.08;
  u.onstart=()=>{job.begun=true;EF.deviceSilent=false;};u.onend=()=>finish(job,true);u.onerror=()=>finish(job,false);
  job.u=u;synth.speak(u);
}
EF.nativeStarted=id=>{if(talk?.id===id)talk.begun=true;EF.deviceSilent=false;};
EF.nativeSpoken=id=>{if(talk?.id===id)finish(talk,true);};
EF.say=say;EF.hush=hush;EF.talking=()=>!!talk;

// ------------------------------------------------------------------ fingers
const MOVE=22,FLICK=42,FLICK_MS=300,TAP_MS=260,DOUBLE_MS=330;
const direction=(dx,dy)=>Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
/* One recogniser for the whole element.
   handler() returns the controls of this moment, or null to leave touches alone:
   {zones, late, slides, zoneAt(x,y), zone(i,on,id), stick:{L,R,F,B}, wait, still, stillMs, tap(p), double(), flick(dir),
    quick('up'|'down'|'double'), together(a,b), press(k,on,id)}
   both('tap'|'down'|'up') is two fingers together. */
EF.surface=(root,{handler,both,button,blip=()=>{}})=>{
  const fingers=new Map();let duo=null,lastTap=null;
  const at=e=>({x:e.clientX,y:e.clientY});
  const zoneOf=(h,x,y)=>h.zoneAt?h.zoneAt(x,y):Math.min(h.zones-1,Math.max(0,Math.floor(x/innerWidth*h.zones)));
  // Two fingers that landed together were not one gesture after all: one stayed
  // down, or only one of them moved. Each goes back to doing its own work.
  function split(){
    const d=duo;if(!d)return;
    duo=null;clearTimeout(d.timer);
    for(const f of [d.a,d.b]){
      f.duo=false;
      if(!f.stale&&[...fingers.values()].includes(f))begin(f);
    }
  }
  function begin(f){
    const h=f.h;
    if(h.zones&&!h.late&&h.wait&&!f.ready){f.waiting=setTimeout(()=>{f.ready=true;begin(f);},h.wait);return;}
    if(h.zones&&!h.late){f.zone=zoneOf(h,f.x,f.y);h.zone(f.zone,true,f.source);return;}
    if(h.wait&&!f.ready)f.waiting=setTimeout(()=>{f.ready=true;steer(f);},h.wait);else{f.ready=true;steer(f);}
    if(h.still&&!f.steered)f.timer=setTimeout(()=>{
      if(f.stale||f.duo||f.steered)return;
      f.stillOn=true;key(f,h.still,true);
    },h.stillMs||340);
  }
  function revive(f,e,from){
    const h=handler(e);
    if(!h||!(h.stick||h.zones&&!h.late))return;
    Object.assign(f,{stale:false,h,sx:f.fx,sy:f.fy,ox:from?from.x:f.fx,oy:from?from.y:f.fy,t:-9999,steered:false,ready:true,stillOn:false,duo:false});
    begin(f);
  }
  // For fingers that were already in place, holding a side or a direction, when play began.
  // A new one may be the end of a tap that belonged to the last screen, unless nothing changed.
  EF.pickUpFingers=(any)=>{for(const f of fingers.values())if(f.stale&&(any||performance.now()-f.t>250))revive(f,{target:root},{x:f.sx,y:f.sy});};
  function letGo(f){
    clearTimeout(f.timer);clearTimeout(f.waiting);
    for(const k of f.keys)f.h.press(k,false,f.source);
    f.keys.clear();
    if(f.zone!==undefined){f.h.zone(f.zone,false,f.source);f.zone=undefined;}
  }
  EF.dropFingers=()=>{for(const f of fingers.values()){letGo(f);f.stale=true;f.fx=f.x;f.fy=f.y;}clearTimeout(duo?.timer);duo=null;};
  function key(f,k,on){
    if(!k||f.keys.has(k)===on)return;
    if(on){f.keys.add(k);blip(k);}else f.keys.delete(k);
    f.h.press(k,on,f.source);
  }
  function steer(f){
    const s=f.h.stick;if(!s||!f.ready)return;
    // One finger steers. Any other can guard, listen or tap meanwhile.
    if(!f.steered&&[...fingers.values()].some(o=>o!==f&&o.steered))return;
    let dx=f.x-f.ox,dy=f.y-f.oy;
    // The centre follows a long slide, so turning back answers at once.
    const far=Math.hypot(dx,dy),cap=74;
    if(far>cap){f.ox=f.x-dx/far*cap;f.oy=f.y-dy/far*cap;dx=f.x-f.ox;dy=f.y-f.oy;}
    // Only a deliberate diagonal does two things together.
    const strong=(a,b)=>Math.abs(a)>MOVE&&(Math.abs(a)>=Math.abs(b)||(s.F||s.B)&&(s.L||s.R)&&Math.abs(a)>.62*Math.abs(b));
    const x=(s.L||s.R)&&strong(dx,dy)?Math.sign(dx):0,y=(s.F||s.B)&&strong(dy,dx)?Math.sign(dy):0;
    if(x||y){
      f.steered=true;clearTimeout(f.timer);
      // Listening goes on while turning. Everything else ends it.
      if(f.stillOn&&(y||!f.h.stillTurns)){key(f,f.h.still,false);f.stillOn=false;}
    }
    if(s.L)key(f,s.L,x<0);if(s.R)key(f,s.R,x>0);
    if(s.F)key(f,s.F,y<0);if(s.B)key(f,s.B,y>0);
  }
  root.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'){EF.touched=false;return;}
    const h=handler(e);if(!h)return;
    e.preventDefault();e.stopPropagation();EF.touched=true;
    const p=at(e),others=[...fingers.values()].filter(f=>!f.stale);
    const f={...p,pid:e.pointerId,sx:p.x,sy:p.y,ox:p.x,oy:p.y,t:e.timeStamp,h,keys:new Set(),source:'finger:'+e.pointerId+':'+ ++serial,target:e.target};
    fingers.set(e.pointerId,f);
    try{root.setPointerCapture(e.pointerId);}catch{}
    // Two thumbs playing two sides can land close together. Two fingers meant as one land closer.
    const first=others[0];
    if(others.length===1&&(!h.together||h.together(first,p))&&f.t-first.t<(h.zones?80:170)&&!first.steered&&Math.hypot(first.x-first.sx,first.y-first.sy)<MOVE){
      letGo(first);first.duo=f.duo=true;
      duo={a:first,b:f,t:first.t,timer:setTimeout(()=>{
        const still=q=>Math.hypot(q.x-q.sx,q.y-q.sy)<MOVE;
        if(duo&&(still(first)||still(f)))split();
      },420)};
      return;
    }
    begin(f);
  },true);
  root.addEventListener('pointermove',e=>{
    const f=fingers.get(e.pointerId);if(!f)return;
    e.preventDefault();e.stopPropagation();
    Object.assign(f,at(e));
    // The scene changed under a finger that never left the glass. Once it moves,
    // it plays the new scene, so nobody has to guess that they should lift it.
    if(f.stale){if(Math.hypot(f.x-f.fx,f.y-f.fy)>=12)revive(f,e);return;}
    if(f.duo)return;
    if(f.zone!==undefined&&f.h.slides){
      // A small overlap at the border, so a thumb resting there cannot chatter.
      const z=zoneOf(f.h,f.x,f.y),edge=innerWidth/f.h.zones*(z>f.zone?z:f.zone);
      if(z!==f.zone&&(f.h.zoneAt||Math.abs(f.x-edge)>9)){f.h.zone(f.zone,false,f.source);f.zone=z;f.h.zone(z,true,f.source);}
      return;
    }
    steer(f);
  },true);
  const up=e=>{
    const f=fingers.get(e.pointerId);if(!f)return;
    fingers.delete(e.pointerId);e.preventDefault();e.stopPropagation();
    if(e.type==='pointerup')Object.assign(f,at(e));
    const ms=e.timeStamp-f.t,dx=f.x-f.sx,dy=f.y-f.sy,far=Math.hypot(dx,dy);
    const held=f.stillOn||f.zone!==undefined,steered=f.steered&&f.ready;
    letGo(f);
    if(e.type!=='pointerup'||f.stale){if(f.duo)split();return;}
    if(f.duo&&duo){
      const other=duo.a===f?duo.b:duo.a;
      if(fingers.has(other.pid)&&far>FLICK&&Math.hypot(other.x-other.sx,other.y-other.sy)<FLICK/2){split();}
    }
    if(f.duo){
      if(!duo||fingers.has(duo.a.pid)||fingers.has(duo.b.pid))return;
      const {a,b}=duo,whole=e.timeStamp-duo.t;clearTimeout(duo.timer);duo=null;
      const ay=a.y-a.sy,by=b.y-b.sy;
      if(whole<650&&Math.max(Math.hypot(a.x-a.sx,ay),Math.hypot(b.x-b.sx,by))<MOVE+8)both?.('tap');
      else if(whole<900&&Math.min(Math.abs(ay),Math.abs(by))>FLICK*.7&&ay*by>0)both?.(ay>0?'down':'up');
      return;
    }
    // A screen reader's press arrives as a touch of no length, exactly on
    // the middle of a button. A finger never does. From then on, use buttons.
    if(ms<16&&far<1&&button){
      const b=f.target?.closest?.('button'),r=b?.getBoundingClientRect();
      if(b&&Math.abs(r.x+r.width/2-f.x)<3&&Math.abs(r.y+r.height/2-f.y)<3){button(b);return;}
    }
    if(far>FLICK&&ms<FLICK_MS+(f.h.wait||0)&&f.h.flick&&!held&&(!steered||!f.h.stick)){f.h.flick(direction(dx,dy));return;}
    // A slide has already begun under the thumb. A quick flick up or down still counts.
    if(f.h.quick&&far>FLICK&&ms<FLICK_MS&&Math.abs(dy)>1.6*Math.abs(dx)){f.h.quick(dy<0?'up':'down');return;}
    if(f.h.quick&&far<MOVE&&ms<TAP_MS){
      if(lastTap&&e.timeStamp-lastTap.t<DOUBLE_MS&&lastTap.h===f.h.id){lastTap=null;f.h.quick('double');}
      else lastTap={t:e.timeStamp,h:f.h.id};
      if(held)return;
    }
    if(held||steered||far>MOVE||ms>(f.h.still?Math.min(TAP_MS+80,f.h.stillMs||340):700))return;
    const spot={x:f.x,y:f.y,zone:f.h.zones?zoneOf(f.h,f.x,f.y):0,target:f.target};
    if(f.h.double){
      const h=f.h;
      if(lastTap&&e.timeStamp-lastTap.t<DOUBLE_MS&&lastTap.h===h.id){clearTimeout(lastTap.timer);lastTap=null;h.double(spot);}
      else{clearTimeout(lastTap?.timer);lastTap={t:e.timeStamp,h:h.id,timer:setTimeout(()=>{lastTap=null;h.tap?.(spot);},DOUBLE_MS)};}
    }else f.h.tap?.(spot);
  };
  for(const n of ['pointerup','pointercancel'])root.addEventListener(n,up,true);
};

// ------------------------------------------------------------------ pages read aloud
const shown=el=>!!el&&el.getClientRects().length>0&&!el.closest('[inert]');
const words=el=>{
  if(!el)return '';
  const c=el.cloneNode(true);
  c.querySelectorAll('svg,select,input,output,[aria-hidden=true]').forEach(n=>n.remove());
  return (c.innerText??c.textContent).replace(/\s+/g,' ').trim()||c.textContent.replace(/\s+/g,' ').trim();
};
const named=el=>{
  const own=el.getAttribute('aria-label');if(own)return own;
  if(el.matches('input,select')){
    const l=el.labels?.[0]||el.closest('label');
    return words(l)||el.placeholder||'';
  }
  // Small print inside a button is a second sentence.
  const small=[...el.querySelectorAll('small')].map(words).join('. ');
  if(small){const c=el.cloneNode(true);c.querySelectorAll('small').forEach(n=>n.remove());return words(c)+'. '+small;}
  return [...el.children].some(c=>c.tagName==='SPAN')?[...el.childNodes].map(n=>n.nodeType===3?n.textContent.trim():n.tagName==='svg'?'':words(n)).filter(Boolean).join('. '):words(el);
};
const range=el=>{const lo=+el.min||0,hi=+el.max||100;return el.getAttribute('aria-valuetext')||Math.round(+el.value)+(hi<=150&&lo>=0?' percent':'');};
const TENTHS=['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten'];
const outOfTen=el=>{const lo=+el.min||0,hi=+el.max||100;return TENTHS[Math.round((+el.value-lo)/(hi-lo)*10)]+' out of ten';};
EF.outOfTen=outOfTen;
function describe(el){
  const off=el.disabled?', unavailable':'';
  if(el.matches('details'))return named(el.querySelector('summary'))+', section';
  if(el.matches('input[type=checkbox]'))return named(el)+', '+(el.checked?'on':'off')+off;
  if(el.matches('input[type=radio]'))return (words(el.closest('fieldset')?.querySelector('legend'))||'')+', '+named(el)+(el.checked?', chosen':'')+off;
  if(el.matches('input[type=range]'))return named(el)+', '+range(el)+off;
  if(el.matches('select'))return named(el)+', '+(el.selectedOptions[0]?.textContent||'')+off;
  if(el.matches('input[readonly]'))return named(el)+', '+el.value;
  if(el.matches('input'))return named(el)+', '+(el.value||'empty')+'. Double tap to type'+off;
  if(el.matches('button,a'))return named(el)+(el.getAttribute('aria-pressed')==='true'?', on':'')+off;
  return el.matches('dd')?words(el.previousElementSibling)+'. '+words(el):words(el);
}
/* pages({root(), title(el), links, quietStatus, start, close(root)}) */
EF.pages=cfg=>{
  let stack=[],i=-1,adjusting=null,engaged=false,page=null,changed=0;
  const root=()=>{const d=[...document.querySelectorAll('dialog[open]')].pop();return d||cfg.root();};
  const box=()=>stack.at(-1)?.el||root();
  // In a game a page is read in the words its cast has recorded.
  const playing=()=>!!EF.voices?.on();
  const tell=el=>playing()&&cfg.spoken?.(el)||describe(el);
  const level=el=>playing()?outOfTen(el):range(el);
  function items(el){
    const r=el.matches('details')?[...el.children].filter(c=>c.tagName!=='SUMMARY'):[el],out=[];
    const walk=n=>{
      if(!(n instanceof Element)||!shown(n)&&!n.matches('dl,div,section,fieldset,label'))return;
      if(n.matches('details')){if(shown(n))out.push(n);return;}
      if(n.matches('button,a[href],input,select')){if(n.matches('[type=file]')||n.closest('[hidden]'))return;if(shown(n)||n.matches('input'))out.push(n);return;}
      // Text is worth a stop only inside a section somebody chose to open.
      if(stack.length&&n.matches('p,dd,li')&&words(n)&&!n.matches('[role=status]:empty')){out.push(n);if(!n.matches('p'))return;}
      if(n.matches('dt,h1,h2,h3,summary'))return;
      for(const c of n.children)walk(c);
    };
    r.forEach(walk);
    const skip=cfg.skip?.(el,stack.length)||[];
    return out.filter((x,n)=>out.indexOf(x)===n&&!skip.includes(x));
  }
  const read=(extra='')=>{
    const list=items(box());
    if(!list.length)return say(extra||'Nothing here. Flick up to go back.');
    i=Math.max(0,Math.min(i,list.length-1));
    const el=list[i];
    document.querySelectorAll('.ef-at').forEach(n=>n.classList.remove('ef-at'));
    (el.matches('details')?el.querySelector('summary'):el).classList.add('ef-at');
    (el.matches('details')?el.querySelector('summary'):el).scrollIntoView?.({block:'nearest'});
    if(playing()){const n=list.length;EF.warm(tell(list[(i+1)%n]));EF.warm(tell(list[(i+n-1)%n]));}
    return say((extra?extra+' ':'')+tell(el)+'.'+(playing()?'':' '+(i+1)+' of '+list.length+'.'));
  };
  function reset(){stack=[];i=-1;adjusting=null;}
  function engage(on){engaged=on;document.documentElement.classList.toggle('ef-on',on);if(!on)document.querySelectorAll('.ef-at').forEach(n=>n.classList.remove('ef-at'));}
  function enter(el,opened,title){stack.push({el,at:i,opened});i=0;read(title+'.');}
  function back(){
    if(adjusting){adjusting=null;return read();}
    const s=stack.pop();
    if(s){if(s.opened)s.el.open=false;i=s.at;return read('Back.');}
    const r=root();
    if(r?.matches('dialog')){r.dispatchEvent(new Event('cancel',{cancelable:true}));if(r.open)r.close();i=0;return settle();}
    if(!cfg.close?.(r))read('This is the top.');
  }
  // After a press, see where the player has ended up before speaking.
  function settle(before,said){
    const mark=++changed;
    setTimeout(()=>{
      if(mark!==changed)return;
      const r=root();
      if(!r)return;
      if(r!==page){page=r;reset();i=0;announce(true);return;}
      if(said===0)return;
      if(before&&shown(before)){const n=items(box()).indexOf(before);if(n>=0)i=n;}
      read();
    },240);
  }
  function announce(short){
    const r=root();if(!r||!EF.spoken||EF.voiceOver&&!EF.direct)return;
    page=r;if(i<0)i=0;
    const first=items(box())[i];
    say((cfg.title(r)||'')+' '+(short?'':'Flick left or right to browse, and double tap to choose. Flick up to go back. ')+(first?tell(first)+'.':''));
  }
  function change(d){
    const el=adjusting;
    if(el.matches('select')){el.selectedIndex=(el.selectedIndex+d+el.length)%el.length;el.dispatchEvent(new Event('change',{bubbles:true}));return say(playing()&&cfg.option?.(el)||el.selectedOptions[0].textContent);}
    const step=Math.max(+el.step||1,((+el.max||100)-(+el.min||0))/10);
    el.value=+el.value+d*step;
    el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
    say(level(el));
  }
  function choose(){
    if(adjusting){adjusting=null;return read('Set.');}
    const el=items(box())[Math.max(0,i)];if(!el)return read();
    if(el.disabled)return read();
    if(el.matches('details')){const was=el.open;el.open=true;return enter(el,!was,playing()&&cfg.spoken?.(el)||named(el.querySelector('summary')));}
    if(el.matches('input[type=range],select')){adjusting=el;return say((playing()&&cfg.name?.(el)||named(el))+'. Flick left or right to change it, and double tap when it is right. '+(el.matches('select')?playing()&&cfg.option?.(el)||el.selectedOptions[0]?.textContent:level(el)));}
    if(el.matches('a[href^="#"]')){
      const to=cfg.link?.(el)||document.querySelector(el.getAttribute('href'));
      if(to){const d=to.closest('details');if(d===to){const was=d.open;d.open=true;return enter(d,!was,named(el));}return enter(to,false,named(el));}
    }
    if(el.matches('p,dd,li'))return read();
    if(el.matches('input:not([type=checkbox]):not([type=radio])')){el.focus();return say('Type now.');}
    hush();el.click();
    if(el.matches('input'))return void say(tell(el));
    settle(el,cfg.noisy?.(el)?0:1);
  }
  const step=d=>{
    if(adjusting)return change(d);
    const n=items(box()).length;if(!n)return read();
    i=i<0?(d>0?0:n-1):(i+d+n)%n;read();
  };
  let f=null,last=null,once=false;
  const live=()=>EF.spoken&&(!EF.voiceOver||EF.direct)&&!!root();
  addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'){EF.touched=false;return;}
    if(!live()){f=null;return;}
    EF.touched=true;
    if(f&&!f.done){f.two=true;return;}
    f={id:e.pointerId,x:e.clientX,y:e.clientY,nx:e.clientX,ny:e.clientY,t:e.timeStamp,el:e.target,slider:e.target.closest?.('input[type=range],select,textarea')};
  },true);
  addEventListener('pointermove',e=>{
    if(!f||f.id!==e.pointerId)return;
    // A slow drag is somebody looking. Scroll, and stop reading the page.
    if(engaged&&e.timeStamp-f.t>FLICK_MS+60&&Math.abs(e.clientY-f.y)>30){(cfg.scroller?.()||document.scrollingElement).scrollBy(0,f.ny-e.clientY);f.drag=true;}
    f.nx=e.clientX;f.ny=e.clientY;
  },true);
  let swallow=0;
  function up(e){
    if(!f||f.id!==e.pointerId&&!f.two)return;
    const g=f;if(g.id!==e.pointerId)return;f=null;
    if(!live()||g.slider&&!engaged)return;
    if(e.type==='pointercancel')return;
    const dx=e.clientX-g.x,dy=e.clientY-g.y,far=Math.hypot(dx,dy),ms=e.timeStamp-g.t;
    if(g.drag){engage(false);hush();return;}
    if(g.two){if(far<30&&ms<650){swallow=e.timeStamp+500;cfg.both?.();}return;}
    if(far>FLICK&&ms<FLICK_MS+60){
      const d=direction(dx,dy);
      if(!engaged&&(d==='up'||d==='down'))return;
      swallow=e.timeStamp+400;
      if(!engaged){engage(true);if(page!==root()){page=root();reset();}}
      if(d==='right')step(1);else if(d==='left')step(-1);else if(d==='up')back();else read();
      return;
    }
    if(far>MOVE||ms>700)return;
    const real=g.el.closest?.('button,a,input,select,summary,label,textarea');
    if(real&&!engaged){hush();return;}
    swallow=e.timeStamp+400;
    if(last&&e.timeStamp-last<DOUBLE_MS){last=null;engage(true);if(page!==root()){page=root();reset();}choose();return;}
    last=e.timeStamp;
    if(!engaged){engage(true);if(page!==root()){page=root();reset();}announce(once);once=true;}
    else read();
  }
  addEventListener('pointerup',up,true);addEventListener('pointercancel',up,true);
  // The finger already acted. Its click must not press whatever lay beneath.
  addEventListener('click',e=>{if(e.isTrusted&&e.detail>0&&e.timeStamp<swallow&&live()){e.preventDefault();e.stopImmediatePropagation();}},true);
  // Keys: arrows browse a page when nothing on it wants them.
  addEventListener('keydown',e=>{
    EF.touched=false;
    if(!live()||e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented||!cfg.keys?.(e))return;
    const a=document.activeElement;
    if(a&&a.matches('input:not([type=checkbox]),select,textarea'))return;
    const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
    if(!d)return;
    if(page!==root()){page=root();reset();}
    const list=items(box()).map(x=>x.matches('details')?x.querySelector('summary'):x).filter(x=>x.matches('button,a,summary,input'));
    if(!list.length)return;
    e.preventDefault();
    const n=list.indexOf(a);
    const to=list[n<0?(d>0?0:list.length-1):(n+d+list.length)%list.length];
    to.focus();
    say(describe(to.matches('summary')?to.parentElement:to));
  });
  // Results that appear as text, such as a finished headphone check.
  new MutationObserver(rows=>{
    if(!engaged||!live())return;
    for(const r of rows){
      const s=(r.target.nodeType===1?r.target:r.target.parentElement)?.closest('[role=status],[role=alert]');
      if(!s||!shown(s)||cfg.quiet?.(s)||!root().contains(s))continue;
      const t=words(s);if(t&&!t.endsWith('…')&&t!==s._said){s._said=t;say(t);return;}
    }
  }).observe(document.body,{subtree:true,childList:true,characterData:true});
  EF.page={
    open(eyes){page=root();reset();i=0;engage(!!eyes);if(eyes)announce(true);},
    leave(){engage(false);page=null;reset();},
    announce,engaged:()=>engaged,now:()=>{const l=items(box());return l[i]?describe(l[i]):'';},
    step,choose,back
  };
};

// ------------------------------------------------------------------ the iPhone app
// Once a game has started, the app hands touches straight to it even with VoiceOver
// on, so VoiceOver stays quiet and the game speaks for itself, pause page included.
// On the title page VoiceOver reads as usual.
let handed=false;
EF.playing=on=>{on=!!on;if(on===handed)return;handed=on;EF.direct=on&&inApp;try{native?.postMessage({playing:!!on});}catch{}};
EF.nativeState=s=>{EF.voiceOver=!!s.voiceOver;EF.onVoiceOver?.(EF.voiceOver);};
// Wait for every script: the game's greeting is set up in the file after this one,
// and an answer that came sooner would leave the title silent.
if(native)addEventListener('DOMContentLoaded',()=>native.postMessage({ready:true}),{once:true});
}
