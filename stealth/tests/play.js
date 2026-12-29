/* A test player with ordinary ears and ordinary patience. It hears what the game would let a person
   hear, waits, wanders, gets things wrong, and learns. Used to check every level can be won and lost,
   and to play the recordings. */
'use strict';
(function(root){
const world=typeof W!=='undefined'?W:root.W||require('../site/world.js'),{hyp,rnd,clamp}=world;
class Player{
  constructor(g,o={}){this.g=g;this.o={care:1.0,slip:.10,wander:true,pause:1,answer:true,...o};this.plan=[];this.waitT=2;this.mode='';this.r=.5;}
  turnTo(x,z){const m=this.g.w.me,a=Math.atan2(x-m.x,-(z-m.z));let d=((a-m.h)%6.2832+9.4248)%6.2832-3.1416;return d;}
  goals(){ // where to go in each place, in order. Anything marked extra is worth finding, not needed
    return [
[{p:[-2.6,-.9],wait:4},{p:[0,-3.4],wait:2},{p:[0,-7],wait:5},{p:[-3.4,-10.6],extra:1,wait:2},{p:[6.6,-8.5],wait:3},{p:[17,-8.5],wait:2},{p:[30,-8.7],wait:2},{p:[30,-12.4],wait:4},{p:[35.4,-19],wait:2},{p:[30,-25.4],wait:1},{p:[23.4,-24],wait:3},{p:[19,-24],wait:5},{p:[11.5,-27.4],extra:1,wait:2},{p:[13,-30.2],extra:1,wait:2},{p:[8,-24],wait:9},{p:[1.4,-22.4],wait:9},{p:[-6,-20],wait:4},{p:[-14,-20],wait:4},{p:[-21.6,-19.2]},{until:g=>g.G.dunn.room==='gallery'&&g.G.dunn.x<-29||g.t>(g.w0??=g.t+50),still:1},{p:[-26.6,-20.6],wait:4},{p:[-29,-11],wait:2},{p:[-34,-9.4],wait:2},{p:[-41.4,-12],wait:3},{until:g=>g.log.some(x=>x.k==='da_7')&&g.G.dunn.room!=='gallery'||g.t>(g.w1??=g.t+60),still:1},{p:[-41.8,-21],wait:2},{p:[-46.6,-21],wait:3},{p:[-51.6,-20.6],wait:3},{p:[-52.6,-15.2],wait:3},{p:[-67.4,-23.6],extra:1,wait:2},{until:g=>g.G.dunn.state==='post'&&g.G.dunn.z<-28||g.t>(g.w2??=g.t+45),still:1},{wait:6},{lure:1},{p:[-57,-34]},{p:[-57,-43],wait:2},{p:[-58,-48]}],
      [{p:[-2,-6.6],click:2,wait:2},{p:[9.8,-7.2],extra:1,click:1},{p:[-11,-10.8],extra:1},{p:[-3,-14],click:1},{p:[.5,-15]},{until:g=>g.L.digging,still:1},{wait:2.5},{lure:1,extra:1},{p:[0,-20]},{p:[-.6,-21],wait:3},{p:[-.7,-27.6]},{p:[0,-30.6],click:1,wait:3},{p:[1.4,-41.4],wait:1},{p:[-5,-42]},{p:[-12.4,-42]},{p:[-13.6,-48]}],
      [{p:[0,-15.6],click:1,wait:4},{p:[0,-18.2],wait:3},{p:[8.4,-20.4]},{p:[12,-26.5],extra:1},{p:[8.4,-27]},{p:[8.4,-34]},{p:[-5.6,-34.4]},{p:[-6,-42],wait:1},{p:[-6,-47.8],wait:5},{p:[-6,-50.6]},{p:[-10.6,-56],click:1},{p:[-10.6,-64]},{p:[-3,-68]},{p:[0,-74.5]}],
      [{p:[0,-5.6],wait:9},{p:[-5.5,-8.4],wait:2},{p:[-6.6,-13]},{p:[-9.4,-13],wait:3},{p:[-17,-9.4],extra:1},{p:[-17,-17.2]},{door:2},{p:[-17,-20.4]},{p:[-17.6,-24.2],wait:1},{use:'mangle'},{p:[-13.2,-20.2]},{door:3},{p:[-13.4,-26.6],wait:3},{until:g=>g.w.guards.some(q=>q.id==='gate'&&q.x<-12)||g.t>(g.w0??=g.t+25)},{p:[-10.6,-21]},{p:[0,-21.3]},{p:[5.6,-21.4]},{p:[12.4,-20]}],
      [{p:[0,-1.4],wait:7},{p:[1,-4.6]},{p:[2,-13],wait:1},{under:1},{p:[3,-26.5]},{under:0},{p:[4.6,-29.4],wait:4},{p:[5,-32]},{p:[5,-41.6],wait:5,click:1},{p:[5,-47.4]},{under:1},{p:[6,-61.4]},{under:0},{wait:5},{under:1},{p:[14.2,-73.4]},{p:[17.6,-74]},{p:[25,-74]}],
      [{p:[0,-4.7]},{wait:4},{door:0},{p:[0,-7.6],wait:6},{p:[-10,-9]},{p:[-10,-18.6]},{p:[12.6,-18.5],extra:1,wait:9},{p:[0,-20.4]},{p:[-9.8,-27]},{p:[-9.2,-32]},{p:[-8.6,-39]},{p:[0,-42.6]},{p:[0,-52]}],
      [{p:[0,-3.4],click:2,wait:2},{p:[6,-6],wait:3},{p:[-7.5,-8],wait:2},{until:g=>g.heard.has('d5_post')&&!g.now||g.t>110,still:1},{wait:3},{click:1,wait:6},{p:[-10.4,-15]},{p:[-8.2,-21.6]},{p:[-1.6,-25.4]},{p:[0,-33.6],wait:3},{p:[-.4,-36.6],wait:3},{p:[-9.2,-38]},{p:[-9.2,-50.4],wait:1},{p:[-10.4,-51.2],extra:1},{p:[-.6,-47]},{p:[7,-48.4]},{p:[8,-59]}],
      [{p:[0,-4],click:1},{until:g=>g.now&&/^[ec]_d/.test(g.now.k)||g.L.box>0,still:1},{p:[5.6,-9]},{p:[6,-17]},{p:[3,-21]},{p:[4.6,-30]},{p:[-1.6,-39]},{p:[-.8,-43.6]},{p:[0,-51]}],
      [{p:[0,-5.6],wait:3},{p:[-6.8,-11.7]},{hide:1},{p:[10.8,-21],extra:1},{p:[4,-21.8]},{hide:1},{p:[-6.4,-26.6]},{hide:1},{p:[7.6,-30.5]},{p:[0,-32.4]},{p:[0,-39.4]}],
      [{p:[.8,-1.4]},{use:'bar0'},{p:[-2.4,-20.2],ring:1},{use:'bar1'},{p:[2.4,-40.2],ring:1},{use:'bar2'},{p:[0,-58.6],ring:1},{p:[0,-69.4]}],
      [{p:[0,-1]},{p:[6.4,-3.8],extra:1},{p:[-5.6,-9.6]},{use:'press'},{p:[5,-12.8],near:1},{door:1},{p:[5,-16.4]},{p:[6,-26.6]},{use:'engine'},{p:[4.4,-29.8]},{p:[-5,-30]},{door:2},{p:[-5,-34.6]},{p:[-6.4,-40.6]},{use:'wheel'},{p:[-3,-43]},{p:[6.4,-43.4]},{p:[6,-53]}],
      [{p:[0,-9],wait:3},{p:[0,-13.9],click:0},{p:[6.8,-14.3]},{p:[7,-16.5],wait:4},{answer:1},{follow:1},{p:[0,-40]}]
    ][this.g.L.def.id].map(x=>({...x}));
  }
  danger(){ // what a person could tell by listening: who is close, and whether their feet have stopped
    const g=this.g,m=g.w.me;let near=99,alert=false;
    for(const q of g.w.guards){if(q.off||q.deaf||q.state==='script')continue;const d=hyp(q.x-m.x,q.z-m.z);near=Math.min(near,d);if(['alert','search'].includes(q.state)&&q.why!=='stone'&&q.why!=='decoy'&&d<14)alert=true;}
    return {near,alert};
  }
  update(dt){
    const g=this.g,w=g.w,m=w.me,k=g.keys;if(!w||g.ended)return;
    if(this.level!==g.i||this.L!==g.L){this.level=g.i;this.L=g.L;this.plan=this.goals().filter(x=>!x.extra||this.o.wander&&world.rand()<(this.o.extra??.85));this.way=null;this.waitT=2.5;this.falls=g.falls;this.stepOK=true;this.lossT=g.t;}
    k.F=k.L=k.R=k.Z=k.H=false;
    if(g.busy||g.L.pinned)return;
    if(g.falls>this.falls){this.falls=g.falls;this.way=null;this.waitT=rnd(2,3.5);this.o.slip*=.5;this.o.care*=1.06;// go back to the first goal still ahead
      const all=this.goals();this.plan=all.filter((x,i)=>!x.extra);let best=0,bd=1e9;this.plan.forEach((x,i)=>{if(x.p){const r=w.route(m,{x:x.p[0],z:x.p[1]});if(!r.length)return;let l=0,a=m;for(const q of r){l+=hyp(q.x-a.x,q.z-a.z);a=q;}if(l<bd-.5){bd=l;best=i;}}});this.plan=this.plan.slice(best);this.used=0;}
    const D=this.danger(),L=g.L;
    if(g.L.def.id===8&&!g.G.charlie.off){const C=g.G.charlie,cd=hyp(C.x-m.x,C.z-m.z);if(cd<4.4&&m.air>.12&&(this.hold=(this.hold||0)+dt)>.5){if(!(this.dodge>0)){k.Z=true;if(!this.exposed())return;}}else if(cd>5)this.hold=0;}
    if(g.L.def.id===8&&g.G.charlie.sure>0&&!this.o.deaf){ // he has an idea where you are: get something solid in between
      const C=g.G.charlie;if(!this.exposed()){k.Z=m.air>.3;return;}
      if(!this.nook||w.free(this.nook.x,this.nook.z)&&!w.blocked(C,this.nook)){let b=null,bl=99;for(let r=1;r<6;r+=.7)for(let a=0;a<6.28;a+=.4){const q={x:m.x+Math.cos(a)*r,z:m.z+Math.sin(a)*r};if(!w.free(q.x,q.z)||w.roomAt(q.x,q.z)!==m.room||!w.blocked(C,q)||hyp(q.x-C.x,q.z-C.z)<2)continue;const l=w.route(m,q);if(!l.length)continue;let n=0,p=m;for(const x of l){n+=hyp(x.x-p.x,x.z-p.z);p=x;}if(n<bl){bl=n;b=q;}}this.nook=b;this.way=null;}
      if(this.nook){this.going=true;this.judge=.3;this.walk(this.nook,dt,k,true);}return;}
    if(this.nook){this.nook=null;this.way=null;}
    if(this.o.deaf)D.alert=false;
    if(D.alert&&g.L.def.id!==5){this.calm=0;this.still=1;if(D.near<6&&m.air>.2)k.Z=g.t%9<5;this.waitT=Math.max(this.waitT,1);if(g.L.def.id!==8)return;}
    if(this.aim){const a=((this.aim.h-m.h)%6.2832+9.4248)%6.2832-3.1416;if(Math.abs(a)>.4){if(!g.turning)k[a<0?'L':'R']=true;return;}if(g.turning)return;g.taps.push('T');this.aim=null;this.waitT=1.6;return;}
    if(this.waitT>0){this.waitT-=dt;if(this.z===undefined)this.z=world.rand()<.4;if(this.z&&m.air>.45&&this.waitT>.4)k.Z=true;return;}this.z=undefined;
    const q=this.plan[0];if(!q){k.F=false;return;}
    if(q.until){if(q.until(g))this.plan.shift();return;}
    if(q.door!==undefined){const d=w.doors[q.door];if(g.now?.who==='finn')return;
      // Most people lean on it, and stop when they hear the hinge wind up.
      if(!d.open&&(q.ease??=world.rand()<(this.o.ease??.8))&&(q.tried=(q.tried||0)+dt)<12){const a=this.turnTo(d.dir==='ns'?m.x:d.x,d.dir==='ns'?d.z:m.z);if(Math.abs(a)>.4){if(!g.turning)k[a<0?'L':'R']=true;return;}if(g.turning)return;
        if(this.rest?d.tight>.12:d.tight>(q.nerve??=rnd(.72,1.04))){this.rest=true;k.Z=m.air>.5;}else{this.rest=false;k.F=true;}return;}
      if(!d.open){g.taps.push('I');this.waitT=.9;this.tries=(this.tries||0)+1;if(this.tries>4)this.next(q);}else this.next(q);return;}
    if(q.use){this.last={p:[m.x,m.z],use:q.use};g.taps.push('I');this.waitT=rnd(.5,.9);this.next(q);return;}
    if(q.under!==undefined){if(!!m.under===!!q.under)this.next(q);else if(!q.under||m.air>.9){g.taps.push('I');this.waitT=.4;}return;}
    if(q.ring&&g.L.def.id===9&&!this.going&&(this.idle||0)>2.5&&!g.stone&&g.masks.ring.level<.12&&g.t>(this.thrown||0)+4){this.thrown=g.t;g.taps.push(w.stones?'T':'I');this.waitT=1.2;return;}
    if(q.stone){if(w.stones){const a=this.turnTo(m.x-4,m.z);if(Math.abs(a)>.5){k[a<0?'L':'R']=true;return;}g.taps.push('T');}this.waitT=2.4;this.next(q);return;}
    if(q.lure){this.next(q);if(w.stones)this.plan.unshift({p:[-61.8,-24.4]},{toss:[-61.8,-12]},{p:[-62.4,-27.6]},{until:g=>{const D=g.G.dunn;q.t??=g.t;return D.state==='search'&&D.z>-22||g.t-q.t>25;}});return;}
    if(q.toss){if(!w.stones){this.next(q);return;}const a=this.turnTo(q.toss[0],q.toss[1]);if(Math.abs(a)>.45){if(!g.turning)k[a<0?'L':'R']=true;return;}if(g.turning)return;g.taps.push('T');this.waitT=1;this.next(q);return;}
    if(q.click&&!q.p){g.taps.push('C');this.next(q);return;}
    if(q.hide){this.next(q);return;}
    if(q.answer){if(!g.heard.has('f8_choice')||g.queue.length||g.now)return;this.askT=(this.askT||0)+dt;if(this.askT>2.2){if(this.o.answer){this.ck=(this.ck||0)+1;g.taps.push('C');this.waitT=.6;if(this.ck<3)return;}this.next(q);}return;}
    if(q.follow){if(!this.o.answer){this.next(q);return;}if(m.room==='street'){this.next(q);return;}if(!L.lead&&!L.moving)return;const C=g.G.charlie;this.lag=L.moving?(this.lag||0)+dt:0;if(this.lag<.35)return;this.walk({x:C.x+(C.z>-31?.0:0),z:C.z+.9},dt,k,true);return;}
    if(q.wait&&!q.p){this.waitT=q.wait*this.o.pause;this.next(q);return;}
    const p={x:q.p[0],z:q.p[1]};
    if(hyp(p.x-m.x,p.z-m.z)<.55){if(q.click){for(let i=0;i<q.click;i++)g.wait(.3+i*.7).then(()=>g.taps.push('C'),()=>{});}this.waitT=(q.wait||rnd(.2,1.2))*this.o.pause+(q.click||0)*.7;this.next(q);return;}
    this.walk(p,dt,k,q.near);
  }
  pick(t,near){ // the way to throw that takes them furthest from where you want to go
    const w=this.g.w,m=w.me;let best=0,bs=-9;for(let i=0;i<8;i++){const h=i*Math.PI/4;let x=m.x,z=m.z;for(let d=0;d<11;d+=.4){const a=x+Math.sin(h)*.4,b=z-Math.cos(h)*.4;if(!w.free(a,b,.12))break;x=a;z=b;}
      const s=hyp(x-t.x,z-t.z)*.6+hyp(x-m.x,z-m.z)-(w.floorAt(x,z)==='soft'?9:0)-Math.max(0,hyp(x-near.x,z-near.z)-13)*2;if(s>bs){bs=s;best=h;}}
    return {h:best};}
  next(q){this.plan.shift();this.way=null;this.tries=0;}
  exposed(){const g=this.g,C=g.G.charlie,m=g.w.me;return C.room===m.room&&!g.w.blocked(C,m)&&hyp(C.x-m.x,C.z-m.z)<11;}
  walk(p,dt,k,bold){
    const g=this.g,w=g.w,m=w.me;
    // Is it a good moment? People judge it by ear, roughly.
    this.judge=(this.judge||0)-dt;
    if(this.judge<=0){this.judge=rnd(.22,.42);this.slipped=world.rand()<this.o.slip*.22;
      const a=w.audible(w.stepLoud()*this.o.care*(this.going?.94:1.08)),sus=Math.max(0,...w.guards.filter(q=>!q.off).map(q=>q.sus));
      let go=a<1||sus<.05&&a<1.25&&w.guards.some(q=>q.state!=='alert')&&world.rand()<.10||this.slipped;
      if(g.L.def.id===5){const b=g.masks.bell;go=b.level>.45&&(L_left(g)>0||g.L.next>4.4)||a<.8||this.slipped&&world.rand()<.4;}
      if(g.L.def.id===2&&w.masks[m.z<-46?1:0].on===false&&a>.85&&!this.slipped)go=false;
      if(g.L.def.id===8&&!g.G.charlie.off){const C=g.G.charlie,d=hyp(C.x-m.x,C.z-m.z);go=a<1||d>7.5||this.exposed()&&d>3;}
      if(bold&&g.L.def.id===11)go=true;
      if(this.o.deaf)go=true;
      if(!go&&this.going)this.waitT=0;
      this.going=go;if(!go)this.idle=(this.idle||0);
    }
    if(!this.going){this.idle=(this.idle||0)+dt;
      if(this.idle>9&&w.stones&&g.L.def.id!==8&&!g.stone&&g.t>(this.thrown||0)+10){const near=w.guards.filter(q=>!q.off&&!q.deaf).sort((a,b)=>hyp(a.x-m.x,a.z-m.z)-hyp(b.x-m.x,b.z-m.z))[0];if(near&&hyp(near.x-m.x,near.z-m.z)<16){this.thrown=g.t;this.idle=0;const t=this.way?.[0]||p,s=this.turnTo(t.x,t.z);this.aim=this.pick(t,near);}}
      if(this.idle>6&&this.last&&g.L.def.id===10&&!w.masks.some(k=>k.level)&&w.guards.every(q=>q.off||q.state==='patrol'||q.state==='post')&&(this.redo||0)<g.t){this.redo=g.t+30;const r=w.route(m,{x:this.last.p[0],z:this.last.p[1]});if(r.length){this.plan.unshift({p:this.last.p},{use:this.last.use});this.way=null;this.idle=0;this.going=true;}}
      if(this.idle>28){this.going=true;this.judge=1.2;this.idle=0;}
      if(this.idle>2&&m.air>.6&&g.t%7<3)k.Z=true;return;}
    this.idle=Math.max(0,(this.idle||0)-dt*2);
    this.re=(this.re||0)-dt;
    if(!this.way||!this.way.length||this.re<0){this.re=2.5;this.way=w.route(m,p);if(!this.way.length){this.lost=(this.lost||0)+1;if(this.lost>40){this.lost=0;this.plan.shift();}return;}this.lost=0;}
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
