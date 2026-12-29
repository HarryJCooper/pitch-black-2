/* Rain that draws the place. Every surface under the sky sounds like what it is, from where it is, so a listener can hear the path, the hedge, the car and the roof overhead without anything being put there by hand.
   WORLD.md, "Rain", says how to use it. Load it after world.js.
   What each surface sounds like was measured on recordings of real rain (realism/rain.py). The sounds are made here: nothing is sampled. */
'use strict';
const PBRain=(()=>{
  /* like: how rain on it is spread over octaves from 125 Hz to 16 kHz, dB beside 1 kHz. loud: dB beside stone. in: dB lost on the way to somebody under a roof of it. tail: how long one drop lasts, ms. jump: how much one drop differs from the next, dB. ring: notes it rings at, and for how long, ms. */
  const S={
    stone:{like:[-12,-7,-3,0,1,-1,-4,-12],loud:0,in:40,tail:1.5,jump:6},
    leaves:{like:[-14,-8,-4,0,2,2,-2,-10],loud:3,in:8,tail:3,jump:4},
    earth:{like:[-10,-5,-2,0,-2,-6,-10,-17],loud:-7,in:40,tail:3,jump:4},
    grit:{like:[-14,-8,-4,0,2,1,-2,-9],loud:-1,in:40,tail:1.5,jump:5},
    wood:{like:[-7,-2,0,0,1,-1,-6,-13],loud:3,in:8,tail:5,jump:5,ring:[[190,9],[430,6],[820,4]]},
    metal:{like:[-9,-4,-1,0,0,-4,-10,-16],loud:7,in:0,tail:7,jump:7,ring:[[410,45],[930,34],[1720,22],[2850,14]]},
    glass:{like:[-6,-1,1,0,-4,-6,-10,-16],loud:5,in:3,tail:4,jump:7,ring:[[620,14],[1450,9]]},
    cloth:{like:[-10,-6,-2,0,-2,-5,-8,-16],loud:5,in:1,tail:5,jump:6},
    water:{like:[-16,-11,-5,0,4,8,10,6],loud:4,in:40,tail:1,jump:7,bubble:1}};
  Object.assign(S,{brick:S.stone,concrete:S.stone,tile:{...S.stone,in:12,loud:3},plaster:S.stone,carpet:S.earth,books:S.earth});
  const db=v=>Math.pow(10,v/20),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),N=1<<18,WAYS=8,FAR=11,MOST=10,made=new WeakMap();
  const lot=s=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
    for(let l=2;l<=n;l<<=1){const h=l>>1,wr=new Float64Array(h),wi=new Float64Array(h);for(let k=0;k<h;k++){wr[k]=Math.cos(-2*Math.PI*k/l);wi[k]=Math.sin(-2*Math.PI*k/l)}for(let i=0;i<n;i+=l)for(let k=0;k<h;k++){const a=i+k,b=a+h,x=re[b]*wr[k]-im[b]*wi[k],y=re[b]*wi[k]+im[b]*wr[k];re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}}
  /* drops on one surface. thick 0, 1, 2: a few drops, steady, a downpour. The many far off are a loop of five and a half seconds. The few that land close would give the loop away, so they come in handfuls of a third of a second, dealt out in no order as the rain goes on */
  const HAND=.3,ROOM=.03,SLOT=.52;
  function patter(ctx,mat,thick){let r;const g=brew(ctx,mat,thick);while(!(r=g.next()).done);return r.value}
  /* the same a piece at a time, so whoever makes them ahead can let go of the page in between */
  function* brew(ctx,mat,thick){let all=made.get(ctx);if(!all)made.set(ctx,all={});const s=S[mat]||S.stone,id=(Object.keys(S).find(k=>S[k]===s)||'stone')+thick;if(all[id])return all[id];
    const sr=ctx.sampleRate,re=new Float64Array(N),im=new Float64Array(N),hands=Math.floor(N/sr/SLOT),R=lot(id.length*7919+id.charCodeAt(0)*104729+id.charCodeAt(1)*131+thick),G=()=>Math.sqrt(-2*Math.log(R()+1e-12))*Math.cos(2*Math.PI*R()),secs=N/sr;
    const drops=function*(re,rate,g,jump,close){let t0=performance.now();for(let k=Math.round(rate*(close?hands*HAND:secs));k--;){if(!(k&15)&&performance.now()-t0>8){yield;t0=performance.now()}const at=Math.floor((close?(Math.floor(R()*hands)*SLOT+ROOM+R()*HAND)*sr:R()*N)),a=g*db(jump*G()),tau=s.tail*(.6+.8*R())*sr/1000,n=Math.ceil(tau*5);
        const q=Math.exp(-1/tau);for(let i=0,j=at,v=a;i<n;i++){re[j]+=v*(R()*2-1);v*=q;if(++j>=N)j=0}
        if(s.ring&&R()<(g<1&&thick===2?.2:.7))for(const [f0,ms] of s.ring){const f=f0*(.93+.14*R()),t=ms*sr/1000,b=a*.55*R(),m=Math.ceil(t*4);const w=2*Math.PI*f/sr,q=Math.exp(-1/t),c=2*q*Math.cos(w),qq=q*q;let u=0,v=b*q*Math.sin(w);for(let i=1,j=at;i<m;i++){if(++j>=N)j-=N;re[j]+=v;const y=c*v-qq*u;u=v;v=y}}
        if(s.bubble&&R()<.5){const f=1400*Math.pow(6,R()),t=(4+22*R()*1400/f)*sr/1000,m=Math.ceil(t*5),b=a*1.1;let ph=0;for(let i=0;i<m;i++){ph+=2*Math.PI*f*(1+.12*i/m)/sr;re[(at+80+i)%N]+=b*Math.sin(ph)*Math.exp(-i/t)}}}};
    yield* drops(im,[14,45,110][thick],1,s.jump,true);yield;yield* drops(re,[160,700,2200][thick],.22,s.jump*.6); /* the few that land close, and the many further off: two real sounds can share one transform */
    yield;fft(re,im);yield;const O=[125,250,500,1000,2000,4000,8000,16000],bin=sr/N,have=O.map(f=>{let e=0;const a=Math.ceil(f/1.414/bin),z=Math.min(N/2-1,Math.floor(f*1.414/bin));for(let i=a;i<z;i++)e+=re[i]**2+im[i]**2+re[N-i]**2+im[N-i]**2;return 10*Math.log10(e+1e-20)});
    const gain=O.map((_,j)=>s.like[j]-(have[j]-have[3]));for(let i=0;i<=N/2;i++){const u=clamp(Math.log2(Math.max(1,i*bin)/125),-3,7),j=clamp(Math.floor(u),0,6),t=u-j,g=db(clamp(u<0?gain[0]+12*u:gain[j]+(gain[j+1]-gain[j])*Math.min(1,t),-60,40))*(i*bin<30?0:1);re[i]*=g;im[i]*=-g;if(i&&i<N/2){re[N-i]*=g;im[N-i]*=-g}}
    yield;fft(re,im);yield;let e=0;const thinner=hands*HAND/secs;for(let i=0;i<N;i++)e+=re[i]**2+im[i]**2/thinner;const k=.1/Math.sqrt(e/N),make=(v,sign)=>{const b=ctx.createBuffer(1,N,sr),d=b.getChannelData(0);for(let i=0;i<N;i++)d[i]=.3*Math.tanh(sign*v[i]*k/.3);return b};
    const far=make(re,1);yield;return all[id]={far,close:make(im,-1),hands}}
  const thickOf=h=>h<.3?0:h<.7?1:2;
  /* make the drops for everything the sky can reach in a place, before it is needed. world.prepare calls it */
  async function ready(ctx,space,hard,rest){if(!(hard>0))return;const on=new Set,thick=thickOf(hard);for(const r of space.rooms){if(r.open&&!r.dry){on.add(r.floor||'stone');if(r.open==='wood')on.add('leaves')}else if(!r.open&&r.top)on.add(r.top)}
    if(space.rooms.some(r=>r.open&&!r.dry)){for(const q of space.patches||[])on.add(q.floor);for(const q of space.props)if(!q.dry)on.add(q.top||q.mat)}
    for(const m of on)if(m){const g=brew(ctx,m,thick);while(!g.next().done)await rest()}}
  /* deal out the close drops a little ahead of time, never one of the last few handfuls again */
  function deal(p,c){const b=p.b;if(!(p.next>c.currentTime))p.next=c.currentTime+.02;while(p.next<c.currentTime+.6){let k;do k=Math.floor(Math.random()*b.hands);while(p.last.includes(k));p.last.push(k);if(p.last.length>4)p.last.shift();const n=c.createBufferSource(),rate=.9+.2*Math.random();n.buffer=b.close;n.playbackRate.value=rate;n.connect(p.s.give);n.onended=()=>n.disconnect();n.start(p.next,k*SLOT,SLOT);p.next+=HAND/rate}}

  /* world: a PBWorld. hard: 0 none, .2 a few drops, .5 steady rain, 1 a downpour. g: louder or quieter altogether. cover: how much it hides a footstep from other people, 0 to 1 */
  class Rain{
    constructor(world,{hard=.5,g=1,cover=1}={}){Object.assign(this,{w:world,g,cover,playing:new Map,turn:0,bits:[]});world.weather?.stop(.5);world.weather=this;this.set(hard)}
    set(hard){this.hard=clamp(hard,0,1);this.thick=thickOf(this.hard);this.all=true}
    stop(secs=1.5){for(const p of this.playing.values())p.s.stop(secs);this.playing.clear();if(this.w.weather===this)this.w.weather=null}
    /* what the rain hits at a point: the ground, or the top of something standing on it. null under cover */
    hit(x,z){const sp=this.w.space,r=sp.at(x,z);if(!r||x<r.x[0]||x>r.x[1]||z<r.z[0]||z>r.z[1])return null;if(!r.open||r.dry)return null;const p=sp.props.find(p=>x>=p.x[0]&&x<=p.x[1]&&z>=p.z[0]&&z<=p.z[1]);
      if(p)return p.dry?null:{mat:p.top||p.mat,y:Math.min(p.high,6)+.15,r};return{mat:sp.ground(x,z),y:.03,r,leaf:r.open==='wood'?.7:0}}
    look(way){const w=this.w,e=w.ear,L=w.here,out=new Map,add=(mat,y,p,x,z)=>{let o=out.get(mat);if(!o)out.set(mat,o={mat,p:0,x:0,z:0,y:0});o.p+=p;o.x+=p*x;o.z+=p*z;o.y+=p*y};
      const roof=!L.open&&L.top,a0=way*2*Math.PI/WAYS;if(!L.open&&!roof)return out;
      for(let ring=.5;ring<FAR;ring*=1.34){const n=3,wide=ring*.29,area=2*Math.PI/WAYS*ring*wide/n;for(let k=0;k<n;k++){const a=a0+((k+.5)/n-.5)*2*Math.PI/WAYS,x=e.x+ring*Math.sin(a),z=e.z-ring*Math.cos(a);
          if(roof){if(x<L.x[0]||x>L.x[1]||z<L.z[0]||z>L.z[1])continue;const m=S[L.top]||S.stone,h=L.high-(e.y||1.6);add(L.top,L.high,area*db(m.loud-m.in)**2/(ring*ring+h*h),x,z);continue}
          const h=this.hit(x,z);if(!h)continue;if(ring>1&&!w.space.see({x:e.x,z:e.z},{x,z}))continue;const m=S[h.mat]||S.stone,dy=(e.y||1.6)-h.y;
          add(h.mat,h.y,(1-(h.leaf||0))*area*db(m.loud)**2/(ring*ring+dy*dy),x,z);if(h.leaf)add('leaves',5,h.leaf*area*db(S.leaves.loud)**2/(ring*ring+12),x,z)}}
      return out}
    /* rain outside, heard through every way out that is near */
    ways(){const w=this.w,e=w.ear,out=[];if(w.here.open)return out;for(const d of w.space.doors){const a=w.space.byId[d.a],b=w.space.byId[d.b],o=a?.open?a:b?.open?b:null;if(!o||(a?.open&&b?.open))continue;const n=d.across==='x'?'z':'x',far=Math.hypot(d.at.x-e.x,d.at.z-e.z);if(far>25)continue;const s=Math.abs(o[n][0]-d.at[n])<Math.abs(o[n][1]-d.at[n])?1:-1,q={x:d.at.x,z:d.at.z};q[n]+=1.3*s;const h=this.hit(q.x,q.z);if(h)out.push({key:'door'+d.id,mat:h.mat,p:3*db((S[h.mat]||S.stone).loud)**2,x:q.x,z:q.z,y:h.y,own:true})}
      return out}
    frame(){const w=this.w,t=this.turn++;if(this.space!==w.space){this.space=w.space;for(const p of this.playing.values())p.s.stop(.2);this.playing.clear();this.bits=[];this.all=true}
      if(this.all){for(let i=0;i<WAYS;i++)this.bits[i]=this.look(i);this.all=false}else if(t%2)return;else this.bits[(t>>1)%WAYS]=this.look((t>>1)%WAYS);
      const e=w.ear,want=[],amp=this.g*(this.hard<.5?.31*Math.pow(this.hard,1.6):.102*Math.pow(this.hard*2,.7)) /* steady rain sits well under somebody talking a metre away, and a downpour not far above that, so voices never have to fight it */;if(this.hard>0){this.bits.forEach((m,i)=>{for(const o of m.values())want.push({key:i+o.mat,...o})});const of={};let whole=0;for(const o of want){of[o.mat]=(of[o.mat]||0)+o.p;whole+=o.p}
        /* What there is least of tells you most about where you are, so it is brought forward, and more as you near it. What is under your own feet drops back a little. By how much follows push: nothing at 0, up to 13 dB at 1 */
        const most=w.here.open?w.space.ground(e.x,e.z):w.here.top,q=w.push;for(const o of want){const share=of[o.mat]/whole,d=Math.hypot(o.x/o.p-e.x,o.z/o.p-e.z);o.k=o.mat===most?Math.pow(.2+.8*share,q):Math.min(8,Math.pow(share,-.35*q))*Math.pow(clamp(3.5/Math.max(.5,d),.3,6),q)}
        for(const o of want){o.x/=o.p;o.z/=o.p;o.y/=o.p;o.p*=o.k}want.push(...this.ways())}
      let sum=0;for(const o of want){if(this.playing.has(o.key+this.thick))o.rank=o.p*2;else o.rank=o.p;sum+=o.p}want.sort((a,b)=>b.rank-a.rank);const on=want.slice(0,w.light?6:MOST).filter(o=>o.rank>sum*.004),keep=new Set;
      const lost=want.reduce((a,o)=>a+(on.includes(o)?0:o.p),0),fill=sum>lost?Math.sqrt(sum/(sum-lost)):1; /* what is left out is shared among the rest */
      for(const o of on){const k=o.key+this.thick;keep.add(k);const far=o.own?1:Math.max(1,Math.hypot(o.x-e.x,o.z-e.z)),g=amp*Math.sqrt(o.p)*far*fill;let p=this.playing.get(k);
        if(!p){const b=patter(w.ctx,o.mat,this.thick);p={b,last:[],next:0,s:w.play(b.far,{x:o.x,z:o.z,y:o.y,g,ref:1,loop:true,anywhere:true,echo:0,wet:w.here.open?.25:.7,fade:.5,rain:true})};this.playing.set(k,p);p.g=g}
        else{p.s.x+=(o.x-p.s.x)*.2;p.s.z+=(o.z-p.s.z)*.2;p.s.y=o.y;if(Math.abs(g-p.g)>p.g*.06){p.g=g;p.s.volume(g,.3)}}deal(p,w.ctx)}
      for(const [k,p] of this.playing)if(!keep.has(k)){p.s.stop(.6);this.playing.delete(k)}}
    /* how much rain hides a sound from somebody at a point: next to nothing indoors, unless the roof drums */
    covers(q){const r=this.w.space.at(q.x,q.z);if(!r)return 0;const l=r.open?r.dry?.2:1:r.top?db((S[r.top]||S.stone).loud-(S[r.top]||S.stone).in)**2*.6:.03;return 14*this.cover*Math.pow(this.hard,2)*Math.min(3,l)}
  }
  return{fall:(world,o)=>new Rain(world,o),patter,ready,surfaces:S};
})();
globalThis.PBRain=PBRain;
