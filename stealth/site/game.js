/* Pitch Black: Hush. What the player does, what the wardens do about it, and how speech waits its turn.
   Runs on the clock it is given, live or faster than live, so a test can play and record it. */
'use strict';
const Hush={levels:[]};
{
const {World,Guard,RING,clamp,hyp,rnd,pick}=W;
// Lines of Finn's that land on top of something loud.
const RADIO=14;// how loud his radio is to a warden: like somebody talking
const LIFT={c_big:1.6,f_stair:1.2,v_water:1.2,b_edge:1.6,b_clear:2,b_wall:3.2,o_turn:1.4,x_last:1.6};// lines nobody can do without, 4 dB up
class Stop extends Error{}
/* What tells one warden from another, and from you. Nobody in this city can see, so people on their rounds make a noise of their own, to know where the walls are and not walk into each other.
   When it stops, they are listening. [how many phrases, shortest gap, longest gap, loudness] */
const WH={dog:'old_dog',wa:'whistle_g'};
const AIR={dog:[2,7,13,1],wa:[10,2,6,1.6],wha:[6,.3,1.3,.62],whb:[5,.6,2,.62],huma:[4,.5,1.8,.75],chatter:[4,2.5,7,.6],snuffle:[0,0,0,.9],trolley:[0,0,0,.75],pail:[0]};
const OUTSIDE=new Set(['heart','ring','woosh']);
const STEP={stone:['st_stone',10],grit:['st_grit',10],wet:['st_wet',10],metal:['st_metal',10],wood:['st_wood',10],tile:['st_stone',10],glass:['st_grit',10],soft:['st_soft',10],deep:['slap',8],mesh:['st_metal',10],mud:['st_soft',10],wrapped:['st_wrapped',10]};
const HARD={stone:.8,grit:.5,wet:.6,metal:1,wood:.6,tile:1,glass:.9,soft:.12,mud:.2,cloth:.05,deep:.1,mesh:.1,paper:.12,iron:1};
class Game{
  constructor({mixer,lines={},caption=()=>{},store={}}){
    Object.assign(this,{M:mixer,lines,caption,store});
    this.t=0;this.waits=new Set();this.run=0;this.keys={};this.taps=[];this.turning=0;this.heard=new Set(store.heard||[]);
    this.queue=[];this.now=null;this.falls=0;this.log=[];
  }
  // ---- time
  wait(s){const r=this.run;return new Promise((ok,no)=>this.waits.add({t:this.t+s,ok,no,r}));}
  until(fn,max=1e9){const r=this.run;return new Promise((ok,no)=>this.waits.add({fn,t:this.t+max,ok,no,r}));}
  cancel(){this.run++;for(const w of [...this.waits]){this.waits.delete(w);w.no(new Stop());}this.queue=[];this.now?.src?.stop?.(.1);this.now=null;}
  note(e,o){this.log.push({t:+this.t.toFixed(2),e,...o});}
  // ---- speech. One voice at a time. Finn never talks over anybody.
  length(k){const b=this.M.clips['v:'+k];return b?b.duration:.5+(this.lines[k]?.[1].length||20)*.062;}
  speak(k,o={}){
    const [who,text]=this.lines[k]||['?',k],R=this.guide,up=R?.on&&(R.lv||0)>.05&&this.t>=(R.down||0),delay=up?.38:0,dur=this.length(k)+delay,b=this.M.clips['v:'+k];let src=null;if(R)R.down=this.t+dur+1.7; // his radio goes right down first, whoever is about to talk
    const F=who==='li'&&!o.at&&this.guide;if(F)o={at:F,guide:!F.plain,ref:2,wet:this.L?.say?this.L.say+(.6-this.L.say)*Math.max(0,Math.min(1,(Math.hypot(F.x-this.w.me.x,F.z-this.w.me.z)-5)/7)):.6/* how much of the room his voice gets: less close by where the ring blurs his words, and all of it from 12 m, so far off still sounds far off */,maxOcc:.9,...o,g:(o.g||1)*this.loud(F)*(o.low?.95:1.3)*(this.L?.speakUp||1),clear:true};
    if(b)src=this.M.play('v:'+k,{follow:o.at,guide:o.guide,x:o.x,z:o.z,room:o.room,y:.1,g:2.35*(o.g||1)*(LIFT[k]||1),ref:o.ref||5,wet:o.wet??.55,voice:true,...(o.clear?{clear:true}:{}),...(delay?{delay}:{}),maxOcc:o.maxOcc??.8,...(o.travel!==undefined?{travel:o.travel}:{})});
    this.caption(who,text,dur);this.note('say',{k,dur:+dur.toFixed(2)});
    return {k,who,src,at:o.at,end:this.t+dur,dur};
  }
  /* The Listener, when there is time. He waits for a gap, then for a beat of quiet, and gives up if the moment has gone. */
  tell(k,{once=true,urgent=false,within=20,gap=.7}={}){
    if(once&&this.heard.has(k))return Promise.resolve(false);if(once)this.heard.add(k);
    const r=this.run;return new Promise(ok=>{const q={k,urgent,by:this.t+within,gap,ok,r};urgent?this.queue.unshift(q):this.queue.push(q);});
  }
  /* Advice that only comes if you have not worked it out: after s seconds, and only while cond still holds. */
  nudge(k,s,cond=()=>true){this.wait(s).then(()=>{if(cond())this.tell(k,{within:15});},()=>{});}
  async talk(list){ // people in the world, one after another. Stops dead if anyone is alarmed
    for(const [k,at,o={}] of list){
      await this.until(()=>!this.now,8);
      if(at?.state&&['alert','search','caught'].includes(at.state)&&!o.always)return false;
      const s=this.now=this.speak(k,{at,...o});
      await this.until(()=>this.now!==s||this.t>=s.end||(at?.state&&['alert','search','caught'].includes(at.state)&&!o.always));
      if(this.now===s){if(this.t<s.end-.05){s.src?.stop(.06);this.now=null;return false;}this.now=null;}
      this.quietAt=this.t;await this.wait(o.gap??.35);
    }
    return true;
  }
  bark(g,k){ // a warden reacts. This cuts whatever else was being said
    if(this.now&&this.now.who==='li'){this.now.src?.stop(.08);}
    else if(this.now)this.now.src?.stop(.06);
    this.now=this.speak(k,{at:g,ref:6,g:g.says||1});
  }
  hinge(){return this.t<(this.din||0)||this.w.doors.some(d=>this.t-(d.eased??-9)<2.2);}
  voices(){
    if(this.later?.length){this.later=this.later.filter(q=>q.run===this.run&&this.t<q.by&&!q.g.off&&!['alert','caught'].includes(q.g.state));if(this.later.length&&!(this.now&&this.t<this.now.end+.25)&&!this.hinge()&&!this.busy){const q=this.later.shift();this.bark(q.g,q.k);return;}}
    if(this.now&&this.t>=this.now.end){this.now=null;this.quietAt=this.t;}
    const q=this.queue[0];if(!q)return;
    if(q.r!==this.run){this.queue.shift();return;}
    if(!q.urgent&&this.t>q.by){this.queue.shift();this.heard.delete(q.k);q.ok(false);return;}
    if(this.now||this.t-(this.quietAt??-9)<(q.urgent?.6:Math.max(q.gap,q.k[0]==='h'?2:7)))return;
    if(!q.urgent&&(this.keys.Z||this.w.guards.some(g=>!g.off&&(g.state==='alert'||g.state==='search'))))return;
    this.queue.shift();this.now=this.speak(q.k);const s=this.now;this.until(()=>this.now!==s||this.t>=s.end).then(()=>q.ok(true),()=>{});
  }
  // ---- sounds in the world
  fx(n,o){return this.M.play(n,o);}
  /* A sound your own body makes. It happens in the room like any other, where you are standing.
     Only three things are not part of the world: Finn in your ear, your heartbeat, and being caught. */
  own(n,g=.6,o={}){
    if(OUTSIDE.has(n))return this.M.play(n,{flat:true,bus:'self',g,wet:0,...o});
    return this.M.play(n,{fix:true,x:0,z:-.14,y:-.45,bus:'self',g:g*1.15,ref:4,...o,wet:o.wet??.6});
  }
  any(p,n){let i;do i=Math.floor(W.rand()*n);while(n>1&&i===this['_'+p]);this['_'+p]=i;return p+i;}
  footstep(hurry){
    if(this.w.me.under){this.foot=!this.foot;this.fx('cloth',{fix:true,x:this.foot?.3:-.3,z:-.2,y:-.6,g:.5,under:1,rate:.5});return;}
    const w=this.w,m=w.me,f=w.floorAt(m.x,m.z,m.room);let [base,n]=STEP[f]||STEP.stone;if(w.boots<1&&f!=='wet'&&f!=='glass'&&f!=='deep')[base,n]=STEP.wrapped;
    this.foot=!this.foot;const loud=w.stepLoud(m.x,m.z,hurry),lv=clamp(Math.sqrt(loud/7),.42,1.5);
    // Beneath you, both feet close to the middle.
    const bare=f==='wet'||f==='deep'||f==='glass'?0:HARD[f]>=.5?1:.4; // soft soles: the thud and the scuff, never a heel
    this.fx(this.any(base,n),{fix:true,x:this.foot?.055:-.055,z:-.06,y:-1.45,g:(1.15-.2*bare)*lv,ref:4,wet:.8,rate:rnd(.93,1.0),...(bare?{cut:bare===1?1000:1600}:{})});
    if(f==='glass')this.fx(pick(['crunch','glass']),{fix:true,x:0,z:-.1,y:-1.4,g:.8,ref:4,wet:.8,rate:rnd(.9,1.3)});
    w.noise(m.x,m.z,loud,hurry?'run':'step');
  }
  click(){
    if(this.t<(this.clickAt||0))return;this.clickAt=this.t+.42;const w=this.w,m=w.me;
    const n=this.store.clicks=(this.store.clicks||0)+1;this.heardBack=this.M.click({skill:Math.min(.9,n/90),g:1,wet:1})?.answers||[]; // every wall in plain view answers from where it is
    this.clicks=(this.clicks||0)+1;this.lastClick=this.t;w.noise(m.x,m.z,5,'click');this.L.onClick?.(this);if(this.guide){const G=this.guide;if(!G.answer||this.t>G.answer+1)G.answer=this.t+1.3;/* click again and he still answers */if(this.t-(G.since??0)>18)this.asked=this.t;}
  }
  /* The Listener. He is a man in the room like anyone else: his voice and his clicks go through the same air as everything, so a wall dulls him and a hall carries him.
     He speaks up with distance, the way people do, and a little more when there is a wall between you, but never enough to hide it. */
  loud(G,least=.45){const w=this.w,m=w.me,d=hyp(G.x-m.x,G.z-m.z),c=w.floors(G,m)?w.boards(G,m):w.carries(G,m);return clamp(Math.max(least,.095*d,G.plain?0:Math.min(.15*d,.035/Math.max(1e-4,c))),least,30);}
  async say(k,o={}){const {gap=.35,...q}=o;await this.until(()=>!this.now&&!this.onAir&&!this.busy,25);const s=this.now=this.speak(k,q);await this.until(()=>this.now!==s||this.t>=s.end);if(this.now===s)this.now=null;this.quietAt=this.t;if(this.guide){this.guide.next=Math.max(this.guide.next,this.t+3);if(s.who==='li')this.guide.told=this.t;}await this.wait(gap);}
  // His click, always the same one. The walls round him answer it too.
  tongue(n=1,at=this.guide,g=1){const G=this.guide,on=at===G&&G?.on&&(G.lv||0)>.05;if(on){G.thumb=this.t+n*1.15+.35;g*=1.35;} // his thumb is on the dial while he listens for the answer
    for(let i=0;i<n;i++)this.wait(i*1.15+(on?.28:0)).then(()=>this.M.click({follow:at,x:at.x,z:at.z,facing:Math.atan2(this.w.me.x-at.x,-(this.w.me.z-at.z)),guide:!at.plain,ref:2,g:1.25*g*this.loud(at,.75)*clamp(hyp(at.x-this.w.me.x,at.z-this.w.me.z)/2.4,.48,1)/* right beside you, a click needs no help */,wet:1}),()=>{});this.note('tongue',{n});}
  /* Goes on ahead. He never just leaves: he has always either said where he is off to, or says so now, and if it isn't safe to talk he gives two clicks. Then you hear him go:
     his feet, and his radio going with him. */
  go(x,z,v=1.35,o={}){
    const G=this.guide,m=this.w.me;G.way=this.w.route(G,{x,z});if(!G.way.length)G.way=[{x,z}];G.v=v;
    let len=0,a=G;for(const p of G.way){len+=hyp(p.x-a.x,p.z-a.z);a=p;}if(len>3)G.away=true;
    if(len>3&&!o.told&&!this.L.alone&&hyp(G.x-m.x,G.z-m.z)<6&&this.t-(G.told??-9)>6){G.told=this.t;G.left=this.t;if(G.on&&!this.now){this.say(this.cycle(['mv_1','mv_2']),{low:true}).catch(()=>{});G.hold=this.t+1.5;}else{this.tongue(2);G.hold=this.t+1.7;}}
    return this.until(()=>!G.way.length);}
  async meet(r=2.3){const G=this.guide;await this.until(()=>{const m=this.w.me;return !G.way.length&&hyp(G.x-m.x,G.z-m.z)<Math.min(r,2.4)&&this.open()&&!this.busy;});if(G.away)await this.found();}
  /* You have reached him. Always the same: his hand on your shoulder, twice, and then he winds his radio, and it comes up bright beside you. A word with it, if it is safe to talk. */
  async found(){
    const G=this.guide;G.away=false;this.note('found',{who:'li'});this.own('hand_pat',.95,{x:.12,z:.05,y:-.2,wet:.3});await this.wait(.95);if(G.dead)return;this.fx('radio_wind',{follow:G,y:-.3,g:G.on?1.5:.8,ref:2.4,wet:.4});
    G.bright=this.t+3.2;if(!G.tuned){G.tuned=true;if(this.L.from)this.wait(.9).then(()=>this.dial(this.L.radio),()=>{});}await this.wait(1.35);G.finds=(G.finds||0)+1;this.finds=(this.finds||0)+1;/* the hand and the radio are always the same. The words are for the first few times, and the first time in each place */if(G.on&&!G.dumb&&(this.finds<4||G.finds%3===1)){await this.say(this.cycle(['fd_1','fd_1b','fd_1c','fd_1d']),{low:true,gap:.5});G.told=this.t;}}
  /* His radio. A small one, on his belt, and it is on whenever nobody who minds could hear it: so while it plays, come. He hears a warden before you do, and turns it off. When the music stops, you stop.
     What a warden could hear is worked out like everything else, so a bell hides it too. */
  /* Too near for music: could a warden hear the set from where it is, or from where you are? Either will do, since it is you it warns. */
  risky(){const w=this.w,m=w.me,G=this.guide;let n=0;for(const q of w.guards)if(!q.off&&!q.deaf&&!q.hushed)n=Math.max(n,w.reach(G,q,RADIO,'click'),w.reach(m,q,RADIO,'click'));return n;}
  /* What the radio sounds like is how it is going. Well: a clear station. Nowhere nearer him for a while: it drifts. A warden after you: hardly there. It only colours the tune, and it takes its time. */
  mood(dt){
    const G=this.guide,m=this.w.me,d=hyp(G.x-m.x,G.z-m.z);
    if(G.way.length||d<3.2||d<(G.best??99)-.8){G.best=d;G.since=this.t;}
    const bad=this.w.guards.some(q=>!q.off&&(q.state==='alert'||q.state==='search'&&q.why!=='stone'&&q.why!=='decoy')),lost=this.t-(G.since??0)>22;
    const s=bad||this.busy?0:lost?.3:this.t<(G.bright||0)+25||this.t-(G.since??0)<6?1:.72;if(s!==G.state){G.state=s;this.note('mood',{s});}
    G.fine+=clamp(s-G.fine,-dt*(bad?.5:.09),dt*.22);const r=G.src?.set;if(r){r.fine=G.fine;r.tick(dt);}
  }
  // The same radio, once it is yours.
  mine(n,g=.5){const s=(this.M.radio||(o=>this.M.play('radio',o))).call(this.M,{fix:true,x:.25,z:-.05,y:-.6,g,ref:3,wet:.5});s.set?.to(n);s.set?.tick(1);return s;}
  // He turns the dial: another place, another tune.
  dial(n){this.L.radio=n;this.note('dial',{n});this.guide?.src?.set?.to(n);}
  tune(dt){
    const G=this.guide,w=this.w,L=this.L;if(!G||L.noRadio)return;
    if(!G.src){G.on=!L.radioOff;G.lv=G.on?1:0;G.src=(this.M.radio||((o)=>this.M.play('radio',o))).call(this.M,{follow:G,y:-.45,g:1,ref:2.2,wet:.7,loop:true,guide:true,level:0,bus:'amb'});G.src.set?.to(L.from||L.radio||'warm');G.fine=.8;}
    this.mood(dt);
    if((G.ear=(G.ear||0)-dt)<0){G.ear=.2;G.c=w.floors(G,w.me)?w.boards(G,w.me):w.carries(G,w.me);const n=this.risky();G.near=n>=.6;
      const want=G.dead||G.mute?false:L.yours||n<(G.on?1:.6);/* yours: he is leaving it to you to hear them */if(!want)G.safe=0;else G.safe=(G.safe||0)+.2;
      if(G.on&&!want&&!G.dead||!G.on&&want&&G.safe>(w.masks.some(k=>k.level>.3)?.15:3.2)){G.on=!G.on;this.fx('radio_sw',{follow:G,y:-.4,g:1*Math.min(2,this.loud(G)),ref:2.4,wet:.5});this.note('radio',{on:G.on});}}
    const near=this.t<(G.bright||0)?1.7:G.way.length&&this.t<(G.left||0)+7?1.45:1,dd=hyp(G.x-w.me.x,G.z-w.me.z),far=clamp(Math.max(.075*dd,G.plain||dd<4?0:.03/Math.max(1e-4,G.c||1)),.34,3),talk=this.now||this.onAir||this.t<(G.down||0)?.17:this.t<(G.thumb||0)?.42:1,/* he turns it right down to talk, or to listen */to=G.on&&!G.dead?(G.low?.22:1)*near*far*talk*(L.under?.(this)??1):0;
    G.lv+=clamp(to-G.lv,-dt*(G.dead?.16:G.on?Math.max(1,G.lv)*4.5:9),dt*(this.t<(G.bright||0)?2.2:.7));if(G.src.e)G.src.e.guide=!G.plain;if(G.src.twin?.e)G.src.twin.e.guide=!G.plain;G.src.level=G.lv<.004?0:G.lv;
  }
  open(){const m=this.w.me,G=this.guide;return this.w.line(G,m,.08);} // nothing solid between you
  lead(dt){
    const G=this.guide,w=this.w,m=w.me;if(!G||this.busy)return;G.room=w.roomAt(G.x,G.z,G.room);
    if(G.way.length&&this.t>=(G.hold||0)){let d=G.v*dt;while(d>0&&G.way.length){const p=G.way[0],r=hyp(p.x-G.x,p.z-G.z);if(r<=d){G.x=p.x;G.z=p.z;d-=r;G.way.shift();}else{G.facing=Math.atan2(p.x-G.x,-(p.z-G.z));G.x+=(p.x-G.x)/r*d;G.z+=(p.z-G.z)/r*d;d=0;}}
      if((G.rub=(G.rub??0)-dt)<0){G.rub=.72/G.v*rnd(.96,1.04);this.fx(this.any('st_soft',10),{x:G.x,z:G.z,room:G.room,y:-1.4,g:1.1*Math.min(3,this.loud(G)),ref:2.4,wet:.8,rate:rnd(.9,.96)});if((G.rubs=(G.rubs||0)+1)%2)this.fx('cloth',{follow:G,y:-.5,g:.45*this.loud(G),ref:2,wet:.6,rate:rnd(.8,1)});}}
    else{const a=Math.atan2(m.x-G.x,-(m.z-G.z))-(G.facing||0);G.facing=(G.facing||0)+clamp(Math.atan2(Math.sin(a),Math.cos(a)),-dt*4,dt*4);}
    if(G.quiet||this.now||this.onAir||this.t<(G.hold||0))return;
    if(G.answer&&this.t>G.answer){G.answer=0;if(G.clicks){this.tongue(1,G,1.4);G.next=this.t+2.3;}return;}
    if(this.t<G.next)return;const d=hyp(G.x-m.x,G.z-m.z);
    if(G.clicks){this.tongue(1,G,1.4);G.next=this.t+(G.on?(d<2.7?14:9):d<2.7?6:G.way.length?1.7:2.4);if(!G.calls||(G.n=(G.n||0)+1)%6)return;}
    if(G.way.length||d<3||this.queue.length)return;if(G.near&&!G.on&&!G.dead){/* not a word with somebody near */if(!G.clicks)G.next=this.t+4;return;}const k=this.cycle(G.calls||['o_here','o_here2','o_here3']);this.now=this.speak(k);if(!G.clicks)G.next=this.now.end+(G.on?rnd(13,17):rnd(5.5,8));
  }
  throwStone(side){
    const w=this.w,m=w.me;if(this.t<(this.throwAt||0)||this.stone)return;
    if(!w.stones){this.own('cloth',.35);if(!this.noStone){this.noStone=true;}return;}
    w.stones--;this.throwAt=this.t+.6;this.note('throw',{side});
    const a=m.h+(side==='L'?-Math.PI/2:side==='R'?Math.PI/2:0);let x=m.x,z=m.z,d=0,wall=null;
    for(;d<11;d+=.2){const nx=x+Math.sin(a)*.2,nz=z-Math.cos(a)*.2;if(!w.free(nx,nz,.12)){const p=w.propAt(nx,nz,.12);wall=p?p.mat||'wood':w.rooms[w.roomAt(x,z,m.room)].wall||'stone';break;}x=nx;z=nz;}
    this.own('pebble_pouch',.4);this.fx('bolt_toss',{fix:true,x:Math.sin(a-m.h)*.6,z:-Math.cos(a-m.h)*.6,g:.35,wet:.2,delay:.12});
    this.stone={x,z,from:{x:m.x,z:m.z,t:this.t+.12},src:this.fx('whirr',{x:m.x,z:m.z,y:.1,g:1.2,ref:2.4,wet:.3,loop:true,travel:1}),at:this.t+.3+d*.045,floor:wall&&(HARD[wall]??.5)<.2?'soft':w.floorAt(x,z),room:w.roomAt(x,z)};
  }
  land(){
    const s=this.stone;this.stone=null;s.src.stop(.02);const w=this.w,f=s.floor,at={x:s.x,z:s.z,room:s.room,y:-1};
    if(f==='soft'||f==='mud')this.fx('coat_down',{...at,g:.5,ref:3,wet:.5,rate:1.3});
    else if(f==='wet'||f==='deep')this.fx(this.any('slap',8),{...at,g:1.6,ref:7,wet:1});
    else this.fx(f==='metal'?this.any('bolt_strike',2):'lw_throw',{...at,g:f==='metal'?1.7:2.2,ref:9,wet:1,rate:f==='tile'?1.25:f==='wood'?.85:1});
    if(f==='glass')this.fx('glass',{...at,g:2,ref:9,wet:1});
    if(f!=='wet'&&f!=='deep')for(let i=1;i<4;i++)this.fx(f==='metal'?'bolt_strike1':'lw_throw',{...at,x:s.x+rnd(-.5,.5),z:s.z+rnd(-.5,.5),delay:.16*i+rnd(0,.05),g:(f==='soft'||f==='mud'?.05:.9)/(i*1.6),ref:7,wet:.8,rate:1.3+i*.12});
    // In a place that rings, the ring covers you too, for as long as you can hear it.
    const T=w.rings(s.room),A=this.masks.after;if(A&&T>1.2&&(RING[f]||12)>8)Object.assign(A,{x:s.x,z:s.z,level:Math.min(1,T/3),last:T*.7});
    w.noise(s.x,s.z,(RING[f]||12)*(this.L.ring||1),'stone');this.L.onStone?.(this,s);
  }
  use(){
    const w=this.w,m=w.me;let best=null,bd=2.2;
    for(const i of this.items){if(i.gone||i.auto||i.locked)continue;const d=hyp(i.x-m.x,i.z-m.z);if(d<bd){bd=d;best=i;}}
    for(const d of w.doors){if(d.kind!=='door'||d.locked)continue;const q=hyp(d.x-m.x,d.z-m.z);if(q<Math.min(bd,1.9)+(best?0:.4)&&q<2.1){bd=q;best={door:d};}}
    if(!best&&w.floorAt(m.x,m.z,m.room)==='deep'){this.duck(!m.under);return;}
    if(!best&&this.L.stamp){this.L.stamp(this);return;}
    if(!best){this.own('cloth',.25);return;}
    if(best.door)this.shut(best.door,!best.door.open);else best.use(this,best);
  }
  duck(on){ // head under the water, or up again
    const w=this.w,m=w.me;if(!!m.under===on||on&&m.air<.25)return;m.under=on?1:0;this.own(on?'slap2':'slap5',on?.7:.55,{rate:on?.6:.8});if(on)this.own('catch_breath',.3);else{w.noise(m.x,m.z,2.5,'splash');if(m.air<.5)this.own('catch_breath',.4,{rate:.95});}
    this.note(on?'under':'up');
  }
  shut(d,open,who){
    if(d.open===open)return;d.open=open;d.ajar=open?Math.max(.5,d.ajar):0;d.tight=0;const w=this.w;
    if(!open&&hyp(d.x-w.me.x,d.z-w.me.z)<.5){const k=w.me.room===d.b?1:-1;/* step clear of the frame */const r=w.rooms[w.me.room];if(d.dir==='ns')w.me.z=clamp(w.me.z,r.z[0]+.4,r.z[1]-.4);else w.me.x=clamp(w.me.x,r.x[0]+.4,r.x[1]-.4);}
    this.fx(open?'latch_lever':'door_shut0',{x:d.x,z:d.z,room:w.me.room===d.b?d.b:d.a,g:who?2.6:.9,ref:who?5:4,wet:.7});if(!who)w.noise(d.x,d.z,5.5,'door');
    this.note('door',{open});
  }
  /* Standing still is how you play, so nobody is nagged for it. But half a minute of it with nobody near enough to hide from,
     or a minute and a half with somebody always there, and Finn helps. Once. Then again, with something else, only if it goes on. */
  lull(dt,moved){
    if(this.L.hold){this.idle=0;return;}/* he has just told you not to move */if(this.strayed(dt))return;
    if((this.roam=(this.roam||0)+moved)>1.5){this.roam=0;this.idle=0;this.helped=0;return;}
    if(moved||this.now||this.queue.length||this.L.pinned||this.L.alone)return;
    if((this.lullT=(this.lullT||0)+dt)<.5)return;dt=this.lullT;this.lullT=0;
    const w=this.w,hide=w.audible(w.stepLoud())>=1||w.guards.some(g=>!g.off&&!g.deaf&&(g.state==='alert'||g.state==='search'));
    this.idle=(this.idle||0)+(hide?dt/3:dt);if(this.idle<30*(1+(this.helped||0)*.5)||this.keys.Z)return;
    // Never "stand still" to somebody who already is.
    const k=typeof this.L.hint==='function'?this.L.hint(this,hide):hide?'h_wait':this.L.hint||'h_dull';if(!k){this.idle=0;return;}if(this.guide?.quiet&&this.idle<50)return;
    this.idle=0;this.helped=(this.helped||0)+1;this.note('lull',{k,hide});
    this.tell(k,{once:false,within:12}).then(said=>{if(!said){this.helped--;this.idle=20;}},()=>{});
  }
  /* Lost is not the same as still. Walking about and getting no nearer to him for a while brings a word too, and clicking when you are lost asks for it. */
  strayed(){
    const G=this.guide;if(!G||G.dead||G.quiet&&!this.L.sea||this.L.pinned||this.L.alone||this.L.ask&&!this.L.sea||this.now||this.queue.length||G.way.length)return false;
    const gone=this.t-Math.max(G.since??0,this.toldAt??0),asked=this.asked&&this.t-this.asked<3;if(!(gone>40||asked&&gone>12))return false;
    if(G.near||this.w.guards.some(q=>!q.off&&(q.state==='alert'||q.state==='search')))return false;
    const k=!this.open()?'h_dull':this.cycle(['o_here2','o_here3']);this.asked=0;this.toldAt=this.t;this.note('strayed',{k});this.tell(k,{once:false,within:6,gap:.4}).catch(()=>{});return true;
  }
  /* Lean on a shut door and it eases open, and the room behind comes in round its edge. The hinge winds up while you push:
     stop and it settles, keep on and it cries out. Push at a run and it bangs. */
  ease(d,dt,hurry){
    const w=this.w,at={x:d.x,z:d.z,room:w.me.room,y:-.2,wet:.7},iron=d.mat==='metal';
    if(hurry){this.fx('door_shut0',{...at,g:1.3,ref:6});this.shut(d,true);w.noise(d.x,d.z,9,'door');this.note('shove');return;}
    if(!d.ajar)this.note('ease');d.eased=this.t;d.ajar=Math.min(1,d.ajar+dt/3.2);d.tight+=dt/1.5;
    if((d.tickT=(d.tickT||0)-dt)<0){d.tickT=.3-.14*d.tight;this.fx('creak',{...at,g:.45+1.1*d.tight*d.tight,ref:3.5,rate:(iron?1.25:.85)+.45*d.tight+rnd(-.03,.03)});}
    if(d.tight>=1){d.tight=.3;d.tickT=.5;this.fx('creak',{...at,g:1.7,ref:7,rate:iron?.8:.6,wet:1});w.noise(d.x,d.z,8,'door');this.note('creak');d.cried=(d.cried||0)+1;}
    if(d.ajar>=.6){d.open=true;this.queue=this.queue.filter(q=>q.k!=='d_lean'||q.ok(false));/* they have worked it out */d.tight=0;this.note('door',{open:true,eased:true});}
  }
  // ---- a level
  make(i){const def=Hush.levels[i],L=def.make();L.def=def;return{i,L,w:new World(L)};}
  // Work out how the next place rings a little at a time, so that arriving in it holds nothing up.
  async prepare(i){const p=this.made=this.make(i);await this.M.prepare(p.w);}
  load(i){
    this.cancel();/* every place has its own clock, so nothing in it depends on how long the ones before took */this.t=0;for(const k of ['quietAt','turnAt','clickAt','lastClick','gaspAt','puffAt','easeTold','toldAt'])this[k]=undefined;this.onAir=false;this.busy=false;this.lullT=0;this.asked=0;const {L,w}=this.made?.i===i?this.made:this.make(i);this.made=null;this.i=i;this.L=L;this.w=w;this.ended=false;this.clicks=0;this.breathT=1.5;this.near=null;this.dist=0;this.throwAt=0;this.stone=null;this.held=null;const gd=L.guide;this.guide=gd?{next:0,way:[],clicks:false,quiet:true,facing:Math.PI,x:gd[0],z:gd[1],room:w.roomAt(gd[0],gd[1])}:null;this.stuck=0;this.failsHere=0;this.din=0;this.later=[];this.idle=this.roam=this.helped=0;
    w.stones=L.stones??this.store.stones??0;w.boots=this.store.boots||1;if(L.stones===undefined)w.stones=Math.max(w.stones,L.least||0);
    w.put(...L.start);this.items=(L.items||[]).map(o=>({...o}));
    for(const g of L.guards||[]){const G=new Guard(w,{stride:[.74,.63,.82,.69][w.guards.length%4],...g}); /* no two people walk in step: that sounds like an echo */ G.off=G.startOff=!!g.off;w.guards.push(G);}
    this.G=Object.fromEntries(w.guards.map(g=>[g.id,g]));
    w.masks=(L.masks||[]).map(m=>({level:0,...m}));this.masks=Object.fromEntries(w.masks.map(m=>[m.id,m]));
    if(!this.masks.ring)w.masks.push(this.masks.after={id:'after',x:0,z:0,ref:9,level:0,update(dt){if(this.level)this.level=Math.max(0,this.level-dt/this.last);}});
    this.M.enter(w);this.checks=L.checks||[[...L.start]];this.check=0;this.snap=null;
    for(const s of L.sounds||[])s.src=this.fx(s.n,{loop:true,fadeIn:1.2,wet:.5,bus:'amb',...s});
    for(const m of w.masks)if(m.loop)m.src=this.fx(m.loop,{loop:true,x:m.x,z:m.z,room:m.room,y:m.y||0,g:m.g||1.6,ref:m.hearRef||m.ref,wet:m.wet??.9,level:m.level,...m.sound});
    for(const it of this.items)if(it.loop)it.src=this.fx(it.loop,{loop:true,x:it.x,z:it.z,y:it.y??-.8,g:it.g||.5,ref:it.ref||2.2,wet:.4,...it.sound});
    this.note('level',{i});
    return new Promise((ok,no)=>{this.finish=ok;(async()=>{try{await L.script(this);}catch(e){if(!(e instanceof Stop)){this.crash=e;no(e);}}})();});
  }
  done(){if(this.ended)return;this.ended=true;this.store.stones=this.w.stones;this.store.boots=this.w.boots;this.store.heard=[...this.heard];const f=this.finish,on=this.carry&&!this.L.hushed;/* what goes on sounding goes on until the next place is ready, so that a wait is never silence */for(const s of [...this.M.srcs])if(!on||!s.loop)s.stop(this.L.hushed?.1:1.6);this.note('done',{falls:this.falls});f?.();}
  async caught(g){
    if(this.busy)return;this.busy=true;this.falls++;this.failsHere++;this.note('caught',{by:g.id});
    const w=this.w;this.stone?.src.stop(.05);this.stone=null;this.queue=this.queue.filter(q=>q.urgent);
    this.now?.src?.stop(.05);const k=g.got||('pk_got');
    this.now=this.speak(k,{at:g,ref:9,maxOcc:.1});this.own('heart',.5);
    this.fx('coat_down',{fix:true,x:0,z:-.5,g:1,wet:.4});
    await this.wait(Math.max(1.3,this.now.dur*.9));this.own('woosh',.35);this.M.fader.gain.setTargetAtTime(0,this.M.ctx.currentTime,.12);await this.wait(.7);
    const c=this.checks[this.check];w.put(c[0],c[1],c[2]||0);for(const q of w.guards){if(!q.keep){q.reset();continue;}/* somebody in the middle of something goes on with it, from the far end of it if it was he who got you */if(q===g||hyp(q.x-c[0],q.z-c[1])<6)Object.assign(q,{x:q.home.x,z:q.home.z,room:w.roomAt(q.home.x,q.home.z)});Object.assign(q,{state:'patrol',sus:0,pause:0,way:[],want:null});}for(const m of w.masks)m.reset?.(this,m);this.turning=0;this.dist=0;this.L.onReset?.(this);
    w.stones=Math.max(w.stones,this.L.least||0);
    this.M.fader.gain.setTargetAtTime(1,this.M.ctx.currentTime,.15);this.busy=false;await this.wait(.8);
    if(this.failsHere===1)this.tell('h_again',{once:true});
    // The first hint came with the first danger. After that, only somebody who is stuck gets another.
    if(this.failsHere>=2&&this.failsHere%2===0&&this.L.hint)this.tell(typeof this.L.hint==='function'?this.L.hint(this):this.L.hint,{once:false,within:12});
  }
  frame(dt){ // one step of everything
    this.t+=dt;const w=this.w,k=this.keys;
    for(const q of [...this.waits]){if(q.r!==this.run){this.waits.delete(q);q.no(new Stop());continue;}const hit=q.fn?q.fn():false;if(hit||this.t>=q.t){this.waits.delete(q);q.ok(hit);}}
    if(!w)return;
    if(w.me.room!==this.wasIn){this.wasIn=w.me.room;this.note('room',{room:w.me.room,rev:w.rooms[w.me.room].rev});}
    const m=w.me,live=!this.ended&&!this.busy&&!this.frozen;
    if(live){
      // turning goes an eighth of a circle at a time, so a room can be kept in mind
      for(const p of this.taps.splice(0)){
        if(p==='turnL'||p==='turnR'){this.turning=clamp(this.turning+(p==='turnR'?1:-1)*Math.PI/4,-Math.PI,Math.PI);this.turnAt=this.t+.5;this.own(this.any('st_soft_turn',2),.22,{wet:.4});}
        else if(p==='C')this.click();else if(p==='Q')this.throwStone('L');else if(p==='E')this.throwStone('R');else if(p==='T')this.throwStone('F');else if(p==='I')this.use();
      }
      if(!this.turning&&(k.L||k.R)&&this.t>(this.turnAt||0)){this.turning=(k.R?1:-1)*Math.PI/4;this.turnAt=this.t+.42;this.own(this.any('st_soft_turn',2),.22,{wet:.4});}
      if(this.turning){const s=clamp(this.turning,-dt*3.6,dt*3.6);m.h+=s;this.turning-=s;if(Math.abs(this.turning)<1e-3){this.turning=0;const q=Math.PI/4;m.h=Math.round(m.h/q)*q;}}
      // holding your breath
      if(m.under&&w.floorAt(m.x,m.z,m.room)!=='deep')this.duck(false);
      const hold=!m.under&&!!k.Z&&!k.F&&m.air>0&&this.t>(this.gaspAt||0);
      // However fast the key is tapped, one breath at a time.
      if(hold&&!this.held){this.held=true;if(this.t>(this.puffAt||0)){this.puffAt=this.t+1.1;this.own('catch_breath',.3);}this.M.zoomOn=true;}
      if(!hold&&this.held){this.held=false;this.M.zoomOn=false;if(m.air<.55&&this.t>(this.puffAt||0)){this.puffAt=this.t+1.1;this.own('catch_breath',.35,{rate:.95});}}
      if(hold){m.held+=dt;m.air-=dt/11;if(m.air<=(k.soft?.2:0)){this.held=false;this.M.zoomOn=false;if(k.soft){/* a finger at rest never meant to hold on that long, so it lets go in time, and quietly */this.gaspAt=this.t+4;this.own('breath',.12,{rate:.95});this.note('breathe');}else{m.air=0;this.gaspAt=this.t+1.8;this.own('catch_breath',.8,{rate:.82});w.noise(m.x,m.z,4.5,'gasp');this.note('gasp');}}}
      else if(m.under){m.air-=dt/13;if(m.air<=0){m.air=0;this.duck(false);this.own('catch_breath',.8,{rate:.82});w.noise(m.x,m.z,6,'gasp');this.note('gasp');}}
      else{m.held=0;m.air=Math.min(1,m.air+dt/5);}
      const go=k.F&&!this.L.pinned,moved=w.move(dt,go,k.H);
      if(moved){this.dist+=moved;this.stuck=0;const len=k.H?.95:.7;if(this.dist>=len||this.fresh&&this.dist>.16){this.dist=0;this.fresh=false;this.footstep(k.H);}}
      else{
        const lean=go&&w.leaning();if(lean)this.ease(lean,dt,k.H);
        else if(go){this.bumpT=(this.bumpT||0)-dt;if(this.bumpT<=0){this.bumpT=.9;const p=w.propAt(m.x+Math.sin(m.h)*.45,m.z-Math.cos(m.h)*.45,.05),f=p?p.mat:w.rooms[m.room].wall;this.fx(HARD[f]>.2?'pass_shoe0':'coat_down',{fix:true,x:0,z:-.5,g:.55,wet:.5});this.note('bump');this.bumps=(this.bumps||0)+1;}}
        else this.bumpT=0;
        this.fresh=true;this.dist=0;this.stuck+=dt;
      }
      this.lull(dt,moved||0);
      // The first shut door you ever come to, Finn says how. After that, only if you stand at one and get nowhere, or keep making it cry out.
      const shut=w.doors.find(d=>d.kind==='door'&&!d.open&&!d.locked&&(d.a===m.room||d.b===m.room)&&hyp(d.x-m.x,d.z-m.z)<3.2);
      if(shut&&!this.heard.has('d_lean')&&!this.queue.some(q=>q.k==='d_lean'))this.tell('d_lean',{urgent:true});
      if(shut&&this.heard.has('d_lean')&&!this.now){this.atDoor=(this.atDoor||0)+dt;if((this.atDoor>16||(shut.cried||0)>=2)&&this.t>(this.easeTold||0)){this.easeTold=this.t+45;this.atDoor=0;shut.cried=0;this.tell('d_lean',{once:false,within:8});}}else if(!shut)this.atDoor=0;
      for(const d of w.doors)if(d.tight&&d.eased!==this.t)d.tight=Math.max(0,d.tight-dt/.7);
      // your own breath, when the place is quiet enough for it to matter
      this.breathT-=dt;if(this.breathT<=0&&!hold&&!m.under){this.breathT=this.L.breath?rnd(3,3.6):rnd(4.5,7);if(m.still>2.5||this.L.breath){this.own('breath',this.L.breath?.17:.05,{rate:rnd(.95,1.05),wet:this.L.breath?.5:.1});if(this.L.breath)w.noise(m.x,m.z,3.4,'breath');}}
      if(this.stone){const s=this.stone,q=clamp((this.t-s.from.t)/(s.at-s.from.t),0,1);s.src.x=s.from.x+(s.x-s.from.x)*q;s.src.z=s.from.z+(s.z-s.from.z)*q;if(q>=1)this.land();} // you hear it go
      for(const it of this.items)if(it.auto&&!it.gone&&hyp(it.x-m.x,it.z-m.z)<(it.r||1.1)){it.gone=true;it.src?.stop(.2);it.use(this,it);this.note('found',{id:it.id});}
      // Loose stones shift and settle, so they can be found by anyone who strays near.
      if((this.settle=(this.settle||2)-dt)<0){this.settle=rnd(3,5);for(const it of this.items)if(it.stones&&!it.gone&&hyp(it.x-m.x,it.z-m.z)<7)this.fx('pebble_pouch',{x:it.x,z:it.z,y:-1.4,g:.5,ref:2.2,rate:rnd(.85,1.05)});}
      let near=null;for(const it of this.items)if(!it.auto&&!it.gone&&!it.locked&&hyp(it.x-m.x,it.z-m.z)<2)near=it;
      if(near&&near!==this.near){this.fx(near.touch||'docket_touch',{x:near.x,z:near.z,y:-.4,g:.5,wet:.3});}this.near=near;
      for(let i=this.check+1;i<this.checks.length;i++){const c=this.checks[i];if((c[3]||(()=>false))(m,this)){this.check=i;this.failsHere=0;this.note('check',{i});}}
      w.update(dt);
      let danger=0;for(const g of w.guards)if(!g.off&&(g.state==='alert'||g.state==='search')&&g.why!=='stone')danger=Math.max(danger,clamp(1.3-hyp(g.x-m.x,g.z-m.z)/9,0,1));
      this.heartT=(this.heartT||0)-dt;if(danger>.1&&this.heartT<=0){this.heartT=1.15-.5*danger;this.own('heart',.10+.26*danger,{wet:0});}
    }else for(const mk of w.masks)mk.update?.(dt,w);
    for(const mk of w.masks){if(mk.src)mk.src.level=mk.level;}
    if(!this.ended)this.tune(dt);
    for(const g of w.guards)if(g.air)this.air(g,dt);
    for(const e of w.events.splice(0))this.event(e);
    this.lead(dt);this.voices();this.L.tick?.(this,dt);
    // The world drops well back for Finn, in your ear. For someone who is really there it barely moves, because they are part of it.
    this.M.frame(dt,0,this.now?this.now.k==='b_wall'?2:1:0);
  }
  /* His own noise. It dulls when his back is turned and stops dead when he has heard something. */
  air(g,dt){
    const a=AIR[g.air],on=!g.off&&!g.hushed&&(g.state==='patrol'||g.state==='return'||g.state==='post'||g.state==='script'&&!g.quiet)&&!(this.now?.at===g&&g.air!=='trolley');
    if(!a[0]&&a.length<4)return; // it swings with his step: see boot
    const v=clamp(this.now?.at===g?0:this.now?.34:1,0,1);
    if(!a[0]){const want=on&&(g.air!=='trolley'||g.state!=='post'&&hyp(g.x-(g.ax??g.x),g.z-(g.az??g.z))>1e-4)?v:0;g.ax=g.x;g.az=g.z;g.sing=(g.sing||0)+clamp(want-(g.sing||0),-dt*3,dt*1.5);
      if(g.sing>0&&!g.src)g.src=this.fx(g.air,{follow:g,y:g.air==='trolley'?-1.2:.1,g:a[3]*(g.loud||1),ref:3.6,wet:.7,loop:true,level:0,facing:g.air!=='trolley',rate:g.tone||1});if(g.src)g.src.level=g.sing;}
    else{
      if(!on){g.src?.stop(.05);g.src=null;g.airT=Math.max(g.airT||0,this.t+rnd(.8,1.8));}
      else if(this.t>(g.airT??0)){let k;do k=Math.floor(rnd(0,a[0]));while(k===g.airK);g.airK=k;g.src=this.fx((WH[g.air]||g.air)+k,{follow:g.dog||g,y:.1,g:a[3]*(g.loud||1),ref:4,wet:.7,facing:true,rate:(g.tone||1)*rnd(.985,1.015)});g.airT=this.t+(g.src.dur||3)+rnd(a[1],a[2]);}
      if(g.src&&!g.src.dead)g.src.level=v;}
    // Now and then he says something to himself, or into his radio.
    if(g.mutter?.length&&on&&g.state==='patrol'&&!this.now&&!this.onAir&&!this.queue.length&&!this.later?.length&&!this.hinge()){g.mutT??=this.t+rnd(6,11);if(this.t>g.mutT){const k=g.mutter[g.mutI=((g.mutI??-1)+1)%g.mutter.length];g.mutT=this.t+rnd(...(g.talks||(g.mutI===g.mutter.length-1?[30,45]:[13,22])));g.src?.stop(.08);this.now=this.speak(k,{at:g,ref:5,g:1.2*(g.says||1),wet:.38});}}
  }
  /* Two people on the radio, one of them on a warden's belt. */
  async radio(g,list,up=1){
    const ok=()=>!['alert','search','caught'].includes(g.state);if(!ok())return false;this.onAir=true;try{
    for(const k of list){const far=this.lines[k][0]!==g.who;if(far){this.fx('radio_cut'+Math.floor(rnd(0,3)),{follow:g,y:-.2,g:.55,ref:4,wet:.5});await this.wait(.3);}
      const done=await this.talk([[k,g,{radio:far,g:(far?2.3:1.25)*up,gap:far?.25:.55,ref:5,wet:.28}]]);if(far)this.fx('radio_cut'+Math.floor(rnd(0,3)),{follow:g,y:-.2,g:.4,ref:4,wet:.5});if(!done)return false;}
    return true;}finally{this.onAir=false;}
  }
  event(e){
    const g=e.guard;
    if(e.type==='boot'){
      if(g.silent)return;if(g.boat){this.fx(this.any('slap',8),{x:g.x,z:g.z,room:g.room,y:-1.4,g:.9,ref:6,rate:rnd(.55,.7)});this.fx('creak',{x:g.x,z:g.z,room:g.room,y:-1,g:.35,ref:5,rate:rnd(.8,1),delay:.5});return;}const quiet=e.floor==='soft'||e.floor==='mud',tread=g.air&&!['alert','search'].includes(g.state)?g.tread??.32:1;/* his feet are the last thing you go by, unless he is coming for you */
      if(g.air==='pail'&&g.state!=='search'&&(g.swing=!g.swing))this.fx(this.any('pail',5),{follow:g,y:-1,g:.62,ref:4,wet:.7,rate:(g.tone||1)*rnd(.97,1.03)});if(!tread){this.jingle(g);return;}
      this.fx(quiet?this.any('st_soft',10):this.any('guard_leather',10),{x:g.x,z:g.z,room:g.room,y:-1.3,g:(quiet?.8:3.2)*(e.fast?1.2:1)*(g.weight||1)*tread,ref:4.4,wet:.8,rate:rnd(.97,1.03),maxOcc:.85,impact:true});
      if(e.floor==='wet')this.fx(this.any('slap',8),{x:g.x,z:g.z,room:g.room,y:-1.3,g:.7,ref:4,wet:.8,rate:rnd(.8,.95)});
      this.jingle(g);
    }else if(e.type==='turn')this.fx('warden_turn',{x:g.x,z:g.z,room:g.room,y:-1,g:e.soft?.35:.9,ref:4.5,wet:.6});
    else if(e.type==='door'){const d=e.door;this.fx('latch_lever',{x:d.x,z:d.z,room:g.room,g:1,ref:5,wet:.8});this.note('door',{open:true,by:g.id});}
    else if(e.type==='stop'){this.note('alert',{by:g.id});this.L.onAlert?.(this,g);}
    else if(e.type==='caught')this.caught(g);
    else if(e.type==='bark'){
      if(g.mute||this.busy)return;
      const k=g.bark?.(e.kind,this)??({huh:this.cycle(['pk_huh1','pk_huh2']),near:null,no:this.cycle(['pk_no1','pk_no2']),stone:'pk_huh1'}[e.kind]);
      // Their feet and their turning say most of it. The words come now and then.
      if(k&&/_(huh|no)/.test(k)){const w=this.t-((this.barked||={})[g.who+e.kind]??-99);if(w<({no:40,huh:14,stone:20}[e.kind]||0))return;this.barked[g.who+e.kind]=this.t;}
      // Being startled cannot wait. Anything else a warden says lets the last person finish, and lets a hinge stop crying.
      if(k&&e.kind!=='huh'&&e.kind!=='near'&&(this.now||this.hinge()))(this.later||=[]).push({g,k,by:this.t+6,run:this.run});else if(k)this.bark(g,k);
    }
  }
  jingle(g){g.keyT=(g.keyT||2)-1;if(g.keyT<=0&&g.keys!==undefined){g.keyT=Math.floor(rnd(9,16));this.fx('keys_jangle'+Math.floor(rnd(0,4)),{follow:g,y:-.4,g:1.3,ref:3.6,wet:.4});}}
  cycle(a){const k=a.join();this.cy||={};this.cy[k]=((this.cy[k]??-1)+1)%a.length;return a[this.cy[k]];}
}
Object.assign(Hush,{Game,Stop,HARD});
}
