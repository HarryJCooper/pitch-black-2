/* Pitch Black: Hush. How the world sounds from where you stand.
   Every room has its own echo, which keeps ringing in that room when you leave it and is then
   heard through the doorway. Sounds bend round corners and lose their top as they do. All of it
   is pushed further than real life, so a wall, a door or a new room can never be missed. */
'use strict';
const Snd={};
{
const {clamp,hyp}=typeof W!=='undefined'?W:{};
/* t: seconds to die away for low, middle and high. early: first echoes [ms, level].
   wet: how much of the room you hear. tone: colour. comb: a ringing pitch, for metal. */
const ROOMS={
  rubble:{t:[.35,.3,.15],early:[[7,.5],[12,.4]],wet:.5,low:.8,mid:1,high:.4},
  hall:{t:[2.4,2.0,.9],early:[[19,.5],[34,.45],[52,.35],[81,.25]],wet:.85,low:1.1,mid:1,high:.5},
  stair:{t:[1.5,1.5,1.1],early:[[11,.6],[17,.5],[29,.5],[41,.4]],wet:.9,low:.7,mid:1,high:.8},
  tunnel:{t:[2.8,1.9,.7],early:[[9,.6],[18,.55],[27,.5],[36,.45],[45,.4],[54,.35],[63,.3]],wet:1.15,low:1.5,mid:.9,high:.3},
  cistern:{t:[4.6,4.4,2.0],early:[[31,.4],[58,.45],[97,.4],[141,.3]],wet:1.25,low:1.2,mid:1.1,high:.5},
  pipe:{t:[1.1,1.5,1.2],early:[[5,.7],[10,.65],[15,.6],[20,.55],[25,.5],[30,.45]],wet:1.35,low:.5,mid:1.4,high:.8,comb:196},
  tile:{t:[1.2,2.1,2.4],early:[[8,.6],[14,.55],[23,.5],[31,.45],[44,.4]],wet:1.2,low:.35,mid:1,high:1.5},
  cloth:{t:[.09,.07,.04],early:[],wet:.10,low:1,mid:.6,high:.2},
  boiler:{t:[1.5,.7,.25],early:[[6,.5],[13,.4]],wet:.7,low:2,mid:.7,high:.2},
  nave:{t:[6.6,6.2,2.6],early:[[43,.3],[71,.3],[118,.3],[163,.25]],wet:1.35,low:1.2,mid:1,high:.5},
  chapel:{t:[.35,.25,.12],early:[[4,.6],[7,.45]],wet:.4,low:1.3,mid:.9,high:.2},
  dome:{t:[4.2,4.2,2.8],early:[[70,.7],[140,.55],[210,.42],[280,.3],[350,.2]],wet:1.2,low:.7,mid:1.1,high:.9},
  archive:{t:[.25,.18,.08],early:[[6,.35]],wet:.28,low:1.2,mid:.7,high:.15},
  works:{t:[1.0,1.5,1.4],early:[[13,.6],[22,.5],[37,.5],[49,.4]],wet:1.05,low:1,mid:1,high:1,comb:131},
  marble:{t:[3.0,4.4,3.6],early:[[21,.5],[38,.5],[62,.4],[95,.3]],wet:1.3,low:.5,mid:1,high:1.2},
  street:{t:[.3,.25,.2],early:[[180,.28],[290,.16]],wet:.35,low:.8,mid:.8,high:.7}
};
function impulse(ctx,name){
  const R=ROOMS[name],sr=ctx.sampleRate,n=Math.ceil((Math.max(...R.t)*1.05+.05+(R.early.at(-1)?.[0]||0)/1000)*sr),b=ctx.createBuffer(2,n,sr);
  let s=2166136261;for(const c of name)s=Math.imul(s^c.charCodeAt(0),16777619)>>>0;
  const rand=()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/2147483648-1;};
  const a1=Math.exp(-2*Math.PI*380/sr),a2=Math.exp(-2*Math.PI*3000/sr),pre=((R.early[1]?.[0]||4)/1000*sr)|0;
  let energy=0;
  for(let ch=0;ch<2;ch++){
    const d=b.getChannelData(ch);let l=0,m=0;const k=R.t.map(t=>Math.exp(-6.91/(t*sr)));let e=[1,1,1];
    const cp=R.comb?Math.round(sr/R.comb*(ch?1.006:1)):0;
    for(let i=pre;i<n;i++){
      const w=rand();l=l*a1+(1-a1)*w;m=m*a2+(1-a2)*w;
      const up=Math.min(1,(i-pre)/(.012*sr));
      let v=(l*4.4*R.low*e[0]+(m-l)*1.7*R.mid*e[1]+(w-m)*.75*R.high*e[2])*up;
      if(cp&&i>=cp)v+=d[i-cp]*.62;
      d[i]=v;e[0]*=k[0];e[1]*=k[1];e[2]*=k[2];
    }
    R.early.forEach(([ms,g],q)=>{const i=(ms/1000*sr+(ch===q%2?0:.00032*sr))|0,gg=g*(ch===q%2?1:.62)*3.2;for(let j=0;j<14&&i+j<n;j++)d[i+j]+=gg*Math.exp(-j/3)*(j%2?-.5:1);});
    for(let i=0;i<n;i++)energy+=d[i]*d[i];
  }
  const g=1/Math.sqrt(energy/2)*(.55+.18*Math.min(4,R.t[1]));
  for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<n;i++)d[i]*=g;}
  return b;
}
class Mixer{
  constructor(ctx,clips,opts={}){
    this.ctx=ctx;this.clips=clips;this.srcs=new Set();this.zoom=0;this.focus=0;this.warm=opts.model||'HRTF';this.irs=opts.irs||(opts.irs={});
    const G=(v=1,to)=>{const g=ctx.createGain();g.gain.value=v;if(to)g.connect(to);return g;};this.G=G;
    const comp=ctx.createDynamicsCompressor();comp.threshold.value=-15;comp.ratio.value=4;comp.attack.value=.005;comp.release.value=.2;
    const lim=ctx.createWaveShaper(),c=new Float32Array(2049);for(let i=0;i<2049;i++){const x=i/1024-1,a=Math.abs(x);c[i]=.84*Math.sign(x)*(a<.6?a:.6+.36*Math.tanh((a-.6)/.36));}lim.curve=c;
    this.master=G(opts.volume??.9);this.fader=G(1);this.sum=G(1,comp);comp.connect(this.master);this.master.connect(this.fader);this.fader.connect(lim);lim.connect(opts.to||ctx.destination);this.end=lim;
    this.amb=G(1,this.sum);this.key=G(1,this.sum);this.self=G(1,this.sum);this.direct=G(1,this.sum);this.wet=G(1,this.sum);
    this.rooms={};this.pos=0;
  }
  set(p,v,tc=.04){const o=p._v;if(o!==undefined&&Math.abs(o-v)<=Math.max(2e-4,Math.abs(v)*.004))return;p._v=v;p.setTargetAtTime(v,this.ctx.currentTime,tc);}
  panner(x=0,y=0,z=-1){const p=this.ctx.createPanner();p.panningModel=this.warm;p.distanceModel='linear';p.rolloffFactor=0;p.refDistance=1;p.maxDistance=1e4;this.aim(p,x,y,z,true);return p;}
  aim(p,x,y,z,now){
    const l=hyp(hyp(x,z),y);if(l<.35){const k=l>1e-3?.35/l:0;x*=k;y*=k;z=k?z*k:-.35;}
    if(!p.positionX){p.setPosition(x,y,z);return;}
    if(now){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z;p.positionX._v=x;p.positionY._v=y;p.positionZ._v=z;}
    else{this.set(p.positionX,x,.03);this.set(p.positionY,y,.03);this.set(p.positionZ,z,.03);}
  }
  enter(world){ // build the echoes of a level
    for(const s of [...this.srcs])s.stop(.3);
    for(const k in this.rooms){const r=this.rooms[k];this.set(r.near.gain,0,.3);this.set(r.far.gain,0,.3);}
    this.old=this.rooms;const old=this.old;if(!this.offline)setTimeout(()=>{for(const k in old)for(const n of old[k].all)try{n.disconnect();}catch{}},2500);
    this.world=world;this.rooms={};
    for(const k in world.rooms){
      const name=world.rooms[k].rev,ctx=this.ctx,buffer=this.irs[name+ctx.sampleRate]||=impulse(ctx,name),R=ROOMS[name];
      const input=this.G(1),cv=ctx.createConvolver();cv.normalize=false;cv.buffer=buffer;input.connect(cv);
      const near=this.G(0,this.wet),level=this.G(R.wet);cv.connect(level);level.connect(near);
      const mono=this.G(1);mono.channelCount=1;mono.channelCountMode='explicit';const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2000;lp.Q.value=.4;
      const far=this.G(0),pan=this.panner();level.connect(mono);mono.connect(lp);lp.connect(far);far.connect(pan);pan.connect(this.wet);
      this.rooms[k]={input,near,far,lp,pan,all:[input,cv,near,level,mono,lp,far,pan]};
    }
    this.place(true);
  }
  head(x,z){const m=this.world.me,dx=x-m.x,dz=z-m.z,c=Math.cos(m.h),s=Math.sin(m.h);return {x:dx*c+dz*s,z:-(dx*s-dz*c)};}
  place(now){
    const w=this.world;if(!w)return;const m=w.me;
    for(const k in this.rooms){
      const r=this.rooms[k];
      if(k===m.room){this.set(r.near.gain,1,.09);this.set(r.far.gain,0,.09);continue;}
      const q=w.rooms[k],c={x:clamp(m.x,q.x[0]+.6,q.x[1]-.6),z:clamp(m.z,q.z[0]+.6,q.z[1]-.6),room:k},p=w.path(c,m);
      const h=this.head(p.x,p.z);this.aim(r.pan,h.x,0,h.z,now);
      this.set(r.near.gain,0,.09);this.set(r.far.gain,p.shut>1?0:1.15*(1-.6*p.occ)*Math.pow(.4,p.shut)/(1+p.d*.10),.09);this.set(r.lp.frequency,7000*Math.pow(.05,p.occ),.09);
    }
    for(const s of this.srcs)s.place(now);
  }
  play(n,o={}){return new Src(this,n,o);}
  frame(dt,talking){
    const z=this.zoomOn?1:0;this.zoom+=clamp(z-this.zoom,-dt*4,dt*3);this.focus+=clamp((talking?1:0)-this.focus,-dt*1.6,dt*5);
    this.set(this.amb.gain,(1-.55*this.zoom)*(1-.5*this.focus),.06);this.set(this.wet.gain,(1-.35*this.zoom)*(1-.3*this.focus),.06);this.set(this.self.gain,1-.4*this.zoom,.06);
    this.place(false);
  }
}
class Src{
  constructor(M,n,o){
    Object.assign(this,{n,x:0,z:0,y:0,g:1,ref:3,wet:.5,rate:1,bus:'key',room:null,loop:false,maxOcc:1},o);this.M=M;
    const ctx=M.ctx,b=M.clips[n];if(!b){this.dur=0;this.dead=true;if(typeof n==='string'&&!n.startsWith('v:'))(M.missing||=new Set()).add(n);return;}
    this.dur=b.duration/this.rate;const at=ctx.currentTime+(o.delay||0),s=this.s=ctx.createBufferSource();s.buffer=b;s.playbackRate.value=this.rate;
    if(this.loop){s.loop=true;const l=b.loop||b.duration;if(l<b.duration-.02){s.loopStart=.12;s.loopEnd=.12+l;}}
    this.vol=ctx.createGain();let node=s;
    if(this.hp){const f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=this.hp;node.connect(f);node=f;}
    if(this.cut){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=this.cut;node.connect(f);node=f;}
    if(this.flat){ // in your own head: no direction at all
      this.vol.gain.value=this.g;node.connect(this.vol);this.vol.connect(M[this.bus]);
      if(this.wet&&M.world){this.send=M.G(this.wet*this.g);node.connect(this.send);this.send.connect(M.rooms[M.world.me.room]?.input||M.wet);}
    }else{
      this.lp=ctx.createBiquadFilter();this.lp.type='lowpass';this.lp.Q.value=.3;this.lp2=ctx.createBiquadFilter();this.lp2.type='lowpass';this.lp2.Q.value=.3;
      this.pan=M.panner();node.connect(this.lp);this.lp.connect(this.lp2);this.lp2.connect(this.vol);this.vol.connect(this.pan);this.pan.connect(M[this.bus]);
      this.send=M.G(0);this.leak=M.G(0);node.connect(this.send);this.lp2.connect(this.leak);this.place(true);
    }
    M.srcs.add(this);s.onended=()=>this.end();
    const off=this.loop&&!o.sync?W.rand()*(b.loop||b.duration)*.9:(o.offset||0);s.start(at,off);
    if(this.fadeIn){const g=this.vol.gain;this.in=0;}
  }
  place(now){
    if(!this.pan||this.dead)return;const M=this.M,w=M.world;if(!w)return;const m=w.me;let x,z,d,occ=0,shut=0,room;
    if(this.follow){this.x=this.follow.x;this.z=this.follow.z;this.room=this.follow.room;}
    if(this.fix){x=this.x;z=this.z;d=hyp(x,z);room=m.room;}
    else{
      room=this.room||(this.room=w.roomAt(this.x,this.z,this.room))||m.room;
      const p=w.path({x:this.x,z:this.z,room},m);occ=Math.min(this.maxOcc,p.occ);shut=p.shut;d=p.d;const h=M.head(p.x,p.z);x=h.x;z=h.z;
      // Glide between the straight line and the way round the corner.
      if(!now&&this.lx!==undefined){const l=hyp(this.lx,this.lz)||1,n=hyp(x,z)||1;if((this.lx*x+this.lz*z)/(l*n)<.94){x=this.lx+(x-this.lx)*.3;z=this.lz+(z-this.lz)*.3;}}
      this.lx=x;this.lz=z;
      const F=w.L.foci;
      if(F&&room===F.room&&m.room===F.room)for(const [a,b] of [[F.a,F.b],[F.b,F.a]]){
        const k=clamp(1.6-hyp(this.x-a.x,this.z-a.z)/2.4,0,1)*clamp(1.7-hyp(m.x-b.x,m.z-b.z)/2.0,0,1);
        if(k>.02){const h=M.head(b.x+(b.x-a.x)*.05,b.z+(b.z-a.z)*.05),l=hyp(h.x,h.z)||1;x+=(h.x/l*1.1-x)*k;z+=(h.z/l*1.1-z)*k;d+=(1.1-d)*k;occ*=1-k;this.gather=k;}
      }
    }
    this.d=d;this.occ=occ;
    let g=this.g*(this.level??1)*this.ref/(this.ref+Math.max(0,d-1))*(1-.72*occ)*Math.pow(.62,shut);
    const a=Math.abs(Math.atan2(x,-z)),back=clamp((a-1.5)/1.4,0,1);
    let f=19000/(1+d*.03)*Math.pow(.021,occ)*(1-.35*back);
    if(this.fadeIn){this.in=Math.min(1,(this.in||0)+.033/this.fadeIn);g*=this.in;}
    if(M.zoom&&!this.fix&&!this.voice){const beam=Math.exp(-Math.pow(a/.5,2));g*=(1-M.zoom)+M.zoom*(.4+1.9*beam);}
    f=clamp(f,150,20000);const t=now?.001:.045;
    if(now){this.vol.gain.value=g;this.vol.gain._v=g;this.lp.frequency.value=f;this.lp.frequency._v=f;this.lp2.frequency.value=f*1.3>20000?20000:f*1.3;}
    else{M.set(this.vol.gain,g,t);M.set(this.lp.frequency,f,t);M.set(this.lp2.frequency,Math.min(20000,f*1.3),t);}
    M.aim(this.pan,x,this.y,z,now);
    if(room!==this.into){this.into=room;try{this.send.disconnect();}catch{}const r=M.rooms[room];if(r)this.send.connect(r.input);}
    if(m.room!==this.leaks){this.leaks=m.room;try{this.leak.disconnect();}catch{}const r=M.rooms[m.room];if(r&&m.room!==room)this.leak.connect(r.input);else if(r)this.leak.connect(r.input);}
    const wet=this.wet*this.g*(this.level??1)*(this.fadeIn?this.in:1),far=clamp(.45+d/14,.45,1.5)*this.ref/(this.ref+Math.max(0,d-1)*.55);
    if(now){this.send.gain.value=wet*far;this.send.gain._v=wet*far;const l=m.room===room?0:wet*.5*(1-occ)/(1+d*.12);this.leak.gain.value=l;this.leak.gain._v=l;}
    else{M.set(this.send.gain,wet*far,t);M.set(this.leak.gain,m.room===room?0:wet*.5*(1-occ)/(1+d*.12),t);}
  }
  stop(f=.08){if(this.dead||this.stopping)return;this.stopping=true;const t=this.M.ctx.currentTime;for(const n of [this.vol,this.send,this.leak])if(n){n.gain.cancelScheduledValues(t);n.gain.setTargetAtTime(0,t,f/3);}try{this.s.stop(t+f*1.7+.02);}catch{}this.dead=true;this.M.srcs.delete(this);}
  end(){this.dead=true;this.done=true;this.M.srcs.delete(this);for(const n of [this.s,this.lp,this.lp2,this.vol,this.pan,this.send,this.leak])try{n?.disconnect();}catch{}}
}
Object.assign(Snd,{Mixer,Src,ROOMS,impulse});
}
