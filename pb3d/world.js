/* The world as one acoustic space, on top of pb3d. WORLD.md says how to use it.
   PBSpace works out how sound gets from one point to another: straight there, round corners, through doorways, through walls, and as reverberation.
   It touches no audio, so the player's ears and every guard's ears use exactly the same answer.
   PBWorld plays sounds through that answer. Metres; x right, z towards you, north is -z; heading 0 faces north, positive turns right. */
'use strict';
const PBSpace=(()=>{
  const EPS=.02,EAR=1.6,hyp=Math.hypot,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),db=a=>Math.pow(10,-a/20);
  /* What things are made of, at 250 Hz, 1 kHz and 4 kHz. soak: share of a sound lost each time it bounces. stop: decibels lost going through.
     Real stone stops nearly everything; these figures let a little through, because a game needs you to know someone is there. */
  const materials={
    stone:{soak:[.045,.055,.09],stop:[13,28,46]},  brick:{soak:[.05,.07,.1],stop:[12,25,42]},     concrete:{soak:[.03,.04,.06],stop:[14,30,48]},
    tile:{soak:[.02,.025,.04],stop:[12,25,42]},    metal:{soak:[.05,.035,.04],stop:[8,20,34]},    glass:{soak:[.12,.06,.04],stop:[6,14,25]},
    wood:{soak:[.16,.12,.14],stop:[7,17,30]},      plaster:{soak:[.12,.09,.1],stop:[8,18,32]},    earth:{soak:[.25,.5,.65],stop:[15,34,54]},
    grit:{soak:[.2,.4,.55],stop:[14,30,48]},       cloth:{soak:[.3,.65,.8],stop:[1.5,5,12]},      carpet:{soak:[.15,.45,.7],stop:[3,8,16]},
    books:{soak:[.3,.5,.6],stop:[9,20,34]},        water:{soak:[.01,.015,.03],stop:[20,40,60]},   sky:{soak:[1,1,1],stop:[0,0,0]}};
  const mat=m=>typeof m==='object'&&m?m:materials[m]||materials.stone, AIR=[.0003,.0011,.006], F=[250,1000,4000];

  class Space{
    constructor(world={},push=1){this.push=push;this.load(world)}
    load({rooms={},doors=[],props=[],patches=[]}={}){
      this.rooms=Object.entries(rooms).map(([id,r])=>({id,high:r.open?20:4,wall:'stone',floor:'stone',...r,x:[Math.min(...r.x),Math.max(...r.x)],z:[Math.min(...r.z),Math.max(...r.z)]}));
      this.byId=Object.fromEntries(this.rooms.map(r=>[r.id,r]));
      this.doors=doors.map((d,i)=>this.#door({id:'door'+i,w:1.2,high:2.2,kind:'gap',...d}));
      this.props=props.map(p=>{const box=Array.isArray(p.x),w=(p.w??.8)/2,e=(p.d??p.w??.8)/2;return{high:2.6,mat:'stone',...p,x:box?p.x:[p.x-w,p.x+w],z:box?p.z:[p.z-e,p.z+e]}});
      this.patches=patches;this.rooms.forEach(r=>this.#sound(r));this.#nodes();this.version=(this.version||0)+1;return this}
    set(push){this.push=push;this.rooms.forEach(r=>this.#sound(r));this.#nodes();this.version++}
    /* a doorway is a short passage through the wall between two rooms */
    #door(d){const a=this.byId[d.a],b=this.byId[d.b];if(!a||!b)throw new Error(`Door ${d.id}: no room called ${a?d.b:d.a}`);
      const gx=Math.max(a.x[0],b.x[0])-Math.min(a.x[1],b.x[1]),gz=Math.max(a.z[0],b.z[0])-Math.min(a.z[1],b.z[1]);
      d.across=gx>gz?'z':'x';                                  // the way the opening is wide
      const n=d.across==='x'?'z':'x',c=d[d.across],lo=a[n][1]<=b[n][0]+.5?a[n][1]:b[n][1],hi=a[n][1]<=b[n][0]+.5?b[n][0]:a[n][0];
      d.span=[c-d.w/2,c+d.w/2];d.deep=[Math.min(lo,hi)-.08,Math.max(lo,hi)+.08];d.mid=(d.deep[0]+d.deep[1])/2;
      d.box=d.across==='x'?{x:d.span,z:d.deep}:{x:d.deep,z:d.span};d.at={x:d.across==='x'?c:d.mid,z:d.across==='x'?d.mid:c};
      d.open=d.kind==='gap'?1:clamp(d.open??0,0,1);d.leaf=mat(d.mat??(d.kind==='curtain'?'cloth':'wood')).stop;this.#leaf(d);return d}
    #leaf(d){const p=this.push;d.loss=[0,1,2].map(i=>{const shut=d.leaf[i]*(1+[.05,.2,.3][i]*p);return -20*Math.log10(Math.max(db(shut),Math.pow(d.open,.8)))})}
    door(id,open){const d=this.doors.find(d=>d.id===id);if(!d)throw new Error('No door called '+id);d.open=clamp(open,0,1);this.#leaf(d);this.version++;return d}
    /* how a room answers: how long it rings, and how loud that is next to the sound itself at one metre. push drives each room away from an ordinary one */
    #sound(r){const p=this.push,X=r.x[1]-r.x[0],Z=r.z[1]-r.z[0],H=r.high,V=X*Z*H,walls=2*(X+Z)*H,fl=X*Z,S=walls+2*fl,w=mat(r.open?(r.wall_open??'sky'):r.wall).soak,f=mat(r.floor).soak,c=mat(r.open?'sky':r.roof??r.wall).soak,full=r.full??.03;
      const T=[],E=[];for(let i=0;i<3;i++){const A=walls*w[i]+fl*f[i]+fl*c[i]+S*full,a=Math.min(.95,A/S),t=.161*V/(-S*Math.log(1-a)+4*AIR[i]*V);T[i]=t;E[i]=16*Math.PI/(A/(1-a)+4*AIR[i]*V)}
      const mid=r.secs??T[1],long=clamp(.7*Math.pow(mid/.7,1+.42*p),.12,5.5),live=.13*clamp(Math.pow(long/.7,.42*p),.12,2.6)   /* kept under what a real empty room would do, so you can still tell where things are */
     ;
      r.T=T.map(t=>clamp(t/T[1]*long,.08,7));r.E=E.map(e=>Math.min(e,1.4)*live*(r.wet??1)**2);if(r.open){r.T=[.5,.45,.3];r.E=[.004,.004,.002]}
      r.free=4*V/S;r.V=V;r.back=(m,k)=>Math.sqrt(1-Math.min(1,mat(m).soak[1]+full*.5))*k}
    /* Places where sound can turn a corner: both sides of every opening, the corners of things that block it, and where rooms run into each other */
    #nodes(){const N=[],add=(x,z,door)=>N.push({x,z,door});
      for(const d of this.doors){const i=Math.min(.12,d.w*.2),deep=d.deep[1]-d.deep[0]>.5?[d.deep[0]+.08,d.deep[1]-.08]:[d.mid];for(const s of [d.span[0]+i,d.span[1]-i])for(const m of deep)d.across==='x'?add(s,m,d):add(m,s,d)}
      for(const p of this.props)if(p.high>1.4)for(const x of [p.x[0]-.15,p.x[1]+.15])for(const z of [p.z[0]-.15,p.z[1]+.15])if(this.clear(x,z,0))add(x,z);
      this.rooms.forEach((a,i)=>this.rooms.forEach((b,j)=>{if(i===j)return;for(const x of a.x)for(const z of b.z)if(x>b.x[0]&&x<b.x[1]&&z>a.z[0]&&z<a.z[1]){const sx=x===a.x[0]?1:-1,sz=z===b.z[0]?1:-1;add(x+sx*.12,z+sz*.12)}}));
      this.nodes=N;N.forEach((n,i)=>{n.i=i;n.to=[]});for(let i=0;i<N.length;i++)for(let j=i+1;j<N.length;j++){const v=this.see(N[i],N[j]);if(v){N[i].to.push([N[j],v]);N[j].to.push([N[i],v])}}}
    in(b,x,z,m=0){return x>=b.x[0]+m&&x<=b.x[1]-m&&z>=b.z[0]+m&&z<=b.z[1]-m}
    /* the room at a point; the nearest one if the point is in a wall */
    at(x,z){let best=null,far=1e9;for(const r of this.rooms){const d=hyp(Math.max(r.x[0]-x,0,x-r.x[1]),Math.max(r.z[0]-z,0,z-r.z[1]));if(d<far-1e-6){far=d;best=r}}return best}
    ground(x,z){for(const p of this.patches){if(Array.isArray(p.x)?this.in(p,x,z):hyp(p.x-x,p.z-z)<=(p.r??.8))return p.floor}return this.at(x,z)?.floor}
    /* does a body fit here? Doors less than half open are in the way */
    clear(x,z,body=.25){if(this.props.some(p=>this.in(p,x,z,-body)))return false;if(this.rooms.some(r=>this.in(r,x,z,body)))return true;return this.doors.some(d=>d.open>=.5&&this.in({x:d.across==='x'?d.span:[d.deep[0]-body,d.deep[1]+body],z:d.across==='x'?[d.deep[0]-body,d.deep[1]+body]:d.span},x,z,0)&&Math.abs((d.across==='x'?x:z)-d.at[d.across])<=Math.max(.1,d.w/2-body))}
    /* the part of a line, 0 to 1, that is inside a box */
    #cut(a,b,x,z,m){let s=0,e=1;for(const [p,q,lo,hi] of [[a.x,b.x,x[0]+m,x[1]-m],[a.z,b.z,z[0]+m,z[1]-m]]){const d=q-p;if(Math.abs(d)<1e-9){if(p<lo||p>hi)return null}else{const u=(lo-p)/d,v=(hi-p)/d;s=Math.max(s,Math.min(u,v));e=Math.min(e,Math.max(u,v));if(s>e)return null}}return[s,e]}
    #blocks(p,a,b){const c=this.#cut(a,b,p.x,p.z,0);if(!c)return null;const y=(u=>(a.y??EAR)+((b.y??EAR)-(a.y??EAR))*u);return Math.min(y(c[0]),y(c[1]))<p.high?c:null}
    /* everything a straight line passes through: null if a wall or object is in the way, otherwise the doorways it uses. through: list the walls instead of giving up */
    see(a,b,through){const parts=[],doors=[],walls=[],len=hyp(a.x-b.x,a.z-b.z)||1e-6;
      for(const p of this.props)if(this.#blocks(p,a,b)){if(!through)return null;walls.push({mat:p.mat,deep:.4,k:p.occ??1})}
      for(const r of this.rooms){const c=this.#cut(a,b,r.x,r.z,EPS);if(c)parts.push([...c,r])}
      for(const d of this.doors){const c=this.#cut(a,b,d.box.x,d.box.z,0);if(c){parts.push([...c,null]);if(c[1]-c[0]>1e-4)doors.push(d)}}
      parts.sort((p,q)=>p[0]-q[0]);let at=0,last=null;const gap=(from,to,r)=>{walls.push({mat:(last??r)?.wall??'stone',deep:(to-from)*len,k:1})};
      for(const [s,e,r] of parts){if(s>at+1e-4+(at===0||s>=1?.06/len:0)){if(!through)return null;gap(at,s,r)}if(e>at){at=e;last=r??last}}
      if(at<1-.06/len-1e-4){if(!through)return null;gap(at,1,null)}
      return{doors,walls,len}}
    /* turning a corner costs more the sharper the turn and the higher the pitch */
    #bend(a,n,b){let ax=a.x-n.x,az=a.z-n.z,bx=b.x-n.x,bz=b.z-n.z;const la=hyp(ax,az)||1e-6,lb=hyp(bx,bz)||1e-6,A=Math.min(la,5),B=Math.min(lb,5);ax*=A/la;az*=A/la;bx*=B/lb;bz*=B/lb;
      const more=Math.max(0,A+B-hyp(ax-bx,az-bz)),p=this.push;return F.map((f,i)=>Math.min(26,10*Math.log10(1+[2.2,4,6][i]*2*more*f/343))*[.8+.4*p,.8+.25*p,.85+.35*p][i])}
    #turn(a,n,b){let t=Math.atan2(b.x-n.x,b.z-n.z)-Math.atan2(n.x-a.x,n.z-a.z);t=Math.abs(t)%(2*Math.PI);return t>Math.PI?2*Math.PI-t:t}
    /* every way out from one pair of ears, worked out once and used for all sounds */
    from(p){const key=[p.x,p.z,this.version].join();if(p.tree?.key===key)return p.tree;const N=this.nodes,best=N.map(()=>null),open=[],start={x:p.x,z:p.z,y:p.y};
      const reach=(n,prev,seen,back)=>{const loss=[0,0,0];if(prev){const b=this.#bend(back,prev.n,n);for(let i=0;i<3;i++)loss[i]=prev.loss[i]+b[i]}for(const d of seen.doors)if(!prev||d!==prev.n.door)for(let i=0;i<3;i++)loss[i]+=d.loss[i];
        const len=(prev?.len||0)+seen.len,cost=len+loss[1]*.45,o=best[n.i];if(o&&o.cost<=cost)return;const e={n,prev,len,loss,cost,first:prev?prev.first:n};best[n.i]=e;open.push(e)};
      for(const n of N){const s=this.see(start,n);if(s){const own=n.door&&!s.doors.includes(n.door)?{...s,doors:[...s.doors,n.door]}:s;reach(n,null,own,start)}}
      while(open.length){let k=0;for(let i=1;i<open.length;i++)if(open[i].cost<open[k].cost)k=i;const e=open.splice(k,1)[0];if(best[e.n.i]!==e)continue;for(const [n,s] of e.n.to){if(n===e.prev?.n)continue;reach(n,e,n.door&&!s.doors.includes(n.door)?{...s,doors:[...s.doors,n.door]}:s,e.prev?.n||start)}}
      const t={key,start,best:best.filter(Boolean),room:this.at(p.x,p.z)};try{p.tree=t}catch(e){}return t}
    #air(len){const k=.6+.7*this.push;return[0,.02*k*len,.13*k*len]}
    /* the best way round between a pair of ears and a point: how long, what it lost, and where it seems to come from */
    route(t,q){let win=null;const s=this.see(t.start,q);if(s){const loss=[0,0,0];for(const d of s.doors)for(let i=0;i<3;i++)loss[i]+=d.loss[i];win={len:s.len,loss,cost:s.len+loss[1]*.45,x:q.x,z:q.z,last:s.doors.at(-1)||null,rest:s.len,seen:true}}
      for(const e of t.best){if(win&&e.cost>=win.cost)continue;const v=this.see(e.n,q);if(!v)continue;const b=this.#bend(e.prev?.n||t.start,e.n,q),loss=e.loss.map((l,i)=>l+b[i]);let last=e.n.door||null;for(const d of v.doors)if(d!==e.n.door){last=d;for(let i=0;i<3;i++)loss[i]+=d.loss[i]}
        const len=e.len+v.len,cost=len+loss[1]*.45;if(win&&win.cost<=cost)continue;let c=e;while(!last&&c){last=c.n.door||null;c=c.prev}
        /* it seems to be at the corner it came round, sliding back to the real place as the turn straightens out */
        const f=e.first,df=hyp(f.x-t.start.x,f.z-t.start.z)||1e-6,turn=e.prev?1:clamp(this.#turn(t.start,f,q)/.6,0,1),d=Math.max(.6,len*(1-turn)+Math.max(df,.6)*turn);
        win={len,loss,cost,x:t.start.x+(f.x-t.start.x)/df*d,z:t.start.z+(f.z-t.start.z)/df*d,corner:{x:f.x,z:f.z},last,rest:v.len+(e.n.door?0:.5),seen:false}}
      if(win){const a=this.#air(win.len);win.loss=win.loss.map((l,i)=>l+a[i])}return win}
    /* straight through whatever is in the way */
    wall(t,q){const s=this.see(t.start,q,true),p=this.push,loss=this.#air(s.len);if(!s.walls.length)return null;for(const w of s.walls){const m=mat(w.mat).stop,k=w.k*(1+Math.min(1.5,Math.max(0,w.deep-.5)*.25));for(let i=0;i<3;i++)loss[i]+=m[i]*k*[1,1+.08*p,1+.15*p][i]}for(const d of s.doors)for(let i=0;i<3;i++)loss[i]+=d.loss[i];return{len:s.len,loss,x:q.x,z:q.z}}
    /* the sound of a whole room heard from outside it, coming out of its nearest opening */
    spill(t,room){let win=null;for(const d of this.doors){if(d.a!==room.id&&d.b!==room.id)continue;const r=this.route(t,d.at);if(!r)continue;const own=r.loss.map((l,i)=>l+(r.last===d||r.seen&&this.in(d.box,t.start.x,t.start.z)?0:0)),far=Math.max(.8,r.len),amp=Math.sqrt(d.w*d.high/(4*Math.PI))/far;const score=amp*db(own[1]);if(!win||score>win.score)win={score,amp,loss:own,x:r.x,z:r.z,len:r.len,door:d}}return win}
    /* everything that arrives. Gains are for a sound of 1 at one metre, before its own loudness */
    arrive(t,q){const home=this.at(q.x,q.z),here=t.room,air=this.route(t,q),wall=air?.seen&&!air.loss.some(l=>l>20)?null:this.wall(t,q);let into=0;
      if(home!==here&&air){const d=air.last,S=d?d.w*d.high:4;into=Math.min(1,db(Math.max(0,air.loss[1]))*Math.sqrt(S/(2*Math.PI))*Math.sqrt(1/Math.max(.8,air.rest)**2+home.E[1]*.4))}
      return{home,here,air,wall,into}}
    /* one number for how much gets there, for guards. ref: how much an echoing room gives a sound away */
    level(t,q,rooms=.5){const a=this.arrive(t,q);let e=0,from=null;if(a.air){const g=(db(a.air.loss[1])/Math.max(.5,a.air.len))**2;e+=g;from=a.air.corner||{x:q.x,z:q.z}}if(a.wall){const g=(db(a.wall.loss[1])/Math.max(.5,a.wall.len))**2;if(!a.air||g>e*2)from={x:q.x,z:q.z};e+=g}
      const k=rooms*rooms;if(a.home===a.here)e+=a.here.E[1]*k;else{e+=a.into**2*a.here.E[1]*k;const s=this.spill(t,a.home);if(s)e+=(s.amp*db(s.loss[1]))**2*a.home.E[1]*k}
      return{e,from:from||{x:q.x,z:q.z},a}}
    /* metres to the first surface on each side, looking through open doorways */
    around(x,z){const step=(dx,dz)=>{let d=0;const a={x,z};while(d<28){const n=d+.5;const s=this.see(a,{x:x+dx*n,z:z+dz*n});if(!s||s.doors.some(o=>o.open<.5))break;d=n}let lo=d,hi=d+.5;for(let i=0;i<4;i++){const m=(lo+hi)/2,s=this.see(a,{x:x+dx*m,z:z+dz*m});if(s&&!s.doors.some(o=>o.open<.5))lo=m;else hi=m}return Math.max(.3,lo)};return{left:step(-1,0),right:step(1,0),front:step(0,-1),back:step(0,1)}}
  }
  return{Space,materials,db,EAR};
})();
globalThis.PBSpace=PBSpace;

const PBWorld=(()=>{
  const {Space,db,EAR}=PBSpace,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),QUIET=8e-4,MOST=22;
  /* three losses as one volume and one low-pass */
  const cutoff=loss=>{const r=Math.max(0,loss[2]-loss[0]);return r<.15?20000:clamp(4000/Math.pow(Math.pow(10,r/10)-1,.25),90,20000)};
  /* a room's late sound, from how long bass, middle and treble last there and how loud each is. The same room always rings the same */
  function ring(ctx,r){
    const sr=ctx.sampleRate,secs=Math.max(...r.T)*.95+.05,n=Math.ceil(secs*sr),b=ctx.createBuffer(2,n,sr),L=b.getChannelData(0),R=b.getChannelData(1),w=f=>1-Math.exp(-2*Math.PI*f/sr),k=[w(500),w(2000)],kc=w(520);
    let seed=2166136261;for(const c of r.T.join()+r.free)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1};
    const pre=clamp(r.free/343,.002,.05),st=r.T.map(t=>Math.exp(-6.91/(t*sr))),g=r.T.map((t,i)=>Math.sqrt(r.E[i]*3*13.8/(t*sr))),e=[...g],lp=[0,0,0,0];let q=0;
    for(let i=0;i<n;i++){const on=Math.min(1,Math.max(0,i/sr/pre-.5)),end=Math.min(1,(n-i)/(.04*sr));let a=0,c=0;for(let j=0;j<2;j++){const x=rnd(),o=j*2;lp[o]+=k[0]*(x-lp[o]);lp[o+1]+=k[1]*(x-lp[o+1]);const y=lp[o]*e[0]+(lp[o+1]-lp[o])*e[1]+(x-lp[o+1])*e[2];if(j)c=y;else a=y}
      if(on>=.5)for(let j=0;j<3;j++)e[j]*=st[j];q+=kc*(c-q);const d=(c-q)*.9;L[i]=(a*.8+d*.6)*on*end;R[i]=(a*.8-d*.6)*on*end}
    /* small hard rooms ring at a note */
    const hard=['metal','tile','glass'].includes(r.wall)&&r.V<260;if(hard)for(const [m,len] of [r.x[1]-r.x[0],r.z[1]-r.z[0],r.high].entries())for(let h=1;h<4;h++){let f=343/(2*len)*h;while(f<140)f*=2;const a=Math.sqrt(r.E[1])*.02/h,d=Math.exp(-6.91/(r.T[1]*.8*sr)),c=2*Math.cos(2*Math.PI*f/sr)*d;let y1=0,y2=0,x=a*Math.sin(2*Math.PI*f/sr);for(let i=0;i<n;i++){const y=c*y1-d*d*y2+(i?0:x);y2=y1;y1=y;L[i]+=y*(m===0?1.1:.9);R[i]+=y*(m===1?1.1:.9)}}
    return b}

  class Room{ /* one room's late sound: all round you when you are in it, out of its doorway when you are not */
    constructor(w,r){this.w=w;this.r=r;const c=w.ctx;this.bus=c.createGain();this.conv=c.createConvolver();this.conv.normalize=false;this.conv.buffer=ring(c,r);this.here=c.createGain();this.here.gain.value=0;this.bus.connect(this.conv);this.conv.connect(this.here);this.here.connect(w.out);this.door=null}
    hear(share,spill){const w=this.w;w.glide(this.here.gain,share);const amp=spill?spill.amp*db(spill.loss[0])*(1-share):0;
      if(amp>QUIET*2&&!this.door){this.door=w.voice();this.conv.connect(this.door.lp)}
      if(this.door)w.aim(this.door,spill,amp,spill?.loss,.9),this.quiet=amp>QUIET*2?0:(this.quiet||0)+1;if(this.door&&this.quiet>60){w.drop(this.door);try{this.conv.disconnect(this.door.lp)}catch(e){}this.door=null}}
    end(){const {bus,conv,here}=this;if(this.door)this.w.drop(this.door);setTimeout(()=>{for(const n of [bus,conv,here])n.disconnect()},300)}
  }

  class Source{
    constructor(w,buffer,o){Object.assign(this,{x:0,y:1.2,z:0,g:1,ref:1,wet:1,echo:1,width:0,travel:0,delay:0,loud:0},o);this.w=w;this.ended=false;const c=w.ctx,b=this.node=buffer.connect?buffer:c.createBufferSource();this.level=c.createGain();this.level.gain.value=this.g;
      if(b.buffer===null){b.buffer=buffer;b.loop=!!o.loop;b.playbackRate.value=o.rate??1;b.onended=()=>this.end()}b.connect(this.level);this.sends=new Map;this.air=this.through=null;this.age=0;
      this.update(true);if(b.start)b.start(c.currentTime+this.delay,o.offset??(o.loop&&o.anywhere?Math.random()*buffer.duration:0));if(o.fade){this.level.gain.setValueAtTime(0,c.currentTime);this.level.gain.setTargetAtTime(this.g,c.currentTime,o.fade/3)}}
    volume(g,secs=.1){this.g=g;this.level.gain.setTargetAtTime(g,this.w.ctx.currentTime,Math.max(.005,secs/3))}
    send(room,g){let s=this.sends.get(room);if(!s){if(g<QUIET)return;s=this.w.ctx.createGain();s.gain.value=0;this.level.connect(s);s.connect(this.w.room(room).bus);this.sends.set(room,s);s.fresh=true}if(this.fresh||s.fresh&&this.age<2){s.gain.value=g;s.fresh=false}else this.w.glide(s.gain,g)}
    update(snap){if(this.ended)return;const w=this.w,f=this.follow;if(f){this.x=f.x;this.z=f.z}this.fresh=snap;this.age++;
      if(this.mine){const p=this.mine;if(!this.air){this.air=w.voice();this.level.connect(this.air.lp)}const n=this.air;w.set(n.pan.positionX,p.x,snap);w.set(n.pan.positionY,p.y,snap);w.set(n.pan.positionZ,p.z,snap);w.set(n.g.gain,1/Math.max(.5,Math.hypot(p.x,p.y,p.z)),snap);w.set(n.pan.echo,this.echo,snap);this.send(w.here,this.wet);for(const r of this.sends.keys())if(r!==w.here)this.send(r,0);return}
      const a=this.now=w.space.arrive(w.tree,this),loss=a.air&&[...a.air.loss];
      /* a voice or a lamp facing away is duller */
      if(loss&&this.facing!=null){const to=Math.atan2(w.ear.x-this.x,-(w.ear.z-this.z)),k=(1-Math.cos(to-this.facing))/2;loss[0]+=2*k;loss[1]+=5*k*(1+.3*w.push);loss[2]+=11*k*(1+.3*w.push)}
      if(loss&&this.plain){loss[0]*=.7;loss[2]=Math.min(loss[2],loss[0]+15)}
      const near=len=>this.ref/Math.max(.45,this.ref*.35,len),ga=a.air?near(a.air.len)*db(loss[0]):0,gt=a.wall?near(a.wall.len)*db(a.wall.loss[0]):0;this.heard=Math.max(ga,gt)*this.g;
      this.air=this.way(this.air,a.air,ga,loss,this.echo*(a.home===a.here?1:.35),snap);this.through=this.way(this.through,a.wall,gt,a.wall?.loss,.12,snap&&!this.air);
      const wet=this.wet*this.ref;this.send(a.home,wet);if(a.home!==a.here)this.send(a.here,wet*a.into);for(const r of this.sends.keys())if(r!==a.home&&r!==a.here)this.send(r,0)}
    way(v,at,g,loss,echo,snap){const w=this.w,on=g*this.g>QUIET*(v?.6:1)&&!this.cull;if(on&&!v){v=w.voice();v.g.gain.value=snap?g:0;this.level.connect(v.lp);v.new=true}if(!v)return null;if(!on){v.idle=(v.idle||0)+1;w.glide(v.g.gain,0);if(v.idle>30){this.level.disconnect(v.lp);w.drop(v);return null}return v}
      v.idle=0;const s=v.new;v.new=false;w.aim(v,at,g,loss,echo,s,this.y,snap);if(s){v.pan.width.value=this.width;v.pan.travel.value=this.travel}return v}
    stop(fade=.05){if(this.ended||this.going)return;this.going=true;const t=this.w.ctx.currentTime;this.level.gain.cancelScheduledValues(t);this.level.gain.setTargetAtTime(0,t,Math.max(.003,fade/4));if(this.node.stop)this.node.stop(t+Math.max(.02,fade*1.4));else setTimeout(()=>this.end(),fade*1500)}
    end(){if(this.ended)return;this.ended=true;this.w.sources.delete(this);for(const v of [this.air,this.through])if(v)this.w.drop(v);for(const s of this.sends.values())try{s.disconnect()}catch(e){}try{this.level.disconnect();this.node.disconnect()}catch(e){}this.onend?.()}
  }

  class World{
    constructor(ctx,{out=ctx.destination,flat=out,bank,push=1}={}){this.ctx=ctx;this.dest=out;this.flat=flat;this.bank=bank;this.push=push;this.out=ctx.createGain();this.out.connect(out);this.sources=new Set;this.rooms=new Map;this.moving=new Map;this.voices=0;this.ear={x:0,z:0,h:0,y:EAR};this.space=new Space({},push);this.turn=0}
    /* go somewhere. Rooms are worked out now, so nothing is slow later */
    load(world){for(const s of [...this.sources])s.stop(.15);for(const r of this.rooms.values())r.end();this.rooms.clear();this.moving.clear();this.space=new Space(world,this.push);for(const r of this.space.rooms)this.room(r);if(world.listener)this.listener(world.listener.x,world.listener.z,world.listener.h??0);return this}
    room(r){let v=this.rooms.get(r);if(!v)this.rooms.set(r,v=new Room(this,r));return v}
    /* 0 as in life, 1 clearly more than life, 2 extreme. Everything follows, guards included */
    setPush(v){this.push=v;this.space.set(v);for(const [r,o] of this.rooms)o.conv.buffer=ring(this.ctx,r);this.listener(this.ear.x,this.ear.z,this.ear.h)}
    listener(x,z,h=this.ear.h){const e=this.ear,first=!this.tree;e.x=x;e.z=z;e.h=h;this.tree=this.space.from(e);this.here=this.tree.room;if(first||e.h!==this.faced){this.faced=h;PB3D.heading(this.ctx,h)}return this.here}
    glide(p,v){this.set(p,v,false)}
    set(p,v,snap){if(!snap&&p.want!==undefined&&Math.abs(p.want-v)<=Math.abs(v)*.004+1e-5)return;const t=this.ctx.currentTime;if(snap||p.want===undefined){p.cancelScheduledValues(t);p.setValueAtTime(v,t)}else p.setTargetAtTime(v,t,.028);p.want=v}
    voice(){const c=this.ctx,lp=c.createBiquadFilter(),g=c.createGain(),pan=PB3D.create(c);if(!pan)throw new Error('Load the 3D sound first');lp.type='lowpass';lp.Q.value=-3;lp.frequency.value=20000;lp.connect(g);g.connect(pan.input);pan.connect(this.out);this.voices++;return{lp,g,pan}}
    drop(v){this.voices--;v.pan.disconnect();setTimeout(()=>{v.lp.disconnect();v.g.disconnect()},260)}
    aim(v,at,g,loss,echo,first,y=1.6){if(!at)return this.glide(v.g.gain,0);const e=this.ear,dx=at.x-e.x,dz=at.z-e.z,c=Math.cos(e.h),s=Math.sin(e.h),P=v.pan;this.set(P.positionX,c*dx+s*dz,first);this.set(P.positionZ,-s*dx+c*dz,first);this.set(P.positionY,y-e.y,first);this.set(v.g.gain,g,false);this.set(v.lp.frequency,cutoff(loss),first);this.set(P.echo,echo,first)}
    buffer(b){if(typeof b!=='string')return b;const v=this.bank?.(b);if(!v)throw new Error('No sound called '+b);return v}
    /* the one way to make a sound in the world */
    play(sound,o={}){if(o.flat)return this.outside(sound,o);if(!this.tree)throw new Error('Call load and listener before play');const s=new Source(this,this.buffer(sound),o);this.sources.add(s);return s}
    /* sounds the player's own body makes. x right, y up from the ears, z behind */
    mine(sound,{x=0,y=-.2,z=-.12,...o}={}){return this.play(sound,{...o,mine:{x,y,z},follow:this.ear})}
    step(side,sound,o={}){return this.mine(sound,{x:side*.13,y:-1.55,z:-.1,...o,g:(o.g??1)*1.5})}
    /* only for what is outside the world: music, a narrator, menus, something in the player's own ear */
    outside(sound,{g=1,loop,rate=1,delay=0,onend}={}){const c=this.ctx,b=c.createBufferSource(),v=c.createGain();b.buffer=this.buffer(sound);b.loop=!!loop;b.playbackRate.value=rate;v.gain.value=g;b.connect(v);v.connect(this.flat);const s={ended:false,node:b,volume:(g,secs=.1)=>v.gain.setTargetAtTime(g,c.currentTime,secs/3),stop:(f=.05)=>{const t=c.currentTime;v.gain.setTargetAtTime(0,t,f/4);b.stop(t+f*1.4)}};b.onended=()=>{s.ended=true;v.disconnect();onend?.()};b.start(c.currentTime+delay);return s}
    door(id,open,secs=.6){const d=this.space.doors.find(d=>d.id===id);if(!d)throw new Error('No door called '+id);this.moving.set(id,{d,to:open,rate:(open-d.open)/Math.max(.01,secs)});return d}
    at(x=this.ear.x,z=this.ear.z){return this.space.at(x,z)}
    ground(x=this.ear.x,z=this.ear.z){return this.space.ground(x,z)}
    clear(x,z,body){return this.space.clear(x,z,body)}
    /* how it is between two points: d metres round, x/z where it seems to come from, occ 0 clear to 1 all but gone, shut 0 to 1 */
    path(q,p=this.ear){const t=this.space.from(p),r=this.space.route(t,q);if(!r)return{d:Infinity,x:q.x,z:q.z,occ:1,shut:1};const c=r.corner||q;return{d:r.len,x:c.x,z:c.z,occ:clamp(r.loss[1]/30,0,1),shut:r.last?1-r.last.open:0,seen:r.seen}}
    /* can someone at this point hear it? loud: metres at which it can only just be heard in the open. Anything playing with masks:true covers for it, as it sounds from there */
    hears(p,{from,loud=5,rooms=.5}){const t=this.space.from(p),v=this.space.level(t,from,rooms);let n=0;for(const s of this.sources)if(s.masks&&!s.going){const l=s.loud||s.g*20;n+=this.space.level(t,s,.9).e*l*l}
      const level=10*Math.log10(v.e*loud*loud+1e-9),noise=10*Math.log10(1+n);return{level,noise,heard:level>noise,from:v.from}}
    /* once a frame. dt in seconds */
    frame(dt=1/60){if(!this.tree)return;for(const [id,m] of this.moving){let o=m.d.open+m.rate*dt;if(!m.rate||(m.to-o)*m.rate<=0){o=m.to;this.moving.delete(id)}this.space.door(id,o);m.d.onmove?.(o)}
      const e=this.ear;this.listener(e.x,e.z,e.h);this.turn++;const sp=this.space,L=this.here;
      if(this.turn%4===1||this.turn<3){ /* the nearest surfaces, for the first echoes */
        const a=sp.around(e.x,e.z),p=this.push,fl=sp.ground(e.x,e.z),k=.62+.17*p,key=[a.left,a.right,a.front,a.back,L.id,fl,p].map(v=>typeof v==='number'?v.toFixed(1):v).join();
        if(key!==this.box){this.box=key;const soak=PBSpace.materials[L.wall]?.soak[2]??.1;PB3D.room(this.ctx,{...a,up:Math.max(.4,L.high-e.y),down:e.y,walls:L.open?0:Math.min(.94,L.back(L.wall,k)),floor:Math.min(.9,L.back(fl,.62)),hz:clamp(11000*(1-soak)**2,1500,10000)})}}
      /* near an open doorway you begin to hear the next room as if you were in it */
      const share=new Map([[L,1]]);for(const d of sp.doors){const o=d.a===L.id?d.b:d.b===L.id?d.a:null;if(!o)continue;const n=d.across==='x'?'z':'x',away=Math.abs(e[n]-d.at[n]),side=Math.max(0,Math.abs(e[d.across]-d.at[d.across])-d.w*.3);const s=.5*d.open*clamp(1-Math.hypot(away,side*1.5)/1.1,0,1),r=sp.byId[o];if(s>0){share.set(r,Math.max(share.get(r)||0,s));share.set(L,Math.min(share.get(L),1-s))}}
      const busy=new Set;for(const s of this.sources)for(const r of s.sends.keys())busy.add(r);
      for(const [r,o] of this.rooms){if(busy.has(r))o.last=this.turn;const awake=o.last!==undefined&&this.turn-o.last<r.T[1]*60+30;o.hear(Math.sqrt(share.get(r)||0),awake&&r!==L?sp.spill(this.tree,r):null)}
      /* far more sounds than a phone needs at once: the faintest give way */
      if(this.sources.size>MOST){const l=[...this.sources].sort((a,b)=>(b.heard||0)-(a.heard||0));l.forEach((s,i)=>s.cull=i>=MOST&&!s.mine)}else for(const s of this.sources)s.cull=false;
      let i=0;for(const s of this.sources)if(!s.done||s.x!==s.lx||s.z!==s.lz||(this.turn+i++)%3===0){s.update(false);s.done=true;s.lx=s.x;s.lz=s.z}}
  }
  /* start it up: await PBWorld.create(ctx,{out, flat, bank:name=>AudioBuffer, push}) */
  async function create(ctx,o={}){await PB3D.load(ctx,o.fit||{});return new World(ctx,o)}
  return{create,World,ring};
})();
globalThis.PBWorld=PBWorld;
