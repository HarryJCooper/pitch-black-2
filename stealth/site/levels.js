/* Pitch Black: Follow the Listener. The places. In every one of them you are doing the same thing: getting to him.
   Metres, north is -z. Rooms touch only at their doors. SPOILERS all the way down. */
'use strict';
{
const {hyp,rnd,clamp}=W,S=Hush.levels,PI=Math.PI;
const box=(x0,x1,z0,z1)=>({x:[x0,x1],z:[z0,z1]});
const room=(a,rev,floor,wall='stone',air)=>({...a,rev,floor,wall,...(air?{air}:{})});

// ------------------------------------------------------------ 1. The undercroft: ten minutes, one thing at a time, and one warden, late
S.push({title:'The undercroft',id:0,make(){
  /* Cellars under the Church's bell, where the people who ring it sleep with wax in their ears.
     A voice; walking to it; a wall in the way of it; finding the way round with no help; a click, in a small room and a huge one; a door open a crack; and only then somebody whistling. */
  const L={stones:0,start:[0,.6,PI/2],guide:[.75,.6],end:{x:-66,z:-80,room:'stairs'},
    rooms:{dorm:room(box(-5,5,-17,2.2),'dorm','wood'),lobby:room(box(5,9,-20,-11),'cell','stone'),
      refectory:room(box(3,21,-29,-20),'hall','stone'),servery:room(box(3,21,-38,-29),'hall','stone'),kitchen:room(box(-3,14,-43,-38),'tile','tile','tile'),scullery:room(box(-3,14,-48.5,-43),'tile','tile','tile'),wash:room(box(-3,14,-54,-48.5),'tile','tile','tile'),
      neck:room(box(-1.4,1.4,-64,-54),'cell','stone'),vault:room(box(-17,13,-100,-64),'undercroft','stone'),
      stores:room(box(-33,-17,-100,-85),'archive','wood','wood'),walk:room(box(-63,-33,-108,-76),'marble','stone'),stairs:room(box(-69,-63,-84,-76),'stair','stone')},
    doors:[{a:'dorm',b:'lobby',x:5,z:-14,dir:'ew',w:1.8},{a:'lobby',b:'refectory',x:7,z:-20,dir:'ns',w:1.8},{a:'refectory',b:'servery',x:18.4,z:-29,dir:'ns',w:4.4},{a:'servery',b:'kitchen',x:5.5,z:-38,dir:'ns',w:1.8},{a:'kitchen',b:'scullery',x:-.8,z:-43,dir:'ns',w:3.4},{a:'scullery',b:'wash',x:11.6,z:-48.5,dir:'ns',w:3.4},{a:'wash',b:'neck',x:0,z:-54,dir:'ns',w:1.6},
      {a:'neck',b:'vault',x:0,z:-64,dir:'ns',w:1.6},{a:'vault',b:'stores',x:-17,z:-92,dir:'ew',w:1.6,kind:'door',mat:'wood',open:false,crack:.16},{a:'stores',b:'walk',x:-33,z:-92,dir:'ew',w:1.8},{a:'walk',b:'stairs',x:-63,z:-80,dir:'ew',w:1.8}],
    props:[/* beds, two rows */...[-1.5,-5,-8.5].flatMap(z=>[{...box(-4.8,-2.8,z-.5,z+.5),mat:'soft',low:true},{...box(2.8,4.8,z-.5,z+.5),mat:'soft',low:true}]),
      ...[[-8,-74],[6,-76],[-8,-86],[5,-90]].map(([x,z])=>({...box(x-1.3,x+1.3,z-1.3,z+1.3),mat:'stone',high:12})),
      {...box(-22.6,-21.4,-100,-94.6),mat:'wood'},{...box(-28.4,-27.2,-90,-85),mat:'wood'},
      ...[[-41,-99],[-41,-85],[-50,-99],[-50,-85]].map(([x,z])=>({...box(x-1.2,x+1.2,z-1.2,z+1.2),mat:'stone',high:12})),{...box(-58,-56.8,-98,-84),mat:'stone',high:12}],
    patches:[{...box(8,13,-100,-64),floor:'wet'}],
    // One or two things to hear in each room, and in some of them nothing but him.
    sounds:[{n:'snuffle',x:-3.8,z:-5,y:-1,g:.55,ref:2,rate:.86},{n:'snuffle',x:3.8,z:-8.5,y:-1,g:.5,ref:2,rate:1.07},{n:'drip_real',x:12.6,z:-40.2,y:-.4,g:.7,ref:3},
      {n:'stream_real',x:11,z:-88,y:-1.2,g:.72,ref:5,wet:.9},{n:'gust',x:-48,z:-78,y:2.4,g:.42,ref:5}],
    items:[],
    guards:[{id:'pike',who:'pike',x:-60,z:-104,off:true,keys:1,air:'wha',tone:.94,loud:1.9,tread:.42,mutter:['pk_m1','pk_m2','pk_m3','pk_m4'],speed:1,ears:.9,route:[{x:-60,z:-104},{x:-46,z:-104}],wait:[1.5,3]}],
    checks:[[0,.6,0]],
    look:{dorm:[[-1.6,-6.4]],refectory:[[9,-22.4],[18.6,-24]],kitchen:[[9.6,-40.4]],servery:[[14,-35]],vault:[[7,-83]],stores:[[-24.6,-88]]}};
  L.hint=(g,hide)=>hide?'h_wait':!g.open()?'h_dull':g.cycle(['o_here','o_here2','o_here3']);
  L.script=async g=>{
    const m=g.w.me,G=g.guide,P=g.G.pike,M=g.M,mark=(x,z,h)=>{g.checks.push([x,z,h]);g.check=g.checks.length-1;};
    const settle=async(r,s)=>{await g.until(()=>m.room===r);await g.wait(s);};
    // ---- wax
    g.heard.add('d_lean');L.pinned=true;M.wax?.(true);g.fx('bell2',{x:2,z:-16,y:6,g:1.1,ref:6,wet:1});await g.wait(4);
    await g.say('o_still',{gap:.6});g.own('cloth',.6);await g.wait(.7);g.own('unwax',.7,{x:-.1});M.wax?.(false,0);await g.wait(2.2);g.own('unwax',.7,{x:.1});M.wax?.(false,1);await g.wait(1.6);M.unplug?.();
    await g.say('o_wax',{gap:.8,low:true});await g.wait(3.5);await g.say('o_world',{low:true});await g.wait(1.5);
    g.go(-.6,-7.5,1.6);await g.until(()=>!G.way.length);await g.wait(.6);
    // ---- the line the whole game hangs on
    await g.say('o_i_am');L.pinned=false;await g.wait(1.6);await g.say('o_turn');G.quiet=false;G.next=g.t+7;
    await g.meet();await g.wait(.7);await g.say('o_good',{low:true});await g.wait(1.4);await g.say('o_sleep');await g.wait(1.5);await g.say('o_first',{gap:.2});
    g.go(4,-14,1.4);await g.meet();mark(0,-7,0);g.go(7,-18,1.4);await g.meet(3);
    // ---- a wall in the way of him
    G.plain=true;g.go(7.4,-33.4,2);await settle('refectory',7);await g.until(()=>!G.way.length);
    if(!g.open()){await g.say('b_wall');await g.wait(5);if(!g.open())await g.say('b_edge');}
    await g.until(()=>g.open());await g.wait(.6);await g.say('b_clear');G.plain=false;mark(18.4,-30.5,-PI/2);
    await g.meet();await g.wait(1.5);await g.say('k_find',{low:true});
    // ---- the same again, twice over, and no help
    g.go(-.6,-51.6,2.2);await g.until(()=>m.room==='kitchen');mark(5.5,-39,0);await g.meet();await g.wait(2.5);
    // ---- clicks. First a wall, there and then gone, because that is what anyone can hear. Then your own
    G.quiet=true;mark(1.4,-51.4,-PI/2);await g.go(-1.5,-51.6,1);await g.wait(.6);await g.say('c_this',{gap:.6,low:true});g.tongue(2);await g.wait(3);
    await g.go(2.4,-51.4,1);await g.say('w_wall',{gap:.6,low:true});g.tongue(2);await g.wait(3.2);await g.say('w_you',{low:true});
    const b=g.bumps||0,c=g.clicks,t1=g.t;L.touch=true;await g.until(()=>(g.bumps||0)>b&&g.clicks>c||g.t-t1>40);L.touch=false;await g.wait(1);if((g.bumps||0)>b)await g.say('w_touch',{low:true});await g.wait(3);
    // ---- a doorway beside a hard wall. He keeps out of it, but not for ever
    await g.say('w_gap',{low:true});g.go(0,-61,1.6);const t2=g.t;await g.until(()=>m.room==='neck'||g.t-t2>28);G.clicks=true;G.quiet=false;G.next=g.t;
    await g.until(()=>m.room==='neck');await g.wait(1);await g.say('w_found');
    // ---- then a small place, and a huge one
    await settle('neck',2);await g.until(()=>!G.way.length);await g.meet(6);G.quiet=true;
    await g.wait(1);await g.say('c_small',{gap:.6});g.tongue(2);await g.wait(3);mark(0,-57,0);
    g.go(0,-73,1.6);await g.until(()=>!G.way.length);await g.wait(1);g.tongue(2);await g.wait(3.6);await g.say('c_big');await g.wait(.8);g.tongue(2);G.quiet=false;G.clicks=true;G.next=g.t+5;
    await g.until(()=>m.room==='vault');mark(0,-65,0);await g.meet();G.quiet=true;await g.wait(1.8);L.ask=true;const n=g.clicks;await g.say('c_you');
    (async()=>{await g.wait(13);while(g.clicks===n){await g.say('c_you');await g.wait(16);}})().catch(()=>{});
    await g.until(()=>g.clicks>n);await g.wait(3.6);L.ask=false;await g.say('c_trade');await g.wait(3);
    // ---- across the vault by clicks alone
    G.quiet=false;await g.say('v_water',{gap:.3});g.go(4,-82.5,1.5);await g.meet();g.go(9.6,-95,1.5);await g.meet();await g.wait(3);g.go(-6,-95.6,1.6);await g.meet();await g.wait(2);
    // ---- a door, open a crack
    g.w.ghosts=true;g.go(-19.4,-91.6,1.6);await g.until(()=>!G.way.length);await g.until(()=>hyp(m.x+17,m.z+92)<9);await g.wait(1.5);await g.say('d_crack',{low:true});await g.wait(3);if(!g.w.doors[8].open)await g.say('d_lean');
    await g.until(()=>m.room==='stores');mark(-18.4,-92,-PI/2);await g.meet();await g.wait(3);g.go(-24.4,-97.6,1.3);await g.meet();G.quiet=true;
    // ---- and only now, somebody else
    await g.wait(9);P.off=P.startOff=false;await g.until(()=>P.airT>g.t,8);await g.wait(9);await g.say('e_hear',{low:true});await g.wait(4.5);await g.say('e_pike',{low:true});await g.wait(3.5);
    const go=(route,wait)=>{P.route=route;P.wait=wait;P.i=0;P.way=[];if(['patrol','post','return'].includes(P.state))P.state='patrol';};
    const round=[{x:-37,z:-92},{x:-46,z:-92},{x:-46,z:-80},{x:-54,z:-80},{x:-54,z:-104},{x:-45.6,z:-104},{x:-45.6,z:-94}];
    const come=()=>go([{x:-35,z:-92},{x:-25,z:-91.8},{x:-13,z:-92.4},{x:-12.4,z:-80}],[1.2,2.4]);
    L.onReset=come;P.home={x:-46,z:-104,i:0};come();await g.say('e_still',{low:true});await g.wait(2.5);mark(-24.6,-96,-PI/2);await g.say('e_quiet',{low:true});
    // He walks straight past you, and is told off for it.
    await g.until(()=>P.room==='vault');const t0=g.t;P.keep=true;await g.until(()=>P.pause>0,6);P.pause=60;await g.wait(1);await g.radio(P,['sr_1','pk_1','sr_2','pk_2'],1.8);P.pause=1;await g.wait(5);await g.say('f_close',{low:true});await g.wait(2);await g.say('g_on',{low:true});G.quiet=false;g.go(-37,-97,1.5);
    await g.until(()=>g.t-t0>40);P.loud=1.2;await g.radio(P,['sr_3','pk_3'],2.2);P.home={x:-12.4,z:-86,i:0};L.onReset=()=>go(round,[1.4,3]);go(round,[1.4,3]);
    await g.until(()=>m.room==='walk');mark(-34.4,-92,-PI/2);await g.meet(3.2);g.go(-46,-107,1.6);
    await g.meet(3.2);g.go(-60.4,-103,1.6);await g.meet(3.2);mark(-59.6,-104,0);g.go(-60.6,-80.4,1.6);await g.meet(3.2);g.go(-66.6,-79.6,1.3);
    await g.until(()=>m.room==='stairs');await g.meet(3.4);G.quiet=true;P.mutter=null;P.off=P.startOff=true;await g.wait(1.6);await g.say('f_stair',{low:true});L.pinned=true;
    for(let i=0;i<4;i++)g.own('st_wood'+i,.5,{delay:i*.62,wet:1,cut:1300});await g.wait(3.4);
    const far={x:-52,z:-82,room:'walk',who:'pike',state:'script',facing:0};await g.talk([['sr_4',far,{radio:true,g:1.1,ref:7}]]);await g.wait(.9);await g.talk([['pk_4',far,{g:.9,ref:7}]]);await g.wait(2.2);g.done();
  };
  return L;}});
}
