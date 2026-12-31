/* Episode 2 inside the acoustic world of world.js. Load it after engine.js and pb3d-ep2.js.
   A chapter that has moved over calls PB.acoustics.enter('nave') and describes its place below. From then on every
   sound that is out in the world is heard along the way it really travels, through doorways, round corners and through
   walls, and sets off the reverberation of the room it is in. Chapters that have not moved over are untouched.

   Back to the old sound, one chapter at a time:
     for good        change CHAPTERS below
     on one device   PB.acoustics.use('crypt', false) in the console, or open the game with ?oldsound=crypt,nave
   If anything here fails, the chapter carries on with the old sound by itself. */
'use strict';
(()=>{
  /* the same as in world.js: Safari's engine forgets where a volume is heading unless the node points to it */
  const held=n=>{n.held=[n.gain,n.frequency,n.positionX,n.positionY,n.positionZ];return n;};
  const CHAPTERS={nave:true,crypt:true,bells:true,ground:true};
  const KEY='pbcommercial.oldsound',{db}=PBSpace,{cutoff}=PBWorld,clamp=PB.clamp;
  const old=new Set((new URLSearchParams(location.search).get('oldsound')||(()=>{try{return localStorage.getItem(KEY)}catch{return ''}})()||'').split(',').filter(Boolean));
  let speed=2; /* 2 all of it, 1 lighter, 0 this phone can't: the old sound until the game is opened again */
  const allowed=chapter=>speed>0&&CHAPTERS[chapter]&&!old.has(chapter)&&!old.has('all');
  /* As in life: nothing about how loud or how long a room rings is set by ear. A place that is too loud gets another shape,
     other walls, more in it, or people standing closer. (Up to 1.19.1 rooms were pushed apart and turned down here.) */
  const PUSH=0, BARRIERS=0;
  /* The most rooms that may ring at once, and the same once the phone has fallen behind. Set from an estimate, not from a
     real iPhone SE: WORLD.md says how it was made. If one room is still too much, the old sound comes back. */
  // How much the walls vary along their length: bare pipe and tile hardly, shelves and rough digging a lot.
  const UNEVEN={metal:.4,tile:.4,brick:1.2,earth:1.7,wood:1.7};
  const RINGING=2, RINGING_LIGHT=1, LONGEST=3.2;

  let world=null,place=null,states=new WeakMap(),level={ambience:1,focus:1,clarity:0};
  const joined=new Set(),worklets=new WeakMap();

  /* world.js draws its sounds with pb3d. Here they keep whichever 3D sound the player has chosen. */
  class Place extends PBWorld.World{
    constructor(ctx,out,push){super(ctx,{out,push,barriers:BARRIERS,wasm:worklets.get(ctx)?.up?worklets.get(ctx).wasm:null,turning:worklets.get(ctx)?.up?worklets.get(ctx).turning:null});this.fps=30;/* and `dt` says how far a turn has gone by the next tick */this.dt=1/30;this.light=speed<2;}
    pb3d(){return PBHRTF.selected==='pb3d'&&PB3D.ready(this.ctx);}
    near(){return this.pb3d()||!this.light;}
    turned(h,ahead,snap){if(this.pb3d())PB3D.heading(this.ctx,h,ahead,snap);}
    walls(o){this.surfaces=o;if(this.pb3d())PB3D.walls(this.ctx,o);}
    /* The browser's 3D sound knows nothing of walls, so there the first echo off each surface is made here (`mirrors`), and
       heard through eight places round the head that never move */
    ring(){
      if(!this.round){const c=this.ctx;this.round=[...Array(8)].map((_,i)=>{const n=held(PB.standardPanner(c)),a=i*Math.PI/4,x=Math.sin(a),z=-Math.cos(a);
        if(n.positionX){n.positionX.value=x;n.positionY.value=0;n.positionZ.value=z;}else n.setPosition(x,0,z);n.connect(this.out);return n;});}
      return this.round;
    }
    setLight(on){this.light=on;if(this.pb3d())PB3D.echoes(this.ctx,on?6:18);}
    /* the audio clock falling behind the real one means the phone can't keep up */
    keepUp(){
      const c=this.ctx,t=performance.now()/1000,a=c.currentTime,m=this.clock;
      if(!m||c.state!=='running'||t-m.last>.4){this.clock={t,a,last:t,late:0};return;}
      m.last=t;if(t-m.t<2)return;
      m.late=t-m.t-(a-m.a)>.06?m.late+1:0;m.t=t;m.a=a;
      if(m.late<2)return;
      m.late=0;speed--;note(speed?'lighter':'off','cannot keep up');
      if(speed)this.setLight(true);else throw new Error('this device cannot keep up');
    }
    voice(){
      const c=this.ctx,lp=slow(held(c.createBiquadFilter())),g=held(c.createGain()),pan=held(PBHRTF.create(c,{n:'room'})||PB.standardPanner(c));
      lp.type='lowpass';lp.Q.value=-3;g.gain.value=0;
      lp.connect(g);g.connect(pan.input||pan);pan.connect(this.out);this.voices++;
      return {lp,g,pan};
    }
    aim(v,at,g,loss,echo,first,y=1.6){
      if(!at){this.glide(v.g.gain,0);return;}
      const e=this.ear,dx=at.x-e.x,dz=at.z-e.z,c=Math.cos(e.h),s=Math.sin(e.h),pan=v.pan;
      let x=c*dx+s*dz,z=-s*dx+c*dz;const d=Math.hypot(x,z);
      if(d<1){const k=1/Math.max(d,.05);x*=k;z=d<.05?-1:z*k;}
      if(pan.positionX){this.set(pan.positionX,x,first);this.set(pan.positionY,y-e.y,first);this.set(pan.positionZ,z,first);}
      else pan.setPosition(x,y-e.y,z);
      this.set(v.g.gain,g,false);this.set(v.lp.frequency,cutoff(loss),first);
    }
    /* in the light version only the room you are in is heard */
    spill(r){return this.light?null:super.spill(r);}
    /* the few rooms that matter most ring; the rest are unplugged */
    loudest(){
      const busy=new Map();
      for(const s of joined)for(const [room,send] of states.get(s)?.sends||[])if(send.gain.want>1e-4)busy.set(room,(busy.get(room)||0)+send.gain.want*(room===this.here?100:1));
      const most=this.light?RINGING_LIGHT:RINGING;
      return new Set([...busy].sort((a,b)=>b[1]-a[1]).slice(0,most).map(b=>b[0]));
    }
    tick(){
      const e=place.ear?place.ear():PB.me;
      this.count=(this.count||0)+1;this.keepUp();
      for(const [id,m] of this.moving){let o=m.d.open+m.rate*.033;if(!m.rate||(m.to-o)*m.rate<=0){o=m.to;this.moving.delete(id);}this.space.door(id,o);}
      this.listener(e.x,e.z,e.h||0);this.turn++;this.around();this.playing(heardHere());this.rings(this.loudest(),true);
      this.shower?.frame();
    }
    end(){this.shower?.end();this.load({});setTimeout(()=>{this.ears?.disconnect();this.late.disconnect();this.out.disconnect();},400);}
  }

  /* The engine passes the ring of one room on into the next (2.48), and wakes the rooms that takes. It goes by a list of what is
     sounding, and here the game keeps the sounds, so it is told every turn (2.54). What is told of a sound is the same object
     from one turn to the next, so the engine can keep its sums. `sends` already hold how loud the sound is, and the engine would
     multiply that by `g`, so g is 1. */
  function told(s,st){
    const a=st.at,mine=!a||own(s)||phone(s),q=mine?null:where(s),t=st.told||={g:1};
    t.mine=mine;t.home=a?.home;t.x=q?.x;t.z=q?.z;t.sends=st.sends;t.passed=mine?null:st.passed;
    return t;
  }
  function heardHere(){
    const all=[];
    for(const s of joined){const st=states.get(s);if(st&&!s.dead)all.push(told(s,st));}
    return all;
  }

  /* as in world.js: worked out once a block, not at every sample while something moves */
  function slow(f){for(const p of [f.frequency,f.detune,f.Q,f.gain])try{p.automationRate='k-rate';}catch{}return f;}
  /* The engine's rain, for a place entered with rain: .2 a few drops, .5 steady, 1 a downpour. rain.js asks a world to play its
     sounds. This one plays them through whichever 3D sound the player has chosen, and along the way they really travel. */
  class Shower{
    constructor(world,hard){
      const me=this;this.all=new Set();this.world=world;this.hard=hard;this.turn=0;
      const w={ctx:world.ctx,space:world.space,push:PUSH,barriers:BARRIERS,weather:null,get ear(){return world.ear;},get here(){return world.here;},get light(){return speed<2;},play:(buffer,o)=>me.drop(buffer,o)};
      this.rain=PBRain.fall(w,{hard});
    }
    drop(buffer,o){
      const w=this.world,c=w.ctx,n=c.createBufferSource(),give=c.createGain(),wet=c.createGain(),v=w.voice(),all=this.all;
      n.buffer=buffer;n.loop=true;n.connect(give);give.connect(v.lp);
      give.connect(wet);wet.gain.value=0;n.start();
      const s={x:o.x,y:o.y,z:o.z,g:o.g,give,v,wet,fresh:true,room:null,
        volume(g){s.g=g;},
        stop(secs=.5){if(s.gone)return;s.gone=true;all.delete(s);const t=c.currentTime;give.gain.setTargetAtTime(0,t,secs/4);n.stop(t+secs*1.5);n.onended=()=>{for(const q of [n,give,wet])q.disconnect();w.drop(v);};}};
      all.add(s);return s;
    }
    frame(){
      /* from indoors it comes in by the way out, so it is brought forward: it is what says where outside is */
      const w=this.world,k=level.ambience*level.focus*(this.world.here.open?1:3);this.rain.frame();let i=0;this.turn++;
      for(const s of this.all){
        if(!s.fresh&&(this.turn+i++)%3)continue;
        const a=w.space.arrive(w.tree,{x:s.x,z:s.z,y:1.6}).air;
        if(s.room!==w.here){s.wet.disconnect();s.room=w.here;w.room(w.here).take({wait:s.wet},spotOf(w,w.here,null));}
        w.set(s.wet.gain,a?k*s.g*(w.here.open?.1:.3)*db(a.loss[0])/Math.max(1,a.len):0,s.fresh);
        w.aim(s.v,a&&{x:a.x,z:a.z},a?k*s.g*db(a.loss[0])/Math.max(1,a.len):0,a?a.loss:[0,0,0],0,s.fresh,a?.seen===false?1.2:s.y);s.fresh=false;
      }
    }
    end(){this.rain.stop(.4);}
  }
  /* When the rooms become lighter or go plain, that is written down, on this device only and nowhere else: the last twenty times,
     with the chapter, the place and why. Nobody is told while they play. */
  function note(what,why){try{const k='pbnight.sound',L=JSON.parse(localStorage.getItem(k)||'[]');L.push({when:new Date().toISOString(),version:document.querySelector('footer span')?.textContent.split(' · ')[1],what,why,chapter:PB.state?.scene,place:place?.name,room:world?.here?.echo,sound:PBHRTF.selected});localStorage.setItem(k,JSON.stringify(L.slice(-20)));}catch{}}
  const failed=error=>{if(speed)note('off',String(error?.message||error).slice(0,200));console.warn('Acoustic world:',error);PB.acoustics.failed=String(error?.message||error);leave();};
  const guard=fn=>(...a)=>{if(!world)return null;try{return fn(...a);}catch(error){failed(error);return null;}};

  /* the tank reverb runs in a worklet. Without it a tank is an ordinary long room */
  function prepare(ctx){
    if(!worklets.has(ctx)){
      const state={up:false};worklets.set(ctx,state);
      const url=new URL('pb3d/world-worklet.js',document.baseURI);
      state.ready=(async()=>{
        /* plays a whole room in one go. Without it the browser's own convolvers do, and it sounds the same */
        state.wasm=await fetch(new URL('pb3d/late.wasm',document.baseURI)).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
        /* and what makes two ears of a room kept by direction, which holds still as you turn (2.74) */
        state.turning=await PBWorld.turning(ctx);
        try{await ctx.audioWorklet.addModule(url);}
        catch{
          const text=await (await fetch(url)).text(),blob=URL.createObjectURL(new Blob([text],{type:'text/javascript'}));
          try{await ctx.audioWorklet.addModule(blob);}finally{URL.revokeObjectURL(blob);}
        }
        state.up=true;
      })().catch(()=>{});
    }
    return worklets.get(ctx);
  }
  /* Rooms that would be too loud in life as they were first drawn. They have been drawn again, with the walls and the things in
     them that such a place would have (places-ep2.json, under the same name with a 2), and ring for as long as that makes them. */
  const AGAIN={'bells-weight/well':{},
    'bells-passage/near':{},
    'bells-passage/far':{},
    'bells-passage/shaft':{},
    'crypt-chase/leg1':{},
    'crypt-chase/leg2':{},
    'crypt-chase/leg3':{},
    'crypt-chase/leg4':{},
    'crypt-door/exit':{},
    'crypt-door/behind':{},
    'crypt-gallery/drain':{},
    'crypt-gallery/sluice':{},
    'crypt-gallery/names':{},
    'ground-door metal 3.2 x 4.2 x 3.1':{},
    'ground-door metal 3.2 x 4.2 x 4.0':{},
    'ground-doors stone 3.0 x 3.2 x 2.3':{},
    'ground-doors metal 3.0 x 3.2 x 2.7':{},
    'nave-porch/lower':{},
    'nave-porch/chapel':{},
    'nave-patrol/nave':{},
    'nave-patrol/side':{},
    'nave-patrol/gallery':{},
    'School corridor':{high:4.2},
    'Fallen pump hall':{},
    'Relay landing':{},
    'Gallery 11':{},
    'The vault':{},
    'Pump floor':{},
    'Tower stair':{},
    'Narrow sluice walkway':{high:8},
    'Pump gallery':{high:7},
    /* and the older rooms that open straight onto those */
    'crypt-chase/leg0':{},'nave-porch/gate':{},'nave-porch/stair':{},'nave-porch/vestibule':{},'nave-patrol/stair':{},'Boiler house':{},'Site office':{},'Fallen passage':{},'Way out':{},'Iron stair':{},'Drain':{},'Gallery 5':{},'Gallery 2.4':{},'Under the street':{},'Narrow end':{},'Top of the stairs':{},'Foot of the tower':{},'Relay platform':{},'Buried schoolroom':{},'Low schoolroom':{},'Stone stairwell':{},'Music room':{},'Long classroom':{},'Swimming bath':{},'Records corridor':{},'Under the frame':{},'Water stair':{},'Overflow inspection passage':{},'Low service bay':{},'Low service bay 0.7':{},'ground-door stone 12.2 x 16.0 x 11.7':{},'ground-door stone 13.7 x 18.0 x 6.8':{},'ground-doors metal 15.0 x 11.0 x 12.0':{},'ground-doors metal 11.0 x 15.0 x 12.0':{},'ground-doors stone 11.0 x 15.0 x 12.0':{},'ground-doors stone 15.0 x 11.0 x 12.0':{},
    /* and the rooms you spend longest in */
    'crypt-gallery/water':{},'crypt-steps/landing':{},'Foot of the stairs':{},'Entrance passage':{},'Maintenance room':{},'Safe chamber':{},'Service calibration bay':{},'Service passage':{},'The way in':{},'Drain cistern':{},'Iron catwalk':{},'Pump galleries':{},'Submerged intake':{},'Arcade entrance':{},'Arcade stairs':{},'Machine workshop':{},"Slater's back room":{},'Slater’s main hall':{},'Covered walk':{},'East arch':{},'The pass desk':{},'The waiting bench':{},
    /* and the last few that made up their own: a cupboard behind one of three doors, and the niches up the tower */
    'ground-doors brick 1.5 x 1.4 x 2.2':{},'ground-doors metal 1.5 x 1.4 x 2.2':{},'ground-doors brick 1.4 x 1.5 x 2.2':{},'ground-doors metal 1.4 x 1.5 x 2.2':{},'Sheltered winch and radio niches':{},
    /* and the strongroom under the church, which rang like the church itself. It is low, and full of files on shelves */
    'Stone archive':{high:2.9},'ground-door stone 3.2 x 4.2 x 3.1':{}};
  const again=r=>{const n=AGAIN[r.echo];if(n){Object.assign(r,n);r.echo+=' (2)';delete r.secs;}return r;};
  /* Everything a place needs before anyone is in it. ready() does the slow part of it beforehand, a room at a time between frames. */
  let coming=null;
  /* Every room indoors should have a traced echo. One without is written down once, with what it takes to trace it, and
     pass8/replay.sh lists them all. Open air, tanks and dead rooms have none on purpose. */
  const own_=new Set;
  function untold(r){
    if(!r.echo||r.open||r.dead||r.tank||PBSpace.TOLD.size<100||PBSpace.TOLD.has(r.echo)||own_.has(r.echo))return;
    own_.add(r.echo);console.warn('NO TRACED ECHO: '+JSON.stringify({n:r.echo,x:r.x,z:r.z,high:r.high,wall:r.wall,floor:typeof r.floor==='string'?r.floor:'?',secs:r.secs}));
  }
  function plan(name,options){
    const made=PLACES[name](options);for(const [k,r] of Object.entries(made.world.rooms))r.echo??=/^ground-door/.test(name)?name+' '+r.wall+' '+[r.x[1]-r.x[0],r.z[1]-r.z[0],r.high].map(v=>v.toFixed(1)).join(' x '):name+(options?.far===true?'-far':'')+'/'+k;
    for(const r of Object.values(made.world.rooms)){again(r);untold(r);}
    const p={name,...made,map:options?.map,brief:options?.brief,key:options?.key,rain:options?.rain||0},up=prepare(PB.ctx).up;
    p.spec={...p.world,rooms:ringing(p.world.rooms,up),listener:{x:0,z:0,h:0}};p.up=up;return p;
  }
  /* The echoes traced through a detailed model of each place. Only the index is read here; each room's own come when it is got ready.
     A room with none, or whose file can't be had, makes up its own sound as before */
  let index=null;/* The rooms drawn again have a set of their own, which isn't in the public repository (tests/traced.py) */
  const traced=()=>index??=Promise.all([PBWorld.echoes('pb3d/echoes-ep2'),PBWorld.echoes('pb3d/echoes-ep2-life').catch(()=>console.info('the rooms drawn again have no traced echoes here'))]).catch(e=>{index=null;console.warn('Traced echoes:',e);});
  /* Which rooms' files are here. The engine keeps the 24 it was asked for last, and any its next map needs */
  const here=new Map(),listed=()=>PBSpace.TOLD;
  async function bring(rooms){
    const names=[...new Set(rooms.map(r=>r.echo).filter(n=>n&&listed().has(n)))];await PBWorld.bring(rooms);
    for(const n of names){here.delete(n);here.set(n,true);}
    for(const n of here.keys()){if(here.size<=24)break;if(!names.includes(n))here.delete(n);}
  }
  /* A map that grows while the chapter is played: fetch what its new rooms need before they are there */
  async function also(name,options){
    if(!PLACES[name]||!allowed(name.split('-')[0]))return;
    await traced();try{await bring(Object.values(plan(name,options).world.rooms));}catch(error){console.warn('Acoustic world, getting more ready:',error);}
  }
  /* a room that came without warning made up its own ring. Fetch its file, and build the place again with it */
  async function late(at){
    const rooms=Object.values(at.world.rooms),gone=rooms.filter(r=>r.echo&&listed().has(r.echo)&&!here.has(r.echo));if(!gone.length)return;
    console.warn('LATE ECHO:',at.name,gone.map(r=>r.echo).join(', '));
    await bring(rooms);if(place!==at||!world)return;
    try{const was=world;part(was);was.end();build();}catch(error){failed(error);}
  }
  async function ready(name,options){
    if(!PLACES[name]||!allowed(name.split('-')[0]))return;
    await traced();
    /* the filters for rooms kept by direction have a say in how a room is made. A slow phone isn't waited for long */
    await Promise.race([prepare(PB.ctx).ready,new Promise(r=>setTimeout(r,3000))]);
    try{const p=plan(name,options);await bring(Object.values(p.world.rooms));const stub={ctx:PB.ctx,push:PUSH,barriers:BARRIERS};await PBWorld.World.prototype.prepare.call(stub,p.spec,{rain:p.rain});
      coming={name,options,p,next:stub.next};}
    catch(error){coming=null;console.warn('Acoustic world, getting ready:',error);}
  }
  /* No room is louder than its walls would make it, and a bigger one rings for longer than a smaller one meant to sound like it.
     FREE is how far sound goes between walls in a room of the size its time was written for. */
  const FREE=t=>1.6+3.9*t;
  function plain(r){
    if(r.tank)return {...r,wet:1};if(r.open||r.dead||!r.x||!r.z)return r;
    const x=r.x[1]-r.x[0],z=r.z[1]-r.z[0],h=r.high,free=4*x*z*h/(2*x*z+2*(x+z)*h);
    return {...r,wet:1,...(r.secs?{secs:r.secs*clamp(Math.pow(free/FREE(r.secs),.5),.7,1.35)}:{})};
  }
  function ringing(rooms,ready){
    /* a tail is most of what a room costs, so none is drawn out past LONGEST seconds. It fades out rather than stopping */
    return Object.fromEntries(Object.entries(rooms).map(([k,r])=>[k,{longest:LONGEST,flutter:0,uneven:UNEVEN[r.wall]??1,...plain(r),...(r.tank&&!ready?{tank:null,secs:3}:{})}]));
  }
  function build(){
    if(place.up!==prepare(PB.ctx).up)Object.assign(place,{up:true,spec:{...place.world,rooms:ringing(place.world.rooms,true)}});
    states=new WeakMap();joined.clear();
    world=new Place(PB.ctx,PB.mixer.master,PUSH);
    const e=place.ear?place.ear():PB.me;
    if(place.next)world.next=place.next;place.next=null;
    place.spec.listener={x:e.x,z:e.z,h:e.h||0};world.load(place.spec);world.tick();
    if(place.rain&&globalThis.PBRain)world.shower=new Shower(world,place.rain);
    for(const s of PB.srcs)join(s,PB.ctx);
  }
  /* go into a place, or move to the next part of the same chapter. Says whether the new sound is on */
  function enter(name,options){
    const make=PLACES[name];
    if(!make||!allowed(name.split('-')[0])){leave();return false;}
    try{
      const was=world;
      if(was){part(was);was.end();}
      if(coming&&coming.name===name&&coming.options===options)place=Object.assign(coming.p,{next:coming.next});else place=plan(name,options);
      coming=null;build();
      if(!was)PB.classicRoom(false);
      late(place);
      return true;
    }catch(error){failed(error);return false;}
  }
  function part(from){for(const s of [...joined])end(s);world=from===world?null:world;}
  function leave(){
    if(!world&&!place)return;
    const was=world;world=null;place=null;
    for(const s of [...joined])end(s);
    try{was?.end();}catch{}
    PB.classicRoom(true);
    for(const s of PB.srcs)s.params?.delete(s.send?.gain);
  }

  /* Where a sound is in the world. Things fixed to the player's head are placed from the ears */
  function where(s){
    if(!s.fix)return s;
    if(place.where)return place.where(s);
    const e=world.ear,c=Math.cos(e.h),n=Math.sin(e.h);
    return {x:e.x+s.x*c-s.z*n,z:e.z+s.x*n+s.z*c,y:s.y};
  }
  const own=s=>s.mode==='self'||s.mode==='bed'||s.ownFoot||s.footResidue||s.fix&&Math.hypot(s.x,s.z)<1.2;
  const phone=s=>s.voiceRole==='ear'||(s.radio?s.fix:s.voiceRole==='tape');   /* in your ear. A radio on a guard's belt, or a machine that talks, is a thing in the room */
  /* How strong a sound is a metre away. That is one number for as long as it lasts: from there it falls off as sound does, by
     half for every doubling, and the room gets the same number. `ref` says what kind of thing it is, a small one or one that
     carries, and is set so that at four metres each is as loud as it was before. */
  /* Everything at once is a good 6 dB louder at life's settings, because what is close is as loud as it would be. So the whole
     lot is turned down together: otherwise the last stage, which only rounds off peaks, would flatten near and far alike. */
  const LOUD=.47;
  function strength(s,len=1,lost=1){
    let k=LOUD*4*s.ref/(s.ref+3);
    /* people raise their voice to whoever is far off, up to a shout, and so does whatever has to be found */
    if(s.voiceRole&&(s.voiceLane==='script'||s.voiceLane==='hint'||s.priority==='critical')||s.guided>0)k*=clamp(Math.pow(Math.max(1,len/4)/Math.max(.25,lost),.8),1,s.voiceRole?4:2.5);
    /* and lower it for whoever is close, by about 1.8 dB for every halving of the way (Pelegrin-Garcia and others 2011, JASA 129, 1981) */
    if(s.voiceRole)k*=Math.pow(clamp(len/4,.125,1),.3);
    return s.power=k;
  }
  /* what has no way through the world: things on you, in your hand or fixed to your head */
  const plainly=(s,d)=>(s.power??strength(s,d))/Math.max(.5,d);
  let shadeOf=null;
  function shade(q,y,loss,corner){
    if(!shadeOf){const still=world.play(world.ctx.createBuffer(1,64,world.ctx.sampleRate),{x:world.ear.x,z:world.ear.z,g:0});shadeOf=Object.getPrototypeOf(still).shade;still.end();}
    const it={x:q.x,z:q.z,y};shadeOf.call(it,loss,corner||it,world);
  }
  /* the way in for one sound: where it seems to come from, how far it came, what was lost */
  const hear=guard(s=>{
    if(own(s)||phone(s)||place.direct?.(s))return null;
    const q=where(s),p=Object.assign(s.way3d||={},{x:q.x,z:q.z,y:1.6,storey:s.storey||undefined,impact:!!s.impact});   /* the same object every time: the engine keeps which way round it chose on it */
    let a=world.space.arrive(world.tree,p);
    /* somebody to walk towards is heard from the way there, not through the wall he happens to be behind */
    if(s.guide)a=world.space.lead(world.tree,p,a);
    const st=state(s),near=len=>1/Math.max(.5,len);
    /* a bell overhead is as far off as it hangs, and not as far as the floor under it */
    const far=path=>{const l=path.gain??path.len;return path===a.air&&path.seen!==false&&!s.storey&&s.y?Math.hypot(l,s.y):l;};
    let best=null,most=0;
    for(const [kind,path] of [['air',a.air],['wall',a.wall],...a.more.map(m=>['more',m])]){
      if(!path)continue;
      const loss=[...path.loss];
      const g=db(Math.max(0,(loss[0]+loss[1])/2))*near(far(path))*(st.kind===kind?1.35:1);
      if(!best||g>most){best={kind,path,loss};most=g;}
    }
    if(!best)return null;
    /* and what somebody standing in between takes off its treble (2.68), worked out by the engine */
    if(best.kind==='air'&&world.people?.length&&!s.storey)shade(q,1.6+(s.y||0),best.loss,a.air.seen===false?a.air:null);
    st.kind=best.kind;st.at=a;st.loss=best.loss;
    const {path,loss}=best,e=world.ear,dx=path.x-e.x,dz=path.z-e.z,c=Math.cos(e.h),n=Math.sin(e.h);
    const r=dx*c+dz*n,f=dx*n-dz*c;
    if(s.power===undefined)strength(s,far(path),db(Math.max(0,loss[0])));
    return {r,f,d:Math.hypot(r,f),a:Math.atan2(r,f),len:far(path),g:db(Math.max(0,loss[0]))*s.power*near(far(path)),
      /* open air dulls a sound gently, the way the rest of the game has it. Corners, doors and walls do the rest */
      cut:cutoff([loss[0],0,Math.max(loss[0],loss[2])]),
      y:s.storey?(path.y??1.6)-1.6:s.y*(path.seen===false?.4:1)};
  });

  function state(s){
    let st=states.get(s);
    if(!st||st.input!==s.input){if(st)end(s);st={input:s.input,sends:new Map()};states.set(s,st);}
    return st;
  }
  /* A room has four starts, two of them from close by and two from far off, and one end. A sound goes into all of it, and
     which starts it is heard through follows from where it is and how far it came. The sum is the engine's own. */
  let spotSum=null;
  function spotOf(w,room,q){
    if(!spotSum){const still=w.play(w.ctx.createBuffer(1,64,w.ctx.sampleRate),{x:w.ear.x,z:w.ear.z,g:0});spotSum=Object.getPrototypeOf(still).spot;still.end();}
    return spotSum.call({w,mine:q?undefined:{},x:q?.x,z:q?.z,now:{air:{len:q?.len}}},room);
  }
  /* What sounds all ways, not like a mouth: feet, bells, water, engines, things that fall or are worked by hand. The room gets
     all of its treble. Never voices, whistles, radios, or anything that comes out of a horn. */
  const ROUND=/^(ball|bell|bolt_|boot|bump|cab|cart_|chain|chapel_(drops|key|slide|tap)|chime|cistern_|clang|clerk_bell|clunk|coat_|coins|crash|cylinder_|desk_|door|drip|duel_(clang|drop|draw|set|rattle)|ep_(bell|clockwork|cross|factory|flood|hatch|platform|rail|shutter|train|valve|water)|fall|fire|fountain|glass|grab|grate|intake|key_|last_(glass|water|case|shift)|lesson_door|lw_(creak|drip|grit|throw|vault)|medicine|ns3_(correction|flag|screen|shutter|wheel)|ns4_|ns5_|ns_(pipe|pump|rope)|pail_|pass_|pawl|pebble|pie_|ping|pipe_|platform_step|quad|queue_b|roller_|roof_|safe_|slap|sole_|st_|step|tick|timber|tin_|toolbox|tower_(brake|flag|knock|panel|pull|scrape)|tray_|valve_|ward_|warden_|worker_knock|works_)/;
  const isRound=s=>!s.voiceRole&&!s.radio&&s.mode!=='bed'&&(!!s.ownFoot||ROUND.test(s.asset||s.n));
  /* the engine's own figures (`sent` in world.js): a made-up ring, a traced one, and a traced one whose bass is its own (2.62) */
  function into(s,st,room){
    const from=st.notes?.main||s.input;if(!isRound(s))return from;
    const c=world.ctx,told=!!room?.real&&PBSpace.TOLD.has(room.echo),k=told?PBSpace.bassy(room)?'deep':'told':'made',all=st.whole||={};
    if(!all[k]){
      const g=held(c.createGain()),f=slow(held(c.createBiquadFilter()));f.type='highshelf';f.frequency.value=told?3440:2500;f.gain.value=told?3.73:4.2;g.gain.value=told?1.027:1.1;from.connect(g);
      const b=k==='deep'?slow(held(c.createBiquadFilter())):null;if(b){b.type='lowshelf';b.frequency.value=426;b.gain.value=-2.36;g.connect(b);b.connect(f);}else g.connect(f);
      all[k]={f,g,b};
    }
    return all[k].f;
  }
  /* Below its limit a room answers in separate notes, each strong in some places and gone in others, so the bass changes as you
     walk about. The engine plays them (`split` and `deep` in world.js), and everything else takes only what is above. Both are
     worked out by the engine's own sums, on an object that stands in for one of its sounds. */
  let voiceSum=null;
  function notes(s,st){
    if(st.notes!==undefined)return st.notes;
    st.notes=null;
    if(!world.low||world.light||!s.lp||s.mode==='bed'||s.mode==='self'||s.mode==='music'||phone(s))return null;
    if(!voiceSum){const still=world.play(world.ctx.createBuffer(1,64,world.ctx.sampleRate),{x:world.ear.x,z:world.ear.z,g:0});voiceSum=Object.getPrototypeOf(still);still.end();}
    const it={w:world,level:s.input,wet:1,echo:1,y:1.6,lp:s.lp},main=voiceSum.split.call(it);
    if(!it.halves)return null;
    it.main=main;main.connect(s.lp);s.input.disconnect(s.lp);joined.add(s);
    return st.notes=it;
  }
  function unnote(s,st){
    const it=st.notes;st.notes=undefined;if(!it)return;
    /* the sound may go on without us, as when the place is left: then it is whole again */
    if(!s.dead&&s.input===it.level&&s.lp===it.lp)try{it.level.connect(it.lp);}catch{}
    const o=it.halves;for(const n of [o.pass,o.cuts?.[0],o.cuts?.[2]])if(n)try{it.level.disconnect(n);}catch{}
    voiceSum.unsplit.call(it);try{it.main.disconnect();}catch{}
  }
  function strike(s,st,g,q,snap){
    const it=notes(s,st);if(!it)return;
    /* listening hard to one side is not something a room does: it works on the sound as it was */
    if(!q||PB.zoom>.05)g=0;
    if(q)it.y=s.ownFoot||s.footResidue?.1:Math.max(.05,1.6+(s.y||0));
    voiceSum.deep.call(it,g,q||world.ear,snap);
  }
  function feed(s,st,room,g,cut,snap){
    let send=st.sends.get(room);
    if(!send){
      if(g<8e-4)return;
      send=held(world.ctx.createGain());send.gain.value=0;
      const lp=send.lp=slow(held(world.ctx.createBiquadFilter()));lp.type='lowpass';lp.Q.value=-3;lp.frequency.value=20000;
      send.from=into(s,st,room);send.from.connect(lp);lp.connect(send);send.wait=send;const q=placeOf(s,st);send.mine=!q;world.room(room).rouse();world.room(room).take(send,spotOf(world,room,q),send.mine,s.s?.buffer?.numberOfChannels===1);
      st.sends.set(room,send);joined.add(s);snap=true;
    }
    world.set(send.gain,g,snap);world.set(send.lp.frequency,cut,snap);
    if(send.spot&&(g>8e-4||snap)){
      const q=placeOf(s,st),at=spotOf(world,room,q),put=(a,p,i)=>{world.set(a.gain,at[2*i],snap);world.set(p.pan,at[2*i+1],snap);};
      send.spot.forEach(([a,p],i)=>put(a,p,i));for(const [a,p,i] of send.also||[])put(a,p,i);
      /* what stands about the spot answers first: more in a corner, less in the open. Not for what has no spot: steady sounds and the phone */
      if(send.said)world.room(room).tell(send,0,send.whose&&!send.whole?at.slice(0,2):at,snap);
      if((send.near||send.said)&&s.mode!=='bed'&&!phone(s)&&(q||send.mine)){const o=q||world.ear;world.room(room).stand(send,o.x,o.z,q?q.len??7:0,snap);}
    }
    /* told all of that before it starts: only then does the room's player get its wire */
    if(send.standing)world.room(room).seat(send);
  }
  /* where it is, and how far it came. Nothing for what goes with you */
  const placeOf=(s,st)=>{if(own(s)||phone(s)||!st.at)return null;const q=where(s);return {x:q.x,z:q.z,len:(st.at.air||st.at.wall)?.len};};
  /* how loudly a sound sets off the rooms: as loudly as it is a metre away. Stands in for the engine's single shared reverb */
  function send(s,device,snap=false){
    if(!world||device!==world.ctx||s.dead||s.stopping||s.routeFrom)return !!world;
    try{
      if(s.mode==='music'||!s.input)return true;
      /* a bed was recorded with its own room round it. Clothes and breath are a hand's breadth or two from your ears */
      const st=state(s),here=world.here;
      if(s.pan?.echo)world.set(s.pan.echo,here?.soft??1,snap);
      let g=s.g*s.trim*(s.duck??1)*(s.power??strength(s,s.fix?Math.hypot(s.x,s.z):4));
      const whole=phone(s)?0:g*(s.placeGain??1)*(s.mode==='world'||s.voiceLane==='ambient'?level.ambience*level.focus:1);   /* for the room's notes, which are the sound itself as well as its echo */
      if(phone(s))g*=.04;
      else if(s.voiceLane&&s.voiceLane!=='ambient')g*=1-.42*level.clarity;
      if(s.mode==='world'||s.mode==='bed'||s.voiceLane==='ambient')g*=level.ambience*level.focus;
      if(own(s)||phone(s)||place.direct?.(s)||!st.at){
        strike(s,st,whole,place.direct?.(s)||s.storey?null:s.ownFoot||s.footResidue?world.ear:s.fix?where(s):null,snap);
        feed(s,st,here,s.mode==='bed'?0:s.mode==='self'?g*.3/s.power:g,20000,snap);
        if(own(s))mirrors(s,st,s.mode==='self'?g*.3/s.power:g,null,snap);
        for(const room of st.sends.keys())if(room!==here)feed(s,st,room,0,20000);
        return true;
      }
      const a=st.at,home=a.home;
      strike(s,st,whole,home===a.here&&a.air&&!s.storey?where(s):null,snap);
      /* what comes from a mouth, or a horn, goes mostly forwards, so the room gets less of it than of what sounds all ways (2.71) */
      const sent=!isRound(s)&&(home.own_out??home.out)===PBSpace.OUT?g*.84:g;
      {const p=a.air;if(p)mirrors(s,st,home===a.here||p.seen!==false?g*db(Math.max(0,(p.loss[0]+p.loss[1])/2))*(p.seen===false?Math.min(1,1/Math.max(1,p.len-Math.hypot(p.x-world.ear.x,p.z-world.ear.z))):1):0,p.seen===false?p:where(s),snap);}
      const inside=home===a.here||world.shares.get(home)>0||world.spill(home)||a.into>1e-3;
      feed(s,st,home,inside?sent*a.far:0,20000,snap);
      /* the room you are in rings with what got through to it, not with what was said */
      if(home!==a.here){const shut=[0,1,2].map(i=>(a.air?.doors||[]).reduce((u,d)=>u+d.loss[i],0));   /* what comes through a doorway comes every way, so a corner takes nothing from it and only a shut door does */
        const least=Math.max(0,Math.min(shut[0],shut[1]));st.passed={by:db(least)/db(shut[1]),dull:shut[2]-shut[1],much:(g*a.far)**2,home};
        if(snap&&world.space.doors.length)world.ensureCoupled(home,{...told(s,st),ended:false});
        /* where the engine already lets the ring of the room it is in through to here, only what comes straight in is added */
        feed(s,st,a.here,sent*a.far*(world.isCoupled(home,a.here)?a.intoDirect??0:a.into)*db(Math.max(0,Math.min(shut[0],shut[1]))),cutoff(shut),snap);}
      for(const room of st.sends.keys())if(room!==home&&room!==a.here)feed(s,st,room,0,20000);
    }catch(error){failed(error);}
    return !!world;
  }
  /* The first echo off each wall, the floor and the ceiling, each as a copy of the sound from where the mirror would show it.
     g is how strong the sound is a metre off, q where it comes from. "Our own 3D sound" makes them itself, and is only told
     which walls are really there. */
  let bounceOf=null;
  function mirrors(s,st,g,q,snap){
    const w=world,mine=own(s),p=mine?w.ear:q;
    if(!bounceOf){const still=w.play(w.ctx.createBuffer(1,64,w.ctx.sampleRate),{x:w.ear.x,z:w.ear.z,g:0});bounceOf=Object.getPrototypeOf(still).bounce;still.end();}
    if(!p||s.mode==='bed'||phone(s))return;
    const y=mine?.1:Math.max(.05,1.6+(s.storey?0:s.y||0)),v=w.surfaces,ours=w.pb3d();
    if(st.pan!==s.pan){st.pan=s.pan;st.v={pan:ours&&s.pan?.sides?s.pan:{sides:a=>st.sides=a}};}
    /* a mouth throws its treble forwards, so the walls get less of a voice's (2.55). Everything else sounds all ways */
    const it={w,face:()=>null,round:!s.voiceRole,x:p.x,z:p.z,y};bounceOf.call(it,st.v,mine?w.ear:it);
    if(ours||!v||w.light){if(st.mirror)for(const m of st.mirror)w.set(m.g.gain,0);return;}
    if(!st.mirror){
      if(g<.02)return;
      const c=w.ctx;st.mirror=[...Array(6)].map(()=>{const d=held(c.createDelay(.4)),lp=slow(held(c.createBiquadFilter())),m={d,lp,g:held(c.createGain()),to:new Map()};
        lp.type='highshelf';lp.frequency.value=2200;m.g.gain.value=0;(st.notes?.main||s.input).connect(d);d.connect(lp);lp.connect(m.g);return m;});snap=true;joined.add(s);
    }
    const e=w.ear,cos=Math.cos(e.h),sin=Math.sin(e.h),dx=p.x-e.x,dz=p.z-e.z,dy=y-(e.y??1.6),D=mine?Math.abs(dy):Math.hypot(dx,dz,dy),S=w.sides||[['x',-1],['x',1],['z',-1],['z',1]].map(([ax,k],i)=>({ax,at:e[ax]+k*v[i]})),high=w.here.high,ring=w.ring();
    st.mirror.forEach((m,i)=>{
      let x=dx,h=dy,z=dz;
      if(i<4){const o=S[i];if(o.ax==='x')x=2*o.at-p.x-e.x;else z=2*o.at-p.z-e.z;}else h=(i===4?2*high-y:-y)-(e.y??1.6);
      const L=Math.max(.5,Math.hypot(x,z,h)),k=c=>v[6+3*i+c]*(st.sides?.[3*i+c]??1),mid=k(1),amp=g*mid/L;
      w.set(m.g.gain,L-D>120?0:amp,snap);if(amp<1e-4)return;
      w.set(m.d.delayTime,Math.min(.39,Math.max(0,(L-D)/343)),snap);w.set(m.lp.gain,Math.max(-18,20*Math.log10(Math.max(.05,k(2)/Math.max(1e-3,mid)))),snap);
      const t=((Math.atan2(cos*x+sin*z,sin*x-cos*z)/(Math.PI/4))%8+8)%8,a=Math.floor(t)%8,u=t-Math.floor(t),want=new Map([[a,Math.cos(u*Math.PI/2)],[(a+1)%8,Math.sin(u*Math.PI/2)]]);
      for(const j of new Set([...m.to.keys(),...want.keys()])){let n=m.to.get(j);const to=want.get(j)||0;
        if(!n){if(to<.02)continue;n=held(w.ctx.createGain());n.gain.value=0;m.g.connect(n);n.connect(ring[j]);m.to.set(j,n);w.set(n.gain,to,snap);}else w.set(n.gain,to,snap);}
    });
  }
  function unmirror(st){for(const m of st.mirror||[]){try{(st.notes?.main||st.input).disconnect(m.d);}catch{}for(const n of [m.d,m.lp,m.g,...m.to.values()])n.disconnect();}st.mirror=null;}
  const join=(s,device)=>{if(world)send(s,device,true);};
  function end(s){
    const st=states.get(s);joined.delete(s);if(!st)return;states.delete(s);
    if(s.pan?.echo&&!s.dead&&world)world.set(s.pan.echo,1);
    for(const gain of st.sends.values()){try{gain.from.disconnect(gain.lp);}catch{}gain.lp.disconnect();gain.disconnect();gain.spot?.forEach(l=>l.forEach(n=>n.disconnect()));}
    unmirror(st);
    for(const {f,g,b} of Object.values(st.whole||{})){try{(st.notes?.main||st.input).disconnect(g);}catch{}g.disconnect();b?.disconnect();f.disconnect();}
    unnote(s,st);
  }
  function quiet(s,secs){
    if(!world)return;
    const low=states.get(s)?.notes?.halves.low;if(low){const t=world.ctx.currentTime;low.gain.cancelScheduledValues(t);low.gain.setTargetAtTime(0,t,Math.max(.003,secs/3));low.gain.want=0;}
    for(const gain of states.get(s)?.sends.values()||[]){const t=world.ctx.currentTime;gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,Math.max(.003,secs/3));gain.gain.want=0;}
  }
  /* 30 times a second, before the sounds are placed */
  const frame=guard(mix=>{
    /* a place that came with its map ends when the game puts the map away */
    if(place.over||place.map&&PB.map!==place.map){leave();return true;}
    level=mix;world.people=PB.people?.()||null;world.tick();
    for(const s of PB.srcs)if(s.mode==='self'||s.mode==='bed')send(s,world.ctx);
    return true;
  });
  /* the phone gave the game a new audio device: build the same place on it */
  const rebuild=()=>{if(!place)return;try{world=null;build();}catch(error){failed(error);}};

  /* ---- the places. Metres, as the chapters use them: x right, north is -z ---- */
  /* How long a room rings, in seconds, as it is heard. world.js stretches long rooms and shortens short ones, so this
     works backwards from the answer. Keep the sizes well apart: nobody can tell 5 seconds from 6. */
  const rings=t=>t;
  const across=(a,b,x,z,w,way='x',more={})=>({a,b,x,z,w,across:way,...more});
  /* Any stretch made of plain rectangles and named zones, which is how quietCrossing and walkTo describe theirs. Each zone
     becomes a room, with an opening wherever two of them meet. Walls are guessed from the floor and how bright the zone is
     meant to be; a zone can say better with wall, high, open or dead. */
  function ground({rects,zones:named}){
    const C=.5,inside=(x,z)=>rects.some(([a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d),first=(x,z)=>inside(x,z)?named.findIndex(q=>q.test(x,z)):-1;
    const zones=apart(rects,named,first,C),at=(x,z)=>inside(x,z)?zones.findIndex(q=>q.test(x,z)):-1;
    const lo=[0,2].map(i=>Math.min(...rects.map(q=>q[i]))),hi=[1,3].map(i=>Math.max(...rects.map(q=>q[i])));
    const box=zones.map(()=>null),gaps=new Map();
    for(let x=lo[0]+C/2;x<hi[0];x+=C)for(let z=lo[1]+C/2;z<hi[1];z+=C){
      const a=at(x,z);if(a<0)continue;
      const b=box[a]||=[x,x,z,z];b[0]=Math.min(b[0],x);b[1]=Math.max(b[1],x);b[2]=Math.min(b[2],z);b[3]=Math.max(b[3],z);
      for(const [dx,dz,way] of [[C,0,'z'],[0,C,'x']]){
        const o=at(x+dx,z+dz);if(o<0||o===a)continue;
        const key=[Math.min(a,o),Math.max(a,o),way].join();if(!gaps.has(key))gaps.set(key,[]);gaps.get(key).push([x+dx/2,z+dz/2]);}
    }
    const FLOOR={stone:'stone',wood:'wood',metal:'metal',wet:'water',grit:'grit',soft:'carpet'};
    const rooms={},doors=[];
    zones.forEach((q,i)=>{if(!box[i])return;const [secs,wet,dark]=q.room,[a,b,c,d]=box[i];
      rooms['r'+i]={/* the traced echo made for this place, by its name */echo:q.name==='here'?`${q.room} | ${(rects[0][1]-rects[0][0]).toFixed(1)} by ${(rects[0][3]-rects[0][2]).toFixed(1)}`:q.name==='Gallery'?'Gallery '+q.high:/* three names are used for two places each, and the second is not at all like the first */{'Low service bay':.7,'Covered ticket bay':.34,'Records corridor':.28}[q.name]===q.room?.[0]?q.name+' '+q.room[0]:q.name,test:q.test,x:[a-C/2,b+C/2],z:[c-C/2,d+C/2],high:q.high||clamp(secs*4.5,2.2,16),floor:FLOOR[q.surface]||'stone',
        wall:q.wall||(q.surface==='soft'?'cloth':q.surface==='metal'||q.surface==='wood'?q.surface:dark<1700?'earth':dark<2200?'brick':'stone'),
        ...(q.trees?{trees:q.trees}:{}),...(q.surfaceOf?{floor:q.surfaceOf}:{}),...(q.open?{open:q.open}:q.tank?{tank:q.tank,wet:.3}:q.dead||wet<.03?{dead:true}:{secs:rings(secs),wet:clamp(Math.sqrt(wet/.36),.5,1.3)})};});
    for(const [key,points] of gaps){const [a,b,way]=key.split(','),n=points.length,mid=i=>points.reduce((t,p)=>t+p[i],0)/n;
      if(rooms['r'+a]&&rooms['r'+b])doors.push(across('r'+a,'r'+b,mid(0),mid(1),n*C,way));}
    return {world:{cover:rects,rooms,doors}};
  }
  /* One name can cover two places that don't touch, such as a bay on each side of a hall. Each is a room of its own. */
  function apart(rects,zones,first,C){
    const lo=[0,2].map(i=>Math.min(...rects.map(q=>q[i]))),hi=[1,3].map(i=>Math.max(...rects.map(q=>q[i]))),nx=Math.ceil((hi[0]-lo[0])/C),nz=Math.ceil((hi[1]-lo[1])/C);
    const kind=new Int16Array(nx*nz),piece=new Int16Array(nx*nz).fill(-1),pieces=zones.map(()=>[]);
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)kind[i*nz+j]=first(lo[0]+(i+.5)*C,lo[1]+(j+.5)*C);
    for(let s=0;s<kind.length;s++){
      if(kind[s]<0||piece[s]>=0)continue;
      const k=kind[s],id=pieces[k].length,todo=[s];let n=0;piece[s]=id;
      while(todo.length){const c=todo.pop(),i=Math.floor(c/nz),j=c%nz;n++;
        for(const [a,b] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]])if(a>=0&&a<nx&&b>=0&&b<nz){const q=a*nz+b;if(kind[q]===k&&piece[q]<0){piece[q]=id;todo.push(q);}}}
      pieces[k].push(n);
    }
    const cell=(x,z)=>{const i=Math.floor((x-lo[0])/C),j=Math.floor((z-lo[1])/C);return i<0||j<0||i>=nx||j>=nz?-1:i*nz+j;};
    return zones.flatMap((q,k)=>{
      const big=pieces[k].map((n,id)=>[n,id]).filter(([n])=>n*C*C>=1.5).sort((a,b)=>b[0]-a[0]);   // slivers along an edge belong to the largest
      if(big.length<2)return [q];
      return [...big.slice(1).map(([,id])=>({...q,test:(x,z)=>{const c=cell(x,z);return c>=0&&kind[c]===k&&piece[c]===id;}})),q];
    });
  }
  const PLACES={
    'ground-map':ground,
    /* the patrol road: a long street with a wall along each side, and a gap in the far one that leads on */
    'ground-road':()=>({world:{rooms:{
      road:{x:[-62,62],z:[-11.4,2.6],high:9,wall:'brick',floor:'grit',open:'street'},
      on:{x:[-14,14],z:[-42,-11.4],high:7,wall:'brick',floor:'stone',open:'courtyard'}},
      doors:[across('road','on',0,-11.4,7)]}}),
    /* a lobby with a shut door left, ahead and right, for threeDoors */
    'ground-doors':({room,surface='stone',mat='wood',behind})=>{
      const box=([secs,wet,dark],x,z,s,lift=1)=>({x,z,high:clamp(secs*4.5,2.2,12),wall:s==='metal'?'metal':dark<2200?'brick':'stone',floor:s,secs:rings(secs),wet:clamp(Math.sqrt(wet/.36),.5,1.3)*lift}),B=1.5;
      const LIFT=2.6;   // How big the room beyond is has to carry through one doorway
      const rooms={here:box(room,[-B,B],[-B,1.7],surface)},doors=[];
      behind.forEach((q,i)=>{const d=q.deep,v=q.wide;
        rooms['b'+i]=i===1?box(q.room,[-v/2,v/2],[-B-d,-B],surface,LIFT):box(q.room,i?[B,B+d]:[-B-d,-B],[-.8,v-.8],surface,LIFT);
        doors.push({id:'d'+i,a:'here',b:'b'+i,x:i===1?0:i?B:-B,z:i===1?-B:.2,w:2,...(i===1?{}:{across:'z'}),kind:'door',open:0,mat});});
      return {world:{rooms,doors}};
    },
    /* two rooms and the door between them, for easeDoor */
    'ground-door':({near,far,mat='metal'})=>{
      const room=(q,x,z)=>{const [secs,wet,dark]=q.room;return {x,z,high:q.high||clamp(secs*4.5,2.4,16),wall:q.wall||(q.surface==='soft'?'cloth':q.surface==='metal'||q.surface==='wood'?q.surface:dark<2200?'brick':'stone'),
        floor:q.surface||'stone',secs:rings(secs),wet:clamp(Math.sqrt(wet/.36),.5,1.3)};},deep=far.deep||14;
      return {world:{rooms:{near:room(near,[-1.6,1.6],[-1.15,3]),far:room(far,[-deep*.38,deep*.38],[-1.35-deep,-1.35])},
        doors:[{id:'way',a:'near',b:'far',x:0,z:-1.25,w:1.3,kind:'door',open:0,mat}]}};
    },
    /* the Lantern House before the gate: rects is the chapter's own walkable map */
    'nave-porch':({rects})=>({world:{cover:rects,
      rooms:{
        lower:{test:(x,z)=>x<-7&&z<-10,x:[-15,-8],z:[-26,-10],high:2,wall:'brick',floor:'wood'},
        stair:{test:x=>x<-4,x:[-13,-4],z:[-10,-4],high:3.2,wall:'wood',floor:'wood',full:.1},
        /* a small domed chapel. What is said at the grille lands across the middle of it */
        chapel:{test:(x,z)=>x>4&&z>-12.2,x:[4,13],z:[-12,-5],high:9,wall:'stone',floor:'stone',secs:rings(2.7)},
        gate:{test:(x,z)=>z<-10.5,x:[-7,7],z:[-19,-10.5],high:15,wall:'stone',floor:'stone',secs:rings(4),wet:1.25},
        vestibule:{test:()=>true,x:[-4,4],z:[-10.5,5],high:5,wall:'stone',floor:'stone',secs:rings(1.6)}},
      doors:[across('gate','vestibule',0,-10.5,8),across('chapel','vestibule',4,-8,5,'z'),across('stair','vestibule',-4,-7,6,'z'),
        across('lower','stair',-10,-10,4),across('gate','chapel',5.5,-12.2,3)],
      domes:[{x:7.6,z:-8.6,r:4.5,spot:.8}]}}),
    /* the wardens' patrol: four rooms in a row, with pillars down the nave */
    'nave-patrol':()=>({
      /* the hum high in the roof hangs over the whole building, walls or not */
      direct:s=>s.n==='lw_church',
      world:{
      rooms:{
        gallery:{x:[-7,7],z:[-14,5],high:3.4,wall:'wood',floor:'stone',full:.05},
        nave:{x:[-9,9],z:[-35,-14],high:17,wall:'stone',floor:'stone',secs:rings(5.5),wet:2,longest:4.4},
        side:{x:[-9,13],z:[-49,-35],high:7,wall:'stone',floor:'stone',secs:rings(2.5)},
        stair:{x:[-10,7],z:[-62,-49],high:3,wall:'wood',floor:'wood',full:.12}},
      doors:[{id:'gallery',a:'gallery',b:'nave',x:0,z:-14,w:3},{id:'side',a:'nave',b:'side',x:1.2,z:-35,w:3.4},{id:'stair',a:'side',b:'stair',x:4,z:-49,w:3}],
      props:[-18,-23,-28,-33].flatMap(z=>[{x:-3.3,z,w:1.2,high:16,mat:'stone'},{x:3.3,z,w:1.2,high:16,mat:'stone'}])}}),

    /* the crypt's upper gallery. The dry conduit behind the sluice has no echo at all */
    'crypt-gallery':({rects})=>({world:{cover:rects,
      rooms:{
        conduit:{test:(x,z)=>x<-4.8&&z<-6.2,x:[-19.7,-4.8],z:[-12.5,-9],high:1.7,wall:'earth',floor:'grit',dead:true},
        sluice:{test:x=>x<-15.8,x:[-20,-15.8],z:[-4.8,3],high:3,wall:'metal',floor:'metal',secs:1.1},
        alcove:{test:x=>x<-7,x:[-14,-8],z:[-3.5,4],high:2,wall:'cloth',floor:'earth',roof:'brick'},
        drain:{test:(x,z)=>x>7&&z<-5.8,x:[7,11],z:[-11,-5.8],high:3.4,wall:'tile',floor:'water',secs:rings(1.5),wet:1.2},
        names:{test:x=>x>8,x:[8,14],z:[-5.8,3],high:8,wall:'stone',floor:'water',secs:rings(2.4)},
        water:{test:()=>true,x:[-4.5,4.5],z:[-12,5],high:3,wall:'brick',floor:'water',secs:.85}},
      doors:[across('alcove','water',-7,.2,4,'z'),across('sluice','alcove',-15.8,.2,4,'z'),across('names','water',8,-2,4,'z'),
        across('drain','names',10.5,-5.8,3),across('drain','water',7,-9,3,'z'),across('conduit','water',-4.8,-10.5,2.9,'z'),across('conduit','sluice',-18,-6.2,3.4)]}}),
    /* the step lesson, at the foot of the gallery */
    'crypt-steps':()=>({world:{rooms:{landing:{x:[-4.5,4.5],z:[-9,5],high:3,wall:'brick',floor:'water',secs:.85}}}}),
    /* the cistern: a drowned tank that keeps every sound for seconds. The player moves through it, so the ears do too */
    'crypt-cistern':({moved})=>({ear:()=>({x:0,z:-moved(),h:0}),world:{
      rooms:{cistern:{x:[-8,8],z:[-26,6],high:7,wall:'stone',floor:'water',tank:[7,3.6,.7],wet:.42}}}}),
    /* the run: five stretches joined at corners, laid out from the turns this playthrough picked */
    'crypt-chase':({sides,lengths,leg,step})=>{
      const kinds=[
        {wide:7,high:7,wall:'stone',floor:'water',secs:rings(1.9)},
        {wide:2.4,high:2,wall:'brick',floor:'water'},
        {wide:8,high:8,wall:'tile',floor:'water',secs:rings(3)},
        {wide:2.4,high:1.9,wall:'metal',floor:'metal'},
        {wide:3.4,high:3,wall:'stone',floor:'stone'}];
      const rooms={},doors=[],legs=[];let x=0,z=0,h=0;
      lengths.forEach((count,i)=>{
        const long=count*STRIDE+(i?0:14),k=kinds[i],dx=Math.round(Math.sin(h)),dz=-Math.round(Math.cos(h)),half=k.wide/2;
        const start={x:x-dx*(i?0:14),z:z-dz*(i?0:14)},end={x:start.x+dx*long,z:start.z+dz*long};
        legs.push({x,z,h,dx,dz,long:count*STRIDE});
        /* each stretch runs on past its corner by half the width of the next, so the opening is in the side wall */
        const over=i<4?Math.min(1.4,kinds[i+1].wide/2+.2):1.5;
        const tip={x:end.x+dx*over,z:end.z+dz*over};
        rooms['leg'+i]={x:dx?[start.x,tip.x]:[x-half,x+half],z:dz?[start.z,tip.z]:[z-half,z+half],high:k.high,wall:k.wall,floor:k.floor,secs:k.secs};
        if(i<4){
          const side=sides[i],nx=-dz*side,nz=dx*side; /* right of (dx,dz) is (-dz,dx) */
          const mouth={x:end.x+nx*half,z:end.z+nz*half};
          doors.push({id:'corner'+i,a:'leg'+i,b:'leg'+(i+1),x:mouth.x,z:mouth.z,w:Math.min(2,kinds[i+1].wide-.2)});
          x=mouth.x+nx*.2;z=mouth.z+nz*.2;h+=side*Math.PI/2;
        }
      });
      const at=(i,m)=>({x:legs[i].x+legs[i].dx*m,z:legs[i].z+legs[i].dz*m});
      return {legs,at,ear:()=>({...at(leg(),step()*STRIDE+.2),h:legs[leg()].h}),world:{rooms,doors},
        /* the draught is the way out, and the one thing that must never be in doubt */
        direct:s=>s.n==='draft',
        /* whoever is behind you is behind you along the way you came, so a corner hides them */
        where(s){
          const i=leg(),m=step()*STRIDE+.2-s.z;
          const [n,far]=m<0&&i?[i-1,legs[i-1].long+m]:[i,m],p=at(n,far),l=legs[n];
          return {x:p.x-l.dz*s.x,z:p.z+l.dx*s.x,y:s.y};
        }};
    },
    /* the door at the end, between you and him */
    'crypt-door':()=>({world:{
      rooms:{exit:{x:[-1.7,1.7],z:[-8,1.1],high:3,wall:'stone',floor:'stone'},behind:{x:[-1.7,1.7],z:[1.25,16],high:3,wall:'stone',floor:'water',secs:1.6}},
      doors:[{id:'cell',a:'exit',b:'behind',x:0,z:1.18,w:1.2,kind:'door',open:0,mat:'wood'}]}}),

    /* the bell passage: a low passage, then the foot of the bell shaft, then low again */
    'bells-passage':()=>({world:{
      rooms:{
        near:{x:[-1.5,1.5],z:[-8.2,2.5],high:2.1,wall:'brick',floor:'stone'},
        shaft:{x:[-4.2,4.2],z:[-14,-8.35],high:20,wall:'metal',floor:'stone',secs:rings(3.8),wet:1.4},
        far:{x:[-1.5,1.5],z:[-22,-14.15],high:2.1,wall:'brick',floor:'stone'}},
      doors:[{a:'near',b:'shaft',x:-.2,z:-8.3,w:1.7},{a:'shaft',b:'far',x:-.2,z:-14.1,w:1.7}]}}),
    'bells-weight':()=>({world:{rooms:{well:{x:[-1.5,1.3],z:[-2,1.6],high:7,wall:'metal',floor:'metal'}}}}),
    'bells-rail':({far,len})=>({world:{rooms:{hall:far?
      {x:[-9,9],z:[-len-7,4],high:22,wall:'stone',floor:'water',secs:rings(4.8),wet:1.7,longest:4}:
      {x:[-4,4],z:[-len-2,2.5],high:6,wall:'metal',floor:'metal',secs:rings(1.8),wet:1.2}}}})
  };
  const STRIDE=.85;
  /* A place where the player only stands, put up for one scene (stand() in game.js), lasts until the game names another room. */
  const setRoom=PB.setRoom;
  PB.setRoom=(...a)=>{if(place?.brief&&place.brief!==a.join())place.over=true;setRoom(...a);};

  PB.acoustics={LOUD,plainly,enter,ready,also,leave,hear,send,join,end,quiet,frame,rebuild,prepare,
    get active(){return !!world;},get place(){return place;},get world(){return world;},
    chapters:CHAPTERS,allowed,places:PLACES,
    /* how much of a footstep the rain hides at a point: 0 none, 1 what steady rain hides. 0 under a roof */
    rainAt(x,z){return world?.shower&&world.space.at(x,z)?.open?Math.min(2,world.shower.hard*2):0;},
    door(id,open,secs=.4){if(world)guard(()=>world.door(id,open,secs))();},
    use(chapter,on){on?old.delete(chapter):old.add(chapter);try{localStorage.setItem(KEY,[...old].join());}catch{}},
    status:()=>({place:place?.name||null,room:world?.here?.id||null,ringing:world?[...world.rooms.values()].filter(r=>r.on).length:0,light:speed<2,speed,sounds:joined.size})};
})();
