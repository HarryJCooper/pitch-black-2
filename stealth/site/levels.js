/* Pitch Black: Hush. Nine places. Each one adds a way to use sound, or takes one away.
   Metres, north is -z. Rooms touch only at their doors. */
'use strict';
{
const {hyp,rnd,clamp,pick}=W,S=Hush.levels,PI=Math.PI;
const box=(x0,x1,z0,z1)=>({x:[x0,x1],z:[z0,z1]});
const room=(a,rev,floor,wall='stone')=>({...a,rev,floor,wall});
/* A machine that breathes: loud, then quiet, over and over. */
const cycle=(on,off,o)=>({loop:null,level:0,clock:0,...o,update(dt){this.clock+=dt;const t=this.clock%(on+off);this.on=t<on;const want=this.on?1:0;this.level+=clamp(want-this.level,-dt*2.6,dt*3.4);}});
const at=(g,x,z,r=1.5)=>hyp(g.w.me.x-x,g.w.me.z-z)<r;
const stone=(id,x,z,n=1)=>({id,x,z,auto:true,r:1.2,loop:'chapel_drops',g:.0,use(g){g.w.stones+=n;g.own('pebble_pouch',.8);g.finn('f_stones',{within:6});}});

// ------------------------------------------------------------ the lesson: clear means open, dull means blocked
S.push({title:'Under the rubble',make(){
  /* Every way on has the same tapping behind it. The pipes carry it everywhere; only the rock differs. */
  const TAPS={fork:[{x:9.2,z:-8.5,room:'crawl'},{x:-9.2,z:-8.5,room:'deadA'}],
    three:[{x:-2,z:-19.6,room:'slabs'},{x:15.6,z:-19.6,room:'deadB'},{x:8,z:-28,room:'coats'}]};
  const L={stones:0,start:[0,1.2,0],hint:'f0_wall',
    rooms:{pocket:room(box(-4,4,-4.4,2),'rubble','grit'),fork:room(box(-5,5,-13,-4.4),'hall','stone'),deadA:room(box(-11,-5,-12,-5.5),'rubble','grit'),crawl:room(box(5,11,-13,-5.5),'pipe','metal','metal'),
      three:room(box(3,13,-24,-13),'tunnel','wet'),deadB:room(box(13,18,-23,-16),'rubble','grit'),coats:room(box(4.5,11.5,-30,-24),'cloth','soft','cloth'),
      slabs:room(box(-13,3,-27,-16.4),'hall','stone'),out:room(box(-19,-13,-21,-16.4),'stair','stone')},
    doors:[{a:'pocket',b:'fork',x:0,z:-4.4,dir:'ns',w:1.8},{a:'fork',b:'crawl',x:5,z:-8.5,dir:'ew',w:1.8},{a:'fork',b:'deadA',x:-5,z:-8.5,dir:'ew',w:1.8,kind:'door',open:false,locked:true,mat:'stone'},
      {a:'crawl',b:'three',x:8,z:-13,dir:'ns',w:1.8},{a:'three',b:'slabs',x:3,z:-18.2,dir:'ew',w:1.8},{a:'three',b:'deadB',x:13,z:-19.6,dir:'ew',w:1.8,kind:'door',open:false,locked:true,mat:'stone'},{a:'three',b:'coats',x:8,z:-24,dir:'ns',w:1.8,kind:'curtain',open:true},
      {a:'slabs',b:'out',x:-13,z:-18.2,dir:'ew',w:1.8}],
    props:[{...box(-1.7,1.7,-1.5,-.9),mat:'stone'},{...box(-11,.6,-20.9,-20.2),mat:'stone'}],
    sounds:[{n:'ns_pipe_drip',x:-3.4,z:-11.8,y:-1,g:.3,ref:2},{n:'draft',x:-18,z:-18,y:1,g:.9,ref:6}],
    items:[{id:'earpiece',x:0,z:-3.2,auto:true,r:1,use(g){g.own('radio_open',.6,{wet:0});}},stone('coat',9.8,-28.4,2)],
    guards:[{id:'warden',who:'brute',x:-3,z:-24,off:true,keys:0,pitch:.86,weight:1.1,route:[{x:-1.4,z:-23.6},{x:-10,z:-23.6}],wait:[1,2]}],
    checks:[[0,1.2,0],[0,-5.4,0,m=>m.room==='fork'],[8,-14.2,0,m=>m.room==='three'],[2,-18.2,-PI/2,m=>m.room==='slabs']]};
  L.tick=(g,dt)=>{
    const m=g.w.me,set=g.items[0].gone&&TAPS[m.room==='crawl'?'three':m.room==='coats'||m.room==='deadB'?'three':m.room];
    if(set&&!g.now&&(L.tapT=(L.tapT??.5)-dt)<0){ // one opening, then the next, so they can be told apart
      const a=set[L.turn=((L.turn??-1)+1)%set.length];L.tapT=1.75;
      for(let k=0;k<3;k++)g.fx('bolt_strike0',{...a,y:.3,g:1.5,ref:7,wet:.8,rate:1.25,delay:k*.24});
      g.note('tap',{room:a.room});
    }
    // Standing at rock, pushing. Say it again only for somebody who really is stuck.
    if(g.w.doors.some(d=>d.locked&&hyp(d.x-m.x,d.z-m.z)<1.4))L.rock=(L.rock||0)+dt;
    if(L.rock>4&&g.t>(L.told||0)){L.told=g.t+30;L.rock=0;g.finn('h_dull',{once:false,within:6});}
  };
  L.script=async g=>{
    const m=g.w.me,ear=g.items[0],G=g.G.warden;
    L.pinned=true;g.own('boom',.7,{wet:.4});g.own('ring',.12,{wet:0});await g.wait(2.6);g.fx('crash',{x:0,z:-11,room:'fork',g:1.1,ref:7,rate:.7,wet:1.2});await g.wait(2.2);g.own('last_breath',.5);await g.wait(1.6);L.pinned=false;
    // Finn, out of a tiny loudspeaker on the floor, with a slab in between.
    const open=()=>!g.w.blocked(m,ear),calls=['f_call','f0_dull','f_call2','f0_dull'];let i=0,was=false;
    while(!ear.gone){
      const k=open()&&!was?(was=true,'f0_clear'):was&&open()?'f_call2':calls[i++%4];
      const s=g.now=g.speak(k,{x:ear.x,z:ear.z,room:'pocket',g:1,ref:3.6,wet:.7,maxOcc:.75});
      await g.until(()=>ear.gone||g.now!==s||g.t>=s.end);if(ear.gone){s.src?.stop?.(.03);if(g.now===s)g.now=null;break;}
      g.fx('radio_cut',{x:ear.x,z:ear.z,y:-1,g:.35});const o=open();await g.until(()=>ear.gone||open()!==o&&!was,2.2);
    }
    await g.wait(.5);await g.finn('f_found',{urgent:true});
    await g.until(()=>m.room==='fork');await g.wait(4.2);if(m.room==='fork')await g.finn('f0_two',{urgent:true});
    await g.until(()=>m.room==='crawl');g.finn('f0_good',{within:5});
    await g.until(()=>m.room==='three');await g.wait(5.6);if(m.room==='three')g.finn('f0_three',{within:6});
    await g.until(()=>m.room==='three'&&m.x<5.4||m.room==='slabs');
    G.off=G.startOff=false;await g.finn('f0_wall',{urgent:true});
    await g.until(()=>m.room==='out');await g.wait(.6);await g.finn('f0_past',{urgent:true});
    await g.until(()=>m.x<-16.4,40);await g.wait(1);await g.finn('f0_taps',{urgent:true});await g.wait(1.2);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 1. a space, an echo, and standing still
S.push({title:'The fallen hall',make(){
  const L={start:[0,2.6,0],hint:'h_stop',
    rooms:{pocket:room(box(-2,2,0,4),'rubble','grit'),hall:room(box(-7,7,-17,0),'hall','grit'),office:room(box(7,12,-9,-4),'chapel','wood','wood'),store:room(box(-13,-7,-15,-9),'tile','tile','tile'),stair:room(box(-2.2,2.2,-29,-17),'stair','stone')},
    doors:[{a:'pocket',b:'hall',x:0,z:0,dir:'ns',w:1.5},{a:'hall',b:'office',x:7,z:-6.5,dir:'ew',w:1.4},{a:'hall',b:'store',x:-7,z:-12,dir:'ew',w:1.4},{a:'hall',b:'stair',x:0,z:-17,dir:'ns',w:2}],
    props:[{...box(-3.6,-1.2,-9.2,-7.6),mat:'stone'},{...box(2.4,4.2,-13.4,-12),mat:'stone'}],
    sounds:[{n:'ns_pipe_drip',x:4.5,z:-3,y:-1,g:.35,ref:2},{n:'pipe_steam',x:-6.4,z:-4,y:.4,g:.42,ref:2.2},{n:'draft',x:0,z:-28,y:1,g:1.0,ref:7},{n:'ep_wind_tower',x:0,z:-30,y:2,g:.35,ref:5},{n:'chapel_drops',x:-11,z:-13,y:-1,g:.6,ref:2.6}],
    items:[stone('tin',10.6,-7.6,2),stone('gravel',-11.4,-10.4,2)],
    guards:[{id:'dunn',who:'dunn',x:.6,z:-27,off:true,keys:1,pitch:1.06,speed:1.15,grace:1},{id:'listener',who:'charlie',x:1.5,z:-23.4,off:true,silent:true,mute:true,deaf:true}],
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
    await g.finn('f_click',{urgent:true});const n=g.clicks;await g.until(()=>g.clicks>n,14);
    // Now it is yours for a while. Nobody comes until you have had a look round.
    const t0=g.t;await g.until(()=>g.t-t0>16&&(m.z<-13.5||g.items.every(x=>x.gone))||g.t-t0>75,120);
    if(m.z>-13.5||true)g.finn('f_wind',{within:5});
    await g.until(()=>m.z<-11&&Math.abs(m.x)<6.5&&m.room==='hall'||g.t-t0>110);
    L.wardens=true;D.off=false;D.startOff=false;D.state='script';D.brain=()=>{if(D.state!=='script')return false;D.travel(1/30,D.vel??1.15);return true;};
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
    C.off=false;await g.finn('f_dig',{urgent:true});
    await g.until(()=>m.room==='stair'&&m.z<-18.2);g.checks.push([0,-18.4,0]);g.check=g.checks.length-1;
    // Someone who doesn't walk, or talk, or dig.
    for(let k=0;k<3;k++)g.fx('click3',{follow:C,y:.2,g:.8,ref:4,wet:1.2,delay:k*.30});
    await g.wait(1.4);await g.finn('f_stairs',{urgent:true});
    await g.until(()=>m.z<-22.4,60);g.fx('breath',{follow:C,y:.2,g:.18,ref:1.6,wet:.3,rate:.85});
    await g.until(()=>m.z<-26.8);await g.wait(.5);g.own('doorc',.5);await g.wait(1);g.finn('f_out1',{urgent:true});await g.until(()=>g.heard.has('f_out1')&&!g.now&&!g.queue.length,14);await g.wait(.8);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 2. move under a louder sound
S.push({title:'The overflow',make(){
  const pump=cycle(4.6,4.4,{id:'pump',x:0,z:-27,room:'basin',ref:16,loop:'ep_waterpump',g:2.1,y:-1,hearRef:9,wet:1});
  const L={least:0,start:[0,0,0],hint:'h_cover',
    rooms:{landing:room(box(-2,2,-4,2),'stair','stone'),drain:room(box(-2,2,-17,-4),'tunnel','wet'),basin:room(box(-9.5,9.5,-36,-17),'cistern','wet'),nook:room(box(9.5,14,-29,-24),'cloth','soft','cloth'),pipe:room(box(-7.4,-4.6,-49,-36),'pipe','metal','metal'),shaft:room(box(-8.5,-3.5,-55,-49),'stair','stone')},
    doors:[{a:'landing',b:'drain',x:0,z:-4,dir:'ns',w:1.8},{a:'drain',b:'basin',x:0,z:-17,dir:'ns',w:2.4},{a:'basin',b:'nook',x:9.5,z:-26.5,dir:'ew',w:1.6},{a:'basin',b:'pipe',x:-6,z:-36,dir:'ns',w:1.7},{a:'pipe',b:'shaft',x:-6,z:-49,dir:'ns',w:1.7}],
    props:[{...box(-1.8,1.8,-28.6,-25.4),mat:'metal'}],
    patches:[{...box(-9.5,-7.3,-36,-17),floor:'mud'},{...box(7.3,9.5,-36,-17),floor:'mud'},{...box(-9.5,9.5,-19,-17),floor:'stone'}],
    masks:[pump],
    sounds:[{n:'lw_crypt',x:0,z:-22,y:-1,g:.35,ref:4},{n:'ns_pipe_drip',x:-6,z:-44,y:1,g:.7,ref:4},{n:'draft',x:-6,z:-54,y:2,g:.9,ref:7},{n:'chapel_drops',x:12.5,z:-27,y:-.6,g:.4,ref:2.5}],
    items:[{id:'cloth',x:12,z:-26.5,auto:true,r:1.3,use(g){g.w.boots=.6;g.own('wick_tie',.7);g.finn('f2_rag',{urgent:true});}},stone('silt',-8.4,-20.5,2)],
    guards:[{id:'keeper',who:'brute',x:5.2,z:-24,keys:0,pitch:.86,weight:1.15,route:[{x:5.2,z:-22},{x:5.2,z:-32.5},{x:-5,z:-32.5},{x:-5,z:-22}],wait:[1.2,2.4]}],
    checks:[[0,0,0],[0,-15.4,0,m=>m.z<-14.5],[-6,-37.4,0,m=>m.room==='pipe']]};
  L.tick=(g)=>{const on=pump.on;if(on!==L.was){L.was=on;g.fx(on?'intake_low0':'ep_valve_clunk',{x:0,z:-26,room:'basin',y:0,g:1.3,ref:10,wet:1});}
    if(g.w.me.room==='basin'&&g.w.floorAt(g.w.me.x,g.w.me.z)==='mud'&&!L.mud){L.mud=1;}};
  L.script=async g=>{
    const m=g.w.me;await g.wait(2.2);await g.finn('f2_in',{urgent:true});
    await g.until(()=>m.room==='basin');const t=g.t;
    (async()=>{await g.until(()=>g.t-t>26||g.falls&&g.failsHere>0);g.finn('f2_edge',{within:14});})().catch(()=>{});
    await g.until(()=>m.room==='shaft'&&m.z<-52);await g.finn('f2_out',{urgent:true});await g.wait(.5);for(let i=0;i<4;i++)g.own('platform_step'+i,.6,{delay:i*.45,wet:1});await g.wait(2.1);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 3. rooms that ring, rooms that swallow, doors, and stones
S.push({title:'The wash house',make(){
  const sheets=[];for(let i=0;i<3;i++)sheets.push({...box(-18.6+i*2.8,-17.6+i*2.8,i%2?-18:-14.6,i%2?-11.4:-8),mat:'cloth',occ:.5});
  const L={least:2,start:[0,1,0],hint:'h_stone',
    rooms:{lobby:room(box(-3,3,-4,2),'stair','stone'),wash:room(box(-8,8,-18,-4),'tile','tile','tile'),sheets:room(box(-20,-8,-18,-8),'cloth','soft','cloth'),boiler:room(box(-22,-12,-28,-18),'boiler','grit','metal'),passage:room(box(-12,9,-22,-18),'hall','stone'),yard:room(box(9,15,-24,-16),'street','stone')},
    doors:[{a:'lobby',b:'wash',x:0,z:-4,dir:'ns',w:1.6,kind:'door'},{a:'wash',b:'sheets',x:-8,z:-13,dir:'ew',w:1.6,kind:'curtain',open:true},{a:'sheets',b:'boiler',x:-17,z:-18,dir:'ns',w:1.5,kind:'door',open:false,mat:'metal'},{a:'boiler',b:'passage',x:-12,z:-20,dir:'ew',w:1.5,kind:'door',open:false,mat:'metal'},{a:'wash',b:'passage',x:4.5,z:-18,dir:'ns',w:1.6,kind:'door'},{a:'passage',b:'yard',x:9,z:-20,dir:'ew',w:1.6}],
    props:[...sheets,{...box(2.6,4.6,-11.5,-10.3),mat:'tile',low:true}],
    masks:[{id:'mangle',x:-18.6,z:-24.5,ref:11,loop:'ep_factory',g:2.4,hearRef:8,sound:{y:-.3}}],
    sounds:[{n:'ns5_water_steady',x:7,z:-15,y:0,g:.35,ref:2.4},{n:'ep_wind_tower',x:14.5,z:-20,y:2,g:.6,ref:6},{n:'pipe_steam',x:-21,z:-19.5,y:.6,g:.5,ref:3},{n:'drip0',x:-14,z:-9,y:-1,g:0,ref:2}],
    items:[{id:'mangle',x:-18.6,z:-24.5,touch:'ns3_wheel_ratchet',use(g){const k=g.masks.mangle;if(k.level){return;}k.level=1;k.until=g.t+30;g.own('ns3_wheel_ratchet',.8);g.w.noise(-18.6,-24.5,40,'decoy');g.note('machine');}},stone('soap',-10,-16.6,2),stone('peg',13.5,-17.2,1)],
    guards:[{id:'dunn',who:'dunn',x:5.4,z:-9.6,keys:1,pitch:1.06,route:[{x:5.4,z:-9.6},{x:4.5,z:-16.5},{x:-6,z:-20.2},{x:4.5,z:-20.2}],wait:[1.8,3.4]},{id:'washer',who:'washer',x:3.6,z:-13.4,mute:true,deaf:true,silent:true,route:[]},{id:'gate',who:'brute',x:6.4,z:-19.4,keys:0,pitch:.86,weight:1.15}],
    checks:[[0,1,0],[-10,-13,-PI/2,m=>m.room==='sheets'],[-13,-20,PI/2,m=>m.room==='passage'&&m.x<-6]]};
  L.tick=(g,dt)=>{const k=g.masks.mangle,D=g.G.dunn;
    if(k.level&&(g.t>k.until||hyp(D.x+18.6,D.z+24.5)<1.6)){k.level=0;g.fx('works_tooth0',{x:k.x,z:k.z,room:'boiler',g:1.2,ref:6});if(hyp(D.x+18.6,D.z+24.5)<4)g.bark(D,'d3_off');}
    // It is only as loud as the doors let it be. Open one, and they hear it.
    if(k.level&&(L.call=(L.call||0)-dt)<0){L.call=1.2;for(const id of ['dunn','gate']){const q=g.G[id];if(q.state!=='search')g.w.noise(k.x,k.z,45,'decoy');}}
    L.sw=(L.sw??1)-dt;const m=g.w.me;if(L.sw<0){L.sw=rnd(2.5,5);if(!g.now)g.fx(pick(['pail_fill','pail_rattle','slap0','slap3']),{x:3.6+rnd(-.6,.6),z:-14.2,room:'wash',y:-.6,g:.75,ref:4,wet:1});}
    if(m.room==='sheets'&&L.brush!==undefined&&m.still===0){L.brush-=dt;if(L.brush<0){L.brush=rnd(1.2,2.2);g.fx('cloth',{fix:true,x:pick([-.5,.5]),z:-.2,g:.35,wet:.05});}}else L.brush??=.8;};
  L.onAlert=()=>{};
  L.script=async g=>{
    const m=g.w.me,D=g.G.dunn,A=g.G.washer,rest=D.route;D.route=[rest[0]];D.state='post';
    await g.wait(1.6);
    // Their talk is there for anyone who creeps close enough to hear it.
    const tea=g.talk([['d3_a',D,{gap:.5}],['w3_a',A,{ref:6,gap:.6}],['d3_b',D,{gap:.5}],['w3_b',A,{ref:6,gap:.4}],['d3_c',D,{gap:.9}],['w3_c',A,{ref:6}]]);
    g.finn('f3_door',{within:60});
    await tea;await g.wait(5);D.route=rest;D.home.i=1;D.i=1;if(D.state==='post')D.state='patrol';
    D.bark=(k)=>k==='stone'&&g.masks.mangle.level?'d3_run':undefined;
    await g.until(()=>m.room==='sheets'||m.room==='passage'||g.t>95);g.finn('f3_stone',{within:30});
    await g.until(()=>m.room==='yard'&&m.x>11);await g.wait(1.2);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 4. the bell, the biggest room there is
S.push({title:'The Lantern House',make(){
  const pews=[];for(let z=-14;z>-38;z-=6)for(const s of [-1,1])pews.push({...box(s<0?-7.4:2.2,s<0?-2.2:7.4,z-.6,z+.6),mat:'wood',occ:.35});
  const L={least:2,start:[0,1,0],hint:'h_cover',
    rooms:{porch:room(box(-4,4,-6,2),'chapel','stone','wood'),nave:room(box(-11,11,-44,-6),'nave','stone'),chapel:room(box(11,16,-22,-15),'chapel','soft','cloth'),gallery:room(box(-4,4,-53,-44),'stair','wood','wood')},
    doors:[{a:'porch',b:'nave',x:0,z:-6,dir:'ns',w:2,kind:'door',open:false},{a:'nave',b:'chapel',x:11,z:-18.5,dir:'ew',w:1.6,kind:'curtain'},{a:'nave',b:'gallery',x:0,z:-44,dir:'ns',w:1.8}],
    props:pews,patches:[{...box(-11,-9.2,-30,-8),floor:'soft'},{...box(6,11,-41,-34),floor:'glass'}],
    masks:[{id:'bell',x:0,z:-26,ref:60}],
    sounds:[{n:'nave',x:0,z:-26,y:6,g:.10,ref:14},{n:'draft',x:0,z:-52,y:1,g:.8,ref:7},{n:'fire',x:14.6,z:-17,y:-.5,g:.35,ref:2}],
    items:[stone('wax',14.5,-20.4,2)],
    guards:[{id:'south',who:'brute',x:-5,z:-11,keys:0,pitch:.86,weight:1.15,route:[{x:-8,z:-11},{x:8,z:-11}],wait:[.6,1.6]},{id:'dunn',who:'dunn',x:4,z:-23,keys:1,pitch:1.06,route:[{x:8.6,z:-23},{x:-8.4,z:-23}],wait:[1,2]},{id:'north',who:'brute',x:-3,z:-35,keys:2,pitch:.94,route:[{x:-8,z:-35},{x:5,z:-35},{x:0,z:-41.5}],wait:[.8,1.8]},{id:'ringer',who:'ringer',x:14.5,z:-18.5,mute:true,deaf:true,silent:true}],
    checks:[[0,-4.6,0],[0,-17,0,m=>m.z<-16.5&&m.room==='nave'],[0,-29,0,m=>m.z<-28.6],[0,-40,0,m=>m.z<-39.5]]};
  const peals=[4,5,3,5,2,4,6];
  L.tick=(g,dt)=>{const b=g.masks.bell;
    L.next=(L.next??3)-dt;b.level=Math.max(0,b.level-dt*(L.left>0?.55:1.5));
    if(L.next<0){
      if(!(L.left>0)){L.n=(L.n??-1)+1;L.left=L.long?12:peals[L.n%7];L.long=false;L.total=L.left;}
      L.left--;const k=(L.total-L.left)%3;b.level=1;
      const s=g.fx('bell'+k,{x:0,z:-26,y:7,room:'nave',g:2.6,ref:13,wet:1.1,maxOcc:.75});(L.rung||=[]).push(s);
      if(L.left>0)L.next=.93;else{L.next=[3.8,4.4,5.4,4,6,4.6,5][L.n%7]+1.15;L.hush=1.05;}
    }
    if(L.hush>0&&(L.hush-=dt)<=0){for(const s of L.rung)s.stop(.35);L.rung=[];b.level=0;g.fx('ns3_screen_latch',{x:0,z:-26,y:6,room:'nave',g:1.3,ref:12,wet:1.2});}
  };
  L.script=async g=>{
    const m=g.w.me,D=g.G.dunn,R=g.G.ringer;await g.wait(1.2);await g.finn('f4_in',{urgent:true});
    await g.until(()=>m.room==='nave');
    (async()=>{await g.until(()=>L.left===0&&D.state==='patrol'&&!g.now&&g.t>6);await g.wait(.9);await g.talk([['d4_a',D,{ref:8}],['d4_b',D,{ref:8}]]);})().catch(()=>{});
    (async()=>{await g.until(()=>m.room==='chapel'&&m.x>12);g.checks.splice(2,0);await g.wait(.8);await g.talk([['r4_a',R,{ref:4,gap:.8}],['r4_b',R,{ref:4}]]);L.long=true;L.next=Math.min(L.next,2.5);})().catch(()=>{});
    await g.until(()=>m.room==='gallery'&&m.z<-50.5);await g.wait(.9);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 5. a room that carries a whisper from one side to the other
S.push({title:'The whispering dome',make(){
  const A={x:-7.5,z:-8},B={x:6,z:-22.5};
  const L={least:0,stones:0,start:[0,1.4,0],hint:'h_focus',foci:{room:'dome',a:A,b:B},
    rooms:{hall:room(box(-2,2,-2,3),'archive','soft','cloth'),dome:room(box(-12,12,-27,-2),'dome','tile','stone'),side:room(box(12,16,-18,-12),'chapel','wood','wood'),north:room(box(-2,2,-35,-27),'stair','stone')},
    doors:[{a:'hall',b:'dome',x:0,z:-2,dir:'ns',w:1.6},{a:'dome',b:'side',x:12,z:-15,dir:'ew',w:1.5,kind:'door',locked:true},{a:'dome',b:'north',x:0,z:-27,dir:'ns',w:1.7}],
    props:[{...box(-2.2,2.2,-16.7,-12.3),mat:'metal'}],patches:[{...box(-12,-9.4,-27,-2),floor:'soft'},{...box(-9.4,-4.5,-10,-6),floor:'soft'}],
    sounds:[{n:'ep_bell_air',x:0,z:-14.5,y:5,g:.18,ref:8},{n:'ep_clockwork',x:0,z:-14.5,y:0,g:.55,ref:4},{n:'draft',x:0,z:-34,y:1,g:.8,ref:7}],
    masks:[],items:[],
    guards:[{id:'dunn',who:'dunn',x:1.5,z:-25,keys:1,pitch:1.06,off:true,ears:1.25},{id:'examiner',who:'examiner',x:6.4,z:-22.4,mute:true,deaf:true,silent:true},{id:'listener',who:'charlie',x:5.4,z:-23,mute:true,deaf:true,silent:true}],
    checks:[[0,1.4,0],[-7.5,-8,0,m=>hyp(m.x+7.5,m.z+8)<1.8]]};
  L.script=async g=>{
    const m=g.w.me,D=g.G.dunn,E=g.G.examiner,C=g.G.listener;await g.wait(1.6);await g.finn('f5_in',{urgent:true});
    const near=()=>hyp(m.x-A.x,m.z-A.z)<2;
    // The far voices are a mumble until you stand where the room gathers them up.
    const t=g.t;await g.until(()=>near()||g.t-t>40);
    await g.talk([['e5_a',E,{ref:3.2,gap:.6}],['c5_a',C,{ref:3.2,gap:.7}],['e5_b',E,{ref:3.2,gap:.9}],['c5_b',C,{ref:3.2,gap:1}]]);
    const door=g.w.doors[1];g.shut(door,true,'them');for(const [k,q] of [[E,0],[C,0]]){k.x=14;k.z=-15;k.room='side';}
    for(let i=0;i<5;i++)g.fx('boot'+i,{x:8+i,z:-19+i*.8,room:'dome',y:-1.3,g:.9,ref:4,wet:1,delay:i*.5,rate:1.15});
    D.off=false;D.startOff=false;D.home={x:1.6,z:-25,i:0};await g.wait(2.9);g.shut(door,false,'them');E.off=C.off=true;
    await g.talk([['d5_post',D]]);await g.wait(.8);g.finn('f5_focus',{within:30});
    let fooled=0;
    L.onClick=()=>{if(!near()||D.state==='script')return;fooled++;const bx=D.x,bz=D.z;g.note('focus',{fooled});
      D.state='script';D.phase=0;D.timer=0;g.fx('click',{x:B.x,z:B.z,room:'dome',g:1.4,ref:9,wet:1.3,delay:.18});
      (async()=>{await g.wait(.55);g.bark(D,'d5_a');g.event({type:'turn',guard:D});await g.wait(g.length('d5_a')+.3);D.way=g.w.route(D,{x:B.x+1,z:B.z});D.vel=1.5;await g.until(()=>!D.way.length,8);g.bark(D,'d5_b');await g.wait(g.length('d5_b')+.4);
        D.way=g.w.route(D,{x:10.5,z:-17});await g.until(()=>!D.way.length,8);await g.wait(5);if(!g.busy){g.bark(D,'d5_c');await g.wait(2.6);D.state='return';D.way=g.w.route(D,D.home);}})().catch(()=>{});};
    D.brain=()=>{if(D.state!=='script')return false;D.travel(1/30,D.vel||1.4);return true;};
    const keep=D.hear.bind(D);D.hear=n=>{if(D.state==='script'&&D.w.t){if(n.s>1.7&&hyp(n.x-D.x,n.z-D.z)<9&&n.kind!=='click'){D.state='alert';D.timer=0;D.grace=.8;D.want=n;D.say('huh');}return;}if(n.kind==='click'&&near())return;keep(n);};
    await g.until(()=>m.room==='north'&&m.z<-32.5);await g.wait(.8);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 6. someone who does to you what you do to walls
S.push({title:'The Listener',make(){
  const shelves=[];const rows=[[-9,-10,4],[-14,-4,10],[-19,-10,3],[-24,-3,10],[-29,-10,4]];
  for(const [z,a,b] of rows)shelves.push({...box(a,b,z-.4,z+.4),mat:'paper',occ:.75});
  shelves.push({...box(6.8,7.6,-12.2,-7),mat:'paper',occ:.75},{...box(-7.6,-6.8,-22.5,-15.5),mat:'paper',occ:.75});
  const L={least:2,start:[0,1.4,0],hint:'h_solid',breath:true,
    rooms:{lobby:room(box(-2,2,-4,3),'stair','stone'),stacks:room(box(-12,12,-34,-4),'archive','wood','paper'),vault:room(box(-3,3,-41,-34),'pipe','stone','metal')},
    doors:[{a:'lobby',b:'stacks',x:0,z:-4,dir:'ns',w:1.6},{a:'stacks',b:'vault',x:0,z:-34,dir:'ns',w:1.6,kind:'door',mat:'metal'}],
    props:shelves,patches:[{...box(-12,12,-12.8,-10.6),floor:'soft'},{...box(-12,12,-23,-20.4),floor:'soft'}],
    sounds:[{n:'ward_clock',x:0,z:-40.2,y:.3,g:1.1,ref:7},{n:'ep_archive_paper',x:-11,z:-12,y:1,g:.0,ref:2}],masks:[],
    items:[{id:'record',x:0,z:-39.4,auto:true,r:1.5,use(g){g.own('cylinder_set',.8);}},stone('pin',10.8,-21,2)],
    guards:[{id:'charlie',who:'charlie',x:0,z:-27,silent:true,ears:1,speed:.85,route:[{x:0,z:-21.6},{x:-9,z:-26.6},{x:8,z:-31.5},{x:-1,z:-11.7},{x:9.5,z:-16.5},{x:-5,z:-16.6}],wait:[2.5,4.5],bark:(k)=>({huh:'c6_c',no:'c6_e',near:null,stone:null})[k]??undefined,got:'c6_got'}],
    checks:[[0,1.4,0],[-6.5,-11.7,0,m=>m.room==='stacks'&&m.z<-10.4],[0,-21.7,0,m=>m.z<-20.4&&m.room==='stacks'],[0,-35.4,0,m=>m.room==='vault']]};
  const say=[0,0];
  L.tick=(g,dt)=>{
    const C=g.G.charlie,m=g.w.me;if(C.off)return;
    L.next=(L.next??3)-dt;
    if(L.next<0&&C.state!=='caught'&&!g.busy){
      L.next=rnd(5.6,7.2);L.shots=3;L.shot=0;L.seen=0;}
    if(L.shots>0&&(L.shot-=dt)<=0){L.shots--;L.shot=.34;
      g.fx('click3',{follow:C,y:.2,g:1.5,ref:7,wet:.8,maxOcc:.8});
      // His echo off you, if there is nothing in between.
      const d=hyp(C.x-m.x,C.z-m.z),open=C.room===m.room&&!g.w.blocked(C,m)&&d<10.5;if(open)L.seen++;
      if(open)g.fx('click3',{fix:true,x:0,z:-.3,g:.16,cut:1500,wet:0,delay:.05+d*.01});
      if(!L.shots&&L.seen>=2&&!g.busy){
        g.note('seen',{d:+d.toFixed(1)});
        if(d<3.2||C.sure>0){C.state='caught';g.w.emit('caught',{guard:C});}
        else{C.sure=11;C.sus=.7;C.state='search';C.why='step';C.timer=0;C.react=.8;C.redirect({x:m.x,z:m.z});g.bark(C,'c6_c');L.next=4.6;}
      }}
    C.sure=Math.max(0,(C.sure||0)-dt);
    if(g.held&&m.held>4.5&&!L.creep&&hyp(C.x-m.x,C.z-m.z)<4.2&&C.state!=='alert'&&!g.now){L.creep=true;g.bark(C,'c6_d');}
  };
  L.onReset=g=>{g.G.charlie.sure=0;L.next=4;};
  L.script=async g=>{
    const m=g.w.me,C=g.G.charlie;await g.wait(1.4);await g.finn('f6_in',{urgent:true});
    await g.until(()=>m.room==='stacks');g.finn('f6_breath',{within:25});
    (async()=>{await g.wait(9);await g.until(()=>C.state==='patrol'&&!g.now&&hyp(C.x-m.x,C.z-m.z)<16);await g.talk([['c6_a',C]]);await g.wait(16);await g.until(()=>C.state==='patrol'&&!g.now);await g.talk([['c6_b',C]]);})().catch(()=>{});
    await g.until(()=>g.items[0].gone);C.off=true;const d=g.w.doors[1];if(d.open)g.shut(d,false,'you');L.breath=false;
    await g.wait(1);await g.finn('f6_tape',{urgent:true});await g.wait(.6);g.own('tapeon',.8);const h=g.fx('tapehiss',{flat:true,bus:'direct',g:1.2,wet:0,loop:true});await g.wait(1.2);
    const s=g.now=g.speak('e6_tape',{x:m.x,z:m.z-1,room:m.room,g:.95,ref:4});await g.until(()=>g.t>=s.end+.6);g.now=null;h.stop(.05);g.own('last_stop',.7);await g.wait(1.6);
    await g.finn('f6_after',{urgent:true});await g.wait(1.6);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 7. make your own cover
S.push({title:'Make some noise',make(){
  const mk=(id,x,z,loop,room,g=2.4)=>({id,x,z,room,ref:13,loop,g,hearRef:8,level:0});
  const start=(id)=>(g,it)=>{const k=g.masks[id];if(k.level)return;k.level=1;k.until=g.t+24;g.own('ns3_wheel_ratchet',.9);g.w.noise(k.x,k.z,45,'decoy');g.note('machine',{id});L.queue.push(id);};
  const L={least:1,start:[0,3.5,0],hint:'h_machine',queue:[],
    rooms:{cell:room(box(-2,2,1,5),'chapel','stone','metal'),press:room(box(-8,8,-14,1),'works','stone','metal'),engine:room(box(-8,8,-31,-14),'boiler','metal','metal'),loft:room(box(-8,8,-46,-31),'stair','wood','wood'),out:room(box(4,8,-54,-46),'marble','stone')},
    doors:[{a:'cell',b:'press',x:0,z:1,dir:'ns',w:1.5},{a:'press',b:'engine',x:5,z:-14,dir:'ns',w:1.7},{a:'engine',b:'loft',x:-5,z:-31,dir:'ns',w:1.7},{a:'loft',b:'out',x:6,z:-46,dir:'ns',w:1.7}],
    props:[{...box(-2.2,2.4,-9,-6.4),mat:'metal',occ:.5},{...box(-3,3,-25,-20.5),mat:'metal',occ:.5},{...box(-1.5,2,-40,-36.5),mat:'wood',occ:.5}],
    patches:[{...box(-8,-6,-31,-14),floor:'soft'},{...box(-8,-3.6,-34,-29.6),floor:'soft'},{...box(2,8,-37,-33),floor:'glass'}],
    masks:[mk('press',-6.4,-10.5,'ep_factory','press'),mk('engine',6.4,-27,'ns_pump_cavitation','engine'),mk('wheel',-6.6,-42,'grind','loft',1.6)],
    sounds:[{n:'ep_alarm_distant',x:0,z:-60,y:4,g:.35,ref:9},{n:'pipe_steam',x:7.5,z:-17,y:.4,g:.4,ref:2.5},{n:'draft',x:6,z:-53,y:1,g:.9,ref:7}],
    items:[{id:'press',x:-6.4,z:-10.5,touch:'works_tooth0',use:start('press')},{id:'engine',x:6.4,z:-27,touch:'works_tooth1',use:start('engine')},{id:'wheel',x:-6.6,z:-42,touch:'works_tooth2',use:start('wheel')},stone('bolt',7,-4,2),stone('nut',-7.2,-28.6,1)],
    guards:[{id:'dunn',who:'dunn',x:0,z:-17.5,keys:1,pitch:1.06,route:[{x:5,z:-16.5},{x:-4.5,z:-18}],wait:[1,2]},{id:'gate1',who:'brute',x:2.4,z:-12.4,keys:0,pitch:.86,weight:1.15},{id:'gate2',who:'brute',x:-.6,z:-34.6,keys:2,pitch:.94},{id:'gate3',who:'brute',x:4.6,z:-44.4,keys:0,pitch:.8,weight:1.2}],
    checks:[[0,3.5,0],[5,-15.6,0,m=>m.room==='engine'],[-5,-32.4,0,m=>m.room==='loft']]};
  L.tick=(g,dt)=>{
    const D=g.G.dunn;
    for(const id of ['press','engine','wheel']){const k=g.masks[id];if(!k.level)continue;
      if(hyp(D.x-k.x,D.z-k.z)<1.7&&D.state!=='alert'){k.fix=(k.fix||0)+dt;if(k.fix>4.5){k.level=0;k.fix=0;}}
      if(g.t>k.until)k.level=0;
      if(!k.level){k.fix=0;g.fx('works_tooth0',{x:k.x,z:k.z,room:k.room,g:1.3,ref:7});}}
    // Whichever is running, he goes to turn it off.
    const on=['press','engine','wheel'].find(id=>g.masks[id].level);
    if(on&&D.state!=='search'&&D.state!=='alert'&&D.state!=='caught'){const k=g.masks[on];D.go('search',{x:k.x+(k.x<0?.9:-.9),z:k.z},'decoy');D.job=on;}
    // The one who guards that room goes too, which leaves his door.
    if(on)for(const id of ['gate1','gate2','gate3']){const b=g.G[id],k=g.masks[on];if(b.state==='caught'||b.state==='alert')continue;
      if(b.room===k.room){if(b.state!=='search')b.go('search',{x:k.x+(k.x<0?1:-1),z:k.z+(id==='gate2'?-1.4:1.4)},'decoy');else if(!b.way.length)b.timer=Math.min(b.timer,3);}
      else if(b.state==='search'&&b.why==='decoy'){b.state='post';b.way=[];}}
  };
  L.onReset=g=>{for(const id of ['press','engine','wheel'])g.masks[id].level=0;};
  L.script=async g=>{
    const m=g.w.me,D=g.G.dunn;let n=0;
    D.bark=k=>k==='stone'?(g.masks.press.level||g.masks.engine.level||g.masks.wheel.level?['d7_a','d7_b','d7_c'][n++%3]:undefined):undefined;
    await g.wait(1);const s=g.now=g.speak('e7_a',{x:0,z:-12,room:'press',g:1.6,ref:9});await g.until(()=>g.t>=s.end+.3);g.now=null;await g.finn('f7_in',{urgent:true});
    await g.until(()=>m.room==='out'&&m.z<-51);await g.wait(.8);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 8. no cover at all
S.push({title:'Quiet',make(){
  const L={stones:0,start:[0,1.5,0],hint:'h_stop',breath:true,
    rooms:{door:room(box(-2,2,-2,3),'cloth','soft','cloth'),great:room(box(-10,10,-32,-2),'marble','tile','stone'),street:room(box(-6,6,-48,-32),'street','grit')},
    doors:[{a:'door',b:'great',x:0,z:-2,dir:'ns',w:1.6},{a:'great',b:'street',x:0,z:-32,dir:'ns',w:2}],
    props:[{...box(-5.6,-4.2,-9,-7.6),mat:'stone'},{...box(4.2,5.6,-9,-7.6),mat:'stone'},{...box(-5.6,-4.2,-20,-18.6),mat:'stone'},{...box(4.2,5.6,-20,-18.6),mat:'stone'}],
    // One strip of carpet, with a turn in it. Your feet tell you when you have left it.
    patches:[{...box(-1.3,1.3,-13,-2),floor:'soft'},{...box(-1.3,8.2,-15.4,-13),floor:'soft'},{...box(5.8,8.2,-26,-13),floor:'soft'}],
    masks:[],items:[],sounds:[{n:'ep_wind_tower',x:0,z:-44,y:2,g:.6,ref:9}],
    guards:[{id:'examiner',who:'examiner',x:-7.4,z:-13.5,silent:true,mute:true,ears:.8,got:'b_got'},{id:'dunn',who:'dunn',x:-3.2,z:-23,keys:1,pitch:1.06,ears:.8},{id:'gate',who:'brute',x:2.6,z:-29.6,keys:0,pitch:.86,weight:1.15,ears:.9},{id:'charlie',who:'charlie',x:3.5,z:-20.8,deaf:true,mute:true,silent:true,keep:true}],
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
  L.script=async g=>{
    const m=g.w.me,{examiner:E,dunn:D,gate:B,charlie:C}=g.G;g.w.boots=1;await g.wait(1.6);await g.finn('f8_in',{urgent:true});
    await g.until(()=>m.room==='great');const a=g.now=g.speak('e8_a',{at:E,ref:9});await g.until(()=>g.t>=a.end);g.now=null;
    await g.until(()=>m.x>5.4&&m.z<-14.5);await g.until(()=>m.still>.3,3);
    const ask=async()=>{for(let k=0;k<3;k++)g.fx('click3',{follow:C,y:.2,g:1.2,ref:6,wet:1,delay:k*.42});await g.wait(1.5);};
    await ask();g.finn('f8_choice',{urgent:true});const from=g.t,n=g.clicks;let answer=false;
    // Clicking is loud in here. This once, somebody is on your side.
    const deaf=[E,D,B].map(q=>[q,q.hear]);for(const [q,h] of deaf)q.hear=x=>{if(x.kind!=='click')h.call(q,x);};
    let again=g.t+9;await g.until(()=>{if(g.clicks>n&&g.t>from+.5){answer=true;return true;}if(g.t>again&&m.z>-24){again=g.t+10;ask().catch(()=>{});}return m.z<-26.5||m.room==='street';});
    const talk=async(k,q,o)=>{const s=g.now=g.speak(k,{at:q,ref:9,...o});await g.until(()=>g.t>=s.end);g.now=null;await g.wait(.45);};
    if(answer){
      g.note('answer');g.store.ending='both';await g.wait(1);await talk('e8_b',E);await g.wait(.8);await talk('c8_rats',C);await talk('d8_loft',D);
      for(const q of [E,D]){q.state='script';q.brain=()=>{q.travel(1/30,1.7);if(!q.way.length)q.off=true;return true;};q.way=g.w.route(q,{x:0,z:.5});q.silent=false;q.deaf=true;}
      await g.wait(3.4);C.silent=false;C.pitch=1.12;C.weight=.8;C.x=Math.min(C.x,6);
      g.w.masks.push(g.masks.steps={id:'steps',x:C.x,z:C.z,ref:7,level:0});C.brain=()=>{if(L.moving)C.travel(1/30,1.05);return true;};
      await talk('c8_walk',C,{ref:7});g.checks.push([m.x,m.z,m.h]);g.check=g.checks.length-1;
      const path=()=>[{x:5.2,z:-23},{x:3,z:-26.4},{x:.4,z:-28.6},{x:0,z:-31},{x:0,z:-37}];
      L.lead=path();L.hint='h_step';L.onReset=()=>{Object.assign(C,{x:6.6,z:-21,room:'great',way:[],state:'post'});L.step=false;L.beat=2.5;L.lead=path();for(const q of [E,D])q.off=true;};
      await g.until(()=>m.room==='street'&&m.z<-36);C.brain=()=>true;await g.wait(1);await talk('c8_loud',C,{ref:7});await g.wait(1);await g.finn('f8_both',{urgent:true});
    }else{
      g.store.ending='one';await talk('e8_b',E);await talk('c8_none',C);await g.until(()=>m.room==='street'&&m.z<-38);await g.finn('f8_one',{urgent:true});await g.wait(1.6);
      for(let k=0;k<3;k++)g.fx('click3',{x:0,z:-31,room:'great',g:1.8,ref:12,wet:1.4,delay:k*.42});await g.wait(3);
    }
    await g.wait(.6);await g.finn('f8_end',{urgent:true});await g.wait(2.5);g.done();
  };
  return L;}});
}
