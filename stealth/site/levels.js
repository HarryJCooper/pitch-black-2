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
  const L={stones:0,start:[0,.6,PI/2],radio:'warm',guide:[.75,.6],end:{x:-66,z:-80,room:'stairs'},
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
    sounds:[/* the drain in the corner by the beds: running water, close enough to know it by, a minute before you have to */{n:'water_run',x:-4.5,z:-15.5,y:-1.4,g:.27,ref:1.8},{n:'sleeper0',x:-3.8,z:-5,y:-1,g:.14,ref:2},{n:'sleeper1',x:3.8,z:-8.5,y:-1,g:.14,ref:2},{n:'drip',x:12.6,z:-40.2,y:-.4,g:.7,ref:3},
      {n:'water_run',x:11,z:-88,y:-1.2,g:.1,ref:5},{n:'gust',x:-48,z:-78,y:2.4,g:.1,ref:5},
      /* the ringers live by the clock: one on the wall wherever they sleep, eat and work, and the great slow one that drives the bell, whose weights hang down through the vault */
      {n:'clock',x:-4.7,z:-12,y:.3,g:.11,ref:2.2},/* none in the refectory: that is where you learn to hear a wall */{n:'clock',x:-2.7,z:-40.4,y:.5,g:.081,ref:3},{n:'clock',x:13.7,z:-46,y:.4,g:.1,ref:2.4},{n:'clock',x:1.5,z:-88,y:4,g:.2,ref:7,rate:.5,cut:3200},
      /* and the river goes by under every floor. Through that much stone only the deep of it comes up */
      /* once in the open, at the scullery drain, before you reach the culvert it comes from */{n:'water_run',x:13.2,z:-44.6,y:-1.4,g:.3,ref:1.8},{n:'river',fix:true,x:0,z:-.1,y:-2,g:.14,ref:1}],
    items:[],
    guards:[{id:'pike',who:'pike',x:-60,z:-104,off:true,keys:1,air:'wa',loud:1.9,tread:.42,mutter:['pk_m1','pk_m2','pk_m4','pk_m3'],speed:1,ears:.9,route:[{x:-60,z:-104},{x:-46,z:-104}],wait:[1.5,3]}],
    checks:[[0,.6,0]],
    look:{dorm:[[-1.6,-6.4]],refectory:[[9,-22.4],[18.6,-24]],kitchen:[[9.6,-40.4]],servery:[[14,-35]],vault:[[7,-83]],stores:[[-24.6,-88]]}};
  L.hint=(g,hide)=>hide?'h_wait':!g.open()?'h_dull':g.cycle(['o_here','o_here2','o_here3']);
  L.script=async g=>{
    const m=g.w.me,G=g.guide,P=g.G.pike,M=g.M,mark=(x,z,h)=>{g.checks.push([x,z,h]);g.check=g.checks.length-1;};
    const settle=async(r,s)=>{await g.until(()=>m.room===r);await g.wait(s);};
    // ---- wax
    g.heard.add('d_lean');L.pinned=true;M.wax?.(true);g.fx('bell2',{x:2,z:-16,y:6,g:1.25,ref:6});await g.wait(4);
    await g.say('o_still',{gap:.6});g.own('cloth',.6);await g.wait(.7);g.own('ear_rub0',.7,{x:-.1});M.wax?.(false,0);await g.wait(2.2);g.own('ear_rub1',.7,{x:.1});M.wax?.(false,1);await g.wait(1.6);M.unplug?.();
    await g.say('o_wax',{gap:.8,low:true});await g.wait(3.5);await g.say('o_world',{low:true});await g.wait(1.5);
    g.go(-.6,-7.5,1.6);await g.until(()=>!G.way.length);await g.wait(.6);
    // ---- the line the whole game hangs on
    await g.say('o_i_am');L.pinned=false;await g.wait(1.6);await g.say('o_turn');G.quiet=false;G.next=g.t+7;
    await g.meet();await g.wait(2);await g.say('rd_1',{low:true});await g.wait(5);await g.say('o_sleep');await g.wait(4.5);await g.say('o_first',{gap:.2});
    mark(0,-7,0);g.go(7,-18);await g.meet();
    // ---- a wall in the way of him. He says what to do while you can still hear him, and then the wall shows you what he meant
    await g.wait(1);await g.say('b_edge');await g.wait(1);
    G.plain=true;g.go(14.4,-32.4,1.6);await g.until(()=>m.room==='refectory'&&G.way.length<=2);
    // said as he goes behind it, so that you hear the change happen, with the start of it still in the clear
    if(G.way.length||!g.open()){G.v=.45;G.next=g.t+9;await g.say('b_wall',{gap:0,g:1.6})/* he calls it over his shoulder */;G.v=1.6;}await g.until(()=>!G.way.length);
    for(;;){await g.until(()=>g.open());await g.wait(.8);if(g.open())break;}/* a glimpse in passing isn't it */G.plain=false;/* from near enough to be sure of the words */await g.until(()=>hyp(G.x-m.x,G.z-m.z)<5,4);await g.say('b_clear',{g:1.4});mark(18.4,-30.5,-PI/2);
    await g.meet();await g.wait(1.5);await g.say('k_find',{low:true});
    // ---- the same again, twice over, and no help
    /* never further than one wall away. With two between you, his voice comes through them and leads you into a corner (tests/find.js) */g.go(1,-46.4,1.7);await g.until(()=>m.room==='kitchen');mark(5.5,-39,0);await g.meet();await g.wait(1.2);g.go(10.4,-50.6,1.7);await g.meet();await g.wait(1.2);g.go(-.6,-51.6,1.5);await g.meet();await g.wait(2);await g.say('o_rope',{low:true});await g.wait(4);G.low=true;await g.wait(1);
    // ---- clicks. First a wall, there and then gone, because that is what anyone can hear. Then your own
    G.quiet=true;mark(1.4,-51.4,-PI/2);await g.go(-1.5,-51.6,1);await g.wait(.6);await g.say('c_this',{gap:.6,low:true});g.tongue(2);await g.wait(3);
    await g.go(2.4,-51.4,1);await g.say('w_wall',{gap:.6,low:true});g.tongue(2);await g.wait(3.2);await g.say('w_you',{low:true});
    const b=g.bumps||0,c=g.clicks;L.touch=true;for(let i=0;i<3&&!await g.until(()=>(g.bumps||0)>b&&g.clicks>c,i?40:34);i++)await g.say('w_you',{low:true});/* it is worth waiting for */L.touch=false;await g.wait(1);if((g.bumps||0)>b)await g.say('w_touch',{low:true});await g.wait(3);
    // ---- a doorway beside a hard wall. He keeps out of it, but not for ever
    await g.say('w_gap',{low:true});g.go(0,-61,1.6);const t2=g.t;await g.until(()=>m.room==='neck'||g.t-t2>28);G.clicks=true;G.quiet=false;G.next=g.t;
    await g.until(()=>m.room==='neck');await g.wait(1);await g.say('w_found');
    // ---- then a small place, and a huge one
    await settle('neck',2);await g.until(()=>!G.way.length);await g.meet(6);G.quiet=true;
    await g.wait(1);await g.say('c_small',{gap:.6});g.tongue(2);await g.wait(3);mark(0,-57,0);
    g.go(0,-73,1.6);await g.until(()=>!G.way.length);await g.wait(1);g.tongue(2);await g.wait(3.6);await g.say('c_big');await g.wait(.8);g.tongue(2);G.quiet=false;G.clicks=true;G.next=g.t+5;
    await g.until(()=>m.room==='vault');mark(0,-65,0);await g.meet();G.quiet=true;await g.wait(1.8);L.ask=true;const n=g.clicks;await g.say('c_you');
    (async()=>{await g.wait(13);while(g.clicks===n){await g.say('c_you');await g.wait(16);}})().catch(()=>{});
    await g.until(()=>g.clicks>n);await g.wait(3.6);L.ask=false;await g.say('c_trade');G.low=false;await g.wait(3);
    // ---- across the vault by clicks alone
    G.quiet=false;await g.say('v_water',{gap:.3});G.next=g.t+2;g.go(4,-82.5);await g.meet();await g.wait(3);g.go(-8,-92);await g.meet();await g.wait(2);
    // ---- a door, open a crack
    g.w.ghosts=true;g.go(-19.4,-91.6,1.6);await g.until(()=>!G.way.length);await g.until(()=>hyp(m.x+17,m.z+92)<9);await g.wait(1.5);await g.say('d_crack',{low:true});await g.wait(3);if(!g.w.doors[8].open)await g.say('d_lean');
    await g.until(()=>m.room==='stores');mark(-18.4,-92,-PI/2);await g.meet();await g.wait(3);g.go(-24.4,-97.6,1.3);await g.meet();await g.wait(1);G.quiet=true;
    // ---- and only now, somebody else
    L.hold=true;await g.wait(7);P.off=P.startOff=false;await g.until(()=>P.airT>g.t,8);await g.wait(9);await g.until(()=>!g.now);G.low=true;await g.wait(1);await g.say('e_hear',{low:true});await g.wait(4.5);await g.say('e_pike',{low:true});await g.wait(3.5);
    const go=(route,wait)=>{P.route=route;P.wait=wait;P.i=0;P.way=[];if(['patrol','post','return'].includes(P.state))P.state='patrol';};
    const round=[{x:-37,z:-92},{x:-46,z:-92},{x:-46,z:-80},{x:-54,z:-80},{x:-54,z:-104},{x:-45.6,z:-104},{x:-45.6,z:-94}];
    const come=()=>go([{x:-35,z:-92},{x:-25,z:-91.8},{x:-13,z:-92.4},{x:-12.4,z:-80}],[1.2,2.4]);
    L.onReset=come;P.home={x:-46,z:-104,i:0};come();await g.say('e_still',{low:true});await g.wait(2.5);mark(-24.6,-96,-PI/2);await g.say('rd_2',{low:true,gap:0});G.mute=true;
    // He walks straight past you, and is told off for it.
    await g.until(()=>P.room==='vault');const t0=g.t;P.keep=true;await g.until(()=>P.pause>0,6);P.pause=60;await g.wait(1);await g.radio(P,['sr_1','pk_1','sr_2','pk_2'],1.8);P.pause=1;await g.wait(5);L.hold=false;await g.say('f_close',{low:true});await g.wait(4.4);
    /* the music stops: be still. Two clicks: come quietly, music or none. Taught here, with the radio still off, because from here on it is off for long stretches while you have to move */
    await g.say('g_on',{low:true});G.low=false;G.quiet=false;G.comes=true;g.go(-46,-107,1.4);G.next=g.t+3;await g.until(()=>m.room==='walk',14);g.dial('uneasy');G.mute=false;G.safe=9;
    await g.until(()=>g.t-t0>40);P.loud=1.2;await g.radio(P,['sr_3','pk_3'],2.2);P.home={x:-12.4,z:-86,i:0};L.onReset=()=>go(round,[1.4,3]);go(round,[1.4,3]);
    const clear=(x,z)=>g.until(()=>G.on||g.w.ahead({x,z})<=.95,30);// moving on is a sign too, so he waits beside you until you could follow
    await g.until(()=>m.room==='walk');mark(-34.4,-92,-PI/2);
    await g.meet();mark(-46,-106,-PI/2);await clear(-60.4,-103);g.go(-60.4,-103,1.4);await g.meet();mark(-59.6,-104,0);await clear(-66.6,-79.6);g.go(-66.6,-79.6,1.4);
    await g.until(()=>m.room==='stairs');P.mutter=null;P.off=P.startOff=true;await g.meet();G.quiet=true;await g.wait(1.6);await g.say('f_stair',{low:true});L.pinned=true;
    for(let i=0;i<4;i++)g.own('st_wood'+i,.5,{delay:i*.62,cut:1300});await g.wait(3.4);
    const far={x:-61.4,z:-81.6,room:'walk',who:'pike',state:'script',facing:0};await g.talk([['sr_4',far,{radio:true,g:1.2,ref:6,guide:true}]]);await g.wait(.9);await g.talk([['pk_4',far,{g:1.1,ref:6,guide:true}]]);await g.wait(2.2);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 2. Under the boards: somebody on the floor above you
S.push({title:'Under the boards',id:1,make(){
  /* The laundry floor, with the dormitory loft over it. Pike is up there counting beds. His feet cover yours, while they last. Then he comes down, and you go up. */
  const L={stones:0,start:[0,1,0],guide:[0,-3.4],end:{x:0,z:-67,room:'loft'},radio:'uneasy',
    over:{up:'beds',stair:'steps',x:0,foot:-29,head:-39,w:1.8,knock:6,spot:p=>({x:-p.x,z:-p.z-66})},
    rooms:{landing:room(box(-3,3,-5,2),'cell','stone'),press:room(box(-8,8,-27,-5),'linen','wood','wood',{above:'wood'}),steps:room(box(-2,2,-39,-27),'stair','wood','wood'),beds:room(box(-8,8,-61,-39),'loft','wood','wood'),loft:room(box(-3,3,-69,-61),'cell','wood')},
    doors:[{a:'landing',b:'press',x:0,z:-5,dir:'ns',w:1.8},{a:'press',b:'steps',x:0,z:-27,dir:'ns',w:1.8},{a:'steps',b:'beds',x:0,z:-39,dir:'ns',w:1.8},{a:'beds',b:'loft',x:0,z:-61,dir:'ns',w:1.8}],
    props:[{...box(-4.6,-3.4,-13,-9),mat:'wood',high:1.6},{...box(2,3.2,-17,-12),mat:'wood',high:1.6},{...box(-5,-1.6,-21.6,-20.4),mat:'soft',high:2.4}],
    patches:[{...box(5,8,-27,-5),floor:'soft'}],
    sounds:[{/* slow, heavy drops: the first place has no rain, and the yard's is lighter */n:'rain_glass',rate:.62,x:7.8,z:-10,y:.4,g:.255,ref:3.4,width:4},{n:'rain_glass',rate:.62,x:7.8,z:-22,y:.4,g:.255,ref:3.4,width:4},{/* and on the slates, over the beds */n:'rain_roof',x:0,z:-50,y:3.6,g:.125,ref:3.4,width:8},{/* the laundry copper, left to simmer for the morning */n:'copper',x:-7,z:-7.5,y:-.6,g:.3,ref:1.8},{/* the gutter runs over, outside the laundry windows */n:'gutter',x:7.8,z:-16,y:.6,g:.13,ref:2.4,width:3},{n:'gutter',rate:.93,x:-7.8,z:-23,y:.6,g:.13,ref:2.4,width:3},{/* wet sheets drip into a tin pail, and upstairs the roof does */n:'pail',x:-2.4,z:-17.6,y:-1.3,g:.5,ref:1.6},{n:'pail',rate:.88,x:3.4,z:-51,y:-1.3,g:.5,ref:1.6},{n:'gust',x:0,z:-66,y:.6,g:.02,ref:4},{n:'sleeper1',x:6,z:-55,y:-1,g:.14,ref:2},{n:'sleeper0',x:-6,z:-47,y:-1,g:.14,ref:2}],
    items:[],guards:[{id:'pike',who:'pike',x:5,z:-43,off:true,keys:1,air:'wa',loud:1.7,tread:1.25,mutter:['pk_u2','pk_u1'],speed:.9,ears:1,route:[{x:-5,z:-43},{x:5,z:-48},{x:-5,z:-53},{x:5,z:-58},{x:-5,z:-58},{x:5,z:-53},{x:-5,z:-48},{x:5,z:-43}],wait:[2.6,4.6]}],
    checks:[[0,1,0]],look:{press:[[5.6,-9]],beds:[[-4,-49]]}};
  L.hint=(g,hide)=>g.w.me.room==='press'&&g.G.pike.room==='beds'?'u_walk':hide?'h_wait':!g.open()?'h_dull':g.cycle(['o_here','o_here2']);
  L.under=g=>g.G.pike.room==='beds'&&!g.G.pike.off?.45:1;// the thing to listen to is over your head
  // While he walks he hears his own boots. When he stops, he hears you.
  L.tick=g=>{const P=g.G.pike;if(!P.off&&P.room==='beds'&&P.state==='patrol')P.ears=P.pause>0?2.3:.3;else P.ears=.85;};
  L.script=async g=>{
    const m=g.w.me,G=g.guide,P=g.G.pike,mark=(x,z,h)=>{g.checks.push([x,z,h]);g.check=g.checks.length-1;};
    G.quiet=false;G.clicks=true;G.next=2;await g.meet();await g.wait(.6);await g.go(0,-8);await g.until(()=>m.room==='press');await g.wait(8);
    P.off=P.startOff=false;await g.wait(7);await g.until(()=>!g.now);await g.say('u_up',{low:true});await g.wait(6);await g.meet(4);await g.say('u_walk',{low:true});await g.wait(1.5);mark(0,-7,0);L.over.creak=.8;// from now on it is true: not before you have been told
    g.go(5.6,-15,1.3);await g.wait(9);await g.say('u_tell',{low:true});await g.meet();mark(5.6,-15,0);await g.wait(5);g.go(-6.6,-24.6,1.25);await g.meet();G.quiet=true;mark(-6,-24,0);await g.wait(3);
    // He finds your bed, and is sent down the only stair there is
    await g.until(()=>P.state==='patrol',20);await g.talk([['pk_u3',P,{g:3.4}]]);await g.wait(1.6);await g.radio(P,['sr_5','pk_5','sr_6'],3.6);
    const go=(route,wait)=>{P.route=route;P.wait=wait;P.i=0;P.way=[];if(['patrol','post','return'].includes(P.state))P.state='patrol';};
    P.mutter=['pk_d1','pk_d2'];P.mutI=-1;P.mutT=g.t+9;P.keep=true;P.home={x:0,z:-37,i:0};const down=()=>go([{x:0,z:-34},{x:0,z:-24},{x:6,z:-17},{x:0,z:-8},{x:0,z:-1}],[.6,1.4]);L.onReset=down;down();
    await g.until(()=>P.room==='steps',30);await g.say('u_down',{low:true});await g.until(()=>P.room==='press'&&P.z>-19,40);await g.wait(1.2);await g.say('u_now',{low:true});G.quiet=false;g.go(0,-45,1.7);mark(-6,-24,0);
    await g.until(()=>m.room==='steps'&&m.z<-31);P.off=P.startOff=true;mark(0,-33,0);await g.until(()=>m.room==='beds');mark(0,-40.4,0);await g.meet();await g.wait(2.5);
    g.go(0,-67);await g.until(()=>m.room==='loft');await g.meet();await g.wait(1.5);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 3. The yard: rain, and a stone
S.push({title:'The yard',id:2,make(){
  /* Between the house and the church, in steady rain. It falls on everything, so everything can be heard, and it hides your feet. A man and an old dog are on the church door. */
  const L={start:[0,1,0],guide:[1,-3.2],radio:'wistful',from:'uneasy',end:{x:8,z:-50,room:'porch'},rain:{hard:.38},ring:4,least:0,
    rooms:{door:room(box(-3,3,-5,2),'cell','stone'),yard:room(box(-16,18,-44,-5),'street','stone'),porch:room(box(5,11,-52,-44),'chapel','stone')},
    doors:[{a:'door',b:'yard',x:0,z:-5,dir:'ns',w:1.8},{a:'yard',b:'porch',x:8,z:-44,dir:'ns',w:2}],
    props:[{...box(-13,-7,-20,-14),mat:'metal',high:2.4,top:'metal'},{...box(2,6,-17,-15),mat:'wood',high:1.4},{...box(-2,2,-31,-28),mat:'stone',high:3},{...box(11,15,-30,-26),mat:'metal',high:1.3,top:'metal'}],
    patches:[{...box(-16,-4,-44,-32),floor:'mud'},{...box(6,18,-14,-5),floor:'grit'}],
    sounds:[{n:'water_run',x:-14.6,z:-13,y:-.8,g:.256,ref:3}],
    items:[{id:'gravel',x:9,z:-11,auto:true,stones:5,r:3,use(g){g.w.stones+=5;g.own('pebble_pouch',.8);}}],
    guards:[{id:'moss',who:'moss',says:1.65,/* over the rain */talks:[8,12],air:'dog',loud:1.1,tread:.8,x:8,z:-41,off:false,mutter:['ms_1','ms_2','ms_4','ms_5','ms_6','ms_3','ms_7'],speed:.8,ears:1,route:[{x:4.6,z:-41.6},{x:11.6,z:-41.6}],wait:[3,5],
      bark:kind=>({huh:'ms_huh',no:'ms_no',stone:'ms_huh'})[kind],got:'ms_got'}],
    checks:[[0,1,0]],look:{yard:[[-9,-12],[4,-13]]}};
  L.onStone=(g,s)=>{L.thrown=(L.thrown||0)+1;if(hyp(s.x-g.G.moss.x,s.z-g.G.moss.z)<26){const D=g.G.moss.dog;g.fx('old_dog4',{follow:D,y:-.8,g:1.5,ref:4,delay:.35});g.fx('chain_handle2',{follow:D,y:-.8,g:.8,ref:3.6,delay:.2});}};
  // The dog has a place of his own: at the man's heel, a little behind, nails on the stone and a chain at his neck
  L.tick=(g,dt)=>{const M=g.G.moss,D=M.dog||(M.dog={x:M.x+1.4,z:M.z+.5,room:M.room,step:0,ring:3});D.room=M.room;const dx=M.x-D.x,dz=M.z-D.z,d=hyp(dx,dz);
    if(d>1.5){const v=Math.min(d-1.5,1.5*dt);D.x+=dx/d*v;D.z+=dz/d*v;if((D.step-=v)<0){D.step=.34;g.fx('st_grit'+Math.floor(rnd(0,10)),{follow:D,y:-1.45,g:.5,ref:3.2,rate:rnd(1.75,2)});}}
    if((D.ring-=dt*(d>1.55?2.2:1))<0){D.ring=rnd(5,10);g.fx('chain_handle'+(1+Math.floor(rnd(0,2))),{follow:D,y:-1,g:.45,ref:3.2});}};
  L.hint=(g,hide)=>L.throwing?(m=>m.z<-30?'y_more':'y_stone')(g.w.me):hide?'h_wait':'o_here';
  L.script=async g=>{
    const m=g.w.me,G=g.guide,M=g.G.moss,mark=(x,z,h)=>{g.checks.push([x,z,h]);g.check=g.checks.length-1;};
    G.quiet=false;G.clicks=true;G.next=3;await g.meet();await g.wait(4);await g.say('y_rain');G.low=true;await g.wait(12);G.low=false;g.go(4.6,-12.6);await g.until(()=>m.room==='yard');await g.wait(6);await g.meet();mark(4,-12,0);await g.wait(3);await g.say('y_what');await g.wait(2);
    g.go(8.6,-23,1.3);await g.meet();await g.wait(4);await g.say('y_moss',{low:true});await g.wait(9);mark(8.4,-22.6,0);
    L.least=4;
    // Nobody moves until the man has gone to look. There is always more gravel
    const send=async line=>{await g.say(line,{low:true});if(g.w.stones<3){g.fx('pebble_pouch',{x:m.x,z:m.z,y:-1.4,g:.8,ref:3});await g.wait(.7);g.w.stones=5;g.own('pebble_pouch',.8);}L.throwing=true;G.quiet=true;
      for(let n=L.thrown||0;;n=L.thrown||0){const n0=n,gone=()=>M.state==='search'&&M.why==='stone';if(await g.until(()=>gone()||(L.thrown||0)>n0,25)&&!gone())await g.until(gone,2.5);if(gone())break;if(g.w.stones<2){g.w.stones+=4;g.own('pebble_pouch',.8);}if((L.thrown||0)===n0||L.thrown%2===0)await g.say(line,{low:true});}
      await g.wait(2);L.throwing=false;};
    await send('y_stone');await g.say('y_nice',{low:true});g.go(-3.4,-34.6,1.7);G.quiet=false;await g.meet();mark(-3.4,-33.8,0);
    // Half way. He goes back to his door, and it all has to be done again, from nearer
    G.quiet=true;await g.until(()=>M.state==='patrol'&&hyp(M.x-8,M.z+41.6)<4.6,45);await g.wait(5);await send('y_more');g.go(8,-49.4,1.7);G.quiet=false;M.wait=[4,6];M.route=[{x:-6,z:-38},{x:-10,z:-26},{x:4.6,z:-41.6}];M.i=0;
    (async()=>{while(m.room!=='porch'){await g.wait(38);if(m.room==='yard'){L.throwing=true;}}})().catch(()=>{});
    await g.until(()=>m.room==='porch');mark(8,-46,0);await g.meet();await g.wait(2);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 4. The bell: move while it rings
S.push({title:'The bell',id:3,make(){
  const pews=[];for(let z=-14;z>-38;z-=6)for(const s of [-1,1])pews.push({...box(s<0?-7.4:2.2,s<0?-2.2:7.4,z-.6,z+.6),mat:'wood',occ:.35,high:1});
  const L={start:[0,1,0],guide:[0,-3.4],end:{x:0,z:-51,room:'vestry'},radio:'church',from:'wistful',
    rooms:{porch:room(box(-4,4,-6,2),'chapel','stone','wood'),nave:room(box(-11,11,-44,-6),'nave','stone'),vestry:room(box(-4,4,-53,-44),'cell','wood','wood')},
    doors:[{a:'porch',b:'nave',x:0,z:-6,dir:'ns',w:2},{a:'nave',b:'vestry',x:0,z:-44,dir:'ns',w:1.8}],props:[...pews,...[-18.2,-30.2].flatMap(z=>[-1,1].map(s=>({...box(s*3.6-.5,s*3.6+.5,z-.5,z+.5),mat:'stone',high:12})))],
    patches:[{...box(-11,-9.2,-38,-8),floor:'soft'}],masks:[{id:'bell',x:0,z:-26,ref:60}],
    sounds:[{n:'fire',x:9.8,z:-10,y:-.4,g:.6,ref:3},{n:'gust',x:-9,z:-34,y:7,g:.045,ref:9},{/* the porch has a low roof of its own, and it is still raining */n:'rain_roof',rate:1.08,x:0,z:-2,y:1.1,g:.05,ref:3.4,width:5},{n:'draught',x:0,z:1.6,y:.3,g:.11,ref:3},{n:'clock',x:3.7,z:-49,y:.3,g:.102,ref:2.4}],
    guards:[{id:'kneel',who:'nun',x:-3.6,z:-17,high:1.25/* on her knees */,mutter:null,prays:true,ears:1.1/* she can't hear much over her own praying */,keys:undefined,looks:[PI,PI*.6],route:[],bark:k=>({huh:'pr_huh',no:'pr_no',stone:'pr_huh'}[k]),got:'pr_got'},
      {id:'walks',who:'nun',x:-6,z:-40.5,off:true,tone:1.1,tread:.7,prays:true,ears:.95,mutter:null,route:[{x:-8,z:-40.5},{x:8,z:-40.5}],wait:[2,3.6],speed:.8,bark:k=>({huh:'pr_huh',no:'pr_no',stone:'pr_huh'}[k]),got:'pr_got'}],
    checks:[[0,1,0]],look:{nave:[[-3.4,-8.6]]}};
  L.hint=(g,hide)=>L.ringing?'n_bell':'o_here';L.under=g=>1-.6*g.masks.bell.level;// the bell has the room to itself
  /* Two or three strikes, a little uneven, each left to ring itself out. Full cover for two seconds after a stroke, gone about five after the last. */
  const peals=[3,2,3,3,2,3];
  L.tick=(g,dt)=>{const b=g.masks.bell;if(!L.ringing)return;L.next-=dt;const s=g.t-(L.struck??-99);b.level=clamp(s<2?1:1-(s-2)/3.2,0,1);
    if(L.next<0){if(!(L.left>0)){L.n=(L.n??-1)+1;L.left=peals[L.n%6];g.fx('ns3_screen_latch',{x:0,z:-26,y:6,room:'nave',g:.9,ref:12});}
      L.left--;const k=L.k=((L.k??-1)+1)%3;L.struck=g.t;g.fx('bell'+k,{x:0,z:-26,y:9,room:'nave',g:1.15*(k===2?1.25:1)*(L.n||L.left<2?1:1.6)*rnd(.88,1.05),ref:9});L.next=L.left>0?rnd(2.1,2.4):rnd(9,11.5);}};
  L.script=async g=>{
    const m=g.w.me,G=g.guide,A=g.G.kneel,B=g.G.walks,mark=(x,z,h)=>{g.checks.push([x,z,h]);g.check=g.checks.length-1;};
    const pray=async()=>{let i=0,j=0;const P1=['pr_1','pr_2','pr_3'],P2=['pr_4','pr_1','pr_5','pr_2','pr_6','pr_3'];/* the walking one prays without a break: it's how you know where she is */for(;;){await g.wait(B.off?rnd(2.6,4.4):rnd(1.2,2.4));const W=!B.off&&B.state==='patrol'&&i%5!==4?B:A;if(!W.off&&['post','patrol'].includes(W.state)&&!g.now&&!g.onAir&&(W===B||!(L.ringing&&g.masks.bell.level>.7))&&!g.queue.length)await g.talk([[(i++,W===B?P2[j++%6]:P1[i%3]),W,{g:W===B?1.1:.7}]]);}};
    G.quiet=true;await g.meet();await g.wait(2.5);await g.say('n_rope');await g.wait(3);L.next=0;L.ringing=true;await g.wait(12);g.go(0,-8.6,1.2);await g.until(()=>m.room==='nave');await g.meet();await g.wait(3);mark(0,-8,0);
    await g.until(()=>g.masks.bell.level<.05&&!g.now,20);await g.say('n_bell',{low:true});pray().catch(()=>{});await g.wait(2);G.clicks=true;G.quiet=false;
    // He only ever moves on the first stroke of a peal
    const peal=()=>g.until(()=>L.left>0&&g.t-L.struck<.4),leg=async(x,z,r=3.2)=>{await peal();await g.wait(.5);g.go(x,z,1.7);await g.until(()=>g.guide.way.length===0&&hyp(g.guide.x-x,g.guide.z-z)<.6,20);await g.meet(r);mark(x+(x>1?-.8:x<-1?.8:0),z+.5,0);await g.wait(1.5);};
    await leg(-9.4,-13.6);await leg(-9.4,-25);B.off=B.startOff=false;await g.wait(4);await g.until(()=>!g.now);await g.say('n_two',{g:1.2});await peal();await g.wait(.5);g.go(0,-49.6,1.7);
    await g.until(()=>m.room==='vestry');mark(0,-46,0);await g.meet();B.off=A.off=true;L.left=0;await g.until(()=>g.t-(L.struck??0)>6);L.ringing=false;g.masks.bell.level=0;await g.wait(3.5);await g.say('n_over',{low:true});await g.wait(3);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 5. The wool room: nothing comes back
S.push({title:'The wool room',id:4,make(){
  const L={start:[0,1.6,0],radio:'wistful',from:'church',guide:[.6,-1.6],end:{x:0,z:-41,room:'back'},stones:0,
    rooms:{lobby:room(box(-2,2,-3,3),'cell','stone'),wool:room(box(-10,10,-35,-3),'dead','mesh','cloth'),back:room(box(-2,2,-43,-35),'cell','stone')},
    doors:[{a:'lobby',b:'wool',x:0,z:-3,dir:'ns',w:1.6},{a:'wool',b:'back',x:0,z:-35,dir:'ns',w:1.6}],props:[],items:[],guards:[],sounds:[],
    checks:[[0,1.6,0]]};
  L.hint=()=>L.lost?'w_keep':'o_here';
  L.tick=(g,dt)=>{if(g.w.me.room==='wool'&&g.w.me.still>1&&(L.pulse=(L.pulse||0)-dt)<0){L.pulse=.92;g.own('heart',.07,{wet:0});}if(g.w.me.room==='wool'&&(L.rub=(L.rub??1)-dt)<0){L.rub=rnd(1.1,1.7);g.own((L.odd=!L.odd)?'cloth':'breath',L.odd?.1:.09,{wet:0,rate:rnd(.85,1)});}}; // with no room to listen to, you hear yourself
  L.script=async g=>{
    const m=g.w.me,G=g.guide;await g.meet();await g.wait(2.5);await g.say('w_room',{low:true});await g.wait(1);G.clicks=true;G.quiet=false;g.go(.5,-9,1.3);await g.until(()=>m.room==='wool');await g.wait(5);
    G.quiet=true;await g.go(-3.6,-16.5,1.3);G.dead=true;/* the battery goes, and takes its time about it. Then nothing at all, for long enough to notice */await g.wait(11);L.lost=true;await g.say('w_lost',{low:true});await g.wait(4);await g.say('w_there',{low:true});L.ask=true;const n=g.clicks;await g.until(()=>g.clicks>n,14);L.ask=false;await g.wait(2.5);await g.say('w_here',{low:true});
    // He wanders, once, as lost people do. Then he keeps still, and it is you who does the finding
    g.go(6.6,-26,1);let k=0;(async()=>{while(L.lost){await g.wait(rnd(4.5,6));if(L.lost&&!g.now)await g.say(['w_there','w_keep','w_keep'][k++%3],{low:true});}})().catch(()=>{});
    await g.meet(1.9);L.lost=false;await g.wait(.6);await g.until(()=>!g.now);await g.say('w_hand',{low:true});await g.wait(3);await g.say('rd_dead',{low:true});await g.wait(3.5);await g.say('w_true',{low:true});await g.wait(3);await g.say('w_need',{low:true});await g.wait(4);await g.say('w_yours',{low:true});await g.wait(1);G.dead=false;G.on=false;G.fine=.3;await g.found();g.dial('hopeful');await g.wait(1.5);
    G.quiet=false;g.go(0,-40.4,1.2);await g.until(()=>m.room==='back');await g.meet();await g.wait(1.5);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 6. The long way out: through to the sea, and the last of it he follows you
S.push({title:'The long way out',id:5,make(){
  const L={hushed:true,start:[0,1,0],guide:[0,-3],radio:'church',from:'hopeful',end:{x:2,z:-126,room:'shore'},stones:3,least:2,
    rooms:{step:room(box(-2.4,2.4,-6,2),'cell','stone'),drain:room(box(-3,3,-48,-6),'tunnel','stone'),well:room(box(-9,9,-68,-48),'cistern','stone'),bore:room(box(-2.4,2.4,-96,-68),'tunnel','stone'),shore:room(box(-24,24,-132,-96),'lake','grit')},
    doors:[{a:'step',b:'drain',x:0,z:-6,dir:'ns',w:1.8},{a:'drain',b:'well',x:0,z:-48,dir:'ns',w:2},{a:'well',b:'bore',x:0,z:-68,dir:'ns',w:2},{a:'bore',b:'shore',x:0,z:-96,dir:'ns',w:3}],
    props:[{...box(-3,-1.4,-20,-17),mat:'stone',high:9},{...box(1.4,3,-33,-30),mat:'stone',high:9},{...box(-5,-2.6,-60,-55),mat:'stone',high:9},{...box(2.6,5,-62,-57),mat:'stone',high:9}],
    patches:[{...box(-9,-6,-68,-48),floor:'wet'}],
    sounds:[{n:'water_run',x:-7.6,z:-58,y:-1,g:1,ref:4.5},{n:'drip',x:2.4,z:-13,y:.6,g:.8,ref:3.4},{n:'drip',x:-2.3,z:-40,y:.6,g:.8,ref:3.4,rate:.86},{n:'drip',x:1.8,z:-80,y:.6,g:.8,ref:3.4,rate:1.12},{n:'draught',x:0,z:-47,y:.4,g:.16,ref:6},{n:'draught',x:0,z:-94,y:.4,g:.16,ref:6}],items:[],
    guards:[{id:'pike',who:'pike',x:0,z:-52,off:true,keys:1,air:'wa',loud:1.3,tread:.5,mutter:['pk_x1','pk_x2'],speed:.95,ears:.95,route:[{x:0,z:-51},{x:0,z:-9}],wait:[2.4,4]}],
    checks:[[0,1,0]]};
  L.under=()=>L.sea?.5:1;
  L.hint=(g,hide)=>L.sea?'x_com':hide?'h_wait':'o_here';
  L.script=async g=>{
    const m=g.w.me,G=g.guide,P=g.G.pike,mark=(x,z,h)=>{g.checks.push([x,z,h]);g.check=g.checks.length-1;};
    const go=(route,wait)=>{P.route=route;P.wait=wait;P.i=0;P.way=[];if(['patrol','post','return'].includes(P.state))P.state='patrol';};
    G.clicks=true;G.quiet=false;await g.meet();await g.wait(2);await g.say('x_tun',{low:true});await g.wait(1);g.go(-2.2,-22,1.4);await g.until(()=>m.room==='drain');await g.wait(9);await g.meet();mark(-2.2,-21.6,0);await g.wait(3);
    // It is you who has to hear him now. The radio plays on until you say
    G.quiet=true;L.yours=true;P.off=P.startOff=false;await g.until(()=>P.airT>g.t,8);const n0=g.clicks;L.ask=true;const told=await g.until(()=>g.clicks>n0||P.z>-33);L.ask=false;await g.wait(told&&P.z<-33?.5:0);L.yours=false;G.mute=true;L.hold=true;
    if(g.clicks===n0){await g.until(()=>!g.now,3);await g.say('x_who',{low:true});}
    await g.until(()=>P.z>-14);mark(-2.2,-21.6,0);P.keep=true;P.home={x:0,z:-9,i:0};const back=()=>go([{x:0,z:-9},{x:0,z:-44},{x:6.6,z:-52},{x:6.6,z:-65},{x:0,z:-50}],[2.6,4.4]);L.onReset=back;go([{x:0,z:-3},{x:0,z:-4}],[24,26]);
    await g.wait(3);L.hold=false;await g.until(()=>!g.now,6);await g.say('x_did',{low:true});await g.wait(1);G.mute=false;G.safe=9;G.quiet=false;g.go(-3.8,-62.4,1.5);await g.until(()=>m.room==='well');back();await g.meet();mark(-3.8,-62.4,0);await g.wait(2);g.go(0,-84,1.5);
    await g.until(()=>m.room==='bore'&&m.z<-74);mark(0,-75,0);P.mutter=null;P.off=P.startOff=false;P.keep=false;go([{x:0,z:-60},{x:0,z:-66}],[4,6]);P.home={x:0,z:-60,i:0};L.onReset=null;await g.meet();await g.until(()=>P.state==='patrol'&&!g.now,20);await g.wait(1);await g.talk([['pk_x3',P,{g:3,ref:7}]]);await g.wait(4);P.off=P.startOff=true;
    // The sea. He can't tell where it is
    const sea=g.fx('sea',{loop:true,x:6,z:-131,room:'shore',y:-1,g:.8,ref:12,width:9,fadeIn:4});L.sea=true;await g.go(0,-92,1.4);await g.until(()=>hyp(G.x-m.x,G.z-m.z)<5);G.away=false;G.quiet=true;await g.wait(2);await g.say('x_sea');await g.wait(1.2);g.dial('hopeful');await g.wait(2.6);await g.say('x_lead');await g.wait(1);
    L.pathto={x:3,z:-124};let n=g.clicks,c=0;L.ask=true;
    // Now it is the other way round: every click of yours brings him on to where you were
    const t=g.t;const there=()=>m.room==='shore'&&m.z<-119&&hyp(G.x-m.x,G.z-m.z)<9;/* he only comes where he is called to */while(!there()){if(!await g.until(()=>g.clicks>n||there(),16)){await g.say('w_there');continue;}n=g.clicks;await g.wait(.5);g.go(m.x+(G.x>m.x?.8:-.8),m.z+1.6,1.7,{told:true});G.away=false;if(c++%4===0){/* he answers once he is near enough to be made out */await g.wait(.8);await g.until(()=>hyp(G.x-m.x,G.z-m.z)<6,3);await g.say(c%8===1?'x_com':'x_com2');}}
    L.ask=false;await g.go(m.x+1,m.z+.6,1.6);await g.wait(2.5);await g.say('x_end',{g:1.4});/* anyone speaks up beside the sea */for(let k=1;k<16;k++){await g.wait(.4);sea.level=1-.5*k/15;}/* the wind drops, and the sea with it */await g.say('x_last',{g:1.4});await g.wait(3);g.own('hand_pat',.95,{x:.12,z:.05,y:-.2});await g.wait(1);/* and he gives you the radio */g.fx('cloth',{fix:true,x:.3,z:-.2,y:-.5,g:.8});G.mute=true;await g.wait(.4);const mine=g.mine('hopeful');await g.wait(7);
    // ---- and round again
    g.M.fader.gain.setTargetAtTime(0,g.M.ctx.currentTime,.9);await g.wait(4);sea.stop(.1);mine.stop(.1);g.done();
  };
  return L;}});

// ------------------------------------------------------------ 7. Another bed
S.push({title:'Another bed',id:6,make(){
  const L={start:[0,-12.4,PI],guide:[4,-15],alone:true,noRadio:true,end:{x:0,z:-5},
    rooms:{dorm:room(box(-5,5,-17,2.2),'dorm','wood')},doors:[],props:[],items:[],guards:[],
    sounds:[{n:'water_run',x:-4.5,z:-15.5,y:-1.4,g:.265,ref:1.8},{n:'sleeper0',x:-3.8,z:-5,y:-1,g:.14,ref:2},{n:'sleeper1',x:3.8,z:-8.5,y:-1,g:.14,ref:2}],checks:[[0,-12.4,PI]]};
  L.hint=()=>'z_1';
  L.script=async g=>{const G=g.guide,at={x:.4,z:-4.4,ref:3};G.quiet=true;L.pinned=true;g.M.fader.gain.setTargetAtTime(1,g.M.ctx.currentTime,.5);
    // The room first: the same sleepers, the same drain, the same bell through the ceiling. Then your own thumb on the radio
    g.fx('bell2',{x:2,z:-16,y:6,g:1.03,ref:6});await g.wait(8);g.own('radio_wind',.8,{x:.2});await g.wait(1.5);const mine=g.mine('warm',.42);await g.wait(6);
    // Somebody sits up, and you do for them what was done for you
    g.fx('cloth',{...at,y:-.6,g:1.1});await g.wait(1.4);mine.level=.2;g.fx('ear_rub0',{...at,y:-.4,g:1.5});await g.wait(2.2);g.fx('ear_rub1',{...at,y:-.4,g:1.5});await g.wait(1.8);g.fx('catch_breath',{...at,y:-.4,g:1.3});await g.wait(2.2);
    await g.say('z_1',{gap:.8});mine.level=.6;const n=g.clicks;L.ask=true;for(let i=0;!await g.until(()=>g.clicks>n,14);i++){mine.level=.2;await g.wait(.5);await g.say(i%2?'z_1':'c_you',{gap:.8});mine.level=.6;}await g.wait(2.2);
    // Bare feet on the boards, a few at a time, coming to where you are
    let z=-4.8;const walk=async k=>{for(;k--;){z-=.95;g.fx('st_wood'+Math.floor(rnd(0,10)),{x:.3+(k%2?.12:-.12),z,y:-1.5,g:1.2,ref:3,cut:1300});await g.wait(rnd(.78,.95));}};
    await walk(3);await g.until(()=>g.clicks>n+1,7);await g.wait(.6);await walk(4);L.ask=false;await g.wait(.7);g.own('hand_pat',.95,{x:.12,z:.05,y:-.2});await g.wait(1);mine.level=1;await g.wait(3);
    g.fx('bell2',{x:2,z:-16,y:6,g:1.03,ref:6});await g.wait(9);g.done();};
  return L;}});
}
