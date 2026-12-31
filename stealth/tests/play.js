/* A test player with ordinary ears and ordinary patience. It hears what the game would let a person
   hear, waits, wanders, gets things wrong, and learns. Used to check every level can be won and lost,
   and to play the recordings. */
'use strict';
(function(root){
const world=typeof W!=='undefined'?W:root.W||require('../site/world.js'),{hyp,rnd,clamp}=world;
/* R and L are an eighth of a circle, a dot is a moment to listen */
const LOOKS={0:{refectory:{turn:'RR.LLLL.RR',click:1},vault:{turn:'RRRR.RRRR',click:0}},2:{yard:{turn:'LL.RR',click:0}},3:{nave:{turn:'RRRR.RRRR',click:0}},5:{drain:{turn:'LL.RR',click:1},well:{turn:'RRRR.RRRR',click:1}}};
class Player{
  constructor(g,o={}){this.g=g;this.o={care:1.0,slip:.10,wander:true,pause:1,answer:true,...o};this.plan=[];this.waitT=2;this.mode='';this.r=.5;}
  turnTo(x,z){const m=this.g.w.me,a=Math.atan2(x-m.x,-(z-m.z));let d=((a-m.h)%6.2832+9.4248)%6.2832-3.1416;return d;}
  goals(){ // where to go in each place, in order. Anything marked extra is worth finding, not needed
    return [{to:1}];
  }
  danger(){ // what a person could tell by listening: who is close, and whether their feet have stopped
    const g=this.g,m=g.w.me;let near=99,alert=false;
    for(const q of g.w.guards){if(q.off||q.deaf||q.state==='script')continue;const d=hyp(q.x-m.x,q.z-m.z);near=Math.min(near,d);if(['alert','search'].includes(q.state)&&q.why!=='stone'&&q.why!=='decoy'&&d<14)alert=true;}
    return {near,alert};
  }
  update(dt){
    const g=this.g,w=g.w,m=w.me,k=g.keys;if(!w||g.ended)return;
    if(this.level!==g.i||this.L!==g.L){this.level=g.i;this.L=g.L;this.thrown=undefined;this.plan=this.goals().filter(x=>!x.extra||this.o.wander&&world.rand()<(this.o.extra??.85));this.way=null;this.waitT=2.5;this.falls=g.falls;this.stepOK=true;this.lossT=g.t;}
    k.F=k.L=k.R=k.Z=k.H=false;
    if(g.L.ask&&g.L.pinned&&!g.now&&(this.askT=(this.askT||0)+dt)>4){this.askT=0;g.taps.push('C');}
    if(g.busy||g.L.pinned)return;
    if(g.falls>this.falls){this.falls=g.falls;this.way=null;this.waitT=rnd(2,3.5);this.o.slip*=.5;this.o.care*=1.06;// go back to the first goal still ahead
      const all=this.goals();this.plan=all.filter((x,i)=>!x.extra);let best=0,bd=1e9;this.plan.forEach((x,i)=>{if(x.p){const r=w.route(m,{x:x.p[0],z:x.p[1]});if(!r.length)return;let l=0,a=m;for(const q of r){l+=hyp(q.x-a.x,q.z-a.z);a=q;}if(l<bd-.5){bd=l;best=i;}}});this.plan=this.plan.slice(best);this.used=0;}
    const D=this.danger(),L=g.L;
    if(this.o.deaf)D.alert=false;
    if(D.alert&&!g.masks.bell){this.calm=0;this.still=1;if(D.near<6&&m.air>.2)k.Z=g.t%9<5;this.waitT=Math.max(this.waitT,1);return;}
    if(this.aim){const a=((this.aim.h-m.h)%6.2832+9.4248)%6.2832-3.1416;if(Math.abs(a)>.4){if(!g.turning)k[a<0?'L':'R']=true;return;}if(g.turning)return;g.taps.push('T');this.aim=null;this.waitT=1.6;return;}
    if(g.L.pathto&&!g.now){if((this.askT=(this.askT||0)+dt)>4.5){this.askT=0;g.taps.push('C');}if(this.askT>.8)this.walk(g.L.pathto,dt,k,true);return;}
    if(g.L.throwing&&w.stones&&!g.stone&&!g.now&&g.t>(this.thrown||0)+9){this.thrown=g.t;const q=w.guards.find(q=>!q.off);if(q)this.aim=this.pick({x:q.x,z:q.z},q);return;}
    if(g.L.touch&&!g.now){k.F=true;if((this.askT=(this.askT||0)+dt)>2.5){this.askT=0;g.taps.push('C');}return;}
    if(g.L.ask&&!g.now&&(this.askT=(this.askT||0)+dt)>2.5){this.askT=0;g.taps.push('C');return;}
    if(this.waitT>0){this.waitT-=dt;if(this.z===undefined)this.z=world.rand()<.4;if(this.z&&m.air>.45&&this.waitT>.4)k.Z=true;return;}this.z=undefined;
    // LOOK=1 in BOT: in a few places, the big ones above all, stop and turn your head to hear the room, an eighth at a time as the game does it.
    if(this.o.look&&this.lookAbout(D,dt,k))return;
    // A new room: most people have a look round it first.
    const seen=this.seen||=new Set(),key=g.i+m.room;if(!seen.has(key)&&this.plan[0]?.to){seen.add(key);if(world.rand()<(this.o.extra??.8))for(const p of g.L.look?.[m.room]||[])this.plan.unshift({p,wait:rnd(1.5,3.5),look:g.t});}
    if(this.plan[0]?.look&&(g.t-this.plan[0].look>25||w.guards.some(q=>!q.off))){this.plan.shift();this.way=null;return;}
    const q=this.plan[0];if(!q){k.F=false;return;}
    if(q.until){if(q.until(g))this.plan.shift();return;}
    if(q.door!==undefined){const d=w.doors[q.door];if(g.now?.who==='finn')return;
      // Most people lean on it, and stop when they hear the hinge wind up.
      if(!d.open&&(q.ease??=world.rand()<(this.o.ease??.8))&&(q.tried=(q.tried||0)+dt)<12){const a=this.turnTo(d.dir==='ns'?m.x:d.x,d.dir==='ns'?d.z:m.z);if(Math.abs(a)>.4){if(!g.turning)k[a<0?'L':'R']=true;return;}if(g.turning)return;
        if(this.rest?d.tight>.12:d.tight>(q.nerve??=rnd(.72,1.04))){this.rest=true;k.Z=m.air>.5;}else{this.rest=false;k.F=true;}return;}
      if(!d.open){g.taps.push('I');this.waitT=.9;this.tries=(this.tries||0)+1;if(this.tries>4)this.next(q);}else this.next(q);return;}
    if(q.use){this.last={p:[m.x,m.z],use:q.use};g.taps.push('I');this.waitT=rnd(.5,.9);this.next(q);return;}
    if(q.under!==undefined){if(!!m.under===!!q.under)this.next(q);else if(!q.under||m.air>.9){g.taps.push('I');this.waitT=.4;}return;}
    if(q.stone){if(w.stones){const a=this.turnTo(m.x-4,m.z);if(Math.abs(a)>.5){k[a<0?'L':'R']=true;return;}g.taps.push('T');}this.waitT=2.4;this.next(q);return;}
    if(q.toss){if(!w.stones){this.next(q);return;}const a=this.turnTo(q.toss[0],q.toss[1]);if(Math.abs(a)>.45){if(!g.turning)k[a<0?'L':'R']=true;return;}if(g.turning)return;g.taps.push('T');this.waitT=1;this.next(q);return;}
    if(q.click&&!q.p){g.taps.push('C');this.next(q);return;}
    if(q.hide){this.next(q);return;}
    if(q.to){const G=g.guide,d=hyp(G.x-m.x,G.z-m.z);if(d<1.7&&g.open()){const a=this.turnTo(G.x,G.z);if(Math.abs(a)>.45&&d>.4){if(!g.turning)k[a<0?'L':'R']=true;return;}this.waitT=rnd(.8,2);this.way=null;return;}
      const s=w.doors.findIndex(d=>d.kind==='door'&&!d.open&&(d.a===m.room||d.b===m.room)&&hyp(d.x-m.x,d.z-m.z)<1.3);if(s>=0){this.plan.unshift({door:s});return;}
      this.re=Math.min(this.re||0,1);this.walk({x:G.x,z:G.z},dt,k);return;}
    if(q.wait&&!q.p){this.waitT=q.wait*this.o.pause;this.next(q);return;}
    const p={x:q.p[0],z:q.p[1]};
    if(hyp(p.x-m.x,p.z-m.z)<.55){if(q.click){for(let i=0;i<q.click;i++)g.wait(.3+i*.7).then(()=>g.taps.push('C'),()=>{});}this.waitT=(q.wait||rnd(.2,1.2))*this.o.pause+(q.click||0)*.7;this.next(q);return;}
    this.walk(p,dt,k,q.near);
  }
  lookAbout(D,dt,k){
    const g=this.g,m=g.w.me,key=(g.L.def?.title||world.title||'')+m.room,had=this.looked||=new Set();
    if(!this.eye){
      if(this.inRoom!==m.room){this.inRoom=m.room;this.inAt={x:m.x,z:m.z};}
      const how=LOOKS[g.i]?.[m.room];if(!how||had.has(key)||hyp(m.x-this.inAt.x,m.z-this.inAt.z)<(how.in||4)||D.near<9||g.now||g.turning||g.fallen)return false;
      had.add(key);this.eye={q:how.turn.split(''),t:.9,click:how.click};g.log.push({e:'look',t:g.t,room:m.room,turn:how.turn});this.going=false;}
    const e=this.eye;if(D.near<6){this.eye=null;return false;}
    if((e.t-=dt)>0||g.turning)return true;
    if(e.click){e.click=0;g.taps.push('C');e.t=1.7;return true;}
    const c=e.q.shift();if(!c){this.eye=null;this.way=null;this.waitT=.5;return true;}
    if(c==='.')e.t=1.1;else{k[c]=true;e.t=.85;}
    return true;
  }
  pick(t,near){ // the way to throw that takes them furthest from where you want to go
    const w=this.g.w,m=w.me;let best=0,bs=-9;for(let i=0;i<8;i++){const h=i*Math.PI/4;let x=m.x,z=m.z;for(let d=0;d<11;d+=.4){const a=x+Math.sin(h)*.4,b=z-Math.cos(h)*.4;if(!w.free(a,b,.12))break;x=a;z=b;}
      const s=hyp(x-t.x,z-t.z)*.6+hyp(x-m.x,z-m.z)-(w.floorAt(x,z)==='soft'?9:0)-Math.max(0,hyp(x-near.x,z-near.z)-13)*2;if(s>bs){bs=s;best=h;}}
    return {h:best};}
  next(q){this.plan.shift();this.way=null;this.tries=0;}
  walk(p,dt,k,bold){
    const g=this.g,w=g.w,m=w.me;
    // Is it a good moment? People judge it by ear, roughly.
    this.judge=(this.judge||0)-dt;
    if(this.judge<=0){this.judge=rnd(.22,.42);this.slipped=world.rand()<this.o.slip*.22;
      const a=w.audible(w.stepLoud()*this.o.care*(this.going?.94:1.08)),sus=Math.max(0,...w.guards.filter(q=>!q.off).map(q=>q.sus));
      let go=a<1||sus<.05&&a<1.25&&w.guards.some(q=>q.state!=='alert')&&world.rand()<.10||this.slipped;
      if(g.masks.bell){const b=g.masks.bell;go=b.level>.45&&(L_left(g)>0||g.L.next>4.4)||a<.8||this.slipped&&world.rand()<.4;}
      if(this.o.deaf)go=true;
      if(!go&&this.going)this.waitT=0;
      this.going=go;if(!go)this.idle=(this.idle||0);
    }
    if(!this.going){this.idle=(this.idle||0)+dt;
      if(this.idle>9&&w.stones&&!g.stone&&g.t>(this.thrown||0)+10){const near=w.guards.filter(q=>!q.off&&!q.deaf).sort((a,b)=>hyp(a.x-m.x,a.z-m.z)-hyp(b.x-m.x,b.z-m.z))[0];if(near&&hyp(near.x-m.x,near.z-m.z)<16){this.thrown=g.t;this.idle=0;const t=this.way?.[0]||p,s=this.turnTo(t.x,t.z);this.aim=this.pick(t,near);}}
      if(this.idle>28){this.going=true;this.judge=1.2;this.idle=0;}
      if(this.idle>2&&m.air>.6&&g.t%7<3)k.Z=true;return;}
    this.idle=Math.max(0,(this.idle||0)-dt*2);
    this.re=(this.re||0)-dt;
    if(!this.way||!this.way.length||this.re<0){this.re=2.5;this.way=w.route(m,p);if(!this.way.length){this.lost=(this.lost||0)+1;if(this.lost>40&&!this.plan[0].to){this.lost=0;this.plan.shift();}return;}this.lost=0;}
    while(this.way.length>1&&hyp(this.way[0].x-m.x,this.way[0].z-m.z)<.4)this.way.shift();
    this.sideT=(this.sideT||0)-dt;const t=this.sideT>0?this.side:this.way[0],a=this.turnTo(t.x,t.z);
    if(Math.abs(a)>.45&&!g.turning){k[a<0?'L':'R']=true;return;}
    if(g.turning)return;k.F=true;
    // Slide off a wall that a person would feel their way round.
    if(m.still>.7){this.jam=(this.jam||0)+dt;if(this.jam>.5){this.jam=0;this.side={x:m.x+rnd(-1.6,1.6),z:m.z+rnd(-1.6,1.6)};this.sideT=1.4;}}
  }
}
const L_left=g=>g.L.left||0;
root.Player=Player;if(typeof module!=='undefined')module.exports={Player};
})(typeof window!=='undefined'?window:globalThis);
