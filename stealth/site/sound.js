/* Pitch Black: Hush. Plays the game's sounds through the acoustic world (pb3d/world.js).
   Nothing here sets a pan, a filter or an echo by hand for anything that happens in the world: it says
   where each sound is, and the world works out what reaches you. The wardens ask the same world about you.
   Only Finn in your ear, your heartbeat and the menus go round it. */
'use strict';
const Snd={};
{
const {clamp,hyp}=typeof W!=='undefined'?W:{},EAR=1.6;
/* What sounds all ways: steps, bells, drips, clocks, and whatever is dropped, thrown or knocked. The room gets their treble from every side. Never a mouth, a radio or a whistle, which point somewhere */
const ROUND=/^(st_|guard_leather|pass_shoe|pail|trolley|bell|drip|clock|slap|bolt_|lw_throw|glass|crunch|coat_down|pebble_pouch|bump|chain_handle)/;
class Mixer{
  constructor(ctx,clips,pb,o){Object.assign(this,{ctx,clips,pb,...o});this.srcs=new Set();this.zoom=0;this.focus=0;this.doors=[];}
  G(v=1,to){const g=this.ctx.createGain();g.gain.value=v;if(to)g.connect(to);return g;}
  // The place as the engine wants it: made once, so that what it worked out beforehand still counts when you get there.
  scene(world){
    if(world.asked)return world.asked;const S=world.scene(),m=world.me;
    // Holding your breath: what you face comes forward and the rest drops back.
    const own=S.rule;S.rule=(a,q,e)=>{own?.(a,q,e);const z=this.zoom;if(!z||!a.air||q.voice)return;const t=Math.atan2(q.x-m.x,-(q.z-m.z))-m.h,off=Math.abs(Math.atan2(Math.sin(t),Math.cos(t))),k=Math.exp(-Math.pow(off/.55,2));a.air.loss=a.air.loss.map(l=>l+z*(7-13*k));if(a.wall)a.wall.loss=a.wall.loss.map(l=>l+z*(7-11*k));};
    return world.asked={...S};
  }
  async prepare(world){const S=this.scene(world),r=world.L.rain;await this.pb.prepare?.(S);if(!r)return;
    // The rain on each thing it can fall on is made here too, one at a time, and not on the first step out of doors.
    const sp=new PBSpace.Space(S,1),on=new Set(),hard=r.hard??.5,thick=hard<.3?0:hard<.7?1:2;
    for(const q of sp.rooms){if(!q.open){if(q.top)on.add(q.top);continue;}if(q.dry)continue;if(q.open==='wood')on.add('leaves');for(let x=q.x[0]+.25;x<q.x[1];x+=.5)for(let z=q.z[0]+.25;z<q.z[1];z+=.5)on.add(sp.ground(x,z));}
    for(const p of sp.props)if(!p.dry)on.add(p.top||p.mat);
    for(const m of on){await new Promise(ok=>setTimeout(ok,0));PBRain.patter(this.pb.ctx,m,thick);}}
  // Out of one place, on the way to the next.
  async leave(f=.6){const on=[...this.srcs].filter(s=>s.loop);if(!on.length)return;for(const s of on)s.stop(f);this.rain?.stop(f);await new Promise(ok=>setTimeout(ok,f*600));}
  enter(world){
    for(const s of [...this.srcs])s.stop(.3);
    this.world=world;const S=this.scene(world),m=world.me;
    S.listener={x:m.x,z:m.z,h:m.h};this.pb.load(S);this.doors=world.doors.map(d=>d.ajar);this.under=0;this.pb.dive(0);
    // Rain falls on whatever is under the sky, and draws it: the walls, the kerb, a tin roof on a shed.
    const r=world.L.rain;this.rain?.stop(.4);this.rain=r?PBRain.fall(this.pb,{hard:r.hard??.5,g:r.g??1,cover:0}):null;this.rainG=r?.g??1;
  }
  play(n,o={}){
    /* Somebody upstairs is one sound over your head and down the stairs. Once you are up there too it is an ordinary sound in the room, and as you climb the one gives way to the other. */
    const w=this.world,f=o.follow,at=f||o;
    if(w?.L.over&&!o.flat&&!o.fix&&(f||!o.loop&&w.climb(at))&&(f&&o.loop||w.climb(w.me)<1)){
      const spot=()=>w.below(at),q=spot(),g=f&&{get x(){return spot().x;},get z(){return spot().z;},get facing(){return f.facing==null?undefined:f.facing+Math.PI*(w.climb(f)>.5?1:0);}};
      const s=new Src(this,n,{...o,upper:0}),t=new Src(this,n,{...o,x:q.x,z:q.z,follow:g||undefined,storey:q.storey,upper:1});s.twin=t;t.from=at;return s;}
    return new Src(this,n,o);
  }
  click(o){return this.pb.click(o);}
  /* The Listener's radio: one small set, whatever is playing on it. What is in here is inside the radio, the tuning, the static and its little speaker; once it leaves the speaker it is a sound in the room like any other.
     .to(piece) turns the dial. .fine is how well the station comes in, 0 to 1. */
  radio(o){
    const c=this.ctx,M=this,mk=(type,f,q)=>{const n=c.createBiquadFilter();n.type=type;n.frequency.value=f;if(q)n.Q.value=q;return n;};
    const out=this.G(1),lo=mk('highpass',260),hi=mk('lowpass',4600),box=mk('peaking',1100,.9),top=mk('peaking',2700,.9);box.gain.value=4;top.gain.value=5;hi.frequency.value=5200;const sq=c.createDynamicsCompressor();sq.threshold.value=-24;sq.ratio.value=3;sq.attack.value=.01;sq.release.value=.25;const mix=this.G(1.7),tone=mk('lowpass',4600),floor=mk('highpass',120),fade=this.G(1),hiss=this.G(0);
    tone.connect(floor);floor.connect(fade);fade.connect(mix);hiss.connect(mix);mix.connect(sq);sq.connect(lo);lo.connect(box);box.connect(top);top.connect(hi);hi.connect(out);
    const loop=(n,to,g=1)=>{const b=M.clips[n];if(!b)return null;const s=c.createBufferSource(),v=M.G(0,to);s.buffer=b;s.loop=true;s.connect(v);s.start(c.currentTime,W.rand()*b.duration*.8);v.gain.setTargetAtTime(g,c.currentTime,.12);return{s,v,end(){const t=c.currentTime;v.gain.setTargetAtTime(0,t,.08);s.stop(t+.6);}};};
    const st=loop('rad_static',hiss);let now=null,due=0,piece='',fine=1,wob=0;const R={
      connect(n){out.connect(n);},playbackRate:{value:1},start(){},stop(at){for(const q of[now,st])try{q?.s.stop(at);}catch{}},
      to(n){if(n===piece)return;const first=!piece;piece=n;now?.end();if(!first){const d=M.clips['rad_dial'+(W.rand()<.5?0:2)];if(d){const s=c.createBufferSource(),v=M.G(.9,mix);s.buffer=d;s.connect(v);s.start();}}
        now=null;if(first)now=loop('rad_'+n,tone);else due=c.currentTime+.75;},
      get fine(){return fine;},set fine(v){fine=v;},
      tick(dt){wob+=dt;const t=c.currentTime;if(due&&t>=due){due=0;now=loop('rad_'+piece,tone);}const bad=1-fine;tone.frequency.setTargetAtTime(700*Math.pow(6.6,Math.min(1,fine*1.15)),t,.3);floor.frequency.setTargetAtTime(120+420*bad,t,.3);
        fade.gain.setTargetAtTime(1-bad*(.25+.3*(.5+.5*Math.sin(wob*.9)*Math.sin(wob*.37+1))),t,.2);hiss.gain.setTargetAtTime(.02+.2*bad*bad+.05*bad*(.5+.5*Math.sin(wob*.53)),t,.3);}};
    const s=this.play('radio',{...o,node:R,loop:true});s.set=R;return s;
  }
  /* Wax in your ears: everything reaches you, and nothing gets in. It comes out one ear at a time. */
  wax(on,ear){
    const c=this.ctx,t=c.currentTime;
    if(on){const sp=c.createChannelSplitter(2),mg=c.createChannelMerger(2);this.plug=[0,1].map(i=>{const a=c.createBiquadFilter(),b=c.createBiquadFilter(),g=this.G(.62);for(const q of[a,b]){q.type='lowpass';q.frequency.value=230;q.Q.value=.4;}sp.connect(a,i);a.connect(b);b.connect(g);g.connect(mg,0,i);return{a,b,g};});this.fader.disconnect();this.fader.connect(sp);mg.connect(this.lim);return;}
    const p=this.plug?.[ear];if(!p)return;for(const q of[p.a,p.b]){q.frequency.setValueAtTime(230,t);q.frequency.exponentialRampToValueAtTime(21000,t+.5);q.Q.setTargetAtTime(-3,t,.1);}p.g.gain.setTargetAtTime(1,t,.15);
  }
  unplug(){if(this.plug){this.plug=null;this.fader.disconnect();this.fader.connect(this.lim);}}
  frame(dt,talking,others){
    const w=this.world;if(!w)return;const t=this.ctx.currentTime,m=w.me;
    this.zoom+=clamp((this.zoomOn?1:0)-this.zoom,-dt*4,dt*3);this.focus+=clamp(+talking-this.focus,-dt*1.6,dt*6);
    // While people talk to each other, everything that drones gives them room.
    const room=(this.room??1)+clamp((others===2?.2:others?.42:1)-(this.room??1),-dt*2,dt*.8);if(room!==this.room){this.room=room;if(this.rain)this.rain.g=this.rainG*room;for(const s of this.srcs)if(s.loop&&!s.flat)s.level=s.level;}
    const duck=1-.76*this.focus;if(Math.abs(duck-(this.ducked??1))>.005){this.ducked=duck;this.sum.gain.setTargetAtTime(duck,t,.05);}
    w.doors.forEach((d,i)=>{if(d.kind!=='curtain'&&d.ajar!==this.doors[i]&&(Math.abs(d.ajar-this.doors[i])>.04||d.ajar===0||d.ajar===1)){const far=Math.abs(d.ajar-this.doors[i]);this.doors[i]=d.ajar;this.pb.door('d'+i,d.ajar,far>.5?.5:.12);}});
    if((m.under||0)!==this.under){this.under=m.under||0;this.pb.dive(this.under);}
    this.pb.listener(m.x,m.z,m.h);for(const s of this.srcs)s.follow_();this.pb.frame(dt);
  }
}
class Src{
  constructor(M,n,o){
    Object.assign(this,{n,x:0,z:0,y:0,g:1,ref:3,wet:.6,rate:1,loop:false},o);this.M=M;this._level=o.level??1;this.at=undefined;const sh=this.share();this.shared=sh;
    const ctx=M.ctx,b=o.node?{duration:1e6}:M.clips[n];if(!b){this.dur=0;this.dead=true;if(!n.startsWith('v:'))(M.missing||=new Set()).add(n);return;}
    this.dur=b.duration/this.rate;const s=this.s=o.node||ctx.createBufferSource();if(!o.node)s.buffer=b;s.playbackRate.value=this.rate;let node=s;
    if(this.loop){s.loop=true;const l=b.loop||b.duration;if(l<b.duration-.02){s.loopStart=.12;s.loopEnd=.12+l;}}
    for(const [f,type] of [[this.hp,'highpass'],[this.cut,'lowpass']])if(f){const q=ctx.createBiquadFilter();q.type=type;q.frequency.value=f;node.connect(q);node=q;}
    const at=ctx.currentTime+(o.delay||0),off=this.loop?W.rand()*(b.loop||b.duration)*.9:(o.offset||0);
    if(this.flat){this.vol=M.G(this.g,M.direct);node.connect(this.vol);}
    else{
      const near=Math.max(1,this.ref*.55),say=!!o.voice,p={x:this.x,z:this.z,y:EAR+this.y,g:this.g*.8*this._level*sh,ref:near,wet:this.wet,plain:say&&(o.maxOcc??.8)<.85&&o.plain!==false,voice:say,under:o.under,round:o.round??ROUND.test(this.n),echo:o.echo??1,hum:o.hum,answered:o.answered,guide:!!o.guide,width:o.width||0,travel:o.travel||0,...(b.sampleRate?{clip:b,rate:this.rate||o.rate||1,delay:o.delay||0,offset:off,loop:!!this.loop}:{}),...(o.clear?{clear:o.clear}:{}),...(o.storey?{storey:o.storey,impact:o.impact}:{})};
      const tap=M.G(1);node.connect(tap);node=tap;
      if(this.fix)this.e=M.pb.mine(node,{...p,ref:1,x:this.x,y:this.y,z:this.z,g:this.g*.62});
      else{if(this.follow){p.x=this.follow.x;p.z=this.follow.z;if((say||this.facing)&&this.follow.facing!=null){p.follow=this.follow;p.facing='follow';p.turned=this.turned??(say?.35:1);}}this.e=M.pb.play(node,p);}
      if(this.fadeIn&&this.loop){this.e.level.gain.value=0;this.e.volume(this.g*.8*this._level,this.fadeIn);}
    }
    M.srcs.add(this);s.onended=()=>{this.dead=this.done=true;M.srcs.delete(this);this.e?.end();this.vol?.disconnect();};s.start(at,off);
  }
  share(){if(this.upper===undefined)return 1;const c=this.M.world.climb(this.M.world.me);return this.upper?Math.cos(c*Math.PI/2):Math.sin(c*Math.PI/2);}
  get level(){return this._level;}
  set level(v){const at=v*(this.loop?this.M?.room??1:1)*this.share();if(this.twin)this.twin.level=v;if(v&&Math.abs(at-(this.at??-1))<.004||!v&&!this.at&&this.at!==undefined)return;this._level=v;this.at=at;if(!this.dead)this.e?.volume(this.g*.8*at,.1);}
  get d(){const m=this.M.world.me;return this.fix?0:hyp(this.x-m.x,this.z-m.z);}
  follow_(){const f=this.follow;if(this.upper!==undefined&&this.e){if(this.from)this.e.storey=this.M.world.below(this.from).storey;const k=this.share();if(Math.abs(k-(this.shared??-1))>.01){this.shared=k;const v=this._level;this.at=undefined;this.level=v;}}if(f){this.x=f.x;this.z=f.z;}if(this.e&&!this.fix){this.e.x=this.x;this.e.z=this.z;}}
  stop(f=.08){this.twin?.stop(f);if(this.dead||this.stopping)return;this.stopping=true;const t=this.M.ctx.currentTime,g=(this.e?.level||this.vol).gain;g.cancelScheduledValues(t);g.setTargetAtTime(0,t,f/3);try{this.s.stop(t+f*1.7+.02);}catch{}this.dead=true;this.M.srcs.delete(this);}
}
/* The way out to your ears: a little gluing, then a ceiling nothing goes through. */
async function create(ctx,clips,o={}){
  const c=ctx.createDynamicsCompressor();c.threshold.value=-15;c.ratio.value=3.5;c.attack.value=.005;c.release.value=.2;
  const lim=ctx.createWaveShaper(),k=new Float32Array(2049);for(let i=0;i<2049;i++){const x=i/1024-1,a=Math.abs(x);k[i]=.84*Math.sign(x)*(a<.6?a:.6+.36*Math.tanh((a-.6)/.36));}lim.curve=k;
  const g=(v,to)=>{const n=ctx.createGain();n.gain.value=v;n.connect(to);return n;};
  lim.connect(o.to||ctx.destination);const fader=g(1,lim),master=g(o.volume??.9,fader);c.connect(master);const sum=g(1,c),direct=g(1,c),world=g(o.gain??1,sum);
  // How each room answers, traced from what it is made of. Without the file the engine works it out as before
  if(PBWorld.echoes&&!Snd.echoes)Snd.echoes=PBWorld.echoes('pb3d/echoes-listener').catch(()=>[]);Snd.traced=await Snd.echoes;
  const pb=await PBWorld.create(ctx,{out:world,flat:direct,push:1});
  return new Mixer(ctx,clips,pb,{sum,direct,master,fader,lim});
}
Object.assign(Snd,{create,Mixer,Src});
}
