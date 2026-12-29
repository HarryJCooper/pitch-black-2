/* Pitch Black: Hush. Twelve places. Each one adds a way to use sound, or takes one away.
   Metres, north is -z. Rooms touch only at their doors. */
'use strict';
{
const {hyp,rnd,clamp,pick}=W,S=Hush.levels,PI=Math.PI;
const box=(x0,x1,z0,z1)=>({x:[x0,x1],z:[z0,z1]});
const room=(a,rev,floor,wall='stone',air)=>({...a,rev,floor,wall,...(air?{air}:{})});
/* The one sound that says which place this is, a source of it in every room, so no doorway takes it away. */
const theme=(n,g,ref,rooms,o={})=>Object.entries(rooms).filter(([k])=>!(o.skip||[]).includes(k)).map(([k,q],i)=>({n,room:k,x:(q.x[0]+q.x[1])/2+.3,z:(q.z[0]+q.z[1])/2-.4,y:2,g:g*(o.per?.[k]??1),ref,wet:.7}));
/* A machine that breathes: loud, then quiet, over and over. */
const cycle=(on,off,o)=>({loop:null,level:0,clock:0,...o,update(dt){this.clock+=dt;const t=this.clock%(on+off);this.on=t<on;const want=this.on?1:0;this.level+=clamp(want-this.level,-dt*2.6,dt*3.4);}});
const at=(g,x,z,r=1.5)=>hyp(g.w.me.x-x,g.w.me.z-z)<r;
const stone=(id,x,z,n=1)=>({id,x,z,auto:true,stones:n,r:1.2,use(g){g.w.stones+=n;g.own('pebble_pouch',.8);if(!g.L.alone)g.finn('f_stones',{within:6});}});

// ------------------------------------------------------------ 1. the lesson: clear means open, dull means something is in the way
S.push({title:'Under the rubble',make(){
  /* Finn is at the far end with a broken leg, shouting for you, and his voice comes by the way that is open. That is the whole map.
     One warden is searching the wreck. You know him by his whistling, his muttering and his radio, and never by his feet, which would sound like yours. */
  const F={x:-41.2,z:-21,room:'climb'};
  const L={stones:0,start:[0,1.2,0],hint:'fa_hush',alone:true,end:F,
    rooms:{pocket:room(box(-4,4,-4.4,2),'rubble','grit'),fork:room(box(-5,5,-13,-4.4),'hall','stone'),crawl:room(box(5,11,-13,-5.5),'pipe','metal','metal'),
      three:room(box(3,13,-24,-13),'tunnel','wet'),coats:room(box(4.5,11.5,-30,-24),'cloth','soft','cloth'),
      slabs:room(box(-13,3,-27,-16.4),'works','stone','metal'),out:room(box(-19,-13,-21,-16.4),'stair','stone'),
      gallery:{...room(box(-37,-19,-30,-8),'marble','grit'),air:{secs:1.15}},climb:room(box(-44,-37,-23.4,-18.6),'stair','metal')},
    doors:[{a:'pocket',b:'fork',x:0,z:-4.4,dir:'ns',w:1.8},{a:'fork',b:'crawl',x:5,z:-8.5,dir:'ew',w:1.8},
      {a:'crawl',b:'three',x:8,z:-13,dir:'ns',w:1.8},{a:'three',b:'slabs',x:3,z:-18.2,dir:'ew',w:1.8},{a:'three',b:'coats',x:8,z:-24,dir:'ns',w:1.8,kind:'curtain',open:true},
      {a:'slabs',b:'out',x:-13,z:-18.2,dir:'ew',w:1.8},{a:'out',b:'gallery',x:-19,z:-18.6,dir:'ew',w:1.8},{a:'gallery',b:'climb',x:-37,z:-21,dir:'ew',w:1.8}],
    props:[{...box(-1.7,1.7,-1.5,-.9),mat:'stone'},{...box(-11,.6,-20.9,-20.2),mat:'stone'},{...box(-25.6,-24,-17.2,-12.6),mat:'stone'},{...box(-25.6,-24,-27.6,-21.4),mat:'stone'},{...box(-33,-31.4,-18,-12.6),mat:'stone'},{...box(-33,-31.4,-28,-22.6),mat:'stone'}],
    patches:[{...box(-37,-19,-11,-8),floor:'mud'}],
    sounds:[{n:'ns_pipe_drip',x:-3.4,z:-11.8,y:-1,g:.3,ref:2},{n:'ns5_water_steady',x:11,z:-22.6,y:-1,g:.4,ref:2.5},{n:'draft',x:-18,z:-18,y:1,g:0.15,ref:6}],
    items:[stone('coat',9.8,-28.4,2)],
    guards:[{id:'dunn',who:'dunn',x:-3,z:-24,off:true,keys:1,pitch:1.06,air:'wha',tread:0,mutter:['dm_1','dm_2','dm_3','dm_4'],speed:1,ears:.85,route:[{x:-1.4,z:-23.6},{x:-10,z:-23.6}],wait:[1,2]}],
    checks:[[0,1.2,0],[0,-5.4,0,m=>m.room==='fork'],[8,-14.2,0,m=>m.room==='three'],[2,-18.2,-PI/2,m=>m.room==='slabs']]};
  L.sounds.push(...theme('settle',.42,5,L.rooms,{per:{coats:.8}}));
  /* How loud he has to shout to reach each place. Something solid still dulls him: this is only the distance. */
  const REACH={pocket:26,fork:26,crawl:17,three:12,coats:14,slabs:6,out:4,gallery:2.4,climb:1.2},WHISPER={slabs:4.2,out:3,gallery:1.7,climb:1};
  L.tick=(g,dt)=>{
    L.low=(L.low??1)+clamp((g.now?.45:1)-(L.low??1),-dt*5,dt*.8);for(const s of L.sounds)if(s.src)s.src.level=L.low; // the wreck drops back while anyone speaks
    const r=g.w.me.room||'pocket';L.finnAt={...F,g:(L.hushed?WHISPER[r]??4:REACH[r]??12),ref:3,wet:.6,maxOcc:.9};};
  L.script=async g=>{
    const m=g.w.me,D=g.G.dunn;let calls=0;
    L.pinned=true;g.own('boom',.7,{wet:.4});g.own('ring',.12,{wet:0});await g.wait(2.6);g.fx('crash',{x:0,z:-11,room:'fork',g:1.1,ref:7,rate:.7,wet:1.2});await g.wait(2.2);g.own('catch_breath',.5);await g.wait(1.2);L.pinned=false;
    const say=async k=>{await g.until(()=>!g.now&&!g.onAir,25);const s=g.now=g.speak(k);await g.until(()=>g.now!==s||g.t>=s.end);if(g.now===s)g.now=null;g.quietAt=g.t;};
    // He shouts, and waits, and shouts. The gaps are yours to walk in.
    (async()=>{await say('fa_hello');await g.wait(1.6);if(!L.hushed)await say('fa_dull');
      while(!L.hushed){await g.wait(rnd(2.2,3.4)+Math.min(2,calls*.2));if(!L.hushed)await say(['fa_over','fa_come','fa_where'][calls++%3]);}
      // Then he dare not, except in a whisper, when the whistling is well away from you.
      while(!L.found){await g.wait(rnd(10,15));await g.until(()=>L.found||!g.now&&!g.onAir&&!['alert','search'].includes(D.state)&&hyp(D.x-m.x,D.z-m.z)>5.5);if(!L.found)await say(calls++%2?'fa_psst':'fa_psst2');}
    })().catch(()=>{});
    await g.until(()=>m.room==='three'&&m.x<5.6||m.room==='slabs');
    D.off=D.startOff=false;await g.until(()=>!g.now,6);L.hushed=true;await say('fa_hush');
    await g.until(()=>m.room==='slabs');await g.wait(3);await g.radio(D,['ra_1','da_1','ra_2','da_2']);
    // Sent on, he comes the same way as you, and walks straight past.
    const on=()=>{D.route=[{x:-28.4,z:-20},{x:-28.4,z:-27.4},{x:-22,z:-20},{x:-28.4,z:-11.4},{x:-35,z:-13}];D.wait=[1.4,2.6];D.i=0;D.way=[];if(['patrol','post','return'].includes(D.state))D.state='patrol';};
    await g.until(()=>m.room==='out'&&m.x<-14.2);g.checks.push([-15.4,-17.6,-PI/2]);g.check=g.checks.length-1;
    D.home={x:-9,z:-18.4,i:0};L.onReset=()=>{on();};
    await g.radio(D,['ra_3','da_3']);on();
    await g.until(()=>D.room==='gallery'&&D.x<-21||m.room==='gallery'&&m.x<-22);D.home={x:-28.4,z:-20,i:1};
    await g.until(()=>m.room==='gallery');if(m.x>-24)g.checks.push([-20.6,-18.6,-PI/2]),g.check=g.checks.length-1;
    (async()=>{await g.wait(9);await g.until(()=>!g.now&&D.state==='patrol');await g.radio(D,['ra_4','da_4']);})().catch(()=>{});
    await g.until(()=>m.room==='climb'&&m.x<-39.2);L.found=true;D.off=D.startOff=true;await g.wait(.5);
    await say('fa_got');await g.wait(.6);await say('fa_ear');g.fx('cloth',{fix:true,x:.12,z:0,g:.5,wet:.1});await g.wait(.7);g.own('radio_open',.6,{wet:0});await g.wait(.5);
    L.finnAt=null;L.tick=null;await say('fa_rec');await g.wait(1.4);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 2. a space, an echo, and standing still
S.push({title:'The fallen hall',make(){
  const L={way:{x:-13.6,z:-48.6,room:'ramp'},start:[0,2.6,0],hint:'h_stop',
    // The desks are upstairs, over the hall: the stair doubles back, and somebody is walking about up there.
    over:{up:'desks',stair:'stair',x:0,foot:-21,head:-29,w:1.8,knock:18,spot:p=>({x:-p.x-2.2,z:-p.z-46})},
    rooms:{pocket:room(box(-2,2,0,4),'rubble','grit'),hall:room(box(-7,7,-17,0),'hall','grit','stone',{above:'wood'}),office:room(box(7,12,-9,-4),'chapel','wood','wood',{above:'wood'}),store:room(box(-13,-7,-15,-9),'tile','tile','tile'),stair:room(box(-2.2,2.2,-29,-17),'stair','stone'),desks:room(box(-16,4,-43,-29),'archive','wood','wood'),ramp:room(box(-16,-11,-51,-43),'tunnel','stone')},
    doors:[{a:'stair',b:'desks',x:0,z:-29,dir:'ns',w:1.8},{a:'desks',b:'ramp',x:-13.6,z:-43,dir:'ns',w:1.8},{a:'pocket',b:'hall',x:0,z:0,dir:'ns',w:1,high:.7},{a:'hall',b:'office',x:7,z:-6.5,dir:'ew',w:1.4},{a:'hall',b:'store',x:-7,z:-12,dir:'ew',w:1.4},{a:'hall',b:'stair',x:0,z:-17,dir:'ns',w:2}],
    props:[{...box(-3.6,-1.2,-9.2,-7.6),mat:'stone'},{...box(2.4,4.2,-13.4,-12),mat:'stone'},{...box(-4.6,-3,-40,-32),mat:'wood',occ:.75},{...box(-10.6,-9,-40.4,-31),mat:'wood',occ:.75}],
    patches:[{...box(-9,-4.6,-34,-29),floor:'glass'},{...box(-16,-10.6,-37,-34),floor:'glass'}],
    sounds:[{n:'ns_pipe_drip',x:4.5,z:-3,y:-1,g:.35,ref:2},{n:'pipe_steam',x:-6.4,z:-4,y:.4,g:.42,ref:2.2},{n:'draft',x:-13.6,z:-50,y:1,g:0.17,ref:7},{n:'ward_clock',x:3.4,z:-41,y:.6,g:.6,ref:4},{n:'gust',x:-13.6,z:-50.6,y:2,g:.16,ref:5},{n:'chapel_drops',x:-11,z:-13,y:-1,g:.6,ref:2.6},{n:'ward_clock',x:11.4,z:-5,y:.6,g:.7,ref:3}],
    items:[stone('tin',10.6,-7.6,2),stone('gravel',-11.4,-10.4,2)],
    guards:[{id:'dunn',who:'dunn',x:.6,z:-27,off:true,keys:1,pitch:1.06,speed:1.15,grace:1,air:'wha'},{id:'listener',who:'charlie',x:1.5,z:-20.4,off:true,silent:true,mute:true,deaf:true},{id:'night',who:'brute',air:'whb',tread:.8,mutter:['bm_1','bm_3'],off:true,x:-6.8,z:-36,keys:0,pitch:.86,weight:1.1,ears:.9,route:[{x:-1.4,z:-31.2},{x:-6.8,z:-31.2},{x:-6.8,z:-41.6},{x:-1.4,z:-41.6}],wait:[1.6,3]}],
    masks:[{id:'dig',x:-.6,z:2.6,ref:9}],
    checks:[[0,2.6,0]]};
  L.tick=(g,dt)=>{
    if(L.quake!==undefined&&(L.quake-=dt)<0&&!L.wardens){L.quake=rnd(13,22);g.fx(pick(['crash','grate_lifting']),{x:rnd(-6,6),z:rnd(-15,-3),room:'hall',y:1.5,g:.35,ref:4,rate:rnd(.6,.8),wet:1.2});}
    if(L.digging){L.shovel-=dt;const m=g.masks.dig;
      if(L.shovel<0){L.beat=(L.beat+1)%9;L.shovel=L.beat===8?3.1:.62;
        if(L.beat<8){g.fx(L.beat%2?'crunch':'grate_lifting',{x:-.6,z:2.6,room:'pocket',y:-1,g:L.beat%2?1.6:1.15,ref:8,wet:.9,rate:rnd(.85,1.1)*(L.beat%2?.6:1.2)});L.loud=.75;}}
      L.loud=Math.max(0,(L.loud||0)-dt);m.level=L.loud>0?1:Math.max(0,m.level-dt*2.5);}
  };
  L.script=async g=>{
    const w=g.w,m=w.me,D=g.G.dunn,C=g.G.listener;
    L.quake=9;await g.wait(3);
    await g.finn('f_click',{urgent:true});const n=g.clicks;await g.until(()=>g.clicks>n,14);if(g.clicks>n){await g.wait(2.3);await g.finn('f_knock',{urgent:true});}
    /* Boots overhead, long before you can climb. They come to the head of the stairs and go away again, and that is when to go up. Throw something in the hall and this one comes down to look, and passes you.
       It is only the second place, so nobody up there catches you by ear while you are below, only by being walked into. */
    const N=g.G.night;N.off=N.startOff=false;N.state='patrol';
    N.onHear=n=>{if(!L.digging)return true;if(n.kind==='stone'||w.climb(n)===1||hyp(n.x-N.x,n.z-N.z)>2.1)return false;if(N.state==='search'&&!N.nearly){N.nearly=true;N.say('near');}return true;};
    // Now it is yours for a while. Nobody comes until you have had a look round.
    const t0=g.t;await g.until(()=>g.t-t0>16&&(m.z<-13.5||g.items.every(x=>x.gone))||g.t-t0>75,120);
    if(m.z>-11)g.finn('f_wind',{within:5});
    await g.until(()=>m.z<-11&&Math.abs(m.x)<6.5&&m.room==='hall'||g.t-t0>110);
    L.wardens=true;D.off=false;D.startOff=false;D.state='script';D.brain=dt=>{if(D.state!=='script')return false;D.travel(dt,D.vel??1.15);return true;};
    D.vel=1.15;D.way=w.route(D,{x:.4,z:-18.5});
    const talk=g.talk([['d1_a',D]]);await g.finn('f_still',{urgent:true});await talk;await g.until(()=>!D.way.length,9);
    // Straight towards you, and past.
    await g.until(()=>D.state==='script'||D.state==='post',14);
    const pass=()=>{D.state='script';const a={x:m.x+(m.x>0?-1:1)*.95,z:m.z};D.way=[...w.route(D,w.free(a.x,a.z,.25)?a:{x:m.x,z:m.z+1.1}),...w.route(w.free(a.x,a.z,.25)?a:D,{x:0,z:1.6})];};
    pass();g.checks.push([m.x,m.z,m.h]);g.check=g.checks.length-1;
    L.onReset=()=>{D.off=false;D.x=0;D.z=-18;D.room='stair';D.state='script';D.vel=1.15;pass();};
    g.talk([['d1_b',D],['d1_c',D]]).catch(()=>{});
    D.home={x:0,z:1.6,i:0};
    await g.until(()=>(D.state==='script'&&!D.way.length||D.state==='post')&&D.room==='pocket');
    L.onReset=()=>{D.x=-.4;D.z=1.8;D.room='pocket';D.state='post';D.off=false;L.digging=true;};
    D.home={x:-.4,z:1.8,i:0};D.brain=()=>{L.digging=D.state==='post';if(!L.digging)g.masks.dig.level=0;return false;};D.state='post';D.route=[];
    await g.talk([['d1_d',D]]);L.shovel=.2;L.beat=0;L.digging=true;await g.wait(3.2);
    C.off=false;g.nudge('f_dig',7,()=>m.room==='hall');g.nudge('h_stone',24,()=>m.room==='hall'&&w.stones>0&&!g.log.some(x=>x.e==='throw'));
    await g.until(()=>m.room==='stair'&&m.z<-18.2);g.checks.push([0,-18.4,0]);g.check=g.checks.length-1;
    // Someone who doesn't walk, or talk, or dig.
    for(let k=0;k<3;k++)g.fx('click3',{follow:C,y:.2,g:.8,ref:4,wet:1.2,delay:k*.30});
    await g.wait(1.4);await g.finn('f_stairs',{urgent:true});
    await g.until(()=>m.z<-19.6,60);g.fx('breath',{follow:C,y:.2,g:.18,ref:1.6,wet:.3,rate:.85});
    await g.until(()=>m.room==='desks');C.off=true;g.checks.push([0,-30.4,0]);g.check=g.checks.length-1;
    // Desks, broken glass and one man walking. Nobody helps.
    await g.until(()=>m.room==='ramp'&&m.z<-46.5);g.own('doorc',.5);await g.wait(1);g.finn('f_out1',{urgent:true});await g.until(()=>g.heard.has('f_out1')&&!g.now&&!g.queue.length,14);await g.wait(.8);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 3. move under a louder sound
S.push({title:'The overflow',make(){
  const pump=cycle(4.6,4.4,{id:'pump',x:0,z:-27,room:'basin',ref:16,loop:'pump',g:2.7,y:-1,hearRef:9,wet:1});
  // The second machine keeps other time: short breaths, long rests.
  const fan=cycle(3.4,5.2,{id:'fan',x:-6,z:-60,room:'turbine',ref:15,loop:'ns_pump_cavitation',g:.45,y:-.4,hearRef:9,wet:1});
  const L={least:0,way:{x:0,z:-75.6,room:'shaft'},start:[0,0,0],hint:'h_cover',
    rooms:{landing:room(box(-2,2,-4,2),'stair','stone'),drain:room(box(-2,2,-17,-4),'tunnel','wet'),basin:room(box(-9.5,9.5,-36,-17),'cistern','wet'),nook:room(box(9.5,14,-29,-24),'cloth','soft','cloth'),pipe:room(box(-7.4,-4.6,-49,-36),'pipe','metal','metal'),stub:room(box(4.6,7.4,-40,-36),'pipe','metal','metal'),turbine:room(box(-15,3,-70,-49),'works','grit','metal'),shaft:room(box(-2.5,2.5,-77,-70),'stair','stone')},
    doors:[{a:'landing',b:'drain',x:0,z:-4,dir:'ns',w:1.8},{a:'drain',b:'basin',x:0,z:-17,dir:'ns',w:2.4},{a:'basin',b:'nook',x:9.5,z:-26.5,dir:'ew',w:1.6},{a:'basin',b:'pipe',x:-6,z:-36,dir:'ns',w:1.7},{a:'pipe',b:'turbine',x:-6,z:-49,dir:'ns',w:1.7},{a:'turbine',b:'shaft',x:0,z:-70,dir:'ns',w:1.8},{a:'basin',b:'stub',x:6,z:-36,dir:'ns',w:1.7}],
    answers:[{id:'long',kind:'pipe',x:-6,z:-37,length:34,wide:.7,reach:12},{id:'short',kind:'pipe',x:6,z:-37,length:7,wide:.7,reach:12}],
    props:[{...box(-1.8,1.8,-28.6,-25.4),mat:'metal'},{...box(-8.4,-3.6,-62,-58),mat:'metal'}],
    patches:[{...box(-9.5,-7.3,-36,-17),floor:'mud'},{...box(7.3,9.5,-36,-17),floor:'mud'},{...box(-9.5,9.5,-19,-17),floor:'stone'}],
    masks:[pump,fan],
    sounds:[{n:'gutter',x:-1.5,z:-13.5,y:-1.2,g:.8,ref:2.6},{n:'gutter',x:8.6,z:-31,y:-1.2,g:.9,ref:4,room:'basin'},{n:'weir',x:-8.6,z:-20,y:-.4,g:.75,ref:5},{n:'weir',x:2,z:-68,y:-.6,g:.5,ref:5},{n:'lw_crypt',x:0,z:-22,y:-1,g:.35,ref:4},{n:'ns_pipe_drip',x:-6,z:-44,y:1,g:.7,ref:4},{n:'draft',x:0,z:-76,y:2,g:0.15,ref:7},{n:'chapel_drops',x:12.5,z:-27,y:-.6,g:.4,ref:2.5}],
    items:[{id:'cloth',x:12,z:-26.5,auto:true,r:1.3,use(g){g.w.boots=.6;g.own('coat_down',.7,{rate:1.25});g.finn('f2_rag',{urgent:true});}},stone('silt',-8.4,-20.5,2)],
    guards:[{id:'runner',who:'brute',x:0,z:-21,off:true,deaf:true,mute:true,silent:false,keys:1,pitch:1.14,weight:1.9,stride:.95},{id:'keeper',who:'brute',air:'pail',mutter:['bm_2'],x:5.2,z:-24,keys:0,pitch:.86,weight:1.15,route:[{x:5.2,z:-22},{x:5.2,z:-32.5},{x:-5,z:-32.5},{x:-5,z:-22}],wait:[1.2,2.4]},{id:'oiler',who:'brute',air:'huma',x:0,z:-54,keys:2,pitch:.98,ears:.9,route:[{x:0,z:-53.4},{x:0,z:-66},{x:-12.4,z:-66},{x:-12.4,z:-53.4}],wait:[1.2,2.6]}],
    checks:[[0,0,0],[0,-15.4,0,m=>m.z<-14.5],[-6,-37.4,0,m=>m.room==='pipe'],[-6,-47.6,0,m=>m.room==='pipe'&&m.z<-47]]};
  // All of it drains one way. The same hollow turning is under every room, kept low where a machine has to be heard to stop.
  L.sounds.push(...theme('plughole',.5,5,L.rooms,{per:{landing:.8,basin:.65,nook:.7,turbine:.55,shaft:.8}}));
  L.tick=(g)=>{if(fan.on!==L.wasF){L.wasF=fan.on;g.fx(fan.on?'intake_low0':'ep_valve_clunk',{x:-6,z:-57,room:'turbine',y:0,g:.4,ref:6,wet:.8,rate:1.35});}
    const on=pump.on;if(on!==L.was){L.was=on;g.fx(on?'intake_low0':'ep_valve_clunk',{x:0,z:-26,room:'basin',y:0,g:1.3,ref:10,wet:1});}
    if(g.w.me.room==='basin'&&g.w.floorAt(g.w.me.x,g.w.me.z)==='mud'&&!L.mud){L.mud=1;}};
  L.script=async g=>{
    const m=g.w.me,R=g.G.runner;await g.wait(2.2);await g.finn('f2_in',{urgent:true});
    // Someone comes up the drain in a hurry, late, answering his radio. Right past you, and he never knows.
    await g.until(()=>m.room!=='landing'&&m.z<-6.5);
    if(m.room==='drain'&&m.z>-13){
      R.off=false;R.x=0;R.z=-21;R.room='basin';R.brain=dt=>{R.travel(dt,2.1);return true;};const side=m.x>0?-1:1;
      R.way=[{x:0,z:-17.5},{x:clamp(m.x+side*.95,-1.6,1.6),z:m.z-1},{x:clamp(m.x+side*.95,-1.6,1.6),z:m.z+1},{x:0,z:-4},{x:0,z:1}];
      const puff=g.fx('breath',{follow:R,y:0,g:1,ref:2.5,wet:.6,rate:1.7,loop:true,travel:1});
      g.fx('chatter1',{follow:R,y:-.2,g:1,ref:4,wet:.5});g.wait(1.9).then(()=>g.talk([['bm_5',R,{always:true,radio:false}]])).catch(()=>{});
      g.until(()=>!R.way.length,16).then(()=>{puff.stop(.3);R.off=true;g.fx('lesson_door',{x:0,z:1.6,room:'landing',g:1,ref:5,wet:.8});},()=>puff.stop(.1));
    }
    await g.until(()=>m.room==='basin');const t=g.t;
    (async()=>{await g.until(()=>g.t-t>26||g.falls&&g.failsHere>0);g.finn('f2_edge',{within:14});})().catch(()=>{});
    (async()=>{await g.until(()=>m.room==='basin'&&m.z<-29.5);g.nudge('f2_pipes',12,()=>m.room==='basin');})().catch(()=>{});
    await g.until(()=>m.room==='shaft'&&m.z<-73.5);await g.wait(.5);for(let i=0;i<4;i++)g.own('platform_step'+i,.6,{delay:i*.45,wet:1});await g.wait(2.1);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 4. rooms that ring, rooms that swallow, doors, and stones
S.push({title:'The wash house',make(){
  const sheets=[];for(let i=0;i<3;i++)sheets.push({...box(-18.6+i*2.8,-17.6+i*2.8,i%2?-18:-14.6,i%2?-11.4:-8),mat:'cloth',occ:.5});
  const L={least:2,rain:{hard:.5,g:2.2},way:{x:13.6,z:-20,room:'yard'},start:[0,1,0],hint:'h_stone',
    rooms:{lobby:room(box(-3,3,-4,2),'stair','stone'),wash:room(box(-8,8,-18,-4),'tile','tile','tile'),sheets:room(box(-20,-8,-18,-8),'cloth','soft','cloth'),boiler:room(box(-22,-12,-28,-18),'boiler','grit','metal'),passage:room(box(-12,9,-22,-18),'stair','wood'),yard:{...room(box(9,15,-24,-16),'street','stone'),air:{open:'courtyard',high:7}}},
    doors:[{a:'lobby',b:'wash',x:0,z:-4,dir:'ns',w:1.6,kind:'door'},{a:'wash',b:'sheets',x:-8,z:-13,dir:'ew',w:1.6,kind:'curtain',open:true},{a:'sheets',b:'boiler',x:-17,z:-18,dir:'ns',w:1.5,kind:'door',open:false,mat:'metal',swing:'boiler',hinge:1},{a:'boiler',b:'passage',x:-12,z:-20,dir:'ew',w:1.5,kind:'door',open:false,mat:'metal',swing:'passage',hinge:0},{a:'wash',b:'passage',x:4.5,z:-18,dir:'ns',w:1.6,kind:'door'},{a:'passage',b:'yard',x:9,z:-20,dir:'ew',w:1.6}],
    props:[...sheets,{...box(2.6,4.6,-11.5,-10.3),mat:'tile',low:true},/* an upturned tin bath in the yard, which the rain finds for you */{...box(9.8,11.2,-23.6,-22.8),mat:'metal',low:true}],
    patches:[{...box(-4,2,-16,-6.5),floor:'wet'}],
    masks:[{id:'mangle',x:-18.6,z:-24.5,ref:11,loop:'ep_factory',g:2.4,hearRef:8,sound:{y:-.3}}],
    sounds:[{n:'ns5_water_steady',x:7,z:-15,y:0,g:.35,ref:2.4},{n:'cistern_run',x:-19,z:-9,y:1,g:.6,ref:4},{n:'gust',x:14.5,z:-20,y:2,g:.6,ref:6},{n:'pipe_steam',x:-21,z:-19.5,y:.6,g:.5,ref:3},{n:'fire',x:-13.4,z:-27,y:-.8,g:.7,ref:4},{n:'drip0',x:-14,z:-9,y:-1,g:0,ref:2}],
    items:[{id:'mangle',x:-18.6,z:-24.5,touch:'ns3_wheel_ratchet',use(g){const k=g.masks.mangle;if(k.level){return;}k.level=1;k.until=g.t+30;g.own('ns3_wheel_ratchet',.8);g.w.noise(-18.6,-24.5,40,'decoy');g.note('machine');}},stone('soap',-10,-16.6,2),stone('peg',13.5,-17.2,1)],
    guards:[{id:'dunn',who:'dunn',x:5.4,z:-9.6,air:'wha',mutter:['d_no2'],keys:1,pitch:1.06,ears:.6,route:[{x:5.4,z:-9.6},{x:4.5,z:-16.5},{x:-6,z:-20.2},{x:4.5,z:-20.2}],wait:[1.8,3.4]},{id:'washer',who:'washer',x:3.6,z:-13.4,mute:true,deaf:true,silent:true,route:[]},{id:'gate',who:'brute',x:3.2,z:-19,keys:0,pitch:.86,weight:1.15,ears:.52,air:'huma',tone:.92,looks:[-PI/2,PI/2]}],
    checks:[[0,1,0],[-10,-13,-PI/2,m=>m.room==='sheets'],[-13,-20,PI/2,m=>m.room==='passage'&&m.x<-6]]};
  // The drums are bolted to the walls, so every room has them, dull in the sheets and loud by the boiler.
  L.sounds.push(...theme('washdrum',.8,5,L.rooms,{per:{wash:.85,sheets:.9,yard:.7}}));
  L.tick=(g,dt)=>{const k=g.masks.mangle,D=g.G.dunn;L.low=(L.low??.16)+clamp((g.now?.16:1)-(L.low??1),-dt*8,dt*1.2);for(const s of L.sounds)if(s.src)s.src.level=L.low;
    if(k.level&&(g.t>k.until||hyp(D.x+18.6,D.z+24.5)<1.6)){k.level=0;g.fx('works_tooth0',{x:k.x,z:k.z,room:'boiler',g:1.2,ref:6});if(hyp(D.x+18.6,D.z+24.5)<4)g.bark(D,'d3_off');}
    // It is only as loud as the doors let it be. Open one, and they hear it.
    if(k.level&&(L.call=(L.call||0)-dt)<0){L.call=1.2;for(const id of ['dunn','gate']){const q=g.G[id];if(q.state!=='search')g.w.noise(k.x,k.z,45,'decoy');}}
    L.sw=(L.sw??1)-dt;const m=g.w.me;if(L.sw<0){// She scrubs in fours, then wrings it out. Nowhere else has that, so it says where you are from any of the rooms.
      const n=L.scrub=((L.scrub??-1)+1)%6;L.sw=n<4?.52:1.1;if(n<4)g.fx(n%2?'slap0':'slap3',{x:3.6,z:-14.2,room:'wash',y:-.6,g:g.now?.26:1.05,ref:6,wet:1,rate:n%2?1.15:.95});else if(n===4)g.fx('pour',{x:3.8,z:-14.2,room:'wash',y:-.6,g:g.now?.2:.8,ref:5,wet:1});}
    if(m.room==='sheets'&&L.brush!==undefined&&m.still===0){L.brush-=dt;if(L.brush<0){L.brush=rnd(1.2,2.2);g.fx('cloth',{fix:true,x:pick([-.5,.5]),z:-.2,g:.35,wet:.05});}}else L.brush??=.8;};
  L.onAlert=()=>{};
  L.script=async g=>{
    const m=g.w.me,D=g.G.dunn,A=g.G.washer,rest=D.route;D.route=[rest[0]];D.state='post';D.hushed=true;
    await g.wait(1.6);
    // Their talk is there for anyone who creeps close enough to hear it.
    const tea=g.talk([['d3_a',D,{g:2.3,gap:.5}],['w3_a',A,{g:1.5,ref:6,gap:11}],['d3_b',D,{g:1.7,gap:.5}],['w3_b',A,{g:1.5,ref:6,gap:10}],['d3_c',D,{g:1.7,gap:.9}],['w3_c',A,{g:1.5,ref:6}]]);
    await tea;await g.wait(5);D.hushed=false;D.route=rest;D.home.i=1;D.i=1;if(D.state==='post')D.state='patrol';
    D.bark=(k)=>k==='stone'&&g.masks.mangle.level?'d3_run':undefined;
    await g.until(()=>m.room==='sheets'||m.room==='passage'||g.t>95);g.nudge('f3_stone',10,()=>!g.log.some(x=>x.e==='throw'));
    await g.until(()=>m.room==='yard'&&m.x>11);await g.until(()=>!g.now,4);if(D.room!=='yard')await g.radio(D,['ra_6','da_6']);await g.wait(1);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 5. still water at night: everything carries, unless you are under it
S.push({title:'The lake',make(){
  const L={least:2,start:[0,2.4,0],hint:'h_water',way:{x:25,z:-74,room:'steps'},
    rooms:{arch:room(box(-2,2,0,4),'stair','stone'),lake:room(box(-16,16,-230,0),'lake','deep','stone'),gate:room(box(16,23,-75.6,-72.4),'tunnel','wet'),steps:room(box(23,27,-76,-72),'stair','stone')},
    doors:[{a:'arch',b:'lake',x:0,z:0,dir:'ns',w:2},{a:'lake',b:'gate',x:16,z:-74,dir:'ew',w:2.4},{a:'gate',b:'steps',x:23,z:-74,dir:'ew',w:1.8}],
    props:[{...box(-16,16,-85,-84.4),mat:'wood',high:.5}],
    patches:[{...box(-16,16,-3.4,0),floor:'mud'},{...box(-16,16,-6,-3.4),floor:'wet'},{...box(-16,-9,-3.4,0),floor:'grit'},{...box(1,9,-46,-38.6),floor:'mud'},{...box(3,7,-44.4,-40.2),floor:'grit'}],
    masks:[],sounds:[{n:'wire',x:7,z:-1,y:3,g:.55,ref:8},{n:'ns_wind_shear',x:-12,z:-60,y:3,g:.2,ref:9,rate:.7},{n:'chain',x:17,z:-74,y:-.6,g:.3,ref:6,loop:true}],
    items:[],
    guards:[{id:'bank',who:'brute',air:'huma',mutter:['bm_3'],x:-6,z:-1.6,keys:0,pitch:.86,weight:1.1,route:[{x:-11,z:-1.6},{x:11,z:-1.6}],wait:[1.5,3]},{id:'boat',who:'brute',x:8,z:-21,pitch:.94,boat:true,speed:.9,stride:1.5,route:[{x:-9,z:-21},{x:12,z:-21}],wait:[2,4]},{id:'boat2',who:'brute',air:'whb',x:-6,z:-57,pitch:.86,boat:true,speed:.8,stride:1.5,route:[{x:12,z:-57},{x:-10,z:-57}],wait:[2,4]},{id:'post',who:'brute',air:'snuffle',x:14.6,z:-69.4,keys:2,pitch:1},
      {id:'dunn',who:'dunn',x:-7,z:-196,deaf:true,mute:true},{id:'examiner',who:'examiner',x:-4,z:-195,deaf:true,mute:true}],
    checks:[[0,2.4,0],[4,-28,0,m=>m.room==='lake'&&m.z<-28],[5,-41,0,m=>m.room==='lake'&&m.z<-40.5&&m.x>1&&m.x<9],[17.6,-74,PI/2,m=>m.room==='gate']]};
  L.tick=(g,dt)=>{const m=g.w.me;
    // Under water he can only be heard, not placed: the nearer the gate, the louder.
    if(m.under&&(L.tap=(L.tap??.6)-dt)<0){L.tap=rnd(2.4,3.2);g.fx('chain',{x:16.5,z:-74,room:'gate',y:-1.6,g:2.2,ref:30,under:1,rate:rnd(.8,.95)});/* the gate's own chain, pulled about by the current */}
    if((L.lap=(L.lap??1)-dt)<0){L.lap=rnd(1.6,3.4);if(m.room==='lake'&&!m.under)g.fx(g.any('slap',8),{x:m.x+rnd(-3,3),z:Math.min(-4,m.z+rnd(-2,2)),y:-1.5,g:.16,ref:3,rate:rnd(.6,.8)});}
    if(!m.under&&L.was)L.ups=(L.ups||0)+1;L.was=m.under;};
  L.script=async g=>{
    const m=g.w.me,D=g.G.dunn,E=g.G.examiner;for(const id of ['bank','boat','boat2','post'])g.G[id].bark=k=>k==='no'?'b_fish':undefined;
    await g.until(()=>m.room==='lake'||g.t>9);await g.wait(.8);await g.finn('f_lake_in',{urgent:true});g.nudge('f_lake_two',16,()=>!m.under&&!L.ups);await g.wait(4);
    const far={ref:46,g:1.5,wet:.2};await g.talk([['lk_d1',D,far],['lk_e1',E,{...far,gap:13}],['lk_d2',D,far],['lk_e2',E,{...far,gap:1.1}],['lk_d3',D,far]]);
    D.off=E.off=true;
    await g.until(()=>m.room==='steps');await g.wait(.4);await g.wait(.8);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 6. the bell, the biggest room there is
S.push({title:'The Lantern House',make(){
  const pews=[];for(let z=-14;z>-38;z-=6)for(const s of [-1,1])pews.push({...box(s<0?-7.4:2.2,s<0?-2.2:7.4,z-.6,z+.6),mat:'wood',occ:.35});
  const L={least:2,way:{x:0,z:-52,room:'gallery'},start:[0,1,0],hint:'h_cover',
    rooms:{porch:room(box(-4,4,-6,2),'chapel','stone','wood'),nave:room(box(-11,11,-44,-6),'nave','stone'),chapel:room(box(11,16,-22,-15),'chapel','soft','cloth'),gallery:room(box(-4,4,-53,-44),'stair','wood','wood')},
    doors:[{a:'porch',b:'nave',x:0,z:-6,dir:'ns',w:2,kind:'door',open:false,swing:'nave',hinge:1},{a:'nave',b:'chapel',x:11,z:-18.5,dir:'ew',w:1.6,kind:'curtain'},{a:'nave',b:'gallery',x:0,z:-44,dir:'ns',w:1.8}],
    props:pews,patches:[{...box(-11,-9.2,-30,-8),floor:'soft'},{...box(6,11,-41,-34),floor:'glass'}],
    masks:[{id:'bell',x:0,z:-26,ref:60}],
    sounds:[{n:'nave',x:0,z:-26,y:6,g:.10,ref:14},{n:'draft',x:0,z:-52,y:1,g:0.13,ref:7},{n:'fire',x:14.6,z:-17,y:-.5,g:.35,ref:2},{n:'censer',x:0,z:-42.6,y:1.4,g:1.5,ref:5,wet:.35,travel:1,swing:3.4}],
    items:[stone('wax',14.5,-20.4,2)],
    guards:[{id:'south',who:'brute',air:'pail',tone:.9,x:-5,z:-11,keys:0,pitch:.86,weight:1.15,route:[{x:-8,z:-11},{x:8,z:-11}],wait:[.6,1.6]},{id:'dunn',who:'dunn',air:'wha',x:4,z:-23,keys:1,pitch:1.06,route:[{x:8.6,z:-23},{x:-8.4,z:-23}],wait:[1,2]},{id:'north',who:'brute',air:'huma',x:-3,z:-35,keys:2,pitch:.94,route:[{x:-8,z:-35},{x:5,z:-35},{x:0,z:-41.5}],wait:[.8,1.8]},{id:'ringer',who:'ringer',x:14.5,z:-18.5,mute:true,deaf:true,silent:true}],
    checks:[[0,-4.6,0],[0,-17,0,m=>m.z<-16.5&&m.room==='nave'],[0,-29,0,m=>m.z<-28.6],[0,-40,0,m=>m.z<-39.5]]};
  const peals=[4,5,3,5,2,4,6];
  L.tick=(g,dt)=>{const b=g.masks.bell;
    // A lamp somebody has set swinging, on a long chain over the way out. You hear it go by, and where it hangs.
    const l=L.sounds.find(s=>s.swing),q=g.t*2*PI/5.2;if(l.src)l.src.x=Math.sin(q)*l.swing;
    if((L.side??1)*Math.cos(q)<0&&(L.side=-(L.side??1)))g.fx('creak',{x:Math.sin(q)*l.swing,z:l.z,room:'nave',y:3,g:.3,ref:4,wet:.5,rate:L.side>0?1.5:1.35});
    L.next=(L.next??3)-dt;b.level=Math.max(0,b.level-dt*(L.left>0?.55:1.5));
    if(L.next<0){
      if(!(L.left>0)){L.n=(L.n??-1)+1;L.left=L.long?12:peals[L.n%7];L.long=false;L.total=L.left;}
      L.left--;const k=(L.total-L.left)%3;b.level=1;
      const s=g.fx('bell'+k,{x:0,z:-26,y:7,room:'nave',g:1.15,ref:9,wet:.7});(L.rung||=[]).push(s);
      if(L.left>0)L.next=.93;else{L.next=[3.8,4.4,5.4,4,6,4.6,5][L.n%7]+1.15;L.hush=1.05;}
    }
    if(L.hush>0&&(L.hush-=dt)<=0){for(const s of L.rung)s.stop(.35);L.rung=[];b.level=0;g.fx('ns3_screen_latch',{x:0,z:-26,y:6,room:'nave',g:1.3,ref:12,wet:1.2});}
  };
  L.script=async g=>{
    const m=g.w.me,D=g.G.dunn,R=g.G.ringer;await g.wait(1.2);await g.finn('f4_in',{urgent:true});
    await g.until(()=>m.room==='nave');
    (async()=>{await g.until(()=>L.left===0&&D.state==='patrol'&&!g.now&&g.t>24);await g.wait(.9);await g.talk([['d4_a',D,{ref:8}],['d4_b',D,{ref:8}]]);})().catch(()=>{});
    (async()=>{await g.until(()=>m.room==='chapel'&&m.x>12);g.checks.splice(2,0);await g.wait(.8);await g.talk([['r4_a',R,{ref:4,gap:.8}],['r4_b',R,{ref:4}]]);L.long=true;L.next=Math.min(L.next,2.5);})().catch(()=>{});
    await g.until(()=>m.room==='gallery'&&m.z<-50.5);await g.wait(.9);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 7. a room that carries a whisper from one side to the other
S.push({title:'The whispering dome',make(){
  const A={x:-7,z:-8},B={x:7,z:-21};
  const L={least:0,stones:0,way:{x:8,z:-59,room:'end'},start:[0,1.4,0],hint:g=>g.w.me.room==='dome'?'f5_focus':'h_stop',domes:[{x:0,z:-14.5,r:14}],curves:[{x:0,z:-14.5,r:12.2}],
    rooms:{hall:room(box(-2,2,-2,3),'archive','soft','cloth'),dome:{...room(box(-12,12,-27,-2),'dome','tile','stone'),round:true},side:room(box(12,16,-18,-12),'chapel','wood','wood'),north:room(box(-2,2,-35,-27),'stair','stone'),cloister:{...room(box(-12,12,-53,-35),'marble','tile'),air:{secs:0.9}},end:room(box(5,11,-61,-53),'chapel','wood','wood')},
    doors:[{a:'hall',b:'dome',x:0,z:-2,dir:'ns',w:1.6},{a:'dome',b:'side',x:12,z:-15,dir:'ew',w:1.5,kind:'door',locked:true},{a:'dome',b:'north',x:0,z:-27,dir:'ns',w:1.7},{a:'north',b:'cloister',x:0,z:-35,dir:'ns',w:1.7},{a:'cloister',b:'end',x:8,z:-53,dir:'ns',w:1.7}],
    props:[{...box(-2.2,2.2,-16.7,-12.3),mat:'metal'},{...box(-7,-5.4,-41.6,-38.6),mat:'stone'},{...box(3.6,5.2,-41.6,-38.6),mat:'stone'},{...box(-7,-5.4,-49.6,-46),mat:'stone'},{...box(1.6,3.2,-49.6,-46),mat:'stone'}],patches:[{...box(-10.4,-8,-51.6,-37),floor:'soft'},{...box(-2,1,-45,-35),floor:'soft'},{...box(6.6,9.4,-53,-46),floor:'soft'},{...box(-12,-9,-27,-2),floor:'soft'},{...box(-9.4,-4.5,-10,-6),floor:'soft'},{...box(-9,-5.4,-26,-19.6),floor:'soft'}],
    sounds:[{n:'ep_bell_air',x:0,z:-14.5,y:5,g:.18,ref:8},{n:'ep_clockwork',x:0,z:-14.5,y:0,g:.55,ref:4},{n:'draft',x:8,z:-60,y:1,g:0.13,ref:7},{n:'chapel_drops',x:0,z:-44,y:-1,g:.7,ref:4}],
    masks:[],items:[stone('tile',-10.6,-51.4,2)],
    guards:[{id:'dunn',who:'dunn',x:1.6,z:-23.4,keys:1,pitch:1.06,air:'wha',loud:.7,off:true},{id:'examiner',who:'examiner',x:7.2,z:-20.8,mute:true,deaf:true,silent:true},{id:'listener',who:'charlie',x:6.4,z:-21.6,mute:true,deaf:true,silent:true},{id:'near',who:'brute',air:'trolley',x:9,z:-43.6,keys:0,pitch:.86,weight:1.1,ears:.7,route:[{x:9.6,z:-43.6},{x:-9,z:-43.6}],wait:[1.6,3]},{id:'far',who:'brute',air:'whb',x:-2,z:-51.6,keys:2,pitch:.98,ears:.7,route:[{x:-3.4,z:-51.6},{x:4,z:-51.6}],wait:[1.6,2.6]}],
    checks:[[0,1.4,0],[-7,-8,0,m=>hyp(m.x+7,m.z+8)<1.8],[0,-33.6,0,m=>m.room==='north'&&m.z<-32]]};
  L.script=async g=>{
    const m=g.w.me,D=g.G.dunn,E=g.G.examiner,C=g.G.listener;await g.wait(1.6);await g.finn('f5_in',{urgent:true});
    const near=()=>hyp(m.x-A.x,m.z-A.z)<2;
    // The far voices are a mumble until you stand where the room gathers them up.
    const t=g.t;await g.until(()=>near()||g.t-t>40);
    await g.talk([['e5_a',E,{ref:3.2,gap:.6}],['c5_a',C,{ref:3.2,gap:.7}],['e5_b',E,{ref:3.2,gap:.9}],['c5_b',C,{ref:3.2,gap:1}]]);
    const door=g.w.doors[1];g.shut(door,true,'them');for(const [k,q] of [[E,0],[C,0]]){k.x=14;k.z=-15;k.room='side';}
    for(let i=0;i<5;i++)g.fx('boot'+i,{x:8+i,z:-19+i*.8,room:'dome',y:-1.3,g:.9,ref:4,wet:1,delay:i*.5,rate:1.15});
    D.off=false;D.startOff=false;D.home={x:1.6,z:-23.4,i:0};await g.wait(2.9);g.shut(door,false,'them');E.off=C.off=true;
    await g.wait(7);await g.talk([['d5_post',D]]);g.nudge('f5_focus',10,()=>!L.fooled&&m.room==='dome');
    let fooled=0;
    L.onClick=()=>{if(!near()||D.state==='script')return;fooled++;L.fooled=true;const bx=D.x,bz=D.z;g.note('focus',{fooled});
      D.state='script';D.phase=0;D.timer=0;g.fx('click',{x:B.x,z:B.z,room:'dome',g:1.4,ref:9,wet:1.3,delay:.18});
      (async()=>{await g.wait(.55);g.bark(D,'d5_a');g.event({type:'turn',guard:D});await g.wait(g.length('d5_a')+.3);D.way=g.w.route(D,{x:B.x+1,z:B.z});D.vel=1.5;await g.until(()=>!D.way.length,8);g.bark(D,'d5_b');await g.wait(g.length('d5_b')+.4);
        D.way=g.w.route(D,{x:10.5,z:-17});await g.until(()=>!D.way.length,8);await g.wait(5);if(!g.busy){g.bark(D,'d5_c');await g.wait(2.6);D.state='return';D.way=g.w.route(D,D.home);}})().catch(()=>{});};
    D.brain=dt=>{if(D.state!=='script')return false;D.travel(dt,D.vel||1.4);return true;};
    const keep=D.hear.bind(D);D.hear=n=>{if(D.state==='script'&&D.w.t){if(n.s>1.7&&hyp(n.x-D.x,n.z-D.z)<9&&n.kind!=='click'){D.state='alert';D.timer=0;D.grace=.8;D.want=n;D.say('huh');}return;}if(n.kind==='click'&&near())return;keep(n);};
    await g.until(()=>m.room==='end'&&m.z<-57);await g.wait(.8);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 8. no echo at all: only what makes a sound is there
S.push({title:'The quiet room',make(){
  const L={least:0,stones:0,start:[0,1.6,0],hint:'f_dead_in',end:{x:0,z:-51},silentClicks:true,
    rooms:{lobby:room(box(-2,2,-3,3),'stair','stone'),quiet:room(box(-9,9,-45,-3),'dead','mesh','cloth'),back:room(box(-2,2,-53,-45),'stair','stone')},
    doors:[{a:'lobby',b:'quiet',x:0,z:-3,dir:'ns',w:1.6},{a:'quiet',b:'back',x:0,z:-45,dir:'ns',w:1.6}],
    props:[{...box(-1,1,-16.6,-15.4),mat:'wood',high:.9}],
    masks:[{id:'talk',x:0,z:-14.6,room:'quiet',ref:44}],items:[],
    sounds:[{n:'lamp',x:1.6,z:-44.6,y:1.2,g:.4,ref:12,room:'quiet'},{n:'watch',x:1.4,z:-16.2,y:-.6,g:.5,ref:3,room:'quiet'}],
    guards:[{id:'examiner',who:'examiner',x:1.4,z:-16.2,deaf:true,mute:true,silent:true},{id:'charlie',who:'charlie',x:-.6,z:-14.6,deaf:true,mute:true,silent:true},{id:'left',who:'brute',air:'snuffle',loud:.6,x:-5.4,z:-13,keys:0,pitch:.9},{id:'mid',who:'brute',x:-4.4,z:-29.5,keys:1,pitch:.94,air:'snuffle',tone:.86,looks:[PI/2,-PI/2]},{id:'door',who:'brute',air:'snuffle',tone:1.16,x:4.6,z:-41.4,keys:2,pitch:.84,looks:[-PI/2,PI/2]}],
    checks:[[0,1.6,0],[0,-4,0,m=>m.room==='quiet'],[3.4,-19.6,0,m=>m.room==='quiet'&&m.z<-19],[3,-31.6,0,m=>m.room==='quiet'&&m.z<-31]]};
  L.tick=(g,dt)=>{const k=g.masks.talk,on=g.now&&/^[ec]_d\d/.test(g.now.k)&&g.t<g.now.end-.1||L.box>0;k.level=on?Math.min(1,k.level+dt*8):Math.max(0,k.level-dt*5);if(L.box>0)L.box-=dt;
    // With no room to listen to, you hear yourself.
    if(g.w.me.room==='quiet'&&g.w.me.still>1&&(L.pulse=(L.pulse||0)-dt)<0){L.pulse=.92;g.own('heart',.07,{wet:0});}};
  L.script=async g=>{
    const m=g.w.me,E=g.G.examiner,C=g.G.charlie;await g.until(()=>m.room==='quiet');L.pinned=true;await g.wait(1.4);await g.finn('f_dead_in',{urgent:true});L.pinned=false;const n=g.clicks;await g.until(()=>g.clicks>n,6);await g.wait(1.6);
    // A question, an answer, then he will not say any more and they wind the musical box at him. Either will cover you.
    const box=async()=>{L.box=8.5;const s=g.fx('mbox',{x:-.6,z:-14.8,room:'quiet',y:-.5,g:1.1,ref:9});await g.wait(8.5);s.stop(.1);await g.wait(rnd(2.8,3.8));};
    (async()=>{for(const i of [1,3,5,7]){
        for(const [k,q,o] of [['e_d'+i,E,{ref:5,gap:.25}],['c_d'+i,C,{ref:5,gap:0}]]){await g.until(()=>!g.busy&&g.w.guards.every(x=>x.state!=='alert'&&x.state!=='search'));await g.talk([[k,q,o]]);}
        await g.wait(rnd(2.6,3.8));if(i===1){await g.until(()=>!g.busy);await g.talk([['e_box',E,{ref:5}]]);}await box();await box();}
      for(;;)await box();
    })().catch(()=>{});
    await g.until(()=>m.room==='back'&&m.z<-47.5);for(const s of [...g.M.srcs])if(s.n?.startsWith('v:'))s.stop(.6);
    if(g.now&&/^[ec]_/.test(g.now.k)){g.now=null;}L.box=0;await g.wait(.8);const bk=g.now=g.speak('e_back',{x:1.4,z:-40,room:'quiet',g:2.6,ref:9});await g.until(()=>g.t>=bk.end);g.now=null;await g.wait(.8);await g.finn('f_dead_out',{urgent:true});await g.until(()=>m.z<-50.5,14);await g.wait(.5);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 9. someone who does to you what you do to walls
S.push({title:'The Listener',make(){
  const shelves=[];const rows=[[-9,-10,4],[-14,-4,10],[-19,-10,3],[-24,-3,10],[-29,-10,4]];
  for(const [z,a,b] of rows)shelves.push({...box(a,b,z-.4,z+.4),mat:'paper',occ:.75});
  shelves.push({...box(6.8,7.6,-12.2,-7),mat:'paper',occ:.75},{...box(-7.6,-6.8,-22.5,-15.5),mat:'paper',occ:.75},{...box(1,1.8,-18.1,-15.6),mat:'paper',occ:.75});
  const L={least:2,start:[0,1.4,0],hint:'h_solid',end:{x:0,z:-39.4},breath:true,
    rooms:{lobby:room(box(-2,2,-4,3),'stair','stone'),stacks:room(box(-12,12,-34,-4),'archive','wood','paper'),vault:room(box(-3,3,-41,-34),'pipe','stone','metal')},
    doors:[{a:'lobby',b:'stacks',x:0,z:-4,dir:'ns',w:1.6},{a:'stacks',b:'vault',x:0,z:-34,dir:'ns',w:1.6,kind:'door',mat:'metal'}],
    props:shelves,patches:[{...box(-12,12,-12.8,-10.6),floor:'soft'},{...box(-12,12,-23,-20.4),floor:'soft'}],
    sounds:[{n:'ward_clock',x:0,z:-40.2,y:.3,g:1.1,ref:7},{n:'ep_archive_paper',x:-11,z:-12,y:1,g:.0,ref:2}],masks:[],
    items:[{id:'record',x:0,z:-39.4,auto:true,r:1.5,use(g){g.own('cylinder_set',.8);}},stone('pin',10.8,-21,2)],
    guards:[{id:'charlie',who:'charlie',x:0,z:-27,silent:true,ears:1.15,speed:.9,route:[{x:0,z:-21.6},{x:-9,z:-26.6},{x:8,z:-31.5},{x:-1,z:-11.7},{x:9.5,z:-16.5},{x:-5,z:-16.6}],wait:[1.5,3],bark:(k)=>({huh:'c6_c',no:'c6_e',near:null,stone:null})[k]??undefined,got:'c6_got'}],
    checks:[[0,1.4,0],[-6.5,-11.7,0,m=>m.room==='stacks'&&m.z<-10.4],[0,-15.4,0,m=>m.room==='stacks'&&m.z<-15],[0,-21.7,0,m=>m.z<-20.4&&m.room==='stacks'],[0,-35.4,0,m=>m.room==='vault']]};
  const say=[0,0];
  L.tick=(g,dt)=>{
    const C=g.G.charlie,m=g.w.me;if(C.off)return;
    L.next=(L.next??3)-dt;
    if(L.next<0&&C.state!=='caught'&&!g.busy){
      L.next=rnd(4.6,6.2)+Math.min(4,(L.falls||0)*1.1);L.shots=3;L.shot=0;L.seen=0;}
    if(L.shots>0&&(L.shot-=dt)<=0){L.shots--;L.shot=.34;
      g.fx('click3',{follow:C,y:.2,g:1.5,ref:7,wet:.8,maxOcc:.8});
      // His echo off you, if there is nothing in between.
      const d=hyp(C.x-m.x,C.z-m.z),open=C.room===m.room&&!g.w.blocked(C,m)&&d<Math.max(4.5,9-1.1*(L.falls||0));if(open)L.seen++;
      if(open)g.fx('click3',{fix:true,x:0,z:-.3,g:.16,cut:1500,wet:0,delay:.05+d*.01});
      if(!L.shots&&L.seen>=2&&!g.busy){
        g.note('seen',{d:+d.toFixed(1)});
        if(d<2||C.sure>0&&C.sure<8.5){C.state='caught';g.w.emit('caught',{guard:C});}
        else{C.sure=11;C.sus=.7;C.state='search';C.why='step';C.timer=0;C.react=2;C.redirect({x:m.x,z:m.z});g.bark(C,'c6_c');L.next=6.5;}
      }}
    C.sure=Math.max(0,(C.sure||0)-dt);
    if(g.held&&m.held>4.5&&!L.creep&&hyp(C.x-m.x,C.z-m.z)<4.2&&C.state!=='alert'&&!g.now){L.creep=true;g.bark(C,'c6_d');}
  };
  L.onReset=g=>{const C=g.G.charlie,m=g.w.me;C.sure=0;L.next=5;
    // Each time he finds you he gets a little easier to slip past, so nobody is stuck here.
    if(g.t>5)L.falls=(L.falls||0)+1;C.ears=1.15*Math.max(.6,1-.12*(L.falls||0));
    // Start him at the far end of his round, so nobody wakes up in his arms.
    const far=C.route.map((p,i)=>[hyp(p.x-m.x,p.z-m.z),i]).sort((a,b)=>b[0]-a[0]),f=pick(far.slice(0,3))[1];Object.assign(C,{x:C.route[f].x,z:C.route[f].z,i:(f+1)%C.route.length,room:'stacks'});};
  L.lull=g=>['h_clicks','h_solid','f6_breath'];
  L.script=async g=>{
    const m=g.w.me,C=g.G.charlie;await g.wait(1.4);await g.finn('f6_in',{urgent:true});
    await g.until(()=>m.room==='stacks');g.finn('f6_breath',{within:25});
    (async()=>{await g.wait(9);await g.until(()=>C.state==='patrol'&&!g.now&&hyp(C.x-m.x,C.z-m.z)<16);await g.talk([['c6_a',C]]);await g.wait(16);await g.until(()=>C.state==='patrol'&&!g.now);await g.talk([['c6_b',C]]);})().catch(()=>{});
    await g.until(()=>g.items[0].gone);C.off=true;const d=g.w.doors[1];if(d.open)g.shut(d,false,'you');L.breath=false;
    await g.wait(1);await g.finn('f6_tape',{urgent:true});await g.wait(.6);g.own('tapeon',.8);const h=g.fx('tapehiss',{flat:true,bus:'direct',g:.55,wet:0,loop:true});await g.wait(1.2);
    const s=g.now=g.speak('e6_tape',{x:m.x+.3,z:m.z,room:m.room,g:.55,ref:1.5});/* held to your ear */await g.until(()=>g.t>=s.end+.6);g.now=null;h.stop(.05);g.own('radio_cut',.7);await g.wait(1.6);
    await g.finn('f6_after',{urgent:true});await g.wait(1.2);g.own('ep_hatch',.8,{rate:.8});/* the hatch in the vault floor */await g.wait(1.6);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 10. a tank that rings for half a minute: make the noise, then hide in it
S.push({title:'The tank',make(){
  const bar=(id,x,z)=>({id,x,z,touch:'bolt_strike1',use(g){g.fx('ep_hatch',{x,z,room:'tank',y:-.4,g:1.3,ref:6,wet:1.3,rate:.7});L.bang(g,x,z);}});
  const L={least:3,start:[0,2.6,0],hint:'h_tank',way:{x:0,z:-70,room:'out'},
    rooms:{hatch:room(box(-2,2,0,4),'pipe','metal','metal'),tank:room(box(-10,10,-60,0),'tank','metal','metal'),out:room(box(-2,2,-72,-60),'cloth','soft','cloth')},
    doors:[{a:'hatch',b:'tank',x:0,z:0,dir:'ns',w:1.6},{a:'tank',b:'out',x:0,z:-60,dir:'ns',w:1.8}],
    props:[],masks:[{id:'ring',x:0,z:-30,room:'tank',ref:9}],
    sounds:[{n:'drip0',x:0,z:-30,y:-1,g:0,ref:2}],
    items:[bar('bar0',1.6,-1.6),bar('bar1',-3,-21),bar('bar2',3,-41)],
    guards:[{id:'one',who:'brute',air:'whb',x:-6,z:-26,keys:0,pitch:.86,weight:1.1,ears:1.15,route:[{x:-6,z:-28},{x:6,z:-28}],wait:[2,4]},{id:'two',who:'brute',air:'huma',x:6,z:-50,keys:2,pitch:.96,ears:1.15,route:[{x:6.5,z:-50},{x:-6.5,z:-50}],wait:[2,4]}],
    checks:[[0,2.6,0],[-2,-20,0,m=>m.z<-19.5],[2,-40,0,m=>m.z<-39.5]]};
  // Your boot on the plates will do, if there is nothing better to hit. It rings for less.
  L.stamp=g=>{const m=g.w.me;if(m.room!=='tank'||g.t<(L.stampAt||0))return;L.stampAt=g.t+1.2;g.fx('bolt_strike1',{x:m.x,z:m.z,room:'tank',y:-1.5,g:1.2,ref:4,wet:1.3,rate:.6});L.bang(g,m.x,m.z,.62);};
  L.bang=(g,x,z,v=1)=>{const k=g.masks.ring;k.x=x;k.z=z;k.level=Math.max(k.level,v);L.hits=(L.hits||0)+1;g.note('bang');
    if((L.said||0)<g.t){L.said=g.t+16;const q=g.G[L.hits%2?'one':'two'];if(q.state==='patrol'&&!g.now)g.bark(q,g.cycle(['b_tank','b_tank2']));}};
  L.onStone=(g,s)=>{if(s.room==='tank')L.bang(g,s.x,s.z);};
  L.tick=(g,dt)=>{const k=g.masks.ring;k.level*=Math.exp(-dt/5);if(k.level<.02)k.level=0;
    if((L.drip=(L.drip??2)-dt)<0){L.drip=rnd(5,9);g.fx(pick(['drip0','drip1']),{x:rnd(-8,8),z:rnd(-55,-4),room:'tank',y:-1.4,g:.8,ref:5,wet:1.2});}
    if(L.hits&&!L.more&&g.failsHere>0&&k.level&&k.level<.24){L.more=true;g.finn('f_tank_more',{within:5});}};
  L.onReset=g=>{g.masks.ring.level=0;};
  L.script=async g=>{
    const m=g.w.me;for(const q of [g.G.one,g.G.two])q.onHear=n=>n.kind==='stone'||n.kind==='decoy'; // it comes from everywhere
    await g.wait(1);await g.radio({...g.G.one,who:'brute',x:-3,z:-14,room:'tank',state:'patrol'},['ra_5']);await g.wait(.6);await g.finn('f_tank_in',{urgent:true});
    await g.until(()=>m.room==='out'&&m.z<-63);await g.wait(.6);await g.until(()=>m.z<-68,14);await g.wait(.6);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 11. make your own cover
S.push({title:'Make some noise',make(){
  const mk=(id,x,z,loop,room,g=.75)=>({id,x,z,room,ref:13,loop,g,hearRef:8,level:0});
  const start=(id)=>(g,it)=>{const k=g.masks[id];if(k.level)return;k.level=1;k.until=g.t+24;g.own('ns3_wheel_ratchet',.9);g.din=g.t+1.3;/* they speak once the lever has stopped */g.w.noise(k.x,k.z,45,'decoy');g.note('machine',{id});L.queue.push(id);};
  const L={least:1,way:{x:6,z:-53,room:'out'},start:[0,3.5,0],hint:'h_machine',queue:[],
    rooms:{cell:room(box(-2,2,1,5),'chapel','stone','metal'),press:room(box(-8,8,-14,1),'works','stone','metal'),engine:room(box(-8,8,-31,-14),'boiler','metal','metal'),loft:room(box(-8,8,-46,-31),'stair','wood','wood'),out:{...room(box(4,8,-54,-46),'marble','stone'),air:{secs:0.7}}},
    doors:[{a:'cell',b:'press',x:0,z:1,dir:'ns',w:1,high:.8},{a:'press',b:'engine',x:5,z:-14,dir:'ns',w:1.7,kind:'door',open:false,mat:'metal',swing:'engine',hinge:0},{a:'engine',b:'loft',x:-5,z:-31,dir:'ns',w:1.7,kind:'door',open:false,swing:'loft',hinge:1},{a:'loft',b:'out',x:6,z:-46,dir:'ns',w:1.7}],
    props:[{...box(-2.2,2.4,-9,-6.4),mat:'metal',occ:.5},{...box(-3,3,-25,-20.5),mat:'metal',occ:.5},{...box(-1.5,2,-40,-36.5),mat:'wood',occ:.5}],
    patches:[{...box(-8,-6,-31,-14),floor:'soft'},{...box(-8,-3.6,-34,-29.6),floor:'soft'},{...box(2,8,-37,-33),floor:'glass'}],
    masks:[mk('press',-6.4,-10.5,'ep_factory','press'),mk('engine',6.4,-27,'ns_pump_cavitation','engine'),mk('wheel',-6.6,-42,'grind','loft',.55)],
    sounds:[{n:'ep_alarm_distant',x:0,z:-13,y:4,g:.45,ref:6,room:'press'},{n:'ep_alarm_distant',x:0,z:-45,y:3,g:.4,ref:6,room:'loft'},{n:'pipe_steam',x:7.5,z:-17,y:.4,g:.4,ref:2.5},{n:'roller_0',x:-7,z:-3,y:0,g:.5,ref:4},{n:'ns4_chain_tension',x:7,z:-39,y:2,g:.5,ref:4},{n:'draft',x:6,z:-53,y:1,g:0.15,ref:7}],
    items:[{id:'press',x:-6.4,z:-10.5,touch:'works_tooth0',use:start('press')},{id:'engine',x:6.4,z:-27,touch:'works_tooth1',use:start('engine')},{id:'wheel',x:-6.6,z:-42,touch:'works_tooth2',use:start('wheel')},stone('bolt',7,-4,2),stone('nut',-7.2,-28.6,1)],
    guards:[{id:'dunn',who:'dunn',air:'wha',mutter:['dm_2','d_no2'],x:0,z:-17.5,keys:1,pitch:1.06,route:[{x:5,z:-16.5},{x:-4.5,z:-18}],wait:[1,2]},{id:'gate1',who:'brute',air:'snuffle',loud:1.5,x:2.4,z:-12.4,keys:0,pitch:.86,weight:1.15},{id:'gate2',who:'brute',air:'whb',x:1,z:-34.6,keys:2,pitch:.94,ears:.95,route:[{x:0,z:-34.4},{x:6.6,z:-41}],wait:[2,4]},{id:'gate3',who:'brute',air:'huma',tone:.9,x:4.6,z:-44.4,keys:0,pitch:.8,weight:1.2}],
    checks:[[0,3.5,0],[5,-15.6,0,m=>m.room==='engine'],[-5,-32.4,0,m=>m.room==='loft']]};
  L.tick=(g,dt)=>{
    const D=g.G.dunn;
    // "Shut every door." So he does: any he walks through, once he is through it. It takes away whatever the open door was hiding.
    const m=g.w.me;for(const d of g.w.doors){if(!d.swing)continue;const far=hyp(D.x-d.x,D.z-d.z);if(d.open&&far<.7&&g.failsHere<2)d.his=true;
      if(d.his&&far>1.1){d.his=false;if(d.open&&D.state!=='alert'&&D.state!=='caught'&&hyp(m.x-d.x,m.z-d.z)>1){g.shut(d,false,D);g.note('shutBy',{by:'dunn'});}}}
    // The shaft along the roof never stops: one slow iron tooth after another, whatever else is running.
    if((L.shaft=(L.shaft??.5)-dt)<0){L.shaft=.95;L.cog=!L.cog;const R=g.w.me.room;if(R!=='out')g.fx(L.cog?'works_tooth1':'works_tooth2',{x:0,z:clamp(g.w.me.z-2,-45,-1),room:R==='cell'?'press':R,y:3.6,g:g.now?.22:.5,ref:5,rate:.62});}
    for(const id of ['press','engine','wheel']){const k=g.masks[id];if(!k.level)continue;
      if(hyp(D.x-k.x,D.z-k.z)<1.7&&D.state!=='alert'){k.fix=(k.fix||0)+dt;/* he gets quicker at it */if(k.fix>[4.5,3,2][Math.min(2,L.fixed||0)]){k.level=0;k.fix=0;L.fixed=(L.fixed||0)+1;}}
      if(g.t>k.until)k.level=0;
      if(!k.level){k.fix=0;g.fx('works_tooth0',{x:k.x,z:k.z,room:k.room,g:1.3,ref:7});}}
    // Whichever is running, he goes to turn it off.
    const on=['press','engine','wheel'].find(id=>g.masks[id].level);
    if(on&&D.state!=='search'&&D.state!=='alert'&&D.state!=='caught'){const k=g.masks[on];D.go('search',{x:k.x+(k.x<0?.9:-.9),z:k.z},'decoy');D.job=on;}
    // The one who guards that room goes too, which leaves his door.
    if(on)for(const id of ['gate1','gate2','gate3']){const b=g.G[id],k=g.masks[on];if(b.state==='caught'||b.state==='alert')continue;
      if(b.room===k.room){if(b.state!=='search')b.go('search',{x:k.x+(k.x<0?1:-1),z:k.z+(id==='gate2'?.9:2)},'decoy');else if(!b.way.length)b.timer=Math.min(b.timer,3);}
      else if(b.state==='search'&&b.why==='decoy'){b.state='post';b.way=[];}}
  };
  L.onReset=g=>{for(const id of ['press','engine','wheel'])g.masks[id].level=0;/* he starts by walking away from where you are put back */const D=g.G.dunn;D.i=1;L.fixed=0;for(const d of g.w.doors)d.his=false;};
  L.script=async g=>{
    const m=g.w.me,D=g.G.dunn;let n=0;
    D.bark=k=>k==='stone'?(g.masks.press.level||g.masks.engine.level||g.masks.wheel.level?['d7_a',0,'d7_b',0,'d7_c'][n++%5]:undefined):undefined;
    await g.wait(1);const s=g.now=g.speak('e7_a',{x:0,z:-12,room:'press',g:1.6,ref:9});await g.until(()=>g.t>=s.end+.3);g.now=null;await g.wait(5);await g.finn('f7_in',{urgent:true});
    await g.until(()=>m.room==='out'&&m.z<-51);await g.wait(.8);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 12. no cover at all
S.push({title:'Quiet',make(){
  const L={stones:0,start:[0,1.5,0],end:{x:0,z:-44},hint:'h_stop',breath:true,rain:{hard:.5,g:2.2},
    rooms:{door:room(box(-2,2,-2,3),'cloth','soft','cloth'),great:{...room(box(-10,10,-32,-2),'marble','tile','stone'),air:{secs:1.5}},street:room(box(-6,6,-48,-32),'street','grit')},
    doors:[{a:'door',b:'great',x:0,z:-2,dir:'ns',w:1.6},{a:'great',b:'street',x:0,z:-32,dir:'ns',w:2}],
    props:[{...box(-5.6,-4.2,-9,-7.6),mat:'stone'},{...box(4.2,5.6,-9,-7.6),mat:'stone'},{...box(-5.6,-4.2,-20,-18.6),mat:'stone'},{...box(4.2,5.6,-20,-18.6),mat:'stone'},/* a car at the kerb outside */{...box(3,4.8,-43.6,-39.6),mat:'metal',low:true}],
    // One strip of carpet, with a turn in it. Your feet tell you when you have left it.
    patches:[{...box(-1.3,1.3,-13,-2),floor:'soft'},{...box(-1.3,8.2,-15.4,-13),floor:'soft'},{...box(5.8,8.2,-26,-13),floor:'soft'}],
    masks:[],items:[],sounds:[{n:'gust',x:0,z:-44,y:2,g:.2,ref:9},{n:'crowd',x:0,z:-47,y:0,g:.3,ref:9},
      // The only place with a glass roof, and it has just started to rain. Each drop rings the hall.
      {n:'skylight',x:-5,z:-12,y:7,g:.5,ref:7,room:'great'},{n:'skylight2',x:5,z:-25,y:7,g:.5,ref:7,room:'great'}],
    guards:[{id:'examiner',who:'examiner',x:-7.4,z:-13.5,silent:true,mute:true,ears:.8,got:'b_got'},{id:'dunn',who:'dunn',x:-3.2,z:-23,keys:1,pitch:1.06,ears:.8},{id:'gate',who:'brute',x:2.6,z:-29.6,keys:0,pitch:.86,weight:1.15,ears:.65},{id:'charlie',who:'charlie',x:3.5,z:-20.8,deaf:true,mute:true,silent:true,keep:true}],
    checks:[[0,1.5,0],[0,-9.5,0,m=>m.z<-9&&m.room==='great'],[7,-15,0,m=>m.x>5.8&&m.z<-14&&m.room==='great']]};
  L.tick=(g,dt)=>{L.idle=(L.idle??3)-dt;if(L.idle<0){L.idle=rnd(4,8);const q=pick([g.G.dunn,g.G.gate,g.G.examiner]);if(!q.off&&!g.now)g.fx(pick(['cloth','last_shift','breath']),{follow:q,g:.2,ref:4,wet:1.2,maxOcc:.5});}
    // He walks, then stops to listen, over and over. If you are left behind he comes back for you.
    const C=g.G.charlie,m=g.w.me;
    if(L.lead){
      L.beat=(L.beat??1.5)-dt;if(L.beat<0){L.step=!L.step;L.beat=L.step?rnd(2.6,3.8):rnd(2,3.4);C.way=[];}
      const far=hyp(C.x-m.x,C.z-m.z);
      if(L.step&&!C.way.length){while(L.lead.length>1&&hyp(L.lead[0].x-C.x,L.lead[0].z-C.z)<.6)L.lead.shift();
        const p=far>4.6?{x:m.x,z:m.z-1.6}:L.lead[0];if(hyp(p.x-C.x,p.z-C.z)>.5)C.way=g.w.route(C,p);}
      if(far>5.5&&C.way.length&&!L.back){L.back=true;C.way=[];}if(far<3.2)L.back=false;
    }
    L.moving=!!L.lead&&L.step&&C.way.length>0;const k=g.masks.steps;if(k){k.x=C.x;k.z=C.z;k.level=L.moving?1:0;}};
  L.lull=g=>L.lead?['h_step']:['h_soft','h_go'];
  L.script=async g=>{
    const m=g.w.me,{examiner:E,dunn:D,gate:B,charlie:C}=g.G;g.w.boots=1;await g.wait(1.6);await g.finn('f8_in',{urgent:true});
    await g.until(()=>m.room==='great');const a=g.now=g.speak('e8_a',{at:E,ref:9});await g.until(()=>g.t>=a.end);g.now=null;
    await g.until(()=>m.x>5.4&&m.z<-14.5);await g.until(()=>m.still>.3,3);
    const ask=async()=>{for(let k=0;k<3;k++)g.fx('click3',{follow:C,y:.2,g:1.2,ref:6,wet:1,delay:k*.42});await g.wait(1.5);};
    await ask();g.finn('f8_choice',{urgent:true});const from=g.t,n=g.clicks;let answer=false;
    // Clicking is loud in here. This once, somebody is on your side.
    const deaf=[E,D,B].map(q=>[q,q.hear]);for(const [q,h] of deaf)q.hear=x=>{if(x.kind!=='click')h.call(q,x);};
    let again=g.t+9,asks=0;await g.until(()=>{if(g.clicks>n&&g.t>from+.5){answer=true;return true;}if(g.t>again&&m.z>-24){again=g.t+10;if(++asks>2)return true;ask().catch(()=>{});}return m.z<-26||m.room==='street';});
    const talk=async(k,q,o)=>{const s=g.now=g.speak(k,{at:q,ref:9,...o});await g.until(()=>g.t>=s.end);g.now=null;await g.wait(.45);};
    if(answer){
      g.note('answer');g.store.ending='both';await g.wait(1);await talk('e8_b',E);await g.wait(.8);await talk('c8_rats',C);await talk('d8_loft',D);
      for(const q of [E,D]){q.state='script';q.brain=dt=>{q.travel(dt,1.7);if(!q.way.length)q.off=true;return true;};q.way=g.w.route(q,{x:0,z:.5});q.silent=false;q.deaf=true;}
      await g.wait(3.4);C.silent=false;C.pitch=1.12;C.weight=.8;C.x=Math.min(C.x,6);
      g.w.masks.push(g.masks.steps={id:'steps',x:C.x,z:C.z,ref:7,level:0});C.brain=dt=>{if(L.moving)C.travel(dt,1.05);return true;};
      await talk('c8_walk',C,{ref:7});g.checks.push([m.x,m.z,m.h]);g.check=g.checks.length-1;
      const path=()=>[{x:5.2,z:-23},{x:3,z:-26.4},{x:.4,z:-28.6},{x:0,z:-31},{x:0,z:-37}];
      L.lead=path();L.hint='h_step';L.onReset=()=>{Object.assign(C,{x:6.6,z:-21,room:'great',way:[],state:'post'});L.step=false;L.beat=2.5;L.lead=path();for(const q of [E,D])q.off=true;};
      await g.until(()=>m.room==='street'&&m.z<-36);C.brain=()=>true;await g.wait(1);await talk('c8_loud',C,{ref:7});await g.wait(1);await g.finn('f8_both',{urgent:true});
    }else{
      g.store.ending='one';await talk('e8_b',E);await talk('c8_none',C);
      // Then he walks away from you, as loudly as he can, and takes them all with him.
      g.checks.push([m.x,m.z,m.h]);g.check=g.checks.length-1;
      const lure=()=>{C.silent=false;C.weight=1.2;C.pitch=1.12;C.brain=dt=>{C.travel(dt,1.3);return true;};C.way=g.w.route(C,{x:-8,z:-6});for(const [q,dx] of [[E,-1],[D,.6],[B,1.8]]){q.off=false;q.state='script';q.brain=dt=>{q.travel(dt,1.25);return true;};q.deaf=true;q.way=g.w.route(q,{x:-7+dx,z:-7.4});}};
      lure();L.onReset=lure;await g.until(()=>m.room==='street'&&m.z<-38);await g.finn('f8_one',{urgent:true});await g.wait(1.6);
      for(let k=0;k<3;k++)g.fx('click3',{x:0,z:-31,room:'great',g:1.8,ref:12,wet:1.4,delay:k*.42});await g.wait(3);
    }
    await g.wait(.6);await g.finn('f8_end',{urgent:true});await g.wait(2.5);g.done();
  };
  return L;}});
}
